/**
 * Pejalan kaki di trotoar: keluar pintu, menyusuri sisi jalan, menunggu sebelum melintas, menyeberang bila tujuannya di sisi lain,
 * lalu masuk atau berdiam di taman, halte, dan lokasi pembangunan. Murni tanpa gambar.
 */
import { ROAD_SIZE, ROAD_Y, DIRS } from '../roads';
import type { RoadKind } from '../../types';
import { H, STEP, balik, kiri, pusat, type Akses, type Graf, type Medan } from './graf';
import type { Lalin } from './lalin';
import { GAYA, type Rupa } from './orang';

const PINTU = 9.3;                 // meter dari sumbu jalan ke pintu halaman
export interface Pejalan {
  id: number; warga: number; rupa: Rupa; tag?: string;
  fase: 'lurus' | 'jalan' | 'tunggu' | 'diam' | 'bolak';
  cell: number; a: number; b: number; sisi: 1 | -1; u: number;
  /** lintasan di petak ini: titik (x, z), panjang kumulatif, dan lengan persimpangan yang dilintasi tiap ruas (-1 = trotoar) */
  P: number[]; C: number[]; lintas: number[]; L: number;
  medan: Medan | null; tujuan: Akses | null;
  /** titik tujuan fase lurus dan apa yang terjadi sesudahnya */
  ke: [number, number]; lalu: 'jalan' | 'sampai' | 'diam';
  zona: number; klaim: number; sabar: number; turun: (() => void) | null;
  laju: number; geser: number; sisa: number; gaya: number;
  /** untuk 'bolak': dua titik kerja */
  dari: [number, number];
  x: number; y: number; z: number; h: number; ayun: number; langkah: number; selesai: boolean;
  tiba?: (p: Pejalan) => void;
  /** tinggi lantai saat tidak di jalan (peron stasiun) */
  dasar: number;
  /** menunggu angkutan: petak halte (>= 0) dan sisinya, atau nomor stasiun */
  halte: number; tepi: number; stasiun: number;
}
export interface PermintaanJalan {
  warga: number; rupa: Rupa; dari: Akses | null; ke: Akses; laju: number; mulai?: { cell: number; a: number };
  /** sesampainya: berdiam di titik ini selama sekian detik, atau langsung masuk */
  singgah?: { x: number; z: number; detik: number; gaya: number }; tiba?: (p: Pejalan) => void; acak: number;
}

export class Trotoar {
  readonly list: Pejalan[] = [];
  private nomor = 1;
  constructor(readonly g: Graf, readonly lalin: Lalin) {}
  bersih(): void { for (const p of this.list) this.lepas(p); this.list.length = 0; }

