// Biaya tiap bagian gambar kota: median waktu GPU/CPU saat sebuah bagian disembunyikan. Pakai: node scripts/qa/kota-biaya.mjs [kueri]
import { execSync } from 'node:child_process';
import { open, sleep } from './browser.mjs';

const p = await open(`${process.env.GRIYA_DEV ?? 'http://localhost:5174'}/dev/kota.html?${process.argv[2] ?? 'era=4'}`, { width: 1920, height: 1080 });
const gpu = () => { try { return execSync('nvidia-smi --query-gpu=temperature.gpu,clocks.gr,utilization.gpu --format=csv,noheader', { encoding: 'utf8' }).trim(); } catch { return '-'; } };
try {
  await p.until('!!window.kota', 90000, 'halaman kota siap');
  await p.eval('kota.engine.setDynamicResolution(false)');
  await p.eval('Promise.race([kota.view.settled(), new Promise(r=>setTimeout(r,90000))])');
  await p.eval(`window.ukur=async(n=45)=>{const e=kota.engine,g=[],c=[];const w=k=>new Promise(r=>{let i=0;const off=e.onFrame(()=>{if(k){g.push(e.gpuMs);c.push(e.cpuMs)}if(++i>(k?n:14)){off();r()}})});await w(0);await w(1);const m=a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(2),s=e.stats();return {gpu:m(g),cpu:m(c),draw:s.drawCalls,tri:Math.round(s.triangles/1000)}};
    window.cari=(t)=>{const l=[];kota.engine.scene.traverse(o=>{if(t(o))l.push(o)});return l}`);
  for (const [name, cam] of [['jauh', '40,40,620,0.5,0.75'], ['sedang', '46,38,260,0.6,0.7']]) {
    await p.eval(`kota.time(9.5);kota.look(${cam})`);
    await sleep(2500);
    console.log(`== ${name}  GPU ${gpu()}`);
    console.log('  utuh            ', JSON.stringify(await p.eval('ukur()')));
    for (const [label, test] of [['lingkungan lama', `o.name==='lingkungan'`], ['bangunan', `o.name==='bangunan_kota'&&o.isGroup`], ['tanah', `o.name==='tanah_kota'`], ['pemandangan', `o.name==='pemandangan_kota'`], ['lalu lintas', `o.name==='lalu_lintas'||o.name==='lalu_lintas_kota'`]])
      console.log(`  tanpa ${label.padEnd(16)}`, JSON.stringify(await p.eval(`(async()=>{const l=cari(o=>${test});l.forEach(o=>o.visible=false);const r=await ukur();l.forEach(o=>o.visible=true);return {...r,n:l.length}})()`)));
    console.log('  tanpa bayangan  ', JSON.stringify(await p.eval(`(async()=>{const l=cari(o=>o.castShadow&&o.isMesh);l.forEach(o=>o.castShadow=false);const r=await ukur();l.forEach(o=>o.castShadow=true);return r})()`)));
    console.log('  utuh lagi       ', JSON.stringify(await p.eval('ukur()')), gpu());
  }
} finally { await p.close(); }
