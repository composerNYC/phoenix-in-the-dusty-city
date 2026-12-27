// How many WebGL calls a frame makes, by name, with the time spent in the slow ones, and the bytes sent. Works on old and new builds.
(async()=>{const g=__game,S=g.state,sl=ms=>new Promise(r=>setTimeout(r,ms)),gl=g.renderer.getContext(),out={};g.settings.gfx='high';g.applySettings();S.landed=true;if(S.quest===0)S.quest=1;S.nextStorm=S.nextRain=1e9;g.clearAir();
const V={man:()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);},street:()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);}};
for(const v in V){V[v]();S.time=23;await sl(6000);const C={},T={},B={};const names=[];for(const k in gl)if(typeof gl[k]==='function')names.push(k);
 for(const k of names){const f=gl[k];gl[k]=function(...a){C[k]=(C[k]||0)+1;if(/Data|SubImage|SubData/.test(k)){const d=a.find(x=>x&&x.byteLength);if(d)B[k]=(B[k]||0)+d.byteLength;}const t=performance.now(),r=f.apply(gl,a);T[k]=(T[k]||0)+performance.now()-t;return r;};}
 const f0=g.renderer.info.render.frame;let n=0;while(n<90){await new Promise(r=>requestAnimationFrame(r));n++;}for(const k of names)delete gl[k];
 out[v]={total:Math.round(Object.values(C).reduce((a,b)=>a+b)/n),calls:Object.entries(C).sort((a,b)=>b[1]-a[1]).slice(0,22).map(([k,c])=>k+' '+(c/n).toFixed(1)).join(', '),slow:Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,c])=>k+' '+(c/n).toFixed(2)+' ms').join(', '),kb:Object.entries(B).map(([k,b])=>k+' '+Math.round(b/n/1024)+' KB').join(', ')};}
return out;})()
