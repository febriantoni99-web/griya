/** Warga satu per satu: datang, menetap, bekerja, sekolah, pindah, menua, dan pergi. */
import { dayOf, hourOf, weekday } from '../../simulation/time';
import { careerOf, CAREERS } from '../careers';
import { ROSTER } from '../roster';
import type { Activity, Building, Career, Citizen, Figure, ModelCategory } from '../types';
import { active, addCitizen, center, clamp, countFamilies, dropBuilding, dropCitizen, familyOf, pick, rnd, setHome, setWork, type World } from './world';

export const MAX_CITIZENS = 6000;
const PRIA = 'Adi Agus Bagas Bayu Budi Candra Damar Dedi Dimas Eko Fajar Galih Hadi Hendra Imam Indra Joko Krisna Lukman Made Nanda Putu Raka Reza Rian Rudi Satria Slamet Surya Teguh Tono Umar Wahyu Wawan Yoga Yusuf Zaki Aris Rangga Ketut'.split(' ');
const WANITA = 'Ayu Anisa Citra Dewi Diah Dina Eka Endang Fitri Gita Hana Indah Intan Kartika Kirana Laras Lestari Lina Maya Mega Nia Nur Putri Rani Ratna Rina Sari Sekar Sinta Siti Sri Tari Tika Tuti Utami Wati Wulan Yanti Yuni Zahra'.split(' ');
const MARGA = 'Santoso Wijaya Saputra Hidayat Nugroho Pratama Setiawan Kusuma Lestari Siregar Nasution Simanjuntak Lubis Sinaga Tanjung Pohan Wibowo Suryadi Hartono Gunawan Permana Maulana Ramadhan Firmansyah Suharto Purnomo Halim Tan Wenas Pattimura Latuconsina Rumbewas Kambu Daeng Mappasanda Sasmita Suryana Kurniawan Prasetyo Wardana'.split(' ');

/** pekerjaan di luar rumah per kategori bangunan */
const WORKS = new Map<ModelCategory, Career[]>();
for (const c of CAREERS) if (!c.atHome) for (const k of c.works) { const l = WORKS.get(k); if (l) l.push(c); else WORKS.set(k, [c]); }
const FREE = CAREERS.filter((c) => c.atHome);
export const isAdult = (c: Citizen): boolean => c.age >= 18 && c.age <= 62;
export const isStudent = (c: Citizen): boolean => c.age >= 6 && c.age < 18;
/** bekerja lepas dari rumah: punya karier tanpa gedung */
export const isFreelance = (c: Citizen): boolean => c.work === 0 && isAdult(c) && !!careerOf(c.career)?.atHome;

/* ------------------------------------------------------------------ jam harian */
export function activityAt(minutes: number, c: Citizen): Activity {
  const day = weekday(dayOf(minutes)), h = hourOf(minutes), late = ((c.seed >>> 3) % 7) * 0.08 + (c.seed & 7) * 0.05;   // tidak semua berangkat serentak
  const shift = (start: number, end: number): Activity | null => {
    const e = end > start ? end : end + 24, t = h < start - 1 && h + 24 < e + 1 ? h + 24 : h, go = start - 0.85 + late * 0.8;
    if (t >= go && t < start) return 'berangkat';
    if (t >= start && t < e) return 'kerja';
    return t >= e && t < e + 0.5 + late ? 'pulang' : null;
  };
  if (isStudent(c) && day >= 1) { const a = shift(7, c.age < 13 ? 12.5 : 14.5); if (a) return a === 'kerja' ? 'sekolah' : a; }
  const job = c.work ? careerOf(c.career) : undefined;
  if (c.work && (job?.days ?? [1, 2, 3, 4, 5, 6]).includes(day)) { const a = shift(job?.start ?? 8, job?.end ?? 16); if (a) return a; }
  // waktu luang: sebagian keluar pada sore hari, lebih ramai pada akhir pekan
  const mood = (Math.imul(c.seed ^ dayOf(minutes), 2654435761) >>> 0) % 100;
  if (h >= 16 + late && h < 20.5 + late && mood < (day === 0 || day === 6 ? 60 : 32)) return 'santai';
  if (h >= 8.5 && h < 11 + late && !c.work && c.age >= 18 && mood >= 55) return 'santai';
  return 'rumah';
}

