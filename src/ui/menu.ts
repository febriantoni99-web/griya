/** Layar penuh: menu awal/jeda, permainan baru, muat, dan layar memuat; plus dialog Pengaturan dan Bantuan. */
import type { CityController } from '../city/game';
import { ERAS, type CitySave } from '../city/types';
import type { GameMode, Lot, Quality } from '../contracts';
import { pickFile, storePrefs, type Ctx } from './context';
import { btn, empty, fill, h, iconBtn, seg, setText, show, switchField, type Child } from './dom';
import { canSaveOffline, saveOffline } from '../platform';
import { num, rupiah, rupiahShort, savedAt } from './format';
import { icon, mark, PETALS, type IconName } from './icons';

type Saves = Awaited<ReturnType<Ctx['game']['listSaves']>>;
async function allLots(ctx: Ctx): Promise<Lot[]> {
  return [...ctx.game.lots()].sort((a, b) => a.width * a.depth - b.width * b.depth);
}

/** Pemandangan rumah limasan dilihat dari balik dinding roster kawung. */
function scene(): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="scene" viewBox="0 0 1200 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
    <linearGradient id="gr-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f8a83"/><stop offset=".5" stop-color="#e2b872"/><stop offset=".72" stop-color="#e6955a"/></linearGradient>
    <pattern id="gr-kawung" width="100" height="100" patternUnits="userSpaceOnUse"><g fill="#fff" stroke="#000" stroke-width=".9" transform="scale(4.1667)">${PETALS.map((p) => `<path d="${p}"/>`).join('')}</g></pattern>
    <mask id="gr-roster"><rect width="1200" height="1000" fill="url(#gr-kawung)"/></mask></defs>
    <rect width="1200" height="1000" fill="#172d24"/><g mask="url(#gr-roster)"><rect width="1200" height="1000" fill="url(#gr-sky)"/><circle cx="830" cy="330" r="95" fill="#f7e2ae"/>
    <path d="M0 640l170-150 130 90 200-190 190 170 160-100 350 200v400H0z" fill="#5d8a6c"/><path d="M0 760c300-70 800-70 1200 0v240H0z" fill="#2f5c45"/>
    <path d="M380 470h330l70 105h110l50 85H150l50-85h110z" fill="#9c4526"/><path d="M380 470h330l22 33H358z" fill="#b8593a"/><path d="M230 660h630v170H230z" fill="#ecdfc4"/>
    <path d="M270 660h22v170h-22zM420 660h22v170h-22zM648 660h22v170h-22zM798 660h22v170h-22z" fill="#6b3f26"/><path d="M490 690h110v140H490z" fill="#4a2b1a"/><path d="M330 700h60v75h-60zM700 700h60v75h-60z" fill="#e9b44c"/>
    <path d="M190 830h710v28H190z" fill="#c9bb9c"/><path d="M1010 850c0-130-8-210-28-300l18-4c22 90 32 180 32 304z" fill="#54391f"/><path d="M990 550c-60-50-130-40-160 20 60-30 110-30 160-14-70 10-110 60-100 130 30-60 70-100 112-118 10 60 60 100 120 96-50-30-80-60-92-104 50 0 90 20 120 60-10-70-80-110-150-84 20-50 60-80 110-80-60-30-120 10-122 80z" fill="#224a35"/></g></svg>`;
  return t.content.firstChild as SVGSVGElement;
}

export interface Screens { el: HTMLElement; readonly visible: boolean; home(): void; pause(): void; hide(): void; settings(): void; help(): void; loading(label: string | null, done?: number, total?: number): void }

export function createScreens(ctx: Ctx, hooks: { onshow(): void; onhide(entered: boolean, together: boolean): void }): Screens {
  const { game, over } = ctx;
  const pane = h('div', { class: 'pane' }), art = h('div', { class: 'art' }, scene());
  const el = h('div', { class: 'screen', role: 'dialog', 'aria-label': 'Menu Griya' }, pane, art);
  el.hidden = true;
  let playing = false, together = false, back: () => void = home;

  function open(kind: string, kids: Child[]): void {
    const was = !el.hidden;
    el.dataset.kind = kind;
    fill(pane, ...kids); show(el, true);
    el.setAttribute('aria-modal', 'true');   // alat bangun memakai atribut ini untuk mengabaikan papan ketik; lepas saat tertutup
    if (!was) hooks.onshow();
    pane.scrollTop = 0;
    pane.querySelector<HTMLElement>('[data-first],button:not([disabled])')?.focus({ preventScroll: true });
  }
  function hide(entered = false): void { if (el.hidden) return; show(el, false); el.removeAttribute('aria-modal'); const t = entered && together; if (entered) together = false; hooks.onhide(entered, t); }

  /** Jalankan pemuatan dunia dengan layar memuat; kembali ke layar asal bila gagal. */
  async function enter(label: string, what: string, fn: () => Promise<void>, from: () => void): Promise<void> {
    loading(label);
    const ok = await ctx.guard(what, async () => { await fn(); return true; });
    if (!ok) { from(); return; }
    playing = true; ctx.unsaved = false; hide(true);
  }
  async function leaveOk(): Promise<boolean> {
    return !playing || !ctx.unsaved || over.confirm('Tinggalkan permainan ini?', 'Ada perubahan yang belum disimpan. Perubahan itu akan hilang.', 'Tinggalkan', true);
  }

  const item = (label: string, ic: IconName, run: () => void, o: { note?: string; first?: boolean; disabled?: boolean } = {}) =>
    h('button', { class: `mi ${o.first ? 'first' : ''}`, 'data-first': o.first, disabled: o.disabled, onclick: run }, icon(ic), h('span', {}, label, o.note && h('small', { text: o.note })));
  const brand = () => h('div', { class: 'logo' }, mark(), h('h1', { text: 'Griya' }));
  const importSave = (from: () => void) => async () => { if (await leaveOk()) pickFile('.json,application/json', (f) => void enter('Membuka berkas simpanan', 'Impor', async () => { await game.importSave(f); ctx.save = null; }, from)); };
  /** Simpanan contoh yang ikut dikirim bersama game. */
  const demo = () => enter('Membuka rumah demo', 'Rumah demo', async () => {
    const r = await fetch(`assets/saves/demo.griya.json`);
    if (!r.ok) throw new Error('Berkas rumah demo tidak ditemukan.');
    await game.importSave(new File([await r.blob()], 'demo.griya.json')); ctx.save = null;
  }, home);
  /** Kota contoh per era: permainan baru dengan rumah awal, lalu kotanya diganti isi berkas. */
  const TOWNS = ['Sekitar 80 warga, sawah, dan rumah bambu', 'Sekitar 230 warga, pasar, dan sekolah dasar', 'Sekitar 700 warga, kantor, dan bioskop', 'Lebih dari 3.000 warga, apartemen, dan balai kota', 'Sekitar 6.000 warga, menara, hotel, dan rumah sakit'];
  const example = (era: number) => enter(`Membuka ${ERAS[era]}`, 'Kota contoh', async () => {
    const r = await fetch(`assets/saves/kota-${era}.json`), t = game.templates().find((q) => q.id === 'rumah_awal') ?? game.templates()[0];
    if (!r.ok) throw new Error('Berkas kota contoh tidak ditemukan.');
    const town = (await r.json()) as CitySave;
    await game.newGame({ lot: t.lot, template: t.id, cityName: town.name, mode: 'city' });
    (game.city as CityController).open(town, game.store.doc.lot, town.name); ctx.save = null;
    await game.city.view.settled();   // jangan perlihatkan kapling kosong sebelum gedungnya termuat
  }, examples);
  function examples(): void {
    back = home;
    open('friends', [headBar('Kota contoh'), h('p', { class: 'lead', text: 'Mulai dari kota yang sudah berjalan, dengan rumahmu di kampung asalnya.' }), h('nav', { class: 'mlist', 'aria-label': 'Kota contoh' }, ...ERAS.map((n, i) => item(n, (['farm', 'home', 'shop', 'office', 'city'] as const)[i], () => void example(i), { note: TOWNS[i] })))]);
  }
  const loadSave = async (s: Saves[number], from: () => void) => { if (await leaveOk()) await enter(`Membuka ${s.name}`, 'Memuat simpanan', async () => { await game.load(s.id); ctx.save = s.id === 'autosave' ? null : { id: s.id, name: s.name }; }, from); };
  const saves = async (): Promise<Saves> => ((await ctx.guard('Membaca simpanan', () => game.listSaves())) ?? []).sort((a, b) => b.savedAt.localeCompare(a.savedAt));

  function home(): void {
    back = home; playing = together = false;
    const cont = item('Lanjutkan', 'play', () => undefined, { first: true, note: 'Mencari simpanan…', disabled: true }), list = h('nav', { class: 'mlist', 'aria-label': 'Menu utama' }, cont,
      item('Main baru', 'home', () => void newGame()), item('Main bersama', 'globe', () => void withFriends(), { note: 'Satu kota untuk beberapa pemain' }), item('Rumah demo', 'live', () => void demo()), item('Kota contoh', 'city', examples), item('Muat', 'folder', () => void load()), item('Impor simpanan', 'upload', () => void importSave(home)()), item('Pengaturan', 'gear', settings), item('Bantuan', 'help', help));
    list.style.visibility = 'hidden'; // tunggu daftar simpanan: "Lanjutkan" bisa hilang dan menggeser tombol lain di bawah kursor
    open('home', [brand(), h('p', { class: 'lead', text: 'Bangun rumahnya, lalu jalani hidup di dalamnya.' }), list]);
    void saves().then((s) => {
      if (!cont.isConnected) return;
      list.style.visibility = '';
      const last = s[0], note = cont.querySelector('small')!;
      if (!last) { cont.remove(); const first = list.querySelector<HTMLElement>('.mi')!; first.classList.add('first'); first.focus({ preventScroll: true }); return; }
      setText(note, `${last.name}, ${savedAt(last.savedAt).replace(/ \d{4}/, '')}`); cont.disabled = false; cont.onclick = () => void loadSave(last, home); cont.focus({ preventScroll: true });
    });
  }

  /** Pilih permainan dulu; panel Bersama terbuka begitu dunia siap. */
  async function withFriends(): Promise<void> {
    together = true; back = home;
    const last = (await saves())[0];
    open('friends', [headBar('Main bersama'), h('p', { class: 'lead', text: 'Masuk ke permainanmu dulu. Setelah itu buat ruang dari kotamu, atau gabung ke kota teman dengan kode.' }), h('nav', { class: 'mlist', 'aria-label': 'Main bersama' },
      last && item('Pakai simpanan terakhir', 'play', () => void loadSave(last, () => void withFriends()), { first: true, note: last.name }), item('Pilih simpanan lain', 'folder', () => void load(), { disabled: !last }), item('Main baru', 'home', () => void newGame()))]);
  }

  function pause(): void {
    back = pause;
    open('pause', [brand(), h('p', { class: 'lead', text: game.store.doc.name }), h('nav', { class: 'mlist', 'aria-label': 'Menu jeda' },
      item('Kembali bermain', 'play', () => hide(), { first: true }), item('Simpan', 'save', () => void ctx.saveGame(), { note: ctx.save?.name }), item('Simpan sebagai', 'duplicate', () => void ctx.saveGame(true)), item('Muat', 'folder', () => void load()),
      item('Ekspor simpanan', 'download', () => void ctx.guard('Ekspor', () => game.exportSave())), item('Impor simpanan', 'upload', () => void importSave(pause)()), item('Pengaturan', 'gear', settings), item('Bantuan', 'help', help),
      item('Ke menu utama', 'exit', async () => { if (await leaveOk()) { ctx.unsaved = false; home(); } }))]);
  }

  const headBar = (title: string) => h('div', { class: 'phead' }, iconBtn({ label: 'Kembali', icon: 'left', onclick: () => back() }), h('h1', { text: title }));

  async function load(): Promise<void> {
    const list = h('div', { class: 'saves', 'aria-busy': 'true' });
    open('load', [headBar('Muat permainan'), list]);
    const s = await saves();
    if (!list.isConnected) return;
    list.removeAttribute('aria-busy');
    if (!s.length) { fill(list, empty('folder', 'Belum ada simpanan', 'Mulai permainan baru, lalu simpan dengan Ctrl+S.', btn({ label: 'Main baru', class: 'primary', onclick: () => void newGame() }))); return; }
    fill(list, ...s.map((q) => {
      const safe = q.thumbnail && /^(data:image\/|blob:|\/assets\/)/.test(q.thumbnail);
      return h('div', { class: 'save' }, h('button', { class: 'save-b', onclick: () => void loadSave(q, () => void load()) }, h('span', { class: 'save-i' }, safe ? h('img', { src: q.thumbnail, alt: '', loading: 'lazy' }) : icon('home')), h('span', { class: 'save-t' }, h('strong', { text: q.name }), h('small', { text: savedAt(q.savedAt) }))),
        iconBtn({ label: `Hapus ${q.name}`, icon: 'trash', onclick: async () => { if (await over.confirm('Hapus simpanan?', `“${q.name}” dihapus selamanya dari komputer ini.`, 'Hapus', true)) { await ctx.guard('Menghapus', () => game.deleteSave(q.id)); void load(); } } }));
    }));
  }

  async function newGame(): Promise<void> {
    if (!await leaveOk()) return;
    const lots = await allLots(ctx), tpl = game.templates();
    let lot = lots[Math.min(1, lots.length - 1)], choice: string | null = tpl[0]?.id ?? null;
    const name = h('input', { type: 'text', class: 'text', id: 'gr-name', maxlength: 40, placeholder: 'Rumah Keluarga' }), city = h('input', { type: 'text', class: 'text', id: 'gr-city', maxlength: 32, placeholder: 'Griya Asri' });
    let first: GameMode = together ? 'city' : 'live';
    const lotBox = h('div', { class: 'lots', role: 'radiogroup', 'aria-label': 'Kavling' }), houseBox = h('div', { class: 'houses', role: 'radiogroup', 'aria-label': 'Rumah awal' }), lotHead = h('h3', { text: 'Kavling' }), sum = h('p', { class: 'sum' });
    const maxSide = Math.max(1, ...lots.map((l) => Math.max(l.width, l.depth)));
    const drawing = (l: Lot, house: boolean) => {
      const t = document.createElement('template'), k = 60 / maxSide, w = l.width * k, d = l.depth * k, x = 35 - w / 2, y = 64 - d;
      t.innerHTML = `<svg viewBox="0 0 70 72" aria-hidden="true"><path class="road" d="M0 68h70"/><rect class="lot" x="${x}" y="${y}" width="${w}" height="${d}"/>${house ? `<rect class="hs" x="${x + w * 0.16}" y="${y + d * 0.18}" width="${w * 0.68}" height="${d * 0.52}"/><path class="hl" d="M${x + w * 0.16} ${y + d * 0.44}h${w * 0.68}"/>` : ''}</svg>`;
      return t.content.firstChild as SVGSVGElement;
    };
    const radios = (box: HTMLElement) => box.addEventListener('keydown', (e) => {
      const d = /ArrowRight|ArrowDown/.test(e.key) ? 1 : /ArrowLeft|ArrowUp/.test(e.key) ? -1 : 0, bs = [...box.querySelectorAll('button')];
      if (!d || !bs.length) return;
      e.preventDefault();
      const i = (bs.indexOf(document.activeElement as HTMLButtonElement) + d + bs.length) % bs.length;
      bs[i].click(); box.querySelectorAll('button')[i]?.focus();
    });
    radios(lotBox); radios(houseBox);
    const draw = () => {
      const t = tpl.find((q) => q.id === choice);
      if (t) lot = t.lot; else if (!lots.some((l) => l.id === lot?.id)) lot = lots[Math.min(1, lots.length - 1)];
      const opt = (id: string | null, title: string, text: string, l: Lot, house: boolean) => h('button', { class: 'house', role: 'radio', 'aria-checked': choice === id, tabindex: choice === id ? 0 : -1, onclick: () => { choice = id; draw(); } }, drawing(l, house), h('span', {}, h('strong', { text: title }), h('small', { text }), h('small', { class: 'dim', text: house ? `Kavling ${num(l.width)} × ${num(l.depth)} m` : 'Kavling bebas dipilih' })));
      fill(houseBox, ...tpl.map((q) => opt(q.id, q.name, q.description, q.lot, true)), opt(null, 'Kavling kosong', 'Mulai dari tanah kosong dan bangun semuanya sendiri.', lots.at(-1) ?? { id: '', name: '', width: 10, depth: 15, price: 0 }, false));
      show(lotBox, !t); show(lotHead, !t);
      fill(lotBox, ...lots.map((l) => h('button', { class: 'lotb', role: 'radio', 'aria-checked': lot?.id === l.id, tabindex: lot?.id === l.id ? 0 : -1, onclick: () => { lot = l; draw(); } }, drawing(l, false), h('strong', { text: l.name }), !/\d ?[x×] ?\d/.test(l.name) && h('small', { text: `${num(l.width)} × ${num(l.depth)} m` }), h('small', { text: rupiahShort(l.price) }))));
      setText(sum, lot ? `${t ? t.name : lot.name}. Tanah ${rupiah(lot.price)}${t ? ', ditambah nilai bangunan.' : '.'}` : '');
    };
    draw();
    const start = () => { if (lot) void enter(choice ? 'Menyiapkan rumah' : 'Meratakan tanah', 'Memulai permainan', async () => { await game.newGame({ lot: lot!, template: choice ?? undefined, name: name.value.trim() || undefined, cityName: city.value.trim() || undefined, mode: first }); ctx.save = null; }, () => void newGame()); };
    for (const i of [name, city]) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); });
    const begin = seg<GameMode>({ label: 'Mulai di mode', class: 'mode', value: first, onpick: (v) => { first = v; }, options: [{ value: 'live', label: 'Hidup', icon: 'live' }, { value: 'build', label: 'Bangun', icon: 'build' }, { value: 'city', label: 'Kota', icon: 'city' }] });
    open('new', [headBar('Main baru'), h('div', { class: 'form' }, h('div', { class: 'names' }, h('label', { class: 'stack', for: 'gr-name' }, h('span', { text: 'Nama rumah' }), name), h('label', { class: 'stack', for: 'gr-city' }, h('span', { text: 'Nama kota' }), city), !together && h('div', { class: 'stack' }, h('span', { text: 'Mulai di mode' }), begin.el)), h('h3', { text: 'Rumah awal' }), houseBox, lotHead, lotBox), h('div', { class: 'pfoot' }, sum, btn({ label: 'Mulai', icon: 'play', class: 'primary big', onclick: start }))]);
    name.focus({ preventScroll: true });
  }

  const loadT = h('strong'), loadN = h('span'), wall = h('div', { class: 'lwall', 'aria-hidden': 'true' }, ...Array.from({ length: 24 }, (_, i) => { const m = mark('tile'); m.style.setProperty('--i', String(i)); return m; })), loadBox = h('div', { class: 'loading', role: 'status' }, wall, loadT, loadN);
  /** Roster menyala satu per satu; tanpa angka, cahayanya bergulir. */
  function loading(label: string | null, done = 0, total = 0): void {
    if (label === null) { if (loadBox.isConnected) hide(); return; }
    if (!loadBox.isConnected) open('loading', [loadBox]);
    const known = total > 1;
    setText(loadT, label); setText(loadN, known ? `${done} dari ${total}` : 'Sebentar lagi');
    wall.classList.toggle('wave', !known);
    [...wall.children].forEach((c, i) => c.classList.toggle('lit', known && i < Math.round((done / total) * 24)));
  }

  function settings(): void {
    const p = ctx.prefs, q = p.quality ?? game.engine.quality, save = () => storePrefs(p);
    over.dialog('Pengaturan', [h('h3', { text: 'Kualitas grafis' }),
      seg<Quality>({ label: 'Kualitas grafis', value: q, onpick: (v) => { p.quality = v; game.engine.setQuality(v); save(); }, options: [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'ultra', label: 'Ultra' }] }).el,
      h('p', { class: 'mute', text: 'Pilih Low atau Medium bila gerakan terasa patah. High dan Ultra menambah bayangan dan pantulan.' }),
      switchField('Tampilkan penghitung FPS', p.fps, (v) => { p.fps = v; save(); ctx.mark('second'); }).el, h('h3', { text: 'Ukuran antarmuka' }),
      seg<number>({ label: 'Ukuran antarmuka', value: p.scale, onpick: (v) => { p.scale = v; save(); window.dispatchEvent(new Event('resize')); }, options: [{ value: 0.9, label: 'Kecil' }, { value: 1, label: 'Normal' }, { value: 1.2, label: 'Besar' }, { value: 1.4, label: 'Sangat besar' }] }).el,
      h('p', { class: 'mute', text: 'Animasi mengikuti pilihan “kurangi gerakan” di sistem operasimu.' }), ...offline()], { class: 'small' });
  }
  /** Versi web: simpan seluruh isi game ke perangkat ini. */
  function offline(): Child[] {
    if (!canSaveOffline()) return [];
    const say = h('p', { class: 'mute', text: 'Unduh seluruh isi game (sekitar 250 MB) ke peramban ini. Sesudah itu Griya bisa dibuka tanpa internet.' });
    const b = btn({ label: 'Simpan untuk main tanpa internet', icon: 'download', class: 'wide', onclick: async () => {
      b.disabled = true;
      try { await saveOffline((n, total) => { say.textContent = `Menyimpan ${n} dari ${total} berkas…`; }); say.textContent = 'Selesai. Griya sekarang bisa dibuka tanpa internet di perangkat ini.'; }
      catch { say.textContent = 'Belum berhasil. Periksa internet dan ruang penyimpanan, lalu coba lagi.'; b.disabled = false; }
    } });
    return [h('h3', { text: 'Main tanpa internet' }), b, say];
  }

  function help(): void {
    const g = (title: string, rows: [string, string][]) => h('section', {}, h('h3', { text: title }), h('dl', {}, ...rows.flatMap(([k, v]) => [h('dt', {}, ...k.split(' / ').map((x) => h('kbd', { text: x }))), h('dd', { text: v })])));
    over.dialog('Bantuan dan pintasan', [h('div', { class: 'keys' },
      g('Umum', [['B', 'Ganti mode Bangun atau Hidup'], ['H / K', 'Mode Hidup, Mode Kota'], ['Ctrl+S', 'Simpan'], ['Esc', 'Batalkan alat atau pilihan, lalu buka menu'], ['F1', 'Bantuan ini'], ['PgUp / PgDn', 'Naik atau turun satu lantai'], ['T', 'Ganti tampilan dinding']]),
      g('Kamera', [['Klik kanan + geser', 'Putar kamera'], ['Klik tengah + geser', 'Geser kamera'], ['Roda', 'Perbesar atau perkecil'], ['W A S D', 'Geser kamera atau berjalan'], ['Q / E', 'Putar kiri atau kanan'], ['O / P / J', '3D, denah, jalan kaki']]),
      g('Bangun', [['V / X', 'Alat Pilih, alat Hapus'], ['1–8', 'Buka kelompok alat (saat tidak menggambar)'], ['/', 'Cari di katalog'], ['R', 'Putar benda'], ['F', 'Balik arah pintu atau jendela'], ['Del', 'Hapus pilihan'], ['Ctrl+Z / Ctrl+Y', 'Urungkan, ulangi'], ['Ctrl+C / Ctrl+V / Ctrl+D', 'Salin, tempel, gandakan']]),
      g('Hidup', [['Spasi', 'Jeda atau lanjutkan waktu'], ['1 / 2 / 3', 'Kecepatan waktu'], ['N', 'Karakter berikutnya'], ['C', 'Lihat karakter aktif'], ['M', 'Tampilkan peta'], ['Klik benda', 'Pilih kegiatan']]),
      g('Kota', [['V / X', 'Alat Pilih, alat Gusur'], ['1–8', 'Jalan, Zona, Layanan, Utilitas, Taman, Transportasi, Landmark, Wilayah'], ['L', 'Lapisan peta'], ['R', 'Putar bangunan'], ['Spasi', 'Jeda atau lanjutkan waktu'], [', / .', 'Waktu lebih lambat atau lebih cepat'], ['M', 'Tampilkan peta kota']]))], { class: 'wide' });
  }

  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.dataset.kind !== 'loading' && !e.defaultPrevented) { e.preventDefault(); if (el.dataset.kind === 'pause') hide(); else if (el.dataset.kind !== 'home') back(); } });
  return { el, get visible() { return !el.hidden; }, home, pause, hide: () => hide(), settings, help, loading };
}
