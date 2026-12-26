import { describe, expect, it } from 'vitest';
import type { Opening, Vec2, Wall } from '../src/contracts';
import { area, dist, pointInPolygon, wallLength } from '../src/building/geometry';
import { SIDE, applyCut, type Part } from '../src/building/mesh/builder';
import { sideArea, wallParts } from '../src/building/mesh/wall';
import { planWalls, runOutline } from '../src/building/mesh/wallplan';
import { inspect } from './mesh-util';

let k = 0;
const wall = (a: Vec2, b: Vec2, p: Partial<Wall> = {}): Wall => ({ id: `w${String(k++).padStart(3, '0')}`, level: 'L0', a, b, bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'cat_putih', matB: 'bata_merah', ...p });
const op = (w: Wall, at: number, width: number, height: number, sill: number): Opening => ({ id: `o${k++}`, wall: w.id, asset: null, at, width, height, sill, flip: false, mirror: false });
const build = (walls: Wall[], ops: Opening[] = []) => {
  const of = (id: string) => ops.filter((o) => o.wall === id), plans = planWalls(walls, of);
  return walls.map((w) => ({ w, plan: plans.get(w.id)!, parts: wallParts(w, plans.get(w.id)!, of(w.id)), outlines: plans.get(w.id)!.runs.map(runOutline) }));
};
const sound = (parts: Part[]) => { const r = inspect(parts); expect(r).toMatchObject({ nan: 0, badNormals: 0, open: 0 }); return r; };

/** Setiap titik di dekat simpul, sejauh < setengah tebal dari garis tengah mana pun, harus tertutup tepat satu dinding. */
function coverage(walls: Wall[], node: Vec2, radius: number): { holes: number; overlaps: number } {
  const polys = build(walls).flatMap((b) => b.outlines), segs = walls.map((w) => [w.a, w.b, w.thickness / 2] as const);
  let holes = 0, overlaps = 0;
  for (let i = 0; i < 6000; i++) {
    const r = radius * Math.sqrt((i + 0.5) / 6000), t = i * 2.399963, p: Vec2 = [node[0] + r * Math.cos(t), node[1] + r * Math.sin(t)];
    const n = polys.filter((q) => pointInPolygon(p, q)).length;
    const inside = segs.some(([a, b, h]) => {
      const L = dist(a, b), u = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L, v = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L;
      return u > 0 && u < L && v < h - 1e-4;
    });
    if (inside && !n) holes++;
    if (n > 1) overlaps++;
  }
  return { holes, overlaps };
}

describe('dinding tunggal', () => {
  it('lurus dan diagonal: tertutup, volume = panjang x tebal x tinggi', () => {
    for (const w of [wall([0, 0], [4, 0]), wall([1, 1], [4, 5], { thickness: 0.1 }), wall([2, 7], [0, 3], { base: 0.5, height: 1.2 })]) {
      expect(sound(build([w])[0].parts).volume).toBeCloseTo(wallLength(w) * w.thickness * w.height, 4);
    }
  });
  it('luas sisi berkurang tepat sebesar bukaan, volume ikut berkurang', () => {
    const w = wall([0, 0], [6, 0]), ops = [op(w, 1, 0.9, 2.1, 0), op(w, 3.2, 1.2, 1.2, 0.9), op(w, 5, 0.6, 0.4, 1.95)];
    const { parts } = build([w], ops)[0], hole = 0.9 * 2.1 + 1.44 + 0.24;
    expect(sideArea(parts, SIDE.A) - sideArea(build([w])[0].parts, SIDE.A)).toBeCloseTo(
      -hole + (/* kusen yang ditandai A */ 2.1 + 1.2 + 0.4) * 0.15, 3);
    expect(sound(parts).volume).toBeCloseTo((18 - hole) * 0.15, 4);
  });
  it('bukaan bertumpuk, menempel ujung, dan setinggi dinding tetap tertutup', () => {
    const w = wall([0, 0], [3, 0]);
    sound(build([w], [op(w, 0.45, 0.9, 2.1, 0), op(w, 1.6, 1, 3, 0), op(w, 1.9, 1, 1, 1)])[0].parts);
    expect(build([w], [op(w, 1.5, 3, 3, 0)])[0].parts).toHaveLength(0);
  });
  it('lengkung: tertutup, luas mengikuti busur, bukaan rata selebar kusen', () => {
    for (const bulge of [0.3, -0.6, 1]) {
      const w = wall([0, 0], [4, 0], { bulge });
      const r = sound(build([w])[0].parts);
      expect(r.volume).toBeCloseTo(wallLength(w) * 0.15 * 3, 1);
      const o = op(w, wallLength(w) / 2, 0.9, 2.1, 0), b = build([w], [o])[0];
      sound(b.parts);
      const near = b.plan.runs[0].secs.filter((s) => Math.abs(s.s - o.at) < 0.46);
      expect(near).toHaveLength(2);
      expect(dist(near[0].l, near[1].l)).toBeCloseTo(0.9, 4);
    }
  });
});

