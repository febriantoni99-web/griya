/**
 * Navigasi karakter: grid 0,1 m per level + satu lapisan halaman/jalan (level null). Murni, tanpa three.js.
 *
 * Tiap sel menyimpan tinggi lantai (NaN = tidak ada lantai) dan bendera bebas. Lapisan dibangun ulang secara malas:
 * perubahan store hanya menandai lapisan yang rentang tingginya tersentuh, lalu dibangun saat kueri berikutnya.
 */
import type { AssetLibrary, Goal, HouseDoc, Id, Item, Opening, Slab, Stair, Vec2, Vec3, Wall } from '../contracts';
import {
  add, closestOnSegment, dist, itemColliders, leftOf, lerp2, mul, norm, pathLength, pointInPolygon, rectPoly, segmentHit, stairLayout,
  sub, wallPath, type StairLayout,
} from '../building/geometry';
import type { HouseStore, StoreListener } from '../building/store';

export const CELL = 0.1;
export const RADIUS = 0.22;
export const RADIUS_TIGHT = 0.18;   // hanya di zona pintu
export const STEP = 0.35;           // selisih tinggi yang dapat dilangkahi
export const BODY = 1.7;            // tinggi bebas yang dibutuhkan badan
/** benda lebih rendah dari ini (karpet, keset) dilewati begitu saja */
const CURB = 0.12;
/** jangkauan jalan depan: ke samping kavling dan ke depan (trotoar + jalan) */
export const STREET = { side: 12, front: 8 };
const MAX_SHIFT = 0.35;
const DIAG = Math.SQRT2 * CELL;

export interface Route { points: Vec3[]; levels: (Id | null)[]; length: number }
export interface DoorHit { id: Id; s: number }
export interface Nav {
  /** naik setiap kali perubahan rumah dapat memengaruhi jalur */
  readonly revision: number;
  findPath(from: Goal, to: Goal): Vec3[] | null;
  /** seperti findPath, lengkap dengan level tiap titik */
  findRoute(from: Goal, to: Goal): Route | null;
  reachable(from: Goal, to: Goal): boolean;
  /** pintu yang dilewati jalur; s = jarak dari awal jalur */
  doorsOn(route: Pick<Route, 'points'>): DoorHit[];
  isFree(level: Id | null, x: number, z: number): boolean;
  /** tinggi lantai dunia pada lapisan, null bila tidak ada lantai */
  floorY(level: Id | null, x: number, z: number): number | null;
  /** gerak badan silinder: geser sepanjang dinding, naik tangga. pos = telapak kaki. */
  /** from = to: kembalikan lantai bebas terdekat di bawah titik itu */
  collide(from: Vec3, to: Vec3): Vec3;
  /** jumlah pembangunan ulang tiap lapisan, untuk tes dan profil */
  builds(level: Id | null): number;
  dispose(): void;
}

/** Prisma tegak. Menghalangi badan yang lantainya berada di a < y < b. */
interface Obstacle {
  edges: Float64Array;               // ax, az, dx, dz, 1/len2 per sisi (semua cincin)
  x0: number; z0: number; x1: number; z1: number;
  a: number; b: number; margin: number;
  kind: 'wall' | 'rail' | 'item' | 'stair' | 'slab' | 'pool';
  stair?: Id;
}
interface Surface { order: number; level: Id | null; rings: Vec2[][]; y: number }
interface DoorGap { id: Id; asset: Id | null; a: Vec2; b: Vec2; y: number; zone: Vec2[]; sill: Vec2[]; level: Id }
interface Layer {
  level: Id | null; order: number; elevation: number;
  ix: number; iz: number; w: number; h: number; base: number;
  y: Float64Array; free: Uint8Array; tight: Uint8Array; label: Int32Array;
  edge: number[]; labels: number; labelBase: number; lo: number; hi: number; dirty: boolean; cluster: number;
}
interface Spot { layer: Layer; cell: number; x: number; z: number; y: number; shifted: boolean }
interface End { spot: Spot; node: number }
interface Link { stair: Id; a: End; b: End; pts: Vec3[]; levels: (Id | null)[]; cost: number }
interface StairGeo { s: Stair; layout: StairLayout; base: number; lower: Id; upper: Id; line: Vec3[] }

type Lib = Pick<AssetLibrary, 'asset'>;
const NONE = new Float64Array(0), NONE8 = new Uint8Array(0);
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/* ---------------------------------------------------------------- rintangan */

function obstacle(rings: Vec2[][], y0: number, y1: number, kind: Obstacle['kind'], step = CURB, margin = RADIUS): Obstacle {
  const n = rings.reduce((s, r) => s + r.length, 0), edges = new Float64Array(n * 5);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, k = 0;
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz;
    edges[k++] = p[0]; edges[k++] = p[1]; edges[k++] = dx; edges[k++] = dz; edges[k++] = l2 > 1e-12 ? 1 / l2 : 0;
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]);
  }
  return { edges, x0, z0, x1, z1, a: y0 - BODY, b: y1 - step - 1e-3, margin, kind };
}
/** kuadrat jarak titik ke poligon (0 bila di dalam) */
function dist2(e: Float64Array, x: number, z: number): number {
  let best = Infinity, inside = false;
  for (let i = 0; i < e.length; i += 5) {
    const px = x - e[i], pz = z - e[i + 1], dx = e[i + 2], dz = e[i + 3];
    if ((e[i + 1] > z) !== (e[i + 1] + dz > z) && px < (dx * pz) / dz) inside = !inside;
    let t = (px * dx + pz * dz) * e[i + 4];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = px - t * dx, ez = pz - t * dz, d = ex * ex + ez * ez;
    if (d < best) best = d;
  }
  return inside ? 0 : best;
}
const strip = (a: Vec2, b: Vec2, half: number): Vec2[] => {
  const n = mul(leftOf(norm(sub(b, a))), half);
  return [add(a, n), add(b, n), sub(b, n), sub(a, n)];
};

const wallBottom = (doc: HouseDoc, w: Wall) => (doc.levels[w.level]?.elevation ?? 0) + w.base;

