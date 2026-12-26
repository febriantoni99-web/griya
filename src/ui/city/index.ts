/**
 * Antarmuka Mode Kota: alat, kartu rincian, peta kecil, petunjuk, panduan, dan daftar panel untuk dock.
 * Semua data dan tindakan lewat ctx.game.city (CityGame); berkas di folder ini tidak menyimpan keadaan kota.
 */
import './city.css';
import { ERAS, type CityEvent, type Era } from '../../city/types';
import type { Ctx, Dirty, Part } from '../context';
import { h, iconBtn, setAttr, setText, show } from '../dom';
import { moodIcon, num, rupiah, rupiahShort } from '../format';
import { icon, setIcon, type IconName } from '../icons';
import { createCityCard } from './card';
import { careerPanel } from './career';
import { claimable, dailyNet, leaderTitle, OVERLAY, pendingEvents, signedRp } from './kit';
import { createMinimap } from './minimap';
import { createGuide, eraDialog, eventDialog } from './moments';
import { onlinePanel } from './online';
import { budgetPanel, cityPanel, missionPanel, newsPanel, policyPanel, projectPanel } from './panels';
import { peoplePanel } from './people';
import { CITY_GROUPS, createCityTools } from './tools';

export interface CityPanel { id: string; label: string; icon: IconName; title: string; part: Part; badge?: () => number }
/** Panel kanan Mode Kota. */
export function cityPanels(ctx: Ctx): CityPanel[] {
  const g = ctx.game.city, seen = { kabar: -1, bersama: g.net.chat.length };
  const lastNews = () => g.sim.state.news.reduce((m, n) => Math.max(m, n.id), 0);
  /** jumlah kabar baru sejak panelnya terakhir dilihat */
  const unread = (part: Part, now: () => number, key: keyof typeof seen, count: () => number) => () => { if (part.el.isConnected || seen[key] < 0 || now() < seen[key]) seen[key] = now(); return count(); };
  const news = newsPanel(ctx), online = onlinePanel(ctx);
  return [
    { id: 'kota', label: 'Kota', icon: 'city', title: 'Kota', part: cityPanel(ctx, (uid) => void eventDialog(ctx, uid)), badge: () => pendingEvents(g).length },
    { id: 'anggaran', label: 'Anggaran', icon: 'coin', title: 'Anggaran', part: budgetPanel(ctx) },
    { id: 'kebijakan', label: 'Kebijakan', icon: 'policy', title: 'Kebijakan', part: policyPanel(ctx) },
    { id: 'proyek', label: 'Proyek', icon: 'crane', title: 'Proyek kota', part: projectPanel(ctx) },
    { id: 'misi', label: 'Misi', icon: 'flag', title: 'Misi pemimpin', part: missionPanel(ctx), badge: () => (g.player.leader ? claimable(g).length : 0) },
    { id: 'karier', label: 'Karier', icon: 'briefcase', title: 'Karier', part: careerPanel(ctx) },
    { id: 'warga', label: 'Warga', icon: 'people', title: 'Warga', part: peoplePanel(ctx) },
    { id: 'bersama', label: 'Bersama', icon: 'globe', title: 'Main bersama', part: online, badge: unread(online, () => g.net.chat.length, 'bersama', () => g.net.chat.length - seen.bersama) },
    { id: 'kabar', label: 'Kabar', icon: 'bell', title: 'Kabar kota', part: news, badge: unread(news, lastNews, 'kabar', () => g.sim.state.news.filter((n) => n.id > seen.kabar).length) },
  ];
}

