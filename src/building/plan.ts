/** Denah 2D: SVG setara gambar kerja arsitek, konversi PNG, dan peta mini. Utara = -Z (atas gambar), jalan = bawah. */
import type { AssetLibrary, AssetMeta, HouseDoc, Id, Item, Level, Opening, Room, RoomUse, Slab, Stair, Vec2, Vec3, Wall } from '../contracts';
import { add, area, centroid, cross, dist, leftOf, mul, norm, openingTransform, pathLength, pointInPolygon, segmentHit, stairLayout, sub, wallAt, wallPath } from './geometry';

type Lib = Pick<AssetLibrary, 'asset' | 'materialMeta'>;

export interface PlanOptions {
  /** default: lantai berindeks 0 */
  level?: Id;
  rooms?: Room[];
  dimensions?: boolean;
  furniture?: boolean;
  /** piksel SVG per meter */
  scale?: number;
}

const CUT = 1.2;                         // tinggi bidang potong denah
const INK = '#2b2926', DIM = '#3f6f8f', SOFT = '#8d877d';
const TINT: Record<RoomUse, string> = {
  tidur: '#f6efe2', mandi: '#e3eff2', dapur: '#f7ead9', keluarga: '#f8f3ea', makan: '#f7efdf', kerja: '#ecefe4', garasi: '#ecebe8', servis: '#eeece6', lain: '#f6f3ed',
};
const n = (v: number): string => (Number.isFinite(v) ? String(Math.round(v * 1000) / 1000) : '0');
const m2 = (v: number, d = 2): string => v.toFixed(d).replace('.', ',');
const esc = (s: string): string => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u001f]/g, ' ');
/** Tegak lurus searah sudut membesar (x ke kanan, z ke bawah). */
const perp = (d: Vec2): Vec2 => [-d[1], d[0]];

/* ------------------------------------------------------------------ bentuk dinding */

type Corner = { plus: Vec2; minus: Vec2 };
interface WallShapes { slices: { wall: Wall; poly: Vec2[] }[]; joints: Vec2[][] }

/** Potongan dinding di antara bukaan, dengan sudut miter pada setiap pertemuan. */
export function wallShapes(walls: Wall[], openings: Opening[]): WallShapes {
  interface End { wall: Wall; start: boolean; p: Vec2; d: Vec2; h: number }
  const nodes = new Map<string, End[]>(), corner = new Map<string, Corner>(), joints: Vec2[][] = [];
  const live = walls.filter((w) => dist(w.a, w.b) > 1e-3);
  for (const w of live) {
    const p = wallPath(w), h = w.thickness / 2;
    for (const start of [true, false]) {
      const at = start ? w.a : w.b, next = start ? p[1] : p[p.length - 2];
      const key = `${Math.round(at[0] * 500)},${Math.round(at[1] * 500)}`;
      const list = nodes.get(key) ?? nodes.set(key, []).get(key)!;
      list.push({ wall: w, start, p: at, d: norm(sub(next, at)), h });
    }
  }
  for (const ends of nodes.values()) {
    const P = ends[0].p, k = ends.length;
    ends.sort((a, b) => Math.atan2(a.d[1], a.d[0]) - Math.atan2(b.d[1], b.d[0]));
    const plus: Vec2[] = [], minus: Vec2[] = [], ring: Vec2[] = [];
    for (let i = 0; i < k; i++) {
      const a = ends[i], b = ends[(i + 1) % k], j = (i + 1) % k;
      const pa = add(P, mul(perp(a.d), a.h)), pb = sub(P, mul(perp(b.d), b.h)), den = cross(a.d, b.d);
      const x = k > 1 && Math.abs(den) > 0.02 ? add(pa, mul(a.d, cross(sub(pb, pa), b.d) / den)) : null;
      if (x && dist(x, P) < 4 * Math.max(a.h, b.h)) { plus[i] = x; minus[j] = x; ring.push(x); }
      else { plus[i] = pa; minus[j] = pb; ring.push(pa, pb); }
    }
    ends.forEach((e, i) => corner.set(`${e.wall.id}:${e.start}`, { plus: plus[i], minus: minus[i] }));
    if (ring.length > 2) joints.push(ring);
  }

  const slices: WallShapes['slices'] = [];
  for (const w of live) {
    const path = wallPath(w), L = pathLength(path), h = w.thickness / 2;
    const cuts = openings.filter((o) => o.wall === w.id && o.sill < CUT).map((o) => [o.at - o.width / 2, o.at + o.width / 2]).sort((a, b) => a[0] - b[0]);
    let s = 0;
    const spans: [number, number][] = [];
    for (const [c0, c1] of cuts) { if (c0 - s > 1e-3) spans.push([s, Math.min(c0, L)]); s = Math.max(s, c1); }
    if (L - s > 1e-3) spans.push([s, L]);
    for (const [s0, s1] of spans) {
      const near: Vec2[] = [], far: Vec2[] = [];
      const side = (pos: Vec2, q: Vec2) => { near.push(add(pos, mul(q, h))); far.push(sub(pos, mul(q, h))); };
      const c0 = corner.get(`${w.id}:true`)!, c1 = corner.get(`${w.id}:false`)!;
      if (s0 === 0) { near.push(c0.plus); far.push(c0.minus); } else { const q = wallAt(w, s0); side(q.pos, perp(q.dir)); }
      let run = 0;
      for (let i = 1; i < path.length - 1; i++) {
        run += dist(path[i - 1], path[i]);
        if (run > s0 + 1e-3 && run < s1 - 1e-3) side(path[i], perp(norm(sub(path[i + 1], path[i - 1]))));
      }
      if (s1 === L) { near.push(c1.minus); far.push(c1.plus); } else { const q = wallAt(w, s1); side(q.pos, perp(q.dir)); }
      slices.push({ wall: w, poly: [...near, ...far.reverse()] });
    }
  }
  return { slices, joints };
}

