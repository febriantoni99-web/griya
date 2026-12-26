# Griya

Simulator kehidupan 3D, pembangun rumah, dan pembangun kota bernuansa Indonesia, untuk browser, PC Windows, dan Android. Semua model, tekstur, ikon, dan antarmuka dibuat khusus untuk proyek ini.

Tiga mode berjalan di dunia yang sama dan berganti tanpa muat ulang:

- **Bangun:** rancang rumah dari kavling kosong sampai perabotnya.
- **Hidup:** jalani keseharian bersama penghuninya.
- **Kota:** pimpin kampung di sekitar rumah itu sampai menjadi metropolitan. Warga datang, membangun rumah, dan bekerja sendiri.

Di Mode Kota ada kereta, MRT, dan bus dengan halte yang benar-benar dinaiki warga.

Kota tetap berjalan selama kamu membangun atau menjalani rumah. Main bersama dalam satu kota bisa lewat server kecil yang ikut di proyek ini: [docs/ONLINE.md](docs/ONLINE.md).

## Bermain

| Cara | Di mana | Internet |
|---|---|---|
| Web | <https://febriantoni99-web.github.io/griya/> | Perlu saat pertama dibuka. Di **Pengaturan** ada tombol untuk menyimpan seluruh game (± 250 MB) supaya bisa dibuka tanpa internet |
| PC Windows | `Griya-Pasang-*.exe` (dipasang) atau `Griya-Portabel-*.exe` (langsung jalan) di halaman [Releases](https://github.com/febriantoni99-web/griya/releases) | Tidak perlu |
| Android | `Griya-Android-*.apk` di halaman [Releases](https://github.com/febriantoni99-web/griya/releases) | Tidak perlu |

Simpanan setiap pemain berada di perangkatnya sendiri dan tidak dikirim ke mana pun. Untuk memindahkannya ke perangkat lain, pakai **Ekspor simpanan** lalu **Impor simpanan** di menu.

Cara membuat ulang ketiganya ada di [docs/KEMASAN.md](docs/KEMASAN.md).

Teknologi: Three.js, TypeScript, Vite, WebGL2. Aset dibuat dengan Blender lewat skrip Python.

## Menjalankan

Butuh Node.js 22 atau lebih baru.

```powershell
npm install
```

```powershell
npm run dev
```

Buka <http://localhost:5173>. HMR sengaja dimatikan, jadi muat ulang halaman setelah mengubah kode.

## Build produksi

```powershell
npm run build
```

```powershell
npm run preview
```

Hasilnya ada di `dist/` dan dapat ditaruh di hosting statis mana pun. Hanya aset yang dipakai game yang disalin; berkas `.blend` tidak ikut. Game memakai `fetch`, jadi `dist/index.html` harus disajikan lewat server, tidak bisa dibuka langsung sebagai berkas.

## Tes

| Perintah | Isi |
|---|---|
| `npm test` | Tes unit: geometri, dokumen rumah, alat bangun, validasi, navigasi, simulasi, simpanan, denah |
| `npm run typecheck` | Pemeriksaan tipe |
| `npm run assets:validate` | Metadata, isi GLB, ukuran, anggaran poligon, titik interaksi, duplikat geometri |
| `node scripts/qa/build.mjs` | Mode Bangun di Edge sungguhan dengan masukan mouse |
| `node scripts/qa/live.mjs` | Mode Hidup: aktivitas penghuni, waktu, cuaca, jalan kaki |
| `node scripts/qa/houses.mjs rumah_sempit` | Rumah contoh: tiap lantai, validasi, pemakaian tangga |
| `node scripts/qa/build-tools.mjs` | Semua alat bangun: ruang, bukaan, dinding lengkung, mezzanine, basement, kavling |
| `node scripts/qa/utilitas.mjs rumah_awal` | Bongkar lalu pasang otomatis listrik, air, drainase, sanitasi |
| `node scripts/qa/ui.mjs` | Menu, rumah demo, simpan, muat ulang, ekspor dan impor |
| `node scripts/qa/kota.mjs` | Mode Kota: ganti mode, jalan, zona, bangunan, warga membangun, karier, simpan dan muat |
| `node scripts/qa/kota-ui-asli.mjs 4` | Semua panel Mode Kota pada kota contoh |
| `node scripts/qa/kota-online.mjs` | Dua browser di satu kota lewat server lokal (perlu `npm run server:build`) |
| `node scripts/qa/kota-era.mjs 0 1 2 3 4` | Gambar tiap era pada ketiga mode, beserta FPS |
| `node scripts/qa/kota-fps.mjs 0,2,4 city,live` | FPS tiap era, menunggu GPU dingin lebih dulu |
| `node scripts/qa/kota-rel.mjs 4` | Kereta, MRT, perlintasan, bus di halte, warga naik, dan alat rel |
| `node scripts/qa/sentuh.mjs` | Layar sentuh berukuran ponsel: geser, cubit, puntir, menggambar, tuas jalan |
| `node scripts/qa/pc.mjs <Griya.exe>` | Aplikasi PC: buka, main, simpan, tutup, lanjutkan, tanpa internet |
| `node scripts/qa/luring.mjs` | Versi web tanpa internet, dengan server yang benar-benar dimatikan |
| `node scripts/qa/pulih.mjs low` | Gambar kembali setelah konteks grafis hilang |
| `node scripts/qa/aksesori.mjs` | Aksesori kerja pada tokoh |
| `node scripts/qa/kota-bagian.mjs 4 city` | Draw call dan segitiga tiap bagian adegan |
| `node scripts/qa/aset.mjs` | Setiap GLB dimuat di game, komponen dibeli lewat katalog |
| `node scripts/qa/karakter.mjs` | Sepuluh karakter: klip lengkap dan pakaian tampil di game |
| `node scripts/qa/demo.mjs` | Membuat ulang save demo, blueprint, dan denah contoh |
| `node scripts/qa/perf.mjs rumah_awal low,medium` | FPS, waktu CPU/GPU, draw call per tingkat mutu; `--adaptif` untuk resolusi dinamis |
| `node scripts/qa/profil.mjs rumah_awal low` | Segitiga per kelompok adegan dan fungsi termahal |

Skrip `scripts/qa` membutuhkan `npm run dev` yang sedang berjalan dan Microsoft Edge atau Chrome. Foto dan angka hasilnya masuk ke `docs/qa`. Untuk menguji build produksi, isi `GRIYA_URL`:

```powershell
$env:GRIYA_URL = 'http://localhost:4173/'; node scripts/qa/live.mjs
```

## Membuat ulang aset

Butuh Blender 5.x. Bila tidak terpasang di lokasi baku, isi variabel `BLENDER_EXE`.

`scripts/heavy.ps1` mengantrekan proses berat supaya komputer dengan RAM 8 GB tidak kewalahan. Paket yang tersedia: `architecture`, `living`, `bedroom`, `kitchen`, `bathroom`, `outdoor`, `environment`, `city`, `vehicle`, `wearable`.

Satu paket penuh:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 blender living
```

Beberapa aset saja, dengan lembar pratinjau:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 blender living --only sofa_jati_3,rak_buku --sheet cek
```

Tekstur PBR:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 blender-script scripts/blender/make_textures.py
```

Setelah aset berubah, susun ulang katalog lalu periksa:

```powershell
npm run manifest
```

```powershell
npm run assets:validate
```

Memastikan semua master `.blend` masih bisa dibuka dan diedit:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 blender-script scripts/blender/reopen_check.py
```

Mengunci master yang sudah lolos, supaya pembuatan berikutnya menghasilkan revisi `<id>.v002.blend`:

```powershell
node scripts/approve-assets.mjs
```

Membuat ulang LOD tanpa render: `scripts/blender/relod.py <paket>`. Karakter dibuat oleh `scripts/blender/character/build_characters.py`.

Repositori ini menyimpan salinan master `.blend` yang folder penggunanya disamarkan (`scripts/git/samarkan.mjs`), jadi sidiknya berbeda dari `assets/metadata/master-sha256.json`, yang mencatat berkas aslinya. Lembar `assets/previews/` tidak ikut karena bisa dibuat ulang.

Aset baru ditambahkan sebagai fungsi di `scripts/blender/packs/<paket>.py`; contohnya ada di `_contoh.py`. Master yang tercatat di `assets/metadata/approved.json` tidak pernah ditimpa.

## Struktur

```
assets/
  source-blender/   master .blend per paket
  game-glb/         GLB siap pakai, LOD0 sampai LOD2
  textures/         tekstur PBR bersama: color, normal, orm
  thumbnails/       gambar katalog
  previews/         lembar pratinjau banyak sudut
  metadata/         data tiap aset dan manifest.json (sumber katalog game)
  saves/            save demo, blueprint rumah contoh, dan lima kota contoh
scripts/
  blender/          pembuat aset, tekstur, dan karakter
  qa/               uji otomatis di browser
src/
  engine/           renderer, kamera, langit, cuaca, pemuat aset, lingkungan
  building/         dokumen rumah, mesh, alat bangun, validasi, utilitas, denah
  characters/       navigasi, animasi, pengarah gerak
  simulation/       kebutuhan, pekerjaan, ekonomi, hubungan, simpanan
  city/             Mode Kota: simulasi, katalog, profesi, tokoh, rumah warga, gambar kota
  net/              klien main bersama
  ui/               antarmuka
server/             server main bersama
desktop/            kemasan PC (Electron)
mobile/             kemasan Android (Capacitor)
web/                manifes, ikon, dan pekerja luring versi web
tests/              tes unit
docs/               kontrak teknis, denah contoh, bukti QA
```

Daftar aset: [docs/ASET.md](docs/ASET.md). Hasil uji: [docs/QA.md](docs/QA.md). Performa: [docs/PERFORMA.md](docs/PERFORMA.md).

`src/contracts.ts` memuat semua tipe yang dipakai bersama. Aturan koordinat, satuan, dan penamaan ada di [docs/KONTRAK.md](docs/KONTRAK.md).

## Kontrol

| Tombol | Fungsi |
|---|---|
| `B` / `H` / `K` | Mode Bangun / Hidup / Kota (`B` bolak-balik Bangun dan Hidup) |
| `O` / `P` / `J` | Kamera 3D / denah / jalan kaki |
| `W A S D` | Geser kamera, atau berjalan |
| Klik kanan + tarik | Putar kamera |
| Roda mouse | Perbesar dan perkecil |
| `T` | Dinding utuh, terpotong, atau turun |
| `PgUp` / `PgDn` | Ganti lantai |
| `Ctrl+Z` / `Ctrl+Y` | Urungkan / ulangi |
| `Ctrl+D` / `Del` | Gandakan / hapus |
| `Spasi`, `1`, `2`, `3` | Jeda dan kecepatan waktu (di Mode Kota: `Spasi`, `,` dan `.`) |
| `1`–`8`, `V`, `X`, `L`, `R` di Mode Kota | Kelompok alat, pilih, gusur, lapisan peta, putar bangunan |
| `Ctrl+S` | Simpan |
| `F1` | Semua pintasan |

Di layar sentuh: satu jari menggeser kamera atau menggerakkan alat yang sedang dipakai, dua jari mencubit untuk zoom, memuntir untuk memutar, dan menyeret untuk memiringkan. Tombol Putar, Selesai, dan Batal muncul saat dibutuhkan, dan tuas jalan muncul di kamera jalan kaki.

## Simpanan dan ekspor

Permainan disimpan di IndexedDB perangkat, termasuk kotanya. Simpanan sebelum versi 0.3 tetap bisa dibuka dan mendapat kota baru. Dari menu, simpanan dapat diekspor dan diimpor sebagai JSON, rumah dapat disimpan sebagai blueprint, dan denah berukuran dapat diekspor ke SVG atau PNG.
