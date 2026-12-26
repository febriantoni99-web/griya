// QA alat bangun dengan input mouse asli: seret sofa, pintu/jendela GLB, dinding lengkung, kotak pilih, salin-tempel,
// utilitas + autoRoute, kavling, mezzanine, basement, isolasi lantai.
// Jalankan: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/heavy.ps1 node scripts/qa/build-tools.mjs
import { reporter, sleep, start } from './browser.mjs';

const r = reporter('Alat Bangun'), p = await start('kavling_8x15', { quality: 'low', width: 1600, height: 900 });
const J = JSON.stringify, near = (a, b, tol = 0.06) => a.every((v, k) => Math.abs(v - b[k]) <= tol);
const all = (kind) => p.eval(`griya.store.all('${kind}')`);
const count = (kind) => p.eval(`griya.store.all('${kind}').length`);
const status = () => p.eval(`window.__st`);
const tool = (t, o = {}) => p.eval(`griya.build.setTool('${t}',${J(o)})`);
/** titik layar yang benar-benar mengenai kanvas (bukan panel UI) */
async function at(x, y, z) {
  const q = await p.project(x, y, z);
  if (!(await p.eval(`document.elementFromPoint(${q[0]},${q[1]})===griya.engine.canvas`))) throw new Error(`Titik ${J([x, y, z])} tertutup panel di layar ${J(q)}`);
  return q;
}
const focus = async (x, y, z, d) => { await p.eval(`griya.engine.focus([${x},${y},${z}],${d})`); await sleep(1200); };
const type = async (text) => { for (const c of text) await p.key(c, { code: /\d/.test(c) ? `Digit${c}` : `Key${c.toUpperCase()}` }); };
async function step(name, fn) { try { await fn(); } catch (e) { r.check(name, false, e.message); await p.key('Escape').catch(() => undefined); } }
async function build() {
  // start() hanya menyembunyikan menu; game asli juga melepas aria-modal, tanpa itu papan ketik alat bangun mati
  await p.eval(`(()=>{document.querySelectorAll('.screen').forEach(e=>e.removeAttribute('aria-modal'));griya.setMode('build');window.__off?.();window.__off=griya.build.onStatus(s=>{window.__st=s})})()`);
  await sleep(1200);
}

