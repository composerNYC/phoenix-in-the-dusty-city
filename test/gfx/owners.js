// Who owns the draw calls? Per view: main and shadow calls by the code line that put the thing in the scene, and why it is not
// merged; plus ms per piece of housekeeping. Needs QUERY='?gfxdebug'. PIN=1 keeps the art cars still. VIEWS=man,street,burners
(async()=>{const g=__game,S=g.state,r=g.renderer,sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};
g.settings.gfx='high';g.settings.fps=60;g.applySettings();g.fixPR(1.5);
const cars=new Set(g.artCars.map(v=>v.g)),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const why=(o,mat)=>{if(o._fused)return 'FUSED';if(o.isSkinnedMesh)return 'skinned';if(o.isInstancedMesh)return 'instanced';if(o.isSprite)return 'sprite';if(o.isPoints)return 'points';if(o.isLine)return 'line';
  const w=[];if(o._live)w.push('live');if(o._moved)w.push('moved');else for(let q=o.parent;q&&q.type!=='Scene';q=q.parent)if(q._moved&&q.parent&&q.parent.type!=='Scene'){w.push('under-moved');break;}
  if(mat.transparent)w.push('transp');if(mat.map)w.push('map');else if(mat.emissiveMap)w.push('emap');if(mat.type!=='MeshStandardMaterial')w.push(mat.type.replace('Mesh','').replace('Material',''));if(own(mat,'onBeforeCompile'))w.push('shader');
  const R=o._root;if(o._b)w.push('<'+(o._b.why||'ok')+'>');else w.push('<never asked>');w.push(o._fuse?'near':R?(R.built?'left-out':'unbuilt'):'no-root');return w.join('+');};
const tagOf=(o,mat)=>{let p=o,top=o,ch='';while(p&&p.type!=='Scene'){if(cars.has(p))ch=' ARTCAR';else if(p.userData&&p.userData.char&&!ch)ch=' CHAR';if(p.name==='shadowProxy')ch+=' proxy';top=p;p=p.parent;}
  return (ch?ch.trim()+' ':'')+(ch.includes('ARTCAR')?'':(top._src||'?'))+' ['+why(o,mat)+']';};
let T=null;const orig=r.renderBufferDirect.bind(r);
r.renderBufferDirect=function(cam,sc,geo,mat,obj,grp){if(T){const sh=mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial;const om=obj.material&&!Array.isArray(obj.material)?obj.material:mat;const k=(sh?'S ':'M ')+(sc===g.scene||sh||(sc&&sc.isScene)?tagOf(obj,om):'pass');T[k]=(T[k]||0)+1;}return orig(cam,sc,geo,mat,obj,grp);};
const place=(fn,time)=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;fn();S.time=time;S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;};
const V=[['man',()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);},23],['street',()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);},13],['burners',()=>{const c=g.soundCamps[0];g.P.pos.set(c.pos.x+4,0,c.pos.z+9);g.cam(2.2,.1,4.5);},13]];
for(const [n,fn,t] of V){place(fn,t);await sl(5000);window.__gfxT=null;await sl(1500);const G=window.__gfxT;const ms={};if(G)for(const k in G)if(k!=='n')ms[k]=+(G[k]/G.n).toFixed(2);
 T={};const N=15;let c=0;await new Promise(res=>{const f=()=>{if(++c<N)requestAnimationFrame(f);else res();};requestAnimationFrame(f);});const t2=T;T=null;
 const rows=Object.entries(t2).map(([k,v])=>[k,Math.round(v/N)]).filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]),sum=p=>Object.entries(t2).filter(x=>x[0][0]===p).reduce((a,x)=>a+x[1],0)/N|0;
 const by={};for(const [k,v] of rows){const w=k[0]+' '+(k.match(/\[(.*)\]/)||[,'pass'])[1];by[w]=(by[w]||0)+v;}
 out[n+'@'+t]={ms,mainCalls:sum('M'),shadowCalls:sum('S'),why:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,26).map(x=>x[1]+'  '+x[0]),main:rows.filter(x=>x[0][0]==='M').slice(0,45).map(x=>x[1]+'  '+x[0].slice(2)),shadow:rows.filter(x=>x[0][0]==='S').slice(0,16).map(x=>x[1]+'  '+x[0].slice(2)),fu:g.FU&&g.FU.stats()};}
return out;})()
