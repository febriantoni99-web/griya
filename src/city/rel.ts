/**
 * Angkutan umum kota: susunan rel, aturan letaknya, jalur antarstasiun, dan halte bus.
 * Murni dan hanya memakai bilangan bulat, karena dipakai simulasi (harus sama di semua klien), gambar, dan UI.
 *
 * grid.rail berisi bendera per petak: RAIL.krl (rel di tanah), RAIL.mrt (rel layang), RAIL.halte (halte di petak jalan).
 * Rel bersambung dengan tetangga sejenisnya, dan dengan stasiun sejenis hanya lewat kedua ujung stasiun. Tidak ada percabangan.
 */
import { HOME, MAP, RAIL, ROAD, TERRAIN, cellIndex, inMap, type Building, type Grid, type RailKind } from './types';

export const STEP = [MAP, 1, -MAP, -1] as const;
const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0];
export const STATION: Readonly<Record<string, RailKind>> = { stasiun_kereta: RAIL.krl, stasiun_mrt: RAIL.mrt };
export const stationKind = (model: string): RailKind | undefined => (Object.hasOwn(STATION, model) ? STATION[model] : undefined);
export const TERMINALS = ['terminal_bus', 'terminal_angkot'];
export const isTerminal = (model: string): boolean => TERMINALS.includes(model);

const inHome = (x: number, z: number): boolean => x >= HOME.x0 && x <= HOME.x1 && z >= HOME.z0 && z <= HOME.z1;
const roadAt = (road: Uint8Array, x: number, z: number): number => (!inMap(x, z) ? 0 : inHome(x, z) ? (z === HOME.road ? ROAD.aspal : 0) : road[cellIndex(x, z)]);
/** Lengan jalan sebuah petak; aturannya sama dengan roadMask di view/roads.ts. */
export function roadArms(road: Uint8Array, i: number): number {
  const x = i % MAP, z = (i - x) / MAP;
  let m = 0;
  for (let d = 0; d < 4; d++) { const a = x + DX[d], b = z + DZ[d]; if (roadAt(road, a, b) && !(inHome(a, b) && DZ[d])) m |= 1 << d; }
  return m;
}

/* ------------------------------------------------------------------ sambungan */
interface Post { id: number; axis: number }                                 // axis 0 = memanjang Z, 1 = memanjang X
type Posts = Map<number, Post>;
/** Petak stasiun sejenis; `built` = hanya yang sudah berfungsi. */
export function posts(buildings: Iterable<Building>, kind: RailKind, built: boolean): Posts {
  const out: Posts = new Map();
  for (const b of buildings) {
    if (stationKind(b.model) !== kind || (built && (b.progress < 1 || b.abandoned))) continue;
    for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) out.set(cellIndex(x, z), { id: b.id, axis: b.rot % 2 ? 0 : 1 });
  }
  return out;
}
function links(rail: Uint8Array, st: Posts, kind: RailKind, i: number): number {
  const me = st.get(i);
  if (!(rail[i] & kind) && !me) return 0;
  const x = i % MAP, z = (i - x) / MAP;
  let m = 0;
  for (let d = 0; d < 4; d++) {
    if (!inMap(x + DX[d], z + DZ[d])) continue;
    const j = i + STEP[d], other = st.get(j);
    if ((!(rail[j] & kind) && !other) || (me && d % 2 !== me.axis) || (other && d % 2 !== other.axis)) continue;
    m |= 1 << d;
  }
  return m;
}
const count = (m: number): number => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
export const isStraight = (m: number): boolean => (m & 5) === 0 || (m & 10) === 0;

