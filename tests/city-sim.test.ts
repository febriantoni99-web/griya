import { describe, expect, it, vi } from 'vitest';
import { createLeaderBot } from '../src/city/bot';
import { ACTIONS, CAREERS } from '../src/city/careers';
import { CATALOG, HOME_CATALOG, JT, modelOf, ZONE_ERA, ZONE_MODELS } from '../src/city/catalog';
import { parseCity } from '../src/city/citysave';
import { EVENTS } from '../src/city/data/events';
import { MISSIONS } from '../src/city/data/missions';
import { POLICIES } from '../src/city/data/policies';
import { PROJECTS } from '../src/city/data/projects';
import { ROSTER } from '../src/city/roster';
import { createCitySim, freshCity } from '../src/city/sim';
import { packField, packGrid, unpackField, unpackGrid } from '../src/city/sim/codec';
import { ERA_NEEDS } from '../src/city/sim/progress';
import {
  cellIndex, EFFECTS, HOME, inMap, MAP, TERRAIN, ZONES,
  type Building, type CityEvent, type CitySim, type Command, type ZoneId,
} from '../src/city/types';

vi.setConfig({ testTimeout: 60_000 });     // beberapa tes memainkan kota berhari-hari; mesin sering dipakai bersama
const ME = 'lokal', DAY = 288;
const rich = (sim: CitySim, jt = 500_000) => { sim.state.treasury = jt * JT; };
const own = (sim: CitySim) => { for (let i = 0; i < 25; i++) sim.state.regions[i] = true; };
const ok = (sim: CitySim, cmd: Command, by = ME) => { const c = sim.apply(cmd, by); expect(c, JSON.stringify([cmd, c.reason])).toMatchObject({ ok: true }); return c; };
const line = (x0: number, z0: number, x1: number, z1: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push([x, z]);
  return out;
};
/** kota dengan pemimpin otomatis selama beberapa hari */
function played(seed: number, days: number, each?: (sim: CitySim, hour: number) => void): CitySim {
  const sim = createCitySim({ seed }), bot = createLeaderBot(sim, ME);
  for (let h = 0; h < days * 24; h++) { bot.act(); each?.(sim, h); sim.step(12); }
  return sim;
}

describe('data kota', () => {
  it('katalog lengkap, unik, dan setiap zona punya model sejak eranya', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(115);
    expect(new Set(CATALOG.map((m) => m.id)).size).toBe(CATALOG.length);
    expect(modelOf('bandara')).toMatchObject({ w: 6, d: 4 });
    expect(modelOf('mal_megah')).toMatchObject({ w: 4, d: 3 });
    expect(modelOf('stasiun_kereta')).toMatchObject({ w: 3, d: 1 });
    expect(modelOf('kampung_asal')).toMatchObject({ w: 9, d: 8, category: 'asal' });
    for (const m of [...CATALOG, ...HOME_CATALOG]) {
      expect(m.zone ? m.cost : m.cost > 0, m.id).toBe(m.zone ? 0 : true);
      for (const k of ['w', 'd', 'hours', 'homes', 'jobs', 'power', 'water', 'waste', 'upkeep'] as const) expect(Number.isFinite(m[k]), `${m.id}.${k}`).toBe(true);
    }
    for (const z of ZONES) expect(ZONE_MODELS[z].some((m) => m.level === (z === 'apartemen' ? 2 : 1) && m.era === ZONE_ERA[z]), z).toBe(true);
  });
  it('kebijakan, proyek, peristiwa, dan misi cukup banyak dan sah', () => {
    expect(POLICIES.length).toBeGreaterThanOrEqual(18);
    expect(PROJECTS.length).toBeGreaterThanOrEqual(14);
    expect(EVENTS.length).toBeGreaterThanOrEqual(24);
    expect(MISSIONS.length).toBeGreaterThanOrEqual(30);
    for (const l of [POLICIES, PROJECTS, EVENTS, MISSIONS]) expect(new Set(l.map((x) => x.id)).size).toBe(l.length);
    for (const e of EVENTS) { expect(e.choices.length, e.id).toBeGreaterThan(1); expect(e.choices.at(-1)!.cost, `${e.id}: pilihan terakhir harus gratis`).toBeLessThanOrEqual(0); }
    for (const x of [...POLICIES, ...PROJECTS, ...EVENTS.flatMap((e) => e.choices)]) for (const k of Object.keys(x.effect)) expect(EFFECTS).toContain(k);
    for (const p of PROJECTS) for (const n of p.needs ?? []) expect(PROJECTS.find((q) => q.id === n)!.era).toBeLessThanOrEqual(p.era);
    for (let e = 0; e < 5; e++) expect(MISSIONS.filter((m) => m.era === e).length).toBeGreaterThanOrEqual(5);
  });
  it('bangunan syarat era selalu bisa dibangun sebelum era itu', () => {
    const seen: string[] = [];
    ERA_NEEDS.forEach((needs, era) => {
      for (const [label, need, now] of needs) {
        const ids: string[] = [];
        now(createProbe(), (...x) => { ids.push(...x); return 0; });
        const models = ids.flatMap((id) => (modelOf(id) ? [modelOf(id)!] : CATALOG.filter((m) => m.category === id)));
        if (!ids.length) continue;
        seen.push(label);
        const early = models.filter((m) => m.era < era);
        expect(early.length, label).toBeGreaterThanOrEqual(models.some((m) => !m.unique) ? 1 : need);
      }
    });
    expect(seen.length).toBeGreaterThan(8);
    function createProbe() { return { s: createCitySim({ seed: 1 }).state } as Parameters<(typeof ERA_NEEDS)[number][number][2]>[0]; }
  });
});

