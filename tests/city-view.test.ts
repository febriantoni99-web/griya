import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AssetLibrary, MaterialMeta } from '../src/contracts';
import { CELL, HOME, MAP, ROAD, TERRAIN, cellIndex, type Building, type Grid } from '../src/city/types';
import { createCityAtlas, fuseGeometry, GLOW, instanceAlpha, lookOf as materialLook } from '../src/city/view/atlas';
import { boxHeight, lodFor, lookOf, OLD_SHARE } from '../src/city/view/buildings';
import { buildChunk, buildHorizon, buildWater, COVER, encodeCells, occupancy, Terrain } from '../src/city/view/ground';
import { heat } from '../src/city/view/overlay';
import { DIRS, edgeHalf, GROUND_Y, HOME_HALF, LandBuffer, ROAD_SIZE, ROAD_Y, buildPaved, roadEdges, roadMask, roadShape, streetProps } from '../src/city/view/roads';
import { wildSpots } from '../src/city/view/scenery';

const grid = (): Grid => ({ terrain: new Uint8Array(MAP * MAP), road: new Uint8Array(MAP * MAP), zone: new Uint8Array(MAP * MAP), rail: new Uint8Array(MAP * MAP) });
const road = (g: Grid, kind: number, ...cells: [number, number][]) => { for (const [x, z] of cells) g.road[cellIndex(x, z)] = kind; return g; };
const area = (g: THREE.BufferGeometry, up = false): number => {
  const p = g.getAttribute('position'), i = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let s = 0;
  for (let k = 0; k < i.count; k += 3) { a.fromBufferAttribute(p, i.getX(k)); b.fromBufferAttribute(p, i.getX(k + 1)).sub(a); c.fromBufferAttribute(p, i.getX(k + 2)).sub(a); const n = b.cross(c); s += up ? n.y / 2 : n.length() / 2; }
  return s;
};

describe('bentuk jalan', () => {
  it('menamai semua susunan tetangga dan arahnya', () => {
    expect(roadShape(0).shape).toBe('pulau');
    expect(roadShape(0b0100)).toEqual({ shape: 'buntu', rot: 2 });
    expect(roadShape(0b0101)).toEqual({ shape: 'lurus', rot: 0 });
    expect(roadShape(0b1010)).toEqual({ shape: 'lurus', rot: 1 });
    expect(roadShape(0b0011)).toEqual({ shape: 'tikungan', rot: 0 });
    expect(roadShape(0b1001)).toEqual({ shape: 'tikungan', rot: 3 });
    expect(roadShape(0b1101).shape).toBe('pertigaan');
    expect(roadShape(0b1111).shape).toBe('perempatan');
  });
  it('membaca tetangga, termasuk ujung jalan kampung asal', () => {
    const g = road(grid(), ROAD.aspal, [10, 10], [10, 11], [11, 10], [HOME.x0 - 1, HOME.road], [HOME.x0 - 1, HOME.road + 1]);
    expect(roadMask(g, 10, 10)).toBe(0b0011);
    expect(roadMask(g, HOME.x0 - 1, HOME.road)).toBe(0b0011);          // timur = kampung asal, selatan = jalan kota
    expect(edgeHalf(g, HOME.x0 - 1, HOME.road, 1)).toBe(HOME_HALF);
  });
  it('lebar di batas petak sama dari kedua sisi', () => {
    const g = road(road(grid(), ROAD.raya, [20, 20], [21, 20]), ROAD.aspal, [22, 20], [20, 21]);
    for (const [x, z, i] of [[21, 20, 1], [20, 20, 0], [20, 20, 1]]) expect(edgeHalf(g, x, z, i)).toBe(edgeHalf(g, x + DIRS[i][0], z + DIRS[i][1], (i + 2) % 4));
    expect(edgeHalf(g, 21, 20, 1)).toBe(ROAD_SIZE[2].half);
  });
  it('tepi jalan berakhir tepat di sisi petak dengan lebar yang diminta', () => {
    for (let mask = 1; mask < 16; mask++) {
      const { inner, bend } = roadEdges(mask, 3.1, [3.1, 3.1, 3.1, 3.1]);
      for (const e of bend ? [...inner, bend] : inner) for (const [k, end] of [[0, e.pts[0]], [1, e.pts[e.pts.length - 1]]] as const) {
        const [u, v] = end, on = Math.max(Math.abs(u), Math.abs(v));
        if (on > 7.9) expect(Math.min(Math.abs(u), Math.abs(v)), `mask ${mask} ujung ${k}`).toBeCloseTo(3.1, 5);
      }
    }
  });
  it('permukaan petak jalan menutup seluruh petak tanpa celah, menghadap ke atas', () => {
    for (const kind of [ROAD.aspal, ROAD.raya] as const) for (let mask = 0; mask < 16; mask++) {
      const g = road(grid(), kind, [20, 20], ...DIRS.flatMap(([dx, dz], i) => (mask & (1 << i) ? [[20 + dx, 20 + dz] as [number, number]] : [])));
      const b = new LandBuffer(); buildPaved(b, g, 20, 20);
      const geo = b.build(), p = geo.getAttribute('position');
      // luas mendatar bagian yang ditinggikan tidak boleh melebihi petak, dan badan jalan menutup sisanya
      const top = area(geo, true);
      expect(top, `jenis ${kind} mask ${mask}`).toBeGreaterThan(CELL * CELL);
      expect(top).toBeLessThan(2.15 * CELL * CELL);
      for (let i = 0; i < p.count; i++) { expect(Math.abs(p.getX(i) - 20.5 * CELL)).toBeLessThan(CELL / 2 + 0.01); expect(Math.abs(p.getZ(i) - 20.5 * CELL)).toBeLessThan(CELL / 2 + 0.01); expect(p.getY(i)).toBeGreaterThanOrEqual(ROAD_Y - 1e-6); }
    }
  });
  it('perlengkapan jalan makin modern menurut era', () => {
    const g = road(grid(), ROAD.aspal, ...Array.from({ length: 8 }, (_, i): [number, number] => [10 + i, 10]));
    const at = (era: 0 | 2 | 4) => new Set(Array.from({ length: 6 }, (_, i) => streetProps(g, 11 + i, 10, era)).flat().map((p) => p.prop));
    expect(at(0)).toEqual(new Set(['lampu_lama', 'tiang_listrik']));
    expect(at(4)).toEqual(new Set(['lampu_led', 'pohon_jalan']));
    expect(streetProps(g, 12, 10, 4)).toEqual(streetProps(g, 12, 10, 4));
  });
});

