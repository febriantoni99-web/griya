/** Pembantu DOM kecil dan kontrol dasar. Semua teks masuk lewat textContent. */
import { num, parseNum } from './format';
import { icon, type IconName } from './icons';

export type Child = Node | string | null | undefined | false;
type Props = { class?: string; text?: string; [k: string]: unknown };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, p: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (tag === 'button') el.setAttribute('type', 'button');
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined || v === null) continue;
    if (k === 'class') el.className = v as string;
    else if (k === 'text') el.textContent = v as string;
    else if (typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k.startsWith('aria-')) el.setAttribute(k, String(v));
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false) el.setAttribute(k, String(v));
  }
  put(el, kids);
  return el;
}
function put(el: Element, kids: Child[]): void {
  for (const c of kids) if (c !== null && c !== undefined && c !== false) el.append(c);
}
export function fill(el: Element, ...kids: Child[]): void { el.replaceChildren(); put(el, kids); }

/** Tulis teks/atribut hanya bila berubah, supaya pembaruan berkala tidak memicu layout. */
export function setText(el: HTMLElement, s: string): void {
  const n = el.firstChild;
  if (n && n.nodeType === 3 && !n.nextSibling) { if ((n as Text).data !== s) (n as Text).data = s; } else if (el.textContent !== s) el.textContent = s;
}
export function setAttr(el: Element, k: string, v: string | null): void {
  if (v === null) { if (el.hasAttribute(k)) el.removeAttribute(k); } else if (el.getAttribute(k) !== v) el.setAttribute(k, v);
}
export const show = (el: HTMLElement, v: boolean): void => { if (el.hidden === v) el.hidden = !v; };

let uid = 0;
export const nextId = (p = 'g'): string => `${p}${++uid}`;
export const remPx = (): number => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export function btn(o: { label: string; icon?: IconName; class?: string; onclick: (e: MouseEvent) => void; disabled?: boolean; key?: string }): HTMLButtonElement {
  return h('button', { class: `btn ${o.class ?? ''}`, onclick: o.onclick, disabled: o.disabled, 'data-tip': o.key ? o.label : undefined, 'data-key': o.key }, o.icon && icon(o.icon), h('span', { text: o.label }));
}
/** Tombol ikon: nama aksesibel + tooltip */
export function iconBtn(o: { label: string; icon: IconName; key?: string; class?: string; pressed?: boolean; onclick: (e: MouseEvent) => void }): HTMLButtonElement {
  return h('button', { class: `ibtn ${o.class ?? ''}`, 'aria-label': o.label, 'aria-pressed': o.pressed, 'data-tip': o.label, 'data-key': o.key, onclick: o.onclick }, icon(o.icon));
}

export interface Control<T> { el: HTMLElement; set(v: T): void }

/** Pilihan tunggal: radiogroup dengan tombol panah. */
export function seg<T extends string | number>(o: {
  label: string; value: T; class?: string; onpick: (v: T) => void;
  options: { value: T; label: string; icon?: IconName; key?: string; iconOnly?: boolean }[];
}): Control<T> {
  const el = h('div', { class: `seg ${o.class ?? ''}`, role: 'radiogroup', 'aria-label': o.label });
  const bs = o.options.map((q) => h('button', {
    role: 'radio', 'aria-label': q.iconOnly ? q.label : undefined, 'data-tip': q.iconOnly || q.key ? q.label : undefined, 'data-key': q.key,
    onclick: () => { set(q.value); o.onpick(q.value); },
  }, q.icon && icon(q.icon), !q.iconOnly && h('span', { text: q.label })));
  el.append(...bs);
  const set = (v: T) => {
    const known = o.options.some((q) => q.value === v);
    bs.forEach((b, i) => {
      const on = o.options[i].value === v;
      setAttr(b, 'aria-checked', String(on));
      b.tabIndex = on || (!known && i === 0) ? 0 : -1;
    });
  };
  el.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const i = (bs.indexOf(document.activeElement as HTMLButtonElement) + d + bs.length) % bs.length;
    bs[i].focus(); bs[i].click();
  });
  set(o.value);
  return { el, set };
}

export function switchField(label: string, value: boolean, onpick: (v: boolean) => void, ic?: IconName): Control<boolean> {
  const el = h('button', { class: 'switch', role: 'switch', onclick: () => { const v = el.getAttribute('aria-checked') !== 'true'; set(v); onpick(v); } },
    ic && icon(ic), h('span', { class: 'switch-l', text: label }), h('span', { class: 'switch-t' }));
  const set = (v: boolean) => setAttr(el, 'aria-checked', String(v));
  set(value);
  return { el, set };
}

