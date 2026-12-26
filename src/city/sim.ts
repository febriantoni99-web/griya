/**
 * Simulasi kota deterministik: langkah 5 menit game, RNG berbibit, dan perintah pemain.
 * Pekerjaan per jam dicicil ke 12 langkah menurut menit; warga dicicil menurut id dan `tick`. Jam (`state.minutes`) boleh
 * digeser dari luar dengan kelipatan 5, jadi tidak ada logika yang menganggap tick dan menit selalu seiring.
 */
import type { Id } from '../contracts';
import { modelOf, ORIGIN_MODEL } from './catalog';
import {
  CITY_STEP, cellIndex, HOME, inMap, REGIONS, ROAD, SERVICES, TERRAIN, ZONES,
  type Building, type Check, type Citizen, type CityEvent, type CitySave, type CitySim, type CityState, type OverlayId, type ServiceId, type ZoneId,
} from './types';
import { Hash, packField, packGrid, unpackField, unpackGrid } from './sim/codec';
import { newPlayer, plan } from './sim/commands';
import { bookHour, refreshBudget, refreshEffects, refreshStats, utilities } from './sim/economy';
import { congestion, coverage, landValue, pollution } from './sim/fields';
import { tickBuilding, tryGrow } from './sim/growth';
import { makeTerrain } from './sim/map';
import { activityAt, arrivals, settle, tickCitizen } from './sim/people';
import { checkEra, closeDay, expireEvents, refreshMissions, requirements, rollEvent, rollFire } from './sim/progress';
import { addBuilding, CELLS, DAY, EFFECTS_KEYS, FIELD_KEYS, newFields, newMemory, news, reindex, touch, TURNS, type Fields, type Memory, type World } from './sim/world';

/** Bagian simpanan di luar CityState; tanpa ini kota tetap bisa dimuat, hanya petanya dihitung ulang. */
export interface SavedInternal { memory: Memory; fields: Record<string, string> }
export type SavedCity = CitySave & { internal?: SavedInternal };

export const START_MINUTES = 6 * 60, START_TREASURY = 1_500_000_000;

function blankState(seed: number, name: string): CityState {
  const same = <K extends string>(keys: readonly K[], v: number) => Object.fromEntries(keys.map((k) => [k, v])) as Record<K, number>;
  return {
    schema: 1, name, seed, rng: (seed ^ 0x9e3779b9) >>> 0, nextId: 1, minutes: START_MINUTES, tick: 0,
    grid: { terrain: new Uint8Array(CELLS), road: new Uint8Array(CELLS), zone: new Uint8Array(CELLS), rail: new Uint8Array(CELLS) },
    regions: Array.from({ length: REGIONS * REGIONS }, () => false), buildings: new Map(), citizens: new Map(),
    era: 0, treasury: START_TREASURY, taxes: same<ZoneId>(ZONES, 9), funding: same<ServiceId>(SERVICES, 100),
    policies: [], projects: [], finished: [], loans: [], events: [], missions: [], players: { lokal: newPlayer('lokal', 'Pemain', true) }, custom: [], votes: {},
    stats: {
      population: 0, families: 0, workers: 0, jobs: 0, unemployed: 0, students: 0, happiness: 55, aman: 50, sehat: 50, didik: 30, bersih: 80, lancar: 100, wisata: 4,
      power: { made: 0, used: 0 }, water: { made: 0, used: 0 }, waste: { made: 0, capacity: 60 }, demand: same<ZoneId>(ZONES, 0),
    },
    budget: [], history: [], news: [],
  };
}
function makeWorld(s: CityState, emit: (e: CityEvent) => void): World {
  return {
    s, m: newMemory(s.minutes), f: newFields(), cover: new Int32Array(CELLS), roadNet: null, links: new Map(), nearWater: new Uint8Array(CELLS),
    residents: new Map(), staff: new Map(), figures: new Set(), turns: [], jobs: null, vacant: null, version: 0, emit,
  };
}
/** Hitung semua nilai berkala sekaligus; hanya untuk kota baru atau simpanan tanpa `internal`. */
function refreshAll(w: World): void {
  refreshEffects(w); utilities(w);
  for (const id of SERVICES) coverage(w, id);
  congestion(w); pollution(w); landValue(w); refreshStats(w); refreshBudget(w);
  w.m.stale = [];
}

