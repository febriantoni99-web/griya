/**
 * Pembacaan simpanan kota yang tidak dipercaya (berkas pemain dan kiriman jaringan).
 * Hasilnya salinan berisi bidang yang dikenal saja. Simpanan sah kembali persis sama, termasuk `internal`.
 */
import { careerOf } from './careers';
import { modelOf } from './catalog';
import { eventOf } from './data/events';
import { missionOf } from './data/missions';
import { policyOf } from './data/policies';
import { projectOf } from './data/projects';
import { unpackField, unpackGrid } from './sim/codec';
import { cleanName, isKey } from './sim/commands';
import { MAX_CITIZENS } from './sim/people';
import { CELLS, dims, FIELD_KEYS, type Memory } from './sim/world';
import type { SavedCity, SavedInternal } from './sim';
import {
  cellIndex, EFFECTS, FIELDS, HOME, inMap, REGIONS, SERVICES, TERRAIN, ZONES,
  type Building, type Citizen, type CityEffect, type CityStats, type CustomCareer, type Player,
} from './types';

export class CitySaveError extends Error { override name = 'CitySaveError'; }
type Read<T> = (v: unknown, at: string) => T;
type Raw = Record<string, unknown>;
type Shape<T> = { [K in keyof T]-?: Read<T[K]> };
const bad = (at: string, what: string): never => { throw new CitySaveError(`Simpanan kota rusak: ${at} ${what}.`); };
const raw: Read<Raw> = (v, at) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : bad(at, 'harus berupa objek'));
const num = (min: number, max: number): Read<number> => (v, at) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : bad(at, `harus angka antara ${min} dan ${max}`));
const int = (min: number, max: number): Read<number> => (v, at) => (Number.isInteger(v) ? num(min, max)(v, at) : bad(at, 'harus bilangan bulat'));
const str = (max: number): Read<string> => (v, at) => (typeof v === 'string' && v.length <= max ? v : bad(at, `harus teks paling panjang ${max} huruf`));
const bool: Read<boolean> = (v, at) => (typeof v === 'boolean' ? v : bad(at, 'harus benar/salah'));
const oneOf = <T extends string | number | null>(...xs: readonly T[]): Read<T> => (v, at) => (xs.includes(v as T) ? (v as T) : bad(at, 'berisi nilai yang tidak dikenal'));
const opt = <T,>(r: Read<T>): Read<T | undefined> => (v, at) => (v === undefined || v === null ? undefined : r(v, at));
const key: Read<string> = (v, at) => (isKey(v) ? v : bad(at, 'bukan id yang sah'));
const known = (has: (id: string) => unknown): Read<string> => (v, at) => (isKey(v) && has(v) ? v : bad(at, 'merujuk isi yang tidak dikenal'));
const list = <T,>(r: Read<T>, max: number, min = 0): Read<T[]> => (v, at) =>
  (Array.isArray(v) && v.length <= max && v.length >= min ? v.map((x, i) => r(x, `${at}[${i}]`)) : bad(at, `harus daftar berisi ${min} sampai ${max} butir`));
const obj = <T extends object>(shape: Shape<T>): Read<T> => (v, at) => {
  const o = raw(v, at), out: Raw = {};
  for (const k of Object.keys(shape) as (keyof T & string)[]) { const x = shape[k](Object.hasOwn(o, k) ? o[k] : undefined, `${at}.${k}`); if (x !== undefined) out[k] = x; }
  return out as T;
};
const dict = <T,>(r: Read<T>, max: number): Read<Record<string, T>> => (v, at) => {
  const o = raw(v, at), keys = Object.keys(o), out: Record<string, T> = {};
  if (keys.length > max) bad(at, 'terlalu banyak isi');
  for (const k of keys) { if (!isKey(k)) bad(at, 'memuat nama yang tidak diizinkan'); out[k] = r(o[k], `${at}.${k}`); }
  return out;
};
const each = <K extends string, T>(keys: readonly K[], r: Read<T>): Read<Record<K, T>> => obj(Object.fromEntries(keys.map((k) => [k, r])) as unknown as Shape<Record<K, T>>);
const unique = (ids: readonly (string | number)[], at: string): void => { if (new Set(ids).size !== ids.length) bad(at, 'memuat isi ganda'); };

const pct = num(0, 100), id = int(1, 1e12), ref = int(0, 1e12), minute = num(0, 1e9), money = num(-1e15, 1e15), count = num(0, 1e12);
const cell = int(0, 79), flow = obj<{ made: number; used: number }>({ made: count, used: count });

