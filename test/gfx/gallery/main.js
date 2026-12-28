// Offscreen contact sheets of the art modules, under the game's own light, day and night. Never shows a window.
// usage: RUNNER=gallery WHAT=cars:cubist,mask|cars2:|masters:|dali:|guns: [COLS=3 CW=560 CH=420 TOD=both|day|night YAW=.7 ZOOM=1 ROW=1] OUT=shots-art NAME=x test/gfx/run.sh
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, x => { console.log('RUNNER FAILED', x && x.stack || x); require('electron').app.exit(1); });   // a runner that stays up after a mistake keeps the lock
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const E = process.env, OUT = path.join(__dirname, '..', '..', E.OUT || 'shots-art'); fs.mkdirSync(OUT, { recursive: true });
app.setPath('userData', path.join(__dirname, '..', 'udgallery')); if (app.dock) app.dock.hide();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 800, height: 600, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } });
  win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2) console.log('ERR', msg.slice(0, 500)); });
  const q = new URLSearchParams({ what: E.WHAT || 'cars:', cols: E.COLS || 3, cw: E.CW || 560, ch: E.CH || 420, tod: E.TOD || 'both', yaw: E.YAW || .7, zoom: E.ZOOM || 1, pitch: E.PITCH || .2 });
  await win.loadURL(`http://127.0.0.1:${E.PORT}/test/gfx/gallery/index.html?${q}`);
  const js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  for (let i = 0; i < 240; i++) { const d = await js('window.__done||0'); if (d) break; await new Promise(r => setTimeout(r, 500)); }
  console.log(await js('JSON.stringify(window.__info||null)'));
  const n = await js('(window.__sheets||[]).length');
  for (let i = 0; i < n; i++) { const u = await js(`window.__sheets[${i}]`); fs.writeFileSync(path.join(OUT, (E.NAME || 'sheet') + (n > 1 ? '-' + i : '') + '.png'), Buffer.from(u.split(',')[1], 'base64')); }
  app.quit();
});
