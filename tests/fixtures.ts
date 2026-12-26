/** Pustaka aset tiruan untuk tes logika: ukuran masuk akal untuk id vertical slice, tanpa GLB. */
import type { ActionId, AssetMeta, InteractionPoint, MaterialMeta, Pack, Placement, PoseId, Vec3 } from '../src/contracts';
import materials from '../scripts/blender/materials.json';

type Extra = Partial<AssetMeta> & { act?: [ActionId[], PoseId, Vec3, Vec3, number?][] };

function make(id: string, pack: Pack, category: string, placement: Placement, dims: Vec3, price: number, x: Extra = {}): AssetMeta {
  const [w, h, d] = dims, { act, ...rest } = x;
  const z: [number, number] = placement === 'wall' ? [0, d] : [-d / 2, d / 2];
  const y: [number, number] = placement === 'ceiling' ? [-h, 0] : [0, h];
  const interactionPoints: InteractionPoint[] = (act ?? []).map(([actions, pose, pos, approach, facing = 0], i) => ({ id: `p${i}`, actions, pose, pos, approach, facing }));
  return {
    id, name: id, pack, category, placement, dims, bbox: { min: [-w / 2, y[0], z[0]], max: [w / 2, y[1], z[1]] }, price,
    styles: ['tropis'], tags: [], materials: ['kayu_jati'], snapPoints: [], interactionPoints, movingParts: [],
    colliders: [{ center: [0, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [w, h, d] }],
    glb: `/x/${id}.glb`, thumb: '', blend: '', lods: [{ level: 0, tris: 100 }], version: 1, ...rest,
  };
}
const door = (id: string, w: number, h: number) => make(id, 'architecture', 'pintu', 'opening', [w, h, 0.17], 1_500_000, { opening: { width: w, height: h, sill: 0, depth: 0.15 } });
const win = (id: string, w: number, h: number, sill: number) => make(id, 'architecture', 'jendela', 'opening', [w, h, 0.17], 900_000, { opening: { width: w, height: h, sill, depth: 0.15 } });

export const ASSETS: AssetMeta[] = [
  door('pintu_panel_jati', 0.9, 2.1), door('pintu_kamar_mandi', 0.75, 2.05), door('pintu_utama_ganda', 1.4, 2.2),
  win('jendela_jungkit_2', 1.2, 1.2, 0.9), win('jendela_bouven', 0.6, 0.4, 1.95),
  make('sofa_minimalis_2', 'living', 'sofa', 'floor', [1.8, 0.8, 0.85], 4_500_000, { act: [[['sit', 'watch_tv', 'nap'], 'sit', [-0.4, 0.44, 0.05], [-0.4, 0, 0.75]], [['sit', 'watch_tv'], 'sit', [0.4, 0.44, 0.05], [0.4, 0, 0.75]]], effects: { kenyamanan: 18, comfort: 6 } }),
  make('rak_tv_oak', 'living', 'kabinet', 'floor', [1.6, 0.45, 0.4], 2_000_000, { surfaces: [[-0.8, -0.2, 0.8, 0.2, 0.45]] }),
  make('tv_layar_43', 'living', 'tv', 'surface', [0.97, 0.62, 0.2], 5_000_000, { utilities: { watts: 90 }, act: [[['watch_tv'], 'stand', [0, 0, 2], [0, 0, 2], Math.PI]], effects: { hiburan: 20 } }),
  make('ranjang_queen_jati', 'bedroom', 'ranjang', 'floor', [1.7, 1.1, 2.1], 6_500_000, { act: [[['sleep', 'nap'], 'lie', [-0.4, 0.55, 0], [-1.15, 0, 0.2]], [['sleep', 'nap'], 'lie', [0.4, 0.55, 0], [1.15, 0, 0.2]]], effects: { energi: 30, comfort: 8 } }),
  make('lemari_2pintu', 'bedroom', 'lemari', 'floor', [1, 2, 0.6], 3_500_000, { clearance: { front: 0.6 } }),
  make('kloset_duduk', 'bathroom', 'kloset', 'floor', [0.4, 0.78, 0.68], 1_800_000, { utilities: { water: true, drain: true }, act: [[['toilet'], 'sit', [0, 0.42, 0.05], [0, 0, 0.65]]] }),
  make('shower_set', 'bathroom', 'shower', 'wall', [0.35, 1.2, 0.4], 1_200_000, { utilities: { water: true, drain: true }, tags: ['pasang:0.9'], act: [[['shower'], 'stand', [0, -0.9, 0.5], [0, -0.9, 0.5], Math.PI]] }),
  make('kabinet_kompor_80', 'kitchen', 'kompor', 'floor', [0.8, 0.95, 0.6], 4_000_000, { act: [[['cook'], 'stand', [0, 0, 0.6], [0, 0, 0.6], Math.PI]], clearance: { front: 0.7 } }),
  make('kulkas_2pintu', 'kitchen', 'kulkas', 'floor', [0.6, 1.65, 0.65], 4_200_000, { utilities: { watts: 110 }, act: [[['get_food'], 'stand', [0, 0, 0.7], [0, 0, 0.7], Math.PI]] }),
  make('meja_makan_4', 'kitchen', 'meja_makan', 'floor', [1.3, 0.75, 0.8], 2_800_000, { surfaces: [[-0.65, -0.4, 0.65, 0.4, 0.75]] }),
  make('kursi_makan_jati', 'kitchen', 'kursi_makan', 'floor', [0.44, 0.9, 0.48], 650_000, { act: [[['sit', 'eat'], 'sit', [0, 0.45, 0], [0, 0, 0.55]]] }),
  make('meja_kerja', 'bedroom', 'meja_kerja', 'floor', [1.2, 0.75, 0.6], 1_500_000, { act: [[['work', 'read'], 'sit', [0, 0.45, 0.45], [0, 0, 0.95], Math.PI]] }),
  make('meteran_listrik', 'outdoor', 'listrik', 'wall', [0.3, 0.4, 0.15], 1_500_000, { tags: ['sumber:listrik', 'watt:2200', 'pasang:1.5'] }),
  make('tandon_air', 'outdoor', 'air', 'ground', [1, 1.6, 1], 2_500_000, { tags: ['sumber:air'] }),
  make('septic_tank', 'outdoor', 'sanitasi', 'ground', [1.2, 0.15, 1], 4_000_000, { tags: ['sumber:sanitasi'], colliders: [] }),
  make('lampu_gantung_rotan', 'living', 'lampu', 'ceiling', [0.45, 0.8, 0.45], 450_000, { utilities: { watts: 12 }, colliders: [], light: { type: 'point', color: '#ffd9a0', lumens: 900, pos: [0, -0.6, 0], range: 6 } }),
  make('pohon_mangga', 'outdoor', 'pohon', 'ground', [3.5, 4.5, 3.5], 750_000, { colliders: [{ center: [0, 1, 0], size: [0.35, 2, 0.35] }] }),
];
const A = new Map(ASSETS.map((a) => [a.id, a]));
const M = new Map((materials as unknown as MaterialMeta[]).map((m) => [m.id, m]));
export const lib = { asset: (id: string) => A.get(id), materialMeta: (id: string) => M.get(id) };
