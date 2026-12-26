/** Penyusun ringkas untuk rumah contoh: koordinat dunia masuk, HouseDoc ber-id tetap keluar. */
import type { HouseDoc, Id, Item, Kind, Lot, Railing, Roof, Slab, Stair, UtilityRun, Vec2, Vec3, Wall } from '../../contracts';
import { closestOnWall, dot, openingTransform, rectPoly, rotY, wallMount } from '../geometry';
import { emptyDoc } from '../store';

/** Ukuran bukaan standar [lebar, tinggi, ambang] sesuai KONTRAK bagian 3. */
const OPENINGS: Record<string, [number, number, number]> = {
  pintu_utama_ganda: [1.4, 2.2, 0], pintu_panel_jati: [0.9, 2.1, 0], pintu_kamar_mandi: [0.75, 2.05, 0], pintu_geser_kaca: [1.8, 2.2, 0],
  pintu_garasi_lipat: [2.6, 2.3, 0], jendela_jungkit_2: [1.2, 1.2, 0.9], jendela_kaca_mati: [0.8, 1.6, 0.5], jendela_bouven: [0.6, 0.4, 1.95],
  jendela_geser_alu: [1.6, 1.1, 0.9],
};
export type Rect = [x0: number, z0: number, x1: number, z1: number];
const isRect = (p: Rect | Vec2[]): p is Rect => typeof p[0] === 'number';
const rad = (deg: number): number => (deg * Math.PI) / 180;
export const NORTH: Vec2 = [0, -1], SOUTH: Vec2 = [0, 1], EAST: Vec2 = [1, 0], WEST: Vec2 = [-1, 0];
const WASTE: UtilityRun['kind'] = 'drainase';

interface ItemOpts {
  /** L listrik, A air bersih, D air kotor, S limbah kloset */
  use?: string;
  on?: boolean; mats?: Item['mats']; y?: number;
}

export class Kit {
  readonly doc: HouseDoc;
  private count: Partial<Record<Kind, number>> = {};
  private at: Id = 'L0';
  private wants: { id: Id; use: string }[] = [];
  /** tinggi dinding bawaan; null = setinggi plafon lantai aktif */
  tall: number | null = null;
  /** garis tengah dinding luar; tepi pelat yang jatuh di garis ini diperpanjang sampai muka luar dinding */
  private skin: { x: number[]; z: number[] } = { x: [], z: [] };

  constructor(name: string, lot: Lot, ground = { elevation: 0.3, height: 3 }) {
    this.doc = emptyDoc(lot, name);
    this.doc.levels.L0 = { ...this.doc.levels.L0, ...ground };
  }
  private id(kind: Kind): Id { const n = (this.count[kind] = (this.count[kind] ?? 0) + 1); return `${kind.slice(0, 3)}${n}`; }
  private get level() { return this.doc.levels[this.at]; }

  on(level: Id): this { this.at = level; return this; }
  addLevel(id: Id, index: number, name: string, elevation: number, height: number): this {
    this.doc.levels[id] = { id, index, name, elevation, height };
    this.skin = { x: [], z: [] };
    return this.on(id);
  }

