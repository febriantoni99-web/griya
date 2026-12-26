import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssetMeta } from '../src/contracts';

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 }); // tiap tes menjalankan proses node; lambat saat mesin sibuk
const root = mkdtempSync(join(tmpdir(), 'griya-validate-'));
const META = join(root, 'assets/metadata/_contoh'), GLB = join(root, 'assets/game-glb/_contoh');
beforeEach(() => {
  rmSync(join(root, 'assets'), { recursive: true, force: true });
  mkdirSync(join(root, 'scripts/blender'), { recursive: true });
  cpSync('scripts/blender/materials.json', join(root, 'scripts/blender/materials.json'));
  for (const d of ['metadata', 'game-glb', 'thumbnails', 'source-blender']) cpSync(`assets/${d}/_contoh`, join(root, `assets/${d}/_contoh`), { recursive: true });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

function run() {
  const out = join(root, 'laporan.json');
  const p = spawnSync(process.execPath, ['scripts/validate-assets.mjs', '_contoh', '--root', root, '--json', out], { encoding: 'utf8' });
  const { report } = JSON.parse(readFileSync(out, 'utf8')) as { report: { id: string; errors: { code: string }[] }[] };
  return { status: p.status, codes: (id: string) => [...new Set(report.find((r) => r.id === id)!.errors.map((e) => e.code))] };
}
const edit = (id: string, fn: (m: AssetMeta) => void) => {
  const p = join(META, `${id}.json`), m = JSON.parse(readFileSync(p, 'utf8')) as AssetMeta;
  fn(m);
  writeFileSync(p, JSON.stringify(m));
};
/** Ubah JSON di dalam GLB dengan teks sepanjang sama agar offset tetap. */
const patchGlb = (id: string, from: string, to: string) => {
  const p = join(GLB, `${id}.glb`), b = readFileSync(p), at = b.indexOf(from);
  expect(at).toBeGreaterThan(0);
  expect(to).toHaveLength(from.length);
  b.write(to, at, 'latin1');
  writeFileSync(p, b);
};

describe('validate-assets', () => {
  it('aset contoh lolos', () => { expect(run().status).toBe(0); });

  it.each<[string, string, () => void]>([
    ['file-missing', 'contoh_pintu', () => rmSync(join(root, 'assets/thumbnails/_contoh/contoh_pintu.png'))],
    ['file-empty', 'contoh_pintu', () => writeFileSync(join(root, 'assets/source-blender/_contoh/contoh_pintu.blend'), '')],
    ['exception', 'contoh_sofa', () => { const p = join(GLB, 'contoh_sofa.glb'); writeFileSync(p, readFileSync(p).subarray(0, 200000)); }],
    ['meta-field', 'contoh_sofa', () => edit('contoh_sofa', (m) => { delete (m as Partial<AssetMeta>).colliders; })],
    ['bbox', 'contoh_sofa', () => edit('contoh_sofa', (m) => { m.bbox.min[0] -= 0.1; m.dims[0] += 0.1; })],
    ['origin', 'contoh_sofa', () => edit('contoh_sofa', (m) => { m.bbox.min[1] += 0.3; m.bbox.max[1] += 0.3; })],
    ['approach', 'contoh_sofa', () => edit('contoh_sofa', (m) => { m.interactionPoints[0].approach = [0, 0, 0.1]; })],
    ['opening', 'contoh_pintu', () => edit('contoh_pintu', (m) => { delete m.opening; })],
    ['glb-structure', 'contoh_pintu', () => patchGlb('contoh_pintu', '"MOVE_daun"', '"MOVE_dawn"')],
    ['glb-material', 'contoh_pintu', () => patchGlb('contoh_pintu', '"M_stainless"', '"M_stainlass"')],
    ['glb-attribute', 'contoh_pintu', () => patchGlb('contoh_pintu', '"TEXCOORD_0"', '"TEXCOORD_9"')],
    ['lod', 'contoh_sofa', () => edit('contoh_sofa', (m) => { m.lods[1].tris = 9000; })],
  ])('menangkap %s', (code, id, breakIt) => {
    breakIt();
    const r = run();
    expect(r.status).toBe(1);
    expect(r.codes(id)).toContain(code);
  });

  it('LOD1 yang sedikit berbeda karena eksporter bukan error', () => {
    edit('contoh_sofa', (m) => { m.lods[1].tris = Math.round(m.lods[1].tris * 1.06); });
    expect(run().status).toBe(0);
  });

  it('menangkap mesh duplikat dengan id berbeda', () => {
    for (const d of ['game-glb/_contoh/contoh_pintu.glb', 'thumbnails/_contoh/contoh_pintu.png', 'source-blender/_contoh/contoh_pintu.blend']) {
      cpSync(join(root, 'assets', d), join(root, 'assets', d.replace('contoh_pintu', 'pintu_kembar')));
    }
    writeFileSync(join(META, 'pintu_kembar.json'), readFileSync(join(META, 'contoh_pintu.json'), 'utf8').replaceAll('contoh_pintu', 'pintu_kembar'));
    expect(run().codes('pintu_kembar')).toEqual(['duplicate']);
  });
});
