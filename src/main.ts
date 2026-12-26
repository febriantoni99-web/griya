import { createGame, type Game } from './game';
import { startOffline } from './platform';
import { mountUi, type UiHandle } from './ui/ui';

declare global {
  // Pegangan untuk QA dan pengukuran performa dari konsol.
  interface Window { griya?: Game }
}

const canvas = document.querySelector<HTMLCanvasElement>('#dunia')!;
const root = document.querySelector<HTMLElement>('#ui')!;
const boot = document.querySelector<HTMLElement>('#boot')!;
const bootText = boot.querySelector<HTMLElement>('p')!;

try {
  let ui: UiHandle | null = null;
  const game = await createGame(canvas, (done, total, label) => {
    if (ui) ui.setLoading(label, done, total); else bootText.textContent = label;
  });
  const mounted = (ui = mountUi(game, root));
  game.onItemClick = (x, y, item) => mounted.openActionMenu(x, y, item);
  game.addFrame((dt) => mounted.update(dt));
  window.griya = game;
  game.engine.start();
  boot.remove();
  startOffline();
} catch (err) {
  console.error(err);
  bootText.textContent = err instanceof Error ? err.message : 'Game gagal dimuat.';
  boot.dataset.error = '1';
}
