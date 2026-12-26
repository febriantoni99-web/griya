/** Menyunting yang sudah ada: pilih/pindah/putar, cat, pipet, hapus, papan klip, lantai. */
import type { EntityMap, Fragment, Id, Item, Kind, MaterialMeta, Opening, Slab, Vec2, Vec3, Wall } from '../../contracts';
import { extractFragment } from '../blueprint';
import { add, closestOnWall, dist, dot, itemFootprint, lerp2, mul, pointInPolygon, rectPoly, rotY, sub, wallAt, wallLength } from '../geometry';
import { newId } from '../store';
import { bulgeThrough } from './draw';
import { followUtilities, followWall, moveJoints, paintSlabRegion, removeRefs, rotation, transformRefs, translation, withFollowers } from './ops';
import { mm, mm2 } from './poly';
import { clearances, openingVisual, pastePlan, pasteTool, resolveItem, resolveOpening } from './place';
import { boundsOf, derajat, m2s, planPoints, rp, type Handle, type Label, type Plan, type Ref, type Session, type Tool, type ToolInput, type Visual } from './session';

const v3 = (p: Vec2, y: number): Vec3 => [p[0], y, p[1]];
const same = (a: Ref, b: Ref) => a.kind === b.kind && a.id === b.id;
const BOXED: Kind[] = ['walls', 'slabs', 'roofs', 'stairs', 'railings', 'columns', 'beams', 'items', 'utilities'];
export const KIND_NAME: Record<Kind, string> = {
  levels: 'lantai', walls: 'dinding', openings: 'bukaan', slabs: 'bidang', roofs: 'atap', stairs: 'tangga', railings: 'pagar tangga', columns: 'kolom', beams: 'balok', items: 'benda', utilities: 'jalur utilitas',
};
const nameOf = (s: Session, r: Ref): string => (r.kind === 'items' ? s.lib.asset(s.doc.items[r.id]?.asset)?.name : undefined) ?? KIND_NAME[r.kind];

/* ---------------------------------------------------------------- putar */

const ROTATABLE = (s: Session, r: Ref): boolean => r.kind !== 'openings' && r.kind !== 'levels' && !(r.kind === 'items' && !!s.doc.items[r.id]?.wall);
function pivot(s: Session, refs: Ref[]): Vec2 {
  if (refs.length === 1) {
    const [r] = refs;
    if (r.kind === 'items') { const p = s.doc.items[r.id].pos; return [p[0], p[2]]; }
    if (r.kind === 'stairs') return s.doc.stairs[r.id].pos;
  }
  const { min, max } = boundsOf(refs.flatMap((r) => planPoints(s.doc, s.lib, r)));
  return mm2(lerp2(min, max, 0.5));
}
function rotatePlan(s: Session, refs: Ref[], rad: number): Plan | null {
  const use = refs.filter((r) => ROTATABLE(s, r));
  if (!use.length || Math.abs(rad) < 1e-6) return null;
  const x = rotation(pivot(s, use), rad);
  return { label: 'Putar', run: (tx) => transformRefs(tx, use, x, true) };
}
export function rotateSelection(s: Session, rad: number): void {
  const sel = s.selection;
  if (sel.length === 1 && sel[0].kind === 'openings') {
    const o = s.doc.openings[sel[0].id];
    s.commit({ label: 'Balik engsel', run: (tx) => tx.patch('openings', o.id, { mirror: !o.mirror }) });
  } else {
    const p = rotatePlan(s, sel, rad);
    if (p) s.commit(p); else if (sel.length) { s.say('Benda di dinding mengikuti arah dindingnya.'); return; }
  }
  s.refresh();
}
export function flipSelection(s: Session): boolean {
  const list = s.selection.filter((r) => r.kind === 'openings' || r.kind === 'stairs' || r.kind === 'walls');
  if (!list.length) return false;
  s.commit({
    label: 'Balik arah',
    run(tx) {
      for (const r of list) {
        if (r.kind === 'openings') tx.patch('openings', r.id, { flip: !tx.doc.openings[r.id].flip });
        else if (r.kind === 'walls') { const w = tx.doc.walls[r.id]; tx.patch('walls', r.id, { matA: w.matB, matB: w.matA }); }
      }
      const stairs = list.filter((r) => r.kind === 'stairs');
      if (stairs.length) {
        for (const r of stairs) { const t = tx.doc.stairs[r.id]; removeRefs(tx, [r]); tx.put('stairs', { ...t, turn: t.turn === 1 ? -1 : 1 }); }
        transformRefs(tx, stairs, translation([0, 0]));
      }
    },
  });
  s.refresh();
  return true;
}

/* ---------------------------------------------------------------- pilih */

