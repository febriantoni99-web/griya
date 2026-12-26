/**
 * Bidang kerja, pekerjaan, dan tindakan profesi. Murni data: hanya mengimpor tipe, supaya economy.ts dapat memakainya tanpa impor melingkar.
 * 12 pekerjaan pertama adalah pekerjaan Mode Hidup yang lama; id, nama, gaji, jam, dan harinya tidak boleh berubah karena dipakai simpanan pemain.
 */
import type { Career, CareerAction, Field, FieldId, ModelCategory } from './types';

const KERJA = [1, 2, 3, 4, 5], ENAM = [1, 2, 3, 4, 5, 6], AKHIR = [0, 2, 3, 4, 5, 6], TIAP = [0, 1, 2, 3, 4, 5, 6];

export const FIELD_LIST: Field[] = [
  { id: 'pemerintahan', name: 'Pemerintahan', description: 'Mengurus warga, anggaran, dan arah pembangunan kota.', color: '#8c3b32' },
  { id: 'kepolisian', name: 'Kepolisian', description: 'Menjaga ketertiban, mengatur jalan, dan mengungkap kejahatan.', color: '#4a4038' },
  { id: 'militer', name: 'Militer', description: 'Menjaga wilayah dan turun tangan saat bencana.', color: '#4f6138' },
  { id: 'karyawan', name: 'Karyawan', description: 'Menjalankan kantor, toko, dan gudang setiap hari.', color: '#3f6f8c' },
  { id: 'pengusaha', name: 'Pengusaha', description: 'Membuka usaha, menanggung risiko, dan menciptakan lapangan kerja.', color: '#b0762a' },
  { id: 'freelance', name: 'Pekerja Lepas', description: 'Mengatur waktu sendiri dan hidup dari proyek ke proyek.', color: '#7a5a8c' },
  { id: 'influencer', name: 'Influencer', description: 'Membuat konten, mengumpulkan pengikut, dan menggerakkan tren.', color: '#c2507a' },
  { id: 'kesehatan', name: 'Kesehatan', description: 'Merawat, mengobati, dan mencegah penyakit.', color: '#2f8f86' },
  { id: 'pendidikan', name: 'Pendidikan', description: 'Mengajar dan membuka jalan bagi generasi berikutnya.', color: '#3b67a8' },
  { id: 'teknologi', name: 'Teknologi', description: 'Membangun aplikasi, jaringan, dan layanan digital.', color: '#3a6fb0' },
  { id: 'konstruksi', name: 'Konstruksi', description: 'Merancang dan mendirikan bangunan.', color: '#c9803e' },
  { id: 'kuliner', name: 'Kuliner', description: 'Memasak, menyeduh, dan menjamu.', color: '#b8472f' },
  { id: 'transportasi', name: 'Transportasi', description: 'Menggerakkan orang dan barang ke seluruh kota.', color: '#2f8f6b' },
  { id: 'pertanian', name: 'Pertanian dan Perikanan', description: 'Menghasilkan pangan dari sawah, kebun, kandang, dan laut.', color: '#6f8c3a' },
  { id: 'industri', name: 'Industri', description: 'Menjalankan mesin, bengkel, dan jalur produksi.', color: '#6a6f78' },
  { id: 'keuangan', name: 'Keuangan', description: 'Menjaga uang tetap tercatat, aman, dan berputar.', color: '#2f6b52' },
  { id: 'hukum', name: 'Hukum', description: 'Menegakkan aturan dan membela hak warga.', color: '#5a4636' },
  { id: 'media', name: 'Media', description: 'Mengabarkan apa yang terjadi di kota.', color: '#a34d6b' },
  { id: 'seni', name: 'Seni dan Kerajinan', description: 'Menghidupkan panggung, kain, bunyi, dan rupa.', color: '#8f4a55' },
  { id: 'olahraga', name: 'Olahraga', description: 'Berlatih, bertanding, dan mengajak warga bergerak.', color: '#d08a2e' },
  { id: 'pariwisata', name: 'Pariwisata', description: 'Menyambut tamu dan memperkenalkan kota.', color: '#3d93a8' },
  { id: 'energi', name: 'Energi', description: 'Menjaga listrik kota tetap menyala.', color: '#d1a62b' },
  { id: 'lingkungan', name: 'Lingkungan', description: 'Merawat kebersihan, taman, sungai, dan hutan.', color: '#4f7350' },
  { id: 'sains', name: 'Sains', description: 'Meneliti alam dan mencari jawaban baru.', color: '#4f5fa0' },
  { id: 'sosial', name: 'Sosial dan Kedaruratan', description: 'Mendampingi warga yang membutuhkan dan datang saat darurat.', color: '#c4562f' },
];

/** Jenjang baku per bidang, dari bawah ke atas. */
const RANKS: Record<FieldId, string[]> = {
  pemerintahan: ['Staf Pemula', 'Staf Ahli', 'Kepala Seksi', 'Kepala Bagian', 'Pejabat Utama'],
  kepolisian: ['Bintara Muda', 'Bintara Tinggi', 'Perwira Pertama', 'Perwira Menengah', 'Perwira Tinggi'],
  militer: ['Tamtama', 'Bintara', 'Perwira Pertama', 'Perwira Menengah', 'Perwira Tinggi'],
  karyawan: ['Karyawan Magang', 'Karyawan Tetap', 'Karyawan Senior', 'Penyelia', 'Manajer'],
  pengusaha: ['Perintis', 'Pengusaha Kecil', 'Pengusaha Menengah', 'Pengusaha Besar', 'Taipan'],
  freelance: ['Pemula', 'Tepercaya', 'Berpengalaman', 'Pilihan Klien', 'Maestro'],
  influencer: ['Akun Baru', 'Kreator Naik Daun', 'Kreator Ternama', 'Selebritas Kota', 'Ikon Nasional'],
  kesehatan: ['Tenaga Baru', 'Tenaga Terlatih', 'Tenaga Senior', 'Kepala Ruang', 'Kepala Layanan'],
  pendidikan: ['Pengajar Muda', 'Pengajar Madya', 'Pengajar Senior', 'Koordinator', 'Pengajar Utama'],
  teknologi: ['Junior', 'Madya', 'Senior', 'Pemimpin Tim', 'Kepala Teknologi'],
  konstruksi: ['Pembantu Lapangan', 'Pelaksana', 'Ahli Muda', 'Ahli Madya', 'Pimpinan Proyek'],
  kuliner: ['Pembantu Dapur', 'Juru Masak', 'Juru Masak Senior', 'Wakil Kepala Dapur', 'Kepala Dapur'],
  transportasi: ['Awak Baru', 'Awak Tetap', 'Awak Senior', 'Kepala Regu', 'Kepala Operasi'],
  pertanian: ['Buruh Harian', 'Penggarap', 'Pemilik Mandiri', 'Ketua Kelompok', 'Juragan'],
  industri: ['Magang', 'Teknisi', 'Teknisi Senior', 'Kepala Regu', 'Kepala Pabrik'],
  keuangan: ['Staf Junior', 'Staf Senior', 'Penyelia', 'Kepala Cabang', 'Direktur'],
  hukum: ['Magang', 'Praktisi Muda', 'Praktisi Madya', 'Praktisi Utama', 'Ahli Hukum Terkemuka'],
  media: ['Magang', 'Awak Redaksi', 'Redaktur', 'Produser', 'Pemimpin Redaksi'],
  seni: ['Pemula', 'Terampil', 'Mahir', 'Empu Muda', 'Empu'],
  olahraga: ['Pemula', 'Tingkat Kota', 'Tingkat Provinsi', 'Tingkat Nasional', 'Legenda'],
  pariwisata: ['Pramuwisata Muda', 'Pramuwisata', 'Pramuwisata Senior', 'Koordinator Wisata', 'Kepala Destinasi'],
  energi: ['Teknisi Muda', 'Teknisi', 'Teknisi Ahli', 'Kepala Gardu', 'Kepala Pembangkit'],
  lingkungan: ['Petugas Baru', 'Petugas Tetap', 'Petugas Senior', 'Kepala Regu', 'Kepala Wilayah'],
  sains: ['Asisten Peneliti', 'Peneliti Muda', 'Peneliti Madya', 'Peneliti Utama', 'Profesor Riset'],
  sosial: ['Relawan', 'Petugas', 'Petugas Senior', 'Koordinator', 'Kepala Lembaga'],
};

