/**
 * KONTRAK BERSAMA GRIYA. Satu-satunya sumber tipe lintas modul.
 * Hanya Lead yang boleh mengubah file ini. Agent lain meminta perubahan lewat laporannya.
 *
 * SISTEM KOORDINAT (runtime): meter, Y ke atas, tangan kanan (three.js).
 *  - Lahan: x 0..lot.width, z 0..lot.depth. Jalan berada di sisi z = lot.depth (depan rumah = +Z).
 *  - Aset pada rot = 0 menghadap +Z. `rot` = radian terhadap sumbu Y (three.js rotation.y).
 *  - Vec2 = [x, z].
 */
import type * as THREE from 'three';

export type Id = string;
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

/* ------------------------------------------------------------------ ASET */

export type Pack =
  | 'architecture' | 'living' | 'bedroom' | 'kitchen' | 'bathroom'
  | 'outdoor' | 'environment' | 'character'
  | 'city' | 'vehicle' | 'wearable';

export type Placement =
  | 'floor'      // berdiri di lantai; origin tengah-bawah
  | 'wall'       // menempel dinding; origin tengah-bawah pada bidang dinding (z=0), badan ke +Z
  | 'ceiling'    // menggantung; origin tengah-atas
  | 'surface'    // di atas permukaan furnitur lain; origin tengah-bawah
  | 'opening'    // pintu/jendela dalam bukaan dinding; origin tengah lebar, bawah bukaan, tengah tebal dinding
  | 'ground';    // eksterior/landscape

export type StyleTag = 'minimalis' | 'industrial' | 'scandinavian' | 'tropis' | 'klasik' | 'kampung';

export type ActionId =
  | 'sleep' | 'nap' | 'sit' | 'watch_tv' | 'cook' | 'eat' | 'drink' | 'wash_dishes'
  | 'shower' | 'bathe' | 'toilet' | 'wash_hands' | 'work' | 'read' | 'play' | 'exercise'
  | 'garden' | 'relax' | 'pray' | 'laundry' | 'open_door' | 'get_food' | 'mirror' | 'chat';

export type PoseId = 'stand' | 'sit' | 'lie' | 'squat';

export interface InteractionPoint {
  id: string;
  actions: ActionId[];
  /** posisi pinggul (sit), kepala-kaki tengah (lie) atau telapak kaki (stand), relatif origin aset */
  pos: Vec3;
  /** arah hadap karakter, radian Y, relatif aset */
  facing: number;
  pose: PoseId;
  /** titik di lantai yang harus dapat dijangkau pathfinding, relatif origin aset */
  approach: Vec3;
}

export interface MovingPart {
  node: string;                 // nama node dalam GLB, selalu berawalan MOVE_
  type: 'hinge' | 'slide';
  axis: Vec3;                   // sumbu dalam ruang lokal node (runtime, Y-up)
  range: [number, number];      // radian (hinge) atau meter (slide): [tertutup, terbuka]
  /** posisi engsel relatif origin aset; diisi build-manifest dari GLB */
  pivot?: Vec3;
  /** kotak bagian ini saat tertutup, relatif origin aset; diisi build-manifest dari GLB */
  box?: { min: Vec3; max: Vec3 };
}

export interface SnapPoint { id: string; type: string; pos: Vec3; dir: Vec3 }
export interface ColliderBox { center: Vec3; size: Vec3; rotY?: number }

