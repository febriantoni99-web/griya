/** Rumah warga masa kota: kopel dua muka, modern tropis, dan vila. */
import type { HouseDoc, Lot } from '../../contracts';
import { EAST, Kit, NORTH, SOUTH, WEST, type Rect } from '../../building/templates/kit';
import { LAMPU as L, buka, dapur, halaman, makan, pagar, ranjang } from './alat';

/** Lubang tangga U (lebar 0,9 m, naik 3,2 m, belok kanan) dengan anak tangga pertama di (x, z). */
const lubang = (x: number, z: number): Rect => [x - 0.45, z - 2.79, x + 1.47, z + 0.28];

/** Rumah kopel: dua keluarga di bawah satu atap pelana, masing-masing dengan teras bergewel dan warna sendiri. x 2,4..13,6 z 3..9,8. */
export function wargaTeras(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Teras Dua Muka', lot, { elevation: 0.35, height: 2.9 }), W = 'cat_putih', T = 'ubin_metro', A = 'cat_terakota', H = 'cat_hijau_sage';
  k.shell([A, A, H, H, H, H, H, H, A, A, A, A], [[2.4, 3, T], [4.6, 3, W], [8, 3, W], [11.4, 3, T], [13.6, 3, T], [13.6, 5, W], [13.6, 9.8, W], [10.6, 9.8, W], [8, 9.8, W], [5.4, 9.8, W], [2.4, 9.8, W], [2.4, 5, T]]);
  k.wall([8, 3], [8, 9.8], W, W, { kind: 'wall' });
  for (const s of [1, -1]) {                                            // unit kiri, lalu cerminnya di kanan
    const X = (x: number) => (s > 0 ? x : 16 - x), IN = s > 0 ? EAST : WEST, OUT = s > 0 ? WEST : EAST, d = (deg: number) => deg * s;
    k.wall([X(2.4), 5], [X(4.6), 5], T, W); k.wall([X(4.6), 3], [X(4.6), 5], s > 0 ? W : T, s > 0 ? T : W); k.wall([X(2.4), 6.4], [X(5.4), 6.4], W); k.wall([X(5.4), 6.4], [X(5.4), 9.8], W);
    k.open('pintu_panel_jati', X(6.1), 9.8, NORTH, { hinge: OUT }); k.open('jendela_kaca_mati', X(7.25), 9.8, NORTH, { sill: 0.6 }); buka(k, 'jendela_lengkung', X(3.9), 9.8, NORTH);
    buka(k, 'jendela_sorong_tegak', X(2.4), 8, IN); k.open('jendela_bouven', X(3.9), 3, SOUTH); k.open('jendela_jungkit_2', X(6.7), 3, SOUTH, { sill: 1.1 });
    k.open('pintu_kamar_mandi', X(4.6), 4.45, OUT, { hinge: SOUTH }); k.open('pintu_panel_jati', X(5.4), 7.1, OUT, { hinge: NORTH });
    const r = (a: number, z0: number, b: number, z1: number): Rect => [Math.min(X(a), X(b)), z0, Math.max(X(a), X(b)), z1];
    k.floor('ubin_abu_60', r(2.4, 3, 4.6, 5)).floor('ubin_tegel_kunci', r(4.6, 3, 8, 5)).floor('ubin_tegel_kunci', r(2.4, 5, 8, 9.8));
    // teras bergewel
    k.ground('deck', r(4.9, 9.875, 7.7, 11.9), 'ubin_tegel_kunci', 0.33, 0.32).ground('path', r(5.4, 11.9, 6.8, 12.25), 'batu_alam', 0.17, 0.17).ground('path', r(5.4, 12.25, 6.8, 15.8), 'batu_alam', 0.03);
    k.roof('gable', r(4.9, 9.88, 7.7, 11.9), 'genteng_beton', { offset: 2.5, pitch: 34, overhang: 0.25, ridge: Math.PI / 2, matUnder: W });
    for (const x of [5.05, 7.55]) k.column(X(x), 11.72, 2.5, W, 0.2);
    k.beam([X(5.05), 11.72], [X(7.55), 11.72], 2.5, W, 0.16, 0.2);
    // isi
    k.item('kloset_duduk', X(3.9), 3.42, 0, { use: 'AS' }); k.mount('shower_set', X(2.95), 3.2, 0.65, { use: 'AD' }); k.mount('wastafel_dinding', X(2.6), 4.4, 0.42, { use: 'AD' }); k.hang('lampu_gantung_rotan', X(3.4), 4.2, L);
    k.item('kabinet_wastafel_80', X(6.2), 3.385, 0, { use: 'AD' }); k.item('kabinet_kompor_80', X(7.02), 3.385, 0, { use: 'L' }); k.item('kulkas_1pintu', X(5.3), 3.37, 0, { use: 'L' });
    k.item('sofa_minimalis_2', X(7.48), 7.6, d(-90)); k.item('meja_tamu_jati', X(6.02), 7.9, 90); k.hang('lampu_gantung_rotan', X(6.6), 6, L);
    k.item('ranjang_single', X(3.1), 7.6); k.item('lemari_2pintu', X(4.7), 9.35, 180); k.hang('lampu_gantung_rotan', X(4.2), 8, L);
    k.item('kursi_rotan', X(7.1), 10.5, 0, { y: -0.02 });
  }
  k.foundation([2.4, 3, 13.6, 9.8]).ceiling([2.4, 3, 8, 9.8]).ceiling([8, 3, 13.6, 9.8]);
  k.roof('gable', [2.325, 2.925, 13.675, 9.875], 'genteng_beton', { pitch: 34, overhang: 0.55, matUnder: W });
  k.ground('path', [1.2, 12.4, 3.8, 15.8], 'paving', 0.03).ground('path', [12.2, 12.4, 14.8, 15.8], 'paving', 0.03);
  halaman(k);
  pagar(k, [[1.1, 3.9], [5.3, 6.9], [9.1, 10.7], [12.1, 14.9]], 1.1, W, 0.7);
  k.yard('motor_bebek', 2.5, 13.6, 0, { y: 0.03 }); k.yard('motor_bebek', 13.5, 13.6, 0, { y: 0.03 });
  k.yard('pohon_kamboja', 1.9, 1.9); k.yard('palem_kuning', 14, 1.9); k.yard('perdu_pucuk_merah', 8, 13.4); k.yard('perdu_pucuk_merah', 8, 14.6); k.yard('perdu_pucuk_merah', 4.6, 14.4); k.yard('perdu_pucuk_merah', 11.4, 14.4);
  const tank = k.yard('tandon_air', 8, 1.6), septic = k.yard('septic_tank', 5.6, 1.5);
  return k.connect(k.mount('meteran_listrik', 9.3, 10, 1.5), tank, septic);
}

