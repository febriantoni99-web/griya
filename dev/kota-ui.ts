/**
 * Halaman uji UI Mode Kota: game lama tiruan dari ./ui.ts ditambah CityGame tiruan berisi data kaya.
 * Parameter: ?mode=city|build|live &era=0..4 &warga (bukan pemimpin, daring) &daring &tenang (tanpa kejadian) &guide &menu
 * window.t = { game, ui, city, log, fire, emit }
 */
import type { GameApi } from '../src/contracts';
import { ACTIONS, CAREERS, FIELD_LIST } from '../src/city/careers';
import { CATALOG } from '../src/city/catalog';
import { ROSTER } from '../src/city/roster';
import {
  CELL, cityOrigin, cellIndex, HOME, HOME_MODELS, inMap, MAP, REGIONS, SERVICES, ZONES,
  type Building, type Check, type Citizen, type CityEvent, type CityGame, type CityState, type CityTool, type Command, type Era, type EventDef, type Mission, type OnlinePlayer, type OverlayId, type Player, type Policy, type Project, type ZoneId,
} from '../src/city/types';
import { LOTS } from '../src/building/templates';
import { mountUi } from '../src/ui/ui';

const q = new URLSearchParams(location.search), guest = q.has('warga'), era = Number(q.get('era') ?? 2) as Era;
if (q.has('guide')) localStorage.removeItem('griya-kota-panduan'); else localStorage.setItem('griya-kota-panduan', '1');
await import('./ui');
const old = (window as unknown as { t: { game: GameApi; ui: ReturnType<typeof mountUi>; clicks: string[] } }).t, game = old.game;
old.ui.dispose();

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = <T,>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];

/* ---------------------------------------------------------------- aturan contoh */
const policies: Policy[] = [
  { id: 'gotong', name: 'Kerja bakti mingguan', description: 'Warga membersihkan selokan dan taman setiap Minggu pagi.', era: 0, daily: 400_000, effect: { bersih: 6, bahagia: 2 } },
  { id: 'sekolah', name: 'Sekolah gratis', description: 'Kota menanggung biaya sekolah dasar dan menengah.', era: 1, daily: 3_500_000, effect: { didik: 9, bahagia: 3 } },
  { id: 'umkm', name: 'Bantuan usaha kecil', description: 'Pajak ringan dan pelatihan untuk warung dan bengkel.', era: 1, daily: 1_800_000, effect: { ekonomi: 6 }, demand: { niaga: 12 } },
  { id: 'bebas_mobil', name: 'Hari bebas kendaraan', description: 'Jalan utama ditutup untuk mobil setiap Minggu.', era: 2, daily: 900_000, effect: { bersih: 4, bahagia: 4, ekonomi: -2 } },
  { id: 'plastik', name: 'Larangan kantong plastik', description: 'Toko wajib memakai kantong pakai ulang.', era: 2, daily: 0, effect: { bersih: 5, bahagia: -1 } },
  { id: 'tol', name: 'Jalan berbayar elektronik', description: 'Kendaraan membayar saat masuk pusat kota di jam sibuk.', era: 3, daily: -6_000_000, effect: { lancar: 10, bahagia: -3 }, demand: { kantor: -6 } },
];
const projects: Project[] = [
  { id: 'irigasi', name: 'Saluran irigasi', description: 'Air sampai ke seluruh sawah di pinggir kota.', era: 0, cost: 350e6, days: 6, effect: { ekonomi: 3 } },
  { id: 'fiber', name: 'Internet serat optik', description: 'Jaringan cepat untuk sekolah, kantor, dan rumah.', era: 2, cost: 4.2e9, days: 12, effect: { didik: 4, ekonomi: 6 }, income: 2_500_000 },
  { id: 'sungai', name: 'Pemulihan sungai', description: 'Mengeruk lumpur dan menanam pohon di bantaran.', era: 2, cost: 2.6e9, days: 10, effect: { bersih: 8, wisata: 4 } },
  { id: 'mrt', name: 'Kereta bawah tanah', description: 'Jalur pertama dari pusat kota ke stasiun utama.', era: 4, cost: 90e9, days: 40, effect: { lancar: 20 }, needs: ['fiber'] },
  { id: 'festival', name: 'Gedung kesenian', description: 'Rumah tetap untuk pentas wayang, tari, dan musik.', era: 2, cost: 6.8e9, days: 14, effect: { wisata: 9, bahagia: 3 }, needs: ['fiber', 'sungai'] },
];
const events: EventDef[] = [
  { id: 'banjir', name: 'Banjir di bantaran sungai', text: 'Hujan semalaman membuat sungai meluap. Air setinggi lutut masuk ke dua puluh rumah, dan warga menunggu keputusanmu.', era: 0, weight: 1, hours: 12, tone: 'bad', choices: [{ label: 'Kirim pompa dan dapur umum', note: 'Air surut lebih cepat dan warga merasa dijaga.', cost: 180e6, effect: { sehat: 3, bahagia: 4 }, reputation: 4 }, { label: 'Ajak warga kerja bakti', note: 'Lebih murah, tetapi butuh waktu lebih lama.', cost: 20e6, effect: { bahagia: 1, bersih: -2 }, reputation: 1 }, { label: 'Tunggu air surut sendiri', note: 'Tidak ada biaya. Warga akan kecewa.', cost: 0, effect: { bahagia: -5, sehat: -3 }, reputation: -5 }] },
];
const missions: Mission[] = [
  { id: 'm1', title: 'Seribu warga', text: 'Kembangkan zona rumah sampai kota berpenduduk seribu orang.', era: 0, goal: 1000, reward: 250e6, reputation: 3 },
  { id: 'm2', title: 'Terang semua', text: 'Pastikan 95% bangunan mendapat listrik.', era: 1, goal: 95, reward: 400e6, reputation: 4 },
  { id: 'm3', title: 'Kota ramah pejalan', text: 'Bangun lima taman di wilayah berbeda.', era: 2, goal: 5, reward: 600e6, reputation: 5 },
  { id: 'm4', title: 'Jalan pertama', text: 'Sambungkan dua puluh petak jalan.', era: 0, goal: 20, reward: 100e6, reputation: 1 },
];

