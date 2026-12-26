/** Perakit bentuk hemat segitiga untuk rumah warga: balok bermuka pilihan, kusen, dan tanaman sederhana. */
import type { AssetMeta, Id, Vec2, Vec3 } from '../../contracts';
import { add, mul, leftOf, rotY } from '../../building/geometry';
import { MeshBuilder, v3 } from '../../building/mesh/builder';

const phi = (1 + Math.sqrt(5)) / 2, S = 1 / Math.hypot(1, phi);
const ICO_V: Vec3[] = ([[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]] as Vec3[]).map((v) => [v[0] * S, v[1] * S, v[2] * S]);
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mid = (a: Vec3, b: Vec3): Vec3 => unit([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);

export class Rakit extends MeshBuilder {
  /** Balok: pusat c, arah d, setengah panjang/lebar. Muka: L kiri, R kanan, E ujung, S pangkal, T atas, D bawah. */
  balok(mat: Id, c: Vec2, d: Vec2, hl: number, hw: number, y0: number, y1: number, faces = 'LREST'): void {
    const n = leftOf(d), P = (s: number, w: number): Vec2 => add(c, add(mul(d, s * hl), mul(n, w * hw)));
    for (const f of faces) {
      if (f === 'L') this.upright(mat, P(-1, 1), P(1, 1), y0, y0, y1, y1, n);
      else if (f === 'R') this.upright(mat, P(-1, -1), P(1, -1), y0, y0, y1, y1, mul(n, -1));
      else if (f === 'E') this.upright(mat, P(1, 1), P(1, -1), y0, y0, y1, y1, d);
      else if (f === 'S') this.upright(mat, P(-1, 1), P(-1, -1), y0, y0, y1, y1, mul(d, -1));
      else {
        const y = f === 'T' ? y1 : y0, q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
        this.face(mat, q.map((p) => v3(p, y)), [0, f === 'T' ? 1 : -1, 0], (p) => [p[0], -p[2]]);
      }
    }
  }
  /** Batang miring antara dua titik, penampang bujur sangkar; ujungnya terbuka. */
  batang(mat: Id, a: Vec3, b: Vec3, r: number): void {
    const w = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), up: Vec3 = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const x = unit([w[1] * up[2] - w[2] * up[1], w[2] * up[0] - w[0] * up[2], w[0] * up[1] - w[1] * up[0]]), y: Vec3 = [x[1] * w[2] - x[2] * w[1], x[2] * w[0] - x[0] * w[2], x[0] * w[1] - x[1] * w[0]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), at = (p: Vec3, i: number, j: number): Vec3 => [p[0] + (x[0] * i + y[0] * j) * r, p[1] + (x[1] * i + y[1] * j) * r, p[2] + (x[2] * i + y[2] * j) * r];
    for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      const n = unit([x[0] * (i + k) + y[0] * (j + l), x[1] * (i + k) + y[1] * (j + l), x[2] * (i + k) + y[2] * (j + l)]);
      this.quad(mat, at(a, i, j), at(a, k, l), at(b, k, l), at(b, i, j), n, [0, 0], [r * 2, 0], [r * 2, L], [0, L]);
    }
  }
  /** Gumpalan daun: ikosahedron bernormal halus yang permukaannya digoyang. */
  gumpal(mat: Id, c: Vec3, r: Vec3, halus: boolean, bibit = 0): void {
    const V = (n: Vec3): Vec3 => { const k = 1 + 0.13 * Math.sin(n[0] * 7 + bibit * 3.1 + n[1] * 5) * Math.cos(n[2] * 6 + bibit); return [c[0] + n[0] * r[0] * k, c[1] + n[1] * r[1] * k, c[2] + n[2] * r[2] * k]; };
    const N = (n: Vec3): Vec3 => unit([n[0] / r[0], n[1] / r[1] + 0.25, n[2] / r[2]]), uv = (n: Vec3): Vec2 => [Math.atan2(n[0], n[2]) * r[0], n[1] * r[1]];
    const tri = (a: Vec3, b: Vec3, d: Vec3) => this.tri(mat, V(a), V(b), V(d), N(a), N(b), N(d), uv(a), uv(b), uv(d));
    for (const f of ICO_F) {
      const [a, b, d] = f.map((i) => ICO_V[i]);
      if (!halus) { tri(a, b, d); continue; }
      const p = mid(a, b), q = mid(b, d), s = mid(d, a);
      tri(a, p, s); tri(p, b, q); tri(s, q, d); tri(p, q, s);
    }
  }
  /** Pelepah melengkung dari pucuk batang. */
  pelepah(mat: Id, c: Vec3, n: number, len: number, w: number, naik: number, turun: number, bibit: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + bibit, d: Vec2 = [Math.cos(a), Math.sin(a)], s: Vec2 = [-d[1] * w, d[0] * w], k = 1 - (i % 3) * 0.12;
      const P = (t: number, y: number, m: number): Vec3 => [c[0] + d[0] * len * t * k + s[0] * m, c[1] + y, c[2] + d[1] * len * t * k + s[1] * m];
      const nn: Vec3 = unit([d[0] * 0.35, 1, d[1] * 0.35]), m1 = naik * k, m2 = -turun * k;
      this.quad(mat, P(0.03, 0, 0.35), P(0.03, 0, -0.35), P(0.5, m1, -1), P(0.5, m1, 1), nn, [0, 0], [w, 0], [w, len / 2], [0, len / 2]);
      this.tri(mat, P(0.5, m1, 1), P(0.5, m1, -1), P(1, m2, 0), nn, nn, nn, [0, len / 2], [w, len / 2], [w / 2, len]);
    }
  }
  silinder(mat: Id, c: Vec2, r: number, y0: number, y1: number, seg = 8, atas = true): void {
    const at = (i: number): Vec2 => [c[0] + Math.cos((i / seg) * Math.PI * 2) * r, c[1] + Math.sin((i / seg) * Math.PI * 2) * r], N = (i: number): Vec3 => [Math.cos((i / seg) * Math.PI * 2), 0, Math.sin((i / seg) * Math.PI * 2)], u = (Math.PI * 2 * r) / seg;
    for (let i = 0; i < seg; i++) this.quadHalus(mat, at(i), at(i + 1), y0, y1, N(i), N(i + 1), i * u, u);
    if (atas) this.face(mat, Array.from({ length: seg }, (_, i) => v3(at(i), y1)), [0, 1, 0], (p) => [p[0], -p[2]]);
  }
  private quadHalus(mat: Id, a: Vec2, b: Vec2, y0: number, y1: number, na: Vec3, nb: Vec3, u: number, w: number): void {
    this.tri(mat, v3(a, y0), v3(b, y0), v3(b, y1), na, nb, nb, [u, y0], [u + w, y0], [u + w, y1]);
    this.tri(mat, v3(a, y0), v3(b, y1), v3(a, y1), na, nb, na, [u, y0], [u + w, y1], [u, y1]);
  }
}

