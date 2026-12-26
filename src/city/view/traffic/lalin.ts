/**
 * Gerak kendaraan: antre per lajur, bergiliran di persimpangan, keluar dari dan masuk ke halaman bangunan. Murni tanpa gambar.
 * Tiap lajur satu petak menyimpan antrean terurut dari yang terdepan; jarak ke kendaraan di depan membatasi laju dan juga posisi,
 * sehingga dua kendaraan di lajur yang sama tidak pernah saling menembus.
 */
import { DIRS } from '../roads';
import type { Rupa } from './orang';
import { STEP, TEPI, balik, kiri, konflik, kurva, pusat, titik, type Akses, type Graf, type Kurva, type Medan } from './graf';

const JARAK = 1.3, LEPAS = 7.4, BATAS_LAJU = [0, 6.5, 10.5, 14];

/** Isi antrean lajur: kendaraan, atau halangan diam (penyeberang, mobil yang sedang memotong). */
export interface Isi { s: number; len: number; v: number }
interface Ruas { cell: number; a: number; b: number; laju: number; k: Kurva }
export interface Kendaraan extends Isi {
  id: number; jenis: string; lebar: number; warga: number;
  cell: number; a: number; b: number; laju: number; pilih: number; k: Kurva;
  /** ruas sebelum dan sesudah ruas ini */
  lalu: Ruas | null; depan: Ruas | null; nb: number;
  medan: Medan; tujuan: Akses | null;
  /** 0 = di lajur, 1 = masih di halaman; `arahQ` -1 keluar ke jalan, +1 masuk halaman */
  q: number; arahQ: -1 | 0 | 1; park: [number, number]; halang: Isi | null; halangKey: number;
  vmax: number; umur: number; diam: number; pegang: { cell: number; sisa: number }[];
  besar: boolean; darurat: boolean; selesai: boolean; macet: boolean;
  /** sudah meninggalkan lajur menuju halaman */
  lepas: boolean;
  /** kendaraan dinas: tujuan berikutnya bila sampai, atau null untuk berhenti */
  lanjut?: (v: Kendaraan) => { medan: Medan; tujuan: Akses } | null;
  /** hasil gambar: posisi kota (meter), arah, tinggi */
  x: number; z: number; h: number;
  warna: number; tag?: string;
  /** angkutan umum: dipanggil saat berhenti di halte, mengembalikan lama berhenti (detik) */
  halte?: (v: Kendaraan) => number;
  sisaHalte: number; halteLalu: number;
  /** persimpangan di seberang rel yang sudah dipesan sebelum naik ke perlintasan, -1 = tidak ada */
  pesan: number;
  /** rupa pengendara roda dua, diisi lapisan gambar */
  rupa?: Rupa;
}
interface Lewat { v: Kendaraan; k: Kurva; a: number; b: number; laju: number }
interface Simpang { isi: Lewat[]; tunggu: Kendaraan[]; pejalan: Int8Array; klaim: Int8Array }

export interface Permintaan {
  jenis: string; len: number; lebar: number; warga: number; dari: Akses | null; ke: Akses; vmax: number; laju: number; besar?: boolean; darurat?: boolean; warna?: number; tag?: string;
  /** mulai di tengah jalan pada petak ini (bagian perjalanan yang jauh dilewati) */
  mulai?: { cell: number; a: number };
  lanjut?: Kendaraan['lanjut']; halte?: Kendaraan['halte'];
}

const t0 = new Float64Array(3), t1 = new Float64Array(3);
/** kendaraan panjang menyapu lebih lebar saat menikung */
const luas = (v: Kendaraan, a: number, b: number): number => (a !== b && v.len > 6.5 ? 1.4 : 0);
/** titik henti pusat bus di petak halte */
const HENTI = 9;
const halus = (t: number): number => t * t * (3 - 2 * t);

export class Lalin {
  readonly list: Kendaraan[] = [];
  private readonly lajur = new Map<number, Isi[]>();
  private readonly simpang = new Map<number, Simpang>();
  private nomor = 1;
  private hitung = 0;
  /** palang perlintasan di petak ini sedang turun */
  palang: (cell: number) => boolean = () => false;
  constructor(readonly g: Graf) {}

