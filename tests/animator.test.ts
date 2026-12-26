import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CharacterAnimator } from '../src/characters/animator';
import type { AssetMeta, CharacterState } from '../src/contracts';

const mesh = (name: string, material: string): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: material }));
  m.name = name;
  return m;
};
/** Pakaian bermaterial ganda, seperti hasil GLTFLoader: grup dengan anggota <nama> dan <nama>_1 */
const multi = (name: string, ...materials: string[]): THREE.Group => {
  const g = new THREE.Group();
  g.name = name;
  materials.forEach((m, i) => g.add(mesh(i ? `${name}_${i}` : name, m)));
  return g;
};
const shown = (root: THREE.Object3D, name: string): boolean[] => {
  const out: boolean[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    let vis = true, hit = false;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) { vis &&= p.visible; hit ||= p.name === name; }
    if (hit) out.push(vis);
  });
  return out;
};

test('semua bagian pakaian bermaterial ganda tampil dan gaya lain tersembunyi', () => {
  const scene = new THREE.Group();
  scene.add(mesh('BODY', 'C_skin'), multi('BOTTOM_celana_pendek', 'C_bottom', 'C_skin'), mesh('BOTTOM_celana_panjang', 'C_bottom'),
    multi('HAIR_kuncir_dua', 'C_hair', 'C_headwear'), mesh('HAIR_bob', 'C_hair'));
  const look: CharacterState['look'] = { skin: '#a06c48', hair: 'kuncir_dua', hairColor: '#111111', top: 'kaos', bottom: 'celana_pendek', topColor: '#ffffff', bottomColor: '#223344' };
  const a = new CharacterAnimator({ scene, animations: [] }, { dims: [0.4, 1.3, 0.3] } as unknown as AssetMeta, look);
  expect(shown(a.root, 'BOTTOM_celana_pendek')).toEqual([true, true]);
  expect(shown(a.root, 'HAIR_kuncir_dua')).toEqual([true, true]);
  expect(shown(a.root, 'BOTTOM_celana_panjang')).toEqual([false]);
  a.applyLook({ ...look, bottom: 'celana_panjang', hair: 'bob' });
  expect(shown(a.root, 'BOTTOM_celana_pendek')).toEqual([false, false]);
  expect(shown(a.root, 'BOTTOM_celana_panjang')).toEqual([true]);
  expect(shown(a.root, 'HAIR_kuncir_dua')).toEqual([false, false]);
});
