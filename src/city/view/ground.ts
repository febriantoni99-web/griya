/**
 * Tanah kota: potongan 16x16 petak berisi rumput, tepi sungai, bukit, dan jalan dalam satu mesh; air satu mesh; cakrawala satu mesh.
 * Isi zona, jalan tanah, marka, dan zebra cross dibaca shader dari tekstur 80x80 petak, jadi mengubah zona tidak membangun ulang mesh.
 * Koordinat dalam meter kota (grup induknya yang digeser ke dunia).
 */
import * as THREE from 'three';
import { applyWetness } from '../../engine/weather';
import { CELL, HOME, MAP, REGION, REGIONS, ROAD, TERRAIN, cellIndex, inMap, type Building, type CitySim, type Grid } from '../types';
import type { CityAtlasCore } from './atlas';
import { DIRS, GROUND_Y, LandBuffer, ROAD_SIZE, SURF, WATER_Y, buildFootbridge, buildPaved, inHome, roadAt, roadMask } from './roads';

const SIZE = MAP * CELL, REACH = 1500, PAD = 10, RIVER = 15;

/* ---------------------------------------------------------------- derau dan bentuk tanah (murni) */

const hash = (x: number, z: number, s: number): number => {
  let n = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(s, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
export function noise(x: number, z: number, seed = 1): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, seed), b = hash(ix + 1, iz, seed), c = hash(ix, iz + 1, seed), d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
}

/** Tinggi tanah di mana pun, termasuk di luar peta: tanah rata, palung sungai, atau bukit. */
export class Terrain {
  private readonly memo = new Map<number, number>();
  constructor(readonly grid: Grid, readonly seed = 7) {}
  /** jenis petak; di luar peta semuanya bukit kecuali terusan sungai */
  type(x: number, z: number): number {
    if (inMap(x, z)) return inHome(x, z) ? TERRAIN.darat : this.grid.terrain[cellIndex(x, z)];
    // sungai berbelok di balik bukit lalu berakhir, supaya tidak tampak sebagai jalur lurus sampai cakrawala
    const ox = Math.max(-x, x - MAP + 1, 0), oz = Math.max(-z, z - MAP + 1, 0), out = Math.max(ox, oz);
    if (out > RIVER || (ox && oz)) return TERRAIN.bukit;
    const along = oz ? x : z, bend = Math.round((out * out) / 12), from = along < MAP / 2 ? along + bend : along - bend;
    if (from < 0 || from >= MAP || from < MAP / 2 !== along < MAP / 2) return TERRAIN.bukit;
    return this.grid.terrain[oz ? cellIndex(from, z < 0 ? 0 : MAP - 1) : cellIndex(x < 0 ? 0 : MAP - 1, from)] === TERRAIN.air ? TERRAIN.air : TERRAIN.bukit;
  }
  /** jarak petak (Chebyshev) dari petak bukit ke petak bukan bukit, termasuk pinggiran di luar peta; paling jauh PAD */
  private rings: Uint8Array | null = null;
  private ring(cx: number, cz: number): number {
    const W = MAP + 2 * PAD;
    if (!this.rings) {
      const d = (this.rings = new Uint8Array(W * W).fill(PAD));
      for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (this.type(x - PAD, z - PAD) !== TERRAIN.bukit) d[z * W + x] = 0;
      const relax = (i: number, x: number, z: number, s: number) => {
        let v = d[i];
        if (x > 0) v = Math.min(v, d[i - 1] + 1);
        if (x < W - 1) v = Math.min(v, d[i + 1] + 1);
        const o = i - s * W;
        if (s > 0 ? z > 0 : z < W - 1) { v = Math.min(v, d[o] + 1); if (x > 0) v = Math.min(v, d[o - 1] + 1); if (x < W - 1) v = Math.min(v, d[o + 1] + 1); }
        d[i] = v;
      };
      for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) relax(z * W + x, x, z, 1);
      for (let z = W - 1; z >= 0; z--) for (let x = W - 1; x >= 0; x--) relax(z * W + x, x, z, -1);
    }
    return cx < -PAD || cz < -PAD || cx >= MAP + PAD || cz >= MAP + PAD ? PAD : this.rings[(cz + PAD) * W + cx + PAD];
  }
  /** jarak (m) dari titik di dalam petak jenis `t` ke petak terdekat yang jenisnya berbeda */
  private distance(x: number, z: number, t: number): number {
    const water = t === TERRAIN.air, cx = Math.min(MAP + 200, Math.floor(x / CELL)), cz = Math.floor(z / CELL);
    // titik di garis petak bisa jatuh ke petak sebelahnya: mulai satu cincin lebih dekat
    const from = water ? 0 : Math.max(0, this.ring(cx, cz) - 1), max = water ? 1 : PAD - 1;
    let best = max * CELL;
    for (let r = from; r <= max && (r - 1) * CELL < best; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx += Math.abs(dz) === r || !r ? 1 : 2 * r) {
      const x0 = (cx + dx) * CELL, z0 = (cz + dz) * CELL, ax = Math.max(x0 - x, 0, x - x0 - CELL), az = Math.max(z0 - z, 0, z - z0 - CELL), d = Math.sqrt(ax * ax + az * az);
      if (d < best && (water ? this.type(cx + dx, cz + dz) !== TERRAIN.air : this.type(cx + dx, cz + dz) !== TERRAIN.bukit)) best = d;
    }
    return best;
  }
  height(x: number, z: number, t = this.type(Math.floor(x / CELL), Math.floor(z / CELL))): number {
    if (t === TERRAIN.air) {
      const d = this.distance(x, z, t), w = d + (noise(x / 9, z / 9, 5) - 0.5) * 2.4 * Math.min(1, d / 3);
      return GROUND_Y - Math.min(1, Math.max(0, w / 7)) * 4.6;
    }
    if (t !== TERRAIN.bukit) return GROUND_Y;
    const key = Math.round(x) * 8192 + Math.round(z), known = this.memo.get(key);
    if (known !== undefined) return known;
    const out = Math.max(0, -x, x - SIZE, -z, z - SIZE), d = this.distance(x, z, t), rise = 1 - Math.exp(-(d * d) / (d + 14) / 62);
    const h = GROUND_Y + rise * (7 + 40 * noise(x / 150, z / 150, 11) ** 1.4 + 13 * noise(x / 52, z / 52, 12) + 3 * noise(x / 17, z / 17, 13) + Math.min(out, 900) * (0.05 + 0.09 * noise(x / 380, z / 380, 14)));
    this.memo.set(key, h);
    return h;
  }
  normal(x: number, z: number): [number, number, number] {
    const e = 4, dx = (this.height(x - e, z) - this.height(x + e, z)) / (2 * e), dz = (this.height(x, z - e) - this.height(x, z + e)) / (2 * e), l = Math.hypot(dx, 1, dz);
    return [dx / l, 1 / l, dz / l];
  }
}