describe('tanah', () => {
  const g = grid();
  for (let z = 0; z < MAP; z++) { g.terrain[cellIndex(20, z)] = g.terrain[cellIndex(21, z)] = TERRAIN.air; for (let x = 74; x < MAP; x++) g.terrain[cellIndex(x, z)] = TERRAIN.bukit; }
  const t = new Terrain(g, 1);
  it('rata di darat, turun di sungai, naik di bukit, dan menyambung di batasnya', () => {
    expect(t.height(30 * CELL + 3, 100)).toBe(GROUND_Y);
    expect(t.height(20 * CELL + 1e-6, 100, TERRAIN.air)).toBeCloseTo(GROUND_Y, 2);
    expect(t.height(21 * CELL, 100)).toBeLessThan(-4);
    expect(t.height(74 * CELL + 1e-6, 300, TERRAIN.bukit)).toBeCloseTo(GROUND_Y, 2);
    expect(t.height(79 * CELL, 300)).toBeGreaterThan(4);
    expect(t.height(-600, 40 * CELL)).toBeGreaterThan(10);
  });
  it('potongan menutup semua petak darat, cakrawala melewati batas peta', () => {
    const c = buildChunk(t, 0, 0);
    expect(area(c, true)).toBeCloseTo(256 * CELL * CELL, -1);
    expect(buildHorizon(t).boundingBox!.max.x).toBeGreaterThan(MAP * CELL + 1000);
    expect(buildWater(t)!.boundingBox!.min.z).toBeLessThan(-200);         // sungai menerus ke luar peta
    expect(t.type(20, -40)).toBe(TERRAIN.bukit);                         // lalu hilang di balik bukit
    expect(buildWater(new Terrain(grid(), 1))).toBeNull();
  });
  it('area kampung asal dibiarkan kosong', () => {
    const c = buildChunk(new Terrain(grid(), 1), 2, 2), p = c.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / CELL, z = p.getZ(i) / CELL;
      expect(x > HOME.x0 + 0.01 && x < HOME.x1 + 0.99 && z > HOME.z0 + 0.01 && z < HOME.z1 + 0.99).toBe(false);
    }
  });
  it('tekstur petak memuat zona, jalan, dan kepemilikan', () => {
    const h = road(road(grid(), ROAD.aspal, [5, 5], [6, 5]), ROAD.tanah, [7, 5]);
    h.zone[cellIndex(5, 6)] = 1; h.zone[cellIndex(6, 6)] = 3;
    const b = { x: 6, z: 6, w: 1, d: 1 } as Building, out = encodeCells(h, Array.from({ length: 25 }, (_, i) => i === 0), occupancy([b]), new Uint8Array(MAP * MAP * 4)), at = (x: number, z: number) => [...out.subarray(cellIndex(x, z) * 4, cellIndex(x, z) * 4 + 4)];
    expect(at(5, 6)[0]).toBe(COVER.lahan);
    expect(at(6, 6)[0]).toBe(COVER.paving);
    expect(at(6, 5)[1]).toBe(ROAD.aspal | (0b1010 << 2));
    expect(at(6, 5)[2]).toBe(0b1000);                                   // hanya lengan ke jalan beraspal
    expect([at(5, 5)[3], at(20, 5)[3]]).toEqual([255, 0]);
  });
  it('tumbuhan hilang bila petak dipakai', () => {
    const h = grid(), empty = new Uint8Array(MAP * MAP), all = (o: Uint8Array) => Array.from({ length: 400 }, (_, i) => wildSpots(h, o, i % 20, Math.floor(i / 20))).flat().length;
    expect(all(empty)).toBeGreaterThan(100);
    expect(all(new Uint8Array(MAP * MAP).fill(1))).toBe(0);
    h.zone.fill(1);
    expect(all(empty)).toBe(0);
  });
});

