/** Cuaca: transisi halus, hujan dan percikan di GPU, kilat, serta uniform basah dan angin bersama. */
import * as THREE from 'three';
import type { WeatherKind } from '../contracts';

export interface WeatherState {
  /** tutupan awan 0..1 */
  cover: number;
  /** kegelapan awan 0..1 */
  dark: number;
  /** pengali cahaya langsung */
  sun: number;
  /** kabut pada langit 0..1 */
  haze: number;
  /** kepadatan FogExp2 */
  fog: number;
  rain: number;
  wind: number;
  driftX: number;
  driftZ: number;
  flash: number;
}

type Preset = readonly [cover: number, dark: number, sun: number, haze: number, fog: number, rain: number, wind: number];
export const WEATHER: Record<WeatherKind, Preset> = {
  cerah: [0.3, 0, 1, 0, 0.0011, 0, 0.25],
  berawan: [0.6, 0.1, 0.8, 0.05, 0.0014, 0, 0.35],
  mendung: [0.95, 0.55, 0.2, 0.12, 0.0028, 0, 0.5],
  gerimis: [0.92, 0.42, 0.26, 0.25, 0.0045, 0.3, 0.35],
  hujan: [1, 0.7, 0.1, 0.35, 0.0075, 0.75, 0.6],
  badai: [1, 1, 0.05, 0.45, 0.0105, 1, 1],
  kabut: [0.55, 0.1, 0.32, 1, 0.026, 0, 0.1],
};

/** Nilai tujuan: intensitas 0 mendekati cuaca cerah, 1 penuh. */
export function weatherTarget(kind: WeatherKind, intensity: number, out: Float64Array): Float64Array {
  const p = WEATHER[kind], base = WEATHER.cerah;
  const t = kind === 'cerah' ? 1 : 0.45 + 0.55 * THREE.MathUtils.clamp(intensity, 0, 1);
  for (let i = 0; i < p.length; i++) out[i] = base[i] + (p[i] - base[i]) * t;
  return out;
}

/** Uniform bersama. `uniforms.uWetness` 0 kering .. 1 basah; `uWind` = (arah x, arah z, kekuatan, detik). */
export const uniforms = {
  uWetness: { value: 0 },
  uWind: { value: new THREE.Vector4(0.8, 0.6, 0.25, 0) },
};

/**
 * Objek di lapisan ini tidak terlihat kamera, tetapi tetap menahan hujan. Berguna untuk atap yang
 * disembunyikan: `mesh.layers.set(RAIN_LAYER)`.
 */
export const RAIN_LAYER = 3;

/**
 * Buat material luar ruang bereaksi terhadap `uniforms.uWetness`: permukaan yang menghadap ke atas menjadi
 * lebih gelap dan licin. Panggil sekali sebelum material pertama kali dirender. Jangan dipakai di dalam rumah.
 */
export function applyWetness(mat: THREE.MeshStandardMaterial, strength = 1): void {
  if (mat.userData.basah) return;
  mat.userData.basah = true;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  const amount = { value: strength };
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uWetAmount = amount;
    shader.fragmentShader = `uniform float uWetness;\nuniform float uWetAmount;\n${shader.fragmentShader.replace(
      '#include <lights_physical_fragment>',
      /* glsl */`
      float basah = uWetness * uWetAmount * smoothstep(0.35, 0.9, dot(normal, normalize(viewMatrix[1].xyz)));
      diffuseColor.rgb *= 1.0 - 0.38 * basah;
      roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.16), basah * 0.85);
      #include <lights_physical_fragment>`)}`;
  };
  mat.customProgramCacheKey = () => `${prevKey()}|basah`;
}

const AREA = 72;       // sisi peta atap hujan, meter
const TOP = 60;
const BOX = new THREE.Vector3(34, 22, 34);

