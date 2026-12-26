/** Rel kanan + panel: Properti, Masalah, Biaya, Denah (Bangun); Keluarga, Kerja, Relasi, Keuangan, Rumah, Kabar (Hidup); panel kota dari ./city (Kota). */
import type { CharacterState, GameMode, Id, Job, Relationship } from '../contracts';
import { careerOf, FIELD_LIST } from '../city/careers';
import { personName } from '../simulation/sim';
import { cityPanels } from './city';
import { pickFile, type Ctx, type Dirty, type Part } from './context';
import { btn, empty, fill, h, heading, iconBtn, keyed, meter, row, section, selectField, setAttr, show, type Child } from './dom';
import { cap, clock, dayOf, moodWord, num, rupiah, rupiahShort } from './format';
import { icon, type IconName } from './icons';
import { createInspector } from './inspector';
import { avatar, doing, residents } from './people';

interface Panel { id: string; label: string; icon: IconName; mode: GameMode; title: string; part: Part; badge?: () => number }
type Render = (d: ReadonlySet<Dirty>) => void;

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const dayName = (day: number): string => HARI[(((day - 1) % 7) + 7) % 7];
const hm = (v: number): string => clock(v * 60);
const COST: Record<string, string> = {
  walls: 'Dinding', openings: 'Pintu & jendela', slabs: 'Lantai & plafon', roofs: 'Atap', stairs: 'Tangga', railings: 'Pagar tangga', columns: 'Kolom', beams: 'Balok', items: 'Perabot', utilities: 'Utilitas', lot: 'Kavling',
};
const LEDGER: Record<string, string> = { bangun: 'Bangunan', gaji: 'Gaji', tagihan: 'Tagihan', makanan: 'Makanan', belanja: 'Belanja' };

/** Batang proporsi satu warna dengan nilai tertulis. */
function bars(entries: [string, number][]): HTMLElement[] {
  const max = Math.max(1, ...entries.map((e) => e[1]));
  return entries.map(([k, v]) => h('div', { class: 'barrow' }, h('span', { text: k }), h('b', { text: rupiahShort(v) }), h('i', { style: `width:${Math.max(1, (v / max) * 100)}%` })));
}

