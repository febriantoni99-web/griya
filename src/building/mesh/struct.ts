/** Tangga, railing, kolom, balok, dan jalur utilitas (dokumen -> mesh murni, ruang lantai). */
import type { Beam, Column, Id, Level, Railing, Stair, UtilityRun, Vec2, Vec3 } from '../../contracts';
import { add, dist, dot, leftOf, lerp2, mul, norm, rotY, stairLayout, sub, type Tread } from '../geometry';
import { MeshBuilder, SIDE, v3, type Part } from './builder';
import { circlePoly, offsetPolygon } from './poly';

const GLASS: Id = 'kaca_bening', RAIL_H = 0.9;
type Style = Railing['style'];
const rect = (w: number, y0: number, y1: number): Vec2[] => [[-w / 2, y0], [w / 2, y0], [w / 2, y1], [-w / 2, y1]];
/** Pegangan berpenampang membulat */
const grip = (w: number, y0: number, y1: number): Vec2[] => {
  const b = Math.min(w, y1 - y0) * 0.28, h = w / 2;
  return [[-h + b, y0], [h - b, y0], [h, y0 + b], [h, y1 - b], [h - b, y1], [-h + b, y1], [-h, y1 - b], [-h, y0 + b]];
};

/** Kumpulan pagar tangan: ruas lurus (boleh miring) dan tiang yang digabung di titik temu. */
class RailSet {
  private posts = new Map<string, { p: Vec2; d: Vec2; y0: number; y1: number }>();
  constructor(private b: MeshBuilder, private style: Style, private mat: Id, private h: number) {}

  post(p: Vec2, d: Vec2, y0: number, y1: number): void {
    const key = `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`, o = this.posts.get(key);
    if (o) { o.y0 = Math.min(o.y0, y0); o.y1 = Math.max(o.y1, y1); } else this.posts.set(key, { p, d, y0, y1 });
  }
  /** a dan b = garis injakan (lantai atau garis ujung anak tangga) */
  span(a: Vec3, z: Vec3, foot0 = a[1], foot1 = z[1]): void {
    const A: Vec2 = [a[0], a[2]], Z: Vec2 = [z[0], z[2]], L = dist(A, Z), { b, style, mat, h } = this;
    if (L < 0.05) return;
    const d = norm(sub(Z, A)), wood = style === 'kayu', hp = wood ? 0.04 : 0.02;
    this.post(A, d, foot0, a[1] + h + (wood ? 0.05 : 0));
    this.post(Z, d, foot1, z[1] + h + (wood ? 0.05 : 0));
    const at = (s: number): Vec3 => { const p = lerp2(A, Z, s / L); return [p[0], a[1] + ((z[1] - a[1]) * s) / L, p[1]]; };
    const e0 = at(Math.min(hp * 0.6, L / 3)), e1 = at(Math.max(L - hp * 0.6, (L * 2) / 3));
    const top = h - (wood ? 0.06 : style === 'kaca' ? 0.04 : 0.03);
    b.sweep(mat, [e0, e1], wood ? grip(0.065, top, h) : rect(style === 'kaca' ? 0.045 : 0.05, top, h));
    if (style === 'kaca') {
      const m = Math.max(1, Math.round(L / 1.25));
      for (let i = 1; i < m; i++) { const p = at((L * i) / m); this.post([p[0], p[2]], d, p[1], p[1] + top + 0.005); }
      for (let i = 0; i < m; i++) {
        const p = at((L * i) / m + 0.035), q = at((L * (i + 1)) / m - 0.035);
        b.sweep(GLASS, [p, q], rect(0.012, 0.08, top - 0.03));
        for (const [c, s] of [[p, 1], [q, -1]] as [Vec3, number][]) for (const y of [0.22, top - 0.2]) {
          const k: Vec2 = [c[0] + d[0] * 0.012 * s, c[2] + d[1] * 0.012 * s];
          b.block(mat, k, d, 0.03, 0.013, c[1] + y - 0.02, c[1] + y + 0.02);
        }
      }
      return;
    }
    const r = wood ? 0.016 : 0.0075, gap = wood ? 0.13 : 0.11, n = Math.max(1, Math.round(L / gap)), slope = Math.abs(z[1] - a[1]) / L;
    b.sweep(mat, [e0, e1], rect(wood ? 0.045 : 0.03, 0.08, wood ? 0.115 : 0.1));
    for (let i = 0; i < n; i++) {
      const p = at((L * (i + 0.5)) / n), j = r * slope;
      b.block(mat, [p[0], p[2]], d, r, r, p[1] + 0.09 - j, p[1] + top + 0.01 - j);
    }
  }
  flush(): void {
    for (const { p, d, y0, y1 } of this.posts.values()) {
      if (this.style === 'kayu') {
        this.b.block(this.mat, p, d, 0.04, 0.04, y0, y1);
        this.b.block(this.mat, p, d, 0.052, 0.052, y1, y1 + 0.03, 0.012);
      } else {
        this.b.block(this.mat, p, d, 0.02, 0.02, y0, y1 + 0.004);
        this.b.block(this.mat, p, d, 0.045, 0.045, y0, y0 + 0.008);
      }
    }
  }
}

