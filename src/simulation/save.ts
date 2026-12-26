/** Penyimpanan (IndexedDB atau memori) dan pembacaan berkas simpanan yang tidak dipercaya. */
import { KINDS, NEEDS, type HouseDoc, type Id, type SaveFile, type SimState } from '../contracts';
import { ACTIONS } from './actions';
import { parseCity } from '../city/citysave';
import { newRuntime, type Memory, type SavedSim } from './world';

export class SaveError extends Error { override name = 'SaveError'; }
const MAX_BYTES = 40_000_000;
export const SAVE_SCHEMA = 1;

/* ------------------------------------------------------------- validator kecil */
// Setiap pembaca mengembalikan salinan berisi kunci yang dikenal saja, atau melempar SaveError berisi lokasi masalah.
type Read<T> = (v: unknown, at: string) => T;
type Raw = Record<string, unknown>;
type Shape<T> = { [K in keyof T]-?: Read<T[K]> };
const bad = (at: string, what: string): never => { throw new SaveError(`Berkas simpanan rusak: ${at} ${what}.`); };
const raw: Read<Raw> = (v, at) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : bad(at, 'harus berupa objek'));

const num = (min = -1e6, max = 1e6): Read<number> => (v, at) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : bad(at, `harus angka antara ${min} dan ${max}`);
const int = (min: number, max: number): Read<number> => (v, at) => (Number.isInteger(v) ? num(min, max)(v, at) : bad(at, 'harus bilangan bulat'));
const str = (max = 120): Read<string> => (v, at) => (typeof v === 'string' && v.length <= max ? v : bad(at, `harus teks paling panjang ${max} huruf`));
const bool: Read<boolean> = (v, at) => (typeof v === 'boolean' ? v : bad(at, 'harus benar/salah'));
const oneOf = <T extends string | number>(...xs: T[]): Read<T> => (v, at) => (xs.includes(v as T) ? (v as T) : bad(at, 'berisi nilai yang tidak dikenal'));
const nullable = <T,>(r: Read<T>): Read<T | null> => (v, at) => (v === null || v === undefined ? null : r(v, at));
const opt = <T,>(r: Read<T>): Read<T | undefined> => (v, at) => (v === undefined || v === null ? undefined : r(v, at));
const list = <T,>(r: Read<T>, max = 5000, min = 0): Read<T[]> => (v, at) =>
  Array.isArray(v) && v.length <= max && v.length >= min ? v.map((x, i) => r(x, `${at}[${i}]`)) : bad(at, `harus daftar berisi ${min} sampai ${max} butir`);
const tuple = (n: number, r: Read<number>): Read<never> => (v, at) => (Array.isArray(v) && v.length === n ? (v.map((x, i) => r(x, `${at}[${i}]`)) as never) : bad(at, `harus ${n} angka`));
const badKey = (k: string) => k === '__proto__' || k === 'constructor' || k === 'prototype' || k.length > 120;
const dict = <T,>(r: Read<T>, max = 20000): Read<Record<string, T>> => (v, at) => {
  const o = raw(v, at), keys = Object.keys(o), out: Record<string, T> = {};
  if (keys.length > max) bad(at, 'terlalu banyak isi');
  for (const k of keys) { if (badKey(k)) bad(at, 'memuat nama yang tidak diizinkan'); out[k] = r(o[k], `${at}.${k}`); }
  return out;
};
const obj = <T extends object>(shape: Shape<T>): Read<T> => (v, at) => {
  const o = raw(v, at), out: Raw = {};
  for (const k of Object.keys(shape) as (keyof T & string)[]) {
    const x = shape[k](Object.hasOwn(o, k) ? o[k] : undefined, `${at}.${k}`);
    if (x !== undefined) out[k] = x;
  }
  return out as T;
};
/** Tabel entitas: kunci harus sama dengan id. */
const table = <T extends { id: Id }>(shape: Shape<T>, max?: number): Read<Record<Id, T>> => (v, at) => {
  const t = dict(obj(shape), max)(v, at);
  for (const k of Object.keys(t)) if (t[k].id !== k) bad(`${at}.${k}`, 'memiliki id yang tidak cocok');
  return t;
};

