import { beforeEach, describe, expect, it } from 'vitest';
import type { Item, Kind, PickHit, Vec2 } from '../src/contracts';
import { entityCost, houseCost } from '../src/building/cost';
import { area, closestOnWall, dist, pointInPolygon, stairLayout, wallLength, wallPath } from '../src/building/geometry';
import { HouseStore, emptyDoc } from '../src/building/store';
import { bulgeThrough } from '../src/building/tools/draw';
import { addLevel, copySelection, duplicateSelection, flipSelection, pasteClipboard, removeSelection, rotateSelection } from '../src/building/tools/edit';
import { createSession } from '../src/building/tools/index';
import { REFUND, parseNumbers, type Session, type Status, type ToolInput } from '../src/building/tools/session';
import { detectRooms } from '../src/building/rooms';
import { validateHouse } from '../src/building/validate';
import { lib } from './fixtures';

let s: Session, store: HouseStore, money: number, status: Status;
const START = 1e10;
beforeEach(() => {
  store = new HouseStore(emptyDoc({ id: 'l', name: 'Uji', width: 12, depth: 15, price: 180_000_000 }));
  money = START;
  s = createSession({ store, lib, canSpend: (n) => money >= n, onSpend: (n) => { money -= n; } });
  s.onStatus = (x) => { status = x; };
});

/** Kamera tegak lurus: titik yang sama di semua ketinggian */
const inp = (p: Vec2, o: Partial<ToolInput> = {}): ToolInput => ({ at: () => p, hit: null, shift: false, ctrl: false, alt: false, radius: 0.12, dragging: false, ...o });
const hitOn = (kind: Kind, id: string, p: Vec2, y = 1, side?: PickHit['side']): PickHit => ({ kind, id, point: [p[0], y, p[1]], normal: [0, 1, 0], level: s.level, side });
const move = (p: Vec2, o?: Partial<ToolInput>) => s.move(inp(p, o));
const click = (p: Vec2, o?: Partial<ToolInput>) => { s.move(inp(p, o)); s.down(inp(p, o)); s.up(inp(p, o), false); };
const drag = (a: Vec2, b: Vec2, o: Partial<ToolInput> = {}, end: Partial<ToolInput> = {}) => {
  s.move(inp(a, o)); s.down(inp(a, o)); s.move(inp(b, { ...o, ...end, dragging: true })); s.up(inp(b, { ...o, ...end, dragging: true }), true);
};
const type = (t: string) => { for (const c of t) s.type(c); s.enter(); };
const room = (a: Vec2, b: Vec2) => { s.setTool('room'); drag(a, b); };
const slabs = (kind: string, level = s.level) => store.all('slabs').filter((x) => x.kind === kind && x.level === level);
const holes = (kind: string, level = s.level) => slabs(kind, level).flatMap((x) => x.holes);
const place = (asset: string, p: Vec2, o?: Partial<ToolInput>): Item => { s.setTool('item', { asset }); const n = store.all('items').length; click(p, o); expect(store.all('items').length, status.hint).toBe(n + 1); return store.all('items').at(-1)!; };
const wallAtPoint = (p: Vec2) => store.all('walls').map((w) => ({ w, d: closestOnWall(w, p).dist })).sort((a, b) => a.d - b.d)[0].w;

