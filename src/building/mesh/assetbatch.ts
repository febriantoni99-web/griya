/**
 * Menggambar semua item dan bukaan lewat satu BatchedMesh per material (satu draw call), ditambah dua untuk bayangan.
 * Objek aslinya tetap ada di pohon, tersembunyi, sebagai sumber matriks, bagian bergerak, LOD, dan pick.
 */
import * as THREE from 'three';
import { materialFor } from '../../engine/instancing';

/** Hanya titik dan segitiga yang benar-benar dipakai; geometri aset berbagi buffer dan dibatasi drawRange. */
export function compact(src: THREE.BufferGeometry, mirrored: boolean, positionOnly: boolean): THREE.BufferGeometry {
  const position = src.getAttribute('position'), total = src.index ? src.index.count : position.count, start = src.drawRange.start, n = Math.max(0, Math.min(src.drawRange.count, total - start));
  const at = new Map<number, number>(), order: number[] = [], index = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const k = start + (mirrored && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i), v = src.index ? src.index.getX(k) : k;   // cermin membalik arah putar segitiga
    let j = at.get(v);
    if (j === undefined) { at.set(v, (j = order.length)); order.push(v); }
    index[i] = j;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, size] of positionOnly ? ([['position', 3]] as const) : ([['position', 3], ['normal', 3], ['uv', 2]] as const)) {
    const a = src.getAttribute(name), out = new Float32Array(order.length * size);
    if (a) order.forEach((v, i) => { for (let c = 0; c < size; c++) out[i * size + c] = a.getComponent(v, c); });
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

class Pool extends THREE.BatchedMesh {
  private readonly ids = new Map<string, number>();
  private verts = 0;
  private indices = 0;
  private room = 16;
  private roomV = 0;
  private roomI = 0;
  count = 0;

  constructor(material: THREE.Material, private readonly shadowOnly = false) {
    super(16, 3, 3, materialFor('batch', material));
    this.name = shadowOnly ? 'bayangan' : material.name;
    this.frustumCulled = false;                       // tiap instance sudah disaring sendiri
    this.sortObjects = material.transparent;
    this.castShadow = shadowOnly;
    this.receiveShadow = !shadowOnly;
    this.matrixAutoUpdate = false;
    this.raycast = () => {};
  }
  put(src: THREE.BufferGeometry, mirrored: boolean): number {
    const key = mirrored ? `${src.uuid}|m` : src.uuid;
    let id = this.ids.get(key);
    if (id === undefined) {
      const g = compact(src, mirrored, this.shadowOnly), v = g.getAttribute('position').count, n = g.index!.count;
      if (this.verts + v > this.roomV || this.indices + n > this.roomI) {
        this.roomV = Math.max(this.verts + v, Math.ceil(this.roomV * 1.5)); this.roomI = Math.max(this.indices + n, Math.ceil(this.roomI * 1.5));
        this.setGeometrySize(this.roomV, this.roomI);
      }
      this.verts += v; this.indices += n;
      this.ids.set(key, (id = this.addGeometry(g)));
    }
    if (this.count >= this.room) this.setInstanceCount((this.room *= 2));
    this.count++;
    return this.addInstance(id);
  }
  drop(instance: number): void { this.deleteInstance(instance); this.count--; }
  override onBeforeRender(...a: Parameters<THREE.BatchedMesh['onBeforeRender']>): void {
    if (this.shadowOnly) (this as unknown as { _multiDrawCount: number })._multiDrawCount = 0;   // tidak ada di gambar utama
    else super.onBeforeRender(...a);
  }
}

interface Link { pool: Pool; id: number; shadow: Pool | null; shadowId: number; material: THREE.Material; mirrored: boolean; stamp: number; shown: boolean }
interface DrawnPart { mesh: THREE.Mesh; level: THREE.Object3D | null; link: Link | null }
/** Satu aset terpasang. Naikkan `stamp` setiap kali matriks dunianya berubah. */
export interface Drawn { parts: DrawnPart[]; lods: THREE.LOD[]; stamp: number; shadow: boolean }

export class AssetBatches {
  readonly root = new THREE.Group();
  private readonly pools = new Map<THREE.Material, Pool>();
  private readonly shadowMats = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })];
  private readonly shadows: (Pool | null)[] = [null, null];
  constructor() { this.root.name = 'aset'; }

  /** null bila objek harus digambar biasa (kotak penanda, mesh bertulang). */
  adopt(obj: THREE.Object3D, shadow: boolean): Drawn | null {
    if (obj.userData.placeholder) return null;
    const d: Drawn = { parts: [], lods: [], stamp: 1, shadow };
    let ok = true;
    const visit = (o: THREE.Object3D, level: THREE.Object3D | null): void => {
      if ((o as THREE.LOD).isLOD) { d.lods.push(o as THREE.LOD); for (const l of (o as THREE.LOD).levels) visit(l.object, l.object); return; }
      const m = o as THREE.Mesh;
      if (m.isMesh) { if ((m as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(m.material)) ok = false; else d.parts.push({ mesh: m, level, link: null }); }
      for (const c of o.children) visit(c, level);
    };
    visit(obj, null);
    return ok ? d : null;
  }

  private link(p: DrawnPart, shadow: boolean): Link {
    const material = p.mesh.material as THREE.Material, mirrored = p.mesh.matrixWorld.determinant() < 0;
    let pool = this.pools.get(material);
    if (!pool) { this.pools.set(material, (pool = new Pool(material))); this.root.add(pool); }
    let cast: Pool | null = null;
    if (shadow && !material.transparent) {
      const k = material.side === THREE.DoubleSide ? 1 : 0;
      cast = this.shadows[k];
      if (!cast) { cast = this.shadows[k] = new Pool(this.shadowMats[k], true); this.root.add(cast); }
    }
    return { pool, id: pool.put(p.mesh.geometry, mirrored), shadow: cast, shadowId: cast ? cast.put(p.mesh.geometry, mirrored) : -1, material, mirrored, stamp: 0, shown: true };
  }
  private unlink(p: DrawnPart): void {
    const l = p.link;
    if (!l) return;
    p.link = null;
    l.pool.drop(l.id);
    l.shadow?.drop(l.shadowId);
    if (!l.pool.count) { this.pools.delete(l.material); l.pool.removeFromParent(); l.pool.dispose(); }
  }

  /** Samakan instance dengan keadaan objek. Mengembalikan true bila tingkat LOD berganti. */
  sync(d: Drawn, visible: boolean, camera: THREE.Camera): boolean {
    let changed = false;
    if (visible) for (const l of d.lods) l.update(camera);
    for (const p of d.parts) {
      const show = visible && (!p.level || p.level.visible) && p.mesh.visible;
      let l = p.link;
      if (!show) { if (l?.shown) { this.show(l, false); changed = true; } continue; }
      if (l && (l.material !== p.mesh.material || (l.stamp !== d.stamp && l.mirrored !== p.mesh.matrixWorld.determinant() < 0))) { this.unlink(p); l = null; }
      if (!l) { l = p.link = this.link(p, d.shadow); changed = true; }
      if (l.stamp !== d.stamp) {
        l.stamp = d.stamp;
        l.pool.setMatrixAt(l.id, p.mesh.matrixWorld);
        l.shadow?.setMatrixAt(l.shadowId, p.mesh.matrixWorld);
      }
      if (!l.shown) { this.show(l, true); changed = true; }
    }
    return changed;
  }
  private show(l: Link, on: boolean): void { l.shown = on; l.pool.setVisibleAt(l.id, on); l.shadow?.setVisibleAt(l.shadowId, on); }

  release(d: Drawn): void { for (const p of d.parts) this.unlink(p); }

  dispose(): void {
    for (const p of [...this.pools.values(), ...this.shadows]) p?.dispose();
    for (const m of this.shadowMats) m.dispose();
    this.pools.clear();
    this.root.removeFromParent(); this.root.clear();
  }
}
