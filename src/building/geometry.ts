/**
 * Geometri murni yang dipakai bersama oleh mesher, alat bangun, navigasi, denah dan validasi.
 * Tidak bergantung pada three.js. Milik Lead: pakai fungsi ini, jangan membuat versi tandingan.
 */
import type { AssetMeta, HouseDoc, InteractionPoint, Item, Level, Opening, Stair, Vec2, Vec3, Wall } from '../contracts';

export const EPS = 1e-6;
export const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
export const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
export const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
export const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
export const cross = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];
export const len = (a: Vec2): number => Math.hypot(a[0], a[1]);
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const norm = (a: Vec2): Vec2 => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
export const lerp2 = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/**
 * Normal KIRI dari arah d, dilihat dari atas (x kanan, z ke bawah layar).
 * Berjalan ke -Z, kiri = -X. Sisi A dinding berada di arah leftOf(b - a).
 */
export const leftOf = (d: Vec2): Vec2 => [d[1], -d[0]];

/** Rotasi seperti three.js rotation.y */
export function rotY(p: Vec2, r: number): Vec2 {
  const c = Math.cos(r), s = Math.sin(r);
  return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
}

/* ---------------------------------------------------------------- poligon */

export function signedArea(p: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) s += cross(p[i], p[(i + 1) % p.length]);
  return s / 2;
}
export const area = (p: Vec2[]): number => Math.abs(signedArea(p));
export function centroid(p: Vec2[]): Vec2 {
  const a = signedArea(p);
  if (Math.abs(a) < EPS) return mul(p.reduce(add, [0, 0]), 1 / Math.max(1, p.length));
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length], c = cross(p[i], q);
    x += (p[i][0] + q[0]) * c; z += (p[i][1] + q[1]) * c;
  }
  return [x / (6 * a), z / (6 * a)];
}
export function pointInPolygon(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > pt[1] !== zj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export function closestOnSegment(p: Vec2, a: Vec2, b: Vec2): { point: Vec2; t: number; dist: number } {
  const d = sub(b, a), l2 = dot(d, d);
  const t = l2 < EPS ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), d) / l2));
  const point = lerp2(a, b, t);
  return { point, t, dist: dist(p, point) };
}
/** Titik potong segmen terbuka, atau null */
export function segmentHit(a: Vec2, b: Vec2, c: Vec2, d: Vec2): { point: Vec2; t: number; u: number } | null {
  const r = sub(b, a), s = sub(d, c), den = cross(r, s);
  if (Math.abs(den) < EPS) return null;
  const t = cross(sub(c, a), s) / den, u = cross(sub(c, a), r) / den;
  return t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS ? { point: add(a, mul(r, t)), t, u } : null;
}
/** Uji tumpang tindih poligon konveks (SAT). `gap` > 0 = toleransi penetrasi dalam meter. */
export function convexOverlap(a: Vec2[], b: Vec2[], gap = 0.005): boolean {
  for (const [p, q] of [[a, b], [b, a]]) {
    for (let i = 0; i < p.length; i++) {
      const n = norm(leftOf(sub(p[(i + 1) % p.length], p[i])));
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const v of p) { const k = dot(v, n); a0 = Math.min(a0, k); a1 = Math.max(a1, k); }
      for (const v of q) { const k = dot(v, n); b0 = Math.min(b0, k); b1 = Math.max(b1, k); }
      if (a1 - gap <= b0 || b1 - gap <= a0) return false;
    }
  }
  return true;
}
export const rectPoly = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/* ---------------------------------------------------------------- dinding */

