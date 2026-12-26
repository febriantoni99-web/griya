import { describe, expect, it } from 'vitest';
import type { AssetMeta, Lot, Vec3 } from '../src/contracts';
import { STREET_WIDTH, footprint, overlaps, planNeighborhood } from '../src/engine/neighborhood';

const make = (id: string, dims: Vec3) => ({ id, dims, placement: 'ground', bbox: { min: [-dims[0] / 2, 0, -dims[2] / 2], max: [dims[0] / 2, dims[1], dims[2] / 2] }, snapPoints: [] }) as unknown as AssetMeta;
const ALL = [
  make('rumah_tetangga_a', [9, 5.5, 11]), make('rumah_tetangga_b', [8, 7.5, 10]), make('rumah_tetangga_c', [10, 5, 13]), make('pos_ronda', [2.6, 2.9, 2.6]),
  make('warung_kelontong', [4, 3.2, 3.5]), make('gerobak_bakso', [1.8, 2, 0.9]), make('motor_bebek', [0.7, 1.1, 1.9]), make('mobil_keluarga', [1.8, 1.7, 4.4]),
  make('bangku_taman', [1.5, 0.9, 0.6]), make('pohon_mangga', [4.5, 5, 4.5]), make('palem_kuning', [2, 3, 2]), make('pohon_pisang', [2.4, 3.5, 2.4]),
];
const libOf = (list: AssetMeta[]) => { const m = new Map(list.map((a) => [a.id, a])); return { asset: (id: string) => m.get(id) }; };
const lib = libOf(ALL);
const LOTS: [number, number][] = [[6, 12], [10, 15], [15, 20], [30, 40]];
const lot = (width: number, depth: number): Lot => ({ id: 'l', name: 'l', width, depth, price: 0 });

describe.each(LOTS)('lingkungan kavling %d x %d', (W, D) => {
  const plan = planNeighborhood(lot(W, D), lib), solid = plan.placements.filter((p) => !/pohon|palem/.test(p.id));
  const box = (p: (typeof solid)[number]) => footprint(lib.asset(p.id)!, p);

  it('kavling dan badan jalan bebas dari benda', () => {
    for (const p of solid) {
      expect(overlaps(box(p), { x0: 0, z0: 0, x1: W, z1: D }), p.id).toBe(false);
      expect(overlaps(box(p), { x0: -1e3, x1: 1e3, z0: D + 2.1, z1: D + STREET_WIDTH - 2.1 }), p.id).toBe(false);
    }
  });
  it('area pandang di seberang hanya berisi benda rendah', () => {
    const tall = plan.placements.filter((p) => lib.asset(p.id)!.dims[1] > 1.5 && overlaps(box(p), plan.view));
    expect(tall.map((p) => p.id)).toEqual([]);
    expect(plan.view.x0).toBeLessThan(0);
    expect(plan.view.x1).toBeGreaterThan(W);
  });
  it('bangunan tidak saling menembus', () => {
    for (let i = 0; i < solid.length; i++) for (let j = 0; j < i; j++) expect(overlaps(box(solid[i]), box(solid[j])), `${solid[i].id} ${i} vs ${solid[j].id} ${j}`).toBe(false);
  });
  it('rumah menghadap jalan dan ada di kiri, kanan, dan seberang', () => {
    const near = solid.filter((p) => p.tier === 'near' && p.id.startsWith('rumah'));
    expect(near.some((p) => p.x < 0 && p.z < D)).toBe(true);
    expect(near.some((p) => p.x > W && p.z < D)).toBe(true);
    expect(near.some((p) => p.z > D + STREET_WIDTH)).toBe(true);
    for (const p of near) expect(Math.cos(p.rot)).toBeCloseTo(p.z < D ? 1 : -1);
  });
});

it('hasil tetap untuk kavling yang sama', () => {
  expect(planNeighborhood(lot(10, 15), lib)).toEqual(planNeighborhood(lot(10, 15), lib));
});
it('id yang belum tersedia dilewati', () => {
  expect(planNeighborhood(lot(10, 15), libOf([])).placements).toEqual([]);
  const some = planNeighborhood(lot(10, 15), libOf(ALL.filter((a) => /pohon|rumah_tetangga_b/.test(a.id))));
  expect(new Set(some.placements.map((p) => p.id))).toEqual(new Set(['rumah_tetangga_b', 'pohon_mangga', 'pohon_pisang']));
});