/* ---------------------------------------------------------------- bukaan */

const pilih = (m: AssetMeta | undefined, re: RegExp, baku: Id): Id => m?.materials.find((x) => re.test(x)) ?? baku;
/** Pintu atau jendela di muka luar dinding. p = tengah bawah bukaan pada garis tengah dinding, d = arah dinding (luar = kiri d). */
export function bukaan(b: Rakit, meta: AssetMeta | undefined, id: Id, p: Vec2, d: Vec2, w: number, h: number, y: number, tebal: number, lod: number, kusenSaja: boolean): void {
  const n = leftOf(d), at = (u: number, off: number): Vec2 => add(p, add(mul(d, u), mul(n, off)));
  const muka = (mat: Id, u0: number, u1: number, v0: number, v1: number, off: number) => b.upright(mat, at(u0, off), at(u1, off), y + v0, y + v0, y + v1, y + v1, n, u0 + 10);
  /** kotak menonjol: muka dan sisi yang terlihat */
  const kotak = (mat: Id, u0: number, u1: number, v0: number, v1: number, o0: number, o1: number, faces = 'LEST') => b.balok(mat, at((u0 + u1) / 2, (o0 + o1) / 2), d, (u1 - u0) / 2, (o1 - o0) / 2, y + v0, y + v1, faces);
  const T = tebal / 2, bingkai = pilih(meta, /^(kayu|parket|alum|baja|bambu)/, 'kayu_jati'), daun = meta?.materials.filter((x) => /^(kayu|bambu|baja|cat|alum|plastik)/.test(x)).at(-1) ?? bingkai, kaca = !!meta?.materials.some((x) => x.startsWith('kaca')), pintu = id.startsWith('pintu'), f = Math.min(0.08, w * 0.12), H = w / 2;
  if (lod === 2) { muka(kaca || !pintu ? 'kaca_bening' : daun, -H, H, 0, h, T + 0.02); return; }
  if (lod === 1) { muka(bingkai, -H - 0.03, H + 0.03, pintu ? 0 : -0.04, h + 0.03, T + 0.012); muka(kaca || !pintu ? 'kaca_bening' : daun, -H + f, H - f, pintu ? 0 : f, h - f, T + 0.03); return; }
  const o0 = -T, o1 = T + 0.03;
  kotak(bingkai, -H, -H + f, 0, h, o0, o1, 'LESR'); kotak(bingkai, H - f, H, 0, h, o0, o1, 'LESR'); kotak(bingkai, -H + f, H - f, h - f, h, o0, o1, 'LTDR');
  if (!pintu) { kotak(bingkai, -H - 0.05, H + 0.05, -0.05, f * 0.8, o0, o1 + 0.05, 'LESTR'); }
  if (kusenSaja) return;
  const u0 = -H + f, u1 = H - f, v0 = pintu ? 0.01 : f * 0.8, v1 = h - f;
  if (/garasi|rolling/.test(id)) {
    muka(daun, u0, u1, v0, v1, 0);
    for (let i = 1; i < 6; i++) kotak(daun, u0, u1, v0 + ((v1 - v0) * i) / 6 - 0.03, v0 + ((v1 - v0) * i) / 6 + 0.03, 0, 0.03, 'LT');
    return;
  }
  const krepyak = /krepyak|jalusi|papan/.test(id), ganda = w >= 1.15, daunan = ganda ? [[u0, -0.012], [0.012, u1]] : [[u0, u1]];
  if (kaca) {
    muka('kaca_bening', u0, u1, v0, v1, -0.01);
    if (ganda) kotak(bingkai, -0.035, 0.035, v0, v1, -0.01, 0.03, 'LES');
    if (h > 1.05 && !/mati|geser/.test(id)) kotak(bingkai, u0, u1, v0 + (v1 - v0) * 0.68 - 0.025, v0 + (v1 - v0) * 0.68 + 0.025, -0.01, 0.03, 'LT');
    if (pintu) kotak(daun, u0, u1, v0, v0 + 0.22, -0.01, 0.025, 'LT');
    return;
  }
  for (const [a, c] of daunan) {
    muka(daun, a, c, v0, v1, 0);
    if (krepyak) { const m = 5; for (let i = 0; i < m; i++) kotak(bingkai, a + 0.06, c - 0.06, v0 + ((v1 - v0) * (i + 0.3)) / m, v0 + ((v1 - v0) * (i + 0.62)) / m, 0, 0.03, 'LT'); }
    else for (const [q, r] of [[0.08, 0.42], [0.5, 0.92]]) kotak(bingkai, a + 0.1, c - 0.1, v0 + (v1 - v0) * q, v0 + (v1 - v0) * r, 0, 0.022, 'LEST');
  }
  if (pintu) kotak('kuningan', u1 - 0.12, u1 - 0.07, 0.95, 1.15, 0, 0.06, 'LT');
}

