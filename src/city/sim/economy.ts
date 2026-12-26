/** Neraca kota: dampak, listrik dan air, ringkasan, permintaan zona, dan kas. */
import { JT, modelOf } from '../catalog';
import { policyOf } from '../data/policies';
import { projectOf } from '../data/projects';
import { railLines, ridership } from '../rel';
import { EFFECTS, RAIL, TERRAIN, ZONES, type Building, type BudgetLine, type Model, type ZoneId } from '../types';
import { isAdult, isFreelance, isStudent, MAX_CITIZENS } from './people';
import { active, CELLS, center, clamp, connected, zeroEffects, type Effects, type World } from './world';

/* ------------------------------------------------------------------ dampak */
export function refreshEffects(w: World): void {
  const { s, m } = w, sum = zeroEffects(), add = (e: Effects | undefined, k = 1) => { if (e) for (const id of EFFECTS) sum[id] += (e[id] ?? 0) * k; };
  m.timed = m.timed.filter((t) => t.until > s.minutes);
  for (const t of m.timed) add(t.effect);
  for (const id of s.policies) add(policyOf(id)?.effect);
  for (const id of s.finished) add(projectOf(id)?.effect);
  const seen = new Map<string, number>();
  for (const b of s.buildings.values()) {
    const x = b.abandoned || b.fire ? undefined : active(b);
    if (!x?.effect) continue;
    const n = (seen.get(x.id) ?? 0) + 1;
    seen.set(x.id, n);
    if (n <= 4) add(x.effect, n === 1 ? 1 : 0.6);     // bangunan kembar makin kecil dampaknya
  }
  add({ lancar: 2, ekonomi: 1 }, Math.min(3, railLines(s.grid, s.buildings.values()).filter((l) => l.stops.length > 1).length));
  for (const id of EFFECTS) sum[id] = Math.round(sum[id] * 100) / 100;
  m.eff = sum;
}

/* ------------------------------------------------------------------ listrik, air, sampah */
export function utilities(w: World): void {
  const power = { made: 0, used: 0 }, water = { made: 0, used: 0 }, waste = { made: 0, capacity: 60 };
  for (const b of w.s.buildings.values()) {
    const m = b.abandoned ? undefined : active(b);
    if (!m || m.category === 'asal') continue;
    const link = connected(w, b);
    if (!link) continue;
    if (m.power < 0) power.made -= m.power; else power.used += m.power;
    if (m.water < 0) water.made -= m.water; else water.used += m.water;
    if (m.waste < 0) waste.capacity -= m.waste; else waste.made += m.waste;
  }
  Object.assign(w.s.stats, { power, water, waste });
}

