/**
 * Bentuk jalan kota per petak. Badan jalan satu bidang di ROAD_Y; marka, jalan tanah, dan zebra cross dilukis shader tanah (ground.ts),
 * sedangkan kanstin, trotoar, dan bahu berupa geometri. Semua koordinat dalam meter kota.
 *
 * Arah lengan 0 = +Z, 1 = +X, 2 = -Z, 3 = -X (sama dengan rot bangunan); bit i pada mask = ada jalan di arah i.
 */
import * as THREE from 'three';
import { STREET } from '../../engine/neighborhood';
import { CELL, HOME, MAP, RAIL, ROAD, TERRAIN, cellIndex, inMap, type Era, type Grid, type RoadKind } from '../types';

export const ROAD_Y = -0.12, GROUND_Y = -0.02, WATER_Y = -2.2;
const H = CELL / 2, KERB = STREET.kerb, WALK = STREET.walk;
export const HOME_HALF = STREET.road / 2;
/** Ukuran jalan per jenis (meter dari sumbu). `lane` = pusat lajur, dipakai lalu lintas; kendaraan berjalan di kiri. */
export const ROAD_SIZE: Record<RoadKind, { half: number; median: number; lanes: number[]; walk: number }> = {
  1: { half: 2.5, median: 0, lanes: [1.1], walk: 3 },
  2: { half: 3.1, median: 0, lanes: [1.55], walk: 3.1 + KERB + WALK / 2 },
  3: { half: 6.2, median: 0.8, lanes: [2.15, 4.85], walk: 6.2 + KERB + WALK / 2 },
};
export const DIRS: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];

export const inHome = (x: number, z: number): boolean => x >= HOME.x0 && x <= HOME.x1 && z >= HOME.z0 && z <= HOME.z1;
/** Jenis jalan pada petak; jalan kampung asal dihitung aspal. */
export const roadAt = (g: Grid, x: number, z: number): number => (!inMap(x, z) ? 0 : inHome(x, z) ? (z === HOME.road ? ROAD.aspal : 0) : g.road[cellIndex(x, z)]);
export function roadMask(g: Grid, x: number, z: number): number {
  let m = 0;
  for (let i = 0; i < 4; i++) {
    const nx = x + DIRS[i][0], nz = z + DIRS[i][1];
    if (roadAt(g, nx, nz) && !(inHome(nx, nz) && DIRS[i][1])) m |= 1 << i;        // jalan kampung asal hanya bisa dimasuki dari ujungnya
  }
  return m;
}

export type RoadShape = 'pulau' | 'buntu' | 'lurus' | 'tikungan' | 'pertigaan' | 'perempatan';
export function roadShape(mask: number): { shape: RoadShape; rot: number } {
  const on = [0, 1, 2, 3].filter((i) => mask & (1 << i));
  switch (on.length) {
    case 0: return { shape: 'pulau', rot: 0 };
    case 1: return { shape: 'buntu', rot: on[0] };
    case 2: return on[1] - on[0] === 2 ? { shape: 'lurus', rot: on[0] } : { shape: 'tikungan', rot: on[0] === 0 && on[1] === 3 ? 3 : on[0] };
    case 3: return { shape: 'pertigaan', rot: ([0, 1, 2, 3].find((i) => !(mask & (1 << i)))! + 2) % 4 };
    default: return { shape: 'perempatan', rot: 0 };
  }
}
/** Setengah lebar jalan pada sisi petak menuju arah i; kedua petak yang bertemu selalu mendapat angka yang sama. */
export function edgeHalf(g: Grid, x: number, z: number, i: number): number {
  const nx = x + DIRS[i][0], nz = z + DIRS[i][1], a = roadAt(g, x, z), b = roadAt(g, nx, nz);
  if (inHome(nx, nz) || inHome(x, z)) return HOME_HALF;
  return Math.min(ROAD_SIZE[(a || 1) as RoadKind].half, ROAD_SIZE[(b || 1) as RoadKind].half);
}

/* ---------------------------------------------------------------- penampung geometri tanah */

/** Jenis permukaan untuk shader tanah. */
export const SURF = { tanah: 0, aspal: 1, kanstin: 2, trotoar: 3, bukit: 4, kayu: 5, beton: 6, taman: 7 } as const;