/** Titik sunting pada bentuk yang bisa ditarik satu per satu */
function points(s: Session, r: Ref): Vec2[] {
  switch (r.kind) {
    case 'walls': { const w = s.doc.walls[r.id]; return Math.abs(w.bulge) > 1e-3 ? [w.a, w.b, wallAt(w, wallLength(w) / 2).pos] : [w.a, w.b]; }
    case 'beams': return [s.doc.beams[r.id].a, s.doc.beams[r.id].b];
    case 'slabs': return s.doc.slabs[r.id].polygon;
    case 'roofs': return s.doc.roofs[r.id].polygon;
    case 'railings': return s.doc.railings[r.id].path;
    default: return [];
  }
}
function editPoint(s: Session, r: Ref, k: number, to: Vec2, detach: boolean): Plan {
  const swap = (l: Vec2[]) => l.map((p, i) => (i === k ? to : p));
  return {
    label: r.kind === 'walls' ? 'Ubah dinding' : 'Ubah bentuk',
    run(tx) {
      if (r.kind === 'walls') {
        const w = tx.doc.walls[r.id];
        if (k === 2) { const n = { ...w, bulge: bulgeThrough(w.a, w.b, to) }; tx.put('walls', n); followWall(tx, w, n); return; }
        const from = k ? w.b : w.a, n: Wall = k ? { ...w, b: to } : { ...w, a: to };
        tx.put('walls', n);
        followWall(tx, w, n);
        if (!detach) moveJoints(tx, w.level, [{ from, to }], new Set([w.id]));
      } else if (r.kind === 'beams') tx.patch('beams', r.id, k ? { b: to } : { a: to });
      else if (r.kind === 'slabs') tx.patch('slabs', r.id, { polygon: swap(tx.doc.slabs[r.id].polygon) });
      else if (r.kind === 'roofs') tx.patch('roofs', r.id, { polygon: swap(tx.doc.roofs[r.id].polygon) });
      else if (r.kind === 'railings') tx.patch('railings', r.id, { path: swap(tx.doc.railings[r.id].path) });
    },
  };
}

type Mode =
  | { t: 'idle' }
  | { t: 'press'; ref: Ref; ctrl: boolean; was: boolean; p0: Vec2; y: number }
  | { t: 'box'; a: Vec2; b: Vec2; ctrl: boolean; ref?: Ref }
  | { t: 'point'; ref: Ref; k: number }
  | { t: 'spin'; c: Vec2; from: number; ang: number };

