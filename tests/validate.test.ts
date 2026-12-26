import { describe, expect, it } from 'vitest';
import type { AssetMeta, Item } from '../src/contracts';
import { rectPoly } from '../src/building/geometry';
import { canPlaceItem, canPlaceOpening, validateHouse } from '../src/building/validate';
import { ASSETS, lib } from './fixtures';
import { Kit, rowHouse as bareHouse } from './logic-kit';

const codes = (k: Kit) => validateHouse(k.doc, lib).map((i) => i.code).sort();
const at = (k: Kit, it: Item) => canPlaceItem(k.doc, lib, it).map((i) => i.code);
const moved = (it: Item, x: number, z: number, deg?: number): Item => ({ ...it, pos: [x, it.pos[1], z], ...(deg === undefined ? {} : { rot: (deg * Math.PI) / 180 }) });

/** Dua lantai dengan tangga U dan void pas tapak tangga */
function twoStorey() {
  const k = new Kit(8, 11);
  k.level('L1', 1, 3.45);
  const g = k.box(0.075, 0.075, 7.925, 8), u = k.box(0.075, 0.075, 7.925, 8, { level: 'L1' }), plan = rectPoly(0, 0, 8, 8.075);
  k.slab(plan, { kind: 'foundation', thickness: 0.3 });
  const stair = k.stair({ type: 'U', pos: [7.3, 3.3], to: 'L1' });
  const upper = k.slab(plan, { level: 'L1', holes: [k.footprint(stair)] });
  const door = k.open(g[2], 'pintu_utama_ganda', 2);
  k.roof(plan, 'L1');
  return { k, stair, upper, door, ground: g, up: u };
}

/** Mezzanine di atas bagian belakang ruang setinggi 5,4 m, tangga lurus */
function mezzanine() {
  const k = new Kit(6, 11, 5.4);
  k.level('M', 1, 2.7, 2.7);
  const w = k.box(0.075, 0.075, 5.925, 8, { height: 5.4 }), plan = rectPoly(0, 0, 6, 8.075);
  k.slab(plan, { kind: 'foundation', thickness: 0.3 });
  const deck = k.slab(rectPoly(0, 0, 6, 3), { level: 'M' }), stair = k.stair({ type: 'straight', pos: [0.75, 6], to: 'M' });
  k.open(w[2], 'pintu_utama_ganda', 3); k.roof(plan, 'L0', 5.4);
  k.doc.railings.r = { id: 'r', level: 'M', path: [[1.25, 2.95], [5.85, 2.95]], height: 1, style: 'besi', mat: 'baja_hitam' };
  const desk = k.item('meja_kerja', 4, 0.5, 0, { level: 'M' }), sofa = k.item('sofa_minimalis_2', 4, 5);
  return { k, deck, stair, desk, sofa };
}

/** Rumah deret yang listriknya sudah tersambung. */
const rowHouse = () => { const h = bareHouse(); h.k.route('listrik'); return h; };

describe('rumah yang sah tidak menghasilkan keluhan', () => {
  it('rumah deret 3,3 x 14,24', () => { expect(validateHouse(rowHouse().doc, lib)).toEqual([]); });
  it('dua lantai dengan tangga U', () => { expect(validateHouse(twoStorey().k.doc, lib)).toEqual([]); });
  it('mezzanine', () => { expect(validateHouse(mezzanine().k.doc, lib)).toEqual([]); });
  it('ruang makan: meja dengan empat kursi rapat, karpet di bawah, lampu di atas', () => {
    const k = new Kit(6, 6), rug: AssetMeta = { ...ASSETS[0], id: 'karpet', name: 'Karpet', category: 'karpet', placement: 'floor', dims: [2, 0.012, 2], bbox: { min: [-1, 0, -1], max: [1, 0.012, 1] }, colliders: [{ center: [0, 0.006, 0], size: [2, 0.012, 2] }], opening: undefined };
    const more = { ...lib, asset: (id: string) => (id === 'karpet' ? rug : lib.asset(id)) };
    k.box(0.5, 0.5, 5.5, 5.5);
    k.item('meja_makan_4', 3, 3); k.item('karpet', 3, 3); k.item('lampu_gantung_rotan', 3, 3, 0, { pos: [3, 3, 3] });
    for (const [x, z, r] of [[2.7, 2.5, 0], [3.3, 2.5, 0], [2.7, 3.5, 180], [3.3, 3.5, 180]]) k.item('kursi_makan_jati', x, z, r);
    for (const i of Object.values(k.doc.items)) expect(canPlaceItem(k.doc, more, i)).toEqual([]);
    const extra = k.item('kursi_makan_jati', 3, 3);                              // kursi di tengah meja tetap ditolak
    expect(canPlaceItem(k.doc, more, extra).map((i) => i.code)).toContain('item-overlap');
  });
});

