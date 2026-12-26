/**
 * Aksesori tokoh (pack 'wearable'): memilih apa yang dipakai dan menempelkannya pada tulang yang sudah ada.
 * Titik pasang berasal dari /assets/metadata/wearable-mounts.json. Berkas, aset, atau titik yang belum ada berarti aksesori itu tidak tampil.
 */
import type * as THREE from 'three';
import { careerOf } from '../city/careers';
import { figureOf, ROSTER } from '../city/roster';
import type { Figure } from '../city/types';
import type { AssetLibrary, CharacterState, Id, Vec3 } from '../contracts';
import { assetUrl } from '../engine/assets';
import { AWAY } from '../simulation/ai';

export const MOUNT_SLOTS = ['kepala', 'wajah', 'tangan', 'punggung', 'dada'] as const;
export type MountSlot = (typeof MOUNT_SLOTS)[number];
/** pos, quat (xyzw), dan scale relatif terhadap tulang */
export interface Mount { bone: string; pos: Vec3; quat: [number, number, number, number]; scale: number }
export type MountTable = Record<Id, Partial<Record<MountSlot, Mount>>>;

/**
 * Semua id aksesori dan titik pasang yang direncanakan, untuk memeriksa data karier dan tokoh sebelum asetnya ada.
 * Saat berjalan, yang berlaku adalah AssetMeta.category.
 */
export const WEARABLE_SLOTS: Record<Id, MountSlot> = {
  helm_proyek: 'kepala', topi_polisi: 'kepala', baret_tentara: 'kepala', topi_koki: 'kepala', topi_caping: 'kepala', helm_ojek: 'kepala', helm_damkar: 'kepala',
  topi_wisuda: 'kepala', topi_bisbol: 'kepala', topi_safari: 'kepala', blangkon: 'kepala', topi_perawat: 'kepala', headset: 'kepala',
  kacamata: 'wajah', kacamata_hitam: 'wajah', masker_medis: 'wajah',
  kamera_vlog: 'tangan', mikrofon: 'tangan', laptop: 'tangan', buku: 'tangan', tas_kerja: 'tangan', tas_belanja: 'tangan', kunci_inggris: 'tangan', palu: 'tangan',
  spatula: 'tangan', tablet: 'tangan', payung_lipat: 'tangan', tas_medis: 'tangan',
  tas_ransel: 'punggung', tas_ojek_boks: 'punggung',
  stetoskop: 'dada', selempang_pemimpin: 'dada', lencana: 'dada', dasi: 'dada', kalung_id: 'dada',
};

/* ------------------------------------------------------------------ memilih */

const byFace = new Map(ROSTER.map((f) => [`${f.asset}|${f.name}`, f]));
/** Tokoh di balik karakter: tamu memakai id tokoh, karakter utama yang memerankan tokoh dikenali dari badan dan namanya. */
export const figureFor = (c: Pick<CharacterState, 'id' | 'asset' | 'name'>): Figure | undefined => figureOf(c.id) ?? byFace.get(`${c.asset}|${c.name}`);

/** Yang tetap dipakai di dalam rumah; topi, tas, dan benda di tangan ditinggal di pintu. */
const INDOOR = new Set(['kacamata', 'blangkon', 'lencana', 'dasi', 'kalung_id', 'selempang_pemimpin']);
const BARE = new Set(['shower', 'bathe', 'pray', 'sleep', 'nap']);

/** Perlengkapan kerja dipakai sejak berangkat sampai masuk rumah lagi. `was` = nilai sebelumnya. */
export function onDuty(was: boolean, c: Pick<CharacterState, 'mode' | 'level' | 'current'>): boolean {
  if (c.mode === 'use') return false;
  if (c.current?.action === 'work' && c.current.point === AWAY) return true;
  return was && (c.mode === 'away' || c.level === null);
}