describe('peta dan awal kota', () => {
  it('sungai melintas tanpa memotong kampung, lahan sekitar datar, dan sama untuk seed yang sama', () => {
    for (const seed of [1, 2, 3, 7, 99, 20261, 4_000_000_000]) {
      const s = freshCity(seed, 'Uji'), t = s.grid.terrain;
      let water = 0, hill = 0;
      for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
        const v = t[cellIndex(x, z)], home = x >= HOME.x0 && x <= HOME.x1 && z >= HOME.z0 && z <= HOME.z1;
        if (v === TERRAIN.air) water++; else if (v === TERRAIN.bukit) hill++;
        expect(v === TERRAIN.asal).toBe(home);
        if (x >= 24 && x <= 56 && z >= 24 && z <= 56 && !home) expect(v).toBe(TERRAIN.darat);
      }
      expect(water).toBeGreaterThan(400); expect(water).toBeLessThan(1500);
      expect(hill).toBeGreaterThan(20); expect(hill).toBeLessThan(2500);
      // sungai tersambung dari satu tepi ke tepi seberang
      const seen = new Uint8Array(MAP * MAP), queue: number[] = [];
      for (let i = 0; i < MAP * MAP; i++) if (t[i] === TERRAIN.air) { seen[i] = 1; queue.push(i); break; }
      for (let q = 0; q < queue.length; q++) {
        const x = queue[q] % MAP, z = Math.floor(queue[q] / MAP);
        for (const [a, b] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) if (inMap(a, b) && t[cellIndex(a, b)] === TERRAIN.air && !seen[cellIndex(a, b)]) { seen[cellIndex(a, b)] = 1; queue.push(cellIndex(a, b)); }
      }
      expect(queue.length).toBe(water);
      const xs = queue.map((i) => i % MAP), zs = queue.map((i) => Math.floor(i / MAP));
      expect(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))).toBe(MAP - 1);
    }
    expect(freshCity(5, 'A').grid.terrain).toEqual(freshCity(5, 'B').grid.terrain);
    expect(freshCity(5, 'A').grid.terrain).not.toEqual(freshCity(6, 'A').grid.terrain);
  });
  it('mulai sebagai kampung kecil yang hidup', () => {
    const sim = createCitySim({ seed: 3, name: 'Sukamaju' }), s = sim.state;
    expect(s).toMatchObject({ name: 'Sukamaju', era: 0, tick: 0, treasury: 1_500_000_000 });
    const models = [...s.buildings.values()].map((b) => b.model), homes = [...s.buildings.values()].filter((b) => b.zone === 'rumah');
    for (const id of ['kampung_asal', 'balai_desa', 'menara_air', 'genset_desa', 'sawah']) expect(models).toContain(id);
    expect(homes).toHaveLength(8);
    expect(homes.every((b) => b.level === 1 && b.families === 1)).toBe(true);
    const origin = sim.buildingAt(HOME.cx, HOME.road)!;
    expect(origin.families).toBeGreaterThanOrEqual(9);
    expect(sim.people(origin.id).filter((c) => c.home === origin.id).length).toBeGreaterThan(15);
    expect([...s.citizens.values()].some((c) => c.figure && ROSTER.some((f) => f.id === c.figure && f.name === c.name))).toBe(true);
    expect(s.stats.happiness).toBeGreaterThan(45);
    expect(s.missions.length).toBeGreaterThan(0);
    expect(sim.requirements()!.items.filter((i) => !i.ok).length).toBeGreaterThan(0);
    expect([...s.buildings.values()].every((b) => b.powered && b.watered)).toBe(true);
  });
});

