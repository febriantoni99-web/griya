/** Bangunan zona: tumbuh, dibangun bertahap, naik tingkat, lapuk, dan terbakar. */
import { modelOf, ZONE_MODELS } from '../catalog';
import { cellIndex, homeStage, inMap, MAP, TERRAIN, ZONES, type Building, type Model, type ZoneId } from '../types';
import {
  active, addBuilding, buildable, CELLS, center, clamp, connected, DIRS, dims, dropBuilding, frontCells, news, onNet, pick, releaseOwner, rnd, roadNet, serviceChanged, setWork, share, tally, touch, type World,
} from './world';
import { nearCap } from './economy';
import { demolish, evict, recruit, settle, vacancies } from './people';

/** nilai lahan minimum per tingkat */
const LAND = [0, 0, 26, 38, 54, 71];
/** pabrik dan kebun tidak menuntut lahan mahal */
const PICKY: Record<ZoneId, number> = { rumah: 1, apartemen: 0.8, niaga: 0.8, kantor: 0.8, industri: 0.25, tani: 0.6 };
export const ABANDON = 72, COLLAPSE = ABANDON + 96;
export const hasModel = (w: World, id: string): boolean => { for (const b of w.s.buildings.values()) if (b.model === id) return true; return false; };

/** model zona yang pantas di petak ini sekarang */
/** ukuran terbesar yang pantas: kekurangan zona, atau sebagian kecil kota yang sudah besar */
const room = (w: World, zone: ZoneId): number => Math.max(w.m.gap[zone] * 1.3 + 8, w.s.stats.demand[zone] > 0 ? w.s.stats.population * (zone === 'kantor' ? 0.045 : 0.03) : 0);
function choices(w: World, zone: ZoneId, cell: number, relax = 0): Model[] {
  const { era } = w.s, land = w.f.nilai[cell] + relax, max = room(w, zone);
  const fit = ZONE_MODELS[zone].filter((m) => m.era <= era && land >= LAND[m.level] * PICKY[zone] && (m.homes || m.jobs) <= max && !(m.unique && hasModel(w, m.id)));
  // era baru tidak lagi mendirikan bangunan era lama
  for (let back = zone === 'rumah' ? 1 : 2; back < 5; back++) { const now = fit.filter((m) => m.era >= era - back); if (now.length) return now; }
  return fit;
}
/** urutan acak yang condong ke bangunan besar, bertingkat tinggi, dan yang belum banyak */
function shuffle(w: World, list: Model[]): Model[] {
  if (list.length < 2) return list;
  const n = tally(w), many = [...w.s.buildings.values()].reduce((a, b) => a + (b.zone ? 1 : 0), 0) / 40 + 2;
  return list.map((m) => ({ m, k: rnd(w) * (1 + m.level * 0.8 + (m.w * m.d - 1) * 0.9) * (n.get(m.id) ? 1 / (1 + n.get(m.id)! / many) : 1.8) })).sort((a, b) => b.k - a.k || (a.m.id < b.m.id ? -1 : 1)).map((x) => x.m);
}

