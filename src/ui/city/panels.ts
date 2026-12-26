/** Panel pemerintahan kota: ringkasan, anggaran, kebijakan, proyek, misi, dan kabar. */
import { ERAS, SERVICES, ZONES, type CityState } from '../../city/types';
import type { Ctx, Dirty, Part } from '../context';
import { btn, empty, h, iconBtn, row, section, setText, switchField, type Child } from '../dom';
import { clock, dayOf, moodWord, num, rupiah, rupiahShort } from '../format';
import { icon } from '../icons';
import { bar, chip, claimable, dailyNet, effectChips, eraNote, leaderOf, leaderTitle, live, lockNote, order, pendingEvents, SERVICE, signedRp, slider, tryOut, ZONE } from './kit';

type Render = (d: ReadonlySet<Dirty>) => void;
export const make = (render: (el: HTMLElement) => Render): Part => { const el = h('div', { class: 'panel-b' }); return { el, render: render(el) }; };
/** Panel yang dibangun ulang hanya bila tanda tangannya berubah. */
export const simple = (sig: () => string, build: () => Child[]): Part => make((el) => (d) => { if (d.has('city') || d.has('cityNet') || d.has('mode')) live(el, sig(), build); });

/* ------------------------------------------------------------------ grafik */
type Point = CityState['history'][number];
/** Satu ukuran satu grafik: garis tipis, titik akhir, nilai per hari saat ditunjuk. Angka sekarang tertulis di judul. */
function spark(label: string, pts: Point[], pick: (p: Point) => number, text: (n: number) => string, min?: number): HTMLElement {
  const W = 260, H = 48, v = pts.map(pick), lo = Math.min(min ?? Infinity, ...v), hi = Math.max(...v, lo + 1), n = v.length;
  const x = (i: number) => 5 + (i / Math.max(1, n - 1)) * (W - 10), y = (q: number) => H - 6 - ((q - lo) / (hi - lo)) * (H - 12), now = h('b', { text: text(v[n - 1]) }), when = h('small', { text: `${n} hari terakhir` });
  const t = document.createElement('template'), line = v.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q).toFixed(1)}`).join('');
  t.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="sp-0" d="M0 ${H - 0.5}H${W}"/><path class="sp-a" d="${line}L${x(n - 1).toFixed(1)} ${H}L${x(0)} ${H}Z"/><path class="sp-l" d="${line}"/><path class="sp-x" d=""/><circle class="sp-d" r="3.500" cx="${x(n - 1).toFixed(1)}" cy="${y(v[n - 1]).toFixed(1)}"/></svg>`;
  const svg = t.content.firstChild as SVGSVGElement, cross = svg.querySelector('.sp-x')!, dot = svg.querySelector('.sp-d')!;
  const at = (i: number, hover: boolean) => { cross.setAttribute('d', hover ? `M${x(i).toFixed(1)} 0V${H}` : ''); dot.setAttribute('cx', x(i).toFixed(1)); dot.setAttribute('cy', y(v[i]).toFixed(1)); setText(now, text(v[i])); setText(when, hover ? `Hari ${pts[i].day}` : `${n} hari terakhir`); };
  const box = h('div', { class: 'spark', role: 'img', 'aria-label': `${label} ${n} hari terakhir: dari ${text(v[0])} menjadi ${text(v[n - 1])}, terendah ${text(Math.min(...v))}, tertinggi ${text(Math.max(...v))}` }, h('div', { class: 'sp-h' }, h('span', { text: label }), now, when), svg);
  box.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(); at(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))), true); });
  box.addEventListener('pointerleave', () => at(n - 1, false));
  return box;
}

