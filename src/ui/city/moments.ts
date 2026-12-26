/** Momen kota: dialog kejadian dengan pilihan, pengumuman naik era, dan panduan awal lima langkah. */
import { ERAS, LEADER_TITLES, type CityGame, type Era } from '../../city/types';
import type { Ctx } from '../context';
import { btn, fill, h, iconBtn, setAttr, show } from '../dom';
import { rupiahShort } from '../format';
import { icon, mark, type IconName } from '../icons';
import { CATEGORY, chip, effectChips, order, photo, tryOut } from './kit';

/** Waktu dijeda selama dialog terbuka saat bermain sendiri. */
function held(ctx: Ctx): () => void {
  if (ctx.online) return () => undefined;
  const sim = ctx.game.sim, was = sim.state.speed;
  sim.setSpeed(0); ctx.mark('sim');
  return () => { if (sim.state.speed === 0 && !ctx.online) { sim.setSpeed(was); ctx.mark('sim'); } };
}

export function eventDialog(ctx: Ctx, uid: number): boolean {
  const g = ctx.game.city, e = g.sim.state.events.find((x) => x.uid === uid), q = e && g.events.find((x) => x.id === e.id);
  if (!e || !q || e.resolved) return false;
  const boss = g.player.leader, free = held(ctx), left = Math.max(1, Math.ceil((e.until - g.sim.state.minutes) / 60));
  const close = ctx.over.dialog(q.name, [h('div', { class: `ev-t ${q.tone}` }, icon(q.tone === 'bad' ? 'warn' : q.tone === 'good' ? 'star' : 'bell'), h('p', { text: q.text })),
    e.building !== undefined && g.sim.state.buildings.has(e.building) && btn({ label: `Lihat ${g.model(g.sim.state.buildings.get(e.building)!.model)?.name ?? 'tempatnya'}`, icon: 'focus', class: 'quiet', onclick: () => { close(); g.focus({ building: e.building }); } }),
    h('div', { class: 'ev-c' }, ...q.choices.map((c, i) => {
      const can = tryOut(g, { t: 'event', uid, choice: i });
      return h('button', { class: 'ev-b', disabled: !can.ok, autofocus: i === 0, onclick: () => { if (order(ctx, { t: 'event', uid, choice: i }, c.note).ok) close(); } }, h('strong', { text: c.label }), h('span', { text: c.note }),
        h('span', { class: 'chips' }, chip(c.cost > 0 ? `Biaya ${rupiahShort(c.cost)}` : c.cost < 0 ? `Kas +${rupiahShort(-c.cost)}` : 'Tanpa biaya', 'coin', c.cost > 0 ? 'dn' : c.cost < 0 ? 'up' : ''), ...effectChips(c.effect), c.reputation ? chip(`Reputasi ${c.reputation > 0 ? '+' : '−'}${Math.abs(c.reputation)}`, 'crown', c.reputation > 0 ? 'up' : 'dn') : null),
        !can.ok && h('small', { class: 'warn-t', text: can.reason ?? 'Belum bisa dipilih.' }));
    })), h('p', { class: 'mute', text: boss ? `Putuskan dalam ${left} jam kota, lewat jendela ini atau panel Kota. Tanpa jawaban, pilihan terakhir berlaku sendiri.` : 'Keputusan ini milik pemimpin kota.' })], { class: 'event', onclose: free });
  return true;
}

export function eraDialog(ctx: Ctx, era: Era): void {
  const g = ctx.game.city, free = held(ctx), fresh = g.catalog.filter((m) => m.era === era && !m.zone).sort((a, b) => b.cost - a.cost);
  let next: HTMLElement | null = null;
  ctx.over.dialog(`${g.sim.state.name} menjadi ${ERAS[era]}`, [h('div', { class: 'era-m', 'aria-hidden': 'true' }, ...ERAS.map((_, i) => { const m = mark('tile'); if (i <= era) m.classList.add('lit'); return m; })),
    h('p', { class: 'era-t', text: g.player.leader ? `Warga sekarang memanggilmu ${LEADER_TITLES[era]}.` : `Pemimpin kota sekarang bergelar ${LEADER_TITLES[era]}.` }),
    fresh.length > 0 && h('h3', { text: `${fresh.length} bangunan baru terbuka` }), fresh.length > 0 && h('ul', { class: 'era-l' }, ...fresh.slice(0, 8).map((m) => h('li', {}, photo(ctx, m.id, CATEGORY[m.category].icon), h('span', { text: m.name }))))], {
    onclose: free, footer: (c) => { next = btn({ label: 'Lanjut membangun', class: 'primary', onclick: c }); return [next]; },
  });
  (next as HTMLElement | null)?.focus();
}