/** Ringkasan kota di bilah atas; tiap angka membuka panelnya. */
export function createCityStats(ctx: Ctx): Part {
  const { game } = ctx, g = game.city;
  const stat = (cls: string, tip: string, dock: string, ...kids: Node[]) => h('button', { class: `cst ${cls}`, 'data-tip': tip, onclick: () => ctx.openDock(dock) }, ...kids);
  const name = h('strong'), era = h('small'), pop = h('strong'), popS = h('small', { text: 'warga' }), cash = h('strong'), net = h('small'), mood = icon('moodOk'), happy = h('strong');
  const bs = { city: stat('cst-n', 'Ringkasan kota', 'kota', name, era), pop: stat('', 'Penduduk', 'kota', pop, popS), cash: stat('cst-c', 'Kas kota dan hasil per hari', 'anggaran', cash, net), mood: stat('cst-m', 'Kebahagiaan warga', 'kota', mood, happy) };
  const el = h('div', { class: 'cstats', role: 'group', 'aria-label': 'Keadaan kota' }, bs.city, bs.pop, bs.cash, bs.mood);
  return {
    el,
    render(d) {
      if (d.has('mode')) show(el, game.mode === 'city');
      if (game.mode !== 'city' || !(d.has('city') || d.has('mode'))) return;
      const s = g.sim.state, day = dailyNet(g), h100 = Math.round(s.stats.happiness);
      setText(name, s.name); setText(era, `${ERAS[s.era]}, ${g.player.leader ? leaderTitle(g) : 'warga kota'}`); setText(pop, num(s.stats.population, 0));
      setText(cash, rupiahShort(s.treasury)); bs.cash.classList.toggle('neg', s.treasury < 0); setText(net, `${signedRp(day)}/hari`); net.className = day < 0 ? 'dn' : 'up';
      setIcon(mood, moodIcon(h100)); setText(happy, String(h100));
      setAttr(bs.city, 'aria-label', `${s.name}, era ${ERAS[s.era]}`); setAttr(bs.pop, 'aria-label', `${num(s.stats.population, 0)} warga`); setAttr(bs.cash, 'aria-label', `Kas kota ${rupiah(s.treasury)}, ${signedRp(day)} per hari`); setAttr(bs.mood, 'aria-label', `Kebahagiaan ${h100} dari 100`);
    },
  };
}

export interface CityUi extends Part { frame(dt: number): void; tick(): void; key(k: string): boolean; enter(): void; dispose(): void }

