/** Pustaka aset runtime: material PBR bersama, GLB ber-cache, LOD, dan kotak penanda bila gagal dimuat. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { castAll, packShadow } from './instancing';
import type { AssetLibrary, AssetMeta, Engine, Id, Manifest, MaterialMeta, Quality } from '../contracts';

export interface RawGltf { scene: THREE.Group; animations: THREE.AnimationClip[] }
/** Dapat diganti dalam tes. */
export interface AssetLoaders { gltf(url: string): Promise<RawGltf>; texture(url: string): Promise<THREE.Texture> }

const QUALITY: Record<Quality, { lod: number; anisotropy: number }> = {
  low: { lod: 0.55, anisotropy: 1 },
  medium: { lod: 1, anisotropy: 4 },
  high: { lod: 1.6, anisotropy: 8 },
  ultra: { lod: 2.6, anisotropy: 16 },
};
const MAX_GLB = 6, MAX_TEXTURES = 8;
/** Kamera ortografik disetarakan dengan kamera perspektif 45 derajat yang melihat tinggi bidang yang sama. */
const ORTHO_TO_DISTANCE = 1 / (2 * Math.tan(THREE.MathUtils.degToRad(22.5)));

/** Path manifest ('/assets/..') menjadi URL yang benar untuk base '/' (dev) maupun './' (build). */
export function assetUrl(path: string, base: string = import.meta.env.BASE_URL): string {
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return path;
  return (base.endsWith('/') ? base : `${base}/`) + path.replace(/^\/+/, '');
}

/** Jarak (kualitas medium) mulai dipakainya LOD1 dan LOD2 untuk benda berdiagonal `size` meter. */
export function lodDistances(size: number): [number, number] {
  const near = Math.max(4, size * 5.5);
  return [near, near * 2.6];
}

/** Antrean dengan jumlah pekerjaan serentak terbatas. */
export function createLimiter(max: number): <T>(job: () => Promise<T>) => Promise<T> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (job) => {
    if (running < max) running++;
    else await new Promise<void>((go) => waiting.push(go)); // slot diserahkan langsung oleh pekerjaan yang selesai
    try { return await job(); } finally {
      const next = waiting.shift();
      if (next) next(); else running--;
    }
  };
}

function defaultLoaders(): AssetLoaders {
  const gltf = new GLTFLoader(), bitmaps = new THREE.ImageBitmapLoader();
  bitmaps.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
  return {
    gltf: (url) => gltf.loadAsync(url),
    async texture(url) {
      const t = new THREE.Texture(await bitmaps.loadAsync(url));
      t.flipY = false; // sudah dibalik saat dekode
      return t;
    },
  };
}

const slotOf = (m: THREE.Material | THREE.Material[]) => (Array.isArray(m) ? m[0] : m).name.replace(/^M_/, '').replace(/[._]\d{3}$/, '');
const nodeName = (o: THREE.Object3D) => (typeof o.userData.name === 'string' ? o.userData.name : o.name);
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true;