describe('determinisme', () => {
  it('seed dan perintah sama menghasilkan tanda periksa sama', () => {
    const a = played(11, 9), b = played(11, 9), c = played(12, 9);
    expect(a.hash()).toBe(b.hash());
    expect(a.hash()).not.toBe(c.hash());
    expect(a.serialize()).toEqual(b.serialize());
  });
  it('serialize lalu load di menit mana pun tidak mengubah masa depan', () => {
    const sim = played(21, 14);
    // simpan pada beberapa langkah berbeda dalam satu jam supaya setiap cicilan kerja teruji
    for (const extra of [1, 4, 7, 9]) {
      sim.step(extra);
      const copy = createCitySim({ seed: 999 }), text = JSON.stringify(sim.serialize());
      let loads = 0; copy.on((e) => { if (e.type === 'load') loads++; });
      copy.load(parseCity(JSON.parse(text)));
      expect(loads).toBe(1);
      expect(copy.hash()).toBe(sim.hash());
      expect(JSON.parse(JSON.stringify(copy.serialize()))).toEqual(JSON.parse(text));     // urutan kunci tidak bermakna
      const bots = [createLeaderBot(sim, ME), createLeaderBot(copy, ME)];
      for (let h = 0; h < 30; h++) for (const [k, s] of [sim, copy].entries()) { bots[k].act(); s.step(12); }
      expect(copy.hash()).toBe(sim.hash());
    }
  });
  it('langkah yang dicicil sama dengan langkah sekaligus', () => {
    const a = createCitySim({ seed: 4 }), b = createCitySim({ seed: 4 });
    a.step(DAY * 3);
    for (let k = 0; k < DAY * 3; k++) b.step();
    expect(a.hash()).toBe(b.hash());
  });
  it('jam boleh digeser dari luar dan tetap deterministik', () => {
    const run = () => { const s = createCitySim({ seed: 8 }); s.step(100); s.state.minutes += 7 * 60 + 35; s.step(50); s.state.minutes -= 4 * 60 + 5; s.step(DAY * 2); return s; };
    const a = run(), b = run();
    expect(a.hash()).toBe(b.hash());
    expect(a.state.minutes % 5).toBe(0);
    expect(a.state.history.length).toBeGreaterThanOrEqual(2);
    expect(a.state.stats.population).toBeGreaterThan(40);
  });
  it('periksa() dan perintah gagal tidak menyentuh keadaan', () => {
    const sim = played(31, 7), before = JSON.stringify(sim.serialize()), hash = sim.hash();
    const some = [...sim.state.buildings.keys()];
    const cmds: Command[] = [
      { t: 'road', kind: 2, path: line(30, 46, 40, 46) }, { t: 'zone', zone: 'niaga', rect: { x0: 20, z0: 20, x1: 60, z1: 60 } }, { t: 'place', model: 'puskesmas', x: 47, z: 41, rot: 2 },
      { t: 'bulldoze', rect: { x0: 25, z0: 25, x1: 60, z1: 60 } }, { t: 'region', index: 7 }, { t: 'loan', amount: 100 * JT }, { t: 'policy', id: 'posyandu', on: true },
      { t: 'act', action: ACTIONS[0].id }, { t: 'career', id: 'guru' }, { t: 'rename', name: 'Lain' }, { t: 'join', id: 'baru', name: 'Baru' },
      ...some.map((building): Command => ({ t: 'buy', building })),
    ];
    for (const c of cmds) { sim.check(c, ME); sim.check(c, 'orang_asing'); }
    sim.apply({ t: 'place', model: 'bandara', x: 1, z: 1, rot: 0 }, ME);
    sim.apply({ t: 'tax', zone: 'rumah', value: 99 }, ME);
    sim.apply({ t: 'loan', amount: 1e12 }, ME);
    for (const id of ['nilai', 'bahagia', 'listrik', 'air', 'zona', 'polisi', 'macet'] as const) expect(sim.overlay(id)).toHaveLength(MAP * MAP);
    sim.requirements();
    expect(JSON.stringify(sim.serialize())).toBe(before);
    expect(sim.hash()).toBe(hash);
  });
});

