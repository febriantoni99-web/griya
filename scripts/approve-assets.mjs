// Kunci master yang sudah lolos validasi dan pemeriksaan buka ulang. Sesudah itu build.py dan relod.py tidak menimpanya.
//   node scripts/approve-assets.mjs [paket ...]
// Hanya menambah: entri lama tidak pernah diubah atau dihapus.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const OUT = 'assets/metadata/approved.json', SUM = 'assets/metadata/master-sha256.json', packs = process.argv.slice(2);
try { execFileSync(process.execPath, ['scripts/validate-assets.mjs'], { stdio: 'pipe' }); } catch (e) {
  console.error(`Validator masih menemukan error, tidak ada yang dikunci.\n${e.stdout}`);
  process.exit(1);
}
/** id -> nomor versi master yang disetujui; dibaca build.py, relod.py dan build_characters.py */
const list = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}, sums = existsSync(SUM) ? JSON.parse(readFileSync(SUM, 'utf8')) : {};
const reopened = JSON.parse(readFileSync('assets/metadata/reopen.json', 'utf8')).files;
let added = 0; const skipped = [];
for (const pack of readdirSync('assets/metadata', { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_') && (!packs.length || packs.includes(d.name))).map((d) => d.name)) {
  for (const f of readdirSync(`assets/metadata/${pack}`).filter((n) => n.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(`assets/metadata/${pack}/${f}`, 'utf8'));
    if (list[m.id]) continue;
    const blend = m.blend.replace(/^\//, '');
    if (!reopened[blend]?.ok) { skipped.push(m.id); continue; }
    list[m.id] = Number(/\.v(\d+)\.blend$/.exec(blend)?.[1] ?? 1);
    sums[blend] = createHash('sha256').update(readFileSync(blend)).digest('hex');
    added++;
  }
}
writeFileSync(OUT, `${JSON.stringify(list, null, 1)}\n`);
writeFileSync(SUM, `${JSON.stringify(sums, null, 1)}\n`);
console.log(`${added} master dikunci, total ${Object.keys(list).length}.${skipped.length ? ` Belum diperiksa buka ulang: ${skipped.join(', ')}` : ''}`);
