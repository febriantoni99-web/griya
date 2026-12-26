/**
 * BuildController: pointer dan keyboard -> Session (logika alat, bebas DOM) -> pratinjau 3D.
 * Klik kiri untuk alat. Tombol tengah/kanan milik kamera; klik kanan tanpa gerakan = batal.
 */
import * as THREE from 'three';
import type { AssetLibrary, BuildController, Engine, HouseView, Id, Vec2 } from '../contracts';
import type { HouseStore } from './store';
import { addLevel, copySelection, duplicateSelection, flipSelection, pasteClipboard, removeSelection, rotateSelection } from './tools/edit';
import { createSession } from './tools/index';
import { createOverlay } from './tools/overlay';
import type { Status, ToolInput } from './tools/session';

export interface BuildDeps {
  store: HouseStore; view: HouseView; engine: Engine; assets: AssetLibrary;
  canSpend(amount: number): boolean;
  /** negatif = uang kembali. Dipanggil juga saat undo/redo, lihat tools/session.ts */
  onSpend(amount: number, label: string): void;
}
const DRAG_PX = 5, TAU = Math.PI / 180;

export function createBuildController({ store, view, engine, assets, canSpend, onSpend }: BuildDeps): BuildController & { dispose(): void } {
  const s = createSession({ store, lib: assets, canSpend, onSpend });
  const overlay = createOverlay(s, view, engine, assets), canvas = engine.canvas;
  const statusFns = new Set<(x: Status) => void>(), selFns = new Set<() => void>(), toolFns = new Set<() => void>();
  let status: Status = { hint: s.tool.hint(), measure: '', valid: true, cost: 0 }, enabled = false;
  s.onStatus = (x) => {
    if (x.hint === status.hint && x.measure === status.measure && x.valid === status.valid && x.cost === status.cost) return;
    status = x;
    for (const f of [...statusFns]) f(x);
  };
  s.onSelection = () => { overlay.markDirty(); for (const f of [...selFns]) f(); };
  s.onTool = () => { overlay.markDirty(); for (const f of [...toolFns]) f(); };
  s.onPreview = () => overlay.markDirty();
  overlay.setVisible(false);

  /* ---- pointer ---- */
  let press: { x: number; y: number; moved: boolean; id: number } | null = null, right: { x: number; y: number } | null = null, tap = { x: 0, y: 0 }, pending: PointerEvent | MouseEvent | null = null, inside = false;
  const active = () => enabled && engine.cameraMode !== 'walk';

  const O = new THREE.Vector3(), D = new THREE.Vector3(), O2 = new THREE.Vector3(), D2 = new THREE.Vector3();
  const plane = (o: THREE.Vector3, d: THREE.Vector3, y: number): Vec2 | null => {
    const t = (y - o.y) / d.y;
    return Math.abs(d.y) > 1e-5 && t > 0 && t < 600 ? [o.x + d.x * t, o.z + d.z * t] : null;
  };
  function input(e: MouseEvent): ToolInput {
    const near = engine.ray(e.clientX + 12, e.clientY).ray;               // Raycaster bisa dipakai ulang engine: salin dulu
    O2.copy(near.origin); D2.copy(near.direction);
    const ray = engine.ray(e.clientX, e.clientY);
    O.copy(ray.ray.origin); D.copy(ray.ray.direction);
    const o = O.clone(), d = D.clone(), y = s.y, a = plane(O, D, y), b = plane(O2, D2, y);
    const radius = a && b ? Math.max(0.05, Math.min(0.45, Math.hypot(a[0] - b[0], a[1] - b[1]))) : 0.2;
    const tool = s.tool, wants = tool.pickable ? (k: Parameters<NonNullable<typeof tool.pickable>>[0]) => tool.pickable!(k) : undefined;
    const hit = tool.pickable && !['items', 'walls', 'slabs', 'openings'].some((k) => tool.pickable!(k as 'items')) ? null : view.pick(ray, wants);
    return {
      at: (h) => plane(o, d, h), hit, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey, radius, dragging: !!press?.moved,
      slot: () => (hit?.kind === 'items' && hit.id ? slotAt(hit.id, o, d) : null),
    };
  }
  /** Slot material asli furnitur di bawah kursor: nama material GLB (M_<id>), dibalik lewat penggantian yang sudah ada. */
  function slotAt(id: Id, o: THREE.Vector3, d: THREE.Vector3): Id | null {
    const obj = view.objectOf('items', id), item = store.get('items', id), meta = item && assets.asset(item.asset);
    if (!obj || !item || !meta) return null;
    const h = new THREE.Raycaster(o, d).intersectObject(obj, true).find((x) => (x.object as THREE.Mesh).isMesh && x.object.visible);
    if (!h) return null;
    const m = (h.object as THREE.Mesh).material, name = (Array.isArray(m) ? m[h.face?.materialIndex ?? 0] : m).name.replace(/^M_/, '');
    return Object.entries(item.mats ?? {}).find(([, v]) => v === name)?.[0] ?? (meta.materials.includes(name) ? name : null);
  }
  const flush = () => { if (!pending) return; const e = pending; pending = null; if (active()) s.move(input(e)); };

  /** Alat menggambar selalu memakai satu jari; alat pilih hanya bila jarinya mengenai benda yang sudah dipilih. */
  function ownsTouch(x: number, y: number): boolean {
    if (!active()) return false;
    if (s.toolId !== 'select') return true;
    const hit = view.pick(engine.ray(x, y));
    return !!hit?.id && s.selection.some((r) => r.kind === hit.kind && r.id === hit.id);
  }
  let panTouch = -1;
  function onDown(e: PointerEvent): void {
    if (!active()) return;
    if (e.pointerType === 'touch' && !ownsTouch(e.clientX, e.clientY)) { panTouch = e.pointerId; right = null; tap = { x: e.clientX, y: e.clientY }; return; }
    if (e.button === 2) { right = { x: e.clientX, y: e.clientY }; return; }
    if (e.button !== 0 || press) return;
    const f = document.activeElement;
    if (f instanceof HTMLElement && f !== document.body && f !== canvas) f.blur();   // kembalikan papan ketik ke alat
    pending = null;
    press = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer buatan */ }
    s.down(input(e));
  }
  function onMove(e: PointerEvent): void {
    if (e.pointerId === panTouch) return;
    inside = true;
    if (press && e.pointerId === press.id && !press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_PX) press.moved = true;
    if (active() && (press || !(e.buttons & 6))) pending = e;                         // saat kamera bergerak pratinjau diam
  }
  function onUp(e: PointerEvent): void {
    if (e.pointerId === panTouch) {
      // ketukan tanpa geseran = klik biasa
      panTouch = -1;
      if (active() && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= DRAG_PX * 2) { const i = input(e); s.down(i); s.up(i, false); }
      return;
    }
    if (e.button === 2) {
      const r = right;
      right = null;
      if (r && active() && Math.hypot(e.clientX - r.x, e.clientY - r.y) < DRAG_PX) { drop(); s.cancel(); }
      return;
    }
    if (e.button !== 0 || !press || e.pointerId !== press.id) return;
    pending = null;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_PX) press.moved = true;
    const i = active() ? input(e) : null, moved = press.moved;
    press = null;
    if (i) s.up(i, moved);
  }
  const drop = () => { if (press) { try { canvas.releasePointerCapture(press.id); } catch { /* sudah lepas */ } press = null; } };
  function onLeave(): void {
    inside = false;
    if (press || !active()) return;
    pending = null;
    s.tool.leave?.();
    s.last = null;
    s.refresh();
  }
  const onLost = (e: PointerEvent) => { if (e.pointerId === panTouch) panTouch = -1; if (press && e.pointerId === press.id) { press = null; s.tool.cancel(); s.refresh(); } };
  const onMenu = (e: Event) => { if (enabled) e.preventDefault(); };

  /* ---- keyboard ---- */
  const typingInUi = () => {
    const f = document.activeElement;
    return f instanceof HTMLElement && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName));
  };
  /** true bila tombol dipakai alat */
  function key(e: KeyboardEvent): boolean {
    const k = e.key, low = k.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      switch (low) {
        case 'z': if (e.shiftKey) s.redo(); else s.undo(); return true;
        case 'y': s.redo(); return true;
        case 'c': if (!s.selection.length) return false; copySelection(s); return true;
        case 'v': pasteClipboard(s); return true;
        case 'd': duplicateSelection(s); return true;
        case 'a': if (s.toolId !== 'select') return false; selectAll(); return true;
        default: return false;
      }
    }
    if (e.altKey) return false;
    if (k === 'Escape') { drop(); s.cancel(); return true; }
    if (k === 'Enter') { if (document.activeElement instanceof HTMLButtonElement) return false; s.enter(); return true; }
    if (s.tool.typing?.() && (/^[0-9.,]$/.test(k) || (s.typed && (low === 'x' || k === '*' || k === ' ' || k === 'Backspace')))) { s.type(k === ',' ? '.' : k === ' ' || k === '*' ? 'x' : k === 'X' ? 'x' : k); return true; }
    if (k === 'Delete' || k === 'Backspace') { if (!s.selection.length) return false; removeSelection(s); return true; }
    if (low === 'r') { api.rotate(e.shiftKey ? s.options.angleSnap || 15 : 90); return true; }
    if (low === 'f') { if (s.tool.flip) { s.tool.flip(); s.refresh(); return true; } return flipSelection(s); }
    return false;
  }
  function selectAll(): void {
    const refs = (['walls', 'slabs', 'roofs', 'stairs', 'railings', 'columns', 'beams', 'items'] as const).flatMap((kind) => store.onLevel(kind, s.level).map((x) => ({ kind, id: x.id })));
    s.select(refs);
  }
  // Fase capture + stopImmediatePropagation: angka yang diketik untuk panjang dinding tidak ikut memicu pintasan UI.
  function onKey(e: KeyboardEvent): void {
    if (!active() || typingInUi() || document.querySelector('dialog[open],[aria-modal="true"]')) return;
    flush();
    if (key(e)) { e.preventDefault(); e.stopImmediatePropagation(); } else if (e.key === 'Shift' || e.key === 'Alt') modifiers(e);
  }
  const modifiers = (e: KeyboardEvent) => { if (s.last) { s.last = { ...s.last, shift: e.shiftKey, alt: e.altKey }; s.again(); } };
  const onKeyUp = (e: KeyboardEvent) => { if (active() && (e.key === 'Shift' || e.key === 'Alt') && !typingInUi()) modifiers(e); };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointercancel', onLost);
  canvas.addEventListener('contextmenu', onMenu);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKeyUp, true);

  // Lantai yang terlihat dan isolasinya milik UI (onTool memberi tahu saat lantai aktif berubah); controller tidak menyentuhnya.
  const sub = <T,>(set: Set<T>, fn: T) => { set.add(fn); return () => { set.delete(fn); }; };
  const api: BuildController & { dispose(): void } = {
    ownsTouch,
    setTool(t, o) { drop(); s.setTool(t, o); },
    get tool() { return s.toolId; },
    get options() { return s.options; },
    setOptions(o) { s.setOptions(o); },
    get selection() { return s.selection; },
    select(refs) { s.select(refs); },
    setEnabled(v) {
      if (v === enabled) return;
      if (!v) { drop(); s.tool.cancel(); s.tool.leave?.(); s.last = null; pending = null; }
      enabled = v;
      overlay.setVisible(v);
      s.refresh();
    },
    setLevel(l) { s.setLevel(l); },
    get level() { return s.level; },
    copy() { copySelection(s); },
    paste() { pasteClipboard(s); },
    duplicate() { duplicateSelection(s); },
    remove() { removeSelection(s); },
    rotate(deg) { if (s.tool.rotate) { s.tool.rotate(deg * TAU); s.refresh(); } else rotateSelection(s, deg * TAU); },
    transact(label, fn) { return s.transact(label, fn); },
    undo: () => s.undo(),
    redo: () => s.redo(),
    addLevel(w) { addLevel(s, w); },
    onStatus(fn) { fn(status); return sub(statusFns, fn); },
    onSelection: (fn) => sub(selFns, fn),
    onTool: (fn) => sub(toolFns, fn),
    update() { if (enabled) { if (inside || press) flush(); overlay.update(); } },
    dispose() {
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave); canvas.removeEventListener('pointercancel', onLost); canvas.removeEventListener('contextmenu', onMenu);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKeyUp, true);
      overlay.dispose(); s.dispose();
    },
  };
  return api;
}
