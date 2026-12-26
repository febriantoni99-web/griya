/**
 * Perintah pemain. Tiap perintah diolah menjadi rencana: hasil periksa + fungsi jalan. check() hanya membuat rencananya,
 * apply() menjalankannya bila sah, jadi keduanya tidak mungkin berbeda dan yang gagal tidak menyentuh keadaan.
 * Isi perintah dianggap tidak tepercaya karena juga datang dari jaringan.
 */
import type { Id } from '../../contracts';
import { ACTIONS, careerOf } from '../careers';
import { JT, modelOf, WATERSIDE, ZONE_ERA } from '../catalog';
import { eventOf } from '../data/events';
import { missionOf } from '../data/missions';
import { policyOf, policySlots } from '../data/policies';
import { MAX_PROJECTS, projectOf } from '../data/projects';
import {
  cellIndex, ERAS, FIELDS, HOME, inMap, MAP, RAIL, REGIONS, ROAD, SERVICES, TERRAIN, ZONES,
  type Building, type Check, type Command, type Player, type Rect, type ZoneId,
} from '../types';
import { halteFits, railIssue, STEP } from '../rel';
import { priceOf, refreshBudget } from './economy';
import { hasModel } from './growth';
import { leader, refreshMissions, resolveEvent } from './progress';
import { demolish } from './people';
import { active, addBuilding, addTimed, buildable, clamp, dims, frontCells, news, onNet, owned, releaseOwner, roadsChanged, touch, type World } from './world';

type Plan = Check & { run?: () => void };
const no = (reason: string, x: Partial<Check> = {}): Plan => ({ ok: false, reason, cost: 0, personal: 0, ...x });
const yes = (run: () => void, x: Partial<Check> = {}): Plan => ({ ok: true, cost: 0, personal: 0, ...x, run });

