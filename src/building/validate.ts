/**
 * Validasi penempatan dan validasi seluruh rumah.
 * canPlaceItem/canPlaceOpening dipanggil tiap gerakan mouse: data turunan per entitas disimpan di WeakMap
 * (entitas store immutable), lalu disaring dengan kotak pembatas sebelum uji poligon.
 */
import type { AssetMeta, HouseDoc, Id, Issue, Item, Level, Opening, Slab, Stair, Vec2, Vec3, Wall } from '../contracts';
import {
  add, closestOnSegment, closestOnWall, convexOverlap, cross, dist, dot, interactionWorld, itemColliders, itemFootprint, leftOf,
  lerp2, mul, norm, openingTransform, pathLength, pointInPolygon, rectPoly, rotY, segmentHit, stairLayout, sub, wallPath, type StairLayout,
} from './geometry';
import { boundsOf, detectRooms, insidePoint, isFloor, slabCovers, type Lib, type RoomDetail } from './rooms';
import { simulateUtilities } from './utilities';

type Box = [number, number, number, number];
type Ignore = Iterable<Id>;
interface Volume { poly: Vec2[]; y0: number; y1: number; box: Box }

const PASS = 0.55;          // lebar lewat minimum
const BODY = 1.7;           // tinggi bebas badan
const HEADROOM = 2.0;
const TOUCH = 0.02;         // penetrasi yang dianggap sekadar menempel

const hit = (a: Box, b: Box): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const ref = (kind: Issue['refs'][number]['kind'], id: Id) => ({ kind, id });
const idSet = (ids?: Ignore): ReadonlySet<Id> => (ids instanceof Set ? ids : new Set(ids ?? []));
const elevation = (doc: HouseDoc, level: Id): number => doc.levels[level]?.elevation ?? 0;
const isDoor = (o: Opening): boolean => o.sill <= 0.15 && o.height >= 1.6;

/* ------------------------------------------------------- turunan ber-cache */

interface WallGeo { path: Vec2[]; length: number; quads: Vec2[][]; box: Box }
const wallCache = new WeakMap<Wall, WallGeo>();
function wallGeo(w: Wall): WallGeo {
  let g = wallCache.get(w);
  if (!g) {
    const path = wallPath(w), h = w.thickness / 2, quads: Vec2[][] = [];
    for (let i = 1; i < path.length; i++) quads.push(strip(path[i - 1], path[i], h));
    wallCache.set(w, (g = { path, length: pathLength(path), quads, box: boundsOf(quads.flat()) }));
  }
  return g;
}
function strip(a: Vec2, b: Vec2, h: number): Vec2[] {
  const n = mul(leftOf(norm(sub(b, a))), h);
  return [add(a, n), add(b, n), sub(b, n), sub(a, n)];
}

interface ItemGeo { meta: AssetMeta; y: number; vols: Volume[]; box: Box }
const itemCache = new WeakMap<Item, ItemGeo>();
function buildItem(it: Item, meta: AssetMeta, y: number): ItemGeo {
  const vols = itemColliders(it, meta, y).filter((v) => v.y1 - v.y0 > 0.06).map((v) => ({ ...v, box: boundsOf(v.poly) }));   // tipis = karpet
  return { meta, y, vols, box: boundsOf(vols.length ? vols.flatMap((v) => v.poly) : itemFootprint(it, meta)) };
}
function itemGeo(doc: HouseDoc, lib: Pick<Lib, 'asset'>, it: Item): ItemGeo | null {
  const y = elevation(doc, it.level), meta = lib.asset(it.asset);
  if (!meta) return null;
  let g = itemCache.get(it);
  if (!g || g.y !== y || g.meta !== meta) itemCache.set(it, (g = buildItem(it, meta, y)));
  return g;
}

interface DoorGeo { wall: Wall; meta: AssetMeta | undefined; y0: number; pos: Vec2; dir: Vec2; half: number; lanes: Vec2[][]; swings: Vec2[][]; box: Box }
const doorCache = new WeakMap<Opening, DoorGeo>();
/**
 * Lintasan pintu dari engsel asli (pivot, box) di manifest. Tanpa data itu: engsel di -X lokal (+X bila mirror),
 * daun membuka ke -Z lokal, dan pintu >= 1,2 m dianggap berdaun ganda.
 */
