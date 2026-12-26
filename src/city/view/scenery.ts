/**
 * Pohon liar, semak, batu, dan perlengkapan jalan. Tiap jenis hanya punya satu InstancedMesh per tingkat LOD untuk seluruh kota;
 * isinya disusun ulang dari daftar per potongan 16x16 petak saat kamera bergeser, jadi jumlah draw call tetap kecil berapa pun pohonnya.
 */
import * as THREE from 'three';
import type { AssetLibrary, Engine, Id, Quality } from '../../contracts';
import { CELL, MAP, REGION, TERRAIN, cellIndex, type CitySim, type Era, type Grid } from '../types';
import type { CityAtlasCore } from './atlas';
import { noise, type Terrain } from './ground';
import { GROUND_Y, HALTE_PIPIH, inHome, poleSpans, roadAt, streetProps, type StreetProp } from './roads';

type WildKind = 'pohon' | 'pohon_muda' | 'palem' | 'semak' | 'batu';
type Kind = WildKind | StreetProp | 'kolam';
export interface Spot { kind: WildKind; x: number; z: number; size: number; turn: number; shade: number }

const rnd = (x: number, z: number, k: number): number => { let n = Math.imul(x + 1, 374761393) ^ Math.imul(z + 1, 668265263) ^ Math.imul(k + 1, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/** Tumbuhan di satu petak kosong. Murni dan deterministik; petak berjalan, berzona, terbangun, atau berair selalu kosong. */
export function wildSpots(g: Grid, occupied: Uint8Array, x: number, z: number): Spot[] {
  const i = cellIndex(x, z), t = g.terrain[i], out: Spot[] = [];
  if (inHome(x, z) || t === TERRAIN.air || t === TERRAIN.asal || roadAt(g, x, z) || g.rail[i] || g.zone[i] || occupied[i]) return out;
  const hill = t === TERRAIN.bukit, wood = noise(x / 6.5, z / 6.5, 31) * 0.75 + rnd(x, z, 0) * 0.35;
  let shore = false;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = z + dz; if (a >= 0 && b >= 0 && a < MAP && b < MAP && g.terrain[cellIndex(a, b)] === TERRAIN.air) shore = true; }
  const trees = hill ? 2 + Math.floor(rnd(x, z, 1) * 2.6) : wood > 0.68 ? 3 : wood > 0.55 ? 1 + Math.floor(rnd(x, z, 1) * 1.8) : rnd(x, z, 1) < 0.16 ? 1 : 0;
  for (let k = 0; k < trees; k++) {
    const r = (n: number) => rnd(x, z, 10 + k * 7 + n), kind: WildKind = !hill && r(0) < (shore ? 0.7 : 0.13) ? 'palem' : r(0) > 0.62 ? 'pohon_muda' : 'pohon';
    out.push({ kind, x: (x + 0.12 + 0.76 * r(1)) * CELL, z: (z + 0.12 + 0.76 * r(2)) * CELL, size: (kind === 'palem' ? 0.85 : hill ? 1.05 : 0.8) + r(3) * 0.6, turn: r(4) * 6.283, shade: r(5) });
  }
  const bushes = hill ? 0 : Math.floor(rnd(x, z, 2) * (shore ? 3 : wood > 0.5 ? 2.4 : 1.5));
  for (let k = 0; k < bushes; k++) { const r = (n: number) => rnd(x, z, 60 + k * 5 + n); out.push({ kind: r(0) < 0.12 ? 'batu' : 'semak', x: (x + 0.08 + 0.84 * r(1)) * CELL, z: (z + 0.08 + 0.84 * r(2)) * CELL, size: 0.6 + r(3) * 0.8, turn: r(4) * 6.283, shade: r(3) }); }
  return out;
}

/* ---------------------------------------------------------------- bentuk rendah poligon */

type Src = { mat: Id; geometry: THREE.BufferGeometry };
/** Gumpalan daun: ikosahedron yang permukaannya digeser acak. */
function blob(x: number, y: number, z: number, r: number, detail: number, seed: number, flat = 0.82): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), v = new THREE.Vector3(), n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = r * (0.84 + 0.36 * noise(v.x * 1.9 + seed * 7, v.y * 1.9 + v.z * 2.3 + seed * 3, seed));
    n[i * 3] = v.x; n[i * 3 + 1] = v.y * 0.9 + 0.22; n[i * 3 + 2] = v.z;                  // normal bola: tajuk tampak lembut
    p.setXYZ(i, x + v.x * k, y + v.y * k * flat, z + v.z * k);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}
