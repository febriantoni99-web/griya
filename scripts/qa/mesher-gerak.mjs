// QA batch aset di game asli: pick, sorotan, bukaan bergerak, cutaway, dan geser item tetap mengikuti dokumen.
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Batch aset'), p = await start('rumah_awal', { quality: 'low', width: 1400, height: 850 });
try {
  await sleep(2500);
  await p.eval(`griya.setMode('build');griya.engine.setTime(10)`);
  await sleep(1000);
  // tiap instance yang tampil harus sama dengan matriks objek aslinya
  const same = `(()=>{const v=griya.view,s=griya.store;let n=0,bad=0;const root=griya.engine.scene.getObjectByName('aset');const all=[];const M=griya.engine.camera.matrix.constructor;
    for(const b of root.children)for(let i=0,k=0;k<b.instanceCount&&i<500;i++){try{const m=new M();b.getMatrixAt(i,m);k++;if(b.getVisibleAt(i))all.push(m.elements.map(x=>x.toFixed(3)).join())}catch{}}
    const have=new Set(all);
    for(const kind of ['items','openings'])for(const e of s.all(kind)){const o=v.objectOf(kind,e.id);if(!o||!o.children[0].visible)continue;o.traverse(m=>{if(!m.isMesh)return;for(let q=m;q&&q!==o;q=q.parent)if(q.parent?.isLOD&&!q.visible)return;n++;if(!have.has(m.matrixWorld.elements.map(x=>Math.fround(x).toFixed(3)).join()))bad++})}
    return [n,bad]})()`;
  const base = await p.eval(same);
  r.check('instance sama dengan objek', base[0] > 100 && base[1] === 0, base);
  // lampu gantung menutupi bagian atas kulkas dari kamera awal, jadi bidik bagian bawahnya
  const id = await p.eval(`griya.store.all('items').find(i=>i.asset==='kulkas_2pintu').id`);
  const hit = await p.eval(`(()=>{const c=griya.engine.camera,o=griya.view.objectOf('items','${id}'),v=o.position.clone();v.y+=0.45;o.parent.localToWorld(v);v.project(c);const q=griya.engine.canvas.getBoundingClientRect();return griya.view.pick(griya.engine.ray(q.left+(v.x+1)/2*q.width,q.top+(1-v.y)/2*q.height))})()`);
  r.check('pick kulkas', hit?.id === id, hit);
  await p.eval(`griya.view.setSelection([{kind:'items',id:'${id}'}]);for(const o of griya.store.all('openings'))griya.view.setOpen('openings',o.id,1);griya.view.setOpen('items','${id}',1)`);
  await sleep(700);
  r.check('bukaan dan kulkas terbuka', (await p.eval(same))[1] === 0);
  await p.eval(`(()=>{const i=griya.store.get('items','${id}');griya.engine.focus([i.pos[0],1.3,i.pos[2]],6)})()`);
  await sleep(1500);
  await p.shot('docs/qa/gerak-buka.jpg');
  await p.eval(`griya.view.setWallView('full')`);
  await sleep(900);
  const full = await p.eval(same);
  r.check('dinding utuh: bukaan ikut', full[1] === 0 && full[0] >= base[0], full);
  await p.eval(`griya.store.transact('geser',t=>{const i=griya.store.get('items','${id}');t.patch('items','${id}',{pos:[i.pos[0],i.pos[1],i.pos[2]+0.5],rot:1})})`);
  await sleep(500);
  r.check('geser item', (await p.eval(same))[1] === 0);
  await p.eval(`griya.store.undo()`);
  await sleep(400);
  r.check('undo', (await p.eval(same))[1] === 0);
} catch (e) { r.check('skenario selesai', false, e.stack); } finally { r.done(p); await p.close(); }