/* ------------------------------------------------------------------ ringkasan dan permintaan */
/** 0..1: seberapa dekat penduduk dengan batas simulasi */
export const nearCap = (pop: number): number => clamp((pop - MAX_CITIZENS + 700) / 550, 0, 1);
const NEED: Record<'niaga' | 'kantor' | 'industri' | 'tani', number[]> = {
  niaga: [0.2, 0.22, 0.22, 0.22, 0.22], kantor: [0, 0.07, 0.12, 0.17, 0.21], industri: [0.12, 0.16, 0.15, 0.12, 0.09], tani: [0.2, 0.11, 0.06, 0.03, 0.02],
};
export function refreshStats(w: World): void {
  const { s, f, m: mem } = w, st = s.stats, e = mem.eff;
  let adults = 0, workers = 0, students = 0, happy = 0;
  for (const c of s.citizens.values()) {
    if (isAdult(c)) adults++;
    if (c.work || isFreelance(c)) workers++;
    if (isStudent(c)) students++;
    happy += c.happy;
  }
  const pop = s.citizens.size, zoneJobs = Object.fromEntries(ZONES.map((z) => [z, 0])) as Record<ZoneId, number>;
  let civic = 0, families = 0, jobs = 0, homes = 0, pending = 0, filled = 0, weight = 0, polisi = 0, sehat = 0, didik = 0, kotor = 0;
  for (const b of s.buildings.values()) {
    if (b.abandoned) continue;
    const plan = modelOf(b.model)!, m = active(b);
    if (b.zone) zoneJobs[b.zone] += plan.jobs; else civic += plan.jobs;
    pending += plan.homes - (m?.homes ?? 0);
    if (!m) continue;
    jobs += m.jobs; homes += m.homes; families += b.families; filled += b.workers;
    const n = w.residents.get(b.id)?.length ?? 0;
    if (!n) continue;
    const i = center(b);
    weight += n; polisi += f.polisi[i] * n; sehat += f.kesehatan[i] * n; didik += f.pendidikan[i] * n; kotor += f.polusi[i] * n;
  }
  const avg = (v: number) => (weight ? v / weight : 0), unemployed = Math.max(0, adults - workers), lost = adults ? (unemployed / adults) * 100 : 0;
  st.population = pop; st.families = families; st.workers = workers; st.jobs = jobs; st.unemployed = unemployed; st.students = students;
  st.happiness = pop ? Math.round((happy / pop) * 10) / 10 : 50;
  st.aman = Math.round(clamp(44 + avg(polisi) * 0.5 - Math.min(20, pop / 260) - lost * 0.35 + e.aman));
  st.sehat = Math.round(clamp(42 + avg(sehat) * 0.55 - avg(kotor) * 0.35 - s.era * 3.5 + e.sehat));
  st.didik = Math.round(clamp(28 + avg(didik) * 0.62 - s.era * 3 + e.didik));
  st.bersih = Math.round(clamp(82 - Math.max(0, st.waste.made / Math.max(1, st.waste.capacity) - 1) * 55 - avg(kotor) * 0.6 + e.bersih));
  st.wisata = Math.round(clamp(4 + e.wisata * 0.85 + (st.bersih - 60) * 0.08));

  /* permintaan */
  const open = Math.max(0, jobs - filled), spare = homes + pending - families, k = Math.max(6, pop * 0.03), taxed = (z: ZoneId) => (s.taxes[z] - 9) * 3.2;
  const policy = (z: ZoneId) => s.policies.reduce((a, id) => a + (policyOf(id)?.demand?.[z] ?? 0), 0);
  const settleIn = 24 + (st.happiness - 50) * 1.4 + clamp(((open - unemployed) / k) * 16, -34, 45) - (Math.max(0, spare - families * 0.06) / Math.max(3, families * 0.07)) * 30;
  // menjelang batas penduduk kota berhenti melebar: rumah baru tidak dibutuhkan, yang ada tinggal diperbarui
  const near = nearCap(pop), calm = (v: number) => (v > 0 ? v * (1 - near) : v);
  mem.gap.rumah = mem.gap.apartemen = near >= 1 ? (spare < families * 0.22 ? 1 : 0) : Math.max(3, Math.round(families * 0.13 - spare * 0.5));
  const want = {} as Record<ZoneId, number>;
  want.rumah = near >= 1 ? 0 : calm(settleIn);
  want.apartemen = s.era < 2 ? -100 : near >= 1 ? 0 : calm(settleIn + 6 + s.era * 4);
  // lapangan kerja mengikuti pekerja yang ada, setelah layanan kota terisi
  const JOBS = ['niaga', 'kantor', 'industri', 'tani'] as const, raw = JOBS.map((z) => Math.max(z === 'tani' ? 12 : 0, NEED[z][s.era] * pop + (z === 'niaga' ? st.wisata * 0.4 * (s.era + 1) : 0)));
  const labour = Math.min(1, Math.max(0.3, (adults * 1.02 - civic) / Math.max(1, raw.reduce((a, v) => a + v, 0))));
  for (const [k_, z] of JOBS.entries()) {
    const need = raw[k_] * (pop > 300 ? labour : 1), gap = need - zoneJobs[z];
    mem.gap[z] = Math.round(gap);
    want[z] = need < 1 ? -100 : (clamp((gap / Math.max(6, need * 0.12)) * 42, -100, 100) + clamp(((unemployed - open) / k) * 10, -85, 24)) * (1 - near * 0.95);
  }
  for (const z of ZONES) st.demand[z] = Math.round(clamp(st.demand[z] + (want[z] + (policy(z) - taxed(z)) * (1 - near * 0.9) - st.demand[z]) * 0.4, -100, 100));
}