describe('dinding', () => {
  it('rantai klik, panjang diketik, menutup ke titik awal, tiap ruas satu undo', () => {
    s.setTool('wall');
    click([2, 2]); click([6, 2.03]);
    move([6, 4]); type('3,25');
    expect(store.all('walls').map((w) => w.b)).toEqual([[6, 2], [6, 5.25]]);
    click([2, 5.25]); click([2, 2]);
    expect(store.all('walls')).toHaveLength(4);
    expect(s.tool.cancel()).toBe(false);                       // rantai berakhir sendiri
    expect(detectRooms(store.doc, lib)).toHaveLength(1);
    s.undo(); expect(store.all('walls')).toHaveLength(3);
  });
  it('tarik membuat satu dinding; Shift mematikan snap; Esc menghentikan rantai', () => {
    s.setTool('partition');
    drag([1, 1], [4.037, 1.511], { shift: true });
    const w = store.all('walls')[0];
    expect(w).toMatchObject({ a: [1, 1], b: [4.037, 1.511], kind: 'partition', thickness: 0.1 });
    click([5, 5]); s.cancel(); expect(s.toolId).toBe('partition'); s.cancel(); expect(s.toolId).toBe('select');
    expect(store.all('walls')).toHaveLength(1);
  });
  it('tidak menumpuk dinding segaris, hanya mengisi sisanya', () => {
    s.setTool('wall'); drag([2, 2], [6, 2]); drag([4, 2], [8, 2]);
    expect(store.all('walls').map((w) => [w.a, w.b])).toEqual([[[2, 2], [6, 2]], [[6, 2], [8, 2]]]);
    s.setTool('wall'); drag([3, 2], [5, 2]);
    expect(store.all('walls')).toHaveLength(2); expect(status.valid).toBe(false); expect(status.hint).toMatch(/Sudah ada dinding/);
  });
  it('lengkung tiga titik melewati titik ketiga', () => {
    s.setTool('wall-curve'); click([2, 5]); click([6, 5]); click([3, 3.6]);
    const w = store.all('walls')[0];
    expect(Math.min(...wallPath(w).map((p) => dist(p, [3, 3.6])))).toBeLessThan(0.12);
    for (const p of [[1, -1], [1, 1], [2.5, 0.7]] as Vec2[]) {
      const b = bulgeThrough([0, 0], [4, 0], p);
      expect(closestOnWall({ a: [0, 0], b: [4, 0], bulge: b }, p).dist).toBeLessThan(0.01);
    }
  });
  it('menolak dinding di luar kavling dan saat uang kurang', () => {
    s.setTool('wall'); drag([2, 2], [2, 17], { shift: true });
    expect(store.all('walls')).toHaveLength(0); expect(status.hint).toMatch(/batas kavling/);
    money = 10; s.setTool('wall'); drag([2, 2], [6, 2]);
    expect(store.all('walls')).toHaveLength(0); expect(status.hint).toMatch(/Uang tidak cukup/); expect(money).toBe(10);
  });
  it('pagar berdiri di tanah', () => {
    s.setTool('fence'); drag([1, 14], [5, 14]);
    expect(store.all('walls')[0]).toMatchObject({ kind: 'fence', base: -0.3, height: 1.6 });
  });
});

describe('ruang dan bidang', () => {
  it('sekali tarik: 4 dinding, fondasi, lantai, plafon, satu undo', () => {
    room([2, 2], [6, 5]);
    expect(store.all('walls')).toHaveLength(4);
    expect(store.all('slabs').map((x) => x.kind).sort()).toEqual(['ceiling', 'floor', 'foundation']);
    expect(detectRooms(store.doc, lib)).toHaveLength(1);
    s.undo(); expect(store.all('walls')).toHaveLength(0); expect(store.all('slabs')).toHaveLength(0);
  });
  it('ukuran diketik 4x3,5 dan dua klik', () => {
    s.setTool('room'); click([2, 2]); move([3, 3]); type('4x3,5');
    expect(area(slabs('ceiling')[0].polygon)).toBeCloseTo(14);
    s.setTool('room'); click([7, 2]); click([10, 4]);
    expect(slabs('ceiling')).toHaveLength(2);
  });
  it('ruang bersebelahan berbagi dinding dan lantainya tidak bertumpuk', () => {
    room([2, 2], [6, 5]); room([6, 2], [9, 5]);
    expect(store.all('walls')).toHaveLength(7);
    expect(detectRooms(store.doc, lib)).toHaveLength(2);
    expect(slabs('floor').reduce((k, x) => k + area(x.polygon), 0)).toBeCloseTo(7.15 * 3.15, 2);
  });
  it('poligon lantai ditutup di titik awal; garis bersilangan ditolak', () => {
    s.setTool('floor');
    for (const p of [[1, 1], [5, 1], [5, 4], [3, 4], [3, 6], [1, 6], [1, 1]] as Vec2[]) click(p);
    expect(area(slabs('floor')[0].polygon)).toBeCloseTo(16);
    s.setTool('deck', { angleSnap: 0 });
    for (const p of [[7, 7], [9, 9], [9, 7], [7, 9]] as Vec2[]) click(p);
    s.enter();
    expect(slabs('deck')).toHaveLength(0); expect(status.hint).toMatch(/berpotongan/);
  });
  it('Enter mengisi ruang di bawah kursor', () => {
    s.setTool('wall'); click([2, 2]); click([6, 2]); click([6, 5]); click([2, 5]); click([2, 2]);
    s.setTool('floor'); move([4, 3]); s.enter();
    expect(slabs('floor')).toHaveLength(1); expect(area(slabs('floor')[0].polygon)).toBeCloseTo(4.15 * 3.15, 1);   // sampai muka luar dinding
    expect(slabs('foundation')).toHaveLength(1);
  });
  it('void melubangi lantai; di tempat kosong ditolak', () => {
    room([2, 2], [6, 5]);
    s.setTool('void'); drag([3, 3], [4, 4]);
    expect(holes('floor')).toHaveLength(1); expect(area(holes('floor')[0])).toBeCloseTo(1);
    drag([8, 8], [9, 9]); expect(status.hint).toMatch(/Tidak ada lantai/);
  });
  it('kolam memotong rumput, halaman selalu di permukaan tanah', () => {
    s.setTool('lawn', { material: 'rumput' }); drag([0, 8], [12, 15]);
    s.setTool('pool', { material: 'ubin_mosaik_biru' }); drag([3, 10], [6, 13]);
    expect(holes('lawn')).toHaveLength(1);
    expect(slabs('lawn')[0].offset + 0.3).toBeCloseTo(0.02);
    expect(slabs('lawn')[0].mat).toBe('rumput');
  });
});

