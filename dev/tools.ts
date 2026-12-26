/** Halaman uji alat bangun: engine, view, dan katalog asli, tanpa UI game. */
import * as THREE from 'three';
import type { Manifest, ToolId, Vec3 } from '../src/contracts';
import { createBuildController } from '../src/building/controller';
import { HouseStore, emptyDoc } from '../src/building/store';
import { createHouseView } from '../src/building/view';
import { createAssetLibrary } from '../src/engine/assets';
import { createEngine } from '../src/engine/engine';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const manifest = (await (await fetch('/assets/metadata/manifest.json')).json()) as Manifest;
const canvas = $<HTMLCanvasElement>('#c'), engine = createEngine(canvas), assets = createAssetLibrary(manifest, engine);
const store = new HouseStore(emptyDoc({ id: 'uji', name: 'Uji', width: 12, depth: 15, price: 180_000_000 }));
const view = createHouseView(store, assets, engine);
engine.scene.add(view.root);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a9a6a }));
ground.position.set(6, -0.01, 7); ground.receiveShadow = true; engine.scene.add(ground);
let money = 2_000_000_000, status = { hint: '', measure: '', valid: true, cost: 0 };
const build = createBuildController({ store, view, engine, assets, canSpend: (n) => money >= n, onSpend: (n) => { money -= n; } });
const show = () => { $('#s').textContent = `${build.tool} | ${build.level} | Rp${money.toLocaleString('id-ID')}\n${status.valid ? '' : '[TIDAK SAH] '}${status.hint}\n${status.measure}  biaya ${status.cost.toLocaleString('id-ID')}`; };
build.onStatus((s) => { status = s; show(); });
build.onTool(() => { view.setActiveLevel(build.level, false); show(); }); build.onSelection(show);
store.subscribe(show);
const tools: ToolId[] = ['select', 'room', 'wall', 'wall-curve', 'partition', 'fence', 'floor', 'void', 'roof', 'stair', 'railing', 'column', 'beam', 'opening', 'item', 'paint', 'lawn', 'pool', 'path', 'utility', 'measure', 'delete', 'eyedropper', 'lot'];
for (const t of tools) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => build.setTool(t); $('#b').append(b); }
const field = document.createElement('input'); field.placeholder = 'fokus teks'; $('#b').append(field);
view.setRoofVisible(true); view.setWallView('cutaway');
build.setEnabled(true); build.setTool('room');
engine.setTime(10); engine.focus([6, 0.3, 7], 15);
engine.onFrame((dt) => { build.update(dt); view.update(dt, engine.camera); });
engine.start();
/** titik dunia -> piksel klien, untuk uji pointer nyata */
const px = (p: Vec3) => { const v = new THREE.Vector3(...p).project(engine.camera), r = canvas.getBoundingClientRect(); return [Math.round(r.left + ((v.x + 1) / 2) * r.width), Math.round(r.top + ((1 - v.y) / 2) * r.height)]; };
Object.assign(window, { t: { store, engine, view, build, assets, px, get status() { return status; }, get money() { return money; } } });
