/** Rel alat kiri Mode Kota dan lacinya: jalan, zona dengan bilah permintaan, bangunan, wilayah, dan lapisan peta. */
import { REGION, REGIONS, ZONES, type CityTool, type Era, type Model, type ModelCategory, type OverlayId, type RoadKind, type ZoneId } from '../../city/types';
import type { Ctx, Dirty, Part } from '../context';
import { empty, fill, h, heading, iconBtn, seg, setAttr, show, type Child } from '../dom';
import { rupiah, rupiahShort } from '../format';
import { icon, type IconName } from '../icons';
import { CATEGORY, chip, eraNote, live, lockNote, modelChips, order, OVERLAY, photo, signed, tryOut, ZONE } from './kit';
import { createBase, stops } from './minimap';

interface Group { id: string; label: string; icon: IconName; key: string; cats?: ModelCategory[]; free?: boolean }
export const CITY_GROUPS: Group[] = [
  { id: 'jalan', label: 'Jalan', icon: 'road', key: '1' },
  { id: 'zona', label: 'Zona', icon: 'zone', key: '2' },
  { id: 'layanan', label: 'Layanan', icon: 'health', key: '3', cats: ['layanan'] },
  { id: 'utilitas', label: 'Utilitas', icon: 'plug', key: '4', cats: ['utilitas'] },
  { id: 'taman', label: 'Taman', icon: 'tree', key: '5', cats: ['taman', 'ibadah'] },
  { id: 'transportasi', label: 'Transportasi', icon: 'bus', key: '6', cats: ['transportasi'] },
  { id: 'landmark', label: 'Landmark', icon: 'landmark', key: '7', cats: ['landmark', 'pemerintahan'] },
  { id: 'wilayah', label: 'Wilayah', icon: 'lot', key: '8' },
  { id: 'lapisan', label: 'Lapisan', icon: 'layers', key: 'L', free: true },
];
const TITLE: Record<string, string> = { jalan: 'Jalan', zona: 'Zona', layanan: 'Layanan warga', utilitas: 'Listrik, air, sampah', taman: 'Taman & ibadah', transportasi: 'Transportasi', landmark: 'Landmark & pemerintahan', wilayah: 'Wilayah', lapisan: 'Lapisan peta' };
const LOCK: Record<string, string> = { jalan: 'Hanya pemimpin yang membangun jalan.', zona: 'Hanya pemimpin yang menentukan zona.', wilayah: 'Hanya pemimpin yang membuka wilayah baru.' };
const ROADS: { kind: RoadKind; label: string; icon: IconName; note: string }[] = [
  { kind: 1, label: 'Tanah', icon: 'path', note: 'Murah dan cepat jadi, tetapi kendaraan berjalan pelan.' },
  { kind: 2, label: 'Aspal', icon: 'road', note: 'Jalan kota biasa. Cocok untuk rumah dan toko.' },
  { kind: 3, label: 'Raya', icon: 'highway', note: 'Jalur lebar untuk lalu lintas ramai antarwilayah.' },
];
const LINES: { id: 'krl' | 'mrt' | 'halte'; label: string; icon: IconName; era: Era; note: string }[] = [
  { id: 'krl', label: 'Rel kereta', icon: 'train', era: 2, note: 'Seret dari ujung stasiun ke ujung stasiun lain. Rel memotong jalan lurus dengan palang pintu, dan butuh dua petak lurus sebelum tikungan.' },
  { id: 'mrt', label: 'Rel MRT', icon: 'metro', era: 3, note: 'Rel layang yang boleh melintas di atas jalan dan sungai, tetapi tidak di atas bangunan. Tarik antara dua Stasiun MRT.' },
  { id: 'halte', label: 'Halte bus', icon: 'busstop', era: 1, note: 'Klik jalan aspal yang lurus, atau seret untuk memasang beberapa sekaligus. Bus berangkat dari terminal dan berhenti di setiap halte.' },
];
const OVERLAYS: OverlayId[] = ['zona', 'listrik', 'air', 'bahagia', 'nilai', 'polusi', 'macet', 'polisi', 'damkar', 'kesehatan', 'pendidikan', 'taman', 'ibadah', 'transit', 'belanja'];

