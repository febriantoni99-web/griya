import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { AssetMeta, Engine, Manifest, MaterialMeta } from '../src/contracts';
import { assetUrl, createAssetLibrary, createLimiter, lodDistances, type AssetLoaders } from '../src/engine/assets';
import { StaticBatch, bakeAsset } from '../src/engine/instancing';
import materials from '../scripts/blender/materials.json';

const meta = (id: string) => JSON.parse(readFileSync(`assets/metadata/_contoh/${id}.json`, 'utf8')) as AssetMeta;
const manifest = (): Manifest => ({
  version: 1, generatedAt: '', assets: [meta('contoh_sofa'), meta('contoh_pintu')],
  materials: (structuredClone(materials) as unknown as MaterialMeta[]).map((m) => (m.id === 'kain_abu' ? { ...m, maps: { color: '/t/c.jpg', normal: '/t/n.jpg', orm: '/t/o.jpg' } } : m)),
});
function fakeEngine() {
  const frames: (() => void)[] = [];
  const e = { quality: 'medium', renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, onFrame: (f: () => void) => { frames.push(f); return () => {}; } };
  return { engine: e as unknown as Engine, setQuality: (q: string) => { e.quality = q; for (const f of frames) f(); } };
}
async function readGlb(url: string) {
  const b = readFileSync(url.replace(/^\.?\//, ''));
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
}
function setup(over: Partial<AssetLoaders> = {}) {
  const loaders = { gltf: vi.fn(over.gltf ?? readGlb), texture: vi.fn(over.texture ?? (async () => new THREE.Texture())) };
  const { engine, setQuality } = fakeEngine();
  return { lib: createAssetLibrary(manifest(), engine, loaders), loaders, setQuality };
}
const meshes = (o: THREE.Object3D) => { const l: THREE.Mesh[] = []; o.traverse((x) => { if ((x as THREE.Mesh).isMesh) l.push(x as THREE.Mesh); }); return l; };
const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0)); };

let warn: MockInstance;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { warn.mockRestore(); });

describe('assetUrl', () => {
  it('benar untuk base dev, build, dan subfolder', () => {
    expect(assetUrl('/assets/a.glb', '/')).toBe('/assets/a.glb');
    expect(assetUrl('/assets/a.glb', './')).toBe('./assets/a.glb');
    expect(assetUrl('/assets/a.glb', '/griya')).toBe('/griya/assets/a.glb');
    expect(assetUrl('blob:http://x/1', './')).toBe('blob:http://x/1');
  });
});

describe('antrean muat', () => {
  it('tidak pernah melebihi batas dan tetap jalan setelah kegagalan', async () => {
    const run = createLimiter(3);
    let now = 0, peak = 0;
    const jobs = Array.from({ length: 20 }, (_, i) => run(async () => {
      peak = Math.max(peak, ++now); await flush(); now--;
      if (i % 4 === 0) throw new Error('x');
      return i;
    }));
    const r = await Promise.allSettled(jobs);
    expect(peak).toBe(3);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(15);
  });
});

