// QA karakter: semua karakter katalog dimuat di game, klipnya lengkap, dan tetangga memakai badan yang sesuai.
import { readFileSync } from 'node:fs';
import { reporter, sleep, start } from './browser.mjs';

const all = JSON.parse(readFileSync('assets/metadata/manifest.json', 'utf8')).assets.filter((a) => a.pack === 'character');
const social = readFileSync('src/simulation/social.ts', 'utf8');
const looks = [...social.matchAll(/name: '([^']+)', asset: '(warga_\w+)'.*?look: (\{[^}]*\})/g)].map((m) => ({ name: m[1], asset: m[2], look: Function(`return ${m[3]}`)() }));
const CLIPS = ['idle', 'walk', 'run', 'sit', 'sit_idle', 'sleep', 'cook', 'eat', 'shower', 'open_door', 'work', 'use', 'talk', 'sweep', 'pray', 'squat'];
const r = reporter('Karakter'), p = await start('rumah_awal', { width: 1600, height: 900 });
try {
  r.check('sepuluh karakter di katalog', all.length >= 10, all.length);
  for (const a of all) {
    const missing = await p.eval(`griya.assets.gltf('${a.id}').then(g=>{const n=g.animations.map(c=>c.name);return ${JSON.stringify(CLIPS)}.filter(c=>!n.includes(c))})`);
    r.check(`${a.id}: ${CLIPS.length} klip`, missing.length === 0, missing);
  }
  r.check('semua badan tetangga ada di katalog', looks.length >= 4 && looks.every((n) => all.some((a) => a.id === n.asset)), looks.length);

  // berjajar di jalan depan, waktu dijeda; hanya untuk foto
  await p.eval(`(()=>{const g=griya,s=g.sim.state,base=Object.values(s.characters)[0],lot=g.store.doc.lot;g.setMode?.('live');g.sim.setSpeed(0);
    ${JSON.stringify(looks)}.forEach((n,i)=>{s.characters['qa_'+i]={...structuredClone(base),id:'qa_'+i,name:n.name,asset:n.asset,look:n.look,mode:'idle',current:null,queue:[],level:null,rot:0,pos:[lot.width/2+(i-${(looks.length - 1) / 2})*0.85,0,lot.depth+1.2]}});})()`);
  await p.until(`${JSON.stringify(looks.map((_, i) => `qa_${i}`))}.every(id=>griya.engine.scene.getObjectByName('karakter:'+id)?.children.length)`, 30000, 'badan termuat');
  await sleep(800);
  await p.eval(`(()=>{const l=griya.store.doc.lot;griya.engine.rig.setView([l.width/2,0.8,l.depth+1.2],7.5,0,0.12)})()`);
  await sleep(900);
  await p.shot('docs/qa/karakter-jajar.jpg');
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
