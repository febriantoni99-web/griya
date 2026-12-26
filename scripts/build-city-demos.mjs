// Membuat kota contoh untuk tiap era dengan bot pemimpin: assets/saves/kota-0.json .. kota-4.json.
// Kota dimainkan sungguhan dari kampung; tiap berkas adalah keadaan beberapa hari setelah era itu tercapai (era 3 dan 4 lebih lama, supaya jalur kereta sempat jadi).
//   node scripts/build-city-demos.mjs [seed]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const seed = Number(process.argv[2] ?? 20261), NAMES = ['Kampung', 'Desa', 'Kota Kecil', 'Kota Besar', 'Metropolitan'];
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
try {
  const { createCitySim } = await vite.ssrLoadModule('/src/city/sim.ts');
  const { createLeaderBot } = await vite.ssrLoadModule('/src/city/bot.ts');
  const sim = createCitySim({ seed, name: 'Griya Asri' }), bot = createLeaderBot(sim, 'lokal');
  mkdirSync('assets/saves', { recursive: true });
  const due = new Map([[0, 26]]);           // era -> jam ditulis; memberi waktu bangunan khas era itu berdiri
  let era = sim.state.era, hours = 0, done = 0;
  while (done < 5 && hours < 24 * 150) {
    bot.act();
    sim.step(12);
    hours++;
    if (sim.state.era > era) { era = sim.state.era; due.set(era, hours + [0, 48, 48, 24 * 8, 24 * 24][era]); }
    for (const [e, h] of due) if (hours >= h && sim.state.minutes % 1440 === 6 * 60 + 0) {
      const s = sim.serialize();
      writeFileSync(`assets/saves/kota-${e}.json`, JSON.stringify(s));
      console.log(`${NAMES[e]}: hari ${Math.floor(sim.state.minutes / 1440) + 1}, penduduk ${sim.state.citizens.size}, bangunan ${sim.state.buildings.size}, kas ${(sim.state.treasury / 1e9).toFixed(2)} M, ${(JSON.stringify(s).length / 1024).toFixed(0)} KB`);
      due.delete(e); done++;
    }
  }
  if (done < 5) { console.log(`Hanya ${done} era tercapai dalam ${Math.round(hours / 24)} hari.`); process.exitCode = 1; }
} finally { await vite.close(); }
