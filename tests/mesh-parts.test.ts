import { describe, expect, it } from 'vitest';
import type { Level, Roof, Slab, Stair, Vec2 } from '../src/contracts';
import { area, pointInPolygon, rectPoly, rotY } from '../src/building/geometry';
import { SIDE, type Part } from '../src/building/mesh/builder';
import { roofComponents, roofParts } from '../src/building/mesh/roof';
import { poolParts, slabParts, slabTop } from '../src/building/mesh/slab';
import { beamParts, columnParts, railingParts, stairParts, utilityParts } from '../src/building/mesh/struct';
import { sideArea } from '../src/building/mesh/wall';
import { inspect } from './mesh-util';

const clean = (parts: Part[]) => { const r = inspect(parts); expect(r).toMatchObject({ nan: 0, badNormals: 0 }); expect(r.tris).toBeGreaterThan(0); return r; };
const slab = (p: Partial<Slab>): Slab => ({ id: 's', level: 'L0', kind: 'floor', polygon: rectPoly(0, 0, 4, 5), holes: [], offset: 0, thickness: 0.15, mat: 'teraso', matSide: 'beton_halus', ...p });
const ell: Vec2[] = [[0, 0], [8, 0], [8, 4], [3.5, 4], [3.5, 9], [0, 9]];

describe('pelat', () => {
  it('dengan void: tertutup, volume = luas bersih x tebal', () => {
    const r = clean(slabParts(slab({ kind: 'deck', holes: [rectPoly(1, 1, 2, 3)] }), 0.3));
    expect(r.open).toBe(0); expect(r.volume).toBeCloseTo(18 * 0.15, 4);
  });
  it('void melewati tepi dan saling tumpang tindih tetap dipotong benar', () => {
    const p = slabParts(slab({ kind: 'deck', holes: [rectPoly(3, 1, 5, 2), rectPoly(1, 1, 2, 3), rectPoly(1.5, 2, 2.5, 4)] }), 0.3);
    clean(p);
    expect(sideArea(p, SIDE.top)).toBeCloseTo(20 - 1 - (2 + 2 - 0.5), 4);
  });
  it('rumput dan jalan tidak sebidang dengan tanah, permukaan dinaikkan berurutan', () => {
    const y = (kind: Slab['kind']) => slabTop(slab({ kind, offset: -0.3 }), 0.3) + 0.3;
    expect(y('lawn')).toBeGreaterThan(0.01); expect(y('path')).toBeGreaterThan(y('lawn') + 0.005); expect(y('deck')).toBeGreaterThan(y('path') + 0.005);
  });
  it('kolam: dasar sedalam ketebalan, air di bawah bibir, dinding menghadap ke dalam', () => {
    const p = poolParts(slab({ kind: 'pool', polygon: ell, offset: -0.27, thickness: 1.3 }), 0.3)!;
    for (const q of [p.rim, p.basin, p.water]) clean(q);
    expect(inspect(p.basin).volume).toBeLessThan(0);
    const ys = [...p.basin[0].pos].filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeCloseTo(-0.27 - 1.3); expect(p.water[0].pos[1]).toBeLessThan(p.plane - 0.05);
    expect(p.mouth.every((v) => pointInPolygon(v, ell))).toBe(true);
  });
});

