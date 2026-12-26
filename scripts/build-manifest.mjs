// Menggabungkan metadata per aset + materials.json menjadi assets/metadata/manifest.json (sumber data katalog).
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const META = 'assets/metadata';
/** Posisi engsel dan kotak daun diambil dari node MOVE_* di GLB (node hanya memakai translasi). */
function addPivots(m) {
  const buf = readFileSync('.' + m.glb);
  const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  const r = (v) => Math.round(v * 1e4) / 1e4;
  for (const p of m.movingParts) {
    const node = gltf.nodes.find((n) => n.name === p.node);
    if (!node) { skipped.push(`${m.id}: node ${p.node} tidak ada di GLB`); continue; }
    const t = node.translation ?? [0, 0, 0];
    const acc = gltf.meshes[node.mesh].primitives.map((q) => gltf.accessors[q.attributes.POSITION]);
    p.pivot = t.map(r);
    p.box = {
      min: [0, 1, 2].map((i) => r(t[i] + Math.min(...acc.map((a) => a.min[i])))),
      max: [0, 1, 2].map((i) => r(t[i] + Math.max(...acc.map((a) => a.max[i])))),
    };
  }
}

const assets = [];
const skipped = [];
for (const pack of readdirSync(META, { withFileTypes: true })) {
  if (!pack.isDirectory() || pack.name.startsWith('_')) continue;
  for (const f of readdirSync(join(META, pack.name)).filter((n) => n.endsWith('.json')).sort()) {
    try {
      const m = JSON.parse(readFileSync(join(META, pack.name, f), 'utf8'));
      if (!existsSync('.' + m.glb)) { skipped.push(`${m.id}: GLB tidak ada`); continue; }
      if (m.movingParts?.length) addPivots(m);
      assets.push(m);
    } catch (e) { skipped.push(`${f}: ${e.message}`); }
  }
}
const seen = new Set();
for (const a of assets) { if (seen.has(a.id)) throw new Error(`id aset ganda: ${a.id}`); seen.add(a.id); }

const materials = JSON.parse(readFileSync('scripts/blender/materials.json', 'utf8')).map((m) => {
  const maps = {};
  for (const k of ['color', 'normal', 'orm']) for (const ext of ['jpg', 'png']) {
    if (!maps[k] && existsSync(`assets/textures/${m.id}/${k}.${ext}`)) maps[k] = `/assets/textures/${m.id}/${k}.${ext}`;
  }
  const thumb = `/assets/thumbnails/materials/${m.id}.png`;
  return { ...m, ...(Object.keys(maps).length ? { maps } : {}), ...(existsSync('.' + thumb) ? { thumb } : {}) };
});
const out = { version: 1, generatedAt: new Date().toISOString(), assets, materials };
writeFileSync(`${META}/manifest.json.tmp`, JSON.stringify(out));
renameSync(`${META}/manifest.json.tmp`, `${META}/manifest.json`);
const per = {};
for (const a of assets) per[a.pack] = (per[a.pack] ?? 0) + 1;
console.log(`manifest: ${assets.length} aset`, per, `${materials.length} material, ${materials.filter((m) => m.maps).length} bertekstur`);
if (skipped.length) console.log('dilewati:', skipped);
