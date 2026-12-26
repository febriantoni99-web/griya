import { describe, expect, it } from 'vitest';
import { closestOnWall, rectPoly } from '../src/building/geometry';
import { autoRoute, simulateUtilities } from '../src/building/utilities';
import { lib } from './fixtures';
import { Kit, rowHouse } from './logic-kit';

const sim = (k: Kit) => simulateUtilities(k.doc, lib);

/** Dua lantai, kamar mandi di atas, tandon dan septic tank di halaman */
function wetHouse() {
  const k = new Kit(8, 12);
  k.level('L1', 1, 3.45);
  k.box(1, 1, 7, 8); const up = k.box(1, 1, 7, 8, { level: 'L1' });
  k.slab(rectPoly(1, 1, 7, 8)); k.slab(rectPoly(1, 1, 7, 8), { level: 'L1' });
  const wc = k.item('kloset_duduk', 2, 1.5, 0, { level: 'L1' }), shower = k.mount('shower_set', up[1], 2, 'B', 0.9);
  return { k, wc, shower, tank: k.yard('tandon_air', 6, 10.5), septic: k.yard('septic_tank', 2, 10.5) };
}

describe('simulateUtilities', () => {
  it('tanpa jalur: tidak menyala; tanpa sumber: satu saran saja', () => {
    const { k, meter } = rowHouse();
    expect(sim(k).poweredItems.size).toBe(0);
    expect(sim(k).wattsMax).toBe(2200);
    expect(sim(k).issues.map((i) => i.code)).toEqual(['no-power']);
    delete k.doc.items[meter.id];
    expect(sim(k).issues.map((i) => i.code)).toEqual(['no-power-source']);
  });

  it('jalur berantai lewat titik temu di tengah jalur lain', () => {
    const { k, fridge, tv, meter } = rowHouse(), run = { level: 'L0', kind: 'listrik' as const };
    k.doc.utilities.a = { ...run, id: 'a', from: meter.id, to: null, path: [[3, 2.7, 12], [3, 2.7, 4]] };
    k.doc.utilities.b = { ...run, id: 'b', from: null, to: fridge.id, path: [[3, 2.7, 5.4], [2.8, 1, 5.4]] };
    k.doc.utilities.c = { ...run, id: 'c', from: null, to: tv.id, path: [[1, 2.7, 9], [0.36, 0.6, 9.6]] };   // tidak menyentuh
    expect([...sim(k).poweredItems]).toEqual([fridge.id]);
    // jenis jalur yang salah tidak menghantarkan listrik
    k.doc.utilities.a = { ...k.doc.utilities.a, kind: 'air' };
    expect(sim(k).poweredItems.size).toBe(0);
  });

  it('beban lebih memadamkan rangkaian; alat mati tidak dihitung', () => {
    const k = new Kit(12, 12), w = k.box(0.5, 0.5, 11.5, 9);
    k.mount('meteran_listrik', w[2], 2, 'B', 1.5);
    const all = Array.from({ length: 21 }, (_, i) => k.item('kulkas_2pintu', 1 + (i % 7), 1 + Math.floor(i / 7) * 2));
    k.route('listrik');
    const r = sim(k);
    expect(r.wattsUsed).toBe(2310);
    expect(r.poweredItems.size).toBe(0);
    expect(r.issues.map((i) => i.code)).toEqual(['power-overload']);
    k.doc.items[all[0].id] = { ...all[0], on: false };
    expect(sim(k).poweredItems.size).toBe(21);
    expect(sim(k).issues).toEqual([]);
  });
});

describe('autoRoute', () => {
  it('menyambungkan semua benda dan tidak membuat jalur kedua kalinya', () => {
    const { k, tv, fridge, lamps } = rowHouse(), runs = k.route('listrik');
    expect(runs).toHaveLength(5);
    expect(sim(k).poweredItems).toEqual(new Set([tv.id, fridge.id, ...lamps.map((l) => l.id)]));
    expect(sim(k).issues).toEqual([]);
    expect(autoRoute(k.doc, lib, 'listrik')).toEqual([]);
    // benda baru bercabang dari jaringan lama, bukan dari meteran
    const extra = k.item('kulkas_2pintu', 2.8, 7.4, -90), [r] = k.route('listrik');
    expect(r.from).toBeNull(); expect(r.to).toBe(extra.id);
    expect(sim(k).poweredItems.has(extra.id)).toBe(true);
  });

  it('jalur tegak lurus sumbu dan bagian mendatarnya mengikuti dinding', () => {
    const { k } = rowHouse(), walls = Object.values(k.doc.walls);
    let along = 0, total = 0;
    for (const u of k.route('listrik')) for (let i = 1; i < u.path.length; i++) {
      const a = u.path[i - 1], b = u.path[i], d = a.map((v, j) => Math.abs(v - b[j]));
      expect(d.filter((v) => v > 1e-6)).toHaveLength(1);
      const l = d[0] + d[2];
      total += l;
      if (walls.some((w) => closestOnWall(w, [a[0], a[2]]).dist < 0.01 && closestOnWall(w, [b[0], b[2]]).dist < 0.01)) along += l;
    }
    expect(along / total).toBeGreaterThan(0.6);
  });

  it('kamar mandi lantai atas: air, drainase, dan sanitasi dari halaman', () => {
    const { k, wc, shower, tank, septic } = wetHouse();
    const air = k.route('air');
    expect(air.some((r) => r.from === tank.id)).toBe(true);
    expect(k.route('drainase').map((r) => [r.from, r.to])).toEqual([[septic.id, shower.id]]);
    expect([...sim(k).drainedItems]).toEqual([shower.id]);
    expect(k.route('sanitasi').map((r) => r.to)).toEqual([wc.id]);   // boleh bercabang dari pipa buangan yang sudah ada
    const r = sim(k);
    expect(r.wateredItems).toEqual(new Set([wc.id, shower.id]));
    expect(r.drainedItems).toEqual(new Set([wc.id, shower.id]));
    expect(r.issues).toEqual([]);
  });

  it('tetap bekerja tanpa dinding, dan kosong bila tidak ada sumber', () => {
    const k = new Kit(10, 10), f = k.item('kulkas_2pintu', 2, 2);
    expect(autoRoute(k.doc, lib, 'listrik')).toEqual([]);
    k.yard('meteran_listrik', 8, 8);
    k.route('listrik');
    expect(sim(k).poweredItems.has(f.id)).toBe(true);
  });
});