export interface AssetMeta {
  id: Id;                       // snake_case, unik global
  name: string;                 // Bahasa Indonesia
  pack: Pack;
  category: string;             // mis. 'sofa', 'pintu', 'pohon'
  placement: Placement;
  dims: Vec3;                   // [lebar x, tinggi y, dalam z] meter
  bbox: { min: Vec3; max: Vec3 };
  price: number;                // Rupiah
  styles: StyleTag[];
  tags: string[];
  materials: string[];          // id material tanpa awalan M_
  colliders: ColliderBox[];
  snapPoints: SnapPoint[];
  interactionPoints: InteractionPoint[];
  movingParts: MovingPart[];
  opening?: { width: number; height: number; sill: number; depth: number };
  /** permukaan tempat benda 'surface' bisa diletakkan: [xmin, zmin, xmax, zmax, y] */
  surfaces?: [number, number, number, number, number][];
  light?: { type: 'point' | 'spot'; color: string; lumens: number; pos: Vec3; range: number };
  utilities?: { watts?: number; water?: boolean; drain?: boolean; cooling?: number };
  effects?: Partial<Record<NeedId, number>> & { comfort?: number; beauty?: number };
  /** area bebas di depan benda (meter) agar tetap dapat dipakai */
  clearance?: { front?: number; back?: number; left?: number; right?: number };
  glb: string;                  // '/assets/game-glb/<pack>/<id>.glb'
  thumb: string;                // '/assets/thumbnails/<pack>/<id>.png'
  previews?: string[];
  blend: string;
  lods: { level: number; tris: number }[];
  /** hanya pack character */
  rig?: {
    skeleton: string; clips: string[];
    speeds?: Record<string, number>;          // m/s alami klip gerak
    seatHeight?: number; soleHeight?: number;
    styles?: Record<string, string[]>;        // hair/top/bottom/shoes -> gaya yang ada di GLB
    defaults?: Record<string, string>;
  };
  version: number;
}

export type MaterialCategory =
  | 'kayu' | 'keramik' | 'marmer' | 'beton' | 'bata' | 'batu' | 'kaca' | 'logam'
  | 'wallpaper' | 'kain' | 'cat' | 'atap' | 'tanah' | 'plastik' | 'lain';

export interface MaterialMeta {
  id: Id;
  name: string;
  category: MaterialCategory;
  uses: ('wall' | 'floor' | 'ceiling' | 'roof' | 'ground' | 'furniture')[];
  color: string;                // hex sRGB, dipakai sebagai fallback
  roughness: number;
  metallic: number;
  opacity?: number;
  emissive?: string;
  /** ukuran satu ubin tekstur dalam meter; UV aset dan bangunan = 1 unit per meter */
  tile: number;
  pricePerM2: number;
  maps?: { color?: string; normal?: string; orm?: string };  // orm: R=AO G=roughness B=metallic
  thumb?: string;
}

export interface Manifest {
  version: number;
  generatedAt: string;
  assets: AssetMeta[];
  materials: MaterialMeta[];
}

/* ------------------------------------------------------------- DOKUMEN RUMAH */

export interface Lot { id: Id; name: string; width: number; depth: number; price: number }

export interface Level {
  id: Id;
  index: number;        // -1 basement, 0 lantai dasar, 1 lantai dua ...
  name: string;
  elevation: number;    // tinggi permukaan lantai jadi, meter
  height: number;       // lantai ke plafon
}

export interface Wall {
  id: Id; level: Id;
  a: Vec2; b: Vec2;     // garis tengah
  bulge: number;        // 0 lurus; selain itu sagitta busur / setengah tali busur (+ = kiri arah a->b)
  thickness: number; height: number;
  base: number;         // offset vertikal dari level.elevation
  kind: 'wall' | 'partition' | 'fence';
  matA: Id;             // sisi kiri arah a->b
  matB: Id;             // sisi kanan
}

export interface Opening {
  id: Id; wall: Id;
  asset: Id | null;     // null = lubang kosong
  at: number;           // jarak pusat bukaan dari a sepanjang garis tengah, meter
  width: number; height: number; sill: number;
  flip: boolean;        // tukar sisi dalam/luar
  mirror: boolean;      // tukar engsel kiri/kanan
}

export type SlabKind = 'foundation' | 'floor' | 'ceiling' | 'deck' | 'path' | 'lawn' | 'pool' | 'water';
export interface Slab {
  id: Id; level: Id; kind: SlabKind;
  polygon: Vec2[]; holes: Vec2[][];   // holes = void
  offset: number;       // permukaan ATAS relatif level.elevation (ceiling: permukaan BAWAH)
  thickness: number;
  mat: Id; matSide: Id;
}

export interface Roof {
  id: Id; level: Id;
  type: 'flat' | 'shed' | 'gable' | 'hip' | 'custom';
  polygon: Vec2[];      // tapak dinding, belum termasuk overhang
  offset: number;       // tinggi dasar atap relatif level.elevation
  pitch: number;        // derajat
  overhang: number;
  ridge: number;        // arah nok, radian (gable) / arah turun (shed)
  /** custom: tinggi tiap titik polygon di atas offset */
  heights?: number[];
  mat: Id; matUnder: Id; thickness: number;
}