export interface CityTools extends Part { openGroup(id: string | null): void; readonly open: string | null; escape(): boolean }

export function createCityTools(ctx: Ctx, onopen: () => void): CityTools {
  const g = ctx.game.city;
  let group: Group | null = null, cat: ModelCategory | '' = '', lastRoad: RoadKind = 1, lastZone: ZoneId | null = 'rumah';
  const leader = () => g.player.leader;

  const railBtn = (label: string, ic: IconName, key: string, run: () => void) => h('button', { class: 'rail-b', 'data-key': key, 'aria-keyshortcuts': key, onclick: run }, icon(ic), h('span', { text: label }), icon('lock', 'rail-lock'));
  const pick = railBtn('Pilih', 'cursor', 'V', () => { openGroup(null); g.setTool({ id: 'pilih' }); });
  const raze = railBtn('Gusur', 'dozer', 'X', () => { if (!leader()) { ctx.over.toast('Hanya pemimpin kota yang bisa menggusur.', 'info'); return; } openGroup(null); g.setTool({ id: 'gusur' }); });
  const bs = CITY_GROUPS.map((q) => { const b = railBtn(q.label, q.icon, q.key, () => (group?.id === q.id ? close() : openGroup(q.id))); b.setAttribute('aria-expanded', 'false'); return b; });
  const rail = h('nav', { class: 'rail left', 'aria-label': 'Alat kota' }, pick, raze, h('span', { class: 'rail-sep', 'aria-hidden': 'true' }), ...bs);
  const title = h('div'), lock = h('div'), body = h('div', { class: 'cd-b' }), foot = h('div', { class: 'cd-f' });
  const drawer = h('section', { class: 'drawer cdrawer', 'aria-label': 'Laci alat kota' }, title, lock, body, foot);
  drawer.hidden = true;
  const el = h('div', { class: 'toolbox' }, rail, drawer);

  /** Laci ditutup: alat jalan, zona, dan bangun ikut dilepas. */
  function close(): void { openGroup(null); if (g.tool.id !== 'pilih') g.setTool({ id: 'pilih' }); }
  function openGroup(id: string | null): void {
    const q = CITY_GROUPS.find((x) => x.id === id) ?? null;
    if (q === group) return;
    group = q; cat = '';
    CITY_GROUPS.forEach((x, i) => setAttr(bs[i], 'aria-expanded', String(x === q)));
    show(drawer, !!q);
    el.parentElement?.classList.toggle('drawer-open', !!q);
    if (!q) return;
    onopen();
    fill(title, heading(TITLE[q.id], iconBtn({ label: 'Tutup laci', icon: 'left', onclick: close })));
    for (const x of [body, foot, lock] as (HTMLElement & { _sig?: string })[]) { x._sig = undefined; x.replaceChildren(); }
    body.scrollTop = 0;
    drawer.classList.toggle('fits', !q.cats);
    if (leader()) {
      if (q.id === 'jalan') g.setTool({ id: 'jalan', road: lastRoad });
      else if (q.id === 'zona') g.setTool({ id: 'zona', zone: lastZone });
      else if (q.id === 'wilayah') g.setTool({ id: 'wilayah' });
      else if (q.cats && g.tool.id !== 'pilih' && !(q.id === 'transportasi' && (g.tool.id === 'rel' || g.tool.id === 'halte')) && !(g.tool.id === 'bangun' && q.cats.includes(g.model(g.tool.model ?? '')?.category ?? 'asal'))) g.setTool({ id: 'pilih' });
    }
    draw();
  }

  /* ---------------------------------------------------------------- isi laci */
  function roads(): void {
    const t = g.tool, cur = ROADS.find((r) => t.id === 'jalan' && r.kind === t.road);
    live(body, `${t.id}${t.road}${leader()}`, () => [h('div', { class: 'tiles three' }, ...ROADS.map((r) => h('button', { class: 'tile', 'data-k': `r${r.kind}`, 'aria-pressed': r === cur, disabled: !leader(), onclick: () => { lastRoad = r.kind; g.setTool({ id: 'jalan', road: r.kind }); } }, icon(r.icon), h('span', { text: r.label })))),
      h('p', { class: 'mute note', text: cur ? `${cur.note} Tarik dari satu titik ke titik lain. Menimpa jalan lama akan meningkatkannya.` : 'Pilih jenis jalan.' })]);
  }

  const word = (v: number) => (v > 60 ? 'Sangat dicari' : v > 20 ? 'Dicari' : v > -20 ? 'Cukup' : v > -60 ? 'Berlebih' : 'Terlalu banyak');
  function zones(): void {
    const t = g.tool, on = (z: ZoneId | null) => t.id === 'zona' && t.zone === z, d = g.sim.state.stats.demand;
    live(body, `${t.id}${t.zone}${leader()}${ZONES.map((z) => Math.round(d[z] / 5)).join()}`, () => [
      h('div', { class: 'zones', role: 'group', 'aria-label': 'Jenis zona' }, ...ZONES.map((z) => {
        const v = Math.round(d[z]), q = ZONE[z];
        return h('button', { class: 'zone', 'data-k': `z${z}`, 'aria-pressed': on(z), 'aria-label': `Zona ${q.label}, permintaan ${signed(v)}: ${word(v).toLowerCase()}`, 'data-tip': q.note, disabled: !leader(), style: `--z:${q.color}`, onclick: () => { lastZone = z; g.setTool({ id: 'zona', zone: z }); } },
          h('i', { class: 'zone-i' }, icon(q.icon)), h('strong', { text: q.label }), h('small', { text: word(v) }), h('span', { class: `dem ${v < 0 ? 'neg' : ''}` }, h('i', { style: `width:${Math.abs(v) / 2}%` })));
      }), h('button', { class: 'zone erase', 'data-k': 'zx', 'aria-pressed': on(null), disabled: !leader(), onclick: () => { lastZone = null; g.setTool({ id: 'zona', zone: null }); } }, h('i', { class: 'zone-i' }, icon('close')), h('strong', { text: 'Hapus zona' }), h('small', { text: 'Bangunan tetap ada' }))),
      h('p', { class: 'mute note', text: 'Tarik kotak di sisi jalan. Bilah ke kanan berarti warga sedang mencarinya.' })]);
  }

  /** alat rel dan halte di puncak laci Transportasi */
  const lineOn = (id: (typeof LINES)[number]['id']) => (id === 'halte' ? g.tool.id === 'halte' : g.tool.id === 'rel' && g.tool.rail === (id === 'krl' ? 1 : 2));
  function lines(): Child {
    const era = g.sim.state.era, cur = LINES.find((l) => lineOn(l.id));
    return h('div', { class: 'cd-lines' }, h('div', { class: 'tiles three', role: 'group', 'aria-label': 'Rel dan halte' }, ...LINES.map((l) => h('button', { class: 'tile', 'data-k': `l${l.id}`, 'aria-pressed': l === cur, 'data-tip': l.era > era ? eraNote(l.era) : l.label, disabled: !leader() || l.era > era, onclick: () => {
      const next: Partial<CityTool> = l === cur ? { id: 'pilih' } : l.id === 'halte' ? { id: 'halte' } : { id: 'rel', rail: l.id === 'krl' ? 1 : 2 };
      g.setTool(next);
    } }, icon(l.icon), h('span', { text: l.label })))), h('p', { class: 'mute note', text: cur ? cur.note : 'Dirikan dua stasiun, lalu hubungkan dengan rel. Halte membuat bus menjemput warga di sepanjang jalan.' }));
  }
  const built = () => { const s = new Set<string>(); for (const b of g.sim.state.buildings.values()) s.add(b.model); return s; };
  function models(q: Group): void {
    const s = g.sim.state, list = g.catalog.filter((m) => !m.zone && (cat ? m.category === cat : q.cats!.includes(m.category))).sort((a, b) => a.era - b.era || a.cost - b.cost);
    const have = built(), t = g.tool, chosen = t.id === 'bangun' ? t.model : null;
    const why = (m: Model) => (m.era > s.era ? eraNote(m.era) : m.unique && have.has(m.id) ? 'Sudah ada di kota' : '');
    live(body, `${q.id}${cat}${chosen}${t.id}${t.rail}${s.era}${leader()}${list.map((m) => `${m.unique && have.has(m.id) ? 1 : 0}${m.cost > s.treasury ? 1 : 0}`).join('')}`, () => [
      q.id === 'transportasi' && lines(),
      q.cats!.length > 1 && h('div', { class: 'cd-seg' }, seg<ModelCategory | ''>({ label: 'Jenis bangunan', value: cat, onpick: (v) => { cat = v; draw(); }, options: [{ value: '', label: 'Semua' }, ...q.cats!.map((c) => ({ value: c, label: CATEGORY[c].label }))] }).el),
      list.length ? h('ul', { class: 'mcards' }, ...list.map((m) => {
        const no = why(m), on = chosen === m.id;
        return h('li', {}, h('button', { class: `mcard ${no ? 'locked' : ''}`, 'data-k': m.id, 'aria-pressed': on, disabled: !!no || !leader(), onclick: () => g.setTool(on ? { id: 'pilih' } : { id: 'bangun', model: m.id }) },
          photo(ctx, m.id, CATEGORY[m.category].icon), h('span', { class: 'mc-t' }, h('strong', { text: m.name }), h('span', { class: `mc-p ${m.cost > s.treasury ? 'poor' : ''}` }, h('b', { text: rupiahShort(m.cost) }), h('small', { text: m.upkeep ? `rawat ${rupiahShort(m.upkeep)}/hari` : 'tanpa biaya rawat' }))),
          no ? h('span', { class: 'mc-lock' }, icon('lock'), no) : h('span', { class: 'chips' }, chip(`${m.w}×${m.d}`, 'lot', '', `Luas ${m.w} × ${m.d} petak`), ...modelChips(m))));
      })) : empty('catalog', 'Belum ada bangunan', 'Bangunan jenis ini belum tersedia.')]);
    const m = chosen ? g.model(chosen) : undefined;
    show(foot, !!m);
    if (m) live(foot, m.id, () => [h('p', { text: m.description ?? `${CATEGORY[m.category].label}, luas ${m.w} × ${m.d} petak.` }), h('p', { class: 'mute' }, 'Letakkan menempel jalan. ', h('kbd', { text: 'R' }), ' memutar.')]);
  }

  const base = createBase(g);
  function regions(): void {
    const s = g.sim.state;
    live(body, `${s.regions.map(Number).join('')}${leader()}${s.regions.map((o, i) => (o ? '' : Number(tryOut(g, { t: 'region', index: i }).ok))).join()}`, () => {
      base.paint(null);
      return [h('div', { class: 'regions', role: 'group', 'aria-label': 'Wilayah kota, 5 kali 5' }, base.canvas, ...s.regions.map((own, i) => {
        const c = own ? null : tryOut(g, { t: 'region', index: i }), name = `Wilayah ${String.fromCharCode(65 + (i % REGIONS))}${Math.floor(i / REGIONS) + 1}`;
        return h('button', { class: `region ${own ? 'own' : ''}`, 'data-k': `w${i}`, 'aria-label': own ? `${name}, sudah milik kota` : `${name}, ${c!.ok ? rupiah(c!.cost) : c!.reason ?? 'belum bisa dibuka'}`, 'data-tip': own ? `${name}: milik kota` : c!.ok ? `${name}: ${rupiah(c!.cost)}` : c!.reason ?? name, 'aria-disabled': !own && !c!.ok,
          onclick: async () => {
            if (own) { g.focus({ x: (i % REGIONS) * REGION + REGION / 2, z: Math.floor(i / REGIONS) * REGION + REGION / 2 }); return; }
            const now = tryOut(g, { t: 'region', index: i });
            if (!now.ok) { ctx.over.toast(now.reason ?? 'Wilayah ini belum bisa dibuka.', 'bad'); return; }
            if (await ctx.over.confirm(`Buka ${name}?`, `Kota membayar ${rupiah(now.cost)} dari kas. Setelah itu kamu bisa membangun di sana.`, 'Buka wilayah')) order(ctx, { t: 'region', index: i }, `${name} sekarang milik kota.`);
          } }, own ? null : c!.ok ? h('span', { text: rupiahShort(c!.cost).replace('Rp ', '') }) : icon('lock'));
      })), h('p', { class: 'mute note', text: 'Bagian terang adalah milik kota. Klik wilayah bertuliskan harga (rupiah) untuk membukanya.' })];
    });
  }

  function layers(): void {
    const o = g.overlay;
    live(body, String(o), () => [h('div', { class: 'tiles', role: 'group', 'aria-label': 'Lapisan peta' },
      h('button', { class: 'tile', 'data-k': 'o', 'aria-pressed': o === null, onclick: () => g.setOverlay(null) }, icon('eye'), h('span', { text: 'Biasa' })),
      ...OVERLAYS.map((id) => h('button', { class: 'tile', 'data-k': `o${id}`, 'aria-pressed': o === id, onclick: () => g.setOverlay(o === id ? null : id) }, icon(OVERLAY[id].icon), h('span', { text: OVERLAY[id].label })))), legend(o)]);
  }

  function draw(): void {
    if (!group) return;
    const locked = !leader() && !group.free;
    live(lock, String(locked) + group.id, () => [locked && lockNote(ctx, LOCK[group!.id] ?? 'Hanya pemimpin yang membangun gedung kota.')]);
    if (!group.cats) show(foot, false);
    if (group.id === 'jalan') roads(); else if (group.id === 'zona') zones(); else if (group.id === 'wilayah') regions(); else if (group.id === 'lapisan') layers(); else models(group);
  }
  function sync(): void {
    const t = g.tool, l = leader(), m = t.id === 'bangun' ? g.model(t.model ?? '') : undefined;
    if (t.id === 'jalan') lastRoad = t.road;
    if (t.id === 'zona') lastZone = t.zone;
    setAttr(pick, 'aria-pressed', String(t.id === 'pilih')); setAttr(raze, 'aria-pressed', String(t.id === 'gusur'));
    raze.classList.toggle('locked', !l);
    CITY_GROUPS.forEach((q, i) => { bs[i].classList.toggle('locked', !l && !q.free); bs[i].classList.toggle('has-tool', q.id === t.id || (q.id === 'transportasi' && (t.id === 'rel' || t.id === 'halte')) || (!!m && !!q.cats?.includes(m.category)) || (q.id === 'lapisan' && g.overlay !== null)); });
  }
  sync();

  return {
    el, openGroup, get open() { return group?.id ?? null; },
    /** Esc: lepas alat, lalu tutup laci */
    escape() {
      if (g.tool.id !== 'pilih') { g.setTool({ id: 'pilih' }); if (!group?.cats) openGroup(null); return true; }
      if (group) { openGroup(null); return true; }
      return false;
    },
    render(d: ReadonlySet<Dirty>) {
      if (!(d.has('city') || d.has('cityTool') || d.has('cityNet') || d.has('mode'))) return;
      if (!leader() && g.tool.id !== 'pilih') g.setTool({ id: 'pilih' });
      sync(); draw();
    },
  };
}

/** Arti warna lapisan. */
export function legend(o: OverlayId | null): Child {
  if (!o) return h('p', { class: 'mute note', text: 'Pilih lapisan untuk melihat keadaan kota di peta dan di dunia.' });
  if (o === 'zona') return h('ul', { class: 'zleg' }, ...ZONES.map((z) => h('li', {}, h('i', { style: `background:${ZONE[z].color}` }), ZONE[z].label)));
  const q = OVERLAY[o];
  return h('div', { class: 'leg' }, h('i', { style: `background:linear-gradient(90deg,${stops(o).join()})` }), h('span', { text: q.low }), h('span', { text: q.high }));
}