export function railingParts(r: Railing): Part[] {
  const b = new MeshBuilder(), set = new RailSet(b, r.style, r.mat, r.height);
  for (let i = 0; i + 1 < r.path.length; i++) set.span(v3(r.path[i], 0), v3(r.path[i + 1], 0));
  set.flush();
  return b.build();
}

/* ------------------------------------------------------------------ tangga */

/** @param blocked true bila titik menempel dinding, sehingga railing di sisi itu tidak perlu */
export function stairParts(s: Stair, from: Level, to: Level, blocked: (p: Vec2) => boolean = () => false): Part[] {
  const lay = stairLayout(s, from, to), b = new MeshBuilder(), { riser } = lay;
  const metal = !s.open ? 'kayu' : 'besi', style: Style = /^kayu|bambu|parket/.test(s.matSide) ? 'kayu' : metal === 'kayu' && /^kayu|parket/.test(s.mat) ? 'kayu' : 'besi';
  const railMat: Id = style === 'kayu' ? (/^kayu|bambu/.test(s.matSide) ? s.matSide : s.mat) : 'baja_hitam';
  const rails = new RailSet(b, style, railMat, RAIL_H);
  if (s.type === 'spiral') spiral(b, s, lay, rails, railMat, style);
  else {
    const t = s.turn, dirs: Vec2[] = ([[0, -1], s.type === 'L' ? [-t, 0] : [0, 1]] as Vec2[]).map((d) => rotY(d, s.rot));
    const k = lay.treads.findIndex((q) => q.landing), flights: [Tread[], Vec2][] = k < 0 ? [[lay.treads, dirs[0]]] : [[lay.treads.slice(0, k), dirs[0]], [lay.treads.slice(k + 1), dirs[1]]];
    const land = k < 0 ? null : lay.treads[k];
    flights.forEach(([tr, d], i) => { if (tr.length) flight(b, s, tr, d, riser, i === 0, rails, blocked); });
    if (land) landing(b, s, land, lay.treads, dirs, rails, blocked);
  }
  if (s.railing) rails.flush();
  return b.build();
}

