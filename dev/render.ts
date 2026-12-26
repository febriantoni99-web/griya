/** Halaman uji mesin render: rumah contoh dari bentuk dasar, tanpa modul lain. `?beban=N` menambah benda. */
import * as THREE from 'three';
import type { CameraMode, Quality, WeatherKind } from '../src/contracts';
import { QUALITY, applyWetness, createEngine, type QualitySettings } from '../src/engine/engine';

// Panel tersembunyi menghentikan requestAnimationFrame; untuk uji otomatis loop dijalankan lewat MessageChannel.
// Setiap frame menunggu GPU selesai, jadi jarak antar frame = biaya frame tanpa vsync.
const unpaced = document.visibilityState === 'hidden' || new URLSearchParams(location.search).has('lepas');
if (unpaced) {
  const queue: FrameRequestCallback[] = [];
  const ch = new MessageChannel();
  let gl: WebGL2RenderingContext | null = null;
  const px = new Uint8Array(4);
  ch.port1.onmessage = () => {
    gl ??= document.querySelector('canvas')!.getContext('webgl2');
    queue.shift()?.(performance.now());
    if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // memaksa sinkron
  };
  window.requestAnimationFrame = (fn) => { queue.push(fn); ch.port2.postMessage(0); return 0; };
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const engine = createEngine($<HTMLCanvasElement>('c'));
const { scene } = engine;

const mat = (color: number, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  rumput: mat(0x6f8f45, 0.95), jalan: mat(0x55565a, 0.9), semen: mat(0xb9b4aa, 0.85), dinding: mat(0xefe8da, 0.85),
  aksen: mat(0xb4633c, 0.8), genteng: mat(0x9c4a30, 0.7), kayu: mat(0x8a5a33, 0.55), lantai: mat(0xd9d3c6, 0.25),
  kain: mat(0x4f7a78, 0.95), daun: mat(0x4d7a35, 0.8), batang: mat(0x6b523a, 0.9), logam: mat(0xbfc3c7, 0.3, 1),
  kaca: new THREE.MeshStandardMaterial({ color: 0xa8c4c8, roughness: 0.05, transparent: true, opacity: 0.28 }),
  lampu: new THREE.MeshStandardMaterial({ color: 0xffe0b0, emissive: 0xffb45e, emissiveIntensity: 0 }),
};
for (const m of [M.rumput, M.jalan, M.semen, M.genteng]) applyWetness(m);

function add(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = scene): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = m !== M.kaca; o.receiveShadow = true;
  parent.add(o);
  return o;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const wall = (x0: number, z0: number, x1: number, z1: number, y0 = 0.3, y1 = 3.3) =>
  add(box(Math.max(0.15, x1 - x0 + 0.15), y1 - y0, Math.max(0.15, z1 - z0 + 0.15)), M.dinding, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

add(box(120, 0.2, 90), M.rumput, 5, -0.1, -15).castShadow = false;
add(box(120, 0.12, 6), M.jalan, 5, -0.05, 21).castShadow = false;
add(box(120, 0.18, 1.2), M.semen, 5, 0, 17.2);
add(box(3, 0.08, 7), M.semen, 2.6, 0.02, 13.4);

// rumah 9 x 8 m: dinding belakang dan samping, fasad dengan bukaan
add(box(9.4, 0.3, 8.4), M.lantai, 5.5, 0.15, 6);
wall(1, 2, 10, 2); wall(1, 2, 1, 10); wall(10, 2, 10, 5); wall(10, 5, 10, 7.2, 0.3, 1.2); wall(10, 7.2, 10, 10);
wall(1, 10, 2, 10); wall(3.1, 10, 5, 10); wall(5, 10, 7.6, 10, 0.3, 1.1); wall(5, 10, 7.6, 10, 2.6, 3.3); wall(7.6, 10, 10, 10); wall(2, 10, 3.1, 10, 2.5, 3.3);
wall(6, 2, 6, 5.4);
add(box(2.5, 1.5, 0.03), M.kaca, 6.3, 1.85, 10);
for (const x of [5.05, 6.3, 7.55]) add(box(0.07, 1.55, 0.09), M.kayu, x, 1.85, 10.05);
add(box(0.95, 2.15, 0.05), M.kayu, 2.55, 1.38, 9.97);
add(box(9.8, 0.12, 0.05), M.aksen, 5.5, 0.6, 10.11);

const roof = new THREE.Group();
scene.add(roof);
for (const s of [-1, 1]) {
  const r = add(box(10.6, 0.12, 5.6), M.genteng, 5.5, 4.35, 6 + s * 2.42, roof);
  r.rotation.x = s * 0.52;
}
for (const x of [1, 10]) {
  const shape = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(0, 2.25)]);
  const g = add(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), M.dinding, x - 0.06, 3.3, 6, roof);
  g.rotation.y = Math.PI / 2;
}

