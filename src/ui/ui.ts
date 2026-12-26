/**
 * Antarmuka Griya.
 *   const ui = mountUi(game, root);
 *   ui.update(dt)                    tiap frame; DOM hanya disentuh untuk bagian yang berubah
 *   ui.openActionMenu(x, y, item)    menu interaksi pada koordinat klik (mode Hidup)
 *   ui.setLoading(label, done, n)    progres pada layar memuat; label null = tutup
 *   ui.showMenu()                    menu utama (juga tampil saat pertama dipasang)
 */
import './style.css';
import type { GameApi, Item, SimState, WallView } from '../contracts';
import { createStatusbar, createTopbar } from './bars';
import { createCityStats, createCityUi } from './city';
import { Ctx, type Dirty, type Part } from './context';
import { createDock } from './dock';
import { h } from './dom';
import { createLive } from './live';
import { createScreens } from './menu';
import { Overlay } from './overlay';
import { residents } from './people';
import { createToolbox, GROUPS } from './toolbox';
import { createTouch, isTouch, touchScale } from './touch';

export interface UiHandle {
  update(dt: number): void;
  dispose(): void;
  openActionMenu(clientX: number, clientY: number, item: Item): void;
  setLoading(label: string | null, done?: number, total?: number): void;
  showMenu(): void;
}

const FREE_DIGITS = new Set(['select', 'item', 'opening', 'paint', 'delete', 'eyedropper', 'utility']);

