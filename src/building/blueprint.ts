/** Potongan rumah (salin/tempel), duplikasi, dan berkas blueprint. Berkas dianggap tidak tepercaya: semua isi diperiksa dan dibangun ulang. */
import {
  KINDS, type AssetLibrary, type BlueprintFile, type EntityMap, type Fragment, type HouseDoc, type Id, type Item, type Kind, type Level, type Vec2, type Vec3,
} from '../contracts';
import { add, closestOnWall, rotY, stairLayout, sub, wallPath } from './geometry';
import { newId, type Tx } from './store';

export interface Ref { kind: Kind; id: Id }
type Part = Exclude<Kind, 'levels'>;
const PARTS = KINDS.filter((k): k is Part => k !== 'levels');
const HALF_PI = Math.PI / 2;

/* ------------------------------------------------------------------ potongan */

function points(doc: HouseDoc, kind: Kind, id: Id): Vec2[] {
  switch (kind) {
    case 'walls': return wallPath(doc.walls[id]);
    case 'slabs': return doc.slabs[id].polygon;
    case 'roofs': return doc.roofs[id].polygon;
    case 'stairs': {
      const s = doc.stairs[id], a = doc.levels[s.level], b = doc.levels[s.to];
      return a && b ? stairLayout(s, a, b).footprint : [s.pos];
    }
    case 'railings': return doc.railings[id].path;
    case 'columns': return [doc.columns[id].pos];
    case 'beams': return [doc.beams[id].a, doc.beams[id].b];
    case 'items': return [[doc.items[id].pos[0], doc.items[id].pos[2]]];
    case 'utilities': return doc.utilities[id].path.map((p) => [p[0], p[2]]);
    default: return [];
  }
}

/**
 * Salin pilihan beserta turunannya: bukaan dan benda dinding ikut dindingnya, benda di atas meja ikut mejanya,
 * jalur utilitas ikut bila kedua ujungnya terpilih. Memilih lantai berarti memilih semua isinya.
 */
export function extractFragment(doc: HouseDoc, refs: Ref[], name = 'Potongan'): Fragment {
  const picked = Object.fromEntries(KINDS.map((k) => [k, new Set<Id>()])) as Record<Kind, Set<Id>>;
  for (const r of refs) if (doc[r.kind][r.id]) picked[r.kind].add(r.id);
  for (const k of PARTS) {
    if (k === 'openings') continue;
    for (const e of Object.values(doc[k])) if (picked.levels.has(e.level)) picked[k].add(e.id);
  }
  for (const o of Object.values(doc.openings)) if (picked.walls.has(o.wall)) picked.openings.add(o.id); else picked.openings.delete(o.id);
  for (const i of Object.values(doc.items)) if (i.wall && picked.walls.has(i.wall)) picked.items.add(i.id);
  for (let grown = true; grown;) {
    grown = false;
    for (const i of Object.values(doc.items)) if (i.parent && picked.items.has(i.parent) && !picked.items.has(i.id)) { picked.items.add(i.id); grown = true; }
  }
  for (const u of Object.values(doc.utilities)) {
    if ((u.from || u.to) && (!u.from || picked.items.has(u.from)) && (!u.to || picked.items.has(u.to))) picked.utilities.add(u.id);
  }

  let min: Vec2 = [Infinity, Infinity], max: Vec2 = [-Infinity, -Infinity];
  for (const k of PARTS) {
    for (const id of picked[k]) {
      const e = doc[k][id] as { level?: Id; to?: Id | null };
      if (e.level) picked.levels.add(e.level);
      if (k === 'stairs' && e.to) picked.levels.add(e.to);
      for (const [x, z] of points(doc, k, id)) { min = [Math.min(min[0], x), Math.min(min[1], z)]; max = [Math.max(max[0], x), Math.max(max[1], z)]; }
    }
  }
  if (min[0] === Infinity) { min = [0, 0]; max = [0, 0]; }
  const parts: Fragment['parts'] = {};
  const put = <K extends Kind>(k: K) => {
    const list = [...picked[k]].map((id) => structuredClone((doc[k] as Record<Id, EntityMap[K]>)[id]));
    if (list.length) (parts as Record<K, EntityMap[K][]>)[k] = list;
  };
  KINDS.forEach(put);
  parts.levels?.sort((a, b) => a.elevation - b.elevation);
  const base = parts.levels?.[0]?.elevation ?? 0;
  return { name, origin: [(min[0] + max[0]) / 2, base, (min[1] + max[1]) / 2], size: [max[0] - min[0], max[1] - min[1]], parts };
}