export function createCityUi(ctx: Ctx): CityUi {
  const { game } = ctx, g = game.city;
  const tools = createCityTools(ctx, () => { if (g.selected) g.select(null); }), card = createCityCard(ctx), map = createMinimap(ctx), guide = createGuide(ctx, (id) => tools.openGroup(id));
  const flag = icon('info'), hint = h('span', { class: 'hint', 'aria-live': 'polite' }), cost = h('b', { class: 'cost' });
  const status = h('div', { class: 'status' }, flag, hint, cost);
  const turn = iconBtn({ label: 'Putar bangunan', icon: 'rotate', key: 'R', onclick: () => rotate() });
  const layT = h('span'), lay = h('button', { class: 'lay', 'aria-label': 'Matikan lapisan peta', 'data-tip': 'Matikan lapisan', onclick: () => g.setOverlay(null) }, icon('layers'), layT, icon('close'));
  const foot = h('footer', { class: 'bottombar cfoot' }, status, turn, lay);
  const el = h('div', { class: 'city-ui' }, tools.el, card.el, map.el, guide.el, foot);
  const rotate = () => g.setTool({ rot: ((g.tool.rot + 1) % 4) as 0 | 1 | 2 | 3 });
  const here = () => game.mode === 'city';

  let moved = true, redraw = true, era: Era | null = null, asked = new Set<number>(), quiet = 0, toolKey = '', pressed = false;
  const MAPPED = new Set<CityEvent['type']>(['roads', 'rails', 'zones', 'regions', 'building', 'removed', 'load']);
  const offs = [
    g.on((w) => {
      if (w === 'tool') { const k = JSON.stringify(g.tool); if (k !== toolKey) { toolKey = k; ctx.mark('cityTool'); } return; }   // petunjuk dibaca tiap frame
      if (w === 'overlay') ctx.mark('cityTool');
      else if (w === 'select') ctx.mark('citySel', 'city');
      else if (w === 'net') ctx.mark('cityNet', 'city', 'sim');
      else moved = true;
    }),
    g.sim.on((e) => {
      if (MAPPED.has(e.type) || (e.type === 'hour' && g.overlay)) redraw = true;
      if (e.type === 'load') { asked = new Set(); era = null; }
      if (e.type === 'era') era = e.era;
      if (e.type === 'news' && here() && e.news.tone !== 'info' && performance.now() > quiet) { quiet = performance.now() + 3000; ctx.over.toast(e.news.text, e.news.tone); }
    }),
  ];
  const ac = new AbortController();
  window.addEventListener('pointerdown', () => { pressed = true; }, { capture: true, signal: ac.signal });
  for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, () => { pressed = false; }, { capture: true, signal: ac.signal });

  /** Dialog tidak pernah memotong seretan atau dialog lain. */
  function moments(): void {
    if (era !== null) {
      if (!here()) { ctx.over.toast(`${g.sim.state.name} naik ke era ${ERAS[era]}.`, 'good', 7000); era = null; return; }
      if (busy()) return;
      const e = era; era = null; eraDialog(ctx, e); return;
    }
    const next = pendingEvents(g).find((e) => !asked.has(here() ? e.uid : -e.uid));
    if (!next) return;
    if (!here()) { asked.add(-next.uid); ctx.over.toast(`Kota butuh keputusanmu: ${g.events.find((q) => q.id === next.id)?.name}. Tekan K untuk membuka Mode Kota.`, 'info', 7000); return; }
    if (busy()) return;
    asked.add(next.uid); asked.add(-next.uid);
    if (g.player.leader) eventDialog(ctx, next.uid);
  }
  const busy = () => pressed || ctx.over.popoverOpen || !!document.querySelector('dialog[open]');

  return {
    el,
    render(d: ReadonlySet<Dirty>) {
      if (d.has('mode')) show(el, here());
      if (!here()) return;
      if (d.has('citySel') && g.selected && tools.open) tools.openGroup(null);
      tools.render(d); card.render(d);
      if (d.has('cityTool') || d.has('mode')) { show(turn, g.tool.id === 'bangun'); show(lay, g.overlay !== null); if (g.overlay) setText(layT, `Lapisan ${OVERLAY[g.overlay].label.toLowerCase()}`); }
    },
    /** 4x per detik di semua mode: perubahan simulasi digabung supaya panel tidak digambar tiap langkah */
    tick() {
      if (moved) { moved = false; ctx.mark('city'); }
      if (redraw && here()) { redraw = false; map.stale(); }
      moments();
      if (here()) guide.check();
    },
    frame(dt) {
      if (!here()) return;
      const q = g.hint;
      setText(hint, q.text); setText(cost, q.cost ? `Biaya ${rupiahShort(q.cost)}` : ''); show(cost, !!q.cost);
      setIcon(flag, q.ok ? 'info' : 'warn'); status.classList.toggle('bad', !q.ok);
      map.frame(dt); card.frame();
    },
    key(k) {
      if (k === 'escape') { if (tools.escape()) return true; if (g.selected) { g.select(null); return true; } if (g.overlay) { g.setOverlay(null); return true; } return false; }
      if (k === 'v') { tools.openGroup(null); g.setTool({ id: 'pilih' }); return true; }
      if (k === 'x') { tools.el.querySelectorAll<HTMLElement>('.rail-b')[1].click(); return true; }
      if (k === 'r' && g.tool.id === 'bangun') { rotate(); return true; }
      if (k === 'm') { map.toggle(); return true; }
      const q = CITY_GROUPS.find((x) => x.key.toLowerCase() === k);
      if (q) { tools.openGroup(q.id); return true; }
      return false;
    },
    enter() { redraw = true; guide.begin(); },
    dispose() { ac.abort(); for (const f of offs) f(); },
  };
}
