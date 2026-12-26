/** Alat bersama rumah warga: petak kota 16 x 16 m, bukaan baru, halaman, dan penanaman rumah contoh ke dalam petak. */
import type { HouseDoc, Id, Lot, Slab, Vec2 } from '../../contracts';
import { type Kit, type Rect } from '../../building/templates/kit';

/** Satu petak kota. Semua isi rumah warga berada di 0,2..15,8 m supaya muat 15,6 m. */
export const PETAK: Lot = { id: 'petak_kota', name: 'Petak kota 16 x 16 m', width: 16, depth: 16, price: 480_000_000 };
export const TEPI = 0.2, UJUNG = PETAK.width - TEPI;
export const petak = (): Lot => ({ ...PETAK });

/** Ukuran bukaan [lebar, tinggi, ambang] yang belum ada di Kit. */
const UKURAN: Record<Id, [number, number, number]> = {
  pintu_papan_kampung: [0.8, 2, 0], pintu_krepyak_ganda: [1.2, 2.2, 0], pintu_minimalis_alur: [0.8, 2.1, 0], pintu_pivot_besar: [1.2, 2.4, 0], pintu_belah_dua: [0.85, 2.05, 0],
  jendela_papan_kampung: [0.8, 1, 0.9], jendela_krepyak_ganda: [1.2, 1.3, 0.8], jendela_nako: [0.6, 1.1, 0.9], jendela_poros_industri: [1.5, 1.5, 0.8], jendela_lengkung: [1, 1.7, 0.6],
  jendela_sorong_tegak: [0.8, 1.4, 0.8], jendela_prancis: [1.2, 2.2, 0.1], lubang_angin_ukir: [0.9, 0.35, 2.15],
};
type OpenOpts = NonNullable<Parameters<Kit['open']>[4]>;
export function buka(k: Kit, asset: Id, x: number, z: number, into: Vec2, o: OpenOpts = {}): void {
  const u = UKURAN[asset];
  k.open(asset, x, z, into, u ? { w: u[0], h: u[1], sill: u[2], ...o } : o);
}

/** Pagar keliling petak; `gaps` = celah masuk di sisi depan. */
export function pagar(k: Kit, gaps: [number, number][], height: number, mat: Id, front = height): void {
  const a = TEPI + 0.12, b = UJUNG - 0.12;
  k.fence([[a, b], [a, a], [b, a], [b, b]], height, mat);
  let x = a;
  for (const [p, q] of [...gaps].sort((m, n) => m[0] - n[0])) { if (p - x > 0.3) k.fence([[x, b], [p, b]], front, mat); x = q; }
  if (b - x > 0.3) k.fence([[x, b], [b, b]], front, mat);
}

const bounds = (p: Vec2[]): Rect => [Math.min(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[0])), Math.max(...p.map((v) => v[1]))];

/** Persegi panjang yang menutup `area` dikurangi `holes`, digabung serakah agar jumlahnya sedikit. */
export function sisaPersegi(area: Rect, holes: Rect[]): Rect[] {
  const cut = (i: 0 | 1) => [...new Set([area[i], area[i + 2], ...holes.flatMap((h) => [h[i], h[i + 2]])].map((v) => Math.round(v * 1000) / 1000))].filter((v) => v >= area[i] && v <= area[i + 2]).sort((a, b) => a - b);
  const xs = cut(0), zs = cut(1), nx = xs.length - 1, nz = zs.length - 1, out: Rect[] = [];
  const free = (i: number, j: number) => { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; return !holes.some((h) => x > h[0] && x < h[2] && z > h[1] && z < h[3]); };
  const left = Array.from({ length: nz }, (_, j) => Array.from({ length: nx }, (_, i) => free(i, j)));
  for (;;) {
    let best: [number, number, number, number] | null = null, size = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!left[j][i]) continue;
      let w = nx - i;
      for (let e = j; e < nz && left[e][i]; e++) {
        let n = 0;
        while (n < w && left[e][i + n]) n++;
        w = n;
        const s = (xs[i + w] - xs[i]) * (zs[e + 1] - zs[j]);
        if (s > size) { size = s; best = [i, j, i + w, e + 1]; }
      }
    }
    if (!best) return out;
    const [i0, j0, i1, j1] = best;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) left[j][i] = false;
    if (xs[i1] - xs[i0] > 0.03 && zs[j1] - zs[j0] > 0.03) out.push([xs[i0], zs[j0], xs[i1], zs[j1]]);
  }
}

/** Tutup sisa petak dengan rumput (atau tanah/koral) di luar pondasi, teras, jalur, dan kolam. */
export function halaman(k: Kit, mat: Id = 'rumput'): void {
  const lv = k.doc.levels;
  const holes = Object.values(k.doc.slabs).filter((s) => ['foundation', 'deck', 'path', 'pool', 'lawn'].includes(s.kind) && lv[s.level].index === 0).map((s) => bounds(s.polygon));
  for (const r of sisaPersegi([TEPI, TEPI, UJUNG, UJUNG], holes)) k.ground('lawn', r, mat, 0.02);
}