/* ------------------------------------------------------------- rumah */
const id = str(80), nid = nullable(id), coord = num(-1000, 1000), size = num(0, 1000), rot = num(-1e4, 1e4);
const vec2 = tuple(2, coord), vec3 = tuple(3, coord), poly = list<never>(vec2, 2000, 3);
type T<K extends (typeof KINDS)[number]> = Shape<HouseDoc[K][string]>;
const HOUSE: { [K in (typeof KINDS)[number]]: T<K> } = {
  levels: { id, index: int(-10, 50), name: str(), elevation: num(-100, 300), height: num(0.5, 50) },
  walls: { id, level: id, a: vec2, b: vec2, bulge: num(-50, 50), thickness: num(0.01, 5), height: num(0.01, 50), base: coord, kind: oneOf('wall', 'partition', 'fence'), matA: id, matB: id },
  openings: { id, wall: id, asset: nid, at: size, width: num(0.01, 50), height: num(0.01, 50), sill: num(-10, 50), flip: bool, mirror: bool },
  slabs: { id, level: id, kind: oneOf('foundation', 'floor', 'ceiling', 'deck', 'path', 'lawn', 'pool', 'water'), polygon: poly, holes: list(poly, 500), offset: coord, thickness: num(0, 20), mat: id, matSide: id },
  roofs: { id, level: id, type: oneOf('flat', 'shed', 'gable', 'hip', 'custom'), polygon: poly, offset: coord, pitch: num(-89, 89), overhang: num(0, 20), ridge: rot, heights: opt(list(coord, 2000)), mat: id, matUnder: id, thickness: num(0, 10) },
  stairs: { id, level: id, to: id, type: oneOf('straight', 'L', 'U', 'spiral'), pos: vec2, rot, width: num(0.1, 20), run: num(0.05, 3), turn: oneOf(1, -1), open: bool, mat: id, matSide: id, railing: bool },
  railings: { id, level: id, path: list<never>(vec2, 2000, 2), height: num(0, 20), style: oneOf('besi', 'kayu', 'kaca'), mat: id },
  columns: { id, level: id, pos: vec2, size: vec2, round: bool, height: num(0, 100), mat: id },
  beams: { id, level: id, a: vec2, b: vec2, width: num(0, 20), depth: num(0, 20), top: coord, mat: id },
  items: { id, asset: id, level: id, pos: vec3, rot, wall: opt(id), parent: opt(id), mats: opt(dict(id, 100)), on: opt(bool) },
  utilities: { id, level: id, kind: oneOf('listrik', 'air', 'drainase', 'sanitasi'), path: list<never>(vec3, 2000), from: nid, to: nid },
};

export function readHouse(v: unknown, at = 'rumah'): HouseDoc {
  const o = raw(v, at);
  oneOf(1)(o.schema, `${at}.schema`);
  const doc = {
    schema: 1, name: str()(o.name, `${at}.name`),
    lot: obj<HouseDoc['lot']>({ id, name: str(), width: num(1, 500), depth: num(1, 500), price: num(0, 1e13) })(o.lot, `${at}.lot`),
  } as HouseDoc;
  for (const k of KINDS) (doc as unknown as Raw)[k] = table(HOUSE[k] as Shape<{ id: Id }>)(o[k], `${at}.${k}`);
  if (!Object.keys(doc.levels).length) bad(`${at}.levels`, 'kosong');
  prune(doc);
  return doc;
}
/** Buang entitas yang merujuk ke sesuatu yang tidak ada, agar tidak merusak modul lain. */
function prune(doc: HouseDoc): void {
  const drop = <V,>(t: Record<Id, V>, keep: (e: V) => boolean) => { let n = 0; for (const k of Object.keys(t)) if (!keep(t[k])) { delete t[k]; n++; } return n; };
  const L = doc.levels;
  for (const k of KINDS) if (k !== 'levels' && k !== 'openings') drop(doc[k] as Record<Id, { level: Id }>, (e) => e.level in L);
  drop(doc.openings, (o) => o.wall in doc.walls);
  drop(doc.stairs, (s) => s.to in L);
  while (drop(doc.items, (i) => (!i.wall || i.wall in doc.walls) && (!i.parent || (i.parent !== i.id && i.parent in doc.items)))) { /* ulangi: anak dari yang baru dibuang */ }
  drop(doc.utilities, (u) => (!u.from || u.from in doc.items) && (!u.to || u.to in doc.items));
}

