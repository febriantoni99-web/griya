/**
 * Sosok warga: satu geometri berisi badan dan semua pilihan (rambut, kerudung, topi, rok, tas), digambar sekali untuk semua orang.
 * Bagian yang tidak dipakai seseorang dilipat menjadi titik di vertex shader; langkah, ayunan lengan, dan gerak kerja juga dihitung di sana.
 */
import * as THREE from 'three';
import type { Id } from '../../../contracts';
import { applyWetness } from '../../../engine/weather';
import { careerOf } from '../../careers';
import { figureOf } from '../../roster';
import type { Citizen, FieldId } from '../../types';

export const BAGIAN = { badan: 0, pendek: 1, panjang: 2, hijab: 3, topi: 4, helm: 5, caping: 6, rok: 7, celana: 8, tas: 9, kotak: 10, sanggul: 11 } as const;
const bit = (...k: (keyof typeof BAGIAN)[]): number => k.reduce((m, x) => m | (1 << BAGIAN[x]), 0);
/** warna: 0 kulit, 1 atasan, 2 bawahan, 3 rambut/kerudung, 4 aksen, 5 lengan bawah, 6 gelap */
const TULANG = { badan: 0, kakiKiri: 1, kakiKanan: 2, lenganKiri: 3, lenganKanan: 4, kepala: 5, rok: 6 } as const;
export const GAYA = { diam: 0, jalan: 1, palu: 2, angkut: 3, ngobrol: 4, ponsel: 5, kendara: 6 } as const;
export interface Rupa { mask: number; kulit: number; atas: number; bawah: number; rambut: number; aksen: number; panjang: number; skala: number; kepala: number; bungkuk: number }

type Cincin = [y: number, rx: number, rz: number, cx?: number, cz?: number];
class Pembentuk {
  pos: number[] = []; nor: number[] = []; data: number[] = []; idx: number[] = [];
  /** Kulit melingkar melalui cincin elips; ujungnya ditutup bila diminta. */
  loft(r: Cincin[], seg: number, warna: number, tulang: number, bagian: number, tutup = ''): void {
    const base = this.pos.length / 3, n = r.length;
    r.forEach(([y, rx, rz, cx = 0, cz = 0], i) => {
      const p = r[Math.max(0, i - 1)], q = r[Math.min(n - 1, i + 1)], dy = q[0] - p[0] || 1e-3, dr = (q[1] + q[2] - p[1] - p[2]) / 2;
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2, c = Math.sin(a), s = Math.cos(a), nn = new THREE.Vector3(c / Math.max(rx, 0.01), 0, s / Math.max(rz, 0.01)).normalize();
        nn.y = (-dr / Math.abs(dy)) * Math.sign(dy); nn.normalize();
        this.pos.push(cx + c * rx, y, cz + s * rz); this.nor.push(nn.x, nn.y, nn.z); this.data.push(bagian, tulang, warna, 0);
      }
    });
    const naik = r[n - 1][0] >= r[0][0];
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { const a = base + i * seg + k, b = base + i * seg + ((k + 1) % seg), c = a + seg, d = b + seg; if (naik) this.idx.push(a, b, d, a, d, c); else this.idx.push(a, d, b, a, c, d); }
    for (const [t, i, ny] of [['a', 0, naik ? -1 : 1], ['z', n - 1, naik ? 1 : -1]] as [string, number, number][]) {
      if (!tutup.includes(t)) continue;
      const o = this.pos.length / 3, [y, rx, rz, cx = 0, cz = 0] = r[i];
      for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2; this.pos.push(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz); this.nor.push(0, ny, 0); this.data.push(bagian, tulang, warna, 0); }
      for (let k = 1; k + 1 < seg; k++) if (ny > 0) this.idx.push(o, o + k, o + k + 1); else this.idx.push(o, o + k + 1, o + k);
    }
  }
  kotak(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, warna: number, tulang: number, bagian: number): void {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), b = this.pos.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.data.push(bagian, tulang, warna, 0); }
    for (const i of g.index!.array) this.idx.push(b + i);
    g.dispose();
  }
}

