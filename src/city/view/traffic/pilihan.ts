/** Kendaraan apa yang dipakai siapa: menurut era, uang, umur, dan karier warga. Murni dan deterministik. */
import type { Id } from '../../../contracts';
import type { Citizen, Era, FieldId } from '../../types';
import { TEPI } from './graf';

/** laju jelajah m/s, lajur pilihan di jalan raya, kendaraan besar menghindari jalan tanah */
export interface Sifat { v: number; laju: number; besar?: boolean; darurat?: boolean }
const S = (v: number, laju: number, x: Partial<Sifat> = {}): Sifat => ({ v, laju, ...x });
export const SIFAT: Record<Id, Sifat> = {
  sepeda: S(4, TEPI), sepeda_listrik: S(5.5, TEPI), becak: S(3.6, 1), gerobak_sayur: S(2.2, 1), motor_bebek: S(10, 1), motor_ojek: S(10.5, 1), skuter: S(9.5, 1), motor_sport: S(13, 0), bajaj: S(8.5, 1), angkot: S(9, 1),
  sedan: S(12, 0), hatchback: S(11.5, 0), suv: S(12, 0), mobil_keluarga: S(11.5, 0), mobil_listrik: S(12, 0), mobil_sport: S(14, 0), mobil_klasik: S(9.5, 1), van: S(10.5, 1), pikap: S(10, 1), taksi: S(11.5, 0), mobil_dinas: S(12, 0),
  mobil_polisi: S(12, 0), ambulans: S(13.5, 0, { darurat: true }), mobil_damkar: S(13, 0, { darurat: true, besar: true }), truk_sampah: S(7.5, 1, { besar: true }), mobil_tentara: S(9.5, 1), mobil_perpustakaan: S(9, 1), mobil_siaran: S(10, 1),
  truk_boks: S(9.5, 1), truk_pasir: S(8.5, 1), truk_tangki: S(8.5, 1, { besar: true }), truk_molen: S(8, 1, { besar: true }), truk_kontainer: S(8, 1, { besar: true }), bus_kota: S(9, 1, { besar: true }), bus_gandeng: S(9, 1, { besar: true }), bus_sekolah: S(9, 1), bus_wisata: S(9.5, 1, { besar: true }),
};
/** Pengganti bila asetnya belum ada. */
export const pengganti = (id: Id): Id => (/motor|skuter|sepeda|becak|gerobak/.test(id) ? 'motor_bebek' : 'mobil_keluarga');

