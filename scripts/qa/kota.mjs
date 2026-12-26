// QA Mode Kota pada game sungguhan: pindah tiga mode tanpa muat ulang, alat lewat tetikus, warga membangun sendiri, simpan/muat.
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Mode Kota'), p = await start('rumah_awal', { quality: 'medium', width: 1600, height: 900 });
const S = 'griya.city.sim.state';
const count = () => p.eval(`(()=>{const s=${S};return {bangunan:s.buildings.size,warga:s.citizens.size,kas:s.treasury,jalan:s.grid.road.reduce((n,v)=>n+(v>0),0),zona:s.grid.zone.reduce((n,v)=>n+(v>0),0),menit:s.minutes}})()`);
/** titik layar pusat petak */
const at = (x, z) => p.eval(`(()=>{const l=griya.store.doc.lot,ox=l.width/2-40.5*16,oz=l.depth+4.9-40.5*16,g=griya,v=g.engine.camera.position.clone().set((${x}+.5)*16+ox,0,(${z}+.5)*16+oz).project(g.engine.camera),b=g.engine.canvas.getBoundingClientRect();return [b.left+(v.x+1)/2*b.width,b.top+(1-v.y)/2*b.height]})()`);
const tool = (t) => p.eval(`griya.city.setTool(${JSON.stringify(t)})`);
try {
  await p.eval(`window.__tanda=Math.random();window.__t0=window.__tanda`);
  const house = await p.eval(`JSON.stringify(griya.store.serialize())`);
  await p.eval(`griya.setMode('city')`);
  await p.eval(`griya.city.view.settled()`);
  await sleep(2500);
  await p.shot('docs/qa/kota-1-awal.jpg');
  const a = await count();
  r.check('kota awal berpenghuni dan berjalan', a.warga > 20 && a.bangunan > 5 && a.jalan > 15, a);
  for (const m of ['build', 'live', 'city', 'build', 'city']) { await p.eval(`griya.setMode('${m}')`); await sleep(500); }
  r.check('pindah tiga mode tanpa muat ulang halaman', await p.eval(`window.__tanda===window.__t0&&griya.mode==='city'`));
  // dari jauh kampung digambar ringkas; begitu keluar dari Mode Kota gambar aslinya harus kembali sendirian
  const home = () => p.eval(`(()=>{const s=griya.engine.scene.children,v=n=>!!s.find(o=>o.name===n)?.visible;return {ringkas:v('kampung_ringkas'),rumah:griya.view.root.visible,lingkungan:!!griya.engine.scene.getObjectByName('lingkungan_benda')?.visible}})()`);
  await sleep(1500);
  const far = await home();
  const swaps = {};
  for (const m of ['build', 'live']) { await p.eval(`griya.setMode('${m}')`); await sleep(400); swaps[m] = await home(); }
  await p.eval(`griya.setMode('city')`); await sleep(400);
  r.check('rumah asli kembali saat keluar dari Mode Kota', far.ringkas && !far.rumah && !far.lingkungan && ['build', 'live'].every((m) => !swaps[m].ringkas && swaps[m].rumah && swaps[m].lingkungan), { far, swaps });
  r.check('rumah pemain tidak berubah', (await p.eval(`JSON.stringify(griya.store.serialize())`)) === house);

  // cari baris darat kosong yang menempel jalan di wilayah milik kota
  const spot = await p.eval(`(()=>{const s=${S},M=80,ok=(x,z)=>x>1&&z>1&&x<78&&z<78&&s.grid.terrain[z*M+x]===0&&!griya.city.sim.buildingAt(x,z)&&s.regions[Math.floor(z/16)*5+Math.floor(x/16)];
    for(const road of [true])for(let z=30;z<52;z++)for(let x=22;x<60;x++){if(!s.grid.road[z*M+x]||s.grid.terrain[z*M+x]===3)continue;for(const d of [-1,1]){let free=true;for(let k=1;k<=4&&free;k++)for(let i=-2;i<=2&&free;i++)free=ok(x+i,z+d*k)&&!s.grid.road[(z+d*k)*M+x+i];if(free)return {x,z,d}}}return null})()`);
  r.check('ada lahan untuk uji', !!spot, spot);
  await p.eval(`(()=>{const l=griya.store.doc.lot;griya.engine.focus([(${spot.x}+.5)*16+l.width/2-40.5*16,0,(${spot.z + spot.d * 2}+.5)*16+l.depth+4.9-40.5*16],120)})()`);
  await sleep(1500);
  await tool({ id: 'jalan', road: 2 });
  await p.drag(await at(spot.x, spot.z), await at(spot.x, spot.z + spot.d * 4));
  await sleep(300);
  const b = await count();
  r.check('jalan dibuat dengan seret tetikus dan dibayar kas kota', b.jalan >= a.jalan + 4 && b.kas < a.kas, [a.jalan, b.jalan]);
  await tool({ id: 'zona', zone: 'rumah' });
  await p.drag(await at(spot.x + 1, spot.z + spot.d), await at(spot.x + 2, spot.z + spot.d * 4));
  await sleep(300);
  const c = await count();
  r.check('zona rumah dengan seret', c.zona > b.zona, [b.zona, c.zona]);
  await tool({ id: 'bangun', model: 'taman_kecil', rot: 0 });
  const h = await at(spot.x - 1, spot.z + spot.d * 2);
  await p.move(...h); await sleep(400);
  await p.shot('docs/qa/kota-2-alat.jpg');
  await p.click(...h);
  await sleep(300);
  r.check('membangun taman', (await p.eval(`[...${S}.buildings.values()].some(b=>b.model==='taman_kecil')`)));
  await tool({ id: 'pilih' });

  await p.eval(`griya.sim.setSpeed(3)`);
  const stages = new Set();
  let shot = false;
  for (let i = 0; i < 220; i++) {
    await sleep(500);
    const w = await p.eval(`[...${S}.buildings.values()].filter(b=>b.zone==='rumah'&&b.progress<1).map(b=>({id:b.id,p:b.progress}))`);
    for (const q of w) stages.add(Math.min(3, Math.floor(q.p * 4)));
    if (!shot && w.some((q) => q.p > 0.3 && q.p < 0.8)) { shot = true; const id = w.find((q) => q.p > 0.3 && q.p < 0.8).id; await p.eval(`(()=>{const l=griya.city.view.locate({building:${id}});griya.engine.focus([l[0],0,l[2]],38)})()`); await sleep(1300); await p.shot('docs/qa/kota-3-warga-membangun.jpg'); }
    if (stages.size >= 3 && i > 40) break;
  }
  const d = await count();
  r.check('warga membangun rumah sendiri bertahap', stages.size >= 3, [...stages].sort());
  r.check('penduduk bertambah dan waktu kota berjalan', d.warga > c.warga && d.menit > c.menit + 200, [c.warga, d.warga]);
  const act = await p.eval(`(()=>{const o={};for(const c of ${S}.citizens.values()){const a=griya.city.sim.activity(c);o[a]=(o[a]??0)+1}return o})()`);
  r.check('warga punya kegiatan', Object.keys(act).length >= 1, act);

  await p.eval(`griya.setMode('build')`);
  const m0 = (await count()).menit;
  await sleep(6500);
  r.check('kota tetap berjalan saat membangun rumah', (await count()).menit > m0, [m0, (await count()).menit]);
  await p.eval(`griya.setMode('live')`);
  await sleep(1500);
  await p.shot('docs/qa/kota-4-dari-rumah.jpg');

  // karier
  await p.eval(`griya.city.do({t:'career',id:griya.city.careers().find(c=>c.field==='influencer').id})`);
  await sleep(200);
  r.check('karier kota menjadi pekerjaan tokoh utama', await p.eval(`(()=>{const c=Object.values(griya.sim.state.characters)[0];return c.job===griya.city.player.career&&!!c.job})()`), await p.eval(`griya.city.player.career`));

  await p.eval(`griya.sim.setSpeed(0)`);
  await sleep(300);
  const h0 = await p.eval(`griya.city.sim.hash()`), id = await p.eval(`griya.save('Uji Kota')`);
  await p.eval(`griya.newGame({lot:griya.lots()[2],template:'rumah_awal',cityName:'Kota Lain'})`);
  r.check('permainan baru mendapat kota baru', (await p.eval(`${S}.name`)) === 'Kota Lain');
  await p.eval(`griya.sim.setSpeed(0)`);
  await p.eval(`griya.load(${JSON.stringify(id)})`);
  const h1 = await p.eval(`griya.city.sim.hash()`);
  r.check('simpan dan muat mengembalikan kota yang sama', h0 === h1, [h0, h1]);
  const old = await p.eval(`(async()=>{const f=await (await fetch('assets/saves/demo.griya.json')).json();delete f.city;await griya.importSave(new File([JSON.stringify(f)],'lama.json'));return [griya.store.doc.name,${S}.buildings.size]})()`);
  r.check('simpanan lama tanpa kota tetap terbuka', old[1] > 0, old);
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/kota-gagal.jpg').catch(() => {}); }
if (p.logs.length) console.log('Peringatan:', [...new Set(p.logs)].slice(0, 8));
r.done(p);
await p.close();