/* ------------------------------------------------------------- simulasi */
const minute = num(0, 1e8), pct = num(0, 100), money = num(-1e13, 1e13), count = num(0, 1e9);
type Char = SimState['characters'][string];
const action = obj<NonNullable<Char['current']>>({
  id, action: oneOf(...(Object.keys(ACTIONS) as (keyof typeof ACTIONS)[])), item: nid, point: nid, target: opt(id), auto: bool, label: str(),
});
const needs = obj<Char['needs']>(Object.fromEntries(NEEDS.map((n) => [n, pct])) as unknown as Shape<Char['needs']>);
const hex: Read<string> = (v, at) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : bad(at, 'harus warna heksadesimal'));
const goal = obj<{ pos: never; level: Id | null }>({ pos: vec3, level: nid });
const CHAR: Shape<Char> = {
  id, name: str(60), asset: id, age: num(0, 130), traits: list(str(40), 20),
  look: obj<Char['look']>({ skin: hex, hair: str(40), hairColor: hex, top: str(40), bottom: str(40), topColor: hex, bottomColor: hex }),
  needs, mood: pct, job: nid, pos: vec3, rot, level: nid, mode: oneOf('idle', 'walk', 'use', 'away'),
  current: nullable(action), progress: num(0, 1), queue: list(action, 50), autonomy: bool,
  schedule: list(obj<Char['schedule'][number]>({ hour: num(0, 24), activity: oneOf('tidur', 'kerja', 'bebas', 'makan', 'mandi') }), 48),
  skills: dict(num(0, 100), 50),
};
const SIM: Shape<SimState> = {
  schema: oneOf(1), minutes: minute, speed: oneOf(0, 1, 2, 3), money,
  weather: obj<SimState['weather']>({ kind: oneOf('cerah', 'berawan', 'mendung', 'gerimis', 'hujan', 'badai', 'kabut'), intensity: num(0, 1), until: minute, temperature: num(-50, 60) }),
  characters: table(CHAR, 50),
  relationships: list(obj<SimState['relationships'][number]>({ a: id, b: id, value: num(-100, 100), kind: oneOf('keluarga', 'teman', 'tetangga', 'pasangan') }), 2000),
  ledger: list(obj<SimState['ledger'][number]>({ day: count, hour: num(0, 24), label: str(200), amount: money, category: str(60) }), 5000),
  bills: list(obj<SimState['bills'][number]>({ id, label: str(200), amount: num(0, 1e13), dueDay: count }), 1000),
  utilities: obj<SimState['utilities']>({ powerOn: bool, waterOn: bool, wattsUsed: count, wattsMax: count, waterLitres: count }),
  house: obj<SimState['house']>({ value: money, comfort: num(), beauty: num(), function: num() }),
  notifications: list(obj<SimState['notifications'][number]>({ id, at: minute, text: str(400), tone: oneOf('info', 'good', 'bad') }), 1000),
};
const RUNTIME: Shape<Memory['rt'][string]> = {
  phase: oneOf('none', 'go', 'use'), elapsed: count, duration: count, goal: nullable(goal), tries: count, avoid: dict(num(0, 1e9), 5000), thinkAt: count, wait: count,
  food: pct, meal: pct, workDay: count, worked: count, unpaid: num(0, 1440), toiletAt: count, recent: list(oneOf(...(Object.keys(ACTIONS) as (keyof typeof ACTIONS)[])), 10),
};
const MEMORY: Shape<Memory> = {
  v: oneOf(1), rng: int(0, 2 ** 32 - 1), acc: num(0, 1), seq: int(0, 1e12), rt: dict(obj(RUNTIME), 50), kwh: count, litres: count, pantry: count,
  meals: obj<Memory['meals']>({ n: count, quality: pct, until: count }), dishes: count, laundry: count,
  cut: obj<Memory['cut']>({ listrik: bool, air: bool, internet: bool }), notices: dict(count, 5000),
  guest: nullable(obj<{ id: Id; leaveAt: number }>({ id, leaveAt: count })),
};

