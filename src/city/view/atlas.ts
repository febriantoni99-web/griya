/**
 * Satu material untuk seluruh kota. Peta warna semua material dikumpulkan dalam satu larik tekstur, sedangkan warna rata, kekasaran,
 * logam, dan jenis nyala disimpan per titik, sehingga bangunan apa pun bisa digambar bersama dalam satu BatchedMesh.
 *
 * Atribut geometri hasil bake() dan fuse(): position (f32 x3), normal (i8 x4), uv (f32 x2, sudah dibagi ukuran ubin),
 * warna (u8 x4: akar warna linear + kekasaran), kota (u8 x4: lapis, logam, jenis nyala, bendera). Selalu berindeks.
 *
 * Warna per instance (setColorAt) hanya mewarnai material cat_*. Pada BatchedMesh, alfa warna (Vector4) punya arti sendiri:
 *   1 = utuh, 2 + h = dipotong setinggi h meter (sedang dibangun), negatif = kusam (ditinggalkan).
 */
import * as THREE from 'three';
import { assetUrl, createLimiter } from '../../engine/assets';
import { applyWetness } from '../../engine/weather';
import type { AssetLibrary, Id, MaterialMeta } from '../../contracts';

export type MeshKind = 'batch' | 'static' | 'instance';
export interface CityAtlas {
  /** satu material untuk semua mesh kota; kind memisahkan catatan shader (lihat materialFor di instancing.ts) */
  material(kind: MeshKind): THREE.Material;
  /** geometri LOD0..n sebuah aset manifest, sudah dilebur (BufferGeometry berindeks, atribut seragam) */
  bake(asset: Id): Promise<THREE.BufferGeometry[]>;
  /** lebur potongan bermaterial id (UV meter, V ke atas) menjadi geometri beratribut sama */
  fuse(parts: { mat: Id; geometry: THREE.BufferGeometry }[]): THREE.BufferGeometry;
  setNight(k: number): void;         // 0..1
  dispose(): void;
}
/** Bagian dalam yang dipakai modul lain di src/city/view. */
export interface CityAtlasCore extends CityAtlas {
  readonly texture: THREE.DataArrayTexture;
  readonly uniforms: { uPeta: { value: THREE.Texture }; uMalam: { value: number }; uRedup: { value: number }; uJam: { value: number } };
  /** lapis tekstur sebuah material (dimuat bila belum); 0 = putih polos */
  layer(mat: Id): number;
  /** material bayangan yang ikut memotong bangunan setengah jadi */
  readonly depth: THREE.Material;
  /** selesai bila semua tekstur yang sudah diminta selesai atau gagal */
  settled(): Promise<void>;
}

export const LAYER_SIZE = 256;
const LAYERS = 56;
export const GLOW = { none: 0, window: 1, lamp: 2, screen: 3 } as const;
const TINTED = 1;

/** Material khusus kota yang tidak ada di manifest, dan pengganti kaca tembus pandang. */
const EXTRA: Record<Id, { color: string; roughness: number; metallic: number }> = {
  marka: { color: '#e6e3da', roughness: 0.8, metallic: 0 },
  marka_kuning: { color: '#e0b13c', roughness: 0.8, metallic: 0 },
  kaca_bening: { color: '#4d6470', roughness: 0.1, metallic: 0.45 },
  kaca_buram: { color: '#8ba0a6', roughness: 0.35, metallic: 0.2 },
  cermin: { color: '#93a4ab', roughness: 0.06, metallic: 0.8 },
  // atap logam dari udara: lapisan cat kusam, bukan cermin langit
  atap_spandek: { color: '#7d8a92', roughness: 0.68, metallic: 0.08 },
  air: { color: '#3f7f8c', roughness: 0.08, metallic: 0.1 },
  // tajuk pohon kota: badan tertutup, jadi tidak perlu dua sisi seperti daun_*
  rimbun_tua: { color: '#48702f', roughness: 0.9, metallic: 0 }, rimbun_muda: { color: '#6d8f3a', roughness: 0.9, metallic: 0 }, batang: { color: '#6a5441', roughness: 0.95, metallic: 0 }, batu_kota: { color: '#86827a', roughness: 0.95, metallic: 0 },
};

