// Griya untuk PC: jendela yang menyajikan isi game dari berkas lokal. Tidak ada sambungan internet kecuali pemain membuka Main Bersama.
const { app, BrowserWindow, dialog, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const GAME = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, '..', 'dist');
// Asal tetap 'griya://game' membuat simpanan (IndexedDB) selalu ditemukan lagi, juga setelah pembaruan.
protocol.registerSchemesAsPrivileged([{ scheme: 'griya', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle('griya', (req) => {
    const file = path.normalize(path.join(GAME, decodeURIComponent(new URL(req.url).pathname)));
    if (file !== GAME && !file.startsWith(GAME + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file === GAME || file.endsWith(path.sep) ? path.join(GAME, 'index.html') : file).toString());
  });
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#24352c', autoHideMenuBar: true, title: 'Griya', icon: path.join(__dirname, 'ikon', 'icon.png'),
    // server main bersama di jaringan rumah memakai ws:// biasa
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, allowRunningInsecureContent: true, backgroundThrottling: false },
  });
  win.removeMenu();
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  // game meminta konfirmasi bila ada perubahan yang belum disimpan
  win.webContents.on('will-prevent-unload', (e) => {
    const pilih = dialog.showMessageBoxSync(win, { type: 'question', title: 'Griya', message: 'Keluar tanpa menyimpan?', detail: 'Perubahan sejak penyimpanan terakhir akan hilang.', buttons: ['Kembali bermain', 'Keluar'], defaultId: 0, cancelId: 0 });
    if (pilih === 1) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('griya://game/')) e.preventDefault(); });
  win.on('closed', () => { win = null; });
  void win.loadURL('griya://game/index.html');
});
app.on('window-all-closed', () => app.quit());
