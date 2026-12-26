# Griya: desain, arsitektur, dan kontrak kerja

Griya adalah simulator kehidupan dan pembangun rumah 3D orisinal bernuansa Indonesia. Teks game berbahasa Indonesia, mata uang Rupiah. Tidak memakai aset, karakter, UI, istilah, atau merek game/produk lain. Tidak ada audio.

Arah visual: *stylized realistic*, bersih, warna natural, cahaya tropis hangat. Bentuk nyata dengan bevel, sambungan, gagang, dan ketebalan. Bukan kotak polos.

## 1. Alur

```
UI  -> GameApi (src/game.ts, Lead)
         |-- HouseStore (dokumen rumah, undo/redo)  <- BuildController (alat bangun)
         |-- HouseView  (dokumen -> mesh)           <- Engine + AssetLibrary
         |-- Sim (waktu, kebutuhan, ekonomi)        -> CharacterMover (nav + animasi)
```

- Sumber kebenaran rumah: `HouseStore`. Semua perubahan lewat `store.transact()`. Entitas immutable.
- Tipe lintas modul: `src/contracts.ts`. Geometri bersama: `src/building/geometry.ts` (dinding, busur, bukaan, tangga, titik interaksi). **Keduanya milik Lead; baca dulu, pakai, jangan ubah dan jangan duplikasi.**
- Katalog hanya dari `assets/metadata/manifest.json`. Tidak boleh ada daftar furnitur di kode game.

## 2. Satuan, sumbu, grid

- 1 unit = 1 meter. Runtime Y ke atas. Lahan x 0..width, z 0..depth; jalan di z = depth (depan = +Z).
- Blender Z ke atas, **depan benda = -Y**, menjadi +Z di runtime.
- Tanah y = 0. Lantai dasar default elevasi 0,30 m, tinggi plafon 3,0 m, tebal pelat 0,15 m, dinding luar 0,15 m, partisi 0,10 m.
- Grid default 0,10 m (pilihan 1 / 0,5 / 0,25 / 0,1 / 0,05 / bebas). Sudut snap 15 derajat.
- Karakter dewasa 1,55 sampai 1,75 m, radius 0,22 m. Lebar lewat minimum 0,55 m. Jok kursi 0,42 sampai 0,46 m, meja makan 0,75 m, meja dapur 0,85 m, kasur 0,50 m.

## 3. Aset

Baca `scripts/blender/griya.py` (pustaka modeling) dan `scripts/blender/packs/_contoh.py` (contoh). Setiap aset adalah satu fungsi dengan dekorator `@asset`. `build.py` otomatis membuat LOD0-2, GLB, .blend berkoleksi, thumbnail, preview, dan metadata.

- `placement` menentukan origin; lihat `Placement` di contracts.ts.
- Material hanya dari `materials.json` (id di `scripts/make-materials.mjs`). GLB menyimpan nama `M_<id>`; runtime memasang tekstur PBR bersama. Tekstur tidak ditanam di GLB agar memori hemat.
- Anggaran LOD0: kecil <= 3k tris, furnitur <= 12k, pohon <= 9k, rumah tetangga <= 15k.
- Furnitur interaktif wajib punya `interact()`; `approach` harus berada di luar collider. Benda yang bagian bawahnya kosong (meja) sebaiknya memakai collider yang wajar.
- Pintu/jendela: panggil `opening(w, h, sill, 0.15)`; kusen tepat memenuhi bukaan dan melewati tebal dinding 0,01 m per sisi. Runtime menskalakan sumbu Z bila dinding lebih tebal/tipis. Daun = `moving()` dengan origin di engsel.
- Benda dinding: bidang dinding di y = 0, badan ke -Y, origin di tengah alas benda. Tinggi pasang default ditulis sebagai tag `pasang:1.4` (meter dari lantai).
- Pose `lie`: `pos` = tengah badan di permukaan kasur; `facing` = arah kaki (0 = kaki ke depan ranjang, kepala ke sandaran).
- `interactionWorld()` mengunci `approach` ke lantai, juga pose berdiri pada benda dinding. Aksi `open_door` pada item (lemari) hanya membuka daunnya; AI tidak memilihnya sendiri.
- Aset boneka/merek/logo nyata dilarang. Tulisan pada benda harus orisinal.
- **Lihat hasilnya**: jalankan dengan `--sheet <nama>` lalu buka `assets/previews/_sheets/<nama>.png` dengan alat Read. Perbaiki bagian yang melayang, menembus, terbalik, atau terlalu polos.
- Jumlah target adalah mesh yang berbeda, bukan variasi warna.