  bersih(): void { this.list.length = 0; this.lajur.clear(); this.simpang.clear(); }
  private kunci(cell: number, a: number, laju: number): number { return (cell * 4 + a) * 3 + laju; }
  antrean(cell: number, a: number, laju: number): Isi[] | undefined { return this.lajur.get(this.kunci(cell, a, laju)); }
  private masukkan(key: number, e: Isi): void {
    let l = this.lajur.get(key);
    if (!l) this.lajur.set(key, (l = []));
    let i = l.length;
    while (i > 0 && l[i - 1].s < e.s) i--;
    l.splice(i, 0, e);
  }
  private cabut(key: number, e: Isi): void { const l = this.lajur.get(key), i = l ? l.indexOf(e) : -1; if (i >= 0) l!.splice(i, 1); if (l && !l.length) this.lajur.delete(key); }
  simpangDi(cell: number): Simpang { let s = this.simpang.get(cell); if (!s) this.simpang.set(cell, (s = { isi: [], tunggu: [], pejalan: new Int8Array(4), klaim: new Int8Array(4) })); return s; }

  /** Lajur bebas di sekitar titik s untuk benda sepanjang len; memeriksa petak sebelum dan sesudahnya. */
  kosong(cell: number, a: number, b: number, laju: number, s: number, len: number, L = 16): boolean {
    for (const e of this.antrean(cell, a, laju) ?? []) { const d = e.s - s, r = (e.len + len) / 2; if (d >= 0 ? d < r + 1.6 : -d < r + 2.4 + e.v * 0.9) return false; }
    if (this.g.mask[cell] & (1 << balik(a))) {
      const p = cell + STEP[balik(a)];
      for (let m = 0; m < 4; m++) for (let l = laju === TEPI ? TEPI : 0; l < (laju === TEPI ? 3 : 2); l++) { const q = this.antrean(p, m, l); if (q) for (const e of q) { const r = e as Kendaraan; if (r.b !== undefined && r.b !== a) continue; if (s + (r.k?.L ?? 16) - e.s < (e.len + len) / 2 + 2.4 + e.v * 0.9) return false; } }
    }
    if (b >= 0 && this.g.mask[cell] & (1 << b)) { const n = cell + STEP[b], q = this.antrean(n, b, this.g.lajur(n, laju)), e = q?.[q.length - 1]; if (e && L - s + e.s < (e.len + len) / 2 + 1.6) return false; }
    return true;
  }

  private ruas(cell: number, a: number, b: number, pilih: number): Ruas {
    const { g } = this, laju = g.lajur(cell, pilih);
    return { cell, a, b, laju, k: kurva(a, b, g.geser(cell, balik(a), pilih), g.geser(cell, b, pilih)) };
  }

