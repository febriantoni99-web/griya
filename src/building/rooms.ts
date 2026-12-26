/**
 * Deteksi ruang: dinding tiap lantai dijadikan graf planar, muka tertutupnya menjadi ruang.
 * Juga mengekspor planarGraph() yang dipakai utilities.ts untuk merutekan jalur di sepanjang dinding.
 */
import type { AssetLibrary, HouseDoc, Id, Item, Level, Room, RoomUse, Slab, Vec2, Wall } from '../contracts';
import { add, centroid, closestOnSegment, cross, dist, dot, mul, norm, pointInPolygon, rotY, segmentHit, signedArea, sub, wallPath } from './geometry';

export type Lib = Pick<AssetLibrary, 'asset' | 'materialMeta'>;

/** `polygon` sudah termasuk lubang (disambung lewat celah selebar nol), jadi area() dan pointInPolygon() langsung benar. */
export interface RoomDetail extends Room { outer: Vec2[]; holes: Vec2[][] }

/** Jenis pelat yang dapat dipijak sebagai lantai bangunan */
export const isFloor = (s: Slab): boolean => s.kind === 'floor' || s.kind === 'foundation' || s.kind === 'deck';
export const slabCovers = (s: Slab, p: Vec2): boolean => pointInPolygon(p, s.polygon) && !s.holes.some((h) => pointInPolygon(p, h));

/* ------------------------------------------------------------- graf planar */

export interface Strand { id: Id | null; path: Vec2[]; t: number }   // t = tebal; 0 = garis maya (tepi void)
export interface GraphEdge { a: number; b: number; t: number; ids: Id[] }
export interface PlanarGraph { nodes: Vec2[]; edges: GraphEdge[] }

const MERGE = 0.01;

function lineHit(p: Vec2, d: Vec2, q: Vec2, e: Vec2): Vec2 | null {
  const c = cross(d, e);
  return Math.abs(c) < 0.2 ? null : add(p, mul(d, cross(sub(q, p), e) / c));
}

