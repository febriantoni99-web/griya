/** Langit prosedural, matahari dan bulan tropis, cahaya langit, serta environment map. */
import * as THREE from 'three';
import type { WeatherState } from './weather';

export const SUNRISE = 5.75;
export const SUNSET = 18;

const TILT = THREE.MathUtils.degToRad(14); // matahari siang condong ke jalan (+Z) sehingga fasad terang
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

/** Arah menuju matahari. Terbit di +X, terbenam di -X, tepat di cakrawala pada SUNRISE dan SUNSET. */
export function sunDirection(hour: number, out: THREE.Vector3): THREE.Vector3 {
  const h = ((hour % 24) + 24) % 24;
  const day = SUNSET - SUNRISE;
  let a: number;
  if (h >= SUNRISE && h <= SUNSET) a = (Math.PI * (h - SUNRISE)) / day;
  else a = Math.PI + (Math.PI * (h > SUNSET ? h - SUNSET : h + 24 - SUNSET)) / (24 - day);
  const s = Math.sin(a);
  return out.set(Math.cos(a), s * Math.cos(TILT), s * Math.sin(TILT));
}

/** Bulan berseberangan dengan matahari, condong sedikit lebih jauh supaya malam punya arah bayangan sendiri. */
export function moonDirection(hour: number, out: THREE.Vector3): THREE.Vector3 {
  sunDirection(hour, out);
  const s = -out.y / Math.cos(TILT);
  return out.set(-out.x, s * 0.86, s * 0.51 + 0.12).normalize();
}

// y = sinus ketinggian matahari | zenit | cakrawala | pendar matahari | warna cahaya | intensitas cahaya
const KEYS: readonly (readonly number[])[] = [
  [-0.4, 0.006, 0.011, 0.03, 0.02, 0.032, 0.066, 0, 0, 0, 1, 0.4, 0.2, 0],
  [-0.16, 0.012, 0.023, 0.066, 0.055, 0.058, 0.11, 0.1, 0.045, 0.04, 1, 0.4, 0.2, 0],
  [-0.03, 0.045, 0.08, 0.2, 0.36, 0.22, 0.2, 0.85, 0.3, 0.12, 1, 0.38, 0.16, 0],
  [0.05, 0.095, 0.165, 0.37, 0.68, 0.43, 0.3, 1.25, 0.52, 0.18, 1, 0.47, 0.2, 0.9],
  [0.18, 0.13, 0.27, 0.6, 0.72, 0.64, 0.56, 0.85, 0.52, 0.26, 1, 0.67, 0.4, 2.4],
  [0.42, 0.115, 0.285, 0.68, 0.6, 0.73, 0.84, 0.42, 0.36, 0.28, 1, 0.86, 0.69, 3.3],
  [1, 0.085, 0.25, 0.66, 0.53, 0.71, 0.9, 0.3, 0.3, 0.28, 1, 0.95, 0.87, 3.7],
];
const WIDTH = KEYS[0].length - 1;