export interface Look { color: THREE.Color; roughness: number; metallic: number; tile: number; glow: number; tint: boolean; double: boolean; map?: string }
/** Sifat sebuah material di kota. Murni, tanpa memuat apa pun. */
export function lookOf(mat: Id, meta: MaterialMeta | undefined): Look {
  const id = mat.replace(/^M_/, ''), x = EXTRA[id], base = x ?? meta;
  // Logam mengilap memantulkan seluruh langit dan tampak cair dari jarak kota
  const metal = !x && (meta?.metallic ?? 0) > 0.3;
  const glow = id.startsWith('kaca') ? GLOW.window : id.startsWith('lampu') ? GLOW.lamp : id === 'layar' ? GLOW.screen : GLOW.none;
  return {
    color: new THREE.Color(base?.color ?? '#9a9a9a'), roughness: Math.max(base?.roughness ?? 0.8, metal ? 0.42 : 0), metallic: Math.min(base?.metallic ?? 0, metal ? 0.45 : 1), tile: meta?.tile || 1, glow,
    tint: id.startsWith('cat_'),
    // Kain dan daun dimodelkan sebagai permukaan tunggal: segitiganya digandakan agar seluruh kota tetap memakai satu sisi.
    double: !x && (meta?.category === 'kain' || (meta?.category === 'tanah' && meta.uses.includes('furniture'))),
    map: (x && id !== 'atap_spandek') || glow ? undefined : meta?.maps?.color,
  };
}

/* ---------------------------------------------------------------- geometri */

export interface FuseSource { geometry: THREE.BufferGeometry; look: Look; layer: number; matrix?: THREE.Matrix4;
  /** normal yang menyimpang jauh dari bidang segitiganya diganti normal bidang (sisa penyederhanaan LOD) */
  crease?: boolean }
const v = new THREE.Vector3(), nm = new THREE.Matrix3();

