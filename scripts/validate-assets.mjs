// Pemeriksa aset: metadata, berkas, isi GLB, ukuran, anggaran, titik interaksi, duplikat geometri.
//   node scripts/validate-assets.mjs [pack ...] [--json laporan.json] [--root folder] [--quiet]
// Tanpa pack: semua folder di assets/metadata kecuali yang berawalan '_'. Exit 1 bila ada error.
import { existsSync, openSync, readSync, closeSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv.splice(i, 2)[1]; };
const jsonOut = opt('--json'), ROOT = opt('--root') ?? '.';
const quiet = argv.includes('--quiet');
const wanted = argv.filter((a) => !a.startsWith('--'));

const PLACEMENTS = ['floor', 'wall', 'ceiling', 'surface', 'opening', 'ground'];
const STYLES = ['minimalis', 'industrial', 'scandinavian', 'tropis', 'klasik', 'kampung'];
const POSES = ['stand', 'sit', 'lie', 'squat'];
const ACTIONS = ['sleep', 'nap', 'sit', 'watch_tv', 'cook', 'eat', 'drink', 'wash_dishes', 'shower', 'bathe', 'toilet', 'wash_hands',
  'work', 'read', 'play', 'exercise', 'garden', 'relax', 'pray', 'laundry', 'open_door', 'get_food', 'mirror', 'chat'];
const PACKS = ['architecture', 'living', 'bedroom', 'kitchen', 'bathroom', 'outdoor', 'environment', 'character', 'city', 'vehicle', 'wearable'];
const REQUIRED = {
  id: 'string', name: 'string', pack: 'string', category: 'string', placement: 'string', dims: 'vec3', bbox: 'object', price: 'number',
  styles: 'array', tags: 'array', materials: 'array', colliders: 'array', snapPoints: 'array', interactionPoints: 'array',
  movingParts: 'array', glb: 'string', thumb: 'string', blend: 'string', lods: 'array', version: 'number',
};
const TOL = 0.01;          // meter, selisih bbox metadata terhadap GLB
const BODY_RADIUS = 0.22;  // radius karakter, untuk peringatan approach yang terlalu mepet

const materials = new Set(JSON.parse(readFileSync(join(ROOT, 'scripts/blender/materials.json'), 'utf8')).map((m) => m.id));
const isVec3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const typeOk = (v, t) => t === 'array' ? Array.isArray(v) : t === 'vec3' ? isVec3(v) : t === 'number' ? Number.isFinite(v)
  : t === 'string' ? typeof v === 'string' && v !== '' : v !== null && typeof v === t;
const fmt = (v) => v.map((n) => n.toFixed(3)).join(', ');

/* ---------------------------------------------------------------- GLB */

