/**
 * Inti alat bangun tanpa DOM dan tanpa three.js: menerima titik dunia, menghasilkan pratinjau dan transaksi.
 * controller.ts hanya menerjemahkan pointer/keyboard ke sini dan menggambar hasilnya.
 *
 * PRATINJAU = TRANSAKSI. Alat memberi `Plan` (fungsi atas Tx). Pratinjau menjalankannya pada salinan dangkal dokumen,
 * lalu biaya dan validitas dihitung dari perubahannya. Saat dikonfirmasi, perubahan yang sama persis ditulis ke store.
 *
 * UANG. Biaya transaksi = nilai entitas sesudah - sebelum (entityCost). Bila hasil bersihnya negatif (menghapus, memperkecil),
 * hanya REFUND bagian yang kembali. Jumlah yang benar-benar dipindahkan dicatat di tumpukan `paid` yang sejajar dengan
 * tumpukan undo store: undo membalik jumlah itu persis (beli -> kembali 100%, hapus -> pengembalian ditarik lagi) dan redo
 * mengulanginya. Pencatatan mendengarkan event store, jadi tetap benar bila UI memanggil store.undo() langsung;
 * transaksi yang bukan buatan alat ini tercatat 0.
 */
import type {
  AssetLibrary, Change, EntityMap, HouseDoc, Id, Issue, Item, Kind, Lot, PickHit, Room, ToolId, ToolOptions, Vec2, Vec3, Wall,
} from '../../contracts';
import { entityCost } from '../cost';
import { area, closestOnWall, dist, itemFootprint, pointInPolygon, stairLayout, wallLength, wallPath } from '../geometry';
import { detectRooms } from '../rooms';
import { buildSnapScene, snapPoint, type Guide, type SnapResult, type SnapScene } from '../snapping';
import { HouseStore, type Tx } from '../store';
import { canPlaceItem, canPlaceOpening } from '../validate';
import { isSimple, mm } from './poly';

export const REFUND = 0.7;
export interface Ref { kind: Kind; id: Id }
export type Lib = Pick<AssetLibrary, 'asset' | 'materialMeta'>;

export interface ToolInput {
  /** titik pada bidang datar setinggi y (dunia) di bawah kursor */
  at(y: number): Vec2 | null;
  hit: PickHit | null;
  /** slot material furnitur di bawah kursor */
  slot?: () => Id | null;
  shift: boolean; ctrl: boolean; alt: boolean;
  /** toleransi tangkap dalam meter (tetap dalam piksel di layar) */
  radius: number;
  /** tombol kiri ditekan dan sudah bergerak melewati ambang */
  dragging: boolean;
}

export interface Plan {
  label: string;
  run(tx: Tx): void;
  lot?: Lot;
  /** alasan tidak sah yang sudah diketahui alat */
  error?: string | null;
}
export interface Evaluation { changes: Change[]; doc: HouseDoc; cost: number; error: string | null; warning: string | null; valid: boolean }

export interface Label { text: string; at: Vec3 }
export interface Handle { id: string; at: Vec3 }
export interface Visual {
  y: number;                       // tinggi dunia bidang kerja
  snap?: SnapResult | null;
  guides?: Guide[];
  lines?: Vec3[][];
  labels?: Label[];
  handles?: Handle[];
  measure?: string;
  hover?: Ref | null;
  danger?: boolean;                // sorotan merah (hapus)
}

export interface Tool {
  hint(): string;
  pickable?(k: Kind | 'ground'): boolean;
  move(i: ToolInput): void;
  down?(i: ToolInput): void;
  up?(i: ToolInput, dragged: boolean): void;
  /** nilai yang diketik sudah ada di session.typed; true bila Enter dipakai */
  enter?(): boolean;
  /** true bila alat sedang menunggu angka */
  typing?(): boolean;
  rotate?(rad: number): boolean;
  flip?(): boolean;
  /** true bila ada yang dibatalkan */
  cancel(): boolean;
  /** pointer meninggalkan kanvas */
  leave?(): void;
  plan(): Plan | null;
  visual(): Visual;
}

