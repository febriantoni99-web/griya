/** Alat menggambar: dinding, ruang, pelat, void, atap, railing, kolom, balok, ukur, utilitas, kavling. */
import type { Id, Item, Kind, Lot, Railing, Roof, SlabKind, UtilityRun, Vec2, Vec3, Wall } from '../../contracts';
import { add, area, centroid, cross, dist, dot, leftOf, lerp2, mul, pathLength, pointInPolygon, rectPoly, sub, wallAt, wallLength, wallPath } from '../geometry';
import type { SnapResult } from '../snapping';
import { newId } from '../store';
import { autoRoute } from '../utilities';
import { addSlab, cutSlab, envelope, overlapsMostly, ridgeOf, slabDefaults, uncovered, wallTop } from './ops';
import { mm, mm2, overlapArea, simplify } from './poly';
import { boundsOf, derajat, luas, m2s, parseNumbers, planPoints, type Label, type Plan, type Session, type Tool, type ToolInput, type Visual } from './session';

const MIN = 0.05;
const v3 = (p: Vec2, y: number): Vec3 => [p[0], y, p[1]];
const loop3 = (p: Vec2[], y: number): Vec3[] => [...p, p[0]].map((q) => v3(q, y));
/** Ujung ruas dari titik asal, mengikuti arah kursor, dengan panjang yang diketik bila ada */
function typedEnd(s: Session, from: Vec2, to: Vec2): Vec2 {
  const [n] = parseNumbers(s.typed), L = dist(from, to);
  return n && L > 1e-3 ? mm2(add(from, mul(sub(to, from), n / L))) : to;
}
const edgeLabels = (p: Vec2[], y: number, closed = true): Label[] =>
  p.slice(0, closed ? undefined : -1).map((a, i) => { const b = p[(i + 1) % p.length]; return { text: m2s(dist(a, b)), at: v3(lerp2(a, b, 0.5), y) }; });

/* ---------------------------------------------------------------- dinding */

function makeWall(s: Session, kind: Wall['kind'], a: Vec2, b: Vec2, bulge = 0): Wall {
  const o = s.options, lv = s.doc.levels[s.level], mat = s.mat('wall', kind === 'fence' ? 'bata_putih' : 'cat_putih');
  return {
    id: newId('w'), level: s.level, a, b, bulge, kind, matA: mat, matB: mat,
    thickness: kind === 'partition' ? Math.min(o.wallThickness, 0.1) : o.wallThickness,
    height: kind === 'fence' && o.wallHeight > 2.5 ? 1.6 : o.wallHeight,
    base: kind === 'fence' && lv.index === 0 ? mm(-lv.elevation) : 0,
  };
}
const WALL_NAME = { wall: 'dinding', partition: 'partisi', fence: 'pagar' } as const;

export function wallTool(s: Session, kind: Wall['kind']): Tool {
  let start: Vec2 | null = null, first: Vec2 | null = null, cur: SnapResult | null = null, fresh = false, cache: Plan | null = null;
  const thick = kind === 'partition' ? 0.1 : s.options.wallThickness;
  const build = () => {
    cache = null;
    if (!start || !cur) return;
    const a = start, b = typedEnd(s, a, cur.p);
    if (dist(a, b) < MIN) return;
    const segs = uncovered(s.doc, s.level, a, b, kind === 'fence');
    cache = { label: `Buat ${WALL_NAME[kind]}`, error: segs.length ? null : 'Sudah ada dinding di garis ini.', run: (tx) => { for (const [p, q] of segs) tx.put('walls', makeWall(s, kind, p, q)); } };
  };
  const end = () => { const had = !!start; start = first = null; cache = null; return had; };
  const finish = (single: boolean) => {
    if (!start || !cur) return;
    const to = typedEnd(s, start, cur.p);
    // rantai berhenti bila bertemu ujung dinding lama atau kembali ke titik awal
    const meets = dist(to, first!) < 2e-3 || s.store.onLevel('walls', s.level).some((w) => dist(w.a, to) < 2e-3 || dist(w.b, to) < 2e-3);
    if (!s.commit(cache)) return;
    if (single || meets) end(); else start = to;
    cache = null;
  };
  return {
    hint: () => (start ? 'Klik titik berikutnya, atau ketik panjang lalu Enter. Esc atau klik kanan untuk selesai.' : `Klik atau tarik untuk membuat ${WALL_NAME[kind]}. Tahan Shift untuk mematikan snap.`),
    pickable: () => false,
    move(i) { cur = s.snap(i, { origin: start, inset: thick / 2 }) ?? cur; build(); },
    down() { fresh = !start; if (!start && cur) { start = first = cur.p; } build(); },
    up(_i, dragged) {
      if (!start || !cur) return;
      if (dist(start, cur.p) < MIN) { if (!fresh || dragged) end(); return; }
      if (!fresh || dragged) finish(fresh && dragged);
    },
    typing: () => !!start,
    enter() { if (!start) return false; if (s.typed) finish(false); else end(); return true; },
    cancel: end,
    plan: () => cache,
    visual() {
      const y = s.y, v: Visual = { y, snap: cur };
      if (start && cur) {
        const b = typedEnd(s, start, cur.p), L = dist(start, b), ang = Math.atan2(-(b[1] - start[1]), b[0] - start[0]);
        v.lines = [[v3(start, y), v3(b, y)]];
        v.labels = [{ text: `${m2s(L)}  ${derajat(ang)}`, at: v3(lerp2(start, b, 0.5), y) }];
        v.measure = `Panjang ${m2s(L)}  Sudut ${derajat(ang)}`;
      }
      return v;
    },
  };
}

