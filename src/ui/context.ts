/** Keadaan bersama komponen UI + penanda kotor. Komponen hanya digambar ulang saat bagiannya berubah. */
import type { CameraMode, GameApi, Id, Issue, Kind, Quality, SimState, WallView } from '../contracts';
import type { Tx } from '../building/store';
import type { Overlay } from './overlay';

export type Dirty =
  | 'mode' | 'doc' | 'selection' | 'tool' | 'status' | 'level' | 'view' | 'character' | 'sim' | 'money'
  | 'analysis'   // masalah + biaya sudah dihitung ulang (ditunda setelah dokumen berubah)
  | 'city' | 'cityTool' | 'citySel' | 'cityNet'   // Mode Kota: keadaan (dibatasi 4x per detik), alat dan lapisan, pilihan, main bersama
  | 'tick'       // 4x per detik
  | 'second';    // 1x per detik

export interface Part { el: HTMLElement; render(d: ReadonlySet<Dirty>): void }

export interface Prefs { quality: Quality | null; fps: boolean; scale: number }
const KEY = 'griya-ui';
export function loadPrefs(): Prefs {
  const base: Prefs = { quality: null, fps: false, scale: innerWidth >= 2400 ? 1.2 : 1 };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>) }; } catch { return base; }
}
export function storePrefs(p: Prefs): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* penyimpanan diblokir */ } }

export type Ref = { kind: Kind; id: Id };

export class Ctx {
  private dirty = new Set<Dirty>();
  prefs = loadPrefs();
  /** level null = semua lantai (hanya mode Hidup) */
  level: Id | null = null;
  isolate = false;
  roof = false;
  pipes = false;
  walls: WallView;
  issues: Issue[] = [];
  cost: { total: number; byCategory: Record<string, number> } = { total: 0, byCategory: {} };
  save: { id: Id; name: string } | null = null;
  unsaved = false;
  /** diisi ui.ts */
  openDock: (id: string | null) => void = () => undefined;

  private hint = '';
  constructor(readonly game: GameApi, readonly over: Overlay) {
    this.walls = game.view.wallView;
    game.build.onStatus((s) => { this.hint = s.hint; });
  }

  /** Semua suntingan panel lewat sini. Penolakan (uang kurang, keluar kavling) dijelaskan controller lewat status. */
  edit(label: string, fn: (tx: Tx) => void): void {
    try { if (!this.game.build.transact(label, fn)) this.over.toast(this.hint || 'Perubahan ini tidak dapat dilakukan.', 'bad'); } catch (err) { console.error(err); this.over.toast('Perubahan tidak dapat diterapkan.', 'bad'); }
  }

  history(dir: 'undo' | 'redo'): void { if (!this.game.build[dir]()) this.over.toast(this.hint, 'bad'); }

  mark(...d: Dirty[]): void { for (const k of d) this.dirty.add(k); }
  flush(): ReadonlySet<Dirty> | null {
    if (!this.dirty.size) return null;
    const d = this.dirty;
    this.dirty = new Set();
    return d;
  }

  setLevel(id: Id | null): void {
    this.level = id;
    if (id && this.game.build.level !== id) this.game.build.setLevel(id);
    const lv = id && this.game.store.get('levels', id);
    if (lv) this.game.engine.setFocusHeight(lv.elevation + 1);
    this.applyView();
    this.mark('level');
  }
  setCamera(m: CameraMode): void { this.game.engine.setCameraMode(m); this.applyView(); }
  /** Kecepatan waktu; saat main bersama satu kecepatan untuk semua dan hanya pemimpin yang mengaturnya. */
  get online(): boolean { return this.game.city?.net.status === 'online'; }
  get speed(): SimState['speed'] { return this.online ? this.game.city.net.speed : this.game.sim.state.speed; }
  get canSpeed(): boolean { return !this.online || this.game.city.player.leader; }
  setSpeed(s: SimState['speed']): void {
    if (!this.canSpeed) { this.over.toast('Saat main bersama, hanya pemimpin kota yang mengatur waktu.', 'info'); this.mark('sim'); return; }
    if (this.online) this.game.city.net.setSpeed(s); else this.game.sim.setSpeed(s);
    this.mark('sim');
  }

  /** Jalan kaki dan Mode Kota selalu melihat rumah utuh; mode lain memakai pilihan pemain. */
  applyView(): void {
    const { view, engine } = this.game, walk = engine.cameraMode === 'walk' || this.game.mode === 'city';
    view.setActiveLevel(walk ? null : this.level, !walk && this.isolate);
    view.setWallView(walk ? 'full' : this.walls);
    view.setRoofVisible(walk || this.roof);
    view.setUtilitiesVisible(this.pipes);
    this.mark('view');
  }

  focusIssue(i: Issue): void {
    const { store, build, engine } = this.game;
    const refs = i.refs.filter((r) => store.get(r.kind, r.id));
    const e = refs[0] && (store.get(refs[0].kind, refs[0].id) as { level?: Id; wall?: Id });
    const level = e?.level ?? (e?.wall ? store.get('walls', e.wall)?.level : undefined);
    if (level && this.level !== level && this.level !== null) this.setLevel(level);
    if (refs.length && this.game.mode === 'build') { build.setTool('select'); build.select(refs); }
    if (i.at) engine.focus(i.at, 6);
  }

  async guard<T>(what: string, fn: () => Promise<T> | T): Promise<T | undefined> {
    try { return await fn(); } catch (err) {
      console.error(err);
      this.over.toast(`${what} gagal. ${err instanceof Error ? err.message : ''}`.trim(), 'bad', 7000);
      return undefined;
    }
  }
  async saveGame(asNew = false): Promise<void> {
    let target = asNew ? null : this.save;
    if (!target) {
      const name = await this.over.ask('Simpan permainan', 'Nama simpanan', this.save?.name ?? this.game.store.doc.name, 'Simpan');
      if (!name) return;
      target = { id: '', name };
    }
    const { name, id } = target;
    const saved = await this.guard('Menyimpan', () => this.game.save(name, id || undefined));
    if (saved === undefined) return;
    this.save = { id: saved, name };
    this.unsaved = false;
    this.over.toast(`“${name}” tersimpan.`, 'good');
    this.mark('money');
  }
}

/** Pilih berkas dari komputer. */
export function pickFile(accept: string, use: (f: File) => void): void {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = accept;
  i.onchange = () => { const f = i.files?.[0]; if (f) use(f); };
  i.click();
}
