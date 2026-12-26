/** Penempatan: bukaan, benda, tangga, dan tempel. Fungsi resolve* juga dipakai saat memindah dengan alat pilih. */
import type { AssetMeta, Fragment, Id, Item, Opening, Stair, Vec2, Vec3, Wall } from '../../contracts';
import { insertFragment } from '../blueprint';
import { add, closestOnWall, cross, dot, mul, pointInPolygon, rotY, stairLayout, sub, wallAt, wallLength, wallMount, wallPath } from '../geometry';
import type { SnapResult } from '../snapping';
import { newId } from '../store';
import { cutStairVoid, normAngle } from './ops';
import { mm, mm2, simplify } from './poly';
import { derajat, m2s, surfaceHeight, type Label, type Plan, type Session, type Tool, type ToolInput, type Visual } from './session';

const v3 = (p: Vec2, y: number): Vec3 => [p[0], y, p[1]];

function nearestWall(s: Session, level: Id, p: Vec2, max: number): { wall: Wall; c: ReturnType<typeof closestOnWall> } | null {
  let best: { wall: Wall; c: ReturnType<typeof closestOnWall> } | null = null, d = max;
  for (const wall of s.store.onLevel('walls', level)) {
    const c = closestOnWall(wall, p);
    if (c.dist < d) { d = c.dist; best = { wall, c }; }
  }
  return best;
}
/** Dinding di bawah kursor: dari hasil pick, atau yang terdekat dengan titik pada ketinggian `h` di atas lantai. */
function wallUnder(s: Session, i: ToolInput, h: number, level: Id): { wall: Wall; c: ReturnType<typeof closestOnWall>; point: Vec3 | null } | null {
  const id = i.hit?.kind === 'walls' ? i.hit.id : i.hit?.kind === 'openings' && i.hit.id ? s.store.get('openings', i.hit.id)?.wall : null;
  const wall = id ? s.store.get('walls', id) : undefined;
  if (wall && i.hit) return { wall, c: closestOnWall(wall, [i.hit.point[0], i.hit.point[2]]), point: i.hit.point };
  for (const y of [h, 0]) {
    const p = i.at(s.elev(level) + y), n = p && nearestWall(s, level, p, 0.6);
    if (n) return { ...n, point: null };
  }
  return null;
}
/** Letak di sepanjang dinding: tengah dinding, atau kelipatan grid diukur dari tepi benda. */
function snapAlong(s: Session, i: ToolInput, at: number, width: number, L: number, margin = 0): number {
  const h = width / 2, g = s.options.grid;
  let v = at;
  if (!i.shift) v = Math.abs(at - L / 2) < i.radius ? L / 2 : g > 0 ? Math.round((at - h) / g) * g + h : at;
  return mm(L > width + 2 * margin ? Math.max(h + margin, Math.min(L - h - margin, v)) : L / 2);
}

/* ---------------------------------------------------------------- bukaan */

export function resolveOpening(s: Session, i: ToolInput, o: Omit<Opening, 'wall' | 'at'>, level: Id, flipped: boolean): Opening | null {
  const w = wallUnder(s, i, o.sill + o.height / 2, level);
  if (!w) return null;
  const sill = i.alt && w.point ? mm(Math.max(0, Math.round((w.point[1] - s.elev(w.wall.level) - w.wall.base - o.height / 2) / 0.05) * 0.05)) : o.sill;
  // muka depan (+Z) menghadap sisi tempat kursor berada
  return { ...o, sill, wall: w.wall.id, at: snapAlong(s, i, w.c.s, o.width, wallLength(w.wall), 0.1), flip: (w.c.side === 'A') !== flipped };
}
export function openingVisual(s: Session, o: Opening, y: number): Pick<Visual, 'labels' | 'measure'> {
  const w = s.store.get('walls', o.wall);
  if (!w) return {};
  const L = wallLength(w), l = o.at - o.width / 2, r = L - o.at - o.width / 2;
  const lab = (from: number, to: number): Label => ({ text: m2s(to - from), at: v3(wallAt(w, (from + to) / 2).pos, y + 0.1) });
  return { labels: [...(l > 0.05 ? [lab(0, l)] : []), ...(r > 0.05 ? [lab(L - r, L)] : [])], measure: `${m2s(o.width)} x ${m2s(o.height)}  Tepi ${m2s(Math.max(0, l))} dan ${m2s(Math.max(0, r))}  Ambang ${m2s(o.sill)}` };
}