/** Busur lewat tiga titik -> bulge (tan seperempat sudut busur), + bila p di kiri a->b */
export function bulgeThrough(a: Vec2, b: Vec2, p: Vec2): number {
  const u = sub(a, p), v = sub(b, p), ang = Math.abs(Math.atan2(cross(u, v), dot(u, v)));
  const side = Math.sign(dot(sub(p, a), leftOf(sub(b, a))));
  return Math.round(Math.min(1.5, Math.tan((Math.PI - ang) / 2)) * side * 1e4) / 1e4 + 0;
}

export function curveTool(s: Session): Tool {
  let a: Vec2 | null = null, b: Vec2 | null = null, cur: SnapResult | null = null, bulge = 0, fresh = false, cache: Plan | null = null;
  const inset = () => s.options.wallThickness / 2;
  const reset = () => { const had = !!a; a = b = null; cache = null; bulge = 0; return had; };
  return {
    hint: () => (!a ? 'Klik titik awal dinding lengkung.' : !b ? 'Klik titik ujung, atau ketik jaraknya lalu Enter.' : 'Gerakkan untuk mengatur lengkungan, lalu klik.'),
    pickable: () => false,
    move(i) {
      cur = s.snap(i, { origin: b ? null : a, inset: inset() }) ?? cur;
      cache = null;
      const raw = i.at(s.y);
      if (a && b && raw) {
        bulge = bulgeThrough(a, b, cur && !i.shift ? cur.p : raw);
        const [p, q, k] = [a, b, bulge];
        cache = { label: 'Buat dinding lengkung', error: Math.abs(k) < 0.02 ? 'Geser menjauh dari garis agar melengkung.' : null, run: (tx) => tx.put('walls', makeWall(s, 'wall', p, q, k)) };
      }
    },
    down() { fresh = !a; if (!a && cur) a = cur.p; },
    up(_i, dragged) {
      if (!a || !cur) return;
      if (!b) { if ((!fresh || dragged) && dist(a, cur.p) > MIN) b = typedEnd(s, a, cur.p); return; }
      if (s.commit(cache)) reset();
    },
    typing: () => !!a && !b,
    enter() { if (a && !b && cur && s.typed) { b = typedEnd(s, a, cur.p); return true; } return false; },
    cancel: reset,
    plan: () => cache,
    visual() {
      const y = s.y, v: Visual = { y, snap: cur };
      if (a && cur) {
        const w = { a, b: b ?? typedEnd(s, a, cur.p), bulge: b ? bulge : 0 }, L = wallLength(w);
        v.lines = [wallPath(w).map((p) => v3(p, y))];
        v.labels = [{ text: m2s(L), at: v3(wallAt(w, L / 2).pos, y) }];
        v.measure = `Panjang ${m2s(L)}`;
      }
      return v;
    },
  };
}

/* ---------------------------------------------------------------- bidang */

/** Masukan bidang: tarik = persegi, klik berurutan = poligon. rectOnly: klik kedua menutup persegi. */
class Shape {
  pts: Vec2[] = [];
  from: Vec2 | null = null;
  cur: SnapResult | null = null;
  dragging = false;
  constructor(private s: Session, private o: { rectOnly?: boolean; y?: () => number; inset?: () => number; level?: () => Id } = {}) {}
  get y(): number { return this.o.y?.() ?? this.s.y; }
  get active(): boolean { return !!this.from || this.pts.length > 0; }

