/** Menarik benda di rumah contoh dengan katalog asli dan kamera miring (laporan QA: sofa hanya bergeser 1 cm). */
import { beforeEach, expect, it } from 'vitest';
import type { AssetMeta, Item, Manifest, Vec2, Vec3 } from '../src/contracts';
import manifest from '../assets/metadata/manifest.json';
import { HouseStore } from '../src/building/store';
import { TEMPLATES } from '../src/building/templates';
import { createSession } from '../src/building/tools/index';
import type { Session, ToolInput } from '../src/building/tools/session';

const M = manifest as unknown as Manifest, A = new Map<string, AssetMeta>(M.assets.map((a) => [a.id, a]));
const lib = { asset: (id: string) => A.get(id), materialMeta: (id: string) => M.materials.find((m) => m.id === id) };
const EYE: Vec3 = [10, 9, 20];
let s: Session, store: HouseStore, hint = '', sofa: Item;
beforeEach(() => {
  store = new HouseStore(TEMPLATES.find((t) => t.id === 'rumah_awal')!.build());
  s = createSession({ store, lib, canSpend: () => true, onSpend: () => undefined });
  s.onStatus = (x) => { hint = x.hint; };
  sofa = store.all('items').find((x) => x.asset === 'sofa_minimalis_2')!;
});
/** Kursor yang menunjuk titik dunia `p` dilihat dari EYE */
const aim = (p: Vec3, it: Item, dragging: boolean): ToolInput => ({
  at: (y) => { const t = (y - EYE[1]) / (p[1] - EYE[1]); return [EYE[0] + (p[0] - EYE[0]) * t, EYE[2] + (p[2] - EYE[2]) * t] as Vec2; },
  hit: { kind: 'items', id: it.id, point: p, normal: [0, 1, 0], level: it.level }, shift: false, ctrl: false, alt: false, radius: 0.12, dragging,
});
const drag = (it: Item, d: Vec2, preview?: () => void) => {
  const y = s.elev(it.level) + it.pos[1] + 0.5, a: Vec3 = [it.pos[0], y, it.pos[2]], b: Vec3 = [a[0] + d[0], y, a[2] + d[1]];
  s.setTool('select'); s.move(aim(a, it, false)); s.down(aim(a, it, false));
  for (let k = 1; k <= 12; k++) s.move(aim([a[0] + (d[0] * k) / 12, y, a[2] + (d[1] * k) / 12], it, true));
  preview?.();
  s.up(aim(b, it, true), true);
  return store.get('items', it.id)!.pos;
};
const ghost = () => s.evaluation!.changes.find((c) => c.id === sofa.id)!.after as Item;

it('sofa mengikuti kursor walau kamera miring dan benda berdiri di dekat dinding', () => {
  const p = drag(sofa, [0.3, 0.3]);
  expect(Math.abs(p[0] - sofa.pos[0] - 0.3)).toBeLessThanOrEqual(0.06); expect(Math.abs(p[2] - sofa.pos[2] - 0.3)).toBeLessThanOrEqual(0.06);
  s.undo(); expect(store.get('items', sofa.id)).toEqual(sofa);
});
it('dekat dinding tetap merapat dan bisa digeser menyusurinya', () => {
  const p = drag(sofa, [0.05, -0.4]);
  expect(p[0]).toBeCloseTo(1.71); expect(p[2]).toBeLessThan(sofa.pos[2] - 0.3);
});
it('tujuan yang menabrak: pratinjau tetap mengikuti kursor, dilepas = posisi semula persis', () => {
  const p = drag(sofa, [1.2, 0], () => {
    expect(s.evaluation!.valid).toBe(false); expect(hint).toMatch(/bertabrakan/);
    expect(ghost().pos[0]).toBeCloseTo(sofa.pos[0] + 1.2, 0);
  });
  expect(p).toEqual(sofa.pos); expect(store.get('items', sofa.id)).toBe(sofa); expect(store.canUndo).toBe(false);
});
it('benda di atas rak tidak melompat saat digenggam di tengah badannya', () => {
  const tv = store.all('items').find((x) => x.asset === 'tv_layar_43')!, p = drag(tv, [0, 0.1]);
  expect(p[0]).toBeCloseTo(tv.pos[0], 1); expect(Math.abs(p[2] - tv.pos[2] - 0.1)).toBeLessThanOrEqual(0.06); expect(store.get('items', tv.id)!.parent).toBe(tv.parent);
});
it('menarik dari lantai membuat kotak pilih; lantai baru terseret bila sudah dipilih', () => {
  const floor = store.all('slabs').find((x) => x.kind === 'floor')!, before = JSON.stringify(store.serialize());
  const on = (x: number, z: number, dragging = false): ToolInput => ({ ...aim([x, s.elev(sofa.level), z], sofa, dragging), hit: { kind: 'slabs', id: floor.id, point: [x, s.elev(sofa.level), z], normal: [0, 1, 0], level: floor.level } });
  s.setTool('select');
  s.down(on(1.4, 7.3)); s.move(on(3.3, 8.6, true)); s.up(on(3.3, 8.6, true), true);
  const ids = s.selection.map((r) => r.id);
  expect(ids).toContain(sofa.id); expect(ids).not.toContain(floor.id); expect(JSON.stringify(store.serialize())).toBe(before);
  s.down(on(2.2, 7.4)); s.up(on(2.2, 7.4), false);
  expect(s.selection).toEqual([{ kind: 'slabs', id: floor.id }]);
});
