# Laporan QA Griya

## Versi 0.4: kereta, halte, layar sentuh (26 Desember 2026)

Uji browser memakai build produksi di Edge tanpa jendela, GTX 1050.

| Uji | Hasil |
|---|---|
| `npx tsc --noEmit` | 0 error |
| `npx vitest run` | 592 lulus, 1 dilewati, 36 berkas |
| `tests/city-rail.test.ts` | 18 tes: aturan rel dan halte, simpanan lama, protokol, jadwal empat bentuk jalur tanpa bentrok, dan kota contoh yang dijalankan sembilan menit: warga naik dan turun bus dan kereta, 0 kendaraan tertabrak |
| `scripts/qa/kota-rel.mjs 4` | 10 dari 10 |
| `scripts/qa/sentuh.mjs` (layar 844 × 390, sentuhan tiruan) | 13 dari 13 |
| `scripts/qa/kota.mjs` | 17 dari 17 |
| `scripts/qa/kota-ui-asli.mjs 4` | 18 dari 18 |
| `scripts/qa/kota-online.mjs` | 10 dari 10 |
| Validator aset | 525 aset, 0 error, 87 peringatan |
| Master `.blend` kota dibuka ulang | 146 dari 146; 2 master baru dikunci, total 515 |

`kota`, `kota-ui-asli`, dan `kota-online` dijalankan sebelum kendali sentuh ditambahkan.

### Kemasan

| Uji | Hasil |
|---|---|
| `scripts/qa/android.mjs`: APK di emulator Android 14 tanpa internet; rumah, kota, mutu Low dan Medium, simpan, tutup, buka lagi ([rumah](qa/android-hidup.png), [kota](qa/android-kota.png)) | 10 dari 10 |
| Pemasang `.exe`: dipasang diam-diam, diuji, lalu dilepas | 8 dari 8 (berkas sebelum bangun ulang terakhir; isi `Griya.exe` akhir diuji langsung, 8 dari 8) |
| `scripts/qa/pulih.mjs low`: konteks grafis hilang lalu kembali, di laptop | 5 dari 5 |
| `scripts/qa/pc.mjs` pada `Griya.exe` terpasang: buka, kota contoh, simpan, tutup, lanjutkan, tanpa permintaan internet | 8 dari 8 |
| `scripts/qa/pc.mjs` pada versi portabel | Semua langkah permainan lulus; perlu 47 detik untuk terbuka karena mengekstrak isinya lebih dulu |
| `scripts/qa/luring.mjs`: simpan 1.910 berkas, matikan server, buka lagi, jalankan kota contoh | 6 dari 6 |
| `scripts/qa/luring.mjs --terbit` pada alamat GitHub Pages | 4 dari 4 |

Uji Android berjalan di emulator (Android 14, WebView Chrome 113, gambar dihitung CPU) lewat `.github/workflows/uji-android.yml`, dengan internet emulator dimatikan. **Belum pernah dicoba di ponsel sungguhan**, jadi FPS dan suhu di ponsel belum diketahui.

Bug yang ditemukan di Android: antarmuka berukuran desktop karena media query emulator menjawab "bukan layar sentuh" (`src/platform.ts`), dan pada sebagian peluncuran dunia 3D membeku pada bingkai pertama tanpa galat apa pun. Sebab pastinya di dalam penggambar emulator tidak ditemukan. Yang dipasang adalah penjaga (`PostPipeline.alive()` dan `watch()` di `src/engine`): target gambar diuji setelah memuat, berubah ukuran, atau aplikasi dibuka kembali, dan dibuat ulang bila beku. Pada dua emulator yang masing-masing membuka aplikasi tujuh kali, 14 dari 14 tampil benar, dan pada 10 di antaranya penjaga itu sempat memulihkan gambar.

Bug lain yang ditemukan: pekerja luring memindai seluruh simpanan untuk tiap permintaan, sehingga kota contoh tidak selesai dimuat tanpa internet; diperbaiki di `web/sw.js`.

Gambar: [stasiun](qa/rel-1-stasiun.jpg), [perlintasan](qa/rel-2-perlintasan.jpg), [MRT](qa/rel-3-mrt.jpg), [halte](qa/rel-4-halte.jpg), [malam](qa/rel-5-malam.jpg), [alat](qa/rel-6-alat.jpg), [ponsel: kota](qa/sentuh-4-alat.jpg), [ponsel: bangun](qa/sentuh-6-bangun.jpg).

