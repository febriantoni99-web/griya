import { describe, expect, it } from 'vitest';
import type { Goal, Id, Item, Opening, Slab, Stair, Vec2, Vec3, Wall } from '../src/contracts';
import { HouseStore, emptyDoc, type Tx } from '../src/building/store';
import { closestOnSegment, closestOnWall, itemColliders, pointInPolygon, rectPoly, stairLayout } from '../src/building/geometry';
import { createNav } from '../src/characters/nav';
import { lib } from './fixtures';

/* ---- pembangun rumah uji ---- */
const wall = (id: Id, a: Vec2, b: Vec2, p: Partial<Wall> = {}): Wall => ({ id, level: 'L0', a, b, bulge: 0, thickness: 0.15, height: 3, base: 0, kind: 'wall', matA: '', matB: '', ...p });
const door = (id: Id, w: Id, at: number, p: Partial<Opening> = {}): Opening => ({ id, wall: w, asset: 'pintu_panel_jati', at, width: 0.9, height: 2.1, sill: 0, flip: false, mirror: false, ...p });
const slab = (id: Id, polygon: Vec2[], p: Partial<Slab> = {}): Slab => ({ id, level: 'L0', kind: 'floor', polygon, holes: [], offset: 0, thickness: 0.15, mat: '', matSide: '', ...p });
const item = (id: Id, asset: Id, x: number, z: number, rot = 0, p: Partial<Item> = {}): Item => ({ id, asset, level: 'L0', pos: [x, 0, z], rot, ...p });
const box = (tx: Tx, x0: number, z0: number, x1: number, z1: number, level = 'L0', pre = '') => {
  tx.put('walls', wall(`${pre}n`, [x0, z0], [x1, z0], { level })); tx.put('walls', wall(`${pre}e`, [x1, z0], [x1, z1], { level }));
  tx.put('walls', wall(`${pre}s`, [x1, z1], [x0, z1], { level })); tx.put('walls', wall(`${pre}w`, [x0, z1], [x0, z0], { level }));
};
function house(width: number, depth: number, fn: (tx: Tx) => void) {
  const store = new HouseStore(emptyDoc({ id: 'k', name: '', width, depth, price: 0 }));
  store.transact('bangun', fn);
  return { store, nav: createNav(store, lib) };
}
const at = (x: number, z: number, level: Id | null = 'L0', y = level ? 0.3 : 0): Goal => ({ pos: [x, y, z], level });

/** Pemeriksaan geometris bebas dari grid: badan 0,1 m di sekitar jalur tidak boleh menyentuh dinding atau benda. */
function checkClear(store: HouseStore, path: Vec3[]): void {
  const doc = store.doc, elev = (l: Id) => doc.levels[l].elevation;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.02));
    for (let k = 0; k <= n; k++) {
      const t = k / n, p: Vec2 = [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t], y = a[1] + (b[1] - a[1]) * t;
      const hits = (y0: number, y1: number) => y1 > y + 0.4 && y0 < y + 1.65;
      for (const w of store.all('walls')) {
        const y0 = elev(w.level) + w.base, c = closestOnWall(w, p);
        if (!hits(y0, y0 + w.height) || c.dist >= w.thickness / 2 + 0.1) continue;
        const o = store.all('openings').find((q) => q.wall === w.id && q.sill === 0 && Math.abs(c.s - q.at) <= q.width / 2 - 0.1 && (y0 + q.height > y + 1.7 || q.height >= w.height));
        if (!o) throw new Error(`menembus dinding ${w.id} di ${p.map((v) => v.toFixed(2))} y=${y.toFixed(2)}`);
      }
      for (const it of store.all('items')) for (const c of itemColliders(it, lib.asset(it.asset)!, elev(it.level))) {
        if (!hits(c.y0, c.y1)) continue;
        const near = Math.min(...c.poly.map((q, j) => closestOnSegment(p, q, c.poly[(j + 1) % c.poly.length]).dist));
        if (pointInPolygon(p, c.poly) || near < 0.1) throw new Error(`menembus ${it.id} di ${p.map((v) => v.toFixed(2))}`);
      }
    }
  }
}
const lengthOf = (p: Vec3[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1], q[2] - p[i][2]), 0);

