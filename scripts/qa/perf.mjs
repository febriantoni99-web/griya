// Ukur FPS nyata di Edge dengan GPU berkinerja tinggi. Argumen: [template] [mutu,mutu]
// Dengan --adaptif resolusi dinamis dibiarkan menyala, seperti yang dialami pemain; hasilnya disimpan terpisah.
// Tanpa itu, resolusi dinamis dimatikan supaya angka tidak tertolong penurunan resolusi. Batas atas = vsync 60 Hz.
import { freemem, loadavg, cpus } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { sleep, start } from './browser.mjs';

const id = process.argv[2] ?? 'rumah_awal', qualities = (process.argv[3] ?? 'low,medium,high,ultra').split(',');
/** beban CPU mesin (0..1) selama jeda, supaya hasil saat mesin sibuk bisa dikenali */
const busy = async (ms) => {
  const t = () => cpus().reduce((a, c) => { const s = Object.values(c.times).reduce((x, y) => x + y, 0); return [a[0] + s - c.times.idle, a[1] + s]; }, [0, 0]);
  const a = t(); await sleep(ms); const b = t();
  return (b[0] - a[0]) / (b[1] - a[1]);
};
/** suhu dan kecepatan GPU NVIDIA; null bila nvidia-smi tidak ada. Laptop panas menurunkan kecepatan sampai sepertiga. */
const gpuState = () => { try { const [c, mhz] = execFileSync('nvidia-smi', ['--query-gpu=temperature.gpu,clocks.gr', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).split(',').map(Number); return { suhu: c, mhz }; } catch { return null; } };
const adaptif = process.argv.includes('--adaptif');
const idle = await busy(1500), ram = Math.round(freemem() / 1048576);
if (idle > 0.35 && !process.argv.includes('--paksa')) {
  console.log(`DILEWATI: CPU mesin sudah terpakai ${(idle * 100).toFixed(0)}% oleh proses lain, hasilnya tidak akan sahih. Tambahkan --paksa untuk tetap mengukur.`);
  process.exit(3);
}
const hot = gpuState();
if (hot && hot.suhu > 76 && !process.argv.includes('--paksa')) {
  console.log(`DILEWATI: GPU ${hot.suhu} C, kecepatannya akan diturunkan. Tunggu dingin, atau tambahkan --paksa.`);
  process.exit(3);
}
const p = await start(id, { width: 1920, height: 1080, quality: qualities[0] });
const out = { template: id, waktu: new Date().toISOString(), resolusi: '1920x1080', bebanCpuSebelum: +idle.toFixed(2), ramBebasMB: ram, hasil: [] };
try {
  out.gpu = await p.eval(`(()=>{const c=document.createElement('canvas').getContext('webgl2'),e=c.getExtension('WEBGL_debug_renderer_info');return c.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`);
  await p.eval(`griya.engine.setDynamicResolution(${adaptif});griya.sim.setSpeed(1)`);
  await sleep(4000); // aset dan shader selesai dimuat
  for (const q of qualities) for (const [view, setup] of [
    ['potongan', `griya.view.setWallView('cutaway')`],
    ['utuh', `griya.view.setActiveLevel(null,false);griya.view.setRoofVisible(true);griya.view.setWallView('full')`],
  ]) {
    await p.eval(`griya.engine.setQuality('${q}');${setup}`);
    await sleep((view === 'potongan' ? 4000 : 2000) + (adaptif ? 6000 : 0)); // lingkungan disusun ulang saat mutu berganti
    const m = p.eval(`new Promise(ok=>{const t=[];let a=performance.now();const f=(n)=>{t.push(n-a);a=n;t.length<=240&&performance.now()-s<6000?requestAnimationFrame(f):ok(t.slice(1))};const s=a;requestAnimationFrame(f);setTimeout(()=>ok(null),9000)})`);
    const load = await busy(3500), raw = await m;
    if (!raw || !(await p.eval('!!window.griya'))) throw new Error(`halaman berhenti atau dimuat ulang pada ${q} ${view}; RAM bebas ${Math.round(freemem() / 1048576)} MB`);
    const t = raw.sort((a, b) => a - b), avg = t.reduce((a, b) => a + b, 0) / t.length;
    const s = await p.eval(`({...griya.engine.stats(),gpuMs:griya.engine.gpuMs,cpuMs:griya.engine.cpuMs,skala:griya.engine.renderScale})`);
    const row = { mutu: q, tampilan: view, fps: +(1000 / avg).toFixed(1), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(1), cpuMs: +(s.cpuMs ?? 0).toFixed(1), gpuMs: +(s.gpuMs ?? 0).toFixed(1), drawCall: s.drawCalls, segitiga: s.triangles, tekstur: s.textures, skalaResolusi: s.skala, bebanCpuMesin: +load.toFixed(2), gpu: gpuState() };
    out.hasil.push(row);
    console.log(JSON.stringify(row));
  }
  out.heapMB = await p.eval(`Math.round(performance.memory?.usedJSHeapSize/1048576)`);
  out.error = p.errors.slice(0, 5);
} finally { await p.close(); }
mkdirSync('docs/qa', { recursive: true });
writeFileSync(`docs/qa/perf-${id}-${[...new Set(qualities)].join('-')}${adaptif ? '-adaptif' : ''}.json`, JSON.stringify(out, null, 1));
console.log(`GPU ${out.gpu}; beban CPU mesin sebelum uji ${(idle * 100).toFixed(0)}%, RAM bebas ${ram} MB, heap ${out.heapMB} MB, error ${out.error?.length ?? 0}`);
void loadavg;
