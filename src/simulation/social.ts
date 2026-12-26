/** Hubungan antar karakter, obrolan, dan tetangga yang bertamu. */
import { figureOf, ROSTER } from '../city/roster';
import type { CharacterState, Goal, Id, Relationship, Vec3 } from '../contracts';
import { hourOf, weekday, dayOf } from './time';
import { clamp, isGuest, newRuntime, residents, rtOf, type World } from './world';

export function relation(w: Pick<World, 'state'>, a: Id, b: Id): Relationship | undefined {
  return w.state.relationships.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
}
export function relate(w: Pick<World, 'state'>, a: Id, b: Id, delta: number): Relationship {
  let r = relation(w, a, b);
  if (!r) w.state.relationships.push(r = { a, b, value: 10, kind: 'teman' });
  r.value = clamp(r.value + delta, -100, 100);
  if (r.kind === 'tetangga' && r.value >= 55) r.kind = 'teman';
  return r;
}

/** Sedang bisa diajak bicara: menganggur atau melakukan kegiatan ringan. */
const LIGHT = new Set(['sit', 'watch_tv', 'relax', 'eat', 'drink', 'garden', 'read', 'play', 'cook', 'wash_dishes']);
export const talkable = (c: CharacterState): boolean =>
  c.mode === 'idle' || (c.mode === 'use' && !!c.current && LIGHT.has(c.current.action));

/** Titik berdiri di dekat lawan bicara, dimulai dari sisi pengunjung. */
export function chatGoals(w: World, from: CharacterState, target: CharacterState): Goal[] {
  const base = target.mode === 'use' ? rtOf(w, target.id).goal?.pos ?? target.pos : target.pos;
  const a0 = Math.atan2(from.pos[0] - base[0], from.pos[2] - base[2]), r = target.mode === 'use' && target.current?.item ? 0.75 : 0.95;
  return [0, 1, -1, 2, -2, 3, -3, 4].map((k) => {
    const a = a0 + (k * Math.PI) / 4;
    return { pos: [base[0] + Math.sin(a) * r, target.level ? w.doc.levels[target.level]?.elevation ?? 0 : 0, base[2] + Math.cos(a) * r], level: target.level };
  });
}
export const faceTo = (from: Vec3, to: Vec3): number => Math.atan2(to[0] - from[0], to[2] - from[2]);

/** Akhir obrolan: nilai hubungan berubah menurut lama bicara dan suasana hati keduanya. */
export function chatOutcome(w: World, a: CharacterState, b: CharacterState, share: number): void {
  if (share < 0.2) return;
  const tense = clamp((45 - Math.min(a.mood, b.mood)) / 45, 0, 1);
  if (w.rand() < 0.025 + tense * 0.4) {
    relate(w, a.id, b.id, -(3 + 5 * w.rand()) * share);
    w.notify(`${a.name} dan ${b.name} berselisih kecil.`, 'bad', `selisih:${a.id}:${b.id}`, 720);
  } else {
    const bonus = [a, b].reduce((s, c) => s + (c.traits.includes('Ramah') ? 0.8 : 0) + (c.traits.includes('Humoris') ? 0.8 : 0), 0);
    relate(w, a.id, b.id, (2.5 + 2.5 * w.rand() + bonus) * share);
  }
}

/** Perubahan harian: hubungan yang tidak dirawat mendingin perlahan. */
export function relationshipsDay(w: World): void {
  for (const r of w.state.relationships) {
    const floor = r.kind === 'pasangan' || r.kind === 'keluarga' ? 40 : 0;
    if (r.value > floor) r.value = Math.max(floor, r.value - 0.6);
    else if (r.value < 0) r.value = Math.min(0, r.value + 0.8);
  }
}