/* ---------------------------------------------------------------- peta contoh */
const N = MAP * MAP, grid = { terrain: new Uint8Array(N), road: new Uint8Array(N), zone: new Uint8Array(N), rail: new Uint8Array(N) };
for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
  const i = cellIndex(x, z), river = 58 + Math.sin(z / 9) * 6;
  if (Math.abs(x - river) < 1.7) grid.terrain[i] = 1; else if ((x - 12) ** 2 + (z - 14) ** 2 < 70) grid.terrain[i] = 2;
  if (x >= HOME.x0 && x <= HOME.x1 && z >= HOME.z0 && z <= HOME.z1) grid.terrain[i] = 3;
}
for (let x = 8; x < 76; x++) grid.road[cellIndex(x, HOME.road)] = 2;
for (let z = 18; z < 62; z++) grid.road[cellIndex(33, z)] = 3;
for (const z of [28, 34, 46, 52]) for (let x = 22; x < 56; x++) grid.road[cellIndex(x, z)] = z === 52 ? 1 : 2;
for (const x of [24, 47, 53]) for (let z = 28; z <= 52; z++) if (!grid.terrain[cellIndex(x, z)]) grid.road[cellIndex(x, z)] ||= 2;
const areas: [ZoneId, number, number, number, number][] = [['rumah', 22, 29, 32, 33], ['rumah', 25, 47, 32, 51], ['apartemen', 34, 29, 40, 33], ['niaga', 41, 29, 46, 33], ['kantor', 48, 29, 52, 33], ['niaga', 34, 44, 46, 45], ['industri', 48, 47, 52, 51], ['tani', 34, 53, 50, 57], ['rumah', 25, 35, 32, 39]];
for (const [zn, x0, z0, x1, z1] of areas) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = cellIndex(x, z); if (!grid.road[i] && !grid.terrain[i]) grid.zone[i] = ZONES.indexOf(zn) + 1; }