/* ------------------------------------------------------------------ keluarga baru */
const ageClass = (age: number): number => (age < 13 ? 0 : age < 18 ? 1 : age < 60 ? 2 : 3);
function figureFor(w: World, female: boolean, age: number): Figure | undefined {
  if (w.figures.size >= ROSTER.length || rnd(w) > (w.s.citizens.size < 120 ? 0.3 : 0.1)) return undefined;
  const k = ageClass(age);
  return ROSTER.find((f) => f.female === female && ageClass(f.age) === k && !w.figures.has(f.id));
}
function born(w: World, home: Building, family: number, index: number, female: boolean, age: number, note: string): Citizen {
  const f = age > 0 ? figureFor(w, female, age) : undefined;
  if (f) w.figures.add(f.id);
  const r = rnd(w), edu = age < 7 ? 0 : age < 13 ? 1 : age < 18 ? 2 : r < 0.12 ? 0 : r < 0.45 ? 1 : r < 0.84 - w.s.era * 0.03 ? 2 : 3;
  const career = careerOf(f?.career);
  const c: Citizen = {
    id: w.s.nextId++, seed: ((family << 3) | (index & 7)) >>> 0, name: f?.name ?? `${pick(w, female ? WANITA : PRIA)} ${MARGA[family % MARGA.length]}`, female, age: f?.age ?? age,
    home: 0, work: 0, career: career?.id ?? null, edu: Math.max(edu, career?.edu ?? 0) as Citizen['edu'], happy: 55 + Math.floor(rnd(w) * 15),
    money: age < 18 ? 0 : 500_000 + Math.floor(rnd(w) * 30) * 100_000, ...(f ? { figure: f.id } : {}), note,
  };
  addCitizen(w, c);
  setHome(w, c, home.id);
  return c;
}
/** Satu keluarga pendatang menempati rumah ini. */
export function settle(w: World, home: Building, note = 'Baru pindah ke kota ini.'): Citizen[] {
  const family = Math.floor(rnd(w) * 0x1fffffff), a = 21 + Math.floor(rnd(w) * 24), list: Citizen[] = [];
  const add = (female: boolean, age: number) => { if (w.s.citizens.size < MAX_CITIZENS) list.push(born(w, home, family, list.length, female, age, note)); };
  const single = rnd(w) < 0.12, first = rnd(w) < 0.5;
  add(first, a);
  if (!single) {
    add(!first, a + Math.floor(rnd(w) * 5));
    const kids = Math.floor(rnd(w) * 2.9);
    for (let k = 0; k < kids; k++) add(rnd(w) < 0.5, Math.max(1, Math.floor(rnd(w) * Math.min(17, a - 19))));
    if (rnd(w) < 0.13) add(rnd(w) < 0.5, 60 + Math.floor(rnd(w) * 18));
  }
  countFamilies(w, home.id);
  for (const c of list) if (isAdult(c)) findJob(w, c);
  return list;
}

/* ------------------------------------------------------------------ pekerjaan */
function jobList(w: World): Building[] {
  if (w.jobs) return w.jobs;
  const out: Building[] = [];
  for (const b of w.s.buildings.values()) { const m = b.abandoned || b.fire ? undefined : active(b); if (m && b.workers < m.jobs) out.push(b); }
  return (w.jobs = out);
}
function careerFor(w: World, c: Citizen, at: ModelCategory): Career | undefined {
  const mine = careerOf(c.career);
  if (mine && !mine.atHome && mine.works.includes(at)) return mine;
  const all = WORKS.get(at) ?? [], fit = all.filter((x) => x.edu <= c.edu && x.era <= w.s.era);
  return fit.length ? pick(w, fit) : all.length ? all.reduce((a, b) => (b.edu < a.edu ? b : a)) : undefined;
}
export function findJob(w: World, c: Citizen): boolean {
  const list = jobList(w);
  if (!list.length) return false;
  const h = w.s.buildings.get(c.home), mine = careerOf(c.career);
  let best: Building | undefined, top = -1e9;
  for (let k = 0; k < 8; k++) {
    const b = pick(w, list), m = active(b);
    if (!m || b.workers >= m.jobs) continue;
    const need = m.zone === 'kantor' ? (m.level >= 4 ? 3 : 2) : m.category === 'layanan' || m.level >= 4 ? 2 : 0;
    const far = h ? Math.abs(h.x - b.x) + Math.abs(h.z - b.z) : 0;
    const v = -far / 5 - Math.max(0, need - c.edu) * 5 + (mine?.works.includes(m.category) ? 9 : 0) + (m.zone ? 0 : 7) + (1 - b.workers / m.jobs) * 8;   // layanan warga diisi lebih dulu
    if (v > top) { top = v; best = b; }
  }
  if (!best) return false;
  const m = active(best)!, career = careerFor(w, c, m.category);
  setWork(w, c, best.id);
  c.career = career?.id ?? c.career;
  c.note = `Mulai bekerja di ${m.name}${career ? ` sebagai ${career.name.toLowerCase()}` : ''}.`;
  if (best.workers >= m.jobs) w.jobs = null;
  return true;
}