const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isNum = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
export const isKey = (v: unknown): v is string => typeof v === 'string' && /^[\w.:-]{1,64}$/.test(v) && !(v in Object.prototype);
export const cleanName = (v: unknown, max: number): string => (typeof v === 'string' ? [...v.slice(0, 400).replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : '');
const isRect = (r: unknown): r is Rect => {
  const o = r as Rect | null;
  return typeof o === 'object' && o !== null && isInt(o.x0, 0, MAP - 1) && isInt(o.z0, 0, MAP - 1) && isInt(o.x1, o.x0, MAP - 1) && isInt(o.z1, o.z0, MAP - 1);
};

export const ROAD_PRICE = [0, 1.5 * JT, 5 * JT, 16 * JT];
export const ZONE_PRICE = 0.3 * JT;
/** per petak: rel di tanah, rel layang */
export const RAIL_PRICE = [0, 24 * JT, 85 * JT], RAIL_ERA = [0, 2, 3], HALTE_PRICE = 14 * JT;
/** jarak petak antar halte saat dipasang dengan menarik jalur, dan jarak terdekat yang diizinkan */
export const HALTE_GAP = 5, HALTE_MIN = 3;
/** batas seluruh utang per era, juta */
export const LOAN_LIMIT = [500, 1500, 5000, 16000, 45000];
export const LOAN_DAYS = 24, LOAN_FEE = 1.12, MAX_LOANS = 5;
export const RANK_XP = [0, 80, 240, 520, 1000, 1700, 2600];
export const regionPrice = (count: number): number => (90 + 70 * Math.max(0, count - 3) + 14 * Math.max(0, count - 3) ** 2) * JT;
/** pekerjaan lama Mode Hidup boleh dipakai di era mana pun */
const OLD_JOBS = new Set(['guru', 'perawat', 'barista', 'pegawai_kelurahan', 'montir', 'penulis_lepas', 'pedagang', 'programmer', 'penjahit', 'pengemudi_ojek', 'teller_bank', 'arsitek']);
const LEADER_ONLY = new Set(['road', 'rail', 'halte', 'zone', 'place', 'bulldoze', 'region', 'tax', 'fund', 'policy', 'project', 'loan', 'repay', 'event', 'claim', 'rename']);

export function plan(w: World, raw: unknown, by: Id): Plan {
  if (typeof raw !== 'object' || raw === null || typeof (raw as Command).t !== 'string' || !isKey(by)) return no('Perintah tidak dikenali.');
  const cmd = raw as Command, { s } = w;
  if (cmd.t === 'join') return join(w, cmd, by);
  const p = Object.hasOwn(s.players, by) ? s.players[by] : undefined;
  if (!p) return no('Pemain belum bergabung ke kota ini.');
  if (LEADER_ONLY.has(cmd.t) && !p.leader) return no('Hanya pemimpin kota yang boleh melakukan ini.');
  const r = dispatch(w, cmd, p);
  if (r.ok && r.cost > 0 && r.cost > s.treasury) { delete r.run; return { ...r, ok: false, reason: 'Kas kota tidak cukup.' }; }
  return r;
}

function dispatch(w: World, cmd: Command, p: Player): Plan {
  const { s } = w;
  const spend = (cost: number) => { if (cost) { s.treasury -= cost; w.emit({ type: 'money' }); } };
  switch (cmd.t) {
    case 'road': return road(w, cmd, spend);
    case 'rail': return rail(w, cmd, spend);
    case 'halte': return halte(w, cmd, spend);
    case 'zone': return zone(w, cmd, spend);
    case 'place': return place(w, cmd, spend);
    case 'bulldoze': return bulldoze(w, cmd, spend);
    case 'region': {
      const n = cmd.index;
      if (!isInt(n, 0, REGIONS * REGIONS - 1)) return no('Wilayah tidak dikenal.');
      if (s.regions[n]) return no('Wilayah ini sudah dimiliki.');
      const x = n % REGIONS, z = Math.floor(n / REGIONS), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < REGIONS && z + b >= 0 && z + b < REGIONS && s.regions[(z + b) * REGIONS + x + a]);
      if (!next) return no('Wilayah harus bersebelahan dengan milik kota.');
      const cost = regionPrice(s.regions.filter(Boolean).length);
      return yes(() => { s.regions[n] = true; spend(cost); news(w, 'Kota membuka wilayah baru.', 'good', { x: x * 16 + 8, z: z * 16 + 8 }); w.emit({ type: 'regions' }); }, { cost });
    }
    case 'tax': {
      if (!ZONES.includes(cmd.zone) || !isNum(cmd.value, 0, 25)) return no('Pajak harus 0 sampai 25 persen.');
      const v = Math.round(cmd.value);
      return yes(() => { s.taxes[cmd.zone] = v; refreshBudget(w); w.emit({ type: 'policy' }); });
    }
    case 'fund': {
      if (!SERVICES.includes(cmd.service) || !isNum(cmd.value, 50, 150)) return no('Anggaran harus 50 sampai 150 persen.');
      const v = Math.round(cmd.value);
      return yes(() => { s.funding[cmd.service] = v; if (!w.m.stale.includes(cmd.service)) w.m.stale.push(cmd.service); refreshBudget(w); w.emit({ type: 'policy' }); });
    }
    case 'policy': {
      const d = isKey(cmd.id) ? policyOf(cmd.id) : undefined;
      if (!d || typeof cmd.on !== 'boolean') return no('Kebijakan tidak dikenal.');
      const on = s.policies.includes(d.id);
      if (cmd.on === on) return no(on ? 'Kebijakan ini sudah berjalan.' : 'Kebijakan ini tidak sedang berjalan.');
      if (cmd.on && d.era > s.era) return no(`Terbuka di era ${ERAS[d.era]}.`);
      if (cmd.on && s.policies.length >= policySlots(s.era)) return no(`Paling banyak ${policySlots(s.era)} kebijakan pada era ini.`);
      return yes(() => { s.policies = cmd.on ? [...s.policies, d.id] : s.policies.filter((x) => x !== d.id); refreshBudget(w); news(w, `Kebijakan ${d.name} ${cmd.on ? 'diberlakukan' : 'dihentikan'}.`); w.emit({ type: 'policy' }); });
    }
    case 'project': {
      const d = isKey(cmd.id) ? projectOf(cmd.id) : undefined;
      if (!d) return no('Proyek tidak dikenal.');
      if (s.finished.includes(d.id)) return no('Proyek ini sudah selesai.');
      if (s.projects.some((x) => x.id === d.id)) return no('Proyek ini sedang dikerjakan.');
      if (d.era > s.era) return no(`Terbuka di era ${ERAS[d.era]}.`);
      const miss = d.needs?.find((n) => !s.finished.includes(n));
      if (miss) return no(`Selesaikan dulu proyek ${projectOf(miss)?.name ?? miss}.`, { cost: d.cost });
      if (s.projects.length >= MAX_PROJECTS) return no(`Paling banyak ${MAX_PROJECTS} proyek sekaligus.`, { cost: d.cost });
      return yes(() => { spend(d.cost); s.projects.push({ id: d.id, daysLeft: d.days }); news(w, `Proyek ${d.name} dimulai.`, 'good'); w.emit({ type: 'policy' }); }, { cost: d.cost });
    }
    case 'loan': {
      if (!isNum(cmd.amount, 50 * JT, 1e12)) return no('Pinjaman paling sedikit Rp 50 juta.');
      const amount = Math.round(cmd.amount / JT) * JT, limit = LOAN_LIMIT[s.era] * JT, left = s.loans.reduce((a, l) => a + l.left, 0);
      if (s.loans.length >= MAX_LOANS) return no(`Paling banyak ${MAX_LOANS} pinjaman berjalan.`);
      if (left + amount > limit) return no(`Batas utang era ini Rp ${Math.round(limit / JT)} juta, tersisa Rp ${Math.max(0, Math.floor((limit - left) / JT))} juta.`);
      const due = Math.round(amount * LOAN_FEE);
      return yes(() => { spend(-amount); s.loans.push({ id: s.nextId++, left: due, daily: Math.ceil(due / LOAN_DAYS) }); refreshBudget(w); w.emit({ type: 'money' }); }, { cost: -amount });
    }
    case 'repay': {
      const l = s.loans.find((x) => x.id === cmd.id);
      if (!l) return no('Pinjaman tidak ditemukan.');
      return yes(() => { spend(l.left); s.loans = s.loans.filter((x) => x !== l); refreshBudget(w); w.emit({ type: 'money' }); }, { cost: l.left });
    }
    case 'event': {
      const e = s.events.find((x) => x.uid === cmd.uid), d = e && eventOf(e.id);
      if (!e || !d) return no('Peristiwa ini sudah berlalu.');
      if (e.resolved) return no('Peristiwa ini sudah ditangani.');
      if (!isInt(cmd.choice, 0, d.choices.length - 1)) return no('Pilihan tidak dikenal.');
      return yes(() => resolveEvent(w, e, cmd.choice, p), { cost: d.choices[cmd.choice].cost });
    }
    case 'claim': {
      const m = s.missions.find((x) => x.id === cmd.mission), d = m && missionOf(m.id);
      if (!m || !d) return no('Misi tidak ditemukan.');
      if (m.claimed) return no('Hadiah misi ini sudah diambil.');
      if (!m.done) return no('Misi ini belum selesai.');
      return yes(() => { m.claimed = true; spend(-d.reward); p.reputation = clamp(p.reputation + d.reputation); refreshMissions(w); w.emit({ type: 'mission' }); }, { cost: -d.reward });
    }
    case 'rename': {
      const name = cleanName(cmd.name, 40);
      if (name.length < 2) return no('Nama kota paling sedikit 2 huruf.');
      return yes(() => { s.name = name; news(w, `Kota ini kini bernama ${name}.`); });
    }
    case 'leave': {
      if (cmd.id !== p.id) return no('Hanya pemain itu sendiri yang bisa keluar.');
      if (Object.keys(s.players).length < 2) return no('Kota harus punya paling sedikit satu pemain.');
      return yes(() => {
        for (const id of [...p.businesses]) { const b = s.buildings.get(id); if (b) releaseOwner(w, b); }
        delete s.players[p.id];
        s.votes = Object.fromEntries(Object.entries(s.votes).filter(([a, b]) => a !== p.id && b !== p.id));
        if (p.leader) { const next = Object.values(s.players)[0]; next.leader = true; news(w, `${next.name} kini memimpin kota.`); }
        w.emit({ type: 'players' });
      });
    }
    case 'career': {
      if (cmd.id === null) return yes(() => { p.career = null; w.emit({ type: 'players' }); });
      const d = isKey(cmd.id) ? careerOf(cmd.id) : undefined, c = d ? undefined : s.custom.find((x) => x.id === cmd.id);
      if (!d && !c) return no('Pekerjaan tidak dikenal.');
      if (p.career === cmd.id) return no('Ini sudah pekerjaanmu.');
      if (d && d.era > s.era && !OLD_JOBS.has(d.id)) return no(`Terbuka di era ${ERAS[d.era]}.`);
      return yes(() => {
        // pengalaman hanya terbawa di bidang yang sama
        if (fieldOf(w, p.career) !== (d ?? c)!.field) { p.xp = 0; p.rank = 0; }
        p.career = cmd.id;
        p.rank = Math.min(p.rank, ranks(w, p.career) - 1);
        w.emit({ type: 'players' });
      });
    }
    case 'careerNew': {
      const c = cmd.career as unknown as Record<string, unknown> | null;
      if (typeof c !== 'object' || c === null || !isKey(c.id)) return no('Data pekerjaan tidak sah.');
      const id = c.id, name = cleanName(c.name, 40), field = FIELDS.find((f) => f === c.field);
      if (name.length < 3) return no('Nama pekerjaan paling sedikit 3 huruf.');
      if (!field) return no('Bidang pekerjaan tidak dikenal.');
      if (careerOf(id) || s.custom.some((x) => x.id === id)) return no('Pekerjaan dengan nama itu sudah ada.');
      if (!isNum(c.salary, 50_000, 1_500_000)) return no('Gaji harian harus antara Rp 50 ribu dan Rp 1,5 juta.');
      if (!isNum(c.start, 0, 23.5) || !isNum(c.end, 0.5, 24) || c.end - c.start < 1 || c.end - c.start > 14) return no('Jam kerja harus 1 sampai 14 jam dalam satu hari.');
      if (typeof c.atHome !== 'boolean') return no('Data pekerjaan tidak sah.');
      if (s.custom.length >= 60 || s.custom.filter((x) => x.by === p.id).length >= 10) return no('Batas pekerjaan buatan sudah tercapai.');
      const made = { id, name, field, salary: Math.round(c.salary), start: Math.round(c.start * 2) / 2, end: Math.round(c.end * 2) / 2, atHome: c.atHome, by: p.id };
      return yes(() => { s.custom.push(made); w.emit({ type: 'players' }); });
    }
    case 'act': return act(w, cmd, p);
    case 'buy': {
      const b = isInt(cmd.building, 1, 1e12) ? s.buildings.get(cmd.building) : undefined, m = b && active(b);
      if (!b) return no('Bangunan tidak ditemukan.');
      if (!m || b.progress < 1) return no('Tunggu sampai bangunan selesai.');
      if (!b.zone || !['niaga', 'kantor', 'industri', 'tani'].includes(b.zone)) return no('Hanya tempat usaha yang bisa dibeli.');
      if (b.abandoned || b.fire) return no('Bangunan ini sedang tidak layak dibeli.');
      const personal = priceOf(w, b, m);
      if (b.owner) return no(b.owner === p.id ? 'Usaha ini sudah milikmu.' : 'Usaha ini milik pemain lain.');
      if (p.businesses.length >= 12) return no('Paling banyak 12 usaha per pemain.', { personal });
      return yes(() => { b.owner = p.id; p.businesses.push(b.id); w.version++; w.emit({ type: 'pay', player: p.id, amount: -personal, label: `Membeli ${m.name}` }); w.emit({ type: 'building', id: b.id }); w.emit({ type: 'players' }); }, { personal });
    }
    case 'sell': {
      const b = isInt(cmd.building, 1, 1e12) ? s.buildings.get(cmd.building) : undefined, m = b && active(b);
      if (!b || !m || b.owner !== p.id) return no('Ini bukan usahamu.');
      const amount = Math.round(priceOf(w, b, m) * 0.85);
      return yes(() => { releaseOwner(w, b); w.version++; w.emit({ type: 'pay', player: p.id, amount, label: `Menjual ${m.name}` }); w.emit({ type: 'building', id: b.id }); }, { personal: -amount });
    }
    case 'vote': {
      if (!isKey(cmd.for) || !Object.hasOwn(s.players, cmd.for)) return no('Calon tidak ditemukan.');
      if (Object.keys(s.players).length < 2) return no('Pemilihan butuh paling sedikit dua pemain.');
      if (s.votes[p.id] === cmd.for) return no('Suaramu sudah untuk calon ini.');
      return yes(() => {
        s.votes[p.id] = cmd.for;
        const all = Object.values(s.votes), mine = all.filter((v) => v === cmd.for).length;
        if (all.length >= 2 && mine * 2 > all.length) {
          s.votes = {};
          if (!s.players[cmd.for].leader) { for (const q of Object.values(s.players)) q.leader = q.id === cmd.for; news(w, `${s.players[cmd.for].name} terpilih memimpin kota.`, 'good'); }
        }
        w.emit({ type: 'players' });
      });
    }
    default: return no('Perintah tidak dikenali.');
  }
}