/* ------------------------------------------------------------------ tumbuh */
const spots = new Int32Array(CELLS);
export function tryGrow(w: World, zone: ZoneId): void {
  const { s } = w, d = s.stats.demand[zone];
  if (d <= 4 || rnd(w) > (d / 100) * Math.min(0.65, 0.4 + s.stats.population / 2000)) return;
  const net = roadNet(w), want = ZONES.indexOf(zone) + 1;
  let n = 0;
  for (let i = 0; i < CELLS; i++) {
    if (s.grid.zone[i] !== want || w.cover[i] || s.grid.road[i] || s.grid.terrain[i] !== TERRAIN.darat) continue;
    const x = i % MAP;
    if ((x > 0 && net[i - 1]) || (x < MAP - 1 && net[i + 1]) || (i >= MAP && net[i - MAP]) || (i < CELLS - MAP && net[i + MAP])) spots[n++] = i;
  }
  if (!n) return;
  let cell = -1, top = -1e9;
  for (let k = 0; k < 5; k++) {
    const i = spots[Math.floor(rnd(w) * n)];
    const v = (zone === 'industri' || zone === 'tani' ? -w.f.nilai[i] * 0.5 : w.f.nilai[i] - w.f.polusi[i]) + rnd(w) * 14;
    if (v > top) { top = v; cell = i; }
  }
  const x = cell % MAP, z = (cell - x) / MAP, turn = Math.floor(rnd(w) * 4);
  for (const m of shuffle(w, choices(w, zone, cell)).slice(0, 6)) for (let k = 0; k < 4; k++) {
    const rot = ((turn + k) % 4) as 0 | 1 | 2 | 3;
    if (!onNet(w, x + DIRS[rot][0], z + DIRS[rot][1])) continue;
    const at = fit(w, m, x, z, rot, want);
    if (!at) continue;
    const b = addBuilding(w, m, at[0], at[1], rot, zone);
    if (m.w * m.d >= 4 || m.unique) news(w, `Pembangunan ${m.name} dimulai.`, 'good', b);
    else if (zone === 'rumah' && rnd(w) < 0.12) news(w, 'Keluarga pendatang mulai membangun rumahnya sendiri.', 'info', b);
    return;
  }
}
/** cari pojok tempat model muat dengan muka penuh ke jalan dan petak (x, z) di baris depan */
function fit(w: World, m: Model, x: number, z: number, rot: 0 | 1 | 2 | 3, want: number): [number, number] | null {
  const [bw, bd] = dims(m, rot), along = rot % 2 ? bd : bw, start = Math.floor(rnd(w) * along);
  for (let k = 0; k < along; k++) {
    const o = (start + k) % along;
    const x0 = rot === 1 ? x - bw + 1 : rot === 3 ? x : x - o, z0 = rot === 0 ? z - bd + 1 : rot === 2 ? z : z - o;
    if (free(w, x0, z0, bw, bd, want) && faces(w, x0, z0, bw, bd, rot)) return [x0, z0];
  }
  return null;
}
const faces = (w: World, x: number, z: number, bw: number, bd: number, rot: number): boolean => { for (const [a, b] of frontCells(x, z, bw, bd, rot)) if (!onNet(w, a, b)) return false; return true; };
function free(w: World, x0: number, z0: number, bw: number, bd: number, want: number): boolean {
  for (let z = z0; z < z0 + bd; z++) for (let x = x0; x < x0 + bw; x++) if (!buildable(w, x, z) || w.s.grid.zone[cellIndex(x, z)] !== want) return false;
  return true;
}

