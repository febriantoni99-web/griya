/**
 * Lalu lintas kota: kendaraan dan pejalan yang mewakili warga simulasi. Gerak murni ada di ./traffic/*; di sini perakitan dan gambar.
 * Koordinat dalam grup = meter kota; grup digeser sebesar origin().
 */
import * as THREE from 'three';
import type { AssetLibrary, Engine, Id, Quality } from '../../contracts';
import type { CitySim, CityTraffic } from '../types';
import type { CityAtlas } from './atlas';
import { naikDi, type CityRails } from './rails';
import { ROAD_Y } from './roads';
import { Armada, Cahaya } from './traffic/gambar';
import { Graf } from './traffic/graf';
import { Lalin, type Kendaraan } from './traffic/lalin';
import { Perkeretaan, type Naik } from './traffic/kereta';
import { Langit } from './traffic/langit';
import { GAYA, Kerumunan, rupaPengendara } from './traffic/orang';
import { Trotoar, type Pejalan } from './traffic/pejalan';
import { Pengatur, type Ukuran } from './traffic/pengatur';
import { SADEL, pengganti } from './traffic/pilihan';

const MUTU: Record<Quality, { kendaraan: number; pejalan: number; jauh: number; dekat: number }> = {
  low: { kendaraan: 90, pejalan: 90, jauh: 260, dekat: 110 }, medium: { kendaraan: 220, pejalan: 220, jauh: 380, dekat: 170 },
  high: { kendaraan: 300, pejalan: 320, jauh: 460, dekat: 220 }, ultra: { kendaraan: 400, pejalan: 440, jauh: 560, dekat: 280 },
};
const KAPASITAS = 540;
/** Percepatan tampil 1..3 dari menit game per detik nyata (1, 5, 15). */
export const percepatan = (menit: number): number => (menit <= 0 ? 0 : Math.min(3, Math.max(1, 1 + (2 * Math.log(menit)) / Math.log(15))));

export interface TrafficDebug extends CityTraffic { readonly ms: number; readonly lalin: Lalin; readonly trotoar: Trotoar; readonly pengatur: Pengatur; readonly graf: Graf; readonly kereta: Perkeretaan; triangles(): number }

