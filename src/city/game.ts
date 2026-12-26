/** Perakitan Mode Kota: menyatukan simulasi kota, gambar kota, main bersama, dan keluarga pemain menjadi CityGame. */
import type { AssetLibrary, Engine, GameMode, Id, Lot, SimApi } from '../contracts';
import { createCityNet } from '../net/client';
import { registerJobs } from '../simulation/economy';
import { ACTIONS, CAREERS, FIELD_LIST } from './careers';
import { CATALOG, modelOf } from './catalog';
import { EVENTS } from './data/events';
import { MISSIONS } from './data/missions';
import { POLICIES } from './data/policies';
import { PROJECTS } from './data/projects';
import { figureOf, ROSTER } from './roster';
import { stationKind } from './rel';
import { createCitySim } from './sim';
import {
  CELL, cellIndex, CITY_STEP, cityOrigin, HOME, inMap, MAP, RAIL, REGION,
  type Career, type Check, type CityGame, type CitySave, type CityTool, type Command, type OverlayId, type Rect,
} from './types';
import { createCityView } from './view';

export const LOCAL: Id = 'lokal';
const DAY = 1440;
type What = Parameters<Parameters<CityGame['on']>[0]>[0];

export interface CityHost {
  engine: Engine; assets: AssetLibrary; family: SimApi; lot: Lot;
  /** dipanggil saat pemain mengklik ganda rumahnya sendiri */
  enterHome(): void;
}
export interface CityController extends CityGame {
  /** buka kota simpanan, atau kota baru bila kosong */
  open(save: CitySave | undefined, lot: Lot, name: string): void;
  /** kota milik pemain sendiri; saat daring ini kota sebelum bergabung */
  serialize(): CitySave;
  setLot(lot: Lot): void;
  setMode(m: GameMode): void;
  setNight(on: boolean): void;
  /** panggil tiap frame sesudah simulasi keluarga */
  update(dt: number): void;
}

/** Jalur siku dari a ke b; ruas panjang lebih dulu supaya jalan utama lurus. */
export function roadPath(a: [number, number], b: [number, number]): [number, number][] {
  const out: [number, number][] = [[...a]], xFirst = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]), at: [number, number] = [...a];
  for (const k of xFirst ? [0, 1] : [1, 0]) while (at[k] !== b[k]) { at[k] += Math.sign(b[k] - at[k]); out.push([...at]); }
  return out;
}
export const rectOf = (a: [number, number], b: [number, number]): Rect => ({ x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]) });