const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
function nodeMatrix(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function parseGlb(buf) {
  if (buf.length < 28 || buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('bukan berkas GLB');
  if (buf.readUInt32LE(4) !== 2) throw new Error(`versi glTF ${buf.readUInt32LE(4)}`);
  if (buf.readUInt32LE(8) !== buf.length) throw new Error(`panjang header ${buf.readUInt32LE(8)} != ukuran berkas ${buf.length} (terpotong?)`);
  const n = buf.readUInt32LE(12);
  if (buf.toString('latin1', 16, 20) !== 'JSON') throw new Error('chunk pertama bukan JSON');
  const json = JSON.parse(buf.toString('utf8', 20, 20 + n));
  const at = 20 + n;
  if (buf.toString('latin1', at + 4, at + 7) !== 'BIN') throw new Error('chunk BIN tidak ada');
  return { json, bin: buf.subarray(at + 8, at + 8 + buf.readUInt32LE(at)) };
}

/** Float32Array atribut VEC3 (mendukung byteStride). */
function readVec3({ json, bin }, accessor) {
  const a = json.accessors[accessor], v = json.bufferViews[a.bufferView];
  if (a.componentType !== 5126) throw new Error('POSITION bukan float32');
  const start = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? 12;
  if (start + (a.count - 1) * stride + 12 > bin.byteOffset + bin.byteLength) throw new Error('accessor melewati akhir buffer');
  if (stride === 12 && start % 4 === 0) return new Float32Array(bin.buffer, start, a.count * 3);
  const out = new Float32Array(a.count * 3), dv = new DataView(bin.buffer);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = dv.getFloat32(start + i * stride + k * 4, true);
  return out;
}

function readIndex({ json, bin }, accessor) {
  if (accessor === undefined) return null;
  const a = json.accessors[accessor], v = json.bufferViews[a.bufferView], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Uint32Array(a.count);
  for (let i = 0; i < a.count; i++) out[i] = a.componentType === 5125 ? bin.readUInt32LE(at + i * 4) : a.componentType === 5123 ? bin.readUInt16LE(at + i * 2) : bin[at + i];
  return out;
}

/** Luas permukaan per material (m²), tanpa skala node karena LOD satu aset memakai transform yang sama. */
function areas(chunks) {
  const out = new Map();
  for (const { pos: p, idx, mat } of chunks) {
    let sum = 0;
    const n = idx ? idx.length : p.length / 3;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => 3 * (idx ? idx[i + k] : i + k));
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    out.set(mat, (out.get(mat) ?? 0) + sum);
  }
  return out;
}

/** Baca semua node bermesh, dikelompokkan per bagian: 'LOD0', 'LOD1', 'MOVE_x', atau '' bila di luar aturan. */
function inspectGlb(glb, err) {
  const { json } = glb;
  const parts = new Map(), used = new Set(), names = new Set();
  const visit = (i, parent, part) => {
    const n = json.nodes[i], m = mul(parent, nodeMatrix(n));
    if (/^(LOD\d|MOVE_)/.test(n.name ?? '')) { part = n.name; names.add(part); }
    if (n.mesh !== undefined) {
      const p = parts.get(part) ?? { tris: 0, verts: 0, chunks: [], skinned: false };
      parts.set(part, p);
      p.skinned ||= n.skin !== undefined;
      for (const prim of json.meshes[n.mesh].primitives) {
        const at = prim.attributes, where = part || n.name;
        const mat = prim.material === undefined ? null : json.materials[prim.material]?.name ?? '';
        if (mat === null) err('glb-material', `${where}: primitif tanpa material`);
        else if (/^C_[a-z]+$/.test(mat)) { p.charMats = true; } // material karakter, diwarnai runtime dari `look`
        else if (!mat.startsWith('M_') || !materials.has(mat.slice(2))) err('glb-material', `${where}: material '${mat}' tidak dikenal`);
        else used.add(mat.slice(2));
        for (const k of ['NORMAL', 'TEXCOORD_0']) if (at[k] === undefined) err('glb-attribute', `${where}: ${k} tidak ada`);
        if (at.POSITION === undefined) { err('glb-attribute', `${where}: POSITION tidak ada`); continue; }
        const acc = json.accessors[at.POSITION];
        if (![...(acc.min ?? [NaN]), ...(acc.max ?? [NaN])].every(Number.isFinite)) err('glb-nan', `${where}: min/max POSITION tidak sah`);
        p.tris += (prim.indices === undefined ? acc.count : json.accessors[prim.indices].count) / 3;
        p.verts += acc.count;
        p.chunks.push({ pos: readVec3(glb, at.POSITION), m, mat: mat ?? '', idx: readIndex(glb, prim.indices) });
      }
    }
    for (const c of n.children ?? []) visit(c, m, part);
  };
  for (const r of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(r, IDENT, '');
  return { parts, used, names };
}

function measure(chunks) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let bad = 0;
  const world = chunks.map(({ pos, m }) => {
    const out = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (!Number.isFinite(x + y + z)) { bad++; continue; }
      for (let k = 0; k < 3; k++) {
        const v = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
        out[i + k] = v;
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }
    return out;
  });
  return { min, max, bad, world };
}

/** Hash himpunan titik yang tidak bergantung urutan. scaled = dinormalkan ke kotak satuan (menangkap mesh yang hanya diubah ukurannya). */
function geometryHash({ min, max, world }, tris, scaled) {
  let a = 0, b = 0;
  const q = [0, 1, 2].map((k) => (scaled ? 500 / Math.max(max[k] - min[k], 1e-6) : 1000));
  for (const w of world) for (let i = 0; i < w.length; i += 3) {
    let h = 2166136261;
    for (let k = 0; k < 3; k++) h = Math.imul(h ^ Math.round((w[i + k] - min[k]) * q[k]), 16777619) ^ (h >>> 13);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    a = (a + h) | 0;
    b = (b + Math.imul(h ^ (h >>> 11), 3266489917)) | 0;
  }
  return `${tris}:${(a >>> 0).toString(16)}:${(b >>> 0).toString(16)}`;
}

/* ---------------------------------------------------------------- aturan */

function budget(m) {
  if (m.pack === 'character') return 25000;
  if (m.pack === 'environment' || m.pack === 'city') return 15000;
  if (m.pack === 'vehicle') return 6000;
  if (m.pack === 'wearable') return 1500;
  if (/pohon|palem|tanaman_besar/.test(m.category)) return 9000;
  return Math.max(...m.dims) < 0.5 ? 3000 : 12000;
}

function checkFile(rel, what, magic, err) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) { err('file-missing', `${what} tidak ada: ${rel}`); return false; }
  const size = statSync(p).size;
  if (size < 100) { err('file-empty', `${what} kosong (${size} byte): ${rel}`); return false; }
  if (magic) {
    const fd = openSync(p, 'r'), head = Buffer.alloc(8);
    readSync(fd, head, 0, 8, 0); closeSync(fd);
    if (!magic.some((g) => head.subarray(0, g.length).equals(g))) { err('file-corrupt', `${what} bukan format yang benar: ${rel}`); return false; }
  }
  return true;
}
const PNG = [Buffer.from([0x89, 0x50, 0x4e, 0x47])];
const BLEND = [Buffer.from('BLENDER'), Buffer.from([0x28, 0xb5, 0x2f, 0xfd]), Buffer.from([0x1f, 0x8b])]; // polos, zstd, gzip

