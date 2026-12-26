import { describe, expect, it } from 'vitest';
import type { SaveFile } from '../src/contracts';
import { SaveError, createSaveStore, memoryAdapter, parseSave } from '../src/simulation/save';
import { createSim } from '../src/simulation/sim';
import { lib } from './fixtures';
import { smallHouse } from './sim-house';

const store = smallHouse(), sim = createSim({ store, assets: lib, seed: 3 });
for (let i = 0; i < 900; i++) sim.tick(1);
const save = (p: Partial<SaveFile> = {}): SaveFile =>
  structuredClone({ format: 'griya-save', schema: 1, id: 'a', name: 'Rumah', savedAt: '2026-01-02T03:04:05.000Z', house: store.serialize(), sim: sim.serialize(), ...p });
type Loose = Record<string, any>; // eslint-disable-line
const broken = (fn: (f: Loose) => void) => { const f = save() as Loose; fn(f); return () => parseSave(JSON.stringify(f)); };

describe('parseSave', () => {
  it('berkas sah kembali utuh', () => expect(parseSave(JSON.stringify(save()))).toEqual(JSON.parse(JSON.stringify(save()))));
  it('menolak yang rusak dengan pesan Indonesia dan lokasinya', () => {
    expect(() => parseSave('{oops')).toThrow(/bukan JSON/);
    for (const v of ['null', '[]', '{}', '"x"', '{"format":"lain"}']) expect(() => parseSave(v)).toThrow(/bukan simpanan Griya/);
    expect(broken((f) => { f.schema = 99; })).toThrow(/lebih baru/);
    expect(broken((f) => { f.house.walls.utara.a = [1]; })).toThrow(/rumah\.walls\.utara\.a/);
    expect(broken((f) => { f.house.walls.utara.height = 'x'; })).toThrow(SaveError);
    expect(broken((f) => { f.house.items.sofa.id = 'lain'; })).toThrow(/id yang tidak cocok/);
    expect(broken((f) => { f.house.levels = {}; })).toThrow(/levels/);
    expect(broken((f) => { f.sim.money = null; })).toThrow(/simulasi\.money/);
    expect(broken((f) => { f.sim.characters.warga_1.needs.lapar = 5000; })).toThrow(/lapar/);
    expect(broken((f) => { f.sim.characters.warga_1.look.skin = 'red;background:url(x)'; })).toThrow(/skin/);
    expect(broken((f) => { delete f.sim.weather; })).toThrow(/weather/);
  });
  it('kunci berbahaya ditolak, kunci asing dan gambar mini palsu dibuang', () => {
    const text = JSON.stringify(save()).replace('"items":{', '"items":{"__proto__":{"id":"__proto__"},');
    expect(() => parseSave(text)).toThrow(/tidak diizinkan/);
    const f = save({ thumbnail: 'javascript:alert(1)' }) as Loose;
    f.jahat = 1; f.house.items.sofa.jahat = 1;
    const p = parseSave(f) as Loose;
    expect(p.thumbnail).toBeUndefined(); expect(p.jahat).toBeUndefined(); expect(p.house.items.sofa.jahat).toBeUndefined();
  });
  it('rujukan menggantung dibuang beruntun', () => {
    const f = save() as Loose;
    delete f.house.walls.utara; delete f.house.items.rak;
    const h = parseSave(f).house;
    expect(h.items.shower).toBeUndefined(); expect(h.items.tv).toBeUndefined();
    expect(Object.values(h.utilities).some((u) => u.to === 'shower' || u.to === 'tv')).toBe(false);
  });
  it('memigrasi simpanan versi 0 dan bisa langsung dimainkan', () => {
    const f = save() as Loose;
    delete f.schema; delete f.house.schema; delete f.house.beams; delete f.house.utilities;
    for (const k of ['schema', 'relationships', 'bills', 'notifications', 'utilities', 'house', 'internal']) delete f.sim[k];
    const p = parseSave(f);
    expect(p.schema).toBe(1); expect(p.house.beams).toEqual({}); expect(p.sim.bills).toEqual([]);
    const s = createSim({ store: smallHouse(), assets: lib, seed: 1 });
    s.load(p.sim);
    for (let i = 0; i < 300; i++) s.tick(1);
    expect(s.state.minutes).toBe(p.sim.minutes + 300);
  });
});

describe('createSaveStore (adaptor memori)', () => {
  it('simpan, daftar terbaru dulu, timpa, ambil salinan, hapus', async () => {
    const s = createSaveStore(memoryAdapter());
    await s.put(save()); await s.put(save({ id: 'b', name: 'Baru', savedAt: '2026-05-01T00:00:00.000Z' }));
    expect((await s.list()).map((x) => x.id)).toEqual(['b', 'a']);
    expect(Object.keys((await s.list())[0]).sort()).toEqual(['id', 'name', 'savedAt']);
    await s.put(save({ name: 'Ganti' }));
    const got = (await s.get('a'))!;
    expect(got.name).toBe('Ganti');
    got.sim.money = -1;
    expect((await s.get('a'))!.sim.money).toBe(sim.state.money);
    await s.remove('a');
    expect(await s.get('a')).toBeUndefined(); expect(await s.list()).toHaveLength(1);
  });
  it('gagal menulis tidak merusak simpanan lama', async () => {
    const mem = memoryAdapter(), s = createSaveStore(mem);
    await s.put(save());
    const failing = createSaveStore({ ...mem, write: async () => { throw new SaveError('penuh'); } });
    await expect(failing.put(save({ name: 'X' }))).rejects.toThrow('penuh');
    expect((await s.get('a'))!.name).toBe('Rumah');
  });
});
