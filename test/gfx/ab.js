// What the mirror and the sun's rays cost: the same frame drawn with and without them, in turn, so a warm Mac slows both alike.
// EVAL_FILE=ab.js  -> per place: ms a frame without, with, and the difference (median of 24 pairs)
(async()=>{const g=__game,r=g.renderer,gl=r.getContext(),sl=ms=>new Promise(q=>setTimeout(q,ms)),out={};const {TUNE}=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>/gfx\/post\.js/.test(n)));
g.settings.gfx='high';g.applySettings();g.fixPR(1.5);const S=g.state,px=new Uint8Array(4),on={...TUNE},med=a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(2);
const draw=k=>{TUNE.rays=k?on.rays:0;TUNE.mirror=k?on.mirror:0;const t=performance.now();g.composer.render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-t;};
const L=g.LK._dbg.LAKE,c=g.CLUBS._test.list[0],w=g.CLUBS._test.toWorld(c,0,0,6);
for(const [n,t,wet,f] of [['man, wet night',23,1,()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);}],['club',23,0,()=>{g.P.pos.set(w.x,0,w.z);g.cam(c.rot,.12,6);}],['lake',23,0,()=>{g.P.pos.set(L.cx+150,0,L.cz+150);g.cam(.8,.12,9);}],['sunset',17.45,0,()=>{const s=g.LOOKS.E.sunDir;g.P.pos.set(0,0,-60);g.cam(Math.atan2(-s.x,-s.z),.05,9);}]]){
  g.clearAir();S.landed=true;S.nextStorm=S.time+50;S.nextRain=S.time+50;for(let i=0;i<25;i++){S.time=t;f();g.LOOKS.U.lkWet.value=wet;await sl(100);}
  const a=[],b=[],d=[];for(let i=0;i<26;i++){const q=i&1,x=draw(q),y=draw(!q);if(i>1){(q?b:a).push(x);(q?a:b).push(y);d.push(q?x-y:y-x);}if(i%6===5)await sl(30);}
  out[n]={without:med(a),with:med(b),cost:med(d),wet:+g.LOOKS.U.lkWet.value.toFixed(2)};}
Object.assign(TUNE,on);return out;})()