  move(i: ToolInput): void {
    const last = this.pts.at(-1), first = this.pts[0], raw = i.at(this.y);
    this.dragging = i.dragging && !!this.from && !this.pts.length;
    this.cur = this.s.snap(i, { y: this.y, level: this.o.level?.(), inset: this.o.inset?.(), origin: this.pts.length ? last : null }) ?? this.cur;
    if (this.cur && raw && this.pts.length >= 3 && dist(raw, first) < i.radius * 1.3) this.cur = { p: first, type: 'ujung', guides: [] };
  }
  down(): void { if (!this.from && !this.pts.length && this.cur) this.from = this.cur.p; }
  /** poligon jadi, atau null bila belum selesai */
  up(dragged: boolean): Vec2[] | null {
    if (!this.cur) return null;
    const p = this.cur.p;
    if (this.o.rectOnly) {
      if (!this.from) return null;
      if (dist(this.from, p) < MIN) return null;                   // klik pertama: tunggu sudut kedua
      return this.preview();
    }
    if (dragged && this.from && !this.pts.length) return this.preview();
    const last = this.pts.at(-1);
    if (this.pts.length >= 3 && (dist(p, this.pts[0]) < 2e-3 || dist(p, last!) < 2e-3)) return simplify(this.pts);
    if (!last || dist(p, last) > MIN) this.pts.push(p);
    this.from = null;
    return null;
  }
  enter(): Vec2[] | null {
    const n = parseNumbers(this.s.typed);
    if (n.length === 2 && (this.from ?? this.pts[0])) return this.preview();
    if (n.length === 1 && this.pts.length && this.cur) { this.pts.push(typedEnd(this.s, this.pts.at(-1)!, this.cur.p)); return null; }
    if (!n.length && this.pts.length >= 3) return simplify(this.pts);
    return null;
  }
  preview(): Vec2[] | null {
    if (!this.cur) return null;
    const p = this.cur.p, n = parseNumbers(this.s.typed), corner = this.from ?? (n.length === 2 ? this.pts[0] : null);
    if (corner && (this.o.rectOnly || this.dragging || n.length === 2)) {
      const q: Vec2 = n.length === 2 ? mm2([corner[0] + (p[0] < corner[0] ? -n[0] : n[0]), corner[1] + (p[1] < corner[1] ? -n[1] : n[1])]) : p;
      const r = rectPoly(Math.min(corner[0], q[0]), Math.min(corner[1], q[1]), Math.max(corner[0], q[0]), Math.max(corner[1], q[1]));
      return dist(r[0], r[1]) < MIN || dist(r[1], r[2]) < MIN ? null : r;
    }
    if (this.pts.length < 2) return null;
    const end = typedEnd(this.s, this.pts.at(-1)!, p);
    const all = dist(end, this.pts[0]) < 2e-3 || dist(end, this.pts.at(-1)!) < 2e-3 ? this.pts : [...this.pts, end];
    return all.length >= 3 ? all : null;
  }
  cancel(): boolean { const had = this.active; this.pts = []; this.from = null; this.dragging = false; return had; }
  visual(): Visual {
    const y = this.y, poly = this.preview(), v: Visual = { y, snap: this.cur };
    if (poly) {
      v.lines = [loop3(poly, y)];
      const { min, max } = boundsOf(poly), rect = poly.length === 4 && !this.pts.length;
      v.labels = [...(rect ? edgeLabels(poly, y).slice(0, 2) : edgeLabels(poly, y)), { text: luas(area(poly)), at: v3(centroid(poly), y) }];
      v.measure = rect ? `${m2s(max[0] - min[0])} x ${m2s(max[1] - min[1])}  Luas ${luas(area(poly))}` : `Luas ${luas(area(poly))}`;
    } else if (this.pts.length && this.cur) {
      const path = [...this.pts, typedEnd(this.s, this.pts.at(-1)!, this.cur.p)];
      v.lines = [path.map((p) => v3(p, y))];
      v.labels = edgeLabels(path, y, false);
      v.measure = `Sisi ${m2s(dist(path.at(-2)!, path.at(-1)!))}`;
    }
    return v;
  }
}

export function roomTool(s: Session): Tool {
  const shape = new Shape(s, { rectOnly: true, inset: () => s.options.wallThickness / 2 });
  let cache: Plan | null = null;
  const planFor = (r: Vec2[]): Plan => {
    const lv = s.doc.levels[s.level], t = s.options.wallThickness / 2, segs = r.flatMap((p, i) => uncovered(s.doc, s.level, p, r[(i + 1) % 4]));
    const outer = rectPoly(mm(r[0][0] - t), mm(r[0][1] - t), mm(r[2][0] + t), mm(r[2][1] + t));   // lantai sampai muka luar dinding
    const floor = s.mat('floor');
    return {
      label: 'Buat ruang',
      error: dist(r[0], r[1]) < 0.6 || dist(r[1], r[2]) < 0.6 ? 'Ruang terlalu sempit.' : null,
      run(tx) {
        if (lv.index === 0) addSlab(tx, { level: s.level, kind: 'foundation', polygon: outer, ...slabDefaults('foundation', lv), mat: 'beton_halus', matSide: 'beton_halus' });
        addSlab(tx, { level: s.level, kind: 'floor', polygon: outer, ...slabDefaults('floor', lv), mat: floor, matSide: 'beton_halus' });
        for (const [a, b] of segs) tx.put('walls', makeWall(s, 'wall', a, b));
        const c = slabDefaults('ceiling', lv);
        if (s.options.wallHeight < lv.height) c.offset = mm(s.options.wallHeight - 0.02);
        addSlab(tx, { level: s.level, kind: 'ceiling', polygon: r, ...c, mat: 'plafon_gypsum', matSide: 'plafon_gypsum' });
      },
    };
  };
  const refresh = () => { const r = shape.preview(); cache = r ? planFor(r) : null; };
  const done = (r: Vec2[] | null) => { if (r && s.commit(planFor(r))) { shape.cancel(); cache = null; } };
  return {
    hint: () => (shape.active ? 'Klik sudut seberang, atau ketik ukuran seperti 4x3 lalu Enter.' : 'Tarik dari sudut ke sudut untuk membuat ruang lengkap: dinding, lantai, dan plafon.'),
    pickable: () => false,
    move(i) { shape.move(i); refresh(); },
    down() { shape.down(); },
    up(_i, d) { done(shape.up(d)); },
    typing: () => shape.active,
    enter() { const r = shape.enter(); done(r); return !!r; },
    cancel() { cache = null; return shape.cancel(); },
    plan: () => cache,
    visual: () => shape.visual(),
  };
}

