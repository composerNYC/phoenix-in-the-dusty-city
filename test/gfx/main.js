// Offscreen baseline runner for docs/graphics/PLAN.md. Never shows a window.
// usage: BATCH=dayA|dayB|nightA|nightB|goldA|ui OUT=shots-gfxplan electron tools/gfxplan
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', process.env.OUT || 'shots-gfxplan'); fs.mkdirSync(OUT, { recursive: true });
app.setPath('userData', path.join(__dirname, 'ud'+(process.env.UD||'')));
if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GFX = process.env.GFX || 'high', PR = +(process.env.PR || 1.5);
const VIEWS = JSON.parse(fs.readFileSync(path.join(__dirname, 'views.json'), 'utf8'));
const TIMES = { day: 13, gold: 17.45, dusk: 18.7, night: 23 };
const batch = (process.env.BATCH || 'dayA');
const tod = batch.replace(/[AB]$/, ''), half = batch.slice(-1);
const MEASURE = `new Promise(res=>{const g=__game,r=g.renderer,gl=r.getContext();r.info.autoReset=false;r.info.reset();
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const dts=[],calls=[],tris=[],cpu=[],gpu=[];let last=performance.now();const t0=last;let first=true;
 // CPU time of each animation-frame callback (the game's frame() is one of them)
 const raf=window.requestAnimationFrame;let cur=0;const qs=[];
 window.requestAnimationFrame=cb=>raf(t=>{const a=performance.now();let q=null;
   if(ext&&!window.__qBusy){q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);window.__qBusy=true;}
   try{cb(t);}finally{if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);window.__qBusy=false;qs.push(q);}cur+=performance.now()-a;}});
 function f(){const now=performance.now();if(!first){dts.push(now-last);calls.push(r.info.render.calls);tris.push(r.info.render.triangles);cpu.push(cur);}first=false;cur=0;last=now;r.info.reset();
   for(let i=qs.length-1;i>=0;i--){const q=qs[i];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);qs.splice(i,1);}}
   if(now-t0<2600)raf(f);else{window.requestAnimationFrame=raf;r.info.autoReset=true;
     const med=a=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)];},p95=a=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length*.95)];};
     let lights=0,plights=0,meshes=0,vis=0;g.scene.traverse(o=>{if(o.isLight&&o.intensity>0&&o.visible){lights++;if(o.isPointLight||o.isSpotLight)plights++;}if(o.isMesh){meshes++;}});
     res({frames:dts.length,ms:+med(dts).toFixed(1),ms95:+p95(dts).toFixed(1),cpu:+med(cpu).toFixed(1),cpu95:+p95(cpu).toFixed(1),gpu:gpu.length?+med(gpu).toFixed(1):null,gpuN:gpu.length,calls:med(calls),tris:med(tris),tex:r.info.memory.textures,geo:r.info.memory.geometries,prog:r.info.programs.length,lights,plights,meshes,pr:r.getPixelRatio(),size:[r.domElement.width,r.domElement.height],night:+g.night.toFixed(2)});}}
 raf(f);})`;
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } });
  win.webContents.setFrameRate(60);
  const errs = [];
  win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2) errs.push(msg); });
  await win.loadURL(`http://127.0.0.1:${process.env.PORT||8792}/index.html${process.env.QUERY||''}`);
  const js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  for (let i = 0; i < 60; i++) { if (await js('!!window.__game')) break; await sleep(1000); }
  const shot = async name => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, name + '.png'), img.resize({ width: 1152 }).toPNG()); };
  if (batch === 'ui') { await sleep(1500); await shot('ui-00-title'); }
  await js(`localStorage.clear();localStorage.setItem('phoenix-dusty-city-intro-seen','1')`); await win.webContents.reload(); await sleep(4000);
  for (let i = 0; i < 60 && !(await js('!!window.__game')); i++) await sleep(1000);
  if (batch === 'ui') { await sleep(1500); await shot('ui-01-start'); }
  for (let i = 0; i < 30; i++) { if (await js(`(()=>{if(!__game.state.started)__game.startGame(false);return __game.state.started})()`) === true) break; await sleep(1000); }
  await sleep(2500);
  console.log('SETUP', JSON.stringify(await js(`(()=>{const g=__game;g.settings.gfx='${GFX}';g.settings.fps=60;g.applySettings();g.fixPR(${PR});return{gfx:g.settings.gfx,dpr:window.devicePixelRatio,gl:(()=>{const gl=g.renderer.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})(),webgpu:!!navigator.gpu,ua:navigator.userAgent}})()`)));
  if (process.env.EVAL_FILE) { const r = await js(fs.readFileSync(path.join(__dirname, process.env.EVAL_FILE), 'utf8')); console.log('RESULT', typeof r === 'string' ? r : JSON.stringify(r, null, 1)); console.log('ERRORS', JSON.stringify(errs.slice(0, 10))); app.quit(); return; }
  const prep = (s, time) => `(()=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();const g=__game,S=g.state;g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;g.setWanted&&g.setWanted(0);${s.setup || ''};S.time=${time};S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;S.rain=0;S.rainTarget=0;g.cam(${s.cam || '0,.25,9'});return 'ok'})()`;
  if (batch === 'ui') {
    const s = VIEWS.find(v => v.name === 'camp-home');
    await js(prep(s, 13)); await sleep(3500); await shot('ui-02-hud-day');
    await js(`document.body.classList.add('photo')`); await sleep(600); await shot('ui-03-nohud-day'); await js(`document.body.classList.remove('photo')`);
    await js(`__game.handleKey&&0;(()=>{const e=new KeyboardEvent('keydown',{code:'KeyM',key:'m',bubbles:true});window.dispatchEvent(e);document.dispatchEvent(e);})()`); await sleep(1500); await shot('ui-04-map');
    await js(`(()=>{const e=new KeyboardEvent('keydown',{code:'KeyM',key:'m',bubbles:true});window.dispatchEvent(e);document.dispatchEvent(e);})()`); await sleep(500);
    await js(`__game.openPhone()`); await sleep(1200); await shot('ui-05-phone');
    await js(`document.querySelector('#phone').hidden=true;__game.state.paused=false;`); await sleep(300);
    await js(`__game.openPause()`); await sleep(1000); await shot('ui-06-pause');
    console.log('ERRORS', JSON.stringify(errs.slice(0, 10))); app.quit(); return;
  }
  const list = VIEWS.filter((v, i) => (process.env.ONLY ? process.env.ONLY.split(',').includes(v.name) : (half === 'A' ? i % 2 === 0 : i % 2 === 1)) && !(v.skip || []).includes(tod));
  for (const s of list) {
    const r = await js(prep(s, TIMES[tod]));
    await sleep(s.wait || 3800); if (s.after) { await js(s.after); await sleep(1200); }
    const m = await js(MEASURE);
    await shot(`${tod}-${s.name}`);
    console.log('ROW', JSON.stringify(Object.assign({ view: s.name, tod, ok: r }, m)));
  }
  console.log('ERRORS', JSON.stringify(errs.slice(0, 10)));
  app.quit();
});
