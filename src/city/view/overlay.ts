/** Lapisan alat Mode Kota: peta panas per petak, batas wilayah, bayangan penempatan, radius layanan, dan tanda pilihan. */
import * as THREE from 'three';
import type { Id } from '../../contracts';
import { CELL, MAP, REGION, REGIONS, ZONES, cellIndex, type CitySim, type Ghost, type OverlayId, type ZoneId } from '../types';
import { inHome } from './roads';

export const ZONE_COLORS: Record<ZoneId, string> = { rumah: '#57b857', apartemen: '#1f8f7a', niaga: '#3f8fe0', kantor: '#8a63d2', industri: '#e0a52e', tani: '#a9c23f' };
const RAMP = ['#b8342b', '#e8833a', '#f2d05c', '#8cc45a', '#2f8f4e'].map((c) => new THREE.Color(c));
const BAD = new Set<OverlayId>(['polusi', 'macet']);
const ONE_HUE: Partial<Record<OverlayId, string>> = { nilai: '#2f7fd6', listrik: '#f0b429', air: '#2a9fd0' };

/** Warna sRGB 0..255 + alfa untuk nilai 0..100. */
export function heat(id: OverlayId, value: number, out = new THREE.Color()): [number, number, number, number] {
  const v = Math.min(100, Math.max(0, value)) / 100, hue = ONE_HUE[id];
  if (hue) out.set('#e9e6dc').lerp(new THREE.Color(hue), v);
  else { const t = (BAD.has(id) ? 1 - v : v) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(t)); out.copy(RAMP[i]).lerp(RAMP[i + 1], t - i); }
  out.convertLinearToSRGB();
  // yang tidak terpengaruh dibiarkan samar supaya peta tetap terbaca
  const quiet = BAD.has(id) || hue ? 0.12 + 0.88 * Math.min(1, v * 3) : 0.35 + 0.65 * Math.min(1, v * 4);
  return [out.r * 255, out.g * 255, out.b * 255, quiet * 215];
}

export interface CityOverlay {
  readonly root: THREE.Group;
  set(id: OverlayId | null): void;
  readonly id: OverlayId | null;
  refresh(): void;
  regions(show: boolean): void;
  ghost(g: Ghost | null): void;
  /** kotak pilihan [x0, z0, x1, z1] dalam meter kota */
  select(box: readonly number[] | null): void;
  /** cincin di bawah warga, meter kota */
  mark(p: readonly [number, number, number] | null): void;
  update(dt: number): void;
  dispose(): void;
}

const flat = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2);

