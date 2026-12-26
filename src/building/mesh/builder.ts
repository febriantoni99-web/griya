/** Penyusun mesh murni: mengumpulkan segitiga per material, tanpa WebGL. Bisa dijalankan di node. */
import * as THREE from 'three';
import type { Id, Vec2, Vec3 } from '../../contracts';
import { add, dist, dot, leftOf, mul, norm, signedArea, sub } from '../geometry';
import { boxPoly, offsetPolygon, triangulate } from './poly';

/** Kode sisi per segitiga, dipakai pick() */
export const SIDE = { none: 0, A: 1, B: 2, top: 3, bottom: 4 } as const;
export type SideCode = (typeof SIDE)[keyof typeof SIDE];

/** Potongan mesh satu material. `floor` = dasar potongan padat tempat verteks berada, untuk potongan cutaway. */
export interface Part {
  mat: Id;
  pos: Float32Array; nor: Float32Array; uv: Float32Array;
  side: Uint8Array;
  floor: Float32Array | null;
}

interface Buf { pos: number[]; nor: number[]; uv: number[]; side: number[]; floor: number[] }
const same = (a: Vec3, b: Vec3) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7 && Math.abs(a[2] - b[2]) < 1e-7;
export const v3 = (p: Vec2, y: number): Vec3 => [p[0], y, p[1]];
export const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross3 = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm3 = (a: Vec3): Vec3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const UP: Vec3 = [0, 1, 0], DOWN: Vec3 = [0, -1, 0];

export class MeshBuilder {
  private bufs = new Map<Id, Buf>();
  side: SideCode = SIDE.none;
  /** dasar potongan padat yang sedang ditulis */
  floor = -Infinity;
  constructor(private keepFloor = false) {}

