/**
 * Biaya, nilai, dan skor rumah. Angka adalah keseimbangan permainan, bukan rencana anggaran nyata.
 * houseCost().total selalu sama dengan jumlah entityCost() semua entitas, jadi biaya transaksi alat bangun cocok
 * dengan totalnya. Harga kavling tidak termasuk houseCost, tetapi termasuk houseScores().value.
 */
import { KINDS, type EntityMap, type HouseDoc, type Id, type Item, type Kind, type Opening, type Room, type RoomUse, type Vec2, type Wall } from '../contracts';
import { add, area, mul, openingTransform, pathLength, pointInPolygon, stairLayout, wallLength, leftOf, dist } from './geometry';
import type { Lib } from './rooms';
import { simulateUtilities } from './utilities';

const WALL_M3: Record<Wall['kind'], number> = { wall: 1_600_000, partition: 1_300_000, fence: 1_400_000 };
const CONCRETE_M3 = 2_600_000;
const FORMWORK_M3 = 3_600_000;                 // kolom, balok, tangga: beton + bekisting + tulangan
const ROOF_FRAME_M2 = 185_000;
const POOL_M2 = 1_500_000;
const CEILING_FRAME_M2 = 55_000;
const RAILING_M2: Record<EntityMap['railings']['style'], number> = { besi: 380_000, kayu: 520_000, kaca: 950_000 };
const STAIR_RAIL_M = 350_000;
const UTILITY_M: Record<EntityMap['utilities']['kind'], number> = { listrik: 25_000, air: 45_000, drainase: 60_000, sanitasi: 85_000 };

const round = (v: number): number => Math.round(v / 1000) * 1000;

export function entityCost<K extends Kind>(kind: K, entity: EntityMap[K], doc: HouseDoc, lib: Lib): number {
  const m2 = (id: Id) => lib.materialMeta(id)?.pricePerM2 ?? 0;
  const as = <T extends Kind>() => entity as unknown as EntityMap[T];
  switch (kind as Kind) {
    case 'walls': {
      const w = as<'walls'>();
      return round(wallLength(w) * w.height * (w.thickness * WALL_M3[w.kind] + m2(w.matA) + m2(w.matB)));
    }
    // Bahan dinding yang batal terpakai dianggap menutup ongkos kusen, jadi lubang kosong = 0
    case 'openings': { const o = as<'openings'>(); return o.asset ? round(lib.asset(o.asset)?.price ?? 0) : 0; }
    case 'slabs': {
      const s = as<'slabs'>(), a = Math.max(0, s.holes.reduce((k, h) => k - area(h), area(s.polygon)));
      const base = s.kind === 'pool' ? POOL_M2 : s.kind === 'ceiling' ? CEILING_FRAME_M2
        : s.kind === 'path' || s.kind === 'lawn' || s.kind === 'water' ? 0 : s.thickness * CONCRETE_M3;
      return round(a * (m2(s.mat) + base));
    }
    case 'roofs': {
      const r = as<'roofs'>(), edge = pathLength([...r.polygon, r.polygon[0]]);
      const plan = area(r.polygon) + edge * r.overhang + 4 * r.overhang ** 2;
      const slope = r.type === 'flat' ? 1 : 1 / Math.cos((Math.min(r.pitch, 75) * Math.PI) / 180);
      return round(plan * slope * (m2(r.mat) + m2(r.matUnder) + ROOF_FRAME_M2));
    }
    case 'stairs': {
      const s = as<'stairs'>(), from = doc.levels[s.level], to = doc.levels[s.to];
      if (!from || !to) return 0;
      const l = stairLayout(s, from, to), steps = l.treads.reduce((k, t) => k + area(t.poly), 0);
      const risers = s.open ? 0 : l.steps * Math.abs(l.riser) * s.width;
      return round(steps * (m2(s.mat) + 0.15 * FORMWORK_M3) + risers * m2(s.matSide) + (s.railing ? steps / s.width * STAIR_RAIL_M : 0));
    }
    case 'railings': { const r = as<'railings'>(); return round(pathLength(r.path) * r.height * RAILING_M2[r.style]); }
    case 'columns': {
      const c = as<'columns'>(), [x, z] = c.size;
      const sect = c.round ? (Math.PI * x * z) / 4 : x * z, girth = c.round ? (Math.PI * (x + z)) / 2 : 2 * (x + z);
      return round(c.height * (sect * FORMWORK_M3 + girth * m2(c.mat)));
    }
    case 'beams': { const b = as<'beams'>(); return round(dist(b.a, b.b) * (b.width * b.depth * FORMWORK_M3 + (b.width + 2 * b.depth) * m2(b.mat))); }
    case 'items': return round(lib.asset(as<'items'>().asset)?.price ?? 0);
    case 'utilities': {
      const u = as<'utilities'>();
      let l = 0;
      for (let i = 1; i < u.path.length; i++) l += Math.hypot(...u.path[i].map((v, k) => v - u.path[i - 1][k]));
      return round(l * UTILITY_M[u.kind]);
    }
    default: return 0;
  }
}

