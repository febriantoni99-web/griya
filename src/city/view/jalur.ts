/**
 * Bentuk rel dan jadwal kereta sebuah jalur. Murni tanpa gambar; satuan meter kota dan detik tampil.
 *
 * Tiap jalur berel ganda dan kereta berjalan di kanan. Di stasiun ujung kereta berhenti, berbalik arah, lalu pindah rel lewat wesel
 * tepat di luar stasiun. Letak kereta adalah fungsi waktu semata (jadwal melingkar dengan selang tetap), jadi dua kereta tidak pernah
 * berebut rel dan palang perlintasan bisa tahu lebih dulu kapan kereta lewat.
 */
import { CELL, MAP, RAIL, type Building, type RailKind } from '../types';
import type { RailLine } from '../rel';

const H = CELL / 2;
/** Jari-jari tikungan, dan geseran rel dalam dan luar di sana: gerbong panjang memotong busur, jadi jarak kedua rel harus lebih lebar. */
const TIKUNG = 16, DALAM = 1.6, TEPI_LUAR = 4.5;
/** Ukuran per jenis rel: jarak rel dari sumbu, tinggi kepala rel, dan kereta yang berjalan di atasnya. */
export const UKURAN: Record<RailKind, { geser: number; y: number; model: string; langkah: number; panjang: number; vmax: number; peron: [number, number]; lebarPeron: [number, number]; yPeron: number }> = {
  // peron = letak kedua rel di model stasiun, meter ke arah muka stasiun (lihat scripts/blender/packs/city_d_rel.py)
  1: { geser: 2, y: 0.2, model: 'kereta_komuter', langkah: 20.7, panjang: 20.4, vmax: 17, peron: [-2.5, -6.3], lebarPeron: [0.6, -0.8], yPeron: 1 },
  2: { geser: 2.1, y: 7.6, model: 'kereta_mrt', langkah: 18.4, panjang: 18.07, vmax: 19, peron: [2.6, -4.6], lebarPeron: [0.9, -2.9], yPeron: 8.5 },
};
export const SINGGAH = 9, SELANG = 55, MAKS_KERETA = 4;
const GAS = 0.9, REM = 1, SAMPING = 1.7, LUAR = 46;

export const pusatPetak = (c: number): [number, number] => [((c % MAP) + 0.5) * CELL, (Math.floor(c / MAP) + 0.5) * CELL];
const lembut = (t: number): number => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const lipat = (h: number): number => { while (h > Math.PI) h -= 2 * Math.PI; while (h < -Math.PI) h += 2 * Math.PI; return h; };

/* ---------------------------------------------------------------- sumbu jalur */

