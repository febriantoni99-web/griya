/** Alat hemat draw call: memanggang aset menjadi satu geometri per material, instancing, dan geometri statis prosedural. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Id, Vec2, Vec3 } from '../contracts';

export interface BakedPart { geometry: THREE.BufferGeometry; material: THREE.Material; castShadow: boolean }

const KEEP = ['position', 'normal', 'uv'];

/** Salinan ringan (atribut dipakai bersama) yang hanya berisi segitiga miliknya sendiri. */
function plain(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const k of KEEP) if (src.hasAttribute(k)) g.setAttribute(k, src.getAttribute(k));
  const n = Math.min(src.drawRange.count, src.index ? src.index.count : src.getAttribute('position').count);
  g.setIndex(src.index ? new THREE.BufferAttribute(src.index.array.slice(0, n), 1) : [...Array(n).keys()]);
  return g;
}

/**
 * Bayangan satu draw call per benda: semua bagian berbagi buffer titik, dan satu bagian legap (diutamakan yang dua sisi) menyimpan
 * indeks bagian legap lainnya di belakang indeksnya sendiri. drawRange membatasi gambar biasa; castAll() membukanya saat pass
 * bayangan. Mengembalikan geometri sesuai urutan masukan dan indeks bagian yang menghasilkan bayangan (-1 bila tidak ada).
 */
export function packShadow(list: { geometry: THREE.BufferGeometry; opaque: boolean; double: boolean }[]): { geometries: THREE.BufferGeometry[]; caster: number } {
  const twoSided = list.findIndex((p) => p.opaque && p.double), caster = twoSided >= 0 ? twoSided : list.findIndex((p) => p.opaque);
  const own = list.map((p) => plain(p.geometry)), merged = mergeGeometries(own);
  if (!merged) throw new Error('atribut geometri antar bagian tidak seragam');
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  const all = merged.index!.array, ranges: [number, number][] = [];
  let at = 0;
  for (const g of own) { ranges.push([at, g.index!.count]); at += g.index!.count; }
  const geometries = ranges.map(([start, count], i) => {
    const g = new THREE.BufferGeometry();
    for (const k of Object.keys(merged.attributes)) g.setAttribute(k, merged.getAttribute(k));
    g.boundingBox = merged.boundingBox;
    g.boundingSphere = merged.boundingSphere;
    const order = i === caster ? [i, ...list.flatMap((p, k) => (k !== i && p.opaque ? [k] : []))] : [i];
    const total = order.reduce((s, k) => s + ranges[k][1], 0), idx = all.slice(0, total);
    let o = 0;
    for (const k of order) { idx.set(all.subarray(ranges[k][0], ranges[k][0] + ranges[k][1]), o); o += ranges[k][1]; }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (total > count) { g.setDrawRange(0, count); g.userData = { own: count, shadow: total }; }
    return g;
  });
  return { geometries, caster };
}

const openRange: THREE.Object3D['onBeforeShadow'] = (_r, _o, _c, _s, g) => { g.drawRange.count = g.userData.shadow; };
const closeRange: THREE.Object3D['onAfterShadow'] = (_r, _o, _c, _s, g) => { g.drawRange.count = g.userData.own; };
/** Pasang pada tiap klon (kait tidak ikut tersalin oleh Object3D.clone). */
export function castAll(mesh: THREE.Mesh): void {
  mesh.castShadow = true;
  if (mesh.geometry.userData.shadow === undefined) return;
  mesh.onBeforeShadow = openRange;
  mesh.onAfterShadow = closeRange;
}