const CATEGORY: Record<Exclude<Kind, 'levels' | 'items' | 'slabs'>, string> = {
  walls: 'Dinding', openings: 'Pintu & jendela', roofs: 'Atap', stairs: 'Tangga & railing', railings: 'Tangga & railing',
  columns: 'Struktur', beams: 'Struktur', utilities: 'Utilitas',
};
function categoryOf(kind: Kind, e: EntityMap[Kind], lib: Lib): string {
  if (kind === 'items') {
    const m = lib.asset((e as Item).asset);
    if (m?.tags.some((t) => t.startsWith('sumber:'))) return 'Utilitas';
    return m?.pack === 'outdoor' || m?.pack === 'environment' ? 'Taman & luar' : 'Perabot';
  }
  if (kind === 'slabs') {
    const s = (e as EntityMap['slabs']).kind;
    return s === 'path' || s === 'lawn' || s === 'pool' || s === 'water' ? 'Taman & luar' : 'Lantai & plafon';
  }
  return kind === 'levels' ? 'Struktur' : CATEGORY[kind];
}

export function houseCost(doc: HouseDoc, lib: Lib): { total: number; byCategory: Record<string, number> } {
  const byCategory: Record<string, number> = {};
  let total = 0;
  for (const kind of KINDS) for (const e of Object.values(doc[kind]) as EntityMap[Kind][]) {
    const c = entityCost(kind, e, doc, lib);
    if (!c) continue;
    const k = categoryOf(kind, e, lib);
    byCategory[k] = (byCategory[k] ?? 0) + c;
    total += c;
  }
  return { total, byCategory };
}

/* -------------------------------------------------------------------- skor */

export interface ScorePart { label: string; points: number; max: number }
export interface HouseScores {
  value: number; comfort: number; beauty: number; function: number;
  /** rincian poin; jumlah points tiap skor = skornya (dibulatkan) */
  why: Record<'comfort' | 'beauty' | 'function', ScorePart[]>;
}

/** Ruang di kedua sisi sebuah bukaan */
export function openingRooms(doc: HouseDoc, o: Opening, rooms: Room[]): Room[] {
  const w = doc.walls[o.wall];
  if (!w) return [];
  const t = openingTransform(w, o), n = leftOf(t.dir), k = w.thickness / 2 + 0.1;
  const sides: Vec2[] = [add(t.pos, mul(n, k)), add(t.pos, mul(n, -k))];
  return rooms.filter((r) => r.level === w.level && sides.some((p) => pointInPolygon(p, r.polygon)));
}

const STANDARD: Partial<Record<RoomUse, number>> = { tidur: 9, mandi: 3, dapur: 5, keluarga: 12, makan: 7, kerja: 6 };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 0..1 dengan hasil yang makin mengecil, supaya menumpuk benda sejenis tidak menguntungkan */
const soft = (v: number, scale: number) => (v <= 0 ? 0 : 1 - Math.exp(-v / scale));