/** Mesh tanah satu potongan: position, normal (i8), dan petak (u8: jenis permukaan, x, z). */
export class LandBuffer {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly cell: number[] = [];
  readonly idx: number[] = [];
  private kind = 0;
  private cx = 0;
  private cz = 0;
  at(x: number, z: number): this { this.cx = x; this.cz = z; return this; }
  surf(kind: number): this { this.kind = kind; return this; }
  vert(x: number, y: number, z: number, nx = 0, ny = 1, nz = 0): number {
    this.pos.push(x, y, z);
    this.nor.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127), 0);
    this.cell.push(this.kind, this.cx, this.cz, 0);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  /** empat titik berlawanan jarum jam dari depan */
  quad(p: readonly (readonly [number, number, number])[], n: readonly [number, number, number]): this {
    const [a, b, c, d] = p.map((q) => this.vert(q[0], q[1], q[2], n[0], n[1], n[2]));
    this.idx.push(a, b, c, a, c, d);
    return this;
  }
  rect(x0: number, z0: number, x1: number, z1: number, y: number): this {
    return x1 - x0 < 1e-3 || z1 - z0 < 1e-3 ? this : this.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0]);
  }
  /** balok; tanpa sisi bawah kecuali diminta */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, under = false): this {
    this.rect(x0, z0, x1, z1, y1);
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
    if (under) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('petak', new THREE.BufferAttribute(new Uint8Array(this.cell), 4));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    if (n) { g.computeBoundingBox(); g.computeBoundingSphere(); }
    return g;
  }
}

/* ---------------------------------------------------------------- tepi jalan */

type P2 = [number, number];
/** Tepi badan jalan di satu kuadran, kerangka (u = arah lengan a, v = arah lengan berikutnya), dari lengan a ke lengan b. */
export interface Edge { pts: P2[]; nor: P2[]; quadrant: number }

function finish(pts: P2[], first: P2, last: P2): { pts: P2[]; nor: P2[] } {
  const keep = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-3);
  const nor = keep.map((_, i): P2 => {
    if (i === 0) return first;
    if (i === keep.length - 1) return last;
    const a = keep[i - 1], b = keep[i], c = keep[i + 1];
    // daerah yang ditinggikan berada di kanan arah tempuh dalam kerangka (u, v)
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n1: P2 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1], n2: P2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2];
    const x = n1[0] + n2[0], y = n1[1] + n2[1], k = 2 / Math.max(0.6, x * x + y * y);
    return [x * k, y * k];
  });
  return { pts: keep, nor };
}
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/**
 * Tepi jalan untuk keempat kuadran. `own` = setengah lebar petak ini, `edge[i]` = setengah lebar di sisi arah i.
 * Pada tikungan, kuadran luar disatukan menjadi satu busur (dikembalikan sebagai kuadran lengan a dengan titik di luar 0..8).
 */
export function roadEdges(mask: number, own: number, edge: readonly number[], curved = true): { inner: Edge[]; bend: Edge | null } {
  const inner: Edge[] = [], { shape: real, rot } = roadShape(mask), shape = !curved && real === 'tikungan' ? null : real;
  for (let q = 0; q < 4; q++) {
    const a = !!(mask & (1 << q)), b = !!(mask & (1 << ((q + 1) % 4))), ea = edge[q], eb = edge[(q + 1) % 4];
    const U: P2 = [1, 0], V: P2 = [0, 1];
    if (shape === 'tikungan' && q !== rot) continue;
    if (shape === 'tikungan') {
      const r = H - own;
      inner.push({ quadrant: q, ...finish([[H, ea], ...arc(H, H, r, -Math.PI / 2, -Math.PI, 8), [eb, H]], V, U) });
    } else if (a && b) {
      const r = Math.max(1.6, Math.min(2.6, H - Math.max(ea, eb) - 0.3));
      inner.push({ quadrant: q, ...finish([[H, ea], ...arc(eb + r, ea + r, r, -Math.PI / 2, -Math.PI, 5), [eb, H]], V, U) });
    } else if (a) inner.push({ quadrant: q, ...finish(Math.abs(ea - own) < 0.01 ? [[H, own], [0, own]] : [[H, ea], [H - 1, ea], [H * 0.35, own], [0, own]], V, V) });
    else if (b) inner.push({ quadrant: q, ...finish(Math.abs(eb - own) < 0.01 ? [[own, 0], [own, H]] : [[own, 0], [own, H * 0.35], [eb, H - 1], [eb, H]], U, U) });
    else inner.push({ quadrant: q, pts: arc(0, 0, own, 0, Math.PI / 2, 6), nor: arc(0, 0, 1, 0, Math.PI / 2, 6) });
  }
  if (shape !== 'tikungan') return { inner, bend: null };
  const ea = edge[rot], eb = edge[(rot + 1) % 4], pts: P2[] = [[-eb, H], ...arc(H, H, H + own, Math.PI, Math.PI * 1.5, 14), [H, -ea]];
  const f = finish(pts, [-1, 0], [0, -1]);
  return { inner, bend: { quadrant: rot, pts: f.pts, nor: f.nor } };
}

