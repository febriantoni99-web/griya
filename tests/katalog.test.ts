/** Setiap aset rumah yang dijual harus bisa ditemukan pemain di salah satu laci alat; aset Mode Kota tidak boleh ada di sana. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AssetMeta } from '../src/contracts';
import { GROUPS } from '../src/ui/toolbox';

const root = 'assets/metadata';
const assets = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .flatMap((d) => readdirSync(`${root}/${d.name}`).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${root}/${d.name}/${f}`, 'utf8')) as AssetMeta));
const CITY = ['city', 'vehicle', 'wearable'];
const drawers = (a: AssetMeta) => GROUPS.filter((g) => g.catalog?.test(a)).map((g) => g.id);

describe('katalog', () => {
  it('memuat semua aset yang dijual', () => {
    const lost = assets.filter((a) => a.pack !== 'character' && a.pack !== 'environment' && !CITY.includes(a.pack) && !drawers(a).length).map((a) => `${a.pack}/${a.id} (${a.category}, ${a.price})`);
    expect(assets.length).toBeGreaterThan(100);
    expect(lost).toEqual([]);
  });
  it('aset kota, kendaraan, dan aksesori tidak dijual sebagai barang rumah', () => {
    expect(assets.filter((a) => CITY.includes(a.pack) && drawers(a).length).map((a) => a.id)).toEqual([]);
  });
  it('hanya sumber jaringan yang masuk laci Utilitas', () => {
    expect(assets.filter((a) => drawers(a).includes('utilitas')).map((a) => a.category).filter((c) => !c.startsWith('utilitas'))).toEqual([]);
  });
});
