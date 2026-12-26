import { describe, expect, it } from 'vitest';
import type { Level, Stair, Wall } from '../src/contracts';
import { HouseStore, emptyDoc } from '../src/building/store';
import { area, closestOnWall, convexOverlap, dist, dot, interactionWorld, openingTransform, rectPoly, rotY, stairLayout, sub, wallAt, wallLength, wallMount, wallPath } from '../src/building/geometry';

const wall = (p: Partial<Wall>): Wall => ({ id: 'w', level: 'L0', a: [0, 0], b: [4, 0], bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'cat_putih', matB: 'cat_putih', ...p });
const lv = (index: number, elevation: number): Level => ({ id: `L${index}`, index, name: '', elevation, height: 3 });

describe('dinding', () => {
  it('sisi A berada di kiri arah a->b', () => {
    // a->b ke +X; dari atas (z ke bawah) kiri = -Z
    expect(wallAt(wall({}), 1).left[1]).toBeCloseTo(-1);
    expect(closestOnWall(wall({}), [2, -1]).side).toBe('A');
    expect(closestOnWall(wall({}), [2, 1]).side).toBe('B');
  });
  it('busur: ujung tepat, semua titik berjarak sama dari pusat, sagitta sesuai', () => {
    for (const bulge of [0.3, -0.5, 1, 1.4]) {
      const w = wall({ bulge }), p = wallPath(w);
      expect(p[0]).toEqual(w.a); expect(p.at(-1)).toEqual(w.b);
      const mid = p[Math.round((p.length - 1) / 2)];
      expect(Math.abs(mid[1])).toBeGreaterThan(0.9 * Math.abs(bulge) * 2);
      expect(Math.sign(mid[1])).toBe(-Math.sign(bulge));
    }
    expect(wallLength(wall({ bulge: 1 }))).toBeCloseTo(Math.PI * 2, 1);
  });
  it('item dinding menghadap menjauhi dinding', () => {
    for (const side of ['A', 'B'] as const) {
      const w = wall({ b: [3, 3] }), m = wallMount(w, 1, side), f = rotY([0, 1], m.rot);
      expect(closestOnWall(w, [m.pos[0] + f[0], m.pos[1] + f[1]]).side).toBe(side);
      expect(closestOnWall(w, m.pos).dist).toBeCloseTo(0.075);
    }
  });
  it('sumbu X bukaan sejajar dinding dan +Z ke sisi B', () => {
    const w = wall({ b: [0, 4] }), o = openingTransform(w, { at: 2, flip: false });
    const x = rotY([1, 0], o.rot), z = rotY([0, 1], o.rot);
    expect(x[0]).toBeCloseTo(0); expect(x[1]).toBeCloseTo(1);
    expect(closestOnWall(w, [o.pos[0] + z[0], o.pos[1] + z[1]]).side).toBe('B');
  });
});

describe('tangga', () => {
  const base: Stair = { id: 's', level: 'L0', to: 'L1', type: 'straight', pos: [5, 5], rot: 0.7, width: 0.9, run: 0.27, turn: 1, open: false, mat: '', matSide: '', railing: true };
  for (const type of ['straight', 'L', 'U', 'spiral'] as const) for (const turn of [1, -1] as const) {
    it(`${type} ${turn}: tiba tepat di lantai atas dan anak tangga berurutan`, () => {
      const l = stairLayout({ ...base, type, turn }, lv(0, 0.3), lv(1, 3.5));
      expect(l.riser).toBeLessThanOrEqual(0.19);
      expect(l.centerline.at(-1)![1]).toBeCloseTo(3.2);
      expect(l.treads).toHaveLength(l.steps - 1);
      l.treads.forEach((t, i) => { expect(t.y).toBeCloseTo(l.riser * (i + 1)); expect(area(t.poly)).toBeGreaterThan(0.05); });
      for (let i = 1; i < l.treads.length; i++) {
        expect(convexOverlap(l.treads[i - 1].poly, l.treads[i].poly, 0.01)).toBe(false);
        const near = Math.min(...l.treads[i].poly.flatMap((p) => l.treads[i - 1].poly.map((q) => dist(p, q))));
        expect(near).toBeLessThan(0.95);
      }
      // titik tiba berada di luar tapak, searah topDir
      const last = l.centerline.at(-2)!;
      expect(dot(sub(l.top.pos, [last[0], last[2]]), l.top.dir)).toBeCloseTo(0.35);
    });
  }
});

describe('titik interaksi', () => {
  const pt = (pose: 'stand' | 'sit') => ({ id: 'p', actions: [], pos: [0, -0.9, 0.5] as [number, number, number], approach: [0, -0.9, 0.5] as [number, number, number], facing: 0, pose });
  it('kaki di lantai untuk benda dinding dan benda di atas furnitur, pada tinggi pasang berapa pun', () => {
    for (const link of [{ wall: 'w' }, { parent: 'rak' }]) {
      const r = interactionWorld({ id: 'i', asset: 'a', level: 'L0', pos: [1, 1.3, 1], rot: 0, ...link }, pt('stand'), 0.3);
      expect(r.pos[1]).toBe(0.3); expect(r.approach[1]).toBe(0.3);
    }
  });
  it('tinggi jok dipertahankan', () => {
    const p = { ...pt('sit'), pos: [0, 0.44, 0] as [number, number, number] };
    expect(interactionWorld({ id: 'i', asset: 'a', level: 'L0', pos: [1, 0, 1], rot: 0 }, p, 0.3).pos[1]).toBeCloseTo(0.74);
  });
});

describe('store', () => {
  it('undo/redo mengembalikan dinding beserta bukaannya', () => {
    const s = new HouseStore(emptyDoc({ id: 'l', name: 'Sempit', width: 3.3, depth: 14.24, price: 0 }));
    s.transact('dinding', (tx) => {
      tx.put('walls', wall({}));
      tx.put('openings', { id: 'o', wall: 'w', asset: null, at: 2, width: 0.9, height: 2.1, sill: 0, flip: false, mirror: false });
    });
    const before = s.serialize();
    s.transact('hapus', (tx) => tx.remove('walls', 'w'));
    expect(s.all('openings')).toHaveLength(0);
    s.undo(); expect(s.serialize()).toEqual(before);
    s.redo(); expect(s.all('walls')).toHaveLength(0);
  });
  it('transaksi gagal dibatalkan penuh', () => {
    const s = new HouseStore(emptyDoc({ id: 'l', name: '', width: 5, depth: 5, price: 0 })), before = s.serialize();
    expect(() => s.transact('x', (tx) => { tx.put('walls', wall({})); throw new Error('gagal'); })).toThrow();
    expect(s.serialize()).toEqual(before); expect(s.canUndo).toBe(false);
  });
  it('rectPoly dan luas', () => expect(area(rectPoly(0, 0, 3.3, 14.24))).toBeCloseTo(46.992));
});
