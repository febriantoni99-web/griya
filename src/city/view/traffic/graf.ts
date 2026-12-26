/**
 * Graf jalan kota untuk kendaraan dan pejalan: jenis dan lengan tiap petak, medan arah ke tujuan, lengkung lajur, dan pintu masuk bangunan.
 * Murni tanpa gambar. Arah 0 = +Z, 1 = +X, 2 = -Z, 3 = -X; kiri dari arah d adalah (d + 1) % 4. Satuan meter kota.
 */
import { CELL, HOME, MAP, RAIL, cellIndex, inMap, type Building, type Grid } from '../../types';
import { DIRS, ROAD_SIZE, inHome, roadAt, roadMask } from '../roads';
import type { RoadKind } from '../../types';

export const H = CELL / 2;
export const kiri = (d: number): number => (d + 1) % 4;
export const balik = (d: number): number => (d + 2) % 4;
export const STEP = [MAP, 1, -MAP, -1];
export const pusat = (cell: number): [number, number] => [((cell % MAP) + 0.5) * CELL, (Math.floor(cell / MAP) + 0.5) * CELL];
/** lajur 0 = dalam, 1 = luar (hanya jalan raya), 2 = tepi untuk sepeda */
export const TEPI = 2;
const LAMBAT: Record<RoadKind, number> = { 1: 2.35, 2: 2.85, 3: 5.95 };
const BIAYA = [0, 5, 4, 3];

/** Jarak tempuh berbobot ke satu tujuan untuk semua petak jalan. */
export interface Medan { tujuan: number; jarak: Uint16Array; dipakai: number; dibuat: number }
export const JAUH = 65535;

export class Graf {
  readonly kind = new Uint8Array(MAP * MAP);
  readonly mask = new Uint8Array(MAP * MAP);
  /** petak yang harus dilewati bergiliran */
  readonly simpang = new Uint8Array(MAP * MAP);
  /** perlintasan kereta, dan petak berhalte */
  readonly lintas = new Uint8Array(MAP * MAP);
  readonly halte = new Uint8Array(MAP * MAP);
  /** biaya tambahan petak yang sedang macet, supaya perjalanan baru mencari jalan lain */
  readonly beban = new Uint8Array(MAP * MAP);
  /** detik tampil; medan arah dihitung ulang setelah 25 detik */
  waktu = 0;
  versi = 0;
  private medan = new Map<number, Medan>();
  private jam = 0;
  private readonly ember: number[][] = Array.from({ length: 32 }, () => []);

