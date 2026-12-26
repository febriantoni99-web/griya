// QA utilitas lewat alat aslinya: hapus semua jalur, pastikan peringatan muncul, pasang otomatis dengan Enter untuk keempat jenis.
import { reporter, sleep, start } from './browser.mjs';

const id = process.argv[2] ?? 'rumah_tingkat', r = reporter(`Utilitas ${id}`), p = await start(id, { width: 1600, height: 900, quality: 'low' });
const codes = () => p.eval(`griya.issues().map(i=>i.code).filter(c=>/^no-(power|water|drain)|overload/.test(c))`);
const runs = () => p.eval(`griya.store.all('utilities').length`);
try {
  await p.eval(`griya.sim.setSpeed(0);griya.setMode('build');griya.build.transact('Bongkar jalur',t=>{for(const u of griya.store.all('utilities'))t.remove('utilities',u.id)})`);
  await sleep(1100);
  const cut = await codes();
  r.check('tanpa jalur: listrik, air dan buangan diperingatkan', ['no-power', 'no-water', 'no-drain'].every((c) => cut.includes(c)), cut);
  for (const kind of ['listrik', 'air', 'drainase', 'sanitasi']) {
    await p.eval(`griya.build.setTool('utility',{utilityKind:'${kind}'});griya.view.setUtilitiesVisible(true)`);
    const n = await runs();
    await p.move(700, 450);
    await p.key('Enter');
    await sleep(250);
    r.check(`jalur otomatis ${kind}`, (await runs()) > n, `${(await runs()) - n} jalur`);
  }
  await sleep(1100);
  const left = await codes();
  r.check('semua benda tersambung', left.length === 0, left);
  await p.shot(`docs/qa/utilitas-${id}.jpg`);
  const full = await runs();
  await p.eval('griya.build.undo()');
  r.check('undo mencabut jalur terakhir', (await runs()) < full);
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