/* ------------------------------------------------------------------ kota */
export function cityPanel(ctx: Ctx, openEvent: (uid: number) => void): Part {
  const g = ctx.game.city;
  return make((el) => {
    const head = h('div'), charts = h('div', { class: 'sec' }), rest = h('div', { class: 'stackg' });
    el.append(head, rest, charts);
    return (d) => {
      if (!(d.has('city') || d.has('cityNet') || d.has('mode'))) return;
      const s = g.sim.state, st = s.stats, req = g.sim.requirements(), ev = pendingEvents(g), boss = leaderOf(g), r = Math.round;
      live(head, `${s.name}${s.era}${boss?.name}${g.player.leader}${ev.map((e) => `${e.uid}:${Math.ceil((e.until - s.minutes) / 60)}`).join()}${req?.items.map((i) => `${i.label}${r(i.now)}/${i.need}`).join()}`, () => [
        h('div', { class: 'cname' }, h('div', {}, h('h3', { text: s.name }), h('small', { text: `Era ${ERAS[s.era]}. ${boss ? `${leaderTitle(g)}: ${boss.id === g.me ? 'kamu' : boss.name}` : 'Belum ada pemimpin'}` })),
          g.player.leader && iconBtn({ label: 'Ganti nama kota', icon: 'pen', onclick: async () => { const n = await ctx.over.ask('Ganti nama kota', 'Nama kota', s.name, 'Ganti'); if (n) order(ctx, { t: 'rename', name: n }); } })),
        ...ev.map((e) => { const q = g.events.find((x) => x.id === e.id)!; return h('button', { class: `evt ${q.tone}`, 'data-k': `e${e.uid}`, onclick: () => openEvent(e.uid) }, icon(q.tone === 'bad' ? 'warn' : 'bell'), h('span', {}, h('strong', { text: q.name }), h('small', { text: `Perlu keputusan, sisa ${Math.max(1, Math.ceil((e.until - s.minutes) / 60))} jam` })), icon('right')); }),
        req ? section(`Menuju era ${ERAS[req.era]}`, ...req.items.map((i) => { const q = bar(i.label, i.need ? i.now / i.need : 1, '', i.ok ? 'ok' : 'low'); q.classList.add('req'); q.classList.toggle('done', i.ok); q.lastElementChild!.replaceWith(h('b', {}, i.ok ? icon('check') : null, h('span', { text: i.ok ? 'Terpenuhi' : `${numS(i.now)} dari ${numS(i.need)}` }))); return q; })) : section('Era Metropolitan', h('p', { class: 'mute', text: 'Kota ini sudah mencapai era tertinggi. Jaga kebahagiaan warganya.' })),
      ]);
      const res = (label: string, used: number, made: number, unit: string) => row(label, `${num(used, 0)} dari ${num(made, 0)}${unit}`, used > made ? 'alert' : '');
      live(rest, [st.population, st.families, st.workers, st.jobs, st.unemployed, st.students, r(st.happiness), r(st.aman), r(st.sehat), r(st.didik), r(st.bersih), r(st.lancar), r(st.wisata), r(st.power.used), r(st.power.made), r(st.water.used), r(st.water.made), r(st.waste.made), r(st.waste.capacity)].join(), () => [
        section('Mutu hidup', ...([['Kebahagiaan', st.happiness], ['Keamanan', st.aman], ['Kesehatan', st.sehat], ['Pendidikan', st.didik], ['Kebersihan', st.bersih], ['Lalu lintas', st.lancar], ['Wisata', st.wisata]] as [string, number][]).map(([k, v]) => bar(k, v / 100, String(r(v))))),
        section('Warga dan kerja', row('Keluarga', num(st.families, 0)), row('Pekerja', num(st.workers, 0)), row('Lowongan kerja', `${num(Math.max(0, st.jobs - st.workers), 0)} dari ${num(st.jobs, 0)}`), row('Menganggur', num(st.unemployed, 0), st.unemployed > st.population * 0.12 ? 'alert' : ''), row('Pelajar', num(st.students, 0))),
        section('Pasokan', res('Listrik', st.power.used, st.power.made, ' kW'), res('Air', st.water.used, st.water.made, ' m³'), res('Sampah', st.waste.made, st.waste.capacity, ' ton')),
      ]);
      const pts = s.history.slice(-30), last = pts.at(-1);
      live(charts, `${pts.length}${last?.day}${last?.population}`, () => [h('h3', { text: 'Perkembangan' }), ...(pts.length > 1 ? [spark('Penduduk', pts, (p) => p.population, (n) => num(n, 0)), spark('Kas kota', pts, (p) => p.treasury, rupiahShort), spark('Kebahagiaan', pts, (p) => p.happiness, (n) => num(n, 0), 0)] : [h('p', { class: 'mute', text: 'Grafik muncul setelah kota berjalan dua hari.' })])]);
    };
  });
}
/** angka syarat era: jutaan ditulis pendek */
const numS = (n: number): string => (Math.abs(n) >= 1e6 ? rupiahShort(n) : num(n, 0));

