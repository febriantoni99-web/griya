import { afterEach, describe, expect, test } from 'vitest';
import { WEARABLE_SLOTS } from '../src/characters/wearables';
import { ACTIONS, CAREERS, careerOf, FIELD_LIST } from '../src/city/careers';
import { EFFECTS, FIELDS, type CustomCareer, type ModelCategory } from '../src/city/types';
import { JOBS, registerJobs } from '../src/simulation/economy';

const CATEGORIES: ModelCategory[] = ['hunian', 'niaga', 'kantor', 'industri', 'tani', 'pemerintahan', 'layanan', 'ibadah', 'transportasi', 'utilitas', 'taman', 'landmark', 'asal'];
const HEX = /^#[0-9a-f]{6}$/;
const KERJA = [1, 2, 3, 4, 5], ENAM = [1, 2, 3, 4, 5, 6];
/** Salinan beku dari pekerjaan sebelum Mode Kota. */
const LAMA = [
  { id: 'guru', name: 'Guru SD', salaryPerDay: 185_000, start: 7, end: 14, days: ENAM, atHome: false },
  { id: 'perawat', name: 'Perawat puskesmas', salaryPerDay: 215_000, start: 7.5, end: 15.5, days: ENAM, atHome: false },
  { id: 'barista', name: 'Barista kedai kopi', salaryPerDay: 145_000, start: 13, end: 21, days: [0, 2, 3, 4, 5, 6], atHome: false },
  { id: 'pegawai_kelurahan', name: 'Pegawai kelurahan', salaryPerDay: 210_000, start: 8, end: 16, days: KERJA, atHome: false },
  { id: 'montir', name: 'Montir bengkel', salaryPerDay: 165_000, start: 8, end: 17, days: ENAM, atHome: false },
  { id: 'penulis_lepas', name: 'Penulis lepas', salaryPerDay: 190_000, start: 9, end: 15, days: KERJA, atHome: true },
  { id: 'pedagang', name: 'Pedagang pasar', salaryPerDay: 180_000, start: 6.5, end: 13, days: [0, 1, 2, 3, 4, 6], atHome: false },
  { id: 'programmer', name: 'Programmer', salaryPerDay: 480_000, start: 9, end: 17, days: KERJA, atHome: true },
  { id: 'penjahit', name: 'Penjahit rumahan', salaryPerDay: 150_000, start: 8.5, end: 15.5, days: ENAM, atHome: true },
  { id: 'pengemudi_ojek', name: 'Pengemudi ojek', salaryPerDay: 155_000, start: 9, end: 18, days: ENAM, atHome: false },
  { id: 'teller_bank', name: 'Teller bank', salaryPerDay: 270_000, start: 8, end: 16, days: KERJA, atHome: false },
  { id: 'arsitek', name: 'Arsitek', salaryPerDay: 420_000, start: 9, end: 17, days: KERJA, atHome: false },
];
const unique = (xs: string[]) => expect(xs.filter((x, i) => xs.indexOf(x) !== i)).toEqual([]);