/** Titik-titik garis tengah dinding (2 titik bila lurus). Segmen busur ~0,2 m. */
export function wallPath(w: Pick<Wall, 'a' | 'b' | 'bulge'>): Vec2[] {
  if (Math.abs(w.bulge) < 1e-3) return [w.a, w.b];
  const chord = dist(w.a, w.b), half = chord / 2;
  const s = w.bulge * half;                                  // sagitta bertanda
  const R = (half * half + s * s) / (2 * Math.abs(s));
  const dir = norm(sub(w.b, w.a)), nrm = leftOf(dir), sg = Math.sign(s);
  const mid = lerp2(w.a, w.b, 0.5);
  const center = add(mid, mul(nrm, s - sg * R));
  const half0 = Math.atan2(half, R - Math.abs(s));           // setengah sudut busur, bisa > 90 derajat
  const n = Math.max(6, Math.ceil((2 * half0 * R) / 0.2));
  const out: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = -half0 + (2 * half0 * i) / n;
    out.push(add(center, add(mul(dir, R * Math.sin(t)), mul(nrm, sg * R * Math.cos(t)))));
  }
  out[0] = w.a; out[n] = w.b;
  return out;
}
export function pathLength(p: Vec2[]): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]);
  return l;
}
export const wallLength = (w: Pick<Wall, 'a' | 'b' | 'bulge'>): number => pathLength(wallPath(w));

/** Posisi dan arah pada jarak s meter dari awal dinding */
export function wallAt(w: Pick<Wall, 'a' | 'b' | 'bulge'>, s: number): { pos: Vec2; dir: Vec2; left: Vec2 } {
  const p = wallPath(w);
  let rest = Math.max(0, s);
  for (let i = 1; i < p.length; i++) {
    const l = dist(p[i - 1], p[i]);
    if (rest <= l || i === p.length - 1) {
      const dir = norm(sub(p[i], p[i - 1]));
      return { pos: add(p[i - 1], mul(dir, Math.min(rest, l))), dir, left: leftOf(dir) };
    }
    rest -= l;
  }
  const dir = norm(sub(w.b, w.a));
  return { pos: w.b, dir, left: leftOf(dir) };
}
/** Titik terdekat di garis tengah dinding. side: 'A' bila p berada di kiri a->b */
export function closestOnWall(w: Pick<Wall, 'a' | 'b' | 'bulge'>, p: Vec2): { pos: Vec2; s: number; dist: number; side: 'A' | 'B'; dir: Vec2 } {
  const path = wallPath(w);
  let best = { pos: w.a, s: 0, dist: Infinity, side: 'A' as 'A' | 'B', dir: [1, 0] as Vec2 }, run = 0;
  for (let i = 1; i < path.length; i++) {
    const c = closestOnSegment(p, path[i - 1], path[i]), l = dist(path[i - 1], path[i]);
    if (c.dist < best.dist) {
      const dir = norm(sub(path[i], path[i - 1]));
      best = { pos: c.point, s: run + c.t * l, dist: c.dist, side: dot(sub(p, c.point), leftOf(dir)) >= 0 ? 'A' : 'B', dir };
    }
    run += l;
  }
  return best;
}
/** Transform bukaan di ruang dunia (x,z) + rot. Sumbu X lokal aset sejajar a->b; +Z lokal = sisi B, atau A bila flip. */
export function openingTransform(w: Wall, o: Pick<Opening, 'at' | 'flip'>): { pos: Vec2; rot: number; dir: Vec2 } {
  const { pos, dir } = wallAt(w, o.at);
  const rot = Math.atan2(-dir[1], dir[0]) + (o.flip ? Math.PI : 0);
  return { pos, rot, dir };
}
/** Rotasi item 'wall' agar +Z lokalnya menjauh dari dinding pada sisi tertentu, dan titik pada muka dinding. */
export function wallMount(w: Wall, s: number, side: 'A' | 'B'): { pos: Vec2; rot: number } {
  const { pos, left } = wallAt(w, s);
  const n: Vec2 = side === 'A' ? left : mul(left, -1);
  return { pos: add(pos, mul(n, w.thickness / 2)), rot: Math.atan2(n[0], n[1]) };
}

/* ---------------------------------------------------------------- item */

export function itemLevelY(doc: HouseDoc, e: { level: string }): number { return doc.levels[e.level]?.elevation ?? 0; }

