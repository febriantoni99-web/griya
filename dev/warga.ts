/**
 * Halaman uji rumah warga, kendaraan, dan pejalan. ?s=tahap&id=warga_bambu  ?s=semua&lod=0  ?s=lalin&era=4  &jam=20
 * Dari konsol: dev.look([x,y,z], jarak, azimut, elevasi), dev.stats().
 */
import * as THREE from 'three';
import type { Manifest, Vec3 } from '../src/contracts';
import { CITIZEN_HOMES, bakeHome, cicilan } from '../src/city/homes';
import { createCityAtlas } from '../src/city/view/atlas';
import { createEngine } from '../src/engine/engine';
import { assetUrl, createAssetLibrary } from '../src/engine/assets';

const q = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#c')!, info = document.querySelector<HTMLPreElement>('#info')!;
const engine = createEngine(canvas);
engine.setQuality('medium');
engine.setDynamicResolution(false);
const manifest = (await (await fetch(assetUrl('/assets/metadata/manifest.json'))).json()) as Manifest;
const assets = createAssetLibrary(manifest, engine), atlas = createCityAtlas(assets), jam = Number(q.get('jam') ?? 9.5);
engine.setTime(jam); engine.setWeather('cerah', 0); engine.snapWeather();
engine.setScope('kota', { x0: -900, z0: -900, x1: 1400, z1: 1400 });
atlas.setNight(jam < 5.8 || jam > 18.2 ? 1 : 0);
const look = (at: Vec3, dist: number, azimut: number, elevasi: number): void => {
  const pose = { x: at[0], y: at[1], z: at[2], yaw: (azimut * Math.PI) / 180, pitch: (elevasi * Math.PI) / 180, dist }, rig = engine.rig as unknown as { goal: object; cur: object };
  Object.assign(rig.goal, pose); Object.assign(rig.cur, pose);
};
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6d8a4c', roughness: 1 }));
ground.position.y = -0.02; ground.receiveShadow = true;
engine.scene.add(ground);
const dev: Record<string, unknown> = { THREE, engine, atlas, look };
(window as unknown as { dev: unknown }).dev = dev;

const taruh = (g: THREE.BufferGeometry, x: number, z: number): void => {
  const m = new THREE.Mesh(g, atlas.material('static'));
  m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true;
  engine.scene.add(m);
};
const s = q.get('s') ?? 'semua', lod = Number(q.get('lod') ?? 0);
engine.start();
if (s === 'tahap') {
  const g = await bakeHome(atlas, assets, q.get('id') ?? 'warga_bambu');
  g.forEach((t, i) => taruh(t[Math.min(lod, t.length - 1)], i * 17, 0));
  info.textContent = `${q.get('id')} lod ${lod}: ${g.map((t) => t[lod].index!.count / 3).join(' / ')} segitiga`;
  look([34, 1.5, 0], 56, 0, 34);
} else if (s === 'semua') {
  let max = 0;
  let last = performance.now();
  const off = engine.onFrame(() => { const n = performance.now(); max = Math.max(max, n - last); last = n; });
  const t0 = performance.now();
  for (const [i, h] of CITIZEN_HOMES.entries()) { const g = await bakeHome(atlas, assets, h.id); taruh(g[4][lod], (i % 5) * 18, Math.floor(i / 5) * 22); if (i === 1) { max = 0; cicilan.terlama = 0; } }   // dua rumah pertama = pemanasan shader dan tekstur
  off();
  info.textContent = `10 rumah dipanggang ${Math.round(performance.now() - t0)} ms, jeda frame terpanjang ${Math.round(max)} ms, kerja terpanjang ${Math.round(cicilan.terlama)} ms (${cicilan.apa})`;
  look([36, 1.5, 14], 62, 0, 36);
} else {
  const { lalin } = await import('./warga-lalin');
  await lalin({ engine, assets, atlas, look, dev, info, q, jam });
}
await atlas.settled();
document.title = 'siap';
