/** Rumah kecil lengkap dari fixtures untuk tes simulasi. */
import type { HouseDoc, Item, Opening, Wall } from '../src/contracts';
import { rectPoly } from '../src/building/geometry';
import { HouseStore, emptyDoc } from '../src/building/store';
import { autoRoute } from '../src/building/utilities';
import { lib } from './fixtures';

const wall = (id: string, a: [number, number], b: [number, number], kind: Wall['kind'] = 'wall'): Wall =>
  ({ id, level: 'L0', a, b, bulge: 0, thickness: kind === 'wall' ? 0.15 : 0.1, height: 3, base: 0, kind, matA: 'cat_putih', matB: 'cat_putih' });
const door = (id: string, w: string, at: number, asset: string, width: number, height: number): Opening =>
  ({ id, wall: w, asset, at, width, height, sill: 0, flip: false, mirror: false });
const item = (id: string, asset: string, x: number, z: number, rot = 0, y = 0, extra: Partial<Item> = {}): Item =>
  ({ id, asset, level: 'L0', pos: [x, y, z], rot, ...extra });

export function smallHouse(wired = true): HouseStore {
  const store = new HouseStore(emptyDoc({ id: 'uji', name: 'Uji', width: 9, depth: 13, price: 200_000_000 }));
  store.transact('bangun', (tx) => {
    tx.put('slabs', { id: 'lantai', level: 'L0', kind: 'floor', polygon: rectPoly(1, 2, 8, 9), holes: [], offset: 0, thickness: 0.15, mat: 'cat_putih', matSide: 'cat_putih' });
    for (const w of [
      wall('utara', [1, 2], [8, 2]), wall('timur', [8, 2], [8, 9]), wall('selatan', [8, 9], [1, 9]), wall('barat', [1, 9], [1, 2]),
      wall('p1', [4.5, 2], [4.5, 5.5], 'partition'), wall('p2', [1, 5.5], [4.5, 5.5], 'partition'),
      wall('p3', [6.5, 2], [6.5, 4.6], 'partition'), wall('p4', [4.5, 4.6], [6.5, 4.6], 'partition'),
    ]) tx.put('walls', w);
    tx.put('openings', door('depan', 'selatan', 3.5, 'pintu_panel_jati', 0.9, 2.1));
    tx.put('openings', door('kamar', 'p2', 2.6, 'pintu_panel_jati', 0.9, 2.1));
    tx.put('openings', door('mandi', 'p4', 1.1, 'pintu_kamar_mandi', 0.75, 2.05));
    for (const i of [
      item('ranjang', 'ranjang_queen_jati', 2.6, 3.3), item('kloset', 'kloset_duduk', 5, 2.45),
      item('shower', 'shower_set', 6, 2.075, 0, 0.9, { wall: 'utara' }),
      item('kompor', 'kabinet_kompor_80', 7.6, 2.7, -Math.PI / 2), item('kulkas', 'kulkas_2pintu', 7.55, 3.8, -Math.PI / 2),
      item('meja', 'meja_makan_4', 6.9, 5.9), item('kursi1', 'kursi_makan_jati', 6.55, 6.65), item('kursi2', 'kursi_makan_jati', 7.25, 6.65),
      item('sofa', 'sofa_minimalis_2', 2.2, 8.4, Math.PI), item('rak', 'rak_tv_oak', 2.2, 5.85), item('tv', 'tv_layar_43', 2.2, 5.85, 0, 0.45, { parent: 'rak' }),
      item('mejakerja', 'meja_kerja', 7.2, 8.55, Math.PI), item('lampu', 'lampu_gantung_rotan', 4, 7, 0, 3),
      item('meteran', 'meteran_listrik', 6, 9.075, 0, 1.5, { wall: 'selatan' }),
      item('tandon', 'tandon_air', 8.4, 11, 0, -0.3), item('septic', 'septic_tank', 2.5, 11, 0, -0.3),
    ]) tx.put('items', i);
  });
  if (wired) store.transact('utilitas', (tx) => {
    for (const k of ['listrik', 'air', 'drainase', 'sanitasi'] as const) for (const r of autoRoute(store.doc as HouseDoc, lib, k)) tx.put('utilities', r);
  });
  return store;
}
