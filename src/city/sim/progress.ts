/** Era, misi, peristiwa, kebakaran, dan tutup buku harian. */
import { JT, modelOf } from '../catalog';
import { eventOf, EVENT_DAYS, EVENTS } from '../data/events';
import { measureMission, missionOf, MISSIONS, OPEN_MISSIONS } from '../data/missions';
import { projectOf } from '../data/projects';
import { ERAS, LEADER_TITLES, ROAD, TERRAIN, type ActiveEvent, type Building, type CitySim, type Era, type Player } from '../types';
import { businessDaily } from './economy';
import { ignite } from './growth';
import { active, addTimed, center, clamp, DAY, news, pick, rnd, tally, type World } from './world';

/** pemisah ribuan sendiri: hasil toLocaleString bisa berbeda antar mesin */
const angka = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

/* ------------------------------------------------------------------ syarat era */
type Need = [label: string, need: number, now: (w: World, n: (...ids: string[]) => number) => number];
const pop = (n: number): Need => [`Penduduk ${angka(n)} jiwa`, n, (w) => w.s.stats.population];
const has = (label: string, need: number, ...ids: string[]): Need => [label, need, (_, n) => n(...ids)];
const stat = (label: string, need: number, k: 'happiness' | 'aman' | 'sehat' | 'didik' | 'bersih' | 'lancar' | 'wisata'): Need => [`${label} minimal ${need}`, need, (w) => Math.floor(w.s.stats[k])];
const supply: Need = ['Listrik dan air tercukupi (persen)', 100, (w) => {
  const r = (x: { made: number; used: number }) => (x.used > 0 ? Math.min(100, Math.floor((x.made / x.used) * 100)) : 100);
  return Math.min(r(w.s.stats.power), r(w.s.stats.water));
}];
/** syarat MASUK ke era dengan indeks itu */
export const ERA_NEEDS: Need[][] = [
  [],
  [pop(150), has('Balai Desa berdiri', 1, 'balai_desa'), has('Puskesmas', 1, 'puskesmas', 'rumah_sakit'), has('Sekolah Dasar', 1, 'sekolah_dasar', 'sekolah_menengah'), stat('Kebahagiaan', 48, 'happiness')],
  [pop(600), has('Kantor Kelurahan', 1, 'kantor_kelurahan'), has('Pos atau kantor polisi', 1, 'pos_polisi', 'kantor_polisi'), has('Pos Damkar', 1, 'pos_damkar'), stat('Kesehatan', 50, 'sehat'), stat('Pendidikan', 45, 'didik'), supply],
  [pop(1800), has('Balai Kota', 1, 'balai_kota'), has('Rumah Sakit', 1, 'rumah_sakit', 'rumah_sakit_pusat'), has('Sekolah Menengah', 1, 'sekolah_menengah'), has('Terminal atau stasiun', 2, 'transportasi'), stat('Keamanan', 50, 'aman'), stat('Kebahagiaan', 50, 'happiness'), supply],
  [pop(4500), has('Gedung Dewan', 1, 'gedung_dewan'), has('Universitas', 1, 'universitas'), has('Stasiun kereta atau MRT', 1, 'stasiun_kereta', 'stasiun_mrt'), has('Landmark', 3, 'landmark'), stat('Kelancaran jalan', 45, 'lancar'), stat('Kebahagiaan', 52, 'happiness'), supply],
];
const counter = (w: World) => { const t = tally(w); return (...ids: string[]) => ids.reduce((a, id) => a + (t.get(id) ?? 0), 0); };
export function requirements(w: World): ReturnType<CitySim['requirements']> {
  const next = (w.s.era + 1) as Era, needs = ERA_NEEDS[next];
  if (!needs) return null;
  const n = counter(w);
  return { era: next, items: needs.map(([label, need, f]) => { const now = f(w, n); return { label, now, need, ok: now >= need }; }) };
}
export function checkEra(w: World): void {
  const r = requirements(w);
  if (!r || !r.items.every((i) => i.ok)) return;
  w.s.era = r.era;
  const gift = [0, 400, 2000, 5000, 12000][r.era] * JT, lead = leader(w);
  w.s.treasury += gift;
  if (lead) lead.reputation = clamp(lead.reputation + 8);
  news(w, `${w.s.name} resmi menjadi ${ERAS[r.era]}! Pemimpinnya kini bergelar ${LEADER_TITLES[r.era]}. Dana pembangunan Rp ${angka(gift / JT)} juta diterima.`, 'good');
  w.version++;
  w.emit({ type: 'era', era: r.era });
  w.emit({ type: 'money' });
}
export const leader = (w: World): Player | undefined => Object.values(w.s.players).find((p) => p.leader);

