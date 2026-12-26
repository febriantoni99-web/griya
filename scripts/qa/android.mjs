// QA aplikasi Android lewat adb: pasang APK uji (debug), putuskan internet, mainkan lewat DevTools WebView, simpan, tutup, buka lagi.
// Gambar diperiksa isinya, bukan hanya "tidak mogok": dunia 3D harus benar-benar tergambar.
//   node scripts/qa/android.mjs <griya-debug.apk>        hasil di bukti/
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { diagnosis } from './android-gambar.mjs';

const apk = process.argv[2], P = 'id.griya.game', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8 }), sh = (c) => adb('shell', c).toString().trim();
mkdirSync('bukti', { recursive: true });
let ok = 0, all = 0;
const check = (n, v, d) => { all++; if (v) ok++; console.log(v ? 'LULUS' : 'GAGAL', '', n, d === undefined ? '' : JSON.stringify(d)); };
const foto = (n) => writeFileSync(`bukti/${n}.png`, adb('exec-out', 'screencap', '-p'));
const errors = [], logs = [];

async function sambung() {
  sh(`am start -W -n ${P}/.MainActivity`);
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await sleep(1500);
    try { const pid = sh(`pidof ${P}`); adb('forward', 'tcp:9444', `localabstract:webview_devtools_remote_${pid}`); page = (await (await fetch('http://127.0.0.1:9444/json')).json()).find((t) => t.type === 'page'); } catch { /* belum siap */ }
  }
  if (!page) throw new Error('WebView tidak bisa dihubungi');
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let id = 0;
  await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled') { const t = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 3000); (m.params.type === 'error' ? errors : logs).push(t); }
  };
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; wait.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Runtime.enable');
  const ev = async (e) => { const r = (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const until = async (e, ms, w) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev(e).catch(() => false)) return; await sleep(1000); } throw new Error(`Batas waktu: ${w}`); };
  await until('!!window.griya&&[...document.querySelectorAll(".mi")].some(e=>e.checkVisibility({visibilityProperty:true}))', 240000, 'menu utama');
  return { ev, until, tutup: () => ws.close(), klik: (t) => ev(`[...document.querySelectorAll('.mi')].find(e=>e.checkVisibility()&&e.textContent.trim().startsWith(${JSON.stringify(t)})).click()`) };
}
/** ragam warna gambar yang dibuat mesin sendiri: layar kosong hanya punya segelintir warna */
const ragam = (p) => p.ev(`(async()=>{const i=new Image();i.src=griya.engine.screenshot(160,90);await i.decode();const c=document.createElement('canvas');c.width=160;c.height=90;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,160,90).data,s=new Set();for(let k=0;k<d.length;k+=4)s.add((d[k]>>4)*256+(d[k+1]>>4)*16+(d[k+2]>>4));return s.size})()`);
try {
  adb('install', '-r', apk); check('APK terpasang', true);
  sh('settings put secure immersive_mode_confirmations confirmed');         // petunjuk layar penuh bawaan Android
  sh('settings put global hide_error_dialogs 1');                           // kotak galat milik emulator, bukan aplikasi ini
  sh('svc wifi disable'); sh('svc data disable'); await sleep(3000);
  if (process.env.DIAGNOSIS === 'true') { await diagnosis({ sambung, sh, sleep, foto, tulis: (n, t) => writeFileSync(`bukti/${n}`, t) }); throw new Error('diagnosis selesai'); }
  let p = await sambung();
  check('menu utama terbuka', true, await p.ev(`({ua:navigator.userAgent.match(/Android[^;]*|Chrome\\/\\d+/g),layar:[innerWidth,innerHeight,devicePixelRatio],sentuh:document.querySelector('.gr').classList.contains('touch'),huruf:getComputedStyle(document.documentElement).fontSize,gpu:griya.engine.gpu,mutu:griya.engine.quality,online:navigator.onLine})`));
  check('antarmuka sentuh dipakai', await p.ev(`document.querySelector('.gr').classList.contains('touch')`));
  check('menu utama muat di layar', await p.ev(`[...document.querySelectorAll('.mi,.logo')].filter(e=>e.checkVisibility()).every(e=>{const b=e.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight})`));
  foto('1-menu');
  await p.klik('Rumah demo'); await p.until('!document.querySelector(".screen:not([hidden])")', 300000, 'rumah demo terbuka'); await sleep(30000);
  foto('2-hidup');
  let w = await ragam(p); check('rumah 3D tergambar', w > 200, { warna: w, stat: await p.ev('griya.engine.stats()') });
  await p.ev(`griya.setMode('city')`); await sleep(45000); foto('3-kota');
  w = await ragam(p); check('kota 3D tergambar', w > 150, { warna: w });
  await p.ev(`griya.engine.setQuality('medium')`); await sleep(40000); foto('4-kota-medium');
  w = await ragam(p); check('mutu Medium juga tergambar', w > 150, { warna: w, stat: await p.ev('griya.engine.stats()') });
  await p.ev(`griya.engine.setQuality('low')`);
  await p.ev(`(async()=>{griya.sim.setSpeed(0);await griya.save('Uji Android')})()`); check('permainan tersimpan', true);
  writeFileSync('bukti/memori.txt', sh(`dumpsys meminfo ${P} | grep -E "TOTAL|Graphics" || true`));
  p.tutup(); await sleep(1500); sh(`am force-stop ${P}`); await sleep(2000);
  p = await sambung();
  check('simpanan masih ada setelah aplikasi ditutup', (await p.ev(`griya.listSaves().then(l=>l.map(s=>s.name))`)).includes('Uji Android'));
  foto('5-buka-lagi'); p.tutup();
} catch (e) { check('skenario selesai', false, e.message); foto('gagal'); }
writeFileSync('bukti/konsol.txt', `GALAT\n${errors.join('\n---\n')}\n\nCATATAN\n${logs.join('\n')}`);
check('tanpa galat', errors.length === 0, errors.slice(0, 4).map((e) => e.slice(0, 700)));
writeFileSync('bukti/logcat.txt', adb('logcat', '-d'));
console.log(`Aplikasi Android: ${ok}/${all} lulus`);
process.exit(ok === all ? 0 : 1);
