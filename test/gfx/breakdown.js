(async()=>{const g=__game,S=g.state,r=g.renderer;const sl=ms=>new Promise(r=>setTimeout(r,ms));const out={};
g.settings.gfx='high';g.settings.fps=60;g.applySettings();g.fixPR(1.5);
const place=(fn,time)=>{if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;fn();S.time=time;S.nextStorm=S.time+50;S.nextRain=S.time+50;S.dust=0;S.dustTarget=0;};
const orig=r.renderBufferDirect.bind(r);let T=null;
r.renderBufferDirect=function(cam,scene,geo,mat,obj,group){if(T){const sh=mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial;const kind=obj.isSkinnedMesh?'skinned':obj.isInstancedMesh?'instanced':obj.isPoints?'points':obj.isSprite?'sprite':obj.isLine?'line':(obj.parent&&obj.parent.type==='Scene'&&!obj.geometry.attributes.normal)?'fullscreen':'mesh';
  const k=(sh?'shadow:':'main:')+kind;const a=T[k]||(T[k]={calls:0,tris:0});a.calls++;const n=(geo.index?geo.index.count:geo.attributes.position?geo.attributes.position.count:0)/3*(obj.isInstancedMesh?obj.count:1);a.tris+=Math.round(n);
  if(!sh){const tr=mat.transparent?'transparent':'opaque';T['mat:'+tr]=(T['mat:'+tr]||0)+1;const mt=mat.type;T['type:'+mt]=(T['type:'+mt]||0)+1;}}
  return orig(cam,scene,geo,mat,obj,group);};
const views=[['man',()=>{g.P.pos.set(0,0,80);g.cam(0,.12,9);}],['camp-street',()=>{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);}],['burners-close',()=>{const c=g.soundCamps[0];g.P.pos.set(c.pos.x+4,0,c.pos.z+9);g.cam(2.2,.1,4.5);}]];
for(const [name,fn] of views)for(const time of [13,23]){place(fn,time);await sl(3200);T={};const N=20;let n=0;await new Promise(res=>{function f(){if(++n<N)requestAnimationFrame(f);else res();}requestAnimationFrame(f);});const t=T;T=null;
  for(const k in t){if(typeof t[k]==='number')t[k]=Math.round(t[k]/N);else{t[k]=Math.round(t[k].calls/N)+' calls, '+Math.round(t[k].tris/N/1000)+'k tris';}}
  out[name+'@'+time]=t;}
// what the lights are at night
const L=[];g.scene.traverse(o=>{if(o.isLight&&o.visible&&o.intensity>0)L.push(o.type+' i='+o.intensity.toFixed(1)+(o.distance?' d='+o.distance:'')+(o.castShadow?' SHADOW':''));});out.lightsNight=L;
let pl=0,sl2=0,all=0;g.scene.traverse(o=>{if(o.isLight){all++;if(o.isPointLight)pl++;if(o.isSpotLight)sl2++;}});out.lightObjects={all,point:pl,spot:sl2};
// texture sizes
const props=r.properties;let canv=0;const sizes={};g.scene.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms)for(const k of ['map','emissiveMap','normalMap','alphaMap']){const t=m[k];if(t&&t.image&&!t.__c){t.__c=1;const w=t.image.width||0,h=t.image.height||0;const key=w+'x'+h;sizes[key]=(sizes[key]||0)+1;if(t.isCanvasTexture)canv++;}}});
out.texSizes=Object.entries(sizes).sort((a,b)=>b[1]-a[1]).slice(0,14);out.canvasTex=canv;
let texBytes=0;for(const [k,n] of Object.entries(sizes)){const [w,h]=k.split('x').map(Number);texBytes+=w*h*4*1.33*n;}out.texMB=Math.round(texBytes/1048576);
return out;})()