function flight(b: MeshBuilder, s: Stair, tr: Tread[], d: Vec2, riser: number, onFloor: boolean, rails: RailSet, blocked: (p: Vec2) => boolean): void {
  const side = leftOf(d), W = s.width / 2, n = tr.length;
  const lo = (t: Tread) => Math.min(...t.poly.map((p) => dot(p, d))), hi = (t: Tread) => Math.max(...t.poly.map((p) => dot(p, d)));
  const across = tr[0].poly.map((p) => dot(p, side)), c = (Math.min(...across) + Math.max(...across)) / 2;
  const at = (x: number, w: number): Vec2 => add(mul(d, x), mul(side, c + w));
  const x0 = lo(tr[0]), x1 = hi(tr[n - 1]), run = (x1 - x0) / n, y0 = tr[0].y - riser;
  const nose = (x: number) => tr[0].y + ((x - x0) / run) * riser;      // garis ujung anak tangga
  const th = s.open ? 0.05 : 0.035, inset = s.open ? 0.045 : -0.012;
  tr.forEach((t, i) => {
    const a = x0 + i * run - 0.025, z = x0 + (i + 1) * run + (s.open ? 0.02 : 0);
    b.block(s.mat, at((a + z) / 2, 0), d, (z - a) / 2, W - inset, t.y - th, t.y, 0.006);
  });
  if (s.open) {
    // dua ibu tangga miring, dipotong rata di lantai
    for (const w of [W - 0.0225, -W + 0.0225]) {
      const y = (x: number, k: number) => nose(x) + k, cut = onFloor ? y0 : -Infinity, drop = -0.25, xs = [x0 - 0.03];
      const xc = x0 + ((cut - drop - tr[0].y) / riser) * run;             // sisi bawah menyentuh lantai
      if (onFloor && xc > x0 && xc < x1) xs.push(xc);
      xs.push(x1);
      const P = xs.map((x) => [x, Math.max(cut, y(x, drop)), y(x, 0.03)] as const);
      for (const e of [0.0225, -0.0225]) for (let i = 0; i + 1 < P.length; i++) b.upright(s.matSide, at(P[i][0], w + e), at(P[i + 1][0], w + e), P[i][1], P[i + 1][1], P[i][2], P[i + 1][2], mul(side, Math.sign(e)));
      const slab = (i: number, j: number, up: boolean) => {
        const q = up ? 2 : 1, A = at(P[i][0], w + 0.0225), B = at(P[i][0], w - 0.0225), C = at(P[j][0], w - 0.0225), D = at(P[j][0], w + 0.0225), L = P[j][0] - P[i][0], g = (P[j][q] - P[i][q]) / L, k = (up ? 1 : -1) / Math.hypot(1, g);
        b.quad(s.matSide, v3(A, P[i][q]), v3(B, P[i][q]), v3(C, P[j][q]), v3(D, P[j][q]), [-d[0] * g * k, k, -d[1] * g * k], [0, 0], [0.045, 0], [0.045, L], [0, L]);
      };
      for (let i = 0; i + 1 < P.length; i++) { slab(i, i + 1, true); slab(i, i + 1, false); }
      for (const [i, o] of [[0, -1], [P.length - 1, 1]] as const) b.upright(s.matSide, at(P[i][0], w + 0.0225), at(P[i][0], w - 0.0225), P[i][1], P[i][1], P[i][2], P[i][2], mul(d, o));
    }
  } else {
    // badan beton bergerigi dengan sisi bawah miring
    const soffit = (x: number) => { const y = nose(x) - riser - 0.16; return onFloor ? Math.max(y0, y) : y; };
    const xs: number[] = [], kink = x0 + ((y0 + riser + 0.16 - tr[0].y) / riser) * run;
    for (let i = 0; i <= n; i++) xs.push(x0 + i * run);
    tr.forEach((t, i) => {
      const top = t.y - th, a = xs[i], z = xs[i + 1], cuts = onFloor && kink > a + 1e-4 && kink < z - 1e-4 ? [a, kink, z] : [a, z];
      for (const e of [1, -1]) for (let k = 0; k + 1 < cuts.length; k++) b.upright(s.matSide, at(cuts[k], W * e), at(cuts[k + 1], W * e), soffit(cuts[k]), soffit(cuts[k + 1]), top, top, mul(side, e));
      for (let k = 0; k + 1 < cuts.length; k++) {
        const p = cuts[k], q = cuts[k + 1], g = (soffit(q) - soffit(p)) / (q - p), m = 1 / Math.hypot(1, g);
        b.quad(s.matSide, v3(at(p, W), soffit(p)), v3(at(p, -W), soffit(p)), v3(at(q, -W), soffit(q)), v3(at(q, W), soffit(q)), [d[0] * g * m, -m, d[1] * g * m], [0, 0], [2 * W, 0], [2 * W, q - p], [0, q - p]);
      }
      b.upright(s.matSide, at(a, W), at(a, -W), i ? t.y - riser - th : soffit(a), i ? t.y - riser - th : soffit(a), top, top, mul(d, -1));
    });
    b.upright(s.matSide, at(x1, W), at(x1, -W), soffit(x1), soffit(x1), tr[n - 1].y - th, tr[n - 1].y - th, d);
  }
  if (!s.railing) return;
  for (const e of [1, -1]) {
    const w = e * (W - (s.open ? 0.0225 : 0.04));
    if (blocked(at((x0 + x1) / 2, e * W))) continue;
    const p = at(x0 + 0.02, w), q = at(x1 - 0.02, w);
    rails.span([p[0], nose(x0 + 0.02), p[1]], [q[0], nose(x1 - 0.02), q[1]], tr[0].y - th, tr[n - 1].y - th);
  }
}

