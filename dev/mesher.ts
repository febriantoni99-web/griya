/**
 * Halaman uji mesher dengan engine tiruan. ?s=sempit|sudut|atap|tangga|taman|awal  &asli=1&jam=20 memakai engine render sungguhan
 * Dari konsol: dev.look([x,y,z], jarak, azimut, elevasi), dev.view (HouseView), dev.store, dev.step(detik).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AssetLibrary, AssetMeta, Engine, EntityMap, HouseDoc, Kind, Manifest, Vec2, Vec3 } from '../src/contracts';
import { rectPoly, rotY } from '../src/building/geometry';
import { HouseStore, emptyDoc } from '../src/building/store';
import { TEMPLATES } from '../src/building/templates';
import { createHouseView } from '../src/building/view';
import { assetUrl, createAssetLibrary } from '../src/engine/assets';

const q = new URLSearchParams(location.search), page = document.querySelector<HTMLCanvasElement>('#c')!, real = q.has('asli') ? (await import('../src/engine/engine')).createEngine(page) : null, canvas = real ? document.createElement('canvas') : page, info = document.querySelector<HTMLPreElement>('#info')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.AgXToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9c9e2');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight('#fff1d8', 3.2), hemi = new THREE.HemisphereLight('#cfe4ff', '#6d7a4a', 0.7);
sun.position.set(-14, 26, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
scene.add(sun, sun.target, hemi);
const camera = new THREE.PerspectiveCamera(45, 1, 0.25, 400), controls = new OrbitControls(camera, canvas);
const engine = real ?? { renderer, scene, canvas, camera, quality: 'medium', cameraMode: 'orbit', onFrame: () => () => {} } as unknown as Engine;
const manifest = (await (await fetch(assetUrl('/assets/metadata/manifest.json'))).json()) as Manifest;
const lib = createAssetLibrary(manifest, engine);

/* ---- pintu/jendela tiruan bila pack arsitektur belum ada ---- */
const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), lib.material(mat)); m.castShadow = m.receiveShadow = true; return m; };
const opening = (id: string, w: number, h: number, sill: number): AssetMeta => ({
  id, name: id, pack: 'architecture', category: 'pintu', placement: 'opening', dims: [w, h, 0.17], bbox: { min: [-w / 2, 0, -0.085], max: [w / 2, h, 0.085] }, price: 0, styles: [], tags: [], materials: [], colliders: [], snapPoints: [],
  interactionPoints: [], movingParts: [{ node: 'MOVE_daun', type: 'hinge', axis: [0, 1, 0], range: [0, 1.5] }], opening: { width: w, height: h, sill, depth: 0.15 }, glb: '', thumb: '', blend: '', lods: [], version: 1,
});
const FAKE = new Map([opening('pintu_panel_jati', 0.9, 2.1, 0), opening('pintu_kamar_mandi', 0.75, 2.05, 0), opening('jendela_jungkit_2', 1.2, 1.2, 0.9), opening('jendela_bouven', 0.6, 0.4, 1.95)].filter((a) => !lib.asset(a.id)).map((a) => [a.id, a]));
const assets: AssetLibrary = {
  ...lib, asset: (id) => FAKE.get(id) ?? lib.asset(id),
  async instantiate(id, mats) {
    const m = FAKE.get(id);
    if (!m) return lib.instantiate(id, mats);
    const [w, h] = m.dims, f = 0.06, g = new THREE.Group(), leaf = new THREE.Group(), glass = m.opening!.sill > 0, lw = w - 2 * f, y0 = glass ? f : 0;
    for (const s of [-1, 1]) g.add(box(f, h, 0.17, s * (w / 2 - f / 2), h / 2, 0, 'kayu_jati'));
    g.add(box(lw, f, 0.17, 0, h - f / 2, 0, 'kayu_jati'));
    if (glass) g.add(box(lw, f, 0.17, 0, f / 2, 0, 'kayu_jati'));
    leaf.name = 'MOVE_daun'; leaf.position.x = -lw / 2;
    leaf.add(box(lw, h - f - y0, glass ? 0.01 : 0.04, lw / 2, (h - f + y0) / 2, 0, glass ? 'kaca_bening' : 'kayu_walnut'));
    if (!glass) leaf.add(box(0.12, 0.02, 0.1, lw - 0.1, 1, 0, 'stainless'));
    g.add(leaf);
    return g;
  },
};