function doorGeo(doc: HouseDoc, o: Opening, lib: Pick<Lib, 'asset'>): DoorGeo | null {
  const wall = doc.walls[o.wall];
  if (!wall || !isDoor(o)) return null;
  const meta = o.asset ? lib.asset(o.asset) : undefined, y0 = elevation(doc, wall.level) + wall.base + o.sill;
  let g = doorCache.get(o);
  if (g && g.wall === wall && g.meta === meta && g.y0 === y0) return g;
  const { pos, rot, dir } = openingTransform(wall, o), half = o.width / 2, t = wall.thickness / 2;
  const world = (p: Vec2): Vec2 => add(pos, rotY(p, rot));
  const lanes = [rectPoly(-half, t, half, t + PASS), rectPoly(-half, -t - PASS, half, -t)].map((r) => r.map(world));
  // Sapuan daun dari titik engsel (hx, hz): panjang bertanda r ke arah X, sudut akhir `max` (radian, seperti rotation.y)
  const sweep = (hx: number, hz: number, r: number, max: number): Vec2[] =>
    [[hx, hz] as Vec2, ...[0, 0.25, 0.5, 0.75, 1].map((k) => add([hx, hz], rotY([r, 0], max * k)))].map(world);
  const parts = meta?.movingParts ?? [], flip = o.mirror ? -1 : 1, sx = meta?.opening ? o.width / meta.opening.width : 1;
  const known = parts.filter((m) => m.type === 'hinge' && Math.abs(m.axis[1]) > 0.7 && m.pivot && m.box);
  let swings: Vec2[][];
  if (known.length) {
    swings = known.map(({ pivot, box, range, axis }) => {
      const [px, , pz] = pivot!, l = box!.min[0] - px, r = box!.max[0] - px, reach = Math.abs(l) > Math.abs(r) ? l : r;
      const end = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, range[1] * Math.sign(axis[1])));
      return sweep(px * sx * flip, pz, reach * sx * flip, end * flip);
    });
  } else {
    const hinges = parts.filter((m) => m.type === 'hinge').length;
    const leaves = !meta || (parts.length && !hinges) ? 0 : hinges ? Math.min(2, hinges) : o.width >= 1.2 ? 2 : 1;
    const R = Math.PI / 2;
    swings = leaves === 2 ? [sweep(-half, 0, half * 0.95, R), sweep(half, 0, -half * 0.95, -R)]
      : leaves === 1 ? [sweep(-half * flip, 0, o.width * 0.95 * flip, R * flip)] : [];
  }
  g = { wall, meta, y0, pos, dir, half, lanes, swings, box: boundsOf([...lanes, ...swings].flat()) };
  doorCache.set(o, g);
  return g;
}

interface StairGeo { from: Level; to: Level; layout: StairLayout; blocks: Volume[]; ends: Volume[]; box: Box }
const stairCache = new WeakMap<Stair, StairGeo>();
function stairGeo(doc: HouseDoc, s: Stair): StairGeo | null {
  const from = doc.levels[s.level], to = doc.levels[s.to];
  if (!from || !to || Math.abs(to.elevation - from.elevation) < 0.1) return null;
  let g = stairCache.get(s);
  if (g && g.from === from && g.to === to) return g;
  const layout = stairLayout(s, from, to), e = from.elevation;
  const vol = (poly: Vec2[], y0: number, y1: number): Volume => ({ poly, y0, y1, box: boundsOf(poly) });
  // Kolong tangga boleh dipakai; badan anak tangga dan ruang orang lewat di atasnya tidak
  const blocks = layout.treads.map((t) => vol(t.poly, e + t.y - 0.2, e + t.y + 1.8));
  const end = (p: { pos: Vec2; dir: Vec2 }, y: number) => {
    const u = mul(p.dir, 0.25), v = mul(leftOf(p.dir), s.width / 2 - 0.08);
    return vol([add(add(p.pos, u), v), add(sub(p.pos, u), v), sub(sub(p.pos, u), v), sub(add(p.pos, u), v)], y + 0.06, y + 1.8);
  };
  const ends = [end(layout.bottom, e), end(layout.top, to.elevation)];
  g = { from, to, layout, blocks, ends, box: boundsOf([...blocks, ...ends].flatMap((b) => b.poly)) };
  stairCache.set(s, g);
  return g;
}

/* ------------------------------------------------------------------- item */

const SEAT = /kursi|bangku|stool|puf/, TABLE = /meja|island|bar$/, FENCE = /pagar|gerbang/, COVERS_WINDOW = /tirai|gorden|kanopi|awning|teralis/;
/** Penetrasi yang masih wajar antar dua benda, mis. kursi didorong ke bawah meja */
function slack(a: AssetMeta, b: AssetMeta): number {
  const pair = (p: RegExp, q: RegExp) => (p.test(a.category) && q.test(b.category)) || (p.test(b.category) && q.test(a.category));
  return pair(SEAT, TABLE) ? 0.3 : pair(FENCE, FENCE) ? 0.3 : TOUCH;
}
const volumesHit = (a: Volume, b: Volume, gap: number): boolean =>
  a.y0 < b.y1 - TOUCH && b.y0 < a.y1 - TOUCH && hit(a.box, b.box) && convexOverlap(a.poly, b.poly, gap);

const interval = (poly: Vec2[], o: Vec2, d: Vec2): [number, number] => {
  let a = Infinity, b = -Infinity;
  for (const p of poly) { const k = dot(sub(p, o), d); if (k < a) a = k; if (k > b) b = k; }
  return [a, b];
};

