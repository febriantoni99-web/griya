/**
 * KONTRAK MODE KOTA. Satu-satunya sumber tipe lintas modul kota; hanya Lead yang mengubahnya.
 *
 * KOORDINAT: petak (x, z) bilangan bulat 0..MAP-1, indeks larik = z * MAP + x. Utara = -Z, depan rumah pemain = +Z.
 * Meter kota = petak * CELL. Dunia = meter kota + cityOrigin(lot).
 * rot bangunan 0..3: arah muka (menghadap jalan) 0 = +Z, 1 = +X, 2 = -Z, 3 = -X; radian three.js = rot * PI / 2.
 *
 * DETERMINISME: src/city/sim* tidak boleh memakai Math.random, Date, DOM, three, atau urutan kunci yang bergantung waktu.
 * Keadaan hanya berubah lewat step() dan apply(). Main bersama menjalankan aliran perintah yang sama di semua klien.
 */
import type { CharacterState, HouseDoc, Id, Lot } from '../contracts';

export const CELL = 16, MAP = 80, REGION = 16, REGIONS = MAP / REGION;
/** menit game per langkah simulasi kota */
export const CITY_STEP = 5;
export const cellIndex = (x: number, z: number): number => z * MAP + x;
export const inMap = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < MAP && z < MAP;

/** Kampung asal: lingkungan lama di sekitar kavling pemain. Jalannya baris z = HOME.road; tidak bisa dibangun atau digusur. */
export const HOME = { x0: 36, x1: 44, z0: 36, z1: 43, road: 40, cx: 40 } as const;
const STREET_HALF = 4.9; // setengah STREET_WIDTH di engine/neighborhood.ts
/** Geseran meter: dunia = meter kota + [ox, oz] */
export const cityOrigin = (lot: Pick<Lot, 'width' | 'depth'>): [number, number] =>
  [lot.width / 2 - (HOME.cx + 0.5) * CELL, lot.depth + STREET_HALF - (HOME.road + 0.5) * CELL];

/* ------------------------------------------------------------------ peta */
export const TERRAIN = { darat: 0, air: 1, bukit: 2, asal: 3 } as const;
export const ROAD = { none: 0, tanah: 1, aspal: 2, raya: 3 } as const;
export type RoadKind = 1 | 2 | 3;
export const ZONES = ['rumah', 'apartemen', 'niaga', 'kantor', 'industri', 'tani'] as const;
export type ZoneId = (typeof ZONES)[number];
/** Bendera di grid.rail: rel di tanah, rel layang, dan halte bus di petak jalan. Aturannya di src/city/rel.ts. */
export const RAIL = { krl: 1, mrt: 2, halte: 4 } as const;
export type RailKind = 1 | 2;
/** Nilai di grid.zone: 0 kosong, selain itu ZONES.indexOf(id) + 1 */
export interface Grid { terrain: Uint8Array; road: Uint8Array; zone: Uint8Array; rail: Uint8Array }

export const ERAS = ['Kampung', 'Desa', 'Kota Kecil', 'Kota Besar', 'Metropolitan'] as const;
export type Era = 0 | 1 | 2 | 3 | 4;
export const LEADER_TITLES = ['Kepala Kampung', 'Kepala Desa', 'Wali Kota', 'Wali Kota Utama', 'Gubernur Metropolitan'] as const;

/* ------------------------------------------------------------------ katalog */
export type ModelCategory =
  | 'hunian' | 'niaga' | 'kantor' | 'industri' | 'tani'
  | 'pemerintahan' | 'layanan' | 'ibadah' | 'transportasi' | 'utilitas' | 'taman' | 'landmark' | 'asal';

/** Peta pengaruh layanan yang dihitung per petak, 0..100 */
export const SERVICES = ['polisi', 'damkar', 'kesehatan', 'pendidikan', 'taman', 'ibadah', 'transit', 'belanja'] as const;
export type ServiceId = (typeof SERVICES)[number];