/* ---- adegan ---- */
let n = 0;
type Loose = Record<string, unknown>;
const put = (d: HouseDoc, kind: Kind, e: Loose): string => { const id = (e.id as string) ?? `${kind[0]}${String(n++).padStart(3, '0')}`; (d[kind] as unknown as Record<string, unknown>)[id] = { ...e, id } as unknown as EntityMap[Kind]; return id; };
const wall = (d: HouseDoc, a: Vec2, b: Vec2, p: Loose = {}) => put(d, 'walls', { level: 'L0', a, b, bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'cat_krem', matB: 'cat_putih', ...p });
const open = (d: HouseDoc, w: string, asset: string | null, at: number, width = 0.9, height = 2.1, sill = 0, p: Loose = {}) => put(d, 'openings', { wall: w, asset, at, width, height, sill, flip: false, mirror: false, ...p });
const slab = (d: HouseDoc, polygon: Vec2[], p: Loose = {}) => put(d, 'slabs', { level: 'L0', kind: 'floor', polygon, holes: [], offset: 0, thickness: 0.15, mat: 'ubin_putih_60', matSide: 'beton_halus', ...p });
const roof = (d: HouseDoc, polygon: Vec2[], p: Loose = {}) => put(d, 'roofs', { level: 'L0', type: 'gable', polygon, offset: 3, pitch: 30, overhang: 0.5, ridge: 0, mat: 'genteng_tanah', matUnder: 'kayu_putih', thickness: 0.1, ...p });
const stair = (d: HouseDoc, p: Loose) => put(d, 'stairs', { level: 'L0', to: 'L1', type: 'straight', pos: [0, 0], rot: 0, width: 0.9, run: 0.27, turn: 1, open: false, mat: 'kayu_jati', matSide: 'cat_putih', railing: true, ...p });
const item = (d: HouseDoc, asset: string, pos: Vec3, rot = 0, p: Loose = {}) => { if (assets.asset(asset)) put(d, 'items', { asset, level: 'L0', pos, rot, ...p }); };
const ring = (d: HouseDoc, c: Vec2[], p: Loose = {}) => c.map((a, i) => wall(d, a, c[(i + 1) % c.length], p));
const L1 = { id: 'L1', index: 1, name: 'Lantai 2', elevation: 3.45, height: 3 };