export interface InsertResult { refs: Ref[]; ids: ReadonlyMap<Id, Id>; dropped: Ref[] }

/**
 * Tempel potongan dengan id baru. `at` = tempat jatuhnya frag.origin; y-nya memilih lantai terdekat kecuali `level` diberikan.
 * `rot` radian (three.js rotation.y) mengelilingi origin.
 */
export function insertFragment(tx: Tx, frag: Fragment, at: Vec3, rot = 0, level?: Id): InsertResult {
  const { parts } = frag, ids = new Map<Id, Id>(), refs: Ref[] = [], dropped: Ref[] = [];
  const o: Vec2 = [frag.origin[0], frag.origin[2]], to: Vec2 = [at[0], at[2]];
  const p2 = (p: Vec2): Vec2 => add(to, rotY(sub(p, o), rot));
  const p3 = (p: Vec3): Vec3 => { const [x, z] = p2([p[0], p[2]]); return [x, p[1], z]; };
  const put = <K extends Part>(kind: K, e: EntityMap[K]) => {
    const id = newId(kind[0]);
    ids.set(e.id, id); refs.push({ kind, id });
    tx.put(kind, { ...e, id });
  };

  // lantai: dasar potongan -> lantai sasaran, sisanya menurut urutan; dibuat bila belum ada
  const target = Object.values(tx.doc.levels).sort((a, b) => a.elevation - b.elevation);
  const near = (y: number) => target.reduce<Level | undefined>((m, l) => (!m || Math.abs(l.elevation - y) < Math.abs(m.elevation - y) ? l : m), undefined);
  const source = [...(parts.levels ?? [])].sort((a, b) => a.elevation - b.elevation);
  const home = level ? tx.doc.levels[level] : near(at[1]);
  const lv = new Map<Id, Id>();
  for (const s of source) {
    const elevation = (home?.elevation ?? at[1]) + s.elevation - source[0].elevation;
    const index = (home?.index ?? s.index) + s.index - source[0].index;
    const found = s === source[0] ? home : target.find((l) => l.index === index) ?? target.find((l) => Math.abs(l.elevation - elevation) < 0.05);
    if (found) lv.set(s.id, found.id);
    else {
      const fresh = { ...s, id: newId('L'), index, elevation };
      lv.set(s.id, fresh.id); target.push(fresh); refs.push({ kind: 'levels', id: fresh.id });
      tx.put('levels', fresh);
    }
  }
  const L = (id: Id): Id => lv.get(id) ?? home?.id ?? id;

  for (const w of parts.walls ?? []) put('walls', { ...w, level: L(w.level), a: p2(w.a), b: p2(w.b) });
  for (const x of parts.openings ?? []) {
    const wall = ids.get(x.wall);
    if (wall) put('openings', { ...x, wall }); else dropped.push({ kind: 'openings', id: x.id });
  }
  for (const s of parts.slabs ?? []) put('slabs', { ...s, level: L(s.level), polygon: s.polygon.map(p2), holes: s.holes.map((h) => h.map(p2)) });
  for (const r of parts.roofs ?? []) put('roofs', { ...r, level: L(r.level), polygon: r.polygon.map(p2), ridge: r.ridge + RIDGE_SIGN * rot });
  for (const s of parts.stairs ?? []) put('stairs', { ...s, level: L(s.level), to: L(s.to), pos: p2(s.pos), rot: s.rot + rot });
  for (const r of parts.railings ?? []) put('railings', { ...r, level: L(r.level), path: r.path.map(p2) });
  const swap = Math.abs(Math.round(rot / HALF_PI)) % 2 === 1;   // kolom tidak punya rotasi: hanya kelipatan 90 derajat yang tepat
  for (const c of parts.columns ?? []) put('columns', { ...c, level: L(c.level), pos: p2(c.pos), size: swap ? [c.size[1], c.size[0]] : c.size });
  for (const b of parts.beams ?? []) put('beams', { ...b, level: L(b.level), a: p2(b.a), b: p2(b.b) });
  // induk lebih dulu agar referensi parent sudah punya id baru
  const items = parts.items ?? [], own = new Set(items.map((i) => i.id)), wait = [...items];
  for (let stuck = 0; wait.length && stuck < wait.length;) {
    const i = wait.shift()!;
    if (i.parent && own.has(i.parent) && !ids.has(i.parent)) { wait.push(i); stuck++; continue; }
    stuck = 0;
    const { wall, parent, ...rest } = i, pos = p3(i.pos), lvl = L(i.level);
    const e: Item = { ...rest, level: lvl, pos, rot: i.rot + rot };
    if (parent && ids.has(parent)) e.parent = ids.get(parent);
    if (wall) { const w = ids.get(wall) ?? wallNear(tx.doc, lvl, [pos[0], pos[2]]); if (w) e.wall = w; }
    put('items', e);
  }
  for (const u of parts.utilities ?? []) {
    put('utilities', { ...u, level: L(u.level), path: u.path.map(p3), from: (u.from && ids.get(u.from)) || null, to: (u.to && ids.get(u.to)) || null });
  }
  return { refs, ids, dropped };
}
/** ridge = sudut dalam bidang (x, z): arah [cos, sin]; rotasi Y positif memutar x ke -z. */
const RIDGE_SIGN = -1;

