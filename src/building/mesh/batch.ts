/** Penggabung geometri statis: satu mesh per lantai, lapisan dan material. Tiap entitas tetap tahu rentangnya. */
import * as THREE from 'three';
import type { Id, Kind } from '../../contracts';
import { applyCut, partGeometry, type Part } from './builder';

export type Layer = 'wall' | 'base' | 'beam' | 'ceiling' | 'roof' | 'pipe';
export interface Entity {
  kind: Kind; id: Id; level: Id; layer: Layer;
  parts: Part[];
  /** posisi hidup tiap part di dalam batch (sudah terpotong cutaway) */
  live: (Live | null)[];
  box: THREE.Box3;             // ruang lantai, ukuran penuh
  cut: number;                 // tinggi potong yang sedang berlaku, Infinity = utuh
}
interface Live { batch: Batch; start: number; pos: Float32Array; uv: Float32Array }

/** Satu entitas hanya boleh punya satu part per material agar rentangnya di batch tunggal. */
function mergeSame(parts: Part[]): Part[] {
  const by = new Map<Id, Part[]>();
  for (const p of parts) by.set(p.mat, [...(by.get(p.mat) ?? []), p]);
  const join = (l: Float32Array[]) => { const o = new Float32Array(l.reduce((s, a) => s + a.length, 0)); let k = 0; for (const a of l) { o.set(a, k); k += a.length; } return o; };
  return [...by].map(([mat, l]) => (l.length === 1 ? l[0] : {
    mat, pos: join(l.map((p) => p.pos)), nor: join(l.map((p) => p.nor)), uv: join(l.map((p) => p.uv)), side: new Uint8Array(l.flatMap((p) => [...p.side])),
    floor: l.every((p) => p.floor) ? join(l.map((p) => p.floor!)) : null,
  }));
}
export function makeEntity(kind: Kind, id: Id, level: Id, layer: Layer, raw: Part[]): Entity {
  const parts = mergeSame(raw);
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) box.expandByPoint(v.fromArray(p.pos, i));
  return { kind, id, level, layer, parts, live: parts.map(() => null), box, cut: Infinity };
}

export class Batch {
  readonly entries = new Map<Entity, number>();
  dirty = true;
  readonly mesh: THREE.Mesh;
  constructor(readonly level: Id, readonly layer: Layer, readonly mat: Id, material: THREE.Material) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.name = `${layer}:${mat}`;
    this.mesh.castShadow = !material.transparent && layer !== 'pipe';
    this.mesh.receiveShadow = layer !== 'pipe';
    this.mesh.matrixAutoUpdate = false;
    if (layer === 'pipe') this.mesh.renderOrder = 5;
  }
  rebuild(): void {
    this.dirty = false;
    this.mesh.geometry.dispose();
    let n = 0;
    for (const [e, i] of this.entries) n += e.parts[i].pos.length / 3;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const [e, i] of this.entries) {
      const p = e.parts[i], c = p.pos.length / 3;
      pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); uv.set(p.uv, o * 2);
      e.live[i] = { batch: this, start: o, pos: pos.subarray(o * 3, (o + c) * 3), uv: uv.subarray(o * 2, (o + c) * 2) };
      o += c;
    }
    const g = partGeometry({ pos, nor, uv });
    g.computeBoundingSphere();                    // ukuran penuh; potongan selalu di dalamnya
    this.mesh.geometry = g;
    for (const [e, i] of this.entries) if (e.cut < Infinity) { const l = e.live[i]!; applyCut(e.parts[i], e.cut, l.pos, l.uv); }
  }
}

/** Terapkan tinggi potong ke rentang entitas tanpa membangun ulang batch. */
export function setCut(e: Entity, cut: number): void {
  if (e.cut === cut) return;
  e.cut = cut;
  e.parts.forEach((p, i) => {
    const l = e.live[i];
    if (!l || l.batch.dirty) return;
    applyCut(p, cut, l.pos, l.uv);
    const g = l.batch.mesh.geometry, a = g.getAttribute('position') as THREE.BufferAttribute, b = g.getAttribute('uv') as THREE.BufferAttribute, n = p.pos.length / 3;
    a.addUpdateRange(l.start * 3, n * 3); a.needsUpdate = true;
    b.addUpdateRange(l.start * 2, n * 2); b.needsUpdate = true;
  });
}

export interface RayHit { t: number; part: number; tri: number }
/** Sinar terhadap entitas (ruang lantai), memakai posisi hidup. Mengembalikan jarak terdekat < max. */
export function hitEntity(e: Entity, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, out: RayHit): boolean {
  const { min, max: hi } = e.box;
  let t0 = 0, t1 = max;
  for (let a = 0; a < 3; a++) {
    const o = a === 0 ? ox : a === 1 ? oy : oz, d = a === 0 ? dx : a === 1 ? dy : dz, lo = min.getComponent(a) - 1e-4, up = hi.getComponent(a) + 1e-4;
    if (Math.abs(d) < 1e-12) { if (o < lo || o > up) return false; continue; }
    const p = (lo - o) / d, q = (up - o) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    if (t0 > t1) return false;
  }
  let best = max, found = false;
  for (let i = 0; i < e.parts.length; i++) {
    const v = e.live[i]?.pos ?? e.parts[i].pos;
    for (let k = 0; k < v.length; k += 9) {
      const ax = v[k], ay = v[k + 1], az = v[k + 2], ux = v[k + 3] - ax, uy = v[k + 4] - ay, uz = v[k + 5] - az, wx = v[k + 6] - ax, wy = v[k + 7] - ay, wz = v[k + 8] - az;
      const px = dy * wz - dz * wy, py = dz * wx - dx * wz, pz = dx * wy - dy * wx, det = ux * px + uy * py + uz * pz;
      if (det < 1e-12) continue;                  // sisi belakang dan segitiga terlipat dilewati
      const sx = ox - ax, sy = oy - ay, sz = oz - az, a = (sx * px + sy * py + sz * pz) / det;
      if (a < 0 || a > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (dx * qx + dy * qy + dz * qz) / det;
      if (b < 0 || a + b > 1) continue;
      const t = (wx * qx + wy * qy + wz * qz) / det;
      if (t > 1e-4 && t < best) { best = t; found = true; out.t = t; out.part = i; out.tri = k / 9; }
    }
  }
  return found;
}
