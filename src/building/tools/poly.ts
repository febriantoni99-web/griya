/**
 * Operasi himpunan poligon (gabung, potong, irisan) untuk pelat, void dan selubung atap.
 * Cara kerja: semua ruas dipecah di titik potongnya, lalu sebuah ruas dipertahankan hanya bila tepat satu
 * sisinya berada di dalam hasil. Karena itu ruas yang berimpit (kasus umum pada denah) tidak perlu cabang khusus.
 */
import type { Vec2 } from '../../contracts';
import { add, closestOnSegment, cross, dist, dot, mul, norm, pointInPolygon, segmentHit, signedArea, sub } from '../geometry';

export interface Region { polygon: Vec2[]; holes: Vec2[][] }

/** Bulatkan ke milimeter, tanpa -0 */
export const mm = (v: number): number => Math.round(v * 1000) / 1000 + 0;
export const mm2 = (p: Vec2): Vec2 => [mm(p[0]), mm(p[1])];

const PROBE = 4e-4, TOL = 1e-4;
const key = (p: Vec2) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;

export const inRegion = (p: Vec2, r: Region): boolean => pointInPolygon(p, r.polygon) && !r.holes.some((h) => pointInPolygon(p, h));
export const regionArea = (r: Region): number => Math.abs(signedArea(r.polygon)) - r.holes.reduce((s, h) => s + Math.abs(signedArea(h)), 0);

/** Buang titik ganda dan titik yang segaris. */
export function simplify(p: Vec2[]): Vec2[] {
  const q = p.map(mm2);
  for (let i = 0; i < q.length && q.length > 2;) {
    const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length];
    const u = sub(b, a), v = sub(c, b);
    if (dist(a, b) < 1e-3 || (dist(a, c) > 1e-3 && closestOnSegment(b, a, c).dist < 6e-4 && dot(u, v) > 0)) { q.splice(i, 1); i = Math.max(0, i - 1); } else i++;
  }
  return q;
}

/** Tidak ada sisi yang saling memotong */
export function isSimple(p: Vec2[]): boolean {
  const n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segmentHit(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return false;
  }
  return n >= 3;
}

function overlay(rings: Vec2[][], inside: (p: Vec2) => boolean, minArea = 0.004): Region[] {
  const raw: [Vec2, Vec2][] = [];
  for (const r of rings) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (dist(p, q) > TOL) raw.push([p, q]); });

  const out = new Map<string, Vec2[]>(), at = new Map<string, Vec2>(), seen = new Set<string>();
  for (const [a, b] of raw) {
    const cuts: { t: number; p: Vec2 }[] = [{ t: 0, p: a }, { t: 1, p: b }];
    for (const [c, d] of raw) {
      if (a === c && b === d) continue;
      const h = segmentHit(a, b, c, d);
      if (h) cuts.push({ t: h.t, p: h.point });
      for (const v of [c, d]) { const k = closestOnSegment(v, a, b); if (k.dist < TOL) cuts.push({ t: k.t, p: v }); }
    }
    cuts.sort((x, y) => x.t - y.t);
    for (let i = 1; i < cuts.length; i++) {
      let p = cuts[i - 1].p, q = cuts[i].p;
      const kp = key(p), kq = key(q);
      if (kp === kq) continue;
      const id = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const d = norm(sub(q, p)), n: Vec2 = [-d[1] * PROBE, d[0] * PROBE], m = mul(add(p, q), 0.5);
      const l = inside(add(m, n)), r = inside(sub(m, n));
      if (l === r) continue;
      if (r) [p, q] = [q, p];                       // bagian dalam selalu di sisi yang sama
      const k = key(p);
      at.set(k, p); at.set(key(q), q);
      out.set(k, [...(out.get(k) ?? []), q]);
    }
  }

  const loops: Vec2[][] = [];
  for (const [k0, list] of out) while (list.length) {
    const loop: Vec2[] = [at.get(k0)!];
    let prev = loop[0], cur = list.pop()!;
    for (let guard = 0; key(cur) !== k0 && guard < 20000; guard++) {
      loop.push(cur);
      const next = out.get(key(cur));
      if (!next?.length) break;
      const din = sub(cur, prev);
      let bi = 0, ba = -Infinity;
      next.forEach((q, i) => { const o = sub(q, cur), ang = Math.atan2(cross(din, o), dot(din, o)); if (ang > ba) { ba = ang; bi = i; } });
      prev = cur; cur = next.splice(bi, 1)[0];
    }
    const s = simplify(loop);
    if (s.length >= 3 && Math.abs(signedArea(s)) > minArea) loops.push(s);
  }

  const res: Region[] = loops.filter((l) => signedArea(l) > 0).map((polygon) => ({ polygon, holes: [] }));
  for (const h of loops.filter((l) => signedArea(l) < 0)) {
    const d = norm(sub(h[1], h[0])), probe = add(mul(add(h[0], h[1]), 0.5), [-d[1] * PROBE * 3, d[0] * PROBE * 3]);
    const host = res.filter((r) => pointInPolygon(probe, r.polygon)).sort((a, b) => signedArea(a.polygon) - signedArea(b.polygon))[0];
    host?.holes.push(h);
  }
  return res;
}

const ringsOf = (r: Region) => [r.polygon, ...r.holes];

export function union(polys: Vec2[][]): Region[] {
  return overlay(polys, (p) => polys.some((q) => pointInPolygon(p, q)));
}
export function difference(r: Region, clip: Vec2[]): Region[] {
  return overlay([...ringsOf(r), clip], (p) => inRegion(p, r) && !pointInPolygon(p, clip));
}
export function intersection(r: Region, clip: Vec2[]): Region[] {
  return overlay([...ringsOf(r), clip], (p) => inRegion(p, r) && pointInPolygon(p, clip));
}
export function overlapArea(r: Region, clip: Vec2[]): number {
  return intersection(r, clip).reduce((s, x) => s + regionArea(x), 0);
}
