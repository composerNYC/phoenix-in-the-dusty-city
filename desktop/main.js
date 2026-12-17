// Phoenix in the Dusty City, desktop app.
// Serves the game folder on a fixed local port (so saves persist between launches)
// and shows it in its own window. The game files load live from the repo:
// edit the code, press Cmd+R in the app, see the change.
const { app, BrowserWindow, Menu, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8778;

function gameDir() {
  if (app.isPackaged) {
    const f = path.join(process.resourcesPath, 'game-dir.txt');
    try { return fs.readFileSync(f, 'utf8').trim(); } catch (_) {}
  }
  return path.resolve(__dirname, '..');
}
const GAME_DIR = gameDir();

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8',
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let rel;
      try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (_) { res.writeHead(400); return res.end(); }
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.join(GAME_DIR, rel);
      if (file !== GAME_DIR && !file.startsWith(GAME_DIR + path.sep)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-store', // always pick up your latest edits
        });
        res.end(data);
      });
    });
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

let win;
// Test screenshots render offscreen: no window, no Dock icon, no focus stealing.
const HEADLESS_SHOT = !!(process.env.AG_SHOT || process.env.PHOENIX_SHOT);
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1280, minHeight: 720,
    title: 'Phoenix in the Dusty City',
    backgroundColor: '#1a1210',
    show: false,
    webPreferences: { contextIsolation: true, backgroundThrottling: false, offscreen: HEADLESS_SHOT },
  });
  win.once('ready-to-show', () => { if (!HEADLESS_SHOT) win.show(); });
  // Coming back to the app (Cmd+Tab, Dock click): hand keyboard focus straight back to the game, so keys work without a click.
  win.on('focus', () => { if (!win.webContents.isDestroyed()) win.webContents.focus(); });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL(`http://127.0.0.1:${PORT}/index.html`);
  // Self-check: PHOENIX_SHOT=/path/file.png saves a picture of the window ~10s after load, then quits.
  const shot = process.env.PHOENIX_SHOT;
  if (shot) {
    win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2) console.log('[game]', msg); });
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      if (process.env.PHOENIX_SHOT_START) {
        await win.webContents.executeJavaScript('window.__game && window.__game.startGame && window.__game.startGame()').catch(e => console.log('[start]', e.message));
        await new Promise(r => setTimeout(r, 12000));
      }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(shot, img.toPNG());
      app.quit();
    }, 10000));
  }
}

function buildMenu() {
  const reload = () => win && win.webContents.reloadIgnoringCache();
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { role: 'editMenu' },
    {
      label: 'Game',
      submenu: [
        { label: 'Reload Game (pick up code changes)', accelerator: 'CmdOrCtrl+R', click: reload },
        { label: 'Reload Game', accelerator: 'F5', click: reload, visible: false },
        { type: 'separator' },
        { label: 'Show Game Folder', click: () => shell.openPath(GAME_DIR) },
        { label: 'Developer Tools', accelerator: 'Alt+CmdOrCtrl+I', click: () => win && win.webContents.toggleDevTools() },
      ],
    },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
    { role: 'windowMenu' },
  ]));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setName('Phoenix');
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  if (HEADLESS_SHOT && app.dock) app.dock.hide();
  app.whenReady().then(async () => {
    try { await startServer(); }
    catch (e) {
      const { dialog } = require('electron');
      dialog.showErrorBox('Phoenix could not start', `Port ${PORT} is busy (${e.code || e.message}). Close whatever is using it and try again.`);
      return app.quit();
    }
    buildMenu();
    createWindow();
  });
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  app.on('window-all-closed', () => app.quit());
}