export interface Titik { x: number; z: number; h: number }
/** Garis tengah jalur, dicuplik tiap ± 1 m; di luar ujungnya diteruskan lurus (jalur lingkar: berputar). */
export class Poros {
  readonly L: number; readonly n: number; private readonly ds: number;
  readonly x: Float64Array; readonly z: Float64Array; readonly h: Float64Array;
  /** tikungan: rentang jarak dan sisi dalamnya (1 = kiri) */
  readonly busur: { a: number; b: number; dalam: 1 | -1 }[] = [];
  constructor(readonly line: RailLine, readonly loop: boolean, arah: number) {
    const P: { x: number; z: number }[] = line.cells.map((c) => { const [x, z] = pusatPetak(c); return { x, z }; }), N = P.length;
    const dir = (a: number, b: number): [number, number] => [Math.sign(P[b].x - P[a].x), Math.sign(P[b].z - P[a].z)];
    const at = new Set<number>();
    for (const s of line.stops) for (let k = s.from; k <= s.to; k++) at.add(k);
    // tikungan: petak yang arah masuk dan keluarnya berbeda
    const sudut: { k: number; a: [number, number]; b: [number, number]; r: number }[] = [];
    for (let k = loop ? 0 : 1; k < (loop ? N : N - 1); k++) {
      const a = dir((k + N - 1) % N, k), b = dir(k, (k + 1) % N);
      if (a[0] !== b[0] || a[1] !== b[1]) sudut.push({ k, a, b, r: TIKUNG });
    }
    sudut.forEach((s, i) => {
      for (const [o, tanda] of [[sudut[i - 1] ?? (loop ? sudut[sudut.length - 1] : undefined), -1], [sudut[i + 1] ?? (loop ? sudut[0] : undefined), 1]] as const) if (o && o !== s) s.r = Math.min(s.r, ((((o.k - s.k) * tanda + N) % N) * CELL) / 2);
      for (let j = 1; j <= 2; j++) for (const t of [-1, 1]) if (at.has((s.k + t * j + N) % N) && (loop || (s.k + t * j >= 0 && s.k + t * j < N))) s.r = Math.min(s.r, j * CELL - H);
      if (!loop) s.r = Math.min(s.r, s.k * CELL + H, (N - 1 - s.k) * CELL + H);
    });
    const xs: number[] = [], zs: number[] = [], hs: number[] = [], lengkung: [number, number, 1 | -1][] = [];
    const titik = (x: number, z: number, h: number) => { xs.push(x); zs.push(z); hs.push(h); };
    const lurus = (x0: number, z0: number, x1: number, z1: number) => { const l = Math.hypot(x1 - x0, z1 - z0), h = Math.atan2(x1 - x0, z1 - z0); if (l < 1e-6) return; titik(x0, z0, h); titik(x1, z1, h); };
    const busur = (s: (typeof sudut)[number]) => {
      const { x, z } = P[s.k], r = s.r, cx = x - s.a[0] * r + s.b[0] * r, cz = z - s.a[1] * r + s.b[1] * r, h0 = Math.atan2(s.a[0], s.a[1]), d = lipat(Math.atan2(s.b[0], s.b[1]) - h0), m = Math.max(8, Math.ceil(r));
      lengkung.push([xs.length, xs.length + m, d > 0 ? 1 : -1]);
      for (let i = 0; i <= m; i++) { const f = (Math.PI / 2) * (i / m); titik(cx - s.b[0] * r * Math.cos(f) + s.a[0] * r * Math.sin(f), cz - s.b[1] * r * Math.cos(f) + s.a[1] * r * Math.sin(f), h0 + (d * i) / m); }
    };
    if (loop && sudut.length) {
      // mulai di tengah ruas lurus sebelum tikungan pertama
      const a = sudut[sudut.length - 1], b = sudut[0], g = (((b.k - a.k + N) % N) || N) * CELL, m = { x: P[b.k].x - (b.a[0] * g) / 2, z: P[b.k].z - (b.a[1] * g) / 2 };
      let px = m.x, pz = m.z;
      for (const s of sudut) { lurus(px, pz, P[s.k].x - s.a[0] * s.r, P[s.k].z - s.a[1] * s.r); busur(s); px = P[s.k].x + s.b[0] * s.r; pz = P[s.k].z + s.b[1] * s.r; }
      lurus(px, pz, m.x, m.z);
    } else {
      const a: [number, number] = N > 1 ? dir(0, 1) : arah ? [1, 0] : [0, 1], b = N > 1 ? dir(N - 2, N - 1) : a;
      let px = P[0].x - a[0] * H, pz = P[0].z - a[1] * H;
      for (const s of sudut) { lurus(px, pz, P[s.k].x - s.a[0] * s.r, P[s.k].z - s.a[1] * s.r); busur(s); px = P[s.k].x + s.b[0] * s.r; pz = P[s.k].z + s.b[1] * s.r; }
      lurus(px, pz, P[N - 1].x + b[0] * H, P[N - 1].z + b[1] * H);
    }
    // cuplik ulang berjarak sama
    const C = [0];
    for (let i = 1; i < xs.length; i++) C.push(C[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
    for (const [a, b, dalam] of lengkung) this.busur.push({ a: C[a], b: C[b], dalam });
    this.L = C[C.length - 1]; this.n = Math.max(2, Math.ceil(this.L)); this.ds = this.L / this.n;
    this.x = new Float64Array(this.n + 1); this.z = new Float64Array(this.n + 1); this.h = new Float64Array(this.n + 1);
    for (let i = 0, j = 1; i <= this.n; i++) {
      const s = i * this.ds;
      while (j < C.length - 1 && C[j] < s) j++;
      const f = Math.min(1, Math.max(0, (s - C[j - 1]) / (C[j] - C[j - 1] || 1)));
      this.x[i] = xs[j - 1] + (xs[j] - xs[j - 1]) * f; this.z[i] = zs[j - 1] + (zs[j] - zs[j - 1]) * f; this.h[i] = hs[j - 1] + lipat(hs[j] - hs[j - 1]) * f;
    }
  }
  /** titik pada jarak s dengan geseran `o` meter ke kiri arah jalur */
  di(s: number, o: number, out: Titik): Titik {
    let lebih = 0;
    if (this.loop) s = ((s % this.L) + this.L) % this.L; else if (s < 0) { lebih = s; s = 0; } else if (s > this.L) { lebih = s - this.L; s = this.L; }
    const u = s / this.ds, i = Math.min(this.n - 1, Math.floor(u)), f = u - i, h = this.h[i] + lipat(this.h[i + 1] - this.h[i]) * f, sn = Math.sin(h), cs = Math.cos(h);
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * f + cs * o + sn * lebih; out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * f - sn * o + cs * lebih; out.h = h;
    return out;
  }
  /** jarak s titik sumbu terdekat */
  dekat(x: number, z: number): { s: number; d: number } {
    let best = 0, top = Infinity;
    for (let i = 0; i <= this.n; i++) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < top) { top = d; best = i; } }
    return { s: best * this.ds, d: Math.sqrt(top) };
  }
}