// perabot
add(box(2, 0.42, 0.85), M.kain, 3, 0.51, 4); add(box(2, 0.5, 0.2), M.kain, 3, 0.9, 3.65);
add(box(1.1, 0.06, 0.6), M.kayu, 3, 0.7, 5.3);
for (const [x, z] of [[2.55, 5.08], [3.45, 5.08], [2.55, 5.52], [3.45, 5.52]]) add(box(0.05, 0.38, 0.05), M.kayu, x, 0.49, z);
add(box(1.6, 0.5, 2), M.dinding, 8.4, 0.55, 3.4); add(box(0.6, 1.8, 2), M.kayu, 1.45, 1.2, 7.4);
const ball = new THREE.SphereGeometry(0.16, 32, 20);
add(ball, M.logam, 2.7, 0.89, 5.3); add(ball, M.aksen, 3.25, 0.89, 5.3);
const lamps = [[3, 2.9, 5.3], [8, 2.9, 4], [2.6, 2.9, 11]].map(([x, y, z]) => {
  add(new THREE.SphereGeometry(0.12, 16, 12), M.lampu, x, y, z).castShadow = false;
  const l = new THREE.PointLight(0xffb870, 0, 9, 2);
  l.position.set(x, y - 0.2, z);
  scene.add(l);
  return l;
});

// pohon dan pagar
const leaf = new THREE.IcosahedronGeometry(1, 2);
{
  const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.16 * Math.sin(p.getX(i) * 9) * Math.cos(p.getY(i) * 8 + p.getZ(i) * 7);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
  }
  leaf.computeVertexNormals();
}
const trunk = new THREE.CylinderGeometry(0.1, 0.17, 2.4, 10);
const spots: [number, number, number][] = [[-3, 12, 1.2], [13, 13, 1], [14, 4, 1.4], [-5, 3, 1.1], [18, -6, 1.6], [-12, -8, 1.7], [4, -7, 1.3], [26, 8, 1.4], [-18, 10, 1.5]];
for (const [x, z, s] of spots) {
  add(trunk, M.batang, x, 1.2 * s, z).scale.setScalar(s);
  for (const [dx, dy, dz, r] of [[0, 3, 0, 1.4], [0.9, 2.6, 0.4, 1], [-0.7, 2.7, 0.7, 1.05], [0.1, 2.5, -0.9, 1]]) add(leaf, M.daun, x + dx * s, dy * s, z + dz * s).scale.setScalar(r * s);
}
const posts = new THREE.InstancedMesh(box(0.07, 1.1, 0.07), M.kayu, 160);
const im = new THREE.Matrix4();
for (let i = 0; i < 160; i++) posts.setMatrixAt(i, im.makeTranslation(-6 + (i % 80) * 0.3 + (i >= 80 ? 0 : 0), 0.55, i < 80 ? 15.8 : -1));
posts.castShadow = posts.receiveShadow = true;
scene.add(posts);

const load = Number(new URLSearchParams(location.search).get('beban') ?? 0);
if (load) {
  // beban: benda terpisah 2.300 segitiga untuk meniru rumah yang penuh perabot
  const g = new THREE.TorusKnotGeometry(0.16, 0.05, 96, 12);
  for (let i = 0; i < load; i++) add(g, [M.kayu, M.kain, M.logam, M.aksen][i % 4], -14 + (i % 28) * 1.4, 0.4, -14 + Math.floor(i / 28) * 1.5);
}

const spin = add(box(0.4, 1.7, 0.3), M.aksen, 5, 0.85, 13);
let hud = 0;
engine.onFrame((dt, t) => {
  spin.position.x = 5 + Math.sin(t * 0.8) * 2.5;
  const n = engine.night;
  M.lampu.emissiveIntensity = 6 * n;
  for (const l of lamps) l.intensity = 14 * n;
  if ((hud += dt) < 0.5) return;
  hud = 0;
  const s = engine.stats();
  $('hud').textContent = `${engine.quality}  ${s.fps.toFixed(0)} fps  ${s.frameMs.toFixed(1)} ms  p95 ${s.p95Ms.toFixed(1)}  gpu ${engine.gpuMs.toFixed(1)}  js ${engine.cpuMs.toFixed(1)}
${s.drawCalls} panggilan  ${(s.triangles / 1000).toFixed(0)}k segitiga  skala ${engine.renderScale.toFixed(2)}
${engine.canvas.width}x${engine.canvas.height}  ${engine.gpu}`;
});