export function openingTool(s: Session): Tool {
  let flipped = false, mirror = false, cache: Plan | null = null, now: Opening | null = null;
  const spec = (): Omit<Opening, 'wall' | 'at'> | null => {
    const id = s.options.asset, meta = id ? s.lib.asset(id) : undefined;
    if (id && !meta?.opening) return null;
    const o = meta?.opening ?? { width: 0.9, height: 2.1, sill: 0 };
    return { id: newId('o'), asset: id, width: o.width, height: o.height, sill: o.sill, flip: false, mirror };
  };
  const tool: Tool = {
    hint: () => (now ? 'Klik untuk memasang. R membalik engsel, F membalik arah, Alt mengatur ketinggian.' : 'Arahkan ke dinding untuk memasang bukaan.'),
    pickable: (k) => k === 'walls' || k === 'openings',
    move(i) {
      const o = spec();
      now = o && resolveOpening(s, i, o, s.level, flipped);
      const e = now;
      cache = e && { label: 'Pasang bukaan', run: (tx) => tx.put('openings', e) };
    },
    up(i) { if (s.commit(cache)) tool.move(i); },
    rotate() { mirror = !mirror; if (s.last) tool.move(s.last); return true; },
    flip() { flipped = !flipped; if (s.last) tool.move(s.last); return true; },
    cancel: () => false,
    leave() { cache = now = null; },
    plan: () => cache,
    visual: () => ({ y: s.y, ...(now ? openingVisual(s, now, s.y + now.sill) : {}) }),
  };
  return tool;
}

/* ---------------------------------------------------------------- benda */

