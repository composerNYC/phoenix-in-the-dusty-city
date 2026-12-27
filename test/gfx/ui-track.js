// The interface shots: every HUD state and panel at several window sizes, with a check for overlapping or cut-off text.
// usage: RUNNER=ui-track.js SIZE=1440x900[,1280x720] [TOUCH=1] [ONLY=rest,wanted] [GFX=medium] OUT=shots-ui test/gfx/run.sh
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', process.env.OUT || 'shots-ui'); fs.mkdirSync(OUT, { recursive: true });
app.setPath('userData', path.join(__dirname, 'ud' + (process.env.UD || '')));
if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SIZES = (process.env.SIZE || '1440x900').split(',').map(s => s.split('x').map(Number));
const TOUCH = !!process.env.TOUCH, GFX = process.env.GFX || 'medium', ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const STATES = JSON.parse(fs.readFileSync(path.join(__dirname, 'ui-states.json'), 'utf8'));
const CHECK = `(()=>{const W=innerWidth,H=innerHeight,out=[];
 const SEL='#tl>*,#tr,#mm,#keys,#prompt,#hotbar,#speedo,#gps,#gpsPanel,#toasts .toast,#jail,#bossbar,#struggle,#dj,#cin,#b2b,#lakeRace,#radio.on,#stunt.on,#joy,.tpad button,.ttop button,#phone,#pause .card,#modal .card,#start .card,#cashpop .cp,#titlecard';
 const vis=el=>{const c=getComputedStyle(el),r=el.getBoundingClientRect();if(r.width<4||r.height<4||c.visibility==='hidden'||c.display==='none')return null;for(let e=el;e;e=e.parentElement)if(+getComputedStyle(e).opacity<.05)return null;return r;};
 const boxes=[];for(const el of document.querySelectorAll(SEL)){const r=vis(el);if(r)boxes.push([el.id||el.dataset.k||(el.className+'').slice(0,24),r,el]);}
 const over=document.querySelector('#phone:not([hidden]),#pause:not([hidden]),#modal:not([hidden]),#start:not([hidden])');const big=document.body.classList.contains('map');
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const [a,p,e]=boxes[i],[b,q,f]=boxes[j];if(e.contains(f)||f.contains(e))continue;if(over&&(over.contains(e)!==over.contains(f)))continue;const w=Math.min(p.right,q.right)-Math.max(p.left,q.left),h=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(w>2&&h>2)out.push('OVERLAP '+a+' x '+b+' '+Math.round(w)+'x'+Math.round(h));}
 for(const [a,r,e] of boxes){if((r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)&&!e.closest('.overlay'))out.push('OFFSCREEN '+a+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  for(const t of [e,...e.querySelectorAll('*')]){if(![...t.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim()))continue;const c=getComputedStyle(t);if(!vis(t)||t.closest('svg')||t.tagName==='SELECT'||t.tagName==='OPTION')continue;if(parseFloat(c.fontSize)<12&&parseFloat(c.fontSize)>1)out.push('SMALL '+a+' '+c.fontSize+' "'+t.textContent.slice(0,24)+'"');if(c.overflowX!=='visible'&&t.scrollWidth>t.clientWidth+1)out.push('CUT '+a+' "'+t.textContent.slice(0,40)+'"');}}
 return [...new Set(out)];})()`;
const COVER = `(()=>{const W=innerWidth,H=innerHeight,rects=[],names=[];for(const el of document.querySelectorAll('.hud,#mm,#tl>*,#tr')){const r=el.getBoundingClientRect(),c=getComputedStyle(el);if(r.width<4||r.height<4||c.visibility==='hidden'||c.display==='none'||+c.opacity<.05)continue;if(el.classList.contains('hud')&&(el.id==='tl'||el.id==='crosshair'))continue;rects.push(r);names.push((el.id||el.className)+' '+Math.round(r.width)+'x'+Math.round(r.height));}
 const G=4;let on=0,tot=0;for(let y=0;y<H;y+=G)for(let x=0;x<W;x+=G){tot++;for(const r of rects)if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom){on++;break;}}return {pct:+(on/tot*100).toFixed(1),names};})()`;