/** Menyambung ujung yang berdekatan, memecah persilangan dan pertemuan T, lalu membuang duplikat. */
export function planarGraph(input: Strand[]): PlanarGraph {
  const strands = input.filter((s) => s.path.length > 1).map((s) => ({ ...s, path: s.path.slice() }));
  type End = { s: number; i: number; dir: Vec2 };
  const ends: End[] = strands.flatMap((s, k) => {
    const n = s.path.length;
    return [{ s: k, i: 0, dir: norm(sub(s.path[0], s.path[1])) }, { s: k, i: n - 1, dir: norm(sub(s.path[n - 1], s.path[n - 2])) }];
  });
  const at = (e: End) => strands[e.s].path[e.i];

  // 1. ujung dengan ujung
  const parent = ends.map((_, i) => i);
  const root = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    if (ends[i].s === ends[j].s) continue;
    const tol = Math.max(strands[ends[i].s].t, strands[ends[j].s].t) * 0.75 + 0.01;   // celah diagonal sudut = 0,71 tebal
    if (dist(at(ends[i]), at(ends[j])) <= tol) parent[root(i)] = root(j);
  }
  const groups = new Map<number, End[]>();
  ends.forEach((e, i) => { const r = root(i); (groups.get(r) ?? groups.set(r, []).get(r)!).push(e); });
  const clusters = [...groups.values()].map((g) => {
    g.sort((x, y) => strands[y.s].t - strands[x.s].t);
    const thick = strands[g[0].s].t;
    let pos = at(g[0]);
    if (g.some((e) => dist(at(e), pos) > 1e-4)) {
      const real = thick > 0 ? g.filter((e) => strands[e.s].t > 0) : g;
      outer: for (let i = 0; i < real.length; i++) for (let j = i + 1; j < real.length; j++) {
        const h = lineHit(at(real[i]), real[i].dir, at(real[j]), real[j].dir);
        if (h && dist(h, at(real[i])) <= thick + 0.02 && dist(h, at(real[j])) <= thick + 0.02) { pos = h; break outer; }
      }
    }
    return { ends: g, thick, pos, snapped: null as null | number };
  });
  const place = (c: (typeof clusters)[number]) => { for (const e of c.ends) strands[e.s].path[e.i] = c.pos; };
  clusters.forEach(place);

  // 2. ujung dengan badan dinding lain (pertemuan T)
  for (const c of clusters) {
    const mine = new Set(c.ends.map((e) => e.s));
    let best: { d: number; s: number; k: number; p: Vec2 } | null = null;
    strands.forEach((s, si) => {
      if (mine.has(si) || (c.thick > 0 && s.t === 0)) return;
      const tol = Math.max(c.thick, s.t) / 2 + 0.02;
      for (let k = 1; k < s.path.length; k++) {
        const h = closestOnSegment(c.pos, s.path[k - 1], s.path[k]);
        if (h.dist <= tol && (!best || h.dist < best.d - 1e-9)) best = { d: h.dist, s: si, k, p: h.point };
      }
    });
    if (!best) continue;
    const b = best as { d: number; s: number; k: number; p: Vec2 };
    if (b.d > 1e-6) {
      const [p, q] = [strands[b.s].path[b.k - 1], strands[b.s].path[b.k]];
      const h = lineHit(c.pos, c.ends[0].dir, p, norm(sub(q, p)));
      c.pos = h && dist(h, b.p) <= 0.15 && closestOnSegment(h, p, q).dist < 1e-6 ? h : b.p;
      place(c);
    }
    c.snapped = b.s;
  }

  // 3. simpul dan pemecahan segmen
  const nodes: Vec2[] = [];
  const nodeAt = (p: Vec2): number => {
    for (let i = 0; i < nodes.length; i++) if (Math.abs(nodes[i][0] - p[0]) < MERGE && Math.abs(nodes[i][1] - p[1]) < MERGE) return i;
    return nodes.push(p) - 1;
  };
  const cuts = strands.map((s) => s.path.slice(1).map(() => [] as { t: number; n: number }[]));
  for (const c of clusters) {
    const n = nodeAt(c.pos);
    if (c.snapped === null) continue;
    const path = strands[c.snapped].path;
    let bk = 1, bd = Infinity, bt = 0;
    for (let k = 1; k < path.length; k++) {
      const h = closestOnSegment(c.pos, path[k - 1], path[k]);
      if (h.dist < bd) { bd = h.dist; bk = k; bt = h.t; }
    }
    cuts[c.snapped][bk - 1].push({ t: bt, n });
  }
  const boxes = strands.map((s) => boundsOf(s.path));
  for (let i = 0; i < strands.length; i++) for (let j = i + 1; j < strands.length; j++) {
    const A = boxes[i], B = boxes[j];
    if (A[0] > B[2] + MERGE || B[0] > A[2] + MERGE || A[1] > B[3] + MERGE || B[1] > A[3] + MERGE) continue;
    const p = strands[i].path, q = strands[j].path;
    for (let k = 1; k < p.length; k++) for (let m = 1; m < q.length; m++) {
      const h = segmentHit(p[k - 1], p[k], q[m - 1], q[m]);
      if (!h) continue;
      const n = nodeAt(h.point);
      cuts[i][k - 1].push({ t: h.t, n });
      cuts[j][m - 1].push({ t: h.u, n });
    }
  }
  const edges = new Map<string, GraphEdge>();
  strands.forEach((s, si) => {
    for (let k = 1; k < s.path.length; k++) {
      const seq = [{ t: -1, n: nodeAt(s.path[k - 1]) }, ...cuts[si][k - 1].sort((x, y) => x.t - y.t), { t: 2, n: nodeAt(s.path[k]) }];
      for (let i = 1; i < seq.length; i++) {
        const a = seq[i - 1].n, b = seq[i].n;
        if (a === b) continue;
        const key = a < b ? `${a}|${b}` : `${b}|${a}`, old = edges.get(key);
        if (old) { old.t = Math.max(old.t, s.t); if (s.id && !old.ids.includes(s.id)) old.ids.push(s.id); }
        else edges.set(key, { a, b, t: s.t, ids: s.id ? [s.id] : [] });
      }
    }
  });
  return { nodes, edges: [...edges.values()] };
}