export function mountHeight(meta: AssetMeta): number {
  const t = meta.tags.find((x) => x.startsWith('pasang:'));
  return t ? Number(t.slice(7)) || 0 : 1.2;
}
/** magnet = jarak tambahan (meter) saat benda ber-snap 'wall-back' mulai ditarik ke dinding */
export interface PlaceOpts { level: Id; rot: number; ignore?: ReadonlySet<Id>; keepY?: number; magnet?: number }
/** null = kursor tidak menunjuk ke mana pun */
export function resolveItem(s: Session, i: ToolInput, meta: AssetMeta, o: PlaceOpts): (Pick<Item, 'pos' | 'rot' | 'level'> & { wall?: Id; parent?: Id; snap?: SnapResult }) | null {
  const e = s.elev(o.level);
  const floorAt = (level: Id, y: number) => { const p = i.at(y); return p && s.snap(i, { level, raw: p, exclude: o.ignore }); };

  if (meta.placement === 'wall') {
    const h = o.keepY ?? mountHeight(meta), w = wallUnder(s, i, h + meta.dims[1] / 2, o.level);
    if (w) {
      const at = snapAlong(s, i, w.c.s, meta.dims[0], wallLength(w.wall)), m = wallMount(w.wall, at, w.c.side);
      const y = i.alt && w.point ? mm(Math.max(0, Math.round((w.point[1] - s.elev(w.wall.level) - meta.dims[1] / 2) / 0.05) * 0.05)) : h;
      return { pos: [mm(m.pos[0]), y, mm(m.pos[1])], rot: normAngle(m.rot), level: w.wall.level, wall: w.wall.id };
    }
    const p = i.at(e + h);
    return p && { pos: [mm(p[0]), h, mm(p[1])], rot: o.rot, level: o.level };
  }

  if (meta.placement === 'surface') {
    let best: { host: Item; y: number; q: Vec2 } | null = null;
    for (const host of s.store.onLevel('items', o.level)) {
      const hm = o.ignore?.has(host.id) ? undefined : s.lib.asset(host.asset);
      for (const [x0, z0, x1, z1, y] of hm?.surfaces ?? []) {
        const p = i.at(e + host.pos[1] + y);
        if (!p) continue;
        const q = rotY(sub(p, [host.pos[0], host.pos[2]]), -host.rot);
        if (q[0] >= x0 && q[0] <= x1 && q[1] >= z0 && q[1] <= z1 && (!best || host.pos[1] + y > best.y)) {
          // jaga agar tapak benda tetap di atas permukaan bila muat
          const r = rotY([meta.dims[0] / 2, meta.dims[2] / 2], o.rot), hx = Math.max(Math.abs(r[0]), Math.abs(rotY([-meta.dims[0] / 2, meta.dims[2] / 2], o.rot)[0])), hz = Math.max(Math.abs(r[1]), Math.abs(rotY([-meta.dims[0] / 2, meta.dims[2] / 2], o.rot)[1]));
          const fit = (v: number, a: number, b: number, h: number) => (b - a > 2 * h ? Math.max(a + h, Math.min(b - h, v)) : (a + b) / 2);
          best = { host, y: host.pos[1] + y, q: [fit(q[0], x0, x1, hx), fit(q[1], z0, z1, hz)] };
        }
      }
    }
    if (best) {
      const g = i.shift ? 0 : Math.min(s.options.grid, 0.05), k = (v: number) => (g > 0 ? Math.round(v / g) * g : v);
      const w = rotY([k(best.q[0]), k(best.q[1])], best.host.rot);
      return { pos: [mm(best.host.pos[0] + w[0]), mm(best.y), mm(best.host.pos[2] + w[1])], rot: normAngle(best.host.rot + o.rot), level: o.level, parent: best.host.id };
    }
    const r = floorAt(o.level, e);
    return r && { pos: [r.p[0], 0, r.p[1]], rot: o.rot, level: o.level };
  }

  if (meta.placement === 'ceiling') {
    const r = floorAt(o.level, e);
    if (!r) return null;
    const c = Object.values(s.doc.slabs).find((x) => x.level === o.level && x.kind === 'ceiling' && pointInPolygon(r.p, x.polygon) && !x.holes.some((h) => pointInPolygon(r.p, h)));
    return { pos: [r.p[0], c?.offset ?? s.doc.levels[o.level].height, r.p[1]], rot: o.rot, level: o.level, snap: r };
  }

  const raw = i.at(e);
  if (!raw) return null;
  const back = i.shift || meta.placement !== 'floor' ? undefined : meta.snapPoints.find((x) => x.type === 'wall-back');
  if (back) {
    const depth = Math.hypot(back.pos[0], back.pos[2]);
    let hit = nearestWall(s, o.level, raw, depth + (o.magnet ?? 0.45));
    if (hit && hit.wall.kind === 'fence') hit = null;
    if (hit) {
      const { wall, c } = hit, at = snapAlong(s, i, c.s, meta.dims[0], wallLength(wall)), m = wallMount(wall, at, c.side), n = rotY([0, 1], m.rot);
      const rot = normAngle(Math.atan2(-n[0], -n[1]) - Math.atan2(back.dir[0], back.dir[2])), b = rotY([back.pos[0], back.pos[2]], rot);
      let pos = add(sub(m.pos, b), mul(n, 0.005));
      pos = clearCorner(s, meta, { pos: [pos[0], 0, pos[1]], rot }, wall, o.level);
      return { pos: [mm(pos[0]), surfaceHeight(s.doc, o.level, pos), mm(pos[1])], rot, level: o.level };
    }
  }
  const r = floorAt(o.level, e);
  if (!r) return null;
  return { pos: [r.p[0], surfaceHeight(s.doc, o.level, r.p), r.p[1]], rot: o.rot, level: o.level, snap: r };
}

