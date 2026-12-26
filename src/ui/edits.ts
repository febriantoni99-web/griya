/** Perubahan dokumen yang butuh logika lebih dari satu patch. Murni: hanya memakai Tx. */
import type { Id, Item, Vec2, Wall } from '../contracts';
import { add, closestOnSegment, closestOnWall, cross, dist, mul, norm, rotY, sub, wallLength, wallMount } from '../building/geometry';
import type { Tx } from '../building/store';

const same = (a: Vec2, b: Vec2, tol = 0.02): boolean => dist(a, b) < tol;

/**
 * Ubah panjang dinding dengan ujung `a` tetap. Dinding tegak lurus yang tersambung di `b` ikut bergeser
 * (dan dinding sejajar di ujungnya memanjang), sehingga ruang persegi tetap persegi. Bila rangkaian itu kembali
 * ke `a`, hanya sudut `b` yang dipindah.
 */
export function resizeWall(tx: Tx, id: Id, length: number): void {
  const w = tx.doc.walls[id];
  const cur = wallLength(w), dir = norm(sub(w.b, w.a)), d = mul(dir, dist(w.a, w.b) * (length / cur - 1));
  const peers = Object.values(tx.doc.walls).filter((q) => q.level === w.level && q.id !== id);
  let moved: Vec2[] = [w.b];
  const has = (p: Vec2) => moved.some((m) => same(m, p));
  for (let grew = true; grew;) {
    grew = false;
    for (const q of peers) {
      if (Math.abs(cross(norm(sub(q.b, q.a)), dir)) < 0.35) continue;      // sejajar: cukup memanjang
      if (has(q.a) !== has(q.b)) { moved.push(has(q.a) ? q.b : q.a); grew = true; }
      // sambungan T: dinding lain yang berujung di tengah dinding yang bergeser
      if (has(q.a) && has(q.b)) for (const p of peers) for (const e of [p.a, p.b]) if (p !== q && !has(e) && closestOnSegment(e, q.a, q.b).dist < 0.12) { moved.push(e); grew = true; }
    }
  }
  if (has(w.a)) moved = [w.b];
  const shift = (p: Vec2): Vec2 => (has(p) ? add(p, d) : p);
  tx.patch('walls', id, { b: add(w.b, d) });
  for (const q of peers) {
    const a = shift(q.a), b = shift(q.b);
    if (a === q.a && b === q.b) continue;
    tx.patch('walls', q.id, { a, b });
    if (a !== q.a && b !== q.b) for (const i of Object.values(tx.doc.items)) if (i.wall === q.id) tx.patch('items', i.id, { pos: [i.pos[0] + d[0], i.pos[1], i.pos[2] + d[1]] });
  }
  for (const kind of ['slabs', 'roofs'] as const) {
    for (const s of Object.values(tx.doc[kind]) as { id: Id; level: Id; polygon: Vec2[] }[]) {
      if (s.level !== w.level) continue;
      const near = (p: Vec2): Vec2 => (moved.some((m) => same(m, p, 0.16)) ? add(p, d) : p);
      const polygon = s.polygon.map(near);
      if (polygon.some((p, i) => p !== s.polygon[i])) tx.patch(kind, s.id, { polygon });
    }
  }
  // bukaan tetap berada di dalam dinding
  for (const o of Object.values(tx.doc.openings)) {
    if (o.wall !== id) continue;
    const at = Math.min(o.at, length - o.width / 2 - 0.05);
    if (at !== o.at && at > o.width / 2) tx.patch('openings', o.id, { at });
  }
}

/** Pindah/putar item bersama benda yang diletakkan di atasnya. */
export function moveItem(tx: Tx, it: Item, next: { pos?: Item['pos']; rot?: number }): void {
  const pos = next.pos ?? it.pos, rot = next.rot ?? it.rot;
  for (const c of Object.values(tx.doc.items)) {
    if (c.parent !== it.id) continue;
    const [x, z] = rotY([c.pos[0] - it.pos[0], c.pos[2] - it.pos[2]], rot - it.rot);
    moveItem(tx, c, { pos: [pos[0] + x, c.pos[1] + pos[1] - it.pos[1], pos[2] + z], rot: c.rot + rot - it.rot });
  }
  tx.patch('items', it.id, { pos, rot });
}

export function mountInfo(w: Wall, it: Item): { s: number; side: 'A' | 'B' } {
  const c = closestOnWall(w, [it.pos[0], it.pos[2]]);
  return { s: c.s, side: c.side };
}
export function slideOnWall(tx: Tx, w: Wall, it: Item, s: number, side: 'A' | 'B'): void {
  const m = wallMount(w, Math.max(0, Math.min(wallLength(w), s)), side);
  tx.patch('items', it.id, { pos: [m.pos[0], it.pos[1], m.pos[1]], rot: m.rot });
}

/** Tinggi plafon satu lantai: dinding setinggi plafon, plafon, atap, dan lantai di atasnya ikut. */
export function setLevelHeight(tx: Tx, id: Id, height: number): void {
  const lv = tx.doc.levels[id], d = height - lv.height;
  const near = (v: number) => Math.abs(v - lv.height) < 0.02;
  for (const w of Object.values(tx.doc.walls)) if (w.level === id && near(w.height)) tx.patch('walls', w.id, { height });
  for (const c of Object.values(tx.doc.columns)) if (c.level === id && near(c.height)) tx.patch('columns', c.id, { height });
  for (const s of Object.values(tx.doc.slabs)) if (s.level === id && s.kind === 'ceiling') tx.patch('slabs', s.id, { offset: s.offset + d });
  for (const r of Object.values(tx.doc.roofs)) if (r.level === id) tx.patch('roofs', r.id, { offset: r.offset + d });
  for (const l of Object.values(tx.doc.levels)) if (l.elevation > lv.elevation + 0.01) tx.patch('levels', l.id, { elevation: l.elevation + d });
  tx.patch('levels', id, { height });
}