const q = $<HTMLSelectElement>('q'), m = $<HTMLSelectElement>('m'), w = $<HTMLSelectElement>('w'), t = $<HTMLInputElement>('t');
q.value = engine.quality;
q.onchange = () => engine.setQuality(q.value as Quality);
m.onchange = () => engine.setCameraMode(m.value as CameraMode);
w.onchange = () => engine.setWeather(w.value as WeatherKind, 1);
t.oninput = () => engine.setTime(+t.value);
engine.setTime(10);
engine.setWeather('cerah', 1);
engine.rig.setView([5.5, 1, 7], 24, 0.55, 0.5);
engine.start();

/** ukur di latar mana pun: rata-rata, p95, dan waktu GPU selama n frame */
async function measure(frames = 240): Promise<Record<string, number | string>> {
  const ms: number[] = [], gpu: number[] = [];
  await new Promise<void>((done) => {
    let last = performance.now();
    const off = engine.onFrame(() => {
      const now = performance.now();
      ms.push(now - last); last = now;
      if (engine.gpuMs === engine.gpuMs) gpu.push(engine.gpuMs);
      if (ms.length > frames) { off(); done(); }
    });
  });
  ms.shift(); ms.sort((a, b) => a - b); gpu.sort((a, b) => a - b);
  const s = engine.stats(), mean = ms.reduce((a, b) => a + b, 0) / ms.length;
  return {
    q: engine.quality, fps: +(1000 / mean).toFixed(1), ms: +mean.toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2),
    gpuMedian: +(gpu[gpu.length >> 1] ?? NaN).toFixed(2), gpuP95: +(gpu[Math.floor(gpu.length * 0.95)] ?? NaN).toFixed(2),
    js: +engine.cpuMs.toFixed(2), calls: s.drawCalls, tris: s.triangles, tex: s.textures, scale: engine.renderScale,
    canvas: `${engine.canvas.width}x${engine.canvas.height}`,
  };
}

const frames = (n: number) => new Promise<void>((done) => { const off = engine.onFrame(() => { if (--n <= 0) { off(); done(); } }); });
/** kirim tangkapan layar ke penerima lokal */
async function shot(name: string, width = 1280, height = 720): Promise<void> {
  await fetch(`http://127.0.0.1:5199/${name}`, { method: 'POST', body: engine.screenshot(width, height) });
}
interface Scene { hour?: number; weather?: WeatherKind; mode?: CameraMode; view?: [[number, number, number], number, number, number]; quality?: Quality; roof?: boolean }
async function pose(name: string, s: Scene): Promise<void> {
  if (s.quality) engine.setQuality(s.quality);
  if (s.hour !== undefined) engine.setTime(s.hour);
  if (s.weather) { engine.setWeather(s.weather, 1); engine.snapWeather(); }
  if (s.mode) engine.setCameraMode(s.mode);
  if (s.view) engine.rig.setView(...s.view);
  if (s.roof !== undefined) roof.visible = s.roof;
  await frames(8);
  await shot(name);
}
Object.assign(window, { engine, THREE, roof, measure, M, frames, shot, pose, unpaced });

const kirim = (name: string, v: unknown) => fetch(`http://127.0.0.1:5199/${name}`, { method: 'POST', body: `x,${btoa(JSON.stringify(v))}` });

