# Mengemas Griya

Ketiga versi memakai isi yang sama: folder `dist/` hasil `npm run build`.

## Lewat GitHub

`.github/workflows/kemas.yml` berjalan di server GitHub:

- setiap unggahan ke `main` menjalankan tes lalu memperbarui versi web di GitHub Pages;
- tombol **Run workflow** di tab Actions juga membuat `.exe` dan `.apk` percobaan sebagai artifact.

Berkas di halaman Releases dibuat di komputer pemilik dengan perintah di bawah, supaya APK selalu memakai kunci tanda tangan yang sama.

## PC Windows

```powershell
npm run build
```

```powershell
npm --prefix desktop ci
```

```powershell
npm --prefix desktop run dist
```

Hasilnya di `desktop/keluaran/`: `Griya-Pasang-*.exe` (dipasang, membuat pintasan) dan `Griya-Portabel-*.exe` (langsung jalan). Game dibaca dari berkas lokal lewat alamat `griya://game`, jadi tidak butuh internet. `F11` untuk layar penuh.

Berkas `.exe` ini belum ditandatangani dengan sertifikat berbayar, jadi Windows SmartScreen bisa menampilkan peringatan "penerbit tidak dikenal" saat pertama dibuka.

## Android

Butuh Node.js 24, JDK 21, dan Android SDK (`ANDROID_HOME`: platform 37, build-tools 37). Di Windows, taruh proyeknya di folder beralamat pendek; Gradle gagal pada alamat lebih dari 260 huruf.

```powershell
npm --prefix mobile ci
```

```powershell
npm --prefix mobile run apk
```

Hasilnya `mobile/android/app/build/outputs/apk/release/app-release.apk`. Di ponsel, izinkan pemasangan dari sumber ini lalu buka berkasnya.

**Kunci tanda tangan.** Android hanya mau memperbarui aplikasi yang ditandatangani kunci yang sama. Isi `GRIYA_KEYSTORE` (letak berkas `.jks`) dan `GRIYA_SANDI` sebelum membangun; tanpa keduanya APK memakai kunci uji. Di GitHub, simpan sebagai rahasia repositori `GRIYA_KEYSTORE` (isi berkas dalam base64) dan `GRIYA_SANDI`. Kunci tidak pernah masuk ke repositori, jadi simpan cadangannya sendiri.

## Web

Isi `dist/` bisa ditaruh di hosting statis mana pun yang memakai HTTPS. `sw.js` menyimpan berkas yang pernah dibuka; tombol **Simpan untuk main tanpa internet** di Pengaturan menyimpan seluruhnya.

## Ikon

```powershell
node scripts/build-icons.mjs
```
