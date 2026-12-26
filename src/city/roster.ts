/**
 * 120 tokoh warga dari berbagai daerah. Semuanya fiktif. Murni data: hanya mengimpor tipe.
 * Gaya rambut, atasan, dan bawahan harus ada di rig.styles badan itu (assets/metadata/character/<badan>.json).
 * Id dibuat dari nama ('Bayu Sasmita' -> 'tokoh_bayu_sasmita') dan tersimpan di berkas pemain, jadi mengganti nama berarti mengganti tokoh.
 */
import type { Figure } from './types';

/** Rentang umur tiap badan. */
export const BODY_AGES: Record<string, [number, number]> = {
  warga_anak_pria: [6, 12], warga_anak_wanita: [6, 12], warga_remaja_pria: [13, 19], warga_remaja_wanita: [13, 19],
  warga_dewasa_pria: [20, 44], warga_dewasa_wanita: [20, 44], warga_paruhbaya_pria: [45, 59], warga_paruhbaya_wanita: [45, 59],
  warga_lansia_pria: [60, 85], warga_lansia_wanita: [60, 85],
};

type Rupa = [skin: string, hair: string, hairColor: string, top: string, bottom: string, topColor: string, bottomColor: string];
const of = (body: string) => (name: string, age: number, career: string | null, traits: string, [skin, hair, hairColor, top, bottom, topColor, bottomColor]: Rupa, wear: string, bio: string): Figure => ({
  id: `tokoh_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`, name, asset: `warga_${body}`, age, female: body.endsWith('wanita'), career,
  traits: traits.split(', '), look: { skin, hair, hairColor, top, bottom, topColor, bottomColor }, wearables: wear ? wear.split(' ') : [], bio,
});

/* warna kulit dari terang ke gelap, dan warna rambut */
const K1 = '#d2a27c', K2 = '#c4926e', K3 = '#b98a64', K4 = '#ad7850', K5 = '#9c6b4a', K6 = '#8a5a3b', K7 = '#6f452c', K8 = '#5a3825';
const HITAM = '#15110f', ARANG = '#1d1715', TUA = '#241c18', COKLAT = '#2e2019', UBAN1 = '#4a4441', UBAN2 = '#6b6662', UBAN3 = '#9a958d', UBAN4 = '#cfcac2';

const pria = of('dewasa_pria'), wanita = of('dewasa_wanita'), bapak = of('paruhbaya_pria'), ibu = of('paruhbaya_wanita');
const kakek = of('lansia_pria'), nenek = of('lansia_wanita'), pemuda = of('remaja_pria'), pemudi = of('remaja_wanita'), bocah = of('anak_pria'), gadis = of('anak_wanita');

