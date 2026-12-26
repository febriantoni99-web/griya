/**
 * Atap: permukaan = kumpulan potongan denah konveks, masing-masing dengan bidang tinggi h = a x + b z + c (tinggi sisi bawah).
 * Limasan = selubung atas atap limasan tiap persegi maksimal; pelana L = pelana utama + pelana sayap yang masuk ke lerengnya.
 * roof.ridge: arah [cos r, sin r] pada bidang (x, z), sama dengan alat bangun dan denah.
 */
import type { Id, Roof, Vec2, Vec3 } from '../../contracts';
import { add, area, centroid, dist, dot, leftOf, lerp2, mul, norm, pointInPolygon, signedArea, sub } from '../geometry';
import { MeshBuilder, SIDE, v3, type Part } from './builder';
import { cleanPolygon, clipHalf, halfPlanes, isConvex, offsetPolygon, solidPoly, subtractConvex, triangles } from './poly';

type Plane = [number, number, number];
interface Piece { poly: Vec2[]; h: Plane }
/** faces = seluruh permukaan sebelum dikurangi komponen lain; outline = tepi luar termasuk teritisan */
interface Component { faces: Piece[]; cover: Piece[]; outline: Vec2[]; skip: boolean[]; wall: Vec2[]; wallSkip: boolean[]; pieces: Piece[] }

const evalAt = (h: Plane, p: Vec2) => h[0] * p[0] + h[1] * p[1] + h[2];
export const roofDir = (r: number): Vec2 => [Math.cos(r), Math.sin(r)];
/** Bidang yang naik dengan kemiringan k menjauhi garis melalui p dengan normal masuk n */
const rising = (p: Vec2, n: Vec2, k: number): Plane => [n[0] * k, n[1] * k, -dot(p, n) * k];

/* ------------------------------------------------------------------ bentuk */

function hipFaces(wall: Vec2[], k: number, ov: number): Piece[] {
  const hs = halfPlanes(wall).map((h, i) => rising(wall[i], mul(h.n, -1), k)), out = offsetPolygon(wall, ov);
  return hs.map((h, i) => {
    let p = out;
    hs.forEach((g, j) => { if (i !== j && solidPoly(p)) { const n: Vec2 = [h[0] - g[0], h[1] - g[1]], l = Math.hypot(...n); if (l > 1e-9) p = clipHalf(p, [n[0] / l, n[1] / l], (g[2] - h[2]) / l); else if (j < i) p = []; } });
    return { poly: p, h };
  }).filter((q) => solidPoly(q.poly));
}
/** Dua lereng sejajar arah nok d pada poligon konveks/segitiga apa pun */
function gableFaces(polys: Vec2[][], d: Vec2, lo: number, hi: number, k: number): Piece[] {
  const n = leftOf(d), mid = (lo + hi) / 2;
  const A: Plane = [n[0] * k, n[1] * k, -lo * k], B: Plane = [-n[0] * k, -n[1] * k, hi * k];
  return polys.flatMap((p) => [{ poly: clipHalf(p, n, mid), h: A }, { poly: clipHalf(p, [-n[0], -n[1]], -mid), h: B }]).filter((q) => solidPoly(q.poly));
}
const range = (p: Vec2[], n: Vec2): [number, number] => { const v = p.map((q) => dot(q, n)); return [Math.min(...v), Math.max(...v)]; };