const SCENES: Record<string, () => { doc: HouseDoc; look: [Vec3, number, number, number] }> = {
  sempit() {
    const d = emptyDoc({ id: 'x', name: '', width: 3.3, depth: 14.24, price: 0 });
    d.levels.L1 = { ...L1 };
    const [x0, z0, x1, z1] = [0.075, 1.075, 3.225, 11.5], c = rectPoly(x0, z0, x1, z1), lap = rectPoly(0, 1, 3.3, 11.575);
    slab(d, lap); slab(d, lap, { kind: 'foundation', offset: -0.15, matSide: 'batu_kali', mat: 'beton_halus' });
    const [b, r, f, l] = ring(d, c); void r;
    open(d, f, 'pintu_panel_jati', 0.7); open(d, f, 'jendela_jungkit_2', 2.2, 1.2, 1.2, 0.9); open(d, b, 'jendela_bouven', 1, 0.6, 0.4, 1.95); open(d, l, 'jendela_jungkit_2', 5, 1.4, 1.2, 0.9);
    const p1 = wall(d, [x0, 3.2], [x1, 3.2], { kind: 'partition', thickness: 0.1, matA: 'ubin_metro', matB: 'cat_hijau_sage' }), p2 = wall(d, [1.5, z0], [1.5, 3.2], { kind: 'partition', thickness: 0.1, matA: 'ubin_metro', matB: 'ubin_metro' }), p3 = wall(d, [x0, 7.5], [x1, 7.5], { kind: 'partition', thickness: 0.1 });
    open(d, p1, 'pintu_kamar_mandi', 0.8, 0.75, 2.05); open(d, p3, null, 2.3, 1, 2.3); void p2;
    slab(d, lap, { kind: 'ceiling', offset: 3, thickness: 0.05, mat: 'plafon_gypsum' });
    slab(d, lap, { level: 'L1', holes: [rectPoly(0.15, 3.4, 1.1, 7.2)], mat: 'parket_jati' });
    stair(d, { pos: [0.62, 7.35], width: 0.88, run: 0.235 });
    const u = ring(d, c, { level: 'L1', matA: 'bata_merah', height: 2.8 });
    open(d, u[2], 'jendela_jungkit_2', 1.57, 1.8, 1.4, 0.7); wall(d, [x0, 7.5], [x1, 7.5], { level: 'L1', kind: 'partition', thickness: 0.1, height: 2.8 });
    put(d, 'railings', { level: 'L1', path: [[1.15, 7.2], [1.15, 3.35], [0.15, 3.35]], height: 0.95, style: 'kaca', mat: 'baja_hitam' });
    roof(d, lap, { level: 'L1', type: 'gable', ridge: Math.PI / 2, offset: 2.8, overhang: 0.35 });
    slab(d, rectPoly(0, 11.6, 3.3, 14.2), { kind: 'path', offset: -0.3, thickness: 0.05, mat: 'paving' }); slab(d, rectPoly(0, 0, 3.3, 1), { kind: 'lawn', offset: -0.3, thickness: 0.05, mat: 'rumput' });
    const g = wall(d, [0.08, 14.15], [3.22, 14.15], { kind: 'fence', thickness: 0.1, height: 1.5, base: -0.3, matA: 'bata_putih', matB: 'baja_hitam' }); open(d, g, null, 1.6, 1.6, 1.5);
    wall(d, [0.08, 11.6], [0.08, 14.15], { kind: 'fence', thickness: 0.1, height: 1.5, base: -0.3, matA: 'bata_putih', matB: 'baja_hitam' });
    item(d, 'sofa_minimalis_2', [0.62, 0, 9.5], Math.PI / 2); item(d, 'meja_tamu_jati', [1.6, 0, 9.5], Math.PI / 2); item(d, 'lampu_gantung_rotan', [1.65, 3, 9.4]); item(d, 'lampu_lantai', [0.45, 0, 8.1]); item(d, 'kulkas_2pintu', [2.8, 0, 3.6]); item(d, 'ac_split', [1.6, 2.3, 7.55], 0, { wall: p3 });
    put(d, 'utilities', { level: 'L0', kind: 'listrik', path: [[3.1, 1.5, 11.4], [3.1, 2.9, 11.4], [1.65, 2.9, 11.4], [1.65, 2.9, 9.4]], from: null, to: null });
    put(d, 'utilities', { level: 'L0', kind: 'sanitasi', path: [[0.8, 0, 2], [0.8, -0.2, 2], [0.8, -0.2, 0.5]], from: null, to: null });
    return { doc: d, look: [[1.65, 2.5, 7], 20, 35, 30] };
  },
  sudut() {
    const d = emptyDoc({ id: 'x', name: '', width: 20, depth: 16, price: 0 }), m = { matA: 'bata_merah', matB: 'cat_biru_langit' };
    ring(d, [[1, 1], [6, 1], [1.5, 5]], m);                                                 // sudut lancip
    const a = wall(d, [8, 5], [14, 5], { bulge: 0.55, ...m }), b = wall(d, [14, 5], [8, 5], m); open(d, a, 'jendela_jungkit_2', 3.7, 1.2, 1.2, 0.9); open(d, a, 'pintu_panel_jati', 1.6); open(d, b, null, 3, 1.4, 2.2);
    wall(d, [16, 2], [19, 2], { bulge: 1, ...m }); wall(d, [19, 2], [16, 2], { bulge: 1, ...m });
    wall(d, [1, 9], [6, 9], { thickness: 0.3, ...m }); wall(d, [3, 9], [3, 13], { thickness: 0.1, ...m }); wall(d, [4, 7], [6, 12], { height: 2, ...m });   // T dan X
    for (const deg of [0, 50, 130, 200, 290]) { const e = rotY([2.4, 0], (deg * Math.PI) / 180); wall(d, [11, 11], [11 + e[0], 11 + e[1]], { thickness: deg === 50 ? 0.3 : 0.12, ...m }); }
    wall(d, [15, 8], [19, 8], { kind: 'fence', height: 1.4, matA: 'bata_putih', matB: 'baja_hitam' }); wall(d, [19, 8], [19, 12], { kind: 'fence', height: 1.4, bulge: -0.4, matA: 'bata_putih', matB: 'baja_hitam' }); wall(d, [19, 12], [15, 12], { kind: 'fence', height: 0.6, matA: 'batu_alam' });
    for (const w of Object.values(d.walls)) d.walls[w.id] = { ...w, base: -0.3 };
    return { doc: d, look: [[10, 0, 7], 22, 25, 50] };
  },
  atap() {
    const d = emptyDoc({ id: 'x', name: '', width: 32, depth: 24, price: 0 });
    const types: Loose[] = [{ type: 'flat', mat: 'beton_ekspos', thickness: 0.15 }, { type: 'shed', ridge: Math.PI / 2, pitch: 15, mat: 'atap_spandek' }, { type: 'gable' }, { type: 'gable', ridge: Math.PI / 2, mat: 'atap_sirap' }, { type: 'hip' }, { type: 'custom', heights: [0.3, 0.3, 1.6, 0.8], mat: 'atap_spandek' }];
    types.forEach((t, i) => { const x = 1.5 + (i % 3) * 7, z = 1.5 + Math.floor(i / 3) * 6.5, c = rectPoly(x, z, x + 5, z + 4); ring(d, rectPoly(x + 0.075, z + 0.075, x + 4.925, z + 3.925)); roof(d, c, t); });
    const ell: Vec2[] = [[0, 0], [7, 0], [7, 3.5], [3, 3.5], [3, 7], [0, 7]], move = (p: Vec2[], x: number, z: number, r = 0) => p.map((v) => { const w = rotY(v, r); return [w[0] + x, w[1] + z] as Vec2; });
    for (const [t, x, z, r] of [['hip', 1.5, 15, 0], ['gable', 11, 15, 0], ['hip', 23, 5, 0.4], ['gable', 22, 17, 0]] as [string, number, number, number][]) { const c = move(ell, x, z, r); ring(d, c, { matA: 'bata_merah' }); roof(d, c, { type: t, mat: 'genteng_beton' }); }
    return { doc: d, look: [[14, 2, 11], 34, 30, 45] };
  },
  tangga() {
    const d = emptyDoc({ id: 'x', name: '', width: 20, depth: 14, price: 0 });
    d.levels.L1 = { ...L1 };
    slab(d, rectPoly(0.5, 0.5, 19.5, 13.5), { offset: 0 });
    (['straight', 'L', 'U', 'spiral'] as const).forEach((type, i) => { stair(d, { type, pos: [2.5 + i * 4.6, 6] }); stair(d, { type, pos: [2.5 + i * 4.6, 12.7], open: true, turn: -1, mat: 'kayu_oak', matSide: 'baja_hitam' }); });
    (['besi', 'kayu', 'kaca'] as const).forEach((style, i) => put(d, 'railings', { level: 'L0', path: [[1 + i * 4, 13.2], [4 + i * 4, 13.2], [4 + i * 4, 12.4]], height: 0.95, style, mat: style === 'kayu' ? 'kayu_jati' : 'baja_hitam' }));
    put(d, 'columns', { level: 'L0', pos: [13.5, 13], size: [0.3, 0.3], round: true, height: 3, mat: 'cat_putih' }); put(d, 'columns', { level: 'L0', pos: [16.5, 13], size: [0.25, 0.25], round: false, height: 3, mat: 'batu_alam' }); put(d, 'beams', { level: 'L0', a: [13.3, 13], b: [16.7, 13], width: 0.2, depth: 0.3, top: 3.3, mat: 'kayu_jati' });
    return { doc: d, look: [[10, 1.5, 8], 18, 20, 35] };
  },
  taman() {
    const d = emptyDoc({ id: 'x', name: '', width: 14, depth: 14, price: 0 });
    d.levels.B1 = { id: 'B1', index: -1, name: 'Basement', elevation: -2.7, height: 2.7 };
    const c = rectPoly(1, 1, 8, 6);
    slab(d, c, { holes: [rectPoly(1.2, 1.2, 2.2, 4.8), [[5, 2], [7, 2], [7, 3], [6, 3], [6, 4], [5, 4]]], mat: 'teraso' }); ring(d, c); slab(d, c, { level: 'B1', mat: 'beton_ekspos' }); ring(d, c, { level: 'B1', height: 2.85, matA: 'beton_ekspos', matB: 'beton_ekspos' });
    stair(d, { level: 'B1', to: 'L0', pos: [1.7, 5.1], width: 0.9, matSide: 'beton_halus', mat: 'teraso' });
    slab(d, rectPoly(0.1, 6.2, 13.9, 13.9), { kind: 'lawn', offset: -0.3, thickness: 0.05, mat: 'rumput' });
    slab(d, [[8.5, 1], [13, 1], [13, 9], [11, 9], [11, 5], [8.5, 5]], { kind: 'pool', offset: -0.27, thickness: 1.3, mat: 'ubin_mosaik_biru', matSide: 'batu_alam' });
    slab(d, rectPoly(1.5, 7, 6, 10), { kind: 'deck', offset: -0.05, thickness: 0.25, mat: 'dek_kayu', matSide: 'kayu_jati' }); slab(d, [[6.5, 6.2], [7.5, 6.2], [7.5, 11], [10, 13], [9, 13.9], [6.5, 12]], { kind: 'path', offset: -0.3, thickness: 0.05, mat: 'batu_alam' });
    item(d, 'pohon_mangga', [3, -0.3, 12]); item(d, 'lampu_taman', [8, -0.3, 7]);
    return { doc: d, look: [[7, 0, 7], 20, 30, 40] };
  },
};

