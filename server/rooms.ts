/**
 * Ruang main bersama. Server menjalankan simulasi kota yang berwenang, memeriksa setiap perintah,
 * lalu menyiarkan aliran perintah + nomor langkah. Tidak tahu apa pun soal HTTP; sambungan masuk lewat `Link`.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { CITY_STEP, type CitySave, type CitySim, type Command, type OnlinePlayer, type ServerMsg } from '../src/city/types';
import type { Id } from '../src/contracts';
import {
  CLOSE, HASH_EVERY, MAX_CREATE_BYTES, MAX_MSG_BYTES, MAX_PLAYERS, MAX_ROOMS, RESYNC_TICK, ROOM_LETTERS, SPEED_MINUTES,
  cleanRoom, isObj, looksLikeCity, parseClient, type Speed,
} from '../src/net/protocol';

/** Sambungan satu pemain; WsConn memenuhinya. */
export interface Link {
  readonly ip: string; readonly open: boolean; readonly rtt: number;
  onMessage: (text: string) => void; onClose: (code: number, reason: string) => void;
  send(text: string): boolean; close(code?: number, reason?: string): void; setLimit(n: number): void;
}
export interface RoomDeps {
  createSim(): CitySim;
  /** pemeriksaan lengkap simpanan kota; melempar atau mengembalikan null bila tidak sah */
  parseCity?(raw: unknown): CitySave | null;
  /** folder simpanan ruang */
  dir: string;
  log?(text: string): void;
}
export interface RoomLimits {
  tickMs: number; graceMs: number; emptyMs: number; saveMs: number; helloMs: number; resyncMs: number; pingMs: number;
  rooms: number; stored: number; players: number;
  /** jatah pesan per sambungan */
  burst: number; perSecond: number;
  /** pembuatan ruang dan salah kode per alamat per menit */
  createsPerMinute: number; missesPerMinute: number;
  /** pengali laju waktu; hanya untuk tes */
  timeScale: number;
}
export const LIMITS: RoomLimits = {
  tickMs: 200, graceMs: 60_000, emptyMs: 5 * 60_000, saveMs: 60_000, helloMs: 90_000, resyncMs: 5000, pingMs: 5000,
  rooms: MAX_ROOMS, stored: 500, players: MAX_PLAYERS, burst: 60, perSecond: 20, createsPerMinute: 10, missesPerMinute: 20, timeScale: 1,
};
const QUEUE_MAX = 400, CHAT_HISTORY = 20, KNOWN_MAX = 64, STRIKES = 200;
/** nama pengirim pesan dari server */
export const SYSTEM_NAME = 'Kota';

interface Peer { id: Id; link: Link; resyncAt: number; wantResync: boolean }
interface Room {
  code: string; sim: CitySim; speed: Speed; announced: Speed;
  peers: Map<Id, Peer>;
  /** id pemain -> sha256 token */
  tokens: Map<Id, string>;
  queue: { by: Id; cmd: Command }[];
  minutes: number;                                  // menit game yang belum dijalankan
  hashes: Map<number, number>;
  rev: number; savedRev: number; savedAt: number; saving: Promise<boolean>;
  snapshot: { rev: number; text: string } | null;
  chat: string[];
  leaderGone: number | null; emptyAt: number | null;
  roster: string; pingAt: number;
}

const digest = (token: string): string => createHash('sha256').update(token).digest('hex');
const pack = (m: ServerMsg): string => JSON.stringify(m);

/** Penghitung per alamat dalam jendela satu menit. */
class Counter {
  private seen = new Map<string, number>();
  private from = 0;
  hit(key: string, max: number, now: number): boolean {
    if (now - this.from > 60_000) { this.seen.clear(); this.from = now; }
    const n = (this.seen.get(key) ?? 0) + 1;
    this.seen.set(key, n);
    return n <= max;
  }
  full(key: string, max: number, now: number): boolean { return now - this.from <= 60_000 && (this.seen.get(key) ?? 0) >= max; }
}