/* ---------------------------------------------------------------- jalur dan perhentian */

export interface Henti { id: number; s: number; setengah: number; kiri: number; kanan: number; lebar: number }
/** Satu perjalanan antarstasiun: lintasan dicuplik rata, dengan perpanjangan LUAR meter di kedua ujung untuk badan kereta. */
export interface Kaki { dari: number; ke: number; arah: 1 | -1; L: number; ds: number; m: number; x: Float64Array; z: Float64Array; h: Float64Array; t: Float64Array; mulai: number; balik: boolean; rel: 'kiri' | 'kanan'; wesel: [number, number] | null }
export interface Layanan { kaki: Kaki[]; T: number; jumlah: number; geser: number }
export interface Gerbong { x: number; z: number; h: number; ujung: 0 | 1 | -1 }
export interface Kereta { nomor: number; kaki: Kaki; u: number; v: number; /** sisa detik berhenti di stasiun, 0 bila berjalan */ henti: number; stasiun: number; badan: Gerbong[] }

const T0: Titik = { x: 0, z: 0, h: 0 }, T1: Titik = { x: 0, z: 0, h: 0 };

export class Jalur {
  readonly poros: Poros; readonly henti: Henti[]; readonly layanan: Layanan[] = []; readonly gerbong: number;
  /** petak rel di jalan -> jendela waktu palang tertutup tiap layanan */
  readonly lintasan = new Map<number, { s: number; jendela: [number, number][][] }>();
  constructor(readonly line: RailLine, stasiun: ReadonlyMap<number, Building>, road: Uint8Array) {
    const U = UKURAN[line.kind], loop = line.loop && line.cells.length > 7;
    this.poros = new Poros(line, loop, road[line.cells[0]] ? 1 : 0);
    this.henti = line.stops.map((q) => {
      const b = stasiun.get(q.id)!, th = (b.rot * Math.PI) / 2, cx = (b.x + b.w / 2) * CELL, cz = (b.z + b.d / 2) * CELL, { s } = this.poros.dekat(cx, cz);
      this.poros.di(s, 0, T0);
      const muka = Math.sin(th) * Math.cos(T0.h) - Math.cos(th) * Math.sin(T0.h) > 0 ? 1 : -1, o = U.peron.map((p) => p * muka);
      return { id: q.id, s, setengah: (Math.max(b.w, b.d) * CELL) / 2, kiri: Math.max(...o), kanan: Math.min(...o), lebar: 0 };
    }).sort((a, b) => a.s - b.s);
    // rel kembali ke jarak biasa dalam 32 m dari stasiun, atau separuh jarak ke stasiun berikutnya
    const K = this.henti.length;
    this.henti.forEach((h, i) => {
      const gap = (j: number) => { const o = this.henti[(j + K) % K]; if (o === h || (!loop && (j < 0 || j >= K))) return 64; let d = Math.abs(o.s - h.s); if (loop) d = Math.min(d, this.poros.L - d); return d - o.setengah - h.setengah; };
      h.lebar = Math.max(1, Math.min(32, gap(i - 1) / 2, gap(i + 1) / 2));
    });
    // gerbong ketiga hanya bila ujungnya tidak menutup perlintasan atau menjorok ke luar rel
    const longgar = this.line.kind === RAIL.krl && line.stops.every((q) => [q.from - 1, q.to + 1].every((k) => { const c = line.cells[loop ? (k + line.cells.length) % line.cells.length : k]; return c !== undefined && !road[c]; }));
    this.gerbong = longgar ? 3 : 2;
    if (K > 1 && this.henti.every((h, i) => i === 0 || h.s - this.henti[i - 1].s - h.setengah - this.henti[i - 1].setengah > 30)) this.jadwal(loop);
    if (line.kind === RAIL.krl) for (const c of line.cells) if (road[c]) { const [x, z] = pusatPetak(c), s = this.poros.dekat(x, z).s; this.lintasan.set(c, { s, jendela: this.layanan.map((l) => this.jendela(l, x, z)) }); }
  }
  /** geseran rel dari sumbu pada jarak s */
  geser(rel: 'kiri' | 'kanan', s: number): number {
    const biasa = UKURAN[this.line.kind].geser * (rel === 'kiri' ? 1 : -1);
    let w = 0, o = biasa;
    for (const h of this.henti) {
      let d = Math.abs(s - h.s);
      if (this.poros.loop) { d %= this.poros.L; d = Math.min(d, this.poros.L - d); }
      const k = 1 - lembut((d - h.setengah) / h.lebar);
      if (k > w) { w = k; o = h[rel]; }
    }
    const { busur, loop, L } = this.poros;
    let t = 0, lebar = 0;
    busur.forEach((b, i) => {
      const jarak = (p: number, q: number) => { let d = p - q; if (loop) d = ((d % L) + L) % L; return d; }, kanan = busur[i + 1] ?? (loop ? busur[0] : undefined), kiri = busur[i - 1] ?? (loop ? busur[busur.length - 1] : undefined);
      let d: number, celah: number | undefined;
      if (loop) { const m = jarak(s, b.a); if (m <= jarak(b.b, b.a) + 1e-9) d = 0; else { const maju = jarak(s, b.b), mundur = jarak(b.a, s); d = Math.min(maju, mundur); celah = maju < mundur ? kanan && jarak(kanan.a, b.b) : kiri && jarak(b.a, kiri.b); } }
      else { d = s < b.a ? b.a - s : s > b.b ? s - b.b : 0; celah = s < b.a ? kiri && b.a - kiri.b : kanan && kanan.a - b.b; }
      const k = 1 - lembut(d / Math.max(1, Math.min(12, (celah ?? 99) / 2)));
      if (k > t) { t = k; lebar = (rel === 'kiri' ? 1 : -1) * ((rel === 'kiri') === (b.dalam > 0) ? DALAM : TEPI_LUAR) - biasa; }
    });
    return biasa + (o - biasa) * w + lebar * t * (1 - w);
  }
  private get setengah(): number { return (this.gerbong * UKURAN[this.line.kind].langkah) / 2; }
  /** titik berhenti di stasiun ke-i; kereta yang lebih panjang dari peron digeser ke dalam di ujung jalur */
  private berhenti(i: number): number {
    const h = this.henti[i];
    if (this.poros.loop) return h.s;
    return Math.min(Math.max(h.s, this.setengah + 0.4), this.poros.L - this.setengah - 0.4);
  }
  private jadwal(loop: boolean): void {
    const K = this.henti.length;
    if (loop) {
      for (const arah of [1, -1] as const) {
        const kaki: Kaki[] = [];
        for (let k = 0; k < K; k++) { const a = arah > 0 ? k : (K - k) % K, b = (a + arah + K) % K; kaki.push(this.buat(a, b, arah, arah > 0 ? 'kanan' : 'kiri', false, loop)); }
        this.tutup(kaki, arah > 0 ? 0 : 0.37);
      }
      return;
    }
    const kaki: Kaki[] = [];
    for (let i = 0; i + 1 < K; i++) kaki.push(this.buat(i, i + 1, 1, 'kanan', i === 0, false));
    for (let i = K - 1; i > 0; i--) kaki.push(this.buat(i, i - 1, -1, 'kiri', i === K - 1, false));
    kaki[K - 2].balik = kaki[kaki.length - 1].balik = true;
    this.tutup(kaki, 0);
  }
  private tutup(kaki: Kaki[], geser: number): void {
    let T = 0;
    for (const k of kaki) { T += SINGGAH; k.mulai = T; T += k.t[k.t.length - 1]; }
    this.layanan.push({ kaki, T, jumlah: Math.min(MAKS_KERETA, Math.max(1, Math.floor(T / SELANG))), geser });
  }
  /** Perjalanan dari perhentian a ke b pada rel `rel`; `pindah` = berangkat dari rel seberang lalu melewati wesel. */
  private buat(a: number, b: number, arah: 1 | -1, rel: 'kiri' | 'kanan', pindah: boolean, loop: boolean): Kaki {
    const { poros } = this, sa = this.berhenti(a);
    let sb = this.berhenti(b);
    if (loop && (sb - sa) * arah <= 0) sb += arah * poros.L;
    const lain = rel === 'kiri' ? 'kanan' : 'kiri', ha = this.henti[a], hb = this.henti[b], jarak = Math.abs(sb - sa) - ha.setengah - hb.setengah;
    const w0 = Math.max(ha.setengah, Math.abs(ha.s - sa) + this.setengah) + 2, wl = Math.max(8, Math.min(44, jarak - (w0 - ha.setengah) - 4)), wesel: [number, number] | null = pindah ? [ha.s + arah * w0, ha.s + arah * (w0 + wl)] : null;
    const o = (s: number) => { if (!wesel) return this.geser(rel, s); const k = lembut((s - wesel[0]) / (wesel[1] - wesel[0])); return this.geser(lain, s) * (1 - k) + this.geser(rel, s) * k; };
    const xs: number[] = [], zs: number[] = [], C: number[] = [], langkah = 0.5, total = Math.abs(sb - sa) + 2 * LUAR, N = Math.ceil(total / langkah);
    let ca = 0, cb = 0;
    for (let i = 0; i <= N; i++) {
      const e = -LUAR + (total * i) / N, s = sa + arah * e;
      poros.di(s, o(s), T0);
      xs.push(T0.x); zs.push(T0.z); C.push(i ? C[i - 1] + Math.hypot(T0.x - xs[i - 1], T0.z - zs[i - 1]) : 0);
      if (e <= 0) ca = C[i]; if (e <= total - 2 * LUAR) cb = C[i];
    }
    const L = cb - ca, n = Math.max(4, Math.ceil(L)), ds = L / n, m = Math.floor((LUAR - 4) / ds), size = n + 2 * m + 1, x = new Float64Array(size), z = new Float64Array(size), h = new Float64Array(size);
    for (let i = 0, j = 1; i < size; i++) {
      const s = ca + (i - m) * ds;
      while (j < C.length - 1 && C[j] < s) j++;
      const f = Math.min(1, Math.max(0, (s - C[j - 1]) / (C[j] - C[j - 1] || 1)));
      x[i] = xs[j - 1] + (xs[j] - xs[j - 1]) * f; z[i] = zs[j - 1] + (zs[j] - zs[j - 1]) * f;
    }
    for (let i = 0; i < size; i++) { const p = Math.max(0, i - 1), q = Math.min(size - 1, i + 1), r = Math.atan2(x[q] - x[p], z[q] - z[p]); h[i] = i ? h[i - 1] + lipat(r - h[i - 1]) : r; }
    // laju: dibatasi tikungan, lalu gas dan rem
    const { vmax } = UKURAN[this.line.kind], v = new Float64Array(n + 1), t = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) { const p = i + m, k = Math.abs(h[Math.min(size - 1, p + 4)] - h[Math.max(0, p - 4)]) / (8 * ds); v[i] = Math.min(vmax, Math.sqrt(SAMPING / Math.max(1e-4, k))); }
    v[0] = v[n] = 0;
    for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * GAS * ds));
    for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * REM * ds));
    for (let i = 1; i <= n; i++) t[i] = t[i - 1] + (2 * ds) / Math.max(0.05, v[i - 1] + v[i]);
    return { dari: a, ke: b, arah, L, ds, m, x, z, h, t, mulai: 0, balik: false, rel, wesel };
  }

  /** jarak yang ditempuh `w` detik setelah berangkat, dan lajunya */
  private tempuh(k: Kaki, w: number): [number, number] {
    const { t } = k, n = t.length - 1;
    if (w <= 0) return [0, 0];
    if (w >= t[n]) return [k.L, 0];
    let a = 0, b = n;
    while (b - a > 1) { const c = (a + b) >> 1; if (t[c] <= w) a = c; else b = c; }
    return [(a + (w - t[a]) / (t[b] - t[a])) * k.ds, k.ds / (t[b] - t[a])];
  }
  private waktuDi(k: Kaki, u: number): number { const p = Math.min(k.t.length - 1, Math.max(0, u / k.ds)), i = Math.min(k.t.length - 2, Math.floor(p)); return k.t[i] + (k.t[i + 1] - k.t[i]) * (p - i); }
  private titikKaki(k: Kaki, u: number, out: Titik): void {
    const p = Math.min(k.x.length - 1.001, Math.max(0, u / k.ds + k.m)), i = Math.floor(p), f = p - i;
    out.x = k.x[i] + (k.x[i + 1] - k.x[i]) * f; out.z = k.z[i] + (k.z[i + 1] - k.z[i]) * f; out.h = k.h[i];
  }
  /** Semua kereta pada saat ini. */
  kereta(waktu: number): Kereta[] {
    const out: Kereta[] = [], U = UKURAN[this.line.kind];
    this.layanan.forEach((l, q) => {
      for (let n = 0; n < l.jumlah; n++) {
        const t = (((waktu + (n / l.jumlah + l.geser) * l.T) % l.T) + l.T) % l.T;
        let k = l.kaki[l.kaki.length - 1];
        for (const c of l.kaki) if (t < c.mulai + c.t[c.t.length - 1]) { k = c; break; }
        const [u, v] = this.tempuh(k, t - k.mulai), badan: Gerbong[] = [], w = U.panjang * 0.34;
        for (let g = 0; g < this.gerbong; g++) {
          const c = u + (g - (this.gerbong - 1) / 2) * U.langkah;
          this.titikKaki(k, c + w, T0); this.titikKaki(k, c - w, T1);
          const ujung = g === this.gerbong - 1 ? 1 : g === 0 ? -1 : 0;
          badan.push({ x: (T0.x + T1.x) / 2, z: (T0.z + T1.z) / 2, h: Math.atan2(T0.x - T1.x, T0.z - T1.z) + (ujung < 0 ? Math.PI : 0), ujung });
        }
        const henti = Math.max(0, k.mulai - t);
        out.push({ nomor: q * 16 + n, kaki: k, u, v, henti, stasiun: henti > 0 ? this.henti[k.dari].id : 0, badan });
      }
    });
    return out;
  }
  /** Rentang waktu (dalam satu putaran jadwal) saat kereta layanan ini mendekati atau berada di perlintasan. */
  private jendela(l: Layanan, x: number, z: number): [number, number][] {
    const out: [number, number][] = [], half = this.setengah;
    for (const k of l.kaki) {
      let best = -1, top = 7;
      for (let i = k.m; i < k.x.length - k.m; i++) { const d = Math.hypot(k.x[i] - x, k.z[i] - z); if (d < top) { top = d; best = i; } }
      if (best < 0) continue;
      const u = (best - k.m) * k.ds;
      out.push([k.mulai + this.waktuDi(k, u - half - 8) - 8, k.mulai + this.waktuDi(k, u + half + 5) + 0.6]);
    }
    return out;
  }
  tertutup(cell: number, waktu: number): boolean {
    const p = this.lintasan.get(cell);
    return !!p && this.layanan.some((l, q) => {
      for (let n = 0; n < l.jumlah; n++) {
        const t = (((waktu + (n / l.jumlah + l.geser) * l.T) % l.T) + l.T) % l.T;
        for (const [a, b] of p.jendela[q]) if ((t >= a && t <= b) || (t - l.T >= a && t - l.T <= b) || (t + l.T >= a && t + l.T <= b)) return true;
      }
      return false;
    });
  }
}