export const newPlayer = (id: Id, name: string, lead: boolean): Player => ({ id, name, leader: lead, career: null, xp: 0, rank: 0, reputation: 50, followers: 0, businesses: [], used: {}, earned: 0 });
function join(w: World, cmd: Extract<Command, { t: 'join' }>, by: Id): Plan {
  const { s } = w;
  if (!isKey(cmd.id) || cmd.id !== by) return no('Pemain tidak sah.');
  const name = cleanName(cmd.name, 24) || 'Warga', old = Object.hasOwn(s.players, by) ? s.players[by] : undefined;
  if (!old && Object.keys(s.players).length >= 64) return no('Kota ini sudah penuh.');
  return yes(() => {
    if (old) old.name = name; else s.players[by] = newPlayer(by, name, !leader(w));
    w.emit({ type: 'players' });
  });
}

/* ------------------------------------------------------------------ profesi */
const fieldOf = (w: World, id: Id | null) => careerOf(id)?.field ?? w.s.custom.find((c) => c.id === id)?.field;
const ranks = (w: World, id: Id | null): number => careerOf(id)?.ranks.length ?? (w.s.custom.some((c) => c.id === id) ? 3 : 1);
function act(w: World, cmd: Extract<Command, { t: 'act' }>, p: Player): Plan {
  const { s } = w, a = isKey(cmd.action) ? ACTIONS.find((x) => x.id === cmd.action) : undefined;
  if (!a) return no('Tindakan tidak dikenal.');
  if (!p.career) return no('Pilih pekerjaan dulu.');
  if (fieldOf(w, p.career) !== a.field) return no('Tindakan ini milik bidang kerja lain.');
  if (p.rank < a.rank) return no(`Butuh jenjang ${careerOf(p.career)?.ranks[a.rank] ?? a.rank + 1}.`);
  const last = p.used[a.id], wait = last === undefined || last > s.minutes ? 0 : last + a.hours * 60 - s.minutes;
  if (wait > 0) return no(`Bisa dipakai lagi ${Math.ceil(wait / 60)} jam lagi.`);
  let b: Building | undefined;
  if (a.target) {
    if (cmd.building === undefined) return no('Pilih bangunan sasarannya dulu.');
    b = isInt(cmd.building, 1, 1e12) ? s.buildings.get(cmd.building) : undefined;
    const m = b && active(b);
    if (!b || !m || b.abandoned || !a.target.includes(m.category)) return no('Bangunan ini bukan sasaran yang cocok.');
  }
  const amount = Math.round((a.pay * (1 + p.rank * 0.25) * (a.field === 'influencer' ? 1 + Math.min(2, p.followers / 25_000) : 1)) / 500) * 500;
  return yes(() => {
    p.used[a.id] = s.minutes;
    p.xp += a.xp;
    p.reputation = clamp(p.reputation + (a.reputation ?? 0));
    p.followers = Math.max(0, p.followers + Math.round((a.followers ?? 0) * (1 + p.rank * 0.5)));
    if (a.effect) addTimed(w, `aksi_${a.id}`, a.effect, 24);
    const top = ranks(w, p.career) - 1;
    while (p.rank < top && p.xp >= RANK_XP[Math.min(p.rank + 1, RANK_XP.length - 1)]) { p.rank++; news(w, `${p.name} naik jenjang menjadi ${careerOf(p.career)?.ranks[p.rank] ?? `tingkat ${p.rank + 1}`}.`, 'good'); }
    if (amount > 0) { p.earned += amount; w.emit({ type: 'pay', player: p.id, amount, label: a.label }); }
    news(w, `${p.name}: ${a.label}.`, 'info', b);
    w.emit({ type: 'players' });
  }, { personal: -amount });
}