  /** Berjalan lurus ke satu titik lalu `tiba` (naik bus atau kereta, keluar peron). */
  ke(p: Pejalan, x: number, z: number, tiba: (p: Pejalan) => void): void { p.turun?.(); p.turun = null; p.fase = 'lurus'; p.tag = undefined; p.lalu = 'sampai'; p.ke = [x, z]; p.tiba = tiba; p.halte = -1; p.stasiun = 0; }
  private kosongan(warga: number, rupa: Rupa, x: number, z: number): Pejalan {
    return {
      id: this.nomor++, warga, rupa, fase: 'diam', cell: -1, a: 0, b: 0, sisi: 1, u: 0, P: [], C: [], lintas: [], L: 0, medan: null, tujuan: null, ke: [x, z], lalu: 'sampai', zona: -1, klaim: -1, sabar: 0, turun: null,
      dasar: 0.04, halte: -1, tepi: 0, stasiun: 0, laju: 1.3, geser: 0, sisa: 0, gaya: GAYA.diam, dari: [x, z], x, y: 0.04, z, h: 0, ayun: 0, langkah: this.nomor * 1.7, selesai: false,
    };
  }
  /** Orang yang tetap di satu tempat atau mondar-mandir (pekerja bangunan). */
  tempatkan(warga: number, rupa: Rupa, x: number, z: number, h: number, gaya: number, ke?: [number, number], laju = 1.1): Pejalan {
    const p = this.kosongan(warga, rupa, x, z);
    p.h = h; p.gaya = gaya; p.sisa = Infinity; p.laju = laju;
    if (ke) { p.fase = 'bolak'; p.ke = ke; p.sisa = 0; }
    this.list.push(p);
    return p;
  }
  muncul(q: PermintaanJalan): Pejalan | null {
    const { g } = this, medan = g.ke(q.ke.cell), cell = q.mulai?.cell ?? q.dari!.cell;
    if (!g.kind[cell] || medan.jarak[cell] === 65535) return null;
    const a0 = q.mulai?.a ?? -1, b = cell === q.ke.cell ? (g.mask[cell] & 1 ? 0 : g.mask[cell] & 2 ? 1 : g.mask[cell] & 4 ? 2 : 3) : g.arah(medan, cell, a0);
    if (b < 0) return null;
    const a = a0 < 0 ? b : a0, [cx, cz] = pusat(cell), p = this.kosongan(q.warga, q.rupa, cx, cz);
    p.medan = medan; p.tujuan = q.ke; p.laju = q.laju; p.geser = (q.acak - 0.5) * 0.9; p.cell = cell; p.a = a; p.b = b; p.tiba = q.tiba;
    p.sisi = q.dari && !q.mulai ? (q.dari.sisi === balik(kiri(a)) ? -1 : 1) : q.acak < 0.5 ? 1 : -1;
    if (q.singgah) { p.lalu = 'diam'; p.dari = [q.singgah.x, q.singgah.z]; p.sisa = q.singgah.detik; p.gaya = q.singgah.gaya; }
    this.jalur(p);
    if (q.mulai) { p.fase = 'jalan'; p.u = 0.1; }
    else {
      const [dx, dz] = DIRS[q.dari!.sisi], s = (q.acak - 0.5) * 6;
      p.x = cx + dx * PINTU + dz * s; p.z = cz + dz * PINTU + dx * s;
      p.u = Math.max(0.5, Math.min(p.L - 0.5, H + s * 0.4 * (dx * DIRS[a][1] + dz * DIRS[a][0])));
      if (cell === q.ke.cell) { this.masuk(p); } else { p.fase = 'lurus'; this.titik(p, p.u); p.ke = [p.x, p.z]; p.x = cx + dx * PINTU + dz * s; p.z = cz + dz * PINTU + dx * s; p.tag = 'keluar'; }
    }
    this.list.push(p);
    return p;
  }