/** Rel untuk digambar: kedua rel penuh dan wesel di stasiun ujung. */
export function lintasanRel(j: Jalur): { rel: 'kiri' | 'kanan' | 'wesel'; titik: Titik[] }[] {
  const { poros } = j, n = Math.max(1, Math.round(poros.L / 2)), out: { rel: 'kiri' | 'kanan' | 'wesel'; titik: Titik[] }[] = [];
  const garis = (rel: 'kiri' | 'kanan' | 'wesel', a: number, b: number, o: (s: number) => number) => {
    const m = Math.max(1, Math.round(Math.abs(b - a) / 2)), titik: Titik[] = [];
    for (let i = 0; i <= m; i++) { const s = a + ((b - a) * i) / m; titik.push({ ...poros.di(s, o(s), T0) }); }
    // arah menurut garis yang sudah digeser
    titik.forEach((p, i) => { const q0 = titik[Math.max(0, i - 1)], q1 = titik[Math.min(m, i + 1)]; p.h = Math.atan2(q1.x - q0.x, q1.z - q0.z); });
    out.push({ rel, titik });
  };
  for (const rel of ['kiri', 'kanan'] as const) garis(rel, 0, poros.loop ? poros.L - 1e-6 : (poros.L * n) / n, (s) => j.geser(rel, s));
  for (const l of j.layanan) for (const k of l.kaki) if (k.wesel) { const [a, b] = k.wesel, lain = k.rel === 'kiri' ? 'kanan' : 'kiri'; garis('wesel', a, b, (s) => { const f = lembut((s - a) / (b - a)); return j.geser(lain, s) * (1 - f) + j.geser(k.rel, s) * f; }); }
  return out;
}