/** Pekerja usaha yang penuh sesekali pindah ke tempat yang kekurangan orang, sehingga tidak ada gedung yang kosong sendiri. */
function changeJob(w: World, c: Citizen): void {
  const from = w.s.buildings.get(c.work), a = from && active(from), list = jobList(w);
  if (!from || !a || !a.zone || !list.length) return;
  const to = pick(w, list), b = active(to);
  if (!b || to === from || to.workers / b.jobs + 0.25 > from.workers / a.jobs) return;
  const career = careerFor(w, c, b.category);
  setWork(w, c, to.id);
  c.career = career?.id ?? c.career;
  c.note = `Pindah kerja ke ${b.name}.`;
  w.jobs = null;
}

/** Layanan baru langsung punya setengah pegawainya: penganggur dulu, lalu pekerja usaha yang bersedia pindah. */
export function recruit(w: World, b: Building): void {
  const m = active(b)!, goal = Math.ceil(m.jobs / 2);
  for (const idle of [true, false]) for (const c of w.s.citizens.values()) {
    if (b.workers >= goal) return;
    if (!isAdult(c) || (idle ? c.work > 0 : !c.work)) continue;
    const from = idle ? undefined : w.s.buildings.get(c.work);
    if (!idle && (!from?.zone || from.workers < 2)) continue;
    const career = careerFor(w, c, m.category);
    setWork(w, c, b.id);
    c.career = career?.id ?? c.career;
    c.note = `Diterima bekerja di ${m.name}.`;
    w.jobs = null;
  }
}

/* ------------------------------------------------------------------ pindah dan pergi */
export function vacancies(w: World): Building[] {
  if (w.vacant) return w.vacant;
  const out: Building[] = [];
  for (const b of w.s.buildings.values()) { const m = b.abandoned || b.fire ? undefined : active(b); if (m && b.families < m.homes) out.push(b); }
  return (w.vacant = out);
}
const kin = (w: World, c: Citizen): Citizen[] => (w.residents.get(c.home) ?? []).map((id) => w.s.citizens.get(id)!).filter((o) => familyOf(o) === familyOf(c));
function moveFamily(w: World, who: Citizen[], to: Building, note: string): void {
  const old = who[0].home;
  for (const c of who) { setHome(w, c, to.id); c.note = note; }
  countFamilies(w, old); countFamilies(w, to.id);
  w.vacant = null;
}
export function removeCitizen(w: World, c: Citizen): void {
  const home = c.home;
  setHome(w, c, 0); setWork(w, c, 0);
  if (c.figure) w.figures.delete(c.figure);
  dropCitizen(w, c);
  countFamilies(w, home);
  w.jobs = w.vacant = null;
}
const leave = (w: World, who: Citizen[]): void => { for (const c of who) removeCitizen(w, c); w.m.left += who.length; };

/** Kosongkan bangunan: penghuni mencari rumah lain atau pergi, pekerja kehilangan pekerjaan. */
export function evict(w: World, b: Building): void {
  for (const id of [...(w.staff.get(b.id) ?? [])]) { const c = w.s.citizens.get(id)!; setWork(w, c, 0); c.note = 'Tempat kerjanya tutup.'; }
  while (w.residents.get(b.id)?.length) {
    const who = kin(w, w.s.citizens.get(w.residents.get(b.id)![0])!), to = vacancies(w).find((v) => v.id !== b.id);
    if (to) moveFamily(w, who, to, 'Terpaksa pindah rumah.'); else leave(w, who);
  }
  w.jobs = w.vacant = null;
}
export const demolish = (w: World, b: Building): void => { evict(w, b); dropBuilding(w, b); };

