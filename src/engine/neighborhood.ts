/** Lingkungan perumahan di sekitar kavling: jalan, selokan, tetangga, kabel listrik, lapangan, pohon, kendaraan melintas. */
import * as THREE from 'three';
import type { AssetLibrary, AssetMeta, Engine, Id, Lot, Vec3 } from '../contracts';
import { InstancedAsset, StaticBatch, bakeAsset, flatten, type BakedPart } from './instancing';
import { applyWetness } from './weather';

/* ---------------------------------------------------------------- tata letak (murni, bisa dites) */

/** Lebar potongan jalan dari batas depan kavling (z = depth) ke seberang, meter. */
export const STREET = { drain: 0.55, walk: 1.4, kerb: 0.15, road: 5.6 } as const;
export const STREET_WIDTH = 2 * (STREET.drain + STREET.walk + STREET.kerb) + STREET.road;
const ROAD_Y = -0.12, GROUND_Y = -0.02, HORIZON = 320;
const HOUSES = ['rumah_tetangga_a', 'rumah_tetangga_b', 'rumah_tetangga_c'];
const TREES = ['pohon_mangga', 'palem_kuning', 'pohon_pisang'];
/** Lapangan di seberang kavling: tempat kamera awal, bebas dari benda tinggi. */
const VIEW_MARGIN = 4, VIEW_DEPTH = 24;

export interface HoodPlacement { id: Id; x: number; z: number; rot: number; tier: 'near' | 'mid' | 'far' }
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface HoodPlan {
  placements: HoodPlacement[];
  /** area bebas halangan di seberang jalan */
  view: Rect;
  field: Rect;
  /** jalur masuk rumah tetangga yang menutup selokan */
  driveways: { x0: number; x1: number; front: number; far: boolean }[];
  poles: number[];
  lamps: number[];
}
type Lib = Pick<AssetLibrary, 'asset'>;

export function footprint(meta: AssetMeta, p: { x: number; z: number; rot: number }): Rect {
  const c = Math.cos(p.rot), s = Math.sin(p.rot), { min, max } = meta.bbox;
  const r = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const x of [min[0], max[0]]) for (const z of [min[2], max[2]]) {
    const wx = p.x + x * c + z * s, wz = p.z - x * s + z * c;
    r.x0 = Math.min(r.x0, wx); r.x1 = Math.max(r.x1, wx); r.z0 = Math.min(r.z0, wz); r.z1 = Math.max(r.z1, wz);
  }
  return r;
}
export const overlaps = (a: Rect, b: Rect, gap = 0) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.z0 < b.z1 + gap && a.z1 > b.z0 - gap;