export function selectTool(s: Session): Tool {
  let mode: Mode = { t: 'idle' }, cache: Plan | null = null, hover: Ref | null = null, extra: Partial<Visual> = {};

  const spinHandle = (): { c: Vec2; p: Vec2 } | null => {
    const sel = s.selection;
    if (!sel.length || !sel.every((r) => ROTATABLE(s, r)) || (sel.length === 1 && !['items', 'stairs', 'slabs', 'roofs', 'railings'].includes(sel[0].kind))) return null;
    const pts = sel.flatMap((r) => planPoints(s.doc, s.lib, r));
    if (!pts.length) return null;
    const c = pivot(s, sel), rot = sel.length === 1 && sel[0].kind === 'items' ? s.doc.items[sel[0].id].rot : 0;
    const dir = rotY([0, 1], rot), far = Math.max(...pts.map((p) => dot(sub(p, c), dir)));
    return { c, p: add(c, mul(dir, far + 0.4)) };
  };
  const pointRef = (): Ref | null => (s.selection.length === 1 && points(s, s.selection[0]).length ? s.selection[0] : null);
  const refOf = (i: ToolInput): Ref | null => (i.hit && i.hit.kind !== 'ground' && i.hit.id && s.store.get(i.hit.kind, i.hit.id) ? { kind: i.hit.kind, id: i.hit.id } : null);

  /** Satu benda / satu bukaan memakai aturan penempatan yang sama dengan alatnya, selain itu digeser bersama. */
  function movePlan(i: ToolInput, m: Extract<Mode, { t: 'press' }>): Plan | null {
    const sel = s.selection, now = i.at(m.y);
    if (!now) return null;
    if (sel.length === 1 && sel[0].kind === 'openings') {
      const o = s.doc.openings[sel[0].id], w = o && s.doc.walls[o.wall];
      if (!o || !w) return null;
      const n = resolveOpening(s, i, o, w.level, false);
      if (!n) return { label: 'Pindah bukaan', error: 'Bukaan harus berada di dinding.', run: () => undefined };
      const keep: Opening = { ...n, flip: n.wall === o.wall ? o.flip : n.flip };
      extra = openingVisual(s, keep, s.elev(w.level) + keep.sill);
      return { label: 'Pindah bukaan', run: (tx) => tx.put('openings', keep) };
    }
    if (sel.length === 1 && sel[0].kind === 'items') {
      const it = s.doc.items[sel[0].id], meta = it && s.lib.asset(it.asset);
      if (!it || !meta) return null;
      const kids = withFollowers(s.doc, sel), ignore = new Set(kids.map((r) => r.id)), host = it.parent ? s.doc.items[it.parent] : undefined;
      const loose = meta.placement === 'floor' || meta.placement === 'ground' || meta.placement === 'ceiling';
      // Benda digenggam di titik yang diklik, bukan di lantai: perpindahan diukur pada bidang setinggi genggaman itu.
      // Bila diukur di lantai, kamera miring membuat benda melompat menjauh begitu ditarik.
      const grip = m.y - (s.elev(it.level) + it.pos[1]), off = sub([it.pos[0], it.pos[2]], m.p0);
      const held: ToolInput = meta.placement === 'wall' ? i : { ...i, at: (y) => { const p = i.at(loose ? m.y : y + grip); return p && add(p, off); } };
      const n = resolveItem(s, held, meta, {
        level: it.level, rot: host ? it.rot - host.rot : it.rot, ignore, keepY: meta.placement === 'wall' ? it.pos[1] : undefined, magnet: 0.15,
      });
      if (!n) return null;
      const { snap, ...where } = n, next: Item = { ...it, ...where };
      if (!where.wall) delete next.wall;
      if (!where.parent) delete next.parent;
      extra = { snap, ...clearances(s, meta, next), measure: `Putaran ${derajat(next.rot)}` };
      return {
        label: `Pindah ${meta.name}`,
        run(tx) {
          tx.put('items', next);
          followUtilities(tx, it, next, ignore);
          // benda di atasnya ikut pindah dan berputar
          for (const k of kids) {
            const c = k.kind === 'items' && k.id !== it.id ? tx.doc.items[k.id] : undefined;
            if (!c) continue;
            const d = rotY(sub([c.pos[0], c.pos[2]], [it.pos[0], it.pos[2]]), next.rot - it.rot), q = mm2(add([next.pos[0], next.pos[2]], d));
            tx.put('items', { ...c, level: next.level, pos: [q[0], mm(c.pos[1] + next.pos[1] - it.pos[1]), q[1]], rot: c.rot + next.rot - it.rot });
          }
        },
      };
    }
    const movable = sel.filter((r) => r.kind !== 'openings' && r.kind !== 'levels');
    if (!movable.length) return null;
    let d = sub(now, m.p0);
    const lead = movable.some((r) => same(r, m.ref)) ? m.ref : movable[0], anchor = planPoints(s.doc, s.lib, lead)[0] ?? m.p0;
    const only = movable.length === 1 && lead.kind === 'walls' ? s.doc.walls[lead.id] : null;
    const joined = only && !i.alt && s.store.onLevel('walls', only.level).some((w) => w.id !== only.id && [w.a, w.b].some((p) => closestOnWall(only, p).dist < 0.004));
    if (only && joined) {
      // dinding tersambung hanya bergeser tegak lurus, supaya dinding tetangga meregang lurus
      const n = wallAt(only, 0).left, g = i.shift ? 0 : s.options.grid, k = dot(d, n);
      d = mul(n, g > 0 ? Math.round(k / g) * g : k);
    } else {
      const snap = s.snap(i, { raw: add(anchor, d), exclude: new Set(movable.map((r) => r.id)) });
      if (snap) { d = sub(snap.p, anchor); extra = { snap }; }
    }
    d = mm2(d);
    extra = { ...extra, measure: `Geser ${m2s(Math.hypot(d[0], d[1]))}`, lines: [[v3(anchor, m.y), v3(add(anchor, d), m.y)]], labels: [{ text: m2s(Math.hypot(d[0], d[1])), at: v3(add(anchor, mul(d, 0.5)), m.y) }] };
    return Math.hypot(d[0], d[1]) < 1e-3 ? null : { label: movable.length > 1 ? 'Pindah pilihan' : `Pindah ${nameOf(s, lead)}`, run: (tx) => transformRefs(tx, movable, translation(d), i.alt) };
  }

  const inBox = (r: Ref, a: Vec2, b: Vec2): boolean => {
    const box = rectPoly(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])), e = s.store.get(r.kind, r.id);
    const pts: Vec2[] = r.kind === 'items' ? [[(e as Item).pos[0], (e as Item).pos[2]]] : planPoints(s.doc, s.lib, r);
    return pts.length > 0 && pts.every((p) => p[0] >= box[0][0] - 1e-3 && p[0] <= box[2][0] + 1e-3 && p[1] >= box[0][1] - 1e-3 && p[1] <= box[2][1] + 1e-3);
  };

  return {
    hint() {
      const n = s.selection.length;
      if (mode.t === 'box') return 'Lepas untuk memilih semua yang ada di dalam kotak.';
      if (mode.t === 'point') return 'Tarik ke posisi baru. Dinding tersambung ikut bergeser, tahan Alt untuk melepasnya.';
      if (mode.t === 'spin') return 'Tarik untuk memutar. Tahan Shift untuk memutar bebas.';
      if (!n) return 'Klik untuk memilih, Ctrl+klik untuk menambah, tarik dari lantai atau tanah untuk kotak pilih.';
      return `${n === 1 ? nameOf(s, s.selection[0]) : `${n} objek`} dipilih. Tarik untuk memindah, R memutar, Delete menghapus, Ctrl+D menggandakan.`;
    },
    pickable: (k) => {
      if (mode.t !== 'press') return true;
      const [r] = s.selection, it = s.selection.length === 1 && r.kind === 'items' ? s.doc.items[r.id] : undefined;
      if (it?.wall || (s.selection.length === 1 && r.kind === 'openings')) return k === 'walls' || k === 'openings';
      return !it;
    },
    move(i) {
      cache = null; extra = {}; hover = null;
      if (mode.t === 'press' && i.dragging) cache = movePlan(i, mode);
      else if (mode.t === 'box') mode = { ...mode, b: i.at(s.y) ?? mode.b };
      else if (mode.t === 'point') {
        const { ref, k } = mode, pts = points(s, ref), other = ref.kind === 'walls' || ref.kind === 'beams' ? pts[k ? 0 : 1] : null;
        const thick = ref.kind === 'walls' ? s.doc.walls[ref.id].thickness / 2 : 0;
        const p = s.snap(i, { exclude: new Set([ref.id]), origin: k < 2 ? other : null, inset: thick });
        if (p && i.dragging && dist(p.p, pts[k]) > 1e-3) {
          cache = editPoint(s, ref, k, p.p, i.alt);
          const near = other && k < 2 ? [other] : [pts[(k + pts.length - 1) % pts.length], pts[(k + 1) % pts.length]];
          extra = { snap: p, lines: near.map((q) => [v3(q, s.y), v3(p.p, s.y)]), labels: near.map((q): Label => ({ text: m2s(dist(q, p.p)), at: v3(lerp2(q, p.p, 0.5), s.y) })), measure: near.map((q) => m2s(dist(q, p.p))).join('  ') };
        }
      } else if (mode.t === 'spin') {
        const p = i.at(s.y);
        if (p && i.dragging) {
          const now = Math.atan2(p[0] - mode.c[0], p[1] - mode.c[1]), step = (s.options.angleSnap * Math.PI) / 180;
          let a = now - mode.from;
          if (step > 0 && !i.shift) a = Math.round(a / step) * step;
          mode = { ...mode, ang: a };
          cache = rotatePlan(s, s.selection, a);
          extra = { lines: [[v3(mode.c, s.y), v3(p, s.y)]], labels: [{ text: derajat(a), at: v3(p, s.y) }], measure: `Putar ${derajat(a)}` };
        }
      } else if (mode.t === 'idle') hover = refOf(i);
    },
    down(i) {
      const g = i.at(s.y), reach = Math.max(0.12, i.radius * 1.1), spin = spinHandle(), pr = pointRef();
      if (g && spin && dist(g, spin.p) < reach) { mode = { t: 'spin', c: spin.c, from: Math.atan2(g[0] - spin.c[0], g[1] - spin.c[1]), ang: 0 }; return; }
      if (g && pr) {
        const pts = points(s, pr), k = pts.reduce((m, p, n) => (dist(p, g) < dist(pts[m], g) ? n : m), 0);
        if (dist(pts[k], g) < reach) { mode = { t: 'point', ref: pr, k }; return; }
      }
      const ref = refOf(i);
      const was = !!ref && s.selection.some((r) => same(r, ref));
      // Lantai menutupi seluruh ruang: menarik dari lantai yang belum dipilih berarti kotak pilih, bukan menyeret lantainya.
      if (g && ref?.kind === 'slabs' && !was) { mode = { t: 'box', a: g, b: g, ctrl: i.ctrl, ref }; return; }
      if (ref && i.hit) {
        const y = i.hit.point[1];
        if (i.ctrl && !was) s.selection = [...s.selection, ref]; else if (!was) s.selection = [ref];
        if (!was) s.onSelection();
        mode = { t: 'press', ref, ctrl: i.ctrl, was, p0: i.at(y) ?? [i.hit.point[0], i.hit.point[2]], y };
      } else if (g) mode = { t: 'box', a: g, b: g, ctrl: i.ctrl };
    },
    up(i, dragged) {
      const m = mode;
      mode = { t: 'idle' };
      const plan = cache;
      cache = null; extra = {};
      if (m.t === 'box') {
        if (!dragged) { if (m.ref) s.select(m.ctrl ? [...s.selection, m.ref] : [m.ref]); else if (!m.ctrl && s.selection.length) s.select([]); return; }
        const found = BOXED.flatMap((kind) => Object.values(s.doc[kind]).filter((e) => (e as { level: Id }).level === s.level).map((e): Ref => ({ kind, id: e.id }))).filter((r) => inBox(r, m.a, m.b));
        s.select(m.ctrl ? [...s.selection, ...found.filter((r) => !s.selection.some((q) => same(q, r)))] : found);
      } else if (m.t === 'press' && !dragged) {
        if (m.ctrl) { if (m.was) s.select(s.selection.filter((r) => !same(r, m.ref))); } else if (s.selection.length > 1) s.select([m.ref]);
      } else if (dragged && plan) s.commit(plan);
      hover = refOf(i);
    },
    cancel() { const had = mode.t !== 'idle'; mode = { t: 'idle' }; cache = null; extra = {}; return had; },
    leave() { hover = null; },
    plan: () => cache,
    visual() {
      const handles: Handle[] = [], spin = mode.t === 'idle' || mode.t === 'spin' ? spinHandle() : null, pr = pointRef();
      if (pr && mode.t === 'idle') points(s, pr).forEach((p, k) => handles.push({ id: `p${k}`, at: v3(p, s.y) }));
      if (spin) handles.push({ id: 'spin', at: v3(spin.p, s.y) });
      const v: Visual = { y: s.y, hover, handles, ...extra };
      if (mode.t === 'box') { const { a, b } = mode, r = rectPoly(a[0], a[1], b[0], b[1]); v.lines = [[...r, r[0]].map((p) => v3(p, s.y))]; }
      if (!v.measure && mode.t === 'idle' && s.selection.length === 1) v.measure = describe(s, s.selection[0]);
      return v;
    },
  };
}

