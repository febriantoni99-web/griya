/** Panel Warga: tokoh kota dan seluruh penduduk, dengan pencarian, letak di peta, dan pilihan karakter utama. */
import type { Citizen, CityGame, Figure } from '../../city/types';
import type { Ctx, Part } from '../context';
import { btn, empty, fill, h, seg, type Child } from '../dom';
import { num } from '../format';
import { icon } from '../icons';
import { portrait } from '../people';
import { ACTIVITY, careerName, chip, citizenOf, figureOf, jobOf, live } from './kit';
import { make } from './panels';

/** Potret tokoh; warga biasa memakai ikon karena rupanya diturunkan oleh gambar kota. */
export const face = (g: CityGame, c: Citizen | null, f: Figure | undefined = c ? figureOf(g, c) : undefined): HTMLElement => h('span', { class: `ava ${f ? '' : 'anon'}` }, f ? portrait(f) : icon('person'));
export function goSee(g: CityGame, id: number): void { g.select({ citizen: id }); g.focus({ citizen: id }); }

const LIMIT = 60;
export function peoplePanel(ctx: Ctx): Part {
  const g = ctx.game.city;
  return make((el) => {
    let tab: 'tokoh' | 'semua' = 'tokoh', query = '', open: string | null = null, timer = 0;
    const search = h('input', { type: 'search', placeholder: 'Cari nama atau pekerjaan', 'aria-label': 'Cari warga', oninput: () => { clearTimeout(timer); timer = window.setTimeout(() => { query = search.value.trim().toLowerCase(); draw(); }, 120); } });
    const tabs = seg<'tokoh' | 'semua'>({ label: 'Daftar warga', value: tab, onpick: (v) => { tab = v; draw(); }, options: [{ value: 'tokoh', label: 'Tokoh' }, { value: 'semua', label: 'Semua warga' }] });
    const count = h('p', { class: 'mute', 'aria-live': 'polite' }), list = h('div', { class: 'folk' });
    el.append(tabs.el, h('div', { class: 'search' }, icon('search'), search), count, list);

    async function play(f: Figure): Promise<void> {
      if (await ctx.over.confirm(`Jadikan ${f.name} karakter utama?`, `Karakter utama keluargamu berganti rupa, nama, sifat, dan pekerjaan menjadi ${f.name}. Rumah dan uang tetap sama.`, 'Jadikan karakter utama')) { g.playAs(f.id); ctx.over.toast(`Kamu sekarang bermain sebagai ${f.name}.`, 'good'); }
    }
    function detail(f: Figure): HTMLElement {
      const c = citizenOf(g, f.id);
      return h('div', { class: 'folk-d' }, h('p', { text: f.bio }), h('div', { class: 'chips' }, ...f.traits.map((t) => chip(t))), h('p', { class: 'mute', text: c ? `${ACTIVITY[g.sim.activity(c)]}. ${c.note}` : 'Belum tinggal di kota ini. Tokoh datang saat kota bertambah besar.' }),
        h('div', { class: 'pair' }, btn({ label: 'Lihat di peta', icon: 'focus', disabled: !c, onclick: () => goSee(g, c!.id) }), btn({ label: 'Mainkan', icon: 'person', class: 'primary', onclick: () => void play(f) })));
    }
    function draw(): void {
      const s = g.sim.state, hit = (name: string, job: string) => !query || `${name} ${job}`.toLowerCase().includes(query);
      if (tab === 'tokoh') {
        const here = new Set<string>(); for (const c of s.citizens.values()) if (c.figure) here.add(c.figure);
        const l = g.roster.filter((f) => hit(f.name, careerName(g, f.career))), c = open ? citizenOf(g, open) : undefined;
        live(list, `t|${query}|${open}|${here.size}|${l.length}|${c ? g.sim.activity(c) + c.note : ''}`, () => (l.length ? l.map((f) => h('article', { class: open === f.id ? 'on' : '' },
          h('button', { class: 'folk-b', 'data-k': f.id, 'aria-expanded': open === f.id, onclick: () => { open = open === f.id ? null : f.id; draw(); } }, face(g, null, f), h('span', {}, h('strong', { text: f.name }), h('small', { text: `${f.age} tahun, ${careerName(g, f.career).toLowerCase()}` })), here.has(f.id) && h('span', { class: 'here', role: 'img', 'aria-label': 'Tinggal di kota', 'data-tip': 'Tinggal di kota' }, icon('home'))), open === f.id && detail(f))) : none()));
        count.textContent = `${num(l.length, 0)} tokoh, ${num(here.size, 0)} sudah tinggal di kota`;
        return;
      }
      const l: Citizen[] = []; let total = 0;
      for (const c of s.citizens.values()) if (hit(c.name, jobOf(g, c))) { total++; if (l.length < LIMIT) l.push(c); }
      live(list, `s|${query}|${l.map((c) => `${c.id}${g.sim.activity(c)}`).join()}`, () => (l.length ? l.map((c) => h('article', {}, h('button', { class: 'folk-b', 'data-k': `c${c.id}`, onclick: () => goSee(g, c.id) }, face(g, c), h('span', {}, h('strong', { text: c.name }), h('small', { text: `${c.age} tahun, ${jobOf(g, c).toLowerCase()}. ${ACTIVITY[g.sim.activity(c)]}` })), icon('focus', 'end')))) : none()));
      count.textContent = total > l.length ? `${num(total, 0)} warga, tampil ${LIMIT} pertama. Ketik untuk mencari.` : `${num(total, 0)} warga`;
    }
    const none = (): Child[] => [empty('search', 'Tidak ada yang cocok', 'Coba nama atau pekerjaan lain.')];
    fill(list);
    return (d) => { if (d.has('city') || d.has('mode')) draw(); };
  });
}