export class RoomError extends Error {}

export class RoomManager {
  readonly rooms = new Map<string, Room>();
  private deps: RoomDeps;
  private lim: RoomLimits;
  private loading = new Map<string, Promise<Room | null>>();
  private creates = new Counter();
  private misses = new Counter();
  private last = Date.now();
  private timer: NodeJS.Timeout;
  private closed = false;

  constructor(deps: RoomDeps, limits: Partial<RoomLimits> = {}) {
    this.deps = deps;
    this.lim = { ...LIMITS, ...limits };
    this.timer = setInterval(() => this.tick(), this.lim.tickMs);
  }

  get playerCount(): number { let n = 0; for (const r of this.rooms.values()) n += r.peers.size; return n; }
  private log(text: string): void { this.deps.log?.(text); }

  /* ---------------------------------------------------------------- sambungan */

  attach(link: Link): void {
    let room: Room | null = null, peer: Peer | null = null, busy = false, strikes = 0;
    let tokens = this.lim.burst, at = Date.now();
    const hello = setTimeout(() => fail('Terlalu lama tidak bergabung'), this.lim.helloMs);
    hello.unref();
    const fail = (reason: string) => { link.send(pack({ t: 'error', reason })); link.close(CLOSE.refused, reason); };
    link.setLimit(MAX_CREATE_BYTES);

    link.onClose = () => { clearTimeout(hello); if (room && peer) this.drop(room, peer); };
    link.onMessage = (text) => {
      const now = Date.now();
      tokens = Math.min(this.lim.burst, tokens + ((now - at) / 1000) * this.lim.perSecond);
      at = now;
      if (tokens < 1) {
        // Ditolak tanpa diurai, tetapi pengirim perintah tetap diberi tahu.
        if (++strikes > STRIKES) return fail('Terlalu banyak pesan');
        link.send(pack({ t: text.startsWith('{"t":"cmd"') ? 'refused' : 'error', reason: 'Terlalu cepat. Tunggu sebentar.' }));
        return;
      }
      tokens--;
      const parsed = parseClient(text);
      if (!parsed.ok) {
        if (!room) return fail(parsed.reason);
        if (++strikes > STRIKES) return fail('Terlalu banyak pesan rusak');
        link.send(pack({ t: text.startsWith('{"t":"cmd"') ? 'refused' : 'error', reason: parsed.reason }));
        return;
      }
      const m = parsed.value;
      if (m.t === 'ping') { link.send(pack({ t: 'pong', at: m.at })); return; }
      if (!room || !peer) {
        if (busy) return;
        if (m.t !== 'create' && m.t !== 'join') return fail('Bergabunglah ke ruang dulu');
        busy = true;
        const enter = m.t === 'create' ? this.create(link, m.name, m.city) : this.enter(link, m.room, m.name, m.token);
        enter.then((r) => {
          clearTimeout(hello);
          link.setLimit(MAX_MSG_BYTES);
          room = r.room; peer = r.peer;
          if (!link.open) this.drop(room, peer);
        }).catch((e: unknown) => {
          if (!(e instanceof RoomError)) console.error('[ruang]', e);
          fail(e instanceof RoomError ? e.message : 'Kesalahan server');
        });
        return;
      }
      this.handle(room, peer, m);
    };
  }

