/** Bilah atas (mode, waktu, cuaca, uang) dan bilah bawah (petunjuk, ukuran, biaya, tampilan, kamera). */
import type { CameraMode, GameMode, SimState, WallView } from '../contracts';
import type { Ctx, Dirty, Part } from './context';
import { h, iconBtn, seg, selectField, setAttr, setText, show } from './dom';
import { dayName } from './dock';
import { clock, dayOf, hourOf, meters, rupiah, rupiahShort, WEATHER } from './format';
import { icon, mark, setIcon } from './icons';

export function createTopbar(ctx: Ctx, act: { menu(): void; help(): void }, city: Part | null = null): Part {
  const { game } = ctx, { sim, store } = game;
  const mode = seg<GameMode>({ label: 'Mode permainan', class: 'mode', value: game.mode, onpick: (m) => game.setMode(m), options: [{ value: 'build', label: 'Bangun', icon: 'build', key: 'B' }, { value: 'live', label: 'Hidup', icon: 'live', key: 'H' }, ...(city ? [{ value: 'city' as const, label: 'Kota', icon: 'city' as const, key: 'K' }] : [])] });
  const time = h('strong', { class: 'time' }), day = h('span', { class: 'day' }), sky = icon('cerah'), sky2 = h('span', { class: 'sky-t' }), temp = h('span', { class: 'temp' });
  const weather = h('div', { class: 'weather' }, sky, sky2, temp);
  const speed = seg<SimState['speed']>({ label: 'Kecepatan waktu', class: 'speed', value: ctx.speed, onpick: (v) => ctx.setSpeed(v), options: [
    { value: 0, label: 'Jeda', icon: 'pause', key: 'Spasi', iconOnly: true }, { value: 1, label: 'Normal', icon: 'play', key: '1', iconOnly: true }, { value: 2, label: 'Cepat', icon: 'play2', key: '2', iconOnly: true }, { value: 3, label: 'Sangat cepat', icon: 'play3', key: '3', iconOnly: true }] });
  const undo = iconBtn({ label: 'Urungkan', icon: 'undo', key: 'Ctrl+Z', onclick: () => ctx.history('undo') });
  const redo = iconBtn({ label: 'Ulangi', icon: 'redo', key: 'Ctrl+Y', onclick: () => ctx.history('redo') });
  const hist = h('div', { class: 'hist' }, undo, redo);
  const long = h('span', { class: 'm-long' }), short = h('span', { class: 'm-short' }), delta = h('span', { class: 'm-delta', 'aria-hidden': 'true' });
  const money = h('button', { class: 'money', 'data-tip': 'Keuangan', onclick: () => ctx.openDock(game.mode === 'live' ? 'finance' : game.mode === 'city' ? 'karier' : 'cost') }, icon('wallet'), long, short, delta);
  const save = iconBtn({ label: 'Simpan', icon: 'save', key: 'Ctrl+S', class: 'save', onclick: () => void ctx.saveGame() });
  const fps = h('span', { class: 'fps', 'data-tip': 'Penghitung FPS' });
  const el = h('header', { class: 'topbar' },
    h('button', { class: 'brand', 'aria-label': 'Menu utama', 'data-tip': 'Menu', 'data-key': 'Esc', onclick: act.menu }, mark(), h('span', { text: 'Griya' })), mode.el,
    h('div', { class: 'clock' }, time, day), weather, speed.el, hist, city?.el, h('span', { class: 'grow' }), fps, money, save, iconBtn({ label: 'Bantuan pintasan', icon: 'help', key: 'F1', onclick: act.help }), iconBtn({ label: 'Menu', icon: 'menu', onclick: act.menu }));
  let seen = sim.state.money, hide = 0;
  return {
    el,
    render(d: ReadonlySet<Dirty>) {
      const s = sim.state;
      if (d.has('mode')) { mode.set(game.mode); show(hist, game.mode === 'build'); setAttr(money, 'data-tip', game.mode === 'city' ? 'Uang keluargamu' : 'Keuangan'); }
      city?.render(d);
      if (d.has('tick') || d.has('sim')) {
        // kota punya hitungan harinya sendiri; jamnya selalu sama dengan jam rumah
        const n = dayOf(game.mode === 'city' ? game.city.sim.state.minutes : s.minutes), hr = hourOf(s.minutes), night = hr < 5.5 || hr >= 18.2;
        setText(time, clock(s.minutes)); setText(day, `${dayName(n)}, hari ${n}`);
        setIcon(sky, s.weather.kind === 'cerah' && night ? 'malam' : s.weather.kind); setText(sky2, WEATHER[s.weather.kind]); setText(temp, `${Math.round(s.weather.temperature)}°`);
        speed.set(ctx.speed); speed.el.classList.toggle('shared', !ctx.canSpeed);
      }
      if (d.has('money') || d.has('sim') || d.has('tick')) {
        if (s.money !== seen) {
          const diff = s.money - seen; seen = s.money;
          if (Math.abs(diff) < 1e9) { setText(delta, `${diff > 0 ? '+' : ''}${rupiahShort(diff)}`); delta.className = `m-delta on ${diff > 0 ? 'in' : 'out'}`; clearTimeout(hide); hide = window.setTimeout(() => { delta.className = 'm-delta'; }, 2200); }
        }
        setText(long, rupiah(s.money)); setText(short, rupiahShort(s.money)); setAttr(money, 'aria-label', `Uang ${rupiah(s.money)}`); money.classList.toggle('neg', s.money < 0);
      }
      if (d.has('doc') || d.has('money') || d.has('mode')) {
        undo.disabled = !store.canUndo; redo.disabled = !store.canRedo;
        setAttr(undo, 'data-tip', store.undoLabel ? `Urungkan: ${store.undoLabel}` : 'Urungkan'); setAttr(redo, 'data-tip', store.redoLabel ? `Ulangi: ${store.redoLabel}` : 'Ulangi');
        save.classList.toggle('unsaved', ctx.unsaved); setAttr(save, 'aria-label', ctx.unsaved ? 'Simpan, ada perubahan belum tersimpan' : 'Simpan');
      }
      if (d.has('second')) {
        show(fps, ctx.prefs.fps);
        if (ctx.prefs.fps) { const t = game.engine.stats(); setText(fps, `${Math.round(t.fps)} FPS`); setAttr(fps, 'data-tip', `${t.frameMs.toFixed(1)} ms, ${t.drawCalls} draw call, ${Math.round(t.triangles / 1000)} rb segitiga`); }
      }
    },
  };
}

