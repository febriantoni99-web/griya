/**
 * Halaman uji asset-runtime dengan engine tiruan.
 *   ?mode=katalog  semua aset manifest berjajar      ?mode=hood  lingkungan (bawaan)
 *   &w=10&d=15 ukuran kavling   &night=1   &q=low|medium|high|ultra   &rusak=1 satu aset sengaja 404
 *   &asli=1&jam=19 memakai engine render sungguhan
 * Aset environment yang belum ada di manifest diganti balok tiruan (id sama).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetMeta, CameraMode, Engine, Manifest, Quality, Vec3 } from '../src/contracts';
import { createAssetLibrary, assetUrl } from '../src/engine/assets';
import { createNeighborhood, type Neighborhood } from '../src/engine/neighborhood';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const page = document.querySelector<HTMLCanvasElement>('#c')!;
const real = q.has('asli') ? (await import('../src/engine/engine')).createEngine(page) : null;
const canvas = real ? document.createElement('canvas') : page, info = document.querySelector<HTMLPreElement>('#info')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.info.autoReset = false;
const scene = real?.scene ?? new THREE.Scene();
if (!real) {
scene.background = new THREE.Color('#a9c9e2');
scene.fog = new THREE.Fog('#c3d6e2', 90, 320);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
}
const sun = new THREE.DirectionalLight('#fff1d8', 3.4), hemi = new THREE.HemisphereLight('#cfe4ff', '#6d7a4a', 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 140 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
if (!real) scene.add(sun, sun.target, hemi);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 900), controls = new OrbitControls(camera, canvas);

const frames: ((dt: number, t: number) => void)[] = [];
const state = { quality: (q.get('q') ?? 'medium') as Quality, cameraMode: 'orbit' as CameraMode };
const engine = real ?? {
  renderer, scene, canvas, camera,
  get quality() { return state.quality; }, get cameraMode() { return state.cameraMode; },
  onFrame(fn: (dt: number, t: number) => void) { frames.push(fn); return () => { frames.splice(frames.indexOf(fn), 1); }; },
} as unknown as Engine;

/* ---- pengganti aset environment ---- */
const fake = new Map<string, () => THREE.Group>();
function dummy(id: string, dims: Vec3, parts: [string, Vec3, Vec3][]): AssetMeta {
  fake.set(`/tiruan/${id}`, () => {
    const g = new THREE.Group();
    for (const [mat, size, at] of parts) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ name: `M_${mat}` }));
      m.position.set(at[0], at[1] + size[1] / 2, at[2]);
      g.add(m);
    }
    const root = new THREE.Group(); root.add(g); g.name = 'LOD0';
    const scene = new THREE.Group(); scene.add(root);
    return scene;
  });
  return {
    id, name: id, pack: 'environment', category: id, placement: 'ground', dims, bbox: { min: [-dims[0] / 2, 0, -dims[2] / 2], max: [dims[0] / 2, dims[1], dims[2] / 2] },
    price: 0, styles: [], tags: [], materials: parts.map((p) => p[0]), colliders: [], snapPoints: [], interactionPoints: [], movingParts: [],
    glb: `/tiruan/${id}`, thumb: '', blend: '', lods: [{ level: 0, tris: 12 * parts.length }], version: 1,
  };
}
const house = (id: string, w: number, h: number, d: number, wall: string, roof: string) => dummy(id, [w, h, d], [
  [wall, [w - 0.8, h - 1.4, d - 0.8], [0, 0, 0]], [roof, [w, 0.5, d], [0, h - 1.4, 0]], [roof, [w * 0.6, 0.9, d * 0.7], [0, h - 0.9, 0]],
  ['kaca_bening', [1.6, 1.3, 0.1], [-w / 4, 0.9, d / 2 - 0.38]], ['kaca_bening', [1.6, 1.3, 0.1], [w / 4, 0.9, d / 2 - 0.38]], ['kayu_jati', [1, 2.1, 0.1], [0, 0, d / 2 - 0.38]],
]);
const DUMMIES = [
  house('rumah_tetangga_a', 9, 5.5, 11, 'cat_krem', 'genteng_tanah'), house('rumah_tetangga_b', 8, 7.5, 10, 'cat_hijau_sage', 'genteng_beton'), house('rumah_tetangga_c', 10, 5, 12, 'cat_biru_langit', 'genteng_tanah'),
  dummy('tiang_listrik', [1.6, 8, 0.3], [['beton_ekspos', [0.25, 8, 0.25], [0, 0, 0]], ['baja_hitam', [1.6, 0.12, 0.12], [0, 7.7, 0]]]),
  dummy('lampu_jalan', [0.2, 6, 2], [['baja_putih', [0.12, 6, 0.12], [0, 0, -0.9]], ['baja_putih', [0.08, 0.08, 1.8], [0, 5.8, 0]], ['lampu_hangat', [0.2, 0.08, 0.5], [0, 5.72, 0.75]]]),
  dummy('pos_ronda', [2.6, 2.9, 2.6], [['kayu_jati', [2.2, 0.5, 2.2], [0, 0, 0]], ['kayu_jati', [0.1, 2.4, 0.1], [1, 0, 1]], ['kayu_jati', [0.1, 2.4, 0.1], [-1, 0, 1]], ['kayu_jati', [2.2, 2.4, 0.1], [0, 0, -1]], ['genteng_tanah', [2.6, 0.5, 2.6], [0, 2.4, 0]]]),
  dummy('warung_kelontong', [4, 3.2, 3.5], [['cat_kuning', [3.6, 2.7, 3], [0, 0, -0.2]], ['atap_spandek', [4, 0.15, 3.5], [0, 2.7, 0]], ['lampu_putih', [1, 0.08, 0.1], [0, 2.5, 1.35]]]),
  dummy('gerobak_bakso', [1.8, 2, 0.9], [['plastik_biru', [1.6, 0.8, 0.7], [0, 0.4, 0]], ['kaca_bening', [0.8, 0.6, 0.6], [-0.3, 1.2, 0]], ['kayu_putih', [1.8, 0.08, 0.9], [0, 1.9, 0]]]),
  dummy('motor_bebek', [0.7, 1.1, 1.9], [['plastik_merah', [0.35, 0.7, 1.4], [0, 0.3, 0]], ['karet_hitam', [0.1, 0.55, 1.9], [0, 0, 0]]]),
  dummy('mobil_keluarga', [1.8, 1.7, 4.4], [['aluminium', [1.8, 0.8, 4.4], [0, 0.3, 0]], ['kaca_bening', [1.6, 0.6, 2.6], [0, 1.1, -0.3]], ['karet_hitam', [1.7, 0.6, 0.6], [0, 0, 1.4]], ['karet_hitam', [1.7, 0.6, 0.6], [0, 0, -1.4]]]),
];