describe('karier', () => {
  test('12 pekerjaan lama identik dan tetap di urutan awal', () => { expect(JOBS.slice(0, 12)).toEqual(LAMA); });

  test('id dan nama unik, jumlah cukup, setiap bidang terisi', () => {
    unique(CAREERS.map((c) => c.id)); unique(CAREERS.map((c) => c.name)); unique(ACTIONS.map((a) => a.id)); unique(ACTIONS.map((a) => a.label));
    expect(CAREERS.length).toBeGreaterThanOrEqual(90);
    expect(FIELD_LIST.map((f) => f.id)).toEqual([...FIELDS]);
    for (const f of FIELD_LIST) {
      expect(f.color).toMatch(HEX);
      expect(CAREERS.filter((c) => c.field === f.id).length, f.id).toBeGreaterThanOrEqual(3);
      expect(ACTIONS.filter((a) => a.field === f.id).length, f.id).toBeGreaterThanOrEqual(2);
      expect(ACTIONS.some((a) => a.field === f.id && a.rank === 0), f.id).toBe(true);
    }
  });

  test('bidang utama kaya tindakan dan bisa dipilih sejak kampung', () => {
    for (const id of ['pemerintahan', 'karyawan', 'pengusaha', 'kepolisian', 'militer', 'freelance', 'influencer']) {
      expect(ACTIONS.filter((a) => a.field === id).length, id).toBeGreaterThanOrEqual(4);
      expect(CAREERS.filter((c) => c.field === id).length, id).toBeGreaterThanOrEqual(6);
      expect(CAREERS.some((c) => c.field === id && c.era === 0), id).toBe(true);
    }
  });

  test('jam, gaji, jenjang, tempat kerja, seragam, dan aksesori sah', () => {
    for (const c of CAREERS) {
      expect(careerOf(c.id)).toBe(c);
      expect(c.start >= 0 && c.end <= 24 && c.end - c.start >= 4, c.id).toBe(true);
      expect(c.salary >= 100_000 && c.salary <= 1_000_000, c.id).toBe(true);
      expect(c.days.length >= 4 && c.days.every((d) => d >= 0 && d <= 6) && new Set(c.days).size === c.days.length, c.id).toBe(true);
      expect(c.ranks.length, c.id).toBeGreaterThanOrEqual(4);
      expect(c.works.length > 0 && c.works.every((w) => CATEGORIES.includes(w)), c.id).toBe(true);
      expect(c.outfit.topColor, c.id).toMatch(HEX); expect(c.outfit.bottomColor, c.id).toMatch(HEX);
      const slots = c.wearables.map((w) => WEARABLE_SLOTS[w]);
      expect(slots, c.id).not.toContain(undefined);
      expect(new Set(slots).size, `${c.id}: dua aksesori di titik yang sama`).toBe(slots.length);
    }
  });

  test('tindakan dapat dicapai dan nilainya wajar', () => {
    for (const a of ACTIONS) {
      for (const c of CAREERS.filter((x) => x.field === a.field)) expect(a.rank, a.id).toBeLessThan(c.ranks.length);
      expect(a.hours > 0 && a.pay >= 0 && a.xp > 0, a.id).toBe(true);
      expect(a.target === undefined || (a.target.length > 0 && a.target.every((t) => CATEGORIES.includes(t))), a.id).toBe(true);
      for (const [k, v] of Object.entries(a.effect ?? {})) { expect(EFFECTS, a.id).toContain(k); expect(Math.abs(v), a.id).toBeLessThanOrEqual(10); }
    }
  });
});

describe('pekerjaan buatan pemain', () => {
  const own: CustomCareer = { id: 'buatan_1', name: 'Peracik jamu', field: 'kuliner', salary: 200_000, start: 8, end: 14, atHome: true, by: 'p1' };
  afterEach(() => { JOBS.length = CAREERS.length; });

  test('ditambah sekali, lalu diganti di larik yang sama', () => {
    const list = JOBS, n = JOBS.length;
    registerJobs([own]); registerJobs([own]);
    expect(JOBS.length).toBe(n + 1);
    registerJobs([{ ...own, salary: 250_000 }]);
    expect(JOBS).toBe(list);
    expect(JOBS.filter((j) => j.id === own.id)).toEqual([{ id: 'buatan_1', name: 'Peracik jamu', salaryPerDay: 250_000, start: 8, end: 14, days: KERJA, atHome: true }]);
  });
  test('tidak menimpa pekerjaan bawaan dan menolak data rusak', () => {
    registerJobs([{ ...own, id: 'guru' }, { ...own, id: 'x', start: 15 }, { ...own, id: 'y', salary: NaN }, { ...own, id: 'z', end: 30 }]);
    expect(JOBS.length).toBe(CAREERS.length);
    expect(JOBS[0]).toEqual(LAMA[0]);
  });
});