describe('perintah', () => {
  const junk: unknown[] = [undefined, null, NaN, Infinity, -1, 1.5, 1e99, '', '__proto__', 'constructor', [], {}, true, [[NaN, 0]], { x0: 0 }];
  it('menolak isi rusak tanpa melempar', () => {
    const sim = createCitySim({ seed: 1 }), hash = sim.hash();
    const shape: Record<string, string[]> = {
      road: ['kind', 'path'], zone: ['zone', 'rect'], place: ['model', 'x', 'z', 'rot'], bulldoze: ['rect'], region: ['index'], tax: ['zone', 'value'], fund: ['service', 'value'],
      policy: ['id', 'on'], project: ['id'], loan: ['amount'], repay: ['id'], event: ['uid', 'choice'], claim: ['mission'], join: ['id', 'name'], leave: ['id'],
      careerNew: ['career'], act: ['action', 'building'], buy: ['building'], sell: ['building'], vote: ['for'], toString: ['x'], hasOwnProperty: ['x'],
    };
    for (const v of junk) {
      expect(sim.apply(v as Command, ME).ok).toBe(false);
      expect(sim.apply({ t: v } as unknown as Command, ME).ok).toBe(false);
      expect(sim.apply({ t: 'road', kind: 1, path: [[40, 40]] }, v as string).ok).toBe(false);
      for (const [t, keys] of Object.entries(shape)) {
        const c = Object.fromEntries([['t', t], ...keys.map((k) => [k, v])]) as unknown as Command;
        // membersihkan zona di petak kosong adalah satu-satunya isian sampah yang bermakna, dan itu pun ditolak karena rect rusak
        const r = sim.apply(c, ME);
        expect(r.ok, JSON.stringify([t, String(v)])).toBe(false);
        expect(typeof r.reason).toBe('string');
        expect(Number.isFinite(r.cost) && Number.isFinite(r.personal)).toBe(true);
      }
    }
    const good = { id: 'kerja_baru', name: 'Kerja Baru', field: 'seni', salary: 200_000, start: 8, end: 16, atHome: false };
    for (const [k, v] of [['id', '__proto__'], ['name', '\u0000'], ['field', 'x'], ['salary', NaN], ['salary', 1e12], ['start', 20], ['end', Infinity], ['atHome', 1]] as const) {
      expect(sim.apply({ t: 'careerNew', career: { ...good, [k]: v } } as unknown as Command, ME).ok, k).toBe(false);
    }
    for (const rect of [{ x0: 5, z0: 5, x1: 4, z1: 5 }, { x0: 0, z0: 0, x1: 80, z1: 1 }, { x0: 0.5, z0: 0, x1: 2, z1: 1 }]) expect(sim.check({ t: 'zone', zone: 'rumah', rect }, ME).ok).toBe(false);
    expect(sim.hash()).toBe(hash);
  });
  it('hanya pemimpin yang mengatur kota; jabatan pindah lewat suara', () => {
    const sim = createCitySim({ seed: 1 });
    ok(sim, { t: 'join', id: 'budi', name: 'Budi' }, 'budi');
    expect(sim.apply({ t: 'join', id: 'orang', name: 'X' }, 'budi').ok).toBe(false);
    const zone: Command = { t: 'zone', zone: 'rumah', rect: { x0: 46, z0: 42, x1: 48, z1: 44 } };
    for (const c of [zone, { t: 'tax', zone: 'rumah', value: 5 }, { t: 'loan', amount: 100 * JT }, { t: 'rename', name: 'Rebut' }, { t: 'region', index: 7 }, { t: 'policy', id: 'posyandu', on: true }] as Command[]) {
      expect(sim.apply(c, 'budi')).toMatchObject({ ok: false, reason: expect.stringContaining('pemimpin') });
    }
    ok(sim, zone);
    ok(sim, { t: 'career', id: 'barista' }, 'budi');
    // satu suara belum cukup; mayoritas dihitung dari suara yang masuk, bukan dari semua pemain
    ok(sim, { t: 'join', id: 'cici', name: 'Cici' }, 'cici');
    ok(sim, { t: 'join', id: 'lama', name: 'Sudah Pergi' }, 'lama');
    ok(sim, { t: 'vote', for: 'budi' }, 'budi');
    expect(sim.state.players.lokal.leader).toBe(true);
    ok(sim, { t: 'vote', for: 'budi' }, 'cici');
    expect(sim.state.players.budi.leader).toBe(true);
    expect(sim.state.players.lokal.leader).toBe(false);
    expect(sim.state.votes).toEqual({});
    expect(sim.apply({ t: 'tax', zone: 'rumah', value: 5 }, ME).ok).toBe(false);
    // pemimpin keluar: jabatan diteruskan
    ok(sim, { t: 'leave', id: 'budi' }, 'budi');
    expect(Object.values(sim.state.players).filter((p) => p.leader)).toHaveLength(1);
    const alone = createCitySim({ seed: 1 });
    expect(alone.apply({ t: 'vote', for: ME }, ME).ok).toBe(false);
  });
  it('jalan: titik sudut dilengkapi, jembatan lebih mahal, bukit dan kampung ditolak', () => {
    const sim = createCitySim({ seed: 1 }), s = sim.state;
    own(sim); rich(sim);
    const c = ok(sim, { t: 'road', kind: 1, path: [[46, 46], [50, 46], [50, 49]] });
    expect(c.cells).toHaveLength(8);
    expect(s.grid.road[cellIndex(50, 48)]).toBe(1);
    expect(sim.check({ t: 'road', kind: 1, path: [[46, 46], [50, 46]] }, ME).ok).toBe(false);
    const up = ok(sim, { t: 'road', kind: 2, path: [[46, 46], [50, 46]] });
    expect(up.cost).toBeLessThan(5 * 5 * JT);
    const find = (t: number) => { for (let i = 0; i < MAP * MAP; i++) if (s.grid.terrain[i] === t) return [i % MAP, Math.floor(i / MAP)] as [number, number]; throw new Error('tidak ada'); };
    expect(sim.check({ t: 'road', kind: 1, path: [find(TERRAIN.air)] }, ME).cost).toBeGreaterThan(sim.check({ t: 'road', kind: 1, path: [[55, 50]] }, ME).cost * 3);
    expect(sim.check({ t: 'road', kind: 1, path: [find(TERRAIN.bukit)] }, ME).ok).toBe(false);
    expect(sim.check({ t: 'road', kind: 1, path: [[40, 38]] }, ME).ok).toBe(false);
    s.treasury = 0;
    expect(sim.check({ t: 'road', kind: 1, path: [[55, 50]] }, ME)).toMatchObject({ ok: false, reason: 'Kas kota tidak cukup.' });
  });
  it('bangunan: era, keunikan, jalan, dan lahan diperiksa', () => {
    const sim = createCitySim({ seed: 1 });
    own(sim);
    expect(sim.check({ t: 'place', model: 'universitas', x: 46, z: 46, rot: 0 }, ME).reason).toContain('era');
    expect(sim.check({ t: 'place', model: 'balai_desa', x: 46, z: 42, rot: 3 }, ME).reason).toContain('satu');
    expect(sim.check({ t: 'place', model: 'puskesmas', x: 40, z: 38, rot: 0 }, ME).ok).toBe(false);
    expect(sim.check({ t: 'place', model: 'puskesmas', x: 47, z: 47, rot: 0 }, ME).reason).toContain('jalan');
    expect(sim.check({ t: 'place', model: 'warga_vila', x: 46, z: 42, rot: 3 }, ME).ok).toBe(false);
    expect(sim.check({ t: 'place', model: 'kampung_asal', x: 46, z: 42, rot: 3 }, ME).ok).toBe(false);
    const before = sim.state.treasury;
    ok(sim, { t: 'place', model: 'puskesmas', x: 46, z: 43, rot: 3 });
    expect(sim.state.treasury).toBe(before - modelOf('puskesmas')!.cost);
    const b = sim.buildingAt(46, 43)!;
    expect(b.progress).toBe(0);
    sim.step(12 * 32);
    expect(b.progress).toBe(1);
    sim.step(24);
    expect(sim.overlay('kesehatan')[cellIndex(47, 43)]).toBeGreaterThan(30);
    ok(sim, { t: 'bulldoze', rect: { x0: 46, z0: 43, x1: 46, z1: 43 } });
    expect(sim.buildingAt(46, 43)).toBeUndefined();
    expect(sim.apply({ t: 'bulldoze', rect: { x0: 36, z0: 36, x1: 44, z1: 43 } }, ME).ok).toBe(false);
  });
  it('gusur memindahkan atau melepas penghuni tanpa meninggalkan rujukan rusak', () => {
    const sim = played(5, 10);
    rich(sim);
    const events: CityEvent[] = []; sim.on((e) => events.push(e));
    ok(sim, { t: 'bulldoze', rect: { x0: 45, z0: 30, x1: 62, z1: 50 } });
    expect(events.some((e) => e.type === 'removed')).toBe(true);
    for (const c of sim.state.citizens.values()) { expect(sim.state.buildings.has(c.home)).toBe(true); if (c.work) expect(sim.state.buildings.has(c.work)).toBe(true); }
    sim.step(DAY);
    expect(() => parseCity(JSON.parse(JSON.stringify(sim.serialize())))).not.toThrow();
  });
  it('pinjaman, wilayah, proyek, dan kebijakan membukukan kas', () => {
    const sim = createCitySim({ seed: 1 }), s = sim.state, t0 = s.treasury;
    ok(sim, { t: 'loan', amount: 300 * JT });
    expect(s.treasury).toBe(t0 + 300 * JT);
    expect(sim.apply({ t: 'loan', amount: 400 * JT }, ME).ok).toBe(false);
    const loan = s.loans[0];
    expect(loan.left).toBeGreaterThan(300 * JT);
    sim.step(DAY);
    expect(loan.left).toBeLessThan(336 * JT);
    ok(sim, { t: 'repay', id: loan.id });
    expect(s.loans).toHaveLength(0);
    expect(sim.apply({ t: 'region', index: 0 }, ME).ok).toBe(false);
    ok(sim, { t: 'region', index: 7 });
    ok(sim, { t: 'project', id: 'mck_umum' });
    expect(sim.apply({ t: 'project', id: 'tepi_sungai' }, ME).ok).toBe(false);
    ok(sim, { t: 'policy', id: 'gotong_royong', on: true });
    ok(sim, { t: 'policy', id: 'posyandu', on: true });
    ok(sim, { t: 'policy', id: 'ronda_malam', on: true });
    expect(sim.apply({ t: 'policy', id: 'subsidi_pupuk', on: true }, ME).ok).toBe(false);
    sim.step(DAY * 3);
    expect(s.finished).toContain('mck_umum');
    expect(s.budget.find((l) => l.id === 'kebijakan')!.amount).toBeLessThan(0);
  });
});

