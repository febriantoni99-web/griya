/** Tombol layar sentuh: putar, batal, dan tuas jalan. Hanya tampil di perangkat tanpa tetikus. */
import type { Ctx, Dirty, Part } from './context';
import { h, show } from './dom';
import { icon } from './icons';

export const isTouch = (): boolean => matchMedia('(pointer: coarse) and (hover: none)').matches;
/** Ukuran dasar huruf supaya antarmuka desktop muat di layar ponsel mendatar. */
export function touchScale(): number {
  if (!isTouch()) return 1;
  return Math.max(0.62, Math.min(1, innerWidth / 1280, innerHeight / 620));
}

export function createTouch(ctx: Ctx): Part {
  const { game } = ctx, press = (key: string, code: string) => { window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true })); };
  const button = (label: string, ic: Parameters<typeof icon>[0], run: () => void) => h('button', { class: 'tc-b', 'aria-label': label, onclick: run }, icon(ic), h('span', { text: label }));
  const turn = button('Putar', 'rotate', () => press('r', 'KeyR')), cancel = button('Batal', 'close', () => press('Escape', 'Escape'));
  const done = button('Selesai', 'check', () => press('Enter', 'Enter'));
  const knob = h('i'), stick = h('div', { class: 'tc-stick', role: 'application', 'aria-label': 'Tuas jalan' }, knob);
  let id = -1;
  const move = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect(), k = r.width / 2;
    let x = (e.clientX - r.left - k) / k, y = (e.clientY - r.top - k) / k;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * k * 0.6}px,${y * k * 0.6}px)`;
    game.engine.walkStick(x, -y);
  };
  const stop = () => { id = -1; knob.style.transform = ''; game.engine.walkStick(0, 0); };
  stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); move(e); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  for (const t of ['pointerup', 'pointercancel'] as const) stick.addEventListener(t, stop);
  const el = h('div', { class: 'tc' }, stick, h('div', { class: 'tc-r' }, turn, done, cancel));
  return {
    el,
    render(d: ReadonlySet<Dirty>) {
      if (!(d.has('mode') || d.has('tool') || d.has('selection') || d.has('cityTool') || d.has('view') || d.has('tick'))) return;
      const m = game.mode, b = m === 'build', city = game.city?.tool, walk = game.engine.cameraMode === 'walk', drawing = b && game.build.tool !== 'select';
      show(stick, walk); if (!walk && id >= 0) stop();
      show(turn, !walk && ((b && (game.build.selection.length > 0 || drawing)) || (m === 'city' && city?.id === 'bangun')));
      show(done, !walk && drawing);
      show(cancel, walk || drawing || (b && game.build.selection.length > 0) || (m === 'city' && !!city && city.id !== 'pilih'));
    },
  };
}
