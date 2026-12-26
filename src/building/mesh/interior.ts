/** Dalam/luar bangunan per lantai: banjir dari luar pada petak kasar yang dibatasi dinding. Dipakai aturan cutaway. */
import type { Vec2, Wall } from '../../contracts';
import { dist, lerp2, wallAt, wallLength, wallPath } from '../geometry';

const CELL = 0.2;
export type InsideFn = (p: Vec2) => boolean;

export function insideMap(walls: Wall[]): InsideFn {
  const solid = walls.filter((w) => w.kind !== 'fence' && w.height + w.base > 1.5);
  if (!solid.length) return () => false;
  const paths = solid.map(wallPath);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of paths) for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= 2 * CELL; z0 -= 2 * CELL;
  const nx = Math.ceil((x1 - x0) / CELL) + 3, nz = Math.ceil((z1 - z0) / CELL) + 3, g = new Uint8Array(nx * nz);
  const at = (x: number, z: number) => Math.floor((z - z0) / CELL) * nx + Math.floor((x - x0) / CELL);
  for (const p of paths) for (let i = 1; i < p.length; i++) {
    const n = Math.ceil(dist(p[i - 1], p[i]) / (CELL * 0.4));
    for (let k = 0; k <= n; k++) { const [x, z] = lerp2(p[i - 1], p[i], k / Math.max(1, n)); g[at(x, z)] = 1; }
  }
  const stack = [0];
  g[0] = 2;
  while (stack.length) {
    const c = stack.pop()!, x = c % nx, z = (c / nx) | 0;
    for (const [i, j] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      if (i < 0 || j < 0 || i >= nx || j >= nz || g[j * nx + i]) continue;
      g[j * nx + i] = 2; stack.push(j * nx + i);
    }
  }
  return ([x, z]) => {
    const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
    return i >= 0 && j >= 0 && i < nx && j < nz && g[j * nx + i] === 0;
  };
}

/** Contoh sepanjang dinding: normal sisi A dan apakah tiap sisi berada di dalam bangunan */
export interface Facing { n: Vec2; aIn: boolean; bIn: boolean }
export function wallFacing(w: Wall, inside: InsideFn): Facing[] {
  const L = wallLength(w), parts = Math.abs(w.bulge) < 1e-3 ? 1 : 3, out: Facing[] = [];
  for (let i = 0; i < parts; i++) {
    let a = 0, b = 0;
    const mid = wallAt(w, (L * (i + 0.5)) / parts).left;
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      const { pos, left } = wallAt(w, (L * (i + t)) / parts), d = w.thickness / 2 + CELL * 1.5;
      if (inside([pos[0] + left[0] * d, pos[1] + left[1] * d])) a++;
      if (inside([pos[0] - left[0] * d, pos[1] - left[1] * d])) b++;
    }
    out.push({ n: mid, aIn: a >= 2, bIn: b >= 2 });
  }
  return out;
}
/**
 * Dinding dipotong bila sisi yang membelakangi kamera adalah ruang dalam. view = arah pandang mendatar.
 * Ambang berbeda saat menyala dan mati (histeresis) agar tidak berkedip.
 */
export function shouldCut(f: Facing[], view: Vec2, was: boolean): boolean {
  const lim = was ? 0.12 : 0.24;
  return f.some((q) => { const k = q.n[0] * view[0] + q.n[1] * view[1]; return (k > lim && q.aIn) || (k < -lim && q.bIn); });
}