export function canPlaceItem(doc: HouseDoc, lib: Pick<Lib, 'asset'>, item: Item, ignoreIds?: Ignore): Issue[] {
  const meta = lib.asset(item.asset), out: Issue[] = [];
  if (!meta || meta.placement === 'opening') return out;
  const skip = idSet(ignoreIds), y = elevation(doc, item.level), geo = itemGeo(doc, lib, item)!, { vols, box } = geo, name = meta.name;
  const spot: Vec3 = [item.pos[0], y + item.pos[1], item.pos[2]];
  const say = (code: string, message: string, ...more: Issue['refs']) => { out.push({ code, severity: 'error', message, refs: [ref('items', item.id), ...more], at: spot }); };

  const e = 0.03, { width, depth } = doc.lot;
  if (box[0] < -e || box[1] < -e || box[2] > width + e || box[3] > depth + e) say('item-out-of-lot', `${name} melewati batas lahan. Geser sedikit ke dalam.`);

  const openings = Object.values(doc.openings);
  const inOpening = (w: Wall, v: Volume): boolean => openings.some((o) => {
    if (o.wall !== w.id || skip.has(o.id)) return false;
    const t = openingTransform(w, o), [a, b] = interval(v.poly, t.pos, t.dir), y0 = elevation(doc, w.level) + w.base + o.sill;
    return a > -o.width / 2 - TOUCH && b < o.width / 2 + TOUCH && v.y0 > y0 - TOUCH && v.y1 < y0 + o.height + TOUCH;
  });
  // Karpet dan benda tanpa collider tetap tidak boleh menembus dinding
  const flat = meta.placement === 'floor' && !vols.length && !!meta.bbox;
  const body: Volume[] = flat ? [{ poly: itemFootprint(item, meta), y0: spot[1], y1: spot[1] + 0.05, box: boundsOf(itemFootprint(item, meta)) }] : vols;
  for (const w of Object.values(doc.walls)) {
    if (w.id === item.wall || skip.has(w.id)) continue;
    const g = wallGeo(w);
    if (!hit(g.box, box)) continue;
    const y0 = elevation(doc, w.level) + w.base, y1 = y0 + w.height;
    if (body.some((v) => v.y0 < y1 - TOUCH && v.y1 > y0 + TOUCH && hit(v.box, g.box) && g.quads.some((q) => convexOverlap(q, v.poly, TOUCH)) && !inOpening(w, v))) {
      say('item-in-wall', `${name} menembus ${w.kind === 'fence' ? 'pagar' : 'dinding'}. Beri sedikit jarak.`, ref('walls', w.id));
      break;
    }
  }
  for (const c of Object.values(doc.columns)) {
    const x = c.size[0] / 2, z = c.size[1] / 2, y0 = elevation(doc, c.level), poly = rectPoly(c.pos[0] - x, c.pos[1] - z, c.pos[0] + x, c.pos[1] + z);
    const col: Volume = { poly, y0, y1: y0 + c.height, box: [c.pos[0] - x, c.pos[1] - z, c.pos[0] + x, c.pos[1] + z] };
    if (!skip.has(c.id) && hit(col.box, box) && vols.some((v) => volumesHit(v, col, TOUCH))) say('item-in-column', `${name} menabrak kolom.`, ref('columns', c.id));
  }

  // Benda lain
  for (const o of Object.values(doc.items)) {
    if (o.id === item.id || skip.has(o.id) || o.id === item.parent || o.parent === item.id) continue;
    const g = itemGeo(doc, lib, o);
    if (!g || !g.vols.length || !hit(g.box, box)) continue;
    const gap = slack(meta, g.meta);
    if (vols.some((v) => g.vols.some((u) => volumesHit(v, u, gap)))) say('item-overlap', `${name} bertabrakan dengan ${g.meta.name}.`, ref('items', o.id));
  }

  // Pintu: area ayun dan lajur lewat
  if (!FENCE.test(meta.category)) for (const o of openings) {
    if (skip.has(o.id)) continue;
    const d = doorGeo(doc, o, lib);
    if (!d || !hit(d.box, box)) continue;
    const tall = vols.filter((v) => v.y0 < d.y0 + Math.min(o.height, 1.9) && v.y1 > d.y0 + 0.06);
    const swing = tall.some((v) => d.swings.some((s) => convexOverlap(s, v.poly, TOUCH)));
    const lane = !swing && tall.some((v) => d.lanes.some((l) => {
      if (!convexOverlap(l, v.poly, TOUCH)) return false;
      const [a, b] = interval(v.poly, d.pos, d.dir);
      return Math.max(a + d.half, d.half - b) < Math.min(PASS, 2 * d.half - 0.1);
    }));
    if (swing) say('door-blocked', `Daun pintu akan membentur ${name}. Geser benda atau balik arah bukanya.`, ref('openings', o.id));
    else if (lane) say('door-blocked', `${name} menghalangi jalan lewat pintu.`, ref('openings', o.id));
  }

  // Tangga dan lantai
  for (const s of Object.values(doc.stairs)) {
    const g = skip.has(s.id) ? null : stairGeo(doc, s);
    if (!g || !hit(g.box, box)) continue;
    if (vols.some((v) => g.blocks.some((b) => volumesHit(v, b, TOUCH)))) say('item-on-stair', `${name} menempati tangga.`, ref('stairs', s.id));
    else if (vols.some((v) => g.ends.some((b) => volumesHit(v, b, 0.05)))) say('stair-blocked', `${name} menutup ujung tangga. Sisakan tempat untuk melangkah.`, ref('stairs', s.id));
  }
  const slabs = Object.values(doc.slabs).filter((s) => !skip.has(s.id));
  if (meta.placement === 'floor' || meta.placement === 'ground') {
    const own = slabs.filter((s) => s.level === item.level && (isFloor(s) || s.kind === 'path')), upper = Math.abs(y) > 1.2, k = 0.8;
    const foot = itemFootprint(item, meta), mid = lerp2(foot[0], foot[2], 0.5), pts = [mid, ...foot.map((p) => lerp2(mid, p, k))];
    const open = pts.some((p) => !own.some((s) => slabCovers(s, p)) && (upper || own.some((s) => s.holes.some((h) => pointInPolygon(p, h)))));
    if (open) say('item-over-void', `Tidak ada lantai di bawah ${name}.`);
  }
  if (meta.placement !== 'ceiling') for (const s of slabs) {
    const top = elevation(doc, s.level) + s.offset;
    if (!isFloor(s) || top - s.thickness < spot[1] + 0.5) continue;
    if (vols.some((v) => v.y1 > top - s.thickness + TOUCH && v.y0 < top - TOUCH && [insidePoint(v.poly), ...v.poly].some((p) => slabCovers(s, p)))) {
      say('item-too-tall', `${name} terlalu tinggi untuk ruang ini.`, ref('slabs', s.id));
      break;
    }
  }

  if (meta.placement === 'wall') {
    const w = item.wall ? doc.walls[item.wall] : undefined;
    if (!w) { if (!item.wall || !skip.has(item.wall)) say('item-needs-wall', `${name} perlu ditempel di dinding.`); }
    else {
      const s = closestOnWall(w, [item.pos[0], item.pos[2]]).s, h = meta.dims[0] / 2, base = elevation(doc, w.level) + w.base;
      const y0 = spot[1] + meta.bbox.min[1], y1 = spot[1] + meta.bbox.max[1];
      if (s - h < -0.05 || s + h > wallGeo(w).length + 0.05 || y0 < base - 0.05 || y1 > base + w.height + 0.05) say('item-off-wall', `${name} tidak muat di bidang dinding ini.`, ref('walls', w.id));
      if (!COVERS_WINDOW.test(meta.category)) for (const o of openings) {
        if (o.wall !== w.id || skip.has(o.id)) continue;
        if (s - h < o.at + o.width / 2 - TOUCH && s + h > o.at - o.width / 2 + TOUCH && y0 < base + o.sill + o.height - TOUCH && y1 > base + o.sill + TOUCH) {
          say('opening-covered', `${name} menutupi ${isDoor(o) ? 'pintu' : 'jendela'}.`, ref('openings', o.id));
          break;
        }
      }
    }
  } else if (meta.placement === 'surface') {
    const p = item.parent ? doc.items[item.parent] : undefined, pm = p && lib.asset(p.asset);
    if (!item.parent) say('item-needs-surface', `Letakkan ${name} di atas meja, rak, atau kabinet.`);
    else if (p && pm && !skip.has(p.id)) {
      const local = itemFootprint(item, meta).map((q) => rotY(sub(q, [p.pos[0], p.pos[2]]), -p.rot)), m = 0.06;
      const fits = (pm.surfaces ?? []).some(([x0, z0, x1, z1, h]) =>
        Math.abs(item.pos[1] - p.pos[1] - h) < 0.05 && local.every((q) => q[0] > x0 - m && q[0] < x1 + m && q[1] > z0 - m && q[1] < z1 + m));
      if (!fits) say('item-off-surface', `${name} belum pas di atas ${pm.name}.`, ref('items', p.id));
    }
  }
  return out;
}