/* ------------------------------------------------------------------ naik tingkat */
/** bangunan lama yang boleh digantikan tetangganya yang lebih besar */
function derelict(w: World, b: Building): boolean {
  if (!b.zone || b.owner) return false;
  const m = modelOf(b.model)!;
  return b.abandoned || (b.progress >= 1 && b.w * b.d === 1 && m.level <= 2 && m.era <= w.s.era - 2);
}
function tryUpgrade(w: World, b: Building, m: Model): void {
  const { s } = w, zone = b.zone!, cell = center(b), old = m.era <= s.era - 2;
  if (b.strain > 0 || b.happy < 40 + m.level * 3 || (s.era > 0 && !(b.powered && b.watered))) return;
  if (m.jobs > 0 && m.homes === 0 && b.workers < m.jobs * (nearCap(s.stats.population) > 0.5 ? 0.35 : 0.55)) return;
  const today = Math.floor(s.minutes / 1440) + 1, age = today - b.builtDay;
  const land = w.f.nilai[cell] + (old ? 8 + Math.min(24, age * 0.5) : Math.min(10, age * 0.2)), max = w.m.gap[zone] > 0 ? room(w, zone) : m.homes ? 0 : Math.ceil(m.jobs * 0.15) + 1;     // zona yang sudah cukup hanya diperbarui, tidak dibesarkan
  const pool = ZONE_MODELS[zone].filter((x) => x.era <= s.era && (x.level > m.level || (old && x.era > m.era && x.level >= m.level)
    || (age >= 18 && x.level === m.level && x.id !== m.id && x.era >= m.era && x.w === m.w && x.d === m.d))   // gedung lama diremajakan
     && land >= LAND[x.level] * PICKY[zone]
    && x.homes >= m.homes && (x.homes ? x.homes - m.homes : x.jobs - m.jobs) <= max + (x.w * x.d > m.w * m.d && !x.homes ? 60 : 0) && !(x.unique && hasModel(w, x.id)));
  if (!pool.length) return;
  // satu model tidak boleh menguasai zonanya, supaya kota tetap beragam
  const count = tally(w), cap = Math.max(6, (2.2 / ZONE_MODELS[zone].length) * [...s.buildings.values()].reduce((a, x) => a + (x.zone === zone ? 1 : 0), 0));
  const same = pool.filter((x) => x.w === m.w && x.d === m.d && x.level <= m.level + (old ? 2 : 1) && (count.get(x.id) ?? 0) < cap);
  if (same.length && (zone === 'rumah' || rnd(w) < 0.7)) {
    const x = zone === 'rumah' ? pick(w, same) : shuffle(w, same)[0];
    b.from = b.model; b.model = x.id; b.progress = 0; b.builtDay = today;
    w.version++;
    w.emit({ type: 'building', id: b.id });
    for (const id of w.residents.get(b.id) ?? []) s.citizens.get(id)!.note = `Rumahnya sedang diperbarui menjadi ${x.name}.`;
    if (rnd(w) < 0.06) news(w, `${m.name} diperbarui menjadi ${x.name}.`, 'good', b);
    return;
  }
  // gabungkan petak kosong atau bangunan lapuk di sekitarnya
  if (b.owner) return;
  const want = ZONES.indexOf(zone) + 1;
  for (const x of shuffle(w, pool.filter((p) => p.w * p.d > m.w * m.d)).slice(0, 4)) {
    const [bw, bd] = dims(x, b.rot);
    for (let z0 = b.z + b.d - bd; z0 <= b.z; z0++) for (let x0 = b.x + b.w - bw; x0 <= b.x; x0++) {
      const gone = absorb(w, b, x0, z0, bw, bd, want);
      if (!gone || !faces(w, x0, z0, bw, bd, b.rot)) continue;
      if (!x.homes && x.jobs - m.jobs - gone.reduce((a, g) => a + (g.abandoned ? 0 : modelOf(g.model)!.jobs), 0) > max) continue;
      if (b.families > 0) { let room = 0; for (const v of vacancies(w)) if (v.id !== b.id) room += active(v)!.homes - v.families; if (room < b.families) return; }
      const rot = b.rot;
      for (const g of gone) demolish(w, g);
      demolish(w, b);
      const nb = addBuilding(w, x, x0, z0, rot, zone);
      news(w, `Lahan lama digabung untuk ${x.name}.`, 'good', nb);
      return;
    }
  }
}
function absorb(w: World, self: Building, x0: number, z0: number, bw: number, bd: number, want: number): Building[] | null {
  const gone: Building[] = [];
  for (let z = z0; z < z0 + bd; z++) for (let x = x0; x < x0 + bw; x++) {
    if (!inMap(x, z) || w.s.grid.zone[cellIndex(x, z)] !== want) return null;
    const id = w.cover[cellIndex(x, z)];
    if (id === self.id) continue;
    if (!id) { if (!buildable(w, x, z)) return null; continue; }
    const o = w.s.buildings.get(id)!;
    if (o.zone !== self.zone || o.families > 0 || !derelict(w, o)) return null;
    if (!gone.includes(o)) gone.push(o);
  }
  return gone;
}

