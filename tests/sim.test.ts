import { describe, expect, it } from 'vitest';
import { NEEDS, type CharacterMover, type Goal, type Id, type SaveFile, type SimApi } from '../src/contracts';
import { createSim } from '../src/simulation/sim';
import { parseSave } from '../src/simulation/save';
import { createNav } from '../src/characters/nav';
import { emptyDoc, HouseStore } from '../src/building/store';
import { lib } from './fixtures';
import { smallHouse } from './sim-house';

const A = 'warga_1', B = 'warga_2';
const make = (seed = 7, store = smallHouse()) => ({ store, sim: createSim({ store, assets: lib, seed }) });
/** maju n menit game pada kecepatan 1, per 1 detik nyata */
const run = (sim: SimApi, minutes: number, each?: () => void) => { for (let i = 0; i < minutes; i++) { sim.tick(1); each?.(); } };
const manual = (sim: SimApi) => { for (const c of [A, B]) { sim.setJob(c, null); sim.setAutonomy(c, false); } };
const order = (sim: SimApi, id: Id, action: Parameters<SimApi['enqueue']>[1]['action'], item: Id | null, point: string | null = null) =>
  sim.enqueue(id, { action, item, point, auto: false, label: action });

describe('kehidupan 7 hari', () => {
  for (const seed of [1, 2]) it(`bibit ${seed}: kebutuhan terjaga, uang tidak runtuh, titik tidak dipakai bersama`, () => {
    const { sim } = make(seed), start = sim.state.money, low: Record<string, number> = {}, done = new Set<string>();
    sim.on((e) => { const d = e.data as { char: Id; action: { action: string }; phase: string }; if (e.type === 'action' && d.phase === 'end') done.add(`${d.char}:${d.action.action}`); });
    run(sim, 7 * 1440, () => {
      const used = new Set<string>();
      for (const c of Object.values(sim.state.characters)) {
        for (const n of NEEDS) low[`${c.id}:${n}`] = Math.min(low[`${c.id}:${n}`] ?? 100, c.needs[n]);
        if (!c.current?.item) continue;
        const k = `${c.current.item}/${c.current.point}`;
        if (used.has(k)) throw new Error(`dua orang di ${k}`);
        used.add(k);
      }
    });
    for (const [k, v] of Object.entries(low)) expect(v, k).toBeGreaterThan(12);
    expect(sim.state.money).toBeGreaterThan(start);
    for (const c of [A, B]) for (const a of ['sleep', 'eat', 'shower', 'toilet', 'work']) expect(done.has(`${c}:${a}`), `${c} ${a}`).toBe(true);
    expect(sim.state.bills.map((b) => b.id.split('-')[0]).sort()).toEqual(['air', 'internet', 'listrik']);   // terbit di hari 8
    const gaji = sim.state.ledger.filter((l) => l.category === 'gaji').reduce((s, l) => s + l.amount, 0);
    expect(gaji).toBeGreaterThan(5 * 210_000 * 0.8);
  }, 20_000);

  it('langkah tetap: 15x cepat memberi hasil sama dengan 1x', () => {
    const a = make(5).sim, b = make(5).sim;
    run(a, 1500);
    b.setSpeed(3);
    for (let i = 0; i < 1000; i++) b.tick(0.1);
    b.setSpeed(1);
    expect(b.serialize()).toEqual(a.serialize());
  });
  it('bibit sama identik, bibit beda berbeda', () => {
    const [a, b, c] = [make(9).sim, make(9).sim, make(10).sim];
    for (const s of [a, b, c]) run(s, 2000);
    expect(a.serialize()).toEqual(b.serialize());
    expect(c.serialize()).not.toEqual(a.serialize());
  });
  it('simpan ke berkas lalu muat menghasilkan lanjutan identik, di berbagai titik waktu', () => {
    const { sim, store } = make(4);
    for (const chunk of [37, 700, 1111]) {
      run(sim, chunk); sim.tick(0.37);
      const file: SaveFile = { format: 'griya-save', schema: 1, id: 's', name: 'uji', savedAt: new Date(0).toISOString(), house: store.serialize(), sim: sim.serialize() };
      const f = parseSave(JSON.stringify(file)), other = make(999, new HouseStore(emptyDoc(f.house.lot)));
      other.store.load(f.house); other.sim.load(f.sim);
      const before = sim.serialize();
      run(other.sim, 600);
      const twin = make(123, new HouseStore(f.house)); twin.sim.load(before); run(twin.sim, 600);
      expect(twin.sim.serialize()).toEqual(other.sim.serialize());
      run(sim, 600);
      expect(other.sim.serialize()).toEqual(sim.serialize());
    }
  }, 20_000);
});