const buildings = new Map<number, Building>(), taken = new Set<number>();
let nid = 1;
const put = (model: string, x: number, z: number, w: number, d: number, o: Partial<Building> = {}) => {
  for (let c = z; c < z + d; c++) for (let r = x; r < x + w; r++) { const i = cellIndex(r, c); if (!inMap(r, c) || taken.has(i) || grid.road[i] || grid.terrain[i]) return 0; }
  for (let c = z; c < z + d; c++) for (let r = x; r < x + w; r++) taken.add(cellIndex(r, c));
  const b: Building = { id: nid++, model, x, z, w, d, rot: 0, zone: null, level: 1, progress: 1, variant: Math.floor(rnd() * 255), families: 0, workers: 0, happy: 40 + Math.floor(rnd() * 55), powered: rnd() > 0.06, watered: rnd() > 0.05, strain: 0, abandoned: false, fire: 0, builtDay: 3, ...o };
  buildings.set(b.id, b);
  return b.id;
};
for (const m of CATALOG.filter((x) => !x.zone && x.era <= era).slice(0, 24)) for (let k = 0; k < 40; k++) if (put(m.id, 22 + Math.floor(rnd() * 28), pick([26, 27, 29, 35, 44, 47, 50, 53]), m.w, m.d, { workers: m.jobs })) break;
for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
  const zn = grid.zone[cellIndex(x, z)]; if (!zn || rnd() < 0.2) continue;
  const zone = ZONES[zn - 1];
  if (zone === 'rumah') { const h = pick(HOME_MODELS.filter((m) => m.level <= era + 1)); put(h.id, x, z, 1, 1, { zone, level: h.level, families: h.homes, progress: rnd() < 0.12 ? rnd() : 1 }); continue; }
  const list = CATALOG.filter((c) => c.zone === zone && c.era <= era); if (!list.length) continue;
  const m = pick(list);
  put(m.id, x, z, m.w, m.d, { zone, level: m.level, workers: Math.floor(m.jobs * rnd()), families: Math.floor(m.homes * (0.5 + rnd() / 2)), progress: rnd() < 0.1 ? 0.5 : 1 });
}

const FIRST = ['Siti', 'Budi', 'Ayu', 'Joko', 'Rina', 'Made', 'Togar', 'Dewi', 'Agus', 'Lestari', 'Yohana', 'Ahmad', 'Putri', 'Bayu'], LAST = ['Santoso', 'Wulandari', 'Siregar', 'Pratama', 'Wijaya', 'Hasanah', 'Tanujaya', 'Lubis', 'Kaimana', 'Suryani'];
const done = [...buildings.values()].filter((b) => b.progress === 1), homes = done.filter((b) => b.families > 0), works = done.filter((b) => b.workers > 0), citizens = new Map<number, Citizen>();
for (let i = 1; i <= 900; i++) {
  const f = i <= 74 ? ROSTER[i - 1] : undefined, age = f?.age ?? 5 + Math.floor(rnd() * 70), job = age > 18 && age < 62 ? pick(CAREERS.filter((c) => c.era <= era)) : null;
  citizens.set(i, { id: i, seed: i * 7919, name: f?.name ?? `${pick(FIRST)} ${pick(LAST)}`, female: f?.female ?? rnd() > 0.5, age, home: pick(homes).id, work: job ? pick(works).id : 0, career: f ? f.career : job?.id ?? null, edu: Math.min(3, Math.floor(age / 8)) as 0 | 1 | 2 | 3, happy: 35 + Math.floor(rnd() * 60), money: Math.floor(rnd() * 90e6), figure: f?.id, note: pick(['Baru pulang dari pasar pagi.', 'Senang karena taman dekat rumah.', 'Mengeluh jalan depan rumah macet.', 'Sedang menabung untuk memperbesar rumah.', '']) });
}