const SLAB_NAME: Partial<Record<SlabKind, string>> = { floor: 'lantai', foundation: 'fondasi', ceiling: 'plafon', deck: 'dek', path: 'jalan setapak', lawn: 'rumput', pool: 'kolam' };
const YARD: SlabKind[] = ['path', 'lawn', 'pool'];

export function slabTool(s: Session, kind: SlabKind | 'void'): Tool {
  const yard = YARD.includes(kind as SlabKind), level = () => (yard ? s.groundLevel() : s.level);
  const shape = new Shape(s, { level, y: yard ? () => 0 : undefined });
  const fills = kind === 'floor' || kind === 'ceiling' || kind === 'foundation';
  let cache: Plan | null = null, pointer: Vec2 | null = null;
  const material = (): Id => {
    switch (kind) {
      case 'foundation': return s.mat('floor', 'beton_halus');
      case 'ceiling': return s.mat('ceiling');
      case 'deck': return s.mat('floor', 'dek_kayu');
      case 'path': return s.mat('ground', 'paving', ['rumput', 'tanah', 'air']);
      case 'lawn': return ['tanah', 'pasir', 'koral'].includes(s.options.material) ? s.options.material : 'rumput';
      case 'pool': return s.mat('floor', 'ubin_mosaik_biru');
      default: return s.mat('floor');
    }
  };
  const planFor = (polygon: Vec2[]): Plan => {
    if (kind !== 'void') {
      const lv = s.doc.levels[level()], mat = material();
      const blocked = kind === 'pool' && Object.values(s.doc.slabs).some((x) => x.level === lv.id && (x.kind === 'foundation' || x.kind === 'floor') && overlapsMostly({ polygon } as Roof, x.polygon));
      return { label: `Buat ${SLAB_NAME[kind] ?? kind}`, error: blocked ? 'Kolam tidak bisa berada di dalam rumah.' : null, run(tx) {
        // lantai dasar tidak boleh menggantung: fondasi ikut dibuat bila belum ada
        const grounded = kind !== 'floor' || lv.index !== 0 || Object.values(tx.doc.slabs).reduce((k, x) => k + (x.level === lv.id && x.kind === 'foundation' ? overlapArea(x, polygon) : 0), 0) > 0.5 * area(polygon);
        if (!grounded) addSlab(tx, { level: lv.id, kind: 'foundation', polygon, ...slabDefaults('foundation', lv), mat: 'beton_halus', matSide: 'beton_halus' });
        addSlab(tx, { level: lv.id, kind, polygon, ...slabDefaults(kind, lv), mat, matSide: kind === 'floor' ? 'beton_halus' : mat });
      } };
    }
    const lv = s.doc.levels[s.level], below = s.store.levelsSorted().filter((l) => l.elevation < lv.elevation - 1e-6).at(-1);
    return {
      label: 'Lubangi lantai',
      run(tx) {
        let hit = false;
        for (const x of Object.values(tx.doc.slabs)) {
          if ((x.level === lv.id && (x.kind === 'floor' || x.kind === 'deck' || (x.kind === 'foundation' && lv.index !== 0))) || (x.level === below?.id && x.kind === 'ceiling')) hit = cutSlab(tx, x, polygon) || hit;
        }
        if (!hit) throw new Error('Tidak ada lantai di area ini.');
      },
    };
  };
  const refresh = () => { const r = shape.preview(); cache = r ? planFor(r) : null; };
  const done = (r: Vec2[] | null) => { if (r && s.commit(planFor(r))) { shape.cancel(); cache = null; } };
  return {
    hint: () => (shape.pts.length ? 'Klik titik berikutnya. Klik titik awal atau Enter untuk menutup.'
      : `Tarik untuk persegi, atau klik titik demi titik untuk ${kind === 'void' ? 'lubang' : SLAB_NAME[kind]} bebas.${fills ? ' Enter mengisi ruang di bawah kursor.' : ''}`),
    pickable: () => false,
    move(i) { pointer = i.at(shape.y); shape.move(i); refresh(); },
    down() { shape.down(); },
    up(_i, d) { done(shape.up(d)); refresh(); },
    typing: () => shape.active,
    enter() {
      if (!shape.active && fills && pointer) {
        const room = s.roomAt(pointer);
        if (room) s.commit(planFor(kind === 'ceiling' ? simplify(room.polygon) : envelope(s.doc, [room], s.level, new Set(room.walls))[0] ?? simplify(room.polygon))); else s.say('Arahkan kursor ke dalam ruang yang tertutup dinding.');
        return true;
      }
      const had = shape.active;
      done(shape.enter());
      return had;
    },
    cancel() { cache = null; return shape.cancel(); },
    plan: () => cache,
    visual: () => shape.visual(),
  };
}

