/** Rumah warga masa kampung dan desa: bambu, papan, dan tembok sederhana. */
import type { HouseDoc, Lot } from '../../contracts';
import { EAST, Kit, NORTH, SOUTH, WEST } from '../../building/templates/kit';
import { LAMPU as L, buka, halaman, pagar } from './alat';

/** Rumah bambu beranda lebar, atap sirap curam yang turun sampai atas teras. Bangunan x 4,2..11,2 z 4..9,6. */
export function wargaBambu(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Bambu', lot, { elevation: 0.45, height: 2.5 }), B = 'bambu';
  k.shell(B, [[4.2, 4, B], [8.8, 4, 'batu_kali'], [11.2, 4, 'batu_kali'], [11.2, 6.3, B], [11.2, 9.6, B], [8, 9.6, B], [4.2, 9.6, B]]);
  k.wall([4.2, 6.3], [8, 6.3], B); k.wall([8, 6.3], [8.8, 6.3], B); k.wall([8.8, 6.3], [11.2, 6.3], 'batu_kali', B);
  k.wall([8, 6.3], [8, 9.6], B); k.wall([8.8, 4], [8.8, 6.3], 'batu_kali', B);
  buka(k, 'pintu_papan_kampung', 6.9, 9.6, NORTH, { hinge: EAST }); buka(k, 'jendela_papan_kampung', 5.2, 9.6, NORTH); buka(k, 'jendela_papan_kampung', 9.6, 9.6, NORTH);
  buka(k, 'jendela_papan_kampung', 4.2, 8, EAST); buka(k, 'jendela_papan_kampung', 11.2, 8, WEST); buka(k, 'jendela_papan_kampung', 5.6, 4, SOUTH);
  buka(k, 'pintu_papan_kampung', 4.2, 5.6, EAST, { hinge: SOUTH });
  buka(k, 'pintu_papan_kampung', 8, 7, EAST, { hinge: NORTH }); buka(k, 'pintu_papan_kampung', 8.8, 5.6, EAST, { hinge: SOUTH });
  k.open(null, 5.6, 6.3, NORTH, { w: 1.2, h: 2.1 });
  k.foundation([4.2, 4, 11.2, 9.6]);
  k.floor('dek_kayu', [4.2, 6.3, 8, 9.6]).floor('dek_kayu', [8, 6.3, 11.2, 9.6]).floor('beton_halus', [4.2, 4, 8.8, 6.3]).floor('batu_kali', [8.8, 4, 11.2, 6.3]);
  k.ceiling([4.2, 6.3, 11.2, 9.6], B);
  // beranda dan tangga batu
  k.ground('deck', [4.125, 9.675, 11.275, 11.6], 'dek_kayu', 0.43, 0.4);
  k.ground('path', [6.2, 11.6, 7.7, 11.95], 'batu_kali', 0.3, 0.3).ground('path', [6.2, 11.95, 7.7, 12.3], 'batu_kali', 0.15, 0.15);
  k.ground('path', [6.3, 12.3, 7.6, 15.8], 'batu_kali', 0.03).ground('path', [3.1, 5, 4.125, 6.2], 'batu_kali', 0.15, 0.15).ground('path', [3.1, 6.2, 4.125, 6.6], 'batu_kali', 0.3, 0.3);
  for (const x of [4.3, 6.05, 7.85, 9.5, 11.1]) k.column(x, 11.45, 2.5, B, 0.13, true);
  k.beam([4.2, 11.45], [11.2, 11.45], 2.5, B, 0.12, 0.14);
  k.railing([[4.3, 11.45], [6.05, 11.45]], 'kayu', B).railing([[7.85, 11.45], [11.1, 11.45]], 'kayu', B);
  k.roof('gable', [4.125, 3.925, 11.275, 11.6], 'atap_sirap', { pitch: 36, overhang: 0.6, matUnder: B });
  // isi
  k.item('tikar_pandan', 5.6, 8.1, 90); k.item('meja_tamu_jati', 5.6, 8.1, 90); k.hang('lampu_gantung_rotan', 6, 8, L);
  k.item('ranjang_single', 10.45, 7.5); k.item('peti_kayu', 8.75, 9.2, 180); k.hang('lampu_gantung_rotan', 9.4, 8, L);
  k.item('kabinet_kompor_80', 7.25, 4.4, 0, { use: 'L' }); k.item('kabinet_wastafel_80', 8.1, 4.4, 0, { use: 'AD' }); k.item('anglo_arang', 6.4, 4.4); k.item('kursi_makan_jati', 4.8, 4.5);
  k.item('kloset_jongkok', 10.6, 4.6, 0, { use: 'AS' }); k.item('gentong_air', 9.3, 4.45, 0, { use: 'AD' });
  k.item('kursi_rotan', 8.6, 10.2, 0, { y: -0.02 }); k.item('kursi_rotan', 10, 10.2, 0, { y: -0.02 }); k.item('pot_lidah_mertua', 4.6, 10, 0, { y: -0.02 });
  halaman(k);
  pagar(k, [[6, 7.9]], 0.65, B);
  k.yard('rumpun_bambu', 13.7, 3); k.yard('pohon_pisang', 2.2, 2.4); k.yard('pohon_kelapa', 13, 12.6); k.yard('jemuran_baju', 2.2, 10.4, 90); k.yard('sangkar_perkutut', 9.6, 13.6); k.yard('gerobak_dorong', 13.8, 8.2, 60);
  const tank = k.yard('tandon_air', 10.4, 2.4), septic = k.yard('septic_tank', 8, 2.6);
  return k.connect(k.mount('meteran_listrik', 8.4, 9.8, 1.5), tank, septic);
}