function checkMeta(m, pack, file, err, warn) {
  let ok = true;
  for (const [k, t] of Object.entries(REQUIRED)) if (!typeOk(m[k], t)) { err('meta-field', `field '${k}' hilang atau bukan ${t}`); ok = false; }
  if (!isVec3(m.bbox?.min) || !isVec3(m.bbox?.max)) { err('meta-field', 'bbox.min/max tidak sah'); ok = false; }
  if (!ok) return false;
  if (!/^[a-z][a-z0-9_]*$/.test(m.id)) err('meta-id', `id '${m.id}' bukan snake_case`);
  if (`${m.id}.json` !== file) err('meta-id', `id '${m.id}' tidak sama dengan nama berkas ${file}`);
  if (m.pack !== pack) err('meta-pack', `pack '${m.pack}' berada di folder ${pack}`);
  if (!PACKS.includes(m.pack) && !m.pack.startsWith('_')) err('meta-pack', `pack '${m.pack}' tidak ada di kontrak`);
  if (!PLACEMENTS.includes(m.placement)) err('meta-enum', `placement '${m.placement}'`);
  for (const s of m.styles) if (!STYLES.includes(s)) err('meta-enum', `style '${s}'`);
  for (const s of m.materials) if (!materials.has(s)) err('meta-material', `material '${s}' tidak ada di materials.json`);
  if (m.glb !== `/assets/game-glb/${pack}/${m.id}.glb`) err('meta-path', `glb: ${m.glb}`);
  if (m.price <= 0 && !['environment', 'character'].includes(pack)) warn('meta-price', 'harga 0');
  m.dims.forEach((d, i) => {
    if (d <= 0) err('meta-dims', `dims[${i}] = ${d}`);
    if (Math.abs(m.bbox.max[i] - m.bbox.min[i] - d) > 0.002) err('meta-dims', `dims[${i}] = ${d} tidak sama dengan bbox ${(m.bbox.max[i] - m.bbox.min[i]).toFixed(3)}`);
  });
  for (const c of m.colliders) if (!isVec3(c.center) || !isVec3(c.size) || c.size.some((s) => s <= 0)) err('collider', 'center/size collider tidak sah');
  for (const p of m.movingParts) {
    if (!p.node?.startsWith('MOVE_')) err('moving', `node '${p.node}' tanpa awalan MOVE_`);
    if (!['hinge', 'slide'].includes(p.type)) err('moving', `${p.node}: type '${p.type}'`);
    if (!isVec3(p.axis) || Math.abs(Math.hypot(...p.axis) - 1) > 0.01) err('moving', `${p.node}: axis bukan vektor satuan`);
    if (!Array.isArray(p.range) || p.range.length !== 2 || !p.range.every(Number.isFinite) || p.range[0] === p.range[1]) err('moving', `${p.node}: range tidak sah`);
  }
  if (m.light && (!isVec3(m.light.pos) || !(m.light.lumens > 0) || !/^#[0-9a-f]{6}$/i.test(m.light.color))) err('light', 'data lampu tidak sah');
  for (const s of m.surfaces ?? []) if (s.length !== 5 || !s.every(Number.isFinite) || s[0] >= s[2] || s[1] >= s[3]) err('surface', `permukaan tidak sah: ${s}`);
  if (m.pack === 'character' && !m.rig?.clips?.length) err('rig', 'karakter tanpa rig.clips');
  return true;
}

function checkPlacement(m, err, warn) {
  const { min, max } = m.bbox, cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const off = (v, size) => Math.abs(v) > Math.max(0.05, size * 0.25) ? err : Math.abs(v) > Math.max(0.03, size * 0.08) ? warn : null;
  off(cx, m.dims[0])?.('origin', `origin tidak di tengah lebar (geser ${cx.toFixed(3)} m)`);
  if (m.placement === 'ceiling') {
    if (Math.abs(max[1]) > 0.02) err('origin', `ceiling: sisi atas harus y = 0, sekarang ${max[1].toFixed(3)}`);
  } else if (m.placement === 'ground') {
    if (min[1] > 0.02) err('origin', `melayang ${min[1].toFixed(3)} m di atas tanah`);
  } else if (Math.abs(min[1]) > 0.02) err('origin', `alas harus y = 0, sekarang ${min[1].toFixed(3)}`);
  if (m.placement === 'wall') {
    if (min[2] < -0.03 || min[2] > 0.03) err('origin', `wall: bidang dinding harus z = 0 dengan badan ke +Z, sekarang min z ${min[2].toFixed(3)}`);
  } else {
    // Tiang/lampu berlengan: origin sengaja di pangkal tiang supaya pemasangan tepat
    const report = off(cz, m.dims[2]);
    if (report) (['environment', 'city', 'wearable'].includes(m.pack) ? warn : report)('origin', `origin tidak di tengah dalam (geser ${cz.toFixed(3)} m)`);
  }

  const isOpening = m.placement === 'opening' || /^(pintu|jendela)/.test(m.category);
  if (isOpening) {
    const o = m.opening;
    if (!o || ![o.width, o.height, o.sill, o.depth].every(Number.isFinite)) err('opening', 'pintu/jendela tanpa data opening');
    else {
      if (m.placement !== 'opening') err('opening', `placement '${m.placement}' untuk pintu/jendela`);
      if (Math.abs(m.dims[0] - o.width) > 0.02) (m.dims[0] < o.width - 0.02 ? err : warn)('opening', `lebar ${m.dims[0]} vs bukaan ${o.width}`);
      if (Math.abs(m.dims[1] - o.height) > 0.02) (m.dims[1] < o.height - 0.02 ? err : warn)('opening', `tinggi ${m.dims[1]} vs bukaan ${o.height}`);
    }
  }
}

function checkInteractions(m, err, warn) {
  const ids = new Set();
  for (const p of m.interactionPoints) {
    if (ids.has(p.id)) err('interaction', `titik '${p.id}' ganda`);
    ids.add(p.id);
    if (!isVec3(p.pos) || !isVec3(p.approach) || !Number.isFinite(p.facing)) { err('interaction', `titik '${p.id}' tidak lengkap`); continue; }
    if (!POSES.includes(p.pose)) err('interaction', `titik '${p.id}': pose '${p.pose}'`);
    if (!p.actions?.length) err('interaction', `titik '${p.id}' tanpa aksi`);
    for (const a of p.actions ?? []) if (!ACTIONS.includes(a)) err('interaction', `titik '${p.id}': aksi '${a}' tidak dikenal`);
    let gap = Infinity;
    for (const c of m.colliders) {
      if (!isVec3(c.center) || !isVec3(c.size)) continue;
      const bottom = c.center[1] - c.size[1] / 2, top = c.center[1] + c.size[1] / 2;
      // tinggi pasang benda dinding tidak diketahui di sini, jadi hanya benda lantai yang bisa mengabaikan collider rendah/tinggi
      if (m.placement !== 'wall' && (top < 0.1 || bottom > 1.8)) continue;
      const a = c.rotY ?? 0, dx = p.approach[0] - c.center[0], dz = p.approach[2] - c.center[2];
      const lx = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) - c.size[0] / 2, lz = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) - c.size[2] / 2;
      gap = Math.min(gap, lx <= 0 && lz <= 0 ? Math.max(lx, lz) : Math.hypot(Math.max(lx, 0), Math.max(lz, 0)));
    }
    if (gap < 0) err('approach', `titik '${p.id}': approach ${(-gap).toFixed(2)} m di dalam collider`);
    else if (gap < BODY_RADIUS - 0.02) warn('approach', `titik '${p.id}': approach hanya ${gap.toFixed(2)} m dari collider (badan ${BODY_RADIUS} m)`);
  }
}

