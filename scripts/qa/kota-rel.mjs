// QA kereta dan halte pada game sungguhan: kereta berjalan dan berhenti, palang, bus di halte, warga naik dan turun, alat rel lewat tetikus.
//   node scripts/qa/kota-rel.mjs [era]
import { reporter, sleep, start } from './browser.mjs';

const era = process.argv[2] ?? '4', r = reporter('Kereta dan halte'), p = await start('rumah_awal', { quality: 'medium', width: 1600, height: 900 });
const L = `griya.engine.scene.children.find(o=>o.name==='lalu_lintas').userData.lalin`;
/** arahkan kamera ke petak (boleh pecahan) */
const look = (x, z, dist, yaw = 0.62, pitch = 0.5) => p.eval(`(()=>{const l=griya.store.doc.lot;griya.engine.rig.setView([(${x})*16+l.width/2-40.5*16,0,(${z})*16+l.depth+4.9-40.5*16],${dist},${yaw},${pitch})})()`);
const at = (x, z) => p.eval(`(()=>{const l=griya.store.doc.lot,ox=l.width/2-40.5*16,oz=l.depth+4.9-40.5*16,g=griya,v=g.engine.camera.position.clone().set((${x}+.5)*16+ox,0,(${z}+.5)*16+oz).project(g.engine.camera),b=g.engine.canvas.getBoundingClientRect();return [b.left+(v.x+1)/2*b.width,b.top+(1-v.y)/2*b.height]})()`);
try {
  await p.eval(`(async()=>{const s=await (await fetch('assets/saves/kota-${era}.json')).json();griya.city.open(s,griya.store.doc.lot,s.name);griya.setMode('city');await griya.city.view.settled()})()`);
  await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+425;griya.sim.setSpeed(1)})()`);
  await sleep(1500);
  const peta = await p.eval(`(()=>{const g=griya.city.sim.state.grid,h=[],K=${L}.kereta;g.rail.forEach((v,i)=>{if(v&4)h.push(i)});return {halte:h,jalur:K.rel.jalur.map(j=>({jenis:j.line.kind,petak:j.line.cells,stasiun:j.line.stops.map(s=>s.id),lintasan:[...j.lintasan.keys()],gerbong:j.gerbong}))}})()`);
  const aktif = peta.jalur.filter((j) => j.stasiun.length > 1), krl = aktif.find((j) => j.jenis === 1), mrt = aktif.find((j) => j.jenis === 2);
  r.check('kota contoh punya jalur kereta dan halte', !!krl && peta.halte.length > 5, { jalur: aktif.map((j) => [j.jenis, j.petak.length, j.stasiun.length, j.gerbong]), halte: peta.halte.length });
  const letak = () => p.eval(`${L}.kereta.list.map(q=>[Math.round(q.k.badan[0].x*10)/10,Math.round(q.k.badan[0].z*10)/10,q.k.v])`);
  const a = await letak(); let b = a;
  for (let i = 0; i < 10 && !a.some((q, k) => b[k] && Math.hypot(q[0] - b[k][0], q[1] - b[k][1]) > 5); i++) { await sleep(2000); b = await letak(); }
  r.check('kereta bergerak', a.length > 0 && a.some((q, i) => b[i] && Math.hypot(q[0] - b[i][0], q[1] - b[i][1]) > 5), { a, b });

  // stasiun dan kereta dari dekat; tunggu ada kereta yang berhenti di sana
  const stasiun = (id) => p.eval(`(()=>{const b=griya.city.sim.state.buildings.get(${id});return [b.x+b.w/2,b.z+b.d/2,b.rot]})()`);
  if (krl) {
    const s = await stasiun(krl.stasiun[0]);
    // dari belakang stasiun, sisi rel
    await look(s[0], s[1], 62, s[2] === 0 ? Math.PI + 0.5 : 0.5, 0.42); await sleep(1500);
    await p.until(`${L}.kereta.list.some(q=>q.k.stasiun===${krl.stasiun[0]})`, 120000, 'kereta berhenti di stasiun');
    await sleep(700); await p.shot('docs/qa/rel-1-stasiun.jpg');
  }
  if (krl?.lintasan.length) {
    const c = krl.lintasan[0], x = c % 80 + 0.5, z = Math.floor(c / 80) + 0.5;
    await look(x, z, 48, 0.75, 0.4); await sleep(800);
    await p.until(`${L}.closed(${c})&&${L}.kereta.list.some(q=>q.k.badan.some(b=>Math.hypot(b.x-${x * 16},b.z-${z * 16})<16))`, 120000, 'kereta melintas');
    await p.shot('docs/qa/rel-2-perlintasan.jpg');
    // selama satu menit: tidak ada kendaraan di atas rel saat kereta lewat
    const tabrak = await p.eval(`(async()=>{const T=${L},c=new Set(T.kereta.rel.jalur.flatMap(j=>[...j.lintasan.keys()]));let n=0,lewat=0,contoh=null;const t0=performance.now();while(performance.now()-t0<25000){await new Promise(requestAnimationFrame);for(const q of T.kereta.list)for(const b of q.k.badan){for(const v of T.lalin.list){if(!c.has(v.cell))continue;const dx=v.x-b.x,dz=v.z-b.z,s=Math.sin(b.h),k=Math.cos(b.h),u=Math.abs(dx*s+dz*k),w=Math.abs(dx*k-dz*s);if(u<10.2+v.lebar/2-.3&&w<1.5+v.len/2-.3){n++;contoh??={jenis:v.jenis,u,w}}}lewat++}}return {n,lewat,contoh}})()`);
    r.check('tidak ada kendaraan tertabrak kereta', tabrak.n === 0 && tabrak.lewat > 0, tabrak);
  }
  if (mrt) { const s = await stasiun(mrt.stasiun[0]); await look(s[0] + 3, s[1], 100, s[2] === 0 ? 0.6 : Math.PI + 0.6, 0.62); await p.until(`${L}.kereta.list.some(q=>q.jalur.line.kind===2&&q.k.stasiun===${mrt.stasiun[0]})`, 120000, 'MRT berhenti').catch(() => {}); await sleep(600); await p.shot('docs/qa/rel-3-mrt.jpg'); }

  // bus di halte
  const tengah = peta.halte.map((c) => [c % 80 + 0.5, Math.floor(c / 80) + 0.5, c]).sort((u, v) => Math.hypot(u[0] - 40, u[1] - 40) - Math.hypot(v[0] - 40, v[1] - 40))[3];
  await look(tengah[0], tengah[1], 90); await p.eval('griya.sim.setSpeed(2)');
  await p.until(`${L}.lalin.list.some(v=>v.tag==='bus'&&v.sisaHalte>0)`, 90000, 'bus berhenti di halte');
  const bus = await p.eval(`(()=>{const v=${L}.lalin.list.find(v=>v.tag==='bus'&&v.sisaHalte>0);griya.sim.setSpeed(1);return {x:v.x/16,z:v.z/16,jenis:v.jenis}})()`);
  await look(bus.x, bus.z, 26, 0.9, 0.35); await sleep(900); await p.shot('docs/qa/rel-4-halte.jpg');
  r.check('bus berhenti di halte', true, bus);
  // biarkan jam sibuk berjalan dan hitung yang naik dan turun
  await look(tengah[0], tengah[1], 230); await p.eval('griya.sim.setSpeed(2)');
  const t0 = Date.now(), jam0 = await p.eval(`${L}.kereta.waktu`); let n, tampil = 0;
  do { await sleep(3000); n = await p.eval(`${L}.pengatur.hitung`); if (await p.eval(`griya.sim.state.minutes%1440>1140`)) await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+1440+400})()`); tampil = (await p.eval(`${L}.kereta.waktu`)) - jam0; } while (tampil < 200 && Date.now() - t0 < 150000 && !(n.naikBus > 0 && n.naikKereta > 0));   // detik permainan: laptop panas berjalan lebih lambat
  // turunnya diuji panjang di tests/city-rail.test.ts; di sini cukup terlihat berjalan pada game sungguhan
  r.check('warga naik bus', n.naikBus > 0, n);
  r.check('warga naik kereta', n.naikKereta > 0, n);

  // malam
  if (krl) { await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+1170;griya.sim.setSpeed(1)})()`); const s = await stasiun(krl.stasiun[1]); await look(s[0], s[1], 95, s[2] === 0 ? Math.PI + 0.5 : 0.5, 0.42); await sleep(5000); await p.shot('docs/qa/rel-5-malam.jpg'); }

  // alat lewat tetikus di lahan yang diratakan
  await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+600})()`);
  await p.key('6', { code: 'Digit6' }); await sleep(900);
  r.check('laci Transportasi memuat rel dan halte', (await p.eval(`document.querySelectorAll('.cd-lines .tile').length`)) === 3);
  await p.eval(`document.querySelector('[data-k="lkrl"]').click()`); await sleep(500);
  await p.shot('docs/qa/rel-6-alat.jpg');
  const spot = await p.eval(`(()=>{const s=griya.city.sim.state;for(let z=4;z<76;z++)for(let x=4;x<70;x++){const c=griya.city.sim.check({t:'rail',kind:1,path:[[x,z],[x+5,z]]},griya.city.me);if(c.ok&&!s.grid.rail[z*80+x])return [x,z]}return null})()`);
  if (spot) {
    await look(spot[0] + 2, spot[1], 120, 0.4, 0.8); await sleep(1200);
    const sum = () => p.eval(`griya.city.sim.state.grid.rail.reduce((n,v)=>n+(v&1),0)`), s0 = await sum();
    await p.drag(await at(spot[0], spot[1]), await at(spot[0] + 5, spot[1])); await sleep(500);
    r.check('rel dibuat dengan seret tetikus', (await sum()) === s0 + 6, [spot, s0, await sum()]);
  } else r.check('ada lahan untuk uji rel', false);
  await p.eval(`document.querySelector('[data-k="lhalte"]').click()`);
  r.check('alat halte aktif', (await p.eval('griya.city.tool.id')) === 'halte');
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/rel-gagal.jpg').catch(() => {}); }
r.done(p);
await p.close();