/** dua kamar 8x6 dipisah dinding x=4 dengan pintu di z=2 */
const twoRooms = () => house(10, 12, (tx) => {
  tx.put('slabs', slab('f', rectPoly(1, 1, 9, 7)));
  box(tx, 1, 1, 9, 7);
  tx.put('walls', wall('mid', [5, 1], [5, 7], { thickness: 0.1 }));
  tx.put('openings', door('d', 'mid', 1));
  tx.put('openings', door('front', 's', 2));
});

describe('ruang dan pintu', () => {
  it('melewati pintu, halus, dan tidak menembus dinding', () => {
    const { store, nav } = twoRooms(), r = nav.findRoute(at(3, 6), at(7, 6))!;
    checkClear(store, r.points);
    expect(r.points[0]).toEqual([3, 0.3, 6]); expect(r.points.at(-1)).toEqual([7, 0.3, 6]);
    expect(r.points.length).toBeLessThanOrEqual(5);
    // batas bawah: jarak lewat kusen pintu; string pulling harus mendekatinya
    const ideal = 2 * Math.hypot(2, 3.7);
    expect(r.length).toBeGreaterThan(ideal - 0.01); expect(r.length).toBeLessThan(ideal * 1.06);
    expect(nav.doorsOn(r).map((d) => d.id)).toEqual(['d']);
  });
  it('garis lurus menghasilkan dua titik', () => expect(twoRooms().nav.findPath(at(1.5, 6.5), at(4.3, 2.1))).toHaveLength(2));
  it('lemari menutup pintu = null, dipindahkan = bisa lagi', () => {
    const { store, nav } = twoRooms(), a = at(3, 6), b = at(7, 6), r0 = nav.revision;
    store.transact('lemari', (tx) => tx.put('items', item('lem', 'lemari_2pintu', 5.4, 2, Math.PI / 2)));
    expect(nav.revision).toBeGreaterThan(r0);
    expect(nav.findPath(a, b)).toBeNull(); expect(nav.reachable(a, b)).toBe(false);
    store.undo();
    expect(nav.reachable(a, b)).toBe(true); expect(nav.findPath(a, b)).not.toBeNull();
  });
  it('jendela dan bukaan bersill tidak dapat dilewati', () => {
    const { store, nav } = twoRooms();
    store.transact('ganti', (tx) => tx.put('openings', door('d', 'mid', 1, { asset: 'jendela_jungkit_2', sill: 0.9, height: 1.2 })));
    expect(nav.findPath(at(3, 6), at(7, 6))).toBeNull();
  });
  it('dari jalan ke dalam lewat pintu depan, y mengikuti tanah lalu lantai', () => {
    const { store, nav } = twoRooms(), r = nav.findRoute(at(2, 13, null), at(3, 3))!;
    checkClear(store, r.points);
    expect(r.points[0][1]).toBe(0); expect(r.points.at(-1)![1]).toBeCloseTo(0.3);
    expect(r.levels[0]).toBeNull(); expect(r.levels.at(-1)).toBe('L0');
    expect(nav.doorsOn(r).map((d) => d.id)).toEqual(['front', 'd']);
  });
  it('lantai 0,6 m di atas tanah tidak dapat dilangkahi', () => {
    const { store, nav } = twoRooms();
    store.transact('naik', (tx) => tx.patch('levels', 'L0', { elevation: 0.6 }));
    expect(nav.findPath(at(2, 13, null), at(3, 3, 'L0', 0.6))).toBeNull();
    expect(nav.findPath(at(3, 6, 'L0', 0.6), at(7, 6, 'L0', 0.6))).not.toBeNull();
  });
  it('pagar tanpa gerbang menutup halaman, gerbang membukanya', () => {
    const { store, nav } = twoRooms(), a = at(5, 13, null), b = at(5, 9, null);
    store.transact('pagar', (tx) => tx.put('walls', wall('pg', [0, 12], [10, 12], { kind: 'fence', base: -0.3, height: 1.4 })));
    expect(nav.findPath(a, b)).toBeNull();
    store.transact('gerbang', (tx) => tx.put('openings', door('gb', 'pg', 8, { asset: null, width: 1.2, height: 1.4 })));
    const p = nav.findPath(a, b)!;
    checkClear(store, p); expect(Math.max(...p.map((q) => q[0]))).toBeGreaterThan(7);
  });
  it('tujuan sedikit terhalang digeser <= 0,35 m ke sisi yang benar, terlalu dalam = null', () => {
    const { store, nav } = twoRooms();
    store.transact('sofa', (tx) => tx.put('items', item('sofa', 'sofa_minimalis_2', 3, 3)));
    const p = nav.findPath(at(1.5, 6), at(3, 3.5))!, end = p.at(-1)!;
    expect(Math.hypot(end[0] - 3, end[2] - 3.5)).toBeLessThanOrEqual(0.35);
    checkClear(store, p);
    expect(nav.findPath(at(1.5, 6), at(3, 3))).toBeNull();
    // menempel sisi barat dinding tengah: tidak boleh bergeser menembus ke kamar timur
    const q = nav.findPath(at(1.5, 6), at(4.9, 6))!;
    expect(q.at(-1)![0]).toBeLessThan(4.8);
  });
});

