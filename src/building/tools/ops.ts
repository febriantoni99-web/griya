/** Operasi dokumen yang dipakai beberapa alat: pelat dan void, sambungan dinding, transformasi, selubung bangunan. */
import type { EntityMap, HouseDoc, Id, Item, Kind, Level, Roof, Room, Slab, SlabKind, Stair, Vec2, Vec3, Wall } from '../../contracts';
import {
  add, area, closestOnSegment, closestOnWall, dist, dot, lerp2, mul, norm, pointInPolygon, rotY, stairLayout, sub, wallLength, wallMount, wallPath,
} from '../geometry';
import { newId, type Tx } from '../store';
import { difference, intersection, mm, mm2, overlapArea, regionArea, simplify, union, type Region } from './poly';
import type { Ref } from './session';

const values = <T>(t: Record<Id, T>): T[] => Object.values(t);
const near = (a: Vec2, b: Vec2, t = 0.004) => dist(a, b) < t;

/* ---------------------------------------------------------------- pelat & void */

/** Pelat baru menggantikan bagian pelat lama yang tertindih, supaya tidak ada dua muka berimpit. */
const REPLACES: Record<SlabKind, SlabKind[]> = {
  floor: ['floor'], ceiling: ['ceiling'], foundation: ['foundation', 'lawn', 'path'], deck: ['deck', 'path', 'lawn'],
  path: ['path', 'lawn'], lawn: ['lawn'], pool: ['pool', 'path', 'lawn', 'deck'], water: ['water'],
};

function writeRegions(tx: Tx, s: Slab, regions: Region[]): void {
  tx.remove('slabs', s.id);
  regions.forEach((r, i) => tx.put('slabs', { ...s, id: i ? newId('s') : s.id, polygon: r.polygon, holes: r.holes }));
}
/** Potong poligon dari pelat; pelat dapat terbelah menjadi beberapa. true bila ada yang terpotong. */
export function cutSlab(tx: Tx, s: Slab, clip: Vec2[]): boolean {
  if (overlapArea(s, clip) < 0.002) return false;
  writeRegions(tx, s, difference(s, clip));
  return true;
}

/** Pelat yang harus berlubang untuk tangga: semua pelat dan plafon di antara lantai asal dan lantai tujuan. */
function stairSlabs(doc: HouseDoc, s: Stair): Slab[] {
  const lo = doc.levels[s.level], hi = doc.levels[s.to];
  if (!lo || !hi) return [];
  return values(doc.slabs).filter((x) => {
    const y = (doc.levels[x.level]?.elevation ?? 0) + x.offset;
    return (x.kind === 'floor' || x.kind === 'deck' || x.kind === 'ceiling' || x.kind === 'foundation') && y > lo.elevation + 0.5 && y < hi.elevation + 0.02;
  });
}
/** Tapak tangga; pada tangga spiral satu juring setelah anak tangga terakhir tetap berlantai sebagai tempat tiba. */
function voidOf(doc: HouseDoc, s: Stair): Vec2[] {
  const l = stairLayout(s, doc.levels[s.level], doc.levels[s.to]);
  if (!l.center || !l.radius) return simplify(l.footprint);
  const { center: c, radius: R } = l, d = l.top.dir, u = norm(sub(sub(l.top.pos, mul(d, 0.35)), c)), from = Math.PI / 3, n = 15;
  const out: Vec2[] = [c];
  for (let i = 0; i <= n; i++) { const a = from + ((2 * Math.PI - from) * i) / n; out.push(add(c, add(mul(u, R * Math.cos(a)), mul(d, R * Math.sin(a))))); }
  return simplify(out);
}

