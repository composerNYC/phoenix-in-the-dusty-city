// True cost of a frame, free of the 60 fps clock: the game's own frame function is run back to back. js = main thread only;
// all = the same with the graphics card waited for (a 1-pixel read). "early": 4 s after arriving (far city still being prepared),
// then again 15 s later. At night also with a quarter of the pixels and without the shadow redraw. Works on old and new builds. PIN=1.
(async()=>{const g=__game,S=g.state,r=g.renderer,gl=r.getContext(),sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};
g.settings.gfx='high';g.settings.fps=60;g.applySettings();g.fixPR(1.5);const med=a=>+a.slice().sort((x,y)=>x-y)[a.length>>1].toFixed(1),raf=window.requestAnimationFrame,px=new Uint8Array(4);
const grab=()=>new Promise(res=>{window.requestAnimationFrame=cb=>{if(/frame/.test(cb.name)){window.requestAnimationFrame=raf;res(cb);return 0;}return raf(cb);};});
const bench=async(n=60)=>{clear();await sl(100);const cb=await grab();let t=performance.now();const J=[],A=[];window.requestAnimationFrame=()=>0;r.info.autoReset=false;let calls=0;
 try{for(let i=0;i<n;i++){t=Math.max(t+17,performance.now()+17);r.info.reset();const a=performance.now();cb(t);const b=performance.now();calls=Math.max(calls,r.info.render.calls);J.push(b-a);if(i>=n/2){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);A.push(performance.now()-a);}else if(i%4===3)await sl(16);if(i===n/2-1){await sl(60);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}}}
 finally{window.requestAnimationFrame=raf;r.info.autoReset=true;raf(cb);}await sl(200);return{js:med(J.slice(0,n/2)),all:med(A),calls,at:[g.P.pos.x|0,g.P.pos.z|0,+S.time.toFixed(1),S.paused?'PAUSED':'',g.BT?'rows '+g.BT.stats().drawn+' walk '+Object.values(g.WALK.stats()):'',g.FU?'fused '+Object.values(g.FU.stats()):''].join()};};
const clear=()=>{const m=document.querySelector('#modal');if(m&&!m.hidden)document.querySelector('#mbtn').click();S.paused=false;};
const views={man:()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);},street:()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);},burners:()=>{const c=g.soundCamps[0];g.P.pos.set(c.pos.x+4,0,c.pos.z+9);g.cam(2.2,.1,4.5);}};
S.landed=true;if(S.quest===0)S.quest=1;g.clearAir();S.nextStorm=S.nextRain=1e9;
for(const n in views){clear();views[n]();S.time=23;await sl(4000);const o=out[n]={};o.early=await bench();await sl(15000);o.night=await bench();S.time=13;await sl(2500);o.day=await bench();S.time=23;await sl(2500);
 g.fixPR(.75);await sl(800);o.night_quarter_pixels=await bench();g.fixPR(1.5);if(!g.BT||location.search.includes('short'))continue;r.shadowMap.autoUpdate=false;await sl(300);o.night_no_shadow_pass=await bench();r.shadowMap.autoUpdate=true;}
out.tex=r.info.memory.textures;return out;})()
