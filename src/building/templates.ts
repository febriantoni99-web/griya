/** Kavling yang dijual dan rumah contoh siap huni. */
import type { HouseDoc, Lot } from '../contracts';
import { emptyDoc } from './store';
import { rumahAwal } from './templates/awal';
import { rumahMezzanine } from './templates/mezzanine';
import { rumahSempit } from './templates/sempit';
import { rumahTingkat } from './templates/tingkat';

export const LOTS: Lot[] = [
  { id: 'kavling_sempit', name: 'Kavling sempit 3,3 x 14,24 m', width: 3.3, depth: 14.24, price: 210_000_000 },
  { id: 'kavling_6x12', name: 'Kavling 6 x 12 m', width: 6, depth: 12, price: 320_000_000 },
  { id: 'kavling_8x15', name: 'Kavling 8 x 15 m', width: 8, depth: 15, price: 540_000_000 },
  { id: 'kavling_10x20', name: 'Kavling 10 x 20 m', width: 10, depth: 20, price: 900_000_000 },
  { id: 'kavling_15x20', name: 'Kavling hook 15 x 20 m', width: 15, depth: 20, price: 1_350_000_000 },
];
const lot = (id: string): Lot => ({ ...LOTS.find((l) => l.id === id)! });

export interface Template { id: string; name: string; lot: Lot; description: string; build(): HouseDoc }
const make = (id: string, name: string, lotId: string, description: string, build: (l: Lot) => HouseDoc): Template =>
  ({ id, name, lot: lot(lotId), description, build: () => build(lot(lotId)) });

export const TEMPLATES: Template[] = [
  make('rumah_awal', 'Rumah Mangga', 'kavling_8x15', 'Rumah satu lantai tropis minimalis dengan 2 kamar tidur, teras, carport, dan pohon mangga di halaman depan.', rumahAwal),
  make('rumah_sempit', 'Rumah Lorong Cahaya', 'kavling_sempit', 'Rumah dempet dua lantai selebar 3,3 m: void cahaya di atas ruang makan, 2 kamar tidur, kamar mandi di tiap lantai, dan balkon.', rumahSempit),
  make('rumah_mezzanine', 'Loft Bata', 'kavling_8x15', 'Loft industrial berdinding bata dengan ruang keluarga setinggi 5,6 m dan kamar tidur di mezzanine.', rumahMezzanine),
  make('rumah_tingkat', 'Rumah Teras Tingkat', 'kavling_10x20', 'Dua lantai dengan basement, garasi, kamar utama split-level, tangga U, dua balkon, dan 4 kamar tidur.', rumahTingkat),
  make('kosong', 'Lahan kosong', 'kavling_8x15', 'Mulai dari tanah kosong dan bangun sendiri dari pondasi.', (l) => emptyDoc(l, 'Rumah Baru')),
];