const BUILDING: Shape<Building> = {
  id, model: known(modelOf), x: cell, z: cell, w: int(1, 9), d: int(1, 9), rot: oneOf(0, 1, 2, 3), zone: oneOf(...ZONES, null), level: int(1, 5), progress: num(0, 1), from: opt(known(modelOf)),
  variant: int(0, 255), families: int(0, 6000), workers: int(0, 6000), happy: pct, powered: bool, watered: bool, strain: num(0, 1000), abandoned: bool, fire: int(0, 100), owner: opt(key), builtDay: int(0, 1e7),
};
const career = known(careerOf);
const CITIZEN: Shape<Citizen> = {
  id, seed: int(0, 2 ** 32 - 1), name: str(60), female: bool, age: num(0, 130), home: ref, work: ref, career: (v, at) => (v === null ? null : career(v, at)), edu: oneOf(0, 1, 2, 3),
  happy: pct, money: num(-1e10, 1e11), figure: opt(key), note: str(200),
};
const PLAYER: Shape<Player> = {
  id: key, name: str(60), leader: bool, career: (v, at) => (v === null ? null : key(v, at)), xp: count, rank: int(0, 10), reputation: pct, followers: count, businesses: list(id, 50),
  used: dict(minute, 400), earned: count,
};
const CUSTOM: Shape<CustomCareer> = { id: key, name: str(60), field: oneOf(...FIELDS), salary: num(0, 1e8), start: num(0, 24), end: num(0, 24), atHome: bool, by: key };
const STATS: Shape<CityStats> = {
  population: count, families: count, workers: count, jobs: count, unemployed: count, students: count, happiness: pct, aman: pct, sehat: pct, didik: pct, bersih: pct, lancar: pct, wisata: pct,
  power: flow, water: flow, waste: obj<CityStats['waste']>({ made: count, capacity: count }), demand: each(ZONES, num(-100, 100)),
};
const effect: Read<Partial<Record<CityEffect, number>>> = (v, at) => {
  const o = dict(num(-1000, 1000), 20)(v, at);
  for (const k of Object.keys(o)) if (!EFFECTS.includes(k as CityEffect)) bad(at, 'memuat dampak yang tidak dikenal');
  return o;
};
const MEMORY: Shape<Memory> = {
  v: oneOf(1), day: int(0, 1e7), debt: int(0, 1000), helps: int(0, 1e6), gap: each(ZONES, num(-1e6, 1e6)), eff: each(EFFECTS, num(-1e4, 1e4)),
  timed: list(obj<Memory['timed'][number]>({ id: key, until: minute, effect }), 5000), recent: list(known(eventOf), 20), left: int(0, 1e6), stale: list(oneOf(...SERVICES), 8),
};
const gridText = (max: number): Read<string> => (v, at) => { const t = str(CELLS * 2)(v, at); return unpackGrid(t, CELLS, max) ? t : bad(at, 'bukan peta yang sah'); };
const fieldText: Read<string> = (v, at) => { const t = str(CELLS * 3)(v, at); return unpackField(t, CELLS) ? t : bad(at, 'bukan peta yang sah'); };

const CITY: Shape<Omit<SavedCity, 'internal'>> = {
  schema: oneOf(1), name: str(80), seed: int(0, 2 ** 32 - 1), rng: int(0, 2 ** 32 - 1), nextId: id, minutes: (v, at) => { const m = int(0, 1e9)(v, at); return m % 5 ? bad(at, 'harus kelipatan 5') : m; }, tick: int(0, 1e9),
  grid: obj({ terrain: gridText(3), road: gridText(3), zone: gridText(ZONES.length), rail: opt(gridText(7)) }) as Read<SavedCity['grid']>,
  regions: list(bool, REGIONS * REGIONS, REGIONS * REGIONS), buildings: list(obj(BUILDING), CELLS, 1), citizens: list(obj(CITIZEN), MAX_CITIZENS + 100),
  era: oneOf(0, 1, 2, 3, 4), treasury: money, taxes: each(ZONES, int(0, 25)), funding: each(SERVICES, int(50, 150)),
  policies: list(known(policyOf), 50), projects: list(obj({ id: known(projectOf), daysLeft: int(0, 1000) }), 10), finished: list(known(projectOf), 100),
  loans: list(obj({ id, left: count, daily: count }), 20),
  events: list(obj({ uid: id, id: known(eventOf), at: minute, until: minute, building: opt(id), resolved: opt(str(300)) }), 50) as Read<SavedCity['events']>,
  missions: list(obj({ id: known(missionOf), progress: count, goal: count, done: bool, claimed: bool }), 200),
  players: dict(obj(PLAYER), 64), custom: list(obj(CUSTOM), 60), votes: dict(key, 64),
  stats: obj(STATS), budget: list(obj({ id: str(40), label: str(80), amount: money }), 60), history: list(obj({ day: int(0, 1e7), population: count, treasury: money, happiness: pct }), 120),
  news: list(obj({ id, at: minute, text: str(500), tone: oneOf('info', 'good', 'bad'), x: opt(num(0, 80)), z: opt(num(0, 80)) }), 80) as Read<SavedCity['news']>,
};

