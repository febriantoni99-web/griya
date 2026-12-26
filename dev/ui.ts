/**
 * Halaman uji UI dengan GameApi tiruan. Parameter: ?mode=build|live &night &menu &n=300 (aset sintetis) &empty
 * window.t = { game, ui, clicks } untuk pemeriksaan dari konsol.
 */
import type { AssetMeta, BuildController, CharacterState, GameApi, GameMode, HouseDoc, Id, Kind, Lot, Manifest, SimApi, SimState, ToolOptions } from '../src/contracts';
import { rectPoly, wallLength } from '../src/building/geometry';
import { renderPlanSvg } from '../src/building/plan';
import { detectRooms } from '../src/building/rooms';
import { emptyDoc, HouseStore } from '../src/building/store';
import { mountUi } from '../src/ui/ui';

const q = new URLSearchParams(location.search), night = q.has('night');
const manifest = (await (await fetch('/assets/metadata/manifest.json')).json()) as Manifest;
// aset arsitektur contoh + penggandaan untuk menguji virtualisasi
const base = manifest.assets[0];
const fake = (id: string, name: string, x: Partial<AssetMeta>): AssetMeta => ({ ...base, id, name, thumb: `/assets/tidak-ada/${id}.png`, interactionPoints: [], utilities: undefined, light: undefined, effects: undefined, ...x });
if (!manifest.assets.some((a) => a.placement === 'opening')) {
  manifest.assets.push(fake('pintu_panel_jati', 'Pintu panel jati', { pack: 'architecture', category: 'pintu', placement: 'opening', dims: [0.9, 2.1, 0.17], price: 1_850_000, opening: { width: 0.9, height: 2.1, sill: 0, depth: 0.15 } }),
    fake('jendela_jungkit_2', 'Jendela jungkit dua daun', { pack: 'architecture', category: 'jendela', placement: 'opening', dims: [1.2, 1.2, 0.17], price: 1_250_000, opening: { width: 1.2, height: 1.2, sill: 0.9, depth: 0.15 } }));
}
const real = manifest.assets.filter((a) => ['living', 'kitchen'].includes(a.pack));
for (let i = 0; i < Number(q.get('n') ?? 0); i++) { const a = real[i % real.length]; manifest.assets.push({ ...a, id: `${a.id}_${i}`, name: `${a.name} ${i + 1}`, price: a.price + i * 10_000 }); }
const lib = { asset: (id: Id) => manifest.assets.find((a) => a.id === id), materialMeta: (id: Id) => manifest.materials.find((m) => m.id === id) };

/* ---------------------------------------------------------------- rumah contoh */
const LOT: Lot = { id: 'k2', name: 'Kavling 10 × 15', width: 10, depth: 15, price: 450_000_000 };
function sample(): HouseDoc {
  const d = emptyDoc(LOT, 'Rumah Teras Mangga');
  d.levels.L1 = { id: 'L1', index: 1, name: 'Lantai 2', elevation: 3.45, height: 3 };
  const w = (id: string, a: [number, number], b: [number, number], kind: 'wall' | 'partition' = 'wall') => { d.walls[id] = { id, level: 'L0', a, b, bulge: 0, thickness: kind === 'wall' ? 0.15 : 0.1, height: 3, base: 0, kind, matA: 'cat_krem', matB: 'cat_putih' }; };
  w('w1', [1, 4], [9, 4]); w('w2', [9, 4], [9, 12]); w('w3', [9, 12], [1, 12]); w('w4', [1, 12], [1, 4]); w('w5', [5, 4], [5, 8], 'partition'); w('w6', [1, 8], [9, 8], 'partition');
  d.slabs.s1 = { id: 's1', level: 'L0', kind: 'floor', polygon: rectPoly(1, 4, 9, 12), holes: [], offset: 0, thickness: 0.15, mat: 'ubin_putih_60', matSide: 'beton_halus' };
  d.roofs.r1 = { id: 'r1', level: 'L0', type: 'hip', polygon: rectPoly(1, 4, 9, 12), offset: 3, pitch: 30, overhang: 0.8, ridge: 0, mat: 'genteng_tanah', matUnder: 'kayu_pinus', thickness: 0.1 };
  d.openings.o1 = { id: 'o1', wall: 'w3', asset: 'pintu_panel_jati', at: 4, width: 0.9, height: 2.1, sill: 0, flip: false, mirror: false };
  d.openings.o2 = { id: 'o2', wall: 'w3', asset: 'jendela_jungkit_2', at: 1.6, width: 1.2, height: 1.2, sill: 0.9, flip: false, mirror: false };
  d.stairs.t1 = { id: 't1', level: 'L0', to: 'L1', type: 'L', pos: [8.2, 7.5], rot: 0, width: 0.9, run: 0.27, turn: 1, open: false, mat: 'kayu_jati', matSide: 'cat_putih', railing: true };
  const it = (id: string, asset: string, x: number, z: number, rot = 0, y = 0) => { d.items[id] = { id, asset, level: 'L0', pos: [x, y, z], rot }; };
  it('i1', 'sofa_minimalis_2', 3, 9, 0); it('i2', 'meja_tamu_jati', 3, 10.3); it('i3', 'kulkas_2pintu', 1.6, 4.6); it('i4', 'meja_makan_4', 7, 6); it('i5', 'lampu_lantai', 1.5, 8.6);
  return d;
}
const store = new HouseStore(q.has('empty') ? emptyDoc(LOT) : sample());

