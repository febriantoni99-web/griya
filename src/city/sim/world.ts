/**
 * Wadah simulasi kota: keadaan (CityState), ingatan tambahan (Memory), dan indeks turunan.
 * Aturan: nilai yang dihitung berkala HARUS ada di `s`, `m`, atau `f` supaya ikut tersimpan. Yang lain harus bisa
 * dihitung ulang persis sama dari ketiganya, kalau tidak dua klien akan menyimpang setelah serialize/load.
 */
import type { Id } from '../../contracts';
import { nextRandom } from '../../simulation/time';
import { modelOf } from '../catalog';
import {
  cellIndex, EFFECTS, HOME, inMap, MAP, REGION, REGIONS, SERVICES, TERRAIN, ZONES,
  type Building, type Citizen, type CityEffect, type CityEvent, type CityNews, type CityState, type Model, type ServiceId, type ZoneId,
} from '../types';

export const CELLS = MAP * MAP, DAY = 1440, TURNS = 96;
export const EFFECTS_KEYS = EFFECTS;
export const FIELD_KEYS = [...SERVICES, 'nilai', 'polusi', 'macet'] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];
export type Effects = Partial<Record<CityEffect, number>>;
export interface Timed { id: Id; until: number; effect: Effects }
/** Ingatan yang tidak ada di CityState tetapi ikut disimpan sebagai `internal`. */
export interface Memory {
  v: 1;
  day: number;                       // hari terakhir yang sudah ditutup bukunya
  debt: number;                      // hari berturut-turut kas di bawah nol
  helps: number;
  gap: Record<ZoneId, number>;       // kekurangan keluarga atau lapangan kerja per zona
  eff: Record<CityEffect, number>;   // jumlah seluruh dampak kota
  timed: Timed[];
  recent: Id[];                      // peristiwa terakhir, supaya tidak berulang
  left: number;                      // warga yang pindah hari ini
  stale: ServiceId[];                // layanan yang petanya harus segera dihitung ulang
}
export type Fields = Record<FieldKey, Uint8Array>;

export interface World {
  s: CityState; m: Memory; f: Fields;
  /* ---- turunan ---- */
  cover: Int32Array;                 // id bangunan per petak
  roadNet: Uint8Array | null;        // 1 = jalan yang tersambung ke jalan utama
  links: Map<number, boolean>;       // bangunan yang tersambung, dikosongkan saat jalan berubah
  nearWater: Uint8Array;
  residents: Map<number, number[]>; staff: Map<number, number[]>;
  figures: Set<Id>;
  /** warga per giliran (id % TURNS), supaya tiap langkah hanya menyentuh yang mendapat giliran */
  turns: Citizen[][];
  /** lowongan kerja dan rumah kosong, dihitung malas sekali per langkah */
  jobs: Building[] | null; vacant: Building[] | null;
  version: number;
  emit(e: CityEvent): void;
}

export const zeroEffects = (): Record<CityEffect, number> => Object.fromEntries(EFFECTS.map((e) => [e, 0])) as Record<CityEffect, number>;
export const newMemory = (minutes: number): Memory => ({
  v: 1, day: Math.floor(minutes / DAY), debt: 0, helps: 0,
  gap: Object.fromEntries(ZONES.map((z) => [z, 0])) as Record<ZoneId, number>, eff: zeroEffects(), timed: [], recent: [], left: 0, stale: [],
});
export const newFields = (): Fields => Object.fromEntries(FIELD_KEYS.map((k) => [k, new Uint8Array(CELLS)])) as Fields;

export const rnd = (w: { s: CityState }): number => nextRandom(w.s);
export const pick = <T,>(w: { s: CityState }, list: readonly T[]): T => list[Math.floor(rnd(w) * list.length)];
export const clamp = (v: number, lo = 0, hi = 100): number => (v < lo ? lo : v > hi ? hi : v);
/** bilangan tetap 0..99 dari id, untuk pembagian yang adil tetapi tidak berubah-ubah */
export const share = (id: number): number => (Math.imul(id, 2654435761) >>> 0) % 100;
/** satu keluarga berbagi angka ini; tiga bit terakhir seed = urutan anggota */
export const familyOf = (c: Pick<Citizen, 'seed'>): number => c.seed >>> 3;

