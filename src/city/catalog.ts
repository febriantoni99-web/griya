/**
 * Katalog bangunan kota. Id dan tapak harus sama dengan aset pack `city`.
 * Uang ditulis dalam juta rupiah lalu dikali JT. Listrik, air, dan sampah baku dihitung dari keluarga dan pekerja.
 */
import { HOME, HOME_MODELS, type CityEffect, type Era, type Model, type ModelCategory, type ServiceId, type ZoneId } from './types';

export const JT = 1_000_000;
type Lv = Model['level'];
type Extra = Partial<Pick<Model, 'power' | 'water' | 'waste' | 'pollution' | 'service' | 'effect' | 'unique' | 'description'>>;
const sv = (id: ServiceId, strength: number, radius: number) => ({ id, strength, radius });
const ef = (e: Partial<Record<CityEffect, number>>) => e;
const base = (homes: number, jobs: number) => ({
  power: Math.ceil(homes + jobs * 0.4), water: Math.ceil(homes + jobs * 0.3), waste: Math.ceil(homes + jobs * 0.3),
});

/** bangunan zona: dibangun warga, kas kota tidak keluar */
const Z = (zone: ZoneId, category: ModelCategory) =>
  (id: string, name: string, w: number, d: number, level: Lv, era: Era, hours: number, homes: number, jobs: number, x: Extra = {}): Model =>
    ({ id, name, category, zone, w, d, level, era, cost: 0, upkeep: 0, hours, homes, jobs, ...base(homes, jobs), ...x });
/** bangunan kota: dibangun pemimpin */
const P = (category: ModelCategory) =>
  (id: string, name: string, w: number, d: number, level: Lv, era: Era, cost: number, upkeep: number, hours: number, jobs: number, x: Extra = {}): Model =>
    ({ id, name, category, w, d, level, era, cost: cost * JT, upkeep: Math.round(upkeep * JT), hours, homes: 0, jobs, ...base(0, jobs), ...x });

const hunian = Z('apartemen', 'hunian'), niaga = Z('niaga', 'niaga'), kantor = Z('kantor', 'kantor'), industri = Z('industri', 'industri'), tani = Z('tani', 'tani');
const gov = P('pemerintahan'), lay = P('layanan'), ibadah = P('ibadah'), trans = P('transportasi'), util = P('utilitas'), taman = P('taman'), mark = P('landmark');
const toko = (s: number, r: number, x: Extra = {}): Extra => ({ ...x, service: [sv('belanja', s, r), ...(x.service ?? [])] });