function describe(s: Session, r: Ref): string {
  switch (r.kind) {
    case 'walls': { const w = s.doc.walls[r.id]; return `Panjang ${m2s(wallLength(w))}  Tinggi ${m2s(w.height)}  Tebal ${m2s(w.thickness)}`; }
    case 'openings': { const o = s.doc.openings[r.id]; return `${m2s(o.width)} x ${m2s(o.height)}`; }
    case 'items': { const i = s.doc.items[r.id], m = s.lib.asset(i.asset); return m ? `${m2s(m.dims[0])} x ${m2s(m.dims[2])} x ${m2s(m.dims[1])}  Putaran ${derajat(i.rot)}` : ''; }
    default: return '';
  }
}

/* ---------------------------------------------------------------- hapus */

export function deleteTool(s: Session): Tool {
  let ref: Ref | null = null, cache: Plan | null = null;
  return {
    hint: () => (ref ? `Klik untuk menghapus ${nameOf(s, ref)}.` : 'Klik benda, dinding, atau bidang yang ingin dihapus.'),
    move(i) {
      const n: Ref | null = i.hit && i.hit.kind !== 'ground' && i.hit.id && s.store.get(i.hit.kind, i.hit.id) ? { kind: i.hit.kind, id: i.hit.id } : null;
      if (n && ref && same(n, ref) && cache) return;
      ref = n;
      const r = n;
      cache = r && { label: `Hapus ${nameOf(s, r)}`, run: (tx) => removeRefs(tx, [r]) };
    },
    up(_i, dragged) { if (!dragged && s.commit(cache)) { ref = null; cache = null; } },
    cancel: () => false,
    leave() { ref = null; cache = null; },
    plan: () => cache,
    visual: () => ({ y: s.y, hover: ref, danger: true, measure: s.evaluation && s.evaluation.cost < 0 ? `Kembali ${rp(-s.evaluation.cost)}` : '' }),
  };
}
export function removeSelection(s: Session): void {
  const refs = s.selection;
  if (!refs.length) return;
  if (s.commit({ label: refs.length > 1 ? `Hapus ${refs.length} objek` : `Hapus ${nameOf(s, refs[0])}`, run: (tx) => removeRefs(tx, refs) })) s.select([]);
}

