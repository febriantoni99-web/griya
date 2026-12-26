/**
 * Server Griya: menyajikan game dari dist/ dan main bersama lewat WebSocket /ws pada port yang sama.
 * Jalankan: `npm run build`, `npm run server:build`, lalu `npm run server`. Lihat docs/ONLINE.md.
 */
import { realpathSync } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import type { CitySave, CitySim } from '../src/city/types';
import { MAX_CREATE_BYTES, WS_PATH } from '../src/net/protocol';
import { RoomManager, type RoomDeps, type RoomLimits } from './rooms';
import { reject, upgrade, type Budget } from './ws';

/** Folder proyek; berlaku untuk server/server.ts maupun dist-server/server.mjs. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------ berkas statis */

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2',
};
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.map', '.wasm', '.gltf']);
const COMPRESS_MIN = 1024, COMPRESS_MAX = 16 * 1024 * 1024, CACHE_MAX = 64 * 1024 * 1024;
const SECURITY: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // connect-src mengizinkan ws/wss mana pun karena pemain boleh mengetik alamat server lain.
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
    + "media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss: data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
};
const br = promisify(brotliCompress), gz = promisify(gzip);

/** Ubah alamat menjadi jalur di dalam folder, atau null bila mencoba keluar atau memakai nama aneh. */
export function safePath(root: string, url: string): string | null {
  let path: string;
  try { path = decodeURIComponent(url.split(/[?#]/, 1)[0]!); } catch { return null; }
  if (!path.startsWith('/') || /[\0-\x1f\\:*"<>|]/.test(path)) return null;
  const parts = path.split('/').filter(Boolean);
  // Titik di depan (..,. , berkas tersembunyi) dan titik/spasi di belakang (dibuang Windows) ditolak.
  if (parts.some((p) => p.startsWith('.') || /[. ]$/.test(p))) return null;
  const full = resolve(root, ...parts);
  return full === root || full.startsWith(root + sep) ? full : null;
}

class StaticFiles {
  private root: string;
  private cache = new Map<string, Buffer>();
  private cached = 0;
  constructor(root: string) { this.root = resolve(root); }

  async serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return plain(res, 405, 'Metode tidak didukung'); }
    let path = safePath(this.root, req.url ?? '/');
    if (!path) return plain(res, 404, 'Tidak ditemukan');
    if (path === this.root) path = join(this.root, 'index.html');
    let real: string, info: Awaited<ReturnType<typeof stat>>;
    try {
      const base = await realpath(this.root);
      real = await realpath(path);                    // tautan simbolik tidak boleh menunjuk ke luar
      info = await stat(real);
      if (!real.startsWith(base + sep) || !info.isFile()) return plain(res, 404, 'Tidak ditemukan');
    } catch {
      return plain(res, 404, path.endsWith('index.html') ? 'Game belum dibangun. Jalankan: npm run build' : 'Tidak ditemukan');
    }
    const ext = extname(real).toLowerCase(), size = Number(info.size);
    const accepts = String(req.headers['accept-encoding'] ?? '');
    const squeeze = COMPRESS.has(ext) && size >= COMPRESS_MIN && size <= COMPRESS_MAX;
    const enc = !squeeze ? '' : accept(accepts, 'br') ? 'br' : accept(accepts, 'gzip') ? 'gzip' : '';
    const tag = `"${size.toString(36)}-${Math.floor(Number(info.mtimeMs)).toString(36)}${enc && `-${enc}`}"`;
    res.setHeader('Content-Type', TYPES[ext] ?? 'application/octet-stream');
    res.setHeader('ETag', tag);
    if (squeeze) res.setHeader('Vary', 'Accept-Encoding');
    // Nama berkas di app/ memuat sidik isi, jadi aman disimpan lama. Selain itu selalu dicocokkan atau berumur pendek.
    const hashed = real.slice(this.root.length).split(sep).includes('app') && /-[\w-]{8}\.\w+$/.test(real);
    res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=3600');
    if ((req.headers['if-none-match'] ?? '').split(',').some((t) => t.trim().replace(/^W\//, '') === tag)) { res.writeHead(304); res.end(); return; }
    if (enc) {
      const body = await this.squeezed(real, `${real}|${tag}`, enc);
      res.setHeader('Content-Encoding', enc);
      res.setHeader('Content-Length', body.length);
      res.writeHead(200);
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    res.setHeader('Content-Length', size);
    res.writeHead(200);
    if (req.method === 'HEAD') { res.end(); return; }
    const file = createReadStream(real);
    file.on('error', () => res.destroy());
    res.on('close', () => file.destroy());
    file.pipe(res);
  }

  private async squeezed(path: string, key: string, enc: string): Promise<Buffer> {
    const hit = this.cache.get(key);
    if (hit) return hit;
    const raw = await readFile(path);
    const out = enc === 'br' ? await br(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }) : await gz(raw, { level: 6 });
    if (!this.cache.has(key)) {
      this.cache.set(key, out);
      this.cached += out.length;
      for (const [k, b] of this.cache) { if (this.cached <= CACHE_MAX) break; this.cache.delete(k); this.cached -= b.length; }
    }
    return out;
  }
}
const accept = (header: string, name: string): boolean => header.split(',').some((part) => {
  const [n, ...rest] = part.trim().toLowerCase().split(';');
  return n?.trim() === name && !rest.some((q) => /^\s*q=0(\.0*)?\s*$/.test(q));
});
function plain(res: ServerResponse, status: number, text: string): void {
  if (res.headersSent) { res.destroy(); return; }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.writeHead(status);
  res.end(text);
}

/* ------------------------------------------------------------------ server */

/** Halaman dari host yang sama diterima. Permintaan tanpa Origin bukan dari browser, jadi tidak membawa risiko lintas situs. */
export function originAllowed(origin: string | undefined, host: string | undefined, allowed: string[]): boolean {
  if (origin === undefined || allowed.includes('*')) return true;
  if (allowed.some((a) => a.replace(/\/$/, '').toLowerCase() === origin.toLowerCase())) return true;
  try { return !!host && new URL(origin).host === new URL(`${new URL(origin).protocol}//${host}`).host; } catch { return false; }
}

export interface ServerOptions {
  port?: number; host?: string; dist?: string; data?: string; origins?: string[];
  createSim?: () => CitySim; parseCity?: RoomDeps['parseCity'];
  limits?: Partial<RoomLimits>;
  wsPingMs?: number;
  log?: (text: string) => void;
}
export interface RunningServer { port: number; http: Server; rooms: RoomManager; close(): Promise<void> }
const MAX_CONNECTIONS = 1000, MAX_BUFFERED = 32 * 1024 * 1024;

export async function startServer(o: ServerOptions = {}): Promise<RunningServer> {
  const deps = await cityModules();
  const createSim = o.createSim ?? deps.createSim;
  if (!createSim) throw new Error('src/city/sim.ts belum tersedia');
  const rooms = new RoomManager({ createSim, parseCity: o.parseCity ?? (o.createSim ? undefined : deps.parseCity), dir: resolve(o.data ?? join(ROOT, 'server', 'data')), log: o.log }, o.limits);
  const files = new StaticFiles(o.dist ?? join(ROOT, 'dist'));
  const started = Date.now(), origins = o.origins ?? [];
  const budget: Budget = { used: 0, max: 8 * MAX_CREATE_BYTES };
  let links = 0;

  const http = createServer((req, res) => {
    for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
    const path = (req.url ?? '/').split('?', 1)[0];
    if (path === '/healthz') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ ok: true, rooms: rooms.rooms.size, players: rooms.playerCount, uptime: Math.round((Date.now() - started) / 1000) }));
      return;
    }
    if (path === WS_PATH) { res.setHeader('Upgrade', 'websocket'); return plain(res, 426, 'Alamat ini hanya untuk WebSocket'); }
    files.serve(req, res).catch((e: unknown) => { console.error('[http]', e); plain(res, 500, 'Kesalahan server'); });
  });
  http.requestTimeout = 30_000;
  http.headersTimeout = 15_000;
  http.on('upgrade', (req, socket, head) => {
    if ((req.url ?? '').split('?', 1)[0] !== WS_PATH) return reject(socket, 404, 'Not Found');
    if (!originAllowed(req.headers.origin, req.headers.host, origins)) { o.log?.(`Origin ditolak: ${String(req.headers.origin).slice(0, 200)}`); return reject(socket, 403, 'Forbidden'); }
    if (links >= MAX_CONNECTIONS) return reject(socket, 503, 'Service Unavailable');
    const conn = upgrade(req, socket, head, { limit: MAX_CREATE_BYTES, budget, maxBuffered: MAX_BUFFERED, pingMs: o.wsPingMs ?? 15_000 });
    if (!conn) return;
    links++;
    rooms.attach(conn);
    const closed = conn.onClose;
    conn.onClose = (code, reason) => { links--; closed(code, reason); };
  });

  await new Promise<void>((done, fail) => {
    http.once('error', fail);
    http.listen(o.port ?? 8080, o.host, () => { http.off('error', fail); done(); });
  });
  const address = http.address();
  let closing: Promise<void> | undefined;
  return {
    port: typeof address === 'object' && address ? address.port : 0, http, rooms,
    close: () => closing ??= (async () => {
      const stopped = new Promise<void>((done) => http.close(() => done()));
      await rooms.close();
      http.closeIdleConnections();
      setTimeout(() => http.closeAllConnections(), 1500).unref();
      await stopped;
    })(),
  };
}

/** Modul kota milik bagian lain; dimuat saat server dijalankan. */
async function cityModules(): Promise<{ createSim?: () => CitySim; parseCity?: (raw: unknown) => CitySave | null }> {
  const found = import.meta.glob<Record<string, unknown>>(['../src/city/sim.ts', '../src/city/citysave.ts']);
  const sim = await found['../src/city/sim.ts']?.(), save = await found['../src/city/citysave.ts']?.();
  const make = sim?.createCitySim as ((o: { seed: number }) => CitySim) | undefined;
  return { createSim: make && (() => make({ seed: 1 })), parseCity: save?.parseCity as ((raw: unknown) => CitySave | null) | undefined };
}

/* ------------------------------------------------------------------ dijalankan langsung */

function isMain(): boolean {
  try { return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}

if (isMain()) {
  const env = process.env, port = Number(env.PORT ?? 8080), log = (t: string) => console.log(`${new Date().toISOString()} ${t}`);
  if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('PORT tidak sah'); process.exit(2); }
  startServer({
    port, host: env.HOST || undefined, dist: env.DIST_DIR || undefined, data: env.DATA_DIR || undefined, log,
    origins: (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  }).then((s) => {
    log(`Griya siap di http://${env.HOST && env.HOST !== '0.0.0.0' ? env.HOST : 'localhost'}:${s.port}`);
    const stop = () => { log('Menyimpan ruang dan berhenti'); s.close().then(() => process.exit(0), () => process.exit(1)); };
    process.once('SIGINT', stop); process.once('SIGTERM', stop);
  }, (e: unknown) => { console.error('Server gagal dijalankan:', e instanceof Error ? e.message : e); process.exit(1); });
}
