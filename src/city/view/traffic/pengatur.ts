/**
 * Menghubungkan warga simulasi dengan jalan: siapa berangkat ke mana dan naik apa, kendaraan dinas, dan orang di lokasi pembangunan.
 * Hanya membaca keadaan simulasi. Bagian perjalanan yang jauh dari titik pandang dilewati, bukan dipercepat.
 */
import type { Id } from '../../../contracts';
import { careerOf } from '../../careers';
import { modelOf } from '../../catalog';
import { isTerminal, WALK } from '../../rel';
import { CELL, cellIndex, MAP, type Activity, type Building, type Citizen, type CitySim, type Era } from '../../types';
import { STEP, akses, kiri, petakAntara, pusat, type Akses, type Graf } from './graf';
import { haltePos } from '../roads';
import { UKURAN } from '../jalur';
import type { Naik, Perkeretaan, Rangkaian } from './kereta';
import type { Kendaraan, Lalin } from './lalin';
import { GAYA, denganBagian, rupaTukang, rupaWarga } from './orang';
import type { Pejalan, Trotoar } from './pejalan';
import { SIFAT, acak, kendaraanKerja, pilihCara } from './pilihan';

export interface Batas { kendaraan: number; pejalan: number; jauh: number; dekat: number }
export interface Ukuran { len: number; lebar: number; jenis: Id }
/** Warga di dalam bus: petak halte turunnya, bangunan tujuannya, dan berapa halte sudah dilewati. */
interface Penumpang { warga: number; turun: number; ke: number; lewat: number }
type Kelas = 'terminal' | 'halte' | 'taman' | 'niaga' | 'sekolah' | 'polisi' | 'damkar' | 'sehat' | 'sampah' | 'industri' | 'ibadah' | 'wisata';
const DAY = 1440, JAUH_HALTE = 15;

export class Pengatur {
  /** tujuan perjalanan yang sudah dijalankan: hari * 8 + kegiatan */
  private readonly sudah = new Map<number, number>();
  private readonly aktif = new Map<number, Kendaraan | Pejalan | Naik>();
  /** petak halte menurut urutan rute bus */
  rute: number[] = [];
  private readonly isiBus = new WeakMap<Kendaraan, Penumpang[]>();
  /** letak bus pada rute: nomor halte yang dituju dan arahnya */
  private readonly trayek = new WeakMap<Kendaraan, { i: number; arah: number }>();
  /** yang naik dan turun sejak awal, untuk uji */
  readonly hitung = { keHalte: 0, bosan: 0, singgah: 0, naikBus: 0, turunBus: 0, naikKereta: 0, turunKereta: 0 };
  private readonly kelas = new Map<Kelas, Building[]>();
  private readonly situs = new Map<number, Pejalan[]>();
  private daftar: number[] = [];
  private at = 0;
  private sejak = 0; private sejakDinas = 0; private giliran = 0;
  private kotor = true;
  private bilangan = 1;
  private waktu = 0;
  /** medan arah baru yang masih boleh dihitung pada frame ini */
  private jatah = 0;
  /** warga yang jalurnya belum bisa dimulai, dan kapan boleh dicoba lagi */
  private readonly tunda = new Map<number, number>();
  ikuti: number | null = null;
  constructor(private readonly sim: CitySim, private readonly g: Graf, private readonly lalin: Lalin, private readonly trotoar: Trotoar, private readonly ukuran: (id: Id) => Ukuran, private readonly kereta: Perkeretaan | null = null) { if (kereta) kereta.tiba = (r) => this.keretaTiba(r); }

  bersih(): void { this.sudah.clear(); this.aktif.clear(); this.situs.clear(); this.tunda.clear(); this.daftar = []; this.at = 0; this.kotor = true; }
  berubah(): void { this.kotor = true; }
  /** Kendaraan atau pejalan yang membawa warga ini sekarang. */
  cari(warga: number): Kendaraan | Pejalan | Naik | undefined { const e = this.aktif.get(warga); return e && !e.selesai ? e : undefined; }

