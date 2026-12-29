// Offscreen baseline runner for docs/graphics/PLAN.md. Never shows a window.
// usage: BATCH=dayA|dayB|nightA|nightB|goldA|ui OUT=shots-gfxplan electron tools/gfxplan
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
// any mistake ends the run: a runner that stays up after an error keeps the lock and blocks every other test
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, x => { console.log('RUNNER FAILED', x && x.stack || x); app.exit(1); });
const OUT = path.join(__dirname, '..', process.env.OUT || 'shots-gfxplan'); fs.mkdirSync(OUT, { recursive: true });
app.setPath('userData', path.join(__dirname, 'ud'+(process.env.UD||'')));
app.commandLine.appendSwitch('disable-http-cache'); if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GFX = process.env.GFX || 'high', PR = +(process.env.PR || 1.5);
const VIEWS = JSON.parse(fs.readFileSync(path.join(__dirname, 'views.json'), 'utf8'));
const TIMES = { dawn: 7, day: 13, gold: 17.45, dusk: 18.7, night: 23 };
const batch = (process.env.BATCH || 'dayA');
// TODS=day,night: the same list of views at each of these times in one run (the Moon has no hour: only in the last round)
const TODS = process.env.TODS ? process.env.TODS.split(',') : [batch.replace(/[AB]$/, '')], half = batch.slice(-1);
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
  const errs = [], T0 = Date.now(), at = () => ((Date.now() - T0) / 1000).toFixed(1) + ' s';
  // What went wrong, said once with how often and on which page. A lost graphics context makes every shader answer "failed", with an empty log:
  // so the context's own events are listened for on each page, and messages after a loss are counted apart from those while the card was well.
  const seen = new Map(), LOSS = []; let page = 0, lostNow = false, afterLoss = 0;
  const wrong = msg => { if (lostNow) { afterLoss++; return; } errs.push(at() + ': ' + msg.slice(0, 600)); const k = msg.slice(0, 160), e = seen.get(k); if (e) { e.n++; e.pages.add(page); } else seen.set(k, { n: 1, first: at(), pages: new Set([page]), msg: msg.slice(0, 600) }); };
  const totals = () => { const link = [...seen].filter(([k]) => /did not link|Shader Error|not compiled/i.test(k)).reduce((n, [, e]) => n + e.n, 0), all = [...seen.values()].reduce((n, e) => n + e.n, 0);
    console.log('CONTEXT', LOSS.length ? LOSS.join(' | ') : 'never lost', afterLoss ? '| messages while it was lost: ' + afterLoss : ''); console.log('FAILED SHADERS with the context alive:', link, '| other warnings and errors:', all - link);
    for (const e of seen.values()) console.log('ERROR x' + e.n, 'page ' + [...e.pages].join('+'), 'first at ' + e.first + ':', e.msg); };
  const done = () => { totals(); app.quit(); };
  app.on('child-process-gone', (_e, d) => { LOSS.push(d.type + ' process gone (' + d.reason + ') at ' + at()); }); win.webContents.on('render-process-gone', (_e, d) => { LOSS.push('page process gone (' + d.reason + ') at ' + at()); });
  win.webContents.on('did-navigate', () => { page++; lostNow = false; });
  win.webContents.on('dom-ready', () => { win.webContents.executeJavaScript(`for(const k of ['webglcontextlost','webglcontextrestored'])document.addEventListener(k,e=>console.log('CARD '+k.slice(12)+(e.target.id?' #'+e.target.id:' a small canvas')+' '+(performance.now()/1000).toFixed(1)+' s after the page began, '+(window.__game?'game up':'still loading')),true);0`).catch(() => {}); });
  // a page can log 'MARK name' and later 'MARK end frames': prints how much processor time the page and the graphics process used per frame in between
  let mk = null; const used = () => { const M = app.getAppMetrics(), id = [M.find(m => m.type === 'GPU').pid, win.webContents.getOSProcessId()]; return id.map(p => { const t = require('child_process').execFileSync('ps', ['-o', 'time=', '-p', String(p)], { encoding: 'utf8' }).trim().split(':').map(Number); return t.reduce((a, b) => a * 60 + b, 0) * 1000; }); };
  const mark = msg => { const u = used(), a = msg.split(' '); if (a[1] !== 'end') { mk = [msg.slice(5), u]; return; } const n = +a[2]; console.log('CPU per frame:', mk[0], '| graphics process', ((u[0] - mk[1][0]) / n).toFixed(1), 'ms | page', ((u[1] - mk[1][1]) / n).toFixed(1), 'ms', a.slice(3).join(' ')); };
  win.webContents.on('console-message', (_e, level, msg) => { if (/^MARK/.test(msg)) mark(msg);
    if (/^CARD /.test(msg)) { const m = msg.slice(5); LOSS.push('page ' + page + ' ' + m); console.log('CARD page ' + page, m); if (/#game/.test(m)) lostNow = /^lost/.test(m); return; }
    if (level >= 2 && !/Security|ERROR: Extension|^graphics context (lost|restored)/.test(msg)) wrong(msg); });
  if (process.env.INJECT) { await win.loadURL('about:blank'); if (!win.webContents.debugger.isAttached()) win.webContents.debugger.attach(); await win.webContents.debugger.sendCommand('Page.enable'); await win.webContents.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(path.join(__dirname, process.env.INJECT), 'utf8') }); }
  // PIN=1: the same picture every run. Math.random is seeded before the game loads and art cars and other vehicles are held where they spawned, so two builds can be compared.
  if (process.env.PIN) { await win.loadURL('about:blank'); if (!win.webContents.debugger.isAttached()) win.webContents.debugger.attach(); await win.webContents.debugger.sendCommand('Page.enable'); await win.webContents.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{let a=${+process.env.PIN * 7919 | 0};Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})()` }); }
  const ROOT = `http://127.0.0.1:${process.env.PORT || 8792}/`, URL0 = ROOT + 'index.html' + (process.env.QUERY || ''), js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  // the game is up when its start button works: __game alone is there long before the shaders are
  const up = async () => { for (let i = 0; i < 120; i++) { if (await js(`!!window.__game&&!!document.querySelector('#go')&&!document.querySelector('#go').disabled`) === true) return true; await sleep(1000); } console.log('NOT READY after 120 s'); return false; };
  const FRESH = `localStorage.clear();localStorage.setItem('phoenix-dusty-city-intro-seen','1');${process.env.BOOT ? `localStorage.setItem('phoenix-dusty-city-settings-v1',JSON.stringify({gfx:'${process.env.BOOT}'}))` : ''}`;   // BOOT=low: the city is built at that level, as for a player who chose it earlier (GFX= only switches to a level once the game is up)
  // One start is enough: the settings are written on a small page of the same address first. TWICE=1 (and BATCH=ui) starts the game a second
  // time over the first, as a player's reload does; the first start is always let finish, because a page that goes in the middle of it takes its shaders along.
  const twice = batch === 'ui' || process.env.TWICE;
  if (!twice) { await win.loadURL(ROOT + 'test/gfx/package.json'); await js(FRESH); }
  page = 0; await win.loadURL(URL0);
  const shot = async name => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, name + '.png'), img.resize({ width: 1152 }).toPNG()); };
  await up();
  if (batch === 'ui') { await sleep(1500); await shot('ui-00-title'); }
  if (twice) { await js(FRESH); win.webContents.reload(); await sleep(4000); await up(); }
  if (batch === 'ui') { await sleep(1500); await shot('ui-01-start'); }
  for (let i = 0; i < 30; i++) { if (await js(`(()=>{if(!__game.state.started)__game.startGame(false);return __game.state.started})()`) === true) break; await sleep(1000); }
  if (process.env.PIN) await js(`(()=>{const g=__game,L=g.vehicles.map(v=>[v,v.g.position.clone(),v.heading]);const hold=()=>{for(const [v,p,h] of L){if(v.driven||v===g.P.vehicle||!v.g.parent)continue;v.g.position.copy(p);v.heading=h;v.speed=0;}requestAnimationFrame(hold);};requestAnimationFrame(hold);})()`);
  await sleep(2500);
  console.log('SETUP ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s', JSON.stringify(await js(`(()=>{const g=__game;g.settings.gfx='${GFX}';g.settings.fps=60;g.settings.fpsAsked=true;g.applySettings();g.fixPR(${PR});return{loadMs:g.loadMs|0,gfx:g.settings.gfx,dpr:window.devicePixelRatio,gl:(()=>{const gl=g.renderer.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})(),webgpu:!!navigator.gpu,ua:navigator.userAgent}})()`)));
  // memory held by the graphics process, in MB (a leak on the card shows only here)
  const mem = () => { try { const g = app.getAppMetrics().find(m => m.type === 'GPU'); const o = require('child_process').execFileSync('/usr/bin/footprint', [String(g.pid)], { encoding: 'utf8' }); return (o.match(/Footprint: ([\d.]+ \w+)/) || [])[1] || '?'; } catch (e) { return 'unknown'; } };
  if (process.env.RESIZE) {   // resize RESIZE times and look at the next pictures that reach the screen: is one of them black, and does Chrome complain?
    await js(`__game.state.landed=true;__game.P.pos.set(0,0,80);0`); let dark = 0, n = 0, low = 999, after = 0; const e0 = errs.length;
    const on = (_e, _r, im) => { const b = im.toBitmap(), k = b.length / 4; let sum = 0, c = 0; for (let i = 0; i < k; i += 997) { sum += b[i * 4] + b[i * 4 + 1] + b[i * 4 + 2]; c++; } const m = sum / c / 3; n++; low = Math.min(low, m); if (m < 12) { dark++; if (errs.length > e0) after++; } }; win.webContents.on('paint', on);
    for (let i = 0; i < +process.env.RESIZE; i++) { await js(`__game.fixPR(${i & 1 ? 1.5 : 1});0`); await sleep(130); } await sleep(500); win.webContents.off('paint', on);
    console.log('RESIZE', JSON.stringify({ pictures: n, dark, darkAfterError: after, darkest: +low.toFixed(1), errors: errs.length - e0 })); app.quit(); return; }
  if (process.env.EVAL_FILE) {   // one script, or several with commas between them
    let views = false; for (const f of process.env.EVAL_FILE.split(',')) { if (f === 'views') { views = true; continue; } if (/^sleep:/.test(f)) { await sleep(+f.slice(6) * 1000); continue; } if (/^shot:/.test(f)) { await shot(f.slice(5)); continue; }   // sleep:70 waits, shot:name saves a picture: for what goes on over a reload; views: go on with the pictures afterwards
      const r = await js(fs.readFileSync(path.join(__dirname, f), 'utf8')); console.log('RESULT', f, typeof r === 'string' ? r : JSON.stringify(r, null, 1)); console.log('GPU MEMORY after', f, mem()); }
    if (!views) { done(); return; } }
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
    done(); return;
  }
  const AT = /@/.test(process.env.ONLY || '');
  for (const tod0 of AT ? [TODS[0]] : TODS) {
  const list = VIEWS.filter((v, i) => !(/^moon/.test(v.name) && tod0 !== TODS[TODS.length - 1]) && (process.env.ONLY ? process.env.ONLY.split(',').includes(v.name) : !v.only && (half === 'A' ? i % 2 === 0 : i % 2 === 1)) && !(v.skip || []).includes(tod0));
  // ONLY=burn@night,storm-front@day,bike-dust@gold: several times of day in one run, in the order asked for
  if (AT) { list.length = 0; for (const o of process.env.ONLY.split(',')) { const [n, t] = o.split('@'), v = VIEWS.find(v => v.name === n); if (v) list.push(Object.assign({}, v, { tod: t || TODS[0] })); else console.log('NO VIEW', n); } }
  for (const s of list) { const tod = s.tod || tod0;
    const r = await js(prep(s, TIMES[tod])); console.log('ARRIVE', s.name, ((Date.now() - T0) / 1000).toFixed(1) + ' s');
    await sleep(+process.env.WAIT || s.wait || 3800); if (s.after) { await js(s.after); await sleep(1200); }
    // AB=1 (needs QUERY='?gfxkeep'): one frozen moment drawn with the batches and without them; prints how many pixels differ and saves both and the difference
    if (process.env.AB) {
      await js(`(()=>{const n=performance.now.bind(performance),t=n();__game.state.paused=true;performance.now=()=>t;})()`); await sleep(1500); const A = await win.webContents.capturePage(); const st = await js('JSON.stringify([__game.BT.stats(),__game.VFX.stats(),__game.WALK.stats(),__game.renderer.info.render.calls])');
      await js('__game.BT.bypass(true);__game.VFX.bypass(true);__game.WALK.bypass(true);0'); await sleep(2500); const B = await win.webContents.capturePage(); await js('__game.BT.bypass(false);__game.VFX.bypass(false);__game.WALK.bypass(false);0'); await sleep(1200); const A2 = await win.webContents.capturePage();
      const a = A.toBitmap(), b = B.toBitmap(), c = A2.toBitmap(), d = Buffer.alloc(a.length), sz = A.getSize(); let big = 0, noise = 0, sum = 0; for (let i = 0; i < a.length; i += 4) { const e = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])), f = Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2])); sum += e; if (e > 20) big++; if (f > 20) noise++; d[i] = d[i + 1] = d[i + 2] = Math.min(255, e * 4); d[i + 3] = 255; }
      const px = a.length / 4, W = Math.round(Math.sqrt(px * sz.width / sz.height)), H = Math.round(px / W); for (const [n, im] of [['batched', A], ['plain', B], ['diff', require('electron').nativeImage.createFromBitmap(d, { width: W, height: H })]]) fs.writeFileSync(path.join(OUT, `ab-${tod}-${s.name}-${n}.png`), im.resize({ width: 1152 }).toPNG());
      console.log('AB', s.name, tod, 'changed pixels %', (big / px * 100).toFixed(3), 'noise %', (noise / px * 100).toFixed(3), 'mean', (sum / px).toFixed(3), st);
      await js('delete performance.now;__game.state.paused=false;0'); await sleep(500); continue;
    }
    // HOURS=18.2,18.6,19: the same view at each of these hours, pictures only
    if (process.env.NOMEASURE) { if (s.kick) { await js(s.kick); await sleep(s.kickWait || 200); } for (let i = 1; i < +(process.env.SEQ || 1); i++) { await shot(`${tod}-${s.name}-s${i}`); await sleep(+process.env.GAP || s.gap || 220); } await shot(`${tod}-${s.name}`); if (s.end) await js(s.end); continue; }   // NOMEASURE=1: pictures only
    if (process.env.HOURS) { for (const h of process.env.HOURS.split(',')) { await js(`__game.state.time=${h};0`); await sleep(1600); await shot(`${s.name}-${h}`); } continue; }
    const m = await js(MEASURE);
    if (process.env.TRACE) {   // what the page's main thread does besides the game's own code (layout, painting, garbage): total ms per frame by event
      const T = require('electron').contentTracing, n0 = await js('__game.renderer.info.render.frame'), f = `new Promise(r=>{let n=0;const t=performance.now(),k=()=>{n++;performance.now()-t<3000?requestAnimationFrame(k):r(n)};requestAnimationFrame(k)})`;
      await T.startRecording({ included_categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'blink', 'cc', 'toplevel'] }); const n = await js(f); const file = await T.stopRecording(); void n0;
      const E = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents, pid = win.webContents.getOSProcessId(), main = E.find(e => e.pid === pid && e.name === 'thread_name' && e.args.name === 'CrRendererMain').tid, X = E.filter(e => e.pid === pid && e.tid === main && e.ph === 'X' && e.dur).sort((a, b) => a.ts - b.ts || b.dur - a.dur), tot = {}, own = {}, st = [];
      for (const e of X) { while (st.length && st[st.length - 1].ts + st[st.length - 1].dur <= e.ts) st.pop(); if (st.length) own[st[st.length - 1].name] -= e.dur; own[e.name] = (own[e.name] || 0) + e.dur; if (!st.some(q => q.name === e.name)) tot[e.name] = (tot[e.name] || 0) + e.dur; st.push(e); }
      const show = O => Object.entries(O).sort((a, b) => b[1] - a[1]).slice(0, 28).map(([k, v]) => (v / 1000 / n).toFixed(2) + ' ' + k).join('\n'); console.log('TRACE frames ' + n + '\nTOTAL\n' + show(tot) + '\nOWN\n' + show(own)); fs.unlinkSync(file);
    }
    // how fast is this Mac right now? The same sum in the page, best of 6: about 17 on a rested M2. A hot, busy or battery-saving Mac shows more, and every ms above grows with it.
    m.probe = await js(`(()=>{let b=1e9;for(let k=0;k<6;k++){const t=performance.now();let a=k;for(let i=0;i<1.2e7;i++)a=Math.imul(a^i,16777619)+i|0;b=Math.min(b,performance.now()-t);window.__pr=a;}return +b.toFixed(1);})()`);
    if (process.env.PROFILE) {   // where the main thread's time goes: self and total ms per frame by function
      const D = win.webContents.debugger; if (!D.isAttached()) D.attach(); await D.sendCommand('Profiler.enable'); await D.sendCommand('Profiler.setSamplingInterval', { interval: 200 });
      await D.sendCommand('Profiler.start'); const f0 = await js('__game.renderer.info.render.frame'); await sleep(3000); const f1 = await js('__game.renderer.info.render.frame'); const { profile: P } = await D.sendCommand('Profiler.stop');
      const N = new Map(P.nodes.map(n => [n.id, n])), self = new Map(), par = new Map(); for (const n of P.nodes) for (const c of n.children || []) par.set(c, n.id); P.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + P.timeDeltas[i] / 1000));
      const name = n => (n.callFrame.functionName || '(anon)') + ' ' + n.callFrame.url.split('/').pop().replace(/\?.*/, '') + ':' + (n.callFrame.lineNumber + 1) + ':' + n.callFrame.columnNumber, S = {}, T = {};
      for (const [id, ms] of self) { S[name(N.get(id))] = (S[name(N.get(id))] || 0) + ms; const seen = new Set(); for (let q = id; q; q = par.get(q)) { const k = name(N.get(q)); if (!seen.has(k)) { seen.add(k); T[k] = (T[k] || 0) + ms; } } }
      const wall = (P.endTime - P.startTime) / 1000, frames = (await js('0'), wall / m.ms), top = (O, n) => Object.entries(O).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => (v / frames).toFixed(2) + '  ' + k).join('\n');
      console.log('SELF ms/frame\n' + top(S, 70) + '\nTOTAL ms/frame\n' + top(T, 170)); void f0; void f1;
    }
    // a view's kick starts something short-lived; SEQ=6 saves that many pictures in a row (GAP or the view's gap in ms apart) to judge the motion
    if (s.kick) { await js(s.kick); await sleep(s.kickWait || 200); }
    if (process.env.SEQ) for (let i = 1; i < +process.env.SEQ; i++) { await shot(`${tod}-${s.name}-s${i}`); await sleep(+process.env.GAP || s.gap || 220); }
    console.log('SHOT', ((Date.now() - T0) / 1000).toFixed(1) + ' s'); await shot(`${tod}-${s.name}`); if (s.end) await js(s.end);
    console.log('ROW', JSON.stringify(Object.assign({ view: s.name, tod, ok: r, gpuMem: mem() }, m)));
  }
  }
  done();
});
