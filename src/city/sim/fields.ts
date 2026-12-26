/** Peta pengaruh per petak: layanan, polusi, kemacetan, dan nilai lahan. */
import { isTerminal, linkedStations, railLines, stationKind } from '../rel';
import { cellIndex, HOME, inMap, MAP, RAIL, ROAD, TERRAIN, type Building, type ServiceId } from '../types';
import { active, CELLS, center, clamp, DIRS, frontCells, onNet, roadNet, type World } from './world';

interface Disc { r: number; dx: Int8Array; dz: Int8Array; off: Int16Array; fall: Uint8Array }   // fall: persen kekuatan, 100 di pusat
const discs = new Map<number, Disc>();
function disc(r: number): Disc {
  let d = discs.get(r);
  if (d) return d;
  const dx: number[] = [], dz: number[] = [], fall: number[] = [];
  for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
    const q = Math.sqrt(x * x + z * z);
    if (q <= r) { dx.push(x); dz.push(z); fall.push(Math.round(100 - (q / (r + 1)) * 65)); }
  }
  discs.set(r, (d = { r, off: Int16Array.from(dx, (x, k) => dz[k] * MAP + x), dx: Int8Array.from(dx), dz: Int8Array.from(dz), fall: Uint8Array.from(fall) }));
  return d;
}

/** Layanan berlapis dengan hasil menurun: 100 - perkalian kekurangan. */
export function coverage(w: World, id: ServiceId): void {
  const acc = new Int32Array(CELLS), fund = w.s.funding[id];
  // stasiun tanpa jalur hanya loket; yang tersambung makin berguna bila jalurnya punya banyak stasiun
  const linked = id === 'transit' ? linkedStations(railLines(w.s.grid, w.s.buildings.values())) : null;
  let buses = 0;
  for (const b of w.s.buildings.values()) {
    const m = b.abandoned || b.fire ? undefined : active(b);
    if (!m?.service) continue;
    for (const v of m.service) {
      if (v.id !== id) continue;
      const staffed = m.jobs > 2 ? Math.min(1, 0.55 + (b.workers / m.jobs) * 0.75) : 1;
      const line = linked && stationKind(m.id) ? (linked.has(b.id) ? 1.08 + Math.min(6, linked.get(b.id)!) * 0.03 : 0.8) : 1;
      if (linked && isTerminal(m.id)) buses = Math.max(buses, m.id === 'terminal_bus' ? 34 : 26);
      const s = Math.min(97, Math.round((v.strength * line * (m.zone || m.category === 'asal' ? 100 : 40 + fund * 0.6) * staffed * (b.powered ? 1 : 0.55)) / 100));
      const { r, off, dx, dz, fall } = disc(v.radius), cx = b.x + (b.w >> 1), cz = b.z + (b.d >> 1), at = cz * MAP + cx, n = off.length;
      if (cx >= r && cz >= r && cx < MAP - r && cz < MAP - r) for (let k = 0; k < n; k++) { const i = at + off[k]; acc[i] += (((10000 - acc[i]) * s * fall[k]) / 10000) | 0; }
      else for (let k = 0; k < n; k++) {
        const x = cx + dx[k], z = cz + dz[k];
        if (x < 0 || z < 0 || x >= MAP || z >= MAP) continue;
        const i = z * MAP + x;
        acc[i] += (((10000 - acc[i]) * s * fall[k]) / 10000) | 0;
      }
    }
  }
  // halte memperluas jangkauan terminal ke jalan-jalan kota
  if (buses) {
    const { rail } = w.s.grid, net = roadNet(w), o = disc(6), s = Math.round((buses * (40 + fund * 0.6)) / 100);
    for (let i = 0; i < CELLS; i++) if (rail[i] & RAIL.halte && net[i]) {
      const x = i % MAP, z = (i - x) / MAP;
      for (let k = 0; k < o.dx.length; k++) if (inMap(x + o.dx[k], z + o.dz[k])) { const j = i + o.off[k]; acc[j] += (((10000 - acc[j]) * s * o.fall[k]) / 10000) | 0; }
    }
  }
  const out = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) out[i] = Math.round(acc[i] / 100);
  w.f[id] = out;
}

export function pollution(w: World): void {
  const acc = new Uint16Array(CELLS), { terrain } = w.s.grid, taman = w.f.taman, macet = w.f.macet;
  for (const b of w.s.buildings.values()) {
    const m = b.abandoned ? undefined : active(b);
    if (!m?.pollution) continue;
    const o = disc(4 + Math.floor(m.pollution / 11)), cx = b.x + (b.w >> 1), cz = b.z + (b.d >> 1);
    for (let k = 0; k < o.dx.length; k++) {
      const x = cx + o.dx[k], z = cz + o.dz[k];
      if (inMap(x, z)) acc[z * MAP + x] += Math.max(0, Math.floor((m.pollution * (o.fall[k] - 35)) / 65));
    }
  }
  const out = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) out[i] = Math.round(clamp(acc[i] + macet[i] * 0.12 - taman[i] * 0.12 - (terrain[i] === TERRAIN.bukit ? 10 : 0)));
  w.f.polusi = out;
}