  /** Coba munculkan kendaraan. null bila tidak ada jalur; false bila lajurnya sedang penuh (coba lagi nanti). */
  muncul(p: Permintaan): Kendaraan | null | false {
    const { g } = this, medan = g.ke(p.ke.cell, !!p.besar);
    const cell = p.mulai?.cell ?? p.dari!.cell;
    if (g.lintas[cell]) return false;
    if (!g.kind[cell] || (cell !== p.ke.cell && medan.jarak[cell] === 65535)) return null;
    let a = p.mulai?.a ?? -1;
    const b = g.arah(medan, cell, a);
    if (b < 0 || cell === p.ke.cell) return null;
    if (a < 0) a = b;                                                   // keluar halaman langsung searah tujuan
    const r = this.ruas(cell, a, b, p.laju), s = p.mulai ? 0.2 : Math.min(r.k.L * 0.5, 8), sisi = p.dari?.sisi ?? 0;
    if (!this.kosong(cell, a, b, r.laju, s, p.len, r.k.L)) return false;
    let silang: { key: number; e: Isi } | null = null;
    if (!p.mulai && sisi !== kiri(a)) {                                  // rumah di kanan jalan: memotong lajur lawan
      const c = balik(a), sl = r.k.L - s;
      for (const laju of g.kind[cell] === 3 ? [0, 1] : [0]) if (!this.kosong(cell, c, c, laju, sl, p.len + 2, 16)) return false;
      silang = { key: this.kunci(cell, c, 0), e: { s: sl, len: 3, v: 0 } };
    }
    if (g.simpang[cell]) { const sp = this.simpangDi(cell); if (sp.isi.length || sp.pejalan.some((n) => n > 0)) return false; }
    const v: Kendaraan = {
      id: this.nomor++, jenis: p.jenis, len: p.len, lebar: p.lebar, warga: p.warga, cell, a, b, laju: r.laju, pilih: p.laju, k: r.k, lalu: null, depan: null, nb: -1, medan, tujuan: p.ke, s, v: p.mulai ? p.vmax * 0.6 : 0.5,
      q: p.mulai ? 0 : 1, arahQ: p.mulai ? 0 : -1, park: [0, 0], halang: null, halangKey: 0, vmax: p.vmax, umur: 0, diam: 0, pegang: [], besar: !!p.besar, darurat: !!p.darurat, selesai: false, macet: false, lepas: false, lanjut: p.lanjut, halte: p.halte, sisaHalte: 0, halteLalu: -1, pesan: -1, x: 0, z: 0, h: 0, warna: p.warna ?? 0, tag: p.tag,
    };
    this.lihatDepan(v);
    if (!p.mulai) this.parkir(v, sisi);
    if (silang) { v.halang = silang.e; v.halangKey = silang.key; this.masukkan(silang.key, silang.e); }
    if (g.simpang[cell]) this.simpangDi(cell).isi.push({ v, k: r.k, a, b, laju: r.laju });
    this.masukkan(this.kunci(cell, a, r.laju), v);
    this.list.push(v);
    this.letak(v);
    return v;
  }
  /** geseran dari lajur ke tepi halaman pada sisi tertentu */
  private parkir(v: Kendaraan, sisi: number): void {
    titik(v.k, v.s, t0);
    const [dx, dz] = DIRS[sisi], d = LEPAS - (t0[0] * dx + t0[1] * dz);
    v.park = [dx * d, dz * d];
  }
  private lihatDepan(v: Kendaraan): void {
    const n = v.cell + STEP[v.b];
    v.nb = this.g.mask[v.cell] & (1 << v.b) ? (v.tujuan && n === v.tujuan.cell && !v.lanjut ? v.b : this.g.arah(v.medan, n, v.b)) : -1;
    if (v.nb === balik(v.b) && this.g.derajat(n) > 1) v.nb = v.b;
    if (v.nb >= 0 && !(this.g.mask[n] & (1 << v.nb))) { const lain = this.g.arah(v.medan, n, v.b); if (lain >= 0 && lain !== balik(v.b)) v.nb = lain; }
    v.depan = v.nb >= 0 ? this.ruas(n, v.b, v.nb, v.pilih) : null;
  }

