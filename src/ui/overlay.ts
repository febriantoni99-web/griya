/** Lapisan di atas HUD: dialog, popover, tooltip, dan pemberitahuan singkat. */
import { btn, fill, h, iconBtn, nextId, type Child } from './dom';
import { icon, type IconName } from './icons';

export type Tone = 'info' | 'good' | 'bad';
export type Anchor = Element | { x: number; y: number };

const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"]),input,select,textarea,[tabindex="0"]';

export class Overlay {
  private toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  private tip = h('div', { class: 'tip', role: 'tooltip' });
  private tipTimer = 0;
  private closePop: (() => void) | null = null;
  private off = new AbortController();

  constructor(private root: HTMLElement) {
    root.append(this.toasts, this.tip);
    this.tip.hidden = true;
    const o = { signal: this.off.signal };
    root.addEventListener('pointerover', (e) => this.tipFor(e.target as Element, 380), o);
    root.addEventListener('pointerdown', () => this.hideTip(), { ...o, capture: true });
    root.addEventListener('focusin', (e) => { const t = e.target as Element; if (t.matches(':focus-visible')) this.tipFor(t, 0); }, o);
    root.addEventListener('focusout', () => this.hideTip(), o);
    root.addEventListener('pointerleave', () => this.hideTip(), o);
  }

  private tipFor(t: Element, delay: number): void {
    const el = t.closest<HTMLElement>('[data-tip]');
    this.hideTip();
    if (!el) return;
    this.tipTimer = window.setTimeout(() => {
      if (!el.isConnected) return;
      fill(this.tip, h('span', { text: el.dataset.tip }), el.dataset.key && h('kbd', { text: el.dataset.key }));
      // dialog modal berada di top layer; tooltip harus ikut masuk ke sana
      (el.closest('dialog') ?? this.root).append(this.tip);
      this.tip.hidden = false;
      const r = el.getBoundingClientRect(), w = this.tip.offsetWidth, hh = this.tip.offsetHeight;
      const side = r.width < 90 && (r.left < 80 || r.right > innerWidth - 80) && r.top > 60;
      let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
      if (side) { x = r.left < 80 ? r.right + 8 : r.left - w - 8; y = r.top + r.height / 2 - hh / 2; } else if (y + hh > innerHeight - 4) y = r.top - hh - 8;
      this.tip.style.transform = `translate(${Math.round(Math.max(6, Math.min(innerWidth - w - 6, x)))}px,${Math.round(y)}px)`;
    }, delay);
  }
  private hideTip(): void { clearTimeout(this.tipTimer); this.tip.hidden = true; }

  toast(text: string, tone: Tone = 'info', ms = 4200): void {
    const t = h('div', { class: 'toast', 'data-tone': tone }, icon(tone === 'bad' ? 'warn' : tone === 'good' ? 'check' : 'info'), h('span', { text }));
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove();
    setTimeout(() => t.remove(), ms);
  }

  /** Dialog modal bawaan peramban: fokus terkurung dan Esc berfungsi. */
  dialog(title: string, body: Child[], o: { class?: string; footer?: (close: () => void) => Child[]; onclose?: () => void } = {}): () => void {
    this.closePopover();
    const id = nextId('d');
    const close = () => d.close();
    const d = h('dialog', { class: `dlg ${o.class ?? ''}`, 'aria-labelledby': id },
      h('header', {}, h('h2', { id, text: title }), h('span', { class: 'strip', 'aria-hidden': 'true' }), iconBtn({ label: 'Tutup', icon: 'close', onclick: close })),
      h('div', { class: 'dlg-b' }, ...body), o.footer && h('footer', {}, ...o.footer(close)));
    d.addEventListener('close', () => { this.hideTip(); this.root.append(this.tip); d.remove(); o.onclose?.(); });
    d.addEventListener('pointerdown', (e) => { if (e.target === d) d.close(); });
    this.root.append(d);
    d.showModal();
    return close;
  }

  confirm(title: string, text: string, ok: string, danger = false): Promise<boolean> {
    return new Promise((res) => {
      let yes = false;
      this.dialog(title, [h('p', { text })], {
        class: 'small', onclose: () => res(yes),
        footer: (close) => [btn({ label: 'Batal', onclick: close }), btn({ label: ok, class: danger ? 'danger' : 'primary', onclick: () => { yes = true; close(); } })],
      });
    });
  }