function landing(b: MeshBuilder, s: Stair, land: Tread, treads: Tread[], dirs: Vec2[], rails: RailSet, blocked: (p: Vec2) => boolean): void {
  const th = s.open ? 0.05 : 0.035, body = s.open ? 0.12 : 0.17;
  b.prism(s.mat, offsetPolygon(land.poly, s.open ? 0 : 0.012), land.y - th, land.y, { bevel: 0.006 });
  b.prism(s.matSide, offsetPolygon(land.poly, -0.002), land.y - th - body, land.y - th);
  if (!s.railing) return;
  // sisi bordes yang tidak bersambung dengan anak tangga diberi railing
  const near = (p: Vec2, t: Tread | undefined) => !!t && t.poly.some((a, i) => {
    const c = t.poly[(i + 1) % t.poly.length], d = norm(sub(c, a)), x = dot(sub(p, a), d);
    return x > 0.02 && x < dist(a, c) - 0.02 && Math.abs(dot(sub(p, a), leftOf(d))) < 0.02;
  });
  const k = treads.indexOf(land), P = land.poly, inn = offsetPolygon(P, -0.04);
  P.forEach((a, i) => {
    const j = (i + 1) % P.length, c = P[j], m = lerp2(a, c, 0.5);
    if (near(m, treads[k - 1]) || near(m, treads[k + 1]) || near(lerp2(a, c, 0.25), treads[k - 1]) || near(lerp2(a, c, 0.75), treads[k + 1])
      || near(lerp2(a, c, 0.75), treads[k - 1]) || near(lerp2(a, c, 0.25), treads[k + 1]) || blocked(m)) return;
    // anak tangga pertama lewat kosong (n1 = 0): sisi masuk tetap terbuka
    if (k === 0 && dot(norm(sub(m, lerp2(P[0], P[2], 0.5))), dirs[0]) < -0.9) return;
    rails.span([inn[i][0], land.y, inn[i][1]], [inn[j][0], land.y, inn[j][1]]);
  });
}

