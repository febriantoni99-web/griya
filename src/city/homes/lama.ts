/** Rumah contoh Mode Bangun yang dipakai warga: bangunannya sama, halaman dan pagarnya mengikuti petak 16 x 16 m. */
import type { HouseDoc, Id, Lot } from '../../contracts';
import { TEMPLATES } from '../../building/templates';
import { Kit } from '../../building/templates/kit';
import { halaman, pagar, tanam } from './alat';

const contoh = (id: Id): HouseDoc => TEMPLATES.find((t) => t.id === id)!.build();
const selesai = (k: Kit): HouseDoc => JSON.parse(JSON.stringify(k.doc)) as HouseDoc;

export function wargaAwal(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Mangga', lot);
  tanam(k, contoh('rumah_awal'), { prefix: 'a', dx: 4, dz: 0.7, drop: (_, e) => e.asset === 'pohon_mangga' });
  k.ground('path', [6.85, 15.7, 8.05, 15.8], 'batu_alam', 0.03).ground('path', [8.45, 15.7, 11.9, 15.8], 'paving', 0.03);
  k.ground('path', [2, 6.2, 5.12, 7.3], 'paving', 0.03);
  halaman(k);
  pagar(k, [[6.75, 12.05]], 0.7, 'cat_krem');
  k.yard('pohon_mangga', 2.6, 12.6); k.yard('pohon_pisang', 13.9, 3); k.yard('pohon_kamboja', 13.9, 12.6);
  k.yard('jemuran_baju', 13.9, 8.6, 90); k.yard('sangkar_perkutut', 2.1, 9);
  return selesai(k);
}

export function wargaMezzanine(lot: Lot): HouseDoc {
  const k = new Kit('Loft Bata', lot, { elevation: 0.3, height: 2.75 });
  tanam(k, contoh('rumah_mezzanine'), { prefix: 'a', dx: 4, dz: 0.75, drop: (_, e) => e.asset === 'palem_kuning' });
  k.ground('path', [12.2, 5.4, 15.2, 9.6], 'dek_kayu', 0.05);
  halaman(k);
  pagar(k, [[6.7, 12.05]], 0.9, 'bata_merah');
  k.yard('ketapang_kencana', 2.5, 12.9); k.yard('ketapang_kencana', 2.4, 3.2); k.yard('palem_kuning', 13.9, 13.2);
  k.yard('kursi_berjemur', 13, 7.4, 180, { y: 0.05 }); k.yard('tungku_api', 14.5, 8.4, 0, { y: 0.05 }); k.yard('rumpun_alang_alang', 12.8, 2.6);
  return selesai(k);
}

/** Dua unit lorong cahaya berdampingan dengan warna berbeda. */
export function wargaSempit(lot: Lot): HouseDoc {
  const k = new Kit('Rumah Kembar Lorong Cahaya', lot), src = contoh('rumah_sempit');
  tanam(k, src, { prefix: 'a', dx: 4.7, dz: 0.85 });
  tanam(k, src, { prefix: 'b', dx: 8.02, dz: 0.85, luar: { cat_putih: 'cat_terakota', bata_putih: 'bata_merah', kayu_jati: 'kayu_walnut' } });
  k.ground('path', [4.7, 15.09, 11.32, 15.8], 'paving', 0.03);
  k.ground('path', [12, 12.4, 15.2, 15.8], 'paving', 0.03);
  halaman(k);
  pagar(k, [[4.7, 11.32], [12.1, 15.1]], 1.1, 'cat_putih', 0.7);
  k.yard('mobil_keluarga', 13.65, 13.5, 0, { y: 0.03 });
  k.yard('pohon_kamboja', 2.4, 13); k.yard('pohon_mangga', 2.6, 4.2); k.yard('palem_kuning', 13.7, 9); k.yard('jemuran_baju', 13.6, 3, 90); k.yard('bangku_taman', 2.2, 8.4, 90);
  return selesai(k);
}

/** Rumah teras tingkat: lahan aslinya 20 m, jadi teritisan dan balkon garasi dipendekkan; tandon dan septic tank pindah ke samping. */
export function wargaTingkat(lot: Lot): HouseDoc {
  const src = contoh('rumah_tingkat');
  for (const r of Object.values(src.roofs)) r.overhang = Math.min(r.overhang, 0.32);
  for (const s of Object.values(src.slabs)) for (const p of s.polygon) { if (Math.abs(p[1] - 18.3) < 1e-6) p[1] = 18.08; if (p[1] > 19.99) p[1] = 18.05; }
  for (const r of Object.values(src.railings)) for (const p of r.path) if (Math.abs(p[1] - 18.22) < 1e-6) p[1] = 18;
  for (const s of Object.values(src.slabs)) if (s.kind === 'path' && s.polygon.every((p) => p[1] < 3)) s.polygon = s.polygon.map((p) => [p[0], Math.max(p[1], 2.56)]);
  const k = new Kit('Rumah Teras Tingkat', lot), dx = 2.6, dz = -2.32;
  const buang = new Set<Id>(['pohon_mangga', 'palem_kuning', 'bangku_taman', 'lampu_taman', 'perdu_pucuk_merah']);
  tanam(k, src, {
    prefix: 'a', dx, dz, move: { tandon_air: [14.6, 1.6], septic_tank: [14.2, 4] },
    drop: (kind, e) => (kind === 'items' && (buang.has(e.asset ?? '') || (e.asset === 'kursi_rotan' && src.items[e.id].level === 'LM'))),
  });
  // jalur bernilai nol setelah lahan dipendekkan
  for (const s of Object.values(k.doc.slabs)) if (s.kind === 'path' && Math.max(...s.polygon.map((p) => p[1])) - Math.min(...s.polygon.map((p) => p[1])) < 0.05) delete k.doc.slabs[s.id];
  k.ground('path', [5.9, 15.73, 7.1, 15.8], 'batu_alam', 0.03).ground('path', [7.9, 15.73, 12, 15.8], 'paving', 0.05);
  halaman(k);
  pagar(k, [[5.8, 12.1]], 1, 'cat_krem', 0.7);
  k.yard('pohon_kelapa', 13.4, 12.6, 90); k.yard('perdu_pucuk_merah', 1, 14.4); k.yard('perdu_pucuk_merah', 3.6, 14.4); k.yard('perdu_pucuk_merah', 4.8, 14.4);
  k.yard('pohon_kamboja', 1.9, 12.6, 40); k.yard('palem_kuning', 13.9, 8.6);
  return selesai(k);
}
