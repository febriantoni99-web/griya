/** Tingkat kualitas, deteksi awal, resolusi dinamis, dan pengukur waktu GPU. */
import type { Quality } from '../contracts';

export interface QualitySettings {
  /** batas atas devicePixelRatio */
  pixelRatio: number;
  /** batas bawah skala resolusi dinamis */
  minScale: number;
  /** sampel MSAA target adegan; 0 = memakai FXAA */
  samples: number;
  smaa: boolean;
  shadowSize: number;
  /** render ulang shadow map tiap n frame */
  shadowEvery: number;
  ao: 'off' | 'half' | 'full';
  aoSlices: number;
  /** pengali jarak pergantian LOD (dipakai AssetLibrary dan lingkungan) */
  lodScale: number;
  /** jarak pandang kamera, meter */
  drawDistance: number;
  anisotropy: number;
  rainDrops: number;
  /** jeda minimum pembaruan environment map, detik nyata */
  envInterval: number;
}

export const QUALITY: Record<Quality, QualitySettings> = {
  low: {
    pixelRatio: 1, minScale: 0.55, samples: 0, smaa: false, shadowSize: 1024, shadowEvery: 2,
    ao: 'off', aoSlices: 0, lodScale: 0.6, drawDistance: 260, anisotropy: 2, rainDrops: 1600, envInterval: 5,
  },
  medium: {
    pixelRatio: 1, minScale: 0.6, samples: 4, smaa: false, shadowSize: 2048, shadowEvery: 2,
    ao: 'off', aoSlices: 0, lodScale: 1, drawDistance: 400, anisotropy: 4, rainDrops: 3500, envInterval: 3,
  },
  high: {
    pixelRatio: 1.25, minScale: 0.65, samples: 4, smaa: false, shadowSize: 3072, shadowEvery: 2,
    ao: 'half', aoSlices: 2, lodScale: 1.4, drawDistance: 600, anisotropy: 8, rainDrops: 6000, envInterval: 2,
  },
  ultra: {
    pixelRatio: 2, minScale: 0.7, samples: 4, smaa: true, shadowSize: 4096, shadowEvery: 1,
    ao: 'full', aoSlices: 2, lodScale: 2, drawDistance: 900, anisotropy: 16, rainDrops: 9000, envInterval: 1.5,
  },
};

/** Tebakan awal dari nama GPU. Hanya titik awal: resolusi dinamis menangani sisanya. */
export function detectQuality(gpu: string, opts: { memoryGB?: number; cores?: number; mobile?: boolean } = {}): Quality {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|softpipe|basic render|software/.test(g)) return 'low';
  let q: Quality = 'medium';
  const rtx = /rtx\s*(?:a|pro\s*)?(\d{4})/.exec(g);
  const gtx = /gtx\s*(\d{3,4})/.exec(g);
  const rx = /\brx\s*(\d{3,4})/.exec(g);
  const arc = /arc\W.*?\b[ab](\d{3})/.exec(g);
  if (rtx) q = +rtx[1] % 100 >= 70 ? 'ultra' : 'high';
  else if (gtx) q = +gtx[1] >= 1060 || +gtx[1] === 980 ? 'high' : +gtx[1] < 750 ? 'low' : 'medium';
  else if (rx) q = +rx[1] >= 6700 ? 'ultra' : +rx[1] >= 580 && +rx[1] !== 640 ? 'high' : 'medium';
  else if (arc) q = +arc[1] >= 500 ? 'high' : 'medium';
  else if (/apple m\d/.test(g)) q = /pro|max|ultra/.test(g) ? 'high' : 'medium';
  else if (/geforce (mx|gt\b|\d{3}m)/.test(g)) q = 'low';
  else if (/iris|xe graphics|radeon.*(vega|\d{3}m)/.test(g)) q = 'medium';
  else if (/intel|uhd|hd graphics|mali|adreno|powervr/.test(g)) q = 'low';
  if (opts.mobile && q !== 'low') q = 'low';
  // memori sistem kecil: tekstur dan geometri bersaing dengan peramban
  if (opts.memoryGB !== undefined && opts.memoryGB <= 4 && q !== 'low') q = q === 'medium' ? 'low' : 'medium';
  if (opts.cores !== undefined && opts.cores <= 2) q = 'low';
  return q;
}

export interface FrameSample {
  /** jarak antar frame, ms */
  frameMs: number;
  /** kerja JavaScript, ms */
  cpuMs: number;
  /** waktu GPU, ms; NaN bila tidak terukur */
  gpuMs: number;
}

/**
 * Pengatur skala resolusi. Turun hanya bila frame time terus di atas target dan GPU yang menjadi penyebab,
 * naik hanya bila ada ruang. Kenaikan yang gagal membuat jeda percobaan berikutnya makin panjang,
 * sehingga skala tidak naik turun terus.
 */
export class DynamicResolution {
  scale = 1;
  enabled = true;
  private min = 0.6;
  private n = 0;
  private frame = 0;
  private cpu = 0;
  private gpu = 0;
  private gpuN = 0;
  private bad = 0;
  private good = 0;
  private hold = 0;
  private needGood = 6;
  private raisedAt = -1;
  private windows = 0;
  private before = 0;
  private useless = 0;

  constructor(private readonly targetMs = 1000 / 60) {}

