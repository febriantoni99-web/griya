import { describe, expect, it } from 'vitest';
import type { HouseDoc, Item, Level, Slab, Vec2, Wall } from '../src/contracts';
import { emptyDoc } from '../src/building/store';
import { area, pointInPolygon, rectPoly } from '../src/building/geometry';
import { detectRooms } from '../src/building/rooms';
import { lib } from './fixtures';

const doc = (w = 10, d = 14): HouseDoc => emptyDoc({ id: 't', name: 't', width: w, depth: d, price: 0 });
let n = 0;
function wall(d: HouseDoc, a: Vec2, b: Vec2, p: Partial<Wall> = {}): Wall {
  const w: Wall = { id: `w${n++}`, level: 'L0', a, b, bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'cat_putih', matB: 'cat_putih', ...p };
  return (d.walls[w.id] = w);
}
const box = (d: HouseDoc, x0: number, z0: number, x1: number, z1: number, p: Partial<Wall> = {}) => {
  const c = rectPoly(x0, z0, x1, z1);
  return c.map((q, i) => wall(d, q, c[(i + 1) % 4], p));
};
const item = (d: HouseDoc, asset: string, x: number, z: number, p: Partial<Item> = {}) => {
  const i: Item = { id: `i${n++}`, asset, level: 'L0', pos: [x, 0, z], rot: 0, ...p };
  return (d.items[i.id] = i);
};
const slab = (d: HouseDoc, level: string, polygon: Vec2[], holes: Vec2[][] = []) => {
  const s: Slab = { id: `s${n++}`, level, kind: 'floor', polygon, holes, offset: 0, thickness: 0.15, mat: 'ubin_putih_60', matSide: 'beton_halus' };
  return (d.slabs[s.id] = s);
};
const level = (d: HouseDoc, id: string, index: number, elevation: number): Level => (d.levels[id] = { id, index, name: id, elevation, height: 3 });

