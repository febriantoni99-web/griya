import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { HouseDoc, Opening, Vec2, Wall } from '../src/contracts';
import { emptyDoc } from '../src/building/store';
import { area, pointInPolygon } from '../src/building/geometry';
import { drawMinimap, renderPlanSvg, wallShapes } from '../src/building/plan';
import { detectRooms } from '../src/building/rooms';
import { TEMPLATES } from '../src/building/templates';
import { inspect, realLib as lib } from './periksa-rumah';

const wall = (id: string, a: Vec2, b: Vec2, p: Partial<Wall> = {}): Wall => ({ id, level: 'L0', a, b, bulge: 0, thickness: 0.2, height: 3, base: 0, kind: 'wall', matA: 'cat_putih', matB: 'cat_putih', ...p });
const hole = (id: string, w: string, at: number, width: number, sill = 0): Opening => ({ id, wall: w, asset: null, at, width, height: 1, sill, flip: false, mirror: false });
const covered = (s: ReturnType<typeof wallShapes>, p: Vec2) => [...s.joints, ...s.slices.map((k) => k.poly)].some((q) => pointInPolygon(p, q));

/** Pemeriksa XML kecil: tag seimbang, atribut berkutip, tanpa NaN. */
function wellFormed(svg: string): void {
  const stack: string[] = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z_:-]+="[^"<]*")*)\s*(\/?)>|<|>/g)) {
    if (!m[2]) throw new Error(`tanda sudut liar di ${m.index}: ${svg.slice(m.index - 30, m.index + 60)}`);
    if (m[1]) { if (stack.pop() !== m[2]) throw new Error(`tag ${m[2]} tidak seimbang`); } else if (!m[4]) stack.push(m[2]);
  }
  expect(stack).toEqual([]);
  expect(svg).not.toMatch(/NaN|Infinity|undefined/);
}

describe('bentuk dinding', () => {
  it('sudut siku: luas tepat, tanpa celah dan tanpa tonjolan', () => {
    const s = wallShapes([wall('a', [0, 0], [4, 0]), wall('b', [4, 0], [4, 3])], []);
    expect(s.slices.reduce((t, k) => t + area(k.poly), 0)).toBeCloseTo(0.2 * 4 + 0.2 * 3, 6);
    expect(covered(s, [4.09, -0.09])).toBe(true);
    expect(covered(s, [4.11, 0])).toBe(false);
  });
  it('simpul tiga dan empat dinding tertutup penuh', () => {
    const arms = [wall('a', [0, 0], [2, 0]), wall('b', [0, 0], [-2, 0]), wall('c', [0, 0], [0, 2], { thickness: 0.1 }), wall('d', [0, 0], [-1.5, -1.5])];
    for (const n of [3, 4]) { const s = wallShapes(arms.slice(0, n), []); for (const p of [[0, 0.02], [0.05, -0.05], [-0.04, 0.07]] as Vec2[]) expect(covered(s, p)).toBe(true); }
  });
  it('bukaan memotong dinding, kecuali yang di atas bidang potong', () => {
    const s = wallShapes([wall('a', [0, 0], [6, 0])], [hole('p', 'a', 1.5, 1), hole('j', 'a', 4, 1, 0.9), hole('b', 'a', 5.5, 0.6, 1.95)]);
    expect(s.slices).toHaveLength(3);
    expect([1.5, 4].map((x) => covered(s, [x, 0.01]))).toEqual([false, false]);
    expect([0.5, 2.5, 5.5].map((x) => covered(s, [x, 0.01]))).toEqual([true, true, true]);
  });
  it('dinding lengkung mengikuti busur', () => {
    const s = wallShapes([wall('a', [0, 0], [4, 0], { bulge: 1 })], []);
    expect(area(s.slices[0].poly)).toBeCloseTo(Math.PI * 2 * 0.2, 1);
    expect(covered(s, [2, -2])).toBe(true); expect(covered(s, [2, 0])).toBe(false);
  });
});

