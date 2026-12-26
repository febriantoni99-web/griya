// Menulis docs/ASET.md dari manifest. Angka diambil dari berkas nyata, bukan dari rencana.
//   node scripts/asset-report.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const { assets, materials } = read('assets/metadata/manifest.json');
const reopen = existsSync('assets/metadata/reopen.json') ? read('assets/metadata/reopen.json').files : {};
const TARGET = { architecture: 60, living: 25, bedroom: 25, kitchen: 35, bathroom: 20, outdoor: 35, character: 10 };
const NAMES = { architecture: 'Arsitektur', living: 'Ruang keluarga', bedroom: 'Kamar tidur', kitchen: 'Dapur dan ruang makan', bathroom: 'Kamar mandi', outdoor: 'Taman dan luar rumah', environment: 'Lingkungan', character: 'Karakter', city: 'Bangunan dan perlengkapan kota', vehicle: 'Kendaraan', wearable: 'Aksesori tokoh' };

const list = Array.isArray(assets) ? assets : Object.values(assets);
const mats = Array.isArray(materials) ? materials : Object.values(materials);
const packs = [...new Set([...Object.keys(NAMES), ...list.map((a) => a.pack)])];
const file = (p) => (p ?? '').replace(/^\//, '');
const complete = (a) => ['glb', 'thumb', 'blend'].every((k) => a[k] && existsSync(file(a[k])));
const opened = (a) => reopen[file(a.blend)]?.ok;
const dims = (d) => d.map((n) => n.toFixed(2).replace('.', ',')).join(' x ');

const out = ['# Daftar aset', '', 'Dibuat otomatis oleh `node scripts/asset-report.mjs`. Ukuran dalam meter: lebar x tinggi x dalam.', '',
  '| Paket | Jumlah | Target | Berkas lengkap | `.blend` dibuka ulang |', '|---|---:|---:|---:|---:|'];
for (const p of packs) {
  const a = list.filter((x) => x.pack === p);
  out.push(`| ${NAMES[p] ?? p} | ${a.length} | ${TARGET[p] ?? '-'} | ${a.filter(complete).length} | ${a.filter(opened).length} |`);
}
const textured = mats.filter((m) => ['color', 'normal', 'orm'].some((k) => existsSync(`assets/textures/${m.id}/${k}.jpg`))).length; // warna polos hanya punya normal/orm
out.push(`| Material PBR | ${mats.length} | 40 | ${textured} bertekstur | - |`, '');
for (const p of packs) {
  const a = list.filter((x) => x.pack === p).sort((x, y) => x.id.localeCompare(y.id));
  if (!a.length) continue;
  out.push(`## ${NAMES[p] ?? p}`, '', '| Nama | ID | Ukuran | Segitiga LOD0 | Interaksi |', '|---|---|---|---:|---|');
  for (const x of a) {
    const acts = [...new Set((x.interactionPoints ?? []).flatMap((i) => i.actions))].join(', ') || '-';
    out.push(`| ${x.name} | \`${x.id}\` | ${dims(x.dims)} | ${(x.lods[0]?.tris ?? 0).toLocaleString('id-ID')} | ${acts} |`);
  }
  out.push('');
}
writeFileSync('docs/ASET.md', out.join('\n'));
console.log(out.slice(4, 16).join('\n'));