| Bug yang ditemukan saat uji | Perbaikan |
|---|---|
| Dua kereta saling menembus saat berpapasan di tikungan | Jarak rel dilebarkan di tikungan (`src/city/view/jalur.ts`), dua petak lurus wajib di antara tikungan |
| Mobil dan bus tertahan di atas rel karena persimpangan di seberangnya penuh | Persimpangan dipesan dulu sebelum naik ke rel (`lalin.ts`) |
| Bus hampir tidak pernah berangkat saat jalan penuh mobil | Bus punya jatah kendaraan sendiri (`pengatur.ts`) |
| Penunggu berdiri di sisi jalan yang tidak dilewati busnya | Sisi tunggu mengikuti arah trayek |

Batas yang diketahui: rel tidak bisa bercabang; di tikungan sempit sambungan antargerbong renggang sampai 2,6 m; sebagian penunggu halte tetap menyerah dan meneruskan berjalan kaki bila bus terlalu lama; penumpang bus yang keluar dari jangkauan pandang tidak lagi digambar.

---

## Versi 0.3: Mode Kota (26 Desember 2026)

Uji browser memakai build produksi di Edge tanpa jendela, GTX 1050. Semua baris di bawah dijalankan pada build akhir, kecuali yang diberi keterangan.

| Uji | Hasil |
|---|---|
| `npx tsc --noEmit` | 0 error |
| `npx vitest run` | 574 lulus, 1 dilewati, 35 berkas (sebelum perbaikan terakhir di `src/city/view/index.ts`; sesudahnya 153 tes di 8 berkas terkait diulang dan lulus) |
| `scripts/qa/kota.mjs`: ganti mode, jalan, zona, bangunan, warga membangun, karier, simpan dan muat, simpanan lama | 17 dari 17 |
| `scripts/qa/kota-ui-asli.mjs`: panel, laci, kartu, ikuti warga, kota contoh | 18 dari 18 |
| `scripts/qa/kota-online.mjs`: dua browser, server lokal | 10 dari 10 |
| `scripts/qa/kota-era.mjs`: lima era pada tiga mode | 6 dari 6 |
| `scripts/qa/aksesori.mjs`: aksesori kerja empat bidang | 5 dari 5 |
| `scripts/qa/build.mjs` | 9 dari 9 |
| `scripts/qa/build-tools.mjs` | 27 dari 27 |
| `scripts/qa/ui.mjs` | 12 dari 12 |
| `scripts/qa/live.mjs rumah_awal` | 10 dari 10 |
| `scripts/qa/karakter.mjs` (satu build sebelumnya) | 13 dari 13 |

`houses`, `utilitas`, `aset`, dan `live` untuk rumah selain `rumah_awal` tidak diulang pada versi ini.

| Aset baru | Jumlah | Validator | `.blend` dibuka ulang dan diedit | Terkunci |
|---|---:|---|---:|---:|
| Bangunan dan perlengkapan kota | 144 | 0 error | 144 | 144 |
| Kendaraan | 43 | 0 error | 43 | 43 |
| Aksesori tokoh | 35 | 0 error | 35 | 35 |

Sidik SHA-256 ke-513 master terkunci, termasuk 291 master lama, cocok semua pada pemeriksaan terakhir. Validator seluruh proyek: 523 aset, 0 error, 87 peringatan.

### Gambar tiap era

