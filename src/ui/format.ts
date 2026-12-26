import type { ActionId, AssetMeta, MaterialCategory, NeedId, Pack, StyleTag, WeatherKind } from '../contracts';
import type { IconName } from './icons';

const nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const nf = [0, 1, 2, 3].map((d) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: d }));

export const num = (n: number, digits = 2): string => nf[digits].format(n);
export const rupiah = (n: number): string => `${n < 0 ? '−' : ''}Rp ${nf0.format(Math.abs(Math.round(n)))}`;
/** Rp 12,5 jt; Rp 1,2 M; Rp 850 rb */
export function rupiahShort(n: number): string {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  const f = (v: number, u: string) => `${s}Rp ${nf[v >= 100 ? 0 : v >= 10 ? 1 : 2].format(v)} ${u}`;
  if (a >= 999.5e6) return f(a / 1e9, 'M');
  if (a >= 999.5e3) return f(a / 1e6, 'jt');
  if (a >= 1e3) return f(a / 1e3, 'rb');
  return rupiah(n);
}
export const meters = (n: number, digits = 2): string => `${num(n, digits)} m`;
export const dimsText = (d: readonly number[]): string => d.map((v) => num(v)).join(' × ') + ' m';
export const parseNum = (s: string): number => Number.parseFloat(s.replace(/[^\d,.\-−]/g, '').replace('−', '-').replace(',', '.'));

export const dayOf = (minutes: number): number => Math.floor(minutes / 1440) + 1;
export const hourOf = (minutes: number): number => (((minutes % 1440) + 1440) % 1440) / 60;
export function clock(minutes: number): string {
  const m = Math.floor(((minutes % 1440) + 1440) % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}
export function savedAt(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ') : s);

/** Jalur aset dalam metadata absolut ('/assets/..'); ikuti base Vite agar build relatif tetap jalan. */
export function assetUrl(path: string): string {
  return path.startsWith('/') ? import.meta.env.BASE_URL + path.slice(1) : path;
}

export const NEED: Record<NeedId, { label: string; icon: IconName }> = {
  lapar: { label: 'Kenyang', icon: 'lapar' },
  energi: { label: 'Energi', icon: 'energi' },
  kebersihan: { label: 'Kebersihan', icon: 'kebersihan' },
  kenyamanan: { label: 'Nyaman', icon: 'kenyamanan' },
  hiburan: { label: 'Hiburan', icon: 'hiburan' },
  sosial: { label: 'Sosial', icon: 'sosial' },
};
export const needWord = (v: number): string => (v < 15 ? 'Gawat' : v < 35 ? 'Kurang' : v < 65 ? 'Cukup' : v < 88 ? 'Baik' : 'Penuh');
export const moodWord = (v: number): string => (v < 20 ? 'Muram' : v < 40 ? 'Gelisah' : v < 60 ? 'Biasa saja' : v < 80 ? 'Senang' : 'Bahagia');
export const moodIcon = (v: number): IconName => (v < 40 ? 'moodBad' : v < 60 ? 'moodOk' : 'moodGood');

export const WEATHER: Record<WeatherKind, string> = {
  cerah: 'Cerah', berawan: 'Berawan', mendung: 'Mendung', gerimis: 'Gerimis', hujan: 'Hujan', badai: 'Badai', kabut: 'Berkabut',
};
export const ACTION_ICON: Record<ActionId, IconName> = {
  sleep: 'energi', nap: 'energi', sit: 'kenyamanan', watch_tv: 'tv', cook: 'lapar', eat: 'lapar', drink: 'drop', wash_dishes: 'kebersihan',
  shower: 'kebersihan', bathe: 'kebersihan', toilet: 'toilet', wash_hands: 'drop', work: 'briefcase', read: 'book', play: 'hiburan', exercise: 'dumbbell',
  garden: 'tree', relax: 'kenyamanan', pray: 'pray', laundry: 'washer', open_door: 'door', get_food: 'lapar', mirror: 'mirror', chat: 'sosial',
};
export const PACK: Record<Pack, string> = {
  architecture: 'Bangunan', living: 'Ruang keluarga', bedroom: 'Kamar tidur', kitchen: 'Dapur & makan', bathroom: 'Kamar mandi',
  outdoor: 'Halaman', environment: 'Lingkungan', character: 'Warga', city: 'Kota', vehicle: 'Kendaraan', wearable: 'Aksesori',
};
export const STYLE: Record<StyleTag, string> = {
  minimalis: 'Minimalis', industrial: 'Industrial', scandinavian: 'Skandinavia', tropis: 'Tropis', klasik: 'Klasik', kampung: 'Kampung',
};
export const MAT_CAT: Record<MaterialCategory, string> = {
  kayu: 'Kayu', keramik: 'Keramik', marmer: 'Marmer', beton: 'Beton', bata: 'Bata', batu: 'Batu', kaca: 'Kaca', logam: 'Logam',
  wallpaper: 'Wallpaper', kain: 'Kain', cat: 'Cat', atap: 'Genteng', tanah: 'Tanah', plastik: 'Plastik', lain: 'Lainnya',
};
export function categoryIcon(a: Pick<AssetMeta, 'pack' | 'category' | 'placement'>): IconName {
  if (a.placement === 'opening') return a.category.includes('pintu') ? 'door' : 'window';
  if (/lampu/.test(a.category)) return 'bulb';
  if (/tv/.test(a.category)) return 'tv';
  if (/listrik/.test(a.category)) return 'bolt';
  if (/air|tandon/.test(a.category)) return 'drop';
  return a.pack === 'outdoor' || a.pack === 'environment' ? 'tree' : a.pack === 'kitchen' ? 'lapar' : a.pack === 'bathroom' ? 'kebersihan' : a.pack === 'bedroom' ? 'energi' : 'sofa';
}
