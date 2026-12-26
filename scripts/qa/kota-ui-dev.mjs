// QA antarmuka Mode Kota dengan data tiruan (dev/kota-ui.html). Jalankan vite di port 5176 lebih dulu:
//   node node_modules/vite/bin/vite.js --port 5176 --strictPort
//   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 node scripts/qa/kota-ui-dev.mjs <bagian>
// Bagian (masing-masing sekitar satu menit): laci, panel, isian, kartu, momen, daring, mode, menu, ukuran. Tanpa bagian: semuanya.
import { open, reporter, sleep } from './browser.mjs';

const BASE = process.env.GRIYA_UI ?? 'http://localhost:5176/dev/kota-ui.html', only = process.argv[2], OUT = 'docs/qa/kota-ui';
const r = reporter('UI Mode Kota');
let p;
const go = async (query, width = 1280, height = 720) => {
  if (p) { r.check(`tanpa error (${query})`, !p.errors.length, p.errors.slice(0, 4).join(' | ').slice(0, 700)); await p.close(); }
  p = await open(`${BASE}?${query}`, { width, height });
  await p.until('!!window.t?.siap', 60000, 'halaman uji siap');
  await sleep(1200); await p.eval('t.ui.update(.15);t.ui.update(.15)'); await sleep(200);
};
const tap = async (sel, text = '') => {
  const at = await p.eval(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.checkVisibility({visibilityProperty:true})&&(${JSON.stringify(text)}===''||(e.getAttribute('aria-label')??'').startsWith(${JSON.stringify(text)})||e.textContent.trim().startsWith(${JSON.stringify(text)})));if(!e)return null;e.scrollIntoView({block:'nearest'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  if (!at) throw new Error(`Tidak ditemukan: ${sel} "${text}"`);
  await p.click(...at); await sleep(350);
};
const key = async (k, o) => { await p.key(k, o); await sleep(350); };
const shot = (n) => p.shot(`${OUT}-${n}.jpg`);
/** Panel HUD yang saling menutupi, dan teks yang terpotong keluar bilah atas. */
const overlap = () => p.eval(`(()=>{const v=s=>[...document.querySelectorAll(s)].filter(e=>e.checkVisibility({visibilityProperty:true})),els=v('.rail,.drawer,.dock,.hud,.map,.guide,.topbar,.bottombar');const bad=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i].getBoundingClientRect(),b=els[j].getBoundingClientRect(),w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>1.5&&h>1.5)bad.push(els[i].className+' x '+els[j].className+' '+Math.round(w)+'x'+Math.round(h))}
  const t=document.querySelector('.topbar'),k=[...t.children].filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());for(let i=1;i<k.length;i++)if(k[i].left<k[i-1].right-1)bad.push('bilah atas '+i);if(t.scrollWidth>t.clientWidth+1)bad.push('bilah atas meluap '+(t.scrollWidth-t.clientWidth));return bad})()`);
const tidy = async (n) => { const b = await overlap(); r.check(`tidak bertumpuk: ${n}`, !b.length, b); };
const part = async (name, fn) => { if (only && !name.startsWith(only)) return; try { await fn(); } catch (e) { r.check(name, false, e.message); await shot(`gagal-${name}`).catch(() => {}); } };

const PANELS = ['Kota', 'Anggaran', 'Kebijakan', 'Proyek', 'Misi', 'Karier', 'Warga', 'Bersama', 'Kabar'];
await part('laci', async () => {
  await go('tenang');
  await shot('awal'); await tidy('awal');
  for (const [k, n] of [['1', 'jalan'], ['2', 'zona'], ['3', 'layanan'], ['4', 'utilitas'], ['5', 'taman'], ['6', 'transportasi'], ['7', 'landmark'], ['8', 'wilayah'], ['l', 'lapisan']]) { await key(k, { code: /\d/.test(k) ? `Digit${k}` : undefined }); r.check(`tombol ${k} membuka ${n}`, await p.eval(`!!document.querySelector('.cdrawer')?.checkVisibility()`)); await shot(`laci-${n}`); }
  await tap('.tile', 'Polusi'); await shot('lapisan-aktif'); await tidy('lapisan');
  await key('3', { code: 'Digit3' }); await tap('.mcard:not(:disabled)');
  r.check('kartu memilih alat bangun', (await p.eval('t.city.tool.id')) === 'bangun');
  await key('r'); r.check('R memutar', (await p.eval('t.city.tool.rot')) === 1);
  await shot('bangun');
  await key('Escape'); r.check('Esc melepas alat', (await p.eval('t.city.tool.id')) === 'pilih');
  await key('Escape'); r.check('Esc kedua menutup laci', await p.eval(`!document.querySelector('.cdrawer').checkVisibility()`));
});
await part('panel', async () => {
  await go('tenang');
  for (const n of PANELS) { await tap('.rail.right .rail-b', n); await shot(`panel-${n.toLowerCase()}`); await tidy(n); await p.eval(`(()=>{const b=document.querySelector('.dock .panel-b');b.scrollTop=b.clientHeight*.9})()`); await sleep(200); await shot(`panel-${n.toLowerCase()}-2`); }
});
await part('isian', async () => {
  await go('tenang');
  await tap('.rail.right .rail-b', 'Karier'); await tap('.btn', 'Ganti pekerjaan'); await shot('kerja');
  await p.eval(`(()=>{const i=document.querySelector('.jobs input[type=search]');i.value='dokter';i.dispatchEvent(new Event('input'))})()`); await sleep(200); await shot('kerja-cari');
  await tap('.jobs footer .btn', 'Buat pekerjaan sendiri'); await p.eval(`document.querySelector('#jd-n').value='Pembuat Layang-layang'`); await shot('kerja-buat');
  await tap('.jd-form .btn', 'Buat pekerjaan'); r.check('pekerjaan buatan langsung dipakai', await p.eval(`t.city.player.career.startsWith('khusus_')&&!document.querySelector('dialog[open]')`));
  await tap('.rail.right .rail-b', 'Warga'); await tap('.folk-b'); await shot('warga-rinci');
  await tap('.seg button', 'Semua warga'); await shot('warga-semua');
  await tap('.rail.right .rail-b', 'Bersama'); await tap('.btn', 'Buat ruang'); await shot('bersama-gagal'); r.check('kegagalan server dijelaskan', await p.eval(`document.querySelector('.form-bad').textContent.length>5`));
  // penggeser pajak lewat papan ketik
  await tap('.rail.right .rail-b', 'Anggaran'); await p.eval(`document.querySelector('.sl input').focus()`); await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(300);
  r.check('panah menggeser pajak', (await p.eval('t.city.sim.state.taxes.rumah')) === 10);
});
await part('kartu', async () => {
  await go('tenang');
  const sel = async (js, n) => { await p.eval(`(()=>{const l=[...t.city.sim.state.buildings.values()],b=${js};t.city.select({building:b.id});t.city.focus({building:b.id})})()`); await sleep(500); await shot(`kartu-${n}`); await tidy(`kartu ${n}`); };
  await sel(`l.find(b=>b.zone==='rumah'&&b.progress<1)`, 'dibangun'); await sel(`l.find(b=>b.zone==='apartemen'&&b.progress===1)??l.find(b=>b.families>2)`, 'hunian');
  await sel(`l.find(b=>b.owner==='p1')`, 'milikku'); await sel(`l.find(b=>b.zone==='niaga'&&!b.owner&&b.progress===1)`, 'beli'); await sel(`l.find(b=>!b.zone)`, 'layanan');
  await p.eval(`t.city.select({citizen:3})`); await sleep(400); await shot('kartu-warga');
  await tap('.ccard .btn', 'Ikuti'); r.check('ikuti warga', await p.eval(`document.querySelector('.ccard').textContent.includes('Berhenti mengikuti')`));
  await tap('.rail.right .rail-b', 'Kota'); await tidy('kartu dan panel');
  await key('Escape'); r.check('Esc menutup kartu', await p.eval(`!document.querySelector('.ccard').checkVisibility()`));
  const m = await p.eval(`(()=>{const b=document.querySelector('.cmap canvas').getBoundingClientRect();return [b.x,b.y,b.width]})()`), before = await p.eval('t.cam.x');
  await p.drag([m[0] + 20, m[1] + 30], [m[0] + m[2] - 20, m[1] + 60]); r.check('seret peta kecil memindahkan kamera', (await p.eval('t.cam.x')) !== before);
});
await part('momen', async () => {
  await go('');
  await shot('kejadian'); r.check('kejadian membuka dialog dan menjeda waktu', await p.eval(`!!document.querySelector('dialog.event[open]')&&t.game.sim.state.speed===0`));
  await tap('.ev-b'); await sleep(300); r.check('keputusan dikirim, waktu berjalan lagi', await p.eval(`t.log.some(l=>l.includes('"event"'))&&t.game.sim.state.speed===1&&!document.querySelector('dialog[open]')`));
  await p.eval(`t.fire({type:'era',era:2})`); await sleep(700); await shot('era'); await tap('dialog .btn', 'Lanjut membangun');
  await go('tenang&guide&era=0'); await shot('panduan'); await tidy('panduan'); await key('2', { code: 'Digit2' }); await tap('.rail.right .rail-b', 'Kota'); await shot('panduan-laci'); await tidy('panduan, laci, panel');
  await p.eval(`(()=>{t.city.sim.state.grid.road[100]=1})()`); await sleep(600); r.check('langkah panduan maju sendiri', await p.eval(`document.querySelector('.guide').dataset.step==='1'`));
  await tap('.guide .ibtn', 'Tutup'); r.check('panduan ditutup dan diingat', await p.eval(`localStorage.getItem('griya-kota-panduan')==='1'&&!document.querySelector('.guide').checkVisibility()`));
});
await part('daring', async () => {
  await go('warga'); await tap('.rail.right .rail-b', 'Bersama'); await key('3', { code: 'Digit3' }); await shot('bukan-pemimpin'); await tidy('bukan pemimpin');
  await tap('.rail.right .rail-b', 'Anggaran'); await key('2', { code: 'Digit2' }); await shot('bukan-pemimpin-anggaran'); r.check('alat pemerintah terkunci', await p.eval(`document.querySelectorAll('.zone:not(:disabled)').length===0&&document.querySelectorAll('.sl input:not(:disabled)').length===0`));
  await key(' ', { code: 'Space' }); r.check('bukan pemimpin tidak menjeda kota bersama', (await p.eval('t.city.net.speed')) === 1);
});
await part('mode', async () => {
  await go('tenang&mode=live'); await shot('hidup'); await tidy('hidup');
  await key('b'); r.check('B ke Bangun', (await p.eval('t.game.mode')) === 'build'); await sleep(300); await shot('bangun-rumah'); await tidy('bangun');
  const sp = await p.eval('t.game.sim.state.speed'); await key(' ', { code: 'Space' }); r.check('Spasi tidak mengubah waktu di Bangun', (await p.eval('t.game.sim.state.speed')) === sp);
  await tap('.speed button', 'Cepat'); r.check('tombol waktu bekerja di Bangun', (await p.eval('t.game.sim.state.speed')) === 2);
  await key('b'); r.check('B kembali ke Hidup', (await p.eval('t.game.mode')) === 'live'); await tap('.rail.right .rail-b', 'Kerja'); await shot('hidup-kerja'); r.check('pilihan pekerjaan dikelompokkan', await p.eval(`document.querySelectorAll('.dock select optgroup').length>=1`));
  await key('k'); r.check('K ke Kota', (await p.eval('t.game.mode')) === 'city'); await key(' ', { code: 'Space' }); r.check('Spasi menjeda di Kota', (await p.eval('t.game.sim.state.speed')) === 0); await key('h'); r.check('H ke Hidup', (await p.eval('t.game.mode')) === 'live');
  await tap('.topbar .ibtn', 'Bantuan'); await shot('bantuan'); r.check('bantuan memuat bagian Kota', await p.eval(`[...document.querySelectorAll('.keys h3')].some(e=>e.textContent==='Kota')`));
});
await part('menu', async () => {
  await go('menu&tenang'); await shot('menu'); await tap('.mi', 'Main baru'); await sleep(300); await shot('main-baru');
  await p.eval(`document.querySelector('#gr-city').value='Kota Uji'`); await tap('.names .seg button', 'Kota'); await tap('.btn', 'Mulai'); await sleep(900); r.check('nama kota dan mode awal dikirim', await p.eval(`t.clicks.some(c=>c.includes('Kota Uji')&&c.includes('\"mode\":\"city\"'))`));
  await go('menu&tenang'); await tap('.mi', 'Main bersama'); await sleep(300); await shot('main-bersama'); await tap('.mi', 'Pakai simpanan'); await sleep(1200); await shot('main-bersama-masuk'); r.check('Main bersama membuka panel Bersama di Mode Kota', await p.eval(`t.game.mode==='city'&&document.querySelector('.dock').getAttribute('aria-label')==='Main bersama'`));
});
await part('ukuran', async () => {
  for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1440]]) { await go('tenang&era=4', w, h); await key('7', { code: 'Digit7' }); await tap('.rail.right .rail-b', 'Kota'); await shot(`ukuran-${w}`); await tidy(`${w}x${h}`); await p.eval(`(()=>{t.city.select({building:[...t.city.sim.state.buildings.values()].find(b=>b.workers>5).id})})()`); await sleep(400); await shot(`ukuran-${w}-kartu`); await tidy(`${w}x${h} kartu`); }
});
r.done(p);
await p?.close();
