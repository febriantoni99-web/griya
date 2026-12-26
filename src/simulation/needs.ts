/** Kebutuhan, sifat, kenyamanan suhu, dan suasana hati. */
import { NEEDS, type ActionId, type CharacterState, type NeedId } from '../contracts';
import { ACTIONS, quality, type Spot } from './actions';
import { clamp, rtOf, type World } from './world';
import { hourOf } from './time';
import { isRain } from './weather';

/** penurunan per jam saat terjaga di rumah */
export const DECAY: Record<NeedId, number> = { lapar: 5, energi: 4.4, kebersihan: 2.8, kenyamanan: 3.4, hiburan: 3.6, sosial: 2.6 };
/** perubahan per jam saat bekerja di luar (makan siang dan rekan kerja sudah termasuk) */
const AWAY: Record<NeedId, number> = { lapar: -2.2, energi: -5, kebersihan: -4, kenyamanan: -2.6, hiburan: -3, sosial: 3.5 };
export const CRITICAL = 12;

interface Trait { decay?: Partial<Record<NeedId, number>>; gain?: Partial<Record<NeedId, number>>; likes?: Partial<Record<ActionId, number>> }
/** Kunci = teks sifat yang tampil di UI. likes = tambahan skor AI. */
export const TRAITS: Record<string, Trait> = {
  Rapi: { decay: { kebersihan: 1.2 }, likes: { wash_dishes: 5, laundry: 4, shower: 2, mirror: 1 } },
  Santai: { decay: { hiburan: 0.85, kenyamanan: 1.1 }, likes: { nap: 3, sit: 2, relax: 3, watch_tv: 2 } },
  Rajin: { decay: { energi: 0.88 }, likes: { work: 4, garden: 2, wash_dishes: 2 } },
  Ramah: { decay: { sosial: 1.2 }, gain: { sosial: 1.2 }, likes: { chat: 4 } },
  Pendiam: { decay: { sosial: 0.6 }, gain: { sosial: 0.85 }, likes: { chat: -3, read: 3 } },
  'Kutu buku': { gain: { hiburan: 1.05 }, likes: { read: 6 } },
  'Hobi masak': { likes: { cook: 5 } },
  'Pencinta alam': { likes: { garden: 6, relax: 1 } },
  Aktif: { decay: { energi: 0.92, hiburan: 1.15 }, likes: { exercise: 5, play: 2 } },
  Humoris: { gain: { sosial: 1.15 }, likes: { chat: 2 } },
  'Doyan makan': { decay: { lapar: 1.2 }, likes: { get_food: 1, eat: 2 } },
};
const traitMul = (c: CharacterState, kind: 'decay' | 'gain', n: NeedId): number => c.traits.reduce((m, t) => m * (TRAITS[t]?.[kind]?.[n] ?? 1), 1);
export const liking = (c: CharacterState, a: ActionId): number => c.traits.reduce((s, t) => s + (TRAITS[t]?.likes?.[a] ?? 0), 0);

/** Derajat di luar rentang nyaman 23..28,5 °C yang dirasakan karakter, setelah AC/kipas. */
export function heatStress(w: World, c: CharacterState): number {
  let t = w.state.weather.temperature;
  if (c.level === null) return Math.max(0, t - 30, 22 - t) + (isRain(w.state.weather.kind) ? 2 + 3 * w.state.weather.intensity : 0);
  t -= Math.min(1.5, Math.max(0, t - 27) * 0.3);                                    // teduh di dalam
  let cool = 0;
  if (t > 25) {
    for (const id of w.util.powered) {
      const it = w.doc.items[id];
      if (!it || it.level !== c.level || it.on === false) continue;
      const k = w.lib.asset(it.asset)?.utilities?.cooling;
      if (k && Math.hypot(it.pos[0] - c.pos[0], it.pos[2] - c.pos[2]) < 6) cool = Math.max(cool, Math.min(8, k));
    }
  }
  t = Math.max(Math.min(t, 25), t - cool);
  return Math.max(0, t - 28.5, 23 - t);
}

/** Perubahan per jam dari aksi, setelah kualitas benda dan sifat. */
export function gainRate(c: CharacterState, a: ActionId, n: NeedId, spot: Spot | null, meal = 0): number {
  if (a === 'eat' && n === 'lapar') return (meal * 60) / ACTIONS.eat.minutes;
  const g = ACTIONS[a].gain[n] ?? 0;
  if (g <= 0) return g;
  const native = !!spot?.point.actions.includes(a);
  return g * quality(spot?.meta ?? null, n) * (spot && !native ? 0.8 : 1) * traitMul(c, 'gain', n);
}

export function updateNeeds(w: World, c: CharacterState, spot: Spot | null, dt: number): void {
  const h = dt / 60, rt = rtOf(w, c.id), a = c.mode === 'use' ? c.current?.action ?? null : null;
  const asleep = a === 'sleep' || a === 'nap', away = c.mode === 'away';
  if (away) for (const n of NEEDS) c.needs[n] = clamp(c.needs[n] + AWAY[n] * h);
  else {
    const stress = heatStress(w, c), listener = c.mode === 'use' && a !== 'chat' && !asleep
      && Object.values(w.state.characters).some((o) => o.mode === 'use' && o.current?.action === 'chat' && o.current.target === c.id);
    for (const n of NEEDS) {
      let d = DECAY[n] * traitMul(c, 'decay', n);
      if (asleep) d *= n === 'energi' ? 0 : n === 'lapar' ? 0.45 : 0.3;
      if (n === 'kenyamanan') d = d * (1.15 - w.state.house.comfort / 330) + stress * (asleep ? 0.5 : 1);
      if (n === 'hiburan' && !w.state.utilities.powerOn && (hourOf(w.state.minutes) >= 18 || hourOf(w.state.minutes) < 5)) d *= 1.2;
      let g = a ? gainRate(c, a, n, spot, rt.meal) : 0;
      if (listener && n === 'sosial') g += 45;
      c.needs[n] = clamp(c.needs[n] + (g - d) * h);
    }
  }
  const target = moodTarget(w, c);
  c.mood = clamp(c.mood + (target - c.mood) * Math.min(1, dt / 40));
}

const WEIGHT: Record<NeedId, number> = { lapar: 1.3, energi: 1.2, kebersihan: 0.9, kenyamanan: 1, hiburan: 1, sosial: 0.8 };
const WEIGHT_SUM = NEEDS.reduce((s, n) => s + WEIGHT[n], 0);
export function moodTarget(w: World, c: CharacterState): number {
  let avg = 0, worst = 100;
  for (const n of NEEDS) { avg += c.needs[n] * WEIGHT[n]; worst = Math.min(worst, c.needs[n]); }
  avg /= WEIGHT_SUM;
  const { comfort, beauty } = w.state.house, env = (comfort + beauty) / 2;
  const chores = Math.min(8, w.mem.dishes + Math.max(0, w.mem.laundry - 6) * 0.5);
  return clamp(0.68 * avg + 0.2 * worst + 0.17 * env - chores);
}

export function train(c: CharacterState, a: ActionId, minutes: number): void {
  const k = ACTIONS[a].skill;
  if (!k) return;
  const v = c.skills[k] ?? 0;
  c.skills[k] = clamp(v + (minutes / 60) * 1.2 * (1 - v / 110));
}