/** Dua massa bertumpuk: bawah putih, atas berlapis kayu menjorok ke depan. Bawah x 5..13,4 z 2,6..10,6; atas sampai z 12. */
export function wargaModern(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Modern Tropis', lot), W = 'cat_putih', T = 'ubin_abu_60', J = 'kayu_jati', G = 'cat_arang', px = 11.85, pz = 9.65;
  k.tall = 3.05;
  k.shell([W, W, W, W, 'batu_alam', 'batu_alam', W], [[5, 2.6, T], [9.8, 2.6, T], [13.4, 2.6, T], [13.4, 5, W], [13.4, 10.6, W], [9.8, 10.6, W], [5, 10.6, W]]);
  k.wall([9.8, 2.6], [9.8, 5], W, T); k.wall([9.8, 5], [11.2, 5], W); k.wall([11.2, 5], [13.4, 5], T, W); k.wall([11.2, 2.6], [11.2, 5], T, W); k.wall([9.8, 5], [9.8, 10.6], W);
  buka(k, 'pintu_pivot_besar', 10.8, 10.6, NORTH, { hinge: WEST }); k.open('pintu_geser_kaca', 6.2, 10.6, NORTH).open('jendela_kaca_mati', 7.8, 10.6, NORTH).open('jendela_kaca_mati', 8.8, 10.6, NORTH);
  k.open('pintu_geser_kaca', 5, 5.6, EAST).open('jendela_geser_alu', 6.9, 2.6, SOUTH, { sill: 1.1 }).open(null, 9.8, 7.6, WEST, { w: 1.8, h: 2.4 });
  k.open('pintu_kamar_mandi', 11.85, 5, NORTH, { hinge: WEST }).open('jendela_bouven', 13.4, 3.6, WEST).open('jendela_kaca_mati', 13.4, 8.4, WEST, { sill: 0.9 }); buka(k, 'pintu_minimalis_alur', 10.45, 5, NORTH, { hinge: WEST });
  k.foundation([5, 2.6, 13.4, 10.6]).floor('granit_abu', [5, 2.6, 9.8, 10.6]).floor('granit_abu', [9.8, 5, 13.4, 10.6]).floor(T, [9.8, 2.6, 13.4, 5]);
  k.ceiling([5, 2.6, 13.4, 10.6], 'plafon_gypsum', [lubang(px, pz)]);
  k.stair('L1', 'U', px, pz, 0, { turn: -1, mat: 'kayu_oak' });
  dapur(k, 5.1, 2.6); makan(k, 7.6, 5.4); k.hang('lampu_gantung_industrial', 7.6, 5.4, L);
  k.item('sofa_minimalis_2', 9.3, 9.2, -90); k.item('meja_tamu_jati', 8, 9.0, 90); k.top('tv_layar_43', k.item('rak_tv_oak', 5.31, 8.2, 90), 0.5, 0, -0.08, 0, { use: 'L' }); k.hang('lampu_gantung_industrial', 7.4, 8.6, L);
  k.item('rak_buku', 10.5, 2.86); k.item('kloset_duduk', 12.95, 3.02, 0, { use: 'AS' }); k.mount('shower_set', 11.7, 2.8, 0.65, { use: 'AD' }); k.mount('wastafel_dinding', 13.2, 4.4, 0.42, { use: 'AD' }); k.hang('lampu_gantung_rotan', 12.3, 3.8, L);

  // halaman: carport baja, kolam, dek
  k.ground('path', [0.9, 9.2, 4.5, 15.8], 'beton_ekspos', 0.04).ground('path', [5.3, 10.675, 12.4, 12.5], 'batu_alam', 0.15, 0.15).ground('path', [9.9, 12.5, 11.7, 15.8], 'beton_ekspos', 0.03);
  k.roof('flat', [0.8, 8.9, 4.7, 14.2], G, { offset: 2.45, overhang: 0, pitch: 0, thickness: 0.12, matUnder: J });
  for (const [x, z] of [[0.95, 9.1], [0.95, 14], [4.5, 14]]) k.column(x, z, 2.45, 'baja_hitam', 0.12);
  for (const x of [5.75, 9.25]) k.column(x, 12.95, 3.05, 'baja_hitam', 0.12);
  k.slab('pool', [1, 2.4, 3.4, 7.6], 'ubin_mosaik_biru', -0.25, 1.2, [], 'batu_alam').ground('path', [3.4, 1.8, 4.925, 8], 'dek_kayu', 0.15, 0.15);
  k.yard('mobil_keluarga', 2.75, 11.7, 0, { y: 0.04 });

  k.addLevel('L1', 1, 'Lantai 2', 3.5, 2.9);
  k.tall = null;
  k.shell([J, J, W, W, G, G, J, J], [[5, 2.6, W], [9.8, 2.6, T], [13.4, 2.6, T], [13.4, 5, W], [13.4, 12, W], [9.8, 12, W], [5, 12, W], [5, 7, W]]);
  k.wall([5, 7], [9.8, 7], W); k.wall([9.8, 2.6], [9.8, 5], T, W); k.wall([9.8, 5], [13.4, 5], T, W); k.wall([9.8, 5], [9.8, 7], W); k.wall([9.8, 7], [9.8, 12], W);
  k.open('pintu_geser_kaca', 7.4, 12, NORTH).open('jendela_kaca_mati', 5.7, 12, NORTH, { sill: 0.7 }).open('jendela_kaca_mati', 9.1, 12, NORTH, { sill: 0.7 }); buka(k, 'jendela_poros_industri', 11.6, 12, NORTH);
  k.open('jendela_geser_alu', 7.4, 2.6, SOUTH).open('jendela_geser_alu', 5, 4.8, EAST).open('jendela_bouven', 13.4, 3.8, WEST).open('jendela_kaca_mati', 13.4, 8.4, WEST, { sill: 0.9 });
  buka(k, 'pintu_minimalis_alur', 9.8, 6.3, WEST, { hinge: NORTH }); buka(k, 'pintu_minimalis_alur', 9.8, 10.9, WEST, { hinge: SOUTH }); k.open('pintu_kamar_mandi', 10.5, 5, NORTH, { hinge: WEST });
  k.floor('parket_herringbone', [5, 2.6, 13.4, 12], [lubang(px, pz), [9.8, 2.525, 13.475, 5]]).slab('floor', [9.8, 2.525, 13.475, 5], T);
  k.slab('deck', [5.6, 12.075, 9.4, 13.1], 'dek_kayu', -0.02, 0.13).railing([[5.65, 12.1], [5.65, 13.03], [9.35, 13.03], [9.35, 12.1]], 'kaca');
  k.railing([[px - 0.51, pz - 2.85], [px - 0.51, pz + 0.33], [px + 0.48, pz + 0.33]], 'kaca').railing([[px + 1.45, pz - 2.85], [px - 0.51, pz - 2.85]], 'kaca');
  k.ceiling([5, 2.6, 13.4, 12]);
  k.roof('flat', [4.925, 2.525, 9.8, 12.075], 'beton_halus', { offset: 2.92, overhang: 0.35, pitch: 0, thickness: 0.2, matUnder: J });
  k.roof('shed', [9.8, 2.525, 13.475, 12.075], G, { offset: 2.92, overhang: 0.35, pitch: 11, ridge: 0, matUnder: W });
  ranjang(k, 7.4, 7.0); k.item('lemari_geser_cermin', 9.42, 9, -90); k.hang('lampu_gantung_rotan', 7.6, 10.4, L);
  ranjang(k, 6.4, 2.6, false); k.item('meja_kerja', 9.1, 3); k.hang('lampu_gantung_rotan', 7.6, 5.2, L);
  k.item('kloset_duduk', 12.95, 3.02, 0, { use: 'AS' }); k.mount('shower_set', 11.7, 2.8, 0.65, { use: 'AD' }); k.mount('wastafel_dinding', 13.2, 4.4, 0.42, { use: 'AD' }); k.hang('lampu_gantung_rotan', 11.6, 3.8, L);
  k.hang('lampu_gantung_rotan', 10.6, 8, L); k.item('kursi_rotan', 8.7, 12.6, -90, { y: -0.02 });

  k.on('L0');
  halaman(k);
  pagar(k, [[0.8, 4.6], [9.8, 11.8]], 1.6, W, 0.7);
  k.yard('ketapang_kencana', 6.9, 14.1); k.yard('palem_kuning', 13.9, 14); k.yard('rumpun_alang_alang', 12.6, 13.4); k.yard('rumpun_bambu', 14.1, 5.5, 90); k.yard('kursi_berjemur', 4.2, 3.1, 180, { y: 0.15 }); k.yard('kursi_berjemur', 4.2, 6.9, 180, { y: 0.15 });
  const tank = k.yard('tandon_air', 12.4, 1.4), septic = k.yard('septic_tank', 9.4, 1.4);
  return k.connect(k.mount('meteran_listrik', 9.5, 10.8, 1.5), tank, septic);
}

