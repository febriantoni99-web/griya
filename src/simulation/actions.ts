/** Definisi aksi dan titik interaksi yang diturunkan dari metadata aset. */
import type { ActionId, AssetMeta, Goal, HouseDoc, Id, InteractionPoint, Item, NeedId, Vec3 } from '../contracts';
import { interactionWorld, itemLevelY, pointInPolygon } from '../building/geometry';
import { flatDist, type Lib, type UtilityState, type World } from './world';

export interface ActionDef {
  label: string;
  minutes: number;
  /** perubahan kebutuhan per jam */
  gain: Partial<Record<NeedId, number>>;
  litres?: number;
  skill?: string;
  /** daya tarik dasar bagi AI; null = tidak pernah dipilih sendiri */
  bias: number | null;
}

export const ACTIONS: Record<ActionId, ActionDef> = {
  sleep: { label: 'Tidur', minutes: 480, gain: { energi: 11, kenyamanan: 5 }, bias: 0 },
  nap: { label: 'Tidur siang', minutes: 75, gain: { energi: 13, kenyamanan: 8 }, bias: 0 },
  sit: { label: 'Duduk', minutes: 30, gain: { kenyamanan: 32, energi: 3 }, bias: 0 },
  watch_tv: { label: 'Menonton TV', minutes: 60, gain: { hiburan: 34, kenyamanan: 10, energi: 2 }, bias: 1 },
  cook: { label: 'Memasak', minutes: 40, gain: { hiburan: 4, kebersihan: -4 }, skill: 'memasak', bias: 0 },
  eat: { label: 'Makan', minutes: 20, gain: { kenyamanan: 12 }, bias: 0 },
  drink: { label: 'Minum', minutes: 3, gain: { lapar: 30, kenyamanan: 60 }, litres: 0.3, bias: 0 },
  wash_dishes: { label: 'Mencuci piring', minutes: 15, gain: { hiburan: -4 }, litres: 25, bias: 0 },
  shower: { label: 'Mandi', minutes: 15, gain: { kebersihan: 280, kenyamanan: 25, energi: 6 }, litres: 45, bias: 0 },
  bathe: { label: 'Berendam', minutes: 35, gain: { kebersihan: 140, kenyamanan: 45 }, litres: 120, bias: 0 },
  toilet: { label: 'Ke toilet', minutes: 6, gain: { kenyamanan: 80 }, litres: 6, bias: 0 },
  wash_hands: { label: 'Cuci tangan', minutes: 2, gain: { kebersihan: 180 }, litres: 2, bias: 0 },
  work: { label: 'Bekerja', minutes: 90, gain: { hiburan: -4, energi: -2, kenyamanan: -1 }, skill: 'karier', bias: 0 },
  read: { label: 'Membaca', minutes: 45, gain: { hiburan: 24, kenyamanan: 4 }, skill: 'literasi', bias: 1 },
  play: { label: 'Bermain', minutes: 60, gain: { hiburan: 38 }, bias: 1 },
  exercise: { label: 'Berolahraga', minutes: 35, gain: { hiburan: 16, energi: -7, kebersihan: -16 }, skill: 'kebugaran', bias: 2 },
  garden: { label: 'Berkebun', minutes: 40, gain: { hiburan: 20, kebersihan: -8, energi: -3 }, litres: 15, skill: 'berkebun', bias: 2 },
  relax: { label: 'Bersantai', minutes: 30, gain: { kenyamanan: 28, hiburan: 12 }, bias: 1 },
  pray: { label: 'Beribadah', minutes: 12, gain: { kenyamanan: 25 }, bias: 1 },
  laundry: { label: 'Mencuci baju', minutes: 50, gain: { hiburan: -3 }, litres: 60, bias: 0 },
  open_door: { label: 'Buka / tutup', minutes: 1, gain: {}, bias: null },
  get_food: { label: 'Ambil makanan', minutes: 4, gain: {}, bias: 0 },
  mirror: { label: 'Bercermin', minutes: 5, gain: { kebersihan: 50, hiburan: 12 }, skill: 'bergaul', bias: 0 },
  chat: { label: 'Mengobrol', minutes: 35, gain: { sosial: 55, hiburan: 10 }, skill: 'bergaul', bias: 0 },
};

/** Aksi yang tetap bisa dilakukan walau listrik/air bendanya mati. */
const PASSIVE = new Set<ActionId>(['sit', 'nap', 'sleep', 'mirror', 'open_door', 'relax', 'eat', 'pray', 'read']);
/** Aksi tanpa titik khusus yang boleh memakai kursi biasa. */
const SEAT_FALLBACK = new Set<ActionId>(['eat', 'work', 'read']);
/** Aksi yang bisa dilakukan di tempat bila tidak ada benda sama sekali. */
export const ANYWHERE = new Set<ActionId>(['sleep', 'eat']);