export const ROSTER: Figure[] = [
  /* ---- dewasa, pria ---- */
  pria('Bayu Sasmita', 31, 'lurah', 'Ramah, Rajin', [K4, 'belah_samping', ARANG, 'kemeja_batik', 'celana_panjang', '#8a5a32', '#33302c'], 'kacamata', 'Lurah muda dari Yogyakarta yang hafal nama hampir semua warganya.'),
  pria('Togar Purbadiraja', 36, 'detektif', 'Pendiam, Rajin', [K5, 'pendek', HITAM, 'kaos', 'celana_panjang', '#4a4f55', '#2b2c30'], 'kacamata_hitam', 'Detektif asal Pematangsiantar yang lebih banyak mendengar daripada bicara.'),
  pria('Rangga Wirasentana', 29, 'polisi_lalu_lintas', 'Aktif, Humoris', [K3, 'pendek', ARANG, 'kaos', 'celana_panjang', '#c7a85a', '#4b4236'], '', 'Polisi lalu lintas dari Garut yang mengatur simpang sambil melempar pantun.'),
  pria('Markus Wonggai', 33, 'insinyur_sipil', 'Rajin, Rapi', [K8, 'pendek', HITAM, 'kaos', 'celana_panjang', '#d9dcd6', '#3b4a63'], 'kacamata', 'Insinyur jembatan dari Jayapura yang bercita-cita menghubungkan semua kampung.'),
  pria('Fajri Tanjuang', 27, 'barista', 'Ramah, Santai', [K3, 'belah_samping', TUA, 'kaos', 'celana_panjang', '#3b332d', '#6a5a44'], '', 'Barista dari Bukittinggi yang bisa menebak pesanan dari cara orang membuka pintu.'),
  pria('Andi Risal Tenriawaru', 34, 'arsitek', 'Rapi, Pendiam', [K4, 'belah_samping', HITAM, 'kemeja_batik', 'celana_panjang', '#355c6b', '#2c2f36'], 'tablet', 'Arsitek dari Bone yang membawa gagasan rumah panggung ke gedung bertingkat.'),
  pria('Elang Nyaring Tingang', 35, 'pilot', 'Pendiam, Rapi', [K3, 'pendek', HITAM, 'kaos', 'celana_panjang', '#f0f0ea', '#1f2735'], 'kacamata_hitam', 'Pilot dari Palangka Raya yang dulu belajar terbang mengantar obat ke pedalaman.'),
  pria('I Wayan Arsa Wiguna', 32, 'programmer', 'Kutu buku, Santai', [K4, 'pendek', ARANG, 'kaos', 'celana_pendek', '#5b6fa0', '#8a7f6a'], 'kacamata laptop', 'Programmer dari Gianyar yang memecahkan masalah sulit sambil menyapu halaman.'),
  pria('Kevin Tanudirja', 28, 'petani_hidroponik', 'Pencinta alam, Rajin', [K1, 'belah_samping', HITAM, 'kaos', 'celana_panjang', '#5f9a5a', '#57503f'], 'topi_bisbol', 'Keluar dari kantor di Semarang demi menanam selada di atap gedung.'),
  pria('Yopi Latuharu', 30, 'pelatih', 'Aktif, Ramah', [K7, 'pendek', HITAM, 'kaos', 'celana_pendek', '#c4562f', '#25272c'], '', 'Pelatih sepak bola anak dari Ambon dengan peluit yang tidak pernah jauh.'),
  pria('Rojali Mursidin', 34, 'editor_video', 'Humoris, Doyan makan', [K4, 'pendek', TUA, 'kaos', 'sarung', '#55467a', '#7a3f38'], '', 'Editor video Betawi yang bekerja paling lancar dengan segelas bir pletok.'),
  pria('Teuku Farhan Meurandeh', 37, 'dokter', 'Rajin, Ramah', [K3, 'belah_samping', HITAM, 'kaos', 'celana_panjang', '#dfe8ea', '#3b4048'], 'kacamata', 'Dokter umum dari Pidie yang tetap berkunjung ke rumah pasien lanjut usia.'),
  pria('Stenly Rumagit', 30, 'koki', 'Hobi masak, Humoris', [K2, 'belah_samping', COKLAT, 'kaos', 'celana_panjang', '#b8472f', '#33343a'], '', 'Koki dari Tomohon yang percaya setiap masalah bisa selesai di meja makan.'),
  pria('Lalu Hamzan Prakasa', 29, 'pemandu_wisata', 'Ramah, Pencinta alam', [K5, 'pendek', ARANG, 'kemeja_batik', 'sarung', '#c9a45a', '#5a3f2c'], 'blangkon', 'Pemandu wisata dari Lombok Tengah yang bercerita seperti mendongeng.'),
  pria('Aryo Banyu Segara', 26, 'penyiar_gim', 'Humoris, Santai', [K3, 'belah_samping', HITAM, 'kaos', 'celana_pendek', '#6a4aa0', '#2f313a'], '', 'Penyiar gim dari Solo yang tertawanya lebih terkenal daripada kemenangannya.'),
  pria('Paulus Nggadas', 38, 'guru', 'Bijak, Kutu buku', [K7, 'pendek', TUA, 'kemeja_batik', 'celana_panjang', '#7d4a3a', '#2f3036'], 'buku', 'Guru dari Rote yang membawa musik sasando ke dalam pelajaran berhitung.'),
  pria('Parlin Sitorukmana', 28, 'perawat', 'Penyabar, Rapi', [K4, 'pendek', HITAM, 'kaos', 'celana_panjang', '#8fc1c4', '#e0e4e4'], '', 'Perawat dari Balige yang suaranya bisa menenangkan ruang tunggu paling gaduh.'),
  pria('Hendra Wijaseno', 42, 'kepala_dinas', 'Rapi, Rajin', [K3, 'belah_samping', ARANG, 'kemeja_batik', 'celana_panjang', '#6b3a4a', '#26262b'], 'kacamata lencana', 'Kepala dinas dari Magelang yang datang ke kantor naik angkutan umum.'),
  pria('Sakti Wiradipa', 25, 'prajurit_darat', 'Aktif, Rajin', [K5, 'pendek', HITAM, 'kaos', 'celana_panjang', '#55643c', '#454f33'], '', 'Prajurit dari Cilacap yang selalu pertama mengangkat karung pasir saat banjir.'),
  pria('Asep Kurniadireja', 39, 'peneliti', 'Kutu buku, Pendiam', [K3, 'pendek', TUA, 'kaos', 'celana_panjang', '#a8b0a0', '#474238'], 'kacamata buku', 'Peneliti padi dari Subang yang lebih betah di sawah percobaan daripada di mimbar.'),
  pria('Guntur Pandikerta', 33, 'pengemudi_ojek', 'Humoris, Aktif', [K5, 'pendek', ARANG, 'kaos', 'celana_panjang', '#2f8f5b', '#2f3238'], '', 'Pengemudi ojek dari Tegal yang tahu jalan tikus ke mana saja.'),
  pria('Zulfan Harantua', 40, 'masinis', 'Pendiam, Rajin', [K4, 'peci', ARANG, 'kemeja_batik', 'celana_panjang', '#3f5f4a', '#33353b'], '', 'Masinis dari Padang Sidempuan yang bangga keretanya tidak pernah terlambat.'),
  pria('Melkias Imbirwor', 27, 'kreator_wisata', 'Pencinta alam, Ramah', [K8, 'pendek', HITAM, 'kaos', 'celana_pendek', '#3d93a8', '#a08c62'], 'kamera_vlog', 'Kreator perjalanan dari Raja Ampat yang memperlihatkan laut tanpa merusaknya.'),
  pria('Bramanta Dilagastra', 44, 'manajer_kantor', 'Rapi, Penyabar', [K2, 'pendek', UBAN1, 'kemeja_batik', 'celana_panjang', '#2f4a6b', '#23262c'], '', 'Manajer dari Surabaya yang menolak rapat lebih dari setengah jam.'),
  pria('Iqbal Maulidin', 24, 'kurir', 'Aktif, Doyan makan', [K5, 'belah_samping', HITAM, 'kaos', 'celana_panjang', '#d07a2e', '#33363d'], 'topi_bisbol', 'Kurir dari Banjarmasin yang hafal semua anjing penjaga dan nama mereka.'),
  pria('Adrian Limanjaya', 35, 'petugas_damkar', 'Aktif, Penyabar', [K1, 'pendek', HITAM, 'kaos', 'celana_panjang', '#a83a2e', '#3a3a36'], '', 'Petugas pemadam dari Singkawang yang juga ahli menurunkan kucing dari pohon.'),

  /* ---- dewasa, wanita ---- */
  wanita('Rara Ayuningtyas', 29, 'penyiar_berita', 'Rapi, Kutu buku', [K2, 'sebahu', HITAM, 'blus', 'rok', '#4a5f8c', '#25282f'], '', 'Penyiar berita dari Semarang yang membaca naskah tiga kali sebelum mengudara.'),
  wanita('Rotua Sihombara', 33, 'polisi_patroli', 'Aktif, Rajin', [K4, 'sanggul', HITAM, 'kaos', 'celana_panjang', '#6b5d43', '#3a342a'], '', 'Polisi patroli dari Tarutung yang disegani karena adil, bukan karena galak.'),
  wanita('Neneng Rostikawati', 30, 'kreator_kuliner', 'Hobi masak, Doyan makan', [K2, 'hijab', TUA, 'tunik', 'celana_panjang', '#d4643b', '#4b4350'], 'kamera_vlog', 'Kreator kuliner dari Cianjur yang selalu menghabiskan piringnya di depan kamera.'),
  wanita('Upik Rahmadani', 34, 'insinyur_surya', 'Rajin, Kutu buku', [K3, 'hijab', TUA, 'blus', 'celana_panjang', '#e0b84a', '#3f4a58'], 'kacamata', 'Insinyur dari Payakumbuh yang memasang panel surya di atap surau kampungnya.'),
  wanita('Andi Tenri Wulandari', 31, 'eksportir', 'Ramah, Rajin', [K3, 'hijab', HITAM, 'tunik', 'rok', '#7a3f5a', '#3b3038'], 'tas_kerja', 'Pengusaha dari Makassar yang membawa kakao Sulawesi ke lima negara.'),
  wanita('Dara Lestiana Bungai', 28, 'ilmuwan_data', 'Pendiam, Kutu buku', [K2, 'sebahu', HITAM, 'kaos', 'celana_panjang', '#5f7f86', '#2f343d'], 'kacamata laptop', 'Ilmuwan data dari Sampit yang memetakan kualitas udara sebagai hobi.'),
  wanita('Ni Kadek Sriasih', 27, 'penari', 'Aktif, Rapi', [K4, 'sanggul', HITAM, 'blus', 'sarung', '#b83e4a', '#8a6a2c'], '', 'Penari dari Tabanan yang juga mengajar gerak dasar kepada anak tetangga.'),
  wanita('Meilani Tjandrakirana', 32, 'dokter_hewan', 'Penyabar, Pencinta alam', [K1, 'sebahu', ARANG, 'kaos', 'celana_panjang', '#8fb08a', '#4a4f48'], '', 'Dokter hewan dari Bangka yang rumahnya penuh kucing titipan.'),
  wanita('Yosina Meraukaya', 36, 'anggota_dewan', 'Bijak, Ramah', [K8, 'sanggul', HITAM, 'tunik', 'rok', '#b0762a', '#2f2c33'], 'lencana', 'Anggota dewan dari Merauke yang dikenal karena pertanyaannya selalu tajam.'),
  wanita('Costansa Pattinusa', 30, 'psikolog', 'Penyabar, Ramah', [K6, 'sebahu', HITAM, 'blus', 'celana_panjang', '#a8b8a8', '#4a4a50'], '', 'Psikolog dari Saparua yang membuka sesi gratis setiap Sabtu sore.'),
  wanita('Siti Rodiah Naimin', 35, 'kurator', 'Kutu buku, Humoris', [K3, 'hijab', ARANG, 'blus', 'rok', '#5a5560', '#6a2f38'], 'kacamata', 'Kurator Betawi yang bisa bercerita satu jam tentang sebuah kancing kuno.'),
  wanita('Cut Nadira Safiatun', 26, 'apoteker', 'Rapi, Pendiam', [K2, 'hijab', HITAM, 'tunik', 'celana_panjang', '#9fc0b0', '#50565c'], '', 'Apoteker dari Banda Aceh yang menulis aturan minum obat dengan huruf sangat rapi.'),
  wanita('Gracia Wowilingan', 28, 'pengembang_gim', 'Santai, Humoris', [K1, 'sebahu', COKLAT, 'kaos', 'celana_panjang', '#7a4a8c', '#2f313a'], 'tas_ransel', 'Pengembang gim dari Minahasa yang menyelipkan cerita rakyat di setiap level.'),
  wanita('Baiq Sulastiningrat', 33, 'pengusaha_rintisan', 'Aktif, Rajin', [K4, 'hijab', TUA, 'kaos', 'celana_panjang', '#2f3a4a', '#6a7384'], 'laptop', 'Pendiri aplikasi dari Mataram yang membantu petenun menjual kain langsung ke pembeli.'),
  wanita('Maria Goreti Briatama', 38, 'dosen', 'Bijak, Kutu buku', [K7, 'sebahu', HITAM, 'blus', 'rok', '#7f4a3a', '#33343c'], 'kacamata buku', 'Dosen sejarah dari Atambua yang kelasnya selalu penuh sampai ke lorong.'),
  wanita('Laras Kinasih', 24, 'desainer_lepas', 'Santai, Rapi', [K2, 'sebahu', TUA, 'kaos', 'rok', '#c78a96', '#7f8aa0'], 'tablet', 'Desainer dari Malang yang mengambil warna karyanya dari pasar bunga.'),
  wanita('Tiurma Naibahera', 41, 'kapolsek', 'Bijak, Rajin', [K4, 'sebahu', HITAM, 'blus', 'celana_panjang', '#8f7a50', '#4a3d2e'], 'lencana', 'Kapolsek dari Samosir yang membuka pintu kantornya untuk siapa saja.'),
  wanita('Wening Hapsaringtyas', 37, 'bidan', 'Penyabar, Ramah', [K3, 'sanggul', ARANG, 'blus', 'rok', '#d9b6c0', '#7a6a72'], '', 'Bidan dari Wonosobo yang sudah menyambut lebih dari seribu bayi.'),
  wanita('Kirana Mustikaningrum', 29, 'penerbang_militer', 'Aktif, Pendiam', [K3, 'sanggul', HITAM, 'kaos', 'celana_panjang', '#6d7a4d', '#4d5838'], 'kacamata_hitam', 'Penerbang militer dari Madiun yang mengantar bantuan ke pulau terpencil.'),
  wanita('Fitriyah Maslahatun', 32, 'penjahit', 'Rapi, Rajin', [K4, 'hijab', TUA, 'blus', 'sarung', '#a5657a', '#5a4636'], '', 'Penjahit dari Pekalongan yang menyulam nama pemilik di balik setiap kerah.'),
  wanita('Yuliana Dhiuwa', 27, 'atlet', 'Aktif, Ramah', [K7, 'sebahu', HITAM, 'kaos', 'celana_panjang', '#d08a2e', '#2f4a6b'], '', 'Pelari jarak jauh dari Ngada yang berlatih menaiki bukit sebelum fajar.'),
  wanita('Sintauli Marpangi', 26, 'wartawan', 'Aktif, Kutu buku', [K3, 'sebahu', HITAM, 'tunik', 'celana_panjang', '#8a8f6a', '#45423a'], 'tas_ransel kalung_id', 'Wartawan dari Medan yang tidak pulang sebelum mendapat tiga narasumber.'),
  wanita('Anjani Prameswaridewi', 43, 'wali_kota', 'Bijak, Ramah', [K3, 'sanggul', HITAM, 'tunik', 'rok', '#efe6d2', '#5a3f2c'], 'selempang_pemimpin', 'Pemimpin kota dari Klaten yang memulai karier sebagai petugas loket.'),
  wanita('Nurhayati Lasakala', 39, 'nelayan', 'Rajin, Pencinta alam', [K6, 'hijab', HITAM, 'kaos', 'sarung', '#4a7f8c', '#6a5a3a'], 'topi_caping', 'Nelayan dari Buton yang membaca cuaca dari bentuk awan.'),
  wanita('Olivia Sundjajati', 25, 'kreator_gaya', 'Rapi, Humoris', [K1, 'sanggul', COKLAT, 'blus', 'rok', '#c2507a', '#efe4dc'], 'kacamata_hitam', 'Kreator gaya dari Bandung yang memadukan kain lawas dengan sepatu olahraga.'),
  wanita('Dewi Puspaningsih', 40, 'teller_bank', 'Rapi, Penyabar', [K2, 'sanggul', TUA, 'blus', 'celana_panjang', '#c9d3dc', '#34383f'], '', 'Teller bank dari Kediri yang menghitung uang secepat orang bernapas.'),

  /* ---- paruh baya, pria ---- */
  bapak('Slamet Widiharja', 55, 'camat', 'Bijak, Penyabar', [K4, 'peci', UBAN1, 'kemeja', 'celana_panjang', '#b59a62', '#5c4a34'], 'lencana', 'Camat dari Purworejo yang menyelesaikan sengketa batas tanah dengan makan bersama.'),
  bapak('Binsar Lumbantari', 50, 'musisi', 'Humoris, Santai', [K5, 'pendek', UBAN1, 'kemeja', 'celana_panjang', '#4a3a55', '#2c2b31'], '', 'Musisi dari Laguboti yang bisa memetik hasapi dan memimpin paduan suara.'),
  bapak('Ujang Sutardiman', 48, 'montir', 'Rajin, Humoris', [K5, 'pendek', TUA, 'kaos', 'celana_panjang', '#40566b', '#2f343b'], '', 'Montir dari Tasikmalaya yang menebak kerusakan mesin hanya dari bunyinya.'),
  bapak('Syafril Kotowara', 53, 'hakim', 'Bijak, Pendiam', [K3, 'peci', UBAN2, 'kemeja', 'celana_panjang', '#3b3638', '#26252a'], 'kacamata', 'Hakim dari Solok yang mendengarkan kedua pihak sampai selesai.'),
  bapak('Daeng Patarani', 51, 'nakhoda', 'Pendiam, Bijak', [K6, 'pendek', UBAN2, 'kemeja', 'celana_panjang', '#e9ecee', '#23344a'], 'kacamata_hitam', 'Nakhoda dari Bulukumba yang belajar membaca bintang dari kakeknya.'),
  bapak('Yulius Tingkaitan', 57, 'pemilik_pabrik', 'Rajin, Pencinta alam', [K4, 'pendek', UBAN3, 'kemeja', 'celana_panjang', '#a9b4bd', '#33383f'], '', 'Pemilik pabrik rotan dari Katingan yang menanam dua batang untuk setiap batang yang ditebang.'),
  bapak('I Made Karsana Yoga', 49, 'perwira_staf', 'Rapi, Rajin', [K5, 'pendek', TUA, 'kemeja', 'celana_panjang', '#55643c', '#454f33'], '', 'Perwira dari Klungkung yang merawat kebun anggrek di belakang asrama.'),
  bapak('Budiman Halimkusuma', 52, 'guru_privat', 'Kutu buku, Penyabar', [K1, 'pendek', UBAN2, 'kemeja', 'celana_panjang', '#7fa08a', '#4a4840'], 'kacamata buku', 'Guru matematika dari Cirebon yang membuat angka terasa seperti teka-teki.'),
  bapak('Simon Yikwarek', 47, 'dokter_gigi', 'Ramah, Humoris', [K8, 'pendek', HITAM, 'kemeja', 'celana_panjang', '#cfe3e4', '#4a5a66'], '', 'Dokter gigi dari Wamena yang membuat anak-anak lupa sedang diperiksa.'),
  bapak('Naseh Marzukila', 56, 'pembuat_siniar', 'Humoris, Ramah', [K4, 'peci', UBAN1, 'kaos', 'celana_panjang', '#b98a3a', '#3b3a40'], '', 'Pembawa acara siniar Betawi yang mewawancarai tukang sayur sampai profesor.'),
  bapak('Zainal Meurasana', 54, 'pekerja_sosial', 'Penyabar, Bijak', [K3, 'peci', TUA, 'kemeja', 'sarung', '#e4ddcb', '#4b5a3f'], '', 'Pekerja sosial dari Lhokseumawe yang mendampingi keluarga setelah bencana.'),
  bapak('Frangky Sumolangi', 46, 'sopir_bus', 'Humoris, Doyan makan', [K3, 'pendek', TUA, 'kemeja', 'celana_panjang', '#4f7f9a', '#2f343c'], 'topi_bisbol', 'Sopir bus dari Bitung yang menyapa setiap penumpang dengan namanya.'),
  bapak('Lalu Srigedean', 58, 'perajin', 'Pendiam, Rapi', [K6, 'pendek', UBAN2, 'kaos', 'sarung', '#a87a4a', '#3a4557'], 'blangkon', 'Perajin kayu dari Lombok Barat yang mengukir tanpa pernah menggambar pola.'),
  bapak('Johanis Latupariri', 45, 'polisi_air', 'Aktif, Pencinta alam', [K7, 'pendek', HITAM, 'kaos', 'celana_panjang', '#5b7a94', '#2c3946'], '', 'Polisi perairan dari Pulau Seram yang mengenal setiap perahu di teluk.'),
  bapak('Karyadi Sastrowinoto', 59, 'petugas_kebersihan', 'Rajin, Ramah', [K6, 'pendek', UBAN3, 'kaos', 'celana_pendek', '#d9772e', '#454a3e'], 'topi_caping', 'Petugas kebersihan dari Klaten yang menanam bunga di setiap sudut yang ia bersihkan.'),
  bapak('Rustam Palantei', 50, 'peternak', 'Rajin, Santai', [K6, 'peci', TUA, 'kaos', 'celana_panjang', '#9a7a4a', '#4b4438'], '', 'Peternak dari Sidrap yang memberi nama pada setiap sapinya.'),

  /* ---- paruh baya, wanita ---- */
  ibu('Sri Wahyuningrat', 52, 'notaris', 'Rapi, Bijak', [K2, 'sanggul', TUA, 'blus', 'rok', '#d9d2c4', '#33312f'], 'kacamata', 'Notaris dari Salatiga yang membacakan akta dengan bahasa yang mudah dipahami.'),
  ibu('Lasmaria Hutabarani', 55, 'pengusaha_katering', 'Hobi masak, Rajin', [K4, 'sanggul', UBAN1, 'daster', 'celana_pendek', '#a8472f', '#4a4542'], '', 'Pengusaha katering dari Sibolga yang memulai dari satu kompor dan dua panci.'),
  ibu('Entin Kartinahwati', 47, 'pegawai_kelurahan', 'Ramah, Humoris', [K3, 'hijab', TUA, 'tunik', 'celana_panjang', '#b59a62', '#5c4a34'], 'kalung_id', 'Pegawai kelurahan dari Sumedang yang membuat antrean terasa seperti reuni.'),
  ibu('Rosmaini Pilihanti', 50, 'kepala_sekolah', 'Bijak, Kutu buku', [K3, 'hijab', TUA, 'blus', 'rok', '#6b5a3c', '#2f3036'], 'kacamata buku', 'Kepala sekolah dari Pariaman yang berdiri di gerbang setiap pagi.'),
  ibu('Nurlina Daeng Caya', 49, 'pedagang', 'Ramah, Rajin', [K5, 'hijab', HITAM, 'daster', 'celana_pendek', '#2f7f7a', '#3d3a40'], 'tas_belanja', 'Pedagang kain dari Gowa yang bisa menaksir panjang kain hanya dengan mata.'),
  ibu('Mariani Sangendra', 46, 'ahli_lingkungan', 'Pencinta alam, Kutu buku', [K3, 'sanggul', HITAM, 'tunik', 'celana_panjang', '#6f8f6a', '#4a4d42'], 'topi_safari', 'Ahli lingkungan dari Kapuas yang sudah tiga puluh tahun mengukur air sungai.'),
  ibu('Ni Nyoman Sukertini', 53, 'pengelola_penginapan', 'Ramah, Rapi', [K5, 'sanggul', TUA, 'blus', 'rok', '#c98a3a', '#5a2f38'], '', 'Pengelola penginapan dari Karangasem yang mengingat minuman kesukaan setiap tamu.'),
  ibu('Lanny Widjajakirana', 57, 'akuntan', 'Rapi, Pendiam', [K1, 'sanggul', UBAN2, 'blus', 'celana_panjang', '#8fa3b8', '#34383f'], 'kacamata', 'Akuntan dari Surabaya yang menemukan selisih seratus rupiah sebelum makan siang.'),
  ibu('Dorkas Mandowaru', 48, 'penyuluh', 'Penyabar, Ramah', [K8, 'sanggul', HITAM, 'tunik', 'rok', '#c4562f', '#3a3f45'], '', 'Penyuluh dari Biak yang mengajarkan gizi keluarga lewat lagu.'),
  ibu('Selfina Tomasila', 51, 'jaksa', 'Rajin, Bijak', [K6, 'sanggul', UBAN1, 'blus', 'rok', '#6f6248', '#3a3428'], 'lencana', 'Jaksa dari Haruku yang menyusun berkas perkara tanpa satu halaman pun terselip.'),
  ibu('Maryamah Siinah', 54, 'penata_taman', 'Pencinta alam, Humoris', [K4, 'hijab', UBAN1, 'daster', 'celana_pendek', '#5f8c4a', '#5a5140'], 'topi_caping', 'Penata taman Betawi yang berbicara kepada tanaman dan mengaku dijawab.'),
  ibu('Cut Ramlah Husnaini', 45, 'pengacara', 'Rajin, Kutu buku', [K2, 'hijab', HITAM, 'tunik', 'rok', '#33404f', '#1f2126'], 'tas_kerja', 'Pengacara dari Meulaboh yang membela perempuan kepala keluarga tanpa bayaran.'),
  ibu('Deetje Kaunangsari', 58, 'kreator_edukasi', 'Humoris, Ramah', [K1, 'sanggul', UBAN3, 'blus', 'celana_panjang', '#5f8f7a', '#3e4046'], 'kacamata', 'Pensiunan guru dari Tondano yang kini mengajar jutaan murid lewat video pendek.'),
  ibu('Baiq Hartinisari', 50, 'juragan_kos', 'Penyabar, Rapi', [K5, 'hijab', TUA, 'daster', 'celana_pendek', '#8a4a6a', '#40392f'], '', 'Pemilik kos dari Lombok Timur yang selalu menyisakan lauk untuk penghuni perantau.'),
  ibu('Yuliati Kusumaningsih', 56, 'pustakawan', 'Kutu buku, Penyabar', [K3, 'sanggul', UBAN2, 'tunik', 'celana_panjang', '#a89a7c', '#4b4640'], 'kacamata kalung_id', 'Pustakawan dari Blitar yang tahu letak setiap buku tanpa membuka katalog.'),
  ibu('Theresia Nahakmau', 47, 'petani', 'Rajin, Pencinta alam', [K7, 'sanggul', HITAM, 'daster', 'celana_pendek', '#7d8a4a', '#5a4d3a'], 'topi_caping', 'Petani jagung dari Malaka yang menyimpan benih warisan tiga generasi.'),

  /* ---- lansia, pria ---- */
  kakek('Sastro Wiyatno', 72, null, 'Bijak, Santai', [K5, 'tipis', UBAN4, 'kemeja_batik', 'sarung', '#6b4a32', '#4d5a4c'], 'blangkon', 'Mantan dalang dari Sragen yang masih menghafal lakon semalam suntuk.'),
  kakek('Jabinsar Tampunila', 68, null, 'Humoris, Bijak', [K5, 'tipis', UBAN3, 'kaos', 'celana_panjang', '#5a6a7a', '#3a3b3f'], 'kacamata', 'Pensiunan kepala stasiun dari Tebing Tinggi yang masih bangun mengikuti jadwal kereta.'),
  kakek('Engkos Wiramiharja', 70, 'petani', 'Rajin, Pencinta alam', [K6, 'peci', UBAN4, 'kaos', 'celana_panjang', '#8a8f5a', '#5a4d3a'], '', 'Petani teh dari Pangalengan yang menolak pensiun selama pucuk masih tumbuh.'),
  kakek('Syamsuar Caniagara', 66, 'konsultan_lepas', 'Bijak, Kutu buku', [K3, 'peci', UBAN3, 'kemeja_batik', 'celana_panjang', '#4a4f6a', '#2f3036'], 'kacamata tas_kerja', 'Mantan bankir dari Padang Panjang yang kini membimbing usaha kecil.'),
  kakek('I Ketut Rundahasta', 74, null, 'Pendiam, Rapi', [K5, 'tipis', UBAN4, 'kemeja_batik', 'sarung', '#c0893a', '#33302c'], '', 'Pelukis dari Ubud yang memulai setiap pagi dengan satu sapuan kuas.'),
  kakek('Suwandi Tanokusuma', 69, 'pedagang', 'Ramah, Rajin', [K1, 'tipis', UBAN3, 'kaos', 'celana_panjang', '#e2ddcf', '#4a5568'], '', 'Pemilik toko kelontong dari Lasem yang mencatat utang tetangga lalu sengaja melupakannya.'),
  kakek('Lukas Rumbekwara', 63, 'penjaga_hutan', 'Pencinta alam, Pendiam', [K8, 'tipis', UBAN2, 'kaos', 'celana_panjang', '#6a7040', '#4c4a34'], 'topi_safari', 'Penjaga hutan dari Manokwari yang mengenali burung dari satu nada.'),
  kakek('Mahlan Arifinnor', 71, null, 'Penyabar, Ramah', [K4, 'peci', UBAN4, 'kemeja_batik', 'sarung', '#dcd6c4', '#5a3f5a'], '', 'Mantan juru mudi kelotok dari Banjar yang kini mengasuh lima cucu.'),

  /* ---- lansia, wanita ---- */
  nenek('Sumiyem Hadisuwita', 70, null, 'Penyabar, Hobi masak', [K5, 'sanggul', UBAN4, 'kebaya', 'sarung', '#6d8a78', '#6b4a37'], '', 'Peracik jamu dari Sukoharjo yang resepnya dicari sampai luar kota.'),
  nenek('Rosinta Samosirani', 67, 'penulis_lepas', 'Kutu buku, Humoris', [K4, 'sanggul', UBAN3, 'blus', 'rok', '#5a6a8c', '#3b3a44'], 'kacamata buku', 'Penulis cerita anak dari Pangururan yang mengetik dengan dua jari.'),
  nenek('Icih Sukaesihan', 64, 'penjual_jajanan', 'Ramah, Rajin', [K4, 'hijab', UBAN2, 'kaos', 'sarung', '#c94f3a', '#5a4a3a'], 'tas_belanja', 'Penjual surabi dari Ciamis yang lapaknya buka sebelum ayam berkokok.'),
  nenek('Jamilah Sutanaya', 69, null, 'Ramah, Bijak', [K3, 'hijab', UBAN3, 'kebaya', 'sarung', '#8a3a4a', '#3f3228'], '', 'Tetua dari Batusangkar yang menjadi tempat bertanya soal adat dan jodoh.'),
  nenek('Ni Luh Puniarini', 73, null, 'Rapi, Penyabar', [K5, 'sanggul', UBAN4, 'kebaya', 'rok', '#e0c06a', '#5a2f2c'], '', 'Perangkai janur dari Bangli yang tangannya bergerak lebih cepat daripada ceritanya.'),
  nenek('Kwee Lan Hiangtari', 75, null, 'Pendiam, Kutu buku', [K1, 'sanggul', UBAN4, 'blus', 'rok', '#b9a7c4', '#4a4a52'], 'kacamata', 'Pemain catur dari Tangerang yang belum pernah kalah di pos ronda.'),
  nenek('Welmince Kapitanara', 66, 'perajin', 'Rapi, Ramah', [K7, 'sanggul', UBAN2, 'kaos', 'sarung', '#3f5f8c', '#7a3f38'], '', 'Penenun dari Alor yang mewarnai benang dengan akar dan daun kebunnya.'),
  nenek('Fatimah Daeng Sunggua', 62, 'pemilik_warung', 'Hobi masak, Humoris', [K5, 'hijab', UBAN1, 'blus', 'sarung', '#a8573a', '#4a4035'], '', 'Pemilik warung dari Takalar yang tidak membiarkan siapa pun pulang lapar.'),

  /* ---- remaja, pria ---- */
  pemuda('Galih Ramadantya', 17, null, 'Aktif, Humoris', [K4, 'poni', HITAM, 'kaos', 'celana_panjang', '#3f7277', '#34435c'], 'tas_ransel', 'Ketua kelas dari Sleman yang diam-diam menulis lagu.'),
  pemuda('Josua Panggabeara', 16, null, 'Aktif, Doyan makan', [K5, 'pendek', HITAM, 'kaos', 'celana_pendek', '#b8472f', '#2f3236'], '', 'Kiper sekolah dari Kisaran yang selalu lapar setelah latihan.'),
  pemuda('Cecep Nugrahadi', 15, null, 'Kutu buku, Pendiam', [K3, 'poni', TUA, 'kemeja', 'celana_panjang', '#8fa9b8', '#3a3f48'], 'kacamata', 'Pelajar dari Majalengka yang merakit radio dari barang bekas.'),
  pemuda('Rendi Sikumbara', 18, 'kasir', 'Ramah, Rajin', [K4, 'pendek', ARANG, 'kemeja', 'celana_panjang', '#3f8a7a', '#33383f'], '', 'Kasir paruh waktu dari Bukittinggi yang menabung untuk kuliah.'),
  pemuda('Nathanael Wibisantoso', 19, 'kreator_teknologi', 'Kutu buku, Santai', [K1, 'poni', HITAM, 'kaos', 'celana_panjang', '#3a4d6b', '#2c3038'], '', 'Kreator dari Semarang yang membongkar gawai lalu merakitnya kembali di depan kamera.'),
  pemuda('Yance Moribara', 17, null, 'Aktif, Ramah', [K8, 'pendek', HITAM, 'kaos', 'celana_pendek', '#e0b03a', '#2f4a6b'], '', 'Pelari cepat dari Nabire yang berangkat sekolah tanpa pernah berjalan.'),
  pemuda('Gede Arya Wiratara', 18, 'penata_taman', 'Santai, Pencinta alam', [K5, 'poni', ARANG, 'kaos', 'sarung', '#5f8c4a', '#6b4a37'], '', 'Remaja dari Buleleng yang merawat bonsai peninggalan kakeknya.'),

  /* ---- remaja, wanita ---- */
  pemudi('Nabila Khairunisari', 16, null, 'Kutu buku, Ramah', [K3, 'hijab', TUA, 'tunik', 'celana_panjang', '#7a8fc0', '#3f4a63'], 'kacamata', 'Juara debat dari Pekanbaru yang membaca kamus untuk bersenang-senang.'),
  pemudi('Tesalonika Rumenganti', 17, null, 'Aktif, Humoris', [K1, 'ekor_kuda', COKLAT, 'kaos', 'celana_panjang', '#d06a7a', '#34435c'], '', 'Pemain voli dari Airmadidi yang servisnya ditakuti lawan.'),
  pemudi('Putu Ayu Laksmiari', 15, null, 'Rapi, Pendiam', [K4, 'sebahu', HITAM, 'blus', 'rok', '#e4d9a8', '#5a3f5a'], '', 'Pemain gamelan muda dari Denpasar yang hafal puluhan gending.'),
  pemudi('Zaskia Dalimarta', 18, 'kreator_gaya', 'Rapi, Humoris', [K2, 'hijab', ARANG, 'blus', 'rok', '#c98fa8', '#6a5f78'], 'tas_belanja', 'Kreator dari Binjai yang membuat gaya baru dari lemari ibunya.'),
  pemudi('Vania Tandionara', 16, null, 'Kutu buku, Santai', [K1, 'ekor_kuda', HITAM, 'tunik', 'celana_panjang', '#a8c0a0', '#4a4f5a'], 'buku', 'Penggemar astronomi dari Pontianak yang tidur larut demi melihat hujan meteor.'),
  pemudi('Martha Kaizeno', 17, null, 'Ramah, Pencinta alam', [K8, 'sebahu', HITAM, 'kaos', 'rok', '#2f8f6b', '#33343c'], '', 'Pelajar dari Merauke yang memimpin klub penjaga pantai di sekolahnya.'),
  pemudi('Intan Pandinisari', 19, 'barista', 'Ramah, Aktif', [K4, 'ekor_kuda', TUA, 'kaos', 'rok', '#3b332d', '#7a6a52'], '', 'Barista dari Serang yang melukis di atas buih susu.'),

  /* ---- anak-anak ---- */
  bocah('Bima Satriyaji', 8, null, 'Aktif, Humoris', [K4, 'cepak', HITAM, 'kaos', 'celana_pendek', '#c4562f', '#35405a'], 'topi_bisbol', 'Penerbang layang-layang dari Kudus yang bercita-cita menjadi astronaut.'),
  bocah('Gabriel Simbolara', 10, null, 'Kutu buku, Ramah', [K5, 'poni', HITAM, 'seragam_sd', 'celana_sd', '#4f86b0', '#4a4f5a'], 'tas_ransel', 'Murid dari Siantar yang bertanya sampai gurunya ikut membuka buku.'),
  bocah('Fathir Lamusandi', 7, null, 'Aktif, Doyan makan', [K6, 'cepak', ARANG, 'kaos', 'celana_panjang', '#2f8f86', '#4a4238'], '', 'Kolektor kerang dari Kendari yang sakunya selalu berpasir.'),
  gadis('Kinan Larasajeng', 9, null, 'Ramah, Kutu buku', [K3, 'kuncir_dua', TUA, 'blus', 'rok', '#d9b44a', '#5b6f94'], 'buku', 'Pendongeng cilik dari Bantul yang penontonnya boneka dan ayam tetangga.'),
  gadis('Angela Wambrauwi', 8, null, 'Aktif, Ramah', [K8, 'kuncir_dua', HITAM, 'kaos', 'celana_panjang', '#d06a4a', '#3a4657'], '', 'Perenang cilik dari Sorong yang tidak takut ombak.'),
  gadis('Naira Rahmaniah', 11, null, 'Rapi, Rajin', [K2, 'bob', ARANG, 'seragam_sd', 'rok_sd', '#d98a9a', '#5b6f94'], 'tas_ransel', 'Bendahara kelas dari Jambi yang celengannya sudah tiga.'),
];

const byId = new Map(ROSTER.map((f) => [f.id, f]));
export const figureOf = (id: string | null | undefined): Figure | undefined => (id ? byId.get(id) : undefined);