/** Pilihan dengan `group` dikumpulkan dalam optgroup menurut urutan kemunculannya. */
export function selectField(label: string, options: { value: string; label: string; group?: string }[], value: string, onpick: (v: string) => void, compact = false): Control<string> {
  const s = h('select', { onchange: () => onpick(s.value), 'aria-label': compact ? label : undefined }), groups = new Map<string, HTMLOptGroupElement>();
  for (const q of options) {
    const o = h('option', { value: q.value, text: q.label });
    if (!q.group) { s.append(o); continue; }
    let g = groups.get(q.group);
    if (!g) { g = h('optgroup', { label: q.group }); groups.set(q.group, g); s.append(g); }
    g.append(o);
  }
  s.value = value;
  const el = compact ? h('span', { class: 'sel' }, s) : h('label', { class: 'field' }, h('span', { class: 'field-l', text: label }), h('span', { class: 'sel' }, s));
  return { el, set: (v) => { if (s.value !== v) s.value = v; } };
}

export interface NumOpts { label: string; unit?: string; step?: number; min?: number; max?: number; digits?: number; value: number; oncommit: (v: number) => void }
/** Isian angka: koma atau titik desimal, panah atas/bawah, Shift = 10x. Baru diterapkan saat Enter/blur. */
export function numField(o: NumOpts): Control<number> {
  const { step = 0.1, digits = 2, min = -Infinity, max = Infinity } = o, id = nextId('n');
  let cur = o.value;
  const show = () => { input.value = num(cur, digits); };
  const commit = (v: number) => {
    if (Number.isFinite(v)) {
      const k = 10 ** digits, q = Math.min(max, Math.max(min, Math.round(v * k) / k));
      if (Math.abs(q - Math.round(cur * k) / k) > 1e-9) { cur = q; o.oncommit(q); }
    }
    show();
  };
  const input = h('input', {
    id, type: 'text', inputmode: 'decimal', autocomplete: 'off',
    onchange: () => commit(parseNum(input.value)),
    onfocus: () => input.select(),
    onkeydown: (e: KeyboardEvent) => {
      const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
      if (d) { e.preventDefault(); const base = parseNum(input.value); commit((Number.isFinite(base) ? base : cur) + d * step * (e.shiftKey ? 10 : 1)); }
      if (e.key === 'Escape') { show(); input.blur(); }
      if (e.key === 'Enter') input.blur();
    },
  });
  const stepBtn = (d: 1 | -1) => h('button', { tabindex: -1, 'aria-label': `${d > 0 ? 'Tambah' : 'Kurangi'} ${o.label.toLowerCase()}`, onclick: () => commit(cur + d * step) }, icon(d > 0 ? 'plus' : 'minus'));
  show();
  const el = h('div', { class: 'field' }, h('label', { class: 'field-l', for: id, text: o.label }),
    h('span', { class: 'num' }, stepBtn(-1), input, o.unit && h('span', { class: 'unit', text: o.unit }), stepBtn(1)));
  return { el, set: (v) => { cur = v; if (document.activeElement !== input) show(); } };
}

/** Meter sepuluh kelopak; nilai 0..1. Angka selalu tersedia untuk pembaca layar. */
export function meter(label: string): Control<number> & { tone(t: string): void } {
  const bar = h('i');
  const el = h('span', { class: 'meter', role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, bar);
  let last = -1;
  return {
    el,
    set: (v) => {
      const p = Math.round(Math.min(1, Math.max(0, v)) * 100);
      if (p === last) return;
      last = p; bar.style.width = `${p}%`; el.setAttribute('aria-valuenow', String(p));
    },
    tone: (t) => { if (el.dataset.tone !== t) el.dataset.tone = t; },
  };
}

export const heading = (text: string, ...extra: Child[]): HTMLElement => h('div', { class: 'head' }, h('h2', { text }), h('span', { class: 'strip', 'aria-hidden': 'true' }), ...extra);
export const section = (title: string, ...kids: Child[]): HTMLElement => h('section', { class: 'sec' }, h('h3', { text: title }), ...kids);
export const row = (k: string, v: string, cls = ''): HTMLElement => h('div', { class: `kv ${cls}` }, h('span', { text: k }), h('b', { text: v }));
export const empty = (ic: IconName, title: string, text: string, ...kids: Child[]): HTMLElement => h('div', { class: 'empty' }, icon(ic), h('strong', { text: title }), h('p', { text }), ...kids);

/** Bangun ulang isi hanya bila tanda tangannya berubah. */
export function keyed(el: HTMLElement & { _sig?: string }, sig: string, build: () => Child[]): void {
  if (el._sig === sig) return;
  el._sig = sig;
  fill(el, ...build());
}