export function localToWorld(item: Pick<Item, 'pos' | 'rot'>, p: Vec3, levelY: number): Vec3 {
  const [x, z] = rotY([p[0], p[2]], item.rot);
  return [item.pos[0] + x, levelY + item.pos[1] + p[1], item.pos[2] + z];
}
/** Kotak-kotak tabrakan item di ruang dunia: tapak konveks + rentang tinggi absolut */
export function itemColliders(item: Pick<Item, 'pos' | 'rot'>, meta: AssetMeta, levelY: number): { poly: Vec2[]; y0: number; y1: number }[] {
  return meta.colliders.map((c) => {
    const hx = c.size[0] / 2, hz = c.size[2] / 2;
    const poly = rectPoly(-hx, -hz, hx, hz).map((q) => {
      const r = c.rotY ? rotY(q, c.rotY) : q;
      const [x, z] = rotY([r[0] + c.center[0], r[1] + c.center[2]], item.rot);
      return [item.pos[0] + x, item.pos[2] + z] as Vec2;
    });
    const y = levelY + item.pos[1] + c.center[1];
    return { poly, y0: y - c.size[1] / 2, y1: y + c.size[1] / 2 };
  });
}
/** Tapak persegi (bbox) item di ruang dunia */
export function itemFootprint(item: Pick<Item, 'pos' | 'rot'>, meta: AssetMeta, grow = 0): Vec2[] {
  const { min, max } = meta.bbox;
  return rectPoly(min[0] - grow, min[2] - grow, max[0] + grow, max[2] + grow).map((q) => {
    const [x, z] = rotY(q, item.rot);
    return [item.pos[0] + x, item.pos[2] + z] as Vec2;
  });
}
/**
 * Titik interaksi di ruang dunia. `approach` selalu di lantai. Benda dinding dan benda di atas furnitur (TV) bisa berada
 * pada tinggi berapa pun, jadi pose berdiri/jongkok pada keduanya ikut dikunci ke lantai.
 */
export function interactionWorld(item: Item, p: InteractionPoint, levelY: number): { pos: Vec3; approach: Vec3; facing: number } {
  const pos = localToWorld(item, p.pos, levelY), approach = localToWorld(item, p.approach, levelY);
  approach[1] = levelY;
  if ((item.wall || item.parent) && (p.pose === 'stand' || p.pose === 'squat')) pos[1] = levelY;
  return { pos, approach, facing: p.facing + item.rot };
}

/* ---------------------------------------------------------------- tangga */

export interface Tread { poly: Vec2[]; y: number; landing: boolean }   // y = muka atas, relatif level.elevation
export interface StairLayout {
  rise: number; riser: number; steps: number;
  treads: Tread[];
  footprint: Vec2[];                 // selubung konveks/persegi luar, sekaligus void minimal di lantai atas
  centerline: Vec3[];                // y relatif level.elevation; dari lantai bawah sampai lantai atas
  bottom: { pos: Vec2; dir: Vec2 };  // berdiri di sini sebelum naik
  top: { pos: Vec2; dir: Vec2 };     // titik tiba di lantai atas
  center?: Vec2;                     // spiral: poros
  radius?: number;
}
export const MAX_RISER = 0.19;

