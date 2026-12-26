/** AI otonom: memberi skor utilitas pada setiap kegiatan yang mungkin lalu memilih yang terbaik dan dapat dijangkau. */
import { NEEDS, type ActionId, type CharacterState, type QueuedAction } from '../contracts';
import { ACTIONS, ANYWHERE, occupant, unavailable, type Spot } from './actions';
import { canGetIngredients, jobOf, WARUNG_COST, worksOn } from './economy';
import { gainRate, liking } from './needs';
import { chatGoals, relation, talkable } from './social';
import { activityAt, dayOf, hourOf } from './time';
import { clamp, flatDist, isGuest, rtOf, type World } from './world';
import { isRain } from './weather';

export type Plan = Omit<QueuedAction, 'id'>;
/** Penanda `point` untuk kegiatan yang dilakukan di luar lahan. */
export const AWAY = 'away';

const GUEST_ACTIONS = new Set<ActionId>(['chat', 'sit', 'watch_tv', 'drink', 'relax']);
/** Rasa butuh: turun kuadratik, sehingga kebutuhan yang hampir habis jauh lebih mendesak. */
const utility = (v: number): number => -((100 - v) ** 2) / 100;

export const mealReady = (w: World, c: CharacterState): number =>
  rtOf(w, c.id).food || (w.mem.meals.n > 0 ? w.mem.meals.quality : 0);

/** Menit kerja jarak jauh yang masih harus dipenuhi hari ini; 0 bila bukan jam kerja. */
export function homeWorkLeft(w: World, c: CharacterState): number {
  const job = jobOf(c), h = hourOf(w.state.minutes), day = dayOf(w.state.minutes), rt = rtOf(w, c.id);
  if (!job?.atHome || !worksOn(job, day) || h < job.start || h >= job.end + 2) return 0;
  const left = (job.end - job.start) * 60 - (rt.workDay === day ? rt.worked : 0);
  return left > 0.01 ? left : 0;
}

/** Nilai kegiatan di luar pertimbangan jarak dan variasi. -Infinity = jangan dilakukan. */
export function scoreAction(w: World, c: CharacterState, a: ActionId, spot: Spot | null): number {
  const def = ACTIONS[a], rt = rtOf(w, c.id), h = hourOf(w.state.minutes), n = c.needs;
  if (def.bias === null) return -Infinity;
  const block = activityAt(c.schedule, h), night = block === 'tidur', guest = isGuest(w, c.id), food = mealReady(w, c);
  let s = def.bias + liking(c, a);
  const minutes = a === 'sleep' ? 420 : def.minutes;
  let gain = 0;
  for (const k of NEEDS) {
    const r = gainRate(c, a, k, spot, food);
    if (r) gain += utility(clamp(n[k] + (r * minutes) / 60)) - utility(n[k]);
  }
  const hunger = (portion: number) => utility(clamp(n.lapar + portion)) - utility(n.lapar);
  switch (a) {
    case 'sleep':
      if (night && n.energi < 92) s += 55;
      else if (n.energi > 20) return -Infinity;
      else s += 25;
      break;
    case 'nap': if (night || n.energi > 50) return -Infinity; break;
    case 'eat':
      if (!food || (n.lapar > 78 && !rt.food)) return -Infinity;
      s += 12 + (block === 'makan' ? 14 : 0) + (spot?.table ? 4 : 0) + (spot?.point.actions.includes('eat') ? 4 : 0);
      break;
    case 'cook': case 'get_food': {
      const busy = Object.values(w.state.characters).some((o) => o.id !== c.id && o.current?.action === 'cook');
      if (food || n.lapar > (block === 'makan' ? 82 : 62) || (busy && n.lapar > 20)) return -Infinity;
      if (spot ? !canGetIngredients(w) : w.state.money < WARUNG_COST) return -Infinity;
      gain += hunger(a === 'cook' ? 55 : spot ? 28 : 45) * 0.9;
      s += block === 'makan' ? (a === 'cook' ? 16 : 4) : 0;
      if (!spot) s -= 14;
      break;
    }
    case 'drink': if (rt.recent.includes('drink')) return -Infinity; break;
    case 'shower': case 'bathe':
      if (n.kebersihan > 85) return -Infinity;
      s += block === 'mandi' ? 18 : 0;
      break;
    case 'toilet': {
      const hours = (w.state.minutes - rt.toiletAt) / 60;
      if (hours < 3) return -Infinity;
      s += (hours - 3) * 7;
      break;
    }
    case 'wash_hands': case 'mirror': if (rt.recent.includes(a) || n.kebersihan > 85) return -Infinity; break;
    case 'wash_dishes': if (w.mem.dishes < 2) return -Infinity; s += w.mem.dishes * 2.5; break;
    case 'laundry': if (w.mem.laundry < 4) return -Infinity; s += w.mem.laundry * 2; break;
    case 'work':
      if (homeWorkLeft(w, c) <= 0) return -Infinity;
      s += 42;
      break;
    case 'garden': case 'exercise': if (night || n.energi < 35) return -Infinity; break;
    case 'pray': if (rt.recent.includes('pray')) return -Infinity; break;
    default: break;
  }
  if (night && !['sleep', 'toilet', 'eat', 'get_food', 'cook', 'drink'].includes(a) && n.energi < 92 && !guest) s -= 25;
  if (spot?.outdoor && a !== 'sleep') {
    if (isRain(w.state.weather.kind)) return -Infinity;
    if (h < 5.5 || h >= 20) s -= 15;
    s -= Math.max(0, w.state.weather.temperature - 31) * 2;
  }
  s += gain / Math.sqrt(0.5 + Math.min(120, minutes) / 60);
  if (rt.recent[0] === a) s = s > 0 ? s * 0.7 : s - 2;
  return s;
}

