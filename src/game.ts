/** Perakitan: menghubungkan store, engine, view, alat bangun, simulasi, karakter dan lingkungan menjadi GameApi. */
import type { GameApi, GameMode, HouseDoc, Id, Issue, Item, Manifest, Room, SaveFile, SimState } from './contracts';
import { createBuildController } from './building/controller';
import { parseBlueprint, toBlueprint } from './building/blueprint';
import { houseCost } from './building/cost';
import { renderPlanSvg, svgToPng } from './building/plan';
import { detectRooms } from './building/rooms';
import { HouseStore, emptyDoc, newId } from './building/store';
import { LOTS, TEMPLATES } from './building/templates';
import { validateHouse } from './building/validate';
import { createHouseView } from './building/view';
import { createCharacterDirector } from './characters/director';
import { createCityGame, type CityController } from './city/game';
import { CELL, cityOrigin, HOME, type CitySave } from './city/types';
import { createAssetLibrary } from './engine/assets';
import { createEngine } from './engine/engine';
import { createNeighborhood } from './engine/neighborhood';
import { createSaveStore, parseSave } from './simulation/save';
import { createSim, newFamily } from './simulation/sim';
import { saveFile } from './platform';

type Progress = (done: number, total: number, label: string) => void;
/** Modal awal keluarga; harga kavling dan rumah contoh dipotong dari sini. */
export const START_BUDGET = 3_000_000_000;

export interface Game extends GameApi {
  city: CityController;
  /** dipasang main.ts setelah UI ada */
  onItemClick: ((x: number, y: number, item: Item) => void) | null;
  addFrame(fn: (dt: number) => void): void;
}

const download = (name: string, data: Blob): void => void saveFile(name, data);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'griya';

