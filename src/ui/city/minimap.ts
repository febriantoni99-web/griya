/** Peta kecil kota: gambar dasar 80 x 80 piksel yang hanya dibuat ulang saat kota berubah, lalu bingkai kamera di atasnya. */
import { CELL, cityOrigin, HOME, inMap, MAP, RAIL, REGION, REGIONS, ROAD, TERRAIN, ZONES, type CityGame, type OverlayId } from '../../city/types';
import type { Ctx } from '../context';
import { h, iconBtn, setAttr, show } from '../dom';
import { OVERLAY, ZONE } from './kit';

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const LAND = rgb('#4b6b4c'), WATER = rgb('#2d6c86'), HILL = rgb('#7b7d5a'), ORIGIN = rgb('#8d7a55'), CREAM = rgb('#f5eddc'), DARK = rgb('#12231c'), RUIN = rgb('#5a4a44'), FIRE = rgb('#ff6a3a'), CIVIC = rgb('#f0e2bd'), TRACK = rgb('#26231f'), METRO = rgb('#1f6fd1'), STOP = rgb('#e8833a');
const ROADS: RGB[] = [LAND, rgb('#b39a6c'), rgb('#cfcabb'), rgb('#ffffff')];
const ZRGB = ZONES.map((z) => rgb(ZONE[z].color));
/** Gradasi yang sama dengan peta panas di dunia (heat() di city/view/overlay.ts), dari nilai 0 ke 100. Artinya selalu tertulis di keterangan. */
const HEAT = ['#b8342b', '#e8833a', '#f2d05c', '#8cc45a', '#2f8f4e'], ONE_HUE: Partial<Record<OverlayId, string>> = { nilai: '#2f7fd6', listrik: '#f0b429', air: '#2a9fd0' };
export const stops = (o: OverlayId): string[] => (ONE_HUE[o] ? ['#e9e6dc', ONE_HUE[o]] : OVERLAY[o].bad ? [...HEAT].reverse() : HEAT);

/** Isi larik RGBA 80 x 80 dari keadaan kota. */
export function paintCity(g: CityGame, overlay: OverlayId | null, out: Uint8ClampedArray): void {
  const { grid, regions, buildings } = g.sim.state, data = overlay && overlay !== 'zona' ? g.sim.overlay(overlay) : null;
  const ramp = overlay ? stops(overlay).map(rgb) : [], heat = (v: number): RGB => { const t = Math.min(1, v / 100) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(t)); return mix(ramp[i], ramp[i + 1], t - i); };
  const put = (i: number, c: RGB) => { out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255; };
  for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) {
    const i = z * MAP + x, t = grid.terrain[i], road = grid.road[i], zone = grid.zone[i];
    let c = t === TERRAIN.air ? WATER : t === TERRAIN.bukit ? HILL : t === TERRAIN.asal ? ORIGIN : LAND;
    if (data && t !== TERRAIN.air) c = heat(data[i]);
    else if (zone && !road) c = mix(LAND, ZRGB[zone - 1], overlay === 'zona' ? 1 : 0.55);
    if (road !== ROAD.none) c = data ? mix(c, CREAM, 0.35) : ROADS[road];
    const rail = grid.rail[i];
    if (rail && !data) c = rail & RAIL.mrt ? METRO : rail & RAIL.krl ? TRACK : STOP;
    if (!regions[Math.floor(z / REGION) * REGIONS + Math.floor(x / REGION)]) c = mix(c, DARK, 0.6);
    put(i, c);
  }
  if (data || overlay === 'zona') return;
  for (const b of buildings.values()) {
    if (!b.zone && g.model(b.model)?.category === 'asal') continue;   // kampung asal sudah tergambar sebagai tanahnya
    const c = b.fire ? FIRE : b.abandoned ? RUIN : b.progress < 1 && !b.from ? CREAM : b.zone ? ZRGB[ZONES.indexOf(b.zone)] : CIVIC;
    for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (inMap(x, z)) put(z * MAP + x, c);
  }
}

/** Kanvas 80 x 80 yang dipakai peta kecil dan panel Wilayah. */
export function createBase(g: CityGame): { canvas: HTMLCanvasElement; paint(overlay: OverlayId | null): void } {
  const canvas = h('canvas', { width: MAP, height: MAP, 'aria-hidden': 'true' }), c = canvas.getContext('2d')!, img = c.createImageData(MAP, MAP);
  return { canvas, paint(overlay) { paintCity(g, overlay, img.data); c.putImageData(img, 0, 0); } };
}

export interface Minimap { el: HTMLElement; stale(): void; frame(dt: number): void; toggle(): void }