  /** Boleh naik ke perlintasan: palang terbuka dan ada tempat di seberang rel, supaya tidak ada yang berhenti di atas rel. */
  private bolehRel(v: Kendaraan, cell: number, b: number, nb: number, dekat = true): boolean {
    const { g } = this;
    if (this.palang(cell)) { if (v.pesan >= 0) { this.lepas(v, v.pesan); v.pesan = -1; } return false; }
    if (nb < 0 || !(g.mask[cell] & (1 << nb))) return true;
    const penuh = (c: number, d: number) => { const q = this.antrean(c, d, g.lajur(c, v.pilih)), e = q?.[q.length - 1]; return !!e && e !== v && e.v < 1.5 && e.s - e.len / 2 < v.len + JARAK; };
    const n = cell + STEP[nb];
    if (penuh(n, nb)) return false;
    if (!g.simpang[n]) return true;
    // persimpangan tepat di seberang rel: pesan dulu, baru naik ke rel
    if (v.pesan === n) return true;
    if (!dekat) return false;
    const k = g.arah(v.medan, n, nb);
    if (k < 0) return true;
    if (g.mask[n] & (1 << k) && penuh(n + STEP[k], k)) return false;
    const s = this.simpangDi(n), r = this.ruas(n, nb, k, v.pilih), ruang = (v.pilih === TEPI ? 1.3 : 2.5) + luas(v, nb, k);
    if (s.pejalan[balik(nb)] > 0 || s.pejalan[k] > 0) return false;
    for (const o of s.isi) if (o.v !== v && !(o.a === nb && o.laju === r.laju) && konflik(o.k, r.k, o.laju === TEPI ? 1.3 : ruang + luas(o.v, o.a, o.b))) return false;
    if (!s.isi.some((o) => o.v === v)) s.isi.push({ v, k: r.k, a: nb, b: k, laju: r.laju });
    v.pesan = n;
    return true;
  }
  private minta(v: Kendaraan, cell: number): boolean {
    const s = this.simpangDi(cell);
    if (s.isi.some((o) => o.v === v)) return true;
    if (!v.depan) return true;
    const r = v.depan, lengan = [balik(v.b), v.nb], ruang = v.pilih === TEPI ? 1.3 : 2.5, g = this.g;
    // yang masih di atas rel saat palang turun didahulukan
    const desak = v.darurat || (g.lintas[v.cell] === 1 && this.palang(v.cell));
    if (!s.tunggu.includes(v)) s.tunggu.push(v);
    v.macet = false;
    for (const l of lengan) if (s.pejalan[l] > 0 || (s.klaim[l] > 0 && !desak)) return false;
    for (const o of s.isi) {
      if (o.a === v.b && o.laju === r.laju) continue;
      // hanya sisa lintasan yang belum dilewati ekornya yang masih menghalangi
      const ekor = (o.v.cell === cell ? o.v.s : o.v.lalu?.cell === cell ? o.v.lalu.k.L + o.v.s : 0) - o.v.len / 2 - 0.5;
      if (konflik(o.k, r.k, o.laju === TEPI ? 1.3 : ruang + luas(v, v.b, v.nb) + luas(o.v, o.a, o.b), Math.max(0, Math.min(3, Math.floor((ekor / o.k.L) * 4))))) return false;
    }
    // jangan masuk bila lajur keluarnya masih penuh
    if (this.g.mask[cell] & (1 << v.nb)) {
      const n = cell + STEP[v.nb];
      if (g.lintas[n] && !this.bolehRel(v, n, v.nb, g.arah(v.medan, n, v.nb))) { v.macet = true; return false; }
      const q = this.antrean(n, v.nb, this.g.lajur(n, v.pilih)), e = q?.[q.length - 1];
      if (e && e.v < 1.5 && e.s - e.len / 2 < v.len + JARAK && !(n === cell)) { v.macet = true; return false; }
    }
    for (const o of s.tunggu) {
      if (o === v) break;
      if (o.macet || o.cell + STEP[o.b] !== cell || o.nb < 0 || desak) continue;
      if (o.b !== v.b && o.depan && konflik(o.depan.k, r.k, ruang)) return false;
    }
    s.tunggu.splice(s.tunggu.indexOf(v), 1);
    s.isi.push({ v, k: r.k, a: v.b, b: v.nb, laju: r.laju });
    return true;
  }