SCENES.awal = () => { const t = TEMPLATES.find((x) => x.id === 'rumah_awal')!.build(); return { doc: t, look: [[4, 1, 7], 18, 30, 40] }; };
const start = SCENES[q.get('s') ?? 'sempit'](), store = new HouseStore(start.doc), t0 = performance.now(), view = createHouseView(store, assets, engine);
scene.add(view.root);
const yard = new THREE.Mesh(new THREE.RingGeometry(0.1, 1), new THREE.MeshStandardMaterial({ color: '#7d9a55', roughness: 1 }));
{ // tanah di luar kavling, dibiarkan berlubang seperti lingkungan sungguhan
  const { width: W, depth: D } = start.doc.lot, s = new THREE.Shape([[-60, -60], [W + 60, -60], [W + 60, D + 60], [-60, D + 60]].map((p) => new THREE.Vector2(p[0], -p[1])));
  s.holes.push(new THREE.Path(rectPoly(0, 0, W, D).map((p) => new THREE.Vector2(p[0], -p[1]))));
  yard.geometry = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); yard.position.y = -0.02; yard.receiveShadow = true; scene.add(yard);
  sun.target.position.set(W / 2, 0, D / 2); sun.position.add(sun.target.position);
}
function look(target: Vec3, distance: number, az = 35, el = 32): void {
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  controls.target.set(...target);
  camera.position.set(target[0] + Math.sin(a) * Math.cos(e) * distance, target[1] + Math.sin(e) * distance, target[2] + Math.cos(a) * Math.cos(e) * distance);
  controls.update();
}
let last = performance.now();
function frame(dt: number): void {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  view.update(dt, camera);
  renderer.render(scene, camera);
  info.textContent = `draw ${renderer.info.render.calls}  tri ${renderer.info.render.triangles}  program ${renderer.info.programs?.length}`;
}
const loop = () => { requestAnimationFrame(loop); const t = performance.now(); frame(Math.min(0.1, (t - last) / 1000)); last = t; };
const step = (s = 0.5) => { for (let i = 0; i < 10; i++) frame(s / 10); return info.textContent; };
const night = (v: boolean) => { view.setNight(v); sun.intensity = v ? 0.1 : 3.2; hemi.intensity = v ? 0.12 : 0.7; scene.environmentIntensity = v ? 0.06 : 0.5; scene.background = new THREE.Color(v ? '#0d1524' : '#a9c9e2'); };
look(...start.look);
view.update(0, camera);
const built = performance.now() - t0;
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((e.offsetX / canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / canvas.clientHeight) * 2), camera);
  const h = view.pick(r); view.setHover(h && h.kind !== 'ground' ? { kind: h.kind, id: h.id! } : null);
});
Object.assign(window, { dev: { look, view, store, step, night, scene, camera, renderer, THREE, built, engine } });
if (real) {
  real.scene.add(view.root, yard);
  const h = Number(q.get('jam') ?? 13);
  real.setTime(h); view.setNight(h < 6 || h > 18); real.focus(start.look[0], start.look[1]);
  real.onFrame((dt) => { view.update(dt, real.camera); const s = real.stats(); info.textContent = `draw ${s.drawCalls} tri ${s.triangles} ms ${s.frameMs.toFixed(1)}`; });
  real.start();
} else loop();
await view.settled();
document.title = 'siap';
