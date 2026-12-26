/**
 * Kamera orbit, denah, dan jalan kaki.
 *
 * Input: tombol kanan = putar, tengah (atau Shift + kanan) = geser, roda = zoom ke kursor, WASD/panah = geser,
 * Q/E = putar, Shift = lebih cepat. Tombol kiri tidak pernah ditangkap atau dihentikan penyebarannya: ia milik
 * alat bangun. Hanya pada mode jalan, seret kiri ikut menoleh (klik biasa tetap sampai ke pendengar lain).
 * Sentuh: satu jari menggeser kamera, atau menggerakkan alat bila `touchTool` menjawab ya; dua jari mencubit untuk zoom, memuntir
 * untuk memutar, dan menyeret bersama untuk memiringkan (atau menggeser bila satu jari sedang milik alat).
 */
import * as THREE from 'three';
import type { CameraMode, Vec3 } from '../contracts';

export const EYE = 1.55;
const FOV = 42;
const WALK_FOV = 66;
const TAN = Math.tan((FOV * Math.PI) / 360);
const MIN_PITCH = 0.12, MAX_PITCH = 1.5;
const MIN_DIST = 2.2, MAX_DIST = 130;
/** Jarak pandang jauh sama di kedua lingkup: kota terlihat dari halaman rumah. */
const FAR = 2600;
export type Scope = 'rumah' | 'kota';
export interface Bounds { x0: number; z0: number; x1: number; z1: number }
const LIMITS: Record<Scope, { min: number; max: number; pitch: number }> = { rumah: { min: MIN_DIST, max: MAX_DIST, pitch: MIN_PITCH }, kota: { min: 16, max: 760, pitch: 0.24 } };
const clamp = THREE.MathUtils.clamp;

/** Pose orbit. yaw 0 = kamera di sisi +Z (jalan) menatap rumah. */
export interface OrbitPose { x: number; y: number; z: number; yaw: number; pitch: number; dist: number }

/**
 * Titik pada bidang y = pose.y di bawah koordinat layar (nx, ny dalam -1..1).
 * Dekat cakrawala jaraknya dibatasi agar geser dan zoom tetap terkendali.
 */
export function groundPoint(p: OrbitPose, nx: number, ny: number, aspect: number, ortho: boolean, out: THREE.Vector3): THREE.Vector3 {
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  if (ortho) {
    const h = p.dist * TAN, right = nx * h * aspect, up = ny * h;
    return out.set(p.x + cy * right - sy * up, p.y, p.z - sy * right - cy * up);
  }
  const sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
  // basis kamera: depan, kanan, atas
  const fx = -sy * cp, fy = -sp, fz = -cy * cp;
  const ux = -sy * sp, uy = cp, uz = -cy * sp;
  const a = nx * TAN * aspect, b = ny * TAN;
  let dx = fx + cy * a + ux * b;
  const dy = fy + uy * b;
  let dz = fz - sy * a + uz * b;
  const h = p.dist * sp;
  const maxT = p.dist * 2.5;
  const t = dy < -1e-4 ? Math.min(-h / dy, maxT) : maxT;
  dx *= t; dz *= t;
  return out.set(p.x + sy * cp * p.dist + dx, p.y, p.z + cy * cp * p.dist + dz);
}

/** Zoom dengan titik di bawah kursor tetap diam. */
export function zoomAt(p: OrbitPose, factor: number, nx: number, ny: number, aspect: number, ortho: boolean, tmp: THREE.Vector3, min = MIN_DIST, max = MAX_DIST): void {
  const next = clamp(p.dist * factor, min, max);
  const k = next / p.dist;
  groundPoint(p, nx, ny, aspect, ortho, tmp);
  p.x = tmp.x + (p.x - tmp.x) * k;
  p.z = tmp.z + (p.z - tmp.z) * k;
  p.dist = next;
}

/** true bila elemen sedang menerima teks atau punya arti sendiri untuk tombol papan ketik */
export function capturesKeys(el: Element | null): boolean {
  return !!el?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="menu"], [role="listbox"], [role="slider"]');
}

