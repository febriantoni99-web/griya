/** Misi pemimpin, berantai menurut urutan. Ukurannya fungsi murni dari ringkasan kota. */
import type { CityState, Mission } from '../types';

export interface Metrics {
  s: CityState;
  /** jumlah bangunan jadi dengan id model atau kategori ini */
  count(...ids: string[]): number;
  /** rumah dan apartemen bertingkat minimal n */
  homes(level: number): number;
  /** petak jalan berjenis minimal ini */
  roads(kind: number): number;
  /** pekerja terisi per kategori */
  staff(category: string): number;
}
type Row = Mission & { measure: (m: Metrics) => number };
const J = 1_000_000;
const q = (era: Mission['era'], id: string, title: string, text: string, goal: number, reward: number, reputation: number, measure: Row['measure']): Row =>
  ({ id, title, text, era, goal, reward: reward * J, reputation, measure });

const ROWS: Row[] = [
  q(0, 'warga_baru', 'Tetangga Baru', 'Sediakan zona rumah di tepi jalan sampai penduduk 90 orang.', 90, 60, 2, (m) => m.s.stats.population),
  q(0, 'jalan_kampung', 'Membuka Jalan', 'Miliki 90 petak jalan.', 90, 40, 1, (m) => m.roads(1)),
  q(0, 'warung_pertama', 'Roda Ekonomi', 'Miliki 6 tempat usaha.', 6, 50, 1, (m) => m.count('niaga')),
  q(0, 'puskesmas_pertama', 'Kampung Sehat', 'Bangun puskesmas.', 1, 70, 2, (m) => m.count('puskesmas', 'rumah_sakit')),
  q(0, 'sekolah_pertama', 'Anak-Anak Bersekolah', 'Bangun sekolah dasar.', 1, 90, 2, (m) => m.count('sekolah_dasar', 'sekolah_menengah')),
  q(0, 'lumbung', 'Lumbung Pangan', 'Miliki 8 lahan tani.', 8, 50, 1, (m) => m.count('tani')),
  q(0, 'taman_pertama', 'Ruang Bermain', 'Bangun 2 taman.', 2, 40, 1, (m) => m.count('taman')),
  q(0, 'warga_senang', 'Warga Tersenyum', 'Capai kebahagiaan 60.', 60, 60, 3, (m) => m.s.stats.happiness),

  q(1, 'penduduk_300', 'Desa Ramai', 'Capai 300 penduduk.', 300, 120, 2, (m) => m.s.stats.population),
  q(1, 'aspal', 'Jalan Mulus', 'Miliki 120 petak jalan aspal atau jalan raya.', 120, 100, 2, (m) => m.roads(2)),
  q(1, 'kelurahan', 'Kantor Resmi', 'Bangun kantor kelurahan.', 1, 110, 3, (m) => m.count('kantor_kelurahan')),
  q(1, 'aman_desa', 'Desa Aman', 'Capai keamanan 60.', 60, 100, 2, (m) => m.s.stats.aman),
  q(1, 'pabrik', 'Asap Pertama', 'Pekerjakan 60 orang di industri.', 60, 120, 2, (m) => m.staff('industri')),
  q(1, 'rumah_teras', 'Rumah Naik Kelas', 'Miliki 15 hunian tingkat 3 ke atas.', 15, 110, 2, (m) => m.homes(3)),
  q(1, 'proyek_desa', 'Proyek Bersama', 'Selesaikan 2 proyek kota.', 2, 130, 3, (m) => m.s.finished.length),

  q(2, 'penduduk_1000', 'Seribu Jiwa', 'Capai 1.000 penduduk.', 1000, 260, 3, (m) => m.s.stats.population),
  q(2, 'balai_kota', 'Pusat Pemerintahan', 'Bangun balai kota.', 1, 300, 4, (m) => m.count('balai_kota')),
  q(2, 'rumah_susun', 'Hidup Bertingkat', 'Miliki 4 bangunan apartemen.', 4, 220, 2, (m) => m.count('rusun_4lt', 'apartemen_8lt', 'apartemen_16lt', 'kondominium_26lt', 'menara_hunian_38')),
  q(2, 'perkantoran', 'Kawasan Kantor', 'Pekerjakan 150 orang di perkantoran.', 150, 260, 2, (m) => m.staff('kantor')),
  q(2, 'terminal', 'Naik Angkutan', 'Bangun 2 simpul transportasi.', 2, 240, 2, (m) => m.count('transportasi')),
  q(2, 'kas_dua_miliar', 'Kas Sehat', 'Simpan kas 2 miliar rupiah (dihitung dalam juta).', 2000, 200, 2, (m) => m.s.treasury / J),
  q(2, 'kota_sehat', 'Kota Sehat', 'Capai kesehatan 65.', 65, 240, 3, (m) => m.s.stats.sehat),

  q(3, 'penduduk_3000', 'Tiga Ribu Jiwa', 'Capai 3.000 penduduk.', 3000, 700, 3, (m) => m.s.stats.population),
  q(3, 'kampus', 'Kota Pelajar', 'Bangun universitas.', 1, 800, 4, (m) => m.count('universitas')),
  q(3, 'langit_kota', 'Garis Langit', 'Miliki 5 menara kantor (22 lantai ke atas).', 5, 700, 3, (m) => m.count('menara_kantor_22', 'menara_kaca_36', 'menara_pilin_48', 'menara_kembar')),
  q(3, 'tujuan_wisata', 'Tujuan Wisata', 'Capai pariwisata 50.', 50, 700, 3, (m) => m.s.stats.wisata),
  q(3, 'dewan', 'Suara Rakyat', 'Bangun gedung dewan.', 1, 600, 4, (m) => m.count('gedung_dewan')),
  q(3, 'landmark_3', 'Wajah Kota', 'Bangun 3 landmark.', 3, 800, 3, (m) => m.count('landmark')),
  q(3, 'bebas_macet', 'Bebas Macet', 'Capai kelancaran 60.', 60, 650, 3, (m) => m.s.stats.lancar),

  q(4, 'penduduk_5500', 'Kota Tak Pernah Tidur', 'Capai 5.500 penduduk.', 5500, 2000, 4, (m) => m.s.stats.population),
  q(4, 'bandara', 'Gerbang Dunia', 'Bangun bandara.', 1, 3000, 5, (m) => m.count('bandara')),
  q(4, 'istana', 'Istana Gubernur', 'Bangun istana gubernur.', 1, 2000, 5, (m) => m.count('istana_gubernur')),
  q(4, 'menara_griya', 'Menara Griya', 'Bangun Menara Griya.', 1, 4000, 6, (m) => m.count('menara_griya')),
  q(4, 'kota_idaman', 'Kota Idaman', 'Capai kebahagiaan 72.', 72, 2500, 6, (m) => m.s.stats.happiness),
  q(4, 'warisan', 'Warisan Pemimpin', 'Selesaikan 10 proyek kota.', 10, 3000, 6, (m) => m.s.finished.length),
];
export const MISSIONS: Mission[] = ROWS.map((r) => ({ id: r.id, title: r.title, text: r.text, era: r.era, goal: r.goal, reward: r.reward, reputation: r.reputation }));
export const missionOf = (id: string): Mission | undefined => MISSIONS.find((m) => m.id === id);
const MEASURE = new Map(ROWS.map((r) => [r.id, r.measure]));
export const measureMission = (id: string, m: Metrics): number => Math.max(0, Math.floor(MEASURE.get(id)?.(m) ?? 0));
/** misi yang terbuka bersamaan */
export const OPEN_MISSIONS = 4;
