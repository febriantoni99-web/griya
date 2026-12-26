/** Keadaan internal simulasi dan konteks yang dibagikan ke subsistem. */
import type {
  ActionId, AssetLibrary, CharacterMover, CharacterState, Goal, HouseDoc, Id, SimState,
} from '../contracts';
import type { Spot } from './actions';

export type Lib = Pick<AssetLibrary, 'asset' | 'materialMeta'>;
export type SimEvent = 'hour' | 'day' | 'notify' | 'action' | 'money' | 'weather' | 'change';
export type Tone = SimState['notifications'][number]['tone'];

/** Data per karakter di luar kontrak. Ikut diserialisasi agar hasil lanjutan identik. */
export interface Runtime {
  phase: 'none' | 'go' | 'use';
  elapsed: number;              // menit dalam fase sekarang
  duration: number;
  goal: Goal | null;            // titik lantai tempat karakter kembali berdiri setelah selesai
  tries: number;
  avoid: Record<string, number>; // kunci titik -> dihindari sampai menit ke-
  thinkAt: number;
  wait: number;                 // menit menunggu titik yang sedang dipakai
  food: number;                 // nilai makanan di tangan, 0 = tidak ada
  meal: number;                 // nilai makanan yang sedang dimakan
  workDay: number;              // hari terakhir berangkat/bolos kerja
  worked: number;               // menit kerja yang sudah dihitung hari ini
  unpaid: number;               // menit kerja belum dibayar
  toiletAt: number;
  recent: ActionId[];
}

export interface Memory {
  v: 1;
  rng: number; acc: number; seq: number;
  rt: Record<Id, Runtime>;
  kwh: number; litres: number;
  pantry: number;
  meals: { n: number; quality: number; until: number };
  dishes: number; laundry: number;
  cut: { listrik: boolean; air: boolean; internet: boolean };
  notices: Record<string, number>;
  guest: { id: Id; leaveAt: number } | null;
}

/** SimState yang keluar dari serialize(): kontrak + memori internal (opsional saat dimuat). */
export type SavedSim = SimState & { internal?: Memory };

export interface UtilityState { powered: ReadonlySet<Id>; watered: ReadonlySet<Id>; drained: ReadonlySet<Id>; wattsMax: number }

export interface World {
  readonly state: SimState; readonly mem: Memory;
  readonly doc: HouseDoc; readonly lib: Lib; readonly mover: CharacterMover;
  readonly util: UtilityState; readonly spots: Spot[];
  rand(): number;
  id(prefix: string): Id;
  /** key: pesan dengan kunci sama hanya muncul sekali per `every` menit game */
  notify(text: string, tone: Tone, key?: string, every?: number): void;
  emit(type: SimEvent, data?: unknown): void;
  spend(amount: number, label: string, category: string): boolean;
  earn(amount: number, label: string, category: string): void;
}

export const newMemory = (seed: number): Memory => ({
  v: 1, rng: seed >>> 0, acc: 0, seq: 0, rt: {}, kwh: 0, litres: 0, pantry: 0,
  meals: { n: 0, quality: 0, until: 0 }, dishes: 0, laundry: 0,
  cut: { listrik: false, air: false, internet: false }, notices: {}, guest: null,
});
export const newRuntime = (now: number): Runtime => ({
  phase: 'none', elapsed: 0, duration: 0, goal: null, tries: 0, avoid: {}, thinkAt: now, wait: 0, food: 0, meal: 0,
  workDay: 0, worked: 0, unpaid: 0, toiletAt: now, recent: [],
});
export const rtOf = (w: Pick<World, 'mem' | 'state'>, id: Id): Runtime => (w.mem.rt[id] ??= newRuntime(w.state.minutes));

export const clamp = (v: number, a = 0, b = 100): number => (v < a ? a : v > b ? b : v);
export const isGuest = (w: Pick<World, 'mem'>, id: Id): boolean => w.mem.guest?.id === id;
export const residents = (w: Pick<World, 'mem' | 'state'>): CharacterState[] => Object.values(w.state.characters).filter((c) => !isGuest(w, c.id));
export const flatDist = (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const rupiah = (n: number): string => `Rp${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
