// Tangkapan layar halaman uji mesher. Pakai: node scripts/qa/mesher-dev.mjs sudut atap tangga taman
import { open, sleep } from './browser.mjs';

const LOOK = {
  sudut: [[[11, 1.2, 5], 9, 200, 30], [[11, 1.2, 5], 9, 20, 55]],
  atap: [[null], [null, 215]],
  tangga: [[null], [null, 215]],
  taman: [[null], [[7, 0, 5], 15, 25, 42]],
};
for (const s of process.argv.slice(2)) {
  const p = await open(`http://localhost:5173/dev/mesher.html?s=${s}`, { width: 1280, height: 800 });
  try {
    await p.until(`document.title==='siap'`, 60000, s);
    await sleep(1500);
    for (const [i, a] of (LOOK[s] ?? [[null]]).entries()) {
      if (a[0]) await p.eval(`dev.look(${JSON.stringify(a[0])},${a.slice(1).join()});dev.step(1)`);
      else if (a[1]) await p.eval(`(()=>{const T=dev.THREE,b=new T.Box3().setFromObject(dev.view.root),c=b.getCenter(new T.Vector3()),z=b.getSize(new T.Vector3());dev.look([c.x,1,c.z],Math.max(z.x,z.z)*1.15,${a[1]},38);dev.step(1)})()`);
      await sleep(500);
      await p.shot(`docs/qa/dev-${s}-${i}.jpg`);
    }
    console.log(s, 'galat:', p.errors.slice(0, 3));
  } finally { await p.close(); }
}