/* ----------------------------------------------------------------- bukaan */

export function canPlaceOpening(doc: HouseDoc, o: Opening, ignoreIds?: Ignore): Issue[] {
  const out: Issue[] = [], w = doc.walls[o.wall], skip = idSet(ignoreIds), word = isDoor(o) ? 'Pintu' : 'Bukaan';
  const say = (code: string, message: string, ...more: Issue['refs']) => {
    const p = w && closestOnWall(w, openingTransform(w, o).pos).pos;
    out.push({ code, severity: 'error', message, refs: [ref('openings', o.id), ...more], ...(p ? { at: [p[0], elevation(doc, w.level) + w.base + o.sill, p[1]] as Vec3 } : {}) });
  };
  if (!w) { say('opening-no-wall', `${word} perlu dipasang di dinding.`); return out; }
  const g = wallGeo(w), a = o.at - o.width / 2, b = o.at + o.width / 2, e = 0.005;
  if (a < -e || b > g.length + e) say('opening-too-wide', `${word} tidak muat di panjang dinding ini.`, ref('walls', w.id));
  if (o.sill < -e || o.sill + o.height > w.height + e) say('opening-too-tall', `${word} tidak muat di tinggi dinding ini.`, ref('walls', w.id));
  for (const k of Object.values(doc.openings)) {
    if (k.id === o.id || k.wall !== o.wall || skip.has(k.id)) continue;
    if (a < k.at + k.width / 2 - e && b > k.at - k.width / 2 + e && o.sill < k.sill + k.height - e && o.sill + o.height > k.sill + e) {
      say('opening-overlap', `${word} menumpuk bukaan lain.`, ref('openings', k.id));
      break;
    }
  }
  // Dinding lain yang bertemu atau menyilang di tengah bukaan
  const y0 = elevation(doc, w.level) + w.base + o.sill, y1 = y0 + o.height;
  for (const k of Object.values(doc.walls)) {
    if (k.id === w.id || skip.has(k.id)) continue;
    const h = wallGeo(k), kb = elevation(doc, k.level) + k.base;
    if (kb >= y1 - TOUCH || kb + k.height <= y0 + TOUCH || !hit(g.box, h.box)) continue;
    const at: { s: number; dir: Vec2; own: Vec2 }[] = [], n = h.path.length;
    for (const [p, q] of [[h.path[0], h.path[1]], [h.path[n - 1], h.path[n - 2]]]) {
      const c = closestOnWall(w, p);
      if (c.dist <= (w.thickness + k.thickness) / 2 + TOUCH) at.push({ s: c.s, dir: norm(sub(q, p)), own: c.dir });
    }
    let run = 0;
    for (let i = 1; i < g.path.length; i++) {
      const l = dist(g.path[i - 1], g.path[i]);
      for (let j = 1; j < n; j++) {
        const x = segmentHit(g.path[i - 1], g.path[i], h.path[j - 1], h.path[j]);
        if (x) at.push({ s: run + x.t * l, dir: norm(sub(h.path[j], h.path[j - 1])), own: norm(sub(g.path[i], g.path[i - 1])) });
      }
      run += l;
    }
    if (at.some((c) => { const s = Math.abs(cross(c.dir, c.own)), t = k.thickness / 2 / Math.max(s, 0.3) - 0.03; return s > 0.2 && c.s + t > a && c.s - t < b; })) {
      say('opening-hits-wall', `${word} terhalang dinding lain yang bertemu di sini. Geser sedikit.`, ref('walls', k.id));
      break;
    }
  }
  return out;
}