/* ------------------------------------------------------------------ kota baru */
function found(w: World): void {
  const { s } = w, { grid } = s, seed = s.seed;
  grid.terrain.set(makeTerrain(seed));
  for (const i of [11, 12, 13]) s.regions[i] = true;
  const road = (x0: number, z0: number, x1: number, z1: number, kind: number) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) grid.road[cellIndex(x, z)] = Math.max(grid.road[cellIndex(x, z)], kind); };
  road(26, HOME.road, 54, HOME.road, ROAD.aspal);
  road(35, 35, 35, 45, ROAD.tanah); road(45, 35, 45, 45, ROAD.tanah); road(35, 45, 45, 45, ROAD.tanah); road(29, 36, 29, 39, ROAD.tanah); road(51, 41, 51, 44, ROAD.tanah);
  grid.road[cellIndex(35, HOME.road)] = grid.road[cellIndex(45, HOME.road)] = ROAD.aspal;
  reindex(w);
  const put = (id: string, x: number, z: number, rot: 0 | 1 | 2 | 3) => { const m = modelOf(id)!; return addBuilding(w, m, x, z, rot, m.zone ?? null, 1); };
  const origin = addBuilding(w, ORIGIN_MODEL, HOME.x0, HOME.z0, 0, null, 1);
  put('balai_desa', 46, 39, 0); put('menara_air', 34, 41, 2); put('genset_desa', 26, 41, 2);
  const homes = ([[34, 39, 0], [33, 39, 0], [32, 39, 0], [48, 39, 0], [49, 39, 0], [47, 41, 2], [48, 41, 2], [32, 41, 2]] as const).map(([x, z, r], k) => put(k % 3 === 1 ? 'warga_papan' : 'warga_bambu', x, z, r));
  put('sawah', 30, 37, 3); put('sawah', 30, 38, 3); put('sawah', 28, 37, 1); put('sawah', 52, 43, 3); put('kebun_sayur', 52, 42, 3); put('sawah', 50, 43, 1);
  put('ruko_2lt', 46, 41, 2); put('rumah_makan', 33, 41, 2);
  const zone = (id: ZoneId, x0: number, z0: number, x1: number, z1: number) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = cellIndex(x, z); if (!grid.road[i] && grid.terrain[i] === TERRAIN.darat) grid.zone[i] = ZONES.indexOf(id) + 1; } };
  zone('rumah', 51, 39, 54, 39); zone('rumah', 27, 39, 31, 39); zone('rumah', 52, 41, 54, 41); zone('niaga', 34, 42, 34, 44); zone('tani', 28, 36, 28, 38); zone('tani', 30, 36, 30, 38); zone('tani', 50, 42, 50, 44); zone('tani', 52, 42, 52, 44);
  for (const b of s.buildings.values()) if (b.zone) for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) grid.zone[cellIndex(x, z)] = ZONES.indexOf(b.zone) + 1;
  for (let k = 0; k < 10; k++) settle(w, origin, 'Lahir dan besar di kampung ini.');
  for (const b of homes) settle(w, b, 'Tinggal di kampung ini sejak lama.');
  refreshAll(w); refreshStats(w);
  refreshMissions(w);
  s.news.length = 0;
  news(w, `Warga ${s.name} menunjukmu sebagai Kepala Kampung. Bangun jalan, tentukan zona, dan warga akan membangun sendiri.`, 'good');
}
/** Keadaan awal sebuah kota. */
export function freshCity(seed = 1, name = 'Kampung Griya'): CityState {
  const w = makeWorld(blankState(seed >>> 0, name), () => undefined);
  found(w);
  return w.s;
}