/** Tempat duduk pengendara yang terlihat: tinggi sadel, geseran ke depan, memakai helm, mengayuh. */
export const SADEL: Record<Id, { y: number; z: number; helm: boolean; kayuh: boolean }> = {
  motor_bebek: { y: 0.76, z: -0.12, helm: true, kayuh: false }, motor_ojek: { y: 0.78, z: -0.05, helm: true, kayuh: false }, skuter: { y: 0.76, z: -0.18, helm: true, kayuh: false }, motor_sport: { y: 0.8, z: -0.1, helm: true, kayuh: false },
  sepeda: { y: 0.88, z: -0.2, helm: false, kayuh: true }, sepeda_listrik: { y: 0.82, z: -0.2, helm: false, kayuh: false }, becak: { y: 0.98, z: -0.72, helm: false, kayuh: true },
};
type Bobot = [Id, number][];
const undi = (l: Bobot, h: number): Id => { let s = 0; for (const [, w] of l) s += w; let t = h * s; for (const [id, w] of l) if ((t -= w) < 0) return id; return l[0][0]; };
/** bilangan 0..1 dari bibit warga dan garam */
export const acak = (seed: number, garam: number): number => { let t = Math.imul(seed ^ (garam * 0x9e3779b9), 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

const MURAH: Record<Era, Bobot> = {
  0: [['sepeda', 46], ['motor_bebek', 30], ['becak', 14], ['mobil_klasik', 3], ['pikap', 4]],
  1: [['sepeda', 20], ['motor_bebek', 34], ['skuter', 14], ['motor_ojek', 9], ['becak', 6], ['mobil_klasik', 7], ['hatchback', 6], ['pikap', 4]],
  2: [['motor_bebek', 26], ['skuter', 20], ['motor_ojek', 10], ['sepeda', 7], ['bajaj', 6], ['hatchback', 12], ['mobil_keluarga', 10], ['taksi', 4], ['van', 4]],
  3: [['skuter', 20], ['motor_bebek', 16], ['motor_ojek', 10], ['sepeda_listrik', 6], ['hatchback', 14], ['mobil_keluarga', 12], ['sedan', 8], ['taksi', 7], ['motor_sport', 5], ['bajaj', 3]],
  4: [['skuter', 14], ['sepeda_listrik', 14], ['motor_ojek', 9], ['mobil_listrik', 18], ['hatchback', 10], ['mobil_keluarga', 9], ['sedan', 9], ['taksi', 8], ['motor_sport', 5]],
};
const KAYA: Record<Era, Bobot> = {
  0: [['motor_bebek', 40], ['mobil_klasik', 45], ['pikap', 15]],
  1: [['mobil_klasik', 30], ['mobil_keluarga', 30], ['hatchback', 20], ['skuter', 20]],
  2: [['sedan', 30], ['suv', 24], ['mobil_keluarga', 24], ['hatchback', 14], ['mobil_klasik', 5], ['mobil_sport', 3]],
  3: [['sedan', 28], ['suv', 30], ['mobil_listrik', 18], ['mobil_sport', 9], ['motor_sport', 7], ['mobil_klasik', 4]],
  4: [['mobil_listrik', 42], ['suv', 20], ['sedan', 18], ['mobil_sport', 13], ['mobil_klasik', 4]],
};
export type Cara = { cara: 'jalan' } | { cara: 'bus' } | { cara: 'kendaraan'; jenis: Id };
/** Cara bepergian sejauh `petak` petak. `transit` 0..100 = layanan angkutan umum di rumahnya. */
export function pilihCara(c: Pick<Citizen, 'seed' | 'age' | 'money'>, bidang: FieldId | undefined, era: Era, petak: number, transit: number, santai = false): Cara {
  const h = acak(c.seed, 1), k = acak(c.seed, 2);
  if (c.age < 13) return petak <= 14 || h < 0.6 ? { cara: 'jalan' } : transit > 35 ? { cara: 'bus' } : { cara: 'kendaraan', jenis: 'sepeda' };
  if (petak <= 5 || (petak <= 12 && h < (era < 2 ? 0.66 : 0.52)) || (santai && petak <= 16 && h < 0.8)) return { cara: 'jalan' };
  if (c.age < 17) return { cara: 'kendaraan', jenis: era >= 3 && k < 0.5 ? 'sepeda_listrik' : 'sepeda' };
  if (transit > 35 && h > 0.72) return { cara: 'bus' };
  if (!santai) {
    if (bidang === 'kepolisian' && era >= 1 && k < 0.45) return { cara: 'kendaraan', jenis: 'mobil_polisi' };
    if (bidang === 'militer' && k < 0.4) return { cara: 'kendaraan', jenis: 'mobil_tentara' };
    if (bidang === 'pemerintahan' && era >= 1 && k < 0.35) return { cara: 'kendaraan', jenis: 'mobil_dinas' };
  }
  const batas = era < 2 ? 9e6 : 1.6e7;
  return { cara: 'kendaraan', jenis: undi((c.money > batas && k < 0.85 ? KAYA : MURAH)[era], acak(c.seed, 3)) };
}

/** Kendaraan untuk urusan di jam kerja: pengiriman, patroli, liputan. null = pekerjaannya tidak keliling. */
export function kendaraanKerja(bidang: FieldId | undefined, karier: Id | null, era: Era, seed: number): Id | null {
  const h = acak(seed, 5);
  switch (bidang) {
    case 'kepolisian': return era >= 1 || h < 0.5 ? 'mobil_polisi' : 'motor_bebek';
    case 'militer': return h < 0.4 ? 'mobil_tentara' : null;
    case 'transportasi': return /ojek|kurir/.test(karier ?? '') ? (era ? 'motor_ojek' : h < 0.6 ? 'becak' : 'motor_bebek') : /bus|pilot|nakhoda|masinis/.test(karier ?? '') ? null : undi([['taksi', era >= 2 ? 40 : 0], ['bajaj', era >= 1 ? 20 : 0], ['truk_boks', 20], ['becak', era < 2 ? 40 : 0]], h);
    case 'industri': return era >= 2 ? undi([['truk_boks', 40], ['truk_kontainer', era >= 3 ? 22 : 6], ['truk_tangki', 14], ['pikap', 24]], h) : 'pikap';
    case 'konstruksi': return era >= 2 ? undi([['truk_molen', 35], ['truk_pasir', 40], ['pikap', 25]], h) : undi([['truk_pasir', 40], ['pikap', 60]], h);
    case 'pertanian': return undi([['gerobak_sayur', era < 3 ? 45 : 8], ['pikap', 45]], h);
    case 'kuliner': return h < 0.35 ? (era < 2 ? 'gerobak_sayur' : 'van') : null;
    case 'media': return era >= 2 && h < 0.5 ? 'mobil_siaran' : null;
    case 'pendidikan': return era >= 2 && h < 0.12 ? 'mobil_perpustakaan' : null;
    case 'pariwisata': return era >= 2 && h < 0.3 ? 'bus_wisata' : null;
    case 'pengusaha': return h < 0.3 ? (era >= 2 ? 'van' : 'pikap') : null;
    default: return null;
  }
}