  private handle(room: Room, peer: Peer, m: Exclude<ReturnType<typeof parseClient>, { ok: false }>['value']): void {
    switch (m.t) {
      case 'cmd':
        if (room.queue.length >= QUEUE_MAX) peer.link.send(pack({ t: 'refused', reason: 'Antrean perintah kota sedang penuh.' }));
        else room.queue.push({ by: peer.id, cmd: m.cmd });
        break;
      case 'speed':
        if (!room.sim.state.players[peer.id]?.leader) peer.link.send(pack({ t: 'error', reason: 'Hanya pemimpin kota yang bisa mengubah kecepatan waktu.' }));
        else room.speed = m.speed;
        break;
      case 'chat':
        if (m.text) this.say(room, room.sim.state.players[peer.id]?.name ?? 'Warga', m.text);
        break;
      case 'hash': {
        const mine = room.hashes.get(m.tick);
        if (m.tick === RESYNC_TICK || (mine !== undefined && mine !== m.hash >>> 0)) {
          if (m.tick !== RESYNC_TICK) this.log(`${room.code}: tanda periksa ${peer.id} berbeda pada langkah ${m.tick}`);
          peer.wantResync = true;
          this.resync(room, peer, Date.now());
        }
        break;
      }
      case 'leave': peer.link.close(CLOSE.bye, 'Sampai jumpa'); this.drop(room, peer); break;
      default: peer.link.send(pack({ t: 'error', reason: 'Kamu sudah berada di dalam ruang.' }));
    }
  }

  /* ---------------------------------------------------------------- masuk */

  private async create(link: Link, name: string, raw: CitySave): Promise<{ room: Room; peer: Peer }> {
    if (this.closed) throw new RoomError('Server sedang berhenti');
    if (!this.creates.hit(link.ip, this.lim.createsPerMinute, Date.now())) throw new RoomError('Terlalu sering membuat ruang. Tunggu semenit.');
    const known = await this.storedCodes();
    if (known.size >= this.lim.stored) throw new RoomError('Tempat simpanan ruang di server ini sudah penuh.');
    if (!link.open) throw new RoomError('Sambungan terputus');
    this.needSlot();
    const city = this.checkCity(raw);
    // Pembuat ruang melanjutkan pemain pemimpin dari kotanya, jadi karier dan usahanya ikut.
    const all = Object.values(city.players), own = all.find((p) => p.leader) ?? (all.length === 1 ? all[0] : undefined);
    const id = own?.id ?? this.newId(city.players);
    const players = Object.fromEntries(all.map((p) => [p.id, { ...p, leader: p.id === id, name: p.id === id ? this.freeName(name, all.filter((q) => q !== p).map((q) => q.name)) : p.name }]));
    let code: string;
    do code = Array.from({ length: 6 }, () => ROOM_LETTERS[randomInt(ROOM_LETTERS.length)]).join(''); while (known.has(code) || this.rooms.has(code));
    const room = this.build(code, { ...city, players, votes: {} }, 1);
    if (!own) {
      const c = room.sim.apply({ t: 'join', id, name }, id);
      if (!c.ok) throw new RoomError(c.reason ?? 'Tidak bisa bergabung');
      if (!room.sim.state.players[id]?.leader) this.setLeader(room, id);
    }
    this.rooms.set(code, room);
    this.log(`${code}: ruang dibuat`);
    const peer = this.admit(room, link, id);
    void this.save(room);
    return { room, peer };
  }

  private async enter(link: Link, code: string, name: string, token?: string): Promise<{ room: Room; peer: Peer }> {
    const room = await this.find(code);
    if (!link.open) throw new RoomError('Sambungan terputus');
    const mark = token ? digest(token) : '', known = room && token ? [...room.tokens].find(([, t]) => t === mark)?.[0] : undefined;
    // Penebak kode mendapat jawaban yang sama untuk kode benar dan salah. Pemain dengan token sah tidak ikut terhalang.
    if (known === undefined && this.misses.full(link.ip, this.lim.missesPerMinute, Date.now())) throw new RoomError('Terlalu banyak kode salah. Tunggu semenit.');
    if (!room) {
      this.misses.hit(link.ip, this.lim.missesPerMinute, Date.now());
      throw new RoomError(`Ruang ${code} tidak ditemukan`);
    }
    // Perintah yang mengantre dijalankan dulu supaya keadaan yang dikirim ke pemain baru lengkap.
    this.flush(room);
    const players = room.sim.state.players;
    let id = known;
    const old = id ? room.peers.get(id) : undefined;
    if (!old && room.peers.size >= this.lim.players) throw new RoomError(`Ruang penuh (${this.lim.players} pemain)`);
    if (!id || !players[id]) {
      id ??= this.newId(players);
      this.prune(room);
      if (!this.system(room, { t: 'join', id, name: this.freeName(name, Object.values(players).map((p) => p.name)) }, id)) throw new RoomError('Kota menolak pemain baru');
      if (!room.sim.state.players[id]) throw new RoomError('Kota menolak pemain baru');
    }
    if (old) { room.peers.delete(old.id); old.link.close(CLOSE.replaced, 'Dibuka di tempat lain'); }
    return { room, peer: this.admit(room, link, id, token && mark === room.tokens.get(id) ? token : undefined) };
  }