/* ------------------------------------------------------------------ simulasi */
export function createCitySim(opts: { seed?: number; name?: string } = {}): CitySim {
  const listeners = new Set<(e: CityEvent) => void>(), emit = (e: CityEvent) => { for (const f of [...listeners]) f(e); };
  const w = makeWorld(blankState((opts.seed ?? 1) >>> 0, (opts.name ?? '').trim().slice(0, 40) || 'Kampung Griya'), emit), { s } = w;
  found(w);

  /** cicilan pekerjaan per jam */
  const HOURLY: (() => void)[] = [
    () => { bookHour(w); w.version++; emit({ type: 'hour' }); },
    // peta layanan yang berubah didahulukan; sisanya disegarkan bergiliran, satu tiap jam
    ...[0, 1, 2, 3].map((k) => () => { const id = w.m.stale.shift() ?? (k ? undefined : SERVICES[Math.floor(s.minutes / 60) % SERVICES.length]); if (id) coverage(w, id); }),
    () => { if (Math.floor(s.minutes / 60) % 2) pollution(w); else landValue(w); },
    () => { if (Math.floor(s.minutes / 60) % 2) congestion(w); },
    () => { expireEvents(w); refreshBudget(w); },
    () => { refreshEffects(w); utilities(w); },
    () => refreshStats(w),
    () => { refreshMissions(w); checkEra(w); rollEvent(w); rollFire(w); },
    () => arrivals(w),
  ];
  function once(): void {
    w.jobs = w.vacant = null;
    s.minutes += CITY_STEP; s.tick++;
    const slot = Math.floor(s.minutes / CITY_STEP) % 12, { tick } = s;
    HOURLY[slot]();
    for (const b of s.buildings.values()) if ((b.id + tick) % 12 === 0) tickBuilding(w, b);
    const tries = 1 + Math.floor(s.stats.population / 2000);
    for (let k = 0; k < tries; k++) tryGrow(w, ZONES[(tick + k) % ZONES.length]);
    for (const c of [...w.turns[(TURNS - (tick % TURNS)) % TURNS]]) if (s.citizens.has(c.id)) tickCitizen(w, c, (c.id + tick) % (TURNS * 3) === 0);
    if (Math.floor(s.minutes / DAY) > w.m.day) closeDay(w);
    w.jobs = w.vacant = null;
  }

  /* ---- lapisan peta ---- */
  const layers = new Map<OverlayId, { version: number; data: Uint8Array }>();
  function overlay(id: OverlayId): Uint8Array {
    if (id === 'zona') return s.grid.zone;
    if (id !== 'bahagia' && id !== 'listrik' && id !== 'air') return w.f[id] ?? new Uint8Array(CELLS);
    const old = layers.get(id);
    if (old?.version === w.version) return old.data;
    const data = new Uint8Array(CELLS);
    for (const b of s.buildings.values()) {
      const v = b.model === 'kampung_asal' ? 100 : id === 'listrik' ? (b.powered ? 100 : 1) : b.watered ? 100 : 1, h = Math.max(1, Math.round(b.happy));
      for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) data[cellIndex(x, z)] = id === 'bahagia' ? h : v;
    }
    layers.set(id, { version: w.version, data });
    return data;
  }

  function serialize(): SavedCity {
    const { grid, buildings, citizens, ...rest } = s;
    return structuredClone({
      ...rest,
      grid: { terrain: packGrid(grid.terrain), road: packGrid(grid.road), zone: packGrid(grid.zone), rail: packGrid(grid.rail) },
      buildings: [...buildings.values()], citizens: [...citizens.values()],
      internal: { memory: w.m, fields: Object.fromEntries(FIELD_KEYS.map((k) => [k, packField(w.f[k])])) },
    });
  }
  function load(save: CitySave): void {
    // baca semuanya dulu supaya simpanan rusak tidak meninggalkan keadaan setengah jadi
    const { grid, buildings, citizens, internal, ...rest } = structuredClone(save) as SavedCity;
    const terrain = unpackGrid(grid.terrain, CELLS, 3), road = unpackGrid(grid.road, CELLS, 3), zone = unpackGrid(grid.zone, CELLS, ZONES.length), rail = grid.rail === undefined ? new Uint8Array(CELLS) : unpackGrid(grid.rail, CELLS, 7);
    if (!terrain || !road || !zone || !rail) throw new Error('Petak kota rusak.');
    const fields = newFields();
    let whole = !!internal?.memory && !!internal.fields;
    if (whole) for (const k of FIELD_KEYS) { const a = unpackField(internal!.fields[k] ?? '', CELLS); if (a) fields[k] = a; else whole = false; }
    // objek state, grid, dan Map tetap sama; pendengar boleh menyimpan rujukannya
    s.grid.terrain.set(terrain); s.grid.road.set(road); s.grid.zone.set(zone); s.grid.rail.set(rail);
    s.buildings.clear(); s.citizens.clear();
    for (const b of buildings) s.buildings.set(b.id, b);
    for (const c of citizens) s.citizens.set(c.id, c);
    Object.assign(s, rest);
    w.f = fields as Fields;
    w.m = whole ? internal!.memory : newMemory(s.minutes);
    reindex(w);
    if (!whole) refreshAll(w);
    layers.clear(); touch(w);
    emit({ type: 'load' });
  }
  function hash(): number {
    const h = new Hash();
    h.int(s.seed).int(s.rng).int(s.nextId).num(s.minutes).int(s.tick).int(s.era).num(s.treasury).str(s.name);
    h.bytes(s.grid.terrain).bytes(s.grid.road).bytes(s.grid.zone).bytes(s.grid.rail);
    for (const r of s.regions) h.int(r ? 1 : 0);
    for (const b of s.buildings.values()) {
      h.int(b.id).str(b.model).int(b.x * 128 + b.z).int(b.w * 64 + b.d * 8 + b.rot).num(b.progress * 1000).int(b.level * 256 + b.variant).int(b.families).int(b.workers)
        .num(b.happy).int((b.powered ? 1 : 0) + (b.watered ? 2 : 0) + (b.abandoned ? 4 : 0)).int(b.strain).int(b.fire).str(b.owner ?? '').str(b.from ?? '');
    }
    for (const c of s.citizens.values()) h.int(c.id).int(c.seed).int(c.home).int(c.work).int(c.age * 8 + c.edu).num(c.happy).num(c.money).str(c.career ?? '');
    for (const z of ZONES) h.int(s.taxes[z]).int(s.stats.demand[z]).num(w.m.gap[z]);
    for (const v of SERVICES) h.int(s.funding[v]);
    for (const k of [...s.policies, ...s.finished]) h.str(k);
    for (const p of s.projects) h.str(p.id).int(p.daysLeft);
    for (const l of s.loans) h.int(l.id).num(l.left);
    for (const e of s.events) h.int(e.uid).str(e.id).int(e.resolved ? 1 : 0);
    for (const m of s.missions) h.str(m.id).int(m.progress).int((m.done ? 1 : 0) + (m.claimed ? 2 : 0));
    for (const id of Object.keys(s.players).sort()) { const p = s.players[id]; h.str(id).int(p.leader ? 1 : 0).str(p.career ?? '').num(p.xp).int(p.rank).num(p.reputation).num(p.followers).num(p.earned); for (const b of p.businesses) h.int(b); }
    for (const id of Object.keys(s.votes).sort()) h.str(id).str(s.votes[id]);
    for (const c of s.custom) h.str(c.id);
    const st = s.stats;
    h.num(st.happiness).int(st.aman).int(st.sehat).int(st.didik).int(st.bersih).int(st.lancar).int(st.wisata).num(st.power.made).num(st.power.used).num(st.water.used);
    for (const l of s.budget) h.str(l.id).num(l.amount);
    for (const k of FIELD_KEYS) h.bytes(w.f[k]);
    for (const k of EFFECTS_KEYS) h.num(w.m.eff[k]);
    for (const t of w.m.timed) h.str(t.id).num(t.until);
    for (const k of w.m.stale) h.str(k);
    return h.int(w.m.day).int(w.m.debt).int(w.m.left).done();
  }

  const bare = (c: Check & { run?: () => void }): Check => { const { run: _run, ...rest } = c; return rest; };
  return {
    get state() { return s; },
    step(steps = 1) { for (let k = 0; k < steps; k++) once(); },
    check: (cmd, player) => bare(plan(w, cmd, player)),
    apply(cmd, player: Id) {
      const c = plan(w, cmd, player);
      if (c.ok && c.run) { w.jobs = w.vacant = null; c.run(); w.jobs = w.vacant = null; }
      return bare(c);
    },
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    buildingAt: (x, z): Building | undefined => (Number.isInteger(x) && Number.isInteger(z) && inMap(x, z) ? s.buildings.get(w.cover[cellIndex(x, z)]) : undefined),
    overlay,
    activity: (c) => activityAt(s.minutes, c),
    people: (id) => [...new Set([...(w.residents.get(id) ?? []), ...(w.staff.get(id) ?? [])])].map((k) => s.citizens.get(k)).filter((c): c is Citizen => !!c),
    requirements: () => requirements(w),
    serialize, load, hash,
  };
}