export const PINGGUL = 0.9, LUTUT = 0.49, BAHU = 1.4, SIKU = 1.13;
export function sosok(): THREE.InstancedBufferGeometry {
  const b = new Pembentuk(), B = BAGIAN, T = TULANG;
  // kepala, leher, badan
  b.loft([[1.475, 0.045, 0.045, 0, 0.01], [1.51, 0.072, 0.082, 0, 0.012], [1.585, 0.085, 0.1, 0, 0.006], [1.65, 0.082, 0.097, 0, -0.002], [1.7, 0.045, 0.055, 0, -0.008]], 8, 0, T.kepala, B.badan, 'z');
  b.loft([[1.4, 0.055, 0.055, 0, -0.005], [1.5, 0.045, 0.05]], 6, 0, T.badan, B.badan);
  for (const s of [-1, 1]) b.kotak(s * 0.034 - 0.011, 1.592, 0.09, s * 0.034 + 0.011, 1.608, 0.1035, 6, T.kepala, B.badan);
  b.loft([[0.86, 0.15, 0.105], [1.03, 0.138, 0.095], [1.26, 0.175, 0.115, 0, 0.005], [1.39, 0.17, 0.092], [1.445, 0.075, 0.062, 0, -0.005]], 8, 1, T.badan, B.badan);
  for (const [s, bone] of [[1, T.lenganKiri], [-1, T.lenganKanan]] as const) {
    b.loft([[1.42, 0.035, 0.04, s * 0.185], [1.37, 0.053, 0.056, s * 0.2], [SIKU, 0.043, 0.047, s * 0.222]], 4, 1, bone, B.badan, 'a');
    b.loft([[SIKU, 0.041, 0.045, s * 0.222], [0.93, 0.03, 0.032, s * 0.232]], 4, 5, bone, B.badan);
    b.loft([[0.935, 0.028, 0.034, s * 0.232], [0.84, 0.022, 0.034, s * 0.232, 0.01]], 4, 0, bone, B.badan, 'z');
  }
  for (const [s, bone] of [[1, T.kakiKiri], [-1, T.kakiKanan]] as const) {
    b.loft([[0.93, 0.082, 0.1, s * 0.074], [LUTUT, 0.062, 0.07, s * 0.082, 0.005], [0.07, 0.048, 0.055, s * 0.084, -0.01]], 5, 2, bone, B.celana);
    b.kotak(s * 0.086 - 0.045, 0, -0.075, s * 0.086 + 0.045, 0.085, 0.155, 6, bone, B.badan);
  }
  // rok, gamis, atau sarung
  b.loft([[0.98, 0.145, 0.105], [0.55, 0.175, 0.15], [0.1, 0.205, 0.2]], 8, 2, T.rok, B.rok);
  // rambut
  b.loft([[1.555, 0.092, 0.092, 0, -0.022], [1.635, 0.095, 0.108, 0, -0.012], [1.695, 0.07, 0.082, 0, -0.012], [1.725, 0.02, 0.025, 0, -0.012]], 8, 3, T.kepala, B.pendek, 'z');
  b.loft([[1.33, 0.085, 0.045, 0, -0.085], [1.48, 0.1, 0.065, 0, -0.062], [1.61, 0.099, 0.105, 0, -0.02], [1.69, 0.076, 0.088, 0, -0.012], [1.73, 0.02, 0.025, 0, -0.012]], 7, 3, T.kepala, B.panjang, 'z');
  b.loft([[1.67, 0.05, 0.05, 0, -0.115], [1.72, 0.05, 0.05, 0, -0.1]], 6, 3, T.kepala, B.sanggul, 'az');
  // kerudung: menutup leher dan bahu, wajah menonjol di depan
  b.loft([[1.25, 0.2, 0.135, 0, 0.005], [1.4, 0.175, 0.115, 0, 0], [1.49, 0.098, 0.092, 0, -0.012], [1.59, 0.104, 0.108, 0, -0.024], [1.68, 0.082, 0.092, 0, -0.018], [1.73, 0.025, 0.03, 0, -0.014]], 7, 3, T.kepala, B.hijab, 'z');
  // topi, helm proyek, caping
  b.loft([[1.635, 0.1, 0.112, 0, -0.006], [1.74, 0.086, 0.098, 0, -0.01]], 8, 4, T.kepala, B.topi, 'z');
  b.loft([[1.625, 0.135, 0.155, 0, 0.008], [1.64, 0.112, 0.128], [1.71, 0.092, 0.105, 0, -0.005], [1.75, 0.035, 0.045, 0, -0.005]], 8, 4, T.kepala, B.helm, 'z');
  b.loft([[1.635, 0.25, 0.25], [1.79, 0.012, 0.012]], 10, 4, T.kepala, B.caping, 'a');
  b.kotak(-0.125, 1.06, -0.24, 0.125, 1.4, -0.1, 4, T.badan, B.tas);
  b.kotak(-0.2, 1.08, 0.26, 0.2, 1.34, 0.56, 4, T.badan, B.kotak);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('sosok', new THREE.BufferAttribute(new Uint8Array(b.data), 4));
  g.setIndex(b.idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}
/** Segitiga yang benar-benar tampak untuk satu orang. */
export function segitigaOrang(g: THREE.BufferGeometry, mask: number): number {
  const d = g.getAttribute('sosok'), i = g.index!;
  let n = 0;
  for (let k = 0; k < i.count; k += 3) if (mask & (1 << d.getX(i.getX(k)))) n++;
  return n;
}

/* ---------------------------------------------------------------- rupa seseorang */

const KULIT = ['#d2a27c', '#c4926e', '#b98a64', '#ad7850', '#9c6b4a', '#8a5a3b', '#6f452c'], RAMBUT = ['#15110f', '#1d1715', '#241c18', '#2e2019'], UBAN = ['#6b6662', '#9a958d', '#cfcac2'];
const ATASAN = ['#c9d6dc', '#e8e2d4', '#7a3f38', '#355c6b', '#4f7350', '#c7a85a', '#55467a', '#b5644a', '#2f4d6b', '#d98d6a', '#8fa9a0', '#e6b9b0', '#39424e', '#a43d4b'], BAWAHAN = ['#33302c', '#2b2c30', '#3b4a63', '#4b4236', '#6a5a44', '#25272c', '#57503f'], KAIN = ['#7a3f38', '#5a4632', '#3f4f6b', '#6b4a63', '#4d5a48', '#2f3b46'], KERUDUNG = ['#e6ddd0', '#c98f8a', '#6f8f86', '#4a5670', '#d8c08a', '#2d2f36', '#a9b6c4'];
const cat = new THREE.Color();
/** 24 bit warna linear berakar, muat tepat dalam float32. */
export function padat(hex: string): number { cat.set(hex); const q = (v: number) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255); return q(cat.r) * 65536 + q(cat.g) * 256 + q(cat.b); }
const ambil = <T,>(l: readonly T[], n: number): T => l[(n >>> 0) % l.length];
const AKSEN: Partial<Record<FieldId, [string, keyof typeof BAGIAN]>> = {
  konstruksi: ['#f0b52a', 'helm'], industri: ['#e8e4da', 'helm'], energi: ['#f0b52a', 'helm'], pertanian: ['#cdb27a', 'caping'], kepolisian: ['#4a3d2e', 'topi'], militer: ['#4d5a36', 'topi'], transportasi: ['#2f8f5b', 'topi'],
};
const rupaCache = new Map<string, Rupa>();
export function rupaWarga(c: Pick<Citizen, 'seed' | 'female' | 'age' | 'career' | 'figure'>, kerja = false): Rupa {
  const key = `${c.seed}|${c.age}|${c.career}|${kerja ? 1 : 0}`, ada = rupaCache.get(key);
  if (ada) return ada;
  const h = Math.imul(c.seed ^ (c.seed >>> 13) ^ 0x5bd1e995, 2654435761) >>> 0, f = figureOf(c.figure), karier = careerOf(c.career), anak = c.age < 13, tua = c.age >= 60;
  let rambut: string = f?.look.hairColor ?? (tua ? ambil(UBAN, h) : ambil(RAMBUT, h)), mask = bit('badan'), aksen = '#5a4632';
  const gaya = f?.look.hair ?? (c.female ? ['hijab', 'hijab', 'sebahu', 'ekor_kuda', 'sanggul', 'hijab'][h % 6] : tua && h & 1 ? 'peci' : 'pendek'), bawah: string = f?.look.bottom ?? (c.female ? (h & 8 ? 'rok' : 'celana_panjang') : h % 9 === 0 ? 'sarung' : 'celana_panjang');
  let atas = f?.look.topColor ?? (karier && kerja ? karier.outfit.topColor : ambil(ATASAN, h >>> 4)), celana = f?.look.bottomColor ?? ambil(/rok|sarung/.test(bawah) ? KAIN : BAWAHAN, h >>> 8);
  if (gaya === 'hijab') { mask |= bit('hijab'); rambut = f ? f.look.hairColor : ambil(KERUDUNG, h >>> 12); if (f) rambut = ambil(KERUDUNG, h >>> 12); }
  else if (/sebahu|ekor|kuncir|bob|poni/.test(gaya)) mask |= bit('panjang');
  else if (gaya === 'sanggul') mask |= bit('pendek', 'sanggul');
  else if (gaya === 'peci') { mask |= bit('pendek', 'topi'); aksen = '#1b1b1d'; }
  else mask |= bit('pendek');
  if (anak && !f && c.age >= 6) { atas = '#f3f0ea'; celana = '#a03a36'; mask |= bit('tas'); aksen = ambil(['#2f6fa8', '#c0392f', '#3f8f5a', '#d98d3a'], h >>> 6); }
  const alat = kerja && karier ? AKSEN[karier.field] : undefined;
  if (alat && !(mask & bit('hijab')) ) { mask = (mask & ~bit('topi', 'sanggul')) | bit(alat[1]); aksen = alat[0]; }
  mask |= /rok|sarung/.test(bawah) || (gaya === 'hijab' && !f && h & 16) ? bit('rok') : bit('celana');
  const u = c.age, skala = (u < 13 ? 0.52 + Math.min(12, u) * 0.027 : u < 18 ? 0.9 + (u - 13) * 0.018 : tua ? 0.94 : 1) * (c.female ? 0.955 : 1.01) * (0.97 + ((h >>> 20) & 7) * 0.008);
  const r: Rupa = { mask, kulit: padat(f?.look.skin ?? ambil(KULIT, h >>> 16)), atas: padat(atas), bawah: padat(celana), rambut: padat(rambut), aksen: padat(aksen), panjang: gaya === 'hijab' || (h >>> 24) % 3 === 0 ? 1 : 0, skala, kepala: anak ? 1.32 : u < 18 ? 1.08 : 1, bungkuk: tua ? 0.16 : 0 };
  if (rupaCache.size > 4000) rupaCache.clear();
  rupaCache.set(key, r);
  return r;
}
/** Pekerja bangunan berhelm; dipakai untuk orang tanpa data warga. */
export function rupaTukang(n: number): Rupa {
  const r = rupaWarga({ seed: n * 7919 + 13, female: false, age: 24 + (n % 26), career: null });
  return { ...r, mask: bit('badan', 'pendek', 'helm', 'celana'), aksen: padat(n % 3 ? '#f0b52a' : '#e8e4da'), atas: padat(ambil(['#e0782a', '#d9d4c8', '#3f6f8f', '#c7a85a'], n)), bungkuk: 0 };
}
/** Pengendara roda dua; helm untuk motor. */
export function rupaPengendara(c: Pick<Citizen, 'seed' | 'female' | 'age' | 'career' | 'figure'>, helm: boolean): Rupa {
  const r = rupaWarga(c, true);
  return helm ? { ...r, mask: (r.mask & ~bit('topi', 'caping', 'sanggul')) | bit('helm'), aksen: padat(ambil(['#1f2023', '#a3262b', '#24466e', '#e8e4da', '#2f8f5b', '#d5a33a'], c.seed >>> 5)) } : r;
}
export const denganBagian = (r: Rupa, k: keyof typeof BAGIAN, warna?: Id): Rupa => ({ ...r, mask: r.mask | bit(k), ...(warna ? { aksen: padat(warna) } : {}) });

