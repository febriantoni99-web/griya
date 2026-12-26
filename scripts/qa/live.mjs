// QA Mode Hidup: karakter bergerak dan memakai benda, waktu, cuaca, malam, walkthrough. Argumen: id template.
import { reporter, sleep, start } from './browser.mjs';

const id = process.argv[2] ?? 'rumah_awal';
const r = reporter(`Mode Hidup ${id}`), p = await start(id, { quality: 'medium', width: 1600, height: 900 });
const chars = () => p.eval(`Object.values(griya.sim.state.characters).map(c=>({name:c.name,mode:c.mode,level:c.level,pos:c.pos,act:c.current?.action??null,needs:c.needs}))`);
try {
  const first = await chars();
  r.check('dua penghuni', first.length === 2, first.map((c) => c.name));
  await p.eval(`griya.sim.setSpeed(2)`);
  const seen = new Set(), used = new Set(), blocked = [];
  let shotUse = false;
  for (let i = 0; i < 80; i++) {
    await sleep(500);
    for (const c of await chars()) {
      if (c.act) seen.add(c.act);
      if (c.mode === 'use' && c.act) { used.add(c.act); if (!shotUse) { shotUse = true; await p.shot(`docs/qa/hidup-${id}-1-aksi.jpg`); } }
      if (c.pos.some((v) => !Number.isFinite(v))) blocked.push(c.name);
    }
  }
  const last = await chars();
  r.check('karakter berpindah tempat', last.some((c, i) => Math.hypot(c.pos[0] - first[i].pos[0], c.pos[2] - first[i].pos[2]) > 1));
  r.check('masuk ke dalam rumah', last.some((c) => c.level) || used.size > 0, last.map((c) => [c.name, c.mode, c.level, c.act]));
  r.check('memakai benda sesuai jenisnya', used.size >= 2, [...used]);
  r.check('posisi selalu valid', blocked.length === 0);
  const clock = await p.eval(`griya.sim.state.minutes`);
  r.check('waktu berjalan', clock > 365, `menit ${clock.toFixed(0)}`);
  await p.eval(`griya.sim.setSpeed(0)`);
  for (const [name, hour, weather, k] of [['siang', 12, 'cerah', 0], ['senja', 17.6, 'berawan', 0.5], ['malam', 20.5, 'cerah', 0], ['hujan', 15, 'hujan', 0.8]]) {
    await p.eval(`(()=>{const s=griya.sim.state;s.minutes=Math.floor(s.minutes/1440)*1440+${hour * 60};s.weather={...s.weather,kind:'${weather}',intensity:${k},until:s.minutes+600}})()`);
    await sleep(2500);
    await p.shot(`docs/qa/hidup-${id}-${name}.jpg`);
  }
  // rumah utuh dari depan
  await p.eval(`(()=>{const g=griya,l=g.store.doc.lot;g.view.setActiveLevel(null,false);g.view.setRoofVisible(true);g.view.setWallView('full');g.sim.state.weather.kind='cerah';g.sim.state.minutes=Math.floor(g.sim.state.minutes/1440)*1440+540;g.engine.focus([l.width/2,1.5,l.depth*0.6],Math.max(l.width,l.depth)*1.3)})()`);
  await sleep(2500);
  await p.shot(`docs/qa/hidup-${id}-utuh.jpg`);
  await p.eval(`griya.engine.setCameraMode('walk')`);
  await sleep(1500);
  await p.shot(`docs/qa/hidup-${id}-jalan.jpg`);
  r.check('kamera jalan aktif', (await p.eval(`griya.engine.cameraMode`)) === 'walk');
  const eye = () => p.eval(`griya.engine.camera.position.toArray()`);
  const floors = await p.eval(`[0,...griya.store.all('levels').map(l=>l.elevation)]`), e0 = await eye();
  r.check('mata setinggi orang di atas lantai', floors.some((f) => Math.abs(e0[1] - f - 1.55) < 0.12), e0);
  let far = 0;
  for (const k of ['w', 'd', 's', 'a']) { await p.key(k, { hold: 700 }); const e = await eye(); far = Math.max(far, Math.hypot(e[0] - e0[0], e[2] - e0[2])); }
  r.check('WASD menggerakkan pejalan', far > 0.3, `${far.toFixed(2)} m`);
} catch (e) { r.check('skenario selesai', false, e.stack); }
if (p.logs.length) console.log('Peringatan:', [...new Set(p.logs)].slice(0, 8));
r.done(p);
await p.close();