  private admit(room: Room, link: Link, id: Id, token = randomBytes(16).toString('hex')): Peer {
    room.tokens.set(id, digest(token));
    const peer: Peer = { id, link, resyncAt: 0, wantResync: false };
    room.peers.set(id, peer);
    room.emptyAt = null;
    if (room.sim.state.players[id]?.leader) room.leaderGone = null;
    const head = JSON.stringify({ t: 'welcome', you: id, token, room: room.code, speed: room.speed, players: this.online(room) });
    link.send(`${head.slice(0, -1)},"city":${this.snapshot(room)}}`);
    for (const c of room.chat) link.send(c);
    this.announce(room, true);
    return peer;
  }

  private drop(room: Room, peer: Peer): void {
    if (room.peers.get(peer.id) !== peer) return;
    room.peers.delete(peer.id);
    const now = Date.now();
    if (room.sim.state.players[peer.id]?.leader) room.leaderGone = now;
    this.announce(room, true);
    if (room.peers.size === 0) {
      room.emptyAt = now;
      try { this.flush(room); } catch (e) { return this.collapse(room, e); }
      void this.save(room);
    }
  }

  private newId(players: Record<Id, unknown>): Id {
    let id: Id;
    do id = `p${randomBytes(5).toString('hex')}`; while (id in players);
    return id;
  }
  private freeName(name: string, taken: string[]): string {
    const used = new Set([SYSTEM_NAME, ...taken].map((n) => n.toLowerCase()));
    if (!used.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) { const next = `${[...name].slice(0, 20).join('').trim()} ${i}`; if (!used.has(next.toLowerCase())) return next; }
  }
  /** Ruang lama tidak boleh menumpuk pemain tanpa batas: yang lama tidak hadir dikeluarkan dari kota. */
  private prune(room: Room): void {
    const all = Object.values(room.sim.state.players);
    if (all.length < KNOWN_MAX) return;
    const gone = all.find((p) => !p.leader && !room.peers.has(p.id));
    if (gone && this.system(room, { t: 'leave', id: gone.id }, gone.id)) room.tokens.delete(gone.id);
  }

  /* ---------------------------------------------------------------- jalannya kota */

  private tick(): void {
    const now = Date.now(), dt = Math.min(1000, now - this.last);
    this.last = now;
    for (const room of [...this.rooms.values()]) {
      try { this.advance(room, now, dt); } catch (e) { this.collapse(room, e); }
    }
  }

  private advance(room: Room, now: number, dt: number): void {
    if (room.peers.size === 0) {
      if (room.emptyAt !== null && now - room.emptyAt >= this.lim.emptyMs) {
        room.emptyAt = now; // bila gagal menyimpan, dicoba lagi pada selang berikutnya
        void this.unload(room);
      }
      return;
    }
    room.minutes += (SPEED_MINUTES[room.speed]! * dt * this.lim.timeScale) / 1000;
    this.flush(room);
    this.succession(room, now);
    for (const p of room.peers.values()) if (p.wantResync) this.resync(room, p, now);
    this.announce(room, false);
    if (now - room.savedAt >= this.lim.saveMs && room.savedRev !== room.rev) void this.save(room);
  }