function random(seed: number): () => number {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** rea = batas kampung asal di dalam kota: tanpa deret rumah jauh, semua benda berada di dalamnya. */
export function planNeighborhood(lot: Lot, lib: Lib, area?: Rect): HoodPlan {
  const W = lot.width, D = lot.depth, across = D + STREET_WIDTH, rnd = random(20260 + Math.round(W * 10) + Math.round(D * 1000));
  const placements: HoodPlacement[] = [], solid: Rect[] = [{ x0: 0, z0: 0, x1: W, z1: D }], driveways: HoodPlan['driveways'] = [];
  const has = (id: Id) => lib.asset(id) !== undefined;
  const houses = HOUSES.filter(has), trees = TREES.filter(has);
  /** Letakkan sehingga sisi tapak yang disebut tepat pada koordinatnya. */
  const place = (id: Id, rot: number, tier: HoodPlacement['tier'], at: { x0?: number; x1?: number; cx?: number; z0?: number; z1?: number; cz?: number }): Rect | null => {
    const meta = lib.asset(id);
    if (!meta) return null;
    const f = footprint(meta, { x: 0, z: 0, rot });
    const x = at.x0 !== undefined ? at.x0 - f.x0 : at.x1 !== undefined ? at.x1 - f.x1 : (at.cx ?? 0) - (f.x0 + f.x1) / 2;
    const z = at.z0 !== undefined ? at.z0 - f.z0 : at.z1 !== undefined ? at.z1 - f.z1 : (at.cz ?? 0) - (f.z0 + f.z1) / 2;
    placements.push({ id, x, z, rot, tier });
    const r = { x0: f.x0 + x, x1: f.x1 + x, z0: f.z0 + z, z1: f.z1 + z };
    solid.push(r);
    return r;
  };
  const drive = (r: Rect, front: number, far: boolean) => {
    const w = Math.min(3, (r.x1 - r.x0) * 0.5), cx = (r.x0 + r.x1) / 2;
    driveways.push({ x0: cx - w / 2, x1: cx + w / 2, front, far });
  };

  // Lapangan di seberang, diapit pos ronda dan warung di luar area pandang.
  const view: Rect = { x0: -VIEW_MARGIN, x1: W + VIEW_MARGIN, z0: across, z1: across + VIEW_DEPTH };
  const field: Rect = { ...view, x0: view.x0 - 1, x1: view.x1 + 1 };
  const guard = place('pos_ronda', Math.PI, 'near', { x1: view.x0 - 0.5, z0: across + 1.2 });
  if (guard) field.x0 = guard.x0 - 1;
  const stall = place('warung_kelontong', Math.PI, 'near', { x0: view.x1 + 0.5, z0: across + 1 });
  if (stall) field.x1 = stall.x1 + 1;
  const motor = place('motor_bebek', Math.PI * 0.94, 'near', { x0: stall ? stall.x1 + 0.7 : view.x1 + 1, z0: across + 1 });
  if (motor) field.x1 = Math.max(field.x1, motor.x1 + 1);
  place('gerobak_bakso', Math.PI, 'near', { x0: view.x1 + 0.6, cz: across - STREET.drain - STREET.walk / 2 });
  for (const k of [0.3, 0.7]) place('bangku_taman', Math.PI, 'near', { cx: view.x0 + (view.x1 - view.x0) * k, z1: view.z1 - 1 });

  // Deret rumah: sebelah kiri dan kanan kavling, lalu di seberang pada kedua ujung lapangan.
  if (houses.length) {
    const row = (from: number, dir: 1 | -1, n: number, shift: number, far: boolean) => {
      let x = from;
      for (let k = 0; k < n; k++) {
        const front = far ? across + 2.2 : D - 2.2;
        const r = place(houses[(k + shift) % houses.length], far ? Math.PI : 0, 'near', { ...(dir > 0 ? { x0: x } : { x1: x }), ...(far ? { z0: front } : { z1: front }) })!;
        drive(r, front, far);
        x = dir > 0 ? r.x1 + 1.2 : r.x0 - 1.2;
      }
      return x;
    };
    row(-1.2, -1, 4, 0, false); row(W + 1.2, 1, 4, 1, false);
    row(field.x0 - 1, -1, 3, 2, true); row(field.x1 + 1, 1, 3, 0, true);

    // Deret belakang: rumah saling membelakangi, makin jauh makin ringan.
    const deep = Math.max(...houses.map((id) => lib.asset(id)!.dims[2])), wide = Math.max(...houses.map((id) => lib.asset(id)!.dims[0])) + 1.6;
    const line = (z: number, side: 1 | -1, rot: number, tier: 'mid' | 'far', half: number, seed: number) => {
      for (let k = -Math.ceil(half / wide); k <= Math.ceil(half / wide); k++) {
        if (tier === 'far' && rnd() < 0.12) continue;
        place(houses[Math.abs(k * 2 + seed) % houses.length], rot, tier, { cx: W / 2 + k * wide, ...(side < 0 ? { z1: z } : { z0: z }) });
      }
    };
    // Rumah tetangga kiri/kanan bisa lebih dalam daripada kavling, jadi deret belakang mulai di belakang yang terdalam.
    const rear = Math.min(0, D - 2.2 - deep) - 3.5, rearFar = Math.max(view.z1, across + 2.2 + deep) + 3.5;
    line(rear, -1, Math.PI, 'mid', 42, 0); line(rearFar, 1, 0, 'mid', 42, 1);
    const gap = 11;
    if (!area) for (let i = 0; i < 2; i++) {
      const a = deep + gap + i * (2 * deep + gap + 3);
      line(rear - a, -1, 0, 'far', 90, i); line(rearFar + a, 1, Math.PI, 'far', 90, i + 1);
      line(rear - a - deep - 3, -1, Math.PI, 'far', 90, i + 2); line(rearFar + a + deep + 3, 1, 0, 'far', 90, i);
    }
  }

  // Pohon: tepi belakang lapangan, halaman belakang tetangga, lalu tersebar sampai jauh.
  if (trees.length) {
    const tryTree = (x: number, z: number, tier: HoodPlacement['tier'], id = trees[Math.floor(rnd() * trees.length)]) => {
      const meta = lib.asset(id)!, r = Math.min(1.2, Math.max(meta.dims[0], meta.dims[2]) * 0.35);
      const trunk = { x0: x - r, x1: x + r, z0: z - r, z1: z + r };
      const c = Math.hypot(meta.dims[0], meta.dims[2]) / 2, crown = { x0: x - c, x1: x + c, z0: z - c, z1: z + c }; // aman untuk semua putaran
      if (solid.some((s) => overlaps(s, trunk, 0.3)) || overlaps(crown, view) || overlaps(crown, { x0: 0, z0: 0, x1: W, z1: D }, 0.3)) return;
      if (z > D - 0.5 && z < across + 0.5) return;
      if (area && (crown.x0 < area.x0 || crown.x1 > area.x1 || crown.z0 < area.z0 || crown.z1 > area.z1)) return;
      placements.push({ id, x, z, rot: rnd() * Math.PI * 2, tier });
      solid.push(trunk);
    };
    const shade = trees[0], reach = Math.hypot(lib.asset(shade)!.dims[0], lib.asset(shade)!.dims[2]) / 2;
    for (let x = field.x0 + 1; x < field.x1; x += 6.5) tryTree(x + rnd(), view.z1 + reach + 0.3, 'near', shade);
    for (const x of [-3, -9, -16, -24, W + 3, W + 9, W + 16, W + 24]) tryTree(x, 0.5 + rnd() * 1.5, 'near');
    for (let x = 2; x < W; x += 4.5) tryTree(x + rnd() * 2, -reach - 0.6, 'near');
    // sudut kampung yang kosong diteduhi pohon supaya tidak tampak seperti lapangan di tengah kota
    if (area) for (let i = 0; i < 90; i++) tryTree(area.x0 + rnd() * (area.x1 - area.x0), area.z0 + rnd() * (area.z1 - area.z0), 'far');
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2, d = 38 + rnd() * 150;
      tryTree(W / 2 + Math.cos(a) * d, D / 2 + Math.sin(a) * d, d < 55 ? 'mid' : 'far');
    }
  }

  const spread = (first: number, step: number) => [...Array(5).keys()].flatMap((i) => [-first - i * step, W + first + i * step]).filter((x) => !area || (x > area.x0 + 2 && x < area.x1 - 2)).sort((a, b) => a - b);
  return { placements, view, field, driveways, poles: spread(3, 24), lamps: spread(1.6, 24) };
}

