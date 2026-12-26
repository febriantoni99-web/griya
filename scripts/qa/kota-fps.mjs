// FPS tiap era dan mode, satu browser baru per pengukuran, menunggu GPU dingin lebih dulu. Resolusi dinamis menyala seperti yang dialami pemain.
//   node scripts/qa/kota-fps.mjs [era,era] [city,live] [mutu] [suhu maksimum]
// Hasil ditambahkan ke docs/qa/perf-kota-dingin.json; suhu dan kecepatan GPU ikut dicatat.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { sleep, start } from './browser.mjs';

const [eras = '0,2,4', modes = 'city,live', quality = 'medium', max = '76'] = process.argv.slice(2), OUT = 'docs/qa/perf-kota-dingin.json';
const gpu = () => { try { const [c, mhz] = execFileSync('nvidia-smi', ['--query-gpu=temperature.gpu,clocks.gr', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).split(',').map(Number); return { suhu: c, mhz }; } catch { return null; } };
const rows = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
for (const era of eras.split(',')) for (const mode of modes.split(',')) {
  const end = Date.now() + 300_000;
  while ((gpu()?.suhu ?? 0) > Number(max) && Date.now() < end) await sleep(5000);
  const before = gpu(), p = await start('rumah_awal', { quality, width: 1920, height: 1080 });
  try {
    await p.eval(`(async()=>{const s=await (await fetch('assets/saves/kota-${era}.json')).json();griya.sim.setSpeed(0);griya.city.open(s,griya.store.doc.lot,s.name);griya.setMode('${mode}');await griya.city.view.settled()})()`);
    if (mode === 'city') await p.eval(`griya.engine.rig.setView([griya.engine.view().x,0,griya.engine.view().z],${[170, 230, 330, 430, 520][era]},0.62,0.6)`);
    await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+570;s.weather={...s.weather,kind:'cerah',until:s.minutes+900};griya.sim.setSpeed(1)})()`);
    await sleep(6000);
    const t = await p.eval(`new Promise(ok=>{const t=[],s=performance.now();let a=s;const f=n=>{t.push(n-a);a=n;n-s<9000?requestAnimationFrame(f):ok(t.slice(1))};requestAnimationFrame(f)})`);
    const at = gpu(), s = await p.eval(`({...griya.engine.stats(),gpu:griya.engine.gpuMs,cpu:griya.engine.cpuMs,skala:griya.engine.renderScale,...griya.city.view.stats()})`), sorted = [...t].sort((a, b) => a - b);
    const row = { era: +era, mode, mutu: quality, fps: +(1000 * t.length / t.reduce((a, b) => a + b, 0)).toFixed(1), p95: +sorted[Math.floor(t.length * 0.95)].toFixed(1), gpuMs: +s.gpu.toFixed(1), cpuMs: +s.cpu.toFixed(1), skala: s.skala, draw: s.drawCalls, segitigaRb: Math.round(s.triangles / 1000), bangunan: s.buildings, kendaraan: s.vehicles, pejalan: s.walkers, gpuSebelum: before, gpuSaat: at, waktu: new Date().toISOString() };
    rows.push(row); writeFileSync(OUT, JSON.stringify(rows, null, 1));
    console.log(JSON.stringify(row));
  } finally { await p.close(); }
}
