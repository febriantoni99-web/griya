import type { HouseDoc, Lot } from '../../contracts';
import { EAST, Kit, NORTH, SOUTH, WEST } from './kit';

/** Rumah dempet dua lantai selebar 3,3 m. Tangga lurus di dinding kiri, void cahaya di atas ruang makan, taman kering di belakang. */
export function rumahSempit(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Lorong Cahaya', lot), W = 'cat_putih', T = 'ubin_metro', L = { use: 'L', on: true };
  const x0 = 0.075, x1 = 3.225;

  /* ---- lantai 1 ---- */
  k.tall = 3.05;
  k.shell([W, W, W, W, 'bata_putih', W], [[x0, 1.5, W], [x1, 1.5, W], [x1, 4.5, T], [x1, 6.3, W], [x1, 12, 'cat_hijau_sage'], [x0, 12, W]]);
  k.wall([1.9, 4.5], [x1, 4.5], W, T); k.wall([1.9, 6.3], [x1, 6.3], T, W); k.wall([1.9, 4.5], [1.9, 6.3], T, W);
  k.open('pintu_panel_jati', 2.5, 12, NORTH, { hinge: EAST }).open('jendela_jungkit_2', 0.95, 12, NORTH);
  k.open('pintu_geser_kaca', 1.2, 1.5, SOUTH).open('pintu_kamar_mandi', 1.9, 5.42, EAST, { hinge: SOUTH });
  k.foundation([x0, 1.5, x1, 12]);
  k.floor('teraso', [x0, 1.5, x1, 12]);
  k.ceiling([x0, 1.5, x1, 12], 'plafon_gypsum', [[0.15, 4.6, 0.97, 8.61], [1.95, 6.35, 3.15, 8.3]]);
  k.stair('L1', 'straight', 0.56, 4.6, 180, { width: 0.8, run: 0.25, mat: 'kayu_oak' });
  for (const x of [0.2, 3.1]) { k.slab('foundation', [x - 0.13, 13.87, x + 0.13, 14.13], 'beton_halus', 0, 0.4); k.column(x, 14, 3.05, 'beton_ekspos', 0.18); }

  k.item('kulkas_2pintu', 2.8, 1.9, -90, { use: 'L' });
  k.top('rice_cooker', k.item('kabinet_bawah_60', 2.84, 2.525, -90), 0.85, 0, 0, 0, { use: 'L' });
  k.item('kabinet_wastafel_80', 2.84, 3.235, -90, { use: 'AD' }); k.item('kabinet_kompor_80', 2.84, 4.045, -90, { use: 'L' });
  k.mount('kabinet_atas_60', 3, 2.53, 1.45); k.mount('kabinet_atas_60', 3, 3.14, 1.45);
  k.item('dispenser_galon', 0.33, 3.1, 90, { use: 'L' });
  k.hang('lampu_gantung_rotan', 1.3, 3, L);
  k.item('kloset_duduk', 2.72, 4.91, 0, { use: 'AS' }); k.mount('shower_set', 3, 5.8, 0.65, { use: 'AD' });
  k.mount('wastafel_dinding', 2.25, 6.5, 0.42, { use: 'AD' }); k.mount('cermin_dinding', 2.25, 6.5, 1.05);
  k.item('meja_makan_4', 2.74, 7.95, 90);
  for (const z of [7.63, 8.27]) k.item('kursi_makan_jati', 2.2, z, 90);
  k.item('karpet_anyam', 1.95, 10, 90); k.item('sofa_minimalis_2', 0.582, 10, 90); k.item('meja_tamu_jati', 1.91, 10, 90);
  k.top('tv_layar_43', k.item('rak_tv_oak', 2.94, 10, -90), 0.5, 0, -0.087, 0, { use: 'L' });
  k.item('lampu_lantai', 0.46, 11.6, 90, L); k.hang('lampu_gantung_rotan', 1.7, 10.6, L);

  /* ---- halaman ---- */
  k.ground('path', [0.1, 0.1, 3.2, 1.42], 'koral', 0.02).ground('path', [0.25, 1.1, 1.8, 1.425], 'batu_alam', 0.15, 0.15);
  k.fence([[0.05, 1.42], [0.05, 0.05], [3.25, 0.05], [3.25, 1.42]], 2, W);
  k.ground('path', [0, 12.075, 3.3, 14.24], 'paving', 0.03).ground('path', [1.9, 12.075, 3.1, 12.45], 'batu_alam', 0.15, 0.15);
  k.yard('motor_bebek', 0.72, 13.05, 0, { y: 0.03 });
  const tank = k.yard('tandon_air', 2.55, 0.735), septic = k.yard('septic_tank', 2.45, 13.2, 90, { y: -0.1 });
  k.yard('perdu_pucuk_merah', 0.55, 0.55, 90);
  const meter = k.mount('meteran_listrik', 1.8, 12.2, 1.5);

  /* ---- lantai 2 ---- */
  k.tall = null;
  k.addLevel('L1', 1, 'Lantai 2', 3.5, 2.8);
  k.shell([W, W, W, W, 'kayu_jati', W], [[x0, 1.5, 'cat_biru_langit'], [x1, 1.5, W], [x1, 4.5, T], [x1, 6.3, W], [x1, 13.2, W], [x0, 13.2, W]]);
  k.wall([x0, 4.5], [1.9, 4.5], W); k.wall([1.9, 4.5], [x1, 4.5], W, T); k.wall([1.9, 6.3], [x1, 6.3], T, W); k.wall([1.9, 4.5], [1.9, 6.3], T, W);
  k.wall([x0, 9.4], [x1, 9.4], W);
  k.open('jendela_jungkit_2', 1.15, 1.5, SOUTH).open('pintu_panel_jati', 1.4, 4.5, NORTH, { hinge: EAST }).open('pintu_kamar_mandi', 1.9, 5.42, EAST, { hinge: SOUTH });
  k.open('pintu_panel_jati', 0.64, 9.4, SOUTH, { hinge: WEST }).open('pintu_geser_kaca', 1.4, 13.2, NORTH);
  k.floor('parket_jati', [x0, 1.5, x1, 4.5]).floor('ubin_abu_60', [1.9, 4.5, x1, 6.3]).floor('parket_jati', [x0, 9.4, x1, 13.2]);
  k.slab('floor', [[0, 4.5], [1.9, 4.5], [1.9, 6.3], [3.3, 6.3], [3.3, 9.4], [0, 9.4]], 'parket_jati', 0, 0.15, [[0.15, 4.6, 0.97, 8.61], [1.95, 6.35, 3.15, 8.3]]);
  k.slab('deck', [0.02, 13.275, 3.28, 14.12], 'dek_kayu', -0.02, 0.13);
  k.railing([[0.08, 13.28], [0.08, 14.07], [3.22, 14.07], [3.22, 13.28]]);
  k.railing([[1.01, 4.6], [1.01, 8.6]]).railing([[1.91, 6.36], [1.91, 8.34], [3.14, 8.34]], 'kaca');
  k.ceiling([x0, 1.5, x1, 6.3]).ceiling([x0, 8.4, x1, 13.2]);
  k.roof('flat', [0, 1.425, 3.3, 6.35], 'beton_halus', { overhang: 0, pitch: 0, offset: 2.82 });
  k.roof('flat', [0, 6.35, 3.3, 8.4], 'kaca_bening', { overhang: 0, pitch: 0, offset: 2.82, thickness: 0.05, matUnder: 'kaca_bening' });
  k.roof('shed', [0, 8.4, 3.3, 14.12], 'atap_spandek', { overhang: 0, pitch: 8, offset: 2.82, ridge: Math.PI / 2 });

  k.item('ranjang_single', 2.56, 2.65); k.item('meja_kerja', 0.47, 2.4, 90); k.item('kursi_kerja', 1.08, 2.565, -90); k.item('lemari_2pintu', 0.475, 3.86, 90);
  k.hang('lampu_gantung_rotan', 1.6, 3.2, L);
  k.item('kloset_duduk', 2.72, 4.91, 0, { use: 'AS' }); k.mount('shower_set', 3, 5.8, 0.65, { use: 'AD' }); k.hang('lampu_gantung_rotan', 2.4, 5.5, L);
  k.item('ranjang_queen_jati', 2.05, 11.655, -90); k.item('nakas_jati', 2.92, 12.87, -90); k.item('lemari_2pintu', 2.82, 10.05, -90);
  k.mount('ac_split', 0.3, 11.7, 2.2, { use: 'L' }); k.hang('lampu_gantung_rotan', 1.2, 10.6, L);
  k.item('kursi_rotan', 2.72, 13.68, -90, { y: -0.02 }); k.item('pot_monstera', 0.45, 13.7, 90, { y: -0.02 });
  return k.connect(meter, tank, septic);
}