export function cutStairVoid(tx: Tx, s: Stair): void {
  if (!tx.doc.levels[s.level] || !tx.doc.levels[s.to]) return;
  const v = voidOf(tx.doc, s);
  for (const x of stairSlabs(tx.doc, s)) cutSlab(tx, x, v);
}
/** Tutup kembali lubang yang dibuat tangga ini. Lubang yang sudah menyatu dengan lubang lain dibiarkan. */
export function fillStairVoid(tx: Tx, s: Stair): void {
  if (!tx.doc.levels[s.level] || !tx.doc.levels[s.to]) return;
  const v = voidOf(tx.doc, s);
  for (const x of stairSlabs(tx.doc, s)) {
    const holes = x.holes.filter((h) => !(h.length === v.length && h.every((p) => v.some((q) => near(p, q)))));
    if (holes.length !== x.holes.length) tx.patch('slabs', x.id, { holes });
  }
}

export function addSlab(tx: Tx, slab: Omit<Slab, 'id' | 'holes'>, holes: Vec2[][] = []): void {
  const old = values(tx.doc.slabs).filter((s) => s.level === slab.level && REPLACES[slab.kind].includes(s.kind));
  for (const s of old) cutSlab(tx, s, slab.polygon);
  const id = newId('s');
  tx.put('slabs', { ...slab, id, polygon: simplify(slab.polygon), holes });
  for (const st of values(tx.doc.stairs)) if (stairSlabs(tx.doc, st).some((s) => s.id === id) && tx.doc.slabs[id]) cutSlab(tx, tx.doc.slabs[id], voidOf(tx.doc, st));
}

export function slabDefaults(kind: SlabKind, lv: Level): { offset: number; thickness: number } {
  const e = lv.elevation;
  switch (kind) {
    case 'foundation': return { offset: -0.15, thickness: lv.index === 0 ? mm(Math.max(0.15, e)) : 0.2 };
    case 'ceiling': return { offset: mm(lv.height - 0.02), thickness: 0.02 };
    case 'deck': return { offset: -0.02, thickness: 0.12 };
    case 'path': return { offset: mm(0.04 - e), thickness: 0.06 };
    case 'lawn': return { offset: mm(0.02 - e), thickness: 0.05 };
    case 'pool': return { offset: mm(0.03 - e), thickness: 1.3 };
    case 'water': return { offset: mm(-0.05 - e), thickness: 1 };
    default: return { offset: 0, thickness: 0.15 };
  }
}

/* ---------------------------------------------------------------- dinding */

/** Bagian ruas a-b yang belum ditempati dinding segaris; mencegah dinding ganda pada ruang yang bersebelahan. */
export function uncovered(doc: HouseDoc, level: Id, a: Vec2, b: Vec2, fence = false): [Vec2, Vec2][] {
  const L = dist(a, b);
  if (L < 1e-3) return [];
  const d = norm(sub(b, a));
  let free: [number, number][] = [[0, L]];
  for (const w of values(doc.walls)) {
    if (w.level !== level || Math.abs(w.bulge) > 1e-3 || (w.kind === 'fence') !== fence) continue;
    const off = (p: Vec2) => Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]);
    if (off(w.a) > 0.03 || off(w.b) > 0.03) continue;
    const ts = [dot(sub(w.a, a), d), dot(sub(w.b, a), d)].sort((x, y) => x - y);
    free = free.flatMap(([s, e]): [number, number][] => (ts[1] <= s || ts[0] >= e ? [[s, e]] : [[s, ts[0]], [ts[1], e]])).filter(([s, e]) => e - s > 0.02);
  }
  return free.map(([s, e]) => [s < 1e-6 ? a : mm2(add(a, mul(d, s))), e > L - 1e-6 ? b : mm2(add(a, mul(d, e)))]);
}

/** Setelah dinding berubah: bukaan dan benda di atasnya tetap di tempat dunia yang sama sedapat mungkin. */
export function followWall(tx: Tx, before: Wall, after: Wall): void {
  const L0 = wallLength(before), L1 = wallLength(after);
  const aMoved = !near(before.a, after.a), bMoved = !near(before.b, after.b);
  const map = (s: number, half: number) => {
    const t = aMoved && !bMoved ? s + L1 - L0 : aMoved && bMoved && Math.abs(L1 - L0) > 1e-3 ? (s / L0) * L1 : s;
    return mm(Math.max(half, Math.min(L1 - half, t)));
  };
  for (const o of values(tx.doc.openings)) if (o.wall === before.id) { const at = map(o.at, o.width / 2); if (at !== o.at) tx.patch('openings', o.id, { at }); }
  for (const i of values(tx.doc.items)) if (i.wall === before.id) {
    const c = closestOnWall(before, [i.pos[0], i.pos[2]]), m = wallMount(after, map(c.s, 0), c.side);
    tx.patch('items', i.id, { pos: [mm(m.pos[0]), i.pos[1], mm(m.pos[1])], rot: m.rot, level: after.level });
  }
}