describe('bentuk khusus', () => {
  it('rumah sempit 3,3 m dengan pintu kamar mandi 0,75 dan lorong di samping ranjang', () => {
    const { store, nav } = house(3.3, 14, (tx) => {
      tx.put('slabs', slab('f', rectPoly(0, 1, 3.3, 12)));
      box(tx, 0.075, 1, 3.225, 12);
      tx.put('walls', wall('p1', [0.075, 4], [3.225, 4], { thickness: 0.1 })); tx.put('openings', door('d1', 'p1', 2.6, { asset: 'pintu_kamar_mandi', width: 0.75 }));
      tx.put('walls', wall('p2', [0.075, 8], [3.225, 8], { thickness: 0.1 })); tx.put('openings', door('d2', 'p2', 0.55, { width: 0.6 }));
      tx.put('openings', door('df', 's', 1.5));
      tx.put('items', item('bed', 'ranjang_queen_jati', 1.02, 5.3));
    });
    const p = nav.findPath(at(1.6, 14.5, null), at(1.5, 2))!;
    checkClear(store, p);
    expect(nav.doorsOn({ points: p }).map((d) => d.id)).toEqual(['df', 'd2', 'd1']);
  });
  it('dinding diagonal dan lengkung', () => {
    const { store, nav } = house(12, 12, (tx) => {
      tx.put('slabs', slab('f', rectPoly(1, 1, 11, 11)));
      box(tx, 1, 1, 11, 11);
      tx.put('walls', wall('diag', [1, 5], [6, 10], {})); tx.put('openings', door('dd', 'diag', 3.5));
      tx.put('walls', wall('diag2', [6, 10], [6, 11], {}));
      tx.put('walls', wall('arc', [7, 1], [11, 5], { bulge: 0.6 })); tx.put('openings', door('da', 'arc', 3));
    });
    for (const [a, b, d] of [[at(2, 9.5), at(8, 8), 'dd'], [at(10.6, 1.4), at(3, 3), 'da'], [at(2, 9.5), at(10.6, 1.4), 'dd,da']] as const) {
      const p = nav.findPath(a, b)!;
      checkClear(store, p);
      expect(nav.doorsOn({ points: p }).map((k) => k.id).join()).toBe(d);
    }
  });
  it('kolam dan void tidak diinjak', () => {
    const { store, nav } = house(10, 10, (tx) => {
      tx.put('slabs', slab('kolam', rectPoly(3, 2, 7, 6), { kind: 'pool', offset: -0.4, thickness: 1.2 }));
      tx.put('slabs', slab('dek', rectPoly(0, 7, 10, 10), { holes: [rectPoly(4, 7, 6, 9.4)] }));
      tx.patch('levels', 'L0', { elevation: 0.3 });
    });
    const p = nav.findPath(at(1, 4, null), at(9, 4, null))!;
    for (let i = 1; i < p.length; i++) for (let t = 0; t <= 1; t += 0.01) {
      expect(pointInPolygon([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][2] + (p[i][2] - p[i - 1][2]) * t], store.doc.slabs.kolam.polygon)).toBe(false);
    }
    expect(nav.isFree('L0', 5, 8)).toBe(false); expect(nav.isFree('L0', 5, 9.7)).toBe(true);
  });
});