/** Poligon siku-siku (boleh terputar) dipecah menjadi persegi dalam kerangka e1/e2; null bila tidak siku. */
interface Rect { x0: number; x1: number; y0: number; y1: number }
export function rectilinear(poly: Vec2[]): { e1: Vec2; e2: Vec2; maximal: Rect[] } | null {
  let e1: Vec2 = [1, 0], best = 0;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; if (dist(p, q) > best) { best = dist(p, q); e1 = norm(sub(q, p)); } });
  const e2: Vec2 = [-e1[1], e1[0]];
  for (let i = 0; i < poly.length; i++) {
    const d = norm(sub(poly[(i + 1) % poly.length], poly[i]));
    if (Math.min(Math.abs(dot(d, e1)), Math.abs(dot(d, e2))) > 0.02) return null;
  }
  const uniq = (v: number[]) => v.sort((a, b) => a - b).filter((x, i, a) => i === 0 || x - a[i - 1] > 0.02);
  const xs = uniq(poly.map((p) => dot(p, e1))), ys = uniq(poly.map((p) => dot(p, e2))), back = (x: number, y: number): Vec2 => add(mul(e1, x), mul(e2, y));
  const inside = (i: number, j: number) => pointInPolygon(back((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2), poly);
  const nx = xs.length - 1, ny = ys.length - 1, cell = Array.from({ length: nx }, (_, i) => Array.from({ length: ny }, (_, j) => inside(i, j)));
  const all: number[][] = [];
  for (let a = 0; a < nx; a++) for (let b = a; b < nx; b++) for (let c = 0; c < ny; c++) for (let d = c; d < ny; d++) {
    let ok = true;
    for (let i = a; i <= b && ok; i++) for (let j = c; j <= d && ok; j++) ok = cell[i][j];
    if (ok) all.push([a, b, c, d]);
  }
  const max = all.filter((r) => !all.some((q) => q !== r && q[0] <= r[0] && q[1] >= r[1] && q[2] <= r[2] && q[3] >= r[3]));
  return max.length ? { e1, e2, maximal: max.map(([a, b, c, d]) => ({ x0: xs[a], x1: xs[b + 1], y0: ys[c], y1: ys[d + 1] })) } : null;
}

const NONE: boolean[] = [];
const simple = (faces: Piece[], outline: Vec2[], wall: Vec2[]): Component => ({ faces, cover: faces, outline, skip: NONE, wall, wallSkip: NONE, pieces: faces });

function gableL(g: NonNullable<ReturnType<typeof rectilinear>>, r: Roof, k: number): Component[] {
  const { e1, e2 } = g, short = (q: Rect) => Math.min(q.x1 - q.x0, q.y1 - q.y0), size = (q: Rect) => (q.x1 - q.x0) * (q.y1 - q.y0);
  const main = [...g.maximal].sort((a, b) => short(b) - short(a) || size(b) - size(a))[0];
  const corner = (q: Rect): Vec2[] => ([[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]] as Vec2[]).map(([x, y]) => add(mul(e1, x), mul(e2, y)));
  /** ends: teritisan pada dua ujung nok; cover memakai ujung tanpa teritisan */
  const make = (q: Rect, alongX: boolean, slope: number, ends: [boolean, boolean]): Component => {
    const d = alongX ? e1 : e2, n = leftOf(d), wall = corner(q), [lo, hi] = range(wall, n), ov = r.overhang;
    // urutan sisi corner(): 0 = y0, 1 = x1, 2 = y1, 3 = x0
    const eave = alongX ? [ov, 0, ov, 0] : [0, ov, 0, ov], tip = alongX ? [0, ends[1] ? ov : 0, 0, ends[0] ? ov : 0] : [ends[0] ? ov : 0, 0, ends[1] ? ov : 0, 0];
    const outline = offsetPolygon(wall, eave.map((v, i) => v + tip[i])), faces = gableFaces([outline], d, lo, hi, slope);
    const attached = alongX ? [false, !ends[1], false, !ends[0]] : [!ends[0], false, !ends[1], false];
    return { faces, cover: gableFaces([offsetPolygon(wall, eave)], d, lo, hi, slope), outline, skip: attached, wall, wallSkip: attached, pieces: faces };
  };
  const dir = roofDir(r.ridge), mainX = Math.abs(dot(dir, e1)) >= Math.abs(dot(dir, e2)), span = mainX ? main.y1 - main.y0 : main.x1 - main.x0, top = (span / 2) * k;
  const out = [make(main, mainX, k, [true, true])];
  // sisa di luar persegi utama menjadi sayap yang noknya tegak lurus sisi sambungan
  let rest: Rect[] = g.maximal.flatMap((q) => [
    { ...q, x1: Math.min(q.x1, main.x0) }, { ...q, x0: Math.max(q.x0, main.x1) }, { ...q, y1: Math.min(q.y1, main.y0) }, { ...q, y0: Math.max(q.y0, main.y1) },
  ]).filter((q) => q.x1 - q.x0 > 0.02 && q.y1 - q.y0 > 0.02);
  rest = rest.filter((q, i) => !rest.some((o, j) => j !== i && o.x0 <= q.x0 && o.x1 >= q.x1 && o.y0 <= q.y0 && o.y1 >= q.y1 && (j < i || size(o) > size(q) + 1e-9)));
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  for (const q of rest) {
    const alongX = near(q.x1, main.x0) || near(q.x0, main.x1), w = (alongX ? q.y1 - q.y0 : q.x1 - q.x0) / 2;
    const slope = Math.min(k, (top * 0.98) / w), lap = alongX !== mainX ? (w * slope) / k + 0.05 : 0;
    const lowSide = alongX ? near(q.x0, main.x1) : near(q.y0, main.y1);       // sambungan pada ujung awal
    const ext: Rect = { ...q };
    if (alongX) { if (lowSide) ext.x0 -= lap; else ext.x1 += lap; } else if (lowSide) ext.y0 -= lap; else ext.y1 += lap;
    out.push(make(ext, alongX, slope, lowSide ? [false, true] : [true, false]));
  }
  return out;
}

