/**
 * Protokol main bersama: batas, pembersihan teks, dan pemeriksaan ketat setiap pesan.
 * Dipakai klien (src/net/client.ts) dan server (server/*). Tidak menyentuh DOM maupun Node.
 *
 * Aturan yang tidak tampak dari tipe:
 *  - `refused` = jawaban atas tepat satu perintah (`cmd`). `error` = pemberitahuan lain; bila server lalu menutup sambungan, itu akhir.
 *  - Tanda periksa dihitung setiap `tick` kelipatan HASH_EVERY, tepat setelah langkah itu dan sebelum perintah berikutnya.
 *  - `{t:'hash', tick: RESYNC_TICK}` = klien meminta keadaan penuh.
 */
import { FIELDS, MAP, REGIONS, SERVICES, ZONES, inMap } from '../city/types';
import type { CitySave, ClientMsg, Command, OnlinePlayer, Rect, ServerMsg } from '../city/types';

export type Speed = 0 | 1 | 2 | 3;
/** menit game per detik nyata untuk tiap kecepatan */
export const SPEED_MINUTES: readonly number[] = [0, 1, 5, 15];
/** langkah antar tanda periksa (satu hari game) */
export const HASH_EVERY = 288;
export const RESYNC_TICK = -1;

export const MAX_PLAYERS = 16, MAX_ROOMS = 50;
export const MAX_CREATE_BYTES = 12 * 1024 * 1024, MAX_MSG_BYTES = 64 * 1024;
export const NAME_MAX = 24, CHAT_MAX = 240, CITY_NAME_MAX = 40, CHAT_KEEP = 100;
export const WS_PATH = '/ws';

/** Kode penutupan WebSocket khusus: klien tidak menyambung ulang setelah salah satu dari ini. */
export const CLOSE = { bye: 4000, refused: 4001, replaced: 4002 } as const;

/** Huruf besar tanpa vokal dan tanpa huruf yang mudah tertukar, supaya mudah dibacakan dan tidak membentuk kata. */
export const ROOM_LETTERS = 'BCDFGHJKMNPQRSTVWXYZ';
const ROOM_RE = /^[A-Z]{5,6}$/;

export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };
const good = <T>(value: T): Parsed<T> => ({ ok: true, value });
const bad = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

/* ------------------------------------------------------------------ teks */

/** Buang karakter kendali, pembalik arah tulisan, dan karakter tak terlihat; rapikan spasi; potong per huruf utuh. */
export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  const text = raw.slice(0, max * 8).normalize('NFC')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ')
    .replace(/[\p{Cf}\p{Co}\p{Cs}\p{Cn}]/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .trim();
  return [...text].slice(0, max).join('').trim();
}
export const cleanName = (raw: unknown): string => cleanText(raw, NAME_MAX) || 'Warga';
export const cleanChat = (raw: unknown): string => cleanText(raw, CHAT_MAX);
export function cleanRoom(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 20) return null;
  const code = raw.replace(/[\s-]/g, '').toUpperCase();
  return ROOM_RE.test(code) ? code : null;
}

/* ------------------------------------------------------------------ bagian kecil */

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const MAX_ID = Number.MAX_SAFE_INTEGER;
/** Id katalog, pemain, dan sejenisnya. Nama bawaan Object ditolak supaya aman dipakai sebagai kunci. */
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w.:-]{1,64}$/.test(v) && !(v in Object.prototype);
const isSpeed = (v: unknown): v is Speed => int(v, 0, 3);
const isToken = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

function parseRect(v: unknown): Rect | null {
  if (!isObj(v)) return null;
  const { x0, z0, x1, z1 } = v;
  return int(x0, 0, MAP - 1) && int(z0, 0, MAP - 1) && int(x1, 0, MAP - 1) && int(z1, 0, MAP - 1) ? { x0, z0, x1, z1 } : null;
}

function parsePath(v: unknown): [number, number][] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > MAP * 8) return null;
  const out: [number, number][] = [];
  for (const p of v as unknown[]) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    const [x, z] = p as unknown[];
    if (typeof x !== 'number' || typeof z !== 'number' || !Number.isInteger(x) || !Number.isInteger(z) || !inMap(x, z)) return null;
    out.push([x, z]);
  }
  return out;
}