const stair = (p: Partial<Stair>): Stair => ({ id: 't', level: 'L0', to: 'L1', type: 'straight', pos: [5, 8], rot: 0, width: 0.9, run: 0.27, turn: 1, open: false, mat: '', matSide: '', railing: false, ...p });
function twoStorey(s: Stair, upper = rectPoly(0.5, 0.5, 11.5, 11.5), elevation = 3.5) {
  return house(12, 12, (tx) => {
    const l0 = tx.doc.levels.L0, l1 = { id: 'L1', index: 1, name: 'Lantai 2', elevation, height: 3 };
    tx.put('levels', l1);
    tx.put('stairs', s);
    tx.put('slabs', slab('f0', rectPoly(0.5, 0.5, 11.5, 11.5)));
    tx.put('slabs', slab('f1', upper, { level: 'L1', holes: [stairLayout(s, l0, l1).footprint] }));
  });
}
describe('tangga', () => {
  for (const type of ['straight', 'L', 'U', 'spiral'] as const) for (const turn of [1, -1] as const) for (const rot of [0, 0.6]) {
    it(`${type} belok ${turn} rot ${rot}: naik dan turun`, () => {
      const s = stair({ type, turn, rot, pos: [6, 8] }), { store, nav } = twoStorey(s);
      const up = nav.findRoute(at(1.5, 11), at(1.5, 1.5, 'L1', 3.5))!, down = nav.findRoute(at(1.5, 1.5, 'L1', 3.5), at(1.5, 11))!;
      expect(up).not.toBeNull(); expect(down).not.toBeNull();
      expect(Math.abs(up.length - down.length)).toBeLessThan(0.8);
      expect(up.points[0][1]).toBeCloseTo(0.3); expect(up.points.at(-1)![1]).toBeCloseTo(3.5);
      expect(up.levels[0]).toBe('L0'); expect(up.levels.at(-1)).toBe('L1');
      for (let i = 1; i < up.points.length; i++) expect(up.points[i][1]).toBeGreaterThanOrEqual(up.points[i - 1][1] - 1e-6);
      // setiap kenaikan terjadi di atas anak tangga dan kaki menempel pada permukaannya
      const lay = stairLayout(s, store.doc.levels.L0, store.doc.levels.L1);
      for (const p of up.points.filter((q) => q[1] > 0.6 && q[1] < 3.2)) {
        const t = lay.treads.filter((k) => pointInPolygon([p[0], p[2]], k.poly)).map((k) => Math.abs(k.y + 0.3 - p[1]));
        if (t.length) expect(Math.min(...t)).toBeLessThan(0.25);
      }
    });
  }
  it('dinding yang memotong tangga menutupnya', () => {
    const { store, nav } = twoStorey(stair({}));
    store.transact('dinding', (tx) => tx.put('walls', wall('x', [3, 7], [7, 7])));
    expect(nav.findPath(at(1.5, 11), at(1.5, 1.5, 'L1', 3.5))).toBeNull();
  });
  it('tanpa tangga lantai atas tidak terjangkau', () => {
    const { store, nav } = twoStorey(stair({}));
    store.transact('hapus', (tx) => tx.remove('stairs', 't'));
    expect(nav.reachable(at(1.5, 11), at(1.5, 1.5, 'L1', 3.5))).toBe(false);
  });
  it('mezzanine sebagian: naik ke atas, di bawahnya tetap bisa lewat', () => {
    const s = stair({ pos: [9, 9], width: 0.8 }), { store, nav } = twoStorey(s, rectPoly(0.5, 0.5, 11.5, 6), 2.7);
    const up = nav.findPath(at(2, 10), at(2, 2, 'L1', 2.7))!;
    expect(up.at(-1)![1]).toBeCloseTo(2.7); checkClear(store, up);
    const under = nav.findPath(at(2, 10), at(2, 2))!;
    expect(under).toHaveLength(2); expect(under.at(-1)![1]).toBeCloseTo(0.3);
    expect(nav.isFree('L1', 2, 8)).toBe(false);
  });
});

