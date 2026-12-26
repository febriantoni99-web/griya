import { describe, expect, it } from 'vitest';
import { KINDS, type HouseDoc, type Kind } from '../src/contracts';
import { BlueprintError, duplicateHouse, extractFragment, insertFragment, parseBlueprint, toBlueprint, type Ref } from '../src/building/blueprint';
import { closestOnWall, dist, openingTransform, rotY, stairLayout } from '../src/building/geometry';
import { HouseStore, emptyDoc } from '../src/building/store';
import { TEMPLATES } from '../src/building/templates';

const house = (id: string): HouseDoc => TEMPLATES.find((t) => t.id === id)!.build();
const blank = () => new HouseStore(emptyDoc({ id: 't', name: 't', width: 30, depth: 40, price: 0 }));
const all = (d: HouseDoc): Ref[] => KINDS.flatMap((kind) => Object.keys(d[kind]).map((id) => ({ kind, id })));
const count = (d: HouseDoc, k: Kind) => Object.keys(d[k]).length;

/** Semua referensi menunjuk entitas yang ada; dilempar sebagai BlueprintError bila tidak. */
const intact = (d: HouseDoc) => expect(() => parseBlueprint(JSON.stringify(toBlueprint(d)))).not.toThrow();

describe('extractFragment', () => {
  it('dinding membawa bukaan dan benda dindingnya; meja membawa benda di atasnya', () => {
    const d = house('rumah_awal'), rack = Object.values(d.items).find((i) => i.asset === 'rak_tv_oak')!, m = Object.values(d.items).find((i) => i.asset === 'wastafel_dinding')!;
    const f = extractFragment(d, [{ kind: 'items', id: rack.id }, { kind: 'walls', id: m.wall! }]);
    expect(f.parts.items!.map((i) => i.asset).sort()).toEqual(expect.arrayContaining(['rak_tv_oak', 'tv_layar_43', 'wastafel_dinding']));
    expect(f.parts.openings!.every((o) => o.wall === m.wall)).toBe(true);
    expect(f.parts.levels!.map((l) => l.id)).toEqual(['L0']);
    expect(f.parts.utilities).toBeUndefined();               // sumbernya (meteran, tandon) tidak ikut dipilih
  });
  it('memilih lantai menyalin semua isinya, dan tidak berbagi objek dengan dokumen asal', () => {
    const d = house('rumah_awal'), f = extractFragment(d, [{ kind: 'levels', id: 'L0' }]);
    for (const k of KINDS) expect(f.parts[k]?.length ?? 0).toBe(count(d, k));
    f.parts.walls![0].a[0] = 99;
    expect(Object.values(d.walls).some((w) => w.a[0] === 99)).toBe(false);
  });
});