describe('atap', () => {
  const roof = (p: Partial<Roof>): Roof => ({ id: 'r', level: 'L0', type: 'gable', polygon: rectPoly(0, 0, 6, 9), offset: 3, pitch: 30, overhang: 0.6, ridge: Math.PI / 2, mat: 'genteng_tanah', matUnder: 'cat_putih', thickness: 0.12, ...p });
  const spin = (p: Vec2[]) => p.map((v) => rotY(v, 0.4)), t30 = Math.tan(Math.PI / 6);
  /** tinggi permukaan di titik p */
  const at = (r: Roof, p: Vec2) => Math.max(...roofComponents(r).flatMap((c) => c.pieces.filter((q) => pointInPolygon(p, q.poly)).map((q) => q.h[0] * p[0] + q.h[1] * p[1] + q.h[2])));
  const cases: [string, Partial<Roof>][] = [
    ['flat', { type: 'flat' }], ['shed', { type: 'shed', ridge: 0 }], ['gable', {}], ['hip', { type: 'hip' }], ['gable terputar', { polygon: spin(rectPoly(0, 0, 6, 9)), ridge: Math.PI / 2 - 0.4 }],
    ['hip terputar', { type: 'hip', polygon: spin(rectPoly(0, 0, 6, 9)) }], ['hip L', { type: 'hip', polygon: ell }], ['gable L', { polygon: ell, ridge: 0 }], ['gable L silang', { polygon: ell }],
    ['hip T', { type: 'hip', polygon: [[0, 0], [9, 0], [9, 3], [6, 3], [6, 7], [3, 7], [3, 3], [0, 3]] }], ['hip trapesium', { type: 'hip', polygon: [[0, 0], [7, 0], [6, 5], [1, 5]] }],
    ['gable miring', { polygon: [[0, 0], [7, 0], [6, 5], [1, 5]], ridge: 0 }], ['custom', { type: 'custom', heights: [0, 0.5, 2, 1] }], ['shed L', { type: 'shed', polygon: ell, ridge: 1 }],
  ];
  for (const [name, p] of cases) it(`${name}: sehat dan menutup tapak termasuk teritisan`, () => {
    const r = roof(p);
    clean(roofParts(r)); clean(roofParts({ ...r, overhang: 0, mat: 'atap_spandek' }));
    const comps = roofComponents(r), pieces = comps.flatMap((c) => c.pieces);
    let holes = 0;
    const xs = r.polygon.map((q) => q[0]), zs = r.polygon.map((q) => q[1]);
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
      const q: Vec2 = [Math.min(...xs) + ((i + 0.37) / 40) * (Math.max(...xs) - Math.min(...xs)), Math.min(...zs) + ((j + 0.41) / 40) * (Math.max(...zs) - Math.min(...zs))];
      if (pointInPolygon(q, r.polygon) && !pieces.some((c) => pointInPolygon(q, c.poly))) holes++;
    }
    expect(holes).toBe(0);
  });
  it('tinggi nok pelana dan limasan = setengah bentang x tan', () => {
    for (const type of ['gable', 'hip'] as const) expect(at(roof({ type }), [3.001, 4.5])).toBeCloseTo(3 * t30, 2);
    expect(at(roof({ type: 'hip' }), [3, 0.5])).toBeCloseTo(0.5 * t30, 4);
    expect(at(roof({}), [3.001, 0.5])).toBeCloseTo(3 * t30, 2);
  });
  it('limasan L: tinggi = jarak ke tepi terdekat, luas potongan tepat menutup', () => {
    const r = roof({ type: 'hip', polygon: ell, overhang: 0 });
    expect(at(r, [6, 1])).toBeCloseTo(1 * t30, 4); expect(at(r, [1, 7])).toBeCloseTo(1 * t30, 4); expect(at(r, [7.5, 2])).toBeCloseTo(0.5 * t30, 4);
    expect(roofComponents(r)[0].pieces.reduce((s, p) => s + area(p.poly), 0)).toBeCloseTo(area(ell), 4);
  });
  it('shed turun ke arah ridge', () => { const r = roof({ type: 'shed', ridge: 0 }); expect(at(r, [0.5, 4])).toBeGreaterThan(at(r, [5.5, 4]) + 2); });
});

describe('tangga dan lainnya', () => {
  const lv = (i: number, e: number): Level => ({ id: `L${i}`, index: i, name: '', elevation: e, height: 3 });
  const base: Stair = { id: 's', level: 'L0', to: 'L1', type: 'straight', pos: [5, 5], rot: 0.7, width: 0.9, run: 0.27, turn: 1, open: false, mat: 'kayu_jati', matSide: 'cat_putih', railing: true };
  for (const type of ['straight', 'L', 'U', 'spiral'] as const) for (const open of [false, true]) it(`${type} ${open ? 'terbuka' : 'tertutup'}`, () => {
    for (const turn of [1, -1] as const) {
      const p = stairParts({ ...base, type, open, turn }, lv(0, 0.3), lv(1, 3.5));
      clean(p);
      const ys = p.flatMap((q) => [...q.pos].filter((_, i) => i % 3 === 1));
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1e-6); expect(Math.max(...ys)).toBeGreaterThan(3.2 + 0.85); expect(Math.max(...ys)).toBeLessThan(3.2 + 1.1);
    }
  });
  it('railing, kolom, balok, pipa', () => {
    for (const style of ['besi', 'kayu', 'kaca'] as const) clean(railingParts({ id: 'r', level: 'L0', path: [[0, 0], [3, 0], [3, 2]], height: 0.95, style, mat: 'baja_hitam' }));
    for (const round of [true, false]) clean(columnParts({ id: 'c', level: 'L0', pos: [1, 1], size: [0.25, 0.3], round, height: 3, mat: 'cat_putih' }));
    const beam = clean(beamParts({ id: 'b', level: 'L0', a: [0, 0], b: [4, 1], width: 0.2, depth: 0.3, top: 3, mat: 'beton_ekspos' }));
    expect(beam.open).toBe(0);
    clean(utilityParts({ id: 'u', level: 'L0', kind: 'air', path: [[0, 0, 0], [0, 2, 0], [3, 2, 0]], from: null, to: null }));
  });
});