const HEIGHT_GLSL = /* glsl */`
uniform sampler2D uRoof;
uniform vec3 uRoofArea; // pusat x, pusat z, sisi
float roofHeight(vec2 xz) {
  vec2 uv = vec2((xz.x - uRoofArea.x) / uRoofArea.z + 0.5, 0.5 - (xz.y - uRoofArea.y) / uRoofArea.z);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  return ${TOP.toFixed(1)} - 0.1 - textureLod(uRoof, uv, 0.0).r * ${(TOP + 5).toFixed(1)};
}`;

const RAIN_VERT = /* glsl */`
attribute vec4 seed;
uniform vec3 uBox, uCenter, uFall, uVel;
uniform float uPixel, uStreak;
varying vec2 vUv;
varying float vFade;
${HEIGHT_GLSL}
void main() {
  vUv = position.xy;
  vec3 p = mod(seed.xyz * uBox + uFall - uCenter + 0.5 * uBox, uBox) + uCenter - 0.5 * uBox;
  vec3 axis = normalize(uVel);
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam);
  vec3 side = normalize(cross(axis, toCam));
  float w = max(0.0035, dist * uPixel * 0.75);
  float len = uStreak * (0.6 + 0.8 * seed.w);
  vec3 q = p + axis * (position.y - 0.5) * len + side * (position.x - 0.5) * 2.0 * w;
  vec3 e = abs(p - uCenter) / (0.5 * uBox);
  vFade = smoothstep(0.7, 2.2, dist) * (1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)))) * min(1.0, 0.0065 / w);
  gl_Position = p.y < roofHeight(p.xz) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(q, 1.0);
}`;
const RAIN_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uAlpha;
varying vec2 vUv;
varying float vFade;
void main() {
  float a = (1.0 - abs(vUv.x * 2.0 - 1.0)) * smoothstep(0.0, 0.25, vUv.y) * (1.0 - vUv.y * 0.45);
  gl_FragColor = vec4(uColor, a * vFade * uAlpha);
}`;

const SPLASH_VERT = /* glsl */`
attribute vec4 seed;
uniform vec3 uCenter;
uniform float uClock, uReach;
varying vec2 vUv;
varying float vLife;
${HEIGHT_GLSL}
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vUv = position.xy * 2.0 - 1.0;
  float t = uClock * (1.8 + seed.z) + seed.w * 64.0;
  float n = mod(floor(t), 512.0);
  vLife = fract(t);
  vec2 xz = uCenter.xz + (vec2(h(seed.x * 91.7 + n * 1.37), h(seed.y * 57.3 + n * 2.11)) - 0.5) * uReach;
  float y = roofHeight(xz);
  float r = mix(0.012, 0.055 + 0.04 * seed.z, sqrt(vLife));
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x + vUv.x * r, y + 0.012, xz.y + vUv.y * r, 1.0);
}`;
const SPLASH_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uAlpha;
varying vec2 vUv;
varying float vLife;
void main() {
  float d = length(vUv);
  float ring = smoothstep(0.55, 0.8, d) * (1.0 - smoothstep(0.85, 1.0, d));
  gl_FragColor = vec4(uColor, ring * (1.0 - vLife) * uAlpha);
}`;

function quads(count: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(count * 4);
  let s = 1234567;
  for (let i = 0; i < seed.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; seed[i] = s / 4294967296; }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = 0;
  return g;
}