/* ---------------------------------------------------------------- cat & pipet */

type Use = MaterialMeta['uses'][number];
interface Target { ref: Ref; use: Use; side?: 'A' | 'B'; bottom?: boolean; slot?: Id; p: Vec2 }

function targetOf(s: Session, i: ToolInput): Target | null {
  const h = i.hit;
  if (!h || !h.id || h.kind === 'ground' || !s.store.get(h.kind, h.id)) return null;
  const ref = { kind: h.kind, id: h.id }, p: Vec2 = [h.point[0], h.point[2]];
  switch (h.kind) {
    case 'walls': return { ref, p, use: 'wall', side: h.side === 'A' || h.side === 'B' ? h.side : closestOnWall(s.doc.walls[h.id], p).side };
    case 'slabs': { const k = s.doc.slabs[h.id].kind; return { ref, p, use: k === 'ceiling' ? 'ceiling' : k === 'path' || k === 'lawn' || k === 'water' ? 'ground' : 'floor' }; }
    case 'roofs': return { ref, p, bottom: h.side === 'bottom' || h.normal[1] < -0.2, use: h.side === 'bottom' || h.normal[1] < -0.2 ? 'ceiling' : 'roof' };
    case 'stairs': return { ref, p, use: 'floor' };
    case 'columns': case 'beams': return { ref, p, use: 'wall' };
    case 'railings': return { ref, p, use: 'furniture' };
    case 'items': { const it = s.doc.items[h.id], slot = i.slot?.() ?? s.lib.asset(it.asset)?.materials[0]; return slot ? { ref, p, use: 'furniture', slot } : null; }
    default: return null;
  }
}
/** Sisi dinding yang menghadap ruang, diukur di titik p */
const roomFacing = (s: Session, w: Wall, side: 'A' | 'B', at: number) => {
  const { pos, left } = wallAt(w, at), n = side === 'A' ? left : mul(left, -1);
  return s.roomAt(add(pos, mul(n, w.thickness / 2 + 0.08)), w.level);
};
const facesAnyRoom = (s: Session, w: Wall, side: 'A' | 'B') => [0.2, 0.5, 0.8].some((t) => roomFacing(s, w, side, wallLength(w) * t));