describe('kamera walkthrough', () => {
  const walk = (nav: ReturnType<typeof createNav>, from: Vec3, d: Vec2, n: number): Vec3 => { let p = from; for (let i = 0; i < n; i++) p = nav.collide(p, [p[0] + d[0], p[1], p[2] + d[1]]); return p; };
  it('tertahan dan bergeser sepanjang dinding', () => {
    const { nav } = twoRooms(), p = walk(nav, [4, 0.3, 5], [0.04, 0.03], 40);
    expect(p[0]).toBeGreaterThan(4.68); expect(p[0]).toBeLessThanOrEqual(5 - 0.05 - 0.21); expect(p[2]).toBeCloseTo(6.2, 1);
    expect(walk(nav, [4, 0.3, 2], [0.04, 0], 50)[0]).toBeGreaterThan(5.8);
    expect(nav.collide([4, 0.3, 5], [6.5, 0.3, 5])[0]).toBeLessThan(4.8);
  });
  it('pejalan yang mulai melayang atau di dalam dinding diturunkan ke lantai bebas terdekat', () => {
    const { nav } = twoRooms(), air = nav.collide([4, 1.3, 5], [4, 1.3, 5]);
    expect(air).toEqual([4, 0.3, 5]);
    const inWall = nav.collide([5, 1.3, 5], [5, 1.3, 5]);
    expect(inWall[1]).toBeCloseTo(0.3); expect(Math.abs(inWall[0] - 5)).toBeGreaterThan(0.2); expect(Math.abs(inWall[0] - 5)).toBeLessThan(0.6);
    const two = twoStorey(stair({})).nav;
    expect(two.collide([5, 4.5, 2], [5, 4.5, 2])[1]).toBeCloseTo(3.5);
    expect(two.collide([5, 1.3, 9], [5, 1.3, 9])[1]).toBeCloseTo(0.3);
  });
  it('naik tangga lurus sampai lantai atas dan tidak jatuh ke void', () => {
    const { nav } = twoStorey(stair({})), top = walk(nav, [5, 0.3, 9], [0, -0.05], 140);
    expect(top[1]).toBeCloseTo(3.5); expect(top[2]).toBeLessThan(3);
    const edge = walk(nav, [2, 3.5, 6], [0.05, 0], 60);
    expect(edge[1]).toBeCloseTo(3.5); expect(edge[0]).toBeLessThan(4.6);
  });
});