export class Weather {
  readonly state: WeatherState = { cover: 0.3, dark: 0, sun: 1, haze: 0, fog: 0.001, rain: 0, wind: 0.25, driftX: 0, driftZ: 0, flash: 0 };
  readonly group = new THREE.Group();
  private readonly cur = new Float64Array(7);
  private readonly target = new Float64Array(7);
  private fresh = true;
  private readonly rain: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly splash: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly rainU;
  private readonly splashU;
  private maxDrops = 3500;
  // peta ketinggian penahan hujan
  private readonly roofCam = new THREE.OrthographicCamera(-AREA / 2, AREA / 2, AREA / 2, -AREA / 2, 0.1, TOP + 5.1);
  private readonly roof: THREE.WebGLRenderTarget;
  private readonly roofMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
  private roofAge = 1e9;
  // kilat
  private nextBolt = 6;
  private boltAge = 99;
  private boltPeak = 0;
  private seed = 90210;
  private readonly calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  constructor() {
    weatherTarget('cerah', 1, this.target);
    this.cur.set(this.target);
    const depth = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.roof = new THREE.WebGLRenderTarget(512, 512, { depthTexture: depth, generateMipmaps: false });
    this.roofMat.colorWrite = false;
    this.roofCam.layers.enable(RAIN_LAYER);
    this.roofCam.up.set(0, 0, -1);

    const area = { value: new THREE.Vector3(0, 0, AREA) };
    const roof = { value: depth };
    const color = { value: new THREE.Color() };
    this.rainU = {
      uBox: { value: BOX }, uCenter: { value: new THREE.Vector3() }, uFall: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3(0, -9, 0) },
      uPixel: { value: 0.001 }, uStreak: { value: 0.4 }, uColor: color, uAlpha: { value: 0.3 }, uRoof: roof, uRoofArea: area,
    };
    this.splashU = {
      uCenter: { value: new THREE.Vector3() }, uClock: { value: 0 }, uReach: { value: 26 }, uColor: color, uAlpha: { value: 0.4 }, uRoof: roof, uRoofArea: area,
    };
    const make = (u: Record<string, THREE.IUniform>, vs: string, fs: string, n: number, name: string) => {
      const m = new THREE.Mesh(quads(n), new THREE.ShaderMaterial({
        name, uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      }));
      m.name = name;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      m.renderOrder = 900;
      m.raycast = () => {};
      return m;
    };
    this.rain = make(this.rainU, RAIN_VERT, RAIN_FRAG, 9000, 'hujan');
    this.splash = make(this.splashU, SPLASH_VERT, SPLASH_FRAG, 1400, 'percik');
    this.group.name = 'cuaca';
    this.group.add(this.rain, this.splash);
  }

  setDrops(n: number): void { this.maxDrops = Math.min(n, 9000); }

  set(kind: WeatherKind, intensity: number): void {
    weatherTarget(kind, intensity, this.target);
    if (this.fresh) this.snap();
    this.fresh = false;
  }

  /** lompat ke tujuan tanpa transisi */
  snap(): void {
    this.cur.set(this.target);
    uniforms.uWetness.value = this.target[5] > 0 ? Math.min(1, 0.35 + this.target[5]) : 0;
    this.roofAge = 1e9;
  }

  private random(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  update(dt: number, elapsed: number): void {
    const s = this.state, c = this.cur, k = 1 - Math.exp(-dt * 0.55);
    for (let i = 0; i < c.length; i++) c[i] += (this.target[i] - c[i]) * k;
    s.cover = c[0]; s.dark = c[1]; s.sun = c[2]; s.haze = c[3]; s.fog = c[4]; s.wind = c[6];
    s.rain = c[5] < 0.012 ? 0 : c[5];

    const wind = uniforms.uWind.value;
    const drift = dt * (0.0009 + 0.0035 * s.wind);
    s.driftX = (s.driftX + wind.x * drift) % 10;
    s.driftZ = (s.driftZ + wind.y * drift) % 10;
    wind.z = s.wind * (1 + 0.35 * Math.sin(elapsed * 0.6) * Math.sin(elapsed * 0.23 + 1.3));
    wind.w = elapsed;

    // tanah basah lebih cepat daripada kering
    const wet = uniforms.uWetness, goal = s.rain > 0 ? Math.min(1, 0.35 + s.rain) : 0;
    wet.value += (goal - wet.value) * (1 - Math.exp(-dt * (goal > wet.value ? 0.35 : 0.05)));

    // kilat: naik 0,15 detik, meredup sekitar 1 detik, paling cepat tiap 8 detik
    s.flash = 0;
    if (c[5] > 0.9 && !this.calm?.matches) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) { this.boltAge = 0; this.boltPeak = 0.3 + 0.5 * this.random(); this.nextBolt = 8 + 13 * this.random(); }
    }
    if (this.boltAge < 3) {
      const t = this.boltAge;
      s.flash = this.boltPeak * (t < 0.15 ? t / 0.15 : Math.exp(-(t - 0.15) * 2.6));
      this.boltAge += dt;
    }
  }

  /** Siapkan partikel dan peta atap untuk frame ini. */
  prepare(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, focus: THREE.Vector3, sky: { horizon: THREE.Color; night: number; mesh: THREE.Object3D }, viewHeight: number, dt: number): void {
    const s = this.state;
    const on = s.rain > 0;
    this.rain.visible = on && (camera as THREE.PerspectiveCamera).isPerspectiveCamera === true;
    this.splash.visible = on;
    if (!on) { this.roofAge = 1e9; return; }

    const r = this.rainU, wind = uniforms.uWind.value;
    const vel = r.uVel.value.set(wind.x * s.wind * 2.6, -(6 + 3.5 * s.rain), wind.y * s.wind * 2.6);
    const f = r.uFall.value.addScaledVector(vel, dt);
    f.set(f.x % BOX.x, f.y % BOX.y, f.z % BOX.z);
    // kotak hujan di depan kamera
    const e = camera.matrixWorld.elements;
    const ahead = 9;
    r.uCenter.value.set(e[12] - e[8] * ahead, Math.max(e[13] - e[9] * ahead, BOX.y * 0.42), e[14] - e[10] * ahead);
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 45;
    r.uPixel.value = (2 * Math.tan((fov * Math.PI) / 360)) / Math.max(1, viewHeight);
    r.uStreak.value = 0.28 + 0.3 * s.rain;
    r.uColor.value.copy(sky.horizon).multiplyScalar(1.15).addScalar(0.05 + 0.035 * sky.night + s.flash * 0.3);
    r.uAlpha.value = 0.34 + 0.16 * s.rain;
    this.rain.geometry.instanceCount = Math.floor(this.maxDrops * s.rain);
    const p = this.splashU;
    p.uClock.value = (p.uClock.value + dt) % 512;
    p.uCenter.value.copy(focus);
    p.uAlpha.value = 0.5;
    this.splash.geometry.instanceCount = Math.floor(Math.min(1400, this.maxDrops * 0.28) * s.rain);

    // peta atap: digambar ulang tiap 2 detik atau saat area pandang bergeser jauh
    this.roofAge += dt;
    const a = r.uRoofArea.value;
    const moved = Math.max(Math.abs(focus.x - a.x), Math.abs(focus.z - a.y));
    if (this.roofAge > 2 || moved > 10) {
      this.roofAge = 0;
      a.x = Math.round(focus.x); a.y = Math.round(focus.z);
      this.roofCam.position.set(a.x, TOP, a.y);
      this.roofCam.lookAt(a.x, 0, a.y);
      const auto = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, over = scene.overrideMaterial, bg = sky.mesh.visible;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      scene.overrideMaterial = this.roofMat;
      sky.mesh.visible = false;
      this.group.visible = false;
      const rt = renderer.getRenderTarget(), clear = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setRenderTarget(this.roof);
      renderer.render(scene, this.roofCam);
      renderer.setRenderTarget(rt);
      renderer.autoClear = clear;
      this.group.visible = true;
      sky.mesh.visible = bg;
      scene.overrideMaterial = over;
      renderer.shadowMap.autoUpdate = auto;
      renderer.shadowMap.needsUpdate = need;
    }
  }

  invalidate(): void { this.roofAge = 1e9; }

  dispose(): void {
    this.rain.geometry.dispose(); this.rain.material.dispose();
    this.splash.geometry.dispose(); this.splash.material.dispose();
    this.roof.depthTexture?.dispose();
    this.roof.dispose();
    this.roofMat.dispose();
  }
}