export interface Model {
  /** id aset pack city, atau id rumah warga (HOME_MODELS) */
  id: Id; name: string; category: ModelCategory;
  /** terisi = tumbuh sendiri di zona ini; kosong = dibangun pemimpin */
  zone?: ZoneId;
  w: number; d: number;
  level: 1 | 2 | 3 | 4 | 5;
  era: Era;
  /** biaya bangun dari kas kota dan rawat per hari (0 untuk bangunan zona) */
  cost: number; upkeep: number;
  /** jam game pembangunan */
  hours: number;
  homes: number;                  // kapasitas keluarga
  jobs: number;
  /** positif = memakai, negatif = menghasilkan */
  power: number; water: number; waste: number;
  /** pencemaran di petak sekitar, 0..100 */
  pollution?: number;
  service?: { id: ServiceId; strength: number; radius: number }[];
  /** tambahan tetap untuk kota */
  effect?: Partial<Record<CityEffect, number>>;
  /** hanya satu per kota */
  unique?: boolean;
  description?: string;
}
/** Rumah warga: HouseDoc dari sistem rumah yang ada (src/city/homes.ts). Semua 1x1 petak. */
export const HOME_MODELS: { id: Id; name: string; level: 1 | 2 | 3 | 4 | 5; homes: number }[] = [
  { id: 'warga_bambu', name: 'Rumah Bambu', level: 1, homes: 1 }, { id: 'warga_papan', name: 'Rumah Papan', level: 1, homes: 1 },
  { id: 'warga_tembok', name: 'Rumah Tembok Sederhana', level: 2, homes: 1 }, { id: 'warga_awal', name: 'Rumah Mangga', level: 2, homes: 1 },
  { id: 'warga_teras', name: 'Rumah Teras Dua Muka', level: 3, homes: 2 }, { id: 'warga_mezzanine', name: 'Loft Bata', level: 3, homes: 2 },
  { id: 'warga_sempit', name: 'Rumah Kembar Lorong Cahaya', level: 4, homes: 3 }, { id: 'warga_tingkat', name: 'Rumah Teras Tingkat', level: 4, homes: 3 },
  { id: 'warga_modern', name: 'Rumah Modern Tropis', level: 5, homes: 4 }, { id: 'warga_vila', name: 'Vila Kota', level: 5, homes: 4 },
];
/** Tahap terlihat pada rumah yang sedang dibangun, menurut progress 0..1 */
export const HOME_STAGES = ['pondasi', 'rangka', 'dinding', 'atap', 'jadi'] as const;
export const homeStage = (progress: number): number => (progress >= 1 ? 4 : Math.min(3, Math.floor(progress * 4)));

/* ------------------------------------------------------------------ keadaan */
export type CityEffect = 'aman' | 'sehat' | 'didik' | 'bahagia' | 'wisata' | 'ekonomi' | 'bersih' | 'lancar';
export const EFFECTS: CityEffect[] = ['aman', 'sehat', 'didik', 'bahagia', 'wisata', 'ekonomi', 'bersih', 'lancar'];

export interface Building {
  id: number; model: Id;
  x: number; z: number;           // pojok petak terkecil
  w: number; d: number;           // luas di peta, sudah diputar
  rot: 0 | 1 | 2 | 3;
  zone: ZoneId | null;
  level: number;
  /** 0..1; < 1 = sedang dibangun. Saat naik tingkat, `from` berisi model lama sampai selesai */
  progress: number; from?: Id;
  variant: number;                // 0..255, untuk warna dan ragam
  /** keluarga tinggal dan pekerja, dihitung ulang tiap jam */
  families: number; workers: number;
  happy: number;                  // 0..100
  powered: boolean; watered: boolean;
  /** jam berturut-turut dalam keadaan buruk; ditinggalkan bila terlalu lama */
  strain: number; abandoned: boolean;
  /** 0 = tidak, > 0 = jam terbakar */
  fire: number;
  /** pemilik usaha (id pemain) */
  owner?: Id;
  builtDay: number;
}