export interface Stair {
  id: Id; level: Id; to: Id;
  type: 'straight' | 'L' | 'U' | 'spiral';
  pos: Vec2;            // pusat garis anak tangga pertama
  rot: number;          // arah naik pada rot 0 = -Z
  width: number;
  run: number;          // kedalaman anak tangga
  turn: 1 | -1;         // belok kiri / kanan
  open: boolean;        // tanpa riser
  mat: Id; matSide: Id; railing: boolean;
}

export interface Railing { id: Id; level: Id; path: Vec2[]; height: number; style: 'besi' | 'kayu' | 'kaca'; mat: Id }
export interface Column { id: Id; level: Id; pos: Vec2; size: Vec2; round: boolean; height: number; mat: Id }
export interface Beam { id: Id; level: Id; a: Vec2; b: Vec2; width: number; depth: number; top: number; mat: Id }

export interface Item {
  id: Id; asset: Id; level: Id;
  pos: Vec3;            // y relatif level.elevation
  rot: number;
  wall?: Id;            // bila placement 'wall'
  parent?: Id;          // bila placement 'surface'
  mats?: Record<Id, Id>; // penggantian material: slot asli -> material baru
  on?: boolean;         // lampu / alat menyala
}

export interface UtilityRun {
  id: Id; level: Id;
  kind: 'listrik' | 'air' | 'drainase' | 'sanitasi';
  path: Vec3[];         // y relatif level.elevation
  from: Id | null;      // id item sumber (meteran, tandon, septic) atau null
  to: Id | null;        // id item konsumen
}

export interface EntityMap {
  levels: Level; walls: Wall; openings: Opening; slabs: Slab; roofs: Roof; stairs: Stair;
  railings: Railing; columns: Column; beams: Beam; items: Item; utilities: UtilityRun;
}
export type Kind = keyof EntityMap;
export const KINDS: Kind[] = [
  'levels', 'walls', 'openings', 'slabs', 'roofs', 'stairs', 'railings', 'columns', 'beams', 'items', 'utilities',
];

export type HouseDoc = { schema: 1; name: string; lot: Lot } & { [K in Kind]: Record<Id, EntityMap[K]> };

export interface Change<K extends Kind = Kind> {
  kind: K; id: Id; before: EntityMap[K] | null; after: EntityMap[K] | null;
}

/** Isi blueprint / clipboard: potongan dokumen dengan id lama, di-remap saat ditempel. */
export interface Fragment { name: string; origin: Vec3; size: Vec2; parts: Partial<{ [K in Kind]: EntityMap[K][] }> }

/* ------------------------------------------------------------- VALIDASI & RUANG */

export interface Issue {
  code: string;               // mis. 'item-in-wall', 'door-blocked', 'stair-unconnected', 'room-unreachable'
  severity: 'error' | 'warn';
  message: string;            // Bahasa Indonesia, siap tampil
  refs: { kind: Kind; id: Id }[];
  at?: Vec3;
}

export type RoomUse = 'tidur' | 'mandi' | 'dapur' | 'keluarga' | 'makan' | 'kerja' | 'garasi' | 'servis' | 'lain';
export interface Room {
  id: Id; level: Id; polygon: Vec2[]; area: number; centroid: Vec2;
  walls: Id[]; items: Id[]; use: RoomUse; name: string;
}

/* ------------------------------------------------------------- SIMULASI */

export type NeedId = 'lapar' | 'energi' | 'kebersihan' | 'kenyamanan' | 'hiburan' | 'sosial';
export const NEEDS: NeedId[] = ['lapar', 'energi', 'kebersihan', 'kenyamanan', 'hiburan', 'sosial'];

export interface Job { id: Id; name: string; salaryPerDay: number; start: number; end: number; days: number[]; atHome: boolean }

export interface QueuedAction {
  id: Id; action: ActionId; item: Id | null; point: string | null;
  target?: Id;                // karakter lain (chat)
  auto: boolean;              // dipilih AI
  label: string;
}

