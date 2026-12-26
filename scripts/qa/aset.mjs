// QA aset di dalam game: setiap GLB dimuat, lalu komponen dibeli lewat laci dan dipasang dengan mouse.
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Aset di game'), p = await start('rumah_awal', { width: 1600, height: 900, quality: 'medium' });
try {
  const res = await p.eval(`(async()=>{
    const g=griya,all=g.assets.manifest.assets,bad=[],lod=[];let n=0;const t0=performance.now();
    for(let i=0;i<all.length;i+=8)await Promise.all(all.slice(i,i+8).map(async a=>{
      try{
        if(a.rig){const m=await g.assets.gltf(a.id);const have=new Set(m.animations.map(c=>c.name));const lost=a.rig.clips.filter(c=>!have.has(c));if(lost.length)bad.push(a.id+': klip '+lost);n++;return}
        const o=await g.assets.instantiate(a.id);let mesh=0,mark=false,moves=new Set();
        o.traverse(q=>{if(q.isMesh){mesh++;if([q.material].flat().some(m=>m.name==='penanda'))mark=true}if(/^MOVE_/.test(q.name))moves.add(q.name)});
        if(mark||!mesh)bad.push(a.pack+'/'+a.id+(mark?': kotak penanda':': tanpa mesh'));
        const lost=a.movingParts.filter(m=>!moves.has(m.node));if(lost.length)bad.push(a.id+': bagian gerak '+lost.map(m=>m.node));
        n++;
      }catch(e){bad.push(a.id+': '+e.message)}
    }));
    return {n,total:all.length,bad,ms:Math.round(performance.now()-t0)}})()`);
  r.check(`semua aset dimuat di game (${res.n}/${res.total}, ${res.ms} ms)`, res.n === res.total && !res.bad.length, res.bad.slice(0, 12));
  r.check('tidak ada aset atau tekstur yang gagal', !p.logs.some((l) => /gagal/i.test(l)), p.logs.filter((l) => /gagal/i.test(l)).slice(0, 4));

  await p.eval(`griya.setMode('build')`);
  await sleep(300);
  const click = async (sel, text) => {
    const at = await p.eval(`(()=>{const e=[...document.querySelectorAll('${sel}')].find(e=>e.checkVisibility()&&e.textContent.trim().startsWith('${text}'));if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
    if (!at) throw new Error(`Tidak ada ${sel} "${text}"`);
    await p.click(...at);
  };
  await click('.rail-b', 'Struktur');
  r.check('laci Struktur dibuka ke alat, bukan katalog', await p.eval(`!document.querySelector('.catalog').checkVisibility()&&[...document.querySelectorAll('.tile')].some(t=>t.textContent==='Dinding')`));
  await click('.tile', 'Komponen');
  await sleep(900);
  await p.shot('docs/qa/aset-komponen.jpg');

  /** Beli lewat pencarian, lalu klik beberapa titik sampai satu diterima. */
  const buy = async (id, points) => {
    const name = await p.eval(`griya.assets.asset('${id}').name`), count = `griya.store.all('items').filter(i=>i.asset==='${id}').length`;
    await p.eval(`(()=>{const s=document.querySelector('.catalog input[type=search]');s.value=${JSON.stringify(name)};s.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    await sleep(350); // pencarian ditunda 120 ms; kartu yang sudah tampil masih akan bergeser
    await p.until(`!!document.querySelector('.card[data-id="${id}"]')`, 5000, `kartu ${name}`);
    const at = await p.eval(`(()=>{const b=document.querySelector('.card[data-id="${id}"]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
    await p.click(...at);
    const before = await p.eval(count), cash = await p.eval('griya.sim.state.money');
    for (const q of points) {
      const s = await p.project(...q);
      if (!(await p.eval(`document.elementFromPoint(${s[0]},${s[1]})===griya.engine.canvas`))) continue; // tertutup panel
      await p.move(...s); await sleep(250); await p.click(...s);
      if (await p.eval(count) > before) { r.check(`${name} dibeli dan terpasang`, (await p.eval('griya.sim.state.money')) < cash, q); return; }
    }
    r.check(`${name} dibeli dan terpasang`, false, await p.eval(`document.querySelector('.bottombar')?.textContent.slice(0,160)`));
  };
  const w = await p.eval(`(()=>{const s=griya.store,L=s.levelsSorted().find(l=>l.index===0),walls=s.all('walls').filter(w=>w.level===L.id&&!w.curve).map(w=>({a:w.a,b:w.b,t:w.thickness,len:Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1])})).filter(w=>w.len>1.8);return {y:L.elevation,walls,lot:s.doc.lot}})()`);
  await p.eval(`griya.view.setWallView('full');griya.engine.rig.setView([${w.lot.width / 2},${w.y + 1},${w.lot.depth / 2}],15,0.5,0.95)`);
  await sleep(1200);
  const floor = [];
  for (let x = 1; x < w.lot.width - 0.6; x += 0.8) for (let z = 3; z < w.lot.depth - 2; z += 0.9) floor.push([x, w.y, z]);
  await buy('kolom_bulat_halus', floor);
  const face = w.walls.flatMap(({ a, b, t, len }) => [0.5, 0.25, 0.75].flatMap((k) => [1, -1].map((s) => {
    const nx = (-(b[1] - a[1]) / len) * s, nz = ((b[0] - a[0]) / len) * s;
    return [a[0] + (b[0] - a[0]) * k + nx * (t / 2 + 0.01), w.y + 2.1, a[1] + (b[1] - a[1]) * k + nz * (t / 2 + 0.01)];
  })));
  await buy('konsol_ukir', face);
  await p.key('Escape');
  await sleep(400);
  await p.shot('docs/qa/aset-terpasang.jpg');
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/aset-gagal.jpg').catch(() => {}); }
r.done(p);
await p.close();