/* ------------------------------------------------------------------ misi */
export function refreshMissions(w: World): void {
  const { s } = w, known = new Set(s.missions.map((m) => m.id));
  let open = s.missions.filter((m) => !m.claimed).length, changed = false;
  for (const q of MISSIONS) {
    if (open >= OPEN_MISSIONS) break;
    if (q.era > s.era || known.has(q.id)) continue;
    s.missions.push({ id: q.id, progress: 0, goal: q.goal, done: false, claimed: false });
    open++; changed = true;
  }
  const t = tally(w);
  const metrics = {
    s, count: (...ids: string[]) => ids.reduce((a, id) => a + (t.get(id) ?? 0), 0),
    homes: (lv: number) => { let n = 0; for (const b of s.buildings.values()) { const m = b.abandoned ? undefined : active(b); if (m?.homes && m.category === 'hunian' && m.level >= lv) n++; } return n; },
    roads: (kind: number) => { let n = 0; for (let i = 0; i < s.grid.road.length; i++) if (s.grid.road[i] >= kind && s.grid.road[i] !== ROAD.none && s.grid.terrain[i] !== TERRAIN.asal) n++; return n; },
    staff: (cat: string) => { let n = 0; for (const b of s.buildings.values()) if (b.workers && active(b)?.category === cat) n += b.workers; return n; },
  };
  for (const m of s.missions) {
    if (m.done) continue;
    const v = Math.min(m.goal, measureMission(m.id, metrics));
    if (v !== m.progress) { m.progress = v; changed = true; }
    if (v >= m.goal) { m.done = true; news(w, `Misi selesai: ${missionOf(m.id)?.title}. Ambil hadiahnya.`, 'good'); }
  }
  if (changed) w.emit({ type: 'mission' });
}

/* ------------------------------------------------------------------ peristiwa */
const target = (w: World, ok: (b: Building) => boolean): Building | undefined => { const l = [...w.s.buildings.values()].filter((b) => b.progress >= 1 && !b.abandoned && b.model !== 'kampung_asal' && ok(b)); return l.length ? pick(w, l) : undefined; };
export function rollEvent(w: World): void {
  const { s, m } = w;
  if (s.events.filter((e) => !e.resolved).length >= 2 || s.minutes < DAY * 1.5 || rnd(w) > 1 / 30) return;
  const pool = EVENTS.filter((e) => e.era <= s.era && e.era >= s.era - 2 && !m.recent.includes(e.id) && !s.events.some((a) => a.id === e.id));
  let roll = rnd(w) * pool.reduce((a, e) => a + e.weight, 0);
  const def = pool.find((e) => (roll -= e.weight) < 0);
  if (def) startEvent(w, def.id);
}
export function startEvent(w: World, id: string): void {
  const { s, m } = w, def = eventOf(id)!, e: ActiveEvent = { uid: s.nextId++, id, at: s.minutes, until: s.minutes + def.hours * 60 };
  let b: Building | undefined;
  if (id === 'kebakaran') { b = target(w, (x) => !!x.zone); if (!b) return; ignite(w, b); }
  else if (id === 'jalan_ambles' || id === 'pencurian_motor') b = target(w, (x) => !!x.zone);
  else if (id === 'demo_upah') b = target(w, (x) => x.zone === 'industri') ?? target(w, (x) => !!x.zone);
  else if (id === 'panen_raya' || id === 'hama_tikus') b = target(w, (x) => x.zone === 'tani');
  else if (id === 'sekolah_juara') b = target(w, (x) => !!modelOf(x.model)?.service?.some((v) => v.id === 'pendidikan'));
  else if (id === 'banjir' || id === 'banjir_besar') {
    for (const x of s.buildings.values()) if (x.zone && w.nearWater[center(x)] && x.progress >= 1) { x.strain = Math.min(60, x.strain + 16); b ??= x; }
  } else if (id === 'gempa_ringan' || id === 'gempa_kuat') for (let k = 0; k < (id === 'gempa_kuat' ? 25 : 4); k++) { const x = target(w, (y) => !!y.zone); if (x) { x.strain = Math.min(60, x.strain + 24); b ??= x; } }
  if (b) e.building = b.id;
  s.events.push(e);
  m.recent.push(id);
  if (m.recent.length > 6) m.recent.shift();
  news(w, `${def.name}: ${def.text}`, def.tone, b);
  w.emit({ type: 'event' });
}
/** Jalankan pilihan; pemanggil sudah memastikan kas cukup. */
export function resolveEvent(w: World, e: ActiveEvent, choice: number, by?: Player): void {
  const c = eventOf(e.id)!.choices[choice];
  w.s.treasury -= c.cost;
  e.resolved = c.note;
  addTimed(w, `event_${e.id}`, c.effect, EVENT_DAYS * 24);
  const who = by ?? leader(w);
  if (who && c.reputation) who.reputation = clamp(who.reputation + c.reputation);
  const b = e.building ? w.s.buildings.get(e.building) : undefined;
  if (b && choice === 0) { b.strain = 0; if (b.fire) { b.fire = 0; w.emit({ type: 'building', id: b.id }); } }
  news(w, c.note, choice === 0 ? 'good' : 'info', b);
  w.emit({ type: 'event' });
  if (c.cost) w.emit({ type: 'money' });
}
export function expireEvents(w: World): void {
  const { s } = w;
  for (const e of s.events) if (!e.resolved && s.minutes >= e.until) resolveEvent(w, e, eventOf(e.id)!.choices.length - 1);
  const keep = s.events.filter((e) => !e.resolved || s.minutes < e.until + DAY);
  if (keep.length !== s.events.length) { s.events = keep; w.emit({ type: 'event' }); }
}
/** kebakaran spontan, lebih jarang bila damkar dan keamanan baik */
export function rollFire(w: World): void {
  if (rnd(w) > w.s.buildings.size * 0.00003) return;
  const b = target(w, (x) => x.fire === 0);
  if (b && rnd(w) * 130 > w.f.damkar[center(b)]) ignite(w, b);
}