/* --------------------------------------------------------- peta jalan kaki */

const CELL = 0.1, RADIUS = 0.22, STEP = 0.35, CURB = 0.12, STREET_CELLS = 10;

interface Layer { level: Level; ground: boolean; y: Float32Array; free: Uint8Array; seen: Uint8Array }

/** Flood fill dari jalan (z = depth) lewat pintu, teras, dan tangga. Pintu dan gerbang dianggap dapat dibuka. */
class WalkMap {
  readonly nx: number; readonly nz: number;
  readonly layers = new Map<Id, Layer>();

  constructor(doc: HouseDoc, lib: Pick<Lib, 'asset'>) {
    this.nx = Math.max(1, Math.round(doc.lot.width / CELL));
    this.nz = Math.max(1, Math.round(doc.lot.depth / CELL)) + STREET_CELLS;
    const levels = Object.values(doc.levels), base = levels.filter((l) => Math.abs(l.elevation) <= 1).sort((a, b) => Math.abs(a.elevation) - Math.abs(b.elevation))[0];
    const n = this.nx * this.nz;
    for (const level of levels) {
      const ground = level === base, y = new Float32Array(n).fill(ground ? 0 : NaN), solid = new Uint8Array(n);
      const slabs = Object.values(doc.slabs).filter((s) => s.level === level.id && s.kind !== 'ceiling');
      const paint = (s: Slab, fn: (c: number) => void) => this.cells(boundsOf(s.polygon), 0, (c, p) => { if (slabCovers(s, p)) fn(c); });
      for (const s of slabs) for (const h of s.holes) this.cells(boundsOf(h), 0, (c, p) => { if (pointInPolygon(p, h)) y[c] = NaN; });
      for (const s of slabs) if (s.kind !== 'pool' && s.kind !== 'water') paint(s, (c) => { const v = level.elevation + s.offset; if (!(y[c] > v)) y[c] = v; });
      for (const s of slabs) if (s.kind === 'pool' || s.kind === 'water') paint(s, (c) => { solid[c] = 1; });
      this.layers.set(level.id, { level, ground, y, free: solid, seen: new Uint8Array(n) });
    }
    const block = (poly: Vec2[], y0: number, y1: number) => {
      const box = boundsOf(poly);
      for (const l of this.layers.values()) {
        if (y1 < l.level.elevation - 1 || y0 > l.level.elevation + 3) continue;
        this.cells(box, RADIUS, (c, p) => { if (!l.free[c] && y1 > l.y[c] + CURB && y0 < l.y[c] + BODY && polyDist(p, poly) < RADIUS) l.free[c] = 1; });
      }
    };
    const openings = Object.values(doc.openings);
    for (const w of Object.values(doc.walls)) {
      const y0 = elevation(doc, w.level) + w.base, g = wallGeo(w);
      const gaps = openings.filter((o) => o.wall === w.id && isDoor(o)).map((o) => [o.at - o.width / 2, o.at + o.width / 2]).sort((a, b) => a[0] - b[0]);
      let run = 0;
      for (let i = 1; i < g.path.length; i++) {
        const a = g.path[i - 1], b = g.path[i], l = dist(a, b);
        let from = 0;
        const piece = (to: number) => { if (to - from > 1e-3) block(strip(lerp2(a, b, from / l), lerp2(a, b, to / l), w.thickness / 2), y0, y0 + w.height); };
        for (const [s, e] of gaps) if (s < run + l && e > run) { piece(Math.max(0, s - run)); from = Math.max(from, Math.min(l, e - run)); }
        piece(l);
        run += l;
      }
    }
    for (const it of Object.values(doc.items)) {
      const g = itemGeo(doc, lib, it);
      if (g && !/gerbang/.test(g.meta.category)) for (const v of g.vols) block(v.poly, v.y0, v.y1);
    }
    for (const c of Object.values(doc.columns)) {
      const y = elevation(doc, c.level);
      block(rectPoly(c.pos[0] - c.size[0] / 2, c.pos[1] - c.size[1] / 2, c.pos[0] + c.size[0] / 2, c.pos[1] + c.size[1] / 2), y, y + c.height);
    }
    for (const r of Object.values(doc.railings)) for (let i = 1; i < r.path.length; i++) block(strip(r.path[i - 1], r.path[i], 0.03), elevation(doc, r.level), elevation(doc, r.level) + r.height);
    const stairs = Object.values(doc.stairs).flatMap((s) => stairGeo(doc, s) ?? []);
    for (const s of stairs) for (const t of s.layout.treads) block(t.poly, s.from.elevation + t.y - 0.2, s.from.elevation + t.y);
    for (const l of this.layers.values()) for (let c = 0; c < n; c++) l.free[c] = !l.free[c] && !Number.isNaN(l.y[c]) ? 1 : 0;
    this.flood(stairs);
  }

