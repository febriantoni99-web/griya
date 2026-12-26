/** Waktu game, jadwal harian, dan RNG berbibit. */
import type { CharacterState, Job, SimState } from '../contracts';

/** Langkah simulasi tetap, menit game. 0,25 tepat dalam biner sehingga jam tidak bergeser. */
export const STEP = 0.25;
/** menit game per detik nyata */
export const RATE: Record<SimState['speed'], number> = { 0: 0, 1: 1, 2: 5, 3: 15 };
export const DAY = 1440;

export const dayOf = (minutes: number): number => Math.floor(minutes / DAY) + 1;
export const hourOf = (minutes: number): number => (((minutes % DAY) + DAY) % DAY) / 60;
/** 0 = Minggu .. 6 = Sabtu (seperti Date.getDay). Hari 1 = Minggu. */
export const weekday = (day: number): number => (((day - 1) % 7) + 7) % 7;
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
export const isNight = (h: number): boolean => h < 5.5 || h >= 18;
/** true bila batas kelipatan `every` terlewati antara prev dan now */
export const crossed = (prev: number, now: number, every: number): boolean => Math.floor(prev / every) !== Math.floor(now / every);

export type Activity = CharacterState['schedule'][number]['activity'];
export type Schedule = CharacterState['schedule'];

export function scheduleFor(job: Job | null | undefined): Schedule {
  const late = !!job && job.end >= 20;
  const wake = job && !late ? Math.max(4.5, Math.min(6, job.start - 2)) : 6;
  const s: Schedule = [{ hour: wake, activity: 'mandi' }, { hour: wake + 0.5, activity: 'makan' }];
  if (!job) s.push({ hour: 8, activity: 'bebas' });
  else {
    if (job.start > 9) s.push({ hour: 8, activity: 'bebas' });
    s.push({ hour: job.atHome ? job.start : job.start - 0.5, activity: 'kerja' }, { hour: job.end, activity: 'bebas' });
  }
  if (!late) s.push({ hour: 17.5, activity: 'mandi' }, { hour: 18.5, activity: 'makan' }, { hour: 19.5, activity: 'bebas' });
  s.push({ hour: late ? 23 : 21.75, activity: 'tidur' });
  return s.sort((a, b) => a.hour - b.hour);
}

export function activityAt(s: Schedule, hour: number): Activity {
  if (!s.length) return hour >= 22 || hour < 5.5 ? 'tidur' : 'bebas';
  let best = s[0], last = s[0], found = false;
  for (const e of s) {
    if (e.hour <= hour && (!found || e.hour >= best.hour)) { best = e; found = true; }
    if (e.hour >= last.hour) last = e;
  }
  return (found ? best : last).activity;
}

/** mulberry32; keadaan disimpan pemanggil agar ikut tersimpan. */
export function nextRandom(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
