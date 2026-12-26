/**
 * Jalur render: adegan ke target HDR (MSAA), ambient occlusion GTAO, lalu tone mapping Khronos PBR Neutral ke layar.
 *
 * three 0.188 tidak lagi menyertakan GTAOPass untuk WebGLRenderer (hanya GTAONode untuk WebGPU), jadi GTAO ditulis di sini:
 * bekerja dari depth saja, tanpa render ulang adegan untuk normal.
 * Resolusi dinamis memakai sebagian area target, sehingga perubahan skala tidak mengalokasikan ulang apa pun.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import type { QualitySettings } from './quality';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DEPTH_GLSL = /* glsl */`
uniform highp sampler2D tDepth;
uniform vec2 uDepthScale;   // bagian target yang terpakai
uniform vec4 uProjA;        // P00, P11, P20, P21
uniform vec3 uProjB;        // P22, P32, ortografik
float viewZ(float d) {
  float n = d * 2.0 - 1.0;
  return uProjB.z > 0.5 ? (n - uProjB.y) / uProjB.x : -uProjB.y / (n + uProjB.x);
}
float zAt(vec2 uv) { return viewZ(textureLod(tDepth, clamp(uv, 0.0, 1.0) * uDepthScale, 0.0).r); }
vec3 posAt(vec2 uv, float z) {
  vec2 n = uv * 2.0 - 1.0;
  return uProjB.z > 0.5 ? vec3(n / uProjA.xy, z) : vec3(-z * (n + uProjA.zw) / uProjA.xy, z);
}
vec3 posAt(vec2 uv) { return posAt(uv, zAt(uv)); }`;

const AO_FRAG = /* glsl */`
varying vec2 vUv;
uniform vec2 uTexel;        // satu piksel AO dalam uv
uniform float uRadius, uFar;
${DEPTH_GLSL}
const float PI_ = 3.14159265;
const float HALF = 1.57079633;
void main() {
  float d = textureLod(tDepth, vUv * uDepthScale, 0.0).r;
  float z = viewZ(d);
  if (d >= 0.99999 || -z > uFar) { gl_FragColor = vec4(1.0, -z, 0.0, 1.0); return; }
  vec3 P = posAt(vUv, z);
  // normal dari depth: pilih tetangga terdekat per sumbu agar tepi benda tidak ikut miring
  vec3 l = posAt(vUv - vec2(uTexel.x, 0.0)), r = posAt(vUv + vec2(uTexel.x, 0.0));
  vec3 b = posAt(vUv - vec2(0.0, uTexel.y)), t = posAt(vUv + vec2(0.0, uTexel.y));
  vec3 dx = abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P;
  vec3 dy = abs(b.z - P.z) < abs(t.z - P.z) ? P - b : t - P;
  vec3 N = normalize(cross(dx, dy));
  vec3 V = uProjB.z > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-P);
  P += N * (-z) * 0.0012;

  float w = uProjB.z > 0.5 ? 1.0 : -z;
  vec2 radius = clamp(uRadius * uProjA.xy * 0.5 / w, uTexel * 2.0, vec2(0.12));
  float n1 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float n2 = fract(n1 * 7.0 + dot(floor(mod(gl_FragCoord.xy, 4.0)), vec2(0.25, 0.0625)));
  float vis = 0.0;
  for (int i = 0; i < SLICES; i++) {
    float phi = (float(i) + n1) * PI_ / float(SLICES);
    vec3 dir = vec3(cos(phi), sin(phi), 0.0);
    vec3 ortho = dir - V * dot(dir, V);
    vec3 axis = normalize(cross(ortho, V));
    vec3 pn = N - axis * dot(N, axis);
    float len = max(length(pn), 1e-4);
    float n = sign(dot(ortho, pn)) * acos(clamp(dot(pn, V) / len, -1.0, 1.0));
    float h[2];
    for (int s = 0; s < 2; s++) {
      float side = s == 0 ? -1.0 : 1.0;
      float lowest = cos(n + side * HALF);
      float hc = lowest;
      for (int j = 0; j < 4; j++) {
        float k = (float(j) + n2) / 4.0;
        vec2 uv = vUv + dir.xy * side * (radius * k * k + uTexel * 1.2);
        vec3 v = posAt(uv) - P;
        float dist = length(v);
        float fall = clamp(1.0 - (dist - uRadius * 0.35) / (uRadius * 0.65), 0.0, 1.0);
        hc = max(hc, mix(lowest, dot(v, V) / max(dist, 1e-4), fall));
      }
      h[s] = side * acos(clamp(hc, -1.0, 1.0));
    }
    float sn = sin(n), cn = cos(n);
    vis += len * 0.25 * ((cn + 2.0 * h[0] * sn - cos(2.0 * h[0] - n)) + (cn + 2.0 * h[1] * sn - cos(2.0 * h[1] - n)));
  }
  gl_FragColor = vec4(clamp(vis / float(SLICES), 0.0, 1.0), -z, 0.0, 1.0);
}`;