function readSim(v: unknown, at = 'simulasi'): SavedSim {
  const s: SavedSim = obj(SIM)(v, at), memory = (v as Raw).internal;
  for (const c of Object.values(s.characters)) if ((c.mode !== 'idle') !== !!c.current) { c.mode = 'idle'; c.current = null; c.progress = 0; }
  if (memory === undefined || memory === null) return s;
  const m = obj(MEMORY)(memory, `${at}.internal`);
  if (m.guest && !(m.guest.id in s.characters)) m.guest = null;
  for (const k of Object.keys(m.rt)) if (!(k in s.characters)) delete m.rt[k];
  for (const c of Object.values(s.characters)) {
    const r = (m.rt[c.id] ??= newRuntime(s.minutes));
    if (c.current && r.phase === 'none') { c.current = null; c.mode = 'idle'; c.progress = 0; }
  }
  s.internal = m;
  return s;
}

/* ------------------------------------------------------------- migrasi */
/** Kunci = versi asal; tiap langkah menaikkan satu versi. Bekerja pada data mentah sebelum validasi. */
const MIGRATIONS: Record<number, (f: Raw) => Raw> = {
  // 0 = simpanan prarilis tanpa nomor versi: bagian yang ditambahkan belakangan diisi nilai awal
  0: (f) => {
    const house = raw(f.house, 'rumah'), sim = raw(f.sim, 'simulasi');
    const tables = Object.fromEntries(KINDS.map((k) => [k, house[k] ?? {}]));
    return {
      ...f, schema: 1,
      house: { ...house, ...tables, schema: 1 },
      sim: {
        relationships: [], ledger: [], bills: [], notifications: [],
        utilities: { powerOn: false, waterOn: false, wattsUsed: 0, wattsMax: 0, waterLitres: 0 },
        house: { value: 0, comfort: 0, beauty: 0, function: 0 }, ...sim, schema: 1,
      },
    };
  },
};

export function parseSave(json: string | object): SaveFile {
  let v: unknown = json;
  if (typeof json === 'string') {
    if (json.length > MAX_BYTES) throw new SaveError('Berkas simpanan terlalu besar.');
    try { v = JSON.parse(json); } catch { throw new SaveError('Berkas ini bukan simpanan Griya: isinya bukan JSON yang sah.'); }
  }
  if (typeof v !== 'object' || v === null || (v as Raw).format !== 'griya-save') throw new SaveError('Berkas ini bukan simpanan Griya.');
  let f = v as Raw, schema = f.schema === undefined ? 0 : f.schema;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 0) throw new SaveError('Versi berkas simpanan tidak dikenal.');
  if (schema > SAVE_SCHEMA) throw new SaveError('Simpanan ini dibuat oleh versi Griya yang lebih baru. Perbarui game untuk membukanya.');
  while ((schema as number) < SAVE_SCHEMA) { f = MIGRATIONS[schema as number](f); schema = (schema as number) + 1; }
  const thumb = f.thumbnail;
  const savedAt = str(40)(f.savedAt, 'savedAt');
  if (Number.isNaN(Date.parse(savedAt))) bad('savedAt', 'bukan tanggal yang sah');
  return {
    format: 'griya-save', schema: 1, id: id(f.id, 'id'), name: str(200)(f.name, 'name'), savedAt,
    // gambar mini hanya hiasan: dibuang bila bukan data gambar
    ...(typeof thumb === 'string' && thumb.length < 3_000_000 && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(thumb) ? { thumbnail: thumb } : {}),
    house: readHouse(f.house), sim: readSim(f.sim),
    ...(f.city === undefined || f.city === null ? {} : { city: parseCity(f.city) }),
  };
}

