// Isi satu frame: segitiga dan draw call per kelompok adegan, lalu fungsi JavaScript termahal.
// Angka relatif, jadi tetap berguna saat mesin sibuk. Argumen: [template] [mutu]
import { sleep, start } from './browser.mjs';

const [id = 'rumah_awal', q = 'low'] = process.argv.slice(2);
const p = await start(id, { width: 1920, height: 1080, quality: q });
try {
  await p.eval(`griya.engine.setDynamicResolution(false);griya.sim.setSpeed(1)`);
  await sleep(5000);
  const rows = await p.eval(`(()=>{
    const g=griya,out={},top=[];
    const cut=(o)=>{const n=[];for(let q=o;q&&q!==g.engine.scene;q=q.parent)n.unshift(q.name||q.type);return n.slice(0,2).join('/')};
    g.engine.scene.traverseVisible(o=>{
      if(!o.isMesh&&!o.isPoints&&!o.isLine)return;
      const geo=o.geometry;let t=(geo.index?geo.index.count:geo.attributes.position?.count??0)/3;
      if(geo.drawRange.count!==Infinity)t=Math.min(t,geo.drawRange.count/3);
      if(o.isInstancedMesh)t*=o.count;
      if(o.isBatchedMesh)t=(o._multiDrawCounts??[]).slice(0,o._multiDrawCount??0).reduce((s,c)=>s+c,0)/3;
      const k=cut(o),r=out[k]??={mesh:0,tri:0,shadowTri:0};
      r.mesh++;r.tri+=t;if(o.castShadow)r.shadowTri+=t;
      top.push([Math.round(t),k,o.name||o.type,[o.material].flat()[0]?.name,o.isInstancedMesh?o.count:1,o.castShadow]);
    });
    return {out:Object.entries(out).map(([k,r])=>[k,r.mesh,Math.round(r.tri),Math.round(r.shadowTri)]).sort((a,b)=>b[2]-a[2]).slice(0,16),top:top.sort((a,b)=>b[0]-a[0]).slice(0,16),stats:g.engine.stats(),gpu:g.engine.gpuMs,cpu:g.engine.cpuMs}})()`);
  console.log('kelompok | mesh | segitiga | segitiga pelempar bayangan');
  for (const r of rows.out) console.log(' ', r.join(' | '));
  console.log('mesh terberat'); for (const r of rows.top) console.log(' ', JSON.stringify(r));
  console.log(JSON.stringify({ ...rows.stats, gpuMs: rows.gpu, cpuMs: rows.cpu }));

  await p.send('Profiler.enable');
  await p.send('Profiler.setSamplingInterval', { interval: 500 });
  await p.send('Profiler.start');
  await sleep(5000);
  const { profile } = await p.send('Profiler.stop');
  const self = new Map(), dt = profile.timeDeltas, node = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((s, i) => { const f = node.get(s).callFrame, k = `${f.functionName || '(anonim)'} ${f.url.split('/').pop()}:${f.lineNumber}:${f.columnNumber}`; self.set(k, (self.get(k) ?? 0) + dt[i]); });
  const total = dt.reduce((a, b) => a + b, 0);
  console.log('waktu sendiri per fungsi (%)');
  for (const [k, t] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 26)) console.log(' ', ((100 * t) / total).toFixed(1), k);
} finally { await p.close(); }
