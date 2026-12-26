// Titik pasang aksesori (pack wearable) dihitung dari GLB karakter: node tulang, inverseBind, dan permukaan mesh.
//   node scripts/blender/wearable-mounts.mjs            -> assets/metadata/wearable-mounts.json
//   node scripts/blender/wearable-mounts.mjs --lapor    -> juga mencetak ukuran dan sudut tangan pada klip idle/walk
// Jalankan lagi bila GLB karakter dibangun ulang. Semua angka ruang three.js (Y ke atas, depan +Z, kiri tokoh +X).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const DIR = 'assets/game-glb/character', OUT = 'assets/metadata/wearable-mounts.json', report = process.argv.includes('--lapor');

/* ---------------------------------------------------------------- matematika kecil (matriks kolom, kuaternion xyzw) */
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const compose = ([px, py, pz], [x, y, z, w], [a, b, c] = [1, 1, 1]) => [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
  2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, px, py, pz, 1];
const local = (n) => n.matrix ?? compose(n.translation ?? [0, 0, 0], n.rotation ?? [0, 0, 0, 1], n.scale);
/** Kebalikan matriks kaku (rotasi + geser). */
const inv = (m) => { const o = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]); return o; };
const apply = (m, v) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]);
function quatOf(m) {
  const [a, b, c, , d, e, f, , g, h, i] = m, t = a + e + i;
  let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(f - h) / s, (g - c) / s, (b - d) / s, s / 4]; }
  else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (d + b) / s, (g + c) / s, (f - h) / s]; }
  else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(d + b) / s, s / 4, (h + f) / s, (g - c) / s]; }
  else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(g + c) / s, (h + f) / s, s / 4, (b - d) / s]; }
  const n = Math.hypot(...q) * (q[3] < 0 ? -1 : 1);
  return q.map((v) => v / n);
}
const rotX = (a) => compose([0, 0, 0], [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const round = (v, n = 5) => v.map((x) => { const r = +x.toFixed(n); return r === 0 ? 0 : r; });

/* ---------------------------------------------------------------- baca GLB */
function load(file) {
  const buf = readFileSync(file), n = buf.readUInt32LE(12), j = JSON.parse(buf.toString('utf8', 20, 20 + n)), bin = buf.subarray(28 + n);
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), k = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], stride = v.byteStride ?? k * 4;
    if (a.componentType !== 5126) throw new Error('butuh float32');
    return Array.from({ length: a.count }, (_, q) => Array.from({ length: k }, (_, e) => bin.readFloatLE(start + q * stride + e * 4)));
  };
  const parent = {};
  j.nodes.forEach((q, i) => (q.children ?? []).forEach((c) => { parent[c] = i; }));
  const byName = Object.fromEntries(j.nodes.map((q, i) => [q.name, i]));
  const world = (i, pose = {}) => { const own = pose[i] ? compose(pose[i].translation ?? j.nodes[i].translation ?? [0, 0, 0], pose[i].rotation ?? j.nodes[i].rotation ?? [0, 0, 0, 1]) : local(j.nodes[i]); return parent[i] === undefined ? own : mul(world(parent[i], pose), own); };
  const mesh = (test) => j.nodes.flatMap((q) => (q.mesh !== undefined && q.skin !== undefined && test(q.name) ? j.meshes[q.mesh].primitives.map((p) => ({ node: q.name, mat: j.materials[p.material].name, v: read(p.attributes.POSITION) })) : []));
  const clip = (name, t) => {                                    // nilai kunci terdekat; cukup untuk memeriksa sudut
    const a = j.animations.find((q) => q.name === name), pose = {};
    for (const c of a.channels) {
      const s = a.samplers[c.sampler], times = read(s.input).map((x) => x[0]), end = times.at(-1), k = times.reduce((b, x, i) => (Math.abs(x - t * end) < Math.abs(times[b] - t * end) ? i : b), 0);
      if (c.target.path !== 'scale') (pose[c.target.node] ??= {})[c.target.path] = read(s.output)[k];
    }
    return pose;
  };
  return { j, read, world, byName, mesh, clip };
}

/* ---------------------------------------------------------------- satu karakter */
/** Permukaan dada depan yang dipakai aksesori 'dada' (lihat FRONT di wearable.py): [tinggi, depan] relatif origin. */
const PROFILE = [[-.10, -.002], [-.15, -.002], [-.20, .001], [-.26, .008]];