/** Benda yang menempel dinding digeser sepanjang dinding itu agar tidak menembus dinding di sudut ruang. */
function clearCorner(s: Session, meta: AssetMeta, it: Pick<Item, 'pos' | 'rot'>, own: Wall, level: Id): Vec2 {
  const p: Vec2 = [it.pos[0], it.pos[2]], along = rotY([1, 0], it.rot), out = rotY([0, 1], it.rot), hw = meta.dims[0] / 2;
  const mid = add(p, mul(out, 0.01));
  for (const w of s.store.onLevel('walls', level)) {
    if (w.id === own.id || Math.abs(w.bulge) > 1e-3) continue;
    const d = sub(w.b, w.a), den = cross(along, d);
    if (Math.abs(den) < 1e-6) continue;
    const t = cross(sub(w.a, mid), d) / den, u = cross(sub(w.a, mid), along) / den, half = w.thickness / 2 + 0.005;
    if (u < -0.05 || u > 1.05 || Math.abs(t) >= hw + half) continue;
    return add(p, mul(along, t > 0 ? t - hw - half : t + hw + half));
  }
  return p;
}

export function itemTool(s: Session): Tool {
  let rot = 0, cache: Plan | null = null, now: ReturnType<typeof resolveItem> = null;
  const meta = () => (s.options.asset ? s.lib.asset(s.options.asset) : undefined);
  const HINT: Record<string, string> = {
    wall: 'Arahkan ke dinding lalu klik. Alt mengatur ketinggian.', surface: 'Arahkan ke atas meja atau rak lalu klik. R memutar.',
    ceiling: 'Klik untuk menggantung di plafon. R memutar.', floor: 'Klik untuk meletakkan. R memutar, Shift mematikan snap.', ground: 'Klik untuk meletakkan. R memutar, Shift mematikan snap.',
  };
  const tool: Tool = {
    hint: () => { const m = meta(); return !m ? 'Pilih benda dari katalog.' : m.placement === 'opening' ? 'Gunakan alat bukaan untuk benda ini.' : HINT[m.placement]; },
    pickable: (k) => { const p = meta()?.placement; return p === 'wall' && (k === 'walls' || k === 'openings'); },
    move(i) {
      const m = meta();
      now = m && m.placement !== 'opening' ? resolveItem(s, i, m, { level: s.level, rot }) : null;
      if (!m || !now) { cache = null; return; }
      const { snap: _s, ...where } = now, item: Item = { id: newId('i'), asset: m.id, ...where, ...(s.itemMats ? { mats: s.itemMats } : {}) };
      cache = { label: `Beli ${m.name}`, run: (tx) => tx.put('items', item) };
    },
    up(i) { if (s.commit(cache)) tool.move(i); },
    rotate(r) { rot = normAngle(rot + r); if (s.last) tool.move(s.last); return true; },
    cancel: () => false,
    leave() { cache = null; now = null; },
    plan: () => cache,
    visual() {
      const m = meta();
      if (!m || !now) return { y: s.y };
      return { y: s.y, snap: now.snap, measure: `${m2s(m.dims[0])} x ${m2s(m.dims[2])}  Putaran ${derajat(now.rot)}`, ...clearances(s, m, now) };
    },
  };
  return tool;
}