  /* ---- dinding ---- */
  wall(a: Vec2, b: Vec2, matA: Id, matB = matA, p: Partial<Wall> = {}): Id {
    const id = this.id('walls'), kind = p.kind ?? 'partition';
    this.doc.walls[id] = { id, level: this.at, a, b, bulge: 0, thickness: kind === 'wall' ? 0.15 : 0.1, height: this.tall ?? this.level.height, base: 0, kind, matA, matB, ...p };
    return id;
  }
  /** Dinding luar tertutup. Titik searah jarum jam dari atas; tiap titik membawa material sisi dalam ruas berikutnya. */
  shell(outside: Id | Id[], pts: [x: number, z: number, inside: Id][], p: Partial<Wall> = {}): this {
    pts.forEach(([x, z, inside], i) => {
      const n = pts[(i + 1) % pts.length];
      this.wall([x, z], [n[0], n[1]], typeof outside === 'string' ? outside : outside[i % outside.length], inside, { kind: 'wall', ...p });
      this.skin.x.push(x); this.skin.z.push(z);
    });
    return this;
  }
  /** Pagar di y = 0 (tanah). */
  fence(pts: Vec2[], height: number, mat: Id): this {
    for (let i = 1; i < pts.length; i++) this.wall(pts[i - 1], pts[i], mat, mat, { kind: 'fence', height, base: -this.level.elevation });
    return this;
  }
  private wallAt(x: number, z: number): { wall: Wall; s: number; side: 'A' | 'B' } {
    let best: { wall: Wall; s: number; side: 'A' | 'B' } | undefined, d = Infinity;
    for (const wall of Object.values(this.doc.walls)) {
      const y0 = this.doc.levels[wall.level].elevation + wall.base, y = this.level.elevation;
      const passes = y0 < y + 0.1 && y0 + wall.height > y + 1.5;             // dinding tinggi dari lantai bawah
      if (wall.kind === 'fence' || (wall.level !== this.at && !passes)) continue;
      const c = closestOnWall(wall, [x, z]);
      if (c.dist < d) { d = c.dist; best = { wall, s: c.s, side: c.side }; }
    }
    if (!best || d > 0.4) throw new Error(`Tidak ada dinding dekat (${x}, ${z}) di ${this.at}`);
    return best;
  }
  /**
   * Pintu/jendela di titik (x, z). `into` = arah ruang dalam (daun pintu berayun ke sana, muka depan menghadap sebaliknya).
   * `hinge` = arah sisi engsel; tanpa itu engsel di kiri lokal.
   */
  open(asset: Id | null, x: number, z: number, into: Vec2 = NORTH, o: { hinge?: Vec2; w?: number; h?: number; sill?: number } = {}): this {
    const { wall, s } = this.wallAt(x, z), std = asset ? OPENINGS[asset] : [0.9, 2.2, 0];
    const at = Math.round(s * 1000) / 1000;
    const flip = dot(rotY([0, 1], openingTransform(wall, { at, flip: false }).rot), into) > 0;
    const hingeDir = rotY([-1, 0], openingTransform(wall, { at, flip }).rot);
    const id = this.id('openings');
    this.doc.openings[id] = { id, wall: wall.id, asset, at, width: o.w ?? std[0], height: o.h ?? std[1], sill: o.sill ?? std[2], flip, mirror: !!o.hinge && dot(hingeDir, o.hinge) < -0.1 };
    return this;
  }

  /* ---- pelat, atap, struktur ---- */
  private outer(r: Rect): Rect {
    const near = (all: number[], v: number) => all.some((k) => Math.abs(k - v) < 1e-6), t = 0.075, { x, z } = this.skin;
    return [near(x, r[0]) && r[0] === Math.min(...x) ? r[0] - t : r[0], near(z, r[1]) && r[1] === Math.min(...z) ? r[1] - t : r[1],
      near(x, r[2]) && r[2] === Math.max(...x) ? r[2] + t : r[2], near(z, r[3]) && r[3] === Math.max(...z) ? r[3] + t : r[3]];
  }
  slab(kind: Slab['kind'], shape: Rect | Vec2[], mat: Id, offset = 0, thickness = 0.15, holes: Rect[] = [], matSide: Id = 'beton_halus'): this {
    const id = this.id('slabs'), poly = isRect(shape) ? rectPoly(...shape) : shape;
    this.doc.slabs[id] = { id, level: this.at, kind, polygon: poly, holes: holes.map((h) => rectPoly(...h)), offset, thickness, mat, matSide };
    return this;
  }
  /** Pelat lantai jadi, melebar sampai muka luar dinding. */
  floor(mat: Id, r: Rect, holes: Rect[] = [], offset = 0): this { return this.slab('floor', this.outer(r), mat, offset, 0.15, holes); }
  foundation(r: Rect, holes: Rect[] = [], thickness = 0.35): this { return this.slab('foundation', this.outer(r), 'beton_halus', -0.15, thickness, holes); }
  ceiling(r: Rect, mat: Id = 'plafon_gypsum', holes: Rect[] = []): this { return this.slab('ceiling', r, mat, this.level.height, 0.02, holes, mat); }
  /** Permukaan luar ruangan; y = tinggi dari tanah. */
  ground(kind: Slab['kind'], shape: Rect | Vec2[], mat: Id, y: number, thickness = 0.06): this { return this.slab(kind, shape, mat, y - this.level.elevation, thickness, [], mat); }
  roof(type: Roof['type'], r: Rect, mat: Id, p: Partial<Roof> = {}): this {
    const id = this.id('roofs');
    this.doc.roofs[id] = { id, level: this.at, type, polygon: rectPoly(...r), offset: this.level.height, pitch: 30, overhang: 0.3, ridge: 0, mat, matUnder: 'cat_putih', thickness: 0.12, ...p };
    return this;
  }
  column(x: number, z: number, height: number, mat: Id = 'cat_putih', size = 0.15, round = false): this {
    const id = this.id('columns');
    this.doc.columns[id] = { id, level: this.at, pos: [x, z], size: [size, size], round, height, mat };
    return this;
  }
  beam(a: Vec2, b: Vec2, top: number, mat: Id, width = 0.12, depth = 0.2): this {
    const id = this.id('beams');
    this.doc.beams[id] = { id, level: this.at, a, b, width, depth, top, mat };
    return this;
  }
  railing(path: Vec2[], style: Railing['style'] = 'besi', mat: Id = 'baja_hitam'): this {
    const id = this.id('railings');
    this.doc.railings[id] = { id, level: this.at, path, height: 1, style, mat };
    return this;
  }
  stair(to: Id, type: Stair['type'], x: number, z: number, deg: number, p: Partial<Stair> = {}): this {
    const id = this.id('stairs');
    this.doc.stairs[id] = { id, level: this.at, to, type, pos: [x, z], rot: rad(deg), width: 0.9, run: 0.27, turn: 1, open: false, mat: 'parket_jati', matSide: 'cat_putih', railing: true, ...p };
    return this;
  }

