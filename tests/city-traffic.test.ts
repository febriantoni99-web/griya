/** Lalu lintas kota: jalur, antrean, persimpangan, dan batas jumlah. Murni tanpa WebGL. */
import { describe, expect, it } from 'vitest';
import { createCitySim } from '../src/city/sim';
import { CELL, HOME, MAP, cellIndex, type Era, type FieldId, type Grid } from '../src/city/types';
import { DIRS } from '../src/city/view/roads';
import { Graf, STEP, akses, balik, kurva, pusat, titik } from '../src/city/view/traffic/graf';
import { Lalin, type Kendaraan } from '../src/city/view/traffic/lalin';
import { rupaWarga, segitigaOrang, sosok } from '../src/city/view/traffic/orang';
import { Trotoar } from '../src/city/view/traffic/pejalan';
import { Pengatur } from '../src/city/view/traffic/pengatur';
import { SIFAT, pilihCara } from '../src/city/view/traffic/pilihan';
import { N, X0, Z0, kotaContoh } from '../dev/warga-kota';

const kosong = (): Grid => ({ terrain: new Uint8Array(MAP * MAP), road: new Uint8Array(MAP * MAP), zone: new Uint8Array(MAP * MAP), rail: new Uint8Array(MAP * MAP) });
/** kisi jalan aspal tiap 5 petak dengan satu jalan raya di x = 15 */
function kisi(n = 26): Graf {
  const g = kosong();
  for (let z = 5; z <= n; z++) for (let x = 5; x <= n; x++) if (x % 5 === 0 || z % 5 === 0) g.road[cellIndex(x, z)] = x === 15 ? 3 : 2;
  const f = new Graf(); f.bangun(g); return f;
}
let bibit = 7;
const acak = (): number => { bibit = (Math.imul(bibit, 1103515245) + 12345) & 0x7fffffff; return bibit / 0x7fffffff; };

describe('graf', () => {
  const g = kisi();
  it('medan arah membawa setiap petak ke tujuan lewat jalan yang tersambung', () => {
    const tujuan = cellIndex(20, 23), m = g.ke(tujuan);
    for (const awal of [cellIndex(5, 5), cellIndex(12, 10), cellIndex(26, 25)]) {
      let c = awal, n = 0, a = -1;
      while (c !== tujuan && n++ < 200) { a = g.arah(m, c, a); expect(a).toBeGreaterThanOrEqual(0); expect(g.mask[c] & (1 << a)).toBeTruthy(); c += STEP[a]; expect(g.kind[c]).toBeGreaterThan(0); }
      expect(c).toBe(tujuan);
    }
  });
  it('lengkung bersambung mulus dan berjalan di kiri', () => {
    const o = new Float64Array(3);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      if (b === balik(a)) continue;
      const k = kurva(a, b, 1.55, 1.55);
      titik(k, 0, o);
      const kiri = DIRS[(a + 1) % 4];
      expect(o[0] * kiri[0] + o[1] * kiri[1]).toBeCloseTo(1.55, 3);
      expect(Math.sin(o[2])).toBeCloseTo(DIRS[a][0], 1); expect(Math.cos(o[2])).toBeCloseTo(DIRS[a][1], 1);
      titik(k, k.L, o);
      expect(Math.sin(o[2])).toBeCloseTo(DIRS[b][0], 1); expect(Math.cos(o[2])).toBeCloseTo(DIRS[b][1], 1);
    }
  });
  it('pintu masuk menghadap jalan di muka bangunan', () => {
    expect(akses(g, { x: 6, z: 9, w: 1, d: 1, rot: 0, model: 'warga_papan' })).toEqual({ cell: cellIndex(6, 10), sisi: 2 });
    expect(akses(g, { x: 30, z: 30, w: 1, d: 1, rot: 0, model: 'warga_papan' })).toBeNull();
  });
});

/** Dua badan persegi panjang bertumpuk (SAT), dengan toleransi t. */
function tumpuk(p: Kendaraan, q: Kendaraan, t = 0.25): boolean {
  const dx = q.x - p.x, dz = q.z - p.z;
  for (const h of [p.h, p.h + Math.PI / 2, q.h, q.h + Math.PI / 2]) {
    const x = Math.sin(h), z = Math.cos(h), r = (v: Kendaraan) => Math.abs(Math.sin(v.h) * x + Math.cos(v.h) * z) * (v.len / 2) + Math.abs(Math.cos(v.h) * x - Math.sin(v.h) * z) * (v.lebar / 2);
    if (Math.abs(dx * x + dz * z) > r(p) + r(q) - t) return false;
  }
  return true;
}