/**
 * Geser titik sambungan: ujung dinding lain di titik itu ikut, ujung dinding yang bertumpu di badan dinding `old` ikut,
 * begitu juga sudut lantai/plafon/atap di dekatnya. Entitas dalam `skip` tidak disentuh.
 */
export function moveJoints(tx: Tx, level: Id, moves: { from: Vec2; to: Vec2 }[], skip: ReadonlySet<Id>, bodies: { old: Wall; now: Wall }[] = []): void {
  const target = (p: Vec2): Vec2 | null => {
    const m = moves.find((x) => near(x.from, p));
    if (m) return m.to;
    for (const { old, now } of bodies) {
      if (Math.abs(old.bulge) > 1e-3) continue;
      const c = closestOnSegment(p, old.a, old.b);
      if (c.dist < 0.004) return mm2(lerp2(now.a, now.b, c.t));
    }
    return null;
  };
  for (const w of values(tx.doc.walls)) {
    if (w.level !== level || skip.has(w.id)) continue;
    const a = target(w.a) ?? w.a, b = target(w.b) ?? w.b;
    if (a === w.a && b === w.b) continue;
    const n = { ...w, a, b };
    tx.put('walls', n);
    followWall(tx, w, n);
  }
  const corner = (p: Vec2): Vec2 => {
    const m = moves.filter((x) => dist(x.from, p) < 0.16).sort((x, y) => dist(x.from, p) - dist(y.from, p))[0];
    return m ? mm2(add(p, sub(m.to, m.from))) : p;
  };
  const poly = (l: Vec2[]) => { const q = l.map(corner); return q.some((p, i) => p !== l[i]) ? q : null; };
  for (const s of values(tx.doc.slabs)) {
    if (s.level !== level || skip.has(s.id) || !['floor', 'ceiling', 'foundation'].includes(s.kind)) continue;
    const q = poly(s.polygon);
    if (q) tx.patch('slabs', s.id, { polygon: q });
  }
  for (const r of values(tx.doc.roofs)) {
    if (r.level !== level || skip.has(r.id)) continue;
    const q = poly(r.polygon);
    if (q) tx.patch('roofs', r.id, { polygon: q });
  }
}

/* ---------------------------------------------------------------- selubung */

/** Tapak luar bangunan di satu lantai: gabungan ruang dan dinding (dengan tebalnya). only membatasi dinding yang dihitung. */
export function envelope(doc: HouseDoc, rooms: Room[], level: Id, only?: ReadonlySet<Id>): Vec2[][] {
  const polys = rooms.filter((r) => r.level === level).map((r) => r.polygon);
  if (!polys.length) return [];
  for (const w of values(doc.walls)) {
    if (w.level !== level || w.kind === 'fence' || (only && !only.has(w.id))) continue;
    const p = wallPath(w), h = w.thickness / 2;
    for (let i = 1; i < p.length; i++) {
      const d = mul(norm(sub(p[i], p[i - 1])), h), n: Vec2 = [-d[1], d[0]], a = sub(p[i - 1], d), b = add(p[i], d);
      polys.push([add(a, n), add(b, n), sub(b, n), sub(a, n)]);
    }
  }
  return union(polys).map((r) => r.polygon).filter((p) => area(p) > 0.5);
}
export function wallTop(doc: HouseDoc, level: Id, poly: Vec2[]): number | null {
  const tops = values(doc.walls).filter((w) => w.level === level && w.kind !== 'fence' && pointInPolygon(lerp2(w.a, w.b, 0.5), poly)).map((w) => w.base + w.height);
  return tops.length ? mm(Math.max(...tops)) : null;
}
/** Arah nok: sejajar sisi terpanjang tapak. Vektornya [cos, sin] di bidang (x, z). */
export function ridgeOf(poly: Vec2[], type: Roof['type']): number {
  let best: Vec2 = [1, 0], L = 0;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], l = dist(p, q); if (l > L + 0.01) { L = l; best = norm(sub(q, p)); } });
  let r = Math.atan2(best[1], best[0]);
  if (type === 'shed') r += Math.PI / 2;
  return normAngle(type === 'shed' && Math.sin(r) < -0.01 ? r + Math.PI : r);
}
export function overlapsMostly(r: Roof, poly: Vec2[]): boolean { return overlapArea({ polygon: r.polygon, holes: [] }, poly) > 0.5 * area(r.polygon); }