/* ------------------------------------------------------------------ kehidupan */
/** Dipanggil tiap 8 jam per warga; `daily` sekali sehari. */
export function tickCitizen(w: World, c: Citizen, daily: boolean): void {
  const home = w.s.buildings.get(c.home);
  if (!home) { removeCitizen(w, c); return; }
  if (isAdult(c) && !c.work && !isFreelance(c) && !findJob(w, c) && rnd(w) < 0.05) {
    const fit = FREE.filter((x) => x.edu <= c.edu && x.era <= w.s.era);
    if (fit.length) { const k = pick(w, fit); c.career = k.id; c.note = `Bekerja lepas sebagai ${k.name.toLowerCase()}.`; }
  }
  if (!daily) return;
  const job = c.work > 0 || isFreelance(c), cell = center(home), idle = isAdult(c) && !job;
  c.money = Math.round(clamp(c.money + (job ? (careerOf(c.career)?.salary ?? 150_000) * 0.55 : 0) - (c.age >= 18 ? 60_000 : 25_000), -2_000_000, 5e9));
  const want = clamp(home.happy + (idle ? -14 : job ? 4 : 1) + (c.money < 0 ? -6 : 0) + ((c.seed & 15) - 7) * 0.6);
  c.happy = Math.round((c.happy + (want - c.happy) * 0.35) * 10) / 10;
  if (rnd(w) < 0.05) c.age++;
  if (c.age > 62 && c.work) { setWork(w, c, 0); c.note = 'Sudah pensiun dan menikmati hari tua.'; w.jobs = null; }
  else if (c.work && rnd(w) < 0.05) changeJob(w, c);
  const school = w.f.pendidikan[cell];
  if (isStudent(c)) {
    const top = c.age < 13 ? 1 : 2;
    if (c.edu < top && rnd(w) * 100 < school * 0.6) { c.edu = top; c.note = top === 1 ? 'Mulai bersekolah di sekolah dasar.' : 'Masuk sekolah menengah.'; }
  } else if (c.age >= 18 && c.age < 45 && c.edu < 3 && rnd(w) * 100 < school * 0.025) { c.edu++; c.note = 'Menyelesaikan pendidikan lanjutan.'; }
  if (c.age > 84 && rnd(w) < 0.04) { removeCitizen(w, c); return; }
  if (c.female && c.age >= 20 && c.age <= 40 && c.happy > 48 && rnd(w) < 0.012 && w.s.citizens.size < MAX_CITIZENS) {
    const who = kin(w, c);
    if (who.length > 1 && who.length < 7) {
      const used = new Set(who.map((o) => o.seed & 7));
      let k = 0; while (used.has(k)) k++;
      const baby = born(w, home, familyOf(c), k, rnd(w) < 0.5, 0, 'Baru lahir.');
      c.note = `Melahirkan ${baby.name.split(' ')[0]}.`;
    }
  }
  if (c.happy >= 52 && !home.abandoned) return;
  // keputusan keluarga diambil anggota pertama
  const who = kin(w, c);
  if (who[0] !== c) return;
  if (home.abandoned || (c.happy < 27 && rnd(w) < 0.3)) {
    const to = home.abandoned ? vacancies(w).find((v) => v.id !== home.id) : undefined;
    if (to) moveFamily(w, who, to, 'Pindah dari rumah yang tidak layak.'); else leave(w, who);
  } else if (rnd(w) < 0.3) {
    const list = vacancies(w), to = list.length ? pick(w, list) : undefined;
    if (to && to.id !== home.id && w.f.nilai[center(to)] > w.f.nilai[cell] + 6) moveFamily(w, who, to, 'Pindah ke lingkungan yang lebih baik.');
  }
}

/** Pendatang per jam: mengisi rumah kosong menurut daya tarik kota. */
export function arrivals(w: World): void {
  const list = vacancies(w), pull = clamp((w.s.stats.happiness - 32) / 26, 0, 1.4);
  if (!list.length || pull <= 0 || w.s.citizens.size >= MAX_CITIZENS - 8) return;
  let free = 0;
  for (const b of list) free += active(b)!.homes - b.families;
  const n = Math.min(9, Math.ceil(free * 0.14 * pull * (0.5 + rnd(w))));
  for (let k = 0; k < n; k++) {
    const open = vacancies(w);
    if (!open.length) return;
    const b = pick(w, open);
    settle(w, b);
    if (b.families >= active(b)!.homes) w.vacant = null;
  }
}
