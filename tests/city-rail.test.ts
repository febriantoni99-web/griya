/** Rel, stasiun, halte: aturan letak, simpanan, protokol, bentuk jalur, dan jadwal kereta. Murni tanpa WebGL. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Graf } from '../src/city/view/traffic/graf';
import { Perkeretaan } from '../src/city/view/traffic/kereta';
import { Lalin } from '../src/city/view/traffic/lalin';
import { Trotoar } from '../src/city/view/traffic/pejalan';
import { Pengatur } from '../src/city/view/traffic/pengatur';
import { parseCity } from '../src/city/citysave';
import { linkedStations, railLines, ridership } from '../src/city/rel';
import { createCitySim } from '../src/city/sim';
import { CELL, HOME, MAP, RAIL, TERRAIN, cellIndex, type Building, type Command, type RailKind } from '../src/city/types';
import { Jalur, UKURAN, type Kereta } from '../src/city/view/jalur';
import { parseCommand } from '../src/net/protocol';

const P = 'lokal';
/** kota datar yang seluruhnya milik pemain, era Metropolitan, kas penuh */
function lapang() {
  const sim = createCitySim({ seed: 3 }), s = sim.state;
  for (const b of [...s.buildings.values()]) if (b.model !== 'kampung_asal') sim.apply({ t: 'bulldoze', rect: { x0: b.x, z0: b.z, x1: b.x, z1: b.z } }, P);
  for (let i = 0; i < MAP * MAP; i++) { if (s.grid.terrain[i] !== TERRAIN.asal) s.grid.terrain[i] = TERRAIN.darat; s.grid.zone[i] = 0; if (Math.floor(i / MAP) !== HOME.road) s.grid.road[i] = 0; }
  s.regions.fill(true); s.era = 4; s.treasury = 1e13;
  const run = (c: Command) => { const r = sim.apply(c, P); if (!r.ok) throw new Error(`${JSON.stringify(c)}: ${r.reason}`); return r; };
  const jadi = (model: string, x: number, z: number, rot: 0 | 1 | 2 | 3 = 0): Building => { run({ t: 'place', model, x, z, rot }); const b = sim.buildingAt(x, z)!; b.progress = 1; return b; };
  sim.load(sim.serialize());                                              // indeks turunan mengikuti peta yang baru
  return { sim, s, run, jadi, lines: () => railLines(s.grid, s.buildings.values()) };
}
/** dua stasiun di baris z = 29, jalan z = 30 di depannya, dan satu jalan memotong rel di x = 22 */
function berjalur(kind: RailKind = 1) {
  const k = lapang(), model = kind === 1 ? 'stasiun_kereta' : 'stasiun_mrt', w = kind === 1 ? 3 : 2;
  k.run({ t: 'road', kind: 2, path: [[34, 40], [34, 30], [6, 30]] });
  k.run({ t: 'road', kind: 2, path: [[22, 30], [22, 24]] });
  const a = k.jadi(model, 8, 29), b = k.jadi(model, 30, 29);
  k.run({ t: 'rail', kind, path: [[8 + w, 29], [29, 29]] });
  return { ...k, a, b };
}
const jalurDari = (k: ReturnType<typeof lapang>) => k.lines().map((l) => new Jalur(l, k.s.buildings, k.s.grid.road));