/** Permukaan atap (tinggi sisi bawah relatif offset). */
export function roofComponents(r: Roof): Component[] {
  const wall = cleanPolygon(r.polygon);
  if (wall.length < 3 || area(wall) < 0.01) return [];
  const k = Math.tan((Math.min(75, Math.max(0, r.pitch)) * Math.PI) / 180), ov = Math.max(0, r.overhang), outline = offsetPolygon(wall, ov);
  if (r.type === 'flat' || (k < 1e-3 && r.type !== 'custom')) return [simple(triangles(outline).map((poly) => ({ poly, h: [0, 0, 0] as Plane })), outline, wall)];
  if (r.type === 'shed') {
    const d = roofDir(r.ridge), h: Plane = [-d[0] * k, -d[1] * k, range(wall, d)[1] * k];
    return [simple(isConvex(outline) ? [{ poly: outline, h }] : triangles(outline).map((poly) => ({ poly, h })), outline, wall)];
  }
  if (r.type === 'custom') return [custom(r, wall, outline, ov)];
  const g = rectilinear(wall);
  let comps: Component[];
  if (r.type === 'hip' && g) comps = g.maximal.map((q) => {
    const w = ([[q.x0, q.y0], [q.x1, q.y0], [q.x1, q.y1], [q.x0, q.y1]] as Vec2[]).map(([x, y]) => add(mul(g.e1, x), mul(g.e2, y))), f = hipFaces(w, k, ov);
    return simple(f, outline, w);
  });
  else if (r.type === 'hip' && isConvex(wall)) return [simple(hipFaces(wall, k, ov), outline, wall)];
  else if (g) comps = gableL(g, { ...r, overhang: ov }, k);
  else {
    const d = roofDir(r.ridge), [lo, hi] = range(wall, leftOf(d));
    return [simple(gableFaces(isConvex(outline) ? [outline] : triangles(outline), d, lo, hi, k), outline, wall)];
  }
  // buang bagian yang tertutup komponen lain
  comps.forEach((c, i) => {
    let ps = c.faces;
    comps.forEach((o, j) => {
      if (i === j) return;
      for (const f of o.cover) ps = ps.flatMap((p) => {
        const n: Vec2 = [p.h[0] - f.h[0], p.h[1] - f.h[1]], l = Math.hypot(...n);
        let over = f.poly;
        if (l < 1e-6) { const diff = f.h[2] - p.h[2]; if (diff < -1e-6 || (diff < 1e-6 && j > i)) return [p]; }
        else over = clipHalf(f.poly, [n[0] / l, n[1] / l], (f.h[2] - p.h[2]) / l);
        return solidPoly(over) ? subtractConvex(p.poly, over).map((poly) => ({ poly, h: p.h })) : [p];
      });
    });
    c.pieces = ps;
  });
  return r.type === 'hip' ? [simple(comps.flatMap((c) => c.pieces), outline, wall)] : comps;
}

