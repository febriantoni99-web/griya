/** Panel Karier: pekerjaan pemain, jenjang, tindakan profesi, usaha milik sendiri, dan jendela pilih pekerjaan. */
import type { Career, CareerAction, CityGame, FieldId } from '../../city/types';
import type { Id } from '../../contracts';
import type { Ctx, Part } from '../context';
import { btn, empty, fill, h, iconBtn, numField, row, section, selectField, switchField, type Child } from '../dom';
import { num, rupiah, rupiahShort } from '../format';
import { icon } from '../icons';
import { CATEGORY, bar, chip, EDU, effectChips, eraNote, findCareer, hm, live, order, signedRp, tryOut } from './kit';
import { simple } from './panels';

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const days = (d: number[]): string => (d.length === 7 ? 'setiap hari' : [...d].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((k) => HARI[k]).join(', '));
export const wage = (c: Career, rank: number): number => Math.round((c.salary * 1.25 ** rank) / 1000) * 1000;

/** Sisa jeda sebuah tindakan dalam menit kota; 0 = siap. */
const rest = (g: CityGame, a: CareerAction): number => { const last = g.player.used[a.id], now = g.sim.state.minutes; return last === undefined || last > now ? 0 : Math.max(0, last + a.hours * 60 - now); };
export const waitText = (m: number): string => (m >= 60 ? `${Math.ceil(m / 60)} jam lagi` : `${Math.ceil(m)} menit lagi`);
export const myActions = (g: CityGame): CareerAction[] => { const f = findCareer(g, g.player.career)?.field; return f ? g.actions.filter((a) => a.field === f) : []; };
/** Bangunan terpilih bila cocok untuk tindakan ini. */
function spot(g: CityGame, a: CareerAction): number | undefined {
  const b = g.selected?.building ? g.sim.state.buildings.get(g.selected.building) : undefined;
  return b && a.target?.includes(g.model(b.model)?.category ?? 'asal') ? b.id : undefined;
}
export const actionSig = (g: CityGame): string => `${g.player.career}|${g.player.rank}|${g.selected?.building}|${myActions(g).map((a) => { const r = rest(g, a); return `${r > 60 ? Math.ceil(r / 60) : Math.ceil(r / 10)}${tryOut(g, { t: 'act', action: a.id, building: spot(g, a) }).ok}`; }).join()}`;

const EITHER = new Intl.ListFormat('id', { type: 'disjunction' });
/** Satu tindakan profesi: alasan belum bisa dipakai selalu tertulis. */
export function actionRow(ctx: Ctx, a: CareerAction): HTMLElement {
  const g = ctx.game.city, c = findCareer(g, g.player.career), left = rest(g, a), at = spot(g, a), can = tryOut(g, { t: 'act', action: a.id, building: at }), pay = can.ok && can.personal ? -can.personal : a.pay;
  const why = g.player.rank < a.rank ? `Perlu jenjang ${c?.ranks[a.rank] ?? a.rank + 1}` : left ? waitText(left) : a.target && at === undefined ? `Pilih bangunan ${EITHER.format(a.target.map((t) => CATEGORY[t].label.toLowerCase()))} di peta` : can.ok ? '' : can.reason ?? 'Belum bisa';
  return h('article', { class: `rule ${why ? 'shut' : ''}` }, h('strong', { text: a.label }), h('p', { class: 'mute', text: a.description }),
    h('div', { class: 'chips' }, pay ? chip(signedRp(pay), 'wallet', pay > 0 ? 'up' : 'dn') : null, chip(`XP +${a.xp}`, 'star', 'up'), a.reputation ? chip(`Reputasi ${a.reputation > 0 ? '+' : '−'}${Math.abs(a.reputation)}`, 'crown', a.reputation > 0 ? 'up' : 'dn') : null, a.followers ? chip(`Pengikut +${num(a.followers, 0)}`, 'megaphone', 'up') : null, ...effectChips(a.effect)),
    h('div', { class: 'rule-f' }, h('small', { class: why ? 'warn-t' : '', text: why || `Jeda ${a.hours} jam` }), h('button', { class: 'btn', 'data-k': a.id, disabled: !!why, onclick: () => order(ctx, { t: 'act', action: a.id, building: at }, `${a.label} selesai.`) }, h('span', { text: 'Lakukan' }))));
}