export function createCityGame(host: CityHost): CityController {
  const { engine, assets, family } = host;
  let lot = host.lot, mode: GameMode = 'live';
  const sim = createCitySim({ seed: 20261 });
  const view = createCityView({ engine, assets, sim, lot });
  const net = createCityNet(sim);

  const listeners = new Set<(w: What) => void>();
  const emit = (w: What) => { for (const f of [...listeners]) f(w); };
  const me = (): Id => net.you ?? LOCAL;

  /* ------------------------------------------------------------------ keluarga <-> kota */
  /** Tokoh utama pemain adalah penghuni pertama rumahnya. */
  const mainId = (): Id | undefined => Object.values(family.state.characters).find((c) => !c.traits.includes('Tamu'))?.id;
  let careerSeen: Id | null | undefined;
  /** Pekerjaan di Mode Hidup dan karier di Mode Kota adalah hal yang sama; yang terakhir diubah menang. */
  function syncCareer(from: 'kota' | 'keluarga'): void {
    const p = sim.state.players[me()], id = mainId(), c = id ? family.state.characters[id] : undefined;
    if (!p || !c || p.career === c.job) { careerSeen = p?.career; return; }
    if (from === 'kota') { if (p.career === null || family.jobs.some((j) => j.id === p.career)) family.setJob(c.id, p.career); }
    else if (c.job !== careerSeen) perform({ t: 'career', id: c.job });
    careerSeen = sim.state.players[me()]?.career;
  }
  const careers = (): Career[] => [...CAREERS, ...sim.state.custom.map((c): Career => ({
    ...c, days: [1, 2, 3, 4, 5], era: 0, edu: 0, ranks: ['Pemula', 'Terampil', 'Ahli'], works: ['niaga', 'kantor'], wearables: [],
    outfit: { top: 'kemeja', topColor: '#4f7350', bottomColor: '#3b3a3f' },
  }))];

  /* ------------------------------------------------------------------ waktu */
  let familyAt = family.state.minutes, debt = 0;
  /** Samakan jam kota dengan jam rumah. Hanya saat bermain sendiri; saat daring server yang menentukan. */
  function align(): void {
    const s = sim.state, clock = Math.floor((family.state.minutes % DAY) / CITY_STEP) * CITY_STEP;
    s.minutes = Math.floor(s.minutes / DAY) * DAY + clock;
    debt = 0; familyAt = family.state.minutes;
  }
  function advance(): void {
    const delta = family.state.minutes - familyAt;
    familyAt = family.state.minutes;
    if (net.room !== null) return; // juga saat menyambung ulang: kota milik server
    if (delta < 0 || delta > 180) { align(); return; }
    debt += delta;
    const steps = Math.min(4, Math.floor(debt / CITY_STEP));
    if (steps > 0) { debt -= steps * CITY_STEP; sim.step(steps); }
  }
  function followServerClock(): void {
    const clock = sim.state.minutes % DAY, day = Math.floor(family.state.minutes / DAY);
    family.state.minutes = day * DAY + clock;
    familyAt = family.state.minutes;
  }

  /* ------------------------------------------------------------------ perintah */
  function perform(cmd: Command): Check {
    const c = sim.check(cmd, me());
    if (!c.ok) return c;
    if (c.personal > 0 && family.state.money < c.personal) return { ...c, ok: false, reason: 'Uang keluarga tidak cukup.' };
    if (net.room !== null) net.send(cmd); else sim.apply(cmd, me());
    return c;
  }

  /* ------------------------------------------------------------------ alat */
  const tool: CityTool = { id: 'pilih', road: 1, rail: 1, zone: 'rumah', model: null, rot: 0 };
  let hint = { text: '', cost: 0, ok: true }, overlay: OverlayId | null = null, selected: CityGame['selected'] = null;
  let hover: [number, number] | null = null, press: [number, number] | null = null, ghostKey = '';
  const HINT: Record<CityTool['id'], string> = {
    pilih: 'Klik bangunan atau warga untuk melihat rinciannya. Klik ganda rumahmu untuk masuk.',
    jalan: 'Tekan dan seret untuk membuat jalan.', rel: 'Seret dari ujung stasiun ke ujung stasiun lain.', halte: 'Klik jalan lurus, atau seret untuk memasang beberapa. Klik halte untuk membongkarnya.', zona: 'Seret area di dekat jalan. Warga akan membangun sendiri.',
    bangun: 'Klik untuk membangun. R memutar arah muka.', gusur: 'Seret area yang ingin digusur.', wilayah: 'Klik wilayah gelap untuk membelinya.',
  };
  const setHint = (text: string, cost = 0, ok = true) => { if (hint.text !== text || hint.cost !== cost || hint.ok !== ok) { hint = { text, cost, ok }; emit('tool'); } };

  function placement(at: [number, number], rot: CityTool['rot']): Extract<Command, { t: 'place' }> | null {
    const m = tool.model ? modelOf(tool.model) : undefined;
    if (!m) return null;
    const [w, d] = rot % 2 ? [m.d, m.w] : [m.w, m.d];
    return { t: 'place', model: m.id, x: at[0] - Math.floor((w - 1) / 2), z: at[1] - Math.floor((d - 1) / 2), rot };
  }
  /** Perintah yang akan dijalankan alat ini pada posisi tetikus sekarang. */
  function plan(): Command | null {
    if (!hover) return null;
    const a = press ?? hover;
    switch (tool.id) {
      case 'jalan': return { t: 'road', kind: tool.road, path: roadPath(a, hover) };
      case 'rel': {
        // ujung jalur yang jatuh di atas stasiun dipangkas, jadi bisa ditarik langsung dari stasiun ke stasiun
        const path = roadPath(a, hover), di = (p: [number, number]) => { const b = sim.buildingAt(p[0], p[1]); return !!b && stationKind(b.model) === tool.rail; };
        while (path.length > 1 && di(path[0])) path.shift();
        while (path.length > 1 && di(path[path.length - 1])) path.pop();
        return { t: 'rail', kind: tool.rail, path };
      }
      case 'halte': return { t: 'halte', path: roadPath(a, hover), on: !(a[0] === hover[0] && a[1] === hover[1] && sim.state.grid.rail[cellIndex(a[0], a[1])] & RAIL.halte) };
      case 'zona': return { t: 'zone', zone: tool.zone, rect: rectOf(a, hover) };
      case 'gusur': return { t: 'bulldoze', rect: rectOf(a, hover) };
      case 'wilayah': return { t: 'region', index: Math.floor(hover[1] / REGION) * (MAP / REGION) + Math.floor(hover[0] / REGION) };
      case 'bangun': {
        // arah muka mengikuti jalan terdekat kecuali arah pilihan pemain sudah bisa dipakai
        for (let k = 0; k < 4; k++) { const c = placement(hover, ((tool.rot + k) % 4) as CityTool['rot']); if (c && sim.check(c, me()).ok) return c; }
        return placement(hover, tool.rot);
      }
      default: return null;
    }
  }
  function preview(): void {
    const cmd = plan(), key = cmd ? JSON.stringify(cmd) : '';
    if (key === ghostKey) return;
    ghostKey = key;
    if (!cmd) { view.setGhost(null); setHint(HINT[tool.id]); return; }
    const c = sim.check(cmd, me()), cells = c.cells ?? [];
    if (cmd.t === 'place') {
      const m = modelOf(cmd.model);
      view.setGhost({ kind: 'model', model: cmd.model, x: cmd.x, z: cmd.z, rot: cmd.rot, ok: c.ok, cells, radius: m?.service?.length ? Math.max(...m.service.map((s) => s.radius)) : undefined });
    } else view.setGhost({ kind: 'cells', cells });
    setHint(c.ok ? HINT[tool.id] : c.reason ?? HINT[tool.id], c.cost, c.ok);
  }
  const dropGhost = () => { hover = press = null; ghostKey = ''; view.setGhost(null); };

  function select(s: CityGame['selected']): void {
    selected = s;
    view.setSelected(s?.building ?? null, s?.citizen ?? null);
    emit('select');
  }

  const canvas = engine.canvas;
  const cellAt = (e: PointerEvent | MouseEvent) => view.pick(engine.ray(e.clientX, e.clientY));
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'city' || e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY };
    const p = tool.id === 'pilih' ? null : cellAt(e);
    if (p && inMap(p.x, p.z)) { hover = press = [p.x, p.z]; canvas.setPointerCapture(e.pointerId); preview(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'city' || tool.id === 'pilih' || (e.buttons & ~1)) return;
    const p = cellAt(e);
    hover = p && inMap(p.x, p.z) ? [p.x, p.z] : press ? hover : null;
    preview();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (mode !== 'city' || e.button !== 0 || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (tool.id === 'pilih') {
      if (moved > 5) return;
      const p = cellAt(e);
      select(p?.citizen !== undefined ? { citizen: p.citizen } : p?.building !== undefined ? { building: p.building } : null);
      return;
    }
    const cmd = press ? plan() : null;
    press = null; ghostKey = '';
    if (cmd) { const c = perform(cmd); if (!c.ok) { setHint(c.reason ?? 'Tidak bisa di sini.', c.cost, false); emit('tool'); return; } }
    preview();
  });
  canvas.addEventListener('pointercancel', () => { down = null; press = null; ghostKey = ''; });
  canvas.addEventListener('pointerleave', () => { if (!press) { hover = null; if (mode === 'city') preview(); } });
  canvas.addEventListener('dblclick', (e) => {
    if (mode !== 'city' || tool.id !== 'pilih') return;
    const p = cellAt(e);
    if (p && p.x === HOME.cx && p.z >= HOME.road - 2 && p.z <= HOME.road) host.enterHome();
  });

  /* ------------------------------------------------------------------ langganan */
  sim.on((e) => {
    switch (e.type) {
      case 'pay':
        if (e.player !== me()) break;
        if (e.amount >= 0) family.earn(e.amount, e.label, 'kota'); else family.spend(-e.amount, e.label, 'kota');
        break;
      case 'players': registerJobs(sim.state.custom); syncCareer('kota'); emit('sim'); break;
      case 'news': emit('news'); break;
      case 'hour': emit('hour'); break;
      case 'load': registerJobs(sim.state.custom); view.reset(); select(null); emit('sim'); break;
      case 'removed': if (selected?.building === e.id) select(null); emit('sim'); break;
      default: emit('sim');
    }
  });
  family.on((e) => {
    if (e.type !== 'change') return;
    syncCareer('keluarga');
    // saat daring kecepatan waktu milik bersama: minta ke server, lalu ikuti jawabannya
    if (e.data === 'speed' && net.status === 'online' && family.state.speed !== net.speed) { net.setSpeed(family.state.speed); family.setSpeed(net.speed); }
  });
  /** kota sendiri disimpan sebelum isi sim diganti kota bersama */
  let own: CitySave | null = null;
  net.on((what) => {
    if (what === 'status') {
      if (net.status === 'connecting') own ??= sim.serialize();
      else if (net.status === 'online') { followServerClock(); family.setSpeed(net.speed); careerSeen = undefined; syncCareer('kota'); }
      else { own = null; align(); }
    }
    if (what === 'speed') family.setSpeed(net.speed);
    emit('net');
  });

  const origin = () => cityOrigin(lot);
  const bounds = () => { const [ox, oz] = origin(), s = MAP * CELL; return { x0: ox, z0: oz, x1: ox + s, z1: oz + s }; };
  const HOME_WORLD = () => { const [ox, oz] = origin(); return [(HOME.cx + 0.5) * CELL + ox, 0, (HOME.road + 0.5) * CELL + oz] as [number, number, number]; };

  const api: CityController = {
    sim, view, net,
    get me() { return me(); },
    get player() { return sim.state.players[me()] ?? sim.state.players[LOCAL] ?? Object.values(sim.state.players)[0]; },
    catalog: CATALOG, model: modelOf, policies: POLICIES, projects: PROJECTS, events: EVENTS, missions: MISSIONS,
    fields: FIELD_LIST, careers, actions: ACTIONS, roster: ROSTER,
    do: perform,
    tool,
    setTool(t) {
      Object.assign(tool, t);
      dropGhost();
      setHint(HINT[tool.id]);
      emit('tool');
    },
    get hint() { return hint; },
    get overlay() { return overlay; },
    set overlay(o) { api.setOverlay(o); },
    setOverlay(o) { overlay = o; view.setOverlay(o); emit('overlay'); },
    get selected() { return selected; },
    set selected(s) { select(s); },
    select,
    focus(t) {
      const [ox, oz] = origin();
      const p = t.x !== undefined && t.z !== undefined ? ([(t.x + 0.5) * CELL + ox, 0, (t.z + 0.5) * CELL + oz] as [number, number, number]) : view.locate(t);
      if (p) engine.focus([p[0], 0, p[2]], t.citizen !== undefined ? 45 : t.building !== undefined ? 110 : undefined);
    },
    playAs(id) {
      const f = figureOf(id), who = mainId(), c = who ? family.state.characters[who] : undefined;
      if (!f || !c) return;
      Object.assign(c, { name: f.name, asset: f.asset, age: f.age, traits: [...f.traits], look: { ...f.look } });
      if (f.career) perform({ t: 'career', id: f.career });
      emit('sim');
    },
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },

    open(save, next, name) {
      if (net.status !== 'offline') net.leave();
      lot = next;
      own = null;
      sim.load(save ?? createCitySim({ seed: Math.floor(Math.random() * 2 ** 31), name }).serialize());
      view.setLot(lot);
      familyAt = family.state.minutes; debt = 0;
      if (!save || sim.state.minutes % DAY !== Math.floor((family.state.minutes % DAY) / CITY_STEP) * CITY_STEP) align();
      careerSeen = undefined;
      // simpanan lama: pekerjaan tokoh utama menjadi karier kota
      const p = sim.state.players[LOCAL], id = mainId(), job = id ? family.state.characters[id]?.job : null;
      if (p && !p.career && job) perform({ t: 'career', id: job });
      syncCareer('kota');
      api.setTool({ id: 'pilih' });
      api.setOverlay(null);
      engine.setScope('kota', bounds());
      engine.focus(HOME_WORLD(), 190);
      engine.setScope(mode === 'city' ? 'kota' : 'rumah');
    },
    serialize: () => own ?? sim.serialize(),
    setLot(next) { lot = next; view.setLot(next); },
    setMode(m) {
      mode = m;
      if (m !== 'city') { dropGhost(); if (overlay) api.setOverlay(null); if (selected) select(null); }
      engine.setScope(m === 'city' ? 'kota' : 'rumah', m === 'city' ? bounds() : undefined);
      view.setDetail(m === 'city' ? 'city' : 'near');
    },
    setNight(on) { view.setNight(on); },
    update(dt) {
      advance();
      view.update(dt, [0, 1, 5, 15][family.state.speed]);
    },
  };
 return api;
}
