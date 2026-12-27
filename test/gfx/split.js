(async()=>{const g=__game,S=g.state,r=g.renderer;const sl=ms=>new Promise(r=>setTimeout(r,ms));const out={};
g.settings.gfx='high';g.settings.fps=60;g.applySettings();g.fixPR(1.5);
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return +b[Math.floor(b.length/2)].toFixed(2);};
const place=(fn,time)=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;fn();S.time=time;S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;};
let acc=null;const oR=r.render.bind(r);r.render=function(sc,cam){const t=performance.now();const depth=acc?acc.depth++:0;try{return oR(sc,cam);}finally{if(acc){acc.depth--;if(depth===0){const d=performance.now()-t;if(sc===g.scene){acc.scene+=d;acc.sceneN++;}else{acc.other+=d;acc.otherN++;}}}}};
const sm=r.shadowMap,oS=sm.render.bind(sm);sm.render=function(a,b,c){const t=performance.now();try{return oS(a,b,c);}finally{if(acc)acc.shadow+=performance.now()-t;}};
const raf=window.requestAnimationFrame;
const run=async()=>{const F=[];window.requestAnimationFrame=cb=>raf(t=>{acc={scene:0,sceneN:0,other:0,otherN:0,shadow:0,depth:0};const a=performance.now();try{cb(t);}finally{const tot=performance.now()-a;if(acc.sceneN)F.push({tot,scene:acc.scene,shadow:acc.shadow,post:acc.other,postN:acc.otherN,sceneN:acc.sceneN});acc=null;}});
  await sl(3000);window.requestAnimationFrame=raf;await sl(100);
  return {frames:F.length,callbackMs:med(F.map(f=>f.tot)),sceneRenderMs:med(F.map(f=>f.scene)),ofWhichShadowMs:med(F.map(f=>f.shadow)),postPassesMs:med(F.map(f=>f.post)),postPassCount:med(F.map(f=>f.postN)),sceneRenders:med(F.map(f=>f.sceneN)),restOfFrameJsMs:med(F.map(f=>f.tot-f.scene-f.post))};};
const views=[['man',()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);}],['camp-street',()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);}],['lake',()=>{const L=g.LK._dbg.LAKE;g.P.pos.set(L.cx+150,0,L.cz+150);g.cam(0,.12,9);}]];
for(const [name,fn] of views)for(const time of [13,23]){place(fn,time);await sl(3000);out[name+'@'+time]=await run();}
return out;})()