describe('kendaraan', () => {
  it('ratusan perjalanan acak: sampai, tidak menembus, dan selalu di jalan', () => {
    const g = kisi(), l = new Lalin(g), jalan = [...g.kind.keys()].filter((i) => g.kind[i] && !g.simpang[i]);
    const pilih = () => { const cell = jalan[Math.floor(acak() * jalan.length)], sisi = g.mask[cell] & 1 ? (acak() < 0.5 ? 1 : 3) : acak() < 0.5 ? 0 : 2; return { cell, sisi }; };
    let dibuat = 0, tabrak = 0, puncak = 0, langkah = 0;
    const contoh: string[] = [];
    for (let t = 0; t < 6000; t++) {
      if (t < 4500 && l.list.length < 110) {
        const besar = acak() < 0.12, r = acak();
        const v = l.muncul({ jenis: besar ? 'bus_kota' : 'sedan', len: besar ? 11.9 : r < 0.4 ? 2 : 4.6, lebar: besar ? 2.6 : r < 0.4 ? 0.7 : 1.9, warga: t, dari: pilih(), ke: pilih(), vmax: 8 + acak() * 5, laju: acak() < 0.5 ? 0 : 1, besar });
        if (v) dibuat++;
      }
      l.langkah(1 / 20);
      puncak = Math.max(puncak, l.list.length);
      if (t % 10) continue;
      langkah++;
      for (let i = 0; i < l.list.length; i++) for (let j = 0; j < i; j++) {
        const p = l.list[i], q = l.list[j];
        if (p.q > 0.05 || q.q > 0.05 || Math.abs(p.x - q.x) + Math.abs(p.z - q.z) > 14) continue;
        if (tumpuk(p, q)) { tabrak++; if (contoh.length < 8) contoh.push(`t${t} ${p.jenis}(${p.a}${p.b} l${p.laju} s${p.s.toFixed(1)}) x ${q.jenis}(${q.a}${q.b} l${q.laju} s${q.s.toFixed(1)}) petak ${p.cell}/${q.cell} simpang ${g.simpang[p.cell]}${g.simpang[q.cell]} jenis ${g.kind[p.cell]}`); }
      }
    }
    if (process.env.RINCI) console.log({ dibuat, sisa: l.list.length, puncak, tabrak, langkah }, contoh.join('\n'), '\nSISA', l.list.slice(0, 25).map((v) => `#${v.id} ${v.cell % MAP},${Math.floor(v.cell / MAP)} ${v.a}${v.b}${v.nb} l${v.laju} s${v.s.toFixed(1)} v${v.v.toFixed(1)} diam${v.diam.toFixed(0)} q${v.q.toFixed(1)} macet${v.macet} tuj ${v.tujuan!.cell % MAP},${Math.floor(v.tujuan!.cell / MAP)} len${v.len}`).join('\n'));
    expect(dibuat).toBeGreaterThan(400);
    expect(l.list.length).toBeLessThan(25);
    expect(tabrak / Math.max(1, dibuat)).toBeLessThan(0.02);
  }, 60000);
});

describe('pilihan kendaraan', () => {
  const warga = (seed: number, age: number, money: number) => ({ seed, age, money });
  it('mengikuti era, uang, umur, dan karier', () => {
    const jenis = (era: Era, money: number, bidang?: FieldId) => { const m = new Map<string, number>(); for (let i = 0; i < 600; i++) { const c = pilihCara(warga(i * 97 + 5, 30, money), bidang, era, 25, 0); if (c.cara === 'kendaraan') m.set(c.jenis, (m.get(c.jenis) ?? 0) + 1); } return m; };
    const desa = jenis(0, 1e6), metro = jenis(4, 5e7);
    expect(desa.get('sepeda') ?? 0).toBeGreaterThan(100); expect(desa.has('mobil_listrik')).toBe(false);
    expect(metro.get('mobil_listrik') ?? 0).toBeGreaterThan(100); expect(metro.has('becak')).toBe(false);
    expect(jenis(2, 1e6, 'kepolisian').get('mobil_polisi') ?? 0).toBeGreaterThan(100);
    for (const m of [desa, metro]) for (const id of m.keys()) expect(SIFAT[id], id).toBeDefined();
    for (let i = 0; i < 50; i++) expect(pilihCara(warga(i, 8, 0), undefined, 2, 6, 0).cara).toBe('jalan');
  });
});

describe('orang', () => {
  it('250 sampai 400 segitiga per orang dan rupa tetap untuk warga yang sama', () => {
    const g = sosok(), jumlah: number[] = [];
    for (let i = 0; i < 200; i++) for (const age of [9, 30, 70]) { const c = { seed: i * 131, female: i % 2 === 0, age, career: null }; const r = rupaWarga(c); jumlah.push(segitigaOrang(g, r.mask)); expect(rupaWarga(c)).toBe(r); }
    if (process.env.RINCI) console.log('segitiga orang', Math.min(...jumlah), Math.max(...jumlah), 'geometri', g.index!.count / 3);
    expect(Math.min(...jumlah)).toBeGreaterThanOrEqual(250); expect(Math.max(...jumlah)).toBeLessThanOrEqual(400);
  });
});

