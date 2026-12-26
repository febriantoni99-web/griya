/** Rumah warga: dokumen rumah sungguhan yang lolos validasi, tahap pembangunan, dan anggaran segitiga. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterAll, describe, expect, it } from 'vitest';
import { KINDS, type Engine, type Manifest } from '../src/contracts';
import { parseHouse } from '../src/building/blueprint';
import { detectRooms } from '../src/building/rooms';
import { validateHouse } from '../src/building/validate';
import { bakeHome } from '../src/city/homes';
import { DAFTAR } from '../src/city/homes/daftar';
import { HOME_MODELS } from '../src/city/types';
import { createCityAtlas } from '../src/city/view/atlas';
import { createAssetLibrary } from '../src/engine/assets';
import { cataloged, realLib as lib } from './periksa-rumah';

describe('daftar', () => {
  it('memuat semua rumah warga pada HOME_MODELS', () => {
    expect(DAFTAR.map((h) => h.id)).toEqual(HOME_MODELS.map((h) => h.id));
    expect(DAFTAR.map((h) => h.name)).toEqual(HOME_MODELS.map((h) => h.name));
  });
});

describe.each(DAFTAR.map((h) => [h.id, h] as const))('%s', (_id, h) => {
  const doc = h.build();
  it('dokumen utuh dan tiap build() salinan baru', () => {
    expect(parseHouse(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    expect(h.build()).toEqual(doc);
    expect(h.build()).not.toBe(doc);
  });
  it('hanya memakai aset dan material katalog rumah', () => {
    const bad = new Set<string>();
    for (const a of [...Object.values(doc.items).map((i) => i.asset), ...Object.values(doc.openings).flatMap((o) => (o.asset ? [o.asset] : []))]) if (!cataloged.has(a) || ['city', 'vehicle', 'wearable'].includes(lib.asset(a)!.pack)) bad.add(a);
    for (const k of KINDS) for (const e of Object.values(doc[k])) for (const [f, v] of Object.entries(e)) if (/^mat/.test(f) && typeof v === 'string' && !lib.materialMeta(v)) bad.add(v);
    expect([...bad]).toEqual([]);
  });
  it('lolos validateHouse tanpa error, berpintu, berjendela, berkamar', () => {
    const issues = validateHouse(doc, lib);
    if (process.env.RINCI) for (const i of issues) console.log(h.id, i.severity, i.code, i.message, JSON.stringify(i.at?.map((v) => +v.toFixed(2))), i.refs.map((r) => r.id).join());
    expect(issues.filter((i) => i.severity === 'error').map((i) => `${i.code}: ${i.message} ${i.at?.map((v) => v.toFixed(2))}`)).toEqual([]);
    const use = detectRooms(doc, lib).map((r) => r.use);
    expect(use).toContain('tidur');
    expect(Object.values(doc.openings).filter((o) => o.sill === 0 && o.asset).length).toBeGreaterThan(1);
    expect(Object.values(doc.openings).filter((o) => o.sill > 0.05).length).toBeGreaterThan(3);
  });
});

describe('panggangan', () => {
  const manifest = JSON.parse(readFileSync('assets/metadata/manifest.json', 'utf8')) as Manifest;
  const engine = { quality: 'medium', renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, onFrame: () => () => {} } as unknown as Engine;
  const assets = createAssetLibrary(manifest, engine, {
    texture: async () => new THREE.Texture(),
    gltf: async (url) => { const b = readFileSync(url.replace(/^\.?\//, '')); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ''); },
  });
  const atlas = createCityAtlas(assets), rows: string[] = [];
  it.each(DAFTAR.map((h) => h.id))('%s: anggaran segitiga, ukuran, dan tahap yang makin lengkap', async (id) => {
    const g = await bakeHome(atlas, assets, id);
    expect(g).toHaveLength(5);

    rows.push(`${id} ${g.map((s) => s.map((x) => x.index!.count / 3).join('/')).join('  ')}`);
    for (const s of g) {
      expect(s).toHaveLength(3);
      s.forEach((x, lod) => {
        expect(x.index!.count / 3, `${id} lod ${lod}`).toBeLessThanOrEqual([6000, 2000, 500][lod]);
        expect(x.index!.count).toBeGreaterThan(60);
        for (const v of x.getAttribute('position').array) if (!Number.isFinite(v)) throw new Error('NaN');
        const b = x.boundingBox!;
        expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), `${id} lod ${lod}`).toBeLessThanOrEqual(7.85);
        expect(b.min.y).toBeGreaterThan(-0.6);
      });
      // LOD jauh tidak menyusutkan rumah
      if (s === g[4]) expect(s[2].boundingBox!.max.y).toBeGreaterThan(s[0].boundingBox!.max.y * 0.8);
    }
    const tinggi = g.map((s) => s[2].boundingBox!.max.y);
    expect(tinggi[1]).toBeGreaterThan(tinggi[0]); expect(tinggi[2]).toBeGreaterThan(tinggi[1] - 0.01); expect(tinggi[3]).toBeGreaterThan(tinggi[2]);
    expect(await bakeHome(atlas, assets, id)).toBe(g);
  }, 60000);
  afterAll(() => { if (process.env.RINCI) console.log(`SEGITIGA\n${rows.join('\n')}`); });
});