/** Panel Bersama: buat atau gabung ruang, daftar pemain, pemungutan suara pemimpin, dan obrolan. */
import type { Id } from '../../contracts';
import type { Ctx, Part } from '../context';
import { btn, h, section, setText, show } from '../dom';
import { icon } from '../icons';
import { residents } from '../people';
import { careerName, live, order } from './kit';
import { make } from './panels';

const KEY = 'griya-bersama';
interface Saved { name: string; server: string }
const recall = (): Saved => { try { return { name: '', server: '', ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>) }; } catch { return { name: '', server: '' }; } };
/** Kode ruang dari tautan undangan (?ruang=ABCDE). */
const invited = (): string => (new URLSearchParams(location.search).get('ruang') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

export function onlinePanel(ctx: Ctx): Part {
  const g = ctx.game.city, net = g.net;
  return make((el) => {
    const mem = recall(), field = (id: string, label: string, value: string, placeholder: string, max: number) => { const i = h('input', { type: 'text', class: 'text', id, maxlength: max, placeholder, autocomplete: 'off' }); i.value = value; return { i, el: h('label', { class: 'stack', for: id }, h('span', { text: label }), i) }; };
    const name = field('gr-on-n', 'Namamu', mem.name, 'Misalnya Ratna', 24), code = field('gr-on-k', 'Kode ruang', invited(), 'Contoh KOTA7', 8), server = field('gr-on-s', 'Alamat server', mem.server, 'Kosong: server halaman ini', 120);
    code.i.classList.add('code');
    let error = '', named = !!mem.name;
    async function start(join: boolean): Promise<void> {
      const n = name.i.value.trim(), k = code.i.value.trim().toUpperCase();
      if (!n) { error = 'Isi namamu dulu supaya pemain lain mengenalimu.'; name.i.focus(); draw(); return; }
      if (join && !k) { error = 'Isi kode ruang dari temanmu.'; code.i.focus(); draw(); return; }
      if (join && !await ctx.over.confirm('Gabung ke kota temanmu?', 'Kotamu sendiri disimpan dulu dan kembali saat kamu keluar dari ruang. Rumah dan uang keluargamu tetap milikmu.', 'Gabung')) return;
      try { localStorage.setItem(KEY, JSON.stringify({ name: n, server: server.i.value.trim() })); } catch { /* diblokir */ }
      error = '';
      try {
        const wait = join ? net.join(server.i.value.trim(), k, n) : net.create(server.i.value.trim(), n);
        draw();
        const room = await wait;
        ctx.over.toast(join ? `Kamu bergabung ke ruang ${net.room ?? k}.` : `Ruang ${room} siap. Bagikan kodenya ke teman.`, 'good');
      } catch (e) { error = e instanceof Error ? e.message : 'Tidak bisa tersambung ke server.'; }
      ctx.mark('cityNet', 'city'); draw();
    }
    const go1 = btn({ label: 'Buat ruang dari kota ini', icon: 'globe', class: 'primary wide', onclick: () => void start(false) }), go2 = btn({ label: 'Gabung', icon: 'right', class: 'wide', onclick: () => void start(true) });
    for (const f of [name, code]) f.i.addEventListener('keydown', (e) => { if (e.key === 'Enter') void start(!!code.i.value.trim()); });
    const bad = h('p', { class: 'form-bad', role: 'alert' }), wait = h('p', { class: 'mute', role: 'status', text: 'Menyambung ke server…' });
    const off = h('div', { class: 'stackg' }, h('p', { class: 'mute', text: 'Satu kota untuk semua. Pemimpin membangun, pemain lain bekerja, berusaha, dan memilih pemimpin berikutnya.' }), name.el, bad, wait, go1, section('Punya kode?', code.el, go2),
      h('details', {}, h('summary', { text: 'Pengaturan server' }), server.el, h('p', { class: 'mute', text: 'Kosongkan bila game ini dibuka dari alamat server.' })));

    const room = h('div'), folk = h('div', { class: 'sec' }), log = h('ol', { class: 'chat', 'aria-live': 'polite', 'aria-label': 'Obrolan', tabindex: 0 });
    const say = h('input', { type: 'text', class: 'text', maxlength: 200, placeholder: 'Tulis pesan', 'aria-label': 'Pesan obrolan', autocomplete: 'off' });
    const send = () => { const t = say.value.trim(); if (!t) return; net.say(t); say.value = ''; };
    say.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
    const sendB = h('button', { class: 'ibtn', 'aria-label': 'Kirim pesan', onclick: send }, icon('send'));
    const on = h('div', { class: 'stackg' }, room, folk, section('Obrolan', log, h('div', { class: 'say' }, say, sendB)), btn({ label: 'Keluar dari ruang', icon: 'exit', class: 'wide', onclick: async () => { if (await ctx.over.confirm('Keluar dari ruang ini?', 'Kamu kembali ke kotamu sendiri.', 'Keluar', true)) { net.leave(); ctx.mark('cityNet', 'city'); draw(); } } }));
    el.append(off, on);

    async function copy(text: string, what: string): Promise<void> {
      try { await navigator.clipboard.writeText(text); ctx.over.toast(`${what} disalin.`, 'good'); } catch { ctx.over.toast(`Tidak bisa menyalin. ${what}: ${text}`, 'info', 9000); }
    }
    const link = () => { const u = new URL(location.href); u.search = `?ruang=${net.room}`; u.hash = ''; return u.href; };
    function draw(): void {
      const here = net.status === 'online' || net.room !== null;
      show(off, !here); show(on, here);
      const busy = net.status === 'connecting';
      show(wait, busy); go1.disabled = busy; go2.disabled = busy; setText(bad, error); show(bad, !!error);
      // nama baku: tokoh utama keluarga
      if (!here && !named && document.activeElement !== name.i) { const n = residents(ctx.game.sim.state)[0]?.name; if (n) { named = true; name.i.value = n.slice(0, 24); } }
      if (!here) return;
      const s = g.sim.state, votes = new Map<Id, number>();
      for (const v of Object.values(s.votes)) votes.set(v, (votes.get(v) ?? 0) + 1);
      live(room, `${net.room}${net.status}`, () => [h('div', { class: 'roomc' }, h('small', { text: 'Kode ruang' }), h('strong', { text: net.room ?? '' }), h('div', { class: 'pair' }, btn({ label: 'Salin kode', icon: 'copy', onclick: () => void copy(net.room ?? '', 'Kode ruang') }), btn({ label: 'Salin tautan', icon: 'globe', onclick: () => void copy(link(), 'Tautan') }))), net.status !== 'online' && h('p', { class: 'form-bad', role: 'status', text: 'Sambungan terputus. Mencoba lagi…' })]);
      live(folk, `${net.players.map((p) => `${p.id}${p.name}${p.leader}${p.career}${Math.round(p.ping / 40)}`).join()}|${JSON.stringify(s.votes)}`, () => [h('h3', { text: `Pemain (${net.players.length})` }), ...net.players.map((p) => {
        const n = votes.get(p.id) ?? 0, mine = s.votes[g.me] === p.id;
        return h('div', { class: 'plr' }, h('span', { class: 'ava anon' }, icon(p.leader ? 'crown' : 'person')), h('div', {}, h('strong', { text: `${p.name}${p.id === g.me ? ' (kamu)' : ''}` }), h('small', { text: `${p.leader ? 'Pemimpin kota' : careerName(g, p.career)}, ${Math.round(p.ping)} ms` }), n > 0 && h('small', { class: 'votes', text: `${n} suara` })),
          h('button', { class: 'btn', 'data-k': `v${p.id}`, 'aria-pressed': mine, disabled: mine, 'aria-label': `Pilih ${p.name} sebagai pemimpin`, onclick: () => order(ctx, { t: 'vote', for: p.id }, `Suaramu untuk ${p.name}.`) }, h('span', { text: mine ? 'Dipilih' : 'Pilih' })));
      }), h('p', { class: 'mute', text: 'Pemimpin berganti bila seorang calon mendapat lebih dari separuh suara yang masuk, paling sedikit dua suara.' })]);
      if (live(log, `${net.chat.length}${net.chat.at(-1)?.at}`, () => (net.chat.length ? net.chat.slice(-60).map((c) => h('li', {}, h('b', { text: c.by }), ' ', c.text)) : [h('li', { class: 'mute', text: 'Belum ada pesan. Sapa temanmu.' })]))) log.scrollTop = log.scrollHeight;
    }
    return (d) => { if (d.has('city') || d.has('cityNet') || d.has('mode')) draw(); };
  });
}
