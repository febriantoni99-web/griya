/** Mesin render: menyatukan kamera, langit, cuaca, bayangan, pasca-proses, dan loop frame. */
import * as THREE from 'three';
import type { CameraMode, Engine, FrameStats, Quality, Vec3, WeatherKind } from '../contracts';
import { isPhone } from '../platform';
import { CameraRig } from './cameras';
import { PostPipeline } from './post';
import { DynamicResolution, FrameTimes, GpuTimer, QUALITY, detectQuality, gpuName, type QualitySettings } from './quality';
import { Sky, fitShadow, patchShadowChunk, shadowRadius } from './sky';
import { Weather } from './weather';

export { QUALITY, type QualitySettings } from './quality';
export { RAIN_LAYER, applyWetness, uniforms as weatherUniforms } from './weather';

/** Tambahan di luar kontrak, untuk halaman uji dan panel kinerja. */
export interface GriyaEngine extends Engine {
  readonly rig: CameraRig;
  readonly gpu: string;
  readonly settings: QualitySettings;
  /** 0 siang .. 1 malam */
  readonly night: number;
  /** waktu GPU terakhir (ms, NaN bila tidak didukung), kerja JS (ms), dan skala resolusi dinamis */
  readonly gpuMs: number;
  readonly cpuMs: number;
  readonly renderScale: number;
  setDynamicResolution(on: boolean): void;
  /** lewati transisi cuaca */
  snapWeather(): void;
  dispose(): void;
}

/** Bayangan tetap diam di antara langkah setengah menit game, sehingga tepinya tidak merayap. */
const TIME_STEP = 1 / 120;

