/** Gambar pratinjau di dunia 3D: hantu objek, garis bantu, gagang, dan label ukuran (HTML yang diproyeksikan). */
import * as THREE from 'three';
import type { AssetLibrary, Change, Engine, EntityMap, HouseDoc, HouseView, Id, Vec2, Vec3, Wall } from '../../contracts';
import { area, dist, openingTransform, stairLayout, wallPath } from '../geometry';
import type { Label, Session } from './session';

const OK = 0x2f9e6e, BAD = 0xd9483b, GUIDE = 0xe08a1e, LINE = 0x1f6f8b;

export interface Overlay { group: THREE.Group; markDirty(): void; update(): void; setVisible(v: boolean): void; dispose(): void }

export function createOverlay(s: Session, view: HouseView, engine: Engine, assets: AssetLibrary): Overlay {
  const group = new THREE.Group();
  group.name = 'pratinjau-alat';
  const solid = new THREE.Group(), pool = new Map<Id, THREE.Object3D[]>(), loading = new Set<Id>();
  const ghost = new THREE.MeshBasicMaterial({ color: OK, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const lineMat = (color: number) => new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true });
  const work = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(LINE)), edges = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(OK));
  const guides = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: GUIDE, depthTest: false, transparent: true, dashSize: 0.12, gapSize: 0.08 }));
  const grid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x35524a, transparent: true, opacity: 0.22, depthWrite: false }));
  const dotGeo = new THREE.SphereGeometry(1, 14, 10), dotMat = new THREE.MeshBasicMaterial({ color: GUIDE, depthTest: false, transparent: true });
  const knobMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }), rimMat = new THREE.MeshBasicMaterial({ color: LINE, depthTest: false, transparent: true });
  const marker = new THREE.Mesh(dotGeo, dotMat), knobs: THREE.Group[] = [];
  for (const [o, n] of [[work, 21], [edges, 21], [guides, 20], [marker, 23]] as const) { o.renderOrder = n; o.frustumCulled = false; }
  grid.frustumCulled = false;
  group.add(solid, work, edges, guides, grid, marker);
  engine.scene.add(group);

  const layer = document.createElement('div');
  layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1';
  const host = engine.canvas.parentElement;
  if (host) { if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; engine.canvas.after(layer); }
  const tags: HTMLDivElement[] = [];
  let labels: Label[] = [], dirty = true, visible = false, gridKey = '', hidden: THREE.Object3D[] = [];
  const temp: THREE.BufferGeometry[] = [];

  const setLines = (o: THREE.LineSegments, segs: Vec3[]) => {
    o.geometry.dispose();
    o.geometry = new THREE.BufferGeometry();
    o.visible = segs.length > 0;
    if (segs.length) o.geometry.setAttribute('position', new THREE.Float32BufferAttribute(segs.flat(), 3));
  };
  const pairs = (paths: Vec3[][]) => paths.flatMap((p) => p.slice(1).flatMap((q, i): Vec3[] => [p[i], q]));

  const add = (g: THREE.BufferGeometry, place?: (m: THREE.Mesh) => void) => {
    const m = new THREE.Mesh(g, ghost);
    temp.push(g);
    m.renderOrder = 18;
    place?.(m);
    solid.add(m);
  };
  /** Prisma dari poligon denah; y0..y1 dunia */
  const prism = (poly: Vec2[], holes: Vec2[][], y0: number, y1: number) => {
    const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p[0], -p[1])));
    for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], -p[1]))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.005, y1 - y0), bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0, 0);
    add(g);
  };
  const bar = (a: Vec2, b: Vec2, w: number, y0: number, y1: number, ext = 0) => {
    const L = dist(a, b);
    if (L < 1e-4) return;
    add(new THREE.BoxGeometry(L + ext * 2, y1 - y0, w), (m) => { m.position.set((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); });
  };

  /** Hantu GLB; sebelum termuat dipakai kotak seukuran bendanya. */
  function model(id: Id, used: Map<Id, number>, pos: Vec3, rot: number, mirror: boolean): void {
    const n = used.get(id) ?? 0, list = pool.get(id) ?? [], meta = assets.asset(id);
    used.set(id, n + 1);
    const put = (o: THREE.Object3D) => { o.position.set(...pos); o.rotation.set(0, rot, 0); o.scale.x = mirror ? -1 : 1; o.visible = true; };
    if (list[n]) { put(list[n]); solid.add(list[n]); return; }
    if (meta) {
      const { min, max } = meta.bbox;
      add(new THREE.BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]).translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2), put);
    }
    if (loading.has(id) || !meta) return;
    loading.add(id);
    assets.instantiate(id).then((o) => {
      o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.material = ghost; m.castShadow = m.receiveShadow = false; m.renderOrder = 18; } });
      const wrap = new THREE.Group();
      wrap.add(o);
      pool.set(id, [...(pool.get(id) ?? []), wrap]);
      dirty = true;
    }, () => undefined).finally(() => loading.delete(id));
  }

  function entity(c: Change, doc: HouseDoc, used: Map<Id, number>, wire: Vec3[][]): void {
    const e = c.after!;
    const lift = (level: Id) => doc.levels[level]?.elevation ?? 0;
    const ring = (p: Vec2[], y: number) => wire.push([...p, p[0]].map((q): Vec3 => [q[0], y, q[1]]));
    switch (c.kind) {
      case 'walls': {
        const w = e as Wall, y = lift(w.level) + w.base, p = wallPath(w);
        for (let i = 1; i < p.length; i++) bar(p[i - 1], p[i], w.thickness, y, y + w.height);
        break;
      }
      case 'openings': {
        const o = e as EntityMap['openings'], w = doc.walls[o.wall];
        if (!w) break;
        const t = openingTransform(w, o), y = lift(w.level) + w.base + o.sill;
        if (o.asset) model(o.asset, used, [t.pos[0], y, t.pos[1]], t.rot, o.mirror);
        else add(new THREE.BoxGeometry(o.width, o.height, w.thickness + 0.04), (m) => { m.position.set(t.pos[0], y + o.height / 2, t.pos[1]); m.rotation.y = t.rot; });
        // panah kecil ke arah muka depan
        const fx = Math.sin(t.rot), fz = Math.cos(t.rot), yy = y + 0.05;
        wire.push([[t.pos[0], yy, t.pos[1]], [t.pos[0] + fx * 0.6, yy, t.pos[1] + fz * 0.6]]);
        break;
      }
      case 'items': {
        const i = e as EntityMap['items'], y = lift(i.level) + i.pos[1], meta = assets.asset(i.asset);
        model(i.asset, used, [i.pos[0], y, i.pos[2]], i.rot, false);
        if (meta) {
          const { min, max } = meta.bbox, cs = Math.cos(i.rot), sn = Math.sin(i.rot);
          ring(([[min[0], min[2]], [max[0], min[2]], [max[0], max[2]], [min[0], max[2]]] as Vec2[]).map(([x, z]): Vec2 => [i.pos[0] + x * cs + z * sn, i.pos[2] - x * sn + z * cs]), y + 0.01);
        }
        break;
      }
      case 'slabs': {
        const x = e as EntityMap['slabs'], y = lift(x.level) + x.offset;
        const old = c.before as EntityMap['slabs'] | null;
        if (old && old.kind === x.kind && Math.abs(area(old.polygon) - area(x.polygon)) < 1e-3 && x.holes !== old.holes) { x.holes.forEach((h) => ring(h, y + 0.02)); break; }   // hanya dilubangi
        const [y0, y1] = x.kind === 'ceiling' ? [y, y + x.thickness] : [y - x.thickness, y + 0.004];
        prism(x.polygon, x.holes, y0, y1);
        ring(x.polygon, y1); x.holes.forEach((h) => ring(h, y1));
        break;
      }
      case 'roofs': {
        const r = e as EntityMap['roofs'], y = lift(r.level) + r.offset;
        prism(r.polygon, [], y + 0.03, y + 0.03 + r.thickness);
        ring(r.polygon, y);
        // nok: garis lurus melalui tengah tapak pada tinggi puncaknya
        if (r.type !== 'flat') {
          const d: Vec2 = [Math.cos(r.ridge), Math.sin(r.ridge)], n: Vec2 = [-d[1], d[0]], k = Math.tan((r.pitch * Math.PI) / 180);
          const proj = (v: Vec2) => { const l = r.polygon.map((p) => p[0] * v[0] + p[1] * v[1]); return [Math.min(...l), Math.max(...l)]; };
          const [a0, a1] = proj(d), [b0, b1] = proj(n), at = (a: number, b: number, h: number): Vec3 => [d[0] * a + n[0] * b, y + h, d[1] * a + n[1] * b];
          if (r.type === 'shed') wire.push([at(a0, b0, (a1 - a0) * k), at(a0, b1, (a1 - a0) * k)], [at(a0, b0, (a1 - a0) * k), at(a1, b0, 0)], [at(a0, b1, (a1 - a0) * k), at(a1, b1, 0)]);
          else if (r.type !== 'custom') {
            const m = (b0 + b1) / 2, h = ((b1 - b0) / 2) * k, i = r.type === 'hip' ? Math.min((b1 - b0) / 2, (a1 - a0) / 2) : 0;
            wire.push([at(a0 + i, m, h), at(a1 - i, m, h)]);
            for (const [a, c1] of [[a0, a0 + i], [a1, a1 - i]]) for (const b of [b0, b1]) wire.push([at(a, b, 0), at(c1, m, h)]);
          } else wire.push([...r.polygon, r.polygon[0]].map((p, q): Vec3 => [p[0], y + (r.heights?.[q % r.polygon.length] ?? 0), p[1]]));
        }
        break;
      }
      case 'stairs': {
        const t = e as EntityMap['stairs'], a = doc.levels[t.level], b = doc.levels[t.to];
        if (a && b) for (const k of stairLayout(t, a, b).treads) prism(k.poly, [], a.elevation + Math.max(0, k.y - 0.17), a.elevation + k.y);
        break;
      }
      case 'railings': { const r = e as EntityMap['railings'], y = lift(r.level); r.path.slice(1).forEach((q, i) => bar(r.path[i], q, 0.05, y, y + r.height)); break; }
      case 'beams': { const b = e as EntityMap['beams'], y = lift(b.level) + b.top; bar(b.a, b.b, b.width, y - b.depth, y); break; }
      case 'columns': {
        const k = e as EntityMap['columns'], y = lift(k.level);
        add(k.round ? new THREE.CylinderGeometry(k.size[0] / 2, k.size[0] / 2, k.height, 24) : new THREE.BoxGeometry(k.size[0], k.height, k.size[1]), (m) => m.position.set(k.pos[0], y + k.height / 2, k.pos[1]));
        break;
      }
      case 'utilities': { const u = e as EntityMap['utilities'], y = lift(u.level); wire.push(u.path.map((p): Vec3 => [p[0], p[1] + y, p[2]])); break; }
      default:
    }
  }
  /** Perubahan material saja tidak perlu hantu; cukup sorotan. */
  const moved = (c: Change) => !!c.after && (!c.before || (Object.keys(c.after) as (keyof typeof c.after)[]).some((k) => !/^(mat|matA|matB|matSide|matUnder|mats|holes|index|name)$/.test(k) && c.after![k] !== c.before![k]));

  function rebuild(): void {
    solid.clear();
    for (const g of temp.splice(0)) g.dispose();
    for (const o of hidden.splice(0)) o.visible = true;
    const v = s.tool.visual(), ev = s.evaluation, used = new Map<Id, number>(), wire: Vec3[][] = [];
    const color = ev && !ev.valid ? BAD : OK;
    ghost.color.setHex(color);
    (edges.material as THREE.LineBasicMaterial).color.setHex(color);
    (work.material as THREE.LineBasicMaterial).color.setHex(ev && !ev.valid ? BAD : LINE);
    if (ev && !v.danger) {
      for (const c of ev.changes) {
        if (!moved(c)) continue;
        entity(c, ev.doc, used, wire);
        if (c.before && c.kind === 'items') { const o = view.objectOf('items', c.id); if (o?.visible) { o.visible = false; hidden.push(o); } }
      }
    }
    setLines(edges, pairs(wire));
    const up = v.y + 0.015;
    setLines(work, pairs(v.lines ?? []).map((p): Vec3 => [p[0], p[1] + 0.015, p[2]]));
    setLines(guides, [...(v.snap?.guides ?? []), ...(v.guides ?? [])].flatMap((g): Vec3[] => [[g.a[0], up, g.a[1]], [g.b[0], up, g.b[1]]]));
    if (guides.visible) guides.computeLineDistances();
    const sn = v.snap;
    marker.visible = !!sn;
    if (sn) { marker.position.set(sn.p[0], up, sn.p[1]); dotMat.color.setHex(sn.type === 'bebas' || sn.type === 'grid' || sn.type === 'arah' ? LINE : GUIDE); }
    const hs = v.handles ?? [];
    while (knobs.length < hs.length) {
      const k = new THREE.Group(), rim = new THREE.Mesh(dotGeo, rimMat), core = new THREE.Mesh(dotGeo, knobMat);
      rim.scale.setScalar(1.35); rim.renderOrder = 24; core.renderOrder = 25;
      k.add(rim, core); knobs.push(k); group.add(k);
    }
    knobs.forEach((k, i) => { k.visible = i < hs.length; if (hs[i]) k.position.set(...hs[i].at); });
    labels = v.labels ?? [];
    while (tags.length < labels.length) {
      const t = document.createElement('div');
      t.style.cssText = 'position:absolute;left:0;top:0;padding:2px 7px;border-radius:6px;background:rgba(24,38,34,.86);color:#fff;font:600 12px/1.35 system-ui,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums;will-change:transform';
      layer.append(t); tags.push(t);
    }
    tags.forEach((t, i) => { if (labels[i]) { if (t.textContent !== labels[i].text) t.textContent = labels[i].text; } else t.style.display = 'none'; });

    view.setSelection(s.selection);
    view.setHover(v.hover ?? null);
    drawGrid(v.y);
  }

  function drawGrid(y: number): void {
    const { width: W, depth: D } = s.doc.lot, g = s.options.grid >= 0.5 ? s.options.grid : 1, on = s.toolId !== 'select' && s.toolId !== 'paint' && s.toolId !== 'delete' && s.toolId !== 'eyedropper';
    const key = `${on}|${W}|${D}|${g}|${y}`;
    if (key === gridKey) return;
    gridKey = key;
    const seg: Vec3[] = [];
    if (on) {
      for (let x = 0; x <= W + 1e-6; x += g) seg.push([x, y + 0.01, 0], [x, y + 0.01, D]);
      for (let z = 0; z <= D + 1e-6; z += g) seg.push([0, y + 0.01, z], [W, y + 0.01, z]);
    }
    setLines(grid, seg);
  }

  const tmp = new THREE.Vector3(), eye = new THREE.Vector3();
  /** ukuran dunia dari `px` piksel di titik p */
  const pixel = (p: THREE.Vector3, px: number): number => {
    const cam = engine.camera, h = engine.canvas.clientHeight || 1;
    if ((cam as THREE.OrthographicCamera).isOrthographicCamera) { const o = cam as THREE.OrthographicCamera; return (px * (o.top - o.bottom)) / o.zoom / h; }
    const c = cam as THREE.PerspectiveCamera;
    return (px * 2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * eye.setFromMatrixPosition(c.matrixWorld).distanceTo(p)) / (c.zoom || 1) / h;
  };

  return {
    group,
    markDirty() { dirty = true; },
    update() {
      if (!visible) return;
      if (dirty) { dirty = false; rebuild(); }
      if (marker.visible) marker.scale.setScalar(pixel(marker.position, 4.5));
      for (const k of knobs) if (k.visible) k.scale.setScalar(pixel(k.position, 5.5));
      const W = engine.canvas.clientWidth, H = engine.canvas.clientHeight, placed: [number, number][] = [];
      labels.forEach((l, i) => {
        tmp.set(...l.at).project(engine.camera);
        const t = tags[i], show = tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
        t.style.display = show ? '' : 'none';
        if (!show) return;
        const x = ((tmp.x + 1) / 2) * W;
        let y = ((1 - tmp.y) / 2) * H - 16;
        while (placed.some((q) => Math.abs(q[0] - x) < 66 && Math.abs(q[1] - y) < 19)) y -= 20;
        placed.push([x, y]);
        t.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
      });
    },
    setVisible(v) {
      visible = v;
      group.visible = v;
      layer.style.display = v ? '' : 'none';
      dirty = true;
      if (!v) { for (const o of hidden.splice(0)) o.visible = true; view.setHover(null); view.setSelection([]); }
    },
    dispose() {
      group.removeFromParent(); layer.remove();
      for (const o of [work, edges, guides, grid]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      for (const m of [ghost, dotMat, knobMat, rimMat]) m.dispose();
      dotGeo.dispose(); for (const g of temp) g.dispose();
    },
  };
}
