# Karakter: konvensi GLB, material, rig, dan klip

Sumber: `scripts/blender/character/*.py`. Keluaran per karakter: `assets/game-glb/character/<id>.glb`.
Bangun satu karakter per proses (`--only <id>`). Lembar periksa dibuat dari `.blend` tersimpan dengan `--render-only`, dan mesh tertentu diuji dengan `--parts`; lihat awal `build_characters.py`.
Semua koordinat di dokumen ini adalah koordinat runtime (Y atas, karakter menghadap +Z, kiri karakter = +X).

## Mesh

Node akar bernama `<id>` berisi tulang `hips` dan mesh-mesh ber-skin. Semua mesh memakai skeleton yang sama.

| Node | Isi | Aturan tampil |
|---|---|---|
| `BODY` | kepala, leher, lengan, tangan, kaki, mata, alis | selalu |
| `HAIR_<gaya>` | rambut / penutup kepala | tepat satu (`look.hair`) |
| `TOP_<gaya>` | atasan | tepat satu (`look.top`) |
| `BOTTOM_<gaya>` | bawahan, termasuk kulit tungkai yang terlihat | tepat satu (`look.bottom`) |
| `SHOES_<gaya>` | alas kaki | satu, atau tidak ada (telanjang kaki, mis. tidur dan mandi) |

- `<gaya>` = isi `look.hair`, `look.top`, `look.bottom`. Daftarnya ada di metadata `rig.styles`. Bila gaya tidak dikenal, pakai yang pertama.
- **Satu node dapat berisi beberapa material.** GLTFLoader membuatnya menjadi `Group` dengan nama node itu berisi beberapa `SkinnedMesh`. Atur `visible` pada node, bukan pada mesh.
- `BODY` tidak punya badan di bawah pakaian (muka tertutup dibuang agar tidak menembus). Jangan tampilkan tanpa TOP dan BOTTOM.
- Kloning harus dengan `SkeletonUtils.clone`. Bounding box mesh berada pada pose awal, jadi matikan `frustumCulled` atau perbesar bounding sphere.
- Alas kaki setebal 0,012 m. Tanpa alas kaki, turunkan karakter 0,012 m supaya telapak menyentuh lantai.

Gaya pertama di tiap kolom adalah bawaannya. Sumber yang berlaku tetap `rig.styles` dan `rig.defaults` di metadata.

| id | hair | top | bottom | shoes |
|---|---|---|---|---|
| `warga_dewasa_pria` | `belah_samping`, `pendek`, `peci` | `kaos`, `kemeja_batik` | `celana_panjang`, `celana_pendek`, `sarung` | `sandal_jepit`, `sepatu` |
| `warga_dewasa_wanita` | `sebahu`, `sanggul`, `hijab` | `blus`, `kaos`, `tunik` | `rok`, `celana_panjang`, `sarung` | `sandal_jepit`, `sepatu` |
| `warga_lansia_pria` | `tipis`, `peci` | `kemeja_batik`, `kaos` | `sarung`, `celana_panjang` | `sandal_jepit`, `sepatu` |
| `warga_lansia_wanita` | `sanggul`, `hijab` | `kebaya`, `blus`, `kaos` | `sarung`, `rok` | `sandal_jepit`, `sepatu` |
| `warga_paruhbaya_pria` | `pendek`, `peci` | `kemeja`, `kaos` | `celana_panjang`, `sarung`, `celana_pendek` | `sandal_jepit`, `sepatu` |
| `warga_paruhbaya_wanita` | `sanggul`, `hijab` | `daster`, `blus`, `tunik` | `celana_pendek`, `rok`, `celana_panjang` | `sandal_jepit`, `sepatu` |
| `warga_remaja_pria` | `poni`, `pendek` | `kaos`, `kemeja` | `celana_panjang`, `celana_pendek`, `sarung` | `sepatu`, `sandal_jepit` |
| `warga_remaja_wanita` | `ekor_kuda`, `sebahu`, `hijab` | `kaos`, `blus`, `tunik` | `celana_panjang`, `rok` | `sepatu`, `sandal_jepit` |
| `warga_anak_pria` | `cepak`, `poni` | `seragam_sd`, `kaos` | `celana_sd`, `celana_pendek`, `celana_panjang` | `sepatu`, `sandal_jepit` |
| `warga_anak_wanita` | `kuncir_dua`, `bob` | `seragam_sd`, `kaos`, `blus` | `rok_sd`, `rok`, `celana_panjang` | `sepatu`, `sandal_jepit` |

- `daster` adalah terusan sampai betis. Pasangkan dengan `celana_pendek` (tersembunyi di dalam, membawa kulit betis), bukan dengan `rok` atau `celana_panjang`.
- `seragam_sd` dipasangkan dengan `celana_sd` atau `rok_sd`.

## Material

| Nama | Warna dari | Keterangan |
|---|---|---|
| `C_skin` | `look.skin` | ada juga di BOTTOM (betis) |
| `C_hair` | `look.hairColor` | rambut dan alis |
| `C_top` | `look.topColor` | |
| `C_bottom` | `look.bottomColor` | |
| `C_shoes` | bebas | bawaan cokelat tua |
| `C_eye` | bebas | iris, bawaan cokelat |
| `C_white` | jangan diubah | putih mata |
| `C_lip` | turunan `look.skin` | saran: kulit dicampur 35% `#a8404a` |
| `C_dark` | jangan diubah | pupil, bulu mata |
| `C_seragam` | jangan diubah | putih seragam SD, tidak mengikuti `look.topColor` |
| `C_merah` | jangan diubah | merah dasi, celana, dan rok SD, tidak mengikuti `look.bottomColor` |
| `C_headwear` | bebas | hijab dan peci, supaya alis tidak ikut berubah warna |