/* ---------------------------------------------------------------- format */

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
export const rp = (v: number): string => `Rp${nf.format(Math.round(v))}`;
export const m2s = (v: number): string => `${v.toFixed(2).replace('.', ',')} m`;
export const luas = (v: number): string => `${v.toFixed(2).replace('.', ',')} m²`;
export const derajat = (rad: number): string => `${Math.round((((rad * 180) / Math.PI) % 360 + 360) % 360 * 10) / 10}°`.replace('.', ',');
/** "4", "4,5", "4x3", "4 x 3,5" -> angka-angka */
export function parseNumbers(s: string): number[] {
  const n = s.trim().split(/\s*[x*]\s*|\s+/i).map((t) => Number(t.replace(',', '.')));
  return s.trim() && n.every((v) => Number.isFinite(v) && v > 0) ? n : [];
}

export const cloneDoc = (d: HouseDoc): HouseDoc => ({
  ...d, levels: { ...d.levels }, walls: { ...d.walls }, openings: { ...d.openings }, slabs: { ...d.slabs }, roofs: { ...d.roofs }, stairs: { ...d.stairs },
  railings: { ...d.railings }, columns: { ...d.columns }, beams: { ...d.beams }, items: { ...d.items }, utilities: { ...d.utilities },
});
export const setOf = (refs: Ref[], kind: Kind): Set<Id> => new Set(refs.filter((r) => r.kind === kind).map((r) => r.id));

const FALLBACK = {
  wall: 'cat_putih', floor: 'ubin_putih_60', ceiling: 'plafon_gypsum', roof: 'genteng_tanah', ground: 'paving', furniture: 'kayu_jati',
};
const GEO: Partial<Record<Kind, string[]>> = {
  walls: ['a', 'b', 'bulge', 'thickness', 'height', 'base', 'level'], openings: ['wall', 'at', 'width', 'height', 'sill'],
  items: ['pos', 'rot', 'wall', 'parent', 'level', 'asset'], slabs: ['polygon'], roofs: ['polygon'], stairs: ['pos', 'rot', 'type', 'width', 'run', 'turn', 'to', 'level'],
  railings: ['path'], columns: ['pos'], beams: ['a', 'b'],
};

export interface SessionDeps { store: HouseStore; lib: Lib; canSpend(amount: number): boolean; onSpend(amount: number, label: string): void }
export type Status = { hint: string; measure: string; valid: boolean; cost: number };

export class Session {
  readonly store: HouseStore;
  readonly lib: Lib;
  options: ToolOptions = {
    grid: 0.1, angleSnap: 15, wallThickness: 0.15, wallHeight: 3, asset: null, material: 'cat_putih', paintScope: 'face',
    roofType: 'gable', roofPitch: 30, roofOverhang: 0.6, stairType: 'straight', stairWidth: 0.9, railingStyle: 'besi', utilityKind: 'listrik',
  };
  /** penggantian material furnitur yang ikut disalin pipet */
  itemMats: Item['mats'];
  toolId: ToolId = 'select';
  tool!: Tool;
  level: Id;
  selection: Ref[] = [];
  typed = '';
  last: ToolInput | null = null;
  evaluation: Evaluation | null = null;
  /** pesan sesaat (mis. gagal menempel); hilang saat pointer bergerak lagi */
  notice = '';
  /** dipasang index.ts */
  factory!: (id: ToolId) => Tool;
  onStatus: (s: Status) => void = () => undefined;
  onSelection: () => void = () => undefined;
  onTool: () => void = () => undefined;
  /** dipanggil setiap pratinjau berubah */
  onPreview: () => void = () => undefined;

  private paid: number[] = [];
  private unpaid: number[] = [];
  private lastChanges: Change[] = [];
  private pending: { amount: number; label: string } | null = null;
  private evalKey: { plan: Plan | null; revision: number } = { plan: null, revision: -1 };
  private roomCache: { revision: number; rooms: Room[] } = { revision: -1, rooms: [] };
  private sceneCache = new Map<string, SnapScene>();
  private sceneRevision = -1;
  private unsubscribe: () => void;

  constructor(private deps: SessionDeps) {
    this.store = deps.store;
    this.lib = deps.lib;
    this.level = this.groundLevel();
    this.unsubscribe = this.store.subscribe((_c, reason) => this.onStore(reason));
  }
  dispose(): void { this.unsubscribe(); }

