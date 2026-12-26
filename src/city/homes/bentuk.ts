/**
 * HouseDoc -> potongan mesh per tahap pembangunan dan tingkat rincian, tanpa WebGL.
 * Tahap: 0 pondasi, 1 rangka, 2 dinding, 3 atap, 4 jadi. Semua bentuk dibaca dari dokumen rumahnya sendiri.
 */
import type { AssetMeta, HouseDoc, Id, Item, Opening, Roof, Slab, Vec2, Vec3, Wall } from '../../contracts';
import { add, closestOnWall, dist, dot, leftOf, lerp2, mul, norm, openingTransform, pointInPolygon, signedArea, sub } from '../../building/geometry';
import { MeshBuilder, type Part } from '../../building/mesh/builder';
import { halfPlanes, triangles } from '../../building/mesh/poly';
import { roofComponents, roofParts } from '../../building/mesh/roof';
import { poolParts, slabParts, slabTop } from '../../building/mesh/slab';
import { wallParts } from '../../building/mesh/wall';
import { planWalls } from '../../building/mesh/wallplan';
import { TEPI, UJUNG } from './alat';
import { Rakit, bukaan, tiruan } from './rakit';

export const LOD_COUNT = 3, STAGES = 5;
export const BATAS = [6000, 2000, 500] as const;
export interface Lib { asset(id: Id): AssetMeta | undefined }
/** Benda halaman yang sebaiknya memakai model aslinya (LOD0) selama anggaran masih ada; `tiru` = pengganti sederhananya. */
export interface Benda { item: Item; pos: Vec3; tiru: Part[] }
export interface Bentuk { parts: Part[]; benda: Benda[] }

const UP: Vec3 = [0, 1, 0];
export const segitiga = (parts: Part[]): number => parts.reduce((s, p) => s + p.pos.length / 9, 0);

function naik(parts: Part[], dy: number): Part[] {
  if (dy) for (const p of parts) for (let i = 1; i < p.pos.length; i += 3) p.pos[i] += dy;
  return parts;
}
/** Buang segitiga yang tidak lolos `keep` (menerima normal). */
function saring(parts: Part[], keep: (nx: number, ny: number, nz: number) => boolean): Part[] {
  return parts.map((p) => {
    const at: number[] = [];
    for (let i = 0; i < p.pos.length; i += 9) if (keep(p.nor[i], p.nor[i + 1], p.nor[i + 2])) at.push(i);
    const pick = (a: Float32Array, n: number) => { const o = new Float32Array(at.length * n * 3); at.forEach((i, k) => o.set(a.subarray((i / 3) * n, (i / 3) * n + n * 3), k * n * 3)); return o; };
    return { mat: p.mat, pos: pick(p.pos, 3), nor: pick(p.nor, 3), uv: pick(p.uv, 2), side: new Uint8Array(at.length), floor: null };
  }).filter((p) => p.pos.length);
}

