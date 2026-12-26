// QA pembangun mesh: draw call per penyumbang dan tangkapan layar rumah contoh. Pakai: node scripts/qa/mesher.mjs [awalan berkas]
import { sleep, start } from './browser.mjs';

const tag = process.argv[2] ?? 'mesher', p = await start('rumah_awal', { quality: 'low', width: 1600, height: 900 });
const stats = async (label) => {
  await sleep(1800);
  console.log(label, JSON.stringify(await p.eval(`(()=>{const s=griya.engine.stats();return {draw:s.drawCalls,tri:s.triangles,fps:Math.round(s.fps),ms:+s.frameMs.toFixed(1),cpu:+griya.engine.cpuMs.toFixed(1)}})()`)));
};
/** Selisih draw call bila sekelompok objek disembunyikan; cara ini ikut menghitung pass bayangan. */
const share = async (label, select) => {
  const n = await p.eval(`(async()=>{const e=griya.engine,wait=()=>new Promise(r=>{let n=0;const off=e.onFrame(()=>{if(++n>6){off();r()}})});
    await wait();const a=e.stats().drawCalls,list=${select};const old=list.map(o=>o.visible);list.forEach(o=>o.visible=false);await wait();const b=e.stats().drawCalls;list.forEach((o,i)=>o.visible=old[i]);await wait();return a-b})()`);
  console.log(`  ${label}: ${n}`);
};
try {
  await sleep(4000);
  await stats('hidup');
  const rumah = `griya.engine.scene.getObjectByName('rumah')`;
  const find = (test) => `(()=>{const l=[];${rumah}.traverse(o=>{if(${test})l.push(o)});return l})()`;
  await share('seluruh rumah', `[${rumah}]`);
  await share('item', find(`o.userData.kind==='items'&&o.name.startsWith('items:')`));
  await share('bukaan', find(`o.userData.kind==='openings'`));
  await share('batch aset', find(`o.isBatchedMesh`));
  console.log('  tanpa bayangan:', await p.eval(`(async()=>{const e=griya.engine,s=e.renderer.shadowMap;let n=0;const a=[];s.enabled=true;return new Promise(r=>{const off=e.onFrame(()=>{a.push(e.stats().drawCalls);if(++n>12){off();r([Math.min(...a),Math.max(...a)])}})})})()`));
  await p.shot(`docs/qa/${tag}-hidup.jpg`);
  console.log('  waktu (ms, median 90 frame):', JSON.stringify(await p.eval(`(async()=>{const e=griya.engine,v=griya.view,cpu=[],gpu=[],up=[],bat=[],med=a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(2);
    const u=v?.update;if(u)v.update=function(...a){const t=performance.now();u.apply(v,a);up.push(performance.now()-t)};
    let s=0;const undo=[];e.scene.traverse(o=>{if(o.isBatchedMesh)for(const k of ['onBeforeRender','onBeforeShadow']){const f=o[k];o[k]=function(...a){const t=performance.now();f.apply(o,a);s+=performance.now()-t};undo.push(()=>delete o[k])}});
    await new Promise(r=>{let n=0;const off=e.onFrame(()=>{cpu.push(e.cpuMs);gpu.push(e.gpuMs);bat.push(s);s=0;if(++n>90){off();r()}})});
    if(u)v.update=u;undo.forEach(f=>f());return {cpu:med(cpu),gpu:med(gpu),viewUpdate:up.length?med(up):null,batched:med(bat),batches:undo.length/2}})()`)));
  await p.eval(`griya.setMode('build')`);
  await stats('bangun');
  await p.shot(`docs/qa/${tag}-bangun.jpg`);
  console.log('galat', p.errors.slice(0, 5), p.logs.slice(0, 5));
} finally { await p.close(); }