export function createDock(ctx: Ctx): Part & { toggle(id: string | null): void; readonly open: string | null; dispose(): void } {
  const { game } = ctx, { store, sim } = game;
  const make = (render: (el: HTMLElement) => Render): Part => { const el = h('div', { class: 'panel-b' }); return { el, render: render(el) }; };

  const issues = make((el) => (d) => {
    if (!d.has('analysis')) return;
    const list = [...ctx.issues].sort((a, b) => Number(a.severity === 'warn') - Number(b.severity === 'warn'));
    keyed(el, JSON.stringify(list), () => (list.length ? [h('p', { class: 'mute', text: 'Klik masalah untuk melihat letaknya.' }), h('ul', { class: 'list' }, ...list.map((i) => h('li', {}, h('button', { class: `issue ${i.severity}`, onclick: () => ctx.focusIssue(i) }, icon(i.severity === 'error' ? 'error' : 'warn'), h('span', {}, h('small', { text: i.severity === 'error' ? 'Harus diperbaiki' : 'Perlu dicek' }), i.message)))))]
      : [empty('check', 'Rumah siap huni', 'Tidak ada masalah pada struktur, akses, atau utilitas.')]));
  });

  const cost = make((el) => (d) => {
    if (!d.has('analysis') && !d.has('money')) return;
    const { total, byCategory } = ctx.cost, e = Object.entries(byCategory).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    keyed(el, `${total}|${JSON.stringify(e)}|${sim.state.money}`, () => [h('div', { class: 'big' }, h('small', { text: 'Nilai bangunan' }), h('strong', { text: rupiah(total) })),
      row('Sisa uang', rupiah(sim.state.money)), e.length ? section('Rincian biaya', ...bars(e.map(([k, v]) => [COST[k] ?? cap(k), v]))) : h('p', { class: 'mute', text: 'Belum ada yang dibangun.' })]);
  });

  let planUrl = '';
  const plan = make((el) => {
    const img = h('img', { class: 'plan', alt: 'Denah lantai aktif' }), holder = h('div', { class: 'plan-h' }, img);
    const busy = (what: string, fn: () => Promise<void> | void) => () => void ctx.guard(what, fn);
    el.append(holder, section('Unduh denah', h('div', { class: 'pair' }, btn({ label: 'SVG', icon: 'download', onclick: busy('Ekspor denah', () => game.exportPlan('svg')) }), btn({ label: 'PNG', icon: 'download', onclick: busy('Ekspor denah', () => game.exportPlan('png')) }))),
      section('Blueprint', h('p', { class: 'mute', text: 'Simpan rancangan rumah ini, atau bangun dari berkas blueprint.' }), h('div', { class: 'pair' }, btn({ label: 'Simpan', icon: 'save', onclick: busy('Menyimpan blueprint', () => game.saveBlueprint()) }),
        btn({ label: 'Impor', icon: 'upload', onclick: () => pickFile('.json,application/json', async (f) => {
          if (await ctx.over.confirm('Bangun blueprint ini?', `Rumah sekarang diganti dengan isi berkas “${f.name}”. Biayanya diambil dari uang keluarga.`, 'Ganti rumah', true)) await ctx.guard('Impor blueprint', async () => { await game.importBlueprint(f); ctx.over.toast('Blueprint sudah dibangun.', 'good'); });
        }) }))));
    let level: Id | null = null, rev = -1;
    return (d) => {
      if (!d.has('analysis') && !d.has('level')) return;
      const lv = ctx.level ?? game.build.level;
      if (lv === level && rev === store.revision) return;
      level = lv; rev = store.revision;
      try {
        const url = URL.createObjectURL(new Blob([game.planSvg(lv)], { type: 'image/svg+xml' }));
        if (planUrl) URL.revokeObjectURL(planUrl);
        planUrl = url; img.src = url;
      } catch (err) { console.warn('Denah gagal digambar', err); }
    };
  });

  /* ---------------------------------------------------------------- Hidup */

  const jobOf = (c: CharacterState): Job | undefined => sim.jobs.find((j) => j.id === c.job);
  const live = (sig: () => string, build: () => Child[]) => make((el) => () => keyed(el, sig(), build));

  const family = live(() => residents(sim.state).map((c) => `${c.id}${c.name}${c.age}${c.job}${moodWord(c.mood)}${doing(c)}${Object.values(c.skills).map(Math.floor).join()}`).join('|') + game.activeCharacter, () => residents(sim.state).map((c) => {
    const skills = Object.entries(c.skills).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]), on = c.id === game.activeCharacter;
    return h('article', { class: `person ${on ? 'on' : ''}` }, h('div', { class: 'person-h' }, avatar(c), h('div', {}, h('strong', { text: c.name }), h('small', { text: `${c.age} tahun, ${jobOf(c)?.name ?? 'tidak bekerja'}` })), on ? h('span', { class: 'chip', text: 'Aktif' }) : btn({ label: 'Pilih', onclick: () => game.setActiveCharacter(c.id) })),
      h('p', { class: 'mute', text: `${moodWord(c.mood)}. ${doing(c)}.` }), h('div', { class: 'chips' }, ...c.traits.map((t) => h('span', { class: 'chip', text: t }))),
      skills.length > 0 && h('div', { class: 'skills' }, ...skills.slice(0, 5).map(([k, v]) => { const m = meter(cap(k)); m.set(v / 100); return h('div', { class: 'skill' }, h('span', { text: cap(k) }), m.el, h('b', { text: String(Math.floor(v)) })); })));
  }));

  /** 128 pekerjaan dikelompokkan per bidang; pekerjaan buatan pemain di kelompok terakhir. */
  const jobOptions = (): { value: string; label: string; group: string }[] => {
    const order = (j: Job) => { const i = FIELD_LIST.findIndex((f) => f.id === careerOf(j.id)?.field); return i < 0 ? FIELD_LIST.length : i; };
    return [...sim.jobs].sort((a, b) => order(a) - order(b) || a.salaryPerDay - b.salaryPerDay).map((q) => ({ value: q.id, label: `${q.name}, ${rupiahShort(q.salaryPerDay)}/hari`, group: FIELD_LIST[order(q)]?.name ?? 'Pekerjaan lain' }));
  };
  const work = live(() => `${sim.jobs.length}${residents(sim.state).map((c) => `${c.id}${c.job}${JSON.stringify(c.schedule)}`).join('|')}`, () => residents(sim.state).map((c) => {
    const j = jobOf(c), pick = selectField(`Pekerjaan ${c.name}`, [{ value: '', label: 'Tidak bekerja' }, ...jobOptions()], c.job ?? '', async (v) => {
      const next = sim.jobs.find((q) => q.id === v);
      const ok = await ctx.over.confirm(next ? `Jadikan ${c.name} ${next.name}?` : `${c.name} berhenti bekerja?`, next ? `Gaji ${rupiah(next.salaryPerDay)} per hari kerja, pukul ${hm(next.start)} sampai ${hm(next.end)}.` : 'Gaji hariannya berhenti mulai sekarang.', next ? 'Ambil pekerjaan' : 'Berhenti');
      if (ok) sim.setJob(c.id, v || null); else pick.set(c.job ?? '');
      ctx.mark('sim');
    }, true);
    return h('article', { class: 'person' }, h('div', { class: 'person-h' }, avatar(c), h('div', {}, h('strong', { text: c.name }), h('small', { text: j ? `${rupiah(j.salaryPerDay)} per hari` : 'Tanpa gaji' }))), pick.el,
      j && row('Jam kerja', `${hm(j.start)}–${hm(j.end)}${j.atHome ? ', dari rumah' : ''}`), j && row('Hari kerja', [...j.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((k) => HARI[k]?.slice(0, 3)).join(', ')),
      c.schedule.length > 0 && h('details', {}, h('summary', { text: 'Jadwal harian' }), ...[...c.schedule].sort((a, b) => a.hour - b.hour).map((s) => row(hm(s.hour), cap(s.activity)))));
  }));

  const KIND: Record<Relationship['kind'], string> = { keluarga: 'Keluarga', teman: 'Teman', tetangga: 'Tetangga', pasangan: 'Pasangan' };
  const nameOf = (id: Id): string => personName(sim, id);
  const bond = (v: number): string => (v < -20 ? 'Bermusuhan' : v < 10 ? 'Asing' : v < 35 ? 'Kenal' : v < 65 ? 'Akrab' : 'Sangat dekat');
  const relation = live(() => `${game.activeCharacter}|${sim.state.relationships.map((r) => `${r.a}${r.b}${Math.round(r.value)}${r.kind}`).join()}`, () => {
    const me = game.activeCharacter ? sim.state.characters[game.activeCharacter] : undefined;
    if (!me) return [empty('people', 'Belum ada karakter aktif', 'Pilih anggota keluarga lebih dulu.')];
    const list = sim.state.relationships.filter((r) => r.a === me.id || r.b === me.id).sort((a, b) => b.value - a.value);
    if (!list.length) return [empty('heart', `${me.name} belum punya kenalan`, 'Tetangga kadang bertamu sore hari. Ajak mereka mengobrol.')];
    return [h('p', { class: 'mute', text: `Orang-orang di sekitar ${me.name}` }), ...list.map((r) => {
      const other = r.a === me.id ? r.b : r.a, o = sim.state.characters[other], m = meter(`Kedekatan dengan ${nameOf(other)}`);
      m.set(r.value / 100); m.tone(r.value < 0 ? 'low' : 'ok');
      return h('article', { class: 'person' }, h('div', { class: 'person-h' }, o ? avatar(o) : h('span', { class: 'ava' }, icon('people')), h('div', {}, h('strong', { text: nameOf(other) }), h('small', { text: `${KIND[r.kind]}, ${bond(r.value).toLowerCase()}` })),
        o && o.mode !== 'away' && btn({ label: 'Ajak ngobrol', icon: 'sosial', onclick: () => { sim.enqueue(me.id, { action: 'chat', item: null, point: null, target: other, auto: false, label: `Mengobrol dengan ${nameOf(other)}` }); ctx.mark('sim'); } })), h('div', { class: 'skill' }, h('span', { text: 'Kedekatan' }), m.el, h('b', { text: String(Math.round(r.value)) })));
    })];
  });

  const finance = live(() => { const s = sim.state, l = s.ledger.at(-1); return `${s.money}|${dayOf(s.minutes)}|${s.bills.map((b) => b.id).join()}|${s.ledger.length}|${l?.day}${l?.hour}${l?.amount}`; }, () => {
    const s = sim.state, today = dayOf(s.minutes), week = s.ledger.filter((e) => e.day > today - 7);
    const sum = (f: (n: number) => boolean) => week.filter((e) => f(e.amount)).reduce((t, e) => t + e.amount, 0), days = new Map<number, typeof s.ledger>();
    for (const e of s.ledger.slice(-60).reverse()) days.set(e.day, [...(days.get(e.day) ?? []), e]);
    return [h('div', { class: 'big' }, h('small', { text: 'Uang keluarga' }), h('strong', { text: rupiah(s.money) })), row('Masuk 7 hari', rupiah(sum((n) => n > 0))), row('Keluar 7 hari', rupiah(sum((n) => n < 0))),
      section('Tagihan', ...(s.bills.length ? [...s.bills].sort((a, b) => a.dueDay - b.dueDay).map((b) => { const left = b.dueDay - today; return h('div', { class: `bill ${left < 0 ? 'late' : ''}` }, h('div', {}, h('strong', { text: b.label }), h('small', { text: `${rupiah(b.amount)}, ${left < 0 ? `terlambat ${-left} hari` : left === 0 ? 'jatuh tempo hari ini' : `${left} hari lagi`}` })), btn({ label: 'Bayar', class: 'primary', onclick: () => { ctx.over.toast(sim.payBill(b.id) ? `${b.label} sudah dibayar.` : 'Uang tidak cukup untuk tagihan ini.', s.bills.includes(b) ? 'bad' : 'good'); ctx.mark('sim', 'money'); } })); }) : [h('p', { class: 'mute', text: 'Semua tagihan sudah dibayar.' })])),
      section('Buku kas', ...(days.size ? [...days].map(([d, es]) => h('div', { class: 'ledger' }, h('h4', { text: d === today ? 'Hari ini' : `${dayName(d)}, hari ${d}` }), ...es.map((e) => h('div', { class: `entry ${e.amount >= 0 ? 'in' : 'out'}` }, h('span', {}, e.label, h('small', { text: `${hm(e.hour)}, ${LEDGER[e.category] ?? cap(e.category)}` })), h('b', { text: `${e.amount >= 0 ? '+' : ''}${rupiah(e.amount)}` }))))) : [h('p', { class: 'mute', text: 'Belum ada transaksi.' })]))];
  });

  const house = live(() => { const { house: k, utilities: u } = sim.state; return `${Math.round(k.value)}|${Math.round(k.comfort)}|${Math.round(k.beauty)}|${Math.round(k.function)}|${Object.values(u).map((v) => (typeof v === 'number' ? Math.round(v) : v)).join()}|${ctx.issues.length}`; }, () => {
    const { house: k, utilities: u } = sim.state, score = (l: string, v: number) => { const m = meter(l); m.set(v / 100); m.tone(v < 35 ? 'low' : 'ok'); return h('div', { class: 'skill' }, h('span', { text: l }), m.el, h('b', { text: String(Math.round(v)) })); };
    return [h('div', { class: 'big' }, h('small', { text: 'Nilai rumah' }), h('strong', { text: rupiah(k.value) })), section('Mutu rumah', score('Kenyamanan', k.comfort), score('Keindahan', k.beauty), score('Fungsi', k.function)),
      section('Listrik dan air', row('Listrik', u.powerOn ? 'Menyala' : 'Padam', u.powerOn ? '' : 'alert'), row('Beban', `${num(u.wattsUsed, 0)} dari ${num(u.wattsMax, 0)} W`, u.wattsUsed > u.wattsMax ? 'alert' : ''), row('Air bersih', u.waterOn ? 'Mengalir' : 'Mati', u.waterOn ? '' : 'alert'), row('Air terpakai', `${num(u.waterLitres, 0)} liter`)),
      ctx.issues.length > 0 && btn({ label: `${ctx.issues.length} masalah, buka mode Bangun`, icon: 'warn', class: 'wide', onclick: () => { game.setMode('build'); ctx.openDock('issues'); } })];
  });

  const news = live(() => `${sim.state.notifications.length}${sim.state.notifications.at(-1)?.id}`, () => {
    const list = [...sim.state.notifications].sort((a, b) => b.at - a.at).slice(0, 50);
    return list.length ? [h('ul', { class: 'list' }, ...list.map((n) => h('li', { class: `news ${n.tone}` }, icon(n.tone === 'bad' ? 'warn' : n.tone === 'good' ? 'check' : 'info'), h('span', {}, n.text, h('small', { text: `Hari ${dayOf(n.at)}, ${clock(n.at)}` })))))] : [empty('bell', 'Belum ada kabar', 'Kejadian di rumah akan muncul di sini.')];
  });

  const PANELS: Panel[] = [
    { id: 'props', label: 'Properti', icon: 'gear', mode: 'build', title: 'Properti', part: createInspector(ctx) },
    { id: 'issues', label: 'Masalah', icon: 'warn', mode: 'build', title: 'Masalah', part: issues },
    { id: 'cost', label: 'Biaya', icon: 'wallet', mode: 'build', title: 'Ringkasan biaya', part: cost },
    { id: 'plan', label: 'Denah', icon: 'plan', mode: 'build', title: 'Denah', part: plan },
    { id: 'family', label: 'Keluarga', icon: 'people', mode: 'live', title: 'Keluarga', part: family },
    { id: 'work', label: 'Kerja', icon: 'briefcase', mode: 'live', title: 'Pekerjaan', part: work },
    { id: 'relation', label: 'Relasi', icon: 'heart', mode: 'live', title: 'Hubungan', part: relation },
    { id: 'finance', label: 'Keuangan', icon: 'wallet', mode: 'live', title: 'Keuangan', part: finance },
    { id: 'house', label: 'Rumah', icon: 'home', mode: 'live', title: 'Rumah', part: house },
    { id: 'news', label: 'Kabar', icon: 'bell', mode: 'live', title: 'Kabar', part: news },
    ...(game.city ? cityPanels(ctx).map((p): Panel => ({ ...p, mode: 'city' })) : []),
  ];
  let open: string | null = null;
  const last: Record<GameMode, string | null> = { build: 'props', live: null, city: null };
  const badge = new Map(PANELS.map((p) => [p.id, h('em', { class: 'badge', hidden: true })]));
  const tabs = new Map(PANELS.map((p) => [p.id, h('button', { class: 'rail-b', 'aria-expanded': 'false', onclick: () => toggle(p.id) }, icon(p.icon), h('span', { text: p.label }), badge.get(p.id))]));
  const levels = createLevels(ctx);
  const rail = h('nav', { class: 'rail right', 'aria-label': 'Panel' }, ...tabs.values(), levels.el);
  const body = h('section', { class: 'dock' });
  body.hidden = true;
  const el = h('div', { class: 'dockwrap' }, body, rail);
  const EVERYTHING: ReadonlySet<Dirty> = new Set<Dirty>(['analysis', 'selection', 'level', 'money', 'sim', 'doc', 'city', 'cityNet']);

  function set(id: string | null): void {
    open = id;
    const p = PANELS.find((q) => q.id === id);
    for (const [k, b] of tabs) setAttr(b, 'aria-expanded', String(k === id));
    show(body, !!p);
    el.parentElement?.classList.toggle('dock-open', !!p);
    if (!p) return;
    fill(body, heading(p.title, iconBtn({ label: 'Tutup panel', icon: 'right', onclick: () => toggle(null) })), p.part.el);
    body.setAttribute('aria-label', p.title);
    p.part.render(EVERYTHING);
  }
  function toggle(id: string | null): void { const next = id === open ? null : id; last[game.mode] = next; set(next); }
  let news0 = sim.state.notifications.length;
  const setBadge = (id: string, n: number, cls = '') => { const b = badge.get(id)!; show(b, n > 0); if (b.textContent !== String(n)) b.textContent = String(n); b.className = `badge ${cls}`; };

  return {
    el, toggle, get open() { return open; },
    render(d) {
      if (d.has('mode')) { for (const p of PANELS) show(tabs.get(p.id)!, p.mode === game.mode); show(levels.el, game.mode !== 'city'); set(last[game.mode]); }
      if (d.has('selection') && game.mode === 'build' && game.build.selection.length && open !== 'props' && open !== 'issues') toggle('props');
      if (d.has('analysis')) setBadge('issues', ctx.issues.length, ctx.issues.some((i) => i.severity === 'error') ? 'err' : '');
      if (d.has('sim') || d.has('second')) {
        const n = sim.state.notifications.length;
        if (open === 'news' || n < news0) news0 = n;
        setBadge('news', n - news0); setBadge('finance', sim.state.bills.length);
      }
      if (game.mode === 'city' && (d.has('city') || d.has('cityNet') || d.has('mode'))) for (const p of PANELS) if (p.badge) setBadge(p.id, p.badge());
      PANELS.find((p) => p.id === open)?.part.render(d);
      levels.render(d);
    },
    dispose() { if (planUrl) URL.revokeObjectURL(planUrl); },
  };
}

