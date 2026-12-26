/** Gambar kota: tanah, jalan, bangunan, pemandangan, lalu lintas, dan alat, disatukan dan disinkronkan dengan simulasi kota. */
import * as THREE from 'three';
import type { AssetLibrary, Engine, Id, Lot } from '../../contracts';
import { CELL, cityOrigin, inMap, type Building, type CityEvent, type CitySim, type CityTraffic, type CityView } from '../types';
import { createCityAtlas, type CityAtlas } from './atlas';
import { createCityBuildings, isHome } from './buildings';
import { createCityGround, occupancy } from './ground';
import { createCityOverlay } from './overlay';
import { createHomeProxy } from './proxy';
import { createCityRails, isStation, type CityRails } from './rails';
import { createCityScenery } from './scenery';

export type { CityAtlas } from './atlas';
export { ROAD_SIZE, ROAD_Y } from './roads';

type TrafficModule = { createCityTraffic(d: { engine: Engine; assets: AssetLibrary; sim: CitySim; atlas: CityAtlas; origin: () => [number, number]; rails: CityRails }): CityTraffic };
type HomesModule = { bakeHome(atlas: CityAtlas, assets: AssetLibrary, id: Id): Promise<THREE.BufferGeometry[][]> };
// Dimuat lewat glob supaya kota tetap tampil walau modulnya belum ada.
const TRAFFIC = import.meta.glob<TrafficModule>('./traffic.ts'), HOMES = import.meta.glob<HomesModule>('../homes.ts');