  private indeks(): void {
    this.kotor = false;
    this.kelas.clear();
    const taruh = (k: Kelas, b: Building) => { const l = this.kelas.get(k); if (l) l.push(b); else this.kelas.set(k, [b]); };
    for (const b of this.sim.state.buildings.values()) {
      if (b.progress < 1 || b.abandoned) continue;
      const m = modelOf(b.model), s = m?.service?.map((x) => x.id) ?? [];
      if (!m) continue;
      if (s.includes('transit')) taruh('halte', b);
      if (isTerminal(m.id)) taruh('terminal', b);
      if (m.category === 'taman') taruh('taman', b);
      if (m.category === 'landmark' || m.effect?.wisata) taruh('wisata', b);
      if (m.category === 'niaga') taruh('niaga', b);
      if (m.category === 'layanan' && s.includes('pendidikan')) taruh('sekolah', b);
      if (m.category === 'layanan' && s.includes('polisi')) taruh('polisi', b);
      if (s.includes('damkar')) taruh('damkar', b);
      if (m.category === 'layanan' && s.includes('kesehatan')) taruh('sehat', b);
      if (/^(tps|tpa)/.test(m.id)) taruh('sampah', b);
      if (m.category === 'industri') taruh('industri', b);
      if (m.category === 'ibadah') taruh('ibadah', b);
    }
    this.susunRute();
  }
  /** Rute bus: semua halte, tiap kali ke yang terdekat berikutnya, mulai dari terminal. */
  private susunRute(): void {
    const sisa = [...this.g.halte.keys()].filter((i) => this.g.halte[i]), t = this.punya('terminal')[0];
    this.rute = [];
    if (!sisa.length || !t) return;
    let at = cellIndex(t.x, t.z);
    while (sisa.length) { let b = 0; for (let i = 1; i < sisa.length; i++) if (petakAntara(at, sisa[i]) < petakAntara(at, sisa[b])) b = i; at = sisa[b]; this.rute.push(at); sisa.splice(b, 1); }
  }
  /** jumlah halte dari nomor a ke b menurut arah rute */
  private antar(a: number, b: number, arah: number): number { const n = this.rute.length; return n ? ((((b - a) * arah) % n) + n) % n : 0; }
  /** Sisi jalan tempat bus arah ini berhenti di halte nomor i: ikuti jalannya dari halte sebelumnya. */
  private sisiTunggu(i: number, arah: number): number {
    const n = this.rute.length, h = this.rute[i], m = this.g.ke(h, true);
    let c = this.rute[(((i - arah) % n) + n) % n], a = -1;
    for (let k = 0; k < 200 && c !== h; k++) { a = this.g.arah(m, c, a); if (a < 0) return -1; c += STEP[a]; }
    return a < 0 ? -1 : kiri(a);
  }
  private halteDekat(x: number, z: number, max: number): number {
    let best = -1, d = max + 1;
    for (const c of this.rute) { const e = Math.abs((c % MAP) - x) + Math.abs(Math.floor(c / MAP) - z); if (e < d) { d = e; best = c; } }
    return best;
  }
  private punya(k: Kelas): Building[] { return this.kelas.get(k) ?? []; }
  private terdekat(k: Kelas, x: number, z: number, max = 40): Building | undefined {
    let best: Building | undefined, d = max;
    for (const b of this.punya(k)) { const e = Math.abs(b.x - x) + Math.abs(b.z - z); if (e < d) { d = e; best = b; } }
    return best;
  }

  /* ------------------------------------------------------------------ tiap frame */
  /** (fx, fz) titik pandang dalam meter kota. */
  langkah(dt: number, fx: number, fz: number, batas: Batas): void {
    const { state } = this.sim;
    this.sejak += dt; this.sejakDinas += dt; this.waktu += dt; this.jatah = 2;
    if (this.kotor && this.sejak > 0.6) { this.sejak = 0; this.indeks(); }
    if (this.ikuti !== null) { const c = state.citizens.get(this.ikuti); if (c) this.periksa(c, fx, fz, batas, true); }
    if (this.at >= this.daftar.length) { this.daftar = [...state.citizens.keys()]; this.at = 0; }
    const n = Math.min(this.daftar.length - this.at, Math.max(20, Math.min(160, Math.ceil(this.daftar.length / 40))));
    let baru = 6;
    for (let k = 0; k < n; k++) { const c = state.citizens.get(this.daftar[this.at++]); if (c && baru > 0 && this.periksa(c, fx, fz, batas, false)) baru--; }
    if (this.sejakDinas > 0.5) { this.sejakDinas = 0; this.jatah = 2; this.dinas(fx, fz, batas); this.pekerja(fx, fz, batas); }
    // yang keluar dari jangkauan dilepas
    const jauh = batas.jauh + 45, dekat = batas.dekat + 30;
    for (const v of this.lalin.list) if (v.warga !== this.ikuti && (Math.abs(v.x - fx) > jauh || Math.abs(v.z - fz) > jauh)) this.lalin.hapus(v);
    for (const p of this.trotoar.list) if (p.warga !== this.ikuti && p.sisa !== Infinity && (Math.abs(p.x - fx) > dekat || Math.abs(p.z - fz) > dekat)) this.trotoar.hapus(p);
    if (this.aktif.size > 40 && Math.random() < 0.02) for (const [id, e] of this.aktif) if (e.selesai) this.aktif.delete(id);
  }

