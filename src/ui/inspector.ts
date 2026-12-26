/** Panel Properti: formulir untuk objek terpilih. Setiap perubahan = satu transaksi store. */
import type { EntityMap, Id, Kind, Slab, Wall } from '../contracts';
import { area, wallLength } from '../building/geometry';
import type { MatUse } from './catalog';
import { materialField } from './catalog';
import type { Ctx, Dirty, Part } from './context';
import { btn, empty, fill, h, iconBtn, numField, row, section, seg, selectField, setText, switchField, type Child, type Control } from './dom';
import { mountInfo, moveItem, resizeWall, setLevelHeight, slideOnWall } from './edits';
import { cap, dimsText, meters, num, rupiah } from './format';

const KIND: Record<Kind, string> = {
  levels: 'Lantai', walls: 'Dinding', openings: 'Bukaan', slabs: 'Bidang', roofs: 'Atap', stairs: 'Tangga', railings: 'Pagar',
  columns: 'Kolom', beams: 'Balok', items: 'Benda', utilities: 'Jalur utilitas',
};
const SLAB: Record<Slab['kind'], [string, MatUse]> = {
  foundation: ['Fondasi', 'floor'], floor: ['Lantai', 'floor'], ceiling: ['Plafon', 'ceiling'], deck: ['Dek', 'floor'], path: ['Jalan setapak', 'ground'],
  lawn: ['Rumput', 'ground'], pool: ['Kolam', 'floor'], water: ['Air', 'ground'],
};
const WALL: Record<Wall['kind'], string> = { wall: 'Dinding', partition: 'Partisi', fence: 'Pagar' };
const RUN = { listrik: 'Listrik', air: 'Air bersih', drainase: 'Drainase', sanitasi: 'Sanitasi' };
const deg = (r: number): number => (((r * 180) / Math.PI) % 360 + 360) % 360;
const rad = (d: number): number => (d * Math.PI) / 180;

