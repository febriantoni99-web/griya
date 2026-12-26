/**
 * WebSocket sisi server (RFC 6455) di atas node:http, tanpa paket tambahan.
 * Hanya pesan teks; tidak menawarkan ekstensi (kompresi) maupun subprotokol.
 */
import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
export const OP = { cont: 0, text: 1, binary: 2, close: 8, ping: 9, pong: 10 } as const;

export const acceptKey = (key: string): string => createHash('sha1').update(key + GUID).digest('base64');

/** Bingkai server -> klien (tanpa masker). `mask` hanya dipakai tes untuk meniru klien. */
export function encodeFrame(op: number, payload: Buffer, fin = true, mask?: Buffer): Buffer {
  const n = payload.length, ext = n < 126 ? 0 : n < 65536 ? 2 : 8;
  const head = Buffer.alloc(2 + ext + (mask ? 4 : 0));
  head[0] = (fin ? 0x80 : 0) | op;
  head[1] = (mask ? 0x80 : 0) | (ext === 0 ? n : ext === 2 ? 126 : 127);
  if (ext === 2) head.writeUInt16BE(n, 2);
  else if (ext === 8) head.writeBigUInt64BE(BigInt(n), 2);
  if (!mask) return Buffer.concat([head, payload], head.length + n);
  mask.copy(head, 2 + ext);
  const body = Buffer.from(payload);
  unmask(body, mask);
  return Buffer.concat([head, body], head.length + n);
}

function unmask(b: Buffer, key: Buffer): void {
  const k0 = key[0]!, k1 = key[1]!, k2 = key[2]!, k3 = key[3]!;
  const end = b.length - (b.length % 4);
  let i = 0;
  for (; i < end; i += 4) { b[i]! ^= k0; b[i + 1]! ^= k1; b[i + 2]! ^= k2; b[i + 3]! ^= k3; }
  for (; i < b.length; i++) b[i]! ^= key[i % 4]!;
}

export class WsError extends Error {
  code: number;
  constructor(code: number, message: string) { super(message); this.code = code; }
}

export type WsItem = { kind: 'message'; text: string } | { kind: 'ping' | 'pong'; data: Buffer } | { kind: 'close'; code: number; reason: string };
const MAX_FRAGMENTS = 16384;
const validClose = (c: number): boolean => (c >= 1000 && c <= 1014 && c !== 1004 && c !== 1005 && c !== 1006) || (c >= 3000 && c <= 4999);

/** Pengurai bingkai klien -> server. Panjang diperiksa sebelum isi ditampung. */
export class FrameParser {
  /** batas satu pesan utuh, boleh diubah selama sambungan hidup */
  limit: number;
  private chunks: Buffer[] = [];
  private size = 0;
  private head: { fin: boolean; op: number; length: number; mask: Buffer } | null = null;
  private parts: Buffer[] = [];
  private partBytes = 0;
  private inMessage = false;
  constructor(limit: number) { this.limit = limit; }

  /** byte yang sedang ditahan */
  get held(): number { return this.size + this.partBytes; }

  push(chunk: Buffer): void { if (chunk.length) { this.chunks.push(chunk); this.size += chunk.length; } }

  private take(n: number): Buffer {
    if (n === 0) return Buffer.alloc(0);
    this.size -= n;
    const first = this.chunks[0]!;
    if (first.length === n) { this.chunks.shift(); return first; }
    if (first.length > n) { this.chunks[0] = first.subarray(n); return first.subarray(0, n); }
    const out = Buffer.allocUnsafe(n);
    let at = 0, used = 0;
    while (at < n) {
      const c = this.chunks[used]!, want = Math.min(c.length, n - at);
      c.copy(out, at, 0, want);
      at += want;
      if (want === c.length) used++; else this.chunks[used] = c.subarray(want);
    }
    this.chunks.splice(0, used);
    return out;
  }
  private peek(i: number): number {
    for (const c of this.chunks) { if (i < c.length) return c[i]!; i -= c.length; }
    return 0;
  }

  /** Hasil berikutnya, atau null bila data belum cukup. Melempar WsError bila melanggar protokol. */
  next(): WsItem | null {
    for (;;) {
      if (!this.head && !this.readHead()) return null;
      const h = this.head!;
      if (this.size < h.length) return null;
      const body = this.take(h.length);
      unmask(body, h.mask);
      this.head = null;
      if (h.op === OP.ping) return { kind: 'ping', data: body };
      if (h.op === OP.pong) return { kind: 'pong', data: body };
      if (h.op === OP.close) {
        if (body.length === 0) return { kind: 'close', code: 1005, reason: '' };
        if (body.length === 1) throw new WsError(1002, 'Isi penutup rusak');
        const code = body.readUInt16BE(0);
        if (!validClose(code)) throw new WsError(1002, 'Kode penutup tidak sah');
        return { kind: 'close', code, reason: utf8(body.subarray(2)) };
      }
      this.parts.push(body);
      this.partBytes += body.length;
      if (this.parts.length > MAX_FRAGMENTS) throw new WsError(1008, 'Terlalu banyak potongan');
      if (!h.fin) { this.inMessage = true; continue; }
      const all = this.parts.length === 1 ? this.parts[0]! : Buffer.concat(this.parts, this.partBytes);
      this.parts = []; this.partBytes = 0; this.inMessage = false;
      return { kind: 'message', text: utf8(all) };
    }
  }