describe('insertFragment', () => {
  it.each(['rumah_awal', 'rumah_sempit', 'rumah_tingkat'])('%s utuh ditempel di lahan kosong: jumlah sama, semua id baru, referensi terpetakan', (id) => {
    const d = house(id), s = blank(), f = extractFragment(d, all(d));
    let ids!: ReadonlyMap<string, string>;
    s.transact('tempel', (tx) => { ids = insertFragment(tx, f, [15, 0.3 + f.origin[1] - 0.3, 20]).ids; });
    for (const k of KINDS) if (k !== 'levels') expect(count(s.doc, k)).toBe(count(d, k));
    expect(Object.keys(s.doc.levels).length).toBeGreaterThanOrEqual(count(d, 'levels'));
    for (const k of ['walls', 'items', 'openings'] as const) for (const old of Object.keys(d[k])) expect(s.doc[k][old]).toBeUndefined();
    for (const i of Object.values(d.items)) {
      const n = s.doc.items[ids.get(i.id)!];
      expect(n.wall).toBe(i.wall && ids.get(i.wall)); expect(n.parent).toBe(i.parent && ids.get(i.parent));
    }
    for (const u of Object.values(d.utilities)) { const n = s.doc.utilities[ids.get(u.id)!]; expect([n.from, n.to]).toEqual([ids.get(u.from!), ids.get(u.to!)]); }
    for (const t of Object.values(d.stairs)) {
      const n = s.doc.stairs[ids.get(t.id)!], rise = (x: HouseDoc, k: typeof t) => x.levels[k.to].elevation - x.levels[k.level].elevation;
      expect(rise(s.doc, n)).toBeCloseTo(rise(d, t));
    }
    intact(s.doc);
    s.undo();
    expect(KINDS.filter((k) => k !== 'levels').every((k) => count(s.doc, k) === 0)).toBe(true);
    expect(Object.keys(s.doc.levels)).toEqual(['L0']);
  });

  it('rotasi 90 derajat menjaga bentuk: benda dinding tetap di dinding, pintu, dan tangga ikut berputar', () => {
    const d = house('rumah_sempit'), s = blank(), f = extractFragment(d, all(d)), rot = Math.PI / 2, at: [number, number, number] = [15, 0.3, 20];
    let ids!: ReadonlyMap<string, string>;
    s.transact('tempel', (tx) => { ids = insertFragment(tx, f, at, rot).ids; });
    const move = (p: [number, number]) => { const [x, z] = rotY([p[0] - f.origin[0], p[1] - f.origin[2]], rot); return [x + at[0], z + at[2]] as [number, number]; };
    for (const i of Object.values(s.doc.items)) if (i.wall) { const w = s.doc.walls[i.wall]; expect(closestOnWall(w, [i.pos[0], i.pos[2]]).dist).toBeCloseTo(w.thickness / 2, 5); }
    for (const o of Object.values(d.openings)) {
      const a = openingTransform(d.walls[o.wall], o), n = s.doc.openings[ids.get(o.id)!], b = openingTransform(s.doc.walls[n.wall], n);
      expect(dist(b.pos, move(a.pos))).toBeLessThan(1e-6);
      expect(Math.cos(b.rot - a.rot - rot)).toBeCloseTo(1, 6);
    }
    for (const t of Object.values(d.stairs)) {
      const n = s.doc.stairs[ids.get(t.id)!], top = (x: HouseDoc, k: typeof t) => stairLayout(k, x.levels[k.level], x.levels[k.to]).top.pos;
      expect(dist(top(s.doc, n), move(top(d, t)))).toBeLessThan(1e-6);
    }
    // arah nok ikut berputar bersama tapaknya
    const shed = Object.values(d.roofs).find((r) => r.type === 'shed')!, r2 = s.doc.roofs[ids.get(shed.id)!];
    const was = rotY([Math.cos(shed.ridge), Math.sin(shed.ridge)], rot);
    expect([Math.cos(r2.ridge), Math.sin(r2.ridge)].map((v) => +v.toFixed(6) + 0)).toEqual(was.map((v) => +v.toFixed(6) + 0));
  });

  it('menempel ke lantai pilihan, dan bukaan tanpa dinding dilaporkan bukan ditempel rusak', () => {
    const d = house('rumah_sempit'), s = new HouseStore(d), sofa = Object.values(d.items).find((i) => i.asset === 'sofa_minimalis_2')!, f = extractFragment(d, [{ kind: 'items', id: sofa.id }]);
    const o = Object.values(d.openings)[0], n = count(d, 'openings');
    s.transact('tempel', (tx) => {
      const r = insertFragment(tx, f, [1.6, 0, 9], 0, 'L1');
      expect(r.refs).toHaveLength(1); expect(s.doc.items[r.refs[0].id].level).toBe('L1');
      expect(insertFragment(tx, { ...f, parts: { openings: [o] } }, [0, 0, 0]).dropped).toEqual([{ kind: 'openings', id: o.id }]);
    });
    expect(count(s.doc, 'openings')).toBe(n);
  });
});

it('duplicateHouse lepas dari aslinya', () => {
  const d = house('rumah_awal'), c = duplicateHouse(d);
  expect({ ...c, name: d.name }).toEqual(d); expect(c.name).not.toBe(d.name); expect(c.walls).not.toBe(d.walls);
});