/** Warga kota. Nama, rupa, dan gerak diturunkan dari `seed`; tokoh roster punya `figure`. */
export interface Citizen {
  id: number; seed: number; name: string; female: boolean; age: number;
  home: number; work: number;     // id bangunan, 0 = tidak ada
  career: Id | null;
  edu: 0 | 1 | 2 | 3;             // tidak sekolah, dasar, menengah, tinggi
  happy: number; money: number;
  figure?: Id;                    // id di ROSTER
  /** hal terakhir yang terjadi, siap tampil */
  note: string;
}
export type Activity = 'rumah' | 'berangkat' | 'kerja' | 'sekolah' | 'pulang' | 'santai';

export interface Player {
  id: Id; name: string;
  leader: boolean;
  career: Id | null; xp: number; rank: number;
  reputation: number;             // 0..100
  followers: number;
  businesses: number[];           // id bangunan
  /** tindakan profesi -> menit kota terakhir dipakai */
  used: Record<string, number>;
  earned: number;
}
export interface CustomCareer { id: Id; name: string; field: FieldId; salary: number; start: number; end: number; atHome: boolean; by: Id }

export interface CityStats {
  population: number; families: number; workers: number; jobs: number; unemployed: number; students: number;
  happiness: number;
  /** 0..100 */
  aman: number; sehat: number; didik: number; bersih: number; lancar: number; wisata: number;
  power: { made: number; used: number }; water: { made: number; used: number }; waste: { made: number; capacity: number };
  /** permintaan zona -100..100 */
  demand: Record<ZoneId, number>;
}
export interface BudgetLine { id: string; label: string; amount: number }          // per hari; negatif = keluar
export interface Loan { id: number; left: number; daily: number }
export interface ActiveProject { id: Id; daysLeft: number }
export interface ActiveEvent { uid: number; id: Id; at: number; until: number; building?: number; resolved?: string }
export interface MissionState { id: Id; progress: number; goal: number; done: boolean; claimed: boolean }
export interface CityNews { id: number; at: number; text: string; tone: 'info' | 'good' | 'bad'; x?: number; z?: number }

export interface CityState {
  schema: 1; name: string; seed: number; rng: number; nextId: number;
  minutes: number;                // menit sejak hari 1 pukul 00.00
  tick: number;                   // langkah yang sudah dijalankan
  grid: Grid;
  regions: boolean[];             // REGIONS * REGIONS, true = dimiliki
  buildings: Map<number, Building>;
  citizens: Map<number, Citizen>;
  era: Era;
  treasury: number;
  taxes: Record<ZoneId, number>;  // persen 0..25, baku 9
  /** anggaran layanan persen 50..150 */
  funding: Record<ServiceId, number>;
  policies: Id[]; projects: ActiveProject[]; finished: Id[];
  loans: Loan[];
  events: ActiveEvent[]; missions: MissionState[];
  players: Record<Id, Player>; custom: CustomCareer[];
  votes: Record<Id, Id>;          // pemilih -> calon pemimpin (main bersama)
  stats: CityStats; budget: BudgetLine[];
  history: { day: number; population: number; treasury: number; happiness: number }[];   // paling banyak 120
  news: CityNews[];               // paling banyak 80
}
/** Bentuk JSON: larik petak dipadatkan menjadi teks, Map menjadi larik. */
export type CitySave = Omit<CityState, 'grid' | 'buildings' | 'citizens'> & {
  /** `rail` tidak ada di simpanan sebelum versi 0.4 */
  grid: { terrain: string; road: string; zone: string; rail?: string }; buildings: Building[]; citizens: Citizen[];
  /** ingatan dan peta turunan sim; tanpa ini kota tetap terbuka, tetapi masa depannya bisa berbeda dari kota asalnya */
  internal?: unknown;
};