| Era | Kota | Dekat | Malam | Hidup | Bangun |
|---|---|---|---|---|---|
| Kampung | [lihat](qa/era-0-kampung-kota.jpg) | [lihat](qa/era-0-kampung-dekat.jpg) | [lihat](qa/era-0-kampung-malam.jpg) | [lihat](qa/era-0-kampung-hidup.jpg) | [lihat](qa/era-0-kampung-bangun.jpg) |
| Desa | [lihat](qa/era-1-desa-kota.jpg) | [lihat](qa/era-1-desa-dekat.jpg) | [lihat](qa/era-1-desa-malam.jpg) | [lihat](qa/era-1-desa-hidup.jpg) | [lihat](qa/era-1-desa-bangun.jpg) |
| Kota Kecil | [lihat](qa/era-2-kota-kecil-kota.jpg) | [lihat](qa/era-2-kota-kecil-dekat.jpg) | [lihat](qa/era-2-kota-kecil-malam.jpg) | [lihat](qa/era-2-kota-kecil-hidup.jpg) | [lihat](qa/era-2-kota-kecil-bangun.jpg) |
| Kota Besar | [lihat](qa/era-3-kota-besar-kota.jpg) | [lihat](qa/era-3-kota-besar-dekat.jpg) | [lihat](qa/era-3-kota-besar-malam.jpg) | [lihat](qa/era-3-kota-besar-hidup.jpg) | [lihat](qa/era-3-kota-besar-bangun.jpg) |
| Metropolitan | [lihat](qa/era-4-metropolitan-kota.jpg) | [lihat](qa/era-4-metropolitan-dekat.jpg) | [lihat](qa/era-4-metropolitan-malam.jpg) | [lihat](qa/era-4-metropolitan-hidup.jpg) | [lihat](qa/era-4-metropolitan-bangun.jpg) |

### Bug yang ditemukan dan diperbaiki

| Bug | Perbaikan |
|---|---|
| Rumah ringkas dari kamera jauh menutupi rumah asli setelah keluar dari Mode Kota | `src/city/view/index.ts`; uji khusus di `kota.mjs` yang gagal pada versi lama |
| Rumah pemain dan kampung lama digambar penuh dari kamera kota (±490 draw call) | `src/city/view/proxy.ts` |
| Perintah pemain hilang saat sambungan online terputus sebentar | `src/city/game.ts` memakai status ruang; belum punya uji browser sendiri |
| Pajak rumah tidak dirasakan warga kampung asal | `src/city/sim` |
| Perancah bambu dobel pada rumah warga | `src/city/view/buildings.ts` |

### Cacat dan batas yang diketahui

- Penduduk dibatasi 6.000 warga tersimulasi.
- (Kereta, MRT, dan halte sudah berjalan sejak versi 0.4.) Kendaraan bergiliran di persimpangan dan tidak mengikuti warna lampu lalu lintas.
- Pada uji padat, kendaraan panjang kadang bertumpuk saat memotong sudut (4 kejadian dari 600 pemeriksaan).
- Pesawat, helikopter, perahu, dan pemadam yang menuju kebakaran belum pernah dilihat di gambar.
- Baju tokoh tidak berganti saat bekerja; hanya aksesorinya.
- LOD terjauh 13 bangunan dan derek menara masih di atas 900 segitiga; yang terberat pelabuhan (1.519) dan bandara (1.379).
- Kota contoh Metropolitan butuh sekitar 38 detik untuk terbuka saat laptop sibuk, tanpa persentase kemajuan.
- Main bersama belum diuji lewat jaringan rumah, internet, Docker, atau lebih dari dua browser. Kode ruang adalah satu-satunya kunci.
- Belum diuji di Firefox, Chrome, dan GPU lain. Belum ada audio.

---

# Versi 0.2: rumah dan kehidupan

Tanggal uji: 25 Desember 2026. Semua uji browser memakai build produksi (`dist/`) di Edge tanpa jendela dengan GPU NVIDIA GTX 1050. Angka FPS ada di [PERFORMA.md](PERFORMA.md).

## Aset

| Pemeriksaan | Hasil |
|---|---|
| Aset lengkap (`.blend`, GLB, thumbnail, metadata) | 301: 291 benda dan bangunan, 10 karakter |
| Material | 89, di antaranya 74 bertekstur |
| Master `.blend` dibuka ulang dan dapat diedit | 291 dari 291 benda; 10 dari 10 karakter |
| Validator (`scripts/validate-assets.mjs`) | 0 error, 33 peringatan, 301 geometri unik |
| Master dikunci terhadap penimpaan (`approved.json`) | 291 benda. Karakter belum dikunci karena masih ada cacat kecil |

Penguncian dilakukan otomatis setelah lolos validator dan buka ulang. Itu bukan persetujuan rasa atau gaya dari pemilik proyek. Rincian tiap aset ada di [ASET.md](ASET.md).

## Uji otomatis