/* ------------------------------------------------------------- penyimpanan */
export type SaveInfo = Pick<SaveFile, 'id' | 'name' | 'savedAt' | 'thumbnail'>;
export interface SaveStore {
  put(save: SaveFile): Promise<void>;
  /** undefined bila tidak ada; melempar SaveError bila isinya rusak */
  get(id: Id): Promise<SaveFile | undefined>;
  /** terbaru lebih dulu */
  list(): Promise<SaveInfo[]>;
  remove(id: Id): Promise<void>;
}
/** Adaptor: isi dan ringkasan harus ditulis bersama atau tidak sama sekali. */
export interface SaveAdapter {
  write(info: SaveInfo, body: string): Promise<void>;
  read(id: Id): Promise<string | undefined>;
  infos(): Promise<SaveInfo[]>;
  erase(id: Id): Promise<void>;
}

export function memoryAdapter(): SaveAdapter {
  const data = new Map<Id, { info: SaveInfo; body: string }>();
  return {
    async write(info, body) { data.set(info.id, { info: { ...info }, body }); },
    async read(k) { return data.get(k)?.body; },
    async infos() { return [...data.values()].map((d) => ({ ...d.info })); },
    async erase(k) { data.delete(k); },
  };
}

export function indexedDbAdapter(factory: IDBFactory, name = 'griya'): SaveAdapter {
  const explain = (e: DOMException | null | undefined): SaveError => new SaveError(
    e?.name === 'QuotaExceededError' ? 'Ruang penyimpanan peramban penuh. Hapus simpanan lama atau ekspor ke berkas.' : `Penyimpanan peramban gagal${e?.message ? `: ${e.message}` : '.'}`);
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => (opening ??= new Promise<IDBDatabase>((ok, fail) => {
    const r = factory.open(name, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('body'); r.result.createObjectStore('info', { keyPath: 'id' }); };
    r.onsuccess = () => {
      // tab lain meminta peningkatan versi atau peramban menutup koneksi: buka ulang saat dibutuhkan
      r.result.onversionchange = () => { r.result.close(); opening = null; };
      r.result.onclose = () => { opening = null; };
      ok(r.result);
    };
    r.onerror = () => { opening = null; fail(explain(r.error)); };
    r.onblocked = () => { opening = null; fail(new SaveError('Penyimpanan sedang dipakai tab Griya lain. Tutup tab itu lalu coba lagi.')); };
  }));
  async function run<R>(mode: IDBTransactionMode, fn: (body: IDBObjectStore, info: IDBObjectStore) => IDBRequest<R> | void): Promise<R | undefined> {
    const db = await open();
    return new Promise((ok, fail) => {
      const tx = db.transaction(['body', 'info'], mode);
      const req = fn(tx.objectStore('body'), tx.objectStore('info'));
      tx.oncomplete = () => ok(req ? req.result : undefined);   // baru dianggap tersimpan setelah transaksi selesai
      tx.onabort = () => fail(explain(tx.error));
    });
  }
  return {
    async write(info, body) { await run('readwrite', (b, i) => { b.put(body, info.id); i.put(info); }); },
    read: (k) => run<string | undefined>('readonly', (b) => b.get(k)),
    async infos() { return (await run<SaveInfo[]>('readonly', (_b, i) => i.getAll())) ?? []; },
    async erase(k) { await run('readwrite', (b, i) => { b.delete(k); i.delete(k); }); },
  };
}

export function createSaveStore(adapter: SaveAdapter = typeof indexedDB === 'undefined' ? memoryAdapter() : indexedDbAdapter(indexedDB)): SaveStore {
  return {
    async put(save) {
      const { id: key, name, savedAt, thumbnail } = save;
      await adapter.write({ id: key, name, savedAt, ...(thumbnail ? { thumbnail } : {}) }, JSON.stringify(save));
    },
    async get(k) { const body = await adapter.read(k); return body === undefined ? undefined : parseSave(body); },
    async list() { return (await adapter.infos()).sort((a, b) => b.savedAt.localeCompare(a.savedAt)); },
    remove: (k) => adapter.erase(k),
  };
}