/* ---------------------------------------------------------------- pemandangan */

export interface Neighborhood {
  /** semua rumah, pohon, dan tiang yang berdiri (dunia), untuk versi ringkas di Mode Kota */
  readonly placements: { id: Id; x: number; y: number; z: number; rot: number }[];
  /** false = hanya tanah dan jalan yang digambar */
  setDetailed(on: boolean): void;
  root: THREE.Group; setLot(lot: Lot): void; setNight(night: boolean): void; update(dt: number): void; dispose(): void }

interface Occluder { asset: InstancedAsset; index: number; box: THREE.Box3; height: number; blocked: boolean }
interface Vehicle { object: THREE.Object3D; wheels: { node: THREE.Object3D; radius: number }[]; wait: number; x: number; dir: 1 | -1; speed: number; active: boolean }

/** Cakram gradasi lembut untuk kolam cahaya lampu jalan. */
function glowTexture(): THREE.DataTexture {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2), v = Math.max(0, 1 - d) ** 2 * 255;
    data.set([v, v, v, 255], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createNeighborhood(engine: Engine, assets: AssetLibrary, lot: Lot, areaOf?: (lot: Lot) => Rect): Neighborhood {
  const root = new THREE.Group();
  root.name = 'lingkungan';
  /** Susunan dibuat untuk mutu Low; diganti bila pemain beralih dari atau ke Low. */
  let builtLow = engine.quality === 'low';
  let area: Rect | undefined, standing: Neighborhood['placements'] = [];
  /** benda berdiri dikumpulkan di sini supaya bisa disembunyikan sekaligus */
  const upright = new THREE.Group();
  upright.name = 'lingkungan_benda';
  root.add(upright);
  let current: Lot | null = null, generation = 0, night = 0, nightTarget = 0;
  let statics: THREE.Mesh[] = [], sets: InstancedAsset[] = [], occluders: Occluder[] = [], vehicles: Vehicle[] = [];
  let street = { z0: 0, z1: 0, cx: 0 };

  /* ---- material khusus lingkungan (menyala malam, kaca murah) ---- */
  const owned: THREE.Material[] = [];
  const own = <T extends THREE.Material>(m: T): T => { owned.push(m); return m; };
  const glass = own(new THREE.MeshStandardMaterial({ name: 'kaca_luar', color: '#5b6c74', roughness: 0.12, metalness: 0.35 }));
  const windows = own(new THREE.MeshStandardMaterial({ name: 'jendela_tetangga', color: '#5b6c74', roughness: 0.12, metalness: 0.35, emissive: '#ffbe73', emissiveIntensity: 0 }));
  const paint = own(new THREE.MeshStandardMaterial({ name: 'marka', color: '#e6e3da', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const murky = own(new THREE.MeshStandardMaterial({ name: 'air_selokan', color: '#3f4436', roughness: 0.12 }));
  const glowMap = glowTexture();
  const pool = own(new THREE.MeshBasicMaterial({ name: 'kolam_cahaya', color: '#ffc583', map: glowMap, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const lampGlow = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const NIGHT_LAMP = 3.5;

  /** Ganti kaca dan lampu dengan versi lingkungan; material lain tetap milik pustaka. */
  function outdoors(parts: BakedPart[], house: boolean): BakedPart[] {
    return parts.map((p) => {
      const name = p.material.name.replace(/^M_/, '');
      if (name.startsWith('kaca')) return { ...p, material: house ? windows : glass };
      if (!name.startsWith('lampu')) return p;
      let m = lampGlow.get(p.material);
      if (!m) {
        m = own((p.material as THREE.MeshStandardMaterial).clone());
        m.emissiveIntensity = night * NIGHT_LAMP;
        lampGlow.set(p.material, m);
      }
      return { ...p, material: m };
    });
  }

  /* ---- panggangan aset, dipakai ulang saat kavling berganti ---- */
  const baked = new Map<string, Promise<BakedPart[]>>();
  function bake(id: Id, level: number, thin: number): Promise<BakedPart[]> {
    const key = `${id}:${level}:${thin}`;
    let p = baked.get(key);
    if (!p) {
      p = assets.instantiate(id).then((o) => {
        const parts = o.userData.placeholder ? [] : outdoors(bakeAsset(o, level), HOUSES.includes(id));
        return thin && parts.length ? simplify(parts, thin) : parts;
      });
      baked.set(key, p);
    }
    return p;
  }
  /** Rumah jauh: semua bagian legap menjadi satu draw call. Jendela dan lampu tetap terpisah karena menyala malam. */
  const distant = own(new THREE.MeshStandardMaterial({ name: 'rumah_jauh', vertexColors: true, roughness: 0.85 }));
  function simplify(parts: BakedPart[], thin: number): BakedPart[] {
    const alive = parts.filter((p) => owned.includes(p.material) || p.material.transparent), solid = parts.filter((p) => !alive.includes(p));
    const colorOf = (m: THREE.Material) => new THREE.Color(assets.materialMeta(m.name.replace(/^M_/, ''))?.color ?? '#9a9a9a');
    return [...alive, { material: distant, geometry: flatten(solid.map((p) => ({ geometry: p.geometry, color: colorOf(p.material) })), thin), castShadow: false }];
  }

  /* ---- lampu nyata: hanya dua, di depan kavling; jumlahnya tetap agar shader tidak dikompilasi ulang ---- */
  const lights = [0, 1].map(() => {
    const l = new THREE.SpotLight('#ffc98c', 0, 16, 1.05, 0.8, 1.6);
    root.add(l, l.target);
    return l;
  });

  function buildStatic(plan: HoodPlan, W: number, D: number): void {
    const b = new StaticBatch(), S = STREET, X0 = area?.x0 ?? -HORIZON, X1 = area?.x1 ?? W + HORIZON;
    const across = D + STREET_WIDTH, r0 = D + S.drain + S.walk + S.kerb, r1 = r0 + S.road;

    /* tanah: rapat di dekat, tekstur renggang di jauh; kavling dibiarkan berlubang */
    const near: Rect = area ?? { x0: -60, z0: -45, x1: W + 60, z1: across + 60 };
    const ground = (r: Rect, k: number) => b.rect('rumput', r.x0, r.z0, r.x1, r.z1, GROUND_Y, k);
    const outside = (o: Rect, h: Rect, k: number) => { // bidang o dikurangi lubang h
      ground({ ...o, z1: h.z0 }, k); ground({ ...o, z0: h.z1 }, k);
      ground({ x0: o.x0, x1: h.x0, z0: h.z0, z1: h.z1 }, k); ground({ x0: h.x1, x1: o.x1, z0: h.z0, z1: h.z1 }, k);
    };
    outside({ ...near, z1: D }, { x0: 0, z0: 0, x1: W, z1: D }, 1);
    ground({ ...near, z0: across }, 1);
    if (!area) {
      outside({ x0: X0, z0: -HORIZON, x1: X1, z1: D }, { ...near, z1: D }, 0.18);
      outside({ x0: X0, z0: across, x1: X1, z1: across + HORIZON }, { ...near, z0: across }, 0.18);
    }

    /* badan jalan dan marka */
    b.rect('aspal', X0, r0, X1, r1, ROAD_Y);
    const mid = (r0 + r1) / 2;
    for (let x = Math.max(-90, X0 + 1); x < Math.min(W + 90, X1 - 3); x += 5) b.rect('marka', x, mid - 0.06, x + 2.4, mid + 0.06, ROAD_Y + 0.004);
    for (const z of [r0 + 0.18, r1 - 0.28]) b.rect('marka', Math.max(-120, X0), z, Math.min(W + 120, X1), z + 0.1, ROAD_Y + 0.004);

    /* kanstin, trotoar, selokan di kedua sisi. s = +1 sisi kavling, -1 seberang */
    for (const near of [true, false]) {
      const z = (d: number) => (near ? D + d : across - d); // d = jarak dari batas kavling
      const strip = (mat: Id, d0: number, d1: number, x0: number, x1: number, y: number) => b.rect(mat, x0, Math.min(z(d0), z(d1)), x1, Math.max(z(d0), z(d1)), y);
      const block = (mat: Id, d0: number, d1: number, x0: number, x1: number, y0: number, y1: number) => b.box(mat, x0, y0, Math.min(z(d0), z(d1)), x1, y1, Math.max(z(d0), z(d1)));
      const kerb = S.drain + S.walk;
      block('beton_halus', kerb, kerb + S.kerb, X0, X1, ROAD_Y, 0.02);
      strip('paving', S.drain, kerb, X0, X1, 0);
      strip('batu_kali', 0.08, S.drain - 0.08, X0, X1, -0.42);
      strip('air_selokan', 0.08, S.drain - 0.08, X0, X1, -0.34);
      for (const [d0, d1] of [[0, 0.08], [S.drain - 0.08, S.drain]]) block('beton_ekspos', d0, d1, X0, X1, -0.42, 0.005);
      const lids = plan.driveways.filter((v) => v.far !== near).map((v) => [v.x0, v.x1]);
      if (near) lids.push([0, W]); // depan kavling selalu bisa dilalui
      else lids.push([plan.view.x0, plan.view.x1]);
      for (const [a, c] of lids) {
        const n = Math.max(1, Math.round((c - a) / 0.6)), w = (c - a) / n;
        for (let i = 0; i < n; i++) block('beton_halus', 0.03, S.drain - 0.03, a + i * w + 0.012, a + (i + 1) * w - 0.012, -0.06, 0.012);
      }
    }

    /* halaman depan tetangga: jalur masuk dan pagar rendah */
    for (const v of plan.driveways) {
      const edge = v.far ? across : D, z0 = Math.min(edge, v.front), z1 = Math.max(edge, v.front);
      b.rect('paving', v.x0, z0, v.x1, z1, 0);
    }
    const rows = [false, true].map((far) => plan.driveways.filter((v) => v.far === far).sort((p, q) => p.x0 - q.x0));
    rows.forEach((row, far) => {
      const z = far ? across + 0.1 : D - 0.25;
      row.forEach((v, i) => {
        // tiap rumah: pagar dari gerbang sampai tengah celah dengan rumah sebelahnya, tidak menyeberang kavling atau lapangan
        const prev = row[i - 1], next = row[i + 1], hole = far ? plan.field : { x0: 0, x1: W };
        const left = Math.max(prev ? (prev.x1 + v.x0) / 2 : v.x0 - 3.5, v.x0 >= hole.x1 ? hole.x1 + 0.4 : -Infinity);
        const right = Math.min(next ? (v.x1 + next.x0) / 2 : v.x1 + 3.5, v.x1 <= hole.x0 ? hole.x0 - 0.4 : Infinity);
        for (const [a, c] of [[left, v.x0 - 0.15], [v.x1 + 0.15, right]]) if (c - a > 0.3) {
          b.box('bata_putih', a, GROUND_Y, z, c, 0.85, z + 0.15);
          b.box('beton_halus', a - 0.02, 0.85, z - 0.03, c + 0.02, 0.92, z + 0.18);
        }
        for (const x of [v.x0 - 0.3, v.x1]) {
          b.box('batu_alam', x, GROUND_Y, z - 0.07, x + 0.3, 1.15, z + 0.22);
          b.box('beton_halus', x - 0.03, 1.15, z - 0.1, x + 0.33, 1.21, z + 0.25);
        }
      });
    });

    /* lapangan bulu tangkis warga */
    const cw = 13.4, ch = 6.1, fx = (plan.view.x0 + plan.view.x1) / 2 - cw / 2, fz = across + 7.5, y = 0.012;
    b.box('beton_halus', fx - 1, GROUND_Y, fz - 1, fx + cw + 1, 0, fz + ch + 1);
    const lineX = (z: number, x0 = fx, x1 = fx + cw) => b.rect('marka', x0, z - 0.02, x1, z + 0.02, y);
    const lineZ = (x: number, z0 = fz, z1 = fz + ch) => b.rect('marka', x - 0.02, z0, x + 0.02, z1, y);
    for (const z of [fz, fz + 0.46, fz + ch - 0.46, fz + ch]) lineX(z);
    for (const x of [fx, fx + 0.76, fx + cw / 2 - 1.98, fx + cw / 2 + 1.98, fx + cw - 0.76, fx + cw]) lineZ(x);
    lineX(fz + ch / 2, fx, fx + cw / 2 - 1.98); lineX(fz + ch / 2, fx + cw / 2 + 1.98, fx + cw);
    for (const z of [fz - 0.1, fz + ch + 0.04]) b.box('baja_hitam', fx + cw / 2 - 0.03, 0, z, fx + cw / 2 + 0.03, 1.55, z + 0.06);
    b.box('kain_putih', fx + cw / 2 - 0.012, 1.45, fz - 0.05, fx + cw / 2 + 0.012, 1.53, fz + ch + 0.05);
    b.cable('kain_putih', [fx + cw / 2, 0.8, fz - 0.05], [fx + cw / 2, 0.8, fz + ch + 0.05], 0.03, 0.008, 6);

    /* gang jauh supaya deret rumah belakang tidak berdiri di padang rumput */
    for (const p of [-1, 1]) {
      const rowsZ = [...new Set(plan.placements.filter((q) => q.tier === 'far' && HOUSES.includes(q.id) && (p < 0 ? q.z < 0 : q.z > across)).map((q) => Math.round(q.z)))].sort((u, v) => p * (u - v));
      if (rowsZ.length) {
        const m = assets.asset(HOUSES.find((id) => assets.asset(id))!)!, zc = rowsZ[0] - p * (m.dims[2] / 2 + 5.5);
        b.rect('aspal', X0, zc - 2.5, X1, zc + 2.5, GROUND_Y + 0.02, 0.5);
      }
    }

    cables(b, plan, D);
    const shadowless = new Set(['rumput', 'aspal', 'marka', 'paving', 'air_selokan', 'batu_kali']);
    statics = b.build((id) => (id === 'marka' ? paint : id === 'air_selokan' ? murky : assets.material(id)), (id) => !shadowless.has(id));

    /* kolam cahaya di bawah lampu jalan */
    if (assets.asset('lampu_jalan')) {
      const g = new StaticBatch();
      for (const x of plan.lamps) {
        const z = r0 + 1.1, r = 4.2, y2 = 0.03;
        g.quad('kolam', [[x - r, y2, z + r], [x + r, y2, z + r], [x + r, y2, z - r], [x - r, y2, z - r]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
      const [m] = g.build(() => pool, () => false);
      m.receiveShadow = false; m.renderOrder = 3; m.visible = night > 0.01; m.name = 'kolam_cahaya';
      statics.push(m);
    }
    root.add(...statics);
  }

  /** Titik kabel tiang relatif dasar tiang, setelah tiang diputar sehingga palangnya melintang jalan. */
  function poleSetup(meta: AssetMeta): { rot: number; points: Vec3[] } {
    const rot = meta.dims[0] >= meta.dims[2] ? Math.PI / 2 : 0;
    const snaps = meta.snapPoints.filter((s) => /kabel|cable|wire/.test(`${s.type} ${s.id}`)).map((s) => s.pos);
    const half = Math.max(meta.dims[0], meta.dims[2]) / 2 - 0.08, top = meta.bbox.max[1];
    const raw: Vec3[] = snaps.length ? snaps : [-1, 0, 1].map((k) => (rot ? [k * half, top - 0.1, 0] : [0, top - 0.1, k * half]) as Vec3);
    const c = Math.cos(rot), s = Math.sin(rot);
    return { rot, points: raw.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]) };
  }
  const poleZ = (D: number) => D + STREET_WIDTH - STREET.drain - STREET.walk + 0.35;

  function cables(b: StaticBatch, plan: HoodPlan, D: number): void {
    const meta = assets.asset('tiang_listrik');
    if (!meta) return;
    const { points } = poleSetup(meta), z = poleZ(D);
    for (let i = 0; i + 1 < plan.poles.length; i++) {
      const a = plan.poles[i], c = plan.poles[i + 1], span = c - a;
      points.forEach((p, k) => b.cable('karet_hitam', [a + p[0], p[1], z + p[2]], [c + p[0], p[1], z + p[2]], span * (0.018 + (k % 3) * 0.004)));
      const low = meta.dims[1] * 0.8; // kabel telepon
      b.cable('karet_hitam', [a, low, z + 0.12], [c, low, z + 0.12], span * 0.03, 0.02);
    }
    // sambungan ke rumah-rumah seberang
    for (const v of plan.driveways.filter((d) => d.far)) {
      const x = plan.poles.reduce((p, q) => (Math.abs(q - v.x0) < Math.abs(p - v.x0) ? q : p));
      b.cable('karet_hitam', [x, points[0][1] - 0.3, z], [v.x0, 3.1, v.front + 0.3], 0.35, 0.01);
    }
  }

  /** Rumpun rumput di tepi selokan dan sekitar kavling. */
  function grass(plan: HoodPlan, W: number, D: number): void {
    const rnd = random(7), across = D + STREET_WIDTH, list: THREE.Matrix4[] = [], blocked = plan.placements.filter((p) => p.tier === 'near').map((p) => footprint(assets.asset(p.id)!, p));
    blocked.push({ x0: 0, z0: 0, x1: W, z1: D }, ...plan.driveways.map((v) => ({ x0: v.x0, x1: v.x1, z0: Math.min(v.front, v.far ? across : D), z1: Math.max(v.front, v.far ? across : D) })),
      { x0: (plan.view.x0 + plan.view.x1) / 2 - 7.8, x1: (plan.view.x0 + plan.view.x1) / 2 + 7.8, z0: across + 6.4, z1: across + 14.7 });
    const o = new THREE.Object3D();
    for (let i = 0; i < 1500 && list.length < 900; i++) {
      const front = rnd() < 0.55, x = W / 2 + (rnd() - 0.5) * (W + 60), z = front ? across + 0.1 + rnd() ** 2 * 26 : D - 0.4 - rnd() * (D + 6);
      if (blocked.some((r) => x > r.x0 - 0.1 && x < r.x1 + 0.1 && z > r.z0 - 0.1 && z < r.z1 + 0.1)) continue;
      o.position.set(x, GROUND_Y, z); o.rotation.y = rnd() * 6.28; o.scale.setScalar(0.6 + rnd() * 0.8); o.updateMatrix();
      list.push(o.matrix.clone());
    }
    const pos: number[] = [], nor: number[] = [], uv: number[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd(), r = 0.03 + rnd() * 0.09, h = 0.1 + rnd() * 0.13, lean = 0.05 + rnd() * 0.07;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, dx = -Math.sin(a) * 0.008, dz = Math.cos(a) * 0.008;
      pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
      for (let k = 0; k < 3; k++) nor.push(0, 1, 0); // normal ke atas: menyatu dengan tanah
      uv.push(0, 0, 0.02, 0, 0.01, h);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const set = new InstancedAsset([{ geometry, material: assets.material('daun_hijau'), castShadow: false }], list);
    tuft?.dispose();
    tuft = geometry;
    sets.push(set);
    upright.add(set.root);
  }
  let tuft: THREE.BufferGeometry | null = null;

  function clear(): void {
    for (const m of statics) { m.geometry.dispose(); m.removeFromParent(); }
    for (const s of sets) s.dispose();
    for (const v of vehicles) v.object.removeFromParent();
    statics = []; sets = []; occluders = []; vehicles = [];
  }

  async function populate(plan: HoodPlan, D: number, gen: number): Promise<void> {
    const groups = new Map<string, HoodPlacement[]>();
    const low = (builtLow = engine.quality === 'low');
    const level = { near: low ? 1 : 0, mid: low ? 2 : 1, far: 2 };
    // Deret belakang dan seberang dipisah supaya yang di belakang kamera tidak ikut digambar.
    const add = (p: HoodPlacement) => { const k = `${p.id}|${p.tier}${p.tier !== 'far' ? '' : p.z < D / 2 ? '|belakang' : '|seberang'}`;groups.set(k, [...(groups.get(k) ?? []), p]); };
    for (const p of plan.placements) if (!(low && p.tier === 'far' && TREES.includes(p.id))) add(p);
    const pole = assets.asset('tiang_listrik'), lamp = assets.asset('lampu_jalan');
    if (pole) { const { rot } = poleSetup(pole); for (const x of plan.poles) add({ id: pole.id, x, z: poleZ(D), rot, tier: 'near' }); }
    const lampZ = D + STREET.drain + STREET.walk - 0.3;
    if (lamp) for (const x of plan.lamps) add({ id: lamp.id, x, z: lampZ, rot: 0, tier: 'near' });

    standing = [...groups.values()].flat().map((p) => ({ id: p.id, x: p.x, y: p.z > D && p.z < D + STREET_WIDTH ? 0 : GROUND_Y, z: p.z, rot: p.rot }));
    await Promise.all([...groups].map(async ([key, list]) => {
      const [id, tier] = key.split('|') as [Id, HoodPlacement['tier']];
      const parts = await bake(id, level[tier], !HOUSES.includes(id) ? 0 : tier === 'far' ? 0.2 : low && tier === 'mid' ? 0.1 : 0);
      if (gen !== generation || !parts.length) return;
      const meta = assets.asset(id)!, o = new THREE.Object3D();
      const matrices = list.map((p) => { o.position.set(p.x, p.z > D && p.z < D + STREET_WIDTH ? 0 : GROUND_Y, p.z); o.rotation.y = p.rot; o.updateMatrix(); return o.matrix.clone(); });
      const set = new InstancedAsset(parts, matrices, { shadows: tier === 'near' });
      set.root.name = key;
      sets.push(set);
      upright.add(set.root);
      if (tier !== 'far' && meta.dims[1] > 2.2 && meta.dims[0] > 1.5) list.forEach((p, index) => {
        const f = footprint(meta, p);
        occluders.push({ asset: set, index, height: 1, blocked: false, box: new THREE.Box3(new THREE.Vector3(f.x0, 0, f.z0), new THREE.Vector3(f.x1, meta.dims[1], f.z1)) });
      });
    }));
  }

  async function spawnVehicles(gen: number): Promise<void> {
    const wanted: [Id, number, 1 | -1, number][] = [['mobil_keluarga', 6, 1, 6.5], ['mobil_keluarga', 24, -1, 7.5]];
    for (const [id, wait, dir, speed] of wanted) {
      const meta = assets.asset(id);
      if (!meta) continue;
      const object = await assets.instantiate(id);
      if (gen !== generation) return;
      if (object.userData.placeholder) continue;
      object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name.startsWith('M_kaca')) m.material = glass; });
      object.visible = false;
      const wheels = meta.movingParts.filter((p) => /roda|ban|wheel/.test(p.node)).flatMap((p) => { const node = object.getObjectByName(p.node); return node ? [{ node, radius: Math.max(0.15, node.position.y) }] : []; });
      vehicles.push({ object, wheels, wait, dir, speed, x: 0, active: false });
      root.add(object);
    }
  }

  function setLot(next: Lot): void {
    if (current && current.width === next.width && current.depth === next.depth) return;
    current = { ...next };
    const gen = ++generation, { width: W, depth: D } = next;
    clear();
    area = areaOf?.(next);
    const plan = planNeighborhood(next, assets, area), r0 = D + STREET.drain + STREET.walk + STREET.kerb;
    street = { z0: r0, z1: r0 + STREET.road, cx: W / 2 };
    const lamp = assets.asset('lampu_jalan');
    lights.forEach((l, i) => {
      const x = i ? W + 1.6 : -1.6, at = lamp?.light?.pos ?? [0, (lamp?.dims[1] ?? 6) - 0.3, 1.2];
      l.position.set(x + at[0], at[1], D + STREET.drain + STREET.walk - 0.3 + at[2]);
      l.target.position.set(x + (i ? -1.5 : 1.5), 0, l.position.z + 0.3);
      if (lamp?.light) l.color.set(lamp.light.color);
    });
    buildStatic(plan, W, D);
    grass(plan, W, D);
    void populate(plan, D, gen);
    if (!area) void spawnVehicles(gen); // di dalam kota jalan ini dilalui kendaraan warga
  }

  /* ---- tiap frame ---- */
  const eye = new THREE.Vector3(), goal = new THREE.Vector3(), hit = new THREE.Vector3(), ray = new THREE.Ray();
  let sinceCheck = 0;

  /** Rumah atau pohon yang berada di antara kamera orbit dan kavling merunduk supaya rumah pemain selalu terlihat. */
  function checkOcclusion(): void {
    const { width: W, depth: D } = current!, active = engine.cameraMode === 'orbit';
    if (active) eye.setFromMatrixPosition(engine.camera.matrixWorld);
    for (const o of occluders) o.blocked = active && o.box.containsPoint(eye);
    if (!active) return;
    for (let i = 0; i < 5; i++) {
      goal.set(W * (i === 4 ? 0.5 : i % 2 ? 0.85 : 0.15), 1.2, D * (i === 4 ? 0.5 : i < 2 ? 0.15 : 0.85));
      const len = goal.distanceTo(eye);
      ray.origin.copy(eye); ray.direction.subVectors(goal, eye).normalize();
      for (const o of occluders) if (!o.blocked && ray.intersectBox(o.box, hit) && hit.distanceTo(eye) < len) o.blocked = true;
    }
  }

  function drive(v: Vehicle, dt: number): void {
    if (!v.active) {
      v.wait -= dt;
      if (v.wait > 0) return;
      v.active = v.object.visible = true;
      v.x = street.cx - v.dir * 130;
      // Lalu lintas di kiri: arah +X memakai lajur yang dekat kavling.
      v.object.position.set(v.x, ROAD_Y, v.dir > 0 ? street.z0 + STREET.road * 0.27 : street.z1 - STREET.road * 0.27);
      v.object.rotation.y = v.dir * Math.PI / 2;
    }
    const step = v.speed * dt;
    v.x += v.dir * step;
    v.object.position.x = v.x;
    for (const w of v.wheels) w.node.rotation.x += step / w.radius;
    if ((v.x - street.cx) * v.dir > 130) {
      v.active = v.object.visible = false;
      v.wait = 12 + Math.random() * 28;
    }
  }

  function applyNight(): void {
    windows.emissiveIntensity = night * 0.9;
    for (const m of lampGlow.values()) m.emissiveIntensity = night * NIGHT_LAMP;
    pool.opacity = night * 0.32;
    const on = assets.asset('lampu_jalan') ? night * 90 : 0;
    for (const l of lights) l.intensity = on;
    for (const m of statics) if (m.material === pool) m.visible = night > 0.01;
  }

  for (const [id, strength] of [['aspal', 1], ['paving', 0.9], ['rumput', 0.4]] as const) if (assets.materialMeta(id)) applyWetness(assets.material(id) as THREE.MeshStandardMaterial, strength);
  setLot(lot);
  return {
    root,
    get placements() { return standing; },
    setDetailed(on) { upright.visible = on; },
    setLot,
    setNight(on) { nightTarget = on ? 1 : 0; },
    update(dt) {
      if (current && (engine.quality === 'low') !== builtLow) { const lot = current; builtLow = !builtLow; current = null; setLot(lot); }
      if (night !== nightTarget) {
        night = nightTarget > night ? Math.min(nightTarget, night + dt * 0.8) : Math.max(nightTarget, night - dt * 0.8);
        applyNight();
      }
      if ((sinceCheck += dt) > 0.12) { sinceCheck = 0; checkOcclusion(); }
      for (const o of occluders) {
        const to = o.blocked ? 0 : 1;
        if (o.height === to) continue;
        o.height = to > o.height ? Math.min(1, o.height + dt * 5) : Math.max(0, o.height - dt * 5);
        o.asset.setHeight(o.index, o.height);
      }
      for (const v of vehicles) drive(v, dt);
    },
    dispose() {
      generation++;
      clear();
      tuft?.dispose();
      for (const p of baked.values()) void p.then((parts) => { for (const x of parts) x.geometry.dispose(); });
      baked.clear();
      for (const m of owned) m.dispose();
      glowMap.dispose();
      for (const l of lights) l.dispose();
      root.removeFromParent();
    },
  };
}