const manifest = (await (await fetch(assetUrl('/assets/metadata/manifest.json'))).json()) as Manifest;
const known = new Set(manifest.assets.map((a) => a.id));
const dummies = DUMMIES.filter((d) => !known.has(d.id));
if (q.has('rusak')) manifest.assets[1].glb = '/assets/game-glb/tidak/ada.glb';
manifest.assets.push(...dummies);
const gltf = new GLTFLoader(), bitmaps = new THREE.ImageBitmapLoader();
bitmaps.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
const lib = dummies.length === 0 ? createAssetLibrary(manifest, engine) : createAssetLibrary(manifest, engine, {
  gltf: async (url) => { const f = fake.get(url); return f ? { scene: f(), animations: [] } : gltf.loadAsync(url); },
  texture: async (url) => { const t = new THREE.Texture(await bitmaps.loadAsync(url)); t.flipY = false; return t; },
});

let hood: Neighborhood | null = null, label = '';
const W = num('w', 10), D = num('d', 15);
function view(target: Vec3, distance: number, az = 35, el = 32): void {
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  controls.target.set(...target);
  camera.position.set(target[0] + Math.sin(a) * Math.cos(e) * distance, target[1] + Math.sin(e) * distance, target[2] + Math.cos(a) * Math.cos(e) * distance);
  controls.update();
}
function setNight(n: boolean): void {
  hood?.setNight(n);
  if (real) return;
  sun.intensity = n ? 0.12 : 3.4; hemi.intensity = n ? 0.12 : 0.9; scene.environmentIntensity = n ? 0.05 : 0.45;
  (scene.background as THREE.Color).set(n ? '#0d1526' : '#a9c9e2'); scene.fog!.color.set(n ? '#0d1526' : '#c3d6e2');
}