describe('kampung awal', () => {
  it('jalan kampung asal dilalui warga kota baru, dan kecepatan cepat tidak menumpuk kendaraan', () => {
    const sim = createCitySim({ seed: 20261 }), g = new Graf(); g.bangun(sim.state.grid);
    const l = new Lalin(g), t = new Trotoar(g, l), p = new Pengatur(sim, g, l, t, (id) => ({ jenis: id, len: /motor|sepeda|becak/.test(id) ? 2 : 4.6, lebar: 1.2 })), fx = (HOME.cx + 0.5) * CELL, fz = (HOME.road + 0.5) * CELL;
    let asal = 0, tabrak = 0, orang = 0;
    for (let k = 0; k < 60 * 150; k++) {                                 // 15 menit game per detik, percepatan tampil 3x
      if (k % 20 === 0) sim.step(1);
      p.langkah(3 / 60, fx, fz, { kendaraan: 220, pejalan: 220, jauh: 300, dekat: 160 }); l.langkah(3 / 60); t.langkah(3 / 60);
      if (k % 15) continue;
      asal += l.list.filter((v) => Math.floor(v.cell / MAP) === HOME.road && v.cell % MAP >= HOME.x0 && v.cell % MAP <= HOME.x1).length;
      orang += t.list.length;
      for (let i = 0; i < l.list.length; i++) for (let j = 0; j < i; j++) if (l.list[i].q < 0.05 && l.list[j].q < 0.05 && tumpuk(l.list[i], l.list[j])) tabrak++;
    }
    if (process.env.RINCI) console.log('kampung', { asal, tabrak, orang });
    expect(asal).toBeGreaterThan(5); expect(orang).toBeGreaterThan(20); expect(tabrak).toBeLessThan(6);
  }, 60000);
});

describe('warga di jalan', () => {
  it.each([0, 2, 4] as Era[])('era %i: batas jumlah, orang di trotoar, tiap warga satu perjalanan, dan ringan', (era) => {
    const sim = kotaContoh(era, 7.1), g = new Graf(); g.bangun(sim.state.grid);
    const l = new Lalin(g), t = new Trotoar(g, l), p = new Pengatur(sim, g, l, t, (id) => ({ jenis: id, len: /truk|bus/.test(id) ? 8 : /motor|sepeda|skuter|becak/.test(id) ? 2 : 4.6, lebar: /truk|bus/.test(id) ? 2.6 : /motor|sepeda|skuter/.test(id) ? 0.7 : 1.9 }));
    const fx = (X0 + N * 2) * CELL, fz = (Z0 + N * 2) * CELL, batas = { kendaraan: 220, pejalan: 220, jauh: 340, dekat: 170 };
    let puncakV = 0, puncakP = 0, dijalan = 0, contoh = 0, ms = 0, n = 0;
    const jenis = new Set<string>(), bagian = [0, 0, 0];
    for (let k = 0; k < 60 * 45; k++) {
      sim.state.minutes += 1 / 60;
      const t0 = performance.now();
      p.langkah(1 / 60, fx, fz, batas); const t1 = performance.now(); l.langkah(1 / 60); const t2 = performance.now(); t.langkah(1 / 60);
      if (k > 300) { const t3 = performance.now(); ms += t3 - t0; bagian[0] += t1 - t0; bagian[1] += t2 - t1; bagian[2] += t3 - t2; n++; }
      puncakV = Math.max(puncakV, l.list.length); puncakP = Math.max(puncakP, t.list.length);
      if (k % 30) continue;
      for (const v of l.list) jenis.add(v.jenis);
      const naik = [...l.list.filter((v) => !v.tag).map((v) => v.warga), ...t.list.filter((o) => o.warga).map((o) => o.warga)];
      expect(new Set(naik).size, 'warga berada di satu tempat').toBe(naik.length);
      for (const o of t.list) if (o.fase === 'jalan') {
        contoh++;
        const c = g.kind[o.cell], [cx, cz] = pusat(o.cell), lurus = g.mask[o.cell] === 5 ? Math.abs(o.x - cx) : g.mask[o.cell] === 10 ? Math.abs(o.z - cz) : 99;
        if (lurus < (c === 3 ? 6.2 : c === 2 ? 3.1 : 2.4)) dijalan++;
      }
    }
    if (process.env.RINCI) console.log(`era ${era}: kendaraan ${puncakV}, pejalan ${puncakP}, ${(ms / n).toFixed(2)} ms per langkah (pengatur, kendaraan, pejalan: ${bagian.map((b) => (b / n).toFixed(2)).join(' ')}), jenis ${[...jenis].join(' ')}`);
    expect(puncakV).toBeLessThanOrEqual(222); expect(puncakP).toBeLessThanOrEqual(226);
    expect(puncakV + puncakP).toBeGreaterThan(40);
    expect(dijalan).toBe(0); expect(contoh).toBeGreaterThan(20);
  }, 60000);
});