/* ------------------------------------------------------------------ petak */
export const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;    // urutan sama dengan rot
export const inHome = (x: number, z: number): boolean => x >= HOME.x0 && x <= HOME.x1 && z >= HOME.z0 && z <= HOME.z1;
export const regionOf = (x: number, z: number): number => Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION);
export const owned = (s: CityState, x: number, z: number): boolean => s.regions[regionOf(x, z)] === true;
export const dims = (m: Pick<Model, 'w' | 'd'>, rot: number): [number, number] => (rot % 2 ? [m.d, m.w] : [m.w, m.d]);
/** petak kosong yang bisa ditempati bangunan */
export const buildable = (w: World, x: number, z: number): boolean => {
  if (!inMap(x, z)) return false;
  const i = cellIndex(x, z);
  return w.s.grid.terrain[i] === TERRAIN.darat && !w.s.grid.road[i] && !w.s.grid.rail[i] && !w.cover[i] && owned(w.s, x, z);
};
/** petak-petak tepat di depan muka bangunan */
export function* frontCells(x: number, z: number, w: number, d: number, rot: number): Generator<[number, number]> {
  if (rot === 0 || rot === 2) for (let k = 0; k < w; k++) yield [x + k, rot === 0 ? z + d : z - 1];
  else for (let k = 0; k < d; k++) yield [rot === 1 ? x + w : x - 1, z + k];
}

export function roadNet(w: World): Uint8Array {
  if (w.roadNet) return w.roadNet;
  const { road } = w.s.grid, net = new Uint8Array(CELLS), queue: number[] = [];
  for (let x = HOME.x0; x <= HOME.x1; x++) { const i = cellIndex(x, HOME.road); net[i] = 1; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % MAP, z = (i - x) / MAP;
    for (const [dx, dz] of DIRS) {
      if (!inMap(x + dx, z + dz)) continue;
      const j = cellIndex(x + dx, z + dz);
      if (road[j] && !net[j]) { net[j] = 1; queue.push(j); }
    }
  }
  return (w.roadNet = net);
}
export const onNet = (w: World, x: number, z: number): boolean => inMap(x, z) && roadNet(w)[cellIndex(x, z)] === 1;
export const roadsChanged = (w: World): void => { w.roadNet = null; w.links.clear(); };
export function connected(w: World, b: Building): boolean {
  let v = w.links.get(b.id);
  if (v === undefined) w.links.set(b.id, (v = touchesNet(w, b)));
  return v;
}
function touchesNet(w: World, b: Building): boolean {
  if (b.model === 'kampung_asal') return true;
  for (let k = 0; k < b.w; k++) if (onNet(w, b.x + k, b.z - 1) || onNet(w, b.x + k, b.z + b.d)) return true;
  for (let k = 0; k < b.d; k++) if (onNet(w, b.x - 1, b.z + k) || onNet(w, b.x + b.w, b.z + k)) return true;
  return false;
}

/* ------------------------------------------------------------------ bangunan */
/** model yang sedang berfungsi: bangunan lama tetap dipakai selama dinaikkan tingkatnya */
export const active = (b: Building): Model | undefined => (b.progress >= 1 ? modelOf(b.model) : b.from ? modelOf(b.from) : undefined);
export const center = (b: Building): number => cellIndex(b.x + (b.w >> 1), b.z + (b.d >> 1));
export const cover = (w: World, b: Building, id: number): void => {
  for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) w.cover[cellIndex(x, z)] = id;
};
export function addBuilding(w: World, model: Model, x: number, z: number, rot: 0 | 1 | 2 | 3, zone: ZoneId | null, progress = 0): Building {
  const [bw, bd] = dims(model, rot);
  const b: Building = {
    id: w.s.nextId++, model: model.id, x, z, w: bw, d: bd, rot, zone, level: model.level, progress, variant: Math.floor(rnd(w) * 256),
    families: 0, workers: 0, happy: 55, powered: progress >= 1, watered: progress >= 1, strain: 0, abandoned: false, fire: 0, builtDay: Math.floor(w.s.minutes / DAY) + 1,
  };
  w.s.buildings.set(b.id, b);
  cover(w, b, b.id);
  touch(w);
  w.emit({ type: 'building', id: b.id });
  return b;
}
/** Hapus bangunan yang sudah kosong; pemindahan penghuni diurus people.ts. */
export function dropBuilding(w: World, b: Building): void {
  cover(w, b, 0);
  w.s.buildings.delete(b.id);
  w.residents.delete(b.id); w.staff.delete(b.id); w.links.delete(b.id);
  serviceChanged(w, b);
  if (b.owner) releaseOwner(w, b);
  touch(w);
  w.emit({ type: 'removed', id: b.id });
}
export function releaseOwner(w: World, b: Building): void {
  const p = b.owner ? w.s.players[b.owner] : undefined;
  delete b.owner;
  if (p) { p.businesses = p.businesses.filter((id) => id !== b.id); w.emit({ type: 'players' }); }
}
/** layanan bangunan ini mulai, berhenti, atau berubah kuat */
export function serviceChanged(w: World, b: Building): void {
  for (const v of modelOf(b.from ?? b.model)?.service ?? []) if (!w.m.stale.includes(v.id)) w.m.stale.push(v.id);
}
export const touch = (w: World): void => { w.jobs = w.vacant = null; w.version++; };