describe('parseBlueprint', () => {
  const file = () => JSON.parse(JSON.stringify(toBlueprint(house('rumah_awal')))) as { house: Record<string, Record<string, Record<string, unknown>>>; [k: string]: unknown };
  const first = (f: ReturnType<typeof file>, k: string) => Object.values(f.house[k])[0];

  it.each(TEMPLATES.map((t) => t.id))('%s: tulis lalu baca menghasilkan rumah yang sama', (id) => {
    const d = house(id);
    expect(parseBlueprint(JSON.stringify(toBlueprint(d))).house).toEqual(d);
  });

  const broken: [string, (f: ReturnType<typeof file>) => void, RegExp][] = [
    ['format asing', (f) => { f.format = 'lain'; }, /bukan blueprint Griya/],
    ['berkas simpanan', (f) => { f.format = 'griya-save'; }, /simpanan/],
    ['versi lain', (f) => { f.schema = 2; }, /versi/],
    ['koordinat teks', (f) => { first(f, 'walls').a = ['0', 1]; }, /walls\..*seharusnya angka/],
    ['angka tak hingga', (f) => { first(f, 'walls').thickness = 1e999; }, /walls\..*thickness/],
    ['koordinat ekstrem', (f) => { first(f, 'items').pos = [1e9, 0, 0]; }, /di luar batas/],
    ['poligon dua titik', (f) => { first(f, 'slabs').polygon = [[0, 0], [1, 1]]; }, /polygon/],
    ['dinding bukaan hilang', (f) => { first(f, 'openings').wall = 'tidak_ada'; }, /merujuk walls\/tidak_ada/],
    ['lantai hilang', (f) => { first(f, 'items').level = 'L9'; }, /merujuk levels\/L9/],
    ['tanpa lantai', (f) => { f.house.levels = {}; }, /lantai/],
    ['jenis tidak dikenal', (f) => { first(f, 'roofs').type = 'kubah'; }, /salah satu dari/],
    ['id tidak cocok kunci', (f) => { first(f, 'walls').id = 'lain'; }, /kunci/],
    ['id berisi markup', (f) => { first(f, 'items').asset = '"><img src=x>'; }, /id tidak sah/],
    ['tabel berupa daftar', (f) => { (f.house as Record<string, unknown>).walls = []; }, /seharusnya objek/],
    ['induk melingkar', (f) => { const [a, b] = Object.values(f.house.items); a.parent = b.id; b.parent = a.id; }, /melingkar/],
  ];
  it.each(broken)('menolak %s dengan pesan jelas', (_n, spoil, msg) => {
    const f = file(); spoil(f);
    const read = () => parseBlueprint(f);
    expect(read).toThrow(BlueprintError); expect(read).toThrow(msg);
  });
  it('menolak bukan JSON dan kunci prototipe, membuang kolom asing', () => {
    expect(() => parseBlueprint('{rusak')).toThrow(/bukan JSON/);
    expect(() => parseBlueprint('null')).toThrow(BlueprintError);
    const text = JSON.stringify(file()).replace('"walls":{', '"walls":{"__proto__":{"id":"__proto__"},');
    expect(() => parseBlueprint(text)).toThrow(/id tidak sah/);
    const f = file(); first(f, 'items').onclick = 'jahat()'; f.house.extra = {};
    const h = parseBlueprint(f).house as unknown as Record<string, unknown>;
    expect(JSON.stringify(h)).not.toContain('jahat'); expect(h.extra).toBeUndefined();
    expect(({} as Record<string, unknown>).id).toBeUndefined();
  });
  it('penyisipan markup pada nama dibersihkan dari karakter kendali dan dibatasi panjangnya', () => {
    const f = file(); f.name = `Rumah\u202e\u0000 ${'x'.repeat(500)}`;
    const { name } = parseBlueprint(f);
    expect(name.length).toBeLessThanOrEqual(80); expect(name).toMatch(/^Rumah x+$/);
  });
});
