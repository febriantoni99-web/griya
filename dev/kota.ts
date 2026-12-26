/**
 * Halaman uji tampilan kota: mesin, pustaka aset, lingkungan kampung asal, dan kota tiruan yang padat (tanpa simulasi).
 * ?sim=asli memakai src/city/sim.ts. Dikendalikan scripts/qa/kota-view.mjs lewat window.kota.
 */
import type { AssetMeta, Id, Lot, Manifest } from '../src/contracts';
import { createAssetLibrary } from '../src/engine/assets';
import { createEngine } from '../src/engine/engine';
import { createNeighborhood } from '../src/engine/neighborhood';
import { CELL, HOME, HOME_MODELS, MAP, REGIONS, TERRAIN, ZONES, cellIndex, cityOrigin, inMap, type Building, type CityEvent, type CitySim, type CityState, type Era, type ZoneId } from '../src/city/types';
import { inHome, roadAt } from '../src/city/view/roads';
import { createCityView } from '../src/city/view';

const lot: Lot = { id: 'uji', name: 'Uji', width: 10, depth: 15, price: 0 };

function fakeSim(era: Era): CitySim & { emit(e: CityEvent): void } {
  const n = MAP * MAP, grid = { terrain: new Uint8Array(n), road: new Uint8Array(n), zone: new Uint8Array(n), rail: new Uint8Array(n) }, buildings = new Map<number, Building>(), listeners = new Set<(e: CityEvent) => void>();
  let seed = 5, nextId = 1;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    const i = cellIndex(x, z), river = 22 + Math.sin(z / 9) * 4 + Math.sin(z / 3.7) * 0.8, lake = Math.hypot(x - 60, z - 62) < 5 + Math.sin(x) * 0.8;
    if (inHome(x, z)) grid.terrain[i] = TERRAIN.asal;
    else if (Math.abs(x + 0.5 - river) < 2.1 || lake) grid.terrain[i] = TERRAIN.air;
    else if (Math.min(x, z, MAP - 1 - x, MAP - 1 - z) < 2 + 5 * Math.max(0, Math.sin(x / 7 + z / 11)) || Math.hypot(x - 70, z - 12) < 7) grid.terrain[i] = TERRAIN.bukit;
  }
  const road = (x: number, z: number, k: number) => { const i = cellIndex(x, z); if (inMap(x, z) && !inHome(x, z) && grid.terrain[i] !== TERRAIN.bukit) grid.road[i] = Math.max(grid.road[i], k); };
  const grow = [10, 18, 26, 33, 36][era];
  for (let k = 40 - grow; k <= 40 + grow; k++) {
    for (const z of [10, 15, 20, 25, 30, 34, 40, 46, 51, 56, 66, 71]) if (Math.abs(z - 40) <= grow) road(k, z, era === 0 ? 1 : z === 34 || z === 51 ? (era >= 2 ? 3 : 2) : Math.abs(z - 40) < grow * 0.7 ? 2 : 1);
    for (const x of [6, 12, 18, 28, 33, 47, 52, 58, 64, 70]) if (Math.abs(x - 40) <= grow) road(x, k, era === 0 ? 1 : x === 33 || x === 58 ? (era >= 2 ? 3 : 2) : Math.abs(x - 40) < grow * 0.7 ? 2 : 1);
  }
  for (let k = 0; k < 6; k++) road(40 + (k % 3), 46 + k, 2);
  const free = (x: number, z: number, w: number, d: number) => { for (let b = z; b < z + d; b++) for (let a = x; a < x + w; a++) if (!inMap(a, b) || grid.terrain[cellIndex(a, b)] || grid.road[cellIndex(a, b)] || taken[cellIndex(a, b)]) return false; return true; };
  const taken = new Uint8Array(n);
  const front = (x: number, z: number, w: number, d: number): 0 | 1 | 2 | 3 | null => { const m = x + (w >> 1), c = z + (d >> 1); return roadAt(grid, m, z + d) ? 0 : roadAt(grid, x + w, c) ? 1 : roadAt(grid, m, z - 1) ? 2 : roadAt(grid, x - 1, c) ? 3 : null; };
  const put = (model: Id, x: number, z: number, w: number, d: number, rot: 0 | 1 | 2 | 3, zone: ZoneId | null, level: number): Building => {
    const b: Building = { id: nextId++, model, x, z, w, d, rot, zone, level, progress: 1, variant: Math.floor(rnd() * 256), families: 1, workers: 0, happy: 70, powered: true, watered: true, strain: 0, abandoned: false, fire: 0, builtDay: 0 };
    for (let b2 = z; b2 < z + d; b2++) for (let a = x; a < x + w; a++) taken[cellIndex(a, b2)] = 1;
    buildings.set(b.id, b);
    return b;
  };
  const city = MODELS.filter((m) => m.dims[0] <= 48);
  // bangunan besar dulu, lalu isi zona
  for (const m of Array.from({ length: era >= 3 ? 5 : 1 }, () => city).flat()) {
    const w = Math.ceil((m.dims[0] - 0.5) / CELL), d = Math.ceil((m.dims[2] - 0.5) / CELL);
    if (era < 1) break;
    search: for (let t = 0; t < 1500; t++) { const x = 40 + Math.floor((rnd() - 0.5) * 2 * grow), z = 40 + Math.floor((rnd() - 0.5) * 2 * grow); if (free(x, z, w, d) && (/apartemen|kondo|menara|rusun/.test(m.id) ? 1 : 0) * Math.hypot(x - 40, z - 40) < 22 && front(x, z, w, d) === 0) { put(m.id, x, z, w, d, 0, null, 3); break search; } }
  }
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    const i = cellIndex(x, z), r = Math.hypot(x - 40, z - 42);
    if (grid.terrain[i] || grid.road[i] || taken[i] || r > grow + 3) continue;
    const rot = front(x, z, 1, 1);
    if (rot === null) continue;
    const near = r + rnd() * 9, zone: ZoneId = era >= 2 && near < 11 ? (rnd() < 0.5 ? 'kantor' : 'niaga') : era >= 2 && near < 18 ? (rnd() < 0.35 ? 'apartemen' : 'niaga') : x > 58 && z < 32 ? 'industri' : near > grow - 2 ? 'tani' : 'rumah';
    grid.zone[i] = ZONES.indexOf(zone) + 1;
    if (rnd() < 0.08) continue;
    const level = Math.max(1, Math.min(5, Math.round(1 + era * 0.8 + rnd() * 1.6 - r / 26)));
    const fit = MODELS.filter((m) => m.dims[0] <= 16 && m.dims[2] <= 16 && (zone === 'niaga' ? /ruko|rumah_makan|minimarket|kedai|apotek|barber|toko|bengkel|studio/.test(m.id) : false));
    const model = fit.length ? fit[Math.floor(rnd() * fit.length)].id : zone === 'rumah' ? HOME_MODELS.filter((h) => h.level === level)[Math.floor(rnd() * 2)].id : `belum_${zone}_${level}`;
    if (zone !== 'tani') put(model, x, z, 1, 1, rot, zone, level);
  }
  const state = { schema: 1, name: 'Uji', seed: 9, era, minutes: 600, grid, regions: Array.from({ length: REGIONS * REGIONS }, (_, i) => era >= 3 || [6, 7, 8, 11, 12, 13, 16, 17, 18].includes(i)), buildings, citizens: new Map(), stats: {}, players: {} } as unknown as CityState;
  const over = new Uint8Array(n);
  return {
    state, step() {}, check: () => ({ ok: true, cost: 0, personal: 0 }), apply: () => ({ ok: true, cost: 0, personal: 0 }),
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); }, emit(e) { for (const f of listeners) f(e); },
    buildingAt: (x, z) => [...buildings.values()].find((b) => x >= b.x && z >= b.z && x < b.x + b.w && z < b.z + b.d),
    overlay() { for (let i = 0; i < n; i++) over[i] = Math.max(0, 100 - Math.hypot((i % MAP) - 44, Math.floor(i / MAP) - 38) * 4); return over; },
    activity: () => 'rumah', people: () => [], requirements: () => null, serialize: () => { throw new Error('tiruan'); }, load() {}, hash: () => 0,
  } as CitySim & { emit(e: CityEvent): void };
}