/** Lebar kanstin + trotoar yang masih muat di belakang tepi. */
const BACK = KERB + WALK;

/** Bangun satu petak jalan beraspal (aspal atau raya), termasuk jembatan bila di atas air. */
export function buildPaved(b: LandBuffer, g: Grid, x: number, z: number): void {
  const kind = roadAt(g, x, z) as RoadKind, mask = roadMask(g, x, z), own = ROAD_SIZE[kind].half, edge = [0, 1, 2, 3].map((i) => edgeHalf(g, x, z, i));
  const cx = (x + 0.5) * CELL, cz = (z + 0.5) * CELL, bridge = g.terrain[cellIndex(x, z)] === TERRAIN.air;
  b.at(x, z);
  /** kerangka kuadran -> meter kota */
  const map = (q: number, u: number, v: number): P2 => { const [ax, az] = DIRS[q], [bx, bz] = DIRS[(q + 1) % 4]; return [cx + ax * u + bx * v, cz + az * u + bz * v]; };
  const { inner, bend } = roadEdges(mask, own, edge, !bridge);

  if (!bridge) b.surf(SURF.aspal).rect(cx - H, cz - H, cx + H, cz + H, ROAD_Y);
  else {
    const w = own + BACK;
    b.surf(SURF.aspal).rect(cx - w, cz - w, cx + w, cz + w, ROAD_Y);
    for (let i = 0; i < 4; i++) if (mask & (1 << i)) {
      const h = edge[i] + BACK, [p0, p1] = [map(i, w, -h), map(i, H, h)];
      b.rect(Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1]), ROAD_Y);
    }
  }

  const strip = (e: Edge, d0: number, d1: number, y0: number, y1: number, flip: boolean) => {
    // pita antara dua geseran; y0 = y1 mendatar, selain itu tegak pada d0
    for (let i = 0; i + 1 < e.pts.length; i++) {
      const at = (k: number, d: number) => map(e.quadrant, e.pts[k][0] + e.nor[k][0] * d, e.pts[k][1] + e.nor[k][1] * d);
      const n0 = map(e.quadrant, e.nor[i][0], e.nor[i][1]), n1 = map(e.quadrant, e.nor[i + 1][0], e.nor[i + 1][1]);
      let v: number[];
      if (d0 !== d1) {
        const [p, q, r, s] = [at(i, d0), at(i + 1, d0), at(i + 1, d1), at(i, d1)];
        v = [b.vert(p[0], y1, p[1]), b.vert(q[0], y1, q[1]), b.vert(r[0], y1, r[1]), b.vert(s[0], y1, s[1])];
      } else {
        const s = flip ? 1 : -1, [p, q] = [at(i, d0), at(i + 1, d0)], a: P2 = [(n0[0] - cx) * s, (n0[1] - cz) * s], c: P2 = [(n1[0] - cx) * s, (n1[1] - cz) * s];
        const la = Math.hypot(...a) || 1, lc = Math.hypot(...c) || 1;
        v = [b.vert(p[0], y0, p[1], a[0] / la, 0, a[1] / la), b.vert(q[0], y0, q[1], c[0] / lc, 0, c[1] / lc), b.vert(q[0], y1, q[1], c[0] / lc, 0, c[1] / lc), b.vert(p[0], y1, p[1], a[0] / la, 0, a[1] / la)];
      }
      face(b, v[0], v[1], v[2]); face(b, v[0], v[2], v[3]);
    }
  };
  for (const e of bend ? [...inner, bend] : inner) {
    b.surf(SURF.kanstin);
    strip(e, 0, 0, ROAD_Y, 0.02, false);
    strip(e, 0, KERB, 0, 0.02, false);
    b.surf(SURF.trotoar);
    strip(e, KERB, BACK, 0, 0, false);
    if (bridge) {
      b.surf(SURF.beton);
      strip(e, BACK, BACK, 0, 0.95, false);
      strip(e, BACK, BACK + 0.25, 0, 0.95, false);
      strip(e, BACK + 0.25, BACK + 0.25, -1, 0.95, true);
    } else {
      // bahu: dari belakang trotoar sampai batas petak
      const rim = e.pts.map((p, i): P2 => [p[0] + e.nor[i][0] * BACK, p[1] + e.nor[i][1] * BACK]);
      const [first, last] = [e.pts[0], e.pts[e.pts.length - 1]], both = Math.abs(first[0]) > H - 0.01 && Math.abs(last[1]) > H - 0.01;
      const close: P2[] = e === bend ? [[H, -H], [-H, -H], [-H, H]] : both ? [[H, H]] : Math.abs(first[0]) > H - 0.01 ? [[0, H], [H, H]] : Math.abs(last[1]) > H - 0.01 ? [[H, H], [H, 0]] : [[0, H], [H, H], [H, 0]];
      polygon(b.surf(SURF.tanah), [...rim, ...close].map(([u, v]) => map(e.quadrant, u, v)), GROUND_Y);
    }
  }

  const shape = roadShape(mask).shape;
  if (kind === ROAD.raya && shape === 'lurus') {
    // median berkanstin; ujungnya menyempit bila bertemu jalan yang lebih kecil atau persimpangan
    const i = mask & 1 ? 0 : 1, m = ROAD_SIZE[3].median, open = (d: number) => { const nx = x + DIRS[d][0], nz = z + DIRS[d][1]; return roadAt(g, nx, nz) === ROAD.raya && roadShape(roadMask(g, nx, nz)).shape === 'lurus'; };
    const u0 = open((i + 2) % 4) ? -H : -H + 1.2, u1 = open(i) ? H : H - 1.2, p = map(i, u0, -m), q = map(i, u1, m);
    const [x0, x1, z0, z1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])];
    b.surf(SURF.kanstin).box(x0, ROAD_Y, z0, x1, 0.05, z1);
    b.surf(SURF.taman).rect(x0 + (DIRS[i][0] ? 0 : KERB), z0 + (DIRS[i][0] ? KERB : 0), x1 - (DIRS[i][0] ? 0 : KERB), z1 - (DIRS[i][0] ? KERB : 0), 0.09);
  }
  // pertemuan dengan jalan tanah yang permukaannya lebih tinggi
  for (let i = 0; i < 4; i++) if (mask & (1 << i) && roadAt(g, x + DIRS[i][0], z + DIRS[i][1]) === ROAD.tanah) {
    const [p, q, r, s] = [map(i, H - 1.6, -edge[i]), map(i, H - 1.6, edge[i]), map(i, H, edge[i]), map(i, H, -edge[i])];
    b.surf(SURF.aspal);
    const v = [b.vert(p[0], ROAD_Y + 0.004, p[1]), b.vert(q[0], ROAD_Y + 0.004, q[1]), b.vert(r[0], GROUND_Y, r[1]), b.vert(s[0], GROUND_Y, s[1])];
    face(b, v[0], v[1], v[2]); face(b, v[0], v[2], v[3]);
  }
  if (bridge) {
    b.surf(SURF.beton);
    const w = own + BACK;
    b.box(cx - 0.7, -6, cz - 0.7, cx + 0.7, -1, cz + 0.7);
    if (mask & 5) b.box(cx - w, -1.5, cz - 0.6, cx + w, -1, cz + 0.6, true); else b.box(cx - 0.6, -1.5, cz - w, cx + 0.6, -1, cz + w, true);
    for (const k of [-1, 1]) if (mask & 5) b.box(cx + k * w * 0.72 - 0.4, -6, cz - 0.4, cx + k * w * 0.72 + 0.4, -1.4, cz + 0.4); else b.box(cx - 0.4, -6, cz + k * w * 0.72 - 0.4, cx + 0.4, -1.4, cz + k * w * 0.72 + 0.4);
  }
}