export function boundsOf(p: Vec2[]): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, z] of p) { if (x < a) a = x; if (z < b) b = z; if (x > c) c = x; if (z > d) d = z; }
  return [a, b, c, d];
}

/* -------------------------------------------------------------------- muka */

interface Loop { pts: Vec2[]; half: number[]; signed: number }

function trace(nodes: Vec2[], edges: GraphEdge[]): { loops: Loop[]; loopOf: Int32Array } {
  const out: number[][] = nodes.map(() => []);
  const from = (h: number) => (h & 1 ? edges[h >> 1].b : edges[h >> 1].a);
  edges.forEach((e, i) => { out[e.a].push(2 * i); out[e.b].push(2 * i + 1); });
  const angle = (h: number) => { const d = sub(nodes[from(h ^ 1)], nodes[from(h)]); return Math.atan2(d[1], d[0]); };
  const slot = new Int32Array(edges.length * 2);
  for (const list of out) {
    const ang = new Map(list.map((h) => [h, angle(h)]));
    list.sort((x, y) => ang.get(x)! - ang.get(y)!);
    list.forEach((h, i) => { slot[h] = i; });
  }
  const loopOf = new Int32Array(edges.length * 2).fill(-1), loops: Loop[] = [];
  for (let s = 0; s < loopOf.length; s++) {
    if (loopOf[s] >= 0) continue;
    const half: number[] = [];
    for (let h = s; loopOf[h] < 0;) {
      loopOf[h] = loops.length; half.push(h);
      const list = out[from(h ^ 1)];
      h = list[(slot[h ^ 1] - 1 + list.length) % list.length];
    }
    const pts = half.map((h) => nodes[from(h)]);
    loops.push({ pts, half, signed: signedArea(pts) });
  }
  return { loops, loopOf };
}

/** Muka berorientasi positif = daerah tertutup. Dinding buntu dan jembatan dibuang lebih dulu. */
function faces(g: PlanarGraph): { loops: Loop[]; edges: GraphEdge[]; loose: GraphEdge[] } {
  const first = trace(g.nodes, g.edges);
  const bridge = (_: GraphEdge, i: number) => first.loopOf[2 * i] === first.loopOf[2 * i + 1];
  const loose = g.edges.filter(bridge), edges = g.edges.filter((e, i) => !bridge(e, i));
  return { loops: trace(g.nodes, edges).loops, edges, loose };
}

/** Geser tiap sisi sejauh setengah tebal dindingnya ke dalam muka (kiri matematis arah jalan). */
function inset(pts: Vec2[], half: number[]): Vec2[] {
  type Line = { p: Vec2; o: Vec2; d: Vec2; n: Vec2; h: number };
  let lines: Line[] = [];
  pts.forEach((p, i) => {
    const d = norm(sub(pts[(i + 1) % pts.length], p)), n: Vec2 = [-d[1], d[0]], h = half[i], last = lines.at(-1);
    if (last && last.h === h && Math.abs(cross(last.d, d)) < 1e-3 && dot(last.d, d) > 0) return;
    lines.push({ p, o: add(p, mul(n, h)), d, n, h });
  });
  if (lines.length > 3) {
    const a = lines[0], z = lines[lines.length - 1];
    if (a.h === z.h && Math.abs(cross(a.d, z.d)) < 1e-3 && dot(a.d, z.d) > 0) { a.p = z.p; a.o = z.o; lines.pop(); }
  }
  const join = (u: Line, v: Line): Vec2[] => {
    const c = cross(u.d, v.d);
    if (Math.abs(c) > 1e-3) {
      const x = add(u.o, mul(u.d, cross(sub(v.o, u.o), v.d) / c));
      if (c > 0 || dist(x, v.p) <= 4 * Math.max(u.h, v.h) + 0.01) return [x];
    }
    const a = add(u.o, mul(u.d, dot(sub(v.p, u.o), u.d)));
    return dist(a, v.o) < 1e-4 ? [v.o] : [a, v.o];
  };
  while (lines.length >= 3) {
    const n = lines.length, joins = lines.map((l, i) => join(lines[(i + n - 1) % n], l));
    let worst = -1e-6, drop = -1;
    lines.forEach((l, i) => {
      const k = dot(sub(joins[(i + 1) % n][0], joins[i].at(-1)!), l.d);
      if (k < worst) { worst = k; drop = i; }
    });
    if (drop < 0) return joins.flat();
    lines = lines.filter((_, i) => i !== drop);      // sisi habis termakan tebal dinding tetangganya
  }
  return [];
}

