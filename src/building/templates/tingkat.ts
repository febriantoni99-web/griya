import type { HouseDoc, Lot } from '../../contracts';
import { EAST, Kit, NORTH, SOUTH, WEST, type Rect } from './kit';

/**
 * Dua lantai + basement + split-level: garasi 20 cm di bawah lantai 1, kamar utama di atasnya 90 cm di bawah lantai 2.
 * Bangunan utama x 0,8..9,2 z 3..11,8; sayap garasi x 5,4..9,2 z 11,8..17.
 */
export function rumahTingkat(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Teras Tingkat', lot), W = 'cat_putih', C = 'cat_krem', T = 'ubin_metro', S = 'batu_alam', BL = 'cat_biru_langit', L = { use: 'L', on: true };
  const stairHole: Rect = [7.2, 8.06, 9.12, 11.13], cellarHole: Rect = [7.2, 8.33, 9.12, 11.13];
  const hall: [number, number][] = [[5.4, 6.2], [7, 6.2], [7, 8], [9.275, 8], [9.275, 11.875], [5.4, 11.875]];

  /* ---- lantai 1 ---- */
  k.tall = 3.05;
  k.shell(W, [[0.8, 3, T], [5.4, 3, W], [9.2, 3, W], [9.2, 6.2, T], [9.2, 8, W], [9.2, 11.8, W], [5.4, 11.8, W], [0.8, 11.8, C], [0.8, 7.4, W]]);
  k.wall([0.8, 7.4], [5.4, 7.4], W, C); k.wall([5.4, 3], [5.4, 7.4], W); k.wall([5.4, 7.4], [5.4, 11.8], W, C);
  k.wall([5.4, 6.2], [7, 6.2], W); k.wall([7, 6.2], [9.2, 6.2], W, T); k.wall([7, 8], [9.2, 8], T, W); k.wall([7, 6.2], [7, 8], T, W);
  k.open('pintu_utama_ganda', 3.9, 11.8, NORTH).open('jendela_geser_alu', 1.95, 11.8, NORTH);
  k.open(null, 3.1, 7.4, NORTH, { w: 2, h: 2.4 }).open(null, 5.4, 9, WEST, { w: 1.5, h: 2.4 });
  k.open('jendela_geser_alu', 2.6, 3, SOUTH).open('pintu_panel_jati', 4.6, 3, SOUTH, { hinge: EAST }).open('jendela_jungkit_2', 7.9, 3, SOUTH);
  k.open('pintu_panel_jati', 5.98, 6.2, NORTH, { hinge: WEST }).open('pintu_kamar_mandi', 7, 7.4, EAST, { hinge: SOUTH }).open('jendela_bouven', 9.2, 6.65, WEST);
  k.open('pintu_panel_jati', 6.2, 11.8, NORTH, { hinge: WEST });
  k.foundation([0.8, 3, 9.2, 11.8], [[5.33, 6.13, 9.27, 11.87]]);
  k.floor('ubin_putih_60', [0.8, 3, 5.4, 11.8]).floor('parket_jati', [5.4, 3, 9.2, 6.2]).floor('ubin_abu_60', [7, 6.2, 9.2, 8]);
  k.slab('floor', hall, 'ubin_putih_60', 0, 0.15, [cellarHole]);
  k.ceiling([0.8, 3, 9.2, 11.8], 'plafon_gypsum', [stairHole]);
  k.stair('L1', 'U', 7.65, 10.85, 0, { turn: -1 }).railing([[7.14, 8.08], [7.14, 10.8]], 'kaca');
  // garasi
  const low = { kind: 'wall' as const, base: -0.2, height: 2.35 };
  k.wall([9.2, 11.8], [9.2, 17], W, W, low); k.wall([9.2, 17], [5.4, 17], S, W, low); k.wall([5.4, 17], [5.4, 11.8], S, W, low);
  k.open('pintu_garasi_lipat', 7.3, 17, NORTH).slab('floor', [5.325, 11.875, 9.275, 17.075], 'beton_halus', -0.2, 0.3);
  k.yard('mobil_keluarga', 7.45, 14.5, 0, { y: 0.1 });
  k.hang('lampu_gantung_rotan', 5.95, 13.6, { ...L, y: 2.13 });

  // ruang keluarga
  k.item('karpet_anyam', 2.3, 9.4, 90); k.item('sofa_jati_3', 3.52, 9.4, -90); k.item('meja_tamu_jati', 2.2, 9.4, 90);
  k.top('tv_layar_43', k.item('rak_tv_oak', 1.11, 9.4, 90), 0.5, 0, -0.08, 0, { use: 'L' });
  k.item('kursi_rotan', 2.2, 11.2, 180); k.item('lampu_lantai', 1.2, 11.35, 90, L); k.item('pot_monstera', 1.4, 7.95, 90); k.hang('lampu_gantung_rotan', 2.6, 9.6, L);
  // dapur dan makan
  k.item('kulkas_2pintu', 1.2, 3.42, 0, { use: 'L' }); k.top('rice_cooker', k.item('kabinet_bawah_60', 1.82, 3.385), 0.85, 0, 0, 0, { use: 'L' });
  k.item('kabinet_wastafel_80', 2.53, 3.385, 0, { use: 'AD' }); k.item('kabinet_kompor_80', 3.34, 3.385, 0, { use: 'L' });
  k.item('dispenser_galon', 1.06, 4.7, 90, { use: 'L' }); k.item('rak_buku', 1.035, 6.5, 90); k.item('meja_makan_4', 3.1, 5.6);
  for (const x of [2.78, 3.42]) { k.item('kursi_makan_jati', x, 5.06); k.item('kursi_makan_jati', x, 6.14, 180); }
  k.hang('lampu_gantung_rotan', 3.1, 5.6, L);
  // kamar tamu, kamar mandi, hall
  k.item('ranjang_queen_jati', 8.03, 4.61, -90); k.item('lemari_2pintu', 5.75, 4.2, 90); k.hang('lampu_gantung_rotan', 6.6, 4.6, L);
  k.item('kloset_duduk', 7.85, 6.61, 0, { use: 'AS' }); k.mount('shower_set', 8.68, 6.4, 0.65, { use: 'AD' });
  k.mount('wastafel_dinding', 9, 7.55, 0.42, { use: 'AD' }); k.mount('cermin_dinding', 9, 7.55, 1.05); k.hang('lampu_gantung_rotan', 8.1, 7.2, L);
  k.hang('lampu_gantung_rotan', 6.2, 9.6, L);

  // halaman
  k.ground('deck', [0.725, 11.875, 5.325, 13.6], 'ubin_tegel_kunci', 0.28, 0.3).ground('path', [3.2, 13.6, 4.6, 13.95], S, 0.15, 0.15);
  k.column(1, 13.42, 3.05, S, 0.22).column(5.14, 13.42, 3.05, S, 0.22);
  k.item('kursi_rotan', 1.7, 12.4, 0, { y: -0.02 });
  k.ground('path', [3.3, 13.95, 4.5, 20], S, 0.03).ground('path', [5.3, 17.08, 9.4, 20], 'paving', 0.05);
  k.ground('lawn', [0.1, 11.88, 3.3, 19.87], 'rumput', 0.02).ground('lawn', [0.1, 0.1, 9.9, 2.92], 'rumput', 0.02).ground('path', [0.1, 2.92, 0.72, 11.88], 'koral', 0.02);
  k.ground('path', [4.05, 2.55, 5.15, 2.925], S, 0.15, 0.15);
  k.fence([[0.05, 19.92], [0.05, 0.05], [9.95, 0.05], [9.95, 19.92]], 2, C);
  k.fence([[0.05, 19.92], [3.3, 19.92]], 1.2, S).fence([[4.5, 19.92], [5.7, 19.92]], 1.2, S).fence([[8.9, 19.92], [9.95, 19.92]], 1.2, S);
  k.yard('gerbang_geser_3m', 7.3, 19.8, 180); k.yard('pohon_mangga', 2.1, 16.8); k.yard('palem_kuning', 1.7, 1.3);
  k.yard('lampu_taman', 3.05, 19.2, 0, L); k.yard('lampu_taman', 4.85, 14.6, 0, L);
  k.yard('perdu_pucuk_merah', 0.6, 19.4, 180); k.yard('perdu_pucuk_merah', 1.6, 19.4, 180); k.yard('bangku_taman', 4.4, 0.6);
  const tank = k.yard('tandon_air', 9.1, 0.95), septic = k.yard('septic_tank', 7.1, 1.2), meter = k.mount('meteran_listrik', 5, 12, 1.5);

  /* ---- basement ---- */
  k.addLevel('B', -1, 'Basement', -2.5, 2.6);
  k.tall = 2.65;
  k.shell('beton_halus', [[5.4, 6.2, 'beton_halus'], [9.2, 6.2, C], [9.2, 11.8, C], [5.4, 11.8, C]]);
  k.foundation([5.4, 6.2, 9.2, 11.8]).floor('teraso', [5.4, 6.2, 9.2, 11.8]);
  k.stair('L0', 'U', 7.65, 10.85, 0, { turn: -1, mat: 'beton_halus' });
  k.item('sofa_minimalis_2', 5.92, 9.3, 90); k.item('meja_kerja', 6.65, 6.585); k.item('kursi_kerja', 6.485, 7.19, 180); k.item('rak_buku', 8.4, 6.435);
  k.hang('lampu_gantung_rotan', 6.4, 8, L);

  /* ---- lantai antara: kamar utama ---- */
  k.addLevel('LM', 1, 'Lantai antara', 2.6, 3);
  k.tall = null;
  // sisi belakang: pelapis setinggi 1,6 m di muka dinding utama, terbuka di tempat tangga menembus ke lantai 2
  k.wall([5.4, 11.83], [9.2, 11.83], W, W, { kind: 'wall', thickness: 0.13, height: 1.6 });
  k.wall([9.2, 11.83], [9.2, 17], W, W, { kind: 'wall' }); k.wall([9.2, 17], [5.4, 17], S, W, { kind: 'wall' }); k.wall([5.4, 17], [5.4, 11.83], S, W, { kind: 'wall' });
  k.open(null, 6.2, 11.83, NORTH, { h: 1.6 });                       // tanpa ambang: di baliknya dinding lantai 1, dan nav.ts menutup lubang berambang
  k.open('pintu_geser_kaca', 6.7, 17, NORTH).open('jendela_jungkit_2', 9.2, 14.9, WEST, { sill: 1.3 }).open('jendela_jungkit_2', 5.4, 14.6, EAST);
  k.slab('floor', [5.325, 11.875, 9.275, 17.075], 'parket_jati').slab('deck', [5.325, 17.075, 9.275, 18.3], 'dek_kayu', -0.02, 0.13);
  k.railing([[5.4, 17.1], [5.4, 18.22], [9.2, 18.22], [9.2, 17.1]]);
  k.ceiling([5.4, 11.875, 9.2, 17]).roof('gable', [5.325, 11.9, 9.275, 17.075], 'genteng_beton', { pitch: 25, overhang: 0.5, ridge: Math.PI / 2, offset: 3.02 });
  k.stair('L1', 'straight', 6.2, 12.98, 0);
  k.item('ranjang_queen_jati', 8.02, 14.9, -90); k.item('nakas_jati', 8.89, 13.73, -90); k.item('nakas_jati', 8.89, 16.07, -90); k.item('lemari_2pintu', 8.3, 12.2);
  k.mount('ac_split', 5.6, 16.2, 2.2, { use: 'L' }); k.hang('lampu_gantung_rotan', 6.6, 14.9, L);
  k.item('kursi_rotan', 8.7, 17.66, -90, { y: -0.02 });

  /* ---- lantai 2 ---- */
  k.addLevel('L1', 2, 'Lantai 2', 3.5, 3);
  k.shell(W, [[0.8, 3, BL], [5.4, 3, W], [9.2, 3, W], [9.2, 6.2, T], [9.2, 8, W], [9.2, 11.8, W], [5.4, 11.8, C], [0.8, 11.8, C], [0.8, 7.4, BL]]);
  k.wall([0.8, 7.4], [5.4, 7.4], BL, C); k.wall([5.4, 3], [5.4, 7.4], W, BL); k.wall([5.4, 7.4], [5.4, 11.8], W, C);
  k.wall([5.4, 6.2], [7, 6.2], W); k.wall([7, 6.2], [9.2, 6.2], W, T); k.wall([7, 8], [9.2, 8], T, W); k.wall([7, 6.2], [7, 8], T, W);
  k.open('pintu_panel_jati', 6.2, 11.8, NORTH, { hinge: WEST }).open('pintu_geser_kaca', 3.2, 11.8, NORTH).open('jendela_jungkit_2', 0.8, 9.5, EAST, { sill: 1.3 });
  k.open('jendela_geser_alu', 2.4, 3, SOUTH, { sill: 1.1 }).open('jendela_geser_alu', 7.5, 3, SOUTH, { sill: 1.1 }).open('jendela_bouven', 9.2, 6.65, WEST).open('jendela_kaca_mati', 9.2, 9.6, WEST);
  k.open('pintu_panel_jati', 5.4, 8.62, WEST, { hinge: NORTH }).open('pintu_panel_jati', 5.4, 6.8, WEST, { hinge: SOUTH });
  k.open('pintu_panel_jati', 6.2, 6.2, NORTH, { hinge: WEST }).open('pintu_kamar_mandi', 7, 7.4, EAST, { hinge: SOUTH });
  k.floor('parket_jati', [0.8, 3, 5.4, 11.8]).floor('parket_jati', [5.4, 3, 9.2, 6.2]).floor('ubin_abu_60', [7, 6.2, 9.2, 8]);
  k.slab('floor', hall, 'parket_jati', 0, 0.15, [stairHole]);
  k.slab('deck', [0.725, 11.875, 5.325, 13.6], 'dek_kayu', -0.02, 0.13).railing([[0.8, 11.9], [0.8, 13.52], [5.25, 13.52], [5.25, 11.9]]);
  k.railing([[7.14, 8.08], [7.14, 11.18], [8.13, 11.18]], 'kaca');
  k.ceiling([0.8, 3, 9.2, 11.8]).roof('hip', [0.725, 2.925, 9.275, 11.875], 'genteng_beton', { pitch: 28, overhang: 0.6 });
  // kamar depan
  k.item('ranjang_queen_jati', 1.98, 9.5, 90); k.item('nakas_jati', 1.11, 8.33, 90); k.item('nakas_jati', 1.11, 10.67, 90); k.item('lemari_2pintu', 3.8, 7.78); k.hang('lampu_gantung_rotan', 3.6, 9.8, L);
  // kamar anak berdua
  k.item('ranjang_single', 1.47, 4.15); k.item('ranjang_single', 3.35, 4.15); k.item('meja_kerja', 1.65, 7.035, 180); k.item('kursi_kerja', 1.815, 6.43);
  k.item('lemari_2pintu', 3.65, 7.02, 180); k.hang('lampu_gantung_rotan', 2.6, 5.8, L);
  // ruang kerja
  k.item('meja_kerja', 7.6, 3.385); k.item('kursi_kerja', 7.435, 3.99, 180); k.item('sofa_minimalis_2', 8.68, 5.1, -90); k.item('rak_buku', 5.62, 4.3, 90); k.hang('lampu_gantung_rotan', 6.8, 4.8, L);
  // kamar mandi, hall, balkon
  k.item('kloset_duduk', 7.85, 6.61, 0, { use: 'AS' }); k.mount('shower_set', 8.68, 6.4, 0.65, { use: 'AD' }); k.mount('wastafel_dinding', 9, 7.55, 0.42, { use: 'AD' });
  k.hang('lampu_gantung_rotan', 8.1, 7.2, L); k.hang('lampu_gantung_rotan', 6.2, 9.6, L);
  k.item('kursi_rotan', 1.5, 12.6, 90, { y: -0.02 }); k.item('pot_monstera', 4.6, 12.9, -90, { y: -0.02 });
  return k.connect(meter, tank, septic);
}