/** Rumah papan bergewel depan dengan dapur emper seng di sampingnya. Induk x 3,2..9,2 z 3..10,4; emper x 9,2..12,4 z 3,6..8,4. */
export function wargaPapan(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Papan', lot, { elevation: 0.35, height: 2.7 }), P = 'kayu_pinus', W = 'cat_putih', S = 'dek_kayu';
  k.shell(P, [[3.2, 3, W], [9.2, 3, W], [9.2, 6.6, W], [9.2, 10.4, W], [6.4, 10.4, W], [3.2, 10.4, W]]);
  k.wall([3.2, 6.6], [6.4, 6.6], W); k.wall([6.4, 6.6], [9.2, 6.6], W); k.wall([6.4, 3], [6.4, 6.6], W); k.wall([6.4, 6.6], [6.4, 10.4], W);
  const low = { kind: 'wall' as const, height: 2.15 };
  k.wall([9.2, 3.6], [12.4, 3.6], S, W, low); k.wall([12.4, 3.6], [12.4, 8.4], S, W, low); k.wall([12.4, 8.4], [9.2, 8.4], S, W, low); k.wall([10.4, 3.6], [10.4, 5.4], 'batu_kali', W, { height: 2.15 }); k.wall([9.2, 5.4], [10.4, 5.4], W, 'batu_kali', { height: 2.15 });
  buka(k, 'pintu_belah_dua', 4.6, 10.4, NORTH, { hinge: EAST }); buka(k, 'jendela_krepyak_ganda', 7.8, 10.4, NORTH); buka(k, 'jendela_papan_kampung', 3.2, 8.6, EAST);
  buka(k, 'jendela_krepyak_ganda', 3.2, 4.8, EAST); buka(k, 'jendela_krepyak_ganda', 7.8, 3, SOUTH); buka(k, 'jendela_papan_kampung', 4.8, 3, SOUTH);
  buka(k, 'pintu_papan_kampung', 5.8, 6.6, NORTH, { hinge: EAST }); buka(k, 'pintu_papan_kampung', 6.4, 7.2, EAST, { hinge: NORTH });
  k.open(null, 6.4, 5.9, EAST, { w: 0.9, h: 2.1 }); buka(k, 'pintu_papan_kampung', 9.2, 6, EAST, { hinge: SOUTH });
  buka(k, 'pintu_papan_kampung', 11.4, 8.4, NORTH, { hinge: EAST }); buka(k, 'jendela_papan_kampung', 12.4, 6, WEST, { sill: 0.95 }); buka(k, 'pintu_papan_kampung', 10.4, 4.9, WEST, { hinge: NORTH });
  k.foundation([3.2, 3, 9.2, 10.4]).slab('foundation', [9.275, 3.525, 12.475, 8.475], 'beton_halus', -0.15, 0.35);
  k.floor(S, [3.2, 3, 9.2, 10.4]).slab('floor', [9.275, 3.525, 12.475, 8.475], 'beton_halus').ceiling([3.2, 3, 9.2, 10.4], 'kayu_putih');
  k.roof('gable', [3.125, 2.925, 9.275, 10.475], 'genteng_tanah', { pitch: 38, overhang: 0.55, ridge: Math.PI / 2, matUnder: 'kayu_putih' });
  k.roof('shed', [9.28, 3.525, 12.475, 8.475], 'atap_spandek', { offset: 2.15, pitch: 9, overhang: 0.25, ridge: 0, thickness: 0.06, matUnder: 'kayu_pinus' });
  // teras depan beratap miring
  k.ground('deck', [3.125, 10.475, 9.275, 12.4], S, 0.33, 0.3).ground('path', [3.9, 12.4, 5.3, 12.75], 'beton_halus', 0.17, 0.17);
  k.roof('shed', [3.125, 10.48, 9.275, 12.4], 'atap_spandek', { offset: 2, pitch: 12, overhang: 0.2, ridge: Math.PI / 2, thickness: 0.06, matUnder: 'kayu_pinus' });
  for (const x of [3.25, 5.5, 7.4, 9.15]) k.column(x, 12.25, 2, 'kayu_putih', 0.12);
  k.railing([[5.5, 12.25], [9.15, 12.25]], 'kayu', 'kayu_putih');
  k.ground('path', [4, 12.75, 5.2, 15.8], 'paving', 0.03).ground('path', [10.6, 8.475, 12.2, 8.9], 'beton_halus', 0.17, 0.17).ground('path', [10.6, 8.9, 12.2, 15.8], 'koral', 0.03);
  // isi
  k.item('sofa_jati_3', 4, 8.2, 90); k.item('meja_tamu_jati', 5.4, 8.6, 90); k.hang('lampu_gantung_rotan', 4.9, 8.8, L);
  k.item('ranjang_single', 8.55, 9.2, 180); k.item('lemari_2pintu', 8.4, 6.99); k.hang('lampu_gantung_rotan', 7.6, 8.4, L);
  k.item('meja_makan_4', 7.8, 4.7, 90); for (const z of [4.38, 5.02]) { k.item('kursi_makan_jati', 7.26, z, 90); k.item('kursi_makan_jati', 8.34, z, -90); } k.hang('lampu_gantung_rotan', 7.8, 4.7, L);
  k.item('ranjang_single', 3.95, 4.2); k.item('meja_kerja', 5.6, 3.4); k.hang('lampu_gantung_rotan', 4.9, 5.2, L);
  k.item('kabinet_wastafel_80', 12.0, 4.2, -90, { use: 'AD' }); k.item('kabinet_kompor_80', 12.0, 5, -90, { use: 'L' }); k.item('kulkas_1pintu', 12, 7.6, -90, { use: 'L' });
  k.item('kloset_jongkok', 9.75, 4.1, 0, { use: 'AS' });
  k.item('kursi_goyang_jati', 6.3, 11.2, 0, { y: -0.02 }); k.item('pot_monstera', 8.6, 11.1, 0, { y: -0.02 });
  halaman(k);
  pagar(k, [[3.8, 5.4], [10.4, 12.4]], 0.7, 'kayu_putih');
  k.yard('pohon_mangga', 13.3, 12); k.yard('pohon_pisang', 13.7, 2.6); k.yard('semak_bougenville', 1.6, 12.8, 90); k.yard('sepeda_jengki', 11.4, 10.4, 90); k.yard('jemuran_baju', 1.7, 6.2, 90); k.yard('deret_pot_terakota', 7.6, 13.2);
  const tank = k.yard('tandon_air', 10.9, 2.2), septic = k.yard('septic_tank', 7.4, 1.6);
  return k.connect(k.mount('meteran_listrik', 6.1, 10.6, 1.5), tank, septic);
}