/**
 * Dinding yang tampak pada denah sebuah lantai: miliknya sendiri ditambah dinding tinggi yang menembus dari lantai lain (mezzanine).
 * Ambang bukaan dinyatakan terhadap muka lantai ini; bukaan yang seluruhnya di bawah lantai atau di atas plafon dibuang.
 */
function levelWalls(doc: HouseDoc, level: Level): { walls: Wall[]; openings: Opening[] } {
  const shift = new Map<Id, number>(), walls: Wall[] = [];
  for (const w of Object.values(doc.walls)) {
    const own = w.level === level.id, y0 = (doc.levels[w.level]?.elevation ?? 0) + w.base - level.elevation;
    if (!own && (w.kind === 'fence' || y0 > 0.1 || y0 + w.height < CUT + 0.3)) continue;
    walls.push(w); shift.set(w.id, w.kind === 'fence' ? 0 : y0);
  }
  const openings: Opening[] = [];
  for (const o of Object.values(doc.openings)) {
    const dy = shift.get(o.wall);
    if (dy === undefined) continue;
    const sill = o.sill + dy;
    if (sill + o.height > 0.1 && sill < level.height) openings.push(sill === o.sill ? o : { ...o, sill });
  }
  // bila bertumpuk, yang terpotong bidang denah menang
  return { walls, openings: openings.filter((o) => o.sill < CUT || !openings.some((p) => p.wall === o.wall && p.sill < CUT && Math.abs(p.at - o.at) < (p.width + o.width) / 2)) };
}

/* ------------------------------------------------------------------ simbol (ruang lokal aset, meter) */

const rect = (x0: number, z0: number, x1: number, z1: number, r = 0, extra = ''): string =>
  `<rect x="${n(Math.min(x0, x1))}" y="${n(Math.min(z0, z1))}" width="${n(Math.abs(x1 - x0))}" height="${n(Math.abs(z1 - z0))}"${r ? ` rx="${n(r)}"` : ''}${extra}/>`;
const line = (...p: number[]): string => {
  let d = '';
  for (let i = 0; i + 3 < p.length; i += 4) d += `M${n(p[i])} ${n(p[i + 1])}L${n(p[i + 2])} ${n(p[i + 3])}`;
  return `<path d="${d}" fill="none"/>`;
};
const oval = (x: number, z: number, rx: number, rz = rx, extra = ''): string => `<ellipse cx="${n(x)}" cy="${n(z)}" rx="${n(rx)}" ry="${n(rz)}"${extra}/>`;

