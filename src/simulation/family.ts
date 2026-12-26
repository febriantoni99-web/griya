/** Keluarga awal. */
import type { CharacterState, Id, SimState } from '../contracts';
import { JOBS } from './economy';
import { scheduleFor } from './time';

function person(id: Id, p: Pick<CharacterState, 'name' | 'asset' | 'age' | 'traits' | 'look' | 'job' | 'skills'>, x: number): CharacterState {
  return {
    id, ...p,
    needs: { lapar: 72, energi: 88, kebersihan: 70, kenyamanan: 70, hiburan: 65, sosial: 70 }, mood: 70,
    pos: [x, 0, 0], rot: Math.PI, level: null, mode: 'idle', current: null, progress: 0, queue: [], autonomy: true,
    schedule: scheduleFor(JOBS.find((j) => j.id === p.job)),
  };
}

export function newFamily(): SimState {
  return {
    schema: 1, minutes: 6 * 60, speed: 1, money: 25_000_000,
    weather: { kind: 'cerah', intensity: 0.05, until: 9 * 60, temperature: 25 },
    characters: {
      warga_1: person('warga_1', {
        name: 'Bagas Pratama', asset: 'warga_dewasa_pria', age: 32, traits: ['Rajin', 'Humoris', 'Hobi masak'], job: 'pegawai_kelurahan', skills: { memasak: 20, karier: 10 },
        look: { skin: '#a8734c', hair: 'pendek', hairColor: '#1d1715', top: 'kemeja', bottom: 'celana', topColor: '#3f6f8c', bottomColor: '#3b3a3f' },
      }, 0),
      warga_2: person('warga_2', {
        name: 'Sekar Anindya', asset: 'warga_dewasa_wanita', age: 30, traits: ['Ramah', 'Kutu buku', 'Rapi'], job: 'penulis_lepas', skills: { literasi: 25, karier: 10 },
        look: { skin: '#bb8560', hair: 'panjang', hairColor: '#241a17', top: 'blus', bottom: 'rok', topColor: '#b5563f', bottomColor: '#5a4636' },
      }, 0),
    },
    relationships: [{ a: 'warga_1', b: 'warga_2', value: 75, kind: 'pasangan' }],
    ledger: [], bills: [], notifications: [],
    utilities: { powerOn: false, waterOn: false, wattsUsed: 0, wattsMax: 0, waterLitres: 0 },
    house: { value: 0, comfort: 0, beauty: 0, function: 0 },
  };
}