  get doc(): HouseDoc { return this.store.doc; }
  groundLevel(): Id {
    const l = this.store.levelsSorted();
    return (l.find((x) => x.index === 0) ?? l[0]).id;
  }
  elev(level: Id = this.level): number { return this.doc.levels[level]?.elevation ?? 0; }
  /** Tinggi dunia bidang kerja lantai aktif */
  get y(): number { return this.elev(); }

  rooms(): Room[] {
    if (this.roomCache.revision !== this.store.revision) this.roomCache = { revision: this.store.revision, rooms: detectRooms(this.doc, this.lib) };
    return this.roomCache.rooms;
  }
  roomAt(p: Vec2, level: Id = this.level): Room | undefined { return this.rooms().find((r) => r.level === level && pointInPolygon(p, r.polygon)); }

  /** Material pilihan bila cocok untuk permukaan itu, selain itu bawaan yang wajar. */
  mat(use: keyof typeof FALLBACK, fallback: Id = FALLBACK[use], except: Id[] = []): Id {
    const id = this.options.material;
    return this.lib.materialMeta(id)?.uses.includes(use) && !except.includes(id) ? id : fallback;
  }

  /* ---- snapping ---- */
  snap(i: ToolInput, o: { y?: number; origin?: Vec2 | null; inset?: number; exclude?: ReadonlySet<Id>; angle?: number; raw?: Vec2; level?: Id } = {}): SnapResult | null {
    const raw = o.raw ?? i.at(o.y ?? this.elev(o.level));
    if (!raw) return null;
    const level = o.level ?? this.level;
    if (this.sceneRevision !== this.store.revision) { this.sceneCache.clear(); this.sceneRevision = this.store.revision; }
    const key = `${level}|${o.inset ?? 0}|${o.exclude ? [...o.exclude].join() : ''}`;
    let scene = this.sceneCache.get(key);
    if (!scene) this.sceneCache.set(key, (scene = buildSnapScene(this.doc, level, { exclude: o.exclude, inset: o.inset })));
    return snapPoint(raw, scene, { grid: this.options.grid, angle: o.angle ?? this.options.angleSnap, radius: i.radius, origin: o.origin, off: i.shift });
  }

  /* ---- evaluasi & transaksi ---- */
  evaluate(plan: Plan): Evaluation {
    const before = cloneDoc(this.doc), draft = new HouseStore(cloneDoc(this.doc));
    if (plan.lot) draft.doc.lot = plan.lot;
    let changes: Change[] = [], error = plan.error ?? null;
    try { changes = draft.transact(plan.label, (tx) => plan.run(tx)); } catch (e) { error ??= e instanceof Error ? e.message : String(e); }
    let sum = 0;
    for (const c of changes) {
      if (c.after) sum += entityCost(c.kind, c.after, draft.doc, this.lib);
      if (c.before) sum -= entityCost(c.kind, c.before, before, this.lib);
    }
    if (plan.lot) sum += plan.lot.price - before.lot.price;
    const cost = Math.round(sum > 0 ? sum : sum * REFUND);
    let warning: string | null = null;
    for (const s of this.check(changes, draft.doc)) { if (s.severity === 'error') error ??= s.message; else warning ??= s.message; }
    if (!error && cost > 0 && !this.deps.canSpend(cost)) error = `Uang tidak cukup, perlu ${rp(cost)}.`;
    return { changes, doc: draft.doc, cost, error, warning, valid: !error && (changes.length > 0 || !!plan.lot) };
  }