describe('profesi dan usaha', () => {
  it('tindakan memeriksa bidang, jeda, jenjang, dan sasaran; uang hanya lewat pay', () => {
    const sim = createCitySim({ seed: 2 }), pay: Extract<CityEvent, { type: 'pay' }>[] = [];
    sim.on((e) => { if (e.type === 'pay') pay.push(e); });
    const field = 'kepolisian', career = CAREERS.find((c) => c.field === field && c.era === 0)!, list = ACTIONS.filter((a) => a.field === field);
    const act = list.find((a) => a.rank === 0 && a.pay > 0 && !a.target)!, aimed = list.find((a) => a.rank === 0 && a.target?.includes('hunian'))!, high = list.find((a) => a.rank > 0)!;
    expect(sim.apply({ t: 'act', action: act.id }, ME).ok).toBe(false);
    ok(sim, { t: 'career', id: career.id });
    expect(sim.apply({ t: 'act', action: ACTIONS.find((a) => a.field !== field)!.id }, ME).ok).toBe(false);
    expect(sim.apply({ t: 'act', action: high.id }, ME).ok).toBe(false);
    ok(sim, { t: 'act', action: act.id });
    expect(pay).toEqual([{ type: 'pay', player: ME, amount: act.pay, label: act.label }]);
    expect(sim.apply({ t: 'act', action: act.id }, ME).reason).toContain('jam lagi');
    expect(sim.apply({ t: 'act', action: aimed.id }, ME).ok).toBe(false);
    expect(sim.apply({ t: 'act', action: aimed.id, building: 999_999 }, ME).ok).toBe(false);
    const home = [...sim.state.buildings.values()].find((b) => b.zone === 'rumah')!;
    ok(sim, { t: 'act', action: aimed.id, building: home.id });
    sim.step(act.hours * 12);
    ok(sim, { t: 'act', action: act.id });
    const p = sim.state.players[ME];
    for (let k = 0; k < 20 && p.rank === 0; k++) { sim.step(act.hours * 12); ok(sim, { t: 'act', action: act.id }); }
    expect(p.rank).toBeGreaterThan(0);
  });
  it('usaha: beli, laba harian, dan jual', () => {
    const sim = createCitySim({ seed: 2 }), pay: { amount: number; player: string }[] = [];
    sim.on((e) => { if (e.type === 'pay') pay.push(e); });
    ok(sim, { t: 'join', id: 'budi', name: 'Budi' }, 'budi');
    const shop = [...sim.state.buildings.values()].find((b) => b.zone === 'niaga')!, home = [...sim.state.buildings.values()].find((b) => b.zone === 'rumah')!;
    expect(sim.check({ t: 'buy', building: home.id }, 'budi').ok).toBe(false);
    const price = sim.check({ t: 'buy', building: shop.id }, 'budi').personal, kas = sim.state.treasury;
    expect(price).toBeGreaterThan(0);
    ok(sim, { t: 'buy', building: shop.id }, 'budi');
    expect(pay).toMatchObject([{ player: 'budi', amount: -price }]);
    expect(sim.state.treasury).toBe(kas);
    expect(sim.apply({ t: 'buy', building: shop.id }, ME).ok).toBe(false);
    sim.step(DAY * 2);
    const income = pay.filter((p) => p.amount > 0);
    expect(income.length).toBeGreaterThanOrEqual(1);
    expect(income[0].amount).toBeLessThan(price * 0.06);
    const back = sim.check({ t: 'sell', building: shop.id }, 'budi').personal;
    expect(back).toBeLessThan(0);
    ok(sim, { t: 'sell', building: shop.id }, 'budi');
    expect(pay.at(-1)!.amount).toBe(-back);
    expect(sim.state.players.budi.businesses).toEqual([]);
    expect(shop.owner).toBeUndefined();
  });
  it('pekerjaan buatan pemain bisa dipakai dan ikut tersimpan', () => {
    const sim = createCitySim({ seed: 2 });
    ok(sim, { t: 'careerNew', career: { id: 'pembatik_langit', name: 'Pembatik Langit', field: 'seni', salary: 250_000, start: 9, end: 16, atHome: true } });
    ok(sim, { t: 'career', id: 'pembatik_langit' });
    const back = createCitySim({ seed: 1 });
    back.load(parseCity(JSON.parse(JSON.stringify(sim.serialize()))));
    expect(back.state.players[ME].career).toBe('pembatik_langit');
    expect(back.state.custom).toHaveLength(1);
  });
});