Cara mewarnai: **klon material dari GLB lalu `material.color.set(...)`**. Jangan membuat material baru, karena vertex color (bayangan lekuk, rona) dan `map` (motif batik, kotak sarung; skala abu-abu, dikalikan warna) ikut hilang.

## Skeleton `griya_humanoid_v1`

`hips > spine > chest > neck > head`; `chest > clavicle_L > upper_arm_L > forearm_L > hand_L > {thumb_01_L > thumb_02_L, index_01_L > index_02_L, fingers_01_L > fingers_02_L}`; `hips > thigh_L > shin_L > foot_L > toe_L`; sama untuk `_R`. Total 33 tulang, maksimal 4 pengaruh per vertex.

Nama dan orientasi tulang sama untuk semua karakter. Tiap GLB membawa klip yang dihitung untuk ukuran tubuhnya sendiri, jadi pakai klip dari GLB karakter itu. Memakai klip karakter lain bisa, tetapi kaki akan sedikit meluncur.
Benda yang dipegang ditempel ke `hand_R` / `hand_L`.

## Klip

30 fps, di tempat (akar tidak bergerak), **semuanya loop mulus** (frame akhir = frame awal). Pakai `LoopRepeat` dan crossfade 0,2 sampai 0,3 detik.

| Klip | Sikap | Origin node |
|---|---|---|
| `idle`, `talk` | berdiri | lantai, di antara telapak |
| `walk` | maju +Z, kecepatan natural `rig.speeds.walk` (0,80 sampai 1,35 m/s) | sama |
| `run` | maju +Z, kecepatan natural `rig.speeds.run` (1,7 sampai 3,0 m/s) | sama |
| `cook` | berdiri, tangan di atas kompor (0,85 sampai 1,0 m), 0,35 m di depan badan | sama |
| `use` | berdiri, kedua tangan bekerja setinggi 1,0 sampai 1,1 m | sama |
| `shower`, `sweep` | berdiri | sama |
| `open_door` | berdiri, tangan kanan meraih gagang 1,0 m, mendorong, kembali | sama |
| `squat` | jongkok, telapak rata | lantai, di antara telapak |
| `sit` | duduk tegak, tangan di paha | **lantai, tepat di bawah pinggul** |
| `sit_idle` | duduk bersandar santai | sama dengan `sit` |
| `eat` | duduk, menyuap dengan tangan kanan, meja 0,75 m | sama dengan `sit` |
| `work` | duduk, mengetik, meja 0,75 m | sama dengan `sit` |
| `pray` | duduk di lantai, tangan menengadah | lantai, di bawah pinggul |
| `sleep` | telentang | tengah badan, permukaan kasur |

Kecepatan kaki: `action.timeScale = kecepatanNyata / rig.speeds.walk` (atau `run`). Kecepatan natural berbeda untuk tiap karakter (langkah lansia dan anak lebih pendek), jadi selalu baca dari metadata.

### Offset duduk dan tidur

- **Duduk**: permukaan jok berada di y = 0,45 di atas origin node. Titik interaksi `sit` ada di permukaan jok, jadi
  `node.position = titik - (0, 0.45, 0)`, `rotation.y = facing`. Untuk jok yang tingginya bukan 0,45 m, telapak kaki ikut naik/turun beberapa cm. Tinggi jok sama untuk semua karakter; kaki anak menggantung.
- **Tidur**: permukaan kasur di y = 0, badan sepanjang sumbu Z, **kepala ke -Z**, kaki ke +Z, wajah ke atas. Titik interaksi `lie` = tengah badan di atas kasur, jadi `node.position = titik`. Sembunyikan `SHOES_`.
- Tidak ada klip peralihan duduk/tidur; pindahkan node dan crossfade bersamaan (sekitar 0,4 detik).

## LOD1

Berkas terpisah `assets/game-glb/character/<id>_lod1.glb` (jalurnya di `rig.lod1`, jumlah segitiga di `lods`), untuk jarak lebih dari 12 m. Dua karakter dewasa belum punya.

- Isi: skeleton yang sama tanpa klip, dan node `BODY_LOD1`, `HAIR_<gaya>_LOD1`, `TOP_<gaya>_LOD1`, `BOTTOM_<gaya>_LOD1`, `SHOES_<gaya>_LOD1`. Nama material sama.
- Dipisah karena GLB utama sudah dekat batas 25k segitiga dan animator akan menampilkan `BODY_LOD1` bersama `BODY`.
- **Runtime belum memakainya.** Cara memasang: muat GLB LOD1, lalu `mesh.bind(skeletonUtama, mesh.bindMatrix)` untuk tiap `SkinnedMesh` setelah tulangnya dicocokkan menurut nama, dan tukar `visible` menurut jarak.

## Metadata

`assets/metadata/character/<id>.json` mengikuti `AssetMeta`, dengan tambahan di `rig`:

```json
"rig": {
  "skeleton": "griya_humanoid_v1",
  "clips": ["idle", "..."],
  "speeds": { "walk": 1.3, "run": 2.8 },
  "durations": { "idle": 4.0 },
  "seatHeight": 0.45,
  "soleHeight": 0.012,
  "styles": { "hair": ["..."], "top": ["..."], "bottom": ["..."], "shoes": ["..."] },
  "defaults": { "hair": "...", "top": "...", "bottom": "...", "shoes": "...", "skin": "#...", "hairColor": "#...", "topColor": "#...", "bottomColor": "#..." }
}
```
