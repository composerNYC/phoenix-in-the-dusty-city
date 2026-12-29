// Models leave the graphics card after a minute out of sight (batch.js rest/fetch). This looks at art cars, a master piece and a
// dream figure, goes away for 75 s, then comes back at 45 m/s, and says how long the longest frames were, where each full model came
// up, and whether any was shown before all of it was there. Run: EVAL_FILE=back.js test/gfx/run.sh
(async()=>{const g=__game,S=g.state,BT=g.BT,sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();
S.landed=true;if(S.quest===0)S.quest=1;S.time=13;S.nextStorm=S.nextRain=1e9;S.dust=S.rain=0;g.clearAir();
const T=[];for(const v of g.artCars.slice(0,6))T.push({n:v.name,pos:v.pos,root:v.lod?v.lod.near:v.g,up:()=>v.lod?v.lod.near.visible&&!v.g._far:!v.g._far,v});
for(const m of g.masters.pieces.slice(0,2))T.push({n:'master',pos:m.b.g.position,root:m.b.g,up:()=>!m.b.g._far&&m.b.g.visible});
for(const b of g.dali.all.slice(0,3))T.push({n:'dali',pos:b.g.position,root:b.g,up:()=>!b.g._far&&b.g.visible});
const at=(p,d,h)=>{g.P.pos.set(p.x+Math.sin(h)*d,0,p.z+Math.cos(h)*d);g.cam(h+Math.PI,.12,9);};
const gaps=root=>{let n=0,all=0;root.traverse(o=>{if(!o.isMesh||!o._b||!o.visible||o.material.transparent)return;for(const q of o._b.many||[o._b]){if(!q.e&&!(q.g&&q.g._bt))continue;all++;if(!q.e||q.e.dead)n++;}});return [n,all];};
for(const t of T){if(t.v)t.v.parked=true;at(t.pos,25,0);await sl(2500);}
const r0=BT.stats().rested||0;g.P.pos.set(0,0,-1500);await sl(76000);out.restedVertices=(BT.stats().rested||0)-r0;out.rows=[];
for(const t of T){at(t.pos,300,0);await sl(2500);const g0=gaps(t.root),dts=[];let d=300,last=performance.now(),upAt=null,hole=0,holeAt=0;
  while(d>12){await new Promise(r=>requestAnimationFrame(r));const n=performance.now(),dt=n-last;last=n;dts.push(dt);d-=.045*Math.min(50,dt);at(t.pos,d,0);if(t.up()){if(upAt===null)upAt=Math.round(d);const q=gaps(t.root);if(q[0]){hole=Math.max(hole,q[0]);holeAt=holeAt||Math.round(d);}}}
  dts.sort((a,b)=>b-a);out.rows.push(t.n+': gone '+g0.join('/')+', up at '+upAt+' m, parts not there when shown '+hole+(hole?' at '+holeAt+' m':'')+', longest frames '+dts.slice(0,4).map(x=>x.toFixed(0)).join(' ')+' ms, median '+dts[dts.length>>1].toFixed(1));}
// and the hardest case: gone again, then set down right beside one
g.P.pos.set(0,0,-1500);await sl(76000);for(const t of [T[0],T[6],T[8]]){if(!t)continue;at(t.pos,14,0);let last=performance.now(),w=[];for(let i=0;i<40;i++){await new Promise(r=>requestAnimationFrame(r));const n=performance.now();w.push(n-last);last=n;}w.sort((a,b)=>b-a);out.rows.push('jump to '+t.n+': longest frames '+w.slice(0,4).map(x=>x.toFixed(0)).join(' ')+' ms');}
return out;})()
