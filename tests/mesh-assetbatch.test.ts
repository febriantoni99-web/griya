import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AssetBatches, compact } from '../src/building/mesh/assetbatch';

const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
cam.position.set(0, 0, 5); cam.updateMatrixWorld(true);
const kayu = new THREE.MeshStandardMaterial({ name: 'kayu' }), kain = new THREE.MeshStandardMaterial({ name: 'kain', side: THREE.DoubleSide }), kaca = new THREE.MeshStandardMaterial({ name: 'kaca', transparent: true });
const box = new THREE.BoxGeometry(1, 1, 1);
const thing = (...mats: THREE.Material[]) => { const g = new THREE.Group(); for (const m of mats) g.add(new THREE.Mesh(box, m)); g.updateMatrixWorld(true); return g; };
const pools = (b: AssetBatches) => b.root.children as THREE.BatchedMesh[];
const pool = (b: AssetBatches, name: string) => pools(b).find((p) => p.name === name)!;
const at = (p: THREE.BatchedMesh, i: number) => { const m = new THREE.Matrix4(); p.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m).toArray(); };
/** volume bertanda: positif bila semua segitiga menghadap keluar */
const volume = (g: THREE.BufferGeometry, m = new THREE.Matrix4()) => {
  const p = g.getAttribute('position'), v = [0, 1, 2].map(() => new THREE.Vector3()); let s = 0;
  for (let i = 0; i < g.index!.count; i += 3) { v.forEach((x, k) => x.fromBufferAttribute(p, g.index!.getX(i + k)).applyMatrix4(m)); s += v[0].dot(v[1].clone().cross(v[2])) / 6; }
  return s;
};

describe('compact', () => {
  it('hanya mengambil rentang drawRange beserta titik yang dipakai', () => {
    const g = box.clone(); g.setDrawRange(6, 12);
    const c = compact(g, false, false);
    expect(c.index!.count).toBe(12); expect(c.getAttribute('position').count).toBe(8); expect(c.getAttribute('uv').count).toBe(8);
    for (let i = 0; i < 12; i++) for (let k = 0; k < 3; k++) expect(c.getAttribute('position').getComponent(c.index!.getX(i), k)).toBe(g.getAttribute('position').getComponent(g.index!.getX(i + 6), k));
  });
  it('varian cermin menghadap keluar setelah skala negatif', () => {
    const flip = new THREE.Matrix4().makeScale(-1, 1, 1);
    expect(volume(compact(box, false, true))).toBeCloseTo(1);
    expect(volume(compact(box, true, true), flip)).toBeCloseTo(1);
  });
});

describe('AssetBatches', () => {
  it('satu batch per material, ditambah batch bayangan satu sisi dan dua sisi', () => {
    const b = new AssetBatches();
    for (let i = 0; i < 40; i++) b.sync(b.adopt(thing(kayu, kain, kaca), true)!, true, cam);
    expect(pools(b)).toHaveLength(5);
    expect(pool(b, 'kayu').instanceCount).toBe(40);
    expect(pools(b).filter((p) => p.castShadow).map((p) => [p.name, p.instanceCount])).toEqual([['bayangan', 40], ['bayangan', 40]]);
  });
  it('benda kecil tidak menghasilkan bayangan; penanda dan mesh bertulang tidak digabung', () => {
    const b = new AssetBatches(), g = thing(kayu);
    b.sync(b.adopt(thing(kayu), false)!, true, cam);
    expect(pools(b).some((p) => p.castShadow)).toBe(false);
    g.userData.placeholder = true;
    expect(b.adopt(g, true)).toBeNull();
    const s = new THREE.Group(); s.add(new THREE.SkinnedMesh(box, kayu));
    expect(b.adopt(s, true)).toBeNull();
  });
  it('mengikuti gerak, keterlihatan, ganti material, dan melepas instance', () => {
    const b = new AssetBatches(), g = thing(kayu), m = g.children[0] as THREE.Mesh, d = b.adopt(g, true)!;
    b.sync(d, true, cam);
    g.position.x = 2; g.updateMatrixWorld(true); d.stamp++;
    b.sync(d, true, cam);
    expect(at(pool(b, 'kayu'), 0)).toEqual([2, 0, 0]); expect(at(pool(b, 'bayangan'), 0)).toEqual([2, 0, 0]);
    b.sync(d, false, cam);
    expect(pool(b, 'kayu').getVisibleAt(0)).toBe(false); expect(pool(b, 'bayangan').getVisibleAt(0)).toBe(false);
    m.material = kain;
    b.sync(d, true, cam);
    expect(pool(b, 'kayu')).toBeUndefined(); expect(at(pool(b, 'kain'), 0)).toEqual([2, 0, 0]);
    b.release(d);
    expect(pools(b).every((p) => p.castShadow && p.instanceCount === 0)).toBe(true);
  });
  it('hanya tingkat LOD yang sesuai jarak yang tampil', () => {
    const b = new AssetBatches(), lod = new THREE.LOD(), near = new THREE.Mesh(box, kayu), far = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), kayu);
    lod.addLevel(near, 0); lod.addLevel(far, 20); lod.updateMatrixWorld(true);
    const d = b.adopt(lod, true)!;
    expect(d.parts).toHaveLength(2);
    b.sync(d, true, cam);
    expect(pool(b, 'kayu').instanceCount).toBe(1);                      // tingkat jauh belum dimuat ke GPU
    lod.position.z = -40; lod.updateMatrixWorld(true); d.stamp++;
    expect(b.sync(d, true, cam)).toBe(true);
    expect([0, 1].map((i) => pool(b, 'kayu').getVisibleAt(i))).toEqual([false, true]);
    expect(b.sync(d, true, cam)).toBe(false);
  });
});