function checkGlb(m, err, warn) {
  const glb = parseGlb(readFileSync(join(ROOT, m.glb)));
  const { parts, used, names } = inspectGlb(glb, err);
  if (!parts.size) { err('glb-structure', 'tidak ada mesh'); return null; }
  if (glb.json.images?.length) warn('glb-texture', `${glb.json.images.length} gambar tertanam (tekstur seharusnya bersama)`);
  for (const id of used) if (!m.materials.includes(id)) err('glb-material', `material '${id}' tidak tercantum di metadata`);
  const main = [];

  if (m.rig) {
    if (!glb.json.skins?.length) err('rig', 'GLB tanpa skin');
    const clips = new Set((glb.json.animations ?? []).map((a) => a.name));
    for (const c of m.rig.clips) if (!clips.has(c)) err('rig', `klip '${c}' tidak ada di GLB`);
    for (const p of parts.values()) main.push(p);
  } else {
    if (parts.has('')) err('glb-structure', 'ada mesh di luar node LODn / MOVE_');
    const movers = new Set(m.movingParts.map((p) => p.node));
    for (const n of movers) if (!parts.has(n)) err('glb-structure', `node ${n} dari metadata tidak ada di GLB`);
    for (const n of names) if (n.startsWith('MOVE_') && !movers.has(n)) err('glb-structure', `node ${n} tidak tercantum di metadata`);
    const lods = m.lods.map((l) => `LOD${l.level}`);
    if (!parts.has('LOD0') && !movers.size) err('glb-structure', 'node LOD0 tidak ada');
    for (const l of lods) if (l !== 'LOD0' && !parts.has(l)) err('glb-structure', `${l} dari metadata tidak ada di GLB`);
    for (const n of names) if (n.startsWith('LOD') && !lods.includes(n)) err('glb-structure', `${n} tidak tercantum di metadata`);
    for (const [n, p] of parts) if (n === 'LOD0' || n.startsWith('MOVE_')) main.push(p);
    let prev = Infinity;
    for (const l of m.lods) {
      const t = l.level === 0 ? main.reduce((s, p) => s + p.tris, 0) : parts.get(`LOD${l.level}`)?.tris ?? 0;
      // LOD hasil decimate: eksporter membuang segitiga degenerasi, jadi hitungannya sedikit berbeda.
      if (Math.abs(t - l.tris) > (l.level === 0 ? Math.max(2, t * 0.02) : Math.max(20, l.tris * 0.1))) err('lod', `LOD${l.level}: metadata ${l.tris} tris, GLB ${t}`);
      if (t >= prev) err('lod', `LOD${l.level} tidak lebih ringan dari LOD sebelumnya`);
      prev = t;
    }
    // LOD yang kehilangan panel atau kaki terlihat dari jauh sebagai benda bolong
    const full = parts.has('LOD0') ? areas(parts.get('LOD0').chunks) : new Map(), whole = [...full.values()].reduce((s, a) => s + a, 0);
    for (const l of [1, 2]) if (whole && parts.has(`LOD${l}`)) {
      const a = areas(parts.get(`LOD${l}`).chunks);
      for (const [mat, area] of full) if (area > whole * 0.08 && (a.get(mat) ?? 0) < area * 0.6) warn('lod-bentuk', `LOD${l}: ${mat} tinggal ${Math.round((100 * (a.get(mat) ?? 0)) / area)}% luas`);
    }
  }
  const tris = main.reduce((s, p) => s + p.tris, 0), max = budget(m);
  if (tris > max * 1.25) (max === 3000 ? warn : err)('budget', `${tris} tris, anggaran ${max}`);
  else if (tris > max) warn('budget', `${tris} tris, anggaran ${max}`);
  if (tris < 60) warn('budget', `hanya ${tris} tris, kemungkinan terlalu polos`);

  const size = measure(main.flatMap((p) => p.chunks));
  if (size.bad) err('glb-nan', `${size.bad} titik NaN/Infinity`);
  // Mesh ber-skin mengikuti tulang, bukan transform node, jadi bbox-nya tidak dibandingkan.
  if (!main.some((p) => p.skinned)) {
    for (const k of [0, 1, 2]) if (Math.abs(size.min[k] - m.bbox.min[k]) > TOL || Math.abs(size.max[k] - m.bbox.max[k]) > TOL) {
      err('bbox', `GLB [${fmt(size.min)}]..[${fmt(size.max)}] vs metadata [${fmt(m.bbox.min)}]..[${fmt(m.bbox.max)}]`);
      break;
    }
  }
  return { tris, exact: geometryHash(size, tris, false), shape: geometryHash(size, tris, true) };
}