/** Jarak bebas ke dinding di empat sisi benda, seperti garis ukuran pada denah. */
export function clearances(s: Session, meta: AssetMeta, it: Pick<Item, 'pos' | 'rot' | 'level'>): Pick<Visual, 'lines' | 'labels'> {
  if (meta.placement !== 'floor' && meta.placement !== 'ceiling') return {};
  const y = s.elev(it.level) + 0.03, lines: Vec3[][] = [], labels: Label[] = [], c: Vec2 = [it.pos[0], it.pos[2]];
  for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]] as Vec2[]) {
    const dir = rotY(d, it.rot), start = add(c, mul(dir, d[0] ? meta.dims[0] / 2 : meta.dims[2] / 2));
    let best = 4;
    for (const w of s.store.onLevel('walls', it.level)) {
      const p = wallPath(w);
      for (let k = 1; k < p.length; k++) {
        const e = sub(p[k], p[k - 1]), den = cross(dir, e);
        if (Math.abs(den) < 1e-6) continue;
        const t = cross(sub(p[k - 1], start), e) / den, u = cross(sub(p[k - 1], start), dir) / den, face = w.thickness / 2 / Math.abs(dot(dir, [-e[1] / Math.hypot(...e), e[0] / Math.hypot(...e)]));
        if (u >= 0 && u <= 1 && t - face > 0.03 && t - face < best) best = t - face;
      }
    }
    if (best >= 4) continue;
    const end = add(start, mul(dir, best));
    lines.push([v3(start, y), v3(end, y)]);
    labels.push({ text: m2s(best), at: v3(mul(add(start, end), 0.5), y) });
  }
  return { lines, labels };
}

/* ---------------------------------------------------------------- tangga */

/** Rapatkan sisi tapak tangga ke muka dinding sejajar yang dekat. */
function hugWalls(s: Session, st: Stair, foot: Vec2[]): Vec2 {
  let shift: Vec2 = [0, 0];
  const axes: Vec2[] = [];
  for (const w of s.store.onLevel('walls', st.level)) {
    if (Math.abs(w.bulge) > 1e-3) continue;
    const { dir, left } = wallAt(w, 0), L = wallLength(w), f = foot.map((p) => sub(add(p, shift), w.a));
    const al = f.map((p) => dot(p, dir));
    if (Math.max(...al) < 0.1 || Math.min(...al) > L - 0.1 || axes.some((a) => Math.abs(dot(a, left)) > 0.02)) continue;
    const ns = f.map((p) => dot(p, left)), c = (Math.min(...ns) + Math.max(...ns)) / 2, h = w.thickness / 2;
    const gap = c > 0 ? Math.min(...ns) - h : Math.max(...ns) + h;
    if (Math.abs(gap) < 0.25) { shift = add(shift, mul(left, -gap)); axes.push(left); }
  }
  return shift;
}

export function stairTool(s: Session): Tool {
  let rot = 0, turn: 1 | -1 = 1, cache: Plan | null = null, now: Stair | null = null, snap: SnapResult | null = null;
  const tool: Tool = {
    hint: () => 'Klik untuk memasang tangga; lubang di lantai atas dibuat otomatis. R memutar, F membalik arah belok.',
    pickable: () => false,
    move(i) {
      snap = s.snap(i);
      if (!snap) { cache = null; now = null; return; }
      const o = s.options, from = s.doc.levels[s.level], to = s.store.levelsSorted().find((l) => l.elevation > from.elevation + 0.3), mat = s.mat('floor', 'kayu_jati');
      if (!to) { now = null; cache = { label: 'Buat tangga', error: 'Tambahkan lantai di atas dulu, baru pasang tangga.', run: () => undefined }; return; }
      let st: Stair = { id: newId('t'), level: s.level, to: to.id, type: o.stairType, pos: snap.p, rot, width: o.stairWidth, run: 0.27, turn, open: false, mat, matSide: 'cat_putih', railing: true };
      if (!i.shift) st = { ...st, pos: mm2(add(st.pos, hugWalls(s, st, stairLayout(st, from, to).footprint))) };
      const e = st;
      now = e;
      cache = { label: 'Buat tangga', run(tx) { tx.put('stairs', e); cutStairVoid(tx, e); } };
    },
    up(i) { if (s.commit(cache)) tool.move(i); },
    rotate(r) { rot = normAngle(rot + r); if (s.last) tool.move(s.last); return true; },
    flip() { turn = turn === 1 ? -1 : 1; if (s.last) tool.move(s.last); return true; },
    cancel: () => false,
    leave() { cache = now = null; },
    plan: () => cache,
    visual() {
      if (!now) return { y: s.y, snap };
      const a = s.doc.levels[now.level], b = s.doc.levels[now.to];
      if (!a || !b) return { y: s.y, snap };
      const l = stairLayout(now, a, b), f = simplify(l.footprint);
      return {
        y: s.y, snap, lines: [[...f, f[0]].map((p) => v3(p, s.y)), l.centerline.map((p) => [p[0], p[1] + s.y, p[2]] as Vec3)],
        labels: [{ text: `Naik ${m2s(l.rise)}`, at: v3(l.bottom.pos, s.y) }], measure: `${l.steps} anak tangga  Tinggi ${m2s(l.riser)}  Lebar ${m2s(now.width)}`,
      };
    },
  };
  return tool;
}