/* ------------------------------------------------------------------ jalur */
export interface RailLine {
  kind: RailKind;
  /** petak berurutan; pada jalur lingkar petak terakhir bersambung ke yang pertama */
  cells: number[]; loop: boolean;
  /** stasiun yang dilewati: petak ke-from sampai ke-to */
  stops: { id: number; from: number; to: number }[];
}
/** Semua jalur rel, urutannya tetap untuk susunan yang sama. */
export function railLines(g: Pick<Grid, 'rail'>, buildings: Iterable<Building>): RailLine[] {
  const out: RailLine[] = [], all = [...buildings];
  for (const kind of [RAIL.krl, RAIL.mrt] as const) {
    const st = posts(all, kind, true), mask = new Uint8Array(MAP * MAP), nodes: number[] = [];
    for (let i = 0; i < mask.length; i++) {
      if (!(g.rail[i] & kind) && !st.has(i)) continue;
      let m = links(g.rail, st, kind, i);
      if (count(m) > 2) m = (m & 5) === 5 ? 5 : (m & 10) === 10 ? 10 : m & 1 ? 1 | (m & 2 ? 2 : 8) : 6;
      nodes.push(i); mask[i] = m;
    }
    for (const i of nodes) for (let d = 0; d < 4; d++) if (mask[i] & (1 << d) && !(mask[i + STEP[d]] & (1 << (d + 2) % 4))) mask[i] &= ~(1 << d);
    const seen = new Uint8Array(MAP * MAP);
    const walk = (start: number, loop: boolean) => {
      const cells: number[] = [];
      for (let at = start, from = -1; at >= 0 && !seen[at];) {
        seen[at] = 1; cells.push(at);
        let next = -1;
        for (let d = 0; d < 4 && next < 0; d++) if (mask[at] & (1 << d) && d !== from && !seen[at + STEP[d]]) { next = at + STEP[d]; from = (d + 2) % 4; }
        at = next;
      }
      // jalur lingkar dimulai tepat di awal sebuah stasiun supaya stasiunnya tidak terbelah
      if (loop) {
        const k = cells.findIndex((c, n) => st.has(c) && st.get(cells[(n + cells.length - 1) % cells.length])?.id !== st.get(c)!.id);
        if (k > 0) cells.push(...cells.splice(0, k));
      }
      const stops: RailLine['stops'] = [];
      cells.forEach((c, n) => { const s = st.get(c), last = stops[stops.length - 1]; if (!s) return; if (last?.id === s.id && last.to === n - 1) last.to = n; else stops.push({ id: s.id, from: n, to: n }); });
      if (cells.length > 1 || !stops.length) out.push({ kind, cells, loop, stops });
    };
    for (const i of nodes) if (!seen[i] && count(mask[i]) <= 1) walk(i, false);
    for (const i of nodes) if (!seen[i]) walk(i, true);
  }
  return out;
}
/** Stasiun yang punya kawan di jalurnya -> jumlah stasiun di jalur itu. */
export function linkedStations(lines: readonly RailLine[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const l of lines) if (l.stops.length > 1) for (const s of l.stops) out.set(s.id, l.stops.length);
  return out;
}
/** jarak petak dari stasiun yang masih ditempuh warga dengan berjalan kaki */
export const WALK = 10;
const FULL: Record<RailKind, number> = { 1: 1800, 2: 2400 };
/** Penumpang per hari tiap stasiun yang tersambung, dari penghuni dan pekerja di sekitarnya. */
export function ridership(buildings: Iterable<Building>, lines: readonly RailLine[]): Map<number, number> {
  const linked = linkedStations(lines), all = [...buildings], st = all.filter((b) => linked.has(b.id)), out = new Map<number, number>(st.map((b) => [b.id, 0]));
  if (!st.length) return out;
  for (const b of all) {
    const people = b.families * 3 + b.workers;
    if (!people || linked.has(b.id)) continue;
    let best = 0, near = WALK + 1;
    for (const s of st) { const d = Math.max(Math.abs(b.x + (b.w >> 1) - s.x - (s.w >> 1)), Math.abs(b.z + (b.d >> 1) - s.z - (s.d >> 1))); if (d < near) { near = d; best = s.id; } }
    if (best) out.set(best, out.get(best)! + people);
  }
  for (const s of st) out.set(s.id, Math.min(FULL[stationKind(s.model)!], Math.floor((out.get(s.id)! * 24) / 100)));
  return out;
}

/* ------------------------------------------------------------------ aturan letak */
/** Halte: di petak jalan beraspal yang lurus, di darat, tanpa rel. */
export function halteFits(g: Grid, i: number): boolean {
  const x = i % MAP, z = (i - x) / MAP, m = roadArms(g.road, i);
  return !inHome(x, z) && g.terrain[i] === TERRAIN.darat && g.road[i] >= ROAD.aspal && !(g.rail[i] & (RAIL.krl | RAIL.mrt)) && (m === 5 || m === 10);
}
/** Alasan susunan rel di sekitar petak-petak ini tidak sah, atau '' bila sah. */
export function railIssue(g: Pick<Grid, 'road' | 'rail'>, buildings: Iterable<Building>, touched: Iterable<number>): string {
  const { rail, road } = g, st = { 1: posts(buildings, 1, false), 2: posts(buildings, 2, false) }, near = new Set<number>();
  for (const i of touched) { const x = i % MAP, z = (i - x) / MAP; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (Math.abs(a) + Math.abs(b) <= 3 && inMap(x + a, z + b)) near.add(cellIndex(x + a, z + b)); }
  for (const i of near) for (const kind of [RAIL.krl, RAIL.mrt] as const) {
    if (!(rail[i] & kind)) continue;
    const m = links(rail, st[kind], kind, i), bend = !isStraight(m);
    if (count(m) > 2) return 'Rel tidak bisa bercabang atau berdampingan rapat.';
    if (bend) for (let d = 0; d < 4; d++) if (m & (1 << d)) for (let k = 1, j = i + STEP[d]; k <= 2; k++, j += STEP[d]) {
      if (st[kind].has(j)) return 'Beri dua petak rel lurus antara stasiun dan tikungan.';
      const n = links(rail, st[kind], kind, j);
      if (!isStraight(n)) return 'Beri dua petak rel lurus di antara dua tikungan.';
      if (k === 1 && kind === RAIL.krl && road[j]) return 'Perlintasan jalan harus di rel yang lurus.';
      if (!(n & (1 << d))) break;
    }
    if (kind === RAIL.krl && road[i]) {
      const r = roadArms(road, i);
      if (bend || !isStraight(r) || (r && m && ((r & 5) !== 0) === ((m & 5) !== 0))) return 'Rel hanya bisa memotong jalan lurus dari samping.';
    }
    if (kind === RAIL.krl && rail[i] & RAIL.mrt) {
      const o = links(rail, st[2], 2, i);
      if (bend || !isStraight(o) || (o && m && ((o & 5) !== 0) === ((m & 5) !== 0))) return 'Rel layang hanya bisa melintas tegak lurus di atas rel kereta.';
    }
  }
  return '';
}
