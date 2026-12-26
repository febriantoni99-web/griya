// Sumber daftar material bersama. Menulis scripts/blender/materials.json (dipakai Blender dan manifest).
// Kolom: id | nama | kategori | uses | warna | roughness | metallic | tile(m) | harga/m2 | ekstra JSON
import { writeFileSync } from 'node:fs';

const rows = `
kayu_jati|Kayu jati|kayu|furniture,floor,wall|#8a5a34|0.55|0|1|350000
kayu_oak|Kayu oak terang|kayu|furniture,floor,wall|#c49a6c|0.55|0|1|320000
kayu_walnut|Kayu walnut|kayu|furniture,floor,wall|#5b3a26|0.5|0|1|420000
kayu_mahoni|Kayu mahoni|kayu|furniture,floor|#6e3220|0.45|0|1|380000
kayu_pinus|Kayu pinus|kayu|furniture,wall,ceiling|#d9b583|0.6|0|1|180000
kayu_putih|Kayu cat putih|kayu|furniture,wall,ceiling|#ece9e2|0.5|0|1|210000
parket_jati|Parket jati|kayu|floor|#93602f|0.42|0|1.2|450000
parket_herringbone|Parket herringbone oak|kayu|floor|#b98c5a|0.45|0|1.2|520000
dek_kayu|Dek kayu ulin|kayu|floor,ground|#6b4a35|0.7|0|1.2|480000
bambu|Bambu|kayu|furniture,wall,ceiling|#c8a95e|0.5|0|1|150000
rotan|Anyaman rotan|kayu|furniture|#b98d56|0.7|0|0.3|260000
keramik_putih|Keramik glasir putih|keramik|furniture,wall|#f3f2ee|0.15|0|1|120000
ubin_putih_60|Ubin putih 60x60|keramik|floor,wall|#e9e6df|0.2|0|1.2|165000
ubin_abu_60|Ubin abu 60x60|keramik|floor,wall|#9b9a96|0.35|0|1.2|175000
ubin_tegel_kunci|Tegel kunci motif|keramik|floor|#b9a88f|0.4|0|0.8|390000
ubin_tegel_merah|Tegel merah lawas|keramik|floor|#8d3b2a|0.45|0|0.8|140000
ubin_metro|Ubin metro putih|keramik|wall|#f1f0ec|0.15|0|0.6|210000
ubin_mosaik_biru|Mosaik biru|keramik|wall,floor|#3f7f92|0.2|0|0.6|280000
teraso|Teraso|keramik|floor,furniture|#cfc8bd|0.3|0|1.2|340000
marmer_putih|Marmer putih|marmer|floor,wall,furniture|#e8e6e3|0.12|0|2|950000
marmer_hitam|Marmer hitam|marmer|floor,wall,furniture|#232326|0.12|0|2|1100000
granit_abu|Granit abu|marmer|floor,furniture|#6f6e6c|0.2|0|1|620000
beton_ekspos|Beton ekspos|beton|wall,floor,ceiling,ground|#98958f|0.8|0|2.4|130000
beton_halus|Semen acian|beton|wall,floor,ceiling|#aaa79f|0.65|0|2.4|95000
aspal|Aspal jalan|beton|ground|#3c3c3e|0.92|0|3|110000
paving|Paving blok|beton|ground|#8f8a83|0.85|0|1.2|125000
bata_merah|Bata merah ekspos|bata|wall|#a4523a|0.85|0|1.2|155000
bata_putih|Bata cat putih|bata|wall|#e3dfd6|0.75|0|1.2|170000
roster_beton|Beton roster|bata|wall,furniture|#b9b2a6|0.85|0|1|190000
batu_alam|Batu alam andesit|batu|wall,ground,furniture|#5f605e|0.85|0|1.5|280000
batu_candi|Batu candi susun|batu|wall|#4b4c4c|0.85|0|1.2|320000
batu_kali|Batu kali|batu|wall,ground|#77726a|0.88|0|1.5|210000
koral|Koral sikat|batu|ground,floor|#a59c8d|0.85|0|0.8|160000
kaca_bening|Kaca bening|kaca|furniture,wall|#dcebea|0.05|0|1|380000|{"opacity":0.25}
kaca_buram|Kaca buram|kaca|furniture,wall|#e4eeee|0.45|0|1|420000|{"opacity":0.6}
cermin|Cermin|kaca|furniture|#e6ebee|0.03|1|1|450000
baja_hitam|Besi hitam|logam|furniture,roof|#26272a|0.45|0.8|1|300000
baja_putih|Besi cat putih|logam|furniture|#e8e8e6|0.4|0.1|1|290000
stainless|Baja tahan karat|logam|furniture|#c3c6c9|0.25|1|1|520000
krom|Krom|logam|furniture|#dfe2e5|0.08|1|1|600000
kuningan|Kuningan|logam|furniture|#b98d3e|0.28|1|1|750000
aluminium|Aluminium|logam|furniture,wall|#a9adb1|0.38|1|1|340000
wallpaper_batik|Wallpaper batik kawung|wallpaper|wall|#c9b48b|0.85|0|0.6|185000
wallpaper_daun|Wallpaper daun tropis|wallpaper|wall|#7f9a7d|0.85|0|1.2|195000
wallpaper_garis|Wallpaper garis lembut|wallpaper|wall|#d8d3c6|0.85|0|0.6|150000
wallpaper_mega|Wallpaper mega mendung|wallpaper|wall|#5f86a3|0.85|0|1.2|210000
kain_abu|Kain linen abu|kain|furniture|#8f9090|0.95|0|0.4|120000
kain_krem|Kain linen krem|kain|furniture|#d9cdb8|0.95|0|0.4|120000
kain_putih|Kain katun putih|kain|furniture|#efece5|0.95|0|0.4|110000
kain_biru|Kain biru indigo|kain|furniture|#33506e|0.95|0|0.4|130000
kain_hijau|Kain hijau sage|kain|furniture|#7d8f74|0.95|0|0.4|130000
kain_terakota|Kain terakota|kain|furniture|#b5644a|0.95|0|0.4|130000
kain_batik|Kain batik parang|kain|furniture|#6d4a2f|0.9|0|0.5|240000
kulit_coklat|Kulit coklat|kain|furniture|#6b4027|0.5|0|0.6|480000
kulit_hitam|Kulit hitam|kain|furniture|#222122|0.45|0|0.6|480000
cat_putih|Cat putih tulang|cat|wall,ceiling|#f2eee6|0.9|0|2|35000
cat_krem|Cat krem|cat|wall,ceiling|#e6d8bd|0.9|0|2|35000
cat_abu|Cat abu muda|cat|wall,ceiling|#c2c3c1|0.9|0|2|35000
cat_hijau_sage|Cat hijau sage|cat|wall|#a9b89f|0.9|0|2|38000
cat_biru_langit|Cat biru langit|cat|wall|#9fbccc|0.9|0|2|38000
cat_terakota|Cat terakota|cat|wall|#c5805f|0.9|0|2|38000
cat_kuning|Cat kuning gading|cat|wall|#ecd28f|0.9|0|2|36000
cat_arang|Cat arang|cat|wall|#45474a|0.9|0|2|38000
plafon_gypsum|Plafon gypsum|cat|ceiling|#f6f4ef|0.95|0|2|85000
genteng_tanah|Genteng tanah liat|atap|roof|#a5553a|0.85|0|1.2|145000
genteng_beton|Genteng beton abu|atap|roof|#5c5e60|0.85|0|1.2|165000
atap_spandek|Atap spandek|atap|roof|#7d8a92|0.4|0.7|1|110000
atap_sirap|Atap sirap ulin|atap|roof|#5a4636|0.9|0|1|390000
rumput|Rumput gajah mini|tanah|ground|#5f8a3c|0.98|0|2|45000
tanah|Tanah kebun|tanah|ground|#6b4e37|0.98|0|2|20000
pasir|Pasir|tanah|ground|#cbb48a|0.98|0|2|30000
daun_hijau|Daun hijau|tanah|furniture|#4c7d36|0.65|0|0.5|0
daun_tua|Daun hijau tua|tanah|furniture|#2f5a2c|0.6|0|0.5|0
daun_muda|Daun hijau muda|tanah|furniture|#86a93f|0.65|0|0.5|0
kulit_pohon|Kulit pohon|tanah|furniture|#6a5441|0.95|0|0.6|0
bunga_merah|Kelopak merah|tanah|furniture|#c6304a|0.7|0|0.5|0
bunga_kuning|Kelopak kuning|tanah|furniture|#e9b93a|0.7|0|0.5|0
bunga_putih|Kelopak putih|tanah|furniture|#f3efe4|0.7|0|0.5|0
air|Air|lain|ground|#4f93a0|0.06|0|2|0|{"opacity":0.72}
plastik_putih|Plastik putih|plastik|furniture|#ecebe7|0.4|0|1|60000
plastik_hitam|Plastik hitam|plastik|furniture|#1e1f21|0.4|0|1|60000
plastik_merah|Plastik merah|plastik|furniture|#c0392f|0.4|0|1|60000
plastik_biru|Plastik biru|plastik|furniture|#2f6fa8|0.4|0|1|60000
plastik_hijau|Plastik hijau|plastik|furniture|#3f8f5a|0.4|0|1|60000
karet_hitam|Karet hitam|plastik|furniture|#19191a|0.85|0|1|70000
layar|Layar elektronik|lain|furniture|#0d1014|0.1|0|1|0|{"emissive":"#10202c"}
lampu_hangat|Lampu hangat|lain|furniture|#ffe2b0|0.4|0|1|0|{"emissive":"#ffcf8a"}
lampu_putih|Lampu putih|lain|furniture|#f6faff|0.4|0|1|0|{"emissive":"#eaf3ff"}
kertas|Kertas & buku|lain|furniture|#e8dfca|0.9|0|0.3|0
`.trim().split('\n');

const mats = rows.map((r) => {
  const [id, name, category, uses, color, rough, metal, tile, price, extra] = r.split('|');
  return { id, name, category, uses: uses.split(','), color, roughness: +rough, metallic: +metal, tile: +tile, pricePerM2: +price, ...(extra ? JSON.parse(extra) : {}) };
});
const ids = new Set(mats.map((m) => m.id));
if (ids.size !== mats.length) throw new Error('id material ganda');
writeFileSync('scripts/blender/materials.json', JSON.stringify(mats, null, 1));
console.log(`${mats.length} material ditulis`);