const BLUR_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tAO;
uniform vec2 uStep, uAOScale, uMaxUv;
void main() {
  vec2 c = textureLod(tAO, vUv * uAOScale, 0.0).rg;
  float sum = c.r, wsum = 1.0;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    vec2 s = textureLod(tAO, clamp(vUv * uAOScale + uStep * float(i), vec2(0.0), uMaxUv), 0.0).rg;
    float w = (1.0 - abs(float(i)) * 0.18) * exp(-abs(s.g - c.g) * 22.0 / (0.25 + c.g * 0.06));
    sum += s.r * w; wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, c.g, 0.0, 1.0);
}`;

const OUT_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tColor;
uniform vec2 uScale, uTexelC, uMaxUv;
uniform float uExposure;
#ifdef AO
uniform sampler2D tAO;
uniform vec2 uAOScale, uAOSize;
${DEPTH_GLSL}
#endif

vec3 neutral(vec3 c) {   // Khronos PBR Neutral, sama dengan view transform di Blender
  const float start = 0.8 - 0.04;
  const float desat = 0.15;
  c *= uExposure;
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < start) return c;
  float d = 1.0 - start;
  float np = 1.0 - d * d / (peak + d - start);
  c *= np / peak;
  return mix(c, vec3(np), 1.0 - 1.0 / (desat * (peak - np) + 1.0));
}
vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(1.055 * pow(c, vec3(0.41666)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}
// piksel rusak (NaN) dibuang di sini supaya tidak merembet ke tetangganya lewat FXAA
vec3 colorAt(vec2 uv) { return max(textureLod(tColor, clamp(uv, uTexelC * 0.5, uMaxUv), 0.0).rgb, vec3(0.0)); }

#ifdef FXAA
float lum(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)) * uExposure; return sqrt(l / (1.0 + l)); }
vec3 fxaa(vec2 uv) {
  vec3 m = colorAt(uv);
  float lm = lum(m);
  float nw = lum(colorAt(uv + vec2(-1.0, 1.0) * uTexelC)), ne = lum(colorAt(uv + uTexelC));
  float sw = lum(colorAt(uv - uTexelC)), se = lum(colorAt(uv + vec2(1.0, -1.0) * uTexelC));
  float lo = min(lm, min(min(nw, ne), min(sw, se))), hi = max(lm, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.035, hi * 0.11)) return m;
  vec2 dir = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
  float r = max((nw + ne + sw + se) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -8.0, 8.0) * uTexelC;
  vec3 a = 0.5 * (colorAt(uv + dir * (1.0 / 3.0 - 0.5)) + colorAt(uv + dir * (2.0 / 3.0 - 0.5)));
  vec3 b = a * 0.5 + 0.25 * (colorAt(uv - dir * 0.5) + colorAt(uv + dir * 0.5));
  float lb = lum(b);
  return lb < lo || lb > hi ? a : b;
}
#endif

void main() {
  vec2 uv = vUv * uScale;
#ifdef FXAA
  vec3 c = fxaa(uv);
#else
  vec3 c = colorAt(uv);
#endif
#ifdef AO
  float d = textureLod(tDepth, vUv * uDepthScale, 0.0).r;
  if (d < 0.99999) {
    float z = -viewZ(d);
    // perbesar AO dengan bobot kedalaman: tidak merembes melewati tepi benda
    vec2 px = vUv * uAOScale * uAOSize - 0.5;
    vec2 f = fract(px);
    ivec2 i0 = ivec2(floor(px)), lim = ivec2(uAOScale * uAOSize + 0.5) - 1;
    float sum = 0.0, ws = 1e-4;
    for (int k = 0; k < 4; k++) {
      ivec2 o = ivec2(k & 1, k >> 1);
      vec2 s = texelFetch(tAO, clamp(i0 + o, ivec2(0), lim), 0).rg;
      float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.01;
      w *= 1.0 / (0.02 + abs(s.g - z) / (0.2 + z * 0.02));
      sum += s.r * w; ws += w;
    }
    float ao = sum / ws;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)) * uExposure;
    ao = mix(ao, 1.0, smoothstep(0.45, 1.5, l) * 0.55);       // permukaan terkena sinar langsung
    ao = mix(1.0, ao, 0.92 * exp(-z * 0.006));
    // pantulan antar permukaan: celah pada benda terang tidak menjadi abu-abu mati
    vec3 alb = clamp(c * uExposure, 0.0, 0.8);
    c *= max(vec3(ao), ((ao * (2.0404 * alb - 0.3324) + (-4.7951 * alb + 0.6417)) * ao + (2.7552 * alb + 0.6903)) * ao);
  }
#endif
  c = toSRGB(neutral(c));
  // derau halus sebelum 8 bit agar gradasi langit tidak bergaris
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

function pass(name: string, frag: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, string | number> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name, vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
  });
}

export class PostPipeline {
  /** ukuran target saat ini (piksel) */
  width = 1;
  height = 1;
  scale = 1;
  exposure = 1;
  private settings: QualitySettings;
  private scene: THREE.WebGLRenderTarget;
  private ao: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null;
  private ldr: THREE.WebGLRenderTarget | null = null;
  private smaa: SMAAPass | null = null;
  private readonly quad = new FullScreenQuad();
  private readonly packed: boolean;

  private readonly depthU = {
    tDepth: { value: null as THREE.Texture | null }, uDepthScale: { value: new THREE.Vector2(1, 1) },
    uProjA: { value: new THREE.Vector4() }, uProjB: { value: new THREE.Vector3() },
  };
  private readonly aoU = { ...this.depthU, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 0.7 }, uFar: { value: 140 } };
  private readonly blurU = {
    tAO: { value: null as THREE.Texture | null }, uStep: { value: new THREE.Vector2() }, uAOScale: { value: new THREE.Vector2(1, 1) }, uMaxUv: { value: new THREE.Vector2(1, 1) },
  };
  private readonly outU = {
    ...this.depthU, tColor: { value: null as THREE.Texture | null }, uScale: { value: new THREE.Vector2(1, 1) }, uTexelC: { value: new THREE.Vector2() },
    uMaxUv: { value: new THREE.Vector2(1, 1) }, uExposure: { value: 1 }, tAO: { value: null as THREE.Texture | null },
    uAOScale: { value: new THREE.Vector2(1, 1) }, uAOSize: { value: new THREE.Vector2(1, 1) },
  };
  private readonly aoMat = pass('GTAO', AO_FRAG, this.aoU, { SLICES: 2 });
  private readonly blurMat = pass('GTAOHalus', BLUR_FRAG, this.blurU);
  private outMat: THREE.ShaderMaterial;

  constructor(private readonly renderer: THREE.WebGLRenderer, settings: QualitySettings) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    gl.getExtension('EXT_color_buffer_float');
    // R11F_G11F_B10F: setengah memori RGBA16F, cukup untuk warna adegan
    const n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) as Int32Array | null;
    this.packed = !!n && n.length > 0 && n[0] >= 4;
    this.settings = settings;
    this.scene = this.makeScene(1, 1);
    this.outMat = this.makeOut();
  }

  private makeScene(w: number, h: number): THREE.WebGLRenderTarget {
    const s = this.settings, ao = s.ao !== 'off';
    const rt = new THREE.WebGLRenderTarget(w, h, {
      samples: s.samples, generateMipmaps: false, stencilBuffer: false,
      format: this.packed ? THREE.RGBFormat : THREE.RGBAFormat,
      type: this.packed ? THREE.UnsignedInt101111Type : THREE.HalfFloatType,
      resolveDepthBuffer: ao, storeMultisampledDepthBuffer: false,
    });
    rt.texture.name = 'adegan';
    if (ao) {
      rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
    }
    return rt;
  }

  private makeOut(): THREE.ShaderMaterial {
    const s = this.settings, d: Record<string, string> = {};
    if (s.samples === 0) d.FXAA = '';
    if (s.ao !== 'off') d.AO = '';
    return pass('Keluaran', OUT_FRAG, this.outU, d);
  }

  setQuality(s: QualitySettings): void {
    this.settings = s;
    const { width, height } = this;
    this.release();
    this.outMat.dispose();
    this.outMat = this.makeOut();
    this.scene = this.makeScene(width, height);
    if (s.ao !== 'off') {
      const make = () => new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      });
      this.ao = [make(), make()];
      this.aoMat.defines.SLICES = s.aoSlices;
      this.aoMat.needsUpdate = true;
    }
    if (s.smaa) {
      this.smaa ??= new SMAAPass();
      this.smaa.clear = true; // pass tepi memakai discard: tanpa pembersihan, tepi lama menumpuk
      this.ldr = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: false });
    }
    this.setSize(width, height);
  }

  setSize(w: number, h: number): void {
    this.width = w; this.height = h;
    this.scene.setSize(w, h);
    if (this.ao) {
      const k = this.settings.ao === 'half' ? 2 : 1;
      for (const t of this.ao) t.setSize(Math.ceil(w / k), Math.ceil(h / k));
    }
    this.ldr?.setSize(w, h);
    if (this.ldr) this.smaa?.setSize(w, h);
  }

  private area(rt: THREE.WebGLRenderTarget, w: number, h: number): void {
    rt.viewport.set(0, 0, w, h);
    rt.scissor.set(0, 0, w, h);
    rt.scissorTest = true;
  }

  /** ukuran area adegan setelah skala dinamis */
  sceneHeight(): number { return Math.max(1, Math.round(this.height * this.scale)); }

  /**
   * Render satu frame. `target` null = kanvas. w dan h = piksel area yang dipakai (tangkapan layar boleh lebih kecil dari target).
   */
  render(scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null = null, w = this.width, h = this.height, scale = this.scale): void {
    const r = this.renderer, rt = this.scene;
    const sw = Math.max(1, Math.round(w * scale)), sh = Math.max(1, Math.round(h * scale));
    const W = rt.width, H = rt.height;
    const auto = r.autoClear;
    this.area(rt, sw, sh);
    r.autoClear = true;
    r.setRenderTarget(rt);
    r.render(scene, camera);
    r.autoClear = false;

    const o = this.outU;
    o.uScale.value.set(sw / W, sh / H);
    o.uTexelC.value.set(1 / W, 1 / H);
    o.uMaxUv.value.set((sw - 0.5) / W, (sh - 0.5) / H);
    o.uExposure.value = this.exposure;
    o.tColor.value = rt.texture;

    if (this.ao && rt.depthTexture) {
      const [a, b] = this.ao;
      const k = this.settings.ao === 'half' ? 2 : 1;
      const aw = Math.max(1, Math.min(a.width, Math.ceil(sw / k))), ah = Math.max(1, Math.min(a.height, Math.ceil(sh / k)));
      const p = camera.projectionMatrix.elements, ortho = p[15] > 0.5;
      const d = this.depthU;
      d.tDepth.value = rt.depthTexture;
      d.uDepthScale.value.set(sw / W, sh / H);
      d.uProjA.value.set(p[0], p[5], p[8], p[9]);
      d.uProjB.value.set(p[10], p[14], ortho ? 1 : 0);
      this.aoU.uTexel.value.set(1 / aw, 1 / ah);
      this.area(a, aw, ah);
      this.area(b, aw, ah);
      this.draw(this.aoMat, a);
      const bl = this.blurU;
      bl.uAOScale.value.set(aw / a.width, ah / a.height);
      bl.uMaxUv.value.set((aw - 0.5) / a.width, (ah - 0.5) / a.height);
      bl.tAO.value = a.texture;
      bl.uStep.value.set(1 / a.width, 0);
      this.draw(this.blurMat, b);
      bl.tAO.value = b.texture;
      bl.uStep.value.set(0, 1 / a.height);
      this.draw(this.blurMat, a);
      o.tAO.value = a.texture;
      o.uAOScale.value.set(aw / a.width, ah / a.height);
      o.uAOSize.value.set(a.width, a.height);
    }

    if (this.smaa && this.ldr && target === null) {
      this.draw(this.outMat, this.ldr);
      this.smaa.renderToScreen = true;
      this.smaa.render(r, this.ldr, this.ldr, 0, false);
    } else {
      this.draw(this.outMat, target);
    }
    r.autoClear = auto;
  }

  /** false bila target adegan membeku: dua warna berbeda dituang bergantian, dan hasil bacanya harus ikut berbeda. */
  alive(): boolean {
    const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false }), px = new Uint8Array(4), kosong = new THREE.Scene(), cam = new THREE.Camera();
    const baca = (hex: number): number[] => {
      kosong.background = new THREE.Color(hex);
      this.render(kosong, cam, rt, 4, 4, 1);
      this.renderer.readRenderTargetPixels(rt, 1, 1, 1, 1, px);
      return [px[0], px[1], px[2]];
    };
    const p = baca(0x203048), q = baca(0xc0a060);
    this.renderer.setRenderTarget(null);
    rt.dispose();
    return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 60;
  }

  private draw(m: THREE.Material, target: THREE.WebGLRenderTarget | null): void {
    this.renderer.setRenderTarget(target);
    this.quad.material = m;
    this.quad.render(this.renderer);
  }

  private release(): void {
    this.scene.depthTexture?.dispose();
    this.scene.dispose();
    if (this.ao) for (const t of this.ao) t.dispose();
    this.ldr?.dispose();
    this.smaa?.dispose();
    this.ao = null; this.ldr = null; this.smaa = null;
  }

  dispose(): void {
    this.release();
    this.aoMat.dispose(); this.blurMat.dispose(); this.outMat.dispose();
    this.quad.dispose();
  }
}
