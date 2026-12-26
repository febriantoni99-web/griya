/** Hiasan bergerak di luar jalan: pesawat dan helikopter pada era besar, perahu di air. Memakai gambar yang sama dengan kendaraan. */
import type { AssetLibrary, Id } from '../../../contracts';
import { CELL, MAP, TERRAIN, cellIndex, type CitySim } from '../../types';
import { WATER_Y } from '../roads';
import type { Armada, Cahaya } from './gambar';

interface Terbang { id: Id; x: number; y: number; z: number; h: number; v: number; sisa: number; putar: number; turun: number }
interface Perahu { id: Id; x: number; z: number; h: number; ke: number; v: number; cell: number }

export class Langit {
  private terbang: Terbang[] = [];
  private perahu: Perahu[] = [];
  private tunggu = 12; private tungguHeli = 25; private periksa = 0; private waktu = 0;
  private air: number[] | null = null;
  constructor(private readonly sim: CitySim, private readonly assets: Pick<AssetLibrary, 'asset'>) {}
  bersih(): void { this.terbang = []; this.perahu = []; this.air = null; }
  private ada(id: Id): boolean { return this.assets.asset(id) !== undefined; }

  langkah(dt: number, fx: number, fz: number, jauh: number): void {
    const { state } = this.sim, { era } = state;
    this.waktu += dt;
    if (era >= 3 && (this.tunggu -= dt) < 0) {
      this.tunggu = 45 + Math.random() * 60;
      if (this.ada('pesawat_penumpang')) {
        const h = Math.random() * 6.283, s = (Math.random() - 0.5) * 300, bandara = [...state.buildings.values()].find((b) => b.model === 'bandara' && b.progress >= 1);
        const tx = bandara ? (bandara.x + bandara.w / 2) * CELL : fx + Math.cos(h) * s, tz = bandara ? (bandara.z + bandara.d / 2) * CELL : fz - Math.sin(h) * s, L = 900;
        this.terbang.push({ id: 'pesawat_penumpang', x: tx - Math.sin(h) * L, z: tz - Math.cos(h) * L, y: bandara ? 150 : 170 + Math.random() * 60, h, v: 62, sisa: bandara ? L - 60 : L * 2, putar: 0, turun: bandara ? 135 / (L - 60) : 0 });
      }
    }
    if (era >= 3 && (this.tungguHeli -= dt) < 0) {
      this.tungguHeli = 60 + Math.random() * 70;
      if (this.ada('helikopter') && !this.terbang.some((t) => t.id === 'helikopter')) { const h = Math.random() * 6.283, r = Math.min(jauh, 260); this.terbang.push({ id: 'helikopter', x: fx - Math.sin(h) * r, z: fz - Math.cos(h) * r, y: 74 + Math.random() * 30, h: h + 0.5, v: 24, sisa: 1500, putar: 0.16, turun: 0 }); }
    }
    for (const t of this.terbang) { const s = t.v * dt; t.h += (t.putar * dt * t.v) / 24; t.x += Math.sin(t.h) * s; t.z += Math.cos(t.h) * s; t.y -= t.turun * s; t.sisa -= s; }
    this.terbang = this.terbang.filter((t) => t.sisa > 0);

    if ((this.periksa -= dt) < 0) {
      this.periksa = 2;
      const g = state.grid.terrain, basah = (i: number) => g[i] === TERRAIN.air && !state.grid.road[i];
      if (!this.air) { this.air = []; for (let z = 1; z < MAP - 1; z++) for (let x = 1; x < MAP - 1; x++) { const i = cellIndex(x, z); if (basah(i) && basah(i - 1) && basah(i + 1) && basah(i - MAP) && basah(i + MAP)) this.air.push(i); } }
      this.perahu = this.perahu.filter((p) => basah(p.cell) && Math.abs(p.x - fx) < jauh + 80 && Math.abs(p.z - fz) < jauh + 80);
      const dekat = this.air.filter((i) => Math.abs(((i % MAP) + 0.5) * CELL - fx) < jauh && Math.abs((Math.floor(i / MAP) + 0.5) * CELL - fz) < jauh), mau = Math.min(6, Math.floor(dekat.length / 9));
      for (let n = 0; this.perahu.length < mau && n < 3; n++) {
        const i = dekat[Math.floor(Math.random() * dekat.length)], x = ((i % MAP) + 0.5) * CELL, z = (Math.floor(i / MAP) + 0.5) * CELL;
        if (this.perahu.some((p) => Math.hypot(p.x - x, p.z - z) < 26)) continue;
        const feri = !this.perahu.some((p) => p.id === 'kapal_feri') && this.ada('kapal_feri') && dekat.length > 60 && [...state.buildings.values()].some((b) => b.model === 'pelabuhan' && b.progress >= 1), id = feri ? 'kapal_feri' : 'perahu_nelayan', h = Math.random() * 6.283;
        if (this.ada(id)) this.perahu.push({ id, x, z, h, ke: h, v: feri ? 3 : 1.4, cell: i });
      }
    }
    if (this.air) for (const p of this.perahu) {
      const look = p.id === 'kapal_feri' ? 40 : 15, cek = (h: number) => { const x = Math.floor((p.x + Math.sin(h) * look) / CELL), z = Math.floor((p.z + Math.cos(h) * look) / CELL); return x > 0 && z > 0 && x < MAP - 1 && z < MAP - 1 && state.grid.terrain[cellIndex(x, z)] === TERRAIN.air && !state.grid.road[cellIndex(x, z)] && !this.perahu.some((o) => o !== p && Math.hypot(o.x - p.x - Math.sin(h) * look, o.z - p.z - Math.cos(h) * look) < 12); };
      if (!cek(p.ke)) p.ke += 0.6;
      let d = p.ke - p.h; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
      p.h += Math.max(-0.35 * dt, Math.min(0.35 * dt, d));
      if (cek(p.h)) { p.x += Math.sin(p.h) * p.v * dt; p.z += Math.cos(p.h) * p.v * dt; p.cell = cellIndex(Math.floor(p.x / CELL), Math.floor(p.z / CELL)); }
    }
  }
  gambar(a: Armada, c: Cahaya, ex: number, ey: number, ez: number, malam: number): void {
    for (const t of this.terbang) {
      a.tulis(t.id, t.x, t.y, t.z, t.h, 0, Math.hypot(t.x - ex, t.y - ey, t.z - ez), 1, t.id === 'helikopter' ? 0.12 : -t.turun * 0.3, t.putar ? -0.14 : 0);
      if (malam > 0.05 || t.id !== 'helikopter') { const k = Math.sin(this.waktu * 6) > 0.4 ? 1 : 0.1; c.titik(t.x, t.y - 0.5, t.z, 1.1, 3 * k, 0.4 * k, 0.3 * k); }
    }
    this.perahu.forEach((p, i) => { const s = Math.sin(this.waktu * 0.9 + i); a.tulis(p.id, p.x, WATER_Y + s * 0.05, p.z, p.h, i, Math.hypot(p.x - ex, ey, p.z - ez), 1, s * 0.02, Math.cos(this.waktu * 0.7 + i) * 0.035); if (malam > 0.05) c.titik(p.x, WATER_Y + 2.2, p.z, 0.7, 2.4 * malam, 1.7 * malam, 0.8 * malam); });
  }
}
