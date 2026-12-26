import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { InstancedAsset, flatten, materialFor } from '../src/engine/instancing';

describe('materialFor', () => {
  it('satu turunan per jenis mesh, dan tetap mengikuti material asli', () => {
    const m = new THREE.MeshStandardMaterial({ name: 'M_x', color: '#ff0000' });
    const a = materialFor('instance', m) as THREE.MeshStandardMaterial, b = materialFor('batch', m);
    expect(materialFor('instance', m)).toBe(a);
    expect(new Set([m, a, b]).size).toBe(3);
    expect(new Set([m.id, a.id, b.id]).size).toBe(3);
    expect(a.isMeshStandardMaterial).toBe(true);
    m.color.set('#00ff00'); m.map = new THREE.Texture(); m.needsUpdate = true;   // tekstur selesai dimuat belakangan
    expect(a.color.getHexString()).toBe('00ff00');
    expect(a.map).toBe(m.map);
    expect(a.version).toBe(m.version);
  });
  it('dipakai InstancedAsset', () => {
    const material = new THREE.MeshStandardMaterial();
    const set = new InstancedAsset([{ geometry: new THREE.BoxGeometry(), material, castShadow: false }], [new THREE.Matrix4()]);
    expect((set.root.children[0] as THREE.InstancedMesh).material).toBe(materialFor('instance', material));
  });
});

describe('flatten', () => {
  const box = (w: number, h: number, d: number, x: number) => new THREE.BoxGeometry(w, h, d).translate(x, 0, 0);
  it('membuang batang tipis, mempertahankan papan tipis yang lebar, dan memberi warna titik', () => {
    const wall = mergeGeometries([box(3, 3, 0.02, 0), box(0.02, 2, 0.02, 5)])!;
    const g = flatten([{ geometry: wall, color: new THREE.Color(1, 0, 0) }, { geometry: box(1, 1, 1, 9), color: new THREE.Color(0, 0, 1) }], 0.1);
    expect(g.index!.count / 3).toBe(24);
    const c = g.getAttribute('color'), p = g.getAttribute('position');
    expect(c.count).toBe(48);
    for (let i = 0; i < c.count; i++) { expect(c.getX(i)).toBe(p.getX(i) < 5 ? 1 : 0); expect(p.getX(i) < 4.5 || p.getX(i) > 8).toBe(true); }
  });
  it('hanya segitiga di dalam drawRange', () => {
    const g = box(1, 1, 1, 0);
    g.setDrawRange(0, 6);
    expect(flatten([{ geometry: g, color: new THREE.Color() }], 0.1).index!.count).toBe(6);
  });
});
