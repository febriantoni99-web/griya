// Tangkapan layar dan pengukuran tiap era pada ketiga mode. Perlu assets/saves/kota-N.json (scripts/build-city-demos.mjs).
//   node scripts/qa/kota-era.mjs [era ...] [--mutu medium]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { reporter, sleep, start } from './browser.mjs';

const argv = process.argv.slice(2), qi = argv.indexOf('--mutu'), quality = qi < 0 ? 'medium' : argv.splice(qi, 2)[1];
const eras = argv.length ? argv.map(Number) : [0, 1, 2, 3, 4], NAMES = ['kampung', 'desa', 'kota-kecil', 'kota-besar', 'metropolitan'];
const temp = () => { try { return Number(execFileSync('nvidia-smi', ['--query-gpu=temperature.gpu', '--format=csv,noheader']).toString().trim()); } catch { return null; } };
const r = reporter('Era kota'), p = await start('rumah_awal', { quality, width: 1920, height: 1080 }), rows = [];
const clock = (h) => p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+${h * 60};s.weather={...s.weather,kind:'cerah',intensity:.05,until:s.minutes+9000}})()`);
const measure = async (what) => {
  await p.eval(`griya.sim.setSpeed(1)`);
  await sleep(6000);
  const q = await p.eval(`(()=>{const e=griya.engine,s=e.stats(),v=griya.city.view.stats();return {fps:+s.fps.toFixed(1),p95:+s.p95Ms.toFixed(1),gpu:+(e.gpuMs||0).toFixed(1),cpu:+e.cpuMs.toFixed(1),skala:e.renderScale,draw:s.drawCalls,tri:Math.round(s.triangles/1000),...v}})()`);
  rows.push({ ...what, ...q, suhu: temp() });
  console.log(what, q);
  await p.eval(`griya.sim.setSpeed(0)`);
};
try {
  for (const e of eras) {
    const n = NAMES[e];
    await p.eval(`(async()=>{const s=await (await fetch('assets/saves/kota-${e}.json')).json();griya.sim.setSpeed(0);griya.city.open(s,griya.store.doc.lot,s.name);griya.setMode('city')})()`);
    r.check(`${n}: kota contoh terbuka pada era yang benar`, (await p.eval(`griya.city.sim.state.era`)) === e);
    await clock(9.5);
    await p.eval(`griya.engine.rig.setView([griya.engine.view().x,0,griya.engine.view().z],${[170, 230, 330, 430, 520][e]},0.62,0.6)`);
    await p.eval(`griya.city.view.settled()`);
    await sleep(4000);
    await p.shot(`docs/qa/era-${e}-${n}-kota.jpg`);
    await measure({ era: n, mode: 'kota' });
    await p.eval(`griya.engine.rig.setView([griya.engine.view().x+60,0,griya.engine.view().z-40],75,0.9,0.42)`);
    await sleep(3500);
    await p.shot(`docs/qa/era-${e}-${n}-dekat.jpg`);
    await clock(19.5);
    await p.eval(`griya.engine.rig.setView([griya.engine.view().x-60,0,griya.engine.view().z+40],${[130, 170, 240, 320, 400][e]},0.4,0.45)`);
    await sleep(4000);
    await p.shot(`docs/qa/era-${e}-${n}-malam.jpg`);
    await clock(9);
    await p.eval(`griya.setMode('live')`);
    await sleep(3000);
    await p.shot(`docs/qa/era-${e}-${n}-hidup.jpg`);
    await measure({ era: n, mode: 'hidup' });
    await p.eval(`griya.setMode('build')`);
    await sleep(2000);
    await p.shot(`docs/qa/era-${e}-${n}-bangun.jpg`);
  }
  writeFileSync(`docs/qa/perf-kota-${quality}.json`, JSON.stringify({ at: new Date().toISOString(), quality, size: '1920x1080', rows }, null, 1));
  console.table(rows);
} catch (err) { r.check('skenario selesai', false, err.stack); }
if (p.logs.length) console.log('Peringatan:', [...new Set(p.logs)].slice(0, 8));
r.done(p);
await p.close();