export function mountUi(game: GameApi, root: HTMLElement): UiHandle {
  root.classList.add('gr');
  const hud = h('div', { class: 'hud-all' });
  root.append(hud);
  const over = new Overlay(root), ctx = new Ctx(game, over);
  const resize = () => { document.documentElement.style.fontSize = `${16 * ctx.prefs.scale * touchScale()}px`; };
  resize();
  if (isTouch()) root.classList.add('touch');
  if (ctx.prefs.quality) game.engine.setQuality(ctx.prefs.quality);

  let heldSpeed: SimState['speed'] | null = null;
  const screens = createScreens(ctx, {
    onshow() { over.closePopover(); hud.inert = true; heldSpeed = ctx.online ? null : game.sim.state.speed; if (!ctx.online) game.sim.setSpeed(0); game.build.setEnabled(false); },   // kota bersama tidak dijeda oleh satu pemain
    onhide(entered, together) {
      hud.inert = false; if (heldSpeed !== null) game.sim.setSpeed(entered ? 1 : heldSpeed); heldSpeed = null; game.build.setEnabled(game.mode === 'build');
      if (together) { game.setMode('city'); ctx.openDock('bersama'); }
      if (game.mode === 'city') city?.enter();
      all();
    },
  });
  const city = game.city ? createCityUi(ctx) : null;
  const top = createTopbar(ctx, { menu: screens.pause, help: screens.help }, city && createCityStats(ctx));
  const tools = createToolbox(ctx), dock = createDock(ctx), live = createLive(ctx), status = createStatusbar(ctx), touch = isTouch() ? createTouch(ctx) : null;
  const parts: Part[] = [top, tools, dock, live, status, ...(city ? [city] : []), ...(touch ? [touch] : [])];
  hud.append(top.el, tools.el, live.el, ...(city ? [city.el] : []), dock.el, status.el, ...(touch ? [touch.el] : []));
  root.append(screens.el);
  ctx.openDock = (id) => { if (dock.open !== id) dock.toggle(id); };
  let shown = false;

  const all = () => ctx.mark('mode', 'doc', 'selection', 'tool', 'status', 'level', 'view', 'character', 'sim', 'money', 'analysis', 'tick', 'second', 'city', 'cityTool', 'citySel', 'cityNet');
  let analyseIn = 0, lastMode: string | null = null;

  /** Mode baru: samakan pilihan tampilan dengan yang dipasang game saat berganti mode. */
  function enterMode(): void {
    if (lastMode === game.mode) return;
    lastMode = game.mode;
    hud.dataset.mode = game.mode;
    over.closePopover();
    ctx.isolate = true; ctx.roof = false; ctx.pipes = false; ctx.walls = 'cutaway';
    tools.el.hidden = game.mode !== 'build';
    if (game.mode === 'build') ctx.setLevel(game.build.level); else tools.openGroup(null);
    if (game.mode === 'live') followCharacter();
    if (game.mode === 'city' && shown) city?.enter();
    ctx.applyView();
  }
  let followed: string | null | undefined;
  function followCharacter(): void {
    const { store } = game, c = game.activeCharacter ? game.sim.state.characters[game.activeCharacter] : undefined;
    ctx.level = c?.level ?? store.levelsSorted().find((l) => l.index === 0)?.id ?? null;
    followed = `${c?.id}:${c?.level}`;
    ctx.applyView(); ctx.mark('level');
  }

  const offs = [
    game.on((w) => {
      if (w === 'mode') { enterMode(); all(); }
      if (w === 'character') { ctx.mark('character', 'sim'); if (game.mode === 'live') followCharacter(); }
      if (w === 'loaded') { ctx.unsaved = false; lastMode = null; enterMode(); analyseIn = 0.01; all(); }
      if (w === 'doc') {
        ctx.mark('doc', 'selection'); ctx.unsaved = true; analyseIn ||= 0.35;
        if (ctx.level && !game.store.get('levels', ctx.level)) ctx.setLevel(game.store.levelsSorted()[0]?.id ?? null);
      }
    }),
    game.build.onSelection(() => ctx.mark('selection')),
    game.build.onTool(() => { ctx.mark('tool'); if (game.mode === 'build' && ctx.level !== game.build.level) { ctx.level = game.build.level; ctx.applyView(); ctx.mark('level'); } }),
    game.sim.on((ev) => {
      ctx.mark('sim'); if (ev.type === 'money') ctx.mark('money');
      if (ev.type === 'hour') ctx.unsaved = true;
      const n = ev.type === 'notify' ? game.sim.state.notifications.at(-1) : undefined;
      if (n && !screens.visible) over.toast(n.text, n.tone);
    }),
  ];

  /* ---------------------------------------------------------------- pintasan */
  let resume: SimState['speed'] = 1;
  function stepLevel(d: number): void {
    const lv = game.store.levelsSorted(), i = lv.findIndex((l) => l.id === ctx.level);
    const next = lv[Math.max(0, Math.min(lv.length - 1, (i < 0 ? lv.length : i) + d))];
    if (next) ctx.setLevel(next.id);
  }
  const WALLS: WallView[] = ['full', 'cutaway', 'down'];
  function shortcut(e: KeyboardEvent): boolean {
    const { build, sim } = game, k = e.key.toLowerCase(), b = game.mode === 'build', c = game.mode === 'city', ctrl = e.ctrlKey || e.metaKey;
    if (ctrl) {
      if (k === 's') { void ctx.saveGame(e.shiftKey); return true; }
      if (!b) return false;
      if (k === 'z') { ctx.history(e.shiftKey ? 'redo' : 'undo'); return true; }
      if (k === 'y') { ctx.history('redo'); return true; }
      if (k === 'c' && build.selection.length) { build.copy(); return true; }
      if (k === 'v') { build.paste(); return true; }
      if (k === 'd') { build.duplicate(); return true; }
      return false;
    }
    if (e.altKey) return false;
    if (k === 'escape') {
      if (b && build.tool !== 'select') { build.setTool('select'); return true; }
      if (b && build.selection.length) { build.select([]); return true; }
      if (c && city?.key(k)) return true;
      if (game.engine.cameraMode === 'walk') { ctx.setCamera('orbit'); return true; }
      screens.pause(); return true;
    }
    if (k === 'f1') { screens.help(); return true; }
    if (k === 'b') { game.setMode(b ? 'live' : 'build'); return true; }
    if (k === 'h') { if (game.mode !== 'live') game.setMode('live'); return true; }
    if (k === 'k' && city) { if (!c) game.setMode('city'); return true; }
    if (k === ' ' && !b) { const s = ctx.speed; if (s) resume = s; ctx.setSpeed(s ? 0 : resume); return true; }
    if (c) {
      if (k === ',' || k === '.') { ctx.setSpeed(Math.max(0, Math.min(3, ctx.speed + (k === '.' ? 1 : -1))) as SimState['speed']); return true; }
      return city!.key(k);
    }
    if (k === 'pageup') { stepLevel(1); return true; }
    if (k === 'pagedown') { stepLevel(-1); return true; }
    if (k === 't') { ctx.walls = WALLS[(WALLS.indexOf(ctx.walls) + 1) % 3]; ctx.applyView(); return true; }
    if (k === 'o') { ctx.setCamera('orbit'); return true; }
    if (k === 'p') { ctx.setCamera('plan'); return true; }
    if (k === 'j') { ctx.setCamera('walk'); return true; }
    if (b) {
      if (k === 'v') { build.setTool('select'); return true; }
      if (k === 'x') { build.setTool('delete'); return true; }
      if (k === '/') { tools.focusSearch(); return true; }
      if (k === 'delete' && build.selection.length) { build.remove(); return true; }
      if (k === 'r' && build.selection.length) { build.rotate(e.shiftKey ? -45 : 45); return true; }
      // angka dipakai untuk mengetik ukuran saat menggambar
      const g = FREE_DIGITS.has(build.tool) ? GROUPS.find((q) => q.key === k) : undefined;
      if (g) { tools.openGroup(g.id); return true; }
      return false;
    }
    if (k === '1' || k === '2' || k === '3') { ctx.setSpeed(Number(k) as SimState['speed']); return true; }
    if (k === 'n') { const r = residents(sim.state), i = r.findIndex((c) => c.id === game.activeCharacter); if (r.length) game.setActiveCharacter(r[(i + 1) % r.length].id); return true; }
    if (k === 'c' || k === 'm') { root.querySelector<HTMLElement>(k === 'c' ? '.who .ibtn' : '.map-b')?.click(); return true; }
    return false;
  }
  const ac = new AbortController(), sig = { signal: ac.signal };
  // Terdaftar di fase bubble: bila alat bangun sudah menangani tombol (preventDefault), UI diam.
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || screens.visible || root.querySelector('dialog[open]')) return;
    if (shortcut(e)) e.preventDefault();
  }, sig);
  window.addEventListener('resize', resize, sig);
  window.addEventListener('beforeunload', (e) => { if (ctx.unsaved && !screens.visible) e.preventDefault(); }, sig);

  /* Masukan pada UI tidak diteruskan ke dunia 3D. pointerup/move dibiarkan agar seretan dari kanvas dapat selesai. */
  for (const t of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'touchstart'] as const) root.addEventListener(t, (e) => e.stopPropagation(), sig);
  root.addEventListener('wheel', (e) => { e.stopPropagation(); if (e.ctrlKey) e.preventDefault(); }, { ...sig, passive: false });
  root.addEventListener('contextmenu', (e) => { if (!(e.target as Element).closest('input')) e.preventDefault(); }, sig);
  root.addEventListener('keydown', (e) => {
    const t = e.target as Element, typing = t.matches('input,textarea,select'), ctrlS = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's';
    const own = /^(Enter| |Tab|Arrow|Home|End)/.test(e.key);
    if (screens.visible || t.closest('dialog') || (typing && !ctrlS && e.key !== 'F1') || own) e.stopPropagation();
  }, sig);
  // Setelah klik tetikus, kembalikan papan ketik ke dunia (Spasi = jeda, bukan menekan tombol lagi)
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b && e.detail > 0 && !b.closest('dialog,.pop,.screen') && !over.popoverOpen) b.blur();
  }, sig);

  let tick = 0, second = 0;
  function analyse(): void {
    analyseIn = 0;
    try { ctx.issues = game.issues(); ctx.cost = game.houseCost(); } catch (err) { console.error('Analisis rumah gagal', err); }
    ctx.mark('analysis');
  }
  function update(dt: number): void {
    tick += dt; second += dt;
    if (tick >= 0.25) {
      tick = 0; ctx.mark('tick');
      if (!screens.visible) city?.tick();
      const c = game.activeCharacter ? game.sim.state.characters[game.activeCharacter] : undefined;
      if (game.engine.cameraMode === 'walk') {   // penunjuk lantai mengikuti lantai yang sedang diinjak
        const foot = game.engine.camera.position.y - 1.2;
        const on = game.store.levelsSorted().filter((l) => l.elevation <= foot).at(-1);
        if (on && on.id !== ctx.level) ctx.setLevel(on.id);
      } else if (game.mode === 'live' && followed !== `${c?.id}:${c?.level}`) followCharacter();
    }
    if (second >= 1) { second = 0; ctx.mark('second'); }
    if (analyseIn > 0 && (analyseIn -= dt) <= 0) analyse();
    if (screens.visible) return;
    shown = true;
    city?.frame(dt);
    const d: ReadonlySet<Dirty> | null = ctx.flush();
    if (d) for (const p of parts) p.render(d);
  }

  ctx.unsaved = false;
  enterMode(); analyseIn = 0.05; all();
  screens.home();
  return {
    update,
    openActionMenu: live.openActionMenu,
    setLoading: screens.loading,
    showMenu: screens.home,
    dispose() {
      ac.abort(); for (const f of offs) f();
      city?.dispose(); status.dispose(); tools.dispose(); dock.dispose(); over.dispose();
      root.replaceChildren(); root.classList.remove('gr');
    },
  };
}
