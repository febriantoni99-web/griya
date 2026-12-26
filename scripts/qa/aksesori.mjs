// Aksesori kerja pada tokoh saat berangkat: polisi, pekerja proyek, tenaga kesehatan, dan influencer. Foto di docs/qa/aksesori-*.jpg.
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Aksesori tokoh'), p = await start('rumah_awal', { quality: 'medium', width: 1280, height: 800 });
try {
  for (const field of ['kepolisian', 'konstruksi', 'kesehatan', 'influencer']) {
    const who = await p.eval(`(()=>{const g=griya,cs=g.city.careers(),f=g.city.roster.find(f=>{const c=cs.find(c=>c.id===f.career);return c&&c.field==='${field}'&&!c.atHome&&c.wearables.length});if(!f)return null;const c=cs.find(c=>c.id===f.career);g.sim.setSpeed(0);const s=g.sim.state,id=Object.keys(s.characters)[0],o=s.characters[id];
      Object.assign(o,{name:f.name,asset:f.asset,age:f.age,traits:[...f.traits],look:{...f.look},pos:[3.4,0.03,11.9],level:null,mode:'idle',current:null,queue:[]});g.sim.setJob(id,c.id);
      const day=c.days.find(d=>d>0)??1;s.minutes=(Math.floor(s.minutes/10080)+1)*10080+day*1440+(c.start-0.45)*60;g.setActiveCharacter(id);return {id,name:f.name,karier:c.name,aksesori:c.wearables}})()`);
    if (!who) { r.check(`${field}: ada tokoh yang bekerja di luar rumah`, false); continue; }
    // tubuh dan aksesori dimuat selagi waktu berhenti, lalu biarkan berjalan sebentar
    await sleep(2500);
    await p.eval(`griya.sim.setSpeed(1)`);
    for (let i = 0; i < 40 && (await p.eval(`griya.sim.state.characters['${who.id}'].mode`)) !== 'walk'; i++) await sleep(100);
    await sleep(900);
    await p.eval(`(()=>{griya.sim.setSpeed(0);const c=griya.sim.state.characters['${who.id}'],m=griya.view;m.setWallView('down');griya.engine.rig.setView([c.pos[0],c.pos[1]+1.05,c.pos[2]],2.6,c.rot+0.5,0.22)})()`);
    await sleep(900);
    const worn = await p.eval(`(()=>{const o=[],b=griya.engine.scene.getObjectByName('karakter:${who.id}');b?.traverse(x=>{const a=x.userData?.asset??x.name;if(${JSON.stringify(who.aksesori)}.some(w=>String(a).includes(w)))o.push(String(a))});return [...new Set(o)]})()`);
    r.check(`${field}: aksesori terpasang saat berangkat`, worn.length > 0 && (await p.eval(`griya.sim.state.characters['${who.id}'].mode`)) === 'walk', { ...who, worn, mode: await p.eval(`griya.sim.state.characters['${who.id}'].mode`) });
    await p.shot(`docs/qa/aksesori-${field}.jpg`);
  }
} catch (e) { r.check('skenario selesai', false, e.stack); }
r.done(p);
await p.close();