/** rumah 10x20 dua lantai, banyak kamar dan perabot */
function big() {
  const s = stair({ type: 'U', pos: [8.5, 12], width: 0.9 });
  return house(10, 20, (tx) => {
    const l0 = tx.doc.levels.L0, l1 = { id: 'L1', index: 1, name: '', elevation: 3.5, height: 3 };
    tx.put('levels', l1); tx.put('stairs', s);
    for (const level of ['L0', 'L1']) {
      tx.put('slabs', slab(`f${level}`, rectPoly(0.1, 1, 9.9, 17), { level, holes: level === 'L1' ? [stairLayout(s, l0, l1).footprint] : [] }));
      box(tx, 0.1, 1, 9.9, 17, level, level);
      for (let k = 0; k < 4; k++) {
        const z = 3 + k * 3.5, id = `${level}p${k}`;
        tx.put('walls', wall(id, [0.1, z], [6, z], { level, thickness: 0.1 }));
        tx.put('openings', door(`d${id}`, id, k % 2 ? 0.8 : 5.2));
        tx.put('items', item(`b${id}`, 'ranjang_queen_jati', 3, z + 1.6, 0, { level }));
        tx.put('items', item(`l${id}`, 'lemari_2pintu', 0.8, z + 2.9, Math.PI / 2, { level }));
        tx.put('items', item(`m${id}`, 'meja_kerja', 5, z + 2.9, 0, { level }));
      }
      tx.put('walls', wall(`${level}v`, [6, 3], [6, 15], { level, thickness: 0.1 }));
      tx.put('openings', door(`dv${level}`, `${level}v`, 9.6)); tx.put('openings', door(`dw${level}`, `${level}v`, 2.6));
    }
    tx.put('openings', door('front', 'L0s', 2));
  });
}
describe('pencarian jalur', () => {
  it('tidak lebih panjang dari optimum grid dan sepakat soal keterjangkauan pada perabot acak', () => {
    let seed = 7;
    const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    let found = 0, none = 0;
    for (let round = 0; round < 24; round++) {
      const { nav } = house(7, 7, (tx) => {
        tx.put('slabs', slab('f', rectPoly(0.5, 0.5, 6.5, 6.5)));
        for (let k = 0; k < 12; k++) tx.put('items', item(`i${k}`, ['meja_makan_4', 'lemari_2pintu', 'kursi_makan_jati'][k % 3], 0.8 + rnd() * 5.4, 0.8 + rnd() * 5.4, rnd() * 6));
      });
      const free = (c: number) => nav.isFree('L0', (c % 70) * 0.1 + 0.05, Math.floor(c / 70) * 0.1 + 0.05), F = Array.from({ length: 4900 }, (_, c) => free(c));
      const cells = F.flatMap((v, c) => (v ? [c] : [])), a = cells[Math.floor(rnd() * cells.length)], b = cells[Math.floor(rnd() * cells.length)];
      // acuan: Bellman-Ford antrean pada sel bebas dengan aturan sudut yang sama; hanya di lantai L0
      const D = new Float64Array(4900).fill(Infinity), queue = [a];
      D[a] = 0;
      while (queue.length) {
        const c = queue.shift()!;
        for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
          const n = c + dx + dz * 70;
          if (!F[n] || !F[c + dx] || !F[c + dz * 70]) continue;
          const d = D[c] + 0.1 * Math.hypot(dx, dz);
          if (d < D[n] - 1e-9) { D[n] = d; queue.push(n); }
        }
      }
      const g = (c: number) => at((c % 70) * 0.1 + 0.05, Math.floor(c / 70) * 0.1 + 0.05), r = nav.findRoute(g(a), g(b));
      expect(nav.reachable(g(a), g(b))).toBe(r !== null);
      if (D[b] < Infinity) { found++; expect(r).not.toBeNull(); expect(r!.length).toBeLessThanOrEqual(D[b] * 1.001 + 1e-6); } else none++;
    }
    expect(found).toBeGreaterThan(12);
    console.log(`acak: ${found} terjangkau, ${none} tidak`);
  });
});