/* ---------------------------------------------------------------- isi tekstur petak (murni) */

export const COVER = { rumput: 0, halaman: 1, paving: 2, beton: 3, ladang: 4, lahan: 5 } as const;
const ZONE_COVER = [COVER.rumput, COVER.halaman, COVER.paving, COVER.paving, COVER.paving, COVER.beton, COVER.ladang];
/** R = penutup tanah, G = jenis jalan + arah * 4, B = arah ke jalan beraspal + arah selebar jalan raya * 16, A = dimiliki. */
export function encodeCells(g: Grid, regions: readonly boolean[], occupied: Uint8Array, out: Uint8Array): Uint8Array {
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    const i = cellIndex(x, z), o = i * 4, kind = roadAt(g, x, z), mask = kind ? roadMask(g, x, z) : 0;
    let arms = 0;
    if (kind >= ROAD.aspal) for (let k = 0; k < 4; k++) if (mask & (1 << k)) {
      const n = roadAt(g, x + DIRS[k][0], z + DIRS[k][1]);
      if (n >= ROAD.aspal) arms |= 1 << k;
      if (n === ROAD.raya && kind === ROAD.raya) arms |= 16 << k;
    }
    const zone = g.zone[i];
    out[o] = zone === 6 ? COVER.ladang : occupied[i] ? ZONE_COVER[zone] || COVER.paving : zone ? COVER.lahan : COVER.rumput;
    out[o + 1] = kind | (mask << 2);
    out[o + 2] = arms;
    out[o + 3] = regions[Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION)] ? 255 : 0;
  }
  return out;
}
export function occupancy(buildings: Iterable<Building>, out: Uint8Array = new Uint8Array(MAP * MAP)): Uint8Array {
  out.fill(0);
  for (const b of buildings) for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (inMap(x, z)) out[cellIndex(x, z)] = 1;
  return out;
}

/* ---------------------------------------------------------------- geometri (murni) */

