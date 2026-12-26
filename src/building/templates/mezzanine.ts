import type { HouseDoc, Lot } from '../../contracts';
import { EAST, Kit, NORTH, SOUTH, WEST } from './kit';

/** Loft industrial: ruang keluarga setinggi 5,6 m, mezzanine kamar tidur di atas dapur, tangga baja di dinding kiri. */
export function rumahMezzanine(lot: Lot): HouseDoc {
  const k = new Kit('Loft Bata', lot, { elevation: 0.3, height: 2.75 }), B = 'bata_merah', P = 'bata_putih', T = 'ubin_abu_60', G = 'cat_arang', L = { use: 'L', on: true };

  k.tall = 5.6;
  k.shell(B, [[1.2, 2.2, P], [5.4, 2.2, T], [7.6, 2.2, T], [7.6, 4.1, B], [7.6, 10.6, P], [1.2, 10.6, B]]);
  k.tall = 2.85;
  k.wall([5.4, 4.1], [7.6, 4.1], T, G); k.wall([5.4, 2.2], [5.4, 4.1], T, G);
  k.open('pintu_utama_ganda', 3.4, 10.6, NORTH).open('pintu_panel_jati', 1.2, 4.3, EAST, { hinge: NORTH }).open('pintu_kamar_mandi', 5.95, 4.1, NORTH, { hinge: WEST });
  for (const x of [5.2, 6.5]) k.open('jendela_kaca_mati', x, 10.6, NORTH);
  for (const x of [2.1, 3.4, 5.2, 6.5]) k.open('jendela_kaca_mati', x, 10.6, NORTH, { sill: 3.2 });
  k.open('jendela_geser_alu', 2.95, 2.2, SOUTH).open('jendela_jungkit_2', 3.75, 2.2, SOUTH, { sill: 4.3 }).open('jendela_jungkit_2', 1.2, 3, EAST, { sill: 3.9 });
  for (const s of [1.95, 4.95]) k.open('jendela_bouven', 7.6, 2.75, WEST, { sill: s });
  k.open('jendela_jungkit_2', 7.6, 5.1, WEST).open('jendela_jungkit_2', 7.6, 5.1, WEST, { sill: 3.9 });
  k.foundation([1.2, 2.2, 7.6, 10.6]);
  k.floor('beton_ekspos', [1.2, 2.2, 5.4, 10.6]).floor('beton_ekspos', [5.4, 4.1, 7.6, 10.6]).floor(T, [5.4, 2.2, 7.6, 4.1]);
  k.stair('M', 'straight', 1.74, 9.85, 0, { run: 0.25, open: true, mat: 'kayu_walnut', matSide: 'baja_hitam' });
  k.beam([1.2, 6.02], [7.6, 6.02], 2.85, 'baja_hitam', 0.12, 0.2).column(5.4, 6.02, 2.65, 'baja_hitam', 0.14);

  // dapur dan makan di bawah mezzanine
  k.item('kulkas_2pintu', 1.61, 2.62, 0, { use: 'L' });
  k.top('rice_cooker', k.item('kabinet_bawah_60', 2.23, 2.585), 0.85, 0, 0, 0, { use: 'L' });
  k.item('kabinet_wastafel_80', 2.94, 2.585, 0, { use: 'AD' }); k.item('kabinet_kompor_80', 3.75, 2.585, 0, { use: 'L' }); k.item('kabinet_bawah_60', 4.46, 2.585);
  k.item('meja_makan_4', 3.5, 4.75);
  for (const x of [3.18, 3.82]) { k.item('kursi_makan_jati', x, 4.21); k.item('kursi_makan_jati', x, 5.29, 180); }
  k.hang('lampu_gantung_rotan', 3.5, 4.75, L);
  k.item('rak_buku', 5.18, 3.45, -90); k.item('dispenser_galon', 7, 4.33, 0, { use: 'L' });
  // kamar mandi
  k.item('kloset_duduk', 5.85, 2.635, 0, { use: 'AS' }); k.mount('shower_set', 7, 2.4, 0.65, { use: 'AD' });
  k.mount('wastafel_dinding', 7.4, 3.65, 0.42, { use: 'AD' }); k.mount('cermin_dinding', 7.4, 3.65, 1.05);
  k.hang('lampu_gantung_rotan', 6.5, 3.2, L);
  // ruang keluarga tinggi
  k.item('karpet_anyam', 5.6, 8.3, 90); k.item('sofa_jati_3', 4.52, 8.3, 90); k.item('meja_tamu_jati', 6.12, 8.3, 90);
  k.top('tv_layar_43', k.item('rak_tv_oak', 7.285, 8.3, -90), 0.5, 0, -0.08, 0, { use: 'L' });
  k.item('kursi_rotan', 5.7, 9.95, 180); k.item('lampu_lantai', 4.6, 10.15, 180, L); k.item('pot_monstera', 7, 10, -90);
  k.hang('lampu_gantung_rotan', 4.8, 8.3, { ...L, y: 5.6 });

  /* ---- halaman ---- */
  k.ground('deck', [2.4, 10.675, 4.4, 11.9], 'dek_kayu', 0.28, 0.28).ground('path', [2.4, 11.9, 4.4, 12.25], 'beton_ekspos', 0.15, 0.15);
  k.roof('flat', [2.4, 10.68, 4.4, 11.9], 'atap_spandek', { offset: 2.55, overhang: 0, pitch: 0, thickness: 0.06, matUnder: 'baja_hitam' });
  k.column(2.5, 11.78, 2.55, 'baja_hitam', 0.1).column(4.3, 11.78, 2.55, 'baja_hitam', 0.1);
  k.ground('path', [2.75, 12.25, 4.05, 15], 'beton_ekspos', 0.03).ground('path', [4.55, 10.68, 7.9, 15], 'koral', 0.02).ground('lawn', [0.1, 10.68, 2.4, 14.87], 'rumput', 0.02);
  k.ground('lawn', [0.1, 0.1, 7.9, 2.12], 'rumput', 0.02).ground('path', [0.1, 2.12, 1.12, 10.68], 'koral', 0.02).ground('path', [0.75, 3.85, 1.125, 4.75], 'beton_ekspos', 0.15, 0.15);
  k.fence([[0.05, 14.92], [0.05, 0.05], [7.95, 0.05], [7.95, 14.92]], 1.8, B);
  k.fence([[0.05, 14.92], [2.75, 14.92]], 1.2, B).fence([[4.05, 14.92], [4.6, 14.92]], 1.2, B);
  k.yard('gerbang_geser_3m', 6.2, 14.8, 180); k.yard('motor_bebek', 6.2, 12.4); k.yard('palem_kuning', 1.7, 13.1);
  k.yard('perdu_pucuk_merah', 0.6, 14.4, 180); k.yard('lampu_taman', 2.35, 14.4, 0, L); k.yard('bangku_taman', 2.2, 0.5);
  const tank = k.yard('tandon_air', 7.15, 0.85), septic = k.yard('septic_tank', 5.1, 1);
  const meter = k.mount('meteran_listrik', 4.5, 10.8, 1.5);

  /* ---- mezzanine ---- */
  k.addLevel('M', 1, 'Mezzanine', 3.3, 2.6);
  k.tall = null;
  k.wall([5.4, 4.1], [7.6, 4.1], T, G); k.wall([5.4, 2.2], [5.4, 4.1], T, G);
  k.open('pintu_kamar_mandi', 5.4, 3.55, EAST, { hinge: SOUTH });
  k.slab('floor', [1.275, 2.275, 5.4, 6.1], 'kayu_pinus', 0, 0.15, [], 'baja_hitam').slab('floor', [5.4, 4.1, 7.525, 6.1], 'kayu_pinus', 0, 0.15, [], 'baja_hitam');
  k.slab('floor', [5.4, 2.275, 7.525, 4.1], T);
  k.railing([[2.24, 6.06], [7.5, 6.06]]);
  k.roof('gable', [1.125, 2.125, 7.675, 10.675], 'atap_spandek', { pitch: 20, ridge: Math.PI / 2, matUnder: 'kayu_pinus' });
  k.item('ranjang_queen_jati', 3.75, 3.375); k.item('nakas_jati', 2.57, 2.5); k.item('nakas_jati', 4.93, 2.5); k.item('lemari_2pintu', 1.6, 4.6, 90);
  k.item('meja_kerja', 6.85, 4.46); k.item('kursi_kerja', 6.685, 5.08, 180);
  k.item('kloset_duduk', 6.35, 2.635, 0, { use: 'AS' }); k.mount('wastafel_dinding', 7.4, 3.65, 0.42, { use: 'AD' }); k.mount('shower_set', 7.08, 2.4, 0.65, { use: 'AD' });
  k.hang('lampu_gantung_rotan', 2.6, 4.9, L); k.hang('lampu_gantung_rotan', 6.4, 3.2, L);
  return k.connect(meter, tank, septic);
}