export function createAssetLibrary(manifest: Manifest, engine: Engine, loaders: AssetLoaders = defaultLoaders()): AssetLibrary {
  const metas = new Map(manifest.assets.map((a) => [a.id, a]));
  const matMetas = new Map(manifest.materials.map((m) => [m.id, m]));
  const warned = new Set<string>();
  const warnOnce = (key: string, ...msg: unknown[]) => { if (!warned.has(key)) { warned.add(key); console.warn(...msg); } };

  let quality = engine.quality, lodScale = QUALITY[quality].lod;
  const maxAnisotropy = engine.renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  engine.onFrame(() => {
    if (engine.quality === quality) return;
    quality = engine.quality;
    lodScale = QUALITY[quality].lod;
    for (const t of textures) { t.anisotropy = Math.min(maxAnisotropy, QUALITY[quality].anisotropy); t.needsUpdate = true; }
  });

  /* ---------------------------------------------------------------- material */

  const materials = new Map<Id, THREE.MeshStandardMaterial>();
  const texturesReady = new Map<Id, Promise<void>>();
  const textureSlot = createLimiter(MAX_TEXTURES);

  async function loadTexture(path: string, tile: number, srgb: boolean): Promise<THREE.Texture | null> {
    try {
      const t = await textureSlot(() => loaders.texture(assetUrl(path)));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.setScalar(1 / tile);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(maxAnisotropy, QUALITY[quality].anisotropy);
      t.needsUpdate = true;
      textures.push(t);
      return t;
    } catch (e) {
      warnOnce(path, `Tekstur ${path} gagal dimuat`, e);
      return null;
    }
  }

  async function loadMaps(mat: THREE.MeshStandardMaterial, meta: MaterialMeta): Promise<void> {
    const { color, normal, orm } = meta.maps!;
    const get = (p: string | undefined, srgb: boolean) => (p ? loadTexture(p, meta.tile, srgb) : null);
    const [c, n, o] = await Promise.all([get(color, true), get(normal, false), get(orm, false)]);
    // Dipasang sekaligus supaya shader hanya dikompilasi ulang satu kali.
    if (c) { mat.map = c; mat.color.set(0xffffff); }
    if (n) mat.normalMap = n;
    if (o) { mat.aoMap = mat.roughnessMap = mat.metalnessMap = o; mat.roughness = mat.metalness = 1; }
    mat.needsUpdate = true;
  }

  function createMaterial(id: Id): THREE.MeshStandardMaterial {
    const d = matMetas.get(id);
    if (!d) {
      warnOnce(`mat:${id}`, `Material '${id}' tidak ada di manifest, memakai abu-abu`);
      return new THREE.MeshStandardMaterial({ name: `M_${id}`, color: '#9a9a9a', roughness: 0.8 });
    }
    const mat = new THREE.MeshStandardMaterial({ name: `M_${id}`, color: d.color, roughness: d.roughness, metalness: d.metallic });
    // Daun, kain dan kertas dimodelkan sebagai permukaan tunggal.
    if (['kain', 'kaca', 'lain'].includes(d.category) || (d.category === 'tanah' && d.uses.includes('furniture'))) mat.side = THREE.DoubleSide;
    if (d.opacity !== undefined && d.opacity < 1) {
      mat.transparent = true;
      mat.opacity = d.opacity;
      mat.depthWrite = false;
      mat.side = THREE.FrontSide; // sekali gambar per panel
    }
    if (d.emissive) {
      mat.emissive.set(d.emissive);
      mat.emissiveIntensity = id.startsWith('lampu') ? 2 : 1;
    }
    if (d.maps && Object.keys(d.maps).length) texturesReady.set(id, loadMaps(mat, d));
    return mat;
  }

  function material(id: Id): THREE.MeshStandardMaterial {
    const key = id.startsWith('M_') ? id.slice(2) : id;
    let m = materials.get(key);
    if (!m) materials.set(key, m = createMaterial(key));
    return m;
  }

  /* ---------------------------------------------------------------- model */

  /** LOD yang jaraknya mengikuti kualitas, benar untuk kamera ortografik, dan hanya mem-pick level yang tampil. */
  class AssetLod extends THREE.LOD {
    override update(camera: THREE.Camera): void {
      const cam = camera as THREE.PerspectiveCamera & THREE.OrthographicCamera;
      const distance = cam.isOrthographicCamera
        ? (cam.top - cam.bottom) / cam.zoom * ORTHO_TO_DISTANCE
        : lodFrom.setFromMatrixPosition(camera.matrixWorld).distanceTo(lodTo.setFromMatrixPosition(this.matrixWorld)) / cam.zoom;
      const show = this.getObjectForDistance(distance / lodScale);
      for (const l of this.levels) l.object.visible = l.object === show;
    }
    override raycast(ray: THREE.Raycaster, hits: THREE.Intersection[]): void {
      const shown = this.levels.find((l) => l.object.visible) ?? this.levels[0];
      if (shown) hits.push(...ray.intersectObject(shown.object, true));
      return false as unknown as void; // three: false menghentikan penelusuran anak
    }
  }

  const raws = new Map<Id, Promise<RawGltf>>();
  const templates = new Map<Id, Promise<THREE.Object3D>>();
  const glbSlot = createLimiter(MAX_GLB);
  const markerMat = new THREE.MeshStandardMaterial({ name: 'penanda', color: '#d9822b', roughness: 0.9, transparent: true, opacity: 0.55, depthWrite: false });

  function marker(id: Id, meta: AssetMeta | undefined): THREE.Group {
    const g = new THREE.Group(), [w, h, d] = meta?.dims ?? [0.5, 0.5, 0.5];
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), markerMat);
    if (meta) box.position.fromArray(meta.bbox.min.map((v, i) => (v + meta.bbox.max[i]) / 2));
    else box.position.y = h / 2;
    g.add(box);
    for (const p of meta?.movingParts ?? []) { const o = new THREE.Object3D(); o.name = p.node; g.add(o); }
    g.name = id;
    g.userData = { asset: id, placeholder: true };
    return g;
  }

  /** GLB mentah. Menolak bila gagal; kegagalan tidak di-cache supaya bisa dicoba lagi. */
  function raw(id: Id): Promise<RawGltf> {
    let p = raws.get(id);
    if (!p) {
      const meta = metas.get(id);
      p = meta ? glbSlot(() => loaders.gltf(assetUrl(meta.glb))) : Promise.reject(new Error('id tidak ada di manifest'));
      raws.set(id, p);
      p.catch((e) => { raws.delete(id); warnOnce(`glb:${id}`, `Aset '${id}' gagal dimuat, memakai kotak penanda`, e); });
    }
    return p;
  }

  const flippedUv = new WeakMap<THREE.BufferAttribute | THREE.InterleavedBufferAttribute, THREE.BufferAttribute>();
  /** glTF menghitung V dari atas; tekstur bersama (juga dipakai bangunan) menghitungnya dari bawah. Geometri mentah tidak diubah. */
  function withUpwardV(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const uv = g.getAttribute('uv'), out = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a);
    if (uv) {
      let f = flippedUv.get(uv);
      if (!f) {
        const a = new Float32Array(uv.count * 2);
        for (let i = 0; i < uv.count; i++) { a[i * 2] = uv.getX(i); a[i * 2 + 1] = 1 - uv.getY(i); }
        flippedUv.set(uv, f = new THREE.BufferAttribute(a, 2));
      }
      out.setAttribute('uv', f);
    }
    out.setIndex(g.index);
    out.boundingBox = g.boundingBox;
    out.boundingSphere = g.boundingSphere;
    return out;
  }

  const isOpaque = (slot: Id) => (matMetas.get(slot)?.opacity ?? 1) >= 1;

  /** Bagian per material dari satu node LOD/MOVE berbagi buffer titik dan satu draw call bayangan. */
  function packNode(node: THREE.Object3D): void {
    const parts = (isMesh(node) ? [node] : node.children).filter(isMesh);
    for (const m of parts) { const slot = slotOf(m.material); m.userData = { slot, cast: isOpaque(slot) }; m.geometry = withUpwardV(m.geometry); }
    if (parts.length < 2 || parts.some((m) => !m.matrix.equals(parts[0].matrix))) return;
    const { geometries, caster } = packShadow(parts.map((m) => ({ geometry: m.geometry, opaque: m.userData.cast, double: material(m.userData.slot).side === THREE.DoubleSide })));
    parts.forEach((m, i) => { m.geometry = geometries[i]; m.userData.cast = i === caster; });
  }

  function buildTemplate(meta: AssetMeta, gltf: RawGltf): THREE.Object3D {
    const src = gltf.scene.children.length === 1 && !isMesh(gltf.scene.children[0]) ? gltf.scene.children[0] : gltf.scene;
    const root = new THREE.Group(), levels: THREE.Object3D[] = [];
    for (const child of src.children) {
      const name = nodeName(child), node = child.clone(true);
      node.name = name;
      node.traverse((o) => {
        if (!name.startsWith('MOVE_') || o !== node) { o.updateMatrix(); o.matrixAutoUpdate = false; }
      });
      packNode(node);
      const lv = /^LOD(\d)/.exec(name);
      if (lv) levels[+lv[1]] = node; else root.add(node);
    }
    const lods = levels.filter(Boolean);
    if (lods.length > 1) {
      const lod = new AssetLod(), [d1, d2] = lodDistances(Math.hypot(...meta.dims));
      lod.name = 'LOD';
      lods.forEach((o, i) => { o.visible = i === 0; lod.addLevel(o, i === 0 ? 0 : i === 1 ? d1 : d2, 0.08); });
      lod.updateMatrix(); lod.matrixAutoUpdate = false;
      root.add(lod);
    } else if (lods.length) root.add(lods[0]);
    root.name = meta.id;
    root.userData = { asset: meta.id };
    return root;
  }

  function template(id: Id): Promise<THREE.Object3D> {
    let p = templates.get(id);
    if (!p) {
      p = raw(id).then((g) => buildTemplate(metas.get(id)!, g));
      templates.set(id, p);
      p.catch(() => templates.delete(id));
    }
    return p;
  }

  function dress(root: THREE.Object3D, mats?: Record<Id, Id>): void {
    root.traverse((o) => {
      if (!isMesh(o)) return;
      const slot: string = o.userData.slot ??= slotOf(o.material), m = material(mats?.[slot] ?? slot);
      o.material = m;
      if (o.userData.cast ?? !m.transparent) castAll(o); else o.castShadow = false;
      o.receiveShadow = true;
    });
  }

  async function instantiate(id: Id, mats?: Record<Id, Id>): Promise<THREE.Object3D> {
    const meta = metas.get(id);
    try {
      let o: THREE.Object3D;
      if (meta?.rig) {
        o = cloneSkinned((await raw(id)).scene);
        o.name = id;
        o.userData = { asset: id };
      } else o = (await template(id)).clone(true);
      dress(o, mats);
      return o;
    } catch { return marker(id, meta); } // peringatan sudah ditulis raw()
  }

  return {
    manifest,
    asset: (id) => metas.get(id),
    materialMeta: (id) => matMetas.get(id),
    material,
    instantiate,
    async gltf(id) {
      try { return await raw(id); } catch {
        const scene = marker(id, metas.get(id));
        return { scene, animations: [] };
      }
    },
    async preload(ids, onProgress) {
      const list = [...new Set(ids)];
      let done = 0;
      onProgress?.(0, list.length);
      await Promise.all(list.map(async (id) => {
        const meta = metas.get(id);
        for (const m of meta?.materials ?? []) material(m);
        await Promise.allSettled([meta?.rig ? raw(id) : template(id), ...(meta?.materials ?? []).map((m) => texturesReady.get(m))]);
        onProgress?.(++done, list.length);
      }));
    },
  };
}

const lodFrom = new THREE.Vector3(), lodTo = new THREE.Vector3();