interface Option { score: number; plan: Plan; ok: () => boolean }

export function choose(w: World, c: CharacterState): Plan | null {
  const rt = rtOf(w, c.id), now = w.state.minutes, guest = isGuest(w, c.id), options: Option[] = [];
  const vary = (s: number) => (s > 0 ? s * (0.85 + 0.3 * w.rand()) : s);
  const seen = new Set<ActionId>();
  for (const spot of w.spots) {
    for (const a of spot.actions) {
      if (guest && !GUEST_ACTIONS.has(a)) continue;
      if (unavailable(spot, a, w.util) || (rt.avoid[spot.key] ?? 0) > now) continue;
      seen.add(a);
      if (occupant(w, spot, c.id)) continue;
      const base = scoreAction(w, c, a, spot);
      if (base === -Infinity) continue;
      const walk = flatDist(c.pos, spot.goal.pos) * 0.35 + (spot.goal.level !== c.level ? 1.5 : 0);
      options.push({
        score: vary(base) - walk,
        plan: { action: a, item: spot.item.id, point: spot.point.id, auto: true, label: ACTIONS[a].label },
        ok: () => w.mover.reachable(c.id, spot.goal),
      });
    }
  }
  for (const o of Object.values(w.state.characters)) {
    if (o.id === c.id || !talkable(o) || (o.mode === 'idle' && o.queue.length) || (rt.avoid[`chat/${o.id}`] ?? 0) > now) continue;
    const base = scoreAction(w, c, 'chat', null);
    if (base === -Infinity) continue;
    const bond = (relation(w, c.id, o.id)?.value ?? 0) / 25 + (isGuest(w, o.id) || guest ? 8 : 0);
    options.push({
      score: vary(base + bond) - flatDist(c.pos, o.pos) * 0.35,
      plan: { action: 'chat', item: null, point: null, target: o.id, auto: true, label: `Mengobrol dengan ${o.name}` },
      ok: () => chatGoals(w, c, o).some((g) => w.mover.reachable(c.id, g)),
    });
  }
  if (!guest) {
    for (const a of ANYWHERE) {
      if (seen.has(a) && (a !== 'sleep' || c.needs.energi > 8)) continue;
      const base = scoreAction(w, c, a, null);
      if (base > -Infinity) options.push({ score: base - 8, plan: { action: a, item: null, point: null, auto: true, label: a === 'sleep' ? 'Tidur di lantai' : 'Makan sambil berdiri' }, ok: () => true });
    }
    const base = (rt.avoid[AWAY] ?? 0) > now || isRain(w.state.weather.kind) && c.needs.lapar > 30 ? -Infinity : scoreAction(w, c, 'get_food', null);
    if (base > -Infinity && hourOf(now) >= 5.5 && hourOf(now) < 22) options.push({ score: base, plan: { action: 'get_food', item: null, point: AWAY, auto: true, label: 'Beli makan di warung' }, ok: () => true });
  }
  options.sort((a, b) => b.score - a.score);
  for (const o of options.slice(0, 12)) {
    if (o.score < 1.5) return null;
    if (o.ok()) return o.plan;
    rt.avoid[o.plan.target ? `chat/${o.plan.target}` : `${o.plan.item}/${o.plan.point}`] = now + 90;
  }
  return null;
}