describe('detectRooms', () => {
  it('satu kotak: luas bersih dikurangi tebal dinding', () => {
    const d = doc(); box(d, 0, 0, 4, 3);
    const r = detectRooms(d, lib);
    expect(r).toHaveLength(1);
    expect(r[0].area).toBeCloseTo(3.85 * 2.85, 6);
    expect(r[0].polygon).toHaveLength(4);
    expect(r[0].walls).toHaveLength(4);
  });

  it('kotak belum tertutup dan pagar tidak menjadi ruang', () => {
    const d = doc(); const [w] = box(d, 1, 1, 5, 4);
    d.walls[w.id] = { ...w, b: [4.2, 1] };
    box(d, 0, 0, 10, 14, { kind: 'fence', height: 1.8 });
    expect(detectRooms(d, lib)).toHaveLength(0);
  });

  it('lahan 3,3 x 14,24 dengan tiga ruang berderet', () => {
    const d = doc(3.3, 14.24);
    box(d, 0.075, 0.075, 3.225, 12);
    // partisi berhenti tepat di muka dalam dinding, bukan di garis tengah
    wall(d, [0.15, 4], [3.15, 4], { thickness: 0.1, kind: 'partition' });
    wall(d, [0.075, 8], [3.225, 8], { thickness: 0.1, kind: 'partition' });
    item(d, 'ranjang_queen_jati', 1.6, 1.5); item(d, 'kabinet_kompor_80', 1.6, 6); item(d, 'sofa_minimalis_2', 1.6, 10);
    const r = detectRooms(d, lib);
    expect(r.map((k) => k.name)).toEqual(['Ruang keluarga', 'Dapur', 'Kamar tidur 1']);
    expect(r[0].area).toBeCloseTo(3 * (12 - 0.075 - 8.05), 4);
    expect(r[1].area).toBeCloseTo(3 * 3.9, 4);
    expect(r[2].area).toBeCloseTo(3 * (3.95 - 0.15), 4);
  });

  it('dinding T di tengah, dinding bersilangan, dan sambungan yang meleset setengah tebal', () => {
    const d = doc(); box(d, 0, 0, 6, 6);
    wall(d, [-0.05, 3], [6.05, 3]); wall(d, [3, 0.07], [3, 5.93]);
    const r = detectRooms(d, lib);
    expect(r).toHaveLength(4);
    for (const k of r) expect(k.area).toBeCloseTo(2.85 * 2.85, 4);

    const e = doc();                                             // sudut yang saling kurang 7 cm
    wall(e, [0.07, 0], [4, 0]); wall(e, [4, 0.07], [4, 3]); wall(e, [4, 3], [0, 3]); wall(e, [0, 3], [0, 0.07]);
    expect(detectRooms(e, lib)[0].area).toBeCloseTo(3.85 * 2.85, 4);
  });

  it('dinding diagonal membagi luas dengan benar', () => {
    const d = doc(); box(d, 0, 0, 4, 4); wall(d, [0, 0], [4, 4]);
    const r = detectRooms(d, lib);
    expect(r).toHaveLength(2);
    // segitiga siku kaki 4, digeser ke dalam h: kaki baru = 4 - 2h - h * sqrt(2)
    const leg = 4 - 0.15 - 0.075 * Math.SQRT2;
    for (const k of r) expect(k.area).toBeCloseTo((leg * leg) / 2, 4);
  });

  it('dinding lengkung menambah luas tembereng', () => {
    const d = doc(), [w] = box(d, 2, 4, 6, 7);
    d.walls[w.id] = { ...w, bulge: 1 };                          // setengah lingkaran keluar (kiri a->b = -Z)
    const r = detectRooms(d, lib);
    expect(r).toHaveLength(1);
    const R = 2 - 0.075, exact = (Math.PI * R * R) / 2 + 3.85 * 2.925;
    expect(Math.abs(r[0].area - exact)).toBeLessThan(0.08);
  });

  it('pulau: ruang di dalam ruang mengurangi luas ruang luar', () => {
    const d = doc(); box(d, 0, 0, 8, 8); box(d, 3, 3, 5, 5);
    const r = detectRooms(d, lib).sort((a, b) => b.area - a.area);
    expect(r).toHaveLength(2);
    expect(r[0].area).toBeCloseTo(7.85 ** 2 - 2.15 ** 2, 4);
    expect(area(r[0].polygon)).toBeCloseTo(r[0].area, 6);
    expect(pointInPolygon([4, 4], r[0].polygon)).toBe(false);
    expect(pointInPolygon(r[0].centroid, r[0].polygon)).toBe(true);
    // disambung satu dinding ke tepi luar: hasil ruang tetap dua
    wall(d, [5, 4], [8, 4]);
    expect(detectRooms(d, lib)).toHaveLength(2);
  });

  it('dinding buntu dan dinding ganda tidak menghasilkan ruang palsu', () => {
    const d = doc(); box(d, 0, 0, 5, 5);
    const stub = wall(d, [2, 0], [2, 3]);
    wall(d, [1, 0], [4, 0]);                                     // menumpuk dinding yang ada
    const r = detectRooms(d, lib);
    expect(r).toHaveLength(1);
    expect(r[0].area).toBeCloseTo(4.85 ** 2, 4);
    expect(r[0].walls).toContain(stub.id);
  });

  it('lantai atas: void tangga dikurangkan, juga bila menempel dinding', () => {
    for (const x0 of [0.075, 0, 1]) {
      const d = doc(); level(d, 'L1', 1, 3.45); box(d, 0, 0, 5, 5, { level: 'L1' });
      slab(d, 'L1', rectPoly(0, 0, 5, 5), [rectPoly(x0, 1, 2, 3)]);
      const r = detectRooms(d, lib);
      expect(r).toHaveLength(1);
      expect(r[0].area).toBeCloseTo(4.85 ** 2 - (2 - Math.max(x0, 0.075)) * 2, 3);
    }
  });

  it('mezzanine dibatasi dinding tinggi lantai bawah dan tepi pelatnya', () => {
    const d = doc(); level(d, 'M', 1, 2.7);
    box(d, 0, 0, 5, 8, { height: 5.4 });
    slab(d, 'L0', rectPoly(0, 0, 5, 8));
    slab(d, 'M', rectPoly(0, 0, 5, 2)); slab(d, 'M', rectPoly(0, 2, 5, 3));   // dua pelat bersebelahan = satu ruang
    item(d, 'meja_kerja', 2, 1, { level: 'M' }); item(d, 'sofa_minimalis_2', 2, 6);
    const r = detectRooms(d, lib);
    expect(r.map((k) => [k.level, k.name])).toEqual([['L0', 'Ruang keluarga'], ['M', 'Ruang kerja']]);
    expect(r[1].area).toBeCloseTo(4.85 * 2.925, 3);
  });

  it('item dinding masuk ke ruang yang dihadapinya', () => {
    const d = doc(); box(d, 0, 0, 6, 4); const w = wall(d, [3, 0], [3, 4]);
    const s = item(d, 'shower_set', 3.075, 2, { rot: Math.PI / 2, wall: w.id, pos: [3.075, 0.9, 2] });
    const r = detectRooms(d, lib).find((k) => k.items.includes(s.id))!;
    expect(r.use).toBe('mandi');
    expect(r.centroid[0]).toBeGreaterThan(3);
  });

  it('id ruang tetap sama saat isi ruang berubah', () => {
    const d = doc(); box(d, 0, 0, 4, 4);
    const id = detectRooms(d, lib)[0].id;
    item(d, 'ranjang_queen_jati', 2, 2);
    expect(detectRooms(d, lib)[0].id).toBe(id);
  });
});
