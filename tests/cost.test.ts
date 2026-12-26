import { describe, expect, it } from 'vitest';
import { KINDS, type EntityMap, type Kind } from '../src/contracts';
import { rectPoly } from '../src/building/geometry';
import { entityCost, houseCost, houseScores } from '../src/building/cost';
import { detectRooms } from '../src/building/rooms';
import { lib } from './fixtures';
import { Kit, rowHouse } from './logic-kit';

const scores = (k: Kit) => houseScores(k.doc, lib, detectRooms(k.doc, lib));

describe('biaya', () => {
  it('total = jumlah biaya entitas = jumlah kategori', () => {
    const { k, doc } = rowHouse(); k.route('listrik');
    const { total, byCategory } = houseCost(doc, lib);
    const each = KINDS.flatMap((kind) => (Object.values(doc[kind]) as EntityMap[Kind][]).map((e) => entityCost(kind, e, doc, lib)));
    expect(each.every((c) => Number.isFinite(c) && c >= 0)).toBe(true);
    expect(each.reduce((a, b) => a + b, 0)).toBe(total);
    expect(Object.values(byCategory).reduce((a, b) => a + b, 0)).toBe(total);
    expect(byCategory['Pintu & jendela']).toBe(3 * 1_500_000 + 2 * 900_000);
    expect(byCategory.Utilitas).toBeGreaterThan(1_500_000);
  });

  it('bahan mahal, dinding lengkung, dan lubang pelat memengaruhi harga', () => {
    const k = new Kit(10, 10), w = k.wall([0, 5], [4, 5]), cost = (p = {}) => entityCost('walls', { ...w, ...p }, k.doc, lib);
    // 12 m2 x (0,15 m x 1,6 jt/m3 + 2 x 35 rb)
    expect(cost()).toBe(12 * (240_000 + 70_000));
    expect(cost({ matA: 'marmer_putih' }) - cost()).toBe(12 * (950_000 - 35_000));
    expect(cost({ bulge: 1 }) / cost()).toBeCloseTo(Math.PI / 2, 1);
    const s = k.slab(rectPoly(0, 0, 4, 4)), full = entityCost('slabs', s, k.doc, lib);
    expect(entityCost('slabs', { ...s, holes: [rectPoly(1, 1, 3, 3)] }, k.doc, lib)).toBeCloseTo(full * 0.75, -3);
  });

  it('referensi yang hilang tidak membuat error', () => {
    const k = new Kit(10, 10), s = k.stair({ type: 'U', pos: [5, 5], to: 'tidak-ada' });
    expect(entityCost('stairs', s, k.doc, lib)).toBe(0);
    k.item('tidak-ada', 1, 1);
    expect(houseCost(k.doc, lib).total).toBe(0);
  });
});

describe('skor', () => {
  it('rincian menjumlah ke skor dan berada dalam 0..100', () => {
    const { k } = rowHouse(), s = scores(k);
    for (const key of ['comfort', 'beauty', 'function'] as const) {
      expect(s.why[key].reduce((a, p) => a + p.max, 0)).toBe(100);
      expect(Math.round(s.why[key].reduce((a, p) => a + p.points, 0))).toBe(s[key]);
      expect(s[key]).toBeGreaterThanOrEqual(0); expect(s[key]).toBeLessThanOrEqual(100);
    }
    expect(s.why.function.find((p) => p.label === 'Kamar mandi')!.points).toBe(0);
    expect(s.why.function.find((p) => p.label === 'Dapur')!.points).toBe(20);
  });

  it('melengkapi rumah menaikkan fungsi dan nilai', () => {
    const { k } = rowHouse(), before = scores(k);
    k.route('listrik');
    const after = scores(k);
    expect(after.function).toBeGreaterThan(before.function);
    expect(after.value).toBeGreaterThan(before.value);
    expect(before.value).toBeGreaterThan(k.doc.lot.price);
  });

  it('kavling kosong: nilainya harga tanah, skor nol', () => {
    const k = new Kit(6, 10), s = scores(k);
    expect([s.value, s.comfort, s.beauty, s.function]).toEqual([100_000_000, 0, 0, 0]);
  });
});