export function careerPanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return simple(() => { const p = g.player; return `${actionSig(g)}|${Math.floor(p.xp)}|${Math.round(p.reputation)}|${Math.round(p.followers / 10)}|${p.earned}|${p.businesses.map((b) => `${b}${g.sim.state.buildings.get(b)?.workers}`).join()}|${g.sim.state.custom.length}`; }, () => {
    const p = g.player, c = findCareer(g, p.career), f = c && g.fields.find((q) => q.id === c.field), acts = myActions(g), shops = p.businesses.map((id) => g.sim.state.buildings.get(id)).filter((b) => !!b);
    const out: Child[] = [c ? h('div', { class: 'job', style: `--z:${f?.color ?? '#3a6151'}` }, h('small', { text: f?.name }), h('strong', { text: c.name }), h('p', { text: `${c.ranks[Math.min(p.rank, c.ranks.length - 1)]}, jenjang ${p.rank + 1} dari ${c.ranks.length}` }), h('ol', { class: 'rungs', 'aria-hidden': 'true' }, ...c.ranks.map((_, i) => h('li', { class: i <= p.rank ? 'on' : '' }))))
      : empty('briefcase', 'Belum punya pekerjaan', 'Pilih salah satu dari puluhan pekerjaan di kota ini.'),
    btn({ label: c ? 'Ganti pekerjaan' : 'Pilih pekerjaan', icon: 'briefcase', class: c ? 'wide' : 'wide primary', onclick: () => careerDialog(ctx) })];
    if (c) out.push(row('Gaji per hari', rupiah(wage(c, p.rank))), row('Jam kerja', `${hm(c.start)} sampai ${hm(c.end)}${c.atHome ? ', dari rumah' : ''}`), row('Hari kerja', days(c.days)));
    out.push(row('Pengalaman', `${num(Math.floor(p.xp), 0)} XP`), bar('Reputasi', p.reputation / 100, String(Math.round(p.reputation))));
    if (p.followers >= 1 || c?.field === 'influencer') out.push(row('Pengikut', num(p.followers, 0)));
    if (p.earned) out.push(row('Pendapatan dari kota', rupiahShort(p.earned)));
    if (acts.length) out.push(section('Tindakan profesi', ...acts.map((a) => actionRow(ctx, a))));
    out.push(section('Usaha milikmu', ...(shops.length ? shops.map((b) => h('div', { class: 'bill' }, h('div', {}, h('strong', { text: g.model(b.model)?.name ?? 'Usaha' }), h('small', { text: `${b.workers} pekerja, tingkat ${b.level}` })), iconBtn({ label: 'Lihat di peta', icon: 'focus', onclick: () => { g.select({ building: b.id }); g.focus({ building: b.id }); } }))) : [h('p', { class: 'mute', text: 'Klik toko, kantor, atau pabrik di peta, lalu pilih Beli usaha. Untungnya masuk ke uang keluarga.' })])));
    return out;
  });
}