export function createStatusbar(ctx: Ctx): Part & { dispose(): void } {
  const { game } = ctx, { build, engine } = game;
  let st = { hint: 'Klik objek untuk memilih. Buka kelompok alat di kiri untuk mulai membangun.', measure: '', valid: true, cost: 0 };
  const off = build.onStatus((s) => { st = s; ctx.mark('status'); });
  const flag = icon('info'), hint = h('span', { class: 'hint' }), measure = h('b', { class: 'measure' }), cost = h('b', { class: 'cost' });
  const status = h('div', { class: 'status' }, flag, hint, measure, cost);
  const GRID = [1, 0.5, 0.25, 0.1, 0.05, 0], ANGLE = [90, 45, 30, 15, 5, 0];
  const grid = selectField('Grid', GRID.map((g) => ({ value: String(g), label: g ? `Grid ${meters(g)}` : 'Grid bebas' })), String(build.options.grid), (v) => build.setOptions({ grid: Number(v) }), true);
  const angle = selectField('Kunci sudut', ANGLE.map((a) => ({ value: String(a), label: a ? `Sudut ${a}°` : 'Sudut bebas' })), String(build.options.angleSnap), (v) => build.setOptions({ angleSnap: Number(v) }), true);
  const snap = h('div', { class: 'snap' }, grid.el, angle.el);
  const walls = seg<WallView>({ label: 'Tampilan dinding', value: ctx.walls, onpick: (v) => { ctx.walls = v; ctx.applyView(); }, options: [{ value: 'full', label: 'Dinding utuh', icon: 'wallsFull', key: 'T', iconOnly: true }, { value: 'cutaway', label: 'Dinding depan terpotong', icon: 'wallsCut', key: 'T', iconOnly: true }, { value: 'down', label: 'Dinding turun', icon: 'wallsDown', key: 'T', iconOnly: true }] });
  const iso = iconBtn({ label: 'Hanya lantai ini', icon: 'isolate', onclick: () => { ctx.isolate = !ctx.isolate; ctx.applyView(); } });
  const pipes = iconBtn({ label: 'Tampilkan jaringan utilitas', icon: 'pipes', onclick: () => { ctx.pipes = !ctx.pipes; ctx.applyView(); } });
  const cam = seg<CameraMode>({ label: 'Kamera', value: engine.cameraMode, onpick: (v) => ctx.setCamera(v), options: [{ value: 'orbit', label: 'Kamera 3D', icon: 'cam3d', key: 'O', iconOnly: true }, { value: 'plan', label: 'Denah dari atas', icon: 'plan', key: 'P', iconOnly: true }, { value: 'walk', label: 'Jalan kaki', icon: 'walk', key: 'J', iconOnly: true }] });
  const el = h('footer', { class: 'bottombar' }, status, snap, h('div', { class: 'views' }, walls.el, iso, pipes, cam.el));
  return {
    el,
    render(d) {
      if (d.has('mode')) { const b = game.mode === 'build'; show(el, game.mode !== 'city'); show(status, b); show(snap, b); show(iso, b); show(pipes, b); }
      if (d.has('status') || d.has('mode')) {
        setText(hint, st.hint); setText(measure, st.measure); show(measure, !!st.measure);
        setText(cost, st.cost ? rupiahShort(st.cost) : ''); show(cost, !!st.cost);
        setIcon(flag, st.valid ? 'info' : 'warn'); status.classList.toggle('bad', !st.valid);
      }
      if (d.has('tool')) { grid.set(String(build.options.grid)); angle.set(String(build.options.angleSnap)); }
      if (d.has('view') || d.has('mode')) { walls.set(ctx.walls); cam.set(engine.cameraMode); setAttr(iso, 'aria-pressed', String(ctx.isolate)); setAttr(pipes, 'aria-pressed', String(ctx.pipes)); }
    },
    dispose: off,
  };
}
