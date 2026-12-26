import type { HouseDoc, Lot } from '../../contracts';
import { EAST, Kit, NORTH, SOUTH, WEST } from './kit';

/** Tipe 53, satu lantai, tropis minimalis: x 1,2..7,6 dan z 1,65..10,1; lorong samping kiri 1 m menuju halaman belakang. */
export function rumahAwal(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Mangga', lot), W = 'cat_putih', T = 'ubin_metro';
  const out = 'cat_krem', stone = 'batu_alam';

  // dinding luar (searah jarum jam) dan sekat
  k.shell([out, out, out, out, out, out, stone, out, out], [
    [1.2, 1.65, T], [4.4, 1.65, W], [7.6, 1.65, W], [7.6, 4.8, T], [7.6, 6.3, W], [7.6, 10.1, W], [4.4, 10.1, W], [1.2, 10.1, W], [1.2, 7, T],
  ]);
  k.wall([1.2, 7], [4.4, 7], W);
  k.wall([4.4, 1.65], [4.4, 4.8], 'cat_hijau_sage', W);
  k.wall([4.4, 6.3], [4.4, 7], W); k.wall([4.4, 7], [4.4, 10.1], W);
  k.wall([4.4, 4.8], [5.6, 4.8], W); k.wall([5.6, 4.8], [7.6, 4.8], W, T);
  k.wall([4.4, 6.3], [5.6, 6.3], W); k.wall([5.6, 6.3], [7.6, 6.3], T, 'cat_hijau_sage');
  k.wall([5.6, 4.8], [5.6, 6.3], T, W);
  k.open('pintu_utama_ganda', 3.4, 10.1, NORTH).open('jendela_kaca_mati', 1.95, 10.1, NORTH);
  k.open('jendela_jungkit_2', 6, 10.1, NORTH, { sill: 1.1 });
  k.open('jendela_jungkit_2', 2.35, 1.65, SOUTH).open('pintu_panel_jati', 3.4, 1.65, SOUTH, { hinge: EAST });
  k.open('jendela_jungkit_2', 6.8, 1.65, SOUTH, { sill: 1.1 }).open('jendela_bouven', 7.6, 5.9, WEST);
  k.open(null, 3.1, 7, NORTH, { w: 1.6, h: 2.4 });
  k.open('pintu_panel_jati', 5, 6.3, SOUTH, { hinge: WEST }).open('pintu_panel_jati', 5, 4.8, NORTH, { hinge: WEST });
  k.open('pintu_kamar_mandi', 5.6, 5.8, EAST, { hinge: SOUTH });

  // lantai, plafon, atap
  k.foundation([1.2, 1.65, 7.6, 10.1]);
  k.floor('ubin_putih_60', [1.2, 1.65, 4.4, 10.1]).floor('ubin_putih_60', [4.4, 4.8, 5.6, 6.3]).floor('ubin_abu_60', [5.6, 4.8, 7.6, 6.3]);
  k.floor('parket_jati', [4.4, 1.65, 7.6, 4.8]).floor('parket_jati', [4.4, 6.3, 7.6, 10.1]);
  k.ceiling([1.2, 1.65, 7.6, 10.1]);
  k.roof('hip', [1.125, 1.575, 7.675, 10.175], 'genteng_tanah', { pitch: 32 });

  // teras, carport, halaman
  k.ground('deck', [1.125, 10.175, 4.4, 11.3], 'ubin_tegel_kunci', 0.28, 0.3).ground('path', [2.75, 11.3, 4.05, 11.65], 'batu_alam', 0.15, 0.15);
  k.roof('flat', [1.125, 10.18, 4.4, 11.3], 'beton_halus', { offset: 2.62, overhang: 0.12, pitch: 0 });
  k.column(1.3, 11.15, 2.62, 'batu_alam', 0.2).column(4.25, 11.15, 2.62, 'batu_alam', 0.2);
  k.ground('lawn', [0.1, 10.18, 2.75, 14.87], 'rumput', 0.02).ground('path', [2.75, 11.65, 4.05, 15], 'batu_alam', 0.03);
  k.ground('path', [4.45, 10.18, 7.9, 15], 'paving', 0.03).ground('lawn', [4.05, 11.3, 4.45, 14.87], 'rumput', 0.02);
  k.roof('flat', [4.6, 10.18, 7.75, 14.4], 'atap_spandek', { offset: 2.35, overhang: 0, pitch: 0, thickness: 0.06, matUnder: 'baja_hitam' });
  for (const x of [4.72, 7.62]) { k.slab('foundation', [x - 0.14, 14.1, x + 0.14, 14.38], 'beton_halus', 0, 0.4); k.column(x, 14.24, 2.35, 'baja_hitam', 0.1); }
  k.beam([4.72, 14.24], [7.62, 14.24], 2.35, 'baja_hitam', 0.08, 0.14);
  k.ground('lawn', [0.1, 0.1, 7.9, 1.57], 'rumput', 0.02).ground('path', [0.1, 1.57, 1.12, 10.18], 'koral', 0.02);
  k.ground('path', [2.85, 1.22, 3.95, 1.575], 'batu_alam', 0.15, 0.15);
  k.fence([[0.05, 14.92], [0.05, 0.05], [7.95, 0.05], [7.95, 14.92]], 1.8, 'cat_krem');
  k.fence([[0.05, 14.92], [2.75, 14.92]], 1.2, 'batu_alam').fence([[4.05, 14.92], [4.6, 14.92]], 1.2, 'batu_alam');

  // ruang keluarga
  const L = { use: 'L', on: true };
  k.item('karpet_anyam', 2.98, 8.2, 90);
  k.item('sofa_minimalis_2', 1.72, 8.2, 90);
  k.item('meja_tamu_jati', 3.03, 8.2, 90);
  k.top('tv_layar_43', k.item('rak_tv_oak', 4.115, 8.2, -90), 0.5, 0, -0.08, 0, { use: 'L' });
  k.item('lampu_lantai', 1.56, 9.58, 135, L);
  k.hang('lampu_gantung_rotan', 2.9, 8.4, L);
  // dapur dan makan
  const counter = k.item('kabinet_bawah_60', 1.585, 2.04, 90);
  k.top('rice_cooker', counter, 0.85, 0, 0, 0, { use: 'L' });
  k.item('kabinet_wastafel_80', 1.585, 2.745, 90, { use: 'AD' });
  k.item('kabinet_kompor_80', 1.585, 3.55, 90, { use: 'L' });
  k.item('kulkas_2pintu', 1.625, 4.28, 90, { use: 'L' });
  k.mount('kabinet_atas_60', 1.4, 2.65, 1.45); k.mount('kabinet_atas_60', 1.4, 3.26, 1.45);
  k.item('dispenser_galon', 4.17, 3, -90, { use: 'L' });
  k.item('rak_buku', 4.19, 4.1, -90);
  k.item('meja_makan_4', 2.66, 5.75, 90);
  for (const z of [5.43, 6.07]) { k.item('kursi_makan_jati', 2.12, z, 90); k.item('kursi_makan_jati', 3.2, z, -90); }
  k.hang('lampu_gantung_rotan', 2.66, 5.75, L);
  // kamar utama
  k.item('ranjang_queen_jati', 6, 8.93, 180);
  k.item('nakas_jati', 7.2, 9.8, 180); k.item('nakas_jati', 4.8, 9.8, 180);
  k.item('lemari_2pintu', 6.9, 6.66, 0);
  k.mount('ac_split', 7.4, 8.3, 2.25, { use: 'L' });
  k.hang('lampu_gantung_rotan', 6, 7.4, L);
  // kamar anak
  k.item('ranjang_single', 5.01, 2.79, 0);
  k.item('meja_kerja', 6.85, 2.035, 0); k.item('kursi_kerja', 6.685, 2.65, 180);
  k.item('lemari_2pintu', 6.93, 4.44, 180);
  k.hang('lampu_gantung_rotan', 6.2, 3.3, L);
  // kamar mandi
  k.item('kloset_duduk', 6.26, 5.205, 0, { use: 'AS' });
  k.mount('wastafel_dinding', 7.4, 5.18, 0.42, { use: 'AD' }); k.mount('cermin_dinding', 7.4, 5.18, 1.05);
  k.mount('shower_set', 7.08, 6.1, 0.65, { use: 'AD' });
  k.hang('lampu_gantung_rotan', 6.6, 5.7, L);
  // luar
  k.item('kursi_rotan', 1.95, 10.62, 0, { y: -0.02 });
  k.yard('pot_monstera', 4.92, 10.6, 0, { y: 0.03 });
  k.yard('pohon_mangga', 1.9, 12.98); k.yard('perdu_pucuk_merah', 0.55, 14.4, 180); k.yard('perdu_pucuk_merah', 1.45, 14.4, 180);
  k.yard('lampu_taman', 2.45, 14.4, 0, L);
  k.yard('mobil_keluarga', 6.2, 12.45); k.yard('gerbang_geser_3m', 6.2, 14.8, 180);
  k.yard('bangku_taman', 2, 0.48); k.yard('perdu_pucuk_merah', 0.55, 0.55);
  const tank = k.yard('tandon_air', 7.15, 0.78), septic = k.yard('septic_tank', 5.2, 0.78);
  return k.connect(k.mount('meteran_listrik', 4.75, 10.3, 1.5), tank, septic);
}
