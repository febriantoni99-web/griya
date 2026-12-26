/**
 * Semua bangunan kota dalam beberapa BatchedMesh ("halaman") berukuran tetap: satu draw call per halaman, disaring per bangunan, LOD dicicil.
 * Halaman yang penuh tidak dibesarkan (mengunggah ulang puluhan MB membuat macet); halaman baru ditambahkan, dan ruang model yang tidak
 * dipakai lagi ditulis ulang. Koordinat dalam meter kota.
 */
import * as THREE from 'three';
import type { AssetLibrary, Engine, Id, Quality } from '../../contracts';
import { CELL, HOME_MODELS, homeStage, type Building, type CitySim, type ZoneId } from '../types';
import { instanceAlpha, type CityAtlas, type CityAtlasCore } from './atlas';

/* ---------------------------------------------------------------- aturan murni */

export interface Look {
  /** id aset atau rumah warga yang digambar, dan tahap rumah (4 = jadi) */
  model: Id; stage: number;
  /** bagian tinggi yang sudah berdiri 0..1, null = utuh */
  grown: number | null;
  /** alat proyek terlihat */
  site: boolean;
}
/** Bagian awal pembangunan saat naik tingkat: bangunan lama masih berdiri. */
export const OLD_SHARE = 0.18;
const HOMES = new Set(HOME_MODELS.map((m) => m.id));
export const isHome = (model: Id): boolean => HOMES.has(model);
export function lookOf(b: Pick<Building, 'model' | 'progress' | 'from'>): Look {
  if (b.progress >= 1) return { model: b.model, stage: 4, grown: null, site: false };
  if (b.from && b.progress < OLD_SHARE) return { model: b.from, stage: 4, grown: null, site: true };
  const p = b.from ? (b.progress - OLD_SHARE) / (1 - OLD_SHARE) : b.progress;
  return isHome(b.model) ? { model: b.model, stage: homeStage(p), grown: null, site: true } : { model: b.model, stage: 4, grown: Math.max(0.02, p), site: true };
}

/** Tingkat LOD menurut jarak (m) untuk benda berdiagonal `size`; `now` memberi histeresis 8%. */
export function lodFor(distance: number, size: number, count: number, scale: number, now = -1): number {
  const near = Math.max(18, size * 4.2) * scale, steps = [near, near * 2.3, near * 5.5];
  let l = 0;
  while (l < count - 1 && l < steps.length && distance > steps[l] * (now >= 0 ? (now > l ? 0.92 : 1.08) : 1)) l++;
  return l;
}
const QUALITY: Record<Quality, { lod: number; budget: number }> = { low: { lod: 0.5, budget: 450e3 }, medium: { lod: 0.85, budget: 620e3 }, high: { lod: 1.5, budget: 1.6e6 }, ultra: { lod: 2.4, budget: 3e6 } };

const TINTS = ['#ffffff', '#fff6e6', '#f2f7ff', '#eef7ec', '#ffe9dc', '#f6efe0', '#e3ecf6', '#fff3cf', '#e9e4dc', '#ffdccb', '#dfeee9', '#f4e4ee'].map((c) => new THREE.Color(c));
/** Warna dinding dari ragam 0..255. */
export function tintOf(variant: number, out = new THREE.Color()): THREE.Color {
  return out.copy(TINTS[variant % TINTS.length]).multiplyScalar(0.9 + ((variant >> 4) / 15) * 0.18);
}

/** Tinggi kotak pengganti untuk bangunan yang asetnya belum ada: sengaja rendah supaya tidak mencolok. */
export const boxHeight = (zone: ZoneId | null, level: number): number =>
  (zone === 'rumah' || zone === 'tani' ? [3.2, 3.4, 6.4, 6.8, 7.2] : zone === 'industri' ? [5, 6, 7, 8, 9] : [3.6, 5, 7.2, 9.6, 12])[Math.min(5, Math.max(1, level)) - 1];

/* ---------------------------------------------------------------- halaman geometri */