/* ------------------------------------------------------------------ detak bangunan, sekali tiap jam */
export function tickBuilding(w: World, b: Building): void {
  const { s } = w, link = connected(w, b);
  if (b.progress < 1 && link && !b.abandoned) advance(w, b);
  if (b.model === 'kampung_asal') { b.powered = b.watered = true; }
  else {
    const p = s.stats.power, a = s.stats.water, k = share(b.id), first = b.zone ? k : k * 0.5;
    b.powered = link && (p.used <= p.made || first < (p.made / p.used) * 100);
    b.watered = link && (a.used <= a.made || first < (a.made / a.used) * 100);
  }
  const m = active(b);
  if (!m) return;
  if (b.abandoned) { if (++b.strain >= COLLAPSE) { news(w, `${m.name} yang ditinggalkan roboh.`, 'bad', b); dropBuilding(w, b); } return; }
  if (b.fire) { burn(w, b, m); return; }
  const want = mood(w, b, m, link);
  b.happy = Math.round((b.happy + (want - b.happy) * 0.25) * 10) / 10;
  if (!b.zone) return;
  const age = Math.floor(s.minutes / 1440) + 1 - b.builtDay;
  const bad = !link || (m.homes > 0 ? b.happy < 24 : age >= 4 && b.workers < m.jobs * 0.07 && nearCap(s.stats.population) < 0.5);
  b.strain = bad ? b.strain + 1 : Math.max(0, b.strain - 3);
  if (b.strain >= ABANDON) {
    evict(w, b);
    b.abandoned = true; b.happy = 0;
    serviceChanged(w, b);
    if (b.owner) releaseOwner(w, b);
    if (b.from) { b.model = b.from; delete b.from; b.progress = 1; }
    touch(w);
    news(w, `${m.name} ditinggalkan ${link ? (m.homes ? 'penghuninya' : 'karena kekurangan pekerja') : 'karena terputus dari jalan'}.`, 'bad', b);
    w.emit({ type: 'building', id: b.id });
    return;
  }
  if (b.progress >= 1 && rnd(w) < 0.015) tryUpgrade(w, b, m);
}
function advance(w: World, b: Building): void {
  const m = modelOf(b.model)!, stage = homeStage(b.progress);
  b.progress = Math.min(1, b.progress + 1 / Math.max(1, m.hours));
  if (b.progress > 0.9999) b.progress = 1;
  if (homeStage(b.progress) === stage) return;
  if (b.progress >= 1) {
    const fresh = !b.from;
    delete b.from;
    b.level = m.level;
    serviceChanged(w, b);
    // tempat kerja yang mengecil melepas pekerja terbaru
    for (let l = w.staff.get(b.id); l && l.length > m.jobs;) { const c = w.s.citizens.get(l[l.length - 1])!; setWork(w, c, 0); c.note = 'Tempat kerjanya mengurangi pegawai.'; }
    touch(w);
    if (fresh && m.homes) settle(w, b, m.zone === 'rumah' ? 'Selesai membangun rumah sendiri.' : 'Baru menempati apartemen.');
    else if (fresh && !b.zone) { recruit(w, b); news(w, `${m.name} selesai dibangun.`, 'good', b); }
  }
  w.emit({ type: 'building', id: b.id });
}
/** warga kota besar menuntut lebih banyak dari layanan yang sama */
const EXPECT = [0, 5, 11, 20, 30];
function mood(w: World, b: Building, m: Model, link: boolean): number {
  const joy = w.m.eff.bahagia, { s, f } = w, i = center(b), era = s.era, zone = b.zone ?? (m.category === 'asal' ? 'rumah' : null), tax = zone ? (s.taxes[zone] - 9) * 1.7 : 0;   // kampung asal ikut membayar pajak rumah
  if (!m.homes) return clamp(50 + (f.nilai[i] - 34) * 0.3 + (m.jobs ? (b.workers / m.jobs) * 16 : 10) - tax - (b.powered ? 0 : 12) - f.macet[i] * 0.06 + w.m.eff.ekonomi * 0.4);
  const v = 50 - EXPECT[era] + f.kesehatan[i] * 0.1 + f.polisi[i] * 0.08 + f.pendidikan[i] * 0.08 + f.damkar[i] * 0.04 + f.taman[i] * 0.11 + f.ibadah[i] * 0.05
    + f.transit[i] * (era >= 2 ? 0.05 : 0.02) + f.belanja[i] * 0.08 - f.polusi[i] * (0.32 + era * 0.05) - f.macet[i] * (0.06 + era * 0.025) + (s.stats.bersih - 60) * 0.09 + (s.stats.aman - 50) * 0.08
    + (joy > 8 ? 8 + (joy - 8) * 0.25 : joy) - tax - (link ? 0 : 15);
  return clamp(v - (b.powered ? 0 : era ? 16 : 5) - (b.watered ? 0 : era ? 18 : 7));
}
function burn(w: World, b: Building, m: Model): void {
  b.fire++;
  const guard = w.f.damkar[center(b)];
  if (rnd(w) < 0.14 + guard / 110) {
    b.fire = 0; b.strain = Math.min(ABANDON - 12, b.strain + 6);
    serviceChanged(w, b);
    news(w, `Api di ${m.name} berhasil dipadamkan.`, 'good', b);
    w.emit({ type: 'building', id: b.id });
  } else if (b.fire > 9 && b.model !== 'kampung_asal') {
    news(w, `${m.name} habis terbakar.`, 'bad', b);
    demolish(w, b);
  }
}
export function ignite(w: World, b: Building): void {
  if (b.fire || b.model === 'kampung_asal') return;
  b.fire = 1; w.version++;
  serviceChanged(w, b);
  news(w, `Kebakaran di ${active(b)?.name ?? 'bangunan'}!`, 'bad', b);
  w.emit({ type: 'building', id: b.id });
}
