/**
 * Halaman uji karakter: rumah kotak dua lantai, view dan sim tiruan, director asli.
 *   (bawaan) penghuni bergantian memakai benda   ?mode=klip  semua klip berjajar   &speed=1|2|3   &n=4 jumlah orang
 * Kapsul dipakai hanya bila GLB karakter belum ada. window.uji = { state, director, store, step(detik) }.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetLibrary, AssetMeta, CharacterState, Engine, HouseView, Id, SimApi, SimState, Vec2 } from '../src/contracts';
import { interactionWorld, itemColliders, openingTransform, rectPoly, stairLayout, wallLength } from '../src/building/geometry';
import { HouseStore, emptyDoc } from '../src/building/store';
import { CharacterAnimator } from '../src/characters/animator';
import { createCharacterDirector } from '../src/characters/director';
import { lib } from '../tests/fixtures';

const q = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#c')!, info = document.querySelector<HTMLPreElement>('#info')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200), controls = new OrbitControls(camera, canvas);
scene.background = new THREE.Color('#b9cfdd');
const sun = new THREE.DirectionalLight('#fff1dc', 2.6);
sun.position.set(8, 16, 14); sun.target.position.set(5, 0, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#dcebff', '#8a7a60', 1.5));

/* ---- aset ---- */
const loader = new GLTFLoader(), CHARS = ['warga_dewasa_pria', 'warga_dewasa_wanita'], metas = new Map<Id, AssetMeta>();
await Promise.all(CHARS.map(async (id) => {
  const r = await fetch(`/assets/metadata/character/${id}.json`).catch(() => null);
  if (r?.ok && r.headers.get('content-type')?.includes('json')) metas.set(id, (await r.json()) as AssetMeta);
}));
const cache = new Map<Id, ReturnType<AssetLibrary['gltf']>>();
const assets = {
  asset: (id: Id) => metas.get(id) ?? lib.asset(id),
  gltf(id: Id) { let p = cache.get(id); if (!p) cache.set(id, p = loader.loadAsync(metas.get(id)!.glb)); return p; },
} as unknown as AssetLibrary;

const looks: CharacterState['look'][] = [
  { skin: '#a8734c', hair: 'pendek', hairColor: '#1d1715', top: 'kemeja', bottom: 'celana', topColor: '#3f6f8c', bottomColor: '#3b3a3f' },
  { skin: '#bb8560', hair: 'panjang', hairColor: '#241a17', top: 'blus', bottom: 'rok', topColor: '#b5563f', bottomColor: '#5a4636' },
  { skin: '#94623f', hair: 'peci', hairColor: '#6b6662', top: 'kaos', bottom: 'sarung', topColor: '#4f7350', bottomColor: '#7a3f38' },
  { skin: '#c08c66', hair: 'hijab', hairColor: '#241a17', top: 'tunik', bottom: 'celana', topColor: '#6d6aa8', bottomColor: '#35435a' },
];
const mat = (color: string, opacity = 1) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: opacity < 1, opacity });
const block = (poly: Vec2[], y0: number, y1: number, m: THREE.Material, parent: THREE.Object3D, holes: Vec2[][] = []) => {
  const path = (p: Vec2[]) => p.map(([x, z]) => new THREE.Vector2(x, -z)), s = new THREE.Shape(path(poly));
  s.holes = holes.map((h) => new THREE.Path(path(h)));
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2), m);
  o.position.y = y0; o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
};