  bangun(g: Grid): void {
    this.versi++;
    this.medan.clear();
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) { const i = cellIndex(x, z); this.kind[i] = roadAt(g, x, z); this.mask[i] = this.kind[i] ? roadMask(g, x, z) : 0; this.lintas[i] = this.kind[i] && g.rail[i] & RAIL.krl ? 1 : 0; this.halte[i] = this.kind[i] && g.rail[i] & RAIL.halte ? 1 : 0; }
    // sambungan harus dua arah
    for (let i = 0; i < this.mask.length; i++) for (let d = 0; d < 4; d++) if (this.mask[i] & (1 << d) && !(this.mask[i + STEP[d]] & (1 << balik(d)))) this.mask[i] &= ~(1 << d);
    for (let i = 0; i < this.mask.length; i++) {
      const m = this.mask[i], n = this.derajat(i);
      let sempit = false;
      if (this.kind[i] === 3) for (let d = 0; d < 4; d++) if (m & (1 << d) && this.kind[i + STEP[d]] !== 3) sempit = true;
      this.simpang[i] = this.kind[i] && (n !== 2 || sempit || (m !== 5 && m !== 10)) ? 1 : 0;
    }
  }
  derajat(i: number): number { const m = this.mask[i]; return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1); }

  /** `lebar` = untuk kendaraan besar: jalan tanah dilewati hanya bila tak ada pilihan. */
  ke(tujuan: number, lebar = false): Medan {
    const key = tujuan * 2 + (lebar ? 1 : 0), ada = this.medan.get(key);
    if (ada && this.waktu - ada.dibuat < 25) { ada.dipakai = ++this.jam; return ada; }
    const jarak = new Uint16Array(MAP * MAP).fill(JAUH), { ember } = this, N = ember.length;
    let sisa = 1;
    jarak[tujuan] = 0; ember[0].push(tujuan);
    for (let d = 0; sisa > 0 && d < 60000; d++) {
      const b = ember[d % N];
      for (let k = 0; k < b.length; k++) {
        const i = b[k]; sisa--;
        if (jarak[i] !== d) continue;
        for (let a = 0; a < 4; a++) {
          if (!(this.mask[i] & (1 << a))) continue;
          const j = i + STEP[a], v = d + (lebar && this.kind[j] === 1 ? 7 : BIAYA[this.kind[j]]) + this.beban[j];
          if (v < jarak[j]) { jarak[j] = v; ember[v % N].push(j); sisa++; }
        }
      }
      b.length = 0;
    }
    for (const b of ember) b.length = 0;
    const m: Medan = { tujuan, jarak, dipakai: ++this.jam, dibuat: this.waktu };
    this.medan.set(key, m);
    if (this.medan.size > 160) {
      let tua = -1, u = Infinity;
      for (const [k, e] of this.medan) if (e.dipakai < u) { u = e.dipakai; tua = k; }
      this.medan.delete(tua);
    }
    return m;
  }
  punya(tujuan: number, lebar = false): boolean { const m = this.medan.get(tujuan * 2 + (lebar ? 1 : 0)); return !!m && this.waktu - m.dibuat < 25; }

  /** Arah berikutnya menuju tujuan; berputar balik hanya di jalan buntu. -1 bila tidak ada jalan. */
  arah(m: Medan, cell: number, masuk: number): number {
    let best = -1, top = JAUH;
    for (let a = 0; a < 4; a++) {
      if (!(this.mask[cell] & (1 << a)) || (masuk >= 0 && a === balik(masuk))) continue;
      const v = m.jarak[cell + STEP[a]];
      if (v < top) { top = v; best = a; }
    }
    return best >= 0 ? best : masuk >= 0 && this.mask[cell] & (1 << balik(masuk)) ? balik(masuk) : -1;
  }

  /** Geseran lajur dari sumbu pada sisi petak menuju arah d. */
  geser(cell: number, d: number, laju: number): number {
    const a = this.kind[cell] as RoadKind, n = this.mask[cell] & (1 << d) ? this.kind[cell + STEP[d]] : a, k = (Math.min(a, n) || 1) as RoadKind;
    if (laju === TEPI) return LAMBAT[k];
    const l = ROAD_SIZE[k].lanes;
    return l[Math.min(laju, l.length - 1)];
  }
  lajur(cell: number, laju: number): number { return laju === TEPI ? TEPI : this.kind[cell] === 3 ? laju : 0; }
  trotoar(cell: number, d: number): number {
    const a = this.kind[cell] as RoadKind, n = this.mask[cell] & (1 << d) ? this.kind[cell + STEP[d]] : a;
    return ROAD_SIZE[(Math.min(a, n) || 1) as RoadKind].walk;
  }
}

/* ---------------------------------------------------------------- lengkung lajur */

