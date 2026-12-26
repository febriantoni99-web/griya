/** Snapping titik di denah: grid, sudut, ujung/tengah/perpanjangan dinding, kesejajaran dan tepi lahan. Murni, tanpa three.js. */
import type { HouseDoc, Id, Vec2 } from '../contracts';
import { add, closestOnSegment, cross, dist, dot, lerp2, mul, norm, sub, wallAt, wallLength, wallPath } from './geometry';
import { mm2 } from './tools/poly';

export type SnapType = 'bebas' | 'grid' | 'ujung' | 'tengah' | 'sudut' | 'pada' | 'perpanjangan' | 'sejajar' | 'arah';
export interface SnapDot { p: Vec2; type: 'ujung' | 'tengah' | 'sudut' }
export interface SnapLine { a: Vec2; b: Vec2; type: 'dinding' | 'pelat' | 'lahan' }
export interface SnapScene { dots: SnapDot[]; lines: SnapLine[] }
/** Garis bantu dari acuan (a) ke hasil snap (b) */
export interface Guide { a: Vec2; b: Vec2; type: 'perpanjangan' | 'sejajar' | 'arah' }
export interface SnapResult { p: Vec2; type: SnapType; guides: Guide[] }
export interface SnapOptions {
  grid: number;                 // meter, 0 = bebas
  angle: number;                // derajat, 0 = bebas; hanya berlaku bila ada origin
  radius: number;               // toleransi tangkap, meter
  origin?: Vec2 | null;
  off?: boolean;                // Shift
}

export function buildSnapScene(doc: HouseDoc, level: Id, o: { exclude?: ReadonlySet<Id>; inset?: number } = {}): SnapScene {
  const dots: SnapDot[] = [], lines: SnapLine[] = [], skip = o.exclude;
  const walls = Object.values(doc.walls).filter((w) => w.level === level && !skip?.has(w.id));
  for (const w of walls) {
    dots.push({ p: w.a, type: 'ujung' }, { p: w.b, type: 'ujung' }, { p: wallAt(w, wallLength(w) / 2).pos, type: 'tengah' });
    const path = wallPath(w);
    for (let i = 1; i < path.length; i++) lines.push({ a: path[i - 1], b: path[i], type: 'dinding' });
  }
  // dinding lantai di bawahnya, supaya dinding atas mudah ditumpuk
  const lv = doc.levels[level];
  const below = lv && Object.values(doc.levels).filter((l) => l.elevation < lv.elevation - 1e-6).sort((a, b) => b.elevation - a.elevation)[0];
  if (below) for (const w of Object.values(doc.walls)) if (w.level === below.id) dots.push({ p: w.a, type: 'sudut' }, { p: w.b, type: 'sudut' });
  // sudut & tepi pelat yang sudah terwakili dinding dilewati agar tidak berebut
  for (const s of Object.values(doc.slabs)) {
    if (s.level !== level || skip?.has(s.id) || s.kind === 'ceiling') continue;
    s.polygon.forEach((p, i) => {
      const q = s.polygon[(i + 1) % s.polygon.length], m = lerp2(p, q, 0.5);
      if (!walls.some((w) => dist(w.a, p) < 0.16 || dist(w.b, p) < 0.16)) dots.push({ p, type: 'sudut' });
      if (!walls.some((w) => closestOnSegment(m, w.a, w.b).dist < 0.16)) lines.push({ a: p, b: q, type: 'pelat' });
    });
  }
  for (const c of Object.values(doc.columns)) if (c.level === level && !skip?.has(c.id)) dots.push({ p: c.pos, type: 'sudut' });
  const k = o.inset ?? 0, W = doc.lot.width - k, D = doc.lot.depth - k, c: Vec2[] = [[k, k], [W, k], [W, D], [k, D]];
  c.forEach((p, i) => { dots.push({ p, type: 'sudut' }); lines.push({ a: p, b: c[(i + 1) % 4], type: 'lahan' }); });
  return { dots, lines };
}

const toStep = (v: number, g: number) => (g > 0 ? Math.round(v / g) * g : v);
const EXTEND = 6;               // jauh perpanjangan dinding yang masih ditawarkan
const cosDeg = (d: number) => Math.cos((d * Math.PI) / 180);

export function snapPoint(raw: Vec2, scene: SnapScene, o: SnapOptions): SnapResult {
  if (o.off) return { p: mm2(raw), type: 'bebas', guides: [] };
  const r = o.radius, origin = o.origin ?? null;

  let bestDot: SnapDot | null = null, bd = r;
  for (const d of scene.dots) {
    if (origin && dist(d.p, origin) < 2e-3) continue;
    const k = dist(d.p, raw) * (d.type === 'ujung' ? 0.8 : d.type === 'tengah' ? 1.4 : 1);
    if (k < bd) { bd = k; bestDot = d; }
  }
  if (bestDot) return { p: mm2(bestDot.p), type: bestDot.type, guides: [] };

  if (origin && o.angle > 0) return snapRay(raw, origin, scene, o);
  return snapFree(raw, scene, o);
}

