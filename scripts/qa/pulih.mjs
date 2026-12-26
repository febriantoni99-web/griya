// QA konteks grafis hilang (lazim di ponsel saat berpindah aplikasi): sesudah dipulihkan, gambar harus kembali sama dan kamera tetap hidup.
//   $env:GRIYA_URL = 'http://localhost:4173/'; node scripts/qa/pulih.mjs [low|medium]
import { reporter, sleep, start } from './browser.mjs';

const mutu = process.argv[2] ?? 'low', r = reporter(`Konteks grafis pulih (${mutu})`), p = await start('rumah_awal', { quality: mutu, width: 1280, height: 720 });
/** ragam warna dan kecerahan rata-rata dari kanvas yang benar-benar tampil di layar */
const layar = async () => {
  const { data } = await p.send('Page.captureScreenshot', { format: 'png', clip: { x: 420, y: 120, width: 560, height: 480, scale: 0.25 } });
  return p.eval(`(async()=>{const i=new Image();i.src='data:image/png;base64,${data}';await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height).data,s=new Set();let t=0;for(let k=0;k<d.length;k+=4){s.add((d[k]>>4)*256+(d[k+1]>>4)*16+(d[k+2]>>4));t+=d[k]+d[k+1]+d[k+2]}return {warna:s.size,terang:Math.round(t/d.length*4/3)}})()`);
};
const mirip = (a, b) => b.warna > a.warna * 0.6 && Math.abs(a.terang - b.terang) < Math.max(12, a.terang * 0.2);
const hilang = (ms) => p.eval(`(async()=>{const g=griya.engine.renderer.getContext(),x=window.__x??=g.getExtension('WEBGL_lose_context');x.loseContext();await new Promise(r=>setTimeout(r,${ms}));x.restoreContext();await new Promise(r=>setTimeout(r,5000));return g.isContextLost()})()`);
try {
  await p.eval(`(()=>{griya.sim.setSpeed(1);griya.engine.setDynamicResolution(false)})()`); await sleep(2500);
  const a = await layar();
  r.check('konteks kembali', (await hilang(1200)) === false);
  const b = await layar(); await p.shot(`docs/qa/pulih-rumah-${mutu}.jpg`); r.check('rumah tampil lagi seperti semula', mirip(a, b), { a, b });
  await p.eval(`(async()=>{griya.setMode('city');await griya.city.view.settled()})()`); await sleep(4000);
  const c = await layar(); await hilang(800); await sleep(2500);
  const d = await layar(); await p.shot(`docs/qa/pulih-kota-${mutu}.jpg`); r.check('kota tampil lagi seperti semula', mirip(c, d), { c, d });
  await p.eval(`(()=>{const v=griya.engine.view();griya.engine.rig.setView([v.x+260,0,v.z],150,1.6,0.6)})()`); await sleep(2500);
  const e = await layar(); r.check('kamera masih menggerakkan gambar', e.warna > 40 && (Math.abs(e.terang - d.terang) > 1 || e.warna !== d.warna), { d, e });
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