/* ------------------------------------------------------------------ perintah */
export type Rect = { x0: number; z0: number; x1: number; z1: number };             // inklusif
export type Command =
  | { t: 'road'; kind: RoadKind; path: [number, number][] }
  | { t: 'rail'; kind: RailKind; path: [number, number][] }
  /** on: pasang halte di sepanjang jalur dengan jarak wajar; off: cabut */
  | { t: 'halte'; path: [number, number][]; on: boolean }
  | { t: 'zone'; zone: ZoneId | null; rect: Rect }
  | { t: 'place'; model: Id; x: number; z: number; rot: 0 | 1 | 2 | 3 }
  | { t: 'bulldoze'; rect: Rect }
  | { t: 'region'; index: number }
  | { t: 'tax'; zone: ZoneId; value: number }
  | { t: 'fund'; service: ServiceId; value: number }
  | { t: 'policy'; id: Id; on: boolean }
  | { t: 'project'; id: Id }
  | { t: 'loan'; amount: number } | { t: 'repay'; id: number }
  | { t: 'event'; uid: number; choice: number }
  | { t: 'claim'; mission: Id }
  | { t: 'rename'; name: string }
  | { t: 'join'; id: Id; name: string } | { t: 'leave'; id: Id }
  | { t: 'career'; id: Id | null }
  | { t: 'careerNew'; career: Omit<CustomCareer, 'by'> }
  | { t: 'act'; action: Id; building?: number }                                      // tindakan profesi
  | { t: 'buy'; building: number } | { t: 'sell'; building: number }                 // usaha, memakai uang pribadi
  | { t: 'vote'; for: Id };
export interface Check {
  ok: boolean; reason?: string;                                                       // alasan siap tampil
  cost: number;                                                                       // dari kas kota
  /** dari uang pribadi pemain (negatif = pemain menerima) */
  personal: number;
  cells?: { x: number; z: number; ok: boolean }[];
}

export type CityEvent =
  | { type: 'roads' | 'zones' | 'regions' | 'rails' }
  | { type: 'building'; id: number }                                                  // baru, berubah tingkat, tahap, terbakar, ditinggal
  | { type: 'removed'; id: number }
  | { type: 'news'; news: CityNews }
  | { type: 'era'; era: Era }
  | { type: 'hour' | 'day' | 'load' | 'players' | 'mission' | 'event' | 'money' | 'policy' }
  /** uang untuk keluarga pemain; lapisan game meneruskannya ke simulasi rumah */
  | { type: 'pay'; player: Id; amount: number; label: string };

export type OverlayId = ServiceId | 'nilai' | 'polusi' | 'bahagia' | 'listrik' | 'air' | 'macet' | 'zona';

export interface CitySim {
  readonly state: CityState;
  /** jalankan `steps` langkah */
  step(steps?: number): void;
  check(cmd: Command, player: Id): Check;
  apply(cmd: Command, player: Id): Check;
  on(fn: (e: CityEvent) => void): () => void;
  buildingAt(x: number, z: number): Building | undefined;
  /** 0..100 per petak, dihitung malas dan disimpan sampai berubah */
  overlay(id: OverlayId): Uint8Array;
  activity(c: Citizen): Activity;
  /** penghuni atau pekerja sebuah bangunan */
  people(building: number): Citizen[];
  requirements(): { era: Era; items: { label: string; now: number; need: number; ok: boolean }[] } | null;   // syarat era berikutnya
  serialize(): CitySave;
  load(s: CitySave): void;
  /** tanda periksa keadaan, 32 bit */
  hash(): number;
}

/* ------------------------------------------------------------------ data aturan */
export interface Policy { id: Id; name: string; description: string; era: Era; daily: number; effect: Partial<Record<CityEffect, number>>; demand?: Partial<Record<ZoneId, number>> }
export interface Project { id: Id; name: string; description: string; era: Era; cost: number; days: number; effect: Partial<Record<CityEffect, number>>; income?: number; needs?: Id[] }
export interface EventDef { id: Id; name: string; text: string; era: Era; weight: number; hours: number; tone: 'good' | 'bad' | 'info'; choices: { label: string; note: string; cost: number; effect: Partial<Record<CityEffect, number>>; reputation?: number }[] }
export interface Mission { id: Id; title: string; text: string; era: Era; goal: number; reward: number; reputation: number }