export const CATALOG: Model[] = [
  hunian('rusun_4lt', 'Rumah Susun', 2, 1, 2, 2, 40, 12, 0),
  hunian('apartemen_8lt', 'Apartemen 8 Lantai', 2, 1, 3, 2, 48, 20, 2),
  hunian('apartemen_16lt', 'Apartemen 16 Lantai', 2, 2, 4, 3, 60, 48, 4),
  hunian('kondominium_26lt', 'Kondominium', 2, 2, 5, 3, 72, 64, 6),
  hunian('menara_hunian_38', 'Menara Hunian', 2, 2, 5, 4, 84, 96, 8),

  niaga('pasar_tradisional', 'Pasar Tradisional', 2, 2, 1, 0, 30, 0, 24, toko(45, 12)),
  niaga('ruko_2lt', 'Ruko Dua Lantai', 1, 1, 1, 0, 20, 0, 5, toko(18, 6)),
  niaga('rumah_makan', 'Rumah Makan', 1, 1, 1, 0, 18, 0, 5, toko(18, 6)),
  niaga('bengkel_motor', 'Bengkel Motor', 1, 1, 1, 0, 16, 0, 4, toko(10, 5)),
  niaga('toko_bangunan', 'Toko Bangunan', 1, 1, 1, 0, 18, 0, 4, toko(12, 6)),
  niaga('barbershop', 'Pangkas Rambut', 1, 1, 1, 0, 14, 0, 3, toko(10, 5)),
  niaga('ruko_3lt', 'Ruko Tiga Lantai', 1, 1, 2, 1, 26, 0, 8, toko(22, 7)),
  niaga('minimarket', 'Minimarket', 1, 1, 2, 1, 20, 0, 6, toko(30, 7)),
  niaga('kedai_kopi', 'Kedai Kopi', 1, 1, 2, 1, 18, 0, 5, toko(20, 7)),
  niaga('apotek', 'Apotek', 1, 1, 2, 1, 20, 0, 5, toko(16, 6, { service: [sv('kesehatan', 10, 6)] })),
  niaga('hotel_melati', 'Hotel Melati', 1, 1, 2, 1, 28, 0, 7, { effect: ef({ wisata: 0.4 }) }),
  niaga('pusat_kuliner', 'Pusat Kuliner', 2, 1, 2, 1, 26, 0, 18, toko(38, 10, { effect: ef({ wisata: 0.6 }) })),
  niaga('spbu', 'SPBU', 2, 1, 2, 1, 26, 0, 8, toko(14, 8, { pollution: 12 })),
  niaga('toko_elektronik', 'Toko Elektronik', 2, 1, 3, 2, 30, 0, 12, toko(30, 9)),
  niaga('supermarket', 'Supermarket', 2, 2, 3, 2, 36, 0, 36, toko(55, 14)),
  niaga('bioskop', 'Bioskop', 2, 2, 3, 2, 40, 0, 26, toko(35, 14, { effect: ef({ bahagia: 0.5 }) })),
  niaga('dealer_mobil', 'Dealer Mobil', 2, 1, 3, 2, 30, 0, 12, toko(15, 8)),
  niaga('hotel_bintang3', 'Hotel Bintang Tiga', 2, 1, 3, 2, 44, 0, 26, { effect: ef({ wisata: 1.2 }) }),
  niaga('pusat_kebugaran', 'Pusat Kebugaran', 1, 1, 3, 2, 24, 0, 7, toko(15, 7, { service: [sv('kesehatan', 8, 6)] })),
  niaga('studio_konten', 'Studio Konten', 1, 1, 4, 3, 26, 0, 8, { effect: ef({ ekonomi: 0.2 }) }),
  niaga('gedung_konser_mini', 'Gedung Konser Mini', 2, 1, 4, 3, 40, 0, 18, toko(20, 12, { effect: ef({ wisata: 1.2, bahagia: 0.5 }) })),
  niaga('resor_tropis', 'Resor Tropis', 2, 2, 4, 3, 54, 0, 40, { effect: ef({ wisata: 2.5 }) }),
  niaga('mal_kota', 'Mal Kota', 3, 3, 4, 3, 72, 0, 110, toko(75, 20, { effect: ef({ bahagia: 0.6 }) })),
  niaga('hotel_bintang5', 'Hotel Bintang Lima', 2, 2, 5, 3, 72, 0, 60, { effect: ef({ wisata: 3 }) }),
  niaga('mal_megah', 'Mal Megah', 4, 3, 5, 4, 96, 0, 180, toko(90, 28, { effect: ef({ wisata: 3, bahagia: 1.5 }), unique: true })),

  kantor('kantor_koperasi', 'Kantor Koperasi', 1, 1, 1, 1, 20, 0, 8),
  kantor('kantor_3lt', 'Kantor Tiga Lantai', 1, 1, 1, 1, 26, 0, 12),
  kantor('bank_cabang', 'Bank Cabang', 1, 1, 2, 1, 28, 0, 12),
  kantor('studio_kreatif', 'Studio Kreatif', 1, 1, 3, 2, 26, 0, 14),
  kantor('kantor_startup', 'Kantor Rintisan', 2, 1, 3, 2, 34, 0, 26),
  kantor('kantor_7lt', 'Kantor Tujuh Lantai', 2, 1, 3, 2, 42, 0, 40),
  kantor('kantor_12lt', 'Kantor Dua Belas Lantai', 2, 2, 3, 2, 54, 0, 80),
  kantor('pusat_data', 'Pusat Data', 2, 1, 4, 3, 48, 0, 22, { power: 45 }),
  kantor('studio_tv', 'Studio Televisi', 2, 2, 4, 3, 52, 0, 55, { effect: ef({ wisata: 1 }) }),
  kantor('menara_kantor_22', 'Menara Kantor 22 Lantai', 2, 2, 4, 3, 66, 0, 130),
  kantor('menara_kaca_36', 'Menara Kaca 36 Lantai', 2, 2, 5, 3, 80, 0, 190),
  kantor('menara_pilin_48', 'Menara Pilin 48 Lantai', 2, 2, 5, 4, 96, 0, 240, { effect: ef({ wisata: 1.5 }) }),
  kantor('menara_kembar', 'Menara Kembar', 3, 2, 5, 4, 110, 0, 320, { effect: ef({ wisata: 4 }), unique: true }),
  kantor('bursa_efek', 'Bursa Efek', 2, 2, 5, 4, 80, 0, 120, { effect: ef({ ekonomi: 5 }), unique: true }),
  kantor('kantor_pusat_megah', 'Kantor Pusat Megah', 3, 3, 5, 4, 100, 0, 260, { effect: ef({ ekonomi: 4 }), unique: true }),

  industri('penggilingan_padi', 'Penggilingan Padi', 1, 1, 1, 0, 18, 0, 5, { pollution: 14 }),
  industri('mebel_kayu', 'Bengkel Mebel Kayu', 1, 1, 1, 0, 20, 0, 7, { pollution: 14 }),
  industri('pabrik_tahu', 'Pabrik Tahu', 1, 1, 1, 0, 18, 0, 6, { pollution: 18, water: 6 }),
  industri('gudang', 'Gudang', 2, 1, 2, 1, 24, 0, 12, { pollution: 10 }),
  industri('pabrik_tekstil', 'Pabrik Tekstil', 2, 2, 2, 1, 40, 0, 42, { pollution: 48, power: 34, water: 34 }),
  industri('pabrik_makanan', 'Pabrik Makanan', 2, 2, 3, 2, 44, 0, 50, { pollution: 34, power: 40, water: 34 }),
  industri('pabrik_elektronik', 'Pabrik Elektronik', 2, 2, 4, 3, 54, 0, 64, { pollution: 26, power: 58 }),
  industri('pabrik_otomotif', 'Pabrik Otomotif', 3, 2, 4, 3, 66, 0, 96, { pollution: 44, power: 86 }),
  industri('pabrik_robotik', 'Pabrik Robotik', 2, 2, 5, 4, 66, 0, 48, { pollution: 8, power: 64, effect: ef({ ekonomi: 1 }) }),

  tani('sawah', 'Sawah', 1, 1, 1, 0, 8, 0, 3, { power: 0, water: 2, waste: 0 }),
  tani('kebun_sayur', 'Kebun Sayur', 1, 1, 1, 0, 8, 0, 3, { power: 0, water: 2, waste: 0 }),
  tani('kandang_ayam', 'Kandang Ayam', 1, 1, 1, 0, 10, 0, 3, { power: 1, water: 1, waste: 1, pollution: 12 }),
  tani('tambak', 'Tambak Ikan', 1, 1, 2, 0, 12, 0, 4, { power: 1, water: 1, waste: 0 }),
  tani('kebun_kelapa', 'Kebun Kelapa', 1, 1, 2, 1, 12, 0, 4, { power: 0, water: 2, waste: 0 }),
  tani('rumah_kaca', 'Rumah Kaca', 1, 1, 3, 2, 18, 0, 6, { power: 4, water: 4, waste: 1 }),
  tani('tani_vertikal', 'Tani Vertikal', 1, 1, 5, 3, 34, 0, 14, { power: 16, water: 8, waste: 2 }),

  gov('balai_desa', 'Balai Desa', 1, 1, 1, 0, 120, 1.5, 24, 5, { effect: ef({ bahagia: 2 }), unique: true, description: 'Pusat musyawarah warga.' }),
  gov('kantor_kelurahan', 'Kantor Kelurahan', 1, 1, 2, 1, 260, 4, 30, 12, { effect: ef({ bahagia: 2, ekonomi: 1 }), unique: true, description: 'Melayani surat dan izin warga. Syarat menuju Kota Kecil.' }),
  gov('balai_kota', 'Balai Kota', 3, 2, 3, 2, 1500, 16, 60, 45, { effect: ef({ bahagia: 3, ekonomi: 3 }), unique: true, description: 'Kantor wali kota. Syarat menuju Kota Besar.' }),
  gov('gedung_dewan', 'Gedung Dewan', 3, 2, 4, 3, 4200, 36, 72, 70, { effect: ef({ aman: 3, ekonomi: 4 }), unique: true, description: 'Tempat wakil rakyat bersidang. Syarat menuju Metropolitan.' }),
  gov('istana_gubernur', 'Istana Gubernur', 3, 3, 5, 4, 14000, 80, 96, 90, { effect: ef({ bahagia: 4, wisata: 6, ekonomi: 4 }), unique: true, description: 'Kediaman dan kantor gubernur.' }),

  lay('puskesmas', 'Puskesmas', 1, 1, 1, 0, 180, 3.2, 28, 8, { service: [sv('kesehatan', 55, 14)] }),
  lay('rumah_sakit', 'Rumah Sakit', 3, 2, 3, 2, 1900, 24, 64, 70, { service: [sv('kesehatan', 82, 24)] }),
  lay('rumah_sakit_pusat', 'Rumah Sakit Pusat', 3, 3, 5, 3, 8500, 75, 90, 160, { service: [sv('kesehatan', 95, 36)], effect: ef({ sehat: 4 }) }),
  lay('paud', 'PAUD', 1, 1, 1, 0, 90, 1.4, 18, 4, { service: [sv('pendidikan', 28, 9)] }),
  lay('sekolah_dasar', 'Sekolah Dasar', 2, 1, 1, 0, 260, 4.5, 34, 12, { service: [sv('pendidikan', 55, 14)] }),
  lay('sekolah_menengah', 'Sekolah Menengah', 2, 2, 2, 1, 850, 12, 46, 30, { service: [sv('pendidikan', 72, 20)] }),
  lay('universitas', 'Universitas', 4, 3, 5, 3, 5600, 52, 90, 140, { service: [sv('pendidikan', 92, 34)], effect: ef({ didik: 6, ekonomi: 3 }) }),
  lay('perpustakaan', 'Perpustakaan', 2, 1, 2, 1, 360, 5, 32, 10, { service: [sv('pendidikan', 35, 14)], effect: ef({ didik: 1 }) }),
  lay('pusat_vokasi', 'Pusat Vokasi', 2, 1, 3, 2, 650, 9, 38, 18, { service: [sv('pendidikan', 40, 16)], effect: ef({ didik: 2, ekonomi: 1 }) }),
  lay('pos_polisi', 'Pos Polisi', 1, 1, 1, 0, 110, 2.4, 18, 5, { service: [sv('polisi', 50, 13)] }),
  lay('kantor_polisi', 'Kantor Polisi', 2, 1, 3, 1, 700, 11, 40, 30, { service: [sv('polisi', 80, 22)] }),
  lay('markas_tentara', 'Markas Tentara', 3, 2, 4, 2, 3000, 32, 64, 80, { service: [sv('polisi', 60, 28)], effect: ef({ aman: 5 }), unique: true }),
  lay('pos_damkar', 'Pos Damkar', 2, 1, 2, 0, 320, 5.5, 30, 14, { service: [sv('damkar', 78, 21)] }),

  ibadah('musala', 'Musala', 1, 1, 1, 0, 80, 0.5, 20, 1, { service: [sv('ibadah', 50, 11)] }),
  ibadah('masjid_agung', 'Masjid Agung', 3, 3, 4, 2, 2600, 12, 80, 16, { service: [sv('ibadah', 90, 30)], effect: ef({ wisata: 2, bahagia: 1 }) }),
  ibadah('gereja', 'Gereja', 2, 1, 2, 1, 480, 2.5, 40, 4, { service: [sv('ibadah', 60, 17)] }),
  ibadah('pura', 'Pura', 2, 2, 2, 1, 520, 2.5, 42, 4, { service: [sv('ibadah', 60, 17)], effect: ef({ wisata: 1 }) }),
  ibadah('wihara', 'Wihara', 2, 1, 2, 1, 480, 2.5, 40, 4, { service: [sv('ibadah', 60, 17)] }),
  ibadah('kelenteng', 'Kelenteng', 1, 1, 2, 1, 260, 1.5, 32, 2, { service: [sv('ibadah', 50, 14)], effect: ef({ wisata: 1 }) }),

  trans('terminal_angkot', 'Terminal Angkot', 2, 1, 1, 1, 180, 3, 26, 10, { service: [sv('transit', 45, 14)], pollution: 8 }),
  trans('terminal_bus', 'Terminal Bus', 2, 2, 3, 2, 850, 11, 44, 28, { service: [sv('transit', 68, 21)], pollution: 14 }),
  trans('stasiun_kereta', 'Stasiun Kereta', 3, 1, 4, 2, 2600, 24, 64, 40, { service: [sv('transit', 80, 27)], effect: ef({ ekonomi: 2, lancar: 2 }) }),
  trans('stasiun_mrt', 'Stasiun MRT', 2, 1, 5, 3, 4200, 32, 70, 36, { service: [sv('transit', 88, 25)], effect: ef({ lancar: 3 }) }),
  trans('bandara', 'Bandara', 6, 4, 5, 3, 22000, 110, 120, 240, { service: [sv('transit', 40, 20)], pollution: 40, effect: ef({ wisata: 14, ekonomi: 6 }), unique: true }),
  trans('pelabuhan', 'Pelabuhan', 4, 2, 4, 2, 7000, 42, 84, 120, { pollution: 30, effect: ef({ ekonomi: 6, wisata: 2 }), unique: true, description: 'Harus menempel air. Menaikkan hasil ekspor.' }),
  trans('gedung_parkir', 'Gedung Parkir', 2, 1, 3, 2, 420, 3, 32, 4, { effect: ef({ lancar: 2 }) }),

  util('genset_desa', 'Genset Desa', 1, 1, 1, 0, 90, 1.8, 12, 2, { power: -90, water: 0, waste: 0, pollution: 16 }),
  util('gardu_induk', 'Gardu Induk', 1, 1, 2, 1, 620, 13, 28, 4, { power: -480, water: 0, waste: 0, description: 'Membeli listrik dari jaringan nasional.' }),
  util('kincir_angin', 'Kincir Angin', 1, 1, 3, 1, 330, 2, 26, 1, { power: -160, water: 0, waste: 0 }),
  util('plts', 'PLTS', 2, 2, 4, 2, 1700, 8, 44, 6, { power: -800, water: 0, waste: 0, effect: ef({ bersih: 1 }) }),
  util('pltu', 'PLTU', 3, 2, 4, 2, 3600, 34, 72, 60, { power: -2400, water: 40, waste: 20, pollution: 80 }),
  util('menara_air', 'Menara Air', 1, 1, 1, 0, 110, 1.4, 14, 1, { power: 2, water: -160, waste: 0 }),
  util('instalasi_air', 'Instalasi Air Bersih', 2, 2, 3, 1, 1300, 12, 44, 16, { power: 24, water: -1500, waste: 4 }),
  util('tps3r', 'TPS 3R', 1, 1, 2, 0, 100, 2, 16, 6, { power: 2, water: 1, waste: -200, pollution: 14 }),
  util('tpa', 'TPA Sampah', 2, 2, 3, 1, 650, 9, 30, 18, { power: 6, water: 4, waste: -1300, pollution: 62 }),
  util('ipal', 'IPAL', 2, 2, 4, 2, 1300, 11, 44, 14, { power: 20, water: 0, waste: -500, effect: ef({ bersih: 5, sehat: 2 }) }),
  util('menara_bts', 'Menara BTS', 1, 1, 2, 1, 220, 1.6, 18, 1, { power: 6, water: 0, waste: 0, effect: ef({ ekonomi: 1.5, bahagia: 0.5 }) }),

  taman('taman_kecil', 'Taman Kecil', 1, 1, 1, 0, 45, 0.5, 10, 1, { service: [sv('taman', 34, 8)] }),
  taman('taman_bermain', 'Taman Bermain', 1, 1, 1, 0, 60, 0.7, 12, 1, { service: [sv('taman', 40, 9)] }),
  taman('lapangan_futsal', 'Lapangan Futsal', 1, 1, 2, 1, 85, 0.9, 14, 2, { service: [sv('taman', 36, 10), sv('kesehatan', 6, 8)] }),
  taman('pemakaman', 'Pemakaman', 1, 1, 1, 0, 40, 0.3, 10, 1, { service: [sv('taman', 6, 5)], effect: ef({ sehat: 0.7 }) }),
  taman('kolam_renang', 'Kolam Renang', 2, 1, 2, 1, 260, 3, 26, 8, { service: [sv('taman', 48, 13)], water: 20 }),
  taman('alun_alun', 'Alun-Alun', 2, 2, 2, 1, 420, 3, 28, 4, { service: [sv('taman', 62, 17)], effect: ef({ bahagia: 1, wisata: 1 }) }),
  taman('lapangan_bola', 'Lapangan Bola', 3, 2, 2, 1, 380, 2.6, 24, 4, { service: [sv('taman', 52, 16)] }),
  taman('gor', 'Gelanggang Olahraga', 2, 2, 3, 2, 900, 8, 44, 16, { service: [sv('taman', 58, 19), sv('kesehatan', 12, 14)] }),
  taman('taman_kota', 'Taman Kota', 3, 3, 3, 2, 850, 6, 36, 8, { service: [sv('taman', 80, 22)], effect: ef({ bersih: 1, bahagia: 1 }) }),
  taman('kebun_raya', 'Kebun Raya', 3, 3, 4, 3, 2600, 14, 54, 22, { service: [sv('taman', 86, 26)], effect: ef({ wisata: 6, bersih: 3 }), unique: true }),
  taman('taman_hiburan', 'Taman Hiburan', 4, 3, 4, 3, 5200, 22, 72, 80, { service: [sv('taman', 66, 26)], effect: ef({ wisata: 10, bahagia: 2 }), unique: true }),
  taman('stadion', 'Stadion', 4, 4, 5, 3, 6500, 32, 90, 60, { service: [sv('taman', 70, 30)], effect: ef({ wisata: 7, bahagia: 3 }), unique: true }),

  mark('gapura_kota', 'Gapura Kota', 1, 1, 1, 0, 95, 0.3, 16, 0, { effect: ef({ wisata: 1.5, bahagia: 0.5 }) }),
  mark('patung_nelayan', 'Patung Nelayan', 1, 1, 2, 1, 260, 0.5, 24, 0, { effect: ef({ wisata: 3 }), unique: true }),
  mark('tugu_perjuangan', 'Tugu Perjuangan', 2, 2, 2, 1, 620, 1.5, 36, 2, { service: [sv('taman', 30, 12)], effect: ef({ wisata: 4, bahagia: 1 }), unique: true }),
  mark('candi_bata', 'Candi Bata', 2, 2, 3, 1, 950, 2.5, 48, 6, { effect: ef({ wisata: 7 }), unique: true }),
  mark('museum_nusantara', 'Museum Nusantara', 2, 2, 3, 2, 1500, 8, 48, 20, { service: [sv('pendidikan', 20, 18)], effect: ef({ wisata: 6, didik: 2 }), unique: true }),
  mark('gedung_kesenian', 'Gedung Kesenian', 3, 2, 3, 2, 1900, 10, 54, 30, { effect: ef({ wisata: 6, bahagia: 2 }), unique: true }),
  mark('monumen_sayap', 'Monumen Sayap', 2, 2, 4, 2, 2100, 4, 54, 4, { service: [sv('taman', 30, 14)], effect: ef({ wisata: 8 }), unique: true }),
  mark('menara_pandang', 'Menara Pandang', 2, 2, 4, 3, 4200, 11, 66, 18, { effect: ef({ wisata: 10 }), unique: true }),
  mark('observatorium', 'Observatorium', 2, 2, 4, 3, 3400, 9, 60, 16, { service: [sv('pendidikan', 30, 22)], effect: ef({ didik: 4, wisata: 5 }), unique: true }),
  mark('menara_griya', 'Menara Griya', 3, 3, 5, 4, 30000, 70, 120, 120, { effect: ef({ wisata: 20, bahagia: 4, ekonomi: 5 }), unique: true, description: 'Kebanggaan kota, terlihat dari seluruh penjuru.' }),
];