function custom(r: Roof, wall: Vec2[], outline: Vec2[], ov: number): Component {
  const src = r.polygon.filter((v, i) => dist(v, r.polygon[(i + 1) % r.polygon.length]) > 1e-4), hOf = (p: Vec2) => {
    let b = 0, bd = Infinity;
    src.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; b = r.heights?.[r.polygon.indexOf(q)] ?? r.heights?.[i] ?? 0; } });
    return b;
  };
  const plane = (t: Vec2[], h: number[]): Plane => {
    const [a, b, c] = t, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) || 1e-9, u = h[1] - h[0], v = h[2] - h[0];
    const x = (u * (c[1] - a[1]) - v * (b[1] - a[1])) / d, z = (v * (b[0] - a[0]) - u * (c[0] - a[0])) / d;
    return [x, z, h[0] - x * a[0] - z * a[1]];
  };
  const hs = wall.map(hOf), core = triangles(wall).map((t) => ({ poly: t, h: plane(t, t.map(hOf)) })), first = core[0].h;
  if (wall.every((p, i) => Math.abs(evalAt(first, p) - hs[i]) < 1e-3)) return simple(isConvex(outline) ? [{ poly: outline, h: first }] : triangles(outline).map((poly) => ({ poly, h: first })), outline, wall);
  if (ov < 1e-3) return simple(core, outline, wall);
  // teritisan meneruskan kemiringan segitiga di sebelah dalamnya
  const n = wall.length, on = (p: Vec2, t: Vec2[]) => t.some((q) => dist(p, q) < 1e-6);
  const out = wall.map((p, i) => { const own = core.filter((c) => on(p, c.poly)); return own.reduce((s, c) => s + evalAt(c.h, outline[i]), 0) / (own.length || 1); });
  const ring = wall.flatMap((a, i) => {
    const j = (i + 1) % n, t1 = [a, wall[j], outline[j]], t2 = [a, outline[j], outline[i]];
    return [{ poly: t1, h: plane(t1, [hs[i], hs[j], out[j]]) }, { poly: t2, h: plane(t2, [hs[i], out[j], out[i]]) }];
  }).filter((p) => solidPoly(p.poly));
  return simple([...core, ...ring], outline, wall);
}

/* ------------------------------------------------------------------ mesh */

/** Profil tinggi permukaan di atas segmen a-b: ruas [t0, h0, t1, h1] */
function profile(a: Vec2, b: Vec2, pieces: Piece[]): [number, number, number, number][] {
  const L = dist(a, b), d = norm(sub(b, a)), out: [number, number, number, number][] = [];
  for (const p of pieces) {
    let t0 = 0, t1 = L;
    for (const h of halfPlanes(p.poly)) {
      const v = dot(d, h.n), w = h.d + 1e-5 - dot(a, h.n);
      if (Math.abs(v) < 1e-9) { if (w < 0) t1 = -1; } else if (v > 0) t1 = Math.min(t1, w / v); else t0 = Math.max(t0, w / v);
    }
    if (t1 - t0 > 1e-3) out.push([t0 / L, evalAt(p.h, lerp2(a, b, t0 / L)), t1 / L, evalAt(p.h, lerp2(a, b, t1 / L))]);
  }
  out.sort((x, y) => x[0] - y[0] || y[2] - x[2]);
  const res: typeof out = [];
  for (const s of out) { const l = res.at(-1); if (l && s[2] <= l[2] + 1e-4) continue; if (l && s[0] < l[2]) { const f = (l[2] - s[0]) / (s[2] - s[0]); s[1] += (s[3] - s[1]) * f; s[0] = l[2]; } res.push(s); }
  return res;
}

export interface RoofOptions { gable?: Id }
export function roofParts(r: Roof, opt: RoofOptions = {}): Part[] {
  const b = new MeshBuilder(), comps = roofComponents(r), base = r.offset, trim = r.matUnder, gable = opt.gable ?? r.matUnder;
  for (const c of comps) {
    const maxSlope = Math.max(0, ...c.pieces.map((p) => Math.hypot(p.h[0], p.h[1]))), T = Math.max(0.03, r.thickness) * Math.hypot(1, maxSlope);
    shell(b, c.pieces, base, T, r.mat, r.matUnder);
    fascia(b, c, base, T, trim, r.type === 'flat');
    if (r.type !== 'flat') { gables(b, c, base, gable); caps(b, c.pieces, base + T, r.mat); }
  }
  return b.build();
}