  /** true bila perjalanan baru dibuat. */
  private periksa(c: Citizen, fx: number, fz: number, batas: Batas, utama: boolean): boolean {
    if (!c.home || this.cari(c.id)) return false;
    const { state } = this.sim, act = this.sim.activity(c), hari = Math.floor(state.minutes / DAY), jam = (state.minutes % DAY) / 60;
    const kode = hari * 64 + (KODE[act] ?? 0) + (act === 'kerja' ? 8 + Math.floor(jam) : 0);
    if (act === 'rumah' || this.sudah.get(c.id) === kode || (!utama && (this.tunda.get(c.id) ?? 0) > this.waktu)) return false;
    const rumah = state.buildings.get(c.home);
    if (!rumah) return false;
    const karier = careerOf(c.career), era = state.era, murid = c.age >= 6 && c.age < 18;
    const kantor = c.work ? state.buildings.get(c.work) : murid ? this.terdekat('sekolah', rumah.x, rumah.z) : undefined;
    let dari: Building = rumah, ke: Building | undefined = kantor, jenis: Id | null = null, singgah = false, kaki = false;
    if (act === 'pulang') { if (!kantor) return false; dari = kantor; ke = rumah; }
    else if (act === 'santai') { ke = this.tempatSantai(c, rumah, hari); singgah = true; }
    else if (act === 'kerja' || act === 'sekolah') {
      if (act === 'sekolah' || !kantor || !karier || acak(c.seed, 40 + Math.floor(jam)) > 0.45) { this.sudah.set(c.id, kode); return false; }
      jenis = kendaraanKerja(karier.field, c.career, era, c.seed); dari = kantor;
      if (jenis) ke = this.urusan(c, kantor, Math.floor(jam));
      // yang bekerja di tempat keluar sebentar: makan siang, atau keperluan kecil dekat kantor
      else { ke = jam >= 11 && jam < 14 || acak(c.seed, 80 + Math.floor(jam)) < 0.3 ? this.terdekat('niaga', kantor.x + Math.round((acak(c.seed, 81) - 0.5) * 10), kantor.z + Math.round((acak(c.seed, 82) - 0.5) * 10), 8) : undefined; singgah = kaki = true; }
    }
    if (!ke || ke === dari || dari.progress < 1 && dari !== rumah) { this.sudah.set(c.id, kode); return false; }
    // jauh dari titik pandang: biarkan, periksa lagi nanti
    const R = batas.jauh, mx = (b: Building) => (b.x + b.w / 2) * CELL, mz = (b: Building) => (b.z + b.d / 2) * CELL;
    if (!utama && jarakRuas(fx, fz, mx(dari), mz(dari), mx(ke), mz(ke)) > R) return false;
    const A = akses(this.g, dari, c.seed), B = akses(this.g, ke, c.seed >>> 3);
    if (!A || !B) { this.sudah.set(c.id, kode); return false; }
    const petak = petakAntara(A.cell, B.cell), transit = this.sim.overlay('transit')[cellIndex(rumah.x, rumah.z)];
    const cara = kaki ? ({ cara: 'jalan' } as const) : jenis ? ({ cara: 'kendaraan', jenis } as const) : pilihCara(c, karier?.field, era, petak, transit, act === 'santai');
    let hasil: Kendaraan | Pejalan | null | false;
    if (cara.cara === 'kendaraan') {
      if (!utama && this.lalin.list.length >= batas.kendaraan) return false;
      hasil = this.kirim(cara.jenis, c.id, A, B, fx, fz, R, c.seed, { utama });
    } else {
      if (!utama && this.trotoar.list.length >= batas.pejalan) return false;
      let tujuan = B, tempat: { x: number; z: number; detik: number; gaya: number } | undefined;
      const umum = !kaki && (cara.cara === 'bus' || petak > 14) ? this.naikUmum(c, dari, ke, B, fx, fz, batas.dekat, act === 'berangkat', utama) : undefined;
      if (umum !== undefined) {
        if (!umum) { this.tunda.set(c.id, this.waktu + 1.5); return false; }
        this.sudah.set(c.id, kode); this.aktif.set(c.id, umum);
        return true;
      }
      if (cara.cara === 'bus') {
        const h = this.terdekat('halte', dari.x, dari.z, 16), a = h && akses(this.g, h, c.seed);
        if (h && a) { tujuan = a; tempat = this.titikDi(h, c.seed, a, 18 + acak(c.seed, 9) * 30, acak(c.seed, 10) < 0.4 ? GAYA.ponsel : GAYA.diam); }
      } else if (singgah) tempat = this.titikDi(ke, c.seed + hari, B, 40 + acak(c.seed, 11) * 80, acak(c.seed, 12) < 0.45 ? GAYA.ngobrol : acak(c.seed, 13) < 0.4 ? GAYA.ponsel : GAYA.diam);
      hasil = this.jalan(c, A, tujuan, fx, fz, batas.dekat, tempat, act === 'berangkat', utama);
    }
    if (hasil === false) { this.tunda.set(c.id, this.waktu + 1.5); return false; }   // jalan sedang penuh atau di luar pandangan; coba lagi
    this.sudah.set(c.id, kode);
    if (!hasil) return false;
    this.aktif.set(c.id, hasil);
    return true;
  }