/* ---------------------------------------------------------------- pembantu */

/** Titik yang pasti di dalam poligon: pusat bila mungkin, kalau tidak bagian terlebar */
export function insidePoint(poly: Vec2[]): Vec2 {
  const c = centroid(poly);
  if (pointInPolygon(c, poly)) return c;
  const zs = [...new Set(poly.map((p) => p[1]))].sort((a, b) => a - b);
  let best = c, wide = -1;
  for (let i = 1; i < zs.length; i++) {
    const z = (zs[i] + zs[i - 1]) / 2, xs: number[] = [];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length];
      if (p[1] > z !== q[1] > z) xs.push(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]));
    });
    xs.sort((a, b) => a - b);
    for (let k = 1; k < xs.length; k += 2) {
      const w = Math.min(xs[k] - xs[k - 1], (zs[i] - zs[i - 1]) * 2);
      if (w > wide) { wide = w; best = [(xs[k] + xs[k - 1]) / 2, z]; }
    }
  }
  return best;
}

/** Sambungkan lubang ke tepi luar sehingga menjadi satu poligon */
function keyhole(outer: Vec2[], holes: Vec2[][]): Vec2[] {
  let poly = outer;
  for (const h of holes) {
    const pairs: [number, number, number][] = [];
    poly.forEach((p, i) => h.forEach((q, j) => pairs.push([dist(p, q), i, j])));
    pairs.sort((a, b) => a[0] - b[0]);
    const clear = ([, i, j]: [number, number, number]) => [poly, h].every((ring) => ring.every((p, k) => {
      const q = ring[(k + 1) % ring.length], x = segmentHit(poly[i], h[j], p, q);
      return !x || dist(x.point, poly[i]) < 1e-6 || dist(x.point, h[j]) < 1e-6;
    }));
    const [, i, j] = pairs.find(clear) ?? pairs[0];
    poly = [...poly.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...poly.slice(i)];
  }
  return poly;
}

/** Titik yang mewakili letak item; item dinding digeser sedikit ke dalam ruang */
export function itemAnchor(item: Item, lib: Pick<Lib, 'asset'>): Vec2 {
  const m = lib.asset(item.asset), p: Vec2 = [item.pos[0], item.pos[2]];
  return m?.placement === 'wall' ? add(p, rotY([0, Math.max(m.dims[2] / 2, 0.08)], item.rot)) : p;
}

const USE_NAMES: Record<RoomUse, string> = {
  tidur: 'Kamar tidur', mandi: 'Kamar mandi', dapur: 'Dapur', keluarga: 'Ruang keluarga', makan: 'Ruang makan',
  kerja: 'Ruang kerja', garasi: 'Garasi', servis: 'Ruang servis', lain: 'Ruang',
};
const USE_HINTS: [RegExp, RoomUse, number][] = [
  [/ranjang|kasur|tempat_tidur/, 'tidur', 6],
  [/kloset|jamban|toilet/, 'mandi', 5], [/shower|bak_mandi|bathtub/, 'mandi', 4], [/wastafel_dinding/, 'mandi', 1],
  [/kompor/, 'dapur', 5], [/kulkas/, 'dapur', 2], [/kabinet_(bawah|atas|wastafel)|kitchen|dapur/, 'dapur', 1.5],
  [/sofa|kursi_tamu/, 'keluarga', 4], [/(^|_)tv/, 'keluarga', 2], [/meja_tamu/, 'keluarga', 2],
  [/meja_makan/, 'makan', 3], [/kursi_makan/, 'makan', 0.25],
  [/meja_kerja|komputer/, 'kerja', 3], [/kursi_kerja/, 'kerja', 1],
  [/mobil/, 'garasi', 6], [/motor/, 'garasi', 3], [/mesin_cuci|jemur|setrika/, 'servis', 3],
];