export function createMinimap(ctx: Ctx): Minimap {
  const { game } = ctx, g = game.city, base = createBase(g);
  const cv = h('canvas', { class: 'map-c', tabindex: 0, role: 'application', 'aria-label': 'Peta kota. Klik atau tombol panah untuk memindahkan kamera.' });
  const btnMap = iconBtn({ label: 'Tampilkan peta kota', icon: 'map', key: 'M', class: 'map-b', pressed: true, onclick: () => toggle() });
  const el = h('section', { class: 'map cmap', 'aria-label': 'Peta kota' }, cv, btnMap);
  let on = true, old = true, wait = 0, sig = '', at: [number, number] = [HOME.cx, HOME.road];
  function toggle(): void { on = !on; show(cv, on); setAttr(btnMap, 'aria-pressed', String(on)); el.classList.toggle('off', !on); sig = ''; }

  /** Empat titik tanah di sudut layar, dalam petak. */
  function view(): [number, number][] {
    const r = game.engine.canvas.getBoundingClientRect(), [ox, oz] = cityOrigin(game.store.doc.lot);
    return ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([u, v]) => {
      const { origin: o, direction: d } = game.engine.ray(r.left + u * r.width, r.top + v * r.height).ray;
      const flat = Math.hypot(d.x, d.z) || 1, far = (40 * CELL) / flat, t = d.y < -1e-3 ? Math.min(-o.y / d.y, far) : far;
      return [(o.x + d.x * t - ox) / CELL, (o.z + d.z * t - oz) / CELL];
    });
  }
  function draw(quad: [number, number][]): void {
    const w = cv.width, k = w / MAP, c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.drawImage(base.canvas, 0, 0, w, w);
    c.lineWidth = Math.max(1, w / 260); c.strokeStyle = '#f5eddc38'; c.beginPath();
    for (let i = 1; i < REGIONS; i++) { const p = i * REGION * k; c.moveTo(p, 0); c.lineTo(p, w); c.moveTo(0, p); c.lineTo(w, p); }
    c.stroke();
    // rumah pemain
    const hx = (HOME.cx + 0.5) * k, hz = (HOME.road - 0.6) * k, s = w / 42;
    c.fillStyle = '#a5421f'; c.strokeStyle = '#f5eddc'; c.lineWidth = w / 160;
    c.beginPath(); c.moveTo(hx, hz - s); c.lineTo(hx + s, hz); c.lineTo(hx + s * 0.7, hz + s * 0.9); c.lineTo(hx - s * 0.7, hz + s * 0.9); c.lineTo(hx - s, hz); c.closePath(); c.fill(); c.stroke();
    const sel = g.selected?.building ? g.sim.state.buildings.get(g.selected.building) : undefined;
    if (sel) { c.strokeStyle = '#f0bd58'; c.lineWidth = w / 90; c.strokeRect(sel.x * k - 2, sel.z * k - 2, sel.w * k + 4, sel.d * k + 4); }
    c.beginPath(); quad.forEach(([x, z], i) => { if (i) c.lineTo(x * k, z * k); else c.moveTo(x * k, z * k); }); c.closePath();
    c.fillStyle = '#ffffff1c'; c.fill(); c.lineWidth = Math.max(3, w / 70); c.strokeStyle = '#12231c'; c.stroke(); c.lineWidth = Math.max(1.5, w / 150); c.strokeStyle = '#fff'; c.stroke();
  }

  const clampCell = (v: number) => Math.max(0, Math.min(MAP - 1, Math.floor(v)));
  const go = (x: number, z: number) => { at = [clampCell(x), clampCell(z)]; g.focus({ x: at[0], z: at[1] }); wait = 0; };
  const aim = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); go(((e.clientX - r.left) / r.width) * MAP, ((e.clientY - r.top) / r.height) * MAP); };
  cv.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; cv.setPointerCapture(e.pointerId); aim(e); });
  cv.addEventListener('pointermove', (e) => { if (cv.hasPointerCapture(e.pointerId)) aim(e); });
  const STEP: Record<string, [number, number]> = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] };
  cv.addEventListener('keydown', (e) => { const d = STEP[e.key]; if (d) { e.preventDefault(); go(at[0] + d[0], at[1] + d[1]); } });

  return {
    el, toggle,
    stale() { old = true; },
    /** paling sering 10x per detik, dan hanya menggambar bila kota, lapisan, pilihan, atau kamera berubah */
    frame(dt) {
      if (!on || (wait -= dt) > 0) return;
      wait = 0.1;
      const px = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1));
      if (!px) return;
      if (cv.width !== px || cv.height !== px) { cv.width = px; cv.height = px; sig = ''; }
      const quad = view(), over = `|${g.overlay}`, next = `${quad.flat().map((v) => v.toFixed(1)).join()}|${g.selected?.building}${over}`;
      if (!old && next === sig) return;
      if (old || !sig.endsWith(over)) { base.paint(g.overlay); old = false; }
      if (document.activeElement !== cv) at = [quad.reduce((s, q) => s + q[0], 0) / 4, quad.reduce((s, q) => s + q[1], 0) / 4];
      sig = next;
      draw(quad);
    },
  };
}