/** Bagian bukaan yang benar-benar dapat dilewati, relatif pusat bukaan sepanjang a->b; null bila bukan pintu. */
function passage(o: Opening, lib: Lib): [number, number] | null {
  if (o.sill > 0.05) return null;
  const h = o.width / 2, meta = o.asset ? lib.asset(o.asset) : undefined;
  if (!meta) return [-h, h];
  if (/jendela|bouven|ventilasi/.test(meta.category)) return null;
  // pintu geser: hanya sisi yang ditinggalkan daun yang terbuka
  const slides = meta.movingParts.filter((m) => m.type === 'slide' && Math.abs(m.axis[0]) > 0.7).map((m) => m.axis[0] * (m.range[1] - m.range[0]));
  if (!slides.length || meta.movingParts.some((m) => m.type === 'hinge')) return [-h, h];
  const k = meta.opening ? o.width / meta.opening.width : 1, right = Math.max(0, ...slides) * k, left = -Math.min(0, ...slides) * k;
  const span: [number, number] = left && right ? [-left, right] : right ? [-h, -h + right] : [h - left, h];
  if (span[1] - span[0] < 0.4) return [-h, h];
  return o.flip !== o.mirror ? [-span[1], -span[0]] : span;
}

/** Potong jalur garis tengah pada panjang s0..s1 */
function cutPath(path: Vec2[], s0: number, s1: number): Vec2[] {
  const out: Vec2[] = [];
  let run = 0;
  for (let i = 1; i < path.length; i++) {
    const l = dist(path[i - 1], path[i]), t0 = Math.max(0, (s0 - run) / l), t1 = Math.min(1, (s1 - run) / l);
    if (t1 > t0 + 1e-9) {
      if (!out.length) out.push(lerp2(path[i - 1], path[i], t0));
      out.push(lerp2(path[i - 1], path[i], t1));
    }
    run += l;
  }
  return out;
}

function wallObstacles(doc: HouseDoc, w: Wall, opens: Opening[], lib: Lib, out: Obstacle[], doors: DoorGap[]): void {
  const path = wallPath(w), L = pathLength(path), y0 = wallBottom(doc, w), y1 = y0 + w.height, half = w.thickness / 2;
  const solid = (s0: number, s1: number, lo: number, hi: number, step = CURB) => {
    if (hi - lo < 1e-3 || s1 - s0 < 1e-4) return;
    const p = cutPath(path, s0, s1);
    for (let i = 1; i < p.length; i++) out.push(obstacle([strip(p[i - 1], p[i], half)], lo, hi, 'wall', step));
  };
  let at = 0;
  const cuts = opens.flatMap((o) => { const p = passage(o, lib); return p ? [{ o, s0: Math.max(0, o.at + p[0]), s1: Math.min(L, o.at + p[1]) }] : []; }).sort((p, q) => p.s0 - q.s0);
  for (const { o, s0, s1 } of cuts) {
    if (s1 <= at) continue;
    const from = Math.max(at, s0), foot = y0 + o.sill;
    solid(at, from, y0, y1);
    solid(from, s1, foot + o.height, y1);
    solid(from, s1, y0, foot, STEP);
    const p = cutPath(path, from, s1);
    if (p.length > 1) {
      const a = p[0], b = p[p.length - 1];
      doors.push({ id: o.id, asset: o.asset, a, b, y: foot, zone: strip(a, b, half + 0.4), sill: strip(a, b, half + 0.02), level: w.level });
    }
    at = s1;
  }
  solid(at, L, y0, y1);
}

function itemObstacles(item: Item, lib: Lib, elevation: number): Obstacle[] {
  const meta = lib.asset(item.asset);
  return meta ? itemColliders(item, meta, elevation).map((c) => obstacle([c.poly], c.y0, c.y1, 'item')) : [];
}

function stairGeo(doc: HouseDoc, s: Stair): StairGeo | null {
  const from = doc.levels[s.level], to = doc.levels[s.to];
  if (!from || !to || Math.abs(to.elevation - from.elevation) < 0.05) return null;
  const layout = stairLayout(s, from, to), up = to.elevation > from.elevation, base = from.elevation;
  let line = layout.centerline.map((p): Vec3 => [p[0], p[1] + base, p[2]]);
  if (layout.center && layout.radius) {
    // Spiral: void berbentuk lingkaran, jadi keluar tegak lurus dari anak tangga terakhir ke tepi lantai.
    const last = line[line.length - 3], c = layout.center, d = norm([last[0] - c[0], last[2] - c[1]]), r = layout.radius + 0.2;
    line = [...line.slice(0, -2), [c[0] + d[0] * r, to.elevation, c[1] + d[1] * r]];
  }
  return { s, layout, base, lower: up ? s.level : s.to, upper: up ? s.to : s.level, line };
}

/* ---------------------------------------------------------------- lantai */

const WALKABLE = new Set<Slab['kind']>(['foundation', 'floor', 'deck', 'path', 'lawn']);
const isWater = (s: Slab) => s.kind === 'pool' || s.kind === 'water';
const slabTop = (doc: HouseDoc, s: Slab) => (doc.levels[s.level]?.elevation ?? 0) + s.offset;
/** Rumput dan jalan setapak setinggi tanah termasuk halaman, bukan lantai rumah. */
const isYardSlab = (doc: HouseDoc, s: Slab) => (s.kind === 'lawn' || s.kind === 'path') && Math.abs(slabTop(doc, s)) <= 0.2;

/* ---------------------------------------------------------------- heap biner */

class Heap {
  size = 0;
  private key = new Float64Array(4096);
  private val = new Int32Array(4096);
  push(k: number, v: number): void {
    if (this.size === this.key.length) {
      const key = new Float64Array(this.size * 2), val = new Int32Array(this.size * 2);
      key.set(this.key); val.set(this.val); this.key = key; this.val = val;
    }
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.key[p] <= k) break;
      this.key[i] = this.key[p]; this.val[i] = this.val[p]; i = p;
    }
    this.key[i] = k; this.val[i] = v;
  }
  pop(): number {
    const top = this.val[0], n = --this.size, k = this.key[n], v = this.val[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && this.key[c + 1] < this.key[c]) c++;
      if (this.key[c] >= k) break;
      this.key[i] = this.key[c]; this.val[i] = this.val[c]; i = c;
    }
    this.key[i] = k; this.val[i] = v;
    return top;
  }
}

const octile = (ax: number, az: number, bx: number, bz: number): number => {
  const dx = Math.abs(ax - bx), dz = Math.abs(az - bz);
  return dx > dz ? dx + (Math.SQRT2 - 1) * dz : dz + (Math.SQRT2 - 1) * dx;
};

/* ---------------------------------------------------------------- nav */