export function createEngine(canvas: HTMLCanvasElement): GriyaEngine {
  patchShadowChunk();
  if (!canvas.style.width) canvas.style.width = '100%';
  if (!canvas.style.height) canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false; // satu frame terdiri dari banyak pass; direset manual

  const gl = renderer.getContext() as WebGL2RenderingContext;
  const gpu = gpuName(gl);
  const nav = navigator as Navigator & { deviceMemory?: number };
  const phone = isPhone();
  let quality: Quality = detectQuality(gpu, {
    memoryGB: nav.deviceMemory, cores: nav.hardwareConcurrency, mobile: phone,
  });
  // GPU ponsel bekerja per ubin: MSAA hampir gratis di sana, sedangkan jalur tanpa MSAA terbukti menghitamkan tanah dan langit di Android
  const settingsOf = (q: Quality): QualitySettings => (phone && QUALITY[q].samples === 0 ? { ...QUALITY[q], samples: 4 } : QUALITY[q]);
  let settings = settingsOf(quality);

  const scene = new THREE.Scene();
  scene.name = 'griya';
  const rig = new CameraRig(canvas);
  const sky = new Sky();
  const weather = new Weather();
  scene.add(sky.group, weather.group);
  scene.fog = sky.fog; // selalu terpasang: kepadatan 0 tidak memaksa kompilasi ulang material
  weather.setDrops(settings.rainDrops);

  const post = new PostPipeline(renderer, settings);
  const timer = new GpuTimer(gl);
  const times = new FrameTimes();
  const dyn = new DynamicResolution();
  const frames: ((dt: number, elapsed: number) => void)[] = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const size = new THREE.Vector2();
  const result: FrameStats = { fps: 0, frameMs: 0, p95Ms: 0, drawCalls: 0, triangles: 0, textures: 0 };
  const sample = { frameMs: 0, cpuMs: 0, gpuMs: NaN };
  const skyView = { horizon: sky.fog.color, night: 0, mesh: sky.mesh };

  let hour = 10;
  let radius = 0;
  let raf = 0;
  let running = false;
  let lost = false;
  let last = 0;
  let elapsed = 0;
  let frame = 0;
  let cpuMs = 0;
  let calls = 0, tris = 0;
  let resized = true;

  function applyQuality(): void {
    settings = settingsOf(quality);
    THREE.Texture.DEFAULT_ANISOTROPY = Math.min(settings.anisotropy, renderer.capabilities.getMaxAnisotropy());
    post.setQuality(settings);
    weather.setDrops(settings.rainDrops);
    const map = sky.light.shadow.mapSize;
    const px = Math.min(settings.shadowSize, renderer.capabilities.maxTextureSize);
    if (map.x !== px) {
      map.set(px, px);
      const shadow = sky.light.shadow;
      if (shadow.map) { shadow.map.depthTexture?.dispose(); shadow.map.dispose(); shadow.map = null; }
    }
    dyn.reset(settings.minScale);
    post.scale = 1;
    times.clear();
    resized = true;
    frame = 0;
  }

  function resize(): boolean {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w < 1 || h < 1) return false;
    if (!resized) return true;
    resized = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.pixelRatio));
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(size);
    if (post.width !== size.x || post.height !== size.y) post.setSize(size.x, size.y);
    rig.setAspect(w / h);
    return true;
  }

  /** cahaya, bayangan, dan cuaca untuk kamera saat ini */
  function prepare(dt: number, freshShadow: boolean): void {
    sky.compute(hour, weather.state);
    if (rig.mode === 'plan') sky.fog.density = 0; // denah harus bersih dari kabut
    // kamera kota berdiri jauh: kabut ditipiskan supaya kota di titik pandang selalu terbaca
    else if (rig.scope === 'kota') sky.fog.density = Math.min(sky.fog.density * 0.6, 0.55 / rig.pose.dist);
    sky.updateEnvironment(renderer, scene, dt, settings.envInterval);
    post.exposure = sky.exposure;
    // dari kamera kota, gerak bayangan jauh lebih kecil daripada satu texel per frame
    if (freshShadow || frame % (settings.shadowEvery + (rig.scope === 'kota' ? 1 : 0)) === 0) {
      radius = shadowRadius(rig.viewRadius, radius, rig.scope === 'kota' ? 320 : 110);
      fitShadow(sky.light, sky.lightDir, rig.focusPoint, radius, sky.light.shadow.mapSize.x);
      renderer.shadowMap.needsUpdate = true;
    }
    skyView.night = sky.night;
    weather.prepare(renderer, scene, rig.camera, rig.focusPoint, skyView, post.sceneHeight(), dt);
  }

  function tick(now: number): void {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    if (lost) { last = now; return; }
    const ms = last ? now - last : 1000 / 60;
    last = now;
    if (!resize()) return;
    const t0 = performance.now();
    const dt = Math.min(ms / 1000, 0.1);
    elapsed += dt;
    renderer.info.reset();
    rig.update(dt);
    weather.update(dt, elapsed);
    for (let i = 0; i < frames.length; i++) frames[i](dt, elapsed);
    timer.begin();
    prepare(dt, false);
    post.render(scene, rig.camera);
    sample.gpuMs = timer.end();
    calls = renderer.info.render.calls;
    tris = renderer.info.render.triangles;
    cpuMs = performance.now() - t0;
    if (ms < 1000) times.push(ms);
    sample.frameMs = ms;
    sample.cpuMs = cpuMs;
    if (dyn.push(sample)) post.scale = dyn.scale;
    frame++;
    if (jadwal.length && now >= jadwal[0]) { jadwal.shift(); if (!post.alive()) { pulih++; applyQuality(); } }
  }

  /**
   * Penjaga gambar di ponsel. Pada sebagian peluncuran di Android target gambar berhenti menerima gambar baru tanpa galat apa pun,
   * sehingga layar membeku pada bingkai lama. Membuat ulang targetnya selalu memulihkan, jadi beberapa detik setelah dunia dimuat,
   * ukuran berubah, atau aplikasi dibuka kembali, target itu diuji.
   */
  let jadwal: number[] = [], pulih = 0;
  function watch(): void { if (phone) { const t = performance.now(); jadwal = [2500, 6000, 12000, 25000, 50000].map((d) => t + d); } }

  function start(): void {
    if (running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
  }
  function stop(): void {
    running = false;
    cancelAnimationFrame(raf);
  }

  const observer = new ResizeObserver(() => { resized = true; watch(); });
  observer.observe(canvas);
  const onDpr = () => { resized = true; };
  window.addEventListener('resize', onDpr);
  const onVisible = () => { last = 0; if (!document.hidden) watch(); }; // jeda tab bukan frame lambat
  document.addEventListener('visibilitychange', onVisible);

  const onLost = (e: Event) => { e.preventDefault(); lost = true; };
  const onRestored = () => {
    // three memulihkan state dan mengunggah ulang geometri serta tekstur; isi render target harus dibuat ulang
    timer.init();
    sky.invalidate();
    weather.invalidate();
    applyQuality();
    lost = false;
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function screenshot(width?: number, height?: number): string {
    if (lost || !resize()) return '';
    const w = Math.max(1, Math.round(width ?? (height ? (height * size.x) / size.y : size.x)));
    const h = Math.max(1, Math.round(height ?? (w * size.y) / size.x));
    const grow = w > post.width || h > post.height;
    const oldW = post.width, oldH = post.height;
    if (grow) post.setSize(Math.max(w, oldW), Math.max(h, oldH));
    rig.setAspect(w / h);
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false });
    const pixels = new Uint8Array(w * h * 4);
    prepare(0, true);
    post.render(scene, rig.camera, rt, w, h, 1);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels);
    renderer.setRenderTarget(null);
    rt.dispose();
    if (grow) post.setSize(oldW, oldH);
    rig.setAspect(canvas.clientWidth / canvas.clientHeight);

    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return '';
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(pixels.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    ctx.putImageData(img, 0, 0);
    return out.toDataURL('image/jpeg', 0.92);
  }

  applyQuality();
  sky.compute(hour, weather.state);

  return {
    renderer, scene, canvas, rig, gpu,
    get camera() { return rig.camera; },
    get quality() { return quality; },
    get cameraMode() { return rig.mode; },
    get settings() { return settings; },
    get night() { return sky.night; },
    get gpuMs() { return timer.last; },
    get cpuMs() { return cpuMs; },
    get renderScale() { return post.scale; },
    onFrame(fn) {
      frames.push(fn);
      return () => { const i = frames.indexOf(fn); if (i >= 0) frames.splice(i, 1); };
    },
    setQuality(q) {
      if (q === quality) return;
      quality = q;
      if (!lost) applyQuality();
    },
    setCameraMode(m: CameraMode) { rig.setMode(m); radius = 0; },
    setScope(s, bounds) { rig.setScope(s, bounds); radius = 0; },
    view() { const p = rig.pose; return { x: p.x, z: p.z, dist: p.dist, yaw: p.yaw }; },
    focus(t: Vec3, d?: number) { rig.focus(t, d); },
    setTouch(fn) { rig.touchTool = fn; },
    watch, frameAlive: () => post.alive(), get healed() { return pulih; },
    walkStick(x, y) { rig.stick.x = x; rig.stick.y = y; },
    setFocusHeight(y: number) { rig.setHeight(y); },
    setTime(h) {
      const v = ((h % 24) + 24) % 24;
      if (Math.abs(v - hour) >= TIME_STEP) hour = v;
    },
    setWeather(kind: WeatherKind, intensity: number) { weather.set(kind, intensity); },
    snapWeather() { weather.snap(); },
    setWalkCollider(fn) { rig.setWalkCollider(fn); },
    setDynamicResolution(on) { dyn.enabled = on; dyn.reset(settings.minScale); post.scale = 1; },
    ray(x, y) {
      const r = canvas.getBoundingClientRect();
      pointer.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
      raycaster.setFromCamera(pointer, rig.camera);
      return raycaster;
    },
    screenshot,
    stats() {
      const mean = times.mean();
      result.frameMs = mean;
      result.fps = mean > 0 ? 1000 / mean : 0;
      result.p95Ms = times.percentile(0.95);
      result.drawCalls = calls;
      result.triangles = tris;
      result.textures = renderer.info.memory.textures;
      return result;
    },
    start, stop,
    dispose() {
      stop();
      observer.disconnect();
      window.removeEventListener('resize', onDpr);
      document.removeEventListener('visibilitychange', onVisible);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      rig.dispose(); sky.dispose(); weather.dispose(); post.dispose();
      renderer.dispose();
    },
  };
}
