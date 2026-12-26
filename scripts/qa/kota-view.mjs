// QA tampilan kota lewat dev/kota.html. Pakai: node scripts/qa/kota-view.mjs [kueri[:nama,nama,...]] ...   (server dev di port 5174 atau GRIYA_DEV)
// Contoh: node scripts/qa/kota-view.mjs era=4:jauh,malam era=0:sedang
import { execSync } from 'node:child_process';
import { open, sleep } from './browser.mjs';

const gpu = () => { try { return execSync('nvidia-smi --query-gpu=temperature.gpu,clocks.gr --format=csv,noheader', { encoding: 'utf8' }).trim(); } catch { return ''; } };

const jobs = (process.argv.length > 2 ? process.argv.slice(2) : ['era=4']).map((a) => { const [q, n] = a.split(':'); return [q, (n ?? 'jauh,sedang,pinggir,malam').split(',')]; });
const V = {
  // nama: [x, z, jarak, arah, kemiringan, jam, sebelum]
  jauh: [40, 40, 620, 0.5, 0.75, 9.5], sedang: [46, 38, 260, 0.6, 0.7, 9.5], dekat: [47, 36, 90, 0.7, 0.55, 9.5], jalanraya: [33.5, 34.5, 70, 0.5, 0.7, 10],
  simpang: [47.5, 30.5, 42, 0.5, 0.8, 10], tikungan: [42, 49, 55, 0.3, 0.95, 10], jembatan: [24, 34.5, 75, 0.45, 0.45, 9], sungai: [23, 45, 160, 0.3, 0.6, 9],
  rumah: [40.5, 40.5, 110, 0.5, 0.65, 9.5], batas: [35.6, 40.5, 32, 0.4, 0.75, 10], pinggir: [12, 60, 200, -2.2, 0.35, 9.5], desa: [60, 66, 120, 0.7, 0.6, 9.5],
  malam: [46, 38, 260, 0.6, 0.6, 20.5], malamdekat: [47, 34, 80, 0.7, 0.45, 20.5], senja: [46, 38, 330, 1.4, 0.34, 17.6],
  tepi: [40, 40, 760, 0.5, 0.3, 10], belok: [42.5, 51.5, 45, 0.3, 0.9, 10], jembatankayu: [22, 66, 80, 0.5, 0.5, 9.5],
  halaman: [40.5, 40.2, 26, 0.5, 0.3, 9.5, 'kota.near(true)'],
  bangun: [47, 34, 130, 0.6, 0.6, 9.5, 'kota.works(47,34,16)'], bangunrumah: [60, 58, 90, 0.6, 0.65, 9.5, 'kota.works(60,58,16)'],
  layanan: [44, 40, 420, 0.5, 0.8, 10, 'kota.view.setOverlay("polisi")'], zona: [44, 40, 420, 0.5, 0.8, 10, 'kota.view.setOverlay("zona")'],
  hantu: [44, 47, 150, 0.5, 0.8, 10, 'kota.view.setOverlay(null);kota.view.setGhost({kind:"model",model:"balai_kota",x:43,z:47,rot:0,ok:true,radius:6,cells:[0,1,2,3,4,5].map(i=>({x:43+i%3,z:47+(i>>1>1?1:0),ok:i!==5}))});kota.view.setSelected([...kota.sim.state.buildings.values()].sort((a,b)=>Math.hypot(a.x-46,a.z-49)-Math.hypot(b.x-46,b.z-49))[0].id)'],
};
for (const [query, only] of jobs) {
const t0 = Date.now();
const p = await open(`${process.env.GRIYA_DEV ?? 'http://localhost:5174'}/dev/kota.html?${query}`, { width: 1920, height: 1080 });
const tag = query.replace(/[^a-z0-9]+/gi, '-').replace(/^era-/, 'e');
try {
  await p.until('!!window.kota', 90000, 'halaman kota siap');
  await p.eval('kota.engine.setDynamicResolution(false)');
  await p.eval('Promise.race([kota.view.settled(), new Promise(r=>setTimeout(r,45000))])');
  console.log('siap', ((Date.now() - t0) / 1000).toFixed(1), 's');
  console.log('GPU', await p.eval('kota.engine.gpu'), await p.eval('kota.engine.quality'));
  for (const [name, v] of Object.entries(V)) {
    if (only && !only.includes(name)) continue;
    const [x, z, d, yaw, pitch, hour, before] = v;
    if (before) await p.eval(before);
    await p.eval(`kota.time(${hour});kota.look(${x},${z},${d},${yaw},${pitch})`);
    await sleep(1300);
    const s = await p.eval(`(async()=>{const e=kota.engine,g=[],c=[];kota.cost.view=0;kota.cost.n=0;await new Promise(r=>{let n=0;const off=e.onFrame(()=>{g.push(e.gpuMs);c.push(e.cpuMs);if(++n>30){off();r()}})});const m=a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(2),s=e.stats();return {fps:Math.round(s.fps),gpu:m(g),cpu:m(c),kota:+(kota.cost.view/kota.cost.n).toFixed(2),draw:s.drawCalls,tri:Math.round(s.triangles/1000)+'k',...kota.view.stats()}})()`);
    console.log(name.padEnd(11), JSON.stringify(s), gpu());
    await p.shot(`docs/qa/kota-dev-${tag}-${name}.jpg`);
  }
  console.log('selesai', ((Date.now() - t0) / 1000).toFixed(1), 's');
  console.log('galat', p.errors.slice(0, 6), p.logs.slice(0, 12));
} finally { await p.close(); }
}