type Extra = Partial<Pick<Career, 'atHome' | 'ranks'>>;
type Outfit = [top: string, topColor: string, bottomColor: string];
/** `wear`: id aksesori dipisah spasi, paling banyak satu per titik pasang (lihat WEARABLE_SLOTS di characters/wearables.ts). */
const c = (
  id: string, name: string, field: FieldId, salary: number, [start, end]: [number, number], days: number[], era: Career['era'], edu: Career['edu'],
  works: ModelCategory[], wear: string, [top, topColor, bottomColor]: Outfit, extra: Extra = {},
): Career => ({
  id, name, field, salary, start, end, days, atHome: false, era, edu, ranks: RANKS[field], works, wearables: wear ? wear.split(' ') : [],
  outfit: { top, topColor, bottomColor }, ...extra,
});
const RUMAH: Extra = { atHome: true };
const POLISI: Outfit = ['kemeja', '#a08a5c', '#5a4632'], DINAS: Outfit = ['kemeja', '#b59a62', '#5c4a34'];
const TENTARA: Outfit = ['kemeja', '#55643c', '#454f33'], KANTOR: Outfit = ['kemeja', '#c9d3dc', '#34383f'];

export const CAREERS: Career[] = [
  /* ---- 12 pekerjaan lama, jangan diubah ---- */
  c('guru', 'Guru SD', 'pendidikan', 185_000, [7, 14], ENAM, 0, 3, ['layanan'], 'buku kacamata', ['kemeja_batik', '#7d6a45', '#3b3a3d']),
  c('perawat', 'Perawat puskesmas', 'kesehatan', 215_000, [7.5, 15.5], ENAM, 0, 3, ['layanan'], 'topi_perawat stetoskop masker_medis', ['blus', '#e9eef0', '#dfe6e8']),
  c('barista', 'Barista kedai kopi', 'kuliner', 145_000, [13, 21], AKHIR, 1, 1, ['niaga'], 'topi_bisbol', ['kaos', '#3b332d', '#4a4138']),
  c('pegawai_kelurahan', 'Pegawai kelurahan', 'pemerintahan', 210_000, [8, 16], KERJA, 0, 2, ['pemerintahan'], 'kalung_id tas_kerja', DINAS),
  c('montir', 'Montir bengkel', 'industri', 165_000, [8, 17], ENAM, 0, 1, ['niaga', 'industri'], 'kunci_inggris topi_bisbol', ['kaos', '#40566b', '#2f343b']),
  c('penulis_lepas', 'Penulis lepas', 'freelance', 190_000, [9, 15], KERJA, 0, 2, ['hunian'], 'laptop kacamata', ['kaos', '#8a6f52', '#4a4a52'], RUMAH),
  c('pedagang', 'Pedagang pasar', 'pengusaha', 180_000, [6.5, 13], [0, 1, 2, 3, 4, 6], 0, 0, ['niaga'], 'tas_belanja', ['kaos', '#b8662f', '#4a4238']),
  c('programmer', 'Programmer', 'teknologi', 480_000, [9, 17], KERJA, 1, 3, ['hunian', 'kantor'], 'laptop kacamata', ['kaos', '#4a5a78', '#2f343d'], RUMAH),
  c('penjahit', 'Penjahit rumahan', 'seni', 150_000, [8.5, 15.5], ENAM, 0, 1, ['hunian'], 'kacamata', ['blus', '#a5657a', '#4b4350'], RUMAH),
  c('pengemudi_ojek', 'Pengemudi ojek', 'transportasi', 155_000, [9, 18], ENAM, 0, 0, ['niaga', 'transportasi'], 'helm_ojek tas_ojek_boks', ['kaos', '#2f8f5b', '#2f3238']),
  c('teller_bank', 'Teller bank', 'keuangan', 270_000, [8, 16], KERJA, 1, 2, ['kantor', 'niaga'], 'dasi', KANTOR),
  c('arsitek', 'Arsitek', 'konstruksi', 420_000, [9, 17], KERJA, 1, 3, ['kantor'], 'helm_proyek tablet', ['kemeja', '#d9d4c8', '#3d4148']),

  /* ---- pemerintahan ---- */
  c('lurah', 'Lurah', 'pemerintahan', 290_000, [8, 16], KERJA, 0, 2, ['pemerintahan'], 'lencana tas_kerja', DINAS),
  c('camat', 'Camat', 'pemerintahan', 380_000, [8, 16], KERJA, 1, 3, ['pemerintahan'], 'lencana tas_kerja', DINAS),
  c('perencana_kota', 'Perencana kota', 'pemerintahan', 400_000, [8, 16], KERJA, 2, 3, ['pemerintahan', 'kantor'], 'tablet kalung_id', ['kemeja_batik', '#5f7f86', '#3a3f45']),
  c('kepala_dinas', 'Kepala dinas', 'pemerintahan', 560_000, [8, 16], KERJA, 2, 3, ['pemerintahan'], 'lencana tas_kerja kacamata', DINAS),
  c('anggota_dewan', 'Anggota dewan', 'pemerintahan', 640_000, [9, 16], KERJA, 2, 2, ['pemerintahan'], 'lencana tas_kerja', ['kemeja_batik', '#7a3f38', '#2f3036']),
  c('wali_kota', 'Wali kota', 'pemerintahan', 900_000, [7.5, 17], ENAM, 2, 3, ['pemerintahan', 'landmark'], 'selempang_pemimpin', ['kemeja', '#efeae0', '#2f3036'],
    { ranks: ['Pelaksana Tugas', 'Pemimpin Terpilih', 'Pemimpin Tepercaya', 'Pemimpin Teladan', 'Negarawan'] }),

  /* ---- kepolisian ---- */
  c('polisi_desa', 'Polisi pembina warga', 'kepolisian', 230_000, [7, 15], ENAM, 0, 2, ['layanan', 'pemerintahan'], 'topi_polisi lencana', POLISI),
  c('polisi_patroli', 'Polisi patroli', 'kepolisian', 250_000, [14, 22], AKHIR, 1, 2, ['layanan'], 'topi_polisi lencana', POLISI),
  c('polisi_lalu_lintas', 'Polisi lalu lintas', 'kepolisian', 245_000, [6, 14], ENAM, 1, 2, ['layanan', 'transportasi'], 'topi_polisi kacamata_hitam lencana', POLISI),
  c('detektif', 'Detektif', 'kepolisian', 390_000, [10, 19], ENAM, 2, 3, ['layanan'], 'lencana kacamata_hitam buku', ['kemeja', '#6b6256', '#33343a']),
  c('polisi_air', 'Polisi perairan', 'kepolisian', 275_000, [6, 14], ENAM, 2, 2, ['layanan', 'transportasi'], 'topi_polisi lencana', ['kemeja', '#5b7a94', '#2c3946']),
  c('penyidik_siber', 'Penyidik siber', 'kepolisian', 430_000, [9, 17], KERJA, 3, 3, ['layanan', 'kantor'], 'lencana laptop', ['kemeja', '#4d5663', '#2b2f36']),
  c('kapolsek', 'Kepala kepolisian sektor', 'kepolisian', 520_000, [8, 17], ENAM, 1, 3, ['layanan'], 'topi_polisi lencana tablet', POLISI),

  /* ---- militer ---- */
  c('prajurit_darat', 'Prajurit darat', 'militer', 235_000, [6, 15], ENAM, 0, 2, ['layanan', 'pemerintahan'], 'baret_tentara tas_ransel', TENTARA),
  c('penjaga_perbatasan', 'Prajurit penjaga batas wilayah', 'militer', 280_000, [6, 16], ENAM, 0, 2, ['layanan', 'pemerintahan'], 'baret_tentara tas_ransel kacamata_hitam', TENTARA),
  c('tentara_zeni', 'Prajurit zeni', 'militer', 300_000, [7, 16], ENAM, 1, 2, ['layanan', 'utilitas'], 'helm_proyek palu', TENTARA),
  c('tentara_medis', 'Prajurit kesehatan', 'militer', 330_000, [7, 15], ENAM, 1, 3, ['layanan'], 'baret_tentara tas_medis stetoskop', TENTARA),
  c('pelaut_militer', 'Prajurit laut', 'militer', 290_000, [6, 15], ENAM, 2, 2, ['layanan', 'transportasi'], 'baret_tentara', ['kemeja', '#dfe4e6', '#26364a']),
  c('penerbang_militer', 'Penerbang militer', 'militer', 520_000, [7, 15], KERJA, 3, 3, ['layanan', 'transportasi'], 'kacamata_hitam headset', ['kemeja', '#6d7a4d', '#4d5838']),
  c('perwira_staf', 'Perwira staf', 'militer', 560_000, [8, 16], KERJA, 2, 3, ['layanan', 'pemerintahan'], 'baret_tentara lencana tas_kerja', TENTARA),

  /* ---- karyawan ---- */
  c('kasir', 'Kasir', 'karyawan', 140_000, [10, 18], AKHIR, 0, 1, ['niaga'], 'kalung_id', ['kaos', '#3f8a7a', '#33383f']),
  c('satpam', 'Satpam', 'karyawan', 150_000, [14, 22], TIAP, 0, 1, ['niaga', 'kantor', 'layanan'], 'topi_bisbol lencana', ['kemeja', '#e2ddcf', '#2c3340']),
  c('staf_gudang', 'Staf gudang', 'karyawan', 150_000, [7, 15], ENAM, 1, 1, ['industri', 'niaga'], 'helm_proyek tablet', ['kaos', '#c9803e', '#3a3f46']),
  c('staf_administrasi', 'Staf administrasi', 'karyawan', 190_000, [8, 16], KERJA, 1, 2, ['kantor', 'layanan'], 'kalung_id tas_kerja', KANTOR),
  c('resepsionis', 'Resepsionis', 'karyawan', 175_000, [7, 15], ENAM, 1, 2, ['kantor', 'niaga'], 'kalung_id', ['blus', '#6f8fa8', '#2f343c']),
  c('layanan_pelanggan', 'Petugas layanan pelanggan', 'karyawan', 185_000, [12, 20], ENAM, 2, 2, ['kantor'], 'headset kalung_id', ['kemeja', '#8fa9b8', '#3a3f48']),
  c('staf_personalia', 'Staf personalia', 'karyawan', 260_000, [8, 16], KERJA, 2, 3, ['kantor'], 'kalung_id tablet', ['kemeja', '#b9a7c4', '#3b3a44']),
  c('manajer_kantor', 'Manajer kantor', 'karyawan', 520_000, [8, 17], KERJA, 2, 3, ['kantor'], 'dasi tas_kerja', ['kemeja', '#e6e9ec', '#23262c']),

  /* ---- pengusaha ---- */
  c('pemilik_warung', 'Pemilik warung', 'pengusaha', 170_000, [6, 15], TIAP, 0, 0, ['hunian', 'niaga'], '', ['kaos', '#a8573a', '#4a4035'], RUMAH),
  c('juragan_kos', 'Pemilik rumah kos', 'pengusaha', 260_000, [9, 14], KERJA, 1, 1, ['hunian'], 'tas_kerja', ['kemeja', '#9a7b4f', '#40392f'], RUMAH),
  c('pengusaha_katering', 'Pengusaha katering', 'pengusaha', 310_000, [5, 13], ENAM, 1, 1, ['niaga'], 'topi_koki', ['kemeja', '#efe9dc', '#4a4542']),
  c('eksportir', 'Eksportir rempah dan kerajinan', 'pengusaha', 540_000, [8, 16], ENAM, 2, 2, ['industri', 'kantor', 'transportasi'], 'tas_kerja', ['kemeja_batik', '#8a5a32', '#33302c']),
  c('pemilik_pabrik', 'Pemilik pabrik', 'pengusaha', 680_000, [8, 17], ENAM, 2, 2, ['industri'], 'helm_proyek tas_kerja', ['kemeja', '#a9b4bd', '#33383f']),
  c('pengusaha_properti', 'Pengembang properti', 'pengusaha', 760_000, [9, 17], ENAM, 2, 3, ['kantor', 'hunian'], 'helm_proyek dasi tablet', ['kemeja', '#dfe3e6', '#262a31']),
  c('pengusaha_rintisan', 'Pendiri usaha rintisan', 'pengusaha', 600_000, [9, 19], ENAM, 3, 3, ['kantor'], 'laptop kalung_id', ['kaos', '#2f3a4a', '#4a5568']),

  /* ---- pekerja lepas ---- */
  c('guru_privat', 'Guru privat', 'freelance', 175_000, [14, 19], ENAM, 0, 2, ['hunian', 'layanan'], 'buku tas_ransel', ['kemeja', '#7fa08a', '#4a4840']),
  c('fotografer_lepas', 'Fotografer lepas', 'freelance', 260_000, [10, 17], AKHIR, 1, 1, ['niaga', 'landmark', 'taman'], 'kamera_vlog tas_ransel', ['kaos', '#3d4247', '#57503f']),
  c('desainer_lepas', 'Desainer lepas', 'freelance', 280_000, [10, 17], KERJA, 1, 2, ['hunian'], 'tablet', ['kaos', '#c78a96', '#474a57'], RUMAH),
  c('penerjemah_lepas', 'Penerjemah lepas', 'freelance', 270_000, [9, 15], KERJA, 1, 3, ['hunian'], 'buku kacamata', ['blus', '#8b9bb5', '#474450'], RUMAH),
  c('editor_video', 'Editor video', 'freelance', 300_000, [11, 19], ENAM, 2, 2, ['hunian'], 'headset laptop', ['kaos', '#55467a', '#33343d'], RUMAH),
  c('konsultan_lepas', 'Konsultan lepas', 'freelance', 460_000, [9, 16], KERJA, 2, 3, ['kantor', 'hunian'], 'tas_kerja kacamata', ['kemeja', '#c5cbd0', '#3a3d44']),

  /* ---- influencer ---- */
  c('kreator_kuliner', 'Kreator kuliner', 'influencer', 240_000, [10, 18], AKHIR, 0, 0, ['niaga'], 'kamera_vlog', ['kaos', '#d4643b', '#3f4048']),
  c('kreator_wisata', 'Kreator perjalanan', 'influencer', 270_000, [8, 17], AKHIR, 1, 0, ['landmark', 'taman'], 'kamera_vlog tas_ransel topi_safari', ['kaos', '#3d93a8', '#8a7a5a']),
  c('kreator_gaya', 'Kreator gaya busana', 'influencer', 320_000, [11, 18], ENAM, 2, 0, ['niaga'], 'kacamata_hitam tas_belanja', ['blus', '#c2507a', '#2f2c33']),
  c('kreator_teknologi', 'Kreator ulasan teknologi', 'influencer', 340_000, [11, 18], KERJA, 2, 1, ['hunian', 'kantor'], 'headset tablet', ['kaos', '#3a4d6b', '#2c3038'], RUMAH),
  c('kreator_edukasi', 'Kreator edukasi', 'influencer', 280_000, [10, 16], KERJA, 1, 2, ['hunian', 'layanan'], 'mikrofon kacamata', ['kemeja', '#5f8f7a', '#3e4046'], RUMAH),
  c('penyiar_gim', 'Penyiar gim', 'influencer', 300_000, [15, 23], AKHIR, 2, 0, ['hunian'], 'headset', ['kaos', '#6a4aa0', '#25272e'], RUMAH),
  c('pembuat_siniar', 'Pembawa acara siniar', 'influencer', 290_000, [12, 19], KERJA, 2, 1, ['hunian', 'kantor'], 'headset mikrofon', ['kaos', '#b98a3a', '#3b3a40'], RUMAH),

  /* ---- kesehatan ---- */
  c('bidan', 'Bidan', 'kesehatan', 225_000, [7.5, 15], ENAM, 0, 3, ['layanan'], 'tas_medis masker_medis', ['blus', '#d9b6c0', '#ece7e4']),
  c('dokter', 'Dokter umum', 'kesehatan', 520_000, [8, 16], ENAM, 1, 3, ['layanan'], 'stetoskop tas_medis', ['kemeja', '#eef1f2', '#3b4048']),
  c('apoteker', 'Apoteker', 'kesehatan', 310_000, [9, 17], ENAM, 1, 3, ['layanan', 'niaga'], 'kalung_id masker_medis', ['kemeja', '#e8efe9', '#40464c']),
  c('dokter_gigi', 'Dokter gigi', 'kesehatan', 500_000, [10, 18], ENAM, 2, 3, ['layanan'], 'masker_medis', ['kemeja', '#cfe3e4', '#dbe5e6']),

  /* ---- pendidikan ---- */
  c('guru_paud', 'Guru PAUD', 'pendidikan', 150_000, [7, 12], KERJA, 0, 2, ['layanan'], 'buku', ['blus', '#e0a65a', '#5a6a86']),
  c('pustakawan', 'Pustakawan', 'pendidikan', 180_000, [9, 17], AKHIR, 1, 2, ['layanan'], 'buku kacamata kalung_id', ['kemeja', '#a89a7c', '#4b4640']),
  c('kepala_sekolah', 'Kepala sekolah', 'pendidikan', 340_000, [7, 15], ENAM, 1, 3, ['layanan'], 'lencana tas_kerja kacamata', ['kemeja_batik', '#6b5a3c', '#2f3036']),
  c('dosen', 'Dosen', 'pendidikan', 430_000, [9, 16], KERJA, 2, 3, ['layanan'], 'buku kacamata', ['kemeja', '#b8c4cc', '#3b3e46']),

  /* ---- teknologi ---- */
  c('teknisi_jaringan', 'Teknisi jaringan', 'teknologi', 240_000, [8, 16], ENAM, 1, 2, ['kantor', 'utilitas'], 'topi_bisbol tas_ransel laptop', ['kaos', '#35618a', '#30343b']),
  c('pengembang_gim', 'Pengembang gim', 'teknologi', 460_000, [10, 18], KERJA, 3, 3, ['kantor'], 'headset laptop', ['kaos', '#7a4a8c', '#2f313a']),
  c('ilmuwan_data', 'Ilmuwan data', 'teknologi', 580_000, [9, 17], KERJA, 3, 3, ['kantor'], 'kacamata laptop kalung_id', ['kemeja', '#7f95a8', '#2f343d']),

  /* ---- konstruksi ---- */
  c('tukang_bangunan', 'Tukang bangunan', 'konstruksi', 165_000, [7, 16], ENAM, 0, 0, ['industri', 'utilitas', 'hunian'], 'helm_proyek palu', ['kaos', '#c07a34', '#4d4b45']),
  c('mandor', 'Mandor', 'konstruksi', 240_000, [7, 16], ENAM, 1, 1, ['industri', 'utilitas', 'kantor'], 'helm_proyek tablet', ['kemeja', '#a5783f', '#474238']),
  c('insinyur_sipil', 'Insinyur sipil', 'konstruksi', 450_000, [8, 17], KERJA, 2, 3, ['kantor', 'utilitas'], 'helm_proyek kacamata tablet', ['kemeja', '#8fa3a8', '#3c4148']),

  /* ---- kuliner ---- */
  c('penjual_jajanan', 'Penjual jajanan keliling', 'kuliner', 130_000, [14, 21], AKHIR, 0, 0, ['niaga', 'taman'], 'topi_caping spatula', ['kaos', '#c94f3a', '#4a4540']),
  c('pembuat_roti', 'Pembuat roti', 'kuliner', 165_000, [4.5, 12], ENAM, 1, 1, ['niaga'], 'topi_koki', ['kemeja', '#f0e6d2', '#6a5a4a']),
  c('koki', 'Koki', 'kuliner', 290_000, [12, 21], AKHIR, 1, 2, ['niaga'], 'topi_koki spatula', ['kemeja', '#f1f0ec', '#33343a']),

  /* ---- transportasi ---- */
  c('kurir', 'Kurir paket', 'transportasi', 160_000, [8, 17], ENAM, 1, 0, ['transportasi', 'niaga', 'industri'], 'helm_ojek tas_ransel', ['kaos', '#d07a2e', '#33363d']),
  c('sopir_bus', 'Sopir bus kota', 'transportasi', 210_000, [5, 14], ENAM, 1, 1, ['transportasi'], 'topi_bisbol kalung_id', ['kemeja', '#4f7f9a', '#2f343c']),
  c('nakhoda', 'Nakhoda kapal', 'transportasi', 440_000, [6, 15], ENAM, 2, 2, ['transportasi'], 'kacamata_hitam lencana', ['kemeja', '#e9ecee', '#23344a']),
  c('masinis', 'Masinis', 'transportasi', 360_000, [5, 13], ENAM, 2, 2, ['transportasi'], 'lencana headset', ['kemeja', '#dfe3e6', '#2a3648']),
  c('pilot', 'Pilot', 'transportasi', 860_000, [6, 15], [0, 1, 3, 4, 6], 3, 3, ['transportasi'], 'dasi kacamata_hitam tas_kerja', ['kemeja', '#f0f2f3', '#1f2735']),

  /* ---- pertanian ---- */
  c('petani', 'Petani', 'pertanian', 140_000, [5.5, 13], ENAM, 0, 0, ['tani'], 'topi_caping', ['kaos', '#7d8a4a', '#5a4d3a']),
  c('nelayan', 'Nelayan', 'pertanian', 150_000, [4, 12], ENAM, 0, 0, ['tani', 'niaga'], 'topi_caping', ['kaos', '#4a7f8c', '#4a4a42']),
  c('peternak', 'Peternak', 'pertanian', 165_000, [5, 13], TIAP, 0, 0, ['tani'], 'topi_safari', ['kaos', '#9a7a4a', '#4b4438']),
  c('petani_hidroponik', 'Petani hidroponik', 'pertanian', 280_000, [7, 14], ENAM, 2, 2, ['tani'], 'topi_bisbol tablet', ['kaos', '#5f9a5a', '#4a4f46']),
  c('dokter_hewan', 'Dokter hewan', 'pertanian', 400_000, [8, 15], ENAM, 1, 3, ['tani', 'layanan'], 'stetoskop tas_medis', ['kemeja', '#c9d8c4', '#4a4f48']),

  /* ---- industri ---- */
  c('operator_mesin', 'Operator mesin', 'industri', 175_000, [7, 15], ENAM, 1, 1, ['industri'], 'helm_proyek kunci_inggris', ['kemeja', '#5a7488', '#363c44']),
  c('tukang_las', 'Tukang las', 'industri', 190_000, [8, 16], ENAM, 1, 1, ['industri', 'utilitas'], 'helm_proyek kacamata_hitam', ['kemeja', '#5c5f63', '#393b40']),
  c('pengawas_mutu', 'Pengawas mutu', 'industri', 290_000, [8, 16], KERJA, 2, 2, ['industri'], 'helm_proyek kacamata tablet', ['kemeja', '#d6dade', '#3b4048']),

  /* ---- keuangan ---- */
  c('petugas_koperasi', 'Petugas koperasi', 'keuangan', 185_000, [8, 15], ENAM, 0, 2, ['pemerintahan', 'niaga'], 'kalung_id buku', ['kemeja', '#7a9a6a', '#40443e']),
  c('akuntan', 'Akuntan', 'keuangan', 380_000, [8, 17], KERJA, 2, 3, ['kantor'], 'dasi kacamata tas_kerja', KANTOR),
  c('analis_keuangan', 'Analis keuangan', 'keuangan', 620_000, [8, 17], KERJA, 3, 3, ['kantor'], 'dasi laptop', ['kemeja', '#d5dbe2', '#22262e']),

  /* ---- hukum ---- */
  c('notaris', 'Notaris', 'hukum', 480_000, [9, 15], KERJA, 1, 3, ['kantor'], 'tas_kerja kacamata', ['kemeja', '#d9d2c4', '#33312f']),
  c('pengacara', 'Pengacara', 'hukum', 540_000, [9, 17], KERJA, 2, 3, ['kantor', 'pemerintahan'], 'dasi tas_kerja', ['kemeja', '#eceef0', '#1f2126']),
  c('jaksa', 'Jaksa', 'hukum', 500_000, [8, 16], KERJA, 2, 3, ['pemerintahan'], 'lencana tas_kerja', ['kemeja', '#6f6248', '#3a3428']),
  c('hakim', 'Hakim', 'hukum', 620_000, [8, 15], KERJA, 2, 3, ['pemerintahan'], 'lencana buku kacamata', ['kemeja', '#2f2c30', '#26252a']),

  /* ---- media ---- */
  c('penyiar_radio', 'Penyiar radio', 'media', 200_000, [6, 12], ENAM, 0, 1, ['kantor', 'layanan'], 'headset mikrofon', ['kaos', '#a34d6b', '#3d3f47']),
  c('wartawan', 'Wartawan', 'media', 230_000, [9, 18], ENAM, 1, 2, ['kantor', 'pemerintahan'], 'mikrofon kalung_id tas_ransel', ['kemeja', '#8a8f6a', '#45423a']),
  c('juru_kamera', 'Juru kamera', 'media', 250_000, [9, 18], ENAM, 2, 1, ['kantor'], 'kamera_vlog headset', ['kaos', '#3e4348', '#54503f']),
  c('penyiar_berita', 'Penyiar berita', 'media', 420_000, [13, 20], KERJA, 2, 3, ['kantor'], 'mikrofon dasi', ['kemeja', '#4a5f8c', '#25282f']),

  /* ---- seni ---- */
  c('perajin', 'Perajin kayu dan anyam', 'seni', 155_000, [8, 15], ENAM, 0, 0, ['niaga', 'industri'], 'palu', ['kaos', '#a87a4a', '#4f4638']),
  c('musisi', 'Musisi', 'seni', 230_000, [15, 22], AKHIR, 1, 0, ['niaga', 'taman', 'landmark'], 'mikrofon', ['kaos', '#4a3a55', '#2c2b31']),
  c('penari', 'Penari', 'seni', 210_000, [14, 20], AKHIR, 1, 1, ['landmark', 'taman', 'layanan'], '', ['blus', '#b83e4a', '#8a6a2c']),
  c('kurator', 'Kurator museum', 'seni', 330_000, [9, 16], AKHIR, 2, 3, ['landmark', 'layanan'], 'kalung_id kacamata buku', ['kemeja', '#5a5560', '#2f2e34']),

  /* ---- olahraga ---- */
  c('atlet', 'Atlet', 'olahraga', 320_000, [6, 13], ENAM, 1, 0, ['taman', 'layanan'], 'tas_ransel', ['kaos', '#d08a2e', '#2f4a6b']),
  c('pelatih', 'Pelatih', 'olahraga', 270_000, [14, 20], ENAM, 1, 1, ['taman', 'layanan'], 'topi_bisbol', ['kaos', '#2f6fa0', '#30343b']),
  c('instruktur_kebugaran', 'Instruktur kebugaran', 'olahraga', 220_000, [6, 13], ENAM, 2, 1, ['niaga', 'taman'], 'headset', ['kaos', '#c4562f', '#2c2f36']),
  c('wasit', 'Wasit', 'olahraga', 210_000, [13, 20], [0, 3, 4, 5, 6], 1, 1, ['taman', 'layanan'], '', ['kaos', '#d6c23a', '#25272c']),

  /* ---- pariwisata ---- */
  c('pemandu_wisata', 'Pemandu wisata', 'pariwisata', 190_000, [8, 16], AKHIR, 0, 1, ['landmark', 'taman'], 'topi_safari payung_lipat', ['kemeja', '#c9a45a', '#5a5240']),
  c('agen_perjalanan', 'Agen perjalanan', 'pariwisata', 220_000, [9, 17], ENAM, 1, 2, ['niaga', 'kantor', 'transportasi'], 'tablet kalung_id', ['kemeja', '#4f9ab0', '#383c44']),
  c('pengelola_penginapan', 'Pengelola penginapan', 'pariwisata', 330_000, [8, 17], ENAM, 1, 2, ['niaga'], 'lencana', ['kemeja_batik', '#7a5a3a', '#2f2d2b']),

  /* ---- energi ---- */
  c('teknisi_listrik', 'Teknisi listrik', 'energi', 200_000, [8, 16], ENAM, 0, 1, ['utilitas'], 'helm_proyek kunci_inggris', ['kemeja', '#d1a62b', '#34404f']),
  c('operator_pembangkit', 'Operator pembangkit', 'energi', 300_000, [7, 15], TIAP, 1, 2, ['utilitas'], 'helm_proyek tablet', ['kemeja', '#7f8c96', '#3a4049']),
  c('insinyur_surya', 'Insinyur tenaga surya', 'energi', 480_000, [8, 16], KERJA, 3, 3, ['utilitas'], 'helm_proyek kacamata_hitam laptop', ['kemeja', '#e0c878', '#3f4a58']),

  /* ---- lingkungan ---- */
  c('petugas_kebersihan', 'Petugas kebersihan kota', 'lingkungan', 145_000, [5, 13], ENAM, 0, 0, ['utilitas', 'taman'], 'topi_caping', ['kaos', '#d9772e', '#454a3e']),
  c('penata_taman', 'Penata taman', 'lingkungan', 155_000, [6, 14], ENAM, 0, 0, ['taman'], 'topi_caping', ['kaos', '#5f8c4a', '#5a5140']),
  c('penjaga_hutan', 'Penjaga hutan kota', 'lingkungan', 220_000, [6, 15], ENAM, 1, 1, ['taman'], 'topi_safari tas_ransel', ['kemeja', '#6a7040', '#4c4a34']),
  c('ahli_lingkungan', 'Ahli lingkungan', 'lingkungan', 370_000, [8, 16], KERJA, 2, 3, ['pemerintahan', 'utilitas', 'kantor'], 'topi_safari tablet', ['kemeja', '#8aa58a', '#4a4d42']),

  /* ---- sains ---- */
  c('laboran', 'Laboran', 'sains', 210_000, [8, 16], KERJA, 1, 2, ['layanan', 'industri'], 'masker_medis kalung_id', ['kemeja', '#edf0f1', '#4a4f57']),
  c('ahli_cuaca', 'Ahli cuaca', 'sains', 340_000, [6, 14], ENAM, 1, 3, ['layanan', 'pemerintahan'], 'payung_lipat kacamata', ['kemeja', '#7fa3bd', '#3a4048']),
  c('ahli_biologi', 'Ahli biologi', 'sains', 390_000, [8, 16], KERJA, 2, 3, ['layanan', 'taman'], 'topi_safari buku', ['kemeja', '#9aa86a', '#4f4a3a']),
  c('peneliti', 'Peneliti', 'sains', 510_000, [9, 17], KERJA, 3, 3, ['layanan', 'kantor'], 'kacamata tablet kalung_id', ['kemeja', '#eef0f1', '#343842']),

  /* ---- sosial dan kedaruratan ---- */
  c('penyuluh', 'Penyuluh masyarakat', 'sosial', 175_000, [8, 15], ENAM, 0, 2, ['pemerintahan', 'layanan'], 'kalung_id buku', ['kemeja_batik', '#7f8a5a', '#45413a']),
  c('pekerja_sosial', 'Pekerja sosial', 'sosial', 200_000, [8, 16], ENAM, 0, 2, ['layanan', 'pemerintahan', 'ibadah'], 'kalung_id tas_ransel', ['kaos', '#c4562f', '#43464d']),
  c('relawan_bencana', 'Penolong bencana', 'sosial', 230_000, [7, 16], ENAM, 1, 1, ['layanan'], 'helm_proyek tas_medis', ['kemeja', '#e07a2a', '#33404f']),
  c('petugas_damkar', 'Petugas pemadam kebakaran', 'sosial', 270_000, [7, 17], [0, 1, 3, 4, 6], 1, 2, ['layanan'], 'helm_damkar', ['kemeja', '#c8932e', '#3a3a36']),
  c('psikolog', 'Psikolog', 'sosial', 390_000, [9, 16], KERJA, 2, 3, ['layanan', 'kantor'], 'buku kacamata', ['blus', '#a8b8a8', '#4a4a50']),
];