/* ------------------------------------------------------------------ anggaran */
const LOANS = [50e6, 100e6, 250e6, 500e6, 1e9, 2.5e9, 5e9, 10e9, 25e9, 50e9, 100e9];
export function budgetPanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return make((el) => {
    const top = h('div'), lock = h('div'), lines = h('div', { class: 'sec' }), loans = h('div', { class: 'sec' });
    const tax = ZONES.map((z) => ({ z, c: slider({ label: ZONE[z].label, icon: ZONE[z].icon, min: 0, max: 25, step: 1, value: g.sim.state.taxes[z], show: (v) => `${v}%`, oncommit: (value) => order(ctx, { t: 'tax', zone: z, value }).ok }) }));
    const fund = SERVICES.map((q) => ({ q, c: slider({ label: SERVICE[q].label, icon: SERVICE[q].icon, min: 50, max: 150, step: 5, value: g.sim.state.funding[q], show: (v) => `${v}%`, oncommit: (value) => order(ctx, { t: 'fund', service: q, value }).ok }) }));
    el.append(top, lock, section('Pajak per zona', h('p', { class: 'mute', text: 'Pajak tinggi mengisi kas, tetapi warga dan usaha lebih enggan datang.' }), ...tax.map((t) => t.c.el)), section('Dana layanan', h('p', { class: 'mute', text: 'Di atas 100% layanan lebih kuat dan lebih mahal.' }), ...fund.map((t) => t.c.el)), loans, lines);
    return (d) => {
      if (!(d.has('city') || d.has('cityNet') || d.has('mode'))) return;
      const s = g.sim.state, net = dailyNet(g), boss = g.player.leader;
      live(top, `${Math.round(s.treasury / 1e4)}|${Math.round(net)}`, () => [h('div', { class: 'big' }, h('small', { text: 'Kas kota' }), h('strong', { class: s.treasury < 0 ? 'neg' : '', text: rupiah(s.treasury) })), row('Hasil per hari', signedRp(net), net < 0 ? 'alert' : '')]);
      live(lock, `${boss}`, () => [!boss && lockNote(ctx, 'Pajak, dana, dan pinjaman diatur oleh pemimpin.')]);
      for (const t of tax) { t.c.set(s.taxes[t.z]); t.c.lock(!boss); }
      for (const t of fund) { t.c.set(s.funding[t.q]); t.c.lock(!boss); }
      live(lines, s.budget.map((b) => `${b.id}${Math.round(b.amount)}`).join(), () => {
        const l = [...s.budget].filter((b) => b.amount).sort((a, b) => b.amount - a.amount), sum = (f: (n: number) => boolean) => l.filter((b) => f(b.amount)).reduce((t, b) => t + b.amount, 0);
        const part = (title: string, total: number, f: (n: number) => boolean) => { const q = l.filter((b) => f(b.amount)); return q.length > 0 && h('div', { class: 'ledger' }, h('h4', { text: `${title}, ${rupiahShort(total)} per hari` }), ...q.map((b) => h('div', { class: `entry ${b.amount > 0 ? 'in' : 'out'}` }, h('span', { text: b.label }), h('b', { text: signedRp(b.amount) })))); };
        return [h('h3', { text: 'Rincian harian' }), ...(l.length ? [part('Masuk', sum((n) => n > 0), (n) => n > 0), part('Keluar', -sum((n) => n < 0), (n) => n < 0)] : [h('p', { class: 'mute', text: 'Rincian muncul setelah hari pertama selesai.' })])];
      });
      // tiga jumlah terbesar yang masih diberikan bank; bila tidak ada, tampilkan yang terkecil beserta alasannya
      const every = LOANS.map((amount) => ({ amount, c: tryOut(g, { t: 'loan', amount }) })), fit = every.filter((o) => o.c.ok), offers = fit.length ? fit.slice(-3) : every.slice(0, 3);
      live(loans, `${boss}${s.loans.map((l) => `${l.id}:${Math.round(l.left / 1e5)}`).join()}${offers.map((o) => `${o.c.ok}${o.c.reason}`).join()}`, () => [h('h3', { text: 'Pinjaman' }),
        ...s.loans.map((l) => h('div', { class: 'bill' }, h('div', {}, h('strong', { text: `Sisa ${rupiahShort(l.left)}` }), h('small', { text: `Cicilan ${rupiahShort(l.daily)} per hari` })), btn({ label: 'Lunasi', disabled: !boss || !tryOut(g, { t: 'repay', id: l.id }).ok, onclick: () => order(ctx, { t: 'repay', id: l.id }, 'Pinjaman lunas.') }))),
        !s.loans.length && h('p', { class: 'mute', text: 'Kota tidak punya utang.' }),
        h('div', { class: 'trio' }, ...offers.map((o) => h('button', { class: 'btn', 'data-k': `l${o.amount}`, disabled: !boss || !o.c.ok, 'data-tip': o.c.ok ? 'Pinjam dari bank kota' : o.c.reason, onclick: async () => { if (await ctx.over.confirm(`Pinjam ${rupiahShort(o.amount)}?`, 'Uangnya masuk ke kas hari ini. Cicilan beserta bunga dipotong setiap hari sampai lunas.', 'Pinjam')) order(ctx, { t: 'loan', amount: o.amount }, 'Pinjaman masuk ke kas kota.'); } }, h('span', { text: rupiahShort(o.amount) })))),
        boss && !offers.some((o) => o.c.ok) && h('p', { class: 'mute', text: offers[0].c.reason ?? 'Bank belum bisa memberi pinjaman lagi.' })]);
    };
  });
}

