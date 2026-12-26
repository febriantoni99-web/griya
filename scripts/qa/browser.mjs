// Pengendali Edge headless lewat DevTools Protocol, tanpa dependensi. Memakai GPU berkinerja tinggi bila ada.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const EDGE = [process.env.EDGE_EXE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function open(url, { width = 1920, height = 1080 } = {}) {
  if (!EDGE) throw new Error('Edge/Chrome tidak ditemukan. Isi EDGE_EXE.');
  const profile = mkdtempSync(join(tmpdir(), 'griya-qa-'));
  const proc = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions',
    '--force_high_performance_gpu', '--hide-scrollbars', '--mute-audio', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(100);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let seq = 0;
  const wait = new Map(), errors = [], logs = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const p = wait.get(m.id); wait.delete(m.id); if (m.error) p.no(new Error(m.error.message)); else p.ok(m.result); return; }
    // "Tinggalkan halaman?" muncul bila ada perubahan belum disimpan dan menahan semua perintah sampai dijawab
    if (m.method === 'Page.javascriptDialogOpening') void send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (m.params.type === 'error') errors.push(text); else if (m.params.type === 'warning') logs.push(text);
    }
  };
  const send = (method, params = {}) => new Promise((ok, no) => { const id = ++seq; wait.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });

  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra });
  const page = {
    errors, logs, send,
    /** Ekspresi JS di halaman; promise ditunggu, hasil diserialisasi. */
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async until(expression, ms = 60000, what = expression) {
      const end = Date.now() + ms;
      while (Date.now() < end) { if (await page.eval(expression).catch(() => false)) return; await sleep(150); }
      throw new Error(`Batas waktu: ${what}`);
    },
    async move(x, y) { await mouse('mouseMoved', x, y); },
    async click(x, y, { button = 'left', modifiers = 0 } = {}) {
      await mouse('mouseMoved', x, y);
      await sleep(60);
      await mouse('mousePressed', x, y, { button, clickCount: 1, buttons: button === 'left' ? 1 : 2, modifiers });
      await sleep(40);
      await mouse('mouseReleased', x, y, { button, clickCount: 1, modifiers });
      await sleep(120);
    },
    async drag(from, to, { button = 'left', steps = 12 } = {}) {
      const buttons = button === 'left' ? 1 : 2;
      await mouse('mouseMoved', ...from);
      await sleep(60);
      await mouse('mousePressed', ...from, { button, clickCount: 1, buttons });
      for (let i = 1; i <= steps; i++) {
        await mouse('mouseMoved', from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps, { button, buttons });
        await sleep(25);
      }
      await mouse('mouseReleased', ...to, { button, clickCount: 1 });
      await sleep(150);
    },
    async key(key, { modifiers = 0, code = key.length === 1 ? `Key${key.toUpperCase()}` : key, hold = 30 } = {}) {
      const vk = { Enter: 13, Escape: 27, Delete: 46, ' ': 32 }[key] ?? key.toUpperCase().charCodeAt(0);
      const base = { key, code, modifiers, windowsVirtualKeyCode: vk };
      await send('Input.dispatchKeyEvent', { type: key.length === 1 && !modifiers ? 'keyDown' : 'rawKeyDown', ...base, ...(key.length === 1 && !modifiers ? { text: key } : {}) });
      await sleep(hold);
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      await sleep(60);
    },
    /** Titik layar dari koordinat dunia */
    project: (x, y, z) => page.eval(`(()=>{const g=griya,v=g.engine.camera.position.clone().set(${x},${y},${z}).project(g.engine.camera),r=g.engine.canvas.getBoundingClientRect();return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()`),
    async shot(path) {
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, Buffer.from(data, 'base64'));
    },
    async close() {
      await send('Browser.close').catch(() => proc.kill());
      for (let i = 0; i < 20; i++) { await sleep(150); try { rmSync(profile, { recursive: true, force: true }); return; } catch { /* berkas masih dipakai Edge */ } }
    },
  };
  return page;
}

/** Buka game dan mulai rumah contoh tanpa lewat menu. */
export async function start(template, { url = process.env.GRIYA_URL ?? 'http://localhost:5173/', quality, ...size } = {}) {
  const page = await open(url, size);
  try { await page.until('!!window.griya', 60000, 'game siap'); } catch (e) {
    const text = await page.eval(`document.body?.innerText.slice(0,300)`).catch(() => '(halaman tidak menjawab)');
    await page.close(); // jangan tinggalkan Edge yatim
    throw new Error(`${e.message}\nHalaman: ${text}\nError: ${page.errors.slice(0, 5).join('\n') || 'tidak ada'}`);
  }
  if (quality) await page.eval(`griya.engine.setQuality('${quality}')`);
  await page.eval(`(async()=>{const g=griya,t=g.templates().find(t=>t.id==='${template}'),lot=t?t.lot:g.lots().find(l=>l.id==='${template}');if(!lot)throw new Error('Rumah atau kavling ${template} tidak ada');await g.newGame({lot,template:t?.id,name:'Uji QA'});})()`);
  // Tutup layar menu seperti game: aria-modal mematikan papan ketik alat bangun, inert mematikan klik pada panel
  await page.eval(`document.querySelectorAll('.screen').forEach(e=>{e.hidden=true;e.removeAttribute('aria-modal')});document.querySelectorAll('[inert]').forEach(e=>{e.inert=false})`);
  return page;
}

export function reporter(name) {
  const rows = [];
  return {
    check(label, ok, detail = '') { rows.push({ label, ok: !!ok }); console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${label}${detail !== '' ? `  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); },
    done(page) {
      if (page) { this.check('tanpa error konsol', page.errors.length === 0, page.errors.slice(0, 5).join(' | ').slice(0, 900)); }
      const bad = rows.filter((r) => !r.ok).length;
      console.log(`${name}: ${rows.length - bad}/${rows.length} lulus`);
      process.exitCode = bad ? 1 : 0;
    },
  };
}
