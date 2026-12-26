# Main bersama

Beberapa pemain bisa menjalankan satu kota yang sama lewat server kecil yang ikut di proyek ini. Server menyajikan game dan menjalankan main bersama pada alamat dan port yang sama.

**Belum dipasang di internet.** Yang sudah diuji hanya server di komputer ini (127.0.0.1). Cara di bawah untuk jaringan rumah, VPS, dan Docker belum pernah dicoba di perangkat sungguhan.

## Menyiapkan

```powershell
npm run build
```

```powershell
npm run server:build
```

```powershell
npm run server
```

Buka <http://localhost:8080>. Hentikan server dengan Ctrl+C; semua ruang disimpan dulu.

## Bermain

1. Satu pemain membuat ruang. Kotanya dikirim ke server dan ia menjadi pemimpin.
2. Ia membagikan kode ruang (6 huruf) kepada teman.
3. Teman membuka alamat server yang sama, lalu bergabung dengan kode itu.

- Hanya pemimpin yang bisa mengubah kecepatan waktu. Aturan lain (siapa boleh membangun, mengubah pajak, dan seterusnya) ditentukan simulasi kota dan diperiksa di server.
- Kota milik sendiri disisihkan selama bermain bersama dan kembali saat keluar. Perubahan di kota bersama tidak ikut masuk ke kota sendiri.
- Bila sambungan putus, game menyambung ulang sendiri selama 5 menit. Setelah itu pemain kembali ke kotanya sendiri dan bisa bergabung lagi dengan kode yang sama.
- Identitas pemain (karier, usaha) disimpan sebagai token di browser. Browser lain atau data browser yang dihapus berarti pemain baru.
- Bila pemimpin pergi lebih dari 60 detik, jabatan pindah ke pemain hadir dengan reputasi tertinggi. Jabatan tidak otomatis kembali.
- Kode ruang adalah satu-satunya kunci: siapa pun yang tahu kode dan alamat server bisa masuk.

## Satu jaringan rumah

1. Jalankan server di satu komputer.
2. Cari alamat IP lokalnya dengan `ipconfig` (baris IPv4 Address, misalnya `192.168.1.5`).
3. Dari perangkat lain di jaringan yang sama, buka `http://192.168.1.5:8080`.

Windows biasanya bertanya apakah Node.js boleh menerima sambungan. Izinkan hanya untuk **jaringan privat**, dan putuskan sendiri; proyek ini tidak mengubah firewall. Tanpa izin itu perangkat lain tidak bisa masuk. Jangan meneruskan port router ke komputer rumah; untuk bermain lewat internet pakai cara berikut.

## Internet

Butuh VPS atau penyedia aplikasi yang mendukung **WebSocket** dan **penyimpanan tetap**. Hosting statis saja tidak cukup. Jalankan satu proses saja: ruang disimpan di memori proses itu, jadi tidak bisa dibagi ke beberapa salinan server.

Dengan Docker:

```sh
docker build -t griya .
docker run -d --name griya --restart unless-stopped --stop-timeout 30 -p 127.0.0.1:8080:8080 -v griya-data:/data griya
```

Tanpa Docker: bangun di komputer sendiri, salin `dist/` dan `dist-server/` ke server, lalu jalankan `node dist-server/server.mjs` lewat pengelola layanan seperti systemd. `node_modules` tidak diperlukan.

Server ini tidak mengurus HTTPS. Pasang proksi di depannya supaya halaman memakai `https://` dan main bersama memakai `wss://`. Contoh Caddy, yang mengurus sertifikat sendiri:

```
kota.contoh.id {
    reverse_proxy 127.0.0.1:8080
}
```

Contoh nginx (di dalam blok `server` yang sudah memakai HTTPS):

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 120s;
}
```

Header `Host` harus diteruskan apa adanya karena server mencocokkannya dengan asal halaman. Bila tidak bisa, isi `ALLOWED_ORIGINS`.

Periksa server dengan membuka `/healthz`; jawabannya berisi jumlah ruang dan pemain.

## Variabel

| Nama | Bawaan | Isi |
|---|---|---|
| `PORT` | `8080` | Port HTTP dan WebSocket |
| `HOST` | semua antarmuka | Alamat yang didengarkan. `127.0.0.1` = hanya komputer ini |
| `DATA_DIR` | `server/data` | Folder simpanan ruang |
| `DIST_DIR` | `dist` | Folder game yang sudah dibangun |
| `ALLOWED_ORIGINS` | kosong | Asal halaman tambahan, dipisah koma, misalnya `http://localhost:5173`. `*` menerima semua |

Contoh di PowerShell: `$env:PORT = '9000'; npm run server`

## Data dan cadangan

- Setiap ruang adalah satu berkas `<KODE>.json` di `DATA_DIR`. Ditulis saat ruang dibuat, tiap menit bila berubah, saat ruang kosong, dan saat server dihentikan dengan benar.
- Bila server mati mendadak, kemajuan paling banyak satu menit terakhir hilang.
- Untuk mencadangkan, salin isi folder itu. Untuk memulihkan, hentikan server, kembalikan berkasnya, lalu jalankan lagi.
- Ruang kosong keluar dari memori setelah 5 menit, tetapi berkasnya tidak pernah dihapus otomatis. Hapus sendiri yang tidak dipakai; server menolak ruang baru setelah ada 500 berkas.
- Berkas berisi nama pemain dan sidik token (bukan tokennya). Obrolan tidak disimpan.

## Batas

- 16 pemain per ruang, 50 ruang aktif, 1.000 sambungan.
- Kota yang dikirim paling besar 12 MB, pesan lain 64 KB, 20 pesan per detik per pemain.
- Pembuatan ruang 10 kali dan kode salah 20 kali per menit per alamat. Di belakang proksi semua pemain tampak beralamat sama, jadi batas ini dipakai bersama.
- Kemampuan 50 ruang penuh belum diukur. Satu proses menjalankan semua kota secara bergantian, jadi server kecil mungkin hanya kuat untuk beberapa kota besar.

## Cara kerja

Server dan semua pemain menjalankan simulasi yang sama. Perintah pemain diperiksa server, lalu disiarkan bersama nomor langkah (`step`); klien menjalankan perintah itu dan maju ke langkah yang sama. Setiap 288 langkah (satu hari game) klien mengirim tanda periksa. Bila berbeda, server mengirim keadaan kota utuh (`resync`).

Berkas: `src/net/protocol.ts` (pesan dan pemeriksaan), `src/net/client.ts`, `server/ws.ts` (WebSocket), `server/rooms.ts` (ruang), `server/server.ts` (HTTP). Tes: `tests/net.test.ts`.
