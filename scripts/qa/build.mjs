// QA Mode Bangun dengan input mouse asli: pilih, pindah, undo, dinding, simpan/muat.
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Mode Bangun'), p = await start('rumah_awal', { quality: 'medium', width: 1600, height: 900 });
try {
  const mem = await p.eval(`(()=>{const c=document.createElement('canvas').getContext('webgl2'),e=c.getExtension('WEBGL_debug_renderer_info');return c.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`);
  console.log('GPU:', mem);
  await p.shot('docs/qa/bangun-0-hidup.jpg');
  await p.eval(`griya.setMode('build')`);
  await sleep(1500);

  const sofa = await p.eval(`(()=>{const s=griya.store,i=s.all('items').find(i=>i.asset==='sofa_minimalis_2');return {id:i.id,pos:i.pos,y:s.get('levels',i.level).elevation}})()`);
  const pos = () => p.eval(`griya.store.get('items','${sofa.id}').pos`);
  const a = await p.project(sofa.pos[0], sofa.y + 0.4, sofa.pos[2]), b = await p.project(sofa.pos[0] + 0.3, sofa.y + 0.4, sofa.pos[2] + 0.3);
  await p.click(...a);
  r.check('klik memilih sofa', await p.eval(`griya.build.selection[0]?.id==='${sofa.id}'`), await p.eval(`griya.build.selection`));
  await p.shot('docs/qa/bangun-1-pilih.jpg');
  await p.drag(a, b);
  const moved = await pos();
  r.check('tarik memindahkan sofa', Math.hypot(moved[0] - sofa.pos[0], moved[2] - sofa.pos[2]) > 0.05, moved);
  await p.key('z', { modifiers: 2 });
  r.check('Ctrl+Z mengembalikan posisi', JSON.stringify(await pos()) === JSON.stringify(sofa.pos), await pos());

  const walls = await p.eval(`griya.store.all('walls').length`), money = await p.eval(`griya.sim.state.money`);
  await p.eval(`griya.build.select([]);griya.build.setTool('wall')`);
  const w0 = await p.project(1, 0.3, 13), w1 = await p.project(3, 0.3, 13);
  await p.click(...w0);
  await p.move(...w1); await sleep(200);
  await p.shot('docs/qa/bangun-2-dinding.jpg');
  await p.click(...w1);
  await p.key('Escape');
  const w = await p.eval(`griya.store.all('walls').at(-1)`);
  r.check('dinding baru tergambar', (await p.eval(`griya.store.all('walls').length`)) === walls + 1, { a: w.a, b: w.b });
  r.check('biaya dinding ditagih', (await p.eval(`griya.sim.state.money`)) < money);
  await p.key('z', { modifiers: 2 });
  r.check('undo dinding mengembalikan uang', (await p.eval(`griya.store.all('walls').length`)) === walls && (await p.eval(`griya.sim.state.money`)) === money);

  const before = await p.eval(`JSON.stringify(griya.store.serialize())`);
  const id = await p.eval(`griya.save('QA')`);
  await p.eval(`griya.store.transact('x',tx=>tx.remove('items','${sofa.id}'))`);
  await p.eval(`griya.load('${id}')`);
  r.check('simpan dan muat IndexedDB identik', (await p.eval(`JSON.stringify(griya.store.serialize())`)) === before);
  await p.eval(`griya.setMode('build')`);
  const svg = await p.eval(`griya.planSvg()`);
  r.check('denah SVG dibuat', svg.startsWith('<svg') && svg.length > 5000, `${svg.length} karakter`);
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
