// Draw call dan segitiga tiap bagian adegan pada game sungguhan. node scripts/qa/kota-bagian.mjs <era> <city|live|build> [mutu]
import { sleep, start } from './browser.mjs';

const [era = '4', mode = 'city', quality = 'medium'] = process.argv.slice(2);
const p = await start('rumah_awal', { quality, width: 1920, height: 1080 });
try {
  await p.eval(`(async()=>{const s=await (await fetch('assets/saves/kota-${era}.json')).json();griya.sim.setSpeed(0);griya.city.open(s,griya.store.doc.lot,s.name);griya.setMode('${mode}');await griya.city.view.settled()})()`);
  if (mode === 'city') await p.eval(`griya.engine.rig.setView([griya.engine.view().x,0,griya.engine.view().z],${[170, 230, 330, 430, 520][era]},0.62,0.6)`);
  await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+570;griya.engine.setDynamicResolution(false);griya.sim.setSpeed(1)})()`);
  await sleep(6000);
  await p.eval(`window.ukur=async()=>{const e=griya.engine,d=[],t=[],g=[],c=[];await new Promise(r=>{let i=0;const off=e.onFrame(()=>{if(i++>8){const s=e.stats();d.push(s.drawCalls);t.push(s.triangles);g.push(e.gpuMs);c.push(e.cpuMs)}if(i>32){off();r()}})});const m=a=>a.sort((x,y)=>x-y)[a.length>>1];return {draw:m(d),tri:Math.round(m(t)/1000),gpu:+m(g).toFixed(1),cpu:+m(c).toFixed(1)}}`);
  const all = await p.eval('ukur()');
  console.log(`era ${era} ${mode} ${quality} utuh`, JSON.stringify(all));
  const names = await p.eval(`(()=>{window.__b=[];const add=(n,o)=>__b.push([n,o]);const s=griya.engine.scene;for(const o of s.children){add(o.name||o.type,o);if(o===griya.city.view.root)for(const k of o.children)add('  kota/'+(k.name||k.type),k)}return __b.map(b=>b[0])})()`);
  for (let i = 0; i < names.length; i++) {
    const r = await p.eval(`(async()=>{const o=__b[${i}][1],v=o.visible;if(!v)return null;Object.defineProperty(o,'visible',{get:()=>false,set(){},configurable:true});const r=await ukur();delete o.visible;o.visible=v;return r})()`);
    if (r) console.log(names[i].padEnd(28), 'draw', String(all.draw - r.draw).padStart(4), ' segitiga rb', String(all.tri - r.tri).padStart(5), ' gpu', (all.gpu - r.gpu).toFixed(1).padStart(5), ' cpu', (all.cpu - r.cpu).toFixed(1).padStart(5));
  }
} finally { await p.close(); }
