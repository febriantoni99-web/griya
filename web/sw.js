// Penyimpanan luring versi web. Berkas yang pernah dibuka disimpan; halaman bisa meminta seluruh isi game disimpan sekaligus.
// VERSI diganti saat build (vite.config.ts), sehingga versi baru memakai lemari baru dan yang lama dibuang.
const LEMARI = 'griya-VERSI';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('griya-') && k !== LEMARI) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  e.respondWith((async () => {
    // tanpa ignoreSearch: pilihan itu memindai seluruh lemari untuk tiap permintaan (hampir 2.000 berkas)
    const lemari = await caches.open(LEMARI), ada = await lemari.match(e.request.mode === 'navigate' ? u.origin + u.pathname : e.request);
    // halaman utama selalu dicoba dari jaringan dulu supaya pembaruan sampai
    if (ada && e.request.mode !== 'navigate') return ada;
    try {
      const r = await fetch(e.request);
      if (r.ok && r.type === 'basic') await lemari.put(e.request, r.clone()).catch(() => {});
      return r;
    } catch (err) { if (ada) return ada; throw err; }
  })());
});
self.addEventListener('message', (e) => {
  if (e.data?.t !== 'simpan') return;
  const lapor = (m) => e.source?.postMessage(m);
  e.waitUntil((async () => {
    try {
      const daftar = await (await fetch('luring.json', { cache: 'no-store' })).json(), lemari = await caches.open(LEMARI);
      let n = 0;
      const antre = [...daftar.berkas], kerja = async () => { for (let f; (f = antre.pop()); ) { if (!(await lemari.match(f))) { const r = await fetch(f); if (!r.ok) throw new Error(f); await lemari.put(f, r); } if (++n % 10 === 0) lapor({ t: 'simpan', n, total: daftar.berkas.length }); } };
      await Promise.all(Array.from({ length: 6 }, kerja));
      lapor({ t: 'simpan', n, total: daftar.berkas.length, selesai: true });
    } catch (err) { lapor({ t: 'simpan', gagal: String(err) }); }
  })());
});