export function parseCity(v: unknown): SavedCity {
  const c = obj(CITY)(v, 'kota') as SavedCity;
  if (!c.name.trim() || cleanName(c.name, 80) !== c.name) c.name = cleanName(c.name, 40) || 'Kota';
  check(c);
  const extra = (v as Raw).internal;
  if (extra !== undefined && extra !== null) {
    c.internal = obj<SavedInternal>({ memory: obj(MEMORY), fields: each(FIELD_KEYS, fieldText) })(extra, 'kota.internal');
  }
  return c;
}

/** Aturan antar bagian: rujukan, tapak, dan tumpang tindih. */
function check(c: SavedCity): void {
  const terrain = unpackGrid(c.grid.terrain, CELLS, 3)!, road = unpackGrid(c.grid.road, CELLS, 3)!, rail = c.grid.rail === undefined ? new Uint8Array(CELLS) : unpackGrid(c.grid.rail, CELLS, 7)!, taken = new Uint8Array(CELLS);
  for (let z = HOME.z0; z <= HOME.z1; z++) for (let x = HOME.x0; x <= HOME.x1; x++) if (terrain[cellIndex(x, z)] !== TERRAIN.asal) bad('kota.grid.terrain', 'tidak memuat kampung asal');
  let top = 0, origin = 0;
  const rising = (ids: number[], at: string) => { for (let i = 1; i < ids.length; i++) if (ids[i] <= ids[i - 1]) bad(at, 'tidak urut'); if (ids.length) top = Math.max(top, ids[ids.length - 1]); };
  rising(c.buildings.map((b) => b.id), 'kota.buildings');
  rising(c.citizens.map((b) => b.id), 'kota.citizens');
  const byId = new Map(c.buildings.map((b) => [b.id, b]));
  c.buildings.forEach((b, i) => {
    const at = `kota.buildings[${i}]`, m = modelOf(b.model)!, [w, d] = dims(m, b.rot);
    if (w !== b.w || d !== b.d || (m.zone ?? null) !== b.zone) bad(at, 'tidak cocok dengan modelnya');
    if (b.from) { const o = modelOf(b.from)!; if (o.w !== m.w || o.d !== m.d || o.zone !== m.zone) bad(at, 'berasal dari model yang tidak cocok'); }
    const asal = m.category === 'asal';
    if (asal) { origin++; if (b.x !== HOME.x0 || b.z !== HOME.z0) bad(at, 'bukan letak kampung asal'); }
    for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) {
      const k = inMap(x, z) ? cellIndex(x, z) : bad(at, 'keluar dari peta');
      if (taken[k] || (!asal && (road[k] || rail[k] || terrain[k] !== TERRAIN.darat))) bad(at, 'bertumpuk dengan isi lain');
      taken[k] = 1;
    }
    if (b.owner && !c.players[b.owner]?.businesses.includes(b.id)) bad(at, 'memiliki pemilik yang tidak dikenal');
  });
  if (origin !== 1) bad('kota.buildings', 'harus memuat satu kampung asal');
  const figures: string[] = [];
  c.citizens.forEach((p, i) => {
    if (!byId.has(p.home) || (p.work && !byId.has(p.work))) bad(`kota.citizens[${i}]`, 'merujuk bangunan yang tidak ada');
    if (p.figure) figures.push(p.figure);
  });
  unique(figures, 'kota.citizens');
  const ids = Object.keys(c.players);
  if (!ids.length) bad('kota.players', 'kosong');
  if (ids.filter((k) => c.players[k].leader).length !== 1) bad('kota.players', 'harus punya tepat satu pemimpin');
  for (const k of ids) {
    const p = c.players[k];
    if (p.id !== k) bad(`kota.players.${k}`, 'memiliki id yang tidak cocok');
    if (p.career && !careerOf(p.career) && !c.custom.some((x) => x.id === p.career)) bad(`kota.players.${k}`, 'memiliki pekerjaan yang tidak dikenal');
    unique(p.businesses, `kota.players.${k}`);
    for (const b of p.businesses) if (byId.get(b)?.owner !== k) bad(`kota.players.${k}`, 'memiliki usaha yang tidak cocok');
  }
  for (const [a, b] of Object.entries(c.votes)) if (!Object.hasOwn(c.players, a) || !Object.hasOwn(c.players, b)) bad('kota.votes', 'merujuk pemain yang tidak ada');
  unique([...c.policies, '|', ...c.finished, ...c.projects.map((p) => p.id)], 'kota.policies');
  unique(c.missions.map((m) => m.id), 'kota.missions');
  unique(c.custom.map((m) => m.id), 'kota.custom');
  for (const x of [...c.loans.map((l) => l.id), ...c.events.map((e) => e.uid), ...c.news.map((n) => n.id)]) top = Math.max(top, x);
  if (c.nextId <= top) bad('kota.nextId', 'terlalu kecil');
}