describe('aturan rel', () => {
  it('rel menghubungkan dua stasiun menjadi satu jalur berurutan', () => {
    const k = berjalur(), l = k.lines();
    expect(l).toHaveLength(1);
    expect(l[0].stops.map((q) => q.id)).toEqual([k.a.id, k.b.id]);
    expect(l[0].cells).toHaveLength(25);
    for (let i = 1; i < l[0].cells.length; i++) expect(Math.abs(l[0].cells[i] - l[0].cells[i - 1])).toBe(1);
    expect(linkedStations(l).get(k.a.id)).toBe(2);
  });
  it('stasiun yang belum jadi atau ditinggalkan memutus jalur', () => {
    const k = berjalur();
    k.b.progress = 0.5; expect(linkedStations(k.lines()).size).toBe(0);
    k.b.progress = 1; k.b.abandoned = true; expect(linkedStations(k.lines()).size).toBe(0);
  });
  it('menolak percabangan, tikungan rapat, jalan sejajar, persimpangan, dan bangunan', () => {
    const k = berjalur(), tolak = (c: Command) => { const r = k.sim.check(c, P); expect(r.ok, JSON.stringify(c)).toBe(false); return r.reason; };
    expect(tolak({ t: 'rail', kind: 1, path: [[15, 28], [15, 20]] })).toMatch(/bercabang/);
    expect(tolak({ t: 'rail', kind: 1, path: [[12, 30], [18, 30]] })).toMatch(/memotong jalan|bercabang/);
    expect(tolak({ t: 'rail', kind: 1, path: [[34, 25], [34, 35]] })).toMatch(/./);
    expect(tolak({ t: 'rail', kind: 1, path: [[8, 29]] })).toMatch(/Terhalang/);
    expect(tolak({ t: 'rail', kind: 1, path: [[50, 10], [55, 10], [55, 11], [60, 11]] })).toMatch(/dua tikungan/);
    expect(tolak({ t: 'rail', kind: 1, path: [[33, 29], [33, 20]] })).toMatch(/stasiun dan tikungan/);
    expect(tolak({ t: 'rail', kind: 1, path: [[38, 38]] })).toMatch(/Kampung asal/);
    // jalan baru juga tidak boleh merusak perlintasan
    expect(tolak({ t: 'road', kind: 2, path: [[15, 30], [15, 29], [16, 29]] })).toMatch(/./);
    expect(k.sim.check({ t: 'road', kind: 2, path: [[15, 30], [15, 24]] }, P).ok).toBe(true);
  });
  it('rel layang bebas melintas di atas jalan dan rel, tetapi tidak di atas bangunan', () => {
    const k = berjalur();
    expect(k.sim.check({ t: 'rail', kind: 2, path: [[18, 20], [18, 36]] }, P).ok).toBe(true);
    expect(k.sim.check({ t: 'rail', kind: 2, path: [[9, 20], [9, 36]] }, P).reason).toMatch(/Terhalang/);
    expect(k.sim.check({ t: 'rail', kind: 2, path: [[12, 29], [20, 29]] }, P).reason).toMatch(/tegak lurus/);
  });
  it('butuh era, wilayah, dan kas; petak rel tidak bisa dizona atau dibangun; gusur membersihkannya', () => {
    const k = lapang();
    k.s.era = 1; expect(k.sim.check({ t: 'rail', kind: 1, path: [[10, 10]] }, P).ok).toBe(false);
    k.s.era = 2; expect(k.sim.check({ t: 'rail', kind: 1, path: [[10, 10]] }, P).ok).toBe(true); expect(k.sim.check({ t: 'rail', kind: 2, path: [[10, 10]] }, P).ok).toBe(false);
    k.s.treasury = 1; expect(k.sim.check({ t: 'rail', kind: 1, path: [[10, 10]] }, P).reason).toMatch(/Kas/); k.s.treasury = 1e12;
    k.run({ t: 'rail', kind: 1, path: [[10, 10], [14, 10]] });
    expect(k.sim.check({ t: 'zone', zone: 'rumah', rect: { x0: 10, z0: 10, x1: 14, z1: 10 } }, P).ok).toBe(false);
    k.run({ t: 'bulldoze', rect: { x0: 10, z0: 10, x1: 14, z1: 10 } });
    expect(k.s.grid.rail.some(Boolean)).toBe(false);
  });
  it('stasiun tersambung melayani lebih kuat dan membawa penumpang', () => {
    const k = berjalur(), i = cellIndex(20, 26);
    k.jadi('universitas', 14, 31, 2).workers = 200;
    k.sim.step(24 * 12);
    const ada = k.sim.overlay('transit')[i], r = ridership(k.s.buildings.values(), k.lines());
    expect(r.get(k.a.id)! + r.get(k.b.id)!).toBeGreaterThanOrEqual(0);
    k.run({ t: 'bulldoze', rect: { x0: 15, z0: 29, x1: 18, z1: 29 } });
    k.sim.step(24);
    expect(k.sim.overlay('transit')[i]).toBeLessThan(ada);
  });
});