/** Lebur ke satu geometri beratribut seragam; titik kembar disatukan. */
export function fuseGeometry(list: FuseSource[]): THREE.BufferGeometry {
  let cap = 0;
  for (const { geometry: g, look } of list) cap += (g.index ? g.index.count : g.getAttribute('position').count) * (look.double ? 2 : 1);
  let pos = new Float32Array(cap * 3), nor = new Int8Array(cap * 4), uv = new Float32Array(cap * 2), col = new Uint8Array(cap * 4), dat = new Uint8Array(cap * 4);
  const idx = new Uint32Array(cap);
  let bits = 4;
  while (1 << bits < cap * 2) bits++;
  const table = new Int32Array(1 << bits), mask = (1 << bits) - 1; // 0 = kosong, selain itu titik + 1
  let n = 0, ni = 0;
  const put = (x: number, y: number, z: number, a: number, b: number, c: number, s: number, t: number, w: number[], d: number[]): number => {
    let h = Math.imul(Math.round(x * 500), 73856093) ^ Math.imul(Math.round(y * 500), 19349663) ^ Math.imul(Math.round(z * 500), 83492791)
      ^ Math.imul(a * 31 + b * 961 + c, 2654435) ^ Math.imul(Math.round(s * 400) * 7 + Math.round(t * 400), 40503) ^ (d[0] * 911);
    h ^= h >>> 15;
    for (let k = h & mask; ; k = (k + 1) & mask) {
      const i = table[k] - 1;
      if (i < 0) {
        table[k] = n + 1;
        pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
        nor[n * 4] = a; nor[n * 4 + 1] = b; nor[n * 4 + 2] = c;
        uv[n * 2] = s; uv[n * 2 + 1] = t;
        col.set(w, n * 4); dat.set(d, n * 4);
        return n++;
      }
      if (Math.abs(pos[i * 3] - x) < 1e-3 && Math.abs(pos[i * 3 + 1] - y) < 1e-3 && Math.abs(pos[i * 3 + 2] - z) < 1e-3 && nor[i * 4] === a && nor[i * 4 + 1] === b && nor[i * 4 + 2] === c
        && Math.abs(uv[i * 2] - s) < 1e-3 && Math.abs(uv[i * 2 + 1] - t) < 1e-3 && dat[i * 4] === d[0] && dat[i * 4 + 2] === d[2] && dat[i * 4 + 3] === d[3]
        && col[i * 4] === w[0] && col[i * 4 + 1] === w[1] && col[i * 4 + 2] === w[2] && col[i * 4 + 3] === w[3]) return i;
    }
  };
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), e0 = new THREE.Vector3(), fn = new THREE.Vector3();
  for (const { geometry: g, look, layer, matrix, crease } of list) {
    const P = g.getAttribute('position'), U = g.getAttribute('uv');
    if (!P) continue;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const N = g.getAttribute('normal'), total = g.index ? g.index.count : P.count, from = g.drawRange.start, to = Math.min(total, from + g.drawRange.count);
    if (matrix) nm.getNormalMatrix(matrix);
    const flip = !!matrix && matrix.determinant() < 0, q = (c: number) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, c))));
    const w = layer ? [255, 255, 255, Math.round(look.roughness * 255)] : [q(look.color.r), q(look.color.g), q(look.color.b), Math.round(look.roughness * 255)];
    const d = [layer, Math.round(look.metallic * 255), look.glow, look.tint ? TINTED : 0], seen = new Map<number, number>();
    const vertex = (i: number, back: boolean): number => {
      const key = back ? -i - 1 : i;
      v.fromBufferAttribute(N, i);
      if (matrix) v.applyMatrix3(nm);
      v.normalize();
      const bent = !!crease && v.dot(fn) < 0.9;
      let j = bent ? undefined : seen.get(key);
      if (j !== undefined) return j;
      if (bent) v.copy(fn);
      v.multiplyScalar(back ? -127 : 127);
      const a = Math.round(v.x), b = Math.round(v.y), c = Math.round(v.z);
      v.fromBufferAttribute(P, i);
      if (matrix) v.applyMatrix4(matrix);
      const s = (U ? U.getX(i) : Math.abs(a) > Math.abs(c) ? v.z : v.x) / look.tile, t = (U ? U.getY(i) : Math.abs(b) > 90 ? v.z : v.y) / look.tile;
      j = put(v.x, v.y, v.z, a, b, c, s, t, w, d);
      if (!bent) seen.set(key, j);
      return j;
    };
    for (let i = from; i + 2 < to; i += 3) {
      const at = (k: number) => (g.index ? g.index.getX(i + k) : i + k), [a, b, c] = flip ? [at(0), at(2), at(1)] : [at(0), at(1), at(2)];
      if (crease) {
        e0.fromBufferAttribute(P, a); fn.fromBufferAttribute(P, b); e1.subVectors(fn, e0); fn.fromBufferAttribute(P, c); e2.subVectors(fn, e0);
        fn.crossVectors(e1, e2);
        if (flip) fn.negate();
        if (matrix) fn.applyMatrix3(nm);
        fn.normalize();
      }
      const A = vertex(a, false), B = vertex(b, false), C = vertex(c, false);
      if (A === B || B === C || A === C) continue;
      idx[ni++] = A; idx[ni++] = B; idx[ni++] = C;
      if (look.double) { idx[ni++] = vertex(a, true); idx[ni++] = vertex(c, true); idx[ni++] = vertex(b, true); }
    }
  }
  pos = pos.slice(0, n * 3); nor = nor.slice(0, n * 4); uv = uv.slice(0, n * 2); col = col.slice(0, n * 4); dat = dat.slice(0, n * 4);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('warna', new THREE.BufferAttribute(col, 4, true));
  out.setAttribute('kota', new THREE.BufferAttribute(dat, 4));
  out.setIndex(new THREE.BufferAttribute(idx.slice(0, ni), 1));
  if (n) { out.computeBoundingBox(); out.computeBoundingSphere(); } else { out.boundingBox = new THREE.Box3(v.set(0, 0, 0).clone(), v.clone()); out.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01); }
  return out;
}

/* ---------------------------------------------------------------- shader */

/** Alfa warna batch: potongan tinggi dan keadaan kusam. */
export const instanceAlpha = (cut: number | null, dull: boolean): number => (dull ? -1 : 1) * (cut === null ? 1 : 2 + Math.max(0, cut));

const CUT = /* glsl */`
float kPotong = 1e5, kKusam = 0.0;
#ifdef USE_BATCHING_COLOR
{ float a = getBatchingColor( getIndirectIndex( gl_DrawID ) ).a; kKusam = a < 0.0 ? 1.0 : 0.0; a = abs( a ); if ( a > 1.5 ) kPotong = a - 2.0; }
#endif`;

const VERT_PARS = /* glsl */`
attribute vec4 warna, kota;
flat varying vec4 vKota;    // lapis, logam, nyala, warna dinding boleh diganti
flat varying vec3 vMuka;    // bibit acak per muka, kusam, sedang dibangun
varying vec4 vWarna;
varying vec2 vKotaUv;
varying vec4 vJendela;      // mendatar, tegak, jarak ke potongan, tinggi lokal
float kAcak( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1307 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x * 17.0 ); }`;

