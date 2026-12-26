# Mode Kota

## Cara main

1. Buka **Kota** (`K`). Kampung di sekitar rumahmu sudah berisi beberapa warga.
2. Tarik jalan, lalu tandai zona di tepinya. Warga pendatang memilih lahan, membangun rumah bertahap, dan mencari kerja sendiri.
3. Bangun layanan, listrik, air, taman, dan landmark dari kas kota. Atur pajak, dana layanan, kebijakan, dan proyek.
4. Rumah dan gedung naik tingkat sendiri bila lahannya baik. Penuhi syarat di panel **Kota** untuk naik era.
5. Pilih karier tokoh utamamu di panel **Karier**. Pekerjaan itu juga berlaku di Mode Hidup.

### Kereta, MRT, dan halte

Semua ada di laci **Transportasi** (`6`).

1. Dirikan dua **Stasiun Kereta** (era Kota Kecil) atau dua **Stasiun MRT** (era Kota Besar) yang sumbu panjangnya segaris.
2. Pilih **Rel kereta** atau **Rel MRT**, lalu seret dari ujung stasiun ke ujung stasiun lain. Kereta mulai berjalan begitu kedua stasiun jadi.
3. Pilih **Halte bus** (era Desa), klik jalan aspal lurus, atau seret untuk memasang beberapa. Bus butuh terminal.

| | Rel kereta | Rel MRT | Halte |
|---|---|---|---|
| Biaya per petak | Rp 24 juta | Rp 85 juta | Rp 14 juta |
| Melintasi jalan | Tegak lurus di jalan lurus, dengan palang pintu | Bebas, di atas jalan | Tidak bisa satu petak dengan rel |
| Sungai | Jembatan, 3× biaya | 3× biaya | Tidak bisa |
| Bangunan, bukit, kampung asal | Tidak bisa | Tidak bisa | Tidak bisa |

Rel tidak bercabang, dan butuh dua petak lurus di antara tikungan atau antara stasiun dan tikungan. Stasiun yang tersambung menguatkan layanan angkutan umum, mengurangi kemacetan, dan menghasilkan karcis. Stasiun tanpa rel hanya memberi 80% layanannya; kota lama perlu ditarik relnya untuk mendapat nilai penuh.

| Era | Gelar pemimpin | Penduduk minimum | Bot mencapainya pada hari (6 seed) |
|---|---|---:|---:|
| Kampung | Kepala Kampung | 0 | 1 |
| Desa | Kepala Desa | 150 | 5–9 |
| Kota Kecil | Wali Kota | 600 | 16–21 |
| Kota Besar | Wali Kota Utama | 1.800 | 36–42 |
| Metropolitan | Gubernur Metropolitan | 4.500 | 44–52 |

Angka hari diukur sebelum penyetelan permainan akhir. Pada kota contoh sesudahnya (seed 20261) urutannya hari 9, 20, 44, dan 61, dihitung sampai berkas contohnya ditulis.

Isi: 22 kebijakan, 17 proyek, 28 kejadian berpilihan, 35 misi, 25 bidang kerja, 128 pekerjaan bawaan (pemain bisa menambah sendiri), 87 tindakan profesi, 120 tokoh. Tokoh memakai sepuluh badan yang ada dengan kombinasi rambut, pakaian, warna, umur, dan aksesori yang berbeda.

Batas simulasi: 6.000 warga. Setelah itu kota tumbuh lewat kenaikan tingkat bangunan.

**Menambah pekerjaan bawaan:** satu entri di `src/city/careers.ts`. **Menambah bangunan:** buat asetnya di pack `city`, lalu satu entri di `src/city/catalog.ts`. **Kota contoh** dibuat ulang dengan `node scripts/build-city-demos.mjs`.

# Rancangan dan kontrak

Mode Kota menambah lapisan di atas Mode Bangun dan Mode Hidup. Tidak ada modul lama yang diganti: rumah pemain tetap di koordinat dunia yang sama, dan kota tumbuh di sekelilingnya.

## Dunia

