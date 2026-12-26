/**
 * Pemeriksa rumah contoh yang berdiri sendiri (tidak memakai validate.ts/nav.ts, supaya menjadi pembanding).
 * Metadata dibaca langsung dari assets/metadata/<pack>/<id>.json.
 */
import { readFileSync, readdirSync } from 'node:fs';
import type { AssetMeta, HouseDoc, Id, Manifest, MaterialMeta, Vec2 } from '../src/contracts';
import { add, closestOnSegment, convexOverlap, dist, interactionWorld, itemColliders, mul, openingTransform, pointInPolygon, rectPoly, rotY, stairLayout, sub, wallAt, wallLength } from '../src/building/geometry';
import materials from '../scripts/blender/materials.json';

const ROOT = 'assets/metadata', A = new Map<Id, AssetMeta>();
for (const pack of readdirSync(ROOT, { withFileTypes: true })) {
  if (!pack.isDirectory() || pack.name.startsWith('_')) continue;
  for (const f of readdirSync(`${ROOT}/${pack.name}`)) if (f.endsWith('.json')) { const m = JSON.parse(readFileSync(`${ROOT}/${pack.name}/${f}`, 'utf8')) as AssetMeta; A.set(m.id, m); }
}
// pivot dan kotak daun hanya ada di manifest (ditambahkan build-manifest.mjs dari GLB)
for (const m of (JSON.parse(readFileSync(`${ROOT}/manifest.json`, 'utf8')) as Manifest).assets) { const a = A.get(m.id); if (a) a.movingParts = m.movingParts; }
/** Aset yang berkas metadatanya benar-benar ada. */
export const cataloged: ReadonlySet<Id> = new Set(A.keys());

const M = new Map((materials as unknown as MaterialMeta[]).map((m) => [m.id, m]));
export const realLib = { asset: (id: Id) => A.get(id), materialMeta: (id: Id) => M.get(id) };

interface Solid { poly: Vec2[]; y0: number; y1: number; what: string; item?: Id }
const RADIUS = 0.22, CELL = 0.05;

function wallSolids(doc: HouseDoc): (Solid & { level: Id; id: Id })[] {
  const out: (Solid & { level: Id; id: Id })[] = [];
  for (const w of Object.values(doc.walls)) {
    const base = doc.levels[w.level].elevation + w.base, L = wallLength(w);
    const piece = (s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3) return;
      const p = wallAt(w, s0), q = wallAt(w, s1), n = mul(p.left, w.thickness / 2);
      out.push({ poly: [add(p.pos, n), add(q.pos, n), sub(q.pos, n), sub(p.pos, n)], y0: base + y0, y1: base + y1, what: `dinding ${w.id}`, id: w.id, level: w.level });
    };
    let s = 0;
    for (const o of Object.values(doc.openings).filter((k) => k.wall === w.id).sort((a, b) => a.at - b.at)) {
      const a = o.at - o.width / 2, b = o.at + o.width / 2;
      piece(s, a, 0, w.height); piece(a, b, 0, o.sill); piece(a, b, o.sill + o.height, w.height);
      s = b;
    }
    piece(s, L, 0, w.height);
  }
  return out;
}

/** Jarak bebas (m, paling jauh 1,2) dari kedua sisi panjang ranjang ke dinding atau benda terdekat, di jalur 0,6 m tempat orang naik ke ranjang. */
export function bedSides(doc: HouseDoc, id: Id, lib = realLib): number[] {
  const bed = doc.items[id], m = lib.asset(bed.asset)!, y = doc.levels[bed.level].elevation, half = m.dims[0] / 2;
  const others = [...wallSolids(doc), ...Object.values(doc.items).filter((i) => i.id !== id).flatMap((i) => itemColliders(i, lib.asset(i.asset)!, doc.levels[i.level].elevation))].filter((s) => s.y0 < y + 1.7 && s.y1 > y + 0.12);
  return m.interactionPoints.map((p) => {
    const k = Math.sign(p.approach[0]), z = p.approach[2];
    for (let d = 0; d < 1.2; d += 0.01) {
      const lane = rectPoly(Math.min(k * half, k * (half + d + 0.01)), z - 0.3, Math.max(k * half, k * (half + d + 0.01)), z + 0.3).map((q) => add([bed.pos[0], bed.pos[2]], rotY(q, bed.rot)));
      if (others.some((s) => convexOverlap(lane, s.poly, 1e-4))) return d;
    }
    return 1.2;
  });
}

