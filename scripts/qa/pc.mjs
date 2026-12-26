// QA aplikasi PC: berkas .exe dibuka, dimainkan, disimpan, ditutup, lalu dibuka lagi. Tidak boleh ada permintaan ke internet.
//   node scripts/qa/pc.mjs <Griya.exe>
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const exe = process.argv[2], data = mkdtempSync(join(tmpdir(), 'griya-pc-')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, all = 0;
const check = (n, v, d) => { all++; if (v) ok++; console.log(v ? 'LULUS' : 'GAGAL', '', n, d === undefined ? '' : JSON.stringify(d)); };
/** versi portabel membuka game sebagai proses anak, jadi seluruh pohon prosesnya ditutup */
const tutup = (proc) => { try { execFileSync('taskkill', ['/T', '/F', '/PID', String(proc.pid)], { stdio: 'ignore' }); } catch { /* sudah tertutup */ } };
async function run(port, fn) {
  const t0 = Date.now(), proc = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${data}`], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 300 && !page; i++) { await sleep(300); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page' && t.url.startsWith('griya:'))).catch(() => undefined); }
  if (!page) { tutup(proc); throw new Error('Jendela game tidak muncul'); }
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(), luar = [], errors = [];
  await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
  let id = 0;
  ws.onmessage = ({ data: d }) => { const m = JSON.parse(d); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); return; } if (m.method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(m.params.request.url)) luar.push(m.params.request.url); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; wait.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (e) => { const r = (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const until = async (e, ms, w) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev(e).catch(() => false)) return; await sleep(200); } throw new Error(`Batas waktu: ${w}`); };
  await send('Network.enable'); await send('Runtime.enable'); await send('Page.enable');
  await until('!!window.griya&&!!document.querySelector(".mi")?.checkVisibility()', 90000, 'menu utama');
  try { await fn({ ev, until, luar, errors, detik: (Date.now() - t0) / 1000, shot: async (f) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); mkdirSync('docs/qa', { recursive: true }); writeFileSync(f, Buffer.from(r.result.data, 'base64')); } }); }
  finally { ws.close(); tutup(proc); await sleep(2500); }
}
try {
    await run(9333, async (p) => {
    check('menu utama terbuka', true, { detik: Math.round(p.detik) });
    check('dijalankan sebagai aplikasi', await p.ev(`location.href`) === 'griya://game/index.html');
    const pilih = (teks) => p.ev(`[...document.querySelectorAll('.mi')].find(e=>e.checkVisibility()&&e.textContent.trim().startsWith(${JSON.stringify(teks)})).click()`);
    await pilih('Kota contoh'); await sleep(900); await pilih('Metropolitan');
    await p.until('!document.querySelector(".screen:not([hidden])")', 120000, 'kota contoh terbuka'); await sleep(5000);
    const g = await p.ev(`({mode:griya.mode,warga:griya.city.sim.state.citizens.size,gpu:griya.engine.gpu,kereta:griya.city.view.stats()})`);
    check('kota contoh dengan kereta berjalan', g.mode === 'city' && g.warga > 1000, g);
    const hash = await p.ev(`(async()=>{griya.sim.setSpeed(0);await griya.save('Uji PC');return griya.city.sim.hash()})()`);
    check('permainan tersimpan', Number.isInteger(hash));
    await sleep(800); check('tidak ada permintaan ke internet', p.luar.length === 0, p.luar.slice(0, 3)); check('tanpa error', p.errors.length === 0, p.errors.slice(0, 3));
  });
  await run(9334, async (p) => {
    const l = await p.ev(`griya.listSaves().then(l=>l.map(s=>({id:s.id,nama:s.name})))`), s = l.find((x) => x.nama === 'Uji PC');
    check('simpanan masih ada setelah aplikasi ditutup', !!s, l);
    // lewat tombol Lanjutkan di menu utama, seperti pemain
    await p.until('[...document.querySelectorAll(".mi")].some(e=>e.checkVisibility()&&e.textContent.trim().startsWith("Lanjut"))', 20000, 'tombol Lanjutkan');
    await p.ev(`[...document.querySelectorAll('.mi')].find(e=>e.textContent.trim().startsWith('Lanjut')).click()`);
    await p.until('!document.querySelector(".screen:not([hidden])")', 120000, 'layar memuat tertutup');
    check('Lanjutkan membuka kota yang sama', (await p.ev('griya.city.sim.state.name')) === 'Griya Asri' && (await p.ev('griya.city.sim.state.citizens.size')) > 1000);
    await p.ev(`griya.setMode('city')`); await sleep(6000);
    await p.shot('docs/qa/pc-aplikasi.jpg');
  });
} catch (e) { check('skenario selesai', false, e.message); }
console.log(`Aplikasi PC: ${ok}/${all} lulus`);
rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
process.exit(ok === all ? 0 : 1);
