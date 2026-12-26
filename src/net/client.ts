/**
 * Klien main bersama. Selama berada di ruang (`room !== null`), kota hanya boleh berubah lewat aliran server di sini;
 * kota milik sendiri disimpan di memori dan dikembalikan oleh leave().
 */
import type { CityNet, CitySave, CitySim, ClientMsg, OnlinePlayer, ServerMsg } from '../city/types';
import type { Id } from '../contracts';
import { CHAT_KEEP, CLOSE, HASH_EVERY, MAX_CREATE_BYTES, MAX_MSG_BYTES, RESYNC_TICK, WS_PATH, cleanChat, cleanName, cleanRoom, parseCommand, parseServer, type Speed } from './protocol';

type What = 'status' | 'players' | 'chat' | 'speed' | 'refused';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export interface NetOptions {
  socket?: typeof WebSocket;
  /** tempat token penyambung: `tab` untuk tab ini, `device` untuk kunjungan berikutnya */
  tab?: Store | null; device?: Store | null;
  /** jeda sambung ulang, ms */
  retry?: number[]; giveUpMs?: number;
  pingMs?: number; silentMs?: number; connectMs?: number;
}

const storage = (kind: 'sessionStorage' | 'localStorage'): Store | null => {
  try { return typeof window === 'undefined' ? null : window[kind]; } catch { return null; }
};
/** token perangkat dianggap masih dipakai tab lain selama ini sejak terakhir diperbarui */
const LEASE_MS = 20_000;

/** Terima "192.168.1.5:8080", "https://kota.contoh.id", "ws://host/ws", atau kosong untuk server yang menyajikan halaman ini. */
export function socketUrl(raw: string, page?: { protocol: string; host: string }): string {
  let text = raw.trim();
  if (!text) { if (!page?.host) throw new Error('Isi alamat server dulu.'); text = `${page.protocol}//${page.host}`; }
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(text)) text = `${page?.protocol === 'https:' ? 'wss' : 'ws'}://${text}`;
  let url: URL;
  try { url = new URL(text); } catch { throw new Error('Alamat server tidak sah.'); }
  const scheme = ({ 'http:': 'ws:', 'https:': 'wss:', 'ws:': 'ws:', 'wss:': 'wss:' } as Record<string, string>)[url.protocol];
  if (!scheme || !url.hostname || url.username || url.password) throw new Error('Alamat server tidak sah.');
  if (scheme === 'ws:' && page?.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Halaman HTTPS hanya bisa memakai server wss://.');
  }
  const path = url.pathname.replace(/\/+$/, '');
  return `${scheme}//${url.host}${path.endsWith(WS_PATH) ? path : path + WS_PATH}`;
}