const CAPACITY = [0, 45, 140, 420];
/** petak jalan tempat bangunan keluar-masuk */
function gate(w: World, b: Building): number {
  for (let k = 0; k < 4; k++) for (const [x, z] of frontCells(b.x, b.z, b.w, b.d, (b.rot + k) % 4)) if (onNet(w, x, z)) return cellIndex(x, z);
  return -1;
}
/**
 * Perjalanan mengalir di pohon jalan menuju pusat kota dan memudar 9% per petak, jadi jalan yang dilalui banyak
 * orang paling padat. Murah: satu kali telusur jalan, bukan pencarian rute tiap warga.
 */
export function congestion(w: World): void {
  const { road, terrain } = w.s.grid, net = roadNet(w), load = new Float64Array(CELLS), parent = new Int32Array(CELLS).fill(-1), order: number[] = [];
  for (const b of w.s.buildings.values()) {
    const m = b.abandoned ? undefined : active(b);
    if (!m || m.category === 'asal') continue;
    const trips = ((w.residents.get(b.id)?.length ?? 0) * 0.5 + b.workers * (m.zone === 'niaga' ? 1.9 : 0.7))
      * (1 - w.f.transit[center(b)] * 0.0055) * (1 - clamp(w.m.eff.lancar, -40, 60) * 0.006);
    const g = trips > 0 ? gate(w, b) : -1;
    if (g >= 0) load[g] += trips;
  }
  const root = cellIndex(HOME.cx, HOME.road);
  parent[root] = root; order.push(root);
  for (let q = 0; q < order.length; q++) {
    const i = order[q], x = i % MAP, z = (i - x) / MAP;
    for (const [dx, dz] of DIRS) {
      if (!inMap(x + dx, z + dz)) continue;
      const j = cellIndex(x + dx, z + dz);
      if (net[j] && parent[j] < 0) { parent[j] = i; order.push(j); }
    }
  }
  for (let q = order.length - 1; q > 0; q--) load[parent[order[q]]] += load[order[q]] * 0.91;
  const out = new Uint8Array(CELLS);
  let sum = 0, weight = 0;
  for (const i of order) {
    const cap = CAPACITY[terrain[i] === TERRAIN.asal ? ROAD.raya : road[i]] || 45, v = clamp((load[i] / cap) * 100);
    out[i] = Math.round(v);
    sum += v * load[i]; weight += load[i];
  }
  // sebarkan ke petak di tepi jalan supaya terbaca oleh nilai lahan dan tampilan
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    const i = cellIndex(x, z);
    if (road[i]) continue;
    let v = 0;
    for (const [dx, dz] of DIRS) if (inMap(x + dx, z + dz)) { const j = cellIndex(x + dx, z + dz); if (road[j] && out[j] > v) v = out[j]; }
    out[i] = v;
  }
  w.f.macet = out;
  w.s.stats.lancar = Math.round(clamp(100 - (weight ? sum / weight : 0) * 0.85 + w.m.eff.lancar * 0.4));
}

export function landValue(w: World): void {
  const f = w.f, near = new Int16Array(CELLS), out = new Uint8Array(CELLS), era = w.s.era;
  for (const b of w.s.buildings.values()) {
    const m = active(b), v = b.abandoned ? -14 : m?.category === 'landmark' ? 14 : m?.id === 'balai_kota' || m?.id === 'istana_gubernur' ? 10 : 0;
    if (!v) continue;
    const o = disc(v < 0 ? 3 : 8), cx = b.x + (b.w >> 1), cz = b.z + (b.d >> 1);
    for (let k = 0; k < o.dx.length; k++) {
      const x = cx + o.dx[k], z = cz + o.dz[k];
      if (inMap(x, z)) near[z * MAP + x] += Math.round((v * o.fall[k]) / 100);
    }
  }
  for (let i = 0; i < CELLS; i++) {
    out[i] = Math.round(clamp(16 + era * 3 + f.taman[i] * 0.2 + f.belanja[i] * 0.14 + f.transit[i] * 0.12 + f.pendidikan[i] * 0.1 + f.kesehatan[i] * 0.08 + f.polisi[i] * 0.08
      + f.ibadah[i] * 0.04 + (w.nearWater[i] ? 7 : 0) + clamp(near[i], -30, 26) - f.polusi[i] * 0.45 - f.macet[i] * 0.07));
  }
  f.nilai = out;
}