export interface Spot {
  key: string;
  item: Item; meta: AssetMeta; point: InteractionPoint;
  actions: ActionId[];
  goal: Goal;                   // titik approach
  pos: Vec3; facing: number;
  tvs: Id[];                    // televisi yang terlihat dari titik ini
  table: boolean;               // dekat meja
  outdoor: boolean;
}

export const isTv = (m: AssetMeta): boolean => m.category === 'tv' || m.category === 'televisi';
export const spotKey = (item: Id, point: string): string => `${item}/${point}`;

const FLOORS = new Set(['foundation', 'floor', 'deck']);
/** Titik lantai sebagai Goal: level null dan y 0 bila berada di halaman. */
export function floorGoal(doc: HouseDoc, level: Id, x: number, z: number, y: number): Goal {
  const l = doc.levels[level];
  if (!l) return { pos: [x, 0, z], level: null };
  if (l.index === 0) {
    const covered = Object.values(doc.slabs).some((s) => s.level === level && FLOORS.has(s.kind) && pointInPolygon([x, z], s.polygon) && !s.holes.some((h) => pointInPolygon([x, z], h)));
    if (!covered || y < l.elevation - 0.2) return { pos: [x, 0, z], level: null };
  }
  return { pos: [x, l.elevation, z], level };
}

export function buildSpots(doc: HouseDoc, lib: Lib): Spot[] {
  const out: Spot[] = [], tvs: Item[] = [], tables: Item[] = [];
  for (const item of Object.values(doc.items)) {
    const meta = lib.asset(item.asset);
    if (!meta) continue;
    if (isTv(meta)) tvs.push(item);
    if (meta.category.includes('meja') && !!meta.surfaces?.length) tables.push(item);
  }
  for (const item of Object.values(doc.items)) {
    const meta = lib.asset(item.asset);
    if (!meta?.interactionPoints.length || meta.pack === 'character') continue;
    const ly = itemLevelY(doc, item);
    for (const point of meta.interactionPoints) {
      const iw = interactionWorld(item, point, ly);
      // benda dinding/permukaan: approach ditulis relatif origin benda, jadi y diturunkan ke lantai
      const goal = floorGoal(doc, item.level, iw.approach[0], iw.approach[2], meta.placement === 'ground' ? iw.approach[1] : ly);
      const pos: Vec3 = [...iw.pos];
      const above = pos[1] - goal.pos[1];
      if ((point.pose === 'stand' || point.pose === 'squat') && (above > 0.25 || above < 0)) pos[1] = goal.pos[1];
      out.push({
        key: spotKey(item.id, point.id), item, meta, point, actions: point.actions, goal, pos, facing: iw.facing,
        tvs: tvs.filter((t) => t.level === item.level && (t.id === item.id || flatDist(t.pos, pos) < 6.5)).map((t) => t.id),
        table: tables.some((t) => t.level === item.level && flatDist(t.pos, pos) < 1.3),
        outdoor: goal.level === null,
      });
    }
  }
  // kursi yang menawarkan makan dulu, supaya 'eat' tidak jatuh ke sofa bila ada kursi makan
  for (const a of SEAT_FALLBACK) {
    if (out.some((s) => s.actions.includes(a))) continue;
    for (const s of out) if (s.actions.includes('sit')) s.actions = [...s.actions, a];
  }
  return out;
}

/** Alasan titik tidak dapat dipakai untuk aksi ini (utilitas), atau null bila siap. */
export function unavailable(s: Spot, a: ActionId, u: UtilityState): string | null {
  if (a === 'watch_tv' && !s.tvs.some((t) => u.powered.has(t))) return s.tvs.length ? 'TV tidak mendapat listrik' : 'tidak ada TV di dekatnya';
  if (PASSIVE.has(a) || (a === 'watch_tv' && !isTv(s.meta))) return null;
  const m = s.meta.utilities;
  if (m?.watts && !u.powered.has(s.item.id)) return 'listrik tidak tersedia';
  if (m?.water && !u.watered.has(s.item.id)) return 'air tidak tersedia';
  if (m?.drain && !u.drained.has(s.item.id)) return 'saluran pembuangan belum tersambung';
  return null;
}

export function occupant(w: Pick<World, 'state'>, s: Spot, self: Id | null): Id | null {
  for (const c of Object.values(w.state.characters)) {
    if (c.id !== self && c.current?.item === s.item.id && c.current.point === s.point.id) return c.id;
  }
  return null;
}

/** Pengali hasil dari kualitas benda (meta.effects). */
export function quality(meta: AssetMeta | null, need: NeedId): number {
  if (!meta) return 0.6;
  const own = meta.effects?.[need] ?? 10;
  const extra = need === 'kenyamanan' ? (meta.effects?.comfort ?? 0) : 0;
  return 0.85 + Math.min(40, Math.max(0, own) + extra) / 100;
}