export function stairLayout(s: Stair, from: Level, to: Level): StairLayout {
  const rise = to.elevation - from.elevation;
  const steps = Math.max(2, Math.ceil(Math.abs(rise) / MAX_RISER));
  const riser = rise / steps, n = steps - 1, W = s.width, h = W / 2, t = s.turn;
  const treads: Tread[] = [];
  const line: Vec3[] = [[0, 0, 0.35]];
  const world = (p: Vec2): Vec2 => add(s.pos, rotY(p, s.rot));
  const push = (poly: Vec2[], i: number, landing = false) => treads.push({ poly, y: riser * (i + 1), landing });
  // sumbu lokal: naik ke -Z; belok kiri (turn=1) berarti ke -X
  let foot: Vec2[] = [], top: Vec2 = [0, 0], topDir: Vec2 = [0, -1], center: Vec2 | undefined, radius: number | undefined;

  if (s.type === 'straight') {
    for (let i = 0; i < n; i++) push(rectPoly(-h, -(i + 1) * s.run, h, -i * s.run), i);
    const L = n * s.run;
    line.push([0, riser * 0.5, 0], [0, rise, -L]);
    foot = rectPoly(-h, -L, h, 0); top = [0, -L - 0.35];
  } else if (s.type === 'L') {
    const n1 = Math.floor((n - 1) / 2), n2 = n - 1 - n1, z1 = -n1 * s.run;
    for (let i = 0; i < n1; i++) push(rectPoly(-h, -(i + 1) * s.run, h, -i * s.run), i);
    push(rectPoly(-h, z1 - W, h, z1), n1, true);
    for (let i = 0; i < n2; i++) {
      const x0 = -t * (h + i * s.run), x1 = -t * (h + (i + 1) * s.run);
      push(rectPoly(Math.min(x0, x1), z1 - W, Math.max(x0, x1), z1), n1 + 1 + i);
    }
    const yL = riser * (n1 + 1), xe = -t * (h + n2 * s.run), zc = z1 - h;
    line.push([0, 0, 0], [0, yL, z1], [0, yL, zc], [-t * h, yL, zc], [xe, rise, zc]);
    foot = rectPoly(Math.min(h, -h, xe), z1 - W, Math.max(h, -h, xe), 0);
    top = [xe - t * 0.35, zc]; topDir = [-t, 0];
  } else if (s.type === 'U') {
    const gap = 0.1, n1 = Math.floor((n - 1) / 2), n2 = n - 1 - n1, z1 = -n1 * s.run, x2 = -t * (W + gap);
    for (let i = 0; i < n1; i++) push(rectPoly(-h, -(i + 1) * s.run, h, -i * s.run), i);
    push(rectPoly(Math.min(h, -h, x2 - h), z1 - W, Math.max(h, -h, x2 + h), z1), n1, true);
    for (let i = 0; i < n2; i++) push(rectPoly(x2 - h, z1 + i * s.run, x2 + h, z1 + (i + 1) * s.run), n1 + 1 + i);
    const yL = riser * (n1 + 1), ze = z1 + n2 * s.run, zc = z1 - h;
    line.push([0, 0, 0], [0, yL, z1], [0, yL, zc], [x2, yL, zc], [x2, yL, z1], [x2, rise, ze]);
    foot = rectPoly(Math.min(-h, x2 - h), z1 - W, Math.max(h, x2 + h), Math.max(0, ze));
    top = [x2, ze + 0.35]; topDir = [0, 1];
  } else {
    const core = 0.06, rm = core + W * 0.6, R = core + W, da = Math.min(Math.PI / 6, Math.max(s.run / rm, 0.3));
    const c: Vec2 = [-t * rm, 0];
    // sudut: a=0 pada titik awal (origin), berputar sambil naik ke -Z lebih dulu
    const at = (r: number, a: number): Vec2 => [c[0] + t * r * Math.cos(a), c[1] - r * Math.sin(a)];
    for (let i = 0; i < n; i++) {
      const a0 = i * da, a1 = a0 + da;
      push([at(core, a0), at(R, a0), at(R, (a0 + a1) / 2), at(R, a1), at(core, a1)], i);
      const p = at(rm, a0 + da / 2);
      line.push([p[0], riser * (i + 1), p[1]]);
    }
    const ae = n * da, e = at(rm, ae);
    line.push([e[0], rise, e[1]]);
    topDir = [-t * Math.sin(ae), -Math.cos(ae)];
    top = add(e, mul(topDir, 0.35));
    for (let i = 0; i < 16; i++) foot.push([c[0] + R * Math.cos((i * Math.PI) / 8), c[1] + R * Math.sin((i * Math.PI) / 8)]);
    center = world(c); radius = R;
  }
  line.push([top[0], rise, top[1]]);
  return {
    rise, riser, steps,
    treads: treads.map((k) => ({ ...k, poly: k.poly.map(world) })),
    footprint: foot.map(world),
    centerline: line.map((p) => { const w = world([p[0], p[2]]); return [w[0], p[1], w[1]] as Vec3; }),
    bottom: { pos: world([0, 0.35]), dir: rotY([0, -1], s.rot) },
    top: { pos: world(top), dir: rotY(topDir, s.rot) },
    center, radius,
  };
}
