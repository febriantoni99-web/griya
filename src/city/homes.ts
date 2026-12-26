/**
 * Rumah warga untuk Mode Kota. Dokumennya HouseDoc biasa (bisa dibuka di Mode Bangun); bakeHome memanggangnya menjadi
 * geometri beratribut atlas kota per tahap pembangunan dan LOD.
 */
import * as THREE from 'three';
import type { AssetLibrary, HouseDoc, Id } from '../contracts';
import { partGeometry } from '../building/mesh/builder';
import { compact } from '../building/mesh/assetbatch';
import { bakeAsset } from '../engine/instancing';
import { BATAS, LOD_COUNT, STAGES, langkahBentuk } from './homes/bentuk';
import { DAFTAR, type CitizenHome } from './homes/daftar';
import { lookOf, type CityAtlas } from './view/atlas';

export type { CitizenHome } from './homes/daftar';
export const CITIZEN_HOMES: CitizenHome[] = DAFTAR;

/** Naikkan dua sentimeter supaya halaman tidak berebut kedalaman dengan tanah kota. */
const ANGKAT = 0.02;
type Potong = { mat: Id; geometry: THREE.BufferGeometry };
type Hasil = THREE.BufferGeometry[][];

/* ---- pekerjaan dicicil: paling lama beberapa milidetik per giliran ---- */
let mulai = 0;
/** potongan kerja terpanjang tanpa jeda (ms), untuk pengujian */
export const cicilan = { terlama: 0, apa: '' };
let nama = '';
const catat = (apa: string): void => { const n = performance.now() - mulai; if (n > cicilan.terlama) { cicilan.terlama = n; cicilan.apa = nama; } nama = apa; };
const jeda = (apa = ''): Promise<void> => { catat(apa); return new Promise((ok) => setTimeout(() => { mulai = performance.now(); ok(); }, 0)); };

/** LOD terendah model asli sebuah benda, dipecah per material. */
async function modelAsli(assets: AssetLibrary, id: Id, mats?: Record<Id, Id>): Promise<Potong[] | null> {
  const o = await assets.instantiate(id, mats);
  if (o.userData.placeholder) return null;
  return bakeAsset(o, 9).map((p) => ({ mat: p.material.name.replace(/^M_/, ''), geometry: compact(batas(p.geometry), false, false) }));
}
/** castAll menyimpan indeks bayangan di belakang indeks asli; yang dipakai hanya bagian aslinya. */
function batas(g: THREE.BufferGeometry): THREE.BufferGeometry { if (g.userData.own !== undefined) g.setDrawRange(0, g.userData.own as number); return g; }

const PENTING: [RegExp, number][] = [[/mobil/, 9], [/motor|sepeda/, 8], [/mangga|kelapa|ketapang/, 6], [/saung|gentong|air_mancur/, 5], [/pisang|kamboja|palem|bambu/, 4], [/bangku|kursi|jemuran|sangkar|gerobak/, 7]];
const nilai = (id: Id): number => PENTING.find(([re]) => re.test(id))?.[1] ?? 3;

async function panggang(atlas: CityAtlas, assets: AssetLibrary, id: Id): Promise<Hasil> {
  const home = CITIZEN_HOMES.find((h) => h.id === id);
  if (!home) throw new Error(`Rumah warga '${id}' tidak dikenal`);
  mulai = performance.now(); nama = id;
  const doc: HouseDoc = home.build(), out: Hasil = [], shift = new THREE.Matrix4().makeTranslation(-home.lot.width / 2, ANGKAT, -home.lot.depth / 2);
  for (let stage = 0; stage < STAGES; stage++) {
    out.push([]);
    for (let lod = 0; lod < LOD_COUNT; lod++) {
      await jeda(`${id}:${stage}:${lod}`);
      const kerja = langkahBentuk(doc, stage, lod, assets);
      let r = kerja.next();
      while (!r.done) { if (performance.now() - mulai > 4) await jeda(`${id}:${stage}:${lod}`); r = kerja.next(); }
      const { parts, benda } = r.value, list: Potong[] = parts.map((p) => ({ mat: p.mat, geometry: partGeometry(p) }));
      const tiruan = benda.map((d) => d.tiru.map((p) => ({ mat: p.mat, geometry: partGeometry(p) })));
      // kain dan daun digandakan atlas supaya terlihat dari dua sisi
      const ukur = (p: Potong[]) => p.reduce((n, { mat, geometry: g }) => n + ((g.index?.count ?? g.getAttribute('position').count) / 3) * (lookOf(mat, assets.materialMeta(mat)).double ? 2 : 1), 0);
      if (benda.length) {
        // Mulai dari semua bentuk sederhana, lalu tukar dengan model asli menurut kepentingannya selama masih muat.
        const biaya = tiruan.map(ukur), pakai: Potong[][] = [...tiruan];
        let total = ukur(list) + biaya.reduce((a, b) => a + b, 0);
        const urut = benda.map((_, i) => i).sort((a, b) => nilai(benda[b].item.asset) - nilai(benda[a].item.asset));
        for (const i of urut) {
          const { item, pos } = benda[i];
          await jeda(item.asset);
          const asli = await modelAsli(assets, item.asset, item.mats);
          mulai = performance.now();
          if (!asli) continue;
          const n = ukur(asli);
          if (total - biaya[i] + n > BATAS[0] - 40) continue;
          const m = new THREE.Matrix4().makeRotationY(item.rot).setPosition(pos[0], pos[1], pos[2]);
          for (const p of asli) p.geometry.applyMatrix4(m);
          total += n - biaya[i];
          pakai[i] = asli;
        }
        // Rumah yang rumit: buang hiasan terkecil sampai masuk anggaran.
        for (const i of [...urut].reverse()) if (total > BATAS[0] && pakai[i] === tiruan[i]) { total -= biaya[i]; pakai[i] = []; }
        list.push(...pakai.flat());
      }
      await jeda('gabung');
      for (const p of list) p.geometry.applyMatrix4(shift);
      const g = atlas.fuse(list);
      for (const p of list) p.geometry.dispose();
      g.name = `${id}:${stage}:${lod}`;
      out[stage].push(g);
    }
  }
  return out;
}

const simpan = new WeakMap<CityAtlas, Map<Id, Promise<Hasil>>>();
let antre: Promise<unknown> = Promise.resolve();
/** Geometri [tahap 0..4][lod 0..2] berpusat di tengah petak, muka ke +Z. Hasil disimpan per atlas; rumah dipanggang satu per satu. */
export function bakeHome(atlas: CityAtlas, assets: AssetLibrary, id: Id): Promise<Hasil> {
  let map = simpan.get(atlas);
  if (!map) simpan.set(atlas, (map = new Map()));
  let p = map.get(id);
  if (!p) {
    const kerja = antre.then(() => panggang(atlas, assets, id));
    antre = kerja.catch(() => undefined);
    map.set(id, (p = kerja));
    p.catch(() => map.delete(id));
  }
  return p;
}
