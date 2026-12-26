// QA antarmuka Mode Kota pada game sungguhan: semua panel dan laci dibuka dengan data asli, tanpa error. GRIYA_URL memilih server; argumen 0..4 memilih era kota contoh.
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('UI Kota asli'), p = await start('rumah_awal', { quality: 'low', width: 1280, height: 720 });
const tap = async (sel, text) => {
  const at = await p.eval(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.checkVisibility({visibilityProperty:true})&&((e.getAttribute('aria-label')??'').startsWith(${JSON.stringify(text)})||e.textContent.trim().startsWith(${JSON.stringify(text)})));if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  if (!at) throw new Error(`Tidak ditemukan: ${sel} "${text}"`);
  await p.click(...at); await sleep(400);
};
try {
  await p.eval(`localStorage.setItem('griya-kota-panduan','1')`);
  await p.key('k'); await sleep(3500);
  r.check('K membuka Mode Kota', (await p.eval('griya.mode')) === 'city');
  await p.shot('docs/qa/kota-ui-asli-1.jpg');
  for (const n of ['Kota', 'Anggaran', 'Kebijakan', 'Proyek', 'Misi', 'Karier', 'Warga', 'Bersama', 'Kabar']) { await tap('.rail.right .rail-b', n); r.check(`panel ${n} terisi`, (await p.eval(`document.querySelector('.dock .panel-b').innerText.length`)) > 40); if (['Kota', 'Karier'].includes(n)) await p.shot(`docs/qa/kota-ui-asli-${n.toLowerCase()}.jpg`); }
  for (const [k, n] of [['2', 'zona'], ['3', 'layanan'], ['7', 'landmark'], ['8', 'wilayah']]) { await p.key(k, { code: `Digit${k}` }); await sleep(900); r.check(`laci ${n} terisi`, (await p.eval(`document.querySelector('.cd-b').innerText.length`)) > 20); await p.shot(`docs/qa/kota-ui-asli-laci-${n}.jpg`); }
  await p.key('Escape');   // wilayah: alat dilepas dan laci tertutup sekaligus
  const id = await p.eval(`[...griya.city.sim.state.buildings.values()].find(b=>b.families>0&&griya.city.model(b.model)?.category!=='asal')?.id`);
  await p.eval(`griya.city.select({building:${id}});griya.city.focus({building:${id}})`); await sleep(1500);
  await p.shot('docs/qa/kota-ui-asli-kartu.jpg');
  await tap('.ccard .folk-b', ''); await sleep(1500);
  r.check('warga dari kartu bisa diikuti', await p.eval(`document.querySelector('.ccard').innerText.includes('Berhenti mengikuti')`));
  await p.shot('docs/qa/kota-ui-asli-warga.jpg');
  const t = await p.eval(`(async()=>{let n=0,s=0;const u=performance.now();for(let i=0;i<60;i++){await new Promise(requestAnimationFrame);n++}s=performance.now()-u;return s/n})()`);
  r.check('bingkai tetap berjalan dengan kartu terbuka', t < 200, `${t.toFixed(1)} ms`);
  // kota contoh lewat menu utama
  await p.send('Page.navigate', { url: process.env.GRIYA_URL ?? 'http://localhost:5173/' }); await sleep(1500);
  await p.until('!!window.griya&&!!document.querySelector(".mi")?.checkVisibility({visibilityProperty:true})', 60000, 'menu utama');
  await tap('.mi', 'Kota contoh'); await p.shot('docs/qa/kota-ui-contoh-menu.jpg');
  const eras = ['Kampung', 'Desa', 'Kota Kecil', 'Kota Besar', 'Metropolitan'], want = Number(process.argv[2] ?? 2), t0 = Date.now();
  await tap('.mi', eras[want]);
  await p.until('!document.querySelector(".screen:not([hidden])")', 90000, 'kota contoh terbuka'); await sleep(2500);
  const c = await p.eval('(()=>{const s=griya.city.sim.state;return {mode:griya.mode,era:s.era,warga:s.stats.population,rumah:griya.store.all("items").length}})()');
  r.check('kota contoh terbuka di Mode Kota pada era yang benar', c.mode === 'city' && c.era === want && c.warga > 50 && c.rumah > 5, { ...c, detik: Math.round((Date.now() - t0) / 1000) });
  await p.shot('docs/qa/kota-ui-contoh.jpg');
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/kota-ui-asli-gagal.jpg').catch(() => {}); }
r.done(p);
await p.close();