/* ---------------------------------------------------------------- simulasi tiruan */
const person = (id: string, name: string, age: number, look: Partial<CharacterState['look']>, needs: number[], x: Partial<CharacterState> = {}): CharacterState => ({
  id, name, asset: 'warga', age, traits: ['Ramah', 'Hobi masak'], look: { skin: '#a9744f', hair: 'pendek', hairColor: '#231a17', top: 'kaos', bottom: 'celana', topColor: '#33658a', bottomColor: '#2f2f33', ...look },
  needs: { lapar: needs[0], energi: needs[1], kebersihan: needs[2], kenyamanan: needs[3], hiburan: needs[4], sosial: needs[5] }, mood: needs.reduce((a, b) => a + b) / 6, job: null, pos: [3, 0.3, 9.6], rot: 0, level: 'L0', mode: 'idle', current: null, progress: 0, queue: [], autonomy: true,
  schedule: [{ hour: 5.5, activity: 'mandi' }, { hour: 6, activity: 'makan' }, { hour: 8, activity: 'kerja' }, { hour: 17, activity: 'bebas' }, { hour: 21.75, activity: 'tidur' }], skills: { memasak: 34.2, karier: 12, berkebun: 5.5 }, ...x,
});
const act = (id: string, action: 'cook' | 'eat' | 'watch_tv' | 'shower', label: string, auto = false) => ({ id, action, item: 'i1', point: null, auto, label });
const state: SimState = {
  schema: 1, minutes: 2 * 1440 + (night ? 21 : 9) * 60 + 7, speed: 1, money: 1_284_650_000, weather: { kind: night ? 'cerah' : 'berawan', intensity: 0.4, until: 9999, temperature: 29.4 },
  characters: q.has('empty') ? {} : {
    a: person('a', 'Ratna', 31, { hair: 'panjang', topColor: '#a5421f' }, [28, 62, 81, 55, 12, 91], { job: 'guru', mode: 'use', current: act('c1', 'cook', 'Memasak sayur asem'), progress: 0.45, queue: [act('q1', 'eat', 'Makan di meja makan'), act('q2', 'watch_tv', 'Menonton TV', true), act('q3', 'shower', 'Mandi pagi')] }),
    b: person('b', 'Bagas', 34, {}, [70, 44, 60, 72, 66, 40], { job: 'arsitek', mode: 'away', pos: [5, 0, 15] }),
    c: person('c', 'Nek Sumi', 67, { hair: 'hijab', topColor: '#4f7350', skin: '#94623f' }, [88, 90, 77, 64, 50, 70], { pos: [7, 0.3, 6.8] }),
    tetangga_wati: person('tetangga_wati', 'Bu Wati', 52, { hair: 'sanggul', topColor: '#7a4f86' }, [80, 80, 80, 80, 80, 80], { traits: ['Ramah', 'Tamu'], pos: [5, 0, 13.4], level: null }),
  },
  relationships: [{ a: 'a', b: 'b', value: 84, kind: 'pasangan' }, { a: 'c', b: 'a', value: 61, kind: 'keluarga' }, { a: 'a', b: 'tetangga_wati', value: 22, kind: 'tetangga' }],
  ledger: [{ day: 1, hour: 9.2, label: 'Sofa minimalis dua dudukan', amount: -4_200_000, category: 'bangun' }, { day: 2, hour: 17, label: 'Gaji Bagas', amount: 650_000, category: 'gaji' }, { day: 3, hour: 7.5, label: 'Belanja dapur', amount: -85_000, category: 'makanan' }],
  bills: [{ id: 'b1', label: 'Listrik', amount: 412_500, dueDay: 5 }, { id: 'b2', label: 'Air PDAM', amount: 98_000, dueDay: 2 }],
  utilities: { powerOn: true, waterOn: true, wattsUsed: 640, wattsMax: 2200, waterLitres: 312 }, house: { value: 684_300_000, comfort: 62, beauty: 48, function: 31 },
  notifications: [{ id: 'n1', at: 2900, text: 'Bu Wati datang bertamu.', tone: 'good' }, { id: 'n2', at: 3300, text: 'Tagihan air sudah lewat jatuh tempo.', tone: 'bad' }],
};
type Ev = Parameters<Parameters<SimApi['on']>[0]>[0];
const simL = new Set<(e: Ev) => void>(), fire = (type: Ev['type']) => { for (const f of simL) f({ type }); };
const sim: SimApi = {
  state, jobs: [{ id: 'guru', name: 'Guru SD', salaryPerDay: 280_000, start: 7, end: 14, days: [1, 2, 3, 4, 5], atHome: false }, { id: 'arsitek', name: 'Arsitek', salaryPerDay: 650_000, start: 9, end: 17, days: [1, 2, 3, 4, 5], atHome: false }, { id: 'penulis', name: 'Penulis lepas', salaryPerDay: 320_000, start: 9, end: 15, days: [1, 2, 3, 4, 6], atHome: true }],
  setMover: () => undefined, serialize: () => structuredClone(state), load: () => undefined,
  tick(dt) {
    state.minutes += dt * [0, 1, 5, 15][state.speed];
    const a = state.characters.a;
    if (a && state.speed) { a.needs.lapar = Math.max(0, a.needs.lapar - dt * 0.2); if (a.current && (a.progress += dt * 0.03) >= 1) { a.progress = 0; a.current = a.queue.shift() ?? null; } }
  },
  setSpeed(s) { state.speed = s; }, enqueue(c, x) { state.characters[c].queue.push({ ...x, id: `x${Math.random()}` }); fire('action'); },
  cancel(c, id) { const p = state.characters[c]; if (p.current?.id === id) { p.current = p.queue.shift() ?? null; p.progress = 0; } else p.queue = p.queue.filter((z) => z.id !== id); fire('action'); },
  setAutonomy(c, on) { state.characters[c].autonomy = on; }, setJob(c, j) { state.characters[c].job = j; },
  spend(n, label, category) { if (n > state.money) return false; state.money -= n; state.ledger.push({ day: 3, hour: 10, label, amount: -n, category }); fire('money'); return true; },
  earn(n, label, category) { state.money += n; state.ledger.push({ day: 3, hour: 10, label, amount: n, category }); fire('money'); },
  payBill(id) { const b = state.bills.find((z) => z.id === id); if (!b || !sim.spend(b.amount, b.label, 'tagihan')) return false; state.bills = state.bills.filter((z) => z !== b); return true; },
  actionsFor: (i) => (i.asset.includes('sofa') ? [{ action: 'sit', point: 'p', label: 'Duduk santai' }, { action: 'watch_tv', point: 'p', label: 'Menonton TV' }, { action: 'nap', point: 'p', label: 'Tidur siang' }] : i.asset.includes('kulkas') ? [{ action: 'get_food', point: 'p', label: 'Ambil makanan' }] : []),
  on(f) { simL.add(f); return () => simL.delete(f); },
};

