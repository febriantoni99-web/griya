/**
 * Denah dinding: penampang sepanjang garis tengah dan sambungan sudut.
 * Setiap dinding memperoleh poligon denahnya sendiri; poligon-poligon di satu simpul berbagi titik yang sama
 * (miter), sehingga tidak ada celah dan tidak ada muka yang bertumpuk.
 */
import type { Opening, Vec2, Wall } from '../../contracts';
import { add, closestOnWall, cross, dist, dot, leftOf, lerp2, mul, norm, segmentHit, sub, wallAt, wallPath } from '../geometry';

/** Penampang: titik sisi A (l), sisi B (r), koordinat u masing-masing, normal sisi A. */
export interface Sec { s: number; l: Vec2; r: Vec2; ul: number; ur: number; n: Vec2 }
export interface Cap { mid: Vec2[]; bevelL: boolean; bevelR: boolean }   // titik di antara l dan r
export interface WallRun { secs: Sec[]; start: Cap; end: Cap }
export interface WallPlan { runs: WallRun[] }

const JOIN = 5e-3;                 // ujung dianggap satu simpul
const MITER = 2.6;                 // batas runcing miter, kali setengah tebal
const topOf = (w: Wall) => w.base + w.height;
const overlapY = (a: Wall, b: Wall) => Math.min(topOf(a), topOf(b)) - Math.max(a.base, b.base) > 0.01;

/** Penampang mentah: verteks busur + tepi bukaan. Busur diluruskan selebar bukaan agar kusen rapat. */
export function wallSections(w: Wall, ops: Opening[]): Sec[] {
  const path = wallPath(w), curved = path.length > 2, h = w.thickness / 2;
  let pts: { c: Vec2; s: number; flat?: Vec2 }[] = [];
  let run = 0;
  path.forEach((c, i) => { if (i) run += dist(path[i - 1], c); pts.push({ c, s: run }); });
  const L = run;
  for (const o of ops) {
    const s0 = o.at - o.width / 2, s1 = o.at + o.width / 2;
    if (curved) {
      const { pos, dir } = wallAt(w, o.at);
      pts = pts.filter((p, i) => i === 0 || i === pts.length - 1 || p.flat || p.s < s0 - 0.24 || p.s > s1 + 0.24);
      if (s0 > 1e-3) pts.push({ c: add(pos, mul(dir, -o.width / 2)), s: s0, flat: leftOf(dir) });
      if (s1 < L - 1e-3) pts.push({ c: add(pos, mul(dir, o.width / 2)), s: s1, flat: leftOf(dir) });
      pts.sort((a, b) => a.s - b.s);
    } else for (const s of [s0, s1]) {
      if (s > 1e-3 && s < L - 1e-3 && !pts.some((p) => Math.abs(p.s - s) < 1e-4)) pts.push({ c: lerp2(w.a, w.b, s / L), s });
    }
  }
  pts.sort((a, b) => a.s - b.s);
  return pts.map((p, i) => {
    const n0 = leftOf(norm(sub(p.c, pts[Math.max(0, i - 1)].c))), n1 = leftOf(norm(sub(pts[Math.min(pts.length - 1, i + 1)].c, p.c)));
    const a = i === 0 ? n1 : n0, b = i === pts.length - 1 ? a : n1, n = norm(add(a, b));
    const off = p.flat ? mul(p.flat, h) : mul(n, h / Math.max(0.5, dot(n, a)));
    return { s: p.s, l: add(p.c, off), r: sub(p.c, off), ul: p.s, ur: p.s, n };
  });
}

interface Corner { p: Vec2; param: number; bevel?: Vec2 }
interface Arm {
  wall: Wall; node: Vec2; dir: Vec2; h: number;
  L: Vec2[]; R: Vec2[];            // sisi kiri/kanan dilihat ke arah menjauhi simpul
  through: boolean;
  run?: WallRun; atEnd?: boolean;
  lc?: Corner; rc?: Corner;
}
const EXT = 4;
const FREE: Cap = { mid: [], bevelL: false, bevelR: false };