const now = 13 * 1440 + 9 * 60 + 10, field = guest ? 'kepolisian' : 'influencer';
const me: Player = { id: 'p1', name: 'Ratna', leader: !guest, career: CAREERS.find((c) => c.field === field)!.id, xp: 420, rank: 1, reputation: 64, followers: 18_400, businesses: [], used: { [ACTIONS.find((a) => a.field === field)!.id]: now - 70 }, earned: 24_500_000 };
const other: Player = { ...me, id: 'p2', name: 'Pak Danu', leader: guest, career: CAREERS.find((c) => c.field === 'pengusaha')!.id, businesses: [], used: {} };
const shop = done.find((b) => b.zone === 'niaga');
if (shop) { shop.owner = 'p1'; me.businesses.push(shop.id); }
const state: CityState = {
  schema: 1, name: 'Griya Asri', seed: 1, rng: 1, nextId: nid, minutes: now, tick: 4000, grid, regions: Array.from({ length: REGIONS * REGIONS }, (_, i) => { const x = i % REGIONS, z = Math.floor(i / REGIONS); return x >= 1 && x <= 3 && z >= 1 && z <= 3 && !(x === 3 && z === 1); }), buildings, citizens, era, treasury: 8_642_500_000,
  taxes: { rumah: 9, apartemen: 9, niaga: 11, kantor: 10, industri: 12, tani: 5 }, funding: Object.fromEntries(SERVICES.map((s, i) => [s, 100 + (i % 3) * 10])) as CityState['funding'],
  policies: ['gotong', 'umkm'], projects: [{ id: 'sungai', daysLeft: 3.4 }], finished: ['irigasi'], loans: [{ id: 1, left: 1_420e6, daily: 24e6 }],
  events: guest || q.has('daring') || q.has('tenang') ? [] : [{ uid: 1, id: 'banjir', at: now - 60, until: now + 11 * 60 }],
  missions: [{ id: 'm1', progress: 900, goal: 1000, done: false, claimed: false }, { id: 'm2', progress: 95, goal: 95, done: true, claimed: false }, { id: 'm3', progress: 2, goal: 5, done: false, claimed: false }, { id: 'm4', progress: 20, goal: 20, done: true, claimed: true }],
  players: { p1: me, p2: other }, custom: [], votes: { p2: 'p1' },
  stats: { population: 3_284, families: 912, workers: 1_604, jobs: 1_870, unemployed: 143, students: 688, happiness: 71, aman: 66, sehat: 58, didik: 74, bersih: 31, lancar: 49, wisata: 22, power: { made: 4_200, used: 3_760 }, water: { made: 2_900, used: 3_050 }, waste: { made: 38, capacity: 60 }, demand: { rumah: 72, apartemen: 34, niaga: -12, kantor: 48, industri: -68, tani: 6 } },
  budget: [{ id: 'a', label: 'Pajak rumah', amount: 21.4e6 }, { id: 'b', label: 'Pajak niaga', amount: 33.2e6 }, { id: 'c', label: 'Pajak kantor', amount: 18.9e6 }, { id: 'd', label: 'Layanan', amount: -27.5e6 }, { id: 'e', label: 'Rawat jalan', amount: -9.1e6 }, { id: 'f', label: 'Kebijakan', amount: -2.2e6 }, { id: 'g', label: 'Cicilan pinjaman', amount: -24e6 }],
  history: Array.from({ length: 40 }, (_, i) => ({ day: i + 1, population: Math.round(400 + i * 62 + i * i * 0.3 + Math.sin(i) * 60), treasury: 2e9 + i * 1.6e8 + Math.sin(i / 3) * 6e8, happiness: 60 + Math.sin(i / 4) * 12 })),
  news: Array.from({ length: 24 }, (_, i) => ({ id: i + 1, at: 11 * 1440 + i * 150, text: ['Keluarga Santoso selesai membangun rumah di Jalan Mangga.', 'Kebakaran kecil di gudang kawasan industri sudah padam.', 'Penduduk melewati tiga ribu orang.', 'Listrik padam sebentar di wilayah timur.'][i % 4], tone: (['good', 'bad', 'good', 'info'] as const)[i % 4], x: i % 3 ? 30 : undefined, z: i % 3 ? 40 : undefined })),
};