  /* ------------------------------------------------------------------ angkutan umum */
  /** Berjalan ke halte atau stasiun lalu menunggu. undefined = tidak ada yang cocok, false = belum bisa berangkat. */
  private naikUmum(c: Citizen, dari: Building, ke: Building, B: Akses, fx: number, fz: number, R: number, kerja: boolean, utama: boolean): Pejalan | false | undefined {
    const K = this.kereta, gaya = acak(c.seed, 10) < 0.4 ? GAYA.ponsel : GAYA.diam, { buildings } = this.sim.state;
    if (K) {
      let a: Building | undefined, b: Building | undefined, da = WALK + 1, db = WALK + 1;
      const jauh = (q: Building, s: Building) => Math.max(Math.abs(q.x - s.x - (s.w >> 1)), Math.abs(q.z - s.z - (s.d >> 1)));
      for (const id of K.jalurDi.keys()) { const s = buildings.get(id); if (s && jauh(dari, s) < da) { da = jauh(dari, s); a = s; } }
      for (const id of K.jalurDi.keys()) { const s = buildings.get(id); if (a && s && s !== a && K.jalurDi.get(id) === K.jalurDi.get(a.id) && jauh(ke, s) < db) { db = jauh(ke, s); b = s; } }
      if (a && b && dari !== a && ke !== b) {
        const A = akses(this.g, dari, c.seed), S = akses(this.g, a, c.seed);
        if (!A || !S) return undefined;
        const p = this.jalan(c, A, S, fx, fz, R, undefined, kerja, utama), stasiun = a, turun = b.id;
        if (p) p.tiba = () => { this.diPeron(c.id, p.rupa, stasiun, gaya, (q) => { q.stasiun = stasiun.id; q.sisa = 260; this.tujuan.set(q, { turun, ke: ke.id }); }); };
        return p === null ? undefined : p;
      }
    }
    const h = this.halteDekat(dari.x, dari.z, 12), t = this.halteDekat(ke.x, ke.z, 16);
    if (h < 0 || t < 0 || t === h || petakAntara(h, t) < 5) return undefined;
    const i = this.rute.indexOf(h), j = this.rute.indexOf(t), arah = 1;
    if (this.antar(i, j, arah) > JAUH_HALTE) return undefined;
    const sisi = this.sisiTunggu(i, arah), A = akses(this.g, dari, c.seed);
    if (!A || sisi < 0) return undefined;
    const p = this.jalan(c, A, { cell: h, sisi }, fx, fz, R, { ...this.diHalte(h, sisi, c.seed), detik: 170, gaya }, kerja, utama);
    if (p) {
      this.hitung.keHalte++;
      p.halte = h; p.tepi = sisi; this.tujuan.set(p, { turun: t, ke: ke.id });
      // bosan menunggu: meneruskan perjalanan dengan berjalan kaki
      p.tiba = (q) => { this.hitung.bosan++; const lanjut = this.jalan(c, { cell: h, sisi }, B, q.x, q.z, 200, undefined, kerja, true); if (lanjut) { lanjut.x = q.x; lanjut.z = q.z; this.aktif.set(c.id, lanjut); } };
    }
    return p === null ? undefined : p;
  }
  private readonly tujuan = new WeakMap<Pejalan, { turun: number; ke: number }>();
  private diHalte(cell: number, sisi: number, seed: number): { x: number; z: number } {
    const [cx, cz] = pusat(cell), [dx, dz] = ARAH[sisi], t = haltePos(this.g.kind[cell]) - 0.75 + acak(seed, 21) * 0.7, s = (acak(seed, 22) - 0.5) * 5.4;
    return { x: cx + dx * t + dz * s, z: cz + dz * t + dx * s };
  }
  /** Bus sampai di halte: penumpang turun lalu penunggu di sisi ini naik. Mengembalikan lama berhenti. */
  private busTiba(v: Kendaraan): number {
    this.hitung.singgah++;
    const cell = v.cell, sisi = kiri(v.a), [dx, dz] = ARAH[sisi], [ax, az] = ARAH[v.a], isi = this.isiBus.get(v) ?? [], sisa: Penumpang[] = [];
    this.isiBus.set(v, sisa);
    const pintu = (k: number): [number, number] => [v.x + dx * (v.lebar / 2 + 0.25) + ax * (1.6 - (k % 3) * 1.7), v.z + dz * (v.lebar / 2 + 0.25) + az * (1.6 - (k % 3) * 1.7)];
    let n = 0;
    for (const p of isi) {
      p.lewat++;
      const c = this.sim.state.citizens.get(p.warga), b = this.sim.state.buildings.get(p.ke);
      if (!c || !b) continue;
      if (p.turun !== cell && p.lewat < 12) { sisa.push(p); continue; }
      const B = akses(this.g, b, c.seed >>> 3), [x, z] = pintu(n), q = B && this.jalan(c, { cell, sisi }, B, x, z, 200, undefined, false, true);
      this.aktif.delete(c.id);
      if (q) { q.x = x; q.z = z; this.aktif.set(c.id, q); n++; this.hitung.turunBus++; }
    }
    for (const p of this.trotoar.list) {
      if (p.halte !== cell || p.tepi !== sisi || p.fase !== 'diam' || p.selesai || sisa.length >= 40) continue;
      const t = this.tujuan.get(p), [x, z] = pintu(n);
      const q = this.trayek.get(v), j = t ? this.rute.indexOf(t.turun) : -1;
      if (!t || j < 0 || (q && this.antar(q.i, j, q.arah) > JAUH_HALTE + 1)) continue;
      p.laju = 1.6;
      n++;
      this.trotoar.ke(p, x, z, () => { if (v.selesai) return; sisa.push({ warga: p.warga, ...t, lewat: 0 }); this.aktif.set(p.warga, v); this.hitung.naikBus++; });
    }
    return n ? 4.5 + Math.min(5, n * 0.7) : 2.4;
  }

