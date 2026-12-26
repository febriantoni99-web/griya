// QA rumah contoh: validasi, foto tiap lantai, rumah utuh, jalan kaki per lantai, penghuni memakai tangga.
// Argumen: rumah_sempit | rumah_mezzanine | rumah_tingkat | rumah_awal
import { reporter, sleep, start } from './browser.mjs';

const id = process.argv[2] ?? 'rumah_sempit';
const r = reporter(`Rumah ${id}`), p = await start(id, { quality: 'medium', width: 1600, height: 900 });
try {
  const info = await p.eval(`(()=>{const s=griya.store;return {lot:s.doc.lot,levels:s.all('levels').map(l=>({id:l.id,name:l.name,elevation:l.elevation})).sort((a,b)=>a.elevation-b.elevation),items:s.all('items').length,stairs:s.all('stairs').length}})()`);
  console.log(JSON.stringify(info));
  await p.until(`Array.isArray(griya.issues)||typeof griya.issues==='function'`, 5000).catch(() => {});
  await sleep(1500);
  const issues = await p.eval(`(typeof griya.issues==='function'?griya.issues():griya.issues??[]).map(i=>[i.severity,i.message??i.text??i.code])`);
  r.check('validasi tanpa error', !issues.some((i) => i[0] === 'error'), issues.slice(0, 6));
  await p.eval(`griya.engine.setDynamicResolution(false);griya.sim.state.minutes=Math.floor(griya.sim.state.minutes/1440)*1440+600`);

  const { width: w, depth: d } = info.lot, fit = Math.max(w * 1.4, d) * 1.15;
  await p.eval(`(()=>{const g=griya;g.view.setActiveLevel(null,false);g.view.setRoofVisible(true);g.view.setWallView('full');g.engine.rig.setView([${w / 2},2,${d * 0.55}],${fit},0.7,0.55)})()`);
  await sleep(2500);
  await p.shot(`docs/qa/rumah-${id}-utuh.jpg`);
  for (const l of info.levels) {
    // lewat tombol lantai di layar, seperti pemain
    r.check(`tombol lantai ${l.name}`, await p.eval(`(()=>{const b=[...document.querySelectorAll('.lv')].find(b=>b.getAttribute('aria-label')===${JSON.stringify(l.name)});b?.click();return b?.textContent??''})()`));
    await p.eval(`(()=>{const g=griya;g.engine.rig.setView([${w / 2},${l.elevation + 0.8},${d * 0.5}],${fit * 0.92},0.6,0.95)})()`);
    await sleep(1300);
    await p.shot(`docs/qa/rumah-${id}-${l.id}.jpg`);
  }
  // jalan kaki: mulai di tengah lantai tertinggi yang punya ruang
  for (const l of [info.levels[0], info.levels.at(-1)]) {
    await p.eval(`(()=>{const g=griya;g.engine.setCameraMode('orbit');g.view.setActiveLevel(null,false);g.view.setWallView('full');g.view.setRoofVisible(true);g.engine.rig.setView([${w / 2},${l.elevation + 1},${d * 0.5}],8,0.6,0.6);g.engine.setCameraMode('walk')})()`);
    await sleep(1200);
    const y = await p.eval(`griya.engine.camera.position.y`);
    r.check(`jalan kaki di ${l.name}`, info.levels.some((k) => Math.abs(y - k.elevation - 1.55) < 0.2), y.toFixed(2));
    const on = info.levels.filter((k) => k.elevation <= y - 1.2).at(-1), shown = await p.eval(`document.querySelector('.lv[aria-pressed="true"]')?.getAttribute('aria-label')??''`);
    r.check(`penunjuk lantai mengikuti pejalan di ${l.name}`, shown === on?.name, shown);
    await p.shot(`docs/qa/rumah-${id}-jalan-${l.id}.jpg`);
  }
  await p.eval(`griya.engine.setCameraMode('orbit');griya.sim.setSpeed(3)`);
  const seen = new Set(), acts = new Set();
  for (let i = 0; i < 50; i++) {
    await sleep(500);
    for (const c of await p.eval(`Object.values(griya.sim.state.characters).map(c=>({level:c.level,act:c.mode==='use'?c.current?.action:null}))`)) { if (c.level) seen.add(c.level); if (c.act) acts.add(c.act); }
  }
  r.check('penghuni memakai benda', acts.size >= 2, [...acts]);
  if (info.stairs) r.check('penghuni berpindah lantai lewat tangga', seen.size >= 2, [...seen]);
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