/* ---------------------------------------------------------------- atap */

export function roofTool(s: Session): Tool {
  const shape = new Shape(s);
  let cache: Plan | null = null, auto: Vec2[] | null = null, turn = 0, pointer: Vec2 | null = null;
  let env: { key: string; polys: Vec2[][] } = { key: '', polys: [] };
  const envelopes = () => {
    const key = `${s.store.revision}|${s.level}`;
    if (env.key !== key) env = { key, polys: envelope(s.doc, s.rooms(), s.level) };
    return env.polys;
  };
  const planFor = (polygon: Vec2[]): Plan => {
    const o = s.options, lv = s.doc.levels[s.level], type = o.roofType, k = Math.tan((o.roofPitch * Math.PI) / 180);
    const ridge = ridgeOf(polygon, type) + turn, down: Vec2 = [Math.cos(ridge), Math.sin(ridge)];
    const far = Math.max(...polygon.map((p) => dot(p, down)));
    const roof: Roof = {
      id: newId('r'), level: s.level, type, polygon, offset: wallTop(s.doc, s.level, polygon) ?? lv.height, pitch: type === 'flat' ? 0 : o.roofPitch, overhang: o.roofOverhang, ridge,
      mat: s.mat('roof', type === 'flat' ? 'atap_spandek' : 'genteng_tanah'), matUnder: 'kayu_pinus', thickness: 0.12,
      ...(type === 'custom' ? { heights: polygon.map((p) => mm((far - dot(p, down)) * k)) } : {}),
    };
    return { label: 'Buat atap', run(tx) { for (const r of Object.values(tx.doc.roofs)) if (r.level === s.level && overlapsMostly(r, polygon)) tx.remove('roofs', r.id); tx.put('roofs', roof); } };
  };
  const refresh = () => {
    auto = !shape.active && pointer ? envelopes().find((p) => pointInPolygon(pointer!, p)) ?? null : null;
    const r = auto ?? shape.preview();
    cache = r ? planFor(r) : null;
  };
  const done = (r: Vec2[] | null) => { if (r && s.commit(planFor(r))) { shape.cancel(); cache = null; } };
  return {
    hint: () => (auto ? 'Klik untuk memasang atap di seluruh bangunan ini. R memutar arah nok, Ctrl+klik untuk menggambar sendiri.' : shape.pts.length ? 'Klik titik berikutnya. Klik titik awal atau Enter untuk menutup.' : 'Arahkan ke bangunan untuk atap otomatis, atau tarik persegi / klik titik untuk menggambar.'),
    pickable: () => false,
    move(i) { pointer = i.at(s.y); shape.move(i); if (!i.dragging && !shape.pts.length && !i.ctrl) shape.from = null; refresh(); },
    down() { shape.down(); },
    up(i, d) {
      if (!d && !shape.pts.length && !i.ctrl) {
        shape.from = null; refresh();
        if (auto) { s.commit(cache); return; }
      }
      done(shape.up(d)); refresh();
    },
    typing: () => shape.active,
    enter() { const had = shape.active; done(shape.enter()); return had; },
    rotate(rad) { turn += Math.abs(rad) < 1 ? rad : Math.PI / 2; refresh(); return true; },
    cancel() { cache = null; return shape.cancel(); },
    plan: () => cache,
    visual() {
      const v = shape.visual(), p = auto ?? shape.preview();
      if (auto) { v.lines = [loop3(auto, s.y)]; v.measure = `Tapak ${luas(area(auto))}`; v.labels = [{ text: luas(area(auto)), at: v3(centroid(auto), s.y) }]; }
      if (p && s.options.roofType !== 'flat') v.measure = `${v.measure ?? ''}  Kemiringan ${derajat((s.options.roofPitch * Math.PI) / 180)}`;
      return v;
    },
  };
}

/* ---------------------------------------------------------------- garis: railing, balok, ukur, utilitas */