/* ------------------------------------------------------------------ penghuni */
// larik selalu urut id, sama dengan urutan yang dibangun ulang saat memuat
const insert = (map: Map<number, number[]>, key: number, id: number): void => {
  const list = map.get(key);
  if (!list) { map.set(key, [id]); return; }
  let i = list.length;
  while (i > 0 && list[i - 1] > id) i--;
  list.splice(i, 0, id);
};
const erase = (map: Map<number, number[]>, key: number, id: number): void => {
  const list = map.get(key), i = list ? list.indexOf(id) : -1;
  if (i >= 0) list!.splice(i, 1);
};
export function countFamilies(w: World, id: number): void {
  const b = w.s.buildings.get(id);
  if (!b) return;
  const seen = new Set<number>();
  for (const c of w.residents.get(id) ?? []) seen.add(familyOf(w.s.citizens.get(c)!));
  b.families = seen.size;
}
export function addCitizen(w: World, c: Citizen): void { w.s.citizens.set(c.id, c); w.turns[c.id % TURNS].push(c); }
export function dropCitizen(w: World, c: Citizen): void { w.s.citizens.delete(c.id); const l = w.turns[c.id % TURNS], i = l.indexOf(c); if (i >= 0) l.splice(i, 1); }
export function setHome(w: World, c: Citizen, id: number): void {
  if (c.home) erase(w.residents, c.home, c.id);
  c.home = id;
  if (id) insert(w.residents, id, c.id);
}
export function setWork(w: World, c: Citizen, id: number): void {
  if (c.work) { erase(w.staff, c.work, c.id); const b = w.s.buildings.get(c.work); if (b) b.workers = w.staff.get(c.work)?.length ?? 0; }
  c.work = id;
  if (id) { insert(w.staff, id, c.id); w.s.buildings.get(id)!.workers = w.staff.get(id)!.length; }
}

/** Bangun semua indeks turunan dari keadaan. */
export function reindex(w: World): void {
  const { s } = w;
  w.cover.fill(0); w.residents.clear(); w.staff.clear(); w.figures.clear();
  w.turns = Array.from({ length: TURNS }, () => []);
  roadsChanged(w);
  for (const b of s.buildings.values()) cover(w, b, b.id);
  for (const c of s.citizens.values()) {
    if (c.home) { const l = w.residents.get(c.home); if (l) l.push(c.id); else w.residents.set(c.home, [c.id]); }
    if (c.work) { const l = w.staff.get(c.work); if (l) l.push(c.id); else w.staff.set(c.work, [c.id]); }
    if (c.figure) w.figures.add(c.figure);
    w.turns[c.id % TURNS].push(c);
  }
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    let near = 0;
    for (let dz = -3; dz <= 3 && !near; dz++) for (let dx = -3; dx <= 3; dx++) if (inMap(x + dx, z + dz) && s.grid.terrain[cellIndex(x + dx, z + dz)] === TERRAIN.air) { near = 1; break; }
    w.nearWater[cellIndex(x, z)] = near;
  }
  touch(w);
}

/* ------------------------------------------------------------------ kabar */
export function news(w: World, text: string, tone: CityNews['tone'] = 'info', at?: { x: number; z: number }): void {
  const n: CityNews = { id: w.s.nextId++, at: w.s.minutes, text, tone, ...(at ? { x: at.x, z: at.z } : {}) };
  w.s.news.push(n);
  if (w.s.news.length > 80) w.s.news.splice(0, w.s.news.length - 80);
  w.emit({ type: 'news', news: n });
}
export const addTimed = (w: World, id: Id, effect: Effects, hours: number): void => { w.m.timed.push({ id, until: w.s.minutes + hours * 60, effect: { ...effect } }); };

/** Jumlah bangunan jadi per model dan kategori. */
export function tally(w: World): Map<string, number> {
  const n = new Map<string, number>(), add = (k: string) => n.set(k, (n.get(k) ?? 0) + 1);
  for (const b of w.s.buildings.values()) {
    const m = b.abandoned ? undefined : active(b);
    if (m) { add(m.id); add(m.category); }
  }
  return n;
}
