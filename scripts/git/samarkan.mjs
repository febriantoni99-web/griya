// Penyaring git (clean filter) untuk .blend: folder pengguna Windows yang ditulis Blender ke dalam berkas diganti nama umum
// sepanjang aslinya, hanya pada salinan yang masuk ke git. Berkas di folder kerja tidak berubah.
// Dipasang sekali per salinan repositori:
//   git config filter.samarkan.clean "node scripts/git/samarkan.mjs"
//   git config filter.samarkan.smudge cat
//   git config filter.samarkan.required true
//   node scripts/git/samarkan.mjs --png <folder ...>    membuang metadata teks dari PNG di tempat
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { constants, zstdCompressSync, zstdDecompressSync } from 'node:zlib';

const RE = /([A-Za-z]:[\\/]+Users[\\/]+)([^\\/\0]{1,64})(?=[\\/])/g;
export function samarkan(b) {
  const kecil = b.length > 4 && b.readUInt32LE(0) === 0xfd2fb528, t = (kecil ? zstdDecompressSync(b) : b).toString('latin1');
  const u = t.replace(RE, (_, a, n) => a + 'pengguna'.padEnd(n.length, '_').slice(0, n.length));
  if (u === t) return b;
  const out = Buffer.from(u, 'latin1');
  return kecil ? zstdCompressSync(out, { params: { [constants.ZSTD_c_compressionLevel]: 9 } }) : out;
}
export function tanpaTeks(b) {
  if (b.toString('latin1', 1, 4) !== 'PNG') return b;
  const isi = [b.subarray(0, 8)];
  for (let i = 8; i + 12 <= b.length; ) { const n = b.readUInt32BE(i) + 12; if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(b.toString('latin1', i + 4, i + 8))) isi.push(b.subarray(i, i + n)); i += n; }
  return Buffer.concat(isi);
}
if (process.argv[2] === '--png') {
  let n = 0;
  const go = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) go(p); else if (p.endsWith('.png')) { const a = readFileSync(p), c = tanpaTeks(a); if (c.length !== a.length) { writeFileSync(p, c); n++; } } } };
  process.argv.slice(3).forEach(go);
  console.log(`${n} PNG dibersihkan.`);
} else if (process.argv[1]?.endsWith('samarkan.mjs')) process.stdout.write(samarkan(readFileSync(0)));