/* ------------------------------------------------------------------ kas */
/** dasar pajak per keluarga (hunian) atau per pekerja terisi (lapangan kerja), juta per hari, menurut tingkat */
const HOME_BASE = [0, 4.6, 5.8, 7.2, 8.8, 10.6];
const JOB_BASE: Partial<Record<ZoneId, number[]>> = {
  niaga: [0, 3.8, 4.6, 5.6, 6.8, 8], kantor: [0, 4.4, 5.2, 6.4, 7.6, 9], industri: [0, 4, 4.8, 5.8, 7, 8.6], tani: [0, 2.6, 3, 3.6, 4.2, 5],
};
export const CENTRAL_FUND = [9, 16, 40, 90, 160];
const ROAD_COST = [0, 0.012, 0.045, 0.13];
/** kota besar menuntut lebih: gaji, suku cadang, dan jam layanan lebih panjang */
export const UPKEEP_ERA = [1, 1, 1.15, 1.6, 2.1];
/** administrasi dan subsidi per penduduk, juta per hari */
const PER_HEAD = [0, 0.004, 0.035, 0.14, 0.32];
/** kas di atas batas ini dianggap menganggur; sebagian ditarik untuk dana daerah lain (juta) */
export const IDLE_CASH = [2500, 4000, 6000, 9000, 12000];
const IDLE_RATE = 0.1;
export const BUSINESS_SHARE = 0.03;

/** Harga usaha menurut lapangan kerja, tingkat, dan nilai lahan. */
export function priceOf(w: World, b: Building, m: Model): number {
  return Math.round(m.jobs * (3 + m.level * 2) * (0.7 + w.f.nilai[center(b)] / 100)) * JT;
}
export const businessDaily = (w: World, b: Building, m: Model): number =>
  Math.round((priceOf(w, b, m) * BUSINESS_SHARE * (b.workers / Math.max(1, m.jobs)) * (0.6 + b.happy / 125) * (1 + w.m.eff.ekonomi / 100)) / 1000) * 1000;