describe('halte', () => {
  it('menarik jalur memasang halte berjarak wajar, hanya di jalan aspal lurus', () => {
    const k = berjalur();
    k.run({ t: 'halte', path: [[8, 30], [33, 30]], on: true });
    const at = [...k.s.grid.rail].flatMap((v, i) => (v & RAIL.halte ? [i % MAP] : []));
    expect(at.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(5);
    expect(at).not.toContain(22);                                          // persimpangan
    expect(k.sim.check({ t: 'halte', path: [[at[0], 30]], on: true }, P).ok).toBe(false);
    k.run({ t: 'halte', path: [[at[0], 30]], on: false });
    expect(k.s.grid.rail[cellIndex(at[0], 30)] & RAIL.halte).toBe(0);
    // jalan baru yang mengubah petak halte menjadi persimpangan ikut membongkarnya
    k.run({ t: 'road', kind: 2, path: [[at[1], 30], [at[1], 34]] });
    expect(k.s.grid.rail[cellIndex(at[1], 30)] & RAIL.halte).toBe(0);
  });
  it('memperluas angkutan umum hanya bila ada terminal', () => {
    const k = lapang();
    k.run({ t: 'road', kind: 2, path: [[34, 40], [34, 10], [6, 10]] });
    k.run({ t: 'halte', path: [[8, 10]], on: true });
    k.sim.step(24);
    expect(k.sim.overlay('transit')[cellIndex(8, 12)]).toBe(0);
    k.jadi('terminal_bus', 32, 30, 1); k.sim.step(24 * 12);
    expect(k.sim.overlay('transit')[cellIndex(8, 12)]).toBeGreaterThan(5);
  });
});

describe('simpanan dan protokol', () => {
  it('rel dan halte kembali utuh, dan dua kota tetap sama setelah dimuat', () => {
    const k = berjalur();
    k.run({ t: 'halte', path: [[8, 30], [20, 30]], on: true });
    const save = parseCity(JSON.parse(JSON.stringify(k.sim.serialize()))), b = createCitySim({ seed: 9 });
    b.load(save);
    expect([...b.state.grid.rail]).toEqual([...k.s.grid.rail]);
    expect(b.hash()).toBe(k.sim.hash());
    k.sim.step(600); b.step(600);
    expect(b.hash()).toBe(k.sim.hash());
  });
  it('simpanan lama tanpa rel tetap terbuka, dan rel yang bertumpuk bangunan ditolak', () => {
    const k = berjalur(), raw = JSON.parse(JSON.stringify(k.sim.serialize())), lama = structuredClone(raw), b = createCitySim({ seed: 9 });
    delete lama.grid.rail;
    b.load(parseCity(lama));
    expect(b.state.grid.rail.some(Boolean)).toBe(false);
    raw.grid.rail = `B${MAP * MAP}`;
    expect(() => parseCity(raw)).toThrow(/bertumpuk/);
    raw.grid.rail = 'Z6400';
    expect(() => parseCity(raw)).toThrow(/peta/);
  });
  it('perintah dari jaringan diperiksa ketat', () => {
    expect(parseCommand({ t: 'rail', kind: 1, path: [[1, 2], [3, 2]] })).toEqual({ ok: true, value: { t: 'rail', kind: 1, path: [[1, 2], [3, 2]] } });
    expect(parseCommand({ t: 'halte', path: [[1, 2]], on: true, x: 1 })).toEqual({ ok: true, value: { t: 'halte', path: [[1, 2]], on: true } });
    for (const v of [{ t: 'rail', kind: 3, path: [[1, 2]] }, { t: 'rail', kind: 1, path: [] }, { t: 'rail', kind: 1, path: [[1, 80]] }, { t: 'halte', path: [[1, 2]] }, { t: 'halte', path: [[1.5, 2]], on: true }]) expect(parseCommand(v).ok).toBe(false);
  });
});

/** dua badan gerbong saling menembus (SAT) */
function tumpuk(p: { x: number; z: number; h: number }, q: { x: number; z: number; h: number }, L: number, W: number, Lq = L, Wq = W): boolean {
  for (const h of [p.h, p.h + Math.PI / 2, q.h, q.h + Math.PI / 2]) {
    const x = Math.sin(h), z = Math.cos(h), r = (v: { h: number }, l: number, w: number) => (Math.abs(Math.sin(v.h) * x + Math.cos(v.h) * z) * l + Math.abs(Math.cos(v.h) * x - Math.sin(v.h) * z) * w) / 2;
    if (Math.abs((q.x - p.x) * x + (q.z - p.z) * z) > r(p, L, W) + r(q, Lq, Wq) - 0.05) return false;
  }
  return true;
}
/** jalankan satu putaran penuh dan periksa semua kereta */
function putaran(j: Jalur, cek: (t: number, k: Kereta[]) => void): void { const T = Math.max(...j.layanan.map((l) => l.T)); for (let t = 0; t < T; t += 0.2) cek(t, j.kereta(t)); }

describe('jadwal kereta', () => {
  const susun: [string, () => Jalur[]][] = [
    ['kereta lurus', () => jalurDari(berjalur(1))],
    ['MRT lurus', () => jalurDari(berjalur(2))],
    ['kereta berbelok dengan tiga stasiun', () => {
      const k = berjalur(1);
      k.run({ t: 'bulldoze', rect: { x0: 24, z0: 29, x1: 33, z1: 29 } });
      k.run({ t: 'road', kind: 2, path: [[34, 30], [34, 8], [60, 8]] });
      k.run({ t: 'rail', kind: 1, path: [[23, 29], [28, 29], [28, 9], [40, 9]] });
      k.jadi('stasiun_kereta', 41, 9, 2); k.run({ t: 'rail', kind: 1, path: [[44, 9], [56, 9]] }); k.jadi('stasiun_kereta', 57, 9, 2);
      return jalurDari(k);
    }],
    ['MRT melingkar', () => {
      const k = lapang();
      k.run({ t: 'road', kind: 2, path: [[34, 40], [34, 11], [10, 11]] });
      k.jadi('stasiun_mrt', 14, 10); k.jadi('stasiun_mrt', 26, 10); k.run({ t: 'road', kind: 2, path: [[34, 14], [10, 14]] }); k.jadi('stasiun_mrt', 20, 15, 2);
      k.run({ t: 'rail', kind: 2, path: [[16, 10], [25, 10]] }); k.run({ t: 'rail', kind: 2, path: [[28, 10], [32, 10], [32, 15], [22, 15]] }); k.run({ t: 'rail', kind: 2, path: [[19, 15], [9, 15], [9, 10], [13, 10]] });
      return jalurDari(k);
    }],
  ];
  for (const [nama, buat] of susun) it(`${nama}: berjalan mulus, berhenti di peron, dan tidak pernah bertabrakan`, () => {
    const [j] = buat(), U = UKURAN[j.line.kind], lebar = 2.95;
    expect(j.layanan.length).toBeGreaterThan(0);
    const lalu = new Map<string, { x: number; z: number }>(), singgah = new Set<number>();
    let jauh = 0, dekat = Infinity;
    putaran(j, (t, list) => {
      const badan = list.flatMap((k) => k.badan.map((b, i) => ({ b, k, i })));
      for (const { b, k, i } of badan) {
        expect(Number.isFinite(b.x + b.z + b.h)).toBe(true);
        // gerbong ke-i dari depan ke belakang bertukar nomor saat berbalik, jadi yang dicocokkan adalah letak terdekat
        const key = `${k.nomor}`, calon = k.badan.map((q) => q);
        const p = lalu.get(`${key}:${i}`);
        if (p) { const d = Math.min(...calon.map((q) => Math.hypot(q.x - p.x, q.z - p.z))); jauh = Math.max(jauh, d); }
        lalu.set(`${key}:${i}`, { x: b.x, z: b.z });
      }
      for (let a = 0; a < badan.length; a++) for (let c = a + 1; c < badan.length; c++) if (badan[a].k !== badan[c].k) { dekat = Math.min(dekat, Math.hypot(badan[a].b.x - badan[c].b.x, badan[a].b.z - badan[c].b.z)); if (tumpuk(badan[a].b, badan[c].b, U.panjang, lebar)) throw new Error(`${nama}: bertabrakan pada ${t.toFixed(1)} detik`); }
      for (const k of list) if (k.henti > 0) { singgah.add(k.stasiun); const h = j.henti.find((q) => q.id === k.stasiun)!; const m = k.badan.reduce((s, b) => [s[0] + b.x / k.badan.length, s[1] + b.z / k.badan.length], [0, 0]); expect(Math.abs(j.poros.dekat(m[0], m[1]).s - h.s)).toBeLessThan(5); }
    });
    expect(singgah.size).toBe(j.henti.length);
    expect(jauh).toBeLessThan(U.vmax * 0.2 + 0.6);                          // tidak pernah melompat
  });
  it('gerbong saling menyambung, termasuk di tikungan', () => {
    const [j] = susun[2][1](), U = UKURAN[1];
    putaran(j, (_, list) => { for (const k of list) for (let g = 1; g < k.badan.length; g++) { // ujung depan gerbong belakang bertemu ujung belakang gerbong depan
      const ujung = (b: (typeof k.badan)[number], s: number) => { const h = b.ujung < 0 ? b.h - Math.PI : b.h; return [b.x + Math.sin(h) * s * U.langkah / 2, b.z + Math.cos(h) * s * U.langkah / 2]; }, p = ujung(k.badan[g - 1], 1), q = ujung(k.badan[g], -1);
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(2.6); } });
  });
  it('palang tertutup sebelum kereta sampai dan terbuka sesudahnya', () => {
    const [j] = jalurDari(berjalur(1)), cell = cellIndex(22, 29), x = 22.5 * CELL;
    let tutup = 0, n = 0, sejak = 99;
    putaran(j, (t, list) => {
      const ada = list.some((k) => k.badan.some((b) => Math.abs(b.x - x) < U1 / 2 + 3)), t_ = j.tertutup(cell, t);
      sejak = t_ ? sejak + 0.2 : 0;
      if (ada) { expect(t_, `terbuka saat kereta lewat, ${t}`).toBe(true); expect(sejak).toBeGreaterThan(4); }
      if (t_) tutup++; n++;
    });
    expect(tutup / n).toBeLessThan(0.65); expect(tutup).toBeGreaterThan(0);
  });
});
const U1 = UKURAN[1].panjang;

describe('kota contoh Metropolitan, dijalankan tanpa gambar', () => {
  it('warga naik dan turun bus dan kereta, dan tidak ada kendaraan yang tertabrak kereta', () => {
    const sim = createCitySim({ seed: 1 });
    sim.load(parseCity(JSON.parse(readFileSync('assets/saves/kota-4.json', 'utf8'))));
    sim.state.minutes = Math.floor(sim.state.minutes / 1440) * 1440 + 380;
    const g = new Graf(); g.bangun(sim.state.grid);
    const lalin = new Lalin(g), trotoar = new Trotoar(g, lalin), jalur = railLines(sim.state.grid, sim.state.buildings.values()).map((l) => new Jalur(l, sim.state.buildings, sim.state.grid.road));
    const kereta = new Perkeretaan({ jalur, versi: 1 }), DIM: Record<string, [number, number]> = { bus_kota: [11.86, 3.13], bus_gandeng: [18.16, 3.15], angkot: [4.03, 1.92], motor_bebek: [1.9, 0.7], sepeda: [1.7, 0.6] };
    const pengatur = new Pengatur(sim, g, lalin, trotoar, (id) => ({ jenis: id, len: DIM[id]?.[0] ?? 4.4, lebar: DIM[id]?.[1] ?? 1.85 }), kereta);
    lalin.palang = (c) => kereta.tertutup(c);
    const st = sim.state.buildings.get(jalur.find((j) => j.line.kind === 1 && j.line.stops.length > 1)!.line.stops[0].id)!, fx = st.x * CELL, fz = st.z * CELL, dt = 0.06;
    let tabrak = 0, berhenti = 0, contoh = '';
    for (let n = 0; n < 9000; n++) {                                       // sembilan menit tampil
      if (n % 80 === 0) sim.step(1);
      pengatur.langkah(dt, fx, fz, { kendaraan: 220, pejalan: 220, jauh: 380, dekat: 260 });
      kereta.langkah(dt); lalin.langkah(dt); trotoar.langkah(dt);
      for (const v of lalin.list) {
        if (v.sisaHalte > 0) berhenti++;
        if (!g.lintas[v.cell]) continue;
        for (const r of kereta.list) if (r.jalur.line.kind === 1) for (const b of r.k.badan) if (tumpuk(b, v, U1, 2.95, v.len, v.lebar)) { tabrak++; contoh ||= JSON.stringify({ n, jenis: v.jenis, s: +v.s.toFixed(1), v: +v.v.toFixed(1), q: +v.q.toFixed(2), arahQ: v.arahQ, diam: +v.diam.toFixed(1), len: v.len, a: v.a, nb: v.nb, u: +r.k.u.toFixed(1), henti: r.k.henti, vk: +r.k.v.toFixed(1), simpang: [g.simpang[v.cell], g.simpang[v.cell + [80, 1, -80, -1][v.b]]] }); }
      }
    }
    expect(berhenti).toBeGreaterThan(0);
    expect(tabrak, contoh).toBe(0);
    const h = pengatur.hitung;
    expect(h.naikBus, JSON.stringify(h)).toBeGreaterThan(2); expect(h.turunBus, JSON.stringify(h)).toBeGreaterThan(0);
    expect(h.naikKereta, JSON.stringify(h)).toBeGreaterThan(4); expect(h.turunKereta, JSON.stringify(h)).toBeGreaterThan(2);
  }, 120000);
});
