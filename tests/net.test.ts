/** Main bersama: bingkai WebSocket, pemeriksaan pesan, berkas statis, dan permainan sungguhan lewat server di 127.0.0.1. */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { connect, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { RoomLimits } from '../server/rooms';
import { originAllowed, safePath, startServer, type RunningServer } from '../server/server';
import { FrameParser, OP, WsError, acceptKey, encodeFrame } from '../server/ws';
import { MAP, REGIONS, SERVICES, ZONES } from '../src/city/types';
import type { Check, CityEvent, CityNet, CitySave, CitySim, CityState, Command, Player } from '../src/city/types';
import { createCityNet, socketUrl, type NetOptions } from '../src/net/client';
import { MAX_CREATE_BYTES, cleanName, cleanText, looksLikeCity, parseClient, parseCommand, parseServer } from '../src/net/protocol';

/* ------------------------------------------------------------------ simulasi tiruan yang deterministik */

const player = (id: string, name: string, leader: boolean): Player => ({ id, name, leader, career: null, xp: 0, rank: 0, reputation: 50, followers: 0, businesses: [], used: {}, earned: 0 });
const packBytes = (a: Uint8Array): string => Buffer.from(a).toString('base64');
type FakeSim = CitySim & { loads: number };

function fakeSim(name = 'Kampung Uji'): FakeSim {
  const rec = <K extends string, V>(keys: readonly K[], v: V) => Object.fromEntries(keys.map((k) => [k, v])) as Record<K, V>;
  let s: CityState = {
    schema: 1, name, seed: 7, rng: 12345, nextId: 1, minutes: 480, tick: 0,
    grid: { terrain: new Uint8Array(MAP * MAP), road: new Uint8Array(MAP * MAP), zone: new Uint8Array(MAP * MAP), rail: new Uint8Array(MAP * MAP) },
    regions: Array.from({ length: REGIONS * REGIONS }, () => true), buildings: new Map(), citizens: new Map(), era: 0, treasury: 100000,
    taxes: rec(ZONES, 9), funding: rec(SERVICES, 100), policies: [], projects: [], finished: [], loans: [], events: [], missions: [],
    players: { lokal: player('lokal', 'Pemain', true) }, custom: [], votes: {},
    stats: {
      population: 0, families: 0, workers: 0, jobs: 0, unemployed: 0, students: 0, happiness: 50, aman: 0, sehat: 0, didik: 0, bersih: 0, lancar: 0, wisata: 0,
      power: { made: 0, used: 0 }, water: { made: 0, used: 0 }, waste: { made: 0, capacity: 0 }, demand: rec(ZONES, 0),
    },
    budget: [], history: [], news: [],
  };
  const fns = new Set<(e: CityEvent) => void>();
  const emit = (e: CityEvent) => { for (const f of fns) f(e); };
  const yes = (cost = 0): Check => ({ ok: true, cost, personal: 0 }), no = (reason: string): Check => ({ ok: false, reason, cost: 0, personal: 0 });
  const check = (c: Command, by: string): Check => {
    const p = s.players[by];
    if (c.t === 'join') return p ? no('Sudah ada') : yes();
    if (!p) return no('Bukan warga');
    if (['road', 'zone', 'tax', 'rename'].includes(c.t) && !p.leader) return no('Hanya pemimpin');
    if (c.t === 'road') { const cost = c.path.length * 10; return cost > s.treasury ? no('Kas kurang') : yes(cost); }
    if (c.t === 'vote' && !s.players[c.for]) return no('Calon tidak ada');
    if (c.t === 'project' && c.id === 'meledak') { s.treasury -= 999; throw new Error('uji: perintah gagal di tengah jalan'); }
    return yes();
  };
  const sim: FakeSim = {
    loads: 0,
    get state() { return s; },
    step(n = 1) {
      for (let i = 0; i < n; i++) {
        s.tick++; s.minutes += 5;
        s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
        // urutan perintah terhadap langkah ikut menentukan hasil
        s.treasury += (s.rng % 7) + s.taxes.rumah * s.grid.road.reduce((a, b) => a + b, 0) * 0.01;
      }
    },
    check,
    apply(c, by) {
      const r = check(c, by);
      if (!r.ok) return r;
      s.treasury -= r.cost;
      switch (c.t) {
        case 'join': s.players[c.id] = player(c.id, c.name, false); break;
        case 'leave': delete s.players[c.id]; break;
        case 'road': for (const [x, z] of c.path) s.grid.road[z * MAP + x] = c.kind; break;
        case 'tax': s.taxes[c.zone] = c.value; break;
        case 'rename': s.name = c.name; break;
        case 'career': s.players[by]!.career = c.id; s.treasury += s.rng % 13; break;
        case 'vote':
          s.votes[by] = c.for;
          if (Object.values(s.votes).filter((v) => v === c.for).length * 2 > Object.keys(s.players).length) for (const p of Object.values(s.players)) p.leader = p.id === c.for;
          break;
        default:
      }
      return r;
    },
    on(fn) { fns.add(fn); return () => { fns.delete(fn); }; },
    buildingAt: () => undefined, overlay: () => new Uint8Array(MAP * MAP), activity: () => 'rumah', people: () => [], requirements: () => null,
    serialize: () => structuredClone({ ...s, grid: { terrain: packBytes(s.grid.terrain), road: packBytes(s.grid.road), zone: packBytes(s.grid.zone) }, buildings: [], citizens: [] }) as CitySave,
    load(v) {
      const c = structuredClone(v), un = (t: string) => new Uint8Array(Buffer.from(t, 'base64'));
      s = { ...c, grid: { terrain: un(c.grid.terrain), road: un(c.grid.road), zone: un(c.grid.zone), rail: new Uint8Array(MAP * MAP) }, buildings: new Map(), citizens: new Map() };
      sim.loads++;
      emit({ type: 'load' });
    },
    hash() {
      let h = 2166136261;
      for (const ch of JSON.stringify(sim.serialize())) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
      return h >>> 0;
    },
  };
  return sim;
}

/* ------------------------------------------------------------------ alat bantu */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(what: string, fn: () => unknown, ms = 8000): Promise<void> {
  const end = Date.now() + ms;
  while (!fn()) { if (Date.now() > end) throw new Error(`Terlalu lama menunggu: ${what}`); await sleep(10); }
}
const rejects = async (p: Promise<unknown>): Promise<string> => p.then(() => 'tidak ditolak', (e: Error) => e.message);
const QUICK: Partial<RoomLimits> = { tickMs: 20, resyncMs: 50, pingMs: 200, timeScale: 40, createsPerMinute: 1000, missesPerMinute: 1000 };

const temps: string[] = [], servers: RunningServer[] = [], nets: CityNet[] = [], sockets: Socket[] = [];
function temp(): string { const d = mkdtempSync(join(tmpdir(), 'griya-net-')); temps.push(d); return d; }
async function serve(limits: Partial<RoomLimits> = {}, data = temp(), port = 0): Promise<RunningServer> {
  const s = await startServer({ host: '127.0.0.1', port, data, dist: join(data, 'dist'), createSim: () => fakeSim(), limits: { ...QUICK, ...limits } });
  servers.push(s);
  return s;
}
const wsUrl = (s: RunningServer) => `ws://127.0.0.1:${s.port}/ws`;
interface Client { sim: FakeSim; net: CityNet; refused: string[]; statuses: string[] }
function client(opt: NetOptions = {}, sim = fakeSim()): Client {
  const net = createCityNet(sim, { tab: null, device: null, retry: [30, 60, 120], pingMs: 100, ...opt });
  const c: Client = { sim, net, refused: [], statuses: [] };
  net.on((w, d) => { if (w === 'refused') c.refused.push(d ?? ''); if (w === 'status') c.statuses.push(net.status); });
  nets.push(net);
  return c;
}
const roomOf = (s: RunningServer, code: string) => s.rooms.rooms.get(code)!;
/** putuskan kabel dari sisi server tanpa penutupan yang sopan */
const cut = (s: RunningServer, c: Client) => {
  const link = roomOf(s, c.net.room!).peers.get(c.net.you!)!.link as unknown as { socket: Socket };
  link.socket.destroy();
};
const same = (s: RunningServer, ...cs: Client[]) => {
  const own = roomOf(s, cs[0]!.net.room!).sim;
  return cs.every((c) => c.sim.state.tick === own.state.tick && c.sim.hash() === own.hash());
};
/** hentikan waktu lalu tunggu semua pemain berada di keadaan yang sama persis */
async function settle(s: RunningServer, leader: Client, ...others: Client[]): Promise<void> {
  leader.net.setSpeed(0);
  await until('waktu berhenti', () => [leader, ...others].every((c) => c.net.speed === 0));
  await until('semua sama', () => same(s, leader, ...others));
}

afterEach(async () => {
  for (const n of nets.splice(0)) n.leave();
  for (const k of sockets.splice(0)) k.destroy();
  for (const s of servers.splice(0)) await s.close();
});
afterAll(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });

