import { describe, expect, it } from 'vitest';
import type { Vec2, Wall } from '../src/contracts';
import { area, rectPoly } from '../src/building/geometry';
import { buildSnapScene, snapPoint, type SnapOptions } from '../src/building/snapping';
import { emptyDoc } from '../src/building/store';
import { difference, intersection, isSimple, regionArea, union } from '../src/building/tools/poly';

const wall = (id: string, a: Vec2, b: Vec2, bulge = 0): Wall => ({ id, level: 'L0', a, b, bulge, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'x', matB: 'x' });
const docWith = (...walls: Wall[]) => { const d = emptyDoc({ id: 'l', name: '', width: 12, depth: 15, price: 0 }); for (const w of walls) d.walls[w.id] = w; return d; };
const opt = (o: Partial<SnapOptions> = {}): SnapOptions => ({ grid: 0.1, angle: 15, radius: 0.2, ...o });

describe('snapping', () => {
  const doc = docWith(wall('a', [2, 2], [6.03, 2]), wall('m', [2, 8], [5, 11]));
  const scene = buildSnapScene(doc, 'L0');

  it('grid, bebas dan Shift; hasil dibulatkan ke mm', () => {
    expect(snapPoint([8.147, 6.262], scene, opt({ radius: 0.05 })).p).toEqual([8.1, 6.3]);
    expect(snapPoint([8.14749, 6.26251], scene, opt({ grid: 0, radius: 0.05 })).p).toEqual([8.147, 6.263]);
    expect(snapPoint([6.0312345, 2.01], scene, opt({ off: true })).p).toEqual([6.031, 2.01]);
  });
  it('ujung menang atas badan dinding, lalu titik tengah', () => {
    expect(snapPoint([5.95, 2.08], scene, opt())).toMatchObject({ p: [6.03, 2], type: 'ujung' });
    expect(snapPoint([4.05, 2.05], scene, opt())).toMatchObject({ p: [4.015, 2], type: 'tengah' });
    expect(snapPoint([3.12, 2.11], scene, opt())).toMatchObject({ p: [3.1, 2], type: 'pada' });
  });
  it('perpanjangan dinding memberi garis bantu dari ujungnya', () => {
    const r = snapPoint([8.31, 2.09], scene, opt({ radius: 0.15 }));
    expect(r).toMatchObject({ p: [8.3, 2], type: 'perpanjangan' });
    expect(r.guides[0]).toMatchObject({ a: [6.03, 2], b: [8.3, 2] });
  });
  it('sejajar dengan ujung dinding lain mengalahkan grid', () => {
    const r = snapPoint([6.09, 5.52], scene, opt());
    expect(r.p).toEqual([6.03, 5.5]);
    expect(r.guides[0].a).toEqual([6.03, 2]);
  });
  it('sudut dikunci ke kelipatan 15 derajat dan panjang ke grid', () => {
    const o: Vec2 = [8, 8], r = snapPoint([9.02, 8.57], buildSnapScene(docWith(), 'L0'), opt({ origin: o }));
    expect((Math.atan2(r.p[1] - 8, r.p[0] - 8) * 180) / Math.PI).toBeCloseTo(30, 1);
    expect(Math.hypot(r.p[0] - 8, r.p[1] - 8)).toBeCloseTo(1.2, 2);
  });
  it('arah sejajar dinding miring lebih kuat bila lebih dekat', () => {
    const d = docWith(wall('m', [1, 1], [4, 2])), a = Math.atan2(1, 3), r = snapPoint([5 + 2 * Math.cos(a + 0.01), 8 + 2 * Math.sin(a + 0.01)], buildSnapScene(d, 'L0'), opt({ origin: [5, 8], radius: 0.05 }));
    expect((r.p[1] - 8) / (r.p[0] - 5)).toBeCloseTo(1 / 3, 2);
    expect(r.guides.some((g) => g.type === 'arah')).toBe(true);
  });
  it('garis yang ditarik berhenti tepat di dinding yang dipotongnya', () => {
    const r = snapPoint([3.52, 2.1], scene, opt({ origin: [3.5, 5] }));
    expect(r).toMatchObject({ p: [3.5, 2], type: 'pada' });
  });
  it('tepi lahan memakai jarak setengah tebal dinding', () => {
    const s = buildSnapScene(doc, 'L0', { inset: 0.075 });
    expect(snapPoint([0.03, 5.02], s, opt()).p).toEqual([0.075, 5]);
    expect(snapPoint([11.9, 14.95], s, opt())).toMatchObject({ p: [11.925, 14.925], type: 'sudut' });
  });
  it('dinding yang sedang dipindah tidak menangkap dirinya sendiri', () => {
    const s = buildSnapScene(doc, 'L0', { exclude: new Set(['a']) });
    expect(s.dots.some((d) => d.p[0] === 6.03)).toBe(false);
  });
});

describe('poligon', () => {
  const sq = { polygon: rectPoly(0, 0, 4, 4), holes: [] };
  it('lubang di tengah, di tepi, dan membelah', () => {
    const inner = difference(sq, rectPoly(1, 1, 2, 3));
    expect(inner).toHaveLength(1); expect(inner[0].holes).toHaveLength(1); expect(regionArea(inner[0])).toBeCloseTo(14);
    const edge = difference(sq, rectPoly(1, 0, 2, 3));
    expect(edge[0].holes).toHaveLength(0); expect(edge[0].polygon).toHaveLength(8); expect(regionArea(edge[0])).toBeCloseTo(13);
    const split = difference(sq, rectPoly(1, -1, 2, 5));
    expect(split.map(regionArea).sort()).toEqual([4, 8].map((v) => expect.closeTo(v)));
    expect(difference(sq, rectPoly(-1, -1, 5, 5))).toHaveLength(0);
  });
  it('potongan yang berimpit penuh dengan tepi tidak meninggalkan serpihan', () => {
    const r = difference(sq, rectPoly(2, 0, 4, 4));
    expect(r).toHaveLength(1); expect(r[0].polygon).toHaveLength(4); expect(regionArea(r[0])).toBeCloseTo(8);
  });
  it('lubang kedua di samping lubang lama menyatu', () => {
    const one = difference(sq, rectPoly(1, 1, 2, 2))[0], two = difference(one, rectPoly(2, 1, 3, 2));
    expect(two[0].holes).toHaveLength(1); expect(two[0].holes[0]).toHaveLength(4); expect(regionArea(two[0])).toBeCloseTo(14);
  });
  it('gabungan ruang bersebelahan dan irisan poligon cekung', () => {
    const u = union([rectPoly(0, 0, 3, 3), rectPoly(3, 0, 6, 3), rectPoly(0, 3, 3, 5)]);
    expect(u).toHaveLength(1); expect(u[0].polygon).toHaveLength(6); expect(area(u[0].polygon)).toBeCloseTo(24);
    expect(intersection({ polygon: u[0].polygon, holes: [] }, rectPoly(2, 2, 7, 7)).map(regionArea).reduce((a, b) => a + b, 0)).toBeCloseTo(4 + 2);
  });
  it('mengenali poligon yang memotong dirinya', () => {
    expect(isSimple(rectPoly(0, 0, 1, 1))).toBe(true);
    expect(isSimple([[0, 0], [2, 2], [2, 0], [0, 2]])).toBe(false);
  });
});
