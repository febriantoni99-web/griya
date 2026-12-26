/** Tampilan dan animasi satu karakter. Konvensi GLB: docs/agents/karakter.md. */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { ActionId, AssetMeta, CharacterState, PoseId } from '../contracts';

export type ClipName =
  | 'idle' | 'walk' | 'run' | 'sit' | 'sit_idle' | 'sleep' | 'cook' | 'eat' | 'shower' | 'open_door'
  | 'work' | 'use' | 'talk' | 'sweep' | 'pray' | 'squat';
type Look = CharacterState['look'];
interface Styles { hair: string[]; top: string[]; bottom: string[]; shoes: string[] }
/** tambahan rig di metadata karakter yang belum ada di kontrak */
interface RigInfo { speeds?: { walk?: number; run?: number }; seatHeight?: number; soleHeight?: number; styles?: Partial<Styles>; defaults?: Partial<Record<string, string>> }

/** Klip saat berdiri; duduk dan rebahan ditentukan pose. */
const STANDING: Record<ActionId, ClipName> = {
  sleep: 'sleep', nap: 'sleep', sit: 'idle', watch_tv: 'idle', cook: 'cook', eat: 'use', drink: 'use', wash_dishes: 'use',
  shower: 'shower', bathe: 'shower', toilet: 'idle', wash_hands: 'use', work: 'use', read: 'use', play: 'use', exercise: 'run',
  garden: 'sweep', relax: 'idle', pray: 'pray', laundry: 'use', open_door: 'open_door', get_food: 'use', mirror: 'idle', chat: 'talk',
};
export function clipFor(action: ActionId | null, pose: PoseId): ClipName {
  if (pose === 'lie') return 'sleep';
  if (pose === 'sit') return action === 'eat' ? 'eat' : action === 'work' ? 'work' : action === 'toilet' ? 'sit' : 'sit_idle';
  if (pose === 'squat') return action === 'pray' ? 'pray' : 'squat';
  return action ? STANDING[action] : 'idle';
}
const FALLBACK: Partial<Record<ClipName, ClipName>> = { eat: 'sit_idle', work: 'sit_idle', sit_idle: 'sit', sit: 'idle', run: 'walk', pray: 'squat' };
/** Klip pertama yang tersedia pada rantai fallback, atau null. */
export function resolveClip(want: ClipName, has: (c: string) => boolean): ClipName | null {
  for (let c: ClipName | undefined = want, n = 0; c && n < 6; c = FALLBACK[c], n++) if (has(c)) return c;
  return has('idle') ? 'idle' : null;
}

const ALIAS: Record<string, string> = { panjang: 'sebahu', ikal: 'sebahu', kerudung: 'hijab', kopiah: 'peci' };
/** Gaya yang diminta -> gaya yang tersedia: persis, alias, awalan ('kemeja' -> 'kemeja_batik'), bawaan, pertama. */
export function pickStyle(want: string, options: string[], fallback?: string): string | null {
  const alias = ALIAS[want];
  return options.find((o) => o === want) ?? options.find((o) => o === alias) ?? (want ? options.find((o) => o.startsWith(want)) : undefined)
    ?? options.find((o) => o === fallback) ?? options[0] ?? null;
}

/** Rambut di bawah topi kerja: peci diganti rambut pendek badan itu supaya dua penutup kepala tidak bertumpuk. */
export const underHat = (want: string, options: string[]): string =>
  (pickStyle(want, options) !== 'peci' ? want : ['pendek', 'tipis', 'cepak'].find((o) => options.includes(o)) ?? options.find((o) => o !== 'peci') ?? want);

const PREFIX: [keyof Styles, string][] = [['hair', 'HAIR_'], ['top', 'TOP_'], ['bottom', 'BOTTOM_'], ['shoes', 'SHOES_']];
const MAX_TIMESCALE = 6;

export class CharacterAnimator {
  readonly root: THREE.Object3D;
  readonly seat: number;
  readonly height: number;
  clip: ClipName | null = null;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly nodes: Record<keyof Styles, Map<string, THREE.Object3D>> = { hair: new Map(), top: new Map(), bottom: new Map(), shoes: new Map() };
  private readonly materials = new Map<string, THREE.Material>();
  private readonly rig: RigInfo;
  private current: THREE.AnimationAction | null = null;
  private shoes = true;
  private hat = false;
  private look: Look;