  /** Taruh orang di peron stasiun, dekat tepi rel. */
  private diPeron(warga: number, rupa: Pejalan['rupa'], b: Building, gaya: number, siap: (p: Pejalan) => void, tepi = 0): Pejalan | null {
    const j = this.kereta?.jalurDi.get(b.id);
    if (!j) return null;
    const U = UKURAN[j.line.kind], u = (acak(warga, 51) - 0.5) * (Math.max(b.w, b.d) * CELL - 8), [z0, z1] = U.lebarPeron, w = tepi ? tepi : z0 + (z1 - z0) * (0.25 + acak(warga, 52) * 0.5), [x, z] = lokal(b, u, w);
    const p = this.trotoar.tempatkan(warga, rupa, x, z, (b.rot * Math.PI) / 2 + Math.PI, gaya);
    p.dasar = p.y = U.yPeron + 0.03;
    siap(p);
    this.aktif.set(warga, p);
    return p;
  }
  private keretaTiba(r: Rangkaian): void {
    const b = this.sim.state.buildings.get(r.k.stasiun), K = this.kereta!;
    if (!b) return;
    const U = UKURAN[r.jalur.line.kind], m = r.k.badan[r.k.badan.length >> 1], th = (b.rot * Math.PI) / 2;
    // letak rel kereta ini terhadap stasiun; kereta di rel seberang (stasiun biasa) dicapai lewat lorong
    const zl = (m.x - (b.x + b.w / 2) * CELL) * Math.sin(th) + (m.z - (b.z + b.d / 2) * CELL) * Math.cos(th), [z0, z1] = U.lebarPeron, sisi = zl > z0 ? z0 : z1, tempel = Math.min(Math.abs(zl - z0), Math.abs(zl - z1)) < 2.6;
    const turun = r.penumpang.filter((p) => p.turun === b.id);
    for (const p of turun) {
      r.penumpang.splice(r.penumpang.indexOf(p), 1); p.selesai = true; this.aktif.delete(p.warga);
      const c = this.sim.state.citizens.get(p.warga), t = this.sim.state.buildings.get(p.ke), S = c && akses(this.g, b, c.seed), B = c && t && akses(this.g, t, c.seed >>> 3);
      if (!c || !S || !B) continue;
      this.hitung.turunKereta++;
      this.diPeron(c.id, rupaWarga(c, false), b, GAYA.diam, (q) => {
        const [x, z] = lokal(b, 0, z0);
        q.sisa = 60;
        this.trotoar.ke(q, x, z, () => { const l = this.jalan(c, S, B, q.x, q.z, 400, undefined, false, true); if (l) this.aktif.set(c.id, l); });
      }, sisi);
    }
    for (const p of this.trotoar.list) {
      if (p.stasiun !== b.id || p.selesai || r.penumpang.length > 120) continue;
      const t = this.tujuan.get(p);
      if (!t || !K.searah(r, t.turun)) continue;
      const u = (p.x - (b.x + b.w / 2) * CELL) * Math.cos(th) - (p.z - (b.z + b.d / 2) * CELL) * Math.sin(th), [x, z] = lokal(b, tempel ? u : 0, tempel ? sisi + Math.sign(zl - sisi) * 0.5 : (z0 + z1) / 2);
      p.laju = 1.7;
      this.trotoar.ke(p, x, z, () => { const n: Naik = { warga: p.warga, ...t, x: p.x, y: U.y, z: p.z, h: p.h, selesai: false }; r.penumpang.push(n); this.aktif.set(p.warga, n); this.hitung.naikKereta++; });
    }
  }

  private tempatSantai(c: Citizen, rumah: Building, hari: number): Building | undefined {
    const h = acak(c.seed, hari * 3 + 7), k: Kelas = h < 0.42 ? 'taman' : h < 0.86 ? 'niaga' : 'ibadah', l = this.punya(k).length ? this.punya(k) : this.punya('niaga');
    if (!l.length) return undefined;
    let best: Building | undefined, top = -1e9;
    for (let i = 0; i < 5; i++) { const b = l[Math.floor(acak(c.seed, hari * 7 + i) * l.length)], v = -(Math.abs(b.x - rumah.x) + Math.abs(b.z - rumah.z)) + b.w * b.d * 1.5; if (v > top) { top = v; best = b; } }
    return best;
  }
  private urusan(c: Citizen, kantor: Building, jam: number): Building | undefined {
    const semua: Building[] = [...this.punya('niaga'), ...this.punya('industri'), ...this.punya('sekolah'), ...this.punya('taman')];
    if (!semua.length) return undefined;
    const b = semua[Math.floor(acak(c.seed, 60 + jam) * semua.length)];
    return b === kantor ? undefined : b;
  }
  /** Titik berdiri di pelataran sebuah bangunan, dekat jalan masuknya. */
  private titikDi(b: Building, seed: number, a: Akses, detik: number, gaya: number) {
    const [dx, dz] = ARAH[a.sisi], [cx, cz] = pusat(a.cell), dalam = 9.4 + acak(seed, 21) * (/taman|alun|lapangan/.test(b.model) ? Math.min(b.w, b.d) * CELL * 0.6 - 3 : 1.6), s = (acak(seed, 22) - 0.5) * 12;
    return { x: cx + dx * dalam + dz * s, z: cz + dz * dalam + dx * s, detik, gaya };
  }