const VERT = /* glsl */`
vec3 transformed = vec3( position );
${CUT}
{
  vec3 seat = vec3( 0.0 );
  #ifdef USE_BATCHING
    seat = batchingMatrix[ 3 ].xyz;
  #elif defined( USE_INSTANCING )
    seat = instanceMatrix[ 3 ].xyz;
  #endif
  vec3 an = abs( normal.xyz );
  float axis = an.y > 0.8 ? 2.0 : an.x > an.z ? 1.0 : 0.0;
  vKota = vec4( kota.x, kota.y / 255.0, kota.z, mod( kota.w, 2.0 ) );
  vMuka = vec3( kAcak( seat.xz + axis * 7.0 + ( axis < 0.5 ? normal.z : normal.x ) * 3.0 ), kKusam, kPotong < 9e4 ? 1.0 : 0.0 );
  vWarna = vec4( warna.rgb * warna.rgb, warna.a );
  vKotaUv = uv;
  vJendela = vec4( axis > 0.5 && axis < 1.5 ? position.z : position.x, axis > 1.5 ? position.z : position.y, kPotong - position.y, position.y );
  transformed.y = min( transformed.y, kPotong );
}`;

const FRAG_PARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uPeta;
uniform float uMalam, uRedup, uJam;
flat varying vec4 vKota;
flat varying vec3 vMuka;
varying vec4 vWarna;
varying vec2 vKotaUv;
varying vec4 vJendela;
float kHash( vec2 p, float s ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) + s * 0.731 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }`;

const FRAG_COLOR = /* glsl */`
diffuseColor.rgb *= texture( uPeta, vec3( vKotaUv, vKota.x ) ).rgb * vWarna.rgb;
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
  if ( vKota.w > 0.5 ) diffuseColor.rgb *= vColor.rgb;
#endif
#ifdef USE_BATCHING
  diffuseColor.rgb *= mix( 0.8, 1.0, smoothstep( 0.0, 1.6, vJendela.w ) );   // debu di kaki dinding
