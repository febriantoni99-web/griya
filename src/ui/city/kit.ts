/** Label, ikon, dan komponen kecil bersama Mode Kota. */
import { ERAS, HOME_MODELS, LEADER_TITLES, type ActiveEvent, type Activity, type Career, type Check, type Citizen, type CityEffect, type CityGame, type Command, type Figure, type MissionState, type Model, type ModelCategory, type OverlayId, type Player, type ServiceId, type ZoneId } from '../../city/types';
import { ZONE_COLORS } from '../../city/view/overlay';
import type { Id } from '../../contracts';
import type { Ctx } from '../context';
import { fill, h, meter, nextId, setAttr, setText, type Child, type Control } from '../dom';
import { assetUrl, num, rupiahShort } from '../format';
import { icon, type IconName } from '../icons';

/* ------------------------------------------------------------------ label */
type Label = { label: string; icon: IconName };
/** Warna sama dengan zona di dunia 3D; di antarmuka selalu ditemani label atau ikon. */
export const ZONE: Record<ZoneId, Label & { color: string; note: string }> = {
  rumah: { label: 'Rumah', icon: 'home', color: ZONE_COLORS.rumah, note: 'Warga membangun rumahnya sendiri di sini.' },
  apartemen: { label: 'Apartemen', icon: 'apartment', color: ZONE_COLORS.apartemen, note: 'Hunian padat bertingkat.' },
  niaga: { label: 'Niaga', icon: 'shop', color: ZONE_COLORS.niaga, note: 'Warung, toko, hotel, dan mal.' },
  kantor: { label: 'Kantor', icon: 'office', color: ZONE_COLORS.kantor, note: 'Pekerjaan untuk warga berpendidikan.' },
  industri: { label: 'Industri', icon: 'factory', color: ZONE_COLORS.industri, note: 'Banyak pekerjaan, tetapi berpolusi. Jauhkan dari rumah.' },
  tani: { label: 'Tani', icon: 'farm', color: ZONE_COLORS.tani, note: 'Sawah, kebun, dan ternak.' },
};
export const SERVICE: Record<ServiceId, Label> = {
  polisi: { label: 'Kepolisian', icon: 'shield' }, damkar: { label: 'Pemadam', icon: 'fire' }, kesehatan: { label: 'Kesehatan', icon: 'health' }, pendidikan: { label: 'Pendidikan', icon: 'school' },
  taman: { label: 'Taman', icon: 'tree' }, ibadah: { label: 'Ibadah', icon: 'pray' }, transit: { label: 'Angkutan umum', icon: 'bus' }, belanja: { label: 'Belanja', icon: 'shop' },
};
export const EFFECT: Record<CityEffect, Label> = {
  aman: { label: 'Keamanan', icon: 'shield' }, sehat: { label: 'Kesehatan', icon: 'health' }, didik: { label: 'Pendidikan', icon: 'school' }, bahagia: { label: 'Kebahagiaan', icon: 'moodGood' },
  wisata: { label: 'Wisata', icon: 'landmark' }, ekonomi: { label: 'Ekonomi', icon: 'coin' }, bersih: { label: 'Kebersihan', icon: 'farm' }, lancar: { label: 'Lalu lintas', icon: 'road' },
};
/** low/high = arti nilai 0 dan 100; bad = nilai tinggi itu buruk */
export const OVERLAY: Record<OverlayId, Label & { low: string; high: string; bad?: boolean }> = {
  zona: { label: 'Zona', icon: 'zone', low: '', high: '' },
  listrik: { label: 'Listrik', icon: 'bolt', low: 'Padam', high: 'Menyala' }, air: { label: 'Air', icon: 'drop', low: 'Kering', high: 'Mengalir' },
  bahagia: { label: 'Bahagia', icon: 'moodGood', low: 'Muram', high: 'Bahagia' }, nilai: { label: 'Nilai lahan', icon: 'coin', low: 'Rendah', high: 'Tinggi' },
  polusi: { label: 'Polusi', icon: 'factory', low: 'Bersih', high: 'Tercemar', bad: true }, macet: { label: 'Macet', icon: 'road', low: 'Lancar', high: 'Macet', bad: true },
  polisi: { label: 'Polisi', icon: 'shield', low: 'Jauh', high: 'Terjaga' }, damkar: { label: 'Pemadam', icon: 'fire', low: 'Jauh', high: 'Terjaga' }, kesehatan: { label: 'Kesehatan', icon: 'health', low: 'Jauh', high: 'Dekat' },
  pendidikan: { label: 'Sekolah', icon: 'school', low: 'Jauh', high: 'Dekat' }, taman: { label: 'Taman', icon: 'tree', low: 'Jauh', high: 'Dekat' }, ibadah: { label: 'Ibadah', icon: 'pray', low: 'Jauh', high: 'Dekat' },
  transit: { label: 'Angkutan', icon: 'bus', low: 'Jauh', high: 'Dekat' }, belanja: { label: 'Belanja', icon: 'shop', low: 'Jauh', high: 'Dekat' },
};
export const CATEGORY: Record<ModelCategory, Label> = {
  hunian: { label: 'Hunian', icon: 'home' }, niaga: { label: 'Niaga', icon: 'shop' }, kantor: { label: 'Kantor', icon: 'office' }, industri: { label: 'Industri', icon: 'factory' }, tani: { label: 'Tani', icon: 'farm' },
  pemerintahan: { label: 'Pemerintahan', icon: 'gov' }, layanan: { label: 'Layanan', icon: 'health' }, ibadah: { label: 'Ibadah', icon: 'pray' }, transportasi: { label: 'Transportasi', icon: 'bus' },
  utilitas: { label: 'Utilitas', icon: 'plug' }, taman: { label: 'Taman', icon: 'tree' }, landmark: { label: 'Landmark', icon: 'landmark' }, asal: { label: 'Kampung asal', icon: 'home' },
};
export const ACTIVITY: Record<Activity, string> = { rumah: 'Di rumah', berangkat: 'Berangkat kerja', kerja: 'Sedang bekerja', sekolah: 'Di sekolah', pulang: 'Dalam perjalanan pulang', santai: 'Bersantai di kota' };
export const EDU = ['Tidak bersekolah', 'Sekolah dasar', 'Sekolah menengah', 'Perguruan tinggi'];
export const STAGE = ['Fondasi', 'Rangka', 'Dinding', 'Atap', 'Selesai'];