export function refreshBudget(w: World): void {
  const { s } = w, in_ = {} as Record<ZoneId, number>, care = new Map<string, number>(), boost = 1 + clamp(w.m.eff.ekonomi, -40, 60) / 100;
  for (const z of ZONES) in_[z] = 0;
  let origin = 0, exports = 0, licence = 0, port = false, plane = false, rail = false;
  for (const b of s.buildings.values()) {
    const m = b.abandoned || b.fire ? undefined : active(b);
    if (!m) continue;
    if (m.id === 'pelabuhan') port = true; else if (m.id === 'bandara') plane = true; else if (m.id === 'stasiun_kereta') rail = true;
    if (m.category === 'asal') { origin = b.families * 3.2; continue; }
    if (b.zone) {
      const q = (0.55 + b.happy / 130) * (b.powered ? 1 : 0.6);
      in_[b.zone] += b.families * HOME_BASE[m.level] * (b.zone === 'apartemen' ? 0.85 : 1) * q;
      if (m.zone !== 'rumah' && m.zone !== 'apartemen') in_[b.zone] += b.workers * JOB_BASE[b.zone]![m.level] * q;
      if (b.zone === 'industri') exports += b.workers * 0.11; else if (b.zone === 'tani') exports += b.workers * 0.08;
      if (b.owner) licence += (priceOf(w, b, m) / JT) * 0.004;
      continue;
    }
    if (!m.upkeep) continue;
    let fund = 100;
    if (m.service?.length && m.category !== 'landmark') { fund = 0; for (const v of m.service) fund += s.funding[v.id]; fund /= m.service.length; }
    care.set(m.category, (care.get(m.category) ?? 0) + (m.upkeep / JT) * fund / 100);
  }
  let roads = 0, rails = 0, stops = 0;
  for (let i = 0; i < CELLS; i++) if (s.grid.road[i] && s.grid.terrain[i] !== TERRAIN.asal) roads += ROAD_COST[s.grid.road[i]] * (s.grid.terrain[i] === TERRAIN.air ? 3 : 1);
  for (const v of s.grid.rail) if (v) { if (v & RAIL.krl) rails += 0.06; if (v & RAIL.mrt) rails += 0.16; if (v & RAIL.halte) stops++; }
  let riders = 0;
  if (rails) for (const n of ridership(s.buildings.values(), railLines(s.grid, s.buildings.values())).values()) riders += n;
  const lines: BudgetLine[] = [], add = (id: string, label: string, v: number) => { const amount = Math.round(v * JT); if (amount) lines.push({ id, label, amount }); };
  const NAMES: Record<ZoneId, string> = { rumah: 'Pajak rumah', apartemen: 'Pajak apartemen', niaga: 'Pajak niaga', kantor: 'Pajak perkantoran', industri: 'Pajak industri', tani: 'Pajak tani' };
  for (const z of ZONES) add(`pajak_${z}`, NAMES[z], ((in_[z] + (z === 'rumah' ? origin : 0)) * s.taxes[z] * boost) / 100);
  add('pusat', 'Dana transfer pusat', CENTRAL_FUND[s.era]);
  add('wisata', 'Pendapatan pariwisata', s.stats.wisata * [0.12, 0.35, 0.9, 2, 3.4][s.era] * (plane ? 1.5 : 1) * boost);
  add('ekspor', 'Ekspor hasil industri dan tani', exports * (1 + (port ? 0.6 : 0) + (rail ? 0.2 : 0) + (plane ? 0.2 : 0)) * boost);
  add('izin', 'Izin usaha milik pemain', licence);
  add('karcis', 'Karcis kereta dan MRT', riders * 0.007);
  let project = 0, policy = 0, loan = 0;
  for (const id of s.finished) project += projectOf(id)?.income ?? 0;
  for (const id of s.policies) policy -= policyOf(id)?.daily ?? 0;
  for (const l of s.loans) loan -= Math.min(l.daily, l.left);
  add('proyek', 'Hasil proyek kota', project / JT);
  const CARE: [string, string][] = [['pemerintahan', 'Pemerintahan'], ['layanan', 'Layanan warga'], ['ibadah', 'Tempat ibadah'], ['transportasi', 'Transportasi'], ['utilitas', 'Listrik, air, dan sampah'], ['taman', 'Taman dan olahraga'], ['landmark', 'Landmark']];
  for (const [id, label] of CARE) add(`rawat_${id}`, label, -(care.get(id) ?? 0) * UPKEEP_ERA[s.era]);
  add('administrasi', 'Gaji pegawai dan subsidi warga', -s.stats.population * PER_HEAD[s.era]);
  add('setoran', 'Setoran dana daerah dari kas menganggur', -Math.max(0, s.treasury / JT - IDLE_CASH[s.era]) * IDLE_RATE);
  add('jalan', 'Perawatan jalan dan jembatan', -roads * UPKEEP_ERA[s.era]);
  add('rel', 'Perawatan rel dan halte', -(rails + stops * 0.05) * UPKEEP_ERA[s.era]);
  add('kebijakan', 'Kebijakan', policy / JT);
  add('pinjaman', 'Cicilan pinjaman', loan / JT);
  s.budget = lines;
}
/** bukukan satu jam dari anggaran harian */
export function bookHour(w: World): void {
  const { s } = w;
  let sum = 0;
  for (const l of s.budget) if (l.id !== 'pinjaman') sum += l.amount;
  s.treasury += Math.round(sum / 24);
  for (const l of s.loans) { const pay = Math.min(l.left, Math.ceil(l.daily / 24)); l.left -= pay; s.treasury -= pay; }
  if (s.loans.some((l) => l.left <= 0)) s.loans = s.loans.filter((l) => l.left > 0);
}