describe('renderPlanSvg', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s: SVG sah untuk semua lantai dan memuat nama ruang serta luasnya', (_id, t) => {
    const doc = t.build(), rooms = detectRooms(doc, lib);
    for (const l of Object.values(doc.levels)) {
      const svg = renderPlanSvg(doc, lib, { level: l.id, rooms });
      wellFormed(svg);
      for (const r of rooms.filter((k) => k.level === l.id)) { expect(svg).toContain(r.name.toUpperCase()); expect(svg).toContain(`${r.area.toFixed(1).replace('.', ',')} m\u00b2`); }
      const own = Object.values(doc.openings).filter((o) => doc.walls[o.wall].level === l.id && o.sill < 1.2);
      expect(svg.match(/data-opening=/g)?.length ?? 0).toBeGreaterThanOrEqual(own.length);
      if (Object.values(doc.stairs).some((s) => s.level === l.id)) expect(svg).toContain('NAIK');
    }
  });
  it('daun pintu berayun ke sisi yang benar dan mirror memindahkan engselnya', () => {
    const d: HouseDoc = emptyDoc({ id: 'l', name: 'x', width: 6, depth: 6, price: 0 });
    d.walls.w = wall('w', [1, 3], [5, 3]);                                      // sisi B = +z; muka depan pintu ke sana, daun ke -z
    const arc = (o: Partial<Opening>) => {
      d.openings.o = { ...hole('o', 'w', 2, 0.9), asset: 'pintu_panel_jati', height: 2.1, ...o };
      const g = /matrix\(([^)]+)\)" data-opening="[^"]*">.*?d="M([-\d.]+) ([-\d.]+)A/.exec(renderPlanSvg(d, lib, { scale: 100, dimensions: false }))!;
      const [a, b, c, e, x, y] = g[1].split(' ').map(Number), [px, pz] = [Number(g[2]), Number(g[3])];
      return [Math.sign(a * px + c * pz + x - x), Math.sign(b * px + e * pz + y - y)];
    };
    expect(arc({})).toEqual([-1, -1]);
    expect(arc({ mirror: true })).toEqual([1, -1]);
    expect(arc({ flip: true })).toEqual([1, 1]);
  });
  it('jendela tidak pernah digambar sebagai daun pintu, juga bila dilihat dari lantai di atasnya', () => {
    const doc = TEMPLATES.find((t) => t.id === 'rumah_tingkat')!.build();
    for (const level of Object.keys(doc.levels)) {
      const windows = [...renderPlanSvg(doc, lib, { level }).matchAll(/data-opening="jendela_[^"]*">(.*?)<\/g>/gs)];
      expect(windows.filter((m) => /A[\d.]+ [\d.]+ 0 0/.test(m[1])).length, level).toBe(0);
      if (level === 'L1') expect(windows.length).toBeGreaterThan(4);
    }
  });
  it('denah mezzanine ikut menggambar dinding tinggi dari lantai bawah', () => {
    const doc = TEMPLATES.find((t) => t.id === 'rumah_mezzanine')!.build();
    expect(renderPlanSvg(doc, lib, { level: 'M' })).toContain('data-opening="jendela_jungkit_2"');
  });
  it('rantai dimensi memuat ukuran lahan, dan opsi menghilangkannya', () => {
    const doc = TEMPLATES[0].build();
    const all = renderPlanSvg(doc, lib, { rooms: detectRooms(doc, lib) }), bare = renderPlanSvg(doc, lib, { dimensions: false, furniture: false });
    expect(all).toContain('>8,00<'); expect(all).toContain('>15,00<'); expect(all).toContain('id="perabot"');
    expect(bare).not.toContain('dimensi-'); expect(bare).not.toContain('id="perabot"');
  });
  it('nama dari luar tidak bisa menyisipkan markup', () => {
    const doc: HouseDoc = emptyDoc({ id: 'l', name: 'x', width: 5, depth: 5, price: 0 }, '</text><script>alert(1)</script>"&');
    const svg = renderPlanSvg(doc, lib);
    wellFormed(svg); expect(svg).not.toContain('<script');
  });
});

it('peta mini menggambar lahan dan orang tanpa menyentuh DOM', () => {
  const calls: string[] = [];
  const ctx = new Proxy({ canvas: { width: 160, height: 160 } } as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : (...a: number[]) => { calls.push(k); for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${k} menerima ${v}`); }),
    set: (o, k: string, v) => { o[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  drawMinimap(ctx, TEMPLATES[0].build(), lib, null, [{ pos: [4, 0, 14], active: true }, { pos: [2, 0.3, 8], level: 'L0' }]);
  expect(calls.filter((c) => c === 'arc')).toHaveLength(2);
  expect(calls.filter((c) => c === 'save').length).toBe(calls.filter((c) => c === 'restore').length);
});

/** `GRIYA_DENAH=<berkas laporan>`: tulis docs/denah/*.svg dan laporan cacat tiap rumah. */
it.runIf(process.env.GRIYA_DENAH)('tulis contoh denah', async () => {
  const load = async (f: string) => (await import(/* @vite-ignore */ `../src/building/${f}.ts`)) as Record<string, (...a: unknown[]) => unknown>;
  const { validateHouse } = await load('validate'), { houseCost } = await load('cost');
  mkdirSync('docs/denah', { recursive: true });
  const log: string[] = [];
  for (const t of TEMPLATES) {
    const doc = t.build(), rooms = detectRooms(doc, lib);
    for (const l of Object.values(doc.levels)) writeFileSync(`docs/denah/${t.id}_${l.id}.svg`, renderPlanSvg(doc, lib, { level: l.id, rooms }));
    if (t.id === 'kosong') continue;
    log.push(`== ${t.id} biaya ${Math.round((houseCost(doc, lib) as { total: number }).total / 1e6)} juta`, ...rooms.map((r) => `  ${r.level} ${r.name} ${r.area.toFixed(1)}`));
    log.push(...inspect(doc).problems.map((p) => `  ! ${p}`), ...(validateHouse(doc, lib) as { severity: string; code: string; message: string; at?: number[]; refs: { id: string }[] }[]).map((i) => `  ${i.severity} ${i.code}: ${i.message} [${i.refs.map((r) => doc.items[r.id]?.asset ?? r.id).join()}] ${i.at?.map((v) => v.toFixed(2)) ?? ''}`));
  }
  writeFileSync(process.env.GRIYA_DENAH!, log.join('\n'));
}, 120_000);
