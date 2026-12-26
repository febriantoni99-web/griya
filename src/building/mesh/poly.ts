/** Operasi poligon denah untuk mesher: triangulasi, geser sisi, potong konveks. */
import * as THREE from 'three';
import type { Vec2 } from '../../contracts';
import { add, dist, dot, leftOf, mul, norm, pointInPolygon, segmentHit, signedArea, sub } from '../geometry';

export const boxPoly = (c: Vec2, d: Vec2, hl: number, hw: number): Vec2[] => {
  const s = leftOf(d);
  return ([[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]] as Vec2[]).map(([x, y]) => add(c, add(mul(d, x), mul(s, y))));
};
export const circlePoly = (c: Vec2, r: number, seg: number, rz = r): Vec2[] =>
  Array.from({ length: seg }, (_, i) => [c[0] + r * Math.cos((i / seg) * 2 * Math.PI), c[1] + rz * Math.sin((i / seg) * 2 * Math.PI)] as Vec2);

/** Buang titik kembar dan samakan arah putar (signedArea > 0). */
export function cleanPolygon(p: Vec2[]): Vec2[] {
  const q = p.filter((v, i) => dist(v, p[(i + 1) % p.length]) > 1e-4);
  return signedArea(q) < 0 ? q.reverse() : q;
}

/** Segitiga (indeks). Lubang diindeks setelah kontur. */
export function triangulate(poly: Vec2[], holes: Vec2[][] = []): number[][] {
  if (poly.length < 3) return [];
  if (poly.length === 3 && !holes.length) return [[0, 1, 2]];
  const V = (p: Vec2) => new THREE.Vector2(p[0], p[1]);
  return THREE.ShapeUtils.triangulateShape(poly.map(V), holes.map((h) => h.map(V)));
}
export function triangles(poly: Vec2[], holes: Vec2[][] = []): Vec2[][] {
  const all = [...poly, ...holes.flat()];
  return triangulate(poly, holes).map((t) => t.map((i) => all[i]));
}

/** Geser tiap sisi keluar sejauh d (atau d[i]); titik sudut = perpotongan garis yang digeser. */
export function offsetPolygon(poly: Vec2[], d: number | number[]): Vec2[] {
  const n = poly.length, sg = signedArea(poly) > 0 ? 1 : -1;
  const at = (i: number) => (typeof d === 'number' ? d : d[i]);
  return poly.map((p, i) => {
    const h = (i + n - 1) % n;
    const n0 = mul(leftOf(norm(sub(p, poly[h]))), sg), n1 = mul(leftOf(norm(sub(poly[(i + 1) % n], p))), sg);
    const den = n0[0] * n1[1] - n0[1] * n1[0], k0 = at(h), k1 = at(i);
    if (Math.abs(den) < 1e-4) return add(p, mul(n1, Math.abs(k0) > Math.abs(k1) ? k0 : k1));
    return add(p, [(k0 * n1[1] - k1 * n0[1]) / den, (n0[0] * k1 - n1[0] * k0) / den]);
  });
}

/** Bagian poligon yang memenuhi n.p <= d */
export function clipHalf(poly: Vec2[], n: Vec2, d: number, eps = 1e-7): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = dot(a, n) - d, db = dot(b, n) - d;
    if (da <= eps) out.push(a);
    if ((da < -eps && db > eps) || (da > eps && db < -eps)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
/** Setengah bidang (normal keluar) dari poligon konveks */
export const halfPlanes = (clip: Vec2[]): { n: Vec2; d: number }[] => {
  const sg = signedArea(clip) > 0 ? 1 : -1;
  return clip.map((p, i) => { const n = norm(mul(leftOf(sub(clip[(i + 1) % clip.length], p)), sg)); return { n, d: dot(p, n) }; });
};
export const solidPoly = (p: Vec2[]): boolean => p.length > 2 && Math.abs(signedArea(p)) > 1e-7;
export function intersectConvex(a: Vec2[], b: Vec2[]): Vec2[] {
  let r = a;
  for (const h of halfPlanes(b)) { r = clipHalf(r, h.n, h.d); if (!solidPoly(r)) return []; }
  return r;
}
/** a dikurangi b, keduanya konveks -> potongan konveks */
export function subtractConvex(a: Vec2[], b: Vec2[]): Vec2[][] {
  if (!solidPoly(intersectConvex(a, b))) return [a];
  const out: Vec2[][] = [];
  let rest = a;
  for (const h of halfPlanes(b)) {
    const o = clipHalf(rest, [-h.n[0], -h.n[1]], -h.d);
    if (solidPoly(o)) out.push(o);
    rest = clipHalf(rest, h.n, h.d);
    if (!solidPoly(rest)) break;
  }
  return out;
}
export function isConvex(p: Vec2[]): boolean {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length];
    const k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(k) < 1e-9) continue;
    if (s && Math.sign(k) !== s) return false;
    s = Math.sign(k);
  }
  return true;
}
/** Apakah lubang seluruhnya di dalam poligon dan tidak saling bersentuhan */
export function holesInside(poly: Vec2[], holes: Vec2[][]): boolean {
  const hit = (a: Vec2[], b: Vec2[]) => a.some((p, i) => b.some((q, j) => segmentHit(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length])));
  return holes.every((h, i) => h.every((p) => pointInPolygon(p, poly)) && !hit(h, poly)
    && holes.every((k, j) => j <= i || (!hit(h, k) && !pointInPolygon(h[0], k) && !pointInPolygon(k[0], h))));
}

/** Seperti triangulate, tetapi titik kolinear yang dibuang earcut disisipkan kembali agar tepi mesh bertemu persis. */
export function triangulateKeep(poly: Vec2[], holes: Vec2[][] = []): Vec2[][] {
  const all = [...poly, ...holes.flat()], tris = triangulate(poly, holes), used = new Set(tris.flat());
  for (let i = 0; i < all.length; i++) {
    if (used.has(i)) continue;
    const p = all[i];
    search: for (let t = 0; t < tris.length; t++) for (let e = 0; e < 3; e++) {
      const a = tris[t][e], b = tris[t][(e + 1) % 3], c = tris[t][(e + 2) % 3], d = sub(all[b], all[a]), q = sub(p, all[a]), l = Math.hypot(d[0], d[1]);
      const k = dot(q, d) / (l * l);
      if (l < 1e-9 || k <= 1e-9 || k >= 1 - 1e-9 || Math.abs(d[0] * q[1] - d[1] * q[0]) / l > 1e-5) continue;
      tris.splice(t, 1, [a, i, c], [i, b, c]);
      used.add(i);
      break search;
    }
  }
  return tris.map((t) => t.map((i) => all[i]));
}