/** periksa perilaku input, context lost, dan alokasi pada halaman yang benar-benar berjalan */
async function checks(): Promise<Record<string, unknown>> {
  const c = engine.canvas, r: Record<string, unknown> = {};
  const cam = () => engine.camera.position.toArray().map((v) => +v.toFixed(2)).join();
  const pt = (type: string, x: number, y: number, button = 0, o: PointerEventInit = {}) =>
    c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button, pointerId: 1, bubbles: true, cancelable: true, ...o }));
  c.setPointerCapture = () => {}; // penunjuk sintetis tidak dapat ditangkap
  const drag = async (button: number) => { pt('pointerdown', 600, 400, button); pt('pointermove', 720, 440, button); pt('pointerup', 720, 440, button); await frames(60); };
  engine.setQuality('medium'); engine.setWeather('cerah', 1); engine.snapWeather(); engine.setTime(10); engine.setCameraMode('orbit');
  engine.rig.setView([5.5, 1, 7], 24, 0.55, 0.5);
  await frames(5);
  let before = cam();
  await drag(0); r.kiriTidakMenggerakkan = cam() === before;
  await drag(2); r.kananMemutar = cam() !== before; before = cam();
  await drag(1); r.tengahMenggeser = cam() !== before; before = cam();
  // titik di bawah kursor tetap selama zoom
  const hit = () => { const v = new THREE.Vector3(); engine.ray(900, 600).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), v); return v; };
  const h0 = hit();
  c.dispatchEvent(new WheelEvent('wheel', { clientX: 900, clientY: 600, deltaY: -300, bubbles: true, cancelable: true }));
  await frames(5); const mid = hit().distanceTo(h0);
  await frames(90); r.zoomGeserTitikMeter = [+mid.toFixed(3), +hit().distanceTo(h0).toFixed(3)]; r.zoomMengubah = cam() !== before;
  const press = async (el: EventTarget, code: string) => {
    before = cam();
    el.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); await frames(12);
    el.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); await frames(60);
    return cam() !== before;
  };
  r.tombolW = await press(document.body, 'KeyW'); r.tombolQ = await press(document.body, 'KeyQ');
  const input = document.body.appendChild(document.createElement('input')); input.focus();
  r.diInputDiam = !(await press(input, 'KeyW')); input.remove();
  // penghalang jalan kaki di z = 14
  engine.setCameraMode('walk'); engine.rig.setView([5, 0, 16], 10, 0, 0.4);
  engine.setWalkCollider((_f, t) => [t[0], t[1], Math.max(t[2], 14)]);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })); await frames(120);
  document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true })); await frames(30);
  r.jalanBerhentiDi = cam(); engine.setWalkCollider(null); engine.setCameraMode('orbit');
  engine.rig.setView([5.5, 1, 7], 24, 0.55, 0.5);

  // waktu berjalan + hujan: environment map dan peta atap diperbarui berkala
  engine.setWeather('hujan', 1); engine.snapWeather();
  let h = 6;
  const stop = engine.onFrame((dt) => engine.setTime((h += dt * 0.6)));
  await frames(60); r.waktuBerjalanHujan = await measure(420); stop();
  engine.setWeather('cerah', 1); engine.snapWeather(); engine.setTime(16);

  // memori JS saat diam
  const heap = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
  await frames(60); const m0 = heap(); await frames(300); r.heapNaikKBper300Frame = Math.round((heap() - m0) / 1024);

  engine.setQuality('high'); await frames(20); await shot('ctx_sebelum');
  const ext = engine.renderer.getContext().getExtension('WEBGL_lose_context')!;
  ext.loseContext(); await new Promise((f) => setTimeout(f, 500));
  r.shotSaatHilang = engine.screenshot(64, 64); ext.restoreContext();
  await new Promise((f) => setTimeout(f, 800)); await frames(30); await shot('ctx_sesudah');
  r.glError = engine.renderer.getContext().getError(); await frames(20); r.glErrorBerikut = engine.renderer.getContext().getError(); r.setelahPulih = engine.stats().drawCalls;
  await shot('besar', 2560, 1440); // lebih besar daripada kanvas

  engine.setQuality('ultra'); engine.setDynamicResolution(true); await frames(600);
  r.dinamisUltra = await measure(200);
  await shot('ultra');
  return r;
}

/** `?ukur`: ukur keempat kualitas (vsync aktif), lalu `?periksa`: jalankan checks(); hasil dikirim ke penerima lokal */
const params = new URLSearchParams(location.search);
void (async () => {
  if (params.has('ukur')) {
    const out: unknown[] = [engine.gpu, engine.quality];
    engine.setDynamicResolution(false);
    for (const q of ['low', 'medium', 'high', 'ultra'] as Quality[]) {
      engine.setQuality(q);
      await frames(60);
      out.push(await measure(300));
    }
    await kirim('ukur', out);
  }
  if (params.has('varian')) {
    // biaya tiap fitur ultra secara terpisah
    const base = { ...QUALITY.ultra }, out: unknown[] = [];
    engine.setDynamicResolution(false);
    const list: Partial<QualitySettings>[] = [{}, { smaa: false }, { ao: 'off' }, { ao: 'half' }, { shadowSize: 2048 }, { samples: 0 }, { smaa: false, ao: 'off' }];
    for (const v of list) {
      engine.setQuality('low');
      Object.assign(QUALITY.ultra, base, v);
      engine.setQuality('ultra');
      await frames(30);
      const m = await measure(90);
      out.push([v, m.gpuMedian, m.gpuP95, m.ms]);
    }
    Object.assign(QUALITY.ultra, base);
    await kirim('varian', out);
  }
  if (params.has('periksa')) await checks().then((v) => kirim('periksa', v), (e) => kirim('periksa', String(e)));
})();