/** Satu potongan 16x16 petak. */
export function buildChunk(t: Terrain, cx: number, cz: number): THREE.BufferGeometry {
  const b = new LandBuffer(), g = t.grid;
  /** petak bergelombang dengan sisi n x n; normal dihitung dari bentuk tanah */
  const wavy = (x: number, z: number, n: number, type: number) => {
    b.at(x, z).surf(SURF.bukit);
    const s = CELL / n, v: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const px = x * CELL + i * s, pz = z * CELL + j * s;
      v.push(b.vert(px, t.height(px, pz, type), pz, ...t.normal(px, pz)));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = v[j * (n + 1) + i], c = v[j * (n + 1) + i + 1], d = v[(j + 1) * (n + 1) + i], e = v[(j + 1) * (n + 1) + i + 1]; b.tri(a, d, e); b.tri(a, e, c); }
  };
  for (let z = cz * REGION; z < (cz + 1) * REGION; z++) for (let x = cx * REGION; x < (cx + 1) * REGION; x++) {
    if (inHome(x, z)) continue;
    const kind = roadAt(g, x, z), type = t.type(x, z);
    if (type === TERRAIN.air) {
      let shore = false;
      for (let k = 0; k < 9 && !shore; k++) shore = t.type(x + (k % 3) - 1, z + Math.floor(k / 3) - 1) !== TERRAIN.air;
      if (shore) wavy(x, z, 4, type);
      if (kind >= ROAD.aspal) buildPaved(b, g, x, z); else if (kind) buildFootbridge(b, g, x, z);
    } else if (kind >= ROAD.aspal) buildPaved(b, g, x, z);
    else if (type === TERRAIN.bukit && !kind) wavy(x, z, 2, type);
    else b.at(x, z).surf(SURF.tanah).rect(x * CELL, z * CELL, (x + 1) * CELL, (z + 1) * CELL, GROUND_Y);
  }
  return b.build();
}

/** Normal titik dari rata-rata segitiga di sekitarnya. */
function smooth(b: LandBuffer): void {
  const p = b.pos, n = new Float32Array(p.length);
  for (let k = 0; k < b.idx.length; k += 3) {
    const [i, j, l] = [b.idx[k] * 3, b.idx[k + 1] * 3, b.idx[k + 2] * 3], ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], wx = p[l] - p[i], wy = p[l + 1] - p[i + 1], wz = p[l + 2] - p[i + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    for (const q of [i, j, l]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
  }
  for (let i = 0; i < p.length / 3; i++) { const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) b.nor[i * 4 + c] = Math.round((n[i * 3 + c] / l) * 127); }
}

/** Cakrawala: perbukitan di luar peta, dan dinding kecil yang menutup celah di batas kampung asal. */
export function buildHorizon(t: Terrain): THREE.BufferGeometry {
  const b = new LandBuffer().surf(SURF.bukit), far = [0, ...Array.from({ length: RIVER + 1 }, (_, i) => (i + 1) * CELL), 340, 470, 660, 920, 1200, REACH], line: number[] = [];
  for (let i = far.length - 1; i > 0; i--) line.push(-far[i]);
  for (let i = 0; i <= SIZE; i += 8) line.push(i);
  for (let i = 1; i < far.length; i++) line.push(SIZE + far[i]);
  const outside = (a: number, c: number, d: number, e: number) => c <= 0 || a >= SIZE || e <= 0 || d >= SIZE;
  const vert = (x: number, z: number, type: number) => {
    b.at(Math.min(MAP - 1, Math.max(0, Math.floor(x / CELL))), Math.min(MAP - 1, Math.max(0, Math.floor(z / CELL))));
    return b.vert(x, t.height(x, z, type), z);
  };
  const cache = new Map<number, number>();
  for (let j = 0; j + 1 < line.length; j++) for (let i = 0; i + 1 < line.length; i++) {
    if (!outside(line[i], line[i + 1], line[j], line[j + 1])) continue;
    const type = t.type(Math.floor((line[i] + line[i + 1]) / 2 / CELL), Math.floor((line[j] + line[j + 1]) / 2 / CELL)), wet = type === TERRAIN.air ? 1 : 0;
    const at = (p: number, q: number) => { const k = (q * line.length + p) * 2 + wet; let v = cache.get(k); if (v === undefined) cache.set(k, (v = vert(line[p], line[q], type))); return v; };
    const a = at(i, j), c = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
    b.tri(a, d, e); b.tri(a, e, c);
  }
  smooth(b);
  const x0 = HOME.x0 * CELL, x1 = (HOME.x1 + 1) * CELL, z0 = HOME.z0 * CELL, z1 = (HOME.z1 + 1) * CELL, y = -0.8;
  b.at(HOME.x0 - 1, HOME.z0 - 1).surf(SURF.beton);
  b.quad([[x0, y, z0], [x1, y, z0], [x1, GROUND_Y, z0], [x0, GROUND_Y, z0]], [0, 0, 1]);
  b.quad([[x1, y, z1], [x0, y, z1], [x0, GROUND_Y, z1], [x1, GROUND_Y, z1]], [0, 0, -1]);
  const r0 = (HOME.road + 0.5) * CELL - 2.8, r1 = r0 + 5.6;                    // jalan depan kavling dibiarkan menerus
  for (const [a, c, top] of [[z0, r0, GROUND_Y], [r0, r1, -0.125], [r1, z1, GROUND_Y]]) {
    b.quad([[x0, y, c], [x0, y, a], [x0, top, a], [x0, top, c]], [1, 0, 0]);
    b.quad([[x1, y, a], [x1, y, c], [x1, top, c], [x1, top, a]], [-1, 0, 0]);
  }
  return b.build();
}

