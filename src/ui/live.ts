/** HUD mode Hidup: kartu warga (potret, mood, kebutuhan, antrean), minimap, dan menu interaksi benda. */
import { drawMinimap, type MapPerson } from '../building/plan';
import { NEEDS, type CharacterState, type Item } from '../contracts';
import type { Ctx, Dirty, Part } from './context';
import { empty, h, iconBtn, keyed, meter, setAttr, setText, show, switchField } from './dom';
import { ACTION_ICON, cap, moodIcon, moodWord, NEED, needWord, rupiah } from './format';
import { icon, setIcon } from './icons';
import { doing, isGuest, lookSig, portrait, residents, setPortrait } from './people';

export function createLive(ctx: Ctx): Part & { openActionMenu(x: number, y: number, item: Item): void } {
  const { game } = ctx, { sim } = game;
  const me = (): CharacterState | undefined => (game.activeCharacter ? sim.state.characters[game.activeCharacter] : undefined);

  const strip = h('div', { class: 'family', role: 'group', 'aria-label': 'Ganti karakter' });
  const face = h('span', { class: 'ava big' }), name = h('strong'), sub = h('small');
  const moodI = icon('moodOk'), moodT = h('span'), moodM = meter('Suasana hati'), mood = h('div', { class: 'mood' }, moodI, moodT, moodM.el);
  const needs = NEEDS.map((n) => {
    const m = meter(NEED[n].label), word = h('span', { class: 'need-w' }), low = icon('warn', 'need-i');
    const el = h('div', { class: 'need' }, icon(NEED[n].icon), h('span', { class: 'need-l', text: NEED[n].label }), m.el, word, low);
    return { n, m, word, el };
  });
  const now = h('div', { class: 'now' }), nowI = icon('kenyamanan'), nowT = h('span'), nowB = h('i'), nowX = iconBtn({ label: 'Batalkan kegiatan ini', icon: 'close', onclick: () => { const c = me(); if (c?.current) { sim.cancel(c.id, c.current.id); ctx.mark('sim'); } } });
  now.append(nowI, nowT, nowX, h('span', { class: 'now-p', 'aria-hidden': 'true' }, nowB));
  const queue = h('ol', { class: 'queue', 'aria-label': 'Antrean kegiatan' });
  const auto = switchField('Bertindak sendiri', true, (v) => { const c = me(); if (c) { sim.setAutonomy(c.id, v); ctx.mark('sim'); } }, 'auto');
  const find = iconBtn({ label: 'Lihat karakter ini', icon: 'focus', key: 'C', onclick: () => { const c = me(); if (c) game.engine.focus([c.pos[0], c.pos[1] + 1, c.pos[2]], 7); } });
  const full = h('div', { class: 'card-live' }, h('div', { class: 'who' }, face, h('div', { class: 'who-t' }, name, sub), find), mood, h('div', { class: 'needs' }, ...needs.map((n) => n.el)), h('div', { class: 'act' }, now, queue), auto.el);
  const nobody = empty('people', 'Belum ada warga', 'Mulai permainan baru untuk mendatangkan keluarga.');
  const card = h('section', { class: 'hud', 'aria-label': 'Karakter aktif' }, strip, full, nobody);

  const cv = h('canvas', { class: 'map-c', role: 'img', 'aria-label': 'Peta kecil rumah dan warga' });
  const map = h('section', { class: 'map', 'aria-label': 'Peta' }, cv);
  let mapOn = true, broken = false;
  const mapBtn = iconBtn({ label: 'Tampilkan peta', icon: 'map', key: 'M', class: 'map-b', onclick: () => { mapOn = !mapOn; sync(); } });
  const sync = () => { show(cv, mapOn); setAttr(mapBtn, 'aria-pressed', String(mapOn)); map.classList.toggle('off', !mapOn); };
  map.append(mapBtn); sync();
  const el = h('div', { class: 'live' }, card, map);

  function drawMap(): void {
    if (!mapOn || broken || !cv.clientWidth) return;
    const r = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), hh = Math.round(cv.clientHeight * r);
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
    const g = cv.getContext('2d');
    if (!g) return;
    const people: MapPerson[] = Object.values(sim.state.characters).filter((c) => c.mode !== 'away').map((c) => ({ pos: c.pos, level: c.level, color: isGuest(c) ? '#e9b44c' : '#c4562f', active: c.id === game.activeCharacter }));
    try { drawMinimap(g, game.store.doc, game.assets, ctx.level, people); } catch (err) { broken = true; console.warn('Minimap dimatikan', err); }
  }

  function openActionMenu(x: number, y: number, item: Item): void {
    const c = me(), meta = game.assets.asset(item.asset), title = meta?.name ?? cap(item.asset);
    if (game.mode !== 'live') return;
    const acts = sim.actionsFor(item);
    const items = c && c.mode !== 'away' ? acts.map((a) => ({ label: a.label, icon: ACTION_ICON[a.action], run: () => { sim.enqueue(c.id, { action: a.action, item: item.id, point: a.point, auto: false, label: a.label }); ctx.mark('sim'); } })) : [];
    if (meta?.light || meta?.category === 'lampu') {
      const on = item.on !== false;
      items.push({ label: on ? 'Matikan lampu' : 'Nyalakan lampu', icon: 'bulb', run: () => ctx.edit('Saklar', (tx) => tx.patch('items', item.id, { on: !on })) });
    }
    ctx.over.menu({ x, y }, title, items, { sub: c ? (c.mode === 'away' ? `${c.name} sedang di luar rumah` : `Untuk ${c.name}`) : meta ? rupiah(meta.price) : undefined, emptyText: c ? 'Tidak ada yang bisa dilakukan di sini.' : 'Pilih karakter lebih dulu.' });
  }

  return {
    el, openActionMenu,
    render(d: ReadonlySet<Dirty>) {
      if (d.has('mode')) show(el, game.mode === 'live');
      if (game.mode !== 'live' || !(d.has('tick') || d.has('sim') || d.has('character') || d.has('mode'))) return;
      const all = Object.values(sim.state.characters), home = residents(sim.state), c = me();
      show(full, !!c); show(nobody, !all.length); show(strip, home.length > 1);
      keyed(strip, home.map((p) => `${p.id}${lookSig(p)}${p.id === game.activeCharacter}`).join('|'), () => home.map((p) => h('button', { class: 'fam', 'aria-pressed': p.id === game.activeCharacter, 'aria-label': p.name, 'data-tip': p.name, 'data-key': 'N', onclick: () => game.setActiveCharacter(p.id) }, portrait(p))));
      if (!c) return;
      setPortrait(face, c); setText(name, c.name);
      setText(sub, `${c.age} tahun, ${sim.jobs.find((j) => j.id === c.job)?.name ?? 'tidak bekerja'}`);
      setIcon(moodI, moodIcon(c.mood)); setText(moodT, moodWord(c.mood)); moodM.set(c.mood / 100); moodM.tone(c.mood < 35 ? 'low' : 'ok');
      for (const q of needs) {
        const v = c.needs[q.n];
        q.m.set(v / 100); q.m.tone(v < 35 ? 'low' : 'ok'); setText(q.word, needWord(v)); q.el.classList.toggle('low', v < 35);
      }
      setText(nowT, doing(c)); setIcon(nowI, c.current ? ACTION_ICON[c.current.action] : c.mode === 'away' ? 'briefcase' : c.mode === 'walk' ? 'walk' : 'kenyamanan');
      nowB.style.width = `${Math.round((c.current ? c.progress : 0) * 100)}%`; show(nowX, !!c.current); now.classList.toggle('idle', !c.current);
      keyed(queue, c.queue.map((q) => q.id).join(), () => c.queue.map((q) => h('li', {}, icon(ACTION_ICON[q.action]), h('span', { text: q.label }), q.auto && h('small', { text: 'otomatis' }), iconBtn({ label: `Batalkan ${q.label}`, icon: 'close', onclick: () => { sim.cancel(c.id, q.id); ctx.mark('sim'); } }))));
      auto.set(c.autonomy);
      if (d.has('tick') || d.has('mode')) drawMap();
    },
  };
}
