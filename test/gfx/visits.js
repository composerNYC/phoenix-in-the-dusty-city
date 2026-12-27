// How many objects do the per-frame walks (matrices, culling, shadows) visit, and whose are they? Needs QUERY='?gfxdebug'.
(async()=>{const g=__game,S=g.state,sl=ms=>new Promise(r=>setTimeout(r,ms));g.settings.gfx='high';g.applySettings();
const V=[['man',()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);}],['street',()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);}]],out={};
const cars=new Set(g.artCars.map(v=>v.g));
for(const [n,f] of V){S.landed=true;f();S.time=23;S.nextStorm=S.time+50;S.nextRain=S.time+50;await sl(5000);const cp=g.camera.position;
 let tot=0,hid=0;const by={},kind={},dist={};
 for(const c of g.scene.children){if(!c.visible){hid++;continue;}let k=0;const walk=o=>{k++;const t=o.isBone?'bone':o.isSkinnedMesh?'skinned':o.isInstancedMesh?'instanced':o.isMesh?(o.children.length?'mesh+kids':'mesh'):o.isSprite?'sprite':o.isLine?'line':o.isPoints?'points':o.children.length?'group':'empty';kind[t]=(kind[t]||0)+1;for(const x of o.children)if(x.visible)walk(x);};walk(c);tot+=k;
  const key=cars.has(c)?'ARTCAR':c.userData.char?'CHAR '+(c._src||'').split('<').pop():(c._src||'?');by[key]=by[key]||[0,0];by[key][0]+=k;by[key][1]++;const d=Math.hypot(c.position.x-cp.x,c.position.z-cp.z),b=d<30?'<30':d<100?'<100':d<300?'<300':'far';dist[b]=(dist[b]||0)+k;}
 out[n]={topLevel:g.scene.children.length,hiddenTop:hid,visited:tot,kind,dist,by:Object.entries(by).sort((a,b)=>b[1][0]-a[1][0]).slice(0,40).map(x=>x[1][0]+' in '+x[1][1]+'  '+x[0])};}
return out;})()