  /** Lewati petak awal yang di luar jangkauan. null bila seluruh jalurnya jauh. */
  private potong(dari: number, ke: number, besar: boolean, fx: number, fz: number, R: number): { cell: number; a: number } | 'utuh' | null {
    if (!this.g.punya(ke, besar) && this.jatah-- <= 0) return null;
    const dekat = (c: number) => { const [x, z] = pusat(c); return Math.abs(x - fx) < R && Math.abs(z - fz) < R; };
    if (dekat(dari)) return 'utuh';
    const m = this.g.ke(ke, besar);
    if (m.jarak[dari] === 65535) return null;
    let c = dari, a = -1;
    for (let n = 0; n < 200 && c !== ke; n++) {
      a = this.g.arah(m, c, a);
      if (a < 0) return null;
      c += STEP[a];
      if (dekat(c) && !this.g.simpang[c]) return c === ke ? null : { cell: c, a };
    }
    return null;
  }
  private kirim(jenis: Id, warga: number, A: Akses, B: Akses, fx: number, fz: number, R: number, seed: number, o: { utama?: boolean; tag?: string; lanjut?: Kendaraan['lanjut']; halte?: Kendaraan['halte'] } = {}): Kendaraan | null | false {
    const s = SIFAT[jenis] ?? SIFAT.mobil_keluarga, u = this.ukuran(jenis);
    if (A.cell === B.cell) return null;
    const awal = o.utama ? 'utuh' : this.potong(A.cell, B.cell, !!s.besar, fx, fz, R);
    if (!awal) return false;
    return this.lalin.muncul({
      jenis: u.jenis, len: u.len, lebar: u.lebar, warga, dari: A, ke: B, vmax: s.v * (0.88 + acak(seed, 31) * 0.24), laju: s.laju === 0 && acak(seed, 32) < 0.45 ? 1 : s.laju, besar: s.besar, darurat: s.darurat,
      warna: Math.floor(acak(seed, 33) * 256), tag: o.tag, lanjut: o.lanjut, halte: o.halte, ...(awal === 'utuh' ? {} : { mulai: awal }),
    });
  }
  private jalan(c: Citizen, A: Akses, B: Akses, fx: number, fz: number, R: number, singgah: { x: number; z: number; detik: number; gaya: number } | undefined, kerja: boolean, utama: boolean): Pejalan | null | false {
    const awal = utama ? 'utuh' : this.potong(A.cell, B.cell, false, fx, fz, R);
    if (!awal) return false;
    return this.trotoar.muncul({ warga: c.id, rupa: rupaWarga(c, kerja), dari: A, ke: B, laju: (c.age >= 60 ? 0.95 : c.age < 13 ? 1.25 : 1.32) * (0.9 + acak(c.seed, 34) * 0.25), acak: acak(c.seed, 35), singgah, ...(awal === 'utuh' ? {} : { mulai: awal }) });
  }