| Uji | Hasil |
|---|---|
| `npx tsc --noEmit` | 0 error |
| `npx vitest run` | 408 lulus, 1 dilewati, 26 berkas |
| `scripts/qa/build.mjs` | 9 dari 9 |
| `scripts/qa/build-tools.mjs` | 27 dari 27 |
| `scripts/qa/ui.mjs` (menu, rumah demo, simpan, muat ulang, ekspor, impor) | 12 dari 12 |
| `scripts/qa/live.mjs`: awal, sempit, tingkat, mezzanine | masing-masing 10 dari 10 |
| `scripts/qa/houses.mjs`: sempit, mezzanine, tingkat | 10/10, 10/10, 12/12 |
| `scripts/qa/utilitas.mjs`: awal, sempit, mezzanine, tingkat | masing-masing 8 dari 8 |
| `scripts/qa/aset.mjs` (setiap GLB dimuat di game) | 6 dari 6 |
| `scripts/qa/karakter.mjs` | 13 dari 13 |
| `scripts/qa/demo.mjs` | 7 dari 7 |

Uji `live` untuk rumah sempit, tingkat, dan mezzanine, serta uji `houses`, `utilitas`, dan `demo`, dijalankan pada build beberapa jam atau menit sebelum build akhir. Sesudahnya hanya tampilan karakter, daftar tetangga, dan frekuensi pembaruan bayangan yang berubah. Uji lainnya dijalankan pada build akhir.

Kavling 3,3 × 14,24 m diuji sebagai `rumah_sempit`. `rumah_tingkat` memuat basement, mezzanine, dan lantai 2.

## Bukti gambar

- Menu: ![Menu utama](qa/ui-1-menu.jpg)
- Mode Hidup, malam: ![Rumah tingkat malam hari](qa/hidup-rumah_tingkat-malam.jpg)
- Mode Bangun, jaringan utilitas: ![Jaringan listrik dan air](qa/utilitas-rumah_awal.jpg)
- Sepuluh karakter di dalam game: ![Sepuluh karakter berjajar](qa/karakter-jajar.jpg)

Gambar lain ada di folder `docs/qa/`.

## Bug yang ditemukan dan sudah diperbaiki

| Bug | Perbaikan |
|---|---|
| Kaki hilang di bawah celana pendek, rambut kuncir dua dan peci tidak tampil | Pakaian bermaterial ganda dikira beberapa gaya; `animator.ts`, tes `animator.test.ts` |
| Benda tanpa listrik, air, atau pembuangan tidak pernah dilaporkan di luar kamar mandi | `validate.ts` |
| Shader dipilih ulang setiap frame | Material dipisah per jenis mesh; `instancing.ts` |
| Rumah tetangga tidak menyesuaikan saat mutu gambar diganti | `neighborhood.ts` |
| Kebaya ditembus kulit, perut paruhbaya menggelembung ke samping | Dibangun ulang di Blender |

## Cacat yang diketahui

- Karakter: kulit anak perempuan pernah menembus rambut saat menunduk. Badannya sudah dibangun ulang dengan perbaikan, tetapi pose itu belum dilihat ulang. Celana tembus daster saat berlari atau jongkok. Pose empat karakter dan semua mesh LOD1 karakter belum dilihat satu per satu.
- LOD terjauh beberapa ranjang, `rak_pipa_industrial`, `congklak_kayu`, dan `rak_tanaman_tingkat` masih di atas 1.500 segitiga.
- LOD terjauh kamboja, bougenville, pisang, dan saung bambu terlihat kasar bila dilihat dekat.
- `lemari_geser_cermin` hanya membuka daun kiri.
- Penghalang tabrakan gerbang hanya ada di tiangnya.
- Tangga dari katalog Komponen hanya hiasan. Tangga yang bisa dinaiki dibuat dengan alat Tangga.
- Label ruang pada denah kadang menutupi gambar perabot.

## Belum dikerjakan

- FPS tidak stabil saat GPU laptop mencapai 93 °C. Belum ada pilihan batas 30 FPS untuk mengurangi panas.
- LOD1 karakter sudah dibuat untuk delapan karakter, tetapi game belum memakainya.
- Audio belum ada: tidak ada berkas suara berlisensi jelas yang disertakan.
- Uji di Chrome, Firefox, dan GPU lain belum dilakukan.