- Petak = **16 × 16 m**. Peta 80 × 80 petak (1.280 × 1.280 m), dibagi 25 wilayah 16 × 16 petak.
- Baris jalan depan kavling pemain sejajar dengan satu baris jalan kota. Kampung asal (lingkungan lama di sekitar kavling) menempati 9 × 8 petak yang tidak bisa digusur.
- Kota memakai koordinat sendiri (petak), lalu grup kota digeser agar pas dengan kavling.
- Rumah warga dibuat dari `HouseDoc` (sistem Mode Bangun) dan aset yang sudah ada.

## Modul

| Berkas | Isi |
|---|---|
| `src/city/types.ts` | Tipe dan konstanta |
| `src/city/catalog.ts` | Bangunan, biaya, kapasitas, dampak |
| `src/city/careers.ts`, `src/city/roster.ts` | Bidang kerja dan tokoh warga |
| `src/city/rel.ts` | Rel dan halte: sambungan, aturan letak, jalur, penumpang (bilangan bulat, dipakai sim, gambar, dan UI) |
| `src/city/view/jalur.ts` | Bentuk rel dan jadwal kereta sebagai fungsi waktu, tanpa three.js |
| `src/city/view/rails.ts` | Gambar rel, viaduk, perlintasan, dan palang |
| `src/city/sim.ts` dan `src/city/sim/*` | Simulasi deterministik tanpa DOM dan three.js |
| `src/city/view/*` | Gambar kota: tanah, jalan, bangunan, kendaraan, pejalan |
| `src/ui/city/*` | Panel dan alat Mode Kota |
| `src/net/*`, `server/*` | Main bersama |

Simulasi deterministik: langkah tetap 5 menit game, RNG berbibit, dan semua tindakan pemain berupa perintah (`Command`). Main bersama memakai aliran perintah yang sama; server mengirim perintah dan nomor langkah, klien menjalankannya, dan tanda periksa harian dipakai untuk menyinkronkan ulang.

Letak kereta dihitung dari jadwal melingkar berselang tetap, jadi dua kereta tidak pernah berebut rel dan palang tahu lebih dulu kapan kereta lewat. Kereta, bus, dan penumpangnya hanya gambar di tiap klien; yang tersimpan dan disamakan saat main bersama adalah rel, halte, dan bangunannya (`grid.rail`, opsional di simpanan sebelum versi 0.4).

## Aset kota (Blender)

Aturan umum memakai `scripts/blender/griya.py`, `build.py`, dan `environment_kit.py`. Pack baru: `city` (bangunan dan perlengkapan jalan) dan `vehicle` (kendaraan), plus `wearable` (aksesori tokoh).

1. Koordinat Blender: meter, Z ke atas, **depan = -Y** (menghadap jalan). Origin di tengah tapak, tanah z = 0. `placement='ground'`, `colliders=False`, `price` > 0.
2. Tapak `w × d` petak: seluruh aset harus muat dalam `w*16 - 0,4` × `d*16 - 0,4` m, termasuk pelataran, parkir, pagar, dan tanaman miliknya. Pelataran berupa pelat setebal 0,04–0,12 m di atas z = 0.
3. Dilihat dari kamera 60–400 m, jadi utamakan **siluet, ritme fasad, atap, dan warna**. Bagian yang lebih kecil dari 8 cm tidak perlu.
4. Runtime melebur semua bagian menjadi satu mesh. Karena itu **jangan memakai `moving`**. Material hanya dari `materials.json`. Pada kota, material `kaca_*` menyala acak per jendela pada malam hari, dan `lampu_*` serta `layar` menyala terus. Pakai `kaca_*` hanya untuk jendela, dan pasang di depan dinding atau di lubang yang ada latarnya.
5. Dinding yang boleh berganti warna per bangunan memakai `cat_*`.
6. Anggaran LOD0: 1×1 ≤ 5.000 segitiga; 2×1 ≤ 7.000; 2×2 ≤ 9.000; lebih besar ≤ 13.000. LOD2 wajib ≤ 900 (1×1 ≤ 500). Jendela menara berupa pita atau bidang per lantai, bukan satu kotak per daun.
7. Tanpa merek, logo, atau tiruan bangunan nyata. Papan nama memakai nama umum ("PASAR", "KLINIK") atau nama fiksi.
8. Setiap aset harus berbeda bentuk; tidak boleh sekadar beda skala atau warna.
9. Ikuti nilai Indonesia: teritisan lebar, roster, teras, limasan atau joglo untuk bangunan publik, motif sederhana, tanaman tropis.