export function createCityOverlay(sim: CitySim, preview: (model: Id) => Promise<THREE.BufferGeometry | null>): CityOverlay {
  const root = new THREE.Group(), S = MAP * CELL, data = new Uint8Array(MAP * MAP * 4), tex = new THREE.DataTexture(data, MAP, MAP);
  root.name = 'alat_kota';
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  const basic = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...o });
  const add = <G extends THREE.BufferGeometry, M extends THREE.Material>(g: G, m: M, order: number, name: string) => {
    const o = new THREE.Mesh(g, m);
    o.name = name; o.renderOrder = order; o.visible = false; o.raycast = () => {}; o.frustumCulled = false;
    root.add(o);
    return o;
  };
  const heatMat = basic({ map: tex });
  heatMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 kotak = abs( fract( vMapUv * ${MAP}.0 ) - 0.5 ), lebar = fwidth( vMapUv * ${MAP}.0 );
      float tepi = max( smoothstep( 0.5 - lebar.x * 1.5, 0.5, kotak.x ), smoothstep( 0.5 - lebar.y * 1.5, 0.5, kotak.y ) ) * ( 1.0 - smoothstep( 0.05, 0.2, max( lebar.x, lebar.y ) ) );
      diffuseColor.rgb *= 1.0 - 0.25 * tepi;`);
  };
  const plane = add(flat(new THREE.PlaneGeometry(S, S)).translate(S / 2, 0.34, S / 2), heatMat, 8, 'peta_panas');
  { const uv = plane.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }

  const border = add(new THREE.BufferGeometry(), basic({ color: '#ffe9a8', opacity: 0.8 }), 9, 'batas_wilayah');
  const ok = new THREE.Color('#35c46a'), bad = new THREE.Color('#e5463a'), tint = new THREE.Color(), m4 = new THREE.Matrix4();
  const tile = flat(new THREE.PlaneGeometry(CELL - 0.7, CELL - 0.7)), cellMat = basic({ opacity: 0.5 });
  let cells: THREE.InstancedMesh = new THREE.InstancedMesh(tile, cellMat, 64);
  const setup = (c: THREE.InstancedMesh) => { c.renderOrder = 10; c.frustumCulled = false; c.count = 0; c.raycast = () => {}; c.name = 'petak_alat'; root.add(c); return c; };
  setup(cells);

  const ghostMat = new THREE.MeshStandardMaterial({ name: 'bayangan_bangunan', transparent: true, opacity: 0.62, roughness: 0.7, emissiveIntensity: 0.25, depthWrite: true });
  const empty = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), model = add(empty as THREE.BufferGeometry, ghostMat, 11, 'bayangan_bangunan');
  model.castShadow = false;
  const arrow = add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-2.2, 0, 0, 2.2, 0, 0, 0, 0, 3.2], 3)), basic({ color: '#ffffff', opacity: 0.9, side: THREE.DoubleSide }), 12, 'arah_muka');
  const ringMat = basic({ color: '#4aa8ff', opacity: 0.75 }), diskMat = basic({ color: '#4aa8ff', opacity: 0.12 });
  const ring = add(flat(new THREE.RingGeometry(0.985, 1, 96)), ringMat, 9, 'radius_tepi'), disk = add(flat(new THREE.CircleGeometry(1, 64)), diskMat, 8, 'radius');

  const frame = add(new THREE.BufferGeometry(), basic({ color: '#ffffff', opacity: 0.95 }), 13, 'pilihan');
  const halo = add(flat(new THREE.RingGeometry(0.75, 1, 40)), basic({ color: '#ffffff', opacity: 0.95, depthTest: false }), 13, 'pilihan_warga');

  let id: OverlayId | null = null, wanted = '', time = 0 , waiting = 0;
  const color = new THREE.Color();
  /** pita datar dari ruas-ruas [x0, z0, x1, z1] */
  const ribbon = (list: number[][], y: number): THREE.BufferGeometry => {
    const pos: number[] = [];
    for (const [x0, z0, x1, z1] of list) pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0);
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  };
  const swap = (m: THREE.Mesh, g: THREE.BufferGeometry) => { m.geometry.dispose(); m.geometry = g; };

  const api: CityOverlay = {
    root,
    get id() { return id; },
    set(next) { id = next; plane.visible = id !== null; if (id) api.refresh(); },
    refresh() {
      if (!id) return;
      const g = sim.state.grid, values = id === 'zona' ? null : sim.overlay(id);
      for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
        const i = cellIndex(x, z), o = i * 4;
        if (g.terrain[i] || inHome(x, z)) { data[o + 3] = 0; continue; }
        if (values) data.set(heat(id, values[i], color), o);
        else if (g.zone[i] && !g.road[i]) { color.set(ZONE_COLORS[ZONES[g.zone[i] - 1]]).convertLinearToSRGB(); data[o] = color.r * 255; data[o + 1] = color.g * 255; data[o + 2] = color.b * 255; data[o + 3] = 190; }
        else data[o + 3] = 0;
      }
      tex.needsUpdate = true;
    },
    regions(show) {
      const list: number[][] = [], own = (rx: number, rz: number) => rx >= 0 && rz >= 0 && rx < REGIONS && rz < REGIONS && sim.state.regions[rz * REGIONS + rx], L = REGION * CELL, w = 0.7;
      if (show) for (let rz = 0; rz < REGIONS; rz++) for (let rx = 0; rx < REGIONS; rx++) if (own(rx, rz)) {
        const x0 = rx * L, z0 = rz * L, x1 = x0 + L, z1 = z0 + L;
        // putus-putus tiap 8 m supaya tidak tertukar dengan jalan
        for (let k = 0; k < L; k += 8) {
          if (!own(rx, rz - 1)) list.push([x0 + k, z0 - w, x0 + k + 5, z0 + w]);
          if (!own(rx, rz + 1)) list.push([x0 + k, z1 - w, x0 + k + 5, z1 + w]);
          if (!own(rx - 1, rz)) list.push([x0 - w, z0 + k, x0 + w, z0 + k + 5]);
          if (!own(rx + 1, rz)) list.push([x1 - w, z0 + k, x1 + w, z0 + k + 5]);
        }
      }
      swap(border, ribbon(list, 0.3));
      border.visible = list.length > 0;
    },
    ghost(g) {
      const list = g?.cells ?? [];
      if (list.length > cells.instanceMatrix.count) { cells.removeFromParent(); cells.dispose(); cells = setup(new THREE.InstancedMesh(tile, cellMat, Math.max(list.length, cells.instanceMatrix.count * 2))); }
      list.forEach((c, i) => {
        cells.setMatrixAt(i, m4.makeTranslation((c.x + 0.5) * CELL, 0.42, (c.z + 0.5) * CELL));
        cells.setColorAt(i, c.ok ? (g?.kind === 'cells' && g.color ? tint.set(g.color) : ok) : bad);
      });
      cells.count = list.length; cells.visible = list.length > 0;
      cells.instanceMatrix.needsUpdate = true; if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
      const m = g?.kind === 'model' ? g : null;
      model.visible = arrow.visible = !!m; ring.visible = disk.visible = !!m?.radius;
      if (!m) { wanted = ''; return; }
      // tapak dari petak yang diperiksa; tanpa petak dianggap 1x1
      const xs = list.map((c) => c.x), zs = list.map((c) => c.z), x0 = Math.min(m.x, ...xs), z0 = Math.min(m.z, ...zs), w = Math.max(m.x, ...xs) - x0 + 1, dp = Math.max(m.z, ...zs) - z0 + 1;
      const cx = (x0 + w / 2) * CELL, cz = (z0 + dp / 2) * CELL, a = (m.rot * Math.PI) / 2, deep = ((m.rot % 2 ? w : dp) * CELL) / 2;
      ghostMat.color.copy(m.ok ? ok : bad).lerp(tint.set('#ffffff'), 0.35); ghostMat.emissive.copy(m.ok ? ok : bad);
      model.position.set(cx, 0.05, cz); model.rotation.y = a;
      arrow.position.set(cx + Math.sin(a) * (deep + 0.6), 0.5, cz + Math.cos(a) * (deep + 0.6)); arrow.rotation.y = a;
      if (m.radius) for (const o of [ring, disk]) { o.position.set(cx, 0.38, cz); o.scale.set(m.radius * CELL, 1, m.radius * CELL); }
      if (wanted !== m.model) {
        wanted = m.model;
        const box = () => { model.geometry = empty; model.scale.set((m.rot % 2 ? dp : w) * CELL - 5, 6, (m.rot % 2 ? w : dp) * CELL - 5); };
        box();
        const ticket = ++waiting;
        void preview(m.model).then((geo) => { if (ticket !== waiting || wanted !== m.model) return; if (geo) { model.geometry = geo; model.scale.setScalar(1); } else box(); }).catch(() => {});
      }
    },
    select(b) {
      frame.visible = !!b;
      if (!b) return;
      const [x0, z0, x1, z1] = b, t = 0.55, l = Math.min(5, (x1 - x0) * 0.32), bars: number[][] = [];
      for (const [x, z, sx, sz] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]]) {
        bars.push([Math.min(x, x + sx * l), Math.min(z, z + sz * t), Math.max(x, x + sx * l), Math.max(z, z + sz * t)], [Math.min(x, x + sx * t), Math.min(z + sz * t, z + sz * l), Math.max(x, x + sx * t), Math.max(z + sz * t, z + sz * l)]);
      }
      swap(frame, ribbon(bars, 0.45));
    },
    mark(p) { halo.visible = !!p; if (p) halo.position.set(p[0], p[1] + 0.12, p[2]); },
    update(dt) {
      time += dt;
      const k = 0.72 + 0.28 * Math.sin(time * 4);
      (frame.material as THREE.MeshBasicMaterial).opacity = k;
      if (halo.visible) halo.scale.setScalar(1 + 0.18 * Math.sin(time * 4));
    },
    dispose() {
      for (const o of root.children) { const m = o as THREE.Mesh; if (m !== model) m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      empty.dispose(); tex.dispose(); cells.dispose(); root.removeFromParent();
    },
  };
  return api;
}