/* ---------------------------------------------------------------- shader */

const PARS = /* glsl */`
attribute vec4 sosok, oTempat, oGerak, oWarna, oRupa;
vec3 oBuka( float p ) { vec3 c = vec3( floor( p / 65536.0 ), mod( floor( p / 256.0 ), 256.0 ), mod( p, 256.0 ) ) / 255.0; return c * c; }
void oPutar( inout vec3 p, inout vec3 n, float y, float a ) { float s = sin( a ), c = cos( a ); p.y -= y; p.yz = mat2( c, -s, s, c ) * p.yz; p.y += y; n.yz = mat2( c, -s, s, c ) * n.yz; }
/** oGerak: fase, ayunan 0..1, gaya, topeng bagian. oRupa: rambut, aksen, lengan panjang + bungkuk, skala + kepala * 8 */
vec3 oGerakkan( vec3 p, inout vec3 n ) {
  float on = mod( floor( oGerak.w / exp2( sosok.x ) ), 2.0 ), t = sosok.y, f = oGerak.x, amp = oGerak.y, g = oGerak.z;
  if ( on < 0.5 ) return vec3( 0.0 );
  float ayunKaki = mod( floor( oGerak.w / 128.0 ), 2.0 ) > 0.5 ? amp * 0.34 : amp;   // rok membatasi langkah
  float kepala = floor( oRupa.w ) / 16.0, skala = fract( oRupa.w ) * 2.0, bungkuk = floor( oRupa.z / 2.0 ) / 64.0;
  float langkah = sin( f );
  if ( t > 4.5 && t < 5.5 ) { p = ( p - vec3( 0.0, 1.47, 0.0 ) ) * kepala + vec3( 0.0, 1.47, 0.0 ); if ( g > 4.5 && g < 5.5 ) oPutar( p, n, 1.47, -0.45 ); }
  if ( t > 0.5 && t < 2.5 ) {
    float s = t < 1.5 ? langkah : -langkah, c = t < 1.5 ? cos( f ) : -cos( f );
    if ( g > 5.5 ) {
      // duduk di sadel; amp > 0 = mengayuh
      float kayuh = 0.28 * amp * ( t < 1.5 ? langkah : -langkah );
      if ( p.y < 0.52 ) oPutar( p, n, 0.49, -1.15 - kayuh * 0.6 );
      oPutar( p, n, 0.9, 1.05 + kayuh );
      p.x *= 1.35;
    } else {
      if ( p.y < 0.52 ) oPutar( p, n, 0.49, -max( 0.0, c ) * 0.95 * ayunKaki );
      oPutar( p, n, 0.9, s * 0.52 * ayunKaki );
    }
  } else if ( t > 2.5 && t < 4.5 ) {
    bool ki = t < 3.5;
    float s = ki ? -langkah : langkah, a = s * 0.42 * amp, siku = 0.22 + 0.2 * amp;
    if ( g > 1.5 && g < 2.5 ) { a = ki ? 0.5 : 1.35 + 0.75 * sin( f * 1.7 ); siku = ki ? 0.7 : 0.5; }
    else if ( g > 2.5 && g < 3.5 ) { a = 0.55; siku = 0.95; }
    else if ( g > 3.5 && g < 4.5 ) { a = ki ? 0.05 : 0.45 + 0.35 * sin( f * 0.7 ); siku = ki ? 0.2 : 1.1; }
    else if ( g > 4.5 && g < 5.5 ) { a = ki ? 0.0 : 0.6; siku = ki ? 0.15 : 1.5; }
    else if ( g > 5.5 ) { a = 0.72; siku = 0.42; }
    if ( p.y < 1.14 ) oPutar( p, n, 1.13, siku );
    oPutar( p, n, 1.38, a );
  } else if ( t > 5.5 ) { float w = clamp( ( 0.98 - p.y ) / 0.88, 0.0, 1.0 ); if ( g > 5.5 ) { p.y = mix( p.y, 0.62, w * 0.75 ); p.z += w * 0.36; } p.z += langkah * 0.075 * amp * w * sign( p.x + 0.001 ); p.x *= 1.0 + 0.06 * amp * w; }
  if ( p.y > 0.8 ) { float d = ( p.y - 0.86 ) * ( bungkuk + ( g > 1.5 && g < 2.5 ? 0.22 : g > 5.5 ? 0.14 : 0.0 ) ); p.z += d; p.y -= d * 0.25; }
  if ( g < 5.5 ) p.y += abs( cos( f ) ) * 0.022 * amp;
  p *= skala;
  float s = sin( oTempat.w ), c = cos( oTempat.w );
  mat2 r = mat2( c, -s, s, c );
  p.xz = r * p.xz; n.xz = r * n.xz;
  return p + oTempat.xyz;
}`;
const WARNA = /* glsl */`
{ float w = sosok.z; vOrang = w < 0.5 ? oBuka( oWarna.x ) : w < 1.5 ? oBuka( oWarna.y ) : w < 2.5 ? oBuka( oWarna.z ) : w < 3.5 ? oBuka( oRupa.x ) : w < 4.5 ? oBuka( oRupa.y ) : w < 5.5 ? ( mod( oRupa.z, 2.0 ) > 0.5 ? oBuka( oWarna.y ) : oBuka( oWarna.x ) ) : vec3( 0.018, 0.016, 0.015 ); }`;