describe('pertumbuhan', () => {
  it('zona di tepi jalan dibangun bertahap lalu dihuni; yang jauh dari jalan tidak', () => {
    const sim = createCitySim({ seed: 6 }), stages = new Map<number, Set<number>>();
    sim.on((e) => { if (e.type === 'building') { const b = sim.state.buildings.get(e.id); if (b?.zone === 'rumah' && b.progress < 1) (stages.get(b.id) ?? stages.set(b.id, new Set()).get(b.id)!).add(Math.floor(b.progress * 4)); } });
    ok(sim, { t: 'zone', zone: 'rumah', rect: { x0: 46, z0: 42, x1: 49, z1: 44 } });
    const pop = sim.state.citizens.size;
    sim.step(DAY * 6);
    const b = [...sim.state.buildings.values()].filter((x) => x.zone === 'rumah' && x.x === 46 && x.z >= 42);
    expect(b.length).toBeGreaterThan(0);
    expect(b.some((x) => x.progress === 1 && x.families > 0)).toBe(true);
    expect(sim.buildingAt(48, 43)).toBeUndefined();
    expect(sim.state.citizens.size).toBeGreaterThan(pop);
    expect(Math.max(...[...stages.values()].map((s) => s.size))).toBeGreaterThanOrEqual(3);
  });
  it('bangunan zona selalu menghadap jalan, tidak bertumpuk, dan berada di zonanya', () => {
    const sim = played(41, 22), used = new Set<number>(), front = (b: Building) => (b.rot === 0 ? [b.x, b.z + b.d] : b.rot === 1 ? [b.x + b.w, b.z] : b.rot === 2 ? [b.x, b.z - 1] : [b.x - 1, b.z]);
    let big = 0;
    for (const b of sim.state.buildings.values()) {
      for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) {
        const i = cellIndex(x, z);
        expect(used.has(i)).toBe(false); used.add(i);
        if (b.zone) expect(sim.state.grid.zone[i]).toBe(ZONES.indexOf(b.zone) + 1);
      }
      if (b.zone) { const [x, z] = front(b); expect(sim.state.grid.road[cellIndex(x, z)], `${b.model} ${b.x},${b.z}`).toBeGreaterThan(0); if (b.w * b.d > 1) big++; }
    }
    expect(big).toBeGreaterThan(2);
  });
  it('rumah naik tingkat sendiri, memakai `from` selama dikerjakan', () => {
    const sim = createCitySim({ seed: 1 }), bot = createLeaderBot(sim, ME), ups: { from: string; to: string }[] = [];
    sim.on((e) => { if (e.type === 'building') { const b = sim.state.buildings.get(e.id); if (b?.from) ups.push({ from: b.from, to: b.model }); } });
    for (let h = 0; h < 24 * 16; h++) { bot.act(); sim.step(12); }
    const homes = ups.filter((u) => modelOf(u.to)!.zone === 'rumah');
    expect(homes.length).toBeGreaterThan(5);
    for (const u of homes) expect(modelOf(u.to)!.level).toBeGreaterThan(modelOf(u.from)!.level);
    expect([...sim.state.buildings.values()].some((b) => b.zone === 'rumah' && b.progress === 1 && b.level >= 2)).toBe(true);
  });
  it('bangunan yang diputus dari jalan ditinggalkan lalu roboh', () => {
    const sim = createCitySim({ seed: 1 }), b = sim.buildingAt(48, 39)!;
    const notes: string[] = [];
    sim.on((e) => { if (e.type === 'news') notes.push(e.news.text); });
    ok(sim, { t: 'bulldoze', rect: { x0: 45, z0: 40, x1: 58, z1: 40 } });
    sim.step(12 * 80);
    expect(b.abandoned).toBe(true);
    expect(b.families).toBe(0);
    sim.step(12 * 100);
    expect(sim.state.buildings.has(b.id)).toBe(false);
    expect(notes.some((t) => t.includes('roboh'))).toBe(true);
  });
});