interface Slot { ids: number[]; verts: number[]; indices: number[] }
interface Baked { key: string; page: Page; slot: Slot; tris: number[]; height: number; size: number; users: number; usedAt: number }

/** batas gambar bangunan rendah di Mode Bangun dan Hidup, meter */
const NEAR_LIMIT = 520;
const PAGE_V = 240_000, PAGE_I = 620_000;
class Page extends THREE.BatchedMesh {
  private room = 128;
  private live = 0;
  constructor(atlas: CityAtlasCore, verts: number, indices: number) {
    super(128, verts, indices, atlas.material('batch'));
    this.name = 'bangunan_kota';
    this.frustumCulled = false;             // tiap bangunan disaring sendiri
    this.sortObjects = true;                // depan ke belakang: piksel yang tertutup tidak dihitung
    this.castShadow = this.receiveShadow = true;
    this.customDepthMaterial = atlas.depth;
    this.matrixAutoUpdate = false;
    this.raycast = () => {};
  }
  fits(v: number, i: number): boolean { return this.unusedVertexCount >= v && this.unusedIndexCount >= i; }
  put(geometry: number, matrix: THREE.Matrix4, color: THREE.Vector4): number {
    if (this.live >= this.room) this.setInstanceCount((this.room *= 2));
    this.live++;
    const id = this.addInstance(geometry);
    this.setMatrixAt(id, matrix);
    this.setColorAt(id, color);
    return id;
  }
  take(id: number): void { this.deleteInstance(id); this.live--; }
}

class Library {
  readonly pages: Page[] = [];
  private readonly models = new Map<string, Baked>();
  constructor(private readonly root: THREE.Group, private readonly atlas: CityAtlasCore) {}
  get(key: string): Baked | undefined { return this.models.get(key); }
  /** Semua LOD satu model masuk halaman yang sama supaya tingkatnya bisa ditukar tanpa memindahkan instance. */
  add(key: string, lods: THREE.BufferGeometry[], now: number): Baked {
    const verts = lods.map((g) => g.getAttribute('position').count), indices = lods.map((g) => g.index!.count), sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
    const V = sum(verts), I = sum(indices);
    let page = this.pages.find((p) => p.fits(V, I)), slot: Slot | null = null;
    if (!page) {
      // tulis ulang ruang model yang tidak dipakai
      let best: Baked | null = null;
      for (const m of this.models.values()) if (!m.users && m.usedAt < now - 5 && m.slot.ids.length === lods.length && m.slot.verts.every((v, i) => v >= verts[i] && m.slot.indices[i] >= indices[i]) && (!best || sum(m.slot.verts) < sum(best.slot.verts))) best = m;
      if (best) { page = best.page; slot = best.slot; this.models.delete(best.key); lods.forEach((g, i) => page!.setGeometryAt(slot!.ids[i], g)); }
    }
    if (!page) { page = new Page(this.atlas, Math.max(PAGE_V, V), Math.max(PAGE_I, I)); this.pages.push(page); this.root.add(page); }
    slot ??= { ids: lods.map((g) => page!.addGeometry(g)), verts, indices };
    const box = lods[0].boundingBox!, m: Baked = { key, page, slot, tris: indices.map((n) => n / 3), height: Math.max(0.5, box.max.y), size: box.min.distanceTo(box.max), users: 0, usedAt: now };
    this.models.set(key, m);
    return m;
  }
  dispose(): void { for (const p of this.pages) { p.removeFromParent(); p.dispose(); } this.pages.length = 0; this.models.clear(); }
}

/* ---------------------------------------------------------------- kotak pengganti */