export interface CharacterState {
  id: Id; name: string; asset: Id; age: number;
  traits: string[];
  look: { skin: string; hair: string; hairColor: string; top: string; bottom: string; topColor: string; bottomColor: string };
  needs: Record<NeedId, number>;     // 0..100
  mood: number;                      // 0..100
  job: Id | null;
  pos: Vec3; rot: number; level: Id | null;
  /** 'away' = sedang di luar rumah (kerja, sekolah) */
  mode: 'idle' | 'walk' | 'use' | 'away';
  current: QueuedAction | null; progress: number;  // 0..1
  queue: QueuedAction[];
  autonomy: boolean;
  schedule: { hour: number; activity: 'tidur' | 'kerja' | 'bebas' | 'makan' | 'mandi' }[];
  skills: Record<string, number>;
}

export interface Relationship { a: Id; b: Id; value: number; kind: 'keluarga' | 'teman' | 'tetangga' | 'pasangan' }
export interface LedgerEntry { day: number; hour: number; label: string; amount: number; category: string }
export type WeatherKind = 'cerah' | 'berawan' | 'mendung' | 'gerimis' | 'hujan' | 'badai' | 'kabut';

export interface SimState {
  schema: 1;
  minutes: number;            // menit game sejak hari 1 pukul 00:00
  speed: 0 | 1 | 2 | 3;
  money: number;
  weather: { kind: WeatherKind; intensity: number; until: number; temperature: number };
  characters: Record<Id, CharacterState>;
  relationships: Relationship[];
  ledger: LedgerEntry[];
  bills: { id: Id; label: string; amount: number; dueDay: number }[];
  utilities: { powerOn: boolean; waterOn: boolean; wattsUsed: number; wattsMax: number; waterLitres: number };
  house: { value: number; comfort: number; beauty: number; function: number };
  notifications: { id: Id; at: number; text: string; tone: 'info' | 'good' | 'bad' }[];
}

export interface SaveFile {
  format: 'griya-save'; schema: 1; id: Id; name: string; savedAt: string;
  thumbnail?: string; house: HouseDoc; sim: SimState;
  /** kota pemain; simpanan sebelum versi 0.3 tidak memilikinya dan mendapat kota baru */
  city?: CitySave;
}
export interface BlueprintFile { format: 'griya-blueprint'; schema: 1; name: string; house: HouseDoc }

/* ------------------------------------------------------------- ENGINE */

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type CameraMode = 'orbit' | 'plan' | 'walk';
export type WallView = 'full' | 'cutaway' | 'down';

export interface FrameStats { fps: number; frameMs: number; p95Ms: number; drawCalls: number; triangles: number; textures: number }

export interface Engine {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; canvas: HTMLCanvasElement;
  readonly camera: THREE.Camera;
  /** dipanggil tiap frame, dt detik nyata (dibatasi 0.1) */
  onFrame(fn: (dt: number, elapsed: number) => void): () => void;
  setQuality(q: Quality): void; readonly quality: Quality;
  setCameraMode(m: CameraMode): void; readonly cameraMode: CameraMode;
  /** 'kota' = kamera bebas sepeta dengan jarak pandang jauh; 'rumah' = batas lama di sekitar kavling. Posisi tiap lingkup diingat. */
  setScope(s: 'rumah' | 'kota', bounds?: { x0: number; z0: number; x1: number; z1: number }): void;
  /** titik pandang dan jarak kamera orbit saat ini (dunia) */
  view(): { x: number; z: number; dist: number; yaw: number };
  focus(target: Vec3, distance?: number): void;
  /** ponsel: periksa beberapa detik ke depan apakah gambar membeku, dan pulihkan bila ya. healed = berapa kali dipulihkan */
  watch(): void; readonly healed: number; frameAlive(): boolean;
  /** layar sentuh: menjawab apakah satu jari di titik ini milik alat; tuas jalan -1..1 */
  setTouch(tool: (x: number, y: number) => boolean): void; walkStick(x: number, y: number): void;
  /** tinggi titik pandang tanpa mengubah arah, posisi, dan jarak (dipakai saat berganti lantai) */
  setFocusHeight(y: number): void;
  /** jam 0..24 */
  setTime(hour: number): void;
  setWeather(kind: WeatherKind, intensity: number): void;
  /** batas gerak walkthrough: kembalikan posisi yang sudah dikoreksi tabrakan */
  setWalkCollider(fn: ((from: Vec3, to: Vec3) => Vec3) | null): void;
  ray(clientX: number, clientY: number): THREE.Raycaster;
  screenshot(width?: number, height?: number): string;
  stats(): FrameStats;
  start(): void; stop(): void;
}