describe('warga', () => {
  it('bekerja sesuai jam karier dan bersekolah pada pagi hari', () => {
    const sim = played(7, 5), s = sim.state, at = (hour: number) => { s.minutes = 1440 * 8 + hour * 60; };   // hari 9 = Senin
    const people = [...s.citizens.values()], count = (a: string) => people.filter((c) => sim.activity(c) === a).length;
    at(10); const work = count('kerja'), school = count('sekolah');
    at(3); const night = count('rumah');
    expect(work).toBeGreaterThan(people.filter((c) => c.work).length * 0.4);
    expect(school).toBe(people.filter((c) => c.age >= 6 && c.age < 18).length);
    expect(night).toBeGreaterThan(people.length * 0.85);
    at(17.25); expect(count('pulang') + count('santai')).toBeGreaterThan(0);
    at(10);
    for (const c of people) if (sim.activity(c) === 'kerja') expect(c.work).toBeGreaterThan(0);
  });
  it('pekerja tidak melebihi lapangan kerja dan keluarga tidak melebihi rumah', () => {
    const sim = played(8, 18);
    for (const b of sim.state.buildings.values()) {
      const m = modelOf(b.progress < 1 && b.from ? b.from : b.model)!, folk = sim.people(b.id);
      expect(folk.filter((c) => c.work === b.id).length).toBe(b.workers);
      expect(b.workers).toBeLessThanOrEqual(m.jobs);
      if (b.model !== 'kampung_asal') expect(b.families).toBeLessThanOrEqual(m.homes);
      expect(new Set(folk.filter((c) => c.home === b.id).map((c) => c.seed >>> 3)).size).toBe(b.families);
    }
    const figures = [...sim.state.citizens.values()].flatMap((c) => c.figure ?? []);
    expect(new Set(figures).size).toBe(figures.length);
    expect(figures.length).toBeGreaterThan(20);
  });
});

describe('ekonomi dan peristiwa', () => {
  it('kas berubah sebesar anggaran harian', () => {
    const sim = createCitySim({ seed: 9 }), s = sim.state;
    sim.step(11);                                         // langkah berikutnya tepat pergantian jam, saat kas dibukukan
    const t0 = s.treasury, per = s.budget.reduce((a, l) => a + l.amount, 0);
    sim.step(1);
    expect(s.treasury - t0).toBe(Math.round(per / 24));
    expect(s.budget.length).toBeGreaterThan(5);
  });
  it('pajak tinggi membuat warga kurang senang', () => {
    const run = (value: number) => { const sim = createCitySim({ seed: 9 }); for (const zone of ZONES) ok(sim, { t: 'tax', zone: zone as ZoneId, value }); sim.step(DAY * 6); return sim.state; };
    const low = run(4), high = run(24);
    expect(high.stats.happiness).toBeLessThan(low.stats.happiness - 8);
    expect(high.stats.demand.rumah).toBeLessThan(low.stats.demand.rumah);
  });
  it('bangkrut panjang dibantu pusat dengan reputasi turun', () => {
    const sim = createCitySim({ seed: 9 });
    sim.state.treasury = -2000 * JT;
    const rep = sim.state.players[ME].reputation;
    sim.step(DAY * 4);
    expect(sim.state.treasury).toBeGreaterThan(0);
    expect(sim.state.players[ME].reputation).toBeLessThan(rep - 10);
  });
  it('peristiwa muncul, bisa dijawab, dan memakai pilihan gratis bila diabaikan', () => {
    const sim = createCitySim({ seed: 13 }), s = sim.state;
    let answered = 0, ignored = 0;
    for (let h = 0; h < 24 * 20; h++) {
      sim.step(12);
      for (const e of s.events) {
        if (e.resolved) { if (!answeredIds.has(e.uid)) ignored++; continue; }
        if (answered < 2) {
          expect(sim.apply({ t: 'event', uid: e.uid, choice: 9 }, ME).ok).toBe(false);
          const d = EVENTS.find((x) => x.id === e.id)!, kas = s.treasury;
          ok(sim, { t: 'event', uid: e.uid, choice: 0 });
          expect(s.treasury).toBe(kas - d.choices[0].cost);
          expect(sim.apply({ t: 'event', uid: e.uid, choice: 0 }, ME).ok).toBe(false);
          answeredIds.add(e.uid); answered++;
        }
      }
    }
    expect(answered).toBe(2);
    expect(ignored).toBeGreaterThan(0);
  });
  const answeredIds = new Set<number>();
  it('misi selesai memberi hadiah sekali saja', () => {
    const sim = createCitySim({ seed: 1 }), s = sim.state;
    expect(sim.apply({ t: 'claim', mission: 'jalan_kampung' }, ME).ok).toBe(false);
    ok(sim, { t: 'road', kind: 1, path: [[46, 46], [58, 46], [58, 47], [46, 47]] });
    ok(sim, { t: 'road', kind: 1, path: [[24, 46], [34, 46]] });
    sim.step(24);
    const m = s.missions.find((x) => x.id === 'jalan_kampung')!;
    expect(m).toMatchObject({ done: true, claimed: false });
    const kas = s.treasury, n = s.missions.length;
    ok(sim, { t: 'claim', mission: m.id });
    expect(s.treasury).toBeGreaterThan(kas);
    expect(sim.apply({ t: 'claim', mission: m.id }, ME).ok).toBe(false);
    expect(s.missions.length).toBe(n + 1);
  });
  it('era naik begitu semua syarat terpenuhi', () => {
    const eras: number[] = [], sim = played(1, 8, (x, h) => { if (h === 0) x.on((e) => { if (e.type === 'era') eras.push(e.era); }); });
    expect(eras[0]).toBe(1);
    expect(sim.state.era).toBe(1);
    expect(sim.requirements()).toMatchObject({ era: 2 });
    expect(sim.requirements()!.items.some((i) => i.label.includes('Penduduk'))).toBe(true);
  });
});

