/** Lalu lintas pada kota contoh, digambar oleh CityView sungguhan. */
import * as THREE from 'three';
import type { AssetLibrary, Vec3 } from '../src/contracts';
import { CELL, cityOrigin, type Era } from '../src/city/types';
import type { CityAtlas } from '../src/city/view/atlas';
import { createCityView } from '../src/city/view';
import type { TrafficDebug } from '../src/city/view/traffic';
import type { GriyaEngine } from '../src/engine/engine';
import { N, X0, Z0, kotaContoh } from './warga-kota';

interface Ctx { engine: GriyaEngine; assets: AssetLibrary; atlas: CityAtlas; look: (at: Vec3, dist: number, az: number, el: number) => void; dev: Record<string, unknown>; info: HTMLElement; q: URLSearchParams; jam: number }
export async function lalin({ engine, assets, look, dev, info, q, jam }: Ctx): Promise<void> {
  const era = Number(q.get('era') ?? 2) as Era, kecepatan = Number(q.get('v') ?? 1), lot = { id: 'kavling_8x15', name: '', width: 8, depth: 15, price: 0 }, origin = cityOrigin(lot);
  const sim = kotaContoh(era, jam === 9.5 ? 7.15 : jam, Number(q.get('padat') ?? 1)), view = createCityView({ engine, assets, sim, lot });
  view.setDetail('city'); view.setNight(jam < 5.8 || jam > 18.2);
  for (const o of engine.scene.children) if ((o as THREE.Mesh).geometry?.type === 'PlaneGeometry') o.visible = false;

  await view.settled();
  const tr = (engine.scene.getObjectByName('lalu_lintas')?.userData.lalin ?? null) as TrafficDebug | null;
  const cx = (X0 + N * 2 + 0.5) * CELL + origin[0], cz = (Z0 + N * 2 + 0.5) * CELL + origin[1];

  engine.onFrame((dt) => { sim.state.minutes += dt * kecepatan * 0.35; view.update(dt, kecepatan); });
  look([cx, 0, cz], 230, 25, 42);
  const PANDANG: (() => void)[] = [
    () => look([cx, 0, cz], 230, 25, 42),
    () => look([cx, 0, cz + 8], 70, 20, 32),
    () => { const p = cari('mobil'); look([p[0], 0.5, p[1]], 26, 40, 24); },
    () => { const p = cari('orang'); look([p[0], 0.9, p[1]], 9, 30, 20); },
    () => { const p = cari('proyek'); look([p[0], 1, p[1]], 24, 25, 50); },
    () => { const p = cari('tukang'); look([p[0], 0.9, p[1]], 9, 200, 24); },
    () => ikut((v) => /motor|skuter/.test(v.jenis)), () => ikut((v) => /sepeda|becak/.test(v.jenis)), () => ikut((v) => v.len > 7.5, 24),
  ];

  /** kamera menempel pada satu kendaraan */
  let ekor: { v: { x: number; z: number; h: number; selesai: boolean }; d: number } | null = null;
  engine.onFrame(() => { if (ekor && !ekor.v.selesai) look([ekor.v.x + origin[0], 0.8, ekor.v.z + origin[1]], ekor.d, (ekor.v.h * 180) / Math.PI + 42, 17); });
  function ikut(f: (v: { jenis: string; len: number; q: number }) => boolean, d = 8): void { const l = (tr?.lalin.list ?? []).filter((v) => f(v) && v.q === 0), v = l.sort((a, b) => b.v - a.v)[0]; if (v) ekor = { v, d }; else info.textContent = 'tidak ada'; }
  function cari(apa: string): [number, number] {
    if (apa === 'proyek') { const b = [...sim.state.buildings.values()].find((o) => o.progress < 0.8 && o.model.startsWith('warga') && Math.abs(o.x - X0 - 12) < 9); return b ? [(b.x + 0.5) * CELL + origin[0], (b.z + 0.5) * CELL + origin[1]] : [cx, cz]; }
    const l: { x: number; z: number }[] = apa === 'mobil' ? tr?.lalin.list ?? [] : (tr?.trotoar.list ?? []).filter((p) => (apa === 'tukang' ? p.sisa === Infinity || p.fase === 'bolak' : p.fase === 'jalan' || (p.fase === 'diam' && p.sisa !== Infinity)));
    let best = [cx - origin[0], cz - origin[1]], top = -1;
    for (const p of l) { const n = l.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < (apa === 'mobil' ? 18 : 5)).length; if (n > top) { top = n; best = [p.x, p.z]; } }
    return [best[0] + origin[0], best[1] + origin[1]];
  }
  Object.assign(dev, { sim, view, traffic: () => tr, pandang: () => PANDANG.length, ke: (i: number) => { ekor = null; PANDANG[i](); }, ukur: () => ({ ...view.stats(), ms: tr?.ms, engine: engine.stats() }) });
  info.textContent = `era ${era}, ${sim.state.citizens.size} warga, ${sim.state.buildings.size} bangunan`;
}