const frames: ((dt: number) => void)[] = [];
if (q.get('mode') === 'klip') {
  scene.add(new THREE.GridHelper(20, 20));
  const anims: CharacterAnimator[] = [];
  for (const [r, id] of CHARS.entries()) {
    const meta = metas.get(id);
    if (!meta) { info.textContent = 'GLB karakter belum ada'; continue; }
    const src = await assets.gltf(id);
    src.animations.forEach((c, i) => {
      const a = new CharacterAnimator(src, meta, looks[(i % 2) * 2 + r]);
      a.play(c.name as 'idle', 0); a.root.position.set((i % 8) * 1.3 - 4.5, 0, Math.floor(i / 8) * 2.4 + r * 5);
      scene.add(a.root); anims.push(a);
    });
  }
  camera.position.set(0, 4, 14); controls.target.set(0, 0.8, 3);
  frames.push((dt) => anims.forEach((a) => a.update(dt)));
} else {
  /* ---- rumah ---- */
  const store = new HouseStore(emptyDoc({ id: 'u', name: 'Uji', width: 10, depth: 12, price: 0 })), stair = { id: 't', level: 'L0', to: 'L1', type: 'L' as const, pos: [8.2, 7.5] as Vec2, rot: 0, width: 0.9, run: 0.27, turn: 1 as const, open: false, mat: '', matSide: '', railing: false };
  store.transact('rumah', (tx) => {
    tx.put('levels', { id: 'L1', index: 1, name: 'Lantai 2', elevation: 3.45, height: 3 });
    tx.put('stairs', stair);
    const wall = (id: Id, a: Vec2, b: Vec2, level = 'L0', thickness = 0.15) => tx.put('walls', { id, level, a, b, bulge: 0, thickness, height: 3, base: 0, kind: 'wall', matA: '', matB: '' });
    const door = (id: Id, w: Id, at: number) => tx.put('openings', { id, wall: w, asset: 'pintu_panel_jati', at, width: 0.9, height: 2.1, sill: 0, flip: false, mirror: false });
    const l0 = tx.doc.levels.L0, l1 = tx.doc.levels.L1;
    for (const l of ['L0', 'L1']) {
      tx.put('slabs', { id: `f${l}`, level: l, kind: 'floor', polygon: rectPoly(1, 1, 9, 9), holes: l === 'L1' ? [stairLayout(stair, l0, l1).footprint] : [], offset: 0, thickness: 0.15, mat: '', matSide: '' });
      wall(`${l}n`, [1, 1], [9, 1], l); wall(`${l}e`, [9, 1], [9, 9], l); wall(`${l}s`, [9, 9], [1, 9], l); wall(`${l}w`, [1, 9], [1, 1], l);
    }
    wall('m1', [5, 1], [5, 9], 'L0', 0.1); wall('m2', [1, 5], [5, 5], 'L0', 0.1);
    door('d0', 'L0s', 3); door('d1', 'm1', 6.6); door('d2', 'm2', 3.2); door('d3', 'm1', 3);
    const put = (id: Id, asset: Id, x: number, z: number, rot = 0, level = 'L0') => tx.put('items', { id, asset, level, pos: [x, 0, z], rot });
    put('sofa', 'sofa_minimalis_2', 2.2, 8.4, Math.PI); put('ranjang', 'ranjang_queen_jati', 2.6, 2.2); put('kompor', 'kabinet_kompor_80', 6, 1.4); put('kulkas', 'kulkas_2pintu', 7.2, 1.45);
    put('kerja', 'meja_kerja', 4.3, 1.4); put('kursi', 'kursi_makan_jati', 8.3, 2.5, -Math.PI / 2); put('atas', 'ranjang_queen_jati', 2.7, 2.2, 0, 'L1'); put('kerja2', 'meja_kerja', 3, 8.4, Math.PI, 'L1');
  });
  const doc = store.doc, house = new THREE.Group(), leaves = new Map<Id, THREE.Object3D>();
  scene.add(house);
  block(rectPoly(-12, 0, 22, 20), -0.1, 0, mat('#8fa777'), house);
  for (const s of store.all('slabs')) block(s.polygon, doc.levels[s.level].elevation - 0.15, doc.levels[s.level].elevation, s.level === 'L1' ? mat('#d8c7a8', 0.35) : mat('#d8c7a8'), house, s.holes);
  for (const t of stairLayout(stair, doc.levels.L0, doc.levels.L1).treads) block(t.poly, 0.3 + t.y - 0.05, 0.3 + t.y, mat('#a5764c'), house);
  for (const w of store.all('walls')) {
    const y = doc.levels[w.level].elevation, d = openingTransform(w, { at: 0, flip: false }).dir, h = w.thickness / 2, L = wallLength(w);
    const piece = (s0: number, s1: number) => {
      const p = (s: number, k: number): Vec2 => [w.a[0] + d[0] * s + d[1] * k, w.a[1] + d[1] * s - d[0] * k];
      block([p(s0, h), p(s1, h), p(s1, -h), p(s0, -h)], y, y + 1.1, mat('#f1ece1', 0.75), house);
    };
    let at = 0;
    for (const o of store.all('openings').filter((k) => k.wall === w.id).sort((a, b) => a.at - b.at)) {
      piece(at, o.at - o.width / 2); at = o.at + o.width / 2;
      const t = openingTransform(w, o), g = new THREE.Group(), leaf = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(o.width, o.height, 0.04), mat('#8a5a34', 0.8));
      m.position.set(o.width / 2, o.height / 2, 0); leaf.position.x = -o.width / 2; leaf.add(m); g.add(leaf);
      g.position.set(t.pos[0], y, t.pos[1]); g.rotation.y = t.rot; house.add(g); leaves.set(o.id, leaf);
    }
    piece(at, L);
  }
  for (const i of store.all('items')) for (const c of itemColliders(i, lib.asset(i.asset)!, doc.levels[i.level].elevation)) block(c.poly, c.y0, i.asset.startsWith('ranjang') ? c.y0 + 0.55 : i.asset.startsWith('sofa') || i.asset.startsWith('kursi') ? c.y0 + 0.45 : c.y1, mat('#9fb0b8'), house);

  const view = { objectOf: () => null, setOpen: (_k: string, id: Id, v: number) => { const l = leaves.get(id); if (l) l.rotation.y = -v * 1.45; } } as unknown as HouseView;
  const state = { speed: Number(q.get('speed') ?? 1), characters: {} } as unknown as SimState, sim = { state } as SimApi, n = Number(q.get('n') ?? 4);
  for (let i = 0; i < n; i++) {
    state.characters[`o${i}`] = { id: `o${i}`, name: `Orang ${i}`, asset: CHARS[i % 2], look: looks[i % 4], pos: [3 + i, 0, 13], rot: Math.PI, level: null, mode: 'idle', current: null, progress: 0, queue: [] } as unknown as CharacterState;
  }
  const director = createCharacterDirector({
    store, assets, view, sim, engine: { scene } as Engine,
    stand_in: (c) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.2, 6, 16).translate(0, 0.8, 0), mat(c.look.topColor)), nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.16).translate(0, 1.4, 0.24), mat(c.look.skin)); m.add(nose); m.castShadow = true; return m; },
  });
  scene.add(director.root);
  director.setActive('o0');

  /* ---- sim tiruan: pilih titik kosong, jalan, pakai beberapa detik ---- */
  const spots = store.all('items').flatMap((item) => (lib.asset(item.asset)!.interactionPoints.map((p) => ({ item, p, w: interactionWorld(item, p, doc.levels[item.level].elevation) }))));
  const until = new Map<Id, number>(), pick = new Map<Id, (typeof spots)[number]>();
  let clock = 0, trips = 0, blocked = 0;
  const step = (dt: number) => {
    clock += dt;
    for (const c of Object.values(state.characters)) {
      if (c.mode === 'walk') {
        const s = director.mover.status(c.id), k = pick.get(c.id)!;
        if (s === 'arrived') { c.mode = 'use'; c.pos = [...k.w.pos]; if (k.p.pose === 'stand') c.pos[1] = k.w.approach[1]; c.rot = k.w.facing; until.set(c.id, clock + 4 + Math.random() * 3); trips++; }
        else if (s === 'blocked') { blocked++; c.mode = 'idle'; c.current = null; }
      } else if (clock > (until.get(c.id) ?? 0)) {
        const old = pick.get(c.id);
        if (c.mode === 'use' && old) c.pos = [...old.w.approach];
        const free = spots.filter((s) => ![...pick.values()].includes(s)), k = free[Math.floor(Math.random() * free.length)];
        pick.set(c.id, k);
        c.mode = 'walk'; c.current = { id: 'x', action: k.p.actions[0], item: k.item.id, point: k.p.id, auto: true, label: '' };
        director.mover.goTo(c.id, { pos: k.w.approach, level: k.item.level }, Math.random() < 0.15);
      }
    }
    director.update(dt);
  };
  frames.push(step);
  frames.push(() => { info.textContent = `perjalanan ${trips}  terhalang ${blocked}  GLB ${metas.size}/2\n${Object.values(state.characters).map((c) => `${c.name} ${c.mode} ${c.current?.action ?? '-'} ${c.level ?? 'luar'} ${c.pos.map((v) => v.toFixed(2)).join(',')}`).join('\n')}`; });
  camera.position.set(5, 13, 19); controls.target.set(5, 1, 6);
  Object.assign(window, { uji: { state, director, store, step, camera, controls, get trips() { return trips; }, get blocked() { return blocked; } } });
}

const clock = new THREE.Timer();
renderer.setAnimationLoop((t) => {
  clock.update(t);
  const w = canvas.clientWidth, h = canvas.clientHeight, dt = Math.min(0.1, clock.getDelta());
  if (canvas.width !== w || canvas.height !== h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  for (const f of frames) f(dt);
  controls.update();
  renderer.render(scene, camera);
});