  /* ---- perabot ---- */
  private put(asset: Id, pos: Vec3, rot: number, o: ItemOpts, link: Partial<Item> = {}): Id {
    const id = this.id('items'), item: Item = { id, asset, level: this.at, pos, rot, ...link };
    if (o.on !== undefined) item.on = o.on;
    if (o.mats) item.mats = o.mats;
    this.doc.items[id] = item;
    if (o.use) this.wants.push({ id, use: o.use });
    return id;
  }
  /** Benda di lantai. deg 0 menghadap jalan (+z), 90 ke +x, 180 ke -z, -90 ke -x. */
  item(asset: Id, x: number, z: number, deg = 0, o: ItemOpts = {}): Id { return this.put(asset, [x, o.y ?? 0, z], rad(deg), o); }
  /** Benda halaman, berdiri di y = tinggi tanah. */
  yard(asset: Id, x: number, z: number, deg = 0, o: ItemOpts = {}): Id { return this.put(asset, [x, (o.y ?? 0.02) - this.level.elevation, z], rad(deg), o); }
  /** Benda dinding: dipasang di muka dinding terdekat yang menghadap titik (x, z). */
  mount(asset: Id, x: number, z: number, y: number, o: ItemOpts = {}): Id {
    const { wall, s, side } = this.wallAt(x, z), m = wallMount(wall, s, side);
    return this.put(asset, [m.pos[0], y, m.pos[1]], m.rot, o, { wall: wall.id });
  }
  /** Lampu gantung pada plafon. */
  hang(asset: Id, x: number, z: number, o: ItemOpts = {}): Id { return this.put(asset, [x, o.y ?? this.level.height, z], 0, o); }
  /** Benda di atas perabot `parent`; (dx, dz) dan putaran relatif terhadap induk. */
  top(asset: Id, parent: Id, y: number, dx = 0, dz = 0, deg = 0, o: ItemOpts = {}): Id {
    const p = this.doc.items[parent], [x, z] = rotY([dx, dz], p.rot);
    return this.put(asset, [p.pos[0] + x, p.pos[1] + y, p.pos[2] + z], p.rot + rad(deg), o, { parent });
  }

  /* ---- utilitas ---- */
  /** Sambungkan semua benda yang meminta utilitas ke sumbernya dengan jalur siku-siku. */
  connect(meter: Id, tank: Id, septic: Id): HouseDoc {
    const { items, levels, utilities } = this.doc;
    const kinds: Record<string, [UtilityRun['kind'], Id, number]> = { L: ['listrik', meter, 0], A: ['air', tank, -0.1], D: [WASTE, septic, -0.2], S: ['sanitasi', septic, -0.25] };
    for (const { id, use } of this.wants) {
      const c = items[id], lv = levels[c.level];
      for (const u of use) {
        const [kind, from, floor] = kinds[u], s = items[from], sy = levels[s.level].elevation + s.pos[1] - lv.elevation;
        const run = kind === 'listrik' ? lv.height - 0.08 : floor, rid = this.id('utilities');
        const raw: Vec3[] = [[s.pos[0], sy + 0.1, s.pos[2]], [s.pos[0], run, s.pos[2]], [c.pos[0], run, s.pos[2]], [c.pos[0], run, c.pos[2]], [c.pos[0], c.pos[1] + 0.1, c.pos[2]]];
        const path = raw.filter((p, i) => !i || Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1], p[2] - raw[i - 1][2]) > 0.01);
        utilities[rid] = { id: rid, level: c.level, kind, path, from, to: id };
      }
    }
    return JSON.parse(JSON.stringify(this.doc)) as HouseDoc;                 // menormalkan -0 agar sama dengan hasil baca berkas
  }
}
