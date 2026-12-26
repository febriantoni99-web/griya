// QA galian basement: rumah_tingkat dengan B1 dan lantai 1 diisolasi.
import { sleep, start } from './browser.mjs';

const p = await start('rumah_tingkat', { quality: 'low', width: 1200, height: 750 });
try {
  const { lot, levels } = await p.eval(`({lot:griya.store.doc.lot,levels:griya.store.all('levels').map(l=>({id:l.id,name:l.name,elevation:l.elevation})).sort((a,b)=>a.elevation-b.elevation)})`);
  await p.eval(`griya.sim.state.minutes=Math.floor(griya.sim.state.minutes/1440)*1440+600`);
  await sleep(2000);
  for (const l of levels.slice(0, 2)) {
    await p.eval(`(()=>{[...document.querySelectorAll('.lv')].find(b=>b.getAttribute('aria-label')===${JSON.stringify(l.name)})?.click();griya.engine.rig.setView([${lot.width / 2},${l.elevation + 0.8},${lot.depth / 2}],${lot.depth * 1.1},0.6,0.95)})()`);
    await sleep(1800);
    await p.shot(`docs/qa/galian-${l.id}.jpg`);
    console.log(l.id, await p.eval(`griya.engine.stats().drawCalls`));
  }
  console.log('galat', p.errors.slice(0, 3));
} finally { await p.close(); }