/** Kumpulan titik berurutan; tarik = satu ruas. */
class Chain {
  pts: Vec2[] = [];
  cur: SnapResult | null = null;
  private fresh = false;
  constructor(private s: Session, private max = Infinity) {}
  move(i: ToolInput, angle?: number, y?: number): void { this.cur = this.s.snap(i, { origin: this.pts.at(-1), angle, y }) ?? this.cur; }
  down(): void { this.fresh = !this.pts.length; if (this.fresh && this.cur) this.pts.push(this.cur.p); }
  /** true bila rangkaian selesai */
  up(dragged: boolean): boolean {
    const last = this.pts.at(-1);
    if (!this.cur || !last) return false;
    if (dist(last, this.cur.p) < MIN) return !this.fresh && !dragged && this.pts.length > 1;   // klik ganda di titik terakhir
    this.pts.push(this.cur.p);
    return (this.fresh && dragged) || this.pts.length >= this.max;
  }
  push(p: Vec2): boolean { this.pts.push(p); return this.pts.length >= this.max; }
  path(): Vec2[] {
    const last = this.pts.at(-1);
    if (!last || !this.cur) return this.pts;
    const e = typedEnd(this.s, last, this.cur.p);
    return dist(e, last) < MIN ? this.pts : [...this.pts, e];
  }
  clear(): boolean { const had = this.pts.length > 0; this.pts = []; return had; }
}

function chainTool(s: Session, o: { hint: string; busy: string; max?: number; make(path: Vec2[]): Plan }): Tool {
  const c = new Chain(s, o.max);
  let cache: Plan | null = null;
  const refresh = () => { const p = c.path(); cache = p.length > 1 ? o.make(p) : null; };
  const finish = (p: Vec2[]) => { if (p.length > 1 && s.commit(o.make(p))) c.clear(); cache = null; };
  return {
    hint: () => (c.pts.length ? o.busy : o.hint),
    pickable: () => false,
    move(i) { c.move(i); refresh(); },
    down() { c.down(); },
    up(_i, d) { if (c.up(d)) finish(c.pts); else refresh(); },
    typing: () => c.pts.length > 0,
    enter() {
      if (!c.pts.length) return false;
      if (s.typed) { const p = c.path(); c.pts = p; if (p.length >= (o.max ?? Infinity)) finish(p); } else finish(c.pts);
      return true;
    },
    cancel() { cache = null; return c.clear(); },
    plan: () => cache,
    visual() {
      const p = c.path(), y = s.y;
      return p.length > 1 ? { y, snap: c.cur, lines: [p.map((q) => v3(q, y))], labels: edgeLabels(p, y, false), measure: `Panjang ${m2s(pathLength(p))}` } : { y, snap: c.cur };
    },
  };
}

const RAIL_MAT: Record<Railing['style'], Id> = { besi: 'baja_hitam', kayu: 'kayu_jati', kaca: 'kaca_bening' };
export const railingTool = (s: Session): Tool => chainTool(s, {
  hint: 'Klik titik demi titik, atau tarik untuk satu ruas pagar.', busy: 'Klik titik berikutnya. Enter untuk selesai.',
  make: (path) => ({ label: 'Buat pagar tangga', run: (tx) => tx.put('railings', { id: newId('g'), level: s.level, path: path.map(mm2), height: 0.95, style: s.options.railingStyle, mat: RAIL_MAT[s.options.railingStyle] }) }),
});
export const beamTool = (s: Session): Tool => chainTool(s, {
  hint: 'Klik dua titik atau tarik untuk memasang balok.', busy: 'Klik titik ujung balok, atau ketik panjang lalu Enter.', max: 2,
  make: ([a, b]) => ({ label: 'Buat balok', run: (tx) => tx.put('beams', { id: newId('b'), level: s.level, a, b, width: 0.15, depth: 0.25, top: s.doc.levels[s.level].height, mat: s.mat('wall', 'beton_halus') }) }),
});

export function columnTool(s: Session): Tool {
  let cur: SnapResult | null = null, cache: Plan | null = null, size = 0.2, round = false;
  const refresh = () => {
    const p = cur?.p;
    if (!p) { cache = null; return; }
    const [w, d] = parseNumbers(s.typed), e = { id: newId('c'), level: s.level, pos: p, size: [w ?? size, d ?? w ?? size] as Vec2, round, height: s.options.wallHeight, mat: s.mat('wall', 'beton_halus') };
    const twin = s.store.onLevel('columns', s.level).some((c) => dist(c.pos, p) < 0.05);
    cache = { label: 'Buat kolom', error: twin ? 'Sudah ada kolom di sini.' : (w ?? size) > 2 ? 'Kolom terlalu besar.' : null, run: (tx) => tx.put('columns', e) };
  };
  return {
    hint: () => `Klik untuk memasang kolom ${round ? 'bulat' : 'persegi'} ${m2s(size)}. F mengganti bentuk, ketik ukuran lalu Enter untuk mengubahnya.`,
    pickable: () => false,
    move(i) { cur = s.snap(i) ?? cur; refresh(); },
    up() { s.commit(cache); refresh(); },
    typing: () => true,
    enter() { const [w] = parseNumbers(s.typed); if (!w || w > 2) return false; size = w; s.typed = ''; refresh(); return true; },
    flip() { round = !round; refresh(); return true; },
    cancel: () => false,
    leave() { cur = null; cache = null; },
    plan: () => cache,
    visual: () => ({ y: s.y, snap: cur }),
  };
}