describe('aksi', () => {
  it('memasak membeli bahan, lalu makan di kursi dekat meja', () => {
    const { sim } = make(); manual(sim);
    const c = sim.state.characters[A], money = sim.state.money;
    c.needs.lapar = 30;
    order(sim, A, 'cook', 'kompor');
    run(sim, 5);
    expect(c.mode).toBe('use'); expect(c.current?.action).toBe('cook'); expect(c.progress).toBeGreaterThan(0);
    expect(sim.state.money).toBeLessThan(money);
    expect(c.pos[0]).toBeCloseTo(7); expect(c.pos[1]).toBeCloseTo(0.3); expect(c.level).toBe('L0');
    run(sim, 45);
    expect(c.current?.action).toBe('eat'); expect(c.current?.item).toMatch(/^kursi/);
    run(sim, 25);
    expect(c.needs.lapar).toBeGreaterThan(65);
  });
  it('benda dihapus atau dipindah di tengah aksi: berhenti rapi di titik berdiri, juga saat jeda', () => {
    for (const change of ['hapus', 'pindah'] as const) {
      const { sim, store } = make(); manual(sim);
      const c = sim.state.characters[A];
      order(sim, A, 'sleep', 'ranjang', 'p0'); run(sim, 20);
      expect(c.mode).toBe('use'); expect(c.pos[1]).toBeCloseTo(0.85);
      sim.setSpeed(0);
      store.transact(change, (tx) => (change === 'hapus' ? tx.remove('items', 'ranjang') : tx.patch('items', 'ranjang', { pos: [2.6, 0, 3.6] })));
      expect(c.mode).toBe('idle'); expect(c.current).toBeNull(); expect(c.progress).toBe(0);
      expect(c.pos[0]).toBeCloseTo(1.45); expect(c.pos[1]).toBeCloseTo(0.3);
      sim.setSpeed(1); run(sim, 60);
    }
  });
  it('titik yang dipakai: orang kedua menunggu lalu memakainya', () => {
    const { sim } = make(); manual(sim);
    order(sim, A, 'toilet', 'kloset'); order(sim, B, 'toilet', 'kloset'); run(sim, 3);
    const [a, b] = [sim.state.characters[A], sim.state.characters[B]];
    expect(a.mode).toBe('use'); expect(b.current).toBeNull(); expect(b.queue).toHaveLength(1);
    run(sim, 6);
    expect(a.current).toBeNull(); expect(b.mode).toBe('use');
  });
  it('jalan terhalang: pindah ke alternatif; tanpa alternatif menyerah dengan satu notifikasi', () => {
    const { sim } = make(); manual(sim);
    let shut = (g: Goal) => g.pos[0] > 6.4 && g.pos[0] < 6.7;     // kursi1
    const st = new Map<Id, 'arrived' | 'blocked'>();
    const mover: CharacterMover = {
      goTo(id, g) { st.set(id, shut(g) ? 'blocked' : 'arrived'); if (!shut(g)) { sim.state.characters[id].pos = [...g.pos]; sim.state.characters[id].level = g.level; } },
      status: (id) => st.get(id) ?? 'arrived', reachable: () => true, stop() {},
    };
    sim.setMover(mover);
    order(sim, A, 'sit', 'kursi1'); run(sim, 3);
    expect(sim.state.characters[A].mode).toBe('use'); expect(sim.state.characters[A].current?.item).not.toBe('kursi1');
    shut = () => true;
    for (let i = 0; i < 5; i++) { order(sim, B, 'shower', 'shower'); run(sim, 5); }
    expect(sim.state.characters[B].current).toBeNull();
    expect(sim.state.notifications.filter((n) => /shower/.test(n.text))).toHaveLength(1);
  });
  it('pemain menyela AI, membatalkan, dan antrean berjalan berurutan', () => {
    const { sim } = make(); sim.setJob(B, null);
    run(sim, 30);
    order(sim, B, 'sit', 'sofa', 'p1'); order(sim, B, 'toilet', 'kloset'); run(sim, 2);
    const c = sim.state.characters[B];
    expect(c.current).toMatchObject({ action: 'sit', auto: false, point: 'p1' });
    sim.cancel(B, c.current!.id);
    expect(c.mode).toBe('idle');
    run(sim, 2);
    expect(c.current?.action).toBe('toilet');
  });
  it('tanpa jaringan listrik/air, benda tidak menawarkan aksinya', () => {
    const on = make(), off = make(7, smallHouse(false));
    const acts = (m: typeof on, id: Id) => m.sim.actionsFor(m.store.doc.items[id]).map((a) => a.action);
    expect(acts(on, 'shower')).toEqual(['shower']); expect(acts(off, 'shower')).toEqual([]);
    expect(acts(on, 'sofa').sort()).toEqual(['nap', 'sit', 'watch_tv']); expect(acts(off, 'sofa').sort()).toEqual(['nap', 'sit']);
    run(off.sim, 1); expect(off.sim.state.utilities).toMatchObject({ waterOn: false, wattsUsed: 0 });   // meteran ada, tetapi tidak ada yang tersambung
  });
  it('mengobrol melibatkan kedua orang dan mengubah hubungan', () => {
    const { sim } = make(); manual(sim); run(sim, 2);
    const v = sim.state.relationships[0].value;
    sim.enqueue(A, { action: 'chat', item: null, point: null, target: B, auto: false, label: 'Mengobrol' }); run(sim, 4);
    const [a, b] = [sim.state.characters[A], sim.state.characters[B]];
    expect(a.mode).toBe('use'); expect(b.current?.action).toBe('chat');
    expect(Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2])).toBeCloseTo(0.95);
    run(sim, 40);
    expect(a.current).toBeNull(); expect(b.current).toBeNull();
    expect(sim.state.relationships[0].value).not.toBe(v);
  });
});

