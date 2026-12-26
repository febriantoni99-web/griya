import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AssetLibrary, AssetMeta, Engine, HouseDoc, Item, Kind, Slab, Vec2, Wall } from '../src/contracts';
import { HouseStore, emptyDoc } from '../src/building/store';
import { rectPoly } from '../src/building/geometry';
import { createHouseView } from '../src/building/view';
import { ASSETS } from './fixtures';

function stubAssets() {
  const mats = new Map<string, THREE.Material>(), gates: (() => void)[] = [];
  let hold = false;
  const door: AssetMeta = { ...ASSETS.find((a) => a.id === 'pintu_panel_jati')!, movingParts: [{ node: 'MOVE_daun', type: 'hinge', axis: [0, 1, 0], range: [0, 1.5] }] };
  const lib: AssetLibrary = {
    manifest: { version: 1, generatedAt: '', assets: ASSETS, materials: [] },
    asset: (id) => (id === door.id ? door : ASSETS.find((a) => a.id === id)), materialMeta: () => undefined,
    material: (id) => { let m = mats.get(id); if (!m) mats.set(id, (m = new THREE.MeshStandardMaterial({ name: `M_${id}` }))); return m; },
    async instantiate(id) {
      if (hold) await new Promise<void>((r) => gates.push(r));
      const { bbox } = lib.asset(id)!, s = bbox.max.map((v, i) => v - bbox.min[i]), g = new THREE.Group(), n = new THREE.Group();
      n.name = 'MOVE_daun';
      n.add(new THREE.Mesh(new THREE.BoxGeometry(...(s as [number, number, number])).translate((bbox.min[0] + bbox.max[0]) / 2, (bbox.min[1] + bbox.max[1]) / 2, (bbox.min[2] + bbox.max[2]) / 2), lib.material('kayu_jati')));
      g.add(n); g.name = id;
      return g;
    },
    gltf: () => Promise.reject(new Error('tidak dipakai')), preload: async () => {},
  };
  return { lib, hold: (v: boolean) => { hold = v; }, release: () => gates.splice(0).forEach((f) => f()) };
}
const engine = { quality: 'medium', cameraMode: 'orbit' } as unknown as Engine;
const cam = (from: [number, number, number], to: [number, number, number]) => { const c = new THREE.PerspectiveCamera(45, 1, 0.1, 200); c.position.set(...from); c.lookAt(...to); c.updateMatrixWorld(true); return c; };
const wall = (id: string, a: Vec2, b: Vec2): Wall => ({ id, level: 'L0', a, b, bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: 'luar', matB: 'dalam' });
const slab = (id: string, p: Partial<Slab> = {}): Slab => ({ id, level: 'L0', kind: 'floor', polygon: rectPoly(1, 1, 7, 9), holes: [], offset: 0, thickness: 0.15, mat: 'teraso', matSide: 'beton', ...p });
const item = (id: string, asset: string, p: Partial<Item> = {}): Item => ({ id, asset, level: 'L0', pos: [4, 0, 5], rot: 0, ...p });
/** kotak 6 x 8 m; urutan sudut membuat sisi A menghadap keluar */
function house(): HouseDoc {
  const d = emptyDoc({ id: 'l', name: '', width: 8, depth: 15, price: 0 }), c = rectPoly(1, 1, 7, 9);
  c.forEach((p, i) => { d.walls[`w${i}`] = wall(`w${i}`, p, c[(i + 1) % 4]); });
  d.slabs.lantai = slab('lantai');
  d.openings.pintu = { id: 'pintu', wall: 'w2', asset: 'pintu_panel_jati', at: 3, width: 0.9, height: 2.1, sill: 0, flip: false, mirror: false };
  d.items.sofa = item('sofa', 'sofa_minimalis_2');
  d.roofs.atap = { id: 'atap', level: 'L0', type: 'hip', polygon: c, offset: 3, pitch: 30, overhang: 0.5, ridge: 0, mat: 'genteng_tanah', matUnder: 'cat_putih', thickness: 0.12 };
  return d;
}
const setup = async (doc = house()) => { const a = stubAssets(), store = new HouseStore(doc), view = createHouseView(store, a.lib, engine); await view.settled(); return { ...a, store, view }; };
const size = (view: { objectOf(k: Kind, id: string): THREE.Object3D | null }, k: Kind, id: string) => { const o = view.objectOf(k, id)!; o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); };
const digest = (root: THREE.Object3D) => { const out: string[] = []; root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && o.visible) out.push(`${o.name}:${g.getAttribute('position').count}:${o.getWorldPosition(new THREE.Vector3()).toArray().map((v) => v.toFixed(3))}`); }); return out.sort().join('\n'); };