describe('atap', () => {
  it('otomatis dari selubung bangunan L, mengganti atap lama', () => {
    room([2, 2], [8, 6]); room([2, 6], [5, 9]);
    s.setTool('roof', { roofType: 'gable' }); click([4, 4]);
    const r = store.all('roofs')[0];
    expect(r.polygon).toHaveLength(6);
    expect(area(r.polygon)).toBeCloseTo(6.15 * 4.15 + 3.15 * 3, 1);
    expect(r.offset).toBe(3); expect(Math.abs(Math.sin(r.ridge))).toBeCloseTo(1);     // sisi terpanjang searah z
    s.setOptions({ roofType: 'hip' }); click([4, 4]);
    expect(store.all('roofs').map((x) => x.type)).toEqual(['hip']);
    s.setOptions({ roofType: 'flat' }); drag([9, 9], [11, 12]);
    expect(store.all('roofs')).toHaveLength(2);
  });
});

describe('tangga dan lantai', () => {
  const twoFloors = () => { room([2, 2], [8, 8]); addLevel(s, 'above'); room([2, 2], [8, 8]); s.setLevel('L0'); };
  it('tanpa lantai atas ditolak dengan alasan', () => {
    room([2, 2], [8, 8]); s.setTool('stair'); click([5, 6]);
    expect(store.all('stairs')).toHaveLength(0); expect(status.hint).toMatch(/Tambahkan lantai/);
  });
  for (const stairType of ['straight', 'L', 'U', 'spiral'] as const) it(`${stairType}: void di lantai atas dan plafon bawah, dalam satu transaksi`, () => {
    twoFloors();
    const up = store.levelsSorted()[1].id;
    s.setTool('stair', { stairType }); click([5, 7]);
    const st = store.all('stairs')[0];
    expect(st, status.hint).toBeDefined();
    expect(holes('floor', up)).toHaveLength(1); expect(holes('ceiling', 'L0')).toHaveLength(1);
    const l = stairLayout(st, store.doc.levels.L0, store.doc.levels[up]);
    // tiap anak tangga berada di bawah lubang, atau (juring tiba tangga spiral) punya ruang kepala minimal 2 m di bawah pelat
    const hole = holes('floor', up)[0], underside = store.doc.levels[up].elevation - 0.15 - store.doc.levels.L0.elevation;
    for (const t of l.treads) {
      const m = t.poly.reduce((a, p) => [a[0] + p[0] / t.poly.length, a[1] + p[1] / t.poly.length] as Vec2, [0, 0] as Vec2);
      expect(pointInPolygon(m, hole) || underside - t.y >= 2, `anak tangga setinggi ${t.y}`).toBe(true);
      if (stairType !== 'spiral') expect(pointInPolygon(m, hole)).toBe(true);
    }
    expect(validateHouse(store.doc, lib).filter((x) => x.severity === 'error' && x.code.startsWith('stair'))).toEqual([]);
    s.undo(); expect(store.all('stairs')).toHaveLength(0); expect(holes('floor', up)).toHaveLength(0);
  });
  it('memindah dan menghapus tangga memindah dan menutup lubangnya', () => {
    twoFloors();
    const up = store.levelsSorted()[1].id, full = area(slabs('floor', up)[0].polygon);
    s.setTool('stair', { stairType: 'straight' }); click([5, 7]);
    const id = store.all('stairs')[0].id, before = holes('floor', up)[0];
    s.setTool('select'); drag([5, 6], [6, 6], { hit: hitOn('stairs', id, [5, 6]) });
    expect(holes('floor', up)).toHaveLength(1); expect(holes('floor', up)[0]).not.toEqual(before);
    s.select([{ kind: 'stairs', id }]); removeSelection(s);
    expect(holes('floor', up)).toHaveLength(0); expect(area(slabs('floor', up)[0].polygon)).toBeCloseTo(full);
  });
  it('basemen di bawah tanah, mezanin di antara, indeks bulat dan urut', () => {
    addLevel(s, 'above'); s.setLevel('L0'); addLevel(s, 'below');
    expect(store.doc.levels[s.level].elevation).toBeLessThan(-2);
    s.setLevel('L0'); store.transact('tinggi', (tx) => { tx.patch('levels', 'L0', { height: 5 }); tx.patch('levels', store.levelsSorted().at(-1)!.id, { elevation: 5.45 }); });
    addLevel(s, 'mezzanine');
    const l = store.levelsSorted();
    expect(l.map((x) => x.index)).toEqual([-1, 0, 1, 2]);
    expect(l[2].name).toMatch(/Mezanin/); expect(l[2].elevation).toBeGreaterThan(2.3); expect(l[2].elevation).toBeLessThan(l[3].elevation);
  });
});