const manifest: Manifest = await (await fetch('/assets/metadata/manifest.json')).json();
// aset kota yang sudah jadi tetapi belum masuk manifest dibaca dari metadatanya masing-masing
const FRESH = import.meta.glob<AssetMeta>('../assets/metadata/{city,vehicle}/*.json', { import: 'default', eager: true });
for (const a of Object.values(FRESH)) if (!manifest.assets.some((m) => m.id === a.id)) manifest.assets.push(a);
const MODELS = manifest.assets.filter((a) => a.pack === 'city' && (a.lods?.[0]?.tris ?? 0) > 1500 && !/lampu|pagar|perancah|derek|molen|halte|rambu|pohon|palem|bangku|tiang|jembatan|papan|umbul|videotron|tumpukan/.test(a.id));
const args = new URLSearchParams(location.search), engine = createEngine(document.getElementById('c') as HTMLCanvasElement);
engine.setQuality((args.get('mutu') ?? 'medium') as 'medium');
const assets = createAssetLibrary(manifest, engine);
let sim: CitySim & { emit?(e: CityEvent): void };
if (args.get('sim') === 'asli') {
  const mods = import.meta.glob<{ createCitySim(o: { seed: number }): CitySim }>('../src/city/sim.ts');
  sim = (await mods['../src/city/sim.ts']()).createCitySim({ seed: Number(args.get('bibit') ?? 20261) });
} else sim = fakeSim(Number(args.get('era') ?? 4) as Era);
const view = createCityView({ engine, assets, sim, lot });
const [ox, oz] = cityOrigin(lot), area = { x0: HOME.x0 * CELL + ox, z0: HOME.z0 * CELL + oz, x1: (HOME.x1 + 1) * CELL + ox, z1: (HOME.z1 + 1) * CELL + oz };
const hood = createNeighborhood(engine, assets, lot, () => area);
engine.scene.add(hood.root);
engine.setScope('kota', { x0: ox, z0: oz, x1: ox + MAP * CELL, z1: oz + MAP * CELL });
view.setDetail('city');
engine.setTime(9.5); engine.setWeather('cerah', 1);
let hour = 9.5;
const cost = { view: 0, n: 0 };
engine.onFrame((dt) => { hood.update(dt); const t = performance.now(); view.update(dt, 5); cost.view += performance.now() - t; cost.n++; });
engine.start();
Object.assign(window, { kota: {
  engine, view, sim, assets, cost, origin: [ox, oz],
  /** kamera: petak x, z; jarak; arah; kemiringan */
  look(x: number, z: number, dist: number, yaw = 0.6, pitch = 0.8, y = 0) { engine.rig.setView([x * CELL + ox, y, z * CELL + oz], dist, yaw, pitch); },
  /** bangunan di sekitar petak dijadikan setengah jadi dengan kemajuan bertahap, sebagian terbakar atau kosong */
  works(x: number, z: number, n = 14) {
    const list = [...sim.state.buildings.values()].filter((b) => b.model !== 'kampung_asal').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n + 3);
    list.forEach((b, i) => { if (i < n) b.progress = (i + 0.6) / n; else if (i === n) b.fire = 3; else b.abandoned = true; sim.emit?.({ type: 'building', id: b.id }); });
    return list.map((b) => [b.model, b.x, b.z, +b.progress.toFixed(2)]);
  },
  /** seperti Mode Bangun/Hidup: kamera rumah, kota sebagai latar */
  near(on: boolean) { engine.setScope(on ? 'rumah' : 'kota'); view.setDetail(on ? 'near' : 'city'); },
  time(h: number) { hour = h; engine.setTime(h); const night = hour < 5.9 || hour > 17.8; view.setNight(night); hood.setNight(night); },
} });