export interface Kurva { no: number; L: number; x: Float32Array; z: Float32Array; h: Float32Array }
const N = 16, kurvaCache = new Map<number, Kurva>();
/** Lintasan dari sisi masuk (menuju arah a) ke sisi keluar (arah b), relatif pusat petak. */
export function kurva(a: number, b: number, oi: number, oo: number): Kurva {
  const key = a + b * 4 + Math.round(oi * 20) * 16 + Math.round(oo * 20) * 16 * 256, ada = kurvaCache.get(key);
  if (ada) return ada;
  const [ax, az] = DIRS[a], [lx, lz] = DIRS[kiri(a)], [bx, bz] = DIRS[b], [mx, mz] = DIRS[kiri(b)];
  const ex = -ax * H + lx * oi, ez = -az * H + lz * oi, qx = bx * H + mx * oo, qz = bz * H + mz * oo;
  const da = (qx - ex) * ax + (qz - ez) * az, db = (qx - ex) * bx + (qz - ez) * bz, K = 0.5523;
  const h1 = a === b ? H * 0.7 : b === balik(a) ? H * 1.5 : Math.abs(da) * K, h2 = a === b ? H * 0.7 : b === balik(a) ? H * 1.5 : Math.abs(db) * K;
  const P = [ex, ez, ex + ax * h1, ez + az * h1, qx - bx * h2, qz - bz * h2, qx, qz], M = 64, px: number[] = [], pz: number[] = [], len = [0];
  for (let i = 0; i <= M; i++) {
    const t = i / M, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t;
    px.push(P[0] * c0 + P[2] * c1 + P[4] * c2 + P[6] * c3); pz.push(P[1] * c0 + P[3] * c1 + P[5] * c2 + P[7] * c3);
    if (i) len.push(len[i - 1] + Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]));
  }
  const L = len[M], k: Kurva = { no: kurvaCache.size, L, x: new Float32Array(N + 1), z: new Float32Array(N + 1), h: new Float32Array(N + 1) };
  for (let i = 0, j = 1; i <= N; i++) {
    const s = (L * i) / N;
    while (j < M && len[j] < s) j++;
    const f = (s - len[j - 1]) / (len[j] - len[j - 1] || 1);
    k.x[i] = px[j - 1] + (px[j] - px[j - 1]) * f; k.z[i] = pz[j - 1] + (pz[j] - pz[j - 1]) * f;
    let h = Math.atan2(px[j] - px[j - 1], pz[j] - pz[j - 1]);
    if (i) { while (h - k.h[i - 1] > Math.PI) h -= 2 * Math.PI; while (h - k.h[i - 1] < -Math.PI) h += 2 * Math.PI; }
    k.h[i] = h;
  }
  kurvaCache.set(key, k);
  return k;
}
/** Titik pada jarak s; di luar rentang diteruskan lurus. out = [x, z, arah] relatif pusat petak. */
export function titik(k: Kurva, s: number, out: Float64Array): void {
  const u = Math.min(N, Math.max(0, (s / k.L) * N)), i = Math.min(N - 1, Math.floor(u)), f = u - i;
  out[0] = k.x[i] + (k.x[i + 1] - k.x[i]) * f; out[1] = k.z[i] + (k.z[i + 1] - k.z[i]) * f; out[2] = k.h[i] + (k.h[i + 1] - k.h[i]) * f;
  const lebih = s < 0 ? s : s > k.L ? s - k.L : 0;
  if (lebih) { out[0] += Math.sin(out[2]) * lebih; out[1] += Math.cos(out[2]) * lebih; }
}
const konflikCache = new Map<number, boolean>();
/** Dua lintasan dalam satu persimpangan berpotongan atau bergabung; `lewat` = seperempat bagian p yang sudah kosong kembali. */
export function konflik(p: Kurva, q: Kurva, ruang: number, lewat = 0): boolean {
  const key = ((p.no * 4096 + q.no) * 64 + Math.round(ruang * 10)) * 4 + lewat, ada = konflikCache.get(key);
  if (ada !== undefined) return ada;
  let hit = false;
  for (let i = lewat * 4; i <= N && !hit; i++) for (let j = 0; j <= N; j++) if (Math.hypot(p.x[i] - q.x[j], p.z[i] - q.z[j]) < ruang) { hit = true; break; }
  konflikCache.set(key, hit);
  return hit;
}


/* ---------------------------------------------------------------- pintu masuk bangunan */

/** Petak jalan di depan bangunan; `sisi` = arah dari jalan ke bangunan, `maju` = geseran sepanjang jalan dari pusat petak. */
export interface Akses { cell: number; sisi: number }
export function akses(g: Graf, b: Pick<Building, 'x' | 'z' | 'w' | 'd' | 'rot' | 'model'>, bibit = 0): Akses | null {
  if (inHome(b.x, b.z)) {
    // kampung asal: rumah lama berderet di kedua sisi jalannya; petak kavling pemain dilewati
    const n = HOME.x1 - HOME.x0, k = HOME.x0 + (bibit % n), x = k >= HOME.cx ? k + 1 : k;
    return { cell: cellIndex(x, HOME.road), sisi: (bibit >> 4) & 1 ? 0 : 2 };
  }
  let best: Akses | null = null, top = -1;
  const coba = (x: number, z: number, sisi: number) => {
    if (!inMap(x, z)) return;
    const i = cellIndex(x, z);
    if (!g.kind[i] || g.lintas[i] || inHome(x, z)) return;
    // utamakan sisi muka, petak lurus, lalu yang terpilih acak agar tidak menumpuk di satu titik
    const v = (sisi === balik(b.rot) ? 100 : 0) + (g.simpang[i] ? 0 : 40) + ((Math.imul(i + bibit * 31, 2654435761) >>> 0) % 16) + 1;
    if (v > top) { top = v; best = { cell: i, sisi }; }
  };
  for (let x = b.x; x < b.x + b.w; x++) { coba(x, b.z + b.d, 2); coba(x, b.z - 1, 0); }
  for (let z = b.z; z < b.z + b.d; z++) { coba(b.x + b.w, z, 3); coba(b.x - 1, z, 1); }
  return best;
}
/** Jumlah petak antara dua petak (jarak siku). */
export const petakAntara = (a: number, b: number): number => Math.abs((a % MAP) - (b % MAP)) + Math.abs(Math.floor(a / MAP) - Math.floor(b / MAP));
