// QA versi web tanpa internet: simpan seluruh game lewat Pengaturan, putuskan jaringan, muat ulang, lalu buka kota contoh.
//   node scripts/qa/luring.mjs                                   build di dist/, disajikan server sementara yang lalu dimatikan
//   $env:GRIYA_URL = '<alamat>'; node scripts/qa/luring.mjs --terbit   hanya memeriksa halaman yang sudah terbit
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize } from 'node:path';
import { open, reporter, sleep } from './browser.mjs';

const JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
const server = createServer((q, a) => { const f = normalize(`dist/${decodeURIComponent(new URL(q.url, 'http://x').pathname)}`).replace(/[\\/]$/, '/index.html'); if (!f.startsWith('dist') || !existsSync(f) || !statSync(f).isFile()) { a.writeHead(404).end(); return; } a.writeHead(200, { 'content-type': JENIS[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(a); });

const terbit = process.argv.includes('--terbit'), url = terbit ? process.env.GRIYA_URL : 'http://localhost:4199/', r = reporter(terbit ? 'Versi web terbit' : 'Main tanpa internet'), p = (await (terbit ? 0 : new Promise((ok) => server.listen(4199, '127.0.0.1', ok))), await open(url, { width: 1280, height: 720 }));
const menu = () => p.until('!!window.griya&&!!document.querySelector(".mi")?.checkVisibility({visibilityProperty:true})', 120000, 'menu utama');
const pilih = (teks) => p.eval(`[...document.querySelectorAll('.mi,button')].find(e=>e.checkVisibility()&&e.textContent.trim().startsWith(${JSON.stringify(teks)})).click()`);
try {
  const t0 = Date.now(); await menu(); r.check('menu utama terbuka', true, { url, detik: Math.round((Date.now() - t0) / 1000) });
  if (terbit) {
    await pilih('Rumah demo'); await sleep(1500);
    await p.shot('docs/qa/web-terbit.jpg');
    r.check('bisa dipasang sebagai aplikasi', await p.eval(`fetch('./manifest.webmanifest').then(r=>r.json()).then(m=>m.name==='Griya'&&m.icons.length===2)`));
    r.check('pekerja luring aktif', await p.eval(`navigator.serviceWorker.ready.then(r=>!!r.active)`));
  } else {
    await p.eval(`navigator.serviceWorker.ready.then(()=>new Promise(r=>{const c=()=>navigator.serviceWorker.controller?r(true):setTimeout(c,100);c()}))`);
    await pilih('Pengaturan'); await sleep(500); await pilih('Simpan untuk main tanpa internet');
    await p.until(`document.body.innerText.includes('Selesai. Griya sekarang')`, 240000, 'penyimpanan selesai');
    r.check('seluruh isi game tersimpan', true, { berkas: await p.eval(`caches.keys().then(async k=>(await (await caches.open(k.find(x=>x.startsWith('griya-')))).keys()).length)`), detik: Math.round((Date.now() - t0) / 1000) });
    server.closeAllConnections(); await new Promise((ok) => server.close(ok));
    r.check('server benar-benar mati', await p.eval(`fetch('./tidak-ada.txt?'+Date.now()).then(()=>false,()=>true)`));
    await p.send('Page.navigate', { url }); await sleep(1500); await menu(); r.check('game terbuka tanpa internet', true);
    await pilih('Kota contoh'); await sleep(900); await pilih('Kota Kecil');
    await p.until('!document.querySelector(".screen:not([hidden])")', 120000, 'kota terbuka'); await sleep(4000);
    r.check('kota contoh berjalan tanpa internet', (await p.eval('griya.city.sim.state.citizens.size')) > 300);
    await p.shot('docs/qa/web-luring.jpg');
  }
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/luring-gagal.jpg').catch(() => {}); }
r.done(p);
await p.close();
server.close(); process.exit();