/** Titik potong dua garis sisi yang paling dekat simpul; param = indeks pecahan pada `a` / `b`. */
function meet(a: Vec2[], b: Vec2[], node: Vec2, extB: number): { p: Vec2; pa: number; pb: number } | null {
  const ext = (q: Vec2[], e: number): Vec2[] => [add(q[0], mul(norm(sub(q[0], q[1])), e)), ...q];
  const A = ext(a, EXT), B = ext(b, extB);
  let best: { p: Vec2; pa: number; pb: number } | null = null, bd = Infinity;
  for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < B.length; j++) {
    const h = segmentHit(A[i], A[i + 1], B[j], B[j + 1]);
    if (!h) continue;
    const d = dist(h.point, node);
    if (d < bd - 1e-9) { bd = d; best = { p: h.point, pa: i ? i - 1 + h.t : (h.t - 1) * EXT, pb: j ? j - 1 + h.u : (h.u - 1) * extB }; }
  }
  return best;
}
const paramOn = (line: Vec2[], p: Vec2): number => {
  let best = 0, bd = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const d = sub(line[i + 1], line[i]), t = Math.max(0, Math.min(1, dot(sub(p, line[i]), d) / (dot(d, d) || 1))), k = dist(p, lerp2(line[i], line[i + 1], t));
    if (k < bd) { bd = k; best = i + t; }
  }
  return best;
};

/** Hitung sudut kiri lengan i dan sudut kanan tetangganya j sekaligus. */
function joinPair(i: Arm, j: Arm): void {
  const square = (x: Arm, left: boolean): Corner => ({ p: (left ? x.L : x.R)[0], param: 0 });
  let gap = Math.atan2(i.dir[1], i.dir[0]) - Math.atan2(j.dir[1], j.dir[0]);
  while (gap <= 1e-9) gap += 2 * Math.PI;
  while (gap > 2 * Math.PI + 1e-9) gap -= 2 * Math.PI;
  const straightish = Math.abs(gap - Math.PI) < 0.5, thru = i.through || j.through;
  const x = meet(i.L, j.R, i.node, j.through ? 0.01 : EXT), hm = Math.max(i.h, j.h);
  if (!x || (!thru && straightish && dist(x.p, i.node) > MITER * hm)) { i.lc = square(i, true); j.rc = square(j, false); return; }
  if (!thru && gap > Math.PI && dist(x.p, i.node) > MITER * hm) {
    const pi = sub(i.L[0], mul(i.dir, i.h)), pj = sub(j.R[0], mul(j.dir, j.h)), bevel = lerp2(pi, pj, 0.5);
    i.lc = { p: pi, param: -i.h, bevel }; j.rc = { p: pj, param: -j.h, bevel };
    return;
  }
  i.lc = { p: x.p, param: x.pa }; j.rc = { p: x.p, param: x.pb };
}

function resolveNode(arms: Arm[], via: { wall: Wall; secs: Sec[]; s: number } | null): void {
  const real = arms.length;
  if (via) {
    const { dir } = wallAt(via.wall, via.s), node = arms[0].node;
    const stretch = (q: Vec2[]): Vec2[] => [add(q[0], mul(norm(sub(q[0], q[1])), 0.5)), ...q, add(q.at(-1)!, mul(norm(sub(q.at(-1)!, q.at(-2)!)), 0.5))];
    const l = stretch(via.secs.map((k) => k.l)), r = stretch(via.secs.map((k) => k.r)), h = via.wall.thickness / 2;
    arms = [...arms, { wall: via.wall, node, dir, h, L: l, R: r, through: true }, { wall: via.wall, node, dir: mul(dir, -1), h, L: r, R: l, through: true }];
  }
  if (arms.length === 1) { arms[0].lc = { p: arms[0].L[0], param: 0 }; arms[0].rc = { p: arms[0].R[0], param: 0 }; apply(arms[0], []); return; }
  const order = [...arms].sort((a, b) => Math.atan2(b.dir[1], b.dir[0]) - Math.atan2(a.dir[1], a.dir[0]));
  order.forEach((a, k) => { const b = order[(k + 1) % order.length]; if (!(a.through && b.through)) joinPair(a, b); });
  for (let k = 0; k < order.length; k++) {
    const a = order[k];
    if (a.through) continue;
    let core: Vec2[] = [a.node];
    if (via) {
      const V = arms[real], face = cross(a.dir, V.dir) > 0 === cross(leftOf(V.dir), V.dir) > 0 ? V.L : V.R;
      const next = order[(k + 1) % order.length], prev = order[(k + order.length - 1) % order.length];
      const onFace = (c: Corner): Vec2 => {
        const far = add(a.node, mul(sub(a.node, c.p), 0.2));
        for (let i = 0; i + 1 < face.length; i++) { const h = segmentHit(c.p, far, face[i], face[i + 1]); if (h) return h.point; }
        return a.node;
      };
      const p0 = next.through ? a.lc!.p : onFace(a.lc!), p1 = prev.through ? a.rc!.p : onFace(a.rc!);
      const t0 = paramOn(face, p0), t1 = paramOn(face, p1);
      const between = face.filter((_, i) => i > Math.min(t0, t1) + 1e-3 && i < Math.max(t0, t1) - 1e-3);
      if (t0 > t1) between.reverse();
      core = [...(next.through ? [] : [p0]), ...between, ...(prev.through ? [] : [p1])];
    }
    apply(a, core);
  }
}

