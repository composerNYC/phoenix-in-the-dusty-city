(async()=>{const g=__game,S=g.state,r=g.renderer,gl=r.getContext();const sl=ms=>new Promise(r=>setTimeout(r,ms));const out={};
g.settings.gfx='high';g.settings.fps=60;g.applySettings();g.fixPR(1.5);
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return +b[Math.floor(b.length/2)].toFixed(2);};
const place=(fn,time)=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;fn();S.time=time;S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;g.cam(0,.12,9);};
const rafMs=async(ms)=>new Promise(res=>{const d=[];let l=performance.now(),t0=l;function f(){const n=performance.now();d.push(n-l);l=n;if(n-t0<ms)requestAnimationFrame(f);else res(med(d.slice(1)));}requestAnimationFrame(f);});
for(const [name,fn] of [['man',()=>g.P.pos.set(0,0,80)],['lake',()=>{const L=g.LK._dbg.LAKE;g.P.pos.set(L.cx+150,0,L.cz+150);}]]){
 for(const time of [13,23]){
  place(fn,time);await sl(3500);const o={};
  // 1. game logic only (no drawing)
  {const a=[];for(let i=0;i<40;i++){const t=performance.now();g.step(1,1/60);a.push(performance.now()-t);}o.updateMs=med(a);}
  // 2. main scene draw CPU (submit + finish), straight to the screen, no post
  {const a=[];for(let i=0;i<12;i++){const t=performance.now();r.setRenderTarget(null);r.render(g.scene,g.camera);gl.finish();a.push(performance.now()-t);}o.sceneDrawFinishMs=med(a);}
  {const a=[];for(let i=0;i<12;i++){const t=performance.now();r.setRenderTarget(null);r.render(g.scene,g.camera);a.push(performance.now()-t);}gl.finish();o.sceneDrawSubmitMs=med(a);}
  // 3. the same with shadows off
  {const en=r.shadowMap.enabled;r.shadowMap.enabled=false;const a=[];for(let i=0;i<12;i++){const t=performance.now();r.render(g.scene,g.camera);gl.finish();a.push(performance.now()-t);}o.noShadowFinishMs=med(a);r.shadowMap.enabled=en;}
  // 4. frame pacing at several resolutions
  for(const pr of [1.5,1,.75]){g.fixPR(pr);await sl(700);o['raf_pr'+pr]=await rafMs(1800);}
  g.fixPR(1.5);
  // 5. quality levels at their own resolution caps
  for(const [q,pr] of [['low',.75],['medium',1],['ultra',2]]){g.settings.gfx=q;g.applySettings();g.fixPR(pr);await sl(1500);o['raf_'+q]=await rafMs(1800);}
  g.settings.gfx='high';g.applySettings();g.fixPR(1.5);await sl(600);
  let vis=0,tot=0,sk=0;g.scene.traverse(x=>{if(x.isMesh){tot++;if(x.isSkinnedMesh)sk++;}});o.meshes=tot;o.skinned=sk;
  out[name+'@'+time]=o;}}
out.glMax={tex:gl.getParameter(gl.MAX_TEXTURE_SIZE)};out.mem=r.info.memory;
return out;})()