/* ---------------------------------------------------------------- alat, tampilan, mesin tiruan */
const options: ToolOptions = { grid: 0.1, angleSnap: 15, wallThickness: 0.15, wallHeight: 3, asset: null, material: 'cat_putih', paintScope: 'face', roofType: 'gable', roofPitch: 30, roofOverhang: 0.8, stairType: 'straight', stairWidth: 0.9, railingStyle: 'besi', utilityKind: 'listrik' };
const sets = { status: new Set<(s: { hint: string; measure: string; valid: boolean; cost: number }) => void>(), sel: new Set<() => void>(), tool: new Set<() => void>() };
let tool: BuildController['tool'] = 'select', selection: { kind: Kind; id: Id }[] = [], level = 'L0';
const sub = <T,>(s: Set<T>) => (f: T) => { s.add(f); return () => { s.delete(f); }; };
const say = () => { for (const f of sets.status) f(tool === 'wall' ? { hint: 'Klik titik awal dinding, lalu klik titik berikutnya. Ketik angka untuk panjang pasti.', measure: '3,40 m, 90°', valid: true, cost: 4_350_000 } : tool === 'item' ? { hint: 'Benda menabrak dinding. Geser sedikit atau putar dengan R.', measure: '', valid: false, cost: 4_200_000 } : { hint: 'Klik objek untuk memilih. Shift untuk memilih beberapa.', measure: '', valid: true, cost: 0 }); };
const build: BuildController = {
  get tool() { return tool; }, options, get selection() { return selection; }, get level() { return level; },
  setTool(t, o) { tool = t; Object.assign(options, o); if (t !== 'select') build.select([]); for (const f of sets.tool) f(); say(); }, setOptions(o) { Object.assign(options, o); for (const f of sets.tool) f(); },
  select(r) { selection = r; for (const f of sets.sel) f(); }, setEnabled: () => undefined, setLevel(l) { level = l; },
  copy: () => undefined, paste: () => undefined, duplicate: () => undefined, rotate: () => undefined,
  remove() { store.transact('Hapus', (tx) => { for (const r of selection) tx.remove(r.kind, r.id); }); build.select([]); },
  addLevel(w) { const l = store.levelsSorted(), id = `L${Date.now()}`, top = l.at(-1)!, bot = l[0]; store.transact('Tambah lantai', (tx) => tx.put('levels', w === 'below' ? { id, index: bot.index - 1, name: 'Basement', elevation: bot.elevation - 3, height: 2.8 } : { id, index: top.index + 1, name: `Lantai ${top.index + 2}`, elevation: top.elevation + 3.15, height: 3 })); },
  onStatus: sub(sets.status), onSelection: sub(sets.sel), onTool: sub(sets.tool), update: () => undefined,
};
const canvas = document.querySelector<HTMLCanvasElement>('#dunia')!;
const clicks: string[] = [];
let camMode: 'orbit' | 'plan' | 'walk' = 'orbit', quality: 'low' | 'medium' | 'high' | 'ultra' = 'medium', walls: 'full' | 'cutaway' | 'down' = 'cutaway';
const listeners = new Set<Parameters<GameApi['on']>[0]>(), emit = (w: Parameters<Parameters<GameApi['on']>[0]>[0]) => { for (const f of listeners) f(w); };
store.subscribe(() => emit('doc'));
let mode: GameMode = 'live', active: Id | null = Object.keys(state.characters)[0] ?? null;
const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
let saves = [{ id: 's1', name: 'Rumah Teras Mangga', savedAt: '2026-12-24T19:20:00Z' }, { id: 's2', name: '<img src=x onerror=alert(1)> Rumah Nenek', savedAt: '2026-12-20T08:05:00Z' }];
const game = {
  store, build, sim, assets: { manifest, ...lib },
  engine: { canvas, get quality() { return quality; }, setQuality(v: typeof quality) { quality = v; }, get cameraMode() { return camMode; }, setCameraMode(m: typeof camMode) { camMode = m; }, focus: (p: unknown) => clicks.push(`focus ${JSON.stringify(p)}`), stats: () => ({ fps: 60, frameMs: 16.6, p95Ms: 18, drawCalls: 212, triangles: 412_000, textures: 40 }) },
  view: { get wallView() { return walls; }, setWallView(v: typeof walls) { walls = v; }, setActiveLevel: () => undefined, setRoofVisible: () => undefined, setUtilitiesVisible: () => undefined },
  get mode() { return mode; }, setMode(m: GameMode) { mode = m; if (m === 'build') build.setTool('select'); else build.select([]); emit('mode'); },
  get activeCharacter() { return active; }, setActiveCharacter(id: Id | null) { active = id; emit('character'); },
  issues: () => (q.has('empty') ? [] : [{ code: 'door-blocked', severity: 'error' as const, message: 'Pintu panel jati terhalang meja tamu.', refs: [{ kind: 'openings' as const, id: 'o1' }], at: [5, 1, 12] as [number, number, number] }, { code: 'no-water', severity: 'warn' as const, message: 'Kulkas belum tersambung ke listrik.', refs: [{ kind: 'items' as const, id: 'i3' }], at: [1.6, 1, 4.6] as [number, number, number] }]),
  rooms: () => detectRooms(store.doc, lib),
  houseCost: () => { const byCategory = { walls: 182_400_000, items: 96_350_000, slabs: 74_000_000, roofs: 61_200_000, openings: 24_800_000 }; return { total: Object.values(byCategory).reduce((a, b) => a + b), byCategory }; },
  async save(name: string, id = 's9') { await wait(100); saves = [{ id, name, savedAt: new Date().toISOString() }, ...saves.filter((s) => s.id !== id)]; return id; },
  async load() { await wait(Number(q.get('slow') ?? 500)); emit('loaded'); }, listSaves: async () => (q.has('empty') ? [] : saves), async deleteSave(id: Id) { saves = saves.filter((s) => s.id !== id); },
  exportSave: () => undefined, importSave: async () => undefined,
  async newGame(o: unknown) { clicks.push(`new ${JSON.stringify(o)}`); await wait(Number(q.get('slow') ?? 500)); emit('loaded'); },
  templates: () => [{ id: 't1', name: 'Rumah Tipe 45', lot: { id: 'k1', name: 'Kavling 6 × 15', width: 6, depth: 15, price: 270_000_000 }, description: 'Dua kamar, dapur terbuka, dan teras kecil.' }, { id: 't2', name: 'Rumah Teras Mangga', lot: LOT, description: 'Tiga kamar dengan halaman belakang dan pohon mangga.' }, { id: 't3', name: 'Rumah Sudut Dua Lantai', lot: { id: 'k3', name: 'Kavling 14 × 18', width: 14, depth: 18, price: 980_000_000 }, description: 'Empat kamar, mezzanine, garasi, dan kolam ikan.' }],
  saveBlueprint: () => clicks.push('blueprint'), importBlueprint: async () => { throw new Error('Berkas ini bukan blueprint Griya.'); }, exportPlan: async (f: string) => { clicks.push(`plan ${f}`); },
  planSvg: (l?: Id) => renderPlanSvg(store.doc, lib, { level: l ?? level, rooms: detectRooms(store.doc, lib), dimensions: true, furniture: true, scale: 60 }),
  on(f: Parameters<GameApi['on']>[0]) { listeners.add(f); return () => { listeners.delete(f); }; },
} as unknown as GameApi;