/** Semua orang dalam satu gambar; isi larik lalu panggil `kirim(jumlah)`. */
export class Kerumunan {
  readonly mesh: THREE.Mesh;
  readonly tempat: Float32Array; readonly gerak: Float32Array; readonly warna: Float32Array; readonly rupa: Float32Array;
  private readonly attr: THREE.InstancedBufferAttribute[];
  readonly geometry = sosok();
  private readonly depth: THREE.MeshDepthMaterial;
  constructor(readonly kapasitas: number) {
    const buat = (nama: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(kapasitas * 4), 4); a.setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute(nama, a); return a; };
    this.attr = ['oTempat', 'oGerak', 'oWarna', 'oRupa'].map(buat);
    [this.tempat, this.gerak, this.warna, this.rupa] = this.attr.map((a) => a.array as Float32Array);
    const mat = new THREE.MeshStandardMaterial({ name: 'warga', roughness: 0.82, metalness: 0 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vOrang;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;\nvec3 oTitik = oGerakkan( position, objectNormal );')
        .replace('#include <begin_vertex>', `vec3 transformed = oTitik;${WARNA}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrang;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vOrang;');
    };
    mat.customProgramCacheKey = () => 'warga_kota';
    applyWetness(mat, 0.4);
    this.depth = new THREE.MeshDepthMaterial({ name: 'warga_bayangan' });
    this.depth.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <begin_vertex>', 'vec3 oN = vec3( 0.0, 1.0, 0.0 );\nvec3 transformed = oGerakkan( position, oN );');
    };
    this.depth.customProgramCacheKey = () => 'warga_bayangan';
    this.mesh = new THREE.Mesh(this.geometry, mat);
    this.mesh.name = 'warga_kota';
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = this.depth;
    this.mesh.raycast = () => {};
    this.geometry.instanceCount = 0;
  }
  tulis(i: number, x: number, y: number, z: number, h: number, fase: number, ayun: number, gaya: number, r: Rupa): void {
    const k = i * 4, { tempat, gerak, warna, rupa } = this;
    tempat[k] = x; tempat[k + 1] = y; tempat[k + 2] = z; tempat[k + 3] = h;
    gerak[k] = fase % (Math.PI * 200); gerak[k + 1] = ayun; gerak[k + 2] = gaya; gerak[k + 3] = r.mask;
    warna[k] = r.kulit; warna[k + 1] = r.atas; warna[k + 2] = r.bawah;
    rupa[k] = r.rambut; rupa[k + 1] = r.aksen; rupa[k + 2] = r.panjang + 2 * Math.round(r.bungkuk * 64); rupa[k + 3] = Math.round(r.kepala * 16) + Math.min(0.999, r.skala / 2);
  }
  kirim(n: number): void {
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of this.attr) { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
  }
  dispose(): void { this.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.depth.dispose(); }
}
