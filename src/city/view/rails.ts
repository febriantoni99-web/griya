/**
 * Gambar rel kota: balas, bantalan, dan rel; viaduk MRT; pelat, tanjakan, dan palang perlintasan; tiang dan kabel listrik kereta.
 * Seluruh kota dua mesh (badan dan rincian) ditambah kabel dan palang, dibangun ulang hanya saat rel, jalan, atau stasiun berubah.
 */
import * as THREE from 'three';
import type { Id } from '../../contracts';
import { railLines, roadArms, stationKind } from '../rel';
import { CELL, MAP, RAIL, ROAD, TERRAIN, type Building, type CitySim } from '../types';
import type { CityAtlasCore } from './atlas';
import { Jalur, lintasanRel, pusatPetak, type Titik } from './jalur';
import { DIRS, ROAD_SIZE, ROAD_Y } from './roads';

const BALAS = 0.06, KEPALA = 0.2, DEK = 7.4, SPOOR = 0.72;
/** ketinggian pelat perlintasan; kendaraan ikut naik di atasnya (lihat naikDi) */
const PELAT = 0.17;
/** Tambahan tinggi kendaraan di petak perlintasan, `t` = jarak dari sumbu rel searah jalan. */
export const naikDi = (t: number): number => { const k = Math.min(1, Math.max(0, (7.6 - Math.abs(t)) / 3)); return (PELAT - ROAD_Y) * k; };

/** Penampung segitiga per material. */
class Pahat {
  private readonly isi = new Map<Id, { p: number[]; n: number[]; u: number[] }>();
  /** empat titik berlawanan jarum jam dilihat dari luar */
  quad(mat: Id, a: number[], b: number[], c: number[], d: number[]): void {
    let g = this.isi.get(mat);
    if (!g) this.isi.set(mat, (g = { p: [], n: [], u: [] }));
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const datar = Math.abs(ny) > 0.6, uv = (q: number[]) => (datar ? [q[0], q[2]] : [q[0] + q[2], q[1]]);
    for (const q of [a, b, c, a, c, d]) { g.p.push(q[0], q[1], q[2]); g.n.push(nx, ny, nz); g.u.push(...uv(q)); }
  }
  /** pita di sepanjang garis; profil (geser ke kiri, tinggi) ditulis dari kiri ke kanan lewat atas, sisi tampaknya menghadap keluar */
  pita(mat: Id, T: readonly Titik[], profil: readonly (readonly [number, number])[]): void {
    for (let i = 0; i + 1 < T.length; i++) for (let k = 0; k + 1 < profil.length; k++) {
      const at = (t: Titik, [o, y]: readonly [number, number]) => [t.x + Math.cos(t.h) * o, y, t.z - Math.sin(t.h) * o];
      this.quad(mat, at(T[i], profil[k]), at(T[i], profil[k + 1]), at(T[i + 1], profil[k + 1]), at(T[i + 1], profil[k]));
    }
  }
  /** balok berporos (x, z) dengan arah h: lebar w melintang, panjang l searah h */
  balok(mat: Id, x: number, z: number, h: number, w: number, l: number, y0: number, y1: number, bawah = false): void {
    const s = Math.sin(h), c = Math.cos(h), P = (o: number, e: number, y: number) => [x + c * o + s * e, y, z - s * o + c * e], a = w / 2, b = l / 2;
    this.quad(mat, P(-a, b, y1), P(a, b, y1), P(a, -b, y1), P(-a, -b, y1));
    this.quad(mat, P(-a, b, y0), P(a, b, y0), P(a, b, y1), P(-a, b, y1));
    this.quad(mat, P(a, -b, y0), P(-a, -b, y0), P(-a, -b, y1), P(a, -b, y1));
    this.quad(mat, P(a, b, y0), P(a, -b, y0), P(a, -b, y1), P(a, b, y1));
    this.quad(mat, P(-a, -b, y0), P(-a, b, y0), P(-a, b, y1), P(-a, -b, y1));
    if (bawah) this.quad(mat, P(-a, -b, y0), P(a, -b, y0), P(a, b, y0), P(-a, b, y0));
  }
  lebur(atlas: CityAtlasCore): THREE.BufferGeometry | null {
    if (!this.isi.size) return null;
    return atlas.fuse([...this.isi].map(([mat, g]) => ({ mat, geometry: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)) })));
  }
}
/** Buang titik di ruas lurus; ruas panjang tetap dipotong tiap 16 m supaya bayangan dan tekstur rapi. */
function ringkas(T: readonly Titik[]): Titik[] {
  const out = [T[0]];
  for (let i = 1; i < T.length - 1; i++) { const a = out[out.length - 1]; if (Math.abs(T[i].h - a.h) > 0.035 || Math.hypot(T[i].x - a.x, T[i].z - a.z) >= 16 || Math.abs(T[i + 1].h - T[i].h) > 0.035) out.push(T[i]); }
  out.push(T[T.length - 1]);
  return out;
}