  /** dt detik tampil (sudah dikalikan percepatan). */
  langkah(dt: number): void {
    const { g, list } = this;
    g.waktu += dt;
    if ((this.hitung += dt) > 3) {
      this.hitung = 0;
      for (let i = 0; i < g.beban.length; i++) if (g.beban[i]) g.beban[i] = g.beban[i] >> 1;
      for (const v of list) if (v.diam > 1.5) g.beban[v.cell] = Math.min(18, g.beban[v.cell] + 3);
    }
    for (const v of list) {
      if (v.selesai) continue;
      v.umur += dt;
      if (v.lepas) { v.s += 0.6 * dt; v.q += dt / 2.2; if (v.q >= 1) this.hapus(v); else this.letak(v); continue; }
      const key = this.kunci(v.cell, v.a, v.laju), q = this.lajur.get(key)!, at = q.indexOf(v), rem = 4.2;
      let bebas = Infinity, vm = Math.min(v.vmax, BATAS_LAJU[g.kind[v.cell]] * (v.darurat ? 1.35 : 1));
      if (at > 0) bebas = q[at - 1].s - q[at - 1].len / 2 - v.s - v.len / 2 - JARAK;
      else {
        let cell = v.cell, b = v.b, nb = v.nb, acc = v.k.L - v.s;
        for (let n = 0; n < 3 && acc - v.len / 2 < 26; n++) {
          if (!(g.mask[cell] & (1 << b))) { bebas = Math.min(bebas, acc - v.len / 2 - 1); break; }
          cell += STEP[b];
          // perlintasan: berhenti di depan palang, dan jangan masuk bila antrean di seberangnya belum maju
          if (g.lintas[cell]) {
            const jarak = acc - v.len / 2, tutup = this.palang(cell);
            if (jarak > v.v * 0.5 && !this.bolehRel(v, cell, b, nb, jarak < 8 + v.v * 1.4)) { bebas = Math.min(bebas, jarak - 0.9); if (tutup && v.v < 0.2) v.diam = 0; break; }
          }
          if (g.simpang[cell] && !this.pegang(v, cell) && !(n === 0 && acc - v.len / 2 < 8 + v.v * 1.4 && this.minta(v, cell))) { bebas = Math.min(bebas, acc - v.len / 2 - 0.7); break; }
          const nq = this.antrean(cell, b, g.lajur(cell, v.pilih)), e = nq?.[nq.length - 1];
          if (e && e !== v) { bebas = Math.min(bebas, acc + e.s - e.len / 2 - v.len / 2 - JARAK); break; }
          if (nb < 0) break;
          if (nb !== b) vm = Math.min(vm, Math.sqrt(4.6 * 4.6 + 2 * 2.6 * Math.max(0, acc)));
          acc += 16; b = nb; nb = g.arah(v.medan, cell, b);
        }
      }
      if (v.a !== v.b) vm = Math.min(vm, v.pilih === TEPI ? 3.4 : v.len > 9 ? 4 : 5.4);
      if (v.arahQ < 0) vm = Math.min(vm, 3.2);
      const sini = v.tujuan !== null && v.cell === v.tujuan.cell && !v.lanjut;
      if (sini) {
        const henti = Math.min(v.k.L * 0.55, 9) + (v.arahQ > 0 ? 2.5 : 0);
        bebas = Math.min(bebas, henti - v.s);
        if (v.arahQ === 0 && v.q === 0 && henti - v.s < 0.7) {
          const sisi = v.tujuan!.sisi, c = balik(v.a);
          if (sisi === kiri(v.a) || v.diam > 6 || (g.kind[v.cell] === 3 ? [0, 1] : [0]).every((l) => this.kosong(v.cell, c, c, l, v.k.L - v.s, v.len + 2))) {
            v.arahQ = 1; this.parkir(v, sisi);
            if (sisi !== kiri(v.a)) { v.halang = { s: v.k.L - v.s, len: 3, v: 0 }; v.halangKey = this.kunci(v.cell, c, 0); this.masukkan(v.halangKey, v.halang); }
          }
        }
        if (v.arahQ > 0) vm = Math.min(vm, 2.4);
      }
      if (v.halte && g.halte[v.cell] && v.a === v.b && v.halteLalu !== v.cell && v.q === 0 && v.s < HENTI + 0.5) {
        bebas = Math.min(bebas, HENTI - v.s);
        if (v.sisaHalte > 0) { bebas = 0; v.diam = 0; if ((v.sisaHalte -= dt) <= 0) v.halteLalu = v.cell; } else if (HENTI - v.s < 0.4 && v.v < 0.6) v.sisaHalte = Math.max(0.5, v.halte(v));
      } else if (v.halteLalu !== v.cell) v.halteLalu = -1;
      vm = Math.min(vm, Math.sqrt(2 * rem * Math.max(0, bebas)));
      v.v = v.v < vm ? Math.min(vm, v.v + 2.8 * dt) : Math.max(vm, v.v - 9 * dt);
      const ds = Math.max(0, Math.min(v.v * dt, bebas));
      if (ds < v.v * dt) v.v = ds / Math.max(dt, 1e-4);
      v.s += ds;
      v.diam = v.v < 0.15 ? v.diam + dt : 0;
      for (let i = v.pegang.length - 1; i >= 0; i--) if ((v.pegang[i].sisa -= ds) <= 0) { this.lepas(v, v.pegang[i].cell); v.pegang.splice(i, 1); }
      if (v.arahQ) {
        v.q = Math.min(1, Math.max(0, v.q + (v.arahQ * dt * Math.max(0.8, v.v)) / 3.4));
        if (v.halang && (v.arahQ < 0 ? v.q < 0.35 : v.q > 0.75)) { this.cabut(v.halangKey, v.halang); v.halang = null; }
        if (v.q === 0) v.arahQ = 0;
        else if (v.arahQ > 0 && v.q > 0.5 && !v.halang) { this.cabut(key, v); v.lepas = true; }
      }
      if (v.s >= v.k.L) this.pindah(v, key);
      if (v.diam > 55 && !v.selesai) { this.hapus(v); continue; }
      if (!v.selesai) this.letak(v);
    }
    this.sapu();
  }
  private pegang(v: Kendaraan, cell: number): boolean { return this.simpang.get(cell)?.isi.some((o) => o.v === v) ?? false; }
  private lepas(v: Kendaraan, cell: number): void {
    const s = this.simpang.get(cell);
    if (!s) return;
    const i = s.isi.findIndex((o) => o.v === v), j = s.tunggu.indexOf(v);
    if (i >= 0) s.isi.splice(i, 1);
    if (j >= 0) s.tunggu.splice(j, 1);
  }
  private pindah(v: Kendaraan, key: number): void {
    const { g } = this, next = v.cell + STEP[v.b];
    if (!(g.mask[v.cell] & (1 << v.b)) || !g.kind[next] || v.nb < 0) { this.hapus(v); return; }
    if (v.halang) { this.cabut(v.halangKey, v.halang); v.halang = null; }
    this.cabut(key, v);
    if (g.simpang[v.cell]) v.pegang.push({ cell: v.cell, sisa: v.len / 2 + 0.4 });
    v.lalu = { cell: v.cell, a: v.a, b: v.b, laju: v.laju, k: v.k };
    v.s -= v.k.L;
    const r = v.depan!;
    if (next === v.pesan) v.pesan = -1;
    v.cell = next; v.a = r.a; v.b = r.b; v.laju = r.laju; v.k = r.k;
    if (v.lanjut && v.tujuan && next === v.tujuan.cell) {
      const t = v.lanjut(v);
      if (t) { v.medan = t.medan; v.tujuan = t.tujuan; } else v.lanjut = undefined;
    }
    this.lihatDepan(v);
    this.masukkan(this.kunci(next, v.a, v.laju), v);
  }
  hapus(v: Kendaraan): void {
    if (v.selesai) return;
    v.selesai = true;
    this.cabut(this.kunci(v.cell, v.a, v.laju), v);
    if (v.halang) { this.cabut(v.halangKey, v.halang); v.halang = null; }
    for (const p of v.pegang) this.lepas(v, p.cell);
    this.lepas(v, v.cell); this.lepas(v, v.cell + STEP[v.b]);
    if (v.pesan >= 0) this.lepas(v, v.pesan);
  }
  private sapu(): void { let n = 0; for (const v of this.list) if (!v.selesai) this.list[n++] = v; this.list.length = n; }

