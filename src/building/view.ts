/**
 * HouseView: menerjemahkan dokumen rumah menjadi mesh, bertahap per perubahan.
 * Pembuat geometri murni ada di ./mesh/*. Di sini: ketergantungan antar entitas, batch, cutaway, aset, pick, seleksi.
 */
import * as THREE from 'three';
import {
  KINDS, type AssetLibrary, type AssetMeta, type Change, type Engine, type HouseView, type Id, type Item, type Kind, type Opening, type PickHit,
  type Roof, type Slab, type Vec2, type Vec3, type Wall, type WallView,
} from '../contracts';
import { add, centroid, closestOnWall, dist, dot, leftOf, lerp2, mul, norm, openingTransform, pointInPolygon, rectPoly, signedArea, sub } from './geometry';
import { AssetBatches, type Drawn } from './mesh/assetbatch';
import { Batch, hitEntity, makeEntity, setCut, type Entity, type Layer, type RayHit } from './mesh/batch';
import { MeshBuilder, SIDE, type Part } from './mesh/builder';
import { insideMap, shouldCut, wallFacing, type Facing } from './mesh/interior';
import { LampPool, type LampSource } from './mesh/lamps';
import { roofParts } from './mesh/roof';
import { triangles } from './mesh/poly';
import { poolParts, slabParts } from './mesh/slab';
import { beamParts, columnParts, railingParts, stairParts, utilityParts } from './mesh/struct';
import { wallParts } from './mesh/wall';
import { planWalls } from './mesh/wallplan';
import type { HouseStore } from './store';

const LOW = 0.3, CUT_TIME = 0.24, SMALL = 0.3, GROUND_LEVEL = '@tanah', PIT_LEVEL = '@galian', SHAFT_LEVEL = '@lubang', BASEMENT = -0.5;
const isSoil = (level: Id) => level.startsWith('@');
const PIPE_COLOR: Record<string, string> = { listrik: '#f2a51a', air: '#2f8fe0', drainase: '#8a6a4a', sanitasi: '#6a4a8a' };
const LAYER: Partial<Record<Kind, Layer>> = { columns: 'wall', roofs: 'roof', beams: 'beam', utilities: 'pipe' };
type Ref = { kind: Kind; id: Id };
type Table = Record<Id, { id: Id; level: Id }>;
const keyOf = (kind: Kind | 'ground', id: Id) => `${kind}:${id}`;
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true;

interface WallState { wall: Wall; sig: string; ops: Opening[]; facing: Facing[]; cutting: boolean; t: number; cutY: number }
interface LevelNode { group: THREE.Group; objects: THREE.Group; walls: Map<Id, WallState> }
interface Moving { node: THREE.Object3D; type: 'hinge' | 'slide'; axis: THREE.Vector3; range: [number, number]; pos: THREE.Vector3; quat: THREE.Quaternion }
interface Glow { mesh: THREE.Mesh; on: THREE.Material }
/**
 * Benda berbasis aset: item, atau pintu/jendela. holder = transform, body = skala dan keterlihatan akibat cutaway.
 * shell memuat objek aslinya dan disembunyikan selama objek digambar lewat AssetBatches (drawn).
 */
interface Prop {
  kind: 'items' | 'openings'; id: Id; level: Id; asset: Id | null; look: string; meta: AssetMeta | undefined;
  holder: THREE.Group; body: THREE.Group; shell: THREE.Group; obj: THREE.Object3D | null; drawn: Drawn | null; moved: boolean; token: number;
  box: THREE.Box3; scale: THREE.Vector3; wall: Id | null; y0: number; height: number;
  moving: Moving[]; glow: Glow[]; lit: boolean; item: Item | null; lamp: LampSource | null; lampAt: THREE.Vector3;
}