export interface Palang { cell: number; x: number; z: number; h: number; panjang: number }
export interface CityRails {
  readonly root: THREE.Group;
  /** susunan jalur yang sedang digambar, dipakai juga oleh kereta */
  readonly jalur: readonly Jalur[];
  /** nomor susunan; berubah setiap kali jalur dibangun ulang */
  readonly versi: number;
  readonly palang: readonly Palang[];
  /** stasiun yang tersambung memakai model tanpa kereta diam */
  readonly linked: ReadonlySet<number>;
  changed(): void;
  /** tinggi kamera menentukan rincian; `tutup` = palang petak itu turun */
  update(dt: number, camera: THREE.Vector3, tutup: (cell: number) => boolean): void;
  triangles(): number;
  dispose(): void;
}

export function createCityRails(sim: CitySim, atlas: CityAtlasCore, onLinks: () => void): CityRails {
  const root = new THREE.Group(), mat = atlas.material('static'), gerak = atlas.material('instance');
  root.name = 'rel_kota';
  const kawat = new THREE.LineBasicMaterial({ name: 'kabel_rel', color: '#1b1c20', transparent: true, opacity: 0.6 });
  let jalur: Jalur[] = [], linked = new Set<number>(), versi = 0, kotor = true, badan: THREE.Mesh | null = null, rinci: THREE.Mesh | null = null, kabel: THREE.LineSegments | null = null;
  // palang: tiang lampu diam dan lengan yang berputar, masing-masing satu instance per sisi jalan
  const kotak = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
  const tiangGeo = atlas.fuse([
    { mat: 'cat_putih', geometry: kotak(0, 1.5, 0, 0.14, 3, 0.14) }, { mat: 'plastik_merah', geometry: kotak(0, 0.55, 0, 0.42, 1.1, 0.42) }, { mat: 'plastik_hitam', geometry: kotak(0, 2.5, 0.1, 0.95, 0.4, 0.14) },
    { mat: 'cat_putih', geometry: new THREE.BoxGeometry(1.3, 0.18, 0.04).rotateZ(0.7).translate(0, 3.1, 0.1) }, { mat: 'cat_putih', geometry: new THREE.BoxGeometry(1.3, 0.18, 0.04).rotateZ(-0.7).translate(0, 3.1, 0.12) },
  ]);
  // panjang 1 m ke arah +X; dipanjangkan per instance
  const lenganGeo = atlas.fuse(Array.from({ length: 8 }, (_, i) => ({ mat: i % 2 ? 'plastik_merah' : 'cat_putih', geometry: kotak((i + 0.5) / 8, 0, 0, 1 / 8, 0.13, 0.09) })));
  let palang: Palang[] = [], sudut = new Float32Array(0), tiang: THREE.InstancedMesh | null = null, lengan: THREE.InstancedMesh | null = null;
  const o3 = new THREE.Object3D(); o3.rotation.order = 'YXZ';

  const buang = (m: THREE.Mesh | THREE.LineSegments | null) => { if (m) { m.geometry.dispose(); m.removeFromParent(); } };
  const pasang = (g: THREE.BufferGeometry | null, name: string, cast: boolean): THREE.Mesh | null => {
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.raycast = () => {};
    root.add(m);
    return m;
  };

  function bangun(): void {
    kotor = false; versi++;
    const { grid, buildings } = sim.state, { road, rail, terrain } = grid, garis: number[] = [], A = new Pahat(), B = new Pahat();
    jalur = railLines(grid, buildings.values()).map((l) => new Jalur(l, buildings, road));
    palang = [];
    const milik = new Set<number>();
    for (const b of buildings.values()) if (stationKind(b.model)) for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) milik.add(z * MAP + x);
    for (const j of jalur) {
      const krl = j.line.kind === RAIL.krl, y0 = krl ? BALAS : DEK, dasar = krl ? -0.04 : DEK;
      for (const { rel, titik } of lintasanRel(j)) {
        const T = ringkas(titik);
        if (krl && rel !== 'wesel') A.pita('koral', T, [[1.95, dasar], [1.4, y0], [-1.4, y0], [-1.95, dasar]]);
        for (const s of [-SPOOR, SPOOR]) A.pita('baja_hitam', T, [[s + 0.05, y0], [s + 0.05, y0 + KEPALA - BALAS], [s - 0.05, y0 + KEPALA - BALAS], [s - 0.05, y0]]);
        // bantalan beton tiap 1,25 m
        let sisa = 0.6;
        for (let i = 0; i + 1 < titik.length; i++) {
          const p = titik[i], q = titik[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z);
          for (; sisa < l; sisa += 1.25) {
            const f = sisa / l, x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, c = Math.cos(p.h), n = Math.sin(p.h), P = (o: number, e: number) => [x + c * o + n * e, y0 + 0.03, z - n * o + c * e];
            B.quad(krl ? 'beton_ekspos' : 'beton_halus', P(-1.2, 0.13), P(1.2, 0.13), P(1.2, -0.13), P(-1.2, -0.13));
          }
          sisa -= l;
        }
        if (!krl && rel !== 'wesel') {
          // dek viaduk per rel dengan pagar beton di sisi luar; di stasiun dek milik modelnya
          let ruas: Titik[] = [];
          const tutup = () => {
            if (ruas.length > 1) {
              const R = ringkas(ruas), luar = rel === 'kiri' ? 1 : -1, w = 1.95;
              A.pita('beton_halus', R, [[w, DEK - 0.6], [w, DEK], [-w, DEK], [-w, DEK - 0.6], [w, DEK - 0.6]]);
              const a = luar * w, b = luar * (w + 0.16);
              A.pita('beton_halus', R, luar > 0 ? [[b, DEK - 0.7], [b, DEK + 0.75], [a, DEK + 0.75], [a, DEK]] : [[a, DEK], [a, DEK + 0.75], [b, DEK + 0.75], [b, DEK - 0.7]]);
              A.pita('cat_arang', R, luar > 0 ? [[b + 0.02, DEK + 0.42], [b + 0.02, DEK + 0.6]] : [[b - 0.02, DEK + 0.6], [b - 0.02, DEK + 0.42]]);
            }
            ruas = [];
          };
          for (const t of titik) { const c = Math.floor(t.z / CELL) * MAP + Math.floor(t.x / CELL); if (milik.has(c)) { if (ruas.length) ruas.push(t); tutup(); } else ruas.push(t); }
          tutup();
        }
        if (krl && rel !== 'wesel') {
          // tiang listrik di sisi luar tiap 32 m, kabel menggantung di atas rel
          const luar = rel === 'kiri' ? 1 : -1;
          let akhir: Titik | null = null, jarak = 24;
          const gantung = (a: Titik, b: Titik) => { for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) garis.push(a.x + (b.x - a.x) * t, 5.75 - 2 * t * (1 - t), a.z + (b.z - a.z) * t); garis.push(a.x, 4.86, a.z, b.x, 4.86, b.z); };
          for (let i = 1; i < titik.length; i++) {
            const t = titik[i], c = Math.floor(t.z / CELL) * MAP + Math.floor(t.x / CELL);
            jarak += Math.hypot(t.x - titik[i - 1].x, t.z - titik[i - 1].z);
            const lengkung = akhir ? Math.abs(t.h - akhir.h) > 0.22 : false;
            if (!(jarak >= 32 || lengkung || i === titik.length - 1)) continue;
            const x = t.x + Math.cos(t.h) * luar * 2.15, z = t.z - Math.sin(t.h) * luar * 2.15;
            if (!milik.has(c) && !road[c]) {
              B.balok('aluminium', x, z, t.h, 0.2, 0.2, 0, 6.3);
              B.balok('aluminium', t.x + Math.cos(t.h) * luar, t.z - Math.sin(t.h) * luar, t.h, 2.3, 0.09, 5.7, 5.8);
            }
            if (akhir) gantung(akhir, t);
            akhir = t; jarak = 0;
          }
        }
      }
      // batas ujung rel
      if (!j.poros.loop) for (const s of [0.5, j.poros.L - 0.5]) for (const rel of ['kiri', 'kanan'] as const) {
        const t = j.poros.di(s, j.geser(rel, s), { x: 0, z: 0, h: 0 });
        A.balok('plastik_merah', t.x, t.z, t.h, 2.1, 0.35, y0 + 0.5, y0 + 0.95, true); for (const o of [-0.7, 0.7]) A.balok('baja_hitam', t.x + Math.cos(t.h) * o, t.z - Math.sin(t.h) * o, t.h, 0.2, 0.5, y0, y0 + 0.6);
      }
      j.line.cells.forEach((c, k) => {
        if (milik.has(c)) return;
        const [cx, cz] = pusatPetak(c), { s, d } = j.poros.dekat(cx, cz), p = j.poros.di(s, 0, { x: 0, z: 0, h: 0 }), arms = roadArms(road, c), air = terrain[c] === TERRAIN.air;
        const lurus = d < 0.3, sumbu = Math.abs(Math.sin(p.h)) > 0.7 ? 1 : 0;
        if (krl) {
          if (air) {
            A.balok('beton_halus', p.x, p.z, p.h, 9, CELL + 0.1, -0.9, -0.03, true);
            for (const o of [-4.4, 4.4]) A.balok('beton_halus', p.x + Math.cos(p.h) * o, p.z - Math.sin(p.h) * o, p.h, 0.2, CELL + 0.1, -0.05, 0.9);
            if (k % 2 === 0) A.balok('beton_ekspos', p.x, p.z, p.h, 6, 1.2, -6, -0.9);
          }
          if (road[c]) perlintasan(j, c, arms);
          return;
        }
        // gelagar di bawah kedua dek dan kepala tiang
        A.balok('beton_halus', p.x, p.z, p.h, 3.4, lurus ? CELL + 0.05 : 11, DEK - 1.35, DEK - 0.6, true);
        const y1 = DEK - 1.35, bawah = air ? -6 : -0.1, dua = (o: number) => { for (const q of [-o, o]) A.balok('beton_halus', p.x + Math.cos(p.h) * q, p.z - Math.sin(p.h) * q, p.h, 1, 1, bawah, y1 - 0.8); A.balok('beton_halus', p.x, p.z, p.h, o * 2 + 1.4, 1.3, y1 - 0.9, y1, true); };
        if (rail[c] & RAIL.krl) return;                                       // rel kereta di bawahnya: bentang bebas
        if (!road[c]) { A.balok('beton_halus', p.x, p.z, p.h, 1.5, 1.5, bawah, y1 - 0.8); A.balok('beton_halus', p.x, p.z, p.h, 5.4, 1.5, y1 - 0.8, y1, true); return; }
        const sejajar = lurus && (sumbu ? (arms & 5) === 0 : (arms & 10) === 0);
        if (!sejajar) return;                                                 // jalan melintang atau persimpangan: bentang bebas
        if (road[c] === ROAD.raya) { A.balok('beton_halus', p.x, p.z, p.h, 1.1, 1.8, ROAD_Y, y1 - 0.8); A.balok('beton_halus', p.x, p.z, p.h, 5.4, 1.5, y1 - 0.8, y1, true); } else dua(5.5);
      });
    }
    /** pelat di antara rel, tanjakan aspal di kedua sisi, dan palang */
    function perlintasan(j: Jalur, c: number, arms: number): void {
      const [cx, cz] = pusatPetak(c), sumbu = (arms & 5) !== 0 ? 0 : 1, half = ROAD_SIZE[road[c] as 1 | 2 | 3].half, D = DIRS[sumbu], h = sumbu ? Math.PI / 2 : 0;
      const W = half * 2 + (road[c] > 1 ? 3 : 0.4), P = (o: number, t: number, y: number) => [cx + Math.cos(h) * o + Math.sin(h) * t, y, cz - Math.sin(h) * o + Math.cos(h) * t];
      const s = j.poros.dekat(cx, cz).s, dekat = j.poros.di(s, 0, { x: 0, z: 0, h: 0 }), arah = Math.sin(dekat.h - h) > 0 ? -1 : 1;
      // tepi rel dalam ukuran t (searah jalan): pelat berhenti di alur roda
      const rel = [j.geser('kiri', s) * arah, j.geser('kanan', s) * arah].sort((a, b) => a - b), tepi = [-4.6, ...rel.flatMap((r) => [r - SPOOR - 0.09, r - SPOOR + 0.12, r + SPOOR - 0.12, r + SPOOR + 0.09]), 4.6];
      for (let i = 0; i + 1 < tepi.length; i += 2) A.quad('beton_ekspos', P(-W / 2, tepi[i + 1], PELAT), P(W / 2, tepi[i + 1], PELAT), P(W / 2, tepi[i], PELAT), P(-W / 2, tepi[i], PELAT));
      for (const t of [-1, 1]) {
        const a = [P(-W / 2, 4.6 * t, PELAT), P(W / 2, 4.6 * t, PELAT), P(W / 2, 7.6 * t, ROAD_Y + 0.012), P(-W / 2, 7.6 * t, ROAD_Y + 0.012)];
        if (t > 0) A.quad('aspal', a[3], a[2], a[1], a[0]); else A.quad('aspal', a[0], a[1], a[2], a[3]);
        A.quad('cat_putih', ...(t > 0 ? [P(-half + 0.2, 7.5, ROAD_Y + 0.05), P(half - 0.2, 7.5, ROAD_Y + 0.05), P(half - 0.2, 7.15, ROAD_Y + 0.085), P(-half + 0.2, 7.15, ROAD_Y + 0.085)] : [P(-half + 0.2, -7.15, ROAD_Y + 0.085), P(half - 0.2, -7.15, ROAD_Y + 0.085), P(half - 0.2, -7.5, ROAD_Y + 0.05), P(-half + 0.2, -7.5, ROAD_Y + 0.05)]) as [number[], number[], number[], number[]]);
        // palang di kiri kendaraan yang datang: arah datang = -t * D
        const kx = -t * DIRS[sumbu ? 1 : 0][0], kz = -t * D[1], lx = kz, lz = -kx, r = half + 0.55;
        palang.push({ cell: c, x: cx + D[0] * t * 6.1 + lx * r, z: cz + D[1] * t * 6.1 + lz * r, h: Math.atan2(-kx, -kz), panjang: half * 2 + 0.4 });
      }
    }
    buang(badan); buang(rinci); buang(kabel);
    badan = pasang(A.lebur(atlas), 'rel_badan', true); rinci = pasang(B.lebur(atlas), 'rel_rinci', false); kabel = null;
    if (garis.length) { kabel = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(garis, 3)), kawat); kabel.name = 'kabel_rel'; kabel.matrixAutoUpdate = false; kabel.raycast = () => {}; root.add(kabel); }
    for (const m of [tiang, lengan]) if (m) { m.removeFromParent(); m.dispose(); }
    tiang = lengan = null; sudut = new Float32Array(palang.length).fill(1.45);
    if (palang.length) {
      [tiang, lengan] = [tiangGeo, lenganGeo].map((g, i) => { const m = new THREE.InstancedMesh(g, gerak, palang.length); m.name = i ? 'palang_lengan' : 'palang_tiang'; m.castShadow = true; m.frustumCulled = false; m.raycast = () => {}; root.add(m); return m; });
      palang.forEach((p, i) => { o3.position.set(p.x, 0, p.z); o3.rotation.set(0, p.h, 0); o3.scale.setScalar(1); o3.updateMatrix(); tiang!.setMatrixAt(i, o3.matrix); });
      putar(new Set(palang.keys()));
    }
    const baru = new Set<number>(jalur.flatMap((j) => (j.line.stops.length > 1 ? j.line.stops.map((q) => q.id) : [])));
    const beda = baru.size !== linked.size || [...baru].some((id) => !linked.has(id));
    linked = baru;
    if (beda) onLinks();
  }
  function putar(yang: Set<number>): void {
    for (const i of yang) { const p = palang[i]; o3.position.set(p.x, 1.02, p.z); o3.rotation.set(0, p.h, 0); o3.rotateZ(sudut[i]); o3.scale.set(p.panjang, 1, 1); o3.updateMatrix(); lengan!.setMatrixAt(i, o3.matrix); }
    lengan!.instanceMatrix.needsUpdate = true;
  }
  const ubah = new Set<number>();
  return {
    root,
    get jalur() { return jalur; }, get versi() { return versi; }, get palang() { return palang; }, get linked() { return linked; },
    changed() { kotor = true; },
    update(dt, camera, tutup) {
      if (kotor) bangun();
      const dekat = camera.y < 230;
      if (rinci) rinci.visible = dekat;
      if (kabel) kabel.visible = dekat;
      ubah.clear();
      palang.forEach((p, i) => { const goal = tutup(p.cell) ? 0.02 : 1.45, d = goal - sudut[i]; if (Math.abs(d) < 1e-3) return; sudut[i] += Math.sign(d) * Math.min(Math.abs(d), dt * 0.75); ubah.add(i); });
      if (ubah.size) putar(ubah);
    },
    triangles: () => [badan, rinci].reduce((s, m) => s + (m?.visible ? (m.geometry.index?.count ?? 0) / 3 : 0), 0),
    dispose() { buang(badan); buang(rinci); buang(kabel); for (const m of [tiang, lengan]) m?.dispose(); tiangGeo.dispose(); lenganGeo.dispose(); kawat.dispose(); root.removeFromParent(); },
  };
}
export const isStation = (b: Pick<Building, 'model'> | undefined): boolean => !!b && stationKind(b.model) !== undefined;