/** Semua cacat yang ditemukan, sebagai teks. Kosong = rumah layak. */
export function inspect(doc: HouseDoc, lib = realLib): { problems: string[]; reach(level: Id, p: Vec2): boolean } {
  const bad: string[] = [], items = Object.values(doc.items), name = (id: Id) => `${doc.items[id].asset}(${id})`;
  const lvY = (id: Id) => doc.levels[id].elevation;
  const need = (id: Id): AssetMeta => { const m = lib.asset(id); if (!m) throw new Error(`aset ${id} tidak ada`); return m; };

  /* bukaan di dalam dinding dan tidak bertumpuk */
  for (const w of Object.values(doc.walls)) {
    const list = Object.values(doc.openings).filter((o) => o.wall === w.id).sort((a, b) => a.at - b.at), L = wallLength(w);
    list.forEach((o, i) => {
      if (o.at - o.width / 2 < 0.04 || o.at + o.width / 2 > L - 0.04 || o.sill + o.height > w.height + 1e-6) bad.push(`bukaan ${o.asset} ${o.id} keluar dari dinding ${w.id}`);
      if (list.slice(0, i).some((p) => p.at + p.width / 2 > o.at - o.width / 2 && p.sill < o.sill + o.height && o.sill < p.sill + p.height)) bad.push(`bukaan ${o.id} bertumpuk`);
      if (o.asset) { const k = need(o.asset).opening!; if (Math.abs(k.width - o.width) > 1e-3 || Math.abs(k.height - o.height) > 1e-3) bad.push(`ukuran bukaan ${o.asset} ${o.width}x${o.height} tidak sama dengan aset`); }
    });
  }

  /* benda */
  const solids: (Solid & { level: Id; item: Id })[] = items.flatMap((i) => itemColliders(i, need(i.asset), lvY(i.level)).map((c) => ({ ...c, what: name(i.id), item: i.id, level: i.level })));
  const walls = wallSolids(doc), hitY = (a: Solid, b: Solid) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.012;
  const seen = new Set<string>(), report = (s: string) => { if (!seen.has(s)) { seen.add(s); bad.push(s); } };
  solids.forEach((a, k) => {
    for (const b of solids.slice(k + 1)) {
      if (a.item === b.item || doc.items[a.item].parent === b.item || doc.items[b.item].parent === a.item) continue;
      if (hitY(a, b) && convexOverlap(a.poly, b.poly, 0.012)) report(`${a.what} menembus ${b.what}`);
    }
    for (const w of walls) if (hitY(a, w) && convexOverlap(a.poly, w.poly, 0.015)) report(`${a.what} menembus ${w.what}`);
    if (a.poly.some(([x, z]) => x < 0 || z < 0 || x > doc.lot.width || z > doc.lot.depth)) report(`${a.what} keluar lahan`);
  });
  for (const i of items) {
    if (!i.wall) continue;
    const m = need(i.asset), w = doc.walls[i.wall], dir = wallAt(w, wallLength(w) / 2).dir, s = (i.pos[0] - w.a[0]) * dir[0] + (i.pos[2] - w.a[1]) * dir[1], y = lvY(i.level) + i.pos[1] - lvY(w.level) - w.base;
    for (const o of Object.values(doc.openings)) if (o.wall === w.id && Math.abs(o.at - s) < o.width / 2 + m.dims[0] / 2 && y < o.sill + o.height && y + m.dims[1] > o.sill) report(`${name(i.id)} menutupi bukaan ${o.id}`);
    if (s - m.dims[0] / 2 < -0.01 || s + m.dims[0] / 2 > wallLength(w) + 0.01) report(`${name(i.id)} melewati ujung dinding`);
  }

  /* tangga */
  const flights = Object.values(doc.stairs).map((s) => ({ s, lay: stairLayout(s, doc.levels[s.level], doc.levels[s.to]) }));
  const steps: (Solid & { level: Id })[] = flights.flatMap(({ s, lay }) => lay.treads.map((t) => ({ poly: t.poly, y0: lvY(s.level) + Math.max(0, t.y - 0.2), y1: lvY(s.level) + t.y, what: `tangga ${s.id}`, level: s.level })));
  for (const t of steps) {
    for (const a of solids) if (hitY(a, t) && convexOverlap(a.poly, t.poly, 0.012)) report(`${a.what} menembus ${t.what}`);
    for (const w of walls) if (hitY(w, t) && convexOverlap(w.poly, t.poly, 0.012)) report(`${t.what} menembus ${w.what}`);
    const c = mul(t.poly.reduce(add, [0, 0]), 1 / t.poly.length);
    for (const s of Object.values(doc.slabs)) {
      if (s.kind === 'lawn' || s.kind === 'path') continue;
      const top = lvY(s.level) + s.offset + (s.kind === 'ceiling' ? s.thickness : 0), low = top - s.thickness;
      if (low < t.y1 + 1.95 && top > t.y1 + 0.02 && pointInPolygon(c, s.polygon) && !s.holes.some((h) => pointInPolygon(c, h))) report(`kepala terbentur pelat ${s.id} di ${t.what}`);
    }
  }

  /* ayunan daun pintu */
  for (const o of Object.values(doc.openings)) {
    const m = o.asset ? need(o.asset) : null, hinges = m?.movingParts.filter((p) => p.type === 'hinge') ?? [];
    if (!m || o.sill > 0.05 || !hinges.length || /lipat/.test(m.id)) continue;
    const w = doc.walls[o.wall], t = openingTransform(w, o), leaf = hinges.length > 1 ? o.width / 2 : o.width, sides = hinges.length > 1 ? [-1, 1] : [o.mirror ? 1 : -1];
    for (const k of sides) {
      const pts: Vec2[] = [[k * o.width / 2, 0]];
      for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); pts.push([k * (o.width / 2 - leaf * Math.cos(a)), -leaf * Math.sin(a)]); }
      const poly = pts.map((p) => add(t.pos, rotY(p, t.rot))), y = lvY(w.level) + w.base, arc: Solid = { poly, y0: y + 0.03, y1: y + o.height, what: `ayunan ${m.id} ${o.id}` };
      for (const a of [...solids, ...steps]) if (hitY(a, arc) && convexOverlap(a.poly, poly, 0.012)) report(`${arc.what} terhalang ${a.what}`);
    }
  }

  /* jangkauan: isi banjir dari jalan, radius badan 0,22 m, naik turun paling tinggi 0,2 m per langkah */
  const nx = Math.round(doc.lot.width / CELL), nz = Math.round(doc.lot.depth / CELL), grids = new Map<Id, { h: Float32Array; seen: Uint8Array }>();
  const cell = (p: Vec2) => [Math.max(0, Math.min(nx - 1, Math.floor(p[0] / CELL))), Math.max(0, Math.min(nz - 1, Math.floor(p[1] / CELL)))];
  for (const l of Object.values(doc.levels)) {
    const h = new Float32Array(nx * nz).fill(l.index === 0 ? 0 : NaN);
    const each = (poly: Vec2[], grow: number, fn: (i: number, p: Vec2) => void) => {
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), [i0, j0] = cell([Math.min(...xs) - grow, Math.min(...zs) - grow]), [i1, j1] = cell([Math.max(...xs) + grow, Math.max(...zs) + grow]);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * nx + i, [(i + 0.5) * CELL, (j + 0.5) * CELL]);
    };
    const slabs = Object.values(doc.slabs).filter((s) => s.level === l.id && s.kind !== 'ceiling').sort((a, b) => a.offset - b.offset);
    for (const s of slabs) each(s.polygon, 0, (i, p) => { if (pointInPolygon(p, s.polygon)) h[i] = s.holes.some((k) => pointInPolygon(p, k)) ? NaN : l.elevation + s.offset; });
    const block = (poly: Vec2[]) => each(poly, RADIUS, (i, p) => {
      if (pointInPolygon(p, poly) || poly.some((q, k) => closestOnSegment(p, q, poly[(k + 1) % poly.length]).dist < RADIUS)) h[i] = NaN;
    });
    const y = l.elevation;
    for (const s of [...walls, ...solids, ...steps]) if (s.y0 < y + 1.6 && s.y1 > y + 0.12) block(s.poly);
    for (const c of Object.values(doc.columns)) if (c.level === l.id) block(rectPoly(c.pos[0] - c.size[0] / 2, c.pos[1] - c.size[1] / 2, c.pos[0] + c.size[0] / 2, c.pos[1] + c.size[1] / 2));
    for (const r of Object.values(doc.railings)) if (r.level === l.id) for (let k = 1; k < r.path.length; k++) block([r.path[k - 1], r.path[k], r.path[k]]);
    grids.set(l.id, { h, seen: new Uint8Array(nx * nz) });
  }
  const ground = Object.values(doc.levels).find((l) => l.index === 0)!, queue: [Id, number][] = [];
  const visit = (l: Id, i: number) => { const g = grids.get(l)!; if (!g.seen[i] && !Number.isNaN(g.h[i])) { g.seen[i] = 1; queue.push([l, i]); } };
  for (let i = 0; i < nx; i++) visit(ground.id, (nz - 1) * nx + i);
  const links = flights.flatMap(({ s, lay }) => {
    const [a, b] = [lay.bottom.pos, lay.top.pos].map((p) => { const [i, j] = cell(p); return j * nx + i; });
    if (Number.isNaN(grids.get(s.level)!.h[a])) report(`kaki tangga ${s.id} terhalang`);
    if (Number.isNaN(grids.get(s.to)!.h[b])) report(`puncak tangga ${s.id} terhalang`);
    return [[s.level, a, s.to, b], [s.to, b, s.level, a]] as [Id, number, Id, number][];
  });
  while (queue.length) {
    const [l, i] = queue.pop()!, g = grids.get(l)!, x = i % nx, z = (i - x) / nx;
    const go = (j: number) => { if (Math.abs(g.h[j] - g.h[i]) <= 0.2 + 1e-4) visit(l, j); };
    if (x) go(i - 1); if (x < nx - 1) go(i + 1); if (z) go(i - nx); if (z < nz - 1) go(i + nx);
    for (const [la, a, lb, b] of links) if (la === l && a === i) visit(lb, b);
  }
  const reach = (l: Id, p: Vec2) => {
    if (p[0] < 0 || p[1] < 0 || p[0] > doc.lot.width || p[1] > doc.lot.depth) return false;
    const [i, j] = cell(p), g = grids.get(l)!;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < nx && j + b < nz && g.seen[(j + b) * nx + i + a] && dist(p, [(i + a + 0.5) * CELL, (j + b + 0.5) * CELL]) < 0.06) return true;
    return false;
  };
  for (const i of items) for (const p of need(i.asset).interactionPoints) {
    const w = interactionWorld(i, p, lvY(i.level)).approach;
    if (!reach(i.level, [w[0], w[2]])) report(`${name(i.id)} titik ${p.id} tidak terjangkau di (${w[0].toFixed(2)}, ${w[2].toFixed(2)})`);
  }
  return { problems: bad, reach };
}
