// QA layar sentuh: ukuran ponsel mendatar, geser, cubit, ketuk, menggambar jalan dengan satu jari, dan tuas jalan. GRIYA_URL memilih server.
import { open, reporter, sleep } from './browser.mjs';

const r = reporter('Layar sentuh'), p = await open('about:blank', { width: 844, height: 390 });
await p.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] });
const touch = (type, pts) => p.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
/** gerakkan beberapa jari dari titik awal ke titik akhir */
const slide = async (from, to, steps = 10) => { await touch('touchStart', from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from.map(([x, y], k) => [x + ((to[k][0] - x) * i) / steps, y + ((to[k][1] - y) * i) / steps])); await sleep(25); } await touch('touchEnd', []); await sleep(500); };
const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await sleep(40); await touch('touchEnd', []); await sleep(400); };
const view = () => p.eval('griya.engine.view()');
const click = (sel, text = '') => p.eval(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.checkVisibility({visibilityProperty:true})&&((e.getAttribute('aria-label')??'')+e.textContent).includes(${JSON.stringify(text)}));if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,b.width,b.height]})()`);
try {
  await p.send('Page.navigate', { url: process.env.GRIYA_URL ?? 'http://localhost:5173/' });
  await p.until('!!window.griya&&!!document.querySelector(".mi")?.checkVisibility({visibilityProperty:true})', 90000, 'menu utama');
  await sleep(1200); await p.shot('docs/qa/sentuh-1-menu.jpg');
  const muat = await p.eval(`[...document.querySelectorAll('.mi')].filter(e=>e.checkVisibility()).every(e=>{const b=e.getBoundingClientRect();return b.bottom<=innerHeight&&b.right<=innerWidth})`);
  r.check('menu utama muat di layar ponsel', muat);
  await tap(...(await click('.mi', 'Rumah demo')).slice(0, 2)); await sleep(900);
  const demo = await click('.mi,.lot,.card,button', 'Rumah Mangga'); if (demo) await tap(...demo.slice(0, 2));
  await p.until('!document.querySelector(".screen:not([hidden])")', 120000, 'rumah terbuka'); await sleep(2500);
  await p.shot('docs/qa/sentuh-2-hidup.jpg');
  const mid = [430, 200], a = await view();
  await slide([mid], [[mid[0] - 120, mid[1]]]); const b = await view();
  r.check('satu jari menggeser kamera', Math.hypot(a.x - b.x, a.z - b.z) > 1, { a, b });
  await slide([[380, 200], [480, 200]], [[300, 200], [560, 200]]); const c = await view();
  r.check('mencubit memperbesar', c.dist < b.dist * 0.75, [b.dist, c.dist]);
  await slide([[380, 200], [480, 200]], [[430, 150], [430, 250]]); const d = await view();
  r.check('memuntir memutar kamera', Math.abs(d.yaw - c.yaw) > 0.6, [c.yaw, d.yaw]);
  // Mode Kota: pilih bangunan dengan ketukan, jalan dengan satu jari, dua jari tetap kamera
  await p.eval(`griya.setMode('city')`); await p.eval('griya.city.view.settled()'); await sleep(2500); await p.shot('docs/qa/sentuh-3-kota.jpg');
  await p.eval(`localStorage.setItem('griya-kota-panduan','1')`);
  const at = (x, z) => p.eval(`(()=>{const l=griya.store.doc.lot,g=griya,v=g.engine.camera.position.clone().set((${x}+.5)*16+l.width/2-40.5*16,0,(${z}+.5)*16+l.depth+4.9-40.5*16).project(g.engine.camera),b=g.engine.canvas.getBoundingClientRect();return [b.left+(v.x+1)/2*b.width,b.top+(1-v.y)/2*b.height]})()`);
  const spot = await p.eval(`(()=>{const s=griya.city.sim.state;for(let z=30;z<52;z++)for(let x=26;x<56;x++){if(!s.grid.road[z*80+x])continue;for(const d of [-1,1]){const c=griya.city.sim.check({t:'road',kind:2,path:[[x,z+d],[x,z+3*d]]},griya.city.me);if(c.ok&&c.cells.length===3&&!s.grid.road[(z+d)*80+x])return {x,z,d}}}return null})()`);
  await p.eval(`(()=>{const l=griya.store.doc.lot;griya.engine.rig.setView([(${spot.x}+.5)*16+l.width/2-40.5*16,0,(${spot.z + spot.d}+.5)*16+l.depth+4.9-40.5*16],110,0.3,0.9);griya.city.setTool({id:'jalan',road:2})})()`); await sleep(700);
  const jalan = () => p.eval(`griya.city.sim.state.grid.road.reduce((n,v)=>n+(v>0),0)`), n0 = await jalan(), v0 = await view();
  await slide([await at(spot.x, spot.z)], [await at(spot.x, spot.z + 3 * spot.d)]);
  const n1 = await jalan(), v1 = await view();
  r.check('satu jari menggambar jalan, kamera diam', n1 === n0 + 3 && Math.hypot(v0.x - v1.x, v0.z - v1.z) < 0.01, [n0, n1]);
  await slide([[380, 200], [480, 200]], [[330, 200], [530, 200]]);
  r.check('dua jari tidak ikut membangun jalan', (await jalan()) === n1 && (await view()).dist < v1.dist);
  await sleep(400); const batal = await click('.tc-b', 'Batal');
  r.check('tombol Batal tampil dan melepas alat', !!batal);
  await p.shot('docs/qa/sentuh-4-alat.jpg');
  if (batal) { await tap(...batal.slice(0, 2)); r.check('alat dilepas', (await p.eval('griya.city.tool.id')) === 'pilih'); }
  const rumah = await p.eval(`(()=>{const b=[...griya.city.sim.state.buildings.values()].find(b=>b.families&&b.w===1);const l=griya.store.doc.lot;griya.engine.rig.setView([(b.x+.5)*16+l.width/2-40.5*16,0,(b.z+.5)*16+l.depth+4.9-40.5*16],80,0.3,0.9);return [b.x,b.z]})()`);
  await sleep(700); await tap(...(await at(...rumah)));
  r.check('ketukan memilih bangunan', !!(await p.eval('griya.city.selected?.building')));
  await sleep(500); await p.shot('docs/qa/sentuh-5-kartu.jpg');
  // Mode Bangun dan jalan kaki
  await p.eval(`griya.setMode('build')`); await sleep(1500); await p.shot('docs/qa/sentuh-6-bangun.jpg');
  const v2 = await view(); await slide([[430, 200]], [[330, 240]]); const v3 = await view();
  r.check('Mode Bangun: satu jari di tempat kosong menggeser kamera', Math.hypot(v2.x - v3.x, v2.z - v3.z) > 0.5);
  await p.eval(`griya.setMode('live');griya.engine.setCameraMode('walk')`); await sleep(900);
  const s = await click('.tc-stick'), q0 = await p.eval('griya.engine.camera.position.toArray()');
  r.check('tuas jalan tampil', !!s);
  if (s) { await touch('touchStart', [[s[0], s[1]]]); await touch('touchMove', [[s[0], s[1] - s[3] * 0.45]]); await sleep(900); await p.shot('docs/qa/sentuh-7-jalan.jpg'); await touch('touchEnd', []); const q1 = await p.eval('griya.engine.camera.position.toArray()'); r.check('tuas menggerakkan pejalan', Math.hypot(q0[0] - q1[0], q0[2] - q1[2]) > 0.3, [q0, q1]); }
} catch (e) { r.check('skenario selesai', false, e.stack); await p.shot('docs/qa/sentuh-gagal.jpg').catch(() => {}); }
r.done(p);
await p.close();
