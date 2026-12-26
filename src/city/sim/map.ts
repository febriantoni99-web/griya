/** Peta dari seed: sungai, pesisir, dan bukit. Hanya aritmetika biasa supaya sama persis di semua mesin. */
import { nextRandom } from '../../simulation/time';
import { cellIndex, HOME, MAP, TERRAIN } from '../types';

/** lahan yang pasti datar dan kering di sekitar kampung asal */
export const SAFE = { lo: 24, hi: 56 } as const;

/** garis berliku: titik acak tiap `every` petak, disambung lurus */
function wander(r: { rng: number }, every: number, lo: number, hi: number): number[] {
  const n = Math.ceil(MAP / every) + 1, p = Array.from({ length: n + 1 }, () => lo + nextRandom(r) * (hi - lo));
  return Array.from({ length: MAP }, (_, t) => { const k = Math.floor(t / every), u = (t % every) / every; return p[k] * (1 - u) + p[k + 1] * u; });
}

export function makeTerrain(seed: number): Uint8Array {
  const g = new Uint8Array(MAP * MAP), r = { rng: seed >>> 0 };
  const upright = nextRandom(r) < 0.5, side = nextRandom(r) < 0.5 ? -1 : 1, coastLow = nextRandom(r) < 0.5;
  // u = sepanjang sungai, v = melintang; tegak: u = z, v = x
  const at = (u: number, v: number) => (upright ? cellIndex(v, u) : cellIndex(u, v));
  const base = 23 + nextRandom(r) * 3, bend = wander(r, 11, -4, 4), wide = wander(r, 9, 2, 4.4);
  let p0 = -1, p1 = -1;
  for (let u = 0; u < MAP; u++) {
    const n = Math.max(2, Math.min(4, Math.floor(wide[u]))), v0 = Math.round(40 + side * Math.max(20, base + bend[u]) - n / 2);
    let a = v0, b = v0 + n - 1;
    if (u > 0) { if (a > p1) a = p1; if (b < p0) b = p0; }                 // belokan tajam tetap tersambung lewat sisi petak
    for (let v = a; v <= b; v++) g[at(u, v)] = TERRAIN.air;
    p0 = v0; p1 = v0 + n - 1;
  }
  const depth = wander(r, 8, 4, 10);
  for (let v = 0; v < MAP; v++) for (let k = 0; k < Math.floor(depth[v]); k++) g[at(coastLow ? k : MAP - 1 - k, v)] = TERRAIN.air;
  // bukit: derau halus yang menguat ke arah tepi
  const L = 8, row = MAP / L + 2, noise = Array.from({ length: row * row }, () => nextRandom(r));
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    const i = cellIndex(x, z);
    if (g[i] || (x >= SAFE.lo && x <= SAFE.hi && z >= SAFE.lo && z <= SAFE.hi)) continue;
    const a = Math.floor(x / L), b = Math.floor(z / L), fx = (x % L) / L, fz = (z % L) / L, q = (p: number, o: number) => noise[(b + o) * row + a + p];
    const n = (q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fz) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fz;
    if (n * 13 - 3.5 > Math.min(x, z, MAP - 1 - x, MAP - 1 - z)) g[i] = TERRAIN.bukit;
  }
  for (let z = HOME.z0; z <= HOME.z1; z++) for (let x = HOME.x0; x <= HOME.x1; x++) g[cellIndex(x, z)] = TERRAIN.asal;
  return g;
}