export function measureTool(s: Session): Tool {
  const c = new Chain(s);
  let pointer: Vec2 | null = null, frozen = false;
  return {
    hint: () => (c.pts.length && !frozen ? 'Klik titik berikutnya. Tiga titik atau lebih memberi luas. Enter untuk selesai.' : 'Klik dua titik untuk mengukur jarak. Arahkan ke ruang untuk membaca luasnya.'),
    pickable: () => false,
    move(i) { pointer = i.at(s.y); if (!frozen || !c.pts.length) c.move(i); },
    down(i) { if (frozen) { c.clear(); frozen = false; c.move(i); } c.down(); },
    up(_i, d) { frozen = c.up(d) || (c.pts.length > 3 && dist(c.pts[0], c.pts.at(-1)!) < 2e-3); },
    enter() { if (!c.pts.length) return false; frozen = true; return true; },
    cancel() { frozen = false; return c.clear(); },
    plan: () => null,
    visual() {
      const y = s.y, p = frozen ? c.pts : c.path(), v: Visual = { y, snap: frozen ? null : c.cur };
      if (p.length > 1) {
        v.lines = [p.map((q) => v3(q, y))];
        v.labels = edgeLabels(p, y, false);
        v.measure = `Jarak ${m2s(pathLength(p))}`;
        const ring = p.length > 3 && dist(p[0], p.at(-1)!) < 2e-3 ? p.slice(0, -1) : p;
        if (ring.length > 2) { v.lines.push([v3(ring.at(-1)!, y), v3(ring[0], y)]); v.labels.push({ text: luas(area(ring)), at: v3(centroid(ring), y) }); v.measure += `  Luas ${luas(area(ring))}`; }
      } else {
        const r = pointer && s.roomAt(pointer);
        if (r) { v.lines = [loop3(r.polygon, y)]; v.labels = [{ text: `${r.name} ${luas(r.area)}`, at: v3(r.centroid, y) }]; v.measure = `${r.name}  Luas ${luas(r.area)}`; }
      }
      return v;
    },
  };
}

const RUN_NAME: Record<UtilityRun['kind'], string> = { listrik: 'kabel listrik', air: 'pipa air', drainase: 'saluran air hujan', sanitasi: 'pipa sanitasi' };
export function utilityTool(s: Session): Tool {
  const c = new Chain(s);
  let from: Item | null = null, over: Item | null = null, cache: Plan | null = null;
  const itemOf = (i: ToolInput) => (i.hit?.kind === 'items' && i.hit.id ? s.store.get('items', i.hit.id) ?? null : null);
  const make = (path: Vec2[], end: Item | null): Plan => {
    const kind = s.options.utilityKind, lv = s.doc.levels[s.level], e = s.y;
    const h = kind === 'listrik' ? lv.height - 0.12 : (lv.index === 0 ? -lv.elevation : 0) - (kind === 'air' ? 0.1 : 0.25);
    const drop = (it: Item): Vec3 => [it.pos[0], mm(s.elev(it.level) - e + it.pos[1] + (it.wall ? 0.1 : 0.3)), it.pos[2]];
    const p3: Vec3[] = [...(from ? [drop(from)] : []), ...path.map((p) => v3(p, mm(h))), ...(end ? [drop(end)] : [])];
    const run: UtilityRun = { id: newId('u'), level: s.level, kind, path: p3, from: from?.id ?? null, to: end?.id ?? null };
    return { label: `Pasang ${RUN_NAME[kind]}`, error: !from && !end ? 'Mulai dari benda sumber, atau akhiri di benda yang dilayani.' : null, run: (tx) => tx.put('utilities', run) };
  };
  const at = (it: Item): Vec2 => [it.pos[0], it.pos[2]];
  const path = () => { const p = c.path(); return over && over !== from && c.pts.length ? [...c.pts, at(over)] : p; };
  const end = () => { from = over = null; cache = null; return c.clear(); };
  return {
    hint: () => (c.pts.length ? 'Klik belokan, lalu klik benda yang dilayani. Enter untuk selesai di titik terakhir.' : `Klik benda sumber untuk memulai ${RUN_NAME[s.options.utilityKind]}. Enter untuk memasang jalur otomatis.`),
    pickable: (k) => k === 'items',
    move(i) { c.move(i); over = itemOf(i); const p = path(); cache = c.pts.length && p.length > 1 ? make(p, over && over !== from ? over : null) : null; },
    up() {
      if (!c.pts.length) { if (over) { from = over; c.push(at(over)); } else if (c.cur) c.push(c.cur.p); return; }
      if (over && over !== from) { if (s.commit(make([...c.pts, at(over)], over))) end(); return; }
      if (c.cur && dist(c.cur.p, c.pts.at(-1)!) > MIN) c.push(c.cur.p);
    },
    typing: () => c.pts.length > 0,
    enter() {
      if (c.pts.length) {
        if (s.typed) c.pts = c.path(); else if (c.pts.length > 1 && s.commit(make(c.pts, null))) end();
        return true;
      }
      const kind = s.options.utilityKind;
      const plan: Plan = { label: `Jalur otomatis ${RUN_NAME[kind]}`, run(tx) { for (const r of autoRoute(tx.doc, s.lib, kind)) tx.put('utilities', r); } };
      if (!s.commit(plan) && !s.notice) s.say('Tidak ada benda yang perlu disambungkan, atau sumbernya belum dipasang.');
      return true;
    },
    cancel: end,
    plan: () => cache,
    visual() {
      const y = s.y, p = path(), v: Visual = { y, snap: c.cur, hover: over ? { kind: 'items', id: over.id } : null };
      if (c.pts.length && p.length > 1) { v.lines = [p.map((q) => v3(q, y))]; v.labels = edgeLabels(p, y, false); v.measure = `Panjang ${m2s(pathLength(p))}`; }
      return v;
    },
  };
}

