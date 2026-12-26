/** Pembuat rumah kecil untuk tes logika (rooms, validate, cost, utilities). */
import type { HouseDoc, Id, Item, Level, Opening, Slab, Stair, UtilityRun, Vec2, Wall } from '../src/contracts';
import { emptyDoc } from '../src/building/store';
import { rectPoly, stairLayout, wallMount } from '../src/building/geometry';
import { autoRoute } from '../src/building/utilities';
import { lib } from './fixtures';

export class Kit {
  readonly doc: HouseDoc;
  private n = 0;
  constructor(width: number, depth: number, height = 3) {
    this.doc = emptyDoc({ id: 't', name: 't', width, depth, price: 100_000_000 });
    this.doc.levels.L0 = { ...this.doc.levels.L0, height };
  }
  private id(p: string): Id { return `${p}${this.n++}`; }
  level(id: Id, index: number, elevation: number, height = 3): Level { return (this.doc.levels[id] = { id, index, name: `Lantai ${index + 1}`, elevation, height }); }
  wall(a: Vec2, b: Vec2, p: Partial<Wall> = {}): Wall {
    const w: Wall = { id: this.id('w'), level: 'L0', a, b, bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'cat_putih', matB: 'cat_putih', ...p };
    return (this.doc.walls[w.id] = w);
  }
  /** urutan: belakang (z0), kanan, depan (z1), kiri; sisi B dinding depan menghadap jalan */
  box(x0: number, z0: number, x1: number, z1: number, p: Partial<Wall> = {}): Wall[] {
    return [this.wall([x0, z0], [x1, z0], p), this.wall([x1, z0], [x1, z1], p), this.wall([x0, z1], [x1, z1], p), this.wall([x0, z0], [x0, z1], p)];
  }
  open(wall: Wall, asset: string | null, at: number, p: Partial<Opening> = {}): Opening {
    const m = asset ? lib.asset(asset)!.opening! : { width: 0.9, height: 2.1, sill: 0 };
    const o: Opening = { id: this.id('o'), wall: wall.id, asset, at, width: m.width, height: m.height, sill: m.sill, flip: false, mirror: false, ...p };
    return (this.doc.openings[o.id] = o);
  }
  slab(polygon: Vec2[], p: Partial<Slab> = {}): Slab {
    const s: Slab = { id: this.id('s'), level: 'L0', kind: 'floor', polygon, holes: [], offset: 0, thickness: 0.15, mat: 'ubin_putih_60', matSide: 'beton_halus', ...p };
    return (this.doc.slabs[s.id] = s);
  }
  roof(polygon: Vec2[], level = 'L0', offset = 3) {
    const id = this.id('r');
    this.doc.roofs[id] = { id, level, type: 'gable', polygon, offset, pitch: 30, overhang: 0.5, ridge: 0, mat: 'genteng_tanah', matUnder: 'kayu_pinus', thickness: 0.05 };
  }
  item(asset: string, x: number, z: number, rotDeg = 0, p: Partial<Item> = {}): Item {
    const i: Item = { id: this.id('i'), asset, level: 'L0', pos: [x, 0, z], rot: (rotDeg * Math.PI) / 180, ...p };
    return (this.doc.items[i.id] = i);
  }
  yard(asset: string, x: number, z: number): Item { return this.item(asset, x, z, 0, { pos: [x, -this.doc.levels.L0.elevation, z] }); }
  mount(asset: string, w: Wall, s: number, side: 'A' | 'B', y: number): Item {
    const m = wallMount(w, s, side);
    return this.item(asset, 0, 0, 0, { pos: [m.pos[0], y, m.pos[1]], rot: m.rot, wall: w.id, level: w.level });
  }
  stair(p: Partial<Stair> & Pick<Stair, 'pos' | 'type' | 'to'>): Stair {
    const s: Stair = { id: this.id('t'), level: 'L0', rot: 0, width: 0.9, run: 0.25, turn: 1, open: false, mat: 'kayu_jati', matSide: 'cat_putih', railing: true, ...p };
    return (this.doc.stairs[s.id] = s);
  }
  footprint(s: Stair): Vec2[] { return stairLayout(s, this.doc.levels[s.level], this.doc.levels[s.to]).footprint; }
  route(...kinds: UtilityRun['kind'][]): UtilityRun[] {
    return kinds.flatMap((k) => { const r = autoRoute(this.doc, lib, k); for (const u of r) this.doc.utilities[u.id] = u; return r; });
  }
}

/** Rumah deret 3,3 x 14,24: ruang keluarga, dapur + makan, kamar tidur berderet dari depan ke belakang */
export function rowHouse() {
  const k = new Kit(3.3, 14.24), [back, right, front, left] = k.box(0.075, 0.075, 3.225, 12);
  const p1 = k.wall([0.075, 4], [3.225, 4], { thickness: 0.1, kind: 'partition' }), p2 = k.wall([0.075, 8], [3.225, 8], { thickness: 0.1, kind: 'partition' });
  const floor = k.slab(rectPoly(0, 0, 3.3, 12.075), { kind: 'foundation', thickness: 0.3 });
  k.roof(rectPoly(0, 0, 3.3, 12.075));
  const door = k.open(front, 'pintu_panel_jati', 0.95), d1 = k.open(p1, 'pintu_panel_jati', 0.65), d2 = k.open(p2, 'pintu_panel_jati', 0.65);
  k.open(front, 'jendela_jungkit_2', 2.2); k.open(back, 'jendela_jungkit_2', 1.5);
  const bed = k.item('ranjang_queen_jati', 2.28, 1.25);
  const stove = k.item('kabinet_kompor_80', 2.84, 4.6, -90), fridge = k.item('kulkas_2pintu', 2.8, 5.4, -90);
  const table = k.item('meja_makan_4', 2.45, 6.7), chair = k.item('kursi_makan_jati', 1.65, 6.7, -90);
  const sofa = k.item('sofa_minimalis_2', 2.7, 9.6, -90), rack = k.item('rak_tv_oak', 0.36, 9.6, 90);
  const tv = k.item('tv_layar_43', 0.36, 9.6, 90, { pos: [0.36, 0.45, 9.6], parent: rack.id });
  const lamps = [2, 6, 10].map((z) => k.item('lampu_gantung_rotan', 1.65, z, 0, { pos: [1.65, 3, z] }));
  const meter = k.mount('meteran_listrik', front, 3, 'B', 1.5);
  return { k, doc: k.doc, back, right, front, left, p1, p2, floor, door, d1, d2, bed, stove, fridge, table, chair, sofa, rack, tv, lamps, meter };
}
