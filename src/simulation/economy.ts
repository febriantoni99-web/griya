/** Pekerjaan, belanja dapur, pemakaian listrik/air, dan tagihan berkala. */
import { CAREERS, careerOf } from '../city/careers';
import type { Career, CustomCareer } from '../city/types';
import type { CharacterState, Job, SimState } from '../contracts';
import { isTv } from './actions';
import { isNight, weekday, dayOf, hourOf } from './time';
import { isGuest, residents, rtOf, rupiah, type World } from './world';

const toJob = ({ id, name, salary, start, end, days, atHome }: Pick<Career, 'id' | 'name' | 'salary' | 'start' | 'end' | 'days' | 'atHome'>): Job =>
  ({ id, name, salaryPerDay: salary, start, end, days: [...days], atHome });
/** days: 0 = Minggu .. 6 = Sabtu. Isinya CAREERS (12 pekerjaan lama lebih dulu), lalu pekerjaan buatan pemain. */
export const JOBS: Job[] = CAREERS.map(toJob);
/**
 * Menambah atau mengganti pekerjaan buatan pemain di larik JOBS yang sama. Pekerjaan bawaan tidak bisa ditimpa, dan data yang akan
 * merusak perhitungan gaji (jam terbalik, angka tidak sah) dilewati.
 */
export function registerJobs(custom: readonly CustomCareer[]): void {
  for (const c of custom) {
    if (careerOf(c.id) || !validAmount(c.salary) || !(c.start >= 0 && c.end <= 24 && c.end - c.start >= 1)) continue;
    const job = toJob({ ...c, days: [1, 2, 3, 4, 5] }), at = JOBS.findIndex((j) => j.id === c.id);
    if (at < 0) JOBS.push(job); else JOBS[at] = job;
  }
}
export const jobOf = (c: Pick<CharacterState, 'job'>): Job | null => JOBS.find((j) => j.id === c.job) ?? null;
export const worksOn = (j: Job, day: number): boolean => j.days.includes(weekday(day));

export const PORTION_COST = 14_000;
export const WARUNG_COST = 22_000;
export const BILL_PERIOD = 7;
const DUE_IN = 3, CUT_AFTER = 2, LEDGER_LIMIT = 400;

export function record(s: SimState, label: string, amount: number, category: string): void {
  s.money += amount;
  s.ledger.push({ day: dayOf(s.minutes), hour: hourOf(s.minutes), label, amount, category });
  if (s.ledger.length > LEDGER_LIMIT) s.ledger.splice(0, s.ledger.length - LEDGER_LIMIT);
}
export const validAmount = (n: number): boolean => Number.isFinite(n) && n >= 0;

/** Bayar menit kerja yang belum dihitung. Dipanggil saat selesai maupun saat dihentikan. */
export function settleWork(w: World, c: CharacterState): void {
  const rt = rtOf(w, c.id), job = jobOf(c);
  if (rt.unpaid <= 0) return;
  const minutes = rt.unpaid;
  rt.unpaid = 0;
  if (!job) return;
  const pay = Math.round((job.salaryPerDay * minutes * (1 + (c.skills.karier ?? 0) / 200)) / ((job.end - job.start) * 60) / 500) * 500;
  if (pay > 0) w.earn(pay, `Gaji ${c.name} (${job.name})`, 'gaji');
}

/** Pastikan bahan tersedia; membeli secukupnya bila kurang. Mengembalikan jumlah porsi yang bisa dimasak. */
export function takeIngredients(w: World, want: number): number {
  if (w.mem.pantry < want) {
    const buy = Math.min(want - w.mem.pantry + 4, Math.floor(Math.max(0, w.state.money) / PORTION_COST));
    if (buy > 0 && w.spend(buy * PORTION_COST, 'Belanja dapur', 'dapur')) w.mem.pantry += buy;
  }
  const got = Math.min(want, w.mem.pantry);
  w.mem.pantry -= got;
  return got;
}
export const canGetIngredients = (w: World): boolean => w.mem.pantry > 0 || w.state.money >= PORTION_COST;

/** Daya yang sedang dipakai (watt), dari benda bertenaga di rumah. */
export function currentWatts(w: World): number {
  const h = hourOf(w.state.minutes), people = Object.values(w.state.characters).filter((c) => c.mode !== 'away');
  const awake = people.some((c) => c.current?.action !== 'sleep' || c.mode !== 'use');
  const inUse = new Set(people.filter((c) => c.mode === 'use').flatMap((c) => {
    if (c.current?.action !== 'watch_tv') return c.current?.item ? [c.current.item] : [];
    const s = w.spots.find((k) => k.item.id === c.current!.item && k.point.id === c.current!.point);
    return s?.tvs.find((t) => w.util.powered.has(t)) ?? [];
  }));
  let sum = 0;
  for (const id of w.util.powered) {
    const it = w.doc.items[id], m = it && w.lib.asset(it.asset), watts = m?.utilities?.watts;
    if (!m || !watts) continue;
    if (inUse.has(id)) sum += watts;
    else if (m.light) sum += it.on !== false && isNight(h) && awake && people.length ? watts : 0;
    else if (m.utilities?.cooling) sum += it.on !== false && people.length && w.state.weather.temperature > 26.5 ? watts * 0.6 : 0;
    else if (isTv(m)) sum += watts * 0.02;
    else if (m.category.includes('kulkas') || m.category.includes('dispenser')) sum += watts * 0.4;
    else sum += watts * 0.03;
  }
  return sum;
}