setTimeout(() => { console.log('STOPPED after 9 minutes'); app.exit(1); }, 540000);   // never hold the shared lock
app.whenReady().then(async () => {
  const [w0, h0] = SIZES[0];
  const win = new BrowserWindow({ width: w0, height: h0, useContentSize: true, show: false, webPreferences: { backgroundThrottling: false, offscreen: true, ...(TOUCH ? { preload: path.join(__dirname, 'touch-preload.js'), contextIsolation: false } : {}) } });
  win.webContents.setFrameRate(30);
  const errs = []; win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2 && !/Security|GPU stall|swiftshader/i.test(msg)) errs.push(msg.slice(0, 300)); });
  await win.loadURL(`http://127.0.0.1:${process.env.PORT || 8792}/index.html${process.env.QUERY || ''}`);
  const js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  const shot = async name => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, name + '.png'), img.toPNG()); };
  const T0 = Date.now(); if (process.env.LOADER) { await sleep(+process.env.LOADER); await shot(`${w0}-loader`); }
  await js(`localStorage.clear();localStorage.setItem('phoenix-dusty-city-intro-seen','1');localStorage.setItem('phoenix.whatsnew','{"card":"2026-12-17","fly":"2026-12-17"}');${process.env.PRE || ''}`); await win.webContents.reload(); await sleep(3000);
  for (let i = 0; i < 120; i++) { if (await js(`!!window.__game&&!!document.querySelector('#first')&&!document.querySelector('#first').hidden`) === true) break; if (await js(`!!window.__game&&!document.querySelector('#start').hidden&&!document.querySelector('#go').disabled`) === true) break; await sleep(700); }
  console.log('LOADED', Date.now() - T0, 'ms', 'touch', await js(`matchMedia('(pointer: coarse)').matches+' '+navigator.maxTouchPoints`));
  await js(`__game.settings.gfx='${GFX}';__game.applySettings()`); await sleep(2200);
  const resize = async ([w, h]) => { win.setContentSize(w, h); await sleep(500); };
  const want = s => !ONLY || ONLY.includes(s.name);
  // FIRST=1: a brand new player. Pictures of the question about flashing lights, then answers it and says what happened. (PRE='localStorage.clear()')
  if (process.env.FIRST) { for (const sz of SIZES) { await resize(sz); await shot(`${sz[0]}-first`); }
    console.log('FIRST', JSON.stringify(await js(`(async()=>{const q=s=>document.querySelector(s),shown=!q('#first').hidden;q('#firstCalm').click();await new Promise(r=>setTimeout(r,1500));return {shown,gone:q('#first').hidden,flash:__game.settings.flash,reduced:!!window.__reduceFlash,calm:document.body.classList.contains('calm'),intro:__game.IN&&__game.IN.S.on}})()`)), 'ERRORS', JSON.stringify([...new Set(errs)].slice(0, 6))); app.quit(); return; }
  for (const sz of SIZES) { if (SIZES.length > 1) await resize(sz); if (!ONLY || ONLY.includes('start')) { await sleep(+(process.env.START_WAIT || 0)); await shot(`${sz[0]}-start`); if (process.env.START_WAIT) console.log('time', await js(`__game.state.time.toFixed(2)+' night '+__game.night.toFixed(2)+' dust '+__game.state.dust.toFixed(2)+' cls '+document.body.className+' op '+getComputedStyle(document.querySelector('#start')).opacity`)); console.log(sz.join('x'), 'start', JSON.stringify(await js(CHECK))); } }
  if (STATES.filter(want).length && !(ONLY && ONLY.length === 1 && ONLY[0] === 'start')) {
    for (let i = 0; i < 30; i++) { if (await js(`(()=>{if(!__game.state.started)__game.startGame(false);return __game.state.started})()`) === true) break; await sleep(700); }
    await sleep(1500);
    if (!ONLY || ONLY.includes('plane')) for (const sz of SIZES) { if (SIZES.length > 1) await resize(sz); await shot(`${sz[0]}-plane`); console.log(sz.join('x'), 'plane', JSON.stringify(await js(CHECK))); }
    for (const s of STATES.filter(want)) {
      const r = await js(`(()=>{const g=__game,S=g.state,$=q=>document.querySelector(q);const fresh=${!s.keep};if(fresh){for(const id of ['#pause','#phone','#modal'])if(!$(id).hidden){if(id==='#modal')$('#mbtn').click();else if(id==='#phone')$('#phClose').click();else $('#pResume').click();}if(S.mapOpen)g.handleKey('KeyM');document.body.classList.remove('photo');g.settings.gfx='${GFX}';g.clearAir();S.landed=true;S.paused=false;g.setWanted(0);S.nextStorm=1e9;S.nextRain=1e9;S.dust=S.dustTarget=S.rain=S.rainTarget=0;g.P.hearts=3;g.P.water=100;if(g.P.vehicle)g.exitVehicle();if(S.weapon)g.holster();$('#toasts').innerHTML='';g.P.pos.set(0,0,80);S.time=${s.time ?? 13};if(S.quest===0)S.quest=1;g.cam(0,.12,9);}${s.setup || ''};return 'ok'})()`);
      await sleep(s.wait || 2500); if (s.after) { await js(`(()=>{const g=__game,S=g.state,$=q=>document.querySelector(q);${s.after}})()`); await sleep(s.wait2 || 900); }
      for (const sz of SIZES) { if (SIZES.length > 1) await resize(sz); const c = await js(COVER); await shot(`${sz[0]}-${s.name}`); console.log(sz.join('x'), s.name, r, 'cover', c.pct + '%', process.env.NAMES ? c.names.join(' | ') : '', JSON.stringify(await js(CHECK))); }
      if (s.end) { await js(`(()=>{const g=__game,S=g.state,$=q=>document.querySelector(q);${s.end}})()`); await sleep(300); }
    }
  }
  console.log('ERRORS', JSON.stringify([...new Set(errs)].slice(0, 10))); app.quit();
});