function sampleKeys(y: number, out: Float64Array): void {
  const last = KEYS.length - 1;
  let i = 0;
  while (i < last - 1 && y > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  for (let k = 0; k < WIDTH; k++) out[k] = a[k + 1] + (b[k + 1] - a[k + 1]) * t;
}

/** Derau ubin RGBA: R fbm besar, G fbm halus. Dihitung sekali agar shader awan cukup beberapa bacaan tekstur. */
export function cloudNoise(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const hash = (x: number, y: number, s: number): number => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const value = (u: number, v: number, cells: number, s: number): number => {
    const x = u * cells, y = v * cells;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
    const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  for (let y = 0, o = 0; y < size; y++) {
    for (let x = 0; x < size; x++, o += 4) {
      const u = x / size, v = y / size;
      let big = 0, fine = 0;
      for (let k = 0; k < 5; k++) big += value(u, v, 4 << k, k + 1) * 0.5 ** (k + 1);
      for (let k = 0; k < 4; k++) fine += (1 - Math.abs(value(u, v, 8 << k, k + 11) * 2 - 1)) * 0.5 ** (k + 1);
      data[o] = clamp(big / 0.97, 0, 1) * 255;
      data[o + 1] = clamp(fine / 0.94, 0, 1) * 255;
      data[o + 2] = 0;
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vec2 p = position.xy;
  gl_Position = vec4(p, 1.0, 1.0);
  // arah pandang langsung dari matriks proyeksi: berlaku untuk perspektif, ortografik, dan kamera kubus
  vec3 v = projectionMatrix[3][3] > 0.5
    ? vec3(0.0, 0.0, -1.0)
    : vec3((p.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (p.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
  vDir = transpose(mat3(viewMatrix)) * v;
}`;

const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGlow, uGround, uSunDir, uMoonDir, uSunColor, uCloudLit, uCloudShade;
uniform vec4 uCloud;    // tutupan, kepekatan, geser x, geser z
uniform float uStars, uMoon, uDisc, uHaze, uFlash, uSat;
uniform sampler2D uNoise;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float cloudAt(vec2 uv) {
  float big = texture2D(uNoise, uv * 0.11 + uCloud.zw).r;
  float mid = texture2D(uNoise, uv * 0.31 + uCloud.zw * 2.1).r;
  float fine = texture2D(uNoise, uv * 0.93 + uCloud.zw * 3.3).g;
  return big * 0.62 + mid * 0.27 + fine * 0.13;
}

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  float ct = dot(d, uSunDir);

  vec3 col = mix(uHorizon, uZenith, 1.0 - exp(-up * mix(4.2, 1.6, uHaze)));
  float low = exp(-up * 7.0);
  col += uGlow * (pow(max(ct, 0.0), 6.0) * 0.35 * (0.35 + low) + pow(max(ct, 0.0), 60.0) * 0.45);

  if (d.y > -0.02) {
    if (uStars > 0.01) {
      vec3 q = d * 150.0;
      vec3 cell = floor(q);
      float h = hash13(cell);
      if (h > 0.9915) {
        vec3 c = cell + 0.3 + 0.4 * vec3(hash13(cell + 7.0), hash13(cell + 13.0), hash13(cell + 19.0));
        float r = length(q - c);
        col += uStars * smoothstep(0.32, 0.0, r) * (0.3 + 1.6 * fract(h * 917.0)) * mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.87, 1.0), fract(h * 371.0)) * smoothstep(0.0, 0.25, d.y);
      }
    }
    if (uMoon > 0.01) {
      float cm = dot(d, uMoonDir);
      float disc = smoothstep(0.99972, 0.99980, cm);
      vec2 s = (d - uMoonDir).xy * 60.0;
      float mare = 0.72 + 0.28 * texture2D(uNoise, s * 0.12 + 0.3).r * 1.4;
      col += uMoon * (vec3(1.0, 0.97, 0.88) * disc * mare * 1.5 + vec3(0.32, 0.42, 0.62) * (pow(max(cm, 0.0), 700.0) * 0.35 + pow(max(cm, 0.0), 40.0) * 0.05));
    }
    float disc = smoothstep(0.99955, 0.99978, ct) * uDisc;
    float a = 0.0;
    if (uCloud.x > 0.01 && d.y > 0.0) {
      vec2 uv = d.xz / (d.y + 0.16) * 1.5;
      float n = cloudAt(uv);
      float edge = mix(0.70, 0.24, uCloud.x);
      a = smoothstep(edge, edge + mix(0.13, 0.26, uCloud.x), n);
      // kerapatan ke arah matahari menentukan sisi terang dan sisi teduh
      float toward = cloudAt(uv + uSunDir.xz / (abs(uSunDir.y) + 0.4) * 0.22);
      float lit = clamp(0.62 + (n - toward) * mix(3.4, 1.5, uCloud.x) - (n - edge) * 0.55 * uCloud.y, 0.0, 1.0);
      vec3 cloud = mix(uCloudShade, uCloudLit, lit) + uGlow * pow(max(ct, 0.0), 5.0) * 0.4;
      cloud += vec3(0.75, 0.82, 1.0) * uFlash * (0.35 + 0.65 * n);
      a *= smoothstep(0.0, 0.16, d.y) * (1.0 - 0.92 * uHaze * uHaze);
      col = mix(col, cloud, a * 0.96);
    }
    col += uSunColor * disc * (1.0 - a) * 14.0;
  }
  col = mix(col, uGround, smoothstep(0.0, -0.28, d.y));
  // cahaya langit untuk benda dibuat lebih netral daripada langit yang terlihat (seperti white balance kamera)
  col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.03, 1.0, 0.96), col, uSat);
  gl_FragColor = vec4(col, 1.0);
}`;

const LUM_R = 0.2126, LUM_G = 0.7152, LUM_B = 0.0722;
const lum = (c: THREE.Color): number => c.r * LUM_R + c.g * LUM_G + c.b * LUM_B;

export class Sky {
  readonly group = new THREE.Group();
  /** satu sumber cahaya berbayang: matahari, lalu bulan pada malam hari */
  readonly light = new THREE.DirectionalLight(0xffffff, 1);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.3);
  /** arah menuju sumber cahaya aktif */
  readonly lightDir = new THREE.Vector3(0.3, 0.9, 0.2);
  readonly sunDir = new THREE.Vector3();
  readonly fog = new THREE.FogExp2(0xffffff, 0);
  /** pencahayaan akhir (dipakai tone mapping) */
  exposure = 1;
  /** 0 siang .. 1 malam penuh */
  night = 0;
  readonly mesh: THREE.Mesh;

  private readonly uniforms;
  private readonly keys = new Float64Array(WIDTH);
  private readonly noise: THREE.DataTexture;
  private readonly envScene = new THREE.Scene();
  private readonly cube: THREE.WebGLCubeRenderTarget;
  private readonly cubeCam: THREE.CubeCamera;
  private readonly envMat: THREE.ShaderMaterial;
  private pmrem: THREE.PMREMGenerator | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envLum = 0;
  private envHour = 0;
  private envCloud = -99;
  private envAge = 1e9;
  private ambient = 0;
  private hour = 12;
  private readonly grey = new THREE.Color();

  constructor() {
    this.noise = cloudNoise();
    this.uniforms = {
      uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() }, uSunDir: { value: this.sunDir }, uMoonDir: { value: new THREE.Vector3() },
      uSunColor: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
      uCloud: { value: new THREE.Vector4() }, uStars: { value: 0 }, uMoon: { value: 0 }, uDisc: { value: 1 },
      uHaze: { value: 0 }, uFlash: { value: 0 }, uSat: { value: 1 }, uNoise: { value: this.noise },
    };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
    const mat = new THREE.ShaderMaterial({
      name: 'GriyaLangit', uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      depthWrite: false, depthFunc: THREE.LessEqualDepth, fog: false, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'langit';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1000; // terakhir di antara objek padat: hanya piksel kosong yang dihitung
    this.mesh.raycast = () => {};

    this.light.name = 'matahari';
    this.light.castShadow = true;
    this.light.shadow.camera.up.set(0, 0, 1); // lintasan matahari tidak pernah sejajar Z
    this.group.name = 'cahaya';
    this.group.add(this.mesh, this.light, this.light.target, this.hemi);

    // versi tanpa cakram matahari untuk environment map: cahaya langsung sudah ditangani DirectionalLight
    this.envMat = mat.clone();
    this.envMat.uniforms = { ...this.uniforms, uDisc: { value: 0 }, uStars: { value: 0 }, uSat: { value: 0.42 } };
    const envMesh = new THREE.Mesh(geo, this.envMat);
    envMesh.frustumCulled = false;
    this.envScene.add(envMesh);
    this.cube = new THREE.WebGLCubeRenderTarget(64, {
      type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false, minFilter: THREE.LinearFilter,
    });
    this.cubeCam = new THREE.CubeCamera(0.1, 10, this.cube);
  }

  /** Hitung semua warna dan cahaya untuk jam dan cuaca tertentu. Tanpa alokasi. */
  compute(hour: number, w: Readonly<WeatherState>): void {
    const u = this.uniforms, k = this.keys;
    this.hour = hour;
    sunDirection(hour, this.sunDir);
    moonDirection(hour, u.uMoonDir.value);
    const y = this.sunDir.y;
    sampleKeys(y, k);

    const over = smooth(w.cover, 0.35, 1); // seberapa jauh langit tertutup awan
    const daylight = smooth(y, -0.1, 0.25);
    this.night = 1 - smooth(y, -0.14, 0.04);

    const zen = u.uZenith.value.setRGB(k[0], k[1], k[2]);
    const hor = u.uHorizon.value.setRGB(k[3], k[4], k[5]);
    const glow = u.uGlow.value.setRGB(k[6], k[7], k[8]);
    // langit tertutup: abu-abu lembut dengan kecerahan mengikuti siang
    const g = (lum(hor) * 0.92 + lum(zen) * 0.1) * (1 - 0.55 * w.dark);
    this.grey.setRGB(g * 0.95, g, g * 1.06);
    zen.lerp(this.grey, Math.max(over * 0.9, w.haze * 0.85));
    hor.lerp(this.grey, Math.max(over * 0.82, w.haze * 0.75));
    glow.multiplyScalar(1 - 0.92 * over);
    u.uHaze.value = w.haze;

    const lit = u.uSunColor.value.setRGB(k[9], k[10], k[11]);
    const sunI = k[12];
    // puncak awan menerima cahaya matahari, dasarnya warna langit
    u.uCloudLit.value.copy(lit).multiplyScalar(0.004 + sunI * 0.25).lerp(this.grey, over * 0.75).add(this.tmp.copy(hor).multiplyScalar(0.18 + 0.25 * over));
    u.uCloudShade.value.copy(hor).lerp(zen, 0.35).multiplyScalar(0.9 - 0.42 * w.dark);
    if (daylight < 0.4) u.uCloudLit.value.lerp(hor, 0.5 * (1 - daylight / 0.4));

    u.uCloud.value.set(w.cover, 0.6 + w.dark, w.driftX, w.driftZ);
    u.uStars.value = this.night * (1 - over) * (1 - w.haze);
    u.uMoon.value = this.night * (1 - 0.93 * over) * (1 - 0.8 * w.haze);
    u.uDisc.value = 1 - Math.max(over, w.haze * 0.8);
    u.uFlash.value = w.flash;

    // sumber cahaya: matahari sampai cakrawala, lalu bulan
    const sunUp = y > -0.02;
    const L = this.light;
    if (sunUp) {
      this.lightDir.copy(this.sunDir);
      L.color.copy(lit);
      L.intensity = sunI * w.sun * smooth(y, -0.02, 0.05);
    } else {
      this.lightDir.copy(u.uMoonDir.value);
      L.color.setRGB(0.5, 0.65, 1);
      L.intensity = 0.62 * smooth(-y, 0.05, 0.3) * (0.25 + 0.75 * w.sun);
    }
    // bayangan tetap berada dalam peta bayangan: jangan biarkan terlalu mendatar
    if (this.lightDir.y < 0.13) { this.lightDir.y = 0.13; this.lightDir.normalize(); }

    // pantulan tanah untuk belahan bawah
    const ground = u.uGround.value.copy(lit).multiplyScalar(sunI * w.sun * Math.max(y, 0) * 0.055);
    ground.add(this.tmp.copy(zen).lerp(hor, 0.5).multiplyScalar(0.3));

    this.hemi.color.setRGB(0.5, 0.6, 0.86).lerp(this.tmp.setRGB(0.95, 0.97, 1).multiplyScalar(lum(hor)), daylight);
    this.hemi.groundColor.setRGB(0.24, 0.24, 0.27).lerp(this.tmp.copy(EARTH).multiplyScalar(lum(hor)), daylight);
    // lantai cahaya malam agar rumah tanpa lampu pun tetap terbaca
    this.hemi.intensity = 0.72 * (1 - daylight) + 0.62 * daylight + w.flash * 1.1;
    this.ambient = lum(zen) * 0.55 + lum(hor) * 0.45;

    // mata menyesuaikan diri: pagi, senja, dan malam dibuka lebih lebar
    this.exposure = 0.88 + 0.62 * this.night + (1 - this.night) * 0.62 * (1 - smooth(y, 0.02, 0.62)) + 0.42 * over * daylight * (0.6 + 0.4 * w.dark);
    this.fog.color.copy(hor).lerp(zen, 0.12);
    this.fog.density = w.fog;
  }
  private readonly tmp = new THREE.Color();

  /** true bila environment map digambar ulang pada frame ini */
  updateEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene, dt: number, minInterval: number): boolean {
    this.envAge += dt;
    let dh = Math.abs(this.hour - this.envHour);
    if (dh > 12) dh = 24 - dh;
    const u = this.uniforms;
    const cloud = u.uCloud.value.x + u.uHaze.value + u.uCloud.value.y;
    const dc = Math.abs(cloud - this.envCloud);
    const jump = dh > 0.4 || dc > 0.35;
    // kecerahan disamakan terus lewat intensitas, sehingga peta cukup diperbarui sesekali
    scene.environmentIntensity = this.envLum > 0 ? clamp(this.ambient / this.envLum, 0.4, 2.5) : 1;
    if (!((dh > 0.07 || dc > 0.03) && (this.envAge > minInterval || (jump && this.envAge > 0.25)))) return false;

    this.envAge = 0;
    this.envHour = this.hour;
    this.envCloud = cloud;
    this.envLum = this.ambient;
    const flash = u.uFlash.value;
    u.uFlash.value = 0;
    this.pmrem ??= new THREE.PMREMGenerator(renderer);
    this.cubeCam.update(renderer, this.envScene);
    this.envTarget = this.pmrem.fromCubemap(this.cube.texture as THREE.CubeTexture, this.envTarget as THREE.WebGLCubeRenderTarget | null) as THREE.WebGLRenderTarget;
    u.uFlash.value = flash;
    if (scene.environment !== this.envTarget.texture) scene.environment = this.envTarget.texture;
    scene.environmentIntensity = 1;
    return true;
  }

  /** setelah context lost isi target hilang */
  invalidate(): void {
    this.envCloud = -99; // memaksa penggambaran ulang pada frame berikutnya
    this.envAge = 1e9;
    this.envTarget?.dispose();
    this.pmrem?.dispose();
    this.envTarget = this.pmrem = null;
  }

  dispose(): void {
    this.invalidate();
    this.cube.dispose();
    this.noise.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.envMat.dispose();
    this.light.shadow.dispose();
  }
}

const EARTH = new THREE.Color(0.5, 0.46, 0.36);

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _up = new THREE.Vector3(0, 0, 1);

/**
 * Pasang frustum bayangan pada bola (center, radius). Pusat dibulatkan ke kelipatan texel di ruang cahaya,
 * sehingga tepi bayangan tidak berkedip saat kamera bergerak.
 */
export function fitShadow(light: THREE.DirectionalLight, dir: THREE.Vector3, center: THREE.Vector3, radius: number, size: number): void {
  const texel = (2 * radius) / size;
  _x.crossVectors(_up, dir).normalize();
  _y.crossVectors(dir, _x);
  const cx = center.dot(_x), cy = center.dot(_y), cz = center.dot(dir);
  const sx = Math.round(cx / texel) * texel, sy = Math.round(cy / texel) * texel;
  // kedalaman juga dibulatkan supaya bias tidak bergeser
  const sz = Math.round(cz);
  const t = light.target.position;
  t.set(0, 0, 0).addScaledVector(_x, sx).addScaledVector(_y, sy).addScaledVector(dir, sz);
  const back = radius + (radius > 110 ? 280 : 60); // gedung tinggi di kota tetap berada di depan kamera bayangan
  light.position.copy(t).addScaledVector(dir, back);
  const cam = light.shadow.camera;
  if (cam.right !== radius || cam.far !== back + radius + 10) {
    cam.left = cam.bottom = -radius;
    cam.right = cam.top = radius;
    cam.near = 0.5;
    cam.far = back + radius + 10;
    cam.updateProjectionMatrix();
  }
  light.shadow.radius = clamp(0.075 / texel, 1.6, 4); // lebar tepi lembut tetap dalam meter
  light.shadow.normalBias = texel * 1.4;
  light.shadow.bias = -0.00012;
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
}

const LEVELS = [10, 14, 20, 28, 40, 56, 78, 110, 160, 230, 320];
/** Radius bertingkat dengan histeresis: ukuran texel tetap selama zoom kecil. */
export function shadowRadius(want: number, current: number, cap = 110): number {
  want = Math.min(want, cap);
  if (current > 0 && want <= current && want > current * 0.62) return current;
  for (let i = 0; i < LEVELS.length; i++) if (LEVELS[i] >= want) return LEVELS[i];
  return LEVELS[LEVELS.length - 1];
}

let patched = false;
/** Bayangan PCF: 8 sampel dan memudar di tepi peta, menggantikan potongan tegas bawaan three. */
export function patchShadowChunk(): boolean {
  if (patched) return true;
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const taps = /shadow = \(\s*(?:texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( \d, 5, phi \) \* radius, shadowCoord\.z \) \)\s*\+?\s*){5}\) \* 0\.2;/;
  if (!taps.test(src)) return false;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.replace(taps, /* glsl */`
				shadow = 0.0;
				for ( int i = 0; i < 8; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 8, phi ) * radius, shadowCoord.z ) );
				vec2 edge = abs( shadowCoord.xy * 2.0 - 1.0 );
				shadow = mix( shadow * 0.125, 1.0, smoothstep( 0.86, 1.0, max( edge.x, edge.y ) ) );`);
  patched = true;
  return true;
}