export function createInspector(ctx: Ctx): Part {
  const { game } = ctx, { store, build, assets } = game;
  const el = h('div', { class: 'inspector' });
  let syncs: (() => void)[] = [], shown = '';

  type Get<T> = () => T;
  const bind = <T>(c: Control<T>, get: Get<T>): HTMLElement => { syncs.push(() => c.set(get())); return c.el; };
  const text = (label: string, get: Get<string>) => { const r = row(label, get()), b = r.lastElementChild as HTMLElement; syncs.push(() => setText(b, get())); return r; };

  /** Pembuat isian untuk satu entitas; `cur()` selalu versi terbaru dari store. */
  function form<K extends Kind>(kind: K, id: Id) {
    const cur = () => store.get(kind, id)!, name = KIND[kind].toLowerCase();
    const patch = (p: Partial<EntityMap[K]>, what = 'Ubah') => ctx.edit(`${what} ${name}`, (tx) => tx.patch(kind, id, p));
    type NumKey = { [P in keyof EntityMap[K]]: EntityMap[K][P] extends number ? P : never }[keyof EntityMap[K]] & string;
    const n = (label: string, key: NumKey, o: { min?: number; max?: number; step?: number; unit?: string } = {}) =>
      bind(numField({ label, unit: 'm', step: 0.05, ...o, value: cur()[key] as number, oncommit: (v) => patch({ [key]: v } as Partial<EntityMap[K]>) }), () => cur()[key] as number);
    const angle = (label: string, key: NumKey) =>
      bind(numField({ label, unit: '°', step: 15, digits: 1, value: deg(cur()[key] as number), oncommit: (v) => patch({ [key]: rad(v) } as Partial<EntityMap[K]>, 'Putar') }), () => deg(cur()[key] as number));
    const mat = (label: string, key: keyof EntityMap[K] & string, use: MatUse) =>
      bind(materialField(ctx, label, use, cur()[key] as Id, (v) => patch({ [key]: v } as Partial<EntityMap[K]>, 'Material')), () => cur()[key] as Id);
    const flag = (label: string, key: keyof EntityMap[K] & string) =>
      bind(switchField(label, !!cur()[key], (v) => patch({ [key]: v } as Partial<EntityMap[K]>)), () => !!cur()[key]);
    const pick = <T extends string>(label: string, key: keyof EntityMap[K] & string, options: [T, string][]) =>
      bind(seg<T>({ label, value: cur()[key] as T, onpick: (v) => patch({ [key]: v } as Partial<EntityMap[K]>), options: options.map(([value, l]) => ({ value, label: l })) }), () => cur()[key] as T);
    return { cur, patch, n, angle, mat, flag, pick };
  }

  function title(name: string, sub: string, removable = true): HTMLElement {
    return h('div', { class: 'ent' }, h('div', {}, h('strong', { text: name }), h('small', { text: sub })),
      removable && iconBtn({ label: 'Gandakan', icon: 'duplicate', key: 'Ctrl+D', onclick: () => build.duplicate() }),
      removable && iconBtn({ label: 'Hapus', icon: 'trash', key: 'Del', onclick: () => build.remove() }));
  }

  function single(kind: Kind, id: Id): Child[] {
    switch (kind) {
      case 'walls': {
        const f = form('walls', id), w = f.cur();
        const len = numField({ label: 'Panjang', unit: 'm', step: 0.1, min: 0.2, max: 60, value: wallLength(w), oncommit: (v) => ctx.edit('Panjang dinding', (tx) => resizeWall(tx, id, v)) });
        return [title(WALL[w.kind], 'Sudut yang tersambung ikut menyesuaikan'),
          section('Ukuran', bind(len, () => wallLength(f.cur())), f.n('Tinggi', 'height', { min: 0.2, max: 12, step: 0.1 }), f.n('Tebal', 'thickness', { min: 0.05, max: 0.6, step: 0.01 }), f.n('Naik dari lantai', 'base', { min: 0, max: 6 }),
            bind(numField({ label: 'Lengkung', unit: '%', step: 5, digits: 0, min: -100, max: 100, value: w.bulge * 100, oncommit: (v) => f.patch({ bulge: v / 100 }) }), () => f.cur().bulge * 100)),
          section('Material', f.mat('Sisi A', 'matA', 'wall'), f.mat('Sisi B', 'matB', 'wall'),
            btn({ label: 'Tukar sisi A dan B', icon: 'mirror', class: 'wide', onclick: () => { const c = f.cur(); f.patch({ matA: c.matB, matB: c.matA }, 'Tukar sisi'); } })),
          section('Rincian', text('Luas satu sisi', () => `${num(wallLength(f.cur()) * f.cur().height)} m²`))];
      }
      case 'openings': {
        const f = form('openings', id), o = f.cur(), wall = () => store.get('walls', f.cur().wall);
        const list = assets.manifest.assets.filter((a) => a.placement === 'opening');
        return [title(o.asset ? assets.asset(o.asset)?.name ?? cap(o.asset) : 'Lubang kosong', o.asset ? 'Bukaan pada dinding' : 'Bukaan tanpa daun'),
          section('Jenis', bind(selectField('Isi bukaan', [{ value: '', label: 'Lubang kosong' }, ...list.map((a) => ({ value: a.id, label: a.name }))], o.asset ?? '', (v) => {
            const m = v ? assets.asset(v)?.opening : undefined;
            f.patch({ asset: v || null, ...(m ? { width: m.width, height: m.height, sill: m.sill } : {}) });
          }), () => f.cur().asset ?? '')),
          section('Ukuran dan letak', f.n('Lebar', 'width', { min: 0.3, max: 8 }), f.n('Tinggi', 'height', { min: 0.2, max: 6 }), f.n('Ambang', 'sill', { min: 0, max: 5 }), f.n('Jarak dari ujung', 'at', { min: 0.15, max: 60 }),
            text('Panjang dinding', () => { const w = wall(); return w ? meters(wallLength(w)) : '–'; })),
          section('Arah', f.flag('Buka ke sisi lain', 'flip'), f.flag('Engsel di kanan', 'mirror'))];
      }
      case 'slabs': {
        const f = form('slabs', id), s = f.cur(), [name, use] = SLAB[s.kind];
        return [title(name, 'Bidang datar'), section('Ukuran', text('Luas', () => `${num(area(f.cur().polygon) - f.cur().holes.reduce((t, p) => t + area(p), 0))} m²`), f.n('Tinggi muka', 'offset', { min: -5, max: 12 }), f.n('Tebal', 'thickness', { min: 0.01, max: 2, step: 0.01 })),
          section('Material', f.mat('Permukaan', 'mat', use), f.mat('Tepi', 'matSide', use))];
      }
      case 'roofs': {
        const f = form('roofs', id);
        return [title('Atap', 'Tapak mengikuti dinding'),
          section('Bentuk', f.pick('Bentuk atap', 'type', [['gable', 'Pelana'], ['hip', 'Limasan'], ['shed', 'Miring'], ['flat', 'Datar']]), f.n('Kemiringan', 'pitch', { unit: '°', step: 1, min: 0, max: 60 }), f.n('Teritisan', 'overhang', { min: 0, max: 2 }), f.angle('Arah nok', 'ridge'), f.n('Tinggi dasar', 'offset', { min: 0, max: 12 }), f.n('Tebal', 'thickness', { min: 0.03, max: 0.6, step: 0.01 })),
          section('Material', f.mat('Penutup', 'mat', 'roof'), f.mat('Bagian bawah', 'matUnder', 'ceiling'))];
      }
      case 'stairs': {
        const f = form('stairs', id), s = f.cur(), xz = (i: 0 | 1, label: string) => bind(numField({ label, unit: 'm', step: 0.05, value: f.cur().pos[i], oncommit: (v) => { const p = f.cur().pos; f.patch({ pos: i ? [p[0], v] : [v, p[1]] }, 'Geser'); } }), () => f.cur().pos[i]);
        return [title('Tangga', `Menuju ${store.get('levels', s.to)?.name ?? 'lantai atas'}`),
          section('Bentuk', f.pick('Bentuk tangga', 'type', [['straight', 'Lurus'], ['L', 'L'], ['U', 'U'], ['spiral', 'Spiral']]), f.n('Lebar', 'width', { min: 0.6, max: 3 }), f.n('Kedalaman injakan', 'run', { min: 0.22, max: 0.4, step: 0.01 }),
            bind(seg<number>({ label: 'Arah belok', value: s.turn, onpick: (v) => f.patch({ turn: v === 1 ? 1 : -1 }), options: [{ value: 1, label: 'Belok kiri' }, { value: -1, label: 'Belok kanan' }] }), () => f.cur().turn), f.flag('Tanpa papan tegak', 'open'), f.flag('Pegangan tangan', 'railing')),
          section('Posisi', xz(0, 'Kanan-kiri'), xz(1, 'Depan-belakang'), f.angle('Rotasi', 'rot')), section('Material', f.mat('Injakan', 'mat', 'floor'), f.mat('Sisi', 'matSide', 'wall'))];
      }
      case 'railings': {
        const f = form('railings', id);
        return [title('Pagar tangga', 'Pagar pengaman'), section('Bentuk', f.pick('Bahan pagar', 'style', [['besi', 'Besi'], ['kayu', 'Kayu'], ['kaca', 'Kaca']]), f.n('Tinggi', 'height', { min: 0.4, max: 2 })), section('Material', f.mat('Rangka', 'mat', 'furniture'))];
      }
      case 'columns': {
        const f = form('columns', id), size = (i: 0 | 1, label: string) => bind(numField({ label, unit: 'm', step: 0.05, min: 0.08, max: 2, value: f.cur().size[i], oncommit: (v) => { const s = f.cur().size; f.patch({ size: i ? [s[0], v] : [v, s[1]] }); } }), () => f.cur().size[i]);
        return [title('Kolom', 'Penopang struktur'), section('Ukuran', size(0, 'Lebar'), size(1, 'Dalam'), f.n('Tinggi', 'height', { min: 0.3, max: 12, step: 0.1 }), f.flag('Penampang bulat', 'round')), section('Material', f.mat('Permukaan', 'mat', 'wall'))];
      }
      case 'beams': {
        const f = form('beams', id);
        return [title('Balok', 'Struktur mendatar'), section('Ukuran', f.n('Lebar', 'width', { min: 0.05, max: 1 }), f.n('Tinggi balok', 'depth', { min: 0.05, max: 1.5 }), f.n('Tinggi muka atas', 'top', { min: 0.3, max: 12 })), section('Material', f.mat('Permukaan', 'mat', 'wall'))];
      }
      case 'utilities': {
        const f = form('utilities', id), u = f.cur(), nameOf = (i: Id | null) => (i ? assets.asset(store.get('items', i)?.asset ?? '')?.name ?? 'Benda' : 'Belum tersambung');
        return [title(`Jalur ${RUN[u.kind].toLowerCase()}`, 'Jaringan rumah'), section('Sambungan', text('Dari', () => nameOf(f.cur().from)), text('Ke', () => nameOf(f.cur().to)),
          text('Panjang', () => { const p = f.cur().path; return meters(p.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - p[i][0], q[1] - p[i][1], q[2] - p[i][2]), 0)); }))];
      }
      case 'items': return item(id);
      default: return level(id);
    }
  }

  function item(id: Id): Child[] {
    const f = form('items', id), it = f.cur(), m = assets.asset(it.asset), wall = it.wall ? store.get('walls', it.wall) : undefined;
    const axis = (i: 0 | 1 | 2, label: string, min = -100) => bind(numField({ label, unit: 'm', step: 0.05, min, value: it.pos[i], oncommit: (v) => ctx.edit('Geser benda', (tx) => { const c = f.cur(), pos: typeof c.pos = [...c.pos]; pos[i] = v; moveItem(tx, c, { pos }); }) }), () => f.cur().pos[i]);
    const place = wall
      ? [bind(numField({ label: 'Jarak dari ujung', unit: 'm', step: 0.05, min: 0, value: mountInfo(wall, it).s, oncommit: (v) => ctx.edit('Geser benda', (tx) => { const w = store.get('walls', wall.id)!, c = f.cur(); slideOnWall(tx, w, c, v, mountInfo(w, c).side); }) }), () => { const w = store.get('walls', wall.id); return w ? mountInfo(w, f.cur()).s : 0; }), axis(1, 'Tinggi pasang', 0),
        btn({ label: 'Pindah ke sisi sebaliknya', icon: 'mirror', class: 'wide', onclick: () => ctx.edit('Pindah sisi', (tx) => { const w = store.get('walls', wall.id)!, c = f.cur(), i = mountInfo(w, c); slideOnWall(tx, w, c, i.s, i.side === 'A' ? 'B' : 'A'); }) })]
      : [axis(0, 'Kanan-kiri'), axis(2, 'Depan-belakang'), axis(1, 'Ketinggian', -5),
        bind(numField({ label: 'Rotasi', unit: '°', step: 15, digits: 1, value: deg(it.rot), oncommit: (v) => ctx.edit('Putar benda', (tx) => moveItem(tx, f.cur(), { rot: rad(v) })) }), () => deg(f.cur().rot)),
        h('div', { class: 'pair' }, btn({ label: '−45°', icon: 'undo', onclick: () => ctx.edit('Putar benda', (tx) => moveItem(tx, f.cur(), { rot: f.cur().rot - Math.PI / 4 })) }), btn({ label: '+45°', icon: 'redo', onclick: () => ctx.edit('Putar benda', (tx) => moveItem(tx, f.cur(), { rot: f.cur().rot + Math.PI / 4 })) }))];
    const slots = (m?.materials ?? []).map((slot) => bind(materialField(ctx, assets.materialMeta(slot)?.name ?? cap(slot), 'furniture', it.mats?.[slot] ?? slot, (v) => {
      const mats = { ...f.cur().mats };
      if (v === slot) delete mats[slot]; else mats[slot] = v;
      f.patch({ mats }, 'Material');
    }), () => f.cur().mats?.[slot] ?? slot));
    return [title(m?.name ?? cap(it.asset), m ? `${rupiah(m.price)}, ${dimsText(m.dims)}` : 'Aset tidak ada di katalog'),
      section('Posisi', ...place), slots.length > 0 && section('Material', ...slots, it.mats && Object.keys(it.mats).length > 0 && btn({ label: 'Kembalikan bahan asli', icon: 'undo', class: 'wide', onclick: () => f.patch({ mats: undefined }, 'Material') })),
      !!(m?.light || m?.utilities?.watts) && section('Daya', bind(switchField('Menyala', it.on !== false, (v) => f.patch({ on: v }, 'Saklar')), () => f.cur().on !== false), m?.utilities?.watts ? row('Pemakaian', `${m.utilities.watts} W`) : null)];
  }

  function level(id: Id): Child[] {
    const lv = store.get('levels', id);
    if (!lv) return [];
    const now = () => store.get('levels', id) ?? lv;
    const name = h('input', { type: 'text', class: 'text', maxlength: 30, 'aria-label': 'Nama lantai', onchange: () => { const v = name.value.trim(); if (v && v !== now().name) ctx.edit('Nama lantai', (tx) => tx.patch('levels', id, { name: v })); else name.value = now().name; } });
    name.value = lv.name;
    syncs.push(() => { if (document.activeElement !== name) name.value = now().name; });
    const roomArea = () => game.rooms().filter((r) => r.level === id);
    return [h('div', { class: 'ent' }, h('div', {}, h('strong', { text: store.doc.name }), h('small', { text: `Kavling ${num(store.doc.lot.width)} × ${num(store.doc.lot.depth)} m` }))),
      section('Lantai aktif', h('label', { class: 'field' }, h('span', { class: 'field-l', text: 'Nama' }), name),
        bind(numField({ label: 'Tinggi plafon', unit: 'm', step: 0.1, min: 1.8, max: 8, value: lv.height, oncommit: (v) => ctx.edit('Tinggi plafon', (tx) => setLevelHeight(tx, id, v)) }), () => now().height),
        text('Elevasi', () => meters(now().elevation)), text('Ruangan', () => String(roomArea().length)), text('Luas ruangan', () => `${num(roomArea().reduce((t, r) => t + r.area, 0), 1)} m²`)),
      store.all('levels').length > 1 && btn({ label: 'Hapus lantai ini', icon: 'trash', class: 'wide quiet', onclick: async () => {
        if (!await ctx.over.confirm(`Hapus ${now().name}?`, 'Semua dinding, atap, dan benda di lantai ini ikut terhapus. Kamu masih bisa mengurungkannya dengan Ctrl+Z.', 'Hapus lantai', true)) return;
        const other = store.levelsSorted().find((l) => l.id !== id)!;
        ctx.setLevel(other.id);
        ctx.edit('Hapus lantai', (tx) => tx.remove('levels', id));
      } }),
      h('p', { class: 'mute', text: 'Klik dinding, benda, atau lantai di dalam rumah untuk mengubah propertinya.' })];
  }

  function many(refs: readonly { kind: Kind; id: Id }[]): Child[] {
    const count = new Map<Kind, number>();
    let price = 0;
    for (const r of refs) { count.set(r.kind, (count.get(r.kind) ?? 0) + 1); if (r.kind === 'items') price += assets.asset(store.get('items', r.id)?.asset ?? '')?.price ?? 0; }
    return [title(`${refs.length} objek terpilih`, 'Perubahan berlaku untuk semuanya'), section('Isi', ...[...count].map(([k, n]) => row(KIND[k], String(n))), price > 0 && row('Harga benda', rupiah(price))),
      count.has('items') && h('div', { class: 'pair' }, btn({ label: 'Putar −45°', icon: 'undo', onclick: () => build.rotate(-45) }), btn({ label: 'Putar +45°', icon: 'redo', onclick: () => build.rotate(45) })),
      count.has('walls') && section('Dinding', numField({ label: 'Tinggi', unit: 'm', step: 0.1, min: 0.2, max: 12, value: store.get('walls', refs.find((r) => r.kind === 'walls')!.id)?.height ?? 3, oncommit: (v) => ctx.edit('Tinggi dinding', (tx) => { for (const r of refs) if (r.kind === 'walls') tx.patch('walls', r.id, { height: v }); }) }).el),
      btn({ label: 'Salin', icon: 'copy', class: 'wide', onclick: () => build.copy() })];
  }

  function rebuild(): void {
    const refs = build.selection.filter((r) => store.get(r.kind, r.id));
    const sig = refs.length ? refs.map((r) => `${r.kind}:${r.id}`).join() + (refs.length === 1 && refs[0].kind === 'items' ? Object.keys(store.get('items', refs[0].id)?.mats ?? {}).length > 0 : '') : `level:${ctx.level}:${store.all('levels').length > 1}`;
    if (sig === shown) { for (const s of syncs) s(); return; }
    shown = sig; syncs = [];
    const id = ctx.level ?? build.level;
    fill(el, ...(refs.length > 1 ? many(refs) : refs.length ? single(refs[0].kind, refs[0].id) : store.get('levels', id) ? level(id) : [empty('cursor', 'Belum ada pilihan', 'Klik objek di rumah untuk melihat propertinya.')]));
    el.scrollTop = 0;
  }
  return { el, render(d: ReadonlySet<Dirty>) { if (d.has('selection') || d.has('doc') || d.has('level') || d.has('mode') || d.has('analysis')) rebuild(); } };
}