function wallNear(doc: HouseDoc, level: Id, p: Vec2): Id | undefined {
  let best: Id | undefined, d = 0.2;
  for (const w of Object.values(doc.walls)) {
    if (w.level !== level) continue;
    const k = closestOnWall(w, p).dist;
    if (k < d) { d = k; best = w.id; }
  }
  return best;
}

export function duplicateHouse(doc: HouseDoc, name = `${doc.name} (salinan)`): HouseDoc {
  return { ...structuredClone(doc), name: name.slice(0, MAX_NAME) };
}

/* ------------------------------------------------------------------ berkas */

export function toBlueprint(doc: HouseDoc): BlueprintFile {
  return { format: 'griya-blueprint', schema: 1, name: doc.name, house: structuredClone(doc) };
}

/** Aset yang dipakai rumah tetapi tidak ada di katalog ini. */
export function missingAssets(doc: HouseDoc, lib: Pick<AssetLibrary, 'asset'>): Id[] {
  const used = [...Object.values(doc.items).map((i) => i.asset), ...Object.values(doc.openings).flatMap((o) => (o.asset ? [o.asset] : []))];
  return [...new Set(used)].filter((id) => !lib.asset(id));
}

const MAX_NAME = 80, MAX_CHARS = 8_000_000, MAX_ENTITIES = 20_000, MAX_POINTS = 512, MAX_COORD = 500;

export class BlueprintError extends Error {
  constructor(message: string) { super(message); this.name = 'BlueprintError'; }
}
const bad = (where: string, why: string): never => { throw new BlueprintError(`Blueprint rusak di ${where}: ${why}.`); };

type Obj = Record<string, unknown>;
type Check<T> = (v: unknown, at: string) => T;
type Shape<T> = { [K in keyof T]-?: Check<T[K]> };

const obj = (v: unknown, at: string): Obj => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : bad(at, 'seharusnya objek'));
const num = (min: number, max: number): Check<number> => (v, at) =>
  (typeof v === 'number' && Number.isFinite(v) ? (v >= min && v <= max ? v : bad(at, `angka ${v} di luar batas ${min} sampai ${max}`)) : bad(at, 'seharusnya angka'));
