/**
 * Sutradara karakter: SimState -> tubuh di layar.
 * Kepemilikan pos/rot/level: selama mode 'walk' ditulis di sini, di luar itu ditulis sim dan tubuh menyusul dengan transisi halus.
 */
import * as THREE from 'three';
import type {
  AssetLibrary, CharacterDirector, CharacterMover, CharacterState, Engine, Goal, HouseView, Id, PoseId, SimApi, Vec3,
} from '../contracts';
import { interactionWorld, itemLevelY } from '../building/geometry';
import type { HouseStore } from '../building/store';
import { RATE } from '../simulation/time';
import { CharacterAnimator, clipFor } from './animator';
import { createNav, type DoorHit, type Nav, type Route } from './nav';
import { gearFor, onDuty, Wearer } from './wearables';

export const WALK_SPEED = 1.3;
export const RUN_SPEED = 2.8;
const SMOOTH = 0.15;             // m; pembulatan sudut jalur, jauh di bawah jarak bebas 0,22
const POSE_TIME = 0.45;          // detik; peralihan duduk/tidur
const DOOR_TIME = 0.5;
const PASS = 0.55;               // jarak samping aman antar karakter

interface Task {
  goal: Goal; run: boolean; status: 'moving' | 'arrived' | 'blocked';
  route: Route | null; cum: number[]; doors: DoorHit[]; rev: number; s: number; v: number; side: number; stuck: number; queued: number; waiting: boolean;
}
interface Actor {
  id: Id; asset: Id; body: THREE.Group; anim: CharacterAnimator | null; dead: boolean;
  pos: Vec3; rot: number; pose: PoseId; look: CharacterState['look']; lookKey: string;
  target: Vec3; targetRot: number; from: Vec3; fromRot: number; blend: number;   // blend 0..1, 1 = selesai
  task: Task | null; placed: boolean;
  /** aksesori: sedang bertugas, dan keadaan terakhir yang sudah diterapkan */
  wear: Wearer | null; duty: boolean; gear: string;
}
/** owner: yang sedang lewat; orang dari arah berlawanan menunggu di luar kusen */
interface Door { owner: Id | null; claim: number; amount: number; hold: number; x: number; z: number; y: number }

export interface DirectorDeps {
  store: HouseStore; assets: AssetLibrary; engine: Engine; view: HouseView; sim: SimApi;
  /** hanya untuk halaman dev: tubuh pengganti selama GLB belum ada */
  stand_in?: (c: CharacterState) => THREE.Object3D;
}
export type Director = CharacterDirector & { nav: Nav };

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t: number): number => t * t * (3 - 2 * t);
const keyOf = (l: CharacterState['look']): string => `${l.skin}|${l.hair}|${l.hairColor}|${l.top}|${l.bottom}|${l.topColor}|${l.bottomColor}`;

