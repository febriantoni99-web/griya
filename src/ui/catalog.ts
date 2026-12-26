/** Katalog benda (grid tervirtualisasi) dan pemilih material. Data hanya dari game.assets.manifest. */
import type { AssetMeta, Id, MaterialMeta, Pack, StyleTag } from '../contracts';
import type { Ctx } from './context';
import { fill, h, remPx, selectField, setAttr, setText, show, type Child } from './dom';
import { assetUrl, categoryIcon, cap, dimsText, MAT_CAT, meters, NEED, PACK, rupiah, rupiahShort, STYLE } from './format';
import { icon, type IconName } from './icons';

export type MatUse = MaterialMeta['uses'][number];

/** Gambar yang gagal dimuat diganti ikon, bukan kotak rusak. */
function thumb(src: string | undefined, fallback: IconName): HTMLElement {
  const box = h('span', { class: 'thumb' });
  if (!src) { box.append(icon(fallback)); return box; }
  const img = h('img', { src: assetUrl(src), alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', onerror: () => img.replaceWith(icon(fallback)) });
  box.append(img);
  return box;
}

/* ------------------------------------------------------------ grid virtual */

class VirtualGrid<T> {
  readonly el = h('div', { class: 'vgrid', role: 'listbox', tabindex: -1 });
  private inner = h('div', { class: 'vgrid-in' });
  private cells = new Map<number, HTMLElement>();
  private items: T[] = [];
  private cols = 2;
  private cursor = 0;
  private ro = new ResizeObserver(() => this.layout(true));
  constructor(label: string, private rowRem: number, private minColRem: number, private make: (t: T) => HTMLElement, private pick: (t: T) => void) {
    this.el.setAttribute('aria-label', label);
    this.el.append(this.inner);
    this.el.addEventListener('scroll', () => this.layout(false), { passive: true });
    this.el.addEventListener('keydown', (e) => this.key(e));
    this.ro.observe(this.el);
  }
  set(items: T[], keepScroll = false): void {
    this.items = items; this.cursor = 0;
    if (!keepScroll) this.el.scrollTop = 0;
    this.layout(true);
  }
  refresh(): void { this.layout(true); }
  private layout(reset: boolean): void {
    const rem = remPx(), w = this.el.clientWidth, hh = this.el.clientHeight;
    if (!w || !hh) return;
    this.cols = Math.max(1, Math.floor(w / (this.minColRem * rem)));
    const rh = this.rowRem * rem, rows = Math.ceil(this.items.length / this.cols);
    const a = Math.max(0, Math.floor(this.el.scrollTop / rh) - 1) * this.cols;
    const b = Math.min(this.items.length, (Math.ceil((this.el.scrollTop + hh) / rh) + 1) * this.cols);
    if (reset) {
      const focused = this.inner.contains(document.activeElement);
      this.inner.style.height = `${rows * rh}px`;
      this.inner.replaceChildren(); this.cells.clear();
      if (focused) requestAnimationFrame(() => this.cells.get(this.cursor)?.focus({ preventScroll: true }));
    }
    for (const [i, c] of this.cells) if (i < a || i >= b) { c.remove(); this.cells.delete(i); }
    for (let i = a; i < b; i++) {
      if (this.cells.has(i)) continue;
      const c = this.make(this.items[i]), row = Math.floor(i / this.cols), col = i % this.cols;
      c.setAttribute('role', 'option');
      c.setAttribute('aria-setsize', String(this.items.length));
      c.setAttribute('aria-posinset', String(i + 1));
      c.tabIndex = i === this.cursor ? 0 : -1;
      c.style.cssText += `;position:absolute;width:${100 / this.cols}%;height:${rh}px;left:${(100 / this.cols) * col}%;top:${row * rh}px`;
      c.addEventListener('click', () => { this.move(i, false); this.pick(this.items[i]); });
      this.cells.set(i, c);
      this.inner.append(c);
    }
  }
  private move(i: number, focus: boolean): void {
    const old = this.cells.get(this.cursor);
    if (old) old.tabIndex = -1;
    this.cursor = i;
    if (focus) {
      const rh = this.rowRem * remPx(), top = Math.floor(i / this.cols) * rh;
      if (top < this.el.scrollTop) this.el.scrollTop = top;
      else if (top + rh > this.el.scrollTop + this.el.clientHeight) this.el.scrollTop = top + rh - this.el.clientHeight;
      this.layout(false);
    }
    const c = this.cells.get(i);
    if (c) { c.tabIndex = 0; if (focus) c.focus({ preventScroll: true }); }
  }
  private key(e: KeyboardEvent): void {
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: this.cols, ArrowUp: -this.cols, Home: -this.cursor, End: this.items.length - 1 - this.cursor }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    this.move(Math.max(0, Math.min(this.items.length - 1, this.cursor + d)), true);
  }
  dispose(): void { this.ro.disconnect(); }
}

/* ------------------------------------------------------------ katalog */

export interface CatalogScope { id: string; rooms: boolean; hole?: boolean; test: (a: AssetMeta) => boolean }
type Row = AssetMeta | null;   // null = lubang kosong
const PRICES: [string, number, number][] = [['Semua harga', 0, Infinity], ['Di bawah 1 jt', 0, 1e6], ['1 sampai 5 jt', 1e6, 5e6], ['Di atas 5 jt', 5e6, Infinity]];

export function createCatalog(ctx: Ctx, onpick: (id: Id | null) => void) {
  let scope: CatalogScope | null = null, query = '', room = '', style = '', price = 0, sort = 'nama', chosen: Id | null | undefined, timer = 0;
  const search = h('input', { type: 'search', placeholder: 'Cari benda', 'aria-label': 'Cari benda di katalog', oninput: () => { clearTimeout(timer); timer = window.setTimeout(() => { query = search.value.trim().toLowerCase(); apply(); }, 120); } });
  const roomSel = selectField('Ruang', [{ value: '', label: 'Semua ruang' }, ...(['living', 'bedroom', 'kitchen', 'bathroom'] as Pack[]).map((p) => ({ value: p as string, label: PACK[p] }))], '', (v) => { room = v; apply(); }, true);
  const styleSel = selectField('Gaya', [{ value: '', label: 'Semua gaya' }, ...Object.entries(STYLE).map(([value, label]) => ({ value, label }))], '', (v) => { style = v; apply(); }, true);
  const priceSel = selectField('Harga', PRICES.map(([label], i) => ({ value: String(i), label })), '0', (v) => { price = Number(v); apply(); }, true);
  const sortSel = selectField('Urutkan', [{ value: 'nama', label: 'Urut nama' }, { value: 'murah', label: 'Termurah' }, { value: 'mahal', label: 'Termahal' }, { value: 'besar', label: 'Terbesar' }], 'nama', (v) => { sort = v; apply(); }, true);
  const count = h('span', { class: 'mute count', 'aria-live': 'polite' });
  const detail = h('div', { class: 'detail' });
  const none = h('div', { class: 'empty small' }, icon('search'), h('strong', { text: 'Tidak ada yang cocok' }), h('button', { class: 'btn', onclick: () => reset() }, h('span', { text: 'Hapus penyaring' })));
  const vacant = h('div', { class: 'empty small' }, icon('catalog'), h('strong', { text: 'Katalog masih kosong' }), h('p', { text: 'Belum ada benda untuk kelompok ini.' }));

  const grid = new VirtualGrid<Row>('Katalog', 7.4, 6.4, (a) => {
    const on = chosen !== undefined && (a?.id ?? null) === chosen;
    const c = h('button', { class: 'card', 'aria-selected': on, 'aria-label': a ? `${a.name}, ${rupiah(a.price)}` : 'Lubang kosong', onpointerenter: () => info(a), onfocus: () => info(a) },
      h('span', { class: 'card-in' }, a ? thumb(a.thumb, categoryIcon(a)) : h('span', { class: 'thumb' }, icon('hole')),
        h('span', { class: 'card-n', text: a ? a.name : 'Lubang kosong' }), h('span', { class: 'card-p', text: a ? rupiahShort(a.price) : 'Tanpa daun' })));
    c.dataset.id = a?.id ?? '';
    return c;
  }, (a) => { chosen = a?.id ?? null; mark(); info(a); onpick(chosen); });

  function mark(): void {
    for (const c of grid.el.querySelectorAll<HTMLElement>('.card')) setAttr(c, 'aria-selected', String(chosen !== undefined && c.dataset.id === (chosen ?? '')));
  }
  function info(a: Row | undefined): void {
    if (a === undefined) { fill(detail, h('p', { class: 'mute', text: 'Pilih benda, lalu klik di dalam rumah untuk menaruhnya.' })); return; }
    if (!a) { fill(detail, h('strong', { text: 'Lubang kosong' }), h('p', { class: 'mute', text: 'Bukaan tanpa pintu atau jendela. Ukurannya bisa diatur di Properti.' })); return; }
    const u = a.utilities, facts: Child[] = [];
    const chip = (ic: IconName, t: string) => facts.push(h('span', { class: 'chip' }, icon(ic), t));
    if (u?.watts) chip('bolt', `${u.watts} W`);
    if (u?.water) chip('drop', 'Air');
    if (u?.drain) chip('drain', 'Buangan');
    if (a.light) chip('bulb', `${a.light.lumens} lm`);
    for (const [k, v] of Object.entries(a.effects ?? {})) if (k in NEED && v) chip(NEED[k as keyof typeof NEED].icon, `${NEED[k as keyof typeof NEED].label} +${v}`);
    const mats = a.materials.map((m) => ctx.game.assets.materialMeta(m)?.name ?? cap(m)).join(', ');
    fill(detail, h('div', { class: 'detail-t' }, h('strong', { text: a.name }), h('b', { text: rupiah(a.price) })),
      h('p', { text: `${dimsText(a.dims)} (l × t × d)` }), mats && h('p', { class: 'mute clamp', text: mats, title: mats }), facts.length > 0 && h('div', { class: 'chips' }, ...facts.slice(0, 4)));
  }
  function apply(): void {
    if (!scope) return;
    const s = scope, all = ctx.game.assets.manifest.assets.filter(s.test), [, lo, hi] = PRICES[price], words = query.split(/\s+/).filter(Boolean);
    const list: Row[] = all.filter((a) => {
      if (s.rooms && room && a.pack !== room) return false;
      if (style && !a.styles.includes(style as StyleTag)) return false;
      if (a.price < lo || a.price > hi) return false;
      if (!words.length) return true;
      const hay = `${a.name} ${a.category} ${a.tags.join(' ')} ${PACK[a.pack]} ${a.styles.join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const vol = (a: AssetMeta) => a.dims[0] * a.dims[1] * a.dims[2];
    (list as AssetMeta[]).sort((a, b) => (sort === 'murah' ? a.price - b.price : sort === 'mahal' ? b.price - a.price : sort === 'besar' ? vol(b) - vol(a) : a.name.localeCompare(b.name, 'id', { numeric: true })));
    setText(count, `${list.length} benda`);
    if (s.hole && !query && !style && !price) list.unshift(null);
    show(none, !list.length && all.length > 0); show(vacant, !list.length && !all.length); show(grid.el, list.length > 0);
    grid.set(list);
  }
  function reset(): void {
    query = room = style = ''; price = 0; search.value = '';
    roomSel.set(''); styleSel.set(''); priceSel.set('0'); apply();
  }
  const el = h('div', { class: 'catalog' },
    h('div', { class: 'search' }, icon('search'), search),
    h('div', { class: 'filters' }, roomSel.el, styleSel.el, priceSel.el, sortSel.el, count), grid.el, none, vacant, detail);
  info(undefined);
  return {
    el,
    setScope(s: CatalogScope): void {
      if (scope?.id === s.id) { grid.refresh(); return; }
      scope = s; chosen = undefined;
      show(roomSel.el, s.rooms); el.classList.toggle('no-room', !s.rooms);
      info(undefined); reset();
    },
    /** cocokkan sorotan dengan alat yang aktif */
    setChosen(id: Id | null | undefined): void { if (id !== chosen) { chosen = id; mark(); } },
    focusSearch(): void { search.focus(); search.select(); },
    dispose(): void { grid.dispose(); clearTimeout(timer); },
  };
}

/* ------------------------------------------------------------ material */

export const swatchStyle = (m: MaterialMeta | undefined): string => {
  if (!m) return '';
  const color = /^#[0-9a-f]{3,8}$/i.test(m.color) ? m.color : '#888';
  return `background-color:${color}`;
};
export function swatch(m: MaterialMeta | undefined, cls = ''): HTMLElement {
  const el = h('span', { class: `sw ${cls}`, style: swatchStyle(m) }), src = m?.thumb ?? m?.maps?.color;
  if (src) { const img = h('img', { src: assetUrl(src), alt: '', loading: 'lazy', decoding: 'async', onerror: () => img.remove() }); el.append(img); }
  return el;
}

export function createMaterialPicker(ctx: Ctx, onpick: (id: Id) => void) {
  let use: MatUse = 'wall', cat = '', value: Id | null = null;
  const chips = h('div', { class: 'tabs-wrap', role: 'group', 'aria-label': 'Kategori material' });
  const grid = h('div', { class: 'swatches', role: 'listbox', 'aria-label': 'Material' });
  const name = h('div', { class: 'detail' });
  const list = () => ctx.game.assets.manifest.materials.filter((m) => m.uses.includes(use));
  const info = (m: MaterialMeta | undefined) => fill(name, ...(m
    ? [h('div', { class: 'detail-t' }, h('strong', { text: m.name }), h('b', { text: `${rupiahShort(m.pricePerM2)}/m²` })), h('p', { class: 'mute', text: m.category === 'cat' ? 'Cat tembok' : `${MAT_CAT[m.category]}, ubin ${meters(m.tile)}` })]
    : [h('p', { class: 'mute', text: 'Pilih material.' })]));
  function build(): void {
    const all = list(), cats = [...new Set(all.map((m) => m.category))];
    if (cat && !cats.includes(cat as MaterialMeta['category'])) cat = '';
    fill(chips, ...['', ...cats].map((c) => h('button', { class: 'tab', 'aria-pressed': c === cat, onclick: () => { cat = c; build(); }, text: c ? MAT_CAT[c as MaterialMeta['category']] : 'Semua' })));
    const shown = all.filter((m) => !cat || m.category === cat);
    fill(grid, ...shown.map((m, i) => {
      const b = h('button', { role: 'option', class: 'swb', 'aria-selected': m.id === value, 'aria-label': `${m.name}, ${rupiah(m.pricePerM2)} per meter persegi`, tabindex: m.id === value || (i === 0 && !shown.some((q) => q.id === value)) ? 0 : -1, onclick: () => { setValue(m.id); onpick(m.id); }, onpointerenter: () => info(m), onfocus: () => info(m) }, swatch(m));
      b.dataset.id = m.id;
      return b;
    }));
    if (!shown.length) grid.append(h('p', { class: 'mute', text: 'Belum ada material untuk bagian ini.' }));
  }
  function setValue(id: Id | null): void {
    value = id;
    for (const b of grid.querySelectorAll<HTMLElement>('.swb')) setAttr(b, 'aria-selected', String(b.dataset.id === id));
    info(id ? ctx.game.assets.materialMeta(id) : undefined);
  }
  grid.addEventListener('pointerleave', () => info(value ? ctx.game.assets.materialMeta(value) : undefined));
  grid.addEventListener('keydown', (e) => {
    const bs = [...grid.querySelectorAll<HTMLElement>('.swb')], i = bs.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const cols = Math.max(1, bs.filter((b) => b.offsetTop === bs[0].offsetTop).length);
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const n = Math.max(0, Math.min(bs.length - 1, i + d));
    bs[i].tabIndex = -1; bs[n].tabIndex = 0; bs[n].focus();
  });
  const el = h('div', { class: 'matpick' }, chips, grid, name);
  return {
    el, setValue,
    setUse(u: MatUse, v: Id | null): void { const same = u === use && grid.childElementCount > 0; use = u; value = v; if (!same) build(); setValue(v); if (!same) grid.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); },
  };
}

/** Baris properti: contoh + nama material, klik membuka pemilih di samping. */
export function materialField(ctx: Ctx, label: string, use: MatUse, value: Id, onpick: (id: Id) => void): { el: HTMLElement; set(v: Id): void } {
  let cur = value;
  const holder = h('span', { class: 'sw-h' }), name = h('span', { class: 'mat-n' });
  const set = (v: Id) => { cur = v; const m = ctx.game.assets.materialMeta(v); holder.replaceChildren(swatch(m)); setText(name, m?.name ?? cap(v)); };
  const b = h('button', {
    class: 'matf', 'aria-label': `${label}, ganti material`, 'aria-haspopup': 'dialog', onclick: () => {
      const p = createMaterialPicker(ctx, (id) => { set(id); onpick(id); });
      p.setUse(use, cur);
      ctx.over.popover(b, p.el, { label: `Material: ${label}`, side: 'left', class: 'matpop' });
      p.el.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    },
  }, holder, name, icon('left'));
  set(value);
  return { el: h('div', { class: 'field' }, h('span', { class: 'field-l', text: label }), b), set };
}