function boxModel(atlas: CityAtlas, w: number, d: number, zone: ZoneId | null, level: number): THREE.BufferGeometry[] {
  const W = w * CELL - 4.5, D = d * CELL - 4.5, h = boxHeight(zone, level), box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y + sy / 2, z);
  const wall: Id = zone === 'rumah' || zone === 'tani' ? 'cat_putih' : 'beton_halus', floors = Math.max(1, Math.round(h / 3.2));
  const parts: { mat: Id; geometry: THREE.BufferGeometry }[] = [
    { mat: 'beton_halus', geometry: box(0, 0, 0, w * CELL - 0.6, 0.08, d * CELL - 0.6) },
    { mat: wall, geometry: box(0, 0, 0, W, h, D) },
  ];
  const panes: number[] = [];
  for (let f = 0; f < floors; f++) {
    const y0 = f * (h / floors) + 0.95, y1 = y0 + 1.5;
    for (const [len, off, turn] of [[W, D, 0], [D, W, 1], [W, D, 2], [D, W, 3]]) {
      const l = len / 2 - 0.8, o = off / 2 + 0.05, at = (u: number, y: number) => { const c = [[u, o], [o, -u], [-u, -o], [-o, u]][turn]; panes.push(c[0], y, c[1]); };
      at(-l, y0); at(l, y0); at(l, y1); at(-l, y0); at(l, y1); at(-l, y1);
    }
  }
  const glass = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(panes, 3));
  glass.computeVertexNormals();
  parts.push({ mat: 'kaca_bening', geometry: glass });
  const low = h < 8;
  if (low) {
    const roof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(W + 1.8, zone === 'industri' ? 1.6 : 2.8, D + 1.8).translate(0, h + (zone === 'industri' ? 0.8 : 1.4), 0);
    parts.push({ mat: zone === 'industri' ? 'atap_spandek' : 'genteng_tanah', geometry: roof });
  } else parts.push({ mat: 'beton_halus', geometry: box(0, h, 0, W + 0.4, 0.5, D + 0.4) }, { mat: 'beton_ekspos', geometry: box(W * 0.2, h + 0.5, 0, 3.5, 2.4, 4) });
  return [atlas.fuse(parts)];
}

/* ---------------------------------------------------------------- api dan asap */