describe('simpanan', () => {
  it('pemadat petak bolak-balik persis', () => {
    const g = Uint8Array.from({ length: 6400 }, (_, i) => (i * i) % 7), f = Uint8Array.from({ length: 6400 }, (_, i) => (i % 900 < 500 ? 0 : (i * 37) % 101));
    expect(unpackGrid(packGrid(g), 6400, 6)).toEqual(g);
    expect(unpackField(packField(f), 6400)).toEqual(f);
    for (const t of ['', 'A', 'A6401', 'Z6400', 'A6399', 'A-1', 'A6400B', '\u0000']) expect(unpackGrid(t, 6400, 6), t).toBeNull();
    for (const t of ['', '00', '00.6401.', 'zz.6400.', '00.x.', '00.6400.0']) expect(unpackField(t, 6400), t).toBeNull();
  });
  it('simpanan tanpa bagian internal tetap bisa dimuat', () => {
    const sim = played(3, 4), save = JSON.parse(JSON.stringify(sim.serialize())) as Record<string, unknown>;
    delete save.internal;
    const back = createCitySim({ seed: 1 });
    back.load(parseCity(save));
    back.step(DAY);
    expect(back.state.stats.population).toBeGreaterThan(50);
  });
  it('menolak simpanan yang dirusak', () => {
    const text = JSON.stringify(played(3, 4).serialize());
    type Any = Record<string, any>;     // eslint-disable-line
    const broken: [string, (c: Any) => void][] = [
      ['skema', (c) => { c.schema = 2; }], ['kas NaN', (c) => { c.treasury = null; }], ['menit ganjil', (c) => { c.minutes += 1; }], ['era', (c) => { c.era = 9; }],
      ['grid', (c) => { c.grid.road = 'A10'; }], ['model', (c) => { c.buildings[3].model = 'istana_langit'; }], ['tumpuk', (c) => { c.buildings[4].x = c.buildings[3].x; c.buildings[4].z = c.buildings[3].z; }],
      ['ukuran', (c) => { c.buildings[3].w = 4; }], ['id ganda', (c) => { c.citizens[1].id = c.citizens[0].id; }], ['rumah hilang', (c) => { c.citizens[0].home = 987654; }], ['warga bukan daftar', (c) => { c.citizens = {}; }],
      ['nextId', (c) => { c.nextId = 2; }], ['tanpa pemimpin', (c) => { c.players.lokal.leader = false; }], ['kunci berbahaya', (c) => { c.players = JSON.parse('{"__proto__":{"id":"__proto__"}}'); }],
      ['pemilik palsu', (c) => { c.buildings[3].owner = 'hantu'; }], ['pajak', (c) => { c.taxes.rumah = 80; }], ['kebijakan', (c) => { c.policies = ['bebas_pajak']; }], ['karier', (c) => { c.players.lokal.career = 'raja'; }],
      ['peta internal', (c) => { c.internal.fields.nilai = 'zz'; }], ['ingatan', (c) => { c.internal.memory.debt = 'x'; }], ['kampung asal', (c) => { c.buildings = c.buildings.filter((b: Any) => b.model !== 'kampung_asal'); }],
    ];
    expect(() => parseCity(JSON.parse(text))).not.toThrow();
    for (const [name, harm] of broken) { const c = JSON.parse(text) as Any; harm(c); expect(() => parseCity(c), name).toThrow(/Simpanan kota rusak/); }
    for (const v of [null, 5, 'x', [], {}]) expect(() => parseCity(v)).toThrow();
  });
});
