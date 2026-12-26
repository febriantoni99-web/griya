// Diagnosis gambar di Android: apa yang membuat piksel hitam atau NaN pada tiap mutu. Dijalankan uji-android.yml bila `diagnosis` dicentang.
// Dipanggil dari android.mjs dengan halaman yang sudah terhubung.
export async function diagnosis(p, foto, sleep, tulis) {
  const out = [], catat = (n, v) => { out.push(`${n}: ${typeof v === 'string' ? v : JSON.stringify(v)}`); console.log('DIAG', n, typeof v === 'string' ? v : JSON.stringify(v)); };
  await p.ev(`(()=>{const e=griya.engine,r=e.renderer,gl=r.getContext();
    window.__R=(jenis,ubah)=>{ // render adegan apa adanya ke target setengah presisi, hitung piksel hitam, NaN, dan tak hingga
      const T=r.constructor,W=96,H=54,C=e.scene.constructor;const rt=new window.__RT(W,H,{type:jenis});const lama=r.getRenderTarget();ubah?.();r.setRenderTarget(rt);r.clear();r.render(e.scene,e.camera);
      const f=jenis===1016,b=f?new Uint16Array(W*H*4):new Uint8Array(W*H*4);r.readRenderTargetPixels(rt,0,0,W,H,b);const g=gl.getError();r.setRenderTarget(lama);rt.dispose();
      let hitam=0,nan=0,inf=0;const s=new Set();for(let i=0;i<b.length;i+=4){if(f){let bad=0;for(let k=0;k<3;k++){const h=b[i+k];if((h&0x7c00)===0x7c00){if(h&0x3ff)bad=2;else bad=Math.max(bad,1)}}if(bad===2)nan++;else if(bad)inf++;if(!b[i]&&!b[i+1]&&!b[i+2])hitam++;s.add((b[i]>>7)+','+(b[i+1]>>7)+','+(b[i+2]>>7))}else{if(b[i]+b[i+1]+b[i+2]<6)hitam++;s.add((b[i]>>4)+','+(b[i+1]>>4)+','+(b[i+2]>>4))}}
      return {total:W*H,hitam,nan,inf,warna:s.size,gl:g}};
    let q=null;e.scene.traverse(o=>{if(!q&&o.isLight&&o.shadow?.map)q=o.shadow.map.constructor});window.__RT=q??e.scene.environment?.constructor;return !!q})()`);
  catat('kemampuan', await p.ev(`(()=>{const r=griya.engine.renderer,g=r.getContext(),s=(f)=>[...(g.getInternalformatParameter(g.RENDERBUFFER,f,g.SAMPLES)??[])];return {versi:g.getParameter(g.VERSION),presisi:r.capabilities.precision,tekstur:g.getParameter(g.MAX_TEXTURE_SIZE),unit:g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS),varying:g.getParameter(g.MAX_VARYING_VECTORS),r11f:s(g.R11F_G11F_B10F),rgba16f:s(g.RGBA16F),ext:g.getSupportedExtensions().filter(x=>/color_buffer|float|multi_draw|clip/.test(x))}})()`));
  const uji = async (nama, jenis, ubah = '', balik = '') => { try { catat(nama, await p.ev(`(()=>{const e=griya.engine,s=e.scene;${ubah};const h=__R(${jenis});${balik};return h})()`)); } catch (e) { catat(nama, `galat ${e.message}`); } };
  for (const m of ['awal', 'medium', 'low']) {
    if (m !== 'awal') { await p.ev(`griya.engine.setQuality('${m}')`); await sleep(15000); }
    foto(`diag-${m}`);
    await uji(`${m} 16f`, 1016); await uji(`${m} 8 bit`, 1009);
    await uji(`${m} tanpa lingkungan`, 1016, 'const v=s.environment;s.environment=null', 's.environment=v');
    await uji(`${m} tanpa bayangan`, 1016, 'const l=[];s.traverse(o=>{if(o.isLight&&o.castShadow){l.push(o);o.castShadow=false}})', 'l.forEach(o=>o.castShadow=true)');
    await uji(`${m} tanpa kabut`, 1016, 'const f=s.fog;s.fog=null', 's.fog=f');
    for (const n of await p.ev(`griya.engine.scene.children.map(o=>o.name||o.type)`)) await uji(`${m} hanya ${n}`, 1016, `const l=s.children.filter(o=>(o.name||o.type)!==${JSON.stringify(n)}&&!o.isLight&&o.visible);l.forEach(o=>o.visible=false)`, 'l.forEach(o=>o.visible=true)');
  }
  tulis('diagnosis.txt', out.join('\n'));
}