const FIRE_VERT = /* glsl */`
attribute vec4 pusat;   // xyz, bibit
attribute vec2 jenis;   // 0 api / 1 asap, ukuran
uniform float uDetik;
varying vec2 vUv; varying float vUmur, vAsap, vBibit;
void main() {
  vUv = position.xy * 2.0; vAsap = jenis.x; vBibit = pusat.w;
  float laju = mix( 0.9, 0.16, jenis.x );
  vUmur = fract( uDetik * laju * ( 0.8 + 0.4 * fract( pusat.w * 7.3 ) ) + pusat.w );
  float ukuran = jenis.y * mix( mix( 1.0, 0.35, vUmur ), mix( 0.7, 2.6, vUmur ), jenis.x );
  vec3 p = pusat.xyz + vec3( 0.0, vUmur * mix( jenis.y * 1.1, jenis.y * 5.0, jenis.x ), 0.0 );
  p.x += jenis.x * vUmur * vUmur * jenis.y * 2.2 + sin( uDetik * 3.0 + pusat.w * 40.0 ) * 0.15 * jenis.y * ( 1.0 - jenis.x );
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  mv.xy += position.xy * ukuran * vec2( 1.0, mix( 1.5, 1.0, jenis.x ) );
  gl_Position = projectionMatrix * mv;
}`;
const FIRE_FRAG = /* glsl */`
uniform float uDetik, uMalam;
varying vec2 vUv; varying float vUmur, vAsap, vBibit;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }
void main() {
  float r = length( vUv ), k = n( vUv * 2.6 + vec2( vBibit * 31.0, -uDetik * mix( 2.4, 0.3, vAsap ) ) );
  float a = smoothstep( 1.0, 0.25, r + ( k - 0.5 ) * 0.9 );
  vec3 api = mix( vec3( 1.0, 0.16, 0.02 ), vec3( 1.0, 0.72, 0.22 ), smoothstep( 0.35, 0.9, a * ( 1.0 - vUmur * 0.6 ) ) ) * 3.2;
  vec3 asap = mix( vec3( 0.06 ), vec3( 0.22 ), vUmur ) * mix( 1.0, 0.25, uMalam );
  gl_FragColor = vec4( mix( api, asap, vAsap ), a * mix( 1.0 - vUmur, 0.55 * ( 1.0 - vUmur ) * smoothstep( 0.0, 0.15, vUmur ), vAsap ) );
}`;
class Fires {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new Float32Array(48 * 16 * 4);
  private readonly kind = new Float32Array(48 * 16 * 2);
  constructor(night: { value: number }) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('position', q.getAttribute('position')); g.setIndex(q.index);
    g.setAttribute('pusat', new THREE.InstancedBufferAttribute(this.at, 4)); g.setAttribute('jenis', new THREE.InstancedBufferAttribute(this.kind, 2));
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'api_kota', vertexShader: FIRE_VERT, fragmentShader: FIRE_FRAG, uniforms: { uDetik: { value: 0 }, uMalam: night }, transparent: true, depthWrite: false, toneMapped: false }));
    this.mesh.name = 'api_kota'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 20; this.mesh.raycast = () => {};
  }
  set(list: { x: number; z: number; w: number; d: number; h: number; seed: number }[]): void {
    let n = 0;
    for (const f of list.slice(0, 48)) for (let i = 0; i < 16; i++) {
      const smoke = i >= 9, r = (k: number) => { const v = Math.sin(f.seed * 12.9 + i * 78.2 + k * 37.7) * 43758.5; return v - Math.floor(v); }, size = Math.min(6, 1.6 + f.h * 0.16) * (0.7 + 0.6 * r(1)), face = i % 2 ? 1 : -1;
      this.at.set(smoke ? [f.x + (r(2) - 0.5) * f.w * 0.6, f.h * 0.95, f.z + (r(3) - 0.5) * f.d * 0.6, r(4)] : [f.x + (i % 4 < 2 ? face * f.w * 0.47 : (r(2) - 0.5) * f.w * 0.8), f.h * (0.25 + 0.7 * r(5)), f.z + (i % 4 < 2 ? (r(3) - 0.5) * f.d * 0.8 : face * f.d * 0.47), r(4)], n * 4);
      this.kind.set([smoke ? 1 : 0, size * (smoke ? 1.3 : 1)], n * 2);
      n++;
    }
    const g = this.mesh.geometry;
    g.instanceCount = n; g.getAttribute('pusat').needsUpdate = g.getAttribute('jenis').needsUpdate = true;
    this.mesh.visible = n > 0;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

/* ---------------------------------------------------------------- bangunan */

interface Part { model: Baked; id: number; lod: number; seen: boolean; x: number; y: number; z: number; scale: number }
interface Shown { b: Building; key: string; part: Part | null; extras: Part[]; extraKey: string; cx: number; cz: number; height: number; full: number; progress: number; color: THREE.Vector4; dead: boolean }
type HomeBaker = (atlas: CityAtlas, id: Id) => Promise<THREE.BufferGeometry[][]>;

export interface CityBuildings {
  readonly root: THREE.Group;
  /** batas model yang sedang dimuat ikut ditunggu */
  settled(): Promise<void>;
  reset(): void;
  sync(id: number): void;
  remove(id: number): void;
  setDetail(d: 'city' | 'near'): void;
  /** kamera dalam meter kota */
  update(dt: number, camera: THREE.Vector3, frustum: THREE.Frustum): void;
  /** kotak tapak: x0, z0, x1, z1, tinggi */
  box(id: number): [number, number, number, number, number] | null;
  hit(ray: THREE.Ray): { id: number; distance: number } | null;
  /** geometri model untuk bayangan penempatan */
  preview(model: Id): Promise<THREE.BufferGeometry>;
  stats(): { buildings: number; triangles: number; pages: number };
  dispose(): void;
}

export function createCityBuildings(d: { engine: Engine; assets: AssetLibrary; sim: CitySim; atlas: CityAtlasCore; homes: HomeBaker | null; linked?: (id: number) => boolean }): CityBuildings {
  const { engine, assets, sim, atlas } = d, root = new THREE.Group(), lib = new Library(root, atlas), fires = new Fires(atlas.uniforms.uMalam);
  root.name = 'bangunan_kota';
  root.add(fires.mesh);
  const shown = new Map<number, Shown>(), working = new Set<Shown>(), waiting = new Map<string, Set<Shown>>(), jobs = new Map<string, Promise<void>>(), ready: (() => void)[] = [];
  const failed = new Set<string>();
  let clock = 0, detail: 'city' | 'near' = 'city', cursor = 0, bias = 1, sum = 0, seen = 0, drawn = 0, order: Shown[] = [], orderDirty = true, fireDirty = false, generation = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), tint = new THREE.Color(), white = new THREE.Vector4(1, 1, 1, 1), ball = new THREE.Sphere();

  /** Muat model; beberapa sekaligus, lalu dipasang paling banyak dua per frame. */
  let running = 0;
  const queue: (() => void)[] = [];
  const slot = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (running >= 3) await new Promise<void>((r) => queue.push(r)); else running++;
    try { return await fn(); } finally { const n = queue.shift(); if (n) n(); else running--; }
  };
  function load(key: string, make: () => Promise<[string, THREE.BufferGeometry[]][]>): void {
    if (jobs.has(key)) return;
    const gen = generation;
    const job: Promise<void> = slot(make).then((list) => new Promise<void>((done) => ready.push(() => {
      if (gen === generation) for (const [k, lods] of list) { if (!lib.get(k)) lib.add(k, lods, clock); wake(k); }
      done();
    }))).catch((e) => { console.warn(`Model kota '${key}' gagal disiapkan, memakai kotak`, e); failed.add(key); for (const k of [...waiting.keys()]) if (k === key || k.startsWith(`${key}:`)) wake(k); })
      .finally(() => { if (jobs.get(key) === job) jobs.delete(key); });
    jobs.set(key, job);
  }
  function wake(key: string): void {
    const list = waiting.get(key);
    waiting.delete(key);
    if (list) for (const s of list) if (!s.dead) refresh(s);
  }

  /** Model untuk satu tampilan; null bila masih dimuat (dan mulai memuatnya). */
  function model(b: Building, look: Look): Baked | null {
    let key: string;
    if (isHome(look.model) && d.homes && !failed.has(`rumah:${look.model}`)) {
      key = `rumah:${look.model}:${look.stage}`;
      if (!lib.get(key)) load(`rumah:${look.model}`, async () => (await d.homes!(atlas, look.model)).map((lods, i) => [`rumah:${look.model}:${i}`, lods]));
    } else if (assets.asset(look.model) && !failed.has(`aset:${look.model}`)) {
      key = `aset:${look.model}`;
      if (!lib.get(key)) load(key, async () => [[key, await atlas.bake(look.model)]]);
    } else {
      const [w, dp] = b.rot % 2 ? [b.d, b.w] : [b.w, b.d];
      key = `kotak:${b.zone}:${b.level}:${w}x${dp}`;
      return lib.get(key) ?? lib.add(key, boxModel(atlas, w, dp, b.zone, b.level), clock);
    }
    return lib.get(key) ?? null;
  }

  const place = (b: Baked, x: number, y: number, z: number, rot: number, color: THREE.Vector4, sx = 1, sy = 1, sz = 1): Part => {
    m4.compose(p3.set(x, y, z), q.setFromAxisAngle(up, rot), s3.set(sx, sy, sz));
    b.users++; b.usedAt = clock;
    const lod = lodFor(p3.distanceTo(eye), b.size, b.slot.ids.length, scale());
    return { model: b, id: b.page.put(b.slot.ids[lod], m4, color), lod, seen: true, x, y, z, scale: Math.max(sx, sy, sz) };
  };
  const unplace = (p: Part | null) => { if (p) { p.model.page.take(p.id); p.model.users--; p.model.usedAt = clock; } };
  const eye = new THREE.Vector3(0, 300, 0), scale = () => QUALITY[engine.quality].lod * bias * (detail === 'near' ? 0.45 : 1);

  function paint(s: Shown, look: Look): void {
    tintOf(s.b.variant, tint);
    const cut = look.grown === null ? null : look.grown * s.full;
    s.height = cut ?? s.full;
    const a = instanceAlpha(cut, s.b.abandoned);
    if (s.color.w === a && s.color.x === tint.r && s.color.y === tint.g && s.color.z === tint.b) return;
    s.color.set(tint.r, tint.g, tint.b, a);
    if (s.part) s.part.model.page.setColorAt(s.part.id, s.color);
  }
  /** Samakan yang tergambar dengan keadaan bangunan. */
  function refresh(s: Shown): void {
    const b = s.b, look = lookOf({ model: b.model, from: b.from, progress: s.progress });
    if (d.linked?.(b.id) && assets.asset(`${look.model}_jalur`)) look.model = `${look.model}_jalur`;
    const m = model(b, look);
    if (!m) {
      const key = isHome(look.model) && d.homes ? `rumah:${look.model}:${look.stage}` : `aset:${look.model}`;
      (waiting.get(key) ?? waiting.set(key, new Set()).get(key)!).add(s);
      return;                                                  // gambar lama tetap terlihat sampai penggantinya siap
    }
    const key = `${m.key}|${b.x},${b.z},${b.rot}`;
    if (s.key !== key) {
      const old = s.part;
      s.key = key; s.full = m.height;
      paint(s, look);
      s.part = place(m, s.cx, 0, s.cz, (b.rot * Math.PI) / 2, s.color);
      unplace(old);
    } else paint(s, look);
    site(s, look);
  }

  /** Pagar, perancah, derek, dan molen di sekitar bangunan yang sedang dikerjakan. */
  function site(s: Shown, look: Look): void {
    const b = s.b, rows = look.grown === null ? 0 : Math.max(1, Math.ceil(s.height / 4)), key = look.site ? `${rows}|${look.model}` : '';
    if (s.extraKey === key) return;
    s.extraKey = key;
    for (const p of s.extras) unplace(p);
    s.extras = [];
    if (!look.site) return;
    const get = (id: Id): Baked | null => {
      if (!assets.asset(id) || failed.has(`aset:${id}`)) return null;
      const k = `aset:${id}`, have = lib.get(k);
      if (!have) { load(k, async () => [[k, await atlas.bake(id)]]); (waiting.get(k) ?? waiting.set(k, new Set()).get(k)!).add(s); s.extraKey = '?'; }
      return have ?? null;
    };
    const W = b.w * CELL - 0.8, D = b.d * CELL - 0.8, put = (m: Baked, x: number, z: number, rot: number, sx = 1, sy = 1, sz = 1, y = 0) => s.extras.push(place(m, s.cx + x, y, s.cz + z, rot, white, sx, sy, sz));
    const front = (b.rot * Math.PI) / 2;
    const fence = get('pagar_proyek'), mixer = get('molen_proyek'), tall = s.full > 16 && !isHome(look.model), scaffold = look.grown !== null ? get('perancah_gedung') : null, heap = get('tumpukan_material'), crane = tall ? get('derek_menara') : null;
    if (fence) {
      const [fw, , fd] = assets.asset('pagar_proyek')!.dims;
      if (fw > 9 && fd > 9) put(fence, 0, 0, 0, W / fw, 1, D / fd);
      else for (let side = 0; side < 4; side++) {
        const len = side % 2 ? D : W, off = (side % 2 ? W : D) / 2 - fd / 2, n = Math.min(10, Math.max(1, Math.round(len / fw))), step = len / n;
        for (let i = 0; i < n; i++) {
          if (side === b.rot && i === n >> 1) continue;        // jalan masuk proyek
          const t = -len / 2 + (i + 0.5) * step, [x, z] = side === 0 ? [t, off] : side === 1 ? [off, t] : side === 2 ? [t, -off] : [-off, t];
          put(fence, x, z, (side * Math.PI) / 2, step / fw);
        }
      }
    }
    const fx = Math.sin(front), fz = Math.cos(front), depth = (b.rot % 2 ? W : D) / 2, wide = (b.rot % 2 ? D : W) / 2;
    if (mixer) put(mixer, fx * (depth - 2.2) + fz * wide * 0.55, fz * (depth - 2.2) - fx * wide * 0.55, front);
    if (scaffold && look.grown !== null) {
      const [sw, sh, sd] = assets.asset('perancah_gedung')!.dims;
      if (sw > 7 && sd > 7) {
        // perancah mengikuti lantai yang sedang dikerjakan: tiga susun teratas saja
        const n = Math.ceil((s.height + 1) / sh);
        for (let f = Math.max(0, n - 3); f < n; f++) put(scaffold, 0, 0, front, (wide * 2 - 1.6) / sw, Math.min(1, (s.height + 1) / sh - f), (depth * 2 - 1.6) / sd, f * sh);
      } else {
        const box = lib.get(s.key.split('|')[0])!, reach = Math.min(depth - 1, box.size * 0.45), n = Math.min(6, Math.max(1, Math.floor((wide * 2 - 4) / sw))), up2 = Math.min(6, Math.max(1, Math.ceil(s.height / sh)));
        for (let f = 0; f < up2; f++) for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * sw; put(scaffold, fx * reach + fz * t, fz * reach - fx * t, front, 1, 1, 1, f * sh); }
      }
    }
    if (heap) put(heap, fx * (depth - 2.4) - fz * wide * 0.5, fz * (depth - 2.4) + fx * wide * 0.5, front);
    if (crane) { const h = assets.asset('derek_menara')!.dims[1], k = Math.max(1, (s.full + 14) / h); put(crane, -fx * (depth - 2) + fz * (wide - 2), -fz * (depth - 2) - fx * (wide - 2), front + (b.variant / 40), 1, k, 1); }
  }

  function drop(s: Shown): void {
    s.dead = true;
    unplace(s.part);
    for (const p of s.extras) unplace(p);
    s.part = null; s.extras = [];
    working.delete(s);
    orderDirty = true;
  }

  const api: CityBuildings = {
    root,
    async settled() {
      // tetap maju walau mesin belum menggambar (layar muat)
      while (jobs.size) { for (const f of ready.splice(0)) f(); await Promise.race([Promise.all(jobs.values()), new Promise((r) => setTimeout(r, 40))]); }
    },
    reset() {
      generation++;
      for (const s of shown.values()) drop(s);
      shown.clear(); waiting.clear(); jobs.clear(); ready.splice(0).forEach((f) => f());
      for (const id of sim.state.buildings.keys()) api.sync(id);
      fireDirty = true;
    },
    sync(id) {
      const b = sim.state.buildings.get(id);
      if (!b) { api.remove(id); return; }
      if (b.model === 'kampung_asal') return;
      let s = shown.get(id);
      if (!s) {
        s = { b, key: '', part: null, extras: [], extraKey: '', cx: (b.x + b.w / 2) * CELL, cz: (b.z + b.d / 2) * CELL, height: 0, full: 4, progress: b.progress, color: new THREE.Vector4(1, 1, 1, 1), dead: false };
        shown.set(id, s); orderDirty = true;
      }
      if (b.progress < s.progress) s.progress = b.progress;      // mulai naik tingkat
      s.b = b;
      if (s.progress < 1 || b.progress < 1) working.add(s);
      fireDirty = true;
      refresh(s);
    },
    remove(id) { const s = shown.get(id); if (s) { drop(s); shown.delete(id); fireDirty = true; } },
    setDetail(v) { detail = v; cursor = 0; },
    update(dt, camera, frustum) {
      clock += dt;
      eye.copy(camera);
      for (let i = 0; i < 2 && ready.length; i++) ready.shift()!();
      for (const s of working) {
        const goal = s.b.progress;
        s.progress = goal >= 1 && s.progress > 0.995 ? 1 : s.progress + (goal - s.progress) * Math.min(1, dt * 2.5);
        refresh(s);
        if (s.progress >= 1) working.delete(s);
      }
      if (orderDirty) { orderDirty = false; order = [...shown.values()]; cursor = 0; }
      // LOD dicicil: seluruh kota diperiksa kira-kira tiap delapan frame
      const k = scale(), n = Math.min(order.length, cursor + Math.max(150, order.length >> 3));
      const step = (p: Part) => {
        const dist = Math.hypot(p.x - eye.x, eye.y - Math.min(eye.y, p.y + p.model.height * 0.5), p.z - eye.z), lod = lodFor(dist, p.model.size * p.scale, p.model.slot.ids.length, k, p.lod);
        // dari halaman rumah, bangunan rendah yang jauh tertutup deret di depannya
        const show = detail === 'city' || dist < NEAR_LIMIT || p.model.height > 25;
        if (show !== p.seen) { p.seen = show; p.model.page.setVisibleAt(p.id, show); }
        if (!show) return;
        if (lod !== p.lod) { p.lod = lod; p.model.page.setGeometryIdAt(p.id, p.model.slot.ids[lod]); }
        ball.center.set(p.x, p.y + p.model.height * 0.5, p.z); ball.radius = p.model.size * p.scale * 0.5;
        if (frustum.intersectsSphere(ball)) { sum += p.model.tris[lod]; seen++; }
      };
      for (; cursor < n; cursor++) { const s = order[cursor]; if (s.part) step(s.part); for (const p of s.extras) step(p); }
      if (cursor >= order.length) {
        const budget = QUALITY[engine.quality].budget * (detail === 'near' ? 0.4 : 1);
        if (sum > budget) bias = Math.max(0.2, bias * 0.88); else if (sum < budget * 0.7 && bias < 1) bias = Math.min(1, bias * 1.06);
        drawn = sum; sum = seen = cursor = 0;
      }
      if (fireDirty) {
        fireDirty = false;
        fires.set([...shown.values()].filter((s) => s.b.fire > 0 && s.part).map((s) => ({ x: s.cx, z: s.cz, w: s.b.w * CELL - 5, d: s.b.d * CELL - 5, h: Math.min(s.height, 40), seed: s.b.id })));
      }
      fires.mesh.material.uniforms.uDetik.value = clock % 1000;
    },
    box(id) {
      const s = shown.get(id);
      return s ? [s.b.x * CELL + 0.8, s.b.z * CELL + 0.8, (s.b.x + s.b.w) * CELL - 0.8, (s.b.z + s.b.d) * CELL - 0.8, Math.max(2, s.height)] : null;
    },
    hit(ray) {
      let best: { id: number; distance: number } | null = null;
      const o = ray.origin, r = ray.direction;
      for (const [id, s] of shown) {
        const b = s.b, x0 = b.x * CELL + 0.8, x1 = (b.x + b.w) * CELL - 0.8, z0 = b.z * CELL + 0.8, z1 = (b.z + b.d) * CELL - 0.8, h = Math.max(2, s.height);
        let t0 = 0, t1 = best ? best.distance : 1e5;
        const ax = (x0 - o.x) / r.x, bx = (x1 - o.x) / r.x; t0 = Math.max(t0, Math.min(ax, bx)); t1 = Math.min(t1, Math.max(ax, bx));
        if (t0 > t1) continue;
        const az = (z0 - o.z) / r.z, bz = (z1 - o.z) / r.z; t0 = Math.max(t0, Math.min(az, bz)); t1 = Math.min(t1, Math.max(az, bz));
        if (t0 > t1) continue;
        const ay = -o.y / r.y, by = (h - o.y) / r.y; t0 = Math.max(t0, Math.min(ay, by)); t1 = Math.min(t1, Math.max(ay, by));
        if (t0 <= t1) best = { id, distance: t0 };
      }
      return best;
    },
    async preview(id) {
      if (isHome(id) && d.homes) { const stages = await d.homes(atlas, id), done = stages[stages.length - 1]; return done[Math.min(1, done.length - 1)]; }
      const lods = await atlas.bake(id);
      return lods[Math.min(1, lods.length - 1)];
    },
    stats: () => ({ buildings: shown.size, triangles: Math.round(drawn), pages: lib.pages.length }),
    dispose() { generation++; for (const s of shown.values()) drop(s); shown.clear(); fires.dispose(); lib.dispose(); root.removeFromParent(); },
  };
  return api;
}