function spiral(b: MeshBuilder, s: Stair, lay: ReturnType<typeof stairLayout>, rails: RailSet, railMat: Id, style: Style): void {
  const c = lay.center!, R = lay.radius!, { riser, treads } = lay, th = 0.045;
  b.prism(s.matSide, circlePoly(c, 0.075, 18), 0, lay.rise + (s.railing ? RAIL_H + 0.06 : 0.02), { smooth: true, bevel: 0.01 });
  treads.forEach((t) => {
    b.prism(s.mat, t.poly, t.y - th, t.y, { bevel: 0.005 });
    const [p0, p1] = [t.poly[0], t.poly[1]], d = norm(sub(p1, p0));
    if (!s.open) b.block(s.matSide, lerp2(p0, p1, 0.5), d, dist(p0, p1) / 2, 0.01, t.y - riser, t.y - th);
    else b.block(s.matSide, lerp2(c, lerp2(t.poly[2], c, 0.12), 0.5), norm(sub(t.poly[2], c)), (R * 0.88) / 2, 0.018, t.y - th - 0.05, t.y - th);
  });
  if (!s.railing) return;
  const edge = (p: Vec2): Vec2 => add(c, mul(norm(sub(p, c)), R - 0.03)), r = style === 'kayu' ? 0.016 : 0.009;
  const line: Vec3[] = treads.map((t) => { const p = edge(t.poly[2]); return [p[0], t.y, p[1]]; });
  const e = edge(treads.at(-1)!.poly[3]);
  line.push([e[0], lay.rise - riser * 0.5, e[1]]);
  b.sweep(railMat, line, grip(style === 'kayu' ? 0.06 : 0.042, RAIL_H - 0.045, RAIL_H), { smooth: false });
  treads.forEach((t) => {
    for (const [p, dy] of [[t.poly[2], 0], [lerp2(t.poly[2], t.poly[3], 0.999), riser / 2]] as [Vec2, number][]) {
      const q = edge(p);
      b.prism(railMat, circlePoly(q, r, 6), t.y, t.y + dy + RAIL_H - 0.03, { smooth: true });
    }
  });
  const a = edge(treads[0].poly[1]);
  rails.post(a, [1, 0], 0, treads[0].y - riser / 2 + RAIL_H);
  b.sweep(railMat, [[a[0], treads[0].y - riser / 2, a[1]], line[0]], grip(style === 'kayu' ? 0.06 : 0.042, RAIL_H - 0.045, RAIL_H));
}

/* ------------------------------------------------------------------ kolom, balok, utilitas */

export function columnParts(c: Column): Part[] {
  const b = new MeshBuilder(true), [w, d] = c.size, bv = Math.min(0.012, w / 6);
  const shape = (g: number): Vec2[] => {
    if (c.round) return circlePoly(c.pos, w / 2 + g, 24, d / 2 + g);
    const x = w / 2 + g, z = d / 2 + g;
    return ([[-x + bv, -z], [x - bv, -z], [x, -z + bv], [x, z - bv], [x - bv, z], [-x + bv, z], [-x, z - bv], [-x, -z + bv]] as Vec2[]).map((p) => add(c.pos, p));
  };
  const foot = Math.min(0.1, c.height * 0.1), smooth = c.round;
  b.prism(c.mat, shape(0.018), 0, foot, { smooth, bevel: 0.012 });
  b.side = SIDE.none;
  b.prism(c.mat, shape(0), 0, c.height, { smooth });
  b.floor = c.height - 0.07;
  if (c.height > 1.5) b.prism(c.mat, shape(0.018), c.height - 0.07, c.height - 0.001, { smooth });
  return b.build();
}

export function beamParts(e: Beam): Part[] {
  const b = new MeshBuilder(), h = e.width / 2, k = Math.min(0.01, h / 3), y0 = e.top - e.depth;
  b.sweep(e.mat, [v3(e.a, 0), v3(e.b, 0)], [[-h + k, y0], [h - k, y0], [h, y0 + k], [h, e.top], [-h, e.top], [-h, y0 + k]]);
  return b.build();
}

const PIPE: Record<UtilityRun['kind'], number> = { listrik: 0.016, air: 0.022, drainase: 0.034, sanitasi: 0.052 };
/** Satu Part dengan mat = jenis jalur; view memasang material berwarna. */
export function utilityParts(u: UtilityRun): Part[] {
  const b = new MeshBuilder();
  b.tube(u.kind, u.path, PIPE[u.kind]);
  return b.build();
}