/* ---------------------------------------------------------------- tempel */

/** Setelah insertFragment: tinggi benda lantai disesuaikan dan void tangga dilubangi. */
export function pastePlan(s: Session, frag: Fragment, at: Vec2, rot: number, level: Id): Plan {
  return {
    label: 'Tempel',
    run(tx) {
      const r = insertFragment(tx, frag, [at[0], s.elev(level), at[1]], rot, level);
      const round = (p: Vec2) => mm2(p);
      for (const { kind, id } of r.refs) {
        const doc = tx.doc;
        if (kind === 'walls') { const w = doc.walls[id]; tx.put('walls', { ...w, a: round(w.a), b: round(w.b) }); }
        if (kind === 'slabs') { const x = doc.slabs[id]; tx.put('slabs', { ...x, polygon: x.polygon.map(round), holes: x.holes.map((h) => h.map(round)) }); }
        if (kind === 'items') {
          const e = doc.items[id], meta = s.lib.asset(e.asset), p: Vec2 = mm2([e.pos[0], e.pos[2]]);
          const loose = !e.wall && !e.parent && (meta?.placement === 'floor' || meta?.placement === 'ground');
          tx.put('items', { ...e, rot: normAngle(e.rot), pos: [p[0], loose ? surfaceHeight(doc, e.level, p) : e.pos[1], p[1]] });
        }
      }
      for (const { kind, id } of r.refs) if (kind === 'stairs') cutStairVoid(tx, tx.doc.stairs[id]);
    },
  };
}

/** Alat sementara saat menempel: salinan mengikuti kursor sampai diklik. */
export function pasteTool(s: Session, frag: Fragment): Tool {
  let rot = 0, cache: Plan | null = null, snap: SnapResult | null = null;
  const base = mm2([frag.origin[0], frag.origin[2]]);
  const tool: Tool = {
    hint: () => 'Klik untuk menempel salinan. R memutar, Esc untuk batal.',
    pickable: () => false,
    move(i) {
      const p = i.at(s.y), a = p && s.snap(i, { raw: p });
      snap = a;
      // geser dengan kelipatan grid relatif asalnya supaya salinan tetap pas di grid yang sama
      const g = s.options.grid, k = (v: number, b: number) => (g > 0 && !i.shift && a?.type === 'grid' ? b + Math.round((v - b) / g) * g : v);
      cache = p && a ? pastePlan(s, frag, [k(a.p[0], base[0]), k(a.p[1], base[1])], rot, s.level) : null;
    },
    up() {
      if (!s.commit(cache)) return;
      const made = s.created();
      s.setTool('select');
      s.select(made);
    },
    rotate(r) { rot = normAngle(rot + (Math.abs(r) < 1 ? r : Math.sign(r) * Math.PI / 2)); if (s.last) tool.move(s.last); return true; },
    cancel() { s.tool = s.factory('select'); return true; },
    leave() { cache = null; },
    plan: () => cache,
    visual: () => ({ y: s.y, snap, measure: `Putaran ${derajat(rot)}` }),
  };
  return tool;
}