export function createCityNet(sim: CitySim, opt: NetOptions = {}): CityNet {
  const retry = opt.retry ?? [500, 1000, 2000, 4000, 8000, 15_000], giveUpMs = opt.giveUpMs ?? 5 * 60_000;
  const pingMs = opt.pingMs ?? 5000, silentMs = opt.silentMs ?? 20_000, connectMs = opt.connectMs ?? 60_000;
  const tab = opt.tab === undefined ? storage('sessionStorage') : opt.tab, device = opt.device === undefined ? storage('localStorage') : opt.device;

  let status: CityNet['status'] = 'offline', room: string | null = null, you: Id | null = null, speed: Speed = 1;
  let players: OnlinePlayer[] = [], chat: { by: string; text: string; at: number }[] = [];
  let ws: WebSocket | null = null, url = '', myName = '', token: string | undefined;
  let offline: CitySave | null = null, pending = 0, lostAt = 0, tries = 0, heard = 0, leased = 0, unsure = false;
  let beat: ReturnType<typeof setInterval> | undefined, again: ReturnType<typeof setTimeout> | undefined;
  /** janji create()/join() yang belum selesai */
  let waiting: { done: (room: string) => void; fail: (e: Error) => void } | null = null;
  let lastReason = '';

  const listeners = new Set<Parameters<CityNet['on']>[0]>();
  const emit = (what: What, detail?: string) => { for (const f of [...listeners]) f(what, detail); };
  const post = (m: ClientMsg): boolean => {
    if (!ws || ws.readyState !== 1) return false;
    ws.send(JSON.stringify(m));
    return true;
  };

  /* ---------------------------------------------------------------- token */
  const key = (code: string) => `griya.net.${url}|${code}`;
  function remember(): void {
    if (!room || !token) return;
    leased = Date.now();
    try { tab?.setItem(key(room), token); } catch { /* penyimpanan diblokir */ }
    try { device?.setItem(key(room), JSON.stringify({ token, at: leased })); } catch { /* penyimpanan diblokir atau penuh */ }
  }
  function recall(code: string): string | undefined {
    try { const t = tab?.getItem(key(code)); if (t) return t; } catch { /* diblokir */ }
    try {
      const d = JSON.parse(device?.getItem(key(code)) ?? 'null') as { token?: unknown; at?: unknown } | null;
      if (d && typeof d.token === 'string' && typeof d.at === 'number' && Date.now() - d.at > LEASE_MS) return d.token;
    } catch { /* diblokir atau rusak */ }
    return undefined;
  }
  /** Pemain keluar dengan sengaja: token perangkat langsung boleh dipakai lagi. */
  function release(): void {
    if (!room || !token) return;
    try { device?.setItem(key(room), JSON.stringify({ token, at: 0 })); } catch { /* diblokir */ }
  }

  /* ---------------------------------------------------------------- sambungan */
  function connect(first: () => ClientMsg): void {
    let socket: WebSocket;
    try { socket = new (opt.socket ?? WebSocket)(url); } catch { ended('Alamat server tidak bisa dipakai.'); return; }
    ws = socket;
    heard = Date.now();
    lastReason = '';
    const began = heard;
    let ready = false;
    socket.onopen = () => {
      if (ws !== socket) return;
      const m = first(), text = JSON.stringify(m);
      if (m.t === 'create' && new Blob([text]).size > MAX_CREATE_BYTES) { ended('Kota ini terlalu besar untuk dikirim ke server.'); return; }
      socket.send(text);
    };
    socket.onmessage = (e) => {
      if (ws !== socket) return;
      heard = Date.now();
      const m = parseServer(String(e.data));
      if (!m.ok) { if (ready) post({ t: 'hash', tick: RESYNC_TICK, hash: 0 }); else { lastReason = m.reason; socket.close(); } return; }
      if (m.value.t === 'welcome') ready = true;
      receive(m.value);
    };
    socket.onclose = (e) => { if (ws === socket) lost(e.code, e.reason); };
    clearInterval(beat);
    beat = setInterval(() => {
      if (ws !== socket) return;
      const now = Date.now();
      // Sambungan bisa mati tanpa pemberitahuan (ganti Wi-Fi, laptop tidur). Muatan awal kota diberi waktu lebih lama.
      if (ready ? now - heard > silentMs : now - began > connectMs) { socket.onclose = null; socket.close(); lost(1006, ''); return; }
      if (ready) { post({ t: 'ping', at: now }); if (now - leased > LEASE_MS / 3) remember(); }
    }, pingMs);
  }

  function lost(code: number, why: string): void {
    ws = null;
    clearInterval(beat);
    const reason = lastReason || why;
    if (code === CLOSE.replaced) return ended('Ruang ini dibuka di tab atau perangkat lain.');
    if (code === CLOSE.refused || code === CLOSE.bye) return ended(reason || 'Server menutup sambungan.');
    // Sebelum pernah masuk, kegagalan langsung dilaporkan; sesudahnya disambung ulang.
    if (!room) return ended(reason || 'Tidak bisa terhubung ke server. Periksa alamat dan jaringan.');
    const now = Date.now();
    if (status === 'online') {
      lostAt = now; tries = 0; status = 'connecting';
      unsure = pending > 0;
      pending = 0;
      emit('status', 'Sambungan terputus. Menyambung ulang.');
      if (unsure) emit('refused', 'Sambungan terputus. Perintah terakhir mungkin tidak sampai ke server.');
      if (!room) return;                              // pendengar memanggil leave()
    }
    if (now - lostAt > giveUpMs) return ended('Sambungan ke server tidak pulih. Kembali ke kotamu sendiri.');
    const wait = retry[Math.min(tries++, retry.length - 1)]! * (0.75 + Math.random() * 0.5);
    clearTimeout(again);
    again = setTimeout(() => { if (room) connect(() => ({ t: 'join', room: room!, name: myName, token })); }, wait);
  }

  /** Akhir sambungan: kembalikan kota sendiri, lalu beri tahu alasannya. */
  function ended(reason: string): void {
    const w = waiting, wasIn = room !== null;
    waiting = null;
    reset();
    if (w) w.fail(new Error(reason)); else if (wasIn) emit('refused', reason);
  }

  function reset(): void {
    const s = ws, back = offline;
    ws = null;
    if (s) { s.onclose = s.onmessage = s.onopen = null; try { s.close(); } catch { /* sudah tertutup */ } }
    clearInterval(beat); clearTimeout(again);
    if (status === 'offline') return;
    status = 'offline'; room = null; you = null; token = undefined; offline = null;
    players = []; chat = []; pending = 0; speed = 1;
    if (back) sim.load(back);
    emit('status'); emit('players'); emit('chat');
  }

  /* ---------------------------------------------------------------- pesan */
  const replace = (city: CitySave): boolean => {
    try { sim.load(city); return true; } catch (e) { console.error('[main bersama] kota dari server tidak bisa dimuat', e); return false; }
  };

  function receive(m: ServerMsg): void {
    switch (m.t) {
      case 'welcome': {
        const again = room !== null;
        // Diambil tepat sebelum diganti, jadi kemajuan selama menunggu sambungan tidak hilang.
        offline ??= sim.serialize();
        status = 'online'; room = m.room; you = m.you; token = m.token; players = m.players; chat = []; speed = m.speed; pending = 0;
        if (!replace(m.city)) return ended('Kota dari server tidak cocok dengan versi game ini.');
        remember();
        emit('status', again ? 'Tersambung lagi.' : undefined); emit('players'); emit('chat'); emit('speed');
        const w = waiting;
        waiting = null;
        w?.done(m.room);
        break;
      }
      case 'step': step(m); break;
      case 'resync': if (!replace(m.city)) ended('Kota dari server tidak cocok dengan versi game ini.'); break;
      case 'players': players = m.players; emit('players'); break;
      case 'chat':
        chat = [...chat, { by: m.by, text: m.text, at: m.at }].slice(-CHAT_KEEP);
        emit('chat');
        break;
      case 'refused': pending = Math.max(0, pending - 1); emit('refused', m.reason); break;
      case 'error': lastReason = m.reason; if (room) emit('refused', m.reason); break;
      case 'pong': break;
    }
  }

  function step(m: Extract<ServerMsg, { t: 'step' }>): void {
    if (!room) return;
    let same = true;
    const at = room;
    try {
      for (const { by, cmd } of m.cmds) {
        if (by === you && cmd.t !== 'join') pending = Math.max(0, pending - 1);
        if (!sim.apply(cmd, by).ok) same = false;
      }
      while (same && sim.state.tick < m.tick) {
        const from = sim.state.tick, next = Math.min(m.tick, (Math.floor(from / HASH_EVERY) + 1) * HASH_EVERY);
        sim.step(next - from);
        if (room !== at) return;                      // pendengar memanggil leave() di tengah langkah
        if (sim.state.tick !== next) same = false;
        else if (next % HASH_EVERY === 0) post({ t: 'hash', tick: next, hash: sim.hash() });
      }
      if (sim.state.tick !== m.tick) same = false;
    } catch (e) { console.error('[main bersama] langkah gagal, meminta keadaan penuh', e); same = false; }
    if (!same) post({ t: 'hash', tick: RESYNC_TICK, hash: 0 });
    if (m.speed !== speed) { speed = m.speed; emit('speed'); }
  }

  /* ---------------------------------------------------------------- pintu masuk */
  function enter(address: string, name: string, first: () => ClientMsg): Promise<string> {
    if (status !== 'offline') return Promise.reject(new Error('Keluar dari ruang sekarang dulu.'));
    try { url = socketUrl(address, typeof location === 'undefined' ? undefined : location); } catch (e) { return Promise.reject(e as Error); }
    myName = cleanName(name);
    return new Promise((done, fail) => {
      waiting = { done, fail };
      status = 'connecting';
      emit('status');
      if (status === 'connecting') connect(first);
    });
  }

  return {
    get status() { return status; }, get room() { return room; }, get you() { return you; },
    get players() { return players; }, get chat() { return chat; }, get speed() { return speed; },
    create: (address, name) => enter(address, name, () => ({ t: 'create', name: myName, city: sim.serialize() })),
    async join(address, code, name) {
      const clean = cleanRoom(code);
      if (!clean) throw new Error('Kode ruang terdiri dari 5 atau 6 huruf.');
      await enter(address, name, () => { const t = recall(clean); return t ? { t: 'join', room: clean, name: myName, token: t } : { t: 'join', room: clean, name: myName }; });
    },
    leave() {
      if (status === 'offline') return;
      post({ t: 'leave' });
      release();
      const w = waiting;
      waiting = null;
      reset();
      w?.fail(new Error('Dibatalkan.'));
    },
    send(cmd) {
      const c = parseCommand(cmd);
      if (!c.ok) { emit('refused', c.reason); return; }
      const text = JSON.stringify({ t: 'cmd', cmd: c.value } satisfies ClientMsg);
      if (text.length > MAX_MSG_BYTES) { emit('refused', 'Perintah terlalu besar.'); return; }
      if (status !== 'online' || !ws || ws.readyState !== 1) { emit('refused', 'Belum tersambung ke server. Perintah tidak dikirim.'); return; }
      ws.send(text);
      pending++;
    },
    say(raw) {
      const text = cleanChat(raw);
      if (text && (status !== 'online' || !post({ t: 'chat', text }))) emit('refused', 'Belum tersambung ke server. Pesan tidak dikirim.');
    },
    setSpeed(s) {
      if (status !== 'online') { emit('refused', 'Belum tersambung ke server.'); return; }
      if (!you || !sim.state.players[you]?.leader) { emit('refused', 'Hanya pemimpin kota yang bisa mengubah kecepatan waktu.'); return; }
      if (s !== speed) post({ t: 'speed', speed: s });
    },
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}