export function createCityTraffic({ engine, assets, sim, atlas, origin, rails }: { engine: Engine; assets: AssetLibrary; sim: CitySim; atlas: CityAtlas; origin: () => [number, number]; rails?: CityRails }): TrafficDebug {
  const root = new THREE.Group();
  root.name = 'lalu_lintas';
  const graf = new Graf(), lalin = new Lalin(graf), trotoar = new Trotoar(graf, lalin), langit = new Langit(sim, assets), kereta = new Perkeretaan(rails ?? { jalur: [], versi: 0 });
  lalin.palang = (c) => kereta.tertutup(c);
  kereta.lampu = (c, l) => { for (const p of rails!.palang) if (p.cell === c) for (const o of [-0.32, 0.32]) l.titik(p.x + Math.cos(p.h) * o + Math.sin(p.h) * 0.2, 2.5, p.z - Math.sin(p.h) * o + Math.cos(p.h) * 0.2, 0.3, 4, 0.2, 0.1); };
  /** tambahan tinggi di atas perlintasan */
  const naik = (cell: number, x: number, z: number): number => { if (!graf.lintas[cell]) return 0; const t = graf.mask[cell] & 5 ? z - (Math.floor(cell / 80) + 0.5) * 16 : x - ((cell % 80) + 0.5) * 16; return naikDi(t); };
  const armada = new Armada(atlas, KAPASITAS, pengganti), cahaya = new Cahaya(KAPASITAS * 5 + 64), orang = new Kerumunan(760);
  root.add(armada.mesh, cahaya.mesh, orang.mesh);

  const ukuran = new Map<Id, Ukuran>();
  const ukur = (id: Id): Ukuran => {
    let u = ukuran.get(id);
    if (!u) { const jenis = assets.asset(id) ? id : pengganti(id), d = assets.asset(jenis)?.dims ?? [1.9, 1.6, 4.4]; ukuran.set(id, (u = { jenis, len: Math.max(1.5, d[2]), lebar: d[0] })); }
    return u;
  };
  const pengatur = new Pengatur(sim, graf, lalin, trotoar, ukur, kereta);

  let malam = 0, malamKe = 0, jalanKotor = true, waktu = 0, ms = 0, segitiga = 0;
  const off = sim.on((e) => { if (e.type === 'building' || e.type === 'removed') pengatur.berubah(); });
  const eye = new THREE.Vector3(), o3 = new THREE.Vector3();

  function tulisCahaya(v: Kendaraan, y: number): void {
    const s = Math.sin(v.h), c = Math.cos(v.h), L = v.len / 2, w = v.lebar * 0.34, dua = v.lebar > 1.1, k = malam;
    if (v.darurat) {
      const on = Math.sin(waktu * 14 + v.id) > 0, sy = y + (v.len > 7 ? 3.4 : 2.6), x = v.x + s * L * 0.45, z = v.z + c * L * 0.45;
      cahaya.titik(x + c * 0.45, sy, z - s * 0.45, 1.1, on ? 4 : 0.2, 0.15, 0.15); cahaya.titik(x - c * 0.45, sy, z + s * 0.45, 1.1, 0.15, 0.25, on ? 0.2 : 4);
    } else if (v.jenis === 'mobil_polisi' && Math.sin(waktu * 9 + v.id) > 0) cahaya.titik(v.x, y + 2.1, v.z, 0.8, 0.3, 0.6, 3);
    if (k < 0.03 || v.q > 0.9) return;
    for (const t of dua ? [-1, 1] : [0]) {
      const ox = c * w * t, oz = -s * w * t;
      cahaya.titik(v.x + s * L + ox, y + 0.68, v.z + c * L + oz, 0.27, 2.6 * k, 2.2 * k, 1.5 * k);
      const rem = v.v < 1 ? 2.6 : 1.3;
      cahaya.titik(v.x - s * L + ox, y + 0.75, v.z - c * L + oz, 0.19, rem * k, 0.12 * k, 0.06 * k);
    }
    if (!/sepeda|becak|gerobak/.test(v.jenis)) cahaya.titik(v.x + s * (L + 5), y + 0.05, v.z + c * (L + 5), 5.2, 0.34 * k, 0.29 * k, 0.18 * k, v.h + 20);
  }

  function gambar(): void {
    armada.mulai(); cahaya.mulai();
    for (const v of lalin.list) {
      const y = (graf.kind[v.cell] === 1 ? -0.02 : ROAD_Y) + naik(v.cell, v.x, v.z), yy = v.q > 0 ? y + (0.03 - y) * v.q : y, d = Math.hypot(v.x - eye.x, eye.y, v.z - eye.z);
      // muncul dan hilang di halaman: mengecil sebentar saja di ujung
      const skala = v.q > 0.86 ? Math.max(0.02, (1 - v.q) / 0.14) : 1;
      armada.tulis(v.jenis, v.x, yy, v.z, v.h, v.warna, d, v.warga === pengatur.ikuti ? 1 : skala);
      if (malam > 0.03 || v.darurat || v.jenis === 'mobil_polisi') tulisCahaya(v, yy);
    }
    kereta.gambar(armada, cahaya, eye.x, eye.y, eye.z, malam);
    langit.gambar(armada, cahaya, eye.x, eye.y, eye.z, malam);
    armada.selesai(); cahaya.selesai();
    let n = 0;
    for (const p of trotoar.list) { if (n >= orang.kapasitas) break; orang.tulis(n++, p.x, p.cell >= 0 && graf.lintas[p.cell] ? Math.max(p.y, ROAD_Y + naik(p.cell, p.x, p.z)) : p.y, p.z, p.h, p.langkah, p.ayun, p.fase === 'diam' || p.fase === 'bolak' ? p.gaya : GAYA.jalan, p.rupa); }
    // pengendara roda dua; dari jauh cukup kendaraannya
    for (const v of lalin.list) {
      const s = SADEL[v.jenis];
      if (!s || v.q > 0.86 || n >= orang.kapasitas || Math.abs(v.x - eye.x) + Math.abs(v.z - eye.z) + eye.y > 420) continue;
      if (!v.rupa) { const c = sim.state.citizens.get(v.warga); v.rupa = rupaPengendara(c ?? { seed: v.id * 977, female: false, age: 30, career: null }, s.helm); }
      const y = (graf.kind[v.cell] === 1 ? -0.02 : ROAD_Y) + naik(v.cell, v.x, v.z);
      orang.tulis(n++, v.x + Math.sin(v.h) * s.z, y + s.y - 0.86 * v.rupa.skala, v.z + Math.cos(v.h) * s.z, v.h, s.kayuh ? (v.umur * v.vmax) / 0.9 : 0, s.kayuh && v.v > 0.5 ? 1 : 0, GAYA.kendara, v.rupa);
    }
    orang.kirim(n);
    segitiga = armada.segitiga + n * 330;
  }


  function reset(): void { lalin.bersih(); trotoar.bersih(); pengatur.bersih(); langit.bersih(); kereta.bersih(); jalanKotor = true; }
  /** Kendaraan yang jalannya hilang dilepas; yang lain meneruskan perjalanan di jalan baru. */
  function bangunJalan(): void {
    jalanKotor = false;
    const lama = graf.kind.slice(), lamaMask = graf.mask.slice();
    graf.bangun(sim.state.grid);
    let beda = false;
    for (let i = 0; i < lama.length && !beda; i++) beda = lama[i] !== graf.kind[i] || lamaMask[i] !== graf.mask[i];
    if (!beda) return;
    const rusak = (c: number) => graf.kind[c] === 0 || lamaMask[c] !== graf.mask[c] || lama[c] !== graf.kind[c];
    const sekitar = (c: number, b: number) => rusak(c) || rusak(c + [80, 1, -80, -1][b]);
    for (const v of lalin.list) if (sekitar(v.cell, v.b)) lalin.hapus(v);
    for (const p of trotoar.list) if (p.cell >= 0 && sekitar(p.cell, p.b)) trotoar.hapus(p);
  }

  const cari = (warga: number): Kendaraan | Pejalan | Naik | undefined => pengatur.cari(warga);
  const api: TrafficDebug = {
    root, reset, lalin, trotoar, pengatur, graf, kereta,
    closed: (cell) => kereta.tertutup(cell),
    get ms() { return ms; },
    triangles: () => segitiga,
    roadsChanged() { jalanKotor = true; pengatur.berubah(); },
    setNight(on) { malamKe = on ? 1 : 0; },
    update(dt, menit, camera, focus) {
      const t0 = performance.now(), [ox, oz] = origin(), mutu = MUTU[engine.quality], k = percepatan(menit);
      root.position.set(ox, 0, oz);
      if (jalanKotor) bangunJalan();
      waktu = (waktu + dt) % 1000;
      malam += Math.max(-dt * 0.6, Math.min(dt * 0.6, malamKe - malam));
      eye.setFromMatrixPosition(camera.matrixWorld); eye.x -= ox; eye.z -= oz;
      const fx = focus.x - ox, fz = focus.z - oz, d = Math.hypot(eye.x - fx, eye.y, eye.z - fz);
      if (k > 0) {
        const langkah = Math.min(0.1, dt) * k, n = Math.max(1, Math.ceil(langkah / 0.06));
        pengatur.langkah(dt * k, fx, fz, { kendaraan: mutu.kendaraan, pejalan: d > 420 ? mutu.pejalan >> 2 : mutu.pejalan, jauh: Math.max(110, Math.min(mutu.jauh, d * 1.25 + 70)), dekat: Math.max(70, Math.min(mutu.dekat, d * 0.9 + 45)) });
        kereta.langkah(langkah);
        for (let i = 0; i < n; i++) { lalin.langkah(langkah / n); trotoar.langkah(langkah / n); }
        langit.langkah(Math.min(0.1, dt) * Math.min(k, 1.6), fx, fz, Math.min(mutu.jauh, d * 1.4 + 120));
      }
      gambar();
      ms += (performance.now() - t0 - ms) * 0.05;
    },
    pick(ray) {
      const [ox, oz] = origin(), { origin: a, direction: b } = ray.ray;
      let best: { citizen: number; distance: number } | null = null;
      const uji = (warga: number, x: number, y: number, z: number, r: number) => {
        if (!warga) return;
        o3.set(x + ox - a.x, y - a.y, z + oz - a.z);
        const t = o3.dot(b);
        if (t < 0) return;
        const m = Math.sqrt(Math.max(0, o3.lengthSq() - t * t));
        if (m < r + t * 0.006 && (!best || t < best.distance)) best = { citizen: warga, distance: t };
      };
      for (const v of lalin.list) uji(v.warga, v.x, 0.7, v.z, Math.max(0.8, Math.min(2.4, v.len * 0.36)));
      for (const p of trotoar.list) uji(p.warga, p.x, 0.9, p.z, 0.6);
      return best;
    },
    locate(citizen) {
      const e = cari(citizen);
      if (!e) return null;
      const [ox, oz] = origin();
      return [e.x + ox, 'fase' in e ? 1.9 * e.rupa.skala + e.y : 'ke' in e ? e.y + 4 : 1.9, e.z + oz];
    },
    follow(citizen) { pengatur.ikuti = citizen; },
    stats: () => ({ vehicles: lalin.list.length, walkers: trotoar.list.length, trains: kereta.list.length }),
    dispose() { off(); armada.dispose(); cahaya.dispose(); orang.dispose(); root.removeFromParent(); },
  };
  root.userData = { lalin: api };                     // untuk halaman uji dan QA
  return api;
}
