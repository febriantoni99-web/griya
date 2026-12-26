// QA antarmuka dari menu utama: main baru, alat utilitas, simpan, muat ulang halaman, lanjutkan, ekspor/impor, blueprint, denah.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open, reporter, sleep } from './browser.mjs';

const url = process.env.GRIYA_URL ?? 'http://localhost:5173/', out = mkdtempSync(join(tmpdir(), 'griya-unduh-'));
const r = reporter('Antarmuka'), p = await open(url, { width: 1600, height: 900 });
/** Klik elemen lewat mouse sungguhan, dicari dari teks atau aria-label */
const tap = async (sel, text) => {
  const at = await p.eval(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.checkVisibility({visibilityProperty:true})&&(${JSON.stringify(text)}===''||(e.getAttribute('aria-label')??'').startsWith(${JSON.stringify(text)})||e.textContent.trim().startsWith(${JSON.stringify(text)})));if(!e)return null;e.scrollIntoView({block:'nearest'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  if (!at) throw new Error(`Tombol tidak ditemukan: ${sel} "${text}"`);
  await p.click(...at);
};
const file = async (re) => { for (let i = 0; i < 60; i++) { const f = readdirSync(out).find((n) => re.test(n) && !n.endsWith('.crdownload')); if (f) return join(out, f); await sleep(150); } return null; };
const doc = () => p.eval(`JSON.stringify(griya.store.serialize())`);
try {
  await p.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
  await p.until('!!window.griya&&!!document.querySelector(".mi")?.checkVisibility({visibilityProperty:true})', 60000, 'menu utama');
  await p.shot('docs/qa/ui-1-menu.jpg');
  await tap('.mi', 'Rumah demo');
  await p.until('griya.store.all("items").length>10&&!document.querySelector(".screen:not([hidden])")', 90000, 'rumah demo dimuat');
  r.check('Rumah demo terbuka dari menu', (await p.eval('griya.store.doc.name')) === 'Rumah Demo Griya');
  await p.send('Page.navigate', { url });
  await sleep(1500);
  await p.until('!!window.griya&&!!document.querySelector(".mi")?.checkVisibility({visibilityProperty:true})', 60000, 'menu utama lagi');
  await tap('.mi', 'Main baru');
  await p.until('document.querySelectorAll(".house").length>=4', 5000, 'pilihan rumah');
  await p.shot('docs/qa/ui-2-main-baru.jpg');
  await tap('.house', 'Rumah');
  await p.eval(`(()=>{const i=document.querySelector('#gr-name');i.focus();i.value='Rumah Uji'})()`);
  await tap('.btn', 'Mulai');
  await p.until('griya.store.all("items").length>10&&!document.querySelector(".screen:not([hidden])")', 90000, 'rumah dimuat');
  r.check('main baru lewat menu', (await p.eval('griya.store.doc.name')) === 'Rumah Uji');

  await p.key('b');
  r.check('tombol B masuk Mode Bangun', (await p.eval('griya.mode')) === 'build');
  await p.eval(`griya.engine.canvas.focus?.()`);
  await p.key('7', { code: 'Digit7' });
  await tap('.tile', 'Listrik');
  r.check('alat utilitas menampilkan dinding utuh', (await p.eval('griya.view.wallView')) === 'full');
  await sleep(600);
  await p.shot('docs/qa/ui-3-utilitas.jpg');
  await tap('.rail-b', 'Struktur');
  r.check('dinding kembali terpotong setelahnya', (await p.eval('griya.view.wallView')) === 'cutaway');
  await p.key('Escape'); await p.key('Escape');

  await p.key('s', { modifiers: 2 });
  await sleep(300);
  const asked = await p.eval(`!!document.querySelector('dialog[open]')`);
  if (asked) await tap('dialog[open] .btn', 'Simpan');
  await p.until(`griya.listSaves().then(s=>s.some(x=>x.name==='Rumah Uji'))`, 8000, 'simpanan tertulis');
  const before = await doc();
  r.check('Ctrl+S menyimpan', true);

  await p.eval('griya.exportSave()');
  await p.eval('griya.saveBlueprint()');
  await p.eval(`griya.exportPlan('svg')`);
  await p.eval(`griya.exportPlan('png')`);
  const save = await file(/\.griya\.json$/), bp = await file(/\.denah\.json$/), svg = await file(/\.svg$/), png = await file(/\.png$/);
  r.check('ekspor simpanan, blueprint, denah SVG dan PNG', save && bp && svg && png, readdirSync(out));
  const sig = png ? readFileSync(png) : Buffer.alloc(0);
  r.check('PNG denah sah dan cukup besar', sig.subarray(1, 4).toString() === 'PNG' && sig.readUInt32BE(16) >= 1000, png ? `${sig.readUInt32BE(16)} x ${sig.readUInt32BE(20)}` : '');

  await p.send('Page.navigate', { url });
  await sleep(1500);
  await p.until('!!window.griya&&[...document.querySelectorAll(".mi")].some(e=>e.textContent.startsWith("Lanjutkan")&&!e.disabled)', 60000, 'menu setelah muat ulang');
  await tap('.mi', 'Lanjutkan');
  await p.until('griya.store.all("items").length>10&&!document.querySelector(".screen:not([hidden])")', 90000, 'simpanan dimuat');
  r.check('Lanjutkan setelah muat ulang halaman: rumah identik', (await doc()) === before);

  const text = JSON.stringify(readFileSync(save, 'utf8'));
  await p.eval(`(async()=>{griya.store.transact('x',t=>{for(const i of griya.store.all('items').slice(0,5))t.remove('items',i.id)});await griya.importSave(new File([${text}],'a.json'))})()`);
  r.check('impor simpanan mengembalikan rumah', (await doc()) === before);
  const bad = await p.eval(`griya.importSave(new File(['{"format":"griya-save","schema":1}'],'b.json')).then(()=>'diterima',e=>e.message)`);
  r.check('berkas rusak ditolak, rumah utuh', bad !== 'diterima' && (await doc()) === before, bad);
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/ui-gagal.jpg').catch(() => {}); }
r.done(p);
await p.close();
if (existsSync(out)) rmSync(out, { recursive: true, force: true });