  /* ------------------------------------------------------------------ kendaraan dinas */
  private staf(b: Building, n: number): number { const p = this.sim.people(b.id); return p.length ? p[n % p.length].id : 0; }
  private dinas(fx: number, fz: number, batas: Batas): void {
    const { state } = this.sim, era = state.era as Era, R = batas.jauh, jam = (state.minutes % DAY) / 60, hitung = new Map<string, number>();
    // bus punya jatah sendiri supaya halte tetap dilayani saat jalan penuh mobil
    const penuh = this.lalin.list.length >= batas.kendaraan, giliran = this.giliran = (this.giliran + 1) % 7;
    if (penuh && (this.lalin.list.length >= batas.kendaraan + 20 || !this.rute.length || (giliran !== 0 && giliran !== 3))) return;
    for (const v of this.lalin.list) if (v.tag) hitung.set(v.tag, (hitung.get(v.tag) ?? 0) + 1);
    const ada = (t: string) => hitung.get(t) ?? 0, seed = ++this.bilangan * 7919, r = (k: number) => acak(seed, k), pilih = <T,>(l: T[], k: number): T | undefined => l[Math.floor(r(k) * l.length)];
    const dalam = (b: Building, m = 1) => Math.abs((b.x + b.w / 2) * CELL - fx) < R * m && Math.abs((b.z + b.d / 2) * CELL - fz) < R * m;
    const kirim = (jenis: Id, dari: Building | undefined, ke: Building | undefined, tag: string, lanjut?: Kendaraan['lanjut']) => {
      if (!dari || !ke || dari === ke) return;
      const A = akses(this.g, dari, seed), B = akses(this.g, ke, seed >>> 3);
      if (A && B) this.kirim(jenis, this.staf(dari, seed), A, B, fx, fz, R, seed, { tag, lanjut });
    };
    // kebakaran selalu didahulukan
    for (const b of state.buildings.values()) if (b.fire > 0 && dalam(b, 1.3) && ada(`api${b.id}`) < 2) { kirim('mobil_damkar', this.terdekat('damkar', b.x, b.z, 200), b, `api${b.id}`); return; }
    const keliling = (l: Building[]): Kendaraan['lanjut'] => () => {
      const b = l[Math.floor(Math.random() * l.length)], a = b && akses(this.g, b, Math.floor(Math.random() * 99));
      return a ? { medan: this.g.ke(a.cell, true), tujuan: a } : null;
    };
    const halte = this.punya('halte');
    if (giliran === 0 || giliran === 3) {
      if (this.rute.length > 1) {
        // semua bus berputar searah pada satu trayek, jadi tiap halte cepat dilayani lagi
        const T = this.punya('terminal'), t = pilih(T, 1), rute = this.rute, arah = 1, n = Math.max(2, Math.min(16, Math.ceil(rute.length / 3))) * (jam < 5 || jam > 22.5 ? 0.35 : 1);
        if (t && ada('bus') < n) {
          // mulai dari halte di sekitar pandangan, bila ada
          const dekat = rute.map((c, k) => [k, pusat(c)] as const).filter(([, [x, z]]) => Math.abs(x - fx) < R && Math.abs(z - fz) < R), s0 = dekat.length ? dekat[Math.floor(r(4) * dekat.length)][0] : Math.floor(r(4) * rute.length);
          const q = { i: s0, arah };
          const A = akses(this.g, t, seed), jenis = era < 2 || (t.model === 'terminal_angkot' && r(3) < 0.6) ? 'angkot' : era >= 3 && r(3) < 0.35 ? 'bus_gandeng' : 'bus_kota';
          const maju: Kendaraan['lanjut'] = () => { const R2 = this.rute; if (R2.length < 2) return null; q.i = (((q.i + arah) % R2.length) + R2.length) % R2.length; const c = R2[q.i]; return { medan: this.g.ke(c, true), tujuan: { cell: c, sisi: 0 } }; };
          const bus = A && A.cell !== rute[s0] ? this.kirim(jenis, this.staf(t, seed), A, { cell: rute[s0], sisi: 0 }, fx, fz, R, seed, { tag: 'bus', lanjut: maju, halte: (v) => this.busTiba(v) }) : null;
          if (bus) this.trayek.set(bus, q);
        }
        return;
      }
      const h = pilih(halte, 1), jumlah = Math.min(12, 2 + halte.length * 2) * (jam < 5 || jam > 22.5 ? 0.3 : 1);
      if (h && ada('bus') < jumlah) {
        const l = [...halte, ...this.punya('niaga').filter((b) => b.w * b.d >= 2), ...this.punya('taman').filter((b) => b.w * b.d >= 4), ...this.punya('sekolah')];
        kirim(h.model === 'terminal_angkot' || era < 2 ? 'angkot' : r(2) < 0.18 && this.punya('wisata').length > 2 ? 'bus_wisata' : era >= 3 && r(3) < 0.35 ? 'bus_gandeng' : 'bus_kota', h, pilih(l, 4), 'bus', keliling(l));
      }
    } else if (giliran === 1 && ada('patroli') < Math.min(3, this.punya('polisi').length)) {
      const l = [...this.punya('niaga'), ...this.punya('taman')]; kirim('mobil_polisi', pilih(this.punya('polisi'), 5), pilih(l, 6), 'patroli', l.length ? keliling(l) : undefined);
    } else if (giliran === 2 && jam > 5 && jam < 17 && ada('sampah') < Math.min(4, this.punya('sampah').length * 2)) {
      const l = this.punya('niaga'); kirim('truk_sampah', pilih(this.punya('sampah'), 7), pilih(l, 8), 'sampah', l.length ? keliling(l) : undefined);
    } else if (giliran === 4 && r(9) < 0.12 && !ada('sakit')) {
      const rs = pilih(this.punya('sehat'), 10), korban = pilih([...state.buildings.values()].filter((b) => b.families > 0 && dalam(b)), 11); kirim('ambulans', korban, rs, 'sakit');
    } else if (giliran === 5 && ada('proyek') < 4) {
      const situs = [...state.buildings.values()].filter((b) => b.progress < 0.85 && dalam(b)), b = pilih(situs, 12), asal = this.terdekat('industri', b?.x ?? 0, b?.z ?? 0, 200) ?? this.terdekat('niaga', b?.x ?? 0, b?.z ?? 0, 200);
      if (b && r(13) < 0.5) kirim(era < 2 ? (r(14) < 0.5 ? 'truk_pasir' : 'pikap') : r(14) < 0.45 && b.w * b.d > 1 ? 'truk_molen' : 'truk_pasir', asal, b, 'proyek');
    } else if (giliran === 6) {
      if (era >= 2 && ((jam > 6 && jam < 7.2) || (jam > 12.2 && jam < 15)) && ada('jemputan') < 3) {
        const s = pilih(this.punya('sekolah'), 15), rumah = pilih([...state.buildings.values()].filter((b) => b.families > 0), 16); if (jam < 10) kirim('bus_sekolah', rumah, s, 'jemputan'); else kirim('bus_sekolah', s, rumah, 'jemputan');
      } else if (this.punya('industri').length && jam > 6 && jam < 19 && ada('muatan') < Math.min(10, this.punya('industri').length)) {
        kirim(kendaraanKerja('industri', null, era, seed)!, pilih(this.punya('industri'), 17), pilih(this.punya('niaga'), 18), 'muatan');
      }
    }
  }