describe('canPlaceItem', () => {
  it('dinding: menempel boleh, menembus tidak; juga dinding lengkung', () => {
    const { k, bed } = rowHouse(), clear = { ...bed, id: 'baru' };
    delete k.doc.items[bed.id];
    expect(at(k, moved(clear, 2.3, 1.2))).toEqual([]);
    expect(at(k, moved(clear, 2.5, 1.2))).toContain('item-in-wall');
    const c = new Kit(8, 8); c.wall([2, 4], [6, 4], { bulge: 1 });                 // busur ke -Z sampai z = 2
    expect(at(c, c.item('kulkas_2pintu', 4, 2))).toEqual(['item-in-wall']);
    expect(at(c, c.item('kulkas_2pintu', 4, 3.6))).toEqual([]);
  });
  it('batas lahan memakai collider, bukan tajuk pohon', () => {
    const k = new Kit(6, 6);
    expect(at(k, k.yard('pohon_mangga', 0.5, 3))).toEqual([]);
    expect(at(k, k.yard('tandon_air', 0.3, 5))).toEqual(['item-out-of-lot']);
  });
  it('lemari menghalangi pintu: lajur di kedua sisi dan ayunan daun', () => {
    const { k } = rowHouse(), w = k.item('lemari_2pintu', 0.7, 8.5);                 // sisi ruang keluarga, daun membuka ke dapur
    expect(at(k, w)).toEqual(['door-blocked']);
    expect(at(k, moved(w, 0.7, 7.3))).toContain('door-blocked');
    const b = new Kit(6, 6), wall = b.wall([0, 3], [6, 3]), o = b.open(wall, 'pintu_panel_jati', 3);
    const f = b.item('kulkas_2pintu', 2.6, 2.05);                                     // di luar lajur 0,55 m, masih di area ayun engsel kiri
    expect(at(b, f)).toEqual(['door-blocked']);
    b.doc.openings[o.id] = { ...o, flip: true };                                       // daun kini membuka ke sisi lain
    expect(at(b, f)).toEqual([]);
    b.doc.openings[o.id] = { ...o, asset: null };
    expect(at(b, f)).toEqual([]);
  });
  it('benda permukaan harus di atas induknya', () => {
    const { k, tv, rack } = rowHouse();
    expect(at(k, tv)).toEqual([]);
    expect(at(k, moved(tv, 0.36, 10.6))).toContain('item-off-surface');
    expect(at(k, { ...tv, parent: undefined })).toContain('item-needs-surface');
    expect(canPlaceItem(k.doc, lib, moved(rack, 0.36, 9.8), [rack.id])).toEqual([]);   // anak ikut pindah bersama induk
  });
  it('item dinding tidak menutupi jendela atau keluar bidang dinding', () => {
    const { k, front } = rowHouse();
    const over = k.mount('meteran_listrik', front, 2.3, 'B', 1.2), off = k.mount('meteran_listrik', front, 3.1, 'B', 2.8);
    expect(at(k, over)).toContain('opening-covered');
    expect(at(k, off)).toContain('item-off-wall');
  });
  it('void, badan tangga, dan ujung tangga harus bebas; kolong tangga boleh', () => {
    const { k } = twoStorey(), up = { level: 'L1' };
    expect(at(k, k.item('kulkas_2pintu', 7, 1.6, 0, up))).toContain('item-over-void');
    expect(at(k, k.item('kulkas_2pintu', 3, 3, 0, up))).toEqual([]);
    expect(at(k, k.item('kursi_makan_jati', 7.3, 2.9))).toContain('item-on-stair');
    expect(at(k, k.item('kursi_makan_jati', 7.3, 3.7))).toEqual(['stair-blocked']);
    expect(at(k, k.item('rak_tv_oak', 6.3, 1.2, 90))).toEqual([]);
  });
  it('benda tinggi tidak muat di bawah mezzanine rendah', () => {
    const { k, deck } = mezzanine(), w = k.item('lemari_2pintu', 3, 0.6);
    expect(at(k, w)).toEqual([]);
    k.doc.slabs[deck.id] = { ...deck, thickness: 0.6 };
    expect(at(k, w)).toEqual(['item-too-tall']);
  });
  it('kurang dari 1 ms pada rumah dengan 300 item', () => {
    const k = new Kit(30, 30);
    for (let i = 0; i <= 6; i++) { k.wall([i * 5, 0], [i * 5, 30]); const w = k.wall([0, i * 5], [30, i * 5]); for (let j = 0; j < 6; j++) k.open(w, 'pintu_panel_jati', j * 5 + 2.5); }
    k.slab(rectPoly(0, 0, 30, 30));
    for (let i = 0; i < 300; i++) k.item(i % 2 ? 'kursi_makan_jati' : 'meja_kerja', 0.8 + (i % 20) * 1.45, 0.8 + Math.floor(i / 20) * 1.9);
    const probe = k.item('sofa_minimalis_2', 0, 0), run = (n: number) => { for (let i = 0; i < n; i++) canPlaceItem(k.doc, lib, moved(probe, 1 + (i % 280) / 10, 1 + (i % 270) / 10, i)); };
    run(200);
    // kelompok tercepat = biaya kode sebenarnya; rata-rata ikut naik bila proses lain memakai CPU
    let best = Infinity;
    for (let i = 0; i < 10; i++) { const t = performance.now(); run(50); best = Math.min(best, (performance.now() - t) / 50); }
    expect(best).toBeLessThan(1);
  });
});

