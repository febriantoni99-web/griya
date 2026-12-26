/** Kereta dan MRT yang sedang berjalan, beserta warga di dalamnya. Letaknya dari jadwal (../jalur.ts); di sini hanya jam, penumpang, dan gambar. */
import { linkedStations } from '../../rel';
import { RAIL } from '../../types';
import { UKURAN, type Jalur, type Kereta } from '../jalur';
import type { Armada, Cahaya } from './gambar';

/** Warga di dalam kereta; ikut bergerak supaya bisa diikuti kamera. */
export interface Naik { warga: number; turun: number; ke: number; x: number; y: number; z: number; h: number; selesai: boolean }
export interface Rangkaian { jalur: Jalur; k: Kereta; penumpang: Naik[] }
export interface SumberRel { readonly jalur: readonly Jalur[]; readonly versi: number }

export class Perkeretaan {
  waktu = 0;
  readonly list: Rangkaian[] = [];
  /** stasiun -> jalurnya; hanya stasiun yang tersambung */
  readonly jalurDi = new Map<number, Jalur>();
  private readonly muatan = new Map<string, Naik[]>();
  private readonly berhenti = new Map<string, number>();
  private versi = -1;
  /** dipanggil sekali tiap kali kereta berhenti di stasiun */
  tiba: (r: Rangkaian) => void = () => {};
  constructor(private readonly rel: SumberRel) {}

  bersih(): void { for (const l of this.muatan.values()) for (const p of l) p.selesai = true; this.muatan.clear(); this.berhenti.clear(); this.list.length = 0; }
  private susun(): void {
    if (this.versi === this.rel.versi) return;
    this.versi = this.rel.versi;
    this.bersih(); this.jalurDi.clear();
    for (const j of this.rel.jalur) if (j.layanan.length) for (const id of linkedStations([j.line]).keys()) this.jalurDi.set(id, j);
  }
  langkah(dt: number): void {
    this.susun();
    this.waktu += dt;
    this.list.length = 0;
    this.rel.jalur.forEach((jalur, n) => {
      if (!jalur.layanan.length) return;
      for (const k of jalur.kereta(this.waktu)) {
        const key = `${n}:${k.nomor}`;
        let penumpang = this.muatan.get(key);
        if (!penumpang) this.muatan.set(key, (penumpang = []));
        const r: Rangkaian = { jalur, k, penumpang }, b = k.badan[k.badan.length >> 1], y = UKURAN[jalur.line.kind].y;
        for (const p of penumpang) { p.x = b.x; p.y = y; p.z = b.z; p.h = b.h; }
        this.list.push(r);
        if (!k.stasiun) this.berhenti.delete(key);
        else if (this.berhenti.get(key) !== k.stasiun) { this.berhenti.set(key, k.stasiun); this.tiba(r); }
      }
    });
  }
  /** Stasiun tujuan masih di depan kereta ini pada arah perjalanannya sekarang. */
  searah(r: Rangkaian, tujuan: number): boolean {
    const { jalur: j, k } = r;
    if (j.poros.loop) return true;
    const i = j.henti.findIndex((h) => h.id === tujuan);
    return i >= 0 && (i - k.kaki.dari) * k.kaki.arah > 0;
  }
  tertutup(cell: number): boolean { return this.rel.jalur.some((j) => j.lintasan.has(cell) && j.tertutup(cell, this.waktu)); }

  gambar(armada: Armada, cahaya: Cahaya, ex: number, ey: number, ez: number, malam: number): void {
    for (const { jalur, k } of this.list) {
      const U = UKURAN[jalur.line.kind], n = k.badan.length;
      for (const b of k.badan) armada.tulis(U.model, b.x, U.y, b.z, b.h, 0, Math.hypot(b.x - ex, U.y - ey, b.z - ez));
      if (malam < 0.03) continue;
      for (const [b, depan] of [[k.badan[n - 1], true], [k.badan[0], false]] as const) {
        // kedua gerbong ujung menghadap keluar, jadi moncongnya searah b.h
        const s = Math.sin(b.h), c = Math.cos(b.h), L = U.panjang / 2;
        for (const o of [-0.95, 0.95]) cahaya.titik(b.x + s * L + c * o, U.y + 1.25, b.z + c * L - s * o, depan ? 0.34 : 0.22, (depan ? 3.4 : 2) * malam, (depan ? 3 : 0.12) * malam, (depan ? 2.3 : 0.06) * malam);
        if (depan && jalur.line.kind === RAIL.krl) cahaya.titik(b.x + s * (L + 8), U.y + 0.05, b.z + c * (L + 8), 8, 0.4 * malam, 0.36 * malam, 0.26 * malam, b.h + 20);
      }
    }
    // lampu merah berkedip di palang yang tertutup
    if (Math.sin(this.waktu * 7) > 0) for (const j of this.rel.jalur) for (const c of j.lintasan.keys()) if (j.tertutup(c, this.waktu)) { const [x, z] = [((c % 80) + 0.5) * 16, (Math.floor(c / 80) + 0.5) * 16]; if (Math.hypot(x - ex, ey, z - ez) < 500) this.lampu?.(c, cahaya); }
  }
  /** letak lampu palang, diisi perakit karena bergantung pada lebar jalan */
  lampu?: (cell: number, cahaya: Cahaya) => void;
}
