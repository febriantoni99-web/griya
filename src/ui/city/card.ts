/** Kartu bangunan atau warga yang sedang dipilih, di tempat yang sama dengan laci alat. */
import { linkedStations, railLines, ridership, stationKind } from '../../city/rel';
import { HOME_MODELS, homeStage, type Building, type Citizen } from '../../city/types';
import type { Ctx, Dirty, Part } from '../context';
import { btn, h, iconBtn, row, section, setAttr, setText, show, type Child } from '../dom';
import { moodWord, num, rupiah, rupiahShort } from '../format';
import { icon } from '../icons';
import { actionRow, actionSig, myActions } from './career';
import { ACTIVITY, bar, buildingName, CATEGORY, chip, EDU, figureOf, jobOf, live, modelChips, order, photo, STAGE, tryOut } from './kit';
import { face, goSee } from './people';

export interface CityCard extends Part { frame(): void; readonly open: boolean }

export function createCityCard(ctx: Ctx): CityCard {
  const g = ctx.game.city;
  let follow: number | null = null, sig = '', more = false, last = '';
  const body = h('div', { class: 'cc-b' }), progT = h('b'), progI = h('i'), prog = h('div', { class: 'cc-prog' }, h('span'), progT, h('span', { class: 'track' }, progI));
  const el = h('section', { class: 'hud ccard', 'aria-label': 'Rincian pilihan' }, body);
  el.hidden = true;
  const close = () => { follow = null; g.select(null); };
  const head = (pic: HTMLElement, title: string, sub: string) => h('div', { class: 'cc-h' }, pic, h('div', {}, h('strong', { text: title }), h('small', { text: sub })), iconBtn({ label: 'Tutup rincian', icon: 'close', onclick: close }));

  function building(b: Building): void {
    const s = g.sim.state, m = g.model(b.model), home = HOME_MODELS.find((q) => q.id === b.model), name = m?.name ?? home?.name ?? 'Bangunan', cat = m?.category ?? 'hunian';
    const owner = b.owner ? s.players[b.owner] : undefined, mine = b.owner === g.me, folk = b.progress < 1 && !b.from ? [] : g.sim.people(b.id);
    const homes = m?.homes ?? home?.homes ?? 0, jobs = m?.jobs ?? 0, acts = myActions(g).filter((a) => a.target?.includes(cat));
    const deal = mine ? tryOut(g, { t: 'sell', building: b.id }) : b.zone && b.zone !== 'rumah' && b.zone !== 'apartemen' && !b.owner && b.progress >= 1 ? tryOut(g, { t: 'buy', building: b.id }) : null;
    const lines = stationKind(b.model) ? railLines(s.grid, s.buildings.values()) : null, stops = lines ? linkedStations(lines).get(b.id) ?? 0 : 0, riders = stops ? ridership(s.buildings.values(), lines!).get(b.id) ?? 0 : 0;
    const next = `b${b.id}|${stops}|${riders}|${b.model}|${b.level}|${b.progress >= 1}|${homeStage(b.progress)}|${b.families}|${b.workers}|${Math.round(b.happy / 3)}|${b.powered}${b.watered}${b.abandoned}${b.fire > 0}|${b.owner}|${more}|${g.player.leader}|${folk.length}${folk.slice(0, more ? 60 : 5).map((c) => c.id + g.sim.activity(c)).join()}|${deal?.ok}${deal?.personal}${deal?.reason}|${acts.length ? actionSig(g) : ''}`;
    live(body, next, () => {
      const st: Child[] = [];
      if (b.fire > 0) st.push(chip('Terbakar', 'fire', 'dn'));
      if (b.abandoned) st.push(chip('Ditinggalkan', 'warn', 'dn'));
      if (b.progress >= 1 && cat !== 'asal') st.push(b.powered ? chip('Listrik', 'bolt', 'up') : chip('Tanpa listrik', 'bolt', 'dn'), b.watered ? chip('Air', 'drop', 'up') : chip('Tanpa air', 'drop', 'dn'));
      const actions: Child[] = [btn({ label: 'Lihat', icon: 'focus', onclick: () => g.focus({ building: b.id }) })];
      if (g.player.leader && cat !== 'asal') actions.push(btn({ label: 'Gusur', icon: 'dozer', onclick: async () => {
        const cmd = { t: 'bulldoze', rect: { x0: b.x, z0: b.z, x1: b.x + b.w - 1, z1: b.z + b.d - 1 } } as const, c = tryOut(g, cmd);
        if (!c.ok) { ctx.over.toast(c.reason ?? 'Tidak bisa digusur.', 'bad'); return; }
        if (await ctx.over.confirm(`Gusur ${name}?`, `${b.families ? `${b.families} keluarga harus mencari rumah baru. ` : b.workers ? `${b.workers} orang kehilangan tempat kerja. ` : ''}${c.cost > 0 ? `Biaya ${rupiah(c.cost)} dari kas kota.` : 'Bangunan hilang selamanya.'}`, 'Gusur', true)) order(ctx, cmd);
      } }));
      return [head(photo(ctx, b.model, CATEGORY[cat].icon, 'cc-pic'), name, `${CATEGORY[cat].label}, tingkat ${b.level}`),
        b.progress < 1 && prog, st.length > 0 && h('div', { class: 'chips' }, ...st),
        b.progress >= 1 && (b.families > 0 || b.workers > 0) && bar('Suasana', b.happy / 100, moodWord(b.happy)),
        homes > 0 && row('Penghuni', `${b.families} dari ${homes} keluarga`), jobs > 0 && row('Pekerja', `${num(b.workers, 0)} dari ${num(jobs, 0)}`), lines && b.progress >= 1 && row('Jalur', stops ? `Tersambung ${stops} stasiun` : 'Belum tersambung rel'), stops > 0 && row('Penumpang', `${num(riders, 0)} orang/hari`), row('Pemilik', mine ? 'Kamu' : owner?.name ?? (b.zone ? 'Warga kota' : cat === 'asal' ? 'Kampung asal' : 'Pemerintah kota')),
        m && !b.zone && m.upkeep > 0 && row('Biaya rawat', `${rupiahShort(m.upkeep)}/hari`), m && !b.zone && h('div', { class: 'chips' }, ...modelChips(m)),
        h('div', { class: 'pair' }, ...actions),
        deal && h('div', { class: 'cc-deal' }, btn({ label: mine ? `Jual, terima ${rupiahShort(-deal.personal)}` : `Beli usaha, ${rupiahShort(deal.personal)}`, icon: 'wallet', class: 'wide', disabled: !deal.ok, onclick: async () => {
          if (await ctx.over.confirm(mine ? `Jual ${name}?` : `Beli ${name}?`, mine ? `Kamu menerima ${rupiah(-deal.personal)}.` : `Dibayar ${rupiah(deal.personal)} dari uang keluargamu. Keuntungannya masuk setiap hari.`, mine ? 'Jual' : 'Beli')) order(ctx, mine ? { t: 'sell', building: b.id } : { t: 'buy', building: b.id }, mine ? `${name} terjual.` : `${name} sekarang milikmu.`);
        } }), !deal.ok && h('small', { class: 'warn-t', text: deal.reason })),
        acts.length > 0 && section('Tindakan profesimu', ...acts.map((a) => actionRow(ctx, a))),
        folk.length > 0 && section(jobs && !homes ? 'Yang bekerja di sini' : 'Yang tinggal di sini', ...folk.slice(0, more ? 60 : 5).map((c) => h('button', { class: 'folk-b', 'data-k': `p${c.id}`, 'data-tip': 'Ikuti dengan kamera', onclick: () => track(c.id) }, face(g, c), h('span', {}, h('strong', { text: c.name }), h('small', { text: ACTIVITY[g.sim.activity(c)] })), icon('focus', 'end'))),
          folk.length > 5 && h('button', { class: 'link', 'data-k': 'more', onclick: () => { more = !more; ctx.mark('citySel'); }, text: more ? 'Tampilkan sedikit' : `Tampilkan semua (${folk.length})` }))];
    });
    if (b.progress < 1) { setText(prog.firstElementChild as HTMLElement, b.from ? 'Naik tingkat' : `Tahap: ${STAGE[homeStage(b.progress)]}`); setText(progT, `${Math.floor(b.progress * 100)}%`); progI.style.width = `${b.progress * 100}%`; }
  }

  function track(id: number): void { goSee(g, id); follow = id; ctx.mark('citySel'); }
  function citizen(c: Citizen): void {
    const f = figureOf(g, c), on = follow === c.id, place = (label: string, id: number, none: string) => { const n = id ? buildingName(g, id) : ''; return n ? h('div', { class: 'kv' }, h('span', { text: label }), h('button', { class: 'link', 'data-k': label, onclick: () => { follow = null; g.select({ building: id }); g.focus({ building: id }); }, text: n })) : row(label, none); };
    live(body, `c${c.id}|${c.name}|${c.age}|${c.home}|${c.work}|${c.career}|${g.sim.activity(c)}|${Math.round(c.happy / 3)}|${c.note}|${on}|${Math.round(c.money / 1e5)}`, () => [head(face(g, c, f), c.name, `${c.age} tahun, ${jobOf(g, c).toLowerCase()}`),
      h('div', { class: 'cc-now' }, icon('walk'), h('div', {}, h('strong', { text: ACTIVITY[g.sim.activity(c)] }), c.note && h('small', { text: c.note }))), bar('Suasana', c.happy / 100, moodWord(c.happy)),
      place('Rumah', c.home, 'Belum punya rumah'), place('Tempat kerja', c.work, c.career ? 'Mencari lowongan' : 'Tidak ada'), row('Pendidikan', EDU[c.edu]), row('Tabungan', rupiahShort(c.money)),
      f && h('div', { class: 'chips' }, ...f.traits.map((t) => chip(t))), f && h('p', { class: 'mute', text: f.bio }),
      btn({ label: on ? 'Berhenti mengikuti' : 'Ikuti dengan kamera', icon: 'focus', class: on ? 'wide' : 'wide primary', onclick: () => { if (on) { follow = null; ctx.mark('citySel'); } else track(c.id); } })]);
  }

  return {
    el, get open() { return !el.hidden; },
    render(d: ReadonlySet<Dirty>) {
      if (!(d.has('city') || d.has('citySel') || d.has('mode'))) return;
      const s = g.selected, b = s?.building ? g.sim.state.buildings.get(s.building) : undefined, c = s?.citizen ? g.sim.state.citizens.get(s.citizen) : undefined, on = ctx.game.mode === 'city' && !!(b || c);
      const key = `${s?.building}|${s?.citizen}`;
      if (key !== sig) { sig = key; more = false; if (s?.citizen !== follow) follow = null; el.scrollTop = 0; }
      show(el, on);
      el.parentElement?.classList.toggle('card-open', on);
      if (c) citizen(c); else if (b) building(b);
      setAttr(el, 'aria-label', b ? 'Rincian bangunan' : 'Rincian warga');
    },
    /** Kamera mengikuti warga; jarak dan arah pandang tetap milik pemain. */
    frame() {
      if (follow === null) return;
      const p = g.view.locate({ citizen: follow });
      if (!p) return;
      const at = `${p[0].toFixed(1)},${p[2].toFixed(1)}`;
      if (at !== last) { last = at; ctx.game.engine.focus([p[0], 0, p[2]], ctx.game.engine.view().dist); }
    },
  };
}
