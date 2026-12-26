/** Rel alat kiri + laci: kelompok konstruksi, opsi alat, katalog, material. */
import type { AssetMeta, Id, ToolId, ToolOptions } from '../contracts';
import { createCatalog, createMaterialPicker, type CatalogScope, type MatUse } from './catalog';
import type { Ctx, Dirty, Part } from './context';
import { fill, h, heading, iconBtn, numField, seg, setAttr, setText, show, type Child } from './dom';
import { icon, type IconName } from './icons';

type Field = 'thickness' | 'height' | 'roof' | 'stair' | 'railing' | 'scope';
interface ToolDef {
  key: string; tool: ToolId; label: string; icon: IconName; opts?: Partial<ToolOptions>;
  use?: MatUse; prefer?: string[]; fields?: Field[]; catalog?: boolean;
}
interface Group { id: string; label: string; icon: IconName; key: string; tools: ToolDef[]; catalog?: CatalogScope; auto?: boolean; note?: string }

const tagged = (a: AssetMeta, p: string) => a.tags.some((t) => t.startsWith(p));
const isSource = (a: AssetMeta) => tagged(a, 'sumber:') || /^utilitas(_|$)/.test(a.category);
/** aset halaman yang dipasang di dalam rumah juga (AC, pot) */
const indoorToo = (a: AssetMeta) => a.pack === 'outdoor' && a.placement !== 'ground' && !isSource(a);
/** pack kota, kendaraan, dan aksesori milik Mode Kota; bukan barang rumah */
const buyable = (a: AssetMeta) => !['character', 'city', 'vehicle', 'wearable'].includes(a.pack) && a.price > 0;