  private check(changes: Change[], doc: HouseDoc): { severity: Issue['severity']; message: string }[] {
    const out: { severity: Issue['severity']; message: string }[] = [];
    const bad = (message: string) => out.push({ severity: 'error', message });
    const { width: W, depth: D } = doc.lot;
    const outside = (pts: Vec2[], tol = 0.002) => pts.some(([x, z]) => x < -tol || z < -tol || x > W + tol || z > D + tol);
    const OUT = 'Keluar dari batas kavling.';
    const touched = new Map<string, Change>();
    for (const c of changes) {
      if (!c.after) continue;
      const a = c.after as unknown as Record<string, unknown>, b = c.before as unknown as Record<string, unknown> | null;
      if (b && !GEO[c.kind]?.some((k) => a[k] !== b[k])) continue;
      touched.set(`${c.kind}:${c.id}`, c);
    }
    // bukaan dan benda pada dinding yang berubah ikut diperiksa
    for (const c of changes) if (c.kind === 'walls' && c.after && touched.has(`walls:${c.id}`)) {
      for (const o of Object.values(doc.openings)) if (o.wall === c.id) touched.set(`openings:${o.id}`, { kind: 'openings', id: o.id, before: o, after: o });
    }
    for (const c of touched.values()) {
      switch (c.kind) {
        case 'walls': {
          const w = c.after as Wall;
          if (wallLength(w) < 0.05) bad('Dinding terlalu pendek.'); else if (outside(wallPath(w))) bad(OUT);
          break;
        }
        case 'openings': out.push(...canPlaceOpening(doc, c.after as EntityMap['openings'], [c.id])); break;
        case 'items': {
          const e = c.after as Item, meta = this.lib.asset(e.asset);
          if (!meta) { bad('Benda ini tidak ada di katalog.'); break; }
          if (meta.placement === 'wall' && !e.wall) bad('Benda ini harus menempel di dinding.');
          else if (meta.placement === 'surface' && !e.parent) bad('Letakkan di atas meja, rak, atau permukaan lain.');
          else {
            if (outside([[e.pos[0], e.pos[2]]])) bad(OUT);
            out.push(...canPlaceItem(doc, this.lib, e, [e.id]));
          }
          break;
        }
        case 'slabs': case 'roofs': {
          const p = (c.after as EntityMap['slabs']).polygon;
          if (outside(p, c.kind === 'roofs' ? 0.1 : 0.002)) bad(OUT);
          else if (!isSimple(p)) bad('Garis tepinya saling berpotongan.');
          else if (area(p) < 0.01) bad('Bidangnya terlalu kecil.');
          break;
        }
        case 'stairs': {
          const s = c.after as EntityMap['stairs'], from = doc.levels[s.level], to = doc.levels[s.to];
          if (!from || !to) { bad('Tangga tidak punya lantai tujuan.'); break; }
          const l = stairLayout(s, from, to);
          if (outside(l.footprint)) bad(OUT);
          else if (Object.values(doc.walls).some((w) => w.level === s.level && w.base < 2 && l.treads.some((t) => wallCrosses(w, t.poly)))) bad('Tangga menabrak dinding.');
          break;
        }
        case 'railings': if (outside((c.after as EntityMap['railings']).path)) bad(OUT); break;
        case 'columns': if (outside([(c.after as EntityMap['columns']).pos])) bad(OUT); break;
        case 'beams': { const b = c.after as EntityMap['beams']; if (outside([b.a, b.b])) bad(OUT); else if (dist(b.a, b.b) < 0.05) bad('Balok terlalu pendek.'); break; }
        default:
      }
    }
    return out;
  }

  /** Jalankan rencana bila sah. Mengembalikan false (dan alasan di status) bila tidak. */
  commit(plan: Plan | null): boolean {
    if (!plan) return false;
    const ev = this.evaluate(plan);
    if (!ev.valid) { if (ev.error) this.notice = ev.error; this.refresh(); return false; }
    this.pending = { amount: ev.cost, label: plan.label };
    if (plan.lot) this.store.setLot(plan.lot);
    else this.store.transact(plan.label, (tx) => {
      for (const c of ev.changes) if (c.after) tx.put(c.kind as 'walls', c.after as Wall); else tx.remove(c.kind, c.id);
    });
    this.pending = null;
    this.typed = ''; this.notice = '';
    this.lastChanges = ev.changes;
    return true;
  }
  /**
   * Suntingan dari luar alat (panel Properti): biaya, pemeriksaan dan pencatatan undo sama dengan alat.
   * `fn` dijalankan sekali pada salinan dokumen. false = ditolak, alasannya di status. Tanpa perubahan = true.
   */
  transact(label: string, fn: (tx: Tx) => void): boolean {
    this.notice = '';
    const ok = this.commit({ label, run: fn }) || !this.notice;
    this.refresh();
    return ok;
  }
  /** Entitas baru dari transaksi terakhir (bukaan diwakili dindingnya) */
  created(): Ref[] {
    return this.lastChanges.filter((c) => !c.before && c.after && c.kind !== 'levels' && c.kind !== 'openings').map(({ kind, id }) => ({ kind, id }));
  }