export function createHouseView(store: HouseStore, assets: AssetLibrary, engine: Engine): HouseView {
  const root = new THREE.Group();
  root.name = 'rumah';
  const levels = new Map<Id, LevelNode>(), entities = new Map<string, Entity>(), batches = new Map<string, Batch>(), props = new Map<string, Prop>();
  const proxies = new Map<string, THREE.Mesh>(), opened = new Map<string, number>(), pending = new Set<Promise<void>>();
  const lamps = new LampPool(), sources: LampSource[] = [], drawn = new AssetBatches();
  root.add(lamps.root, drawn.root);

  const pipeMats = new Map<string, THREE.Material>(), offMats = new Map<THREE.Material, THREE.Material>();
  const tint = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
  const selTint = tint('#ffb02e', 0.24), hoverTint = tint('#ffffff', 0.16), selLine = new THREE.LineBasicMaterial({ color: '#ffb02e', transparent: true, opacity: 0.95, toneMapped: false });

  let wallView: WallView = 'full', active: Id | null = null, isolate = false, roofFlag: boolean | null = null, pipes = false, night = false;
  let shown = '', disposed = false, snapCuts = true, sourcesDirty = true, tokens = 0;
  let selection: Ref[] = [], hover: Ref | null = null, overlayDirty = false;
  const overlays: { obj: THREE.Object3D; own: THREE.BufferGeometry[] }[] = [];

  /* ---------------------------------------------------------------- ketergantungan */

  const dirty = new Set<string>(), dirtyWalls = new Set<Id>();
  let groundDirty = true, levelsDirty = true;
  const mark = (kind: Kind, id: Id) => dirty.add(keyOf(kind, id));
  const markAll = (kind: Kind, level: Id | null) => { for (const e of Object.values(store.doc[kind] as unknown as Table)) if (!level || e.level === level) mark(kind, e.id); };

  function onChange(c: Change): void {
    if (c.kind === 'levels') { levelsDirty = groundDirty = true; for (const k of KINDS) if (k !== 'levels') markAll(k, null); for (const l of Object.keys(store.doc.levels)) dirtyWalls.add(l); dirtyWalls.add(c.id); return; }
    mark(c.kind, c.id);
    for (const e of [c.before, c.after]) {
      if (!e) continue;
      if (c.kind === 'openings') { const w = store.doc.walls[(e as Opening).wall]; if (w) dirtyWalls.add(w.level); continue; }
      const level = (e as { level: Id }).level;
      if (c.kind === 'walls') { dirtyWalls.add(level); for (const i of Object.values(store.doc.items)) if (i.wall === c.id) mark('items', i.id); }
      if (c.kind === 'slabs') { markAll('slabs', level); groundDirty = true; }
    }
  }
  function everything(): void {
    for (const k of [...entities.keys(), ...props.keys()]) dirty.add(k);
    for (const k of KINDS) if (k !== 'levels') markAll(k, null);
    for (const o of Object.keys(store.doc.openings)) mark('openings', o);
    for (const l of [...levels.keys(), ...Object.keys(store.doc.levels)]) dirtyWalls.add(l);
    levelsDirty = groundDirty = true;
    snapCuts = true;
  }
  const off = store.subscribe((changes, reason) => {
    if (reason === 'load') { for (const k of opened.keys()) { const p = props.get(k); if (p) move(p, 0); } opened.clear(); everything(); } else changes.forEach(onChange);
    groundDirty ||= !changes.length;                                   // kavling berubah
  });

  /* ---------------------------------------------------------------- lantai dan batch */

  function levelNode(id: Id): LevelNode {
    let n = levels.get(id);
    if (!n) {
      const group = new THREE.Group(), objects = new THREE.Group();
      group.name = `lantai:${id}`; objects.name = 'benda';
      group.add(objects); root.add(group);
      levels.set(id, (n = { group, objects, walls: new Map() }));
      group.position.y = store.doc.levels[id]?.elevation ?? 0;
      shown = '';
    }
    return n;
  }
  function materialFor(layer: Layer, id: Id): THREE.Material {
    if (layer !== 'pipe') return assets.material(id);
    let m = pipeMats.get(id);
    if (!m) pipeMats.set(id, (m = new THREE.MeshStandardMaterial({ color: PIPE_COLOR[id] ?? '#888888', emissive: PIPE_COLOR[id] ?? '#888888', emissiveIntensity: 0.35, roughness: 0.5, depthTest: false, transparent: true, opacity: 0.95 })));
    return m;
  }
  function dropEntity(key: string): void {
    const e = entities.get(key);
    if (!e) return;
    for (const p of e.live) if (p) { p.batch.entries.delete(e); p.batch.dirty = true; }
    for (const b of batches.values()) if (b.dirty) b.entries.delete(e);
    entities.delete(key);
    const px = proxies.get(key);
    if (px) { px.removeFromParent(); px.geometry.dispose(); proxies.delete(key); }
    touchOverlay(key);
  }
  function putEntity(kind: Kind, id: Id, level: Id, layer: Layer, parts: Part[], as = keyOf(kind, id)): Entity | null {
    const old = entities.get(as);
    dropEntity(as);
    if (!parts.length) return null;
    const e = makeEntity(kind, id, level, layer, parts);
    if (old) e.cut = old.cut;
    entities.set(as, e);
    const node = levelNode(level);
    e.parts.forEach((p, i) => {
      const k = `${level}|${layer}|${p.mat}`;
      let b = batches.get(k);
      if (!b) { batches.set(k, (b = new Batch(level, layer, p.mat, materialFor(layer, p.mat)))); node.group.add(b.mesh); shown = ''; }
      b.entries.set(e, i); b.dirty = true;
    });
    return e;
  }

  /* ---------------------------------------------------------------- bangun entitas */

  function openingsByWall(): Map<Id, Opening[]> {
    const m = new Map<Id, Opening[]>();
    for (const o of Object.values(store.doc.openings)) { const l = m.get(o.wall); if (l) l.push(o); else m.set(o.wall, [o]); }
    return m;
  }
  function syncWalls(level: Id, ops: Map<Id, Opening[]>): void {
    const walls = store.doc.levels[level] ? store.onLevel('walls', level) : [], node = levels.get(level) ?? (walls.length ? levelNode(level) : null);
    if (!node) return;
    const none: Opening[] = [], plans = planWalls(walls, (id) => ops.get(id) ?? none), inside = insideMap(walls);
    for (const id of [...node.walls.keys()]) if (store.doc.walls[id]?.level !== level) { node.walls.delete(id); if (!store.doc.walls[id]) dropEntity(keyOf('walls', id)); }
    const owner = (w: Wall, p: Vec2) => !walls.some((o) => o.kind === 'fence' && o.id < w.id && (dist(o.a, p) < 0.01 || dist(o.b, p) < 0.01));
    for (const w of walls) {
      const plan = plans.get(w.id)!, own = ops.get(w.id) ?? none, ends = w.kind === 'fence' ? { start: owner(w, w.a), end: owner(w, w.b) } : undefined;
      const sig = JSON.stringify([plan, ends]), old = node.walls.get(w.id), facing = wallFacing(w, inside);
      if (old && old.wall === w && old.sig === sig && old.ops.length === own.length && old.ops.every((o, i) => o === own[i])) { old.facing = facing; continue; }
      putEntity('walls', w.id, level, 'wall', wallParts(w, plan, own, ends));
      node.walls.set(w.id, { wall: w, sig, ops: own, facing, cutting: old?.cutting ?? false, t: old?.t ?? 0, cutY: old?.cutY ?? Infinity });
      for (const o of own) mark('openings', o.id);
    }
    markAll('stairs', level); markAll('roofs', level);                  // railing tangga dan gewel mengikuti dinding
  }
  /** Material gewel = sisi luar dinding di bawah tepi atap, bila ada */
  function gableMat(r: Roof): Id | undefined {
    const ws = store.onLevel('walls', r.level).filter((w) => w.kind !== 'fence'), sg = signedArea(r.polygon) > 0 ? 1 : -1;
    for (let i = 0; i < r.polygon.length; i++) {
      const a = r.polygon[i], b = r.polygon[(i + 1) % r.polygon.length], m = lerp2(a, b, 0.5), n = mul(leftOf(norm(sub(b, a))), sg);
      for (const w of ws) {
        const c = closestOnWall(w, m);
        if (c.dist < 0.3 && Math.abs(dot(c.dir, n)) < 0.05) return closestOnWall(w, add(m, mul(n, 1))).side === 'A' ? w.matA : w.matB;
      }
    }
    return undefined;
  }
  function build(kind: Kind, id: Id): void {
    const doc = store.doc, key = keyOf(kind, id), e = (doc[kind] as unknown as Table)[id];
    if (kind === 'walls') { if (!e) dropEntity(key); return; }
    if (kind === 'items' || kind === 'openings') { syncProp(kind, id); return; }
    const lv = e && doc.levels[e.level];
    if (!lv) { dropEntity(key); dropEntity(`${key}~`); return; }
    const layer = LAYER[kind] ?? 'base';
    if (kind === 'slabs') {
      const s = doc.slabs[id];
      if (s.kind === 'pool') {
        const p = poolParts(s, lv.elevation);
        putEntity(kind, id, s.level, 'base', p ? [...p.rim, ...p.basin, ...p.water] : []);
        return;
      }
      const near = store.onLevel('slabs', s.level), pools = near.filter((o) => o.kind === 'pool' && Math.abs(o.offset - s.offset) < 0.5
        && triangles(o.polygon).some((q) => { const c = centroid(q); return pointInPolygon(c, s.polygon) && !s.holes.some((h) => pointInPolygon(c, h)); }));
      const cut: Slab = pools.length && s.kind !== 'ceiling' ? { ...s, holes: [...s.holes, ...pools.map((p) => p.polygon)] } : s;
      putEntity(kind, id, s.level, s.kind === 'ceiling' ? 'ceiling' : 'base', slabParts(cut, lv.elevation, near));
    } else if (kind === 'roofs') putEntity(kind, id, e.level, layer, roofParts(doc.roofs[id], { gable: gableMat(doc.roofs[id]) }));
    else if (kind === 'stairs') {
      const s = doc.stairs[id], to = doc.levels[s.to], walls = store.onLevel('walls', s.level).filter((w) => w.kind !== 'fence' && w.height > 0.9);
      putEntity(kind, id, s.level, layer, to ? stairParts(s, lv, to, (p) => walls.some((w) => closestOnWall(w, p).dist < w.thickness / 2 + 0.08)) : []);
    } else if (kind === 'railings') putEntity(kind, id, e.level, layer, railingParts(doc.railings[id]));
    else if (kind === 'columns') putEntity(kind, id, e.level, layer, columnParts(doc.columns[id]));
    else if (kind === 'beams') putEntity(kind, id, e.level, layer, beamParts(doc.beams[id]));
    else if (kind === 'utilities') putEntity(kind, id, e.level, layer, utilityParts(doc.utilities[id]));
  }
  /** Tanah kavling di y = 0, berlubang untuk kolam dan ruang bawah tanah (lingkungan sengaja mengosongkan kavling). */
  function buildGround(): void {
    groundDirty = false;
    const { lot, levels: lv } = store.doc, holes = store.all('slabs').filter((s) => {
      const y = (lv[s.level]?.elevation ?? 0) + s.offset;
      return s.kind === 'pool' ? y < 0.6 && y - s.thickness < 0 : (s.kind === 'floor' || s.kind === 'foundation') && (lv[s.level]?.elevation ?? 0) < BASEMENT;
    }).map((s) => s.polygon);
    // kind 'pool' di sini hanya agar permukaannya tidak dinaikkan
    const g: Slab = { id: 'tanah', level: GROUND_LEVEL, kind: 'pool', polygon: rectPoly(0, 0, lot.width, lot.depth), holes, offset: 0, thickness: 0.15, mat: 'tanah', matSide: 'tanah' };
    putEntity('slabs', 'tanah', GROUND_LEVEL, 'base', slabParts(g, 0), 'ground:tanah');
    buildPit(holes);
  }
  /** Galian ruang bawah tanah: dasar dan tepi tanah selebar kavling di bawah pelat terendah, dan dinding tanah lubangnya. */
  function buildPit(holes: Vec2[][]): void {
    const { lot, levels: lv } = store.doc, deep = Object.values(lv).filter((l) => l.elevation < BASEMENT), pit = new MeshBuilder(), shaft = new MeshBuilder();
    if (deep.length) {
      const y = Math.min(...deep.map((l) => l.elevation), ...store.all('slabs').map((s) => (lv[s.level]?.elevation ?? 0) + s.offset - s.thickness)) - 0.03;
      const inward = (b: MeshBuilder, poly: Vec2[], top: number) => {
        const s = signedArea(poly) > 0 ? -1 : 1;
        let u = 0;
        poly.forEach((a, i) => { const c = poly[(i + 1) % poly.length]; if (dist(a, c) > 1e-3) b.upright('tanah', a, c, y, y, top, top, mul(leftOf(norm(sub(c, a))), s), u); u += dist(a, c); });
      };
      const area = rectPoly(0, 0, lot.width, lot.depth);
      pit.flat('tanah', triangles(area), y, true);
      inward(pit, area, -0.01);
      for (const h of holes) inward(shaft, h, -0.15);
    }
    putEntity('slabs', 'galian', PIT_LEVEL, 'base', pit.build(), 'ground:galian');
    putEntity('slabs', 'lubang', SHAFT_LEVEL, 'base', shaft.build(), 'ground:lubang');
  }

  function flush(): void {
    if (disposed) return;
    if (levelsDirty) {
      levelsDirty = false;
      for (const [id, n] of levels) if (!isSoil(id)) n.group.position.y = store.doc.levels[id]?.elevation ?? n.group.position.y;
      for (const p of props.values()) p.moved = true;
      shown = '';
    }
    if (dirtyWalls.size) { const ops = openingsByWall(); for (const l of [...dirtyWalls]) syncWalls(l, ops); dirtyWalls.clear(); }
    if (dirty.size) {
      for (const k of [...dirty]) { const i = k.indexOf(':'); if (!k.startsWith('ground')) build(k.slice(0, i) as Kind, k.slice(i + 1)); }
      dirty.clear();
      for (const [id, n] of levels) if (!isSoil(id) && !store.doc.levels[id]) { n.group.removeFromParent(); levels.delete(id); }
    }
    if (groundDirty) buildGround();
    for (const [k, b] of batches) if (b.dirty) {
      if (b.entries.size) b.rebuild();
      else { b.mesh.geometry.dispose(); b.mesh.removeFromParent(); batches.delete(k); }
    }
    refreshVisibility();
  }

  /* ---------------------------------------------------------------- aset: item dan bukaan */

  function dropProp(p: Prop): void {
    p.token = -1;
    undraw(p);
    p.holder.removeFromParent();
    props.delete(keyOf(p.kind, p.id));
    if (p.lamp) sourcesDirty = true;
    touchOverlay(keyOf(p.kind, p.id));
  }
  function undraw(p: Prop): void { if (p.drawn) drawn.release(p.drawn); p.drawn = null; p.obj?.removeFromParent(); p.obj = null; }
  /** Matriks dunia benda berubah: instance dan sorotannya perlu disamakan. */
  function touchProp(p: Prop): void { p.moved = true; touchOverlay(keyOf(p.kind, p.id)); }
  function syncDrawn(camera: THREE.Camera): void {
    for (const p of props.values()) {
      const d = p.drawn;
      if (p.moved) { p.moved = false; p.holder.updateWorldMatrix(true, true); if (d) d.stamp++; }
      if (d && drawn.sync(d, p.holder.visible && p.body.visible && levels.get(p.level)?.group.visible === true, camera)) touchOverlay(keyOf(p.kind, p.id));
    }
  }
  function syncProp(kind: 'items' | 'openings', id: Id): void {
    const doc = store.doc, key = keyOf(kind, id), item = kind === 'items' ? doc.items[id] : null, op = kind === 'openings' ? doc.openings[id] : null;
    const wall = op ? doc.walls[op.wall] : item?.wall ? doc.walls[item.wall] : undefined, level = item?.level ?? wall?.level;
    let p = props.get(key);
    if ((!item && !op) || !level || !doc.levels[level]) { if (p) dropProp(p); return; }
    const asset = (item?.asset ?? op?.asset) || null, look = JSON.stringify([asset, item?.mats ?? null]);
    if (!p) {
      const holder = new THREE.Group(), body = new THREE.Group(), shell = new THREE.Group();
      holder.name = key; holder.userData = { kind, id };
      holder.add(body); body.add(shell);
      // Objek sumber instance tersembunyi: matriksnya cukup dihitung saat bendanya berubah (syncDrawn dan pick), bukan tiap frame.
      shell.updateMatrixWorld = (force) => { if (!props.get(key)?.drawn) THREE.Object3D.prototype.updateMatrixWorld.call(shell, force); };
      p = { kind, id, level, asset, look: '', meta: undefined, holder, body, shell, obj: null, drawn: null, moved: true, token: 0, box: new THREE.Box3(), scale: new THREE.Vector3(1, 1, 1), wall: null, y0: 0, height: 1, moving: [], glow: [], lit: false, item: null, lamp: null, lampAt: new THREE.Vector3() };
      props.set(key, p);
    }
    p.level = level; p.item = item;
    const objects = levelNode(level).objects;
    if (p.holder.parent !== objects) objects.add(p.holder);
    const meta = (p.meta = asset ? assets.asset(asset) : undefined);
    if (op && wall) {
      const t = openingTransform(wall, op), o = meta?.opening;
      p.holder.position.set(t.pos[0], wall.base + op.sill, t.pos[1]);
      p.holder.rotation.y = t.rot;
      p.scale.set((o ? op.width / o.width : 1) * (op.mirror ? -1 : 1), o ? op.height / o.height : 1, wall.thickness / (o?.depth || wall.thickness));
      p.box.min.set(-op.width / 2, 0, -wall.thickness / 2 - 0.02); p.box.max.set(op.width / 2, op.height, wall.thickness / 2 + 0.02);
      p.wall = wall.id; p.y0 = wall.base + op.sill; p.height = op.height;
    } else if (item) {
      p.holder.position.set(...item.pos);
      p.holder.rotation.y = item.rot;
      const b = meta?.bbox ?? { min: [-0.25, 0, -0.25], max: [0.25, 0.5, 0.25] };
      p.box.min.fromArray(b.min); p.box.max.fromArray(b.max);
      p.wall = meta?.placement === 'wall' && item.wall ? item.wall : null; p.y0 = item.pos[1] + b.min[1]; p.height = Math.max(0.05, b.max[1] - b.min[1]);
    }
    p.holder.updateMatrixWorld(true);
    syncLamp(p);
    applyPropCut(p);
    if (look !== p.look) load(p, asset, look, item?.mats);
    else { applyLit(p); touchOverlay(key); }
  }
  function load(p: Prop, asset: Id | null, look: string, mats?: Record<Id, Id>): void {
    const same = p.asset === asset && p.obj !== null;                   // hanya ganti material: tampilan lama dipertahankan sampai yang baru siap
    p.look = look; p.asset = asset;
    const token = (p.token = ++tokens);
    if (!same) { undraw(p); p.moving = []; p.glow = []; }
    if (!asset) { touchOverlay(keyOf(p.kind, p.id)); return; }
    const job: Promise<void> = assets.instantiate(asset, mats).then((obj) => {
      if (disposed || p.token !== token) return;                        // hasil usang
      undraw(p);
      p.obj = obj;
      p.shell.add(obj);
      p.drawn = drawn.adopt(obj, p.box.getSize(V).length() > SMALL);
      p.shell.visible = !p.drawn;
      p.moved = true;
      p.moving = (p.meta?.movingParts ?? []).flatMap((m) => {
        const node = obj.getObjectByName(m.node);
        return node ? [{ node, type: m.type, axis: new THREE.Vector3(...m.axis).normalize(), range: m.range, pos: node.position.clone(), quat: node.quaternion.clone() }] : [];
      });
      p.glow = [];
      obj.traverse((o) => {
        const m = isMesh(o) && !Array.isArray(o.material) ? (o.material as THREE.MeshStandardMaterial) : null;
        if (m?.emissive && m.emissive.getHex() !== 0) p.glow.push({ mesh: o as THREE.Mesh, on: m });
      });
      p.lit = true;                                                     // bahan baru dari pustaka selalu menyala
      applyLit(p);
      const a = opened.get(keyOf(p.kind, p.id));
      if (a) move(p, a);
      touchOverlay(keyOf(p.kind, p.id));
    }).catch((e: unknown) => console.warn(`Aset '${asset}' gagal dipasang`, e)).finally(() => { pending.delete(job); });
    pending.add(job);
  }
  const Q = new THREE.Quaternion(), V = new THREE.Vector3();
  function move(p: Prop, amount: number): void {
    for (const m of p.moving) {
      const v = m.range[0] + (m.range[1] - m.range[0]) * amount;
      if (m.type === 'hinge') m.node.quaternion.copy(m.quat).multiply(Q.setFromAxisAngle(m.axis, v));
      else m.node.position.copy(m.pos).add(V.copy(m.axis).applyQuaternion(m.quat).multiplyScalar(v));
      m.node.updateMatrix();
    }
    touchProp(p);
  }

  /* ---------------------------------------------------------------- lampu */

  const isLit = (p: Prop): boolean => (p.meta?.light ? p.item?.on ?? night : p.item?.on === true || (p.item?.on === undefined && !p.meta?.utilities?.watts));
  function applyLit(p: Prop): void {
    const lit = isLit(p);
    if (p.lamp) p.lamp.lit = lit;
    if (lit === p.lit) return;
    p.lit = lit;
    for (const g of p.glow) {
      if (lit) { g.mesh.material = g.on; continue; }
      let m = offMats.get(g.on);
      if (!m) { m = g.on.clone(); (m as THREE.MeshStandardMaterial).emissiveIntensity = 0; offMats.set(g.on, m); }
      g.mesh.material = m;
    }
  }
  function syncLamp(p: Prop): void {
    const l = p.kind === 'items' ? p.meta?.light : undefined;
    if (!l) { if (p.lamp) { p.lamp = null; sourcesDirty = true; } return; }
    if (!p.lamp) { p.lamp = { pos: new THREE.Vector3(), color: new THREE.Color(), candela: 0, range: 6, lit: false, visible: true }; sourcesDirty = true; }
    p.lamp.color.set(l.color); p.lamp.candela = l.lumens / (4 * Math.PI) / 12; p.lamp.range = l.range;
    p.lampAt.fromArray(l.pos);
    p.lamp.pos.copy(p.lampAt).applyMatrix4(p.holder.matrixWorld);
    p.lamp.lit = isLit(p);
  }

  /* ---------------------------------------------------------------- tampilan dinding, lantai */

  const mode = (): WallView => (engine.cameraMode === 'walk' ? 'full' : wallView);
  /** Lantai yang sedang dilihat isinya. Tanpa lantai aktif: cutaway hanya membuka lantai teratas; ruang bawah tanah selalu utuh. */
  const isInterior = (id: Id): boolean => {
    if (active) return id === active;
    const m = mode(), y = store.doc.levels[id]?.elevation ?? 0;
    if (m === 'full') return false;
    if (m === 'down') return y > BASEMENT;
    for (const [o, n] of levels) if (n.walls.size && (store.doc.levels[o]?.elevation ?? -Infinity) > y) return false;
    return true;
  };
  const levelShown = (id: Id): boolean => {
    if (id === PIT_LEVEL) return true;
    if (id === SHAFT_LEVEL) return !Object.values(store.doc.levels).some((l) => l.elevation < BASEMENT && levelShown(l.id));   // dinding basement menggantikannya
    if (id === GROUND_LEVEL) return !active || (store.doc.levels[active]?.elevation ?? 0) > BASEMENT;
    if (!active) return true;
    const a = store.doc.levels[active], l = store.doc.levels[id];
    return !a || !l || id === active || (!isolate && l.elevation <= a.elevation);
  };
  function refreshVisibility(): void {
    const sig = `${mode()}|${active}|${isolate}|${roofFlag}|${pipes}|${batches.size}|${levels.size}|${engine.cameraMode}`;
    if (sig === shown) return;
    shown = sig;
    for (const [id, n] of levels) n.group.visible = levelShown(id);
    for (const b of batches.values()) {
      const lid = engine.cameraMode === 'walk' || (roofFlag ?? !isInterior(b.level));
      b.mesh.visible = b.layer === 'pipe' ? pipes : b.layer === 'roof' || b.layer === 'ceiling' ? lid : b.layer === 'beam' ? !(mode() === 'down' && isInterior(b.level)) : true;
    }
    sourcesDirty = true;
    overlayDirty = true;
  }

  const view2: Vec2 = [0, -1], F = new THREE.Vector3(), U = new THREE.Vector3();
  function updateCuts(dt: number, camera: THREE.Camera): void {
    const e = camera.matrixWorld.elements;
    // arah pandang mendatar; ditambah arah atas layar supaya tetap terdefinisi saat melihat tegak ke bawah
    F.set(-e[8], 0, -e[10]); U.set(e[4], 0, e[6]);
    F.add(U.multiplyScalar(e[9] >= 0 ? 1 : -1));
    if (F.lengthSq() > 1e-6) { F.normalize(); view2[0] = F.x; view2[1] = F.z; }
    const m = mode(), step = snapCuts ? 1 : dt / CUT_TIME;
    snapCuts = false;
    for (const [id, n] of levels) {
      const inside = isInterior(id) && n.group.visible;
      for (const [wid, s] of n.walls) {
        const w = s.wall, small = w.kind === 'fence' && w.height < 1.3;
        const cut = inside && !small && (m === 'down' || (m === 'cutaway' && shouldCut(s.facing, view2, s.cutting)));
        s.cutting = cut;
        const t = cut ? Math.min(1, s.t + step) : Math.max(0, s.t - step);
        if (t === s.t && (t === 0) === (s.cutY === Infinity)) continue;
        s.t = t;
        const top = w.base + w.height + 0.08, low = w.base + Math.min(LOW, w.height), k = t * t * (3 - 2 * t);
        s.cutY = t === 0 ? Infinity : top + (low - top) * k;
        const ent = entities.get(keyOf('walls', wid));
        if (ent) setCut(ent, s.cutY);
        for (const p of props.values()) if (p.wall === wid) applyPropCut(p);
        touchOverlay(keyOf('walls', wid));
      }
      const low = m === 'down' && inside;
      for (const ent of columnsOf(id)) setCut(ent, low ? LOW : Infinity);
    }
  }
  function* columnsOf(level: Id): Generator<Entity> { for (const e of entities.values()) if (e.kind === 'columns' && e.level === level) yield e; }
  function applyPropCut(p: Prop): void {
    let k = 1;
    if (p.wall) {
      const s = levels.get(p.level)?.walls.get(p.wall);
      if (s && s.t > 0) k = Math.max(0, Math.min(1, (s.cutY - p.y0) / p.height)) * (1 - Math.max(0, (s.t - 0.7) / 0.3));
    }
    p.body.visible = k > 0.02;
    p.body.scale.set(p.scale.x, p.scale.y * Math.max(k, 0.02), p.scale.z);
    touchProp(p);
  }

  /* ---------------------------------------------------------------- seleksi */

  const refersTo = (key: string) => (hover && keyOf(hover.kind, hover.id) === key) || selection.some((r) => keyOf(r.kind, r.id) === key);
  function touchOverlay(key: string): void { if (!overlayDirty && refersTo(key)) overlayDirty = true; }
  function noPick(o: THREE.Object3D): THREE.Object3D { o.raycast = () => {}; o.renderOrder = 8; o.userData.overlay = true; o.castShadow = false; return o; }
  function overlay(ref: Ref, mat: THREE.Material, lines: boolean): void {
    const key = keyOf(ref.kind, ref.id), e = entities.get(key), p = props.get(key), put = (parent: THREE.Object3D, o: THREE.Object3D, own: THREE.BufferGeometry[]) => { parent.add(noPick(o)); overlays.push({ obj: o, own }); };
    if (e) {
      const g = liveGeometry(e), node = levels.get(e.level);
      if (!node) return;
      put(node.group, new THREE.Mesh(g, mat), [g]);
      // railing dan tangga berjeruji cukup diberi warna; garis tepinya terlalu rapat
      if (lines && g.getAttribute('position').count < 3000) { const l = new THREE.EdgesGeometry(g, 30); put(node.group, new THREE.LineSegments(l, selLine), [l]); }
      return;
    }
    if (!p) return;
    if (p.obj && p.body.visible) {
      p.obj.traverse((o) => {
        if (!isMesh(o) || (o as THREE.SkinnedMesh).isSkinnedMesh) return;
        const part = p.drawn?.parts.find((q) => q.mesh === o);
        if (part && !part.link?.shown) return;                          // tingkat LOD lain
        const m = new THREE.Mesh(o.geometry, mat);
        m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld);
        put(root, m, []);
      });
    }
    if (lines || !p.obj) {
      const s = p.box.getSize(new THREE.Vector3()), c = p.box.getCenter(new THREE.Vector3()), b = new THREE.BoxGeometry(s.x + 0.02, s.y + 0.02, s.z + 0.02).translate(c.x, c.y, c.z), l = new THREE.EdgesGeometry(b);
      b.dispose();
      put(p.holder, new THREE.LineSegments(l, selLine), [l]);
    }
  }
  function liveGeometry(e: Entity): THREE.BufferGeometry {
    const n = e.parts.reduce((s, p) => s + p.pos.length, 0), pos = new Float32Array(n);
    let o = 0;
    e.parts.forEach((p, i) => { pos.set(e.live[i]?.pos ?? p.pos, o); o += p.pos.length; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }
  function clearOverlays(): void { for (const o of overlays) { o.obj.removeFromParent(); o.own.forEach((g) => g.dispose()); } overlays.length = 0; }
  function refreshOverlays(): void {
    overlayDirty = false;
    clearOverlays();
    for (const r of selection) overlay(r, selTint, true);
    if (hover && !selection.some((r) => r.kind === hover!.kind && r.id === hover!.id)) overlay(hover, hoverTint, false);
  }

  /* ---------------------------------------------------------------- pick */

  const inv = new THREE.Matrix4(), local = new THREE.Ray(), hitAt = new THREE.Vector3(), nrm = new THREE.Vector3(), rec: RayHit = { t: 0, part: 0, tri: 0 }, precise: THREE.Intersection[] = [];
  function pick(ray: THREE.Raycaster, filter?: (k: Kind | 'ground') => boolean): PickHit | null {
    flush();
    root.updateMatrixWorld();
    for (const p of props.values()) if (p.moved) p.holder.updateWorldMatrix(true, true);
    const { origin: o, direction: d } = ray.ray, want = (k: Kind | 'ground') => !filter || filter(k);
    let best = Number.isFinite(ray.far) ? ray.far : 1e6, hit: PickHit | null = null;
    for (const e of entities.values()) {
      const ground = e.level === GROUND_LEVEL;
      if (isSoil(e.level) && !ground) continue;
      if (!want(ground ? 'ground' : e.kind)) continue;
      const node = levels.get(e.level)!;
      if (!node.group.visible || !e.live.some((l) => l?.batch.mesh.visible)) continue;
      const y = node.group.position.y;
      if (!hitEntity(e, o.x, o.y - y, o.z, d.x, d.y, d.z, best, rec) || rec.t < ray.near) continue;
      best = rec.t;
      const part = e.parts[rec.part], k = rec.tri * 9, s = part.side[rec.tri];
      hit = {
        kind: ground ? 'ground' : e.kind, id: ground ? null : e.id, level: ground ? null : e.level, point: [o.x + d.x * best, o.y + d.y * best, o.z + d.z * best],
        normal: [part.nor[k], part.nor[k + 1], part.nor[k + 2]], side: s === SIDE.A ? 'A' : s === SIDE.B ? 'B' : s === SIDE.top ? 'top' : s === SIDE.bottom ? 'bottom' : undefined,
      };
    }
    for (const p of props.values()) {
      if (!want(p.kind) || !p.body.visible || !p.holder.visible || !levels.get(p.level)?.group.visible) continue;
      local.copy(ray.ray).applyMatrix4(inv.copy(p.holder.matrixWorld).invert());
      const inside = p.box.containsPoint(local.origin);
      if (!inside && !local.intersectBox(p.box, hitAt)) continue;
      let t = inside ? 0 : hitAt.applyMatrix4(p.holder.matrixWorld).distanceTo(o);
      if (t >= best) continue;
      if (p.kind === 'items' && p.obj) {
        // benda yang sudah dimuat dites pada mesh aslinya supaya celah di bawah meja tetap tembus
        precise.length = 0;
        ray.intersectObject(p.obj, true, precise);
        const h = precise[0];
        if (!h || h.distance >= best) continue;
        t = h.distance;
        nrm.set(0, 1, 0);
        if (h.face) nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld);
        if (nrm.dot(d) > 0) nrm.negate();
      } else {
        hitAt.copy(local.origin).addScaledVector(local.direction, t);
        const { min, max } = p.box, f: [number, number, number, number][] = [[hitAt.x - min.x, -1, 0, 0], [max.x - hitAt.x, 1, 0, 0], [hitAt.y - min.y, 0, -1, 0], [max.y - hitAt.y, 0, 1, 0], [hitAt.z - min.z, 0, 0, -1], [max.z - hitAt.z, 0, 0, 1]];
        const n = f.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a));
        nrm.set(n[1], n[2], n[3]).transformDirection(p.holder.matrixWorld);
      }
      best = t;
      const pt: Vec3 = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t], w = p.wall ? store.doc.walls[p.wall] : undefined;
      hit = { kind: p.kind, id: p.id, level: p.level, point: pt, normal: [nrm.x, nrm.y, nrm.z], side: w ? closestOnWall(w, [pt[0] + nrm.x * 0.01, pt[2] + nrm.z * 0.01]).side : undefined };
    }
    // di luar kavling: bidang tanah
    if (want('ground') && !hit && d.y < -1e-6 && levels.get(GROUND_LEVEL)?.group.visible) {
      const t = -o.y / d.y;
      if (t > 0 && t < best) hit = { kind: 'ground', id: null, level: null, point: [o.x + d.x * t, 0, o.z + d.z * t], normal: [0, 1, 0], side: 'top' };
    }
    return hit;
  }

  /* ---------------------------------------------------------------- API */

  const camPos = new THREE.Vector3();
  everything();
  return {
    root,
    get wallView() { return wallView; },
    setWallView(v) { wallView = v; },
    setActiveLevel(level, iso) { active = level; isolate = iso; },
    setRoofVisible(v) { roofFlag = v; },
    setUtilitiesVisible(v) { pipes = v; },
    setSelection(refs) { selection = refs.map((r) => ({ kind: r.kind, id: r.id })); overlayDirty = true; },
    setHover(ref) { if (ref?.kind === hover?.kind && ref?.id === hover?.id) return; hover = ref ? { kind: ref.kind, id: ref.id } : null; overlayDirty = true; },
    pick,
    objectOf(kind, id) {
      flush();
      const key = keyOf(kind, id), p = props.get(key);
      if (p) return p.holder;
      const e = entities.get(key);
      if (!e) return kind === 'levels' ? levels.get(id)?.group ?? null : null;
      let m = proxies.get(key);
      if (!m) {
        // geometri entitas menyatu dalam batch: wakil ini tidak digambar (tanpa layer), tetapi punya ukuran dan posisi
        m = new THREE.Mesh(liveGeometry(e));
        m.name = key; m.userData = { kind, id }; m.layers.disableAll(); m.raycast = () => {}; m.matrixAutoUpdate = false;
        levelNode(e.level).group.add(m);
        proxies.set(key, m);
      }
      return m;
    },
    setOpen(kind, id, amount) {
      const key = keyOf(kind, id), a = Math.max(0, Math.min(1, amount)), p = props.get(key);
      if ((opened.get(key) ?? 0) === a) return;
      if (a) opened.set(key, a); else opened.delete(key);
      if (p) move(p, a);
    },
    setNight(n) { night = n; for (const p of props.values()) applyLit(p); },
    update(dt, camera) {
      flush();
      camera.updateMatrixWorld();
      updateCuts(dt, camera);
      syncDrawn(camera);
      if (overlayDirty) refreshOverlays();
      if (sourcesDirty) {
        sourcesDirty = false;
        sources.length = 0;
        for (const p of props.values()) if (p.lamp) { p.lamp.visible = levelShown(p.level); sources.push(p.lamp); }
      }
      lamps.update(dt, camPos.setFromMatrixPosition(camera.matrixWorld), sources, night, engine.quality);
    },
    async settled() { flush(); while (pending.size) await Promise.all([...pending]); },
    dispose() {
      disposed = true;
      off();
      clearOverlays();
      for (const b of batches.values()) b.mesh.geometry.dispose();
      for (const m of proxies.values()) m.geometry.dispose();
      for (const m of [...pipeMats.values(), ...offMats.values(), selTint, hoverTint, selLine]) m.dispose();
      lamps.dispose(); drawn.dispose();
      for (const p of props.values()) p.token = -1;
      root.removeFromParent(); root.clear();
      batches.clear(); entities.clear(); props.clear(); levels.clear(); proxies.clear();
    },
  };
}
