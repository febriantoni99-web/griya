/** Mesh dinding dari rencana denah: panel di antara penampang, bukaan sebagai panel kosong. Selalu tertutup. */
import type { Id, Opening, Vec2, Vec3, Wall } from '../../contracts';
import { dist, dot, leftOf, lerp2, mul, norm, sub, wallAt, wallPath } from '../geometry';
import { MeshBuilder, SIDE, v3, type Part } from './builder';
import { triangulateKeep } from './poly';
import type { Cap, Sec, WallPlan, WallRun } from './wallplan';

/** Penampang atas dinding; terlihat saat dinding dipotong. */
export const WALL_TOP: Id = 'beton_halus';
type Range = [number, number];

/** Rentang padat [y0, y1] pada jarak s, setelah dikurangi bukaan. */
export function solidAt(w: Pick<Wall, 'base'>, y1: number, ops: Opening[], s: number): Range[] {
  let r: Range[] = [[w.base, y1]];
  for (const o of ops) {
    if (s < o.at - o.width / 2 || s > o.at + o.width / 2) continue;
    const a = w.base + o.sill, b = a + o.height;
    r = r.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]] as Range[]).filter(([p, q]) => q - p > 1e-4);
  }
  return r;
}

function runMesh(b: MeshBuilder, run: WallRun, w: Wall, y1: number, ops: Opening[], matA: Id, matB: Id, top: Id): void {
  const { secs } = run, n = secs.length;
  const cells = secs.slice(1).map((s, i) => solidAt(w, y1, ops, (s.s + secs[i].s) / 2));
  const levels = secs.map((_, i) => [...new Set([...(cells[i - 1] ?? []), ...(cells[i] ?? [])].flat())].sort((p, q) => p - q));
  const within = (ys: number[], [a, c]: Range) => ys.filter((y) => y >= a - 1e-9 && y <= c + 1e-9);

  /** Pita tegak antara dua garis tegak yang punya pembagian tinggi berbeda */
  const strip = (mat: Id, p: Vec2, q: Vec2, yp: number[], yq: number[], np: Vec3, nq: Vec3, up: number, uq: number) => {
    if (dist(p, q) < 1e-7) return;
    let i = 0, j = 0;
    while (i < yp.length - 1 || j < yq.length - 1) {
      const P = v3(p, yp[i]), Q = v3(q, yq[j]);
      if (j === yq.length - 1 || (i < yp.length - 1 && yp[i + 1] <= yq[j + 1])) { b.tri(mat, P, Q, v3(p, yp[i + 1]), np, nq, np, [up, yp[i]], [uq, yq[j]], [up, yp[i + 1]]); i++; }
      else { b.tri(mat, P, Q, v3(q, yq[j + 1]), np, nq, nq, [up, yp[i]], [uq, yq[j]], [uq, yq[j + 1]]); j++; }
    }
  };
  const smooth = (s: Sec, f: Vec2, sign: number): Vec3 => { const k = dot(s.n, f) > 0.94 ? s.n : f; return [k[0] * sign, 0, k[1] * sign]; };

  for (let i = 0; i + 1 < n; i++) {
    const s = secs[i], t = secs[i + 1];
    const capS: Cap | null = i === 0 ? run.start : null, capT: Cap | null = i === n - 2 ? run.end : null;
    const plan = [s.l, t.l, ...(capT?.mid ?? []), t.r, s.r, ...[...(capS?.mid ?? [])].reverse()];
    const poly = plan.filter((p, k) => dist(p, plan[(k + 1) % plan.length]) > 1e-7);
    const tris = poly.length > 2 ? triangulateKeep(poly) : [];
    for (const r of cells[i]) {
      b.floor = r[0] <= w.base + 1e-6 ? -Infinity : r[0];
      const ys = within(levels[i], r), yt = within(levels[i + 1], r);
      if (dist(s.l, t.l) > 1e-7) {
        const f = leftOf(norm(sub(t.l, s.l)));
        b.side = SIDE.A;
        strip(matA, s.l, t.l, ys, yt, smooth(s, f, 1), smooth(t, f, 1), -s.ul, -t.ul);
      }
      if (dist(s.r, t.r) > 1e-7) {
        const f = leftOf(norm(sub(t.r, s.r)));
        b.side = SIDE.B;
        strip(matB, s.r, t.r, ys, yt, smooth(s, f, -1), smooth(t, f, -1), s.ur, t.ur);
      }
      b.side = SIDE.top; b.flat(top, tris, r[1], true);
      b.side = SIDE.bottom; b.flat(top, tris, r[0], false);
      for (const [cap, sec, y, end] of [[capS, s, ys, false], [capT, t, yt, true]] as [Cap | null, Sec, number[], boolean][]) {
        if (!cap) continue;
        const chain = [sec.l, ...cap.mid, sec.r];
        for (let k = 0; k + 1 < chain.length; k++) {
          const p = chain[k], q = chain[k + 1];
          if (dist(p, q) < 1e-7) continue;
          const o = mul(leftOf(norm(sub(q, p))), end ? 1 : -1), N: Vec3 = [o[0], 0, o[1]];
          // rantai berjalan dari sisi A ke B; muka luar ada di kanan untuk awal dan kiri untuk ujung
          const isB = k === chain.length - 2 && cap.bevelR;
          b.side = isB ? SIDE.B : SIDE.A;
          strip(isB ? matB : matA, p, q, y, y, N, N, 0, dist(p, q));
        }
      }
    }
  }
  // kusen lubang: beda padat/kosong di antara dua panel bersebelahan
  for (let i = 1; i + 1 < n; i++) {
    const ys = levels[i], s = secs[i], c = lerp2(s.l, s.r, 0.5);
    for (let k = 0; k + 1 < ys.length; k++) {
      const m = (ys[k] + ys[k + 1]) / 2, find = (rs: Range[]) => rs.find((r) => m > r[0] && m < r[1]);
      const a = find(cells[i - 1]), z = find(cells[i]);
      if (!a === !z) continue;
      const solid = (a ?? z)!, dir = norm(sub(lerp2(secs[i + 1].l, secs[i + 1].r, 0.5), c)), o = leftOf(norm(sub(s.r, s.l)));
      const nn = mul(o, dot(o, dir) > 0 === !!a ? 1 : -1);
      b.floor = solid[0] <= w.base + 1e-6 ? -Infinity : solid[0];
      b.side = a ? SIDE.B : SIDE.A;
      b.upright(matA, s.l, s.r, ys[k], ys[k], ys[k + 1], ys[k + 1], nn);
    }
  }
  b.side = SIDE.none; b.floor = -Infinity;
}

