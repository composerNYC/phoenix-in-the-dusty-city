// Makes the release pictures from the game itself: assets/share/preview.jpg (1200 x 630, the start screen without its buttons)
// and the tab and touch icons from assets/share/icon.svg. Run it again whenever the look of the game changes:
//   RUNNER=share.js test/gfx/run.sh
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', '..', 'assets', 'share'); app.setPath('userData', path.join(__dirname, 'ud')); if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms)), base = `http://127.0.0.1:${process.env.PORT}/`;
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1200, height: 630, useContentSize: true, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } }), js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  await win.loadURL(base + 'index.html'); await js(`localStorage.clear();localStorage.setItem('phoenix-dusty-city-intro-seen','1')`); await win.webContents.reload(); await sleep(3000);
  for (let i = 0; i < 160; i++) { if (await js(`!!window.__game&&!document.querySelector('#start').hidden&&!document.querySelector('#go').disabled`) === true) break; await sleep(700); }
  await js(`__game.settings.gfx='${process.env.GFX || 'high'}';__game.applySettings();document.head.insertAdjacentHTML('beforeend','<style>#start .card>:not(.title){display:none!important}#start .title{font-size:112px!important}#start{padding-left:64px!important}</style>')`); await sleep(5000);
  const img = (await win.webContents.capturePage()).resize({ width: 1200, height: 630, quality: 'best' }); fs.writeFileSync(path.join(DIR, 'preview.jpg'), img.toJPEG(88));
  win.setContentSize(400, 400); await win.loadURL(base + 'assets/share/icon.svg'); const svg = fs.readFileSync(path.join(DIR, 'icon.svg'), 'utf8');
  for (const [n, bg] of [[32, 'transparent'], [180, '#3a1a4a']]) {   // a touch icon must not be see-through
    const url = await js(`(async()=>{const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(${JSON.stringify(svg)});await im.decode();const c=document.createElementNS('http://www.w3.org/1999/xhtml','canvas');c.width=c.height=${n};const g=c.getContext('2d');if('${bg}'!=='transparent'){g.fillStyle='${bg}';g.fillRect(0,0,${n},${n});}g.imageSmoothingQuality='high';g.drawImage(im,0,0,${n},${n});return c.toDataURL('image/png')})()`);
    if (!/^data:image\/png/.test(url)) { console.log('icon failed', String(url).slice(0, 200)); continue; } fs.writeFileSync(path.join(DIR, `icon-${n}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('share pictures written', fs.readdirSync(DIR).map(f => f + ' ' + fs.statSync(path.join(DIR, f)).size).join(', ')); app.quit();
});