const int = (min: number, max: number): Check<number> => (v, at) => { const n = num(min, max)(v, at); return Number.isInteger(n) ? n : bad(at, 'seharusnya bilangan bulat'); };
const bool: Check<boolean> = (v, at) => (typeof v === 'boolean' ? v : bad(at, 'seharusnya true atau false'));
// id dipakai sebagai kunci objek dan di dalam SVG/URL: hanya karakter aman, dan bukan nama bawaan prototipe
const ident: Check<Id> = (v, at) => (typeof v === 'string' && /^[A-Za-z0-9][\w.:-]{0,63}$/.test(v) && !(v in {}) ? v : bad(at, 'id tidak sah'));
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
const text: Check<string> = (v, at) => (typeof v === 'string' ? v.slice(0, 400).replace(CONTROL, '').trim().slice(0, MAX_NAME) : bad(at, 'seharusnya teks'));
const oneOf = <T extends string | number>(...all: T[]): Check<T> => (v, at) => (all.includes(v as T) ? (v as T) : bad(at, `nilai harus salah satu dari ${all.join(', ')}`));
const nullable = <T>(c: Check<T>): Check<T | null> => (v, at) => (v === null ? null : c(v, at));
const optional = <T>(c: Check<T>): Check<T | undefined> => (v, at) => (v === undefined ? undefined : c(v, at));
const list = <T>(c: Check<T>, min: number, max = MAX_POINTS): Check<T[]> => (v, at) => {
  if (!Array.isArray(v)) return bad(at, 'seharusnya daftar');
  if (v.length < min || v.length > max) return bad(at, `jumlah isi ${v.length}, harus ${min} sampai ${max}`);
  return v.map((e, i) => c(e, `${at}[${i}]`));
};
const coord = num(-MAX_COORD, MAX_COORD), size = num(0.001, 100), angle = num(-1000, 1000);
const vec2: Check<Vec2> = (v, at) => list(coord, 2, 2)(v, at) as Vec2;
const vec3: Check<Vec3> = (v, at) => list(coord, 3, 3)(v, at) as Vec3;
const dims2: Check<Vec2> = (v, at) => list(size, 2, 2)(v, at) as Vec2;
const polygon = list(vec2, 3);
const matMap: Check<Record<Id, Id>> = (v, at) => {
  const e = Object.entries(obj(v, at));
  if (e.length > 32) bad(at, 'terlalu banyak material');
  return Object.fromEntries(e.map(([k, m]) => [ident(k, at), ident(m, `${at}.${k}`)]));
};
/** Bangun ulang objek hanya dari kolom yang dikenal; kolom asing dibuang. */
const shape = <T>(s: Shape<T>): Check<T> => (v, at) => {
  const src = obj(v, at), out: Obj = {};
  for (const k of Object.keys(s) as (keyof T & string)[]) {
    const r = s[k](Object.hasOwn(src, k) ? src[k] : undefined, `${at}.${k}`);
    if (r !== undefined) out[k] = r;
  }
  return out as T;
};

const base = { id: ident, level: ident };
const SHAPES: { [K in Kind]: Check<EntityMap[K]> } = {
  levels: shape<Level>({ id: ident, index: int(-5, 20), name: text, elevation: num(-30, 100), height: num(0.5, 30) }),
  walls: shape<EntityMap['walls']>({ ...base, a: vec2, b: vec2, bulge: num(-10, 10), thickness: num(0.01, 2), height: num(0.01, 30), base: num(-30, 30), kind: oneOf('wall', 'partition', 'fence'), matA: ident, matB: ident }),
  openings: shape<EntityMap['openings']>({ id: ident, wall: ident, asset: nullable(ident), at: num(0, 1000), width: size, height: size, sill: num(-5, 30), flip: bool, mirror: bool }),
  slabs: shape<EntityMap['slabs']>({ ...base, kind: oneOf('foundation', 'floor', 'ceiling', 'deck', 'path', 'lawn', 'pool', 'water'), polygon, holes: list(polygon, 0, 64), offset: num(-30, 30), thickness: num(0, 10), mat: ident, matSide: ident }),
  roofs: shape<EntityMap['roofs']>({ ...base, type: oneOf('flat', 'shed', 'gable', 'hip', 'custom'), polygon, offset: num(-30, 30), pitch: num(0, 80), overhang: num(0, 5), ridge: angle, heights: optional(list(num(-30, 30), 3)), mat: ident, matUnder: ident, thickness: num(0, 2) }),
  stairs: shape<EntityMap['stairs']>({ ...base, to: ident, type: oneOf('straight', 'L', 'U', 'spiral'), pos: vec2, rot: angle, width: num(0.3, 10), run: num(0.1, 2), turn: oneOf(1, -1), open: bool, mat: ident, matSide: ident, railing: bool }),
  railings: shape<EntityMap['railings']>({ ...base, path: list(vec2, 2), height: num(0.1, 5), style: oneOf('besi', 'kayu', 'kaca'), mat: ident }),
  columns: shape<EntityMap['columns']>({ ...base, pos: vec2, size: dims2, round: bool, height: num(0.01, 30), mat: ident }),
  beams: shape<EntityMap['beams']>({ ...base, a: vec2, b: vec2, width: size, depth: size, top: num(-30, 30), mat: ident }),
  items: shape<Item>({ ...base, asset: ident, pos: vec3, rot: angle, wall: optional(ident), parent: optional(ident), mats: optional(matMap), on: optional(bool) } as Shape<Item>),
  utilities: shape<EntityMap['utilities']>({ ...base, kind: oneOf('listrik', 'air', 'drainase', 'sanitasi'), path: list(vec3, 2), from: nullable(ident), to: nullable(ident) }),
};
const LOT = shape<HouseDoc['lot']>({ id: ident, name: text, width: num(2, 200), depth: num(2, 200), price: num(0, 1e13) });