function mounts(file, base) {
  const g = load(file), bone = (b) => { if (g.byName[b] === undefined) throw new Error(`${file}: tulang ${b} tidak ada`); return g.world(g.byName[b]); };
  // Pose istirahat pada node harus sama dengan bind pose; kalau tidak, angka di bawah tidak sah.
  const skin = g.j.skins[0], ibm = g.read(skin.inverseBindMatrices);
  skin.joints.forEach((q, i) => { const e = mul(g.world(q), ibm[i]); if (e.some((v, k) => Math.abs(v - (k % 5 === 0 ? 1 : 0)) > 2e-3)) throw new Error(`${file}: pose node ${g.j.nodes[q].name} berbeda dari bind pose`); });

  const body = g.mesh((q) => q.startsWith('BODY')), all = body.flatMap((p) => p.v), top = all.reduce((a, b) => (b[1] > a[1] ? b : a));
  const eye = body.filter((p) => p.mat.startsWith('C_white')).flatMap((p) => p.v), mean = (k, f = (x) => x) => eye.reduce((s, v) => s + f(v[k]), 0) / eye.length;
  const ey = mean(1), ez = mean(2), band = all.filter((v) => v[1] > ey + .045 && v[1] < ey + .055), half = Math.max(...band.map((v) => Math.abs(v[0])));
  const at = (m) => [m[12], m[13], m[14]], chest = at(bone('chest')), neck = at(bone('neck')), hand = at(bone('hand_R')), knuckle = at(bone('fingers_01_R'));

  const shirt = g.mesh((q) => q.startsWith('TOP')).flatMap((p) => p.v);
  const face = (y, sign, x = .06) => { const q = shirt.filter((v) => Math.abs(v[1] - y) < .028 && Math.abs(v[0]) < x).map((v) => v[2] * sign); return q.length ? sign * Math.max(...q) : NaN; };
  const back = face(chest[1], -1), front = Math.max(face(chest[1] + .02, 1), face(chest[1] + .07, 1), face(chest[1] + .12, 1));
  const m = { half, up: neck[1] - chest[1], depth: front - back, palm: Math.hypot(...sub(knuckle, hand)) };
  const ref = base ?? m, head = m.half / ref.half, trunk = Math.max(m.up / ref.up, m.depth / ref.depth);

  // dada: 0,10 m di atas tulang chest; dimiringkan hanya bila perut lebih maju daripada dada
  const cy = chest[1] + .10 * trunk, cz = Math.max(face(cy - .02, 1), face(cy + .02, 1)) + .004;
  let lean = 0;
  for (const [dy, dz] of PROFILE) { const f = face(cy + dy * trunk, 1, .045); if (f > -1) lean = Math.max(lean, Math.atan2(f + .005 - (cz + dz * trunk), -dy * trunk)); }
  if (lean < .02) lean = 0;

  // tangan kanan: di depan telapak, di antara pangkal jari
  const f = unit(sub(knuckle, hand)), fwd = unit(sub([0, 0, 1], f.map((v) => v * f[2])));
  let palm = cross(f, fwd);
  if (palm[0] < 0) palm = palm.map((v) => -v);                    // telapak kanan menghadap badan (+X)
  const ps = m.palm / ref.palm, grip = knuckle.map((v, i) => v + (f[i] * .012 + palm[i] * .024) * ps);

  const put = (b, world, rot, scale) => { const i = inv(bone(b)), q = quatOf(mul(i, rot ?? rotX(0))); return { bone: b, pos: round(apply(i, world)), quat: round(q, 6), scale: +scale.toFixed(4) }; };
  const out = {
    kepala: put('head', [0, top[1] + .016 * head, top[2]], null, head),
    wajah: put('head', [0, ey, ez], null, head),
    tangan: put('hand_R', grip, null, Math.min(1.05, ps)),
    punggung: put('chest', [0, chest[1], back - .004], null, trunk),
    dada: put('chest', [0, cy, cz], rotX(-lean), trunk),
  };
  const tilt = (name, t) => { const w = g.world(g.byName.hand_R, g.clip(name, t)), q = out.tangan.quat, up = mul(w, compose([0, 0, 0], q)); return [Math.acos(Math.min(1, up[5])) * 57.3, up]; };
  // sikap tangan rata-rata saat diam dan berjalan: rotasi yang membuat benda tegak pada klip idle (tambahan, opsional)
  const idle = g.world(g.byName.hand_R, g.clip('idle', 0));
  out.tangan.quatIdle = round(quatOf(inv(compose([0, 0, 0], quatOf(idle)))), 6);
  if (report) {
    const deg = (n, t) => tilt(n, t)[0].toFixed(0);
    console.log(file.split('/').pop().padEnd(28), 'kepala', head.toFixed(3), 'badan', trunk.toFixed(3), 'tangan', ps.toFixed(3), 'condong perut', (lean * 57.3).toFixed(1) + 'Â°', '| miring benda di tangan: idle', deg('idle', 0), deg('idle', .5), 'walk', [0, .25, .5, .75].map((t) => deg('walk', t)).join('/'),
      '| dunia: puncak', round(top, 3), 'mata', round([0, ey, ez], 3), 'genggam', round(grip, 3), 'punggung', back.toFixed(3), 'dada', round([0, cy, cz], 3));
  }
  return [out, m];
}

const ids = readdirSync(DIR).filter((f) => f.endsWith('.glb') && !f.includes('_lod')).map((f) => f.slice(0, -4)).sort();
const [, base] = mounts(`${DIR}/warga_dewasa_pria.glb`), table = {};
for (const id of ids) table[id] = mounts(`${DIR}/${id}.glb`, base)[0];
writeFileSync(OUT, JSON.stringify(table, null, 1) + '\n');
console.log(`${OUT}: ${ids.length} karakter`);