  ask(title: string, label: string, value: string, ok: string): Promise<string | null> {
    return new Promise((res) => {
      let out: string | null = null;
      const id = nextId('q'), input = h('input', { id, type: 'text', class: 'text', maxlength: 60, autofocus: true });
      input.value = value;
      const submit = (close: () => void) => { const v = input.value.trim(); if (v) { out = v; close(); } else input.focus(); };
      const close = this.dialog(title, [h('label', { class: 'stack', for: id }, h('span', { text: label }), input)], {
        class: 'small', onclose: () => res(out),
        footer: (c) => [btn({ label: 'Batal', onclick: c }), btn({ label: ok, class: 'primary', onclick: () => submit(c) })],
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(close); } });
      input.select();
    });
  }

  /** Popover non modal; hanya satu yang terbuka. */
  popover(anchor: Anchor, content: HTMLElement, o: { label: string; class?: string; side?: 'below' | 'left' | 'right'; onclose?: () => void }): () => void {
    this.closePopover();
    const back = document.activeElement as HTMLElement | null;
    const p = h('div', { class: `pop ${o.class ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': o.label }, content);
    this.root.append(p);
    const place = () => {
      const r = anchor instanceof Element ? anchor.getBoundingClientRect() : new DOMRect(anchor.x, anchor.y, 0, 0);
      const w = p.offsetWidth, hh = p.offsetHeight, gap = anchor instanceof Element ? 8 : 14;
      let x = r.left, y = r.bottom + gap;
      if (o.side === 'left') { x = r.left - w - gap; y = r.top - 12; }
      if (o.side === 'right') { x = r.right + gap; y = r.top - 12; }
      if (o.side !== 'left' && o.side !== 'right' && y + hh > innerHeight - 8 && r.top - gap - hh > 8) y = r.top - gap - hh;
      if (o.side === 'right' && x + w > innerWidth - 8) x = r.left - w - gap;
      p.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - w - 8, x)))}px`;
      p.style.top = `${Math.round(Math.max(8, Math.min(innerHeight - hh - 8, y)))}px`;
    };
    place();
    const ac = new AbortController();
    const close = () => {
      if (ac.signal.aborted) return;
      ac.abort(); p.remove(); this.closePop = null; o.onclose?.();
      if (back?.isConnected && (document.activeElement === document.body || !document.activeElement)) back.focus({ preventScroll: true });
    };
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Node;
      if (!p.contains(t) && !(anchor instanceof Element && anchor.contains(t))) close();
    }, { capture: true, signal: ac.signal });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }, { capture: true, signal: ac.signal });
    window.addEventListener('resize', place, { signal: ac.signal });
    this.closePop = close;
    p.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
    return close;
  }
  closePopover(): void { this.closePop?.(); }
  get popoverOpen(): boolean { return this.closePop !== null; }

  /** Menu vertikal dengan navigasi panah. */
  menu(anchor: Anchor, title: string, items: { label: string; icon?: IconName; note?: string; run: () => void }[], o: { sub?: string; side?: 'below' | 'left' | 'right'; emptyText?: string } = {}): () => void {
    const list = h('div', { class: 'menu', role: 'menu', 'aria-label': title });
    const bs = items.map((i) => h('button', { role: 'menuitem', onclick: () => { close(); i.run(); } }, i.icon && icon(i.icon), h('span', { text: i.label }), i.note && h('small', { text: i.note })));
    list.append(...bs);
    if (!items.length) list.append(h('p', { class: 'mute', text: o.emptyText ?? 'Tidak ada pilihan.' }));
    list.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!d || !bs.length) return;
      e.preventDefault();
      bs[(bs.indexOf(document.activeElement as HTMLButtonElement) + d + bs.length) % bs.length].focus();
    });
    const body = h('div', {}, h('div', { class: 'menu-h' }, h('strong', { text: title }), o.sub && h('small', { text: o.sub })), list);
    const close = this.popover(anchor, body, { label: title, class: anchor instanceof Element ? '' : 'at-point', side: o.side });
    return close;
  }

  dispose(): void { this.off.abort(); this.closePopover(); clearTimeout(this.tipTimer); }
}