describe('bukaan dan benda', () => {
  beforeEach(() => room([2, 2], [8, 7]));
  it('pintu menempel, terkunci di dalam panjang dinding, R engsel, F arah', () => {
    const w = wallAtPoint([5, 7]);
    s.setTool('opening', { asset: 'pintu_panel_jati' });
    const h = () => ({ hit: hitOn('walls', w.id, [2.1, 7.075]) });
    move([2.1, 7.075], h());
    s.tool.rotate!(1); s.tool.flip!();
    click([2.1, 7.075], h());
    const o = store.all('openings')[0];
    expect(o).toMatchObject({ wall: w.id, width: 0.9, height: 2.1, mirror: true });
    expect(Math.min(o.at, wallLength(w) - o.at)).toBeGreaterThanOrEqual(0.45);
    click([2.2, 7.075], h()); expect(store.all('openings')).toHaveLength(1); expect(status.valid).toBe(false);
  });
  it('bukaan digeser dengan alat pilih, tetap di dinding', () => {
    const w = wallAtPoint([5, 7]);
    s.setTool('opening', { asset: 'jendela_jungkit_2' }); click([4, 7.075], { hit: hitOn('walls', w.id, [4, 7.075], 1.5) });
    const o = store.all('openings')[0];
    s.setTool('select'); drag([4, 7.075], [6.03, 7.075], { hit: hitOn('openings', o.id, [4, 7.075], 1.5) }, { hit: hitOn('walls', w.id, [6.03, 7.075], 1.5) });
    const n = store.get('openings', o.id)!;
    expect(Math.abs(n.at - o.at)).toBeCloseTo(2, 0); expect(n.sill).toBe(0.9); expect(n.wall).toBe(w.id);
  });
  it('benda dinding memakai tinggi tag pasang dan menghadap ke dalam', () => {
    const it0 = place('meteran_listrik', [5, 6.9]);
    expect(it0.pos[1]).toBe(1.5); expect(it0.pos[2]).toBeCloseTo(6.925); expect(Math.cos(it0.rot)).toBeCloseTo(-1);
  });
  it('benda permukaan ikut induknya saat dipindah; tanpa permukaan ditolak', () => {
    const rak = place('rak_tv_oak', [5, 3]), tv = place('tv_layar_43', [5.1, 3]);
    expect(tv).toMatchObject({ parent: rak.id }); expect(tv.pos[1]).toBeCloseTo(0.45);
    s.setTool('item', { asset: 'tv_layar_43' }); click([4, 6]); expect(status.hint).toMatch(/atas meja|permukaan/); expect(store.all('items')).toHaveLength(2);
    s.setTool('select'); drag([5, 3], [5, 5], { hit: hitOn('items', rak.id, [5, 3]) });
    const a = store.get('items', rak.id)!, b = store.get('items', tv.id)!;
    expect(a.pos[2]).toBeCloseTo(5); expect(b.pos[2] - a.pos[2]).toBeCloseTo(tv.pos[2] - rak.pos[2]);
    s.select([{ kind: 'items', id: rak.id }]); rotateSelection(s, Math.PI / 2);
    const c = store.get('items', tv.id)!;
    expect(dist([c.pos[0], c.pos[2]], [a.pos[0], a.pos[2]])).toBeCloseTo(dist([b.pos[0], b.pos[2]], [a.pos[0], a.pos[2]]), 2);
  });
  it('plafon, tanah, dan benda bertabrakan', () => {
    expect(place('lampu_gantung_rotan', [5, 4]).pos[1]).toBeCloseTo(2.98);
    expect(place('pohon_mangga', [5, 11]).pos[1]).toBeCloseTo(-0.3);
    place('ranjang_queen_jati', [5, 4.5]);
    s.setTool('item', { asset: 'lemari_2pintu' }); click([5.2, 4.5]);
    expect(store.all('items')).toHaveLength(3); expect(status.hint).toMatch(/bertabrakan/);
  });
  it('snap wall-back merapat ke dinding dan tidak menembus sudut', () => {
    const meta = lib.asset('lemari_2pintu')!, old = meta.snapPoints;
    meta.snapPoints = [{ id: 'belakang', type: 'wall-back', pos: [0, 0, -0.3], dir: [0, 0, -1] }];
    try {
      const a = place('lemari_2pintu', [2.3, 4.5]);
      expect(a.pos[0]).toBeCloseTo(2.075 + 0.305); expect(Math.sin(a.rot)).toBeCloseTo(1);
      const b = place('lemari_2pintu', [7.7, 6.8]);
      expect(b.pos[0] + 0.5).toBeLessThanOrEqual(7.926); expect(b.pos[2] + 0.3).toBeLessThanOrEqual(6.926);
    } finally { meta.snapPoints = old; }
  });
  it('kolom, balok, railing, utilitas', () => {
    s.setTool('column'); type('0.3'); click([10, 10]);
    expect(store.all('columns')[0]).toMatchObject({ pos: [10, 10], size: [0.3, 0.3] });
    s.setTool('beam'); drag([3, 3], [7, 3]); expect(store.all('beams')).toHaveLength(1);
    s.setTool('railing', { railingStyle: 'kaca' }); click([3, 9]); click([5, 9]); click([5, 11]); s.enter();
    expect(store.all('railings')[0]).toMatchObject({ path: [[3, 9], [5, 9], [5, 11]], style: 'kaca', mat: 'kaca_bening' });
    const src = place('meteran_listrik', [3, 6.9]), use = place('kulkas_2pintu', [7, 3]);
    s.setTool('utility', { utilityKind: 'listrik' });
    click([3, 6.9], { hit: hitOn('items', src.id, [3, 6.9]) }); click([3, 4]); click([7, 3], { hit: hitOn('items', use.id, [7, 3]) });
    expect(store.all('utilities')[0]).toMatchObject({ from: src.id, to: use.id, kind: 'listrik' });
    s.setTool('select'); drag([7, 3], [6, 4], { hit: hitOn('items', use.id, [7, 3]) });
    const u = store.all('utilities')[0], k = store.get('items', use.id)!;
    expect([u.path.at(-1)![0], u.path.at(-1)![2]]).toEqual([k.pos[0], k.pos[2]]);
  });
});