  /** Jalankan antrean dan langkah yang sudah waktunya, lalu siarkan. */
  private flush(room: Room): void {
    const { sim } = room, cmds: { by: Id; cmd: Command }[] = [];
    let broken: unknown;
    for (const { by, cmd } of room.queue.splice(0)) {
      const refuse = (reason?: string) => { room.peers.get(by)?.link.send(pack({ t: 'refused', reason: reason ?? 'Perintah ditolak.' })); };
      try {
        const c = sim.check(cmd, by);
        if (!c.ok) { refuse(c.reason); continue; }
        const done = sim.apply(cmd, by);
        if (done.ok) cmds.push({ by, cmd }); else refuse(done.reason);
      } catch (e) { broken = e; refuse('Perintah gagal dijalankan di server.'); }
    }
    const steps = Math.floor(room.minutes / CITY_STEP);
    if (steps > 0) {
      room.minutes -= steps * CITY_STEP;
      const goal = sim.state.tick + steps;
      while (sim.state.tick < goal) {
        const from = sim.state.tick, next = Math.min(goal, (Math.floor(from / HASH_EVERY) + 1) * HASH_EVERY);
        sim.step(next - from);
        if (sim.state.tick !== next) throw new Error(`Simulasi berhenti di langkah ${sim.state.tick}, seharusnya ${next}`);
        if (next % HASH_EVERY === 0) {
          room.hashes.set(next, sim.hash() >>> 0);
          if (room.hashes.size > 8) room.hashes.delete(room.hashes.keys().next().value!);
        }
      }
    }
    if (steps > 0 || cmds.length || room.speed !== room.announced) this.publish(room, cmds);
    if (broken !== undefined) {
      // Perintah yang gagal di tengah jalan mungkin sudah mengubah sebagian keadaan: samakan semua orang dengan server.
      console.error(`[ruang ${room.code}]`, broken);
      this.reload(room, sim.serialize());
    }
  }

  private publish(room: Room, cmds: { by: Id; cmd: Command }[]): void {
    room.rev++;
    room.announced = room.speed;
    this.broadcast(room, pack({ t: 'step', tick: room.sim.state.tick, cmds, speed: room.speed }));
  }

  /** Perintah buatan server (pemain masuk/keluar). */
  private system(room: Room, cmd: Command, by: Id): boolean {
    if (!room.sim.check(cmd, by).ok || !room.sim.apply(cmd, by).ok) return false;
    this.publish(room, [{ by, cmd }]);
    return true;
  }

  /** Bila pemimpin tidak kembali dalam masa tenggang, jabatan pindah ke pemain hadir dengan reputasi tertinggi. */
  private succession(room: Room, now: number): void {
    const players = room.sim.state.players;
    if (Object.values(players).some((p) => p.leader && room.peers.has(p.id))) { room.leaderGone = null; return; }
    room.leaderGone ??= now;
    if (now - room.leaderGone < this.lim.graceMs) return;
    const next = [...room.peers.keys()].map((id) => players[id]).filter((p) => p !== undefined)
      .sort((a, b) => b.reputation - a.reputation || (a.id < b.id ? -1 : 1))[0];
    if (!next) return;
    const { id, name } = next;
    this.setLeader(room, id);
    room.leaderGone = null;
    this.log(`${room.code}: jabatan pindah ke ${id}`);
    this.say(room, SYSTEM_NAME, `${name} sekarang memimpin kota.`);
  }

  /** Tidak ada perintah untuk memindahkan jabatan, jadi keadaan diganti utuh dan dikirim ulang ke semua pemain. */
  private setLeader(room: Room, id: Id): void {
    const s = room.sim.serialize();
    this.reload(room, { ...s, votes: {}, players: Object.fromEntries(Object.entries(s.players).map(([k, p]) => [k, { ...p, leader: k === id }])) });
  }
  private reload(room: Room, city: CitySave): void {
    room.sim.load(structuredClone(city));
    room.rev++;
    if (!room.peers.size) return;
    const text = `{"t":"resync","city":${this.snapshot(room)}}`;
    for (const p of room.peers.values()) { p.wantResync = false; p.resyncAt = Date.now(); p.link.send(text); }
  }

