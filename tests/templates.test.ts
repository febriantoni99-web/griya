import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { KINDS, type Goal, type HouseDoc } from '../src/contracts';
import { parseHouse } from '../src/building/blueprint';
import { centroid, interactionWorld } from '../src/building/geometry';
import { detectRooms } from '../src/building/rooms';
import { HouseStore } from '../src/building/store';
import { LOTS, TEMPLATES } from '../src/building/templates';
import { createNav } from '../src/characters/nav';
import { bedSides, cataloged, inspect, realLib as lib } from './periksa-rumah';

const houses = TEMPLATES.filter((t) => t.id !== 'kosong');
const uses = (d: HouseDoc) => detectRooms(d, lib).map((r) => r.use);

describe('kavling', () => {
  it('memuat kavling sempit 3,3 x 14,24 dan ukuran umum', () => {
    const size = LOTS.map((l) => `${l.width}x${l.depth}`);
    for (const s of ['3.3x14.24', '6x12', '8x15', '10x20', '15x20']) expect(size).toContain(s);
    expect(new Set(LOTS.map((l) => l.id)).size).toBe(LOTS.length);
  });
});

describe.each(houses.map((t) => [t.id, t] as const))('%s', (_id, t) => {
  const doc = t.build();
  let seen: ReturnType<typeof inspect> | undefined;
  const inspected = () => (seen ??= inspect(doc)); // mahal dan tidak berubah: cukup sekali per rumah

  it('dokumen utuh, tiap build() menghasilkan salinan baru yang sama', () => {
    expect(parseHouse(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    const again = t.build();
    expect(again).toEqual(doc); expect(again).not.toBe(doc); expect(again.lot).not.toBe(t.lot);
  });

  it('semua aset dan material ada di katalog', () => {
    const miss = new Set<string>();
    for (const i of Object.values(doc.items)) if (!cataloged.has(i.asset)) miss.add(i.asset);
    for (const o of Object.values(doc.openings)) if (o.asset && !cataloged.has(o.asset)) miss.add(o.asset);
    for (const k of KINDS) for (const e of Object.values(doc[k])) for (const [f, v] of Object.entries(e)) if (/^mat/.test(f) && typeof v === 'string' && !lib.materialMeta(v)) miss.add(v);
    expect([...miss]).toEqual([]);
  });

  it('tidak ada benturan, pintu dapat dibuka, semua titik pemakaian terjangkau dari jalan', () => {
    expect(inspected().problems).toEqual([]);
  });

  it('setiap ruang dapat dicapai dari jalan', () => {
    const { reach } = inspected(), rooms = detectRooms(doc, lib);
    expect(rooms.length).toBeGreaterThan(3);
    const closed = rooms.filter((r) => {
      const xs = r.polygon.map((p) => p[0]), zs = r.polygon.map((p) => p[1]), c = centroid(r.polygon);
      for (let x = Math.min(...xs) + 0.25; x < Math.max(...xs); x += 0.2) for (let z = Math.min(...zs) + 0.25; z < Math.max(...zs); z += 0.2) if (reach(r.level, [x, z])) return false;
      return !reach(r.level, c);
    });
    expect(closed.map((r) => `${r.level} ${r.name}`)).toEqual([]);
  });

  it('nav.ts: setiap titik approach terjangkau dari jalan', () => {
    const nav = createNav(new HouseStore(doc), lib), street: Goal = { pos: [doc.lot.width / 2, 0, doc.lot.depth + 1], level: null };
    const lost: string[] = [];
    let n = 0;
    for (const i of Object.values(doc.items)) for (const p of lib.asset(i.asset)!.interactionPoints) {
      const { approach } = interactionWorld(i, p, doc.levels[i.level].elevation), route = nav.findPath(street, { pos: approach, level: i.level }), end = route?.at(-1);
      n++;
      if (!end) lost.push(`${i.asset}(${i.id}) ${p.id}: tidak ada jalur`);
      else if (Math.hypot(end[0] - approach[0], end[2] - approach[2]) > 0.2) lost.push(`${i.asset}(${i.id}) ${p.id}: jalur berhenti ${Math.hypot(end[0] - approach[0], end[2] - approach[2]).toFixed(2)} m dari titik`);
    }
    nav.dispose();
    expect(n).toBeGreaterThan(15);
    expect(lost).toEqual([]);
  });

  it('kedua sisi ranjang queen berjarak sedikitnya 0,55 m', () => {
    const beds = Object.values(doc.items).filter((i) => i.asset === 'ranjang_queen_jati');
    expect(beds.length).toBeGreaterThan(0);
    for (const b of beds) for (const d of bedSides(doc, b.id)) expect(d, `${b.id} di ${b.level}`).toBeGreaterThanOrEqual(0.55 - 1e-6);
  });

  it('benda yang butuh listrik, air, dan saluran sudah tersambung', () => {
    const has = (id: string, kinds: string[]) => Object.values(doc.utilities).some((u) => u.to === id && kinds.includes(u.kind));
    const loose = Object.values(doc.items).flatMap((i) => {
      const u = lib.asset(i.asset)?.utilities, out: string[] = [];
      if (u?.watts && !/mobil|motor/.test(i.asset) && !has(i.id, ['listrik'])) out.push(`${i.asset} listrik`);
      if (u?.water && !has(i.id, ['air'])) out.push(`${i.asset} air`);
      if (u?.drain && !has(i.id, ['drainase', 'sanitasi'])) out.push(`${i.asset} saluran`);
      return out;
    });
    expect(loose).toEqual([]);
  });
});

describe('isi rumah contoh', () => {
  it('rumah_awal: 2 kamar tidur, kamar mandi, dapur, ruang keluarga, sedikitnya 30 aset berbeda', () => {
    const doc = TEMPLATES.find((t) => t.id === 'rumah_awal')!.build(), u = uses(doc);
    expect(u.filter((x) => x === 'tidur')).toHaveLength(2);
    for (const x of ['mandi', 'dapur', 'keluarga'] as const) expect(u).toContain(x);
    const ids = new Set([...Object.values(doc.items).map((i) => i.asset), ...Object.values(doc.openings).flatMap((o) => (o.asset ? [o.asset] : []))]);
    expect(ids.size).toBeGreaterThanOrEqual(30);
  });
  it.each([
    ['rumah_sempit', { L0: ['dapur', 'mandi'], L1: ['mandi', 'tidur', 'tidur'] }],
    ['rumah_mezzanine', { L0: ['dapur', 'mandi'], M: ['mandi', 'tidur'] }],
    ['rumah_tingkat', { B: ['keluarga'], L0: ['dapur', 'garasi', 'keluarga', 'mandi', 'tidur'], LM: ['tidur'], L1: ['mandi', 'tidur', 'tidur'] }],
  ] as [string, Record<string, string[]>][])('%s memuat ruang yang dijanjikan di tiap lantai', (id, want) => {
    const rooms = detectRooms(TEMPLATES.find((t) => t.id === id)!.build(), lib);
    for (const [level, list] of Object.entries(want)) {
      const got = rooms.filter((r) => r.level === level).map((r) => r.use as string);
      for (const u of new Set(list)) expect(got.filter((x) => x === u).length, `${u} di ${level}`).toBeGreaterThanOrEqual(list.filter((x) => x === u).length);
    }
  });
  it('kosong benar-benar kosong', () => {
    const d = TEMPLATES.find((t) => t.id === 'kosong')!.build();
    expect(KINDS.filter((k) => k !== 'levels').every((k) => !Object.keys(d[k]).length)).toBe(true);
  });
});

/** Aktif begitu modul logika tersedia. */
describe.skipIf(!existsSync('src/building/validate.ts') || !existsSync('src/building/cost.ts'))('dengan validate.ts dan cost.ts', () => {
  const load = async (f: string) => (await import(/* @vite-ignore */ `../src/building/${f}.ts`)) as Record<string, (...a: unknown[]) => unknown>;
  it.each(houses.map((t) => [t.id, t] as const))('%s lolos validateHouse tanpa error dan terjangkau modal 3 miliar', async (_id, t) => {
    const doc = t.build(), { validateHouse } = await load('validate'), { houseCost } = await load('cost');
    const issues = validateHouse(doc, lib) as { severity: string; code: string; message: string }[];
    expect(issues.filter((i) => i.severity === 'error').map((i) => `${i.code}: ${i.message}`)).toEqual([]);
    const { total } = houseCost(doc, lib) as { total: number };
    expect(total).toBeGreaterThan(50_000_000);
    expect(t.lot.price + total).toBeLessThan(2_600_000_000);
  });
});
