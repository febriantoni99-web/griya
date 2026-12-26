// Tangkapan layar rumah warga, lalu lintas, dan pejalan. Pakai: node scripts/qa/warga-dev.mjs semua tahap:warga_bambu lalin:4
import { open, sleep } from './browser.mjs';

const BASE = process.env.WARGA_URL ?? 'http://localhost:5175/dev/warga.html';
const RUMAH = ['warga_bambu', 'warga_papan', 'warga_tembok', 'warga_awal', 'warga_teras', 'warga_mezzanine', 'warga_sempit', 'warga_tingkat', 'warga_modern', 'warga_vila'];
const args = process.argv.slice(2);
const tugas = (args.length ? args : ['semua', 'tahap', 'lalin']).flatMap((a) => (a === 'tahap' ? RUMAH.map((r) => `tahap:${r}`) : [a]));
const p = await open(`${BASE}?s=kosong`, { width: 1600, height: 900 });
try {
  for (const t of tugas) {
    const [s, a = '', b = ''] = t.split(':');
    const url = s === 'tahap' ? `${BASE}?s=tahap&id=${a}&lod=${b || 0}` : s === 'semua' ? `${BASE}?s=semua&lod=${a || 0}&jam=${b || 9.5}` : `${BASE}?s=lalin&era=${a || 2}&jam=${b || 9.5}`;
    p.errors.length = 0;
    await p.send('Page.navigate', { url });
    await sleep(500);
    try { await p.until(`document.title==='siap'`, 120000, t); } catch (e) { console.log(p.errors.slice(0, 4).join('\n').slice(0, 1500), p.logs.slice(0, 3)); throw e; }
    await sleep(1500);
    const nama = t.replaceAll(':', '-');
    if (s === 'lalin') {
      await sleep(Number(process.env.TUNGGU ?? 9000));
      const pandang = await p.eval('dev.pandang()');
      const pilih = process.env.PANDANG?.split(',').map(Number) ?? [...Array(pandang).keys()];
      for (const i of pilih) { await p.eval(`dev.ke(${i})`); await sleep(1200); await p.shot(`docs/qa/warga-${nama}-${i}.jpg`); }
      console.log(t, await p.eval('JSON.stringify(dev.ukur())'));
    } else {
      await p.shot(`docs/qa/warga-${nama}.jpg`);
      console.log(t, await p.eval(`document.querySelector('#info').textContent`));
    }
    if (p.errors.length) console.log('  galat:', p.errors.slice(0, 3).join(' | ').slice(0, 1200));
  }
} finally { await p.close(); }