const HOME_ERA: Record<Lv, Era> = { 1: 0, 2: 0, 3: 1, 4: 2, 5: 3 };
/** Rumah warga sebagai Model; tidak ada di CATALOG karena bukan aset pack kota */
export const HOME_CATALOG: Model[] = HOME_MODELS.map((h) => ({
  id: h.id, name: h.name, category: 'hunian', zone: 'rumah', w: 1, d: 1, level: h.level, era: HOME_ERA[h.level],
  cost: 0, upkeep: 0, hours: 12 + h.level * 6, homes: h.homes, jobs: 0, ...base(h.homes, 0),
}));
export const ORIGIN_MODEL: Model = {
  id: 'kampung_asal', name: 'Kampung Asal', category: 'asal', w: HOME.x1 - HOME.x0 + 1, d: HOME.z1 - HOME.z0 + 1, level: 1, era: 0,
  cost: 0, upkeep: 0, hours: 0, homes: 12, jobs: 6, power: 0, water: 0, waste: 0, unique: true,
  service: [sv('polisi', 22, 12), sv('damkar', 12, 10), sv('ibadah', 40, 13), sv('belanja', 32, 13), sv('taman', 12, 10)],
  description: 'Lingkungan lama di sekitar rumah Anda. Punya sumur dan listrik sendiri.',
};
const BY_ID = new Map<string, Model>([...CATALOG, ...HOME_CATALOG, ORIGIN_MODEL].map((m) => [m.id, m]));
export const modelOf = (id: string): Model | undefined => BY_ID.get(id);
/** model yang tumbuh sendiri per zona */
export const ZONE_MODELS: Record<ZoneId, Model[]> = {
  rumah: HOME_CATALOG, apartemen: [], niaga: [], kantor: [], industri: [], tani: [],
};
for (const m of CATALOG) if (m.zone) ZONE_MODELS[m.zone].push(m);
/** era pertama zona ini boleh dipakai */
export const ZONE_ERA = Object.fromEntries(Object.entries(ZONE_MODELS).map(([z, l]) => [z, Math.min(...l.map((m) => m.era))])) as Record<ZoneId, Era>;
/** harus menempel petak air */
export const WATERSIDE = new Set(['pelabuhan']);