const stem = (r0: number, r1: number, h: number, sides: number, x = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, h, sides, 1, true).translate(x, h / 2, z);
const bar = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);

function crown(mat: Id, high: number, wide: number, seed: number): Src[][] {
  const w = wide, h = high;
  return [
    [{ mat: 'batang', geometry: stem(0.24, 0.13, h * 0.5, 6) }, { mat, geometry: blob(0, h * 0.7, 0, w, 1, seed) }, { mat, geometry: blob(w * 0.62, h * 0.55, w * 0.2, w * 0.68, 1, seed + 1) }, { mat, geometry: blob(-w * 0.45, h * 0.58, w * 0.5, w * 0.66, 1, seed + 2) }, { mat, geometry: blob(-w * 0.1, h * 0.52, -w * 0.64, w * 0.64, 1, seed + 3) }],
    [{ mat: 'batang', geometry: stem(0.26, 0.16, h * 0.45, 3) }, { mat, geometry: blob(w * 0.12, h * 0.68, 0.1, w * 1.12, 1, seed) }, { mat, geometry: blob(-w * 0.3, h * 0.53, w * 0.18, w * 0.98, 0, seed + 2) }],
    [{ mat, geometry: blob(w * 0.2, h * 0.64, 0, w * 1.15, 0, seed, 0.9) }, { mat, geometry: blob(-w * 0.4, h * 0.5, w * 0.2, w * 0.95, 0, seed + 5, 0.85) }],
  ];
}
function palm(): Src[][] {
  const h = 7.4, leaf = (n: number, seg: number): THREE.BufferGeometry => {
    const pos: number[] = [], nor: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + (i % 2) * 0.2, c = Math.cos(a), s = Math.sin(a), lift = i % 2 ? 0.55 : 0.2, L = 2.9;
      const at = (t: number, w: number, drop: number): [number, number, number] => { const r = L * t; return [c * r - s * w, h + lift * Math.sin(t * 2.4) * 1.6 - t * t * 1.5 - drop, s * r + c * w]; };
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg, t1 = (k + 1) / seg, w0 = 0.46 * Math.sin(Math.min(1, t0 * 1.1 + 0.18) * 3), w1 = 0.46 * Math.sin(Math.min(1, t1 * 1.1 + 0.18) * 3);
        for (const side of [-1, 1]) {
          const q = [at(t0, 0, 0), at(t1, 0, 0), at(t1, side * w1, 0.16), at(t0, side * w0, 0.16)];
          for (const o of side > 0 ? [0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3] : [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { pos.push(...q[o]); nor.push(c * 0.35, 0.9, s * 0.35); }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  };
  return [
    [{ mat: 'batang', geometry: stem(0.2, 0.11, h, 6) }, { mat: 'rimbun_muda', geometry: leaf(11, 3) }],
    [{ mat: 'batang', geometry: stem(0.2, 0.13, h, 3) }, { mat: 'rimbun_muda', geometry: leaf(8, 2) }],
    [{ mat: 'batang', geometry: stem(0.2, 0.16, h, 3) }, { mat: 'rimbun_muda', geometry: leaf(6, 1) }],
  ];
}
const lamp = (modern: boolean): Src[][] => {
  const h = modern ? 8.2 : 6.4, reach = modern ? 2.2 : 1.7, mat = modern ? 'aluminium' : 'baja_putih';
  const parts = (sides: number): Src[] => [{ mat, geometry: stem(modern ? 0.1 : 0.08, 0.055, h, sides) }, { mat, geometry: bar(0, h - 0.05, reach / 2, 0.08, 0.08, reach) },
    { mat: 'aluminium', geometry: bar(0, h - 0.06, reach - 0.1, 0.3, 0.12, 0.8) }, { mat: modern ? 'lampu_putih' : 'lampu_hangat', geometry: bar(0, h - 0.135, reach - 0.1, 0.24, 0.05, 0.66) }];
  return [parts(6), parts(3)];
};
const pole = (): Src[][] => [[{ mat: 'beton_ekspos', geometry: stem(0.17, 0.11, 9.2, 6) }, { mat: 'baja_hitam', geometry: bar(0, 8.7, 0, 0.1, 0.1, 1.9) }, { mat: 'baja_hitam', geometry: bar(0, 7.8, 0, 0.09, 0.09, 1.3) }, { mat: 'keramik_putih', geometry: bar(0, 8.86, 0.8, 0.12, 0.22, 0.12) }, { mat: 'keramik_putih', geometry: bar(0, 8.86, -0.8, 0.12, 0.22, 0.12) }, { mat: 'keramik_putih', geometry: bar(0, 8.86, 0.02, 0.12, 0.22, 0.12) }],
  [{ mat: 'beton_ekspos', geometry: stem(0.17, 0.12, 9.2, 3) }, { mat: 'baja_hitam', geometry: bar(0, 8.7, 0, 0.12, 0.12, 1.9) }]];

/** Tajuk digelapkan dari bawah ke atas, dan warnanya boleh diubah per instance. */
function shade(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position'), c = g.getAttribute('warna'), k = g.getAttribute('kota'), n = g.getAttribute('normal'), box = g.boundingBox!;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - box.min.y) / Math.max(0.1, box.max.y - box.min.y), s = Math.sqrt(0.42 + 0.68 * Math.min(1, Math.max(0, t * 0.75 + n.getY(i) * 0.25)));
    c.setXYZ(i, Math.min(1, c.getX(i) * s), Math.min(1, c.getY(i) * s), Math.min(1, c.getZ(i) * s));
    k.setW(i, 1);
  }
  return g;
}

/* ---------------------------------------------------------------- penggambaran */

/** batas jarak tiap LOD (meter, mutu Medium); yang terakhir = batas terlihat */
const RANGE: Record<Kind, number[]> = {
  pohon: [100, 460, 2600], pohon_muda: [120, 460, 2600], palem: [90, 330, 2200], semak: [90, 420], batu: [320], pohon_jalan: [100, 400, 1700], pohon_median: [100, 330, 1400],
  lampu_lama: [70, 520], lampu_led: [160, 620], tiang_listrik: [110, 560], lampu_lalin: [380], halte: [640], halte_raya: [640], kolam: [800],
};
const QUALITY: Record<Quality, number> = { low: 0.5, medium: 1, high: 1.4, ultra: 2 };
interface Item { kind: Kind; matrix: THREE.Matrix4; x: number; y: number; z: number; shade: number }

class Pool {
  readonly meshes: THREE.InstancedMesh[];
  private readonly n: number[];
  constructor(private readonly root: THREE.Group, readonly kind: Kind, geometries: THREE.BufferGeometry[], material: THREE.Material, private readonly cast: boolean, tinted: boolean) {
    this.n = geometries.map(() => 0);
    this.meshes = geometries.map((g, i) => this.make(g, material, i, 64, tinted));
  }
  private make(g: THREE.BufferGeometry, m: THREE.Material, i: number, room: number, tinted: boolean): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(g, m, room);
    if (tinted) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
    mesh.name = `${this.kind}_${i}`;
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.visible = false;
    mesh.castShadow = this.cast && i < 2; mesh.receiveShadow = this.cast;
    mesh.raycast = () => {};
    if (!this.cast) mesh.renderOrder = 6;
    this.root.add(mesh);
    return mesh;
  }
  swap(i: number, g: THREE.BufferGeometry): void { this.meshes[i].geometry = g; }
  begin(): void { this.n.fill(0); }
  push(lod: number, it: Item): void {
    let mesh = this.meshes[lod];
    const n = this.n[lod]++;
    if (n >= mesh.instanceMatrix.count) {
      const big = this.make(mesh.geometry, mesh.material as THREE.Material, lod, mesh.instanceMatrix.count * 2, !!mesh.instanceColor);
      (big.instanceMatrix.array as Float32Array).set(mesh.instanceMatrix.array as Float32Array);
      if (big.instanceColor) (big.instanceColor.array as Float32Array).set(mesh.instanceColor!.array as Float32Array);
      mesh.removeFromParent(); mesh.dispose();
      mesh = this.meshes[lod] = big;
    }
    it.matrix.toArray(mesh.instanceMatrix.array, n * 16);
    if (mesh.instanceColor) {
      const a = mesh.instanceColor.array, s = it.shade, k = 0.78 + 0.5 * ((s * 7.3) % 1);
      a[n * 3] = k * (0.85 + 0.45 * s); a[n * 3 + 1] = k; a[n * 3 + 2] = k * (1.05 - 0.3 * s);
    }
  }
  end(): void {
    this.meshes.forEach((m, i) => {
      m.count = this.n[i]; m.visible = m.count > 0;
      if (!m.count) return;
      for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
    });
  }
  triangles(): number { return this.meshes.reduce((s, m) => s + (m.count * (m.geometry.index?.count ?? 0)) / 3, 0); }
}

function glowTexture(): THREE.DataTexture {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 32) ** 1.8 * 255; data.set([v, v, v, 255], (y * n + x) * 4); }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export interface CityScenery {
  readonly root: THREE.Group;
  reset(terrain: Terrain): void;
  /** susun ulang potongan ini, atau semuanya */
  changed(chunks?: number[]): void;
  setEra(era: Era): void;
  setNight(k: number): void;
  setDetail(d: 'city' | 'near'): void;
  update(dt: number, camera: THREE.Vector3, frustum: THREE.Frustum): void;
  triangles(): number;
  dispose(): void;
}