export const guessUse = (items: Item[], lib: Pick<Lib, 'asset'>): RoomUse => describeUse(items, lib).use;

/** Fungsi utama ruang dan namanya. Ruang terbuka yang menyatukan keluarga, makan, dan dapur diberi nama gabungan. */
export function describeUse(items: Item[], lib: Pick<Lib, 'asset'>): { use: RoomUse; name: string } {
  const score = new Map<RoomUse, number>();
  for (const it of items) {
    const m = lib.asset(it.asset);
    if (!m) continue;
    const seen = new Set<RoomUse>();
    const give = (u: RoomUse, k: number) => { if (!seen.has(u)) { seen.add(u); score.set(u, (score.get(u) ?? 0) + k); } };
    for (const [re, use, k] of USE_HINTS) if (re.test(m.category) || re.test(m.id)) give(use, k);
    const acts = new Set(m.interactionPoints.flatMap((p) => p.actions));   // untuk kategori yang belum dikenal
    if (acts.has('sleep')) give('tidur', 5);
    if (acts.has('toilet') || acts.has('shower') || acts.has('bathe')) give('mandi', 4);
    if (acts.has('cook')) give('dapur', 5);
    if (acts.has('laundry')) give('servis', 3);
  }
  let best: RoomUse = 'lain', top = 0;
  for (const u of ['tidur', 'mandi', 'dapur', 'keluarga', 'makan', 'kerja', 'garasi', 'servis'] as RoomUse[]) {
    if ((score.get(u) ?? 0) > top) { top = score.get(u)!; best = u; }
  }
  const open = (['keluarga', 'makan', 'dapur'] as const).filter((u) => (score.get(u) ?? 0) >= 3);
  const joined = open.length > 1 && open.some((u) => u === best);
  return { use: best, name: !joined ? USE_NAMES[best] : open.includes('keluarga') ? `Ruang keluarga dan ${open.includes('dapur') ? 'dapur' : 'makan'}` : 'Dapur dan ruang makan' };
}

const hash = (s: string): string => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };

/* ------------------------------------------------------------------- ruang */

const MIN_AREA = 0.3;