/* ------------------------------------------------------------------ kebijakan */
export function policyPanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return simple(() => `${g.sim.state.policies.join()}|${g.sim.state.era}|${g.player.leader}`, () => {
    const s = g.sim.state, boss = g.player.leader, sorted = [...g.policies].sort((a, b) => a.era - b.era);
    return [!boss && lockNote(ctx, 'Kebijakan ditetapkan oleh pemimpin.'), h('p', { class: 'mute', text: `${s.policies.length} kebijakan berlaku.` }), ...sorted.map((p) => {
      const on = s.policies.includes(p.id), shut = p.era > s.era;
      const sw = switchField(p.name, on, (v) => { if (!order(ctx, { t: 'policy', id: p.id, on: v }).ok) sw.set(!v); });
      (sw.el as HTMLButtonElement).disabled = !boss || shut; sw.el.dataset.k = p.id;
      return h('article', { class: `rule ${shut ? 'shut' : ''}` }, sw.el, h('p', { class: 'mute', text: p.description }), shut ? h('span', { class: 'mc-lock' }, icon('lock'), eraNote(p.era)) : h('div', { class: 'chips' }, chip(p.daily ? `${signedRp(-p.daily)}/hari` : 'Tanpa biaya', 'coin', p.daily > 0 ? 'dn' : ''), ...effectChips(p.effect), ...Object.entries(p.demand ?? {}).map(([z, v]) => chip(`Minat ${ZONE[z as keyof typeof ZONE].label.toLowerCase()} ${v! > 0 ? 'naik' : 'turun'}`, ZONE[z as keyof typeof ZONE].icon, v! > 0 ? 'up' : 'dn'))));
    })];
  });
}

/* ------------------------------------------------------------------ proyek */
export function projectPanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return simple(() => { const s = g.sim.state; return `${s.projects.map((p) => `${p.id}${Math.ceil(p.daysLeft)}`).join()}|${s.finished.join()}|${s.era}|${g.player.leader}|${g.projects.map((p) => Number(tryOut(g, { t: 'project', id: p.id }).ok)).join('')}`; }, () => {
    const s = g.sim.state, boss = g.player.leader, name = (id: string) => g.projects.find((p) => p.id === id)?.name ?? id;
    const run = s.projects.map((a) => ({ a, p: g.projects.find((p) => p.id === a.id)! })).filter((x) => x.p), rest = g.projects.filter((p) => !s.finished.includes(p.id) && !s.projects.some((a) => a.id === p.id)).sort((a, b) => a.era - b.era || a.cost - b.cost);
    const facts = (p: (typeof rest)[number]) => h('div', { class: 'chips' }, chip(`${p.days} hari`, 'clock'), p.income ? chip(`${signedRp(p.income)}/hari`, 'coin', 'up') : null, ...effectChips(p.effect));
    return [!boss && lockNote(ctx, 'Proyek besar dimulai oleh pemimpin.'),
      run.length > 0 && section('Sedang dikerjakan', ...run.map(({ a, p }) => h('article', { class: 'rule' }, h('strong', { text: p.name }), bar('Kemajuan', 1 - a.daysLeft / p.days, `${Math.ceil(a.daysLeft)} hari`, 'ok')))),
      section('Bisa dimulai', ...rest.map((p) => {
        const c = tryOut(g, { t: 'project', id: p.id }), shut = p.era > s.era, need = (p.needs ?? []).filter((n) => !s.finished.includes(n));
        const why = shut ? eraNote(p.era) : need.length ? `Selesaikan dulu ${need.map(name).join(' dan ')}` : '';
        return h('article', { class: `rule ${why ? 'shut' : ''}` }, h('strong', { text: p.name }), h('p', { class: 'mute', text: p.description }), why ? h('span', { class: 'mc-lock' }, icon('lock'), why) : facts(p),
          !why && h('div', { class: 'rule-f' }, h('b', { text: rupiahShort(p.cost) }), !c.ok && boss && h('small', { class: 'warn-t', text: c.reason }), h('button', { class: 'btn primary', 'data-k': p.id, disabled: !boss || !c.ok, onclick: () => order(ctx, { t: 'project', id: p.id }, `${p.name} mulai dikerjakan.`) }, h('span', { text: 'Mulai' }))));
      }), !rest.length && h('p', { class: 'mute', text: 'Semua proyek sudah selesai atau sedang berjalan.' })),
      s.finished.length > 0 && section('Sudah selesai', ...s.finished.map((id) => h('div', { class: 'done-row' }, icon('check'), h('span', { text: name(id) }))))];
  });
}