/* ---------------------------------------------------------------- kavling */

export function lotTool(s: Session): Tool {
  let grab: 'x' | 'z' | 'xz' | null = null, hover: 'x' | 'z' | 'xz' | null = null, size: Vec2 | null = null, cache: Plan | null = null;
  const edge = (i: ToolInput): typeof hover => {
    const p = i.at(0), { width: w, depth: d } = s.doc.lot, r = Math.max(0.25, i.radius * 1.5);
    if (!p) return null;
    const x = Math.abs(p[0] - w) < r && p[1] > -r && p[1] < d + r, z = Math.abs(p[1] - d) < r && p[0] > -r && p[0] < w + r;
    return x && z ? 'xz' : x ? 'x' : z ? 'z' : null;
  };
  const used = (): Vec2 => {
    const out: Vec2 = [0, 0];
    for (const k of ['walls', 'slabs', 'stairs', 'columns', 'items', 'railings', 'beams'] as Kind[]) for (const id of Object.keys(s.doc[k])) for (const p of planPoints(s.doc, s.lib, { kind: k, id })) { out[0] = Math.max(out[0], p[0]); out[1] = Math.max(out[1], p[1]); }
    return out;
  };
  const make = ([width, depth]: Vec2): Plan | null => {
    const old = s.doc.lot;
    if (Math.abs(old.width - width) < 1e-3 && Math.abs(old.depth - depth) < 1e-3) return null;
    const rate = old.price / (old.width * old.depth), u = used();
    const lot: Lot = { ...old, width, depth, price: Math.round(rate * width * depth) };
    return { label: 'Ubah kavling', lot, run: () => undefined, error: width < 3 || depth < 3 ? 'Kavling minimal 3 x 3 m.' : width > 100 || depth > 100 ? 'Kavling maksimal 100 x 100 m.' : u[0] > width + 0.1 || u[1] > depth + 0.1 ? 'Masih ada bangunan di luar batas baru.' : null };
  };
  return {
    hint: () => 'Tarik tepi kanan, tepi depan, atau sudutnya. Bisa juga ketik ukuran seperti 10x15 lalu Enter.',
    pickable: () => false,
    move(i) {
      const n = parseNumbers(s.typed), { width, depth } = s.doc.lot;
      size = null;
      if (n.length === 2) size = [mm(n[0]), mm(n[1])];
      else if (grab && i.dragging) {
        const p = i.at(0), g = i.shift ? 0.01 : Math.max(s.options.grid, 0.1), r = (v: number) => mm(Math.round(v / g) * g);
        if (p) size = [grab.includes('x') ? r(p[0]) : width, grab.includes('z') ? r(p[1]) : depth];
      } else hover = edge(i);
      cache = size ? make(size) : null;
    },
    down(i) { grab = edge(i); },
    up(_i, d) { if (d && grab) s.commit(cache); grab = null; size = null; cache = null; },
    typing: () => true,
    enter() { const n = parseNumbers(s.typed); if (n.length !== 2) return false; s.commit(make([mm(n[0]), mm(n[1])])); size = null; cache = null; return true; },
    cancel() { const had = !!grab; grab = null; size = null; cache = null; return had; },
    plan: () => cache,
    visual() {
      const [w, d] = size ?? [s.doc.lot.width, s.doc.lot.depth], r = rectPoly(0, 0, w, d), k = grab ?? hover, y = 0.05;
      const lines = [loop3(r, y)];
      if (k?.includes('x')) lines.push([[w, y + 0.05, 0], [w, y + 0.05, d]]);
      if (k?.includes('z')) lines.push([[0, y + 0.05, d], [w, y + 0.05, d]]);
      return { y: 0, lines, labels: [{ text: m2s(w), at: [w / 2, y, d] }, { text: m2s(d), at: [w, y, d / 2] }], handles: [{ id: 'x', at: [w, y, d / 2] }, { id: 'z', at: [w / 2, y, d] }, { id: 'xz', at: [w, y, d] }], measure: `Kavling ${m2s(w)} x ${m2s(d)}  Luas ${luas(w * d)}` };
    },
  };
}