describe('material', () => {
  it('bersama, memakai tile dalam meter, dan tekstur menyusul', async () => {
    const { lib, loaders } = setup(), m = lib.material('kain_abu') as THREE.MeshStandardMaterial;
    expect(lib.material('M_kain_abu')).toBe(m);
    expect(m.map).toBeNull();
    expect(m.color.getHexString()).toBe('8f9090');
    await flush();
    expect(loaders.texture).toHaveBeenCalledTimes(3);
    expect(m.map!.repeat.x).toBeCloseTo(1 / 0.4);
    expect(m.map!.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(m.normalMap!.colorSpace).toBe(THREE.NoColorSpace);
    expect(m.roughnessMap).toBe(m.aoMap);
    expect(m.color.getHexString()).toBe('ffffff');
  });
  it('tekstur gagal: warna cadangan dipertahankan', async () => {
    const { lib } = setup({ texture: () => Promise.reject(new Error('404')) }), m = lib.material('kain_abu') as THREE.MeshStandardMaterial;
    await flush();
    expect(m.map).toBeNull();
    expect(m.color.getHexString()).toBe('8f9090');
    expect(m.roughness).toBeCloseTo(0.95);
  });
  it('id tidak dikenal memperingatkan sekali', () => {
    const { lib } = setup();
    expect(lib.material('tidak_ada')).toBe(lib.material('tidak_ada'));
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('anisotropy mengikuti kualitas dan batas perangkat', async () => {
    const { lib, setQuality } = setup(), m = lib.material('kain_abu') as THREE.MeshStandardMaterial;
    await flush();
    expect(m.map!.anisotropy).toBe(4);
    setQuality('ultra');
    expect(m.map!.anisotropy).toBe(8);
  });
});

describe('instantiate', () => {
  it('permintaan ganda digabung dan geometri dipakai bersama', async () => {
    const { lib, loaders } = setup();
    const [a, b] = await Promise.all([lib.instantiate('contoh_sofa'), lib.instantiate('contoh_sofa')]);
    expect(loaders.gltf).toHaveBeenCalledTimes(1);
    expect(a).not.toBe(b);
    meshes(a).forEach((m, i) => expect(m.geometry).toBe(meshes(b)[i].geometry));
  });
  it('mats hanya mengganti slot yang diminta pada klon itu', async () => {
    const { lib } = setup();
    const a = await lib.instantiate('contoh_sofa', { kain_abu: 'kain_biru' }), b = await lib.instantiate('contoh_sofa');
    const names = (o: THREE.Object3D) => new Set(meshes(o).map((m) => (m.material as THREE.Material).name));
    expect(names(a)).toEqual(new Set(['M_kayu_oak', 'M_kain_biru', 'M_kain_terakota']));
    expect(names(b)).toEqual(new Set(['M_kayu_oak', 'M_kain_abu', 'M_kain_terakota']));
  });
  it('LOD berganti menurut jarak, kualitas, dan bidang ortografik; pick hanya mengenai level yang tampil', async () => {
    const { lib, setQuality } = setup(), o = await lib.instantiate('contoh_sofa');
    const lod = o.getObjectByName('LOD') as THREE.LOD, cam = new THREE.PerspectiveCamera();
    const shown = (c: THREE.Camera = cam) => { lod.update(c); const v = lod.levels.filter((l) => l.object.visible); expect(v).toHaveLength(1); return lod.levels.indexOf(v[0]); };
    const at = (d: number) => { cam.position.set(0, 0, d); cam.updateMatrixWorld(); };
    o.updateMatrixWorld(true);
    const [d1, d2] = lodDistances(Math.hypot(...meta('contoh_sofa').dims));
    at(1); expect(shown()).toBe(0);
    at(d1 * 1.1); expect(shown()).toBe(1);
    setQuality('ultra'); expect(shown()).toBe(0);
    setQuality('medium'); at(d2 * 1.1); expect(shown()).toBe(2);
    const hits = new THREE.Raycaster(new THREE.Vector3(0, 0.4, 5), new THREE.Vector3(0, 0, -1)).intersectObject(o, true);
    const inside = new Set<THREE.Object3D>(meshes(lod.levels[2].object));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => inside.has(h.object))).toBe(true);
    const ortho = new THREE.OrthographicCamera(-2, 2, 2, -2);
    ortho.position.y = 500; ortho.updateMatrixWorld();
    expect(shown(ortho)).toBe(0); // denah diperbesar: tinggi kamera tidak relevan
  });
  it('node MOVE_ dapat digerakkan dan kaca tidak menghasilkan bayangan', async () => {
    const { lib } = setup(), o = await lib.instantiate('contoh_pintu'), leaf = o.getObjectByName('MOVE_daun')!;
    expect(leaf.position.x).toBeCloseTo(-0.387);
    const size = () => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(leaf).getSize(new THREE.Vector3()); };
    const closed = size();
    leaf.rotation.y = Math.PI / 2;
    expect(size().z).toBeCloseTo(closed.x, 2);
    const parts = meshes(leaf), by = (n: string) => parts.find((m) => (m.material as THREE.Material).name === n)!;
    expect(parts.filter((m) => m.castShadow)).toHaveLength(1); // satu draw call bayangan per bagian
    const caster = parts.find((m) => m.castShadow)!, own = caster.geometry.drawRange.count;
    expect(by('M_kaca_buram')).not.toBe(caster);
    const hook = (k: 'onBeforeShadow' | 'onAfterShadow') => (caster[k] as (...a: unknown[]) => void)(null, caster, null, null, caster.geometry);
    hook('onBeforeShadow');
    expect(caster.geometry.drawRange.count).toBe(own + by('M_stainless').geometry.index!.count);
    hook('onAfterShadow');
    expect(caster.geometry.drawRange.count).toBe(own);
  });
  it('GLB mentah tidak ikut berubah oleh pembalikan V', async () => {
    const { lib } = setup(), raw = await lib.gltf('contoh_pintu');
    const v = (o: THREE.Object3D) => meshes(o.getObjectByName('MOVE_daun')!)[0].geometry.getAttribute('uv').getY(0), before = v(raw.scene);
    expect(v(await lib.instantiate('contoh_pintu'))).toBeCloseTo(1 - before);
    expect(v(raw.scene)).toBe(before);
  });
  it('gagal muat: kotak seukuran dims, satu peringatan, lalu bisa dicoba lagi', async () => {
    let broken = true;
    const { lib } = setup({ gltf: (u) => (broken ? Promise.reject(new Error('404')) : readGlb(u)) });
    const o = await lib.instantiate('contoh_pintu');
    await lib.instantiate('contoh_pintu');
    expect(o.userData.placeholder).toBe(true);
    expect(o.getObjectByName('MOVE_daun')).toBeDefined();
    const s = new THREE.Box3().setFromObject(meshes(o)[0]);
    expect(s.min.y).toBeCloseTo(0); expect(s.max.y).toBeCloseTo(2.1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect((await lib.gltf('contoh_pintu')).animations).toEqual([]);
    broken = false;
    expect((await lib.instantiate('contoh_pintu')).userData.placeholder).toBeUndefined();
  });
  it('preload melaporkan kemajuan walau ada id yang tidak dikenal', async () => {
    const { lib } = setup(), seen: number[] = [];
    await lib.preload(['contoh_sofa', 'contoh_pintu', 'hilang', 'contoh_sofa'], (d, t) => { expect(t).toBe(3); seen.push(d); });
    expect(seen).toEqual([0, 1, 2, 3]);
  });
});

describe('instancing', () => {
  it('memanggang satu geometri per material dengan ukuran dan LOD yang benar', async () => {
    const { lib } = setup(), parts = bakeAsset(await lib.instantiate('contoh_pintu'), 0), box = new THREE.Box3();
    expect(parts.map((p) => p.material.name).sort()).toEqual(['M_kaca_buram', 'M_kayu_jati', 'M_stainless']);
    for (const p of parts) box.union(p.geometry.boundingBox!);
    expect(box.max.x).toBeCloseTo(0.45); expect(box.max.y).toBeCloseTo(2.1);
    const tris = async (level: number) => bakeAsset(await lib.instantiate('contoh_sofa'), level).reduce((s, p) => s + Math.min(p.geometry.drawRange.count, p.geometry.index!.count) / 3, 0);
    expect(await tris(0)).toBe(11324);
    expect(await tris(9)).toBe(1810);
  });
  it('geometri statis: arah muka sama dengan normalnya', () => {
    const [m] = new StaticBatch().box('a', 0, 0, 0, 1, 2, 3).rect('a', 5, 5, 6, 7, 0).cable('a', [0, 5, 0], [10, 5, 3], 0.4).build(() => new THREE.MeshBasicMaterial(), () => false);
    const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal'), i = m.geometry.index!;
    const v = [0, 1, 2].map(() => new THREE.Vector3()), t = new THREE.Triangle(), face = new THREE.Vector3(), nv = new THREE.Vector3();
    for (let k = 0; k < i.count; k += 3) {
      v.forEach((x, j) => x.fromBufferAttribute(p, i.getX(k + j)));
      t.set(v[0], v[1], v[2]).getNormal(face);
      expect(face.dot(nv.fromBufferAttribute(n, i.getX(k)))).toBeGreaterThan(0.3);
    }
  });
});
