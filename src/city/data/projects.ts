/** Proyek kota: sekali jadi, dampaknya tetap. */
import type { Project } from '../types';

const J = 1_000_000;
export const PROJECTS: Project[] = [
  { id: 'saluran_irigasi', name: 'Saluran Irigasi', description: 'Air sungai sampai ke semua sawah.', era: 0, cost: 140 * J, days: 3, effect: { ekonomi: 3 }, income: 2 * J },
  { id: 'mck_umum', name: 'MCK Umum', description: 'Sanitasi layak untuk seluruh kampung.', era: 0, cost: 90 * J, days: 2, effect: { sehat: 5, bersih: 4 } },
  { id: 'listrik_masuk_desa', name: 'Lampu Jalan Kampung', description: 'Jalan terang, warga tenang.', era: 0, cost: 120 * J, days: 2, effect: { aman: 5, bahagia: 1 } },
  { id: 'badan_usaha_desa', name: 'Badan Usaha Milik Desa', description: 'Unit simpan pinjam dan toko tani.', era: 1, cost: 320 * J, days: 4, effect: { ekonomi: 3 }, income: 9 * J },
  { id: 'tanggul_sungai', name: 'Tanggul Sungai', description: 'Menahan luapan saat musim hujan.', era: 1, cost: 480 * J, days: 5, effect: { aman: 3, bersih: 3 } },
  { id: 'pasar_kerajinan', name: 'Sentra Kerajinan', description: 'Batik, anyaman, dan ukiran warga.', era: 1, cost: 380 * J, days: 4, effect: { wisata: 7 }, income: 8 * J },
  { id: 'trotoar_teduh', name: 'Trotoar Teduh', description: 'Pohon peneduh dan jalur pejalan.', era: 2, cost: 900 * J, days: 5, effect: { lancar: 5, bersih: 3, bahagia: 2 } },
  { id: 'kampung_warna', name: 'Kampung Warna-Warni', description: 'Permukiman lama dicat dan ditata.', era: 2, cost: 700 * J, days: 4, effect: { wisata: 8, bahagia: 2 }, income: 14 * J },
  { id: 'pusat_layanan_112', name: 'Pusat Panggilan Darurat', description: 'Satu nomor untuk polisi, ambulans, dan damkar.', era: 2, cost: 1100 * J, days: 5, effect: { aman: 6, sehat: 4 } },
  { id: 'jalur_bus_cepat', name: 'Jalur Bus Cepat', description: 'Lajur khusus bus di jalan utama.', era: 2, cost: 1600 * J, days: 7, effect: { lancar: 12 } },
  { id: 'kawasan_industri', name: 'Kawasan Industri Terpadu', description: 'Gudang, listrik, dan jalan khusus pabrik.', era: 3, cost: 4200 * J, days: 7, effect: { ekonomi: 6, bersih: -2 }, income: 90 * J },
  { id: 'tepi_sungai', name: 'Penataan Tepi Sungai', description: 'Dermaga kayu, kuliner, dan jalur sepeda.', era: 3, cost: 3200 * J, days: 6, effect: { wisata: 12, bahagia: 3 }, income: 50 * J, needs: ['tanggul_sungai'] },
  { id: 'kota_cerdas', name: 'Kota Cerdas', description: 'Sensor lalu lintas, layanan daring, data terbuka.', era: 3, cost: 4800 * J, days: 8, effect: { lancar: 7, ekonomi: 5, aman: 4 }, needs: ['pusat_layanan_112'] },
  { id: 'terowongan_air', name: 'Terowongan Air Raksasa', description: 'Banjir besar dialihkan ke bawah tanah.', era: 3, cost: 5500 * J, days: 9, effect: { aman: 5, bersih: 6, lancar: 3 }, needs: ['tanggul_sungai'] },
  { id: 'jaringan_mrt', name: 'Jaringan MRT Kota', description: 'Kereta bawah tanah lintas wilayah.', era: 4, cost: 16000 * J, days: 12, effect: { lancar: 20, ekonomi: 6 }, needs: ['jalur_bus_cepat'], income: 120 * J },
  { id: 'pusat_antariksa', name: 'Pusat Riset Antariksa', description: 'Peneliti muda merancang satelit.', era: 4, cost: 18000 * J, days: 12, effect: { didik: 12, wisata: 8 }, needs: ['kota_cerdas'] },
  { id: 'pekan_olahraga', name: 'Tuan Rumah Pekan Olahraga', description: 'Atlet seluruh negeri datang bertanding.', era: 4, cost: 12000 * J, days: 8, effect: { wisata: 15, bahagia: 6 }, income: 150 * J },
];
export const MAX_PROJECTS = 2;
export const projectOf = (id: string): Project | undefined => PROJECTS.find((p) => p.id === id);
