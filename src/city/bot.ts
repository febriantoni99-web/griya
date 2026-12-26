/**
 * Pemimpin otomatis: memainkan kota lewat perintah biasa (check/apply), untuk uji keseimbangan dan kota contoh.
 * Kota dibagi blok sedalam 4 petak di antara baris dan kolom jalan; blok rumah dan tani diberi gang supaya semua kavling
 * menempel jalan. Panggil act() sekali tiap jam game.
 */
import type { Id } from '../contracts';
import { JT, modelOf, ZONE_ERA } from './catalog';
import { eventOf } from './data/events';
import { POLICIES, policySlots } from './data/policies';
import { PROJECTS } from './data/projects';
import { halteFits, linkedStations, railLines, roadArms, stationKind } from './rel';
import {
  cellIndex, HOME, inMap, MAP, RAIL, REGION, REGIONS, TERRAIN, ZONES,
  type Building, type CitySim, type Command, type Model, type RoadKind, type ServiceId, type ZoneId,
} from './types';

const COLS = [5, 14, 20, 29, 35, 45, 51, 60, 66, 75], ROWS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75];
const LANES: Record<number, number[]> = { 5: [2], 8: [2, 5], 9: [1, 4, 7] };
type Use = ZoneId | 'sipil';
interface Block { x0: number; z0: number; x1: number; z1: number; use: Use | null; land: number; regions: number[] }
type Rot = 0 | 1 | 2 | 3;
interface Site { x: number; z: number; rot: Rot }

/** bangunan wajib per era, urut kepentingan */
const MUST: string[][] = [
  ['puskesmas', 'sekolah_dasar', 'musala', 'taman_kecil', 'pos_polisi', 'taman_bermain', 'gapura_kota'],
  ['kantor_kelurahan', 'pos_damkar', 'terminal_angkot', 'sekolah_menengah', 'alun_alun', 'gereja', 'perpustakaan', 'tugu_perjuangan', 'patung_nelayan', 'kelenteng', 'menara_bts', 'lapangan_bola', 'candi_bata', 'kolam_renang', 'pura', 'wihara'],
  ['balai_kota', 'rumah_sakit', 'terminal_bus', 'taman_kota', 'ipal', 'kantor_polisi', 'monumen_sayap', 'stasiun_kereta', 'gor', 'museum_nusantara', 'masjid_agung', 'pusat_vokasi', 'gedung_parkir', 'gedung_kesenian'],
  ['universitas', 'gedung_dewan', 'stasiun_mrt', 'menara_pandang', 'kebun_raya', 'taman_hiburan', 'stadion', 'observatorium', 'markas_tentara', 'rumah_sakit_pusat', 'pelabuhan'],
  ['istana_gubernur', 'bandara', 'menara_griya', 'stasiun_mrt'],
];
/** penduduk yang dibutuhkan tiap era dan bangunan syaratnya */
const ERA_POP = [0, 150, 600, 1800, 4500];
const KEY: string[][] = [['puskesmas', 'sekolah_dasar'], ['kantor_kelurahan', 'pos_polisi', 'pos_damkar'], ['balai_kota', 'rumah_sakit', 'sekolah_menengah', 'terminal_angkot', 'terminal_bus'], ['stasiun_kereta', 'gedung_dewan', 'universitas', 'tugu_perjuangan', 'monumen_sayap', 'candi_bata'], []];
const SERVE: { id: ServiceId; goal: number[]; models: string[] }[] = [
  { id: 'kesehatan', goal: [45, 48, 55, 62, 70], models: ['rumah_sakit', 'puskesmas'] },
  { id: 'pendidikan', goal: [45, 48, 55, 62, 70], models: ['sekolah_menengah', 'sekolah_dasar'] },
  { id: 'polisi', goal: [30, 40, 50, 58, 66], models: ['kantor_polisi', 'pos_polisi'] },
  { id: 'damkar', goal: [0, 30, 48, 58, 64], models: ['pos_damkar'] },
  { id: 'taman', goal: [18, 32, 48, 58, 68], models: ['taman_kota', 'lapangan_futsal', 'taman_bermain', 'taman_kecil'] },
  { id: 'ibadah', goal: [30, 34, 40, 46, 50], models: ['musala'] },
  { id: 'transit', goal: [0, 0, 34, 48, 58], models: ['stasiun_mrt', 'terminal_bus', 'terminal_angkot'] },
];