/** Simbol menurut kategori/tag/id. Depan benda = +z lokal. */
function symbol(m: AssetMeta): string {
  const [x0, , z0] = m.bbox.min, [x1, , z1] = m.bbox.max, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = Math.min(w, d);
  const key = `${m.category} ${m.id}`, is = (re: RegExp) => re.test(key), box = rect(x0, z0, x1, z1, Math.min(0.04, s / 8));
  if (is(/pohon|palem|pisang|perdu|tanam|pot_|bunga|semak|rumpun/)) {
    const r = Math.max(w, d) / 2;
    let rays = '';
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; rays += `M${n(cx + r * 0.18 * Math.cos(a))} ${n(cz + r * 0.18 * Math.sin(a))}L${n(cx + r * 0.88 * Math.cos(a))} ${n(cz + r * 0.88 * Math.sin(a))}`; }
    return oval(cx, cz, r, r, ' fill="#7fa066" fill-opacity=".22" stroke="#6a8a52"') + `<path d="${rays}" fill="none" stroke="#6a8a52"/>` + oval(cx, cz, r * 0.1, r * 0.1, ' fill="#6a5441" stroke="none"');
  }
  if (is(/karpet|tikar|sajadah/)) return rect(x0, z0, x1, z1, 0, ' fill="#efe6d4"') + rect(x0 + 0.08, z0 + 0.08, x1 - 0.08, z1 - 0.08, 0, ' fill="none" stroke-dasharray="3 2"');
  if (is(/ranjang|kasur|tempat_tidur/)) {
    const two = w > 1.3, pw = two ? w / 2 - 0.12 : w - 0.24, pil = (x: number) => rect(x, z0 + 0.12, x + pw, z0 + 0.5, 0.08);
    return box + (two ? pil(x0 + 0.08) + pil(cx + 0.04) : pil(x0 + 0.12)) + line(x0, z0 + 0.72, x1, z0 + 0.72, x1 - 0.45, z0 + 0.72, x1, z0 + 1.15);
  }
  if (is(/sofa/)) { const a = Math.min(0.2, w * 0.12), k = Math.max(2, Math.round((w - 2 * a) / 0.65)); let c = ''; for (let i = 1; i < k; i++) { const x = x0 + a + ((w - 2 * a) * i) / k; c += line(x, z0 + 0.22, x, z1); } return box + line(x0 + a, z0 + 0.22, x1 - a, z0 + 0.22, x0 + a, z0 + 0.22, x0 + a, z1, x1 - a, z0 + 0.22, x1 - a, z1) + c; }
  if (is(/kursi|bangku|stool|puf/)) return rect(x0, z0 + d * 0.12, x1, z1, 0.05) + rect(x0, z0, x1, z0 + d * 0.18, 0.02, ` fill="${SOFT}"`);
  if (is(/kloset/)) return rect(x0, z0, x1, z0 + d * 0.28, 0.02) + oval(cx, z0 + d * 0.64, w * 0.46, d * 0.36) + oval(cx, z0 + d * 0.66, w * 0.28, d * 0.24);
  if (is(/bak_cuci|kabinet_wastafel/)) return box + rect(cx - w * 0.3, cz - d * 0.28, cx + w * 0.3, cz + d * 0.28, 0.05) + oval(cx, cz, 0.03) + line(cx, z0 + 0.03, cx, cz - d * 0.1);
  if (is(/wastafel/)) return box + oval(cx, cz + d * 0.06, w * 0.34, d * 0.3) + oval(cx, cz, 0.02);
  if (is(/kompor/)) return box + [-1, 1].map((k) => oval(cx + k * w * 0.2, cz, s * 0.2) + oval(cx + k * w * 0.2, cz, s * 0.09)).join('');
  if (is(/kulkas/)) return box + line(x0, z1 - 0.07, x1, z1 - 0.07, cx, z1 - 0.07, cx, z1) + `<path d="M${n(cx - 0.12)} ${n(cz - 0.05)}l.24 0M${n(cx)} ${n(cz - 0.17)}l0 .24" fill="none"/>`;
  if (is(/shower/)) return rect(cx - 0.4, 0, cx + 0.4, 0.8, 0, ' fill="none" stroke-dasharray="3 2"') + line(cx - 0.4, 0, cx + 0.4, 0.8, cx + 0.4, 0, cx - 0.4, 0.8) + oval(cx, 0.22, 0.1);
  if (is(/bak_mandi|bathtub|bathup/)) return box + rect(x0 + 0.07, z0 + 0.07, x1 - 0.07, z1 - 0.07, s * 0.15);
  if (is(/lemari|kabinet|rak|bufet/)) return box + line(x0, z0, x1, z1, x1, z0, x0, z1);
  if (is(/mobil/)) return rect(x0, z0, x1, z1, w * 0.22) + rect(x0 + w * 0.12, cz - d * 0.02, x1 - w * 0.12, cz + d * 0.16, 0.12) + rect(x0 + w * 0.14, z0 + d * 0.12, x1 - w * 0.14, z0 + d * 0.22, 0.1) + line(x0 + w * 0.1, cz - d * 0.2, x1 - w * 0.1, cz - d * 0.2);
  if (is(/motor|sepeda/)) return oval(cx, z0 + d * 0.18, 0.06, d * 0.16) + oval(cx, z1 - d * 0.18, 0.06, d * 0.16) + rect(cx - 0.13, z0 + d * 0.2, cx + 0.13, z1 - d * 0.3, 0.1) + line(x0, z1 - d * 0.26, x1, z1 - d * 0.26);
  if (is(/tandon/)) return box + oval(cx, cz, s * 0.44) + oval(cx, cz, s * 0.12);
  if (is(/septic/)) return rect(x0, z0, x1, z1, 0, ' stroke-dasharray="4 2" fill="none"') + oval(cx, cz, s * 0.2);
  if (is(/lampu/)) { const r = Math.min(0.16, s / 2); return oval(cx, cz, r, r, m.placement === 'ceiling' ? ' fill="none" stroke-dasharray="3 2"' : '') + line(cx - r, cz, cx + r, cz, cx, cz - r, cx, cz + r); }
  if (is(/tv|layar/)) return rect(x0, cz - 0.03, x1, cz + 0.03, 0, ` fill="${SOFT}"`);
  if (is(/meja/)) return box + (is(/kerja|belajar/) ? line(x0, z1 - 0.06, x1, z1 - 0.06) : '');
  return box;
}

/** Benda digambar dari yang paling rendah: karpet, perabot, lalu yang menggantung. */
const rank = (m: AssetMeta, i: Item): number => (/karpet|tikar/.test(m.category + m.id) ? -1 : m.placement === 'ceiling' ? 9 : m.placement === 'surface' ? 5 : i.pos[1]);

/* ------------------------------------------------------------------ renderPlanSvg */

