// Diagnosis gambar di Android: aplikasi dibuka berulang kali; bila dunia 3D rusak, tiap obat dicoba satu per satu untuk mengetahui sebabnya.
// Dijalankan uji-android.yml bila `diagnosis` dicentang, dipanggil dari android.mjs.
const UKUR = `(async()=>{const e=griya.engine,r=e.renderer,gl=r.getContext(),lukis=async(u)=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=160;c.height=90;const x=c.getContext('2d');x.drawImage(i,0,0,160,90);const d=x.getImageData(0,0,160,90).data,s=new Set();let t=0;for(let k=0;k<d.length;k+=4){s.add((d[k]>>4)*256+(d[k+1]>>4)*16+(d[k+2]>>4));t+=d[k]+d[k+1]+d[k+2]}return [s.size,Math.round(t/43200)]};
  const foto=await lukis(e.screenshot(160,90)),kanvas=await new Promise(ok=>requestAnimationFrame(()=>{try{lukis(e.canvas.toDataURL()).then(ok)}catch(q){ok(String(q))}}));
  let rusak=0,tekstur=0;const lihat=new Set();e.scene.traverse(o=>{for(const m of [].concat(o.material??[]))for(const k of ['map','normalMap','aoMap']){const t=m[k];if(!t||lihat.has(t))continue;lihat.add(t);tekstur++;if(!r.properties.get(t).__webglTexture)rusak++}});
  const env=e.scene.environment,bay=[];e.scene.traverse(o=>{if(o.isLight&&o.castShadow)bay.push([o.intensity.toFixed(2),!!o.shadow.map,o.shadow.mapSize.x])});
  return {foto,kanvas,dipulihkan:e.healed,hidup:e.frameAlive(),hilang:gl.isContextLost(),galat:gl.getError(),bingkai:r.info.render.frame,program:r.info.programs?.length,tekstur,belumUnggah:rusak,lingkungan:!!env,kuatEnv:+e.scene.environmentIntensity.toFixed(2),bayangan:bay,kamera:e.camera.position.toArray().map(v=>Math.round(v)),lihat:e.view(),ukuran:[e.canvas.width,e.canvas.height],kejadian:window.__kejadian??[]}})()`;
const OBAT = {
  'tunggu 30 detik': '0',
  'unggah ulang tekstur': `(()=>{const l=new Set();griya.engine.scene.traverse(o=>{for(const m of [].concat(o.material??[]))for(const v of Object.values(m))if(v?.isTexture&&v.image&&!v.isRenderTargetTexture&&!l.has(v)){l.add(v);v.needsUpdate=true}});return l.size})()`,
  'susun ulang shader': `(()=>{let n=0;griya.engine.scene.traverse(o=>{for(const m of [].concat(o.material??[])){m.needsUpdate=true;n++}});return n})()`,
  'buat ulang bayangan': `(()=>{griya.engine.scene.traverse(o=>{if(o.isLight&&o.shadow?.map){o.shadow.map.dispose();o.shadow.map=null}});griya.engine.renderer.shadowMap.needsUpdate=true})()`,
  'ganti mutu': `griya.engine.setQuality('medium')`,
};
export async function diagnosis({ sambung, sh, sleep, foto, tulis }) {
  const out = [], catat = (n, v) => { out.push(`${n}: ${JSON.stringify(v)}`); console.log('DIAG', n, JSON.stringify(v)); };
  let diobati = 0;
  for (let k = 1; k <= 7 && diobati < 2; k++) {
    sh('am force-stop id.griya.game'); await sleep(2000);
    const p = await sambung();
    await p.ev(`(()=>{window.__kejadian=[];const t0=performance.now(),c=griya.engine.canvas,n=(q)=>__kejadian.push([Math.round(performance.now()-t0),q]);for(const q of ['webglcontextlost','webglcontextrestored'])c.addEventListener(q,()=>n(q));new ResizeObserver(()=>n('ukuran '+c.clientWidth+'x'+c.clientHeight)).observe(c)})()`);
    await p.klik('Rumah demo'); await p.until('!document.querySelector(".screen:not([hidden])")', 300000, 'rumah'); await sleep(25000);
    let u = await p.ev(UKUR); catat(`buka ${k}`, u); foto(`diag-${k}`);
    if (u.foto[0] < 150 || u.kanvas[0] < 60) {
      diobati++;
      for (const [nama, js] of Object.entries(OBAT)) { await p.ev(js); await sleep(nama.startsWith('tunggu') ? 30000 : 12000); u = await p.ev(UKUR); catat(`buka ${k} sesudah ${nama}`, { foto: u.foto, kanvas: u.kanvas, galat: u.galat, kamera: u.kamera }); if (u.foto[0] > 200) break; }
      foto(`diag-${k}-sesudah`);
    }
    p.tutup();
  }
  tulis('diagnosis.txt', out.join('\n'));
}