export interface FenceEnds { start: boolean; end: boolean }

/** Potongan mesh satu dinding (ruang lantai: y relatif level.elevation). */
export function wallParts(w: Wall, plan: WallPlan, ops: Opening[], ends: FenceEnds = { start: true, end: true }): Part[] {
  const b = new MeshBuilder(true);
  if (w.kind === 'fence') fence(b, w, plan, ops, ends);
  else for (const r of plan.runs) runMesh(b, r, w, w.base + w.height, ops, w.matA, w.matB, WALL_TOP);
  return b.build();
}

/** Pagar: pasangan bata rendah, tiang beton bertopi, jeruji besi dengan dua rel. */
function fence(b: MeshBuilder, w: Wall, plan: WallPlan, ops: Opening[], ends: FenceEnds): void {
  const low = w.height <= 0.75 ? w.height : Math.min(0.45, w.height * 0.3), y0 = w.base, yb = y0 + low, y1 = y0 + w.height;
  for (const r of plan.runs) runMesh(b, r, w, yb, ops, w.matA, w.matA, w.matA);
  if (low === w.height) return;
  const path = wallPath(w), curved = path.length > 2;
  let L = 0;
  for (let i = 1; i < path.length; i++) L += dist(path[i - 1], path[i]);
  const hp = Math.max(w.thickness / 2 + 0.025, 0.075);
  const post = (s: number) => {
    const { pos, dir } = wallAt(w, s);
    b.floor = -Infinity;
    b.block(w.matA, pos, dir, hp, hp, y0, y1 + 0.02);
    b.floor = y1 + 0.02;
    b.block(WALL_TOP, pos, dir, hp + 0.025, hp + 0.025, y1 + 0.02, y1 + 0.07, 0.02);
  };
  // rentang tanpa gerbang/bukaan
  let spans: Range[] = [[0, L]];
  for (const o of ops) spans = spans.flatMap(([p, q]) => [[p, Math.min(q, o.at - o.width / 2)], [Math.max(p, o.at + o.width / 2), q]] as Range[]).filter(([p, q]) => q - p > 0.05);
  for (const [p, q] of spans) {
    const atA = p < 1e-3, atB = q > L - 1e-3;
    const s0 = atA ? 0 : p + hp + 0.025, s1 = atB ? L : q - hp - 0.025;
    if (!atA || ends.start) post(s0);
    if ((!atB || ends.end) && s1 - s0 > 2 * hp) post(s1);
    const bays = Math.max(1, Math.round((s1 - s0) / 2.2));
    for (let i = 1; i < bays; i++) post(s0 + ((s1 - s0) * i) / bays);
    for (let i = 0; i < bays; i++) {
      const a = s0 + ((s1 - s0) * i) / bays + hp, z = s0 + ((s1 - s0) * (i + 1)) / bays - hp;
      if (z - a < 0.08) continue;
      const steps = curved ? Math.max(1, Math.ceil((z - a) / 0.25)) : 1;
      const line = (y: number): Vec3[] => Array.from({ length: steps + 1 }, (_, k) => v3(wallAt(w, a + ((z - a) * k) / steps).pos, y));
      for (const y of [yb + 0.09, y1 - 0.12]) { b.floor = y - 0.018; b.sweep(w.matB, line(y), [[-0.013, -0.018], [0.013, -0.018], [0.013, 0.018], [-0.013, 0.018]]); }
      const m = Math.max(1, Math.round((z - a) / 0.12));
      for (let k = 0; k < m; k++) {
        const { pos, dir } = wallAt(w, a + ((z - a) * (k + 0.5)) / m);
        b.floor = yb + 0.03;
        b.block(w.matB, pos, dir, 0.008, 0.008, yb + 0.03, y1 - 0.03);
      }
    }
  }
  b.floor = -Infinity;
}

/** Luas satu sisi dinding (m2) setelah dikurangi bukaan; untuk tes. */
export function sideArea(parts: Part[], side: number): number {
  let s = 0;
  for (const p of parts) for (let t = 0; t < p.side.length; t++) {
    if (p.side[t] !== side) continue;
    const k = t * 9, q = p.pos, ax = q[k + 3] - q[k], ay = q[k + 4] - q[k + 1], az = q[k + 5] - q[k + 2], bx = q[k + 6] - q[k], by = q[k + 7] - q[k + 1], bz = q[k + 8] - q[k + 2];
    s += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
  }
  return s;
}