const byId = new Map(CAREERS.map((x) => [x.id, x]));
/** Hanya pekerjaan bawaan; pekerjaan buatan pemain ada di CityState.custom. */
export const careerOf = (id: string | null | undefined): Career | undefined => (id ? byId.get(id) : undefined);

type Rest = Partial<Pick<CareerAction, 'target' | 'reputation' | 'followers' | 'effect'>>;
/** `rank` = indeks di Career.ranks (0 = jenjang terbawah). */
const a = (field: FieldId, id: string, label: string, description: string, hours: number, rank: number, pay: number, xp: number, rest: Rest = {}): CareerAction =>
  ({ id, field, label, description, hours, rank, pay, xp, ...rest });

export const ACTIONS: CareerAction[] = [
  a('pemerintahan', 'musyawarah_warga', 'Musyawarah warga', 'Duduk bersama warga, mendengar keluhan, dan mencari mufakat.', 12, 0, 60_000, 20, { target: ['pemerintahan', 'ibadah', 'taman'], reputation: 3, effect: { bahagia: 3 } }),
  a('pemerintahan', 'tinjau_layanan', 'Tinjau layanan mendadak', 'Datang tanpa pemberitahuan untuk memeriksa antrean dan mutu layanan.', 10, 0, 80_000, 22, { target: ['layanan', 'utilitas'], reputation: 2, effect: { sehat: 2, didik: 2 } }),
  a('pemerintahan', 'kerja_bakti', 'Pimpin kerja bakti', 'Turun ke selokan dan jalan bersama warga pada pagi hari.', 24, 0, 0, 26, { reputation: 4, effect: { bersih: 5, bahagia: 1 } }),
  a('pemerintahan', 'pangkas_izin', 'Pangkas perizinan', 'Menyederhanakan izin agar usaha kecil lebih cepat buka.', 48, 1, 150_000, 35, { reputation: 2, effect: { ekonomi: 5 } }),
  a('pemerintahan', 'bagi_sembako', 'Bagikan paket pangan', 'Menyalurkan beras, minyak, dan telur kepada keluarga yang membutuhkan.', 48, 2, 0, 38, { target: ['hunian'], reputation: 6, effect: { bahagia: 4, sehat: 1 } }),
  a('pemerintahan', 'pidato_kota', 'Pidato di alun-alun', 'Menyampaikan arah kota di hadapan warga, lengkap dengan janji yang bisa ditagih.', 72, 3, 400_000, 60, { target: ['pemerintahan', 'landmark'], reputation: 8, followers: 400, effect: { bahagia: 4, ekonomi: 3 } }),

  a('kepolisian', 'patroli', 'Patroli lingkungan', 'Berkeliling, menyapa warga, dan memeriksa sudut yang rawan.', 6, 0, 70_000, 15, { target: ['hunian', 'niaga', 'taman'], reputation: 1, effect: { aman: 3 } }),
  a('kepolisian', 'atur_lalu_lintas', 'Atur lalu lintas', 'Mengurai simpang yang macet dan menertibkan parkir liar.', 6, 0, 75_000, 16, { effect: { lancar: 4 } }),
  a('kepolisian', 'olah_tkp', 'Olah tempat kejadian', 'Mengumpulkan jejak dan keterangan saksi untuk membuka perkara.', 18, 1, 160_000, 32, { target: ['hunian', 'niaga', 'kantor', 'industri'], reputation: 2, effect: { aman: 3 } }),
  a('kepolisian', 'pengamanan_acara', 'Amankan keramaian', 'Mengawal konser, pertandingan, atau hari besar supaya tertib.', 24, 1, 220_000, 30, { target: ['landmark', 'taman', 'ibadah'], reputation: 2, effect: { aman: 3, wisata: 2 } }),
  a('kepolisian', 'operasi_tangkap', 'Operasi tangkap', 'Menggerebek persembunyian komplotan pencuri dengan rencana matang.', 36, 2, 380_000, 55, { target: ['hunian', 'niaga', 'industri'], reputation: 5, effect: { aman: 7, bahagia: -1 } }),
  a('kepolisian', 'bongkar_penipuan', 'Bongkar penipuan daring', 'Melacak rekening dan nomor pelaku, lalu mengembalikan uang korban.', 48, 3, 520_000, 65, { target: ['kantor'], reputation: 6, effect: { aman: 5, ekonomi: 3 } }),

  a('militer', 'latihan_gabungan', 'Latihan gabungan', 'Melatih kesiapan pasukan bersama polisi dan warga.', 24, 0, 110_000, 24, { effect: { aman: 3 } }),
  a('militer', 'jaga_objek_vital', 'Jaga objek vital', 'Menjaga pembangkit, bendungan, atau pelabuhan selama semalam.', 12, 0, 120_000, 20, { target: ['utilitas', 'transportasi', 'pemerintahan'], effect: { aman: 4 } }),
  a('militer', 'bantuan_bencana', 'Bantuan bencana', 'Mengerahkan perahu, tenda, dan dapur umum untuk warga terdampak.', 36, 1, 180_000, 45, { reputation: 7, effect: { sehat: 4, bahagia: 3, aman: 2 } }),
  a('militer', 'layanan_medis_lapangan', 'Pengobatan gratis lapangan', 'Membuka pos kesehatan untuk warga yang jauh dari klinik.', 36, 1, 150_000, 36, { target: ['hunian', 'tani'], reputation: 5, effect: { sehat: 5 } }),
  a('militer', 'bangun_jembatan', 'Bangun jembatan darurat', 'Pasukan zeni memasang jembatan rangka dalam satu hari.', 60, 2, 300_000, 55, { reputation: 4, effect: { lancar: 7 } }),
  a('militer', 'upacara_kota', 'Upacara dan parade', 'Menyiapkan barisan, musik, dan pengibaran bendera.', 72, 3, 350_000, 50, { target: ['landmark', 'pemerintahan', 'taman'], reputation: 5, effect: { bahagia: 4, wisata: 4 } }),

  a('karyawan', 'layani_pelanggan', 'Tangani pelanggan kecewa', 'Mengubah keluhan menjadi pelanggan setia dengan sabar.', 8, 0, 70_000, 16, { target: ['niaga', 'kantor'], reputation: 1, effect: { bahagia: 1 } }),
  a('karyawan', 'lembur', 'Lembur', 'Menyelesaikan tumpukan pekerjaan sampai malam.', 12, 0, 160_000, 14, { effect: { ekonomi: 1 } }),
  a('karyawan', 'presentasi', 'Presentasi di depan pimpinan', 'Menjual gagasan dalam lima belas menit yang menentukan.', 24, 0, 120_000, 32, { target: ['kantor', 'niaga', 'industri'], reputation: 2 }),
  a('karyawan', 'pelatihan_kerja', 'Ikut pelatihan kerja', 'Mengejar sertifikat baru untuk naik jenjang.', 36, 0, 0, 48, { target: ['layanan', 'kantor'], effect: { didik: 1 } }),
  a('karyawan', 'negosiasi_upah', 'Rundingkan upah', 'Mewakili rekan kerja membicarakan upah dan jam kerja yang adil.', 72, 2, 450_000, 40, { target: ['kantor', 'industri', 'niaga'], reputation: 5, effect: { bahagia: 3 } }),

  a('pengusaha', 'promosi_diskon', 'Gelar diskon besar', 'Menarik pembeli dengan potongan harga satu hari.', 18, 0, 180_000, 18, { target: ['niaga'], effect: { ekonomi: 2 } }),
  a('pengusaha', 'cari_pemasok', 'Rundingkan pemasok', 'Mendapat bahan lebih murah langsung dari petani atau pabrik.', 24, 0, 220_000, 24, { target: ['tani', 'industri'], effect: { ekonomi: 2 } }),
  a('pengusaha', 'tender_proyek', 'Ikut tender proyek', 'Menyusun penawaran jujur dan bersaing untuk proyek kota.', 48, 1, 650_000, 45, { target: ['pemerintahan'], reputation: 2, effect: { ekonomi: 3 } }),
  a('pengusaha', 'bursa_kerja', 'Adakan bursa kerja', 'Mempertemukan pencari kerja dengan perusahaan yang membutuhkan.', 60, 1, 100_000, 36, { reputation: 6, effect: { ekonomi: 3, bahagia: 3 } }),
  a('pengusaha', 'buka_cabang', 'Buka cabang', 'Meresmikan cabang baru lengkap dengan pegawai dari lingkungan sekitar.', 72, 2, 900_000, 60, { target: ['niaga', 'kantor'], reputation: 4, effect: { ekonomi: 6 } }),
  a('pengusaha', 'gandeng_investor', 'Gandeng investor', 'Meyakinkan penanam modal dari luar kota untuk ikut masuk.', 96, 3, 1_600_000, 75, { target: ['kantor'], followers: 100, effect: { ekonomi: 7 } }),

  a('freelance', 'kerja_di_kedai', 'Bekerja di kedai', 'Pindah suasana, dapat ide segar dan kenalan baru.', 8, 0, 60_000, 14, { target: ['niaga'], reputation: 1, effect: { ekonomi: 1 } }),
  a('freelance', 'ambil_proyek', 'Ambil proyek kilat', 'Menerima pekerjaan dengan tenggat besok pagi.', 10, 0, 200_000, 18),
  a('freelance', 'perbarui_portofolio', 'Perbarui portofolio', 'Merapikan karya terbaik supaya klien datang sendiri.', 36, 0, 0, 40, { followers: 60, reputation: 2 }),
  a('freelance', 'lokakarya', 'Buka lokakarya', 'Mengajarkan keahlian kepada anak muda di akhir pekan.', 48, 1, 280_000, 38, { target: ['layanan', 'taman', 'niaga'], reputation: 4, effect: { didik: 3 } }),
  a('freelance', 'kontrak_tahunan', 'Kontrak dengan klien besar', 'Mengikat kerja sama jangka panjang dengan perusahaan ternama.', 72, 2, 950_000, 55, { target: ['kantor', 'pemerintahan'], reputation: 3 }),

  a('influencer', 'siaran_langsung', 'Siaran langsung', 'Menyapa pengikut secara langsung dan menjawab pertanyaan mereka.', 8, 0, 90_000, 14, { followers: 120, effect: { bahagia: 1 } }),
  a('influencer', 'ulas_usaha_lokal', 'Ulas usaha lokal', 'Mengenalkan warung dan toko kecil kepada pengikut dengan jujur.', 12, 0, 110_000, 18, { target: ['niaga'], followers: 180, reputation: 2, effect: { ekonomi: 2 } }),
  a('influencer', 'konten_viral', 'Kejar konten viral', 'Merekam ide segar di tempat yang sedang ramai dibicarakan.', 24, 0, 160_000, 28, { target: ['landmark', 'taman', 'niaga'], followers: 600, effect: { wisata: 3 } }),
  a('influencer', 'galang_dana', 'Galang dana', 'Mengajak pengikut membantu warga yang sedang kesulitan.', 60, 1, 0, 40, { followers: 300, reputation: 8, effect: { bahagia: 3, sehat: 2 } }),
  a('influencer', 'kerja_sama_merek', 'Kerja sama merek', 'Membuat iklan yang tetap terasa seperti diri sendiri.', 48, 2, 850_000, 42, { target: ['kantor', 'niaga', 'industri'], followers: 100, reputation: -1, effect: { ekonomi: 2 } }),
  a('influencer', 'jumpa_penggemar', 'Jumpa penggemar', 'Memenuhi ruang publik dengan pengikut dari berbagai kota.', 72, 3, 1_100_000, 58, { target: ['landmark', 'taman', 'niaga'], followers: 1500, reputation: 3, effect: { wisata: 6, lancar: -2 } }),

  a('kesehatan', 'jaga_malam', 'Jaga malam', 'Menangani pasien yang datang di luar jam biasa.', 12, 0, 190_000, 20, { target: ['layanan'], effect: { sehat: 2 } }),
  a('kesehatan', 'posyandu', 'Buka posyandu', 'Menimbang balita, memberi imunisasi, dan membagikan bubur kacang hijau.', 24, 0, 90_000, 26, { target: ['hunian', 'layanan'], reputation: 4, effect: { sehat: 5 } }),
  a('kesehatan', 'donor_darah', 'Gelar donor darah', 'Mengumpulkan kantong darah untuk persediaan rumah sakit.', 60, 2, 80_000, 42, { target: ['kantor', 'layanan', 'niaga'], reputation: 5, effect: { sehat: 6 } }),

  a('pendidikan', 'kelas_tambahan', 'Kelas tambahan', 'Mendampingi murid yang tertinggal setelah jam sekolah.', 12, 0, 80_000, 18, { target: ['layanan'], reputation: 2, effect: { didik: 3 } }),
  a('pendidikan', 'perpustakaan_keliling', 'Perpustakaan keliling', 'Membawa buku ke gang dan kampung yang jauh dari sekolah.', 36, 0, 60_000, 30, { target: ['hunian', 'taman', 'tani'], reputation: 4, effect: { didik: 5 } }),
  a('pendidikan', 'olimpiade_pelajar', 'Bimbing olimpiade pelajar', 'Menyiapkan murid terbaik untuk lomba tingkat nasional.', 72, 2, 320_000, 50, { target: ['layanan'], reputation: 5, effect: { didik: 7 } }),

  a('teknologi', 'perbaiki_sistem', 'Perbaiki sistem layanan', 'Menambal aplikasi antrean yang sering mogok.', 12, 0, 210_000, 22, { target: ['pemerintahan', 'layanan', 'kantor'], effect: { lancar: 2 } }),
  a('teknologi', 'internet_gratis', 'Pasang internet umum', 'Memasang titik internet gratis di ruang publik.', 48, 1, 180_000, 36, { target: ['taman', 'layanan', 'transportasi'], reputation: 3, effect: { didik: 3, bahagia: 2 } }),
  a('teknologi', 'rilis_aplikasi', 'Rilis aplikasi kota', 'Meluncurkan aplikasi untuk melaporkan jalan rusak dan sampah.', 72, 2, 700_000, 58, { reputation: 4, followers: 200, effect: { lancar: 4, bersih: 3 } }),

  a('konstruksi', 'periksa_bangunan', 'Periksa kelayakan bangunan', 'Mencari retak dan kebocoran sebelum menjadi masalah.', 12, 0, 140_000, 20, { target: ['hunian', 'niaga', 'kantor', 'layanan'], effect: { aman: 2 } }),
  a('konstruksi', 'bedah_rumah', 'Bedah rumah', 'Memperbaiki rumah warga yang hampir roboh bersama tetangga.', 48, 1, 120_000, 40, { target: ['hunian'], reputation: 6, effect: { bahagia: 4 } }),
  a('konstruksi', 'kebut_proyek', 'Kebut proyek', 'Menambah giliran kerja dengan aturan keselamatan tetap terjaga.', 48, 2, 480_000, 45, { effect: { ekonomi: 4, lancar: -1 } }),

  a('kuliner', 'menu_baru', 'Perkenalkan menu baru', 'Memadukan resep keluarga dengan selera masa kini.', 18, 0, 130_000, 20, { target: ['niaga'], followers: 40, effect: { bahagia: 2 } }),
  a('kuliner', 'dapur_umum', 'Dapur umum', 'Memasak ratusan porsi gratis untuk siapa pun yang lapar.', 48, 0, 0, 34, { reputation: 6, effect: { sehat: 2, bahagia: 3 } }),
  a('kuliner', 'festival_jajanan', 'Festival jajanan', 'Mengumpulkan penjual makanan terbaik dalam satu lapangan.', 60, 1, 420_000, 44, { target: ['taman', 'landmark'], reputation: 3, effect: { wisata: 5, ekonomi: 2, bersih: -1 } }),

  a('transportasi', 'jam_sibuk', 'Kejar jam sibuk', 'Mengambil penumpang dan paket pada jam paling ramai.', 8, 0, 150_000, 15, { effect: { lancar: 1 } }),
  a('transportasi', 'angkutan_gratis', 'Angkutan gratis sehari', 'Mengantar pelajar dan lansia tanpa ongkos.', 48, 1, 0, 34, { target: ['transportasi', 'layanan'], reputation: 5, effect: { lancar: 4, bahagia: 2 } }),
  a('transportasi', 'rute_baru', 'Uji rute baru', 'Mencari jalur tercepat untuk menghubungkan kawasan yang terpencil.', 60, 2, 380_000, 46, { target: ['transportasi'], effect: { lancar: 6 } }),

  a('pertanian', 'pasar_tani', 'Pasar tani', 'Menjual langsung ke warga tanpa perantara.', 24, 0, 180_000, 22, { target: ['niaga', 'taman'], reputation: 2, effect: { sehat: 2, ekonomi: 1 } }),
  a('pertanian', 'panen_raya', 'Panen raya', 'Memanen bersama dan menjual hasilnya selagi segar.', 48, 0, 320_000, 30, { target: ['tani'], effect: { ekonomi: 3, bahagia: 1 } }),
  a('pertanian', 'sekolah_lapang', 'Sekolah lapang', 'Berbagi cara menanam yang hemat air dan bebas racun.', 60, 2, 140_000, 42, { target: ['tani'], reputation: 4, effect: { didik: 2, bersih: 3 } }),

  a('industri', 'rawat_mesin', 'Rawat mesin', 'Mengganti suku cadang sebelum mesin mogok.', 12, 0, 140_000, 18, { target: ['industri', 'utilitas'], effect: { ekonomi: 2 } }),
  a('industri', 'produksi_bersih', 'Terapkan produksi bersih', 'Memasang penyaring asap dan mengolah limbah.', 72, 1, 260_000, 46, { target: ['industri'], reputation: 5, effect: { bersih: 6 } }),

  a('keuangan', 'literasi_keuangan', 'Kelas mengatur uang', 'Mengajari warga menabung dan menghindari pinjaman liar.', 36, 0, 110_000, 28, { target: ['layanan', 'pemerintahan', 'niaga'], reputation: 4, effect: { didik: 2, ekonomi: 2 } }),
  a('keuangan', 'kredit_usaha', 'Salurkan kredit usaha', 'Memberi modal ringan bagi usaha kecil yang layak.', 60, 1, 420_000, 42, { target: ['niaga', 'tani', 'industri'], reputation: 3, effect: { ekonomi: 6 } }),

  a('hukum', 'bantuan_hukum', 'Bantuan hukum gratis', 'Membuka meja konsultasi bagi warga yang tidak mampu.', 36, 0, 0, 34, { target: ['pemerintahan', 'layanan', 'hunian'], reputation: 6, effect: { aman: 2, bahagia: 2 } }),
  a('hukum', 'sidang_perkara', 'Tangani perkara besar', 'Menyusun berkas dan berdebat berdasarkan bukti.', 60, 1, 620_000, 48, { target: ['pemerintahan'], reputation: 2, effect: { aman: 5 } }),

  a('media', 'liputan_lapangan', 'Liputan lapangan', 'Mengejar narasumber dan memeriksa fakta sebelum tayang.', 10, 0, 120_000, 18, { followers: 80, effect: { didik: 1 } }),
  a('media', 'promosi_kota', 'Liputan wajah kota', 'Menampilkan sudut terbaik kota kepada pemirsa luar daerah.', 36, 1, 240_000, 30, { target: ['landmark', 'taman'], followers: 200, effect: { wisata: 5 } }),
  a('media', 'laporan_investigasi', 'Laporan investigasi', 'Mengungkap masalah yang selama ini didiamkan.', 72, 2, 480_000, 60, { target: ['pemerintahan', 'industri', 'kantor'], followers: 500, reputation: 6, effect: { aman: 3, bersih: 3 } }),

  a('seni', 'pentas_terbuka', 'Pentas terbuka', 'Tampil di ruang publik tanpa tiket.', 24, 0, 130_000, 24, { target: ['taman', 'landmark'], followers: 90, reputation: 2, effect: { bahagia: 3, wisata: 2 } }),
  a('seni', 'sanggar_anak', 'Buka sanggar anak', 'Mengajarkan tari, musik, dan kerajinan kepada anak kampung.', 36, 0, 70_000, 28, { target: ['hunian', 'layanan'], reputation: 4, effect: { didik: 2, bahagia: 2 } }),
  a('seni', 'pameran_karya', 'Pameran karya', 'Memajang karya terbaik dan bercerita tentang prosesnya.', 60, 1, 460_000, 42, { target: ['landmark', 'niaga', 'layanan'], followers: 160, effect: { wisata: 4, didik: 1 } }),

  a('olahraga', 'senam_pagi', 'Senam pagi bersama', 'Memimpin gerak badan di taman sebelum matahari tinggi.', 24, 0, 60_000, 18, { target: ['taman'], reputation: 2, effect: { sehat: 4 } }),
  a('olahraga', 'pertandingan', 'Pertandingan persahabatan', 'Mengundang tim kota tetangga dan memenuhi tribun.', 48, 1, 420_000, 42, { target: ['taman', 'landmark'], followers: 250, effect: { bahagia: 4, wisata: 2 } }),

  a('pariwisata', 'tur_jalan_kaki', 'Tur jalan kaki', 'Menuntun tamu menyusuri gang, pasar, dan bangunan lama.', 12, 0, 160_000, 18, { target: ['landmark', 'taman', 'niaga'], effect: { wisata: 3 } }),
  a('pariwisata', 'festival_budaya', 'Festival budaya', 'Menyatukan kuliner, tari, dan kain dari seluruh Nusantara.', 72, 2, 520_000, 55, { target: ['landmark', 'taman'], followers: 220, reputation: 4, effect: { wisata: 8, bahagia: 2 } }),

  a('energi', 'periksa_gardu', 'Periksa gardu', 'Mencegah padam sebelum beban puncak malam hari.', 12, 0, 140_000, 18, { target: ['utilitas'], effect: { aman: 1, ekonomi: 2 } }),
  a('energi', 'hemat_energi', 'Kampanye hemat energi', 'Mengajak warga mengganti lampu dan memasang panel surya.', 60, 1, 180_000, 40, { target: ['hunian', 'kantor', 'niaga'], reputation: 3, effect: { bersih: 5 } }),

  a('lingkungan', 'tanam_pohon', 'Tanam pohon', 'Menanam peneduh di jalan yang gersang.', 24, 0, 70_000, 22, { reputation: 3, effect: { bersih: 4, bahagia: 1 } }),
  a('lingkungan', 'bersih_sungai', 'Bersihkan sungai', 'Mengangkat sampah dari sungai bersama komunitas.', 36, 0, 50_000, 30, { reputation: 4, effect: { bersih: 5, sehat: 1 } }),
  a('lingkungan', 'bank_sampah', 'Buka bank sampah', 'Menukar sampah terpilah dengan tabungan.', 48, 1, 160_000, 36, { target: ['hunian', 'niaga'], reputation: 4, effect: { bersih: 6, ekonomi: 1 } }),

  a('sains', 'uji_lapangan', 'Penelitian lapangan', 'Mengambil contoh air, tanah, dan udara dari penjuru kota.', 24, 0, 150_000, 26, { target: ['taman', 'tani', 'industri'], effect: { bersih: 2, didik: 1 } }),
  a('sains', 'temuan_baru', 'Umumkan temuan', 'Mempublikasikan hasil riset yang bermanfaat bagi warga.', 96, 2, 720_000, 70, { target: ['layanan', 'kantor'], reputation: 6, followers: 150, effect: { didik: 5, sehat: 3 } }),

  a('sosial', 'kunjungan_keluarga', 'Kunjungi keluarga rentan', 'Mendengar, mencatat kebutuhan, dan menghubungkan dengan bantuan.', 12, 0, 70_000, 20, { target: ['hunian'], reputation: 3, effect: { bahagia: 3 } }),
  a('sosial', 'tangani_darurat', 'Tanggap darurat', 'Berangkat dalam hitungan menit saat ada panggilan.', 18, 0, 200_000, 30, { reputation: 4, effect: { aman: 3, sehat: 2 } }),
  a('sosial', 'latihan_evakuasi', 'Latihan evakuasi', 'Melatih warga menghadapi gempa, banjir, dan kebakaran.', 36, 1, 130_000, 34, { target: ['layanan', 'kantor', 'niaga', 'hunian'], reputation: 3, effect: { aman: 5 } }),
];
