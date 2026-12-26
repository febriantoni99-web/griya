/** Kebijakan kota. `daily` = biaya per hari (negatif = pemasukan). */
import type { Policy } from '../types';

const J = 1_000_000;
export const POLICIES: Policy[] = [
  { id: 'ronda_malam', name: 'Ronda Malam', description: 'Warga bergiliran menjaga lingkungan.', era: 0, daily: 0.6 * J, effect: { aman: 6 } },
  { id: 'gotong_royong', name: 'Gotong Royong', description: 'Kerja bakti tiap akhir pekan.', era: 0, daily: 0.4 * J, effect: { bersih: 5, bahagia: 2 } },
  { id: 'posyandu', name: 'Posyandu Keliling', description: 'Imunisasi dan gizi untuk balita dan lansia.', era: 0, daily: 0.9 * J, effect: { sehat: 6 } },
  { id: 'subsidi_pupuk', name: 'Subsidi Pupuk', description: 'Petani berani menambah lahan.', era: 0, daily: 1.2 * J, effect: { ekonomi: 1 }, demand: { tani: 18 } },
  { id: 'wajib_belajar', name: 'Wajib Belajar', description: 'Semua anak masuk sekolah.', era: 1, daily: 4 * J, effect: { didik: 8 } },
  { id: 'pilah_sampah', name: 'Pilah Sampah', description: 'Sampah dipisah sejak dari rumah.', era: 1, daily: 2.5 * J, effect: { bersih: 8 } },
  { id: 'kredit_usaha', name: 'Kredit Usaha Rakyat', description: 'Pinjaman ringan bagi warung dan pedagang.', era: 1, daily: 5 * J, effect: { ekonomi: 3 }, demand: { niaga: 15 } },
  { id: 'jam_malam', name: 'Jam Malam', description: 'Lebih aman, tetapi warga merasa terkekang.', era: 1, daily: 1.5 * J, effect: { aman: 10, bahagia: -5, wisata: -3 } },
  { id: 'desa_wisata', name: 'Desa Wisata', description: 'Homestay, pemandu, dan pasar kerajinan.', era: 1, daily: 4 * J, effect: { wisata: 7, bahagia: 1 } },
  { id: 'angkutan_murah', name: 'Angkutan Murah', description: 'Tarif angkutan umum disubsidi.', era: 2, daily: 14 * J, effect: { lancar: 10, bahagia: 2 } },
  { id: 'hari_tanpa_kendaraan', name: 'Hari Tanpa Kendaraan', description: 'Jalan utama untuk pejalan tiap Minggu.', era: 2, daily: 4 * J, effect: { sehat: 4, bersih: 4, bahagia: 2, ekonomi: -1 } },
  { id: 'insentif_pabrik', name: 'Insentif Industri', description: 'Izin pabrik dipermudah. Udara ikut kotor.', era: 2, daily: 8 * J, effect: { ekonomi: 4, bersih: -5 }, demand: { industri: 20 } },
  { id: 'jaminan_kesehatan', name: 'Jaminan Kesehatan', description: 'Berobat gratis bagi warga kota.', era: 2, daily: 24 * J, effect: { sehat: 12, bahagia: 3 } },
  { id: 'hunian_terjangkau', name: 'Hunian Terjangkau', description: 'Keringanan izin rumah susun.', era: 2, daily: 14 * J, effect: { bahagia: 2 }, demand: { apartemen: 18, rumah: 6 } },
  { id: 'cctv_kota', name: 'CCTV Kota', description: 'Kamera di persimpangan dan pasar.', era: 2, daily: 12 * J, effect: { aman: 9 } },
  { id: 'internet_gratis', name: 'Internet Publik', description: 'Jaringan gratis di taman dan halte.', era: 3, daily: 30 * J, effect: { didik: 5, ekonomi: 4, bahagia: 2 } },
  { id: 'jalan_berbayar', name: 'Jalan Berbayar', description: 'Pengendara membayar saat masuk pusat kota.', era: 3, daily: -45 * J, effect: { lancar: 9, bahagia: -4 } },
  { id: 'energi_hijau', name: 'Energi Hijau', description: 'Panel surya atap dan kendaraan listrik.', era: 3, daily: 55 * J, effect: { bersih: 12, sehat: 3 } },
  { id: 'pajak_plastik', name: 'Pajak Plastik', description: 'Kantong plastik dikenai cukai.', era: 3, daily: -22 * J, effect: { bersih: 6, ekonomi: -1, bahagia: -1 } },
  { id: 'beasiswa_kota', name: 'Beasiswa Kota', description: 'Kuliah gratis bagi pelajar berprestasi.', era: 3, daily: 45 * J, effect: { didik: 12, bahagia: 2 } },
  { id: 'zona_bisnis', name: 'Kawasan Bisnis Khusus', description: 'Kantor pusat perusahaan berdatangan.', era: 4, daily: 70 * J, effect: { ekonomi: 7 }, demand: { kantor: 20 } },
  { id: 'kota_24_jam', name: 'Kota 24 Jam', description: 'Transportasi dan niaga buka sepanjang malam.', era: 4, daily: 80 * J, effect: { wisata: 10, ekonomi: 4, aman: -4 }, demand: { niaga: 12 } },
];
/** banyaknya kebijakan yang boleh berjalan bersamaan */
export const policySlots = (era: number): number => 3 + era * 2;
export const policyOf = (id: string): Policy | undefined => POLICIES.find((p) => p.id === id);