export const GROUPS: Group[] = [
  {
    id: 'struktur', label: 'Struktur', icon: 'wall', key: '1', tools: [
      { key: 'room', tool: 'room', label: 'Ruangan', icon: 'room', opts: { wallThickness: 0.15, wallHeight: 3 }, use: 'wall', prefer: ['cat_putih'], fields: ['thickness', 'height'] },
      { key: 'wall', tool: 'wall', label: 'Dinding', icon: 'wall', opts: { wallThickness: 0.15, wallHeight: 3 }, use: 'wall', prefer: ['cat_putih'], fields: ['thickness', 'height'] },
      { key: 'wall-curve', tool: 'wall-curve', label: 'Lengkung', icon: 'wallCurve', opts: { wallThickness: 0.15, wallHeight: 3 }, use: 'wall', prefer: ['cat_putih'], fields: ['thickness', 'height'] },
      { key: 'partition', tool: 'partition', label: 'Partisi', icon: 'partition', opts: { wallThickness: 0.1, wallHeight: 3 }, use: 'wall', prefer: ['cat_putih'], fields: ['thickness', 'height'] },
      { key: 'foundation', tool: 'foundation', label: 'Fondasi', icon: 'foundation', use: 'floor', prefer: ['beton_halus', 'beton'] },
      { key: 'floor', tool: 'floor', label: 'Lantai', icon: 'floor', use: 'floor', prefer: ['ubin_putih_60'] },
      { key: 'ceiling', tool: 'ceiling', label: 'Plafon', icon: 'ceiling', use: 'ceiling', prefer: ['plafon_gypsum'] },
      { key: 'void', tool: 'void', label: 'Lubang lantai', icon: 'void' },
      { key: 'column', tool: 'column', label: 'Kolom', icon: 'column', use: 'wall', prefer: ['beton_halus', 'cat_putih'], fields: ['height'] },
      { key: 'beam', tool: 'beam', label: 'Balok', icon: 'beam', use: 'wall', prefer: ['beton_halus', 'cat_putih'] },
      { key: 'komponen', tool: 'select', label: 'Komponen', icon: 'catalog', catalog: true },
    ],
    // kolom, partisi, lis, kanopi, railing, dan talang siap pakai
    catalog: { id: 'struktur', rooms: false, test: (a) => a.pack === 'architecture' && a.placement !== 'opening' && buyable(a) },
  },
  {
    id: 'atap', label: 'Atap & Tangga', icon: 'roof', key: '2', tools: [
      { key: 'roof', tool: 'roof', label: 'Atap', icon: 'roof', use: 'roof', prefer: ['genteng_tanah'], fields: ['roof'] },
      { key: 'stair', tool: 'stair', label: 'Tangga', icon: 'stair', use: 'floor', prefer: ['kayu_jati'], fields: ['stair'] },
      { key: 'railing', tool: 'railing', label: 'Pagar tangga', icon: 'railing', fields: ['railing'] },
    ],
  },
  { id: 'bukaan', label: 'Bukaan', icon: 'door', key: '3', tools: [], catalog: { id: 'bukaan', rooms: false, hole: true, test: (a) => a.placement === 'opening' } },
  { id: 'perabot', label: 'Perabot', icon: 'sofa', key: '4', tools: [], catalog: { id: 'perabot', rooms: true, test: (a) => a.placement !== 'opening' && (['living', 'bedroom', 'kitchen', 'bathroom'].includes(a.pack) || indoorToo(a)) } },
  {
    id: 'cat', label: 'Cat & Lantai', icon: 'paint', key: '5', auto: true, tools: [
      { key: 'paint-wall', tool: 'paint', label: 'Dinding', icon: 'paint', use: 'wall', prefer: ['cat_krem', 'cat_putih'], fields: ['scope'] },
      { key: 'paint-floor', tool: 'paint', label: 'Lantai', icon: 'floor', use: 'floor', prefer: ['ubin_tegel_kunci'], fields: ['scope'] },
      { key: 'paint-roof', tool: 'paint', label: 'Atap', icon: 'roof', use: 'roof', prefer: ['genteng_tanah'] },
      { key: 'eyedropper', tool: 'eyedropper', label: 'Ambil contoh', icon: 'dropper' },
    ],
  },
  {
    id: 'halaman', label: 'Halaman', icon: 'tree', key: '6', tools: [
      { key: 'benda-luar', tool: 'select', label: 'Tanaman, benda', icon: 'catalog', catalog: true },
      { key: 'lawn', tool: 'lawn', label: 'Rumput', icon: 'lawn', use: 'ground', prefer: ['rumput'] },
      { key: 'path', tool: 'path', label: 'Jalan setapak', icon: 'path', use: 'ground', prefer: ['paving', 'batu_alam'] },
      { key: 'deck', tool: 'deck', label: 'Dek', icon: 'deck', use: 'floor', prefer: ['dek_kayu'] },
      { key: 'pool', tool: 'pool', label: 'Kolam', icon: 'pool', use: 'floor', prefer: ['ubin_mosaik_biru'] },
      { key: 'fence', tool: 'fence', label: 'Pagar', icon: 'fence', opts: { wallThickness: 0.12, wallHeight: 1.6 }, use: 'wall', prefer: ['bata_merah', 'cat_putih'], fields: ['height'] },
      { key: 'lot', tool: 'lot', label: 'Kavling', icon: 'lot' },
    ],
    catalog: { id: 'halaman', rooms: false, test: (a) => (a.pack === 'outdoor' || a.pack === 'environment') && buyable(a) && !isSource(a) && !/rumah/.test(a.category) && (a.placement === 'ground' || a.placement === 'floor') },
  },
  {
    id: 'utilitas', label: 'Utilitas', icon: 'plug', key: '7', tools: [
      { key: 'sumber', tool: 'select', label: 'Sumber', icon: 'catalog', catalog: true },
      { key: 'listrik', tool: 'utility', label: 'Listrik', icon: 'bolt', opts: { utilityKind: 'listrik' } },
      { key: 'air', tool: 'utility', label: 'Air bersih', icon: 'drop', opts: { utilityKind: 'air' } },
      { key: 'drainase', tool: 'utility', label: 'Air hujan', icon: 'drain', opts: { utilityKind: 'drainase' } },
      { key: 'sanitasi', tool: 'utility', label: 'Sanitasi', icon: 'sanitation', opts: { utilityKind: 'sanitasi' } },
    ],
    catalog: { id: 'utilitas', rooms: false, test: (a) => a.placement !== 'opening' && buyable(a) && isSource(a) },
    note: 'Pilih jenis jalur, klik sumber, lalu klik benda yang dilayani.',
  },
  { id: 'ukur', label: 'Ukur', icon: 'ruler', key: '8', auto: true, tools: [{ key: 'measure', tool: 'measure', label: 'Pita ukur', icon: 'ruler' }], note: 'Klik dua titik untuk membaca jarak. Hasilnya tampil di bilah bawah.' },
];

/** Kelompok yang dibuka langsung ke katalognya; pada Struktur katalog hanya salah satu ubin. */
const catalogFirst = (g: Group) => !!g.catalog && (!g.tools.length || !!g.tools[0].catalog);