/** Tulis hasil sambungan ke ujung run dinding dan jepit penampang yang terlewati sudut dalam. */
function apply(a: Arm, core: Vec2[]): void {
  const { run, atEnd } = a, secs = run!.secs, n = secs.length;
  const mid = [...(a.lc!.bevel ? [a.lc!.bevel] : []), ...core, ...(a.rc!.bevel ? [a.rc!.bevel] : [])];
  const write = (left: boolean, c: Corner) => {
    const get = (k: number) => secs[atEnd ? n - 1 - k : k], e = get(0), raw = left ? e.l : e.r, f = Math.floor(c.param), sg = atEnd ? -1 : 1;
    const u = c.param <= 0 ? e.s - sg * dist(raw, c.p) : lerp2([get(Math.min(f, n - 1)).s, 0], [get(Math.min(f + 1, n - 1)).s, 0], c.param - f)[0];
    for (let k = 0; k < n - 1; k++) {
      if (k > 0 && k > c.param - 1e-6) break;
      const q = get(k);
      if (left) { q.l = c.p; q.ul = u; } else { q.r = c.p; q.ur = u; }
    }
  };
  if (atEnd) { write(false, a.lc!); write(true, a.rc!); run!.end = { mid: mid.reverse(), bevelL: !!a.rc!.bevel, bevelR: !!a.lc!.bevel }; }
  else { write(true, a.lc!); write(false, a.rc!); run!.start = { mid, bevelL: !!a.lc!.bevel, bevelR: !!a.rc!.bevel }; }
}

const len = (w: Wall) => { const p = wallPath(w); let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; };