/** Aksesori yang diinginkan, terpenting lebih dulu. Bila dua benda berebut titik pasang yang sama, yang pertama menang. */
export function gearFor(c: Pick<CharacterState, 'id' | 'asset' | 'name' | 'job' | 'mode' | 'level' | 'current'>, duty: boolean): Id[] {
  if (c.mode === 'use' && c.current && BARE.has(c.current.action)) return [];
  const own = figureFor(c)?.wearables ?? [];
  if (duty) return [...new Set([...(careerOf(c.job)?.wearables ?? []), ...own])];
  return c.level === null ? own : own.filter((id) => INDOOR.has(id));
}

/* ------------------------------------------------------------------ menempel */

const numbers = (v: unknown, n: number): boolean => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x));
const usable = (m: Mount | undefined): m is Mount => !!m && typeof m.bone === 'string' && numbers(m.pos, 3) && numbers(m.quat, 4) && Number.isFinite(m.scale);

let table: Promise<MountTable> | null = null;
/** Dimuat sekali. Berkas yang belum ada menghasilkan tabel kosong tanpa peringatan. */
export const loadMounts = (): Promise<MountTable> => (table ??= (async () => {
  try {
    const r = await fetch(assetUrl('/assets/metadata/wearable-mounts.json')), v: unknown = r.ok ? await r.json() : null;
    return v && typeof v === 'object' ? (v as MountTable) : {};
  } catch { return {}; }
})());

interface Worn { slot: MountSlot; bone: string; object: THREE.Object3D }
/** Bagian CharacterAnimator yang dibutuhkan. */
export interface WearHost { attach(bone: string, object: THREE.Object3D): boolean; setHat(on: boolean): void }

/** Aksesori satu karakter. Material dan geometri milik pustaka aset (dipakai bersama), jadi tidak ada yang perlu dibuang di sini. */
export class Wearer {
  private readonly loaded = new Map<Id, Promise<Worn | null>>();
  private worn: Worn[] = [];
  private key = '';
  private turn = 0;

  constructor(
    private readonly assets: Pick<AssetLibrary, 'asset' | 'instantiate'>, private readonly character: Id, private readonly host: WearHost,
    private readonly mounts: () => Promise<MountTable> = loadMounts,
  ) {}

  async set(ids: Id[]): Promise<void> {
    const key = ids.join();
    if (key === this.key) return;
    this.key = key;
    const turn = ++this.turn, found = ids.length ? await Promise.all(ids.map((id) => this.load(id))) : [];
    if (turn !== this.turn) return;                                                  // sudah ada permintaan yang lebih baru
    const next: Worn[] = [];
    for (const w of found) if (w && !next.some((n) => n.slot === w.slot)) next.push(w);
    for (const w of this.worn) if (!next.includes(w)) w.object.removeFromParent();
    this.worn = next.filter((w) => w.object.parent || this.host.attach(w.bone, w.object));
    this.host.setHat(this.worn.some((w) => w.slot === 'kepala'));
  }

  dispose(): void {
    this.turn++;
    for (const w of this.worn) w.object.removeFromParent();
    this.worn = [];
  }

  private load(id: Id): Promise<Worn | null> {
    let p = this.loaded.get(id);
    if (!p) this.loaded.set(id, p = this.fetch(id).catch(() => null));
    return p;
  }
  private async fetch(id: Id): Promise<Worn | null> {
    const slot = MOUNT_SLOTS.find((s) => s === this.assets.asset(id)?.category);
    const mount = slot && (await this.mounts())[this.character]?.[slot];
    if (!slot || !usable(mount)) return null;
    const object = await this.assets.instantiate(id);
    if (object.userData.placeholder) return null;                                    // kotak penanda tidak pantas dipakai di kepala
    object.position.fromArray(mount.pos);
    object.quaternion.fromArray(mount.quat);
    object.scale.setScalar(mount.scale);
    object.traverse((o) => { o.castShadow = false; });                               // bayangan badan sudah cukup; hemat satu draw call per benda
    return { slot, bone: mount.bone, object };
  }
}