/** Tanda singkat lantai: "Lantai 2" -> 2, basement -> B1, mezzanine dan lantai antara -> M. */
function levelMark(l: { index: number; name: string }): string {
  if (l.index < 0) return `B${-l.index}`;
  return /^Lantai (\d+)$/.exec(l.name)?.[1] ?? (/^(mez|lantai antara)/i.test(l.name) ? 'M' : String(l.index + 1));
}

/** Pemilih lantai berbentuk potongan rumah: atap di atas, lantai bertumpuk, tanah, basement. */
function createLevels(ctx: Ctx): Part {
  const { game } = ctx, { store, build } = game;
  const roof = h('button', { class: 'lv-roof', onclick: () => { ctx.roof = !ctx.roof; ctx.applyView(); } });
  roof.innerHTML = '<svg viewBox="0 0 60 20" aria-hidden="true"><path d="M17 2h26l15 16H2z"/></svg>';
  const list = h('div', { class: 'lv-list', role: 'group', 'aria-label': 'Lantai' });
  const add = h('button', { class: 'lv-add', 'data-tip': 'Tambah lantai', 'aria-label': 'Tambah lantai', onclick: () => ctx.over.menu(add, 'Tambah lantai', [
    { label: 'Lantai di atas', icon: 'plus', run: () => build.addLevel('above') }, { label: 'Mezzanine', icon: 'isolate', run: () => build.addLevel('mezzanine') }, { label: 'Basement', icon: 'foundation', run: () => build.addLevel('below') }], { side: 'left' }) }, icon('plus'));
  const el = h('div', { class: 'levels' }, h('span', { class: 'lv-t', text: 'Lantai' }), roof, list, add);
  return {
    el,
    render(d) {
      if (d.has('mode')) show(add, game.mode === 'build');
      if (d.has('view')) { setAttr(roof, 'aria-pressed', String(ctx.roof)); setAttr(roof, 'aria-label', 'Tampilkan atap'); setAttr(roof, 'data-tip', ctx.roof ? 'Sembunyikan atap' : 'Tampilkan atap'); }
      if (!d.has('level') && !d.has('doc') && !d.has('mode')) return;
      const lv = store.levelsSorted().reverse(), all = game.mode === 'live';
      keyed(list, `${lv.map((l) => `${l.id}${l.name}${l.elevation}`).join()}|${ctx.level}|${all}`, () => [
        ...lv.map((l) => h('button', { class: `lv ${l.elevation < 0 ? 'under' : ''}`, 'aria-pressed': ctx.level === l.id, 'aria-label': l.name, 'data-tip': `${l.name}, ${num(l.elevation)} m`, 'data-key': 'PgUp / PgDn', onclick: () => ctx.setLevel(l.id), text: levelMark(l) })),
        all && h('button', { class: 'lv all', 'aria-pressed': ctx.level === null, text: 'Semua', onclick: () => ctx.setLevel(null) }),
      ]);
    },
  };
}