export function renderPlanSvg(doc: HouseDoc, lib: Lib, opts: PlanOptions = {}): string {
  const S = Math.max(10, Math.min(400, opts.scale ?? 60));
  const levels = Object.values(doc.levels).sort((a, b) => a.elevation - b.elevation);
  const level: Level = (opts.level ? doc.levels[opts.level] : undefined) ?? levels.find((l) => l.index === 0) ?? levels[0] ?? { id: '', index: 0, name: 'Lantai', elevation: 0, height: 3 };
  const { width: W, depth: D } = doc.lot, dims = opts.dimensions !== false, ground = level.index === 0;
  const on = <T extends { level: Id }>(t: Record<Id, T>): T[] => Object.values(t).filter((e) => e.level === level.id);
  const { walls, openings } = levelWalls(doc, level), wallOf = new Map(walls.map((w) => [w.id, w]));
  const rooms = (opts.rooms ?? []).filter((r) => r.level === level.id);
  const main = walls.filter((w) => w.kind !== 'fence'), fences = walls.filter((w) => w.kind === 'fence');

  const road = ground ? 0.9 : 0.3, left = dims ? 2.5 : 0.7, right = 1.3, top = 1.1, below = (dims ? 2.1 : 0.4) + road;
  const pageW = Math.max(9.4, W + left + right), padX = (pageW - W - left - right) / 2, pageH = D + top + below + 1.75;
  const ox = left + padX, oz = top, X = (x: number) => n((x + ox) * S), Z = (z: number) => n((z + oz) * S);
  const pts = (p: Vec2[], close = true) => (p.length ? `M${p.map((q) => `${X(q[0])} ${Z(q[1])}`).join('L')}${close ? 'Z' : ''}` : '');
  const place = (pos: Vec2, rot: number, body: string, attrs = '', mx = 1) => {
    const c = Math.cos(rot) * S, s = Math.sin(rot) * S;
    return `<g transform="matrix(${n(c * mx)} ${n(-s * mx)} ${n(s)} ${n(c)} ${X(pos[0])} ${Z(pos[1])})"${attrs}>${body}</g>`;
  };
  const label = (x: number, z: number, t: string, size: number, a = '') => `<text x="${X(x)}" y="${Z(z)}" font-size="${n(size * S)}"${a}>${esc(t)}</text>`;
  const out: string[] = [], g = (name: string, attrs: string, body: string) => { if (body) out.push(`<g id="${name}" ${attrs}>${body}</g>`); };

  /* tapak, grid, jalan */
  out.push(`<rect width="100%" height="100%" fill="#fffdf9"/>`);
  g('lahan', 'stroke="none"', `<path d="${pts([[0, 0], [W, 0], [W, D], [0, D]])}" fill="${ground ? '#f1f3e8' : '#fbf9f4'}"/>`);
  if (ground) g('jalan', '', `<path d="${pts([[-0.4, D], [W + 0.4, D], [W + 0.4, D + 0.7], [-0.4, D + 0.7]])}" fill="#e2dfd9"/><path d="${pts([[-0.4, D + 0.35], [W + 0.4, D + 0.35]], false)}" stroke="#fff" stroke-width="${n(0.03 * S)}" stroke-dasharray="${n(0.4 * S)} ${n(0.3 * S)}"/>` + label(W / 2, D + 0.42, 'JALAN', 0.2, ' text-anchor="middle" letter-spacing="3" fill="#77726a" class="halo"'));
  const slabs = on(doc.slabs).sort((a, b) => a.offset - b.offset);
  const fillOf = (s: Slab): string | null => ({ lawn: '#dfe8cd', path: 'url(#gp-batu)', deck: 'url(#gp-dek)', pool: 'url(#gp-air)', water: 'url(#gp-air)', floor: '#f6f3ed', foundation: '#efece5', ceiling: null })[s.kind];
  g('pelat', `stroke="${SOFT}" stroke-width=".6" fill-rule="evenodd"`, slabs.flatMap((s) => { const f = fillOf(s); return f ? [`<path d="${pts(s.polygon)}${s.holes.map((h) => pts(h)).join('')}" fill="${f}"/>`] : []; }).join(''));
  let grid = '';
  for (let x = 0; x <= W + 1e-6; x++) grid += pts([[x, 0], [x, D]], false);
  for (let z = 0; z <= D + 1e-6; z++) grid += pts([[0, z], [W, z]], false);
  g('ruang-warna', 'stroke="none"', rooms.map((r) => `<path d="${pts(r.polygon)}" fill="${TINT[r.use] ?? TINT.lain}"/>`).join(''));
  g('grid', 'stroke="#5f7d8c" stroke-opacity=".16" stroke-width=".6" fill="none"', `<path d="${grid}"/>`);
  g('batas', `fill="none" stroke="${SOFT}" stroke-width="1" stroke-dasharray="${n(0.3 * S)} ${n(0.08 * S)} ${n(0.05 * S)} ${n(0.08 * S)}"`, `<path d="${pts([[0, 0], [W, 0], [W, D], [0, D]])}"/>`);

  /* void: hanya lubang yang tidak ditempati tangga */
  const flights = Object.values(doc.stairs).flatMap((s) => {
    const a = doc.levels[s.level], b = doc.levels[s.to];
    return a && b && (s.level === level.id || s.to === level.id) ? [{ s, up: s.level === level.id, lay: stairLayout(s, a, b) }] : [];
  });
  g('void', `fill="#fff" stroke="${SOFT}" stroke-width="1"`, slabs.filter((s) => s.kind === 'floor' || s.kind === 'deck').flatMap((s) => s.holes).filter((h) => !flights.some((f) => pointInPolygon(centroid(h), f.lay.footprint) || pointInPolygon(centroid(f.lay.footprint), h))).map((h) => {
    const c = centroid(h);
    return `<path d="${pts(h)}"/><path d="${h.map((p) => pts([p, c], false)).join('')}" stroke-dasharray="6 4"/>` + label(c[0], c[1] + 0.06, 'VOID', 0.18, ` text-anchor="middle" stroke="none" fill="${SOFT}" class="halo"`);
  }).join(''));

  /* perabot */
  if (opts.furniture !== false) {
    const list = on(doc.items).flatMap((i) => { const m = lib.asset(i.asset); return m ? [{ i, m }] : []; }).sort((a, b) => rank(a.m, a.i) - rank(b.m, b.i));
    g('perabot', 'fill="#fffdf8" stroke="#6d675e" stroke-width="1"', list.map(({ i, m }) => {
      const high = i.pos[1] > CUT && m.placement === 'wall';
      return place([i.pos[0], i.pos[2]], i.rot, high ? rect(m.bbox.min[0], m.bbox.min[2], m.bbox.max[0], m.bbox.max[2], 0, ' fill="none" stroke-dasharray="4 3"') : symbol(m));
    }).join(''));
  }

  /* tangga */
  const upFlights = flights.filter((f) => f.up);
  g('tangga', `fill="#fbf7ef" stroke="${INK}" stroke-width="1"`, [...flights].sort((a, b) => Number(a.up) - Number(b.up)).map((f) => stairSvg(f, upFlights)).join(''));
  function stairSvg({ s, up, lay }: { s: Stair; up: boolean; lay: ReturnType<typeof stairLayout> }, ups: typeof upFlights): string {
    const hidden = !up && ups.some((f) => pointInPolygon(centroid(lay.footprint), f.lay.footprint));
    if (hidden) return '';
    const tread = lay.treads.map((t) => `<path d="${pts(t.poly)}"/>`).join('');
    const c = lay.centerline.slice(1, -1).map((p): Vec2 => [p[0], p[2]]), way = up ? c : [...c].reverse(), a = way[way.length - 2] ?? way[0], tip = way[way.length - 1], d = norm(sub(tip, a)), q = perp(d);
    const back = sub(tip, mul(d, 0.2)), head: Vec2[] = [tip, add(back, mul(q, 0.08)), sub(back, mul(q, 0.08))];
    const mid = lay.treads[Math.min(up ? 1 : lay.treads.length - 2, lay.treads.length - 1)] ?? lay.treads[0], at = centroid(mid.poly);
    return `<g data-stair="${esc(s.type)}"${up ? '' : ' stroke="#8d877d" stroke-dasharray="5 3"'}>${tread}</g>`
      + `<path d="${pts(way, false)}" fill="none" stroke-width="1.4"/><circle cx="${X(way[0][0])}" cy="${Z(way[0][1])}" r="${n(0.05 * S)}" fill="${INK}"/><path d="${pts(head)}" fill="${INK}"/>`
      + label(at[0], at[1] + 0.05, `${up ? 'NAIK' : 'TURUN'} ${lay.steps}`, 0.13, ' text-anchor="middle" stroke="none" fill="#2b2926" font-weight="600" class="halo"');
  }

  /* dinding: garis tepi semua potongan digambar dulu, lalu isinya, sehingga sambungan menyatu */
  const wallGroup = (name: string, list: Wall[], fill: (w: Wall | null) => string) => {
    if (!list.length) return;
    const sh = wallShapes(list, openings), all = [...sh.joints, ...sh.slices.map((k) => k.poly)];
    g(name, 'stroke-linejoin="miter"', `<path d="${all.map((p) => pts(p)).join('')}" fill="${INK}" stroke="${INK}" stroke-width="2.4"/>`
      + sh.slices.filter((k) => k.wall.kind === 'partition').map((k) => `<path d="${pts(k.poly)}" fill="${fill(k.wall)}"/>`).join('')
      + sh.joints.map((p) => `<path d="${pts(p)}" fill="${fill(null)}"/>`).join('')
      + sh.slices.filter((k) => k.wall.kind !== 'partition').map((k) => `<path d="${pts(k.poly)}" fill="${fill(k.wall)}"/>`).join(''));
  };
  wallGroup('pagar', fences, () => '#cfc9bf');
  wallGroup('dinding', main, (w) => (w?.kind === 'partition' ? '#a39c91' : 'url(#gp-arsir)'));

  /* bukaan */
  g('bukaan', `fill="none" stroke="${INK}" stroke-width="1.1"`, openings.map((o) => {
    const w = wallOf.get(o.wall)!, t = openingTransform(w, o), h = w.thickness / 2, r = o.width / 2, meta = o.asset ? lib.asset(o.asset) : undefined;
    let body: string;
    if (o.sill >= CUT) body = line(-r, -h, r, -h, -r, h, r, h).replace('<path', '<path stroke="#fff" stroke-dasharray="4 3"');
    else if (!o.asset) body = line(-r, -h, r, -h, -r, h, r, h).replace('<path', `<path stroke="${SOFT}" stroke-dasharray="4 3"`);
    // ambang asli: dilihat dari lantai lain, ambang jendela bisa menjadi 0
    else if (doc.openings[o.id].sill > 0.05) body = rect(-r, -h, r, h, 0, ' fill="#fff"') + rect(-r + 0.04, -0.02, r - 0.04, 0.02, 0, ' fill="#bcdbe4" stroke-width=".7"');
    else if (/geser|sliding/.test(`${o.asset} ${meta?.category ?? ''}`) || meta?.movingParts.some((p) => p.type === 'slide')) {
      body = line(-r, -h, r, -h, -r, h, r, h).replace('<path', `<path stroke="${SOFT}" stroke-width=".7"`) + rect(-r, -0.045, 0.06, -0.005, 0, ' fill="#bcdbe4"') + rect(-0.06, 0.005, r, 0.045, 0, ' fill="#bcdbe4"');
    } else {
      // sisi engsel (k) dan arah ayun (b, -1 = -z lokal) dari pivot aset; tanpa data itu: engsel kiri, membuka ke -z
      const hinges = meta?.movingParts.filter((p) => p.type === 'hinge' && Math.abs(p.axis[1]) > 0.7) ?? [], two = hinges.length > 1 || o.width > 1.05, l = two ? r : o.width;
      const leaf = (k: number, b: number) => rect(k * r, b * (h + l), k * (r - 0.04), b * h, 0, ' fill="#fff"') + `<path d="M${n(k * r)} ${n(b * (h + l))}A${n(l)} ${n(l)} 0 0 ${k * b > 0 ? 1 : 0} ${n(k * (r - l))} ${n(b * h)}" stroke-width=".8" stroke="${SOFT}"/>`;
      const known = hinges.filter((p) => p.pivot).map((p) => { const k = Math.sign(p.pivot![0]) || -1; return leaf(k, Math.sign(k * p.range[1] * p.axis[1]) || -1); });
      body = line(-r, -h, r, -h, -r, h, r, h).replace('<path', `<path stroke="${SOFT}" stroke-width=".7"`) + (known.length ? known.join('') : leaf(-1, -1) + (two ? leaf(1, -1) : ''));
    }
    return place(t.pos, t.rot, body, ` data-opening="${esc(o.asset ?? 'lubang')}"`, o.mirror ? -1 : 1);
  }).join(''));

  /* struktur dan atap */
  g('struktur', `stroke="${INK}" stroke-width="1.2"`,
    on(doc.beams).map((b) => { const q = mul(leftOf(norm(sub(b.b, b.a))), b.width / 2); return `<path d="${pts([add(b.a, q), add(b.b, q), sub(b.b, q), sub(b.a, q)])}" fill="none" stroke="${SOFT}" stroke-dasharray="6 4"/>`; }).join('')
    + on(doc.columns).map((c) => (c.round ? `<circle cx="${X(c.pos[0])}" cy="${Z(c.pos[1])}" r="${n((c.size[0] / 2) * S)}" fill="${INK}"/>` : `<path d="${pts([[c.pos[0] - c.size[0] / 2, c.pos[1] - c.size[1] / 2], [c.pos[0] + c.size[0] / 2, c.pos[1] - c.size[1] / 2], [c.pos[0] + c.size[0] / 2, c.pos[1] + c.size[1] / 2], [c.pos[0] - c.size[0] / 2, c.pos[1] + c.size[1] / 2]])}" fill="${INK}"/>`)).join('')
    + on(doc.railings).map((r) => `<path d="${pts(r.path, false)}" fill="none" stroke-width="${n(0.05 * S)}"/><path d="${pts(r.path, false)}" fill="none" stroke="#fff" stroke-width="${n(0.025 * S)}"/>`).join(''));
  g('atap', `fill="none" stroke="${SOFT}" stroke-width="1" stroke-dasharray="8 5"`, on(doc.roofs).map((r) => `<path d="${pts(grow(r.polygon, r.overhang))}"/>`).join(''));

  /* dimensi */
  if (dims) {
    g('dimensi-dalam', `stroke="${DIM}" stroke-width=".7" fill="none" opacity=".85"`, innerDims(rooms, main));
    g('dimensi-luar', `stroke="${DIM}" stroke-width=".9" fill="none"`, outerDims());
  }
  /** Satu garis dimensi berantai. axis 'x' mendatar pada z = at; 'z' tegak pada x = at. */
  function chain(axis: 'x' | 'z', at: number, stops: number[], size = 0.17, tail = 0): string {
    const P = (v: number, off = 0): Vec2 => (axis === 'x' ? [v, at + off] : [at + off, v]);
    let d = pts([P(stops[0]), P(stops[stops.length - 1])], false), t = '';
    for (const v of stops) {
      d += axis === 'x' ? pts([[v - 0.06, at + 0.06], [v + 0.06, at - 0.06]], false) : pts([[at - 0.06, v + 0.06], [at + 0.06, v - 0.06]], false);
      if (tail) d += pts([P(v, axis === 'x' ? -tail : tail), P(v, axis === 'x' ? 0.1 : -0.1)], false);
    }
    for (let i = 1; i < stops.length; i++) {
      const len = stops[i] - stops[i - 1], mid = (stops[i] + stops[i - 1]) / 2;
      const f = Math.min(size, len * 0.42);
      if (f < 0.075) continue;
      const [x, z] = P(mid, -0.06), a = axis === 'z' ? ` transform="rotate(-90 ${X(x)} ${Z(z)})"` : '';
      t += label(x, z, m2(len), f, ` text-anchor="middle" stroke="none" fill="${DIM}" class="halo"${a}`);
    }
    return `<path d="${d}"/>${t}`;
  }
  function outerDims(): string {
    const uniq = (v: number[]) => [...new Set(v.map((k) => Math.round(k * 100) / 100))].sort((a, b) => a - b).filter((k, i, all) => !i || k - all[i - 1] > 0.02);
    const ends = main.flatMap((w) => [w.a, w.b]);
    let s = '';
    for (const axis of ['x', 'z'] as const) {
      const k = axis === 'x' ? 0 : 1, lot = axis === 'x' ? W : D, base = axis === 'x' ? D + road + 0.2 : -0.5, step = axis === 'x' ? 0.45 : -0.5;
      const rows: number[][] = [];
      if (ends.length) {
        const axes = uniq(ends.map((p) => p[k])), edge = axis === 'x' ? Math.max(...ends.map((p) => p[1])) : Math.min(...ends.map((p) => p[0]));
        const front = main.filter((w) => Math.abs(w.a[1 - k] - edge) < 0.02 && Math.abs(w.b[1 - k] - edge) < 0.02);
        const jambs = front.flatMap((w) => openings.filter((o) => o.wall === w.id).flatMap((o) => [o.at - o.width / 2, o.at + o.width / 2].map((v) => wallAt(w, v).pos[k])));
        if (jambs.length) rows.push(uniq([...jambs, ...front.flatMap((w) => [w.a[k], w.b[k]])]));
        if (axes.length > 2) rows.push(axes);
        rows.push([axes[0], axes[axes.length - 1]]);
      }
      rows.push([0, lot]);
      rows.slice(-4).forEach((r, i) => { if (r.length > 1 && r[r.length - 1] - r[0] > 0.05) s += chain(axis, base + step * i, r, 0.17, 0.12); });
    }
    return s;
  }
  /** Rantai bersih antarmuka dinding; tiap rantai menembus sebanyak mungkin ruang yang belum terukur. */
  function innerDims(list: Room[], ws: Wall[]): string {
    let s = '';
    for (const axis of ['x', 'z'] as const) {
      const k = axis === 'x' ? 0 : 1, todo = new Set(list);
      while (todo.size) {
        const r = [...todo].sort((a, b) => a.area - b.area)[0], v = r.polygon.map((p) => p[1 - k]), lo = Math.min(...v), hi = Math.max(...v);
        const at = axis === 'x' ? lo + Math.min(0.42, (hi - lo) * 0.3) : hi - Math.min(0.42, (hi - lo) * 0.3), big = 1000;
        const A: Vec2 = axis === 'x' ? [-big, at] : [at, -big], B: Vec2 = axis === 'x' ? [big, at] : [at, big];
        const faces: [number, number][] = [];
        for (const w of ws) {
          const p = wallPath(w);
          for (let i = 1; i < p.length; i++) {
            const hit = segmentHit(A, B, p[i - 1], p[i]);
            if (hit) { const half = w.thickness / 2 / Math.max(0.2, Math.abs(norm(sub(p[i], p[i - 1]))[1 - k])); faces.push([hit.point[k] - half, hit.point[k] + half]); }
          }
        }
        faces.sort((a, b) => a[0] - b[0]);
        todo.delete(r);
        for (let i = 1; i < faces.length; i++) {
          const a = faces[i - 1][1], b = faces[i][0], c: Vec2 = axis === 'x' ? [(a + b) / 2, at] : [at, (a + b) / 2];
          const inside = list.find((q) => pointInPolygon(c, q.polygon));
          if (b - a < 0.3 || !inside) continue;
          if (inside === r || todo.has(inside)) s += chain(axis, at, [a, b], 0.13);
          todo.delete(inside);
        }
      }
    }
    return s;
  }

  /* nama ruang */
  g('ruang', 'text-anchor="middle" fill="#2b2926"', rooms.map((r) => {
    const v = r.polygon.map((p) => p[0]), w = Math.max(...v) - Math.min(...v), c = labelSpot(r.polygon), size = Math.min(0.23, (w * 1.5) / Math.max(6, r.name.length));
    return label(c[0], c[1] - 0.02, r.name.toUpperCase(), size, ' font-weight="700" class="halo"') + label(c[0], c[1] + size, `${m2(r.area || area(r.polygon), 1)} m\u00b2`, size * 0.82, ' class="halo" fill="#5d574e"');
  }).join(''));

  /* utara, etiket, skala batang */
  const nx = W + 0.7, nz = -0.35;
  g('utara', `stroke="${INK}" stroke-width="1" fill="none"`, `<circle cx="${X(nx)}" cy="${Z(nz)}" r="${n(0.27 * S)}"/><path d="${pts([[nx, nz - 0.27], [nx + 0.12, nz + 0.2], [nx, nz + 0.1]])}" fill="${INK}"/><path d="${pts([[nx, nz - 0.27], [nx - 0.12, nz + 0.2], [nx, nz + 0.1]])}" fill="#fff"/>` + label(nx, nz + 0.5, 'U', 0.2, ` text-anchor="middle" stroke="none" fill="${INK}" font-weight="700"`));
  const tz = D + below, l0 = -left - padX + 0.35, r0 = l0 + pageW - 0.7, total = rooms.reduce((t, r) => t + r.area, 0);
  const bar = Math.max(2, Math.min(5, Math.floor(pageW / 4)));
  let ruler = '';
  for (let i = 0; i < bar; i++) ruler += `<path d="${pts([[r0 - bar + i, tz + 0.55], [r0 - bar + i + 1, tz + 0.55], [r0 - bar + i + 1, tz + 0.67], [r0 - bar + i, tz + 0.67]])}" fill="${i % 2 ? '#fff' : INK}" stroke="${INK}" stroke-width="1"/>`;
  for (let i = 0; i <= bar; i++) ruler += label(r0 - bar + i, tz + 0.9, i === bar ? `${i} m` : String(i), 0.16, ' text-anchor="middle"');
  g('etiket', `fill="${INK}"`, `<path d="${pts([[l0, tz + 0.12], [r0, tz + 0.12]], false)}" stroke="${INK}" stroke-width="2"/>`
    + label(l0, tz + 0.55, `DENAH ${level.name.toUpperCase()}`, 0.32, ' font-weight="700"')
    + label(l0, tz + 0.88, doc.name, 0.2, '')
    + label(l0, tz + 1.16, `Lahan ${m2(W)} \u00d7 ${m2(D)} m = ${m2(W * D, 1)} m\u00b2${total ? ` | luas ruang ${m2(total, 1)} m\u00b2` : ''} | elevasi ${level.elevation >= 0 ? '+' : '-'}${m2(Math.abs(level.elevation))}`, 0.15, ' fill="#5d574e"')
    + ruler + label(r0 - bar / 2, tz + 1.16, 'Skala batang, ukuran dalam meter', 0.13, ' text-anchor="middle" fill="#5d574e"'));

  const pw = n(pageW * S), ph = n(pageH * S), u = S / 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}" viewBox="0 0 ${pw} ${ph}" role="img" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif">`
    + `<title>${esc(`Denah ${level.name}, ${doc.name}`)}</title>`
    + `<defs><pattern id="gp-arsir" width="${n(5 * u)}" height="${n(5 * u)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="100%" height="100%" fill="#6b655d"/><path d="M0 0V${n(5 * u)}" stroke="#d8d2c8" stroke-width="${n(1.3 * u)}"/></pattern>`
    + `<pattern id="gp-batu" width="${n(0.4 * S)}" height="${n(0.2 * S)}" patternUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="#e6e2da"/><path d="M0 0H${n(0.4 * S)}M0 0V${n(0.1 * S)}M${n(0.2 * S)} ${n(0.1 * S)}V${n(0.2 * S)}M0 ${n(0.1 * S)}H${n(0.4 * S)}" stroke="#d3cdc2" fill="none"/></pattern>`
    + `<pattern id="gp-dek" width="${n(S)}" height="${n(0.14 * S)}" patternUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="#ead9c2"/><path d="M0 0H${n(S)}" stroke="#d3bb9b"/></pattern>`
    + `<pattern id="gp-air" width="${n(0.5 * S)}" height="${n(0.2 * S)}" patternUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="#cfe5ea"/><path d="M0 ${n(0.1 * S)}q${n(0.125 * S)} ${n(-0.08 * S)} ${n(0.25 * S)} 0t${n(0.25 * S)} 0" stroke="#9cc4cf" fill="none"/></pattern></defs>`
    + '<style>#perabot *,#bukaan *{vector-effect:non-scaling-stroke}.halo{paint-order:stroke;stroke:#fffdf9;stroke-width:3px;stroke-opacity:.85;stroke-linejoin:round}</style>'
    + out.join('') + '</svg>';
}