  /** Segitiga dengan normal per verteks; urutan diputar otomatis agar searah normalnya. */
  tri(mat: Id, a: Vec3, b: Vec3, c: Vec3, na: Vec3, nb: Vec3, nc: Vec3, ua: Vec2, ub: Vec2, uc: Vec2): void {
    if (same(a, b) || same(b, c) || same(a, c)) return;
    const g = cross3(sub3(b, a), sub3(c, a));
    const flip = dot3(g, na) + dot3(g, nb) + dot3(g, nc) < 0;
    let f = this.bufs.get(mat);
    if (!f) this.bufs.set(mat, (f = { pos: [], nor: [], uv: [], side: [], floor: [] }));
    if (flip) { f.pos.push(...a, ...c, ...b); f.nor.push(...na, ...nc, ...nb); f.uv.push(...ua, ...uc, ...ub); }
    else { f.pos.push(...a, ...b, ...c); f.nor.push(...na, ...nb, ...nc); f.uv.push(...ua, ...ub, ...uc); }
    f.side.push(this.side);
    f.floor.push(this.floor, this.floor, this.floor);
  }
  /** Poligon konveks datar (kipas) dengan normal keluar n. */
  face(mat: Id, pts: Vec3[], n: Vec3, uv: (p: Vec3) => Vec2): void {
    for (let i = 2; i < pts.length; i++) this.tri(mat, pts[0], pts[i - 1], pts[i], n, n, n, uv(pts[0]), uv(pts[i - 1]), uv(pts[i]));
  }
  quad(mat: Id, a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3, ua: Vec2, ub: Vec2, uc: Vec2, ud: Vec2): void {
    this.tri(mat, a, b, c, n, n, n, ua, ub, uc);
    this.tri(mat, a, c, d, n, n, n, ua, uc, ud);
  }
  /** Bidang datar dari segitiga denah. UV = (x, -z) meter. */
  flat(mat: Id, tris: Vec2[][], y: number, up: boolean): void {
    for (const t of tris) this.face(mat, t.map((p) => v3(p, y)), up ? UP : DOWN, up ? (p) => [p[0], -p[2]] : (p) => [p[0], p[2]]);
  }
  /** Bidang tegak di atas segmen a-b. n2 = normal denah keluar. */
  upright(mat: Id, a: Vec2, b: Vec2, y0a: number, y0b: number, y1a: number, y1b: number, n2: Vec2, u0 = 0): void {
    const n: Vec3 = [n2[0], 0, n2[1]], l = dist(a, b), sg = dot(leftOf(sub(b, a)), n2) >= 0 ? -1 : 1;
    this.quad(mat, v3(a, y0a), v3(b, y0b), v3(b, y1b), v3(a, y1a), n, [sg * u0, y0a], [sg * (u0 + l), y0b], [sg * (u0 + l), y1b], [sg * u0, y1a]);
  }
  /** Prisma tegak dari poligon denah sederhana; bevel = pinggul kecil pada tepi atas. */
  prism(mat: Id, poly: Vec2[], y0: number, y1: number, opt: { top?: Id; bevel?: number; smooth?: boolean } = {}): void {
    const ccw = signedArea(poly) > 0, bv = opt.bevel ?? 0, n = poly.length;
    const out = poly.map((p, i) => norm(mul(leftOf(sub(poly[(i + 1) % n], p)), ccw ? 1 : -1)));
    const inner = bv ? offsetPolygon(poly, -bv) : poly;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = poly[i], b = poly[j], l = dist(a, b);
      if (l < 1e-6) continue;
      if (opt.smooth) {
        const na = norm(add(out[i], out[(i + n - 1) % n])), nb = norm(add(out[i], out[j]));
        const A: Vec3 = [na[0], 0, na[1]], B: Vec3 = [nb[0], 0, nb[1]];
        this.tri(mat, v3(a, y0), v3(b, y0), v3(b, y1 - bv), A, B, B, [u, y0], [u + l, y0], [u + l, y1]);
        this.tri(mat, v3(a, y0), v3(b, y1 - bv), v3(a, y1 - bv), A, B, A, [u, y0], [u + l, y1], [u, y1]);
      } else this.upright(mat, a, b, y0, y0, y1 - bv, y1 - bv, out[i], u);
      if (bv) {
        const k = Math.SQRT1_2, nn: Vec3 = [out[i][0] * k, k, out[i][1] * k];
        this.quad(opt.top ?? mat, v3(a, y1 - bv), v3(b, y1 - bv), v3(inner[j], y1), v3(inner[i], y1), nn, [u, y1 - bv], [u + l, y1 - bv], [u + l, y1], [u, y1]);
      }
      u += l;
    }
    const t = triangulate(poly);
    this.flat(opt.top ?? mat, t.map((q) => q.map((k) => inner[k])), y1, true);
    this.flat(mat, t.map((q) => q.map((k) => poly[k])), y0, false);
  }
  /** Balok tegak: pusat, arah sumbu panjang d, setengah panjang/lebar. */
  block(mat: Id, c: Vec2, d: Vec2, hl: number, hw: number, y0: number, y1: number, bevel = 0): void {
    this.prism(mat, boxPoly(c, d, hl, hw), y0, y1, { bevel });
  }
  /**
   * Sapuan profil (samping, atas) sepanjang jalur 3D. Penampang selalu tegak, siku di belokan denah,
   * sehingga pegangan tangga miring tersambung tanpa celah.
   */
  sweep(mat: Id, path: Vec3[], profile: Vec2[], opt: { smooth?: boolean } = {}): void {
    const pts = path.filter((p, i) => i === 0 || !same(p, path[i - 1]));
    if (pts.length < 2) return;
    const n = pts.length, m = profile.length, plan = pts.map((p) => [p[0], p[2]] as Vec2);
    const dirs: Vec2[] = [];
    for (let i = 0; i + 1 < n; i++) dirs.push(norm(sub(plan[i + 1], plan[i])));
    const sides = pts.map((_, i): Vec2 => {
      const l0 = leftOf(dirs[Math.max(0, i - 1)]), s = norm(add(l0, leftOf(dirs[Math.min(n - 2, i)])));
      return mul(s, 1 / Math.max(0.35, dot(s, l0)));
    });
    const secs = pts.map((p, i) => profile.map((q) => [p[0] + sides[i][0] * q[0], p[1] + q[1], p[2] + sides[i][1] * q[0]] as Vec3));
    const c: Vec2 = [profile.reduce((s, q) => s + q[0], 0) / m, profile.reduce((s, q) => s + q[1], 0) / m];
    let u = 0;
    for (let i = 0; i + 1 < n; i++) {
      const L = Math.hypot(...sub3(pts[i + 1], pts[i])), left = leftOf(dirs[i]);
      let w = 0;
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m, P = profile[j], Q = profile[k], wl = dist(P, Q);
        const a = secs[i][j], b = secs[i + 1][j], d = secs[i + 1][k], e = secs[i][k];
        let g = norm3(cross3(sub3(b, a), sub3(e, a)));
        const mid = sub([(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], c);
        if (dot3(g, [left[0] * mid[0], mid[1], left[1] * mid[0]]) < 0) g = [-g[0], -g[1], -g[2]];
        let nj = [g, g], nk = [g, g];
        if (opt.smooth) {
          const f = (q: Vec2, s: Vec2): Vec3 => { const r = norm(sub(q, c)), h = norm(s); return norm3([h[0] * r[0], r[1], h[1] * r[0]]); };
          nj = [f(P, sides[i]), f(P, sides[i + 1])]; nk = [f(Q, sides[i]), f(Q, sides[i + 1])];
        }
        this.tri(mat, a, b, d, nj[0], nj[1], nk[1], [u, w], [u + L, w], [u + L, w + wl]);
        this.tri(mat, a, d, e, nj[0], nk[1], nk[0], [u, w], [u + L, w + wl], [u, w + wl]);
        w += wl;
      }
      u += L;
    }
    for (const [s, d] of [[secs[0], mul(dirs[0], -1)], [secs[n - 1], dirs[n - 2]]] as [Vec3[], Vec2][]) {
      this.face(mat, s, [d[0], 0, d[1]], (p) => [dot([p[0], p[2]], leftOf(d)), p[1]]);
    }
  }
  /** Pipa bulat menurut titik 3D bebas (boleh tegak), sendi bola kecil di belokan. */
  tube(mat: Id, path: Vec3[], r: number, seg = 8): void {
    let run = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const d = sub3(path[i + 1], path[i]), L = Math.hypot(...d);
      if (L < 1e-5) continue;
      const w = norm3(d), x = norm3(cross3(w, Math.abs(w[1]) > 0.9 ? [1, 0, 0] : UP)), y = cross3(w, x);
      const ring = (c: Vec3, j: number): [Vec3, Vec3] => {
        const t = (j / seg) * Math.PI * 2, k = Math.cos(t), s = Math.sin(t);
        const n: Vec3 = [x[0] * k + y[0] * s, x[1] * k + y[1] * s, x[2] * k + y[2] * s];
        return [[c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n];
      };
      for (let j = 0; j < seg; j++) {
        const [a, na] = ring(path[i], j), [b, nb] = ring(path[i], j + 1), [c, nc] = ring(path[i + 1], j + 1), [e, ne] = ring(path[i + 1], j);
        this.tri(mat, a, b, c, na, nb, nc, [run, j / seg], [run, (j + 1) / seg], [run + L, (j + 1) / seg]);
        this.tri(mat, a, c, e, na, nc, ne, [run, j / seg], [run + L, (j + 1) / seg], [run + L, j / seg]);
      }
      run += L;
    }
    for (const p of path) this.ball(mat, p, r * 1.18, seg);
  }
  ball(mat: Id, c: Vec3, r: number, seg = 8): void {
    const rows = Math.max(3, seg >> 1), o: Vec2 = [0, 0];
    const at = (i: number, j: number): Vec3 => {
      const a = (i / rows) * Math.PI, b = (j / seg) * Math.PI * 2;
      return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    };
    const p = (n: Vec3): Vec3 => [c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r];
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) {
      const A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1);
      if (i < rows - 1) this.tri(mat, p(A), p(B), p(C), A, B, C, o, o, o);
      if (i > 0) this.tri(mat, p(A), p(C), p(D), A, C, D, o, o, o);
    }
  }

  build(): Part[] {
    return [...this.bufs].filter(([, f]) => f.pos.length).map(([mat, f]) => ({
      mat, pos: new Float32Array(f.pos), nor: new Float32Array(f.nor), uv: new Float32Array(f.uv),
      side: new Uint8Array(f.side), floor: this.keepFloor ? new Float32Array(f.floor) : null,
    }));
  }
}

export function partGeometry(p: Pick<Part, 'pos' | 'nor' | 'uv'>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
  return g;
}

/**
 * Potong dinding setinggi `cut` tanpa membangun ulang: verteks di atasnya diturunkan sehingga muka atas menjadi penampang,
 * dan potongan yang seluruhnya berada di atas garis potong (ambang atas bukaan) dilipat menjadi satu titik.
 */
export function applyCut(p: Part, cut: number, pos: Float32Array, uv: Float32Array): void {
  const f = p.floor, n = p.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const k = i * 3, y = p.pos[k + 1];
    if (f && f[i] >= cut - 1e-4) {
      pos[k] = p.pos[0]; pos[k + 1] = Math.min(p.pos[1], cut); pos[k + 2] = p.pos[2];
      continue;
    }
    const c = y < cut ? y : cut;
    pos[k] = p.pos[k]; pos[k + 1] = c; pos[k + 2] = p.pos[k + 2];
    uv[i * 2] = p.uv[i * 2];
    uv[i * 2 + 1] = Math.abs(p.nor[k + 1]) < 0.5 ? p.uv[i * 2 + 1] - (y - c) : p.uv[i * 2 + 1];
  }
}