type Look = CharacterState['look'];
type Visitor = { id: Id; name: string; asset: Id; age: number; traits: string[]; look: Look };
/** Tetangga hanya masuk ke state.characters selama bertamu; nama mereka tetap di sini. */
export const NEIGHBORS: Visitor[] = [
  { id: 'tetangga_wati', name: 'Bu Wati', asset: 'warga_paruhbaya_wanita', age: 52, traits: ['Ramah', 'Hobi masak'], look: { skin: '#a9744f', hair: 'sanggul', hairColor: '#3a3230', top: 'blus', bottom: 'rok', topColor: '#7a4f86', bottomColor: '#3d3a40' } },
  { id: 'tetangga_joko', name: 'Pak Joko', asset: 'warga_paruhbaya_pria', age: 57, traits: ['Humoris', 'Pencinta alam'], look: { skin: '#94623f', hair: 'pendek', hairColor: '#6b6662', top: 'kemeja', bottom: 'celana', topColor: '#4f7350', bottomColor: '#4a4238' } },
  { id: 'tetangga_lestari', name: 'Lestari', asset: 'warga_dewasa_wanita', age: 28, traits: ['Aktif', 'Ramah'], look: { skin: '#b98058', hair: 'panjang', hairColor: '#211a18', top: 'kaos', bottom: 'celana', topColor: '#c9803e', bottomColor: '#35435a' } },
  { id: 'tetangga_yohanes', name: 'Yohanes', asset: 'warga_dewasa_pria', age: 34, traits: ['Santai', 'Humoris'], look: { skin: '#6f452c', hair: 'pendek', hairColor: '#15110f', top: 'kaos', bottom: 'celana', topColor: '#33658a', bottomColor: '#2f2f33' } },
  { id: 'tetangga_dimas', name: 'Dimas', asset: 'warga_remaja_pria', age: 16, traits: ['Aktif', 'Humoris'], look: { skin: '#a06c48', hair: 'pendek', hairColor: '#181311', top: 'kaos', bottom: 'celana', topColor: '#b8472f', bottomColor: '#3a4657' } },
  { id: 'tetangga_putri', name: 'Putri', asset: 'warga_remaja_wanita', age: 15, traits: ['Kutu buku', 'Ramah'], look: { skin: '#b67f57', hair: 'panjang', hairColor: '#1c1614', top: 'kaos', bottom: 'rok', topColor: '#d9b44a', bottomColor: '#4c5f7a' } },
  { id: 'tetangga_rafi', name: 'Rafi', asset: 'warga_anak_pria', age: 9, traits: ['Aktif', 'Humoris'], look: { skin: '#9a653f', hair: 'cepak', hairColor: '#17120f', top: 'kaos', bottom: 'celana_pendek', topColor: '#2f8f6b', bottomColor: '#35405a' } },
  { id: 'tetangga_nisa', name: 'Nisa', asset: 'warga_anak_wanita', age: 8, traits: ['Ramah', 'Kutu buku'], look: { skin: '#b07a52', hair: 'kuncir_dua', hairColor: '#1a1412', top: 'kaos', bottom: 'rok', topColor: '#d97a8c', bottomColor: '#5b4a7a' } },
  { id: 'tetangga_karto', name: 'Mbah Karto', asset: 'warga_lansia_pria', age: 71, traits: ['Bijak', 'Humoris'], look: { skin: '#8d5c3b', hair: 'peci', hairColor: '#d8d4cc', top: 'kemeja', bottom: 'sarung', topColor: '#e4ddcb', bottomColor: '#4b5a3f' } },
  { id: 'tetangga_sumi', name: 'Mbah Sumi', asset: 'warga_lansia_wanita', age: 68, traits: ['Ramah', 'Penyabar'], look: { skin: '#a5744d', hair: 'sanggul', hairColor: '#cfcac2', top: 'kebaya', bottom: 'sarung', topColor: '#8f4a55', bottomColor: '#5a3f2c' } },
];
/** Tokoh kota yang juga bisa bertamu; anak kecil tidak datang sendirian dari seberang kota. */
const VISITORS: Visitor[] = ROSTER.filter((f) => f.age >= 15);
const NEAR = 0.6;               // peluang tamunya tetangga dekat, selebihnya tokoh kota
/** Satu angka acak menentukan tamu. Tokoh yang sedang diperankan keluarga pemain digantikan tetangga. */
function pickVisitor(w: World): Visitor {
  const r = w.rand(), near = NEIGHBORS[Math.floor((r < NEAR ? r / NEAR : (r - NEAR) / (1 - NEAR)) * NEIGHBORS.length)];
  if (r < NEAR) return near;
  const far = VISITORS[Math.floor(((r - NEAR) / (1 - NEAR)) * VISITORS.length)];
  return Object.values(w.state.characters).some((c) => c.id === far.id || c.name === far.name) ? near : far;
}
/** Nama untuk id di relationships, termasuk tetangga dan tokoh kota yang sedang tidak bertamu. */
export const personName = (w: Pick<World, 'state'>, id: Id): string =>
  w.state.characters[id]?.name ?? NEIGHBORS.find((n) => n.id === id)?.name ?? figureOf(id)?.name ?? 'Seseorang';

/** Dipanggil tiap jam. Mengembalikan tamu baru yang sudah ditempatkan di depan lahan, atau null. */
export function maybeVisit(w: World, front: Goal): CharacterState | null {
  const now = w.state.minutes, h = Math.floor(hourOf(now)), weekend = [0, 6].includes(weekday(dayOf(now)));
  if (w.mem.guest || ['hujan', 'badai'].includes(w.state.weather.kind)) return null;
  if (!((h >= 16 && h <= 19) || (weekend && h >= 9 && h <= 11))) return null;
  const hosts = residents(w).filter(talkable);
  if (!hosts.length || w.rand() > 0.09) return null;
  const n = pickVisitor(w);
  const c: CharacterState = {
    id: n.id, name: n.name, asset: n.asset, age: n.age, traits: [...n.traits, 'Tamu'], look: { ...n.look },
    needs: { lapar: 80, energi: 80, kebersihan: 90, kenyamanan: 75, hiburan: 65, sosial: 35 }, mood: 75, job: null,
    pos: [...front.pos], rot: Math.PI, level: front.level, mode: 'idle', current: null, progress: 0, queue: [], autonomy: true,
    schedule: [], skills: {},
  };
  if (!hosts.some((p) => w.mover.reachable(p.id, front))) return null;
  w.state.characters[c.id] = c;
  w.mem.rt[c.id] = { ...newRuntime(now), thinkAt: now + 3 };          // beri waktu lapisan 3D memuat badan tamu
  w.mem.guest = { id: c.id, leaveAt: now + 60 + Math.round(60 * w.rand()) };
  for (const p of residents(w)) if (!relation(w, p.id, c.id)) w.state.relationships.push({ a: p.id, b: c.id, value: 15, kind: 'tetangga' });
  w.notify(`${c.name} datang bertamu.`, 'good');
  return c;
}

export function removeGuest(w: World, id: Id): void {
  if (!isGuest(w, id)) return;
  delete w.state.characters[id];
  delete w.mem.rt[id];
  w.mem.guest = null;
}