if (q.get('mode') === 'katalog') {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfcac0', roughness: 0.9 }));
  floor.receiveShadow = true;
  scene.add(floor);
  const list = manifest.assets.filter((a) => a.pack !== 'environment' && (!q.has('pack') || a.pack === q.get('pack')));
  let x = 0, z = 0, deep = 0;
  const t0 = performance.now();
  await lib.preload(list.map((a) => a.id), (a, b) => { label = `muat ${a}/${b}`; });
  label = `${list.length} aset, ${Math.round(performance.now() - t0)} ms`;
  for (const a of list) {
    if (x > 0 && x + a.dims[0] > 14) { x = 0; z += deep + 0.7; deep = 0; }
    const o = await lib.instantiate(a.id);
    o.position.set(x - a.bbox.min[0], a.placement === 'ceiling' ? a.dims[1] + 0.4 : a.placement === 'wall' ? 0.8 : 0, z - a.bbox.min[2]);
    scene.add(o);
    x += a.dims[0] + 0.5; deep = Math.max(deep, a.dims[2]);
  }
  sun.target.position.set(7, 0, z / 2);
  view([7, 0.5, z / 2 + 1], num('dist', 16), num('az', 20), num('el', 38));
} else {
  hood = createNeighborhood(engine, lib, { id: 'uji', name: 'uji', width: W, depth: D, price: 0 });
  scene.add(hood.root);
  // rumah pemain tiruan supaya halangan kamera terlihat
  const own = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 3.2, D * 0.55), new THREE.MeshStandardMaterial({ color: '#d8876a' }));
  own.position.set(W / 2, 1.6, D * 0.42); own.castShadow = own.receiveShadow = true;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b7c48c' }));
  pad.position.set(W / 2, 0, D / 2); pad.receiveShadow = true;
  scene.add(own, pad);
  sun.target.position.set(W / 2, 0, D / 2);
  view([W / 2, 1, D / 2], num('dist', Math.max(W, D) * 1.25), num('az', 25), num('el', 32));
  setNight(q.get('night') === '1');
}
sun.position.copy(sun.target.position).add(new THREE.Vector3(24, 40, 26));

let last = performance.now(), acc = 0, count = 0, fps = 0;
function step(dt: number): void {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  for (const f of frames) f(dt, performance.now() / 1000);
  hood?.update(dt);
  renderer.info.reset();
  renderer.render(scene, camera);
}
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  step(dt);
  acc += dt; count++;
  if (acc > 0.5) { fps = count / acc; acc = count = 0; }
  const r = renderer.info;
  info.textContent = `${label}\n${fps.toFixed(0)} fps  ${r.render.calls} draw  ${(r.render.triangles / 1e3).toFixed(0)}k tris  ${r.memory.textures} tekstur  ${r.memory.geometries} geo\ntiruan: ${dummies.map((d) => d.id).join(', ') || '-'}`;
}
if (real) {
  const jam = num('jam', 10);
  real.setQuality(state.quality);
  real.setTime(jam);
  hood?.setNight(jam < 5.9 || jam > 17.8);
  real.onFrame((dt) => { hood?.update(dt); info.textContent = JSON.stringify(real.stats()); });
  real.focus([W / 2, 1, D / 2], num('dist', Math.max(W, D) * 1.25));
  real.start();
} else renderer.setAnimationLoop(frame);

declare global { interface Window { uji: unknown } }
window.uji = { THREE, scene, camera, controls, engine, lib, renderer, state, view, setNight, step, get hood() { return hood; } };