export interface AssetLibrary {
  manifest: Manifest;
  asset(id: Id): AssetMeta | undefined;
  materialMeta(id: Id): MaterialMeta | undefined;
  /** Material PBR bersama (di-cache). Selalu mengembalikan material; tekstur menyusul. */
  material(id: Id): THREE.Material;
  /** Klon siap pakai: LOD aktif, material bersama terpasang, node MOVE_ tetap terpisah. */
  instantiate(id: Id, mats?: Record<Id, Id>): Promise<THREE.Object3D>;
  /** GLB mentah (karakter: scene + klip animasi). */
  gltf(id: Id): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>;
  preload(ids: Id[], onProgress?: (done: number, total: number) => void): Promise<void>;
}

/* ------------------------------------------------------------- BANGUNAN */

export interface PickHit { kind: Kind | 'ground'; id: Id | null; point: Vec3; normal: Vec3; level: Id | null; side?: 'A' | 'B' | 'top' | 'bottom' }

export interface HouseView {
  root: THREE.Group;
  setWallView(v: WallView): void; readonly wallView: WallView;
  /** null = semua lantai; bila diisi, lantai di atasnya disembunyikan */
  setActiveLevel(level: Id | null, isolate: boolean): void;
  setRoofVisible(v: boolean): void;
  setUtilitiesVisible(v: boolean): void;
  setSelection(refs: { kind: Kind; id: Id }[]): void;
  setHover(ref: { kind: Kind; id: Id } | null): void;
  pick(ray: THREE.Raycaster, filter?: (k: Kind | 'ground') => boolean): PickHit | null;
  objectOf(kind: Kind, id: Id): THREE.Object3D | null;
  /** 0 tutup .. 1 buka */
  setOpen(kind: 'openings' | 'items', id: Id, amount: number): void;
  setNight(night: boolean): void;
  update(dt: number, camera: THREE.Camera): void;
  /** selesai bila semua aset yang sedang dimuat sudah terpasang */
  settled(): Promise<void>;
  dispose(): void;
}

export type ToolId =
  | 'select' | 'wall' | 'wall-curve' | 'partition' | 'fence' | 'room' | 'floor' | 'foundation' | 'ceiling' | 'void'
  | 'roof' | 'stair' | 'railing' | 'column' | 'beam' | 'opening' | 'item' | 'paint' | 'path' | 'lawn' | 'pool' | 'deck'
  | 'utility' | 'measure' | 'delete' | 'eyedropper' | 'lot';

export interface ToolOptions {
  grid: number;                 // meter; 0 = bebas
  angleSnap: number;            // derajat; 0 = bebas
  wallThickness: number; wallHeight: number;
  asset: Id | null;             // untuk tool item / opening
  material: Id;                 // untuk paint dan objek baru
  paintScope: 'face' | 'room' | 'all';
  roofType: Roof['type']; roofPitch: number; roofOverhang: number;
  stairType: Stair['type']; stairWidth: number;
  railingStyle: Railing['style'];
  utilityKind: UtilityRun['kind'];
}

export interface BuildController {
  /** satu jari di titik layar ini menggerakkan alat (bukan kamera) */
  ownsTouch(x: number, y: number): boolean;
  setTool(t: ToolId, opts?: Partial<ToolOptions>): void; readonly tool: ToolId;
  readonly options: ToolOptions; setOptions(o: Partial<ToolOptions>): void;
  readonly selection: { kind: Kind; id: Id }[];
  select(refs: { kind: Kind; id: Id }[]): void;
  setEnabled(v: boolean): void;
  setLevel(level: Id): void; readonly level: Id;
  copy(): void; paste(): void; duplicate(): void; remove(): void; rotate(deg: number): void;
  addLevel(where: 'above' | 'below' | 'mezzanine'): void;
  /** suntingan dari UI yang ditagih seperti alat bangun; false bila uang kurang (dokumen tidak berubah) */
  transact(label: string, fn: (tx: Tx) => void): boolean;
  /** urungkan/ulangi dengan pemeriksaan saldo; false bila ditolak, alasannya lewat onStatus */
  undo(): boolean; redo(): boolean;
  /** teks petunjuk & ukuran langsung untuk status bar */
  onStatus(fn: (s: { hint: string; measure: string; valid: boolean; cost: number }) => void): () => void;
  onSelection(fn: () => void): () => void;
  onTool(fn: () => void): () => void;
  update(dt: number): void;
}