/** Jembatan kayu untuk jalan tanah di atas air. */
export function buildFootbridge(b: LandBuffer, g: Grid, x: number, z: number): void {
  const mask = roadMask(g, x, z), cx = (x + 0.5) * CELL, cz = (z + 0.5) * CELL, w = ROAD_SIZE[1].half;
  b.at(x, z).surf(SURF.kayu);
  const along = mask & 5 || !mask;                      // arah Z
  const run = (x0: number, z0: number, x1: number, z1: number) => b.box(x0, -0.35, z0, x1, GROUND_Y, z1, true);
  if (along) run(cx - w, cz - H, cx + w, cz + H); else run(cx - H, cz - w, cx + H, cz + w);
  if (along && mask & 2) run(cx + w, cz - w, cx + H, cz + w);
  if (along && mask & 8) run(cx - H, cz - w, cx - w, cz + w);
  for (const s of [-1, 1]) {
    const side = along ? (s > 0 ? 2 : 8) : s > 0 ? 1 : 4, open = !!(mask & side);
    for (const y of [0.5, 0.92]) for (const [a, c] of open ? [[-H, -w], [w, H]] : [[-H, H]]) {
      if (along) b.box(cx + s * w - 0.05, y, cz + a, cx + s * w + 0.05, y + 0.1, cz + c, true); else b.box(cx + a, y, cz + s * w - 0.05, cx + c, y + 0.1, cz + s * w + 0.05, true);
    }
    for (const a of [-7.9, -4, 4, 7.9]) { const [px, pz] = along ? [cx + s * w, cz + a] : [cx + a, cz + s * w]; b.box(px - 0.1, a === -4 || a === 4 ? -5 : -0.4, pz - 0.1, px + 0.1, 1.05, pz + 0.1); }
  }
}