/* ------------------------------------------------------------------ profesi dan tokoh */
export const FIELDS = [
  'pemerintahan', 'kepolisian', 'militer', 'karyawan', 'pengusaha', 'freelance', 'influencer', 'kesehatan', 'pendidikan', 'teknologi', 'konstruksi',
  'kuliner', 'transportasi', 'pertanian', 'industri', 'keuangan', 'hukum', 'media', 'seni', 'olahraga', 'pariwisata', 'energi', 'lingkungan', 'sains', 'sosial',
] as const;
export type FieldId = (typeof FIELDS)[number];
export interface Field { id: FieldId; name: string; description: string; color: string }
export interface Career {
  id: Id; name: string; field: FieldId;
  salary: number; start: number; end: number; days: number[]; atHome: boolean;       // makna sama dengan Job di contracts.ts
  era: Era; edu: 0 | 1 | 2 | 3;
  /** jenjang dari bawah ke atas; gaji naik 25% per jenjang */
  ranks: string[];
  /** kategori bangunan tempat bekerja */
  works: ModelCategory[];
  wearables: Id[];                // id aset pack wearable
  outfit: { top: string; topColor: string; bottomColor: string };
}
/** Tindakan profesi di Mode Kota, berlaku untuk semua karier di bidangnya. */
export interface CareerAction {
  id: Id; field: FieldId; label: string; description: string;
  hours: number;                  // jeda pakai ulang, jam game
  rank: number;                   // jenjang minimum
  /** harus memilih bangunan berkategori ini */
  target?: ModelCategory[];
  pay: number; xp: number; reputation?: number; followers?: number;
  effect?: Partial<Record<CityEffect, number>>;                                       // berlaku 24 jam game
}
export interface Figure {
  id: Id; name: string; asset: Id; age: number; female: boolean; career: Id | null;
  traits: string[]; look: CharacterState['look']; wearables: Id[]; bio: string;
}

/* ------------------------------------------------------------------ tampilan */
export interface CityPick { x: number; z: number; building?: number; citizen?: number; point: [number, number, number] }
export type Ghost =
  | { kind: 'cells'; cells: { x: number; z: number; ok: boolean }[]; color?: string }
  | { kind: 'model'; model: Id; x: number; z: number; rot: 0 | 1 | 2 | 3; ok: boolean; cells: { x: number; z: number; ok: boolean }[]; radius?: number };
export interface CityView {
  readonly root: import('three').Group;
  /** 'city' = kamera kota; 'near' = latar untuk Mode Bangun/Hidup */
  setDetail(d: 'city' | 'near'): void;
  setLot(lot: Lot): void;
  /** Kampung asal untuk kamera jauh. true = versi ringkas sedang tampil, jadi gambar rincinya harus disembunyikan pemanggil. */
  homeFar(scene: { doc: HouseDoc; revision: number; placements: { id: Id; x: number; y: number; z: number; rot: number }[] }): boolean;
  /** ganti seluruh isi setelah muat */
  reset(): void;
  setNight(on: boolean): void;
  setOverlay(id: OverlayId | null): void;
  setGhost(g: Ghost | null): void;
  setSelected(building: number | null, citizen?: number | null): void;
  pick(ray: import('three').Raycaster): CityPick | null;
  /** posisi dunia pusat bangunan atau warga yang sedang terlihat */
  locate(t: { building?: number; citizen?: number }): [number, number, number] | null;
  update(dt: number, minutesPerSecond: number): void;
  /** selesai bila model yang terlihat sudah dimuat */
  settled(): Promise<void>;
  stats(): { buildings: number; vehicles: number; walkers: number; triangles: number };
  dispose(): void;
}
/** Lalu lintas dan pejalan; dipakai CityView. */
export interface CityTraffic {
  readonly root: import('three').Group;
  reset(): void; roadsChanged(): void;
  setNight(on: boolean): void;
  update(dt: number, minutesPerSecond: number, camera: import('three').Camera, focus: import('three').Vector3): void;
  pick(ray: import('three').Raycaster): { citizen: number; distance: number } | null;
  locate(citizen: number): [number, number, number] | null;
  follow(citizen: number | null): void;
  /** petak perlintasan yang palangnya sedang turun */
  closed(cell: number): boolean;
  stats(): { vehicles: number; walkers: number; trains: number };
  dispose(): void;
}