export function createNav(store: HouseStore, assets: Lib): Nav {
  let revision = 0, layoutDirty = true, linksDirty = true;
  let layers: Layer[] = [], byLevel = new Map<Id | null, Layer>();
  let obstacles: Obstacle[] = [], doors: DoorGap[] = [], surfaces: Surface[] = [], stairs: StairGeo[] = [], links: Link[] = [];
  let itemCache = new WeakMap<Item, Obstacle[]>();
  let parent = new Int32Array(0);                               // union-find komponen
  let Y = NONE, FREE = NONE8;                                   // semua lapisan berurutan
  let CODE = NONE8;                                             // 0 terhalang, 1 bebas, 2 bebas dan punya sambungan (titik henti lompatan)
  let jumps = new Map<number, { to: number; cost: number }[]>(); // sambungan antarlapisan dan tangga
  let g = new Float32Array(0), came = new Int32Array(0), stamp = new Uint32Array(0), closed = new Uint32Array(0), query = 0;
  let stack = new Int32Array(0);
  const heap = new Heap();
  const buildCount = new Map<Id | null, number>();

  /* ---- pembangunan ---- */

  function layout(): void {
    const doc = store.doc, { width, depth } = doc.lot;
    const make = (level: Id | null, order: number, elevation: number, x0: number, z0: number, x1: number, z1: number): Layer => {
      const ix = Math.floor(x0 / CELL + 1e-6), iz = Math.floor(z0 / CELL + 1e-6), w = Math.ceil(x1 / CELL - 1e-6) - ix, h = Math.ceil(z1 / CELL - 1e-6) - iz, n = w * h;
      return {
        level, order, elevation, ix, iz, w, h, base: 0, y: NONE, free: NONE8, tight: new Uint8Array(n), label: new Int32Array(n),
        edge: [], labels: 0, labelBase: 0, lo: elevation, hi: elevation, dirty: true, cluster: 0,
      };
    };
    layers = [make(null, -1000, 0, -STREET.side, 0, width + STREET.side, depth + STREET.front)];
    for (const l of store.levelsSorted()) layers.push(make(l.id, l.index, l.elevation, -1, -1, width + 1, depth + 1));
    byLevel = new Map(layers.map((l) => [l.level, l]));
    let base = 0;
    for (const l of layers) { l.base = base; base += l.w * l.h; }
    Y = new Float64Array(base); FREE = new Uint8Array(base); CODE = new Uint8Array(base);
    for (const l of layers) { const end = l.base + l.w * l.h; l.y = Y.subarray(l.base, end); l.free = FREE.subarray(l.base, end); }
    g = new Float32Array(base); came = new Int32Array(base); stamp = new Uint32Array(base); closed = new Uint32Array(base); query = 0;
    itemCache = new WeakMap();
  }

  function collect(): void {
    const doc = store.doc, opens = new Map<Id, Opening[]>();
    obstacles = []; doors = []; surfaces = []; stairs = [];
    for (const o of store.all('openings')) (opens.get(o.wall) ?? opens.set(o.wall, []).get(o.wall)!).push(o);
    for (const w of store.all('walls')) wallObstacles(doc, w, opens.get(w.id) ?? [], assets, obstacles, doors);
    for (const i of store.all('items')) {
      let o = itemCache.get(i);
      if (!o) itemCache.set(i, o = itemObstacles(i, assets, doc.levels[i.level]?.elevation ?? 0));
      obstacles.push(...o);
    }
    for (const c of store.all('columns')) {
      const y = doc.levels[c.level]?.elevation ?? 0, hx = c.size[0] / 2, hz = c.size[1] / 2;
      const poly = c.round
        ? Array.from({ length: 10 }, (_, k): Vec2 => [c.pos[0] + hx * Math.cos((k * Math.PI) / 5), c.pos[1] + hx * Math.sin((k * Math.PI) / 5)])
        : rectPoly(c.pos[0] - hx, c.pos[1] - hz, c.pos[0] + hx, c.pos[1] + hz);
      obstacles.push(obstacle([poly], y, y + c.height, 'item'));
    }
    for (const b of store.all('beams')) {
      const y = (doc.levels[b.level]?.elevation ?? 0) + b.top;
      if (dist(b.a, b.b) > 0.01) obstacles.push(obstacle([strip(b.a, b.b, b.width / 2)], y - b.depth, y, 'item'));
    }
    for (const r of store.all('railings')) {
      const y = doc.levels[r.level]?.elevation ?? 0;
      for (let i = 1; i < r.path.length; i++) if (dist(r.path[i - 1], r.path[i]) > 0.01) obstacles.push(obstacle([strip(r.path[i - 1], r.path[i], 0.03)], y, y + r.height, 'rail'));
    }
    for (const s of store.all('slabs')) {
      const y = slabTop(doc, s), rings = [s.polygon, ...s.holes];
      if (isWater(s)) {
        // berlaku bagi lantai di sekitar muka air saja
        const o = obstacle(rings, 0, 0, 'pool', CURB, 0.15);
        o.a = y - STEP; o.b = y + 0.6;
        obstacles.push(o);
      } else if (WALKABLE.has(s.kind)) {
        const yard = isYardSlab(doc, s);
        surfaces.push({ level: yard ? null : s.level, order: yard ? -1000 : doc.levels[s.level]?.index ?? 0, rings, y });
        if (!yard) obstacles.push(obstacle(rings, y - s.thickness, y, 'slab', STEP));
      }
    }
    for (const d of doors) if (d.y > 0.2 || d.y < -0.2) surfaces.push({ level: d.level, order: doc.levels[d.level]?.index ?? 0, rings: [d.sill], y: d.y });
    for (const s of store.all('stairs')) {
      const geo = stairGeo(doc, s);
      if (!geo) continue;
      stairs.push(geo);
      for (const t of geo.layout.treads) {
        const y = geo.base + t.y, o = obstacle([t.poly], y - (s.open ? 0.06 : 0.25), y, 'stair', 0.02);
        o.stair = s.id;
        obstacles.push(o);
      }
    }
  }

  /** panggil fn untuk tiap sel yang pusatnya di dalam cincin (aturan genap-ganjil) */
  function raster(l: Layer, rings: Vec2[][], fn: (cell: number) => void): void {
    let z0 = Infinity, z1 = -Infinity;
    for (const p of rings[0]) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const r0 = Math.max(0, Math.floor(z0 / CELL) - l.iz), r1 = Math.min(l.h - 1, Math.ceil(z1 / CELL) - l.iz), xs: number[] = [];
    for (let r = r0; r <= r1; r++) {
      const z = (r + l.iz + 0.5) * CELL;
      xs.length = 0;
      for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if (zi > z !== zj > z) xs.push(((xj - xi) * (z - zi)) / (zj - zi) + xi);
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil(xs[k] / CELL - 0.5 - 1e-6) - l.ix), c1 = Math.min(l.w - 1, Math.ceil(xs[k + 1] / CELL - 0.5 - 1e-6) - 1 - l.ix);
        for (let c = c0; c <= c1; c++) fn(r * l.w + c);
      }
    }
  }

  function build(l: Layer): void {
    const { y, free, tight, w, h } = l, { width, depth } = store.doc.lot;
    y.fill(NaN); free.fill(0); tight.fill(0);
    if (l.level === null) {
      raster(l, [rectPoly(0, 0, width, depth)], (c) => { y[c] = 0; });
      raster(l, [rectPoly(-STREET.side, depth, width + STREET.side, depth + STREET.front)], (c) => { y[c] = 0; });
    }
    for (const s of surfaces) if (s.level === l.level) raster(l, s.rings, (c) => { if (!(y[c] >= s.y)) y[c] = s.y; });
    if (l.level === null) { /* jalan setapak sedikit di bawah tanah tetap mengikuti tanah */ for (let c = 0; c < y.length; c++) if (y[c] < 0) y[c] = 0; }
    // lantai lapisan lain yang lebih tinggi sebatas satu langkah mengambil alih sel ini
    for (const s of surfaces) {
      if (s.level === l.level) continue;
      raster(l, s.rings, (c) => { const d = s.y - y[c]; if (d <= STEP + 1e-3 && (d > 1e-3 || (d > -1e-3 && s.order > l.order))) y[c] = NaN; });
    }
    for (const s of stairs) if (s.upper === l.level) raster(l, [s.layout.footprint], (c) => { y[c] = NaN; });

    let lo = Infinity, hi = -Infinity;
    for (let c = 0; c < y.length; c++) if (y[c] === y[c]) { free[c] = 1; if (y[c] < lo) lo = y[c]; if (y[c] > hi) hi = y[c]; }
    l.lo = lo <= hi ? lo : l.elevation; l.hi = lo <= hi ? hi : l.elevation;

    for (const d of doors) raster(l, [d.zone], (c) => { tight[c] = 1; });
    const tight2 = RADIUS_TIGHT * RADIUS_TIGHT;
    for (const o of obstacles) {
      if (o.a >= l.hi || o.b <= l.lo) continue;
      const m = o.margin, m2 = m * m, e = o.edges;
      const c0 = Math.max(0, Math.floor((o.x0 - m) / CELL) - l.ix), c1 = Math.min(w - 1, Math.floor((o.x1 + m) / CELL) - l.ix);
      const r0 = Math.max(0, Math.floor((o.z0 - m) / CELL) - l.iz), r1 = Math.min(h - 1, Math.floor((o.z1 + m) / CELL) - l.iz);
      for (let r = r0; r <= r1; r++) {
        const z = (r + l.iz + 0.5) * CELL;
        for (let c = c0, i = r * w + c0; c <= c1; c++, i++) {
          if (!free[i] || y[i] <= o.a || y[i] >= o.b) continue;
          const d = dist2(e, (c + l.ix + 0.5) * CELL, z);
          if (d < m2 - 1e-9 && !(tight[i] && d >= tight2 - 1e-9)) free[i] = 0;
        }
      }
    }
    // jangan berdiri tepat di bibir void: sel tepi yang di sebelahnya jatuh > 1 langkah ditutup
    if (l.level !== null) {
      const drop: number[] = [];
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const i = r * w + c;
        if (!free[i]) continue;
        const low = y[i] - STEP - 1e-3;
        if (c > 0 && r > 0 && c < w - 1 && r < h - 1 && y[i - 1] >= low && y[i + 1] >= low && y[i - w] >= low && y[i + w] >= low) continue;
        for (let k = 0; k < 4; k++) {
          const cc = c + DX[k], rr = r + DZ[k];
          if (cc >= 0 && rr >= 0 && cc < w && rr < h && y[rr * w + cc] >= low) continue;
          if (!supported((cc + l.ix + 0.5) * CELL, (rr + l.iz + 0.5) * CELL, y[i], l.level)) { drop.push(i); break; }
        }
      }
      for (const i of drop) free[i] = 0;
    }
    // cincin terluar selalu tertutup, jadi pencarian tidak perlu memeriksa batas grid
    for (let c = 0; c < w; c++) free[c] = free[(h - 1) * w + c] = 0;
    for (let r = 0; r < h; r++) free[r * w] = free[r * w + w - 1] = 0;
    label(l);
    l.dirty = false;
    buildCount.set(l.level, (buildCount.get(l.level) ?? 0) + 1);
  }

  /** adakah lantai lapisan lain yang dapat diinjak dari ketinggian y di titik ini? */
  function supported(x: number, z: number, y: number, self: Id | null): boolean {
    const { width, depth } = store.doc.lot;
    if (Math.abs(y) <= STEP + 1e-3 && ((x > 0 && x < width && z > 0) || z > depth)) return true;
    for (const s of surfaces) {
      if (s.level === self || Math.abs(s.y - y) > STEP + 1e-3) continue;
      if (pointInPolygon([x, z], s.rings[0]) && !s.rings.slice(1).some((r) => pointInPolygon([x, z], r))) return true;
    }
    return false;
  }

  function label(l: Layer): void {
    const { y, free, w, label: lab } = l, off = [1, -1, w, -w];
    if (stack.length < lab.length) stack = new Int32Array(lab.length);
    lab.fill(-1); l.edge = [];
    let n = 0;
    for (let s = 0; s < lab.length; s++) {
      if (!free[s] || lab[s] >= 0) continue;
      let top = 0;
      lab[s] = n; stack[top++] = s;
      while (top) {
        const i = stack[--top];
        let rim = false;
        for (let k = 0; k < 4; k++) {
          const j = i + off[k];
          if (free[j]) { if (lab[j] < 0) { lab[j] = n; stack[top++] = j; } } else if (y[j] !== y[j]) rim = true;
        }
        if (rim) l.edge.push(i);
      }
      n++;
    }
    l.labels = n;
  }

  const find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const comp = (s: Spot) => find(s.layer.labelBase + s.layer.label[s.cell]);

  /** sel (kolom, baris dunia) pada lapisan; -1 bila di luar */
  const cellAt = (l: Layer, cx: number, cz: number): number => {
    const c = cx - l.ix, r = cz - l.iz;
    return c < 0 || r < 0 || c >= l.w || r >= l.h ? -1 : r * l.w + c;
  };
  const cellOf = (l: Layer, x: number, z: number) => cellAt(l, Math.floor(x / CELL), Math.floor(z / CELL));

  function connect(): void {
    let n = 0;
    for (const l of layers) { l.labelBase = n; n += l.labels; }
    parent = Int32Array.from({ length: n }, (_, i) => i);
    const cl = layers.map((_, i) => i);
    for (let i = 0; i < layers.length; i++) for (let j = 0; j < i; j++) {
      const p = layers[i], q = layers[j];
      if (p.lo > q.hi + STEP + 0.01 || q.lo > p.hi + STEP + 0.01) continue;
      const from = cl[i], to = cl[j];
      for (let k = 0; k < cl.length; k++) if (cl[k] === from) cl[k] = to;
    }
    layers.forEach((l, i) => { l.cluster = cl[i]; });
    CODE.set(FREE);
    jumps = new Map();
    const link = (from: number, to: number, cost: number) => {
      const j = jumps.get(from);
      if (j) j.push({ to, cost }); else jumps.set(from, [{ to, cost }]);
      CODE[from] = 2;
    };
    for (const l of layers) for (const i of l.edge) {
      const c = i % l.w, r = (i / l.w) | 0;
      for (let k = 0; k < 4; k++) {
        const j = i + (k < 2 ? DX[k] : DZ[k] * l.w), y = l.y[i];
        if (l.y[j] === l.y[j]) continue;
        for (const o of layers) {
          if (o === l || o.lo > y + STEP || o.hi < y - STEP) continue;
          const m = cellAt(o, c + DX[k] + l.ix, r + DZ[k] + l.iz);
          if (m < 0 || !o.free[m] || Math.abs(o.y[m] - y) > STEP + 1e-3) continue;
          parent[find(l.labelBase + l.label[i])] = find(o.labelBase + o.label[m]);
          link(l.base + i, o.base + m, CELL + 0.05); link(o.base + m, l.base + i, CELL + 0.05);
        }
      }
    }
    links = [];
    for (const s of stairs) {
      const e = stairLink(s);
      if (!e) continue;
      links.push(e);
      link(e.a.node, e.b.node, e.cost); link(e.b.node, e.a.node, e.cost);
      parent[comp(e.a.spot)] = comp(e.b.spot);
    }
  }

  function stairLink(geo: StairGeo): Link | null {
    const la = byLevel.get(geo.s.level), lb = byLevel.get(geo.s.to), line = geo.line;
    if (!la || !lb) return null;
    const p0 = line[0], p1 = line[line.length - 1];
    const a = near(la, p0[0], p0[2], p0[1], 0.5, null, true);
    let b = near(lb, p1[0], p1[2], p1[1], 0.5, null, true);
    if (!b) { const t = geo.layout.top.pos; b = near(lb, t[0], t[1], p1[1], 0.9, null, true); }
    if (!a || !b) return null;
    const pts: Vec3[] = [[a.x, a.y, a.z], ...line.slice(1, -1), [b.x, b.y, b.z]];
    // dinding atau benda yang memotong jalur naik menutup tangga
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.ceil(l / 0.08));
      length += l;
      for (let k = 0; k <= n; k++) {
        const x = p[0] + ((q[0] - p[0]) * k) / n, y = p[1] + ((q[1] - p[1]) * k) / n, z = p[2] + ((q[2] - p[2]) * k) / n;
        for (const o of obstacles) {
          if (o.kind === 'stair' || o.kind === 'slab' || o.kind === 'pool' || y <= o.a || y >= o.b - (STEP - CURB)) continue;
          if (x > o.x0 - 0.1 && x < o.x1 + 0.1 && z > o.z0 - 0.1 && z < o.z1 + 0.1 && dist2(o.edges, x, z) < 0.01) return null;
        }
      }
    }
    const mid = (a.y + b.y) / 2, up = a.y < b.y;
    const levels = pts.map((p) => (p[1] > mid === up ? geo.s.to : geo.s.level));
    levels[0] = geo.s.level; levels[levels.length - 1] = geo.s.to;
    const end = (spot: Spot): End => ({ spot, node: spot.layer.base + spot.cell });
    return { stair: geo.s.id, a: end(a), b: end(b), pts, levels, cost: Math.max(length, octile(a.x, a.z, b.x, b.z) + 0.2) };
  }

  function ensure(): void {
    if (layoutDirty) layout();
    if (!layoutDirty && !linksDirty) return;
    collect();
    for (const l of layers) if (l.dirty) build(l);
    connect();
    layoutDirty = linksDirty = false;
  }

  /* ---- pembaruan dinamis ---- */

  const onChange: StoreListener = (changes, _reason, lotChanged) => {
    if (lotChanged || changes.some((c) => c.kind === 'levels')) { layoutDirty = true; revision++; return; }
    const doc = store.doc, hit = new Set<Id | null>();
    let touched = false;
    const range = (a: number, b: number) => { touched = true; for (const l of layers) if (a < l.hi + 1e-3 && b > l.lo - 1e-3) hit.add(l.level); };
    const walls = new Map(changes.flatMap((c) => (c.kind === 'walls' ? [[c.id, (c.after ?? c.before) as Wall] as const] : [])));
    for (const c of changes) {
      if (c.kind === 'roofs' || c.kind === 'utilities') continue;
      if (c.kind === 'items' && c.before && c.after) {
        const p = c.before as Item, q = c.after as Item;
        if (p.asset === q.asset && p.level === q.level && p.rot === q.rot && p.pos.every((v, i) => v === q.pos[i])) continue;
      }
      for (const e of [c.before, c.after]) {
        if (!e) continue;
        switch (c.kind) {
          case 'walls': { const w = e as Wall, y = wallBottom(doc, w); range(y - BODY, y + w.height); break; }
          case 'openings': {
            const o = e as Opening, w = doc.walls[o.wall] ?? walls.get(o.wall);
            if (w) { const y = wallBottom(doc, w); range(y - BODY, y + w.height); }
            break;
          }
          case 'items': {
            const i = e as Item, obs = itemObstacles(i, assets, doc.levels[i.level]?.elevation ?? 0);
            for (const o of obs) range(o.a, o.b);
            break;
          }
          case 'slabs': {
            const s = e as Slab, y = slabTop(doc, s);
            if (s.kind === 'ceiling') break;
            hit.add(isYardSlab(doc, s) ? null : s.level);
            range(y - s.thickness - BODY, y + (isWater(s) ? 0.6 : STEP));
            break;
          }
          case 'stairs': { const s = e as Stair; touched = true; hit.add(s.level); hit.add(s.to); break; }
          default: { const y = doc.levels[(e as { level: Id }).level]?.elevation ?? 0; range(y - BODY, y + 4); }
        }
      }
    }
    if (!touched) return;
    for (const l of layers) if (hit.has(l.level)) l.dirty = true;
    linksDirty = true; revision++;
  };
  const off = store.subscribe(onChange);

  /* ---- titik awal dan tujuan ---- */

  /** segmen menembus dinding atau railing pada ketinggian y? */
  function crossesWall(ax: number, az: number, bx: number, bz: number, y: number): boolean {
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
    for (const o of obstacles) {
      if ((o.kind !== 'wall' && o.kind !== 'rail') || y <= o.a || y >= o.b || o.x1 < x0 || o.x0 > x1 || o.z1 < z0 || o.z0 > z1) continue;
      const e = o.edges;
      if (dist2(e, ax, az) === 0 || dist2(e, bx, bz) === 0) return true;
      for (let i = 0; i < e.length; i += 5) if (segmentHit([ax, az], [bx, bz], [e[i], e[i + 1]], [e[i] + e[i + 2], e[i + 1] + e[i + 3]])) return true;
    }
    return false;
  }

  /** sel bebas terdekat; sel dalam komponen `want` didahulukan */
  function near(l: Layer, x: number, z: number, y: number, radius: number, want: number | null, strict: boolean): Spot | null {
    const own = cellOf(l, x, z);
    const spot = (cell: number, shifted: boolean): Spot => shifted
      ? { layer: l, cell, x: ((cell % l.w) + l.ix + 0.5) * CELL, z: (((cell / l.w) | 0) + l.iz + 0.5) * CELL, y: l.y[cell], shifted }
      : { layer: l, cell, x, z, y: l.y[cell], shifted };
    const labelOf = (cell: number) => find(l.labelBase + l.label[cell]);
    if (own >= 0 && l.free[own] && (want === null || labelOf(own) === want)) return spot(own, false);
    const n = Math.ceil(radius / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), found: { cell: number; d: number }[] = [];
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const cell = cellAt(l, cx + i, cz + j);
      if (cell < 0 || !l.free[cell]) continue;
      const d = Math.hypot((cx + i + 0.5) * CELL - x, (cz + j + 0.5) * CELL - z);
      if (d <= radius) found.push({ cell, d: want !== null && labelOf(cell) !== want ? d + 100 : d });
    }
    found.sort((p, q) => p.d - q.d);
    for (const f of found) {
      const s = spot(f.cell, true);
      if (!crossesWall(x, z, s.x, s.z, Number.isFinite(s.y) ? s.y : y)) return s;
    }
    return strict || !found.length ? null : spot(found[0].cell, true);
  }

  function resolve(goal: Goal, radius: number, want: number | null, strict: boolean): Spot | null {
    const [x, y, z] = goal.pos;
    let best: Spot | null = null, score = Infinity;
    for (const l of layers) {
      const own = l.level === goal.level;
      if (!own && (l.lo > y + 0.5 || l.hi < y - 0.5)) continue;
      const s = near(l, x, z, y, radius, want, strict);
      if (!s || (!own && Math.abs(s.y - y) > 0.5)) continue;
      const k = Math.hypot(s.x - x, s.z - z) + (own ? 0 : 0.05 + 0.2 * Math.abs(s.y - y)) + (want !== null && comp(s) !== want ? 100 : 0);
      if (k < score) { score = k; best = s; }
    }
    return best;
  }

  function endpoints(from: Goal, to: Goal): { s: Spot; t: Spot } | null {
    ensure();
    const s = resolve(from, MAX_SHIFT, null, true) ?? resolve(from, 1.2, null, false);
    if (!s) return null;
    const t = resolve(to, MAX_SHIFT, comp(s), true);
    return t && comp(t) === comp(s) ? { s, t } : null;
  }

  /* ---- A* ---- */

  function search(s: Spot, t: Spot): number[] | null {
    const goal = t.layer.base + t.cell, tx = t.x, tz = t.z, goalCluster = t.layer.cluster;
    // Heuristik lintas lantai: jarak santai lewat ujung-ujung tangga. Tetap konsisten karena biaya tangga >= jarak denahnya.
    const ends = links.flatMap((l) => [
      { x: l.a.spot.x, z: l.a.spot.z, cluster: l.a.spot.layer.cluster, cost: l.cost, d: Infinity },
      { x: l.b.spot.x, z: l.b.spot.z, cluster: l.b.spot.layer.cluster, cost: l.cost, d: Infinity },
    ]);
    for (const e of ends) if (e.cluster === goalCluster) e.d = octile(e.x, e.z, tx, tz);
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < ends.length; i++) for (let j = 0; j < ends.length; j++) {
        const p = ends[i], q = ends[j], c = j === (i ^ 1) ? p.cost : p.cluster === q.cluster ? octile(p.x, p.z, q.x, q.z) : Infinity;
        if (c + q.d < p.d - 1e-9) { p.d = c + q.d; changed = true; }
      }
    }
    const h = (l: Layer, x: number, z: number): number => {
      let best = Infinity;
      for (const e of ends) if (e.cluster === l.cluster) best = Math.min(best, octile(x, z, e.x, e.z) + e.d);
      return best;
    };
    query++;
    heap.size = 0;
    const F = CODE, w0 = t.layer.w, gx = t.cell % w0 + t.layer.ix, gz = ((t.cell / w0) | 0) + t.layer.iz, q = query, start = s.layer.base + s.cell, was = F[goal];
    // Bobot 1,0005 hanya memecah seri; jalur paling banyak 0,05% lebih panjang dari optimal.
    const visit = (l: Layer, n: number, cost: number, prev: number) => {
      if (closed[n] === q || (stamp[n] === q && g[n] <= cost + 1e-6)) return;
      stamp[n] = q; g[n] = cost; came[n] = prev;
      const i = n - l.base, r = (i / l.w) | 0, cx = i - r * l.w + l.ix, cz = r + l.iz;
      heap.push(cost + 1.0005 * (l.cluster === goalCluster ? CELL * octile(cx, cz, gx, gz) : h(l, (cx + 0.5) * CELL, (cz + 0.5) * CELL)), n);
    };
    /** lompat lurus sampai titik henti, tujuan, atau sel yang punya tetangga paksa; -1 bila buntu */
    const straight = (n: number, st: number, sd: number): number => {
      for (let p = n + st; ; p += st) {
        const c = F[p];
        if (c !== 1) return c === 0 ? -1 : p;
        if ((F[p - sd] && !F[p - sd - st]) || (F[p + sd] && !F[p + sd - st])) return p;
      }
    };
    const diagonal = (n: number, sx: number, sz: number, w: number): number => {
      for (let p = n; ;) {
        if (!F[p + sx] || !F[p + sz]) return -1;
        p += sx + sz;
        if (F[p] !== 1) return F[p] === 0 ? -1 : p;
        if (straight(p, sx, w) >= 0 || straight(p, sz, 1) >= 0) return p;
      }
    };
    let found = false;
    F[goal] = 2;
    visit(s.layer, start, 0, -1);
    while (heap.size) {
      const n = heap.pop();
      if (closed[n] === q) continue;
      closed[n] = q;
      if (n === goal) { found = true; break; }
      const l = layerOf(n), w = l.w, cost = g[n], prev = came[n];
      let dx = 0, dz = 0;                              // arah datang; 0,0 = sebarkan ke semua arah
      if (prev >= l.base && prev < l.base + w * l.h && F[n] === 1) {
        const i = n - l.base, p = prev - l.base, r = (i / w) | 0, pr = (p / w) | 0;
        dx = Math.sign(i - r * w - (p - pr * w)); dz = Math.sign(r - pr);
      }
      const go = (sx: number, sz: number) => {
        const m = sx && sz ? diagonal(n, sx, sz * w, w) : sx ? straight(n, sx, w) : straight(n, sz * w, 1);
        if (m < 0) return;
        const steps = sz ? Math.abs((((m - l.base) / w) | 0) - (((n - l.base) / w) | 0)) : Math.abs(m - n);
        visit(l, m, cost + steps * (sx && sz ? DIAG : CELL), n);
      };
      if (!dx && !dz) for (let k = 0; k < 8; k++) go(DX[k], DZ[k]);
      else if (dx && dz) { go(dx, 0); go(0, dz); go(dx, dz); }
      else if (dx) { go(dx, 0); go(dx, 1); go(dx, -1); go(0, 1); go(0, -1); }
      else { go(0, dz); go(1, dz); go(-1, dz); go(1, 0); go(-1, 0); }
      const js = jumps.get(n);
      if (js) for (const e of js) visit(layerOf(e.to), e.to, cost + e.cost, n);
    }
    F[goal] = was;
    if (!found) return null;
    // isi kembali sel di antara titik lompatan
    const out: number[] = [goal];
    for (let n = goal; came[n] !== -1;) {
      const p = came[n], l = layerOf(p);
      if (l === layerOf(n) && !jumps.get(p)?.some((e) => e.to === n)) {
        const i = n - l.base, j = p - l.base, st = Math.sign(((j / l.w) | 0) - ((i / l.w) | 0)) * l.w + Math.sign((j % l.w) - (i % l.w));
        for (let k = n + st; k !== p; k += st) out.push(k);
      }
      out.push(n = p);
    }
    return out.reverse();
  }
  function layerOf(n: number): Layer {
    let k = layers.length - 1;
    while (layers[k].base > n) k--;
    return layers[k];
  }

  /** garis pandang pada satu lapisan: semua sel yang disentuh segmen harus bebas dan setinggi */
  function sees(l: Layer, ax: number, az: number, bx: number, bz: number): boolean {
    let cx = Math.floor(ax / CELL), cz = Math.floor(az / CELL);
    const ex = Math.floor(bx / CELL), ez = Math.floor(bz / CELL), dx = bx - ax, dz = bz - az, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const y0 = l.y[cellAt(l, cx, cz)];
    const good = (x: number, z: number) => { const i = cellAt(l, x, z); return i >= 0 && l.free[i] === 1 && Math.abs(l.y[i] - y0) < 0.06; };
    const tdx = dx ? CELL / Math.abs(dx) : Infinity, tdz = dz ? CELL / Math.abs(dz) : Infinity;
    let tx = dx ? ((cx + (dx > 0 ? 1 : 0)) * CELL - ax) / dx : Infinity, tz = dz ? ((cz + (dz > 0 ? 1 : 0)) * CELL - az) / dz : Infinity;
    if (!good(cx, cz)) return false;
    for (let guard = Math.abs(ex - cx) + Math.abs(ez - cz) + 2; guard > 0 && (cx !== ex || cz !== ez); guard--) {
      if (Math.abs(tx - tz) < 1e-6) {
        if (!good(cx + sx, cz) || !good(cx, cz + sz)) return false;
        cx += sx; cz += sz; tx += tdx; tz += tdz;
      } else if (tx < tz) { cx += sx; tx += tdx; } else { cz += sz; tz += tdz; }
      if (!good(cx, cz)) return false;
    }
    return good(ex, ez);
  }

  interface Node2 { x: number; y: number; z: number; l: Layer }
  /** string pulling pada satu ruas selapis */
  function pull(p: Node2[]): Node2[] {
    if (p.length < 3) return p;
    const vis = (i: Node2, j: Node2) => Math.abs(i.y - j.y) < 0.06 && sees(i.l, i.x, i.z, j.x, j.z);
    const out = [p[0]];
    for (let i = 0; i < p.length - 1;) {
      let best = i + 1;
      for (let j = i + 2, miss = 0; j < p.length && miss < 10; j++) if (vis(p[i], p[j])) { best = j; miss = 0; } else miss++;
      out.push(p[i = best]);
    }
    // potong ulang sudut yang tersisa
    for (let i = 0; i + 2 < out.length;) {
      let j = out.length - 1;
      while (j > i + 1 && !vis(out[i], out[j])) j--;
      if (j > i + 1) out.splice(i + 1, j - i - 1);
      i++;
    }
    return out;
  }

  function findRoute(from: Goal, to: Goal): Route | null {
    const e = endpoints(from, to);
    if (!e) return null;
    const { s, t } = e, direct = s.layer === t.layer && sees(s.layer, s.x, s.z, t.x, t.z);
    const nodes = direct ? [s.layer.base + s.cell, t.layer.base + t.cell] : search(s, t);
    if (!nodes) return null;
    const points: Vec3[] = [], levels: (Id | null)[] = [];
    const put = (x: number, y: number, z: number, level: Id | null) => {
      const q = points[points.length - 1];
      if (q && Math.abs(q[0] - x) + Math.abs(q[2] - z) + Math.abs(q[1] - y) < 1e-4) return;
      points.push([x, y, z]); levels.push(level);
    };
    if (s.shifted) put(from.pos[0], from.pos[1], from.pos[2], s.layer.level);
    let seg: Node2[] = [{ x: s.x, y: s.y, z: s.z, l: s.layer }];
    const flush = () => { for (const p of pull(seg)) put(p.x, p.y, p.z, p.l.level); seg = []; };
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1], n = nodes[i], l = layerOf(n), c = n - l.base;
      const link = links.find((k) => (k.a.node === prev && k.b.node === n) || (k.b.node === prev && k.a.node === n));
      if (link) {
        const fwd = link.a.node === prev, pts = fwd ? link.pts : [...link.pts].reverse(), lv = fwd ? link.levels : [...link.levels].reverse();
        // sel ujung tangga bisa juga sel awal; mulai dari titik tangga yang tepat
        if (seg.length > 1) { const q = fwd ? link.a.spot : link.b.spot; seg[seg.length - 1] = { x: q.x, y: q.y, z: q.z, l: q.layer }; }
        flush();
        pts.forEach((p, k) => put(p[0], p[1], p[2], lv[k]));
        const q = fwd ? link.b.spot : link.a.spot;
        seg = [{ x: q.x, y: q.y, z: q.z, l: q.layer }];
        continue;
      }
      if (seg.length && seg[seg.length - 1].l !== l) flush();
      seg.push({ x: ((c % l.w) + l.ix + 0.5) * CELL, y: l.y[c], z: (((c / l.w) | 0) + l.iz + 0.5) * CELL, l });
    }
    const last: Node2 = { x: t.x, y: t.y, z: t.z, l: t.layer };
    if (nodes.length > 1 && seg.length > 1) seg[seg.length - 1] = last; else seg.push(last);
    flush();
    let length = 0;
    for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
    return { points, levels, length };
  }

  /* ---- tabrakan kamera ---- */

  /** permukaan tertinggi yang dapat diinjak dari ketinggian y */
  function ground(x: number, z: number, y: number): { y: number; stair: Id | null } | null {
    let best = -Infinity, stair: Id | null = null;
    for (const l of layers) {
      const i = cellOf(l, x, z), v = i < 0 ? NaN : l.y[i];
      if (v <= y + STEP && v > best) best = v;
    }
    for (const s of stairs) {
      const f = s.layout;
      for (const t of f.treads) {
        const v = s.base + t.y;
        if (v <= y + STEP && v > best && pointInPolygon([x, z], t.poly)) { best = v; stair = s.s.id; }
      }
    }
    return best > -Infinity ? { y: best, stair } : null;
  }

  /** lantai bebas terdekat di bawah titik ini: pejalan tidak boleh mulai melayang atau di dalam benda */
  function place(x: number, y: number, z: number): Vec3 {
    let best: Vec3 = [x, y, z], score = Infinity;
    for (const l of layers) {
      if (l.lo > y + STEP) continue;
      const s = near(l, x, z, y, 3, null, false);
      if (!s || s.y > y + STEP) continue;
      const d = Math.hypot(s.x - x, s.z - z) + (y - s.y);
      if (d < score) { score = d; best = [s.x, s.y, s.z]; }
    }
    return best;
  }

  function collide(from: Vec3, to: Vec3): Vec3 {
    ensure();
    let [x, y, z] = from;
    const len = Math.hypot(to[0] - x, to[2] - z);
    if (len === 0) return place(x, y, z);
    const n = Math.max(1, Math.min(200, Math.ceil(len / 0.08)));
    const sx = (to[0] - x) / n, sz = (to[2] - z) / n;
    let on = ground(x, z, y)?.stair ?? null;
    const blocks = (o: Obstacle) => y > o.a && y < o.b - (o.kind === 'stair' ? STEP : 0) && !(on && (o.kind === 'slab' || o.stair === on));
    const depthAt = (px: number, pz: number): number => {
      let worst = 0;
      for (const o of obstacles) {
        if (!blocks(o) || px < o.x0 - o.margin || px > o.x1 + o.margin || pz < o.z0 - o.margin || pz > o.z1 + o.margin) continue;
        worst = Math.max(worst, o.margin - Math.sqrt(dist2(o.edges, px, pz)));
      }
      return worst;
    };
    const attempt = (dx: number, dz: number): boolean => {
      let px = x + dx, pz = z + dz;
      const before = depthAt(x, z);
      for (let it = 0; it < 5; it++) {
        let moved = false;
        for (const o of obstacles) {
          if (px < o.x0 - o.margin || px > o.x1 + o.margin || pz < o.z0 - o.margin || pz > o.z1 + o.margin || !blocks(o)) continue;
          const e = o.edges;
          let bd = Infinity, bx = 0, bz = 0;
          for (let i = 0; i < e.length; i += 5) {
            const c = closestOnSegment([px, pz], [e[i], e[i + 1]], [e[i] + e[i + 2], e[i + 1] + e[i + 3]]);
            if (c.dist < bd) { bd = c.dist; bx = c.point[0]; bz = c.point[1]; }
          }
          if (dist2(e, px, pz) === 0 || bd < 1e-6 || bd >= o.margin - 1e-4) continue;
          const k = (o.margin - bd) / bd;
          px += (px - bx) * k; pz += (pz - bz) * k; moved = true;
        }
        if (!moved) break;
      }
      if (depthAt(px, pz) > Math.max(0.03, before - 1e-4)) return false;
      const f = ground(px, pz, y);
      if (!f || f.y < y - 0.5) return false;
      x = px; z = pz; y = f.y; on = f.stair;
      return true;
    };
    for (let i = 0; i < n; i++) if (!attempt(sx, sz) && !attempt(sx, 0) && !attempt(0, sz)) break;
    return [x, y, z];
  }

  return {
    get revision() { return revision; },
    findRoute,
    findPath: (from, to) => findRoute(from, to)?.points ?? null,
    reachable: (from, to) => endpoints(from, to) !== null,
    doorsOn({ points }) {
      ensure();
      const out: DoorHit[] = [];
      let run = 0;
      for (let i = 1; i < points.length; i++) {
        const p = points[i - 1], q = points[i], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        for (const d of doors) {
          if (!d.asset || Math.min(p[1], q[1]) > d.y + 0.6 || Math.max(p[1], q[1]) < d.y - 0.6) continue;
          const hit = segmentHit([p[0], p[2]], [q[0], q[2]], d.a, d.b);
          if (hit && !out.some((k) => k.id === d.id && Math.abs(k.s - run - hit.t * l) < 0.05)) out.push({ id: d.id, s: run + hit.t * l });
        }
        run += l;
      }
      return out.sort((a, b) => a.s - b.s);
    },
    isFree(level, x, z) {
      ensure();
      const l = byLevel.get(level), i = l ? cellOf(l, x, z) : -1;
      return i >= 0 && l!.free[i] === 1;
    },
    floorY(level, x, z) {
      ensure();
      const l = byLevel.get(level), i = l ? cellOf(l, x, z) : -1, y = i >= 0 ? l!.y[i] : NaN;
      return Number.isNaN(y) ? null : y;
    },
    collide,
    builds: (level) => buildCount.get(level) ?? 0,
    dispose: off,
  };
}