/** Perintah dibangun ulang dari bidang yang dikenal saja. Aturan permainan tetap diperiksa `sim.check`. */
export function parseCommand(v: unknown): Parsed<Command> {
  if (!isObj(v)) return bad('Perintah tidak dikenali');
  const no = bad('Isi perintah tidak sah');
  switch (v.t) {
    case 'road': {
      const path = parsePath(v.path);
      return path && int(v.kind, 1, 3) ? good({ t: 'road', kind: v.kind as 1 | 2 | 3, path }) : no;
    }
    case 'rail': {
      const path = parsePath(v.path);
      return path && int(v.kind, 1, 2) ? good({ t: 'rail', kind: v.kind as 1 | 2, path }) : no;
    }
    case 'halte': {
      const path = parsePath(v.path);
      return path && typeof v.on === 'boolean' ? good({ t: 'halte', path, on: v.on }) : no;
    }
    case 'zone': {
      const rect = parseRect(v.rect);
      if (!rect || !(v.zone === null || oneOf(ZONES, v.zone))) return no;
      return good({ t: 'zone', zone: v.zone, rect });
    }
    case 'place':
      return isId(v.model) && int(v.x, 0, MAP - 1) && int(v.z, 0, MAP - 1) && int(v.rot, 0, 3)
        ? good({ t: 'place', model: v.model, x: v.x, z: v.z, rot: v.rot as 0 | 1 | 2 | 3 }) : no;
    case 'bulldoze': {
      const rect = parseRect(v.rect);
      return rect ? good({ t: 'bulldoze', rect }) : no;
    }
    case 'region': return int(v.index, 0, REGIONS * REGIONS - 1) ? good({ t: 'region', index: v.index }) : no;
    case 'tax': return oneOf(ZONES, v.zone) && num(v.value, 0, 100) ? good({ t: 'tax', zone: v.zone, value: v.value }) : no;
    case 'fund': return oneOf(SERVICES, v.service) && num(v.value, 0, 1000) ? good({ t: 'fund', service: v.service, value: v.value }) : no;
    case 'policy': return isId(v.id) && typeof v.on === 'boolean' ? good({ t: 'policy', id: v.id, on: v.on }) : no;
    case 'project': return isId(v.id) ? good({ t: 'project', id: v.id }) : no;
    case 'loan': return num(v.amount, 0, 1e15) ? good({ t: 'loan', amount: v.amount }) : no;
    case 'repay': return int(v.id, 0, MAX_ID) ? good({ t: 'repay', id: v.id }) : no;
    case 'event': return int(v.uid, 0, MAX_ID) && int(v.choice, 0, 50) ? good({ t: 'event', uid: v.uid, choice: v.choice }) : no;
    case 'claim': return isId(v.mission) ? good({ t: 'claim', mission: v.mission }) : no;
    case 'rename': {
      const name = cleanText(v.name, CITY_NAME_MAX);
      return name ? good({ t: 'rename', name }) : no;
    }
    case 'join': case 'leave': return bad('Perintah ini hanya boleh dibuat server');
    case 'career': return v.id === null || isId(v.id) ? good({ t: 'career', id: v.id }) : no;
    case 'careerNew': {
      const c = v.career;
      if (!isObj(c)) return no;
      const name = cleanText(c.name, 40);
      return isId(c.id) && name && oneOf(FIELDS, c.field) && num(c.salary, 0, 1e12) && num(c.start, 0, 24) && num(c.end, 0, 24) && typeof c.atHome === 'boolean'
        ? good({ t: 'careerNew', career: { id: c.id, name, field: c.field, salary: c.salary, start: c.start, end: c.end, atHome: c.atHome } }) : no;
    }
    case 'act':
      if (!isId(v.action) || !(v.building === undefined || int(v.building, 0, MAX_ID))) return no;
      return good(v.building === undefined ? { t: 'act', action: v.action } : { t: 'act', action: v.action, building: v.building });
    case 'buy': return int(v.building, 0, MAX_ID) ? good({ t: 'buy', building: v.building }) : no;
    case 'sell': return int(v.building, 0, MAX_ID) ? good({ t: 'sell', building: v.building }) : no;
    case 'vote': return isId(v.for) ? good({ t: 'vote', for: v.for }) : no;
    default: return bad('Perintah tidak dikenali');
  }
}

/** Pemeriksaan bentuk kasar sebuah simpanan kota. Isi lengkapnya diperiksa `parseCity` di src/city/citysave.ts. */
export function looksLikeCity(v: unknown): v is CitySave {
  if (!isObj(v) || v.schema !== 1 || typeof v.name !== 'string') return false;
  const ints = [v.seed, v.rng, v.nextId, v.tick].every((n) => typeof n === 'number' && Number.isInteger(n));
  if (!ints || !num(v.minutes, 0, 1e12) || (v.tick as number) < 0 || !num(v.treasury, -1e18, 1e18) || !int(v.era, 0, 4)) return false;
  if (!isObj(v.grid) || ![v.grid.terrain, v.grid.road, v.grid.zone].every((g) => typeof g === 'string') || !(v.grid.rail === undefined || typeof v.grid.rail === 'string')) return false;
  if (!Array.isArray(v.regions) || v.regions.length !== REGIONS * REGIONS) return false;
  if (![v.buildings, v.citizens, v.policies, v.projects, v.finished, v.loans, v.events, v.missions, v.custom, v.budget, v.history, v.news].every(Array.isArray)) return false;
  if (![v.taxes, v.funding, v.votes, v.stats, v.players].every(isObj)) return false;
  return Object.entries(v.players as Obj).every(([id, p]) => isId(id) && isObj(p) && p.id === id && typeof p.name === 'string'
    && typeof p.leader === 'boolean' && typeof p.reputation === 'number' && Array.isArray(p.businesses));
}

/* ------------------------------------------------------------------ pesan utuh */