  reset(minScale: number): void {
    this.min = minScale;
    this.scale = 1;
    this.n = this.frame = this.cpu = this.gpu = this.gpuN = 0;
    this.bad = this.good = this.useless = this.windows = 0;
    this.hold = 2; // abaikan masa kompilasi shader
    this.needGood = 6;
    this.raisedAt = -1;
    this.before = 0;
  }

  /** true bila skala berubah */
  push(s: FrameSample): boolean {
    if (!this.enabled || s.frameMs > 250) return false; // tab tersembunyi atau macet pemuatan
    this.n++;
    this.frame += s.frameMs;
    this.cpu += s.cpuMs;
    if (s.gpuMs === s.gpuMs) { this.gpu += s.gpuMs; this.gpuN++; }
    if (this.frame < 500 || this.n < 8) return false;
    const frame = this.frame / this.n, cpu = this.cpu / this.n;
    const gpu = this.gpuN > 0 ? this.gpu / this.gpuN : NaN;
    this.n = this.frame = this.cpu = this.gpu = this.gpuN = 0;
    this.windows++;
    if (this.hold > 0) { this.hold--; return false; }

    const t = this.targetMs;
    const hasGpu = gpu === gpu;
    const gpuBound = hasGpu ? gpu > t * 0.85 : cpu < frame * 0.7;
    if (frame > t * 1.18 && gpuBound) { this.bad++; this.good = 0; }
    else if (hasGpu ? gpu < t * 0.62 : frame < t * 1.06) { this.good++; this.bad = 0; }
    else { this.bad = 0; this.good = 0; }

    if (this.bad >= 3 && this.scale > this.min) {
      if (this.raisedAt >= 0 && this.windows - this.raisedAt < 12) this.needGood = Math.min(this.needGood * 2, 96);
      // tanpa pengukur GPU: dua penurunan tanpa hasil berarti penyebabnya bukan jumlah piksel
      if (!hasGpu && this.before > 0 && frame > this.before * 0.96) this.useless++;
      if (this.useless >= 2) {
        this.useless = 0; this.before = 0; this.bad = 0; this.hold = 60; this.scale = 1;
        return true;
      }
      this.before = frame;
      const want = hasGpu ? Math.sqrt((t * 0.8) / gpu) : 0.9;
      this.scale = Math.max(this.min, Math.round(this.scale * Math.min(0.95, Math.max(0.75, want)) * 20) / 20);
      this.bad = 0; this.hold = 1; this.raisedAt = -1;
      return true;
    }
    if (this.good >= this.needGood && this.scale < 1) {
      this.scale = Math.min(1, Math.round((this.scale + 0.05) * 20) / 20);
      this.good = 0; this.hold = 1; this.raisedAt = this.windows;
      this.before = 0; this.useless = 0;
      return true;
    }
    return false;
  }
}

/** Cincin waktu frame; tanpa alokasi setelah dibuat. */
export class FrameTimes {
  private readonly ring: Float32Array;
  private readonly sorted: Float32Array;
  private i = 0;
  private count = 0;
  constructor(size = 180) {
    this.ring = new Float32Array(size);
    this.sorted = new Float32Array(size);
  }
  push(ms: number): void {
    this.ring[this.i] = ms;
    this.i = (this.i + 1) % this.ring.length;
    if (this.count < this.ring.length) this.count++;
  }
  clear(): void { this.i = this.count = 0; }
  mean(): number {
    let s = 0;
    for (let k = 0; k < this.count; k++) s += this.ring[k];
    return this.count ? s / this.count : 0;
  }
  percentile(p: number): number {
    if (!this.count) return 0;
    this.sorted.fill(Infinity);
    for (let k = 0; k < this.count; k++) this.sorted[k] = this.ring[k];
    this.sorted.sort();
    return this.sorted[Math.min(this.count - 1, Math.floor(p * this.count))];
  }
}

interface TimerExt { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

/** Waktu GPU lewat EXT_disjoint_timer_query_webgl2, dibaca beberapa frame kemudian tanpa menahan pipeline. */
export class GpuTimer {
  /** hasil terbaru, ms; NaN bila tidak didukung atau belum ada */
  last = NaN;
  private ext: TimerExt | null = null;
  private readonly queries: (WebGLQuery | null)[] = [];
  private head = 0;
  private tail = 0;
  private open = false;

  constructor(private readonly gl: WebGL2RenderingContext) { this.init(); }

  init(): void {
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null;
    this.queries.length = 0;
    this.head = this.tail = 0;
    this.open = false;
    this.last = NaN;
    if (this.ext) for (let i = 0; i < 6; i++) this.queries.push(this.gl.createQuery());
  }

  begin(): void {
    if (!this.ext || this.head - this.tail >= this.queries.length) return;
    const q = this.queries[this.head % this.queries.length];
    if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.open = true;
  }

  /** mengembalikan waktu GPU yang baru selesai, atau NaN */
  end(): number {
    const { gl, ext } = this;
    if (!ext) return NaN;
    if (this.open) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.open = false; this.head++; }
    let out = NaN;
    while (this.tail < this.head) {
      const q = this.queries[this.tail % this.queries.length]!;
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) out = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
      this.tail++;
    }
    if (out === out) this.last = out;
    return out;
  }
}

export function gpuName(gl: WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
}
