/** Pelat, plafon, dek, jalan setapak, rumput, fondasi dan kolam (dokumen -> mesh murni). */
import type { Slab, Vec2 } from '../../contracts';
import { dist, dot, leftOf, lerp2, mul, norm, pointInPolygon, segmentHit, signedArea, sub } from '../geometry';
import { MeshBuilder, SIDE, v3, type Part } from './builder';
import { cleanPolygon, holesInside, offsetPolygon, subtractConvex, triangles, triangulateKeep } from './poly';

/** Tinggi mutlak minimum permukaan luar supaya tidak berebut kedalaman dengan medan di y = 0. */
const LIFT: Partial<Record<Slab['kind'], number>> = { lawn: 0.012, water: 0.016, path: 0.022, deck: 0.03, foundation: 0.026, floor: 0.034 };

/** Permukaan atas pelat relatif lantai, setelah penyesuaian terhadap medan. */
export function slabTop(s: Slab, elevation: number): number {
  const lift = LIFT[s.kind], y = s.offset + elevation;
  return lift !== undefined && y > -0.02 && y < lift ? lift - elevation : s.offset;
}

export function slabParts(s: Slab, elevation: number, siblings: Slab[] = []): Part[] {
  const b = new MeshBuilder();
  const poly0 = cleanPolygon(s.polygon);
  if (poly0.length < 3 || Math.abs(signedArea(poly0)) < 1e-4) return [];
  const holes = s.holes.map(cleanPolygon).filter((h) => h.length > 2 && Math.abs(signedArea(h)) > 1e-4);
  const ceil = s.kind === 'ceiling';
  const y1 = ceil ? s.offset + s.thickness : slabTop(s, elevation), y0 = ceil ? s.offset : y1 - Math.max(0.01, s.thickness);
  const top = ceil ? s.matSide : s.mat, bottom = ceil ? s.mat : s.matSide;
  // Tepi lantai yang sebidang muka luar dinding ditarik 2 mm; tepi yang bersambung dengan pelat lain tetap.
  const poly = s.kind === 'floor' || ceil || s.kind === 'foundation' ? offsetPolygon(poly0, edgesFree(poly0, siblings.filter((o) => o.id !== s.id && o.kind === s.kind)).map((f) => (f ? -0.002 : 0))) : poly0;

  let tris: Vec2[][];
  const walls: [Vec2, Vec2, Vec2][] = [];
  const edges = (p: Vec2[], out: number) => p.map((a, i) => { const c = p[(i + 1) % p.length]; return [a, c, mul(leftOf(norm(sub(c, a))), out)] as [Vec2, Vec2, Vec2]; });
  if (holesInside(poly, holes)) {
    tris = triangulateKeep(poly, holes);
    walls.push(...edges(poly, 1), ...holes.flatMap((h) => edges(h, -1)));
  } else {
    // void yang melewati tepi atau saling tumpang tindih: potong segitiga demi segitiga
    tris = triangles(poly);
    for (const h of holes) for (const t of triangles(h)) tris = tris.flatMap((p) => subtractConvex(p, t));
    for (const e of edges(poly, 1)) walls.push(...splitEdge(e, holes).filter(([m]) => !holes.some((h) => pointInPolygon(m, h))).map(([, e2]) => e2));
    holes.forEach((h, i) => {
      for (const e of edges(h, -1)) walls.push(...splitEdge(e, [poly, ...holes.filter((_, j) => j !== i)])
        .filter(([m]) => pointInPolygon(m, poly) && !holes.some((k, j) => j !== i && pointInPolygon(m, k))).map(([, e2]) => e2));
    });
  }
  b.side = SIDE.top; b.flat(top, tris, y1, true);
  b.side = SIDE.bottom; b.flat(bottom, tris, y0, false);
  b.side = SIDE.none;
  let u = 0;
  for (const [a, c, n] of walls) { b.upright(s.matSide, a, c, y0, y0, y1, y1, n, u); u += dist(a, c); }
  return b.build();
}