describe('sambungan', () => {
  const ray = (deg: number, L = 3, p: Partial<Wall> = {}, rev = false): Wall => {
    const e: Vec2 = [5 + L * Math.cos((deg * Math.PI) / 180), 5 + L * Math.sin((deg * Math.PI) / 180)];
    return rev ? wall(e, [5, 5], p) : wall([5, 5], e, p);
  };
  const cases: Record<string, () => Wall[]> = {
    'L siku': () => [ray(0), ray(90, 3, {}, true)],
    'L beda tebal': () => [ray(0, 3, { thickness: 0.2 }), ray(90, 3, { thickness: 0.1 })],
    'T tiga ujung': () => [ray(0), ray(180, 3, {}, true), ray(90, 3, { thickness: 0.1 })],
    'X empat ujung': () => [ray(0), ray(90), ray(180), ray(270, 3, { thickness: 0.3 })],
    'sudut 60 dan 200': () => [ray(0), ray(60, 3, {}, true), ray(200, 3, { thickness: 0.1 })],
    'lancip 25': () => [ray(0), ray(25)],
    'segaris beda tebal': () => [ray(0, 3, { thickness: 0.25 }), ray(180, 3, { thickness: 0.1 })],
    'lima arah': () => [ray(10), ray(75), ray(140), ray(215), ray(290)],
  };
  for (const [name, make] of Object.entries(cases)) it(`${name}: tanpa celah, tanpa tumpang tindih, mesh tertutup`, () => {
    const walls = make();
    expect(coverage(walls, [5, 5], 0.6)).toEqual({ holes: 0, overlaps: 0 });
    for (const b of build(walls)) sound(b.parts);
  });
  it('T ke tengah dinding dan X tak terbelah', () => {
    const base = wall([2, 5], [8, 5]);
    for (const walls of [[base, wall([5, 5], [5, 8])], [base, wall([5, 5], [7, 8]), wall([5, 5], [3, 8], { thickness: 0.1 })], [base, wall([5, 2], [5, 8])], [base, wall([3, 2], [7, 8], { height: 2 })]]) {
      expect(coverage(walls, [5, 5], 0.8)).toEqual({ holes: 0, overlaps: 0 });
      for (const b of build(walls)) sound(b.parts);
    }
  });
  it('kotak tertutup: jumlah luas denah = cincin luar', () => {
    const c: Vec2[] = [[0, 0], [3.3, 0], [3.3, 14.24], [0, 14.24]];
    const s = build(c.map((p, i) => wall(p, c[(i + 1) % 4]))).flatMap((b) => b.outlines).reduce((x, p) => x + area(p), 0);
    expect(s).toBeCloseTo(3.45 * 14.39 - 3.15 * 14.09, 5);
  });
  it('dinding lurus menempel pada busur: tertutup dan menyentuh muka busur', () => {
    const arc = wall([2, 5], [8, 5], { bulge: 0.5 }), t = wall([5, 3.5], [5, 0]);
    const [a, b] = build([arc, t]);
    sound(a.parts); sound(b.parts);
    const mid = b.plan.runs[0].secs[0];
    for (const p of [mid.l, mid.r]) expect(p[1]).toBeCloseTo(3.425, 1);
  });
});

describe('potongan cutaway', () => {
  it('pada 0,3 m mesh tetap tertutup, tanpa ambang melayang di atas pintu', () => {
    const w = wall([0, 0], [6, 0]), { parts } = build([w], [op(w, 1.5, 0.9, 2.1, 0), op(w, 4, 1.2, 1.2, 0.9)])[0];
    const cut = parts.map((p) => { const q = { ...p, pos: p.pos.slice(), uv: p.uv.slice() }; applyCut(p, 0.3, q.pos, q.uv); return q; });
    const r = inspect(cut);
    expect(r).toMatchObject({ nan: 0, open: 0 });
    expect(r.volume).toBeCloseTo((6 - 0.9) * 0.15 * 0.3, 4);
  });
});

it('pagar: tanpa NaN, normal benar, tinggi sesuai, kosong di gerbang', () => {
  const w = wall([0, 0], [6, 0], { kind: 'fence', height: 1.6, matB: 'baja_hitam' }), b = build([w], [op(w, 3, 2, 1.6, 0)])[0], r = inspect(b.parts);
  expect(r).toMatchObject({ nan: 0, badNormals: 0 });
  for (const p of b.parts) for (let i = 0; i < p.pos.length; i += 3) {
    expect(p.pos[i + 1]).toBeLessThanOrEqual(1.68);
    expect(p.pos[i] > 2.001 && p.pos[i] < 3.999).toBe(false);
  }
});
