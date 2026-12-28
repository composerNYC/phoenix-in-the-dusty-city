// The art track in the real game, day and night, in one offscreen run: blasters in hand, art cars, the three gardens, DJ Stadenco's bus.
// usage: RUNNER=arttour [ONLY=guns,cars,pieces,mirage,bus,hash] [TODS=day,night] [GFX=high] OUT=shots-tour test/gfx/run.sh   (never shows a window)
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, x => { console.log('RUNNER FAILED', x && x.stack || x); require('electron').app.exit(1); });   // a runner that stays up after a mistake keeps the lock
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const E = process.env, OUT = path.join(__dirname, '..', '..', E.OUT || 'shots-tour'); fs.mkdirSync(OUT, { recursive: true });
app.setPath('userData', path.join(__dirname, '..', 'ud')); if (app.dock) app.dock.hide();
const sleep = ms => new Promise(r => setTimeout(r, ms)), want = k => !E.ONLY || E.ONLY.split(',').includes(k);
const GUNS = (E.GUNS || 'splatter,starry,dots,pow,clock,glitter,bubble,neon,firework,cubist').split(',');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } }); win.webContents.setFrameRate(60);
  const errs = []; win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2 && !/Security|ERROR:/.test(msg)) errs.push(msg.replace(/\s+/g, ' ').slice(0, 700)); });
  if (E.BLOCK) win.webContents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: d.url.includes(E.BLOCK) })); // BLOCK=artcars0.js shows the stand-ins
  const js = s => win.webContents.executeJavaScript(s).catch(e => 'ERR ' + e.message);
  await win.loadURL(`http://127.0.0.1:${E.PORT}/index.html${E.QUERY || ''}`);
  for (let i = 0; i < 60 && !(await js('!!window.__game')); i++) await sleep(1000);
  if (!(await js('!!window.__game'))) { console.log('NOT LOADED', JSON.stringify(errs.slice(0, 8))); app.quit(); return; }
  await js(`localStorage.clear();localStorage.setItem('phoenix-dusty-city-intro-seen','1')`); await win.webContents.reload(); await sleep(4000);
  for (let i = 0; i < 60 && !(await js('!!window.__game')); i++) await sleep(1000);
  for (let i = 0; i < 40; i++) { if (await js(`(()=>{if(!__game.state.started)__game.startGame(false);return __game.state.started})()`) === true) break; await sleep(1000); }
  if (await js('!!(window.__game&&__game.state.started)') !== true) { console.log('NOT LOADED', JSON.stringify(errs.slice(0, 8))); app.quit(); return; }
  await sleep(2500);
  if (want('meshes')) console.log('MESHES', JSON.stringify(await js(`__game.artCars.slice(0,${E.N || 4}).map(v=>{let n=0,near=0;v.g.updateMatrixWorld(true);v.g.traverse(o=>{if(o.isMesh||o.isLine||o.isSprite||o.isPoints)n+=Array.isArray(o.material)?o.material.length:1;});return [v.name,n];})`)));
  if (want('hash')) console.log('HASH', JSON.stringify(await js(fs.readFileSync(path.join(__dirname, '..', 'worldhash.js'), 'utf8'))));
  await js(`(()=>{const g=__game;g.settings.gfx='${E.GFX || 'high'}';g.settings.fps=60;g.settings.fpsAsked=true;g.fpsMon.on=false;g.applySettings();g.fixPR(1);document.body.classList.add('photo');
    // a free camera: the game keeps its own, only the picture is taken from somewhere else
    const c=g.camera,up=Object.getPrototypeOf(c).updateMatrixWorld;c.updateMatrixWorld=function(f){const F=window.__free;if(F){this.position.set(...F.p);this.lookAt(...F.t);}return up.call(this,f);};
    window.__at=(x,z,yaw,dist,h,ty)=>{window.__free={p:[x+Math.sin(yaw)*dist,h,z+Math.cos(yaw)*dist],t:[x,ty,z]};};
    window.__calls=()=>new Promise(r=>{const R=g.renderer;R.info.autoReset=false;R.info.reset();requestAnimationFrame(()=>requestAnimationFrame(()=>{const n=R.info.render.calls;R.info.autoReset=true;r(n);}));});return 1})()`);
  const prep = (time) => js(`(()=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();const g=__game,S=g.state;g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;g.setWanted(0);S.time=${time};S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;S.rain=0;S.rainTarget=0;return 1})()`);
  const shot = async (name) => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, name + '.png'), img.resize({ width: 960 }).toPNG()); };
  for (const tod of (E.TODS || 'day,night').split(',')) {
    const T = tod === 'day' ? 13 : 23; await prep(T); await sleep(1500);
    if (want('guns')) { await js(`(()=>{const g=__game,q=g.dali.phone.pos;g.P.pos.set(q.x+10,0,q.z+7);return 1})()`); await sleep(6000); } // let the ground around the player settle
    if (want('guns')) for (const id of GUNS) {
      await js(`(()=>{const g=__game,q=g.dali.phone.pos;g.P.pos.set(q.x+10,0,q.z+7);window.__free=null;g.cam(2.6,.02,3);if(!g.state.weapons.includes('${id}'))g.giveWeapon('${id}');g.equip('${id}',true);document.querySelectorAll('.stunt,#stunt,#toast').forEach(e=>e.style.visibility='hidden');return 1})()`); await sleep(900);
      const r = await js(`(()=>{const g=__game,W=g.W,b=W.gun&&W.gun.g;if(!b)return 'none';const v=b.getWorldPosition(b.position.clone()),y=g.player.g?g.player.g.rotation.y:g.P.heading,a=y+${E.GUNYAW || -1.05};window.__free={p:[v.x+Math.sin(a)*2.1,v.y+.3,v.z+Math.cos(a)*2.1],t:[v.x+Math.sin(y)*.22,v.y-.02,v.z+Math.cos(y)*.22]};return 1})()`); await sleep(450);
      await shot(`${tod}-gun-${id}`); if (r !== 1) console.log('gun', id, r);
    }
    await js(`__game.holster();window.__free=null`);
    if (want('cars')) for (let i = 0; i < 24; i++) { if (E.CARS && !E.CARS.split(',').includes(String(i))) continue;
      const r = await js(`(()=>{const g=__game,all=g.artCars,seen=new Set(),L=all.filter(v=>{const k=v.type||v.name;if(seen.has(k))return false;seen.add(k);return true;}),v=L[${i}];if(!v)return 0;v.nextPoof=99;const h=v.heading||0,x=v.pos.x,z=v.pos.z;g.P.pos.set(x+Math.sin(h+.7)*16,0,z+Math.cos(h+.7)*16);window.__at(x,z,h+.7,15,5.2,2.6);return v.name+'|'+(v.type||'')})()`); if (!r) break; await sleep(E.SLOW ? 1600 : 800);
      console.log('CAR', tod, i, r, await js('__calls()')); await shot(`${tod}-car-${String(i).padStart(2, '0')}`);
    }
    if (want('pieces')) for (let i = 0; i < 40; i++) {
      const r = await js(`(()=>{const g=__game,m=g.masters.pieces.filter(m=>/^(pic|dali)_/.test(m.def.id))[${i}];if(!m)return 0;const o=m.pos,h=m.b.g.rotation.y+.35;g.P.pos.set(o.x+Math.sin(h)*13,0,o.z+Math.cos(h)*13);window.__at(o.x,o.z,h,Math.max(13,m.r*1.9),3.6,3);return m.def.id})()`); if (!r) break; await sleep(900);
      console.log('PIECE', tod, i, r, await js('__calls()')); await shot(`${tod}-piece-${String(i).padStart(2, '0')}`);
    }
    if (want('mirage')) for (const [n, sel, d, hy] of [['lighthouse', 'elephants[0]', 34, 11], ['camel', 'giraffes[0]', 17, 4], ['dial', 'clocks[0]', 9, 2.4], ['radio', 'phone', 8, 1.6], ['sofa', 'lips[0]', 10, 1.4], ['doors', 'eyes[0]', 14, 5], ['carpet', 'spirits[0]', 11, 3], ['owl', 'venus', 10, 2.5], ['walker', 'walkers[0]', 6, 1.4]]) {
      const r = await js(`(()=>{const g=__game,d=g.dali.${sel};if(!d)return 0;const G=d.g||d.b&&d.b.g||d,o=G.position||d.pos,h=(G.rotation?G.rotation.y:0)+.4;g.P.pos.set(o.x+Math.sin(h)*${d}*.8,0,o.z+Math.cos(h)*${d}*.8);window.__at(o.x,o.z,h,${d},${hy}+1,${hy});return 1})()`); await sleep(1100);
      console.log('MIRAGE', tod, n, r, await js('__calls()')); if (r === 1) await shot(`${tod}-mirage-${n}`);
    }
    if (want('bus')) { for (const [n, yaw, d, h] of [['front', .55, 24, 6], ['party', 2.5, 22, 11]]) {
      const r = await js(`(()=>{const g=__game,v=g.artCars.find(v=>/stadenco/i.test((v.name||'')+(v.type||'')))||g.SB.bus;if(!v)return 0;v.nextPoof=99;const h=v.heading||0;g.P.pos.set(v.pos.x+Math.sin(h+${yaw})*14,0,v.pos.z+Math.cos(h+${yaw})*14);window.__at(v.pos.x,v.pos.z,h+${yaw},${d},${h},5.5);return 1})()`); await sleep(1600);
      console.log('BUS', tod, n, r, await js('__calls()')); await shot(`${tod}-bus-${n}`); }
      // how fast does the picture's brightness swing while the show runs? opposing changes over 10% in any one second (rule: 3)
      const f = await js(`new Promise(res=>{const g=__game,c=document.createElement('canvas');c.width=48;c.height=30;const x=c.getContext('2d',{willReadFrequently:true}),L=[];const t0=performance.now();g.SB.fx('drop',1);[2500,3200,3900].forEach(t=>setTimeout(()=>g.SB.fx('flash'),t));setTimeout(()=>g.SB.fx('strobe'),4600);const el=g.renderer.domElement;(function k(){requestAnimationFrame(()=>{x.drawImage(el,0,0,48,30);const d=x.getImageData(0,0,48,30).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11;L.push([performance.now()-t0,s/1440/255]);if(performance.now()-t0<8000)k();else{let lo=L[0][1],hi=lo,dir=0,ev=[];for(const [t,v] of L){lo=Math.min(lo,v);hi=Math.max(hi,v);if(dir!==1&&v-lo>.1*Math.max(lo,.05)){dir=1;ev.push(t);hi=v;}else if(dir!==-1&&hi-v>.1*hi){dir=-1;ev.push(t);lo=v;}}let mx=0;for(const t of ev)mx=Math.max(mx,ev.filter(q=>q>=t&&q<t+1000).length);res({frames:L.length,min:Math.min(...L.map(l=>l[1])).toFixed(3),max:Math.max(...L.map(l=>l[1])).toFixed(3),swings:ev.length,at:ev.map(t=>Math.round(t)),worstSecond:mx});}});})();})`); console.log('FLASH', tod, JSON.stringify(f)); await js(`__game.SB.fx('drop',1)`); await sleep(500); await shot(`${tod}-bus-drop`); }
  }
  console.log('ERRORS', JSON.stringify([...new Set(errs)].slice(0, 12))); app.quit();
});