export function createCityView(d: { engine: Engine; assets: AssetLibrary; sim: CitySim; lot: Lot }): CityView {
  const { engine, assets, sim } = d, root = new THREE.Group();
  root.name = 'kota';
  engine.scene.add(root);
  let origin = cityOrigin(d.lot), detail: 'city' | 'near' = 'near', night = 0, nightGoal = 0, alive = true, selected: { building: number | null; citizen: number | null } = { building: null, citizen: null };
  let overlayWait = 0, overlayDirty = false, cover: Uint8Array = new Uint8Array(0), coverDirty = true;
  const occupied = () => { if (coverDirty || !cover.length) { coverDirty = false; cover = occupancy(sim.state.buildings.values(), cover.length ? cover : undefined); } return cover; };

  const atlas = createCityAtlas(assets);
  const homes = HOMES['../homes.ts'], bakeHome = homes ? async (a: CityAtlas, id: Id) => (await homes()).bakeHome(a, assets, id) : null;
  const ground = createCityGround(sim, atlas);
  const rails = createCityRails(sim, atlas, () => { for (const b of sim.state.buildings.values()) if (isStation(b)) buildings.sync(b.id); });
  const buildings = createCityBuildings({ engine, assets, sim, atlas, homes: bakeHome, linked: (id) => rails.linked.has(id) });
  const scenery = createCityScenery({ engine, assets, sim, atlas, occupied });
  const overlay = createCityOverlay(sim, async (model) => (assets.asset(model) || (isHome(model) && bakeHome) ? buildings.preview(model) : null));
  root.add(ground.root, rails.root, buildings.root, scenery.root, overlay.root);
  const home = createHomeProxy(assets, atlas);
  engine.scene.add(home.root);

  let traffic: CityTraffic | null = null;
  const trafficReady = (async () => {
    const load = TRAFFIC['./traffic.ts'];
    if (!load) return;
    const m = await load();
    if (!alive) return;
    traffic = m.createCityTraffic({ engine, assets, sim, atlas, origin: () => origin, rails });
    engine.scene.add(traffic.root);
    traffic.setNight(nightGoal > 0.5);
    traffic.reset();
  })().catch((e) => console.warn('Lalu lintas kota gagal dimuat', e));

  function place(): void { root.position.set(origin[0], 0, origin[1]); root.updateMatrixWorld(true); }
  function applyDetail(): void {
    const city = detail === 'city';
    if (!city) home.root.visible = false; // di Mode Bangun dan Hidup selalu rumah aslinya
    buildings.setDetail(detail); scenery.setDetail(detail);
    ground.setDim(city ? 1 : 0);
    overlay.regions(city);
  }
  function reset(): void {
    coverDirty = true; known.clear();
    for (const b of sim.state.buildings.values()) known.add(b.id);
    ground.reset(); rails.changed(); buildings.reset(); scenery.reset(ground.terrain); overlay.regions(detail === 'city'); overlay.refresh(); traffic?.reset();
    place();
  }

  /** bangunan yang tapaknya sudah dihitung */
  const known = new Set<number>(), stations = new Set<number>();
  const chunksOf = (b: Pick<Building, 'x' | 'z' | 'w' | 'd'>) => [...new Set([[b.x, b.z], [b.x + b.w - 1, b.z], [b.x, b.z + b.d - 1], [b.x + b.w - 1, b.z + b.d - 1]].map(([x, z]) => Math.floor(z / 16) * 5 + Math.floor(x / 16)))];
  const off = sim.on((e: CityEvent) => {
    switch (e.type) {
      case 'building': {
        const b = sim.state.buildings.get(e.id);
        buildings.sync(e.id);
        if (isStation(b)) { stations.add(e.id); rails.changed(); }
        if (b && !known.has(b.id)) { known.add(b.id); coverDirty = true; ground.cellsChanged(); scenery.changed(chunksOf(b)); }
        break;
      }
      case 'removed': if (stations.delete(e.id) || rails.linked.has(e.id)) rails.changed(); buildings.remove(e.id); known.delete(e.id); coverDirty = true; ground.cellsChanged(); scenery.changed(); if (selected.building === e.id) api.setSelected(null); break;
      case 'rails': rails.changed(); scenery.changed(); traffic?.roadsChanged(); break;
      case 'roads': rails.changed(); coverDirty = true; scenery.changed(ground.roadsChanged()); traffic?.roadsChanged(); break;
      case 'zones': ground.cellsChanged(); scenery.changed(); break;
      case 'regions': ground.cellsChanged(); overlay.regions(detail === 'city'); break;
      case 'era': scenery.setEra(sim.state.era); break;
      case 'load': return;                                       // perakit memanggil reset()
      case 'hour': break;
      default: return;
    }
    overlayDirty = true;
  });

  const eye = new THREE.Vector3(), focus = new THREE.Vector3(), frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), ray = new THREE.Ray();
  const api: CityView = {
    root,
    setDetail(v) { if (v !== detail) { detail = v; applyDetail(); } },
    setLot(lot) { origin = cityOrigin(lot); place(); },
    homeFar(scene) {
      const dist = engine.view().dist, far = detail === 'city' && dist > (home.root.visible ? 62 : 70);
      if (far) home.prepare(scene);
      return (home.root.visible = far && home.ready);
    },
    reset,
    setNight(on) { nightGoal = on ? 1 : 0; traffic?.setNight(on); },
    setOverlay(id) { overlay.set(id); atlas.uniforms.uRedup.value = id ? 0.72 : 0; overlayDirty = false; },
    setGhost(g) { overlay.ghost(g); },
    setSelected(building, citizen = null) {
      selected = { building, citizen: citizen ?? null };
      overlay.select(building === null ? null : buildings.box(building));
      traffic?.follow(selected.citizen);
      if (selected.citizen === null) overlay.mark(null);
    },
    pick(caster) {
      ray.copy(caster.ray); ray.origin.x -= origin[0]; ray.origin.z -= origin[1];
      const person = traffic?.pick(caster) ?? null, hit = buildings.hit(ray), t = ray.direction.y < -1e-4 ? -ray.origin.y / ray.direction.y : Infinity;
      const near = Math.min(hit?.distance ?? Infinity, t);
      if (person && person.distance < near + 1.5) {
        const p = caster.ray.at(person.distance, new THREE.Vector3());
        return { x: Math.floor((p.x - origin[0]) / CELL), z: Math.floor((p.z - origin[1]) / CELL), citizen: person.citizen, point: [p.x, p.y, p.z] };
      }
      if (!Number.isFinite(near)) return null;
      const p = caster.ray.at(near, new THREE.Vector3()), building = hit && hit.distance <= t ? sim.state.buildings.get(hit.id) : undefined;
      let x = Math.floor((p.x - origin[0]) / CELL), z = Math.floor((p.z - origin[1]) / CELL);
      if (building) { x = Math.min(building.x + building.w - 1, Math.max(building.x, x)); z = Math.min(building.z + building.d - 1, Math.max(building.z, z)); }
      if (!inMap(x, z)) return null;
      const id = building?.id ?? sim.buildingAt(x, z)?.id;
      return { x, z, ...(id !== undefined ? { building: id } : {}), point: [p.x, p.y, p.z] };
    },
    locate(t) {
      if (t.citizen !== undefined) { const p = traffic?.locate(t.citizen); if (p) return p; }
      const b = t.building !== undefined ? sim.state.buildings.get(t.building) : undefined;
      if (!b) return null;
      return [(b.x + b.w / 2) * CELL + origin[0], (buildings.box(b.id)?.[4] ?? 0) / 2, (b.z + b.d / 2) * CELL + origin[1]];
    },
    update(dt, minutesPerSecond) {
      if (night !== nightGoal) {
        night = nightGoal > night ? Math.min(nightGoal, night + dt * 0.6) : Math.max(nightGoal, night - dt * 0.6);
        atlas.setNight(night); scenery.setNight(night);
      }
      atlas.uniforms.uJam.value = (atlas.uniforms.uJam.value + dt) % 4096;
      const cam = engine.camera, v = engine.view();
      eye.setFromMatrixPosition(cam.matrixWorld); eye.x -= origin[0]; eye.z -= origin[1];
      frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(root.matrixWorld));
      ground.update(dt); rails.update(dt, eye, (c) => traffic?.closed(c) ?? false); buildings.update(dt, eye, frustum); scenery.update(dt, eye, frustum); overlay.update(dt);
      overlayWait -= dt;
      if (overlayDirty && overlay.id && overlayWait <= 0) { overlay.refresh(); overlayDirty = false; overlayWait = 0.5; }
      if (traffic) {
        traffic.update(dt, minutesPerSecond, cam, focus.set(v.x, 0, v.z));
        if (selected.citizen !== null) { const p = traffic.locate(selected.citizen); overlay.mark(p ? [p[0] - origin[0], p[1], p[2] - origin[1]] : null); }
      }
    },
    async settled() { await trafficReady; await buildings.settled(); await atlas.settled(); },
    stats() {
      const b = buildings.stats(), t = traffic?.stats() ?? { vehicles: 0, walkers: 0 };
      return { buildings: b.buildings, vehicles: t.vehicles, walkers: t.walkers, triangles: Math.round(b.triangles + ground.triangles() + rails.triangles() + scenery.triangles()) };
    },
    dispose() {
      alive = false;
      off(); traffic?.dispose(); traffic?.root.removeFromParent();
      overlay.dispose(); rails.dispose(); scenery.dispose(); buildings.dispose(); ground.dispose(); home.dispose(); atlas.dispose();
      root.removeFromParent();
    },
  };
  reset(); applyDetail();
  return api;
}