/* ------------------------------------------------------------------ misi */
export function missionPanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return simple(() => g.sim.state.missions.map((m) => `${m.id}${Math.round(m.progress)}/${m.goal}${m.done}${m.claimed}`).join() + g.player.leader, () => {
    const s = g.sim.state, all = s.missions.map((m) => ({ m, q: g.missions.find((x) => x.id === m.id)! })).filter((x) => x.q);
    const ready = claimable(g).length, open = all.filter((x) => !x.m.claimed).sort((a, b) => Number(b.m.done) - Number(a.m.done)), old = all.filter((x) => x.m.claimed);
    if (!all.length) return [empty('flag', 'Belum ada misi', 'Misi pemimpin muncul saat kota berkembang.')];
    return [h('p', { class: 'mute', text: ready ? `${ready} hadiah siap diambil.` : 'Selesaikan misi untuk mendapat kas dan reputasi.' }), ...open.map(({ m, q }) => h('article', { class: `rule ${m.done ? 'ready' : ''}` }, h('strong', { text: q.title }), h('p', { class: 'mute', text: q.text }),
      bar('Kemajuan', m.progress / m.goal, `${numS(Math.min(m.progress, m.goal))}/${numS(m.goal)}`, 'ok'),
      h('div', { class: 'rule-f' }, h('div', { class: 'chips' }, chip(rupiahShort(q.reward), 'coin', 'up'), chip(`Reputasi +${num(q.reputation, 0)}`, 'star', 'up')), m.done && h('button', { class: 'btn primary', 'data-k': m.id, disabled: !g.player.leader, 'data-tip': g.player.leader ? undefined : 'Diambil oleh pemimpin kota', onclick: () => order(ctx, { t: 'claim', mission: m.id }, `Hadiah ${rupiahShort(q.reward)} masuk ke kas kota.`) }, h('span', { text: 'Ambil hadiah' }))))),
      old.length > 0 && section('Sudah diambil', ...old.map(({ q }) => h('div', { class: 'done-row' }, icon('check'), h('span', { text: q.title }))))];
  });
}

/* ------------------------------------------------------------------ kabar */
export function newsPanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return simple(() => `${g.sim.state.news.length}${g.sim.state.news.reduce((m, n) => Math.max(m, n.id), 0)}`, () => {
    const list = [...g.sim.state.news].sort((a, b) => b.at - a.at || b.id - a.id);
    return list.length ? [h('p', { class: 'mute', text: `Kebahagiaan warga: ${moodWord(g.sim.state.stats.happiness).toLowerCase()}. Klik kabar untuk melihat tempatnya.` }), h('ul', { class: 'list' }, ...list.map((n) => {
      const kids = [icon(n.tone === 'bad' ? 'warn' : n.tone === 'good' ? 'check' : 'info'), h('span', {}, n.text, h('small', { text: `Hari ${dayOf(n.at)}, ${clock(n.at)}` }))];
      return h('li', {}, n.x === undefined || n.z === undefined ? h('div', { class: `news ${n.tone}` }, ...kids) : h('button', { class: `news go ${n.tone}`, 'data-k': `n${n.id}`, onclick: () => g.focus({ x: n.x, z: n.z }) }, ...kids, icon('focus', 'end')));
    }))] : [empty('bell', 'Belum ada kabar', 'Kejadian di kota akan muncul di sini.')];
  });
}