/** Rencana semua dinding pada satu lantai. Pagar hanya bersambung dengan pagar, dinding dengan dinding/partisi. */
export function planWalls(walls: Wall[], opsOf: (id: string) => Opening[]): Map<string, WallPlan> {
  const out = new Map<string, WallPlan>();
  const group = (list: Wall[]) => {
    const raw = new Map(list.map((w) => [w.id, wallSections(w, opsOf(w.id))])), length = new Map(list.map((w) => [w.id, len(w)]));
    // persilangan X: dinding yang lebih rendah (atau id lebih besar) dibelah
    const breaks = new Map<string, { s: number; via: Wall; at: number }[]>();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (!overlapY(a, b)) continue;
      const pa = wallPath(a), pb = wallPath(b);
      let sa = 0;
      for (let m = 0; m + 1 < pa.length; m++) {
        const la = dist(pa[m], pa[m + 1]);
        let sb = 0;
        for (let k = 0; k + 1 < pb.length; k++) {
          const lb = dist(pb[k], pb[k + 1]), h = segmentHit(pa[m], pa[m + 1], pb[k], pb[k + 1]);
          if (h) {
            const s = sa + h.t * la, t = sb + h.u * lb, ma = b.thickness / 2 + 0.02, mb = a.thickness / 2 + 0.02;
            if (s > ma && s < length.get(a.id)! - ma && t > mb && t < length.get(b.id)! - mb) {
              const cutA = topOf(a) < topOf(b) - 1e-6 || (Math.abs(topOf(a) - topOf(b)) <= 1e-6 && a.id > b.id);
              const [v, via, vs, at] = cutA ? [a, b, s, t] : [b, a, t, s];
              const l = breaks.get(v.id) ?? [];
              if (!l.some((q) => Math.abs(q.s - vs) < 0.02)) l.push({ s: vs, via, at });
              breaks.set(v.id, l);
            }
          }
          sb += lb;
        }
        sa += la;
      }
    }
    const ends: { arm: Arm; via?: { wall: Wall; s: number } }[] = [];
    for (const w of list) {
      const secs = raw.get(w.id)!.map((s) => ({ ...s })), runs: WallRun[] = [], cuts = (breaks.get(w.id) ?? []).sort((a, b) => a.s - b.s);
      const mk = (list2: Sec[]): WallRun => { const r: WallRun = { secs: list2, start: FREE, end: FREE }; runs.push(r); return r; };
      const arm = (r: WallRun, atEnd: boolean): Arm => {
        const q = atEnd ? [...r.secs].reverse() : r.secs;
        const L = q.map((k) => (atEnd ? k.r : k.l)), R = q.map((k) => (atEnd ? k.l : k.r)), c = q.map((k) => lerp2(k.l, k.r, 0.5));
        return { wall: w, node: c[0], dir: norm(sub(c[1], c[0])), h: w.thickness / 2, L, R, through: false, run: r, atEnd };
      };
      let rest = secs;
      let prev: { s: number; via: Wall; at: number } | null = null;
      for (const c of cuts) {
        const { pos, left } = wallAt(w, c.s), o = mul(left, w.thickness / 2);
        const sec = (): Sec => ({ s: c.s, l: add(pos, o), r: sub(pos, o), ul: c.s, ur: c.s, n: left });
        const r = mk([...rest.filter((k) => k.s < c.s - 1e-3), sec()]);
        ends.push({ arm: arm(r, false), via: prev ? { wall: prev.via, s: prev.at } : undefined }, { arm: arm(r, true), via: { wall: c.via, s: c.at } });
        rest = [sec(), ...rest.filter((k) => k.s > c.s + 1e-3)];
        prev = c;
      }
      const r = mk(rest);
      ends.push({ arm: arm(r, false), via: prev ? { wall: prev.via, s: prev.at } : undefined }, { arm: arm(r, true) });
      out.set(w.id, { runs });
    }
    const done = new Set<Arm>();
    for (const e of ends) {
      if (done.has(e.arm)) continue;
      const cluster = [e.arm];
      done.add(e.arm);
      for (const f of ends) {
        if (done.has(f.arm) || dist(f.arm.node, e.arm.node) > JOIN || !cluster.some((c) => overlapY(c.wall, f.arm.wall))) continue;
        if ((e.via?.wall.id ?? '') !== (f.via?.wall.id ?? '')) continue;
        cluster.push(f.arm); done.add(f.arm);
      }
      const node = cluster[0].node;
      for (const c of cluster) c.node = node;
      let via = e.via ?? null;
      if (!via) {
        let bd = Infinity;
        for (const v of list) {
          if (cluster.some((c) => c.wall.id === v.id) || !cluster.some((c) => overlapY(c.wall, v))) continue;
          const c = closestOnWall(v, node);
          if (c.dist <= v.thickness / 2 + 0.02 && c.dist < bd && dist(node, v.a) > JOIN && dist(node, v.b) > JOIN) { bd = c.dist; via = { wall: v, s: c.s }; }
        }
      }
      resolveNode(cluster, via ? { ...via, secs: raw.get(via.wall.id)! } : null);
    }
  };
  group(walls.filter((w) => w.kind !== 'fence'));
  group(walls.filter((w) => w.kind === 'fence'));
  return out;
}

/** Poligon denah satu run (untuk tes dan penampang). */
export function runOutline(r: WallRun): Vec2[] {
  const n = r.secs.length, p = [...r.secs.map((s) => s.l), ...r.end.mid, ...r.secs.map((s) => s.r).reverse(), ...[...r.start.mid].reverse()];
  return n ? p.filter((q, i) => dist(q, p[(i + 1) % p.length]) > 1e-7) : [];
}
