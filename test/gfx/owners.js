// Who owns the draw calls? Per view: main and shadow calls by owner, plus ms per piece of housekeeping (needs QUERY='?gfxdebug').
(async()=>{const g=__game,S=g.state,r=g.renderer,sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};
g.settings.gfx='high';g.settings.fps=60;g.applySettings();g.fixPR(1.5);
const cars=new Set(g.artCars.map(v=>v.g));
const cache=new WeakMap();
const tagOf=(o,mat)=>{let c=cache.get(o);if(c)return c;let own=null,p=o,top=o;const path=[];while(p&&p.type!=='Scene'){if(cars.has(p))own='artcar';if(p.userData&&p.userData.char)own=own||'character';if(p.name)path.push(p.name);top=p;p=p.parent;}
 if(o.isSprite)own='sprite:'+(own||'world');else if(o.isInstancedMesh)own='instanced';else if(o.isSkinnedMesh)own='character';
 if(!own){const u=o.userData||{},keys=Object.keys(u).slice(0,4).join(',');own=(o.parent&&o.parent.type==='Scene'?'root':'child')+(o.isPoints?':points':o.isLine?':line':'')+(mat.map?':textured':':plain')+(keys?' {'+keys+'}':'')+(path[0]?' '+path[0].slice(0,18):'');}
 cache.set(o,own);return own;};
let T=null;const orig=r.renderBufferDirect.bind(r);
r.renderBufferDirect=function(cam,sc,geo,mat,obj,grp){if(T){const sh=mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial;const k=(sh?'S ':'M ')+tagOf(obj,obj.material&&!Array.isArray(obj.material)?obj.material:mat);T[k]=(T[k]||0)+1;}return orig(cam,sc,geo,mat,obj,grp);};
const place=(fn,time)=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;fn();S.time=time;S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;};
const V=[['man',()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);},23],['street',()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);},13],['burners',()=>{const c=g.soundCamps[0];g.P.pos.set(c.pos.x+4,0,c.pos.z+9);g.cam(2.2,.1,4.5);},13]];
for(const [n,fn,t] of V){place(fn,t);await sl(3200);window.__gfxT=null;await sl(1500);const G=window.__gfxT;const ms={};if(G)for(const k in G)if(k!=='n')ms[k]=+(G[k]/G.n).toFixed(2);
 T={};const N=15;let c=0;await new Promise(res=>{const f=()=>{if(++c<N)requestAnimationFrame(f);else res();};requestAnimationFrame(f);});const t2=T;T=null;
 const rows=Object.entries(t2).map(([k,v])=>[k,Math.round(v/N)]).filter(x=>x[1]>3).sort((a,b)=>b[1]-a[1]);
 out[n+'@'+t]={ms,main:rows.filter(x=>x[0][0]==='M').slice(0,22).map(x=>x[1]+'  '+x[0].slice(2)),shadow:rows.filter(x=>x[0][0]==='S').slice(0,10).map(x=>x[1]+'  '+x[0].slice(2))};}
return out;})()
