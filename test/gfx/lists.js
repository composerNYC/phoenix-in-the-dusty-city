// What fills the list handed to the renderer (gfx/walk.js), by who made it: entries, and how many of them pass the culling test. Needs QUERY='?gfxdebug'.
(async()=>{const g=__game,S=g.state,sl=ms=>new Promise(r=>setTimeout(r,ms));g.settings.gfx='high';g.applySettings();S.landed=true;if(S.quest===0)S.quest=1;S.nextStorm=S.nextRain=1e9;
const V={man:()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);},street:()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);}},out={},cars=new Set(g.artCars.map(v=>v.g));
for(const v in V){V[v]();S.time=23;for(const wait of [5000,15000]){await sl(wait);let L=null;const f=g.WALK.peek||null;if(!f)return 'no peek';L=f();const by={};for(const o of L){let r=o;while(r.parent&&r.parent!==g.scene)r=r.parent;const w=r._w||{},k=(cars.has(r)?'ARTCAR':r.userData.char?'CHAR':(r._src||'?'))+(w.keep?' keep':'')+(r===o?' WHOLE':' part')+(o.children.length?'+kids':'');by[k]=(by[k]||0)+1;}
 out[v+wait]={n:L.length,walk:g.WALK.stats(),by:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,22).map(x=>x[1]+'  '+x[0])};}}
return out;})()