/* ---------------------------------------------------------------- benda halaman */

/** Cakram roda menghadap n. */
function roda(b: Rakit, c: Vec2, e: Vec2, n: Vec2, r: number, y: number, lod: number): void {
  const seg = lod ? 6 : 8;
  b.face('karet_hitam', Array.from({ length: seg }, (_, i): Vec3 => { const a = (i / seg) * Math.PI * 2, q = add(c, mul(e, Math.cos(a) * r)); return [q[0], y + r + Math.sin(a) * r, q[1]]; }), [n[0], 0, n[1]], (p) => [p[0] + p[2], p[1]]);
}

/** Bentuk sederhana benda halaman untuk jarak menengah dan jauh. Mengembalikan false bila benda sebaiknya dilewati. */
export function tiruan(b: Rakit, id: Id, meta: AssetMeta, x: number, z: number, y: number, rot: number, lod: number): boolean {
  const [w, h, dz] = meta.dims, halus = lod === 0, bibit = Math.round(x * 13 + z * 7) % 10, d = rotY([1, 0], rot), at = (a: number, c: number): Vec2 => add([x, z], rotY([a, c], rot));
  const batang = (t: number, r: number) => { if (lod < 2) b.batang('kulit_pohon', [x, y, z], [x + 0.08, y + t, z], r); };
  if (/mangga/.test(id)) {
    batang(h * 0.45, 0.16);
    if (lod === 2) { b.gumpal('daun_tua', [x, y + h * 0.62, z], [w * 0.46, h * 0.36, dz * 0.46], false, bibit); return true; }
    b.gumpal('daun_tua', [x, y + h * 0.68, z], [w * 0.36, h * 0.3, dz * 0.36], halus, bibit);
    b.gumpal('daun_hijau', [x + w * 0.2, y + h * 0.54, z + dz * 0.17], [w * 0.28, h * 0.22, dz * 0.27], halus, bibit + 1);
    b.gumpal('daun_hijau', [x - w * 0.2, y + h * 0.56, z - dz * 0.13], [w * 0.28, h * 0.24, dz * 0.3], halus, bibit + 2);
    return true;
  }
  if (/kamboja/.test(id)) {
    batang(h * 0.5, 0.11);
    b.gumpal('daun_hijau', [x, y + h * 0.7, z], [w * 0.44, h * 0.28, dz * 0.42], halus && lod < 2, bibit);
    if (lod < 2) b.gumpal('bunga_putih', [x + 0.15, y + h * 0.83, z + 0.1], [w * 0.24, h * 0.17, dz * 0.24], false, bibit + 4);
    return true;
  }
  if (/ketapang/.test(id)) {
    if (lod < 2) b.batang('kulit_pohon', [x, y, z], [x, y + h * 0.95, z], 0.08);
    for (const [t, r] of lod === 2 ? [[0.62, 0.48]] : [[0.45, 0.5], [0.66, 0.4], [0.86, 0.26]]) b.gumpal('daun_hijau', [x, y + h * t, z], [w * r, h * (lod === 2 ? 0.32 : 0.075), dz * r], halus, bibit + t * 9);
    return true;
  }
  if (/kelapa|palem|pisang/.test(id)) {
    const p = /kelapa/.test(id), g = /pisang/.test(id), t = p ? h * 0.82 : g ? h * 0.5 : h * 0.4, n = lod === 0 ? (p ? 11 : 9) : lod === 1 ? 7 : 5;
    b.batang(g ? 'daun_muda' : 'kulit_pohon', [x, y, z], [x + (p ? 0.3 : 0), y + t, z], p ? 0.12 : g ? 0.13 : 0.09);
    b.pelepah(g ? 'daun_muda' : 'daun_hijau', [x + (p ? 0.3 : 0), y + t, z], n, w * 0.48, g ? 0.3 : p ? 0.24 : 0.2, h * (g ? 0.4 : p ? 0.1 : 0.32), h * (p ? 0.16 : 0.02), bibit);
    if (!p && lod === 0) b.pelepah('daun_hijau', [x, y + t * 0.8, z], 6, w * 0.4, 0.22, h * 0.15, h * 0.12, bibit + 0.4);
    return true;
  }
  if (/rumpun_bambu/.test(id)) {
    if (lod < 2) for (let i = 0; i < 6; i++) { const a = i * 1.05 + bibit; b.batang('bambu', [x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.9, y + h * 0.9, z + Math.sin(a) * 0.9], 0.04); }
    b.gumpal('daun_muda', [x, y + h * 0.74, z], [w * 0.46, h * 0.25, dz * 0.42], halus, bibit);
    if (lod < 2) b.gumpal('daun_hijau', [x + 0.4, y + h * 0.5, z - 0.3], [w * 0.36, h * 0.2, dz * 0.33], false, bibit + 2);
    return true;
  }
  if (/perdu|semak|alang|pot_|deret/.test(id)) {
    if (lod === 2) return false;
    const r = /deret/.test(id) ? 0.3 : 0.46;
    b.gumpal(/bougen/.test(id) ? 'bunga_merah' : /alang/.test(id) ? 'daun_muda' : 'daun_hijau', [x, y + h * 0.5, z], [Math.min(w, dz) * r + 0.1, h * 0.5, Math.min(w, dz) * r + 0.1], false, bibit);
    if (/pucuk/.test(id)) b.gumpal('bunga_merah', [x, y + h * 0.82, z], [w * 0.36, h * 0.2, dz * 0.36], false, bibit + 1);
    return true;
  }
  if (/tandon/.test(id)) {
    if (lod === 2) { b.balok('plastik_biru', [x, z], d, 0.5, 0.5, y + h * 0.6, y + h); return true; }
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.balok('baja_hitam', at(i * 0.5, j * 0.5), d, 0.04, 0.04, y, y + h * 0.56, 'LRES');
    b.balok('beton_halus', [x, z], d, 0.6, 0.6, y + h * 0.54, y + h * 0.58, 'LRESTD');
    b.silinder('plastik_biru', [x, z], 0.5, y + h * 0.58, y + h * 0.94, lod === 0 ? 12 : 8); b.silinder('plastik_biru', [x, z], 0.2, y + h * 0.94, y + h, 6);
    return true;
  }
  if (/mobil/.test(id)) {
    // badan searah z aset: kap, kabin miring, dan empat roda
    const e = rotY([0, 1], rot), s = leftOf(e), c = (['cat_abu', 'cat_putih', 'plastik_merah', 'cat_arang', 'plastik_biru'] as Id[])[bibit % 5], P = (u: number, v: number, t: number): Vec3 => { const q = add([x, z], add(mul(e, u * dz), mul(s, v * w))); return [q[0], y + t * h, q[1]]; };
    b.balok(c, [x, z], e, dz * 0.49, w * 0.4, y + h * 0.17, y + h * 0.52);
    if (lod === 2) { b.balok('cermin', add([x, z], mul(e, -dz * 0.08)), e, dz * 0.28, w * 0.35, y + h * 0.52, y + h * 0.9); return true; }
    const bawah: [number, number][] = [[-0.45, -0.385], [0.24, -0.385], [0.24, 0.385], [-0.45, 0.385]], atas: [number, number][] = [[-0.36, -0.33], [0.05, -0.33], [0.05, 0.33], [-0.36, 0.33]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, A = P(bawah[i][0], bawah[i][1], 0.52), B = P(bawah[j][0], bawah[j][1], 0.52), C = P(atas[j][0], atas[j][1], 0.87), D = P(atas[i][0], atas[i][1], 0.87), out: Vec2 = i === 0 ? mul(s, -1) : i === 1 ? e : i === 2 ? s : mul(e, -1);
      b.quad('cermin', A, B, C, D, unit([out[0], 0.45, out[1]]), [0, 0], [1, 0], [1, 1], [0, 1]);
    }
    b.balok(c, add([x, z], mul(e, -dz * 0.155)), e, dz * 0.215, w * 0.34, y + h * 0.86, y + h * 0.92);
    for (const u of [-0.31, 0.31]) for (const v of [-1, 1]) roda(b, add([x, z], add(mul(e, u * dz), mul(s, v * w * 0.41))), e, mul(s, v), 0.32, y, lod);
    b.balok('lampu_putih', add([x, z], mul(e, dz * 0.492)), e, 0.02, w * 0.36, y + h * 0.36, y + h * 0.42, 'E');
    b.balok('plastik_merah', add([x, z], mul(e, -dz * 0.492)), e, 0.02, w * 0.36, y + h * 0.38, y + h * 0.44, 'S');
    return true;
  }
  if (/motor|sepeda/.test(id)) {
    if (lod === 2) return false;
    const e = rotY([0, 1], rot), s = leftOf(e), motor = /motor/.test(id), at2 = (u: number): Vec2 => add([x, z], mul(e, u * dz));
    for (const u of [-0.33, 0.33]) for (const v of [-1, 1]) roda(b, add(at2(u), mul(s, v * 0.04)), e, mul(s, v), 0.29, y, lod);
    if (motor) { b.balok('plastik_merah', at2(0.02), e, dz * 0.2, 0.1, y + 0.36, y + 0.62); b.balok('kulit_hitam', at2(-0.16), e, dz * 0.19, 0.12, y + 0.62, y + 0.76); b.balok('plastik_merah', at2(0.27), e, 0.07, 0.16, y + 0.4, y + 0.92); }
    else b.balok('baja_hitam', at2(0), e, dz * 0.28, 0.025, y + 0.52, y + 0.6);
    b.balok('baja_hitam', at2(0.24), s, 0.3, 0.025, y + 0.94, y + 0.99);
    return true;
  }
  if (/jemuran/.test(id)) {
    if (lod === 2) return false;
    for (const s of [-1, 1]) b.balok('baja_putih', at(s * w * 0.48, 0), d, 0.03, 0.03, y, y + h, 'LRES');
    for (const [u, m] of [[-0.45, 'kain_terakota'], [0.05, 'kain_putih'], [0.45, 'kain_biru']] as [number, Id][]) { const p = at(u - 0.18, 0), q = at(u + 0.18, 0); b.upright(m, p, q, y + 0.55, y + 0.55, y + h - 0.06, y + h - 0.06, leftOf(d)); }
    return true;
  }
  if (lod === 2) return false;
  if (/sangkar/.test(id)) { b.balok('kayu_jati', [x, z], d, 0.03, 0.03, y, y + h * 0.75, 'LRES'); b.balok('rotan', [x, z], d, 0.2, 0.2, y + h * 0.72, y + h * 0.95); return true; }
  if (/septic|gerbang|lampu/.test(id)) return false;
  const hh = Math.min(h, 0.55), m = meta.materials.find((k) => !/kaca|air|lampu/.test(k)) ?? 'kayu_jati';
  if (w * dz < 0.12) return false;
  b.balok(m, [x, z], d, w * 0.46, dz * 0.42, y + (h > 0.6 ? 0.1 : 0), y + hh);
  return true;
}