  /* ------------------------------------------------------------------ lokasi pembangunan */
  private pekerja(fx: number, fz: number, batas: Batas): void {
    const { state } = this.sim, R = batas.dekat, jam = (state.minutes % DAY) / 60;
    for (const [id, l] of this.situs) {
      const b = state.buildings.get(id), d = b ? Math.max(Math.abs((b.x + b.w / 2) * CELL - fx), Math.abs((b.z + b.d / 2) * CELL - fz)) : Infinity;
      if (b && b.progress < 1 && !b.abandoned && d < R + 30 && jam > 5.5 && jam < 21) continue;
      for (const p of l) this.trotoar.hapus(p);
      this.situs.delete(id);
    }
    if (jam < 6 || jam > 20 || this.situs.size >= 14) return;
    for (const b of state.buildings.values()) {
      if (b.progress >= 1 || b.abandoned || this.situs.has(b.id) || this.trotoar.list.length >= batas.pejalan) continue;
      const cx = (b.x + b.w / 2) * CELL, cz = (b.z + b.d / 2) * CELL;
      if (Math.max(Math.abs(cx - fx), Math.abs(cz - fz)) > R) continue;
      const rumah = b.w * b.d === 1 && b.zone === 'rumah', n = rumah ? 3 : Math.min(6, 2 + b.w * b.d), l: Pejalan[] = [];
      // tepi petak yang bebas dari bangunan: 6,9 m dari pusat pada petak tunggal
      const hx = (b.w * CELL) / 2 - 1.1, hz = (b.d * CELL) / 2 - 1.1, [dx, dz] = ARAH[b.rot], penghuni = this.sim.people(b.id).filter((c) => c.age >= 18);
      for (let i = 0; i < n; i++) {
        const c = penghuni[i], pemilik = rumah && i === 0, s = (acak(b.id, i + 1) - 0.5) * 1.5, depan = i % 3 !== 2;
        const titik = (t: number): [number, number] => (depan ? [cx + dx * hx + dz * t * hx, cz + dz * hz + dx * t * hz] : [cx + dz * hx + dx * t * hx, cz + dx * hz + dz * t * hz]);
        const p0 = titik(s), p1 = titik(s > 0 ? s - 0.8 : s + 0.8), angkut = i % 3 === 1;
        const rupa = pemilik ? (c ? rupaWarga(c) : { ...rupaTukang(b.id), mask: rupaWarga({ seed: b.id * 31, female: false, age: 35, career: null }).mask }) : angkut ? denganBagian(rupaTukang(b.id + i), 'kotak', '#a4523a') : rupaTukang(b.id + i);
        const p = this.trotoar.tempatkan(c?.id ?? 0, rupa, p0[0], p0[1], Math.atan2(cx - p0[0], cz - p0[1]), angkut ? GAYA.angkut : GAYA.palu, i === 0 && !pemilik ? undefined : p1, angkut ? 0.95 : 0.8);
        l.push(p);
        if (c && !this.cari(c.id)) this.aktif.set(c.id, p);
      }
      this.situs.set(b.id, l);
    }
  }
}
const KODE: Partial<Record<Activity, number>> = { berangkat: 1, pulang: 2, santai: 3, sekolah: 4, kerja: 5 };
const ARAH = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
/** titik (sejajar muka, ke arah muka) sebuah bangunan -> meter kota */
function lokal(b: Building, u: number, w: number): [number, number] {
  const th = (b.rot * Math.PI) / 2, s = Math.sin(th), c = Math.cos(th);
  return [(b.x + b.w / 2) * CELL + c * u + s * w, (b.z + b.d / 2) * CELL - s * u + c * w];
}
function jarakRuas(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  // jalur jalan berbentuk siku, jadi kotak pembatasnya lebih mewakili daripada garis lurus
  const dx = Math.max(Math.min(ax, bx) - px, 0, px - Math.max(ax, bx)), dz = Math.max(Math.min(az, bz) - pz, 0, pz - Math.max(az, bz));
  return Math.max(dx, dz);
}