  private resync(room: Room, peer: Peer, now: number): void {
    if (!peer.wantResync || now - peer.resyncAt < this.lim.resyncMs) return;
    peer.wantResync = false; peer.resyncAt = now;
    peer.link.send(`{"t":"resync","city":${this.snapshot(room)}}`);
  }

  private snapshot(room: Room): string {
    if (room.snapshot?.rev !== room.rev) room.snapshot = { rev: room.rev, text: JSON.stringify(room.sim.serialize()) };
    return room.snapshot!.text;
  }

  private collapse(room: Room, e: unknown): void {
    console.error(`[ruang ${room.code}] simulasi rusak, ruang ditutup; simpanan terakhir tidak diubah`, e);
    this.rooms.delete(room.code);
    for (const p of [...room.peers.values()]) {
      p.link.send(pack({ t: 'error', reason: 'Simulasi kota di server gagal. Ruang ditutup; bergabung lagi untuk memuat simpanan terakhir.' }));
      p.link.close(CLOSE.refused, 'Simulasi gagal');
    }
    room.peers.clear();
  }

  /* ---------------------------------------------------------------- siaran */

  private broadcast(room: Room, text: string): void { for (const p of [...room.peers.values()]) p.link.send(text); }
  private online(room: Room): OnlinePlayer[] {
    return [...room.peers.values()].map((p) => {
      const s = room.sim.state.players[p.id];
      return { id: p.id, name: s?.name ?? 'Warga', leader: s?.leader ?? false, career: s?.career ?? null, ping: Math.round(p.link.rtt) };
    });
  }
  /** Daftar pemain dikirim saat berubah, atau berkala untuk memperbarui ping. */
  private announce(room: Room, force: boolean): void {
    const list = this.online(room), now = Date.now();
    const key = JSON.stringify(list.map((p) => ({ ...p, ping: 0 })));
    if (!force && key === room.roster && now - room.pingAt < this.lim.pingMs) return;
    room.roster = key; room.pingAt = now;
    this.broadcast(room, pack({ t: 'players', players: list }));
  }
  private say(room: Room, by: string, text: string): void {
    const line = pack({ t: 'chat', by, text, at: Date.now() });
    room.chat.push(line);
    if (room.chat.length > CHAT_HISTORY) room.chat.shift();
    this.broadcast(room, line);
  }

  /* ---------------------------------------------------------------- memori dan simpanan */

  private checkCity(raw: unknown): CitySave {
    if (!looksLikeCity(raw)) throw new RoomError('Data kota tidak sah');
    if (!this.deps.parseCity) return raw;
    let city: CitySave | null;
    try { city = this.deps.parseCity(raw); } catch (e) { this.log(`Kota ditolak: ${e instanceof Error ? e.message : String(e)}`); city = null; }
    if (!city) throw new RoomError('Data kota tidak sah');
    return city;
  }

  private build(code: string, city: CitySave, speed: Speed): Room {
    const sim = this.deps.createSim();
    try { sim.load(city); } catch (e) { this.log(`${code}: gagal memuat kota: ${String(e)}`); throw new RoomError('Data kota tidak sah'); }
    const now = Date.now();
    return {
      code, sim, speed, announced: speed, peers: new Map(), tokens: new Map(), queue: [], minutes: 0, hashes: new Map(),
      rev: 1, savedRev: 0, savedAt: now, saving: Promise.resolve(true), snapshot: null, chat: [], leaderGone: null, emptyAt: now, roster: '', pingAt: 0,
    };
  }

  /** Pastikan ada tempat; ruang kosong yang sudah tersimpan boleh dikeluarkan lebih awal. */
  private needSlot(): void {
    if (this.rooms.size < this.lim.rooms) return;
    const idle = [...this.rooms.values()].find((r) => r.peers.size === 0 && r.savedRev === r.rev);
    if (!idle) throw new RoomError('Server penuh. Coba lagi nanti.');
    this.rooms.delete(idle.code);
  }