  constructor(src: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }, meta: AssetMeta, look: Look) {
    this.rig = (meta.rig ?? {}) as RigInfo;
    this.seat = this.rig.seatHeight ?? 0.45;
    this.height = meta.dims[1] || 1.65;
    this.look = look;
    this.root = cloneSkinned(src.scene);
    this.root.traverse((o) => {
      // pakaian bermaterial ganda dimuat sebagai grup; anggotanya bernama sama + '_1' dan bukan gaya tersendiri
      for (const [slot, pre] of PREFIX) if (o.name.startsWith(pre) && !o.parent?.name.startsWith(pre)) this.nodes[slot].set(o.name.slice(pre.length), o);
      if (!(o instanceof THREE.Mesh)) return;
      const own = (m: THREE.Material): THREE.Material => {
        let k = this.materials.get(m.name);
        if (!k) this.materials.set(m.name, k = m.clone());
        return k;
      };
      o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;                       // kotak batas mesh ber-skin berasal dari pose awal
    });
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const c of src.animations) this.actions.set(c.name, this.mixer.clipAction(c));
    this.applyLook(look);
    this.play('idle', 0);
  }

  applyLook(look: Look): void {
    this.look = look;
    const def = this.rig.defaults ?? {};
    for (const slot of ['hair', 'top', 'bottom', 'shoes'] as const) {
      const names = [...this.nodes[slot].keys()], want = slot === 'shoes' ? '' : slot === 'hair' && this.hat ? underHat(look.hair, names) : look[slot];
      const show = pickStyle(want, names, def[slot]);
      for (const [name, o] of this.nodes[slot]) o.visible = name === show && (slot !== 'shoes' || this.shoes);
    }
    const paint = (name: string, color: THREE.Color | string) => {
      const m = this.materials.get(name) as (THREE.Material & { color?: THREE.Color }) | undefined;
      m?.color?.set(color);
    };
    paint('C_skin', look.skin); paint('C_hair', look.hairColor); paint('C_top', look.topColor); paint('C_bottom', look.bottomColor);
    paint('C_lip', new THREE.Color(look.skin).lerp(new THREE.Color('#a8404a'), 0.35));
  }

  /** Alas kaki dilepas di dalam rumah. Tanpa alas, badan turun setebal sol. */
  setShoes(on: boolean, look: Look): void {
    if (on === this.shoes) return;
    this.shoes = on;
    this.root.position.y = on || !this.nodes.shoes.size ? 0 : -(this.rig.soleHeight ?? 0.012);
    this.applyLook(look);
  }

  /** Tempelkan benda pada tulang yang sudah ada; false bila tulangnya tidak dikenal. */
  attach(bone: string, object: THREE.Object3D): boolean {
    const b = this.root.getObjectByName(bone);
    b?.add(object);
    return !!b;
  }
  /** Penutup kepala dari aksesori sedang dipakai. */
  setHat(on: boolean): void {
    if (on === this.hat) return;
    this.hat = on;
    this.applyLook(this.look);
  }

  play(want: ClipName, fade = 0.25, timeScale = 1): void {
    const name = resolveClip(want, (c) => this.actions.has(c));
    this.clip = name;
    const next = name ? this.actions.get(name)! : null;
    if (next) next.timeScale = Math.min(MAX_TIMESCALE, timeScale);
    if (next === this.current) return;
    const prev = this.current, gait = (a: THREE.AnimationAction | null) => a === this.actions.get('walk') || a === this.actions.get('run');
    if (next) {
      next.reset().setLoop(THREE.LoopRepeat, Infinity).play();
      // jalan <-> lari meneruskan fase langkah
      if (prev && gait(prev) && gait(next)) next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
      if (fade > 0) next.fadeIn(fade);
    }
    if (prev) { if (fade > 0) prev.fadeOut(fade); else prev.stop(); }
    this.current = next;
  }

  /** Kecepatan langkah mengikuti kecepatan gerak (m/s) agar kaki tidak meluncur. rate = percepatan waktu simulasi. */
  locomotion(speed: number, rate: number): void {
    const walk = this.rig.speeds?.walk ?? 1.3, run = this.rig.speeds?.run ?? 2.8, running = speed > (this.clip === 'run' ? walk * 1.35 : walk * 1.6);
    this.play(running ? 'run' : 'walk', 0.2, (speed * rate) / (running ? run : walk));
  }

  update(dt: number): void { this.mixer.update(dt); }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    for (const m of this.materials.values()) m.dispose();
    this.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
    this.root.removeFromParent();
  }
}
