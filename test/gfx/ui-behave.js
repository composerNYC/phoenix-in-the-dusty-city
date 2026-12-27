// Does the interface still behave? EVAL_FILE=ui-behave.js test/gfx/run.sh : every line must be true.
(async()=>{const g=__game,S=g.state,$=q=>document.querySelector(q),sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};
const key=(code,type='keydown')=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code.replace('Key','').toLowerCase(),bubbles:true}));
const down=el=>el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));
if(!$('#modal').hidden)$('#mbtn').click();
out.menuGaveBack=!g.MENU.S.on&&g.camera.fov!==36&&Math.abs(g.player.g.position.y-33)>1;out.time=S.time.toFixed(2);
g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;g.P.pos.set(0,0,80);S.time=13;S.nextStorm=1e9;await sl(15000);
out.hintsGone=$('#keys').hidden||$('#keys').classList.contains('off');out.ticketClosed=$('#tl .quest').classList.contains('mini');
key('Slash');await sl(700);out.allKeys=$('#keys').classList.contains('all')&&!$('#keys').classList.contains('off');out.ticketOpen=!$('#tl .quest').classList.contains('mini');
g.openPause();await sl(200);out.pauseOpen=!$('#pause').hidden;out.fps=/\d+ frames/.test($('#fpsNow').textContent);out.controlsInPause=$('#pauseCtl').textContent.length>300;
$('#setFlash').click();await sl(100);out.reduced=g.settings.flash==='reduced'&&document.body.classList.contains('calm')&&$('#startFlash').checked&&JSON.stringify(localStorage).includes('reduced');
$('#setFlash').click();out.fullAgain=g.settings.flash==='full'&&!document.body.classList.contains('calm');
$('#setFlash').focus();out.focusable=document.activeElement===$('#setFlash');$('#pResume').click();await sl(300);out.resumed=$('#pause').hidden&&!S.paused;
g.handleKey('KeyM');await sl(500);out.mapOpen=S.mapOpen&&!$('#gpsPanel').hidden;const rows=$('#gpsPanel').querySelectorAll('.gp-row[data-id]');out.rows=rows.length;
const r=[...rows].find(q=>/Temple/.test(q.textContent));down(r);await sl(400);out.route=g.GPS.dest()&&g.GPS.dest().name==='The Temple'&&!!$('.gp-route');
down($('#gpsPanel [data-cat=main]'));await sl(100);out.filter=$('#gpsPanel [data-cat=main]').classList.contains('off');down($('#gpsPanel [data-cat=main]'));
const V=g.GPS.view(),r0=V.r;down($('#gpsPanel [data-act=in]'));out.zoom=V.r<r0;down($('#gpsPanel [data-act=me]'));out.centre=Math.abs(V.x-g.P.pos.x)<2;
const m=$('#mm').getBoundingClientRect(),pe=(t,x,y,b)=>$('#mm').dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,buttons:b,pointerId:1}));$('#mm').setPointerCapture=()=>{};await sl(200);g.GPS.stop(true);
pe('pointerdown',m.left+40,m.top+m.height-60,1);pe('pointerup',m.left+40,m.top+m.height-60,0);await sl(200);out.pin=!!g.GPS.dest();
const x0=V.x;pe('pointerdown',m.left+200,m.top+200,1);pe('pointermove',m.left+260,m.top+200,1);pe('pointerup',m.left+260,m.top+200,0);out.pan=V.x<x0;
g.GPS.stop(true);down($('#gpsPanel [data-act=close]'));await sl(200);out.mapClosed=!S.mapOpen;
g.openPhone();await sl(200);for(const t of ['Jobs','Rides','Wear','Shop','Eggs','Stats']){$('#tab'+t).click();out['tab'+t]=$('#phBody').textContent.length>40&&!/undefined|NaN/.test($('#phBody').textContent);}$('#phClose').click();out.phoneClosed=$('#phone').hidden;
let n=0,c=0;const t0=performance.now();const d=HTMLElement;g.handleKey('KeyM');await sl(300);const f0=performance.now();let fr=0;await new Promise(q=>{const L=()=>{if(performance.now()-f0>2000)return q();fr++;requestAnimationFrame(L);};L();});out.mapFps=Math.round(fr/2);g.handleKey('KeyM');
const bad=Object.keys(out).filter(k=>out[k]===false);return {FAILED:bad,out};})()