describe('canPlaceOpening', () => {
  it('panjang, tinggi, tumpang tindih, dan dinding T', () => {
    const { k, front, right } = rowHouse(), get = (o: ReturnType<Kit['open']>) => canPlaceOpening(k.doc, o).map((i) => i.code);
    const probe = (...a: Parameters<Kit['open']>) => { const o = k.open(...a), r = get(o); delete k.doc.openings[o.id]; return r; };
    expect(probe(right, 'jendela_jungkit_2', 2)).toEqual([]);
    expect(probe(right, 'jendela_jungkit_2', 3.9)).toEqual(['opening-hits-wall']);   // partisi z = 4 bertemu di sini
    expect(probe(right, 'jendela_jungkit_2', 0.3)).toContain('opening-too-wide');
    expect(probe(front, 'pintu_panel_jati', 2)).toEqual(['opening-overlap']);
    expect(probe(right, 'jendela_jungkit_2', 2, { sill: 2 })).toEqual(['opening-too-tall']);
    expect(probe(front, 'jendela_bouven', 0.95, { sill: 2.3 })).toEqual([]);           // bouven di atas pintu
  });
});

describe('validateHouse', () => {
  it('ruang tanpa pintu dan pagar tanpa gerbang', () => {
    const a = rowHouse(); delete a.doc.openings[a.d1.id];
    const issues = validateHouse(a.doc, lib);
    expect(issues.map((i) => i.code)).toEqual(['room-unreachable']);
    expect(issues[0].message).toContain('Kamar tidur 1');
    const b = rowHouse(); b.k.wall([0, 13.5], [3.3, 13.5], { kind: 'fence', height: 1.4 });
    expect(codes(b.k)).toEqual(['room-unreachable']);
  });
  it('perabot yang menyumbat ruang membuat bagian belakang tak terjangkau', () => {
    const { k, sofa, rack, tv } = rowHouse();
    delete k.doc.items[rack.id]; delete k.doc.items[tv.id]; delete k.doc.items[sofa.id];
    k.item('lemari_2pintu', 0.66, 9.8); k.item('lemari_2pintu', 1.67, 9.8); k.item('lemari_2pintu', 2.64, 9.8);
    expect(codes(k)).toContain('room-unreachable');
  });
  it('benda di luar kamar mandi yang belum tersambung ikut dilaporkan', () => {
    const { k } = bareHouse(), found = validateHouse(k.doc, lib).filter((i) => i.code === 'no-power');
    expect(found).toHaveLength(1);
    expect(found[0].refs.length).toBeGreaterThan(3);
  });
  it('titik pakai furnitur terhalang', () => {
    const { k, stove } = rowHouse();
    k.doc.items[stove.id] = { ...stove, rot: Math.PI / 2 };                            // kompor menghadap dinding
    expect(codes(k)).toEqual(['approach-blocked']);
  });
  it('tangga: tanpa void, tanpa tujuan, menembus dinding', () => {
    const a = twoStorey(); a.k.doc.slabs[a.upper.id] = { ...a.upper, holes: [] };
    expect(codes(a.k)).toContain('stair-headroom');
    const b = twoStorey(); b.k.doc.stairs[b.stair.id] = { ...b.stair, to: 'x' };
    expect(codes(b.k)).toEqual(['room-unreachable', 'stair-unconnected']);
    const c = twoStorey(); c.k.wall([5, 2], [7.925, 2]);
    expect(codes(c.k)).toContain('stair-in-wall');
    const d = twoStorey(); d.k.doc.slabs[d.upper.id] = { ...d.upper, holes: [rectPoly(5.5, 0.2, 7.9, 6)] };
    expect(codes(d.k)).toContain('stair-landing');
  });
  it('penopang lantai atas dan atap', () => {
    const a = twoStorey(); a.k.slab(rectPoly(0, 9, 3, 11), { level: 'L1' });
    expect(validateHouse(a.k.doc, lib).filter((i) => i.code === 'slab-unsupported').map((i) => i.severity)).toEqual(['error']);
    for (const [x, z] of [[0.2, 9.2], [2.8, 10.8]]) a.k.doc.columns[`c${x}`] = { id: `c${x}`, level: 'L0', pos: [x, z], size: [0.2, 0.2], round: false, height: 3, mat: 'beton_halus' };
    expect(codes(a.k)).not.toContain('slab-unsupported');
    const b = rowHouse(); b.doc.roofs = {};
    expect(validateHouse(b.doc, lib).map((i) => i.message)).toEqual(['Rumah belum beratap.']);
    b.k.roof(rectPoly(0, 0, 3.3, 7));
    expect(codes(b.k)).toEqual(['room-uncovered', 'room-uncovered']);
  });
  it('kamar mandi perlu air dan saluran buangan', () => {
    const k = new Kit(6, 9), [, , front] = k.box(1, 1, 4, 4);
    k.slab(rectPoly(1, 1, 4, 4)); k.roof(rectPoly(1, 1, 4, 4)); k.open(front, 'pintu_kamar_mandi', 0.8);
    k.item('kloset_duduk', 3.3, 1.5);
    k.yard('tandon_air', 4.5, 7); k.yard('septic_tank', 1.5, 7);
    expect(codes(k)).toEqual(['bath-no-drain', 'bath-no-water']);
    k.route('air', 'sanitasi');
    expect(codes(k)).toEqual([]);
  });
});