export interface Tanam {
  prefix: string; dx: number; dz: number;
  /** benda dan bagian yang tidak dibawa */
  drop?: (kind: 'items' | 'walls' | 'slabs', e: { asset?: Id; kind?: string; id: Id }) => boolean;
  /** benda sumber yang dipindah ke titik petak ini */
  move?: Record<Id, Vec2>;
  /** warna muka luar dinding: material lama -> baru */
  luar?: Record<Id, Id>;
  roof?: Record<Id, Id>;
}
/** Salin seluruh isi rumah contoh ke dokumen `k`, digeser (dx, dz). Pagar kavling dan rumput lama diganti milik petak. */
export function tanam(k: Kit, src: HouseDoc, o: Tanam): void {
  const { prefix: p, dx, dz } = o, id = (v: Id) => p + v, at = (v: Vec2): Vec2 => [v[0] + dx, v[1] + dz], d = k.doc;
  const gone = new Set<Id>();
  const drop = (kind: 'items' | 'walls' | 'slabs', e: { asset?: Id; kind?: string; id: Id }) => e.kind === 'fence' || e.kind === 'lawn' || !!e.asset?.startsWith('gerbang') || !!o.drop?.(kind, e);
  for (const l of Object.values(src.levels)) d.levels[l.id] ??= { ...l };
  for (const w of Object.values(src.walls)) if (!drop('walls', w)) d.walls[id(w.id)] = { ...w, id: id(w.id), a: at(w.a), b: at(w.b), matA: w.kind === 'wall' ? o.luar?.[w.matA] ?? w.matA : w.matA };
  for (const e of Object.values(src.openings)) d.openings[id(e.id)] = { ...e, id: id(e.id), wall: id(e.wall) };
  for (const s of Object.values(src.slabs)) if (!drop('slabs', s)) d.slabs[id(s.id)] = { ...s, id: id(s.id), polygon: s.polygon.map(at), holes: s.holes.map((h) => h.map(at)) } as Slab;
  for (const r of Object.values(src.roofs)) d.roofs[id(r.id)] = { ...r, id: id(r.id), polygon: r.polygon.map(at), mat: o.roof?.[r.mat] ?? r.mat };
  for (const s of Object.values(src.stairs)) d.stairs[id(s.id)] = { ...s, id: id(s.id), pos: at(s.pos) };
  for (const r of Object.values(src.railings)) d.railings[id(r.id)] = { ...r, id: id(r.id), path: r.path.map(at) };
  for (const c of Object.values(src.columns)) d.columns[id(c.id)] = { ...c, id: id(c.id), pos: at(c.pos) };
  for (const b of Object.values(src.beams)) d.beams[id(b.id)] = { ...b, id: id(b.id), a: at(b.a), b: at(b.b) };
  const moved = new Map<Id, { from: Vec2; to: Vec2 }>();
  for (const i of Object.values(src.items)) {
    if (drop('items', i) || (i.parent && gone.has(i.parent))) { gone.add(i.id); continue; }
    const from = at([i.pos[0], i.pos[2]]), to = o.move?.[i.asset] ?? from;
    if (to !== from) moved.set(i.id, { from, to });
    d.items[id(i.id)] = { ...i, id: id(i.id), pos: [to[0], i.pos[1], to[1]], ...(i.wall ? { wall: id(i.wall) } : {}), ...(i.parent ? { parent: id(i.parent) } : {}) };
  }
  for (const u of Object.values(src.utilities)) {
    if ((u.from && gone.has(u.from)) || (u.to && gone.has(u.to))) continue;
    const m = u.from ? moved.get(u.from) : undefined, near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
    const path = u.path.map(([x, y, z]) => {
      const q = at([x, z]);
      return [m && near(q[0], m.from[0]) ? m.to[0] : q[0], y, m && near(q[1], m.from[1]) ? m.to[1] : q[1]] as [number, number, number];
    });
    d.utilities[id(u.id)] = { ...u, id: id(u.id), path, from: u.from && id(u.from), to: u.to && id(u.to) };
  }
}

/* ---- kelompok perabot baku; (x0, z0) = sudut barat laut ruang, punggung ke dinding utara ---- */
const L = { use: 'L', on: true };
/** Deret dapur 3 m menempel dinding utara. */
export function dapur(k: Kit, x0: number, z0: number): void {
  k.item('kulkas_2pintu', x0 + 0.42, z0 + 0.42, 0, { use: 'L' });
  k.top('rice_cooker', k.item('kabinet_bawah_60', x0 + 1.04, z0 + 0.385), 0.85, 0, 0, 0, { use: 'L' });
  k.item('kabinet_wastafel_80', x0 + 1.75, z0 + 0.385, 0, { use: 'AD' });
  k.item('kabinet_kompor_80', x0 + 2.56, z0 + 0.385, 0, { use: 'L' });
}
/** Meja makan dan empat kursi; memanjang ke arah x. */
export function makan(k: Kit, x: number, z: number): void {
  k.item('meja_makan_4', x, z);
  for (const dx of [-0.32, 0.32]) { k.item('kursi_makan_jati', x + dx, z - 0.54); k.item('kursi_makan_jati', x + dx, z + 0.54, 180); }
}
/** Ranjang besar, kepala menempel dinding utara; x = tengah ranjang. */
export function ranjang(k: Kit, x: number, z0: number, nakas = true): void {
  k.item('ranjang_queen_jati', x, z0 + 1.18);
  if (nakas) for (const s of [-1.19, 1.19]) k.item('nakas_jati', x + s, z0 + 0.31);
}
export const LAMPU = L;