describe('kerja dan uang', () => {
  it('kerja luar: pergi, pulang di depan lahan, gaji penuh', () => {
    const { sim } = make(); run(sim, 1440 + 9 * 60 - 360);                      // Senin 09.00
    const c = sim.state.characters[A];
    expect(c.mode).toBe('away'); expect(c.level).toBeNull(); expect(c.pos[2]).toBeGreaterThan(12);
    run(sim, 7 * 60 + 2);
    expect(c.mode).not.toBe('away');
    expect(sim.state.ledger.filter((l) => l.category === 'gaji' && l.label.includes('Bagas')).reduce((s, l) => s + l.amount, 0)).toBeGreaterThanOrEqual(205_000);
  });
  it('spend menolak bila kurang atau nilainya tidak sah', () => {
    const { sim } = make(), m = sim.state.money;
    for (const n of [m + 1, -5, NaN, Infinity]) expect(sim.spend(n, 'x', 'y')).toBe(false);
    expect(sim.state.money).toBe(m); expect(sim.state.ledger).toHaveLength(0);
    expect(sim.spend(1000, 'x', 'y')).toBe(true); expect(sim.state.money).toBe(m - 1000);
    expect(sim.state.ledger[0]).toMatchObject({ amount: -1000, label: 'x', category: 'y', day: 1 });
  });
  it('tagihan menunggak mematikan listrik; membayar menyalakannya lagi', () => {
    const { sim } = make(); for (const c of [A, B]) sim.setJob(c, null);
    sim.state.money = 50_000;
    sim.state.bills.push({ id: 'listrik-0', label: 'Listrik', amount: 90_000, dueDay: 1 }, { id: 'air-0', label: 'Air', amount: 60_000, dueDay: 1 });
    run(sim, 2 * 1440);
    expect(sim.state.utilities.powerOn).toBe(true);                            // hari 3: baru denda
    run(sim, 1440);
    expect(sim.state.utilities.powerOn).toBe(false); expect(sim.state.utilities.waterOn).toBe(false);
    const bill = sim.state.bills.find((b) => b.id.startsWith('listrik'))!;
    sim.state.money = 0;
    expect(sim.payBill(bill.id)).toBe(false);
    sim.earn(5_000_000, 'Hadiah', 'lain');
    for (const b of [...sim.state.bills]) expect(sim.payBill(b.id)).toBe(true);
    expect(sim.state.utilities.powerOn).toBe(true); expect(sim.state.bills).toHaveLength(0);
  }, 20_000);
});

describe('dengan navigasi sungguhan', () => {
  it('dua hari berjalan lewat pintu tanpa keluhan jalan terhalang', () => {
    const { sim, store } = make(2), nav = createNav(store, lib), st = new Map<Id, 'arrived' | 'blocked'>();
    const here = (id: Id): Goal => ({ pos: sim.state.characters[id].pos, level: sim.state.characters[id].level });
    let walks = 0;
    sim.setMover({
      goTo(id, g) {
        const p = nav.findPath(here(id), g);
        walks++; st.set(id, p ? 'arrived' : 'blocked');
        if (p) { const c = sim.state.characters[id]; c.pos = [...(p.at(-1) ?? g.pos)]; c.level = g.level; }
      },
      status: (id) => st.get(id) ?? 'arrived', reachable: (id, g) => nav.reachable(here(id), g), stop() {},
    });
    const used = new Set<string>();
    run(sim, 2 * 1440, () => { for (const c of Object.values(sim.state.characters)) if (c.mode === 'use' && c.current?.item) used.add(c.current.item); });
    expect(walks).toBeGreaterThan(20);
    for (const id of ['ranjang', 'shower', 'kloset', 'kompor', 'mejakerja']) expect(used.has(id), id).toBe(true);
    expect(sim.state.notifications.filter((n) => /terhalang|dijangkau/.test(n.text))).toEqual([]);
    expect(sim.state.ledger.some((l) => l.label.includes('Bagas') && l.category === 'gaji')).toBe(true);
  });
});