/** Vila dua lantai simetris: serambi berpilar di tengah, balkon, atap limasan, kolam belakang. Badan x 2,6..13,4 z 3,4..10,4. */
export function wargaVila(lot: Lot): HouseDoc {
  const k = new Kit('Vila Kota', lot, { elevation: 0.4, height: 3 }), W = 'cat_putih', C = 'cat_krem', T = 'marmer_putih', px = 8.25, pz = 7.4, S = 'batu_alam';
  const rooms = (up: boolean): void => {
    k.wall([2.6, 6], [6.2, 6], W); k.wall([6.2, 3.4], [6.2, 6], W); k.wall([6.2, 6], [6.2, 10.4], W); k.wall([9.8, 3.4], [9.8, 6], W, T); k.wall([9.8, 6], [9.8, 10.4], W); k.wall([9.8, 6], [12, 6], T, W); k.wall([12, 6], [13.4, 6], W); k.wall([12, 3.4], [12, 6], W, T);
    for (const x of [4.4, 11.6]) { buka(k, up ? 'jendela_krepyak_ganda' : 'jendela_prancis', x - 0.75, 10.4, NORTH); buka(k, up ? 'jendela_krepyak_ganda' : 'jendela_prancis', x + 0.75, 10.4, NORTH); }
    buka(k, 'jendela_krepyak_ganda', 2.6, 8.2, EAST); buka(k, 'jendela_krepyak_ganda', 13.4, 8.2, WEST); buka(k, 'jendela_krepyak_ganda', 4.4, 3.4, SOUTH, { sill: 1.1 }); buka(k, 'jendela_sorong_tegak', 8, 3.4, SOUTH);
    k.open('jendela_bouven', 10.3, 3.4, SOUTH);
    k.open('pintu_panel_jati', 9.8, 9.3, EAST, { hinge: SOUTH }); k.open('pintu_kamar_mandi', 9.8, 4.0, EAST, { hinge: NORTH }); k.open('pintu_panel_jati', 12.65, 6, NORTH, { hinge: EAST });
    k.item('kloset_duduk', 11.55, 5.55, 180, { use: 'AS' }); k.mount('shower_set', 11.5, 3.6, 0.65, { use: 'AD' }); k.mount('wastafel_dinding', 10.4, 5.8, 0.42, { use: 'AD' }); k.hang('lampu_gantung_rotan', 10.9, 4.6, L);
    k.item('lemari_2pintu', 12.7, 3.82); k.hang('lampu_gantung_rotan', 11.6, 8, L); k.hang('lampu_gantung_rotan', 7, 5.4, L); k.hang('lampu_gantung_rotan', 4.4, 8.4, L);
  };
  k.tall = 3.05;
  const ring = (inside = W): [number, number, string][] => [[2.6, 3.4, inside], [6.2, 3.4, inside], [9.8, 3.4, T], [12, 3.4, inside], [13.4, 3.4, inside], [13.4, 6, inside], [13.4, 10.4, inside], [9.8, 10.4, inside], [6.2, 10.4, inside], [2.6, 10.4, inside], [2.6, 6, inside]];
  k.shell(C, ring());
  rooms(false);
  k.open('pintu_utama_ganda', 7.6, 10.4, NORTH).open(null, 6.2, 8.6, WEST, { w: 1.6, h: 2.4 }).open(null, 4.6, 6, NORTH, { w: 1.6, h: 2.4 }); k.open('jendela_kaca_mati', 8.95, 10.4, NORTH, { sill: 0.6 });
  k.foundation([2.6, 3.4, 13.4, 10.4]).floor(T, [2.6, 3.4, 9.8, 10.4]).floor('parket_jati', [9.8, 6, 13.4, 10.4]).floor('ubin_abu_60', [9.8, 3.4, 13.4, 6]);
  k.ceiling([2.6, 3.4, 13.4, 10.4], 'plafon_gypsum', [lubang(px, pz)]);
  k.stair('L1', 'U', px, pz, 0, { turn: -1, mat: 'marmer_putih' });
  dapur(k, 2.72, 3.4); makan(k, 3.9, 7.15);
  k.item('sofa_minimalis_2', 3.1, 8.85, 90); k.item('meja_tamu_jati', 4.5, 8.85, 90);
  ranjang(k, 11.05, 6, false);
  // serambi berpilar
  k.ground('deck', [5.6, 10.475, 10.4, 12.9], T, 0.38, 0.36).ground('path', [6.6, 12.9, 9.4, 13.25], S, 0.26, 0.26).ground('path', [6.6, 13.25, 9.4, 13.6], S, 0.13, 0.13);
  for (const x of [5.8, 7, 9, 10.2]) k.column(x, 12.7, 3.05, W, 0.3, true);
  k.beam([5.8, 12.7], [10.2, 12.7], 3.05, W, 0.3, 0.3);
  k.ground('path', [6.8, 13.6, 9.2, 15.8], S, 0.03).ground('path', [0.7, 11.2, 5.2, 15.8], 'paving', 0.03);
  k.slab('pool', [1.2, 0.6, 7.2, 2.6], 'ubin_mosaik_biru', -0.35, 1.2, [], S);
  k.yard('mobil_keluarga', 2.4, 13.4, 0, { y: 0.03 });

  k.addLevel('L1', 1, 'Lantai 2', 3.6, 3);
  k.tall = null;
  k.shell(C, ring());
  rooms(true);
  k.open('pintu_panel_jati', 6.2, 9.4, WEST, { hinge: SOUTH }); k.open('pintu_panel_jati', 6.2, 4.6, WEST, { hinge: SOUTH }); buka(k, 'pintu_krepyak_ganda', 7.6, 10.4, NORTH); k.open('jendela_kaca_mati', 9.1, 10.4, NORTH, { sill: 0.6 });
  k.floor('parket_jati', [2.6, 3.4, 13.4, 10.4], [lubang(px, pz)]).ceiling([2.6, 3.4, 13.4, 10.4]);
  k.slab('deck', [5.6, 10.475, 10.4, 12.9], T, -0.02, 0.2).railing([[5.72, 10.5], [5.72, 12.78], [10.28, 12.78], [10.28, 10.5]], 'besi', 'baja_putih');
  k.railing([[px + 1.45, pz - 2.85], [px - 0.51, pz - 2.85], [px - 0.51, pz + 0.33], [px + 0.48, pz + 0.33]], 'kayu', 'kayu_putih');
  for (const x of [5.8, 7, 9, 10.2]) k.column(x, 12.55, 2.9, W, 0.24, true);
  k.roof('hip', [2.525, 3.325, 13.475, 10.475], 'genteng_tanah', { pitch: 30, overhang: 0.7 });
  k.roof('gable', [5.6, 10.0, 10.4, 12.8], 'genteng_tanah', { offset: 2.95, pitch: 27, overhang: 0.35, ridge: Math.PI / 2 });
  ranjang(k, 4.4, 6); ranjang(k, 11.05, 6, false); k.item('ranjang_single', 3.9, 4.55); k.item('lemari_2pintu', 5.2, 5.55, 180); k.item('meja_kerja', 5.3, 3.85);

  k.on('L0');
  halaman(k);
  pagar(k, [[0.6, 5.3], [6.7, 9.3]], 1.4, W, 0.9);
  k.yard('air_mancur_gentong', 12.8, 13.2, 0, { use: 'L' }); k.yard('palem_kuning', 14, 1.9); k.yard('pohon_kamboja', 11.4, 14.1); k.yard('perdu_pucuk_merah', 14.8, 11.4); k.yard('perdu_pucuk_merah', 14.8, 14.6); k.yard('kursi_berjemur', 8.3, 1.6, -90); k.yard('perdu_pucuk_merah', 5.9, 14.6);
  const tank = k.yard('tandon_air', 11.6, 1.5), septic = k.yard('septic_tank', 14.4, 6.5, 90);
  return k.connect(k.mount('meteran_listrik', 9.55, 10.6, 1.5), tank, septic);
}
