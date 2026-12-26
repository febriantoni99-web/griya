/** Tempat game berjalan (web, aplikasi PC, aplikasi Android) dan hal yang berbeda di tiap tempat. */
interface Bridge { isNativePlatform?(): boolean; Plugins?: Record<string, Record<string, (o: unknown) => Promise<{ uri?: string }>>> }
const native = (): Bridge | null => { const c = (globalThis as { Capacitor?: Bridge }).Capacitor; return c?.isNativePlatform?.() ? c : null; };
export const platform = (): 'web' | 'pc' | 'android' => (native() ? 'android' : location.protocol === 'griya:' ? 'pc' : 'web');

/** Ponsel atau tablet: kendali sentuh dan mutu gambar ringan. Aplikasi Android selalu dianggap ponsel, apa pun jawaban media query-nya. */
export const isPhone = (): boolean => platform() === 'android' || matchMedia('(pointer: coarse) and (hover: none)').matches || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad/.test(navigator.userAgent));

/** Simpan berkas ke perangkat. Di Android lewat lembar Bagikan, karena WebView tidak punya unduhan. */
export async function saveFile(name: string, data: Blob): Promise<void> {
  const c = native();
  if (c?.Plugins?.Filesystem && c.Plugins.Share) {
    const b64 = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(data); });
    const { uri } = await c.Plugins.Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' });
    await c.Plugins.Share.share({ title: name, files: [uri] }).catch(() => undefined);     // pemain menutup lembar Bagikan
    return;
  }
  const url = URL.createObjectURL(data), a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Pekerja luring versi web. Tidak dipakai di aplikasi: isinya sudah ada di perangkat. */
export function startOffline(): void {
  if (platform() !== 'web' || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = './manifest.webmanifest'; document.head.append(l);
  void navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Mode luring tidak tersedia', e));
  // minta peramban tidak menghapus simpanan saat ruang menipis
  void navigator.storage?.persist?.().catch(() => false);
}
export const canSaveOffline = (): boolean => platform() === 'web' && !!navigator.serviceWorker?.controller;
/** Simpan seluruh isi game supaya bisa dimainkan tanpa internet. */
export function saveOffline(progress: (n: number, total: number) => void): Promise<void> {
  return new Promise((ok, no) => {
    const sw = navigator.serviceWorker, hear = (e: MessageEvent) => {
      const m = e.data as { t?: string; n: number; total: number; selesai?: boolean; gagal?: string };
      if (m.t !== 'simpan') return;
      if (m.gagal) { sw.removeEventListener('message', hear); no(new Error(m.gagal)); return; }
      progress(m.n, m.total);
      if (m.selesai) { sw.removeEventListener('message', hear); ok(); }
    };
    sw.addEventListener('message', hear);
    sw.controller?.postMessage({ t: 'simpan' });
  });
}