  private readHead(): boolean {
    if (this.size < 2) return false;
    const b0 = this.peek(0), b1 = this.peek(1);
    const fin = (b0 & 0x80) !== 0, op = b0 & 0x0f, short = b1 & 0x7f;
    if (b0 & 0x70) throw new WsError(1002, 'Bit cadangan terpasang');
    if (!(b1 & 0x80)) throw new WsError(1002, 'Bingkai klien harus dimasker');
    if (op >= 8) {
      if (op > OP.pong) throw new WsError(1002, 'Kode operasi tidak dikenal');
      if (!fin || short > 125) throw new WsError(1002, 'Bingkai kendali tidak sah');
    } else if (op === OP.binary) throw new WsError(1003, 'Hanya pesan teks yang diterima');
    else if (op > OP.binary) throw new WsError(1002, 'Kode operasi tidak dikenal');
    else if ((op === OP.cont) !== this.inMessage) throw new WsError(1002, 'Urutan potongan salah');
    const ext = short === 126 ? 2 : short === 127 ? 8 : 0;
    // Panjang diperiksa begitu terbaca, sebelum menunggu masker dan isi.
    if (this.size < 2 + ext) return false;
    let length = short;
    if (ext === 2) { length = this.peek(2) * 256 + this.peek(3); if (length < 126) throw new WsError(1002, 'Panjang tidak ringkas'); }
    if (ext === 8) {
      if (this.peek(2) & 0x80) throw new WsError(1002, 'Panjang tidak sah');
      length = 0;
      for (let i = 2; i < 10; i++) length = length * 256 + this.peek(i);
      if (length < 65536) throw new WsError(1002, 'Panjang tidak ringkas');
    }
    if (op < 8 && this.partBytes + length > this.limit) throw new WsError(1009, 'Pesan terlalu besar');
    if (this.size < 6 + ext) return false;
    this.take(2 + ext);
    this.head = { fin, op, length, mask: Buffer.from(this.take(4)) };
    return true;
  }
}

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
function utf8(b: Buffer): string {
  try { return decoder.decode(b); } catch { throw new WsError(1007, 'Teks bukan UTF-8'); }
}

/* ------------------------------------------------------------------ sambungan */

/** Jatah memori bersama untuk pesan besar yang sedang diterima (unggahan kota). */
export interface Budget { used: number; max: number }
export interface WsOptions {
  limit: number;
  budget: Budget;
  /** antrean kirim terbesar sebelum klien dianggap terlalu lambat */
  maxBuffered: number;
  /** selang ping; sambungan diputus bila tidak ada data apa pun selama 4 selang */
  pingMs: number;
}
const SMALL = 64 * 1024, CONTROL_PER_SECOND = 100;

export class WsConn {
  readonly ip: string;
  onMessage: (text: string) => void = () => undefined;
  /** dipanggil tepat sekali */
  onClose: (code: number, reason: string) => void = () => undefined;
  /** waktu pulang-pergi terakhir, ms */
  rtt = 0;
  private socket: Duplex;
  private parser: FrameParser;
  private opt: WsOptions;
  private reserved = 0;
  private state: 'open' | 'closing' | 'closed' = 'open';
  private heard = Date.now();
  private pinged = 0;
  private controls = 0;
  private controlFrom = 0;
  private timer: NodeJS.Timeout;
  private killer: NodeJS.Timeout | undefined;

  constructor(socket: Duplex, ip: string, opt: WsOptions) {
    this.socket = socket; this.ip = ip; this.opt = opt;
    this.parser = new FrameParser(opt.limit);
    socket.on('data', (c: Buffer) => this.receive(c));
    socket.on('error', () => this.finish(1006, 'Sambungan rusak'));
    socket.on('end', () => this.finish(1006, 'Sambungan diputus'));
    socket.on('close', () => this.finish(1006, 'Sambungan diputus'));
    this.timer = setInterval(() => this.beat(), opt.pingMs);
    this.timer.unref();
  }

  get open(): boolean { return this.state === 'open'; }
  get buffered(): number { return this.socket.writableLength; }
  setLimit(n: number): void { this.parser.limit = n; }