/* ---------------------------------------------------------------- jalan */

const t0 = performance.now(), META = join(ROOT, 'assets/metadata');
const report = [], ids = new Map(), exact = new Map(), shape = new Map();
const packs = readdirSync(META, { withFileTypes: true }).filter((d) => d.isDirectory() && (wanted.length ? wanted.includes(d.name) : !d.name.startsWith('_'))).map((d) => d.name);
for (const w of wanted) if (!packs.includes(w)) { console.error(`pack '${w}' tidak ada di ${META}`); process.exitCode = 1; }

for (const pack of packs) for (const file of readdirSync(join(META, pack)).filter((f) => f.endsWith('.json')).sort()) {
  const entry = { id: file.slice(0, -5), pack, tris: 0, errors: [], warnings: [] };
  const err = (code, message) => entry.errors.push({ code, message }), warn = (code, message) => entry.warnings.push({ code, message });
  report.push(entry);
  try {
    const m = JSON.parse(readFileSync(join(META, pack, file), 'utf8'));
    if (!checkMeta(m, pack, file, err, warn)) continue;
    if (ids.has(m.id)) err('meta-id', `id ganda dengan pack ${ids.get(m.id)}`);
    ids.set(m.id, pack);
    checkPlacement(m, err, warn);
    checkInteractions(m, err, warn);
    checkFile(m.thumb, 'thumbnail', PNG, err);
    checkFile(m.blend, 'blend', BLEND, err);
    if (!checkFile(m.glb, 'GLB', null, err)) continue;
    const g = checkGlb(m, err, warn);
    if (!g) continue;
    entry.tris = g.tris;
    if (exact.has(g.exact)) err('duplicate', `geometri identik dengan ${exact.get(g.exact)}`);
    else if (shape.has(g.shape)) warn('duplicate', `geometri sama dengan ${shape.get(g.shape)}, hanya beda skala`);
    if (!exact.has(g.exact)) exact.set(g.exact, m.id);
    if (!shape.has(g.shape)) shape.set(g.shape, m.id);
  } catch (e) { err('exception', e.message); }
}

const nErr = report.reduce((s, r) => s + r.errors.length, 0), nWarn = report.reduce((s, r) => s + r.warnings.length, 0);
for (const r of report) {
  for (const e of r.errors) console.log(`ERROR ${r.pack}/${r.id} [${e.code}] ${e.message}`);
  if (!quiet) for (const w of r.warnings) console.log(`warn  ${r.pack}/${r.id} [${w.code}] ${w.message}`);
}
const perPack = packs.map((p) => { const l = report.filter((r) => r.pack === p); return `${p} ${l.filter((r) => !r.errors.length).length}/${l.length}`; }).join(', ');
const seconds = (performance.now() - t0) / 1000;
console.log(`${report.length} aset (${perPack || 'kosong'}): ${nErr} error, ${nWarn} peringatan, ${exact.size} geometri unik, ${seconds.toFixed(1)} dtk`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ generatedAt: new Date().toISOString(), assets: report.length, errors: nErr, warnings: nWarn, uniqueGeometries: exact.size, seconds, report }, null, 1));
if (nErr) process.exitCode = 1;
