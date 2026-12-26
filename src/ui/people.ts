/** Potret warga dari data `look`, dan teks status. */
import { careerOf } from '../city/careers';
import { figureOf } from '../city/roster';
import type { CharacterState, Id, SimState } from '../contracts';
import { keyed, h } from './dom';

const hex = (s: string, d: string): string => (/^#[0-9a-f]{3,8}$/i.test(s) ? s : d);
const HAIR: Record<string, string> = {
  pendek: '<path d="M13 23c-1-9 4-13 11-13s12 4 11 13c-2-5-4-7-6-7-4 1-9 1-12 0-2 1-3 4-4 7z"/>',
  // bagian belakang rambut panjang dan kuncir ada di BACK
  panjang: '<path d="M13 24c-1-9 4-14 11-14s12 5 11 14c-1-4-3-6-6-7-4 0-8-1-10-3-1 4-4 5-6 10z"/>',
  sanggul: '<circle cx="24" cy="8.500" r="5"/><path d="M13 24c-1-9 4-13 11-13s12 4 11 13c-2-5-5-8-11-8s-9 3-11 8z"/>',
  botak: '',
};
const HIJAB = '<path d="M9 44c1-6 2-10 2-18C11 14 16 8 24 8s13 6 13 18c0 8 1 12 2 18zM24 14c-5 0-8 4-8 10s3 11 8 11 8-5 8-11-3-10-8-10z" fill-rule="evenodd"/>';
const PECI = '<path fill="#19181d" d="M13.200 17.500 15 7.500c5-1.500 13-1.500 18 0l1.800 10c-6-2.200-15.600-2.200-21.600 0z"/><path d="M14 13.500c6-1.800 14-1.800 20 0" stroke="#fff" stroke-opacity=".14" fill="none"/>';
/** digambar di belakang wajah */
const BACK: Record<string, string> = {
  panjang: '<path d="M12 38c-2-20 1-29 12-29s14 9 12 29z"/>',
  kuncir_dua: '<path d="M14 18c-6-2-10 3-8 12 1 3 4 4 5 1 1-4 0-7 4-8zM34 18c6-2 10 3 8 12-1 3-4 4-5 1-1-4 0-7-4-8z"/>',
  ekor_kuda: '<path d="M31 12c8-3 12 5 9 17-1 4-5 4-5 0 0-5 0-8-5-10z"/>',
};

const helm = (color: string): string => `<path fill="${color}" d="M12 18c0-9 5-13 12-13s12 4 12 13z"/><path d="M10 17h28v2.600H10z" fill="${color}"/><path d="M10 18.600h28v1.200H10zM22.500 5h3v12h-3z" fill="#000" opacity=".16"/>`;
const lebar = (color: string): string => `<path fill="${color}" d="M15 16c0-7 3-10 9-10s9 3 9 10z"/><ellipse cx="24" cy="16.500" rx="17" ry="3.200" fill="${color}"/><path d="M15.300 13.500h17.400v2H15.300z" fill="#000" opacity=".25"/>`;
/** Topi kerja sederhana, menurut id aksesori. */
const HATS: Record<string, string> = {
  helm_proyek: helm('#e8b92e'), helm_ojek: helm('#2f8f5b'), helm_damkar: helm('#c23a2c'),
  topi_polisi: '<path fill="#5a4632" d="M10 11c4-5 24-5 28 0l-3 5H13z"/><path fill="#1f1c1a" d="M13 14.500h22v3H13zM14 17.500h20c-1 3-19 3-20 0z"/><circle cx="24" cy="12.500" r="1.600" fill="#e0b84a"/>',
  baret_tentara: '<path fill="#3f5232" d="M12 16C11 7 22 4 31 6c8 2 8 8 4 9z"/><path fill="#26301f" d="M12.500 14.500h22.500v2.500H12.500z"/><circle cx="18" cy="12" r="1.500" fill="#e0b84a"/>',
  topi_koki: '<path fill="#f4f2ec" d="M14 10c-4-5 3-9 6-6 2-4 8-3 9 0 5-2 9 3 4 6l-1 7H15z"/><path d="M15 13.500h18v3.500H15z" fill="#000" opacity=".1"/>',
  topi_caping: '<path fill="#cfa75c" d="M24 3 43 18c-10 3-28 3-38 0z"/><path d="M24 3v16M24 3 14 19M24 3l10 16" stroke="#000" stroke-opacity=".18" fill="none"/>',
  topi_bisbol: '<path fill="#35618a" d="M13 17c0-8 4-11 11-11s11 3 11 11z"/><path fill="#274a6b" d="M22 15.500h18c1 2-3 3-7 3H22z"/>',
  topi_safari: lebar('#a89262'),
  blangkon: '<path fill="#5a3a26" d="M13 17.500C12 9 17 6 24 6s12 3 11 11.500c-6-3-16-3-22 0z"/><path d="M14 14c5-4 15-4 20 0M17 9.500c4-2 10-2 14 0" stroke="#d9b36a" stroke-opacity=".7" fill="none"/>',
  topi_perawat: '<path fill="#f7f8f8" d="M15 14 17 6.500h14L33 14c-5-2-13-2-18 0z"/><path d="M23 7.500h2v5h-2zM21.500 9h5v2h-5z" fill="#c23a2c"/>',
  topi_wisuda: '<path fill="#1f1e24" d="M15 11h18v6c-5-2-13-2-18 0z"/><path fill="#2b2a32" d="m24 4 17 6-17 6-17-6z"/><path d="M36 11v7" stroke="#e0b84a" stroke-width="1.500"/>',
};

/** Karakter, tetangga, atau tokoh kota (Figure). */
export type Face = Pick<CharacterState, 'look' | 'name'> & { id?: Id; job?: Id | null; career?: Id | null; wearables?: Id[] };
/** Topi miliknya sendiri lebih dulu, lalu topi pekerjaannya. */
export const hatOf = (c: Face): Id | undefined =>
  [...(c.wearables ?? figureOf(c.id)?.wearables ?? []), ...(careerOf(c.job ?? c.career)?.wearables ?? [])].find((id) => Object.hasOwn(HATS, id));

function hairKey(hair: string): string {
  const l = hair.toLowerCase();
  if (/hijab|kerudung|jilbab/.test(l)) return 'hijab';
  if (/peci|kopiah/.test(l)) return 'peci';
  if (/kuncir/.test(l)) return 'kuncir_dua';
  if (/ekor|ikat/.test(l)) return 'ekor_kuda';
  if (/cepol/.test(l)) return 'sanggul';
  if (/sebahu|bob|ikal|gelombang/.test(l)) return 'panjang';
  return Object.keys(HAIR).find((k) => l.includes(k)) ?? 'pendek';
}

/** Semua warna disaring dengan regex heksadesimal, jadi data simpanan tidak bisa menyisipkan markup. */
export function portraitSvg(c: Face): string {
  const l = c.look, skin = hex(l.skin, '#a9744f'), hair = hex(l.hairColor, '#241c18'), top = hex(l.topColor, '#4f7350');
  const key = hairKey(l.hair), hat = hatOf(c);
  // di bawah topi cukup rambut pendek; sanggul dan peci akan menembusnya
  const front = key === 'hijab' ? HIJAB : hat ? HAIR.pendek : HAIR[key] ?? HAIR.pendek;
  return `<svg class="portrait" viewBox="0 0 48 48" aria-hidden="true">${BACK[key] ? `<g fill="${hair}">${BACK[key]}</g>` : ''}
    <path fill="${top}" d="M5 48c1-9 7-12 14-12h10c7 0 13 3 14 12z"/><path fill="${skin}" d="M20 30h8v7c-1 3-7 3-8 0z"/><path d="M20 33c2 2 6 2 8 0v2c-2 2-6 2-8 0z" fill="#000" opacity=".16"/>
    <path fill="${skin}" d="M15 21c0-7 3-10 9-10s9 3 9 10c0 8-4 13-9 13s-9-5-9-13z"/><path d="M20 22v1.600M28 22v1.600" stroke="#1d1713" stroke-width="2.200" stroke-linecap="round"/><path d="M21 28.500c1.800 1.500 4.200 1.500 6 0" stroke="#1d1713" stroke-opacity=".65" stroke-width="1.400" fill="none" stroke-linecap="round"/>
    <g fill="${key === 'hijab' ? top : hair}">${front}</g>${hat ? HATS[hat] : key === 'peci' ? PECI : ''}</svg>`;
}
export function portrait(c: Face): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = portraitSvg(c);
  return t.content.firstChild as SVGSVGElement;
}
export const lookSig = (c: CharacterState): string => `${Object.values(c.look).join()}${c.name}${hatOf(c) ?? ''}`;
export function setPortrait(el: HTMLElement, c: CharacterState): void { keyed(el, lookSig(c), () => [portrait(c)]); }
export const avatar = (c: CharacterState): HTMLElement => h('span', { class: 'ava' }, portrait(c));

export const isGuest = (c: CharacterState): boolean => c.traits.includes('Tamu');
export const residents = (s: SimState): CharacterState[] => Object.values(s.characters).filter((c) => !isGuest(c));
export function doing(c: CharacterState): string {
  if (c.mode === 'away') return 'Sedang di luar rumah';
  if (c.current) return c.mode === 'walk' ? `Menuju: ${c.current.label}` : c.current.label;
  return c.mode === 'walk' ? 'Berjalan' : 'Bersantai';
}