const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'] as const;

export class CameraRig {
  readonly persp = new THREE.PerspectiveCamera(FOV, 1, 0.2, FAR);
  readonly ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260);
  mode: CameraMode = 'orbit';
  /** pusat perhatian: titik yang dilihat (orbit/denah) atau posisi pemain (jalan) */
  readonly focusPoint = new THREE.Vector3();
  /** radius area di sekitar focusPoint yang perlu bayangan */
  viewRadius = 20;
  enabled = true;

  private readonly goal: OrbitPose = { x: 5, y: 0.3, z: 7, yaw: 0.55, pitch: 0.72, dist: 24 };
  private readonly cur: OrbitPose = { ...this.goal };
  private orbitYaw = 0.55;
  scope: Scope = 'rumah';
  private bounds: Bounds = { x0: -35, x1: 60, z0: -35, z1: 75 };
  /** pose lingkup yang sedang tidak dipakai */
  private readonly kept: Partial<Record<Scope, { pose: OrbitPose; bounds: Bounds }>> = {};
  // jalan kaki
  private readonly feet: Vec3 = [5, 0.3, 9];
  private readonly next: Vec3 = [0, 0, 0];
  private vx = 0;
  private vz = 0;
  private eyeY = 0.3 + EYE;
  private wYaw = 0; private wPitch = 0;
  private wYawGoal = 0; private wPitchGoal = 0;
  private collider: ((from: Vec3, to: Vec3) => Vec3) | null = null;

  private aspect = 1;
  private readonly keys = new Uint8Array(MOVE_KEYS.length);
  /** satu jari di titik layar ini milik alat, bukan kamera */
  touchTool: (x: number, y: number) => boolean = () => false;
  /** tuas jalan di layar sentuh, -1..1 */
  readonly stick = { x: 0, y: 0 };
  private readonly touches = new Map<number, { x: number; y: number }>();
  private gesture: { d: number; a: number; x: number; y: number; tool: boolean } | null = null;
  private toolTouch = false;
  private drag: 'orbit' | 'pan' | 'look' | null = null;
  private dragId = -1;
  private lastX = 0; private lastY = 0;
  private moved = 0;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly off: (() => void)[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.listen();
    this.apply();
  }

  get camera(): THREE.PerspectiveCamera | THREE.OrthographicCamera { return this.mode === 'plan' ? this.ortho : this.persp; }

  setMode(m: CameraMode): void {
    if (m === this.mode) return;
    const g = this.goal, prev = this.mode;
    if (prev === 'walk') {
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      g.x = this.feet[0]; g.y = this.feet[1]; g.z = this.feet[2];
      g.yaw = this.wYaw;
      g.dist = Math.min(g.dist, 16);
    }
    if (prev === 'plan') g.yaw = this.orbitYaw;
    if (m === 'plan') { this.orbitYaw = g.yaw; g.yaw = 0; }
    if (m === 'walk') {
      this.feet[0] = g.x; this.feet[1] = g.y; this.feet[2] = g.z;
      this.land();
      this.eyeY = this.feet[1] + EYE;
      this.wYaw = this.wYawGoal = prev === 'plan' ? this.orbitYaw : g.yaw;
      this.wPitch = this.wPitchGoal = 0;
      this.vx = this.vz = 0;
    }
    Object.assign(this.cur, g);
    this.mode = m;
    this.drag = null;
    this.projection();
    this.apply();
  }

  /** Berganti antara kamera sekitar rumah dan kamera kota tanpa kehilangan posisi masing-masing. */
  setScope(s: Scope, bounds?: Bounds): void {
    if (s !== this.scope) {
      if (this.mode !== 'orbit') this.setMode('orbit');
      const g = this.goal, old = this.kept[s];
      this.kept[this.scope] = { pose: { ...g }, bounds: this.bounds };
      this.scope = s;
      if (old) { Object.assign(g, old.pose); this.bounds = old.bounds; }
      else if (s === 'kota') { g.y = 0; g.dist = 190; g.pitch = 0.82; }
    }
    if (bounds) this.bounds = bounds;
    this.limit();
    this.projection();
  }
  get pose(): Readonly<OrbitPose> { return this.cur; }

  /** turunkan kaki pejalan ke lantai bebas terdekat */
  private land(): void {
    const f = this.feet, r = this.collider?.(f, f);
    if (r) { f[0] = r[0]; f[1] = r[1]; f[2] = r[2]; }
  }

  /** tinggi titik pandang, mis. saat berganti lantai; arah dan jarak tetap */
  setHeight(y: number): void {
    if (this.mode === 'walk') return;
    this.goal.y = y;
  }

  focus(t: Vec3, distance?: number): void {
    const g = this.goal;
    if (this.mode === 'walk') {
      const d = distance ?? 2.5;
      const dx = t[0] - this.feet[0], dz = t[2] - this.feet[2];
      if (Math.hypot(dx, dz) > 0.01) this.wYawGoal = this.wYaw + wrap(Math.atan2(-dx, -dz) - this.wYaw);
      this.feet[0] = t[0] + Math.sin(this.wYawGoal) * d;
      this.feet[2] = t[2] + Math.cos(this.wYawGoal) * d;
      this.feet[1] = t[1];
      this.land();
      return;
    }
    g.x = t[0]; g.y = t[1]; g.z = t[2];
    if (distance !== undefined) g.dist = distance;
    this.limit();
  }

  /** sudut pandang orbit langsung, tanpa peredaman (halaman uji, tangkapan layar) */
  setView(t: Vec3, distance: number, yaw: number, pitch: number): void {
    const g = this.goal;
    g.x = t[0]; g.y = t[1]; g.z = t[2]; g.dist = distance; g.yaw = yaw; g.pitch = clamp(pitch, MIN_PITCH, MAX_PITCH);
    Object.assign(this.cur, g);
    this.feet[0] = t[0]; this.feet[1] = t[1]; this.feet[2] = t[2];
    this.eyeY = t[1] + EYE;
    this.wYaw = this.wYawGoal = yaw;
    this.apply();
  }

  setWalkCollider(fn: ((from: Vec3, to: Vec3) => Vec3) | null): void { this.collider = fn; }
  setAspect(aspect: number): void { this.aspect = aspect; this.projection(); }

  /** kunci pointer (opsional) untuk mode jalan; panggil dari gestur pengguna */
  togglePointerLock(): void {
    if (this.mode !== 'walk') return;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    else void Promise.resolve(this.canvas.requestPointerLock()).catch(() => {});
  }

  private projection(): void {
    const p = this.persp, walk = this.mode === 'walk';
    p.fov = walk ? WALK_FOV : FOV;
    // kota dilihat dari jauh: bidang dekat ikut mundur supaya kedalaman tetap teliti
    p.near = walk ? 0.06 : this.scope === 'kota' ? clamp(this.cur.dist * 0.04, 0.5, 12) : 0.25;
    p.far = FAR;
    p.aspect = this.aspect;
    p.updateProjectionMatrix();
    this.orthoSize();
  }

  private orthoSize(): void {
    const o = this.ortho, h = this.cur.dist * TAN;
    o.top = h; o.bottom = -h; o.right = h * this.aspect; o.left = -o.right;
    o.updateProjectionMatrix();
  }

  private limit(): void {
    const g = this.goal, b = this.bounds;
    g.x = clamp(g.x, b.x0, b.x1);
    g.z = clamp(g.z, b.z0, b.z1);
    const l = LIMITS[this.scope];
    g.pitch = clamp(g.pitch, l.pitch, MAX_PITCH);
    g.dist = clamp(g.dist, l.min, l.max);
  }

  private key(i: number): number { return this.keys[i]; }

  update(dt: number): void {
    const fwd = (this.key(0) | this.key(4)) - (this.key(2) | this.key(6));
    const right = (this.key(3) | this.key(7)) - (this.key(1) | this.key(5));
    const turn = this.key(8) - this.key(9);
    const fast = this.key(10) | this.key(11);
    if (this.mode === 'walk') this.walk(dt, fwd, right, turn, fast);
    else {
      const g = this.goal, c = this.cur;
      if (fwd || right) {
        const v = ((4 + g.dist * 0.75) * (fast ? 2.2 : 1) * dt) / Math.hypot(fwd, right);
        const s = Math.sin(g.yaw), k = Math.cos(g.yaw);
        g.x += (k * right - s * fwd) * v;
        g.z += (-s * right - k * fwd) * v;
      }
      if (turn) g.yaw += turn * dt * 1.7;
      this.limit();
      const t = 1 - Math.exp(-dt * 13);
      c.x += (g.x - c.x) * t; c.y += (g.y - c.y) * t; c.z += (g.z - c.z) * t;
      c.yaw += (g.yaw - c.yaw) * t; c.pitch += (g.pitch - c.pitch) * t; c.dist += (g.dist - c.dist) * t;
      if (this.scope === 'kota' && Math.abs(this.persp.near / clamp(c.dist * 0.04, 0.5, 12) - 1) > 0.05) this.projection();
    }
    this.apply();
  }

  private walk(dt: number, fwd: number, right: number, turn: number, fast: number): void {
    this.wYawGoal += turn * dt * 1.9;
    fwd += this.stick.y; right += this.stick.x;
    const look = 1 - Math.exp(-dt * 26);
    this.wYaw += (this.wYawGoal - this.wYaw) * look;
    this.wPitch += (this.wPitchGoal - this.wPitch) * look;
    const s = Math.sin(this.wYaw), k = Math.cos(this.wYaw);
    const n = fwd && right ? Math.SQRT1_2 : 1, v = (fast ? 4.2 : 2.1) * n;
    const t = 1 - Math.exp(-dt * 11);
    this.vx += ((k * right - s * fwd) * v - this.vx) * t;
    this.vz += ((-s * right - k * fwd) * v - this.vz) * t;
    const f = this.feet;
    if (Math.abs(this.vx) + Math.abs(this.vz) > 0.002) {
      const q = this.next;
      q[0] = f[0] + this.vx * dt; q[1] = f[1]; q[2] = f[2] + this.vz * dt;
      const r = this.collider ? this.collider(f, q) : q;
      f[0] = r[0]; f[1] = r[1]; f[2] = r[2];
    }
    // naik turun tangga dihaluskan
    this.eyeY += (f[1] + EYE - this.eyeY) * (1 - Math.exp(-dt * 12));
  }

  private apply(): void {
    if (this.mode === 'walk') {
      const p = this.persp, cp = Math.cos(this.wPitch);
      p.position.set(this.feet[0], this.eyeY, this.feet[2]);
      p.up.set(0, 1, 0);
      this.a.set(p.position.x - Math.sin(this.wYaw) * cp, p.position.y + Math.sin(this.wPitch), p.position.z - Math.cos(this.wYaw) * cp);
      p.lookAt(this.a);
      p.updateMatrixWorld();
      this.focusPoint.set(this.feet[0] - Math.sin(this.wYaw) * 9, this.feet[1], this.feet[2] - Math.cos(this.wYaw) * 9);
      this.viewRadius = 19;
      return;
    }
    const c = this.cur;
    this.focusPoint.set(c.x, c.y, c.z);
    if (this.mode === 'plan') {
      const o = this.ortho;
      o.position.set(c.x, c.y + 120, c.z);
      o.up.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      o.lookAt(this.focusPoint);
      this.orthoSize();
      o.updateMatrixWorld();
      this.viewRadius = c.dist * TAN * Math.hypot(1, this.aspect);
      return;
    }
    const p = this.persp, cp = Math.cos(c.pitch) * c.dist;
    p.position.set(c.x + Math.sin(c.yaw) * cp, c.y + Math.sin(c.pitch) * c.dist, c.z + Math.cos(c.yaw) * cp);
    p.up.set(0, 1, 0);
    p.lookAt(this.focusPoint);
    p.updateMatrixWorld();
    // pandangan rendah melihat lebih jauh ke depan
    const reach = c.dist * TAN * Math.hypot(1, this.aspect);
    const lean = 1 - Math.sin(c.pitch);
    this.viewRadius = reach * (1 + lean * 0.9);
    this.focusPoint.x -= Math.sin(c.yaw) * reach * lean * 0.55;
    this.focusPoint.z -= Math.cos(c.yaw) * reach * lean * 0.55;
  }

  private ndc(e: MouseEvent, out: THREE.Vector3): THREE.Vector3 {
    const r = this.canvas.getBoundingClientRect();
    return out.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, 0);
  }

  private listen(): void {
    const c = this.canvas;
    const on = <K extends keyof WindowEventMap>(t: EventTarget, type: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, o);
      this.off.push(() => t.removeEventListener(type, fn as EventListener, o));
    };

    // sentuhan ditangani lebih dulu; jari kedua membatalkan alat dan tidak pernah sampai ke pendengar lain
    const berita = () => { const [p, q] = [...this.touches.values()]; return { d: Math.hypot(q.x - p.x, q.y - p.y), a: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; };
    on(c, 'pointerdown', (e) => {
      if (e.pointerType !== 'touch' || !this.enabled) return;
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size === 1) {
        this.toolTouch = this.mode !== 'walk' && this.touchTool(e.clientX, e.clientY);
        if (this.mode !== 'walk' && !this.toolTouch) { this.drag = 'pan'; this.dragId = e.pointerId; this.lastX = e.clientX; this.lastY = e.clientY; this.moved = 0; }
        return;
      }
      e.stopImmediatePropagation();
      if (this.touches.size > 2 || this.mode === 'walk') return;
      const first = [...this.touches.keys()][0];
      this.drag = null; this.dragId = -1;
      this.gesture = { ...berita(), tool: this.toolTouch };
      c.dispatchEvent(new PointerEvent('pointercancel', { pointerId: first, pointerType: 'touch' }));
    });
    on(c, 'pointermove', (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      t.x = e.clientX; t.y = e.clientY;
      if (!this.gesture) return;
      e.stopImmediatePropagation();
      if (this.touches.size < 2) return;
      const n = berita(), o = this.gesture, g = this.goal, r = c.getBoundingClientRect(), plan = this.mode === 'plan', l = LIMITS[this.scope];
      const nx = ((n.x - r.left) / r.width) * 2 - 1, ny = 1 - ((n.y - r.top) / r.height) * 2;
      zoomAt(g, clamp(o.d / Math.max(20, n.d), 0.5, 2), nx, ny, this.aspect, plan, this.a, l.min, l.max);
      g.yaw += wrap(n.a - o.a);
      if (o.tool || plan) {
        groundPoint(g, ((o.x - r.left) / r.width) * 2 - 1, 1 - ((o.y - r.top) / r.height) * 2, this.aspect, plan, this.a);
        groundPoint(g, nx, ny, this.aspect, plan, this.b);
        const max = g.dist * 0.5;
        g.x += clamp(this.a.x - this.b.x, -max, max); g.z += clamp(this.a.z - this.b.z, -max, max);
      } else { g.yaw -= (n.x - o.x) * 0.004; g.pitch += (n.y - o.y) * 0.0045; }
      this.limit();
      this.gesture = { ...n, tool: o.tool };
    });
    const lift = (e: PointerEvent) => {
      if (!e.isTrusted && e.type === 'pointercancel') return;               // batal buatan sendiri di atas
      if (!this.touches.delete(e.pointerId)) return;
      if (this.gesture) { e.stopImmediatePropagation(); if (!this.touches.size) this.gesture = null; }
    };
    on(c, 'pointerup', lift);
    on(c, 'pointercancel', lift);
    on(window, 'pointerup', (e) => { if (e.target !== c) lift(e); });

    on(c, 'pointerdown', (e) => {
      if (!this.enabled || this.drag) return;
      const walk = this.mode === 'walk';
      if (e.button === 0 && !walk) return;
      if (e.button > 2) return;
      this.drag = walk ? 'look' : e.button === 1 || e.shiftKey ? 'pan' : 'orbit';
      this.dragId = e.pointerId;
      this.lastX = e.clientX; this.lastY = e.clientY; this.moved = 0;
      if (e.button !== 0) c.setPointerCapture(e.pointerId);
      if (e.button === 1) e.preventDefault(); // gulir otomatis peramban
    });
    on(c, 'pointermove', (e) => {
      const locked = this.mode === 'walk' && document.pointerLockElement === c;
      if (locked) { this.look(e.movementX, e.movementY, 0.0022); return; }
      if (!this.drag || e.pointerId !== this.dragId) return;
      const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.drag === 'look') {
        if (this.moved > 4) this.look(-dx, -dy, 0.0042); // seret: pemandangan mengikuti tangan
      } else if (this.drag === 'orbit') {
        this.goal.yaw -= dx * 0.0055;
        this.goal.pitch += dy * 0.0045;
        if (this.mode === 'plan') this.goal.pitch = this.cur.pitch;
        this.limit();
      } else {
        const r = c.getBoundingClientRect(), g = this.goal, ortho = this.mode === 'plan';
        groundPoint(g, ((this.lastX - r.left) / r.width) * 2 - 1, 1 - ((this.lastY - r.top) / r.height) * 2, this.aspect, ortho, this.a);
        groundPoint(g, ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, this.aspect, ortho, this.b);
        const max = g.dist * 0.5;
        g.x += clamp(this.a.x - this.b.x, -max, max);
        g.z += clamp(this.a.z - this.b.z, -max, max);
        this.limit();
      }
      this.lastX = e.clientX; this.lastY = e.clientY;
    });
    const end = (e: PointerEvent) => { if (e.pointerId === this.dragId) { this.drag = null; this.dragId = -1; } };
    on(window, 'pointerup', end);
    on(window, 'pointercancel', end);
    on(c, 'contextmenu', (e) => e.preventDefault());

    on(c, 'wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const px = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1);
      if (this.mode === 'walk') return;
      const f = Math.exp(clamp(px, -240, 240) * (e.ctrlKey ? 0.009 : 0.0013));
      this.ndc(e, this.b);
      zoomAt(this.goal, f, this.b.x, this.b.y, this.aspect, this.mode === 'plan', this.a, LIMITS[this.scope].min, LIMITS[this.scope].max);
      this.limit();
    }, { passive: false });

    on(window, 'keydown', (e) => {
      if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      if (capturesKeys(e.target as Element | null) || capturesKeys(document.activeElement)) return;
      const i = MOVE_KEYS.indexOf(e.code as (typeof MOVE_KEYS)[number]);
      if (i < 0) return;
      this.keys[i] = 1;
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    on(window, 'keyup', (e) => {
      const i = MOVE_KEYS.indexOf(e.code as (typeof MOVE_KEYS)[number]);
      if (i >= 0) this.keys[i] = 0;
      if (e.key === 'Meta') this.keys.fill(0); // macOS tidak mengirim keyup selama Meta ditekan
    });
    on(window, 'blur', () => { this.keys.fill(0); this.drag = null; this.touches.clear(); this.gesture = null; this.stick.x = this.stick.y = 0; });
    on(window, 'focusin', (e) => { if (capturesKeys(e.target as Element | null)) this.keys.fill(0); });
  }

  private look(dx: number, dy: number, k: number): void {
    this.wYawGoal -= dx * k;
    this.wPitchGoal = clamp(this.wPitchGoal - dy * k, -1.35, 1.35);
  }

  dispose(): void {
    for (const f of this.off) f();
    this.off.length = 0;
  }
}

/** selisih sudut terpendek */
function wrap(a: number): number { return Math.atan2(Math.sin(a), Math.cos(a)); }
