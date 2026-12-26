// Membuat hasil contoh dari game sungguhan: save demo, blueprint dan denah berukuran tiap rumah contoh, lalu mengimpornya kembali.
// Keluaran: assets/saves/demo.griya.json, assets/saves/blueprint/<id>.denah.json, docs/denah/<id>_<lantai>.svg
import { mkdirSync, writeFileSync } from 'node:fs';
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Save demo'), p = await start('rumah_tingkat', { width: 1600, height: 900, quality: 'medium' });
const J = JSON.stringify;
try {
  mkdirSync('assets/saves/blueprint', { recursive: true }); mkdirSync('docs/denah', { recursive: true });
  // Unduhan ditangkap di halaman, jadi berkasnya persis seperti yang diterima pemain
  await p.eval(`(()=>{window.__f=null;const o=URL.createObjectURL;URL.createObjectURL=(b)=>{window.__f=b;return o.call(URL,b)};HTMLAnchorElement.prototype.click=function(){}})()`);
  const grab = async (call) => p.eval(`(async()=>{window.__f=null;await griya.${call};return window.__f.text()})()`);

  await p.eval(`griya.store.transact('Nama rumah',t=>{});griya.sim.setSpeed(3)`);
  const from = await p.eval('griya.sim.state.minutes');
  await sleep(35000); // biarkan keluarga benar-benar hidup di rumah ini
  await p.eval('griya.sim.setSpeed(1)');
  r.check('waktu demo berjalan', (await p.eval('griya.sim.state.minutes')) - from > 60, `${Math.round((await p.eval('griya.sim.state.minutes')) - from)} menit game`);
  const save = JSON.parse(await grab('exportSave()'));
  save.name = save.house.name = 'Rumah Demo Griya'; save.id = 'demo';
  const text = J(save);
  writeFileSync('assets/saves/demo.griya.json', text);
  await p.eval(`griya.importSave(new File([${J(text)}],'demo.json'))`);
  const back = await p.eval(`({n:griya.store.doc.name,i:griya.store.all('items').length,c:Object.keys(griya.sim.state.characters).length,m:griya.sim.state.minutes})`);
  r.check('save demo terbuka kembali', back.n === 'Rumah Demo Griya' && back.i === Object.keys(save.house.items).length && back.c >= 2, back);

  for (const id of ['rumah_awal', 'rumah_sempit', 'rumah_mezzanine', 'rumah_tingkat']) {
    await p.eval(`(async()=>{const t=griya.templates().find(t=>t.id==='${id}');await griya.newGame({lot:t.lot,template:'${id}'})})()`);
    const bp = await grab('saveBlueprint()'), levels = await p.eval(`griya.store.all('levels').map(l=>l.id)`);
    writeFileSync(`assets/saves/blueprint/${id}.denah.json`, bp);
    for (const l of levels) writeFileSync(`docs/denah/${id}_${l}.svg`, await p.eval(`griya.planSvg('${l}')`));
    const err = await p.eval(`(async()=>{griya.sim.state.money=9e9;const n=griya.store.all('walls').length;try{await griya.importBlueprint(new File([${J(bp)}],'b.json'))}catch(e){return e.message}return griya.store.all('walls').length===n?'':'jumlah dinding berubah'})()`);
    r.check(`blueprint dan denah ${id}`, err === '', err || `${levels.length} lantai`);
  }
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