/* ------------------------------------------------------------------ main bersama */
export interface OnlinePlayer { id: Id; name: string; leader: boolean; career: Id | null; ping: number }
export type ClientMsg =
  | { t: 'create'; name: string; city: CitySave; token?: string } | { t: 'join'; room: string; name: string; token?: string }
  | { t: 'cmd'; cmd: Command } | { t: 'speed'; speed: 0 | 1 | 2 | 3 } | { t: 'chat'; text: string }
  | { t: 'hash'; tick: number; hash: number } | { t: 'ping'; at: number } | { t: 'leave' };
export type ServerMsg =
  | { t: 'welcome'; you: Id; token: string; room: string; city: CitySave; speed: 0 | 1 | 2 | 3; players: OnlinePlayer[] }
  /** jalankan perintah berurutan, lalu maju sampai `tick` */
  | { t: 'step'; tick: number; cmds: { by: Id; cmd: Command }[]; speed: 0 | 1 | 2 | 3 }
  | { t: 'players'; players: OnlinePlayer[] } | { t: 'chat'; by: string; text: string; at: number }
  | { t: 'resync'; city: CitySave } | { t: 'refused'; reason: string } | { t: 'pong'; at: number } | { t: 'error'; reason: string };
export interface CityNet {
  readonly status: 'offline' | 'connecting' | 'online'; readonly room: string | null; readonly you: Id | null;
  readonly players: OnlinePlayer[]; readonly chat: { by: string; text: string; at: number }[]; readonly speed: 0 | 1 | 2 | 3;
  create(url: string, name: string): Promise<string>;                                 // mengembalikan kode ruang
  join(url: string, room: string, name: string): Promise<void>;
  leave(): void;
  send(cmd: Command): void; say(text: string): void; setSpeed(s: 0 | 1 | 2 | 3): void;
  on(fn: (what: 'status' | 'players' | 'chat' | 'speed' | 'refused', detail?: string) => void): () => void;
}

/* ------------------------------------------------------------------ fasad untuk UI (dirakit Lead di src/city/game.ts) */
export type CityToolId = 'pilih' | 'jalan' | 'rel' | 'halte' | 'zona' | 'bangun' | 'gusur' | 'wilayah';
export interface CityTool { id: CityToolId; road: RoadKind; rail: RailKind; zone: ZoneId | null; model: Id | null; rot: 0 | 1 | 2 | 3 }
export interface CityGame {
  readonly sim: CitySim; readonly view: CityView; readonly net: CityNet;
  /** id pemain ini */
  readonly me: Id;
  readonly player: Player;
  catalog: Model[]; model(id: Id): Model | undefined;
  policies: Policy[]; projects: Project[]; events: EventDef[]; missions: Mission[];
  fields: Field[]; careers(): Career[]; actions: CareerAction[]; roster: Figure[];
  /** jalankan perintah sebagai pemain ini; saat daring dikirim ke server */
  do(cmd: Command): Check;
  tool: CityTool; setTool(t: Partial<CityTool>): void;
  /** petunjuk dan biaya alat yang sedang dipakai */
  readonly hint: { text: string; cost: number; ok: boolean };
  overlay: OverlayId | null; setOverlay(o: OverlayId | null): void;
  selected: { building?: number; citizen?: number } | null; select(s: { building?: number; citizen?: number } | null): void;
  focus(t: { building?: number; citizen?: number; x?: number; z?: number }): void;
  /** jadikan tokoh roster sebagai karakter utama keluarga */
  playAs(figure: Id): void;
  on(fn: (what: 'sim' | 'tool' | 'select' | 'overlay' | 'hour' | 'news' | 'net') => void): () => void;
}