/** Perbesar poligon keluar sejauh d (untuk garis tritisan). */
function grow(p: Vec2[], d: number): Vec2[] {
  if (d <= 0 || p.length < 3) return p;
  let s = 0;
  for (let i = 0; i < p.length; i++) s += cross(p[i], p[(i + 1) % p.length]);
  const sg = Math.sign(s) || 1;
  return p.map((q, i) => {
    const a = norm(sub(q, p[(i + p.length - 1) % p.length])), b = norm(sub(p[(i + 1) % p.length], q));
    const na = mul(leftOf(a), sg), nb = mul(leftOf(b), sg), m = norm(add(na, nb)), k = Math.max(0.35, m[0] * na[0] + m[1] * na[1]);
    return add(q, mul(m, d / k));
  });
}

/** Titik di dalam poligon yang paling jauh dari tepi (pencarian kasar), agar nama ruang bentuk L tidak jatuh di luar. */
function labelSpot(p: Vec2[]): Vec2 {
  const c = centroid(p);
  if (p.length <= 4 && pointInPolygon(c, p)) return c;
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0;
  let best = c, score = -Infinity;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const q: Vec2 = [x0 + (w * i) / 16, z0 + (h * j) / 16];
    if (!pointInPolygon(q, p)) continue;
    let d = Infinity;
    // jarak mendatar dihitung lebih murah karena teks melebar ke samping
    for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length], e = sub(b, a), t = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1))); d = Math.min(d, Math.hypot((q[0] - a[0] - e[0] * t) * 0.6, q[1] - a[1] - e[1] * t)); }
    if (d - 0.05 * dist(q, c) > score) { score = d - 0.05 * dist(q, c); best = q; }
  }
  return best;
}