  private onStore(reason: 'edit' | 'undo' | 'redo' | 'load'): void {
    if (reason === 'edit') {
      const p = this.pending;
      this.pending = null;
      this.paid.push(p?.amount ?? 0);
      this.unpaid = [];
      if (p?.amount) this.deps.onSpend(p.amount, p.label);
      return;
    }
    if (reason === 'load') {
      this.paid = []; this.unpaid = [];
      this.level = this.groundLevel();
      this.selection = [];
      this.tool?.cancel();
      this.onSelection(); this.onTool(); this.refresh();
      return;
    }
    const undo = reason === 'undo';
    const amount = (undo ? this.paid : this.unpaid).pop() ?? 0;
    (undo ? this.unpaid : this.paid).push(amount);
    const label = (undo ? this.store.redoLabel : this.store.undoLabel) ?? '';
    if (amount) this.deps.onSpend(undo ? -amount : amount, `${undo ? 'Urungkan' : 'Ulangi'}: ${label}`);
    if (!this.doc.levels[this.level]) { this.level = this.groundLevel(); this.onTool(); }
    const kept = this.selection.filter((r) => this.store.get(r.kind, r.id));
    this.tool?.cancel();
    if (kept.length !== this.selection.length) { this.selection = kept; this.onSelection(); }
    this.refresh();
  }

  undo(): boolean {
    const back = -(this.paid.at(-1) ?? 0);
    if (!this.store.canUndo) return this.say('Tidak ada yang bisa diurungkan.');
    if (back > 0 && !this.deps.canSpend(back)) return this.say(`Uang tidak cukup untuk mengurungkan, perlu ${rp(back)}.`);
    return this.store.undo() !== null;
  }
  redo(): boolean {
    const pay = this.unpaid.at(-1) ?? 0;
    if (!this.store.canRedo) return this.say('Tidak ada yang bisa diulangi.');
    if (pay > 0 && !this.deps.canSpend(pay)) return this.say(`Uang tidak cukup untuk mengulangi, perlu ${rp(pay)}.`);
    return this.store.redo() !== null;
  }
  say(text: string): false { this.notice = text; this.refresh(); return false; }

  /* ---- masukan ---- */
  move(i: ToolInput): void { this.last = i; this.notice = ''; this.tool.move(i); this.refresh(); }
  down(i: ToolInput): void { this.last = i; this.notice = ''; this.tool.move(i); this.tool.down?.(i); this.refresh(); }
  up(i: ToolInput, dragged: boolean): void { this.last = i; this.tool.move(i); this.tool.up?.(i, dragged); this.refresh(); }
  type(ch: string): void {
    this.typed = ch === 'Backspace' ? this.typed.slice(0, -1) : (this.typed + ch).slice(0, 14);
    this.again();
  }
  enter(): void { this.tool.enter?.(); this.typed = ''; this.refresh(); }
  /** Batal bertahap: angka yang diketik, gerakan berjalan, pilihan, lalu kembali ke alat pilih. */
  cancel(): void {
    this.notice = '';
    if (this.typed) { this.typed = ''; this.again(); return; }
    if (!this.tool.cancel()) {
      if (this.toolId !== 'select') this.setTool('select');
      else if (this.selection.length) this.select([]);
    }
    this.refresh();
  }
  /** Hitung ulang pratinjau dengan posisi pointer terakhir */
  again(): void { if (this.last) this.tool.move(this.last); this.refresh(); }

  setTool(id: ToolId, opts?: Partial<ToolOptions>): void {
    this.tool?.cancel();
    if (opts) this.options = { ...this.options, ...opts };
    this.typed = ''; this.notice = ''; this.itemMats = undefined;
    this.toolId = id;
    this.tool = this.factory(id);
    if (id !== 'select' && this.selection.length) this.select([]);
    this.onTool();
    this.again();
  }
  setOptions(o: Partial<ToolOptions>): void { if ('asset' in o) this.itemMats = undefined; this.options = { ...this.options, ...o }; this.onTool(); this.again(); }
  setLevel(id: Id): void {
    if (!this.doc.levels[id] || id === this.level) return;
    const old = this.doc.levels[this.level];
    if (old && this.options.wallHeight === old.height) this.options = { ...this.options, wallHeight: this.doc.levels[id].height };
    this.tool?.cancel();
    this.level = id;
    this.onTool();
    this.again();
  }
  select(refs: Ref[]): void {
    this.selection = refs.filter((r) => this.store.get(r.kind, r.id));
    this.onSelection();
    this.refresh();
  }

