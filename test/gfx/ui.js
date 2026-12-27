// start screen + map shots (offscreen)
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'shots-gfxplan'); fs.mkdirSync(OUT, { recursive: true });
app.setPath('userData', path.join(__dirname, 'ud'+(process.env.UD||'')));
if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } });
  win.webContents.setFrameRate(60);
  await win.loadURL(`http://127.0.0.1:${process.env.PORT||8792}/index.html${process.env.QUERY||''}`);
  const js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  const shot = async name => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, name + '.png'), img.resize({ width: 1152 }).toPNG()); };
  for (let i = 0; i < 60; i++) { if (await js('!!window.__game')) break; await sleep(1000); }
  await js(`localStorage.clear();localStorage.setItem('phoenix-dusty-city-intro-seen','1')`); await win.webContents.reload(); await sleep(4000);
  for (let i = 0; i < 90; i++) { if (await js(`!!window.__game&&!document.querySelector('#start').hidden&&!document.querySelector('#go').disabled`) === true) break; await sleep(1000); }
  await sleep(2500); await shot('ui-01-start');
  for (let i = 0; i < 30; i++) { if (await js(`(()=>{if(!__game.state.started)__game.startGame(false);return __game.state.started})()`) === true) break; await sleep(1000); }
  await sleep(2500);
  await js(`(()=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();const g=__game,S=g.state;g.settings.gfx='high';g.applySettings();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;g.P.pos.set(0,0,80);S.time=13;S.nextStorm=99;g.cam(0,.12,9);})()`);
  await sleep(3000); await js(`__game.handleKey('KeyM')`); await sleep(1800); await shot('ui-04-map');
  await js(`__game.handleKey('KeyM')`); await sleep(500); await js(`__game.openPause()`); await sleep(1000); await shot('ui-06-pause');
  console.log('done'); app.quit();
});
