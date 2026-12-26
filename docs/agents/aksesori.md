# Aksesori tokoh: titik pasang

Aset: pack `wearable` (35 buah, `scripts/blender/packs/wearable.py`). Data: `assets/metadata/wearable-mounts.json`, dihitung oleh `node scripts/blender/wearable-mounts.mjs` dari node tulang, inverseBind, dan permukaan mesh GLB karakter. **Jalankan skrip itu lagi setiap GLB karakter dibangun ulang.** Tambahkan `--lapor` untuk mencetak ukurannya.

Semua angka ruang three.js (Y ke atas, depan +Z, kiri tokoh +X), dalam ruang lokal tulang.

## Cara memasang

```ts
object.position.fromArray(m.pos); object.quaternion.fromArray(m.quat); object.scale.setScalar(m.scale);
tulang.add(object);   // tulang = getObjectByName(m.bone) pada klon karakter
```

Origin aset adalah titik pasangnya, jadi tidak perlu geseran lain.

| Kategori | Tulang | Origin aset |
|---|---|---|
| `kepala` | `head` | puncak rongga topi |
| `wajah` | `head` | tengah kedua mata |
| `tangan` | `hand_R` | titik genggam; gagang memanjang pada sumbu depan-belakang, tas menggantung ke bawah |
| `punggung` | `chest` | permukaan punggung setinggi tulang `chest`; tali melingkar ke depan |
| `dada` | `chest` | permukaan dada depan, 0,10 m di atas tulang `chest` |

## Angka dua tokoh dewasa

| Karakter | Kategori | Tulang | pos (x, y, z) | quat (x, y, z, w) | scale |
|---|---|---|---|---|---|
| `warga_dewasa_pria` | kepala | `head` | 0, 0.1831, 0.00298 | 0, 0, 0, 1 | 1 |
| | wajah | `head` | 0, 0.04719, 0.0909 | 0, 0, 0, 1 | 1 |
| | tangan | `hand_R` | -0.02172, 0.09979, -0.01199 | -0.013033, -0.048347, -0.964322, 0.259955 | 1 |
| | punggung | `chest` | 0, 0.00701, -0.10639 | 0.032868, 0, 0, 0.99946 | 1 |
| | dada | `chest` | 0, 0.09107, 0.13886 | 0.02263, 0, 0, 0.999744 | 1 |
| `warga_dewasa_wanita` | kepala | `head` | 0, 0.1743, 0.00064 | 0, 0, 0, 1 | 0.951 |
| | wajah | `head` | 0, 0.04489, 0.08702 | 0, 0, 0, 1 | 0.951 |
| | tangan | `hand_R` | -0.01938, 0.08903, -0.01069 | -0.013033, -0.048347, -0.964322, 0.259955 | 0.8922 |
| | punggung | `chest` | 0, 0.00665, -0.09388 | 0.035356, 0, 0, 0.999375 | 0.9856 |
| | dada | `chest` | 0, 0.0883, 0.14837 | 0.035356, 0, 0, 0.999375 | 0.9856 |

Delapan karakter lain ada di berkas JSON. Bila tabel ini berbeda dari JSON, JSON yang berlaku.

## Yang perlu diketahui runtime

- **Benda di tangan: pakai `quatIdle`, bukan `quat`, bila tokoh memainkan klip.** `quat` membuat benda tegak pada pose istirahat, tetapi pada pose itu lengan terbuka. Saat `idle` lengan turun, sehingga benda miring 18 sampai 28 derajat dan tas menembus paha. `tangan.quatIdle` membuat benda tegak pada klip `idle`; `pos` dan `scale` sama. Contoh: `m.quatIdle ?? m.quat`.
- `kepala.pos` sudah dinaikkan 1,6 cm dari puncak tengkorak untuk tebal rambut. Topi pas dengan `pendek`, `cepak`, `tipis`, `sebahu`, `bob`, dan `hijab`. Sembunyikan `peci` saat memakai topi. `sanggul`, `ekor_kuda`, dan `kuncir_dua` menonjol di luar topi.
- `dada` dimiringkan sesuai perut (sampai 20 derajat pada `warga_paruhbaya_pria`) supaya dasi dan kalung tidak tenggelam.
- `scale` mengikuti lebar kepala, panjang telapak, atau badan tiap karakter terhadap `warga_dewasa_pria`.
- Selempang, tali tas, dan stetoskop kaku; pada gerakan besar (jongkok, tidur) dapat menembus baju.
- Jari tidak mengepal, jadi gagang tampak menempel di telapak.