export function createToolbox(ctx: Ctx): Part & { openGroup(id: string | null): void; focusSearch(): void; dispose(): void } {
  const { build, assets } = ctx.game;
  let group: Group | null = null, active: ToolDef | null = null, showCatalog = false;
  /** pilihan terakhir tiap alat */
  const memo: Record<string, Partial<ToolOptions>> = {};

  const catalog = createCatalog(ctx, (id) => {
    active = group?.tools.find((t) => t.catalog) ?? null;
    build.setTool(group?.id === 'bukaan' ? 'opening' : 'item', { asset: id });
  });
  const picker = createMaterialPicker(ctx, (material) => remember({ material }));

  const railBtn = (label: string, ic: IconName, key: string, run: () => void) => h('button', { class: 'rail-b', 'data-key': key, onclick: run }, icon(ic), h('span', { text: label }));
  const pick = railBtn('Pilih', 'cursor', 'V', () => { build.setTool('select'); });
  const del = railBtn('Hapus', 'trash', 'X', () => { build.setTool('delete'); });
  const groupBtns = GROUPS.map((g) => { const b = railBtn(g.label, g.icon, g.key, () => openGroup(group?.id === g.id ? null : g.id)); b.setAttribute('aria-expanded', 'false'); return b; });
  const rail = h('nav', { class: 'rail left', 'aria-label': 'Alat bangun' }, pick, del, h('span', { class: 'rail-sep', 'aria-hidden': 'true' }), ...groupBtns);

  const title = h('div', { class: 'drawer-h' }), tiles = h('div', { class: 'tiles', role: 'group', 'aria-label': 'Alat' }), opts = h('div', { class: 'opts' }), note = h('p', { class: 'mute note' });
  const drawer = h('section', { class: 'drawer', 'aria-label': 'Laci alat' }, title, tiles, opts, note, catalog.el, picker.el);
  drawer.hidden = true;
  const el = h('div', { class: 'toolbox' }, rail, drawer);

  function remember(p: Partial<ToolOptions>): void {
    if (active) memo[active.key] = { ...memo[active.key], ...p };
    build.setOptions(p);
  }
  function material(d: ToolDef): Id {
    const have = memo[d.key]?.material;
    if (have) return have;
    const list = assets.manifest.materials.filter((m) => m.uses.includes(d.use!));
    return d.prefer?.find((id) => list.some((m) => m.id === id)) ?? list[0]?.id ?? build.options.material;
  }
  let wallsBefore: typeof ctx.walls | null = null;
  function restoreWalls(): void {
    if (wallsBefore && ctx.walls === 'full') { ctx.walls = wallsBefore; ctx.applyView(); }
    wallsBefore = null;
  }
  function activate(d: ToolDef): void {
    active = d; showCatalog = !!d.catalog;
    if (d.catalog) { if (build.tool !== 'item') build.setTool('select'); } else {
      const o: Partial<ToolOptions> = { ...d.opts, ...memo[d.key] };
      if (d.use) o.material = material(d);
      build.setTool(d.tool, o);
      if (d.tool === 'roof' && !ctx.roof) { ctx.roof = true; ctx.applyView(); }
      // jaringan menempel di dinding, jadi dinding harus utuh supaya meteran dan benda dinding bisa diklik
      if (d.tool === 'utility') { ctx.pipes = true; if (ctx.walls !== 'full') { wallsBefore = ctx.walls; ctx.walls = 'full'; } ctx.applyView(); }
    }
    if (d.tool !== 'utility') restoreWalls();
    body();
  }
  function openGroup(id: string | null): void {
    const g = GROUPS.find((q) => q.id === id) ?? null;
    if (g === group) return;
    group = g;
    GROUPS.forEach((q, i) => setAttr(groupBtns[i], 'aria-expanded', String(q === g)));
    show(drawer, !!g);
    el.parentElement?.classList.toggle('drawer-open', !!g);
    if (g?.id !== 'utilitas') restoreWalls();
    if (!g) return;
    active = g.tools.find((t) => matches(t)) ?? (catalogFirst(g) ? g.tools[0] : null) ?? null;
    showCatalog = catalogFirst(g) && !active?.use;
    fill(title, heading(g.label, iconBtn({ label: 'Tutup laci', icon: 'left', onclick: () => openGroup(null) })));
    fill(tiles, ...g.tools.map((t) => { const b = h('button', { class: 'tile', onclick: () => activate(t) }, icon(t.icon), h('span', { text: t.label })); b.dataset.key = t.key; return b; }));
    show(tiles, g.tools.length > 1);
    if (g.auto && !active) activate(g.tools[0]); else body();
  }
  const matches = (t: ToolDef): boolean => {
    if (t === active) return t.catalog ? build.tool === 'select' || build.tool === 'item' : build.tool === t.tool;
    if (t.catalog || t.tool !== build.tool) return false;
    if (t.tool === 'utility') return build.options.utilityKind === t.opts?.utilityKind;
    if (t.tool === 'paint') return !!assets.materialMeta(build.options.material)?.uses.includes(t.use!);
    return true;
  };
  /** Isi laci di bawah ubin alat: opsi, lalu katalog atau material. */
  function body(): void {
    if (!group) return;
    const a = active, useCatalog = !!group.catalog && (showCatalog || (a ? !!a.catalog : catalogFirst(group)));
    const o = build.options, f: Child[] = [];
    const n = (label: string, k: 'wallThickness' | 'wallHeight' | 'roofPitch' | 'roofOverhang' | 'stairWidth', step: number, min: number, max: number, unit = 'm') =>
      f.push(numField({ label, unit, step, min, max, value: o[k], oncommit: (v) => remember({ [k]: v }) }).el);
    for (const x of a?.fields ?? []) {
      if (x === 'thickness') n('Tebal', 'wallThickness', 0.01, 0.05, 0.6);
      if (x === 'height') n('Tinggi', 'wallHeight', 0.1, 0.3, 8);
      if (x === 'scope') f.push(seg({ label: 'Cakupan cat', value: o.paintScope, onpick: (v) => remember({ paintScope: v }), options: [{ value: 'face', label: 'Satu sisi' }, { value: 'room', label: 'Seruangan' }, { value: 'all', label: 'Semua' }] }).el);
      if (x === 'roof') {
        f.push(seg({ label: 'Bentuk atap', class: 'tall', value: o.roofType === 'custom' ? 'gable' : o.roofType, onpick: (v) => remember({ roofType: v }), options: [{ value: 'gable', label: 'Pelana', icon: 'roofGable' }, { value: 'hip', label: 'Limasan', icon: 'roofHip' }, { value: 'shed', label: 'Miring', icon: 'roofShed' }, { value: 'flat', label: 'Datar', icon: 'roofFlat' }] }).el);
        n('Kemiringan', 'roofPitch', 1, 0, 60, '°'); n('Teritisan', 'roofOverhang', 0.05, 0, 2);
      }
      if (x === 'stair') {
        f.push(seg({ label: 'Bentuk tangga', class: 'tall', value: o.stairType, onpick: (v) => remember({ stairType: v }), options: [{ value: 'straight', label: 'Lurus', icon: 'stair' }, { value: 'L', label: 'L', icon: 'stairL' }, { value: 'U', label: 'U', icon: 'stairU' }, { value: 'spiral', label: 'Spiral', icon: 'stairSpiral' }] }).el);
        n('Lebar', 'stairWidth', 0.05, 0.6, 3);
      }
      if (x === 'railing') f.push(seg({ label: 'Bahan pagar', value: o.railingStyle, onpick: (v) => remember({ railingStyle: v }), options: [{ value: 'besi', label: 'Besi' }, { value: 'kayu', label: 'Kayu' }, { value: 'kaca', label: 'Kaca' }] }).el);
    }
    fill(opts, ...f);
    show(opts, f.length > 0);
    const usePicker = !!a?.use && !useCatalog;
    show(catalog.el, useCatalog); show(picker.el, usePicker);
    drawer.classList.toggle('fits', !useCatalog && !usePicker);
    if (useCatalog && group.catalog) catalog.setScope(group.catalog);
    if (usePicker) picker.setUse(a!.use!, o.material);
    const text = !useCatalog && !usePicker ? group.note ?? (a ? HINT[a.key] ?? '' : 'Pilih alat di atas untuk mulai.') : '';
    setText(note, text); show(note, !!text);
    sync();
  }
  const HINT: Record<string, string> = {
    void: 'Gambar area yang ingin dilubangi pada lantai, misalnya untuk tangga atau ruang tinggi.',
    railing: 'Klik titik demi titik, lalu Enter untuk selesai.',
    eyedropper: 'Klik dinding, lantai, atau benda untuk memakai materialnya.',
    lot: 'Tarik tepi kavling untuk mengubah ukuran lahan.',
  };
  function sync(): void {
    const t = build.tool;
    setAttr(pick, 'aria-pressed', String(t === 'select')); setAttr(del, 'aria-pressed', String(t === 'delete'));
    GROUPS.forEach((g, i) => groupBtns[i].classList.toggle('has-tool', g === group ? t !== 'select' && t !== 'delete' : g.tools.some((d) => !d.catalog && d.tool === t)));
    for (const b of tiles.children) setAttr(b, 'aria-pressed', String((b as HTMLElement).dataset.key === active?.key));
    catalog.setChosen(t === 'item' || t === 'opening' ? build.options.asset : undefined);
  }
  sync();
  return {
    el, openGroup,
    focusSearch() { if (!group || !catalogFirst(group)) openGroup('perabot'); showCatalog = true; body(); catalog.focusSearch(); },
    render(d: ReadonlySet<Dirty>) {
      if (!d.has('tool')) return;
      if (group) {
        // alat bisa berganti dari luar (Esc, pintasan, pipet)
        const now = group.tools.find((t) => t === active && matches(t)) ?? group.tools.find(matches) ?? null;
        if (now !== active) { active = now ?? (showCatalog ? group.tools.find((t) => t.catalog) ?? null : null); body(); return; }
        if (active?.use && !showCatalog) picker.setUse(active.use, build.options.material);
      }
      sync();
    },
    dispose() { catalog.dispose(); },
  };
}