function decode(text: string): unknown {
  try { return JSON.parse(text) as unknown; } catch { return undefined; }
}

/** Pesan klien -> server. `city` baru diperiksa bentuk kasarnya. */
export function parseClient(text: string): Parsed<ClientMsg> {
  const v = decode(text);
  if (!isObj(v)) return bad('Pesan rusak');
  if (v.t !== 'create' && text.length > MAX_MSG_BYTES) return bad('Pesan terlalu besar');
  switch (v.t) {
    case 'create':
      return looksLikeCity(v.city) ? good({ t: 'create', name: cleanName(v.name), city: v.city }) : bad('Data kota tidak sah');
    case 'join': {
      const room = cleanRoom(v.room);
      if (!room) return bad('Kode ruang harus 5 atau 6 huruf');
      return good(isToken(v.token) ? { t: 'join', room, name: cleanName(v.name), token: v.token } : { t: 'join', room, name: cleanName(v.name) });
    }
    case 'cmd': {
      const cmd = parseCommand(v.cmd);
      return cmd.ok ? good({ t: 'cmd', cmd: cmd.value }) : cmd;
    }
    case 'speed': return isSpeed(v.speed) ? good({ t: 'speed', speed: v.speed }) : bad('Kecepatan tidak sah');
    case 'chat': return typeof v.text === 'string' ? good({ t: 'chat', text: cleanChat(v.text) }) : bad('Obrolan tidak sah');
    case 'hash': return int(v.tick, RESYNC_TICK, MAX_ID) && int(v.hash, -(2 ** 31), 2 ** 32 - 1) ? good({ t: 'hash', tick: v.tick, hash: v.hash }) : bad('Tanda periksa tidak sah');
    case 'ping': return num(v.at, 0, Number.MAX_VALUE) ? good({ t: 'ping', at: v.at }) : bad('Ping tidak sah');
    case 'leave': return good({ t: 'leave' });
    default: return bad('Jenis pesan tidak dikenali');
  }
}

function parsePlayers(v: unknown): OnlinePlayer[] | null {
  if (!Array.isArray(v) || v.length > 1000) return null;
  const out: OnlinePlayer[] = [];
  for (const p of v as unknown[]) {
    if (!isObj(p) || !isId(p.id) || typeof p.leader !== 'boolean' || !(p.career === null || isId(p.career)) || !num(p.ping, 0, 1e9)) return null;
    out.push({ id: p.id, name: cleanName(p.name), leader: p.leader, career: p.career, ping: p.ping });
  }
  return out;
}

/** Pesan server -> klien. Klien bisa diarahkan ke server mana pun, jadi isinya juga diperiksa. */
export function parseServer(text: string): Parsed<ServerMsg> {
  const v = decode(text);
  if (!isObj(v)) return bad('Pesan rusak');
  switch (v.t) {
    case 'welcome': {
      const room = cleanRoom(v.room), players = parsePlayers(v.players);
      return isId(v.you) && isToken(v.token) && room && players && isSpeed(v.speed) && looksLikeCity(v.city)
        ? good({ t: 'welcome', you: v.you, token: v.token, room, city: v.city, speed: v.speed, players }) : bad('Sambutan server tidak sah');
    }
    case 'step': {
      if (!int(v.tick, 0, MAX_ID) || !isSpeed(v.speed) || !Array.isArray(v.cmds)) return bad('Langkah tidak sah');
      const cmds: { by: string; cmd: Command }[] = [];
      for (const c of v.cmds as unknown[]) {
        if (!isObj(c) || !isId(c.by) || !isObj(c.cmd)) return bad('Langkah tidak sah');
        const raw = c.cmd;
        if (raw.t === 'join' && isId(raw.id)) cmds.push({ by: c.by, cmd: { t: 'join', id: raw.id, name: cleanName(raw.name) } });
        else if (raw.t === 'leave' && isId(raw.id)) cmds.push({ by: c.by, cmd: { t: 'leave', id: raw.id } });
        else {
          const cmd = parseCommand(raw);
          if (!cmd.ok) return cmd;
          cmds.push({ by: c.by, cmd: cmd.value });
        }
      }
      return good({ t: 'step', tick: v.tick, cmds, speed: v.speed });
    }
    case 'players': {
      const players = parsePlayers(v.players);
      return players ? good({ t: 'players', players }) : bad('Daftar pemain tidak sah');
    }
    case 'chat': return num(v.at, 0, Number.MAX_VALUE) ? good({ t: 'chat', by: cleanName(v.by), text: cleanChat(v.text), at: v.at }) : bad('Obrolan tidak sah');
    case 'resync': return looksLikeCity(v.city) ? good({ t: 'resync', city: v.city }) : bad('Keadaan kota tidak sah');
    case 'refused': case 'error': return good({ t: v.t, reason: cleanText(v.reason, 300) || 'Ditolak server' });
    case 'pong': return num(v.at, 0, Number.MAX_VALUE) ? good({ t: 'pong', at: v.at }) : bad('Pong tidak sah');
    default: return bad('Jenis pesan tidak dikenali');
  }
}