/* ------------------------------------------------------------------ PNG */

/** Ubah SVG denah menjadi PNG selebar `px` piksel. Hanya di browser. */
export async function svgToPng(svg: string, px: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error('Denah tidak bisa digambar.')); img.src = url; });
    const w = Math.max(16, Math.min(8192, Math.round(px))), h = Math.round((w * img.naturalHeight) / Math.max(1, img.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia.');
    ctx.fillStyle = '#fffdf9'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Gagal membuat PNG.'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

/* ------------------------------------------------------------------ peta mini */

export interface MapPerson { pos: Vec3; level?: Id | null; color?: string; active?: boolean }

/** Peta mini untuk kanvas kecil. Ukuran mengikuti ctx.canvas (piksel sebenarnya). */
export function drawMinimap(ctx: CanvasRenderingContext2D, doc: HouseDoc, lib: Lib, level: Id | null, people: readonly MapPerson[] = []): void {
  const { width: cw, height: ch } = ctx.canvas, { width: W, depth: D } = doc.lot, pad = Math.max(3, Math.min(cw, ch) * 0.04);
  const k = Math.min((cw - 2 * pad) / W, (ch - 2 * pad) / D);
  const lv = level ?? Object.values(doc.levels).find((l) => l.index === 0)?.id;
  const trace = (p: Vec2[], close: boolean) => { ctx.beginPath(); for (let i = 0; i < p.length; i++) if (i) ctx.lineTo(p[i][0], p[i][1]); else ctx.moveTo(p[i][0], p[i][1]); if (close) ctx.closePath(); };
  ctx.clearRect(0, 0, cw, ch);
  ctx.save();
  ctx.translate((cw - W * k) / 2, (ch - D * k) / 2);
  ctx.scale(k, k);
  ctx.fillStyle = '#dbe5c8'; ctx.fillRect(0, 0, W, D);
  const paint: Partial<Record<Slab['kind'], string>> = { foundation: '#efe9dd', floor: '#f7f2e8', deck: '#dcc5a4', path: '#cfc9be', pool: '#9fcbd8', water: '#9fcbd8', lawn: '#c3d6a4' };
  for (const s of Object.values(doc.slabs)) {
    const c = paint[s.kind];
    if (s.level !== lv || !c) continue;
    trace(s.polygon, true); ctx.fillStyle = c; ctx.fill();
  }
  ctx.fillStyle = 'rgba(120,108,92,.38)';
  for (const i of Object.values(doc.items)) {
    const m = i.level === lv ? lib.asset(i.asset) : undefined;
    if (!m || m.placement === 'ceiling' || m.placement === 'surface' || m.placement === 'wall') continue;
    const { min, max } = m.bbox;
    ctx.save(); ctx.translate(i.pos[0], i.pos[2]); ctx.rotate(-i.rot);
    ctx.fillRect(min[0], min[2], max[0] - min[0], max[2] - min[2]);
    ctx.restore();
  }
  ctx.lineCap = 'square';
  for (const w of Object.values(doc.walls)) {
    if (w.level !== lv) continue;
    trace(wallPath(w), false);
    ctx.strokeStyle = w.kind === 'fence' ? '#a49c8f' : '#4a443c'; ctx.lineWidth = Math.max(w.thickness, 1.2 / k); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  for (const o of Object.values(doc.openings)) {
    const w = doc.walls[o.wall];
    if (!w || w.level !== lv) continue;
    const { pos, dir } = wallAt(w, o.at);
    trace([sub(pos, mul(dir, o.width / 2)), add(pos, mul(dir, o.width / 2))], false);
    ctx.strokeStyle = o.sill > 0.05 ? '#8fc3d4' : '#f7f2e8'; ctx.lineWidth = Math.max(w.thickness, 1.2 / k); ctx.stroke();
  }
  for (const p of people) {
    const here = p.level === undefined || p.level === lv || p.level === null;
    ctx.globalAlpha = here ? 1 : 0.35;
    ctx.beginPath(); ctx.arc(p.pos[0], p.pos[2], (p.active ? 4.5 : 3.2) / k, 0, Math.PI * 2);
    ctx.fillStyle = p.color ?? '#d9622b'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4 / k; ctx.stroke();
  }
  ctx.restore();
}