/* ------------------------------------------------------------------ jendela pilih pekerjaan */
export function careerDialog(ctx: Ctx): void {
  const g = ctx.game.city;
  let field: FieldId | '' = findCareer(g, g.player.career)?.field ?? '', query = '', making = false;
  const search = h('input', { type: 'search', placeholder: 'Cari pekerjaan', 'aria-label': 'Cari pekerjaan', oninput: () => { query = search.value.trim().toLowerCase(); making = false; draw(); } });
  const nav = h('div', { class: 'jd-f', role: 'group', 'aria-label': 'Bidang' }), list = h('div', { class: 'jd-l' }), count = h('span', { class: 'mute', 'aria-live': 'polite' });
  const match = (c: Career) => (query ? `${c.name} ${g.fields.find((f) => f.id === c.field)?.name}`.toLowerCase().includes(query) : !field || c.field === field);
  async function take(c: Career): Promise<void> {
    if (order(ctx, { t: 'career', id: c.id }, `Pekerjaanmu sekarang: ${c.name}.`).ok) close();
  }
  function card(c: Career): HTMLElement {
    const mine = c.id === g.player.career, shut = c.era > g.sim.state.era, own = g.sim.state.custom.find((q) => q.id === c.id);
    const can = mine ? null : tryOut(g, { t: 'career', id: c.id });
    return h('article', { class: `jcard ${shut ? 'shut' : ''} ${mine ? 'mine' : ''}` }, h('div', {}, h('strong', { text: c.name }), h('small', { text: `${hm(c.start)} sampai ${hm(c.end)}, ${days(c.days)}${c.atHome ? ', dari rumah' : ''}` }), (own || c.edu > 0) && h('small', { text: own ? `Buatan ${g.sim.state.players[own.by]?.name ?? 'pemain'}` : `Umumnya lulusan ${EDU[c.edu].toLowerCase()}` })),
      h('b', { text: `${rupiahShort(c.salary)}/hari` }), mine ? chip('Pekerjaanmu', 'check') : shut ? h('span', { class: 'mc-lock' }, icon('lock'), eraNote(c.era)) : h('button', { class: 'btn', disabled: !can!.ok, 'data-tip': can!.ok ? undefined : can!.reason, 'aria-label': `Ambil pekerjaan ${c.name}`, onclick: () => void take(c) }, h('span', { text: 'Ambil' })));
  }
  function form(): Child[] {
    const name = h('input', { type: 'text', class: 'text', maxlength: 40, id: 'jd-n', placeholder: 'Misalnya Pembuat Layang-layang' });
    let f: FieldId = field || 'freelance', salary = 250_000, start = 8, end = 16, home = false;
    const save = () => {
      const n = name.value.trim();
      if (n.length < 3) { ctx.over.toast('Beri nama pekerjaan minimal 3 huruf.', 'bad'); name.focus(); return; }
      if (end <= start) { ctx.over.toast('Jam selesai harus setelah jam mulai.', 'bad'); return; }
      const id: Id = `khusus_${n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'kerja'}_${(Date.now() % 1e6).toString(36)}`;
      if (!order(ctx, { t: 'careerNew', career: { id, name: n, field: f, salary, start, end, atHome: home } }, `Pekerjaan ${n} dibuat.`).ok) return;
      making = false; field = f; query = search.value = '';
      if (ctx.online) { setTimeout(draw, 800); return; }
      const made = findCareer(g, id);
      if (made) void take(made); else draw();
    };
    return [h('div', { class: 'jd-form' }, h('h3', { text: 'Buat pekerjaan sendiri' }), h('label', { class: 'stack', for: 'jd-n' }, h('span', { text: 'Nama pekerjaan' }), name),
      selectField('Bidang', g.fields.map((q) => ({ value: q.id, label: q.name })), f, (v) => { f = v as FieldId; }).el, h('p', { class: 'mute', text: 'Bidang menentukan tindakan profesi yang bisa kamu lakukan.' }),
      numField({ label: 'Gaji per hari (Rp)', step: 25_000, min: 50_000, max: 1_500_000, digits: 0, value: salary, oncommit: (v) => { salary = v; } }).el, numField({ label: 'Mulai pukul', step: 1, min: 0, max: 23, digits: 1, value: start, oncommit: (v) => { start = v; } }).el, numField({ label: 'Selesai pukul', step: 1, min: 1, max: 24, digits: 1, value: end, oncommit: (v) => { end = v; } }).el,
      switchField('Bekerja dari rumah', home, (v) => { home = v; }, 'home').el, h('div', { class: 'pair' }, btn({ label: 'Batal', onclick: () => { making = false; draw(); } }), btn({ label: 'Buat pekerjaan', class: 'primary', onclick: save })))];
  }
  function draw(): void {
    const all = g.careers();
    live(nav, `${field}|${query}|${all.length}`, () => [{ id: '' as const, name: 'Semua bidang', color: '#f5eddc' }, ...g.fields].map((f) => h('button', { 'data-k': `f${f.id}`, 'aria-pressed': !query && field === f.id, style: `--z:${f.color}`, onclick: () => { field = f.id; query = search.value = ''; making = false; draw(); list.scrollTop = 0; } }, h('i'), h('span', { text: f.name }), h('small', { text: String(f.id ? all.filter((c) => c.field === f.id).length : all.length) }))));
    const l = all.filter(match).sort((a, b) => a.era - b.era || a.salary - b.salary), about = !query && g.fields.find((f) => f.id === field);
    count.textContent = making ? '' : `${l.length} pekerjaan`;
    fill(list, ...(making ? form() : [about && h('p', { class: 'mute', text: about.description }), ...(l.length ? l.map(card) : [empty('search', 'Tidak ada yang cocok', 'Coba kata lain, atau buat pekerjaan sendiri.')])]));
    if (making) list.querySelector('input')?.focus();
  }
  const close = ctx.over.dialog('Pilih pekerjaan', [h('div', { class: 'jd-top' }, h('div', { class: 'search' }, icon('search'), search), count), h('div', { class: 'jd' }, nav, list)], {
    class: 'jobs', footer: (c) => [g.player.career && btn({ label: 'Berhenti bekerja', class: 'quiet', onclick: () => { if (order(ctx, { t: 'career', id: null }, 'Kamu berhenti bekerja.').ok) c(); } }), h('span', { class: 'grow' }), btn({ label: 'Buat pekerjaan sendiri', icon: 'plus', onclick: () => { making = true; draw(); } })],
  });
  draw();
  search.focus();
}