try {
  await build();
  const y0 = await p.eval(`griya.store.get('levels',griya.build.level).elevation`);
  await focus(4, y0, 7, 16);

  await step('ruang', async () => {
    await tool('room');
    await p.drag(await at(2, y0, 5), await at(6, y0, 9));
    r.check('tarik membuat ruang 4 dinding', (await count('walls')) === 4, await count('walls'));
  });

  await step('pintu/jendela', async () => {
    const base = await count('openings');
    await tool('opening', { asset: 'pintu_panel_jati' });
    await p.click(...await at(4, y0, 9));
    await tool('opening', { asset: 'jendela_jungkit_2' });
    await p.click(...await at(2, y0, 7));
    const ops = (await all('openings')).slice(base);
    r.check('pintu dan jendela menempel di dinding', ops.length === 2 && ops[0].asset === 'pintu_panel_jati' && ops[1].asset === 'jendela_jungkit_2' && ops[0].wall !== ops[1].wall, ops.map((o) => [o.asset, o.at, o.sill]));
    await p.eval(`griya.view.settled()`);
    const mesh = await p.eval(`griya.store.all('openings').map(o=>{let n=0;griya.view.objectOf('openings',o.id)?.traverse(x=>{if(x.isMesh)n++});return n})`);
    r.check('model GLB bukaan termuat', mesh.length === 2 && mesh.every((n) => n > 0), mesh);
    // bukaan bertumpuk harus ditolak
    await p.click(...await at(2, y0, 7));
    r.check('bukaan bertumpuk ditolak', (await count('openings')) === base + 2, (await status()).hint);
  });

  await step('dinding lengkung', async () => {
    const n = await count('walls');
    await tool('wall-curve');
    await p.click(...await at(2, y0, 11)); await p.click(...await at(5, y0, 11)); await p.click(...await at(3.5, y0, 12));
    const w = (await all('walls')).at(-1);
    r.check('dinding lengkung tiga klik', (await count('walls')) === n + 1 && Math.abs(Math.abs(w.bulge) - 2 / 3) < 0.08, { a: w.a, b: w.b, bulge: w.bulge });
    await p.key('Escape');
  });

  await step('kotak pilih dan salin-tempel', async () => {
    await p.eval(`griya.store.transact('QA',tx=>{const l=griya.build.level;tx.put('items',{id:'qa1',asset:'kursi_makan_jati',level:l,pos:[3,0,6.5],rot:0});tx.put('items',{id:'qa2',asset:'kursi_makan_jati',level:l,pos:[4,0,6.5],rot:0});tx.put('items',{id:'qa3',asset:'kursi_makan_jati',level:l,pos:[5,0,8],rot:0})})`);
    await p.eval(`griya.view.settled()`);
    await tool('select');
    await p.drag(await at(2.4, y0, 5.6), await at(4.6, y0, 7.4));
    const sel = await p.eval(`griya.build.selection.map(x=>x.id).sort()`);
    r.check('kotak pilih hanya yang di dalam kotak', J(sel) === J(['qa1', 'qa2']), sel);
    const n = await count('items');
    await p.key('c', { modifiers: 2 }); await p.key('v', { modifiers: 2 });
    await p.click(...await at(3.5, y0, 8));
    r.check('tempelan di ayunan daun pintu ditolak', (await count('items')) === n && /[Dd]aun pintu/.test((await status()).hint), (await status()).hint);
    await p.click(...await at(3.5, y0, 7.4));
    const items = await all('items'), fresh = items.slice(n);
    r.check('salin-tempel dua benda dengan jarak yang sama', fresh.length === 2 && near([Math.abs(fresh[0].pos[0] - fresh[1].pos[0]), fresh[0].pos[2] - fresh[1].pos[2]], [1, 0], 0.001), fresh.map((x) => x.pos));
    await p.key('z', { modifiers: 2 });
    r.check('undo menghapus tempelan', (await count('items')) === n);
  });

  await step('lantai tambahan', async () => {
    const lv = () => p.eval(`griya.store.levelsSorted().map(l=>[l.index,l.name,l.elevation,l.id])`);
    const ground = await p.eval(`griya.build.level`);
    await p.eval(`griya.build.addLevel('mezzanine')`);
    const m = await lv(), mez = m.find((l) => l[1].startsWith('Mezanin'));
    r.check('mezzanine di antara lantai dan plafon, jadi lantai aktif', !!mez && mez[2] > y0 + 2 && (await p.eval(`griya.build.level`)) === mez[3], m.map((l) => l.slice(0, 3)));
    await tool('floor'); await sleep(300);
    const ns = await count('slabs');
    await p.drag(await at(2, mez[2], 5), await at(4, mez[2], 9));
    const s = (await all('slabs')).at(-1);
    r.check('lantai mezzanine tergambar di ketinggiannya', (await count('slabs')) > ns && s.level === mez[3], (await status()).hint);
    await p.eval(`griya.build.setLevel('${ground}')`);
    await p.eval(`griya.build.addLevel('below')`);
    const b = (await lv())[0];
    r.check('basement di bawah lantai dasar, jadi lantai aktif', b[0] < 0 && b[2] < 0 && (await p.eval(`griya.build.level`)) === b[3], b);
    await focus(4, b[2], 7, 16);
    const nw = await count('walls');
    await tool('room');
    await p.drag(await at(2.5, b[2], 5.5), await at(5.5, b[2], 8.5));
    const bw = (await all('walls')).filter((w) => w.level === b[3]);
    r.check('ruang basement tergambar', (await count('walls')) === nw + 4 && bw.length === 4, bw.length);
    await p.shot('docs/qa/alat-1-basement.jpg');

    // Dua pilihan pada tombol UI "Hanya lantai ini": setLevel tidak boleh mengubah keduanya
    const pressed = () => p.eval(`document.querySelector('[aria-label="Hanya lantai ini"]').getAttribute('aria-pressed')`);
    for (const want of ['false', 'true']) {
      if ((await pressed()) !== want) { await p.eval(`document.querySelector('[aria-label="Hanya lantai ini"]').click()`); await sleep(150); }
      const iso = await p.eval(`(async()=>{const v=griya.view,f=v.setActiveLevel,own=Object.hasOwn(v,'setActiveLevel'),log=[];v.setActiveLevel=function(l,i){log.push(i);return f.call(this,l,i)};for(const id of ['${ground}','${b[3]}','${ground}']){griya.build.setLevel(id);await new Promise(r=>setTimeout(r,60))}if(own)v.setActiveLevel=f;else delete v.setActiveLevel;return log})()`);
      r.check(`setLevel mempertahankan isolasi UI = ${want}`, (await pressed()) === want && iso.length > 0 && iso.every((v) => String(v) === want), iso);
    }
    await focus(4, y0, 7, 18);
  });

  await step('kavling', async () => {
    const lot = () => p.eval(`(()=>{const l=griya.store.doc.lot;return [l.width,l.depth]})()`);
    const [w, d] = await lot(), money = await p.eval(`griya.sim.state.money`);
    await tool('lot');
    await p.drag(await at(w, 0, 8), await at(w + 1, 0, 8));
    const big = await lot();
    r.check('tarik tepi kanan melebarkan kavling dan ditagih', near(big, [w + 1, d], 0.11) && (await p.eval(`griya.sim.state.money`)) < money, big);
    await type('12x18'); await p.key('Enter');
    r.check('ketik 12x18', J(await lot()) === '[12,18]', await lot());
    await type('4x4'); await p.key('Enter');
    r.check('kavling yang memotong bangunan ditolak', J(await lot()) === '[12,18]', (await status()).hint);
    await p.key('Escape');
    await p.key('z', { modifiers: 2 }); await p.key('z', { modifiers: 2 });
    r.check('undo kavling mengembalikan ukuran dan uang', J(await lot()) === J([w, d]) && (await p.eval(`griya.sim.state.money`)) === money, await lot());
  });
  await p.shot('docs/qa/alat-2-kosong.jpg');

  // ---------------------------------------------------------------- rumah contoh
  await p.eval(`(async()=>{const t=griya.templates().find(t=>t.id==='rumah_awal');await griya.newGame({lot:t.lot,template:t.id,name:'Uji QA'});document.querySelectorAll('.screen').forEach(e=>e.hidden=true)})()`);
  await build();

  await step('seret sofa', async () => {
    await tool('select');
    const sofa = (await all('items')).find((i) => i.asset === 'sofa_minimalis_2'), y = 0.4 + await p.eval(`griya.store.get('levels','${sofa.level}').elevation`);
    const pos = () => p.eval(`griya.store.get('items','${sofa.id}').pos`), money = await p.eval(`griya.sim.state.money`);
    await focus(sofa.pos[0] + 1, y, sofa.pos[2], 11);
    const a = await at(sofa.pos[0], y, sofa.pos[2]);
    await p.drag(a, await at(sofa.pos[0] + 0.3, y, sofa.pos[2] + 0.3));
    const m = await pos();
    r.check('sofa mengikuti kursor 0,3 + 0,3 m', near(m, [sofa.pos[0] + 0.3, 0, sofa.pos[2] + 0.3], 0.08), m);
    await p.key('z', { modifiers: 2 });
    r.check('undo seret persis', J(await pos()) === J(sofa.pos) && (await p.eval(`griya.sim.state.money`)) === money, await pos());
    // tujuan menabrak meja tamu
    await p.eval(`(()=>{window.__log=[];window.__off2=griya.build.onStatus(s=>window.__log.push(s))})()`);
    await p.drag(a, await at(sofa.pos[0] + 1.2, y, sofa.pos[2]));
    const bad = await p.eval(`(()=>{window.__off2();return window.__log.filter(s=>!s.valid).map(s=>s.hint)})()`);
    r.check('tujuan menabrak: merah dan kembali persis', bad.length > 0 && J(await pos()) === J(sofa.pos), [await pos(), bad.at(-1)]);
  });

  await step('utilitas', async () => {
    const G = `const s=griya.store,m=s.all('items').find(i=>i.asset==='meteran_listrik')`;
    const src = await p.eval(`(()=>{${G};return m&&{id:m.id,pos:m.pos,y:s.get('levels',m.level).elevation}})()`);
    r.check('rumah contoh punya meteran listrik', !!src, src);
    await p.eval(`griya.store.transact('QA',tx=>{for(const u of griya.store.all('utilities'))if(u.kind==='listrik')tx.remove('utilities',u.id)})`);
    const lamp = (await all('items')).find((i) => i.asset === 'lampu_lantai');
    await tool('utility', { utilityKind: 'listrik' });
    await p.eval(`griya.view.setWallView('full')`);   // meteran menempel di dinding depan, ikut tersembunyi saat dinding dipotong
    await focus(4, 1, 8, 16);
    // cari piksel yang benar-benar mengenai benda ini di sekitar badannya
    const centre = (id) => p.eval(`(()=>{const g=griya,i=g.store.get('items','${id}'),y0=g.store.get('levels',i.level).elevation+i.pos[1],h=g.assets.asset(i.asset).dims[1],c=g.engine.canvas,r=c.getBoundingClientRect(),v=g.engine.camera.position.clone();for(const k of [.5,.3,.7,.1,.9]){v.set(i.pos[0],y0+h*k,i.pos[2]).project(g.engine.camera);const X=r.left+(v.x+1)/2*r.width,Y=r.top+(1-v.y)/2*r.height;for(let d=0;d<=16;d+=4)for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const x=X+a*d,y=Y+b*d;if(document.elementFromPoint(x,y)===c&&g.view.pick(g.engine.ray(x,y),q=>q==='items')?.id==='${id}')return [x,y]}}return null})()`);
    const a = await centre(src.id), b = await centre(lamp.id);
    if (a && b) {
      await p.click(...a); await p.click(...b);
      const u = (await all('utilities')).at(-1);
      r.check('kabel dari meteran ke lampu lewat klik', u?.kind === 'listrik' && u.from === src.id && u.to === lamp.id, u && { from: u.from, to: u.to, titik: u.path.length });
    } else r.check('meteran dan lampu dapat diklik dari kamera ini', false, { a, b });
    const n = await p.eval(`griya.store.all('utilities').filter(u=>u.kind==='listrik').length`);
    await p.key('Enter');
    const runs = await p.eval(`griya.store.all('utilities').filter(u=>u.kind==='listrik')`);
    const left = await p.eval(`griya.issues().filter(i=>/listrik/i.test(i.text??i.message??'')).map(i=>i.text??i.message)`);
    r.check('Enter memasang autoRoute listrik', runs.length > n, `${n} -> ${runs.length}; masalah tersisa: ${J(left)}`);
    await p.key('Enter');
    r.check('autoRoute kedua tidak menggandakan jalur', (await p.eval(`griya.store.all('utilities').filter(u=>u.kind==='listrik').length`)) === runs.length, (await status()).hint);
    await p.eval(`griya.view.setUtilitiesVisible(true)`); await sleep(300);
    await p.shot('docs/qa/alat-3-utilitas.jpg');
  });
} catch (e) { r.check('skenario selesai', false, e.stack); }
finally { try { r.done(p); } finally { await p.close(); } }