/** Kulit atas, bawah dan tepi; titik potongan lain disisipkan agar tepinya bertemu persis. */
function shell(b: MeshBuilder, pieces: Piece[], base: number, T: number, mat: Id, under: Id): void {
  const verts = pieces.flatMap((p) => p.poly);
  const full = pieces.map((p) => ({ h: p.h, poly: p.poly.flatMap((a, i) => {
    const c = p.poly[(i + 1) % p.poly.length], L = dist(a, c), d = norm(sub(c, a));
    if (L < 1e-5) return [];
    const mid = verts.map((v) => ({ v, t: dot(sub(v, a), d) })).filter(({ v, t }) => t > 1e-4 && t < L - 1e-4 && Math.abs(dot(sub(v, a), leftOf(d))) < 1e-5).sort((x, y) => x.t - y.t);
    return [a, ...mid.filter((m, k) => k === 0 || m.t - mid[k - 1].t > 1e-4).map((m) => m.v)];
  }) }));
  const edgeKey = (p: Vec2, q: Vec2) => `${Math.round(p[0] * 2000)},${Math.round(p[1] * 2000)}|${Math.round(q[0] * 2000)},${Math.round(q[1] * 2000)}`, seen = new Set<string>();
  for (const p of full) { if (signedArea(p.poly) < 0) p.poly.reverse(); p.poly.forEach((q, i) => seen.add(edgeKey(q, p.poly[(i + 1) % p.poly.length]))); }
  for (const { poly, h } of full) {
    if (poly.length < 3) continue;
    const g = Math.hypot(h[0], h[1]), k = Math.hypot(1, g), n: Vec3 = [-h[0] / k, 1 / k, -h[1] / k], upv: Vec2 = g > 1e-6 ? [h[0] / g, h[1] / g] : [0, -1], along: Vec2 = [-upv[1], upv[0]];
    const uv = (q: Vec3): Vec2 => [dot([q[0], q[2]], along), dot([q[0], q[2]], upv) * k], m = centroid(poly);
    const y = (q: Vec2, t: number) => v3(q, base + evalAt(h, q) + t);
    for (let i = 0; i < poly.length; i++) {
      const q = poly[i], s = poly[(i + 1) % poly.length];
      b.side = SIDE.top; b.face(mat, [y(m, T), y(q, T), y(s, T)], n, uv);
      b.side = SIDE.bottom; b.face(under, [y(m, 0), y(q, 0), y(s, 0)], [-n[0], -n[1], -n[2]], uv);
      if (!seen.has(edgeKey(s, q))) {
        b.side = SIDE.none;
        b.upright(under, q, s, base + evalAt(h, q), base + evalAt(h, s), base + evalAt(h, q) + T, base + evalAt(h, s) + T, leftOf(norm(sub(s, q))));
      }
    }
  }
}

/** Lisplang di sepanjang tepi luar; atap datar memperoleh parapet tipis. */
function fascia(b: MeshBuilder, c: Component, base: number, T: number, mat: Id, flat: boolean): void {
  const O = c.outline, out = offsetPolygon(O, 0.025), inn = flat ? offsetPolygon(O, -0.09) : O;
  const cx = O.map((_, i) => i);
  for (const i of cx) {
    if (c.skip[i]) continue;
    const j = (i + 1) % O.length, n = leftOf(norm(sub(O[j], O[i])));
    for (const [t0, h0, t1, h1] of flat ? [[0, 0, 1, 0]] : profile(O[i], O[j], c.pieces)) {
      const A = lerp2(out[i], out[j], t0), B = lerp2(out[i], out[j], t1), a = lerp2(inn[i], inn[j], t0), z = lerp2(inn[i], inn[j], t1);
      const lo = flat ? 0 : -0.05, hi = flat ? T + 0.22 : T + 0.015, low: Vec2 = [base + h0 + lo, base + h1 + lo], high: Vec2 = [base + h0 + hi, base + h1 + hi], g = (h1 - h0) / Math.max(1e-6, dist(A, B)), d = norm(sub(B, A)), k = Math.hypot(1, g);
      b.upright(mat, A, B, low[0], low[1], high[0], high[1], n, dist(out[i], A));
      b.upright(mat, a, z, low[0], low[1], high[0], high[1], mul(n, -1), dist(inn[i], a));
      const N: Vec3 = [(-d[0] * g) / k, 1 / k, (-d[1] * g) / k], uv: [Vec2, Vec2, Vec2, Vec2] = [[0, 0], [dist(A, B), 0], [dist(A, B), 0.03], [0, 0.03]];
      b.quad(mat, v3(A, high[0]), v3(B, high[1]), v3(z, high[1]), v3(a, high[0]), N, ...uv);
      b.quad(mat, v3(A, low[0]), v3(B, low[1]), v3(z, low[1]), v3(a, low[0]), [-N[0], -N[1], -N[2]], ...uv);
    }
  }
}