/** Rumah tembok berdenah L, atap limasan genteng, teras di ceruk L. Induk x 3..12,4 z 3,4..9,2; sayap depan x 3..7 z 9,2..12. */
export function wargaTembok(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Tembok Sederhana', lot, { elevation: 0.3, height: 2.8 }), W = 'cat_putih', C = 'cat_biru_langit', T = 'keramik_putih';
  k.shell(C, [[3, 3.4, W], [7, 3.4, W], [10.2, 3.4, T], [12.4, 3.4, T], [12.4, 5.4, W], [12.4, 9.2, W], [7, 9.2, W], [7, 12, W], [3, 12, W], [3, 8, W]]);
  k.wall([3, 8], [7, 8], W); k.wall([7, 3.4], [7, 5.4], W); k.wall([7, 5.4], [7, 9.2], W); k.wall([10.2, 3.4], [10.2, 5.4], T, W); k.wall([10.2, 5.4], [12.4, 5.4], T, W);
  buka(k, 'pintu_krepyak_ganda', 9.2, 9.2, NORTH); buka(k, 'jendela_krepyak_ganda', 11.2, 9.2, NORTH); buka(k, 'jendela_krepyak_ganda', 5, 12, NORTH); buka(k, 'jendela_nako', 3, 10, EAST);
  buka(k, 'jendela_krepyak_ganda', 3, 5.6, EAST); buka(k, 'jendela_nako', 5, 3.4, SOUTH); buka(k, 'jendela_nako', 8.2, 3.4, SOUTH, { sill: 1.1 }); buka(k, 'jendela_nako', 12.4, 7.4, WEST);
  k.open('pintu_panel_jati', 6.3, 8, SOUTH, { hinge: EAST }); k.open('pintu_panel_jati', 7, 6.2, WEST, { hinge: NORTH }); k.open('pintu_kamar_mandi', 10.2, 4.8, EAST, { hinge: SOUTH }); k.open('jendela_bouven', 12.4, 4.4, WEST);
  k.foundation([3, 3.4, 12.4, 9.2]).slab('foundation', [2.925, 9.275, 7.075, 12.075], 'beton_halus', -0.15, 0.35);
  k.floor('ubin_tegel_merah', [3, 3.4, 12.4, 9.2], [[10.2, 3.4, 12.475, 5.4]]).slab('floor', [10.2, 3.325, 12.475, 5.4], 'ubin_abu_60').slab('floor', [2.925, 9.275, 7.075, 12.075], 'ubin_tegel_merah');
  k.ceiling([3, 3.4, 12.4, 9.2]).ceiling([3, 9.2, 7, 12]);
  k.roof('hip', [2.925, 3.325, 12.475, 12.075], 'genteng_tanah', { pitch: 32, overhang: 0.65 });
  const roof = Object.values(k.doc.roofs)[0];
  roof.polygon = [[2.925, 3.325], [12.475, 3.325], [12.475, 9.275], [7.075, 9.275], [7.075, 12.075], [2.925, 12.075]];
  // teras di ceruk
  k.ground('deck', [7.075, 9.275, 12.475, 11.6], 'ubin_tegel_kunci', 0.28, 0.3).ground('path', [8.5, 11.6, 9.9, 11.95], 'beton_halus', 0.15, 0.15);
  k.roof('flat', [7.1, 9.28, 12.475, 11.6], 'atap_spandek', { offset: 2.45, overhang: 0.15, pitch: 0, thickness: 0.06, matUnder: 'cat_putih' });
  for (const x of [8.2, 10.2, 12.3]) k.column(x, 11.42, 2.45, 'batu_alam', 0.2);
  k.ground('path', [8.5, 11.95, 9.9, 15.8], 'paving', 0.03).ground('path', [11.2, 11.95, 14.6, 15.8], 'paving', 0.03);
  // isi
  k.item('sofa_minimalis_2', 11.78, 7.2, -90); k.item('meja_tamu_jati', 10.4, 7.2, 90); k.item('rak_buku', 7.25, 7.6, 90); k.hang('lampu_gantung_rotan', 9.6, 7, L);
  k.item('kabinet_wastafel_80', 7.5, 3.79, 0, { use: 'AD' }); k.item('kabinet_kompor_80', 8.32, 3.79, 0, { use: 'L' }); k.item('kulkas_1pintu', 9.3, 3.75, 0, { use: 'L' });
  k.item('ranjang_queen_jati', 4.3, 4.58); k.item('nakas_jati', 5.5, 3.72); k.item('lemari_2pintu', 4, 7.6, 180); k.hang('lampu_gantung_rotan', 5.2, 6.4, L);
  k.item('ranjang_single', 3.7, 10.85, 180); k.item('meja_belajar_anak', 6.3, 11.4, 180); k.hang('lampu_gantung_rotan', 5, 10, L);
  k.item('kloset_duduk', 11.5, 3.82, 0, { use: 'AS' }); k.mount('shower_set', 10.75, 3.6, 0.65, { use: 'AD' });
  k.item('kursi_rotan', 11.2, 10, 0, { y: -0.02 }); k.yard('motor_bebek', 13.2, 13.6, 0, { y: 0.03 });
  halaman(k);
  pagar(k, [[8.3, 10.1], [11.1, 14.7]], 1, 'cat_biru_langit', 0.7);
  k.yard('pohon_mangga', 2.6, 13.6); k.yard('pohon_pisang', 14, 3); k.yard('perdu_pucuk_merah', 7.6, 14.8); k.yard('perdu_pucuk_merah', 6.4, 14.8); k.yard('jemuran_baju', 1.4, 5, 90);
  const tank = k.yard('tandon_air', 10.8, 1.9), septic = k.yard('septic_tank', 7.6, 1.8);
  return k.connect(k.mount('meteran_listrik', 7.6, 9.4, 1.5), tank, septic);
}