  private cells(b: Box, grow: number, fn: (c: number, p: Vec2) => void): void {
    const i0 = Math.max(0, Math.floor((b[0] - grow) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((b[2] + grow) / CELL));
    const j0 = Math.max(0, Math.floor((b[1] - grow) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((b[3] + grow) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * this.nx + i, [(i + 0.5) * CELL, (j + 0.5) * CELL]);
  }

  private near(l: Layer, p: Vec2, r: number): number[] {
    const out: number[] = [];
    this.cells([p[0], p[1], p[0], p[1]], r, (c, q) => { if (l.free[c] && dist(p, q) <= r) out.push(c); });
    return out;
  }

  private flood(stairs: StairGeo[]): void {
    const stack: [Layer, number][] = [];
    const visit = (l: Layer, c: number) => { if (l.free[c] && !l.seen[c]) { l.seen[c] = 1; stack.push([l, c]); } };
    for (const l of this.layers.values()) if (l.ground) for (let i = 0; i < this.nx; i++) visit(l, (this.nz - 2) * this.nx + i);
    const links = stairs.map((s) => [
      { l: this.layers.get(s.from.id)!, c: this.near(this.layers.get(s.from.id)!, s.layout.bottom.pos, 0.2) },
      { l: this.layers.get(s.to.id)!, c: this.near(this.layers.get(s.to.id)!, s.layout.top.pos, 0.2) },
    ]);
    while (stack.length) {
      while (stack.length) {
        const [l, c] = stack.pop()!, i = c % this.nx, h = l.y[c];
        const go = (d: number) => { if (Math.abs(l.y[d] - h) <= STEP) visit(l, d); };
        if (i > 0) go(c - 1);
        if (i < this.nx - 1) go(c + 1);
        if (c >= this.nx) go(c - this.nx);
        if (c < l.y.length - this.nx) go(c + this.nx);
      }
      for (const [a, b] of links) for (const [p, q] of [[a, b], [b, a]]) if (p.c.some((c) => p.l.seen[c])) q.c.forEach((c) => visit(q.l, c));
    }
  }

  /** ada sel terjangkau dalam radius r dari titik */
  reached(level: Id, p: Vec2, r: number): boolean {
    const l = this.layers.get(level);
    return !!l && this.near(l, p, r).some((c) => l.seen[c]);
  }
  reachedIn(level: Id, poly: Vec2[]): boolean {
    const l = this.layers.get(level);
    let ok = false;
    if (l) this.cells(boundsOf(poly), 0, (c, p) => { if (!ok && l.seen[c] && pointInPolygon(p, poly)) ok = true; });
    return ok;
  }
}

function polyDist(p: Vec2, poly: Vec2[]): number {
  if (pointInPolygon(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) best = Math.min(best, closestOnSegment(p, poly[i], poly[(i + 1) % poly.length]).dist);
  return best;
}

/* ---------------------------------------------------------- seluruh rumah */

function stairIssues(doc: HouseDoc): Issue[] {
  const out: Issue[] = [], slabs = Object.values(doc.slabs);
  for (const s of Object.values(doc.stairs)) {
    const refs = [ref('stairs', s.id)], g = stairGeo(doc, s);
    const say = (code: string, message: string, more: Issue['refs'] = []) => out.push({ code, severity: 'error', message, refs: [...refs, ...more], at: [s.pos[0], elevation(doc, s.level), s.pos[1]] });
    if (!g) { say('stair-unconnected', 'Tangga belum terhubung ke lantai lain.'); continue; }
    const { layout, from, to } = g;
    let low: Slab | null = null;
    for (const t of layout.treads) {
      const mid = insidePoint(t.poly), foot = from.elevation + t.y, pts = [mid, ...t.poly.map((p) => lerp2(mid, p, 0.8))];
      for (const k of slabs) {
        const y = elevation(doc, k.level) + k.offset, under = k.kind === 'ceiling' ? y : y - k.thickness, top = k.kind === 'ceiling' ? y + k.thickness : y;
        if ((isFloor(k) || k.kind === 'ceiling') && top > foot + 0.05 && under < foot + HEADROOM && (k.level !== s.level || k.kind === 'ceiling') && pts.some((p) => slabCovers(k, p))) low = k.level === s.to && low ? low : k;
      }
    }
    if (low) say('stair-headroom', `Ruang kepala di atas tangga kurang dari 2 m. Buat lubang (void) di ${low.kind === 'ceiling' ? 'plafon' : 'lantai'} atasnya.`, [ref('slabs', low.id)]);
    const lands = slabs.some((k) => k.level === to.id && isFloor(k) && slabCovers(k, layout.top.pos));
    if (!lands && Math.abs(to.elevation) > 0.5) say('stair-landing', 'Ujung atas tangga belum bertemu lantai.');
    const pierced = Object.values(doc.walls).find((w) => {
      const y0 = elevation(doc, w.level) + w.base, q = wallGeo(w);
      if (!hit(q.box, g.box)) return false;
      const doors = Object.values(doc.openings).filter((o) => o.wall === w.id && isDoor(o));
      return layout.treads.some((t) => {
        const foot = from.elevation + t.y, mid = insidePoint(t.poly);
        return y0 < foot + 1.6 && y0 + w.height > foot + 0.1 && q.quads.some((k) => convexOverlap(k, t.poly, 0.06))
          && !doors.some((o) => Math.abs(closestOnWall(w, mid).s - o.at) < o.width / 2);
      });
    });
    if (pierced) say('stair-in-wall', 'Tangga menembus dinding.', [ref('walls', pierced.id)]);
  }
  return out;
}

/** Titik contoh berjarak `step` di dalam poligon (selalu ada minimal satu) */
function samples(poly: Vec2[], step: number): Vec2[] {
  const [x0, z0, x1, z1] = boundsOf(poly), out: Vec2[] = [insidePoint(poly)];
  for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) if (pointInPolygon([x, z], poly)) out.push([x, z]);
  return out;
}

const MAX_SPAN = 4;       // meter dari penopang terdekat; aturan permainan, bukan perhitungan struktur
function supportIssues(doc: HouseDoc): Issue[] {
  const out: Issue[] = [];
  for (const s of Object.values(doc.slabs)) {
    const l = doc.levels[s.level], under = (l?.elevation ?? 0) + s.offset - s.thickness;
    if (!l || !isFloor(s) || under < 1) continue;
    const ok = (base: number, h: number) => base < under - 0.5 && base + h > under - 0.4;
    const lines: [Vec2, Vec2][] = [];
    for (const w of Object.values(doc.walls)) if (w.kind !== 'fence' && ok(elevation(doc, w.level) + w.base, w.height)) { const p = wallGeo(w).path; for (let i = 1; i < p.length; i++) lines.push([p[i - 1], p[i]]); }
    for (const c of Object.values(doc.columns)) if (ok(elevation(doc, c.level), c.height)) lines.push([c.pos, c.pos]);
    const far = (p: Vec2) => lines.reduce((k, [a, b]) => Math.min(k, closestOnSegment(p, a, b).dist), Infinity);
    const pts = samples(s.polygon, 0.5).filter((p) => slabCovers(s, p));
    const touching = [...pts, ...s.polygon].some((p) => far(p) < 0.4);
    if (touching && pts.every((p) => far(p) <= MAX_SPAN)) continue;
    const c = insidePoint(s.polygon);
    out.push({ code: 'slab-unsupported', severity: touching ? 'warn' : 'error', refs: [ref('slabs', s.id)], at: [c[0], l.elevation, c[1]],
      message: touching ? `Bentang ${l.name} cukup lebar. Tambahkan kolom atau dinding di bawahnya.` : `${l.name} belum punya penopang. Tambahkan dinding atau kolom di bawahnya.` });
  }
  return out;
}

const roomRefs = (r: RoomDetail): Issue['refs'] => r.walls.map((w) => ref('walls', w));

function roofIssues(doc: HouseDoc, rooms: RoomDetail[]): Issue[] {
  const roofs = Object.values(doc.roofs), floors = Object.values(doc.slabs).filter(isFloor), open: RoomDetail[] = [];
  for (const r of rooms) {
    const y = elevation(doc, r.level), garden = Object.values(doc.slabs).some((s) => s.level === r.level && ['lawn', 'pool', 'water'].includes(s.kind) && slabCovers(s, r.centroid));
    if (garden) continue;                                            // taman dalam memang terbuka
    const over = roofs.filter((k) => elevation(doc, k.level) + k.offset > y + 1.5), above = floors.filter((s) => elevation(doc, s.level) + s.offset > y + 1.5);
    const pts = samples(r.polygon, 0.5);
    const bare = pts.filter((p) => !over.some((k) => pointInPolygon(p, k.polygon) || polyDist(p, k.polygon) <= k.overhang) && !above.some((s) => slabCovers(s, p)));
    if (bare.length > pts.length * 0.1) open.push(r);
  }
  const at = (r: RoomDetail): Vec3 => [r.centroid[0], elevation(doc, r.level), r.centroid[1]];
  if (open.length > 1 && !roofs.length) return [{ code: 'room-uncovered', severity: 'warn', message: 'Rumah belum beratap.', refs: open.flatMap(roomRefs), at: at(open[0]) }];
  return open.map((r) => ({ code: 'room-uncovered', severity: 'warn', message: `${r.name} belum tertutup atap.`, refs: roomRefs(r), at: at(r) }));
}

export function validateHouse(doc: HouseDoc, lib: Lib): Issue[] {
  const out: Issue[] = [], pairs = new Set<string>();
  for (const it of Object.values(doc.items)) for (const i of canPlaceItem(doc, lib, it)) {
    if (i.code === 'item-overlap') {
      const key = i.refs.map((r) => r.id).sort().join('|');
      if (pairs.has(key)) continue;
      pairs.add(key);
    }
    out.push(i);
  }
  for (const o of Object.values(doc.openings)) out.push(...canPlaceOpening(doc, o));
  out.push(...stairIssues(doc), ...supportIssues(doc));

  const rooms = detectRooms(doc, lib);
  out.push(...roofIssues(doc, rooms));

  // Keterjangkauan
  const walk = new WalkMap(doc, lib), at = (r: RoomDetail): Vec3 => [r.centroid[0], elevation(doc, r.level), r.centroid[1]];
  const real = rooms.filter((r) => r.area >= 0.8), shut = real.filter((r) => !walk.reachedIn(r.level, r.polygon));
  if (shut.length > 1 && shut.length === real.length) {
    out.push({ code: 'room-unreachable', severity: 'error', message: 'Rumah belum bisa dimasuki dari jalan. Periksa pintu depan dan pagar.', refs: shut.flatMap(roomRefs), at: at(shut[0]) });
  } else for (const r of shut) out.push({ code: 'room-unreachable', severity: 'error', message: `${r.name} belum bisa dimasuki. Tambahkan pintu atau lapangkan jalannya.`, refs: roomRefs(r), at: at(r) });
  const closed = new Set(shut.flatMap((r) => r.items));
  for (const it of Object.values(doc.items)) {
    const m = lib.asset(it.asset), points = m?.interactionPoints.filter((p) => p.actions.some((a) => a !== 'open_door')) ?? [];
    if (!m || !points.length || closed.has(it.id)) continue;
    const y = elevation(doc, it.level);
    const usable = points.some((p) => {
      const a = interactionWorld(it, p, y).approach;
      // menonton bisa dari sofa mana pun, jadi titik berdiri di depan layar tidak harus kosong
      return walk.reached(it.level, [a[0], a[2]], p.pose === 'stand' && p.actions.includes('watch_tv') ? 1.2 : 0.3);
    }) || (SEAT.test(m.category) && itemFootprint(it, m, RADIUS + 0.12).some((p, i, f) => walk.reached(it.level, lerp2(p, f[(i + 1) % 4], 0.5), 0.12)));
    if (!usable) out.push({ code: 'approach-blocked', severity: 'warn', message: `${m.name} sulit dijangkau. Sisakan ruang untuk mendekat.`, refs: [ref('items', it.id)], at: [it.pos[0], y + it.pos[1], it.pos[2]] });
  }

  // Kamar mandi
  const util = simulateUtilities(doc, lib);
  for (const r of rooms) {
    if (r.use !== 'mandi') continue;
    const dry = r.items.filter((i) => lib.asset(doc.items[i].asset)?.utilities?.water && !util.wateredItems.has(i));
    const stuck = r.items.filter((i) => lib.asset(doc.items[i].asset)?.utilities?.drain && !util.drainedItems.has(i));
    if (dry.length) out.push({ code: 'bath-no-water', severity: 'warn', message: `${r.name} belum tersambung air bersih.`, refs: dry.map((i) => ref('items', i)), at: at(r) });
    if (stuck.length) out.push({ code: 'bath-no-drain', severity: 'warn', message: `${r.name} belum punya saluran buangan.`, refs: stuck.map((i) => ref('items', i)), at: at(r) });
  }
  // Benda lain yang belum tersambung dan daya berlebih; yang seluruhnya di kamar mandi sudah disebut di atas.
  const told = new Set(out.filter((i) => i.code.startsWith('bath-no-')).flatMap((i) => i.refs.map((x) => `${i.code.slice(5)}:${x.id}`)));
  for (const i of util.issues) if (!i.refs.length || i.refs.some((x) => !told.has(`${i.code}:${x.id}`))) out.push(i);
  return out;
}