  refresh(): void {
    if (!this.tool) return;
    const plan = this.tool.plan();
    if (!plan) this.evaluation = null;
    else if (plan !== this.evalKey.plan || this.evalKey.revision !== this.store.revision) this.evaluation = this.evaluate(plan);
    this.evalKey = { plan, revision: this.store.revision };
    const v = this.tool.visual(), ev = this.evaluation;
    const reason = this.notice || ev?.error;
    this.onStatus({
      hint: reason || (ev?.warning ? `${ev.warning} ${this.tool.hint()}` : this.tool.hint()),
      measure: [this.typed && `Ketik: ${this.typed.replace('.', ',')}`, v.measure].filter(Boolean).join('  '),
      valid: !reason, cost: ev?.cost ?? 0,
    });
    this.onPreview();
  }
}

/** Dinding memotong bagian dalam poligon (menyentuh tepinya boleh) */
export function wallCrosses(w: Wall, poly: Vec2[]): boolean {
  const p = wallPath(w), half = w.thickness / 2;
  for (let i = 1; i < p.length; i++) {
    const n = Math.max(1, Math.ceil(dist(p[i - 1], p[i]) / 0.08));
    for (let k = 0; k <= n; k++) {
      const q: Vec2 = [p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n];
      if (pointInPolygon(q, poly)) return true;
    }
  }
  return poly.some((v) => { const c = closestOnWall(w, v); return c.dist < half - 0.02 && c.s > 0.01 && c.s < wallLength(w) - 0.01; });
}

/** Permukaan tertinggi yang bisa diinjak di titik ini, relatif elevasi lantai. Di luar rumah = tanah. */
export function surfaceHeight(doc: HouseDoc, level: Id, p: Vec2): number {
  const lv = doc.levels[level], ground = lv.index === 0 ? -lv.elevation : 0;
  let best = -Infinity;
  for (const s of Object.values(doc.slabs)) {
    if (s.level !== level || s.kind === 'ceiling' || s.kind === 'pool' || s.kind === 'water') continue;
    if (pointInPolygon(p, s.polygon) && !s.holes.some((h) => pointInPolygon(p, h))) best = Math.max(best, s.offset);
  }
  return mm(best === -Infinity ? ground : Math.max(best, ground));
}

export const boundsOf = (pts: Vec2[]): { min: Vec2; max: Vec2 } => ({
  min: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))], max: [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))],
});

/** Titik-titik denah sebuah entitas; dipakai untuk kotak pilih, pusat putar dan batas lahan. */
export function planPoints(doc: HouseDoc, lib: Lib, r: Ref): Vec2[] {
  switch (r.kind) {
    case 'walls': return doc.walls[r.id] ? wallPath(doc.walls[r.id]) : [];
    case 'openings': { const o = doc.openings[r.id], w = o && doc.walls[o.wall]; return w ? wallPath(w) : []; }
    case 'slabs': return doc.slabs[r.id]?.polygon ?? [];
    case 'roofs': return doc.roofs[r.id]?.polygon ?? [];
    case 'stairs': { const s = doc.stairs[r.id], a = s && doc.levels[s.level], b = s && doc.levels[s.to]; return a && b ? stairLayout(s, a, b).footprint : []; }
    case 'railings': return doc.railings[r.id]?.path ?? [];
    case 'columns': return doc.columns[r.id] ? [doc.columns[r.id].pos] : [];
    case 'beams': return doc.beams[r.id] ? [doc.beams[r.id].a, doc.beams[r.id].b] : [];
    case 'items': { const i = doc.items[r.id], m = i && lib.asset(i.asset); return i ? (m ? itemFootprint(i, m) : [[i.pos[0], i.pos[2]]]) : []; }
    case 'utilities': return doc.utilities[r.id]?.path.map((p) => [p[0], p[2]]) ?? [];
    default: return [];
  }
}
