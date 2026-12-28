// Offscreen character stills. usage: RUNNER=people JOBS=file.json OUT=shots-people test/gfx/run.sh   (never opens a window)
// JOBS: [{"name":"turn","tod":"noon","chars":[...],"cam":[x,y,z],"look":[x,y,z],"fov":30}, {"name":"x","eval":"js"}]; size: W, H
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, x => { console.log('RUNNER FAILED', x && x.stack || x); require('electron').app.exit(1); });   // a runner that stays up after a mistake keeps the lock
const { app, BrowserWindow } = require('electron'); const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', process.env.OUT || 'shots-people'); fs.mkdirSync(OUT, { recursive: true }); app.setPath('userData', path.join(__dirname, '..', 'ud-people')); if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: +(process.env.W || 1500), height: +(process.env.H || 800), show: false, webPreferences: { backgroundThrottling: false, offscreen: true } }); const errs = [];
  win.webContents.on('console-message', (_e, level, msg, line, src) => { if (level >= 1 && !/Security/.test(msg)) errs.push(msg.slice(0, 700) + ' @' + (src || '').split('/').pop() + ':' + line); });
  await win.webContents.session.clearCache(); await win.loadURL(`http://127.0.0.1:${process.env.PORT}/test/gfx/people/index.html`); const js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message + ' ' + (e.stack || '').slice(0, 300));
  let ok = false; for (let i = 0; i < 40; i++) { if (await js('!!window.__ready') === true) { ok = true; break; } await sleep(250); if (errs.length && i > 12) break; }
  if (ok) for (const j of JSON.parse(fs.readFileSync(process.env.JOBS, 'utf8'))) {
    if (j.eval) { console.log(j.name, JSON.stringify(await js(j.eval))); continue; }
    const out = await js(`(()=>{try{return H.show(${JSON.stringify(j)})}catch(e){return 'FAIL '+e.stack}})()`); await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'); await sleep(60);
    const url = await js(`document.querySelector('canvas').toDataURL('image/png')`); if (typeof url === 'string' && url.startsWith('data:')) fs.writeFileSync(path.join(OUT, j.name + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log('SHOT', j.name, JSON.stringify(out));
  }
  if (errs.length) console.log('CONSOLE', errs.slice(0, 12).join('\n')); app.quit();
});