/** Gabungkan semua mesh sebuah aset (hasil instantiate) pada satu level LOD menjadi satu geometri per material. */
export function bakeAsset(root: THREE.Object3D, level: number): BakedPart[] {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const visit = (o: THREE.Object3D) => {
    if ((o as THREE.LOD).isLOD) {
      const levels = (o as THREE.LOD).levels;
      visit(levels[Math.min(level, levels.length - 1)].object);
      return;
    }
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const g = plain(mesh.geometry).clone().applyMatrix4(m.multiplyMatrices(toRoot, mesh.matrixWorld));
      const mat = mesh.material as THREE.Material, e = groups.get(mat);
      if (e) e.push(g); else groups.set(mat, [g]);
    }
    o.children.forEach(visit);
  };
  visit(root);
  const list = [...groups].map(([material, geos]) => ({ material, geometry: geos.length === 1 ? geos[0] : mergeGeometries(geos), opaque: !material.transparent, double: material.side === THREE.DoubleSide }));
  const { geometries, caster } = packShadow(list);
  return list.map(({ material }, i) => ({ material, geometry: geometries[i], castShadow: i === caster }));
}

const derived = new Map<string, WeakMap<THREE.Material, THREE.Material>>();
let derivedId = -1;
/**
 * Material yang sama, tetapi dengan catatan shader sendiri di dalam renderer. three menyimpan satu program per material, sehingga
 * material yang dipakai mesh biasa, InstancedMesh, dan BatchedMesh sekaligus memilih ulang shadernya beberapa kali tiap frame.
 * Semua nilai diwarisi langsung, jadi tekstur yang baru selesai dimuat dan perubahan warna ikut terbaca.
 */
export function materialFor(kind: 'instance' | 'batch', material: THREE.Material): THREE.Material {
  let map = derived.get(kind);
  if (!map) derived.set(kind, (map = new WeakMap()));
  let m = map.get(material);
  if (!m) map.set(material, (m = Object.create(material, { id: { value: derivedId-- } }) as THREE.Material));
  return m;
}

/**
 * Lebur bagian legap menjadi satu geometri berwarna titik (satu draw call) untuk benda jauh. Potongan lepas yang tebalnya
 * kurang dari `thin` meter pada dua arah (teralis, kawat, gagang) dibuang karena hanya sekitar dua piksel dari sana.
 */
