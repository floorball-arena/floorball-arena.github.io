'use strict';
/* Floorball Arena für Windows: zeigt das Spiel aus dem Ordner spiel/ in einem eigenen Fenster */
const { app, BrowserWindow, protocol, net, shell, ipcMain, session } = require('electron'), path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');
const W = path.join(__dirname, 'spiel'), URL0 = 'spiel://arena/index.html'; let win = null;
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'spiel', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const datei = u => { const p = path.normalize(path.join(W, decodeURIComponent(new URL(u).pathname))); return p.startsWith(W + path.sep) && fs.existsSync(p) ? p : null; }; // nie außerhalb des Spielordners
const sicher = u => { try { return ['https:', 'mailto:'].includes(new URL(u).protocol); } catch (e) { return false; } };
const vollbild = () => win && win.setFullScreen(!win.isFullScreen());

function fenster() {
  win = new BrowserWindow({ width: 1280, height: 760, minWidth: 900, minHeight: 540, show: false, backgroundColor: '#050f26', title: 'Floorball Arena', icon: path.join(__dirname, 'bau', 'icon.png'), autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: true } });
  win.removeMenu(); win.maximize(); win.once('ready-to-show', () => win.show()); win.on('closed', () => { win = null; });
  win.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11' || i.key === 'Enter' && i.alt) { vollbild(); e.preventDefault(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (sicher(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('spiel://arena/')) e.preventDefault(); });
  win.loadURL(URL0);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('spiel', r => { const f = datei(r.url); return f ? net.fetch(pathToFileURL(f).toString()) : new Response('Nicht gefunden', { status: 404 }); });
    session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(p === 'fullscreen' || p === 'pointerLock'));
    ipcMain.on('ende', () => app.quit()); ipcMain.on('link', (_, u) => { if (sicher(u)) shell.openExternal(u); });
    fenster();
    if (app.isPackaged) try { require('electron-updater').autoUpdater.checkForUpdatesAndNotify().catch(() => { }); } catch (e) { } // neue Fassungen von der Download-Seite, ohne Internet passiert nichts
  });
  app.on('window-all-closed', () => app.quit());
}
module.exports = { datei, sicher };