/* ------------------------------------------------------------------ bingkai */

const MASK = Buffer.from([1, 2, 3, 4]);
const frame = (op: number, body: string | Buffer, fin = true) => encodeFrame(op, Buffer.from(body as string), fin, MASK);
const parse = (data: Buffer, limit = 1 << 20) => { const p = new FrameParser(limit); p.push(data); return p.next(); };
const codeOf = (fn: () => unknown): number => { try { fn(); } catch (e) { if (e instanceof WsError) return e.code; throw e; } return 0; };

describe('bingkai WebSocket', () => {
  it('kunci jabat tangan sesuai contoh RFC 6455', () => {
    expect(acceptKey('dGhlIHNhbXBsZSBub25jZQ==')).toBe('s3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  });
  it('membaca contoh bermasker dari RFC', () => {
    expect(parse(Buffer.from([0x81, 0x85, 0x37, 0xfa, 0x21, 0x3d, 0x7f, 0x9f, 0x4d, 0x51, 0x58]))).toEqual({ kind: 'message', text: 'Hello' });
  });
  it.each([0, 1, 125, 126, 127, 65535, 65536, 200_001])('panjang %i utuh walau datang terpotong-potong', (n) => {
    const text = 'é'.repeat(n >> 1) + 'a'.repeat(n & 1), data = frame(OP.text, text), p = new FrameParser(1 << 20);
    let got: unknown = null;
    const size = n > 1000 ? 1009 : 1;
    for (let i = 0; i < data.length; i += size) { expect(got).toBeNull(); p.push(Buffer.from(data.subarray(i, i + size))); got = p.next(); }
    expect(got).toEqual({ kind: 'message', text });
    expect(p.held).toBe(0);
  });
  it('menyambung potongan dengan ping di sela, termasuk huruf yang terbelah', () => {
    const word = Buffer.from('ré'), p = new FrameParser(100);
    p.push(Buffer.concat([frame(OP.text, word.subarray(0, 2), false), frame(OP.ping, 'x'), frame(OP.cont, word.subarray(2))]));
    expect(p.next()).toMatchObject({ kind: 'ping' });
    expect(p.next()).toEqual({ kind: 'message', text: 'ré' });
    expect(p.next()).toBeNull();
  });
  it('menolak pelanggaran protokol dengan kode yang benar', () => {
    expect(codeOf(() => parse(encodeFrame(OP.text, Buffer.from('a'))))).toBe(1002);                       // tanpa masker
    expect(codeOf(() => parse(Buffer.from([0xc1, 0x80, 0, 0, 0, 0])))).toBe(1002);                         // bit cadangan
    expect(codeOf(() => parse(frame(OP.binary, 'a')))).toBe(1003);
    expect(codeOf(() => parse(frame(3, 'a')))).toBe(1002);
    expect(codeOf(() => parse(frame(OP.cont, 'a')))).toBe(1002);                                          // lanjutan tanpa awal
    expect(codeOf(() => parse(frame(OP.ping, 'a', false)))).toBe(1002);
    expect(codeOf(() => parse(frame(OP.ping, 'a'.repeat(126))))).toBe(1002);
    expect(codeOf(() => parse(frame(OP.text, Buffer.from([0xff, 0xfe]))))).toBe(1007);
    expect(codeOf(() => parse(frame(OP.close, Buffer.from([1]))))).toBe(1002);
    expect(codeOf(() => parse(frame(OP.close, Buffer.from([0x03, 0xed]))))).toBe(1002);                    // 1005 tidak boleh dikirim
    expect(codeOf(() => parse(Buffer.from([0x81, 0xfe, 0, 5])))).toBe(1002);                               // panjang tidak ringkas
    const two = new FrameParser(100);
    two.push(Buffer.concat([frame(OP.text, 'a', false), frame(OP.text, 'b')]));
    expect(codeOf(() => two.next())).toBe(1002);
  });
  it('menolak pesan terlalu besar sebelum isinya datang, juga lewat potongan', () => {
    expect(codeOf(() => parse(frame(OP.text, 'a'.repeat(101)).subarray(0, 4), 100))).toBe(1009);
    expect(codeOf(() => parse(Buffer.from([0x81, 0xff, 0, 0, 1, 0, 0, 0, 0, 0]), MAX_CREATE_BYTES))).toBe(1009);
    const p = new FrameParser(100);
    p.push(Buffer.concat([frame(OP.text, 'a'.repeat(60), false), frame(OP.cont, 'a'.repeat(60))]));
    expect(codeOf(() => p.next())).toBe(1009);
  });
});

/* ------------------------------------------------------------------ pesan */

describe('pemeriksaan pesan', () => {
  it('menerima semua jenis perintah sah dan membuang bidang asing', () => {
    const list: Command[] = [
      { t: 'road', kind: 1, path: [[1, 2], [1, 3]] }, { t: 'zone', zone: null, rect: { x0: 0, z0: 0, x1: 3, z1: 3 } }, { t: 'place', model: 'pasar', x: 1, z: 2, rot: 3 },
      { t: 'bulldoze', rect: { x0: 0, z0: 0, x1: 1, z1: 1 } }, { t: 'region', index: 24 }, { t: 'tax', zone: 'rumah', value: 9 }, { t: 'fund', service: 'polisi', value: 100 },
      { t: 'policy', id: 'a', on: true }, { t: 'project', id: 'a' }, { t: 'loan', amount: 1000 }, { t: 'repay', id: 1 }, { t: 'event', uid: 1, choice: 0 }, { t: 'claim', mission: 'm' },
      { t: 'rename', name: 'Sukamaju' }, { t: 'career', id: null }, { t: 'careerNew', career: { id: 'c1', name: 'Juru Kopi', field: 'kuliner', salary: 5, start: 8, end: 16, atHome: false } },
      { t: 'act', action: 'patroli' }, { t: 'act', action: 'patroli', building: 4 }, { t: 'buy', building: 1 }, { t: 'sell', building: 1 }, { t: 'vote', for: 'lokal' },
    ];
    for (const c of list) expect(parseCommand({ ...c, jahat: 1 })).toEqual({ ok: true, value: c });
  });
  it('menolak perintah rusak', () => {
    const list: unknown[] = [
      null, 5, [], {}, { t: 'x' }, { t: 'road', kind: 4, path: [[1, 1]] }, { t: 'road', kind: 1, path: [] }, { t: 'road', kind: 1, path: [[1, 80]] }, { t: 'road', kind: 1, path: [[1.5, 1]] },
      { t: 'road', kind: 1, path: Array.from({ length: 5000 }, () => [1, 1]) }, { t: 'place', model: '__proto__', x: 1, z: 1, rot: 0 }, { t: 'place', model: 'constructor', x: 1, z: 1, rot: 0 },
      { t: 'place', model: 'a', x: 1, z: 1, rot: 4 }, { t: 'zone', zone: 'kasino', rect: { x0: 0, z0: 0, x1: 1, z1: 1 } }, { t: 'zone', zone: 'rumah', rect: { x0: -1, z0: 0, x1: 1, z1: 1 } },
      { t: 'tax', zone: 'rumah', value: NaN }, { t: 'loan', amount: -5 }, { t: 'loan', amount: '5' }, { t: 'rename', name: ' \u200b ' },
      { t: 'join', id: 'a', name: 'b' }, { t: 'leave', id: 'lokal' }, { t: 'policy', id: 'a' }, { t: 'act', action: 'a', building: -1 },
    ];
    for (const c of list) expect(parseCommand(c).ok, JSON.stringify(c)).toBe(false);
  });
  it('membersihkan nama dan obrolan', () => {
    expect(cleanName('  Bu\n\tRatna\u202e\u0000 ')).toBe('Bu Ratna');
    expect(cleanName(42)).toBe('Warga');
    expect([...cleanName('🏠'.repeat(50))].length).toBe(24);
    expect(cleanText(`a${'\u0301'.repeat(50)}`, 40).length).toBeLessThan(6);
  });
  it('menolak pesan klien dan server yang rusak', () => {
    for (const t of ['', '{', '[]', 'null', '{"t":"create","name":"a","city":{}}', '{"t":"join","room":"../../x","name":"a"}', '{"t":"speed","speed":9}', '{"t":"hash","tick":-2,"hash":1}', '{"t":"ping"}']) {
      expect(parseClient(t).ok, t).toBe(false);
    }
    expect(parseClient(JSON.stringify({ t: 'chat', text: 'a'.repeat(70_000) }))).toMatchObject({ ok: false });
    expect(parseClient('{"t":"join","room":"bcd-fgh","name":"Ana","token":"palsu"}')).toEqual({ ok: true, value: { t: 'join', room: 'BCDFGH', name: 'Ana' } });
    for (const t of ['{"t":"step","tick":1,"cmds":[{}],"speed":1}', '{"t":"welcome"}', '{"t":"resync","city":1}', '{"t":"lain"}']) expect(parseServer(t).ok, t).toBe(false);
  });
  it('bentuk kota diperiksa', () => {
    const s = fakeSim().serialize();
    expect(looksLikeCity(s)).toBe(true);
    expect(looksLikeCity({ ...s, tick: 1.5 })).toBe(false);
    expect(looksLikeCity({ ...s, buildings: {} })).toBe(false);
    expect(looksLikeCity({ ...s, players: { a: { ...s.players.lokal } } })).toBe(false);
  });
  it('alamat server dirapikan', () => {
    expect(socketUrl('192.168.1.5:8080')).toBe('ws://192.168.1.5:8080/ws');
    expect(socketUrl('https://kota.example/')).toBe('wss://kota.example/ws');
    expect(socketUrl('ws://127.0.0.1:18090/ws')).toBe('ws://127.0.0.1:18090/ws');
    expect(socketUrl('', { protocol: 'https:', host: 'kota.example' })).toBe('wss://kota.example/ws');
    expect(() => socketUrl('ftp://a')).toThrow();
    expect(() => socketUrl('ws://a.example', { protocol: 'https:', host: 'b' })).toThrow(/wss/);
  });
});

/* ------------------------------------------------------------------ HTTP */

describe('berkas statis dan pintu masuk', () => {
  let s: RunningServer, dir: string;
  beforeAll(() => { dir = temp(); });
  const start = async () => {
    mkdirSync(join(dir, 'dist/app'), { recursive: true });
    writeFileSync(join(dir, 'rahasia.txt'), 'RAHASIA');
    writeFileSync(join(dir, 'dist/.env'), 'RAHASIA');
    writeFileSync(join(dir, 'dist/index.html'), '<!doctype html><title>Griya</title>');
    writeFileSync(join(dir, 'dist/app/index-BxjswXVH.js'), 'export const a = 1;\n'.repeat(500));
    writeFileSync(join(dir, 'dist/a.glb'), Buffer.alloc(5000, 7));
    s = await serve({}, dir);
  };
  /** node:http mengirim jalur apa adanya, tidak merapikan `..` seperti fetch */
  const get = (path: string, headers: Record<string, string> = {}, method = 'GET') => new Promise<{ status: number; headers: Record<string, string | undefined>; body: Buffer }>((done, fail) => {
    const q = request({ host: '127.0.0.1', port: s.port, path, headers, method, agent: false }, (r) => {
      const parts: Buffer[] = [];
      r.on('data', (c: Buffer) => parts.push(c));
      r.on('end', () => done({ status: r.statusCode!, headers: r.headers as Record<string, string>, body: Buffer.concat(parts) }));
    });
    q.on('error', fail);
    q.end();
  });
  const knock = (headers: Record<string, string>, path = '/ws') => new Promise<number>((done, fail) => {
    const q = request({ host: '127.0.0.1', port: s.port, path, agent: false, headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', ...headers } });
    q.on('response', (r) => { r.resume(); done(r.statusCode!); });
    q.on('upgrade', (r, k) => { sockets.push(k as Socket); done(r.statusCode!); });
    q.on('error', fail);
    q.end();
  });

  it('path traversal ditolak', async () => {
    await start();
    for (const p of ['/../rahasia.txt', '/%2e%2e/rahasia.txt', '/..%2frahasia.txt', '/..%5crahasia.txt', '/app/../../rahasia.txt', '/app/%2e%2e/%2e%2e/rahasia.txt', '//../rahasia.txt',
      '/.env', '/%00', '/%', '/C:/Windows/win.ini', '/a.glb::$DATA', '/a.glb.', '/app', '/nul', '/tidak-ada']) {
      const r = await get(p);
      expect(r.status, p).toBe(404);
      expect(r.body.toString(), p).not.toContain('RAHASIA');
    }
    const root = resolve(dir, 'dist');
    expect(safePath(root, '/../dist-lain/x')).toBeNull();
    expect(safePath(root, '/app/a.js?x=/../..')).toBe(join(root, 'app', 'a.js'));
  });
  it('MIME, cache, kompresi, dan header keamanan', async () => {
    await start();
    const page = await get('/');
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.headers['cache-control']).toBe('no-cache');
    expect(page.headers['x-content-type-options']).toBe('nosniff');
    expect(page.headers['content-security-policy']).toContain("default-src 'self'");
    const js = await get('/app/index-BxjswXVH.js', { 'Accept-Encoding': 'gzip' });
    expect(js.headers).toMatchObject({ 'content-encoding': 'gzip', vary: 'Accept-Encoding', 'cache-control': 'public, max-age=31536000, immutable' });
    expect(js.headers['content-type']).toContain('text/javascript');
    expect(gunzipSync(js.body).toString()).toContain('export const a');
    expect((await get('/app/index-BxjswXVH.js', { 'Accept-Encoding': 'gzip, br' })).headers['content-encoding']).toBe('br');
    expect((await get('/app/index-BxjswXVH.js', { 'Accept-Encoding': 'br;q=0' })).headers['content-encoding']).toBeUndefined();
    const glb = await get('/a.glb', { 'Accept-Encoding': 'gzip, br' });
    expect(glb.headers).toMatchObject({ 'content-type': 'model/gltf-binary', 'content-length': '5000' });
    expect(glb.body.length).toBe(5000);
    expect((await get('/a.glb', { 'If-None-Match': glb.headers.etag! })).status).toBe(304);
    const head = await get('/a.glb', {}, 'HEAD');
    expect([head.status, head.body.length]).toEqual([200, 0]);
    expect((await get('/', {}, 'POST')).status).toBe(405);
    expect(JSON.parse((await get('/healthz')).body.toString())).toMatchObject({ ok: true, rooms: 0, players: 0 });
  });
  it('Origin dan jabat tangan diperiksa', async () => {
    await start();
    const own = `http://127.0.0.1:${s.port}`;
    expect(await knock({ Origin: own })).toBe(101);
    expect(await knock({})).toBe(101);
    expect(await knock({ Origin: 'https://jahat.example' })).toBe(403);
    expect(await knock({ Origin: 'null' })).toBe(403);
    expect(await knock({ Origin: own, 'Sec-WebSocket-Version': '8' })).toBe(426);
    expect(await knock({ Origin: own, 'Sec-WebSocket-Key': 'pendek' })).toBe(400);
    expect(await knock({ Origin: own }, '/lain')).toBe(404);
    expect(originAllowed('https://kota.example', 'kota.example', [])).toBe(true);
    expect(originAllowed('https://kota.example', '127.0.0.1:8080', ['https://kota.example/'])).toBe(true);
    expect(originAllowed('http://localhost:5173', 'localhost:8080', [])).toBe(false);
  });
});

/* ------------------------------------------------------------------ soket mentah */

/** Klien mentah: menulis bingkai apa pun, mencatat pesan dan kode penutup dari server. */
async function raw(s: RunningServer): Promise<{ write(b: Buffer): void; got: Record<string, unknown>[]; closed: () => number | null }> {
  const socket = connect(s.port, '127.0.0.1'), got: Record<string, unknown>[] = [];
  sockets.push(socket);
  let data = Buffer.alloc(0), open = false, code: number | null = null;
  socket.on('error', () => undefined);
  socket.on('close', () => { code ??= 1006; });
  socket.on('data', (c) => {
    data = Buffer.concat([data, c as Buffer]);
    if (!open) { const i = data.indexOf('\r\n\r\n'); if (i < 0) return; open = true; data = data.subarray(i + 4); }
    while (data.length >= 2) {
      const short = data[1]! & 0x7f, ext = short === 126 ? 2 : short === 127 ? 8 : 0;
      if (data.length < 2 + ext) return;
      const n = ext === 2 ? data.readUInt16BE(2) : ext === 8 ? Number(data.readBigUInt64BE(2)) : short;
      if (data.length < 2 + ext + n) return;
      const body = data.subarray(2 + ext, 2 + ext + n), op = data[0]! & 0x0f;
      if (op === OP.text) got.push(JSON.parse(body.toString()) as Record<string, unknown>);
      if (op === OP.close) code ??= body.readUInt16BE(0);
      data = data.subarray(2 + ext + n);
    }
  });
  socket.write(`GET /ws HTTP/1.1\r\nHost: 127.0.0.1:${s.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`);
  await until('jabat tangan', () => open);
  return { write: (b) => { socket.write(b); }, got, closed: () => code };
}
const msg = (m: unknown) => frame(OP.text, JSON.stringify(m));

describe('klien nakal', () => {
  it('pesan rusak, biner, terlalu besar, dan perintah sebelum bergabung menutup sambungan', async () => {
    const s = await serve();
    const cases: [string, Buffer, number][] = [
      ['bukan JSON', frame(OP.text, '{{{'), 4001], ['biner', frame(OP.binary, 'a'), 1003], ['tanpa masker', encodeFrame(OP.text, Buffer.from('a')), 1002],
      ['13 MB', Buffer.from([0x81, 0xff, 0, 0, 0, 0, 0, 0xd0, 0, 0, 0, 0, 0, 0]), 1009], ['perintah dulu', msg({ t: 'cmd', cmd: { t: 'career', id: null } }), 4001],
      ['join besar', msg({ t: 'join', room: 'BCDFGH', name: 'a'.repeat(70_000) }), 4001], ['ruang tidak ada', msg({ t: 'join', room: 'BCDFGH', name: 'a' }), 4001],
      ['kota kosong', msg({ t: 'create', name: 'a', city: {} }), 4001],
    ];
    for (const [name, data, code] of cases) {
      const c = await raw(s);
      c.write(data);
      await until(name, () => c.closed() !== null);
      expect(c.closed(), name).toBe(code);
    }
    expect(s.rooms.rooms.size).toBe(0);
  });
  it('di dalam ruang: pesan rusak ditolak tanpa memutus, pesan > 64 KB dan banjir pesan diputus', async () => {
    const s = await serve({ burst: 30, perSecond: 1 });
    const enter = async () => { const c = await raw(s); c.write(msg({ t: 'create', name: 'Ana', city: fakeSim().serialize() })); await until('sambutan', () => c.got.some((m) => m.t === 'welcome')); return c; };
    const a = await enter();
    a.write(msg({ t: 'cmd', cmd: { t: 'road', kind: 9, path: [] } }));
    await until('ditolak', () => a.got.some((m) => m.t === 'refused'));
    a.write(msg({ t: 'cmd', cmd: { t: 'leave', id: 'lokal' } }));
    await until('leave ditolak', () => a.got.filter((m) => m.t === 'refused').length === 2);
    expect(a.closed()).toBeNull();
    a.write(frame(OP.text, 'a'.repeat(65 * 1024)));
    await until('terlalu besar', () => a.closed() !== null);
    expect(a.closed()).toBe(1009);
    const b = await enter();
    b.write(Buffer.concat(Array.from({ length: 400 }, () => msg({ t: 'cmd', cmd: { t: 'career', id: null } }))));
    await until('banjir', () => b.closed() !== null);
    expect(b.got.some((m) => m.t === 'refused' && /cepat/.test(String(m.reason)))).toBe(true);
    expect(b.closed()).toBe(4001);
  });
});

/* ------------------------------------------------------------------ bermain sungguhan */

describe('main bersama lewat server', () => {
  it('dua klien memberi perintah campuran dan berakhir di keadaan yang sama; kota sendiri kembali', async () => {
    const s = await serve(), a = client(), b = client({}, fakeSim('Kota Danu'));
    const before = b.sim.hash();
    const code = await a.net.create(wsUrl(s), 'Bu Ratna');
    expect(code).toMatch(/^[A-Z]{6}$/);
    expect(a.net.you).toBe('lokal');
    await b.net.join(wsUrl(s), ` ${code.toLowerCase()} `, 'Pak Danu');
    await until('dua pemain', () => a.net.players.length === 2 && b.net.players.length === 2);
    expect(b.net.players.map((p) => [p.name, p.leader])).toEqual([['Bu Ratna', true], ['Pak Danu', false]]);
    a.net.setSpeed(3);
    for (let i = 0; i < 40; i++) {
      if (i % 3 === 0) a.net.send({ t: 'road', kind: 1, path: [[i, 5], [i, 6]] });
      if (i % 5 === 0) a.net.send({ t: 'tax', zone: 'rumah', value: i % 25 });
      if (i % 4 === 0) b.net.send({ t: 'career', id: `kerja_${i}` });
      if (i === 10) a.net.send({ t: 'rename', name: 'Kota Bersama' });
      await sleep(25);
    }
    await until('lewat dua hari game', () => a.sim.state.tick > 600, 15_000);
    await settle(s, a, b);
    expect(a.sim.hash()).toBe(b.sim.hash());
    expect(b.sim.state.name).toBe('Kota Bersama');
    expect(b.sim.state.grid.road[5 * MAP + 39]).toBe(1);
    expect(Object.values(a.sim.state.players).find((p) => p.name === 'Pak Danu')?.career).toBe('kerja_36');
    // lewat aliran perintah saja: tidak ada muat ulang selain saat masuk
    expect([a.sim.loads, b.sim.loads]).toEqual([1, 1]);
    expect([a.refused, b.refused]).toEqual([[], []]);
    b.net.leave();
    expect(b.sim.hash()).toBe(before);
    expect([b.net.status, b.net.room, b.net.you, b.net.players]).toEqual(['offline', null, null, []]);
    await until('tinggal satu', () => a.net.players.length === 1);
    expect(a.net.status).toBe('online');
  }, 30_000);

  it('bukan pemimpin tidak bisa mengatur kota atau waktu, dan selalu diberi tahu', async () => {
    const s = await serve(), a = client(), b = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Ana');
    expect(b.net.players.map((p) => p.name)).toEqual(['Ana', 'Ana 2']);
    b.net.send({ t: 'tax', zone: 'rumah', value: 20 });
    await until('pajak ditolak', () => b.refused.includes('Hanya pemimpin'));
    b.net.setSpeed(3);
    expect(b.refused.at(-1)).toMatch(/pemimpin/);
    // lewati penjagaan klien: server tetap menolak
    b.sim.state.players[b.net.you!]!.leader = true;
    b.net.setSpeed(3);
    await until('kecepatan ditolak server', () => b.refused.length === 3);
    expect([roomOf(s, code).speed, a.net.speed]).toEqual([1, 1]);
    b.net.send({ t: 'join', id: 'x', name: 'x' });
    expect(b.refused.at(-1)).toMatch(/server/);
    a.net.setSpeed(2);
    await until('kecepatan sampai', () => b.net.speed === 2);
    b.net.say('  Halo\u0000 <b>semua</b> ');
    await until('obrolan', () => a.net.chat.length === 1);
    expect(a.net.chat[0]).toMatchObject({ by: 'Ana 2', text: 'Halo <b>semua</b>' });
    a.net.leave();
    a.net.send({ t: 'career', id: null });
    expect(a.refused.at(-1)).toMatch(/tidak dikirim/);
  });

  it('tersambung ulang otomatis dengan identitas yang sama', async () => {
    const s = await serve(), a = client(), b = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    b.net.send({ t: 'career', id: 'guru' });
    await until('karier', () => b.sim.state.players[b.net.you!]?.career === 'guru');
    const you = b.net.you;
    cut(s, b);
    await until('terputus', () => b.net.status === 'connecting');
    expect(b.net.room).toBe(code);
    b.net.send({ t: 'career', id: 'hilang' });
    expect(b.refused.at(-1)).toMatch(/tidak dikirim/);
    a.net.send({ t: 'rename', name: 'Saat Budi Pergi' });
    await until('kembali', () => b.net.status === 'online');
    expect(b.net.you).toBe(you);
    await until('dua pemain', () => a.net.players.length === 2);
    await settle(s, a, b);
    expect(b.sim.state.name).toBe('Saat Budi Pergi');
    expect(Object.keys(b.sim.state.players)).toHaveLength(2);
    expect(b.sim.state.players[you!]!.career).toBe('guru');
  });

  it('token perangkat memulihkan identitas; token yang sama di tempat lain menggantikan yang lama', async () => {
    const box = new Map<string, string>();
    const store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } };
    const s = await serve(), a = client(), b = client({ device: store }), c = client({ device: store });
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    const you = b.net.you;
    // tab kedua di perangkat yang sama adalah pemain baru selama tab pertama masih bermain
    await c.net.join(wsUrl(s), code, 'Citra');
    expect(c.net.you).not.toBe(you);
    c.net.leave();
    b.net.leave();
    const d = client({ device: store });
    await d.net.join(wsUrl(s), code, 'Budi');
    expect(d.net.you).toBe(you);
    const tabs = new Map(box), copy = { ...store, getItem: (k: string) => (JSON.parse(tabs.get(k) ?? '{}') as { token?: string }).token ?? null };
    const e = client({ tab: copy });
    await e.net.join(wsUrl(s), code, 'Budi');
    expect(e.net.you).toBe(you);
    await until('yang lama keluar', () => d.net.status === 'offline');
    expect(d.refused.at(-1)).toMatch(/tab atau perangkat lain/);
  });

  it('klien yang menyimpang disamakan lagi lewat tanda periksa', async () => {
    const s = await serve(), a = client(), b = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    b.sim.state.treasury += 12345;
    a.net.setSpeed(3);
    await until('resync', () => b.sim.loads === 2, 15_000);
    await settle(s, a, b);
    expect(a.sim.loads).toBe(1);
  }, 30_000);

  it('perintah yang gagal di tengah jalan tidak membuat kota berbeda', async () => {
    const s = await serve(), a = client(), b = client(), error = console.error;
    console.error = () => undefined;
    try {
      const code = await a.net.create(wsUrl(s), 'Ana');
      await b.net.join(wsUrl(s), code, 'Budi');
      b.net.send({ t: 'project', id: 'meledak' });
      await until('diberi tahu', () => b.refused.length === 1);
      await settle(s, a, b);
      expect(b.net.status).toBe('online');
    } finally { console.error = error; }
  });

  it('jabatan pindah ke reputasi tertinggi setelah tenggang, tidak pindah bila pemimpin kembali', async () => {
    const s = await serve({ graceMs: 400 }), a = client(), b = client(), c = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    await c.net.join(wsUrl(s), code, 'Citra');
    cut(s, a);
    await until('pemimpin kembali', () => a.net.status === 'online' && a.statuses.length > 2);
    await sleep(600);
    expect(a.sim.state.players.lokal!.leader).toBe(true);
    for (const x of [roomOf(s, code).sim, a.sim, b.sim, c.sim]) x.state.players[c.net.you!]!.reputation = 80;
    a.net.leave();
    await sleep(150);
    expect(b.net.players.some((p) => p.leader)).toBe(false);
    await until('Citra memimpin', () => b.net.players.some((p) => p.leader && p.name === 'Citra'));
    expect(Object.values(b.sim.state.players).filter((p) => p.leader).map((p) => p.name)).toEqual(['Citra']);
    expect(b.net.chat.at(-1)?.text).toMatch(/Citra sekarang memimpin/);
    await settle(s, c, b);
  });

  it('ruang tersimpan, dimuat server baru, dan dihapus dari memori saat kosong', async () => {
    const data = temp(), s = await serve({ emptyMs: 100 }, data), a = client(), b = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    a.net.send({ t: 'rename', name: 'Kota Abadi' });
    await until('nama', () => b.sim.state.name === 'Kota Abadi');
    a.net.leave(); b.net.leave();
    await until('keluar dari memori', () => s.rooms.rooms.size === 0);
    expect(readdirSync(data).filter((n) => n.endsWith('.tmp'))).toEqual([]);
    const file = JSON.parse(readFileSync(join(data, `${code}.json`), 'utf8')) as { city: CitySave; tokens: Record<string, string> };
    expect(file.city.name).toBe('Kota Abadi');
    expect(Object.values(file.tokens).every((t) => /^[0-9a-f]{64}$/.test(t))).toBe(true);
    await s.close();
    const s2 = await serve({ graceMs: 100 }, data), c = client(), d = client();
    // dua orang masuk bersamaan ke ruang yang belum dimuat: satu ruang, bukan dua
    await Promise.all([c.net.join(wsUrl(s2), code, 'Citra'), d.net.join(wsUrl(s2), code, 'Dewi')]);
    expect(s2.rooms.rooms.size).toBe(1);
    expect(c.sim.state.name).toBe('Kota Abadi');
    await until('ada pemimpin baru', () => c.net.players.some((p) => p.leader) && d.net.players.some((p) => p.leader));
    writeFileSync(join(data, 'BCDFGH.json'), '{rusak');
    expect(await rejects(client().net.join(wsUrl(s2), 'BCDFGH', 'E'))).toMatch(/rusak/);
  });

  it('server dimulai ulang: pemain kembali sendiri ke ruang yang sama', async () => {
    const data = temp(), s = await serve({}, data), a = client();
    const code = await a.net.create(wsUrl(s), 'Ana'), port = s.port;
    a.net.send({ t: 'rename', name: 'Tetap Ada' });
    await until('nama', () => a.sim.state.name === 'Tetap Ada');
    await s.close();
    await until('terputus', () => a.net.status === 'connecting');
    await serve({}, data, port);
    await until('kembali', () => a.net.status === 'online');
    expect([a.net.room, a.net.you, a.sim.state.name, a.sim.state.players.lokal!.leader]).toEqual([code, 'lokal', 'Tetap Ada', true]);
  });

  it('penebak kode terhalang, pemain yang menyambung ulang tidak', async () => {
    const s = await serve({ missesPerMinute: 3 }), a = client(), b = client(), c = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    for (let i = 0; i < 3; i++) expect(await rejects(c.net.join(wsUrl(s), 'BCDFGH', 'Citra'))).toMatch(/tidak ditemukan/);
    expect(await rejects(c.net.join(wsUrl(s), code, 'Citra'))).toMatch(/kode salah/);
    cut(s, b);
    await until('terputus', () => b.net.status === 'connecting');
    await until('kembali', () => b.net.status === 'online');
  });

  it('batas pemain dan ruang; kegagalan mengembalikan ke luring', async () => {
    const s = await serve({ players: 2, rooms: 1 }), a = client(), b = client(), c = client();
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    const mine = c.sim.hash();
    expect(await rejects(c.net.join(wsUrl(s), code, 'Citra'))).toMatch(/penuh/);
    expect(await rejects(c.net.create(wsUrl(s), 'Citra'))).toMatch(/penuh/);
    expect(await rejects(c.net.join(wsUrl(s), 'BCDFGH', 'Citra'))).toMatch(/tidak ditemukan/);
    expect(await rejects(c.net.join(wsUrl(s), 'x', 'Citra'))).toMatch(/5 atau 6 huruf/);
    expect(await rejects(c.net.join('ws://127.0.0.1:1/ws', code, 'Citra'))).toMatch(/Tidak bisa terhubung/);
    expect([c.net.status, c.sim.loads, c.sim.hash()]).toEqual(['offline', 0, mine]);
    expect(await rejects(a.net.create(wsUrl(s), 'Ana'))).toMatch(/Keluar dari ruang/);
  });
});

/* ------------------------------------------------------------------ dengan simulasi kota yang asli */

const found = import.meta.glob<Record<string, unknown>>(['../src/city/sim.ts', '../src/city/citysave.ts']);
const hasSim = '../src/city/sim.ts' in found;
describe.skipIf(!hasSim)('simulasi kota asli', () => {
  it('dua klien tetap sama setelah perintah campuran, masuk di tengah jalan, dan lebih dari sehari', async () => {
    const make = (await found['../src/city/sim.ts']!()).createCitySim as (o: { seed: number; name?: string }) => CitySim;
    const count = (sim: CitySim) => { const f = sim as FakeSim; let n = 0; sim.on((e) => { if (e.type === 'load') n++; }); Object.defineProperty(f, 'loads', { get: () => n }); return f; };
    const s = await startServer({ host: '127.0.0.1', port: 0, data: temp(), limits: { ...QUICK, tickMs: 50 } });
    servers.push(s);
    const a = client({}, count(make({ seed: 5, name: 'Asli' }))), b = client({}, count(make({ seed: 9 }))), c = client({}, count(make({ seed: 11 })));
    a.sim.step(100);
    const code = await a.net.create(wsUrl(s), 'Ana');
    await b.net.join(wsUrl(s), code, 'Budi');
    a.net.setSpeed(3);
    // jalan mendatar di sekitar kampung, zona di sampingnya, lalu pekerjaan dan suara
    for (let k = 0; k < 12; k++) {
      const z = 45 + (k % 4) * 3, path = Array.from({ length: 8 }, (_, i): [number, number] => [34 + i, z]);
      a.net.send({ t: 'road', kind: 1, path });
      a.net.send({ t: 'zone', zone: ZONES[k % ZONES.length]!, rect: { x0: 34, z0: z + 1, x1: 41, z1: z + 1 } });
      a.net.send({ t: 'tax', zone: ZONES[k % ZONES.length]!, value: k });
      a.net.send({ t: 'fund', service: SERVICES[k % SERVICES.length]!, value: 100 + k });
      b.net.send({ t: 'career', id: k % 2 ? null : 'guru' });
      if (k === 8) await c.net.join(wsUrl(s), code, 'Citra');
      await sleep(150);
    }
    await until('lebih dari dua hari', () => a.sim.state.tick > 100 + 2 * 288, 40_000);
    await settle(s, a, b, c);
    expect(a.sim.hash()).toBe(b.sim.hash());
    // hanya dimuat saat masuk: simulasi asli tidak pernah menyimpang
    expect([a.sim.loads, b.sim.loads, c.sim.loads]).toEqual([1, 1, 1]);
  }, 90_000);
});