/* ---------------------------------------------------------------- dunia palsu untuk uji keterbacaan */
function paint(): void {
  canvas.width = innerWidth; canvas.height = innerHeight;
  const g = canvas.getContext('2d')!, w = canvas.width, hh = canvas.height, s = g.createLinearGradient(0, 0, 0, hh);
  s.addColorStop(0, night ? '#0b1526' : '#9fd0ee'); s.addColorStop(0.45, night ? '#1c2b40' : '#e9f3ee'); s.addColorStop(0.46, night ? '#16241b' : '#8fbf6a'); s.addColorStop(1, night ? '#0d1611' : '#6fa24f');
  g.fillStyle = s; g.fillRect(0, 0, w, hh);
  g.fillStyle = night ? '#ffcf7d' : '#fbf6ea'; g.fillRect(w * 0.36, hh * 0.38, w * 0.28, hh * 0.24); g.fillStyle = night ? '#4e2a1d' : '#b5583a'; g.beginPath(); g.moveTo(w * 0.33, hh * 0.38); g.lineTo(w * 0.43, hh * 0.24); g.lineTo(w * 0.57, hh * 0.24); g.lineTo(w * 0.67, hh * 0.38); g.fill();
}
paint(); addEventListener('resize', paint);
for (const t of ['pointerdown', 'wheel', 'click'] as const) canvas.addEventListener(t, () => clicks.push(`canvas:${t}`));

const ui = mountUi(game, document.querySelector<HTMLElement>('#ui')!);
canvas.addEventListener('click', (e) => { if (mode === 'live') ui.openActionMenu(e.clientX, e.clientY, store.get('items', 'i1')!); });
if (!q.has('menu')) { document.querySelector<HTMLElement>('.screen')!.hidden = true; document.querySelector('.screen')!.removeAttribute('aria-modal'); document.querySelector<HTMLElement>('.hud-all')!.inert = false; game.setMode((q.get('mode') as GameMode) ?? 'live'); state.speed = 1; ui.update(0); }
let last = performance.now();
const loop = (now: number) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; sim.tick(dt); ui.update(dt); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
/** panel tersembunyi menahan requestAnimationFrame; step() menjalankan pembaruan manual */
const step = (n = 4) => { for (let i = 0; i < n; i++) ui.update(0.5); };
Object.assign(window, { t: { step, game, ui, clicks, state, wallLength } });