/* ------------------------------------------------------------------ panduan awal */
const DONE = 'griya-kota-panduan';
interface Step { title: string; text: string; icon: IconName; act?: { label: string; run: () => void }; ok?: () => boolean }
export interface Guide { el: HTMLElement; begin(): void; check(): void }

export function createGuide(ctx: Ctx, open: (group: string) => void): Guide {
  const g: CityGame = ctx.game.city;
  let step = -1, base = { road: 0, zone: 0 };
  const count = (a: Uint8Array) => { let n = 0; for (const v of a) if (v) n++; return n; };
  const STEPS: Step[] = [
    { title: 'Sambungkan jalan', icon: 'road', text: 'Tarik jalan baru dari jalan kampung. Semua bangunan harus menempel jalan.', act: { label: 'Buka Jalan', run: () => open('jalan') }, ok: () => count(g.sim.state.grid.road) > base.road },
    { title: 'Tandai zona rumah', icon: 'home', text: 'Tarik kotak zona di sisi jalan. Warga datang dan membangun rumahnya sendiri.', act: { label: 'Buka Zona', run: () => open('zona') }, ok: () => count(g.sim.state.grid.zone) > base.zone },
    { title: 'Beri tempat kerja', icon: 'shop', text: 'Tambah zona niaga atau tani, lalu pastikan listrik dan air cukup di Utilitas.', act: { label: 'Buka Utilitas', run: () => open('utilitas') } },
    { title: 'Pilih pekerjaanmu', icon: 'briefcase', text: 'Kamu memimpin kota dan tetap bisa bekerja sebagai apa saja. Tindakan profesi memberi uang dan reputasi.', act: { label: 'Buka Karier', run: () => ctx.openDock('karier') }, ok: () => !!g.player.career },
    { title: 'Naik ke era berikutnya', icon: 'flag', text: 'Lihat syaratnya di panel Kota. Tekan B untuk membangun rumahmu, H untuk hidup di dalamnya. Kota tetap berjalan.', act: { label: 'Buka panel Kota', run: () => ctx.openDock('kota') } },
  ];
  const el = h('section', { class: 'guide', 'aria-label': 'Panduan Mode Kota' });
  el.hidden = true;
  const finish = () => { step = -1; show(el, false); try { localStorage.setItem(DONE, '1'); } catch { /* diblokir */ } };
  function go(i: number): void {
    if (i >= STEPS.length) { finish(); return; }
    step = i;
    const s = STEPS[i], last = i === STEPS.length - 1;
    base = { road: count(g.sim.state.grid.road), zone: count(g.sim.state.grid.zone) };
    fill(el, h('div', { class: 'gd-h' }, h('ol', { class: 'rungs', 'aria-hidden': 'true' }, ...STEPS.map((_, k) => h('li', { class: k <= i ? 'on' : '' }))), h('small', { text: `Langkah ${i + 1} dari ${STEPS.length}` }), iconBtn({ label: 'Tutup panduan', icon: 'close', onclick: finish })),
      h('div', { class: 'gd-b' }, icon(s.icon), h('div', { role: 'status' }, h('strong', { text: s.title }), h('p', { text: s.text }))),
      h('div', { class: 'gd-f' }, s.act && btn({ label: s.act.label, class: 'primary', onclick: s.act.run }), h('span', { class: 'grow' }), btn({ label: last ? 'Selesai' : 'Lanjut', class: 'quiet', onclick: () => go(i + 1) })));
    setAttr(el, 'data-step', String(i)); show(el, true);
  }
  return {
    el,
    begin() { let seen = false; try { seen = localStorage.getItem(DONE) === '1'; } catch { /* diblokir */ } if (!seen && step < 0 && g.player.leader) go(0); },
    /** langkah yang sudah dikerjakan maju sendiri */
    check() { if (step === 0 || step === 1) if (STEPS[step].ok!()) go(step + 1); },
  };
}