/* ------------------------------------------------------------- GERAK KARAKTER */

/** level null = di luar rumah / halaman (y = 0). pos selalu koordinat dunia. */
export interface Goal { pos: Vec3; level: Id | null }

/** Disediakan src/characters, dipakai src/simulation. Sim memutuskan, mover berjalan. */
export interface CharacterMover {
  goTo(char: Id, goal: Goal, run?: boolean): void;
  /** 'arrived' juga bila tidak ada tujuan */
  status(char: Id): 'moving' | 'arrived' | 'blocked';
  reachable(char: Id, goal: Goal): boolean;
  stop(char: Id): void;
}

export interface CharacterDirector {
  root: THREE.Group;
  mover: CharacterMover;
  /** sinkronkan daftar karakter, gerak, animasi dan pintu dengan SimState */
  update(dt: number): void;
  pick(ray: THREE.Raycaster): Id | null;
  objectOf(id: Id): THREE.Object3D | null;
  setActive(id: Id | null): void;
  /** koreksi tabrakan untuk kamera walkthrough */
  collide(from: Vec3, to: Vec3): Vec3;
  dispose(): void;
}

/* ------------------------------------------------------------- FASAD UNTUK UI */

import type { HouseStore, Tx } from './building/store';
import type { CityGame, CitySave } from './city/types';

export type GameMode = 'build' | 'live' | 'city';

export interface SimApi {
  state: SimState;
  jobs: Job[];
  setMover(m: CharacterMover): void;
  tick(dtRealSeconds: number): void;
  setSpeed(s: SimState['speed']): void;
  enqueue(charId: Id, a: Omit<QueuedAction, 'id'>): void;
  cancel(charId: Id, actionId: Id): void;
  setAutonomy(charId: Id, on: boolean): void;
  setJob(charId: Id, job: Id | null): void;
  spend(amount: number, label: string, category: string): boolean;  // false bila uang kurang
  earn(amount: number, label: string, category: string): void;
  payBill(id: Id): boolean;
  /** interaksi yang tersedia pada item */
  actionsFor(item: Item): { action: ActionId; point: string; label: string }[];
  on(fn: (ev: { type: 'hour' | 'day' | 'notify' | 'action' | 'money' | 'weather' | 'change'; data?: unknown }) => void): () => void;
  serialize(): SimState;
  load(s: SimState): void;
}

export interface GameApi {
  store: HouseStore; engine: Engine; assets: AssetLibrary; view: HouseView; build: BuildController; sim: SimApi;
  mode: GameMode; setMode(m: GameMode): void;
  city: CityGame;
  activeCharacter: Id | null; setActiveCharacter(id: Id | null): void;
  issues(): Issue[]; rooms(): Room[];
  houseCost(): { total: number; byCategory: Record<string, number> };
  save(name: string, id?: Id): Promise<Id>; load(id: Id): Promise<void>;
  listSaves(): Promise<{ id: Id; name: string; savedAt: string; thumbnail?: string }[]>;
  deleteSave(id: Id): Promise<void>;
  exportSave(): void; importSave(file: File): Promise<void>;
  newGame(opts: { lot: Lot; template?: string; name?: string; cityName?: string; mode?: GameMode }): Promise<void>;
  lots(): Lot[];
  templates(): { id: string; name: string; lot: Lot; description: string }[];
  saveBlueprint(): void; importBlueprint(file: File): Promise<void>;
  exportPlan(format: 'svg' | 'png'): Promise<void>;
  planSvg(level?: Id): string;
  /** langganan perubahan mode / karakter aktif / dokumen */
  on(fn: (what: 'mode' | 'character' | 'doc' | 'loaded' | 'city') => void): () => void;
}
