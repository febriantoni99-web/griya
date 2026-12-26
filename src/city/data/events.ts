/**
 * Peristiwa kota. Pilihan TERAKHIR selalu gratis (cost <= 0) dan dipakai otomatis bila pemimpin tidak menjawab.
 * Dampak berlaku EVENT_DAYS hari. `cost` negatif = kas bertambah.
 */
import type { CityEffect, EventDef } from '../types';

const J = 1_000_000;
export const EVENT_DAYS = 2;
type E = Partial<Record<CityEffect, number>>;
const c = (label: string, cost: number, effect: E, note: string, reputation?: number): EventDef['choices'][number] =>
  ({ label, note, cost: cost * J, effect, ...(reputation === undefined ? {} : { reputation }) });

export const EVENTS: EventDef[] = [
  { id: 'panen_raya', name: 'Panen Raya', text: 'Padi menguning serempak. Warga ingin mengadakan syukuran panen.', era: 0, weight: 9, hours: 30, tone: 'good', choices: [
    c('Gelar syukuran besar', 12, { bahagia: 8, wisata: 3 }, 'Tumpeng raksasa diarak keliling kampung.', 3),
    c('Jual hasil ke kota', -35, { ekonomi: 2 }, 'Truk beras berangkat, kas bertambah.', 0),
    c('Biarkan warga mengatur', 0, { bahagia: 3 }, 'Warga syukuran sederhana di balai.') ] },
  { id: 'hama_tikus', name: 'Serangan Hama', text: 'Tikus sawah merusak tanaman yang hampir panen.', era: 0, weight: 7, hours: 24, tone: 'bad', choices: [
    c('Beli burung hantu dan jebakan', 10, { bersih: 2, ekonomi: 1 }, 'Rumah burung hantu dipasang di pematang.', 3),
    c('Gropyokan bersama', 2, { bahagia: 2, ekonomi: -1 }, 'Warga berburu tikus beramai-ramai.', 1),
    c('Tidak melakukan apa-apa', 0, { ekonomi: -5, bahagia: -3 }, 'Sebagian panen gagal.', -3) ] },
  { id: 'pasar_malam', name: 'Pasar Malam Keliling', text: 'Rombongan bianglala meminta izin memakai lapangan.', era: 0, weight: 9, hours: 24, tone: 'info', choices: [
    c('Izinkan dan bantu listrik', 6, { bahagia: 7, wisata: 5 }, 'Anak-anak mengantre bianglala sampai larut.', 2),
    c('Izinkan dengan retribusi', -14, { bahagia: 3, wisata: 2 }, 'Pasar malam ramai, retribusi masuk kas.'),
    c('Tolak', 0, { bahagia: -2 }, 'Rombongan pindah ke kampung sebelah.', -1) ] },
  { id: 'banjir', name: 'Banjir', text: 'Sungai meluap setelah hujan tiga hari. Rumah di dataran rendah terendam.', era: 0, weight: 7, hours: 12, tone: 'bad', choices: [
    c('Dapur umum dan perahu karet', 35, { aman: 2, sehat: -2, bahagia: 1 }, 'Semua warga terdampak tertampung.', 5),
    c('Karung pasir seadanya', 10, { bahagia: -4, bersih: -5, sehat: -4 }, 'Sebagian rumah terselamatkan.', 0),
    c('Menunggu surut', 0, { bahagia: -10, sehat: -8, bersih: -10 }, 'Warga membersihkan lumpur sendiri.', -6) ] },
  { id: 'kebakaran', name: 'Kebakaran', text: 'Api terlihat dari sebuah bangunan. Warga berkumpul di jalan.', era: 0, weight: 7, hours: 5, tone: 'bad', choices: [
    c('Kerahkan semua mobil tangki', 15, { aman: 1 }, 'Api padam sebelum merambat.', 4),
    c('Serahkan pada petugas', 0, { aman: -4, bahagia: -2 }, 'Petugas bekerja dengan alat yang ada.', -1) ] },
  { id: 'wabah_demam', name: 'Wabah Demam Berdarah', text: 'Puluhan warga demam tinggi. Jentik ditemukan di mana-mana.', era: 0, weight: 6, hours: 20, tone: 'bad', choices: [
    c('Pengasapan dan obat gratis', 28, { sehat: 2, bersih: 2 }, 'Kasus baru turun drastis.', 5),
    c('Kerja bakti menguras bak', 4, { sehat: -5, bersih: 4 }, 'Jentik berkurang perlahan.', 1),
    c('Imbauan saja', 0, { sehat: -14, bahagia: -6 }, 'Puskesmas kewalahan.', -5) ] },
  { id: 'lomba_kampung', name: 'Lomba Tujuh Belasan', text: 'Panitia mengusulkan panjat pinang dan balap karung.', era: 0, weight: 8, hours: 24, tone: 'good', choices: [
    c('Sediakan hadiah utama', 8, { bahagia: 8 }, 'Sorak warga terdengar sampai sungai.', 3),
    c('Dukung tanpa dana', 0, { bahagia: 3 }, 'Hadiahnya kerupuk, tetap meriah.') ] },
  { id: 'gempa_ringan', name: 'Gempa Ringan', text: 'Tanah bergoyang beberapa detik. Beberapa tembok retak.', era: 0, weight: 4, hours: 12, tone: 'bad', choices: [
    c('Periksa semua bangunan', 24, { aman: 4 }, 'Bangunan retak diperkuat.', 4),
    c('Buka posko laporan', 5, { aman: -1, bahagia: -1 }, 'Laporan ditangani satu per satu.', 1),
    c('Anggap biasa', 0, { aman: -6, bahagia: -5 }, 'Warga cemas dan tidur di luar rumah.', -4) ] },
  { id: 'sumur_kering', name: 'Kemarau Panjang', text: 'Debit air menyusut. Warga antre mengisi jeriken.', era: 0, weight: 6, hours: 24, tone: 'bad', choices: [
    c('Kirim tangki air', 18, { sehat: 1, bahagia: 1 }, 'Truk tangki datang dua kali sehari.', 4),
    c('Atur giliran air', 0, { bahagia: -5, sehat: -4 }, 'Keran mengalir bergantian.', -1) ] },
  { id: 'mudik', name: 'Arus Mudik', text: 'Ribuan perantau pulang kampung. Jalan padat, warung laris.', era: 1, weight: 7, hours: 36, tone: 'info', choices: [
    c('Posko dan rekayasa lalu lintas', 25, { lancar: 4, ekonomi: 3, bahagia: 4 }, 'Pemudik memuji posko istirahat.', 4),
    c('Biarkan mengalir', 0, { lancar: -12, ekonomi: 2, bahagia: 1 }, 'Macet panjang, warung tetap untung.') ] },
  { id: 'festival_budaya', name: 'Festival Budaya', text: 'Sanggar tari mengajukan pawai tahunan.', era: 1, weight: 8, hours: 30, tone: 'good', choices: [
    c('Jadikan agenda besar', 45, { wisata: 14, bahagia: 6 }, 'Penginapan penuh tiga malam.', 4),
    c('Pawai kecil', 12, { wisata: 5, bahagia: 3 }, 'Pawai singkat tetapi hangat.', 1),
    c('Tunda tahun depan', 0, { bahagia: -2 }, 'Para penari kecewa.', -2) ] },
  { id: 'viral', name: 'Viral di Media Sosial', text: 'Video senja di kota ini ditonton jutaan orang.', era: 1, weight: 7, hours: 24, tone: 'good', choices: [
    c('Undang para kreator', 20, { wisata: 14, ekonomi: 2 }, 'Tagar kota menjadi tren nasional.', 3),
    c('Nikmati saja', 0, { wisata: 6 }, 'Turis dadakan berdatangan.') ] },
  { id: 'investor_pabrik', name: 'Investor Datang', text: 'Pengusaha menawarkan dana, asal izin pabrik dipercepat.', era: 1, weight: 6, hours: 36, tone: 'info', choices: [
    c('Terima dengan syarat ketat', -60, { ekonomi: 3, bersih: -1 }, 'Investor setuju mengolah limbahnya.', 2),
    c('Percepat semua izin', -160, { ekonomi: 5, bersih: -10, bahagia: -3 }, 'Dana masuk, warga mulai protes.', -4),
    c('Tolak', 0, { bersih: 2 }, 'Investor mencari kota lain.') ] },
  { id: 'demo_upah', name: 'Demo Upah', text: 'Buruh berkumpul di depan kantor meminta kenaikan upah.', era: 1, weight: 6, hours: 18, tone: 'bad', choices: [
    c('Beri subsidi upah', 50, { bahagia: 6 }, 'Buruh kembali bekerja dengan senyum.', 4),
    c('Dialog terbuka', 5, { bahagia: 1, ekonomi: -1 }, 'Perundingan panjang, hasilnya cukup adil.', 2),
    c('Abaikan', 0, { bahagia: -7, ekonomi: -4 }, 'Pabrik berhenti dua hari.', -6) ] },
  { id: 'sekolah_juara', name: 'Juara Olimpiade Sains', text: 'Pelajar kota ini menang tingkat nasional.', era: 1, weight: 6, hours: 24, tone: 'good', choices: [
    c('Beri beasiswa', 25, { didik: 9, bahagia: 3 }, 'Pendaftar sekolah melonjak.', 4),
    c('Kirim ucapan selamat', 0, { didik: 3 }, 'Fotonya terpajang di gerbang sekolah.', 1) ] },
  { id: 'pencurian_motor', name: 'Maraknya Curanmor', text: 'Belasan motor hilang dalam seminggu.', era: 1, weight: 6, hours: 20, tone: 'bad', choices: [
    c('Operasi gabungan', 30, { aman: 8 }, 'Komplotan tertangkap di luar kota.', 4),
    c('Tambah pos ronda', 8, { aman: 1 }, 'Ronda diperketat.', 1),
    c('Minta warga berhati-hati', 0, { aman: -9, bahagia: -3 }, 'Pencurian berlanjut.', -4) ] },
  { id: 'jalan_ambles', name: 'Jalan Ambles', text: 'Lubang besar muncul di jalan yang sering dilalui truk.', era: 1, weight: 6, hours: 18, tone: 'bad', choices: [
    c('Perbaiki malam ini', 35, { lancar: 2 }, 'Pagi hari jalan sudah mulus.', 3),
    c('Tutup sementara', 0, { lancar: -12, bahagia: -2 }, 'Kendaraan memutar jauh.', -2) ] },
  { id: 'konser', name: 'Konser Akbar', text: 'Penyanyi papan atas ingin tampil di kota ini.', era: 2, weight: 7, hours: 30, tone: 'good', choices: [
    c('Sponsori penuh', 150, { wisata: 16, bahagia: 8, lancar: -4 }, 'Tiket habis dalam sepuluh menit.', 4),
    c('Sewakan tempat', -70, { wisata: 7, bahagia: 3, lancar: -4 }, 'Uang sewa masuk kas.', 1),
    c('Tolak', 0, { bahagia: -2 }, 'Konser pindah ke kota tetangga.', -1) ] },
  { id: 'kabut_asap', name: 'Kabut Asap', text: 'Asap pembakaran lahan menyelimuti kota.', era: 2, weight: 5, hours: 24, tone: 'bad', choices: [
    c('Bagikan masker dan liburkan sekolah', 160, { sehat: -3, bersih: -4 }, 'Warga aman di dalam rumah.', 4),
    c('Tunggu angin', 0, { sehat: -13, bersih: -12, wisata: -6 }, 'Klinik penuh penderita batuk.', -5) ] },
  { id: 'tawuran', name: 'Tawuran Pelajar', text: 'Dua kelompok pelajar bentrok di jalan.', era: 2, weight: 5, hours: 16, tone: 'bad', choices: [
    c('Program olahraga bersama', 120, { aman: 5, didik: 3 }, 'Mereka kini bertanding di lapangan.', 4),
    c('Tangkap pelakunya', 10, { aman: 3, bahagia: -2 }, 'Jalanan tenang kembali.', 0),
    c('Serahkan ke sekolah', 0, { aman: -7, didik: -3 }, 'Bentrok terulang pekan berikutnya.', -3) ] },
  { id: 'investor_menara', name: 'Tawaran Pengembang', text: 'Pengembang besar mengincar tanah kota dan menawar tinggi.', era: 2, weight: 5, hours: 36, tone: 'info', choices: [
    c('Kerja sama dengan ruang hijau', -180, { ekonomi: 3, bahagia: 1 }, 'Perjanjian mewajibkan taman umum.', 2),
    c('Lepas tanpa syarat', -420, { ekonomi: 4, bahagia: -7 }, 'Kas penuh, warga lama kecewa.', -6),
    c('Tolak', 0, { bahagia: 2 }, 'Warga merasa didengar.', 2) ] },
  { id: 'mogok_angkutan', name: 'Mogok Angkutan', text: 'Sopir angkot memprotes sepinya penumpang.', era: 2, weight: 5, hours: 18, tone: 'bad', choices: [
    c('Rekrut jadi sopir bus kota', 220, { lancar: 6, bahagia: 2 }, 'Sopir dilatih dan mendapat gaji tetap.', 4),
    c('Biarkan mogok', 0, { lancar: -12, ekonomi: -2 }, 'Warga berjalan kaki ke kantor.', -3) ] },
  { id: 'pemadaman', name: 'Pemadaman Bergilir', text: 'Pasokan jaringan nasional berkurang pekan ini.', era: 2, weight: 5, hours: 16, tone: 'bad', choices: [
    c('Sewa genset besar', 260, { ekonomi: 1 }, 'Lampu kota tetap menyala.', 3),
    c('Jadwalkan giliran', 0, { bahagia: -6, ekonomi: -4 }, 'Lilin habis di semua toko.', -3) ] },
  { id: 'kunjungan_menteri', name: 'Kunjungan Menteri', text: 'Menteri ingin melihat kemajuan kota.', era: 2, weight: 5, hours: 24, tone: 'info', choices: [
    c('Tunjukkan apa adanya', -120, { ekonomi: 1 }, 'Kejujuran berbuah dana bantuan.', 3),
    c('Percantik jalan utama', 100, { bersih: 5, wisata: 5 }, 'Kunjungan disiarkan nasional.', 2),
    c('Titip salam saja', 0, {}, 'Menteri singgah sebentar.', -1) ] },
  { id: 'peretasan', name: 'Serangan Siber', text: 'Layanan daring kota dikunci peretas.', era: 3, weight: 5, hours: 14, tone: 'bad', choices: [
    c('Tim tanggap darurat', 650, { aman: 5 }, 'Data pulih dari cadangan.', 4),
    c('Matikan layanan sementara', 0, { ekonomi: -6, bahagia: -4 }, 'Antrean manual mengular.', -3) ] },
  { id: 'pekan_mode', name: 'Pekan Mode', text: 'Perancang busana ingin memakai kain tenun lokal.', era: 3, weight: 6, hours: 30, tone: 'good', choices: [
    c('Jadikan ajang internasional', 700, { wisata: 18, ekonomi: 4 }, 'Tenun kota ini tampil di panggung dunia.', 5),
    c('Sewakan gedung', -160, { wisata: 7 }, 'Penyelenggara membayar sewa.', 1),
    c('Lewatkan', 0, {}, 'Ajang dipindahkan.') ] },
  { id: 'demo_lingkungan', name: 'Demo Lingkungan', text: 'Anak muda menuntut udara dan sungai yang bersih.', era: 3, weight: 6, hours: 20, tone: 'bad', choices: [
    c('Dana pemulihan sungai', 900, { bersih: 12, bahagia: 4 }, 'Ikan kembali terlihat di sungai.', 5),
    c('Janji evaluasi', 0, { bahagia: -5, bersih: -2 }, 'Spanduk masih terpasang.', -4) ] },
  { id: 'banjir_besar', name: 'Banjir Besar', text: 'Tanggul jebol. Jalan utama terendam sampai satu meter.', era: 3, weight: 6, hours: 14, tone: 'bad', choices: [
    c('Pompa raksasa dan pengungsian', 1100, { sehat: -2, lancar: -4 }, 'Air surut dalam semalam.', 6),
    c('Perahu dan dapur umum', 400, { bahagia: -6, sehat: -6, lancar: -10, bersih: -8 }, 'Warga bertahan di lantai dua.', 1),
    c('Menunggu surut', 0, { bahagia: -15, sehat: -14, lancar: -20, bersih: -18, ekonomi: -8 }, 'Kota lumpuh berhari-hari.', -10) ] },
  { id: 'krisis_ekonomi', name: 'Krisis Ekonomi', text: 'Harga naik dan pabrik mulai merumahkan karyawan.', era: 3, weight: 5, hours: 30, tone: 'bad', choices: [
    c('Paket penyelamatan usaha', 1300, { ekonomi: -3 }, 'Pabrik kembali memanggil karyawannya.', 5),
    c('Bantuan pangan saja', 450, { ekonomi: -10, bahagia: -3 }, 'Dapur warga tetap mengepul.', 2),
    c('Serahkan pada pasar', 0, { ekonomi: -18, bahagia: -10, aman: -6 }, 'Antrean pencari kerja memanjang.', -8) ] },
  { id: 'gempa_kuat', name: 'Gempa Kuat', text: 'Guncangan besar meretakkan banyak gedung.', era: 4, weight: 4, hours: 12, tone: 'bad', choices: [
    c('Perkuat semua gedung', 2600, { aman: 2 }, 'Tim teknik bekerja siang malam.', 6),
    c('Tangani yang terparah', 900, { aman: -6, bahagia: -5 }, 'Beberapa gedung disegel.', 1),
    c('Tunggu laporan', 0, { aman: -16, bahagia: -14, wisata: -12 }, 'Warga memilih tidur di lapangan.', -10) ] },
  { id: 'mogok_kota', name: 'Mogok Layanan Kota', text: 'Petugas kebersihan, sopir, dan perawat menuntut kenaikan upah.', era: 4, weight: 5, hours: 20, tone: 'bad', choices: [
    c('Naikkan upah', 1800, { bahagia: 4 }, 'Layanan pulih pagi itu juga.', 4),
    c('Berunding', 600, { bersih: -8, lancar: -6, sehat: -5 }, 'Setengah layanan berjalan.', 1),
    c('Tolak tuntutan', 0, { bersih: -20, lancar: -14, sehat: -14, bahagia: -8 }, 'Sampah menumpuk di trotoar.', -9) ] },
  { id: 'pertemuan_dunia', name: 'Pertemuan Kota Dunia', text: 'Kota ini dicalonkan menjadi tuan rumah.', era: 4, weight: 6, hours: 36, tone: 'good', choices: [
    c('Terima dan siapkan', 2200, { wisata: 22, ekonomi: 7, lancar: -5 }, 'Lima puluh wali kota hadir.', 6),
    c('Tuan rumah sederhana', 800, { wisata: 9, ekonomi: 3 }, 'Pertemuan berjalan lancar.', 2),
    c('Tolak dengan sopan', 0, {}, 'Kota lain terpilih.', -1) ] },
];
export const eventOf = (id: string): EventDef | undefined => EVENTS.find((e) => e.id === id);
