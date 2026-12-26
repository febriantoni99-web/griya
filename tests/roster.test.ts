import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CharacterAnimator } from '../src/characters/animator';
import { gearFor, onDuty, WEARABLE_SLOTS, Wearer, type MountTable } from '../src/characters/wearables';
import { careerOf } from '../src/city/careers';
import { BODY_AGES, figureOf, ROSTER } from '../src/city/roster';
import { FIELDS } from '../src/city/types';
import type { AssetMeta, CharacterState, Goal, QueuedAction } from '../src/contracts';
import { AWAY } from '../src/simulation/ai';
import { TRAITS } from '../src/simulation/needs';
import { NEIGHBORS, maybeVisit, personName } from '../src/simulation/social';
import { newMemory, type World } from '../src/simulation/world';
import { hatOf, portraitSvg } from '../src/ui/people';

const meta = (id: string) => JSON.parse(readFileSync(`assets/metadata/character/${id}.json`, 'utf8')) as AssetMeta;
const styles = Object.fromEntries(Object.keys(BODY_AGES).map((id) => [id, meta(id).rig!.styles!]));
const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

describe('tokoh', () => {
  test('120 tokoh dengan id, nama, dan bio unik', () => {
    expect(ROSTER.length).toBe(120);
    for (const k of ['id', 'name', 'bio'] as const) expect(dupes(ROSTER.map((f) => f[k])), k).toEqual([]);
    for (const f of ROSTER) {
      expect(figureOf(f.id)).toBe(f);
      expect(f.id).toMatch(/^tokoh_[a-z_]*[a-z]$/);
      expect(NEIGHBORS.some((n) => n.id === f.id || n.name === f.name), f.id).toBe(false);
      expect(f.bio.endsWith('.') && f.bio.length > 30 && f.bio.length < 140, f.id).toBe(true);
    }
  });

  test('120 kombinasi rupa unik, tanpa menghitung aksesori', () => {
    expect(dupes(ROSTER.map((f) => [f.asset, f.look.hair, f.look.top, f.look.bottom, f.look.topColor, f.look.bottomColor].join()))).toEqual([]);
  });

  test('gaya tersedia pada badannya, warna sah, dan paduannya aman', () => {
    for (const { id, asset, female, look } of ROSTER) {
      const s = styles[asset];
      expect(s, id).toBeDefined();
      expect(s.hair, id).toContain(look.hair); expect(s.top, id).toContain(look.top); expect(s.bottom, id).toContain(look.bottom);
      for (const c of [look.skin, look.hairColor, look.topColor, look.bottomColor]) expect(c, id).toMatch(/^#[0-9a-f]{6}$/);
      expect(asset.endsWith('wanita'), id).toBe(female);
      // docs/agents/karakter.md: pakaian yang hanya boleh dipasangkan dengan bawahan tertentu
      if (look.top === 'daster') expect(look.bottom, id).toBe('celana_pendek');
      else if (female) expect(look.bottom, id).not.toBe('celana_pendek');
      if (look.top === 'seragam_sd') expect(look.bottom, id).toMatch(/_sd$/);
    }
  });

  test('umur cocok dengan badan dan pendidikan pekerjaannya', () => {
    for (const f of ROSTER) {
      const [min, max] = BODY_AGES[f.asset], career = careerOf(f.career);
      expect(f.age >= min && f.age <= max, f.id).toBe(true);
      if (f.career) { expect(career, `${f.id}: ${f.career}`).toBeDefined(); expect(f.age, f.id).toBeGreaterThanOrEqual(career!.edu === 3 ? 22 : 18); }
    }
    for (const id of FIELDS) expect(ROSTER.some((f) => careerOf(f.career)?.field === id), id).toBe(true);
  });

  test('sifat dikenal dan aksesori sah', () => {
    for (const f of ROSTER) {
      expect(f.traits.length >= 2 && f.traits.length <= 3 && f.traits.every((t) => t in TRAITS || t === 'Bijak' || t === 'Penyabar'), f.id).toBe(true);
      const slots = f.wearables.map((w) => WEARABLE_SLOTS[w]);
      expect(slots, f.id).not.toContain(undefined);
      expect(new Set(slots).size, f.id).toBe(slots.length);
    }
  });
});

describe('tamu', () => {
  const front: Goal = { pos: [5, 0, 20], level: null };
  const world = (seed: number, who: Partial<CharacterState> = {}): World => {
    const host = { id: 'warga_1', name: 'Bagas', mode: 'idle', traits: [], pos: [0, 0, 0], ...who } as unknown as CharacterState;
    let n = 0;
    return {
      state: { minutes: 17 * 60, characters: { [host.id]: host }, relationships: [], weather: { kind: 'cerah' } }, mem: newMemory(seed),
      mover: { reachable: () => true }, notify: () => {}, rand: () => (n++ ? ((seed * 7919) % 1000) / 1000 : 0),
    } as unknown as World;
  };
  const visits = (who?: Partial<CharacterState>) => Array.from({ length: 1000 }, (_, i) => { const w = world(i, who), c = maybeVisit(w, front); return { w, c: c! }; });

  test('tetangga lama tetap datang dan sebagian tokoh kota ikut bertamu', () => {
    const all = visits(), ids = new Set(all.map((v) => v.c.id));
    for (const n of NEIGHBORS) expect(ids).toContain(n.id);
    expect([...ids].filter((id) => id.startsWith('tokoh_')).length).toBeGreaterThan(80);
    const { w, c } = all.find((v) => v.c.id.startsWith('tokoh_'))!;
    expect(c.traits).toContain('Tamu');
    delete w.state.characters[c.id];
    expect(personName(w, c.id)).toBe(figureOf(c.id)!.name);
    expect(personName(w, 'entah')).toBe('Seseorang');
  });
  test('tokoh yang diperankan pemain tidak bertamu ke rumahnya sendiri', () => {
    const f = ROSTER[0];
    expect(visits().some((v) => v.c.name === f.name)).toBe(true);
    expect(visits({ name: f.name }).some((v) => v.c.name === f.name)).toBe(false);
  });
});

describe('aksesori', () => {
  const act = (action: string, point: string | null): QueuedAction => ({ id: 'a', action, item: null, point, auto: true, label: '' }) as QueuedAction;
  const person = (p: Partial<CharacterState>): CharacterState => ({ id: 'warga_1', name: 'Bagas', asset: 'warga_dewasa_pria', job: 'polisi_patroli', mode: 'idle', level: null, current: null, ...p }) as CharacterState;

  test('perlengkapan kerja dipakai saat berangkat sampai masuk rumah', () => {
    const go = person({ mode: 'walk', level: 'l0', current: act('work', AWAY) });
    expect(onDuty(false, go)).toBe(true);
    expect(gearFor(go, true)).toEqual(['topi_polisi', 'lencana']);
    expect(onDuty(true, person({ mode: 'away', current: act('work', AWAY) }))).toBe(true);
    expect(onDuty(true, person({}))).toBe(true);
    expect(onDuty(true, person({ level: 'l0' }))).toBe(false);
    expect(onDuty(false, person({}))).toBe(false);
    expect(onDuty(true, person({ mode: 'use', current: act('garden', 'p') }))).toBe(false);
    expect(gearFor(person({}), false)).toEqual([]);
  });
  test('milik tokoh dipakai juga oleh pemeran utamanya; topi dan tas ditinggal di pintu', () => {
    const f = ROSTER.find((x) => x.wearables.includes('kacamata') && x.wearables.includes('laptop'))!;
    const c = person({ name: f.name, asset: f.asset, job: null });
    expect(gearFor(c, false)).toEqual(f.wearables);
    expect(gearFor({ ...c, level: 'l0' }, false)).toEqual(['kacamata']);
    expect(gearFor({ ...c, level: 'l0', mode: 'use', current: act('sleep', 'p') }, false)).toEqual([]);
  });

  const M = { bone: 'head', pos: [0, 0.1, 0], quat: [0, 0, 0, 1], scale: 1.1 } as MountTable[string]['kepala'];
  const shared = new THREE.MeshStandardMaterial(), made: string[] = [];
  const lib = {
    asset: (id: string) => (WEARABLE_SLOTS[id] ? ({ id, category: WEARABLE_SLOTS[id] } as AssetMeta) : undefined),
    async instantiate(id: string) {
      made.push(id);
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(), shared);
      m.castShadow = true;
      g.name = id; g.add(m);
      if (id === 'topi_koki') g.userData.placeholder = true;
      return g;
    },
  };
  const animator = () => {
    const scene = new THREE.Group(), head = new THREE.Bone();
    head.name = 'head';
    scene.add(head, ...['HAIR_peci', 'HAIR_pendek', 'HAIR_belah_samping'].map((n) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'C_hair' })); m.name = n; return m; }));
    return new CharacterAnimator({ scene, animations: [] }, { dims: [0.4, 1.7, 0.3] } as unknown as AssetMeta,
      { skin: '#a06c48', hair: 'peci', hairColor: '#111111', top: 'kaos', bottom: 'sarung', topColor: '#ffffff', bottomColor: '#223344' });
  };
  const seen = (a: CharacterAnimator) => ['HAIR_peci', 'HAIR_pendek'].map((n) => a.root.getObjectByName(n)!.visible);

  test('topi menempel di tulang kepala, peci disembunyikan, material tetap dipakai bersama', async () => {
    const a = animator(), w = new Wearer(lib, 'warga_x', a, async () => ({ warga_x: { kepala: M } }));
    expect(seen(a)).toEqual([true, false]);
    await w.set(['helm_proyek', 'topi_polisi', 'palu', 'tidak_ada']);
    const hat = a.root.getObjectByName('helm_proyek')!;
    expect(hat.parent!.name).toBe('head');
    expect(hat.scale.x).toBeCloseTo(1.1);
    expect((hat.children[0] as THREE.Mesh).material).toBe(shared);
    expect(hat.children[0].castShadow).toBe(false);
    expect(a.root.getObjectByName('topi_polisi')).toBeUndefined();
    expect(made).not.toContain('palu');                    // tidak punya titik pasang
    expect(seen(a)).toEqual([false, true]);
    await w.set([]);
    expect(a.root.getObjectByName('helm_proyek')).toBeUndefined();
    expect(seen(a)).toEqual([true, false]);
    await w.set(['helm_proyek']);
    expect(made.filter((id) => id === 'helm_proyek').length).toBe(1);
  });
  test('tanpa titik pasang atau dengan aset gagal dimuat tidak terjadi apa-apa; permintaan terakhir yang berlaku', async () => {
    const a = animator(), none = new Wearer(lib, 'warga_x', a, async () => ({}));
    await none.set(['helm_proyek']);
    expect(seen(a)).toEqual([true, false]);
    const w = new Wearer(lib, 'warga_x', a, async () => ({ warga_x: { kepala: M } }));
    await w.set(['topi_koki']);
    expect(a.root.getObjectByName('topi_koki')).toBeUndefined();
    await Promise.all([w.set(['topi_polisi']), w.set([])]);
    expect(a.root.getObjectByName('topi_polisi')).toBeUndefined();
    expect(seen(a)).toEqual([true, false]);
  });
});

test('potret membedakan hijab, peci, kuncir, dan topi kerja', () => {
  const look = { skin: '#a06c48', hair: 'pendek', hairColor: '#111111', top: 'kaos', bottom: 'sarung', topColor: '#ffffff', bottomColor: '#223344' };
  const draw = (hair: string, job: string | null = null) => portraitSvg({ name: 'A', look: { ...look, hair }, job });
  const kinds = ['pendek', 'hijab', 'peci', 'kuncir_dua', 'ekor_kuda', 'sanggul', 'sebahu'].map((h) => draw(h));
  expect(new Set(kinds).size).toBe(kinds.length);
  expect(hatOf({ name: 'A', look, job: 'polisi_patroli' })).toBe('topi_polisi');
  expect(hatOf({ name: 'A', look, job: 'teller_bank' })).toBeUndefined();
  expect(draw('peci', 'polisi_patroli')).toBe(draw('pendek', 'polisi_patroli'));
  expect(portraitSvg({ name: 'A', look: { ...look, skin: '"><script>' } })).not.toContain('script');
});