describe('pembaruan dan kinerja', () => {
  it('renovasi mengubah jalur; perubahan lain tidak membangun ulang', () => {
    const { store, nav } = twoRooms(), a = at(3, 6), b = at(7, 6), before = lengthOf(nav.findPath(a, b)!);
    store.transact('pintu baru', (tx) => tx.put('openings', door('d2', 'mid', 5)));
    const p = nav.findPath(a, b)!;
    checkClear(store, p); expect(lengthOf(p)).toBeLessThan(before - 3);
    expect(nav.doorsOn({ points: p }).map((d) => d.id)).toEqual(['d2']);
    const rev = nav.revision;
    store.transact('cat', (tx) => { tx.put('items', item('k', 'karpet_x', 2, 2)); tx.put('roofs', { id: 'r', level: 'L0', type: 'flat', polygon: rectPoly(1, 1, 9, 7), offset: 3, pitch: 5, overhang: 0.3, ridge: 0, mat: '', matUnder: '', thickness: 0.1 }); });
    expect(nav.revision).toBe(rev);
  });
  it('hanya lantai terdampak yang dibangun ulang, digabung', () => {
    const { store, nav } = big();
    nav.isFree('L0', 1, 1);
    const n = [nav.builds('L0'), nav.builds('L1'), nav.builds(null)];
    for (let k = 0; k < 5; k++) store.transact('geser', (tx) => tx.patch('items', 'bL1p1', { pos: [3 + k * 0.1, 0, 8.1] }));
    nav.isFree('L1', 1, 1);
    expect([nav.builds('L0'), nav.builds('L1'), nav.builds(null)]).toEqual([n[0], n[1] + 1, n[2]]);
  });
  it('bangun ulang satu level < 15 ms dan satu jalur < 3 ms (CPU) pada 10x20', () => {
    const { store, nav } = big();
    const pairs: [Goal, Goal][] = [
      [at(5, 21, null), at(1.2, 1.6, 'L1', 3.5)], [at(5, 5), at(5, 15)], [at(1, 21, null), at(1, 2)],
      [at(1.2, 1.6, 'L1', 3.5), at(1.2, 1.6)], [at(-8, 24, null), at(16, 21, null)],
    ];
    // Mesin uji sering penuh oleh proses render, jadi dipakai waktu CPU utas dan dibagi kelambatan mesin saat itu
    // (acuan: satu juta baca+tambah = 1 ms pada laptop yang menganggur; tidak pernah memberi keuntungan di mesin cepat).
    const cpu = () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000; };
    const each = (n: number, fn: (k: number) => void) => { const t = cpu(); for (let k = 0; k < n; k++) fn(k); return (cpu() - t) / n; };
    const bytes = new Uint8Array(1e6).fill(1);
    let sum = 0;
    const slowness = () => Math.max(1, each(60, () => { for (let i = 0; i < 1e6; i++) sum += bytes[i]; }));
    const edit = (k: number) => { store.transact('geser', (tx) => tx.patch('items', 'bL0p1', { pos: [3 + (k % 2) * 0.1, 0, 8.1] })); nav.isFree('L0', 1, 1); };
    for (const [a, b] of pairs) checkClear(store, nav.findPath(a, b)!);
    slowness(); each(20, edit); for (const [a, b] of pairs) each(20, () => nav.findPath(a, b));     // pemanasan JIT
    const s0 = slowness(), raw = [each(60, edit), ...pairs.map(([a, b]) => each(100, () => nav.findPath(a, b)))], slow = (s0 + slowness()) / 2;
    const [build, ...worst] = raw.map((v) => v / slow);
    expect(sum).toBeGreaterThan(0);
    console.log(`bangun ulang ${build.toFixed(2)} ms, jalur ${worst.map((v) => v.toFixed(2)).join(' / ')} ms (dinormalkan); mentah ${raw.map((v) => v.toFixed(2)).join(' / ')} ms CPU, mesin ${slow.toFixed(1)}x lebih lambat`);
    expect(build).toBeLessThan(15);
    for (const w of worst) expect(w).toBeLessThan(3);
  }, 60_000);
});