/** Periksa dan bangun ulang HouseDoc dari data luar. Melempar BlueprintError berbahasa Indonesia. Dipakai juga untuk simpanan. */
export function parseHouse(v: unknown): HouseDoc {
  const src = obj(v, 'rumah');
  if (src.schema !== 1) bad('rumah.schema', `versi ${String(src.schema).slice(0, 20)} tidak didukung`);
  const doc = { schema: 1, name: text(src.name, 'rumah.name') || 'Rumah', lot: LOT(src.lot, 'rumah.lot') } as HouseDoc;
  let total = 0;
  const read = <K extends Kind>(k: K) => {
    const table: Record<Id, EntityMap[K]> = {}, entries = Object.entries(obj(Object.hasOwn(src, k) ? src[k] : {}, k));
    if ((total += entries.length) > MAX_ENTITIES) bad(k, `lebih dari ${MAX_ENTITIES} objek`);
    for (const [key, raw] of entries) {
      const id = ident(key, `${k} (kunci)`), e = SHAPES[k](raw, `${k}.${id}`);
      if (e.id !== id) bad(`${k}.${id}`, 'id tidak sama dengan kuncinya');
      table[id] = e;
    }
    (doc as unknown as Record<K, Record<Id, EntityMap[K]>>)[k] = table;
  };
  KINDS.forEach(read);

  const need = (kind: Kind, id: Id | null | undefined, at: string) => { if (id && !doc[kind][id]) bad(at, `merujuk ${kind}/${id} yang tidak ada`); };
  if (!Object.keys(doc.levels).length) bad('levels', 'tidak ada satu pun lantai');
  for (const k of PARTS) {
    if (k === 'openings') continue;
    for (const e of Object.values(doc[k])) need('levels', e.level, `${k}.${e.id}.level`);
  }
  for (const o of Object.values(doc.openings)) need('walls', o.wall, `openings.${o.id}.wall`);
  for (const s of Object.values(doc.stairs)) { need('levels', s.to, `stairs.${s.id}.to`); if (s.to === s.level) bad(`stairs.${s.id}.to`, 'tangga menuju lantainya sendiri'); }
  for (const r of Object.values(doc.roofs)) if (r.heights && r.heights.length !== r.polygon.length) bad(`roofs.${r.id}.heights`, 'jumlahnya tidak sama dengan titik poligon');
  for (const u of Object.values(doc.utilities)) { need('items', u.from, `utilities.${u.id}.from`); need('items', u.to, `utilities.${u.id}.to`); }
  for (const i of Object.values(doc.items)) {
    need('walls', i.wall, `items.${i.id}.wall`); need('items', i.parent, `items.${i.id}.parent`);
    let up = i.parent, hops = 0;
    while (up) { if (up === i.id || ++hops > 32) bad(`items.${i.id}.parent`, 'rantai induk melingkar atau terlalu panjang'); up = doc.items[up]?.parent; }
  }
  return doc;
}

export function parseBlueprint(input: string | unknown): BlueprintFile {
  let raw: unknown = input;
  if (typeof input === 'string') {
    if (input.length > MAX_CHARS) throw new BlueprintError('Berkas blueprint terlalu besar.');
    try { raw = JSON.parse(input); } catch { throw new BlueprintError('Berkas ini bukan JSON yang sah, jadi tidak bisa dibaca sebagai blueprint.'); }
  }
  const f = obj(raw, 'berkas');
  if (f.format === 'griya-save') throw new BlueprintError('Ini berkas simpanan permainan, bukan blueprint. Buka lewat menu impor simpanan.');
  if (f.format !== 'griya-blueprint') throw new BlueprintError('Berkas ini bukan blueprint Griya.');
  if (f.schema !== 1) throw new BlueprintError('Blueprint ini dibuat oleh versi Griya yang berbeda dan belum didukung.');
  const house = parseHouse(f.house);
  return { format: 'griya-blueprint', schema: 1, name: text(f.name, 'name') || house.name, house };
}