  /** false bila pesan tidak dikirim (sudah tertutup, atau klien terlalu lambat dan langsung diputus). */
  send(text: string): boolean {
    if (this.state !== 'open') return false;
    if (this.buffered > this.opt.maxBuffered) { this.abort(1013, 'Klien terlalu lambat'); return false; }
    this.write(OP.text, Buffer.from(text, 'utf8'));
    return true;
  }

  close(code = 1000, reason = ''): void {
    if (this.state !== 'open') return;
    this.state = 'closing';
    this.writeClose(code, reason);
    // Beri waktu klien menerima antrean dan membalas, lalu putus paksa.
    this.killer = setTimeout(() => this.finish(code, reason), 5000);
    this.killer.unref();
  }

  private write(op: number, payload: Buffer): void {
    if (this.socket.writable) this.socket.write(encodeFrame(op, payload));
  }
  private writeClose(code: number, reason: string): void {
    let short = reason;
    while (Buffer.byteLength(short) > 123) short = short.slice(0, -1);
    const text = Buffer.from(short, 'utf8'), body = Buffer.alloc(2 + text.length);
    body.writeUInt16BE(code, 0);
    text.copy(body, 2);
    this.write(OP.close, body);
  }

  private abort(code: number, reason: string): void {
    if (this.state === 'closed') return;
    if (this.state === 'open') this.writeClose(code, reason);
    this.finish(code, reason);
  }

  private finish(code: number, reason: string): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    clearInterval(this.timer); clearTimeout(this.killer);
    this.opt.budget.used -= this.reserved; this.reserved = 0;
    const s = this.socket;
    if (s.writable) s.end();
    // Klien yang tidak membaca tidak boleh menahan soket.
    setTimeout(() => s.destroy(), 1000).unref();
    this.onClose(code, reason);
  }

  private beat(): void {
    const now = Date.now();
    if (now - this.heard > this.opt.pingMs * 4) return this.abort(1001, 'Tidak ada jawaban');
    if (this.state !== 'open') return;
    this.pinged = now;
    const at = Buffer.alloc(8);
    at.writeDoubleBE(now);
    this.write(OP.ping, at);
  }

  private isClosed(): boolean { return this.state === 'closed'; }

  private receive(chunk: Buffer): void {
    if (this.isClosed()) return;
    this.heard = Date.now();
    this.parser.push(chunk);
    try {
      for (let item = this.parser.next(); item; item = this.parser.next()) {
        if (item.kind === 'message') { if (this.state === 'open') this.onMessage(item.text); }
        else if (item.kind === 'close') {
          if (this.state === 'open') this.writeClose(item.code === 1005 ? 1000 : item.code, '');
          return this.finish(item.code, item.reason);
        } else {
          if (this.heard - this.controlFrom > 1000) { this.controlFrom = this.heard; this.controls = 0; }
          if (++this.controls > CONTROL_PER_SECOND) throw new WsError(1008, 'Terlalu banyak bingkai kendali');
          if (item.kind === 'ping') { if (this.state === 'open') this.write(OP.pong, item.data); }
          else if (item.data.length === 8 && item.data.readDoubleBE(0) === this.pinged) this.rtt = this.heard - this.pinged;
        }
        if (this.isClosed()) return;
      }
      this.reserve();
    } catch (e) {
      if (e instanceof WsError) this.abort(e.code, e.message);
      else { console.error('[ws]', e); this.abort(1011, 'Kesalahan server'); }
    }
  }

  private reserve(): void {
    const held = this.parser.held, want = held > SMALL ? held : 0, b = this.opt.budget;
    if (want > this.reserved && b.used - this.reserved + want > b.max) throw new WsError(1013, 'Server sedang penuh, coba sebentar lagi');
    b.used += want - this.reserved;
    this.reserved = want;
  }
}

/** Jabat tangan. Mengembalikan null (dan menjawab dengan galat HTTP) bila permintaan tidak sah. */
export function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer, opt: WsOptions): WsConn | null {
  const h = req.headers, key = h['sec-websocket-key'];
  const tokens = (h.connection ?? '').toLowerCase().split(',').map((s) => s.trim());
  if (req.method !== 'GET' || h.upgrade?.toLowerCase() !== 'websocket' || !tokens.includes('upgrade')
    || typeof key !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(key)) { reject(socket, 400, 'Bad Request'); return null; }
  if (h['sec-websocket-version'] !== '13') { reject(socket, 426, 'Upgrade Required', 'Sec-WebSocket-Version: 13\r\n'); return null; }
  req.socket.setTimeout(0);
  req.socket.setNoDelay(true);
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
  if (head.length) socket.unshift(head);
  return new WsConn(socket, req.socket.remoteAddress ?? '', opt);
}

export function reject(socket: Duplex, status: number, text: string, extra = ''): void {
  socket.on('error', () => undefined);
  socket.end(`HTTP/1.1 ${status} ${text}\r\n${extra}Connection: close\r\nContent-Length: 0\r\n\r\n`);
  setTimeout(() => socket.destroy(), 1000).unref();
}