export function flatten(parts: { geometry: THREE.BufferGeometry; color: THREE.Color }[], thin: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  for (const { geometry, color } of parts) {
    const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), tri = plain(geometry).index!.array;
    const weld = new Map<string, number>(), id = new Map<number, number>(), up: number[] = [];
    const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (const v of tri) if (!id.has(v)) {
      const key = `${Math.round(p.getX(v) * 1e4)},${Math.round(p.getY(v) * 1e4)},${Math.round(p.getZ(v) * 1e4)}`;
      let w = weld.get(key);
      if (w === undefined) { weld.set(key, (w = up.length)); up.push(w); }
      id.set(v, w);
    }
    for (let i = 0; i < tri.length; i += 3) { const a = root(id.get(tri[i])!); up[root(id.get(tri[i + 1])!)] = a; up[root(id.get(tri[i + 2])!)] = a; }
    const box = new Map<number, THREE.Box3>(), q = new THREE.Vector3();
    for (const [v, w] of id) { const r = root(w); let b = box.get(r); if (!b) box.set(r, (b = new THREE.Box3())); b.expandByPoint(q.fromBufferAttribute(p, v)); }
    const keep = new Set([...box].filter(([, b]) => { b.getSize(q); return [q.x, q.y, q.z].sort((x, y) => y - x)[1] >= thin; }).map(([r]) => r));
    const at = new Map<number, number>();
    for (let i = 0; i < tri.length; i += 3) if (keep.has(root(id.get(tri[i])!))) for (let k = 0; k < 3; k++) {
      const v = tri[i + k];
      let j = at.get(v);
      if (j === undefined) {
        at.set(v, (j = pos.length / 3));
        pos.push(p.getX(v), p.getY(v), p.getZ(v)); nor.push(n.getX(v), n.getY(v), n.getZ(v)); col.push(color.r, color.g, color.b);
      }
      idx.push(j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Sekumpulan aset yang sama; satu InstancedMesh per material. Geometri tidak dimiliki (boleh dipakai bersama). */
export class InstancedAsset {
  readonly root = new THREE.Group();
  private readonly meshes: THREE.InstancedMesh[];
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();

  constructor(parts: BakedPart[], private readonly matrices: THREE.Matrix4[], opts: { shadows?: boolean } = {}) {
    this.meshes = parts.map((p) => {
      const mesh = new THREE.InstancedMesh(p.geometry, materialFor('instance', p.material),matrices.length);
      if (p.castShadow && opts.shadows !== false) castAll(mesh);
      mesh.receiveShadow = opts.shadows !== false;
      matrices.forEach((x, i) => mesh.setMatrixAt(i, x));
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
      return mesh;
    });
  }

  /** Tinggi 0..1; 0 menyembunyikan instance. Bounding sphere sengaja tetap memakai ukuran penuh. */
  setHeight(i: number, amount: number): void {
    this.m.copy(this.matrices[i]).scale(amount <= 0 ? this.s.setScalar(0) : this.s.set(1, amount, 1));
    for (const mesh of this.meshes) { mesh.setMatrixAt(i, this.m); mesh.instanceMatrix.needsUpdate = true; }
  }

  dispose(): void { for (const mesh of this.meshes) mesh.dispose(); this.root.removeFromParent(); }
}

/** Pengumpul geometri statis per material. UV dalam meter; `uvScale` < 1 merenggangkan tekstur pada bidang jauh. */
export class StaticBatch {
  private readonly data = new Map<Id, { pos: number[]; nor: number[]; uv: number[]; idx: number[] }>();

  private of(mat: Id) {
    let d = this.data.get(mat);
    if (!d) this.data.set(mat, d = { pos: [], nor: [], uv: [], idx: [] });
    return d;
  }

  /** Empat titik berlawanan arah jarum jam dilihat dari depan. */
  quad(mat: Id, p: [Vec3, Vec3, Vec3, Vec3], n: Vec3, uv: [Vec2, Vec2, Vec2, Vec2]): this {
    const d = this.of(mat), b = d.pos.length / 3;
    for (let i = 0; i < 4; i++) { d.pos.push(...p[i]); d.nor.push(...n); d.uv.push(...uv[i]); }
    d.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    return this;
  }

  /** Bidang datar menghadap atas. */
  rect(mat: Id, x0: number, z0: number, x1: number, z1: number, y: number, uvScale = 1): this {
    if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4) return this;
    const k = uvScale;
    return this.quad(mat, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], [[x0 * k, -z1 * k], [x1 * k, -z1 * k], [x1 * k, -z0 * k], [x0 * k, -z0 * k]]);
  }

  /** Balok tanpa sisi bawah. */
  box(mat: Id, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): this {
    this.rect(mat, x0, z0, x1, z1, y1);
    this.quad(mat, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    this.quad(mat, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]]);
    this.quad(mat, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]]);
    return this.quad(mat, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
  }

  /** Kabel melengkung antara dua titik. */
  cable(mat: Id, a: Vec3, b: Vec3, sag: number, radius = 0.014, segments = 12): this {
    const d = this.of(mat), len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sides = 4;
    const sx = -(b[2] - a[2]) / len, sz = (b[0] - a[0]) / len; // arah samping mendatar
    const base = d.pos.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
      for (let j = 0; j < sides; j++) {
        const an = (j / sides) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
        d.pos.push(a[0] + (b[0] - a[0]) * t + sx * c * radius, y + s * radius, a[2] + (b[2] - a[2]) * t + sz * c * radius);
        d.nor.push(sx * c, s, sz * c);
        d.uv.push(j / sides, t * len);
      }
    }
    for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
      const p = base + i * sides + j, q = base + i * sides + ((j + 1) % sides);
      d.idx.push(p, q + sides, q, p, p + sides, q + sides);
    }
    return this;
  }

  /** Satu mesh per material. Pemanggil membuang geometrinya. */
  build(material: (id: Id) => THREE.Material, castShadow: (id: Id) => boolean): THREE.Mesh[] {
    return [...this.data].map(([id, d]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(d.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
      g.setIndex(d.idx);
      const mesh = new THREE.Mesh(g, material(id));
      mesh.name = `statis_${id}`;
      mesh.receiveShadow = true;
      mesh.castShadow = castShadow(id);
      mesh.matrixAutoUpdate = false;
      return mesh;
    });
  }
}