  /** Lintasan satu petak dalam kerangka (searah a, ke sisi pejalan): trotoar, sudut, dan zebra cross 6,75 m dari pusat. */
  private jalur(p: Pejalan): void {
    const { g } = this, [cx, cz] = pusat(p.cell), m = g.mask[p.cell], A = DIRS[p.a], samping = p.sisi > 0 ? kiri(p.a) : balik(kiri(p.a)), S = DIRS[samping], j = p.geser * 0.5;
    const oi = g.trotoar(p.cell, balik(p.a)) + j, oo = g.trotoar(p.cell, p.b) + j, simpang = g.derajat(p.cell) >= 3, lebar = (d: number) => ROAD_SIZE[(g.kind[p.cell + STEP[d]] || 1) as RoadKind].half;
    const T: [number, number, number][] = [[-H, oi, -1]], ada = (d: number) => !!(m & (1 << d)), Z = 6.75 + j;
    /** melintasi lengan samping, dari sudut dekat ke sudut jauh */
    const lintasSamping = () => { const h = lebar(samping) + 0.9, k = Math.min(7.3, oi + 0.9); T.push([-h - 0.8, k, -1], [-h, Z, -1], [h, Z, samping], [h + 0.8, k, -1]); };
    if (p.a === p.b) { if (simpang && ada(samping)) lintasSamping(); T.push([H, oo, -1]); }
    else if (p.b === balik(p.a)) T.push([0, oi, -1], [0, -oo, -1], [-H, -oo, -1]);
    else if (p.b === samping) {
      // belok ke sisi sendiri: menyusuri sudut dalam
      if (simpang) { const k = Math.min(7.3, Math.max(oi, oo) + 0.9); T.push([-k, k, -1]); }
      else for (const s of [30, 60]) T.push([-H + (H - oo) * Math.sin((s * Math.PI) / 180), H - (H - oi) * Math.cos((s * Math.PI) / 180), -1]);
      T.push([-oo, H, -1]);
    } else {
      if (!simpang) for (const s of [22, 45, 68]) T.push([-H + (H + oo) * Math.sin((s * Math.PI) / 180), -H + (H + oi) * Math.cos((s * Math.PI) / 180), -1]);
      else {
        const k = Math.min(7.3, Math.max(oi, oo) + 0.9);
        if (ada(samping)) lintasSamping(); else T.push([k, oi, -1]);
        if (ada(p.a)) { const h = lebar(p.a) + 0.9; T.push([Z, h, -1], [Z, -h, p.a], [k, -h - 0.8, -1]); }
      }
      T.push([oo, -H, -1]);
    }
    p.P.length = p.C.length = p.lintas.length = 0;
    let L = 0;
    T.forEach(([u, v, arm], i) => {
      const x = cx + A[0] * u + S[0] * v, z = cz + A[1] * u + S[1] * v;
      if (i) { L += Math.hypot(x - p.P[i * 2 - 2], z - p.P[i * 2 - 1]); p.lintas.push(arm); }
      p.P.push(x, z); p.C.push(L);
    });
    p.L = L;
  }
  private ruasKe(p: Pejalan, u: number): number { let i = 0; while (i < p.lintas.length - 1 && u >= p.C[i + 1]) i++; return i; }
  private titik(p: Pejalan, u: number): void {
    const i = this.ruasKe(p, u), P = p.P, f = Math.min(1, (u - p.C[i]) / (p.C[i + 1] - p.C[i] || 1));
    p.x = P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * f; p.z = P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * f;
  }
  private masuk(p: Pejalan): void {
    const t = p.tujuan!, [cx, cz] = pusat(p.cell), [dx, dz] = DIRS[t.sisi], s = p.geser * 5;
    p.fase = 'tunggu'; p.sabar = 0;
    p.ke = p.lalu === 'diam' ? [p.dari[0], p.dari[1]] : [cx + dx * PINTU + dz * s, cz + dz * PINTU + dx * s];
    if ((p.x - cx) * dx + (p.z - cz) * dz > 0) p.fase = 'lurus';                                  // sudah di sisi yang benar
  }
  private lepas(p: Pejalan): void {
    if (p.zona >= 0) { this.lalin.simpangDi(p.cell).pejalan[p.zona]--; p.zona = -1; }
    if (p.klaim >= 0) { this.lalin.simpangDi(p.cell).klaim[p.klaim]--; p.klaim = -1; }
    p.turun?.(); p.turun = null;
  }
  hapus(p: Pejalan): void { if (!p.selesai) { this.lepas(p); p.selesai = true; } }

