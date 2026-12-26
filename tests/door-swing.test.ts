import { describe, expect, it } from 'vitest';
import type { AssetMeta } from '../src/contracts';
import { emptyDoc } from '../src/building/store';
import { validateHouse } from '../src/building/validate';
import { lib as base } from './fixtures';

/** Pintu lipat yang membuka ke +Z (luar), seperti pintu_garasi_lipat. */
const garage: AssetMeta = {
  ...base.asset('pintu_panel_jati')!, id: 'garasi', opening: { width: 2.6, height: 2.3, sill: 0, depth: 0.15 },
  movingParts: [
    { node: 'MOVE_l', type: 'hinge', axis: [0, 1, 0], range: [0, -1.57], pivot: [-1.254, 0, 0.09], box: { min: [-1.252, 0, 0.05], max: [0.013, 2.2, 0.09] } },
    { node: 'MOVE_r', type: 'hinge', axis: [0, 1, 0], range: [0, 1.57], pivot: [1.254, 0, 0.09], box: { min: [0.003, 0, 0.05], max: [1.252, 2.2, 0.09] } },
  ],
};
const lib = { ...base, asset: (id: string) => (id === 'garasi' ? garage : base.asset(id)) };

/** Lemari diletakkan 1 m dari dinding di z = 5, di depan daun kiri. */
function blocked(z: number, flip = false): boolean {
  const doc = emptyDoc({ id: 'l', name: '', width: 10, depth: 10, price: 0 });
  doc.walls.w = { id: 'w', level: 'L0', a: [1, 5], b: [9, 5], bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'cat_putih', matB: 'cat_putih' };
  doc.slabs.s = { id: 's', level: 'L0', kind: 'floor', polygon: [[0, 0], [10, 0], [10, 10], [0, 10]], holes: [], offset: 0, thickness: 0.15, mat: 'ubin_putih_60', matSide: 'beton_halus' };
  doc.openings.o = { id: 'o', wall: 'w', asset: 'garasi', at: 4, width: 2.6, height: 2.3, sill: 0, flip, mirror: false };
  doc.items.c = { id: 'c', asset: 'lemari_2pintu', level: 'L0', pos: [4, 0, z], rot: 0 };
  return validateHouse(doc, lib).some((i) => i.message.includes('membentur'));
}

describe('ayunan pintu memakai engsel asli', () => {
  // +Z lokal bukaan = sisi B; untuk a->b ke +X, sisi B = +Z dunia
  it('lemari di sisi ayun menghalangi, di sisi lain tidak', () => {
    expect(blocked(6)).toBe(true);
    expect(blocked(4)).toBe(false);
  });
  it('flip memindahkan sisi ayun', () => {
    expect(blocked(6, true)).toBe(false);
    expect(blocked(4, true)).toBe(true);
  });
});
