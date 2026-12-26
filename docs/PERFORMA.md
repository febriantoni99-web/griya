# Laporan performa Griya

## Versi 0.4: dengan kereta dan halte (26 Desember 2026)

Cara ukur sama dengan versi 0.3: Medium, 1920×1080, resolusi dinamis, GPU mulai 76 °C dan mencapai 93 °C.

| Era | Mode | FPS | 95% frame di bawah | Waktu GPU | Waktu CPU | Skala resolusi | Draw call |
|---|---|---:|---:|---:|---:|---:|---:|
| Metropolitan | Kota | 49,9 | 33,4 ms | 18,6 ms | 4,2 ms | 0,65 | 63 |
| Metropolitan | Hidup | 53,5 | 33,3 ms | 21,6 ms | 48,7 ms | 0,7 | 377 |

Target 60 FPS tetap belum tercapai di Metropolitan. Kota contohnya dibuat ulang untuk versi ini, jadi angkanya tidak persis sebanding dengan tabel 0.3. Ponsel Android sungguhan belum pernah diukur; emulator (3-13 FPS) menggambar dengan CPU, jadi angkanya tidak mewakili ponsel.

## Versi 0.3: Mode Kota (26 Desember 2026)

Laptop i5-8300H, RAM 7,8 GB, GTX 1050 4 GB. Mutu Medium, 1920×1080, resolusi dinamis menyala seperti yang dialami pemain. Sebelum tiap pengukuran skrip menunggu GPU turun ke 76–77 °C.

| Era | Mode | FPS | 95% frame di bawah | Waktu GPU | Waktu CPU | Skala resolusi | Draw call | Bangunan | Kendaraan |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Kampung | Kota | 60 | 16,8 ms | 12 ms | 2,8 ms | 1 | 47 | 48 | 6 |
| Kampung | Hidup | 58,4 | 16,8 ms | 14,2 ms | 10,5 ms | 1 | 324 | 48 | 5 |
| Kota Kecil | Kota | 56,7 | 16,8 ms | 17,3 ms | 2,8 ms | 1 | 56 | 221 | 52 |
| Kota Kecil | Hidup | 59,4 | 16,8 ms | 15,2 ms | 12,1 ms | 1 | 382 | 221 | 33 |
| Metropolitan | Kota | 52,9 | 33,3 ms | 18 ms | 3,9 ms | 0,6 | 80 | 583 | 220 |
| Metropolitan | Hidup | 44,7 | 49,9 ms | 11,6 ms | 12,4 ms | 0,75 | 381 | 583 | 116 |

- Target 60 FPS tercapai penuh di Kampung, hampir tercapai di Kota Kecil, dan **belum tercapai di Metropolitan**.
- GPU mencapai 92–93 °C selama pengukuran sembilan detik itu, dan kecepatannya turun dari 1.911 ke 1.250–1.600 MHz. Bermain lama akan lebih lambat dari tabel ini: pada pengukuran saat laptop sudah 90 °C, Mode Kota berada di 28–45 FPS.
- Mutu Low, High, dan Ultra belum diukur untuk Mode Kota.
- Mode Bangun tidak diukur terpisah pada versi ini.

**Yang paling berpengaruh:** dari kamera kota yang jauh, rumah pemain dan kampung lama digambar ringkas dalam dua draw call. Pada Metropolitan, draw call turun dari 515 ke 86 dan waktu CPU dari 42 ke 13 ms, keduanya diukur saat GPU 91–93 °C.

Kota digambar dengan satu material dan `BatchedMesh`: seluruh bangunan, tanah, pohon, dan kendaraan Metropolitan hanya butuh sekitar 60 draw call.

Mengulang: `node scripts/qa/kota-fps.mjs 0,2,4 city,live medium 76`. Data mentah: `docs/qa/perf-kota-dingin.json` (kolom segitiga di sana hanya menghitung bagian kota).

---

# Versi 0.2: rumah dan kehidupan

Diukur 25 Desember 2026 dengan `scripts/qa/perf.mjs` pada build produksi.

- Laptop: Intel i5-8300H, RAM 7,8 GB, NVIDIA GTX 1050 4 GB
- Adegan: `rumah_awal` beserta lingkungannya, 1920×1080, Mode Hidup berjalan
- Batas atas 60 FPS (vsync). "Potongan" berarti dinding dipotong, "utuh" berarti seluruh rumah dengan atap.

Target 60 FPS tercapai pada mutu Medium, yaitu mutu yang dipilih otomatis untuk GPU ini, selama laptop tidak kepanasan. **FPS tidak bertahan saat GPU mencapai 93 °C.**

## Resolusi penuh, resolusi dinamis dimatikan

| Mutu | Potongan | Utuh | Waktu GPU | Draw call | Segitiga | Catatan |
|---|---:|---:|---:|---:|---:|---|
| Low | 59 | 59 | 7,5–8,3 ms | 283–295 | 0,9 juta | Pengukuran saat mesin senggang |
| Medium | 59,5 | 60 | 11,3–12,7 ms | 316–382 | 1,0–1,5 juta | GPU 1.430–1.632 MHz |
| High | 12,7 | 32,9 | 20,8–21,7 ms | 325–385 | 1,1–1,6 juta | GPU melambat ke 1.063–1.354 MHz, CPU mesin 79–99% sibuk |
| Ultra | 26,2 | 23,4 | 34,5–35 ms | 388–403 | 1,6–1,7 juta | GPU melambat ke 987–1.139 MHz |

Pada putaran yang sama dengan High dan Ultra, Low sempat terukur 26,2 (potongan) dan 56,7 FPS (utuh). High dan Ultra karena itu perlu diukur ulang pada komputer yang dingin. Waktu GPU-nya tetap menunjukkan keduanya tidak akan mencapai 60 FPS di GTX 1050 pada resolusi penuh.

## Resolusi dinamis menyala, seperti yang dialami pemain

GPU sudah 92–93 °C sepanjang pengukuran ini.

| Mutu | Potongan | Utuh | Skala resolusi | Kecepatan GPU |
|---|---:|---:|---:|---:|
| Low | 53,7 | 43,3 | 1 lalu 0,55 | 480–898 MHz |
| High | 58,6 | 55,2 | 0,75 lalu 0,65 | 961–1.012 MHz |
| Medium, menit pertama | 47,7–55,8 | | 0,75 lalu 0,6 | 721–1.290 MHz |
| Medium, sesudahnya | 28,2–37,4 | | 0,6 | 177–1.189 MHz |

Kecepatan penuh GPU ini 1.911 MHz. Penurunannya berasal dari pembatasan panas laptop, bukan dari isi adegan: jumlah draw call dan segitiga tidak bertambah selama pengukuran.

## Optimasi yang sudah dilakukan

- Rumah tetangga jauh dilebur menjadi satu geometri sederhana.
- Material dipisah per jenis mesh supaya shader tidak dipilih ulang tiap frame.
- Bayangan digambar ulang tiap dua frame pada Low, Medium, dan High.
- LOD0–2 untuk benda, instancing, dan resolusi dinamis.

Pengaruh pembaruan bayangan tiap dua frame belum bisa dipisahkan dari pengaruh panas.

## Mengulang pengukuran

```powershell
$env:GRIYA_URL = 'http://localhost:4173/'
node scripts/qa/perf.mjs rumah_awal low,medium,high,ultra
node scripts/qa/perf.mjs rumah_awal medium --adaptif
```

Skrip menolak mengukur bila CPU di atas 35% atau GPU di atas 76 °C. Data mentah ada di `docs/qa/perf-*.json`.