function levelRooms(doc: HouseDoc, lib: Pick<Lib, 'asset'>, level: Level): RoomDetail[] {
  // Dinding tinggi dari lantai bawah ikut membatasi mezzanine
  const elev = level.elevation, walls: Wall[] = [];
  let foreign = false;
  for (const w of Object.values(doc.walls)) {
    const own = w.level === level.id, y0 = (doc.levels[w.level]?.elevation ?? 0) + w.base;
    if (w.kind === 'fence' || w.height < 1.5) continue;
    if (own ? w.base > 1 : y0 > elev + 0.1 || y0 + w.height < elev + 1.5) continue;
    walls.push(w);
    if (!own) foreign = true;
  }
  if (walls.length < 1) return [];
  const slabs = Object.values(doc.slabs).filter((s) => s.level === level.id && isFloor(s));
  if (foreign && !slabs.length) return [];
  const covered = (p: Vec2) => slabs.some((s) => slabCovers(s, p));
  const strands: Strand[] = walls.map((w) => ({ id: w.id, path: wallPath(w), t: w.thickness }));
  const rings = slabs.flatMap((s) => (foreign ? [s.polygon, ...s.holes] : s.holes));
  const virtual: Strand[] = rings.flatMap((r) => r.map((p, i) => ({ id: null, path: [p, r[(i + 1) % r.length]], t: 0 })));

  const g = planarGraph([...strands, ...virtual]);
  let enclosed: Vec2[][] | null = null;
  if (virtual.length) {
    g.edges = g.edges.filter((e) => {
      if (e.t > 0) return true;
      const a = g.nodes[e.a], b = g.nodes[e.b], d = norm(sub(b, a)), m = mul(add(a, b), 0.5);
      return covered(add(m, [-d[1] * 0.03, d[0] * 0.03])) !== covered(add(m, [d[1] * 0.03, -d[0] * 0.03]));
    });
    enclosed = faces(planarGraph(strands)).loops.filter((l) => l.signed > 0).map((l) => l.pts);
  }
  const { loops, edges, loose } = faces(g);
  const thick = (l: Loop) => l.half.map((h) => edges[h >> 1].t / 2);
  const outers = loops.filter((l) => l.signed > MIN_AREA / 2).map((l) => ({ l, holes: [] as Loop[] }));
  for (const l of loops) {
    if (l.signed >= 0) continue;
    const host = outers.filter((o) => o.l.signed > -l.signed && !o.l.pts.includes(l.pts[0]) && pointInPolygon(l.pts[0], o.l.pts))
      .sort((a, b) => a.l.signed - b.l.signed)[0];
    host?.holes.push(l);
  }
  const items = Object.values(doc.items).filter((i) => i.level === level.id).map((i) => ({ i, p: itemAnchor(i, lib) }));
  const out: RoomDetail[] = [];
  for (const { l, holes } of outers) {
    const outer = inset(l.pts, thick(l));
    if (outer.length < 3 || signedArea(outer) < MIN_AREA) continue;
    const inner = holes.map((h) => inset(h.pts, thick(h))).filter((h) => h.length > 2);
    const polygon = keyhole(outer, inner), area = signedArea(polygon);
    if (area < MIN_AREA) continue;
    const spot = insidePoint(polygon);
    if (enclosed && !enclosed.some((f) => pointInPolygon(spot, f))) continue;                      // balkon terbuka
    if (!covered(spot) && (foreign || slabs.some((s) => s.holes.some((h) => pointInPolygon(spot, h))))) continue;  // void
    const ids = new Set([l, ...holes].flatMap((k) => k.half.flatMap((h) => edges[h >> 1].ids)));
    for (const e of loose) if (e.ids.length && pointInPolygon(mul(add(g.nodes[e.a], g.nodes[e.b]), 0.5), outer)) e.ids.forEach((i) => ids.add(i));
    const wallIds = [...ids].sort(), inside = items.filter((k) => pointInPolygon(k.p, polygon)).map((k) => k.i);
    let id = `room_${level.id}_${hash(wallIds.join())}`;
    while (out.some((r) => r.id === id)) id += 'x';
    out.push({ id, level: level.id, polygon, outer, holes: inner, area, centroid: spot, walls: wallIds, items: inside.map((i) => i.id), ...describeUse(inside, lib) });
  }
  return out.sort((a, b) => b.centroid[1] - a.centroid[1] || a.centroid[0] - b.centroid[0]);     // dari depan ke belakang
}

export function detectRooms(doc: HouseDoc, lib: Pick<Lib, 'asset'>): RoomDetail[] {
  const rooms = Object.values(doc.levels).sort((a, b) => a.elevation - b.elevation).flatMap((l) => levelRooms(doc, lib, l));
  const total = new Map<RoomUse, number>(), seen = new Map<RoomUse, number>();
  for (const r of rooms) total.set(r.use, (total.get(r.use) ?? 0) + 1);
  for (const r of rooms) {
    const n = (seen.get(r.use) ?? 0) + 1;
    seen.set(r.use, n);
    if (r.use === 'tidur' || r.use === 'lain' || total.get(r.use)! > 1) r.name += ` ${n}`;
  }
  return rooms;
}