type BillKind = 'listrik' | 'air' | 'internet' | 'pbb';
const kindOf = (id: string): BillKind => id.split('-')[0] as BillKind;

function issueBills(w: World, day: number): void {
  const s = w.state, m = w.mem, dueDay = day + DUE_IN, round = (n: number) => Math.ceil(n / 500) * 500;
  const add = (kind: BillKind, label: string, amount: number) => s.bills.push({ id: `${kind}-${day}`, label, amount: round(amount), dueDay });
  if (s.utilities.wattsMax > 0 && !m.cut.listrik) add('listrik', `Listrik ${m.kwh.toFixed(1)} kWh`, 12_000 + m.kwh * 1_445);
  if (m.litres > 0) add('air', `Air ${(m.litres / 1000).toFixed(1)} m³`, 10_000 + (m.litres / 1000) * 7_500);
  if (s.utilities.wattsMax > 0 && !m.cut.internet) add('internet', 'Internet rumah', 75_000);
  if ((day - 1) % (BILL_PERIOD * 4) === 0) add('pbb', 'Pajak Bumi dan Bangunan', Math.max(50_000, s.house.value * 0.0003));
  m.kwh = 0; m.litres = 0; s.utilities.waterLitres = 0;
  if (s.bills.some((b) => b.dueDay === dueDay)) w.notify('Tagihan rumah tangga sudah terbit.', 'info');
}

const CUT_TEXT = { listrik: 'Listrik diputus karena tagihan menunggak.', air: 'Aliran air diputus karena tagihan menunggak.', internet: 'Internet diputus karena tagihan menunggak.' };

/** Dipanggil sekali tiap pergantian hari. */
export function newDay(w: World): void {
  const s = w.state, day = dayOf(s.minutes);
  if (day > 1 && (day - 1) % BILL_PERIOD === 0) issueBills(w, day);
  for (const b of s.bills) {
    if (day <= b.dueDay) continue;
    if (day - b.dueDay <= 25) b.amount = Math.ceil((b.amount * 1.02) / 500) * 500;       // denda harian, berhenti setelah 25 hari
    const k = kindOf(b.id);
    if (day > b.dueDay + CUT_AFTER && k !== 'pbb') {
      if (!w.mem.cut[k]) { w.mem.cut[k] = true; w.notify(CUT_TEXT[k], 'bad'); w.emit('change', 'utilities'); }
    } else w.notify(`Tagihan ${b.label} lewat jatuh tempo.`, 'bad', `telat:${b.id}`, 1440);
  }
}

export function payBill(w: World, id: string): boolean {
  const s = w.state, b = s.bills.find((x) => x.id === id);
  if (!b || !w.spend(b.amount, b.label, 'tagihan')) return false;
  s.bills = s.bills.filter((x) => x !== b);
  const k = kindOf(id), day = dayOf(s.minutes);
  if (k !== 'pbb' && w.mem.cut[k] && !s.bills.some((x) => kindOf(x.id) === k && day > x.dueDay + CUT_AFTER)) {
    w.mem.cut[k] = false;
    w.notify(k === 'listrik' ? 'Listrik menyala kembali.' : k === 'air' ? 'Air mengalir kembali.' : 'Internet tersambung kembali.', 'good');
  }
  w.emit('change', 'utilities');
  return true;
}

/** Rutinitas rumah tangga per jam: belanja pagi, bayar tagihan jatuh tempo, bantuan tetangga. */
export function householdHour(w: World, hour: number): void {
  const s = w.state, people = residents(w), home = people.filter((c) => c.mode !== 'away' && c.autonomy);
  if (hour === 7 && home.length && w.mem.pantry < people.length * 2) {
    const n = people.length * 4;
    if (s.money > n * PORTION_COST * 3 && w.spend(n * PORTION_COST, 'Belanja di tukang sayur', 'dapur')) w.mem.pantry += n;
  }
  if (hour === 18 && home.length) {
    const day = dayOf(s.minutes);
    for (const b of [...s.bills]) {
      if (b.dueDay <= day && s.money - b.amount >= 100_000 && payBill(w, b.id)) w.notify(`${home[0].name} membayar ${b.label} (${rupiah(b.amount)}).`, 'info');
    }
  }
  if (hour === 17 && people.length && !canGetIngredients(w) && w.mem.meals.n === 0) {
    w.mem.meals = { n: people.length, quality: 45, until: s.minutes + 900 };
    w.notify('Tetangga mengantar rantang makanan karena dapur kosong.', 'good', 'rantang', 1200);
  }
}

export const canCommute = (w: World, c: CharacterState): boolean => {
  const job = jobOf(c);
  if (!job || job.atHome || isGuest(w, c.id)) return false;
  const day = dayOf(w.state.minutes), h = hourOf(w.state.minutes);
  return worksOn(job, day) && rtOf(w, c.id).workDay !== day && h >= job.start - 0.5 && h < job.end - 1;
};