  private file(code: string): string {
    if (cleanRoom(code) !== code) throw new Error('Kode ruang tidak sah');
    return join(this.deps.dir, `${code}.json`);
  }
  private async storedCodes(): Promise<Set<string>> {
    const names = await readdir(this.deps.dir).catch(() => [] as string[]);
    return new Set(names.filter((n) => /^[A-Z]{5,6}\.json$/.test(n)).map((n) => n.slice(0, -5)));
  }

  private find(code: string): Promise<Room | null> {
    const live = this.rooms.get(code);
    if (live) return Promise.resolve(live);
    let job = this.loading.get(code);
    if (!job) {
      job = this.restore(code).finally(() => this.loading.delete(code));
      this.loading.set(code, job);
    }
    return job;
  }

  private async restore(code: string): Promise<Room | null> {
    let text: string;
    try { text = await readFile(this.file(code), 'utf8'); } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
    if (this.closed) throw new RoomError('Server sedang berhenti');
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { raw = null; }
    if (!isObj(raw) || raw.schema !== 1 || !isObj(raw.tokens)) throw new RoomError('Simpanan ruang ini rusak');
    this.needSlot();
    const speed = raw.speed === 0 || raw.speed === 2 || raw.speed === 3 ? raw.speed : 1;
    const room = this.build(code, this.checkCity(raw.city), speed);
    for (const [id, t] of Object.entries(raw.tokens)) if (typeof t === 'string') room.tokens.set(id, t);
    room.savedRev = room.rev;
    this.rooms.set(code, room);
    this.log(`${code}: ruang dimuat dari simpanan`);
    return room;
  }

  /** Simpan atomik: tulis berkas sementara lalu ganti nama. Penyimpanan satu ruang berjalan berurutan. */
  private save(room: Room): Promise<boolean> {
    room.savedAt = Date.now();
    room.saving = room.saving.then(async () => {
      if (room.savedRev === room.rev) return true;
      const rev = room.rev, path = this.file(room.code), temp = `${path}.${process.pid}.tmp`;
      try {
        const head = JSON.stringify({ schema: 1, code: room.code, saved: new Date().toISOString(), speed: room.speed, tokens: Object.fromEntries(room.tokens) });
        const text = `${head.slice(0, -1)},"city":${this.snapshot(room)}}`;
        await mkdir(this.deps.dir, { recursive: true });
        const f = await open(temp, 'w');
        try { await f.writeFile(text, 'utf8'); await f.sync(); } finally { await f.close(); }
        await replace(temp, path);
        room.savedRev = rev;
        return true;
      } catch (e) {
        console.error(`[ruang ${room.code}] gagal menyimpan`, e);
        await rm(temp, { force: true }).catch(() => undefined);
        return false;
      }
    });
    return room.saving;
  }

  private async unload(room: Room): Promise<void> {
    if (!(await this.save(room)) || room.peers.size || this.rooms.get(room.code) !== room || room.savedRev !== room.rev) return;
    this.rooms.delete(room.code);
    this.log(`${room.code}: ruang kosong dikeluarkan dari memori`);
  }

  /** Simpan semua ruang lalu putuskan semua pemain; klien akan mencoba menyambung lagi. */
  async close(): Promise<void> {
    this.closed = true;
    clearInterval(this.timer);
    const rooms = [...this.rooms.values()];
    for (const r of rooms) {
      try { this.flush(r); } catch (e) { this.collapse(r, e); continue; }
      for (const p of [...r.peers.values()]) p.link.close(1001, 'Server berhenti');
    }
    await Promise.all(rooms.filter((r) => this.rooms.has(r.code)).map((r) => this.save(r)));
    this.rooms.clear();
  }
}

/** Di Windows, penggantian nama bisa gagal sesaat bila berkas sedang dibaca program lain. */
async function replace(from: string, to: string): Promise<void> {
  for (let i = 0; ; i++) {
    try { return await rename(from, to); } catch (e) {
      if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
      await new Promise((r) => setTimeout(r, 50 * (i + 1)));
    }
  }
}
