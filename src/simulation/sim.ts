/**
 * Simulasi kehidupan. Sim memutuskan, CharacterMover berjalan:
 * pilih -> goTo(approach) -> 'arrived' -> mode 'use' di titik interaksi -> selesai -> berdiri lagi di approach.
 * Selama mode 'walk' pemilik pos/rot/level adalah mover; di luar itu sim.
 */
import type { CharacterMover, CharacterState, Goal, Id, QueuedAction, SimApi, SimState } from '../contracts';
import type { HouseStore } from '../building/store';
import { ACTIONS, ANYWHERE, buildSpots, occupant, spotKey, unavailable, type Spot } from './actions';
import { AWAY, choose, homeWorkLeft, mealReady, type Plan } from './ai';
import { JOBS, WARUNG_COST, canCommute, currentWatts, householdHour, jobOf, newDay, payBill, record, settleWork, takeIngredients, validAmount } from './economy';
import { newFamily } from './family';
import { inspectHouse, type HouseStatus, type Inspect } from './house';
import { CRITICAL, gainRate, train, updateNeeds } from './needs';
import { chatGoals, chatOutcome, faceTo, maybeVisit, relationshipsDay, removeGuest, talkable } from './social';
import { DAY, RATE, STEP, activityAt, crossed, dayOf, hourOf, nextRandom, scheduleFor } from './time';
import { updateWeather } from './weather';
import { flatDist, isGuest, newMemory, residents, rtOf, type Lib, type Memory, type SavedSim, type SimEvent, type World } from './world';
import { NEEDS } from '../contracts';

export { newFamily } from './family';
export { JOBS } from './economy';
export { personName } from './social';

export interface SimOptions { store: HouseStore; assets: Lib; seed?: number; /** pengganti untuk tes */ inspect?: Inspect }

const QUEUE_LIMIT = 8;
const WAIT_LIMIT = 30;          // menit menunggu titik yang dipakai orang lain
const WALK_LIMIT = 240;         // menit; pengaman bila mover tidak pernah selesai
const DEBOUNCE = 0.4;           // detik nyata
const NEED_TEXT = { lapar: 'sangat lapar', energi: 'kelelahan', kebersihan: 'perlu mandi', kenyamanan: 'tidak nyaman', hiburan: 'bosan sekali', sosial: 'kesepian' } as const;
const EMPTY: ReadonlySet<Id> = new Set();

type Found = { spot: Spot } | { fail: 'none' | 'busy' | 'blocked' | 'utility'; reason: string };

