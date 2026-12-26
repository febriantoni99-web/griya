// Membuat ikon aplikasi (web, PC, Android) dari lambang kawung Griya di src/ui/icons.ts. Perlu Edge atau Chrome.
//   node scripts/build-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { open } from './qa/browser.mjs';

const petals = [.../PETALS = \[([^\]]+)\]/.exec(readFileSync('src/ui/icons.ts', 'utf8'))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const body = petals.map((d, i) => `<path d="${d}" fill="${i % 2 ? '#f0bd58' : '#f5eddc'}"/>`).join('');
const p = await open('about:blank', { width: 1024, height: 1024 });
/** size piksel, tepi kosong (bagian), warna dasar atau null */
const draw = async (size, pad, bg) => Buffer.from(await p.eval(`(async()=>{const s=${size},c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d'),bg=${JSON.stringify(bg)};if(bg){x.fillStyle=bg;x.fillRect(0,0,s,s)}
  const i=new Image();i.src='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+s+'" height="'+s+'" viewBox="0 0 24 24">'+${JSON.stringify(body)}+'</svg>');await i.decode();const m=s*${pad};x.drawImage(i,m,m,s-2*m,s-2*m);return c.toDataURL('image/png').split(',')[1]})()`), 'base64');
const put = (f, b) => { mkdirSync(f.replace(/[^/]+$/, ''), { recursive: true }); writeFileSync(f, b); }, BATA = '#a5421f';
for (const n of [192, 512]) put(`web/ikon-${n}.png`, await draw(n, 0.2, BATA));
put('desktop/ikon/icon.png', await draw(512, 0.14, BATA));
put('mobile/ikon/icon.png', await draw(1024, 0.2, BATA));
put('mobile/ikon/depan.png', await draw(432, 0.3, null));
await p.close();
console.log('Ikon dibuat.');