type Writer = (tx: Parameters<Plan['run']>[0]) => void;
function painter(s: Session, t: Target, mat: Id): Writer {
  const scope = s.options.paintScope, { ref } = t;
  const face = (w: Id, side: 'A' | 'B'): Writer => (tx) => tx.patch('walls', w, side === 'A' ? { matA: mat } : { matB: mat });
  const all = (l: Writer[]): Writer => (tx) => l.forEach((f) => f(tx));
  if (ref.kind === 'walls') {
    const w = s.doc.walls[ref.id], side = t.side!;
    if (scope === 'face') return face(w.id, side);
    const room = roomFacing(s, w, side, closestOnWall(w, t.p).s), list: Writer[] = [face(w.id, side)];
    const inside = !!room || facesAnyRoom(s, w, side);
    for (const o of Object.values(s.doc.walls)) {
      if (inside && o.level !== w.level) continue;
      if (o.kind === 'fence' !== (w.kind === 'fence')) continue;
      for (const sd of ['A', 'B'] as const) {
        const hit = scope === 'room' && room ? [0.1, 0.3, 0.5, 0.7, 0.9].some((k) => roomFacing(s, o, sd, wallLength(o) * k)?.id === room.id) : facesAnyRoom(s, o, sd) === inside;
        if (hit) list.push(face(o.id, sd));
      }
    }
    return all(list);
  }
  if (ref.kind === 'slabs') {
    const x = s.doc.slabs[ref.id], put = (e: Slab): Writer => (tx) => tx.patch('slabs', e.id, { mat });
    if (scope === 'face') return put(x);
    const peers = s.store.onLevel('slabs', x.level).filter((e) => e.kind === x.kind);
    if (scope === 'all') return all(peers.map(put));
    const room = s.roomAt(t.p, x.level);
    return room ? (tx) => { for (const e of peers) paintSlabRegion(tx, tx.doc.slabs[e.id], room.polygon, mat); } : put(x);
  }
  if (ref.kind === 'items') {
    const it = s.doc.items[ref.id], slot = t.slot!, room = scope === 'room' ? s.roomAt([it.pos[0], it.pos[2]], it.level) : undefined;
    const peers = scope === 'face' ? [it] : s.store.all('items').filter((e) => e.asset === it.asset && (scope === 'all' || e.id === it.id || (e.level === it.level && room && pointInPolygon([e.pos[0], e.pos[2]], room.polygon))));
    return all(peers.map((e) => (tx) => tx.patch('items', e.id, { mats: { ...e.mats, [slot]: mat } })));
  }
  if (ref.kind === 'roofs') {
    const peers = scope === 'all' ? s.store.all('roofs') : [s.doc.roofs[ref.id]];
    return all(peers.map((e) => (tx) => tx.patch('roofs', e.id, t.bottom ? { matUnder: mat } : { mat })));
  }
  return (tx) => tx.patch(ref.kind as 'stairs', ref.id, { mat } as Partial<EntityMap['stairs']>);
}
const USE_NAME: Record<Use, string> = { wall: 'dinding', floor: 'lantai', ceiling: 'plafon', roof: 'atap', ground: 'halaman', furniture: 'perabot' };