### ID wajib vertical slice (buat paling dulu, id persis)

| Pack | ID |
|---|---|
| architecture | pintu_utama_ganda (1,4x2,2), pintu_panel_jati (0,9x2,1), pintu_kamar_mandi (0,75x2,05), pintu_geser_kaca (1,8x2,2), jendela_jungkit_2 (1,2x1,2 sill 0,9), jendela_kaca_mati (0,8x1,6 sill 0,5), jendela_bouven (0,6x0,4 sill 1,95) |
| living | sofa_minimalis_2, sofa_jati_3, kursi_rotan, meja_tamu_jati, rak_tv_oak, tv_layar_43 (surface), karpet_anyam, lampu_lantai, lampu_gantung_rotan (ceiling), rak_buku |
| bedroom | ranjang_queen_jati, ranjang_single, lemari_2pintu, nakas_jati, meja_kerja, kursi_kerja |
| bathroom | kloset_duduk, wastafel_dinding (wall), shower_set (wall), bak_mandi, cermin_dinding (wall) |
| kitchen | kabinet_bawah_60, kabinet_wastafel_80, kabinet_kompor_80, kabinet_atas_60 (wall), kulkas_2pintu, meja_makan_4, kursi_makan_jati, dispenser_galon |
| outdoor | pohon_mangga, pohon_pisang, palem_kuning, pot_monstera, bangku_taman, lampu_taman, tandon_air, meteran_listrik (wall), ac_split (wall), septic_tank |
| environment | rumah_tetangga_a, rumah_tetangga_b, rumah_tetangga_c, tiang_listrik, lampu_jalan, pos_ronda, warung_kelontong, motor_bebek, mobil_keluarga, gerobak_bakso |
| character | warga_dewasa_pria, warga_dewasa_wanita |

Klip animasi (nama persis): `idle, walk, run, sit, sit_idle, sleep, cook, eat, shower, open_door, work, use, talk, sweep, pray, squat`.

## 4. Modul kode dan ekspornya