export function createLeaderBot(sim: CitySim, player: Id): { act(): void } {
  const s = sim.state, seed = s.seed, east = (seed ^ (seed >>> 5)) & 1 ? 1 : -1;     // sisi kawasan industri
  const blocks: Block[] = [];
  for (let c = 0; c + 1 < COLS.length; c++) for (let r = 0; r + 1 < ROWS.length; r++) {
    const b: Block = { x0: COLS[c] + 1, z0: ROWS[r] + 1, x1: COLS[c + 1] - 1, z1: ROWS[r + 1] - 1, use: null, land: 0, regions: [] };
    if (b.x0 === HOME.x0 && (b.z0 === 36 || b.z0 === 41)) continue;
    let n = 0, land = 0, zones = 0;
    const count = new Map<number, number>(), regions = new Set<number>();
    for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) {
      const i = cellIndex(x, z), v = s.grid.zone[i];
      n++; regions.add(Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION));
      if (s.grid.terrain[i] === TERRAIN.darat) land++;
      if (v) { zones++; count.set(v, (count.get(v) ?? 0) + 1); }
    }
    b.land = land / n; b.regions = [...regions];
    if (zones > n * 0.45) b.use = ZONES[[...count].sort((p, q) => q[1] - p[1])[0][0] - 1];     // kota lama: blok yang sudah terpakai
    if (b.land >= 0.6) blocks.push(b);
  }
  const run = (cmd: Command): boolean => sim.apply(cmd, player).ok;
  const built = new Map<string, number>();
  const linked = new Uint8Array(MAP * MAP);              // jalan yang tersambung ke kampung asal
  let hold: Building[] = [];                             // stasiun yang belum tersambung: barisnya jangan ditutup bangunan kota
  let homes: Building[] = [], pending = new Set<string>(), hour = 0;

  const net = (): number => s.budget.reduce((a, l) => a + l.amount, 0);
  const spare = (): number => s.treasury - [60, 120, 350, 900, 1800][s.era] * JT;
  /** mampu membangun dan menanggung biaya rawatnya */
  const afford = (cost: number, upkeep = 0): boolean => spare() >= cost && (net() - upkeep > 0 || s.treasury - cost > upkeep * 25 + Math.max(0, -net()) * 25);
  const dist = (x: number, z: number): number => Math.abs(x - 40) + Math.abs(z - 40);

  /* ------------------------------------------------------------------ jalan */
  /** bangun petak yang bisa saja; bagian yang terhalang dilewati */
  function lay(cells: [number, number][], kind: RoadKind, bridge = false): void {
    let part: [number, number][] = [];
    const flush = () => { if (part.length) run({ t: 'road', kind, path: part }); part = []; };
    for (const [x, z] of cells) {
      const i = inMap(x, z) ? cellIndex(x, z) : -1, t = i < 0 ? TERRAIN.bukit : s.grid.terrain[i];
      const ok = i >= 0 && s.regions[Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION)] && !sim.buildingAt(x, z) && (t === TERRAIN.darat || (t === TERRAIN.air && bridge));
      if (ok) part.push([x, z]); else flush();
    }
    flush();
  }
  const line = (x0: number, z0: number, x1: number, z1: number): [number, number][] => {
    const out: [number, number][] = [], dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0);
    for (let x = x0, z = z0; ; x += dx, z += dz) { out.push([x, z]); if (x === x1 && z === z1) return out; }
  };
  const street = (): RoadKind => (s.era >= 2 ? 2 : 1);
  function touches(b: Block): boolean {
    const at = (x: number, z: number) => inMap(x, z) && s.grid.road[cellIndex(x, z)] > 0;
    for (let x = b.x0 - 1; x <= b.x1 + 1; x++) if (at(x, b.z0 - 1) || at(x, b.z1 + 1)) return true;
    for (let z = b.z0; z <= b.z1; z++) if (at(b.x0 - 1, z) || at(b.x1 + 1, z)) return true;
    return false;
  }
  /** sambungkan blok yang jauh lewat jalan utama z = 40 lalu kolom terdekat */
  function reach(b: Block): void {
    const right = b.x0 > 40, col = right ? b.x0 - 1 : b.x1 + 1, from = right ? 45 : 35, to = b.z1 < 40 ? b.z1 + 1 : b.z0 - 1;
    if (b.x0 === HOME.x0) return;
    lay(line(from, 40, col, 40), 2, true);
    if (to !== 40) lay(line(col, 40, col, to), street(), true);
  }

  /* ------------------------------------------------------------------ blok */
  const isOwned = (b: Block): boolean => b.regions.every((r) => s.regions[r]);
  function score(b: Block, use: Use): number {
    const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, dx = x - 40, dz = z - 40, d = dist(x, z), reachable = touches(b) ? 0 : 9;
    const wild = ((Math.imul(b.x0 * 91 + b.z0 * 17 + seed, 2654435761) >>> 0) % 100) / 20;
    switch (use) {
      case 'industri': return Math.abs(dx * east - 26) * 1.2 + Math.abs(dz) * 0.5 + (dx * east < 11 ? 40 : 0) + wild;
      case 'tani': return Math.abs(dx * -east - 26) + Math.abs(Math.abs(dz) - 12) * 0.8 + (dx * -east < 0 ? 15 : 0) + wild + reachable;
      case 'niaga': return Math.abs(dx) * 0.7 + Math.abs(dz) * 1.3 + reachable + wild + (dx * east > 18 ? 12 : 0);
      case 'kantor': return Math.abs(dx) * 0.8 + Math.abs(Math.abs(dz) - 7) + reachable + wild * 0.5 + (dx * east > 18 ? 12 : 0);
      default: return d + reachable + wild + (dx * east > 14 ? 22 : 0);
    }
  }
  function open(use: Use, ok: (b: Block) => boolean = () => true): boolean {
    let best: Block | undefined, top = 1e9;
    for (const b of blocks) {
      if (b.use || !ok(b)) continue;
      const v = score(b, use) + (isOwned(b) ? 0 : s.era < 2 ? 16 : 8) + (1 - b.land) * 12;
      if (v < top) { top = v; best = b; }
    }
    if (!best) return false;
    if (!isOwned(best)) { buyToward(best); return false; }
    const b = best, kind = street(), w = b.x1 - b.x0 + 1, far = touches(b) ? 0 : dist(b.x0, b.z0) * 5;
    if (spare() < ((w + 7) * 2 * (kind === 1 ? 1.5 : 5) + (LANES[w]?.length ?? 1) * 4 * 1.5 * kind + w * 1.2 + far) * JT) return false;
    if (!touches(b)) reach(b);
    lay(line(b.x0 - 1, b.z0 - 1, b.x1 + 1, b.z0 - 1), kind); lay(line(b.x0 - 1, b.z1 + 1, b.x1 + 1, b.z1 + 1), kind);
    lay(line(b.x0 - 1, b.z0 - 1, b.x0 - 1, b.z1 + 1), kind); lay(line(b.x1 + 1, b.z0 - 1, b.x1 + 1, b.z1 + 1), kind);
    const small = use === 'rumah' || use === 'tani' || (s.era < 2 && use !== 'sipil' && !(use === 'industri' && s.era === 1));
    if (small) for (const k of LANES[b.x1 - b.x0 + 1] ?? []) lay(line(b.x0 + k, b.z0, b.x0 + k, b.z1), use === 'tani' ? 1 : s.era >= 2 ? 2 : 1);
    if (use !== 'sipil' && !run({ t: 'zone', zone: use, rect: { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 } })) return false;
    b.use = use;
    return true;
  }
  function buyToward(b: Block): void {
    const want = b.regions.filter((r) => !s.regions[r]);
    for (const r of want) if (buy(r)) return;
    // belum bersebelahan: buka wilayah milik terdekat ke arah sana
    const [tx, tz] = [want[0] % REGIONS, Math.floor(want[0] / REGIONS)];
    let best = -1, top = 1e9;
    for (let r = 0; r < REGIONS * REGIONS; r++) if (!s.regions[r]) { const d = Math.abs((r % REGIONS) - tx) + Math.abs(Math.floor(r / REGIONS) - tz) + dist((r % REGIONS) * 16 + 8, Math.floor(r / REGIONS) * 16 + 8) / 64; if (d < top && sim.check({ t: 'region', index: r }, player).cost > 0) { top = d; best = r; } }
    if (best >= 0) buy(best);
  }
  function buy(r: number): boolean {
    const c = sim.check({ t: 'region', index: r }, player);
    return c.ok && spare() > c.cost * 1.25 && run({ t: 'region', index: r });
  }

  /* ------------------------------------------------------------------ letak bangunan */
  const free = (x: number, z: number): boolean => { if (!inMap(x, z)) return false; const i = cellIndex(x, z); return s.grid.terrain[i] === TERRAIN.darat && !s.grid.road[i] && !s.grid.rail[i] && !sim.buildingAt(x, z) && s.regions[Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION)]; };
  function sites(m: Model): Site[] {
    const out: Site[] = [], open = new Uint8Array(MAP * MAP);
    for (let i = 0; i < open.length; i++) open[i] = !COLS.includes(i % MAP) && !ROWS.includes(Math.floor(i / MAP)) && free(i % MAP, Math.floor(i / MAP)) && !hold.some((b) => b.z === Math.floor(i / MAP)) ? 1 : 0;   // jalur jalan masa depan dibiarkan kosong
    const road = (x: number, z: number) => inMap(x, z) && linked[cellIndex(x, z)] === 1;
    for (let rot = 0; rot < 4; rot++) {
      const [w, d] = rot % 2 ? [m.d, m.w] : [m.w, m.d];
      for (let z = 1; z + d < MAP; z++) next: for (let x = 1; x + w < MAP; x++) {
        if (!open[cellIndex(x, z)]) continue;
        // muka penuh ke jalan supaya kota rapi
        if (rot % 2 === 0) { const fz = rot === 0 ? z + d : z - 1; for (let k = 0; k < w; k++) if (!road(x + k, fz)) continue next; }
        else { const fx = rot === 1 ? x + w : x - 1; for (let k = 0; k < d; k++) if (!road(fx, z + k)) continue next; }
        for (let b = z; b < z + d; b++) for (let a = x; a < x + w; a++) if (!open[cellIndex(a, b)]) continue next;
        out.push({ x, z, rot: rot as Rot });
      }
    }
    return out;
  }
  function value(m: Model, p: Site): number {
    const [w, d] = p.rot % 2 ? [m.d, m.w] : [m.w, m.d], cx = p.x + (w >> 1), cz = p.z + (d >> 1), z0 = s.grid.zone[cellIndex(p.x, p.z)];
    let v = z0 ? -4 : 6;                                  // utamakan lahan sipil
    if (z0 === 1) v -= 3;
    const main = m.service?.[0];
    if ((m.pollution ?? 0) > 9) {                         // jauh dari permukiman
      let near = 60;
      for (const b of homes) near = Math.min(near, Math.abs(b.x - cx) + Math.abs(b.z - cz));
      return v + Math.min(near, 18) * 6 - dist(cx, cz) * 0.3 + (cx - 40) * east * 0.6;
    }
    if (main && m.category !== 'landmark') {
      const field = sim.overlay(main.id), step = Math.max(1, Math.floor(homes.length / 120));
      let gain = 0, n = 0;
      for (let k = 0; k < homes.length; k += step) {
        const b = homes[k], q = Math.sqrt((b.x - cx) ** 2 + (b.z - cz) ** 2);
        n += b.families;
        if (q <= main.radius) gain += (100 - field[cellIndex(b.x, b.z)]) * (1 - (q / main.radius) * 0.6) * b.families;
      }
      return v + (n ? gain / n : 0) * 1.4 - dist(cx, cz) * 0.05;
    }
    return v - dist(cx, cz) * (m.category === 'landmark' || m.category === 'pemerintahan' ? 1 : 0.3) - (m.zone ? 0 : m.category === 'utilitas' ? sim.overlay('nilai')[cellIndex(cx, cz)] * 0.6 : 0);
  }
  function put(id: string): boolean {
    const m = modelOf(id);
    if (!m || m.era > s.era || !afford(m.cost, m.upkeep)) return false;
    if (stationKind(id)) { const r = railway(m); if (r !== null) return r; }
    let list = sites(m);
    if (id === 'pelabuhan') {
      list = list.filter((p) => sim.check({ t: 'place', model: id, ...p }, player).ok);
      if (!list.length) return false;
    }
    if (!list.length) {
      // siapkan blok sipil yang cukup lebar dan datar
      open('sipil', (b) => b.land === 1 && b.x1 - b.x0 + 1 >= m.w && b.z1 - b.z0 + 1 >= m.d);
      return false;
    }
    const stride = Math.max(1, Math.floor(list.length / 220));
    let best = list[0], top = -1e9;
    for (let k = 0; k < list.length; k += stride) { const v = value(m, list[k]); if (v > top) { top = v; best = list[k]; } }
    if (!run({ t: 'place', model: id, ...best })) return false;
    built.set(id, (built.get(id) ?? 0) + 1); pending.add(m.service?.[0]?.id ?? id);
    return true;
  }

  /* ------------------------------------------------------------------ kereta dan halte */
  /** Lorong lurus arah X di belakang sebuah baris jalan: letak stasiun yang bisa dihubungkan rel. */
  interface Corridor { z: number; rot: Rot; xs: number[]; value: number }
  function corridor(m: Model, anchor?: Building): Corridor | null {
    const kind = stationKind(m.id)!, civic = (x: number, z: number) => { const b = sim.buildingAt(x, z); return !!b && (!b.zone || b.w * b.d > 4 || !!b.owner) && b !== anchor; };
    /** petak bisa dilewati rel setelah bangunan zona di atasnya dibongkar */
    const pass = (x: number, z: number): boolean => {
      const i = cellIndex(x, z), t = s.grid.terrain[i];
      if ((t !== TERRAIN.darat && t !== TERRAIN.air) || !s.regions[Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION)] || civic(x, z) || s.grid.rail[i] & (kind | RAIL.halte)) return false;
      if (!s.grid.road[i] || kind === RAIL.mrt) return true;
      return t === TERRAIN.darat && !(roadArms(s.grid.road, i) & 10) && !(s.grid.rail[i] & RAIL.mrt);
    };
    let best: Corridor | null = null;
    for (const row of ROWS) for (const [z, rot] of [[row + 1, 2], [row - 1, 0]] as [number, Rot][]) {
      if (z < 2 || z > MAP - 3 || (z >= HOME.z0 && z <= HOME.z1) || (anchor && (anchor.z !== z || anchor.rot !== rot))) continue;
      for (let x = 2; x < MAP - 2;) {
        if (!pass(x, z) && !(anchor && sim.buildingAt(x, z) === anchor)) { x++; continue; }
        let end = x;
        while (end + 1 < MAP - 2 && (pass(end + 1, z) || (anchor && sim.buildingAt(end + 1, z) === anchor))) end++;
        // calon stasiun di ruas ini: muka penuh ke jalan, tidak menutup jalan melintang
        const spots: { x: number; v: number }[] = [];
        for (let a = x + 1; a + m.w <= end; a++) {
          if (anchor && a === anchor.x) { spots.push({ x: a, v: 1e6 }); continue; }
          let ok = true, homesNear = 0;
          for (let k = 0; k < m.w && ok; k++) { const i = cellIndex(a + k, z); ok = !s.grid.road[i] && s.grid.terrain[i] === TERRAIN.darat && !s.grid.rail[i] && linked[cellIndex(a + k, row)] === 1 && !(anchor && sim.buildingAt(a + k, z) === anchor); }
          if (!ok) continue;
          for (const b of homes) if (Math.abs(b.x - a) + Math.abs(b.z - z) < 11) homesNear += b.families;
          spots.push({ x: a, v: homesNear });
        }
        spots.sort((p, q) => q.v - p.v || p.x - q.x);
        const xs: number[] = [];
        let v = 0;
        for (const p of spots) if (xs.length < 4 && xs.every((o) => Math.abs(o - p.x) >= m.w + 10)) { xs.push(p.x); v += Math.min(p.v, 400); }
        if (xs.length > 1) v *= 0.4 + (Math.max(...xs) - Math.min(...xs)) / 24;               // jalur yang lebih panjang lebih berguna
        if (xs.length > 1 && (!anchor || xs.includes(anchor.x)) && (!best || v > best.value)) best = { z, rot, xs, value: v };
        x = end + 1;
      }
    }
    return best;
  }
  const clearFor = (x0: number, x1: number, z: number) => { for (let x = x0; x <= x1; x++) { const b = sim.buildingAt(x, z); if (b?.zone) run({ t: 'bulldoze', rect: { x0: b.x, z0: b.z, x1: b.x + b.w - 1, z1: b.z + b.d - 1 } }); } };
  /** Bangun jalur setahap demi setahap: satu stasiun, lalu yang kedua beserta relnya. null = tidak ada lorong yang cocok. */
  function railway(m: Model): boolean | null {
    const kind = stationKind(m.id)!, mine = [...s.buildings.values()].filter((b) => b.model === m.id), all = linkedStations(railLines(s.grid, s.buildings.values()));
    if (mine.some((b) => b.progress < 1)) return false;
    const alone = mine.find((b) => !all.has(b.id));
    if (mine.length >= [0, 0, 3, 4, 6][s.era] && !alone) return false;
    const plan = corridor(m, alone);
    if (!plan) return alone ? false : null;
    const rail = kind === RAIL.krl ? 24 : 85;
    if (!alone) {
      const x = plan.xs[0];
      clearFor(x, x + m.w - 1, plan.z);
      if (!run({ t: 'place', model: m.id, x, z: plan.z, rot: plan.rot })) return false;
      built.set(m.id, (built.get(m.id) ?? 0) + 1); pending.add('transit');
      return true;
    }
    // stasiun berikut: yang terdekat dari stasiun lama, lalu rel di antaranya
    const near = plan.xs.filter((x) => x !== alone.x).sort((a, b) => Math.abs(b - alone.x) - Math.abs(a - alone.x)).find((x, i, l) => Math.abs(x - alone.x) <= 34 || i === l.length - 1)!, a = Math.min(near, alone.x) + m.w, b = Math.max(near, alone.x) - 1;
    if (spare() < (m.cost / JT + (b - a + 1) * rail * 1.6 + 200) * JT) return false;
    const [l, r] = [Math.min(near, alone.x) - 1, Math.max(near, alone.x) + m.w];
    clearFor(l, r, plan.z);
    if (!run({ t: 'place', model: m.id, x: near, z: plan.z, rot: plan.rot })) return false;
    built.set(m.id, (built.get(m.id) ?? 0) + 1); pending.add('transit');
    run({ t: 'rail', kind, path: [[a, plan.z], [b, plan.z]] });
    // sepetak rel di luar stasiun ujung memberi ruang kereta tiga gerbong
    for (const x of [l, r]) if (!s.grid.road[cellIndex(x, plan.z)]) run({ t: 'rail', kind, path: [[x, plan.z]] });
    return true;
  }
  /** Halte di jalan beraspal yang ramai, bila sudah ada terminal. */
  function stops(): void {
    if (s.era < 1 || !(built.get('terminal_angkot') || built.get('terminal_bus')) || spare() < 90 * JT) return;
    let have = 0;
    for (const v of s.grid.rail) if (v & RAIL.halte) have++;
    const want = Math.min([0, 8, 22, 40, 60][s.era], 4 + Math.floor(s.stats.population / 70));
    if (have >= want) return;
    const list: number[] = [];
    for (let i = 0; i < MAP * MAP; i++) if (linked[i] && halteFits(s.grid, i)) list.push(i);
    list.sort((p, q) => dist(p % MAP, Math.floor(p / MAP)) - dist(q % MAP, Math.floor(q / MAP)) || p - q);
    const at: number[] = [];
    for (let i = 0; i < MAP * MAP; i++) if (s.grid.rail[i] & RAIL.halte) at.push(i);
    for (const i of list) {
      if (have >= want || spare() < 60 * JT) break;
      if (at.some((j) => Math.abs((j % MAP) - (i % MAP)) + Math.abs(Math.floor(j / MAP) - Math.floor(i / MAP)) < 6)) continue;
      if (run({ t: 'halte', path: [[i % MAP, Math.floor(i / MAP)]], on: true })) { have++; at.push(i); }
    }
  }

  /* ------------------------------------------------------------------ urusan rutin */
  function survey(): void {
    built.clear(); homes = []; pending = new Set();
    linked.fill(0);
    { const all = [...s.buildings.values()].filter((b) => stationKind(b.model)), net = all.length ? linkedStations(railLines(s.grid, s.buildings.values())) : null; hold = all.filter((b) => !net!.has(b.id)); }
    const queue: number[] = [];
    for (let x = HOME.x0; x <= HOME.x1; x++) { const i = cellIndex(x, HOME.road); linked[i] = 1; queue.push(i); }
    for (let q = 0; q < queue.length; q++) { const i = queue[q], x = i % MAP; for (const j of [x > 0 ? i - 1 : -1, x < MAP - 1 ? i + 1 : -1, i - MAP, i + MAP]) if (j >= 0 && j < linked.length && s.grid.road[j] && !linked[j]) { linked[j] = 1; queue.push(j); } }
    for (const b of s.buildings.values()) {
      built.set(b.model, (built.get(b.model) ?? 0) + 1);
      if (b.families > 0) homes.push(b);
      if (b.progress < 1 && !b.zone) { const m = modelOf(b.model)!; pending.add(m.service?.[0]?.id ?? b.model); if (m.power < 0) pending.add('listrik'); if (m.water < 0) pending.add('air'); if (m.waste < 0) pending.add('sampah'); }
    }
  }
  function politics(): void {
    for (const e of [...s.events]) if (!e.resolved) {
      const d = eventOf(e.id)!, k = d.choices[0].cost < Math.max(20 * JT, s.treasury * 0.12) ? 0 : d.choices.length - 1;
      run({ t: 'event', uid: e.uid, choice: k });
    }
    for (const m of [...s.missions]) if (m.done && !m.claimed) run({ t: 'claim', mission: m.id });
    if (hour % 12 === 0) {
      const income = s.budget.reduce((a, l) => a + Math.max(0, l.amount), 0);
      for (const id of ['gotong_royong', 'ronda_malam', 'posyandu', 'wajib_belajar', 'pilah_sampah', 'desa_wisata', 'angkutan_murah', 'jaminan_kesehatan', 'hunian_terjangkau', 'energi_hijau', 'internet_gratis', 'zona_bisnis', 'beasiswa_kota']) {
        const p = POLICIES.find((x) => x.id === id)!;
        if (p.era <= s.era && !s.policies.includes(id) && s.policies.length < policySlots(s.era) && p.daily < income * 0.05 && net() > p.daily * 2) { run({ t: 'policy', id, on: true }); break; }
      }
      if (s.projects.length < 2) for (const p of PROJECTS) if (p.era <= s.era && spare() > p.cost * (p.income ? 1.6 : 2.6) && run({ t: 'project', id: p.id })) break;
      // pajak sedikit di atas baku selama warga senang
      const rate = s.stats.happiness > 58 ? 11 : s.stats.happiness > 50 ? 10 : 9;
      for (const z of ZONES) if (s.taxes[z] !== rate) run({ t: 'tax', zone: z, value: rate });
    }
  }
  /** true = ada yang kurang, jadi uang lain ditahan dulu */
  function supply(): boolean {
    const { power, water, waste } = s.stats, room = [18, 60, 160, 350, 500][s.era];
    /** pilihan pertama yang terjangkau, dari yang paling besar */
    const fix = (...ids: string[]): boolean => {
      const id = ids.find((k) => { const m = modelOf(k)!; return m.era <= s.era && afford(m.cost, m.upkeep); });
      if (id) put(id);
      return true;
    };
    if (!pending.has('listrik') && power.made < power.used * 1.12 + room) return power.used > 1300 ? fix('pltu', 'plts') : power.used > 420 ? fix('plts', 'gardu_induk') : s.era >= 1 ? fix('kincir_angin', 'genset_desa') : fix('genset_desa');
    if (!pending.has('air') && water.made < water.used * 1.12 + room) return water.used > 420 ? fix('instalasi_air', 'menara_air') : fix('menara_air');
    if (!pending.has('sampah') && waste.capacity < waste.made * 1.05 + room * 0.4) return waste.made > 380 ? fix('tpa', 'tps3r') : fix('tps3r');
    return false;
  }
  function services(): boolean {
    for (const v of SERVE) {
      if (pending.has(v.id) || !v.goal[s.era]) continue;
      const f = sim.overlay(v.id);
      let sum = 0, n = 0;
      for (const b of homes) { sum += f[cellIndex(b.x, b.z)] * b.families; n += b.families; }
      if (n && sum / n >= v.goal[s.era]) continue;
      for (const id of v.models) {
        const m = modelOf(id)!;
        if (m.era > s.era || !afford(m.cost, m.upkeep)) continue;
        if (m.w * m.d > 1 && (built.get(id) ?? 0) >= 1 + s.stats.population / 1100) continue;
        return put(id);
      }
    }
    return false;
  }
  /** syarat era berikutnya; true = masih ada yang ditabung */
  function keys(): boolean {
    if (s.stats.population < (ERA_POP[s.era + 1] ?? 1e9) * 0.45) return false;
    const id = KEY[s.era].find((k) => !built.get(k));
    if (id) put(id);
    return !!id;
  }
  /** pelengkap kota saat uang berlebih */
  function monuments(): boolean {
    for (let e = 0; e <= s.era; e++) for (const id of MUST[e]) {
      const m = modelOf(id)!;
      if (built.get(id) || !afford(m.cost * (e < s.era ? 1.2 : 2), m.upkeep)) continue;
      if (put(id)) return true;
    }
    return false;
  }
  /** true = butuh lahan baru tetapi uang atau wilayahnya belum ada */
  function zoning(): boolean {
    const left = Object.fromEntries(ZONES.map((z) => [z, 0])) as Record<ZoneId, number>;
    for (let i = 0; i < MAP * MAP; i++) {
      const v = s.grid.zone[i];
      if (!v) continue;
      const x = i % MAP, z = (i - x) / MAP;
      if (!sim.buildingAt(x, z) && ((x > 0 && linked[i - 1]) || (x < MAP - 1 && linked[i + 1]) || (z > 0 && linked[i - MAP]) || (z < MAP - 1 && linked[i + MAP]))) left[ZONES[v - 1]]++;
    }
    const need = [...ZONES].filter((z) => ZONE_ERA[z] <= s.era).sort((a, b) => s.stats.demand[b] - left[b] - s.stats.demand[a] + left[a]);
    for (const z of need) {
      // hunian padat menggantikan blok rumah baru di era besar
      if (z === 'rumah' && s.era >= 3 && s.stats.demand.apartemen > 10 && hour % 3) continue;
      if (s.stats.demand[z] > 14 && left[z] < [4, 6, 8, 10, 10][s.era]) return !open(z) && s.stats.demand[z] > 45;
    }
    return false;
  }
  function roadsUp(): void {
    const jam = sim.overlay('macet'), hit: [number, [number, number]][] = [];
    for (let i = 0; i < MAP * MAP; i++) {
      const k = s.grid.road[i];
      if (k && k < 3 && s.grid.terrain[i] !== TERRAIN.asal && (jam[i] > (k === 1 ? 45 : 62) || (s.era >= 2 && k === 1 && jam[i] > 12))) hit.push([jam[i], [i % MAP, Math.floor(i / MAP)]]);
    }
    hit.sort((a, b) => b[0] - a[0] || a[1][1] - b[1][1] || a[1][0] - b[1][0]);
    for (const [, [x, z]] of hit.slice(0, 24)) { const k = s.grid.road[cellIndex(x, z)] + 1; if (k > 2 && s.era < 2) continue; if (spare() > 200 * JT) run({ t: 'road', kind: k as RoadKind, path: [[x, z]] }); }
    // jalan utama dan dua poros tegak selalu paling lebar
    if (s.era >= 2 && spare() > 1500 * JT) for (const cells of [line(26, 40, 35, 40), line(45, 40, 54, 40), line(35, 30, 35, 50), line(45, 30, 45, 50)]) if (cells.some(([x, z]) => s.grid.road[cellIndex(x, z)] < 3)) { lay(cells, 3); break; }
  }
  /** menyeberangi sungai begitu menjadi desa */
  let crossed = false;
  function bridge(): void {
    if (crossed || s.era < 1 || spare() < 420 * JT) return;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const sx = dx > 0 ? 45 : dx < 0 ? 35 : 45, sz = dz ? 40 : 40;
      let wet = -1, dry = -1;
      for (let k = 1; k < 36; k++) {
        const x = sx + dx * k, z = sz + dz * k;
        if (!inMap(x, z)) break;
        const t = s.grid.terrain[cellIndex(x, z)];
        if (t === TERRAIN.bukit) break;
        if (t === TERRAIN.air) { if (wet < 0) wet = k; } else if (wet > 0) { dry = k; break; }
      }
      if (dry < 0 || dry - wet > 6) continue;
      const cells = line(sx, sz, sx + dx * (dry + 2), sz + dz * (dry + 2)).filter(([x, z]) => inMap(x, z));
      for (const [x, z] of cells) { const r = Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION); if (!s.regions[r]) { buy(r); return; } }
      lay(cells, 2, true);
      crossed = true;
      return;
    }
    crossed = true;
  }

  return {
    act() {
      hour++;
      survey();
      politics();
      const short = supply() || keys(), tight = zoning();
      if (!short && !tight && !services()) monuments();
      // stasiun yang masih sendirian disambung begitu kas cukup
      if (!short && s.era >= 2 && hour % 6 === 2) { const all = linkedStations(railLines(s.grid, s.buildings.values())); for (const id of ['stasiun_kereta', 'stasiun_mrt']) if ([...s.buildings.values()].some((b) => b.model === id && b.progress >= 1 && !all.has(b.id)) && railway(modelOf(id)!)) break; }
      if (hour % 12 === 7) stops();
      if (hour % 6 === 0) roadsUp();
      // bongkar bangunan kosong lalu buka lagi zonanya
      if (hour % 6 === 3) for (const b of [...s.buildings.values()]) if (b.abandoned && b.zone) {
        const rect = { x0: b.x, z0: b.z, x1: b.x + b.w - 1, z1: b.z + b.d - 1 };
        if (run({ t: 'bulldoze', rect })) run({ t: 'zone', zone: b.zone, rect });
      }
      if (hour % 8 === 0) bridge();
      // sisa blok sipil dijadikan niaga supaya tidak kosong
      if (hour % 48 === 0) for (const b of blocks) if (b.use === 'sipil' && spare() > 100 * JT) {
        let used = false;
        for (let x = b.x0; x <= b.x1; x++) if (sim.buildingAt(x, b.z0) || sim.buildingAt(x, b.z1)) used = true;
        if (used) { run({ t: 'zone', zone: 'niaga', rect: { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 } }); b.use = 'niaga'; }
      }
    },
  };
}