/** Dinding segitiga di atas tepi tapak (gewel); tebal 0,12 m ke dalam. */
function gables(b: MeshBuilder, c: Component, base: number, mat: Id): void {
  const W = c.wall, inn = offsetPolygon(W, -0.12);
  W.forEach((p, i) => {
    if (c.wallSkip[i]) return;
    const j = (i + 1) % W.length, n = leftOf(norm(sub(W[j], p)));
    for (const [t0, h0, t1, h1] of profile(p, W[j], c.faces)) {
      if (h0 < 0.01 && h1 < 0.01) continue;
      const A = lerp2(p, W[j], t0), B = lerp2(p, W[j], t1), a = lerp2(inn[i], inn[j], t0), z = lerp2(inn[i], inn[j], t1), y0 = base + Math.max(0, h0), y1 = base + Math.max(0, h1);
      b.side = SIDE.A; b.upright(mat, A, B, base, base, y0, y1, n, dist(p, A));
      b.side = SIDE.B; b.upright(mat, a, z, base, base, y0, y1, mul(n, -1), dist(inn[i], a));
      b.side = SIDE.none;
      b.quad(mat, v3(A, base), v3(B, base), v3(z, base), v3(a, base), [0, -1, 0], [0, 0], [1, 0], [1, 0.12], [0, 0.12]);
    }
  });
}

/** Nok dan jurai: bubungan pada lipatan cembung antar potongan. */
function caps(b: MeshBuilder, pieces: Piece[], base: number, mat: Id): void {
  const lines: { a: Vec2; b: Vec2; h: Plane }[] = [];
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
    const P = pieces[i], Q = pieces[j], n: Vec2 = [P.h[0] - Q.h[0], P.h[1] - Q.h[1]], l = Math.hypot(...n);
    if (l < 0.05) continue;
    for (let e = 0; e < P.poly.length; e++) {
      const a = P.poly[e], z = P.poly[(e + 1) % P.poly.length], L = dist(a, z), d = norm(sub(z, a));
      if (L < 0.02 || Math.abs(evalAt(P.h, a) - evalAt(Q.h, a)) > 1e-4 || Math.abs(evalAt(P.h, z) - evalAt(Q.h, z)) > 1e-4) continue;
      const t = Q.poly.filter((q) => Math.abs(dot(sub(q, a), leftOf(d))) < 1e-4).map((q) => dot(sub(q, a), d));
      if (t.length < 2) continue;
      const t0 = Math.max(0, Math.min(...t)), t1 = Math.min(L, Math.max(...t));
      if (t1 - t0 < 0.02) continue;
      const m = centroid(P.poly);
      if (evalAt(P.h, m) >= evalAt(Q.h, m)) continue;                  // lembah, bukan bubungan
      lines.push({ a: add(a, mul(d, t0)), b: add(a, mul(d, t1)), h: P.h });
    }
  }
  // sambungkan ruas segaris
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const p = lines[i], q = lines[j], d = norm(sub(p.b, p.a)), off = (v: Vec2) => Math.abs(dot(sub(v, p.a), leftOf(d)));
    if (off(q.a) > 1e-3 || off(q.b) > 1e-3 || Math.abs(evalAt(p.h, q.a) - evalAt(q.h, q.a)) > 1e-3 || Math.abs(evalAt(p.h, q.b) - evalAt(q.h, q.b)) > 1e-3) continue;
    const s = [q.a, q.b].map((v) => dot(sub(v, p.a), d)), L = dist(p.a, p.b);
    if (Math.min(...s) > L + 1e-3 || Math.max(...s) < -1e-3) continue;
    const t0 = Math.min(0, ...s), t1 = Math.max(L, ...s), o = p.a;
    p.a = add(o, mul(d, t0)); p.b = add(o, mul(d, t1));
    lines.splice(j, 1); j = i;
  }
  const tiled = /genteng|sirap/.test(mat), R = tiled ? 0.095 : 0.11, arc = (r: number): Vec2[] => {
    const o: Vec2[] = tiled ? Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * Math.PI; return [Math.cos(t) * r, Math.sin(t) * r * 0.85 - 0.02] as Vec2; }) : [[r, -0.02], [r * 0.3, 0.035], [-r * 0.3, 0.035], [-r, -0.02]];
    return [...o, [-r, -0.07], [r, -0.07]];
  };
  for (const { a, b: z, h } of lines) {
    const from = evalAt(h, a) <= evalAt(h, z) ? a : z, to = from === a ? z : a, L = dist(a, z), n = tiled ? Math.max(1, Math.round(L / 0.36)) : 1;
    for (let i = 0; i < n; i++) {
      const p = lerp2(from, to, i / n), q = lerp2(from, to, Math.min(1, (i + 1.12) / n)), lift = tiled ? 0.012 : 0;
      b.sweep(mat, [v3(p, base + evalAt(h, p) + lift), v3(q, base + evalAt(h, q))], arc(R), {});
    }
  }
}
