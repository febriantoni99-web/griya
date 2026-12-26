/**
 * Versi ringkas kampung asal untuk kamera kota yang jauh: rumah pemain (dari HouseDoc-nya), rumah tetangga, pohon, dan tiang
 * menjadi satu draw call beratlas kota. Gambar rincinya (±500 draw call) hanya perlu saat kamera dekat.
 * Koordinat dunia, bukan koordinat kota.
 */
import * as THREE from 'three';
import type { AssetLibrary, HouseDoc, Id } from '../../contracts';
import { partGeometry } from '../../building/mesh/builder';
import { bentukRumah } from '../homes/bentuk';
import type { CityAtlasCore } from './atlas';

export interface HomePlacement { id: Id; x: number; y: number; z: number; rot: number }
export interface HomeScene { doc: HouseDoc; revision: number; placements: HomePlacement[] }
export interface HomeProxy {
  readonly root: THREE.Group;
  /** panggil sebelum ditampilkan; hanya bekerja bila rumah atau lingkungannya berubah */
  prepare(h: HomeScene): void;
  readonly ready: boolean;
  dispose(): void;
}

/** Rumah pemain tanpa isi ruangan: dinding, bukaan, atap, pagar, dan benda halaman sederhana. */
function houseGeometry(atlas: CityAtlasCore, assets: AssetLibrary, doc: HouseDoc): THREE.BufferGeometry | null {
  const { parts, benda } = bentukRumah(doc, 4, 1, assets);
  const list = [...parts, ...benda.flatMap((b) => b.tiru)].filter((p) => p.pos.length).map((p) => ({ mat: p.mat, geometry: partGeometry(p) }));
  if (!list.length) return null;
  const g = atlas.fuse(list);
  for (const p of list) p.geometry.dispose();
  return g;
}

export function createHomeProxy(assets: AssetLibrary, atlas: CityAtlasCore): HomeProxy {
  const root = new THREE.Group(), white = new THREE.Vector4(1, 1, 1, 1);
  root.name = 'kampung_ringkas';
  root.visible = false;
  let mesh: THREE.BatchedMesh | null = null, house: THREE.Mesh | null = null, layoutKey = '', revision = -1, doc: HouseDoc | null = null, job = 0, busy = false;

  const setup = (m: THREE.Mesh) => { m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.raycast = () => {}; };
  async function layout(list: HomePlacement[], run: number): Promise<void> {
    const ids = [...new Set(list.map((p) => p.id))], lods = await Promise.all(ids.map((id) => atlas.bake(id)));
    if (run !== job) return;
    const last = lods.map((l) => l[l.length - 1]), sum = (f: (g: THREE.BufferGeometry) => number) => last.reduce((s, g) => s + f(g), 0);
    const next = new THREE.BatchedMesh(Math.max(1, list.length), sum((g) => g.getAttribute('position').count), sum((g) => g.index!.count), atlas.material('batch'));
    next.name = 'kampung_ringkas'; next.frustumCulled = false; next.customDepthMaterial = atlas.depth;
    setup(next);
    const at = new Map(ids.map((id, i) => [id, next.addGeometry(last[i])])), m = new THREE.Matrix4();
    for (const p of list) { const i = next.addInstance(at.get(p.id)!); next.setMatrixAt(i, m.makeRotationY(p.rot).setPosition(p.x, p.y, p.z)); next.setColorAt(i, white); }
    mesh?.removeFromParent(); mesh?.dispose();
    root.add((mesh = next));
    busy = false;
  }

  return {
    root,
    get ready() { return !busy && !!mesh && !!house; },
    prepare(h) {
      if (revision !== h.revision || doc !== h.doc) {
        revision = h.revision; doc = h.doc;
        house?.removeFromParent(); house?.geometry.dispose(); house = null;
        try {
          const g = houseGeometry(atlas, assets, h.doc);
          house = new THREE.Mesh(g ?? new THREE.BufferGeometry(), atlas.material('static'));
          house.name = 'rumah_ringkas'; house.visible = !!g;
          setup(house); root.add(house);
        } catch (e) { console.warn('Rumah pemain tidak bisa diringkas, memakai gambar rincinya', e); }
      }
      const key = h.placements.map((p) => `${p.id}${p.x.toFixed(1)},${p.z.toFixed(1)}`).join('|');
      if (key !== layoutKey) {
        layoutKey = key; busy = true;
        layout(h.placements, ++job).catch((e) => console.warn('Kampung asal tidak bisa diringkas', e));
      }
    },
    dispose() { job++; mesh?.dispose(); house?.geometry.dispose(); root.removeFromParent(); },
  };
}