describe('pilih dan sunting', () => {
  it('gagang ujung: dinding tersambung dan sudut lantai ikut', () => {
    room([2, 2], [6, 5]);
    const w = store.all('walls').find((x) => [x.a, x.b].every((p) => p[1] === 2))!;
    s.setTool('select'); s.select([{ kind: 'walls', id: w.id }]); drag([6, 2], [7, 2], { alt: false });
    expect(store.all('walls').filter((x) => [x.a, x.b].some((p) => p[0] === 7 && p[1] === 2))).toHaveLength(2);
    expect(detectRooms(store.doc, lib)).toHaveLength(1);
    expect(slabs('floor')[0].polygon.some((p) => dist(p, [7.075, 1.925]) < 1e-6)).toBe(true);
    s.undo(); drag([6, 2], [7, 2], { alt: true });
    expect(store.all('walls').filter((x) => [x.a, x.b].some((p) => p[0] === 7 && p[1] === 2))).toHaveLength(1);
  });
  it('menggeser dinding membawa bukaan, benda dinding, dan dinding bertumpu', () => {
    room([2, 2], [6, 5]); s.setTool('wall'); drag([4, 5], [4, 2]);
    const w = store.all('walls').find((x) => [x.a, x.b].every((p) => p[1] === 5))!, m = place('meteran_listrik', [3, 4.9]);
    s.setTool('select'); drag([5, 5], [5.4, 6], { hit: hitOn('walls', w.id, [5, 5]) });
    expect([store.get('walls', w.id)!.a[1], store.get('walls', w.id)!.b[1]]).toEqual([6, 6]);
    expect(store.get('items', m.id)!.pos[2]).toBeCloseTo(5.925);
    expect(detectRooms(store.doc, lib)).toHaveLength(2);
    expect(store.undoLabel).toMatch(/Pindah/);
    s.undo(); expect(store.get('items', m.id)).toEqual(m);
  });
  it('klik, Ctrl+klik, kotak pilih', () => {
    room([2, 2], [6, 5]); const a = place('kursi_makan_jati', [3, 3]), b = place('kursi_makan_jati', [5, 4]);
    s.setTool('select');
    click([3, 3], { hit: hitOn('items', a.id, [3, 3]) }); click([5, 4], { hit: hitOn('items', b.id, [5, 4]), ctrl: true });
    expect(s.selection.map((r) => r.id)).toEqual([a.id, b.id]);
    click([3, 3], { hit: hitOn('items', a.id, [3, 3]), ctrl: true }); expect(s.selection.map((r) => r.id)).toEqual([b.id]);
    click([9, 9]); expect(s.selection).toEqual([]);
    drag([1, 1], [7, 6]); expect(s.selection.filter((r) => r.kind === 'walls')).toHaveLength(4); expect(s.selection.filter((r) => r.kind === 'items')).toHaveLength(2);
  });
  it('salin-tempel seluruh kamar: id baru, bukaan dan benda terpetakan, satu undo', () => {
    room([1, 1], [5, 4]);
    const w = wallAtPoint([3, 4]);
    s.setTool('opening', { asset: 'pintu_panel_jati' }); click([3, 4], { hit: hitOn('walls', w.id, [3, 4]) });
    place('rak_tv_oak', [3, 2]); place('tv_layar_43', [3, 2]);
    s.setTool('select'); drag([0.5, 0.5], [6, 5]); copySelection(s); pasteClipboard(s);
    const n = Object.keys(store.doc.items).length, old = new Set([...store.all('walls'), ...store.all('openings'), ...store.all('items'), ...store.all('slabs')].map((e) => e.id));
    move([7, 10]); expect(store.all('items')).toHaveLength(n);                         // baru pratinjau
    click([7, 10]);
    expect(store.all('walls'), status.hint).toHaveLength(8);
    const no = store.all('openings').find((o) => !old.has(o.id))!, tv = store.all('items').find((i) => !old.has(i.id) && i.parent)!;
    expect(old.has(no.wall)).toBe(false); expect(old.has(tv.parent!)).toBe(false); expect(store.get('items', tv.parent!)).toBeDefined();
    expect(s.toolId).toBe('select'); expect(s.selection.length).toBeGreaterThan(6);
    s.undo(); expect(store.all('walls')).toHaveLength(4); expect(store.all('items')).toHaveLength(2);
  });
  it('gandakan meletakkan salinan di sebelahnya tanpa bertabrakan', () => {
    room([2, 2], [8, 7]); const a = place('meja_kerja', [7.2, 4]);
    s.setTool('select'); s.select([{ kind: 'items', id: a.id }]); duplicateSelection(s);
    expect(store.all('items')).toHaveLength(2); expect(s.selection).toHaveLength(1); expect(s.selection[0].id).not.toBe(a.id); expect(status.valid, status.hint).toBe(true);
    expect(validateHouse(store.doc, lib).filter((x) => x.code === 'item-overlap')).toEqual([]);
  });
  it('memutar ruang 90 derajat menjaga bentuk dan arah benda', () => {
    room([3, 3], [7, 5]); const sofa = place('sofa_minimalis_2', [5, 4]);
    s.setTool('select'); drag([2, 2], [8, 6]); rotateSelection(s, Math.PI / 2);
    expect(detectRooms(store.doc, lib)[0].area).toBeCloseTo(3.85 * 1.85, 1);
    expect(store.get('items', sofa.id)!.rot).toBeCloseTo(Math.PI / 2);
    expect(store.all('walls').flatMap((w) => [w.a, w.b]).every((p) => p.every((v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6))).toBe(true);
  });
  it('membalik bukaan dan sisi dinding', () => {
    room([2, 2], [6, 5]); const w = store.all('walls')[0];
    store.transact('cat', (tx) => tx.patch('walls', w.id, { matA: 'bata_merah' }));
    s.setTool('select'); s.select([{ kind: 'walls', id: w.id }]); flipSelection(s);
    expect(store.get('walls', w.id)!.matB).toBe('bata_merah');
  });
});

describe('cat, pipet, ukur, kavling', () => {
  it('per muka, per ruang, dan semua', () => {
    room([2, 2], [6, 5]); room([6, 2], [9, 5]);
    const w = wallAtPoint([6, 3]), h = { hit: hitOn('walls', w.id, [5.925, 3], 1) };
    s.setTool('paint', { material: 'cat_terakota', paintScope: 'face' }); click([5.925, 3], h);
    expect([w.matA, w.matB]).toEqual(['cat_putih', 'cat_putih']);
    const count = (m: string) => store.all('walls').flatMap((x) => [x.matA, x.matB]).filter((x) => x === m).length;
    expect(count('cat_terakota')).toBe(1);
    s.setOptions({ paintScope: 'room', material: 'cat_kuning' }); click([5.925, 3], h); expect(count('cat_kuning')).toBe(4);
    s.setOptions({ paintScope: 'all', material: 'cat_abu' }); click([5.925, 3], h); expect(count('cat_abu')).toBe(8); expect(count('cat_putih')).toBe(6);
    s.setOptions({ material: 'rumput' }); click([5.925, 3], h); expect(status.hint).toMatch(/bukan untuk dinding/);
  });
  it('lantai per ruang membelah pelat yang melintasi dua ruang', () => {
    s.setTool('floor'); drag([2, 2], [9, 5]); s.setTool('wall');
    for (const [a, b] of [[[2, 2], [9, 2]], [[9, 2], [9, 5]], [[9, 5], [2, 5]], [[2, 5], [2, 2]], [[6, 2], [6, 5]]] as [Vec2, Vec2][]) drag(a, b);
    const f = slabs('floor')[0];
    s.setTool('paint', { material: 'teraso', paintScope: 'room' }); click([3, 3], { hit: hitOn('slabs', f.id, [3, 3], 0.3, 'top') });
    expect(slabs('floor').reduce((k, x) => k + area(x.polygon) - x.holes.reduce((q, z) => q + area(z), 0), 0)).toBeCloseTo(21, 1);
    expect(slabs('floor').find((x) => x.mat === 'teraso' && pointInPolygon([4, 3.5], x.polygon))).toBeDefined();
    expect(slabs('floor').find((x) => x.mat !== 'teraso' && pointInPolygon([8, 3.5], x.polygon))).toBeDefined();
  });
  it('slot material furnitur dan pipet', () => {
    room([2, 2], [6, 5]); const a = place('sofa_minimalis_2', [4, 3.5]), h = { hit: hitOn('items', a.id, [4, 3.5]), slot: () => 'kayu_jati' };
    s.setTool('paint', { material: 'kain_biru', paintScope: 'face' }); click([4, 3.5], h);
    expect(store.get('items', a.id)!.mats).toEqual({ kayu_jati: 'kain_biru' });
    s.setTool('eyedropper'); click([4, 3.5], h);
    expect(s.toolId).toBe('item'); expect(s.options.asset).toBe('sofa_minimalis_2'); expect(s.itemMats).toEqual({ kayu_jati: 'kain_biru' });
    s.setTool('eyedropper'); click([4, 3.5], { ...h, alt: true }); expect(s.toolId).toBe('paint'); expect(s.options.material).toBe('kain_biru');
  });
  it('mengukur jarak dan luas tanpa mengubah dokumen', () => {
    s.setTool('measure'); click([1, 1]); click([4, 1]); expect(status.measure).toMatch(/3,00 m/);
    click([4, 5]); move([4, 5]); expect(status.measure).toMatch(/Luas 6,00/);
    expect(store.canUndo).toBe(false);
  });
  it('kavling: tarik tepi, ketik ukuran, tolak bila bangunan tertinggal', () => {
    s.setTool('lot'); drag([12, 7], [14, 7]);
    expect(store.doc.lot).toMatchObject({ width: 14, depth: 15 }); expect(START - money).toBe(30_000_000);
    s.undo(); expect(store.doc.lot.width).toBe(12); expect(money).toBe(START);
    room([2, 2], [10, 8]); s.setTool('lot'); move([5, 5]); type('9x15');
    expect(store.doc.lot.width).toBe(12); expect(status.hint).toMatch(/luar batas/);
  });
  it('membaca angka', () => {
    expect(parseNumbers('4x3,5')).toEqual([4, 3.5]); expect(parseNumbers('2.75')).toEqual([2.75]); expect(parseNumbers('4x')).toEqual([]);
  });
});

describe('uang dan undo', () => {
  it('beli, undo, redo, hapus sebagian kembali, undo hapus', () => {
    room([2, 2], [6, 5]);
    const base = money, price = lib.asset('sofa_minimalis_2')!.price, a = place('sofa_minimalis_2', [4, 3.5]);
    expect(base - money).toBe(price);
    s.undo(); expect(money).toBe(base); s.redo(); expect(money).toBe(base - price);
    s.setTool('delete'); move([4, 3.5], { hit: hitOn('items', a.id, [4, 3.5]) }); expect(status.cost).toBe(-price * REFUND);
    click([4, 3.5], { hit: hitOn('items', a.id, [4, 3.5]) });
    expect(store.all('items')).toHaveLength(0); expect(base - money).toBe(Math.round(price * (1 - REFUND)));
    s.undo(); expect(base - money).toBe(price); s.undo(); expect(money).toBe(base);
  });
  it('langsung lewat store.undo() dan transaksi pihak lain tetap seimbang', () => {
    room([2, 2], [6, 5]); const w = store.all('walls')[0];
    const spent = START - money;
    expect(spent).toBeCloseTo(houseCost(store.doc, lib).total, -1);
    store.transact('orang lain', (tx) => tx.patch('walls', w.id, { matA: 'marmer_putih' }));
    expect(START - money).toBe(spent); store.undo(); expect(START - money).toBe(spent); store.undo(); expect(money).toBe(START);
    store.redo(); expect(START - money).toBe(spent);
  });
  it('redo ditolak bila uang sudah tidak cukup; pindah tidak berbiaya', () => {
    room([2, 2], [6, 5]); const a = place('sofa_minimalis_2', [4, 3.5]), m = money;
    s.setTool('select'); drag([4, 3.5], [4.2, 3.2], { hit: hitOn('items', a.id, [4, 3.5]) }); expect(money).toBe(m);
    expect(store.get('items', a.id)!.pos).not.toEqual(a.pos);
    s.undo(); s.undo(); money = 5; expect(s.redo()).toBe(false); expect(store.all('items')).toHaveLength(0); expect(status.hint).toMatch(/Uang tidak cukup/);
  });
  it('transact dari panel Properti: ditagih, undo mengembalikan, uang kurang atau tidak sah = dokumen tetap', () => {
    s.setTool('wall'); drag([2, 2], [5, 2]); s.setTool('select');
    const w = store.all('walls')[0], paid = START - money, longer = () => s.transact('Ubah panjang', (tx) => tx.patch('walls', w.id, { b: [8, 2] }));
    expect(longer()).toBe(true); expect(store.get('walls', w.id)!.b).toEqual([8, 2]); expect(START - money).toBeCloseTo(paid * 2, -1);
    s.undo(); expect(START - money).toBe(paid); s.redo(); expect(START - money).toBeCloseTo(paid * 2, -1); store.undo(); expect(START - money).toBe(paid);
    money = 5; const before = store.serialize(), rev = store.revision;
    expect(longer()).toBe(false); expect(store.serialize()).toEqual(before); expect(store.revision).toBe(rev); expect(money).toBe(5);
    expect(status.valid).toBe(false); expect(status.hint).toMatch(/Uang tidak cukup/);
    money = START;
    expect(s.transact('Keluar', (tx) => tx.patch('walls', w.id, { b: [20, 2] }))).toBe(false); expect(status.hint).toMatch(/batas kavling/);
    expect(s.transact('Kosong', () => undefined)).toBe(true); expect(store.serialize()).toEqual(before); expect(money).toBe(START);
  });
  it('pratinjau tidak pernah menyentuh dokumen, dan biayanya sama dengan yang ditagih', () => {
    s.setTool('room'); s.move(inp([2, 2])); s.down(inp([2, 2])); s.move(inp([6, 5], { dragging: true }));
    expect(store.revision).toBe(0); const quoted = status.cost;
    s.up(inp([6, 5], { dragging: true }), true); expect(START - money).toBe(quoted);
    const w = store.all('walls')[0]; expect(entityCost('walls', w, store.doc, lib)).toBeGreaterThan(0);
  });
});