  langkah(dt: number): void {
    const { g, list, lalin } = this;
    for (const p of list) {
      if (p.selesai) continue;
      const x0 = p.x, z0 = p.z;
      let gerak = false;
      if (p.fase === 'jalan') {
        let u = p.u + p.laju * dt;
        const arm = p.lintas[this.ruasKe(p, u)];
        if (arm !== p.zona) {
          if (p.zona >= 0) { lalin.simpangDi(p.cell).pejalan[p.zona]--; p.zona = -1; }
          if (arm >= 0) {
            if (g.derajat(p.cell) < 3 || lalin.bolehLintas(p.cell, arm)) {
              if (p.klaim >= 0) { lalin.simpangDi(p.cell).klaim[p.klaim]--; p.klaim = -1; }
              lalin.simpangDi(p.cell).pejalan[arm]++; p.zona = arm; p.sabar = 0;
            } else {
              u = p.u; p.sabar += dt;
              if (p.sabar > 2.5 && p.klaim < 0) { p.klaim = arm; lalin.simpangDi(p.cell).klaim[arm]++; }
            }
          }
        }
        gerak = u > p.u; p.u = u;
        this.titik(p, u);
        p.y = p.zona >= 0 || g.kind[p.cell] === 1 ? (p.zona >= 0 && g.kind[p.cell] > 1 ? ROAD_Y : -0.01) : 0.01;
        if (p.tujuan && p.cell === p.tujuan.cell && u >= Math.min(H, p.L - 0.6)) { this.lepas(p); this.masuk(p); }
        else if (u >= p.L) {
          this.lepas(p);
          const next = p.cell + STEP[p.b];
          if (!(g.mask[p.cell] & (1 << p.b)) || !g.kind[next]) { p.selesai = true; continue; }
          if (g.lintas[next] && lalin.palang(next)) { p.u = p.L - 0.01; gerak = false; continue; }
          p.cell = next; p.a = p.b; p.u = Math.max(0, u - p.L);
          const b = p.tujuan && next === p.tujuan.cell ? (g.mask[next] & (1 << p.a) ? p.a : g.arah(p.medan!, next, p.a)) : g.arah(p.medan!, next, p.a);
          p.b = b < 0 ? p.a : b;
          this.jalur(p);
        }
      } else if (p.fase === 'tunggu') {
        // menyeberang di tengah ruas
        p.sabar += dt;
        const lurus = g.mask[p.cell] & 5 ? 0 : 1, [cx, cz] = pusat(p.cell), s = lurus ? p.x - cx + H : p.z - cz + H;
        p.turun = lalin.seberang(p.cell, lurus, Math.max(1, Math.min(15, s)));
        if (p.turun) { p.fase = 'lurus'; p.tag = 'seberang'; } else if (p.sabar > 25) this.hapus(p);
      } else if (p.fase === 'lurus' || p.fase === 'bolak') {
        if (p.fase === 'bolak' && p.sisa > 0) {
          p.sisa -= dt;
          if (p.sisa <= 0) { const t = p.dari; p.dari = [p.x, p.z]; p.ke = t[0] === p.x && t[1] === p.z ? p.ke : t; }
        } else {
          const dx = p.ke[0] - p.x, dz = p.ke[1] - p.z, d = Math.hypot(dx, dz), s = p.laju * dt;
          if (d <= s) {
            p.x = p.ke[0]; p.z = p.ke[1];
            if (p.fase === 'bolak') p.sisa = 5 + (p.id % 5);
            else if (p.tag === 'keluar') { p.tag = undefined; p.fase = 'jalan'; }
            else if (p.lalu === 'diam') { p.turun?.(); p.turun = null; p.fase = 'diam'; p.tag = 'singgah'; p.h += 2; }
            else { p.tiba?.(p); this.hapus(p); }
          } else { p.x += (dx / d) * s; p.z += (dz / d) * s; gerak = true; }
          if (p.turun && p.tujuan) { const [cx, cz] = pusat(p.cell), [ax, az] = DIRS[p.tujuan.sisi]; const t = (p.x - cx) * ax + (p.z - cz) * az; p.y = Math.abs(t) < 3 ? ROAD_Y : 0.01; if (t > 3.6) { p.turun(); p.turun = null; } } else p.y = p.dasar;
        }
      } else if ((p.sisa -= dt) <= 0) { p.tiba?.(p); this.hapus(p); }
      if (gerak) {
        const ds = Math.hypot(p.x - x0, p.z - z0);
        if (ds > 1e-5) { let d = Math.atan2(p.x - x0, p.z - z0) - p.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; p.h += d * Math.min(1, dt * 9); }
        p.langkah += ds / (0.46 * p.rupa.skala);
        p.ayun = Math.min(1, p.ayun + dt * 5);
      } else { p.ayun = Math.max(0, p.ayun - dt * 5); if (p.gaya !== GAYA.diam && p.fase !== 'jalan') p.langkah += dt * 3.4; }
    }
    let n = 0;
    for (const p of list) if (!p.selesai) list[n++] = p;
    list.length = n;
  }
}