export function createCityScenery(d: { engine: Engine; assets: AssetLibrary; sim: CitySim; atlas: CityAtlasCore; occupied: () => Uint8Array }): CityScenery {
  const { engine, assets, sim, atlas } = d, root = new THREE.Group(), N = MAP / REGION;
  root.name = 'pemandangan_kota';
  let terrain: Terrain | null = null, era: Era = sim.state.era, night = 0, detail: 'city' | 'near' = 'city', stale = true, wait = 0, alive = true, wires: THREE.LineSegments | null = null, wiresDirty = true;
  const lists: Item[][] = Array.from({ length: N * N }, () => []), dirty = new Set<number>(), last = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3();
  const mat = atlas.material('instance'), glow = glowTexture();
  const pool = new THREE.MeshBasicMaterial({ name: 'kolam_cahaya_kota', color: '#ffc583', map: glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const wireMat = new THREE.LineBasicMaterial({ name: 'kabel_kota', color: '#16171a', transparent: true, opacity: 0.55 });
  const pools = new Map<Kind, Pool>(), add = (kind: Kind, lods: Src[][], tree: boolean) => pools.set(kind, new Pool(root, kind, lods.map((l) => (tree ? shade(atlas.fuse(l)) : atlas.fuse(l))), mat, true, tree));
  add('pohon', crown('rimbun_tua', 7.6, 2.5, 3), true);
  add('pohon_muda', crown('rimbun_muda', 6.2, 2.0, 9), true);
  add('pohon_jalan', crown('rimbun_tua', 6.4, 1.9, 17), true);
  add('palem', palm(), true);
  add('pohon_median', palm().map((l) => l.map((p) => ({ ...p, geometry: p.geometry.clone().scale(0.72, 0.72, 0.72) }))), true);
  add('semak', [[{ mat: 'rimbun_tua', geometry: blob(0, 0.4, 0, 0.95, 1, 23, 0.7) }], [{ mat: 'rimbun_tua', geometry: blob(0, 0.4, 0, 1.05, 0, 23, 0.7) }]], true);
  add('batu', [[{ mat: 'batu_kota', geometry: blob(0, 0.15, 0, 0.9, 0, 41, 0.6) }]], false);
  add('lampu_lama', lamp(false), false); add('lampu_led', lamp(true), false); add('tiang_listrik', pole(), false);
  add('lampu_lalin', [[{ mat: 'baja_hitam', geometry: stem(0.09, 0.08, 5.2, 5) }, { mat: 'baja_hitam', geometry: bar(0, 4.7, 0.12, 0.34, 0.95, 0.26) }]], false);
  const teduh = (k: number): Src[][] => [[{ mat: 'aluminium', geometry: bar(0, 2.7, 0, 5, 0.12, 2 * k) }, { mat: 'kaca_bening', geometry: bar(0, 1.4, -0.95 * k, 4.8, 2, 0.05) }, ...[-2.3, 2.3].map((x) => ({ mat: 'aluminium', geometry: bar(x, 1.35, -0.9 * k, 0.12, 2.7, 0.12) }))]];
  add('halte', teduh(1), false); add('halte_raya', teduh(HALTE_PIPIH), false);
  const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  pools.set('kolam', new Pool(root, 'kolam', [disc], pool, false, false));
  // Dari dekat perlengkapan jalan memakai aset aslinya. Pohon tidak: daun lembarannya berganti rupa mencolok saat LOD bertukar.
  const REAL: [Kind, Id][] = [['lampu_lama', 'lampu_jalan'], ['lampu_led', 'lampu_led'], ['tiang_listrik', 'tiang_listrik'], ['lampu_lalin', 'lampu_lalu_lintas'], ['halte', 'halte_bus'], ['halte_raya', 'halte_bus']];
  for (const [kind, id] of REAL) {
    if (assets.asset(id)) void atlas.bake(id).then((l) => {
      if (!alive || l[0].userData.placeholder) return;
      const g = l[l.length - 1];
      pools.get(kind)!.swap(0, kind === 'halte_raya' ? g.clone().scale(1, 1, HALTE_PIPIH) : g);
      stale = true;
    }).catch(() => {});
  }

  const o = new THREE.Object3D();
  const item = (kind: Kind, x: number, y: number, z: number, turn: number, size: number, tone = 0): Item => { o.position.set(x, y, z); o.rotation.y = turn; o.scale.setScalar(size); o.updateMatrix(); return { kind, matrix: o.matrix.clone(), x, y, z, shade: tone }; };
  function collect(i: number): void {
    const out: Item[] = [], cx = (i % N) * REGION, cz = Math.floor(i / N) * REGION, g = sim.state.grid, occupied = d.occupied();
    for (let z = cz; z < cz + REGION; z++) for (let x = cx; x < cx + REGION; x++) {
      for (const s of wildSpots(g, occupied, x, z)) out.push(item(s.kind, s.x, g.terrain[cellIndex(x, z)] === TERRAIN.bukit ? terrain!.height(s.x, s.z) - 0.15 : GROUND_Y, s.z, s.turn, s.size, s.shade));
      for (const p of streetProps(g, x, z, era)) {
        const big = p.prop === 'pohon_jalan' ? 0.85 + 0.35 * rnd(x, z, 3) : 1;
        out.push(item(p.prop, p.x, p.h, p.z, p.rot, big, rnd(x, z, 4)));
        if (p.prop.startsWith('lampu')) { const r = p.prop === 'lampu_led' ? 17 : 13, k = p.prop === 'lampu_led' ? 2.1 : 1.6; out.push(item('kolam', p.x + Math.sin(p.rot) * k, 0.07, p.z + Math.cos(p.rot) * k, 0, r)); }
      }
    }
    lists[i] = out;
  }
  /** Hutan di lereng luar peta, dekat batasnya saja. */
  const rim: Item[] = [];
  function forest(): void {
    rim.length = 0;
    const S = MAP * CELL;
    for (let k = 0; k < 2600; k++) {
      const r = (n: number) => rnd(k, 977, n), depth = 6 + r(1) ** 1.7 * 330, along = r(2) * (S + 500) - 250, side = k % 4, x = side === 0 ? along : side === 1 ? S + depth : side === 2 ? along : -depth, z = side === 0 ? -depth : side === 2 ? S + depth : along;
      if (x > -4 && x < S + 4 && z > -4 && z < S + 4) continue;
      if (terrain!.type(Math.floor(x / CELL), Math.floor(z / CELL)) === TERRAIN.air || noise(x / 70, z / 70, 51) < 0.36) continue;
      rim.push(item(r(3) > 0.6 ? 'pohon_muda' : 'pohon', x, terrain!.height(x, z) - 0.3, z, r(4) * 6.28, 1.1 + r(5) * 0.9, r(6)));
    }
  }
  function cables(): void {
    wiresDirty = false;
    wires?.geometry.dispose(); wires?.removeFromParent(); wires = null;
    const pos: number[] = [];
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
      const s = poleSpans(sim.state.grid, x, z, era);
      if (!s) continue;
      const [a, b] = s, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), sx = -dz / l, sz = dx / l;
      for (const off of [-0.8, 0.02, 0.8]) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) pos.push(a.x + dx * t + sx * off, 8.95 - 0.62 * 4 * t * (1 - t), a.z + dz * t + sz * off);
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wires = new THREE.LineSegments(g, wireMat);
    wires.name = 'kabel_kota'; wires.matrixAutoUpdate = false; wires.raycast = () => {};
    root.add(wires);
  }

  const ball = new THREE.Sphere(), dir = new THREE.Vector3();
  function arrange(eye: THREE.Vector3, frustum: THREE.Frustum): void {
    // dari halaman rumah, pohon kota sebagian besar tertutup rumah tetangga
    const near = detail === 'near', k = QUALITY[engine.quality] * (near ? 0.3 : 0.8);
    for (const p of pools.values()) p.begin();
    const feed = (list: Item[]) => {
      for (const it of list) {
        if (it.kind === 'kolam' && night < 0.02) continue;
        const dist = Math.hypot(it.x - eye.x, it.y - eye.y, it.z - eye.z), range = RANGE[it.kind];
        let lod = 0;
        while (lod < range.length && dist > range[lod] * (lod === range.length - 1 ? Math.max(near ? 0.25 : 0.6, k) : k)) lod++;
        if (lod < range.length) pools.get(it.kind)!.push(lod, it);
      }
    };
    const half = (REGION * CELL) / 2;
    lists.forEach((list, i) => {
      if (!list.length) return;
      ball.center.set(((i % N) * 2 + 1) * half, 10, (Math.floor(i / N) * 2 + 1) * half); ball.radius = half * 1.42 + 45;
      if (frustum.intersectsSphere(ball)) feed(list);
    });
    feed(rim);
    for (const p of pools.values()) p.end();
  }

  return {
    root,
    reset(t) { terrain = t; era = sim.state.era; for (let i = 0; i < N * N; i++) { collect(i); dirty.delete(i); } forest(); wiresDirty = stale = true; },
    changed(chunks) { if (chunks) { for (const i of chunks) dirty.add(i); wiresDirty = true; } else for (let i = 0; i < N * N; i++) dirty.add(i); },
    setEra(e) { if (e === era) return; era = e; for (let i = 0; i < N * N; i++) dirty.add(i); wiresDirty = true; },
    setNight(k) { if ((k > 0.02) !== (night > 0.02)) stale = true; night = k; pool.opacity = k * 0.42; },
    setDetail(v) { detail = v; stale = true; },
    update(dt, camera, frustum) {
      if (!terrain) return;
      for (const i of dirty) { collect(i); dirty.delete(i); stale = true; break; }       // satu potongan per frame
      if (wiresDirty && !dirty.size) cables();
      if (wires) wires.visible = camera.y < 260;
      wait -= dt;
      dir.copy(frustum.planes[4].normal);
      const moved = last.distanceTo(camera) > Math.max(4, camera.y * 0.05) || dir.distanceTo(lastDir) > 0.08;
      if ((stale && wait < 0.1) || (moved && wait <= 0)) { arrange(camera, frustum); last.copy(camera); lastDir.copy(dir); stale = false; wait = 0.15; }
    },
    triangles: () => [...pools.values()].reduce((s, p) => s + p.triangles(), 0),
    dispose() { alive = false; for (const p of pools.values()) for (const m of p.meshes) m.dispose(); disc.dispose(); pool.dispose(); glow.dispose(); wires?.geometry.dispose(); wireMat.dispose(); root.removeFromParent(); },
  };
}