/* ------------------------------------------------------------------ membangun */
type Spend = (cost: number) => void;
/** Lengkapi jalur: pemanggil boleh memberi semua petak atau titik sudutnya saja. */
function cellsOf(path: unknown): [number, number][] | null {
  if (!Array.isArray(path) || path.length < 1 || path.length > MAP * 8) return null;
  const out: [number, number][] = [], seen = new Set<number>();
  const add = (x: number, z: number) => { const i = cellIndex(x, z); if (!seen.has(i)) { seen.add(i); out.push([x, z]); } };
  let at: [number, number] | null = null;
  for (const q of path as unknown[]) {
    if (!Array.isArray(q) || q.length !== 2 || !isInt(q[0], 0, MAP - 1) || !isInt(q[1], 0, MAP - 1)) return null;
    if (at) for (const k of [0, 1] as const) while (at[k] !== q[k]) { at[k] += Math.sign(q[k] - at[k]); add(at[0], at[1]); }
    else add(q[0], q[1]);
    at = [q[0], q[1]];
  }
  return out;
}
function road(w: World, cmd: Extract<Command, { t: 'road' }>, spend: Spend): Plan {
  const { s } = w, { terrain, road: grid, zone: zones } = s.grid, path = cellsOf(cmd.path), kind = cmd.kind;
  if (!path || !isInt(kind, 1, 3)) return no('Jalur jalan tidak sah.');
  let cost = 0, reason = '', n = 0;
  const cells = path.map(([x, z]) => {
    const i = cellIndex(x, z), t = terrain[i];
    if (t === TERRAIN.asal && z === HOME.road) return { x, z, ok: true };
    const why = !owned(s, x, z) ? 'Beli wilayahnya dulu.' : t === TERRAIN.asal ? 'Kampung asal tidak bisa diubah.' : t === TERRAIN.bukit ? 'Bukit terlalu curam untuk jalan.' : w.cover[i] ? 'Terhalang bangunan.' : '';
    if (why) { reason ||= why; return { x, z, ok: false }; }
    if (grid[i] < kind) { n++; const f = t === TERRAIN.air ? 5 : 1; cost += Math.round((ROAD_PRICE[kind] - ROAD_PRICE[grid[i]] * 0.6) * f); }
    return { x, z, ok: true };
  });
  if (reason) return no(reason, { cost, cells });
  if (!n) return no('Jalan di sini sudah ada.', { cells });
  const fresh = path.map(([x, z]) => cellIndex(x, z)).filter((i) => terrain[i] !== TERRAIN.asal && grid[i] < kind);
  if (s.grid.rail.some((v) => v & (RAIL.krl | RAIL.mrt))) {
    const after = grid.slice();
    for (const i of fresh) after[i] = kind;
    const bad = fresh.some((i) => s.grid.rail[i] & RAIL.krl && terrain[i] === TERRAIN.air) ? 'Jembatan rel tidak bisa dilewati jalan.' : railIssue({ road: after, rail: s.grid.rail }, s.buildings.values(), fresh);
    if (bad) return no(bad, { cost, cells: cells.map((c) => ({ ...c, ok: !(s.grid.rail[cellIndex(c.x, c.z)] & RAIL.krl) })) });
  }
  return yes(() => {
    for (const [x, z] of path) { const i = cellIndex(x, z); if (terrain[i] !== TERRAIN.asal && grid[i] < kind) { grid[i] = kind; zones[i] = 0; } }
    roadsChanged(w); touch(w); spend(cost); pruneHalte(w);
    w.emit({ type: 'roads' }); w.emit({ type: 'zones' });
  }, { cost, cells });
}
/** Halte yang jalannya berubah menjadi persimpangan atau hilang ikut dibongkar. */
function pruneHalte(w: World): void {
  const { rail: r } = w.s.grid;
  let n = 0;
  for (let i = 0; i < r.length; i++) if (r[i] & RAIL.halte && !halteFits(w.s.grid, i)) { r[i] &= ~RAIL.halte; n++; }
  if (n) railsChanged(w);
}
function railsChanged(w: World): void { if (!w.m.stale.includes('transit')) w.m.stale.push('transit'); w.emit({ type: 'rails' }); }
function rail(w: World, cmd: Extract<Command, { t: 'rail' }>, spend: Spend): Plan {
  const { s } = w, { terrain, road: roads, zone: zones, rail: grid } = s.grid, path = cellsOf(cmd.path), kind = cmd.kind;
  if (!path || !isInt(kind, 1, 2)) return no('Jalur rel tidak sah.');
  if (s.era < RAIL_ERA[kind]) return no(`Terbuka di era ${ERAS[RAIL_ERA[kind]]}.`);
  let cost = 0, reason = '';
  const fresh: number[] = [], cells = path.map(([x, z]) => {
    const i = cellIndex(x, z), t = terrain[i];
    if (grid[i] & kind) return { x, z, ok: true };
    const why = !owned(s, x, z) ? 'Beli wilayahnya dulu.' : t === TERRAIN.asal ? 'Kampung asal tidak bisa dilewati rel.' : t === TERRAIN.bukit ? 'Bukit terlalu curam untuk rel.' : w.cover[i] ? 'Terhalang bangunan.'
      : grid[i] & RAIL.halte ? 'Ada halte di jalur ini.' : kind === RAIL.krl && roads[i] && t === TERRAIN.air ? 'Rel tidak bisa memotong jembatan jalan.' : '';
    if (why) { reason ||= why; return { x, z, ok: false }; }
    fresh.push(i);
    cost += RAIL_PRICE[kind] * (t === TERRAIN.air ? 3 : 1);
    return { x, z, ok: true };
  });
  if (reason) return no(reason, { cost, cells });
  if (!fresh.length) return no('Rel di sini sudah ada.', { cells });
  const after = grid.slice();
  for (const i of fresh) after[i] |= kind;
  const bad = railIssue({ road: roads, rail: after }, s.buildings.values(), fresh);
  if (bad) return no(bad, { cost, cells: cells.map((c) => ({ ...c, ok: false })) });
  return yes(() => {
    for (const i of fresh) { grid[i] |= kind; zones[i] = 0; }
    w.version++; touch(w); spend(cost); railsChanged(w); w.emit({ type: 'zones' });
  }, { cost, cells });
}
/** Petak halte dalam jarak n petak menyusuri jalan lurus dari i. */
function halteNear(w: World, r: Uint8Array, i: number, n: number): boolean {
  for (let d = 0; d < 4; d++) for (let k = 1, j = i; k < n; k++) {
    const x = j % MAP, z = (j - x) / MAP;
    if ((d === 1 && x === MAP - 1) || (d === 3 && x === 0) || (d === 0 && z === MAP - 1) || (d === 2 && z === 0)) break;
    j += STEP[d];
    if (!w.s.grid.road[j]) break;
    if (r[j] & RAIL.halte) return true;
  }
  return false;
}
function halte(w: World, cmd: Extract<Command, { t: 'halte' }>, spend: Spend): Plan {
  const { s } = w, grid = s.grid.rail, path = cellsOf(cmd.path);
  if (!path || typeof cmd.on !== 'boolean') return no('Letak halte tidak sah.');
  const at = path.map(([x, z]) => cellIndex(x, z));
  if (!cmd.on) {
    const hit = at.filter((i) => grid[i] & RAIL.halte);
    if (!hit.length) return no('Tidak ada halte di sini.');
    return yes(() => { for (const i of hit) grid[i] &= ~RAIL.halte; w.version++; railsChanged(w); }, { cells: hit.map((i) => ({ x: i % MAP, z: Math.floor(i / MAP), ok: false })) });
  }
  if (s.era < 1) return no(`Halte terbuka di era ${ERAS[1]}.`);
  const after = grid.slice(), fresh: number[] = [];
  let reason = '';
  for (const i of at) {
    const x = i % MAP, z = (i - x) / MAP;
    const why = grid[i] & RAIL.halte ? 'Halte sudah ada di sini.' : !s.grid.road[i] ? 'Halte dipasang di tepi jalan.' : !halteFits(s.grid, i) ? 'Halte butuh jalan aspal atau raya yang lurus.' : !owned(s, x, z) ? 'Beli wilayahnya dulu.' : !onNet(w, x, z) ? 'Jalan ini belum tersambung.'
      : halteNear(w, after, i, at.length > 1 ? HALTE_GAP : HALTE_MIN) ? 'Terlalu dekat dengan halte lain.' : '';
    if (why) { reason ||= why; continue; }
    after[i] |= RAIL.halte; fresh.push(i);
  }
  const cells = (fresh.length ? fresh : at).map((i) => ({ x: i % MAP, z: Math.floor(i / MAP), ok: fresh.length > 0 }));
  if (!fresh.length) return no(reason, { cells });
  return yes(() => { for (const i of fresh) grid[i] |= RAIL.halte; w.version++; spend(fresh.length * HALTE_PRICE); railsChanged(w); }, { cost: fresh.length * HALTE_PRICE, cells });
}
function zone(w: World, cmd: Extract<Command, { t: 'zone' }>, spend: Spend): Plan {
  const { s } = w, { zone: zones } = s.grid, r = cmd.rect, z = cmd.zone;
  if (!isRect(r) || !(z === null || ZONES.includes(z))) return no('Area zona tidak sah.');
  if (z && ZONE_ERA[z] > s.era) return no(`Zona ini terbuka di era ${ERAS[ZONE_ERA[z]]}.`);
  const v = z ? ZONES.indexOf(z as ZoneId) + 1 : 0, cells: NonNullable<Check['cells']> = [], hit: number[] = [];
  for (let b = r.z0; b <= r.z1; b++) for (let a = r.x0; a <= r.x1; a++) {
    const ok = buildable(w, a, b), i = cellIndex(a, b);
    if (ok && zones[i] !== v) hit.push(i);
    cells.push({ x: a, z: b, ok });
  }
  if (!hit.length) return no(cells.some((c) => c.ok) ? 'Area ini sudah sesuai.' : 'Tidak ada petak kosong milik kota di area ini.', { cells });
  const cost = z ? hit.length * ZONE_PRICE : 0;
  return yes(() => { for (const i of hit) zones[i] = v; w.version++; spend(cost); w.emit({ type: 'zones' }); }, { cost, cells });
}
function place(w: World, cmd: Extract<Command, { t: 'place' }>, spend: Spend): Plan {
  const { s } = w, m = isKey(cmd.model) ? modelOf(cmd.model) : undefined, { x, z, rot } = cmd;
  if (!m || m.zone || m.category === 'asal') return no('Bangunan ini tidak bisa dibangun langsung.');
  if (!isInt(x, 0, MAP - 1) || !isInt(z, 0, MAP - 1) || !isInt(rot, 0, 3)) return no('Letak bangunan tidak sah.');
  const [bw, bd] = dims(m, rot), cells: NonNullable<Check['cells']> = [];
  let clear = true, mine = true;
  for (let b = z; b < z + bd; b++) for (let a = x; a < x + bw; a++) {
    if (!inMap(a, b)) { clear = false; continue; }
    const ok = buildable(w, a, b);
    if (!ok) { clear = false; if (!owned(s, a, b)) mine = false; }
    cells.push({ x: a, z: b, ok });
  }
  const x_ = { cost: m.cost, cells };
  if (m.era > s.era) return no(`Terbuka di era ${ERAS[m.era]}.`, x_);
  if (m.unique && hasModel(w, m.id)) return no(`${m.name} hanya boleh satu per kota.`, x_);
  if (!clear) return no(mine ? 'Lahan tidak kosong atau tidak datar.' : 'Beli wilayahnya dulu.', x_);
  if (![...frontCells(x, z, bw, bd, rot)].some(([a, b]) => onNet(w, a, b))) return no('Sisi muka harus menempel jalan yang tersambung.', x_);
  if (WATERSIDE.has(m.id) && !shore(w, x, z, bw, bd)) return no(`${m.name} harus menempel air.`, x_);
  return yes(() => {
    for (const c of cells) s.grid.zone[cellIndex(c.x, c.z)] = 0;
    spend(m.cost);
    addBuilding(w, m, x, z, rot, null);
    w.emit({ type: 'zones' });
  }, x_);
}
const shore = (w: World, x: number, z: number, bw: number, bd: number): boolean => {
  for (let r = 0; r < 4; r++) for (const [a, b] of frontCells(x, z, bw, bd, r)) if (inMap(a, b) && w.s.grid.terrain[cellIndex(a, b)] === TERRAIN.air) return true;
  return false;
};
function bulldoze(w: World, cmd: Extract<Command, { t: 'bulldoze' }>, spend: Spend): Plan {
  const { s } = w, { terrain, road: grid, zone: zones } = s.grid, r = cmd.rect;
  if (!isRect(r)) return no('Area gusur tidak sah.');
  const hit: Building[] = [], roads: number[] = [], rails: number[] = [], plots: number[] = [], cells: NonNullable<Check['cells']> = [], pay: { player: Id; amount: number; label: string }[] = [];
  let cost = 0, origin = false;
  for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) {
    const i = cellIndex(x, z), b = w.cover[i] ? s.buildings.get(w.cover[i]) : undefined;
    if (terrain[i] === TERRAIN.asal) { origin = true; cells.push({ x, z, ok: false }); continue; }
    if (b && !hit.includes(b)) hit.push(b);
    if (!b && grid[i]) roads.push(i);
    if (!b && s.grid.rail[i]) rails.push(i);
    if (!b && zones[i]) plots.push(i);
    cells.push({ x, z, ok: owned(s, x, z) });
  }
  for (const b of hit) {
    const m = modelOf(b.model)!;
    cost += b.abandoned ? 0 : Math.round(b.zone ? (1 + b.families * 2.5 + m.jobs * 0.6) * JT : m.cost * 0.04 + JT);
    if (b.owner) { const amount = priceOf(w, b, active(b) ?? m); cost += amount; pay.push({ player: b.owner, amount, label: `Ganti rugi ${m.name}` }); }
  }
  cost += roads.reduce((a, i) => a + (grid[i] === ROAD.tanah ? 0.2 : 0.8) * JT, 0) + rails.reduce((a, i) => a + (s.grid.rail[i] & RAIL.mrt ? 4 : 1) * JT, 0);
  if (!hit.length && !roads.length && !rails.length && !plots.length) return no(origin ? 'Kampung asal tidak bisa digusur.' : 'Tidak ada yang bisa digusur di sini.', { cells });
  return yes(() => {
    spend(cost);
    for (const b of hit) { for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) zones[cellIndex(x, z)] = 0; demolish(w, b); }
    for (const i of roads) grid[i] = ROAD.none;
    for (const i of rails) s.grid.rail[i] = 0;
    for (const i of plots) zones[i] = 0;
    for (const q of pay) w.emit({ type: 'pay', ...q });
    if (roads.length) { roadsChanged(w); w.emit({ type: 'roads' }); }
    if (rails.length) railsChanged(w);
    if (roads.length) pruneHalte(w);
    touch(w);
    w.emit({ type: 'zones' });
  }, { cost, cells });
}
