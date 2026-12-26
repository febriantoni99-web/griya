// Profil CPU per fungsi untuk kota contoh. node scripts/qa/kota-profil.mjs <era> <city|live|build> [kecepatan]
// Pakai build dengan nama fungsi utuh: vite build --minify false --outDir <folder>, lalu GRIYA_URL ke sana.
import { execFileSync } from 'node:child_process';
import { sleep, start } from './browser.mjs';

const [era = '4', mode = 'city', speed = '1'] = process.argv.slice(2);
const smi = () => { try { return execFileSync('nvidia-smi', ['--query-gpu=temperature.gpu,clocks.gr', '--format=csv,noheader']).toString().trim(); } catch { return '?'; } };
const p = await start('rumah_awal', { quality: 'medium', width: 1920, height: 1080 });
try {
  await p.eval(`(async()=>{const s=await (await fetch('assets/saves/kota-${era}.json')).json();griya.sim.setSpeed(0);griya.city.open(s,griya.store.doc.lot,s.name);griya.setMode('${mode}');await griya.city.view.settled()})()`);
  if (mode === 'city') await p.eval(`griya.engine.rig.setView([griya.engine.view().x,0,griya.engine.view().z],${[170, 230, 330, 430, 520][era]},0.62,0.6)`);
  await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+570;griya.sim.setSpeed(${speed})})()`);
  await sleep(7000);
  await p.send('Profiler.enable'); await p.send('Profiler.setSamplingInterval', { interval: 500 });
  await p.send('Profiler.start'); await sleep(6000);
  const { profile } = await p.send('Profiler.stop');
  const self = new Map(), dt = profile.timeDeltas, byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const c = byId.get(id).callFrame, k = `${c.functionName || '(anonim)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + dt[i] / 1000); });
  const parent = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const total = new Map();
  profile.samples.forEach((id, i) => { const seen = new Set(); for (let n = id; n; n = parent.get(n)) { const c = byId.get(n).callFrame, k = `${c.functionName || '(anonim)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; if (!seen.has(k)) { seen.add(k); total.set(k, (total.get(k) ?? 0) + dt[i] / 1000); } } });
  const span = dt.reduce((a, b) => a + b, 0) / 1000, st = await p.eval(`(()=>{const e=griya.engine,s=e.stats();return {fps:s.fps,cpu:e.cpuMs,gpu:e.gpuMs,draw:s.drawCalls,tri:s.triangles}})()`);
  const frames = Math.max(1, (st.fps * span) / 1000), show = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / frames).toFixed(2).padStart(7)} ms/frame  ${k}`).join('\n');
  console.log(`era ${era} ${mode} kecepatan ${speed}`, st, 'GPU', smi());
  console.log(`-- sendiri\n${show(self, 28)}\n-- termasuk anak\n${show(total, 45)}`);
} finally { await p.close(); }
