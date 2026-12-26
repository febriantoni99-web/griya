/** Daftar rumah warga, seurut HOME_MODELS. Tanpa three.js supaya bisa dipakai tes dan pratinjau. */
import type { HouseDoc, Id, Lot } from '../../contracts';
import { HOME_MODELS } from '../types';
import { petak } from './alat';
import { wargaBambu, wargaPapan, wargaTembok } from './kampung';
import { wargaModern, wargaTeras, wargaVila } from './kota';
import { wargaAwal, wargaMezzanine, wargaSempit, wargaTingkat } from './lama';

export interface CitizenHome { id: Id; name: string; lot: Lot; build(): HouseDoc }
const PEMBUAT: Record<Id, (lot: Lot) => HouseDoc> = {
  warga_bambu: wargaBambu, warga_papan: wargaPapan, warga_tembok: wargaTembok, warga_awal: wargaAwal, warga_teras: wargaTeras,
  warga_mezzanine: wargaMezzanine, warga_sempit: wargaSempit, warga_tingkat: wargaTingkat, warga_modern: wargaModern, warga_vila: wargaVila,
};
export const DAFTAR: CitizenHome[] = HOME_MODELS.map(({ id, name }) => ({ id, name, lot: petak(), build: () => ({ ...PEMBUAT[id](petak()), name }) }));