describe('bangunan', () => {
  const b = (o: Partial<Building>) => ({ model: 'ruko', progress: 1, ...o }) as Building;
  it('tahap pembangunan', () => {
    expect(lookOf(b({}))).toEqual({ model: 'ruko', stage: 4, grown: null, site: false });
    expect(lookOf(b({ progress: 0.5 }))).toMatchObject({ grown: 0.5, site: true });
    expect(lookOf(b({ model: 'warga_papan', progress: 0.3 }))).toMatchObject({ stage: 1, grown: null, site: true });
    expect(lookOf(b({ from: 'warung', progress: OLD_SHARE / 2 }))).toMatchObject({ model: 'warung', stage: 4 });
    expect(lookOf(b({ from: 'warung', progress: OLD_SHARE + 0.01 })).model).toBe('ruko');
  });
  it('LOD naik bersama jarak, turun bersama ukuran, dan punya histeresis', () => {
    expect([10, 200, 500, 5000].map((d) => lodFor(d, 20, 3, 1))).toEqual([0, 2, 2, 2]);
    expect(lodFor(200, 60, 3, 1)).toBe(0);
    expect(lodFor(5000, 20, 1, 1)).toBe(0);
    const edge = 84;
    expect(lodFor(edge * 1.04, 20, 3, 1, 0)).toBe(0);
    expect(lodFor(edge * 0.96, 20, 3, 1, 1)).toBe(1);
  });
  it('tinggi kotak pengganti mengikuti tingkat dan tetap rendah', () => {
    expect(boxHeight('kantor', 5)).toBeGreaterThan(boxHeight('kantor', 1) * 2);
    expect(boxHeight('kantor', 5)).toBeLessThanOrEqual(12);
  });
  it('alfa warna memuat potongan dan keadaan kusam', () => {
    expect([instanceAlpha(null, false), instanceAlpha(12, false), instanceAlpha(null, true), instanceAlpha(3, true)]).toEqual([1, 14, -1, -5]);
  });
});