/** Sisi yang tidak berimpit dengan sisi pelat tetangga */
function edgesFree(poly: Vec2[], others: Slab[]): boolean[] {
  return poly.map((a, i) => {
    const c = poly[(i + 1) % poly.length], d = norm(sub(c, a)), L = dist(a, c);
    return !others.some((o) => o.polygon.some((p, j) => {
      const q = o.polygon[(j + 1) % o.polygon.length], off = (v: Vec2) => Math.abs(dot(sub(v, a), leftOf(d)));
      if (off(p) > 0.01 || off(q) > 0.01) return false;
      const t0 = dot(sub(p, a), d), t1 = dot(sub(q, a), d);
      return Math.min(L, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)) > 0.01;
    }));
  });
}
/** Pecah tepi di titik potong dengan poligon lain; hasil [titik tengah, tepi] */
function splitEdge([a, c, n]: [Vec2, Vec2, Vec2], polys: Vec2[][]): [Vec2, [Vec2, Vec2, Vec2]][] {
  const ts = [0, 1];
  for (const p of polys) p.forEach((q, i) => { const h = segmentHit(a, c, q, p[(i + 1) % p.length]); if (h) ts.push(Math.max(0, Math.min(1, h.t))); });
  ts.sort((x, y) => x - y);
  return ts.slice(1).flatMap((t, i) => (t - ts[i] < 1e-5 ? [] : [[lerp2(a, c, (t + ts[i]) / 2), [lerp2(a, c, ts[i]), lerp2(a, c, t), n]] as [Vec2, [Vec2, Vec2, Vec2]]]));
}

/* ------------------------------------------------------------------ kolam */

export interface PoolMesh {
  rim: Part[];                 // bibir dan cangkang luar, digambar biasa
  basin: Part[];               // dinding dan dasar bagian dalam
  water: Part[];
  mouth: Vec2[]; plane: number; // mulut kolam dan tinggi bidangnya (relatif lantai)
}
export function poolParts(s: Slab, elevation: number): PoolMesh | null {
  const outer = cleanPolygon(s.polygon);
  if (outer.length < 3) return null;
  const A = signedArea(outer), rimW = Math.min(0.25, Math.sqrt(A) * 0.12);
  let mouth = offsetPolygon(outer, -rimW);
  if (signedArea(mouth) < A * 0.25 || !mouth.every((p) => pointInPolygon(p, outer))) mouth = outer;
  const y = s.offset + elevation > -0.05 && s.offset + elevation < 0.03 ? 0.03 - elevation : s.offset;
  const depth = Math.max(0.25, s.thickness), lip = y + 0.03, floor = y - depth, level = y - Math.min(0.12, depth * 0.3);
  const rim = new MeshBuilder(), basin = new MeshBuilder(), water = new MeshBuilder();
  const edge = (p: Vec2[], i: number): [Vec2, Vec2, Vec2] => { const c = p[(i + 1) % p.length]; return [p[i], c, leftOf(norm(sub(c, p[i])))]; };
  rim.side = SIDE.top;
  if (mouth !== outer) for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length, uv = (p: Vec2): Vec2 => [p[0], -p[1]];
    rim.quad(s.matSide, v3(outer[i], lip), v3(outer[j], lip), v3(mouth[j], lip), v3(mouth[i], lip), [0, 1, 0], uv(outer[i]), uv(outer[j]), uv(mouth[j]), uv(mouth[i]));
  }
  rim.side = SIDE.none;
  const raised = floor + elevation > 0.05, base = raised ? floor - 0.12 : Math.max(floor, -elevation - 0.05);
  outer.forEach((_, i) => { const [a, c, n] = edge(outer, i); rim.upright(s.matSide, a, c, base, base, lip, lip, n); });
  if (raised) rim.flat(s.matSide, triangles(outer), floor - 0.12, false);
  let u = 0;
  mouth.forEach((_, i) => {
    const [a, c, n] = edge(mouth, i), m = mul(n, -1);
    basin.upright(s.mat, a, c, floor, floor, lip, lip, m, u); u += dist(a, c);
  });
  basin.side = SIDE.top;
  const t = triangulateKeep(mouth);
  basin.flat(s.mat, t, floor, true);
  water.side = SIDE.top; water.flat('air', t, level, true);
  return { rim: rim.build(), basin: basin.build(), water: water.build(), mouth, plane: lip };
}