export const cityOf = (ctx: Ctx): CityGame => ctx.game.city;
export const leaderTitle = (g: CityGame): string => LEADER_TITLES[g.sim.state.era];
export const leaderOf = (g: CityGame): Player | undefined => Object.values(g.sim.state.players).find((p) => p.leader);
export const eraNote = (era: number): string => `Terbuka di era ${ERAS[era] ?? 'berikutnya'}`;
export const dailyNet = (g: CityGame): number => g.sim.state.budget.reduce((t, b) => t + b.amount, 0);
export const pendingEvents = (g: CityGame): ActiveEvent[] => g.sim.state.events.filter((e) => !e.resolved && e.until > g.sim.state.minutes && !!g.events.find((d) => d.id === e.id)?.choices.length);
export const claimable = (g: CityGame): MissionState[] => g.sim.state.missions.filter((m) => m.done && !m.claimed);
export const signed = (n: number, digits = 0): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n), digits)}`;
export const signedRp = (n: number): string => `${n > 0 ? '+' : ''}${rupiahShort(n)}`;
export const hm = (v: number): string => `${String(Math.floor(v)).padStart(2, '0')}.${String(Math.round((v % 1) * 60)).padStart(2, '0')}`;

/** Jalankan perintah; penolakan dijelaskan lewat pemberitahuan. */
export function order(ctx: Ctx, cmd: Command, good?: string): Check {
  const r = cityOf(ctx).do(cmd);
  if (!r.ok) ctx.over.toast(r.reason ?? 'Tindakan ini belum bisa dilakukan.', 'bad'); else { ctx.unsaved = true; if (good) ctx.over.toast(good, 'good'); }
  ctx.mark('city', 'cityTool');
  return r;
}
export const tryOut = (g: CityGame, cmd: Command): Check => g.sim.check(cmd, g.me);

/* ------------------------------------------------------------------ komponen */

/** Seperti keyed(), ditambah fokus papan ketik yang kembali ke tombol yang sama (atribut data-k) setelah isi dibangun ulang. */
export function live(el: HTMLElement & { _sig?: string }, sig: string, build: () => Child[]): boolean {
  if (el._sig === sig) return false;
  el._sig = sig;
  const a = document.activeElement, k = a && el.contains(a) ? a.closest<HTMLElement>('[data-k]')?.dataset.k : undefined;
  fill(el, ...build());
  if (k) [...el.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus({ preventScroll: true });
  return true;
}

/** Gambar kecil aset; ikon bila gambarnya belum ada. */
export function photo(ctx: Ctx, id: Id, fallback: IconName, cls = ''): HTMLElement {
  const box = h('span', { class: `thumb ${cls}` }), a = ctx.game.assets.asset(id);
  if (!a?.thumb) { box.append(icon(fallback)); return box; }
  const img = h('img', { src: assetUrl(a.thumb), alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', onerror: () => img.replaceWith(icon(fallback)) });
  box.append(img);
  return box;
}

export const chip = (text: string, ic?: IconName, cls = '', tip?: string): HTMLElement => h('span', { class: `chip ${cls}`, 'data-tip': tip }, ic && icon(ic), text);
/** Dampak bertanda: hijau naik, tanah liat turun; tandanya selalu tertulis. */
export const effectChips = (e: Partial<Record<CityEffect, number>> | undefined): HTMLElement[] =>
  Object.entries(e ?? {}).filter(([, v]) => v).map(([k, v]) => chip(`${EFFECT[k as CityEffect].label} ${signed(v!, 1)}`, EFFECT[k as CityEffect].icon, v! > 0 ? 'up' : 'dn'));
/** Fakta sebuah bangunan sebagai chip. */
export function modelChips(m: Model): HTMLElement[] {
  const out: HTMLElement[] = [];
  const use = (v: number, ic: IconName, name: string) => { if (v) out.push(chip(`${signed(-v)} ${name}`, ic, v < 0 ? 'up' : '')); };
  if (m.homes) out.push(chip(`${num(m.homes, 0)} keluarga`, 'home'));
  if (m.jobs) out.push(chip(`${num(m.jobs, 0)} kerja`, 'briefcase', '', `${num(m.jobs, 0)} lowongan kerja`));
  for (const s of m.service ?? []) out.push(chip(`${SERVICE[s.id].label} ${s.radius} petak`, SERVICE[s.id].icon, 'up', `Melayani sejauh ${s.radius} petak, kekuatan ${num(s.strength, 0)}`));
  use(m.power, 'bolt', 'listrik'); use(m.water, 'drop', 'air');
  if (m.waste < 0) use(m.waste, 'trash2', 'sampah');
  if (m.pollution) out.push(chip(`Polusi ${num(m.pollution, 0)}`, 'factory', 'dn'));
  out.push(...effectChips(m.effect));
  return out;
}

export function bar(label: string, value: number, text: string, tone: 'ok' | 'low' = value < 0.35 ? 'low' : 'ok'): HTMLElement {
  const m = meter(label); m.set(value); m.tone(tone);
  return h('div', { class: 'skill' }, h('span', { text: label }), m.el, h('b', { text }));
}

/** Penggeser angka: teks langsung saat digeser, perintah baru dikirim saat dilepas. */
export function slider(o: { label: string; icon: IconName; min: number; max: number; step: number; value: number; show: (v: number) => string; oncommit: (v: number) => boolean }): Control<number> & { lock(v: boolean): void } {
  const id = nextId('s');
  let hold = 0, pressed = false, cur = o.value;
  const out = h('b', { class: 'sl-v' });
  const input = h('input', { id, type: 'range', min: o.min, max: o.max, step: o.step, oninput: () => paint(Number(input.value)), onchange: () => { pressed = false; if (o.oncommit(Number(input.value))) hold = Date.now() + 1500; else { input.value = String(cur); paint(cur); } } });
  const paint = (v: number) => { setText(out, o.show(v)); input.style.setProperty('--p', `${((v - o.min) / (o.max - o.min)) * 100}%`); setAttr(input, 'aria-valuetext', o.show(v)); };
  input.value = String(o.value); paint(o.value);
  input.addEventListener('pointerdown', () => { pressed = true; });
  for (const t of ['pointerup', 'pointercancel', 'blur'] as const) input.addEventListener(t, () => { pressed = false; });
  return {
    el: h('div', { class: 'sl' }, icon(o.icon), h('label', { for: id, text: o.label }), out, input),
    // saat daring nilai baru datang dari server; jangan loncat balik sebelum itu
    set(v) { cur = v; if (pressed || Date.now() < hold || Number(input.value) === v) return; input.value = String(v); paint(v); },
    lock(v) { if (input.disabled !== v) input.disabled = v; },
  };
}

/** Penjelasan untuk pemain yang bukan pemimpin. */
export function lockNote(ctx: Ctx, what: string): HTMLElement {
  const boss = leaderOf(cityOf(ctx));
  return h('div', { class: 'lock-note' }, icon('lock'), h('div', {}, h('strong', { text: 'Khusus pemimpin kota' }), h('p', { text: `${what} ${boss ? `Pemimpin sekarang: ${boss.name}.` : 'Kota ini belum punya pemimpin.'}` }),
    h('button', { class: 'link', 'data-k': 'vote', onclick: () => ctx.openDock('bersama'), text: 'Buka pemungutan suara' })));
}

export function findCareer(g: CityGame, id: Id | null): Career | undefined { return id ? g.careers().find((c) => c.id === id) : undefined; }
/** Nama pekerjaan, termasuk pekerjaan buatan pemain. */
export const careerName = (g: CityGame, id: Id | null): string => (id ? findCareer(g, id)?.name ?? g.sim.state.custom.find((c) => c.id === id)?.name ?? 'Bekerja' : 'Tidak bekerja');
/** Pekerjaan warga siap tampil; warga bisa punya tempat kerja tanpa profesi khusus. */
export const jobOf = (g: CityGame, c: Citizen): string => (c.career ? careerName(g, c.career) : c.work ? 'Pekerja' : c.age < 6 ? 'Balita' : c.age < 18 ? 'Pelajar' : 'Tidak bekerja');
export function citizenOf(g: CityGame, figure: Id): Citizen | undefined { for (const c of g.sim.state.citizens.values()) if (c.figure === figure) return c; return undefined; }
export const figureOf = (g: CityGame, c: Citizen): Figure | undefined => (c.figure ? g.roster.find((f) => f.id === c.figure) : undefined);
export function buildingName(g: CityGame, id: number): string { const b = g.sim.state.buildings.get(id); return b ? g.model(b.model)?.name ?? HOME_MODELS.find((m) => m.id === b.model)?.name ?? 'Bangunan' : ''; }