/** Segitiga yang selalu menghadap searah normal titiknya. */
function face(b: LandBuffer, i: number, j: number, k: number): void {
  const p = b.pos, ux = p[j * 3] - p[i * 3], uy = p[j * 3 + 1] - p[i * 3 + 1], uz = p[j * 3 + 2] - p[i * 3 + 2], wx = p[k * 3] - p[i * 3], wy = p[k * 3 + 1] - p[i * 3 + 1], wz = p[k * 3 + 2] - p[i * 3 + 2];
  const d = (uy * wz - uz * wy) * b.nor[i * 4] + (uz * wx - ux * wz) * b.nor[i * 4 + 1] + (ux * wy - uy * wx) * b.nor[i * 4 + 2];
  if (d >= 0) b.tri(i, j, k); else b.tri(i, k, j);
}
function polygon(b: LandBuffer, pts: P2[], y: number): void {
  const ring = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; });
  if (ring.length < 3) return;
  const v = ring.map(([x, z]) => b.vert(x, y, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) face(b, v[i], v[j], v[k]);
}

/* ---------------------------------------------------------------- perlengkapan jalan */

/** jarak pusat halte dari sumbu jalan */
export const haltePos = (kind: number): number => (kind === ROAD.raya ? 7.2 : 6.4);
/** kedalaman halte di jalan raya dibanding ukuran aslinya */
export const HALTE_PIPIH = 0.6;
export type StreetProp = 'lampu_lalin' | 'lampu_lama' | 'lampu_led' | 'pohon_jalan' | 'pohon_median' | 'tiang_listrik' | 'halte' | 'halte_raya';
export interface StreetSpot { prop: StreetProp; x: number; z: number; rot: number; h: number }
/** Lampu, pohon, dan tiang listrik satu petak jalan, menurut jenis jalan dan era. Murni dan deterministik. */
export function streetProps(g: Grid, x: number, z: number, era: Era): StreetSpot[] {
  const kind = roadAt(g, x, z) as RoadKind | 0, out: StreetSpot[] = [];
  if (!kind || inHome(x, z)) return out;
  const mask = roadMask(g, x, z), { shape, rot } = roadShape(mask), bridge = g.terrain[cellIndex(x, z)] === TERRAIN.air, size = ROAD_SIZE[kind];
  const cx = (x + 0.5) * CELL, cz = (z + 0.5) * CELL;
  const straight = shape === 'lurus' || shape === 'buntu', axis = straight ? rot % 2 : 0;                 // 0 = sepanjang Z, 1 = sepanjang X
  const put = (prop: StreetProp, s: number, t: number, turn: number, h = GROUND_Y) => out.push({ prop, x: cx + (axis ? s : t), z: cz + (axis ? t : s), rot: turn, h });
  /** hadap dari sisi t menuju sumbu jalan */
  const facing = (t: number) => (axis ? (t > 0 ? Math.PI : 0) : t > 0 ? -Math.PI / 2 : Math.PI / 2);
  const rail = g.rail[cellIndex(x, z)];
  if (rail & RAIL.krl) return out;                                            // perlintasan kereta
  if (rail & RAIL.halte && straight) {
    // punggung halte di batas petak; di jalan raya halte lebih pipih supaya muat di trotoar
    const raya = kind === ROAD.raya, t = haltePos(kind);
    for (const s of [-1, 1]) out.push({ prop: raya ? 'halte_raya' : 'halte', x: cx + (axis ? 0 : t * s), z: cz + (axis ? t * s : 0), rot: facing(s), h: 0 });
  }
  const layang = !!(rail & RAIL.mrt), halte = !!(rail & RAIL.halte);
  const step = axis ? x : z, line = axis ? z : x, paved = kind !== ROAD.tanah, side = line % 2 ? 1 : -1;
  if (straight && paved) {
    const t = size.half + KERB + 0.3, lamp: StreetProp = era >= 2 || kind === ROAD.raya ? 'lampu_led' : 'lampu_lama';
    if (kind === ROAD.raya) { if (!halte && !layang) { put(lamp, 0, t, facing(1), 0); put(lamp, 0, -t, facing(-1), 0); } else for (const s of [-1, 1]) if (!layang || Math.abs(size.half) > 5) put(lamp, 6.6, t * s, facing(s), 0); }
    else if (!layang && (era >= 2 || step % 2 === 0)) { const s = (step >> (era >= 2 ? 0 : 1)) % 2 ? 1 : -1; put(lamp, halte ? 6.6 : 0, t * s, facing(s), 0); }
  } else if (straight && era >= 1 && step % 3 === 0) put('lampu_lama', 2, (size.half + 0.6) * -side, facing(-side));
  if (era >= 2 && paved && (shape === 'perempatan' || (shape === 'pertigaan' && kind === ROAD.raya))) for (let i = 0; i < 4; i++) {
    // di sudut kiri tiap lengan beraspal, menghadap kendaraan yang datang
    const [ax, az] = DIRS[i], h = edgeHalf(g, x, z, i) + 0.55;
    if (mask & (1 << i) && roadAt(g, x + ax, z + az) >= ROAD.aspal) out.push({ prop: 'lampu_lalin', x: cx + ax * 7.75 + az * -h, z: cz + az * 7.75 + ax * h, rot: Math.atan2(ax, az), h: 0 });
  }
  if (bridge || layang) return out;
  if (straight && kind === ROAD.raya && shape === 'lurus') for (const s of [-5.3, 0, 5.3]) put('pohon_median', s, 0, (step * 2.4 + s) % 6.28, 0.09);
  if (straight && !halte && kind === ROAD.aspal && era >= 1) {
    const t = size.half + BACK + 0.85;
    for (const s of [-1, 1]) if ((step + (s > 0 ? 1 : 0)) % 2 === 0 || era >= 3) put('pohon_jalan', 4.6 * s, t * (era <= 2 ? -side : s), (step * 1.7 + s) % 6.28);
  }
  if (shape === 'lurus' && kind !== ROAD.raya && era <= 2 && !halte && step % 2 === 0) put('tiang_listrik', 5.5, (paved ? size.half + BACK + 0.5 : size.half + 1.1) * side, axis ? 0 : Math.PI / 2);
  return out;
}
/** Pasangan tiang listrik yang dihubungkan kabel, menurut petak lurus berurutan. */
export function poleSpans(g: Grid, x: number, z: number, era: Era): [StreetSpot, StreetSpot] | null {
  const a = streetProps(g, x, z, era).find((p) => p.prop === 'tiang_listrik');
  if (!a) return null;
  const axis = roadShape(roadMask(g, x, z)).rot % 2, nx = x + (axis ? 2 : 0), nz = z + (axis ? 0 : 2);
  if (nx >= MAP || nz >= MAP || !roadAt(g, x + (axis ? 1 : 0), z + (axis ? 0 : 1))) return null;
  const c = streetProps(g, nx, nz, era).find((p) => p.prop === 'tiang_listrik');
  return c && (axis ? Math.abs(c.z - a.z) : Math.abs(c.x - a.x)) < 2 ? [a, c] : null;
}
