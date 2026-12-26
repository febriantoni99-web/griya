/** Pemeriksa mesh untuk tes: NaN, normal, ketertutupan (tiap tepi berarah punya pasangan), volume. */
import type { Vec3 } from '../src/contracts';
import type { Part } from '../src/building/mesh/builder';

export interface MeshReport { nan: number; badNormals: number; open: number; volume: number; tris: number }

export function inspect(parts: Part[]): MeshReport {
  const verts: Vec3[] = [], cells = new Map<string, number[]>(), Q = 1e-3, TOL = 3e-5;
  const idOf = (x: number, y: number, z: number): number => {
    const c = [x, y, z].map((v) => Math.floor(v / Q));
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      for (const v of cells.get(`${c[0] + i},${c[1] + j},${c[2] + k}`) ?? []) {
        const p = verts[v];
        if (Math.abs(p[0] - x) < TOL && Math.abs(p[1] - y) < TOL && Math.abs(p[2] - z) < TOL) return v;
      }
    }
    const key = c.join(',');
    cells.set(key, [...(cells.get(key) ?? []), verts.length]);
    return verts.push([x, y, z]) - 1;
  };
  const edges = new Map<string, number>();
  const r: MeshReport = { nan: 0, badNormals: 0, open: 0, volume: 0, tris: 0 };
  for (const p of parts) {
    for (const arr of [p.pos, p.nor, p.uv]) for (const v of arr) if (!Number.isFinite(v)) r.nan++;
    for (let t = 0; t < p.pos.length; t += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.pos.subarray(t, t + 9);
      const i = [idOf(ax, ay, az), idOf(bx, by, bz), idOf(cx, cy, cz)];
      if (i[0] === i[1] || i[1] === i[2] || i[0] === i[2]) continue;
      r.tris++;
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz);
      for (let k = 0; k < 9; k += 3) if (l > 1e-7 && (nx * p.nor[t + k] + ny * p.nor[t + k + 1] + nz * p.nor[t + k + 2]) / l < 0.5) r.badNormals++;
      r.volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
      for (let k = 0; k < 3; k++) {
        const a = i[k], b = i[(k + 1) % 3], key = a < b ? `${a}_${b}` : `${b}_${a}`;
        edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
      }
    }
  }
  for (const v of edges.values()) if (v) r.open++;
  return r;
}