export function paintTool(s: Session): Tool {
  let cache: Plan | null = null, hover: Ref | null = null, strokes: Writer[] = [], keys = new Set<string>(), painting = false, t: Target | null = null;
  const plan = (list: Writer[], error: string | null): Plan => ({ label: 'Cat permukaan', error, run: (tx) => list.forEach((w) => w(tx)) });
  const reset = () => { const had = painting; strokes = []; keys = new Set(); painting = false; cache = null; return had; };
  return {
    hint: () => (t ? `Klik untuk memakai ${s.lib.materialMeta(s.options.material)?.name ?? 'material ini'}. Tarik untuk mengecat beberapa permukaan.` : 'Arahkan ke dinding, lantai, atap, atau perabot.'),
    move(i) {
      t = targetOf(s, i);
      hover = t?.ref ?? null;
      const meta = s.lib.materialMeta(s.options.material);
      if (!t) { cache = strokes.length ? plan(strokes, null) : null; return; }
      const fits = meta?.uses.includes(t.use) || (t.use === 'floor' && meta?.uses.includes('ground') && s.doc.slabs[t.ref.id]?.kind === 'deck');
      const error = !meta ? 'Pilih material dulu.' : fits ? null : `${meta.name} bukan untuk ${USE_NAME[t.use]}.`;
      const key = `${t.ref.kind}:${t.ref.id}:${t.side ?? ''}:${t.slot ?? ''}:${t.bottom ?? ''}`;
      if (painting && !error && !keys.has(key)) { keys.add(key); strokes.push(painter(s, t, s.options.material)); }
      cache = painting ? plan([...strokes], strokes.length ? null : error) : plan([painter(s, t, s.options.material)], error);
    },
    down(i) { reset(); painting = true; this.move(i); },
    up() { if (painting) s.commit(cache); reset(); },
    cancel: reset,
    leave() { hover = null; if (!painting) cache = null; },
    plan: () => cache,
    visual: () => ({ y: s.y, hover, measure: s.lib.materialMeta(s.options.material)?.name ?? '' }),
  };
}

export function eyedropperTool(s: Session): Tool {
  let t: Target | null = null, open: Opening | null = null;
  const current = (x: Target): Id => {
    const { ref } = x;
    if (ref.kind === 'walls') { const w = s.doc.walls[ref.id]; return x.side === 'A' ? w.matA : w.matB; }
    if (ref.kind === 'items') return s.doc.items[ref.id].mats?.[x.slot!] ?? x.slot!;
    if (ref.kind === 'roofs') { const r = s.doc.roofs[ref.id]; return x.bottom ? r.matUnder : r.mat; }
    return (s.store.get(ref.kind, ref.id) as { mat: Id }).mat;
  };
  return {
    hint: () => 'Klik permukaan untuk mengambil materialnya, atau klik benda untuk mengambil bendanya. Alt+klik mengambil material benda.',
    move(i) { t = targetOf(s, i); open = i.hit?.kind === 'openings' && i.hit.id ? s.store.get('openings', i.hit.id) ?? null : null; },
    up(i) {
      if (open) { s.setTool('opening', { asset: open.asset }); return; }
      if (!t) return;
      if (t.ref.kind === 'items' && !i.alt) {
        const it = s.doc.items[t.ref.id];
        s.setTool('item', { asset: it.asset });
        s.itemMats = it.mats;
        s.again();
        return;
      }
      s.setTool('paint', { material: current(t) });
    },
    cancel: () => false,
    leave() { t = null; open = null; },
    plan: () => null,
    visual: () => ({ y: s.y, hover: t?.ref ?? (open ? { kind: 'openings', id: open.id } : null), measure: t ? s.lib.materialMeta(current(t))?.name ?? '' : '' }),
  };
}

/* ---------------------------------------------------------------- papan klip */