#endif
float kBaru = 0.0;   // bagian yang masih berupa rangka beton
if ( vMuka.z > 0.5 ) {
  float top = vJendela.z;
  kBaru = 1.0 - smoothstep( 3.3, 3.5, top );
  vec3 beton = vec3( 0.40, 0.385, 0.355 );
  if ( top > 0.02 ) {
    float tiang = step( abs( fract( vJendela.x / 3.6 + 0.5 ) - 0.5 ), 0.055 );
    float balok = 1.0 - step( 0.35, mod( top, 3.4 ) );
    beton *= mix( 0.22, 1.0, max( tiang, balok ) );
  } else beton *= 0.97 + 0.05 * step( 0.5, fract( vJendela.x * 0.5 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, beton, kBaru );
}
if ( vMuka.y > 0.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 0.86, 0.8, 0.7 ), 0.75 ) * 0.62;
if ( uRedup > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.25 + 0.5 * dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), uRedup );`;

const FRAG_GLOW = /* glsl */`
if ( vKota.z > 0.5 && vMuka.y < 0.5 && kBaru < 0.5 ) {
  if ( vKota.z < 1.5 ) {
    if ( uMalam > 0.01 ) {
      vec2 cell = floor( vec2( vJendela.x / 1.6 + 0.31, ( vJendela.y - 0.05 ) / 3.2 ) );
      float h = kHash( cell, vMuka.x * 97.0 ), floorH = kHash( vec2( cell.y, 3.0 ), vMuka.x * 31.0 );
      float on = step( h, 0.26 + 0.34 * floorH ) * smoothstep( h * 0.7, h * 0.7 + 0.3, uMalam );
      float tone = fract( h * 57.3 );
      vec3 light = mix( vec3( 1.0, 0.58, 0.24 ), vec3( 0.72, 0.86, 1.0 ), step( 0.74, tone ) );
      totalEmissiveRadiance += light * on * ( 0.22 + 0.55 * fract( h * 91.7 ) ) * ( 0.7 + 0.4 * fract( ( vJendela.y - 0.05 ) / 3.2 ) );
    }
  } else if ( vKota.z < 2.5 ) totalEmissiveRadiance += vWarna.rgb * mix( 0.5, 3.2, uMalam );
  else {
    vec2 cell = floor( vJendela.xy * vec2( 0.8, 1.1 ) );
    float t = kHash( cell, floor( uJam * 0.25 + vMuka.x * 9.0 ) );
    totalEmissiveRadiance += ( 0.55 + 0.45 * cos( 6.283 * ( vMuka.x + t * 0.22 + vec3( 0.0, 0.33, 0.67 ) ) ) ) * mix( 0.45, 1.1, uMalam ) * ( 0.6 + 0.4 * t );
  }
}`;

function swap(src: string, chunk: string, by: string): string {
  const out = src.replace(chunk, by);
  if (out === src) console.warn(`Atlas kota: potongan shader ${chunk} tidak ditemukan`);
  return out;
}

/* ---------------------------------------------------------------- atlas */

/** Dekode gambar menjadi piksel 256x256 dengan baris pertama di bawah (V ke atas). */
async function pixels(url: string): Promise<Uint8ClampedArray> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const S = LAYER_SIZE, bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', resizeWidth: S, resizeHeight: S, resizeQuality: 'high' });
  const ctx = new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, S, S);
  bmp.close();
  return ctx.getImageData(0, 0, S, S).data;
}

export function createCityAtlas(assets: AssetLibrary): CityAtlasCore {
  const S = LAYER_SIZE, bytes = S * S * 4, data = new Uint8Array(bytes * LAYERS);
  const texture = new THREE.DataArrayTexture(data, S, S, LAYERS);
  texture.name = 'atlas_kota';
  texture.format = THREE.RGBAFormat;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  data.fill(255);
  texture.needsUpdate = true;

  const uniforms = { uPeta: { value: texture as THREE.Texture }, uMalam: { value: 0 }, uRedup: { value: 0 }, uJam: { value: 0 } };
  const looks = new Map<Id, Look>(), layers = new Map<Id, number>(), slot = createLimiter(4), pending = new Set<Promise<void>>();
  let used = 1, dead = false;

  const look = (mat: Id): Look => {
    let l = looks.get(mat);
    if (!l) looks.set(mat, (l = lookOf(mat, assets.materialMeta(mat.replace(/^M_/, '')))));
    return l;
  };
  /** Lapis langsung terisi warna rata; tekstur asli menyusul, dan bila gagal warna ratanya tetap dipakai. */
  function layer(mat: Id): number {
    const id = mat.replace(/^M_/, ''), known = layers.get(id);
    if (known !== undefined) return known;
    const l = look(id);
    if (!l.map || used >= LAYERS) { layers.set(id, 0); return 0; }
    const at = used++, c = l.color.clone().convertLinearToSRGB(), rgb = [c.r, c.g, c.b].map((x) => Math.round(x * 255));
    layers.set(id, at);
    for (let i = at * bytes; i < (at + 1) * bytes; i += 4) { data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; }
    touch(at);
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') {
      const job: Promise<void> = slot(() => pixels(assetUrl(l.map!))).then((p) => { if (!dead) { data.set(p, at * bytes); touch(at); } })
        .catch((e) => console.warn(`Tekstur kota '${id}' gagal dimuat, memakai warna rata`, e)).finally(() => { pending.delete(job); });
      pending.add(job);
    }
    return at;
  }
  let uploaded = false;
  texture.onUpdate = () => { uploaded = true; };
  /** Unggahan pertama selalu seluruh larik; sesudahnya hanya lapis yang berubah. */
  function touch(at: number): void {
    if (uploaded) texture.addLayerUpdate(at);
    texture.needsUpdate = true;
  }

  const materials = new Map<MeshKind, THREE.MeshStandardMaterial>();
  function material(kind: MeshKind): THREE.MeshStandardMaterial {
    let m = materials.get(kind);
    if (m) return m;
    materials.set(kind, (m = new THREE.MeshStandardMaterial({ name: `kota_${kind}`, roughness: 1, metalness: 0 })));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      let vs = s.vertexShader, fs = s.fragmentShader;
      vs = swap(vs, '#include <common>', `#include <common>\n${VERT_PARS}`);
      vs = swap(vs, '#include <begin_vertex>', VERT);
      fs = swap(fs, '#include <common>', `#include <common>\n${FRAG_PARS}`);
      fs = swap(fs, '#include <map_fragment>', '');
      fs = swap(fs, '#include <color_fragment>', FRAG_COLOR);
      fs = swap(fs, '#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vWarna.a, 0.9, kBaru );');
      fs = swap(fs, '#include <metalnessmap_fragment>', 'float metalnessFactor = vKota.y * ( 1.0 - kBaru );');
      fs = swap(fs, '#include <normal_fragment_maps>', 'if ( vMuka.z > 0.5 && vJendela.z < 0.02 ) normal = normalize( viewMatrix[ 1 ].xyz );');
      fs = swap(fs, '#include <emissivemap_fragment>', FRAG_GLOW);
      s.vertexShader = vs; s.fragmentShader = fs;
    };
    m.customProgramCacheKey = () => 'kota';
    applyWetness(m, 0.7);
    return m;
  }

  const depth = new THREE.MeshDepthMaterial({ name: 'kota_bayangan' });
  depth.onBeforeCompile = (s) => { s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', `vec3 transformed = vec3( position );${CUT}\ntransformed.y = min( transformed.y, kPotong );`); };
  depth.customProgramCacheKey = () => 'kota_bayangan';

  /* ---- panggangan aset ---- */
  const baked = new Map<Id, Promise<THREE.BufferGeometry[]>>(), owned = new Set<THREE.BufferGeometry>();
  const forget = (e: { target: THREE.BufferGeometry }) => { owned.delete(e.target); };
  const own = (g: THREE.BufferGeometry) => { owned.add(g); g.addEventListener('dispose', forget); return g; };

  const fuse = (parts: { mat: Id; geometry: THREE.BufferGeometry }[], windows = true, matrices?: THREE.Matrix4[], crease = false): THREE.BufferGeometry =>
    fuseGeometry(parts.map((p, i) => {
      const l = look(p.mat);
      return { geometry: p.geometry, layer: layer(p.mat), matrix: matrices?.[i], crease: crease && !l.double && !/^(daun|bunga|kulit_pohon)/.test(p.mat), look: !windows && l.glow === GLOW.window ? { ...l, glow: GLOW.none } : l };
    }));

  async function bakeAsset(id: Id): Promise<THREE.BufferGeometry[]> {
    const meta = assets.asset(id), { scene } = await assets.gltf(id);
    if (!meta || scene.userData.placeholder) {
      const [w, h, d] = meta?.dims ?? [1, 1, 1], g = own(fuse([{ mat: 'beton_halus', geometry: new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0) }]));
      g.userData.placeholder = true;
      return [g];
    }
    scene.updateMatrixWorld(true);
    const only = scene.children[0], root = scene.children.length === 1 && !(only as THREE.Mesh).isMesh ? only : scene;
    const inverse = root.matrixWorld.clone().invert(), levels: THREE.Object3D[][] = [], always: THREE.Object3D[] = [];
    for (const c of root.children) {
      const m = /^LOD(\d)/.exec(typeof c.userData.name === 'string' ? c.userData.name : c.name);
      if (m) (levels[+m[1]] ??= []).push(c); else always.push(c);
    }
    // Hanya rumah dan gedung yang jendelanya menyala; kaca kendaraan tetap gelap.
    const windows = meta.pack === 'city' || (meta.pack === 'environment' && /rumah|warung|pos|bangunan/.test(`${meta.category} ${id}`));
    const sets = levels.filter(Boolean);
    return (sets.length ? sets : [[]]).map((set, level) => {
      const parts: { mat: Id; geometry: THREE.BufferGeometry }[] = [], mats: THREE.Matrix4[] = [];
      for (const o of [...set, ...always]) o.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh) return;
        const g = mesh.geometry, uv = g.getAttribute('uv'), up = new THREE.BufferGeometry();   // glTF menghitung V dari atas
        up.setAttribute('position', g.getAttribute('position'));
        if (g.hasAttribute('normal')) up.setAttribute('normal', g.getAttribute('normal'));
        if (uv) { const a = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { a[i * 2] = uv.getX(i); a[i * 2 + 1] = 1 - uv.getY(i); } up.setAttribute('uv', new THREE.BufferAttribute(a, 2)); }
        up.setIndex(g.index);
        parts.push({ mat: (mesh.material as THREE.Material).name.replace(/^M_/, '').replace(/[._]\d{3}$/, ''), geometry: up });
        mats.push(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
      });
      return own(fuse(parts, windows, mats, windows && (level > 0 || sets.length === 1)));
    });
  }

  return {
    texture, uniforms, depth, layer, material,
    fuse: (parts) => own(fuse(parts)),
    bake(id) {
      let p = baked.get(id);
      if (!p) { baked.set(id, (p = bakeAsset(id))); p.catch(() => baked.delete(id)); }
      return p;
    },
    setNight(k) { uniforms.uMalam.value = THREE.MathUtils.clamp(k, 0, 1); },
    async settled() { while (pending.size) await Promise.all(pending); },
    dispose() {
      dead = true;
      for (const g of [...owned]) g.dispose();
      owned.clear(); baked.clear();
      for (const m of materials.values()) m.dispose();
      materials.clear();
      depth.dispose(); texture.dispose();
    },
  };
}