export function bentukRumah(doc: HouseDoc, stage: number, lod: number, lib: Lib): Bentuk {
  const kerja = langkahBentuk(doc, stage, lod, lib);
  for (;;) { const r = kerja.next(); if (r.done) return r.value; }
}
/** Sama dengan bentukRumah, tetapi berhenti sejenak di antara potongan supaya pemanggil bisa mencicilnya. */
export function* langkahBentuk(doc: HouseDoc, stage: number, lod: number, lib: Lib): Generator<void, Bentuk> {
  const b = new Rakit(), out: Part[] = [], benda: Benda[] = [], jadi = stage === 4;
  const levels = Object.values(doc.levels).filter((l) => l.elevation > -0.5).sort((p, q) => p.elevation - q.elevation), el = (id: Id) => doc.levels[id].elevation, ada = new Set(levels.map((l) => l.id));
  const slabs = Object.values(doc.slabs).filter((s) => ada.has(s.level)), walls = Object.values(doc.walls).filter((w) => ada.has(w.level)), dasar = levels[0].id;
  const solid = walls.filter((w) => w.kind !== 'fence'), luar = solid.filter((w) => w.kind === 'wall'), kayu = /^(bambu|kayu|dek)/.test(luar[0]?.matA ?? '');
  const kolomMat: Id = kayu ? 'kayu_pinus' : 'beton_ekspos', box = batasRumah(luar);

  /* ---- tanah, pondasi, pelat ---- */
  if (!jadi) b.face('tanah', [[TEPI, 0.02, UJUNG], [UJUNG, 0.02, UJUNG], [UJUNG, 0.02, TEPI], [TEPI, 0.02, TEPI]], UP, (p) => [p[0], -p[2]]);
  for (const s of slabs) {
    yield;
    const y = el(s.level), tanahan = s.kind === 'path' || s.kind === 'lawn';
    if (s.kind === 'ceiling' || (tanahan && !jadi)) continue;
    if (s.kind === 'pool') {
      if (!jadi) { if (stage > 0) datar(b, s, y, 'batu_kali', 0.04); continue; }
      if (lod === 2) { datar(b, s, y, s.matSide, 0.05); air(b, s); continue; }
      const p = poolParts(s, y);
      if (p) out.push(...naik([...p.rim, ...p.water], y).map((q) => ({ ...q, pos: q.pos.map((v, i) => (i % 3 === 1 && q.mat === 'air' ? 0.045 : v)) })));
      continue;
    }
    if (s.level === dasar && s.kind === 'floor' && (jadi || stage === 0)) continue;
    if (s.level !== dasar && stage < 2) continue;
    if (s.kind === 'deck' && stage === 0) continue;
    if (tanahan && y + s.offset < 0.12) { datar(b, s, y, s.mat, y + slabTop(s, y)); continue; }
    if (lod === 2) { if (s.kind === 'foundation' ? false : s.kind !== 'floor' || s.level !== dasar) kulit(b, s, y); continue; }
    out.push(...saring(naik(slabParts(s, y), y), (_x, ny) => s.level !== dasar || ny > -0.5));
  }

  /* ---- dinding dan bukaan ---- */
  const ops = Object.values(doc.openings), opsOf = (id: Id): Opening[] => ops.filter((o) => o.wall === id);
  if (stage > 0) for (const lv of levels) {
    if (stage === 1 && lv.id !== dasar) continue;
    const keep = solid.filter((w) => w.level === lv.id && (w.kind === 'wall' || (!jadi && lod === 0)));
    const cut = (w: Wall): Wall => (stage === 1 ? { ...w, height: Math.min(w.height, w.kind === 'wall' ? 1 : 0.6) } : w);
    const potong = (w: Wall) => { const t = cut(w).height; return opsOf(w.id).flatMap((o) => (o.sill > t - 0.06 ? [] : [{ ...o, height: Math.min(o.height, t - o.sill) }])); };
    if (lod === 2) { for (const w of keep) { const c = cut(w), d = norm(sub(w.b, w.a)), n = leftOf(d), e = w.kind === 'wall' ? w.thickness / 2 : 0, t = mul(n, w.thickness / 2), y = lv.elevation + w.base; b.upright(w.matA, add(add(w.a, t), mul(d, -e)), add(add(w.b, t), mul(d, e)), y, y, y + c.height, y + c.height, n); } } else {
      const now = keep.map(cut), byId = new Map(keep.map((w) => [w.id, potong(w)])), plans = planWalls(now, (id) => byId.get(id) ?? []);
      yield;
      for (const w of now) {
        yield;
        let parts = naik(wallParts(w, plans.get(w.id)!, lod === 0 || !jadi ? byId.get(w.id)! : []), lv.elevation);
        if (jadi || (lod && stage > 1)) { const n = leftOf(norm(sub(w.b, w.a))); parts = saring(parts, (x, y, z) => y > -0.5 && x * n[0] + z * n[1] > -0.5); }
        out.push(...parts);
      }
    }
    yield;
    if (stage < 2) continue;
    for (const w of keep) if (w.kind === 'wall') for (const o of opsOf(w.id)) {
      if (!o.asset || (lod > 0 && !jadi) || (lod === 2 && o.width * o.height < 0.5)) continue;
      const t = openingTransform(w, { at: o.at, flip: false });
      bukaan(b, lib.asset(o.asset), o.asset, t.pos, t.dir, o.width, o.height, lv.elevation + w.base + o.sill, w.thickness, lod, !jadi);
    }
  }

  /* ---- kolom praktis saat rangka ---- */
  if (stage > 0 && !jadi && lod < 2) {
    const seen = new Set<string>();
    for (const w of luar) for (const p of [w.a, w.b]) {
      const key = `${w.level}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
      if (seen.has(key) || (stage === 1 && w.level !== dasar)) continue;
      seen.add(key);
      const y = el(w.level) + w.base, r = kayu ? 0.06 : 0.085;
      b.balok(kolomMat, p, [1, 0], r, r, y, y + w.height + (stage === 1 ? 0 : 0.02), 'LREST');
    }
    if (stage === 1) for (const w of luar) if (w.level === dasar) { const y = el(w.level) + w.base + w.height; b.balok(kolomMat, lerp2(w.a, w.b, 0.5), norm(sub(w.b, w.a)), dist(w.a, w.b) / 2, 0.06, y - 0.16, y, 'LRTD'); }
  }

  /* ---- kolom, balok, pagar tangan ---- */
  if (stage > 0) {
    for (const c of Object.values(doc.columns)) {
      if (!ada.has(c.level) || (stage === 1 && c.level !== dasar) || (jadi && dalam(slabs, c.level, c.pos))) continue;
      const y = el(c.level), r = c.size[0] / 2;
      if (c.round && lod === 0) { b.silinder(c.mat, c.pos, r, y, y + c.height, 10, false); for (const [q, t] of [[y, 0.14], [y + c.height - 0.12, 0.12]]) b.balok(c.mat, c.pos, [1, 0], r + 0.05, r + 0.05, q, q + t, 'LRESTD'); }
      else { b.balok(c.mat, c.pos, [1, 0], r, c.size[1] / 2, y, y + c.height, 'LRES'); if (lod === 0 && r > 0.07) b.balok(c.mat, c.pos, [1, 0], r + 0.03, r + 0.03, y, y + 0.12); }
    }
    if (lod < 2) for (const e of Object.values(doc.beams)) {
      if (!ada.has(e.level) || (jadi && dalam(slabs, e.level, lerp2(e.a, e.b, 0.5)))) continue;
      const y = el(e.level) + e.top; b.balok(e.mat, lerp2(e.a, e.b, 0.5), norm(sub(e.b, e.a)), dist(e.a, e.b) / 2, e.width / 2, y - e.depth, y, 'LRESTD');
    }
  }
  if (jadi && lod < 2) for (const r of Object.values(doc.railings)) {
    if (!ada.has(r.level)) continue;
    for (let i = 1; i < r.path.length; i++) {
      const p = r.path[i - 1], q = r.path[i], L = dist(p, q), m = lerp2(p, q, 0.5), y = el(r.level);
      if (L < 0.05 || dalam(slabs, r.level, m)) continue;
      const d = norm(sub(q, p)), t = r.style === 'kayu' ? 0.035 : 0.025;
      b.balok(r.mat, m, d, L / 2, t, y + r.height - 0.05, y + r.height, 'LRT');
      const n = Math.max(1, Math.round(L / (lod ? 2.4 : 1.2)));
      for (let k = 0; k <= n; k++) b.balok(r.mat, lerp2(p, q, k / n), d, t, t, y, y + r.height, 'LRES');
      if (r.style === 'kaca') { for (const s of [1, -1]) b.upright('cermin', p, q, y + 0.08, y + 0.08, y + r.height - 0.06, y + r.height - 0.06, mul(leftOf(d), s)); }
      else for (const h of lod ? [0.5] : [0.15, 0.42, 0.69]) b.balok(r.mat, m, d, L / 2, t * 0.6, y + h, y + h + 0.045, 'LRT');
    }
  }

  /* ---- atap ---- */
  if (stage >= 3) for (const [i, r] of Object.values(doc.roofs).filter((q) => ada.has(q.level)).entries()) { yield; atap(out, b, r, el(r.level), luar, stage, lod, i); }
  yield;

  /* ---- pagar ---- */
  if (jadi) for (const w of walls) if (w.kind === 'fence') pagar(b, w, el(w.level) + w.base, lod);

  /* ---- benda halaman ---- */
  if (jadi) for (const it of Object.values(doc.items)) {
    const m = lib.asset(it.asset);
    if (!m || !ada.has(it.level) || it.parent || ['wall', 'ceiling', 'surface', 'opening'].includes(m.placement) || dalam(slabs, it.level, [it.pos[0], it.pos[2]])) continue;
    const y = el(it.level) + it.pos[1];
    if (y > 0.8 && lod === 2) continue;
    const c = new Rakit(), ok = tiruan(c, it.asset, m, it.pos[0], it.pos[2], y, it.rot, lod), tiru = ok ? c.build() : [];
    if (lod === 0 && !/tandon|gerbang/.test(it.asset)) benda.push({ item: it, pos: [it.pos[0], y, it.pos[2]], tiru });
    else out.push(...tiru);
  } else if (lod < 2) { bahan(b, luar, box, stage, lod); if (stage > 0) perancah(b, box, stage, levels.at(-1)!.elevation + levels.at(-1)!.height, lod); }
  else if (stage < 3) { b.balok('pasir', [2, 13.6], [1, 0], 0.9, 0.7, 0.02, 0.6); b.balok(luar[0]?.matA ?? 'bata_merah', [13.6, 13.4], [1, 0], 0.7, 0.45, 0.02, 0.8); }

  yield;
  return { parts: gabung([...out, ...b.build()]), benda };
}

/** Titik berada di dalam ruang (di atas pelat lantai, bukan teras). */
function dalam(slabs: Slab[], level: Id, p: Vec2): boolean {
  return slabs.some((s) => s.level === level && s.kind === 'floor' && pointInPolygon(p, s.polygon)) && !slabs.some((s) => s.level === level && s.kind === 'deck' && pointInPolygon(p, s.polygon));
}
function batasRumah(ws: Wall[]): [number, number, number, number] {
  const p = ws.flatMap((w) => [w.a, w.b]);
  return [Math.min(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[0])), Math.max(...p.map((v) => v[1]))];
}
function datar(b: MeshBuilder, s: Slab, _y: number, mat: Id, top: number): void { b.flat(mat, triangles(s.polygon), top, true); }
function air(b: MeshBuilder, s: Slab): void {
  const xs = s.polygon.map((p) => p[0]), zs = s.polygon.map((p) => p[1]), x0 = Math.min(...xs) + 0.25, x1 = Math.max(...xs) - 0.25, z0 = Math.min(...zs) + 0.25, z1 = Math.max(...zs) - 0.25;
  b.face('air', [[x0, 0.08, z1], [x1, 0.08, z1], [x1, 0.08, z0], [x0, 0.08, z0]], UP, (p) => [p[0], -p[2]]);
}
/** Pelat jauh: muka atas dan tepinya saja. */
function kulit(b: MeshBuilder, s: Slab, y: number): void {
  const top = y + slabTop(s, y), low = Math.max(0, top - s.thickness), sg = signedArea(s.polygon) > 0 ? 1 : -1;
  if (s.kind !== 'floor') datar(b, s, y, s.mat, top);
  s.polygon.forEach((a, i) => { const c = s.polygon[(i + 1) % s.polygon.length]; if (dist(a, c) > 0.5) b.upright(s.matSide, a, c, low, low, top, top, mul(leftOf(norm(sub(c, a))), sg)); });
}

function gewel(r: Roof, luar: Wall[]): Id {
  const ws = luar.filter((w) => w.level === r.level);
  let best = r.matUnder, d = 0.4;
  for (let i = 0; i < r.polygon.length; i++) {
    const a = r.polygon[i], c = r.polygon[(i + 1) % r.polygon.length], m = lerp2(a, c, 0.5), along = norm(sub(c, a)), ridge: Vec2 = [Math.cos(r.ridge), Math.sin(r.ridge)];
    if (Math.abs(dot(along, ridge)) > 0.5) continue;                     // gewel hanya di ujung nok
    for (const w of ws) { const q = closestOnWall(w, m); if (q.dist < d) { d = q.dist; best = w.matA; } }
  }
  return best;
}
const TANPA_NOK = 'atap_warga';
function atap(out: Part[], b: Rakit, r: Roof, y: number, luar: Wall[], stage: number, lod: number, no: number): void {
  const base = y + r.offset, comps = roofComponents(r), g = gewel(r, luar), datarSaja = r.type === 'flat';
  const evalAt = (h: number[], p: Vec2) => h[0] * p[0] + h[1] * p[1] + h[2];
  if (stage === 3) {
    // rangka: kaso searah kemiringan dan reng melintang; sebagian bidang sudah tertutup
    const kayu: Id = /spandek/.test(r.mat) || datarSaja ? 'baja_hitam' : 'kayu_pinus';
    comps.forEach((c) => c.pieces.forEach((p, i) => {
      const s = Math.hypot(p.h[0], p.h[1]), up: Vec2 = s > 1e-3 ? [p.h[0] / s, p.h[1] / s] : [1, 0], across = leftOf(up);
      if (!datarSaja && (i + no) % 2 === 0) { b.face(r.mat, p.poly.map((q) => [q[0], base + evalAt(p.h, q) + 0.14, q[1]] as Vec3), norm3([-p.h[0], 1, -p.h[1]]), (q) => [q[0] * across[0] + q[2] * across[1], (q[0] * up[0] + q[2] * up[1]) * Math.hypot(1, s)]); b.face(r.matUnder, p.poly.map((q) => [q[0], base + evalAt(p.h, q) + 0.13, q[1]] as Vec3), norm3([p.h[0], -1, p.h[1]]), (q) => [q[0], q[2]]); }
      if (lod === 2) return;
      for (const [n, step, lift, rr] of [[across, lod ? 1.3 : 0.9, 0, 0.05], [up, lod ? 2.6 : 0.9, 0.08, 0.03]] as [Vec2, number, number, number][]) {
        const t = p.poly.map((q) => dot(q, n)), d: Vec2 = leftOf(n);
        for (let k = Math.ceil((Math.min(...t) + 0.05) / step) * step; k < Math.max(...t) - 0.04; k += step) {
          let a = -1e3, z = 1e3;
          for (const h of halfPlanes(p.poly)) { const e = dot(d, h.n), w = h.d - dot(n, h.n) * k; if (Math.abs(e) < 1e-9) { if (w < 0) z = -1e4; } else if (e > 0) z = Math.min(z, w / e); else a = Math.max(a, w / e); }
          if (z - a < 0.2) continue;
          const P = (v: number): Vec3 => { const q = add(mul(n, k), mul(d, v)); return [q[0], base + evalAt(p.h, q) + lift, q[1]]; };
          b.batang(kayu, P(a), P(z), rr);
        }
      }
    }));
    if (!datarSaja) out.push(...naik(roofParts({ ...r, thickness: 0.03 }, { gable: g }).filter((p) => p.mat === g && g !== r.matUnder && g !== r.mat), y));
    return;
  }
  if (lod === 0) { out.push(...naik(roofParts({ ...r, mat: TANPA_NOK }, { gable: g }), y).map((p) => (p.mat === TANPA_NOK ? { ...p, mat: r.mat } : p))); return; }
  for (const c of comps) {
    const T = Math.max(0.05, r.thickness) + (datarSaja ? 0.12 : 0.02);
    for (const p of c.pieces) {
      const s = Math.hypot(p.h[0], p.h[1]), up: Vec2 = s > 1e-3 ? [p.h[0] / s, p.h[1] / s] : [0, -1], across: Vec2 = [-up[1], up[0]];
      const uv = (q: Vec3): Vec2 => [q[0] * across[0] + q[2] * across[1], (q[0] * up[0] + q[2] * up[1]) * Math.hypot(1, s)];
      b.face(r.mat, p.poly.map((q) => [q[0], base + evalAt(p.h, q) + T, q[1]] as Vec3), norm3([-p.h[0], 1, -p.h[1]]), uv);
      if (lod === 1 && r.overhang > 0.1) b.face(r.matUnder, p.poly.map((q) => [q[0], base + evalAt(p.h, q), q[1]] as Vec3), norm3([p.h[0], -1, p.h[1]]), uv);
    }
    // lisplang dan gewel: di atas tiap tepi, tinggi permukaan dibaca pada titik tepi dan puncaknya
    const tepi = (poly: Vec2[], skip: boolean[], mat: Id, faces: typeof c.pieces, rendah: (h: number) => number, tinggi: (h: number) => number) => poly.forEach((a, i) => {
      if (skip[i]) return;
      const z = poly[(i + 1) % poly.length], n = leftOf(norm(sub(z, a))), L = dist(a, z), hAt = (t: number) => { const q = lerp2(a, z, t), inn = add(q, mul(n, -0.02)); let h = Infinity; for (const f of faces) if (pointInPolygon(lerp2(inn, lerp2(a, z, 0.5), 0.002), f.poly)) h = Math.min(h, evalAt(f.h, q)); return h === Infinity ? 0 : h; };
      const puncak = Math.abs(hAt(0.5) - hAt(0.001)) > 0.05 ? [0, 0.5, 1] : [0, 1];
      for (let k = 1; k < puncak.length; k++) {
        const t0 = puncak[k - 1], t1 = puncak[k], h0 = hAt(Math.min(0.999, Math.max(0.001, t0))), h1 = hAt(Math.min(0.999, Math.max(0.001, t1)));
        b.upright(mat, lerp2(a, z, t0), lerp2(a, z, t1), base + rendah(h0), base + rendah(h1), base + tinggi(h0), base + tinggi(h1), n, L * t0);
      }
    });
    if (lod === 1 || datarSaja) tepi(c.outline, c.skip, r.matUnder, c.pieces, (h) => h - 0.03, (h) => h + T);
    if (!datarSaja) tepi(c.wall, c.wallSkip, g, c.faces, () => 0, (h) => Math.max(0, h));
  }
}
const norm3 = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function pagar(b: Rakit, w: Wall, y: number, lod: number): void {
  const L = dist(w.a, w.b), d = norm(sub(w.b, w.a)), m = lerp2(w.a, w.b, 0.5), kayu = /^(kayu|bambu)/.test(w.matA), t = 0.06, top = y + w.height;
  if (L < 0.1) return;
  if (lod === 2) { const n = leftOf(d), s = dot(n, sub(m, [8, 8])) > 0 ? 1 : -1; b.upright(w.matA, w.a, w.b, y, y, top, top, mul(n, s)); return; }   // dari jauh cukup muka luarnya
  if (!kayu || lod === 1) {
    b.balok(w.matA, m, d, L / 2, t, y, top, 'LREST');
    if (lod) return;
    b.balok('beton_halus', m, d, L / 2 + 0.03, t + 0.03, top, top + 0.05, 'LREST');
    const n = Math.max(1, Math.round(L / 3.2));
    for (let i = 0; i <= n; i++) b.balok(w.matA, lerp2(w.a, w.b, i / n), d, 0.11, 0.11, y, top + 0.14, 'LREST');
    return;
  }
  const n = Math.max(1, Math.round(L / 2.4)), k = Math.max(2, Math.round(L / 0.3)), nl = leftOf(d);
  for (let i = 0; i <= n; i++) b.balok(w.matA, lerp2(w.a, w.b, i / n), d, 0.05, 0.05, y, top + 0.08, 'LREST');
  for (const h of [0.28, 0.74]) b.balok(w.matA, m, d, L / 2, 0.02, y + w.height * h, y + w.height * h + 0.06, 'LRT');
  for (let i = 0; i < k; i++) { const p = lerp2(w.a, w.b, (i + 0.5) / k), a = add(p, mul(d, -0.055)), c = add(p, mul(d, 0.055)), h = top - (i % 2) * 0.05; for (const s of [1, -1]) b.upright(w.matA, add(a, mul(nl, s * 0.025)), add(c, mul(nl, s * 0.025)), y + 0.05, y + 0.05, h, h, mul(nl, s)); }
}

/** Tumpukan bahan sesuai material dinding rumahnya. */
function bahan(b: Rakit, luar: Wall[], box: [number, number, number, number], stage: number, lod: number): void {
  const mat = luar[0]?.matA ?? 'bata_merah', kayu = /^(bambu|kayu|dek)/.test(mat), sisa = 1 - stage * 0.24, x = box[2] > 12.2 ? 14.6 : 14, seg = lod ? 5 : 8;
  // gundukan pasir
  const c: Vec2 = [Math.max(1.4, box[0] - 1.7), 13.9], R = 1.1 * Math.sqrt(sisa), H = 0.85 * sisa;
  for (let i = 0; i < seg; i++) { const a0 = (i / seg) * 6.2832, a1 = ((i + 1) / seg) * 6.2832, P = (a: number): Vec3 => [c[0] + Math.cos(a) * R, 0.02, c[1] + Math.sin(a) * R], N = (a: number): Vec3 => norm3([Math.cos(a), 1.1, Math.sin(a)]); b.tri('pasir', P(a0), P(a1), [c[0], H, c[1]], N(a0), N(a1), UP, [0, 0], [1, 0], [0.5, 1]); }
  const e: Vec2 = [0, 1];
  if (kayu) for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) { if (l / 3 >= sisa) continue; const s = x - 0.3 + (i + l / 2) * 0.17; if (mat === 'bambu') b.batang('bambu', [s, 0.1 + l * 0.14, 11.2], [s, 0.1 + l * 0.14, 14.8], 0.065); else b.balok(mat, [s, 13], e, 1.7, 0.07, 0.04 + l * 0.12, 0.14 + l * 0.12, 'LREST'); }
  else {
    const bata: Id = /^(bata|batu)/.test(mat) ? mat : 'bata_merah';
    for (const [i, k] of [[0, 0], [1, 0], [0, 1]]) { const h = 0.9 * sisa - i * 0.12 - k * 0.2; if (h > 0.1) b.balok(bata, [x - 0.15 + k * 0.02, 12 + i * 1.15 + k * 2.2], e, 0.48, 0.42, 0.02, 0.02 + h); }
    b.balok('beton_halus', [c[0] + 0.1, 11.7], [1, 0], 0.55, 0.4, 0.02, 0.1 + 0.5 * sisa);      // zak semen
  }
  b.balok('kayu_pinus', [c[0], 10.4], e, 1, 0.3, 0.02, 0.06 + 0.3 * sisa, 'LREST');
  if (stage === 0) {
    // patok dan benang bowplank mengikuti tapak rumah
    const q = 0.55, x0 = Math.max(0.3, box[0] - q), z0 = Math.max(0.3, box[1] - q), x1 = Math.min(15.7, box[2] + q), z1 = Math.min(15.7, box[3] + q), P: Vec2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    P.forEach((p, i) => { b.balok('kayu_pinus', p, [1, 0], 0.035, 0.035, 0, 0.85, 'LREST'); const z = P[(i + 1) % 4]; b.balok('kayu_pinus', lerp2(p, z, 0.5), norm(sub(z, p)), dist(p, z) / 2, 0.012, 0.62, 0.72, 'LRT'); });
  }
}
/** Perancah bambu keliling; tingginya mengikuti tahap. */
function perancah(b: Rakit, box: [number, number, number, number], stage: number, puncak: number, lod: number): void {
  const q = 0.75, x0 = Math.max(0.4, box[0] - q), z0 = Math.max(0.4, box[1] - q), x1 = Math.min(15.6, box[2] + q), z1 = Math.min(15.6, box[3] + q), top = stage === 1 ? 2.9 : Math.max(3, puncak + (stage === 3 ? 0.4 : 0.1)), r = 0.045;
  const P: Vec2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lantai = Math.max(1, Math.floor(top / 1.75));
  P.forEach((p, i) => {
    if (stage === 3 && i % 2 === 0 && i > 0) return;                    // sisi depan sudah dibongkar agar atap terlihat
    const z = P[(i + 1) % 4], L = dist(p, z), n = Math.max(1, Math.round(L / (lod ? 3.4 : 2.1)));
    for (let k = 0; k < n; k++) { const c = lerp2(p, z, k / n); b.batang('bambu', [c[0], 0, c[1]], [c[0] + 0.05, top + (k % 2) * 0.25, c[1] + 0.04], r); }
    for (let l = 1; l <= lantai; l++) {
      const y = l * 1.7; b.batang('bambu', [p[0], y, p[1]], [z[0], y + 0.05, z[1]], r * 0.9);
      if (i !== 1 && l < lantai + 1 && lod === 0) { const d = norm(sub(z, p)), c = add(lerp2(p, z, 0.5), mul(leftOf(d), -0.25)); b.balok('kayu_pinus', c, d, L * 0.42, 0.2, y + 0.06, y + 0.1, 'LRESTD'); }
    }
    if (lod === 0) b.batang('bambu', [p[0], 0.1, p[1]], [lerp2(p, z, 0.4)[0], Math.min(top, 3.2), lerp2(p, z, 0.4)[1]], r * 0.8);
  });
}

/** Satu potongan per material. */
export function gabung(parts: Part[]): Part[] {
  const by = new Map<Id, Part[]>();
  for (const p of parts) { if (!p.pos.length) continue; const l = by.get(p.mat); if (l) l.push(p); else by.set(p.mat, [p]); }
  const join = (l: Float32Array[]) => { const o = new Float32Array(l.reduce((s, a) => s + a.length, 0)); let k = 0; for (const a of l) { o.set(a, k); k += a.length; } return o; };
  return [...by].map(([mat, l]) => ({ mat, pos: join(l.map((p) => p.pos)), nor: join(l.map((p) => p.nor)), uv: join(l.map((p) => p.uv)), side: new Uint8Array(0), floor: null }));
}