/* ------------------------------------------------------------------ tutup buku */
export function closeDay(w: World): void {
  const { s, m } = w, day = Math.floor(s.minutes / DAY);
  m.day = day;
  s.history.push({ day, population: s.stats.population, treasury: s.treasury, happiness: s.stats.happiness });
  if (s.history.length > 120) s.history.splice(0, s.history.length - 120);
  for (const p of [...s.projects]) if (--p.daysLeft <= 0) {
    s.projects = s.projects.filter((x) => x !== p);
    s.finished.push(p.id);
    news(w, `Proyek ${projectOf(p.id)?.name} selesai.`, 'good');
    w.emit({ type: 'policy' });
  }
  for (const p of Object.values(s.players)) {
    if (p.leader) p.reputation = Math.round(clamp(p.reputation + (s.stats.happiness - p.reputation) * 0.05) * 10) / 10;
    for (const id of p.businesses) {
      const b = s.buildings.get(id), x = b && !b.abandoned && !b.fire ? active(b) : undefined, amount = b && x ? businessDaily(w, b, x) : 0;
      if (amount > 0) { p.earned += amount; w.emit({ type: 'pay', player: p.id, amount, label: `Laba ${x!.name}` }); }
    }
  }
  m.debt = s.treasury < 0 ? m.debt + 1 : 0;
  if (m.debt >= 3) {
    // bantuan pusat: kota selamat, nama baik pemimpin turun
    const gift = [250, 500, 1500, 4000, 8000][s.era] * JT, lead = leader(w);
    s.treasury = gift; m.debt = 0; m.helps++;
    if (lead) lead.reputation = clamp(lead.reputation - 20);
    news(w, `Kas kosong berhari-hari. Pemerintah pusat mengirim bantuan Rp ${angka(gift / JT)} juta, tetapi kepercayaan warga turun.`, 'bad');
    w.emit({ type: 'money' });
  } else if (m.debt) news(w, 'Kas kota minus. Kurangi pengeluaran atau naikkan pendapatan.', 'bad');
  if (m.left >= 3) news(w, `${m.left} warga meninggalkan kota hari ini.`, 'bad');
  m.left = 0;
  w.emit({ type: 'day' });
}