/* ---------------------------------------------------------------- CityGame tiruan */
const simL = new Set<(e: CityEvent) => void>(), fire = (e: CityEvent) => { for (const f of simL) f(e); };
type What = Parameters<Parameters<CityGame['on']>[0]>[0];
const cityL = new Set<(w: What) => void>(), emit = (w: What) => { for (const f of cityL) f(w); };
const LEAD = new Set(['road', 'zone', 'place', 'bulldoze', 'region', 'tax', 'fund', 'policy', 'project', 'loan', 'repay', 'event', 'claim', 'rename']);
const no = (reason: string, cost = 0): Check => ({ ok: false, reason, cost, personal: 0 }), yes = (cost = 0, personal = 0): Check => ({ ok: true, cost, personal });
function check(c: Command): Check {
  if (LEAD.has(c.t) && !me.leader) return no('Hanya pemimpin kota yang bisa melakukan ini.');
  switch (c.t) {
    case 'region': { const x = c.index % REGIONS, z = Math.floor(c.index / REGIONS), near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < REGIONS && state.regions[(z + b) * REGIONS + x + a]); return near ? yes(1.2e9 + c.index * 4e7) : no('Buka wilayah di sebelahnya dulu.'); }
    case 'loan': return c.amount > 5e9 ? no('Bank menunggu era Kota Besar untuk jumlah ini.') : yes(-c.amount);
    case 'project': { const p = projects.find((x) => x.id === c.id)!; return p.cost > state.treasury ? no('Kas kota belum cukup.', p.cost) : yes(p.cost); }
    case 'event': { const e = events.find((x) => x.id === state.events.find((y) => y.uid === c.uid)?.id); return yes(e?.choices[c.choice].cost); }
    case 'buy': return yes(0, 420e6); case 'sell': return yes(0, -390e6);
    case 'career': { const k = CAREERS.find((x) => x.id === c.id); return k && k.edu === 3 && k.salary > 900_000 ? no('Perlu reputasi 80.') : yes(); }
    default: return yes();
  }
}
let selected: CityGame['selected'] = null, overlay: OverlayId | null = null;
const HINT: Record<CityTool['id'], CityGame['hint']> = {
  pilih: { text: 'Klik bangunan atau warga untuk melihat rinciannya. Klik ganda rumahmu untuk masuk.', cost: 0, ok: true }, jalan: { text: 'Tekan dan seret untuk membuat jalan.', cost: 84e6, ok: true }, zona: { text: 'Seret area di dekat jalan. Warga akan membangun sendiri.', cost: 0, ok: true },
  bangun: { text: 'Bangunan harus menempel jalan. Geser ke sisi jalan atau putar dengan R.', cost: 640e6, ok: false }, gusur: { text: 'Seret area yang ingin digusur.', cost: 0, ok: true }, wilayah: { text: 'Klik wilayah gelap untuk membelinya.', cost: 0, ok: true },
};
const tool: CityTool = { id: 'pilih', road: 1, zone: 'rumah', model: null, rot: 0 };
const cam = { x: 5, z: 7, dist: 260, yaw: 0 }, log: string[] = [], [ox, oz] = cityOrigin(game.store.doc.lot);
const players: OnlinePlayer[] = [{ id: 'p2', name: 'Pak Danu', leader: guest, career: other.career, ping: 38 }, { id: 'p1', name: 'Ratna', leader: !guest, career: me.career, ping: 21 }, { id: 'p3', name: 'Sari', leader: false, career: null, ping: 164 }];
const live = guest || q.has('daring');
const net = {
  status: (live ? 'online' : 'offline') as CityGame['net']['status'], room: live ? 'KOTA7' : null, you: 'p1', players, speed: 1 as 0 | 1 | 2 | 3,
  chat: [{ by: 'Pak Danu', text: 'Selamat pagi, jalan baru di utara sudah jadi.', at: 1 }, { by: 'Sari', text: 'Tolong bangun halte dekat pasar, ya.', at: 2 }, { by: 'Ratna', text: 'Siap, saya jaga lalu lintasnya.', at: 3 }],
  async create() { throw new Error('Server tidak menjawab. Periksa alamat server.'); },
  async join() { net.status = 'connecting'; emit('net'); await new Promise((r) => { setTimeout(r, 400); }); net.status = 'online'; net.room = 'KOTA7'; emit('net'); },
  leave() { net.status = 'offline'; net.room = null; emit('net'); }, send() { /* tiruan */ }, say(text: string) { net.chat.push({ by: 'Ratna', text, at: Date.now() }); emit('net'); }, setSpeed(s: 0 | 1 | 2 | 3) { net.speed = s; emit('net'); }, on: () => () => undefined,
};
const maps = new Map<OverlayId, Uint8Array>();
const city = {
  sim: {
    state, check, step: () => undefined, on(f: (e: CityEvent) => void) { simL.add(f); return () => simL.delete(f); },
    overlay(id: OverlayId) { let m = maps.get(id); if (!m) { m = new Uint8Array(N); const a = 20 + id.length * 4, b = 60 - id.length * 3; for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) m[cellIndex(x, z)] = Math.max(0, 100 - Math.hypot(x - a, z - b) * 5, 90 - Math.hypot(x - 46, z - 34) * 7); maps.set(id, m); } return m; },
    activity: (c: Citizen) => (c.age < 18 ? 'sekolah' : c.work ? (c.id % 3 ? 'kerja' : 'berangkat') : c.id % 2 ? 'rumah' : 'santai'),
    people: (id: number) => [...citizens.values()].filter((c) => c.home === id || c.work === id), buildingAt: () => undefined,
    requirements: () => (era === 4 ? null : { era: era + 1, items: [{ label: 'Penduduk', now: 3284, need: 5000, ok: false }, { label: 'Kebahagiaan', now: 71, need: 60, ok: true }, { label: 'Kas kota', now: 8.64e9, need: 10e9, ok: false }, { label: 'Balai kota berdiri', now: 1, need: 1, ok: true }] }),
  },
  view: { locate: () => [40, 0, -30] }, net, me: 'p1', player: me, catalog: CATALOG, model: (id: string) => CATALOG.find((m) => m.id === id), policies, projects, events, missions, fields: FIELD_LIST, actions: ACTIONS, roster: ROSTER,
  careers: () => [...CAREERS, ...state.custom.map((c) => ({ ...CAREERS[0], ...c, ranks: ['Pemula', 'Terampil', 'Ahli'], era: 0 as Era, edu: 0 as const }))],
  do(c: Command) {
    const r = check(c); log.push(JSON.stringify(c)); if (!r.ok) return r;
    state.treasury -= r.cost;
    switch (c.t) {
      case 'policy': state.policies = c.on ? [...state.policies, c.id] : state.policies.filter((p) => p !== c.id); break;
      case 'tax': state.taxes[c.zone] = c.value; break; case 'fund': state.funding[c.service] = c.value; break;
      case 'project': state.projects.push({ id: c.id, daysLeft: projects.find((p) => p.id === c.id)!.days }); break; case 'claim': state.missions.find((m) => m.id === c.mission)!.claimed = true; break;
      case 'event': state.events.find((e) => e.uid === c.uid)!.resolved = 'x'; break; case 'career': me.career = c.id; me.rank = 0; break; case 'careerNew': state.custom.push({ ...c.career, by: 'p1' }); break;
      case 'rename': state.name = c.name; break; case 'region': state.regions[c.index] = true; fire({ type: 'regions' }); break; case 'vote': state.votes.p1 = c.for; break; case 'act': me.used[c.action] = state.minutes; break;
      case 'buy': buildings.get(c.building)!.owner = 'p1'; me.businesses.push(c.building); break; case 'sell': delete buildings.get(c.building)!.owner; me.businesses = me.businesses.filter((b) => b !== c.building); break;
    }
    emit('sim'); return r;
  },
  tool, setTool(t: Partial<CityTool>) { Object.assign(tool, t); emit('tool'); }, get hint() { return HINT[tool.id]; },
  get overlay() { return overlay; }, setOverlay(o: OverlayId | null) { overlay = o; emit('overlay'); }, get selected() { return selected; }, select(s: CityGame['selected']) { selected = s; emit('select'); },
  focus(t: { building?: number; x?: number; z?: number }) { log.push(`focus ${JSON.stringify(t)}`); const b = t.building ? buildings.get(t.building) : undefined, x = b?.x ?? t.x, z = b?.z ?? t.z; if (x !== undefined && z !== undefined) { cam.x = x * CELL + ox; cam.z = z * CELL + oz; } },
  playAs: (id: string) => log.push(`playAs ${id}`), on(f: (w: What) => void) { cityL.add(f); return () => cityL.delete(f); },
} as unknown as CityGame;