export function createSim({ store, assets, seed, inspect = inspectHouse }: SimOptions): SimApi {
  const freshSeed = () => seed ?? Math.floor(Math.random() * 2 ** 32);
  let state: SimState = newFamily();
  let mem: Memory = newMemory(freshSeed());
  const listeners = new Set<Parameters<SimApi['on']>[0]>();
  const reissue = new Set<Id>();

  /* ---------------------------------------------------------- acara */
  let pending: { type: SimEvent; data?: unknown }[] = [], held = false;
  const flush = () => {
    if (held) return;
    while (pending.length) { const batch = pending; pending = []; for (const ev of batch) for (const fn of [...listeners]) fn(ev); }
  };
  const emit = (type: SimEvent, data?: unknown) => { pending.push({ type, data }); flush(); };

  /* ---------------------------------------------------------- rumah */
  let status: HouseStatus | null = null, dirty = 0, spotRev = -1, spots: Spot[] = [], spotMap = new Map<string, Spot>();
  const house = (): HouseStatus => {
    if (!status) refreshHouse();
    return status!;
  };
  function refreshHouse(): void {
    dirty = 0;
    try { status = inspect(store.doc, assets); } catch (err) {
      console.error('Perhitungan rumah gagal', err);
      status ??= { scores: { value: 0, comfort: 0, beauty: 0, function: 0 }, wattsMax: 0, powered: EMPTY, watered: EMPTY, drained: EMPTY };
    }
    state.house = { ...status.scores };
    syncUtilities();
    if (status.tripped) w.notify('MCB turun: pemakaian listrik melebihi daya. Matikan sebagian alat atau tambah daya.', 'bad', 'mcb');
    emit('change', 'house');
  }
  function syncUtilities(): void {
    if (!status) return;
    const u = state.utilities;
    u.wattsMax = status.wattsMax;
    u.powerOn = status.wattsMax > 0 && !status.tripped && !mem.cut.listrik;
    u.waterOn = status.watered.size > 0 && !mem.cut.air;
    if (!u.powerOn) u.wattsUsed = 0;
  }
  const getSpots = (): Spot[] => {
    if (spotRev !== store.revision) {
      spots = buildSpots(store.doc, assets);
      spotMap = new Map(spots.map((s) => [s.key, s]));
      spotRev = store.revision;
    }
    return spots;
  };
  const spotOf = (q: QueuedAction): Spot | null => (getSpots(), q.item && q.point ? spotMap.get(spotKey(q.item, q.point)) ?? null : null);

  /* ---------------------------------------------------------- konteks */
  const instant: CharacterMover = {
    goTo(id, goal) { const c = state.characters[id]; if (c) { c.pos = [...goal.pos]; c.level = goal.level; } },
    status: () => 'arrived', reachable: () => true, stop: () => {},
  };
  let mover = instant;
  const w: World = {
    get state() { return state; }, get mem() { return mem; }, get doc() { return store.doc; }, lib: assets,
    get mover() { return mover; }, get spots() { return getSpots(); },
    get util() {
      const h = house();
      return { powered: mem.cut.listrik ? EMPTY : h.powered, watered: mem.cut.air ? EMPTY : h.watered, drained: h.drained, wattsMax: h.wattsMax };
    },
    rand: () => nextRandom(mem),
    id: (p) => `${p}${(++mem.seq).toString(36)}`,
    notify(text, tone, key, every = 360) {
      if (key) {
        if ((mem.notices[key] ?? -Infinity) > state.minutes - every) return;
        mem.notices[key] = state.minutes;
      }
      const n = { id: w.id('n'), at: state.minutes, text, tone };
      state.notifications.push(n);
      if (state.notifications.length > 60) state.notifications.splice(0, state.notifications.length - 60);
      emit('notify', n);
    },
    emit,
    spend(amount, label, category) {
      if (!validAmount(amount) || amount > state.money) return false;
      if (amount > 0) { record(state, label, -amount, category); emit('money', { amount: -amount, label, category }); }
      return true;
    },
    earn(amount, label, category) {
      if (!validAmount(amount) || amount === 0) return;
      record(state, label, amount, category);
      emit('money', { amount, label, category });
    },
  };

  /** Titik di jalan depan lahan; dipakai berangkat, pulang, dan tamu. */
  const fronts = (index = 0): Goal[] => {
    const { width, depth } = store.doc.lot;
    return [[0.5, 0.6], [0.25, 0.6], [0.75, 0.6], [0.5, -0.4], [0.2, -0.4], [0.8, -0.4]].map(([k, z]) => ({ pos: [width * k + (index % 4) * 0.7, 0, depth + z], level: null }));
  };
  const indexOf = (c: CharacterState) => Object.keys(state.characters).indexOf(c.id);

  /* ---------------------------------------------------------- mencari titik */
  function find(c: CharacterState, q: Plan, wide: boolean): Found {
    const rt = rtOf(w, c.id), all = getSpots().filter((s) => s.actions.includes(q.action));
    const own = all.filter((s) => s.item.id === q.item).sort((a, b) => Number(b.point.id === q.point) - Number(a.point.id === q.point));
    const dist = (s: Spot) => flatDist(s.goal.pos, c.pos) + (s.goal.level !== c.level ? 6 : 0) - (q.action === 'eat' && s.table ? 8 : 0);
    const rest = wide ? all.filter((s) => s.item.id !== q.item).sort((a, b) => dist(a) - dist(b)) : [];
    let busy = false, reason = '', blocked = false;
    for (const s of [...own, ...rest]) {
      const no = unavailable(s, q.action, w.util);
      if (no) { reason ||= no; continue; }
      if (occupant(w, s, c.id)) { busy = true; continue; }
      if ((q.auto || rt.tries > 0) && (rt.avoid[s.key] ?? 0) > state.minutes) { blocked = true; continue; }
      if (!mover.reachable(c.id, s.goal)) { blocked = true; rt.avoid[s.key] = state.minutes + 90; continue; }
      return { spot: s };
    }
    if (busy) return { fail: 'busy', reason: 'sedang dipakai' };
    if (blocked) return { fail: 'blocked', reason: 'tidak dapat dijangkau' };
    return reason ? { fail: 'utility', reason } : { fail: 'none', reason: 'tidak ada benda untuk itu' };
  }

  function depart(c: CharacterState, q: QueuedAction, goal: Goal): void {
    const rt = rtOf(w, c.id);
    c.current = q; c.mode = 'walk'; c.progress = 0;
    rt.phase = 'go'; rt.elapsed = 0; rt.duration = 0; rt.wait = 0;
    rt.goal = { pos: [...goal.pos], level: goal.level };
    mover.goTo(c.id, goal);
  }

  /** Menentukan tujuan dan mulai berjalan. Mengembalikan alasan bila gagal. */
  function route(c: CharacterState, q: QueuedAction): Exclude<Found, { spot: Spot }> | null {
    const no = (reason: string, fail: 'none' | 'blocked' = 'blocked') => ({ fail, reason });
    if (q.point === AWAY) {
      const g = fronts(indexOf(c)).find((f) => mover.reachable(c.id, f));
      if (!g) return no('jalan keluar rumah terhalang');
      depart(c, q, g);
      return null;
    }
    if (q.action === 'chat') {
      const t = q.target ? state.characters[q.target] : undefined;
      if (!t || t === c || t.mode === 'away') return no('orangnya tidak ada', 'none');
      if (!talkable(t) && t.mode !== 'walk') return no(`${t.name} sedang sibuk`, 'none');
      const g = chatGoals(w, c, t).find((k) => mover.reachable(c.id, k));
      if (!g) return no('tidak dapat dijangkau');
      if (t.mode === 'idle') rtOf(w, t.id).thinkAt = Math.max(rtOf(w, t.id).thinkAt, state.minutes + 12);
      depart(c, q, g);
      return null;
    }
    const wide = q.item === null || q.auto || rtOf(w, c.id).tries > 0;
    let f = find(c, q, wide);
    if ('fail' in f && f.fail === 'blocked' && !wide) f = find(c, q, true);
    if ('spot' in f) { depart(c, { ...q, item: f.spot.item.id, point: f.spot.point.id }, f.spot.goal); return null; }
    if (f.fail !== 'busy' && ANYWHERE.has(q.action)) { depart(c, { ...q, item: null, point: null }, { pos: c.pos, level: c.level }); return null; }
    return f;
  }

  /** true bila aksi sudah berjalan atau dibuang; false bila masih harus menunggu di antrean. */
  function begin(c: CharacterState, q: QueuedAction, dt: number): boolean {
    const rt = rtOf(w, c.id);
    rt.tries = 0;
    if (q.action === 'eat' && !mealReady(w, c)) {
      // makan tanpa makanan: ambil atau masak dulu; 'eat' ditambahkan lagi setelah selesai
      for (const a of ['get_food', 'cook'] as const) {
        if (!route(c, { ...q, action: a, item: null, point: null, label: ACTIONS[a].label })) return true;
      }
      q = { ...q, action: 'get_food', item: null, point: AWAY, label: 'Beli makan di warung' };
    }
    const fail = route(c, q);
    if (!fail) { emit('action', { char: c.id, action: q, phase: 'start' }); return true; }
    if (fail.fail === 'busy' && !q.auto && (rt.wait += dt) < WAIT_LIMIT) return false;
    rt.wait = 0;
    giveUp(c, q, fail.reason);
    return true;
  }
  function giveUp(c: CharacterState, q: QueuedAction, reason: string): void {
    if (q.action === 'work' && q.point === AWAY) { rtOf(w, c.id).workDay = dayOf(state.minutes); w.notify(`${c.name} tidak bisa berangkat kerja: ${reason}.`, 'bad', `gagal:${c.id}:kerja`); }
    else if (!q.auto) w.notify(`${c.name} batal ${q.label.toLowerCase()}: ${reason}.`, 'bad', `gagal:${c.id}:${q.action}`, 60);
    emit('action', { char: c.id, action: q, phase: 'cancel', reason });
  }

  /* ---------------------------------------------------------- selesai / berhenti */
  /** Membersihkan aksi berjalan dan mengembalikan karakter ke titik berdiri yang aman. */
  function release(c: CharacterState): void {
    const rt = rtOf(w, c.id), q = c.current;
    if (c.mode === 'walk') mover.stop(c.id);
    settleWork(w, c);
    if ((c.mode === 'use' || c.mode === 'away') && rt.goal) { c.pos = [...rt.goal.pos]; c.level = rt.goal.level; }
    c.mode = 'idle'; c.current = null; c.progress = 0;
    rt.phase = 'none'; rt.goal = null; rt.elapsed = 0; rt.meal = 0; rt.tries = 0;
    rt.thinkAt = state.minutes + 1 + Math.floor(w.rand() * 3);
    if (q?.action === 'chat') {
      const t = q.target ? state.characters[q.target] : undefined;
      if (t?.current?.action === 'chat' && t.current.target === c.id && t.mode === 'use') release(t);
    }
  }
  function abort(c: CharacterState, reason?: string): void {
    const q = c.current;
    if (!q) return;
    release(c);
    if (reason) giveUp(c, q, reason); else emit('action', { char: c.id, action: q, phase: 'cancel' });
  }
  const follow = (c: CharacterState, action: 'eat'): void => {
    if (c.queue[0]?.action !== action) c.queue.unshift({ id: w.id('a'), action, item: null, point: null, auto: true, label: ACTIONS[action].label });
  };
  function finish(c: CharacterState): void {
    const q = c.current!, rt = rtOf(w, c.id), now = state.minutes, away = q.point === AWAY, elapsed = rt.elapsed;
    switch (q.action) {
      case 'cook':
        mem.meals.quality = Math.min(70, 48 + (c.skills.memasak ?? 0) * 0.22);
        mem.meals.until = now + 14 * 60;
        mem.meals.n += rt.meal;
        if (c.needs.lapar < 85) follow(c, 'eat');
        break;
      case 'get_food': rt.food = away ? 45 : 30; follow(c, 'eat'); break;
      case 'eat': mem.dishes += 1; break;
      case 'wash_dishes': mem.dishes = 0; break;
      case 'laundry': mem.laundry = 0; break;
      case 'toilet': rt.toiletAt = now; break;
      case 'chat': {
        const t = q.target ? state.characters[q.target] : undefined;
        if (t) chatOutcome(w, c, t, Math.min(1, elapsed / ACTIONS.chat.minutes));
        break;
      }
      default: break;
    }
    train(c, q.action, elapsed);
    rt.recent = [q.action, ...rt.recent].slice(0, 4);
    release(c);
    emit('action', { char: c.id, action: q, phase: 'end' });
  }

  /* ---------------------------------------------------------- tiba dan memakai */
  function arrive(c: CharacterState): void {
    const q = c.current!, rt = rtOf(w, c.id), def = ACTIONS[q.action], day = dayOf(state.minutes);
    if (rt.goal) { c.level = rt.goal.level; }
    rt.elapsed = 0;
    rt.duration = Math.max(1, Math.round(def.minutes * (q.auto ? 0.85 + 0.3 * w.rand() : 1)));
    if (q.point === AWAY) {
      if (isGuest(w, c.id)) { removeGuest(w, c.id); emit('change', 'characters'); return; }
      if (q.action === 'get_food') {
        if (!w.spend(WARUNG_COST, `Makan di warung (${c.name})`, 'makan')) { rt.avoid[AWAY] = state.minutes + 240; abort(c, 'uang tidak cukup'); return; }
        rt.duration = 25;
      } else { rt.workDay = day; rt.worked = 0; }
      rt.phase = 'use'; c.mode = 'away';
      return;
    }
    if (q.action === 'chat') {
      const t = q.target ? state.characters[q.target] : undefined;
      if (!t || !talkable(t) || flatDist(t.pos, c.pos) > 2.6 || t.level !== c.level) { retry(c, `${t?.name ?? 'orangnya'} sudah pergi`); return; }
      c.rot = faceTo(c.pos, t.pos);
      if (t.mode === 'idle') {
        const tr = rtOf(w, t.id);
        t.current = { id: w.id('a'), action: 'chat', item: null, point: null, target: c.id, auto: true, label: `Mengobrol dengan ${c.name}` };
        t.mode = 'use'; t.rot = faceTo(t.pos, c.pos);
        tr.phase = 'use'; tr.elapsed = 0; tr.duration = rt.duration + 1; tr.goal = { pos: [...t.pos], level: t.level };
      }
    }
    const spot = spotOf(q);
    if (q.item) {
      const no = spot ? unavailable(spot, q.action, w.util) : 'bendanya sudah tidak ada';
      if (!spot || no) { abort(c, no ?? ''); return; }
      c.pos = [...spot.pos]; c.rot = spot.facing;
    }
    if (q.action === 'eat') {
      if (rt.food) { rt.meal = rt.food; rt.food = 0; }
      else if (mem.meals.n > 0) { rt.meal = mem.meals.quality; mem.meals.n--; }
      else { abort(c, 'makanannya sudah habis'); return; }
    } else if (q.action === 'cook') {
      rt.meal = takeIngredients(w, Math.max(2, Math.min(6, residents(w).length * 2)));
      if (!rt.meal) { abort(c, 'tidak ada bahan dan uang tidak cukup'); return; }
    } else if (q.action === 'get_food' && !takeIngredients(w, 1)) { abort(c, 'dapur kosong dan uang tidak cukup'); return; }
    else if (q.action === 'sleep') rt.duration = sleepMinutes(c, spot);
    else if (q.action === 'work' && homeWorkLeft(w, c) > 0) {
      if (rt.workDay !== day) { rt.workDay = day; rt.worked = 0; }
      rt.duration = Math.max(5, Math.min(rt.duration, homeWorkLeft(w, c)));
    }
    rt.phase = 'use'; c.mode = 'use';
  }
  function sleepMinutes(c: CharacterState, spot: Spot | null): number {
    const h = hourOf(state.minutes);
    if (activityAt(c.schedule, h) === 'tidur') {
      const wake = Math.min(...c.schedule.filter((s) => s.activity !== 'tidur').map((s) => (s.hour > h ? s.hour : s.hour + 24)));
      if (Number.isFinite(wake)) return Math.max(30, Math.round((wake - h) * 60));
    }
    return Math.max(60, Math.min(600, Math.round(((96 - c.needs.energi) / gainRate(c, 'sleep', 'energi', spot)) * 60)));
  }
  /** Tujuan gagal dicapai: coba alternatif beberapa kali sebelum menyerah. */
  function retry(c: CharacterState, reason: string): void {
    const q = c.current!, rt = rtOf(w, c.id), tries = rt.tries + 1;
    mover.stop(c.id);
    rt.avoid[q.point === AWAY ? AWAY : q.target ? `chat/${q.target}` : `${q.item}/${q.point}`] = state.minutes + 120;
    rt.tries = tries;
    if (tries < 3 && !route(c, q)) return;
    abort(c, reason);
  }

  function useStep(c: CharacterState, dt: number): void {
    const q = c.current!, rt = rtOf(w, c.id), job = jobOf(c), h = hourOf(state.minutes);
    rt.elapsed += dt;
    if (c.mode === 'away' && q.action === 'work') {
      if (!job) { finish(c); return; }
      if (h >= job.start && h < job.end) { rt.worked += dt; rt.unpaid += dt; }
      c.progress = Math.max(0, Math.min(1, (h - job.start) / (job.end - job.start)));
      if (h >= job.end || dayOf(state.minutes) !== rt.workDay) finish(c);
      return;
    }
    c.progress = Math.min(1, rt.elapsed / rt.duration);
    const spot = spotOf(q), def = ACTIONS[q.action];
    if (q.item) {
      const no = spot ? unavailable(spot, q.action, w.util) : 'bendanya sudah tidak ada';
      if (no) { abort(c, no); return; }
      if (def.litres && spot!.meta.utilities?.water) { const l = (def.litres * dt) / rt.duration; mem.litres += l; state.utilities.waterLitres += l; }
    }
    if (q.action === 'chat') {
      const t = q.target ? state.characters[q.target] : undefined;
      if (!t || t.mode !== 'use' || !(talkable(t) || t.current?.target === c.id)) { finish(c); return; }
    }
    if (q.action === 'work' && job?.atHome && homeWorkLeft(w, c) > 0 && rt.workDay === dayOf(state.minutes)) {
      rt.worked += dt;
      rt.unpaid += dt * (mem.cut.internet ? 0.5 : 1) * (spot?.point.actions.includes('work') ? 1 : 0.7);
    }
    if (rt.elapsed >= rt.duration) {
      const tired = q.action === 'sleep' && c.needs.energi < 60 && rt.elapsed < 660 && !(job && canWorkToday(c));
      if (tired) rt.duration += 30; else finish(c);
    } else if (q.auto && rt.elapsed >= def.minutes * 0.3 && EARLY.has(q.action)) {
      let main = NEEDS[0];
      for (const n of NEEDS) if ((def.gain[n] ?? 0) > (def.gain[main] ?? 0)) main = n;
      if (c.needs[main] >= 98.5) finish(c);
    }
  }
  const canWorkToday = (c: CharacterState) => canCommute(w, c) || homeWorkLeft(w, c) > 0;

  /* ---------------------------------------------------------- langkah */
  function stepCharacter(c: CharacterState, dt: number): void {
    const rt = rtOf(w, c.id), now = state.minutes, guest = isGuest(w, c.id);
    if (!guest) {
      // cukup sekali per menit game; durasi aksi selalu menit bulat sehingga hasilnya tetap penuh
      if (crossed(now - dt, now, 1)) updateNeeds(w, c, c.current ? spotOf(c.current) : null, 1);
      if (canCommute(w, c) && (!c.current || (c.current.auto && c.current.point !== AWAY))) {
        if (c.current) abort(c);
        begin(c, { id: w.id('a'), action: 'work', item: null, point: AWAY, auto: true, label: `Berangkat kerja (${jobOf(c)!.name})` }, dt);
        return;
      }
    }
    if (c.current) {
      if (rt.phase === 'use') { useStep(c, dt); return; }
      rt.elapsed += dt;
      if (reissue.delete(c.id) && rt.goal) mover.goTo(c.id, rt.goal);
      const s = mover.status(c.id);
      if (s === 'arrived') arrive(c);
      else if (s === 'blocked' || rt.elapsed > WALK_LIMIT) retry(c, 'jalannya terhalang');
      return;
    }
    if (guest && now >= w.mem.guest!.leaveAt) {
      if (!begin(c, { id: w.id('a'), action: 'relax', item: null, point: AWAY, auto: true, label: 'Pulang' }, dt) || !c.current) { removeGuest(w, c.id); emit('change', 'characters'); }
      return;
    }
    if (c.queue.length) {
      if (begin(c, c.queue[0], dt)) c.queue.splice(0, 1);
      return;
    }
    if (c.autonomy && now >= rt.thinkAt) {
      const plan = choose(w, c);
      rt.thinkAt = now + 3 + Math.floor(w.rand() * 4);
      if (plan) begin(c, { id: w.id('a'), ...plan }, dt);
    } else if (!c.autonomy && c.needs.energi < 2) {
      w.notify(`${c.name} tertidur karena kelelahan.`, 'bad', `pingsan:${c.id}`);
      begin(c, { id: w.id('a'), action: 'sleep', item: null, point: null, auto: true, label: 'Tertidur karena kelelahan' }, dt);
    }
  }

  function step(): void {
    const prev = state.minutes, now = (state.minutes += STEP), hourTick = crossed(prev, now, 60), dayTick = crossed(prev, now, DAY);
    updateWeather(w, STEP);
    if (crossed(prev, now, 5)) {
      const watts = state.utilities.powerOn ? currentWatts(w) : 0;
      state.utilities.wattsUsed = Math.round(watts);
      mem.kwh += (watts * 5) / 60_000;
    }
    for (const c of Object.values(state.characters)) if (state.characters[c.id]) stepCharacter(c, STEP);
    if (hourTick) {
      const hour = Math.floor(hourOf(now)), people = residents(w);
      if (dayTick) { newDay(w); relationshipsDay(w); mem.laundry += people.length; emit('day', { day: dayOf(now) }); }
      if (mem.meals.n && now > mem.meals.until) mem.meals.n = 0;
      householdHour(w, hour);
      for (const c of people) {
        for (const n of NEEDS) if (c.needs[n] < CRITICAL && c.mode !== 'away') w.notify(`${c.name} ${NEED_TEXT[n]}.`, 'bad', `butuh:${c.id}:${n}`, 480);
        const a = rtOf(w, c.id).avoid;
        for (const k of Object.keys(a)) if (a[k] < now) delete a[k];
      }
      for (const k of Object.keys(mem.notices)) if (mem.notices[k] < now - 2 * DAY) delete mem.notices[k];
      const at = fronts(3).find((g) => people.some((p) => mover.reachable(p.id, g)));
      if (at && maybeVisit(w, at)) emit('change', 'characters');
      emit('hour', { hour, day: dayOf(now) });
    }
    syncUtilities();
  }

  function moveIn(): void {
    // karakter baru tanpa posisi berdiri di depan lahan
    Object.values(state.characters).forEach((c, i) => {
      if (c.mode === 'idle' && c.level === null && c.pos.every((v) => v === 0)) c.pos = [...fronts(i)[0].pos];
    });
  }

  store.subscribe((changes, reason) => {
    if (reason === 'load') { status = null; return; }
    dirty = DEBOUNCE;
    const moved = new Set<Id>(), levels = new Set<Id>();
    for (const ch of changes) {
      if (ch.kind === 'levels') levels.add(ch.id);
      if (ch.kind !== 'items' || !ch.before) continue;
      const a = ch.before as { pos: unknown[]; rot: number; level: Id; asset: Id }, b = ch.after as typeof a | null;
      if (!b || a.rot !== b.rot || a.level !== b.level || a.asset !== b.asset || a.pos.some((v, i) => v !== b.pos[i])) moved.add(ch.id);
    }
    for (const c of Object.values(state.characters)) {
      const id = c.current?.item;
      if (!id) continue;
      const it = store.doc.items[id];
      if (moved.has(id) || !it || levels.has(it.level)) abort(c, it ? 'bendanya dipindahkan' : 'bendanya disingkirkan');
    }
  });
  moveIn();

  const char = (id: Id): CharacterState | null => state.characters[id] ?? null;
  return {
    get state() { return state; },
    jobs: JOBS,
    setMover(m) { mover = m; for (const c of Object.values(state.characters)) if (c.mode === 'walk') reissue.add(c.id); },
    tick(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      if (dirty > 0 && (dirty -= dt) <= 0) refreshHouse();
      house();
      mem.acc += dt * RATE[state.speed];
      while (mem.acc >= STEP) {
        mem.acc -= STEP;
        held = true;
        try { step(); } finally { held = false; }
        flush();
      }
    },
    setSpeed(s) { if (s in RATE && s !== state.speed) { state.speed = s; emit('change', 'speed'); } },
    enqueue(id, a) {
      const c = char(id);
      if (!c) return;
      if (isGuest(w, id)) { w.notify(`${c.name} adalah tamu dan tidak bisa diperintah.`, 'info', 'tamu', 10); return; }
      if (!a.auto) {
        if (c.current?.auto && c.mode !== 'away') abort(c);
        c.queue = c.queue.filter((q) => !q.auto);
      }
      if (c.queue.length >= QUEUE_LIMIT) { w.notify(`Antrean ${c.name} sudah penuh.`, 'info', `penuh:${id}`, 10); return; }
      c.queue.push({ ...a, id: w.id('a') });
      emit('change', 'queue');
    },
    cancel(id, actionId) {
      const c = char(id);
      if (!c) return;
      if (c.current?.id === actionId) {
        if (c.current.action === 'work') rtOf(w, id).workDay = dayOf(state.minutes);
        abort(c);
        rtOf(w, id).thinkAt = state.minutes + 5;
      } else c.queue = c.queue.filter((q) => q.id !== actionId);
      emit('change', 'queue');
    },
    setAutonomy(id, on) { const c = char(id); if (c) { c.autonomy = on; emit('change', 'characters'); } },
    setJob(id, job) {
      const c = char(id), j = JOBS.find((x) => x.id === job) ?? null;
      if (!c || isGuest(w, id) || (job && !j)) return;
      if (c.current?.action === 'work') abort(c);
      const rt = rtOf(w, id);
      // pekerjaan baru dimulai besok bila hari ini sudah bekerja
      if (rt.workDay === dayOf(state.minutes)) rt.worked = DAY;
      c.job = j?.id ?? null;
      c.schedule = scheduleFor(j);
      w.notify(j ? `${c.name} sekarang bekerja sebagai ${j.name}.` : `${c.name} berhenti bekerja.`, 'info');
      emit('change', 'characters');
    },
    spend: w.spend, earn: w.earn,
    payBill: (id) => { const ok = payBill(w, id); syncUtilities(); return ok; },
    actionsFor(item) {
      const out = new Map<string, { action: Spot['actions'][number]; point: string; label: string; free: boolean }>();
      for (const s of getSpots()) {
        if (s.item.id !== item.id) continue;
        for (const a of s.actions) {
          if (unavailable(s, a, w.util)) continue;
          const free = !occupant(w, s, null), had = out.get(a);
          if (!had || (free && !had.free)) out.set(a, { action: a, point: s.point.id, label: ACTIONS[a].label, free });
        }
      }
      return [...out.values()].map(({ action, point, label }) => ({ action, point, label }));
    },
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    serialize(): SavedSim { return structuredClone({ ...state, internal: mem }); },
    load(s) {
      const { internal, ...rest } = structuredClone(s) as SavedSim;
      state = rest;
      mem = internal ?? newMemory(freshSeed());
      status = null; dirty = 0;
      reissue.clear();
      for (const c of Object.values(state.characters)) {
        if (c.mode === 'walk') reissue.add(c.id);
        // simpanan tanpa memori internal tidak tahu fase aksi: mulai lagi dari menganggur
        if (c.current && !mem.rt[c.id]) { c.current = null; c.mode = 'idle'; c.progress = 0; }
      }
      moveIn();
      emit('change', 'load');
    },
  };
}

/** Kegiatan yang boleh selesai lebih awal bila kebutuhannya sudah penuh. */
const EARLY = new Set(['nap', 'sit', 'watch_tv', 'shower', 'bathe', 'read', 'play', 'relax', 'chat', 'garden', 'mirror']);