export function buildWater(t: Terrain): THREE.BufferGeometry | null {
  const b = new LandBuffer();
  for (let z = -RIVER; z < MAP + RIVER; z++) for (let x = -RIVER; x < MAP + RIVER; x++) {
    if (t.type(x, z) !== TERRAIN.air) continue;
    let e = x;
    while (e + 1 < MAP + RIVER && t.type(e + 1, z) === TERRAIN.air) e++;
    b.rect(x * CELL, z * CELL, (e + 1) * CELL, (z + 1) * CELL, WATER_Y);
    x = e;
  }
  return b.idx.length ? b.build() : null;
}

/* ---------------------------------------------------------------- tekstur dan shader */

/** Derau ubin: R besar, G halus, BA turunan R untuk riak air. */
function noiseTexture(): THREE.DataTexture {
  const n = 256, h = new Float32Array(n * n), f = new Float32Array(n * n), data = new Uint8Array(n * n * 4);
  const tile = (u: number, w: number, cells: number, s: number) => {
    const x = u * cells, y = w * cells, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, a = fx * fx * (3 - 2 * fx), c = fy * fy * (3 - 2 * fy), k = (i: number, j: number) => hash(i % cells, j % cells, s);
    return k(ix, iy) * (1 - a) * (1 - c) + k(ix + 1, iy) * a * (1 - c) + k(ix, iy + 1) * (1 - a) * c + k(ix + 1, iy + 1) * a * c;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, w = y / n;
    h[y * n + x] = tile(u, w, 6, 1) * 0.5 + tile(u, w, 13, 2) * 0.28 + tile(u, w, 29, 3) * 0.14 + tile(u, w, 61, 4) * 0.08;
    f[y * n + x] = tile(u, w, 17, 5) * 0.4 + tile(u, w, 37, 6) * 0.33 + tile(u, w, 83, 7) * 0.27;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    data.set([h[i] * 255, f[i] * 255, 127.5 + Math.max(-1, Math.min(1, dx * 9)) * 127, 127.5 + Math.max(-1, Math.min(1, dy * 9)) * 127], i * 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const glf = (n: number) => n.toFixed(3);
const LAND_VERT_PARS = /* glsl */`
attribute vec4 petak;
flat varying vec3 vPetak;
varying vec3 vTanah;
varying float vTegak;`;
const LAND_FRAG_PARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uPeta;
uniform sampler2D uPetak, uDerau;
uniform float uLapis[8];
uniform vec4 uRumah;
uniform float uRedup, uGelap;
flat varying vec3 vPetak;
varying vec3 vTanah;
varying float vTegak;
// Turunan dihitung sekali di luar percabangan, sehingga cabang shader benar-benar dilewati GPU dan bukan dijalankan semuanya.
vec2 gX, gY, gW;
vec3 ubin( int k, vec2 uv, float s ) { return textureGrad( uPeta, vec3( uv * s, uLapis[ k ] ), gX * s, gY * s ).rgb; }
/** garis selebar 2 * hw di t = 0, dengan tepi halus dan tetap redup saat lebih kecil dari satu piksel */
float garis( float t, float hw, float w ) { return clamp( ( hw - abs( t ) ) / w + 0.5, 0.0, 1.0 ) * min( 1.0, 2.4 * hw / w ); }
float putus( float s, float period, float on, float w ) { float k = abs( fract( s / period ) - 0.5 ) * period; return mix( clamp( ( on * 0.5 - k ) / w + 0.5, 0.0, 1.0 ), on / period, smoothstep( period * 0.3, period, w ) ); }
vec2 arah( int i ) { return i == 0 ? vec2( 0.0, 1.0 ) : i == 1 ? vec2( 1.0, 0.0 ) : i == 2 ? vec2( 0.0, -1.0 ) : vec2( -1.0, 0.0 ); }

float marka( vec2 p, vec2 xz, int kind, int mask, int arms ) {
  float h = kind == 3 ? ${glf(ROAD_SIZE[3].half)} : ${glf(ROAD_SIZE[2].half)};
  int n = ( mask & 1 ) + ( ( mask >> 1 ) & 1 ) + ( ( mask >> 2 ) & 1 ) + ( ( mask >> 3 ) & 1 );
  float hasil = 0.0, s = 0.0, t = 0.0, k = 1.0, wt = gW.x, ws = gW.y;
  if ( mask == 5 || mask == 1 || mask == 4 ) { s = xz.y; t = p.x; if ( n == 1 ) k = step( 0.0, mask == 1 ? p.y : -p.y ); }
  else if ( mask == 10 || mask == 2 || mask == 8 ) { s = xz.x; t = p.y; wt = gW.y; ws = gW.x; if ( n == 1 ) k = step( 0.0, mask == 2 ? p.x : -p.x ); }
  else if ( n == 2 ) {
    vec2 c = vec2( 0.0 );
    for ( int i = 0; i < 4; i ++ ) if ( ( ( mask >> i ) & 1 ) == 1 ) c += arah( i ) * 8.0;
    vec2 q = p - c;
    wt = ws = max( gW.x, gW.y );
    t = length( q ) - 8.0; s = atan( abs( q.y ), abs( q.x ) ) * 8.0;
  } else {
    k = 0.0;                                                    // persimpangan: hanya zebra cross
    for ( int i = 0; i < 4; i ++ ) if ( ( ( arms >> i ) & 1 ) == 1 ) {
      vec2 d = arah( i ); float along = dot( p, d ), across = dot( p, d.yx ), a = ( ( arms >> ( 4 + i ) ) & 1 ) == 1 ? ${glf(ROAD_SIZE[3].half)} : ${glf(ROAD_SIZE[2].half)};
      hasil = max( hasil, 0.9 * garis( along - 6.75, 0.8, dot( gW, abs( d ) ) ) * step( abs( across ), a - 0.25 ) * putus( across, 1.0, 0.5, dot( gW, abs( d.yx ) ) ) );
    }
  }
  if ( kind == 3 ) {
    t = abs( t );
    hasil = max( hasil, k * max( garis( t - 3.5, 0.07, wt ) * putus( s, 8.0, 3.0, ws ), max( garis( t - 1.0, 0.05, wt ), garis( t - h + 0.22, 0.06, wt ) ) * 0.85 ) );
  } else hasil = max( hasil, k * max( garis( t, 0.06, wt ) * putus( s, 16.0 / 3.0, 2.5, ws ), garis( abs( t ) - h + 0.24, 0.05, wt ) * 0.7 ) );
  return hasil;
}

vec3 rumput( vec2 xz, float jauh, vec4 besar, vec4 halus ) {
  vec3 a = ubin( 0, xz, 0.5 ), b = textureGrad( uPeta, vec3( xz.yx * 0.093, uLapis[ 0 ] ), gX.yx * 0.093, gY.yx * 0.093 ).rgb;
  a *= mix( 1.0, clamp( b.g * 3.85, 0.55, 1.6 ), 0.45 * jauh );
  vec3 tint = mix( vec3( 1.08, 0.96, 1.06 ), vec3( 0.88, 0.91, 1.16 ), smoothstep( 0.30, 0.68, besar.r ) ) * mix( 0.92, 1.08, halus.r );
  return a * mix( vec3( 1.0 ), tint, jauh );
}`;

const LAND_COLOR = /* glsl */`
float kasar = 0.96;
{
  vec2 xz = vTanah.xz, uvw = vTegak > 0.5 ? xz : vec2( xz.x + xz.y, vTanah.y );
  int jenis = int( vPetak.x + 0.5 );
  gX = dFdx( uvw ); gY = dFdy( uvw ); gW = max( abs( gX ) + abs( gY ), 1e-4 );
  vec4 d = texelFetch( uPetak, ivec2( vPetak.yz + 0.5 ), 0 ) * 255.0;
  int tutup = int( d.r + 0.5 ), g = int( d.g + 0.5 ), arms = int( d.b + 0.5 ), kind = g & 3, mask = g >> 2;
  vec2 p = xz - ( vPetak.yz + 0.5 ) * ${glf(CELL)};
  vec4 besar = texture( uDerau, xz / 260.0 ), halus = texture( uDerau, xz / 41.0 + 0.37 );
  vec2 q = max( uRumah.xy - xz, xz - uRumah.zw );
  float jauh = smoothstep( 0.0, 26.0, length( max( q, 0.0 ) ) );                     // menyatu dengan rumput kampung asal di batasnya
  vec3 c;
  if ( jenis == ${SURF.tanah} ) {
    c = rumput( xz, jauh, besar, halus );
    vec3 bumi = ubin( 1, xz, 0.5 ) * mix( 0.9, 1.35, halus.r );
    c = mix( c, bumi, smoothstep( 0.60, 0.74, halus.g * 0.6 + besar.r * 0.45 ) * 0.2 * jauh );
    if ( kind == 0 ) {
      vec2 e = abs( p );
      float tepi = 8.0 - max( e.x, e.y );
      if ( tutup == ${COVER.halaman} ) c = mix( c, bumi, smoothstep( 0.42, 0.62, halus.g + 0.12 ) * 0.35 );
      else if ( tutup == ${COVER.paving} ) { c = ubin( 2, xz, 0.8333 ) * mix( 0.85, 1.1, halus.r ); kasar = 0.85; }
      else if ( tutup == ${COVER.beton} ) { c = ubin( 3, xz, 0.4167 ) * mix( 0.62, 0.95, halus.g ); kasar = 0.85; }
      else if ( tutup == ${COVER.lahan} ) c = mix( c, bumi, smoothstep( 0.30, 0.60, halus.g ) * 0.36 * smoothstep( 0.0, 1.4, tepi ) );
      else if ( tutup == ${COVER.ladang} ) {
        float h = fract( sin( dot( floor( vPetak.yz * 0.5 ), vec2( 12.99, 78.23 ) ) ) * 43758.5 ), s = h < 0.5 ? xz.x : xz.y;
        float baris = putus( s, 1.6, 0.95, h < 0.5 ? gW.x : gW.y ), pinggir = smoothstep( 0.4, 1.0, tepi );
        vec3 daun = mix( vec3( 0.13, 0.27, 0.045 ), vec3( 0.42, 0.40, 0.08 ), smoothstep( 0.45, 0.8, h ) ) * mix( 0.75, 1.25, halus.g );
        c = mix( bumi, mix( mix( bumi * 0.75, daun, 0.35 ), daun, baris * 0.85 ), pinggir );
      }
    } else if ( kind == 1 ) {
      float t = mask == 0 ? length( p ) : 99.0;
      for ( int i = 0; i < 4; i ++ ) if ( ( ( mask >> i ) & 1 ) == 1 ) { vec2 a = arah( i ); t = min( t, dot( p, a ) > 0.0 ? abs( dot( p, a.yx ) ) : length( p ) ); }
      float tepi = ${glf(ROAD_SIZE[1].half)} + ( halus.g - 0.5 ) * 1.5;
      vec3 jalur = bumi * vec3( 1.14, 1.22, 1.26 ) * ( 1.0 - 0.24 * ( 1.0 - smoothstep( 0.16, 0.5, abs( t - 0.95 ) ) ) );
      jalur = mix( jalur, c, 0.5 * ( 1.0 - smoothstep( 0.12, 0.5, t + ( halus.r - 0.5 ) * 0.5 ) ) );
      c = mix( jalur, c, smoothstep( tepi - 0.5, tepi + 0.35, t ) );
    }
  } else if ( jenis == ${SURF.bukit} ) {
    float landai = max( smoothstep( 0.55, 0.80, normalize( vNormalTanah ).y ), 1.0 - smoothstep( -0.1, 0.4, vTanah.y ) );
    c = mix( ubin( 1, xz, 0.4 ) * vec3( 0.80, 0.98, 0.95 ), rumput( xz, 1.0, besar, halus ) * mix( vec3( 1.0 ), vec3( 0.58, 0.72, 0.52 ), smoothstep( 1.0, 9.0, vTanah.y ) ), landai );
    vec3 lumpur = ubin( 1, xz, 0.4 ) * mix( vec3( 1.55, 1.75, 1.75 ), vec3( 0.62, 0.74, 0.70 ), smoothstep( -1.3, -2.4, vTanah.y ) );
    c = mix( c, lumpur, smoothstep( -1.25, -1.75, vTanah.y + ( halus.g - 0.5 ) * 0.8 ) );
  } else if ( jenis == ${SURF.aspal} ) {
    c = ubin( 4, xz, 0.3333 ) * mix( 0.85, 1.25, halus.r ) * mix( 0.93, 1.08, step( 0.5, halus.g ) * besar.r );
    float m = kind >= 2 ? marka( p, xz, kind, mask, arms ) : 0.0;
    c = mix( c, vec3( 0.76, 0.74, 0.69 ), m * mix( 0.72, 0.95, halus.g ) );
    kasar = 0.92;
  } else if ( jenis == ${SURF.kanstin} ) { c = ubin( 3, uvw, 0.4167 ); kasar = 0.7; }
  else if ( jenis == ${SURF.trotoar} ) { c = ubin( 2, xz, 0.8333 ) * mix( 0.92, 1.06, halus.r ); kasar = 0.85; }
  else if ( jenis == ${SURF.kayu} ) c = ubin( 5, uvw, 0.8333 );
  else if ( jenis == ${SURF.beton} ) c = ubin( 6, uvw, 0.4167 ) * mix( 0.7, 1.0, smoothstep( -2.6, 0.0, vTanah.y ) );
  else c = ubin( 0, xz, 0.5 ) * vec3( 0.72, 0.95, 0.68 );
  if ( d.a < 128.0 && uGelap > 0.0 ) { float k = uGelap * ( 1.0 - smoothstep( 1.0, 9.0, vTanah.y ) ); c = mix( c, vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ), 0.45 * k ) * ( 1.0 - 0.24 * k ); }
  if ( uRedup > 0.0 ) c = mix( c, vec3( 0.12 + 0.6 * dot( c, vec3( 0.3, 0.6, 0.1 ) ) ), uRedup );
  diffuseColor.rgb = c;
}`;

const WATER_FRAG = /* glsl */`
{
  vec2 xz = vAir;
  float s = texture( uAir, xz / ${glf(SIZE)} ).r;
  float dalam = smoothstep( 0.5, 1.0, s );
  float buih = texture( uDerau, xz / 23.0 + uDetik * vec2( 0.004, 0.003 ) ).g;
  diffuseColor.rgb = mix( vec3( 0.115, 0.150, 0.098 ), vec3( 0.020, 0.072, 0.082 ), dalam ) * mix( 0.85, 1.2, texture( uDerau, xz / 190.0 ).r );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.45, 0.40 ), smoothstep( 0.52, 0.68, buih ) * ( 1.0 - smoothstep( 0.60, 0.74, s ) ) * 0.4 );
}`;
const WATER_NORMAL = /* glsl */`
{
  vec2 a = texture( uDerau, vAir / 31.0 + uDetik * vec2( 0.011, 0.006 ) ).ba - 0.5, b = texture( uDerau, vAir.yx / 13.0 - uDetik * vec2( 0.013, 0.017 ) ).ba - 0.5;
  vec2 r = ( a * 0.55 + b.yx * 0.35 ) / ( 1.0 + length( vViewPosition ) * 0.004 );
  normal = normalize( mat3( viewMatrix ) * vec3( r.x, 1.0, r.y ) );
}`;

export interface CityGround {
  readonly root: THREE.Group;
  terrain: Terrain;
  /** bangun ulang semuanya (kota lain) */
  reset(): void;
  /** potongan yang jalannya berubah; mengembalikan nomor potongan yang dibangun ulang */
  roadsChanged(): number[];
  /** zona, wilayah, atau tapak bangunan berubah */
  cellsChanged(): void;
  setDim(unowned: number): void;
  update(dt: number): void;
  triangles(): number;
  dispose(): void;
}

export function createCityGround(sim: CitySim, atlas: CityAtlasCore): CityGround {
  const root = new THREE.Group();
  root.name = 'tanah_kota';
  const data = new Uint8Array(MAP * MAP * 4), cells = new THREE.DataTexture(data, MAP, MAP), airData = new Uint8Array(MAP * MAP), air = new THREE.DataTexture(airData, MAP, MAP, THREE.RedFormat);
  air.magFilter = air.minFilter = THREE.LinearFilter; air.unpackAlignment = 1;
  const derau = noiseTexture(), occupied = new Uint8Array(MAP * MAP);
  const uniforms = {
    uPeta: atlas.uniforms.uPeta, uRedup: atlas.uniforms.uRedup, uPetak: { value: cells }, uDerau: { value: derau }, uAir: { value: air }, uDetik: { value: 0 }, uGelap: { value: 0 },
    uLapis: { value: ['rumput', 'tanah', 'paving', 'beton_halus', 'aspal', 'dek_kayu', 'beton_ekspos', 'rumput'].map((m) => atlas.layer(m)) },
    uRumah: { value: new THREE.Vector4(HOME.x0 * CELL, HOME.z0 * CELL, (HOME.x1 + 1) * CELL, (HOME.z1 + 1) * CELL) },
  };
  const land = new THREE.MeshStandardMaterial({ name: 'tanah_kota', roughness: 1 });
  land.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LAND_VERT_PARS}\nvarying vec3 vNormalTanah;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position; vTanah = position; vPetak = petak.xyz; vTegak = abs( normal.y ); vNormalTanah = normal.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNormalTanah;\n${LAND_FRAG_PARS}`).replace('#include <map_fragment>', LAND_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kasar;');
  };
  land.customProgramCacheKey = () => 'tanah_kota';
  applyWetness(land, 0.8);
  const water = new THREE.MeshStandardMaterial({ name: 'air_kota', roughness: 0.09, metalness: 0 });
  water.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAir;').replace('#include <begin_vertex>', 'vec3 transformed = position; vAir = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAir;\nuniform sampler2D uDerau, uAir;\nuniform float uDetik;')
      .replace('#include <map_fragment>', WATER_FRAG).replace('#include <normal_fragment_maps>', WATER_NORMAL);
  };
  water.customProgramCacheKey = () => 'air_kota';

  const N = MAP / REGION, chunks: (THREE.Mesh | null)[] = Array(N * N).fill(null), dirty = new Set<number>();
  let roads = new Uint8Array(0), horizon: THREE.Mesh | null = null, sea: THREE.Mesh | null = null, cellsDirty = true;
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
    const o = new THREE.Mesh(g, m);
    o.name = name; o.receiveShadow = true; o.matrixAutoUpdate = false; o.raycast = () => {};
    root.add(o);
    return o;
  };
  const drop = (m: THREE.Mesh | null) => { if (m) { m.geometry.dispose(); m.removeFromParent(); } };
  const build = (i: number) => { drop(chunks[i]); chunks[i] = mesh(buildChunk(api.terrain, i % N, Math.floor(i / N)), land, `tanah_${i}`); };
  const encode = () => { cellsDirty = false; encodeCells(sim.state.grid, sim.state.regions, occupancy(sim.state.buildings.values(), occupied), data); cells.needsUpdate = true; };

  const api: CityGround = {
    root, terrain: new Terrain(sim.state.grid, sim.state.seed),
    reset() {
      api.terrain = new Terrain(sim.state.grid, sim.state.seed);
      for (let i = 0; i < airData.length; i++) airData[i] = sim.state.grid.terrain[i] === TERRAIN.air ? 255 : 0;
      air.needsUpdate = true;
      roads = sim.state.grid.road.slice();
      dirty.clear();
      for (let i = 0; i < N * N; i++) build(i);
      drop(horizon); horizon = mesh(buildHorizon(api.terrain), land, 'cakrawala');
      drop(sea); const w = buildWater(api.terrain); sea = w ? mesh(w, water, 'air_kota') : null;
      encode();
    },
    roadsChanged() {
      const now = sim.state.grid.road;
      for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) if (now[cellIndex(x, z)] !== roads[cellIndex(x, z)]) {
        // bentuk tetangga (dan median dua petak di sebelahnya) ikut berubah
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (inMap(x + dx, z + dz)) dirty.add(Math.floor((z + dz) / REGION) * N + Math.floor((x + dx) / REGION));
      }
      roads = now.slice();
      cellsDirty = true;
      return [...dirty];
    },
    cellsChanged() { cellsDirty = true; },
    setDim(k) { uniforms.uGelap.value = k; },
    update(dt) {
      uniforms.uDetik.value = (uniforms.uDetik.value + dt) % 10000;
      for (const i of dirty) build(i);
      dirty.clear();
      if (cellsDirty) encode();
    },
    triangles: () => root.children.reduce((s, o) => s + ((o as THREE.Mesh).geometry.index?.count ?? 0) / 3, 0),
    dispose() {
      for (const o of [...root.children]) drop(o as THREE.Mesh);
      land.dispose(); water.dispose(); cells.dispose(); air.dispose(); derau.dispose();
      root.removeFromParent();
    },
  };
  return api;
}