/* kamera tiruan: pandangan miring dari selatan ke titik cam */
Object.assign(game.engine, {
  setFocusHeight: () => undefined, view: () => cam, camera: { position: { y: 10 } }, setScope: () => undefined,
  ray(x: number, y: number) { const u = (x / innerWidth) * 2 - 1, v = 1 - (y / innerHeight) * 2, k = 0.45; return { ray: { origin: { x: cam.x, y: cam.dist * 0.72, z: cam.z + cam.dist * 0.7 }, direction: { x: (u * k * innerWidth) / innerHeight, y: -0.72 + v * k * 0.7, z: -0.7 - v * k * 0.72 } } }; },
});
Object.assign(game, { city, lots: () => LOTS });

function paint(): void {
  const c = document.querySelector<HTMLCanvasElement>('#dunia')!, g = c.getContext('2d')!; c.width = innerWidth; c.height = innerHeight;
  g.fillStyle = '#86ad66'; g.fillRect(0, 0, c.width, c.height);
  seed = 3;
  g.strokeStyle = '#c9c5b6'; g.lineWidth = 16;
  for (let i = -20; i < 40; i++) { g.beginPath(); g.moveTo(i * 130, 0); g.lineTo(i * 130 - 420, c.height); g.stroke(); }
  for (let y = 60; y < c.height; y += 150) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); for (let x = 0; x < c.width; x += 62) { const h = 20 + rnd() * 70; g.fillStyle = pick(['#f3ead6', '#d9cdb0', '#c98b6b', '#e8e4da', '#a9b8b5']); g.fillRect(x, y + 110 - h, 42, h); g.fillStyle = pick(['#a5421f', '#7a4a36', '#6c7a7c']); g.fillRect(x - 3, y + 104 - h, 48, 10); } }
}
paint(); addEventListener('resize', paint);

const ui = mountUi(game, document.querySelector<HTMLElement>('#ui')!);
if (!q.has('menu')) {
  const s = document.querySelector<HTMLElement>('.screen')!; s.hidden = true; s.removeAttribute('aria-modal'); document.querySelector<HTMLElement>('.hud-all')!.inert = false;
  ui.update(0.3); game.setMode((q.get('mode') as 'city') ?? 'city'); game.sim.state.speed = 1; ui.update(0.3);
}
let last = performance.now();
const loop = (at: number) => { ui.update(Math.min(0.1, (at - last) / 1000)); last = at; requestAnimationFrame(loop); };
requestAnimationFrame(loop);
Object.assign(window, { t: { game, ui, city, log, clicks: old.clicks, cam, fire, emit, siap: true } });
