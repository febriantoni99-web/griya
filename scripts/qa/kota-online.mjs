// QA main bersama: dua browser sungguhan bermain di satu kota lewat server lokal. Jalankan `npm run build` dan `npm run server:build` lebih dulu.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reporter, sleep, start } from './browser.mjs';

const PORT = 18090, url = `http://127.0.0.1:${PORT}/`, data = mkdtempSync(join(tmpdir(), 'griya-ruang-'));
const server = spawn(process.execPath, ['dist-server/server.mjs'], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', DATA_DIR: data }, stdio: 'inherit' });
const r = reporter('Main bersama');
const S = 'griya.city.sim.state';
let a, b;
try {
  for (let i = 0; i < 50; i++) { if (await fetch(`${url}healthz`).then((q) => q.ok).catch(() => false)) break; await sleep(200); }
  a = await start('rumah_awal', { url, quality: 'low', width: 1280, height: 720 });
  const own = await a.eval(`griya.city.sim.hash()`);
  const room = await a.eval(`griya.city.net.create(location.origin.replace('http','ws')+'/ws','Bu Ratna')`);
  r.check('ruang dibuat', /^[A-Z0-9]{4,8}$/.test(room), room);
  b = await start('rumah_sempit', { url, quality: 'low', width: 1280, height: 720 });
  await b.eval(`griya.city.net.join(location.origin.replace('http','ws')+'/ws',${JSON.stringify(room)},'Pak Danu')`);
  await a.until(`griya.city.net.players.length===2`, 10000);
  r.check('dua pemain saling terlihat', (await b.eval(`griya.city.net.players.map(p=>p.name)`)).length === 2, await b.eval(`griya.city.net.players.map(p=>p.name)`));
  await a.eval(`griya.sim.setSpeed(3)`);
  await sleep(4000);
  const road = await a.eval(`(()=>{const s=${S};for(let z=30;z<52;z++)for(let x=20;x<60;x++){if(!s.grid.road[z*80+x])continue;for(const d of [-1,1]){const path=[1,2,3].map(k=>[x,z+d*k]),c=griya.city.sim.check({t:'road',kind:1,path},griya.city.me);if(c.ok&&c.cost>0){griya.city.do({t:'road',kind:1,path});return path}}}return null})()`);
  await sleep(1500);
  r.check('jalan buatan pemimpin sampai ke pemain lain', !!road && await b.eval(`${JSON.stringify(road)}.every(([x,z])=>${S}.grid.road[z*80+x]>0)`), road);
  const denied = await b.eval(`griya.city.do({t:'tax',zone:'rumah',value:20})`);
  r.check('bukan pemimpin tidak bisa mengubah pajak', !denied.ok, denied.reason);
  await b.eval(`griya.city.do({t:'career',id:griya.city.careers().find(c=>c.field==='kepolisian').id})`);
  await b.eval(`griya.city.net.say('Halo dari rumah sebelah')`);
  await a.until(`griya.city.net.chat.some(c=>c.text.includes('Halo'))&&Object.values(${S}.players).some(p=>p.name==='Pak Danu'&&p.career)`, 8000);
  r.check('obrolan dan karier pemain lain terlihat', true);
  // tanda periksa pada langkah yang sama
  await a.eval(`griya.sim.setSpeed(0)`);
  await sleep(2500);
  const [ha, hb, ta, tb] = [await a.eval(`griya.city.sim.hash()`), await b.eval(`griya.city.sim.hash()`), await a.eval(`${S}.tick`), await b.eval(`${S}.tick`)];
  r.check('kota kedua pemain identik', ha === hb && ta === tb && ta > 10, { ha, hb, ta, tb });
  await a.eval(`griya.setMode('city')`); await b.eval(`griya.setMode('city')`);
  await sleep(2500);
  await a.shot('docs/qa/online-a.jpg'); await b.shot('docs/qa/online-b.jpg');
  await a.eval(`griya.city.net.leave()`);
  await sleep(500);
  r.check('kota sendiri kembali setelah keluar', Math.abs((await a.eval(`${S}.citizens.size`))) > 0 && (await a.eval(`griya.city.net.status`)) === 'offline', own);
  await b.until(`griya.city.net.players.length===1`, 8000);
  r.check('pemain yang tersisa tetap bermain', (await b.eval(`griya.city.net.status`)) === 'online');
} catch (e) { r.check('skenario selesai', false, e.stack); }
if (b) { r.check('tanpa error konsol di pemain kedua', !b.errors.length, b.errors.slice(0, 3).join(' | ')); await b.close(); }
r.done(a);
if (a) await a.close();
server.kill();
await sleep(500);
rmSync(data, { recursive: true, force: true });