let clip: Fragment | { opening: Opening } | null = null;
export function copySelection(s: Session): boolean {
  const sel = s.selection;
  if (!sel.length) return s.say('Pilih objek dulu untuk disalin.');
  if (sel.every((r) => r.kind === 'openings')) clip = { opening: s.doc.openings[sel[0].id] };
  else clip = extractFragment(s.doc, sel, 'Papan klip');
  s.say(`${sel.length} objek disalin. Ctrl+V untuk menempel.`);
  return true;
}
export function pasteClipboard(s: Session): void {
  if (!clip) { s.say('Papan klip masih kosong.'); return; }
  if ('opening' in clip) { s.setTool('opening', { asset: clip.opening.asset }); return; }
  s.setTool('select');
  s.select([]);
  s.tool = pasteTool(s, clip);
  s.again();
}
/** Salinan langsung di sebelah aslinya, di tempat kosong pertama; satu langkah undo. */
export function duplicateSelection(s: Session): void {
  const sel = s.selection;
  if (!sel.length) { s.say('Pilih objek dulu untuk digandakan.'); return; }
  if (sel.every((r) => r.kind === 'openings')) { copySelection(s); pasteClipboard(s); return; }
  const frag = extractFragment(s.doc, sel, 'Salinan'), c: Vec2 = [frag.origin[0], frag.origin[2]];
  const base = frag.parts.levels?.[0]?.id ?? s.level, g = Math.max(s.options.grid, 0.05), up = (v: number) => Math.ceil(v / g - 1e-6) * g;
  let dirs: Vec2[] = [[1, 0], [0, 1], [-1, 0], [0, -1]], size: Vec2 = [Math.max(frag.size[0], 0.4), Math.max(frag.size[1], 0.4)];
  const one = sel.length === 1 && sel[0].kind === 'items' ? s.doc.items[sel[0].id] : undefined, meta = one && s.lib.asset(one.asset);
  if (one && meta) {                                   // sejajar benda: di kanan, kiri, depan, belakang
    dirs = dirs.map((d) => rotY(d, one.rot));
    const { min, max } = boundsOf(itemFootprint({ ...one, rot: 0 }, meta));
    size = [max[0] - min[0], max[1] - min[1]];
  }
  let reason: string | null = null;
  for (const [k, d] of dirs.entries()) {
    const step = up((one ? (k % 2 ? size[1] : size[0]) : Math.abs(d[0]) * size[0] + Math.abs(d[1]) * size[1]) + 0.02);
    const plan = { ...pastePlan(s, frag, mm2(add(c, mul(d, step))), 0, base), label: 'Gandakan' };
    if (s.commit(plan)) { s.select(s.created()); return; }
    reason ??= s.notice;
  }
  // tidak ada tempat kosong di sebelahnya: serahkan ke pemain
  clip = frag;
  pasteClipboard(s);
  s.say(`${reason ?? ''} Pilih tempat lain untuk salinan ini.`.trim());
}

/* ---------------------------------------------------------------- lantai */

export function addLevel(s: Session, where: 'above' | 'below' | 'mezzanine'): void {
  const all = s.store.levelsSorted(), top = all.at(-1)!, low = all[0], cur = s.doc.levels[s.level], id = newId('L');
  const storeys = all.filter((l) => l.index >= 0 && !l.name.startsWith('Mezanin')).length;
  let plan: Plan;
  if (where === 'above') {
    const e = mm(top.elevation + top.height + 0.15);
    plan = { label: 'Tambah lantai', run: (tx) => tx.put('levels', { id, index: top.index + 1, name: `Lantai ${storeys + 1}`, elevation: e, height: 3 }) };
  } else if (where === 'below') {
    const h = 2.6, n = all.filter((l) => l.index < 0).length;
    plan = { label: 'Tambah basemen', run: (tx) => tx.put('levels', { id, index: low.index - 1, name: n ? `Basemen ${n + 1}` : 'Basemen', elevation: mm(low.elevation - 0.15 - h), height: h }) };
  } else {
    // Indeks harus bulat dan urut, jadi lantai di atasnya bergeser satu nomor.
    const e = mm(cur.elevation + Math.max(2.2, cur.height / 2)), next = all.find((l) => l.elevation > cur.elevation + 0.01);
    plan = {
      label: 'Tambah mezanin', error: next && next.elevation - e < 0.3 ? 'Sudah ada lantai di ketinggian itu.' : null,
      run(tx) {
        for (const l of all) if (l.index > cur.index) tx.patch('levels', l.id, { index: l.index + 1 });
        tx.put('levels', { id, index: cur.index + 1, name: `Mezanin ${cur.name}`, elevation: e, height: mm(Math.max(2.2, cur.elevation + cur.height - e)) });
      },
    };
  }
  if (s.commit(plan)) { s.setLevel(id); if (where === 'mezzanine') s.say('Mezanin ditambahkan. Lubangi plafon di atasnya agar ruang geraknya cukup.'); }
}