/* ---------------------------------------------------------------- transformasi */

export function normAngle(r: number): number {
  const v = Math.atan2(Math.sin(r), Math.cos(r)), k = Math.round(v * 1e6) / 1e6;
  return (k <= -3.141592 ? Math.PI : k) + 0;
}
export interface Xform { f(p: Vec2): Vec2; rot: number }
export const translation = (d: Vec2): Xform => ({ f: (p) => mm2(add(p, d)), rot: 0 });
export const rotation = (c: Vec2, rot: number): Xform => ({ f: (p) => mm2(add(c, rotY(sub(p, c), rot))), rot });

/** Salinan entitas yang sudah dipindah/diputar. Bukaan mengikuti dindingnya, jadi tidak berubah. */
export function transformed<K extends Kind>(kind: K, e0: EntityMap[K], x: Xform): EntityMap[K] {
  const f = x.f, at3 = (p: Vec3): Vec3 => { const q = f([p[0], p[2]]); return [q[0], p[1], q[1]]; };
  const go = (): EntityMap[Kind] => {
    switch (kind) {
      case 'walls': { const e = e0 as Wall; return { ...e, a: f(e.a), b: f(e.b) }; }
      case 'beams': { const e = e0 as EntityMap['beams']; return { ...e, a: f(e.a), b: f(e.b) }; }
      case 'slabs': { const e = e0 as Slab; return { ...e, polygon: e.polygon.map(f), holes: e.holes.map((h) => h.map(f)) }; }
      case 'roofs': { const e = e0 as Roof; return { ...e, polygon: e.polygon.map(f), ridge: normAngle(e.ridge - x.rot) }; }
      case 'stairs': { const e = e0 as Stair; return { ...e, pos: f(e.pos), rot: normAngle(e.rot + x.rot) }; }
      case 'railings': { const e = e0 as EntityMap['railings']; return { ...e, path: e.path.map(f) }; }
      case 'columns': {
        const e = e0 as EntityMap['columns'], swap = Math.abs(Math.round(x.rot / (Math.PI / 2))) % 2 === 1;
        return { ...e, pos: f(e.pos), size: swap ? [e.size[1], e.size[0]] : e.size };
      }
      case 'items': { const e = e0 as Item; return { ...e, pos: at3(e.pos), rot: normAngle(e.rot + x.rot) }; }
      case 'utilities': { const e = e0 as EntityMap['utilities']; return { ...e, path: e.path.map(at3) }; }
      default: return e0;
    }
  };
  return go() as EntityMap[K];
}

/** Pilihan + turunan yang ikut bergerak: benda di dinding terpilih dan benda di atas furnitur terpilih. */
export function withFollowers(doc: HouseDoc, refs: Ref[]): Ref[] {
  const out = [...refs], has = new Set(refs.map((r) => `${r.kind}:${r.id}`));
  for (let k = 0; k < out.length; k++) {
    const r = out[k];
    if (r.kind !== 'walls' && r.kind !== 'items') continue;
    for (const i of values(doc.items)) {
      if ((r.kind === 'walls' ? i.wall : i.parent) !== r.id || has.has(`items:${i.id}`)) continue;
      has.add(`items:${i.id}`); out.push({ kind: 'items', id: i.id });
    }
  }
  return out;
}