/** Titik kedua sebuah garis: arah dikunci ke kelipatan sudut atau sejajar/tegak lurus dinding, lalu panjangnya di-snap. */
function snapRay(raw: Vec2, origin: Vec2, scene: SnapScene, o: SnapOptions): SnapResult {
  const v = sub(raw, origin), L = Math.hypot(v[0], v[1]);
  if (L < 1e-3) return { p: mm2(origin), type: 'bebas', guides: [] };
  const step = (o.angle * Math.PI) / 180, k = Math.round(Math.atan2(v[1], v[0]) / step) * step;
  let dir: Vec2 = [Math.cos(k), Math.sin(k)], parallel: SnapLine | null = null;
  let c = Math.max(dot(v, dir) / L, cosDeg(3.5));          // dinding miring baru menang bila lebih dekat dan < 3,5 derajat
  for (const l of scene.lines) {
    if (l.type !== 'dinding') continue;
    const d = norm(sub(l.b, l.a));
    for (const e of [d, mul(d, -1), [-d[1], d[0]] as Vec2, [d[1], -d[0]] as Vec2]) {
      const ce = dot(v, e) / L;
      if (ce > c + 1e-6) { c = ce; dir = e; parallel = l; }
    }
  }
  const t0 = dot(v, dir), guides: Guide[] = [];
  if (parallel) guides.push({ a: lerp2(parallel.a, parallel.b, 0.5), b: origin, type: 'arah' });

  let best: { t: number; type: SnapType; from?: Vec2; kind?: Guide['type'] } | null = null, bw = o.radius;
  const offer = (t: number, w: number, type: SnapType, from?: Vec2, kind?: Guide['type']) => {
    const e = Math.abs(t - t0) * w;
    if (t > 0.02 && e < bw) { bw = e; best = { t, type, from, kind }; }
  };
  for (const l of scene.lines) {
    const s = sub(l.b, l.a), den = cross(dir, s);
    if (Math.abs(den) < 1e-6) continue;
    const w = sub(l.a, origin), t = cross(w, s) / den, u = cross(w, dir) / den, len = Math.hypot(s[0], s[1]);
    if (u >= -1e-6 && u <= 1 + 1e-6) offer(t, 0.7, 'pada');
    else if (l.type === 'dinding' && (u < 0 ? -u : u - 1) * len < EXTEND) offer(t, 0.9, 'perpanjangan', u < 0 ? l.a : l.b, 'perpanjangan');
  }
  for (const d of scene.dots) for (const ax of [0, 1] as const) {
    if (d.type === 'tengah' || Math.abs(dir[ax]) < 1e-6) continue;
    offer((d.p[ax] - origin[ax]) / dir[ax], 1, 'sejajar', d.p, 'sejajar');
  }
  const hit = best as { t: number; type: SnapType; from?: Vec2; kind?: Guide['type'] } | null;
  const t = hit ? hit.t : Math.max(o.grid || 0.001, toStep(t0, o.grid));
  const p = mm2(add(origin, mul(dir, t)));
  if (hit?.from) guides.push({ a: hit.from, b: p, type: hit.kind! });
  return { p, type: hit?.type ?? (o.grid > 0 ? 'grid' : 'arah'), guides };
}

function snapFree(raw: Vec2, scene: SnapScene, o: SnapOptions): SnapResult {
  const r = o.radius;
  /** snap satu koordinat ke titik lain yang sejajar, atau ke grid */
  const axis = (ax: 0 | 1): { v: number; from?: Vec2 } => {
    let from: Vec2 | undefined, bw = r * 0.7;
    for (const d of scene.dots) {
      if (d.type === 'tengah') continue;
      const e = Math.abs(d.p[ax] - raw[ax]) + dist(d.p, raw) * 1e-4;
      if (e < bw) { bw = e; from = d.p; }
    }
    return from ? { v: from[ax], from } : { v: toStep(raw[ax], o.grid) };
  };

  let line: SnapLine | null = null, ext = false, bw = r;
  for (const l of scene.lines) {
    const c = closestOnSegment(raw, l.a, l.b), d = sub(l.b, l.a), L = Math.hypot(d[0], d[1]);
    if (L < 1e-6) continue;
    if (c.dist * 0.8 < bw) { bw = c.dist * 0.8; line = l; ext = false; continue; }
    if (l.type !== 'dinding') continue;
    const u = dot(sub(raw, l.a), d) / (L * L), off = Math.abs(cross(d, sub(raw, l.a))) / L;
    if ((u < 0 || u > 1) && (u < 0 ? -u : u - 1) * L < EXTEND && off < bw) { bw = off; line = l; ext = true; }
  }
  if (line) {
    const { a, b } = line, d = norm(sub(b, a)), L = dist(a, b);
    const main = Math.abs(d[0]) >= Math.abs(d[1]) ? 0 : 1;
    let t: number, from: Vec2 | undefined;
    if (Math.abs(d[1 - main]) < 1e-6) { const x = axis(main as 0 | 1); t = (x.v - a[main]) / d[main]; from = x.from; } else t = toStep(dot(sub(raw, a), d), o.grid);
    if (!ext) t = Math.max(0, Math.min(L, t));
    const p = mm2(add(a, mul(d, t))), guides: Guide[] = [];
    if (ext) guides.push({ a: t < 0 ? a : b, b: p, type: 'perpanjangan' });
    if (from && dist(from, p) > 1e-3) guides.push({ a: from, b: p, type: 'sejajar' });
    return { p, type: ext ? 'perpanjangan' : 'pada', guides };
  }
  const x = axis(0), z = axis(1), p = mm2([x.v, z.v]), guides: Guide[] = [];
  for (const q of [x.from, z.from]) if (q) guides.push({ a: q, b: p, type: 'sejajar' });
  return { p, type: guides.length ? 'sejajar' : o.grid > 0 ? 'grid' : 'bebas', guides };
}
