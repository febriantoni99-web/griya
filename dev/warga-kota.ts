/** Kota contoh untuk halaman uji dan tes lalu lintas: petak 3 x 3 di antara jalan, warga dan pekerjaan dari katalog. */
import { CATALOG, modelOf } from '../src/city/catalog';
import { CAREERS } from '../src/city/careers';
import { ROSTER } from '../src/city/roster';
import { createCitySim } from '../src/city/sim';
import { HOME_MODELS, MAP, ROAD, TERRAIN, cellIndex, type Building, type Citizen, type CitySim, type Era } from '../src/city/types';

export const X0 = 50, Z0 = 28, N = 6;
export function kotaContoh(era: Era, jam: number, keluarga = 1): CitySim {
  const sim = createCitySim({ seed: 5 }), s = sim.state;
  let bibit = 11; const r = () => { bibit = (Math.imul(bibit, 1103515245) + 12345) & 0x7fffffff; return bibit / 0x7fffffff; };
  const x1 = X0 + N * 4, z1 = Z0 + N * 4, jalan = era < 1 ? ROAD.tanah : ROAD.aspal;
  for (const b of [...s.buildings.values()]) if (b.x >= X0 - 4) { s.buildings.delete(b.id); for (const c of [...s.citizens.values()]) if (c.home === b.id || c.work === b.id) s.citizens.delete(c.id); }
  for (let z = Z0 - 3; z <= z1 + 3; z++) for (let x = X0 - 4; x < Math.min(MAP, x1 + 4); x++) { const i = cellIndex(x, z); s.grid.terrain[i] = TERRAIN.darat; s.grid.road[i] = 0; s.grid.zone[i] = 0; }
  for (let z = Z0; z <= z1; z++) for (let x = X0; x <= x1; x++) if ((x - X0) % 4 === 0 || (z - Z0) % 4 === 0) s.grid.road[cellIndex(x, z)] = era >= 2 && x === X0 + 12 ? ROAD.raya : jalan;
  for (let x = 46; x <= X0; x++) s.grid.road[cellIndex(x, 40)] = ROAD.aspal;
  s.regions.fill(true); s.era = era; s.minutes = 1440 * 2 + jam * 60;
  const lain = CATALOG.filter((m) => m.era <= era && m.w === 1 && m.d === 1 && !m.unique && m.category !== 'utilitas'), dua = CATALOG.filter((m) => m.era <= era && m.w === 2 && m.d === 2 && !m.unique), rumah = HOME_MODELS.filter((m) => m.level <= era + 1 && m.level >= era - 1), kerja: Building[] = [], tinggal: Building[] = [];
  const taruh = (model: string, x: number, z: number, rot: 0 | 1 | 2 | 3, progress = 1) => {
    const m = modelOf(model)!, [w, d] = rot % 2 ? [m.d, m.w] : [m.w, m.d];
    const b: Building = { id: s.nextId++, model, x, z, w, d, rot, zone: m.zone ?? (model.startsWith('warga') ? 'rumah' : null), level: m.level, progress, variant: Math.floor(r() * 256), families: 0, workers: 0, happy: 70, powered: true, watered: true, strain: 0, abandoned: false, fire: 0, builtDay: 1 };
    s.buildings.set(b.id, b);
    if (progress < 1) return b;
    if (model.startsWith('warga')) tinggal.push(b); else if (m.jobs) kerja.push(b);
    return b;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + i * 4 + 1, z = Z0 + j * 4 + 1, tepi: [number, number, 0 | 1 | 2 | 3][] = [[0, 0, 2], [1, 0, 2], [2, 0, 2], [0, 2, 0], [1, 2, 0], [2, 2, 0], [0, 1, 3], [2, 1, 1]];
    if (era >= 1 && dua.length && r() < 0.22) { taruh(dua[Math.floor(r() * dua.length)].id, x, z, 2); for (const [a, b, q] of tepi) if (a === 2 || b === 2) taruh(r() < 0.6 ? rumah[Math.floor(r() * rumah.length)].id : lain[Math.floor(r() * lain.length)].id, x + a, z + b, q); continue; }
    for (const [a, b, q] of tepi) { const bangun = r() < 0.09; taruh(r() < 0.62 ? rumah[Math.floor(r() * rumah.length)].id : lain[Math.floor(r() * lain.length)].id, x + a, z + b, q, bangun ? 0.1 + r() * 0.8 : 1); }
  }
  for (const id of ['terminal_angkot', 'pos_polisi', 'pos_damkar', 'puskesmas', 'sekolah_dasar', 'tps3r', 'taman_kecil']) { const m = modelOf(id)!; if (m.era > era && id !== 'terminal_angkot') continue; const k = tinggal.find((b) => b.rot === 0 && s.buildings.has(b.id) && [...Array(m.w).keys()].every((dx) => { const q = [...s.buildings.values()].find((o) => o.x === b.x + dx && o.z === b.z && o.w * o.d === 1); return q && (b.x + dx - X0) % 4 !== 0; })); if (!k) continue; for (let dx = 0; dx < m.w; dx++) for (const o of [...s.buildings.values()]) if (o.x === k.x + dx && o.z === k.z) { s.buildings.delete(o.id); for (const l of [tinggal, kerja]) { const n = l.indexOf(o); if (n >= 0) l.splice(n, 1); } } taruh(id, k.x, k.z, 0); }
  let tokoh = 0;
  for (const h of tinggal) for (let k = 0; k < (era + 1) * keluarga; k++) {
    const keluargaSeed = Math.floor(r() * 0x0fffffff);
    for (let q = 0; q < 3; q++) {
      const age = q < 2 ? 22 + Math.floor(r() * 36) : 7 + Math.floor(r() * 10), w = q < 2 && kerja.length ? kerja[Math.floor(r() * kerja.length)] : undefined, m = w && modelOf(w.model), l = m ? CAREERS.filter((c) => !c.atHome && c.works.includes(m.category) && c.era <= era) : [], f = q < 2 && r() < 0.1 ? ROSTER[tokoh++ % ROSTER.length] : undefined;
      const c: Citizen = { id: s.nextId++, seed: (keluargaSeed << 3) | q, name: f?.name ?? `Warga ${s.nextId}`, female: f?.female ?? r() < 0.5, age, home: h.id, work: w && l.length ? w.id : 0, career: l.length ? l[Math.floor(r() * l.length)].id : null, edu: 1, happy: 60, money: Math.floor(r() * r() * 6e7), note: '', ...(f ? { figure: f.id } : {}) };
      s.citizens.set(c.id, c);
    }
    h.families++;
  }
  sim.load(sim.serialize());
  return sim;
}