describe('HouseView', () => {
  it('menggabung statis: jumlah mesh jauh di bawah jumlah entitas', async () => {
    const d = house();
    for (let i = 0; i < 40; i++) d.columns[`k${i}`] = { id: `k${i}`, level: 'L0', pos: [i * 0.2, 12], size: [0.1, 0.1], round: false, height: 2, mat: 'luar' };
    const { view } = await setup(d);
    let n = 0; view.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.layers.mask) n++; });
    expect(n).toBeLessThan(14);
  });
  it('edit, undo, redo dan load menghasilkan keadaan yang sama dengan bangun dari awal', async () => {
    const { view, store } = await setup(), before = digest(view.root);
    store.transact('ubah', (tx) => {
      tx.patch('walls', 'w0', { height: 2.5 }); tx.remove('walls', 'w2'); tx.patch('levels', 'L0', { elevation: 0.5 });
      tx.put('walls', wall('t', [4, 1], [4, 9])); tx.put('items', item('meja', 'meja_makan_4', { pos: [2, 0, 3] })); tx.remove('roofs', 'atap');
    });
    await view.settled();
    const after = digest(view.root);
    expect(after).not.toBe(before);
    expect(after).toBe(digest((await setup(store.serialize())).view.root));
    store.undo(); await view.settled(); expect(digest(view.root)).toBe(before);
    store.redo(); await view.settled(); expect(digest(view.root)).toBe(after);
    store.load(house()); await view.settled(); expect(digest(view.root)).toBe(before);
  });
  it('basement: galian tanah selalu ada di bawah pelat terendah, dinding lubang hanya saat basement tersembunyi, tidak ikut pick', async () => {
    const d = house(), up = await setup(house());
    expect(up.view.root.getObjectByName('lantai:@galian')).toBeUndefined();
    d.levels.B1 = { ...d.levels.L0, id: 'B1', elevation: -2.8 }; d.slabs.bawah = slab('bawah', { level: 'B1' });
    const { view } = await setup(d), c = cam([4, 20, 12], [4, 0, 5]), shown = (n: string) => view.root.getObjectByName(`lantai:${n}`)!.visible;
    const pit = new THREE.Box3().setFromObject(view.root.getObjectByName('lantai:@galian')!);
    expect(pit.min.toArray().map((v) => +v.toFixed(2))).toEqual([0, -2.98, 0]); expect(pit.max.x).toBeCloseTo(8); expect(pit.max.z).toBeCloseTo(15); expect(pit.max.y).toBeLessThan(0);
    view.setActiveLevel('B1', true); view.update(1, c);
    expect([shown('@tanah'), shown('@galian'), shown('@lubang')]).toEqual([false, true, false]);
    expect(view.pick(new THREE.Raycaster(new THREE.Vector3(7.8, 5, 14), new THREE.Vector3(0, -1, 0)))).toBeNull();
    view.setActiveLevel('L0', true); view.update(1, c);
    expect([shown('@tanah'), shown('@galian'), shown('@lubang')]).toEqual([true, true, true]);
  });
  it('hanya bagian terdampak yang dibangun ulang', async () => {
    const { view, store } = await setup(), geos = () => { const m = new Map<string, string>(); view.root.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh && /:/.test(o.name)) m.set(o.name, x.geometry.uuid); }); return m; };
    const a = geos();
    store.transact('geser', (tx) => tx.patch('items', 'sofa', { pos: [3, 0, 4] }));
    await view.settled();
    expect([...geos()]).toEqual([...a]);
    store.transact('cat', (tx) => tx.patch('walls', 'w1', { matB: 'biru' }));
    await view.settled();
    expect(geos().get('base:teraso')).toBe(a.get('base:teraso')); expect(geos().get('wall:dalam')).not.toBe(a.get('wall:dalam'));
  });
  it('pick: dinding dengan sisi, bukaan, item, lantai, tanah; filter dihormati', async () => {
    const { view } = await setup(), ray = (o: [number, number, number], d: [number, number, number]) => new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize());
    view.setRoofVisible(false); view.update(0.1, cam([4, 10, 30], [4, 0, 5]));
    const out = view.pick(ray([2, 1.5, 14], [0, 0, -1]))!;
    expect(out).toMatchObject({ kind: 'walls', id: 'w2', side: 'A', level: 'L0' }); expect(out.point[2]).toBeCloseTo(9.075); expect(out.normal[2]).toBeCloseTo(1);
    expect(view.pick(ray([4, 1.5, 5], [0, 0, -1]), (k) => k === 'walls')).toMatchObject({ id: 'w0', side: 'B' });
    expect(view.pick(ray([4, 1.5, 14], [0, 0, -1]))).toMatchObject({ kind: 'openings', id: 'pintu' });
    expect(view.pick(ray([4, 6, 5], [0, -1, 0]))).toMatchObject({ kind: 'items', id: 'sofa' });
    expect(view.pick(ray([4, 6, 5], [0, -1, 0]), (k) => k !== 'items')).toMatchObject({ kind: 'slabs', id: 'lantai', side: 'top' });
    expect(view.pick(ray([4, 6, 12], [0, -1, 0]))).toMatchObject({ kind: 'ground', id: null });
    view.setRoofVisible(true); view.update(0.1, cam([4, 10, 30], [4, 0, 5]));
    expect(view.pick(ray([4, 9, 5], [0, -1, 0]))).toMatchObject({ kind: 'roofs', id: 'atap' });
  });
  it('item yang masih dimuat dapat dipilih lewat kotak; hasil usang diabaikan', async () => {
    const { view, store, hold, release } = await setup();
    hold(true);
    store.transact('baru', (tx) => tx.put('items', item('tv', 'rak_tv_oak', { pos: [2, 0, 3] })));
    const down = new THREE.Raycaster(new THREE.Vector3(2, 2, 3), new THREE.Vector3(0, -1, 0));
    expect(view.pick(down)).toMatchObject({ kind: 'items', id: 'tv' });
    store.transact('ganti', (tx) => tx.patch('items', 'tv', { asset: 'meja_makan_4' }));
    view.pick(down);
    release(); await view.settled();
    const names: string[] = []; view.objectOf('items', 'tv')!.traverse((o) => names.push(o.name));
    expect(names).toContain('meja_makan_4'); expect(names).not.toContain('rak_tv_oak');
    store.transact('hapus', (tx) => tx.remove('items', 'tv')); hold(false);
    expect(view.objectOf('items', 'tv')).toBeNull();
  });
  it('cutaway memotong dinding di depan saja, dari sudut mana pun; down memotong semua', async () => {
    const { view } = await setup();
    const isLow = (i: number) => { const p = [[4, 1], [7, 5], [2, 9], [1, 5]][i], r = new THREE.Raycaster(new THREE.Vector3(p[0], 6, p[1]), new THREE.Vector3(0, -1, 0)); return view.pick(r, (k) => k === 'walls')!.point[1] < 1; };
    view.setWallView('cutaway'); view.setRoofVisible(false);
    const at = (from: [number, number, number]) => { const c = cam(from, [4, 0, 5]); for (let i = 0; i < 20; i++) view.update(0.05, c); return [0, 1, 2, 3].filter(isLow); };
    expect(at([4, 12, 25])).toEqual([2]); expect(at([20, 12, 5])).toEqual([1]); expect(at([15, 12, -8])).toEqual([0, 1]);
    expect(at([4.01, 30, 5.3])).toEqual([2]);
    view.setWallView('down'); expect(at([4, 12, 25])).toEqual([0, 1, 2, 3]);
    view.setWallView('full'); expect(at([4, 12, 25])).toEqual([]);
  });
  it('histeresis: goyangan kecil di ambang tidak membuat dinding berkedip', async () => {
    const { view } = await setup();
    view.setWallView('cutaway');
    let flips = 0, last: boolean | null = null;
    for (let i = 0; i < 60; i++) {
      const a = 0.18 + 0.05 * Math.sin(i * 1.7), c = cam([4 + Math.cos(a) * 20, 10, 5 + Math.sin(a) * 20], [4, 0, 5]);
      for (let k = 0; k < 8; k++) view.update(0.05, c);
      const low = view.pick(new THREE.Raycaster(new THREE.Vector3(2, 6, 9), new THREE.Vector3(0, -1, 0)), (k) => k === 'walls')!.point[1] < 1;
      if (last !== null && low !== last) flips++;
      last = low;
    }
    expect(flips).toBeLessThanOrEqual(1);
  });
  it('lantai aktif dan isolasi', async () => {
    const d = house();
    d.levels.L1 = { id: 'L1', index: 1, name: 'Lantai 2', elevation: 3.5, height: 3 };
    d.slabs.atas = slab('atas', { level: 'L1' });
    const { view } = await setup(d), vis = (k: Kind, id: string) => { for (let o: THREE.Object3D | null = view.objectOf(k, id); o; o = o.parent) if (!o.visible) return false; return true; };
    const go = () => view.update(0.1, cam([4, 12, 25], [4, 0, 5]));
    go(); expect([vis('slabs', 'lantai'), vis('slabs', 'atas')]).toEqual([true, true]);
    view.setActiveLevel('L0', false); go(); expect([vis('slabs', 'lantai'), vis('slabs', 'atas')]).toEqual([true, false]);
    view.setActiveLevel('L1', false); go(); expect([vis('slabs', 'lantai'), vis('slabs', 'atas')]).toEqual([true, true]);
    view.setActiveLevel('L1', true); go(); expect([vis('slabs', 'lantai'), vis('slabs', 'atas')]).toEqual([false, true]);
  });
  it('pintu: skala mengikuti bukaan dan tebal dinding, engsel bergerak dan bertahan setelah dimuat ulang', async () => {
    const { view, store } = await setup();
    store.transact('ukuran', (tx) => { tx.patch('openings', 'pintu', { width: 1.2 }); tx.patch('walls', 'w2', { thickness: 0.3 }); });
    await view.settled();
    const s = size(view, 'openings', 'pintu');
    expect(s.x).toBeCloseTo(1.2, 3); expect(s.z).toBeCloseTo(0.17 * 2, 3);
    view.setOpen('openings', 'pintu', 0.5);
    const leaf = () => view.objectOf('openings', 'pintu')!.getObjectByName('MOVE_daun')!;
    expect(new THREE.Euler().setFromQuaternion(leaf().quaternion).y).toBeCloseTo(0.75);
    store.undo(); await view.settled(); store.load(store.serialize()); await view.settled();
    expect(leaf().quaternion.y).toBeCloseTo(0);                       // load mengosongkan keadaan pintu
  });
  it('lampu nyata berjumlah tetap dan mengikuti malam', async () => {
    const d = house();
    for (let i = 0; i < 12; i++) d.items[`l${i}`] = item(`l${i}`, 'lampu_gantung_rotan', { pos: [2 + (i % 4), 3, 2 + i * 0.5], on: i === 0 ? false : undefined });
    const { view } = await setup(d), c = cam([4, 12, 25], [4, 0, 5]), lights = () => { const l: THREE.PointLight[] = []; view.root.traverse((o) => { if ((o as THREE.PointLight).isPointLight) l.push(o as THREE.PointLight); }); return l; };
    view.update(0.1, c); expect(lights()).toHaveLength(4); expect(lights().every((l) => l.intensity === 0)).toBe(true);
    view.setNight(true); for (let i = 0; i < 20; i++) view.update(0.1, c);
    expect(lights()).toHaveLength(4); expect(lights().every((l) => l.intensity > 0)).toBe(true);
    view.setNight(false); for (let i = 0; i < 20; i++) view.update(0.1, c);
    expect(lights().every((l) => l.intensity === 0)).toBe(true);
  });
  it('seleksi menambah dan membersihkan lapisan; dispose mengosongkan root', async () => {
    const { view, store } = await setup(), c = cam([4, 12, 25], [4, 0, 5]), count = () => { let n = 0; view.root.traverse(() => n++); return n; };
    view.update(0.1, c);
    const n = count();
    view.setSelection([{ kind: 'walls', id: 'w0' }, { kind: 'items', id: 'sofa' }]); view.setHover({ kind: 'slabs', id: 'lantai' }); view.update(0.1, c);
    expect(count()).toBeGreaterThan(n);
    view.setSelection([]); view.setHover(null); view.update(0.1, c); expect(count()).toBe(n);
    view.dispose(); expect(view.root.children).toHaveLength(0);
    store.transact('x', (tx) => tx.remove('items', 'sofa'));
  });
});