describe('atlas', () => {
  const meta = (id: string, o: Partial<MaterialMeta> = {}): MaterialMeta => ({ id, name: id, category: 'cat', uses: [], color: '#808080', roughness: 0.5, metallic: 0, tile: 2, pricePerM2: 0, ...o });
  const metas = [meta('cat_putih', { maps: { color: '/x.jpg' } }), meta('daun_hijau', { category: 'tanah', uses: ['furniture'] }), meta('kaca_bening', { category: 'kaca', opacity: 0.2 }), meta('baja', { category: 'logam', metallic: 1 })];
  const lib = { materialMeta: (id: string) => metas.find((m) => m.id === id), asset: () => undefined, gltf: async () => ({ scene: Object.assign(new THREE.Group(), { userData: { placeholder: true } }), animations: [] }) } as unknown as AssetLibrary;
  it('sifat material', () => {
    expect(materialLook('M_kaca_bening', metas[2])).toMatchObject({ glow: GLOW.window, double: false, map: undefined });
    expect(materialLook('cat_putih', metas[0])).toMatchObject({ tint: true, tile: 2, map: '/x.jpg' });
    expect(materialLook('daun_hijau', metas[1]).double).toBe(true);
    expect(materialLook('lampu_putih', undefined).glow).toBe(GLOW.lamp);
  });
  it('fuse menyeragamkan atribut, menyatukan titik, dan membagi UV dengan ubin', () => {
    const atlas = createCityAtlas(lib), box = new THREE.BoxGeometry(2, 2, 2), g = atlas.fuse([{ mat: 'cat_putih', geometry: box.toNonIndexed() }, { mat: 'baja', geometry: box }]);
    expect(Object.keys(g.attributes).sort()).toEqual(['kota', 'normal', 'position', 'uv', 'warna']);
    expect(g.getAttribute('position').count).toBe(48);
    expect(g.index!.count).toBe(72);
    expect(Math.max(...(g.getAttribute('uv').array as Float32Array).slice(0, 48))).toBeCloseTo(0.5);
    expect([g.getAttribute('kota').getX(0), g.getAttribute('kota').getW(0)]).toEqual([1, 1]);
    expect(g.getAttribute('kota').getY(24)).toBe(115);                   // logam diredam di kota
    const leaf = atlas.fuse([{ mat: 'daun_hijau', geometry: new THREE.PlaneGeometry(1, 1) }]);
    expect(leaf.index!.count).toBe(12);
    atlas.dispose();
  });
  it('cermin membalik arah putar segitiga', () => {
    const look = materialLook('baja', metas[3]), g = fuseGeometry([{ geometry: new THREE.BoxGeometry(1, 1, 1), look, layer: 0, matrix: new THREE.Matrix4().makeScale(-1, 1, 1) }]), p = g.getAttribute('position'), n = g.getAttribute('normal'), v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, g.index!.getX(k)));
    expect(v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(new THREE.Vector3().fromBufferAttribute(n, g.index!.getX(0)))).toBeGreaterThan(0);
  });
  it('normal yang menyimpang jauh dari bidangnya diperbaiki', () => {
    const plane = new THREE.PlaneGeometry(1, 1), n = plane.getAttribute('normal');
    n.setXYZ(0, 1, 0, 0);
    const fix = (crease: boolean) => { const g = fuseGeometry([{ geometry: plane, look: materialLook('baja', metas[3]), layer: 0, crease }]).getAttribute('normal'); return Math.min(...Array.from({ length: g.count }, (_, i) => g.getZ(i))); };
    expect(fix(false)).toBeCloseTo(0, 1);
    expect(fix(true)).toBeCloseTo(1, 1);
  });
  it('aset yang tidak ada menjadi kotak, bukan galat', async () => {
    const atlas = createCityAtlas(lib), [g] = await atlas.bake('tidak_ada');
    expect(g.userData.placeholder).toBe(true);
    atlas.dispose();
  });
  it('satu material per jenis mesh', () => {
    const atlas = createCityAtlas(lib);
    expect(atlas.material('batch')).toBe(atlas.material('batch'));
    expect(atlas.material('batch')).not.toBe(atlas.material('instance'));
    atlas.dispose();
  });
});

describe('peta panas', () => {
  it('polusi tinggi merah, layanan tinggi hijau', () => {
    const bad = heat('polusi', 100), good = heat('taman', 100);
    expect(bad[0]).toBeGreaterThan(bad[1]);
    expect(good[1]).toBeGreaterThan(good[0]);
    expect(heat('polusi', 0)[3]).toBeLessThan(heat('polusi', 100)[3]);
  });
});