export function houseScores(doc: HouseDoc, lib: Lib, rooms: Room[]): HouseScores {
  const items = Object.values(doc.items), metas = items.flatMap((i) => lib.asset(i.asset) ?? []);
  const openings = Object.values(doc.openings), living = rooms.filter((r) => r.use !== 'garasi' && r.use !== 'servis');
  const util = simulateUtilities(doc, lib);
  const share = (n: number, of: number) => (of ? n / of : 0);
  const sum = (f: (m: (typeof metas)[number]) => number) => metas.reduce((k, m) => k + f(m), 0);
  const part = (label: string, max: number, k: number): ScorePart => ({ label, max, points: Math.round(max * clamp01(k) * 10) / 10 });
  const scale = Math.max(3, rooms.length);     // rumah besar butuh lebih banyak isi

  const aired = new Set(openings.filter((o) => o.sill >= 0.3 || (o.asset && /jendela|geser_kaca/.test(o.asset))).flatMap((o) => openingRooms(doc, o, rooms).map((r) => r.id)));
  const lit = living.filter((r) => r.items.some((i) => lib.asset(doc.items[i]?.asset)?.light));
  const cooled = living.filter((r) => r.items.some((i) => (lib.asset(doc.items[i]?.asset)?.utilities?.cooling ?? 0) > 0 && util.poweredItems.has(i)));
  const comfort = [
    part('Perabot yang nyaman', 40, soft(sum((m) => m.effects?.comfort ?? 0), scale * 5)),
    part('Ruang cukup lega', 25, share(living.reduce((k, r) => k + clamp01(r.area / (STANDARD[r.use] ?? 5)), 0), living.length)),
    part('Jendela di tiap ruang', 20, share(living.filter((r) => aired.has(r.id)).length, living.length)),
    part('Lampu di tiap ruang', 10, share(lit.length, living.length)),
    part('Pendingin ruangan', 5, share(cooled.length, Math.max(1, living.filter((r) => r.use === 'tidur').length))),
  ];

  const finishes = [...Object.values(doc.walls).flatMap((w) => [w.matA, w.matB]), ...Object.values(doc.slabs).filter((s) => s.kind !== 'ceiling').map((s) => s.mat)]
    .map((id) => lib.materialMeta(id)?.pricePerM2 ?? 0);
  const styles = new Map<string, number>(), styled = metas.filter((m) => m.pack !== 'architecture' && m.styles.length);
  for (const m of styled) for (const s of m.styles) styles.set(s, (styles.get(s) ?? 0) + 1);
  const plants = metas.filter((m) => /pohon|tanaman|perdu|pot|bunga/.test(m.category)).length;
  const beauty = [
    part('Perabot dan hiasan indah', 45, soft(sum((m) => m.effects?.beauty ?? 0), scale * 7)),
    part('Kualitas bahan lantai dan dinding', 20, soft(share(finishes.reduce((a, b) => a + b, 0), finishes.length), 120_000)),
    part('Gaya perabot serasi', 20, styled.length < 3 ? 0 : share(Math.max(...styles.values()), styled.length)),
    part('Tanaman', 15, plants / 4),
  ];

  const uses = new Set(rooms.map((r) => r.use)), acts = new Set(metas.flatMap((m) => m.interactionPoints.flatMap((p) => p.actions)));
  const needy = items.filter((i) => { const u = lib.asset(i.asset)?.utilities; return u && (u.watts || u.water || u.drain); });
  const served = needy.filter((i) => {
    const u = lib.asset(i.asset)!.utilities!;
    return (!u.watts || util.poweredItems.has(i.id)) && (!u.water || util.wateredItems.has(i.id)) && (!u.drain || util.drainedItems.has(i.id));
  });
  const fn = [
    part('Tempat tidur', 20, acts.has('sleep') ? (uses.has('tidur') ? 1 : 0.6) : 0),
    part('Kamar mandi', 20, ((acts.has('toilet') ? 1 : 0) + (acts.has('shower') || acts.has('bathe') ? 1 : 0)) / 2 * (uses.has('mandi') ? 1 : 0.6)),
    part('Dapur', 20, (acts.has('cook') ? 0.6 : 0) + (acts.has('get_food') ? 0.4 : 0)),
    part('Tempat makan', 8, acts.has('eat') ? 1 : 0),
    part('Ruang bersantai', 10, (acts.has('sit') ? 0.5 : 0) + (acts.has('watch_tv') || acts.has('read') ? 0.5 : 0)),
    part('Tempat kerja', 7, acts.has('work') ? 1 : 0),
    part('Listrik, air, dan saluran tersambung', 15, share(served.length, needy.length)),
  ];

  const total = (p: ScorePart[]) => Math.round(p.reduce((k, x) => k + x.points, 0));
  const score = { comfort: total(comfort), beauty: total(beauty), function: total(fn) };

  // Nilai jual: bangunan sedikit menyusut lalu naik oleh kualitas; perabot bekas jauh lebih murah; tanah tetap
  const { total: cost, byCategory } = houseCost(doc, lib);
  const movable = byCategory.Perabot ?? 0, quality = (score.comfort + score.beauty + score.function) / 300;
  const value = Math.round((doc.lot.price + (cost - movable) * (0.88 + 0.3 * quality) + movable * 0.55) / 100_000) * 100_000;
  return { value, ...score, why: { comfort, beauty, function: fn } };
}