export function createCharacterDirector({ store, assets, view, sim, stand_in }: DirectorDeps): Director {
  const root = new THREE.Group();
  root.name = 'karakter';
  const nav = createNav(store, assets), actors = new Map<Id, Actor>(), doors = new Map<Id, Door>();
  let active: Id | null = null, clock = 0, levelClock = Infinity;
  const hidden = new Set<Id>();
  const P: Vec3 = [0, 0, 0], Q: Vec3 = [0, 0, 0], box = new THREE.Box3(), hitPoint = new THREE.Vector3();

  /* ---- penanda karakter aktif: panah kecil dan cincin di lantai ---- */
  const marker = new THREE.Group(), ringMat = new THREE.MeshBasicMaterial({ color: '#ffb45a', transparent: true, opacity: 0.75, depthWrite: false });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 20).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff9d3c' }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.31, 40).rotateX(-Math.PI / 2), ringMat);
  marker.add(arrow, ring);
  marker.visible = false;
  root.add(marker);

  /* ---- jalur ---- */

  /** Titik lantai karakter. Saat memakai benda, pos ada di jok/kasur, jadi pakai titik approach. */
  function origin(c: CharacterState): Goal {
    const q = c.current;
    if (c.mode === 'use' && q?.item && q.point) {
      const item = store.get('items', q.item), point = item && assets.asset(item.asset)?.interactionPoints.find((p) => p.id === q.point);
      if (item && point) {
        const at = interactionWorld(item, point, itemLevelY(store.doc, item)).approach;
        at[1] = nav.floorY(c.level, at[0], at[2]) ?? c.pos[1];
        return { pos: at, level: c.level };
      }
    }
    return { pos: c.pos, level: c.level };
  }

  function plan(t: Task, from: Goal): void {
    t.rev = nav.revision;
    t.route = nav.findRoute(from, t.goal);
    t.s = 0; t.side = 0;
    t.status = t.route ? 'moving' : 'blocked';
    if (!t.route) { t.v = 0; return; }
    t.cum = [0];
    const p = t.route.points;
    for (let i = 1; i < p.length; i++) t.cum.push(t.cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
    t.doors = nav.doorsOn(t.route);
  }

  const mover: CharacterMover = {
    goTo(id, goal, run = false) {
      const c = sim.state.characters[id], a = actors.get(id) ?? (c && spawn(c));
      if (!c || !a) return;
      a.task = { goal: { pos: [...goal.pos], level: goal.level }, run, status: 'moving', route: null, cum: [], doors: [], rev: -1, s: 0, v: a.task?.v ?? 0, side: 0, stuck: 0, queued: 0, waiting: false };
      plan(a.task, origin(c));
    },
    status: (id) => actors.get(id)?.task?.status ?? 'arrived',
    reachable(id, goal) { const c = sim.state.characters[id]; return !!c && nav.reachable(origin(c), goal); },
    stop(id) { const a = actors.get(id); if (a) a.task = null; },
  };

  /** titik pada jarak s; mengembalikan indeks ruas */
  function sample(t: Task, s: number, out: Vec3): number {
    const p = t.route!.points, cum = t.cum;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    if (p.length < 2) { out[0] = p[0][0]; out[1] = p[0][1]; out[2] = p[0][2]; return 0; }
    const l = cum[i] - cum[i - 1], k = l > 0 ? Math.max(0, Math.min(1, (s - cum[i - 1]) / l)) : 1, a = p[i - 1], b = p[i];
    for (let j = 0; j < 3; j++) out[j] = a[j] + (b[j] - a[j]) * k;
    return k < 0.5 ? i - 1 : i;
  }

  /* ---- berjalan ---- */

  function walk(a: Actor, c: CharacterState, t: Task, dt: number, rate: number): void {
    if (t.rev !== nav.revision) plan(t, { pos: c.pos, level: c.level });
    if (t.status !== 'moving' || !t.route) { a.anim?.play('idle'); return; }
    const L = t.route.length, top = t.run ? RUN_SPEED : WALK_SPEED;
    let left = dt * rate, idx = 0;
    t.waiting = false;
    while (left > 1e-6 && t.s < L) {
      const h = Math.min(left, 0.05);
      left -= h;
      sample(t, Math.min(L, t.s + 0.25), Q);
      sample(t, Math.max(0, t.s - 0.05), P);
      const dx = Q[0] - P[0], dz = Q[2] - P[2], d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d;
      const turn = wrap(Math.atan2(fx, fz) - a.rot);
      a.rot = wrap(a.rot + Math.max(-7 * h, Math.min(7 * h, turn * (1 - Math.exp(-h * 9)))));
      let want = Math.min(top, Math.sqrt(6 * (L - t.s)) + 0.12) * Math.max(0.12, Math.cos(Math.min(Math.abs(turn), Math.PI / 2)));

      for (const k of t.doors) {
        const ahead = k.s - t.s;
        if (ahead > 1.1 + top * 0.2 || ahead < -0.75) continue;
        let door = doors.get(k.id);
        if (!door) { sample(t, k.s, P); doors.set(k.id, door = { owner: null, claim: 0, amount: 0, hold: 0, x: P[0], z: P[2], y: P[1] }); }
        door.hold = 0.45;
        door.amount = Math.min(1, door.amount + h / DOOR_TIME);
        if (ahead > 0 && ahead < 0.55 && door.amount < 0.6) { want = 0; t.waiting = true; }
        if (ahead < -0.6) { if (door.owner === a.id) door.owner = null; continue; }
        const other = door.owner !== a.id && door.claim > clock ? actors.get(door.owner ?? '') : undefined;
        if (!other || ahead <= 0.35) { if (ahead < 1.1) { door.owner = a.id; door.claim = clock + 0.3; } }
        else if (Math.cos(other.rot - a.rot) < 0.3 && ahead < 0.85 && t.queued < 4) { want = 0; t.queued += h; }
      }

      // menghindar ke sisi yang lebih longgar; berhadapan lurus = keduanya ke kanan
      let side = 0;
      for (const o of actors.values()) {
        if (o === a || !o.body.visible || Math.abs(o.pos[1] - a.pos[1]) > 0.8) continue;
        const rx = o.pos[0] - a.pos[0], rz = o.pos[2] - a.pos[2], fwd = rx * fx + rz * fz, lat = -rx * fz + rz * fx + t.side;   // lat: terhadap garis jalur
        if (fwd < -0.15 || fwd > 1.3 || Math.abs(lat) > PASS) continue;
        const moving = o.task?.status === 'moving', same = moving && Math.cos(o.rot - a.rot) > 0.3;
        if (same) { if (fwd > 0.05 && t.stuck < 2.5 && (o.task!.v < t.v || fwd < 0.5)) want = Math.min(want, top * Math.max(0, (fwd - 0.35) / 0.6)); continue; }
        side = lat <= 0.12 ? Math.max(side, Math.min(0.45, lat + PASS)) : Math.min(side, Math.max(-0.45, lat - PASS));
      }
      t.stuck = want < 0.1 && !t.waiting ? t.stuck + h : Math.max(0, t.stuck - h);
      side *= Math.min(1, (L - t.s) / 0.5);
      t.side += Math.max(-h * 0.9, Math.min(h * 0.9, side - t.side));
      t.v += Math.max(-h * 9, Math.min(h * 4.5, want - t.v));
      t.s = Math.min(L, t.s + Math.max(0, t.v) * h);

      idx = sample(t, t.s, P);
      const m = Math.min(SMOOTH, t.s, L - t.s);
      const x0 = P[0], y0 = P[1], z0 = P[2];
      sample(t, t.s - m, P); sample(t, t.s + m, Q);
      const x = (x0 + P[0] + Q[0]) / 3, y = (y0 + P[1] + Q[1]) / 3, z = (z0 + P[2] + Q[2]) / 3, level = t.route.levels[idx];
      let k = t.side;
      for (let n = 0; k && !nav.isFree(level, x - fz * k, z + fx * k); n++) k = n < 4 ? k * 0.5 : 0;
      t.side = k;
      a.pos[0] = x - fz * k; a.pos[1] = y; a.pos[2] = z + fx * k;
      c.level = level;
    }
    if (t.s >= L - 1e-4) {
      const end = t.route.points[t.route.points.length - 1];
      a.pos[0] = end[0]; a.pos[1] = end[1]; a.pos[2] = end[2];
      c.level = t.route.levels[t.route.levels.length - 1];
      t.status = 'arrived'; t.v = 0;
    }
    c.pos[0] = a.pos[0]; c.pos[1] = a.pos[1]; c.pos[2] = a.pos[2]; c.rot = a.rot;
    if (t.waiting && t.v < 0.2) a.anim?.play('open_door', 0.15, 1.6);
    else if (t.v > 0.08) a.anim?.locomotion(t.v, rate);
    else a.anim?.play('idle');
  }

  /* ---- pose di luar jalan ---- */

  function poseOf(c: CharacterState): PoseId {
    const q = c.current;
    if (c.mode !== 'use' || !q) return 'stand';
    if (q.item && q.point) {
      const item = store.get('items', q.item), point = item && assets.asset(item.asset)?.interactionPoints.find((p) => p.id === q.point);
      if (point) return point.pose === 'sit' && (q.action === 'sleep' || q.action === 'nap') ? 'sit' : point.pose;
    }
    return q.action === 'sleep' || q.action === 'nap' ? 'lie' : 'stand';
  }

  function settle(a: Actor, c: CharacterState, dt: number, rate: number): void {
    const pose = poseOf(c), y = c.pos[1] - (pose === 'sit' ? a.anim?.seat ?? 0.45 : 0);
    if (pose !== a.pose || Math.abs(a.target[0] - c.pos[0]) + Math.abs(a.target[1] - y) + Math.abs(a.target[2] - c.pos[2]) > 0.01 || Math.abs(wrap(a.targetRot - c.rot)) > 0.01) {
      begin(a, c.pos[0], y, c.pos[2], c.rot);
      a.pose = pose;
    }
    glide(a, dt);
    a.anim?.play(clipFor(c.mode === 'use' ? c.current?.action ?? null : null, pose), 0.35, Math.min(2, Math.sqrt(rate)));
  }

  /** mulai transisi tubuh ke posisi baru; terlalu jauh = langsung pindah */
  function begin(a: Actor, x: number, y: number, z: number, rot: number): void {
    const far = !a.placed || Math.hypot(a.pos[0] - x, a.pos[1] - y, a.pos[2] - z) > 2.5;
    a.from[0] = a.pos[0]; a.from[1] = a.pos[1]; a.from[2] = a.pos[2]; a.fromRot = a.rot;
    a.target[0] = x; a.target[1] = y; a.target[2] = z; a.targetRot = rot;
    a.blend = far ? 1 : 0; a.placed = true;
    if (far) { a.pos[0] = x; a.pos[1] = y; a.pos[2] = z; a.rot = rot; }
  }
  function glide(a: Actor, dt: number): void {
    if (a.blend >= 1) return;
    a.blend = Math.min(1, a.blend + dt / POSE_TIME);
    const k = ease(a.blend);
    for (let i = 0; i < 3; i++) a.pos[i] = a.from[i] + (a.target[i] - a.from[i]) * k;
    a.rot = wrap(a.fromRot + wrap(a.targetRot - a.fromRot) * k);
  }

  /* ---- siklus hidup ---- */

  function spawn(c: CharacterState): Actor {
    const a: Actor = {
      id: c.id, asset: c.asset, body: new THREE.Group(), anim: null, dead: false, pos: [...c.pos], rot: c.rot, pose: 'stand', look: { ...c.look }, lookKey: keyOf(c.look),
      target: [...c.pos], targetRot: c.rot, from: [...c.pos], fromRot: c.rot, blend: 1, task: null, placed: false,
      wear: null, duty: false, gear: '',
    };
    a.body.name = `karakter:${c.id}`;
    a.body.userData = { character: c.id };
    root.add(a.body);
    actors.set(c.id, a);
    const meta = assets.asset(c.asset);
    const dummy = stand_in && !meta ? stand_in(c) : null;
    if (dummy) a.body.add(dummy);
    else if (!meta) console.warn(`Karakter '${c.asset}' tidak ada di katalog.`);
    else assets.gltf(c.asset).then((src) => {
      if (a.dead) return;
      a.anim = new CharacterAnimator(src, meta, a.look);
      a.body.add(a.anim.root);
      a.wear = new Wearer(assets, c.asset, a.anim);
    }).catch((e) => console.warn(`Karakter '${c.asset}' gagal dimuat`, e));
    return a;
  }
  function kill(a: Actor): void {
    a.dead = true;
    a.wear?.dispose();
    a.anim?.dispose();
    a.body.removeFromParent();
    actors.delete(a.id);
  }

  /** Pasang atau lepas aksesori hanya saat keadaannya berubah. */
  function dressUp(a: Actor, c: CharacterState): void {
    if (!a.wear) return;
    const key = `${a.duty}|${c.level === null}|${c.mode === 'use' ? c.current?.action : ''}|${c.job}|${c.name}`;
    if (key === a.gear) return;
    a.gear = key;
    void a.wear.set(gearFor(c, a.duty));
  }

  /** Grup tanah halaman di HouseView; tersembunyi saat pemain melihat basement. */
  const YARD = '@tanah';
  /** Lantai yang sedang disembunyikan HouseView, dibaca dari keterlihatan grup levelnya. */
  function scanLevels(): void {
    hidden.clear();
    for (const id of [YARD, ...Object.keys(store.doc.levels)]) for (let o = view.objectOf('levels', id); o; o = o.parent) if (!o.visible) { hidden.add(id); break; }
  }

  function moveDoors(dt: number): void {
    for (const [id, d] of doors) {
      if (!store.get('openings', id)) { doors.delete(id); continue; }
      d.hold -= dt;
      if (d.hold <= 0) {
        let near = false;
        for (const a of actors.values()) if (a.body.visible && Math.hypot(a.pos[0] - d.x, a.pos[2] - d.z) < 0.5 && Math.abs(a.pos[1] - d.y) < 0.6) near = true;
        if (!near) d.amount = Math.max(0, d.amount - dt / DOOR_TIME);
      }
      view.setOpen('openings', id, ease(d.amount));
      if (d.amount === 0 && d.hold <= 0) doors.delete(id);
    }
  }

  function update(dt: number): void {
    const state = sim.state, rate = RATE[state.speed], people = state.characters;
    clock += dt;
    if ((levelClock += dt) > 0.25 || dt === 0) { levelClock = 0; scanLevels(); }
    for (const a of [...actors.values()]) if (!people[a.id] || people[a.id].asset !== a.asset) kill(a);
    for (const id in people) {
      const c = people[id], a = actors.get(id) ?? spawn(c), key = keyOf(c.look);
      if (key !== a.lookKey) { a.lookKey = key; a.look = { ...c.look }; a.anim?.applyLook(a.look); }
      a.duty = onDuty(a.duty, c);
      if (c.mode === 'away') { a.body.visible = false; a.placed = false; a.task = null; continue; }
      const step = rate ? dt : 0;
      const t = a.task;
      if (c.mode === 'walk' && t) {
        // bangun dari kursi/kasur dulu, baru berjalan
        if (a.pose !== 'stand' || !a.placed || Math.hypot(a.pos[0] - c.pos[0], a.pos[2] - c.pos[2]) > 0.05 && a.blend >= 1) {
          a.pose = 'stand';
          begin(a, c.pos[0], c.pos[1], c.pos[2], a.rot);
        }
        if (a.blend < 1) { glide(a, step * Math.min(3, rate)); a.anim?.play('idle', 0.35); }
        else if (step) walk(a, c, t, step, rate);
        a.target[0] = c.pos[0]; a.target[1] = c.pos[1]; a.target[2] = c.pos[2]; a.targetRot = a.rot;
        if (a.blend >= 1) c.rot = a.rot;
      } else {
        if (c.mode !== 'walk') a.task = null;
        settle(a, c, step * Math.min(3, rate || 1), rate);
      }
      a.body.visible = !hidden.has(c.level ?? YARD);
      a.body.position.fromArray(a.pos);
      a.body.rotation.y = a.rot;
      a.anim?.setShoes(c.level === null && a.pose !== 'lie', a.look);
      dressUp(a, c);
      if (a.body.visible) a.anim?.update(step);
    }
    moveDoors(rate ? dt * rate : 0);
    const a = active ? actors.get(active) : undefined;
    marker.visible = !!a?.body.visible;
    if (a && marker.visible) {
      const lie = a.pose === 'lie', head = lie ? 0.55 : a.pose === 'sit' ? 1.45 : (a.anim?.height ?? 1.65) + 0.22;
      marker.position.set(a.pos[0], a.pos[1], a.pos[2]);
      arrow.position.y = head + Math.sin(clock * 2.6) * 0.025;
      ring.visible = a.pose === 'stand';
      ring.position.y = 0.02;
    }
  }

  return {
    root, mover, nav, update,
    pick(ray) {
      let best: Id | null = null, dist = Infinity;
      for (const a of actors.values()) {
        if (!a.body.visible) continue;
        const [x, y, z] = a.pos, h = a.anim?.height ?? 1.65;
        if (a.pose === 'lie') { const sx = Math.abs(Math.sin(a.rot)) * h / 2 + 0.25, sz = Math.abs(Math.cos(a.rot)) * h / 2 + 0.25; box.min.set(x - sx, y, z - sz); box.max.set(x + sx, y + 0.35, z + sz); }
        else { box.min.set(x - 0.27, y, z - 0.27); box.max.set(x + 0.27, y + (a.pose === 'sit' ? 1.25 : h), z + 0.27); }
        if (!ray.ray.intersectBox(box, hitPoint)) continue;
        const d = hitPoint.distanceTo(ray.ray.origin);
        if (d < dist) { dist = d; best = a.id; }
      }
      return best;
    },
    objectOf: (id) => actors.get(id)?.body ?? null,
    setActive(id) { active = id; },
    collide: (from, to) => nav.collide(from, to),
    dispose() {
      nav.dispose();
      for (const a of [...actors.values()]) kill(a);
      for (const m of [arrow, ring]) { m.geometry.dispose(); m.material.dispose(); }
      root.removeFromParent();
    },
  };
}