  /** Posisi badan dari dua sumbu roda, sehingga kendaraan panjang menikung dengan benar. */
  private contoh(v: Kendaraan, s: number, out: Float64Array): void {
    let r: Ruas | null = v, d = s;
    if (s < 0 && v.lalu) { r = v.lalu; d = s + r.k.L; } else if (s > v.k.L && v.depan) { r = v.depan; d = s - v.k.L; }
    titik(r!.k, d, out);
    const [cx, cz] = pusat(r!.cell);
    out[0] += cx; out[1] += cz;
  }
  private letak(v: Kendaraan): void {
    const w = v.len * 0.32;
    this.contoh(v, v.s + w, t0); this.contoh(v, v.s - w, t1);
    v.x = (t0[0] + t1[0]) / 2; v.z = (t0[1] + t1[1]) / 2; v.h = Math.atan2(t0[0] - t1[0], t0[1] - t1[1]);
    if (v.q > 0) {
      const e = halus(v.q);
      v.x += v.park[0] * e; v.z += v.park[1] * e;
      // moncong mengarah ke halaman saat masuk, dan dari halaman saat keluar
      const ke = Math.atan2(v.park[0], v.park[1]) + (v.arahQ < 0 ? Math.PI : 0);
      let d = ke - v.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      v.h += d * Math.min(1, e * 1.25) * 0.94;
    }
  }

  /** Penyeberang: halangan pada semua lajur petak lurus ini sampai `akhir` dipanggil. null bila belum aman. */
  seberang(cell: number, a: number, s: number): (() => void) | null {
    const { g } = this, lajur = g.kind[cell] === 3 ? [0, 1, TEPI] : [0, TEPI], c = balik(a), taruh: [number, Isi][] = [];
    for (const l of lajur) { if (!this.kosong(cell, a, a, l, s, 2.4) || !this.kosong(cell, c, c, l, 16 - s, 2.4)) return null; }
    for (const l of lajur) for (const [d, at] of [[a, s], [c, 16 - s]] as const) { const e: Isi = { s: at, len: 1.4, v: 0 }, k = this.kunci(cell, d, l); this.masukkan(k, e); taruh.push([k, e]); }
    return () => { for (const [k, e] of taruh) this.cabut(k, e); };
  }
  /** Pejalan melintasi satu lengan persimpangan. */
  bolehLintas(cell: number, lengan: number): boolean {
    return !this.simpangDi(cell).isi.some((o) => balik(o.a) === lengan || o.b === lengan);
  }
}