export async function createGame(canvas: HTMLCanvasElement, progress: Progress): Promise<Game> {
  progress(0, 1, 'Membaca katalog');
  const res = await fetch(`${import.meta.env.BASE_URL}assets/metadata/manifest.json`);
  if (!res.ok) throw new Error('Katalog aset tidak ditemukan. Jalankan "npm run manifest" lebih dulu.');
  const manifest = (await res.json()) as Manifest;

  const engine = createEngine(canvas);
  const assets = createAssetLibrary(manifest, engine);
  const store = new HouseStore(emptyDoc(LOTS[0]));
  const view = createHouseView(store, assets, engine);
  const sim = createSim({ store, assets });
  const director = createCharacterDirector({ store, assets, engine, view, sim });
  const hood = createNeighborhood(engine, assets, store.doc.lot, (l) => {
    const [ox, oz] = cityOrigin(l);
    return { x0: HOME.x0 * CELL + ox, z0: HOME.z0 * CELL + oz, x1: (HOME.x1 + 1) * CELL + ox, z1: (HOME.z1 + 1) * CELL + oz };
  });
  const city = createCityGame({ engine, assets, family: sim, lot: store.doc.lot, enterHome: () => game.setMode('live') });
  const saves = createSaveStore();
  engine.scene.add(view.root, director.root, hood.root, city.view.root);
  sim.setMover(director.mover);
  engine.setWalkCollider((a, b) => director.collide(a, b));

  const build = createBuildController({
    store, view, engine, assets,
    canSpend: (n) => sim.state.money >= n,
    onSpend: (n, label) => { if (n >= 0) sim.spend(n, label, 'bangun'); else sim.earn(-n, label, 'bangun'); },
  });

  /* ---- langganan & cache per revisi ---- */
  const listeners = new Set<Parameters<GameApi['on']>[0]>();
  const emit = (w: Parameters<Parameters<GameApi['on']>[0]>[0]) => { for (const fn of [...listeners]) fn(w); };
  const cached = <T,>(fn: () => T) => {
    let rev = -1, val!: T;
    return () => { if (rev !== store.revision) { val = fn(); rev = store.revision; } return val; };
  };
  const rooms = cached<Room[]>(() => detectRooms(store.doc, assets));
  const cost = cached(() => houseCost(store.doc, assets));
  // Validasi seluruh rumah berat: hasil lama dipakai dulu, hitung ulang setelah pemain berhenti mengubah sejenak.
  let issueList: Issue[] = [], issueTimer = 0;
  const recheck = () => { issueList = validateHouse(store.doc, assets); emit('doc'); };
  const issues = () => issueList;
  store.subscribe((_c, _r, lotChanged) => {
    if (lotChanged) { hood.setLot(store.doc.lot); city.setLot(store.doc.lot); }
    clearTimeout(issueTimer);
    issueTimer = window.setTimeout(recheck, 700);
    emit('doc');
  });

  let mode: GameMode = 'live', active: Id | null = null, shownLevel: Id | null | undefined;
  const followLevel = () => {
    if (mode !== 'live' || engine.cameraMode === 'walk') return;
    const lv = active ? sim.state.characters[active]?.level ?? null : null;
    const id = lv ?? store.levelsSorted().find((l) => l.index === 0)?.id ?? null;
    if (id !== shownLevel) { shownLevel = id; view.setActiveLevel(id, true); }
  };

  async function openWorld(house: HouseDoc, state: SimState, label: string, town?: CitySave | { name: string }, next: GameMode = 'live'): Promise<void> {
    const ids = [...new Set([
      ...Object.values(house.items).map((i) => i.asset),
      ...Object.values(house.openings).flatMap((o) => (o.asset ? [o.asset] : [])),
      ...Object.values(state.characters).map((c) => c.asset),
    ])].filter((id) => assets.asset(id));
    await assets.preload(ids, (d, t) => progress(d, t, label));
    store.load(house);
    sim.load(state);
    // blueprint baru di kota yang sama: kotanya tidak disentuh
    if (town) city.open('schema' in town ? town : undefined, house.lot, 'schema' in town ? town.name : town.name);
    await view.settled();
    const { width, depth } = house.lot;
    engine.focus([width / 2, 1, depth / 2], Math.max(width, depth) * 1.25);
    shownLevel = undefined;
    game.setActiveCharacter(Object.keys(state.characters)[0] ?? null);
    game.setMode('live');
    if (next !== 'live') game.setMode(next);
    emit('loaded'); engine.watch();
  }

  const makeSave = (name: string, id: Id): SaveFile => ({
    format: 'griya-save', schema: 1, id, name, savedAt: new Date().toISOString(),
    thumbnail: engine.screenshot(320, 180), house: store.serialize(), sim: sim.serialize(), city: city.serialize(),
  });

  const frames: ((dt: number) => void)[] = [];
  const game: Game = {
    store, engine, assets, view, build, sim, city, onItemClick: null,
    addFrame: (fn) => { frames.push(fn); },
    get mode() { return mode; },
    setMode(m) {
      mode = m;
      city.setMode(m);
      if (m === 'build' && sim.state.speed > 1) sim.setSpeed(1); // membangun sambil kota berjalan, tetapi tidak dipercepat
      build.setEnabled(m === 'build');
      if (m === 'build') { build.setTool('select'); view.setActiveLevel(build.level, true); view.setRoofVisible(false); view.setWallView('cutaway'); }
      else if (m === 'city') { build.select([]); view.setUtilitiesVisible(false); view.setActiveLevel(null, false); view.setRoofVisible(true); view.setWallView('full'); }
      else { build.select([]); view.setUtilitiesVisible(false); view.setRoofVisible(false); view.setWallView('cutaway'); shownLevel = undefined; followLevel(); }
      emit('mode');
    },
    get activeCharacter() { return active; },
    setActiveCharacter(id) { active = id; director.setActive(id); followLevel(); emit('character'); },
    issues, rooms, houseCost: cost,

    async save(name, id = newId('save')) { await saves.put(makeSave(name, id)); return id; },
    async load(id) {
      const f = await saves.get(id);
      if (!f) throw new Error('Simpanan tidak ditemukan.');
      await openWorld(f.house, f.sim, 'Memuat simpanan', f.city ?? { name: f.house.name });
    },
    listSaves: () => saves.list(),
    deleteSave: (id) => saves.remove(id),
    exportSave() {
      const f = makeSave(store.doc.name, newId('save'));
      download(`${slug(f.name)}.griya.json`, new Blob([JSON.stringify(f)], { type: 'application/json' }));
    },
    async importSave(file) {
      const f = parseSave(await file.text());
      await openWorld(f.house, f.sim, 'Mengimpor simpanan', f.city ?? { name: f.house.name });
    },

    async newGame({ lot, template, name, cityName, mode: first }) {
      const t = TEMPLATES.find((x) => x.id === template);
      const house = t ? t.build() : emptyDoc(lot);
      if (name) house.name = name;
      const price = house.lot.price + (t ? houseCost(house, assets).total : 0);
      const state = newFamily();
      if (price > START_BUDGET) throw new Error('Modal awal tidak cukup untuk pilihan ini.');
      state.money = START_BUDGET - price;
      const { width, depth } = house.lot;
      Object.values(state.characters).forEach((c, i) => { c.pos = [width / 2 + (i - 0.5) * 0.9, 0, depth + 0.6]; c.rot = Math.PI; c.level = null; });
      await openWorld(house, state, 'Menyiapkan rumah', { name: cityName || 'Griya Asri' }, first);
    },
    lots: () => LOTS,
    // 'kosong' sudah diwakili pilihan kavling bebas di menu
    templates: () => TEMPLATES.filter((t) => t.id !== 'kosong').map(({ id, name, lot, description }) => ({ id, name, lot, description })),

    saveBlueprint() {
      download(`${slug(store.doc.name)}.denah.json`, new Blob([JSON.stringify(toBlueprint(store.doc))], { type: 'application/json' }));
    },
    async importBlueprint(file) {
      const bp = parseBlueprint(await file.text());
      const price = houseCost(bp.house, assets).total;
      if (!sim.spend(price, `Blueprint ${bp.name}`, 'bangun')) throw new Error('Uang tidak cukup untuk membangun blueprint ini.');
      const state = sim.serialize();
      await openWorld(bp.house, state, 'Membangun blueprint');
      game.setMode('build');
    },
    planSvg: (level) => renderPlanSvg(store.doc, assets, { level: level ?? build.level, rooms: rooms(), dimensions: true, furniture: true, scale: 60 }),
    async exportPlan(format) {
      const svg = game.planSvg(), base = `${slug(store.doc.name)}-${slug(store.get('levels', build.level)?.name ?? 'lantai')}`;
      if (format === 'svg') download(`${base}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
      else download(`${base}.png`, await svgToPng(svg, 2400));
    },
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };

  engine.setTouch((x, y) => (mode === 'build' ? build.ownsTouch(x, y) : mode === 'city' && city.tool.id !== 'pilih'));

  /* ---- klik di mode Hidup ---- */
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerup', (e) => {
    if (mode !== 'live' || !down || e.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const ray = engine.ray(e.clientX, e.clientY);
    const who = director.pick(ray);
    if (who) { game.setActiveCharacter(who); return; }
    const hit = view.pick(ray, (k) => k === 'items' || k === 'walls' || k === 'slabs');
    const item = hit?.kind === 'items' && hit.id ? store.get('items', hit.id) : undefined;
    if (item) game.onItemClick?.(e.clientX, e.clientY, item);
  });

  sim.on((ev) => {
    if (ev.type === 'day') void saves.put(makeSave(`${store.doc.name} (otomatis)`, 'autosave')).catch((err) => console.warn('Simpan otomatis gagal', err));
  });

  let lastMinute = -1, night: boolean | null = null;
  engine.onFrame((dt) => {
    // kota dan keluarga tetap hidup di ketiga mode; pemain dapat menjeda waktu kapan saja
    sim.tick(dt);
    city.update(dt);
    const s = sim.state, minute = Math.floor(s.minutes);
    if (minute !== lastMinute) {
      lastMinute = minute;
      const hour = (s.minutes / 60) % 24;
      engine.setTime(hour);
      engine.setWeather(s.weather.kind, s.weather.intensity);
      const n = hour < 5.9 || hour > 17.8;
      if (n !== night) { night = n; view.setNight(n); hood.setNight(n); city.setNight(n); }
      followLevel();
    }
    director.update(dt);
    build.update(dt);
    // kamera kota yang jauh: rumah dan kampung digambar ringkas, rinciannya tidak ikut dihitung
    const far = mode === 'city' && city.view.homeFar({ doc: store.doc, revision: store.revision, placements: hood.placements });
    view.root.visible = director.root.visible = !far;
    hood.setDetailed(!far);
    if (!far) view.update(dt, engine.camera);
    hood.update(dt);
    for (const f of frames) f(dt);
  });
  return game;
}