/** Ujung jalur utilitas mengikuti benda yang berpindah. */
export function followUtilities(tx: Tx, before: Item, after: Item, skip: ReadonlySet<Id>): void {
  const d: Vec3 = [after.pos[0] - before.pos[0], after.pos[1] - before.pos[1], after.pos[2] - before.pos[2]];
  for (const u of values(tx.doc.utilities)) {
    if (skip.has(u.id) || (u.from !== before.id && u.to !== before.id)) continue;
    const path = u.path.map((p) => [...p] as Vec3), n = path.length;
    const shift = (i: number, y: boolean) => { path[i] = [mm(path[i][0] + d[0]), mm(path[i][1] + (y ? d[1] : 0)), mm(path[i][2] + d[2])]; };
    const flat = (i: number, j: number) => Math.hypot(u.path[i][0] - u.path[j][0], u.path[i][2] - u.path[j][2]) < 1e-3;
    // bagian tegak di ujung ikut digeser agar tetap tegak
    if (u.from === before.id) { shift(0, true); if (n > 2 && flat(0, 1)) shift(1, false); }
    if (u.to === before.id) { shift(n - 1, true); if (n > 3 && flat(n - 1, n - 2)) shift(n - 2, false); }
    tx.patch('utilities', u.id, { path });
  }
}

/**
 * Pindah/putar pilihan. Dinding yang tidak terpilih tetapi tersambung ikut meregang (kecuali detach),
 * void tangga dipindah bersama tangganya.
 */
export function transformRefs(tx: Tx, refs: Ref[], x: Xform, detach = false): void {
  const doc = tx.doc, all = withFollowers(doc, refs), skip = new Set(all.map((r) => r.id));
  const stairs = all.filter((r) => r.kind === 'stairs').map((r) => doc.stairs[r.id]);
  for (const s of stairs) fillStairVoid(tx, s);
  const byLevel = new Map<Id, { moves: { from: Vec2; to: Vec2 }[]; bodies: { old: Wall; now: Wall }[] }>();
  for (const { kind, id } of all) {
    const e = (doc[kind] as Record<Id, EntityMap[Kind]>)[id];
    if (!e || kind === 'openings' || kind === 'levels') continue;
    const n = transformed(kind, e as Wall, x) as EntityMap[Kind];
    tx.put(kind as 'walls', n as Wall);
    if (kind === 'walls') {
      const old = e as Wall, now = n as Wall, g = byLevel.get(old.level) ?? { moves: [], bodies: [] };
      g.moves.push({ from: old.a, to: now.a }, { from: old.b, to: now.b }); g.bodies.push({ old, now });
      byLevel.set(old.level, g);
    } else if (kind === 'items') followUtilities(tx, e as Item, n as Item, skip);
  }
  if (!detach) for (const [level, g] of byLevel) moveJoints(tx, level, g.moves, skip, g.bodies);
  for (const s of stairs) cutStairVoid(tx, tx.doc.stairs[s.id]);
}

export function removeRefs(tx: Tx, refs: Ref[]): void {
  for (const r of refs) {
    if (r.kind === 'stairs' && tx.doc.stairs[r.id]) fillStairVoid(tx, tx.doc.stairs[r.id]);
    tx.remove(r.kind, r.id);
  }
}

/** Ganti material satu ruang pada pelat yang melintasi beberapa ruang: pelat dibelah di batas ruang. */
export function paintSlabRegion(tx: Tx, s: Slab, clip: Vec2[], mat: Id): void {
  const inside = overlapArea(s, clip);
  if (inside < 0.01) return;
  const rim = clip.reduce((l, p, i) => l + dist(p, clip[(i + 1) % clip.length]), 0) * 0.2;   // pinggiran di bawah dinding
  if (regionArea(s) - inside < rim) { tx.patch('slabs', s.id, { mat }); return; }
  const cut = intersection(s, clip);
  writeRegions(tx, s, difference(s, clip));
  for (const r of cut) tx.put('slabs', { ...s, id: newId('s'), mat, polygon: r.polygon, holes: r.holes });
}