| Berkas | Ekspor | Pemilik |
|---|---|---|
| src/engine/engine.ts (+ sky, weather, post, cameras, quality) | `createEngine(canvas): Engine` | render |
| src/engine/assets.ts | `createAssetLibrary(manifest, engine): AssetLibrary` | asset-runtime |
| src/engine/neighborhood.ts | `createNeighborhood(engine, assets, lot): { root, setLot(lot), setNight(b), update(dt), dispose() }` | asset-runtime |
| src/building/view.ts, src/building/mesh/* | `createHouseView(store, assets, engine): HouseView` | mesher |
| src/building/rooms.ts | `detectRooms(doc, lib): Room[]` | logic |
| src/building/validate.ts | `validateHouse(doc, lib): Issue[]`, `canPlaceItem(doc, lib, item, ignoreIds?): Issue[]`, `canPlaceOpening(doc, opening, ignoreIds?): Issue[]` | logic |
| src/building/cost.ts | `houseCost(doc, lib)`, `entityCost(kind, e, doc, lib)`, `houseScores(doc, lib, rooms)`: value/comfort/beauty/function | logic |
| src/building/utilities.ts | `simulateUtilities(doc, lib): { wattsUsed, wattsMax, poweredItems:Set, wateredItems:Set, drainedItems:Set, issues }`, `autoRoute(doc, lib, kind): UtilityRun[]` | logic |
| src/building/controller.ts, src/building/tools/* | `createBuildController({ store, view, engine, assets, canSpend, onSpend }): BuildController` | tools |
| src/building/templates.ts | `TEMPLATES: { id, name, lot, description, build(): HouseDoc }[]`, `LOTS: Lot[]` | blueprint |
| src/building/plan.ts | `renderPlanSvg(doc, lib, { level, rooms, dimensions, furniture, scale }): string`, `svgToPng(svg, px): Promise<Blob>`, `drawMinimap(ctx, doc, lib, level, people)` | blueprint |
| src/building/blueprint.ts | `extractFragment`, `insertFragment(tx, frag, at, rot)`, `duplicateHouse`, `toBlueprint`, `parseBlueprint` | blueprint |
| src/simulation/sim.ts | `createSim({ store, assets, seed? }): SimApi`, `newFamily(): SimState` | sim |
| src/simulation/save.ts | `createSaveStore(): { put, get, list, remove }` (IndexedDB, dengan adaptor memori), `parseSave(json): SaveFile` + migrasi | sim |
| src/characters/nav.ts | `createNav(store, assets)`: `findPath(from: Goal, to: Goal): Vec3[] \| null`, `reachable`, `collide`, `revision` | characters |
| src/characters/director.ts | `createCharacterDirector({ store, assets, engine, view, sim }): CharacterDirector` | characters |
| src/ui/ui.ts (+ komponen, style.css) | `mountUi(game: GameApi, root: HTMLElement): { update(dt), dispose() }` | ui |
| src/game.ts, src/main.ts, index.html | perakitan | Lead |

`lib` = `Pick<AssetLibrary, 'asset' | 'materialMeta'>`; tes memakai `tests/fixtures.ts` buatan Lead.

## 5. Aturan kerja semua agent

1. Hanya tulis berkas milikmu (daftar di tugasmu). Butuh perubahan di berkas lain: tulis di laporan akhir. Banyak agent menulis di pohon yang sama.
2. Proses berat **wajib** lewat pembatas (RAM 8 GB, maksimum 2 slot):
   `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 <blender|blender-script|tsc|vitest|node> ...`
   Pakai timeout alat 600000. Aset: bangun 3 sampai 8 id per panggilan dengan `--only`, bukan seluruh pack, agar slot cepat bergantian.
3. Dilarang: `npm install` atau unduhan apa pun, menghentikan proses yang bukan milikmu, menjalankan `npm run build` atau dev server, menghapus berkas agent lain, membuat sub agent.
4. `tsc` memeriksa seluruh proyek. Abaikan error di berkas agent lain; berkasmu harus nol error.
5. Browser: dev server Lead ada di http://localhost:5173 (tanpa HMR). Hanya agent render, asset-runtime, mesher, tools, characters, dan ui yang boleh memakainya, masing-masing satu tab sendiri (`tabs_create`, selalu kirim `tabId`, tutup setelah selesai), lewat halaman uji sendiri `dev/<peran>.html` + `dev/<peran>.ts`. Bila modul lain belum ada, pakai stub di folder dev.
6. Tes yang berarti, bukan tes pelengkap. Jangan melonggarkan tes supaya lulus.
7. Laporan akhir (maks 250 kata): yang selesai dan cara diverifikasi, yang belum, bug yang diketahui, permintaan perubahan kontrak. Jangan menyebut sesuatu selesai bila belum dijalankan.
8. Komentar secukupnya, kode ringkas, tanpa `any` yang tidak perlu.

## 6. Kinerja

Target 60 FPS di GTX 1050 (Medium, 1080p). Anggaran: draw call < 600, segitiga < 1,5 juta, tekstur < 350 MB. Benda berulang memakai InstancedMesh, bayangan satu matahari + sedikit lampu, tanpa alokasi per frame.

## 7. Tahapan

1 kontrak dan fondasi, 2 vertical slice, 3 konstruksi lengkap, 4 seluruh pack, 5 integrasi, 6 QA. Master .blend yang disetujui dicatat di `assets/metadata/approved.json`; pembangunan berikutnya membuat `<id>.v002.blend`, tidak menimpa.
