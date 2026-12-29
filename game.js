// Phoenix in the Dusty City — game engine (three.js r170)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js/+esm';
import { clone as cloneSkinned } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/SkeletonUtils.js/+esm';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/EffectComposer.js/+esm';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/RenderPass.js/+esm';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js/+esm';
import { OutputPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/OutputPass.js/+esm';
import { ShaderPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/ShaderPass.js/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';
import { installFX, FX, fxUniforms, fxWrapScene, SKY_FRAG, GRADE_FRAG } from './fx.js?v=20';
import { buildStadium, FOOT as STAD_FOOT, PITCH as STAD_PITCH, BALL_R as STAD_BALL_R } from './stadium.js?v=18';
import * as EC from './economy.js?v=27';
import * as ST from './story.js?v=15';
import * as FR from './friday.js?v=14';
import * as FC from './flycar.js?v=10';
import * as GPS from './gps.js?v=18';
import * as DJ from './dj.js?v=12';
import * as CLUBS from './clubs.js?v=13';
import * as SHOPS from './shops.js?v=11';
import * as FU from './fuse.js?v=11';
import * as BT from './gfx/batch.js?v=9';
import * as VFX from './gfx/vfx.js?v=9';
import * as WALK from './gfx/walk.js?v=8';
import * as LOOKS from './gfx/look.js?v=9';
import { BUMPS } from './gfx/bumps.js?v=5';
import * as CL from './gfx/citylights.js?v=8';
import { lamp, init as initLamps, update as shareLamps } from './gfx/lamps.js?v=8';
import { thin } from './gfx/thin.js?v=8';
import * as GROUNDP from './gfx/ground.js?v=8';
import * as SKYP from './gfx/sky.js?v=8';
import * as AIRP from './gfx/air.js?v=8';
import * as AF from './gfx/airfield.js?v=6';
import * as GX from './gfx/index.js?v=9'; // the overhaul's builders plug in there; null = the old code
import * as BC from './bigcity.js?v=16';
import * as IN from './intro.js?v=9';
import * as NB from './nightburn.js?v=11';
import * as CR from './crude.js?v=12';
import * as SB from './stadenco.js?v=12';
import {playaMask} from './artkit.js?v=9';
import * as B2B from './b2b.js?v=10';
import * as EG from './eggs.js?v=12';
import * as TRIP from './trip.js?v=10';
import * as CIN from './cinema.js?v=10';
import * as FT from './fort.js?v=12';
import * as WN from './whatsnew.js?v=10';
import * as MOON from './moon.js?v=10';
import * as MN from './mansion.js?v=10';
import * as LK from './lake.js?v=9';
import * as HB from './harry.js?v=9';
import * as SKYW from './gfx/weather.js?v=6';
import * as HUD from './gfx/hud.js?v=8';
import * as MENU from './gfx/menu.js?v=8';
import * as CROWD from './gfx/crowd.js?v=7';
import * as CTX from './gfx/context.js?v=5';
import * as SHARE from './gfx/share.js?v=5';
const OLD_PEOPLE=!/[?&]people=new\b/.test(location.search); // the owner's choice (12-27): everyone is the short figure with the big head, Phoenix too; ?people=new shows the tall ones
let PEOPLE=null,PHX=null; // gfx/people.js and gfx/phoenix.js: the tall people. Loaded (loadAssets) only when they are asked for; without them nothing of theirs runs
installFX();

const $ = s => document.querySelector(s);

// ================= helpers =================
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
let rnd=mulberry32(1986);
// run fn with its own seeded random stream (new content never shifts the main stream, so the existing world stays put)
function withRng(seed,fn){const o=rnd;rnd=mulberry32(seed);try{return fn();}finally{rnd=o;}}
const R=(a,b)=>a+(b-a)*rnd();
const pick=a=>a[Math.floor(rnd()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
const lerpAngle=(a,b,t)=>{const d=((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;return a+d*t;};
const d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// ================= city layout =================
// Clock-face city: 12:00 points at the Temple, camps fill 2:00–10:00 in rings around the Man.
const ESP=260;
const STREETS=[['Esplanade',260],['Aether',290],['Bazaar',320],['Cosmos',350],['Dune',380],['Ember',410],['Fable',440]];
const FENCE_R=BC.FENCE, FENCE_IN=FENCE_R*Math.cos(Math.PI/5); // past r 620 is the Giant City (bigcity.js)
const WORLD=BC.SIZE; // side of the ground square, meters
// walk-in camping: an outer ring of tents past the city (gap at 4:48 for the airstrip)
const WALKIN={r0:505,r1:604,h0:2.15,h1:9.85,road:495,lanes:[545,585],rows:[[516,-1],[532,1],[558,-1],[574,1],[597,-1]],gaps:[[4.52,5.08]],paths:.5};
function clockPos(h,r){const t=h/12*TAU;return new THREE.Vector3(Math.sin(t)*r,0,-Math.cos(t)*r);}
function clockOf(x,z){let t=Math.atan2(x,-z);if(t<0)t+=TAU;return t/TAU*12;}
function fmtClock(h){const m=Math.round(h*4)*15;let hh=Math.floor(m/60)%12;const mm=m%60;if(hh===0)hh=12;return hh+':'+String(mm).padStart(2,'0');}
const MAN=new THREE.Vector3(0,0,0);
const TEMPLE=clockPos(12,190);
const CAMP=clockPos(7.25,366);
const CENTER=clockPos(6,286);
// the Stone Stadium sits right next to the Man at 1:30, its long side facing him
const STADIUM={pos:clockPos(1.6,112),rot:0,S:null};STADIUM.rot=Math.atan2(-STADIUM.pos.x,-STADIUM.pos.z);
function stadLocal(x,z){const dx=x-STADIUM.pos.x,dz=z-STADIUM.pos.z,c=Math.cos(STADIUM.rot),s=Math.sin(STADIUM.rot);return{x:dx*c-dz*s,z:dx*s+dz*c};}
function stadWorld(lx,lz){const c=Math.cos(STADIUM.rot),s=Math.sin(STADIUM.rot);return{x:STADIUM.pos.x+lx*c+lz*s,z:STADIUM.pos.z-lx*s+lz*c};}
function stadFree(p,m){m=m||10;if(!inStadium(p,m))return p;const l=stadLocal(p.x,p.z);const ex=STAD_FOOT.hx+m-Math.abs(l.x),ez=STAD_FOOT.hz+m-Math.abs(l.z);if(ex<ez)l.x=Math.sign(l.x||1)*(STAD_FOOT.hx+m+2);else l.z=Math.sign(l.z||1)*(STAD_FOOT.hz+m+2);const w=stadWorld(l.x,l.z);p.x=w.x;p.z=w.z;return p;}
function inStadium(p,m){const l=stadLocal(p.x,p.z);m=m||0;return Math.abs(l.x)<STAD_FOOT.hx+m&&Math.abs(l.z)<STAD_FOOT.hz+m;}
function address(x,z){
  const r=Math.hypot(x,z),h=clockOf(x,z);
  if(r<32)return 'At the Man';
  if(inStadium({x,z},-2))return 'The Stone Stadium';
  if(d2({x,z},TEMPLE)<30)return 'At the Temple';
  {const l=LK.address(x,z);if(l)return l;}
  for(const c of soundCamps)if(d2({x,z},c.pos)<28)return cap(c.name)+' · '+fmtClock(h);
  {const m=MN.where(x,z);if(m)return m;}
  {const T=TENTS.list.length?tentAt(x,z,0):null;if(T)return 'Inside '+T.name;}
  {const a=BC.address(x,z);if(a)return a;}
  const inArc=h>=1.85&&h<=10.15;
  if(inArc&&r>=ESP-10&&r<=450){let best=STREETS[0],bd=1e9;for(const s of STREETS){const d=Math.abs(r-s[1]);if(d<bd){bd=d;best=s;}}return fmtClock(h)+' & '+best[0];}
  if(inArc&&r<ESP)return 'Inner playa · '+fmtClock(h);
  if(inArc&&r>=WALKIN.road-6&&r<=WALKIN.r1+20)return 'Walk-in Camping · '+fmtClock(h);
  if(inArc)return 'Outer playa · '+fmtClock(h);
  if(r<ESP)return (r<120?'Near the Man · ':'Open playa · ')+fmtClock(h);
  return 'Deep playa · '+fmtClock(h);
}

// Pictures painted for the 3D world (signs, labels, cloth, screens: about 1,500 canvases) stay in ordinary memory. On the graphics card each
// one is kept twice, reading one back for its colors (the far city does, bigcity.js) stops the whole game for up to 40 ms, and now and then
// Chrome loses one on its way to WebGL ("invalid mailbox name"). A canvas already on the page is left alone; a big picture that is copied
// to the page again and again asks for its context with {} (mapCanvas).
const canvasCtx=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(t,o){return canvasCtx.call(this,t,t==='2d'&&!o&&!this.isConnected?{willReadFrequently:true}:o);};
// ================= renderer, post-processing =================
const canvas=$('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
// the graphics card can drop everything it holds: save, say so, load again (gfx/context.js)
CTX.init({renderer,canvas,save:()=>saveGame(),quiet(){if(document.pointerLockElement)document.exitPointerLock();if(audio.ctx)audio.ctx.suspend();},lighter(){const L=['low','medium','high','ultra'],i=L.indexOf(settings.gfx);return i<1?null:()=>{settings.gfx=L[i-1];saveSettings();};}});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=LOOKS.OLD?THREE.ACESFilmicToneMapping:THREE.NeutralToneMapping; // the painted look: a colour from the script arrives on screen as it was chosen
renderer.toneMappingExposure=.9;
const scene=new THREE.Scene();
// ?gfxdebug: time each piece of a frame (drawTimed) and remember which line put each thing in the scene (test/gfx/owners.js)
const GD=/[?&]gfxdebug/.test(location.search);
if(GD){const src=()=>(new Error().stack.split('\n').slice(3,7).map(l=>(l.match(/([\w.]+\.js)[^:]*:(\d+)/)||[]).slice(1).join(':')).filter(l=>l&&!/three/.test(l)).slice(0,3).join('<'));
  const a=scene.add,t=scene.attach;scene.add=function(...o){for(const x of o)if(x&&!x._src)x._src=src();return a.apply(this,o);};scene.attach=function(o){if(o&&!o._src)o._src=src();return t.call(this,o);};}
scene.fog=new THREE.Fog(0xc7d3d8,200,1600);
scene.background=new THREE.Color(0x0b0d1a);
const camera=new THREE.PerspectiveCamera(60,1,.3,9000);

const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4});
const composer=new EffectComposer(renderer,rt);
composer.addPass(new RenderPass(scene,camera));
// guard against NaN/Inf from lights very close to surfaces, which would smear black through the bloom
composer.addPass(new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);if(any(isnan(c.rgb))||any(isinf(c.rgb)))c.rgb=vec3(0.);gl_FragColor=vec4(clamp(c.rgb,0.,40.),1.);}'}));
const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.4,.55,1.1);
composer.addPass(bloom);
const outPass=new OutputPass();composer.addPass(outPass);
const grade=new ShaderPass({
  uniforms:{tDiffuse:{value:null},uHeat:{value:new THREE.Vector4()},uTime:{value:0},uVig:{value:1.0},uWarm:{value:.6},uSat:{value:1.16},uDream:{value:0},uContrast:{value:.18},uCA:{value:.012},uGrain:{value:.018},uHurt:{value:0},uAlert:{value:0},uShimmer:{value:0},uHorizon:{value:.5},uRays:{value:0},uRayCol:{value:new THREE.Color()},uSunUV:{value:new THREE.Vector2(.5,.5)},uAspect:{value:new THREE.Vector2(1.6,1)},uShock:{value:new THREE.Vector3()},uShockAmt:{value:0},uPunch:{value:0},uTrip:{value:0},uPulse:{value:0},uShadowTint:{value:new THREE.Color(.94,.98,1.06)},uHighTint:{value:new THREE.Color(1.05,1.0,.94)}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:GRADE_FRAG
});
if(!LOOKS.OLD){const u=grade.uniforms;u.uCA.value=0;u.uVig.value=.3;u.uGrain.value=.012;}   // no colour fringes; they come back for the trip and the shockwave
composer.addPass(grade);
// Only the 3D picture needs 4x anti-aliasing. The full-screen effects after it run in plain buffers (same picture, less GPU work).
const sceneRT=composer.renderTarget2,fxRT=composer.renderTarget1;fxRT.samples=0;
const outRT=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
{const o=outPass.render.bind(outPass),g=grade.render.bind(grade),c=composer.render.bind(composer);
  outPass.needsSwap=grade.needsSwap=false;outPass.setSize=(w,h)=>{outRT.setSize(w,h);TRIP.resize(w,h);};
  outPass.render=(r,w,rd,dt,m)=>o(r,outRT,rd,dt,m);grade.render=(r,w,rd,dt,m)=>g(r,w,TRIP.post(r,outRT),dt,m);   // magic mushrooms: the trails pass sits between the two
  composer.render=dt=>{composer.readBuffer=sceneRT;composer.writeBuffer=fxRT;c(dt);};}
const post=GX.POST&&GX.POST.install({THREE,renderer,scene,camera,composer,sceneRT,fxRT,outRT,bloom,outPass,grade,LOOKS});   // seam: may insert passes and return {resize(w,h), quality(q)}
function resize(){const w=window.innerWidth,h=window.innerHeight;if(!(w>0&&h>0))return; // a window folded away has no size
 renderer.setSize(w,h,false);composer.setSize(w,h);bloom.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();if(post&&post.resize)post.resize(w,h);}
window.addEventListener('resize',resize);resize();

// ================= sky, light, environment =================
// art-directed gradient sky: deep desert blue overhead, hazy horizon, sun and moon discs
const SKY={uDusk:{value:0},uNight:{value:0},uDust:{value:0},uTime:{value:0},top:{value:new THREE.Color()},horizon:{value:new THREE.Color()},below:{value:new THREE.Color()},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:new THREE.Color()},sunVis:{value:1},moonDir:{value:new THREE.Vector3(0,1,0)},moonVis:{value:0},uTrip:{value:0}};if(!LOOKS.OLD)Object.assign(SKY,SKYP.uniforms());
const skyMat=new THREE.ShaderMaterial({uniforms:SKY,side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:LOOKS.OLD?SKY_FRAG:SKYP.frag(SKY_FRAG)});
const sky=new THREE.Mesh(new THREE.SphereGeometry(4500,32,16),skyMat);sky.renderOrder=50;/* after everything solid: the costly night sky is only worked out where it shows */sky.frustumCulled=false;scene.add(sky);
const envScene=new THREE.Scene();const envSky=new THREE.Mesh(sky.geometry,skyMat);envScene.add(envSky);
const pmrem=new THREE.PMREMGenerator(renderer);let envRT=null,envTimer=0;
function refreshEnv(){const tv=SKY.uTrip.value;SKY.uTrip.value=0;const n=pmrem.fromScene(envScene,0,1,6000);SKY.uTrip.value=tv;/* reflections keep the real sky, even mid-trip */if(envRT)envRT.dispose();envRT=n;scene.environment=envRT.texture;}
const dustDome=new THREE.Mesh(new THREE.SphereGeometry(4300,24,12),new THREE.MeshBasicMaterial({color:0xc9b088,side:THREE.BackSide,transparent:true,opacity:0,fog:false,depthWrite:false}));
dustDome.renderOrder=1;scene.add(dustDome);

const hemi=new THREE.HemisphereLight(0xdfefff,0xb59a74,.5);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1d6,3);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-75,right:75,top:75,bottom:-75,near:1,far:800});
sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;
scene.add(sun);scene.add(sun.target);
const headlight=lamp(0xffe2b8,0,45,2);scene.add(headlight);

// ================= culling =================
// three.js asks this for every mesh, for the picture and again for the shadows. On top of the usual on-screen test it
// skips parts that would cover only a pixel or two (bolts on an art car across the playa) and shadows too small to notice.
// Only meshes in a scene: a full-screen pass quad (drawn on its own, no parent) is never culled, however far the camera is (the Moon trip).
const CULL={px:.0011,sh:.003,shMin:.05,shadow:false,main:false};
// What passes the test below goes to the batches (gfx/batch.js, gfx/vfx.js) instead of being drawn one by one, while the game's own scene is being drawn.
scene.onBeforeRender=(r,s,cam)=>{CULL.main=!scene.overrideMaterial;if(CULL.main){WALK.use('main',cam);BT.reset();VFX.begin();WALK.feed(cam,BT.push);}};scene.onAfterRender=()=>{CULL.main=false;WALK.restore();};
{const f=THREE.Frustum.prototype.intersectsSprite;THREE.Frustum.prototype.intersectsSprite=function(o){return f.call(this,o)&&(!CULL.main||VFX.push(o));};}
// far shadows (see updateFarShadow) ride along with the frame's own shadow pass when they need a refresh; materials never see that light
const FARSH={U:{uFarSh:{value:null},uFarM:{value:new THREE.Matrix4()},uFarOn:{value:0},uFarC:{value:new THREE.Vector4(0,0,80,93)},uFarTx:{value:1/2048}},light:null,pending:false,t:99,cx:1e9,cz:1e9,sd:new THREE.Vector3()};
// the new look reads the sun's shadow picture as a depth texture the card itself can compare (gfx/shade.js, fxSunShadow): made here for whichever scene is about to be drawn
function sunMap(L){const s=L&&L.shadow;if(LOOKS.OLD||!s)return;
  if(!s.map){const w=Math.min(renderer.capabilities.maxTextureSize,s.mapSize.x),d=new THREE.DepthTexture(w,w,THREE.UnsignedIntType);d.compareFunction=THREE.LessEqualCompare;d.minFilter=d.magFilter=THREE.LinearFilter;
    s.map=new THREE.WebGLRenderTarget(w,w,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthTexture:d});s.map.texture.name=L.name+'.shadowMap';s.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;}   // drawn now, even in a frame that would have skipped its shadows: until then there is no picture on the card to read
  FX.fxShMap.value=s.map.depthTexture;}
{const sm=renderer.shadowMap,r1=sm.render.bind(sm),r0=(a,b,c)=>CTX.watch(()=>r1(a,b,c));sm.render=function(a,b,c){sunMap(a[0]);CULL.shadow=true;if(b===scene){if(FARSH.pending&&FARSH.light)WALK.restore();else if(CULL.main)WALK.use('shade',c);}try{
  if(FARSH.pending&&b===scene&&FARSH.light){FARSH.pending=false;const L=FARSH.light;r0(a.concat([L]),b,c);if(L.shadow.map){const U=FARSH.U;U.uFarSh.value=L.shadow.map.texture;U.uFarM.value.copy(L.shadow.matrix);U.uFarTx.value=1/L.shadow.mapSize.x;}}
  else r0(a,b,c);}finally{CULL.shadow=false;if(b===scene)WALK.restore();}};
  THREE.Frustum.prototype.intersectsObject=function(o){if(o._fuse&&o._fuse.on)return false; // its fused copy is showing (fuse.js)
    if(o._batch)return BT.any(o,CULL.shadow);if(o._vfx)return o._vfx.flush();
    let s;if(o.boundingSphere!==undefined){if(o.boundingSphere===null)o.computeBoundingSphere();s=o.boundingSphere;}
    else{const g=o.geometry;if(g.boundingSphere===null)g.computeBoundingSphere();s=g.boundingSphere;}
    const e=o.matrixWorld.elements,c=s.center,cx=c.x,cy=c.y,cz=c.z;
    const x=e[0]*cx+e[4]*cy+e[8]*cz+e[12],y=e[1]*cx+e[5]*cy+e[9]*cz+e[13],z=e[2]*cx+e[6]*cy+e[10]*cz+e[14];
    const r=s.radius*Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));
    if(o.isMesh&&o.parent){const p=camera.position,dx=x-p.x,dy=y-p.y,dz=z-p.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(CULL.shadow?r<CULL.shMin||r<d*CULL.sh||d>30&&(o.isSkinnedMesh||o.parent.isBone):r<d*CULL.px)return false;} // people farther than 30 m have only their soft blob shadow
    const pl=this.planes;for(let i=0;i<6;i++){const n=pl[i].normal;if(n.x*x+n.y*y+n.z*z+pl[i].constant<-r)return false;}
    if(ROOM.on&&CULL.main&&!CULL.shadow&&ROOM.off(o,x,y,z,r))return false;
    return CULL.main&&o.isMesh?BT.push(o,CULL.shadow):true;};}

// Inside a shop or a club (solid walls and a roof) only what stands in the room, or shows through its front, is worth drawing: the whole
// city used to be drawn behind the walls. The room says where its opening is (room.front: half width, half depth, height of the room, half width and
// height of the opening in the +z wall). Everything is asked with its sphere: is it off the pyramid from the camera through the opening?
// (a big still piece of the city with its box: its sphere would reach round every corner).
// The Stone Stadium is the other way round: open to the sky, with a solid 8.6 m back wall on each side (stadium.js). From inside the bowl
// a thing is hidden when all of it is in the shadow of one of them, as if the camera were a lamp. The corners are open, and everything
// that looks over the wall stays.
const BOWL={T:[],w:[[-30.8,33,30.8,33],[-30.8,-33,30.8,-33],[46,-16.8,46,16.8],[-46,-16.8,-46,16.8]],h:8.5,
  look(p){const T=this.T;T.length=0;if(p.y>7||p.y<0)return false;const q=stadLocal(p.x,p.z);if(Math.abs(q.x)>45||Math.abs(q.z)>32)return false;
    for(const w of this.w){const A=stadWorld(w[0],w[1]),B=stadWorld(w[2],w[3]),ax=A.x-p.x,az=A.z-p.z,bx=B.x-p.x,bz=B.z-p.z,tx=bx-ax,tz=bz-az,up=this.h-p.y,N=[];
      const add=(x,y,z,c,k)=>{const l=Math.hypot(x,y,z)*k;N.push(x/l,y/l,z/l,c/l);};   // a point is on the hidden side when n.d-c>=0, d measured from the camera
      {const k=-tz*ax+tx*az;add(-tz,0,tx,k,Math.sign(k));}{const k=-az*bx+ax*bz;add(-az,0,ax,0,Math.sign(k));add(-bz,0,bx,0,-Math.sign(k));}
      {const x=-up*tz,y=tz*ax-tx*az,z=up*tx;add(x,y,z,0,y>0?-1:1);}   // through the top edge, pointing down
      T.push(N);}
    return true;},
  hides(p,x,y,z,r){const dx=x-p.x,dy=y-p.y,dz=z-p.z;r+=.3;for(const N of this.T){let k=0;while(k<16&&N[k]*dx+N[k+1]*dy+N[k+2]*dz-N[k+3]>=r)k+=4;if(k===16)return true;}return false;},
  boxHides(p,x0,x1,y0,y1,z0,z1){for(const N of this.T){let k=0;while(k<16&&N[k]*((N[k]>0?x0:x1)-p.x)+N[k+1]*((N[k+1]>0?y0:y1)-p.y)+N[k+2]*((N[k+2]>0?z0:z1)-p.z)-N[k+3]>=.3)k+=4;if(k===16)return true;}return false;}};
const ROOM={on:false,bowl:false,T:null,F:null,N:[[0,0,1],[0,0,0],[0,0,0],[0,0,0]],x:0,y:0,z:0,front:0,
  look(){this.on=this.bowl=false;if(LOOKS.OLD)return;const T=TENTS.cur,F=T&&T.front,p=camera.position;if(!F){this.on=this.bowl=BOWL.look(p);return;}const q=tentLocal(T,p.x,p.z),a=F[1]-q.z,N=this.N;if(Math.abs(q.x)>F[0]||q.z<-F[1]||a<.6||p.y>F[2]||p.y<0)return;
    this.on=true;this.T=T;this.F=F;this.x=p.x;this.y=p.y;this.z=p.z;this.front=a;
    const set=(n,x,y,z)=>{const l=Math.hypot(x,y,z);x/=l;z/=l;n[0]=x*T.c+z*T.s;n[1]=y/l;n[2]=z*T.c-x*T.s;};   // from the room's own directions to the world's
    set(N[0],0,0,1);set(N[1],a,0,q.x+F[3]);set(N[2],-a,0,F[3]-q.x);set(N[3],0,-a,F[4]-p.y);},
  hides(x,y,z,r){if(this.bowl)return BOWL.hides(camera.position,x,y,z,r);const T=this.T,F=this.F,N=this.N,ex=x-T.x,ez=z-T.z;r+=.5;if(Math.abs(ex*T.c-ez*T.s)<F[0]+r&&Math.abs(ex*T.s+ez*T.c)<F[1]+r&&y<F[2]+r)return false;   // it is in the room, or part of its walls
    const dx=x-this.x,dy=y-this.y,dz=z-this.z;for(let i=0;i<4;i++){const n=N[i];if(n[0]*dx+n[1]*dy+n[2]*dz-(i?0:this.front)<-r)return true;}return false;},
  off(o,x,y,z,r){const b=r>12&&o.isMesh&&o.geometry.boundingBox,e=o.matrixWorld.elements;return b&&e[0]===1&&e[5]===1&&e[10]===1?this.boxHides(b,e[12],e[13],e[14]):this.hides(x,y,z,r);},
  boxHides(b,ox,oy,oz){const T=this.T,F=this.F,N=this.N,lo=b.min,hi=b.max,x0=lo.x+ox,x1=hi.x+ox,z0=lo.z+oz,z1=hi.z+oz;if(this.bowl)return BOWL.boxHides(camera.position,x0,x1,lo.y+oy,hi.y+oy,z0,z1);const gx=T.x-Math.max(x0,Math.min(x1,T.x)),gz=T.z-Math.max(z0,Math.min(z1,T.z)),R=Math.hypot(F[0],F[1])+1;if(gx*gx+gz*gz<R*R)return false;
    for(let i=0;i<4;i++){const n=N[i];if(n[0]*((n[0]>0?x1:x0)-this.x)+n[1]*((n[1]>0?hi.y:lo.y)+oy-this.y)+n[2]*((n[2]>0?z1:z0)-this.z)-(i?0:this.front)<-.5)return true;}return false;}};

// ================= materials =================
const matCache={};
function mat(color,extra){const k=color+'|'+(extra?JSON.stringify(extra):'');if(!matCache[k])matCache[k]=new THREE.MeshStandardMaterial(Object.assign({color,roughness:.85,metalness:0},extra||{}));return matCache[k];}
const neonMats=[];const neonCache={};
function neon(color,k){k=k||1;const key=color+'|'+k;if(!neonCache[key]){const c=new THREE.Color(color);const m=new THREE.MeshStandardMaterial({color:c.clone().multiplyScalar(.25),emissive:c,emissiveIntensity:1,roughness:.35});m.userData.k=k;neonMats.push(m);neonCache[key]=m;}return neonCache[key];}
const NEONS=[0xff4fa8,0x46f1ff,0xb4ff39,0xffd23f,0x9b6bff,0xff6b35,0x2ee59d];
const COSTUME=[0xff4fa8,0x46f1ff,0xffd23f,0x8a5cff,0xff6b35,0x2ee59d,0xf2efe8,0x2a2a30,0xd7263d,0xc0c4c8,0x9b5de5,0xf4a261,0x6b4f3a];
const FABRIC=[0xc8463a,0xe0a03a,0x3a74b0,0x6c4a9e,0x2f8e70,0xe9e1cf,0xb83a72,0x48525e,0xd8c9a8];
const WOOD=0xa97c4a;
const domeMat=new THREE.MeshStandardMaterial({color:0xece6da,roughness:.7,flatShading:true});
const strutMat=new THREE.LineBasicMaterial({color:0x6d6458});
const mirrorMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.04,metalness:1,flatShading:true});
const chromeMat=new THREE.MeshStandardMaterial({color:0xdddddd,roughness:.15,metalness:1});
const aluMat=new THREE.MeshStandardMaterial({color:0xc9ccd0,roughness:.35,metalness:.85,side:THREE.DoubleSide});
const glowMap=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);if(LOOKS.OLD){gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.75)');}else for(let i=0;i<=16;i++){const r=i/16;gr.addColorStop(r,`rgba(255,255,255,${(Math.exp(-r*r*7)*(1-r*r)*.9+Math.max(0,1-r*7)*.1).toFixed(3)})`);}gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();

// ================= geometry =================
const G={
  box:new THREE.BoxGeometry(1,1,1),
  cyl:new THREE.CylinderGeometry(1,1,1,12),
  hex:new THREE.CylinderGeometry(1,1,1,6),
  cone6:new THREE.ConeGeometry(1,1,6),
  cone4:new THREE.ConeGeometry(1,1,4),
  sph:new THREE.SphereGeometry(1,20,14),
  geo:new THREE.IcosahedronGeometry(1,2),
};
G.hemi=(()=>{const g=new THREE.IcosahedronGeometry(1,2);const p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<0)p.setY(i,0);g.computeVertexNormals();return g;})();
G.hemiEdges=new THREE.EdgesGeometry(G.hemi,1);
function M(geo,m,sx,sy,sz,x,y,z){const o=new THREE.Mesh(geo,m);o.scale.set(sx,sy,sz);o.position.set(x||0,y||0,z||0);return o;}

// ================= collision =================
const obstacles=[];
function collide(p,r,ignoreRamps){
  let hit=false;const list=ogReady?obstaclesNear(p.x,p.z):obstacles;
  for(let i=0;i<list.length;i++){const o=list[i];if(ignoreRamps&&o.ramp||o.top&&p.y>o.top-.5||o.bot&&p.y<o.bot-.5)continue;const dx=p.x-o.x,dz=p.z-o.z,rr=o.r+r;if(Math.abs(dx)>rr||Math.abs(dz)>rr)continue;const dd=dx*dx+dz*dz;if(dd<rr*rr){const d=Math.sqrt(dd)||.001;p.x=o.x+dx/d*rr;p.z=o.z+dz/d*rr;hit=true;}}
  for(let i=0;i<dynObs.length;i++){const o=dynObs[i];const dx=p.x-o.x,dz=p.z-o.z,rr=o.r+r;if(Math.abs(dx)>rr||Math.abs(dz)>rr)continue;const dd=dx*dx+dz*dz;if(dd<rr*rr){const d=Math.sqrt(dd)||.001;p.x=o.x+dx/d*rr;p.z=o.z+dz/d*rr;hit=true;}}
  if(fenceClamp(p,r))hit='fence';
  return hit;
}
// the trash fence, one pentagon for everything (walking, cars, flying cars, turbos, wings, skydives: REVIEW 10).
// max limits the push per call so nothing ever teleports; vel (optional) loses its outward part.
function fenceClamp(p,r,max,vel){let hit=false;for(let i=0;i<5;i++){const m=(i*72+36)/360*TAU;const nx=Math.sin(m),nz=-Math.cos(m);const d=p.x*nx+p.z*nz;const lim=FENCE_IN-4-r;if(d>lim){const k=max===undefined?d-lim:Math.min(d-lim,max);p.x-=nx*k;p.z-=nz*k;hit=true;if(vel){const vn=vel.x*nx+vel.z*nz;if(vn>0){vel.x-=nx*vn;vel.z-=nz*vn;}}}}return hit;}

// static objects are merged into one mesh per material to keep draw calls low
const staticRoot=new THREE.Group();
function place(b,x,z,rot,parent,lod){
  rot=rot||0;if(lod)b.g.userData.lod=lod;b.g.position.set(x,0,z);b.g.rotation.y=rot;(parent||staticRoot).add(b.g);
  const c=Math.cos(rot),s=Math.sin(rot);
  for(const o of (b.obs||[]))obstacles.push({x:x+o[0]*c+o[1]*s,z:z-o[0]*s+o[1]*c,r:o[2]});
  for(const o of (b.roofs||[]))addRoof(o,x+(o.x||0)*c+(o.z||0)*s,z-(o.x||0)*s+(o.z||0)*c,rot+(o.rot||0));
  return b.g;
}
// Roofs the camera must not slip under or through: shade tarps, domes, hexayurts, the Center Camp cone (tents keep their own list).
// Local shapes: rect {hw,hd,y} · dome {r} · hex {r} · cone {r,y0,y1}. Kept in a coarse grid for quick lookups.
const ROOFS=new Map(),RGS=20;const rgKey=(ix,iz)=>(ix+200)*1000+(iz+200);
function gridAdd(grid,o,x,z,r){const x0=Math.floor((x-r)/RGS),x1=Math.floor((x+r)/RGS),z0=Math.floor((z-r)/RGS),z1=Math.floor((z+r)/RGS);for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){const k=rgKey(ix,iz);let l=grid.get(k);if(!l){l=[];grid.set(k,l);}l.push(o);}}
function gridAt(grid,x,z){return grid.get(rgKey(Math.floor(x/RGS),Math.floor(z/RGS)))||EMPTY_ROOFS;}
const EMPTY_ROOFS=[];
function addRoof(o,x,z,rot){const r={t:o.t,x,z,c:Math.cos(rot),s:Math.sin(rot),hw:o.hw,hd:o.hd,y:o.y,r:o.r,y0:o.y0,y1:o.y1};gridAdd(ROOFS,r,x,z,o.t==='rect'?Math.hypot(o.hw,o.hd):o.r);}
// height of the roof surface over (x,z), or -1. For a flat tarp the camera stays on the player's side instead (see updateCamera).
function roofHeight(r,x,z){
  const dx=x-r.x,dz=z-r.z;
  if(r.t==='rect'){const lx=dx*r.c-dz*r.s,lz=dx*r.s+dz*r.c;return Math.abs(lx)<r.hw&&Math.abs(lz)<r.hd?r.y:-1;}
  const d=Math.hypot(dx,dz);if(d>=r.r)return -1;
  if(r.t==='dome')return Math.sqrt(r.r*r.r-d*d);
  if(r.t==='hex')return 2.4+1.3*(1-d/r.r);
  return r.y0+(r.y1-r.y0)*(1-d/r.r); // cone
}
function floatAttr(a){const n=a.count,s=a.itemSize,out=new Float32Array(n*s);for(let i=0;i<n;i++){out[i*s]=a.getX(i);if(s>1)out[i*s+1]=a.getY(i);if(s>2)out[i*s+2]=a.getZ(i);}return new THREE.BufferAttribute(out,s);}
// The static city is baked into 80 m tiles so the renderer can skip tiles that are off screen or far away.
// Plain colored materials share one vertex-colored material per finish (roughness/metal/side), which cuts the
// number of draw calls; neon gets the same treatment and stays on the night glow ramp (neonMats).
// Tiers (userData.lod on a placed group): 'far' = landmarks and art, never distance culled; 'big' = camp
// structures; 'small' = decor, clutter and tent interiors (no shadows, culled close).
const BAKE_CELL=80,baked=[];const LOD_D={big:700,mid:220,small:150,inner:60};
const _bkC=new THREE.Vector3(),_bkB=new THREE.Box3();
function bakeTier(o,root){let t=null;for(let q=o;q&&q!==root;q=q.parent){const l=q.userData&&q.userData.lod;if(l&&(!t||t==='mid'&&(l==='small'||l==='inner')))t=l;}return t||'big';}   // poles and frames ('mid') of something small go when the small thing goes
const unifiedMats=new Map();const glowMats=new Set(); // tent canvas: emissive follows the night (see envUpdate)
function unifiedMat(m){
  if(!m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.map||m.normalMap||m.roughnessMap||m.metalnessMap||m.emissiveMap||m.alphaMap||m.aoMap||m.lightMap||m.bumpMap||m.displacementMap||m.envMap)return null;
  if(m.transparent||m.vertexColors||m.alphaTest>0||m.wireframe||Object.prototype.hasOwnProperty.call(m,'onBeforeCompile'))return null;
  const isNeon=neonMats.includes(m);
  if(!isNeon&&(m.emissiveIntensity>0&&(m.emissive.r+m.emissive.g+m.emissive.b)>0))return null;
  const glow=!isNeon&&m.userData.glow;
  const key=(isNeon?'N'+m.userData.k:glow?'G'+glow:'S')+'|'+m.roughness+'|'+m.metalness+'|'+m.side+'|'+m.flatShading+'|'+m.envMapIntensity;
  let u=unifiedMats.get(key);
  if(!u){
    u=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:m.roughness,metalness:m.metalness,side:m.side,flatShading:m.flatShading,envMapIntensity:m.envMapIntensity});
    if(isNeon||glow)u.userData.bt=2; // batch.js: the vertex color also colors the glow
    if(isNeon){u.color.setScalar(.25);u.emissive.setScalar(1);u.emissiveIntensity=m.emissiveIntensity;u.userData.k=m.userData.k;neonMats.push(u);
      u.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=vColor.rgb;');};
      u.customProgramCacheKey=()=>'neon-vc';}
    else if(glow){u.emissive.set(0xffc890);u.emissiveIntensity=0;u.userData.glow=glow;glowMats.add(u);
      u.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=vColor.rgb;');};
      u.customProgramCacheKey=()=>'neon-vc';}
    unifiedMats.set(key,u);
  }
  return {u,col:isNeon?m.emissive:m.color};
}
function bakeStatic(root){
  root.updateMatrixWorld(true);
  const buckets=new Map();const keep=[];
  root.traverse(o=>{
    if(o.isInstancedMesh||o.isPoints||o.isSprite||o.isSkinnedMesh||(o.isMesh&&Array.isArray(o.material))){keep.push(o);return;}
    if(!(o.isMesh||o.isLineSegments))return;
    {let q=o.parent;while(q&&q!==root){if(keep.includes(q))return;q=q.parent;}}
    const fam=GX.SURF?GX.SURF.prep(o,bakeTier(o,root)):0;   // seam: families, soft edges (may swap o.geometry)
    const keepIx=!LOOKS.OLD&&!o.isLineSegments&&o.geometry.index&&o.geometry.attributes.normal,ix=keepIx?o.geometry.index:null;   // shared corners stay shared: a rounded box costs no more corners than a plain one did
    const src=o.geometry.index&&!ix?o.geometry.toNonIndexed():o.geometry;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',floatAttr(src.attributes.position));
    if(!o.isLineSegments){if(src.attributes.normal)g.setAttribute('normal',floatAttr(src.attributes.normal));else{g.computeVertexNormals();}}
    const uni=o.isLineSegments?null:unifiedMat(o.material);
    const useUv=!uni&&!!(o.material.map||o.material.normalMap||o.material.roughnessMap||o.material.emissiveMap||o.material.alphaMap);
    if(useUv&&src.attributes.uv)g.setAttribute('uv',floatAttr(src.attributes.uv));
    g.applyMatrix4(o.matrixWorld);
    g.computeBoundingBox();g.boundingBox.getCenter(_bkC);
    const tier=bakeTier(o,root);const cell=Math.floor(_bkC.x/BAKE_CELL)+':'+Math.floor(_bkC.z/BAKE_CELL);
    const mat=uni?uni.u:o.material;if(!uni&&mat.userData&&mat.userData.glow)glowMats.add(mat);
    const key=mat.uuid+(o.isLineSegments?'L':'M')+'|'+tier+'|'+cell;
    if(!buckets.has(key))buckets.set(key,{mat,line:o.isLineSegments,pos:[],nor:[],uv:[],col:[],fam:[],idx:[],nv:0,useUv,uni:!!uni,tier});
    const b=buckets.get(key);b.pos.push(g.attributes.position.array);
    if(!LOOKS.OLD&&!b.line){const n=g.attributes.position.count,m=ix?ix.count:n,I=new Uint32Array(m);for(let i=0;i<m;i++)I[i]=b.nv+(ix?ix.getX(i):i);b.idx.push(I);b.nv+=n;if(uni)b.fam.push(new Uint8Array(n).fill(fam));}
    if(!b.line)b.nor.push(g.attributes.normal.array);
    if(b.useUv)b.uv.push(g.attributes.uv?g.attributes.uv.array:new Float32Array(g.attributes.position.count*2));
    if(uni){const n=g.attributes.position.count,c=new Float32Array(n*3),cc=uni.col;for(let i=0;i<n;i++){c[i*3]=cc.r;c[i*3+1]=cc.g;c[i*3+2]=cc.b;}b.col.push(c);}
  });
  const cat=(arrs,T=Float32Array)=>{let n=0;for(const a of arrs)n+=a.length;const out=new T(n);let off=0;for(const a of arrs){out.set(a,off);off+=a.length;}return out;};
  for(const b of buckets.values()){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(cat(b.pos),3));
    let m;
    if(b.line)m=new THREE.LineSegments(geo,b.mat);
    else{
      geo.setAttribute('normal',new THREE.BufferAttribute(cat(b.nor),3));
      if(b.useUv)geo.setAttribute('uv',new THREE.BufferAttribute(cat(b.uv),2));
      if(b.uni)geo.setAttribute('color',new THREE.BufferAttribute(cat(b.col),3));
      if(b.fam.length)geo.setAttribute('fam',new THREE.BufferAttribute(cat(b.fam,Uint8Array),1));if(b.idx.length)geo.setIndex(new THREE.BufferAttribute(cat(b.idx,Uint32Array),1));
      m=new THREE.Mesh(geo,b.mat);m.castShadow=b.tier!=='small'&&b.tier!=='inner';m.receiveShadow=true;
    }
    geo.computeBoundingSphere();m.frustumCulled=true;m.matrixAutoUpdate=false;m.updateMatrix();
    scene.add(m);baked.push({m,c:geo.boundingSphere.center,r:geo.boundingSphere.radius,tier:b.tier});
  }
  for(const o of keep)scene.attach(o);
}
// Per-frame world matrices, skipping hidden subtrees (thousands of hidden bones, dancers and far NPCs).
// A skipped child is flagged so it recomputes the moment it shows again. Build-time calls to updateMatrixWorld(true) are untouched.
const _nativeUMW=THREE.Object3D.prototype.updateMatrixWorld;
// Things that have not moved since last frame keep their matrix (most of the city stands still).
let umwN=0;
function fastUMW(o,force){
  if(o.matrixAutoUpdate){const p=o.position,q=o.quaternion,s=o.scale;let k=o._umw;   // k: the last numbers, as plain doubles side by side (an object with number fields costs a memory jump per number)
    if(k===undefined){k=o._umw=[NaN,.5,.5,.5,.5,.5,.5,.5,.5,.5];o._ump=null;}
    if(k[0]!==p.x||k[1]!==p.y||k[2]!==p.z||k[3]!==q._x||k[4]!==q._y||k[5]!==q._z||k[6]!==q._w||k[7]!==s.x||k[8]!==s.y||k[9]!==s.z||o._ump!==o.parent){if(!o._moved&&k[0]===k[0])FU.moved(o);
      k[0]=p.x;k[1]=p.y;k[2]=p.z;k[3]=q._x;k[4]=q._y;k[5]=q._z;k[6]=q._w;k[7]=s.x;k[8]=s.y;k[9]=s.z;o._ump=o.parent;o.updateMatrix();}}
  if(o.matrixWorldNeedsUpdate||force){if(o.matrixWorldAutoUpdate){if(o.parent===null)o.matrixWorld.copy(o.matrix);else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);}o.matrixWorldNeedsUpdate=false;force=true;umwN++;
    const W=WALK.cur;if(W.root){const e=o.matrixWorld.elements;if(o===W.root){W.x=e[12];W.y=e[13];W.z=e[14];}else if((e[12]-W.x)**2+(e[13]-W.y)**2+(e[14]-W.z)**2>W.r2)W.out=true;}}
  const ch=o.children;
  for(let i=0,n=ch.length;i<n;i++){const c=ch[i];
    if(!c.visible||c._hollow&&!c.children.length){if(force)c.matrixWorldNeedsUpdate=true;continue;}   // hollow: compactProp took everything out of it, so it carries nothing
    if(c._ride&&riding(c,force))continue;
    if(c.matrixWorldAutoUpdate===true||force===true){if(c.updateMatrixWorld!==_nativeUMW)c.updateMatrixWorld(force);else fastUMW(c,force);}}
}
// The crew of an art car: 32 bones each, and all of them move when the car does, though the pose changes only when their animation
// takes a step (updateArtCars says so with _pose). In between, a rider is carried along as one piece: each part that is drawn keeps
// its place in the body, and the skin stays as it was sent (a skin is stored relative to where the body was when the pose was made).
function riding(m,force){
  if(m._pose){m._pose=false;m.matrixWorldNeedsUpdate=true;fastUMW(m,true);_rideM.copy(m.matrixWorld).invert();for(const [o,rel] of m._ride)rel.multiplyMatrices(_rideM,o.matrixWorld);m._skin=true;return true;}
  if(force||m.matrixWorldNeedsUpdate){m.matrixWorld.multiplyMatrices(m.parent.matrixWorld,m.matrix);m.matrixWorldNeedsUpdate=false;for(const [o,rel] of m._ride)o.matrixWorld.multiplyMatrices(m.matrixWorld,rel);umwN++;}
  return true;
}
const _rideM=new THREE.Matrix4();
function makeRider(p){const m=p.model,L=[];m._pose=true;
  m.traverse(o=>{if(o.isMesh||o.isSprite||o.isPoints||o.isLine)L.push([o,new THREE.Matrix4()]);
    if(o.isSkinnedMesh&&!o.skeleton._rider){const k=o.skeleton,up=k.update;k._rider=true;k.update=function(){if(m._skin===false&&this.boneTexture)return;up.call(this);m._skin=m._skins>1;};}});
  m._skins=new Set(L.filter(q=>q[0].isSkinnedMesh).map(q=>q[0].skeleton)).size;m._ride=L;m.updateMatrixWorld=function(f){m._pose=true;_nativeUMW.call(this,f);};}   // somebody works out the whole car (a stand-in is made of it): start over from the pose
scene.matrixWorldAutoUpdate=false;
// distance culling for baked tiles, a slice of the list per frame
let bakeCursor=0;
function updateBakedLOD(force){
  if(!baked.length)return;const cp=camera.position;const k=VIEW/200;const n=force?baked.length:Math.ceil(baked.length/6);
  for(let j=0;j<n;j++){const b=baked[bakeCursor];bakeCursor=(bakeCursor+1)%baked.length;if(b.tier==='far')continue;
    const lim=LOD_D[b.tier]*(b.tier==='big'?k:Math.max(.75,k))+b.r;b.m.visible=(b.c.x-cp.x)**2+(b.c.y-cp.y)**2+(b.c.z-cp.z)**2<lim*lim;}
}
function shadowAll(g){g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;}

// ================= asset loading =================
const loader=new GLTFLoader();
// models ship as base64 inside .json so the artifact host can serve them
async function loadGLB(name){const r=await fetch(`assets/${name}.json`);if(!r.ok)throw new Error('Missing model '+name);const j=await r.json();const bin=Uint8Array.from(atob(j.glb),c=>c.charCodeAt(0));return loader.parseAsync(bin.buffer,'');}
const TEMPL={},CARS={},CLIPS={};
const CHAR_FILES={rogue:'anims_full',barbarian:'barbarian',knight:'knight',mage:'mage',hooded:'rogue_hooded'};
const CAR_LEN={truck:5.4,van:5.2,delivery:7.4,suv:4.9,sedan:4.7};
async function loadAssets(onProgress){
  let done=0;const total=Object.keys(CHAR_FILES).length+Object.keys(CAR_LEN).length;
  const tick=()=>onProgress(++done/total);
  await Promise.all([
    ...Object.entries(CHAR_FILES).map(async([k,f])=>{
      const g=await loadGLB(f);const s=g.scene;
      s.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=4;o.material.roughness=.75;o.material.userData.fam=9;}});
      s.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(s);
      TEMPL[k]={scene:s,scale:1.8/(box.max.y-box.min.y)};
      for(const a of g.animations)CLIPS[a.name]=a;
      tick();
    }),
    ...Object.keys(CAR_LEN).map(async f=>{
      if(GX.KIT&&!LOOKS.OLD){tick();return;}   // the cars are made in code now (gfx/carkit.js)
      const g=await loadGLB('car_'+f);const s=g.scene;
      s.traverse(o=>{if(o.isMesh){o.material.roughness=.55;o.material.metalness=.1;}});
      s.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(s);const size=box.getSize(new THREE.Vector3());
      const alongX=size.x>size.z;const len=alongX?size.x:size.z;
      CARS[f]={scene:s,scale:CAR_LEN[f]/len,alongX,minY:box.min.y,width:(alongX?size.z:size.x)*CAR_LEN[f]/len};
      tick();
    }),
    OLD_PEOPLE&&!LOOKS.OLD?CROWD.load():null, // the crowd as the same figures (gfx/crowd.js)
  ]);
  if(!OLD_PEOPLE){[PEOPLE,PHX]=await Promise.all([import('./gfx/people.js?v=8'),import('./gfx/phoenix.js?v=8')]);PEOPLE.init({templ:TEMPL.rogue.scene,clips:CLIPS});}
}
function carModel(f,o){const n=GX.KIT&&GX.KIT.make('car',Object.assign({type:f,bare:true},o));if(n)return n;const c=CARS[f];const g=new THREE.Group();const s=c.scene.clone(true);s.scale.setScalar(c.scale);s.position.y=-c.minY*c.scale;if(c.alongX)s.rotation.y=Math.PI/2;g.add(s);shadowAll(g);return g;}

// ================= festival masks: eight papier-mâché faces, painted in artkit.js =================
const MASK_N=8;
const maskAtlas=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');for(let i=0;i<MASK_N;i++)playaMask(g,(i%4)*256,Math.floor(i/4)*256,256,i);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;})();
const maskMats=[];
function maskMaterial(i){if(!maskMats[i]){const c=document.createElement('canvas');c.width=c.height=256;playaMask(c.getContext('2d'),0,0,256,i);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;maskMats[i]=new THREE.MeshStandardMaterial({map:t,alphaTest:.5,side:THREE.DoubleSide,roughness:.55});maskMats[i].userData.fam=9;}return maskMats[i];}
const headBoxes={};
const maskGeos={}; // one mask shape per kind of head
function attachMask(g,m,kind,idx){
  const head=m.getObjectByName('head');if(!head)return;
  let hb=headBoxes[kind];
  if(!hb){let hm=null;m.traverse(x=>{if(x.isMesh&&/Head/.test(x.name)&&!hm)hm=x;});if(!hm)return;hb=headBoxes[kind]=new THREE.Box3().setFromObject(hm);}
  const w=(hb.max.x-hb.min.x)*.82,h=w*1.12;
  let geo=maskGeos[kind];if(!geo){geo=maskGeos[kind]=new THREE.PlaneGeometry(w,h,6,6);const pa=geo.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i)/w;pa.setZ(i,-x*x*w*.55);}geo.computeVertexNormals();}
  const mk=new THREE.Mesh(geo,maskMaterial(idx));mk.position.set(0,(hb.min.y+hb.max.y)/2+h*.04,hb.max.z+.015);mk.castShadow=true;g.add(mk);head.attach(mk);
}

// ================= characters =================
const tintCache={};
// One skinned mesh per character. The KayKit parts share one texture atlas, so the merged shape is built once per kind
// (and per set of visible parts) and each character only gets a material with its tint colors, one for each sort of part. A part in plain cloth (o.flat) leaves the
// atlas out: the fourth number of its tint is 1.
// Everything a person wears belongs to family 9 of the light model (gfx/shade.js): it keeps its own colors in the shade and takes no dust.
const charGeoCache={},charMatCache={},clothMats={};
const charSlot=n=>/Body/.test(n)?1:/Cape/.test(n)?2:/Hat|Helmet/.test(n)?3:/Head/.test(n)?4:/Leg/.test(n)?5:/Arm/.test(n)?6:0;
const clothMat=color=>{let m=clothMats[color];if(!m){m=clothMats[color]=new THREE.MeshStandardMaterial({color,roughness:.9,metalness:0});m.userData.fam=9;m.userData.cloth=1;}return m;};
function mergeCharacterParts(m,kind){
  m.updateMatrixWorld(true);
  const sk=[];m.traverse(x=>{if(x.isSkinnedMesh&&x.visible)sk.push(x);});if(sk.length<2)return;
  const base=sk[0],bones=base.skeleton.bones,paint=(sk.find(q=>q.material.map)||base).material,map=paint.map;
  const okMat=mt=>mt&&!Array.isArray(mt)&&(mt.userData.cloth||mt.isMeshStandardMaterial&&mt.map===map&&!mt.transparent&&mt.side===paint.side&&!Object.prototype.hasOwnProperty.call(mt,'onBeforeCompile'));if(!map)return;
  for(const q of sk){if(q.skeleton.bones.length!==bones.length||q.skeleton.bones.some((b,i)=>b!==bones[i])||!q.bindMatrix.equals(base.bindMatrix)||q.parent!==base.parent||!q.matrix.equals(base.matrix)||!okMat(q.material)||!q.geometry.attributes.skinIndex||!q.geometry.attributes.normal||!q.geometry.attributes.uv)return;}
  const rigid=[];m.traverse(x=>{if(x.isMesh&&!x.isSkinnedMesh&&x.visible&&!x.children.length&&okMat(x.material)&&bones.includes(x.parent)&&x.geometry.attributes.normal&&x.geometry.attributes.uv)rigid.push(x);});
  const parts=[...sk,...rigid];const gkey=kind+'|'+parts.map(q=>q.name+(q.isSkinnedMesh?'s':'r')).join(',');
  let geo=charGeoCache[gkey];
  if(geo===undefined){
    const list=[];const bmInv=base.bindMatrix.clone().invert();
    for(const q of parts){const src=q.geometry;const gq=new THREE.BufferGeometry();const n=src.attributes.position.count;
      gq.setAttribute('position',floatAttr(src.attributes.position));gq.setAttribute('normal',floatAttr(src.attributes.normal));gq.setAttribute('uv',floatAttr(src.attributes.uv)); // plain floats: the models ship packed as int16, which a matrix would clamp
      const si=new Uint16Array(n*4),sw=new Float32Array(n*4);
      if(q.isSkinnedMesh){gq.applyMatrix4(new THREE.Matrix4().copy(base.skeleton.boneInverses[0]).invert().multiply(q.skeleton.boneInverses[0])); // every part is packed to its own scale: bring it into the first part's space
        const a=src.attributes.skinIndex,w=src.attributes.skinWeight;for(let i=0;i<n;i++)for(let k=0;k<4;k++){si[i*4+k]=a.getComponent(i,k);sw[i*4+k]=w.getComponent(i,k);}}
      else{const bi=bones.indexOf(q.parent);for(let i=0;i<n;i++){si[i*4]=bi;sw[i*4]=1;}
        // rigid part riding a bone: express it in the skin's bind space so that bone carries it
        gq.applyMatrix4(new THREE.Matrix4().copy(bmInv).multiply(new THREE.Matrix4().copy(base.skeleton.boneInverses[bi]).invert()).multiply(q.matrix));}
      gq.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));gq.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
      const pt=new Float32Array(n).fill(charSlot(q.name));gq.setAttribute('part',new THREE.BufferAttribute(pt,1));
      if(src.index)gq.setIndex(src.index.clone());else{const ix=new Uint32Array(n);for(let i=0;i<n;i++)ix[i]=i;gq.setIndex(new THREE.BufferAttribute(ix,1));}
      list.push(gq);}
    geo=charGeoCache[gkey]=mergeGeometries(list,false)||null;
  }
  if(!geo)return;
  const tint=[0,1,2,3,4,5,6].map(()=>new THREE.Vector4(1,1,1,0));for(const q of parts){const c=q.material.color;tint[charSlot(q.name)].set(c.r,c.g,c.b,q.material.userData.cloth?1:0);}
  const mkey=map.uuid+'|'+tint.map(c=>c.toArray().map(v=>v.toFixed(3)).join()).join(';');
  let mat=charMatCache[mkey];
  if(!mat){mat=paint.clone();mat.color.set(0xffffff);mat.userData.tint=tint;mat.userData.fam=9;mat.userData.fxWrapped=true;
    mat.onBeforeCompile=function(sh){fxUniforms(sh,this);sh.uniforms.uTint={value:this.userData.tint};
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float part;varying float vPart;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPart=part;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 uTint[7];varying float vPart;').replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 pTint=uTint[int(vPart+.5)];vec4 diffuseColor = vec4( diffuse*pTint.rgb, opacity );')
        .replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuse*pTint.rgb,pTint.w);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.9,pTint.w);');};
    mat.customProgramCacheKey=()=>'char-tint';charMatCache[mkey]=mat;}
  const mesh=new THREE.SkinnedMesh(geo,mat);mesh.name='CharacterMerged';mesh.position.copy(base.position);mesh.quaternion.copy(base.quaternion);mesh.scale.copy(base.scale);
  mesh.castShadow=base.castShadow;mesh.receiveShadow=base.receiveShadow;base.parent.add(mesh);mesh.bind(base.skeleton,base.bindMatrix);
  for(const q of parts)q.parent.remove(q);
}
function tintMat(base,color){const k=base.uuid+color;if(!tintCache[k]){const m=base.clone();m.color.set(color);tintCache[k]=m;}return tintCache[k];}
const TINTS=[0xff8cc6,0x8cf3ff,0xffe68c,0xc3a8ff,0xffab7a,0x9effcf,0xffffff,0xa9b0ff,0xff8080,0xd8d8d8,0xfff2c0];
const SKIN_TONES=[0xffffff,0xf0d0b8,0xd9a982,0xb07a52,0x8a5a3a,0x6a432b];
const KINDS=['rogue','barbarian','knight','mage','hooded'];
const NAMES=['Sparkle Pony','Dusty','Captain Glitter','Moonbeam','Professor Flapjack','Lady Wombat','Tumbleweed','Kaleido','Biscuit','Zephyr','Mothra','Pickles','Sunshine','Disco Stu','Feather','Gravity','Noodle','Wildflower','Sir Reginald','Turbo','Juniper','Velvet','Cosmo','Snack Pack'];
// free what one character owns (its belt, mask and beak geometry, skeleton bone textures, the mixer); shared materials and the
// cached tint/mat/neon materials stay. Also takes a group: any character inside it is freed (REVIEW 96)
function disposeCharacter(c){
  if(!c)return;const g=c.isObject3D?c:c.g;if(!g)return;if(g.parent)g.parent.remove(g);
  g.traverse(x=>{const ch=x.userData&&x.userData.char;if(ch&&ch.dusty){PEOPLE.dispose(ch);return;}if(ch&&ch.mixer){ch.mixer.stopAllAction();ch.mixer.uncacheRoot(ch.model);}
    if(x.isSkinnedMesh&&x.skeleton)x.skeleton.dispose();
    if(x.userData&&x.userData.cGeo&&x.geometry)x.geometry.dispose();if(x.userData&&x.userData.cMat&&x.material)x.material.dispose();});
}
// The animation writes a quaternion into every bone, and three.js answers each one by working out the Euler angles too, which hardly
// anyone reads. For bones they are worked out only when somebody asks for .rotation.
function lazyEuler(o){const e=o.rotation,q=o.quaternion;let stale=false;q._onChange(()=>{stale=true;});
  Object.defineProperty(o,'rotation',{configurable:true,enumerable:true,get(){if(stale){stale=false;e.setFromQuaternion(q,undefined,false);}return e;}});}
const BELT=new THREE.TorusGeometry(.36,.025,6,24),VEST=new THREE.TorusGeometry(.33,.05,6,20); // one shape for everybody's glowing belt, one for every Ranger's stripe
function makeCharacter(o){
  o=o||{};
  const kind=o.kind||pick(KINDS);const t=TEMPL[kind];
  if(!OLD_PEOPLE){ // the same draws in the same order as below, so the city is unchanged; the look comes from gfx/people.js and gfx/phoenix.js
    const d={kind,body:o.body!=null?o.body:pick(TINTS),cape:o.cape!=null?o.cape:pick(TINTS),hat:o.hat!=null?o.hat:pick(TINTS),skin:o.skin!=null?o.skin:pick(SKIN_TONES),mask:-1,neon:null};
    if(o.mask!==false&&(o.mask!=null||rnd()<.38))d.mask=o.mask!=null?o.mask:Math.floor(rnd()*MASK_N);
    if(o.neon!==false)d.neon=o.neon||pick(NEONS);
    return o.bird?PHX.make(PHX.spec(o.id,o),o):PEOPLE.make(PEOPLE.spec(o,d),o);
  }
  const body=o.body!=null?o.body:pick(TINTS),cape=o.cape!=null?o.cape:pick(TINTS),hat=o.hat!=null?o.hat:pick(TINTS),skin=o.skin!=null?o.skin:pick(SKIN_TONES);
  const g=new THREE.Group();const m=cloneSkinned(t.scene);m.scale.setScalar(t.scale);g.add(m);
  m.traverse(x=>{
    if(!x.isMesh)return;x.frustumCulled=false;
    const n=x.name;
    // flat: plain cloth in exactly these colors (the Greyscale jumpsuits); the tints below multiply the painted costume
    if(o.flat&&/Body|Leg|Arm|Cape|Hat|Helmet/.test(n))x.material=clothMat(/Cape/.test(n)?cape:/Hat|Helmet/.test(n)?hat:/Leg/.test(n)&&o.legs!=null?o.legs:body);
    else if(/Body|Leg/.test(n))x.material=tintMat(x.material,body);
    else if(/Cape/.test(n))x.material=tintMat(x.material,cape);
    else if(/Hat|Helmet/.test(n))x.material=tintMat(x.material,hat);
    else if(/Head|Arm/.test(n)&&skin!==0xffffff)x.material=tintMat(x.material,skin);
  });
  g.updateMatrixWorld(true);
  const hips=m.getObjectByName('hips'),chest=m.getObjectByName('chest');
  if(o.mask!==false&&(o.mask!=null||rnd()<.38))attachMask(g,m,kind,o.mask!=null?o.mask:Math.floor(rnd()*MASK_N));
  if(o.neon!==false&&hips){
    const hp=new THREE.Vector3();hips.getWorldPosition(hp);
    const belt=new THREE.Mesh(BELT,neon(o.neon||pick(NEONS)));
    belt.rotation.x=Math.PI/2;belt.position.set(0,hp.y+.02,0);g.add(belt);hips.attach(belt);
  }
  const wings=o.wings&&chest?attachWings(g,chest,o.bird):null;
  const c={g,model:m,mixer:null,actions:{},cur:null,lock:0,acc:0,kind,wings};g.userData.char=c;
  if(o.bird)attachBird(c,o); // measures the head and hides the hat under a crest, so it comes before the parts are joined
  // body, head, arms, legs, hat and cape become one skinned mesh (one draw call instead of eight). Not for people with a part the story still needs (cull:false)
  if(o.cull!==false||o.bird){try{mergeCharacterParts(m,kind);}catch(e){console.warn('character merge',kind,e);}}
  g.updateMatrixWorld(true);
  // let the renderer skip characters that are off screen: bounds from the posed skin, padded for every animation (lying down, dancing)
  if(o.cull!==false)m.traverse(x=>{if(!x.isSkinnedMesh)return;try{x.skeleton.update();x.computeBoundingSphere();const b=x.boundingSphere;if(b&&isFinite(b.radius)&&b.radius>0){b.radius=b.radius*1.6+.4;x.frustumCulled=true;}}catch(_){x.frustumCulled=false;}});
  m.traverse(b=>{if(b.isBone)lazyEuler(b);});
  c.mixer=new THREE.AnimationMixer(m);return c;
}
// Phoenix is a fiery bird-person: beak, flame crest (unless a costume hat covers it), tail feathers, big wings, a touch taller
const featherGeo=(()=>{const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(.12,.35,0,1);sh.quadraticCurveTo(-.12,.35,0,0);return new THREE.ShapeGeometry(sh,8);})();
const FIRE_COLS=[0xffd23f,0xffa02e,0xff6b35,0xff3b2e,0xd7263d];
function attachBird(c,o){
  const m=c.model,g=c.g,head=m.getObjectByName('head'),hips=m.getObjectByName('hips');
  g.scale.setScalar(1.12);
  let hm=null;m.traverse(x=>{if(x.isMesh&&/Head/.test(x.name)&&!hm)hm=x;});
  g.updateMatrixWorld(true);
  const hb=hm?new THREE.Box3().setFromObject(hm):null;
  c.crest=[];
  if(head&&hb){
    const hw=hb.max.x-hb.min.x,cy=(hb.min.y+hb.max.y)/2,cz=(hb.min.z+hb.max.z)/2;
    // beak: a short golden hook on the face
    const beakM=new THREE.MeshStandardMaterial({color:0xffb020,emissive:0xff7a00,emissiveIntensity:.35,roughness:.35,metalness:.2});beakM.userData.fam=9;
    const hh=hb.max.y-hb.min.y;
    const beak=new THREE.Mesh(new THREE.ConeGeometry(hw*.12,hw*.38,10),beakM);beak.rotation.x=Math.PI/2+.3;beak.position.set(0,hb.min.y+hh*.34,hb.max.z+hw*.1);beak.castShadow=true;beak.userData.cGeo=beak.userData.cMat=1;g.add(beak);head.attach(beak);
    if(o.crest){
      // where the top of the hair is under each feather, so the crest grows out of the head instead of hovering over it
      const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),crestY=(z,y)=>{if(LOOKS.OLD)return y;ray.set(new THREE.Vector3(0,hb.max.y+1,z),down);const h=ray.intersectObject(hm,false)[0];return h?h.point.y-hw*.27:y-hw*.2;};   // the head sinks about .2 of its width when the idle clip takes over from the bind pose
      // a flame crest that runs front to back over the top of the head and sweeps back, like a cockatoo's
      m.traverse(x=>{if(x.isMesh&&/Hat/.test(x.name))x.visible=false;});
      const cf=hw*(LOOKS.OLD?.28:.33),cl=hw*(LOOKS.OLD?.62:.5);   // first feather, length of the row
      for(let i=0;i<6;i++){const k=i/5;const f=new THREE.Mesh(featherGeo,neon(FIRE_COLS[[0,1,0,2,3,4][i]],.9));f.material.side=THREE.DoubleSide;
        const len=hw*(.55+Math.sin(k*Math.PI)*.55+(1-k)*.1);f.scale.set(hw*.75,len,1);f.position.set((i%2?.02:-.02)*hw,crestY(cz+cf-k*cl,hb.max.y-hw*.1-k*hw*.08),cz+cf-k*cl);f.rotation.set(-.25-k*1.05,Math.PI/2,0);
        g.add(f);head.attach(f);c.crest.push({f,len,ph:i*1.7});}
    }
  }
  if(hips){const hp=new THREE.Vector3();hips.getWorldPosition(hp);
    for(let i=0;i<5;i++){const a=(i-2)/2;const f=new THREE.Mesh(featherGeo,neon(FIRE_COLS[i],.85));f.material.side=THREE.DoubleSide;f.scale.set(.5,.75-Math.abs(a)*.18,1);f.position.set(a*.12,hp.y-.05,-.3);f.rotation.set(-2.35,0,a*.5);g.add(f);hips.attach(f);}}
  c.bird=true;c.emberT=0;
}
function updatePhoenixLook(dt){
  const c=player;if(!c||!c.bird)return;const t=performance.now()*.001;
  if(c.dusty){const air=P.flying||!!(P.sky&&!P.sky.canopy);c.st={air,canopy:!!(P.sky&&P.sky.canopy),armed:armed()&&!air};}
  for(const k of c.crest)k.f.scale.y=k.len*(1+.14*Math.sin(t*9+k.ph)+.06*Math.sin(t*23+k.ph*2));
  if(c.wingSides){const air=P.flying||(P.sky&&!P.sky.canopy);const sp=Math.hypot(P.vel.x,P.vel.z);
    const amp=air?.5:P.sky?.12:sp>5?.16:.05,freq=air?8:P.sky?3:sp>5?7:1.6,base=air?.15:P.sky?.35:0;
    c.flapT=(c.flapT||0)+dt*freq;const tk=armed()&&!air?1:0;c.tuck=(c.tuck||0)+(tk-(c.tuck||0))*Math.min(1,dt*7); // wings tuck in behind him while he holds a gun, so you can see it
    for(const w of c.wingSides){w.rotation.z=w.userData.s*(base+amp*Math.sin(c.flapT)*(1-c.tuck*.7)-c.tuck*.25);w.scale.setScalar(1-c.tuck*.5);}}
  // embers drift off Phoenix, more when he runs, none while hidden or riding the plane
  if(!P.hidden&&!(P.ride&&P.ride.drop)&&!P.flying){c.emberT-=dt;if(c.emberT<=0){const sp=Math.hypot(P.vel.x,P.vel.z);c.emberT=sp>5?.05:.16;const f=c.g.position;if(!c.dusty)emitTrail(f.x-Math.sin(P.heading)*.3,f.y+1.9,f.z-Math.cos(P.heading)*.3,.55);else{const s=c.emberS=-(c.emberS||1);emitTrail(f.x-Math.sin(P.heading)*.5+Math.cos(P.heading)*s*.62,f.y+.95,f.z-Math.cos(P.heading)*.5-Math.sin(P.heading)*s*.62,.55);};}}
}
function attachWings(g,chest,big){
  const cp=new THREE.Vector3();chest.getWorldPosition(cp);
  const wings=new THREE.Group();wings.position.set(0,cp.y+.28,-.36);wings.rotation.x=-.2;
  const sides=[];const n=big?7:5,sc=big?1.55:1;
  for(const s of[-1,1]){const side=new THREE.Group();side.userData.s=s;side.position.x=s*.1;wings.add(side);sides.push(side);
    for(let i=0;i<n;i++){
      const f=new THREE.Mesh(featherGeo,neon(FIRE_COLS[Math.min(4,Math.floor(i*5/n))],.8));f.material.side=THREE.DoubleSide;
      const len=(.95-i*(.5/n))*sc;f.scale.set(1.2*sc,len,1);f.position.set(s*.02,0,0);
      f.rotation.z=-s*(.3+i*(1.5/n));f.rotation.y=s*.45;side.add(f);
    }}
  g.add(wings);chest.attach(wings);wings.userData.sides=sides;return wings;
}
function play(c,name,fade,ts){
  fade=fade==null?.22:fade;ts=ts||1;
  if(c.dusty){if(name==='Idle'&&c.idle)name=c.idle;else if(name==='Cheer'&&c.dance)name=c.dance;}
  if(c.cur===name){c.actions[name].setEffectiveTimeScale(ts);return;}
  let a=c.actions[name];
  if(!a){const clip=CLIPS[name];if(!clip)return;a=c.mixer.clipAction(clip);c.actions[name]=a;a.time=rnd()*clip.duration;}
  if(name==='Jump_Full_Short'||name==='Interact'||name==='PickUp'){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.reset();}
  a.enabled=true;a.setEffectiveTimeScale(ts);a.setEffectiveWeight(1);a.fadeIn(fade).play();
  if(c.cur&&c.actions[c.cur])c.actions[c.cur].fadeOut(fade);
  c.cur=name;
}
const ANIM={idle:'Idle',dance:'Cheer',ride:'Sit_Chair_Idle',bike:OLD_PEOPLE?'Sit_Chair_Idle':'Ride_Bike',sit:'Sit_Floor_Idle',lie:'Lie_Idle'};
function animPerson(c,mode,dt,speed){
  if(c.lock>0){c.lock-=dt;c.mixer.update(dt);return;}
  if(mode==='walk'){if(speed>.3){if(speed>3)play(c,'Running_A',.2,clamp(speed/6.5,.8,1.75));else play(c,'Walking_A',.2,clamp(speed/1.6,.6,1.6));}else play(c,'Idle');}
  else if(mode==='bike'&&c.dusty)play(c,'Ride_Bike',.22,clamp(Math.abs(speed)/7,.02,2.2));
  else play(c,mode==='bike'?'Sit_Chair_Idle':ANIM[mode]||'Idle');
  c.mixer.update(dt);
}
function oneShot(c,name,dur){play(c,name,.12);c.lock=dur;}
// split clips into lower body (legs, hips) and upper body (spine up) so Phoenix can run and aim at once
const UPPER_RE=/^(spine|chest|head|upperarm|lowerarm|wrist|hand|handslot)/;
function partClip(name,upper){
  const key=name+(upper?'__up':'__low');if(CLIPS[key])return key;const c=CLIPS[name];if(!c)return null;
  const tr=c.tracks.filter(t=>UPPER_RE.test(t.name.split('.')[0])===upper);
  CLIPS[key]=new THREE.AnimationClip(key,c.duration,tr);return key;
}
function playUpper(c,name,fade){
  const key=partClip(name,true);if(!key)return;c.up=c.up||{actions:{},cur:null};const U=c.up;fade=fade==null?.15:fade;
  if(U.cur===key)return;let a=U.actions[key];if(!a){a=c.mixer.clipAction(CLIPS[key]);U.actions[key]=a;}
  a.reset();a.enabled=true;a.setEffectiveWeight(1);a.fadeIn(fade).play();if(U.cur&&U.actions[U.cur])U.actions[U.cur].fadeOut(fade);U.cur=key;
}
// The animation only rewrites a bone when its own pose changes, so last frame's aim bend must come off first or it piles up and the body spins
function unbend(c){if(c.bent){c.bent.o.quaternion.copy(c.bent.q);c.bent=null;}}
function stopUpper(c){unbend(c);const U=c.up;if(!U||!U.cur)return;U.actions[U.cur].fadeOut(.2);U.cur=null;if(c.cur&&c.cur.endsWith('__low')){const full=c.cur.replace('__low','');c.cur=null;play(c,full,.2);}}
const _am=new THREE.Vector3();
function animArmed(dt,spd){
  const c=player;const rifle=W.def&&W.def.hold==='rifle';
  if(c.lock>0)c.lock=Math.max(0,c.lock-dt); // a jump/pick-up/interact lock must run out with a gun out too, or Phoenix can't move again
  let legs='Idle';
  if(spd>.3){const fwdX=Math.sin(P.heading),fwdZ=Math.cos(P.heading);const f=(P.vel.x*fwdX+P.vel.z*fwdZ)/spd,sd=(P.vel.x*fwdZ-P.vel.z*fwdX)/spd;
    if(f>.5)legs=spd>7?'Running_A':'Walking_A';else if(f<-.5)legs='Walking_Backwards';else legs=sd>0?'Running_Strafe_Left':'Running_Strafe_Right';}
  if(!P.onGround)legs='Jump_Idle';
  const lk=partClip(legs,false);if(lk)play(c,lk,.18,legs==='Walking_Backwards'?clamp(spd/2,.7,1.6):clamp(spd/6.5,.8,1.6));
  const firing=(W.fireHeld||W.clock-W.lastShot<.25)&&!W.over;
  playUpper(c,firing?(rifle?'2H_Ranged_Shooting':'1H_Ranged_Shooting'):(rifle?'2H_Ranged_Aiming':'1H_Ranged_Aiming'));
  unbend(c);c.mixer.update(dt);
  // bend the spine toward where the camera aims
  const ch=c.model.getObjectByName('chest');if(ch){c.bent={o:ch,q:ch.quaternion.clone()};ch.rotation.x+=clamp((camPitch-.25)*.9,-.6,.7);}
}

// ================= structures =================
// seam: kit(kind, sizes) gives the parts of a new camp shape, or null for the old one. Random draws, obstacles and roofs stay here.
const kit=(k,o)=>{const g=GX.KIT&&GX.KIT.make(k,o);return g?[g]:null;};if(GX.KIT)GX.KIT.init({neon});
function hexayurt(){const g=new THREE.Group();const r=R(2.4,3.4);g.add(...kit('hexayurt',{r})||[M(G.hex,mat(LOOKS.OLD?0xe4e7ea:0xf6ead2,{roughness:LOOKS.OLD?.45:.6,metalness:LOOKS.OLD?.3:0}),r,2.4,r,0,1.2,0),M(G.cone6,mat(LOOKS.OLD?0xd3d8dc:0xf0dfc4,{roughness:LOOKS.OLD?.5:.6,metalness:LOOKS.OLD?.3:0}),r,1.3,r,0,3.05,0)]);return{g,obs:[[0,0,r]],roofs:[{t:'hex',r:r+.1}]};}
function tent(){const g=new THREE.Group();const c=pick(FABRIC);const n=kit('tent',{color:c});if(n)g.add(...n);else{const t=M(G.cone4,mat(c,{roughness:.9}),2,2.2,2.6,0,1.1,0);t.rotation.y=Math.PI/4;g.add(t);}return{g,obs:[[0,0,1.9]]};}
function dome(r){const g=new THREE.Group();r=r||R(3.5,6);const n=kit('dome',{r});if(n)g.add(...n);else{g.add(M(G.hemi,domeMat,r,r,r));const e=new THREE.LineSegments(G.hemiEdges,strutMat);e.scale.set(r*1.005,r*1.005,r*1.005);g.add(e);}return{g,obs:[[0,0,r*.92]],roofs:[{t:'dome',r:r+.05}]};}
function shade(w,d){const g=new THREE.Group();w=w||R(6,10);d=d||R(5,8);const n=kit('shade',{w,d});if(n)g.add(...n);else{const pm=mat(0x8c9095,{metalness:.8,roughness:.4});for(const sx of[-1,1])for(const sz of[-1,1])g.add(M(G.cyl,pm,.07,2.7,.07,sx*w/2,1.35,sz*d/2));const top=M(new THREE.PlaneGeometry(1,1,6,6),aluMat,w+.6,d+.6,1,0,2.7,0);top.rotation.x=-Math.PI/2;const p=top.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,-(1-4*x*x)*(1-4*y*y)*.06);}top.geometry.computeVertexNormals();g.add(top);}return{g,obs:[[w/2,d/2,.3],[-w/2,d/2,.3],[w/2,-d/2,.3],[-w/2,-d/2,.3]],roofs:[{t:'rect',hw:w/2+.3,hd:d/2+.3,y:2.7}]};}
function parkedCar(){const f=pick(['delivery','delivery','van','suv','sedan','truck']);const n=kit('car',{type:f,length:CAR_LEN[f]}),g=n?n[0]:carModel(f);return{g,obs:[[0,-CAR_LEN[f]*.28,1.4],[0,CAR_LEN[f]*.28,1.4]]};}
function flag(){const g=new THREE.Group();const h=R(5,8),c1=pick(COSTUME),c2=pick(NEONS),n=kit('flag',{h,color:c1===0x2a2a30?0xff5f9e:c1===0x6b4f3a?0xffb52e:c1,light:c2});/* a black or a brown flag reads as a hole in the sky; the dice stay as they fell */if(n)g.add(...n);else{g.add(M(G.cyl,mat(0x77787a,{metalness:.7,roughness:.4}),.05,h,.05,0,h/2,0));const fl=M(new THREE.PlaneGeometry(1.4,.9,4,1),mat(c1,{side:THREE.DoubleSide}),1,1,1,.72,h-.55,0);g.add(fl,M(G.sph,neon(c2),.16,.16,.16,0,h+.1,0));}return{g,obs:[]};}
function maskPost(){const g=new THREE.Group();const h=R(3,4.6);g.add(M(G.cyl,mat(0x5b4632),.07,h,.07,0,h/2,0));const n=rnd()<.4?2:1;for(let k=0;k<n;k++){const sz=R(1.1,1.6);const mk=new THREE.Mesh(new THREE.PlaneGeometry(sz,sz*1.1),maskMaterial(Math.floor(rnd()*MASK_N)));mk.position.set(0,h-k*1.5+.1,.09);mk.rotation.z=R(-.15,.15);g.add(mk);const back=mk.clone();back.rotation.y=Math.PI;back.position.z=-.09;g.add(back);}return{g,obs:[[0,0,.25]]};}
function potty(){const g=new THREE.Group();g.add(...kit('potty',{})||[M(G.box,mat(0x2c6fd1,{roughness:.5}),1.3,2.3,1.3,0,1.15,0),M(G.box,mat(0xf2f2f2,{roughness:.5}),1.4,.12,1.4,0,2.36,0)]);return{g,obs:[[0,0,.9]]};}
function lampPost(dyn){const g=new THREE.Group();const n=kit('lampPost',{dyn:!!dyn});if(n){g.add(...n);return{g,obs:[[0,0,.3]]};}const w=mat(0x5b4632);g.add(M(G.cyl,w,.07,3.4,.07,0,1.7,0),M(G.box,w,.9,.07,.07,.4,3.35,0));if(!dyn)g.add(M(G.box,neon(0xffb35a),.22,.32,.22,.8,3.05,0));return{g,obs:[[0,0,.3]]};}

const bulbPos=[],bulbCol=[];
function strand(a,b,n,palette){const sag=R(.4,1);for(let i=0;i<=n;i++){const t=i/n;const c=new THREE.Color(pick(palette));bulbPos.push(lerp(a.x,b.x,t),lerp(a.y,b.y,t)-Math.sin(t*Math.PI)*sag,lerp(a.z,b.z,t));bulbCol.push(c.r,c.g,c.b);}}
const WARM=[0xffc46b,0xffb347,0xffe1a8];const RAINBOW=[0xff4fa8,0x46f1ff,0xb4ff39,0xffd23f,0x9b6bff,0xff6b35];
const camSitters=[];

function fillBlock(h0,h1,r0,r1){
  const rm=(r0+r1)/2;
  const arcLen=(h1-h0)/12*TAU*rm;const n=Math.max(2,Math.floor(arcLen/18));
  const slots=[];
  for(let i=0;i<n;i++){const h=lerp(h0,h1,(i+.5)/n)+R(-.03,.03);for(const rr of [r0+6,r1-6]){if(rnd()<.85)slots.push([h,rr+R(-1.5,1.5)]);}}
  const pts=[];
  // Placement waits until the block is planned, so a walk-in tent can take a tent slot and push decor out of its way.
  // Every builder still runs in the same order, so the random stream (and the rest of the city) is unchanged.
  const pend=[],tslots=[],foot=[];const pl=(b,x,z,rot,parent,lod)=>pend.push([b,x,z,rot,parent,lod]);
  const footR=b=>{let m=.8;for(const o of (b.obs||[]))m=Math.max(m,Math.hypot(o[0],o[1])+o[2]);return m;};
  for(const [h,r] of slots){
    const p=clockPos(h,r);const face=-h/12*TAU+R(-.2,.2);
    const t=rnd();let b;
    if(t<.2)b=hexayurt();else if(t<.34)b=tent();else if(t<.52)b=dome(R(3,5.5));else if(t<.7){b=shade(R(5,7),R(4,6));if(rnd()<.5)camSitters.push(p.clone());}else b=parkedCar();
    const rot0=face+(b.g.children[0]&&b.g.children[0].type==='Group'&&t>=.7?Math.PI/2:!LOOKS.OLD&&t<.52&&r>rm?Math.PI:0);   // new tents have a door: it looks at the nearer street (they are round, so nothing else turns)
    if(t>=.2&&t<.34&&TENTMOD)tslots.push({p,h,r,b,rot0});else{pl(b,p.x,p.z,rot0);foot.push({p,R:footR(b)});}
    pts.push(p);
    if(rnd()<.35){const f=clockPos(h+R(-.05,.05),r+R(-4,4));pl(flag(),f.x,f.z,R(0,TAU),null,'small');}
    if(PR&&PR.buildCampDecor&&rnd()<.42){const kd=pick(['couch','rug','banner','lightpole','bikepile','sign','lounge','couch','rug','lightpole']);const off=r<rm?5.5:-5.5;const f=clockPos(h+R(-.03,.03),r+off);const d=PR.buildCampDecor(kd,Math.floor(rnd()*1e6));pl({g:d.g,obs:d.obs||[]},f.x,f.z,-h/12*TAU+(r<rm?Math.PI:0)+R(-.4,.4),null,'small');}
    if(rnd()<.3){const f=clockPos(h+R(-.04,.04),r+(r<rm?-4.5:4.5));pl(maskPost(),f.x,f.z,-h/12*TAU+(r<rm?Math.PI:0),null,'small');}
  }
  // tent slots become walk-in tents where there is room, door to the nearest street; tight spots keep the little cone tent
  const walk=[];
  if(tslots.length)withRng(9100+Math.round(h0*100)*7+Math.round(r0),()=>{
    for(const ts of tslots){
      let free=Math.min(ts.r-(r0-5)-4.5,(r1+5)-ts.r-4.5);
      for(const q of foot)free=Math.min(free,d2(ts.p,q.p)-q.R-.6);
      for(const q of tslots)if(q!==ts)free=Math.min(free,d2(ts.p,q.p)/2-.3);
      const kind=pickTentKind(true),sz=tentSize(kind);
      if(free<3){pl(ts.b,ts.p.x,ts.p.z,ts.rot0);foot.push({p:ts.p,R:footR(ts.b)});continue;}
      if(sz.R>free){sz.opts.R=Math.max(3,sz.opts.R-(sz.R-free));}
      const toInner=ts.r-(r0-5)<(r1+5)-ts.r;
      const rot=(toInner?Math.atan2(-ts.p.x,-ts.p.z):Math.atan2(ts.p.x,ts.p.z))+R(-.12,.12);
      const T=placeTent(kind,ts.p.x,ts.p.z,rot,sz.opts,'c'+TENTS.list.length);walk.push(T);
    }
  });
  for(const a of pend){if(a[5]==='small'&&walk.some(T=>d2({x:a[1],z:a[2]},T)<T.R+footR(a[0])*.6+.5))continue;place(...a);}
  const pal=rnd()<.5?WARM:RAINBOW;
  for(let i=0;i+1<pts.length;i+=2){const a=pts[i].clone(),b=pts[i+1].clone();a.y=3.4;b.y=3.4;strand(a,b,14,pal);}
  if(rnd()<.6){const a=clockPos(h0+.02,rm),b=clockPos(h1-.02,rm);a.y=3.2;b.y=3.2;strand(a,b,24,pal);}
}
function pottyBank(h,r){for(let i=0;i<9;i++){const p=clockPos(h,r+i*1.5-6);place(potty(),p.x,p.z,-h/12*TAU+Math.PI/2);}}

// ================= walk-in tents (tents.js) =================
// Every tent has a doorway, a furnished inside and walls you bump into. Built with their own seeded random streams,
// so the rest of the city comes out exactly as before.
let TENTMOD=null;
async function loadTents(){try{TENTMOD=await import('./tents.js?v=8');if(TENTMOD.initTents)TENTMOD.initTents({neon});}catch(e){console.warn('tents.js failed to load',e);TENTMOD=null;}}
const TENTS={list:[],grid:new Map(),cur:null,bulbPos:[],bulbCol:[],points:null,light:0};
function tentLocal(T,x,z){const dx=x-T.x,dz=z-T.z;return{x:dx*T.c-dz*T.s,z:dx*T.s+dz*T.c};}
// the tent whose footprint holds (x,z), shrunk by margin m
function tentAt(x,z,m){const l=gridAt(TENTS.grid,x,z);for(let i=0;i<l.length;i++){const T=l[i];const dx=x-T.x,dz=z-T.z;if(dx*dx+dz*dz>(T.R+.5)*(T.R+.5))continue;const q=tentLocal(T,x,z);if(T.inside(q.x,q.z,m||0))return T;}return BC.tentAt(x,z,m);}
function tentHash(id){let h=2166136261;for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function placeTent(kind,x,z,rot,opts,id){
  const t=TENTMOD.buildTent(kind,rnd,opts||{});
  t.shell.userData.lod='big';t.interior.userData.lod=LOOKS.OLD?'small':'inner';
  const g=new THREE.Group();g.add(t.shell,t.interior);
  place({g,obs:t.wall.concat(t.furniture)},x,z,rot);
  const c=Math.cos(rot),s=Math.sin(rot);
  for(const b of t.bulbs){const col=new THREE.Color(b[3]);TENTS.bulbPos.push(x+b[0]*c+b[2]*s,b[1],z-b[0]*s+b[2]*c);TENTS.bulbCol.push(col.r,col.g,col.b);}
  const I=t.info,R0=I.shape==='round'?I.R:Math.hypot(I.hw,I.hd);
  const owner=NAMES[tentHash(id)%NAMES.length];
  const T={id,kind,x,z,c,s,R:R0,info:I,roofAt:t.roofAt,inside:t.inside,name:owner+'’s '+I.label,peak:I.peak,wallH:I.wallH,
    door:{x:x+(R0+.8)*s,z:z+(R0+.8)*c}};
  TENTS.list.push(T);gridAdd(TENTS.grid,T,x,z,R0+.5);
  return T;
}
const TENT_W=[['dome',.4],['bell',.3],['yurt',.15],['moroccan',.15]];
function pickTentKind(round){let t=rnd()*(round?.85:1);for(const [k,w] of TENT_W){if(round&&k==='moroccan')continue;if((t-=w)<0)return k;}return 'dome';}
// footprint radius of a tent kind/size choice, before it is built (used for spacing)
function tentSize(kind){
  if(kind==='moroccan'){const hw=R(3,3.5),hd=R(2.5,2.9);return{opts:{hw,hd},along:hw,R:Math.hypot(hw,hd)};}
  const r=kind==='bell'?R(3.1,3.8):kind==='yurt'?R(3.4,4.2):R(3,3.5);return{opts:{R:r},along:r+(kind==='bell'?1:0),R:r+(kind==='bell'?1:0)};
}
function burnBarrel(){const g=new THREE.Group();g.add(GX.KIT&&GX.KIT.make('barrel')||M(G.cyl,mat(0x5a3a28,{roughness:.8,metalness:.4}),.45,.95,.45,0,.48,0));if(!FIRE)/* the new flames: FIRE.torch */g.add(M(G.cone6,neon(0xff6b35,.9),.32,.55,.32,0,1.15,0),M(G.cone6,neon(0xffd23f,.7),.18,.4,.18,.06,1.25,.04));return{g,obs:[[0,0,.55]]};}
function walkInSign(tex){const g=new THREE.Group();const pm=mat(0x5b4632);g.add(M(G.box,pm,.2,4,.2,-2.6,2,0),M(G.box,pm,.2,4,.2,2.6,2,0));const sg=new THREE.Mesh(new THREE.PlaneGeometry(6,1.5),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));sg.position.y=3.6;g.add(sg);return{g,obs:[[-2.6,0,.3],[2.6,0,.3]]};}
function buildWalkIn(){
  if(!TENTMOD)return;
  const W=WALKIN;
  withRng(4242,()=>{
    const pathH=[];for(let h=2.5;h<=9.5001;h+=W.paths)if(!W.gaps.some(g=>h>g[0]-.02&&h<g[1]+.02))pathH.push(h);
    const inGap=(h,m)=>W.gaps.some(g=>h>g[0]-m&&h<g[1]+m);
    let n=0;
    for(const [rr,dir] of W.rows){
      const L=TAU*rr,toS=h=>h/12*L;
      let sPrev=toS(W.h0)+1,prevAlong=0;
      for(;;){
        const kind=pickTentKind(false),sz=tentSize(kind);
        let sNext=sPrev+prevAlong+sz.along+R(2.5,5.5);
        // keep footpaths (4 m either side) and the runway gap clear
        for(const ph of pathH){const ps=toS(ph);if(Math.abs(sNext-ps)<4+sz.along)sNext=ps+4+sz.along+R(.2,1.5);}
        if(sNext+sz.along>toS(W.h1))break;
        let h=sNext/L*12;
        if(inGap(h,(sz.along+3)/L*12)){const g=W.gaps.find(g=>h>g[0]-.2&&h<g[1]+.2);sPrev=toS(g[1])+3;prevAlong=0;continue;}
        sPrev=sNext;prevAlong=sz.along;
        const p=clockPos(h,rr+R(-.8,.8));
        if(rnd()<.12){ // an empty spot: a communal shade, a burn barrel or a little lounge
          const q=rnd();
          if(q<.45){const sh=shade(R(5,6.5),R(4,5));place(sh,p.x,p.z,-h/12*TAU+R(-.1,.1));}
          else if(q<.75){const b=burnBarrel();if(FIRE)FIRE.torch({x:p.x,y:.92,z:p.z},1.05,.58);place(b,p.x,p.z,0,null,'small');}
          else if(PR&&PR.buildCampDecor){const d=PR.buildCampDecor(pick(['couch','lounge','rug','bikepile']),Math.floor(rnd()*1e6));place({g:d.g,obs:d.obs||[]},p.x,p.z,(dir<0?Math.atan2(-p.x,-p.z):Math.atan2(p.x,p.z))+R(-.3,.3),null,'small');}
          continue;
        }
        const rot=(dir<0?Math.atan2(-p.x,-p.z):Math.atan2(p.x,p.z))+R(-.15,.15);
        placeTent(kind,p.x,p.z,rot,sz.opts,'w'+(n++));
      }
    }
    // lamp poles along both lanes, toilets beyond the last row, signs at the entrances
    for(const lr of W.lanes){const L=TAU*lr;for(let sArc=W.h0/12*L+8;sArc<W.h1/12*L;sArc+=38){const h=sArc/L*12;if(inGap(h,.03))continue;const side=(Math.floor(sArc/38)%2?1:-1)*3.4;const q=clockPos(h,lr+side);const rot=-h/12*TAU+(side>0?Math.PI:0);place(lampPost(false),q.x,q.z,rot,null,'small');
      const cc=new THREE.Color(0xffb35a).multiplyScalar(1.6),lx=q.x+Math.cos(rot)*.8,lz=q.z-Math.sin(rot)*.8;bulbPos.push(lx,3.05,lz);bulbCol.push(cc.r,cc.g,cc.b);}}
    for(const h of [3.5,6.25,8.5])pottyBank(h,W.r1+12);
    const tex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#1d140c';g.fillRect(0,0,512,128);g.strokeStyle='#ffb35a';g.lineWidth=8;g.strokeRect(6,6,500,116);g.fillStyle='#fff1dc';g.font='800 44px Rubik, system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('WALK-IN CAMPING',256,52);g.font='500 24px Rubik, system-ui, sans-serif';g.fillStyle='#ffcf99';g.fillText('tents open · please knock',256,96);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
    for(const h of [3.02,6.02,9.02]){const q=clockPos(h,W.road+5);place(walkInSign(tex),q.x,q.z,Math.atan2(-q.x,-q.z));}
  });
}
// After the whole city is built: string lights that ended up inside a tent go dark, the fairy lights get their own
// smaller points, and the tents are drawn onto the map.
function finishTents(){
  if(!TENTS.list.length)return;
  for(let i=0;i<bulbPos.length/3;i++){const x=bulbPos[i*3],y=bulbPos[i*3+1],z=bulbPos[i*3+2];const T=tentAt(x,z,-.15);if(T&&y<T.peak+.3){bulbCol[i*3]=bulbCol[i*3+1]=bulbCol[i*3+2]=0;}}
  const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(TENTS.bulbPos,3));tg.setAttribute('color',new THREE.Float32BufferAttribute(TENTS.bulbCol,3));
  TENTS.points=new THREE.Points(tg,new THREE.PointsMaterial({size:.17,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(TENTS.points);
  const ctx=mapCanvas.getContext('2d'),k=mapCanvas.width/WORLD,cx=mapCanvas.width/2;
  const MC={bell:'#e6dcc3',yurt:'#d8c9a8',dome:'#e08a4a',moroccan:'#c0504d'};
  for(const T of TENTS.list){ctx.fillStyle=MC[T.kind]||'#ddd';ctx.beginPath();ctx.arc(cx+T.x*k,cx+T.z*k,Math.max(1.1,(T.info.R||T.info.hw)*k),0,TAU);ctx.fill();}
}
// step inside every tent in the city (shops and clubs don't count) and the playa pays out, once per week played
const TENT_PRIZE=100000;
function tentsFound(){const s=new Set(state.stats.tentIds||[]);return TENTS.list.filter(T=>s.has(T.id)).length;}
function tentPrize(){
  if(state.stats.tentPrize||!TENTS.list.length||tentsFound()<TENTS.list.length)return;
  state.stats.tentPrize=1;EC.earn(TENT_PRIZE,'every tent explored');
  stuntText('Every tent explored!',`All ${TENTS.list.length} tents: +$${TENT_PRIZE.toLocaleString('en-US')} Dusty Dollars`);sfx.chime();saveGame();
}
function noteTentVisit(T){
  if(T.club){CLUBS.visit(T);return;}
  if(T.shop){SHOPS.visit(T);return;}
  greetTent(T);tentPrize();
}
function greetTent(T){
  if(T.big){BC.greet(T);return;}
  const st=state.stats;const ids=st.tentIds||(st.tentIds=[]);
  if(ids.includes(T.id))return;
  const before=BC.tentTotal();
  if(T.home){ids.push(T.id);toast('Home sweet home: Phoenix’s tent mansion at Camp Lost Unicorn. A pool, two floors, couches everywhere, and the ladies are always here. Sleep here after 7 PM; if you ever burn up, this is where you rise again.');BC.tentMiles(before);return;}
  ids.push(T.id);const n=tentsFound();
  toast(n===1?`You duck into ${T.name}. Nobody minds: on the playa a tent flap is an invitation. Explore all ${TENTS.list.length} tents of the old city for $${TENT_PRIZE.toLocaleString('en-US')}!`:`You duck into ${T.name}. (${n} of ${TENTS.list.length} old city tents explored)`);
  addKarma([10,25,50,100,200,400].includes(n)?10:1,n===1?'first tent':'cozy tent');
  BC.tentMiles(before);   // old-city tents count toward the explorer prizes too (REVIEW 99)
}
function updateTents(dt){
  const f=P.pos;let T=f.y<3&&!P.flying&&!P.sky&&!P.ride&&!(P.vehicle&&P.vehicle.kind!=='bike')?CLUBS.at(f.x,f.z,0):null;
  if(!T&&TENTS.list.length&&f.y<3&&!P.flying&&!P.sky&&!P.ride&&!(P.vehicle&&P.vehicle.kind!=='bike'))T=tentAt(f.x,f.z,.2);
  if(T!==TENTS.cur){TENTS.cur=T;if(T)noteTentVisit(T);}
  TENTS.light=lerp(TENTS.light,T?1:0,Math.min(1,dt*4));
  if(TENTS.points){TENTS.points.material.opacity=.55+night*.45;TENTS.points.material.color.setScalar(1+night*1.4);}
}

// deep playa art
const lmArt=(k,o,obs)=>{const g=GX.LM&&GX.LM.art&&GX.LM.art(k,o);return g?{g,obs}:null;};   // seam: the new pieces (gfx/landmarks.js); the dice are thrown here either way
function artRing(){const g=new THREE.Group();const c1=pick(NEONS),c2=pick(NEONS),own=lmArt('ring',{a:c1,b:c2},[[0,0,1.2]]);if(own)return own;const t=new THREE.Mesh(new THREE.TorusGeometry(7,.5,12,64),neon(c1));t.position.y=7.6;g.add(t);const t2=new THREE.Mesh(new THREE.TorusGeometry(5.6,.22,8,64),neon(c2));t2.position.y=7.6;g.add(t2);g.add(M(G.box,mat(0x3a332c),2.4,.6,2.4,0,.3,0));return{g,obs:[[0,0,1.2]]};}
function artTotem(){const g=new THREE.Group();let y=0;const n=4+Math.floor(rnd()*4);const list=[];for(let i=0;i<n;i++){const h=R(1.5,3),w=R(1.4,2.6),b=rnd()<.5,c=pick(COSTUME);list.push([h,w,!b,c]);g.add(M(b?G.box:G.hex,mat(c,{roughness:.5}),w,h,w,0,y+h/2,0));y+=h;}const top=pick(NEONS),own=lmArt('totem',{list,top},[[0,0,1.8]]);if(own)return own;g.add(M(G.sph,neon(top,.6),1.1,1.1,1.1,0,y+1,0));return{g,obs:[[0,0,1.8]]};}
function artMirror(){const g=new THREE.Group();const m=M(G.box,mirrorMat,6,6,6,0,4.6,0);m.rotation.set(.62,.78,0);g.add(m);const own=lmArt('mirror');if(own)g.add(own.g);return{g,obs:[[0,0,4.6]]};}
function artLotus(){const g=new THREE.Group();const c=pick([0xff4fa8,0x9b6bff,0x46f1ff]);const own=lmArt('lotus',{c},[[0,0,3]]);if(own)return own;for(let i=0;i<10;i++){const a=i/10*TAU;const p=M(G.cone4,neon(c,.3),1.5,7,.5,Math.cos(a)*1.8,3.5,Math.sin(a)*1.8);p.rotation.order='YZX';p.rotation.y=-a;p.rotation.z=.45;g.add(p);}g.add(M(G.sph,chromeMat,1.3,1.3,1.3,0,1.4,0));return{g,obs:[[0,0,3]]};}
function artSpire(){const g=new THREE.Group();const h=R(18,30);g.add(M(G.cone6,mat(0x6e4b2e),2.2,h,2.2,0,h/2,0));const rings=[];for(let y=3;y<h-3;y+=3.2){const c=pick(NEONS);rings.push([y,c]);const t=new THREE.Mesh(new THREE.TorusGeometry(2.2*(1-y/h)+.15,.1,6,24),neon(c));t.rotation.x=Math.PI/2;t.position.y=y;g.add(t);}const own=lmArt('spire',{h,rings},[[0,0,2]]);if(own)return own;return{g,obs:[[0,0,2]]};}
function artArch(){const own=lmArt('arch',{},[[-5,0,1],[5,0,1]]);if(own)return own;const g=new THREE.Group();const m=mat(0xa82f25,{roughness:.6});g.add(M(G.box,m,1.2,10,1.2,-5,5,0),M(G.box,m,1.2,10,1.2,5,5,0),M(G.box,m,15,1.1,1.8,0,10.3,0),M(G.box,m,12,.7,1,0,8.3,0),M(G.box,neon(0xffb35a),13,.12,.12,0,7.85,0));return{g,obs:[[-5,0,1],[5,0,1]]};}
function artCubes(){const g=new THREE.Group();for(let i=0;i<14;i++){const s=R(1,2.6);const b=M(G.box,rnd()<.3?neon(pick(NEONS),.45):rnd()<.3?chromeMat:mat(pick(COSTUME),{roughness:.4}),s,s,s,R(-3,3),R(0,6)+s/2,R(-3,3));b.rotation.set(R(0,1),R(0,TAU),R(0,1));g.add(b);}return{g,obs:[[0,0,4]]};}
function artGym(){const g=new THREE.Group();const c=pick([0xff4fa8,0x46f1ff,0xb4ff39]),own=lmArt('gym',{c},[]);if(own)return own;const e=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(7,1)),new THREE.LineBasicMaterial({color:new THREE.Color(c).multiplyScalar(2.2)}));e.position.y=2.5;g.add(e);return{g,obs:[]};}
const ARTS=[artRing,artTotem,artMirror,artLotus,artSpire,artArch,artCubes,artGym];

// ================= ground: cracked playa =================
// tiling value-noise fbm, 4 fields at different sizes (r: 12, g: 46, b: 5, a: 21 bumps per 1024 m tile); own seed, no rnd
function groundNoise(){const N=256,d=new Uint8Array(N*N*4),rr=mulberry32(9090);
  const lat=P=>{const a=new Float32Array(P*P);for(let i=0;i<P*P;i++)a[i]=rr();return a;};
  const vnoise=(L,P,u,v)=>{const x=u*P,y=v*P,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);const g=(a,b)=>L[((b%P+P)%P)*P+((a%P+P)%P)];
    return (g(i,j)*(1-sx)+g(i+1,j)*sx)*(1-sy)+(g(i,j+1)*(1-sx)+g(i+1,j+1)*sx)*sy;};
  const field=P=>{const L=[lat(P),lat(P*2),lat(P*4)];return(u,v)=>vnoise(L[0],P,u,v)*.5+vnoise(L[1],P*2,u,v)*.3+vnoise(L[2],P*4,u,v)*.2;};
  const F=[field(12),field(46),field(5),field(21)];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,o=(y*N+x)*4;for(let c=0;c<4;c++)d[o+c]=Math.round(F[c](u,v)*255);}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
// the ground's painted layer, kept so bakeGroundAO can darken the playa under everything once the world is built
const GROUND={cv:null,tex:null};
// Soft baked contact shadow under every solid thing in the city (tents, domes, art, shade, the Man's base):
// the real sun shadow only reaches ~90 m from Phoenix, so without this the far city floats on a flat beige floor.
function bakeGroundAO(){
  if(!GROUND.cv)return;const S=GROUND.cv.width,k=S/WORLD,c=S/2,g=GROUND.cv.getContext('2d');
  if(!LOOKS.OLD)GROUNDP.late(g,S,{world:WORLD,tents:TENTS.list.filter(T=>T.door),shades:GX.SURF?GX.SURF.shades:[]});
  const ao=LOOKS.OLD?'58,42,26':'52,34,72';   // contact shade is violet, like every other shadow
  for(const o of obstacles){if(!(o.r>=.5&&o.r<=40))continue;const x=c+o.x*k,y=c+o.z*k,big=o.r>10;
    const r=(o.r*1.25+(big?3:2))*k,a=big?.18:Math.min(.55,.3+o.r*.06);
    const gr=g.createRadialGradient(x,y,o.r*.55*k,x,y,r);gr.addColorStop(0,`rgba(${ao},${a})`);gr.addColorStop(1,`rgba(${ao},0)`);g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}
  GROUND.tex.needsUpdate=true;
}
function drawLayout(ctx,S,mode){
  const k=S/WORLD,cx=S/2,cy=S/2;const P=v=>[cx+v.x*k,cy+v.z*k];
  if(mode==='ground'){
    ctx.fillStyle='#cdb895';ctx.fillRect(0,0,S,S);
    for(let i=0;i<900;i++){const x=rnd()*S,y=rnd()*S,r=R(20,120);const gr=ctx.createRadialGradient(x,y,0,x,y,r);const l=rnd()<.5;gr.addColorStop(0,l?'rgba(240,232,214,.10)':'rgba(140,118,88,.08)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(x-r,y-r,r*2,r*2);}
    for(let i=0;i<60000;i++){ctx.fillStyle=rnd()<.5?'rgba(255,248,230,.07)':'rgba(90,70,40,.05)';ctx.fillRect(rnd()*S,rnd()*S,1+rnd()*2,1+rnd()*2);}
  }else{ctx.fillStyle='#2a211a';ctx.fillRect(0,0,S,S);}
  ctx.beginPath();for(let i=0;i<=5;i++){const q=P(clockPos(i*2.4,FENCE_R));i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);}
  if(mode==='map'){ctx.fillStyle='#3a2f25';ctx.fill();}
  ctx.strokeStyle=mode==='ground'?'rgba(70,52,34,.45)':'rgba(234,220,192,.4)';ctx.lineWidth=Math.max(1,2*k);ctx.stroke();
  const road=mode==='ground'?'rgba(226,216,196,.55)':'rgba(234,220,192,.5)';
  ctx.strokeStyle=road;ctx.lineWidth=Math.max(1.2,9*k);
  for(const s of STREETS){ctx.beginPath();ctx.arc(cx,cy,s[1]*k,2/12*TAU-Math.PI/2,10/12*TAU-Math.PI/2);ctx.stroke();}
  for(let h=2;h<=10.001;h+=.5){const a=P(clockPos(h,ESP)),b=P(clockPos(h,440));ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
  { // walk-in camping: access road, two lanes and footpaths (no random numbers here: the main stream must not move)
    const W=WALKIN,arcA=h=>h/12*TAU-Math.PI/2;
    ctx.beginPath();ctx.arc(cx,cy,W.road*k,arcA(W.h0-.05),arcA(W.h1+.05));ctx.stroke();
    ctx.save();ctx.lineWidth=Math.max(1,5*k);ctx.strokeStyle=mode==='ground'?'rgba(230,220,200,.4)':'rgba(234,220,192,.32)';
    for(const r of W.lanes){let h=W.h0;for(const g of [...W.gaps,[W.h1,W.h1]]){ctx.beginPath();ctx.arc(cx,cy,r*k,arcA(h),arcA(g[0]));ctx.stroke();h=g[1];}}
    for(let h=2.5;h<=9.5001;h+=W.paths){if(W.gaps.some(g=>h>g[0]-.02&&h<g[1]+.02))continue;const a=P(clockPos(h,440)),b=P(clockPos(h,W.r1));ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
    ctx.restore();
    if(mode==='map'){ctx.save();ctx.fillStyle='rgba(234,220,192,.55)';ctx.font=`600 ${Math.round(22*k)}px 'Martian Mono', monospace`;ctx.textAlign='center';const q=P(clockPos(6,W.r1+22));ctx.fillText('WALK-IN CAMPING',q[0],q[1]);ctx.restore();}
  }
  ctx.lineWidth=Math.max(1,7*k);
  for(const h of [12,3,6,9]){const a=P(clockPos(h,30)),b=P(clockPos(h,h===12?175:ESP));ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
  ctx.fillStyle=road;ctx.beginPath();ctx.arc(cx,cy,28*k,0,TAU);ctx.fill();
  if(mode==='ground'){ // tire tracks
    ctx.strokeStyle='rgba(120,100,72,.10)';ctx.lineWidth=1.2;
    for(let i=0;i<220;i++){let p=clockPos(R(0,12),R(30,600));let a=R(0,TAU);ctx.beginPath();let q=P(p);ctx.moveTo(q[0],q[1]);for(let j=0;j<12;j++){a+=R(-.25,.25);p.x+=Math.cos(a)*14;p.z+=Math.sin(a)*14;q=P(p);ctx.lineTo(q[0],q[1]);}ctx.stroke();}
  }
  if(mode==='map'){
    ctx.fillStyle='rgba(234,220,192,.22)';ctx.beginPath();ctx.arc(...P(CENTER),22*k,0,TAU);ctx.fill();
    ctx.font=`600 ${Math.round(33*k)}px 'Martian Mono', monospace`;
    ctx.fillStyle='rgba(234,220,192,.7)';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const h of [2,3,4,5,6,7,8,9,10]){const q=P(clockPos(h,470));ctx.fillText(h+':00',q[0],q[1]);}
  }
}
function crackTextures(N,cells){
  const seeds=[];for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)seeds.push([(i+R(.15,.85))/cells,(j+R(.15,.85))/cells]);
  const h=new Float32Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N,v=y/N;const ci=Math.floor(u*cells),cj=Math.floor(v*cells);let f1=9,f2=9;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
      const ii=(ci+di+cells)%cells,jj=(cj+dj+cells)%cells;const s=seeds[jj*cells+ii];
      let sx=s[0]+Math.floor((ci+di)/cells)*1,sy=s[1]+Math.floor((cj+dj)/cells)*1;
      if(ci+di<0)sx=s[0]-1;else if(ci+di>=cells)sx=s[0]+1;else sx=s[0];
      if(cj+dj<0)sy=s[1]-1;else if(cj+dj>=cells)sy=s[1]+1;else sy=s[1];
      const d=Math.hypot(u-sx,v-sy)*cells;if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d;
    }
    const e=f2-f1;const crack=Math.min(1,e/.022);
    h[y*N+x]=crack*crack*(3-2*crack)*.55+(1-f1)*.06+Math.random()*.035;
  }
  const nd=new Uint8Array(N*N*4),ad=new Uint8Array(N*N*4);const str=6;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const hx=h[y*N+(x+1)%N]-h[y*N+(x-1+N)%N],hy=h[((y+1)%N)*N+x]-h[((y-1+N)%N)*N+x];
    let nx=-hx*str,ny=-hy*str,nz=1;const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
    const i=(y*N+x)*4;nd[i]=(nx*.5+.5)*255;nd[i+1]=(ny*.5+.5)*255;nd[i+2]=(nz*.5+.5)*255;nd[i+3]=255;
    const a=Math.round(clamp(.45+h[y*N+x]*.7,0,1)*255);ad[i]=ad[i+1]=ad[i+2]=a;ad[i+3]=255;
  }
  const mk=d=>{const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;};
  return{normal:mk(nd),ao:mk(ad)};
}

// ================= world state (filled in by buildWorld) =================
let man,manWood,manNeon,temple,templeWood,templeNeon,bulbs,stars,mountMat,beacon,dustPts,dustGeo,dustPos,mapCanvas,crowd;
const portals=[];const vehicles=[],artCars=[],npcs=[],cyclists=[],pickups=[],crowdPeople=[],cars=[],artSpots=[];
let beacon2;
let manFire,templeFire,fireworks,player,ranger,rangerDriver;
const DUSTN=2600;
const P={pos:null,vel:new THREE.Vector3(),vy:0,heading:Math.PI,onGround:true,vehicle:null,sitting:false,hearts:3,water:100,dryT:0,hurtT:0,dead:0,fallTop:0,footFrame:-9};
const spawnPt=clockPos(6.4,452);
const GIFT_ITEMS=['friendship bracelet','frozen popsicle','grilled cheese','sticker','tiny disco ball','hand-drawn postcard','pickle on a stick','glow necklace','fresh-pressed lemonade','foot massage coupon'];
const ART_NAMES={fish:'Disco Fish',galleon:'the Dust Galleon',snail:'Neon Snail',octo:'Octopus Rex'};

async function buildWorld(step){ // step(0..1, what) moves the loading screen along and gives it a moment to draw
  // ground
  const gc=document.createElement('canvas');gc.width=gc.height=4096;drawLayout(gc.getContext('2d'),4096,'ground');BC.drawLayout(gc.getContext('2d'),4096/WORLD,2048,2048,'ground');
  if(!LOOKS.OLD){const arc=(L,a,b)=>L.map(r=>[r,a,b]);GROUNDP.tracks(gc.getContext('2d'),4096,{world:WORLD,rings:[...arc(STREETS.map(s=>s[1]),2,10),[WALKIN.road,WALKIN.h0,WALKIN.h1],...arc(BC.RINGS,0,12)],spokes:[...Array.from({length:17},(_,i)=>[2+i*.5,ESP,440]),[12,30,175],[3,30,ESP],[6,30,ESP],[9,30,ESP],...Array.from({length:24},(_,i)=>[(i+1)*.5,BC.RINGS[0],BC.RINGS[BC.RINGS.length-1]])]});}
  const gt=new THREE.CanvasTexture(gc);gt.colorSpace=THREE.SRGBColorSpace;gt.anisotropy=8;GROUND.cv=gc;GROUND.tex=gt;
  const TL=new THREE.TextureLoader();const tw=t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.repeat.set(WORLD/5.5,WORLD/5.5);return t;};
  const mudN=tw(TL.load('assets/tex/ground_cracked_mud_nor.jpg')),mudA=tw(TL.load('assets/tex/ground_cracked_mud_arm.jpg')),mudD=tw(TL.load('assets/tex/ground_cracked_mud_diff.jpg'));mudD.colorSpace=THREE.SRGBColorSpace;
  const groundMat=new THREE.MeshStandardMaterial({map:gt,normalMap:mudN,normalScale:new THREE.Vector2(.9,.9),aoMap:mudA,aoMapIntensity:.6,roughness:.95,metalness:0});
  const mudU={value:mudD},NOISE=groundNoise();
  if(!LOOKS.OLD){LOOKS.AIR.fxNoise.value=NOISE;groundMat.defines=Object.assign(groundMat.defines||{},GROUNDP.defines);}   // the same noise paints every surface (gfx/shade.js)
  groundMat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vGW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGW=(modelMatrix*vec4(transformed,1.)).xz;');
    sh.uniforms.uMud=mudU;Object.assign(sh.uniforms,LK.GROUND_GLSL.uniforms);sh.uniforms.uNoise={value:NOISE};Object.assign(sh.uniforms,FARSH.U);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vGW;${LK.GROUND_GLSL.pars}
uniform sampler2D uMud;uniform sampler2D uNoise;uniform sampler2D uFarSh;uniform mat4 uFarM;uniform float uFarOn,uFarTx;uniform vec4 uFarC;
float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
float gfbm(vec2 p){return gn(p)*.5+gn(p*2.1)*.3+gn(p*4.3)*.2;}`)
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  ${LK.GROUND_GLSL.main}`)
    .replace('#include <map_fragment>',`#include <map_fragment>
  float gDist=length(vViewPosition);
  // all the big-scale variation comes from one pre-baked tiling noise texture (4 fetches instead of ~15 noise functions)
  vec4 n0=texture2D(uNoise,vGW/1024.);float macro=n0.r;float meso=texture2D(uNoise,vGW*.0075+.31).r;float micro=texture2D(uNoise,vGW*.037+.7).g;
  // big light and dark areas across the playa: pale alkali flats, darker packed clay with a red-brown cast
  float flats=smoothstep(.48,.75,n0.b);
  diffuseColor.rgb*=.74+macro*.42+meso*.12;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.97,.9),(1.-smoothstep(.25,.55,macro))*.8);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.13,1.12,1.1),flats*.8);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,1.0,.93),smoothstep(.45,.75,meso));
  // drifts of loose dust that bury the cracks
  float drift=smoothstep(.56,.8,n0.a)*(.6+.4*texture2D(uNoise,vGW*.0065+.5).g);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.07,1.04,.97),drift*.85);
  diffuseColor.rgb*=1.-(1.-smoothstep(.0,.25,micro))*.05*(1.-smoothstep(10.,60.,gDist));
  // the crack photo, sampled twice at different sizes and angles and blended by noise, so it never repeats like wallpaper
  float tw=smoothstep(.35,.65,n0.g);vec2 ruv=mat2(.8,-.6,.6,.8)*vGW/7.9+.37;
  ${LOOKS.OLD?`{vec3 md=mix(texture2D(uMud,vGW/5.5).rgb,texture2D(uMud,ruv).rgb,tw);float ml=dot(md,vec3(.3,.59,.11))/.36;diffuseColor.rgb*=mix(1.,clamp(ml,.45,1.35),.85*(1.-drift*.75)*(1.-smoothstep(25.,160.,gDist)));}`:'' /* the new look draws its own cracks: gfx/ground.js */}`)
    .replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;','vec3 mapN = mix( texture2D( normalMap, vNormalMapUv ).xyz, texture2D( normalMap, ruv ).xyz, tw ) * 2.0 - 1.0;').replace('mapN.xy *= normalScale;','mapN.xy *= normalScale*mix(1.,.12,smoothstep(12.,140.,gDist))*(.75+meso*.5)*(1.-drift*.7)'+(LOOKS.OLD?'':'*mix(.8,.32,lkNight)')+';'))
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  if(uFarOn>0.){float fw=uFarOn*smoothstep(uFarC.z,uFarC.w,length(vGW-uFarC.xy));
    if(fw>0.){vec4 sc=uFarM*vec4(vGW.x,0.,vGW.y,1.);sc.xyz/=sc.w;
      if(sc.x>0.&&sc.x<1.&&sc.y>0.&&sc.y<1.&&sc.z<1.){float z=sc.z-.0003,l=0.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)l+=step(z,unpackRGBAToDepth(texture2D(uFarSh,sc.xy+vec2(float(i),float(j))*uFarTx*1.3)));
        vec2 e=min(sc.xy,1.-sc.xy);float s=mix(1.,l/9.,fw*smoothstep(0.,.06,min(e.x,e.y)));
        ${LOOKS.OLD?'reflectedLight.directDiffuse*=s;reflectedLight.directSpecular*=s;':'gFar=s;'}}}}`)
    .replace('#include <aomap_fragment>',THREE.ShaderChunk.aomap_fragment.replace('float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;','float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity*mix(1.,.2,smoothstep(12.,140.,gDist)) + 1.0;'));
    if(!LOOKS.OLD)GROUNDP.paint(sh,{base:'#cdb895',cracks:true});
  };
  const gg=new THREE.PlaneGeometry(WORLD,WORLD);
  const ground=new THREE.Mesh(gg,groundMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const farTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=512;const x=cv.getContext('2d');x.fillStyle='#c1ae8e';x.fillRect(0,0,512,512);
    const rr=mulberry32(77);
    for(let i=0;i<260;i++){const px=rr()*512,py=rr()*512,r=8+rr()*60,l=rr()<.5;const g=x.createRadialGradient(px,py,0,px,py,r);const c=l?'rgba(222,206,178,':'rgba(150,130,100,';g.addColorStop(0,c+(.18+rr()*.22)+')');g.addColorStop(1,c+'0)');x.fillStyle=g;for(const ox of[-512,0,512])for(const oy of[-512,0,512]){x.save();x.translate(ox,oy);x.fillRect(px-r,py-r,r*2,r*2);x.restore();}}
    x.lineWidth=1.5;for(let i=0;i<18;i++){x.strokeStyle=`rgba(120,100,75,${.15+rr()*.2})`;x.beginPath();let px=rr()*512,py=rr()*512,a=rr()*6.28;x.moveTo(px,py);for(let k=0;k<30;k++){a+=(rr()-.5)*.3;px+=Math.cos(a)*12;py+=Math.sin(a)*12;x.lineTo(px,py);}x.stroke();}
    const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(70,70);t.anisotropy=8;t.colorSpace=THREE.SRGBColorSpace;return t;})();
  const farMat=new THREE.MeshStandardMaterial({color:0xffffff,map:farTex,roughness:1});if(!LOOKS.OLD){farMat.defines=Object.assign(farMat.defines||{},GROUNDP.defines);farMat.onBeforeCompile=sh=>GROUNDP.paint(sh,{base:'#c1ae8e'});farMat.customProgramCacheKey=()=>'far-ground';}
  const far=new THREE.Mesh(new THREE.RingGeometry(WORLD/2-10,6500,64,1),farMat);far.rotation.x=-Math.PI/2;far.position.y=-.3;scene.add(far);
  mapCanvas=document.createElement('canvas');mapCanvas.width=mapCanvas.height=2048;mapCanvas.getContext('2d',{}); /* on the graphics card: the minimap copies from it all the time (see canvasCtx) */
  

  // stars
  const sg=new THREE.BufferGeometry();const sa=[];for(let i=0;i<2200;i++){const t=rnd()*TAU,p=Math.acos(R(.04,1));sa.push(Math.sin(p)*Math.cos(t)*4000,Math.cos(p)*4000,Math.sin(p)*Math.sin(t)*4000);}sg.setAttribute('position',new THREE.Float32BufferAttribute(sa,3));
  stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));stars.renderOrder=2;scene.add(nap(stars));

  // mountains: three ranges around the basin (near, middle, far), with ridges, gullies and rock bands, lit by the sun (buildMountains)
  buildMountains();

  await step(.12,'Pitching the first tents');
  // city blocks
  for(let ri=0;ri<STREETS.length-1;ri++){
    const r0=STREETS[ri][1]+5,r1=STREETS[ri+1][1]-5;
    for(let h=2;h<10;h+=.5){
      if(ri===0&&h>=5.5&&h<6.5)continue;
      if(ri===3&&h===7)continue;
      if(ri===STREETS.length-2&&(h===3||h===5||h===7.5||h===9)){pottyBank(h+.25,(r0+r1)/2);continue;}
      fillBlock(h+.02,h+.48,r0,r1);
    }
  }
  // lamp posts along the promenades
  for(const h of [12,3,6,9]){const end=h===12?170:ESP-6;for(let r=40;r<end;r+=16){const s=clockPos(h+.06,r);const rot=-h/12*TAU;const dyn=h===6;place(lampPost(dyn),s.x,s.z,rot);const lx=s.x+Math.cos(rot)*.8,lz=s.z-Math.sin(rot)*.8;const c=new THREE.Color(0xffb35a).multiplyScalar(1.6);
    if(dyn){const m=new THREE.MeshStandardMaterial({color:0x3a2a1a,emissive:0xffb35a,emissiveIntensity:0,roughness:.4});const l=M(G.box,m,.22,.32,.22,lx,3.05,lz);scene.add(l);lamps.push({mesh:l,mat:m,lit:false,on:null,pos:new THREE.Vector3(lx,0,lz),bi:bulbPos.length/3,c});}
    bulbPos.push(lx,3.05,lz);bulbCol.push(c.r,c.g,c.b);}}
  // Center Camp
  {const own=GX.LM&&GX.LM.centerCamp&&GX.LM.centerCamp(lmCtx());   // seam: a Group around 0,0: 18 posts at r 22, a mast, a cone roof (r 25, y 7 to 13)
   const g=own||new THREE.Group();const obs=[];const n=18,r=22;const pm=mat(0x7a5b3c);for(let i=0;i<n;i++){const a=i/n*TAU;if(!own)g.add(M(G.cyl,pm,.25,7,.25,Math.cos(a)*r,3.5,Math.sin(a)*r));obs.push([Math.cos(a)*r,Math.sin(a)*r,.5]);}obs.push([0,0,1]);if(!own)g.add(M(G.cyl,pm,.6,12,.6,0,6,0),M(new THREE.ConeGeometry(1,1,36,1,true),mat(0xeee2c8,{side:THREE.DoubleSide,roughness:.9}),25,6,25,0,10,0));for(let i=0;i<n;i++){const a=i/n*TAU;strand(new THREE.Vector3(CENTER.x+Math.cos(a)*r,6.8,CENTER.z+Math.sin(a)*r),new THREE.Vector3(CENTER.x,11.5,CENTER.z),10,WARM);}place({g,obs,roofs:[{t:'cone',r:25,y0:7,y1:13}]},CENTER.x,CENTER.z,0,null,'far');}
  buildCamp();
  // deep playa art
  for(let i=0;i<46;i++){
    let p,tries=0;
    do{const deep=rnd()<.35;const h=deep?R(-1.7,1.7):R(0,12);const r=deep?R(240,560):R(55,235);p=clockPos(h,r);tries++;}
    while(tries<40&&(Math.abs(p.x)<14&&p.z<0&&p.z>-200||d2(p,TEMPLE)<40||inStadium(p,14)||artSpots.some(q=>d2(p,q)<30)));
    artSpots.push(p);const fn=ARTS[i%ARTS.length];const rr=R(0,TAU);place(fn(),p.x,p.z,rr,null,'far');if(fn===artRing)portals.push({x:p.x,z:p.z,rot:rr,s:Math.sin(rr),c:Math.cos(rr)});
  }
  // trash fence
  for(let i=0;i<5;i++){const a=clockPos(i*2.4,FENCE_R),b=clockPos((i+1)*2.4,FENCE_R);const n=Math.floor(d2(a,b)/12);for(let j=0;j<n;j++){const t=j/n;{const own=kit('post',{}),fp=own?own[0]:M(G.box,mat(0x5a4632),.15,1.3,.15,0,.65,0);fp.position.x=lerp(a.x,b.x,t);fp.position.z=lerp(a.z,b.z,t);fp.userData.lod='big';staticRoot.add(fp);}}const len=d2(a,b);const f=M(G.box,mat(0x7a5a3a,{transparent:true,opacity:.55}),len,1.1,.04,(a.x+b.x)/2,.7,(a.z+b.z)/2);f.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);f.userData.lod='far';staticRoot.add(f);}

  await step(.25,'Raising the Man');
  buildStoneStadium();
  buildMan();buildTemple();buildSoundCamps();buildRamps();buildAirport();buildWalkIn();CLUBS.build(clubCtx());await step(.38,'Putting up 28,000 tents');BC.build(bcCtx());withRng(20002,()=>buildSoundCamps(BC.STAGES));
  await step(.55,'Hanging the lights');
  if(GX.KIT)GX.KIT.gather(staticRoot,scene);bakeStatic(staticRoot);buildClouds();finishTents();initBlobs();

  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(bulbPos,3));bg.setAttribute('color',new THREE.Float32BufferAttribute(bulbCol,3));
  bulbs=new THREE.Points(bg,new THREE.PointsMaterial({size:LOOKS.OLD?.55:.4,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(bulbs);

  await step(.7,'Waking up the burners');
  buildVehicles();buildPeople();buildPickups();buildParticles();buildJobs();initPoofs();buildDevils();initPuffs();initTrail();await step(.8,'Waking the Mirage');buildDali();buildMasters();buildArtistCars();buildObstacleGrid();buildCrowd();
  await step(.92,'Briefing the Rangers');
  initMotes();initDropFx();buildPads();buildManhunt();BC.late();initArms();initLaserField();for(const v of artCars)addCarBeams(v);detachCarLights();initLightPool();initFlares();initSkyFlares();
  beacon=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,260,20,1,true),new THREE.MeshBasicMaterial({color:new THREE.Color(0x46f1ff).multiplyScalar(1.5),transparent:true,opacity:.3,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));
  beacon.position.y=130;scene.add(beacon);
  beacon2=new THREE.Mesh(beacon.geometry,new THREE.MeshBasicMaterial({color:new THREE.Color(0xffb35a).multiplyScalar(1.5),transparent:true,opacity:.3,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));beacon2.position.y=130;beacon2.visible=false;scene.add(beacon2);
}

function buildCamp(){
  const signTex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#1a1124';g.fillRect(0,0,512,128);g.strokeStyle='#ff4fa8';g.lineWidth=8;g.strokeRect(6,6,500,116);g.fillStyle='#ffe9f5';g.font='800 50px Rubik, system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('CAMP LOST UNICORN',256,66);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
  const face=-7.25/12*TAU;
  const g=new THREE.Group();const obs=[];
  const cols=[0xff3b3b,0xff9a2e,0xffe53b,0x3bd36b,0x3b9dff,0x9b6bff],own=GX.LM&&GX.LM.camp&&GX.LM.camp(lmCtx());   // seam: a Group with the rainbow (feet at x 8.5 and -8.5, z -6), the unicorn (6,4) and the water tank (-6,4, r 1.6)
  if(own)g.add(own);else{
  cols.forEach((c,i)=>{const t=new THREE.Mesh(new THREE.TorusGeometry(9-i*.7,.32,10,48,Math.PI),neon(c,.7));t.position.set(0,0,-6);g.add(t);});
  const wm=mat(0xf8f4fb,{roughness:.4});const u=new THREE.Group();
  u.add(M(G.box,wm,1.6,1.6,3.6,0,2.6,0),M(G.box,wm,1,1.8,1,0,3.8,1.6),M(G.box,wm,.9,.8,1.6,0,4.6,2.3),M(G.cone6,neon(0xffd23f),.18,1.6,.18,0,5.6,2.2));
  for(const x of[-.5,.5])for(const z of[-1.3,1.3])u.add(M(G.box,wm,.35,1.9,.35,x,.95,z));
  cols.forEach((c,i)=>u.add(M(G.box,neon(c),.2,.35,.6,0,4.9-i*.28,1.2-i*.12)));
  u.position.set(6,0,4);u.rotation.y=-.6;g.add(u);
  g.add(M(G.cyl,mat(0x2c6fd1,{roughness:.4}),1.6,3.2,1.6,-6,1.6,4),M(G.cyl,mat(0xf2f2f2),1.65,.2,1.65,-6,3.2,4));}
  obs.push([8.5,-6,.6],[-8.5,-6,.6]);obs.push([6,4,2]);obs.push([-6,4,1.9]);
  const d1=dome(5.5);d1.g.position.set(0,0,10);g.add(d1.g);obs.push([0,10,5]);
  const s=shade(9,6);s.g.position.set(-2,0,-1);g.add(s.g);for(const o of s.obs)obs.push([o[0]-2,o[1]-1,o[2]]);
  const rv=carModel('delivery',{color:0xf6ead2,seed:7});rv.position.set(-9,0,11);rv.rotation.y=.3;g.add(rv);obs.push([-9,11,2.6],[-8,8,2],[-10,14,2]);
  place({g,obs,roofs:[{t:'dome',r:5.55,x:0,z:10},{t:'rect',hw:4.8,hd:3.3,y:2.7,x:-2,z:-1}]},CAMP.x,CAMP.z,face,null,'far');
  strand(clockPos(7.05,358).setY(3.5),clockPos(7.33,358).setY(3.5),18,RAINBOW); // they stop at the mansion's wall
  strand(clockPos(7.05,374).setY(3.5),clockPos(7.33,374).setY(3.5),18,RAINBOW);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(6,1.5),new THREE.MeshBasicMaterial({map:signTex,side:THREE.DoubleSide}));
  const sp=clockPos(7.25,352);sign.position.set(sp.x,4.2,sp.z);sign.rotation.y=face+Math.PI;scene.add(sign);
  for(const o of[-2.6,2.6]){const c=Math.cos(face),s2=Math.sin(face);staticRoot.add(M(G.box,mat(0x5b4632),.2,4,.2,sp.x+o*c,2,sp.z-o*s2));}
  for(let i=0;i<3;i++)camSitters.push(CAMP.clone().add(new THREE.Vector3(R(-3,3),0,R(-3,3))));
  // Phoenix's own place, along the street from the rainbow, is the tent mansion (mansion.js, built with the shops). Phoenix respawns there.
}
let HOME_TENT=null; // the mansion's room (mansion.js)

function lmCtx(){return{THREE,scene,M,G,mat,neon,unifiedMat,WOOD,TAU,CLOCK:clockPos,TEMPLE,CENTER,CAMP,shadowAll};}
// his feet stop Phoenix up on the deck while he stands; once he has fallen, what lies on the ground does
const manFeet=[{x:-4,z:0,r:1.6},{x:4,z:0,r:1.6}],manLog=[];
function manLies(on){if(on===manLog.length>0)return;for(const o of manFeet)if(on)o.top=.001;else delete o.top;
  if(on){for(const [s,x,r] of[[1.5,-4.2,1.5],[1.5,4.2,1.5],[4.5,-3.6,1.2],[4.5,3.6,1.2],[7.5,-3,1.2],[7.5,3,1.2],[10.5,-2.4,1.3],[10.5,2.4,1.3],[13.5,-1.6,1.4],[13.5,1.6,1.4],[16.5,0,2.2],[19.5,0,2.4],[22.5,0,2.6],[25,0,2.4],[27.5,0,2],[30.5,0,2.2],[33,0,2.4],[36,0,2],[30.5,4.6,1.1],[33.3,6.4,1.1],[36,8,1.4],[30.5,-4.6,1.1],[33.3,-6.4,1.1],[36,-8,1.4]]){const d=18+s,o={x:(d+x)*Math.SQRT1_2,z:(x-d)*Math.SQRT1_2,r,top:4};manLog.push(o);ogAdd(o);}}
  else{for(const o of manLog)for(const l of OG.values()){const i=l.indexOf(o);if(i>=0)l.splice(i,1);}manLog.length=0;}}
function buildMan(){
  {const r=GX.LM&&GX.LM.man&&GX.LM.man(lmCtx());if(r){man=r.g;man.userData.fig=r.fig;manWood=r.wood;manNeon=r.neon;shadowAll(man);scene.add(man);obstacles.push({x:0,z:0,r:13,ramp:true},manFeet[0],manFeet[1]);return;}}   // seam: {g, fig (turns and falls), wood, neon}
  manWood=new THREE.MeshStandardMaterial({color:WOOD,roughness:.8});manNeon=neon(0x46f1ff);
  man=new THREE.Group();
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.62,1,1,4),manWood);base.scale.set(17,10,17);base.position.y=5;base.rotation.y=Math.PI/4;man.add(base);
  for(let i=0;i<4;i++){const a=i/4*TAU+Math.PI/4;const st=M(G.box,manWood,4,.4,6,Math.cos(a)*15,.2,Math.sin(a)*15);st.rotation.y=-a;man.add(st);}
  const fig=new THREE.Group();fig.position.y=10;man.add(fig);man.userData.fig=fig;
  const L=(x0,y0,x1,y1,w)=>{const len=Math.hypot(x1-x0,y1-y0);const b=M(G.box,manWood,w,len,w,(x0+x1)/2,(y0+y1)/2,0);b.rotation.z=-Math.atan2(x1-x0,y1-y0);fig.add(b);for(const zz of[w*.55,-w*.55]){const n=M(G.box,manNeon,w*.22,len,w*.22,(x0+x1)/2,(y0+y1)/2,zz);n.rotation.z=b.rotation.z;fig.add(n);}};
  L(-4,0,-1.2,16,1.4);L(4,0,1.2,16,1.4);L(0,15,0,28,3.2);L(-1.6,26,-8,36,1.1);L(1.6,26,8,36,1.1);
  fig.add(M(new THREE.OctahedronGeometry(1),manWood,2.4,3.4,2.4,0,31.5,0),M(new THREE.OctahedronGeometry(1),manNeon,2.5,3.5,.4,0,31.5,1.1));
  shadowAll(man);scene.add(man);obstacles.push({x:0,z:0,r:13,ramp:true},{x:-2.8,z:0,r:.9},{x:2.8,z:0,r:.9});
}
function buildTemple(){
  const lm=GX.LM&&GX.LM.temple&&GX.LM.temple(lmCtx());   // seam: {g, wood}
  templeWood=lm?lm.wood:new THREE.MeshStandardMaterial({color:0xd8b37a,roughness:.75});const w=templeWood;
  temple=lm?lm.g:new THREE.Group();if(!lm)temple.add(M(G.box,w,30,.8,30,0,.4,0));
  const tobs=[];
  for(let i=0;i<12;i++){const a=i/12*TAU;const x=Math.cos(a)*13,z=Math.sin(a)*13;tobs.push([x,z,.8]);if(lm)continue;temple.add(M(G.box,w,.9,9,.9,x,4.9,z));
    const arch=new THREE.Mesh(new THREE.TorusGeometry(3.3,.18,6,20,Math.PI),w);arch.position.set(Math.cos(a+TAU/24)*12.6,6.2,Math.sin(a+TAU/24)*12.6);arch.rotation.y=-(a+TAU/24)+Math.PI/2;temple.add(arch);}
  if(!lm){const ring=new THREE.Mesh(new THREE.TorusGeometry(13,.45,6,36),w);ring.rotation.x=Math.PI/2;ring.position.y=9.4;temple.add(ring);
  let y=.8,s=10;for(let i=0;i<4;i++){const h=4.5-i*.6;temple.add(M(G.box,w,s,h,s,0,y+h/2,0));const roof=M(G.cone4,w,s*.95,2.6,s*.95,0,y+h+1.3,0);roof.rotation.y=Math.PI/4;temple.add(roof);for(let k=0;k<8;k++){const a=k/8*TAU;temple.add(M(G.box,w,.25,h*.9,.25,Math.cos(a)*s*.56,y+h/2,Math.sin(a)*s*.56));}y+=h+2.4;s*=.72;}
  temple.add(M(G.cone6,w,.8,10,.8,0,y+5,0),M(G.sph,neon(0xffb35a),.7,.7,.7,0,y+10.5,0));}
  temple.position.copy(TEMPLE);
  for(const o of tobs)obstacles.push({x:TEMPLE.x+o[0],z:TEMPLE.z+o[1],r:o[2]});
  obstacles.push({x:TEMPLE.x,z:TEMPLE.z,r:7});
  shadowAll(temple);scene.add(temple);templeNeon=lm&&lm.neon;
}

// ================= vehicles =================
// A bike is two meshes: the painted frame (its own material, so the Moonbeam job can repaint it) and everything else in one
// mesh whose paint, roughness, metal and neon glow ride along per vertex (fuse.js's format, so from afar fuse.js still makes the
// whole bike one mesh). The shapes are shared by every bike.
const BIKE={mat:null,frame:null,base:{},rest:new Map(),fm:new Map()};
function bikeShape(parts){const geos=parts.map(([geo,sx,sy,sz,x,y,z,rx,ry,rz])=>{const o=M(geo,null,sx,sy,sz,x,y,z);o.rotation.set(rx||0,ry||0,rz||0);o.updateMatrix();const g=new THREE.BufferGeometry();g.setAttribute('position',geo.attributes.position.clone());g.setAttribute('normal',geo.attributes.normal.clone());g.setIndex(geo.index.clone());g.applyMatrix4(o.matrix);return g;});
  const n=geos.map(g=>g.attributes.position.count),mg=mergeGeometries(geos,false);mg.computeBoundingSphere();return{g:mg,n};}
function bikeRest(n1,n2,basket){
  const key=n1+'|'+n2+'|'+basket;let geo=BIKE.rest.get(key);if(geo)return geo;
  let b=BIKE.base[basket];
  if(!b){const OL=LOOKS.OLD,tyre=OL?new THREE.TorusGeometry(.33,.045,8,24):new THREE.TorusGeometry(.33,.062,5,14),ring=OL?new THREE.TorusGeometry(.25,.018,6,24):new THREE.TorusGeometry(.245,.028,3,14),H=Math.PI/2;
    const parts=[[tyre,1,1,1,0,.36,-.55,0,H],[ring,1,1,1,0,.36,-.55,0,H],[tyre,1,1,1,0,.36,.55,0,H],[ring,1,1,1,0,.36,.55,0,H],[G.box,.22,.06,.32,0,.86,-.1],[G.cyl,.025,.62,.025,0,1.0,.45,0,0,H]];
    // the new look: fat tyres, a round fur seat, soft grips, a big round lamp, a basket with flowers
    const bl=OL?null:new THREE.IcosahedronGeometry(1,1),bb=OL?null:new THREE.CylinderGeometry(1,.8,1,8);
    if(!OL){for(const q of[bl,bb])if(!q.index)q.setIndex([...Array(q.attributes.position.count).keys()]);parts[4]=[bl,.17,.09,.25,0,.88,-.1];parts[5]=[G.cyl6||G.cyl,.035,.62,.035,0,1.0,.45,0,0,H];parts.push([bl,.09,.09,.08,0,.92,.6],[bl,.1,.055,.055,.29,1.0,.45],[bl,.1,.055,.055,-.29,1.0,.45]);}
    if(basket)parts.push(...(OL?[[G.box,.36,.25,.28,0,.75,.62]]:[[bb,.23,.24,.18,0,.72,.72],[bl,.1,.08,.1,-.1,.88,.7],[bl,.1,.08,.1,.09,.87,.76],[bl,.08,.07,.08,.02,.9,.66]]));
    b=BIKE.base[basket]=bikeShape(parts);tyre.dispose();ring.dispose();if(bl){bl.dispose();bb.dispose();}}
  // tyre, neon ring, tyre, neon ring, seat, chrome handlebar, basket: the old materials' color, roughness, metal and glow
  const tyre={color:new THREE.Color(0x1b1b1b),roughness:.9,metalness:0},ring=c=>({color:new THREE.Color(c).multiplyScalar(.25),roughness:.35,metalness:0,neon:new THREE.Color(c)});
  const L=[tyre,ring(n1),tyre,ring(n2),tyre,{color:new THREE.Color(0xdddddd),roughness:.15,metalness:1},{color:new THREE.Color(0x6b4f3a),roughness:.85,metalness:0}];
  if(!LOOKS.OLD){const so=(c,r=.9)=>({color:new THREE.Color(c),roughness:r,metalness:0}),fur=so(n1);fur.color.lerp(new THREE.Color(0xffffff),.35);L.splice(4,3,fur,{color:new THREE.Color(0xe8e0d4),roughness:.4,metalness:.7},{color:new THREE.Color(0xffc878),roughness:.4,metalness:0,neon:new THREE.Color(0xffb45a).multiplyScalar(.8)},fur,fur,so(0xc98a4a),so(0xff5a9e),so(0xffc23d),so(0xfff4e0));}
  geo=new THREE.BufferGeometry();geo.setIndex(b.g.index);for(const k of['position','normal'])geo.setAttribute(k,b.g.attributes[k]);geo.boundingSphere=b.g.boundingSphere;
  BIKE.mat=FU.finish(geo,b.n.map((n,i)=>Object.assign({n},L[i])));
  BIKE.rest.set(key,geo);return geo;
}
function buildBike(color){
  // the same random draws in the same order as the old twelve-mesh bike (two neon wheel colors, then the basket), so the city is unchanged
  const n1=pick(NEONS),n2=pick(NEONS),basket=rnd()<.6;
  if(!BIKE.frame){const BR=LOOKS.OLD?.03:.05,bar=(y0,z0,y1,z1)=>{const len=Math.hypot(y1-y0,z1-z0);return[G.cyl,BR,len,BR,0,(y0+y1)/2,(z0+z1)/2,Math.atan2(z1-z0,y1-y0)];};
    BIKE.frame=bikeShape([bar(.36,-.55,.8,-.05),bar(.36,.55,.95,.45),bar(.8,-.05,.95,.45),bar(.36,-.05,.8,-.05),bar(.36,-.05,.36,-.55)]).g;}
  let fm=BIKE.fm.get(color);if(!fm)BIKE.fm.set(color,fm=new THREE.MeshStandardMaterial({color,metalness:.6,roughness:.35}));
  const g=new THREE.Group();g.add(new THREE.Mesh(BIKE.frame,fm),new THREE.Mesh(bikeRest(n1,n2,basket?1:0),BIKE.mat));
  shadowAll(g);return g;
}
function chassis(g,len,wid){g.add(M(G.box,mat(0x26221f,{roughness:.6,metalness:.4}),wid,.9,len,0,1.15,0));for(const z of[-len*.35,len*.35])for(const x of[-wid/2-.1,wid/2+.1]){const w=M(G.cyl,mat(0x161616,{roughness:.9}),.75,.5,.75,x,.75,z);w.rotation.z=Math.PI/2;g.add(w);}}
function buildArtCar(type){
  // the four first cars are built in artcars0.js; the shapes below only stand in when that file did not load
  if(AC0)try{let ls=null;if(type==='fish'){ls=makeLasers(4,[0x46f1ff,0xff4fa8],90);ls.position.set(0,8,-.6);}const a=AC0.buildFirstCar(type,{lasers:ls});if(a)return a;}catch(e){console.warn('first car',type,e);}
  const g=new THREE.Group();let deck=2,seat=[0,2,3],dancers=[];const anims=[];let lasers=null;
  if(type==='fish'){
    chassis(g,10,4.4);
    const scale=new THREE.MeshStandardMaterial({color:0x2d7fd1,metalness:.75,roughness:.25,flatShading:true});
    g.add(M(G.geo,scale,2.6,2.4,5.4,0,3.9,0));
    const tailPiv=new THREE.Group();tailPiv.position.set(0,4.2,-5);g.add(tailPiv);const tail=M(G.cone4,scale,2.4,3,.3,0,0,-1.2);tail.rotation.x=-Math.PI/2;tailPiv.add(tail);anims.push({o:tailPiv,k:'wag'});
    for(let i=-3;i<=3;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(2.45*Math.cos(i/4.2),.08,6,36),neon(i%2?0x46f1ff:0xff4fa8));t.position.set(0,3.9,i*1.3);g.add(t);}
    for(const x of[-1.9,1.9])g.add(M(G.sph,mat(0xffffff,{roughness:.2}),.55,.55,.55,x,4.6,3.9),M(G.sph,mat(0x111111,{roughness:.1}),.3,.3,.3,x*1.12,4.65,4.2));
    const ball=M(new THREE.IcosahedronGeometry(1,2),mirrorMat,.9,.9,.9,0,8,-.6);g.add(M(G.box,mat(0x4a3b2e),3.6,.2,4.5,0,6.25,-.6),ball,M(G.cyl,chromeMat,.05,1.2,.05,0,7,-.6));anims.push({o:ball,k:'spin'});
    lasers=makeLasers(4,[0x46f1ff,0xff4fa8],90);lasers.position.set(0,8,-.6);g.add(lasers);
    deck=6.35;seat=[0,deck,1.2];dancers=[[-1,deck,-1.8],[1.1,deck,-2.2],[0,deck,-.8]];
  }else if(type==='galleon'){
    chassis(g,12,5);
    const hull=mat(0x5a3a22,{roughness:.7});
    g.add(M(G.box,hull,4.8,2.4,11,0,2.8,0));const bow=M(G.cone4,hull,2.4,3.4,1.2,0,2.8,7.1);bow.rotation.x=Math.PI/2;bow.rotation.y=Math.PI/4;g.add(bow);
    const sail=mat(0xf2ead8,{side:THREE.DoubleSide,roughness:.95});
    g.add(M(G.box,mat(0x7a5532),4.6,.15,10.6,0,4.05,0),M(G.cyl,mat(0x4a301a),.18,13,.18,0,10.5,0),M(G.box,sail,5.5,4.2,.08,0,11,0),M(G.box,sail,4,3,.08,0,15.2,0));
    for(const x of[-2.35,2.35])g.add(M(G.box,neon(0xff4fa8),.08,.08,10.6,x,4.7,0));
    g.add(M(G.box,neon(0xffd23f),.06,12.5,.06,0,10.5,.2));
    deck=4.15;seat=[0,deck,3.8];dancers=[[-1.4,deck,-2],[1.3,deck,-3.4],[0,deck,0],[1.5,deck,1.5]];
  }else if(type==='snail'){
    chassis(g,9,4);
    g.add(M(G.box,mat(0x5fbf6a,{roughness:.4}),3.4,1.2,9.4,0,2.2,0));
    const shell=new THREE.Group();shell.position.set(0,4.6,-1.4);g.add(shell);
    const shMat=new THREE.MeshStandardMaterial({color:0xe0782f,metalness:.25,roughness:.3});const shMat2=new THREE.MeshStandardMaterial({color:0xc94f7a,metalness:.25,roughness:.3});
    for(let i=0;i<26;i++){const t=i/25,ang=t*TAU*1.75,r=3.1*Math.exp(-t*1.6),sz=1.7*Math.exp(-t*1.55)+.12;const b2=M(G.sph,i%2?shMat2:shMat,sz,sz,sz*.9,0,Math.sin(ang)*r,Math.cos(ang)*r);shell.add(b2);if(i%2===0)shell.add(M(G.sph,neon(0xff4fa8,.8),sz*.25,sz*.25,sz*.25,sz*.92,Math.sin(ang)*r,Math.cos(ang)*r),M(G.sph,neon(0xff4fa8,.8),sz*.25,sz*.25,sz*.25,-sz*.92,Math.sin(ang)*r,Math.cos(ang)*r));}
    anims.push({o:shell,k:'shell'});
    for(const x of[-.7,.7]){const s=M(G.cyl,mat(0x5fbf6a),.12,2.4,.12,x,3.9,4.2);s.rotation.x=.4;g.add(s,M(G.sph,neon(0xb4ff39),.32,.32,.32,x,5,4.7));}
    g.add(M(G.box,mat(0x4a3b2e),3,.2,3.4,0,2.9,2.4));
    deck=3;seat=[0,deck,2.6];dancers=[[-.8,deck,1.4],[.9,deck,3.2]];
  }else{
    chassis(g,10,5);
    g.add(M(G.hemi,new THREE.MeshStandardMaterial({color:0x7a3fbf,roughness:.3,metalness:.4}),3.6,4.2,3.6,0,2,-1.5));
    for(const x of[-1.2,1.2])g.add(M(G.sph,mat(0xfff6c8,{roughness:.2}),.6,.7,.4,x,4.2,1.7),M(G.sph,mat(0x111111,{roughness:.1}),.3,.35,.2,x,4.2,2.05));
    for(let i=0;i<8;i++){const a=i/8*TAU;const t=M(G.cone6,mat(0x8f4fd8,{roughness:.4}),.5,4.4,.5,Math.cos(a)*3.4,2.1,Math.sin(a)*3.4-1.5);t.rotation.z=Math.cos(a);t.rotation.x=-Math.sin(a);g.add(t);anims.push({o:t,k:'wiggle',bx:t.rotation.x,bz:t.rotation.z,ph:a});g.add(M(G.sph,neon(0xff6b35),.35,.35,.35,Math.cos(a)*5.2,1,Math.sin(a)*5.2-1.5));}
    g.add(M(G.box,mat(0x4a3b2e),4.6,.2,3.4,0,1.75,3.1));
    deck=1.85;seat=[0,deck,3.4];dancers=[[-1.6,deck,2.6],[1.7,deck,2.8]];
  }
  g.add(M(G.box,mat(0x111111,{roughness:.5}),.9,1.4,.9,-1.6,deck+.7,seat[2]-1.4),M(G.box,mat(0x111111,{roughness:.5}),.9,1.4,.9,1.6,deck+.7,seat[2]-1.4));
  const poofers={fish:[[-1.3,6.35,-2.4],[1.3,6.35,-2.4]],galleon:[[-1.9,4.2,-4.9],[1.9,4.2,-4.9]],snail:[[-1.1,3,-4.1],[1.1,3,-4.1]],octo:[[-2.1,1.85,4.3],[2.1,1.85,4.3]]}[type];
  for(const p of poofers){g.add(M(G.cyl,chromeMat,.17,1.1,.17,p[0],p[1]+.55,p[2]),M(G.cyl,mat(0x222222),.22,.12,.22,p[0],p[1]+.06,p[2]));p[1]+=1.15;}
  const spot=lamp(type==='fish'?0x46f1ff:type==='galleon'?0xff4fa8:type==='snail'?0xb4ff39:0xff6b35,0,28,2);spot.position.set(0,deck+3,0);g.add(spot);
  shadowAll(g);
  return{g,deck,seat,dancers,spot,poofers,anims,lasers};
}
function addBike(x,z,h){[x,z]=freeSpot(x,z,.6);const b=buildBike(pick(COSTUME));b.position.set(x,0,z);b.rotation.y=h;scene.add(b);const v={kind:'bike',name:'bike',g:b,pos:b.position,heading:h,speed:0,max:14,boostMax:20,acc:10,turn:2.6,r:.6,seat:[0,.18,-.18]};vehicles.push(v);return v;}
// nothing is set down inside a club or shop, a wall, the Temple, or on a ramp or the Man's base (REVIEW 41).
// A bad spot is nudged a few metres with Math.random, so the seeded world around it stays the same.
const _sp=new THREE.Vector3();
function spotBad(x,z,r){
  if(CLUBS.at(x,z,-2)||(SHOPS.at&&SHOPS.at(x,z,-2))||Math.hypot(x-TEMPLE.x,z-TEMPLE.z)<16)return true;
  if(groundHeight(x,z)>Math.max(0,BC.ground(x,z))+.2)return true;
  _sp.set(x,0,z);collide(_sp,r);return Math.hypot(_sp.x-x,_sp.z-z)>.5;
}
function freeSpot(x,z,r){if(!spotBad(x,z,r))return[x,z];for(let t=0;t<48;t++){const a=Math.random()*TAU,d=2+t*.5,nx=x+Math.sin(a)*d,nz=z+Math.cos(a)*d;if(!spotBad(nx,nz,r))return[nx,nz];}return[x,z];}
function addArt(type,x,z){{const q=artSpawnSpot(new THREE.Vector3(x,0,z));x=q.x;z=q.z;}let a=buildArtCar(type);try{a=compactProp(a,artCarKeep(a),artCarAnchors(a));}catch(e){console.warn('art car compact',type,e);}let lod=null;try{lod=artCarFarLOD(a);}catch(e){console.warn('art car far LOD',type,e);}SHARE.share(a.g);a.g.position.set(x,0,z);scene.add(a.g);const v={kind:'art',name:ART_NAMES[type],g:a.g,pos:a.g.position,heading:R(0,TAU),speed:0,max:8,boostMax:30,acc:6,turn:1,r:5,seat:a.seat,deck:a.deck,crew:[],target:null,wait:0,spot:a.spot,poofers:a.poofers,anims:a.anims,lasers:a.lasers,station:artCars.length%RADIO_N,nextPoof:R(4,12),modUpdate:a.update||null,lod};
  for(const d of a.dancers){const p=makeCharacter({});p.g.position.set(d[0],d[1],d[2]);p.g.rotation.y=R(0,TAU);a.g.add(p.g);v.crew.push(p);if(!LOOKS.OLD)makeRider(p);}
  vehicles.push(v);artCars.push(v);return v;}
function buildRangerTruck(){
  const g=carModel('truck',{color:0xf4f0e6,seed:3});if(!g.userData.paint)
  g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.set(0xf4f0e6);}});
  const lb=new THREE.Mesh(G.box,new THREE.MeshStandardMaterial({color:0x553300,emissive:0xffa21a,emissiveIntensity:3}));lb.scale.set(1.5,.18,.3);lb.position.set(0,g.userData.paint?2.25:2.35,.2);g.add(lb);g.userData.lb=lb;
  return g;
}
function buildVehicles(){
  addArt('fish',40,-80);addArt('galleon',-90,40);addArt('snail',110,60);addArt('octo',-60,-150);
  addBike(spawnPt.x+2.5,spawnPt.z+1,0);
  for(let i=0;i<34;i++){let p;const r=rnd();if(r<.2)p=stadFree(clockPos(R(0,12),R(19,24)));else if(r<.3)p=CENTER.clone().add(new THREE.Vector3(R(-25,25),0,R(-25,25)));else if(r<.4)p=TEMPLE.clone().add(new THREE.Vector3(R(-22,22),0,R(-22,22)));else p=clockPos(R(2,10),pick(STREETS)[1]+R(-5,5));addBike(p.x,p.z,R(0,TAU));}
  ranger={g:buildRangerTruck(),active:false,leaving:0,heading:0,speed:0};
  ranger.pos=ranger.g.position;ranger.g.visible=false;scene.add(ranger.g);
}

// ================= people =================
const wantMap=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,4,32,32,32);gr.addColorStop(0,'rgba(255,79,168,.95)');gr.addColorStop(.6,'rgba(255,79,168,.55)');gr.addColorStop(1,'rgba(255,79,168,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);g.fillStyle='#fff';g.fillRect(20,28,24,16);g.fillRect(18,22,28,7);g.fillStyle='#ff4fa8';g.fillRect(30,22,4,22);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
function setWant(n,on){n.wants=on;if(on&&!n.sprite){n.sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:wantMap,depthWrite:false,transparent:true}));n.sprite.scale.set(1.1,1.1,1.1);n.sprite.position.y=2.6;n.p.g.add(n.sprite);}if(n.sprite)n.sprite.visible=on;}
function wantCount(){return npcs.filter(n=>n.wants).length;}
function blockSpot(){const h=R(2.1,9.9),r=pick([ESP-6,290,320,350,380,410,440])+R(-3,3);return clockPos(h,r);}
function buildPeople(){
  for(let i=0;i<72;i++){
    const p=makeCharacter({});
    let home,sitter=false;
    if(i>=4&&i<26&&camSitters.length){home=camSitters[i%camSitters.length].clone().add(new THREE.Vector3(R(-2,2),0,R(-2,2)));sitter=true;}
    else home=rnd()<.7?blockSpot():stadFree(clockPos(R(0,12),R(40,230)));
    p.g.position.copy(home);p.g.rotation.y=R(0,TAU);scene.add(p.g);
    npcs.push({p,pos:p.g.position,home:home.clone(),target:home.clone(),speed:R(1.1,1.8),wait:R(0,4),name:NAMES[i%NAMES.length],wants:false,sprite:null,happy:0,sitter,skip:0});
  }
  npcs.slice(0,4).forEach((n,i)=>{const p=clockPos(6.6+i*.25,R(445,455));n.home.copy(p);n.target.copy(p);n.p.g.position.copy(p);});
  for(let i=0;i<14;i++)setWant(npcs[i<4?i:4+Math.floor(rnd()*(npcs.length-4))],true);
  for(let i=0;i<14;i++){const b=buildBike(pick(COSTUME));const rider=makeCharacter({});rider.g.position.set(0,.18,-.18);b.add(rider.g);scene.add(b);cyclists.push({g:b,rider,r:pick(STREETS)[1]+R(-2,2),h:R(2.2,9.8),dir:rnd()<.5?1:-1,speed:R(4,7),name:NAMES[(i*5+3)%NAMES.length],st:'ride'});}
  crowd=new THREE.Group();
  for(let i=0;i<50;i++){const p=makeCharacter({});const a=R(0,TAU),r=R(44,64);p.g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);p.g.rotation.y=Math.atan2(-p.g.position.x,-p.g.position.z);crowd.add(p.g);crowdPeople.push(p);}
  crowd.visible=false;scene.add(crowd);
  player=makeCharacter({cull:false,mask:false,kind:'mage',body:0xff8a4a,cape:0xff3b2e,hat:0xffc94a,skin:0xf0d0b8,neon:0xffd23f,wings:true,bird:true,crest:true});player.wingSides=player.wings&&player.wings.userData.sides;
  scene.add(player.g);P.pos=player.g.position;P.pos.copy(spawnPt);
  rangerDriver=makeCharacter({mask:false,kind:'rogue',body:0xe8d6a0,cape:0xc9b57c,hat:0xc9b57c,neon:false});rangerDriver.g.position.set(-.45,.5,-.2);ranger.g.add(rangerDriver.g);
}

// ================= pickups =================
function buildPickups(){
  const giftMats=[neon(0xff4fa8),neon(0x46f1ff),neon(0xffd23f)];
  const add=kind=>{
    const g=new THREE.Group();
    if(kind==='gift'){g.add(M(G.box,pick(giftMats),.55,.55,.55),M(G.box,mat(0xffffff,{roughness:.3}),.6,.12,.6),M(G.box,mat(0xffffff,{roughness:.3}),.12,.6,.6));}
    else{g.add(M(G.cyl,new THREE.MeshStandardMaterial({color:0x9fd8ff,transparent:true,opacity:.75,roughness:.05,metalness:0,emissive:0x1a5a8a,emissiveIntensity:.6}),.18,.6,.18),M(G.cyl,mat(0x2c6fd1),.1,.12,.1,0,.36,0));}
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:kind==='gift'?0xff8fcf:0x8fd6ff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.6}));halo.scale.set(2.2,2.2,2.2);g.add(halo);
    shadowAll(g);scene.add(g);const pk={kind,g,active:true,respawn:0};respot(pk);pickups.push(pk);
  };
  for(let i=0;i<34;i++)add('gift');
  pickups[0].g.position.copy(clockPos(6.45,460)).setY(1.1);pickups[1].g.position.copy(clockPos(6.2,448)).setY(1.1);
}
function respot(pk){let p;const r=rnd();if(r<.55)p=clockPos(R(2,10),pick(STREETS)[1]+R(-3,3));else if(r<.7)p=clockPos(R(5.8,7.2),R(440,470));else p=stadFree(clockPos(R(0,12),R(40,240)));collide(p,.8);p.y=1.1;pk.g.position.copy(p);pk.g.visible=true;pk.active=true;}

// ================= particles =================
// seam: FIRE.fire() gives a whole new fire {intensity, alive, update(dt)}
const FIRE=LOOKS.OLD?null:GX.FIRE; // the new effects (gfx/fire.js, gfx/vfx.js, gfx/weather.js); null = the round dots of before
// clouds of particles with nothing alive in them, or faded out, are not drawn and their numbers not sent to the graphics card
const clouds=[];const nap=(pts,life)=>{clouds.push([pts,life]);return pts;};
function napTime(){for(const [p,L] of clouds){let on=false;if(L){for(let i=0;i<L.length;i++)if(L[i]>0){on=true;break;}}else on=p.material.opacity>.002;p.visible=on;}}
function makeFire(cx,cz,radius,height,count,calm){
  {const f=FIRE&&FIRE.fire({THREE,scene,camera,VFX,x:cx,z:cz,radius,height,count,calm});if(f)return f;}
  const pos=new Float32Array(count*3),col=new Float32Array(count*3),life=new Float32Array(count),vel=new Float32Array(count);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({size:LOOKS.OLD?5:9,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));pts.frustumCulled=false;scene.add(nap(pts,life));
  const light=lamp(0xff7a2a,0,0,2);light.position.set(cx,height*.35,cz);scene.add(light);
  const f={intensity:0,update(dt){
    if(f.intensity<=0&&!f.alive){light.intensity=0;return;}
    let alive=0;
    for(let i=0;i<count;i++){
      life[i]-=dt*vel[i]/height;
      if(life[i]<=0){if(rnd()<f.intensity){const a=R(0,TAU),rr=Math.sqrt(rnd())*radius;pos[i*3]=cx+Math.cos(a)*rr;pos[i*3+1]=R(0,height*.25);pos[i*3+2]=cz+Math.sin(a)*rr;vel[i]=R(8,18);life[i]=1;}else{life[i]=0;col[i*3]=col[i*3+1]=col[i*3+2]=0;continue;}}
      alive++;
      pos[i*3+1]+=vel[i]*dt;pos[i*3]+=(cx-pos[i*3])*dt*.6+Math.sin(pos[i*3+1]*.3+i)*dt*2;pos[i*3+2]+=(cz-pos[i*3+2])*dt*.6;
      const l=life[i],k=f.intensity*1.6;col[i*3]=Math.min(1,l*1.6)*k;col[i*3+1]=Math.max(0,l*l*.55)*k;col[i*3+2]=Math.max(0,l-.85)*.6*k;
    }
    f.alive=alive>0;
    geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
    light.intensity=f.intensity*11900*LOOKS.SAFE.flame(performance.now()*.001,.16,cx);
  }};
  return f;
}
// a tall smoke column over a burn: lit orange from below by the fire, dark grey higher up, leaning with the wind
let manSmoke=null,templeSmoke=null;
function makeSmoke(cx,cz,radius,base,count,calm){
  if(FIRE)return FIRE.smoke({scene,x:cx,z:cz,radius,base,calm});
  const pos=new Float32Array(count*3),col=new Float32Array(count*3),life=new Float32Array(count),vel=new Float32Array(count*3);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({size:16,map:glowMap,vertexColors:true,transparent:true,opacity:.55,depthWrite:false}));pts.frustumCulled=false;pts.visible=false;scene.add(pts);
  const s={intensity:0,update(dt){
    if(s.intensity<=.02&&!s.alive){pts.visible=false;return;}pts.visible=true;let alive=0;const glow=clamp(night*1.3,.35,1);
    for(let i=0;i<count;i++){
      if(life[i]<=0){if(rnd()<s.intensity*dt*4){const a=R(0,TAU),rr=Math.sqrt(rnd())*radius;pos[i*3]=cx+Math.cos(a)*rr;pos[i*3+1]=base+R(0,10);pos[i*3+2]=cz+Math.sin(a)*rr;vel[i*3]=R(1,3);vel[i*3+1]=R(7,13);vel[i*3+2]=R(-1,1);life[i]=1;}else{col[i*3]=col[i*3+1]=col[i*3+2]=0;continue;}}
      alive++;life[i]-=dt/R(16,22);const up=pos[i*3+1];
      pos[i*3]+=(vel[i*3]+up*.025)*dt;pos[i*3+1]+=vel[i*3+1]*dt*(1-up/420);pos[i*3+2]+=vel[i*3+2]*dt;
      const l=Math.max(0,life[i]),hot=clamp(1-(up-base)/60,0,1)*s.intensity*glow,fade=Math.min(1,l*3)*Math.min(1,(1-l)*8);
      col[i*3]=(.16+hot*.9)*fade;col[i*3+1]=(.14+hot*.38)*fade;col[i*3+2]=(.13+hot*.1)*fade;
    }
    s.alive=alive>0;geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
  }};
  return s;
}
const FW=1800;const fwPos=new Float32Array(FW*3),fwCol=new Float32Array(FW*3),fwVel=new Float32Array(FW*3),fwLife=new Float32Array(FW),fwAge=new Float32Array(FW),fwBase=new Float32Array(FW*3);let fwCursor=0,fwGeo;
function buildParticles(){
  manFire=makeFire(0,0,13,70,1300);templeFire=makeFire(TEMPLE.x,TEMPLE.z,15,55,1100,1);
  manSmoke=makeSmoke(0,0,9,30,700);templeSmoke=makeSmoke(TEMPLE.x,TEMPLE.z,10,24,600,1);
  if(!FIRE){fwGeo=new THREE.BufferGeometry();fwGeo.setAttribute('position',new THREE.BufferAttribute(fwPos,3));fwGeo.setAttribute('color',new THREE.BufferAttribute(fwCol,3));
  fireworks=new THREE.Points(fwGeo,new THREE.PointsMaterial({size:2.4,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));fireworks.frustumCulled=false;scene.add(nap(fireworks,fwLife));}
  dustPos=new Float32Array(DUSTN*3);for(let i=0;i<DUSTN*3;i++)dustPos[i]=R(-45,45);
  dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
  dustPts=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xd8c39c,size:.6,map:glowMap,transparent:true,opacity:0,depthWrite:false}));dustPts.frustumCulled=false;scene.add(dustPts);
}
// Fireworks open together: the sky lights up twice a second at most, once with Reduce flashing, and every burst swells in over a tenth of a second (SAFE).
// Bursts asked for in between wait for the next opening, so a barrage becomes a few big blooms. stream: a fuse or a fountain, one steady light, goes straight through
const fwWait=[];let fwGap=0;
function burst(x,y,z,color,stream){if(stream||fwWait.length<14)fwWait.push([x,y,z,color,!!stream]);if(stream||(fwGap<=0&&fwWait.length===1))openBursts(!!stream);}
function openBursts(stream){let n=0;for(let i=0;i<fwWait.length;i++){const w=fwWait[i];if(w[4]!==stream)continue;fwWait.splice(i--,1);openBurst(...w,n++<2);}if(!stream&&n)fwGap=1/LOOKS.SAFE.hz(2);}
let skyFlash=null,skyFlashHit=0;const skySwell={};
function openBurst(x,y,z,color,stream,loud){
  if(FIRE){const c=new THREE.Color(color).multiplyScalar(1.25*LOOKS.SAFE.amount(1));if(stream){for(let k=0;k<22;k++)VFX.spark(x,y,z,Math.random()*8-4,Math.random()*9+2,Math.random()*8-4,.5+Math.random()*.7,c,2,.16);return;}
    VFX.firework(x,y,z,c,loud?undefined:0,y>45?1:.72);if(!skyFlash){skyFlash=lamp(0xffffff,0,0,2);scene.add(skyFlash);}skyFlash.color.setHex(color);skyFlash.position.set(x,Math.min(y,46),z);skyFlashHit=1;if(loud)sfx.boom();return;}
  const c=new THREE.Color(color).multiplyScalar(LOOKS.SAFE.amount(3));for(let k=0;k<150;k++){const i=fwCursor;fwCursor=(fwCursor+1)%FW;const t=R(0,TAU),p=Math.acos(R(-1,1)),s=R(10,19);fwPos[i*3]=x;fwPos[i*3+1]=y;fwPos[i*3+2]=z;fwVel[i*3]=Math.sin(p)*Math.cos(t)*s;fwVel[i*3+1]=Math.cos(p)*s;fwVel[i*3+2]=Math.sin(p)*Math.sin(t)*s;fwLife[i]=R(1.2,1.9);fwAge[i]=stream?.2:0;fwBase[i*3]=c.r;fwBase[i*3+1]=c.g;fwBase[i*3+2]=c.b;}if(loud)sfx.boom();}
function updateFireworks(dt){fwGap-=dt;if(fwGap<=0&&fwWait.length)openBursts(false);
  if(FIRE){VFX.tick(dt);FIRE.tick(camera.position);if(skyFlash){skyFlash.intensity=2600*LOOKS.SAFE.swell(skySwell,dt,skyFlashHit>0,.16);skyFlashHit=0;}return;}
  for(let i=0;i<FW;i++){if(fwLife[i]<=0){fwCol[i*3]=fwCol[i*3+1]=fwCol[i*3+2]=0;continue;}fwLife[i]-=dt;fwAge[i]+=dt;fwVel[i*3+1]-=7*dt;for(let j=0;j<3;j++){fwVel[i*3+j]*=1-dt*.8;fwPos[i*3+j]+=fwVel[i*3+j]*dt;}const l=Math.min(1,fwLife[i])*Math.min(1,fwAge[i]*8+.05);for(let j=0;j<3;j++)fwCol[i*3+j]=fwBase[i*3+j]*l;}fwGeo.attributes.position.needsUpdate=true;fwGeo.attributes.color.needsUpdate=true;}

// ================= audio =================
const audio={ctx:null,musicLevel:0};
const sfx={
  tone(f,d,type,vol,t0){const a=audio;if(!a.ctx)return;const t=(t0||a.ctx.currentTime);const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(vol||.15,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(a.sfx);o.start(t);o.stop(t+d+.02);},
  chime(){const t=audio.ctx&&audio.ctx.currentTime;if(!t)return;this.tone(880,.35,'sine',.15,t);this.tone(1320,.5,'sine',.12,t+.09);this.tone(1760,.6,'sine',.08,t+.18);},
  pick(){this.tone(660,.12,'triangle',.12);},
  ranger(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(500,t);o.frequency.linearRampToValueAtTime(900,t+.25);o.frequency.linearRampToValueAtTime(500,t+.5);g.gain.setValueAtTime(.06,t);g.gain.linearRampToValueAtTime(0,t+.55);o.connect(g);g.connect(a.sfx);o.start(t);o.stop(t+.6);},
  boom(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const s=a.ctx.createBufferSource();s.buffer=a.noise;const f=a.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=300;const g=a.ctx.createGain();g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+1.2);s.connect(f);f.connect(g);g.connect(a.sfx);s.start(t,R(0,1),1.3);},
};
const STATIONS=[
  {name:'Playa FM',genre:'Deep house, all day long',bpm:122},
  {name:'Dust Devil Radio',genre:'Warehouse techno',bpm:132},
  {name:'Sunrise Set',genre:'Melodic downtempo',bpm:96},
  {name:'Funk Camp',genre:'Disco and boogie',bpm:114},
  // DJ Stadenco's best tunes (REVIEW 73): he plays them in a B2B set on his bus (b2b.js). Never on the radio (RADIO_N).
  {name:'Ears Up!',genre:'DJ Stadenco · big room anthem',bpm:128,his:true},
  {name:'Bunny Bounce',genre:'DJ Stadenco · bouncy electro',bpm:126,his:true},
  {name:'Dust Storm Drop',genre:'DJ Stadenco · halftime wobble',bpm:140,his:true},
  {name:'Sunrise Over Stadenco',genre:'DJ Stadenco · euphoric trance',bpm:136,his:true},
];
const RADIO_N=STATIONS.filter(s=>!s.his).length; // the stations art cars, sound camps and the radio play
audio.station=0;
function initAudio(){
  if(audio.ctx)return;
  try{
    const AC=window.AudioContext||window.webkitAudioContext;const ctx=new AC();audio.ctx=ctx;
    const master=ctx.createGain();master.connect(ctx.destination);audio.master=master;
    audio.sfx=ctx.createGain();audio.sfx.connect(master);
    const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;audio.noise=buf;
    const wn=ctx.createBufferSource();wn.buffer=buf;wn.loop=true;const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=450;bp.Q.value=.6;
    const lfo=ctx.createOscillator();lfo.frequency.value=.11;const lg=ctx.createGain();lg.gain.value=220;lfo.connect(lg);lg.connect(bp.frequency);lfo.start();
    audio.wind=ctx.createGain();audio.wind.gain.value=.04;wn.connect(bp);bp.connect(audio.wind);audio.wind.connect(master);wn.start();
    audio.music=ctx.createGain();audio.music.gain.value=0;audio.lp=ctx.createBiquadFilter();audio.lp.type='lowpass';audio.lp.frequency.value=500;
    audio.musicVol=ctx.createGain();
    audio.music.connect(audio.lp);audio.lp.connect(audio.musicVol);audio.musicVol.connect(master);
    const cn=ctx.createBufferSource();cn.buffer=buf;cn.loop=true;const cbp=ctx.createBiquadFilter();cbp.type='bandpass';cbp.frequency.value=700;cbp.Q.value=1.4;const cmod=ctx.createOscillator();cmod.frequency.value=3.1;const cmg=ctx.createGain();cmg.gain.value=180;cmod.connect(cmg);cmg.connect(cbp.frequency);cmod.start();audio.crowdG=ctx.createGain();audio.crowdG.gain.value=0;cn.connect(cbp);cbp.connect(audio.crowdG);audio.crowdG.connect(master);cn.start();
    const eLP=ctx.createBiquadFilter();eLP.type='lowpass';eLP.frequency.value=240;const eG=ctx.createGain();eG.gain.value=0;const e1=ctx.createOscillator(),e2=ctx.createOscillator();e1.type='sawtooth';e2.type='sawtooth';e1.frequency.value=40;e2.frequency.value=60.6;e1.connect(eLP);e2.connect(eLP);eLP.connect(eG);eG.connect(master);e1.start();e2.start();audio.engine={g:eG,o1:e1,o2:e2};
    const dl=ctx.createDelay(1);dl.delayTime.value=.33;const fb=ctx.createGain();fb.gain.value=.36;const wet=ctx.createGain();wet.gain.value=.32;
    dl.connect(fb);fb.connect(dl);dl.connect(wet);wet.connect(audio.music);audio.send=dl;
    applySettings();
    let next=ctx.currentTime+.1,n=0,cur=-1,stepDur=.12;
    const hz=m=>440*Math.pow(2,(m-69)/12);
    const voice=(t,f,type,dur,vol,cut,o2)=>{o2=o2||{};const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f;if(o2.detune)o.detune.value=o2.detune;let node=o;
      if(cut){const fl=ctx.createBiquadFilter();fl.type='lowpass';fl.Q.value=o2.q||1;fl.frequency.setValueAtTime(cut,t);fl.frequency.exponentialRampToValueAtTime(Math.max(80,cut*(o2.fall||.3)),t+dur);o.connect(fl);node=fl;}
      const att=o2.att||.004;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(dur,att+.02));
      node.connect(g);g.connect(audio.music);if(o2.send)g.connect(audio.send);o.start(t);o.stop(t+dur+.06);};
    const noiseHit=(t,type,f,dur,vol)=>{const s=ctx.createBufferSource();s.buffer=buf;const fl=ctx.createBiquadFilter();fl.type=type;fl.frequency.value=f;const g=ctx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(audio.music);s.start(t,Math.random(),dur+.05);};
    const kick=(t,v)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(g);g.connect(audio.music);o.start(t);o.stop(t+.35);};
    const CH={house:[[45,57,60,64],[41,53,57,60],[48,55,60,64],[43,55,59,62]],techno:[[38,50,53,57],[38,50,53,57],[41,53,56,60],[36,48,51,55]],chill:[[50,57,62,65,69],[46,53,58,62,65],[43,50,55,58,62],[45,52,57,60,64]],funk:[[40,52,55,59,62],[45,57,60,64,67],[38,50,54,57,60],[43,55,59,62,66]]};
    const PAT=[
      (s,bar,t,n)=>{const ch=CH.house[bar];if(s%4===0)kick(t,.9);if(s%4===2)noiseHit(t,'highpass',7000,.07,.22);if(s%8===4)noiseHit(t,'bandpass',1600,.14,.28);
        if(s%4!==0)voice(t,hz(ch[0]-12),'sawtooth',.12,.16,900);if(s%3===0)voice(t,hz(ch[1+(n%3)]+12),'square',.09,.045,2600,{send:true});
        if(s===0&&bar%2===0)for(const m of ch.slice(1))voice(t,hz(m),'triangle',stepDur*14,.025,1500,{att:.3,fall:.8,send:true});},
      (s,bar,t,n)=>{const ch=CH.techno[bar];if(s%4===0)kick(t,1);if(s%4!==0)voice(t,hz(ch[0]-24),'sine',.1,.22,0);
        noiseHit(t,'highpass',9000,.03,s%2?.05:.09);if(s%4===2)noiseHit(t,'highpass',6000,.18,.12);if(s%8===4)noiseHit(t,'bandpass',2200,.08,.1);
        const acid=[0,0,12,0,3,0,15,0,0,7,0,12,0,3,10,0][s];const cut=500+2200*(.5+.5*Math.sin(n*.035));voice(t,hz(ch[0]+acid),'sawtooth',.11,.065,cut,{q:14,fall:.22,send:s%4===3});},
      (s,bar,t,n)=>{const ch=CH.chill[bar];if(s===0||s===10)kick(t,.6);if(s===8)noiseHit(t,'bandpass',1800,.25,.16);if(s%2===1)noiseHit(t,'highpass',8000,.04,.04);
        if(s===0){for(const m of ch.slice(1))voice(t,hz(m),'triangle',stepDur*16,.03,1800,{att:.7,fall:.9,send:true,detune:(Math.random()-.5)*14});voice(t,hz(ch[0]-12),'sine',stepDur*7,.18,0,{att:.05});}
        if(s%2===0){const arp=ch[1+((n>>1)%4)]+12;voice(t,hz(arp),'sine',.35,.055,0,{send:true});}},
      (s,bar,t,n)=>{const ch=CH.funk[bar];if(s===0||s===7||s===10)kick(t,.85);if(s===4||s===12)noiseHit(t,'bandpass',1500,.16,.3);if(s%4===2)noiseHit(t,'highpass',6500,.16,.13);else if(s%2===1)noiseHit(t,'highpass',9000,.03,.05);
        const bl=[0,null,12,0,null,0,12,null,0,null,7,0,12,null,10,12][s];if(bl!==null)voice(t,hz(ch[0]-12+bl),'square',.1,.09,1300,{fall:.4});
        if(s===3||s===6||s===11||s===14)for(const m of ch.slice(1,4))voice(t,hz(m+12),'sawtooth',.09,.028,3200,{fall:.3,send:s===14});},
      // DJ Stadenco's best tunes
      (s,bar,t,n)=>{const ch=[[45,57,60,64],[41,53,57,60],[43,55,59,62],[40,52,55,59]][bar]; // Ears Up!: big room
        if(s%4===0)kick(t,1.05);if(s===4||s===12)noiseHit(t,'bandpass',1500,.2,.32);if(s%4===2)noiseHit(t,'highpass',7500,.06,.16);
        if(s%4===2)voice(t,hz(ch[0]-12),'sawtooth',.16,.17,700,{fall:.5});
        if(s===0||s===3||s===6||s===10||s===12)for(const m of ch.slice(1))for(const dd of[-12,12])voice(t,hz(m+12),'sawtooth',.17,.022,4200,{detune:dd,fall:.35,send:s===12});
        const L=[12,null,12,15,null,17,15,null,12,null,10,null,7,null,10,null][s];if(L!==null&&bar%2===1)voice(t,hz(ch[0]+12+L),'square',.13,.04,3600,{fall:.5,send:true});},
      (s,bar,t,n)=>{const ch=[[38,50,53,57],[38,50,53,57],[43,55,58,62],[41,53,57,60]][bar]; // Bunny Bounce: bouncy electro
        if(s%4===0)kick(t,1);if(s===4||s===12)noiseHit(t,'bandpass',1800,.14,.3);noiseHit(t,'highpass',9000,.025,s%2?.04:.08);
        const B=[0,12,0,12,0,12,7,12,0,12,0,12,10,12,7,5][s];voice(t,hz(ch[0]-12+B),'square',.1,.085,1100+600*Math.sin(n*.2),{q:6,fall:.3});
        if(s===2||s===5||s===10||s===13){const m=ch[1+((n>>2)%3)]+24;voice(t,hz(m),'square',.12,.035,2200,{q:9,fall:.6,send:true});voice(t,hz(m+7),'square',.12,.02,2600,{q:9,fall:.6});}},
      (s,bar,t,n)=>{const ch=[[36,48,51,55],[36,48,51,55],[39,51,55,58],[34,46,50,53]][bar]; // Dust Storm Drop: halftime wobble
        if(s===0||s===10)kick(t,1.1);if(s===8)noiseHit(t,'bandpass',1700,.25,.38);if(s%2===1)noiseHit(t,'highpass',8500,.03,.05);
        const rate=[2,4,3,8][bar],cut=250+2600*(.5+.5*Math.sin(n*Math.PI*2/(16/rate)));voice(t,hz(ch[0]-12),'sawtooth',stepDur*1.05,.12,cut,{q:9,fall:.9});
        if(s===0&&bar===0)for(const m of ch.slice(1))voice(t,hz(m+12),'triangle',stepDur*30,.02,1400,{att:.4,fall:.8,send:true});},
      (s,bar,t,n)=>{const ch=[[45,57,60,64,69],[41,53,57,60,65],[48,55,60,64,67],[43,55,59,62,67]][bar]; // Sunrise Over Stadenco: euphoric trance
        if(s%4===0)kick(t,.95);if(s===4||s===12)noiseHit(t,'bandpass',1600,.15,.22);if(s%4===2)noiseHit(t,'highpass',7000,.07,.14);
        if(s%4!==0)voice(t,hz(ch[0]-12),'sawtooth',.09,.1,900,{fall:.4});
        voice(t,hz(ch[1+(s%4)]+12),'square',.11,.03,3000,{fall:.4,send:s%2===0});
        if(s===0)for(const m of ch.slice(1))for(const dd of[-9,9])voice(t,hz(m),'sawtooth',stepDur*15,.014,2600,{att:.15,fall:.7,detune:dd,send:true});},
    ];
    setInterval(()=>{
      let st=audio.station;
      if(audio.musicLevel<.005||st<0){next=Math.max(next,ctx.currentTime+.05);cur=-1;return;}
      if(st!==cur){cur=st;n=0;next=Math.max(next,ctx.currentTime+.05);}
      stepDur=60/STATIONS[st].bpm/4;
      if(next<ctx.currentTime-.05)next=ctx.currentTime+.05; // timers stalled (app in background): skip ahead, never blast the backlog
      while(next<ctx.currentTime+.15){
        if(audio.cue!=null&&n%16===0){st=cur=audio.station=audio.cue;audio.cue=null;n=0;stepDur=60/STATIONS[st].bpm/4;if(audio.onCue)audio.onCue(st);} // a DJ cue mixes in on the bar
        if(n%4===0){audio.beatT=next;audio.beatN=n/4;}PAT[st](n%16,Math.floor(n/16)%4,next,n);next+=stepDur;n++;}
    },25);
  }catch(e){audio.ctx=null;}
}

// ================= input =================
const keys={};let jumpLatch=false;
let camYaw=Math.PI*1.1,camPitch=.28,camDist=7.5,lastLook=0,dragging=false;
// how far up (negative pitch) the camera can look: nearly straight up with a gun out, level otherwise.
// Just after putting a gun away the pitch can still be below level; updateCamera eases it back.
const AIM_UP=-1.35,pitchMin=()=>armed()?AIM_UP:Math.min(.02,camPitch);
// Keys survive app switching (Cmd+Tab etc.): macOS never sends key-ups for keys pressed while Cmd is held,
// and keys still held when you come back only arrive as auto-repeats, so: drop all keys whenever focus/visibility/
// pointer lock changes or Cmd goes up, never record Cmd-chords, and let auto-repeat re-arm a held key.
const isMeta=c=>c==='MetaLeft'||c==='MetaRight';
function clearKeys(){for(const k in keys)keys[k]=false;mouse.l=mouse.r=false;jumpLatch=false;try{clearTimeout(qTimer);qTimer=null;if(wheelOpen)closeWheel(false);}catch(_){}}
window.addEventListener('keydown',e=>{
  if(!/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.code==='Tab'&&state.started)e.preventDefault();
  if(e.metaKey&&!isMeta(e.code)){clearKeys();return;}
  if(!e.metaKey)keys.MetaLeft=keys.MetaRight=false;
  if(state.mapOpen&&state.started){keys[e.code]=false;if(!e.repeat)handleKey(e.code);return;} // the big map swallows movement and action keys
  keys[e.code]=true;if(e.repeat)return; // a repeat re-arms a key held across an app switch, but fires no one-shot action
  if(e.code==='Space'&&!state.paused){jumpLatch=true;if(P.struggle)struggleTap();}handleKey(e.code);
});
function handleKey(code){const e={code};
  if(!$('#pause').hidden){if(e.code==='Escape'||e.code==='KeyP')closePause();return;}
  if(!$('#phone').hidden){if(e.code==='Escape'||e.code==='Tab')closePhone();return;}
  if(!$('#modal').hidden){if(e.code==='Tab')modalTab();return;}
  if(!state.started||state.paused)return;
  if(MOON.S.on){if(!MOON.key(e.code)&&(e.code==='Escape'||e.code==='KeyP'))openPause();return;}
  if(state.mapOpen){if(numpadKey(/^Digit[0-9]$/.test(e.code)?'Numpad'+e.code.slice(5):e.code==='Enter'?'NumpadEnter':e.code))return;if(e.code==='Escape'||e.code==='KeyM')toggleMap();return;} // only Esc, M and the numpad (find an art car) work while the big map is open
  if(CIN.active()&&CIN.key(e.code))return;
  if(e.code==='Escape'||e.code==='KeyP'){openPause();return;}
  if(P.dead>0)return;
  if(e.code==='Tab'){openPhone();return;}
  EG.onKey(e.code);
  if(LK.key(e.code))return; // a speedboat on Oasis Lake: R races the Oasis Cup, H the horn (lake.js)
  if(BC.key(e.code))return; // a Giant City / Deep Playa ride owns F Q G X Z C J V and the digits (bigcity.js)
  if(FT.key(e.code))return; // Fort Confetti vehicles take F Q R Z X C G H and digits while Phoenix rides one
  if(DJ.active()&&DJ.key(e.code))return;
  if(B2B.active()&&B2B.key(e.code))return;
  if(numpadKey(e.code))return;
  if(e.code==='KeyQ'){if(P.vehicle&&P.vehicle.kind==='art')cycleRadio();else{clearTimeout(qTimer);qTimer=setTimeout(openWheel,220);}}
  if(/^Digit[0-9]$/.test(e.code)){const n=(+e.code.slice(5)+9)%10;slotWeapon(n);}
  if(e.code==='KeyF'){if(P.vehicle){if(P.vehicle.kind==='art')poof(P.vehicle);}else toggleLook();}
  if(e.code==='KeyH')horn();
  if(e.code==='KeyG')danceParty();
  if(e.code==='KeyX')meltTime();
  if(e.code==='KeyV')toggleFly();
  if(e.code==='KeyJ'){if(state.job&&state.job.id==='shuttle')endJob(false,'Shuttle run ended.',0);else startJob('shuttle');}
  if(e.code==='KeyE'){if(P.hidden)leaveHide();else interact();}
  if(e.code==='KeyM')toggleMap();
  if(e.code==='KeyK'){document.body.classList.toggle('photo');if(document.body.classList.contains('photo')){toast('Photo mode. Press K to bring the HUD back.');EC.onPhoto();FR.onPhoto();}}
  if(e.code==='KeyC'&&!P.vehicle){if(scoped())scopeZoom((SC.lvl+1)%SCOPE.length);else if(!P.flying&&!P.sky&&!P.ride&&!P.struggle&&!P.hidden&&P.onGround&&!jailed())P.sitting=!P.sitting;}
  if(e.code==='KeyR')startReload();
  if(e.code==='KeyZ'){if(armed())W.trigger=true;else dodgeRoll();} // Z shoots with a gun out
  if(e.code==='KeyB')dodgeRoll();
  if(e.code==='KeyT')skipHour();
}
// T skips an hour, but only while the current mission is waiting for a time of day that is still an hour or more away.
// MISSION_HOURS: when each of those missions can be done (they can run past midnight).
const MISSION_HOURS={ceremony:[20,5],sunrise:[5.5,6.6],man:[20,4],temple:[20,4],stars:[20,5],trucks:[20,5],dawn:[5.2,7.5],lanterns:[20,5],lightman:[20,4],ashes:[20,4],figures:[20,5],scream:[20,5]};
// in-game hours until the current mission can start (0 = nothing to wait for)
function missionWait(){const q=QUESTS[state.quest],w=q&&MISSION_HOURS[q.id];if(!w||(q.id==='man'&&isFinite(MB))||(q.id==='temple'&&isFinite(TB))||(q.id==='trucks'&&state.fri.st>=2)||(q.id==='lanterns'&&state.fri.st<1)||((q.id==='lightman'||q.id==='ashes')&&state.fri.st>=1))return 0;
  const h=state.time%24,[a,b]=w;return(a<b?h>=a&&h<b:h>=a||h<b)?0:(a-h+24)%24;}
function skipHint(){return missionWait()>=1?'Too early? Press T to skip one hour.':'Almost time!';}
function skipHour(){const w=missionWait();if(w>=1){state.time+=1;toast('An hour drifts by.');}
  else floatText(w>0?'Less than an hour to go. You can’t skip now.':'You can only skip time when a mission is waiting for a later hour.');}
// dodge roll (Z): a quick somersault in the direction you're moving; Rangers can't grab you mid-roll
function dodgeRoll(){
  if(P.vehicle||P.flying||P.sky||P.ride||P.hidden||P.roll||(P.rollCd||0)>0||!P.onGround)return;
  const fx=-Math.sin(camYaw),fz=-Math.cos(camYaw),rx=Math.cos(camYaw),rz=-Math.sin(camYaw);
  let ix=0,iz=0;if(down('KeyW','ArrowUp')){ix+=fx;iz+=fz;}if(down('KeyS','ArrowDown')){ix-=fx;iz-=fz;}if(down('KeyD','ArrowRight')){ix+=rx;iz+=rz;}if(down('KeyA','ArrowLeft')){ix-=rx;iz-=rz;}
  ix+=fx*-touch.jy+rx*touch.jx;iz+=fz*-touch.jy+rz*touch.jx;
  let l=Math.hypot(ix,iz);if(l<.05){ix=Math.sin(P.heading);iz=Math.cos(P.heading);l=1;}
  P.roll={t:0,dur:.5,dx:ix/l,dz:iz/l};P.rollCd=.9;P.sitting=P.dancing=false;stopUpper&&stopUpper(player);play(player,'Jump_Idle',.08);sfx.whoosh(0);
}
// weapon wheel: tap Q to put the gun away or take it out, hold Q to open the wheel, move the mouse to pick, let go to equip
let qTimer=null,wheelOpen=false,wheelSel=-1;const wheelV={x:0,y:0};
function quickHolster(){if(state.weapon)holster();else if(state.weapons&&state.weapons.length)equip(state.lastWeapon&&state.weapons.includes(state.lastWeapon)?state.lastWeapon:state.weapons[0]);}
// The wheel shows only the blasters Phoenix owns, on one ring (up to 10) or two (inner + outer), sized to the count,
// so every owned blaster can be picked even when the hotbar (1–0) only holds the first ten.
let wheelGuns=[],wheelRings=[];
function wheelLayout(n){const ringR=k=>92/(2*Math.sin(Math.PI/Math.max(k,2))); // radius where k chips sit clear of each other
  if(n<=10)return[{from:0,n,r:Math.max(95,ringR(n))}];
  const inner=Math.min(10,Math.ceil(n*.375));return[{from:0,n:inner,r:150},{from:inner,n:n-inner,r:Math.max(250,ringR(n-inner))}];}
function openWheel(){qTimer=null;if(!WP||!state.started||state.paused||P.vehicle||state.mapOpen)return;if(!state.weapons||!state.weapons.length){floatText('No guns yet. Buy blasters in the phone’s Shop tab (Tab).');return;}
  wheelOpen=true;wheelSel=-1;wheelV.x=wheelV.y=0;const el=$('#wheel');wheelGuns=ownedGuns();wheelRings=wheelLayout(wheelGuns.length);
  const R=wheelRings[wheelRings.length-1].r,half=Math.round(R+50),size=half*2;el.style.width=el.style.height=size+'px';el.style.margin=`${-half}px 0 0 ${-half}px`;
  el.innerHTML='<div id="wname">Pick a gun</div>'+wheelRings.map(g=>wheelGuns.slice(g.from,g.from+g.n).map((w,j)=>{const a=j/g.n*TAU,i=g.from+j;return `<div class="wi${state.weapon===w.id?' sel':''}" data-i="${i}" style="left:${half+Math.sin(a)*g.r}px;top:${half-Math.cos(a)*g.r}px;--wc:#${w.color.toString(16).padStart(6,'0')}">${esc(w.name)}</div>`;}).join('')).join('');
  el.hidden=false;document.body.classList.add('wheel');}
// the mouse pushes a pointer out from the middle: a short push picks on the inner ring, a long one on the outer ring
function wheelMove(dx,dy){const two=wheelRings.length>1,lim=two?170:120;wheelV.x+=dx;wheelV.y+=dy;const l=Math.hypot(wheelV.x,wheelV.y);if(l>lim){wheelV.x*=lim/l;wheelV.y*=lim/l;}if(l<25)return;
  const g=wheelRings[two&&l>95?1:0];const a=(Math.atan2(wheelV.x,-wheelV.y)+TAU)%TAU;const i=g.from+Math.round(a/TAU*g.n)%g.n;if(i===wheelSel)return;wheelSel=i;
  for(const d of $('#wheel').children)if(d.dataset.i!=null)d.classList.toggle('sel',+d.dataset.i===i);const w=wheelGuns[i];$('#wname').textContent=w?w.artist:'';}
function closeWheel(apply){wheelOpen=false;$('#wheel').hidden=true;document.body.classList.remove('wheel');if(apply&&wheelSel>=0){const w=wheelGuns[wheelSel];if(w&&state.weapons.includes(w.id))equip(w.id);}}
function qRelease(){if(wheelOpen){closeWheel(true);return;}if(qTimer){clearTimeout(qTimer);qTimer=null;if(state.started&&!state.paused)quickHolster();}}
window.addEventListener('keyup',e=>{keys[e.code]=false;if(isMeta(e.code))clearKeys();if(e.code==='KeyQ')qRelease();});
window.addEventListener('blur',clearKeys);window.addEventListener('focus',clearKeys);
document.addEventListener('visibilitychange',clearKeys);document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)clearKeys();});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('mousedown',e=>{if(document.pointerLockElement!==canvas)return;if(e.button===0){mouse.l=true;W.dnAt=performance.now();if(!padGun())W.trigger=true;}if(e.button===2)mouse.r=true;});
window.addEventListener('mouseup',e=>{if(e.button===0){if(mouse.l&&padGun()&&performance.now()-W.dnAt<PAD_HOLD){W.trigger=true;W.tapT=.3;}mouse.l=false;}if(e.button===2)mouse.r=false;});
// trackpad sniping: with a scoped gun, holding the click looks through the scope and Z fires; a quick click still fires. (Right mouse + left mouse works as before.)
const PAD_HOLD=190,padGun=()=>!!(W.def&&W.def.scope&&!mouse.r&&!touch.on&&armed());
const padScope=()=>mouse.l&&padGun()&&performance.now()-W.dnAt>=PAD_HOLD;
function scopeZoom(n){n=clamp(n,0,SCOPE.length-1);if(n===SC.lvl)return;SC.lvl=n;SC.zAt=performance.now();sfx.tone(700+n*260,.04,'square',.05);}
canvas.addEventListener('mousedown',()=>{dragging=true;if(state.started&&!state.paused&&document.pointerLockElement!==canvas&&canvas.requestPointerLock){try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(_){}}});
window.addEventListener('mouseup',()=>{dragging=false;});
window.addEventListener('mousemove',e=>{if(wheelOpen){wheelMove(e.movementX,e.movementY);return;}if(document.pointerLockElement===canvas||dragging){if(P.ride&&P.ride.drop&&drop.active){const D=drop.active;D.stickX=clamp((D.stickX||0)+e.movementX*.006*settings.sens,-1,1);D.stickY=clamp((D.stickY||0)+e.movementY*.006*settings.sens*(settings.invert?-1:1),-1,1);return;}if(LOOK.on){LOOK.yaw-=e.movementX*.004*settings.sens;LOOK.pitch=clamp(LOOK.pitch+e.movementY*.003*settings.sens*(settings.invert?-1:1),-.35,1.2);return;}const am=aimMul();camYaw-=e.movementX*.0032*settings.sens*am;camPitch=clamp(camPitch+e.movementY*.0028*settings.sens*am*(settings.invert?-1:1),pitchMin(),1.25);lastLook=performance.now();}});
// the wheel zooms: the scope while looking through it, the look-at-me camera (F), the over-the-shoulder camera with a gun out, or the normal one
let wheelAcc=0,armDist=3.5;canvas.addEventListener('wheel',e=>{e.preventDefault();
  if(scoped()){wheelAcc+=e.deltaY;if(Math.abs(wheelAcc)>30){if(performance.now()-(SC.zAt||0)>260)scopeZoom(SC.lvl-Math.sign(wheelAcc));wheelAcc=0;}return;} // one step per swipe on a trackpad
  if(LOOK.on){LOOK.dist=clamp(LOOK.dist*Math.exp(e.deltaY*.0016),1.25,9);return;}
  if(armed()){armDist=clamp(armDist*Math.exp(e.deltaY*.0016),2,9);return;}
  camDist=clamp(camDist*Math.exp(e.deltaY*.0016),2,40);},{passive:false});
// sniper scope: right mouse on a gun with scope:true puts the camera at the eye piece. k 0..1 = how far in; z = how much of the normal view is left
const SCOPE=[{x:4,z:.25},{x:8,z:.125},{x:16,z:.0625}],SC={k:0,lvl:0};
const scoped=()=>!!(W.aiming&&W.def&&W.def.scope&&!TENTS.cur&&!jailed());
const aimMul=()=>scoped()?settings.aimSens*clamp(W.zoom/.5,.14,1):W.aiming?settings.aimSens:1;
// F on foot: the camera swings round to Phoenix's face; the mouse circles him, the wheel zooms, and he keeps holding the gun the way he was
const LOOK={on:false,t:0,yaw:0,pitch:.1,dist:3.4};
const lookOk=()=>state.started&&!P.vehicle&&!P.ride&&!P.sky&&!P.flying&&!P.hidden&&!P.struggle&&!P.roll&&!(P.dead>0)&&!DJ.active();
function toggleLook(){if(LOOK.on){LOOK.on=false;return;}if(!lookOk())return;LOOK.on=true;LOOK.t=0;LOOK.yaw0=camYaw;LOOK.pitch0=camPitch;LOOK.d0=armed()?armDist:camDist;LOOK.pitch=.1;LOOK.dist=clamp(LOOK.dist,1.25,5);
  let d=P.heading-.55-camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));LOOK.yaw=camYaw+d;}
function lookCamera(dt){
  LOOK.t=Math.min(1,LOOK.t+dt*1.7);const k=LOOK.t*LOOK.t*(3-2*LOOK.t),y=lerp(LOOK.yaw0,LOOK.yaw,k),p=lerp(LOOK.pitch0,LOOK.pitch,k),f=P.pos;let d=lerp(LOOK.d0,LOOK.dist,k);
  const ty=f.y+lerp(1.75,1.2,clamp((d-1.25)/2.6,0,1)),ux=Math.sin(y)*Math.cos(p),uz=Math.cos(y)*Math.cos(p),uy=Math.sin(p),T=TENTS.cur;
  if(T)for(let t=.6;t<=d;t+=.15){const q=tentLocal(T,f.x+ux*t,f.z+uz*t);if(T.cam?!T.cam(q.x,q.z,.3):!T.inside(q.x,q.z,.3)){d=Math.max(.9,t-.15);break;}}
  else for(let t=1;t<d;t+=.3){const x=f.x+ux*t,z=f.z+uz*t;if(ty+uy*t>3.3)break;if(obstaclesNear(x,z).some(o=>!o.ramp&&(x-o.x)**2+(z-o.z)**2<(o.r+.2)**2)){d=Math.max(1.1,t-.3);break;}}
  const cx=f.x+ux*d,cz=f.z+uz*d;_v.set(cx,Math.max(groundHeight(cx,cz)+.25,ty+uy*d),cz);camera.position.lerp(_v,Math.min(1,dt*16));camera.lookAt(f.x,ty,f.z);
  W.zf+=(.85-W.zf)*Math.min(1,dt*8);W.sf*=Math.exp(-dt*4);const fov=60*W.zf+W.sf;if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
}
const down=(...c)=>c.some(k=>keys[k]);

// ================= game state =================
const HOUR=36;
// time 0 = Thursday midnight. The week runs Thursday afternoon to Sunday night, about an hour of real play.
// The burns follow the missions, not the calendar (REVIEW item 32): each one is set the moment Phoenix
// reaches the Man (or the Temple) after dark while that's the mission. Infinity = not lit yet.
let MB=Infinity,TB=Infinity;
const OLD_MB=71,OLD_TB=94; // the old fixed times (Sat 11 PM, Sun 10 PM), only for saves made before item 32
const BURN_LEAD=.5; // in-game hours from arriving to the flames: the crowd gathers and the fireworks go up
function burnNight(){const h=state.time%24;return h>=20||h<4;}
function atMan(){return !isFinite(TB)||isFinite(MB)&&MB>TB;} // the burn crowd gathers at the Man until the Temple's burn is set
// night hours linger a little longer than day hours (real seconds per game hour)
function hourLen(h){return h>6.8&&h<18.2?45:55;}
const DAYS=['THU','FRI','SAT','SUN','MON','TUE','WED'];
// a new week starts on Thursday at 9 PM, at night (owner, 2026-12-17); the first dust storm still comes about 4 hours in
const state={story:ST.defaults(),fri:FR.defaults(),gallery:{admired:{},done:false},unlocks:{},dream:{stage:0,got:0},meltPower:false,sunriseDay:-1,karma:0,outfit:'phoenix',stats:{walked:0,driven:0,poofs:0,fares:0,jobs:0,rangers:0},jobsDone:{},lampDay:-1,job:null,waypoint:null,time:21,dust:0,dustTarget:0,nextStorm:25.1,rain:0,rainTarget:0,rainEnd:0,nextRain:39,stormEnd:0,goggles:false,wanted:0,weapons:[],weapon:null,ammo:{},glider:'parachute',gifts:[],given:0,heat:0,quest:0,sawMan:false,sawTemple:false,manBurnt:false,templeBurnt:false,paused:true,started:false,mapOpen:false,eco:EC.ecoDefaults()};

function toast(msg){const el=document.createElement('div');el.className='toast';el.textContent=msg;const box=$('#toasts');box.appendChild(el);while(box.children.length>3)box.removeChild(box.firstChild);setTimeout(()=>el.remove(),4200);}
let modalCb=null;
let modalCb2=null;
// a modal that arrives while another is up (or while one's button is running) waits its turn, so no callback is ever dropped
const modalQ=[];let modalBusy=false;
function modal(...a){if(!$('#modal').hidden||modalBusy){modalQ.push(a);return;}showModal(...a);}
let modalAt=0;   // a key press (Space mashing, jumping) can't click a modal button in its first 0.7 s: REVIEW 94
const modalKeyOk=e=>e.detail>0||!e.isTrusted||performance.now()-modalAt>700;   // a mouse or tap click (detail>0) or a script's click() always counts
function showModal(title,body,btn,cb,btn2,cb2){$('#mtitle').textContent=title;$('#mbody').textContent=body;$('#mbtn').textContent=btn;$('#mbtn2').hidden=!btn2;if(btn2)$('#mbtn2').textContent=btn2;$('#modal').hidden=false;modalAt=performance.now();modalCb=cb;modalCb2=cb2||null;syncPause();releaseLock();setTimeout(()=>$('#mbtn').focus(),50);}
function closeModal(which){if($('#modal').hidden)return;$('#modal').hidden=true;clearKeys();const cb=which===2?modalCb2:modalCb;modalCb=modalCb2=null;
  modalBusy=true;try{if(cb)cb();}catch(e){console.error(e);}modalBusy=false;
  if(modalQ.length){showModal(...modalQ.shift());return;}
  syncPause();canvas.focus();relock();}
// the Tab key moves between a modal's two buttons (the browser's own Tab is switched off while playing)
function modalTab(){const b=[$('#mbtn'),$('#mbtn2')].filter(x=>!x.hidden);b[(b.indexOf(document.activeElement)+1)%b.length].focus();}
// the game runs only while nothing is open on top of it: every overlay opens and closes through this one rule
function syncPause(){state.paused=!state.started||uiOpen()||SLEEP.on;CIN.gamePause(state.paused);}
// after an overlay closes, take the mouse back (as closing the big map does)
function relock(){if(touch.on||!state.started||state.paused||state.mapOpen||document.pointerLockElement===canvas||!canvas.requestPointerLock)return;try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(_){}}
$('#mbtn').addEventListener('click',e=>{if(modalKeyOk(e))closeModal(1);});$('#mbtn2').addEventListener('click',e=>{if(modalKeyOk(e))closeModal(2);});

function focusPos(){return P.vehicle?P.vehicle.pos:P.pos;}
function nearest(list,from,filter){let best=null,bd=1e9;for(const x of list){if(filter&&!filter(x))continue;const p=x.pos||x.g.position;const d=d2(p,from);if(d<bd){bd=d;best=x;}}return best?{item:best,d:bd}:null;}

function enterVehicle(v){if(jailed())return;
  P.vehicle=v;P.sitting=false;v.driven=true;v.wait=0;
  if(v.kind==='art')toast(`The driver of ${v.name} waves Phoenix up and hands over the wheel. Art cars crawl at 5 mph. Space lights the turbo rockets.`);
  else if(v.kind==='car')toast(`Phoenix slides behind the wheel of ${v.name}. Shift floors it.`);
  else toast('Phoenix hops on a bike. Shift pedals hard. Space lights the rockets.');
  camYaw=v.heading+Math.PI;
}
function exitVehicle(){
  const v=P.vehicle;if(!v)return;landTurbo(v);P.vehicle=null;v.driven=false;v.speed=0;v.wait=12;if(v.kind==='bike'){v.air=false;v.crashed=0;v.flip=v.spin=v.pitch=0;v.pos.y=groundHeight(v.pos.x,v.pos.z);v.g.rotation.set(0,v.heading,0);}player.g.rotation.order='XYZ';
  const side=new THREE.Vector3(Math.cos(v.heading),0,-Math.sin(v.heading)).multiplyScalar(v.r+1.2);
  P.pos.set(v.pos.x+side.x,0,v.pos.z+side.z);collide(P.pos,.45);P.vy=0;P.heading=v.heading;if(FC.isUp(v)){P.pos.y=v.pos.y;P.onGround=false;}
  player.g.rotation.set(0,v.heading,0);
}
function interact(){
  if(P.ride&&P.ride.big){BC.exit();return;}
  if(P.flying||P.sky||P.ride)return;
  if(P.vehicle){if(turboHigh(P.vehicle)){if(P.vehicle.kind==='bike'){bailOut();return;}toast('Too high to hop off! Wait until the art car lands. (V spreads your wings.)');return;}
    if(FC.isUp(P.vehicle)){toast('Too high to hop off! Press V to bring the car down first.');return;}exitVehicle();return;}
  const a=nearAction();if(a&&a.act)a.act();
}
// What E does right here, on foot: one list read by both the prompt (updateHUD) and the key (interact), so E always does
// what the prompt says. The first entry that answers wins. Each entry returns null or {prompt, act} (act null = just a sign).
// A module with prompt() and interact() is one line: modAct(FT) (Fort Confetti slots in right after modAct(FR)).
const modAct=M=>()=>{const p=M.prompt();return p?{prompt:p,act:()=>M.interact()}:null;};
const ACTIONS=[
  modAct(FR),modAct(HB),modAct(FT),modAct(NB),modAct(CIN),modAct(DJ),modAct(BC),modAct(LK),
  ()=>{const h=nearHide();return h&&!h.occ?{prompt:'<kbd>E</kbd>Hide in the porta-potty',act:()=>enterHide(h)}:null;},
  ()=>{const k=nearRack();return k?{prompt:'<kbd>E</kbd>Grab a new costume from the free closet',act:()=>useRack(k)}:null;},
  ()=>{const s=SHOPS.near();return s?{prompt:s.prompt(),act:()=>s.act()}:null;},
  ()=>EC.nearShop(P.pos)?{prompt:'<kbd>E</kbd>Browse the whole shop',act:()=>openShop()}:null,
  ()=>{const f=EC.nearFood(P.pos);if(!f)return null;if(thirsty())return{prompt:'<kbd>E</kbd>Drink water · free',act:drink};
    return P.hearts>=HEART_MAX?{prompt:`${f.name} · your hearts are full`,act:null}:{prompt:EC.foodPrompt(f),act:()=>EC.eatAt(f)};},
  ()=>airport.plane&&!airport.busy&&d2(airport.plane.g.position,P.pos)<9?{prompt:'<kbd>E</kbd>Fly the plane',act:boardPlane}:null,
  ()=>{const J=state.job;return J&&J.id==='lamp'&&lamps.some(l=>!l.lit&&d2(l.pos,P.pos)<3.2)?{prompt:'<kbd>E</kbd>Light the lantern',act:lightLamp}:null;},
  ()=>{const J=state.job;if(!(J&&J.id==='rescue'&&!J.following&&d2(J.who.g.position,P.pos)<3.6))return null;
    return{prompt:`<kbd>E</kbd>"Follow me, ${J.name}!"`,act(){J.following=true;J.search=null;oneShot(player,'Interact',.8);toast(`${J.name}: "Oh thank goodness. Lead the way!"`);sfx.chime();}};},
  ()=>{const dp=daliPrompt();return dp?{prompt:dp,act:interactDali}:null;},
  modAct(EG),modAct(TRIP),modAct(ST),
  ()=>{const mp=nearPiece();return mp?{prompt:`<kbd>E</kbd>Admire "${mp.def.title}" · ${ARTIST_NAME[mp.def.artist]||''}`,act:()=>admire(mp)}:null;},
  ()=>inHomeTent()&&!(()=>{const v=nearest(vehicles,P.pos,x=>!x.driven);return v&&v.d<v.item.r+2.2;})()&&!nearCyclist()?{prompt:thirsty()?'<kbd>E</kbd>Drink water':sleepyHour()?'<kbd>E</kbd>Sleep until morning':'Your tent mansion · sleep here after 7 PM',act:()=>{if(thirsty())drink();else trySleep();}}:null,
  ()=>{const gv=Object.values(GIVERS).find(x=>d2(x.pos,P.pos)<3.6);return gv?{prompt:`<kbd>E</kbd>Talk to ${gv.name}`,act:()=>talkTo(gv)}:null;},
  ()=>{const near=nearest(npcs,P.pos,n=>n.wants);if(!(near&&near.d<3.6))return null;const n=near.item;
    if(!state.gifts.length)return{prompt:`${n.name} would love a gift`,act:()=>toast(`${n.name} would love a gift. Find a glowing box first.`)};
    return{prompt:`<kbd>E</kbd>Give ${n.name} a ${state.gifts[0]}`,act(){const item=state.gifts.shift();state.given++;setWant(n,false);n.happy=4;oneShot(player,'Interact',1.1);
      player.g.rotation.y=P.heading=Math.atan2(n.pos.x-P.pos.x,n.pos.z-P.pos.z);
      toast(`Phoenix gives ${n.name} a ${item}. No strings attached.`);sfx.chime();addKarma(10,'gift');
      setTimeout(()=>{const c=npcs.filter(x=>!x.wants&&!x.sitter);if(wantCount()<12&&c.length)setWant(pick(c),true);},40000);}};},
  ()=>{const v=nearest(vehicles,P.pos,x=>!x.driven),c=nearCyclist(),vOk=v&&v.d<v.item.r+2.2;
    if(c&&!(vOk&&v.d<d2(c.g.position,P.pos)))return{prompt:`<kbd>E</kbd>Borrow ${c.name}’s bike`,act:()=>borrowBike(c)};
    if(!vOk)return null;const it=v.item;
    return{prompt:it.kind==='art'?`<kbd>E</kbd>Climb aboard ${it.name} · art car #${artCarNum(it)}`:it.kind==='car'?`<kbd>E</kbd>Drive ${it.name}`:'<kbd>E</kbd>Ride this bike',act:()=>it.stadenco?SB.board(()=>enterVehicle(it),()=>B2B.start()):enterVehicle(it)};},
  ()=>{const p=CR.prompt();return p?{prompt:p,act:null}:null;},
  ()=>crowdMesh&&nearestCrowd(P.pos.x,P.pos.z,2.4)>=0?{prompt:'<kbd>E</kbd>High-five',act:highFive}:null,
];
function nearAction(){for(const f of ACTIONS){const a=f();if(a)return a;}return null;}
// ================= sleeping: bed down in Phoenix's tent at night, wake up at 7 AM =================
const SLEEP={on:false,from:19,to:5.5,wake:7};
function inHomeTent(){if(P.vehicle||P.flying||P.sky||P.ride||P.hidden)return false;
  if(HOME_TENT)return MN.home(P.pos.x,P.pos.z);return d2(P.pos,CAMP)<8;}
function sleepyHour(){const h=state.time%24;return h>=SLEEP.from||h<SLEEP.to;}
// when you'd wake up: 7 AM next morning (5 AM if the Sunrise Bus is your mission, so you can catch it)
function wakeTime(){const t=state.time,h=t%24;const wakeH=QUESTS[state.quest]&&/^(sunrise|dawn)$/.test(QUESTS[state.quest].id)?5:SLEEP.wake;
  return t-h+(h<wakeH?wakeH:24+wakeH);}
// why you can't sleep right now (null = you can)
function sleepBlock(){
  if(!sleepyHour())return'Phoenix isn’t sleepy yet. Come back to your tent after 7 PM.';
  if(wantedStars()>0||jailed())return'You can’t sleep with Rangers on your tail. Lose them first.';
  if(state.job)return'Finish your side job first.';
  const q=QUESTS[state.quest],qi=questIdx('ceremony');
  if(q&&qi>=0&&state.quest===qi)return'Old Cinder is waiting at the Man with the Ember. Sleep after the ceremony.';
  const w=wakeTime();
  if(isFinite(MB)&&state.time<MB+.4)return'The Man is about to burn! Sleep after the burn.';
  if(isFinite(TB)&&state.time<TB+.4)return'The Temple is about to burn. Sleep after the burn.';
  return null;
}
function trySleep(){const why=sleepBlock();if(why){floatText(why);return;}goToSleep();}
function goToSleep(){if(SLEEP.on)return;SLEEP.on=true;
  const from=state.time,to=wakeTime(),el=$('#sleep'),clk=$('#sleepClock');
  state.paused=true;keys.KeyW=keys.KeyA=keys.KeyS=keys.KeyD=false;P.vel.set(0,0,0);
  if(state.mapOpen)toggleMap();oneShot(player,'Lie_Idle',3);
  $('#sleepLine').textContent='Phoenix curls up in his tent…';clk.textContent=fmtTime(from);
  el.hidden=false;requestAnimationFrame(()=>el.classList.add('on'));
  // once the screen is dark, the night ticks away on the clock
  setTimeout(()=>{const t0=performance.now(),dur=1900;
    const tick=()=>{const k=Math.min(1,(performance.now()-t0)/dur);clk.textContent=fmtTime(from+(to-from)*(k*k*(3-2*k)));if(k<1)requestAnimationFrame(tick);else wakeUp(from,to);};tick();},1000);
}
function wakeUp(from,to){
  state.time=to;
  // the weather starts fresh: no storm or rain waiting the moment you open your eyes
  state.dust=state.dustTarget=0;state.rain=state.rainTarget=0;
  if(state.nextStorm<to+1.5)state.nextStorm=to+R(1.5,4);if(state.nextRain<to+3)state.nextRain=to+R(6,20);
  state.stats.sleeps=(state.stats.sleeps||0)+1;
  envUpdate(0);saveGame();
  $('#sleepLine').textContent=(to%24)<6?'Beep beep! Your alarm goes off for the Sunrise Bus.':'Good morning, Phoenix!';
  setTimeout(()=>{const el=$('#sleep');el.classList.remove('on');SLEEP.on=false;syncPause();canvas.focus();
    setTimeout(()=>{el.hidden=true;},900);
    if(!ST.sleepDream||!ST.sleepDream())toast(`Good morning! It’s ${fmtTime(state.time)}. You slept ${Math.round(to-from)} hours.${P.hearts<HEART_MAX?' Hungry? The food places on the Esplanade bring hearts back.':''}`);},1100);
}
function toggleMap(){state.mapOpen=!state.mapOpen;$('#mm').classList.toggle('big',state.mapOpen);document.body.classList.toggle('map',state.mapOpen);sizeMinimap();GPS.onMap(state.mapOpen);
  // the big map frees the mouse so you can click places on it, and the HUD under it steps aside; closing it takes the mouse back
  if(state.mapOpen){releaseLock();clearKeys();if(wheelOpen)closeWheel(false);mapToFound();}else relock();}
// section: the heading to scroll to ('Ammo', 'Wraps', 'Playa Motors')
function openShop(section){phoneTab='shop';if(state.mapOpen)toggleMap();openPhone();const b=$('#phBody');b.scrollTop=0;if(section)for(const h of b.querySelectorAll('h5'))if(h.textContent===section){b.scrollTop+=h.getBoundingClientRect().top-b.getBoundingClientRect().top-8;break;}}

// ================= quests =================
const QUESTS=[
  {id:'stadium',day:'Thursday',title:'Land in the stadium',text:()=>P.ride&&P.ride.drop?'Fly to the blue light. When you are above the stadium, press Space to jump.':P.sky?'Steer to the blue light and land on the grass.':'You missed, but that’s OK! Walk to the stadium and go in through a corner gate.',
    target:()=>STADIUM.pos,done:()=>state.stadiumLanded||(!P.sky&&!P.ride&&!P.flying&&P.onGround&&STADIUM.S&&(()=>{const l=stadLocal(P.pos.x,P.pos.z);return STADIUM.S.inBowl(l.x,l.z);})()),
    reward(){addKarma(25);toast('Welcome to the playa, Phoenix! Hear that bass? DJ Stadenco’s giant party bus is parked right outside the stadium.');}},
  {id:'camp',day:'Thursday',title:'Find your camp',text:()=>'Go to your home, Camp Lost Unicorn. Look for the rainbow.',target:()=>CAMP,done:()=>d2(focusPos(),CAMP)<16,
    reward(){addKarma(15);state.goggles=true;ST.campWelcome();}},
  {id:'gifts',day:'Thursday',title:'Give away 3 gifts',text:()=>`${state.gifts.length?'You have a gift! Find a person with a pink gift bubble and press E to give it.':'First, find a gift: walk into a glowing box to pick it up.'} Given: ${Math.min(state.given,3)} of 3.`,
    target:()=>{const f=focusPos();if(state.gifts.length){const n=nearest(npcs,f,x=>x.wants);return n&&n.item.pos;}const g=nearest(pickups,f,x=>x.active&&x.kind==='gift');return g&&g.item.g.position;},
    done:()=>state.given>=3,reward(){addKarma(20);toast(ST.GIFT_RUMOUR);}},
  {id:'gallery',day:'Friday',title:'Look at 4 artworks',text:()=>`Walk up to an artwork and press E to look at it. Seen: ${Math.min(galleryProgress().n,4)} of 4.`,
    target:()=>{const f=focusPos();let best=null,bd=1e9;for(const m of masters.pieces){if(state.gallery.admired[m.def.id])continue;const d=d2(m.pos,f);if(d<bd){bd=d;best=m;}}return best&&best.pos;},
    done:()=>galleryProgress().n>=4,reward(){addKarma(20);toast('Four masterpieces admired. A docent in a feather boa salutes you.');}},
  {id:'job',day:'Friday',title:'Do one side job',text:()=>state.job?'Finish your side job. The “Side job” box tells you what to do.':'Talk to the person at the blue light (press E) and say yes to their job. To see every job, open your phone with Tab.',
    target:()=>{if(state.job)return null;const n=nearest(Object.values(GIVERS),focusPos(),giverOpen);return n&&n.item.pos;},
    done:()=>Object.values(state.jobsDone).reduce((a,b)=>a+b,0)>=1,reward(){addKarma(20);toast('Job done. Word gets around: Phoenix shows up when it counts.');}},
  {id:'artcar',day:'Friday',title:'Drive an art car to the Temple',text:()=>P.vehicle&&P.vehicle.kind==='art'?'Now drive to the Temple. Go slowly: the speed limit is 5 mph.':'First, find an art car. Stand next to it and press E to get in.',
    target:()=>P.vehicle&&P.vehicle.kind==='art'?TEMPLE:(nearest(artCars,focusPos())||{item:{pos:TEMPLE}}).item.pos,
    done:()=>P.vehicle&&P.vehicle.kind==='art'&&d2(P.vehicle.pos,TEMPLE)<45,reward(){addKarma(20);toast('You reach the Temple. People are writing names on its walls.');}},
  {id:'sunrise',day:'Saturday',title:'Watch the sunrise',text:()=>{const h=state.time%24;return h>5.3&&h<6.6?'The sun is coming up! Hurry to the Sunrise Bus.':'Be at the Sunrise Bus between 5:30 and 6:30 in the morning. '+skipHint();},
    target:()=>{const b=soundCamps.find(c=>c.bus);return b&&b.pos;},done:()=>state.sunriseDay>=0,reward(){}},
  {id:'man',day:'Saturday',title:'Watch the Man burn',text:()=>!isFinite(MB)?(burnNight()?'Go to the Man, the giant statue in the middle of the city.':'Go to the Man, the giant statue, after 8 PM. '+skipHint()):state.time<MB?'Stay close to the Man. The fire starts soon!':'The Man is burning! Get close to watch.',
    target:()=>MAN,done:()=>state.sawMan||state.time>MB+.4,
    reward(){addKarma(50);toast('Phoenix watched the Man burn with seventy thousand friends.');}},
  {id:'temple',day:'Sunday',title:'Watch the Temple burn',text:()=>!isFinite(TB)?(burnNight()?'Go to the Temple.':'Go to the Temple after 8 PM. '+skipHint()):state.time<TB?'Stay close to the Temple. The fire starts soon.':'The Temple is burning. Get close to watch.',
    target:()=>TEMPLE,done:()=>state.sawTemple||state.time>TB+.4,
    reward(){addKarma(50);toast('The Temple burns in silence. Phoenix rises from the ashes.');setTimeout(weekSummary,6000);}},
  {id:'free',title:'Explore the city',text:()=>'You finished every mission! The whole city is yours. Do anything you like, and press Tab to find side jobs.',target:()=>null,done:()=>false},
];
// story missions (story.js, STORY.md): S2 after the stadium, S4 after camp, S6 + S7 after the gifts
{const q=ST.quests();QUESTS.splice(1,0,q.match);QUESTS.splice(questIdx('camp')+1,0,q.range);QUESTS.splice(questIdx('gifts')+1,0,q.ceremony,q.getaway);}
// the first mission after the landing: DJ Stadenco's bus (stadenco.js)
QUESTS.splice(1,0,SB.quest());
// S9-S18, "follow the grey" (friday.js): after the Temple, so a finished save carries on with the next one
QUESTS.splice(QUESTS.length-1,0,...FR.quests());
function weekSummary(){
  const st=state.stats;const jobs=Object.values(state.jobsDone).reduce((a,b)=>a+b,0);
  const lines=[`Good vibes: ${state.karma}`,`Gifts given: ${state.given}`,`Side jobs finished: ${jobs}`,`Shuttle fares: ${st.fares}`,`Flame cannon blasts: ${st.poofs}`,`Distance: ${((st.walked+st.driven)/1000).toFixed(1)} km`,`Ranger chats: ${st.rangers}`,`Ranger jail: ${st.jailed||0}`,`Broke free from Rangers: ${st.breakouts||0}`,`Tents explored: ${(st.tentIds||[]).length}`,`The Man burn: ${state.sawMan?'there':'missed'} · The Temple burn: ${state.sawTemple?'there':'missed'}`];
  const title=state.karma>=320?'Legend of the playa':state.karma>=150?'Welcome home, for real':'First-timer, no more';
  const more=state.quest<=questIdx('temple')+1?'But the story isn’t over: the Ember is still missing. Tinker is waiting for you next to your camp.':'The Ember is home, the city is bright again, and your whole family is in the picture. The playa is yours: keep exploring!'; // +1: the Temple's reward has already moved the quest on when this runs
  modal(`Your week: ${title}`,lines.join('\n')+'\n\n'+more,'Keep exploring',()=>saveGame());
}
const MAIN_QUESTS=QUESTS.length-1;
function questIdx(id){return QUESTS.findIndex(q=>q.id===id);}
function updateQuest(){
  sleepTip();
  const q=QUESTS[state.quest];if(!q)return;
  // the burns wait for Phoenix: on that mission, arriving after dark lights it a little later (REVIEW item 32)
  if(burnNight()&&!state.paused){const f=focusPos();
    if(q.id==='man'&&!isFinite(MB)&&d2(f,MAN)<120){MB=state.time+BURN_LEAD;state.manBurnt=false;toast('The crowd is gathering around the Man. The burn is about to start!');sfx.chime();}
    else if(q.id==='temple'&&!isFinite(TB)&&d2(f,TEMPLE)<110){TB=state.time+BURN_LEAD;state.templeBurnt=false;toast('People sit down around the Temple in silence. It is about to burn.');sfx.chime();}}
  if(q.done()){if(q.reward)q.reward();sfx.chime();state.quest++;}
  else if(q.skip&&q.skip()){if(q.missed)q.missed();state.quest++;}
}
// first night after the Ember chase: tell Phoenix bed is an option (once per save)
function sleepTip(){if(state.stats.sleepTip||state.paused||!sleepyHour()||state.quest<=questIdx('getaway')||wantedStars()>0)return;
  state.stats.sleepTip=1;toast('Tired? Head to your tent at Camp Lost Unicorn and press E to sleep until morning.');}

// ================= settings & saving =================
const SETTINGS_KEY='phoenix-dusty-city-settings-v1',SAVE_KEY='phoenix-dusty-city-save-v1';
const settings={vol:.8,music:.8,sens:1,aimSens:.55,invert:false,gfx:'high',fps:60}; // fps: 60 (default) or 30 for slower computers; fpsAsked: the stutter question was asked once
try{Object.assign(settings,JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}'));}catch(_){}
let VIEW=200,prCap=1.5;
function saveSettings(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch(_){}}
function applySettings(){
  if(audio.master)audio.master.gain.value=.9*settings.vol;
  if(audio.musicVol)audio.musicVol.gain.value=settings.music;
  const q=settings.gfx,LQ=LOOKS.applyQuality(q);LOOKS.SAFE.set(settings.flash);window.__reduceFlash=settings.flash==='reduced';if(post&&post.quality)post.quality(LQ);if(!OLD_PEOPLE)PEOPLE.setQuality(q);BT.low(q==='low');
  sun.castShadow=q!=='low';
  const U=q==='ultra',H=q==='high'||U;
  const ms=U?4096:H?2048:1024;
  const sb=U?130:H?95:75;Object.assign(sun.shadow.camera,{left:-sb,right:sb,top:sb,bottom:-sb});sun.shadow.camera.updateProjectionMatrix();if(motes)motes.visible=q!=='low';
  if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;if(!LOOKS.OLD)FX.fxShMap.value=LOOKS.NO_SHADOW;}}
  bloom.enabled=q!=='low';
  {const aa=H?4:q==='medium'?2:0;if(sceneRT.samples!==aa){sceneRT.samples=aa;sceneRT.dispose();}}
  CULL.px=U?.0007:H?.0011:q==='medium'?.002:.0035;CULL.sh=U?.002:H?.003:.006;
  setCrowdCount();prCap=U?2:H?1.5:q==='medium'?1:.75;VIEW=q==='low'?120:q==='medium'?160:U?260:200;
  const cap=Math.min(window.devicePixelRatio||1,prCap);if(pr>cap){pr=cap;renderer.setPixelRatio(pr);composer.setPixelRatio(pr);resize();}
}
let noSave=false;   // set right before a reload that erased the week: pagehide must not write it back (REVIEW 93)
function saveGame(){
  if(!state.started||noSave)return;
  try{localStorage.setItem(SAVE_KEY,JSON.stringify({v:1,qv:5,tv:2,time:state.time,sunriseDay:state.sunriseDay,quest:state.quest,story:state.story,fri:state.fri,gifts:state.gifts,given:state.given,goggles:state.goggles,wanted:state.wanted,weapons:state.weapons,weapon:state.weapon,ammo:state.ammo,landed:state.landed!==false,glider:state.glider,gliders:state.gliders,sawMan:state.sawMan,sawTemple:state.sawTemple,karma:state.karma,outfit:state.outfit,manAt:isFinite(MB)?MB:null,templeAt:isFinite(TB)?TB:null,stats:state.stats,jobsDone:state.jobsDone,lampDay:state.lampDay,dream:{stage:state.dream.stage,got:dali.clocks.filter(c=>c.got).map(c=>c.i)},meltPower:state.meltPower,gallery:state.gallery,unlocks:state.unlocks,eco:state.eco,strikes:state.strikes||0,jail:jailed()?{left:state.jail.left}:null,hearts:P.hearts,water:P.water,...(LK.riding()?LK.exitXZ():DJ.active()?DJ.exitXZ():B2B.active()?B2B.exitXZ():CIN.active()?CIN.exitXZ():MOON.S.on?MOON.cityXZ():{x:P.pos.x,z:P.pos.z}),heading:P.heading}));}catch(_){}
}
function loadSave(withBackup){try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||'null'),ok=d&&d.v===1?d:null;if(!withBackup)return ok;
  // "Start a new week" keeps the old week as a backup until Phoenix first lands; quit before that and the old week is offered again
  const b=JSON.parse(localStorage.getItem(BACKUP_KEY)||'null');if(b&&b.v===1&&(!ok||ok.landed===false)){b.fromBackup=true;return b;}return ok;}catch(_){return null;}}
function clearSave(){try{localStorage.removeItem(SAVE_KEY);}catch(_){}}
const BACKUP_KEY=SAVE_KEY+'-backup';
function backupSave(){try{const d=localStorage.getItem(SAVE_KEY);if(d)localStorage.setItem(BACKUP_KEY,d);}catch(_){}}
function dropBackup(){try{localStorage.removeItem(BACKUP_KEY);}catch(_){}}
function applySave(d){state.landed=d.landed!==false;if(typeof d.sunriseDay==='number')state.sunriseDay=d.sunriseDay;
  // tv 2: time 0 is Thursday (older saves counted from Saturday). qv 3: Friday/Saturday objectives added.
  let q=(d.quest||0)+(d.qv>=2?0:1);if(!(d.qv>=3))q=[0,1,2,5,7,8,9][q]??q;
  // qv 4: Thursday story missions added (match, range, ceremony, getaway)
  if(!(d.qv>=4))q=[0,2,4,7,8,9,10,11,12,13][q]??q;
  // qv 5: DJ Stadenco's bus is mission 2, right after the landing
  if(!(d.qv>=5)&&q>=1)q++;
  state.story=Object.assign(ST.defaults(),d.story||{});state.fri=Object.assign(FR.defaults(),d.fri||{});
  Object.assign(state,{time:d.time+(d.tv===2?0:48),quest:q,gifts:d.gifts||[],given:d.given||0,goggles:!!d.goggles,wanted:d.wanted||0,weapons:d.weapons||[],weapon:d.weapon||null,ammo:d.ammo&&typeof d.ammo==='object'?d.ammo:{},glider:d.glider||'parachute',gliders:d.gliders||['parachute'],sawMan:!!d.sawMan,sawTemple:!!d.sawTemple,karma:d.karma||0,lampDay:d.lampDay??-1,strikes:d.strikes||0,jail:d.jail&&d.jail.left>0?{left:d.jail.left}:null});
  Object.assign(state.stats,d.stats||{});state.meltPower=!!d.meltPower;if(d.gallery)state.gallery=d.gallery;if(d.unlocks)state.unlocks=d.unlocks;if(d.dream){state.dream.stage=d.dream.stage||0;for(const c of dali.clocks)if((d.dream.got||[]).includes(c.i)){c.got=true;if(c.b.clock)c.b.clock.visible=false;}}Object.assign(state.jobsDone,d.jobsDone||{});
  // saves from before item 32 have no burn times: those burns happened on the old fixed clock
  const legacy=!('manAt' in d);MB=typeof d.manAt==='number'?d.manAt:legacy&&state.time>=OLD_MB?OLD_MB:Infinity;TB=typeof d.templeAt==='number'?d.templeAt:legacy&&state.time>=OLD_TB?OLD_TB:Infinity;
  state.manBurnt=state.time>=MB;state.templeBurnt=state.time>=TB;state.nextStorm=state.time+R(1.5,4);state.nextRain=state.time+6+Math.random()*14;
  if(typeof d.x==='number'){P.pos.set(d.x,0,d.z);P.heading=d.heading||0;}
  if(typeof d.hearts==='number')P.hearts=Math.max(1,Math.min(HEART_MAX,Math.round(d.hearts))); // quitting doesn't refill hearts
  if(typeof d.water==='number')P.water=clamp(d.water,0,WATER.max); // older saves start with full water
  if(d.outfit&&d.outfit!=='phoenix')wearOutfit(d.outfit,true);
  if(d.eco)state.eco=Object.assign(EC.ecoDefaults(),d.eco);EC.afterLoad();
}
window.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame();});
window.addEventListener('pagehide',saveGame);

// ================= good vibes & outfits =================
const OUTFITS=[
  {id:'phoenix',name:'Phoenix Fire',need:0,crest:true,o:{kind:'mage',body:0xff8a4a,cape:0xff3b2e,hat:0xffc94a,neon:0xffd23f}},
  {id:'knight',name:'Chrome Knight',need:40,o:{kind:'knight',body:0xeef3f8,cape:0x46f1ff,hat:0xffffff,neon:0x46f1ff}},
  {id:'barb',name:'Pink Fur Barbarian',need:90,o:{kind:'barbarian',body:0xff8cc6,cape:0xff4fa8,hat:0xffb0dc,neon:0xff4fa8}},
  {id:'wander',name:'Dust Wanderer',need:150,o:{kind:'hooded',body:0xe6d2b0,cape:0xc9a878,hat:0xe6d2b0,neon:0xb4ff39}},
  {id:'disco',name:'Disco Wizard',need:220,o:{kind:'mage',body:0xd8d8ff,cape:0x9b6bff,hat:0xc0c4ff,neon:0x9b6bff}},
  {id:'gold',name:'Golden Phoenix',need:320,crest:true,o:{kind:'mage',body:0xffd36b,cape:0xffb020,hat:0xffe9a0,neon:0xffd23f}},
  {id:'starry',name:'Starry Night Wizard',need:0,unlock:'gallery',o:{kind:'mage',body:0x2a5bd7,cape:0xffd23f,hat:0x1d3a8a,neon:0xffd23f}},
  {id:'harlequin',name:'Quick-Change Artist',need:0,unlock:'gallery',o:{kind:'hooded',body:0xff8cc6,cape:0x46f1ff,hat:0xffb0dc,neon:0xff4fa8}},
  {id:'greysuit',name:'Greyscale Jumpsuit',need:0,unlock:'greysuit',how:'Follow the grey trucks',o:{flat:true,kind:'rogue',body:0x9a9994,cape:0x74736f,hat:0x82817c,neon:0xc9c7bd}},
{id:'ember',name:'Ember Keeper',need:0,unlock:'ember',how:'Light the Man yourself',crest:true,o:{kind:'mage',body:0xfff2c0,cape:0xff8a1f,hat:0xffe08a,neon:0xff6b35}},
{id:'rainbow',name:'Rainbow Phoenix',need:0,unlock:'rainbow',how:'Finish the story',crest:true,o:{kind:'mage',body:0xff4fa8,cape:0x46f1ff,hat:0xffd23f,neon:0xb4ff39}},
FT.OUTFIT,
];
function wearOutfit(id,quiet){
  const o=OUTFITS.find(x=>x.id===id);if(!o)return;
  const old=player;const np=makeCharacter(Object.assign({},o.o,{id:o.id,skin:0xf0d0b8,wings:true,mask:false,bird:true,crest:!!o.crest}));np.wingSides=np.wings&&np.wings.userData.sides;if(np.takeOver)np.takeOver(old);
  np.g.position.copy(old.g.position);np.g.rotation.copy(old.g.rotation);
  np.g.visible=old.g.visible;   // hiding in a potty, in a plane or a jet: stay hidden
  scene.remove(old.g);scene.add(np.g);player=np;P.pos=np.g.position;state.outfit=id;
  if(state.job&&state.job.iceMesh){player.g.add(state.job.iceMesh);}
  if(state.job&&state.job.iceMesh&&state.job.iceMesh.parent===old.g)old.g.remove(state.job.iceMesh);
  disposeCharacter(old);
  if(!quiet)toast(`Phoenix changes into the ${o.name} outfit.`);
}
function addKarma(n,why){
  if(!n)return;const before=state.karma;state.karma+=n;
  floatText(`+${n} good vibes${why?' · '+why:''}`);
  for(const o of OUTFITS)if(before<o.need&&state.karma>=o.need)setTimeout(()=>toast(`New outfit unlocked: ${o.name}. Open your phone (Tab) to wear it.`),900);
}
function floatText(msg){const el=document.createElement('div');el.className='toast';el.style.color='var(--amber)';el.textContent=msg;const box=$('#toasts');box.appendChild(el);while(box.children.length>4)box.removeChild(box.firstChild);setTimeout(()=>el.remove(),2600);}

// ================= radio, flame cannons, horn =================
// Full Throttle, the pontoon art car: plays its own song on a loop, heard from about three boat-lengths away (30 m).
// Its radio (Q) goes song -> the stations -> off -> song.
const FTS={car:null,src:null,gain:null,pan:null,loading:false,FAR:30,NEAR:6,URL:'assets/fullthrottle/pump-it-up.m4a',TITLE:'Pump It Up',BY:'Endor'};
function loadSong(){
  if(FTS.loading||!audio.ctx||!audio.musicVol)return;FTS.loading=true;const ctx=audio.ctx;
  FTS.gain=ctx.createGain();FTS.gain.gain.value=0;FTS.pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(FTS.pan){FTS.gain.connect(FTS.pan);FTS.pan.connect(audio.musicVol);}else FTS.gain.connect(audio.musicVol);
  fetch(FTS.URL).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b))
    .then(buf=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.connect(FTS.gain);s.start();FTS.src=s;})
    .catch(e=>console.warn('Full Throttle song did not load',e));
}
const _ftR=new THREE.Vector3();
function songLevel(){   // 0..1, and pans the song toward the side the boat is on
  const v=FTS.car;if(!v||!v.song)return 0;if(DJ.active()||B2B.active())return 0;
  if(P.vehicle===v)return 1;
  const d=d2(v.pos,focusPos());if(d>=FTS.FAR)return 0;
  if(FTS.pan){_ftR.setFromMatrixColumn(camera.matrixWorld,0);const dx=v.pos.x-camera.position.x,dz=v.pos.z-camera.position.z,l=Math.hypot(dx,dz)||1;
    FTS.pan.pan.setTargetAtTime(clamp((dx*_ftR.x+dz*_ftR.z)/l,-1,1)*.6*clamp((d-3)/8,0,1),audio.ctx.currentTime,.1);}
  const u=clamp((FTS.FAR-d)/(FTS.FAR-FTS.NEAR),0,1);return u*u;
}
// Find an art car: type its number on the numpad, or on the number row while the big map (M) is open (Enter, or wait a moment) and it blinks on the map and minimap.
// Full Throttle is always #1; the rest follow in the order they were built. Numpad . or - stops the blinking.
const FIND={buf:'',t:null,v:null,until:0};
function artCarList(){return FTS.car?[FTS.car,...artCars.filter(v=>v!==FTS.car)]:artCars;}
function artCarNum(v){return artCarList().indexOf(v)+1;}
function numpadKey(code){
  const m=/^Numpad([0-9])$/.exec(code);
  if(m){FIND.buf=(FIND.buf+m[1]).slice(-3);clearTimeout(FIND.t);FIND.t=setTimeout(findCar,1100);floatText(`Find art car #${FIND.buf}`);return true;}
  if(code==='NumpadEnter'&&FIND.buf){clearTimeout(FIND.t);findCar();return true;}
  if((code==='NumpadDecimal'||code==='NumpadSubtract')&&FIND.v){FIND.v=null;toast('The art car stops blinking on your map.');return true;}
  return false;
}
function mapToFound(){if(!state.mapOpen||!FIND.v)return;const vw=GPS.view();vw.x=FIND.v.pos.x;vw.z=FIND.v.pos.z;} // the big map opens centred on the car you're looking for
function findCar(){
  const n=+FIND.buf;FIND.buf='';const list=artCarList(),v=list[n-1];
  if(!v){toast(`There’s no art car #${n}. They go from 1 to ${list.length}.`);return;}
  FIND.v=v;FIND.until=performance.now()+60000;mapToFound();
  toast(P.vehicle===v?`You’re on art car #${n}, ${v.name}.`:`Art car #${n}, ${v.name}, is blinking on your map (M), ${Math.round(d2(v.pos,focusPos()))} m away.`);
}
let radioTimer=0;
function showRadio(st){
  const el=$('#radio');if(st==='song'){$('#rname').textContent=FTS.TITLE;$('#rgenre').textContent=FTS.BY;}
  else if(st<0){$('#rname').textContent='Radio off';$('#rgenre').textContent='';}
  else{$('#rname').textContent=STATIONS[st].name;$('#rgenre').textContent=STATIONS[st].genre;}
  el.classList.add('on');clearTimeout(radioTimer);radioTimer=setTimeout(()=>el.classList.remove('on'),2600);
}
function cycleRadio(){
  const v=P.vehicle;if(!v||v.kind!=='art'){toast('The radio is on the art cars. Climb aboard one first.');return;}
  if(v===FTS.car){if(v.song){v.song=false;v.station=0;}else if(v.station<0)v.song=true;else v.station=v.station>=RADIO_N-1?-1:v.station+1;showRadio(v.song?'song':v.station);return;}
  v.station=v.station>=RADIO_N-1?-1:v.station+1;showRadio(v.station);
}
const POOF_N=1200;const poofPos=new Float32Array(POOF_N*3),poofVel=new Float32Array(POOF_N*3),poofLife=new Float32Array(POOF_N),poofCol=new Float32Array(POOF_N*3);let poofCursor=0,poofGeo,poofLight,poofHit=0,poofK=1;const poofGlow={};
function initPoofs(){
  poofGeo=new THREE.BufferGeometry();poofGeo.setAttribute('position',new THREE.BufferAttribute(poofPos,3));poofGeo.setAttribute('color',new THREE.BufferAttribute(poofCol,3));
  const pts=new THREE.Points(poofGeo,new THREE.PointsMaterial({size:1.5,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));pts.frustumCulled=false;if(!FIRE)scene.add(nap(pts,poofLife));
  poofLight=lamp(0xff8a2a,0,0,2);scene.add(poofLight);
}
const _pp=new THREE.Vector3();
function poof(v){
  if(!v.poofers)return;const now=performance.now();if(v.lastPoof&&now-v.lastPoof<1150/LOOKS.SAFE.hz(2))return;v.lastPoof=now;
  for(const p of v.poofers){
    _pp.set(p[0],p[1],p[2]);v.g.localToWorld(_pp);
    if(FIRE)FIRE.breath(_pp.x,_pp.y,_pp.z,1);else for(let k=0;k<70;k++){const i=poofCursor;poofCursor=(poofCursor+1)%POOF_N;poofPos[i*3]=_pp.x;poofPos[i*3+1]=_pp.y;poofPos[i*3+2]=_pp.z;poofVel[i*3]=R(-1.5,1.5);poofVel[i*3+1]=R(12,24);poofVel[i*3+2]=R(-1.5,1.5);poofLife[i]=R(.55,.95);}
    poofLight.position.copy(_pp);poofLight.position.y+=3;
  }
  poofHit=1;sfx.whoosh(d2(v.pos,focusPos()));
  for(const n of npcs)if(n.p.g.visible&&d2(n.pos,v.pos)<35)n.happy=Math.max(n.happy,2.5);
  for(let i=0;i<crowdN;i++){if((cX[i]-v.pos.x)**2+(cZ[i]-v.pos.z)**2<900)crowdCheer(i,3);}
  if(v===P.vehicle)state.stats.poofs++;
}
function updatePoofs(dt){
  if(!FIRE)for(let i=0;i<POOF_N;i++){
    if(poofLife[i]<=0){poofCol[i*3]=poofCol[i*3+1]=poofCol[i*3+2]=0;continue;}
    poofLife[i]-=dt;const l=Math.max(0,poofLife[i]);
    poofVel[i*3+1]*=1-dt*1.5;poofPos[i*3]+=poofVel[i*3]*dt+Math.sin(i+poofPos[i*3+1])*dt;poofPos[i*3+1]+=poofVel[i*3+1]*dt;poofPos[i*3+2]+=poofVel[i*3+2]*dt;
    poofCol[i*3]=1.15*Math.min(1,l*1.8);poofCol[i*3+1]=.6*l*l;poofCol[i*3+2]=.2*Math.max(0,l-.6);
  }
  if(!FIRE)poofGeo.attributes.position.needsUpdate=poofGeo.attributes.color.needsUpdate=true;
  if(poofHit)poofK=poofGlow.k?Math.max(poofHit,poofK+(poofHit-poofK)*Math.min(1,dt*6)):poofHit;
  poofLight.intensity=LOOKS.SAFE.swell(poofGlow,dt,poofHit>0,.22)*900*poofK;poofHit=0; // the glow swells with the flame, it does not snap on; poofK: 1 a poofer, less for a turbo's exhaust
}
function horn(){
  const v=P.vehicle;
  if(v&&v.kind==='art'){sfx.horn();}
  else if(v){sfx.bell();if(v.kind==='bike')paradeJoin();}
  else{sfx.woo();oneShot(player,'Cheer',1.4);}
  const f=focusPos();for(const n of npcs)if(n.p.g.visible&&d2(n.pos,f)<18){n.happy=Math.max(n.happy,2);}
  for(let i=0;i<crowdN;i++){if((cX[i]-f.x)**2+(cZ[i]-f.z)**2<324)crowdCheer(i,2.5);}
  EG.onHorn();
}
Object.assign(sfx,{
  flare(dist){const a=audio;if(!a.ctx)return;const vol=clamp(1-dist/350,0,1)*.08;if(vol<=0)return;const t=a.ctx.currentTime;const s2=a.ctx.createBufferSource();s2.buffer=a.noise;const f=a.ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(900,t);f.frequency.exponentialRampToValueAtTime(3500,t+.6);const g=a.ctx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+.8);s2.connect(f);f.connect(g);g.connect(a.sfx);s2.start(t,R(0,1),.85);},
  ring(dist){const vol=clamp(1-dist/90,0,1)*.09;if(vol<=0)return;const t=audio.ctx&&audio.ctx.currentTime;if(!t)return;for(let k=0;k<2;k++)for(let j=0;j<10;j++){this.tone(1180,.035,'square',vol,t+k*.45+j*.04);this.tone(1480,.035,'square',vol*.6,t+k*.45+j*.04+.02);}},
  boing(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(520,t+.25);o.frequency.exponentialRampToValueAtTime(300,t+.5);g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.55);o.connect(g);g.connect(a.sfx);o.start(t);o.stop(t+.6);},
  warp(up){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(up?220:880,t);o.frequency.exponentialRampToValueAtTime(up?880:110,t+.9);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.18,t+.1);g.gain.exponentialRampToValueAtTime(.0001,t+1);o.connect(g);g.connect(a.sfx);o.start(t);o.stop(t+1.05);},
  hop(){this.tone(320,.12,'triangle',.08);},
  thud(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(40,t+.15);g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g);g.connect(a.sfx);o.start(t);o.stop(t+.22);},
  crash(){this.thud();const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const s=a.ctx.createBufferSource();s.buffer=a.noise;const f=a.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1200;const g=a.ctx.createGain();g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.5);s.connect(f);f.connect(g);g.connect(a.sfx);s.start(t,R(0,1),.55);},
  clap(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const s=a.ctx.createBufferSource();s.buffer=a.noise;const f=a.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;const g=a.ctx.createGain();g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);s.connect(f);f.connect(g);g.connect(a.sfx);s.start(t,R(0,1),.15);},
  step(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const s=a.ctx.createBufferSource();s.buffer=a.noise;const f=a.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=R(600,1000);const g=a.ctx.createGain();g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+.09);s.connect(f);f.connect(g);g.connect(a.sfx);s.start(t,R(0,1.8),.1);},
  whoosh(dist){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const vol=clamp(1-dist/150,0,1)*.5;if(vol<=0)return;const s=a.ctx.createBufferSource();s.buffer=a.noise;const f=a.ctx.createBiquadFilter();f.type='bandpass';f.Q.value=.8;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(1800,t+.25);f.frequency.exponentialRampToValueAtTime(400,t+.9);const g=a.ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+1);s.connect(f);f.connect(g);g.connect(a.sfx);s.start(t,R(0,1),1.1);},
  horn(){const t=audio.ctx&&audio.ctx.currentTime;if(!t)return;[523,659,784,659,1046].forEach((f,i)=>{this.tone(f,.16,'square',.07,t+i*.13);this.tone(f*1.005,.16,'sawtooth',.04,t+i*.13);});},
  bell(){const t=audio.ctx&&audio.ctx.currentTime;if(!t)return;for(const o of[0,.16]){this.tone(2100,.5,'sine',.12,t+o);this.tone(2650,.35,'sine',.06,t+o);}},
  woo(){const a=audio;if(!a.ctx)return;const t=a.ctx.currentTime;const o=a.ctx.createOscillator(),g=a.ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(420,t);o.frequency.exponentialRampToValueAtTime(900,t+.35);o.frequency.exponentialRampToValueAtTime(600,t+.6);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.12,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+.65);o.connect(g);g.connect(a.sfx);o.start(t);o.stop(t+.7);},
  fail(){const t=audio.ctx&&audio.ctx.currentTime;if(!t)return;this.tone(330,.25,'triangle',.12,t);this.tone(247,.4,'triangle',.12,t+.18);},
  tick(){this.tone(1400,.04,'square',.03);},
});

// ================= UI: pause, phone, pointer lock =================
let releasingLock=false;
function releaseLock(){if(document.pointerLockElement){releasingLock=true;document.exitPointerLock();}}
function uiOpen(){return !$('#pause').hidden||!$('#phone').hidden||!$('#modal').hidden||NB.panelOpen();}
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement){if(!releasingLock&&state.started&&!state.paused&&!uiOpen())openPause();releasingLock=false;}else if(uiOpen())releaseLock();}); // a re-lock that lands after an overlay opened gives the mouse straight back
function openPause(){
  if(!state.started||uiOpen())return;
  state.paused=true;releaseLock();saveGame();
  $('#setVol').value=settings.vol;$('#setMusic').value=settings.music;$('#setSens').value=settings.sens;$('#setAim').value=settings.aimSens;$('#setInv').checked=settings.invert;$('#setGfx').value=settings.gfx;$('#setFps').value=String(fpsCap());
  $('#pNew').textContent='Start a new week';$('#pause').hidden=false;syncPause();setTimeout(()=>$('#pResume').focus(),30);
}
function closePause(){$('#pause').hidden=true;clearKeys();syncPause();canvas.focus();relock();}
$('#pResume').addEventListener('click',closePause);
$('#pNew').addEventListener('click',e=>{const b=e.currentTarget;if(b.dataset.armed){noSave=true;clearSave();dropBackup();location.reload();}else{b.dataset.armed='1';b.textContent='Click again to erase progress';setTimeout(()=>{delete b.dataset.armed;b.textContent='Start a new week';},3000);}});
for(const [id,key,num] of [['setVol','vol',1],['setMusic','music',1],['setSens','sens',1],['setAim','aimSens',1],['setInv','invert',0],['setGfx','gfx',0],['setFps','fps',1]]){
  $('#'+id).addEventListener('input',e=>{const el=e.currentTarget;settings[key]=el.type==='checkbox'?el.checked:num?parseFloat(el.value):el.value;saveSettings();applySettings();});
}
let phoneTab='jobs';
function openPhone(){if(!state.started||uiOpen())return;state.paused=true;releaseLock();renderPhone();$('#phone').hidden=false;syncPause();}
function closePhone(){$('#phone').hidden=true;clearKeys();syncPause();canvas.focus();relock();}
$('#phClose').addEventListener('click',closePhone);
for(const [id,tab] of [['tabJobs','jobs'],['tabRides','rides'],['tabWear','wear'],['tabShop','shop'],['tabEggs','eggs'],['tabStats','stats']])$('#'+id).addEventListener('click',()=>{phoneTab=tab;renderPhone();});
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function hex(c){return '#'+c.toString(16).padStart(6,'0');}
function renderPhone(){
  $('#phClock').textContent=fmtTime(state.time);
  for(const [id,tab] of [['tabJobs','jobs'],['tabRides','rides'],['tabWear','wear'],['tabShop','shop'],['tabEggs','eggs'],['tabStats','stats']])$('#'+id).setAttribute('aria-selected',String(phoneTab===tab));
  const b=$('#phBody');let h='';
  if(phoneTab==='jobs'){
    const q=QUESTS[state.quest];
    h+=`<div class="ph-card"><span class="meta">Airport</span><h4>Jump again</h4><p>Want to skydive again? Head to the airport, climb into the plane and fly it yourself, then jump wherever you like. Or step on a glowing launch pad.</p><button data-act="airport">Directions to the airport</button></div>`;
    h+=FT.phoneCard();
    h+=`<div class="ph-card"><span class="meta">Main objective</span><h4>${esc(q.title)}</h4><p>${esc(q.text())}</p></div>`;
    if(state.job){const J=state.job;h+=`<div class="ph-card on"><span class="meta">In progress</span><h4>${esc(JOB_INFO[J.id].title)}</h4><p>${esc(jobText(J))}</p><button data-act="abandon">Drop this job</button></div>`;}
    if(masters.pieces.length){const gp=galleryProgress();h+=`<div class="ph-card${state.gallery.done?'':' on'}"><span class="meta">Gallery Walk${state.gallery.done?' · complete':''}</span><h4>Admire the masters</h4><p>Walk up to the art of the four gardens (Monet, Van Gogh, the Mirror Canyon and the Clockwork Orchard) and press E to admire it. ${gp.n} of 8 pieces, ${gp.artists} of 4 gardens. Finishing unlocks two outfits.</p></div>`;}
    h+='<h5>Side jobs</h5>';
    for(const id of Object.keys(JOB_INFO)){const j=JOB_INFO[id];const done=state.jobsDone[id]||0;const g=Object.values(GIVERS).find(x=>x.job===id);
      h+=`<div class="ph-card"><span class="meta">${esc(j.where)}${done?` · done ${done}×`:''}</span><h4>${esc(j.title)}</h4><p>${esc(j.blurb)}</p>`;
      if(id==='shuttle')h+=`<button data-act="shuttle" ${P.vehicle&&P.vehicle.kind==='art'&&!state.job?'':'disabled'}>${P.vehicle&&P.vehicle.kind==='art'?'Start shuttle run':'Drive an art car to start'}</button>`;
      else if(g)h+=`<button data-act="way" data-id="${id}">Set waypoint</button>`;
      h+='</div>';}
  }else if(phoneTab==='wear'){
    if(PR&&PR.GLIDERS){h+='<h5>Gliders</h5>';const have=state.gliders||['parachute'];for(const gl of PR.GLIDERS){const ok=have.includes(gl.id);const on=state.glider===gl.id;h+=`<div class="ph-card${on?' on':''}"><span class="meta">${ok?(on?'Flying this one':'Unlocked'):'Unlocks as you skydive'}</span><h4>${esc(gl.name)}</h4><p>${esc(gl.blurb)}</p>${ok&&!on?`<button data-act="glider" data-id="${gl.id}">Fly this</button>`:''}</div>`;}h+='<h5>Outfits</h5>';}
    h+=`<div class="ph-card"><span class="meta">Good vibes</span><h4>${state.karma}</h4><p>Earn good vibes by gifting, finishing side jobs and being there for the burns. They unlock outfits.</p></div>`;
    for(const o of OUTFITS){const ok=state.karma>=o.need&&(!o.unlock||state.unlocks[o.unlock]);const on=state.outfit===o.id;
      h+=`<div class="ph-card${on?' on':''}"><span class="meta">${ok?(on?'Wearing now':'Unlocked'):o.unlock?(o.how||'Finish the Gallery Walk'):`Needs ${o.need} good vibes`}</span><h4>${esc(o.name)}</h4><div class="swatch"><i style="background:${hex(o.o.body)}"></i><i style="background:${hex(o.o.cape)}"></i><i style="background:${hex(o.o.hat)}"></i><i style="background:${hex(o.o.neon)}"></i></div><button data-act="wear" data-id="${o.id}" ${ok&&!on?'':'disabled'}>${on?'Wearing':'Wear'}</button></div>`;}
  }else if(phoneTab==='rides'){
    const no=rideBlock(),dis=no?' disabled':'';
    h+=`<div class="ph-card${no?' on':''}"><span class="meta">Rides</span><h4>Call a ride</h4><p>${no||'Tap one and it comes to you, free, even with Rangers after you.'}</p></div><h5>Jets</h5>`;
    FT.jets().forEach((v,i)=>{h+=`<div class="ph-card"><span class="meta">Jet · free</span><h4>${esc(v.name)}</h4><div class="swatch">${v.smoke.map(c=>`<i style="background:${hex(c)}"></i>`).join('')}</div><button data-act="ride-jet" data-id="${i}"${dis}>Call this jet</button></div>`;});
    h+='<h5>Cars</h5>';
    for(const c of EC.rideCars())h+=`<div class="ph-card eco-car${c.driving?' on':''}">${EC.carPic(c.id)}<span class="meta">${c.driving?'Driving it':c.own?'Yours':'Free to borrow'} · up to ${c.floored} mph</span><h4>${esc(c.name)}</h4><p>${esc(c.blurb)}</p><button data-act="ride-car" data-id="${c.id}"${c.driving?' disabled':dis}>Call this car</button></div>`;
  }else if(phoneTab==='shop'){h+=EC.renderShop();
  }else if(phoneTab==='eggs'){h+=EG.renderTab();
  }else{
    const st=state.stats;const km=x=>(x/1000).toFixed(2)+' km';
    const rows=[['Good vibes',state.karma],['Gifts in pocket',state.gifts.length],['Gifts given',state.given],['Walked',km(st.walked)],['Ridden and driven',km(st.driven)],['Flame cannon blasts',st.poofs],['Shuttle fares',st.fares],['Side jobs finished',st.jobs],['Saw the Man burn',state.sawMan?'Yes':'Not yet'],['Saw the Temple burn',state.sawTemple?'Yes':'Not yet'],['Ranger chats',st.rangers],['Times in Ranger jail',st.jailed||0],['Bike stunts landed',st.stunts||0],['High fives',st.fives||0],['Chats with dream folk',st.surreal||0],['Sleepy sundials',dali.clocks.filter(c=>c.got).length+' of 7'],['Skydives',st.skydives||0],['Masterpieces admired',Object.keys(state.gallery.admired).length],['Old city tents explored',(st.tentIds||[]).length+' of '+TENTS.list.length],['Paint shots fired',st.shots||0],['Rangers splashed',st.stunned||0],['Clean getaways',st.escapes||0],['Favorite gun',(()=>{const u=st.gunUse||{};const k=Object.keys(u).sort((a,b)=>u[b]-u[a])[0];return k&&WP?WDEF(k).name:'None yet';})()]];
    h+='<div class="ph-card">'+rows.concat(EC.statsRows(),BC.statsRows()).map(r=>`<div class="stat"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')+'</div>';
  }
  b.innerHTML=h;
}
// why a ride can't come right now ('' = it can)
function rideBlock(){
  if(jailed())return 'No rides in Ranger jail. Nice try!';
  if(MOON.S.on)return 'No signal up here.';
  if(P.ride)return 'You’re already flying something. Get out first.';
  if(P.struggle||P.dead>0||DJ.active()||B2B.active()||CIN.active()||FR.fighting())return 'Busy right now. Finish this first.';
  return '';
}
function callRide(kind,id){
  closePhone();const no=rideBlock();if(no){toast(no);return;}
  if(kind==='jet'){const at=(P.vehicle?P.vehicle.pos:P.pos).clone();clearAir();if(P.hidden)leaveHide(true);FT.callJet(+id,at);return;}
  if(P.sky||P.flying||(P.vehicle?P.vehicle.pos.y:P.pos.y)>2.9){toast('Cars can’t fly up to you. Get down to the ground, then call.');return;}
  if(P.vehicle)exitVehicle();if(P.hidden)leaveHide(true);EC.callCar(id);saveGame();
}
$('#phBody').addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn||btn.disabled)return;const act=btn.dataset.act,id=btn.dataset.id;
  if(act&&act.startsWith('ft-')){FT.phoneAct(act);closePhone();return;}
  if(act==='ride-jet'||act==='ride-car'){callRide(act.slice(5),id);return;}
  if(act==='abandon'){endJob(false,'You drop the job. No hard feelings.',0);}
  else if(act==='shuttle'){closePhone();startJob('shuttle');return;}
  else if(act==='way'){const g=Object.values(GIVERS).find(x=>x.job===id);GPS.go({id:'job:'+Object.keys(GIVERS).find(k=>GIVERS[k]===g),name:g.name,icon:'💼',col:'#ffb35a',pos:g.pos,r:5});closePhone();return;}
  else if(act==='wear'){wearOutfit(id);}
  else if(act==='glider'){state.glider=id;floatText('Glider: '+id);saveGame();}
  else if(act==='eco'){const pb=$('#phBody'),sc=pb.scrollTop;if(EC.shopAction(id)==='close'){closePhone();saveGame();return;}renderPhone();pb.scrollTop=sc;saveGame();return;}
  else if(act==='airport'){GPS.go({id:'airport',name:'Airport',icon:'✈️',col:'#46f1ff',pos:airport.park,r:14,sub:'fly the plane yourself'});closePhone();return;}
  renderPhone();
});

// ================= side jobs =================
const giverMap=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,4,32,32,32);gr.addColorStop(0,'rgba(255,179,90,.95)');gr.addColorStop(.6,'rgba(255,179,90,.5)');gr.addColorStop(1,'rgba(255,179,90,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);g.fillStyle='#1a0e04';g.fillRect(28,14,8,24);g.fillRect(28,42,8,8);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
const GIVERS={
  ice:{name:'the Ice Depot',job:'ice',pos:clockPos(5.72,262),outfit:{kind:'knight',body:0x8cf3ff,cape:0x46f1ff,hat:0xffffff}},
  lamp:{name:'the Lamplighters',job:'lamp',pos:clockPos(6.14,248),outfit:{kind:'mage',body:0xfff2c0,cape:0xffd36b,hat:0xffe68c},hours:[16.9,20.3]},
  moop:{name:'the Earth Guardians',job:'moop',pos:clockPos(3,251),outfit:{kind:'hooded',body:0x9effcf,cape:0x2ee59d,hat:0x9effcf}},
  race:{name:'the Gravity Optional crew',job:'race',pos:clockPos(4.62,198),outfit:{kind:'barbarian',body:0xffd23f,cape:0xff6b35,hat:0xffe68c}},
  bike:{name:'Moonbeam',job:'bike',pos:clockPos(9,251),outfit:{kind:'rogue',body:0xc3a8ff,cape:0x9b6bff,hat:0xc3a8ff}},
};
const JOB_INFO={
  ice:{title:'Ice Run',blurb:'Carry a bag of ice to a camp before it melts. Bikes are fastest.',where:'Ice Depot · 6:00 & Esplanade',offer:'"Our ice delivery bike broke. Can you run a bag of ice to a camp across town? It melts in about two and a half minutes out here."'},
  shuttle:{title:'Art Car Shuttle',blurb:'Pick up burners waving on the playa and drop them where they want to go. Three fares per shift, and keep it near 5 mph.',where:'Press J while driving an art car'},
  lamp:{title:'Lamplighter',blurb:'Light the lanterns along the 6:00 promenade before dark. Evenings only, 5 to 8 PM.',where:'Lamplighters · 6:00 promenade',offer:'"Every evening we walk the promenade and light the lanterns by hand. Grab a wick and light the 6:00 route with us?"'},
  moop:{title:'MOOP Sweep',blurb:'Pick up stray trash on the open playa before the wind scatters it.',where:'Earth Guardians · 3:00 & Esplanade',offer:'"MOOP means Matter Out Of Place. A gust scattered a camp’s trash out past the Man. Help us sweep it up before it spreads?"'},
  bike:{title:'Lost Bike',blurb:'Moonbeam lost a purple bike with fairy lights somewhere on the deep playa.',where:'Moonbeam · 9:00 & Esplanade',offer:'"I parked my bike at some art last night and now I can’t remember which art. It’s purple with fairy lights. Can you look?"'},
  race:{title:'Dust Derby',blurb:'Ride a bike through ten checkpoint gates around the bike park before the clock runs out. Ramps encouraged.',where:'Gravity Optional · bike park, 4:30',offer:'"Dust Derby! Grab a bike and hit all ten gates in order. Ninety seconds on the clock. Air time is faster, trust us."'},
  rescue:{title:'Whiteout Rescue',blurb:'During dust storms, someone may get lost. Find them and lead them back to safety.',where:'Starts on its own in a dust storm'},
};
EC.registerJobs(GIVERS,JOB_INFO,{clockPos,stadWorld}); // money jobs (economy.js): mural, gallery, Stone Cup, courier, photo, dust devils, porta-potties
// what economy.js may touch (getters for the things that get reassigned)
// what story.js may touch
// what nightburn.js (Sky Scribe + gas-can burn) and crude.js (Crude Awakening) may touch
function crowdCtx(){return{get n(){return crowdN;},cX,cZ,cTX,cTZ,cH,cWait,setMode:setCrowdMode,active:crowdActive,cheer:crowdCheer};}
function nbCtx(){return{FIRE,state,P,W,MAN,scene,camera,canvas,syncPause,relock,obstacles,crowd:crowdCtx(),get player(){return player;},get night(){return night;},get MB(){return MB;},rebuild,manWood:()=>manWood,
  onSkyWrite:t=>EG.onSkyWrite(t),
  questId:()=>QUESTS[state.quest]&&QUESTS[state.quest].id,clockPos,mat,focusPos,toast,stuntText,sfx,burst,makeFire,oneShot,addKarma,releaseLock,clearKeys};}
function crCtx(){return{FIRE,state,P,W,scene,camera,renderer,grade,obstacles,crowd:crowdCtx(),get night(){return night;},clockPos,mat,focusPos,toast,stuntText,sfx,flash:EC.flash,shock:crudeShock};}
function stCtx(){return{state,P,RG,W,CAMP,STADIUM,scene,glowMap,get player(){return player;},get night(){return night;},
  collide,groundHeight,inHomeTent,eggNear:(p,r)=>EG.nearUnfound(p,r),get PR(){return PR;},compactProp,obstacles,
  makeCharacter,disposeCharacter,makeBubble,mat,neon,clockPos,focusPos,questIdx,skipHint,toast,floatText,modal,stuntText,sfx,emitPuff,setWanted,wantedStars,addKarma,giveWeapon,ensureAmmo,animPerson,oneShot,earn:EC.earn,
  ballPos(){const S=STADIUM.S;if(!S||!S.ball)return STADIUM.pos;const w=stadWorld(S.ball.p.x,S.ball.p.z);return new THREE.Vector3(w.x,0,w.z);}};}
// what stadenco.js may touch (DJ Stadenco's bus)
function sbCtx(){return Object.assign(stCtx(),{MAN,stadWorld,obstaclesNear,addModuleArtCar,makeLasers,poof,burst,saveGame,audio,STATIONS,busCheer});}
// what b2b.js may touch (REVIEW 73: back to back with DJ Stadenco on his bus)
function b2bCtx(){return{state,P,audio,STATIONS,keys,SB,get player(){return player;},get night(){return night;},toast,stuntText,floatText,sfx,addKarma,earn:EC.earn,animPerson,oneShot,holster,armed,wantedStars,jailed,collide,groundHeight,busCheer,busFans,releaseLock,relock,saveGame};}
// what eggs.js may touch (REVIEW 63: the secrets, the Owl, the golden ducks). CIN / FT are optional: null until cinema.js / fort.js are imported.
function tripCtx(){return{state,P,scene,clockPos,freeSpot,focusPos,toast,floatText,stuntText,sfx,audio,STATIONS,grade,SKY,saveGame,oneShot,get player(){return player;},get night(){return night;}};}
function egCtx(){const c=Object.assign(stCtx(),{MAN,OUTFITS,NB,CR,SB,GPS,audio,obstacles,burst,emitTrail,launch:launchUp,manFig:()=>man.userData.fig,npcs,saveGame});
  return Object.defineProperties(c,{CIN:{get(){return typeof CIN!=='undefined'?CIN:null;}},FT:{get(){return typeof FT!=='undefined'?FT:null;}}});}
// what lake.js may touch (REVIEW 79–84: Oasis Lake, the speedboats, the Oasis Cup, Full Throttle afloat)
function lkCtx(){return{state,P,scene,camera,SKY,FTS,obstacles,glowMap,mat,neon,bakeStatic,collide,vehCollide,makeCharacter,disposeCharacter,animPerson,focusPos,toast,floatText,stuntText,sfx,audio,burst,addKarma,earn:EC.earn,flash:EC.flash,holster,jailed,
  get player(){return player;},get night(){return night;},get settings(){return settings;},shake(k){W.shake=Math.max(W.shake,k);},setCam(y,p){if(y!=null)camYaw=y;if(p!=null)camPitch=p;},
  busy:()=>uiOpen()||MOON.S.on||DJ.active()||B2B.active()||CIN.active()||!!P.ride||!!P.sky||!!P.struggle||jailed()||FR.fighting()};}
// what whatsnew.js may touch (REVIEW 67: the What's New card, three road signs, the first flyby)
function wnCtx(){return{state,scene,obstacles,CAMP,CIN,FT,modal,busy:()=>uiOpen()||MOON.S.on||DJ.active()||B2B.active()||CIN.active()||!!P.ride||!!P.sky||!!P.struggle||jailed()||FR.fighting()||/^(stadium|bus)$/.test((QUESTS[state.quest]||{}).id), // the card waits for a calm moment after the opening mission
  SIGNS:[{at:{x:-207,z:269.7},to:['cin','fort','man']},{h:7,r:252,to:['cin','fort','camp']},{at:{x:-478.5,z:828.9},to:['fort','cin','man']}]};}
// what cinema.js may touch (the Phoenix Picture Palace)
function cinCtx(){return{state,P,scene,camera,audio,settings,keys,obstacles,artCars,FOOD:EC.FOOD,get player(){return player;},get night(){return night;},clockPos,mat,makeCharacter,disposeCharacter,animPerson,oneShot,toast,stuntText,sfx,addKarma,holster,armed,wantedStars,jailed,groundHeight,releaseLock,relock,clearKeys,focusPos};}
// what fort.js may touch (Fort Confetti, REVIEW 57-62 and 65): live getters for the camera and the things that get reassigned
function ftCtx(){const c=sbCtx();Object.defineProperties(c,Object.getOwnPropertyDescriptors({RG,npcs,keys,mouse,touch,obstacles,crowd:crowdCtx(),FOOD:EC.FOOD,FENCE_IN,renderer,camera,groundHeight,carFloor,collide,fenceMsg,jailed,holster,rangerHit,heal,flash:EC.flash,go:GPS.go,unlock(id){state.unlocks[id]=true;},
  get camYaw(){return camYaw;},setCam(y,p){if(y!=null)camYaw=y;if(p!=null)camPitch=p;}}));return c;}
// what friday.js may touch
// the story rebuilds the Man (S35) and the Temple (S36), and lights them when Phoenix does
function rebuild(which){
if(which==='man'){MB=Infinity;state.manBurnt=state.manFell=false;manWood.color.setHex(WOOD);const fig=man.userData.fig;fig.rotation.x=0;if(!LOOKS.OLD){fig.rotation.y=0;manLies(false);}fig.position.set(0,10,0);}
else{TB=Infinity;state.templeBurnt=false;templeWood.color.setHex(0xd8b37a);temple.scale.y=1;}
}
function setBurn(which,t){if(which==='man'){MB=t;state.manBurnt=state.manFell=false;}else{TB=t;state.templeBurnt=false;}}
function frCtx(){return{jailed,get camYaw(){return camYaw;},turnCam(h,k){if(performance.now()-lastLook>1400)camYaw=lerpAngle(camYaw,h+Math.PI,Math.min(1,k));},rebuild,setBurn,burnAt:w=>w==='man'?MB:TB,burst,emitTrail,MAN,weekSummary,skipHint,stadWorld,stadLocal,lineClear,lamps,GIVERS,vehicles,flash:EC.flash,state,P,RG,W,QUESTS,CAMP,CENTER,TEMPLE,STADIUM,TENTS,scene,camera,canvas,glowMap,obstacles,masters,soundCamps,artCars,dali,get player(){return player;},get WP(){return WP;},
  makeCharacter,disposeCharacter,makeBubble,carModel,mat,clockPos,focusPos,groundHeight,collide,inStadium,toast,floatText,modal,stuntText,sfx,emitPuff,addKarma,giveWeapon,ensureAmmo,ammoOf,addAmmo,animPerson,oneShot,saveGame,earn:EC.earn,castPos:ST.castPos};}
function ecCtx(){return{state,P,RG,W,npcs,vehicles,devils,masters,scene,camera,obstacles,STADIUM,CAMP,CARS,glowMap,JOB_INFO,room:()=>TENTS.cur,
  get player(){return player;},get night(){return night;},get WP(){return WP;},
  toast,floatText,sfx,saveGame,setWanted,addHeat,wantedStars,clockPos,address,collide,neon,mat,d2,focusPos,giveWeapon,equip,ammoOf,addAmmo,ensureAmmo,carModel,endJob,rangerSay,
  heal,heartsFull:()=>P.hearts>=HEART_MAX,oneShot:(name,dur)=>oneShot(player,name,dur)};}
// the map + GPS (gps.js)
function gpsCtx(){return{LAKE:LK.LAKE,artCarList:()=>artCarList().map((v,i)=>({n:i+1,name:v.name,pos:v.pos,icon:v===FTS.car?'🚤':v.stadenco?'🐰':'🚐',col:v===FTS.car?'#46f1ff':v.stadenco?'#ff4fa8':'#ffd23f',sub:v===FTS.car?'the amphibious pontoon · lake or playa · plays its own song':v.stadenco?"DJ Stadenco's party bus":'art car · climb aboard with E'})),pickCar:n=>{FIND.buf=String(n);findCar();},extra:()=>[...(FTS.car?[{id:'fullthrottle',name:'Full Throttle',icon:'🚤',col:'#46f1ff',pos:FTS.car.pos,live:FTS.car.pos,sub:'the amphibious pontoon · art car #1 · Oasis Lake and the deep playa'}]:[]),...LK.places(),...NB.places(),...CR.places(),...EG.places(),...CIN.places(),...FT.places(),...MN.places(),...TRIP.places(),...HB.places()],state,P,RG,scene,camera,STREETS,ESP,WALKIN,CAMP,CENTER,TEMPLE,STADIUM,airport,soundCamps,pads,masters,GIVERS,JOB_INFO,QUESTS,ARTIST_NAME,ARTIST_COL,SHOP:EC.SHOP,SHOP_BRANCHES:EC.SHOP_BRANCHES,FOOD:EC.FOOD,BIG:BC,
  get camYaw(){return camYaw;},get night(){return night;},clockPos,focusPos,toast,sfx,groundHeight,address,closeMap:()=>{if(state.mapOpen)toggleMap();}};}
const lamps=[];let moopGroup=null;
function buildJobs(){
  for(const k of Object.keys(GIVERS)){
    const gv=GIVERS[k];const c=makeCharacter(Object.assign({neon:0xffb35a,mask:false},gv.outfit));
    c.g.position.copy(gv.pos);c.g.rotation.y=Math.atan2(-gv.pos.x,-gv.pos.z);scene.add(c.g);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:giverMap,depthWrite:false,transparent:true}));sp.scale.set(1.2,1.2,1.2);sp.position.y=2.8;c.g.add(sp);
    gv.c=c;gv.sprite=sp;obstacles.push({x:gv.pos.x,z:gv.pos.z,r:.45});
  }
  moopGroup=new THREE.Group();scene.add(moopGroup);
}
function giverOpen(gv){if(!gv.hours)return true;const h=state.time%24;return h>=gv.hours[0]&&h<=gv.hours[1]&&state.lampDay!==Math.floor((state.time-7)/24);}
function talkTo(gv){
  const info=JOB_INFO[gv.job];
  if(state.job){toast(`${cap(gv.name)}: "Finish what you’re doing first. We’ll be here."`);return;}
  if(!giverOpen(gv)){toast(gv.job==='lamp'?'The Lamplighters gather at 5 PM. Come back this evening.':'Not right now.');return;}
  modal(info.title,info.offer,'I’m in',()=>startJob(gv.job),'Not now',null);
}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
const fmtSec=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
function landmarks(){return[{name:'the Temple',pos:TEMPLE},{name:'Center Camp',pos:CENTER},{name:'the Man',pos:clockPos(6,36)},{name:'Camp Lost Unicorn',pos:CAMP},{name:'the 3:00 plaza',pos:clockPos(3,262)},{name:'the 9:00 plaza',pos:clockPos(9,262)},...artSpots.slice(0,14).map(p=>({name:`the art at ${address(p.x,p.z).replace('Inner playa · ','').replace('Deep playa · ','')}`,pos:p}))];}
function startJob(id){
  if(state.job){toast('Finish or drop your current job first. Open your phone with Tab.');return;}
  if(EC.ownsJob(id)){const J=EC.startJob(id);if(J){state.job=J;sfx.chime();}return;}
  const J={id,t:0};const f=focusPos();
  if(id==='ice'){let p,tries=0;do{p=blockSpot();tries++;}while(tries<50&&(d2(p,f)<130||d2(p,f)>330));J.dest=p;J.addr=address(p.x,p.z);J.timer=150;
    J.iceMesh=M(G.box,new THREE.MeshStandardMaterial({color:0xcfefff,transparent:true,opacity:.85,roughness:.1,emissive:0x2a6a9a,emissiveIntensity:.4}),.35,.35,.35,.32,1.05,.32);player.g.add(J.iceMesh);
    toast(`A bag of ice for a camp at ${J.addr}. Go!`);}
  else if(id==='shuttle'){if(!P.vehicle||P.vehicle.kind!=='art'){toast('Climb aboard an art car first.');return;}J.car=P.vehicle;J.fares=0;state.job=J;newFare(J);sfx.chime();return;}
  else if(id==='lamp'){for(const l of lamps)l.lit=false;J.left=lamps.length;toast(`Light all ${lamps.length} lanterns on the 6:00 promenade. Walk up to each and press E.`);}
  else if(id==='moop'){J.center=clockPos(R(10.6,13.4),R(80,210));J.items=[];J.got=0;J.timer=170;
    const kinds=[()=>M(G.cyl,chromeMat,.12,.03,.12),()=>M(new THREE.PlaneGeometry(.12,.45),mat(pick([0xff4fa8,0x46f1ff,0xffd23f]),{side:THREE.DoubleSide}),1,1,1),()=>M(G.box,mat(pick([0xd7263d,0x2c6fd1,0xf2efe8]),{roughness:.4}),.14,.22,.14)];
    for(let i=0;i<12;i++){const g=new THREE.Group();const a=R(0,TAU),r=Math.sqrt(rnd())*38;g.position.set(J.center.x+Math.cos(a)*r,.12,J.center.z+Math.sin(a)*r);collide(g.position,.6);g.add(pick(kinds)());
      const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0xfff2c0,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.8}));sp.scale.set(.9,.9,.9);g.add(sp);moopGroup.add(g);J.items.push(g);}
    toast('Trash is scattered on the open playa past the Man. Grab all 12 pieces.');}
  else if(id==='bike'){const a=R(-2.2,2.2),r=R(150,300);const p=clockPos(a<0?a+12:a,r);collide(p,1);J.bike=addBike(p.x,p.z,R(0,TAU));J.bike.lost=true;
    J.bike.g.traverse(o=>{if(o.isMesh&&o.material.metalness>.5&&o.material.color){o.material=new THREE.MeshStandardMaterial({color:0x8a3dff,metalness:.6,roughness:.35});o.userData.cMat=1;}});
    for(let i=0;i<14;i++)J.bike.g.add(M(G.sph,neon(pick([0xff4fa8,0xffd23f,0x46f1ff,0xb4ff39]),1.4),.05,.05,.05,R(-.1,.1),R(.4,1),R(-.6,.6)));
    J.search=new THREE.Vector3(p.x+R(-35,35),0,p.z+R(-35,35));J.radius=60;J.found=false;toast('Search the marked circle on your map for a purple bike with fairy lights.');}
  else if(id==='race'){J.gates=[];J.k=0;J.timer=95;const c=parkPos;const base=Math.atan2(-c.x,-c.z);
    for(let i=0;i<10;i++){const a=base+Math.PI+i/10*TAU*1.0;const r=i%3===1?32:70+R(-10,15);const gp=new THREE.Vector3(c.x+Math.sin(a)*r,0,c.z+Math.cos(a)*r);collide(gp,4);
      const g=new THREE.Group();const m=neon(i===0?0xffd23f:0xff6b35,1.2);g.add(M(G.box,mat(0x2a2a30),.4,5,.4,-3.5,2.5,0),M(G.box,mat(0x2a2a30),.4,5,.4,3.5,2.5,0),M(G.box,m,7.4,.35,.35,0,5,0));
      const lbl=makeBubble(String(i+1));lbl.position.y=6.2;lbl.scale.set(2.4,.6,1);g.add(lbl);g.position.copy(gp);g.rotation.y=a+Math.PI/2;scene.add(g);J.gates.push(g);}
    toast('Dust Derby! Get on a bike and ride through gate 1. The clock is running.');}
  else if(id==='rescue'){let p,tries=0;do{const a=R(0,TAU),r=R(70,130);p=new THREE.Vector3(f.x+Math.cos(a)*r,0,f.z+Math.sin(a)*r);collide(p,.5);tries++;}while(tries<20&&Math.hypot(p.x,p.z)>FENCE_IN-30);
    J.who=makeCharacter({});J.who.g.position.copy(p);scene.add(J.who.g);J.name=pick(NAMES);J.following=false;
    J.search=new THREE.Vector3(p.x+R(-20,20),0,p.z+R(-20,20));J.radius=38;
    toast(`A voice in the dust: "Hello? I can’t see anything!" Someone is lost in the whiteout.`);}
  state.job=J;sfx.chime();
}
function newFare(J){
  const c=J.car;let p,tries=0;
  do{p=rnd()<.5?stadFree(clockPos(R(0,12),R(60,240))):clockPos(R(2.2,9.8),pick(STREETS)[1]);tries++;}while(tries<60&&(d2(p,c.pos)<70||d2(p,c.pos)>240));
  J.pick=p;J.stage='pickup';
  J.pass=makeCharacter({});J.pass.g.position.copy(p);J.pass.g.rotation.y=Math.atan2(c.pos.x-p.x,c.pos.z-p.z);scene.add(J.pass.g);
  toast(`Fare ${J.fares+1} of 3: someone is waving at ${address(p.x,p.z)}.`);
}
function jobTarget(){
  const J=state.job;if(!J)return state.waypoint||null;const f=focusPos();
  switch(J.id){
    case 'ice':return J.dest;
    case 'shuttle':return J.stage==='pickup'?J.pick:J.dest.pos;
    case 'lamp':{let b=null,bd=1e9;for(const l of lamps)if(!l.lit){const d=d2(l.pos,f);if(d<bd){bd=d;b=l.pos;}}return b;}
    case 'moop':{let b=null,bd=1e9;for(const it of J.items){if(!it.visible)continue;const d=d2(it.position,f);if(d<bd){bd=d;b=it.position;}}return bd<60?b:J.center;}
    case 'race':return J.gates[J.k]?J.gates[J.k].position:null;
    case 'bike':return J.found?GIVERS.bike.pos:null;
    case 'rescue':return J.following?safeSpot():null;
    default:return EC.jobTarget(J);
  }
  return null;
}
function safeSpot(){const f=focusPos();return d2(f,CENTER)<d2(f,CAMP)?CENTER:CAMP;}
function jobText(J){
  switch(J.id){
    case 'ice':return `Deliver ice to ${J.addr}. ${fmtSec(J.timer)} before it melts.`;
    case 'shuttle':return J.stage==='pickup'?`Pick up the burner waving at ${address(J.pick.x,J.pick.z)}. Fare ${J.fares+1} of 3.`:`Take them to ${J.dest.name}. Slow to a crawl to let them off.`;
    case 'lamp':return `Light the lanterns on the 6:00 promenade. ${J.left} left.`;
    case 'moop':return `Pick up MOOP on the open playa: ${J.got} of 12. ${fmtSec(J.timer)} left.`;
    case 'race':return `Ride through gate ${J.k+1} of 10${P.vehicle&&P.vehicle.kind==='bike'?'':' (you need a bike)'}. ${fmtSec(J.timer)} left.`;
    case 'bike':return J.found?'Ride the bike back to Moonbeam at 9:00 & Esplanade.':'Search the circle on your map for a purple bike with fairy lights.';
    case 'rescue':return J.following?`${J.name} is right behind you. Lead them to ${safeSpot()===CENTER?'Center Camp':'your camp'}.`:'Search the circle on your map for the lost burner, then press E next to them.';
    default:return EC.jobText(J);
  }
  return '';
}
function endJob(ok,msg,karma){
  const J=state.job;if(!J)return;
  if(J.iceMesh){if(J.iceMesh.parent)J.iceMesh.parent.remove(J.iceMesh);J.iceMesh.material.dispose();}
  if(J.pass)disposeCharacter(J.pass);
  if(J.who&&J.who.g.parent){const w=J.who;setTimeout(()=>disposeCharacter(w),8000);}
  if(J.items)for(const it of J.items){moopGroup.remove(it);it.traverse(o=>{if(o.isSprite)o.material.dispose();});}
  if(J.gates)for(const g of J.gates){scene.remove(g);g.traverse(o=>{if(o.isSprite){if(o.material.map&&o.material.map!==glowMap)o.material.map.dispose();o.material.dispose();}});}   // the number labels are canvas sprites
  if(J.bike&&!ok){if(P.vehicle===J.bike)exitVehicle();disposeCharacter(J.bike.g);const i=vehicles.indexOf(J.bike);if(i>=0)vehicles.splice(i,1);}
  if(J.bike&&ok)J.bike.lost=false;
  EC.endJob(J,ok,karma);
  if(J.id==='lamp'&&ok)state.lampDay=Math.floor((state.time-7)/24);
  state.job=null;
  if(ok){state.jobsDone[J.id]=(state.jobsDone[J.id]||0)+1;state.stats.jobs++;sfx.chime();}else sfx.fail();
  toast(msg);if(karma)addKarma(karma,JOB_INFO[J.id].title);
}
function updateJob(dt){
  const J=state.job;
  for(const k in GIVERS){const gv=GIVERS[k];const d=d2(gv.pos,focusPos());gv.c.g.visible=d<VIEW;gv.sprite.visible=giverOpen(gv)&&!(J&&J.id===gv.job);if(d<90)animPerson(gv.c,'idle',dt,0);}
  for(const it of moopGroup.children)it.rotation.y+=dt*2;
  if(state.waypoint&&d2(state.waypoint,focusPos())<15){state.waypoint=null;}
  if(!J)return;J.t+=dt;const f=focusPos();
  switch(J.id){
    case 'ice':J.timer-=dt;
      if(d2(f,J.dest)<10){endJob(true,'Ice delivered! The camp cheers and pours Phoenix a cold drink.',25);}
      else if(J.timer<=0)endJob(false,'The ice melted into a sad little puddle. The Ice Depot always has more.',0);
      else if(J.timer<20&&Math.floor(J.timer)!==Math.floor(J.timer+dt))sfx.tick();
      break;
    case 'shuttle':updateShuttle(J,dt);break;
    case 'lamp':{const h=state.time%24;if(h>20.6)endJob(false,'Too late, the Lamplighters finished the route without you.',5);break;}
    case 'moop':J.timer-=dt;
      for(const it of J.items){if(!it.visible)continue;if(d2(it.position,f)<(P.vehicle?P.vehicle.r+.8:1.7)){it.visible=false;J.got++;sfx.pick();if(!P.vehicle)oneShot(player,'PickUp',.6);}}
      if(J.got>=12)endJob(true,'The playa is clean again. The Earth Guardians give you a glitter-free high five.',30);
      else if(J.timer<=0)endJob(false,`The wind scattered the rest. You picked up ${J.got} of 12.`,J.got*2);
      break;
    case 'race':{J.timer-=dt;const g=J.gates[J.k];
      for(let i=0;i<J.gates.length;i++)J.gates[i].visible=i>=J.k&&i<J.k+3;
      if(g&&P.vehicle&&P.vehicle.kind==='bike'&&d2(P.vehicle.pos,g.position)<5.5){J.k++;sfx.chime();if(J.k>=J.gates.length){const bonus=Math.round(J.timer/3);endJob(true,`Finished the Dust Derby with ${fmtSec(J.timer)} to spare!`,35+bonus);stuntText('Derby champion',`${fmtSec(J.timer)} left on the clock`);}else floatText(`Gate ${J.k} of 10`);}
      else if(J.timer<=0)endJob(false,`Time! You made it through ${J.k} of 10 gates.`,J.k*2);
      else if(J.timer<10&&Math.floor(J.timer)!==Math.floor(J.timer+dt))sfx.tick();
      break;}
    case 'bike':
      if(!J.found&&P.vehicle===J.bike){J.found=true;sfx.chime();toast('Fairy lights! This is Moonbeam’s bike. Ride it back to 9:00 & Esplanade.');}
      if(J.found&&P.vehicle===J.bike&&d2(J.bike.pos,GIVERS.bike.pos)<8){exitVehicle();endJob(true,'Moonbeam squeals, hugs the bike, then hugs you.',30);}
      break;
    case 'rescue':{
      const w=J.who;const wp=w.g.position;const d=d2(wp,f);
      if(J.following){
        if(d>3){const sp=Math.min(8,(d-2.5)*2.2);wp.x+=(f.x-wp.x)/d*sp*dt;wp.z+=(f.z-wp.z)/d*sp*dt;collide(wp,.4);w.g.rotation.y=Math.atan2(f.x-wp.x,f.z-wp.z);animPerson(w,'walk',dt,sp);}
        else animPerson(w,'idle',dt,0);
        if(d>60){wp.set(f.x-2,0,f.z-2);}
        const s=safeSpot();if(d2(wp,s)<(s===CENTER?26:16))endJob(true,`${J.name} is safe and gets a hug from the Center Camp volunteers. "I owe you one, Phoenix."`,40);
      }else{animPerson(w,'sit',dt,0);if(state.dust<.05&&J.t>30)endJob(false,'The storm cleared and they found their own way home.',0);}
      break;}
    default:EC.updateJob(J,dt);
  }
}
function updateShuttle(J,dt){
  const c=J.car;
  if(P.vehicle!==c){if(!J.warn){J.warn=15;toast('Get back on the art car within 15 seconds or the shuttle run ends.');}J.warn-=dt;if(J.warn<=0)endJob(false,'The shuttle run ended.',0);return;}
  J.warn=0;const mph=Math.abs(c.speed)*.6;
  if(J.stage==='pickup'){
    animPerson(J.pass,'dance',dt,0);
    if(d2(c.pos,J.pick)<11&&mph<3){
      scene.remove(J.pass.g);J.pass.g.position.set(1.3,c.deck,c.seat[2]-1.6);J.pass.g.rotation.y=0;c.g.add(J.pass.g);
      const opts=landmarks().filter(l=>d2(l.pos,c.pos)>110&&d2(l.pos,c.pos)<380);J.dest=opts.length?pick(opts):{name:'the Temple',pos:TEMPLE};J.stage='ride';J.rough=false;
      toast(`"Woo! Take me to ${J.dest.name}, please!"`);sfx.chime();
    }
  }else{
    animPerson(J.pass,'dance',dt,0);if(state.wanted>=1)J.rough=true;
    if(d2(c.pos,J.dest.pos)<20&&mph<3){
      c.g.remove(J.pass.g);const pg=J.pass.g;const side=new THREE.Vector3(Math.cos(c.heading),0,-Math.sin(c.heading)).multiplyScalar(c.r+1.5);pg.position.set(c.pos.x+side.x,0,c.pos.z+side.z);scene.add(pg);
      const passenger=J.pass;setTimeout(()=>disposeCharacter(passenger),7000);J.pass=null;void passenger;
      J.fares++;state.stats.fares++;addKarma(J.rough?12:17,J.rough?'fare':'smooth ride');EC.earn(J.rough?40:60,J.rough?'shuttle fare':'smooth-ride fare');
      if(J.fares>=3)endJob(true,'Shift complete. The art car crew salutes you with a flame cannon blast.',20);
      else newFare(J);
    }
  }
}
function updateLamps(){
  if(!lamps.length)return;const h=state.time%24;const lampJob=state.job&&state.job.id==='lamp';
  if(h>7&&h<16)for(const l of lamps)l.lit=false;
  const auto=(h>20.6||h<6.5)&&!lampJob&&!FR.lampsOut();let dirty=false;const col=bulbs.geometry.attributes.color;
  for(const l of lamps){const on=l.lit||auto;if(on!==l.on){l.on=on;l.mat.emissiveIntensity=on?2.2:0;col.setXYZ(l.bi,on?l.c.r:0,on?l.c.g:0,on?l.c.b:0);dirty=true;}}
  if(dirty)col.needsUpdate=true;
}
function lightLamp(){
  const J=state.job;if(!J||J.id!=='lamp')return false;
  for(const l of lamps)if(!l.lit&&d2(l.pos,P.pos)<3.2){l.lit=true;J.left--;oneShot(player,'Interact',.8);sfx.chime();
    if(J.left<=0)endJob(true,'The promenade glows from the Man to Center Camp. The Lamplighters sing you a little song.',30);else floatText(`Lantern lit · ${J.left} to go`);return true;}
  return false;
}

// ================= sound camps, lasers, searchlights =================
const soundCamps=[];
function makeLasers(n,colors,len){
  const g=new THREE.Group();const geo=FIRE?VFX.beamGeometry():new THREE.CylinderGeometry(.045,.045,len,5,1,true);if(!FIRE){geo.rotateX(Math.PI/2);geo.translate(0,0,len/2);}
  const beams=[];for(let i=0;i<n;i++){const m=FIRE?VFX.beam(colors[i%colors.length],2.2):new THREE.MeshBasicMaterial({color:new THREE.Color(colors[i%colors.length]).multiplyScalar(4),transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false});const b=new THREE.Mesh(geo,m);b.frustumCulled=false;if(FIRE)b.scale.set(.05,.05,len);g.add(b);beams.push({b,ph:i/n*TAU,sp:R(.4,1.1)});}
  g.userData.beams=beams;g.visible=false;return g;
}
// Phoenix asked for fewer lasers: only every third beam on camp/art-car rigs stays lit (beams still built so the seeded world is unchanged)
function updateLasers(g,t,on){g.visible=on;if(!on)return;const bs=g.userData.beams;for(let i=0;i<bs.length;i++){const L=bs[i];if(i%3){L.b.visible=false;continue;}L.b.rotation.y=Math.sin(t*L.sp+L.ph)*1.1;L.b.rotation.x=-.15-Math.abs(Math.sin(t*L.sp*.7+L.ph*2))*.45;}}
function makeSearchlight(){const geo=new THREE.CylinderGeometry(.6,9,420,20,1,true);geo.translate(0,210,0);const m=new THREE.MeshBasicMaterial({color:new THREE.Color(0xbfd6ff).multiplyScalar(.9),transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});AIRP.soft(m,'y');const b=new THREE.Mesh(geo,m);b.frustumCulled=false;b.visible=false;return b;}
function buildSoundCamps(extra){
  const defs=extra||[
    {name:'Subsonic Dust',pos:clockPos(2.15,236),station:1,colors:[0x46f1ff,0x9b6bff,0x46f1ff],hours:[19,7]},
    {name:'Disco Oasis',pos:clockPos(9.85,236),station:3,colors:[0xff4fa8,0xffd23f,0xff6b35],hours:[19,7]},
    {name:'the Sunrise Bus',pos:clockPos(12.7,430),station:2,colors:[0xffb35a,0xff4fa8,0xb4ff39],hours:[22,9.5],bus:true},
  ];
  for(const d of defs){
    const rot=Math.atan2(-d.pos.x,-d.pos.z);const g=new THREE.Group();const obs=[];
    const blk=mat(0x18181b,{roughness:.6}),cone=mat(0x2a2a30,{roughness:.4,metalness:.3}),truss=mat(0x9a9ea3,{metalness:.8,roughness:.35});
    if(d.bus){
      g.add(M(G.box,mat(0xf1ece0,{roughness:.5}),3,3.2,12,0,2.1,-3),M(G.box,mat(0xc8463a,{roughness:.5}),3.02,.6,12.02,0,1.2,-3),M(G.box,mat(0x22262c,{roughness:.2}),3.04,1,10,0,2.9,-3.4));
      for(const z of[-7,1])for(const x of[-1.4,1.4]){const w=M(G.cyl,mat(0x161616),.6,.4,.6,x,.6,z);w.rotation.z=Math.PI/2;g.add(w);}
      g.add(M(G.box,mat(0x4a3b2e),3,.15,11,0,3.8,-3));obs.push([0,-6,2],[0,-1,2],[0,2,2]);
      for(const x of[-1,1])for(const yy of[4.6,5.9]){g.add(M(G.box,blk,1.1,1.2,1,x,yy,1.6));const c=M(G.cyl,cone,.35,.1,.35,x,yy,2.12);c.rotation.x=Math.PI/2;g.add(c);}
      g.add(M(G.box,neon(0xffb35a,.8),3.1,.08,.08,0,3.85,3));
    }else{
      g.add(M(G.box,mat(0x3a2f25),14,1,6,0,.5,-3));obs.push([-5,-3,3],[0,-3,3],[5,-3,3]);
      g.add(M(G.box,blk,3,1.2,1.1,0,1.6,-1.4),M(G.box,neon(d.colors[0],.8),3.02,.12,1.12,0,2.25,-1.4));
      for(const x of[-6.2,6.2]){for(let k=0;k<2;k++){const y=.8+k*1.7;g.add(M(G.box,blk,1.7,1.7,1.5,x,y,0));for(const cy of[-.38,.38]){const c=M(G.cyl,cone,.42,.12,.42,x,y+cy,.78);c.rotation.x=Math.PI/2;g.add(c);}}obs.push([x,0,1.2]);}
      for(const x of[-7,7])for(const z of[-5.5,1.2])g.add(M(G.box,truss,.3,7.5,.3,x,3.75,z));
      g.add(M(G.box,truss,14.3,.3,.3,0,7.5,1.2),M(G.box,truss,14.3,.3,.3,0,7.5,-5.5),M(G.box,truss,.3,.3,7,-7,7.5,-2.2),M(G.box,truss,.3,.3,7,7,7.5,-2.2));
      g.add(M(G.box,neon(d.colors[1],.9),14,.1,.1,0,7.2,1.35),M(G.box,neon(d.colors[2],.9),14,.1,.1,0,6.6,1.35));
    }
    if(!LOOKS.OLD)CLUBS.dressStage(g,d,{M,G,mat,neon});
    place({g,obs},d.pos.x,d.pos.z,rot);
    const c=Object.assign({},d,{rot,dancers:[],on:false,far:!!extra});
    const lz=new THREE.Vector3(0,d.bus?6.5:7.2,d.bus?1.6:-1).applyAxisAngle(new THREE.Vector3(0,1,0),rot).add(d.pos);
    c.lasers=makeLasers(d.bus?5:8,d.colors,140);c.lasers.position.copy(lz);c.lasers.rotation.y=rot;scene.add(c.lasers);
    c.search=makeSearchlight();c.search.position.copy(d.pos);scene.add(c.search);
    for(let i=0;i<(d.bus?14:20);i++){const p=makeCharacter({});const lx=R(-8,8),lzz=R(5,17);const w=new THREE.Vector3(lx,0,lzz).applyAxisAngle(new THREE.Vector3(0,1,0),rot).add(d.pos);p.g.position.copy(w);p.g.rotation.y=rot+Math.PI+R(-.4,.4);p.g.visible=false;scene.add(p.g);c.dancers.push(p);}
    const dj=makeCharacter({neon:d.colors[0]});dj.g.position.copy(new THREE.Vector3(0,d.bus?3.9:1,d.bus?-2:-2.4).applyAxisAngle(new THREE.Vector3(0,1,0),rot).add(d.pos));dj.g.rotation.y=rot;scene.add(dj.g);c.dj=dj;
    soundCamps.push(c);
  }
}
function campOn(c){if(FR.silenced(c))return false;const h=state.time%24;return c.hours[0]>c.hours[1]?(h>=c.hours[0]||h<c.hours[1]):(h>=c.hours[0]&&h<c.hours[1]);}
function updateSoundCamps(dt){
  const f=focusPos();const t=performance.now()*.001;
  for(const c of soundCamps){
    if(c.club)continue; // the night clubs run their own show (clubs.js)
    c.on=campOn(c)||DJ.camp()===c;const d=d2(c.pos,f);
    updateLasers(c.lasers,t,c.on&&night>.4&&state.dust<.5&&d<600);
    c.search.visible=c.on&&night>.5&&state.dust<.4;if(c.search.visible){c.search.rotation.z=Math.sin(t*.23+c.rot)*.45;c.search.rotation.x=Math.cos(t*.17+c.rot)*.35;}
    const near=d<150;
    c.dj.g.visible=d<VIEW&&DJ.camp()!==c;if(near)animPerson(c.dj,c.on?'dance':'idle',dt,0);
    for(let i=0;i<c.dancers.length;i++){const p=c.dancers[i];const vis=(c.on||i<3)&&d<VIEW;p.g.visible=vis;if(vis&&near&&(i+frameNo)%2===0)animPerson(p,c.on?'dance':'sit',dt*2,0);}
    if(c.bus&&c.on&&d<45){const h=state.time%24,day=Math.floor((state.time-4)/24);if(h>5.3&&h<6.6&&state.sunriseDay!==day){state.sunriseDay=day;addKarma(20,'sunrise at the bus');toast('The sun breaks over the mountains while the Sunrise Bus plays its last track. Everyone hugs.');}}
  }
}

// ================= dust devils & dust puffs =================
const devils=[];
function buildDevils(){
  for(let k=0;k<3;k++){
    const N=600,pos=new Float32Array(N*3);for(let i=0;i<N;i++){const t=rnd(),a=rnd()*TAU,r=.4+t*t*7+R(-.3,.3);pos[i*3]=Math.cos(a)*r;pos[i*3+1]=t*38;pos[i*3+2]=Math.sin(a)*r;}
    const g=new THREE.Group();let pts=null,fun=null;g.visible=false;scene.add(g);
    if(FIRE)g.add((fun=SKYW.funnel()).mesh); // the numbers above are drawn all the same: the seeded world counts on them
    else{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));g.add(pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xcbb38c,size:1.3,map:glowMap,transparent:true,opacity:.45,depthWrite:false})));}
    devils.push({g,pts,fun,life:0,next:R(20,120),dir:R(0,TAU),hit:0});
  }
}
function updateDevils(dt){
  const h=state.time%24;const f=focusPos();
  for(const d of devils){
    if(d.life<=0){d.g.visible=false;d.next-=dt;if(d.next<=0&&h>10&&h<18&&state.dust<.2){const a=R(0,TAU),r=R(60,160);d.g.position.set(f.x+Math.cos(a)*r,0,f.z+Math.sin(a)*r);if(Math.hypot(d.g.position.x,d.g.position.z)<FENCE_IN-20){d.life=R(30,70);d.dir=R(0,TAU);d.g.visible=true;d.g.scale.setScalar(.1);}d.next=R(40,120);}continue;}
    d.life-=dt;const grow=Math.min(1,d.life/4,(70-d.life)/4+.2);d.g.scale.setScalar(clamp(grow,.1,1));
    d.dir+=R(-.6,.6)*dt;d.g.position.x+=Math.sin(d.dir)*5*dt;d.g.position.z+=Math.cos(d.dir)*5*dt;
    if(d.fun){d.fun.tick(dt,d.g.position.x,d.g.position.z,clamp(grow,.1,1),camera.position);d.g.scale.setScalar(1);}
    if(d.pts)d.pts.rotation.y+=dt*4;d.g.rotation.z=Math.sin(performance.now()*.0013)*.08;
    const dd=d2(d.g.position,f);if(dd<6){d.hit+=dt;if(d.hit>.1&&!d.told){d.told=true;toast('Caught in a dust devil! Spit out the playa and keep moving.');}}else if(d.told&&dd>14){d.told=false;d.hit=0;} // one toast per hit
  }
}
const PUFF_N=500;const puffPos=new Float32Array(PUFF_N*3),puffA=new Float32Array(PUFF_N),puffS=new Float32Array(PUFF_N),puffLife=new Float32Array(PUFF_N),puffVel=new Float32Array(PUFF_N*3);let puffCursor=0,puffGeo,puffMat,puffTimer=0,stepDust=0;
function initPuffs(){if(FIRE)return; // gfx/vfx.js
  puffGeo=new THREE.BufferGeometry();puffGeo.setAttribute('position',new THREE.BufferAttribute(puffPos,3));puffGeo.setAttribute('alpha',new THREE.BufferAttribute(puffA,1));puffGeo.setAttribute('size',new THREE.BufferAttribute(puffS,1));
  puffMat=new THREE.ShaderMaterial({uniforms:{map:{value:glowMap},col:{value:new THREE.Color(0xcdb894)},scale:{value:600}},transparent:true,depthWrite:false,
    vertexShader:'attribute float alpha;attribute float size;uniform float scale;varying float vA;void main(){vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/max(.5,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D map;uniform vec3 col;varying float vA;void main(){float a=texture2D(map,gl_PointCoord).a*vA;if(a<.01)discard;gl_FragColor=vec4(col,a);}'});
  const pts=new THREE.Points(puffGeo,puffMat);pts.frustumCulled=false;scene.add(nap(pts,puffLife));
}
function emitPuff(x,z,size,alpha,back){if(FIRE){const r=Math.random,b=back||0;VFX.puff({x:x+r()*.6-.3,y:size*.2,z:z+r()*.6-.3,vx:r()*1.6-.8+(b?b.x:0),vy:.25+r()*.55+size*.12,vz:r()*1.6-.8+(b?b.z:0),size:size*.95,to:size*(2.5+r()*.9),life:1.05+size*.45+r()*.5,a:Math.min(.8,alpha*1.9)});return;}
  const i=puffCursor;puffCursor=(puffCursor+1)%PUFF_N;puffPos[i*3]=x+R(-.3,.3);puffPos[i*3+1]=.2;puffPos[i*3+2]=z+R(-.3,.3);puffVel[i*3]=R(-.4,.4)+.6;puffVel[i*3+1]=R(.2,.6);puffVel[i*3+2]=R(-.4,.4)+.2;puffLife[i]=1;puffS[i]=size;puffA[i]=alpha;}
function updatePuffs(dt){
  puffTimer-=dt;
  if(puffTimer<=0){puffTimer=Math.max(0,puffTimer+.06); // the rest is carried over, so the rate is the same at every frame rate
    const v=P.vehicle,inn=TENTS.light>.5; // no dust on a floor
    stepDust-=.06;
    if(inn);else if(v&&Math.abs(v.speed)>2){const bx=-Math.sin(v.heading),bz=-Math.cos(v.heading);if(v.kind==='art'){for(const sx of[-1,1]){const px=Math.cos(v.heading)*sx*2.2,pz=-Math.sin(v.heading)*sx*2.2;emitPuff(v.pos.x+bx*4+px,v.pos.z+bz*4+pz,1.4+Math.abs(v.speed)*.08,.32);}}else emitPuff(v.pos.x+bx*.6,v.pos.z+bz*.6,.6+Math.abs(v.speed)*.04,FIRE?.4:.28);}
    else if(!v&&P.onGround&&Math.hypot(P.vel.x,P.vel.z)>5.5)emitPuff(P.pos.x,P.pos.z,.55,.22);
    else if(FIRE&&!v&&P.onGround&&P.pos.y<.3&&Math.hypot(P.vel.x,P.vel.z)>1.5&&stepDust<=0){stepDust=.36;emitPuff(P.pos.x,P.pos.z,.34,.20);} // a small puff at every step
    for(const c of artCars)if(!c.driven&&c.speed>2&&d2(c.pos,focusPos())<80){const bx=-Math.sin(c.heading),bz=-Math.cos(c.heading);emitPuff(c.pos.x+bx*4,c.pos.z+bz*4,1.3,.22);}
    if(ranger.active&&ranger.speed>3){const bx=-Math.sin(ranger.heading),bz=-Math.cos(ranger.heading);emitPuff(ranger.pos.x+bx*2.5,ranger.pos.z+bz*2.5,1.6,.35);}
  }
  if(FIRE)return;
  for(let i=0;i<PUFF_N;i++){if(puffLife[i]<=0){puffA[i]=0;continue;}puffLife[i]-=dt*.7;const l=Math.max(0,puffLife[i]);puffPos[i*3]+=puffVel[i*3]*dt;puffPos[i*3+1]+=puffVel[i*3+1]*dt;puffPos[i*3+2]+=puffVel[i*3+2]*dt;puffS[i]+=dt*1.6;puffA[i]*=l>0?Math.pow(.25,dt):0;}
  puffGeo.attributes.position.needsUpdate=true;puffGeo.attributes.alpha.needsUpdate=true;puffGeo.attributes.size.needsUpdate=true;
  puffMat.uniforms.col.value.setRGB(lerp(.1,.62,1-night),lerp(.09,.53,1-night),lerp(.09,.4,1-night));
  puffMat.uniforms.scale.value=renderer.domElement.height*.5/Math.tan(camera.fov*Math.PI/360);
}

// ================= touch controls =================
const touch={on:false,jx:0,jy:0,run:false,jump:false};
const isTouch=(('ontouchstart' in window)||navigator.maxTouchPoints>0)&&window.matchMedia&&window.matchMedia('(pointer: coarse)').matches;
if(isTouch){let hadSettings=false;try{hadSettings=!!localStorage.getItem(SETTINGS_KEY);}catch(_){}if(!hadSettings)settings.gfx='low';$('.fine').firstChild.nodeValue='Touch controls are on. Turn your phone sideways. ';}
function setupTouch(){
  if(touch.on)return;touch.on=true;document.body.classList.add('touch');$('#touchUI').hidden=false;
  const joy=$('#joy'),knob=$('#joyKnob');let jid=null,cx=0,cy=0;const R0=50;
  const move=t=>{let dx=t.clientX-cx,dy=t.clientY-cy;const l=Math.hypot(dx,dy);if(l>R0){dx*=R0/l;dy*=R0/l;}touch.jx=dx/R0;touch.jy=dy/R0;knob.style.transform=`translate(${dx}px,${dy}px)`;};
  joy.addEventListener('touchstart',e=>{e.preventDefault();const t=e.changedTouches[0];jid=t.identifier;const r=joy.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2;move(t);},{passive:false});
  joy.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(t.identifier===jid)move(t);},{passive:false});
  const end=e=>{for(const t of e.changedTouches)if(t.identifier===jid){jid=null;touch.jx=touch.jy=0;knob.style.transform='';}};
  joy.addEventListener('touchend',end);joy.addEventListener('touchcancel',end);
  let lid=null,lx=0,ly=0;
  canvas.addEventListener('touchstart',e=>{const t=e.changedTouches[0];if(lid===null){lid=t.identifier;lx=t.clientX;ly=t.clientY;}},{passive:true});
  canvas.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(t.identifier===lid){if(P.ride&&P.ride.drop&&drop.active){const D=drop.active;D.stickX=clamp((D.stickX||0)+(t.clientX-lx)*.012*settings.sens,-1,1);D.stickY=clamp((D.stickY||0)+(t.clientY-ly)*.012*settings.sens*(settings.invert?-1:1),-1,1);lx=t.clientX;ly=t.clientY;continue;}camYaw-=(t.clientX-lx)*.007*settings.sens*(scoped()?aimMul():1);camPitch=clamp(camPitch+(t.clientY-ly)*.005*settings.sens*(scoped()?aimMul():1)*(settings.invert?-1:1),pitchMin(),1.25);lx=t.clientX;ly=t.clientY;lastLook=performance.now();}},{passive:false});
  const lend=e=>{for(const t of e.changedTouches)if(t.identifier===lid)lid=null;};canvas.addEventListener('touchend',lend);canvas.addEventListener('touchcancel',lend);
  for(const b of document.querySelectorAll('#touchUI [data-k]')){
    b.addEventListener('touchstart',e=>{e.preventDefault();const k=b.dataset.k;if(k==='Run'){touch.run=!touch.run;b.classList.toggle('on',touch.run);return;}if(k==='Space'){touch.jump=true;if(P.struggle)struggleTap();return;}if(k==='Fire'){mouse.l=true;W.trigger=true;return;}if(k==='Aim'){mouse.r=!mouse.r;b.classList.toggle('on',mouse.r);return;}if(k==='Swap'){cycleWeapon(1);return;}handleKey(k);},{passive:false});
    if(b.dataset.k==='Fire'){const up=()=>{mouse.l=false;};b.addEventListener('touchend',up);b.addEventListener('touchcancel',up);}
    b.addEventListener('click',()=>{const k=b.dataset.k;if(k!=='Run'&&k!=='Space'&&k!=='Fire'&&k!=='Aim'&&k!=='Swap')handleKey(k);});
  }
  if(window.innerHeight>window.innerWidth)setTimeout(()=>toast('Turn your phone sideways for the best view.'),1500);
}
function updateTouchUI(){if(!touch.on)return;for(const b of document.querySelectorAll('#touchUI .gun'))b.hidden=!armed();const art=!!(P.vehicle&&P.vehicle.kind==='art');for(const b of document.querySelectorAll('#touchUI .art'))b.hidden=!art;$('#tRun').hidden=art;}

// ================= burner chatter =================
const LINES=['Happy burn!','Welcome home!','Nice wings!','Want a hug?','Hydrate!','Love your hat!','Seen my camp?','Dust is love','Free pickles at 4:30!','Best week ever','Is it Tuesday?','Phoenix! Woo!','Sunscreen?','Ride safe!','Radical inclusion!','Got a light?'];
const bubbles=[];let chatTimer=4;
function makeBubble(text){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.font='700 44px Rubik, system-ui, sans-serif';const w=Math.min(500,g.measureText(text).width+48);g.fillStyle='rgba(20,15,11,.82)';const x=(512-w)/2;g.beginPath();g.roundRect?g.roundRect(x,14,w,84,24):g.rect(x,14,w,84);g.fill();g.beginPath();g.moveTo(246,96);g.lineTo(266,96);g.lineTo(256,118);g.fill();g.fillStyle='#eadcc0';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,58);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true}));sp.scale.set(3.2,.8,1);sp.position.y=2.9;return sp;}
function updateChatter(dt){
  chatTimer-=dt;
  for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.life-=dt;b.sp.material.opacity=Math.min(1,b.life*2);if(b.life<=0){b.sp.parent&&b.sp.parent.remove(b.sp);if(b.holder)scene.remove(b.holder);b.sp.material.map.dispose();b.sp.material.dispose();bubbles.splice(i,1);}}
  if(chatTimer>0||P.vehicle&&P.vehicle.kind==='art')return;chatTimer=R(3.5,7);
  const f=focusPos();const cands=npcs.filter(n=>n.p.g.visible&&!n.wants&&d2(n.pos,f)<9&&d2(n.pos,f)>1.5&&!bubbles.some(b=>b.n===n));
  if(!cands.length)return;const n=pick(cands);const sp=makeBubble(state.outfit!=='phoenix'&&rnd()<.3?'Love the outfit!':pick(LINES));n.p.g.add(sp);bubbles.push({sp,n,life:2.8});
}

// ================= obstacle grid (fast collision) =================
const OG=new Map(),OGS=10;let ogReady=false;
const ogKey=(ix,iz)=>(ix+500)*1000+(iz+500);
function ogAdd(o){const m=o.r+5;const x0=Math.floor((o.x-m)/OGS),x1=Math.floor((o.x+m)/OGS),z0=Math.floor((o.z-m)/OGS),z1=Math.floor((o.z+m)/OGS);
  for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){const k=ogKey(ix,iz);let l=OG.get(k);if(!l){l=[];OG.set(k,l);}l.push(o);}}
function buildObstacleGrid(){
  OG.clear();
  for(const o of obstacles)ogAdd(o);for(const o of BUMPS)ogAdd(o);
  ogReady=true;BC.resetCells();
}
function obstaclesNear(x,z){const ix=Math.floor(x/OGS),iz=Math.floor(z/OGS),k=ogKey(ix,iz),l=OG.get(k)||EMPTY;return BC.outside(x,z)?BC.cell(ix,iz,k,l):l;}
const EMPTY=[];

// ================= ramps & ground height =================
const ramps=[];
function addRamp(x,z,rot,len,h,w,parent){
  const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(len,0);sh.lineTo(len,h);for(let i=12;i>=0;i--){const u=i/12*len;sh.lineTo(u,h*Math.pow(u/len,1.25));}
  const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:false,curveSegments:2});geo.rotateY(-Math.PI/2);geo.translate(w/2,0,0);
  const g=new THREE.Group(),lip=pick([0xff4fa8,0x46f1ff,0xffd23f,0xb4ff39]),own=kit('ramp',{len,h,w,c:lip});if(own)g.add(...own);else{g.add(new THREE.Mesh(geo,mat(0xc49a63,{roughness:.75})));
  g.add(M(G.box,neon(lip,.9),w,.08,.08,0,h+.02,len-.04));
  for(const sx of[-1,1])g.add(M(G.box,mat(0x7a5532),.12,h*.98,.12,sx*(w/2-.06),h/2,len-.06));
  }
  place({g,obs:[]},x,z,rot,parent);
  ramps.push({x,z,rot,len,h,w,s:Math.sin(rot),c:Math.cos(rot),cx:x+Math.sin(rot)*len/2,cz:z+Math.cos(rot)*len/2,rad:Math.hypot(len/2,w/2)+.5});
  // art cars, rangers and the crowd treat ramps as solid
  for(let u=len*.25;u<len;u+=Math.max(1.2,len/6))obstacles.push({x:x+Math.sin(rot)*u,z:z+Math.cos(rot)*u,r:w/2*.9,ramp:true});
}
function groundHeight(x,z){
  let best=Math.max(CLUBS.roof(x,z),SHOPS.roof(x,z),BC.ground(x,z),MN.ground(x,z));
  if(best<=0){const l=LK.ground(x,z);if(l!==0)best=l;} // Oasis Lake: the beach, the lake bed, the dock (lake.js)
  {const d=Math.max(Math.abs(x),Math.abs(z));if(d<12.05)best=d<=7.4?10:10*(12.05-d)/4.65;}
  for(let i=0;i<ramps.length;i++){const r=ramps[i];const dx=x-r.cx,dz=z-r.cz;if(dx*dx+dz*dz>r.rad*r.rad)continue;
    const ex=x-r.x,ez=z-r.z;const u=ex*r.s+ez*r.c,v=ex*r.c-ez*r.s;
    if(u>=0&&u<=r.len&&Math.abs(v)<=r.w/2){const h=r.h*Math.pow(u/r.len,1.25);if(h>best)best=h;}}
  return best;
}
// what a flying car can bump into or land on: roofs of every kind, ramps and the Man's base
function carFloor(x,z){let h=groundHeight(x,z);for(const r of gridAt(ROOFS,x,z))h=Math.max(h,roofHeight(r,x,z));const T=tentAt(x,z,0);if(T){const q=tentLocal(T,x,z);h=Math.max(h,T.roofAt?T.roofAt(q.x,q.z):T.peak||0);}return h;}
function buildRamps(){
  // Gravity Optional bike park on the inner playa at 4:30
  const park=clockPos(4.5,170);const face=Math.atan2(-park.x,-park.z);
  const at=(fx,fz)=>({x:park.x+Math.sin(face)*fz+Math.cos(face)*fx,z:park.z+Math.cos(face)*fz-Math.sin(face)*fx});
  let p=at(0,-30);addRamp(p.x,p.z,face,16,5.5,5);
  p=at(0,14);addRamp(p.x,p.z,face+Math.PI,12,3.2,5);
  for(const [fx,fz,r] of [[-18,-8,.5],[18,-8,-.5],[-14,24,2.6],[14,24,-2.6]]){p=at(fx,fz);addRamp(p.x,p.z,face+r,5,1.4,2.8);}
  for(const [fx,fz,r] of [[-26,8,1.57],[26,8,-1.57]]){p=at(fx,fz);addRamp(p.x,p.z,face+r,8,2.6,3.6);}
  parkPos.copy(park);
  for(let k=0;k<4;k++){const a=k*Math.PI/2;addRamp(Math.sin(a)*27.6,Math.cos(a)*27.6,a+Math.PI,20.3,10,5.5);}
  for(const pt of portals){const side=rnd()<.5?1:-1;const rx=pt.x-pt.s*side*16,rz=pt.z-pt.c*side*16;addRamp(rx,rz,pt.rot+(side<0?Math.PI:0),6,2.2,3.2);}
  // kickers scattered across the open playa and the Esplanade
  // keep-outs: the stadium, DJ Stadenco's bus spot and the launch pads (REVIEW 42). A kicker that lands in one moves along its
  // ring with Math.random, so the seeded draws (and so the rest of the world) stay exactly the same.
  const bus=stadWorld(SB.PARK_LOCAL[0],SB.PARK_LOCAL[1]),pads0=padSpots();
  const bad=q=>d2(q,park)<55||Math.hypot(q.x,q.z)<30||d2(q,TEMPLE)<35||artSpots.some(a=>d2(a,q)<14)||soundCamps.some(c=>d2(c.pos,q)<35);
  const road=q=>{const k=Math.max(0,Math.min(1,(q.x*bus.x+q.z*bus.z)/(bus.x*bus.x+bus.z*bus.z||1)));return Math.hypot(q.x-bus.x*k,q.z-bus.z*k)<12;}; // the bus's straight road to the Man
  const keep=q=>inStadium(q,10)||d2(q,bus)<25||road(q)||pads0.some(p=>d2(p,q)<25);
  let n=0,tries=0;
  while(n<30&&tries<400){tries++;const esp=rnd()<.35;let h=esp?R(2.2,9.8):R(0,12);const r=esp?R(244,252):R(50,235);const q=clockPos(h,r);
    if(bad(q))continue;
    const side=esp?(rnd()<.5?1:-1):1;let rot=esp?(-h/12*TAU+Math.PI/2*side):R(0,TAU);const big=rnd()<.3;
    for(let t=0;t<60&&keep(q);t++){h=esp?2.2+Math.random()*7.6:Math.random()*12;const q2=clockPos(h,r);if(bad(q2))continue;q.copy(q2);if(esp)rot=-h/12*TAU+Math.PI/2*side;}
    if(!keep(q))addRamp(q.x,q.z,rot,big?7:4.5,big?2.4:1.2,big?3.4:2.6);n++;}
}
const parkPos=new THREE.Vector3();

// ================= stunts =================
const wrapA=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;
let stuntTimer=0;
function stuntText(big,small){const el=$('#stunt');$('#stuntBig').textContent=big;$('#stuntSmall').textContent=small;el.classList.add('on');clearTimeout(stuntTimer);stuntTimer=setTimeout(()=>el.classList.remove('on'),2200);}
function bikePhysics(v,dt,thr,steer,boost,jump){
  if(v.air===undefined){v.air=false;v.vy=0;v.pitch=0;v.flip=0;v.spin=0;v.moveDir=v.heading;v.airT=0;v.lastSlope=0;v.crashed=0;v.g.rotation.order='YXZ';}
  if(v.crashed>0){v.crashed-=dt;v.speed*=Math.pow(.05,dt);v.pos.x+=Math.sin(v.moveDir)*v.speed*dt;v.pos.z+=Math.cos(v.moveDir)*v.speed*dt;collide(v.pos,.6);
    if(v.crashed<=0){v.g.rotation.z=0;v.pitch=0;}return;}
  const max=boost?v.boostMax:v.max;
  if(!v.air){
    if(thr>0)v.speed=v.speed<max?Math.min(max,v.speed+v.acc*(boost?1.6:1)*dt*thr):lerp(v.speed,max,dt*1.5);
    else if(thr<0)v.speed=Math.max(-v.max*.4,v.speed+v.acc*1.6*dt*thr);
    else v.speed*=Math.pow(.45,dt);
    v.heading+=steer*v.turn*dt*clamp(v.speed/3,-1,1);v.moveDir=v.heading;
    if(jump&&Math.abs(v.speed)>1){v.air=true;v.vy=5.2+Math.max(0,v.lastSlope)*v.speed;v.airT=0;v.flip=0;v.spin=0;v.flipArm=v.spinArm=false;sfx.hop();}
  }else{
    if(Math.abs(thr)<.2)v.flipArm=true;if(Math.abs(steer)<.2)v.spinArm=true;
    if(v.spinArm){v.spin+=steer*5.2*dt;v.heading+=steer*5.2*dt;}if(v.flipArm)v.flip+=thr*6.2*dt;v.airT+=dt;
  }
  const ox=v.pos.x,oz=v.pos.z;
  v.pos.x+=Math.sin(v.moveDir)*v.speed*dt;v.pos.z+=Math.cos(v.moveDir)*v.speed*dt;
  let gh=groundHeight(v.pos.x,v.pos.z);
  if(!v.air&&gh-v.pos.y>.6){v.pos.x=ox;v.pos.z=oz;v.speed*=-.25;gh=groundHeight(ox,oz);sfx.thud();}
  const hit=collide(v.pos,v.r*.8,true);if(hit){v.speed*=.5;if(hit==='fence')fenceMsg();}
  if(!v.air){
    const bx=v.pos.x-Math.sin(v.moveDir)*.7,bz=v.pos.z-Math.cos(v.moveDir)*.7;const slope=(gh-groundHeight(bx,bz))/.7;
    if(gh<v.pos.y-.15&&v.speed>3){v.air=true;v.vy=Math.max(0,v.lastSlope)*v.speed*1.05+.8;v.airT=0;v.flip=0;v.spin=0;v.flipArm=v.spinArm=false;}
    else{v.pos.y=gh;v.lastSlope=lerp(v.lastSlope,slope,Math.min(1,dt*20));v.pitch=lerp(v.pitch,Math.atan(slope),Math.min(1,dt*14));}
  }
  if(v.air){
    v.vy-=15*dt;v.pos.y+=v.vy*dt;v.pitch=lerp(v.pitch,Math.atan2(v.vy,Math.max(4,v.speed))*.6,dt*3);
    if(v.pos.y<=gh&&v.vy<0)landBike(v,gh);
  }
  if(v.air)for(const pt of portals){const ex=v.pos.x-pt.x,ez=v.pos.z-pt.z;if(ex*ex+ez*ez>400)continue;const nz=ex*pt.s+ez*pt.c,lx=ex*pt.c-ez*pt.s;const side=nz>0;if(pt.side!==undefined&&pt.side!==side&&Math.hypot(lx,v.pos.y+.8-7.6)<6.4&&v.pos.y>1.6){v.portal=true;}pt.side=side;}
  v.g.rotation.x=-v.pitch+v.flip;v.g.rotation.y=v.heading;
  if(!v.air)v.g.rotation.z=lerp(v.g.rotation.z,-steer*clamp(v.speed/10,0,1)*.25,dt*6);
}
function landBike(v,gh){
  v.pos.y=gh;v.air=false;v.vy=0;const fsign=Math.sign(v.flip);
  const fl=Math.abs(wrapA(v.flip)),sp=Math.abs(wrapA(v.heading-v.moveDir));
  const flips=Math.round(Math.abs(v.flip)/TAU),halfSpins=Math.round(Math.abs(v.spin)/Math.PI);
  if(fl>.8||(sp>1.1&&sp<2.2)){crashBike(v);return;}
  if(sp>=2.2){v.heading=wrapA(v.heading);v.moveDir=v.heading;v.speed*=.6;}else{v.heading=v.moveDir+wrapA(v.heading-v.moveDir)*.3;}
  v.flip=0;v.spin=0;v.pitch=0;
  const names=[];if(v.portal){names.push('Portal jump');}if(v.lipBounce){names.push('Lip launch');v.lipBounce=false;}
  if(flips)names.push((flips>1?flips+'x ':'')+(fsign>0?'Frontflip':'Backflip'));
  if(halfSpins>=2)names.push(halfSpins*180+'');else if(halfSpins===1)names.push('180');
  const air=v.airT;
  const pts=Math.round(air*3)+flips*12+Math.floor(halfSpins/2)*6+(halfSpins%2)*2+(v.portal?15:0);v.portal=false;
  if(air>.9||names.length){
    const title=names.length?names.join(' + '):air>1.6?'Huge air':'Big air';
    stuntText(flips>=2||halfSpins>=4?'Insane stunt bonus':'Stunt bonus',`${title} · ${air.toFixed(1)}s in the air`);
    addKarma(Math.max(2,pts),'stunt');state.stats.stunts=(state.stats.stunts||0)+1;
    for(let i=0;i<crowdN;i++){const dx=cX[i]-v.pos.x,dz=cZ[i]-v.pos.z;if(dx*dx+dz*dz<400)crowdCheer(i,3);}
    sfx.chime();
  }else sfx.thud();
  for(let i=0;i<10;i++)emitPuff(v.pos.x+R(-1,1),v.pos.z+R(-1,1),1,.35);
}
function crashBike(v){
  v.portal=false;v.crashed=2.4;v.flip=0;v.spin=0;v.pitch=0;v.g.rotation.x=0;v.g.rotation.z=1.45;v.speed*=.35;v.moveDir=v.heading;
  oneShot(player,'Lie_Idle',2.3);sfx.crash();
  toast(pick(['Wipeout! The playa is soft. Mostly.','Faceplant. A passerby gives it a 7 out of 10.','Crash! Your goggles survived. Your dignity did not.','Bailed! Somebody yells "Do it again!"']));
  for(let i=0;i<14;i++)emitPuff(v.pos.x+R(-1.5,1.5),v.pos.z+R(-1.5,1.5),1.4,.4);
}

// ================= instanced crowd =================
const CROWD_MAX=1500;let crowdN=0,crowdMesh=null,crowdUni=null;
const cFan=new Uint8Array(CROWD_MAX); // 1 = pulled to Phoenix's DJ set
const cX=new Float32Array(CROWD_MAX),cZ=new Float32Array(CROWD_MAX),cH=new Float32Array(CROWD_MAX),cTX=new Float32Array(CROWD_MAX),cTZ=new Float32Array(CROWD_MAX),cSp=new Float32Array(CROWD_MAX),cWait=new Float32Array(CROWD_MAX),cMode=new Uint8Array(CROWD_MAX),cKind=new Uint8Array(CROWD_MAX),cCheer=new Float32Array(CROWD_MAX),cFived=new Uint8Array(CROWD_MAX),cScale=new Float32Array(CROWD_MAX);
let cAnim=null;
function crowdGeometry(headT,hatT){
  if(!OLD_PEOPLE&&PEOPLE.crowdGeometry){const g=PEOPLE.crowdGeometry(headT,hatT);if(g)return g;}   // seam: same attributes (position, normal, pp, muv)
  const HEADP=[5,10,11,12,13],HATP=[6,7,8,9,14,15,16,-1];const keepHead=HEADP[headT],keepHat=headT===0?HATP[hatT]:-99,keepMask=headT===0;
  const parts=[];const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),sc=new THREE.Vector3();
  const add=(geo,part,pcol,px,py,pz,rx,ry,rz,sx,sy,sz)=>{e.set(rx||0,ry||0,rz||0);q.setFromEuler(e);m4.compose(v.set(px,py,pz),q,sc.set(sx||1,sy||1,sz||1));if(part===17){if(!keepMask)return;}else if(((part===5||(part>=10&&part<=13))&&part!==keepHead)||(((part>=6&&part<=9)||part>=14)&&part!==keepHat))return;const g=geo.clone();g.applyMatrix4(m4);parts.push({g,part,pcol});};
  const sph=new THREE.SphereGeometry(1,9,7),cyl=new THREE.CylinderGeometry(1,1,1,10),box=new THREE.BoxGeometry(1,1,1),cone=new THREE.ConeGeometry(1,1,8),tor=new THREE.TorusGeometry(1,.12,4,14);
  // body
  add(cyl,0,1,0,.93,0,0,0,0,.27,.52,.24);add(cyl,0,3,0,.64,0,0,0,0,.25,.16,.22);add(tor,0,4,0,.72,0,Math.PI/2,0,0,.27,.27,.27);
  for(const s of[-1,1]){const lp=s<0?1:2;add(box,lp,2,s*.11,.34,0,0,0,0,.13,.56,.15);add(box,lp,3,s*.11,.04,.03,0,0,0,.15,.08,.22);
    const ap=s<0?3:4;add(box,ap,1,s*.34,.95,0,0,0,0,.1,.46,.1);add(sph,ap,0,s*.34,.69,0,0,0,0,.07,.07,.07);}
  // head variants: 5 normal, 10 lantern, 11 sundial, 12 fish, 13 teapot
  add(sph,5,0,0,1.47,0,0,0,0,.3,.3,.3);for(const s of[-1,1])add(sph,5,3,s*.1,1.5,.27,0,0,0,.045,.045,.03);add(box,5,3,0,1.52,.24,0,0,0,.42,.08,.1);
  add(sph,10,8,0,1.52,0,0,0,0,.34,.36,.34);add(cyl,10,3,0,1.87,0,0,0,0,.15,.06,.15);add(cyl,10,3,0,1.19,0,0,0,0,.13,.05,.13);for(const s of[-1,1])add(sph,10,3,s*.12,1.56,.31,0,0,0,.035,.05,.03);
  add(cyl,11,7,0,1.52,0,Math.PI/2,0,0,.4,.1,.4);add(cyl,11,8,0,1.52,.02,Math.PI/2,0,0,.34,.11,.34);add(cone,11,7,0,1.52,.16,Math.PI/2,0,0,.05,.18,.05);for(let i=0;i<8;i++){const a=i/8*TAU;add(cone,11,8,Math.sin(a)*.45,1.52+Math.cos(a)*.45,0,0,0,-a,.08,.16,.05);}
  add(sph,12,10,0,1.5,.05,0,0,0,.28,.32,.48);add(cone,12,10,0,1.62,-.42,-.6,0,0,.18,.3,.06);for(const s of[-1,1])add(sph,12,5,s*.2,1.56,.22,0,0,0,.08,.08,.08);
  add(sph,13,9,0,1.48,0,0,0,0,.36,.32,.36);add(cone,13,9,.44,1.56,0,0,0,-.75,.09,.34,.09);add(tor,13,9,-.4,1.5,0,0,0,0,.14,.17,.14);add(sph,13,8,0,1.84,0,0,0,0,.07,.07,.07);for(const s of[-1,1])add(sph,13,3,s*.12,1.54,.33,0,0,0,.035,.05,.03);
  // hats (only with the normal head): 6 wizard, 7 cowboy, 8 fur, 9 top hat, 14 horns, 15 walrus moustache, 16 flower crown
  add(cone,6,2,0,1.95,0,0,0,0,.3,.62,.3);add(cyl,6,2,0,1.68,0,0,0,0,.42,.03,.42);
  add(cyl,7,2,0,1.7,0,0,0,0,.46,.03,.46);add(cyl,7,2,0,1.82,0,0,0,0,.2,.22,.24);
  add(sph,8,2,0,1.72,0,0,0,0,.36,.28,.36);
  add(cyl,9,3,0,1.92,0,0,0,0,.2,.42,.2);add(cyl,9,3,0,1.72,0,0,0,0,.32,.03,.32);
  for(const s of[-1,1])add(cone,14,8,s*.2,1.78,0,0,0,-s*.6,.06,.34,.06);
  for(const s of[-1,1]){add(sph,15,3,s*.09,1.41,.3,0,0,-s*.35,.11,.055,.05);add(sph,15,3,s*.19,1.37,.27,0,0,-s*.8,.07,.04,.04);}
  for(let i=0;i<7;i++){const a=i/7*TAU;add(sph,16,4,Math.cos(a)*.27,1.7,Math.sin(a)*.27,0,0,0,.07,.07,.07);}
  add(new THREE.PlaneGeometry(.64,.7,6,6),17,1,0,1.47,.33,0,0,0,1,1,1);
  // merge
  let nv=0,ni=0;for(const p of parts){nv+=p.g.attributes.position.count;ni+=p.g.index?p.g.index.count:p.g.attributes.position.count;}
  const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),part=new Float32Array(nv),pcol=new Float32Array(nv),muv=new Float32Array(nv*2),idx=new Uint32Array(ni);let vo=0,io=0;
  for(const p of parts){const g=p.g,pa=g.attributes.position,na=g.attributes.normal;
    for(let i=0;i<pa.count;i++){let x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i);
      if(p.part===11&&y<1.5){const d=1.5-y;z+=d*.12;} // the sundial nods forward: it is asleep
      if(p.part===17){z-=x*x*1.1;const ua=g.attributes.uv;muv[(vo+i)*2]=ua.getX(i);muv[(vo+i)*2+1]=ua.getY(i);}
      pos[(vo+i)*3]=x;pos[(vo+i)*3+1]=y;pos[(vo+i)*3+2]=z;nor[(vo+i)*3]=na.getX(i);nor[(vo+i)*3+1]=na.getY(i);nor[(vo+i)*3+2]=na.getZ(i);part[vo+i]=p.part;pcol[vo+i]=p.pcol;}
    if(g.index)for(let j=0;j<g.index.count;j++)idx[io++]=g.index.getX(j)+vo;else for(let j=0;j<pa.count;j++)idx[io++]=j+vo;
    vo+=pa.count;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  const ppA=new Float32Array(nv*2);for(let i=0;i<nv;i++){ppA[i*2]=part[i];ppA[i*2+1]=pcol[i];}geo.setAttribute('pp',new THREE.BufferAttribute(ppA,2));geo.setAttribute('muv',new THREE.BufferAttribute(muv,2));geo.setIndex(new THREE.BufferAttribute(idx,1));
  return geo;
}
const CROWD_VS_DECL=`attribute vec2 pp;attribute vec2 muv;attribute vec2 aMP;attribute vec4 aAnim;attribute vec2 aType;attribute vec3 aSkin;attribute vec3 aBody;attribute vec3 aAccent;attribute vec3 aGlow;uniform float uTime;`;
const CROWD_PAT=`
vec3 crowdPat(vec3 base,vec3 acc,vec3 o,float id){
  if(id<1.5){float a=atan(o.x,o.z);float s=sin(a*3.+o.y*22.+sin(o.y*9.+a*2.)*2.5);return s>.35?vec3(.95,.72,.08):s>-.3?vec3(.04,.12,.5):vec3(.25,.45,.8);}
  if(id<2.5){vec3 q=floor(o*vec3(22.,26.,22.));float h=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);return h<.25?vec3(.62,.48,.75):h<.5?vec3(.45,.65,.45):h<.75?vec3(.92,.55,.6):vec3(.48,.66,.88);}
  if(id<3.5){float a=atan(o.x,o.z)*1.6;float v=o.y*7.;float d=mod(floor(a+v)+floor(a-v),2.);return d>.5?base:acc;}
  return fract(o.y*13.)<.5?vec3(.02,.04,.18):vec3(.88);
}`;
const CROWD_VS_BODY=`
  float part=pp.x;float pcol=pp.y;float aMask=aMP.x;float aPat=aMP.y;
  vec3 p=position;float ph=uTime*aAnim.z+aAnim.x;float s=sin(ph);float md=aAnim.y;
  float headPart=aType.y<.5?5.:aType.y<1.5?10.:aType.y<2.5?11.:aType.y<3.5?12.:13.;
  float hatPart=aType.x<.5?6.:aType.x<1.5?7.:aType.x<2.5?8.:aType.x<3.5?9.:aType.x<4.5?14.:aType.x<5.5?15.:aType.x<6.5?16.:-1.;
  bool isHead=part>4.5&&part<5.5||(part>9.5&&part<13.5);bool isHat=(part>5.5&&part<9.5)||part>13.5;
  if((isHead&&abs(part-headPart)>.1)||(isHat&&part<16.5&&(abs(part-hatPart)>.1||aType.y>.5))||(part>16.5&&aMask<0.))p=vec3(0.,-20.,0.);
  else{
    if(part>.5&&part<2.5){float sd=part<1.5?1.:-1.;float a=md<.5?s*.65*sd:md<1.5?s*.25*sd:md>2.5?-1.45:0.;vec3 q=p-vec3(0.,.62,0.);p=vec3(q.x,q.y*cos(a)-q.z*sin(a),q.y*sin(a)+q.z*cos(a))+vec3(0.,.62,0.);}
    if(part>2.5&&part<4.5){float sd=part<3.5?-1.:1.;vec3 pv=vec3(sd*.34,1.18,0.);vec3 q=p-pv;
      if(md>.5&&md<1.5){float a=sd*(2.35+.4*sin(ph*2.));q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);}
      else{float a=md<.5?-s*.55*sd:md>2.5?-.6:sin(ph*.5)*.05;q=vec3(q.x,q.y*cos(a)-q.z*sin(a),q.y*sin(a)+q.z*cos(a));}
      p=q+pv;}
    p.y+=md<.5?abs(cos(ph))*.05:md<1.5?abs(s)*.13:md>2.5?-.42:0.;
  }
  vec3 transformed=p;`;
function patchCrowdShader(shader,isDepth){
  fxUniforms(shader);
  shader.uniforms.uTime=crowdUni.uTime;shader.uniforms.uGlow=crowdUni.uGlow;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+CROWD_VS_DECL+(isDepth?'':'varying vec3 vCC;varying float vGA;varying vec2 vMUv;varying float vMI;varying float vIsM;varying vec3 vObj;varying float vPat;varying float vBody;varying vec3 vAcc;'))
    .replace('#include <begin_vertex>',CROWD_VS_BODY+(isDepth?'':`
  vCC=pcol<.5?aSkin:pcol<1.5?aBody:pcol<2.5?aAccent:pcol<3.5?vec3(.03):pcol<4.5?aGlow:pcol<5.5?vec3(.85):pcol<6.5?vec3(.05,.2,.75):pcol<7.5?vec3(.75,.48,.08):pcol<8.5?vec3(.86,.8,.62):pcol<9.5?vec3(.7,.05,.02):vec3(.45,.55,.65);
  vGA=pcol>3.5&&pcol<4.5?1.:0.;vMUv=muv;vMI=aMask;vIsM=part>16.5?1.:0.;vObj=position;vPat=aPat;vBody=(pcol>.5&&pcol<1.5&&part<16.5)?1.:0.;vAcc=aAccent;`));
  if(!isDepth)shader.uniforms.uMaskAtlas={value:maskAtlas};
  if(!isDepth)shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCC;varying float vGA;uniform float uGlow;uniform sampler2D uMaskAtlas;varying vec2 vMUv;varying float vMI;varying float vIsM;varying vec3 vObj;varying float vPat;varying float vBody;varying vec3 vAcc;'+CROWD_PAT)
    .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( vCC, opacity );float maskGlow=0.;if(vIsM>.5){vec4 mk=texture2D(uMaskAtlas,vec2((vMUv.x+mod(vMI,4.))/4.,(vMUv.y+(1.-floor(vMI/4.)))/2.));if(mk.a<.5)discard;diffuseColor.rgb=mk.rgb;maskGlow=step(.9,min(mk.r,min(mk.g,mk.b)));}else if(vBody>.5&&vPat>.5){diffuseColor.rgb=crowdPat(vCC,vAcc,vObj,vPat);}')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vCC*vGA*uGlow+diffuseColor.rgb*maskGlow*uGlow*.35;');
}
const SKIN_LIN=[0xffe0c8,0xf0c8a8,0xd9a982,0xb07a52,0x8a5a3a,0x6a432b].map(c=>new THREE.Color(c));
const COST_LIN=[0xff4fa8,0x46f1ff,0xffd23f,0x8a5cff,0xff6b35,0x2ee59d,0xf2efe8,0x2a2a30,0xd7263d,0xc0c4c8,0x9b5de5,0xf4a261,0x6b4f3a,0xffffff,0x1d58b8,0xe8c890].map(c=>new THREE.Color(c));
const GLOW_LIN=NEONS.map(c=>new THREE.Color(c));
const crowdMeshes=[];const cMesh=new Uint8Array(CROWD_MAX),cLocal=new Uint16Array(CROWD_MAX);
function buildCrowd(){
  crowdUni={uTime:{value:0},uGlow:{value:1}};
  const combos=[];for(let i=0;i<CROWD_MAX;i++){const r=rnd();const head=r<.07?1:r<.13?2:r<.17?3:r<.21?4:0;const hat=head?7:Math.min(7,Math.floor(rnd()*8.6));const key=head*10+hat;let c=combos.find(x=>x.key===key);if(!c){c={key,head,hat,members:[]};combos.push(c);}c.members.push(i);}
  // gfx/crowd.js draws the crowd as the main characters' figures. Every draw below stays, in the same order, for the old crowd and the new: the city hangs on it
  const NEW=OLD_PEOPLE&&!LOOKS.OLD&&CROWD.ready(),folk=[];
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.72});m.onBeforeCompile=sh=>patchCrowdShader(sh,false);
  const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dm.onBeforeCompile=sh=>patchCrowdShader(sh,true);
  const ia=(arr,n)=>new THREE.InstancedBufferAttribute(arr,n);
  combos.forEach((c,mi)=>{
    const n=c.members.length;const geo=NEW?null:crowdGeometry(c.head,c.hat);
    const aMP=new Float32Array(n*2);const aAnim=new Float32Array(n*4),aType=new Float32Array(n*2),aSkin=new Float32Array(n*3),aBody=new Float32Array(n*3),aAcc=new Float32Array(n*3),aGlow=new Float32Array(n*3);
    c.members.forEach((i,li)=>{aType[li*2]=c.hat;aType[li*2+1]=c.head;pick(SKIN_LIN).toArray(aSkin,li*3);pick(COST_LIN).toArray(aBody,li*3);pick(COST_LIN).toArray(aAcc,li*3);pick(GLOW_LIN).toArray(aGlow,li*3);aMP[li*2]=c.head===0&&rnd()<.4?Math.floor(rnd()*MASK_N):-1;const pr=rnd();aMP[li*2+1]=pr<.14?4:pr<.24?3:pr<.37?1:pr<.48?2:0;aAnim[li*4]=rnd()*TAU;aAnim[li*4+1]=2;aAnim[li*4+2]=1.4;cMesh[i]=mi;cLocal[i]=li;cScale[i]=R(.88,1.12);
      if(NEW)folk[i]={head:c.head,hat:c.hat,skin:SKIN_LIN.findIndex(q=>Math.abs(q.r-aSkin[li*3])+Math.abs(q.g-aSkin[li*3+1])+Math.abs(q.b-aSkin[li*3+2])<1e-5),glow:new THREE.Color().fromArray(aGlow,li*3),mask:aMP[li*2]};});
    if(NEW){crowdMeshes.push({userData:{srcAnim:aAnim,cap:n,active:n,members:c.members}});return;} // only the lists of who is who; nothing to draw
    // per-person source data; crowdCull() copies the people worth drawing into the front of the instance buffers each frame
    const src={aAnim,aType,aSkin,aBody,aAccent:aAcc,aGlow,aMP};const attrs={};
    for(const k in src){const a=ia(new Float32Array(src[k].length),src[k].length/n);a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute(k,a);attrs[k]=a;}
    const im=new THREE.InstancedMesh(geo,m,n);im.customDepthMaterial=dm;im.castShadow=true;im.frustumCulled=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.count=0;im.userData={anim:attrs.aAnim,srcAnim:aAnim,src,attrs,cap:n,active:n,members:c.members};
    scene.add(im);crowdMeshes.push(im);
  });
  crowdMesh=crowdMeshes[0];crowdN=CROWD_MAX;
  if(NEW)CROWD.build({scene,fxUniforms,templ:TEMPL,tints:TINTS,skins:SKIN_TONES,maskAtlas,folk});
  for(let i=0;i<CROWD_MAX;i++){const k=rnd();cKind[i]=k<.55?0:k<.8?1:2;const p=crowdSpot(i,true);cX[i]=p.x;cZ[i]=p.z;cH[i]=R(0,TAU);cTX[i]=p.x;cTZ[i]=p.z;cSp[i]=R(1,1.7);cWait[i]=R(0,8);cMode[i]=255;setCrowdMode(i,2);}
  setCrowdCount();
}
let crowdFrac=1;
function crowdActive(i){return cLocal[i]<crowdMeshes[cMesh[i]].userData.active;}
function setCrowdCount(){if(!crowdMeshes.length)return;CROWD.quality(settings.gfx);for(const im of crowdMeshes)im.castShadow=settings.gfx==='high'||settings.gfx==='ultra';crowdFrac=settings.gfx==='low'?.3:settings.gfx==='medium'?.6:1;for(const im of crowdMeshes)im.userData.active=Math.ceil(im.userData.cap*crowdFrac);}
function setCrowdMode(i,m){if(cMode[i]===m)return;cMode[i]=m;const an=crowdMeshes[cMesh[i]].userData.srcAnim,o=cLocal[i]*4;an[o+1]=m;an[o+2]=m===0?2.2+cSp[i]*1.6:m===1?12.8:m===3?1:1.4;}
function crowdCheer(i,t){cCheer[i]=Math.max(cCheer[i],t);cWait[i]=Math.max(cWait[i],t);setCrowdMode(i,1);}
const _cp=new THREE.Vector3();
function crowdSpot(i,init){
  const h=state.time%24,nightNow=h>19.5||h<6;const k=cKind[i];
  {const q=NB.spot(_cp);if(q)return q;} // the gas-can burn party pulls people to the Man
  if(state.time>MB-.9&&state.time<MB+.6&&rnd()<.75){const a=R(0,TAU),r=R(36,85);return _cp.set(Math.cos(a)*r,0,Math.sin(a)*r);}
  if(state.time>TB-.4&&state.time<TB+.8&&rnd()<.6){const a=R(0,TAU),r=R(30,60);return _cp.set(TEMPLE.x+Math.cos(a)*r,0,TEMPLE.z+Math.sin(a)*r);}
  if(cFan[i]&&DJ.active())return djSpot(DJ.camp());
  if(!init&&rnd()<.75)for(const c of soundCamps)if(c.club&&CLUBS.inside(c,cX[i],cZ[i])&&!CLUBS.full(c,cX,cZ,cTX,cTZ,crowdN,crowdActive,50))return CLUBS.spot(_cp).applyAxisAngle(_up,c.rot).add(c.pos); // people stay a while in a night club
  if(nightNow&&(k===2||rnd()<.25)){const L=BC.campsNear(soundCamps,cX[i],cZ[i]);if(L.length){let c=pick(L);if(c.club&&CLUBS.full(c,cX,cZ,cTX,cTZ,crowdN,crowdActive,40))c=L[i%Math.min(3,L.length)];if(c.club)return CLUBS.spot(_cp).applyAxisAngle(_up,c.rot).add(c.pos);const p=new THREE.Vector3(R(-12,12),0,R(4,24)).applyAxisAngle(_up,c.rot).add(c.pos);return _cp.copy(p);}}
  if(!init){const q=BC.stroll(cX[i],cZ[i]);if(q)return q;}
  if(k===1&&artSpots.length){const a=pick(artSpots);return _cp.set(a.x+R(-12,12),0,a.z+R(-12,12));}
  if(!init&&TENTS.list.length){const r0=Math.hypot(cX[i],cZ[i]),h0=clockOf(cX[i],cZ[i]);const W=WALKIN;if(r0>W.lanes[0]-9&&r0<W.lanes[1]+9&&h0>W.h0&&h0<W.h1&&rnd()<.9){const ln=Math.abs(r0-W.lanes[0])<Math.abs(r0-W.lanes[1])?W.lanes[0]:W.lanes[1];let hh=clamp(h0+R(-.1,.1),W.h0+.05,W.h1-.05);for(const g of W.gaps)if(hh>g[0]-.03&&hh<g[1]+.03)hh=h0<(g[0]+g[1])/2?g[0]-.04:g[1]+.04;return clockPos(hh,ln+R(-2,2)).clone();}}
  if(!init&&rnd()<.7){const h0=clockOf(cX[i],cZ[i]);const r0=Math.hypot(cX[i],cZ[i]);if(r0>240&&r0<460&&h0>1.9&&h0<10.1){const s=STREETS.reduce((a,b)=>Math.abs(b[1]-r0)<Math.abs(a[1]-r0)?b:a);return clockPos(clamp(h0+R(-.35,.35),2.05,9.95),s[1]+R(-3,3)).clone();}}
  if(rnd()<.12)return clockPos(R(5.6,6.4),R(262,310)).clone();
  if(TENTS.list.length&&init&&rnd()<.12){let hh=R(WALKIN.h0+.05,WALKIN.h1-.05);if(WALKIN.gaps.some(g=>hh>g[0]-.03&&hh<g[1]+.03))hh=R(5.2,6.8);return clockPos(hh,pick(WALKIN.lanes)+R(-2,2)).clone();}
  return clockPos(R(2.05,9.95),pick(STREETS)[1]+R(-3,3)).clone();
}
const _up=new THREE.Vector3(0,1,0);
// ---- DJ Stadenco's following (REVIEW 73): the best art car on the playa always has a crowd dancing along behind it and
// beside it, and a B2B set's hype pulls in more (70 at rest, about 300 at full hype). Followers are ordinary crowd people
// with a slot in the bus's own frame: they jog to keep up, dance once they're there, and catch up out of sight if left behind.
const cBus=new Uint8Array(CROWD_MAX),cBX=new Float32Array(CROWD_MAX),cBZ=new Float32Array(CROWD_MAX);
let busN=0,busTick=0,busSp=0,busS=0,busC=1,busRef=null;const _busCirc=[],_busCand=[],_bl={x:0,z:0};
const RM=(a,b)=>a+Math.random()*(b-a); // Math.random, never rnd(): the seeded world stays the same
function busWant(){return Math.round((70+B2B.hype()*2.3)*Math.max(.55,crowdFrac));}
function busSlot(i){const L=SB.LEN/2,W=SB.WID/2;if(Math.random()<.66){cBX[i]=RM(-11,11);cBZ[i]=-L-2.5-Math.pow(Math.random(),1.4)*17;}else{const s=Math.random()<.5?-1:1;cBX[i]=s*(W+RM(1.8,9));cBZ[i]=RM(-L-2,L-7);}}
function busLocal(lx,lz,out){out.x=busRef.pos.x+lx*busC+lz*busS;out.z=busRef.pos.z-lx*busS+lz*busC;return out;}
function updateBusCrowd(dt){
  const b=SB.busRef();busRef=b;if(!b||!crowdMesh)return;
  busS=Math.sin(b.heading);busC=Math.cos(b.heading);busSp=Math.abs(b.speed||0);vehCircles(b,_busCirc);
  if((busTick-=dt)>0)return;busTick=.3;
  busN=0;for(let i=0;i<crowdN;i++)if(cBus[i]){if(crowdActive(i))busN++;else cBus[i]=0;} // a lower Graphics setting hides some people
  const want=busWant();
  if(busN<want){let need=Math.min(want-busN,3+((want-busN)>>2));_busCand.length=0;
    for(let i=0;i<crowdN;i++){if(cBus[i]||cFan[i]||!crowdActive(i))continue;const dd=(cX[i]-b.pos.x)**2+(cZ[i]-b.pos.z)**2;if(dd<22500)_busCand.push(Math.floor(dd)*CROWD_MAX+i);} // nearest first: distance and index in one number
    _busCand.sort((a,c)=>a-c);
    for(let k=0;k<_busCand.length&&need>0;k++,need--){const i=_busCand[k]%CROWD_MAX;cBus[i]=1;busN++;busSlot(i);cWait[i]=0;}
    // nobody left close by: people come from further away, appearing well behind the bus (out of sight) and running up
    for(let tries=0;need>0&&tries<400;tries++){const i=(Math.random()*crowdN)|0;if(cBus[i]||cFan[i]||!crowdActive(i))continue;cBus[i]=1;busN++;busSlot(i);cWait[i]=0;busLocal(cBX[i]+RM(-6,6),-SB.LEN/2-RM(45,70),_bl);cX[i]=_bl.x;cZ[i]=_bl.z;need--;}
  }else if(busN>want+8){let n=Math.min(6,busN-want);for(let i=0;i<crowdN&&n>0;i++){if(!cBus[i]||Math.random()<.5)continue;cBus[i]=0;busN--;n--;const p=crowdSpot(i,false);cTX[i]=p.x;cTZ[i]=p.z;cWait[i]=0;}}
}
// one follower, every frame (from updateCrowd): to its slot by the bus, dancing once there and while the bus crawls
function busFollow(i,dt,f){
  let x=cX[i],z=cZ[i];busLocal(cBX[i],cBZ[i],_bl);const tx=_bl.x,tz=_bl.z;
  let dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz);
  if(d>120&&(x-camera.position.x)**2+(z-camera.position.z)**2>8100){busLocal(cBX[i]+RM(-4,4),cBZ[i]-RM(30,45),_bl);x=_bl.x;z=_bl.z;dx=tx-x;dz=tz-z;d=Math.hypot(dx,dz);} // left far behind: catch up out of sight
  busLocal(0,clamp(cBZ[i]+5,-SB.LEN/2,SB.LEN/2),_bl);const face=Math.atan2(_bl.x-x,_bl.z-z);
  if(d>1.1){const sp=Math.max(cSp[i]*1.7,busSp*1.15+(d>6?1.8:.5)),st=Math.min(d,sp*dt);x+=dx/d*st;z+=dz/d*st;
    const m=d<5&&busSp<3?1:0;if(cMode[i]!==m)setCrowdMode(i,m);cH[i]=lerpAngle(cH[i],m?face:Math.atan2(dx,dz),Math.min(1,dt*5));
    if((i+frameNo)%3===0){_cp.set(x,0,z);if(collide(_cp,.35)){const sg=(i&1)?4.5:-4.5;_cp.x+=dz/d*sg*sp*dt;_cp.z-=dx/d*sg*sp*dt;}x=_cp.x;z=_cp.z;}}
  else{if(cMode[i]!==1)setCrowdMode(i,1);cH[i]=lerpAngle(cH[i],face,Math.min(1,dt*4));}
  for(let q=0;q<_busCirc.length;q+=3){const ex=x-_busCirc[q],ez=z-_busCirc[q+1],rr=_busCirc[q+2]+.6,e2=ex*ex+ez*ez;if(e2<rr*rr&&e2>1e-6){const e=Math.sqrt(e2);x=_busCirc[q]+ex/e*rr;z=_busCirc[q+1]+ez/e*rr;}} // never inside the bus
  const ddx=x-f.x,ddz=z-f.z,dd=ddx*ddx+ddz*ddz;if(dd<1.2&&dd>1e-4&&f.y<3){const l=Math.sqrt(dd),t=Math.sqrt(1.2);x=f.x+ddx/l*t;z=f.z+ddz/l*t;}
  cX[i]=x;cZ[i]=z;return dd<900?1:0;
}
function busCheer(t){for(let i=0;i<crowdN;i++)if(cBus[i])crowdCheer(i,t*RM(.6,1.2));}
function busFans(){const b=SB.busRef();if(!b)return 0;let n=0;for(let i=0;i<crowdN;i++)if(cBus[i]&&crowdActive(i)&&(cX[i]-b.pos.x)**2+(cZ[i]-b.pos.z)**2<2025)n++;return n+(b.crew?b.crew.length:0);}
function updateCrowd(dt){
  if(!crowdMesh)return;crowdUni.uTime.value=performance.now()*.001;crowdUni.uGlow.value=.3+night*2.2;
  const f=focusPos();const n=crowdN;const nightNow=night>.5;let cnt=0;
  const pv=P.vehicle;const pr2=pv?(pv.r+1.2)*(pv.r+1.2):1.1;
  for(let i=0;i<n;i++){
    if(!crowdActive(i))continue;
    if(cBus[i]&&busRef){cnt+=busFollow(i,dt,f);continue;} // DJ Stadenco's following
    let x=cX[i],z=cZ[i];
    if(cCheer[i]>0){cCheer[i]-=dt;if(cCheer[i]<=0&&cMode[i]===1&&!(nightNow&&nearMusic(x,z))&&!(cFan[i]&&DJ.active()))setCrowdMode(i,2);}
    if(cWait[i]>0){cWait[i]-=dt;}
    else{
      let dx=cTX[i]-x,dz=cTZ[i]-z,d=Math.hypot(dx,dz);
      if(d>=.8){const w=CLUBS.steer(x,z,cTX[i],cTZ[i]);if(w){if(w.club&&d2(w.club.pos,f)>120&&(x-f.x)**2+(z-f.z)**2>14400){cX[i]=cTX[i];cZ[i]=cTZ[i];continue;}dx=w.x-x;dz=w.z-z;d=Math.max(.8,Math.hypot(dx,dz));}} // in and out of a night club through the door
      if(d<.8){const fan=cFan[i]&&DJ.active(),music=fan||nightNow&&nearMusic(x,z);cWait[i]=music?R(20,70):R(3,16);setCrowdMode(i,music?1:rnd()<.18?3:2);if(fan){const b=DJ.camp().pos;cH[i]=Math.atan2(b.x-x,b.z-z);}const p=crowdSpot(i,false);cTX[i]=p.x;cTZ[i]=p.z;}
      else{if(cMode[i]!==0)setCrowdMode(i,0);const sp=cSp[i]*(cFan[i]&&DJ.active()?1.8:1);x+=dx/d*sp*dt;z+=dz/d*sp*dt;cH[i]=lerpAngle(cH[i],Math.atan2(dx,dz),Math.min(1,dt*5));
        if((i+frameNo)%3===0){_cp.set(x,0,z);if(collide(_cp,.35)){const sg=(i&1)?4.5:-4.5;_cp.x+=dz/d*sg*sp*dt;_cp.z-=dx/d*sg*sp*dt;} x=_cp.x;z=_cp.z;}}
    }
    let ddx=x-f.x,ddz=z-f.z,dd=ddx*ddx+ddz*ddz;if(dd<900)cnt++;
    if(dd>90000&&(i+frameNo)%40===0&&i%5<2&&cWait[i]<90&&!cFan[i]&&!cBus[i]){const q=BC.recruit(f,x,z);if(q){x=cTX[i]=q.x;z=cTZ[i]=q.z;cWait[i]=R(0,6);ddx=x-f.x;ddz=z-f.z;dd=ddx*ddx+ddz*ddz;}}
    if(dd<pr2&&dd>1e-4&&f.y<3){const l=Math.sqrt(dd),t=Math.sqrt(pr2);x=f.x+ddx/l*t;z=f.z+ddz/l*t;}
    cX[i]=x;cZ[i]=z;
  }
  crowdNear=cnt;
}
// Draw only the burners worth drawing: on screen and within range, plus everyone close by (their shadows reach into view).
const _cFr=new THREE.Frustum(),_cPM=new THREE.Matrix4(),_cSph=new THREE.Sphere();
// ---- contact shadows: a soft dark spot on the playa under every person, bike and car near the camera,
// so nothing looks like it floats (the sun's shadow map only reaches ~90 m and has no soft contact darkening)
const BLOB_MAX=1400;let blobs=null;const _bm=new THREE.Matrix4(),_bq=new THREE.Quaternion(),_bs=new THREE.Vector3(),_bp=new THREE.Vector3(),_bx=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
// Far shadows: the sun's real shadow map only reaches ~95 m around Phoenix. A second, coarse one (1.3 km square) is drawn
// every few seconds and only the playa floor reads it, so from the air or across the playa the whole city casts shadows.
function updateFarShadow(dt,elev){
  const q=settings.gfx,U=FARSH.U;
  if(q==='low'||elev<-.03||!sun.castShadow){U.uFarOn.value=0;return;}
  if(!FARSH.light){const L=new THREE.DirectionalLight(0xffffff,0);L.castShadow=true;Object.assign(L.shadow.camera,{near:700,far:2300});FARSH.light=L;}
  const L=FARSH.light,S=q==='ultra'?4096:q==='high'?2048:1024;
  if(L.shadow.mapSize.x!==S){L.shadow.mapSize.set(S,S);if(L.shadow.map){L.shadow.map.dispose();L.shadow.map=null;}FARSH.t=99;}
  const f=focusPos()||spawnPt;FARSH.t+=dt;
  const moved=Math.hypot(f.x-FARSH.cx,f.z-FARSH.cz)>110,turned=FARSH.sd.dot(sunDir)<.99985;
  if((moved&&FARSH.t>.4)||(turned&&FARSH.t>3)||FARSH.t>12){
    FARSH.t=0;FARSH.cx=Math.round(f.x/20)*20;FARSH.cz=Math.round(f.z/20)*20;FARSH.sd.copy(sunDir);
    const E=650,cam=L.shadow.camera;cam.left=cam.bottom=-E;cam.right=cam.top=E;cam.updateProjectionMatrix();
    const up=Math.max(.06,sunDir.y);L.position.set(FARSH.cx+sunDir.x*1500,up*1500,FARSH.cz+sunDir.z*1500);L.target.position.set(FARSH.cx,0,FARSH.cz);
    L.updateMatrixWorld();L.target.updateMatrixWorld();
    FARSH.pending=true;
  }
  const sb=q==='ultra'?130:q==='high'?95:75;U.uFarC.value.set(f.x,f.z,sb*.82,sb*.97);U.uFarOn.value=U.uFarSh.value?clamp((elev+.03)*10,0,1):0;
}
function initBlobs(){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(.45,'rgba(0,0,0,.75)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(c);
  const m=new THREE.MeshBasicMaterial({color:0x1a1008,alphaMap:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  blobs=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),m,BLOB_MAX);blobs.frustumCulled=false;blobs.count=0;blobs.renderOrder=1;scene.add(blobs);
}
function updateBlobs(){
  if(!blobs)return;const cp=camera.position;let n=0;const R2=110*110;
  const put=(x,y,z,sx,sz,rot,k)=>{if(n>=BLOB_MAX||k<=.02)return;_bq.setFromAxisAngle(_up,rot).multiply(_bx);_bs.set(sx*k,sz*k,1);_bp.set(x,y+.03,z);_bm.compose(_bp,_bq,_bs);blobs.setMatrixAt(n++,_bm);};
  for(let i=0;i<crowdN;i++){if(!crowdActive(i))continue;const x=cX[i],z=cZ[i];if((x-cp.x)**2+(z-cp.z)**2>R2)continue;put(x,0,z,1.15,1.15,0,1);}
  for(const q of npcs){const p=q.pos;if((p.x-cp.x)**2+(p.z-cp.z)**2<R2)put(p.x,p.y,p.z,1.2,1.2,0,1);}
  for(const q of cyclists){const p=q.g.position;if((p.x-cp.x)**2+(p.z-cp.z)**2<R2)put(p.x,p.y,p.z,.9,2.1,q.g.rotation.y,1);}
  // big art cars cast real shadows; their soft blob only helps up close (far away it reads as a stain)
  for(const v of vehicles){const p=v.pos,d2=(p.x-cp.x)**2+(p.z-cp.z)**2;if(d2>(v.kind==='art'?45*45:R2*1.6))continue;const gy=groundHeight(p.x,p.z),up=p.y-gy;const k=clamp(1-up/8,0,1);
    const w=v.kind==='bike'?.9:v.kind==='car'?3.2:Math.max(4,(v.r||3)*1.25),l=v.kind==='bike'?2.1:v.kind==='car'?5.8:Math.max(6,(v.r||3)*2.4);put(p.x,gy,p.z,w,l,v.heading||0,k);}
  if(player&&!P.vehicle){const gy=groundHeight(P.pos.x,P.pos.z),up=P.pos.y-gy;put(P.pos.x,gy,P.pos.z,1.3,1.3,0,clamp(1-up/12,0,1));}
  blobs.count=n;blobs.instanceMatrix.needsUpdate=true;
  blobs.material.opacity=lerp(.32,.5,1-night)*(1-state.dust*.6);
}
const _crowdView={X:cX,Z:cZ,H:cH,size:cScale,mode:cMode,cheer:cCheer,active:crowdActive,camera,view:200,t:0,neon:1};
function crowdCull(){
  if(!crowdMeshes.length)return;
  if(CROWD.on){const c=_crowdView;c.view=VIEW;c.t=crowdUni.uTime.value;c.neon=LOOKS.E.neon;CROWD.cull(c);return;}
  camera.updateMatrixWorld();_cPM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);_cFr.setFromProjectionMatrix(_cPM);
  const cp=camera.position,maxD=(VIEW*1.25)**2;
  for(const im of crowdMeshes){
    const U=im.userData,mem=U.members,act=U.active,el=im.instanceMatrix.array,S=U.src,A=U.attrs;let w=0;
    for(let li=0;li<act;li++){const i=mem[li];const x=cX[i],z=cZ[i];const dd=(x-cp.x)**2+(cp.y-1)**2+(z-cp.z)**2;if(dd>maxD)continue;
      if(dd>625){_cSph.center.set(x,1,z);_cSph.radius=1.6;if(!_cFr.intersectsSphere(_cSph))continue;}
      const c=Math.cos(cH[i])*cScale[i],s=Math.sin(cH[i])*cScale[i],sc=cScale[i],o=w*16;
      el[o]=c;el[o+1]=0;el[o+2]=-s;el[o+3]=0;el[o+4]=0;el[o+5]=sc;el[o+6]=0;el[o+7]=0;el[o+8]=s;el[o+9]=0;el[o+10]=c;el[o+11]=0;el[o+12]=x;el[o+13]=0;el[o+14]=z;el[o+15]=1;
      for(const k in S){const sz=A[k].itemSize,src=S[k],dst=A[k].array,so=li*sz,dof=w*sz;for(let q=0;q<sz;q++)dst[dof+q]=src[so+q];}
      w++;}
    im.count=w;
    if(w){im.instanceMatrix.clearUpdateRanges();im.instanceMatrix.addUpdateRange(0,w*16);im.instanceMatrix.needsUpdate=true;
      for(const k in A){const a=A[k];a.clearUpdateRanges();a.addUpdateRange(0,w*a.itemSize);a.needsUpdate=true;}}
  }
}
let crowdNear=0;
function nearMusic(x,z){if(NB.music(x,z))return true;for(const c of soundCamps)if(c.club?CLUBS.inside(c,x,z):c.on&&(x-c.pos.x)**2+(z-c.pos.z)**2<900)return true;for(const v of artCars)if((v.station>=0||v.song)&&(x-v.pos.x)**2+(z-v.pos.z)**2<400)return true;return false;}
function nearestCrowd(x,z,max){let b=-1,bd=max*max;for(let i=0;i<crowdN;i++){if(!crowdActive(i))continue;const d=(cX[i]-x)**2+(cZ[i]-z)**2;if(d<bd){bd=d;b=i;}}return b;}
function crowdBurnGather(){ // when a burn starts, pull far-away burners to the ring so the crowd is huge
  const f=focusPos();const at=atMan()?MAN:TEMPLE;
  for(let i=0;i<crowdN;i++){if(!crowdActive(i)||rnd()>.7)continue;const far=(cX[i]-f.x)**2+(cZ[i]-f.z)**2>140*140;const a=R(0,TAU),r=R(atMan()?36:30,atMan()?90:62);const tx=at.x+Math.cos(a)*r,tz=at.z+Math.sin(a)*r;
    if(far){cX[i]=tx+R(-3,3);cZ[i]=tz+R(-3,3);cH[i]=Math.atan2(at.x-cX[i],at.z-cZ[i]);cWait[i]=R(200,400);setCrowdMode(i,atMan()?1:2);}else{cTX[i]=tx;cTZ[i]=tz;cWait[i]=0;}}
}
let lastGather=-1;
function crowdEvents(){const t=state.time;const k=t>MB-.85&&t<MB+.5?1:t>TB-.4&&t<TB+.8?2:0;if(k&&lastGather!==k){lastGather=k;crowdBurnGather();}if(!k)lastGather=0;}
function highFive(){
  const i=nearestCrowd(P.pos.x,P.pos.z,2.4);if(i<0)return false;
  cH[i]=Math.atan2(P.pos.x-cX[i],P.pos.z-cZ[i]);crowdCheer(i,3);oneShot(player,'Interact',.7);P.heading=Math.atan2(cX[i]-P.pos.x,cZ[i]-P.pos.z);player.g.rotation.y=P.heading;
  sfx.clap();
  if(!cFived[i]){cFived[i]=1;state.stats.fives=(state.stats.fives||0)+1;addKarma(2,'high five');}
  const holder=new THREE.Object3D();holder.position.set(cX[i],0,cZ[i]);scene.add(holder);const sp=makeBubble(pick(['Up high!','Yesss!','Woo!','Happy burn!','Dust buddies!','Nice wings!','Hug?','Phoenix!!']));holder.add(sp);bubbles.push({sp,n:null,life:2.4,holder});
  return true;
}
// ---- Phoenix's DJ set (dj.js): pull the crowd nearby onto the dance floor in front of the stage ----
const _djv=new THREE.Vector3();
function djFloor(c){return _djv.set(0,0,c.club?1.5:c.bus?11:14).applyAxisAngle(_up,c.rot).add(c.pos);}
function djSpot(c){if(c.club)return CLUBS.spot(_cp).applyAxisAngle(_up,c.rot).add(c.pos);return _cp.set(R(-12,12),0,R(4,24)).applyAxisAngle(_up,c.rot).add(c.pos);}
// every half second: people within r metres of the floor may answer the music (chance each), up to max fans in all
function djPull(c,r,chance,max){
  const fc=djFloor(c),fx=fc.x,fz=fc.z,r2=r*r;let have=0;for(let i=0;i<crowdN;i++)if(cFan[i])have++;
  for(let i=0;i<crowdN&&have<max;i++){if(cFan[i]||cBus[i]||!crowdActive(i))continue;const dd=(cX[i]-fx)**2+(cZ[i]-fz)**2;if(dd>r2||rnd()>chance)continue;
    cFan[i]=1;have++;const p=djSpot(c);cTX[i]=p.x;cTZ[i]=p.z;cWait[i]=0;cCheer[i]=0;}
  return have;
}
function djFans(c){const fc=djFloor(c),fx=fc.x,fz=fc.z;let n=c.on?c.dancers.length:0;/* the camp's own dancers count too */for(let i=0;i<crowdN;i++){if(cMode[i]!==1||!crowdActive(i))continue;if((cX[i]-fx)**2+(cZ[i]-fz)**2<17*17)n++;}return n;}
function djCheer(c,t){const fc=djFloor(c),fx=fc.x,fz=fc.z;for(let i=0;i<crowdN;i++){if(!crowdActive(i))continue;if((cX[i]-fx)**2+(cZ[i]-fz)**2<20*20&&cWait[i]>0)crowdCheer(i,t+R(0,1));}for(const n of npcs)if(d2(n.pos,fc)<22)n.happy=Math.max(n.happy||0,t);}
function djRelease(){cFan.fill(0);}
function djCtx(){return{state,P,audio,STATIONS,soundCamps,keys,get player(){return player;},get night(){return night;},
  toast,stuntText,sfx,addKarma,earn:EC.earn,animPerson,oneShot,holster,armed,wantedStars,jailed,burst,groundHeight,djPull,djFans,djCheer,djRelease,
  camDJ(){camPitch=.2;camDist=Math.max(camDist,12);lastLook=0;}};} // over Phoenix's shoulder, out across the dance floor
// the night clubs (clubs.js): everything they need from the game
// the walk-in shops (shops.js)
function mnCtx(){return{M,G,mat,neon,obstacles,scene,glowMap,mapCanvas,WORLD,P,state,withRng,R,clockPos,focusPos,makeCharacter,disposeCharacter,animPerson,bakeStatic,toast,floatText,sfx,emitPuff,get night(){return night;},addRoom(T){gridAdd(TENTS.grid,T,T.x,T.z,T.R+.5);}};}
function shopCtx(){return{extra:BC.SHOPS,M,G,mat,neon,EC,obstacles,scene,glowMap,mapCanvas,WORLD,P,state,withRng,R,rnd:()=>rnd(),clockPos,focusPos,makeCharacter,disposeCharacter,animPerson,carModel,compactProp,bakeStatic,toast,sfx,addKarma,wantedStars,ammoOf,saveGame,openShop,
  hemi,sun,bloom,headlight,lights:LP.lights,get WP(){return WP;},get night(){return night;},room:()=>TENTS.cur,addRoom(T){gridAdd(TENTS.grid,T,T.x,T.z,T.R+.5);},hideWeather(){if(rainMesh)rainMesh.visible=false;dustPts.visible=false;}};}
function clubCtx(){return{extra:BC.CLUBS,M,G,mat,neon,place,obstacles,scene,glowMap,soundCamps,STATIONS,audio,P,state,withRng,R,rnd:()=>rnd(),clockPos,d2,focusPos,makeCharacter,disposeCharacter,animPerson,toast,addKarma,
  hemi,sun,bloom,headlight,lights:LP.lights,djCamp:()=>DJ.camp(),room:()=>TENTS.cur,get frameNo(){return frameNo;},hideWeather(){if(rainMesh)rainMesh.visible=false;dustPts.visible=false;}};}
// what bigcity.js (the Giant City) may touch
function bcCtx(){return{M,G,mat,neon,unifiedMat,glowMats,neonMats,place,staticRoot,obstacles,scene,camera,glowMap,mapCanvas,WORLD,P,RG,state,withRng,mulberry32,R,pick,rnd:()=>rnd(),TENTMOD,PR,NAMES,tentHash,
  onPiano:i=>EG.onPiano(i),
  oldTents:()=>TENTS.list.length,oldFound:tentsFound,fmtClock,makeCharacter,disposeCharacter,animPerson,carModel,CAR_LEN,strand,WARM,RAINBOW,bulbPos,bulbCol,lampCol:new THREE.Color(0xffb35a).multiplyScalar(1.6),builders:{hexayurt,shade,burnBarrel,flag,lampPost},
  vehicles,addRamp,addBike,pads:buildPads,groundHeight,collide,focusPos,toast,floatText,stuntText,sfx,addKarma,earn:EC.earn,spend:EC.spend,FOOD:EC.FOOD,GIFTS:GIFT_ITEMS,saveGame,holster,burst,emitPuff,emitTrail,launch:launchUp,moonTrip,camYaw:()=>camYaw,
  farMat:(()=>{const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9});m.userData.glow=.16;return unifiedMat(m).u;})(),
  get night(){return night;},get VIEW(){return VIEW;},get player(){return player;},
  porta(x,z,rot){if(!PR||!PR.buildPorta)return;[x,z]=freeSpot(x,z,1.2);const b0=PR.buildPorta(),b=compactProp(b0,[b0.door]);b.g.position.set(x,0,z);b.g.rotation.y=rot;scene.add(b.g);obstacles.push({x,z,r:.9});RG.hides.push({b,pos:new THREE.Vector3(x,0,z),front:new THREE.Vector3(x+Math.sin(rot)*1.4,0,z+Math.cos(rot)*1.4),door:0,want:0,occ:false});},
  rack(x,z,rot){if(!PR||!PR.buildCostumeRack)return;const b=compactProp(PR.buildCostumeRack()),c=Math.cos(rot),s=Math.sin(rot);b.g.position.set(x,0,z);b.g.rotation.y=rot;scene.add(b.g);for(const o of b.obs||[])obstacles.push({x:x+o[0]*c+o[1]*s,z:z-o[0]*s+o[1]*c,r:o[2]});RG.racks.push({b,pos:new THREE.Vector3(x,0,z),cool:0});}};}
function danceParty(){
  if(P.vehicle)return;P.dancing=!P.dancing;P.sitting=false;
  if(P.dancing){CLUBS.dance();toast('Phoenix busts out a move. Burners nearby join in.');for(let i=0;i<crowdN;i++){if(crowdActive(i)&&(cX[i]-P.pos.x)**2+(cZ[i]-P.pos.z)**2<196)crowdCheer(i,R(5,9));}for(const n of npcs)if(d2(n.pos,P.pos)<14)n.happy=6;}
}

// ================= the Dream: the Mirage (dali.js) =================
let D=null;
const dali={all:[],elephants:[],giraffes:[],eyes:[],spirits:[],walkers:[],clocks:[],lips:[],phone:null,venus:null,dyn:[]};
const dynObs=[];
async function loadDali(){try{D=await import('./dali.js?v=10');D.initDali({neon,mat,glowMap});}catch(e){console.warn('Mirage module failed to load',e);D=null;}}
const SURREAL_LINES={
  clockhead:['Shh. It’s ten past nap.','I tell the time. I never tell it to hurry.','Is it tomorrow yet? Wake me when it is.'],
  drawerman:['Nothing for you today. Tomorrow you get two nothings.','The pigeon reads the postcards first. I pretend not to know.','Do I look like a man who loses letters? Don’t answer that.'],
  lobsterhead:['I’m a little early. So is the milk.','Everything looks better after four minutes.','Careful, I’m full of opinions and nearly boiling.'],
  eyehead:['Follow me. I have no idea where I’m going, but it will be well lit.','I was a very good idea once. Then somebody hung me on a stick.','Moths. Lovely people. No sense of personal space.'],
  mustache:['Go on. Everybody wants a hug until they read the label.','I had a drink in April. I’m fine.','I’m not prickly. I’m well defended.'],
  stilts:['There’s a robin upstairs. We share the rent.','I can see your camp from here. You left a sock out.','Going down is the hard part. I’ve been up since Tuesday.'],
  fishhead:['He drives. I just hold the bowl.','We came for the sea. There has been a mix-up.','Blub. He says hello. He says everything is hello.'],
  burningcoat:['I only have the one evening, so let’s make it a long one.','Lovely party. Please nobody sing Happy Birthday.','I’m shorter than I was at lunch.'],
};
const CLOCK_SPOTS=[[1.1,205,'tree'],[10.6,120,'plinth'],[3.0,235,'tree'],[9.0,235,'plinth'],[6.0,232,'tree'],[12.5,360,'tree'],[4.9,205,'plinth']];
function placeDyn(b,x,z,rot){b.g.position.set(x,0,z);b.g.rotation.y=rot||0;scene.add(b.g);dali.all.push(b);return b;}
function buildDali(){
  if(!D)return;
  const T=(fn,...a)=>{try{return fn?fn(...a):null;}catch(e){console.warn('dali build',e);return null;}};
  // lost lighthouses striding over the city, looking for the sea
  [[650,.0,1],[700,2.1,-1],[160,4.2,1]].forEach(([r,a,dir])=>{const b=T(D.buildSpaceElephant,{});if(!b)return;placeDyn(b,0,0,0);b.path={r,a,dir,speed:1.7};dali.elephants.push(b);for(const o of b.obs||[]){const d={x:0,z:0,r:o[2],lx:o[0],lz:o[1],b};dynObs.push(d);}});
  for(let i=0;i<2;i++){const b=T(D.buildBurningGiraffe);if(!b)continue;const p=clockPos(R(10.5,13.5),R(260,520));placeDyn(b,p.x,p.z,R(0,TAU));b.wander={target:null,speed:1.3};dali.giraffes.push(b);for(const o of b.obs||[])dynObs.push({x:0,z:0,r:o[2],lx:o[0],lz:o[1],b});}
  // the seven sleepy sundials
  CLOCK_SPOTS.forEach(([h,r,kind],i)=>{const p=clockPos(h,r);const b=T(kind==='tree'?D.buildClockTree:D.buildClockPlinth);if(!b)return;place(b,p.x,p.z,R(0,TAU),scene);dali.all.push(b);dali.clocks.push({b,pos:p,i,got:false});});
  // the Oracle Radio, out past the Temple
  {const p=clockPos(11.55,330);const b=T(D.buildLobsterPhone);if(b){place(b,p.x,p.z,Math.atan2(-p.x,-p.z),scene);dali.all.push(b);dali.phone={b,pos:p};}}
  // Sir Boing the sausage-dog sofa doubles as a bounce pad
  for(const p of [clockPos(6,236),clockPos(4.5,120),clockPos(12.9,250),clockPos(8.2,150)]){const b=T(D.buildLipsSofa);if(!b)continue;b.g.position.copy(p);b.g.rotation.y=Math.atan2(-p.x,-p.z);scene.add(b.g);dali.all.push(b);dali.lips.push({b,pos:p.clone(),rot:b.g.rotation.y});}
  {const p=clockPos(8.8,175);const b=T(D.buildDrawerVenus);if(b){place(b,p.x,p.z,Math.atan2(-p.x,-p.z),scene);dali.all.push(b);dali.venus={b,pos:p,ready:0};}}
  {const p=clockPos(1.9,300);const b=T(D.buildSoftFace);if(b){place(b,p.x,p.z,R(0,TAU),scene);dali.all.push(b);}}
  {const p=clockPos(3.6,165);const b=T(D.buildSwanPool);if(b){place(b,p.x,p.z,0,scene);dali.all.push(b);}}
  for(const [h,r] of [[11.2,215],[2.6,180],[7.6,120]]){const p=clockPos(h,r);const b=T(D.buildAntSwarm,90,2.5);if(b){b.g.position.copy(p);scene.add(b.g);dali.all.push(b);}}
  if(D.buildFriedEggTree){const p=clockPos(10.1,200);const b=T(D.buildFriedEggTree);if(b){place(b,p.x,p.z,R(0,TAU),scene);dali.all.push(b);}}
  if(D.buildBreadHead){const p=clockPos(5.3,180);const b=T(D.buildBreadHead);if(b){place(b,p.x,p.z,R(0,TAU),scene);dali.all.push(b);}}
  // doors that peep at you everywhere
  for(let i=0;i<12;i++){const b=T(D.buildFloatingEye);if(!b)continue;const p=i<6&&artSpots[i*5]?artSpots[i*5].clone().add(new THREE.Vector3(R(-8,8),0,R(-8,8))):clockPos(R(2,10),R(250,450));placeDyn(b,p.x,p.z,0);dali.eyes.push(b);}
  for(let i=0;i<7;i++){const b=T(D.buildMustacheSpirit);if(!b)continue;placeDyn(b,0,20,0);b.fly={a:R(0,TAU),r:R(120,420),h:R(14,34),sp:R(.03,.07)*(rnd()<.5?1:-1),wob:R(0,TAU)};dali.spirits.push(b);}
  // the dream folk mingle with the crowd
  const types=D.SURREAL_TYPES||Object.keys(SURREAL_LINES);
  for(let i=0;i<26;i++){const type=types[i%types.length];const b=T(D.buildSurrealWalker,type);if(!b)continue;const p=rnd()<.6?blockSpot():stadFree(clockPos(R(0,12),R(60,240)));placeDyn(b,p.x,p.z,R(0,TAU));b.walk={type,target:p.clone(),wait:R(0,6),speed:type==='stilts'?1.6:R(.9,1.4),talked:false};b.pos=b.g.position;dali.walkers.push(b);}
  // merge each sculpture's still parts (fewer draw calls). Moving parts are found by running its update with the player in
  // a few different places; every part the code refers to by name is kept as it is.
  for(const b of dali.all){if(!b||!b.g)continue;try{
    const keep=[];for(const k in b){if(k==='g')continue;const v=b[k];if(v&&v.isObject3D)keep.push(v);else if(Array.isArray(v))for(const x of v)if(x&&x.isObject3D)keep.push(x);}
    b.g.updateMatrixWorld(true);const gp=b.g.getWorldPosition(new THREE.Vector3());
    const spots=[new THREE.Vector3(gp.x+900,0,gp.z+900),gp.clone(),gp.clone().add(new THREE.Vector3(2.5,0,1)),gp.clone().add(new THREE.Vector3(-6,1.5,-4))];
    const shim={g:b.g,update:b.update?(dt,t,ctx)=>{for(const pp of spots)b.update(dt,t,{night:ctx.night,speed:ctx.speed,playerPos:pp});if(b.setRinging){b.setRinging(true);b.update(dt,t,{night:1,speed:0,playerPos:gp});b.setRinging(false);}}:null};
    compactProp(shim,keep);
    if(b.update){const snapT=performance.now()*.001;b.update(0,snapT,dreamCtx(0));}
  }catch(e){console.warn('dali compact',e);}
    SHARE.share(b.g);}
}
function dreamCtx(speed){return {night,playerPos:P.pos,speed};}
const _dv=new THREE.Vector3();
function updateDali(dt){
  if(!D)return;const t=performance.now()*.001;const f=focusPos();
  for(const b of dali.elephants){const p=b.path;p.a+=p.dir*p.speed/p.r*dt;b.g.position.set(Math.sin(p.a)*p.r,0,-Math.cos(p.a)*p.r);b.g.rotation.y=Math.atan2(Math.cos(p.a)*p.dir,Math.sin(p.a)*p.dir);b.update&&b.update(dt,t,dreamCtx(p.speed));}
  for(const b of dali.giraffes){const w=b.wander;if(!w.target||d2(b.g.position,w.target)<6)w.target=clockPos(R(10.3,13.7),R(220,540));const want=Math.atan2(w.target.x-b.g.position.x,w.target.z-b.g.position.z);b.g.rotation.y=lerpAngle(b.g.rotation.y,want,dt*.4);b.g.position.x+=Math.sin(b.g.rotation.y)*w.speed*dt;b.g.position.z+=Math.cos(b.g.rotation.y)*w.speed*dt;if(d2(b.g.position,f)<300)b.update&&b.update(dt,t,dreamCtx(w.speed));}
  for(const b of dali.spirits){const q=b.fly;q.a+=q.sp*dt;const x=Math.sin(q.a)*q.r,z=-Math.cos(q.a)*q.r*.8+Math.sin(q.a*2)*40;b.g.position.set(x,q.h+Math.sin(t+q.wob)*3,z);b.g.rotation.y=Math.atan2(Math.cos(q.a)*q.sp,Math.sin(q.a)*q.sp);if(d2(b.g.position,f)<400)b.update&&b.update(dt,t,dreamCtx(5));}
  for(const b of dali.eyes){if(d2(b.g.position,f)<260)b.update&&b.update(dt,t,dreamCtx(0));}
  for(const w of dali.walkers){const g=w.g,W=w.walk;const d=d2(g.position,f);g.visible=d<Math.min(VIEW,150);let sp=0;
    if(W.wait>0){W.wait-=dt;if(d<10)g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(f.x-g.position.x,f.z-g.position.z),dt*2);}
    else{const dx=W.target.x-g.position.x,dz=W.target.z-g.position.z,dd=Math.hypot(dx,dz);if(dd<1){W.wait=R(3,12);W.target=rnd()<.6?blockSpot():stadFree(clockPos(R(0,12),R(60,240)));}else{sp=W.speed;g.position.x+=dx/dd*sp*dt;g.position.z+=dz/dd*sp*dt;g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(dx,dz),dt*3);if((frameNo+dali.walkers.indexOf(w))%4===0)collide(g.position,.5);}}
    if(g.visible&&d<110)w.update&&w.update(dt,t,dreamCtx(sp));}
  for(const b of dali.all){if(b.update&&!dali.elephants.includes(b)&&!dali.giraffes.includes(b)&&!dali.spirits.includes(b)&&!dali.eyes.includes(b)&&!dali.walkers.includes(b)){const gp=b.g.getWorldPosition(_dv);if(d2(gp,f)<220)b.update(dt,t,dreamCtx(0));}}
  // dynamic collision circles follow the giants' feet
  for(const o of dynObs){const g=o.b.g;const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);o.x=g.position.x+o.lx*c+o.lz*s;o.z=g.position.z-o.lx*s+o.lz*c;}
  // the Oracle Radio tunes itself in when you wander close
  if(dali.phone&&dali.phone.b.setRinging){const ring=state.dream.stage===0&&d2(dali.phone.pos,f)<70||state.dream.stage===1&&dali.clocks.every(c=>c.got)&&d2(dali.phone.pos,f)<90;dali.phone.b.setRinging(ring);if(ring){dali.ringT=(dali.ringT||0)-dt;if(dali.ringT<=0){dali.ringT=2.2;sfx.ring(d2(dali.phone.pos,f));}}}
  // Sir Boing
  for(const L of dali.lips){const dx=f.x-L.pos.x,dz=f.z-L.pos.z;if(dx*dx+dz*dz>9.5)continue;
    const v=P.vehicle;if(v&&v.kind==='bike'&&!v.air&&!v.crashed){v.air=true;v.vy=17;v.airT=0;v.flip=0;v.spin=0;v.flipArm=v.spinArm=false;v.lipBounce=true;sfx.boing();}
    else if(!v&&P.onGround&&P.vy<=0){P.vy=15;P.onGround=false;sfx.boing();floatText('Boing!');}}
  // the Lost Property Owl finds something new every game hour
}
function interactDali(){
  if(!D)return false;const f=P.pos;
  if(dali.phone&&d2(dali.phone.pos,f)<6){answerPhone();return true;}
  if(dali.venus&&d2(dali.venus.pos,f)<5){if(state.time<dali.venus.ready){toast('Every little door is empty. The Lost Property Owl is out looking for more. Try again in an hour.');}else{dali.venus.ready=state.time+1;const item=pick(['left sock','brass whistle','very small umbrella','key to somewhere else','dream sticker','half a crayon','single glove (friendly)']);state.gifts.push(item);oneShot(player,'Interact',.8);sfx.chime();toast(`The Lost Property Owl opens a little door and hands you a ${item}. Nobody has claimed it in years. A gift to give away.`);}return true;}
  if(state.dream.stage===1)for(const c of dali.clocks){if(!c.got&&d2(c.pos,f)<5){collectClock(c);return true;}}
  let best=null,bd=3.2;for(const w of dali.walkers){const d=d2(w.g.position,f);if(d<bd){bd=d;best=w;}}
  if(best){const W=best.walk;W.wait=Math.max(W.wait,4);best.g.rotation.y=Math.atan2(f.x-best.g.position.x,f.z-best.g.position.z);const sp=makeBubble(pick(SURREAL_LINES[W.type]||['...']));sp.position.y=(best.height||2.4)+.6;sp.scale.set(4.6,1.15,1);best.g.add(sp);bubbles.push({sp,n:null,life:3.6});oneShot(player,'Interact',.7);if(!W.talked){W.talked=true;addKarma(3,'chat with the dream folk');state.stats.surreal=(state.stats.surreal||0)+1;}return true;}
  return false;
}
function daliPrompt(){
  if(!D||P.vehicle)return '';const f=P.pos;
  if(dali.phone&&d2(dali.phone.pos,f)<6)return '<kbd>E</kbd>Listen to the Oracle Radio';
  if(dali.venus&&d2(dali.venus.pos,f)<5)return '<kbd>E</kbd>Ask the Lost Property Owl';
  if(state.dream.stage===1)for(const c of dali.clocks)if(!c.got&&d2(c.pos,f)<5)return '<kbd>E</kbd>Pick up the sleepy sundial';
  for(const w of dali.walkers)if(d2(w.g.position,f)<3.2)return `<kbd>E</kbd>Talk to the ${({clockhead:'sundial in pyjamas',drawerman:'letterbox man',lobsterhead:'teapot-head',eyehead:'lantern-head',mustache:'cactus-head',stilts:'stilt walker',fishhead:'goldfish',burningcoat:'candle-head'})[w.walk.type]||'dreamer'}`;
  return '';
}
function answerPhone(){
  const st=state.dream.stage;sfx.chime();
  if(st===0){modal('The Oracle Radio','The valves glow, the dial spins to a number that isn’t on it, and a velvet voice purrs from under an enormous moustache of antenna wire: "Phoenix. Seven sundials have nodded off around the city, and it has been a quarter past three for days. Carry them home to me before the whole playa sleeps in, and I will teach you to stretch a minute."','Collect the sundials',()=>{state.dream.stage=1;toast('The Dream: find the seven sleepy sundials. They show as purple marks on your map.');},'Switch it off',null);}
  else if(st===1&&dali.clocks.every(c=>c.got)){modal('The Dream, complete','"Seven yawns, safe and sound. Listen closely: a minute is only a rubber band that nobody has pulled." The valves hum, and the hum settles in your fingers. You can now stretch time: press X for slow motion. It is very good for bike stunts.','Stretch it',()=>{state.dream.stage=2;state.meltPower=true;addKarma(60,'the Dream');stuntText('Time stretcher','Press X to stretch time');for(const b of dali.eyes)b.g.scale.setScalar(1.2);});}
  else if(st===1){const n=dali.clocks.filter(c=>c.got).length;toast(`"${7-n} sundials still snoring out there, Phoenix. Look near the art, the plazas and the edges of the city."`);}
  else toast('"This is the Oracle Radio, closing down for the night. Mind the stairs." The moustache twitches and the valves go dark.');
}
function collectClock(c){
  c.got=true;state.dream.got=(state.dream.got||0)+1;oneShot(player,'PickUp',.7);sfx.chime();
  if(c.b.clock)c.b.clock.visible=false;
  const n=dali.clocks.filter(x=>x.got).length;
  if(n>=7)toast('All seven sundials gathered. The Oracle Radio is humming your name out past the Temple.');else floatText(`Sleepy sundial ${n} of 7`);
  addKarma(5,'sleepy sundial');
}
function dreamText(){const s=state.dream;if(s.stage===0)return null;if(s.stage===1){const n=dali.clocks.filter(c=>c.got).length;return n>=7?'All sundials found. Take them to the Oracle Radio out past the Temple at 11:30.':`Find the sleepy sundials: ${n} of 7. They are purple on your map.`;}return null;}

// ================= clouds =================
let cloudMesh=null,lowClouds=null;
function cloudTexture(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  for(let i=0;i<22;i++){const x=R(60,196),y=R(80,180),r=R(30,70);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}
  return new THREE.CanvasTexture(c);}
// ================= mountains =================
// Three rings of ranges. Each is a grid from the playa edge up to a ridge line made of ridged noise, cut by gullies.
// Colors are baked per vertex (alluvial fans at the foot, dark rock, pale bands near the top); light and haze are live:
// the sun direction, sun color, sky light and the haze color all come from envUpdate, so the ranges glow gold at sunset
// and fade blue into the distance. Own deterministic noise (no rnd), so the seeded world is untouched.
const MOUNT={mats:[],U:{uSun:{value:new THREE.Vector3(0,1,0)},uSunCol:{value:new THREE.Color(1,1,1)},uAmb:{value:new THREE.Color(.5,.5,.5)},uHaze:{value:new THREE.Color(.7,.8,.9)},uDust:{value:0}}};
function buildMountains(){
  const hh=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  const vn=x=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hh(i)*(1-u)+hh(i+1)*u;};
  const ridged=(x,oct)=>{let s=0,a=.5,f=1;for(let o=0;o<oct;o++){const v=1-Math.abs(vn(x*f+o*17.3)*2-1);s+=v*v*a;a*=.5;f*=2.07;}return s;};
  const layers=[{r:2750,depth:480,h0:60,h1:260,seed:3.1,haze:.12,alb:[.46,.35,.27]},{r:3350,depth:600,h0:150,h1:470,seed:9.7,haze:.34,alb:[.42,.35,.32]},{r:4100,depth:760,h0:280,h1:720,seed:21.4,haze:.56,alb:[.38,.36,.4]}];
  const VS=`attribute vec3 color;varying vec3 vC;varying vec3 vN;varying float vH;varying float vT;attribute float aT;
void main(){vC=color;vN=normalize(normal);vH=position.y;vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const FS=`uniform vec3 uSun,uSunCol,uAmb,uHaze;uniform float uDust,uHazeAmt;varying vec3 vC;varying vec3 vN;varying float vH;varying float vT;
void main(){vec3 n=normalize(vN);float l=max(dot(n,normalize(uSun)),0.);float wrap=max(dot(n,normalize(uSun))*.5+.5,0.);
vec3 c=vC*(uSunCol*(l*.85+wrap*.15)+uAmb*(.55+.45*n.y));
float haze=clamp(uHazeAmt+(1.-vT)*.22,0.,1.);haze=mix(haze,1.,uDust);
c=mix(c,uHaze,haze);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  layers.forEach((L,li)=>{
    const N=li===0?900:720,M=14,pos=[],col=[],tt=[],idx=[];
    // u = 0..1 around the circle; the noise does not wrap, so the last 10 degrees blend into the first (no cliff due east)
    const ridgeAt=u=>{const x=u*60+L.seed*10;let h=ridged(x*.55,4)*1.05+vn(x*.17+L.seed)*.7;h=Math.pow(Math.max(0,h-.18),1.25);
      // a few gaps and low saddles so the ranges are not one wall
      h*=.35+.65*Math.min(1,Math.max(0,vn(u*9+L.seed*3)*1.6-.15));return L.h0+h*(L.h1-L.h0)*1.15;};
    const cell=(u,j)=>{const x=u*60+L.seed*10,H=ridgeAt(u),t=j/M;
        // the face: concave foot (alluvial fan), steep middle, rounded crest; gullies carve the middle rows
        const prof=Math.pow(t,1.6)*.75+Math.pow(t,6)*.25;const gul=(1-Math.abs(vn(x*7.5+j*.15)*2-1));const cut=Math.sin(t*Math.PI)*gul*.14;
        const y=-20+(H+20)*Math.max(0,prof-cut);const rr=L.r+L.depth*(1-t)*(.9+.2*vn(x*3+j))*-1+L.depth;
        // albedo: pale fans at the foot, darker rock above, a light band, dusty crest; a little noise
        const band=Math.sin(y*.045+vn(x*2)*3)*.5+.5,fan=1-Math.min(1,t*2.2),rock=.78+vn(x*11+j*.7)*.3;
        const k=(fan*.32+.68)*rock*(1-band*.12)+(t>.85?.05:0);return [y,rr,L.alb[0]*k*(1+fan*.15),L.alb[1]*k*(1+fan*.12),L.alb[2]*k*(1+fan*.05)];};
    for(let i=0;i<=N;i++){const u=i/N,a=u*TAU,ca=Math.cos(a),sa=Math.sin(a);const w=clamp((u-35/36)*36,0,1),bw=w*w*(3-2*w);
      for(let j=0;j<=M;j++){const t=j/M;let c=cell(u,j);if(bw>0){const d=cell(u-1,j);c=c.map((v,q)=>lerp(v,d[q],bw));}
        pos.push(ca*c[1],c[0],sa*c[1]);tt.push(t);col.push(c[2],c[3],c[4]);}}
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=(i+1)*(M+1)+j;idx.push(a,a+1,b,b,a+1,b+1);}
    // close the top so you never see through the back from the air
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('aT',new THREE.Float32BufferAttribute(tt,1));g.setIndex(idx);g.computeVertexNormals();
    // normals point toward the basin (the side the city sees)
    const nr=g.attributes.normal;for(let v=0;v<nr.count;v++){const px=g.attributes.position.getX(v),pz=g.attributes.position.getZ(v);if(nr.getX(v)*px+nr.getZ(v)*pz>0)nr.setXYZ(v,-nr.getX(v),-nr.getY(v),-nr.getZ(v));}
    const m=new THREE.ShaderMaterial({uniforms:Object.assign({},MOUNT.U,{uHazeAmt:{value:L.haze}},LOOKS.OLD?{}:SKYP.MOUNTAIN.uniforms),vertexShader:LOOKS.OLD?VS:SKYP.MOUNTAIN.vertex,fragmentShader:LOOKS.OLD?FS:SKYP.MOUNTAIN.fragment,side:THREE.DoubleSide,fog:false});
    MOUNT.mats.push(m);const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=-1-li;scene.add(mesh);
  });
  mountMat=null; // the old single ridge is gone; envUpdate drives MOUNT.U instead
}
// ================= clouds =================
// a cauliflower cloud: many small soft puffs with a flatter base, crisp enough to read as a cloud, not a blur
function cloudTexture2(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');const rr=mulberry32(4242);
  for(let i=0;i<70;i++){const t=rr();const x=40+rr()*176,y=150-Math.pow(rr(),.7)*95*(1-Math.abs(x-128)/150),r=14+rr()*30*(1-t*.4);
    const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(.55,'rgba(255,255,255,.75)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}
  g.globalCompositeOperation='destination-out';const fl=g.createLinearGradient(0,150,0,190);fl.addColorStop(0,'rgba(0,0,0,0)');fl.addColorStop(1,'rgba(0,0,0,1)');g.fillStyle=fl;g.fillRect(0,150,256,106);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t;}
function buildClouds(){
  const N=460;const base=new THREE.PlaneGeometry(1,1);const geo=new THREE.InstancedBufferGeometry();geo.index=base.index;geo.setAttribute('position',base.attributes.position);geo.setAttribute('uv',base.attributes.uv);
  const off=new Float32Array(N*3),sc=new Float32Array(N),rot=new Float32Array(N),sh=new Float32Array(N);let i=0;
  while(i<N){const cx=R(-3400,3400),cz=R(-3400,3400),cy=R(560,760);const k=4+Math.floor(rnd()*8);for(let j=0;j<k&&i<N;j++,i++){off[i*3]=cx+R(-160,160);off[i*3+1]=cy+R(-30,40);off[i*3+2]=cz+R(-110,110);sc[i]=R(110,240);rot[i]=R(0,TAU);sh[i]=R(.8,1);}}
  const ia=(a,n)=>new THREE.InstancedBufferAttribute(a,n);geo.setAttribute('aOff',ia(off,3));geo.setAttribute('aScale',ia(sc,1));geo.setAttribute('aRot',ia(rot,1));geo.setAttribute('aShade',ia(sh,1));geo.instanceCount=N;
  cloudTexture(); // still called: it draws from the seeded rnd, and the world after it must stay the same
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:cloudTexture2()},uColor:{value:new THREE.Color(1,1,1)},uShadow:{value:new THREE.Color(.7,.74,.82)},uOpacity:{value:.9},uSunV:{value:new THREE.Vector3(0,1,0)},uGlow:{value:new THREE.Color(1,.9,.7)}},transparent:true,depthWrite:false,
    vertexShader:'attribute vec3 aOff;attribute float aScale;attribute float aRot;attribute float aShade;varying vec2 vUv;varying float vFade;varying float vShade;varying vec3 vView;void main(){vUv=uv;vShade=aShade;vec4 mv=viewMatrix*vec4(aOff,1.);float c=cos(aRot*.1),s=sin(aRot*.1);vec2 q=vec2(position.x*1.6,position.y);mv.xy+=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*aScale;vView=mv.xyz;float d=-mv.z;vFade=smoothstep(25.,180.,d)*(1.-smoothstep(3800.,5600.,d));gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D map;uniform vec3 uColor;uniform vec3 uShadow;uniform vec3 uSunV;uniform vec3 uGlow;uniform float uOpacity;varying vec2 vUv;varying float vFade;varying float vShade;varying vec3 vView;void main(){vec4 t=texture2D(map,vUv);float a=t.a*vFade*uOpacity;if(a<.01)discard;float top=clamp((vUv.y-.25)*1.6,0.,1.);vec3 col=mix(uShadow,uColor,top*vShade*(.75+.25*t.a));float fw=pow(max(dot(normalize(vView),uSunV),0.),5.);col+=uGlow*fw*(.35+(1.-t.a)*1.6);gl_FragColor=vec4(col,min(a,1.));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  cloudMesh=new THREE.Mesh(geo,m);cloudMesh.frustumCulled=false;cloudMesh.renderOrder=3;scene.add(cloudMesh);if(!LOOKS.OLD)lowClouds=AF.deck(scene,cloudMesh);
}
const CLD={day:new THREE.Color(1.05,1.05,1.08),dayS:new THREE.Color(.68,.72,.82),dusk:new THREE.Color(1.15,.7,.5),duskS:new THREE.Color(.45,.35,.5),night:new THREE.Color(.1,.11,.17),nightS:new THREE.Color(.04,.045,.08)};
const _sunV=new THREE.Vector3();
function updateClouds(day,dusk,dust){if(!cloudMesh)return;const u=cloudMesh.material.uniforms;u.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);u.uGlow.value.setRGB(.55+dusk*.7,.5+dusk*.15,.42-dusk*.2).multiplyScalar(Math.max(day,dusk)*(1-dust));u.uColor.value.copy(CLD.night).lerp(CLD.day,day).lerp(CLD.dusk,dusk*.7);u.uShadow.value.copy(CLD.nightS).lerp(CLD.dayS,day).lerp(CLD.duskS,dusk*.7);u.uOpacity.value=(.55+day*.35)*(1-Math.min(1,dust*(FIRE?1.2:.8)));if(!LOOKS.OLD)SKYP.clouds(LOOKS.E,u.uColor.value,u.uShadow.value,u.uGlow.value);if(lowClouds)lowClouds(camera.position.y);}

// ================= airplane, airport =================
function buildPlane(){
  if(!LOOKS.OLD){const p=AF.plane({glow:glowMats,neon});shadowAll(p.g);return p;}
  const g=new THREE.Group();const white=mat(0xf2f0ea,{roughness:.35,metalness:.25}),red=mat(0xc8463a,{roughness:.4}),dark=mat(0x22262c,{roughness:.15,metalness:.3}),blk=mat(0x161616);
  const f=M(G.cyl,white,1.3,13,1.3,0,2.4,0);f.rotation.x=Math.PI/2;g.add(f);
  const nose=M(G.cone6,white,1.3,2.6,1.3,0,2.4,7.8);nose.rotation.x=Math.PI/2;g.add(nose);
  const tail=M(G.cone6,white,1.3,3.4,1.3,0,2.6,-8.2);tail.rotation.x=-Math.PI/2;g.add(tail);
  for(const sx of[-1,1]){g.add(M(G.box,red,.06,.4,12.4,sx*1.28,2.5,0));for(let k=0;k<5;k++)g.add(M(G.box,dark,.06,.5,.7,sx*1.27,3,-3.6+k*1.6));}
  g.add(M(G.box,white,18,.24,2.7,0,3.75,1),M(G.box,red,.6,.26,2.72,-8.7,3.75,1),M(G.box,red,.6,.26,2.72,8.7,3.75,1));
  for(const sx of[-1,1]){const st=M(G.cyl,dark,.06,3.2,.06,sx*2.8,2.8,1.2);st.rotation.z=sx*1.1;g.add(st);}
  g.add(M(G.box,red,.22,2.8,2.4,0,4.3,-7.6),M(G.box,white,6,.16,1.5,0,2.9,-7.8));
  g.add(M(G.box,dark,1.6,.9,1.6,0,3.3,5.4));
  const door=M(G.box,blk,.08,1.7,1.3,-1.33,2.3,-2.2);g.add(door);
  for(const [x,z] of[[-1.7,2.6],[1.7,2.6],[0,6.6]]){const w=M(G.cyl,blk,.42,.3,.42,x,.42,z);w.rotation.z=Math.PI/2;g.add(w,M(G.box,dark,.1,1.2,.1,x,1,z));}
  const prop=new THREE.Group();prop.position.set(0,2.4,9.25);prop.add(M(G.sph,red,.3,.3,.3),M(G.box,dark,.22,3.4,.08),M(G.box,dark,3.4,.22,.08));g.add(prop);
  shadowAll(g);return{g,prop};
}
const airport={};
function buildAirport(){
  const h=4.8;const a=h/12*TAU;const dir=new THREE.Vector3(Math.sin(a),0,-Math.cos(a));
  const oldRunway=()=>{const c=document.createElement('canvas');c.width=64;c.height=512;const x=c.getContext('2d');x.fillStyle='#7d776c';x.fillRect(0,0,64,512);x.fillStyle='#f2efe8';for(let y=10;y<512;y+=48)x.fillRect(29,y,6,26);x.fillRect(3,0,4,512);x.fillRect(57,0,4,512);return new THREE.CanvasTexture(c);};
  const tex=LOOKS.OLD?oldRunway():AF.runwayTex();tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const run=new THREE.Mesh(new THREE.PlaneGeometry(22,190),new THREE.MeshStandardMaterial({map:tex,roughness:.9}));run.rotation.x=-Math.PI/2;run.rotation.z=-a;
  const mid=dir.clone().multiplyScalar(560);run.position.set(mid.x,.04,mid.z);run.receiveShadow=true;scene.add(run);
  airport.dir=dir;airport.heading=Math.atan2(dir.x,dir.z);airport.park=dir.clone().multiplyScalar(478);
  const pl=buildPlane();pl.g.position.copy(airport.park);pl.g.rotation.order='YXZ';pl.g.rotation.y=airport.heading;scene.add(pl.g);airport.plane=pl;
  const amb=buildPlane();amb.g.visible=false;amb.g.rotation.order='YXZ';scene.add(amb.g);ambientSky.plane=amb;
  // windsock, hangar shade and sign
  const side=new THREE.Vector3(dir.z,0,-dir.x);const ws=airport.park.clone().addScaledVector(side,16);
  const wg=new THREE.Group();wg.add(M(G.cyl,mat(0x9a9ea3,{metalness:.7}),.07,6,.07,0,3,0));const sock=M(G.cone6,mat(0xff6b35,{roughness:.8}),.45,2.4,.45,0,5.6,1.2);sock.rotation.x=Math.PI/2;if(LOOKS.OLD)wg.add(sock);place({g:wg,obs:[[0,0,LOOKS.OLD?.3:1.05]]},ws.x,ws.z,R(0,TAU));
  const hp=airport.park.clone().addScaledVector(side,-22);const hs=shade(14,10);place(hs,hp.x,hp.z,airport.heading);
  const signTex=(()=>{const c2=document.createElement('canvas');c2.width=512;c2.height=128;const g2=c2.getContext('2d');g2.fillStyle='#14202c';g2.fillRect(0,0,512,128);g2.strokeStyle='#46f1ff';g2.lineWidth=8;g2.strokeRect(6,6,500,116);g2.fillStyle='#eaf6ff';g2.font='800 46px Rubik, system-ui, sans-serif';g2.textAlign='center';g2.textBaseline='middle';g2.fillText('PLAYA AIRPORT',256,50);g2.font='600 26px Rubik, system-ui, sans-serif';g2.fillText('jump plane · skydives all day',256,94);const t=new THREE.CanvasTexture(c2);t.colorSpace=THREE.SRGBColorSpace;return t;})();
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(6,1.5),new THREE.MeshBasicMaterial({map:signTex,side:THREE.DoubleSide}));const sp=airport.park.clone().addScaledVector(dir,-14).addScaledVector(side,-8);sign.position.set(sp.x,3.6,sp.z);sign.rotation.y=airport.heading+Math.PI;scene.add(sign);
  if(!LOOKS.OLD)AF.dress(scene,{dir,park:airport.park,heading:airport.heading,sock:ws,hangar:hp},{glow:glowMats,neon});
  airport.pilotPos=airport.park.clone().addScaledVector(side,-4.5).addScaledVector(dir,-3);
}

// ================= flight: only Phoenix has wings (Rangers chase with jetpacks, see updateJetpack) =================
const _fv=new THREE.Vector3();
P.fv=new THREE.Vector3();
let flyHint=false,trailT=0,flyCheerT=0;
function toggleFly(){
  if(P.ride||P.struggle)return;if(FC.key())return; // in a car, V flies the car (flycar.js)
  // no folding or spreading wings while a Ranger has hold of them
  if(jailed()&&!P.flying){toast('The Rangers asked you to keep your wings folded in the pen.');return;}
  // V lands: high up, Phoenix glides down and touches down softly (folding there was a burn-up fall: REVIEW 5); V again keeps flying
  if(P.flying){if(P.landing){P.landing=false;floatText('Wings out');return;}
    if(P.pos.y-groundHeight(P.pos.x,P.pos.z)>7){P.landing=true;floatText('Gliding down to land');return;}
    P.flying=false;P.vy=Math.min(0,P.fv.y);P.onGround=false;floatText('Wings folded');return;}
  if(P.hidden)leaveHide(); // out of the porta-potty first, or he flies off invisible and still "hidden" (REVIEW 24)
  // flying out of a drop-plane skydive still counts as landing from the drop (starter blaster, Ranger grace) once Phoenix touches down
  if(P.sky){if(P.sky.canopy)disposeCharacter(P.sky.canopy);P.fv.copy(P.sky.vel);if(P.sky.drop)P.dropPending={first:!!P.sky.first};P.sky=null;}
  else if(P.vehicle){if(turboHigh(P.vehicle)){bailOut();return;}exitVehicle();}
  P.flying=true;P.landing=false;P.sitting=false;P.dancing=false;if(P.fv.lengthSq()<1)P.fv.set(0,7,0);sfx.whoosh(0);
  if(!flyHint){flyHint=true;toast('Phoenix spreads his wings. Space to rise, C to dive, Shift to blaze across the sky. V to glide down.');}
  for(let i=0;i<crowdN;i++){if((cX[i]-P.pos.x)**2+(cZ[i]-P.pos.z)**2<900)crowdCheer(i,3);}
}
const TR_N=700;const trPos=new Float32Array(TR_N*3),trCol=new Float32Array(TR_N*3),trLife=new Float32Array(TR_N),trVel=new Float32Array(TR_N*3);let trCur=0,trGeo=null;
function initTrail(){trGeo=new THREE.BufferGeometry();trGeo.setAttribute('position',new THREE.BufferAttribute(trPos,3));trGeo.setAttribute('color',new THREE.BufferAttribute(trCol,3));const pts=new THREE.Points(trGeo,new THREE.PointsMaterial({size:LOOKS.OLD?.45:.13,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));pts.frustumCulled=false;scene.add(nap(pts,trLife));}
function emitTrail(x,y,z,k){if(FIRE){const r=Math.random;VFX.ember(x+r()*.5-.25,y+r()*.5-.25,z+r()*.5-.25,r()*1.2-.6,.3+r()*1.3,r()*1.2-.6,(.6+r()*.5)*k,.045+r()*.05);return;}if(!trGeo)return;const i=trCur;trCur=(trCur+1)%TR_N;trPos[i*3]=x+R(-.25,.25);trPos[i*3+1]=y+R(-.25,.25);trPos[i*3+2]=z+R(-.25,.25);trVel[i*3]=R(-.6,.6);trVel[i*3+1]=R(.2,1.4);trVel[i*3+2]=R(-.6,.6);trLife[i]=R(.5,.9)*k;}
function updateTrail(dt){if(!trGeo||FIRE)return;for(let i=0;i<TR_N;i++){if(trLife[i]<=0){trCol[i*3]=trCol[i*3+1]=trCol[i*3+2]=0;continue;}trLife[i]-=dt;const l=Math.max(0,trLife[i]);for(let j=0;j<3;j++)trPos[i*3+j]+=trVel[i*3+j]*dt;trCol[i*3]=2.2*Math.min(1,l*2);trCol[i*3+1]=1.3*l*l;trCol[i*3+2]=.3*Math.max(0,l-.5);}trGeo.attributes.position.needsUpdate=true;trGeo.attributes.color.needsUpdate=true;}
function updateFlight(dt,inp){
  if(P.struggle){ // grabbed in mid-air: hang there, flapping, until Phoenix breaks free or the Ranger wins
    P.fv.set(0,0,0);player.g.rotation.order='YXZ';player.g.rotation.x=lerp(player.g.rotation.x,0,Math.min(1,dt*6));
    play(player,'Jump_Idle',.25);player.mixer.update(dt);if(player.wings)player.wings.rotation.x=-.2+Math.sin(performance.now()*.024)*.4;return;}
  const cp=Math.cos(camPitch),sp=Math.sin(camPitch);
  const fx=-Math.sin(camYaw)*cp,fy=-sp*.9,fz=-Math.cos(camYaw)*cp,rx=Math.cos(camYaw),rz=-Math.sin(camYaw);
  let ix=0,iy=0,iz=0;const fwdA=(inp.fwd?1:0)-(inp.back?1:0)-touch.jy,sideA=(inp.right?1:0)-(inp.left?1:0)+touch.jx;
  ix+=fx*fwdA+rx*sideA;iy+=fy*fwdA;iz+=fz*fwdA+rz*sideA;
  if(keys.Space||touch.jump)iy+=1;if(keys.KeyC||keys.ControlLeft)iy-=1;
  if(P.landing){if(keys.Space||touch.jump)P.landing=false;else iy=-1.2;} // gliding down to land: steer with WASD, Space flies on
  const len=Math.hypot(ix,iy,iz);const top=P.landing?9:(inp.boost?46:19)*(dry()?WATER.slow:1);
  if(len>.05)_fv.set(ix/len,iy/len,iz/len).multiplyScalar(top*Math.min(1,len));else _fv.set(0,Math.sin(performance.now()*.002)*.4,0);
  if(P.landing){const hh=P.pos.y-groundHeight(P.pos.x,P.pos.z);_fv.y-=9*(clamp((hh/60)**2,1,40)-1);}   // a glide sinks faster the higher it starts: about 7 s from 60 m, 11 s from the cloud couch
  P.fv.lerp(_fv,Math.min(1,dt*(inp.boost?1.6:2.4)));
  P.pos.addScaledVector(P.fv,dt);P.pos.y=Math.min(P.pos.y,2600);
  if(P.pos.y<4)collide(P.pos,.45,true);else if(fenceClamp(P.pos,.45,60*dt,P.fv))fenceMsg(); // the fence goes all the way up
  const gh=groundHeight(P.pos.x,P.pos.z);
  if(P.pos.y<=gh){P.pos.y=gh;if(P.fv.y<=0&&!(keys.Space||touch.jump)){P.flying=false;P.landing=false;P.vy=0;P.onGround=true;P.fv.set(0,0,0);oneShot(player,'Jump_Land',.5);for(let i=0;i<8;i++)emitPuff(P.pos.x+R(-1,1),P.pos.z+R(-1,1),1,.3);return;}P.fv.y=Math.max(0,P.fv.y);}
  const hs=Math.hypot(P.fv.x,P.fv.z);
  if(hs>1)P.heading=lerpAngle(P.heading,Math.atan2(P.fv.x,P.fv.z),Math.min(1,dt*6));
  player.g.rotation.order='YXZ';player.g.rotation.y=P.heading;
  player.g.rotation.x=lerp(player.g.rotation.x,clamp(hs/46,0,1)*1.3-clamp(P.fv.y/40,-.4,.4)*.5,Math.min(1,dt*4));
  player.g.rotation.z=lerp(player.g.rotation.z,-sideA*.35,Math.min(1,dt*4));
  play(player,'Jump_Idle',.25);player.mixer.update(dt);
  if(player.wings){const t=performance.now()*.001;player.wings.rotation.x=-.2+Math.sin(t*(inp.boost?20:11))*.32;player.wings.scale.setScalar(lerp(player.wings.scale.x,1.35,dt*3));}
  trailT-=dt;if(trailT<=0){trailT=inp.boost?.008:.02;for(const s2 of[-1,1]){const bx=P.pos.x-Math.sin(P.heading)*.6+Math.cos(P.heading)*s2*.7,bz=P.pos.z-Math.cos(P.heading)*.6-Math.sin(P.heading)*s2*.7;emitTrail(bx,P.pos.y+1.5,bz,inp.boost?1.5:1);}}
  flyCheerT-=dt;if(flyCheerT<=0&&P.pos.y<30){flyCheerT=.6;for(let i=0;i<crowdN;i++){if((cX[i]-P.pos.x)**2+(cZ[i]-P.pos.z)**2<400)crowdCheer(i,2.5);}}
}
function resetPose(){player.g.rotation.x=lerp(player.g.rotation.x,0,.3);player.g.rotation.z=lerp(player.g.rotation.z,0,.3);if(player.wings){player.wings.scale.setScalar(lerp(player.wings.scale.x,1,.1));player.wings.rotation.x=lerp(player.wings.rotation.x,-.2,.1);}}

// ================= jump plane & skydiving =================
function makeCanopy(){
  const g=new THREE.Group();const cols=[0xff3b3b,0xff9a2e,0xffe53b,0x3bd36b,0x3b9dff,0x9b6bff,0xff4fa8];const sh=pick([0,1,2,3]);
  for(let i=0;i<7;i++){const a=(i-3)/3*.75;const cell=M(G.box,mat(cols[(i+sh)%7],{roughness:.7,side:THREE.DoubleSide}),1.3,.35,3.4,Math.sin(a)*4.6,Math.cos(a)*4.6,0);cell.rotation.z=-a;g.add(cell);}
  const lp=[];for(let i=0;i<7;i+=2){const a=(i-3)/3*.75;lp.push(0,0,0,Math.sin(a)*4.6,Math.cos(a)*4.6-.2,1.4,0,0,0,Math.sin(a)*4.6,Math.cos(a)*4.6-.2,-1.4);}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));const ln=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0x333333}));ln.userData.cGeo=ln.userData.cMat=1;g.add(ln);
  shadowAll(g);return g;
}
// the airport plane is the only way back into the sky: you fly it yourself, take off from the runway,
// then it handles exactly like the drop plane (updateDropRide) until you jump
function boardPlane(){
  if(P.ride||airport.busy)return;
  clearAir();if(P.hidden)leaveHide&&leaveHide(true);
  const ap=airport.plane;airport.busy=true;airport.auto=null;
  const h=airport.heading,dir=new THREE.Vector3(Math.sin(h),0,Math.cos(h));
  ap.g.position.copy(airport.park);ap.g.rotation.set(0,h,0);
  const pl={g:ap.g,door:null,doorOff:new THREE.Vector3(-1.3,2.3,-2.2),update:dt=>{ap.prop.rotation.z+=dt*40;}};
  drop.active={t:0,dir,side:new THREE.Vector3(-dir.z,0,dir.x),start:ap.g.position.clone(),pos:ap.g.position.clone(),speed:0,vy:0,bank:0,heading:h,first:false,len:2500,divers:0,nextDiver:2,airport:true,takeoff:true,ground:airport.park.y,pl};
  P.ride={drop:true,airport:true,pos:ap.g.position,heading:h,speed:0,vy:0,bank:0,t:0};player.g.visible=false;
  camYaw=h+Math.PI;camPitch=.2;
  if(state.weapon&&W.gun)W.gun.g.visible=false;
  if(!touch.on&&canvas.requestPointerLock){try{const pr=canvas.requestPointerLock();if(pr&&pr.catch)pr.catch(()=>{});}catch(_){}}
  toast('Phoenix climbs into the pilot seat. Full throttle down the runway! Once you are up, A/D or the mouse to steer, W faster, S slower, Space to jump.');sfx.chime();
}
function parkAirportPlane(){const pl=airport.plane;airport.auto=null;airport.busy=false;pl.g.position.copy(airport.park);pl.g.rotation.set(0,airport.heading,0);}
function jumpOut(){if(P.ride&&P.ride.drop&&drop.active)dropJump();}
function updatePlaneAuto(dt){
  const A=airport.auto;if(!A)return;const pl=airport.plane;A.t+=dt;
  pl.g.position.x+=Math.sin(A.heading)*A.speed*dt;pl.g.position.z+=Math.cos(A.heading)*A.speed*dt;pl.prop.rotation.z+=dt*40;A.heading+=.05*dt;pl.g.rotation.y=A.heading;
  if(A.t>45)parkAirportPlane();
}
function updateSkydive(dt,inp){
  const S=P.sky,v=S.vel;S.t+=dt;const gh=groundHeight(P.pos.x,P.pos.z);const agl=P.pos.y-gh;S.top=Math.max(S.top,P.pos.y);
  const turn=(inp.left?1:0)-(inp.right?1:0)-touch.jx;
  const look=camYaw+Math.PI;const steer=inp.fwd||touch.jy<-.5;
  // first mission: hands off the controls and the skydive drifts toward the Stone Stadium
  let asH=null,asD=0;if(state.quest===0&&STADIUM.S&&!steer&&!turn&&!inp.back){const dx=STADIUM.pos.x-P.pos.x,dz=STADIUM.pos.z-P.pos.z;asD=Math.hypot(dx,dz);if(asD<420&&asD>2)asH=Math.atan2(dx,dz);}
  if(!S.canopy){
    if(asH!==null)S.heading=lerpAngle(S.heading,asH,Math.min(1,dt*2));
    if(steer)S.heading=lerpAngle(S.heading,look,Math.min(1,dt*2.2));
    S.heading+=turn*1.5*dt;const dive=steer&&camPitch>.55;const track=steer?(dive?16:30):inp.back?-4:asH!==null?clamp(asD*.35,0,30):4;const term=dive?82:steer?58:52;
    v.y-=9.8*dt;if(v.y<-term)v.y=lerp(v.y,-term,Math.min(1,dt*2));
    v.x=lerp(v.x,Math.sin(S.heading)*track,Math.min(1,dt*.9));v.z=lerp(v.z,Math.cos(S.heading)*track,Math.min(1,dt*.9));
    if(S.keep>0){S.keep-=dt;v.x=S.kx;v.z=S.kz;} // the Homeward Cannon (fort.js) carries Phoenix all the way to camp
    player.g.rotation.order='YXZ';player.g.rotation.y=S.heading;
    const pose=v.y>0?.2:dive?1.05:steer?1.3:1.5;
    player.g.rotation.x=lerp(player.g.rotation.x,pose,Math.min(1,dt*3));player.g.rotation.z=lerp(player.g.rotation.z,-turn*.45+Math.sin(S.t*7)*.03,dt*3);
    const rising=v.y>0;
    if(!rising&&((inp.jumpEdge&&agl>25)||agl<110))openChute();
  }else{
    if(steer)S.heading=lerpAngle(S.heading,look,Math.min(1,dt*1.2));else if(asH!==null)S.heading=lerpAngle(S.heading,asH,Math.min(1,dt*1.5));
    S.heading+=turn*1.1*dt;const glide=steer?15:inp.back?4:asH!==null?clamp(asD*.3,0,15):10,desc=steer?7.5:inp.back?2.4:4.8;
    v.x=lerp(v.x,Math.sin(S.heading)*glide,Math.min(1,dt*1.2));v.z=lerp(v.z,Math.cos(S.heading)*glide,Math.min(1,dt*1.2));v.y=lerp(v.y,-desc,Math.min(1,dt*1.5));
    player.g.rotation.y=S.heading;player.g.rotation.x=lerp(player.g.rotation.x,.08,Math.min(1,dt*3));player.g.rotation.z=lerp(player.g.rotation.z,-turn*.25,dt*2);
    S.canopy.position.set(P.pos.x,P.pos.y+1.75,P.pos.z);S.canopy.rotation.set(Math.sin(S.t*1.3)*.05,S.heading,-turn*.3);
    if(S.gl&&S.gl.update)S.gl.update(dt,S.t,{night,speed:glide});
  }
  play(player,'Jump_Idle',.3);player.mixer.update(dt);
  P.pos.addScaledVector(v,dt);if(P.pos.y<6)collide(P.pos,.45,true);
  // a jump from outside the fence drifts back in (at most 60 m/s, never a jump cut) and turns toward the city
  if(fenceClamp(P.pos,.45,60*dt,v)){S.heading=lerpAngle(S.heading,Math.atan2(-P.pos.x,-P.pos.z),Math.min(1,dt*1.5));fenceMsg();}
  if(P.pos.y<=groundHeight(P.pos.x,P.pos.z))landSkydive();
}
function openChute(){const S=P.sky;if(S.canopy)return;
  const kind=state.glider||'parachute';
  if(PR&&PR.buildGlider){const gl=PR.buildGlider(kind);shadowAll(gl.g);S.canopy=new THREE.Group();S.canopy.add(gl.g);S.gl=gl;}
  else S.canopy=makeCanopy();
  scene.add(S.canopy);S.freefall=S.t;S.vel.y*=.25;sfx.whoosh(0);floatText(kind==='parachute'?'Canopy open':'Glider out');}
// ================= the Stone Stadium =================
const stadDyn=[];
function buildStoneStadium(){
  let S;try{S=buildStadium({neon,glowMap,
    onKick(power,lp){const w=stadWorld(lp.x,lp.z);const d=d2(w,P.pos);if(d>90||!audio.ctx)return;const v=Math.min(.32,power*.4)*(1-d/90);sfx.tone(55+R(0,25),.22,'triangle',v);sfx.tone(110+R(0,30),.08,'square',v*.25);},
    onPlayerKick(power){sfx.tone(70,.22,'triangle',.3);sfx.tone(150,.1,'square',.08);},
    // GOAL toasts only in the stadium, or during the Stone Cup missions
    onGoal(e){EC.onGoal(e);ST.onGoal(e);FR.onGoal(e);const qid=QUESTS[state.quest]&&QUESTS[state.quest].id;const near=inStadium(focusPos(),6)||/^(match|final)$/.test(qid)&&d2(focusPos(),STADIUM.pos)<160;if(near){toast(e.byPhoenix?`GOAL by PHOENIX for the ${e.team.name}! ${e.score[0]} : ${e.score[1]}`:`GOAL! ${e.scorer} scores for the ${e.team.name}. ${e.score[0]} : ${e.score[1]}`);sfx.chime();for(let i=0;i<6;i++)setTimeout(()=>sfx.tone(392+i*98,.3,'sawtooth',.06),i*90);}
      if(e.byPhoenix){addKarma(15,'stone cup goal');stuntText('GOOOAL!','Phoenix scores in the Stone Cup');}},
  });}catch(e){console.warn('stadium failed',e);return;}
  S.root.position.set(STADIUM.pos.x,0,STADIUM.pos.z);S.root.rotation.y=STADIUM.rot;scene.add(S.root);S.root.updateMatrixWorld(true);{const l=[];S.root.traverse(o=>{if(o.isLight||o.isLamp)l.push(o);});for(const o of l)scene.attach(o);}
  const c=Math.cos(STADIUM.rot),sn=Math.sin(STADIUM.rot);
  for(const [lx,lz,r] of S.obstacles)obstacles.push({x:STADIUM.pos.x+lx*c+lz*sn,z:STADIUM.pos.z-lx*sn+lz*c,r,stadium:true});
  // players + ball push Phoenix around (they move, so they live in dynObs with a proxy object)
  const mk=(r)=>{const o={x:0,z:0,r,lx:0,lz:0,b:{g:{position:new THREE.Vector3(),rotation:{y:0}}}};dynObs.push(o);stadDyn.push(o);return o;};
  for(const p of S.players)p.obs=mk(.95*p.scale);S.ball.obs=mk(STAD_BALL_R);
  STADIUM.S=S;
}
let stadAcc=0;
function updateStadium(dt){
  const S=STADIUM.S;if(!S)return;
  const d=d2(focusPos(),STADIUM.pos);const near=d<420||(P.ride&&P.ride.drop)||P.sky;
  if(d>220&&(S.score[0]||S.score[1])&&!/^(match|final)$/.test(QUESTS[state.quest]&&QUESTS[state.quest].id))S.score[0]=S.score[1]=0; // a new game when Phoenix comes back
  S.root.visible=d<1400;
  if(!near){stadAcc+=dt;if(stadAcc<.25)return;dt=stadAcc;stadAcc=0;}
  const l=stadLocal(P.pos.x,P.pos.z);const c=Math.cos(STADIUM.rot),sn=Math.sin(STADIUM.rot);
  const onFoot=!P.vehicle&&!P.sky&&!P.ride&&!P.flying&&!P.hidden&&P.pos.y<1.5&&S.inPitch(l.x,l.z,3);
  const lvx=P.vel.x*c-P.vel.z*sn,lvz=P.vel.x*sn+P.vel.z*c;
  S.update(dt,{t:performance.now()*.001,night,near,player:{x:l.x,z:l.z,vx:lvx,vz:lvz,onFoot}});
  for(const p of S.players){const w=stadWorld(p.pos.x,p.pos.z);p.obs.b.g.position.set(w.x,0,w.z);p.obs.x=w.x;p.obs.z=w.z;}
  {const w=stadWorld(S.ball.p.x,S.ball.p.z);S.ball.obs.b.g.position.set(w.x,0,w.z);S.ball.obs.x=w.x;S.ball.obs.z=w.z;}
}
// ================= hearts: falls on foot hurt; three hearts, then Phoenix burns up and rises again at camp =================
const HEART_MAX=3,FALL_SAFE=7;
function fallHearts(h){return h<FALL_SAFE?0:h<14?1:h<22?2:3;} // 7 m+ = 1 heart, 14 m+ = 2, 22 m+ = all three
// red screen edges and a bump on the hearts
function hurtFlash(){
  const fl=$('#hurt');fl.classList.remove('go');void fl.offsetWidth;fl.classList.add('go');
  const hb=$('#hearts');hb.classList.remove('hit');void hb.offsetWidth;hb.classList.add('hit');
}
function fallLanded(h){
  const n=fallHearts(h);if(!n||P.dead>0)return;
  P.hearts=Math.max(0,P.hearts-n);P.hurtT=0;
  sfx.thud();W.shake=Math.max(W.shake,.6+n*.4);oneShot(player,'Jump_Land',.7);
  for(let i=0;i<8+n*6;i++)emitPuff(P.pos.x+R(-1.2,1.2),P.pos.z+R(-1.2,1.2),1+n*.3,.35);
  hurtFlash();
  state.stats.falls=(state.stats.falls||0)+1;
  if(P.hearts<=0){burnUp();return;}
  floatText(`Ouch! ${Math.round(h)} m fall · −${n} ${n>1?'hearts':'heart'}`);
  if(!state.fallHint){state.fallHint=true;setTimeout(()=>toast(`Big falls cost hearts, and they only come back when Phoenix eats: find a food place on the Esplanade (they're on the map, M). Falling? ${touch.on?'Tap Fly':'Press V'} to spread your wings before you land.`),1600);}
}
function burnUp(){
  P.dead=2.4;caughtLock=true;if(armed())holster();P.sitting=P.dancing=false;
  if(P.roll){P.roll=null;player.model.rotation.x=0;player.model.position.set(0,0,0);}
  player.g.visible=false;if(sfx.boom)sfx.boom();
  for(let k=0;k<4;k++)setTimeout(()=>{for(let i=0;i<45;i++)emitTrail(P.pos.x+R(-1.5,1.5),P.pos.y+R(0,2.6),P.pos.z+R(-1.5,1.5),2.2);},k*110);
  for(let i=0;i<24;i++)emitPuff(P.pos.x+R(-2,2),P.pos.z+R(-2,2),1.6,.5);
  stuntText('Phoenix burns up!','From the ashes, Phoenix rises again in his tent.');
  state.stats.burnUps=(state.stats.burnUps||0)+1;
}
function riseAgain(){
  P.dead=0;P.hearts=HEART_MAX;P.water=WATER.max;P.dryT=0;P.hurtT=0;
  // rise again in the courtyard of Phoenix's tent mansion at Camp Lost Unicorn (camp itself if it isn't there)
  const T=HOME_TENT;if(T){const q=MN.spawn();P.pos.set(q.x,0,q.z);P.heading=q.heading;}else P.pos.set(CAMP.x+R(-2,2),0,CAMP.z+R(-2,2));collide(P.pos,.45);P.pos.y=groundHeight(P.pos.x,P.pos.z);P.vel.set(0,0,0);P.vy=0;P.onGround=true;P.fallTop=P.pos.y;
  player.g.visible=true;player.g.rotation.y=P.heading;oneShot(player,'Jump_Land',.6);
  // the Rangers lose track of you
  state.wanted=0;RG.seenT=0;for(const q of RG.list){q.st='patrol';q.sus=0;q.pos.copy(rangerSpawnPoint(80,170));newPatrol(q);}
  caughtLock=false;sfx.whoosh(0);
  for(let k=0;k<3;k++)setTimeout(()=>{for(let i=0;i<40;i++)emitTrail(P.pos.x+R(-1.5,1.5),P.pos.y+R(0,3),P.pos.z+R(-1.5,1.5),2);},k*120);
  toast(`Phoenix rises from the ashes in ${T?'his tent mansion':'camp'} at Camp Lost Unicorn, three hearts strong. Your stars are gone: the Rangers lost your trail.`);
}
// hearts never come back on their own: only eating at a food stand heals (economy.js FOOD). Burning up still rises with three.
function updateHearts(dt){
  if(P.dead>0){P.dead-=dt;if(P.dead<=0)riseAgain();}
}
function heal(n){const got=Math.max(0,Math.min(n,HEART_MAX-P.hearts));P.hearts+=got;return got;}
// ================= water: it runs down over time; once it's empty Phoenix is thirsty and slower (never hurt: REVIEW item 25 note) =================
// Drink for free at any food stand or in Phoenix's own tent. Times are real seconds of play.
const WATER={max:100,drain:420,tick:45,low:25,thirsty:90,slow:.72};
const dry=()=>P.water<=0; // empty: walking and flying run at WATER.slow
const thirsty=()=>P.water<WATER.thirsty;
function drink(){P.water=WATER.max;P.dryT=0;oneShot(player,'Interact',.9);sfx.chime();floatText('Glug glug! Phoenix is fully hydrated.');saveGame();}
function updateWater(dt){
  if(CIN.active())return;
  // no thirst where there's no way to get a drink: the plane, skydives, the Ranger pen, or while being grabbed
  if(P.dead>0||P.ride||P.sky||caughtLock||jailed())return;
  // and none while a boss fight is on: one thing at a time
  if(document.body.classList.contains('bossfight')||FR.fighting())return;
  if(P.water>0){
    const was=P.water;P.water=Math.max(0,was-dt*WATER.max/WATER.drain);
    if(was>WATER.low&&P.water<=WATER.low)toast('Phoenix is getting thirsty. Drink for free at any food place (they’re on the map, M) or in your tent.');
    if(P.water<=0){P.dryT=0;toast('Phoenix is thirsty, so he’s a bit slower. A drink fixes it: any food place (on the map, M) or your tent.');}
    return;
  }
  // thirst never costs a heart: it only slows Phoenix down, with a friendly reminder now and then
  P.dryT+=dt;if(P.dryT<WATER.tick)return;P.dryT=0;
  if(!P.vehicle&&!DJ.active()&&!B2B.active())floatText('Thirsty… a drink at any food place or your tent');
}
function landSkydive(){
  const S=P.sky;P.sky=null;if(S.canopy)setTimeout(()=>disposeCharacter(S.canopy),2500),S.canopy.position.y=P.pos.y+.2,S.canopy.rotation.x=1.3;
  P.pos.y=groundHeight(P.pos.x,P.pos.z);P.vy=0;P.onGround=true;P.vel.set(0,0,0);player.g.rotation.x=0;player.g.rotation.z=0;oneShot(player,'Jump_Land',.6);
  W.shake=Math.max(W.shake,S.canopy?.35:1.2);
  const dMan=Math.hypot(P.pos.x,P.pos.z),dCamp=d2(P.pos,CAMP);const ff=(S.freefall||S.t).toFixed(0);
  state.stats.skydives=(state.stats.skydives||0)+1;
  if(S.drop)onDropLanded(S.first);
  unlockGlider();
  if(STADIUM.S){const l=stadLocal(P.pos.x,P.pos.z);if(STADIUM.S.inBowl(l.x,l.z)){state.stadiumLanded=true;STADIUM.S.excitePhoenix();const onPitch=STADIUM.S.inPitch(l.x,l.z);const busNext=(state.story.bus||0)<2;stuntText(onPitch?'Pitch landing!':'Stadium landing!',busNext?'DJ Stadenco’s bus is waiting outside. Leave through a corner gate!':onPitch?'The stones go wild. Run into the ball to play.':'You made it into the Stone Cup.');addKarma(onPitch?20:10,'stadium landing');for(let i=0;i<4;i++)setTimeout(()=>sfx.tone(520+i*130,.25,'triangle',.1),i*110);for(let i=0;i<10;i++)emitPuff(P.pos.x+R(-1.5,1.5),P.pos.z+R(-1.5,1.5),1.2,.35);return;}}
  if(!S.canopy){stuntText('Phoenix rises','No parachute? No problem. Ashes to wings.');for(let k=0;k<3;k++)setTimeout(()=>{for(const pv of[P.pos])for(let i=0;i<40;i++)emitTrail(pv.x+R(-2,2),pv.y+R(0,3),pv.z+R(-2,2),2);},k*120);addKarma(5,'skydive');return;}
  if(dMan<45){stuntText('Bullseye on the Man',`${ff}s of freefall from ${Math.round(S.top)} m`);addKarma(30,'bullseye landing');}
  else if(dCamp<25){stuntText('Landed at camp',`${ff}s of freefall. Your campmates applaud.`);addKarma(20,'home landing');}
  else{stuntText('Touchdown',`${ff}s of freefall from ${Math.round(S.top)} m`);addKarma(10,'skydive');}
  for(let i=0;i<10;i++)emitPuff(P.pos.x+R(-1.5,1.5),P.pos.z+R(-1.5,1.5),1.2,.35);
  for(let i=0;i<crowdN;i++){if((cX[i]-P.pos.x)**2+(cZ[i]-P.pos.z)**2<900)crowdCheer(i,4);}
}
function airUpdate(dt,inp){
  if(P.ride&&P.ride.drop)updateDropRide(dt,inp);else if(P.ride&&P.ride.big)BC.hold(dt,inp);else if(P.ride)P.ride=null;else if(P.sky)updateSkydive(dt,inp);else updateFlight(dt,inp);
}


// ================= prop compaction: merge a prop's static meshes by material =================
// Moving parts are found by running the prop's update a few times and seeing which nodes change.
const _cm=new THREE.Matrix4();
const still=o=>{o.matrixAutoUpdate=false;o.matrixWorldNeedsUpdate=true;return o;}; // a merged part sits exactly where its parent is, for good: only its place in the world is worked out (fastUMW), and only when the parent moves
// anchors: nodes the game moves itself (an art car's anims); they stay, and their unmoving parts merge into them
function compactProp(b,keep,anchors){
  const g=b.g;keep=keep||[];const kept=new Set(keep.filter(Boolean)),moving=new Set((anchors||[]).filter(Boolean));
  const snap=new Map();g.traverse(o=>{o.updateMatrix();snap.set(o,[o.matrix.clone(),o.visible,o.material]);});
  if(b.update){try{b.update(.37,1.3,{night:1,speed:5});b.update(.41,2.9,{night:0,speed:0});b.update(.2,4.4,{night:.5,speed:2});}catch(_){}}
  if(b.setOccupied){try{b.setOccupied(true);b.setOccupied(false);}catch(_){}}
  const special=o=>o.isSprite||o.isPoints||o.isLine||o.isSkinnedMesh||o.isInstancedMesh;
  g.traverse(o=>{o.updateMatrix();const m=snap.get(o);if(m&&(!m[0].equals(o.matrix)||m[1]!==o.visible||m[2]!==o.material))moving.add(o);if(special(o))kept.add(o);});
  // Each static mesh is merged into its nearest moving ancestor (a spinning wheel keeps its parts, now as one mesh), or into
  // the prop root. Anything under an explicitly kept node, or under a sprite/line/skinned mesh, is left alone.
  const anchorOf=o=>{if(moving.has(o))return null;for(let q=o.parent;q&&q!==g;q=q.parent){if(kept.has(q))return null;if(moving.has(q))return q.isMesh||q.isGroup||q.type==='Object3D'?q:null;}return kept.has(o)?null:g;};
  g.updateMatrixWorld(true);if(GX.SURF)GX.SURF.soften(g);
  const buckets=new Map();
  g.traverse(o=>{if(!o.isMesh||o.children.length||kept.has(o)||Array.isArray(o.material)||o.material.transparent||o.morphTargetInfluences)return;
    const anc=anchorOf(o);if(!anc)return;
    const src=o.geometry;if(!src.attributes.position||!src.attributes.normal)return;
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',src.attributes.position.clone());geo.setAttribute('normal',src.attributes.normal.clone());
    if(src.attributes.uv)geo.setAttribute('uv',src.attributes.uv.clone());else geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(src.attributes.position.count*2),2));
    if(src.index)geo.setIndex(src.index.clone());
    let ng=geo.index?geo.toNonIndexed():geo;
    ng.applyMatrix4(_cm.copy(anc.matrixWorld).invert().multiply(o.matrixWorld));
    // plain colors share one vertex-colored material per finish (fewer draw calls); anything animated or textured keeps its own
    const uni=unifiedMat(o.material);
    if(uni){const n=ng.attributes.position.count,c=new Float32Array(n*3),cc=uni.col;for(let i=0;i<n;i++){c[i*3]=cc.r;c[i*3+1]=cc.g;c[i*3+2]=cc.b;}ng.setAttribute('color',new THREE.BufferAttribute(c,3));if(GX.SURF&&!LOOKS.OLD)GX.SURF.paintFam(ng,GX.SURF.famOf(o.material));}
    const mm=uni?uni.u:o.material;const k=anc.uuid+'|'+mm.uuid;if(!buckets.has(k))buckets.set(k,{m:mm,anc,geos:[],victims:[],cast:false});const bk=buckets.get(k);bk.geos.push(ng);bk.victims.push(o);if(o.castShadow)bk.cast=true;});
  let total=0;for(const bk of buckets.values())total+=bk.victims.length;if(total<4)return b;
  for(const bk of buckets.values()){
    if(bk.victims.length<2&&bk.m===bk.victims[0].material)continue; // nothing to gain
    const mg=mergeGeometries(bk.geos,false);if(!mg)continue; // keep the originals if they can't be merged
    for(const o of bk.victims)o.parent.remove(o);
    const mesh=still(new THREE.Mesh(mg,bk.m));mesh.castShadow=bk.cast;mesh.receiveShadow=true;bk.anc.add(mesh);SHARE.share(mesh); // forty of the same booth keep one shape
  }
  g.traverse(o=>{if(o!==g&&!o.children.length&&(o.isGroup||o.type==='Object3D')&&!o.isLight)o._hollow=true;});
  return b;
}
// ================= air motes: sunlit dust drifting around the camera =================
let motes=null;const MOTE_N=900,motePos=new Float32Array(MOTE_N*3),moteV=new Float32Array(MOTE_N*3);
function initMotes(){
  const g=new THREE.BufferGeometry();for(let i=0;i<MOTE_N;i++){motePos[i*3]=R(-30,30);motePos[i*3+1]=R(0,14);motePos[i*3+2]=R(-30,30);moteV[i*3]=R(.2,.9);moteV[i*3+1]=R(-.08,.12);moteV[i*3+2]=R(-.2,.4);}
  g.setAttribute('position',new THREE.BufferAttribute(motePos,3));
  motes=new THREE.Points(g,new THREE.PointsMaterial({size:.07,map:glowMap,color:0xfff0d8,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));
  motes.frustumCulled=false;scene.add(motes);
}
function updateMotes(dt){
  if(!motes||!motes.visible)return;const c=camera.position;const t=performance.now()*.001;
  for(let i=0;i<MOTE_N;i++){let x=motePos[i*3]+moteV[i*3]*dt+Math.sin(t*.7+i)*dt*.3,y=motePos[i*3+1]+moteV[i*3+1]*dt,z=motePos[i*3+2]+moteV[i*3+2]*dt;
    if(x>30)x-=60;else if(x<-30)x+=60;if(z>30)z-=60;else if(z<-30)z+=60;if(y>14)y-=14;else if(y<0)y+=14;motePos[i*3]=x;motePos[i*3+1]=y;motePos[i*3+2]=z;}
  motes.position.set(Math.floor(c.x/60)*60,Math.max(0,c.y-7),Math.floor(c.z/60)*60);
  // wrap the cloud so it always surrounds the camera
  const ox=c.x-motes.position.x,oz=c.z-motes.position.z;for(let i=0;i<MOTE_N;i++){const dx=motePos[i*3]-ox,dz=motePos[i*3+2]-oz;if(dx>30)motePos[i*3]-=60;else if(dx<-30)motePos[i*3]+=60;if(dz>30)motePos[i*3+2]-=60;else if(dz<-30)motePos[i*3+2]+=60;}
  motes.geometry.attributes.position.needsUpdate=true;
  const day=1-night;motes.material.opacity=(.18+day*.45+state.dust*.4)*(c.y<60?1:0);motes.material.color.setRGB(1,.92+day*.05,.8+day*.1);
}
// ================= THE DROP: every new week starts in the sky =================
let PR=null;
async function loadProps(){try{PR=await import('./props.js?v=17');if(PR.initProps)PR.initProps({neon,mat,glowMap});}catch(e){console.warn('props.js failed to load',e);PR=null;}}
const drop={active:null,plane:null,leaving:null};
const _dd=new THREE.Vector3(),_plV=new THREE.Vector3();
function dropPlaneModel(){
  if(drop.plane)return drop.plane;let pl;
  if(!LOOKS.OLD)pl=AF.birdPlane({glow:{add(){}},neon,wave:(t,h)=>LOOKS.SAFE.wave(t,h)});   // Phoenix's own bird, in the toy look (gfx/airfield.js)
  else if(PR&&PR.buildArtPlane){const b=PR.buildArtPlane();shadowAll(b.g);pl={g:b.g,door:b.door||null,update:b.update||(()=>{})};}
  else{const b=buildPlane();b.g.scale.setScalar(1.7);pl={g:b.g,door:null,update:dt=>{b.prop.rotation.z+=dt*40;}};}
  pl.g.rotation.order='YXZ';pl.g.visible=false;scene.add(pl.g);drop.plane=pl;return pl;
}
function clearAir(newDrop){
  // a drop that ends some other way (a phone jet, jail…) still counts as the landing: else state.landed stays false all week and the next launch offers the backup of the PREVIOUS week (REVIEW 92)
  const landing=P.sky&&P.sky.drop?{first:!!P.sky.first}:P.dropPending;
  if(P.vehicle)exitVehicle();P.flying=false;P.dropPending=null;
  if(P.sky){if(P.sky.canopy)disposeCharacter(P.sky.canopy);P.sky=null;}
  if(P.ride&&!P.ride.drop){airport.busy=false;}
  P.ride=null;player.g.visible=true;if(drop.active){if(drop.active.airport)parkAirportPlane();else drop.leaving={t:0};drop.active=null;}const tc=$('#titlecard');if(tc)tc.hidden=true;
  if(landing&&!newDrop)onDropLanded(landing.first);
}
function startDrop(first){
  if(P.ride&&P.ride.drop)return;
  if(first)state.landed=false;
  clearAir(true);if(P.hidden)leaveHide&&leaveHide(true);
  const pl=dropPlaneModel();
  const a=R(0,TAU),off=R(-220,220);
  const dir=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),side=new THREE.Vector3(-dir.z,0,dir.x);
  const toStad=state.quest===0;
  const start=toStad?new THREE.Vector3(STADIUM.pos.x,0,STADIUM.pos.z).addScaledVector(dir,-1400):side.clone().multiplyScalar(off).addScaledVector(dir,-650);start.y=first?300:280;
  const D={t:0,dir,side,start:start.clone(),pos:start.clone(),speed:110,vy:0,bank:0,heading:Math.atan2(dir.x,dir.z),first,len:2500,divers:0,nextDiver:2};
  drop.active=D;drop.leaving=null;
  pl.g.visible=true;pl.g.position.copy(start);pl.g.rotation.set(0,D.heading,0);
  P.ride={drop:true,pos:pl.g.position,heading:D.heading,speed:D.speed,vy:0,bank:0,t:0};player.g.visible=false;
  camYaw=D.heading+Math.PI;camPitch=.2;
  if(state.weapon&&W.gun)W.gun.g.visible=false;
  sfx.chime();
  if(first)showTitleCard();
  toast(first?(touch.on?'You are flying the drop plane. Steer with the stick, tap Jump over a spot you like.':'You are flying the drop plane! A/D to steer (click the screen to steer with the mouse). W faster, S slower. Space to jump.'):'Fly the drop plane anywhere. Space to jump.');
}
function updateDropRide(dt,inp){
  // arcade flight with a chase camera. The plane always flies forward along its nose.
  // Steering: A/D (or joystick) and the mouse, which acts as a self-centering flight stick
  // (move right = bank right). Altitude: mouse forward/back (stick Y). W faster, S slower.
  const D=drop.active,pl=D.pl||drop.plane;D.t+=dt;P.ride.t=D.t;
  if(D.takeoff){D.stickX=D.stickY=0;}
  const sx=D.stickX||0,sy=D.stickY||0;
  const decay=Math.exp(-dt*2.2);D.stickX=sx*decay;D.stickY=sy*decay;
  let turn=D.takeoff?0:clamp((inp.left?1:0)-(inp.right?1:0)-touch.jx-sx,-1,1);
  const r0=Math.hypot(D.pos.x,D.pos.z);
  if(r0>2200){const toC=Math.atan2(-D.pos.x,-D.pos.z);turn=clamp(wrapA(toC-D.heading)*2,-1,1);if(!D.warned){D.warned=true;toast('Edge of the desert. Turning back toward the city.');}}else if(r0<2000)D.warned=false;
  D.bank=lerp(D.bank||0,turn*.7,Math.min(1,dt*3.5));
  D.heading=wrapA(D.heading+D.bank*1.6*dt);
  const thr=(inp.fwd?1:0)-(inp.back?1:0)-touch.jy;
  const want=inp.boost?230:thr>.3?170:thr<-.3?60:110;
  if(D.takeoff){
    // takeoff roll down the runway, rotate at 55 m/s, climb out hands-off to 120 m, then it's all yours
    D.speed=Math.min(110,D.speed+(D.speed<55?24:14)*dt);
    D.vy=D.speed>55?lerp(D.vy||0,32,Math.min(1,dt*1.5)):0;D.pos.y=Math.max(D.ground,D.pos.y+D.vy*dt);
    if(D.pos.y>=120){D.takeoff=false;D.vy=0;toast('Airborne! The plane is yours. Fly anywhere and press Space to jump.');}
  }else{
  D.speed=lerp(D.speed,want,Math.min(1,dt*1.1));
  const vyT=clamp(sy*1.6,-1,1)*60; // stick forward (mouse up) = nose down
  D.vy=lerp(D.vy||0,vyT,Math.min(1,dt*2.5));D.pos.y=clamp(D.pos.y+D.vy*dt,120,1000);if(D.pos.y<=120&&D.vy<0||D.pos.y>=1000&&D.vy>0)D.vy=0;
  }
  D.dir.set(Math.sin(D.heading),0,Math.cos(D.heading));
  D.pos.addScaledVector(D.dir,D.speed*dt);P.ride.heading=D.heading;P.ride.speed=D.speed;
  _plV.copy(D.dir).multiplyScalar(D.speed);_plV.y=D.vy;
  pl.g.position.copy(D.pos); // the model must follow the simulated position (it never did before)
  pl.g.rotation.y=D.heading;pl.g.rotation.z=-D.bank;pl.g.rotation.x=-Math.atan2(D.vy,D.speed)*.8;
  pl.update(dt,performance.now()*.001,{night});
  pl.g.updateMatrixWorld(true);
  if(pl.door){pl.door.getWorldPosition(_dd);}else{if(pl.doorOff)_dd.copy(pl.doorOff);else _dd.set(0,2,-9);pl.g.localToWorld(_dd);}
  P.pos.copy(_dd);
  // chase camera: always behind the plane's real heading, slightly above
  camYaw=lerpAngle(camYaw,D.heading+Math.PI,Math.min(1,dt*6));
  camPitch=lerp(camPitch,.2-D.vy*.0015,Math.min(1,dt*3));
  const r=Math.hypot(D.pos.x,D.pos.z);
  D.nextDiver-=dt;if(!D.airport&&D.nextDiver<=0&&r<560&&D.divers<10){D.nextDiver=R(1.2,3.5);D.divers++;spawnDiver(_dd,D.heading+Math.PI);}
  if(inp.jumpEdge&&D.takeoff)floatText('Not high enough yet. Hang on.');
  else if(inp.jumpEdge&&D.t>.8)dropJump();
}
function dropJump(){
  const D=drop.active;P.ride=null;player.g.visible=true;
  if(D.airport){const g=D.pl.g;g.rotation.x=g.rotation.z=0;airport.auto={t:0,heading:D.heading,speed:Math.min(D.speed,60),vy:0};}else drop.leaving={t:0,speed:D.speed};
  P.sky={vel:new THREE.Vector3(D.dir.x*Math.min(D.speed,90)*.35,-3,D.dir.z*Math.min(D.speed,90)*.35),heading:D.heading,canopy:null,t:0,top:P.pos.y,drop:true,first:D.first};
  drop.active=null;
  stuntText(D.first?'':'Geronimo!',`Jumping from ${Math.round(P.pos.y)} m`);sfx.whoosh(0);camDist=Math.max(camDist,9);camPitch=.5;
}
function updateDropPlane(dt){
  const L=drop.leaving;if(!L||!drop.plane)return;L.t+=dt;const pl=drop.plane;
  pl.g.rotation.z*=Math.max(0,1-dt*2);pl.g.rotation.x*=Math.max(0,1-dt*2);pl.g.position.addScaledVector(_dd.set(Math.sin(pl.g.rotation.y),0,Math.cos(pl.g.rotation.y)),(L.speed||85)*dt);pl.update(dt,performance.now()*.001,{night});
  if(L.t>40){pl.g.visible=false;drop.leaving=null;}
}
function showTitleCard(){
  // the card sits at the top of the top-centre column, so the first toasts stack below it instead of under it
  const el=$('#titlecard');if(!el)return;clearTimeout(el._t1);clearTimeout(el._t2);el.hidden=false;el.classList.remove('in','out');void el.offsetWidth;el.classList.add('in');
  el._t1=setTimeout(()=>{el.classList.add('out');},3000);el._t2=setTimeout(()=>{el.hidden=true;el.classList.remove('in','out');},4700);
}
// landing marker + speed lines
let landRing=null,slMesh=null;const SL_N=120,slP=new Float32Array(SL_N*6),slW=[];
function initDropFx(){
  landRing=new THREE.Mesh(new THREE.RingGeometry(2.2,3,48),new THREE.MeshBasicMaterial({color:new THREE.Color(0x46f1ff).multiplyScalar(2),transparent:true,opacity:.75,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  landRing.rotation.x=-Math.PI/2;landRing.visible=false;landRing.renderOrder=3;scene.add(landRing);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(slP,3));
  slMesh=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  slMesh.frustumCulled=false;slMesh.visible=false;scene.add(slMesh);
  for(let i=0;i<SL_N;i++)slW.push(new THREE.Vector3(1e6,1e6,1e6));
}
function updateDropFx(dt){
  if(!landRing)return;
  const S=P.sky;
  if(S&&S.vel.y<0){const gh=groundHeight(P.pos.x,P.pos.z);const tf=clamp((P.pos.y-gh)/Math.max(4,-S.vel.y),0,25);
    landRing.visible=true;landRing.position.set(P.pos.x+S.vel.x*tf*.6,gh+.15,P.pos.z+S.vel.z*tf*.6);const sc=1+clamp((P.pos.y-gh)/250,0,3);landRing.scale.setScalar(sc);landRing.material.opacity=.2+.5*LOOKS.SAFE.wave(performance.now()*.001,1.2);}
  else if(P.ride&&P.ride.drop&&drop.active){const D=drop.active;const ahead=Math.min(P.pos.y*.18,120);const lx=P.pos.x+D.dir.x*ahead,lz=P.pos.z+D.dir.z*ahead;landRing.visible=true;landRing.position.set(lx,groundHeight(lx,lz)+.15,lz);landRing.scale.setScalar(2+P.pos.y/150);landRing.material.opacity=.2+.5*LOOKS.SAFE.wave(performance.now()*.001,1.2);}
  else landRing.visible=false;
  const v=S?S.vel:(P.flying?P.fv:(P.ride&&P.ride.drop?_plV:null));const sp=v?v.length():0;const k=v===_plV?clamp(.25+(sp-110)/120,.25,.8):clamp((sp-22)/40,0,1);
  if(k<=0){slMesh.visible=false;return;}
  slMesh.visible=true;slMesh.material.opacity=k*.5;const c=camera.position;
  for(let i=0;i<SL_N;i++){const w=slW[i];
    const isp=1/Math.max(sp,1),ah=(w.x-c.x)*v.x*isp+(w.y-c.y)*v.y*isp+(w.z-c.z)*v.z*isp;
    if(ah<-3||w.distanceToSquared(c)>48*48){w.set(c.x+R(-16,16),c.y+R(-10,10),c.z+R(-16,16)).addScaledVector(v,R(12,42)*isp);}
    const o=i*6,ln=.045;slP[o]=w.x;slP[o+1]=w.y;slP[o+2]=w.z;slP[o+3]=w.x-v.x*ln;slP[o+4]=w.y-v.y*ln;slP[o+5]=w.z-v.z*ln;}
  slMesh.geometry.attributes.position.needsUpdate=true;
}
// launch pads: step on one to rocket back into the sky
const pads=[];
// the 4:30 pad sits 14 m past the foot of the bike park's big ramp (it was under it: REVIEW 42)
function padSpots(){return[clockPos(3,262),clockPos(9,262),clockPos(6,300),clockPos(7.25,392),clockPos(12,120),clockPos(1.5,420),clockPos(10.5,420),clockPos(4.5,214),clockPos(7.5,200)];}
function buildPads(spots){
  spots=spots||padSpots();
  for(const p of spots){collide(p,3);let b;
    if(PR&&PR.buildLaunchPad)b=compactProp(PR.buildLaunchPad());
    else{const g=new THREE.Group();g.add(M(G.cyl,mat(0x2a2a30,{roughness:.5,metalness:.4}),2.6,.3,2.6,0,.15,0));for(let k=0;k<3;k++){const t=new THREE.Mesh(new THREE.TorusGeometry(2.2-k*.6,.08,8,48),neon(0x46f1ff,.8));t.rotation.x=Math.PI/2;t.position.y=.35+k*.02;g.add(t);}b={g,update:()=>{}};}
    b.g.position.set(p.x,0,p.z);scene.add(b.g);pads.push({b,pos:new THREE.Vector3(p.x,0,p.z),cool:0});}
}
function updatePads(dt){
  const t=performance.now()*.001;
  for(const pd of pads){const d=d2(pd.pos,P.pos);pd.b.g.visible=d<320;if(d<250&&pd.b.update)pd.b.update(dt,t,{night});pd.cool-=dt;
    if(pd.cool<=0&&d<2.6&&!P.vehicle&&!P.sky&&!P.ride&&!P.flying&&P.pos.y<1.5){pd.cool=3;launchUp();}}
}
function launchUp(v){
  P.sky={vel:new THREE.Vector3(0,v||72,0),heading:P.heading,canopy:null,t:0,top:P.pos.y,launch:true};
  P.onGround=false;sfx.whoosh(0);stuntText('Launch!','Steer with the mouse and W. Space opens your glider.');camDist=Math.max(camDist,9);
  for(let i=0;i<12;i++)emitPuff(P.pos.x+R(-1.5,1.5),P.pos.z+R(-1.5,1.5),1.4,.4);
}

// ================= ARMED: artsy guns, limited ammo, nobody gets hurt =================
let WP=null;
async function loadWeapons(){try{WP=await import('./weapons.js?v=26');if(WP.initWeapons)WP.initWeapons({glowMap});}catch(e){console.warn('weapons.js failed to load',e);WP=null;}}
const W={sys:null,guns:{},gun:null,def:null,heat:0,over:false,aiming:false,zoom:1,shake:0,nextShot:0,beamOn:false,hitT:0,spin:0,
  // gun feel: kick = pitch still to recover, kickY = yaw still to recover, punch = view kick (looks only), gunKick/dip = gun model motion,
  // aimD = smoothed aim distance (gun pose only, shots use the exact aim point), zf/sf = smoothed zoom and speed FOV, ml = muzzle light
  kick:0,kickY:0,burst:0,lastShot:-9,clock:0,seed:0,punch:0,gunKick:0,dip:0,aimD:-1,snap:true,gq:null,shT:0,sway:0,zf:1,sf:0,ml:null,mlI:0,mlS:{},mlK:1,shotK:1,shotNow:false,hmT:0,
  // reloadT = seconds of reload left (0 = not reloading), dryT = when the last 'out of ammo' click played
  reloadT:0,dryT:-9};
const mouse={l:false,r:false};
const WDEF=id=>WP&&WP.WEAPONS.find(w=>w.id===id);
const _wa=new THREE.Vector3(),_wb=new THREE.Vector3(),_wc=new THREE.Vector3(),_wq=new THREE.Quaternion();
function initArms(){
  if(!WP)return;W.sys=WP.createWeaponSystem(scene,camera);W.gq=new THREE.Quaternion();
  // one muzzle light, always in the scene at intensity 0 (adding or removing lights later would recompile every material)
  W.ml=lamp(0xffffff,0,8,2);scene.add(W.ml);
  if(!state.weapons)state.weapons=[];
  renderHotbar();
}
function gunFor(id){
  if(W.guns[id])return W.guns[id];
  const gun=WP.buildGun(id);gun.g.traverse(o=>{if(o.isMesh){o.castShadow=true;}});W.guns[id]=gun;EC.wrapGun(gun,id);return gun;
}
// ammo: state.ammo[id]={m:shots in the gun,r:spare shots}. Guns with no entry yet (new guns, saves from before ammo) start full.
function ammoOf(id){
  const A=(WDEF(id)||{}).ammo;if(!A)return{m:Infinity,r:0};
  let a=state.ammo[id];if(!a||!(a.m>=0)||!(a.r>=0))a=state.ammo[id]={m:A.mag,r:A.spare};
  return a;
}
// returns how many shots actually fit
function addAmmo(id,n){const a=ammoOf(id),A=WDEF(id).ammo,k=Math.max(0,Math.min(n,A.max-a.r));a.r+=k;return k;}
// missions and jobs that need a gun top it up to at least n shots, so nobody gets stuck with an empty blaster
function ensureAmmo(id,n){if(!WDEF(id))return;const a=ammoOf(id);if(a.m+a.r<n)a.r=n-a.m;}
function startReload(){
  if(!W.def||!armed()||W.reloadT>0)return;const a=ammoOf(W.def.id),A=W.def.ammo;if(!A||a.m>=A.mag)return;
  if(a.r<=0){if(a.m<=0)outOfAmmo();else floatText('No spare ammo. Buy more in the Shop (Tab).');return;}
  W.reloadT=A.reload;if(audio.ctx)WP.weaponSound(W.def.id,audio.ctx,audio.sfx,'reload');
}
function finishReload(){
  const a=ammoOf(W.def.id),k=Math.min(W.def.ammo.mag-a.m,a.r);a.m+=k;a.r-=k;W.reloadT=0;W.trigger=false;
  if(audio.ctx)WP.weaponSound(W.def.id,audio.ctx,audio.sfx,'reloaded');
}
function outOfAmmo(){
  W.trigger=false;if(W.clock-W.dryT<1.2)return;W.dryT=W.clock;
  if(audio.ctx)WP.weaponSound(W.def.id,audio.ctx,audio.sfx,'empty');floatText('Out of ammo! Buy more in the Shop (Tab).');
}
function handBone(){return player.model.getObjectByName('handslotr')||player.model.getObjectByName('handr');}
function equip(id,quiet){
  if(!WP||!state.weapons.includes(id))return;
  if(W.gun)W.gun.g.visible=false;
  state.weapon=id;W.def=WDEF(id);W.heat=0;W.over=false;W.snap=true;W.spin=0;W.gunKick=0;W.dip=0;W.reloadT=0;
  const gun=gunFor(id);if(gun.g.parent!==scene)scene.add(gun.g);gun.g.scale.setScalar(1.55);
  gun.g.visible=!P.vehicle&&!P.ride&&!P.hidden;W.gun=gun;
  if(!quiet){floatText(W.def.name);if(audio.ctx)WP.weaponSound(id,audio.ctx,audio.sfx,'pickup');}
  renderHotbar();
}
const GUN_ROT=new THREE.Euler(0,0,0);
function holster(){if(W.gun)W.gun.g.visible=false;state.weapon=null;W.def=null;W.aiming=false;W.reloadT=0;renderHotbar();}
function giveWeapon(id,why){
  if(!WP)return;const def=WDEF(id);if(!def)return;
  const isNew=!state.weapons.includes(id);if(isNew)state.weapons.push(id);
  equip(id,true);if(audio.ctx)WP.weaponSound(id,audio.ctx,audio.sfx,'pickup');
  if(isNew){stuntText(def.name,def.blurb);if(state.weapons.length===1)setTimeout(()=>toast(touch.on?'Hold Fire to shoot, tap Aim to zoom, Swap to change guns, Reload to refill. Your ammo is next to the crosshair. Splash a Ranger and they’ll be stunned for a bit.':(def.scope?'Hold the click (or the right mouse button) to look through the scope. Z shoots, C zooms.':'Left mouse or Z to fire, right mouse to aim.')+' 1–0 switch guns, the mouse wheel zooms, F looks at Phoenix, Q puts it away, R reloads. Your ammo is next to the crosshair. Splash a Ranger and they’ll be stunned for a bit.'),2200);setTimeout(()=>toast('More ammo and blasters are for sale in the Shop tab of your phone (Tab). Earn Dusty Dollars by splashing Rangers, keeping stars and doing side jobs.'),11000);}
  renderHotbar();saveGame();
}
function cycleWeapon(dir){if(!WP||!state.weapons.length)return;const ids=WP.WEAPONS.map(w=>w.id).filter(id=>state.weapons.includes(id));let i=ids.indexOf(state.weapon);i=(i+dir+ids.length)%ids.length;equip(ids[i]);}
// the hotbar lists only the guns Phoenix carries (story blasters made it more than ten), so 1–0 pick the nth one carried
function ownedGuns(){return WP?WP.WEAPONS.filter(w=>state.weapons.includes(w.id)):[];}
function slotWeapon(n){if(!WP)return;const w=ownedGuns()[n];if(w)equip(w.id);}
function armed(){return !!(W.def&&W.gun&&!P.vehicle&&!P.ride&&!P.hidden&&!P.flying&&!(P.sky&&!P.sky.canopy));}
// camera ray -> world aim point
const _ap1=new THREE.Vector3(),_ap2=new THREE.Vector3();
// where the camera points before shake: shake moves the view, never the shots
const camAimQ=new THREE.Quaternion();
const aimDir=out=>out.set(0,0,-1).applyQuaternion(camAimQ);
function aimPoint(out){
  if(LOOK.on)return out.set(P.pos.x-Math.sin(camYaw)*30,P.pos.y+1.6,P.pos.z-Math.cos(camYaw)*30); // he holds the gun level while we look at him
  aimDir(_ap1);const o=camera.position;const range=W.def?W.def.range:120;
  // skip the stretch between camera and player
  let best=range;
  const tg=weaponTargets();for(const t of tg){_ap2.copy(t.pos).sub(o);const along=_ap2.dot(_ap1);if(along<2||along>best)continue;
    const cx=o.x+_ap1.x*along-t.pos.x,cz=o.z+_ap1.z*along-t.pos.z,cy=o.y+_ap1.y*along-t.pos.y;if(cx*cx+cz*cz<t.r*t.r*1.4&&cy>-.2&&cy<t.h+.2)best=along;}
  if(_ap1.y<-.001){const tg2=(o.y-0)/-_ap1.y;if(tg2<best)best=Math.max(2,tg2);}
  return out.copy(o).addScaledVector(_ap1,best);
}
let _targets=[],_targetsFrame=-1;
const NO_TARGETS=[];
// one lasting target object per Ranger, NPC or crowd person (it was a new object for each of them every frame while a gun was out)
const _tgMap=new WeakMap();
function tg(ref,pos,r,h){let t=_tgMap.get(ref);if(!t){t={pos,r,h,ref};_tgMap.set(ref,t);}else{t.pos=pos;t.r=r;t.h=h;}return t;}
function weaponTargets(){
  if(_targetsFrame===frameNo)return _targets;_targetsFrame=frameNo;_targets.length=0;const f=P.pos,far=!!(W.def&&W.def.scope);
  for(const r of RG.list)if(r.g.visible&&d2(r.pos,f)<(far?320:160))_targets.push(tg(r,r.pos,.55,1.9));
  for(const n of npcs){const g=n.p.g;if(g.visible&&d2(g.position,f)<(far?300:90))_targets.push(tg(n,g.position,.5,1.8));}
  addCrowdTargets(_targets,f);
  EC.addTargets(_targets,f);ST.addTargets(_targets,f);FR.addTargets(_targets,f);HB.addTargets(_targets,f);
  return _targets;
}
// the background crowd can be blasted too (most burners on the playa are crowd, not npcs).
// One lasting ref per person, so pay cooldowns and bubble traps stay on that person; the nearest few only, to keep shots cheap in big crowds.
const CROWD_SHOT_R=60,CROWD_SHOT_MAX=160,crowdRefs=[],_cc=[];
const _ccD=i=>(cX[i]-P.pos.x)**2+(cZ[i]-P.pos.z)**2;
function addCrowdTargets(out,f){
  if(!crowdMesh)return;_cc.length=0;const r2=CROWD_SHOT_R*CROWD_SHOT_R;
  if(W.def&&W.def.scope){aimDir(_ap2);const l=Math.hypot(_ap2.x,_ap2.z)||1,ax=_ap2.x/l,az=_ap2.z/l; // a sniper also reaches people far away, along the line of sight
    for(let i=0;i<crowdN;i++){if(!crowdActive(i))continue;const x=cX[i]-f.x,z=cZ[i]-f.z,al=x*ax+z*az;if(al>CROWD_SHOT_R*.8&&al<300&&Math.abs(x*az-z*ax)<al*.12){const ref=crowdRefs[i]||(crowdRefs[i]={crowd:i,pos:new THREE.Vector3()});ref.pos.set(cX[i],0,cZ[i]);out.push(tg(ref,ref.pos,.45,1.8*(cScale[i]||1)));}}}
  for(let i=0;i<crowdN;i++){if(crowdActive(i)&&(cX[i]-f.x)**2+(cZ[i]-f.z)**2<r2)_cc.push(i);}
  if(_cc.length>CROWD_SHOT_MAX){_cc.sort((a,b)=>_ccD(a)-_ccD(b));_cc.length=CROWD_SHOT_MAX;}
  for(const i of _cc){const ref=crowdRefs[i]||(crowdRefs[i]={crowd:i,pos:new THREE.Vector3()});ref.pos.set(cX[i],0,cZ[i]);out.push(tg(ref,ref.pos,.45,1.8*(cScale[i]||1)));}
}
function updateArms(dt){
  if(!W.sys)return;
  const on=armed();if(W.gun)W.gun.g.visible=on&&SC.k<.5;if(!on)W.snap=true;
  const def=W.def;W.clock+=dt;
  const pad=padGun();W.tapT=Math.max(0,(W.tapT||0)-dt);W.fireHeld=on&&(!!keys.KeyZ||W.tapT>0||(mouse.l&&!pad));
  W.aiming=on&&(mouse.r||padScope());W.zoom=W.aiming&&def?(scoped()?SCOPE[SC.lvl].z:def.zoom):1;
  SC.k=clamp(SC.k+(scoped()?dt*6:-dt*7),0,1);updateScope();
  if(def){W.heat=Math.max(0,W.heat-def.coolRate*dt*(W.over?1.4:1));if(W.over&&W.heat<=.05){W.over=false;}}
  // recoil recovers on both axes: pitch back down, and the sideways kick back to where you aimed
  if(W.kick>0){const rec=Math.min(W.kick,W.kick*Math.min(1,dt*7)+dt*.02);W.kick-=rec;camPitch=clamp(camPitch+rec,AIM_UP,1.25);}
  if(W.kickY){const rec=Math.abs(W.kickY)<1e-4?W.kickY:W.kickY*Math.min(1,dt*7);W.kickY-=rec;camYaw-=rec;}
  W.nextShot-=dt;W.shake=Math.max(0,W.shake-dt*3);W.hitT-=dt;
  W.punch*=Math.exp(-dt*14);W.gunKick*=Math.exp(-dt*16);
  W.dip+=((W.over||W.reloadT>0?1:0)-W.dip)*Math.min(1,dt*(W.over||W.reloadT>0?8:5));
  // reloading: R, or on its own when the gun runs dry. Getting on a ride or hiding stops it; switching guns does too (equip).
  const am=def?ammoOf(def.id):null;
  if(W.reloadT>0){if(!on)W.reloadT=0;else{W.trigger=false;W.reloadT-=dt;if(W.reloadT<=0)finishReload();}}
  else if(on&&am.m<=0&&W.nextShot<=0){if(am.r>0)startReload();else if(W.fireHeld)outOfAmmo();}
  const want=on&&W.fireHeld&&!W.over&&W.reloadT<=0&&am.m>0&&state.started&&!state.paused;
  // the minigun winds up before it fires, and winds down when you let go
  if(def&&def.spinup){if(want){if(W.spin<.05&&audio.ctx)WP.weaponSound(def.id,audio.ctx,audio.sfx,'spinup');W.spin=Math.min(1,W.spin+dt/def.spinup);}else W.spin=Math.max(0,W.spin-dt/(def.spinup*1.6));}
  const firing=want&&(!def||!def.spinup||W.spin>=.35);
  // the gun rides in Phoenix's hand and eases toward the crosshair: a little weight, no snapping
  if(on&&W.gun){const hb=handBone();if(hb){const g=W.gun.g;hb.getWorldPosition(_wb);g.position.copy(_wb);if(def.side)g.position.add(_wc.set(Math.cos(camYaw)*def.side,def.side*.25,-Math.sin(camYaw)*def.side));
    aimPoint(_wc);const rawD=_wc.distanceTo(camera.position);
    W.aimD=(W.snap||W.aimD<0)?rawD:W.aimD+(rawD-W.aimD)*(1-Math.exp(-dt*10));
    aimDir(_wa);_wc.copy(camera.position).addScaledVector(_wa,W.aimD);if(LOOK.on)aimPoint(_wc);g.lookAt(_wc);
    if(W.snap){W.gq.copy(g.quaternion);W.snap=false;}
    else{const sw=def.spinup||def.rate<.8?12:def.hold==='pistol'?30:20;W.gq.slerp(g.quaternion,1-Math.exp(-dt*sw));g.quaternion.copy(W.gq);}
    if(W.gunKick>1e-3)g.translateZ(-W.gunKick*.045);
    const tilt=W.dip*.45-W.gunKick*.22;if(tilt)g.rotateX(tilt);
    g.updateMatrixWorld(true);}}
  if(W.gun&&W.gun.update)W.gun.update(dt,performance.now()*.001,def&&def.spinup?W.spin>0:firing,W.heat);
  if(W.over&&on&&W.gun&&W.sys.vent&&frameNo%3===0)W.sys.vent(W.gun.muzzle);
  if(def&&def.speed===Infinity){
    if(firing){W.shotAt=performance.now();W.gun.muzzle.getWorldPosition(_wb);aimPoint(_wc);_wa.copy(_wc).sub(_wb).normalize();W.sys.beam(def.id,_wb,_wa,true);W.heat+=def.heatPerShot*def.rate*dt;if(W.heat>=1){W.heat=1;W.over=true;if(audio.ctx)WP.weaponSound(def.id,audio.ctx,audio.sfx,'overheat');floatText('Overheated!');}W.beamOn=true;W.shake=Math.max(W.shake,def.shake*.5);
      W.shotNow=true;W.shotK=.45;if(W.ml)W.ml.color.setHex(def.color);
      if(W.nextShot<=0){W.nextShot=1/def.rate;am.m--;if(audio.ctx)WP.weaponSound(def.id,audio.ctx,audio.sfx,'fire');}}
    else if(W.beamOn){W.sys.beam(def.id,_wb,_wa,false);W.beamOn=false;}
  }else if(def&&firing&&W.nextShot<=0&&(def.auto||W.trigger)){
    W.trigger=false;am.m--;W.nextShot=1/(def.rate*(def.spinup?Math.max(.35,W.spin):1));
    W.gun.muzzle.getWorldPosition(_wb);aimPoint(_wc);_wa.copy(_wc).sub(_wb).normalize();
    let homing=null;if(def.id==='firework'){let bd=1e9;for(const t of weaponTargets()){if(!(t.ref&&t.ref.isRanger))continue;_wc.copy(t.pos).sub(camera.position);const al=_wc.dot(aimDir(_wq.__v||(_wq.__v=new THREE.Vector3())));if(al<0)continue;const dd=_wc.length();const ang=al/dd;if(ang>.9&&dd<bd){bd=dd;homing={pos:t.pos};}}}
    W.shotAt=performance.now();W.sys.fire(def.id,_wb,_wa,homing?{homingTarget:homing}:undefined);W.sys.muzzleFlash(W.gun.muzzle,def.id);if(W.gun.state&&W.gun.state.kick)W.gun.state.kick();
    W.heat+=def.heatPerShot;if(W.heat>=1){W.heat=1;W.over=true;if(audio.ctx)WP.weaponSound(def.id,audio.ctx,audio.sfx,'overheat');floatText('Overheated!');}
    // recoil: a steady kick up plus a smooth sideways wave that each burst follows (it all recovers, see above)
    {const k=def.recoil*(W.aiming?.5:1)*(scoped()?clamp(W.zoom*3,.3,1):1);
      W.burst=W.clock-W.lastShot<Math.max(.35,1.5/def.rate)?W.burst+1:0;if(!W.burst)W.seed=R(0,TAU);W.lastShot=W.clock;
      const p0=camPitch;camPitch=clamp(camPitch-k,AIM_UP,1.25);W.kick+=p0-camPitch;
      const ky=k*.35*Math.sin(W.burst*.55+W.seed);camYaw+=ky;W.kickY+=ky;}
    W.shake=Math.max(W.shake,def.shake);W.punch+=def.shake*.012;W.gunKick=Math.min(1.2,W.gunKick+(def.auto?.18:.45)+def.recoil*5);
    W.shotNow=true;W.shotK=1;if(W.ml)W.ml.color.setHex(def.color);
    if(audio.ctx)WP.weaponSound(def.id,audio.ctx,audio.sfx,'fire');
    state.stats.shots=(state.stats.shots||0)+1;state.stats.gunUse=state.stats.gunUse||{};state.stats.gunUse[def.id]=(state.stats.gunUse[def.id]||0)+1;
    // burners nearby react
    if(frameNo%3===0)for(let i=0;i<crowdN;i++){if((cX[i]-P.pos.x)**2+(cZ[i]-P.pos.z)**2<200)crowdCheer(i,1.5);}
  }
  // the shots light the ground (strongest at night): one soft swell that stays on while the gun keeps firing, never a flicker (SAFE)
  W.mlI=LOOKS.SAFE.swell(W.mlS,dt,W.shotNow,.07);W.shotNow=false;W.mlK=W.mlI>.02?W.mlK+(W.shotK-W.mlK)*Math.min(1,dt*20):W.shotK; // a beam gun is on all the time, so it gives less than a shot
  if(W.ml){const lit=on&&W.mlI>.01&&W.gun;if(lit)W.gun.muzzle.getWorldPosition(W.ml.position);W.ml.intensity=lit?W.mlI*W.mlK*(2+night*8):0;}
  // the full target list (every Ranger, NPC and up to 1,500 burners) is only built while a gun is out or shots may still be flying (REVIEW 98)
  const needT=armed()||performance.now()-(W.shotAt||-1e9)<12000;
  const hits=W.sys.update(dt,{targets:needT?weaponTargets():NO_TARGETS,groundHeight,solid:null,light:clamp(1-night,.12,1)});
  if(hits&&hits.length)for(const h of hits)onWeaponHit(h);
  updateCrosshair();
}
function onWeaponHit(h){
  if(HB.onHit(h))return; // Harry Ballz, who guards the Man (harry.js)
  if(EC.onBlast(h))return; // pays for far splashes; mural squares, pop-up Rangers and job dust devils are handled there
  const ref=h.ref;
  if(ref&&(ref.isRanger||ref.p||ref.crowd!=null)&&!FR.fighting())blastAlarm(ref); // stray paint in a Greyscale fight doesn't call the Rangers
  if(ref&&ref.isRanger){rangerHit(ref,h);if(h.direct||h.effect!=='paint'){W.hitT=.18;
    // hit confirm: a short tick, at most about ten a second so the minigun doesn't turn it into a buzz
    if(audio.ctx&&W.clock-W.hmT>.09){W.hmT=W.clock;WP.weaponSound(h.weapon.id,audio.ctx,audio.sfx,'hitmark');}}}
  else if(ref&&ref.p){ref.happy=Math.max(ref.happy||0,2.5);}
  else if(ref&&ref.crowd!=null){crowdCheer(ref.crowd,2.5);}
  if(h.direct&&audio.ctx&&h.point&&h.point.distanceTo(P.pos)<60)WP.weaponSound(h.weapon.id,audio.ctx,audio.sfx,'impact');
}
// HUD: the view through the scope, with a black blink while the eye goes to the glass
function updateScope(){
  const k=SC.k,el=$('#scope'),on=k>0;if(el.hidden===on)el.hidden=!on;if(!on)return;
  el.style.setProperty('--in',k>.6?1:0);el.style.setProperty('--blk',(k<.6?k/.6:1-(k-.6)/.4).toFixed(2));
  if(k>.6&&frameNo%4===0){const t=SCOPE[SC.lvl].x+'×  ·  '+Math.round(aimPoint(_wc).distanceTo(P.pos))+' m',b=$('#scopeX');if(b.textContent!==t)b.textContent=t;}
}
// HUD: crosshair, heat, hotbar
function updateCrosshair(){
  const ch=$('#crosshair');if(!ch)return;const on=armed()&&state.started&&!LOOK.on;ch.hidden=!on;if(!on)return;ch.classList.toggle('scoped',SC.k>.5);
  const def=W.def;const moving=Math.hypot(P.vel.x,P.vel.z)>1;const spread=(def.spread*(W.aiming?.4:1)*(moving?1.6:1))*500+6;
  ch.style.setProperty('--sp',spread.toFixed(1)+'px');const rl=W.reloadT>0;ch.style.setProperty('--heat',(rl?1-W.reloadT/def.ammo.reload:W.heat).toFixed(3));ch.classList.toggle('reload',rl);ch.classList.toggle('hit',W.hitT>0);ch.classList.toggle('over',W.over);ch.style.setProperty('--wc','#'+def.color.toString(16).padStart(6,'0'));
  const a=ammoOf(def.id),am=$('#ammo'),txt=rl?'Reloading':a.m+' / '+a.r;if(am.textContent!==txt)am.textContent=txt;
  am.classList.toggle('low',!rl&&a.m<=def.ammo.mag*.25);
}
function renderHotbar(){
  const hb=$('#hotbar');if(!hb||!WP)return;
  hb.innerHTML=ownedGuns().slice(0,10).map((w,i)=>`<div class="slot${state.weapon===w.id?' on':''}" style="--wc:#${w.color.toString(16).padStart(6,'0')}"><b>${(i+1)%10}</b><span>${esc(w.name)}</span></div>`).join('');
  hb.hidden=!state.weapons||!state.weapons.length;
}

// ================= THE MANHUNT: the Dusty City Rangers are looking for Phoenix =================
// Word got around that a fiery bird-person has been seen flying over the city. The Rangers would very much
// like to "have a chat". Wanted level 0–5 stars. Hide, blend into crowds, change costumes, or ride out a dust storm.
const _UPV=new THREE.Vector3(0,1,0);
const RG={list:[],drones:[],towers:[],blimp:null,heli:null,swat:null,outpost:null,outpostSpot:null,hides:[],racks:[],spawnT:3,seenT:0,searchT:0,lastSeen:new THREE.Vector3(),everSeen:false,disguise:0,iconTex:{}};
const RANGER_LINES=['Phoenix! Hold up, we just want to talk!','Bird-person spotted! Moving in.','Copy that, flaming feathers at my twelve.','Sir! Ma’am! Wings! Please stop!','Dispatch, I have eyes on the Phoenix.','Nobody flies over the Man on my shift!'];
const LOST_LINES=['Lost visual. Anyone see where the bird went?','Dispatch, Phoenix is gone. Again.','Checking the porta-potties… every single one.','Was that a costume change? Ugh.'];
function iconSprite(ch,col){
  const key=ch+col;let t=RG.iconTex[key];
  if(!t){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='rgba(20,15,11,.85)';g.beginPath();g.arc(64,64,52,0,TAU);g.fill();g.lineWidth=8;g.strokeStyle=col;g.stroke();g.fillStyle=col;g.font='900 78px Rubik, system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,64,70);t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;RG.iconTex[key]=t;}
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,depthTest:false,transparent:true}));sp.scale.set(.8,.8,.8);sp.position.y=2.55;sp.renderOrder=5;return sp;
}
function makeRanger(swat){
  const officer=!swat&&rnd()<.25;
  const c=swat?makeSwatLook():makeCharacter({mask:false,kind:officer?'knight':'rogue',body:0xd9c690,cape:0xb39a5e,hat:officer?0x8a7a4a:0xc9b57c,neon:0xffa21a});
  // khaki vest stripe + radio antenna so they read as Rangers from far away
  if(!swat&&OLD_PEOPLE){const vest=new THREE.Mesh(VEST,neon(0xffa21a,.6));vest.rotation.x=Math.PI/2;vest.position.y=.74;c.g.add(vest);
    const ant=M(G.cyl,mat(0x222222),.012,.5,.012,.18,2.05,-.12);c.g.add(ant);}
  const q=iconSprite('?','#ffd23f'),ex=iconSprite('!','#ff3b2e');q.visible=ex.visible=false;c.g.add(q,ex);
  scene.add(c.g);
  const r={isRanger:true,swat:!!swat,c,g:c.g,pos:c.g.position,heading:R(0,TAU),st:'patrol',stT:0,sus:0,target:new THREE.Vector3(),fx:null,fxT:0,fxIcon:null,speed:0,q,ex,radioT:R(2,8),bob:0,lift:0,vy:0,officer,air:false,jet:null,phase:R(0,TAU)};
  RG.list.push(r);return r;
}
function rangerSpawnPoint(minD,maxD){
  const f=P.pos;let best=null;
  for(let k=0;k<12;k++){const a=camYaw+R(-1.3,1.3);const d=R(minD,maxD);const p=new THREE.Vector3(f.x+Math.sin(a)*d,0,f.z+Math.cos(a)*d);// behind-ish the camera means out of view
    if(Math.hypot(p.x,p.z)>FENCE_IN-12)continue;collide(p,.6);best=p;break;}
  return best||new THREE.Vector3(f.x+R(-90,90),0,f.z+R(-90,90));
}
function buildManhunt(){
  for(let i=0;i<6;i++){const r=makeRanger();r.pos.copy(rangerSpawnPoint(60,160));newPatrol(r);}
  // outpost
  const op=clockPos(4.3,300);collide(op,6);
  if(PR&&PR.buildRangerOutpost){const b=compactProp(PR.buildRangerOutpost());b.g.position.set(op.x,0,op.z);b.g.rotation.y=-4.3/12*TAU+Math.PI;scene.add(b.g);RG.outpost=b;
    if(b.obs)for(const o of b.obs){const c=Math.cos(b.g.rotation.y),s2=Math.sin(b.g.rotation.y);obstacles.push({x:op.x+o[0]*c+o[1]*s2,z:op.z-o[0]*s2+o[1]*c,r:o[2]});}
    RG.outpostSpot=b.spot?b.g.localToWorld(b.spot.clone()):op.clone();}
  else RG.outpostSpot=op.clone();
  RG.outpostSpot.y=0;
  buildJailPen(op);
  // searchlight towers around the city
  if(PR&&PR.buildSearchTower)for(const [h,r] of [[2.5,470],[5,480],[7,480],[9.5,470],[12,250],[3,150],[9,150]]){const p=clockPos(h,r);collide(p,3);const b0=PR.buildSearchTower();const b=compactProp(b0,[b0.head,b0.beam]);b.g.position.set(p.x,0,p.z);scene.add(b.g);
    if(b.obs)for(const o of b.obs)obstacles.push({x:p.x+o[0],z:p.z+o[1],r:o[2]});RG.towers.push({b,pos:new THREE.Vector3(p.x,0,p.z),ph:R(0,TAU),sp:R(.25,.45),aim:new THREE.Vector3()});}
  // porta-potty hiding spots: one decorated porta in every camp district, plus the static banks
  if(PR&&PR.buildPorta)for(let i=0;i<22;i++){const h=2.3+i*(7.4/22),r=pick(STREETS)[1]+R(-2,2);const p=clockPos(h,r);collide(p,1.2);const b0=PR.buildPorta();const b=compactProp(b0,[b0.door]);b.g.position.set(p.x,0,p.z);b.g.rotation.y=-h/12*TAU+(rnd()<.5?0:Math.PI);scene.add(b.g);obstacles.push({x:p.x,z:p.z,r:.9});
    const front=new THREE.Vector3(0,0,1.4).applyAxisAngle(_UPV,b.g.rotation.y).add(b.g.position);RG.hides.push({b,pos:new THREE.Vector3(p.x,0,p.z),front,door:0,want:0,occ:false});}
  // free costume racks: change your look, lose the heat
  if(PR&&PR.buildCostumeRack)for(const [h,r] of [[2.5,305],[4,335],[5.5,395],[6.5,305],[8,335],[9.5,395],[7.25,350],[3,425],[9,425]]){const p=clockPos(h,r);collide(p,2);const b=compactProp(PR.buildCostumeRack());b.g.position.set(p.x,0,p.z);b.g.rotation.y=-h/12*TAU+Math.PI;scene.add(b.g);
    if(b.obs)for(const o of b.obs){const c=Math.cos(b.g.rotation.y),s2=Math.sin(b.g.rotation.y);obstacles.push({x:p.x+o[0]*c+o[1]*s2,z:p.z-o[0]*s2+o[1]*c,r:o[2]});}RG.racks.push({b,pos:new THREE.Vector3(p.x,0,p.z),cool:0});}
}
function newPatrol(r){const f=P.pos;const a=R(0,TAU),d=R(15,70);r.target.set(r.pos.x+Math.sin(a)*d,0,r.pos.z+Math.cos(a)*d);if(rnd()<.35)r.target.set(f.x+R(-60,60),0,f.z+R(-60,60));if(Math.hypot(r.target.x,r.target.z)>FENCE_IN-15)r.target.multiplyScalar(.8);}
function wantedStars(){return Math.floor(state.wanted||0);}
function setWanted(v){if(jailed()){state.wanted=0;return;}const before=wantedStars();state.wanted=clamp(v,0,5.99);const after=wantedStars();
  if(after>before){sfx.ranger();if(after>=2&&before<2)toast('More Rangers are joining the search.');if(after===3)toast('Drones and a Ranger helicopter full of Rangers are on the way. Stay under cover!');if(after>=4&&before<4)toast('SWAT team incoming! They are faster and shake off your blasts sooner. Lose them!');if(after===5)toast('The Ranger blimp is out. They really want that chat.');}
}
// Everything Phoenix does to earn stars goes through addHeat. Each star is harder to get than the one before:
// STAR_GAIN is how much of the raw amount counts at 0, 1, 2, 3, 4 and 5 stars (lower = slower climb).
const STAR_GAIN=[1,.5,.3,.18,.1,.1];
// once the Rangers are friends (S25), only blasting a Ranger earns the first star
function addHeat(raw){if(FR.friends()&&wantedStars()<1)return;setWanted((state.wanted||0)+raw*STAR_GAIN[wantedStars()]);}
// can this ranger see Phoenix right now? returns detection rate (0 = not seen)
function playerVisibility(){
  if(P.hidden)return 0;let v=1;
  if(P.flying||P.sky)v*=2.5;
  if(P.vehicle)v*=P.vehicle.kind==='art'?.6:1.2;
  if(!P.vehicle&&!P.flying&&!P.sky){const crowd=crowdAround(P.pos.x,P.pos.z,6);if(crowd>=5)v*=P.dancing?.12:.35;else if(crowd>=2)v*=.7;}
  if(RG.disguise>0)v*=.45;
  if(P.sitting)v*=.6;
  return v;
}
function crowdAround(x,z,rad){let n=CLUBS.dancersNear(x,z,rad);const r2=rad*rad;for(let i=0;i<crowdN;i+=2){if(!crowdActive(i))continue;if((cX[i]-x)**2+(cZ[i]-z)**2<r2)n+=2;}for(const q of npcs){const g=q.p.g.position;if((g.x-x)**2+(g.z-z)**2<r2)n++;}return n;}
function lineClear(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(b.y>9)return true;
  for(let t=2;t<len-1.5;t+=1.5){const x=a.x+dx*t/len,z=a.z+dz*t/len;for(const o of obstaclesNear(x,z)){if(o.ramp||o.r<.7)continue;if((x-o.x)**2+(z-o.z)**2<o.r*o.r)return false;}}
  return true;
}
function viewDist(){const base=lerp(28,48,1-night);return lerp(base,9,state.dust)*(1-state.rain*.3);}
// Jetpacks: while Phoenix is wanted and on the wing, Rangers who are after him take off too, and can grab him in mid-air.
// Their top speed sits around Phoenix's normal flying speed (19), so Shift is the way to shake them, more so with more stars.
const jetSpeed=st=>12+st*1.6;
function makeJetpack(r){
  const g=new THREE.Group(),flames=[],steel=mat(0x6a6f76,{metalness:.7,roughness:.35});
  for(const s2 of [-1,1]){g.add(M(G.cyl,steel,.13,.6,.13,s2*.17,.78,-.4),M(G.sph,mat(0xff7a1f),.13,.13,.13,s2*.17,1.08,-.4));
    const fl=M(G.cone6,neon(0xffa02e,1.4),.11,.6,.11,s2*.17,.18,-.4);fl.rotation.x=Math.PI;flames.push(fl);g.add(fl);}
  r.g.rotation.order='YXZ';r.g.add(g);r.jet={g,flames};
}
function stowJetpack(r){r.air=false;r.vy=0;r.g.rotation.x=0;if(r.jet)r.jet.g.visible=false;}
// flying height of one Ranger: climb to Phoenix (or to where he was last seen), or sink gently back to the ground
function updateJetpack(r,up,f,st,dt,t){
  if(up&&!r.air){r.air=true;r.vy=0;if(!r.jet)makeJetpack(r);r.jet.g.visible=true;
    if(!RG.jetHint){RG.jetHint=true;toast(`The Rangers have jetpacks! ${touch.on?'Tap Run':'Hold Shift'} to outfly them.`);}
    if(rnd()<.4)rangerSay(r,pick(['Jetpacks on! After that bird!','Two can play at that, Phoenix!','Ranger air patrol, lifting off!']));}
  if(!r.air)return;
  const top=jetSpeed(st);let vy=-9;
  if(up){const ty=Math.max(1.5,r.st==='chase'||r.hold?f.y:RG.lastSeen.y);vy=clamp((ty-r.pos.y)*2.5,-top,top);}
  r.vy=lerp(r.vy,vy,Math.min(1,dt*4));r.pos.y=Math.max(0,r.pos.y+r.vy*dt);
  if(!up&&r.pos.y<=0){stowJetpack(r);return;}
  r.g.rotation.x=lerp(r.g.rotation.x,clamp(r.speed*.035,0,.65),Math.min(1,dt*4));
  for(const fl of r.jet.flames){const k=(up?1:.55)*(.8+.3*Math.sin(t*38+r.heading+fl.position.x*20));fl.scale.y=.6*k;fl.position.y=.48-.3*k;}
}
function updateManhunt(dt){
  if(!RG.list.length)return;
  RG.grace=Math.max(0,(RG.grace||0)-dt);RG.alarmT=Math.max(0,(RG.alarmT||0)-dt);
  const f=P.vehicle?P.vehicle.pos:P.pos;const st=wantedStars();const vd=viewDist();
  // no stars, no trouble: Rangers, drones and searchlights only look for Phoenix once he has earned a star (blasting or speeding, or the Ember story)
  const vis=st===0||RG.grace>0||P.ride?0:playerVisibility();
  RG.disguise=Math.max(0,RG.disguise-dt);
  let seenNow=false,seer=null;
  // keep the right number of rangers near Phoenix
  const want=6+st*2;RG.spawnT-=dt;
  if(RG.spawnT<=0){RG.spawnT=st?2.5:6;
    let far=null;for(const r of RG.list){if(d2(r.pos,f)>230&&r.st!=='chase'){far=r;break;}}
    if(far){far.pos.copy(rangerSpawnPoint(st?55:80,st?120:170));far.st=st?'search':'patrol';far.stT=0;far.sus=0;if(st)far.target.copy(RG.lastSeen).add(_wa.set(R(-12,12),0,R(-12,12)));else newPatrol(far);}
    else if(RG.list.length<want&&RG.list.length<18){const r=makeRanger();r.pos.copy(rangerSpawnPoint(st?55:80,st?120:170));r.st=st?'search':'patrol';if(st)r.target.copy(RG.lastSeen);else newPatrol(r);}}
  const t=performance.now()*.001;
  for(const r of RG.list){
    const d=d2(r.pos,f);const near=d<220;r.g.visible=d<260;
    if(r.rope){ropeRanger(r,dt,d,vis);continue;}
    // status effects from the guns
    if(r.fx){r.fxT-=dt;if(r.fxT<=0){r.fx=null;if(r.fxIcon){r.g.remove(r.fxIcon);r.fxIcon=null;}r.lift=0;}}
    if(r.fxIcon&&r.fxIcon.userData.update)r.fxIcon.userData.update(dt,t);
    const fx=r.fx;
    if(fx==='stun'||fx==='knockback'){r.speed=0;if(r.air)stowJetpack(r);if(near){play(r.c,r.fxT>.6?'Lie_Idle':'Sit_Floor_Idle',.2);r.c.mixer.update(dt);}r.q.visible=r.ex.visible=false;r.g.position.y-=Math.min(r.g.position.y*Math.min(1,dt*6),40*dt);continue;}
    if(fx==='trap'){r.speed=0;if(r.air)stowJetpack(r);r.lift=Math.min(3.2,r.lift+dt*1.6);{const by=r.lift+Math.sin(t*2+r.heading)*.15;r.g.position.y=Math.max(by,r.g.position.y-12*dt);}r.g.rotation.y+=dt*.8;if(near){play(r.c,'Jump_Idle',.2);r.c.mixer.update(dt);}r.q.visible=r.ex.visible=false;continue;}
    if(r.g.position.y>0&&!r.air){r.vy-=20*dt;r.g.position.y=Math.max(0,r.g.position.y+r.vy*dt);if(r.g.position.y===0)r.vy=0;}
    // perception
    if(st===0){r.sus=0;if(r.st!=='patrol'){r.st='patrol';r.stT=0;newPatrol(r);}} // stars gone: call off the chase
    let sees=0;const blind=fx==='blind'||fx==='confuse';
    if(!blind&&vis>0&&d<vd*(P.flying||P.sky?3:1)){
      const ang=Math.atan2(f.x-r.pos.x,f.z-r.pos.z);const da=Math.abs(((ang-r.heading+Math.PI)%TAU+TAU)%TAU-Math.PI);
      if((da<1.0||d<5)&&lineClear(r.pos,f))sees=vis*(1.4-d/(vd*1.6))*(r.st==='chase'||r.st==='search'?2:1)*(st?1.6:1);}
    if(sees>0){r.sus=Math.min(1.2,r.sus+dt*sees*1.15);}else r.sus=Math.max(0,r.sus-dt*.25);
    if(r.sus>=1){seenNow=true;seer=r;if(r.st!=='chase'){r.st='chase';r.stT=0;if(rnd()<.6)rangerSay(r,pick(r.swat?SWAT_LINES:RANGER_LINES));}}
    else if(r.sus>.25&&r.st==='patrol'){r.st='notice';r.stT=0;}
    // behaviour
    r.stT+=dt;let tx=r.target.x,tz=r.target.z,spd=0;
    if(fx==='confuse'){if(r.stT>1.2){r.stT=0;r.target.set(r.pos.x+R(-8,8),0,r.pos.z+R(-8,8));}spd=2.5;}
    else if(r.st==='chase'){tx=f.x;tz=f.z;spd=7+st*.65+(r.swat?.8:0);if(sees<=0&&r.sus<.6){r.st='search';r.stT=0;r.target.copy(RG.lastSeen);}}
    else if(r.st==='notice'){tx=f.x;tz=f.z;spd=0;if(r.sus<.1){r.st='patrol';newPatrol(r);}}
    else if(r.st==='search'){spd=RG.alarmT>0?7+st*.5:4.2+st*.3;/* running to a blast, or just looking around */if(d2(r.pos,r.target)<2.5){r.target.set(RG.lastSeen.x+R(-18,18),0,RG.lastSeen.z+R(-18,18));}if(r.stT>30&&!st){r.st='patrol';newPatrol(r);}}
    else{spd=r.help?6.5:1.6;if(!r.help&&(d2(r.pos,r.target)<2||r.stT>25)){r.stT=0;newPatrol(r);}}
    if(fx==='slow')spd*=.3;if(fx==='blind')spd=Math.min(spd,2);
    const up=st>0&&P.flying&&fx!=='blind'&&fx!=='confuse'&&(r.st==='chase'||r.st==='search');
    updateJetpack(r,up,f,st,dt,t);
    if(r.air&&up){ // spread out on the way in so a squad doesn't stack up, then ease in close
      if(P.struggle&&!r.hold){tx=f.x+Math.sin(r.phase)*5;tz=f.z+Math.cos(r.phase)*5;} // one Ranger holds on, the rest circle round
      else if(r.st==='chase'&&d>8){const w=Math.min(5,d*.15);tx+=Math.sin(r.phase)*w;tz+=Math.cos(r.phase)*w;}
      spd=Math.min(jetSpeed(st)*(r.st==='chase'?1:.8)*(fx==='slow'?.3:1),Math.hypot(tx-r.pos.x,tz-r.pos.z)*3);}
    if(r.hold){spd=0;tx=r.pos.x+Math.sin(r.heading);tz=r.pos.z+Math.cos(r.heading);}
    if(!r.air&&!r.hold){const w=CLUBS.steer(r.pos.x,r.pos.z,tx,tz)||SHOPS.steer(r.pos.x,r.pos.z,tx,tz);if(w){tx=w.x;tz=w.z;}} // Rangers use the doors of clubs and shops too
    const wantH=Math.atan2(tx-r.pos.x,tz-r.pos.z);r.heading=lerpAngle(r.heading,wantH,Math.min(1,dt*(r.st==='chase'?7:3)));
    r.speed=lerp(r.speed,spd,Math.min(1,dt*4));
    r.pos.x+=Math.sin(r.heading)*r.speed*dt;r.pos.z+=Math.cos(r.heading)*r.speed*dt;
    if(r.air&&!r.hold)for(const q of RG.list){if(q===r||!q.air)continue;const qx=r.pos.x-q.pos.x,qz=r.pos.z-q.pos.z,qd=Math.hypot(qx,qz); // keep elbow room in the air
      if(qd<2.2&&Math.abs(r.pos.y-q.pos.y)<2.2){const k=(2.2-qd)*Math.min(1,dt*5);r.pos.x+=(qd>.01?qx/qd:Math.sin(r.phase))*k;r.pos.z+=(qd>.01?qz/qd:Math.cos(r.phase))*k;}}
    const bump=r.pos.y<4&&collide(r.pos,.4,true);
    if(bump&&r.st==='search'&&RG.alarmT>0){ // running to a blast: sidestep whatever is in the way, then carry on
      if(W.clock>(r.detourT||0)){r.detourT=W.clock+1.2;const a=Math.atan2(RG.lastSeen.x-r.pos.x,RG.lastSeen.z-r.pos.z)+(rnd()<.5?-1:1)*R(.8,1.7);r.target.set(r.pos.x+Math.sin(a)*9,0,r.pos.z+Math.cos(a)*9);}
    }else if(bump&&r.st!=='chase')r.target.set(r.pos.x+R(-20,20),0,r.pos.z+R(-20,20));
    r.g.rotation.y=r.heading;
    if(near){if(d>90&&frameNo%3)continue;if(r.air){play(r.c,'Jump_Idle',.2);r.c.mixer.update(dt*(d>90?3:1));}else animPerson(r.c,r.speed>.3?'walk':(r.st==='notice'?'idle':'idle'),dt*(d>90?3:1),r.speed);}
    r.q.visible=r.st==='notice'||(r.st==='search'&&Math.sin(t*4)>0);r.ex.visible=r.st==='chase';
    r.radioT-=dt;
    // caught!
    if(r.st==='chase'&&!fx&&!P.roll&&d<(P.vehicle?P.vehicle.r+1.2:1.25)&&!P.flying&&!P.sky&&!P.ride&&f.y<2.5&&r.pos.y<2.5)caught(r);
    else if(r.st==='chase'&&!fx&&r.air&&P.flying&&!(RG.grace>0)&&Math.hypot(d,r.pos.y-f.y)<1.9)caught(r);
  }
  // drones, towers, blimp
  const report=(seen,who)=>{if(seen){seenNow=true;seer=seer||who;}};
  updateDrones(dt,f,vis,st,report);updateHeli(dt,f,vis,st,report);updateSwat(dt,f,st);
  // wanted level bookkeeping
  if(seenNow){RG.lastSeen.copy(f);RG.seenT=0;RG.everSeen=true; // being seen never gives the first star
    if(P.flying||P.sky)addHeat(dt*.25);
    for(const r of RG.list){if(r.st!=='chase'&&!r.fx&&d2(r.pos,f)<60&&r.st!=='search'){r.st='search';r.stT=0;r.target.copy(f);}}
  }else if(st>0){RG.seenT+=dt;const need=7+st*3;if(RG.seenT>need){RG.seenT=0;setWanted(state.wanted-1);if(wantedStars()===0){toast(pick(LOST_LINES).replace(/^/,'Ranger radio: "')+'"');floatText('You got away');addKarma(5,'clean getaway');state.stats.escapes=(state.stats.escapes||0)+1;for(const r of RG.list){if(r.st!=='patrol'){r.st='patrol';newPatrol(r);}}}}}
  grade.uniforms.uAlert.value=lerp(grade.uniforms.uAlert.value,st>0&&RG.seenT<1.5?LOOKS.SAFE.amount(Math.min(1,.4+st*.15)):0,Math.min(1,dt*3));
  for(let i=RG.list.length-1;i>=0;i--){const r=RG.list[i];if(!(r.heli||r.swat)||r.rope)continue;const d=d2(r.pos,f);if((st<(r.swat?4:3)&&d>140)||(st===0&&d>80)){disposeCharacter(r.g);RG.list.splice(i,1);}}
  updateHides(dt);updateRacks(dt);
}
function rangerSay(r,line){if(r.radioT>0)return;r.radioT=R(6,12);if(d2(r.pos,P.pos)<60){const b=makeBubble(line);b.position.y=3.2;r.g.add(b);setTimeout(()=>{r.g.remove(b);b.material.map.dispose();b.material.dispose();},3200);}sfx.ranger();}
function rangerHit(r,h){
  const e=h.effect||'stun';const dur=(h.effectDur||3)*(h.direct?1:.7)*(r.swat?.55:1); // SWAT armor: effects wear off sooner
  const was=!!r.fx;
  if(r.fx&&r.fxIcon){r.g.remove(r.fxIcon);r.fxIcon=null;}
  r.fx=e;r.fxT=Math.max(r.fxT||0,dur);r.st='search';r.sus=Math.max(r.sus,.6);
  if(WP&&WP.hitEffectSprite){r.fxIcon=WP.hitEffectSprite(e);r.fxIcon.position.y=2.4;r.g.add(r.fxIcon);}
  if(e==='knockback'&&h.dir){r.pos.addScaledVector(_wa.set(h.dir.x,0,h.dir.z).normalize(),4);r.vy=6;r.g.position.y=Math.max(.01,r.g.position.y);collide(r.pos,.4,true);}
  if(e==='trap')r.lift=Math.max(r.lift,.2);
  state.stats.stunned=(state.stats.stunned||0)+(h.direct?1:0);state.stats.hits=(state.stats.hits||0)+1;
  RG.lastSeen.copy(P.pos);RG.seenT=0;if(h.direct&&!was&&!(FR.friends()&&FR.fighting())){addHeat(.25);if(wantedStars()<1)setWanted(1);}
  if(h.direct&&rnd()<.3)rangerSay(r,pick(['Hey! That’s glitter! That never comes out!','Paint?! I just washed this vest!','Ooh, pretty… I mean, stop!','I can’t see! Is it art? Is this art?']));
}
// Blasting a burner or a Ranger brings the Rangers: at least one star, and everyone in earshot runs to where the shot came from.
// Burners add a quarter star of heat (less with more stars, see STAR_GAIN), at most one a second and once per person every 4 s, so a minigun can't jump straight to 5 stars.
// (Rangers add theirs in rangerHit.)
const ALARM_R=170,ALARM_RUN=12;
function blastAlarm(ref){
  if(!ref.isRanger&&ST.practising())return; // Tinker's range: stray paint on a burner is part of practice
  if(jailed()||FR.friends()&&!ref.isRanger&&wantedStars()<1)return;const was=wantedStars();let add=0;
  if(!ref.isRanger&&W.clock-(RG.crimeT??-99)>1&&W.clock-(ref._crimeT??-99)>4){RG.crimeT=ref._crimeT=W.clock;add=.25;}
  if(add)addHeat(add);if(wantedStars()<1)setWanted(1);
  RG.lastSeen.copy(P.pos);RG.seenT=0;RG.alarmT=ALARM_RUN;RG.spawnT=Math.min(RG.spawnT,.5);
  for(const r of RG.list){if(r.rope||r.st==='chase'||d2(r.pos,P.pos)>ALARM_R)continue;r.st='search';r.stT=0;r.target.copy(P.pos);}
  if(was<1)toast(ref.isRanger?'You blasted a Ranger! The others are coming for you. Run!':'You blasted a burner! The Rangers heard it and are coming for you. Run!');
}
let caughtLock=false;
// Break free: when a Ranger grabs Phoenix on foot, mash Space (or Jump) to wriggle out.
// Harder with more stars, more Rangers close by, and every recent escape. Success = the Ranger lands on their backside and more heat: a full star at 1 star, less the more stars there are.
const STRUGGLE_DUR=3.5;
function caught(r){
  if(caughtLock||jailed())return;
  if(!P.vehicle&&!P.struggle){startStruggle(r);return;} // r is null when the Ranger truck grabs you
  rangerChat();
}
function startStruggle(r){
  caughtLock=true;sfx.ranger();const f=P.pos;
  const near=RG.list.filter(q=>q!==r&&!q.fx&&d2(q.pos,f)<15).length;
  const now=performance.now();RG.escapes=(RG.escapes||[]).filter(t=>now-t<120000);
  const drain=.18+wantedStars()*.04+near*.04+RG.escapes.length*.1;
  P.struggle={r,t:0,prog:.2,drain};if(r){r.hold=true;r.heading=Math.atan2(f.x-r.pos.x,f.z-r.pos.z);}else ranger.speed=0;P.vel.set(0,0,0);P.sitting=P.dancing=false;
  if(P.roll){P.roll=null;player.model.rotation.x=0;player.model.position.set(0,0,0);}
  $('#strHint').textContent=touch.on?'Tap Jump as fast as you can!':'Mash Space!';$('#struggle').hidden=false;
  if(r&&rnd()<.7)rangerSay(r,pick(['Gotcha, birdie!','Easy now, Phoenix.','Hold still!','Got a wing!']));
}
function struggleTap(){const S=P.struggle;if(!S)return;S.prog=Math.min(1.05,S.prog+.075);sfx.tick&&sfx.tick();emitTrail(P.pos.x,P.pos.y+1.4,P.pos.z,.4);}
function updateStruggle(dt){
  const S=P.struggle;if(!S)return;S.t+=dt;S.prog=Math.max(0,S.prog-S.drain*dt);
  P.vel.set(0,0,0);player.g.rotation.z=Math.sin(S.t*28)*.14*(.5+S.prog);
  $('#strBar').style.width=Math.round(clamp(S.prog,0,1)*100)+'%';$('#strTime').style.width=Math.round(clamp(1-S.t/STRUGGLE_DUR,0,1)*100)+'%';
  if(S.prog>=1)breakFree();
  else if(S.t>=STRUGGLE_DUR){endStruggle();rangerChat();}
}
function endStruggle(){const S=P.struggle;if(!S)return;if(S.r)S.r.hold=false;P.struggle=null;caughtLock=false;player.g.rotation.z=0;$('#struggle').hidden=true;}
function breakFree(){
  const r=P.struggle.r,before=wantedStars();endStruggle();
  if(r)rangerHit(r,{effect:'stun',effectDur:2.5,direct:true});else{ranger.speed=-6;ranger.heading+=Math.PI*.6;}
  for(let i=0;i<40;i++)emitTrail(P.pos.x,P.pos.y+1.2,P.pos.z,1.4);
  RG.escapes.push(performance.now());RG.grace=1.2;addHeat(2);RG.lastSeen.copy(P.pos);
  state.stats.breakouts=(state.stats.breakouts||0)+1;sfx.whoosh(0);if(sfx.boom)sfx.boom();
  stuntText('BROKE FREE!',wantedStars()>before?'The Rangers are not happy. +1 star':'The Rangers are not happy.');
  toast('Phoenix bursts free in a shower of sparks! Run!');
}
function rangerChat(){
  if(caughtLock||jailed())return;caughtLock=true;sfx.ranger();state.stats.rangers++;
  modal('Ranger chat',ST.chatLine()||pick([
    'A Ranger in a dusty khaki vest catches up, completely out of breath. "Phoenix. Buddy. You cannot keep flying over the burn perimeter. People think you’re a firework." They walk you to the outpost for a cup of tea and a long talk about airspace.',
    '"Gotcha!" The Ranger grins and taps your shoulder. "Tag, you’re talked-to." Twenty minutes later you know far more about playa safety than you ever wanted to.',
    'The Ranger doesn’t even look mad. "Look, the wings are amazing. But the glitter cannon? We’re finding sparkles in the porta-potties." You’re escorted to the outpost for a friendly chat.']),'Fair enough',()=>{
    if(P.ride)clearAir();if(P.vehicle)exitVehicle();if(P.flying){P.flying=false;P.fv.set(0,0,0);P.vy=0;P.onGround=true;}if(state.job&&state.job.id==='shuttle')endJob(false,'The Rangers hand the art car back to its crew.',0);
    const sp=RG.outpostSpot||CAMP;P.pos.set(sp.x+R(-2,2),0,sp.z+R(-2,2));P.vel.set(0,0,0);
    state.wanted=0;RG.seenT=0;addKarma(-5,'ranger chat');
    for(const q of RG.list){q.st='patrol';q.sus=0;q.pos.copy(rangerSpawnPoint(80,170));newPatrol(q);}
    caughtLock=false;rangerStrike();});
}
// ================= Ranger jail: every fifth Ranger chat, Phoenix sits out one real minute in a holding pen beside the outpost =================
const JAIL_STRIKES=5,JAIL_TIME=60;
const JAIL={c:null,r:4.2,gateDir:new THREE.Vector3(1,0,0),shown:-1};
function jailed(){return !!(state.jail&&state.jail.left>0);}
function buildJailPen(op){
  // an empty lot about 19 m along the block from the outpost (checked clear of camps, shades and art with a raycast sweep)
  const c=clockPos(4.14,305);collide(c,JAIL.r+.6);c.y=0;JAIL.c=c;
  JAIL.gateDir.set(op.x-c.x,0,op.z-c.z).normalize(); // the gate faces the outpost
  const g=new THREE.Group();g.position.copy(c);scene.add(g);
  // orange snow fence: a diamond lattice with see-through holes
  const lc=document.createElement('canvas');lc.width=128;lc.height=64;const x=lc.getContext('2d');
  x.strokeStyle='#ff6a1a';x.lineWidth=9;for(let i=-64;i<=192;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.stroke();x.beginPath();x.moveTo(i+64,0);x.lineTo(i,64);x.stroke();}
  x.fillStyle='#ff6a1a';x.fillRect(0,0,128,5);x.fillRect(0,59,128,5);
  const lt=new THREE.CanvasTexture(lc);lt.colorSpace=THREE.SRGBColorSpace;lt.wrapS=THREE.RepeatWrapping;lt.repeat.set(18,1);
  const fence=new THREE.Mesh(new THREE.CylinderGeometry(JAIL.r,JAIL.r,1.2,48,1,true),new THREE.MeshStandardMaterial({map:lt,alphaTest:.45,side:THREE.DoubleSide,roughness:.8}));
  fence.position.y=.68;fence.castShadow=true;g.add(fence);
  const postM=new THREE.MeshStandardMaterial({color:0x4a4f3a,roughness:.5,metalness:.6}),postG=new THREE.CylinderGeometry(.05,.05,1.5,6);
  const ga=Math.atan2(JAIL.gateDir.x,JAIL.gateDir.z);
  for(let i=0;i<14;i++){const a=ga+(i/14)*TAU;const m=new THREE.Mesh(postG,postM);m.position.set(Math.sin(a)*JAIL.r,.75,Math.cos(a)*JAIL.r);g.add(m);}
  // gate arch with the sign, facing the outpost
  const gx=JAIL.gateDir.x*JAIL.r,gz=JAIL.gateDir.z*JAIL.r,tx=JAIL.gateDir.z,tz=-JAIL.gateDir.x;
  const tallG=new THREE.CylinderGeometry(.07,.07,2.5,8);
  for(const s2 of [-1,1]){const m=new THREE.Mesh(tallG,postM);m.position.set(gx+tx*s2*1.1,1.25,gz+tz*s2*1.1);g.add(m);}
  const sc=document.createElement('canvas');sc.width=512;sc.height=128;const y=sc.getContext('2d');
  y.fillStyle='#5b6634';y.fillRect(0,0,512,128);y.strokeStyle='#ff7a1f';y.lineWidth=10;y.strokeRect(5,5,502,118);
  y.fillStyle='#f2c14e';y.font='900 62px "Trebuchet MS", sans-serif';y.textAlign='center';y.textBaseline='middle';y.fillText('RANGER JAIL',256,58);
  y.fillStyle='#eadcc0';y.font='700 22px "Trebuchet MS", sans-serif';y.fillText('one-minute timeout · no flying',256,104);
  const st=new THREE.CanvasTexture(sc);st.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),new THREE.MeshStandardMaterial({map:st,side:THREE.DoubleSide,roughness:.7}));
  sign.position.set(gx,2.25,gz);sign.rotation.y=ga;g.add(sign);
  // a bench to sit out the time on
  const bench=new THREE.Mesh(new THREE.BoxGeometry(1.8,.45,.55),new THREE.MeshStandardMaterial({color:0xd6c088,roughness:.85}));
  bench.position.set(-JAIL.gateDir.x*2.6,.225,-JAIL.gateDir.z*2.6);bench.rotation.y=ga;bench.castShadow=true;g.add(bench);
  // solid ring: goes straight into the collision grid (it was built before the manhunt props)
  for(let i=0;i<40;i++){const a=(i/40)*TAU;const o={x:c.x+Math.sin(a)*JAIL.r,z:c.z+Math.cos(a)*JAIL.r,r:.32};obstacles.push(o);
    if(ogReady){const k=ogKey(Math.floor(o.x/OGS),Math.floor(o.z/OGS));let l=OG.get(k);if(!l){l=[];OG.set(k,l);}l.push(o);
      // neighbours too, so a player standing across a cell edge still bumps it
      for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]]){const k2=ogKey(Math.floor(o.x/OGS)+dx,Math.floor(o.z/OGS)+dz);let l2=OG.get(k2);if(!l2){l2=[];OG.set(k2,l2);}l2.push(o);}BC.resetCells();}}
}
function rangerStrike(){
  state.strikes=(state.strikes||0)+1;
  if(state.strikes>=JAIL_STRIKES){state.strikes=0;goToJail(JAIL_TIME);return;}
  const left=JAIL_STRIKES-state.strikes;
  toast(`Ranger chat ${state.strikes} of ${JAIL_STRIKES}. ${left===1?'One more and it’s Ranger jail!':`${left} more and it’s Ranger jail.`}`);
}
function putInPen(){
  if(!JAIL.c)return;if(P.hidden)leaveHide(true);if(P.struggle)endStruggle();clearAir();
  P.pos.set(JAIL.c.x+R(-1,1),0,JAIL.c.z+R(-1,1));P.pos.y=groundHeight(P.pos.x,P.pos.z);P.vel.set(0,0,0);P.vy=0;P.onGround=true;P.sitting=P.dancing=false;
}
function goToJail(sec){
  state.jail={left:sec};state.stats.jailed=(state.stats.jailed||0)+1;
  putInPen();state.wanted=0;RG.seenT=0;
  for(const q of RG.list){q.st='patrol';q.sus=0;q.pos.copy(rangerSpawnPoint(80,170));newPatrol(q);}
  sfx.ranger();saveGame();
  modal('Ranger jail',`That’s ${JAIL_STRIKES} Ranger chats. The Ranger sighs, unhooks a little orange gate and waves you into the holding pen beside the outpost. "One minute, Phoenix. Have a think about airspace." No flying, no rides and no plane until your time is up.`,'Do my time');
}
function freeFromJail(){
  state.jail=null;JAIL.shown=-1;$('#jail').hidden=true;
  if(JAIL.c){const o=JAIL.gateDir;P.pos.set(JAIL.c.x+o.x*(JAIL.r+1.6),0,JAIL.c.z+o.z*(JAIL.r+1.6));P.pos.y=groundHeight(P.pos.x,P.pos.z);P.vel.set(0,0,0);P.heading=Math.atan2(o.x,o.z);}
  for(let i=0;i<30;i++)emitTrail(P.pos.x,P.pos.y+1.2,P.pos.z,1.2);
  sfx.chime();saveGame();
  toast('A Ranger swings the gate open. "Time served, Phoenix. Play nice out there." Your Ranger chats start over at zero.');
}
function updateJail(dt){
  if(!state.jail)return;
  if(!(state.jail.left>0)){freeFromJail();return;}
  if(P.dead>0)return; // let a burn-up play out; the clamp below brings Phoenix back to the pen
  state.jail.left=Math.min(state.jail.left,JAIL_TIME)-dt;state.wanted=0; // the cap shortens sentences saved when jail was longer
  if(P.vehicle||P.flying||P.sky||P.ride)clearAir();
  if(JAIL.c){const dx=P.pos.x-JAIL.c.x,dz=P.pos.z-JAIL.c.z,d=Math.hypot(dx,dz),lim=JAIL.r-.85;
    if(d>JAIL.r+3)putInPen();else if(d>lim){P.pos.x=JAIL.c.x+dx/d*lim;P.pos.z=JAIL.c.z+dz/d*lim;}}
  const s=Math.max(0,Math.ceil(state.jail.left));
  if(s!==JAIL.shown){JAIL.shown=s;$('#jail').hidden=false;$('#jailTime').textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
  if(state.jail.left<=0)freeFromJail();
}
// drones, searchlight towers and the blimp
const _drv=new THREE.Vector3();
function updateDrones(dt,f,vis,st,report){
  const t=performance.now()*.001;const wantDrones=st>=3||(st>=2&&night>.5)?Math.min(4,st-1):0;
  if(PR&&PR.buildRangerDrone)while(RG.drones.length<wantDrones){const b=PR.buildRangerDrone();scene.add(b.g);const p=rangerSpawnPoint(70,120);b.g.position.set(p.x,28,p.z);RG.drones.push({b,pos:b.g.position,ph:R(0,TAU),r:R(10,22)});}
  for(let i=RG.drones.length-1;i>=0;i--){const dr=RG.drones[i];
    if(i>=wantDrones){dr.pos.y+=dt*15;if(dr.pos.y>120){scene.remove(dr.b.g);RG.drones.splice(i,1);}continue;}
    const c=RG.lastSeen;const a=t*.6+dr.ph;_drv.set(c.x+Math.cos(a)*dr.r,24+Math.sin(t+dr.ph)*2,c.z+Math.sin(a*1.3)*dr.r);
    dr.pos.lerp(_drv,Math.min(1,dt*.8));dr.b.update&&dr.b.update(dt,t,{night});
    if(dr.b.cone){dr.b.cone.scale.set(1,dr.pos.y,1);}
    if(vis>0&&Math.hypot(f.x-dr.pos.x,f.z-dr.pos.z)<6.5&&f.y<dr.pos.y)report(true,dr);
  }
  for(const tw of RG.towers){const d=d2(tw.pos,f);const act=night>.4||st>=2;tw.b.g.visible=d<900;if(!tw.b.g.visible)continue;tw.b.update&&tw.b.update(dt,t,{night});
    if(tw.b.beam)tw.b.beam.visible=act;if(!act)continue;
    // sweep, and lock on to Phoenix if wanted and close
    const sweep=t*tw.sp+tw.ph;const R0=st>0&&d<140?d:60+Math.sin(sweep*.7)*35;
    _drv.set(tw.pos.x+Math.sin(sweep)*R0,0,tw.pos.z+Math.cos(sweep)*R0);if(st>0&&d<140)_drv.lerp(RG.lastSeen,.8);
    tw.aim.lerp(_drv,Math.min(1,dt*1.5));
    if(tw.b.head){const hp=new THREE.Vector3();tw.b.head.getWorldPosition(hp);const dx=tw.aim.x-hp.x,dz=tw.aim.z-hp.z,dy=-hp.y;const hd=Math.hypot(dx,dz);tw.b.head.rotation.y=Math.atan2(dx,dz)-tw.b.g.rotation.y;tw.b.head.rotation.x=-Math.atan2(dy,hd);if(tw.b.beam)tw.b.beam.scale.z=Math.hypot(hd,dy);}
    if(vis>0&&Math.hypot(f.x-tw.aim.x,f.z-tw.aim.z)<5&&f.y<20&&!P.hidden)report(true,tw);
  }
  if(st>=5&&!RG.blimp&&PR&&PR.buildRangerBlimp){const b=PR.buildRangerBlimp();scene.add(b.g);b.g.position.set(f.x+200,90,f.z);RG.blimp={b,pos:b.g.position};}
  if(RG.blimp){const B=RG.blimp;const tgt=st>=4?RG.lastSeen:_drv.set(B.pos.x+300,0,B.pos.z);_drv.set(tgt.x,st>=4?85:140,tgt.z);B.pos.lerp(_drv,Math.min(1,dt*.15));B.b.g.rotation.y=lerpAngle(B.b.g.rotation.y,Math.atan2(tgt.x-B.pos.x,tgt.z-B.pos.z),dt*.3);B.b.update&&B.b.update(dt,t,{night});
    if(B.b.head)B.b.head.rotation.x=Math.PI/2;if(B.b.beam){B.b.beam.scale.z=B.pos.y;}
    if(vis>0&&st>=4&&Math.hypot(f.x-B.pos.x,f.z-B.pos.z)<9)report(true,B);
    if(st<4&&B.pos.y>130){scene.remove(B.b.g);RG.blimp=null;}}
}
// THE RANGER HELICOPTER: from 3 stars it flies in, hovers near where they last saw Phoenix and ropes a squad down
// (3★ 4 Rangers, 4★ 6, 5★ 8), then circles with a searchlight and comes back for another drop (sooner with more stars).
// Below 3 stars it flies away; its squad goes home once Phoenix is far from them.
const HELI_SQUAD=[0,0,0,4,6,8],HELI_AGAIN=[0,0,0,38,28,20],HELI_HOVER=12,HELI_CRUISE=32;
const _hv=new THREE.Vector3(),_hd=new THREE.Vector3();
function heliDropSpot(H){
  const a=R(0,TAU),d=R(10,16);H.spot.set(RG.lastSeen.x+Math.sin(a)*d,0,RG.lastSeen.z+Math.cos(a)*d);collide(H.spot,2.5,true);
}
function heliSquadAlive(){let n=0;for(const r of RG.list)if(r.heli)n++;return n;}
function updateHeli(dt,f,vis,st,report){
  if(!PR||!PR.buildRangerHeli)return;
  if(st>=3&&!RG.heli){
    const b=PR.buildRangerHeli();b.g.rotation.order='YXZ';scene.add(b.g);
    const a=camYaw+R(-1,1);b.g.position.set(f.x+Math.sin(a)*240,55,f.z+Math.cos(a)*240);
    RG.heli={b,pos:b.g.position,mode:'in',t:0,spot:new THREE.Vector3(),aim:new THREE.Vector3().copy(RG.lastSeen),vel:new THREE.Vector3(),left:0,door:0,again:0,orbit:R(0,TAU),said:false};
    heliDropSpot(RG.heli);
  }
  const H=RG.heli;if(!H){if(HS)heliSound(dt);return;}
  const t=performance.now()*.001;H.t+=dt;H.b.update(dt,t,{night});
  if(st<3&&H.mode!=='out'){H.mode='out';for(const rp of H.b.ropes)rp.visible=false;}
  if(st>=3&&H.mode==='out'){H.mode='circle';H.again=6;}
  // where to fly
  let tx,tz,ty,spd=30;
  if(H.mode==='in'){tx=H.spot.x;tz=H.spot.z;const hd=Math.hypot(tx-H.pos.x,tz-H.pos.z);ty=hd<45?HELI_HOVER:HELI_CRUISE;
    if(hd<2.5&&H.pos.y<HELI_HOVER+1.5){H.mode='drop';H.t=0;H.left=Math.min(HELI_SQUAD[st],Math.max(0,26-RG.list.length+swatAlive()));H.door=0;
      if(!H.said||rnd()<.5){H.said=true;toast(H.left>4?'The Ranger helicopter is roping down a big squad!':'A Ranger helicopter is roping a squad down near you!');}sfx.ranger();}}
  else if(H.mode==='drop'){tx=H.spot.x;tz=H.spot.z;ty=HELI_HOVER;spd=4;
    if(H.left>0&&H.t>.45){H.t=0;H.left--;const i=H.door;H.door=1-H.door;
      const top=H.b.body.localToWorld(_hv.copy(H.b.doors[i]));const r=makeRanger();r.heli=true;r.rope={i,y:top.y-1.7};r.g.position.set(top.x,r.rope.y,top.z);r.heading=H.b.g.rotation.y+(i?1:-1)*Math.PI/2;r.st='search';}
    let roping=false;for(const r of RG.list)if(r.rope)roping=true;
    for(const rp of H.b.ropes){rp.visible=true;rp.scale.y=Math.max(1,H.pos.y+.8);}
    if(H.left<=0&&!roping&&H.t>1){H.mode='circle';H.again=HELI_AGAIN[st];for(const rp of H.b.ropes)rp.visible=false;}}
  else if(H.mode==='circle'){H.orbit+=dt*.35;const c=RG.lastSeen;tx=c.x+Math.sin(H.orbit)*30;tz=c.z+Math.cos(H.orbit)*30;ty=HELI_CRUISE;spd=16;
    H.again-=dt;if(H.again<=0){if(heliSquadAlive()<10){H.mode='in';heliDropSpot(H);}else H.again=8;}}
  else{_hv.set(H.pos.x-f.x,0,H.pos.z-f.z).normalize();tx=H.pos.x+_hv.x*100;tz=H.pos.z+_hv.z*100;ty=130;spd=26;
    if(H.pos.y>110&&d2(H.pos,f)>150){scene.remove(H.b.g);RG.heli=null;return;}}
  // fly: ease toward the target speed, turn to face where it goes, lean into it
  _hd.set(tx-H.pos.x,0,tz-H.pos.z);const dist=_hd.length();if(dist>.01)_hd.multiplyScalar(Math.min(spd,dist*.9)/dist);
  H.vel.x=lerp(H.vel.x,_hd.x,Math.min(1,dt*1.2));H.vel.z=lerp(H.vel.z,_hd.z,Math.min(1,dt*1.2));
  H.pos.x+=H.vel.x*dt;H.pos.z+=H.vel.z*dt;H.pos.y=lerp(H.pos.y,ty,Math.min(1,dt*(H.mode==='out'?.35:.9)));
  const sp=Math.hypot(H.vel.x,H.vel.z);const g=H.b.g;
  if(sp>1.5&&H.mode!=='drop')g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(H.vel.x,H.vel.z),Math.min(1,dt*1.5));
  else if(H.mode==='drop'||H.mode==='circle')g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(RG.lastSeen.x-H.pos.x,RG.lastSeen.z-H.pos.z),Math.min(1,dt*.8));
  g.rotation.x=lerp(g.rotation.x,clamp(sp*.012,0,.3),Math.min(1,dt*2));
  // searchlight: sweeps around the last-seen spot, locks on when it finds Phoenix
  _hv.set(RG.lastSeen.x+Math.sin(t*.9)*9,0,RG.lastSeen.z+Math.cos(t*1.3)*9);H.aim.lerp(_hv,Math.min(1,dt*1.4));
  const head=H.b.head;if(head){head.getWorldPosition(_hv);const dx=H.aim.x-_hv.x,dz=H.aim.z-_hv.z,dy=-_hv.y,hd=Math.hypot(dx,dz);
    head.rotation.y=Math.atan2(dx,dz)-g.rotation.y;head.rotation.x=-Math.atan2(dy,hd)-g.rotation.x;if(H.b.beam)H.b.beam.scale.z=Math.hypot(hd,dy);}
  if(H.mode!=='out'&&vis>0&&Math.hypot(f.x-H.aim.x,f.z-H.aim.z)<6&&f.y<H.pos.y-2)report(true,H);
  heliSound(dt);
}
// a Ranger sliding down the helicopter rope
function ropeRanger(r,dt,d,vis){
  const H=RG.heli;r.q.visible=r.ex.visible=false;
  if(H&&H.mode==='drop'){const top=H.b.body.localToWorld(_hv.copy(H.b.doors[r.rope.i]));r.g.position.x=top.x;r.g.position.z=top.z;}
  r.rope.y-=dt*5;r.g.position.y=Math.max(0,r.rope.y);
  if(d<220){play(r.c,'Jump_Idle',.2);r.c.mixer.update(dt);}
  if(r.rope.y<=0||!H){r.rope=null;r.g.position.y=0;collide(r.pos,.4,true);r.st='search';r.stT=0;r.target.copy(RG.lastSeen).add(_wa.set(R(-6,6),0,R(-6,6)));r.sus=vis>0&&d<25?.9:.4;
    if(rnd()<.35)rangerSay(r,pick(['Boots on the ground!','Squad’s down, fan out!','Find that bird!','Rope’s clear!']));}
}
// THE SWAT TEAM: at 4 stars a black van races to where Phoenix was last seen and six armored officers pile out.
// They run faster than Rangers and shake off blaster effects sooner. If Phoenix gets far away the van drives after him
// and tops the team back up. Below 4 stars the van leaves, and officers go home once Phoenix is far from them.
const SWAT_STARS=4,SWAT_TEAM=6;
const SWAT_LINES=['SWAT! Wings where we can see them!','Go, go, go!','Target is on fire. Repeat, literally on fire.','Stack up! Bird at twelve o’clock!','Phoenix! Land and put the glitter down!'];
function swatAlive(){let n=0;for(const r of RG.list)if(r.swat)n++;return n;}
let _swatTex=null;
function swatTex(){
  if(!_swatTex){const c=document.createElement('canvas');c.width=256;c.height=80;const x=c.getContext('2d');x.fillStyle='#11151b';x.fillRect(0,0,256,80);
    x.fillStyle='#ffffff';x.font='900 66px Rubik, system-ui, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('SWAT',128,44);_swatTex=new THREE.CanvasTexture(c);_swatTex.colorSpace=THREE.SRGBColorSpace;}
  return _swatTex;
}
let _swatSignMat=null;const _swatGeo={};
// both signs of an officer's vest as one mesh, one shape for the whole team
function swatVestSigns(){const s=swatSign(.30,.098);if(!_swatGeo.vest){const a=s.geometry,P=[],N=[],U=[],I=[];for(const f of[1,-1])for(let i=0;i<4;i++){P.push(a.attributes.position.getX(i)*f,a.attributes.position.getY(i)+1.26,f>0?.212:-.207);N.push(0,0,f);U.push(a.attributes.uv.getX(i),a.attributes.uv.getY(i));}for(const o of[0,4])for(const k of a.index.array)I.push(k+o);const q=_swatGeo.vest=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));q.setIndex(I);}s.geometry=_swatGeo.vest;return s;}
function swatSign(w,h){if(!_swatSignMat)_swatSignMat=new THREE.MeshStandardMaterial({map:swatTex(),emissive:0xffffff,emissiveMap:swatTex(),emissiveIntensity:.35,roughness:.6});return new THREE.Mesh(_swatGeo[w+'x'+h]||(_swatGeo[w+'x'+h]=new THREE.PlaneGeometry(w,h)),_swatSignMat);}
function makeSwatLook(){
  const c=makeCharacter({mask:false,kind:'knight',body:0x2b313b,cape:0x14171c,hat:0x20252d,neon:0x3b7bff}),chest=c.model.getObjectByName('chest');
  // armor vest with SWAT on the front and back, fixed to the chest so it moves with the body
  if(c.dusty){const v=swatVestSigns();c.g.add(v);c.g.updateMatrixWorld(true);if(chest)chest.attach(v);return c;}
  const v=new THREE.Group(),dark=mat(0x14181f,{roughness:.6});v.add(M(G.box,dark,.5,.34,.1,0,.68,.27),M(G.box,dark,.5,.34,.1,0,.68,-.36));
  const a=swatSign(.46,.15);a.position.set(0,.71,.325);const b=swatSign(.46,.15);b.position.set(0,.71,-.415);b.rotation.y=Math.PI;v.add(a,b);shadowAll(v);
  c.g.add(v);if(chest){c.g.updateMatrixWorld(true);chest.attach(v);}
  return c;
}
function buildSwatVan(){
  const g=carModel('delivery',{color:0x2a303a,seed:2});if(!g.userData.paint)g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.set(0x2a303a);}});
  // the van from the kit has a step, a ladder and a box on its roof: its signs and lights go on the body itself (half as wide as 2.4 m, roof at 2.98 m, back at -3.59 m), below the windows
  const kv=!!g.userData.paint,bx=new THREE.Box3().setFromObject(g),w=kv?1.225:bx.max.x,h=kv?2.98:bx.max.y,len=bx.max.z-bx.min.z;
  for(const s of [-1,1]){const p=kv?swatSign(2.1,.66):swatSign(2.6,.82);p.position.set(s*(w+.02),kv?1.06:h*.62,kv?-.76:-len*.16);p.rotation.y=s*Math.PI/2;g.add(p);}
  const back=kv?swatSign(1.36,.43):swatSign(1.6,.5);back.position.set(0,kv?1.28:h*.68,kv?-3.61:bx.min.z-.02);back.rotation.y=Math.PI;g.add(back);
  const lb=[0xff2a2a,0x2a6bff].map((col,i)=>{const m=M(G.box,new THREE.MeshStandardMaterial({color:0x111111,emissive:col,emissiveIntensity:3}),.7,.2,.32,i?.4:-.4,h+.1,kv?1.95:len*.12);g.add(m);return m;});
  return {g,lb,len};
}
function swatVanSpot(S,f,lo,hi){const p=rangerSpawnPoint(lo,hi);collide(p,2.2);S.pos.set(p.x,0,p.z);S.heading=Math.atan2(f.x-p.x,f.z-p.z);S.speed=0;S.t=0;S.best=1e9;S.stuck=0;}
function updateSwat(dt,f,st){
  if(st>=SWAT_STARS&&!RG.swat){const b=RG.swatVan||(RG.swatVan=buildSwatVan());scene.add(b.g);RG.swat={b,pos:b.g.position,mode:'in',t:0,heading:0,speed:0,left:0,side:1,cool:0};swatVanSpot(RG.swat,f,90,130);sfx.ranger();}
  const S=RG.swat;if(!S)return;
  const t=performance.now()*.001,d=d2(S.pos,f);S.t+=dt;
  S.b.lb.forEach((m,i)=>{const k=LOOKS.SAFE.wave(t,LOOKS.SAFE.hz(2.8)/2,i*Math.PI);m.material.emissiveIntensity=.5+3.5*k*k;}); // the two lamps swell in turn, 2.8 swells a second together, never a hard switch
  if(st<SWAT_STARS&&S.mode!=='out'){S.mode='out';S.t=0;}
  else if(st>=SWAT_STARS&&S.mode==='out'){S.mode='in';S.t=0;S.best=1e9;S.stuck=0;}
  if(st>=SWAT_STARS)for(const r of RG.list)if(r.swat&&r.st==='patrol'&&!r.fx){r.st='search';r.stT=0;r.target.copy(RG.lastSeen);} // officers still around from an earlier chase rejoin
  let want=S.heading,spd=0;
  if(S.mode==='in'){const L=RG.lastSeen,dl=d2(S.pos,L);want=Math.atan2(L.x-S.pos.x,L.z-S.pos.z);spd=clamp((dl-8)*.9,5,24);
    if(dl<S.best-1){S.best=dl;S.stuck=0;}else S.stuck+=dt;
    const boxed=S.stuck>2; // camps in the way: unload here if it's close enough, otherwise come round another way
    if(dl<17||(boxed&&dl<50)){S.mode='drop';S.t=0;S.left=Math.max(0,SWAT_TEAM-swatAlive());if(S.left)sfx.ranger();}
    else if(boxed)swatVanSpot(S,L,55,85);}
  else if(S.mode==='drop'){
    if(S.left>0&&S.speed<1.5&&S.t>.4){S.t=0;S.left--;S.side=-S.side;const r=makeRanger(true),s=Math.sin(S.heading),c=Math.cos(S.heading),bk=S.b.len/2+.8,sd=S.side*.7;
      r.pos.set(S.pos.x-s*bk+c*sd,0,S.pos.z-c*bk-s*sd);collide(r.pos,.4,true);r.heading=S.heading+Math.PI;r.st='search';r.sus=.4;r.target.copy(RG.lastSeen).add(_wa.set(R(-6,6),0,R(-6,6)));
      if(S.left===SWAT_TEAM-1||rnd()<.25)rangerSay(r,pick(SWAT_LINES));}
    if(S.left<=0&&S.t>1){S.mode='wait';S.cool=15;}}
  else if(S.mode==='wait'){S.cool-=dt;if(S.cool<=0&&d2(S.pos,RG.lastSeen)>90){S.mode='in';S.t=0;S.best=1e9;S.stuck=0;}}
  else{want=Math.atan2(S.pos.x-f.x,S.pos.z-f.z);spd=16;if(d>170||S.t>25){scene.remove(S.b.g);RG.swat=null;return;}}
  S.speed=lerp(S.speed,spd,Math.min(1,dt*(spd?1.5:4)));if(spd)S.heading=lerpAngle(S.heading,want,Math.min(1,dt*2.4));
  if(S.speed>.05){S.pos.x+=Math.sin(S.heading)*S.speed*dt;S.pos.z+=Math.cos(S.heading)*S.speed*dt;if(collide(S.pos,2.2))S.speed*=Math.pow(.5,dt*4);}
  // solid to Phoenix on foot: the van nudges him aside, it never grabs him
  if(!P.vehicle&&!P.flying&&!P.sky&&!P.ride&&!P.hidden&&P.pos.y<2.5){const dx=P.pos.x-S.pos.x,dz=P.pos.z-S.pos.z,s=Math.sin(S.heading),c=Math.cos(S.heading),al=dx*s+dz*c,ac=dx*c-dz*s,hl=S.b.len/2+.4,hw=1.7;
    if(Math.abs(al)<hl&&Math.abs(ac)<hw){const k=(hw-Math.abs(ac))*(ac<0?-1:1);P.pos.x+=c*k;P.pos.z-=s*k;}}
  S.b.g.rotation.y=S.heading;
}
// whup-whup-whup: filtered noise chopped by the rotor, louder as it gets closer
let HS=null;
function heliSound(dt){
  const a=audio;if(!a.ctx)return;const ctx=a.ctx;
  if(!HS){const n=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const dd=n.getChannelData(0);for(let i=0;i<dd.length;i++)dd[i]=Math.random()*2-1;
    HS={src:ctx.createBufferSource(),bp:ctx.createBiquadFilter(),chop:ctx.createGain(),lfo:ctx.createOscillator(),lg:ctx.createGain(),out:ctx.createGain()};
    HS.src.buffer=n;HS.src.loop=true;HS.bp.type='lowpass';HS.bp.frequency.value=260;HS.chop.gain.value=.5;HS.lfo.type='sawtooth';HS.lfo.frequency.value=11;HS.lg.gain.value=.5;HS.out.gain.value=0;
    HS.lfo.connect(HS.lg);HS.lg.connect(HS.chop.gain);HS.src.connect(HS.bp);HS.bp.connect(HS.chop);HS.chop.connect(HS.out);HS.out.connect(a.sfx);HS.src.start();HS.lfo.start();}
  const H=RG.heli;const d=H?Math.hypot(H.pos.x-camera.position.x,H.pos.y-camera.position.y,H.pos.z-camera.position.z):1e9;
  const v=H&&!state.paused?Math.pow(clamp(1-d/260,0,1),2)*.55:0;HS.out.gain.setTargetAtTime(v,ctx.currentTime,.3);
}
// hiding in porta-potties
function nearHide(){let best=null,bd=2.6;for(const h of RG.hides){const d=d2(h.front,P.pos);if(d<bd){bd=d;best=h;}}return best;}
function enterHide(h){
  P.hidden=h;h.occ=true;h.want=1;if(h.b.setOccupied)h.b.setOccupied(true);player.g.visible=false;if(W.gun)W.gun.g.visible=false;
  P.vel.set(0,0,0);P.pos.copy(h.pos);sfx.chime();
  const watched=!EC.onEnterHide(h)&&RG.list.some(r=>r.st==='chase'&&d2(r.pos,h.pos)<12);
  if(watched){RG.lastSeen.copy(h.pos);for(const r of RG.list)if(r.st==='chase'){r.st='search';r.target.copy(h.front);r.stT=0;}h.suspect=true;floatText('They saw you go in…');}
  else{h.suspect=false;floatText('Hidden. Press E to step out.');}
  setTimeout(()=>{h.want=0;},700);
}
function leaveHide(quiet){const h=P.hidden;if(!h)return;P.hidden=null;h.occ=false;h.want=1;if(h.b.setOccupied)h.b.setOccupied(false);setTimeout(()=>{h.want=0;},900);
  P.pos.copy(h.front);player.g.visible=true;P.heading=Math.atan2(h.front.x-h.pos.x,h.front.z-h.pos.z);if(!quiet)sfx.chime();}
function updateHides(dt){
  for(const h of RG.hides){const dh=d2(h.pos,P.pos);h.b.g.visible=dh<(night>.5?260:200);h.door=lerp(h.door,h.want,Math.min(1,dt*8));if(h.b.door)h.b.door.rotation.y=-1.9*h.door;}
  const h=P.hidden;if(!h)return;
  // a suspicious ranger knocks and opens the door
  if(h.suspect&&wantedStars()>0)for(const r of RG.list){if(!r.fx&&d2(r.pos,h.front)<1.6){h.want=1;leaveHide(true);caught(r);return;}}
  if(wantedStars()>0&&!h.suspect){RG.seenT+=dt*.8;}
}
function updateRacks(dt){for(const k of RG.racks){k.cool-=dt;const d=d2(k.pos,P.pos);k.b.g.visible=d<240;if(d<200&&k.b.update)k.b.update(dt,performance.now()*.001,{night});}}
function nearRack(){for(const k of RG.racks)if(d2(k.pos,P.pos)<3.4)return k;return null;}
function useRack(k){
  if(k.cool>0){floatText('The closet is being restocked.');return;}k.cool=40;
  const ids=OUTFITS.filter(o=>o.id!==state.outfit&&(!o.unlock||state.unlocks[o.unlock])).map(o=>o.id);if(ids.length)wearOutfit(pick(ids));
  RG.disguise=60;const seen=RG.list.some(r=>r.st==='chase'&&r.sus>=1);
  if(wantedStars()>0&&!seen){setWanted(state.wanted-1);floatText('New look. One star off.');}else floatText('New look!');
  oneShot(player,'Interact',.9);sfx.chime();
}

function unlockGlider(){const order=['parachute','phoenix','butterfly','balloon'];state.gliders=state.gliders||['parachute'];const next=order.find(x=>!state.gliders.includes(x));const n=state.stats.skydives||0;if(next&&n>=order.indexOf(next)*2-1){state.gliders.push(next);state.glider=next;const gl=PR&&PR.GLIDERS&&PR.GLIDERS.find(x=>x.id===next);setTimeout(()=>stuntText('New glider: '+(gl?gl.name:next),'Equipped. Change it in the phone wardrobe (Tab).'),2600);}}
function onDropLanded(first){state.landed=true;dropBackup();
  RG.grace=first?50:20;for(const r of RG.list){if(d2(r.pos,P.pos)<70&&r.st!=='chase'){r.pos.copy(rangerSpawnPoint(90,170));newPatrol(r);}}
  if(WP&&!state.weapons.includes(WP.START_WEAPON)){setTimeout(()=>giveWeapon(WP.START_WEAPON),3800);}
  if(first)setTimeout(()=>toast('Welcome home, Phoenix. Word is the Rangers are looking for a fiery bird-person. Keep your head down. Want to skydive again? Go to the airport and fly a plane up yourself.'),3200);
}
// ================= ambient skydivers =================
const ambientSky={plane:null,t:25,active:null,divers:[]};
function updateAmbientSky(dt){
  const h=state.time%24;const A=ambientSky;
  if(!A.active){A.t-=dt;if(A.t<=0&&state.dust<.2&&!(h>4&&h<6.5)){const a=R(0,TAU);const start=new THREE.Vector3(Math.cos(a)*2600,R(850,1000),Math.sin(a)*2600);const head=Math.atan2(-start.x,-start.z)+R(-.25,.25);A.active={pos:start,head,drops:0,t:0};A.plane.g.visible=true;}}
  else{const F=A.active;F.t+=dt;const pl=A.plane;F.pos.x+=Math.sin(F.head)*60*dt;F.pos.z+=Math.cos(F.head)*60*dt;pl.g.position.copy(F.pos);pl.g.rotation.y=F.head;pl.prop.rotation.z+=dt*40;
    const r=Math.hypot(F.pos.x,F.pos.z);if(r<380&&F.drops<7&&F.t>(F.lastDrop||0)+.9){F.lastDrop=F.t;F.drops++;spawnDiver(F.pos,F.head);}
    if(F.t>95){A.active=null;pl.g.visible=false;A.t=R(55,120);}}
  for(let i=A.divers.length-1;i>=0;i--){const d=A.divers[i];d.t+=dt;const p=d.c.g.position;const gh=groundHeight(p.x,p.z);
    if(d.landed){d.landed-=dt;if(d.near)animPerson(d.c,'dance',dt,0);if(d.landed<=0){disposeCharacter(d.c);if(d.canopy)disposeCharacter(d.canopy);A.divers.splice(i,1);}continue;}
    if(!d.canopy){d.v.y=Math.max(d.v.y-9.8*dt,-52);if(p.y-gh<150){d.canopy=makeCanopy();scene.add(d.canopy);d.c.g.rotation.x=0;}}
    else{d.v.y=lerp(d.v.y,-5.5,dt*1.5);const tx=d.target.x-p.x,tz=d.target.z-p.z,tl=Math.hypot(tx,tz)||1;d.v.x=lerp(d.v.x,tx/tl*7,dt*.5);d.v.z=lerp(d.v.z,tz/tl*7,dt*.5);d.c.g.rotation.y=Math.atan2(d.v.x,d.v.z);d.canopy.position.set(p.x,p.y+1.9,p.z);d.canopy.rotation.y=d.c.g.rotation.y;}
    p.addScaledVector(d.v,dt);if(d.flare&&(frameNo&1))emitSpark(p.x,p.y+.6,p.z,d.flare,1,1.6);
    d.near=p.distanceTo(focusPos())<350;
    if(d.near){play(d.c,'Jump_Idle',.3);d.c.mixer.update(dt);}
    if(p.y<=gh){p.y=gh;d.landed=10;d.c.g.rotation.x=0;if(d.canopy){d.canopy.position.y=gh+.3;d.canopy.rotation.x=1.3;}play(d.c,'Cheer');}
  }
}
function spawnDiver(pos,head){const c=makeCharacter({});c.g.position.set(pos.x+R(-2,2),pos.y-2,pos.z+R(-2,2));c.g.rotation.order='YXZ';c.g.rotation.set(1.45,head,0);scene.add(c.g);
  const target=stadFree(clockPos(R(0,12),R(40,230)));ambientSky.divers.push({c,v:new THREE.Vector3(Math.sin(head)*20,-3,Math.cos(head)*20),t:0,canopy:null,target,landed:0,near:false,flare:night>.4?pick(FLARE_COLS):null});}

// ================= the masters: Monet, Van Gogh, the Mirror Canyon, the Clockwork Orchard =================
let MS=null,AC0=null,AC=null,AC2=null;
const masters={pieces:[]};
async function loadMasters(){
  try{MS=await import('./masters.js?v=10');if(MS.initMasters)MS.initMasters({neon,mat,glowMap});}catch(e){console.warn('masters.js failed to load',e);MS=null;}
  // art cars wear glossy paint: bright, non-metal colors get a clear-coat shine that picks up the sky (tires, fur and metal keep theirs)
  const paint=(c,o)=>{if(o&&(o.metalness>0||o.map||o.emissive||o.transparent))return mat(c,o);const k=new THREE.Color(c);if(k.r*.3+k.g*.59+k.b*.11<.12)return mat(c,o);
    const r=o&&o.roughness!=null?o.roughness:.85;return mat(c,Object.assign({},o,{roughness:Math.max(.28,Math.round(r*.55*20)/20)}));};
  try{AC=await import('./artcars.js?v=11');if(AC.initArtCars)AC.initArtCars({neon,mat:paint,glowMap});}catch(e){console.warn('artcars.js failed to load',e);AC=null;}
  try{AC0=AC&&await import('./artcars0.js?v=9');}catch(e){console.warn('artcars0.js failed to load',e);AC0=null;} // after artcars.js, which hands the shared kit its materials
  try{AC2=await import('./artcars2.js?v=10');if(AC2.initArtCars2)AC2.initArtCars2({neon,mat:paint,glowMap});}catch(e){AC2=null;}
}
const ARTIST_NAME={monet:'Claude Monet',vangogh:'Vincent van Gogh',picasso:'the Mirror Canyon',dali:'the Clockwork Orchard'};
const ARTIST_COL={monet:'#c9a4ff',vangogh:'#ffd23f',picasso:'#4f86c6',dali:'#ff6b35'};
const DISTRICTS={monet:{h:3.0,r:[95,225],spread:1.15},vangogh:{h:9.0,r:[95,225],spread:1.15},picasso:{h:1.1,r:[250,430],spread:1.5},dali:{h:10.9,r:[255,440],spread:1.4}};
const ART_BLURBS={
  monet:'Monet painted the same pond, haystacks and cathedral again and again to catch how light changed by the hour. Impressionism got its name from his 1872 painting "Impression, Sunrise".',
  vangogh:'Van Gogh painted around 900 paintings in about a decade, most in his last two years. He painted "The Starry Night" in 1889 from memory, looking out of his window at Saint-Rémy.',
  picasso:'The Mirror Canyon was built by eleven burners who could not agree on what a mirror is for. Nothing in it shows you quite what is there. Several people have proposed to themselves here.',
  dali:'In the Clockwork Orchard, time grows on trees and has to be picked by hand before it goes off. The gardeners come at five to nine. They have always come at five to nine.',
};
const PIECE_NOTES={
  monet_pond:'Monet built his own water garden at Giverny and painted it about 250 times.',
  monet_haystacks:'The Haystacks series (1890–91) shows the same stacks at dawn, noon, sunset and in snow.',
  vg_starry:'"The Starry Night" (1889) swirls with eleven stars, a crescent moon and a flame-like cypress.',
  vg_sunflowers:'Van Gogh painted sunflowers to decorate a room for his friend Paul Gauguin in Arles.',
  vg_cafe:'"Café Terrace at Night" (1888) was his first painting with a starry sky, painted on the spot.',
  pic_masks:'Every mirror in the stack keeps its own weather. Take a coat for the fourth one.',
  pic_head:'Ask it how you look. It always nods. It nods at everybody, but do not spoil it for the others.',
  pic_bull:'The whale has been crossing this screen since the gate opened. It should reach the last panel in about three years.',
  pic_weeping:'Somebody stood a puddle up to look behind it. The town in it was on the way to the seaside, and still is.',
  pic_harlequin:'Three mirrors, four hats, no curtain. The record is eleven costumes in one minute, held by a retired dentist.',
  dali_hand_egg:'She has kept the same hour since 1911 and gives a little of it to every sapling.',
  dali_spindly_horse:'The highest minutes are the ripest. Somebody has to go up there.',
  dali_ants_clock:'Half an hour, cut fresh this morning. The caterpillar eats one second every second, so it comes out right.',
};
function buildMasters(){
  if(!MS||!MS.MASTER_PIECES)return;
  const occ=[{x:0,z:0,r:48},{x:STADIUM.pos.x,z:STADIUM.pos.z,r:66},{x:TEMPLE.x,z:TEMPLE.z,r:40},{x:parkPos.x,z:parkPos.z,r:60}];
  for(const a of artSpots)occ.push({x:a.x,z:a.z,r:9});
  for(const c of soundCamps)occ.push({x:c.pos.x,z:c.pos.z,r:30});
  for(const r of ramps)occ.push({x:r.cx,z:r.cz,r:r.rad});
  for(const b of dali.all)if(!dali.walkers.includes(b)&&!dali.elephants.includes(b)&&!dali.spirits.includes(b)&&!dali.giraffes.includes(b))occ.push({x:b.g.position.x,z:b.g.position.z,r:9});
  if(airport.park)occ.push({x:airport.park.x,z:airport.park.z,r:70});
  for(const def of MS.MASTER_PIECES){
    const SC=1.6;const Dd=DISTRICTS[def.artist]||DISTRICTS.dali;const fr=(def.footprint||8)*SC;let p=null;
    for(let t=0;t<120;t++){const q=clockPos(Dd.h+R(-Dd.spread,Dd.spread),R(Dd.r[0],Dd.r[1]));if(Math.hypot(q.x,q.z)>698)continue;const hq=clockOf(q.x,q.z),rq=Math.hypot(q.x,q.z);if(hq>1.9&&hq<10.1&&rq>ESP-12&&rq<455)continue;if(occ.every(o=>Math.hypot(o.x-q.x,o.z-q.z)>o.r+fr+3)){p=q;break;}}
    if(!p)continue;let b;try{b=def.build();}catch(e){console.warn('piece',def.id,e);continue;}
    b.g.scale.setScalar(SC);b.obs=(b.obs||[]).map(o=>[o[0]*SC,o[1]*SC,o[2]*SC]);
    place(b,p.x,p.z,Math.atan2(-p.x,-p.z),scene);occ.push({x:p.x,z:p.z,r:fr});
    masters.pieces.push({b,def,pos:p.clone(),r:fr});
  }
}
function updateMasters(dt){
  if(!masters.pieces.length)return;const f=focusPos();const t=performance.now()*.001;const ctx={night,playerPos:P.pos};
  for(let i=0;i<masters.pieces.length;i++){const m=masters.pieces[i];if(!m.b.update)continue;const d=d2(m.pos,f);m.acc=(m.acc||0)+dt;if(d<240||(d<900&&(frameNo+i)%6===0)){m.b.update(m.acc,t,ctx);m.acc=0;}}
}
function nearPiece(){let best=null,bd=1e9;for(const m of masters.pieces){const d=d2(m.pos,P.pos)-m.r;if(d<5&&d<bd){bd=d;best=m;}}return best;}
function admire(m){
  const id=m.def.id;const first=!state.gallery.admired[id];state.gallery.admired[id]=m.def.artist;
  oneShot(player,'Cheer',1.2);sfx.chime();
  const note=PIECE_NOTES[id]?PIECE_NOTES[id]+'\n\n':'';
  modal(`${m.def.title||'Untitled'}`,`${/^the /.test(ARTIST_NAME[m.def.artist])?'In':'After'} ${ARTIST_NAME[m.def.artist]||'the masters'}\n\n${note}${ART_BLURBS[m.def.artist]||''}`,'Keep exploring',()=>{
    if(first){addKarma(4,'admired art');checkGallery();}
  });
}
function galleryProgress(){const a=Object.values(state.gallery.admired);return{n:a.length,artists:new Set(a).size};}
function checkGallery(){
  const g=galleryProgress();
  if(!state.gallery.done&&g.n>=8&&g.artists>=4){state.gallery.done=true;state.unlocks.gallery=true;addKarma(40,'Gallery Walk');stuntText('Art critic','You walked all four gardens. New outfits in your wardrobe.');}
  else if(!state.gallery.done)floatText(`Gallery Walk: ${g.n} of 8 pieces, ${g.artists} of 4 gardens`);
}
// artist art cars join the fleet
function artCarKeep(a){return [a.spot,a.lasers].filter(Boolean);}
function artCarAnchors(a){return (a.anims||[]).map(q=>q.o).filter(Boolean);} // spun, wagged, wiggled by updateArtCars: the parts riding on them merge into them
// Far version of an art car: every visible part frozen into a handful of merged meshes (plain colors -> one vertex-colored
// material, glowing parts -> one glow material on the neon night ramp, painted parts keep their texture). Shown past 160 m,
// which is also where the car's animations stop.
let farGlowMat=null;const shadowProxies=[];
// Shadow-only meshes: hidden while the main view is gathered, shown just for the shadow pass.
{const sm=renderer.shadowMap,_smr=sm.render.bind(sm);sm.render=function(a,b,c){const on=[];for(const p of shadowProxies)if(p.userData.want&&p.parent&&p.parent.visible){p.visible=true;p.updateMatrixWorld(true);on.push(p);}try{_smr(a,b,c);}finally{for(const p of on)p.visible=false;}};}
function artCarFarLOD(a){
  const g=a.g;const near=new THREE.Group();near.name='near';for(const c of [...g.children])near.add(c);g.add(near);
  if(!farGlowMat){farGlowMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.5,emissive:0xffffff,emissiveIntensity:1});farGlowMat.userData.k=1;farGlowMat.userData.bt=3;neonMats.push(farGlowMat);
    farGlowMat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 emis;varying vec3 vEmis;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEmis=emis;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vEmis;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=vEmis;');};
    farGlowMat.customProgramCacheKey=()=>'far-glow';}
  const skip=new Set([a.lasers,a.spot].filter(Boolean));
  g.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(g.matrixWorld).invert();const buckets=new Map();
  const hidden=o=>{for(let q=o;q&&q!==g;q=q.parent){if(!q.visible||skip.has(q))return true;}return false;};
  near.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||Array.isArray(o.material)||hidden(o))return;const m=o.material;if(m.transparent||!o.geometry.attributes.position||!o.geometry.attributes.normal)return;
    const src=o.geometry.index?o.geometry.toNonIndexed():o.geometry;const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',src.attributes.position.clone());geo.setAttribute('normal',src.attributes.normal.clone());
    geo.applyMatrix4(_cm.copy(inv).multiply(o.matrixWorld));const n=geo.attributes.position.count;
    const uni=unifiedMat(m);let key,mm;
    const glow=!uni&&m.isMeshStandardMaterial&&!m.map&&!m.emissiveMap&&(m.emissive.r+m.emissive.g+m.emissive.b)>0;
    if(uni){mm=uni.u;key='u'+mm.uuid;const c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=uni.col.r;c[i*3+1]=uni.col.g;c[i*3+2]=uni.col.b;}geo.setAttribute('color',new THREE.BufferAttribute(c,3));}
    else if(glow){mm=farGlowMat;key='glow';const c=new Float32Array(n*3),e=new Float32Array(n*3);const k=Math.max(.5,Math.min(2,m.emissiveIntensity||1));for(let i=0;i<n;i++){c[i*3]=m.color.r;c[i*3+1]=m.color.g;c[i*3+2]=m.color.b;e[i*3]=m.emissive.r*k;e[i*3+1]=m.emissive.g*k;e[i*3+2]=m.emissive.b*k;}geo.setAttribute('color',new THREE.BufferAttribute(c,3));geo.setAttribute('emis',new THREE.BufferAttribute(e,3));}
    else{mm=m;key='m'+m.uuid;if(m.vertexColors&&src.attributes.color)geo.setAttribute('color',src.attributes.color.clone());if(src.attributes.lit)geo.setAttribute('lit',src.attributes.lit.clone());if(src.attributes.uv)geo.setAttribute('uv',src.attributes.uv.clone());else geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));}
    if(!buckets.has(key))buckets.set(key,{mm,geos:[]});buckets.get(key).geos.push(geo);});
  const far=new THREE.Group();far.name='far';far.visible=false;
  for(const b of buckets.values()){let mg=mergeGeometries(b.geos,false);if(!mg)continue;if(!LOOKS.OLD&&!b.mm.map&&!b.mm.emissiveMap)mg=thin(mg,.1);const mesh=still(new THREE.Mesh(mg,b.mm));mesh.castShadow=false;mesh.receiveShadow=true;far.add(mesh);}
  g.add(far);
  // shadow stand-in: the far model, switched on only while the shadow map is drawn (see shadowProxies)
  const sh=new THREE.Group();sh.name='shadowProxy';sh.visible=false;for(const m of far.children){const c=still(new THREE.Mesh(m.geometry,m.material));c.castShadow=true;c.receiveShadow=false;sh.add(c);}
  near.traverse(o=>{if(o.isMesh)o.castShadow=false;});g.add(sh);shadowProxies.push(sh);
  return{near,far,sh};
}
function addModuleArtCar(def,x,z){
  let a;try{a=def.build();}catch(e){console.warn('art car',def.type,e);return null;}
  try{a=compactProp(a,artCarKeep(a),artCarAnchors(a));}catch(e){console.warn('art car compact',def.type,e);}
  let lod=null;try{lod=artCarFarLOD(a);}catch(e){console.warn('art car far LOD',def.type,e);}
  SHARE.share(a.g); // its twin has the same shapes: one copy of them
  a.g.position.set(x,0,z);scene.add(a.g);
  const v={kind:'art',name:def.name,g:a.g,pos:a.g.position,heading:R(0,TAU),speed:0,max:8,boostMax:30,acc:6,turn:1,r:5,seat:a.seat||[0,a.deck||2,3],deck:a.deck||2,crew:[],target:null,wait:0,spot:a.spot||null,poofers:a.poofers||null,anims:a.anims||[],lasers:a.lasers||null,station:artCars.length%RADIO_N,nextPoof:R(4,12),modUpdate:a.update||null,artist:def.artist,lod};
  for(const d of (a.dancers||[])){const p=makeCharacter({});p.g.position.set(d[0],d[1],d[2]);p.g.rotation.y=R(0,TAU);a.g.add(p.g);v.crew.push(p);if(!LOOKS.OLD)makeRider(p);}
  vehicles.push(v);artCars.push(v);return v;
}
function buildArtistCars(){
  if(!AC||!AC.ART_CAR_TYPES)return;
  const copies=settings.gfx==='low'?1:2;const types=[...AC.ART_CAR_TYPES,...((AC2&&AC2.ART_CAR_TYPES_2)||[])];
  for(let c=0;c<copies;c++)types.forEach((def,i)=>{const p=clockPos(i/types.length*12+R(-.3,.3)+c*.4,R(60,250));collide(p,6);artSpawnSpot(p);collide(p,6);addModuleArtCar(def,p.x,p.z);});
  if(AC.FULL_THROTTLE)withRng(4242,()=>{const p=clockPos(4.5,150);collide(p,6);artSpawnSpot(p);collide(p,6);const v=addModuleArtCar(AC.FULL_THROTTLE,p.x,p.z);if(v){v.station=-1;v.song=true;FTS.car=v;}});
}
// an art car never starts on the stadium pitch, on a ramp, by the Man or on top of another art car (REVIEW 9).
// Math.random only, so the seeded world around it stays the same.
function artSpawnSpot(p){
  for(let t=0;t<60;t++){
    if(!inStadium(p,14)&&Math.hypot(p.x,p.z)>45&&!artCars.some(a=>d2(a.pos,p)<16)&&!ramps.some(r=>Math.hypot(p.x-r.cx,p.z-r.cz)<r.rad+7))return p;
    const q=clockPos(Math.random()*12,60+Math.random()*190);p.x=q.x;p.z=q.z;
  }
  return p;
}

// ================= night spectacle: laser field, flares, light pool =================
// one instanced mesh draws every laser beam in the city
const LZ={mesh:null,beams:[],max:700};
const _lzO=new THREE.Vector3(),_lzD=new THREE.Vector3(),_lzQ=new THREE.Quaternion(),_lzS=new THREE.Vector3(),_lzM=new THREE.Matrix4(),_lzZ=new THREE.Vector3(0,0,1),_lzC=new THREE.Color();
const LASER_COLS=[0x39ff6a,0x46f1ff,0xff2fd6,0x7a5cff,0xff3b3b,0xffd23f,0x2ee59d];
function initLaserField(){
  const geo=FIRE?VFX.beamGeometry():new THREE.CylinderGeometry(1,1,1,5,1,true);if(!FIRE){geo.rotateX(Math.PI/2);geo.translate(0,0,.5);}
  const m=FIRE?VFX.beam(0xffffff):new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  LZ.mesh=new THREE.InstancedMesh(geo,m,LZ.max);LZ.mesh.frustumCulled=false;LZ.mesh.count=0;LZ.mesh.renderOrder=4;
  LZ.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(LZ.max*3),3);if(!FIRE)AIRP.soft(m);scene.add(LZ.mesh);if(!FIRE){const w=AIRP.wide(LZ.mesh);if(w)scene.add(w);} // a ribbon of light has its own soft body
  // laser canopy: beams from the Esplanade and deep playa camps converge above the Man
  for(let i=0;i<40;i++){const h=2+i/39*8;const o=clockPos(h,R(248,262));LZ.beams.push({kind:'canopy',ox:o.x,oy:R(5,9),oz:o.z,ph:R(0,TAU),sp:R(.15,.35),col:LASER_COLS[i%LASER_COLS.length],w:.07});}
  for(let i=0;i<14;i++){const o=clockPos(R(10.4,13.6),R(300,500));LZ.beams.push({kind:'canopy',ox:o.x,oy:R(6,12),oz:o.z,ph:R(0,TAU),sp:R(.15,.35),col:LASER_COLS[(i+3)%LASER_COLS.length],w:.08});}
  // a rotating crown fan from the Man's head (until he burns)
  for(let i=0;i<18;i++)LZ.beams.push({kind:'crown',i,col:i%2?0x46f1ff:0xff2fd6,w:.06});
  // sky lances sweeping from camps all over the city
  for(let i=0;i<30;i++){const o=clockPos(R(2,10),R(270,445));LZ.beams.push({kind:'lance',ox:o.x,oy:4,oz:o.z,ph:R(0,TAU),sp:R(.2,.6),col:pick(LASER_COLS),w:.09,len:R(350,700)});}
  // Phoenix asked for fewer lasers: thin the field (all beams are still generated so the seeded RNG — and the world — stay identical)
  const seen={};for(const b of LZ.beams){const i=seen[b.kind]=(seen[b.kind]||0)+1;b.off=(b.kind==='crown'?(i-1)%3!==0:(i-1)%7!==0);}
}
function addCarBeams(v){for(let k=0;k<2;k++)LZ.beams.push({kind:'car',v,k,off:true,ph:R(0,TAU),sp:R(.6,1.4),col:pick(LASER_COLS),w:.05,len:R(160,320)});}
function updateLaserField(t){
  if(!LZ.mesh)return;const show=night>.35&&state.dust<.55;LZ.mesh.visible=show;if(!show){AIRP.sync();return;}
  const f=focusPos();let n=0;const beat=.75+.25*LOOKS.SAFE.beat(t*2.03,2.03);const glow=clamp((night-.35)*2.2,0,1)*(1-state.dust);
  const manTop=man.userData.fig.rotation.x<.2;
  for(const b of LZ.beams){
    if(n>=LZ.max)break;if(b.off)continue;let len=b.len||0;
    if(b.kind==='canopy'){_lzO.set(b.ox,b.oy,b.oz);const a=t*b.sp+b.ph;_lzD.set(Math.cos(a)*22,state.manBurnt?60+Math.sin(a*1.3)*20:44+Math.sin(a*1.7)*8,Math.sin(a)*22).sub(_lzO);len=_lzD.length()*1.25;_lzD.normalize();}
    else if(b.kind==='crown'){if(!manTop||state.manBurnt)continue;_lzO.set(0,42,0);const a=b.i/18*TAU+t*.35;const el=-.08+Math.sin(t*.7+b.i)*.1;_lzD.set(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el));len=380;}
    else if(b.kind==='lance'){_lzO.set(b.ox,b.oy,b.oz);const a=t*b.sp+b.ph;_lzD.set(Math.sin(a)*.55,1,Math.cos(a*1.3)*.55).normalize();}
    else if(b.kind==='car'){const v=b.v;if(!v.g.visible||d2(v.pos,f)>650)continue;_lzO.set(0,v.deck+(v.lzY||4),0);v.g.localToWorld(_lzO);const a=t*b.sp+b.ph+b.k*Math.PI;_lzD.set(Math.sin(a+v.heading),.35+.3*Math.sin(t*.9+b.ph),Math.cos(a+v.heading)).normalize();}
    _lzQ.setFromUnitVectors(_lzZ,_lzD);_lzS.set(b.w,b.w,len);_lzM.compose(_lzO,_lzQ,_lzS);LZ.mesh.setMatrixAt(n,_lzM);
    _lzC.setHex(b.col).multiplyScalar((FIRE?1.45:2.5)*glow*(b.kind==='lance'?beat:1));LZ.mesh.setColorAt(n,_lzC);n++;
  }
  LZ.mesh.count=n;LZ.mesh.instanceMatrix.needsUpdate=true;LZ.mesh.instanceColor.needsUpdate=true;AIRP.sync();
}

// starburst lens flares on bright lights
const FL={pts:null,pos:null,col:null,max:900,n:0,static:[]};
function flareTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.12,'rgba(255,255,255,.7)');gr.addColorStop(.35,'rgba(255,255,255,.12)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
  g.globalCompositeOperation='lighter';for(const [a,l,w] of [[0,64,2.2],[Math.PI/2,52,1.8],[Math.PI/4,30,1.2],[-Math.PI/4,30,1.2]]){g.save();g.translate(64,64);g.rotate(a);const lg=g.createLinearGradient(-l,0,l,0);lg.addColorStop(0,'rgba(255,255,255,0)');lg.addColorStop(.5,'rgba(255,255,255,.9)');lg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=lg;g.fillRect(-l,-w,l*2,w*2);g.restore();}
  const t=new THREE.CanvasTexture(c);return t;}
function initFlares(){
  FL.pos=new Float32Array(FL.max*3);FL.col=new Float32Array(FL.max*3);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(FL.pos,3));geo.setAttribute('color',new THREE.BufferAttribute(FL.col,3));
  FL.pts=new THREE.Points(geo,new THREE.PointsMaterial({size:LOOKS.OLD?5:2.3,map:flareTexture(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));FL.pts.frustumCulled=false;FL.pts.renderOrder=5;scene.add(FL.pts);
  const add=(x,y,z,c,s)=>FL.static.push([x,y,z,new THREE.Color(c),s||1]);
  for(const l of lamps)add(l.pos.x,3.05,l.pos.z,0xffb35a,.6);
  for(const h of [12,3,9])for(let r=40;r<(h===12?170:ESP-6);r+=32){const p=clockPos(h+.06,r);add(p.x+Math.cos(-h/12*TAU)*.8,3.05,p.z-Math.sin(-h/12*TAU)*.8,0xffb35a,.6);}
  for(const b of LZ.beams)if(!b.off&&(b.kind==='canopy'||b.kind==='lance'))add(b.ox,b.oy,b.oz,b.col,.8);
  for(const c of soundCamps)if(!c.club)for(let k=0;k<4;k++){const p=new THREE.Vector3(-6+k*4,7.4,1.2).applyAxisAngle(_up,c.rot).add(c.pos);add(p.x,p.y,p.z,c.colors[k%c.colors.length],1.2);}
  add(TEMPLE.x,40,TEMPLE.z,0xffc06b,2.5);
}
function pushFlare(x,y,z,c,k){if(FL.n>=FL.max)return;const i=FL.n++;FL.pos[i*3]=x;FL.pos[i*3+1]=y;FL.pos[i*3+2]=z;FL.col[i*3]=c.r*k;FL.col[i*3+1]=c.g*k;FL.col[i*3+2]=c.b*k;}
const _flC=new THREE.Color();
function updateFlares(t){
  if(!FL.pts)return;FL.n=0;const g=clamp((night-.3)*2,0,1)*(1-state.dust*.8);FL.pts.visible=g>.02;if(!FL.pts.visible)return;
  const tw=.85+.15*Math.sin(t*9);
  for(const s of FL.static)pushFlare(s[0],s[1],s[2],s[3],s[4]*g*tw);
  if(!state.manBurnt)pushFlare(0,42,0,_flC.setHex(0x46f1ff),2.2*g);
  const f=focusPos();
  for(const v of artCars){if(!v.g.visible||d2(v.pos,f)>500)continue;_flC.setHex(v.flareCol||0xff4fa8);pushFlare(v.pos.x,v.deck+3.2,v.pos.z,_flC,1.6*g);}
  for(const F of skyFlares.list)pushFlare(F.p.x,F.p.y,F.p.z,F.c,(F.chute?2.6:1.6)*g*(LOOKS.OLD?.8+.2*Math.sin(t*23+F.ph):.8*LOOKS.SAFE.flame(t,.25,F.ph)));
  for(const d of ambientSky.divers)if(d.flare&&!d.landed)pushFlare(d.c.g.position.x,d.c.g.position.y+.8,d.c.g.position.z,d.flare,1.4*g);
  FL.pts.geometry.setDrawRange(0,FL.n);FL.pts.geometry.attributes.position.needsUpdate=true;FL.pts.geometry.attributes.color.needsUpdate=true;
}

// pyrotechnic sky flares that rise, pop and drift down under tiny parachutes
const skyFlares={list:[],t:2};
const SF_N=1600;const sfPos=new Float32Array(SF_N*3),sfCol=new Float32Array(SF_N*3),sfLife=new Float32Array(SF_N),sfVel=new Float32Array(SF_N*3),sfBase=new Float32Array(SF_N*3);let sfCur=0,sfGeo=null;
const FLARE_COLS=[0xff2a2a,0xff2fd6,0x39ff6a,0xffffff,0xffb020,0x46f1ff].map(c=>new THREE.Color(c));
function initSkyFlares(){sfGeo=new THREE.BufferGeometry();sfGeo.setAttribute('position',new THREE.BufferAttribute(sfPos,3));sfGeo.setAttribute('color',new THREE.BufferAttribute(sfCol,3));const p=new THREE.Points(sfGeo,new THREE.PointsMaterial({size:LOOKS.OLD?.9:.5,map:glowMap,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));p.frustumCulled=false;scene.add(nap(p,sfLife));}
function emitSpark(x,y,z,c,vy,life){if(FIRE){const r=Math.random;VFX.spark(x,y,z,r()*1.6-.8,vy+r()-.5,r()*1.6-.8,life,c,2,.10);return;}const i=sfCur;sfCur=(sfCur+1)%SF_N;sfPos[i*3]=x;sfPos[i*3+1]=y;sfPos[i*3+2]=z;sfVel[i*3]=R(-.8,.8);sfVel[i*3+1]=vy+R(-.5,.5);sfVel[i*3+2]=R(-.8,.8);sfLife[i]=life;sfBase[i*3]=c.r;sfBase[i*3+1]=c.g;sfBase[i*3+2]=c.b;}
function launchFlare(){
  const f=focusPos();const a=R(0,TAU),r=R(40,320);let o=new THREE.Vector3(f.x+Math.cos(a)*r,1,f.z+Math.sin(a)*r);if(Math.hypot(o.x,o.z)>FENCE_IN-20)o=clockPos(R(2,10),R(260,440)).setY(1);
  const c=pick(FLARE_COLS);skyFlares.list.push({p:o,v:new THREE.Vector3(R(-6,6),R(38,58),R(-6,6)),c,chute:false,life:R(12,18),ph:R(0,TAU)});sfx.flare(d2(o,f));
}
function updateSkyFlares(dt){
  if(!sfGeo)return;const S=skyFlares;
  if(night>.45&&state.dust<.4){S.t-=dt;if(S.t<=0){S.t=R(.6,2.2);launchFlare();if(rnd()<.25)setTimeout(launchFlare,300);}}
  for(let i=S.list.length-1;i>=0;i--){const F=S.list[i];F.life-=dt;
    if(!F.chute){F.v.y-=22*dt;if(F.v.y<=2){F.chute=true;for(let k=0;k<40;k++)emitSpark(F.p.x,F.p.y,F.p.z,F.c,R(-4,6),R(.4,1));}}
    else{F.v.set(Math.sin(F.life*.7+F.ph)*1.5,-2.6,Math.cos(F.life*.5+F.ph)*1.5);}
    F.p.addScaledVector(F.v,dt);emitSpark(F.p.x,F.p.y,F.p.z,F.chute?_flC.setRGB(.5,.45,.45):F.c,F.chute?.3:-2,F.chute?2.2:.7);
    if(F.life<=0||F.p.y<2)S.list.splice(i,1);}
  if(FIRE)return;
  for(let i=0;i<SF_N;i++){if(sfLife[i]<=0){sfCol[i*3]=sfCol[i*3+1]=sfCol[i*3+2]=0;continue;}sfLife[i]-=dt;const l=Math.max(0,sfLife[i]);for(let j=0;j<3;j++){sfPos[i*3+j]+=sfVel[i*3+j]*dt;sfCol[i*3+j]=sfBase[i*3+j]*Math.min(1,l)*1.8;}}
  sfGeo.attributes.position.needsUpdate=true;sfGeo.attributes.color.needsUpdate=true;
}

// a small pool of real lights follows the nearest art cars (dozens of lights would stall the GPU)
const LP={lights:[]};const LQ_CARS=()=>LOOKS.q().level>2?3:LOOKS.q().level>0?2:1;   // the light field (gfx/lightfield.js) paints the pools of all the others
function initLightPool(){initLamps(scene);for(let i=0;i<5;i++){const l=lamp(0xffffff,0,32,2);scene.add(l);LP.lights.push(l);}}
let lpT=0,lpNear=[];
function updateLightPool(){
  const f=focusPos();const T=TENTS.light>.01&&TENTS.cur,off=T?1:0;
  // which art cars carry the lights is picked five times a second (it sorted every car every frame); the lights follow them every frame
  const nowT=performance.now();if(nowT-lpT>200){lpT=nowT;lpNear=artCars.filter(v=>v.g.visible).map(v=>[d2(v.pos,f),v]).sort((a,b)=>a[0]-b[0]).slice(0,LP.lights.length-off);}
  const near=lpNear;
  if(T){const l=LP.lights[0];l.position.set(T.x,T.wallH*.85,T.z);l.color.setHex(0xffc68a);l.distance=T.R*2.4;l.intensity=TENTS.light*(T.home&&!LOOKS.OLD?0:2.5+night*2);}   // the mansion has lanterns of its own (mansion.js)
  LP.lights.forEach((l,i)=>{if(i<off)return;const e=near[i-off];if(!e||night<.3||!LOOKS.OLD&&i-off>=LQ_CARS()){l.intensity=0;return;}const v=e[1];l.distance=32;l.position.set(v.pos.x,v.deck+3,v.pos.z);l.color.setHex(v.flareCol||0xff4fa8);l.intensity=night*(LOOKS.OLD?75:48);});
}
function detachCarLights(){for(const v of artCars){if(v.spot&&v.spot.parent){v.flareCol=v.spot.color.getHex();v.spot.parent.remove(v.spot);}v.spot=null;if(!v.flareCol)v.flareCol=pick(LASER_COLS);}}

// ================= stretching time (bullet time) =================
const melt={active:0,cool:0,scale:1};
function meltTime(){
  if(!state.meltPower){toast('Time feels oddly firm. Someone on the radio might teach you to stretch it.');return;}
  if(melt.cool>0){toast(`Time is still springing back. ${Math.ceil(melt.cool)}s.`);return;}
  melt.active=8;melt.cool=26;sfx.warp();stuntText('Time stretches','The world slows. You do not.');
}
function updateMelt(rdt){
  if(melt.active>0){melt.active-=rdt;if(melt.active<=0)sfx.warp(true);}
  if(melt.cool>0)melt.cool-=rdt;
  const target=melt.active>0?.33:1;melt.scale=lerp(melt.scale,target,Math.min(1,rdt*4));
  grade.uniforms.uDream.value=lerp(grade.uniforms.uDream.value,melt.active>0?1:0,Math.min(1,rdt*3));
}
// ================= environment =================
// Phoenix's own lantern at night: low, a step and a half away on the camera's side, so it shapes face and wings and leaves only a small pool on the ground
function lantern(f){const dx=camera.position.x-f.x,dz=camera.position.z-f.z,l=Math.hypot(dx,dz)||1,x=dx/l,z=dz/l;headlight.position.set(f.x+x*1.5+z*1.1,f.y+2.3,f.z+z*1.5-x*1.1);}
const tmpC=new THREE.Color();
const sunDir=new THREE.Vector3(),_hz=new THREE.Vector3();
let night=0,lastEnvElev=99,lastEnvDust=0,stormDome=null;
function envUpdate(dt){
  if(state.started){
    if(!state.goggles&&state.time>=state.nextStorm&&state.dustTarget===0)state.nextStorm=state.time+1+Math.random()*2; // no whiteout before Tinker's goggles (mission 'camp')
    if(state.time>=state.nextStorm&&state.dustTarget===0){state.dustTarget=1;state.stormEnd=state.time+R(.5,.9);if(!state.job&&state.quest>questIdx('camp'))setTimeout(()=>{if(!state.job&&state.dust>.3)startJob('rescue');},9000);toast(state.goggles?'Dust storm rolling in. Goggles on.':'Whiteout! A dust storm is rolling in. You need goggles.');}
    if(state.dustTarget===1&&state.time>=state.stormEnd){state.dustTarget=0;state.nextStorm=state.time+R(4,9);}
    // rare rain showers: never during a dust storm or a burn
    if(state.rainTarget===0&&state.time>=state.nextRain){const nearBurn=Math.abs(state.time-MB)<1.5||Math.abs(state.time-TB)<1.5;
      if(state.dustTarget===1||nearBurn)state.nextRain=state.time+1;else{state.rainTarget=1;state.rainEnd=state.time+.8+Math.random()*.6;toast('Rain on the playa! Rare as a unicorn. The dust turns to mud and everything slows down.');}}
    if(state.rainTarget===1&&state.time>=state.rainEnd){state.rainTarget=0;state.nextRain=state.time+18+Math.random()*14;const hr=state.time%24,day=hr>7&&hr<18.5;if(day)skyBow.t=150;toast(day?'The rain stops. A rainbow stretches across the whole sky!':'The rain stops. The whole playa smells like wet clay.');}
  }
  const here=FIRE?SKYW.front(dt,state.dustTarget===1,focusPos()||spawnPt,state.dust,scene):1; // the wall rolls in first, then the storm is here
  state.dust+=(state.dustTarget-state.dust)*Math.min(1,dt*.35*(state.dustTarget?.04+.96*here:1));const dust=state.dust;
  state.rain+=(state.rainTarget-state.rain)*Math.min(1,dt*.3);
  // every colour and strength of the moment comes from the look module (gfx/look.js)
  const E=LOOKS.script({hour:state.time,dust,rain:state.rain,goggles:state.goggles,burn:fireNear(),fire:FIRE&&_fire}),{day,dusk,elev}=E;night=E.night;
  {const w=LOOKS.U.lkWet,r=state.rain;w.value=clamp(w.value+(r>w.value?dt*.09*r:r<.05?-dt/75:0),0,1);} // mud and puddles come within ten seconds and need over a minute to dry
  sunDir.copy(E.sunDir);
  SKY.sunDir.value.copy(sunDir);SKY.sunVis.value=E.sunVis;SKY.moonDir.value.copy(E.moonDir);SKY.moonVis.value=E.moonVis;SKY.sunCol.value.copy(E.sunCol);
  SKY.horizon.value.copy(E.horizon);SKY.below.value.copy(E.haze);SKY.top.value.copy(E.top);if(SKY.farSky)SKY.farSky.value.copy(E.farSky);
  SKY.uDusk.value=dusk*(1-dust);SKY.uNight.value=night;SKY.uDust.value=dust;SKY.uTime.value=(performance.now()*.001)%1000;
  FX.fxSunDir.value.copy(E.keyDir);FX.fxSunFog.value.copy(E.sunFog);FX.fxDust.value.copy(E.moteK);FX.fxDustCol.value.copy(E.motes);FX.fxRim.value.copy(E.rim);FX.fxFalloff.value=E.falloff;
  scene.fog.color.copy(E.haze);scene.fog.far=E.fogFar;scene.fog.near=E.fogNear;updateClouds(day,dusk,dust);
  if(FIRE)(stormDome=stormDome||SKYW.dome(dustDome)).set(dust);else{dustDome.material.color.copy(E.dustCol);dustDome.material.opacity=Math.min(1,dust*1.15);}
  const f=focusPos()||spawnPt;
  // sun by day, moon by night: one shadow-casting light
  sun.position.set(f.x+E.keyDir.x*300,f.y+(E.sunUp?Math.max(.06,E.keyDir.y):E.keyDir.y)*300,f.z+E.keyDir.z*300);sun.color.copy(E.key);sun.intensity=E.keyK;
  sun.target.position.copy(f);updateFarShadow(dt,elev);
  hemi.intensity=E.skyK;hemi.color.copy(E.sky);hemi.groundColor.copy(E.ground);scene.environmentIntensity=E.envK;
  envTimer-=dt;if(envTimer<=0||Math.abs(elev-lastEnvElev)>.04||Math.abs(dust-lastEnvDust)>.06){envTimer=20;lastEnvElev=elev;lastEnvDust=dust;refreshEnv();} // a rebuild costs a hitch: only when the sky has changed
  for(const m of neonMats)m.emissiveIntensity=E.neon*m.userData.k;for(const m of glowMats)m.emissiveIntensity=night*m.userData.glow;
  if(bulbs){bulbs.material.opacity=.15+night*.85;bulbs.material.color.setScalar(1+night*2.2);}
  if(stars)stars.material.opacity=E.stars;
  if(mountMat)mountMat.color.copy(E.mount);
  {const U=MOUNT.U;U.uSun.value.copy(FX.fxSunDir.value);U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity*.5);U.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity*.42);U.uHaze.value.copy(E.haze);U.uDust.value=clamp(dust*1.3,0,1);if(!LOOKS.OLD){U.uSunCol.value.copy(E.key).multiplyScalar(E.keyK/Math.PI*1.15);U.uAmb.value.copy(E.sky).multiplyScalar(.6);}}
  if(beacon)beacon.material.opacity=E.beacon;
  if(dustPts)dustPts.material.opacity=dust*.85;
  headlight.intensity=LOOKS.OLD?night*(P.vehicle?90:OLD_PEOPLE?25:52):night*(P.vehicle?30:6.5);if(!LOOKS.OLD)headlight.distance=P.vehicle?20:8;   // a lantern, not a floodlight: the city lights itself now
  headlight.position.set(f.x,(P.vehicle?6:OLD_PEOPLE?3:4.6)+f.y,f.z);if(!LOOKS.OLD&&!P.vehicle)lantern(f);
  for(const v of artCars)if(v.spot)v.spot.intensity=night*120;
  renderer.toneMappingExposure=E.exposure;Object.assign(bloom,E.bloom);
  {const g=grade.uniforms,G=E.grade;g.uWarm.value=G.warm;g.uSat.value=G.sat;g.uContrast.value=G.contrast;g.uShadowTint.value.copy(G.shadow);g.uHighTint.value.copy(G.high);g.uTime.value=(performance.now()*.001)%100;}
  // heat shimmer at the horizon, strongest at noon on the ground (not from the air, not in dust or rain)
  {const fw=_hz.set(0,0,-1).applyQuaternion(camera.quaternion);fw.y=0;if(fw.lengthSq()>1e-6){fw.normalize().multiplyScalar(5000).add(camera.position);const nd=fw.project(camera).y;grade.uniforms.uHorizon.value=nd*.5+.5;}
   const hi=camera.position.y-groundHeight(camera.position.x,camera.position.z);grade.uniforms.uShimmer.value=clamp(elev*2-.3,0,1)*(1-clamp((hi-8)/40,0,1))*(1-dust)*(1-state.rain);}
  // sun rays while the sun sits low and is in front of the camera
  {const g=grade.uniforms;const fw=_hz.set(0,0,-1).applyQuaternion(camera.quaternion);const face=clamp((fw.dot(sunDir)-.35)/.4,0,1);
   let k=clamp((elev+.04)/.06,0,1)*(1-clamp((elev-.18)/.25,0,1))*face*(1-dust*.6)*(1-state.rain)*(settings.gfx==='low'?0:1);
   if(k>0){_hz.copy(sunDir).multiplyScalar(4000).add(camera.position).project(camera);g.uSunUV.value.set(_hz.x*.5+.5,_hz.y*.5+.5);g.uAspect.value.set(camera.aspect,1);g.uRayCol.value.copy(E.ray);}
   g.uRays.value=k;}
  // the air shimmers over a great fire
  if(FIRE){const H=grade.uniforms.uHeat.value,h=LOOKS.q().level>1?FIRE.heat(camera.position):null;H.w=0;if(h){const d=_hz.set(h.x,h.y,h.z).distanceTo(camera.position);_hz.project(camera);if(_hz.z<1){H.set(_hz.x*.5+.5,_hz.y*.5+.5,h.r/(d*2*Math.tan(camera.fov*Math.PI/360)),h.k);grade.uniforms.uAspect.value.set(camera.aspect,1);}}}
  LOOKS.frame(E);
}

// ================= main update =================
const _v=new THREE.Vector3(),_eye=new THREE.Vector3();
let hudTimer=0,mphShown=0,lastFenceMsg=0,frameNo=0,saveTimer=15,stepT=0,prevJump=false;
function update(dt,rdt){rdt=rdt||dt;
  state.time+=dt/hourLen(state.time%24);frameNo++;
  envUpdate(dt);updateHearts(dt);updateWater(dt);
  const fwd=down('KeyW','ArrowUp'),back=down('KeyS','ArrowDown'),left=down('KeyA','ArrowLeft'),right=down('KeyD','ArrowRight'),boost=down('ShiftLeft','ShiftRight')||touch.run;
  let speeding=false;const jumpNow=!!(keys.Space||touch.jump);const jumpEdge=(jumpNow&&!prevJump)||jumpLatch;prevJump=jumpNow;jumpLatch=false;
  if(P.dropPending&&P.onGround&&!P.ride&&!P.sky&&!P.flying){const f=P.dropPending.first;P.dropPending=null;onDropLanded(f);}
  if(P.ride||P.sky||P.flying){touch.jump=false;airUpdate(dt,{fwd,back,left,right,boost,jumpEdge});mphShown=0;}
  else if(DJ.active()){touch.jump=false;DJ.hold(dt);mphShown=0;if(performance.now()-lastLook>1400)camYaw=lerpAngle(camYaw,P.heading+Math.PI,dt*2.2);}
  else if(B2B.active()){touch.jump=false;B2B.hold(dt);mphShown=0;} // on DJ Stadenco's stage: the bus carries Phoenix
  else if(CIN.active()){touch.jump=false;CIN.hold(dt);mphShown=0;}
  else if(P.vehicle){if(!FC.S.on)touch.jump=false;
    const v=P.vehicle;const thr=clamp((fwd?1:0)-(back?1:0)-touch.jy,-1,1),steer=clamp((left?1:0)-(right?1:0)-touch.jx,-1,1);
    if(v.kind==='bike'){
      if(v.air===undefined){v.air=false;v.vy=0;v.pitch=0;v.flip=0;v.spin=0;v.moveDir=v.heading;v.airT=0;v.lastSlope=0;v.crashed=0;v.g.rotation.order='YXZ';}
      v.turboCd=Math.max(0,(v.turboCd||0)-dt);
      // Space = rocket turbo on the ground; while the rockets recharge, and in the Dust Derby, Space is still the hop
      const rk=v.turbo||(!v.air&&!(v.crashed>0)&&v.turboCd<=0&&!(state.job&&state.job.id==='race'));
      if(!(rk&&artTurbo(v,dt,thr,steer,jumpEdge)))bikePhysics(v,dt,thr,steer,boost,jumpEdge);}
    else if(FC.drive(v,dt,{thr,steer,boost,up:jumpNow,dive:!!(keys.KeyC||keys.ControlLeft)})){}
    else if(v.kind==='art'&&artTurbo(v,dt,thr,steer,jumpEdge)){}
    else{
    const max=boost?v.boostMax:v.max;
    if(thr>0)v.speed=v.speed<max?Math.min(max,v.speed+v.acc*(boost?1.6:1)*dt*thr):lerp(v.speed,max,dt*1.5);
    else if(thr<0)v.speed=Math.max(-v.max*.4,v.speed+v.acc*1.6*dt*thr);
    else v.speed*=Math.pow(.35,dt);
    v.heading+=steer*v.turn*dt*clamp(v.speed/3,-1,1);
    v.pos.x+=Math.sin(v.heading)*v.speed*dt;v.pos.z+=Math.cos(v.heading)*v.speed*dt;
    const hit=v.kind==='art'||v.length>12?vehCollide(v):collide(v.pos,v.r*.8);if(hit){if(Math.abs(v.speed)>5&&hit!=='fence'){v.speed*=-.3;sfx.thud();W.shake=Math.max(W.shake,.4);}else v.speed*=.5;if(hit==='fence')fenceMsg();}
    v.g.rotation.y=v.heading;
    }
    if(v===FTS.car)LK.floatCar(v,dt);else LK.carWall(v,dt); // amphibious Full Throttle floats and rides the swells; deep water is a wall for every other vehicle (lake.js)
    const s=v.seat,c=Math.cos(v.heading),sn=Math.sin(v.heading);
    if(v.crashed>0){P.pos.set(v.pos.x+c*1.3,v.pos.y,v.pos.z-sn*1.3);player.g.rotation.set(0,v.heading,0);}
    else{P.pos.set(v.pos.x+s[0]*c+s[2]*sn,v.pos.y+s[1],v.pos.z-s[0]*sn+s[2]*c);player.g.rotation.order='YXZ';player.g.rotation.set(v.kind==='bike'?v.g.rotation.x:0,v.heading,v.kind==='bike'?v.g.rotation.z:0);}
    animPerson(player,v.kind==='bike'?'bike':(night>.4?'dance':'idle'),dt,Math.abs(v.speed));
    mphShown=Math.abs(v.kind==='car'?FC.speed(v):v.speed)*.6;
    if(v.kind==='art'&&mphShown>5.6&&!v.turbo&&!(v.stadenco&&(state.story.bus||0)<2)&&!(v===FTS.car&&LK.onWater(v.pos,1)))speeding=true; // a turbo flight is a stunt, not speeding: no stars for it (nor for DJ Stadenco's first ride)
    if(v.kind==='bike'&&v.air&&performance.now()-lastLook>1400){}
    if(performance.now()-lastLook>1400)camYaw=lerpAngle(camYaw,v.heading+Math.PI,dt*2.2);
  }else{
    player.g.rotation.z=0;if(player.g.rotation.x)player.g.rotation.x=Math.abs(player.g.rotation.x)<.02?0:lerp(player.g.rotation.x,0,Math.min(1,dt*8));if(player.wings&&player.wings.scale.x>1.01)resetPose();
    const fx=-Math.sin(camYaw),fz=-Math.cos(camYaw),rx=Math.cos(camYaw),rz=-Math.sin(camYaw);
    let ix=0,iz=0;if(fwd){ix+=fx;iz+=fz;}if(back){ix-=fx;iz-=fz;}if(right){ix+=rx;iz+=rz;}if(left){ix-=rx;iz-=rz;}
    ix+=fx*-touch.jy+rx*touch.jx;iz+=fz*-touch.jy+rz*touch.jx;
    const len=Math.hypot(ix,iz);if(len>.05)P.sitting=false;
    const sp=(boost?11:6.2)*Math.min(1,len)*(1-state.rain*.2)*(dry()?WATER.slow:1)*LK.wade(); // rain turns the playa to mud; thirst slows him
    const tvx=len>.05&&player.lock<=0?ix/len*sp:0,tvz=len>.05&&player.lock<=0?iz/len*sp:0;
    P.vel.x=lerp(P.vel.x,tvx,Math.min(1,dt*10));P.vel.z=lerp(P.vel.z,tvz,Math.min(1,dt*10));
    P.rollCd=Math.max(0,(P.rollCd||0)-dt);
    if(P.roll){const R0=P.roll;R0.t+=dt;const k=Math.min(1,R0.t/R0.dur),v=6+11*(1-k);P.vel.x=R0.dx*v;P.vel.z=R0.dz*v;
      // somersault around the hips
      const a=k*TAU,h=.85;player.model.rotation.x=a;player.model.position.set(0,h-h*Math.cos(a),-h*Math.sin(a));
      if(k>=1){P.roll=null;player.model.rotation.x=0;player.model.position.set(0,0,0);}}
    const pox=P.pos.x,poz=P.pos.z;P.pos.x+=P.vel.x*dt;P.pos.z+=P.vel.z*dt;
    if(P.kbx||P.kbz){P.pos.x+=P.kbx*dt;P.pos.z+=P.kbz*dt;const ka=Math.pow(.08,dt);P.kbx*=ka;P.kbz*=ka;if(Math.abs(P.kbx)+Math.abs(P.kbz)<.05)P.kbx=P.kbz=0;} // thrown back by the Crude Awakening shockwave
    if(groundHeight(P.pos.x,P.pos.z)-P.pos.y>.7){P.pos.x=pox;P.pos.z=poz;}
    if(collide(P.pos,.45,true)==='fence')fenceMsg();
    vehPush(P.pos,.45);
    if(len>.05)P.dancing=false;
    if(P.struggle||P.dead>0){P.vel.x=P.vel.z=0;P.pos.x=pox;P.pos.z=poz;touch.jump=false;}
    else if((keys.Space||touch.jump)&&P.onGround){touch.jump=false;P.vy=6.5;P.onGround=false;P.sitting=false;oneShot(player,'Jump_Full_Short',.75);}
    if(P.footFrame!==frameNo-1||P.onGround)P.fallTop=P.pos.y; // fall height counts from the highest point since leaving the ground on foot
    P.footFrame=frameNo;const wasAir=!P.onGround;
    P.vy-=20*dt;P.pos.y+=P.vy*dt;P.fallTop=Math.max(P.fallTop,P.pos.y);const ghp=groundHeight(P.pos.x,P.pos.z);if(P.pos.y<=ghp){P.pos.y=ghp;P.vy=0;P.onGround=true;if(wasAir)fallLanded(P.fallTop-ghp);P.fallTop=ghp;}else if(P.pos.y>ghp+.25)P.onGround=false;
    const spd=Math.hypot(P.vel.x,P.vel.z);
    const arm=armed()&&!P.sitting&&!P.dancing;
    if(P.roll)P.heading=Math.atan2(P.roll.dx,P.roll.dz);
    else if(arm)P.heading=lerpAngle(P.heading,camYaw+Math.PI,Math.min(1,dt*14));
    else if(spd>.3)P.heading=lerpAngle(P.heading,Math.atan2(P.vel.x,P.vel.z),Math.min(1,dt*10));
    player.g.rotation.y=P.heading;
    if(arm)animArmed(dt,spd);else{stopUpper(player);animPerson(player,P.sitting?'sit':P.dancing?'dance':'walk',dt,spd);}
    if(spd>.6&&P.onGround){stepT-=dt*spd;if(stepT<=0){stepT=1.7;sfx.step();}}
    mphShown=0;
  }
  LK.afterMove(dt); // Oasis Lake: wading, swimming, skimming the water in flight
  if(speeding){addHeat(dt*.33);RG.lastSeen.copy(focusPos());RG.seenT=0;}
  updateRanger(dt);updateManhunt(dt);updateStruggle(dt);updateJail(rdt);updateArms(dt);
  updateArtCars(dt);bumpDriven(dt);updateKnocks(dt);updateGhosts(dt);updateRainbowTrail(dt);updateSkyRainbow(dt);updateNPCs(dt);updateCyclists(dt);updatePickups(dt);updateBurns(dt);updateFireworks(dt);updateDust(dt);updateRain(dt);updatePoofs(dt);updateJob(dt);EC.update(dt);FC.update(dt,rdt);GPS.update(dt);ST.update(dt);NB.update(dt);CR.update(dt);SB.update(dt);FT.update(dt);FR.update(dt);updateLamps();updateSoundCamps(dt);DJ.update(dt);B2B.update(dt);CLUBS.update(dt);SHOPS.update(dt);MN.update(dt);updateDevils(dt);updatePuffs(dt);updateChatter(dt);updateBusCrowd(dt);updateCrowd(dt);crowdEvents();updateDali(dt);updateStadium(dt);updateAmbientSky(dt);updatePlaneAuto(dt);updateDropPlane(dt);updateDropFx(dt);updatePads(dt);BC.update(dt);updateMotes(dt);updateTrail(dt);updateMasters(dt);{const tt=performance.now()*.001;updateLaserField(tt);updateFlares(tt);}updateSkyFlares(dt);updateTents(dt);updateLightPool();CLUBS.late(dt);SHOPS.late(dt);MN.late();updatePhoenixLook(dt);
  EG.update(dt);TRIP.update(dt);WN.update(dt);LK.update(dt);HB.update(dt);
  // the cinema paints its film and moves its audience: from more than 110 m away that is done every sixth frame, with the time of all six
  cinT+=dt;if(!cinPos)cinPos=CIN.places()[0];if(CIN.active()||!cinPos||d2(cinPos.pos,focusPos())<110||frameNo%6===0){CIN.update(cinT);cinT=0;}
  {if(!MOON.ready()){const u=UFO_SITE||(UFO_SITE=BC.PLACES.find(q=>q.id==='ufo'));if(u&&d2(P.pos,u)<520)MOON.preload(moonCtx());}} // build the Moon a slice at a time while Phoenix is near the saucer
  updateQuest();
  const tgt=QUESTS[state.quest]&&QUESTS[state.quest].target();
  beacon.visible=!!tgt;if(tgt){beacon.position.x=tgt.x;beacon.position.z=tgt.z;}
  const t2=jobTarget();beacon2.visible=!!t2;if(t2){beacon2.position.x=t2.x;beacon2.position.z=t2.z;}
  // fade a beacon out as the camera gets close, so it never turns into a wall across the screen
  for(const b of [beacon,beacon2]){if(!b.visible)continue;const k=clamp((Math.hypot(camera.position.x-b.position.x,camera.position.z-b.position.z)-8)/50,0,1);b.material.opacity=(b===beacon?b.material.opacity:.3)*k;if(k<=0)b.visible=false;}
  if(P.vehicle)state.stats.driven+=Math.abs(P.vehicle.speed)*dt;else state.stats.walked+=Math.hypot(P.vel.x,P.vel.z)*dt;
  saveTimer-=dt;if(saveTimer<=0){saveTimer=15;saveGame();}
  if(audio.ctx){
    let lvl=0,st=-1;if(DJ.active()||B2B.active()){lvl=1;st=audio.station;}else if(P.vehicle&&P.vehicle.kind==='art'){lvl=1;st=P.vehicle.station;}else{const f=focusPos();for(const v of artCars){if(v.station<0)continue;const l=Math.pow(clamp(1-d2(v.pos,f)/110,0,1),1.6);if(l>lvl){lvl=l;st=v.station;}}for(const c of soundCamps){if(!c.on)continue;const l=c.club?CLUBS.level(c,f):Math.pow(clamp(1-d2(c.pos,f)/190,0,1),1.3);if(l>lvl){lvl=l;st=c.station;}}}
    if(st<0)lvl=0;else audio.station=st;
    if(!FTS.loading&&FTS.car&&d2(FTS.car.pos,focusPos())<FTS.FAR+60)loadSong(); // fetch the song only once Phoenix comes near the boat
    {const sl=songLevel();lvl*=1-sl*.9;if(FTS.gain)FTS.gain.gain.setTargetAtTime(sl*.8*CIN.duck(),audio.ctx.currentTime,.2);}
    lvl*=CIN.duck();
    audio.musicLevel=lvl;const t=audio.ctx.currentTime;
    audio.music.gain.setTargetAtTime(lvl*.55,t,.15);audio.lp.frequency.setTargetAtTime(DJ.active()?DJ.cutoff():B2B.active()?B2B.cutoff():350+lvl*lvl*14000,t,DJ.active()||B2B.active()?.06:.2);
    {const fs=P.sky?P.sky.vel.length():P.flying?P.fv.length():P.ride&&P.ride.drop?40:0;audio.wind.gain.setTargetAtTime(.035+state.dust*.32+clamp(fs/70,0,1)*.4,t,.3);}audio.crowdG.gain.setTargetAtTime(Math.min(.07,crowdNear*.0018),t,.5);
    const plane=P.ride&&!P.ride.big;if(plane||ambientSky.active){const dd=plane?0:ambientSky.plane.g.position.distanceTo(camera.position);const lv=plane?.09:clamp(1-dd/1500,0,1)*.05;audio.engine.g.gain.setTargetAtTime(lv,t,.3);audio.engine.o1.frequency.setTargetAtTime(95,t,.3);audio.engine.o2.frequency.setTargetAtTime(143,t,.3);}else{
    const ev=P.vehicle&&P.vehicle.kind==='art'?Math.abs(P.vehicle.speed):-1;const rv=ranger.active?clamp(1-d2(ranger.pos,focusPos())/90,0,1):0;
    audio.engine.g.gain.setTargetAtTime(ev>=0?.05+ev*.007:rv*.06,t,.2);const ef=ev>=0?38+ev*1.5:45+ranger.speed*2;audio.engine.o1.frequency.setTargetAtTime(ef,t,.2);audio.engine.o2.frequency.setTargetAtTime(ef*1.51,t,.2);}
    {const le=LK.engine();if(le){audio.engine.g.gain.setTargetAtTime(le.g,t,.15);audio.engine.o1.frequency.setTargetAtTime(le.f,t,.15);audio.engine.o2.frequency.setTargetAtTime(le.f*1.51,t,.15);}}
    {const fe=FT.engine();if(fe){audio.engine.g.gain.setTargetAtTime(fe.g,t,.2);audio.engine.o1.frequency.setTargetAtTime(fe.f,t,.2);audio.engine.o2.frequency.setTargetAtTime(fe.f*1.51,t,.2);}} // Fort Confetti jets, tanks, choppers and the flyby
  }
  updateTension(dt);
  hudTimer-=dt;if(hudTimer<=0){hudTimer=.1;updateHUD();updateTouchUI();}
}
// chase score: a pulsing bass + ticking hi-hat that grows with the wanted level
let TN=null;
function updateTension(dt){
  const a=audio;if(!a.ctx)return;const ctx=a.ctx;
  if(!TN){TN={g:ctx.createGain(),b:ctx.createOscillator(),b2:ctx.createOscillator(),lfo:ctx.createOscillator(),lg:ctx.createGain(),f:ctx.createBiquadFilter(),t:0,tick:0};
    TN.g.gain.value=0;TN.b.type='sawtooth';TN.b.frequency.value=55;TN.b2.type='square';TN.b2.frequency.value=82.4;TN.f.type='lowpass';TN.f.frequency.value=380;
    TN.lfo.frequency.value=2;TN.lg.gain.value=.5;TN.lfo.connect(TN.lg);
    const pulse=ctx.createGain();pulse.gain.value=.5;TN.lg.connect(pulse.gain);
    TN.b.connect(TN.f);TN.b2.connect(TN.f);TN.f.connect(pulse);pulse.connect(TN.g);TN.g.connect(a.sfx);TN.b.start();TN.b2.start();TN.lfo.start();}
  const st=wantedStars();const seen=st>0&&RG.seenT<2;const lvl=st===0?0:(seen?.05+st*.022:.03+st*.01);const t=ctx.currentTime;
  TN.g.gain.setTargetAtTime(lvl,t,.6);TN.lfo.frequency.setTargetAtTime(seen?2+st*.5:1.2,t,.5);TN.f.frequency.setTargetAtTime(seen?420+st*160:300,t,.5);
  if(st>0){TN.tick-=dt;if(TN.tick<=0){TN.tick=seen?.25:.5;const o=ctx.createBufferSource();if(!TN.nb){const n=ctx.createBuffer(1,2205,44100);const d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);TN.nb=n;}o.buffer=TN.nb;const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=7000;const gg=ctx.createGain();gg.gain.value=lvl*.9;o.connect(hp);hp.connect(gg);gg.connect(a.sfx);o.start();}}
}
// Art car turbo (owner: "press Space, fast turbo speed, fly for about 10 seconds and slowly fall back to the desert").
// charge: rockets light and the car surges to turbo speed on the ground; air: it lifts off and cruises about 30 m up for
// TURBO.fly seconds (A D steer and bank, W faster, S slower); fall: the rockets sputter and it drifts down to a dusty landing.
const TURBO={charge:.9,fly:10,alt:30,speed:44,sink:3.8,cool:3,turn:.85,bank:.3,flameX:1.6,flameN:5,up:8,down:-16,glide:16,wheelie:-.06,ring:5};
// rocket bikes (REVIEW item 54): lower, quicker, a wheelie on take-off and tricks with Space in the air
const TURBO_BIKE={charge:.6,fly:10,alt:18,speed:34,sink:3.2,cool:5,turn:1.5,bank:.5,flameX:.2,flameN:2,up:8,down:-14,glide:12,wheelie:-.38,ring:2};
const turboOf=v=>v.kind==='bike'?TURBO_BIKE:TURBO;
const TRICKS=[['Barrel roll','z'],['Backflip','x'],['Tail whip','y']];
const _tb=new THREE.Vector3();
// rainbow ribbon behind a flying turbo: six stacked colours that hang in the sky for 20 s (REVIEW item 66)
const RB_N=9000,RB_COL=[0xff3b3b,0xff9a1f,0xffe23f,0x46e85a,0x3fa9ff,0xa45cff].map(c=>new THREE.Color(c));
let rbGeo=null,rbMat=null,rbPos,rbCol,rbLife,rbBase,rbCur=0,rbAlive=0;
// a rainbow after daytime rain, opposite the sun, fading in and out over about two minutes (REVIEW item 68)
const skyBow={t:0,mesh:null};
function updateSkyRainbow(dt){
  if(skyBow.t<=0){if(skyBow.mesh)skyBow.mesh.visible=false;return;}skyBow.t-=dt;
  if(!skyBow.mesh&&FIRE)scene.add(skyBow.mesh=SKYW.bow());
  if(!skyBow.mesh){const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{op:{value:0}},
      vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float op;varying vec2 vP;vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}void main(){float t=(length(vP)-820.)/90.;if(t<0.||t>1.)discard;float a=sin(t*3.1416)*op;gl_FragColor=vec4(hue(.78*(1.-t))*a,a);}'});
    skyBow.mesh=new THREE.Mesh(new THREE.RingGeometry(820,910,96,1,0,Math.PI),m);skyBow.mesh.frustumCulled=false;skyBow.mesh.renderOrder=-1;scene.add(skyBow.mesh);}
  const k=Math.min(1,(150-skyBow.t)/12,skyBow.t/20),f=focusPos();skyBow.mesh.visible=true;skyBow.mesh.material.uniforms.op.value=(FIRE?1:.6)*k*(1-state.rain)*(1-night)*(1-clamp(state.dust*1.5,0,1));   // gone by night and in a dust storm
  // straight away from the sun, far out, its feet just below the horizon
  const dx=-sunDir.x,dz=-sunDir.z,dl=Math.hypot(dx,dz)||1;skyBow.mesh.position.set(f.x+dx/dl*1500,-260,f.z+dz/dl*1500);skyBow.mesh.lookAt(f.x,-260,f.z);}
function initRainbowTrail(){rbGeo=new THREE.BufferGeometry();rbPos=new Float32Array(RB_N*3);rbCol=new Float32Array(RB_N*3);rbLife=new Float32Array(RB_N);rbBase=new Float32Array(RB_N*3);
  for(let i=0;i<RB_N;i++)rbPos[i*3+1]=-999;
  rbGeo.setAttribute('position',new THREE.BufferAttribute(rbPos,3));rbGeo.setAttribute('color',new THREE.BufferAttribute(rbCol,3));
  const m=new THREE.PointsMaterial({size:.85,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,map:glowMap,sizeAttenuation:true,fog:false});
  rbMat=m;const p=new THREE.Points(rbGeo,m);p.frustumCulled=false;scene.add(p);}
function emitRainbow(v,dt){if(!rbGeo)initRainbowTrail();
  // 8 secrets found (eggs.js tier) = SUPER rainbow: twice as wide, glows twice as long
  const sup=!!(state.unlocks&&state.unlocks.rainbowTrail),life=sup?40:20;
  const s=Math.sin(v.heading),c=Math.cos(v.heading),back=v.r*.9+.6,big=(v.kind==='bike'?.32:.9)*(sup?2:1),y0=v.pos.y+(v.kind==='bike'?.9:Math.max(1.5,(v.deck||2)*.6));
  const x1=v.pos.x-s*back,z1=v.pos.z-c*back,L=v._rb&&performance.now()-v._rb.t<300?v._rb:{x:x1,y:y0,z:z1,acc:1e9};
  // a column of six colours every `gap` metres along the path since the last frame (continuous at any frame rate); the gap
  // widens with speed so the 9,000 points cover the whole glow time (20 s, 40 s super) and a column has faded before it is reused
  const sp=Math.hypot(x1-L.x,y0-L.y,z1-L.z),gap=Math.max(.35,sp/Math.max(dt,1e-3)*life/(RB_N/6)*1.05);let next=gap-Math.min(L.acc||0,gap),n=0;
  for(;next<=sp+1e-6&&n<12;next+=gap,n++){const q=sp>0?next/sp:1,x=L.x+(x1-L.x)*q,y=L.y+(y0-L.y)*q,z=L.z+(z1-L.z)*q;
    for(let k=0;k<6;k++){const i=rbCur;rbCur=(rbCur+1)%RB_N;rbPos[i*3]=x;rbPos[i*3+1]=y+(2.5-k)*big;rbPos[i*3+2]=z;rbLife[i]=life;const C=RB_COL[k];rbBase[i*3]=C.r;rbBase[i*3+1]=C.g;rbBase[i*3+2]=C.b;}}
  rbMat.size=sup?1.3:.85;v._rb={x:x1,y:y0,z:z1,t:performance.now(),acc:Math.min(gap,sp-(next-gap))};rbAlive=life;}
function updateRainbowTrail(dt){if(!rbGeo||rbAlive<=0)return;rbAlive-=dt;
  for(let i=0;i<RB_N;i++){if(rbLife[i]<=0)continue;rbLife[i]-=dt;const k=rbLife[i]<=0?0:Math.min(1,rbLife[i]/6)*.6;rbCol[i*3]=rbBase[i*3]*k;rbCol[i*3+1]=rbBase[i*3+1]*k;rbCol[i*3+2]=rbBase[i*3+2]*k;if(rbLife[i]<=0)rbPos[i*3+1]=-999;}
  rbGeo.attributes.position.needsUpdate=true;rbGeo.attributes.color.needsUpdate=true;}
let tfT=0;
function turboFlames(v,k,dt){
  const K=turboOf(v),s=Math.sin(v.heading),c=Math.cos(v.heading),back=v.r*.9,y=v.pos.y+Math.max(1,(v.deck||2)*.55);
  const n=Math.max(1,Math.round(K.flameN*k));
  if(FIRE){tfT-=dt;if(tfT<=0){tfT=Math.max(0,tfT+1/30);for(const side of[-1,1]){const lx=side*K.flameX,a=Math.random()*.16-.08;_tb.set(v.pos.x-s*back+c*lx,y,v.pos.z-c*back-s*lx);FIRE.jet(_tb.x,_tb.y,_tb.z,-s+a,.02+Math.random()*.08,-c-a,11,(v.kind==='bike'?.75:1.5)*(.55+.45*k),.26+.12*k,1);VFX.ember(_tb.x,_tb.y,_tb.z,-s*9+Math.random()*2-1,Math.random()*2,-c*9+Math.random()*2-1,.5,.06);}}}
  else for(const side of[-1,1])for(let j=0;j<n;j++){
    const lx=side*K.flameX,i=poofCursor;poofCursor=(poofCursor+1)%POOF_N;
    _tb.set(v.pos.x-s*back+c*lx,y,v.pos.z-c*back-s*lx);
    poofPos[i*3]=_tb.x+R(-.2,.2);poofPos[i*3+1]=_tb.y+R(-.2,.2);poofPos[i*3+2]=_tb.z+R(-.2,.2);
    const out=R(9,16);poofVel[i*3]=-s*out+R(-1,1);poofVel[i*3+1]=R(-1,2);poofVel[i*3+2]=-c*out+R(-1,1);poofLife[i]=R(.25,.45)*k+.1;
  }
  poofLight.position.copy(_tb);poofHit=Math.max(poofHit,.43*k);
}
function artTurbo(v,dt,thr,steer,jumpEdge){
  v.turboCd=Math.max(0,(v.turboCd||0)-dt);
  let T=v.turbo;const K=turboOf(v),bike=v.kind==='bike';
  if(!T){
    if(!jumpEdge||v.turboCd>0)return false;
    T=v.turbo={ph:'charge',t:0,vy:0,pitch:0,bank:0,air:0,tricks:0,trick:null,trickCd:0,rx:0,ry:0,rz:0};v.g.rotation.order='YXZ';
    sfx.whoosh(0);sfx.boom();W.shake=Math.max(W.shake,bike?.3:.5);
    if(bike&&!state.stats.bikeTurbo)toast('Rocket bike! Two bottle rockets light up on the rack. Space in the air does tricks.');
    else if(!bike&&!state.stats.turbo)toast(`TURBO! ${v.name} lights its rockets. Hold on!`);
    if(bike)state.stats.bikeTurbo=(state.stats.bikeTurbo||0)+1;else state.stats.turbo=(state.stats.turbo||0)+1;
  }
  T.t+=dt;
  const gh=groundHeight(v.pos.x,v.pos.z);
  if(T.ph==='charge'){
    v.speed=Math.min(K.speed,v.speed+40*dt);
    v.heading+=steer*v.turn*dt;
    turboFlames(v,1,dt);
    if(T.t>=K.charge){T.ph='air';T.t=0;T.vy=11;sfx.whoosh(0);sfx.boing();W.shake=Math.max(W.shake,bike?.4:.7);
      for(let a=0;a<14;a++){const q=a/14*TAU;emitPuff(v.pos.x+Math.sin(q)*K.ring*.8,v.pos.z+Math.cos(q)*K.ring*.8,bike?1.4:2.4,.4);}}
  }else{
    const air=T.ph==='air';T.air+=dt;
    if(air&&T.t>=K.fly){T.ph='fall';T.t=0;toast(bike?'The rockets fizzle. The bike glides back down.':`The rockets sputter. ${v.name} drifts back down to the playa.`);}
    emitRainbow(v,dt);
    if(air){
      v.speed=lerp(v.speed,K.speed+(thr>0?K.up:thr<0?K.down:0),Math.min(1,dt*1.5));
      const tgt=K.alt+Math.sin(T.t*1.3)*1.2;T.vy=lerp(T.vy,clamp((tgt-(v.pos.y-gh))*1.1,-6,11),Math.min(1,dt*2.5));
      turboFlames(v,1,dt);
    }else{
      v.speed=lerp(v.speed,K.glide,Math.min(1,dt*.35));
      T.vy=lerp(T.vy,-K.sink,Math.min(1,dt*.8));
      if(rnd()<.35)turboFlames(v,.4,dt); // sputtering
    }
    // bike tricks: Space in the air spins the bike (0.7 s each, one every 0.8 s)
    if(bike){T.trickCd-=dt;
      if(jumpEdge&&!T.trick&&T.trickCd<=0&&v.pos.y-gh>3){const k=TRICKS[T.tricks%3];T.trick={axis:k[1],t:0};T.trickCd=.8;T.tricks++;floatText(k[0]+'!');sfx.whoosh(0);}
      if(T.trick){T.trick.t+=dt;const q=Math.min(1,T.trick.t/.7),a=(q*q*(3-2*q))*TAU;T.rx=T.trick.axis==='x'?-a:0;T.ry=T.trick.axis==='y'?a:0;T.rz=T.trick.axis==='z'?a:0;if(q>=1){T.trick=null;T.rx=T.ry=T.rz=0;}}}
    v.heading+=steer*K.turn*dt;
    v.pos.y+=T.vy*dt;
    if(v.pos.y-gh<4&&T.vy<0||T.ph==='fall'&&v.pos.y-gh<1){
      // touchdown
      if(v.pos.y<=gh){
        const hard=-T.vy;v.pos.y=gh;v.turbo=null;v.turboCd=K.cool;v.speed*=.7;v.g.rotation.set(0,v.heading,0);
        sfx.thud();W.shake=Math.max(W.shake,clamp(hard*.25,bike?.2:.4,1.2));
        for(let a=0;a<18;a++){const q=a/18*TAU;emitPuff(v.pos.x+Math.sin(q)*K.ring,v.pos.z+Math.cos(q)*K.ring,bike?1.6:2.8,.45);}
        if(bike){v.air=false;v.vy=0;v.moveDir=v.heading;v.flip=v.spin=v.pitch=0;
          if(T.tricks){stuntText('Rocket bike!',`${T.tricks} trick${T.tricks>1?'s':''} · ${T.air.toFixed(1)} s in the air`);addKarma(Math.min(15,T.tricks*3),'rocket bike');sfx.chime();
            for(let i=0;i<crowdN;i++){const dx=cX[i]-v.pos.x,dz=cZ[i]-v.pos.z;if(dx*dx+dz*dz<400)crowdCheer(i,3);}}}
        v.pos.x+=Math.sin(v.heading)*v.speed*dt;v.pos.z+=Math.cos(v.heading)*v.speed*dt;
        return true;
      }
    }
  }
  v.pos.x+=Math.sin(v.heading)*v.speed*dt;v.pos.z+=Math.cos(v.heading)*v.speed*dt;
  // only things near the ground stop a flying car (the trash fence always does)
  if(v.pos.y-gh<7){const hit=collide(v.pos,v.r*.8);if(hit){v.speed*=.6;if(hit==='fence')fenceMsg();}}
  else if(fenceClamp(v.pos,v.r*.8)){v.speed*=.6;fenceMsg();}
  // nose up while climbing, down while sinking, bank into turns
  const tp=T.ph==='charge'?K.wheelie:clamp(-T.vy*.035,-.3,.3);T.pitch=lerp(T.pitch,tp,Math.min(1,dt*3));
  T.bank=lerp(T.bank,-steer*(T.ph==='charge'?.06:K.bank),Math.min(1,dt*3));
  v.g.rotation.set(T.pitch+(T.rx||0),v.heading+(T.ry||0),T.bank+(T.rz||0));
  return true;
}
function landTurbo(v){if(!v||!v.turbo)return;v.turbo=null;v.pos.y=groundHeight(v.pos.x,v.pos.z);v.g.rotation.set(0,v.heading,0);if(v.kind==='bike'){v.air=false;v.vy=0;v.moveDir=v.heading;v.flip=v.spin=v.pitch=0;}}
// Let go mid-flight (E on a rocket bike, V on any flying turbo): Phoenix keeps his height and speed on his own wings,
// and the empty ride sinks gently to the ground instead of dropping out of the sky (REVIEW item 54)
const ghosts=[];
function turboHigh(v){return !!(v&&v.turbo&&v.pos.y-groundHeight(v.pos.x,v.pos.z)>1.5);}
function bailOut(){
  const v=P.vehicle;if(!v)return;const T=v.turbo;
  P.fv.set(Math.sin(v.heading)*v.speed,Math.max(2,T?T.vy:0),Math.cos(v.heading)*v.speed);
  P.vehicle=null;v.driven=false;v.wait=12;v.turbo=null;v.ghost=true;if(!ghosts.includes(v))ghosts.push(v);
  P.pos.set(v.pos.x,v.pos.y+1.2,v.pos.z);P.heading=v.heading;player.g.rotation.order='XYZ';player.g.rotation.set(0,v.heading,0);
  P.flying=true;P.landing=false;P.sitting=false;P.dancing=false;P.onGround=false;sfx.whoosh(0);floatText('Phoenix lets go and flies!');
}
function updateGhosts(dt){
  for(let i=ghosts.length-1;i>=0;i--){const v=ghosts[i];if(v.driven){v.ghost=false;ghosts.splice(i,1);continue;}
    const gh=groundHeight(v.pos.x,v.pos.z);v.speed*=Math.pow(.4,dt);v.pos.x+=Math.sin(v.heading)*v.speed*dt;v.pos.z+=Math.cos(v.heading)*v.speed*dt;v.pos.y=Math.max(gh,v.pos.y-6*dt);
    v.g.rotation.set(lerp(v.g.rotation.x,0,Math.min(1,dt*2)),v.heading,lerp(v.g.rotation.z,0,Math.min(1,dt*2)));
    if(v.pos.y<=gh+.01){v.pos.y=gh;v.speed=0;v.ghost=false;v.g.rotation.set(0,v.heading,0);if(v.kind==='bike'){v.air=false;v.vy=0;v.moveDir=v.heading;v.flip=v.spin=v.pitch=0;}for(let a=0;a<8;a++)emitPuff(v.pos.x+R(-1,1),v.pos.z+R(-1,1),1.2,.35);ghosts.splice(i,1);}}
}
function fenceMsg(){if(performance.now()-lastFenceMsg>6000){lastFenceMsg=performance.now();toast('That is the trash fence. Nothing out there but more dust.');}}
function updateRanger(dt){
  const stars=(P.vehicle||state.wanted>=2)&&!P.hidden?Math.floor(state.wanted):0;const f=focusPos();
  if(stars>0&&!ranger.active){
    ranger.active=true;ranger.leaving=0;ranger.g.visible=true;
    const v=P.vehicle;const back=v?v.heading+Math.PI+R(-.6,.6):R(0,TAU);
    ranger.pos.set(f.x+Math.sin(back)*130,0,f.z+Math.cos(back)*130);collide(ranger.pos,2);ranger.heading=back+Math.PI;ranger.speed=0;
    toast(P.vehicle?'A Ranger truck is coming. Slow down or lose them.':'A Ranger truck joins the search.');sfx.ranger();
  }
  if(!ranger.active)return;
  ranger.g.userData.lb.material.emissiveIntensity=.6+4.4*LOOKS.SAFE.pulse(performance.now()*.001,1.4,.5);
  animPerson(rangerDriver,'ride',dt,0);
  // on foot the truck only knows where Phoenix was last seen, unless a Ranger has eyes on him right now
  const onFoot=!P.vehicle,spotted=!onFoot||RG.seenT<1.5;
  let tx=spotted?f.x:RG.lastSeen.x,tz=spotted?f.z:RG.lastSeen.z;
  if(stars===0){ranger.leaving+=dt;tx=ranger.pos.x+Math.sin(ranger.heading)*50;tz=ranger.pos.z+Math.cos(ranger.heading)*50;if(ranger.leaving>14){ranger.active=false;ranger.g.visible=false;return;}}
  const want=Math.atan2(tx-ranger.pos.x,tz-ranger.pos.z);ranger.heading=lerpAngle(ranger.heading,want,Math.min(1,dt*2.2));
  // chasing a car it can floor it; chasing Phoenix on foot it rolls just a bit faster than he runs, so breaking line of sight matters
  const max=stars===0?10:onFoot?(spotted?9+stars:6):13+stars*5;ranger.speed=lerp(ranger.speed,max,dt*.8);
  ranger.pos.x+=Math.sin(ranger.heading)*ranger.speed*dt;ranger.pos.z+=Math.cos(ranger.heading)*ranger.speed*dt;
  if(collide(ranger.pos,1.8))ranger.speed*=.7;
  ranger.g.rotation.y=ranger.heading;
  if(stars>0&&spotted&&!P.roll&&!P.flying&&!P.sky&&!P.ride&&f.y<2.5&&!caughtLock&&!jailed()&&!FC.isUp(P.vehicle)&&!(P.vehicle&&P.vehicle.turbo)&&d2(ranger.pos,f)<(P.vehicle?P.vehicle.r+3:3.5)){
    sfx.ranger();
    if(!P.vehicle){caught(null);return;}
    caughtLock=true;   // one stop, one chat: a foot Ranger in reach on the same frame used to queue a second one (REVIEW 97)
    modal('Ranger chat',P.vehicle.kind==='car'?'A Ranger truck boxes you in. "Nice car, Phoenix. Now, about that speed. There are people walking everywhere out here." You park it and walk over for a long talk.':'A Ranger in khaki pulls alongside, calm as anything. "Hey Phoenix. Art cars roll at 5 mph out here, there are people walking everywhere in the dark. Let’s take a breather and hand the wheel back."','Fair enough',()=>{caughtLock=false;state.stats.rangers++;if(state.job&&state.job.id==='shuttle')endJob(false,'The Ranger hands the art car back to its crew. Shuttle run over.',0);if(P.vehicle)exitVehicle();state.wanted=0;RG.seenT=0;const sp=RG.outpostSpot;if(sp&&!P.vehicle){P.pos.set(sp.x,0,sp.z);}rangerStrike();});
  }
}
let artN=0,cinT=0,cinPos=null;
function updateArtCars(dt0){
  const f=focusPos()||spawnPt;let turn=artN++;
  for(const v of artCars){
    // cars more than 160 m away drive every second frame, with the time of both; crews more than 50 m away move every second frame, more than 100 m every third
    const dc=d2(v.pos,f),odd=turn++&1;let dt=dt0;if(dc>160&&!v.driven){if(odd){v._dt=(v._dt||0)+dt0;continue;}}if(v._dt){dt=Math.min(.1,dt+v._dt);v._dt=0;}const near=dc<160;v.g.visible=dc<VIEW*2.6||v.driven;
    if(v.lod){let fr=dc>160&&!v.driven;const L=v.lod;
      // coming back, the simple model stays up until the graphics card has the full one; a minute after it left, the card may let the full one go
      if(fr){if((L.away=(L.away||0)+dt)>60&&!L.rest){L.rest=true;BT.rest(L.near);}}else{L.away=0;L.rest=false;if(L.far.visible&&dc>60&&!v.driven&&!BT.fetch(L.near))fr=true;}
      if(v.lod.far.visible!==fr){v.lod.far.visible=fr;v.lod.near.visible=!fr;}}
    if(v.lod)v.lod.sh.userData.want=dc<90||!!v.driven; // only nearby art cars cast shadows, from the simple model
    else{const sh=dc<75||!!v.driven;if(v._sh!==sh){v._sh=sh;v.g.traverse(o=>{if(o.isMesh)o.castShadow=sh;});}}
    const w=v.g._w,away=dc>30&&w&&!w.keep&&w.r>=0&&!w.on; // the car is not in the picture: its crew holds still until it is
    for(const c of v.crew){c.g.visible=dc<190;if(near){if(away||dc>50&&(dc>100?(turn+artN)%3:odd))c._dt=(c._dt||0)+dt;else{animPerson(c,night>.35||v.party?'dance':'idle',dt+(c._dt||0),0);c._dt=0;c.model._pose=true;}}}
    if(near){const t=performance.now()*.001;for(const a of v.anims){if(a.k==='spin')a.o.rotation.y+=dt*1.6;else if(a.k==='wag')a.o.rotation.y=Math.sin(t*3+v.pos.x)*.4;else if(a.k==='shell')a.o.rotation.x=Math.sin(t*1.2)*.08;else if(a.k==='wiggle'){a.o.rotation.x=a.bx+Math.sin(t*2.2+a.ph)*.18;a.o.rotation.z=a.bz+Math.cos(t*1.7+a.ph)*.18;}}}
    if(v.lasers)updateLasers(v.lasers,performance.now()*.001,near&&(night>.45||v.forceLasers>0)&&state.dust<.5);
    if(v.modUpdate&&near)v.modUpdate(dt,performance.now()*.001,{night,speed:Math.abs(v.speed)});
    if(!v.driven&&night>.5&&near){v.nextPoof-=dt;if(v.nextPoof<=0){v.nextPoof=R(5,14);poof(v);}}
    if(!v.driven&&LK.artCar(v,dt))continue; // Full Throttle cruises the lake and the deep playa round it (lake.js)
    if(v.driven)continue;
    if(v.parked){v.speed=0;continue;} // DJ Stadenco's bus waits at its spot until the first mission is done (stadenco.js)
    if(v.wait>0){v.wait-=dt;v.speed*=Math.pow(.3,dt);}
    else if(v.avoid>0){v.avoid-=dt;v.heading=lerpAngle(v.heading,v.avoidH,Math.min(1,dt*2));v.speed=lerp(v.speed,3,dt);
      // then hold a fresh target that leads away from whatever stopped it
      if(v.avoid<=0){const a=v.avoidH+(Math.random()-.5),d=40+Math.random()*40;const t=stadFree(new THREE.Vector3(v.pos.x+Math.sin(a)*d,0,v.pos.z+Math.cos(a)*d),12);const tr=Math.hypot(t.x,t.z);if(tr>FENCE_IN-60)t.multiplyScalar((FENCE_IN-60)/tr);v.target=t;}}
    else{
      if(!v.target||d2(v.pos,v.target)<12||inStadium(v.target,12)){const r=rnd();v.target=r<.55?stadFree(clockPos(R(0,12),R(50,250))):r<.8?clockPos(R(10.3,13.7),R(260,520)):stadFree(clockPos(R(2,10),R(246,252)));}
      let want=Math.atan2(v.target.x-v.pos.x,v.target.z-v.pos.z);if(inStadium(v.pos,14)){want=Math.atan2(v.pos.x-STADIUM.pos.x,v.pos.z-STADIUM.pos.z);if(inStadium(v.target,12))v.target=null;}v.heading=lerpAngle(v.heading,want,Math.min(1,dt*(inStadium(v.pos,14)?1.2:.5)));v.speed=lerp(v.speed,v.cruise||4.5,dt);
    }
    v.pos.x+=Math.sin(v.heading)*v.speed*dt;v.pos.z+=Math.cos(v.heading)*v.speed*dt;
    // a bump turns the car away along the thing it hit (it used to re-roll its target every frame and stay wedged: REVIEW 9)
    const qx=v.pos.x,qz=v.pos.z;
    if(vehCollide(v)&&!(v.avoid>0)){const nx=v.pos.x-qx,nz=v.pos.z-qz;artAvoid(v,nx||nz?Math.atan2(nx,nz):v.heading+Math.PI);}
    // stuck detector: under 1 m in 3 s means back out and go somewhere else
    v.stkT=(v.stkT||0)+dt;if(v.stkT>=3){if(!(v.wait>0)&&v.stkX!==undefined&&Math.hypot(v.pos.x-v.stkX,v.pos.z-v.stkZ)<1)artAvoid(v,v.heading+Math.PI,2.5);v.stkT=0;v.stkX=v.pos.x;v.stkZ=v.pos.z;}
    v.g.rotation.y=v.heading;
  }
  artSeparate(dt0);
}
function artAvoid(v,nA,t){const a1=nA+Math.PI/2,a2=nA-Math.PI/2;const tA=Math.abs(wrapA(a1-v.heading))<Math.abs(wrapA(a2-v.heading))?a1:a2;v.avoidH=lerpAngle(tA,nA,.35);v.avoid=t||1.2+Math.random()*.8;v.target=null;}
// vehicles as solid circles. An art car (and DJ Stadenco's bus) is a row of circles along its real footprint, measured once
// from its model, so its nose and tail bump into things too; a bike or a flying car is one small circle.
function vehCircles(v,out){out.length=0;const fp=v.kind==='art'||v.length>12?artFoot(v):null;
  if(fp){const s=Math.sin(v.heading),c=Math.cos(v.heading),r=fp.hw,L=Math.max(0,fp.hl-r),n=L<.3?1:Math.ceil(L/(r*.9))+1;
    for(let k=0;k<n;k++){const u=n===1?0:-L+2*L*k/(n-1),lx=fp.cx,lz=fp.cz+u;out.push(v.pos.x+lx*c+lz*s,v.pos.z-lx*s+lz*c,r);}}
  else if(v.length>12){const r=WIDE_R,L=v.length/2-r,s=Math.sin(v.heading),c=Math.cos(v.heading);for(let k=0;k<4;k++){const u=-L+k*2*L/3;out.push(v.pos.x+s*u,v.pos.z+c*u,r);}}
  else out.push(v.pos.x,v.pos.z,v.kind==='bike'?.55:v.r*.7);return out;}
const WIDE_R=2.8,_vcA=[],_vcB=[],_vcC=[],_vp=new THREE.Vector3();
// the footprint (half width, half length, centre) in the car's own frame: solid parts under 4.5 m, no glow, beams or see-through bits
function artFoot(v){if(v.fp!==undefined)return v.fp;v.fp=null;
  try{const g=v.g,ry=g.rotation.y;g.rotation.y=0;g.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(g.matrixWorld).invert(),b=new THREE.Box3(),bb=new THREE.Box3(),m=new THREE.Matrix4();
    const src=v.lod&&v.lod.near?v.lod.near:g;
    src.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.geometry)return;const mt=Array.isArray(o.material)?o.material[0]:o.material;if(mt&&(mt.blending===THREE.AdditiveBlending||(mt.transparent&&mt.opacity<.6)))return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();m.multiplyMatrices(inv,o.matrixWorld);bb.copy(o.geometry.boundingBox).applyMatrix4(m);if(bb.min.y>4.5||bb.max.y<.05)return;
      if(bb.max.y<=4.5)b.union(bb);else{const P=o.geometry.attributes.position;for(let i=0;i<P.count;i++){_vp.fromBufferAttribute(P,i).applyMatrix4(m);if(_vp.y<4.5)b.expandByPoint(_vp);}}});   // a finished car is one big mesh: only what is low enough to bump into counts
    g.rotation.y=ry;g.updateMatrixWorld(true);
    if(!b.isEmpty()){const hw=clamp((b.max.x-b.min.x)/2,1,4.5),hl=clamp((b.max.z-b.min.z)/2,hw,14);v.fp={hw:hw*.92,hl:hl*.95,cx:(b.max.x+b.min.x)/2,cz:(b.max.z+b.min.z)/2};}}
  catch(e){console.warn('art car footprint',v.name,e);}
  return v.fp;}
// a vehicle against the world (walls, art, tents, the fence): every circle of it, so the whole car stays out, not just its middle
function vehCollide(v){vehCircles(v,_vcC);let ox=0,oz=0,hit=false;
  for(let q=0;q<_vcC.length;q+=3){_vp.set(_vcC[q]+ox,v.pos.y,_vcC[q+1]+oz);const x0=_vp.x,z0=_vp.z,h=collide(_vp,_vcC[q+2]);if(h){ox+=_vp.x-x0;oz+=_vp.z-z0;if(hit!=='fence')hit=h;}}
  v.pos.x+=ox;v.pos.z+=oz;return hit;}
function vehMass(v){if(v.parked)return 1e6;if(v.kind==='bike')return 1;if(v.length>12)return 16;if(v.kind!=='art')return 3;const fp=artFoot(v);return fp?clamp(fp.hw*fp.hl*.5,3,12):6;}
const vehOnGround=v=>!v.air&&!v.ghost&&v.pos.y-groundHeight(v.pos.x,v.pos.z)<1.2;
// bumper cars: whatever Phoenix drives bounces off every other vehicle (and knocks it about), instead of passing through
let bumpCd=0;
function bumpDriven(dt){bumpCd-=dt;const v=P.vehicle;if(!v||!vehOnGround(v)||FC.S.on&&v.air)return;
  vehCircles(v,_vcA);const mv=vehMass(v),hs=Math.sin(v.heading),hc=Math.cos(v.heading);
  for(let i=0;i<vehicles.length;i++){const o=vehicles[i];if(o===v||o.driven||!vehOnGround(o))continue;
    const dx0=v.pos.x-o.pos.x,dz0=v.pos.z-o.pos.z;if(dx0*dx0+dz0*dz0>900)continue;
    vehCircles(o,_vcB);let best=0,nx=0,nz=0,cx=0,cz=0;
    for(let a=0;a<_vcA.length;a+=3)for(let b=0;b<_vcB.length;b+=3){const dx=_vcA[a]-_vcB[b],dz=_vcA[a+1]-_vcB[b+1],rr=_vcA[a+2]+_vcB[b+2],dd=dx*dx+dz*dz;if(dd>=rr*rr)continue;
      const d=Math.sqrt(dd)||.001,pen=rr-d;if(pen>best){best=pen;nx=dx/d;nz=dz/d;cx=_vcB[b]+nx*_vcB[b+2];cz=_vcB[b+1]+nz*_vcB[b+2];}}
    if(best<=0)continue;
    // push apart by mass (a parked bus does not move), then trade momentum along the normal: n points from the other car to Phoenix's
    const mo=vehMass(o),wv=mo/(mv+mo),wo=mv/(mv+mo);v.pos.x+=nx*best*wv;v.pos.z+=nz*best*wv;o.pos.x-=nx*best*wo;o.pos.z-=nz*best*wo;
    const vvx=hs*v.speed+(v.kx||0),vvz=hc*v.speed+(v.kz||0),os=o.speed||0,ovx=Math.sin(o.heading)*os+(o.kx||0),ovz=Math.cos(o.heading)*os+(o.kz||0);
    const close=-((vvx-ovx)*nx+(vvz-ovz)*nz);if(close<=0)continue;
    const J=1.6*close/(1/mv+1/mo);   // restitution .6: a proper bounce
    const nvx=vvx+nx*J/mv,nvz=vvz+nz*J/mv;v.speed=nvx*hs+nvz*hc;{const lat=(nvx*hc-nvz*hs)*.6;v.kx=lat*hc;v.kz=-lat*hs;} // the sideways part becomes a slide
    if(mo<1e5){o.kx=(o.kx||0)-nx*J/mo;o.kz=(o.kz||0)-nz*J/mo;o.kspin=(o.kspin||0)+((nx*Math.cos(o.heading)-nz*Math.sin(o.heading))>0?1:-1)*Math.min(1.6,J/mo*.25);
      o.wob=Math.min(.12,(o.wob||0)+J/mo*.01);if(o.kind==='art'&&!o.parked){o.wait=Math.max(o.wait||0,1.5);o.speed=(o.speed||0)*.3;}}
    v.wob=Math.min(.1,(v.wob||0)+close*.006);
    if(v.kind==='bike'&&close>9&&!(v.crashed>0)){crashBike(v);}
    if(bumpCd<=0&&close>1.5){bumpCd=.35;close>7?sfx.crash():sfx.thud();W.shake=Math.max(W.shake,Math.min(1.2,close*.09));for(let k=0;k<5;k++)emitPuff(cx,cz,1.4,.5);
      if(close>4&&o.kind==='art')stuntText(close>9?'MEGA BUMP!':'BUMPER CARS!',o.name?'you bonked '+o.name:'bonk');}
  }
}
// knocks: the slide and spin after a bump or the Crude Awakening shockwave, fading fast; cars rock side to side a moment
function updateKnocks(dt){const a=Math.pow(.1,dt),w=Math.pow(.04,dt),t=performance.now()*.001;
  for(let i=0;i<vehicles.length;i++){const v=vehicles[i];if(!v.kx&&!v.kz&&!v.kspin&&!v.wob)continue;
    if(v.kx||v.kz){v.pos.x+=v.kx*dt;v.pos.z+=v.kz*dt;v.kx*=a;v.kz*=a;if(v.kx*v.kx+v.kz*v.kz<.02)v.kx=v.kz=0;if(v.kind==='art'||v.length>12)vehCollide(v);else collide(v.pos,.55);}
    if(v.kspin){v.heading+=v.kspin*dt;v.kspin*=a;if(Math.abs(v.kspin)<.02)v.kspin=0;if(!v.driven)v.g.rotation.y=v.heading;}
    if(v.wob&&v.kind!=='bike'){v.wob*=w;if(v.wob<.002)v.wob=0;v.g.rotation.z=Math.sin(t*13+i)*v.wob;}}
}
// the Crude Awakening shock front, between radius r0 and r1 this frame: shove what it passes, outward, harder the closer to the rig
function crudeShock(cx,cz,r0,r1){const str=d=>18*Math.pow(clamp(1-d/900,0,1),1.3);
  for(let i=0;i<vehicles.length;i++){const v=vehicles[i];if(!vehOnGround(v)||v.parked)continue;const dx=v.pos.x-cx,dz=v.pos.z-cz,d=Math.hypot(dx,dz);if(d<=r0||d>r1||d<1)continue;
    const s=str(d)*(v.kind==='bike'?1.2:v.kind==='art'?.6:.8);v.kx=(v.kx||0)+dx/d*s;v.kz=(v.kz||0)+dz/d*s;v.kspin=(v.kspin||0)+R(-1,1)*s*.06;v.wob=Math.min(.14,(v.wob||0)+s*.012);
    if(v.kind==='art'&&!v.driven)v.wait=Math.max(v.wait||0,2.5);}
  if(P.vehicle||P.sky||P.flying||P.ride||MOON.S.on||DJ.active()||B2B.active()||CIN.active()||P.hidden||P.struggle)return;   // pinned at the decks, in a seat or a potty: no shove saved up for later
  const dx=P.pos.x-cx,dz=P.pos.z-cz,d=Math.hypot(dx,dz);if(d<=r0||d>r1||d<1)return;const s=str(d);if(s<.5)return;
  P.kbx=(P.kbx||0)+dx/d*s;P.kbz=(P.kbz||0)+dz/d*s;if(P.onGround&&s>3){P.vy=Math.min(6.5,s*.4);P.onGround=false;P.sitting=P.dancing=false;}
}
// soft art car separation, so they never drive into (or park inside) each other; the driven car is left out, a parked one never moves
function artSeparate(dt){
  const k=Math.min(1,dt*6);
  for(let i=0;i<artCars.length;i++){const a=artCars[i];if(a.driven||a.ghost||a.pos.y>1)continue;
    for(let j=i+1;j<artCars.length;j++){const b=artCars[j];if(b.driven||b.ghost||b.pos.y>1)continue;if(a.parked&&b.parked)continue;
      const dx0=a.pos.x-b.pos.x,dz0=a.pos.z-b.pos.z;if(dx0*dx0+dz0*dz0>900)continue;
      // the parked one (if any) is the fixed shape, the other one moves
      const fix=a.parked?a:b,mov=a.parked?b:a;vehCircles(fix,_vcB);vehCircles(mov,_vcA);
      for(let p=0;p<_vcA.length;p+=3)for(let q=0;q<_vcB.length;q+=3){const dx=_vcA[p]-_vcB[q],dz=_vcA[p+1]-_vcB[q+1],rr=_vcA[p+2]+_vcB[q+2],dd=dx*dx+dz*dz;if(dd>=rr*rr)continue;
        const d=Math.sqrt(dd)||.001,o=(rr-d)*k,nx=dx/d,nz=dz/d;
        if(fix.parked){mov.pos.x+=nx*o;mov.pos.z+=nz*o;}else{mov.pos.x+=nx*o*.5;mov.pos.z+=nz*o*.5;fix.pos.x-=nx*o*.5;fix.pos.z-=nz*o*.5;if(!(fix.avoid>0)&&!fix.parked&&!(fix.wait>0))artAvoid(fix,Math.atan2(-nx,-nz));}
        if(!(mov.avoid>0)&&!(mov.wait>0))artAvoid(mov,Math.atan2(nx,nz));}}}
}
// Phoenix on foot can't walk through a parked or cruising car (bikes stay walk-through: REVIEW 23)
function vehPush(p,r){
  for(let i=0;i<vehicles.length;i++){const v=vehicles[i];if(v.driven||v.ghost||(v.kind!=='art'&&v.kind!=='car'))continue;
    const dx0=p.x-v.pos.x,dz0=p.z-v.pos.z;if(dx0*dx0+dz0*dz0>(v.r+12)*(v.r+12))continue;if(v.pos.y-groundHeight(v.pos.x,v.pos.z)>1.2)continue;
    vehCircles(v,_vcA);for(let q=0;q<_vcA.length;q+=3){const dx=p.x-_vcA[q],dz=p.z-_vcA[q+1],rr=r+_vcA[q+2],dd=dx*dx+dz*dz;if(dd>=rr*rr)continue;const d=Math.sqrt(dd)||.001;p.x=_vcA[q]+dx/d*rr;p.z=_vcA[q+1]+dz/d*rr;}}
}
function updateNPCs(dt){
  const f=focusPos();const t=performance.now()*.004;
  for(const n of npcs){
    const g=n.p.g;const d=d2(g.position,f);
    const vis=d<VIEW;g.visible=vis;if(!vis)continue;
    // far NPCs animate at a lower rate
    let adt=dt;if(d>90){n.skip+=dt;if(frameNo%4)continue;adt=n.skip;}n.skip=0;
    if(n.sprite&&n.wants)n.sprite.position.y=2.6+Math.sin(t+g.position.x)*.12;
    if(n.happy>0){n.happy-=adt;animPerson(n.p,'dance',adt,0);continue;}
    if(n.sitter){animPerson(n.p,night>.5&&artCars.some(v=>d2(v.pos,g.position)<25)?'dance':'sit',adt,0);continue;}
    if(d>140){animPerson(n.p,'idle',adt,0);continue;}
    if(night>.4&&(artCars.some(v=>d2(v.pos,g.position)<20)||soundCamps.some(c=>c.on&&!c.club&&d2(c.pos,g.position)<30))||DJ.active()&&d2(DJ.camp().pos,g.position)<30){animPerson(n.p,'dance',adt,0);continue;}
    if(n.wait>0){n.wait-=adt;animPerson(n.p,'idle',adt,0);
      if(n.wants&&d<12)g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(f.x-g.position.x,f.z-g.position.z),adt*3);
      continue;}
    const dx=n.target.x-g.position.x,dz=n.target.z-g.position.z,dist=Math.hypot(dx,dz);
    if(dist<.6){n.wait=R(2,9);n.target.copy(n.home).add(_v.set(R(-14,14),0,R(-14,14)));continue;}
    g.position.x+=dx/dist*n.speed*adt;g.position.z+=dz/dist*n.speed*adt;
    if(P.vehicle&&d<P.vehicle.r+1.5){const ax=g.position.x-f.x,az=g.position.z-f.z,al=Math.hypot(ax,az)||1;g.position.x=f.x+ax/al*(P.vehicle.r+1.5);g.position.z=f.z+az/al*(P.vehicle.r+1.5);}
    g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(dx,dz),Math.min(1,adt*6));
    animPerson(n.p,'walk',adt,n.speed);
  }
}
function updateCyclists(dt){
  updateCrumbs();
  const f=focusPos(),onFoot=!P.vehicle&&!P.ride&&!P.flying&&!P.sky;
  for(const c of cyclists){
    if(c.st==='parade'||c.st==='return'){updateParader(c,dt,f);continue;}
    if(c.st!=='ride'){updateLender(c,dt,f);continue;}
    // a rider near Phoenix on foot rings the bell and slows down, so there is time to ask for the bike (REVIEW item 55)
    const near=onFoot&&d2(c.g.position,f)<14;if(near&&!c.rang){c.rang=true;if(d2(c.g.position,f)<40)sfx.bell();}else if(!near&&d2(c.g.position,f)>22)c.rang=false;
    c.v2=lerp(c.v2||c.speed,near?2:c.speed,Math.min(1,dt*2));
    c.h+=c.dir*c.v2*dt/(c.r*TAU/12);if(c.h>9.95||c.h<2.05)c.dir*=-1;c.h=clamp(c.h,2.05,9.95);
    const p=clockPos(c.h,c.r);c.g.position.set(p.x,0,p.z);
    const t=c.h/12*TAU;c.g.rotation.y=Math.atan2(Math.cos(t)*c.dir,Math.sin(t)*c.dir);
    const d=d2(p,f);c.g.visible=d<200;if(d<120)animPerson(c.rider,'bike',dt,c.v2);
  }
}
// ---- the bell parade (REVIEW item 66): ring the bell on a bike and cyclists within 25 m fall in behind Phoenix ----
const crumbs=[];let paradeN=0,paradeOff=0;
function paradeJoin(){const f=focusPos();let k=cyclists.filter(c=>c.st==='parade').length,added=0;
  for(const c of cyclists){if(k>=6)break;if(c.st!=='ride'||d2(c.g.position,f)>25)continue;c.st='parade';c.slot=k++;c.pT=60;c.r0=c.r0||c.r;c.ringT=.3+added*.35;added++;}
  if(added){paradeN=k;if(!crumbs.length)crumbs.push(f.clone());floatText(added>1?`${added} cyclists join your parade!`:'A cyclist joins your parade!');}}
function paradeEnd(c,cheer){c.st='return';c.h=clamp(clockOf(c.g.position.x,c.g.position.z),2.05,9.95);if(cheer)c.ringT=.2+Math.random()*.6;}
function updateParader(c,dt,f){
  const g=c.g;g.visible=d2(g.position,f)<200;
  if(c.ringT>0&&(c.ringT-=dt)<=0&&d2(g.position,f)<40)sfx.bell();
  if(c.st==='return'){ // ride back to their own street, then carry on as before
    const p=clockPos(c.h,c.r0),dx=p.x-g.position.x,dz=p.z-g.position.z,d=Math.hypot(dx,dz);
    if(d<1){c.r=c.r0;c.st='ride';return;}
    g.position.x+=dx/d*Math.min(d,6*dt);g.position.z+=dz/d*Math.min(d,6*dt);g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*5));animPerson(c.rider,'bike',dt,5);return;}
  c.pT-=dt;const v=P.vehicle;
  if(c.pT<=0||!v||v.kind!=='bike'){paradeEnd(c,false);return;}
  if(v.turbo){paradeEnd(c,true);if(!paradeOff){paradeOff=1;floatText('The parade cheers as you take off!');}return;}
  paradeOff=0;
  const want=crumbs.length-1-(c.slot+1)*6,t=crumbs[Math.max(0,want)];if(!t)return;let tx=t.x,tz=t.z;
  if(want<0){const a=crumbs[1];let ux=a?t.x-a.x:-Math.sin(v.heading),uz=a?t.z-a.z:-Math.cos(v.heading);const ul=Math.hypot(ux,uz)||1,b=-want*.5,sd=(c.slot%2?1:-1)*1.1;ux/=ul;uz/=ul;tx+=ux*b-uz*sd;tz+=uz*b+ux*sd;}   // not enough trail yet (Phoenix stood still): line up behind him, staggered, never on one spot
  const dx=tx-g.position.x,dz=tz-g.position.z,d=Math.hypot(dx,dz);
  if(d>.2){const sp=Math.min(d*3,16);g.position.x+=dx/d*sp*dt;g.position.z+=dz/d*sp*dt;g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*6));}
  g.position.y=0;animPerson(c.rider,'bike',dt,Math.min(d*3,16));
}
function updateCrumbs(){if(!cyclists.some(c=>c.st==='parade')){crumbs.length=0;return;}const f=focusPos(),l=crumbs[crumbs.length-1];if(!l||d2(l,f)>.5){crumbs.push(new THREE.Vector3(f.x,0,f.z));if(crumbs.length>60)crumbs.shift();}}
// ---- borrowing a cyclist's bike (REVIEW item 55) ----
const LEND_LINES=['Take it! Bikes are for sharing.','She pulls to the left. Have fun!','Bring it back whenever. Playa provides.','Careful with the rocket button.'];
function nearCyclist(){if(P.vehicle||P.ride||P.flying||P.sky||P.struggle||jailed())return null;let best=null,bd=9;for(const c of cyclists){if(c.st!=='ride')continue;const d=d2(c.g.position,P.pos);if(d<bd){bd=d;best=c;}}return best;}
function borrowBike(c){
  c.st='lent';c.idle=0;c.wave=4;c.walkT=null;
  if(!c.v){c.v={kind:'bike',name:'bike',g:c.g,pos:c.g.position,heading:c.g.rotation.y,speed:0,max:14,boostMax:20,acc:10,turn:2.6,r:.6,seat:[0,.18,-.18],cyc:c};vehicles.push(c.v);}
  const v=c.v;v.lost=false;v.driven=false;v.heading=c.g.rotation.y;v.speed=0;v.pos.y=0;v.air=undefined;v.turbo=null;v.turboCd=0;
  // the rider hops off and stands beside the bike
  scene.attach(c.rider.g);const s=Math.cos(v.heading),cz=-Math.sin(v.heading);c.rider.g.position.set(v.pos.x+s*1.4,0,v.pos.z+cz*1.4);c.rider.g.rotation.set(0,Math.atan2(P.pos.x-c.rider.g.position.x,P.pos.z-c.rider.g.position.z),0);
  c.home=c.rider.g.position.clone();
  if(c.bubble){c.rider.g.remove(c.bubble);}c.bubble=makeBubble(LEND_LINES[Math.floor(Math.random()*LEND_LINES.length)]);c.bubble.position.y=2.7;c.rider.g.add(c.bubble);c.bubbleT=4;
  oneShot(c.rider,'Cheer',1.6);sfx.bell();
  enterVehicle(v);toast(`${c.name} hands over the bike. Space lights the rockets!`);
}
function updateLender(c,dt,f){
  const g=c.rider.g,v=c.v;
  if(c.bubbleT>0&&(c.bubbleT-=dt)<=0&&c.bubble){g.remove(c.bubble);c.bubble.material.map&&c.bubble.material.map.dispose();c.bubble.material.dispose();c.bubble=null;}
  const near=d2(g.position,f)<120;g.visible=d2(g.position,f)<200;
  if(c.wave>0){c.wave-=dt;if(near)animPerson(c.rider,'idle',dt,0);}
  else{ // stroll back and forth beside the street
    if(!c.walkT||d2(g.position,c.walkT)<.6){c.walkT=c.home.clone().add(_v.set(Math.random()*30-15,0,Math.random()*30-15));c.pause=1+Math.random()*3;}
    if(c.pause>0){c.pause-=dt;if(near)animPerson(c.rider,'idle',dt,0);}
    else{const dx=c.walkT.x-g.position.x,dz=c.walkT.z-g.position.z,dd=Math.hypot(dx,dz)||1;g.position.x+=dx/dd*1.3*dt;g.position.z+=dz/dd*1.3*dt;collide(g.position,.45);g.rotation.y=lerpAngle(g.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*6));if(near)animPerson(c.rider,'walk',dt,1.3);}
  }
  // the bike comes home once Phoenix has left it alone for 20 s and is out of sight
  if(!v)return;
  if(v.driven||v.turbo||v.ghost)c.idle=0;else c.idle+=dt;
  if(c.idle>20&&d2(P.pos,v.pos)>35&&d2(P.pos,g.position)>35){
    c.st='ride';c.idle=0;if(c.bubble){g.remove(c.bubble);c.bubble=null;}
    v.pos.set(g.position.x,0,g.position.z);v.speed=0;v.air=undefined;v.turbo=null;v.g.rotation.set(0,v.g.rotation.y,0);
    c.g.add(g);g.position.set(0,.18,-.18);g.rotation.set(0,0,0);
    c.h=clamp(clockOf(v.pos.x,v.pos.z),2.05,9.95);v.driven=true;v.lost=true; // while the owner rides it nobody else can take it
  }
}
function updatePickups(dt){
  const f=focusPos();const t=performance.now()*.002;
  for(const pk of pickups){
    if(!pk.active){pk.respawn-=dt;if(pk.respawn<=0)respot(pk);continue;}
    pk.g.rotation.y+=dt*1.5;pk.g.position.y=1.1+Math.sin(t+pk.g.position.x)*.15;
    if(f.y<4&&d2(pk.g.position,f)<(P.vehicle?P.vehicle.r+1:1.8)){
      pk.active=false;pk.g.visible=false;pk.respawn=pk.kind==='gift'?45:60;
      if(!P.vehicle)oneShot(player,'PickUp',.7);
      if(pk.kind==='gift'){const item=pick(GIFT_ITEMS);state.gifts.push(item);toast(`Found a gift to give away: ${item}.`);}
      sfx.pick();
    }
  }
}
let fwTimer=0;
// how much the burning Man or Temple colours the light where Phoenix is
const _fire=new THREE.Vector3(1,.4,0); // from Phoenix toward the strongest fire
function fireNear(){const f=focusPos();if(!f||!manFire)return 0;const k=(F,p)=>F?Math.min(1,F.intensity)*clamp(1.25-d2(p,f)/320,0,1):0;const a=k(manFire,MAN),b=k(templeFire,TEMPLE),p=a>b?MAN:TEMPLE,l=Math.hypot(p.x-f.x,p.z-f.z)||1;_fire.set((p.x-f.x)/l,clamp(34/l,.34,1.1),(p.z-f.z)/l);return Math.max(a,b);}
function updateBurns(dt){
  const t=state.time,f=focusPos();
  if(t>MB-.45&&t<MB+.05){fwTimer-=dt;if(fwTimer<=0){fwTimer=R(.12,.45);burst(R(-40,40),R(70,120),R(-40,40),pick([0xff4fa8,0x46f1ff,0xffd23f,0xb4ff39,0xffffff,0xff6b35]));}}
  crowd.visible=(t>MB-.8&&t<MB+2.5)||(t>TB-.4&&t<TB+1.5)||NB.party();
  if(crowd.visible){const gas=NB.party(),at=gas||atMan()?MAN:TEMPLE;if(crowd.position.distanceTo(at)>1)crowd.position.copy(at);const near=d2(at,f)<200;if(near){const c=camera.position,x=c.x-crowd.position.x,z=c.z-crowd.position.z;for(let i=0;i<crowdPeople.length;i++){const p=crowdPeople[i],g=p.g.position,n=LOOKS.OLD||(g.x-x)**2+(g.z-z)**2<3600?2:4;if((i+frameNo)%n)continue;animPerson(p,gas||atMan()?'dance':'idle',dt*n,0);}}}   // past 60 m four pictures a step are enough
  manFire.intensity=t<MB?0:t<MB+.4?(t-MB)/.4:t<MB+2?lerp(1,.35,(t-MB-.4)/1.6):t<MB+5?lerp(.35,.12,(t-MB-2)/3):Math.max(0,lerp(.12,0,(t-MB-5)/4)); // embers until morning, then nothing
  manFire.intensity=Math.max(manFire.intensity,NB.fire()); // Phoenix's gas-can burn (nightburn.js)
  if(t>=MB&&!state.manBurnt){state.manBurnt=true;toast('The Man is burning.');}
  if(t>=MB&&t<MB+.4&&d2(f,MAN)<170)state.sawMan=true;
  if(t>=MB){const k=clamp((t-MB)/.45,0,1);manWood.color.setHex(WOOD).lerp(tmpC.setHex(0x1a120c),k);manNeon.emissiveIntensity*=1-k;const c=clamp((t-MB-.3)/.18,0,1);const fig=man.userData.fig;if(LOOKS.OLD){fig.rotation.x=c*1.35;fig.position.y=10-c*8;fig.position.z=c*6;}else{const e=c*c;fig.rotation.order='YXZ';fig.rotation.y=e*Math.PI*.75;const s=clamp((t-MB-.48)/.07,0,1),q=s*s*(3-2*s);fig.rotation.x=e*1.79-q*.219;fig.position.set(e*7.4+q*5.33,10-e*.8-q*7.3,-e*7.4-q*5.33);manLies(s>=1);}}   // he topples over the 1:30 corner of the deck, between two ramps, where nothing stands, until his head hits the playa, then slides off and lies flat, clear of the deck
  manFire.update(dt);
  if(manSmoke){manSmoke.intensity=manFire.intensity;manSmoke.update(dt);}
  // the moment the Man falls: a ring of fireworks and the crowd roars
  if(t>=MB+.42&&t<MB+.6&&!state.manFell){state.manFell=true;for(let k=0;k<8;k++)setTimeout(()=>burst(R(-50,50),R(60,110),R(-50,50),pick([0xff4fa8,0x46f1ff,0xffd23f,0xffffff,0xff6b35])),k*180);
    for(let i=0;i<crowdN;i++)if(cX[i]*cX[i]+cZ[i]*cZ[i]<200*200)crowdCheer(i,6);if(d2(focusPos(),MAN)<250){toast('The Man falls! Seventy thousand people roar.');if(sfx.boom)sfx.boom();}}
  // the heat pushes walkers back; high above the fire nothing pushes, and lower down wings are only pushed sideways
  if(manFire.intensity>.25){const fp=focusPos();const dd=Math.hypot(fp.x,fp.z);if(dd<22&&!(P.vehicle&&P.vehicle.kind==='art')&&!(fp.y>25)){const k=22/Math.max(dd,.1);fp.x*=k;fp.z*=k;if(fp.y>0&&!P.flying&&!P.sky&&!FC.isUp(P.vehicle)&&!(P.vehicle&&P.vehicle.turbo)){fp.y=groundHeight(fp.x,fp.z);}if(!state.hotWarn||performance.now()-state.hotWarn>5000){state.hotWarn=performance.now();toast('Too hot! The heat pushes you back from the fire.');}}}
  templeFire.intensity=t<TB?0:t<TB+.3?(t-TB)/.3:t<TB+1.6?1:t<TB+3.6?lerp(1,.1,(t-TB-1.6)/2):Math.max(0,lerp(.1,0,(t-TB-3.6)/4));
  if(t>=TB&&!state.templeBurnt){state.templeBurnt=true;toast('The Temple is burning. The crowd is silent.');}
  if(t>=TB&&t<TB+.4&&d2(f,TEMPLE)<160)state.sawTemple=true;
  if(t>=TB){const k=clamp((t-TB)/.6,0,1);templeWood.color.setHex(0xd8b37a).lerp(tmpC.setHex(0x1a120c),k);const c=clamp((t-TB-.9)/.3,0,1);temple.scale.y=1-c*.85;if(templeNeon)templeNeon.emissiveIntensity*=1-k;}
  templeFire.update(dt);
  if(templeSmoke){templeSmoke.intensity=templeFire.intensity*.8;templeSmoke.update(dt);}
}
// rain streaks in a box around the camera (Math.random, so the seeded world generation is untouched)
const RAIN_N=1400;let rainMesh=null,rainPos=null,rainRoof=null;
function updateRain(dt){
  // under a roof it neither rains nor blows. It thins out over the third of a second in which the camera follows Phoenix through the door
  if(FIRE){const q=clamp((TENTS.light-.15)/.6,0,1),o=1-q*q*(3-2*q);
    const T=TENTS.cur;if(T)rainRoof=T.front?T:null;else if(TENTS.light<.02)rainRoof=null;const r=rainRoof;if(r)VFX.roof(r.x,r.z,r.c,r.s,r.front[0],r.front[1]);else VFX.roof(); // clubs and shops: dry inside, and it still rains beyond the door
    VFX.weather({rain:clamp(state.rain,0,1)*(r?1:o),sand:clamp(state.dust*1.2-.1,0,1)*o});SKYW.billows(dt,state.dust*o,camera.position);return;}
  if(!rainMesh){if(state.rain<.02)return;rainPos=new Float32Array(RAIN_N*6);for(let i=0;i<RAIN_N;i++){const x=Math.random()*70-35,y=Math.random()*40,z=Math.random()*70-35;rainPos.set([x,y,z,x-.25,y-1.8,z-.08],i*6);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(rainPos,3));rainMesh=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xbfd8ff,transparent:true,opacity:0,depthWrite:false}));rainMesh.frustumCulled=false;scene.add(rainMesh);}
  rainMesh.visible=state.rain>.02;if(!rainMesh.visible)return;rainMesh.material.opacity=.7*state.rain;
  const f=camera.position;for(let i=0;i<RAIN_N;i++){const o=i*6;let dy=-34*dt,dx=-4.5*dt;rainPos[o]+=dx;rainPos[o+3]+=dx;rainPos[o+1]+=dy;rainPos[o+4]+=dy;
    if(rainPos[o+4]<-12){const x=Math.random()*70-35,y=28+Math.random()*12,z=Math.random()*70-35;rainPos[o]=x;rainPos[o+1]=y;rainPos[o+2]=z;rainPos[o+3]=x-.25;rainPos[o+4]=y-1.8;rainPos[o+5]=z-.08;}
    if(rainPos[o]<-35){rainPos[o]+=70;rainPos[o+3]+=70;}}
  rainMesh.position.set(f.x,f.y-14,f.z);rainMesh.geometry.attributes.position.needsUpdate=true;
}
function updateDust(dt){
  if(FIRE||state.dust<.02){dustPts.visible=false;return;}
  dustPts.visible=true;const f=camera.position;
  for(let i=0;i<DUSTN;i++){let x=dustPos[i*3]+dt*(18+(i%7)),y=dustPos[i*3+1]+Math.sin(i+performance.now()*.001)*dt,z=dustPos[i*3+2]+dt*6;
    if(x>45)x-=90;if(z>45)z-=90;dustPos[i*3]=x;dustPos[i*3+1]=y;dustPos[i*3+2]=z;}
  dustPts.position.set(f.x,f.y,f.z);dustGeo.attributes.position.needsUpdate=true;
}

// ================= camera =================
// Outside a tent: a camera that would sit under a dome, hexayurt, cone or someone else's tent roof is lifted above it,
// and one that would sit in a shade tarp moves to the player's side of it.
function roofClamp(x,z,y,eye){
  {const g=BC.ground(x,z);if(g&&y<g+.7)y=g+.7;}
  if(y>16)return y;
  for(const r of gridAt(ROOFS,x,z)){const h=roofHeight(r,x,z);if(h<0)continue;
    if(r.t==='rect'){if(Math.abs(y-h)<.4||!LOOKS.OLD&&eye<h&&y>h-.4&&y<h+3)y=eye<h?h-.4:h+.4;}   // under a tarp with Phoenix: stay under it
    else if(y<h+.4)y=h+.4;}
  if(TENTS.list.length){const T=tentAt(x,z,-.3);if(T){const q=tentLocal(T,x,z);const h=T.shop?T.peak:T.roofAt(q.x,q.z);if(y<h+.4)y=h+.4;}}
  {const C=CLUBS.at(x,z,-.4);if(C)y=Math.max(y,C.wallH+.9);}
  y=MN.camClamp(x,z,y,eye);
  return y;
}
function updateCamera(dt,cinematic){
  if(!cinematic&&CIN.active()){CIN.camera(camera,dt);return;}
  if(!cinematic&&B2B.active()){B2B.camera(camera,dt);return;}
  if(cinematic){const a=performance.now()*.00004+2.25;camera.position.set(Math.sin(a)*150,28,Math.cos(a)*150+20);camera.lookAt(0,20,-30);camera.fov=55;camera.updateProjectionMatrix();return;}
  if(LOOK.on){if(!lookOk()||mouse.l||mouse.r||down('KeyZ','KeyB','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight')||Math.abs(touch.jx)+Math.abs(touch.jy)>.2)LOOK.on=false;else{lookCamera(dt);return;}}
  const f=focusPos();const v=P.vehicle;
  const dist=P.ride?(P.ride.drop?24:P.ride.big?Math.max(camDist,P.ride.dist):26):P.sky?Math.max(camDist,9):P.flying?Math.max(camDist,8):v?(v.kind==='art'?Math.max(camDist,v.turbo&&v.turbo.ph!=='charge'?(v.camMin||16)+8:v.camMin||16):Math.max(camDist,v.kind==='bike'&&v.turbo&&v.turbo.ph!=='charge'?11:6.5)):DJ.active()?Math.max(camDist,11):armed()?armDist:camDist;
  if(P.ride&&!P.ride.drop&&performance.now()-lastLook>1400)camYaw=lerpAngle(camYaw,P.ride.heading+Math.PI,dt*1.5);
  // turbo flight: tilt the view down so the height reads; ease back to the old pitch after landing
  if(v&&(v.kind==='art'||v.kind==='bike')){if(v.turbo&&v.turbo.ph!=='charge'){if(v.camBack==null)v.camBack=camPitch;if(performance.now()-lastLook>1400)camPitch=lerp(camPitch,v.kind==='bike'?.42:.5,Math.min(1,dt*1.2));}else if(v.camBack!=null){if(performance.now()-lastLook<=1400)v.camBack=null;else{camPitch=lerp(camPitch,v.camBack,Math.min(1,dt*1.5));if(Math.abs(camPitch-v.camBack)<.01)v.camBack=null;}}}
  const arm=armed();if(!arm&&camPitch<.02&&lastLook<=performance.now())camPitch=Math.min(.02,camPitch+(.03-camPitch)*Math.min(1,dt*8));
  const sh=arm?(W.aiming?.7:clamp(1+armDist*.08,1.1,1.5)):0;const shx=Math.cos(camYaw)*sh,shz=-Math.sin(camYaw)*sh;
  const ty=(v?(v.kind==='art'?v.deck+2.5:2):1.6)+(v&&v.kind==='art'?(v.pos.y||0):f.y)+(arm?.35:0);
  // pull the camera in when a tent, dome or car is between it and the player
  let dd=arm?(W.aiming?Math.min(2.8,dist):dist):dist;const ux=Math.sin(camYaw)*Math.cos(camPitch),uz=Math.cos(camYaw)*Math.cos(camPitch),uy=Math.sin(camPitch);
  if((!v||v.kind==='bike')&&f.y<4&&!P.ride&&!DJ.active()&&!(TENTS.cur&&TENTS.cur.shop)){for(let t=1.2;t<dist;t+=.5){const x=f.x+ux*t,z=f.z+uz*t,y=ty+uy*t;if(y>3.3)break;let hit=false;for(const o of obstaclesNear(x,z)){if(o.ramp)continue;if(Math.abs(x-o.x)>o.r+.3||Math.abs(z-o.z)>o.r+.3)continue;if((x-o.x)**2+(z-o.z)**2<(o.r+.3)**2){hit=true;break;}}if(hit){dd=Math.max(2.8,t-.6);break;}}}
  // aiming up: slide the camera in toward Phoenix instead of into the ground, so the view can keep tilting up
  if(arm&&uy<0)dd=Math.min(dd,(ty-f.y-.6)/-uy);
  // inside a tent: keep the camera within the walls and under the roof (no lift, so it never pokes through the canvas)
  const inT=(!v||v.kind==='bike'&&TENTS.cur&&TENTS.cur.club)&&f.y<3&&TENTS.cur;
  if(inT){const T=inT;let best=.5;for(let t=.5;t<=dd+1e-6;t+=.2){const x=f.x+ux*t+shx,z=f.z+uz*t+shz,y=ty+uy*t;const q=tentLocal(T,x,z);if(T.cam?!T.cam(q.x,q.z,.35):!T.inside(q.x,q.z,.35)||y>T.roofAt(q.x,q.z)-.25)break;if(y<.35)break;best=t;}dd=best;}
  const cx=f.x+ux*dd+shx,cz=f.z+uz*dd+shz;let cy=Math.max(.6,ty+uy*dd+(arm||inT?0:(dist-dd)*.35));
  if(inT){const q=tentLocal(inT,cx,cz);const rf=inT.roofAt(q.x,q.z);cy=Math.min(Math.max(cy,inT.club?1.2:Math.min(rf-.3,2.7)),rf-.25);} // ride high under the roof, looking down over the shoulder
  else if(!P.ride&&!P.sky)cy=roofClamp(cx,cz,cy,ty);
  cy=Math.max(cy,LK.camFloor(cx,cz)); // never under the lake's swells
  camera.position.lerp(_v.set(cx,cy,cz),P.ride&&P.ride.drop?1:Math.min(1,dt*(arm?18:inT?16:9)));
  // skydiving: aim the camera below Phoenix so the ground and the landing spot fill the view, not the horizon
  const lookDrop=P.sky?clamp((f.y-groundHeight(f.x,f.z)-8)/40,0,1)*5.5:0;
  _v.set(f.x+shx,ty-lookDrop-(inT&&!inT.club?.55:0),f.z+shz);
  // aiming up, look along the aim itself: this close, a camera pushed by a roof or lagging behind a run would throw the crosshair off
  if(arm&&uy<0){const k=Math.min(1,-camPitch/.3),c=camera.position;_v.set(lerp(_v.x,c.x-ux*dd,k),lerp(_v.y,c.y-uy*dd,k),lerp(_v.z,c.z-uz*dd,k));}
  // looking through the scope: the camera sits just in front of Phoenix's eye and looks straight down the aim
  if(SC.k>0){const k=SC.k*SC.k*(3-2*SC.k);_eye.set(f.x-ux*.8+Math.cos(camYaw)*.25,f.y+1.8-uy*.3,f.z-uz*.8-Math.sin(camYaw)*.25);camera.position.lerp(_eye,k>.98?1:k);_eye.set(camera.position.x-ux*dd,camera.position.y-uy*dd,camera.position.z-uz*dd);_v.lerp(_eye,k);}
  camera.lookAt(_v);camAimQ.copy(camera.quaternion);
  // shake: a fine tremble that fades, plus an upward punch per shot (looks only; aim uses camAimQ). A trembling picture flickers wherever
  // something bright has an edge, so the tremble stays under a third of a degree and what is stronger becomes a slow sway (SAFE)
  if(W.shake>0||W.punch>1e-4||W.sway>1e-3){W.shT+=dt;const s=LOOKS.SAFE.amount(W.shake),f=Math.min(s,.4),a=f*.012,t=W.shT,w=TAU*LOOKS.SAFE.hz(1.1);W.sway+=(s-f-W.sway)*(1-Math.exp(-dt*6));const b=W.sway*.011;
    camera.rotateX(W.punch+a*(Math.sin(t*41)*.6+Math.sin(t*67+1.3)*.4)+b*Math.sin(t*w));camera.rotateY(a*(Math.sin(t*37+2.1)*.6+Math.sin(t*59+.4)*.4)+b*Math.sin(t*w*.77+2.1));}
  const spd=P.sky?P.sky.vel.length()*.5:P.flying?P.fv.length()*.6:v?Math.abs(v.speed):Math.hypot(P.vel.x,P.vel.z);
  // aim zoom (and the wider view inside a tent) eases in fast, about 0.15 s; the running FOV kick stays slow and soft
  W.zf+=((scoped()?(SC.k>.5?W.zoom:.8):W.aiming?W.zoom:inT?70/60:1)-W.zf)*Math.min(1,dt*(SC.k>.5?22:12));W.sf+=(clamp(spd/26,0,1)*12-W.sf)*Math.min(1,dt*3);
  const fov=60*W.zf+W.sf;if(Math.abs(camera.fov-fov)>.01){camera.fov=lerp(camera.fov,fov,Math.min(1,dt*20));camera.updateProjectionMatrix();}
}

// ================= HUD =================
const badgeSvg='<svg viewBox="0 0 20 22"><path d="M10 1.5 L18 4.5 V11 C18 16 14 19.5 10 20.5 C6 19.5 2 16 2 11 V4.5 Z"/></svg>';
const starSvg='<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2 6.1 20.5l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
$('#badges').innerHTML=[0,1,2,3,4].map(()=>`<span>${starSvg}</span>`).join('');
const heartSvg='<svg viewBox="0 0 24 22"><path d="M12 20.5C6.2 15.9 2 12.4 2 7.6 2 4.6 4.4 2.3 7.2 2.3c1.9 0 3.6 1 4.8 2.7 1.2-1.7 2.9-2.7 4.8-2.7 2.8 0 5.2 2.3 5.2 5.3 0 4.8-4.2 8.3-10 12.9z"/></svg>';
$('#hearts').innerHTML=[0,1,2].map(()=>`<span>${heartSvg}</span>`).join('');
function fmtTime(t){const day=DAYS[Math.floor(t/24)%7];let h=Math.floor(t%24);const m=Math.floor((t%1)*60);const ap=h>=12?'PM':'AM';h=h%12||12;return`${day} ${h}:${String(m).padStart(2,'0')} ${ap}`;}
// bottom bar: the always-on key list for the moment (on foot, armed, sitting, dancing, in the pen, on a ride)
const keyList=items=>items.filter(Boolean).map(([k,l])=>k.split(' ').map(x=>`<kbd>${x}</kbd>`).join('')+l).join('<i class="psep"></i>');
function footKeys(){
  if(LOOK.on)return keyList([['Mouse','Look around Phoenix'],['Scroll','Zoom'],['F','Back to normal']]);
  if(scoped())return keyList([[mouse.r?'Mouse-L Z':'Z','Fire'],['C Scroll','Zoom the scope'],['R','Reload']]);
  const arm=armed()&&!P.sitting&&!P.dancing,pen=jailed(),guns=state.weapons&&state.weapons.length;
  return keyList([
    ...(arm&&W.def.scope?[['Hold-click','Scope'],['Z','Fire']]:[arm&&['Mouse-L Z','Fire'],arm&&['Mouse-R','Aim']]),arm&&['R','Reload'],
    ['W A S D','Move'],['Shift','Run'],['Space','Jump'],[arm?'B':'Z','Roll'],
    !pen&&['V','Fly'],
    P.sitting?['C','Stand up']:!arm&&['C','Sit'],
    P.dancing?['G','Stop dancing']:!arm&&['G','Dance'],
    guns&&(arm?['Q','Put gun away']:['Q','Blasters']),arm&&guns>1&&['1–0','Switch'],
    state.meltPower&&['X','Stretch time'],
    ['Scroll','Zoom'],['F','Look at me'],
    ['Tab','Phone'],['M','Map']]);
}
function rideKeys(kind){
  return keyList(kind==='art'?(P.vehicle&&P.vehicle.turbo&&P.vehicle.turbo.ph!=='charge'?[['A D','Steer'],['W','Faster'],['S','Slower'],['F','Flame cannons'],['H','Horn'],['M','Map']]:[['W S','Drive'],['A D','Steer'],['Shift','Floor it'],['Space','Turbo'],['F','Flame cannons'],['H','Horn'],['Q','Radio'],['M','Map']])
    :kind==='bike'?(P.vehicle&&P.vehicle.turbo&&P.vehicle.turbo.ph!=='charge'?[['A D','Steer'],['W','Faster'],['S','Slower'],['Space','Trick'],['H','Bell']]:[['W','Pedal'],['A D','Steer'],['Shift','Pedal hard'],['Space',state.job&&state.job.id==='race'?'Hop':P.vehicle&&P.vehicle.turboCd>0?`Hop · rockets in ${Math.ceil(P.vehicle.turboCd)} s`:'Turbo'],['H','Bell'],['M','Map']])
    :[['W S','Drive'],['A D','Steer'],['Shift','Boost'],['H','Horn'],['M','Map']]);
}
function updateHUD(){
  $('#clock').textContent=fmtTime(state.time);
  const f=focusPos();$('#where').textContent=address(f.x,f.z);
  const q=QUESTS[state.quest];
  $('#qstep').textContent=state.quest<MAIN_QUESTS?`Objective ${state.quest+1} of ${MAIN_QUESTS}`:'Free roam';
  $('#qtitle').textContent=q.title;$('#qtext').textContent=q.text();
  {const t=q.target(),d=t?d2(t,f):0,el=$('#qway');el.hidden=!t||d<12||!!(q.way&&!q.way());if(!el.hidden)el.textContent=`Follow the blue light · ${d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1)+' km'}`;}
  const stars=Math.floor(state.wanted||0);
  [...$('#badges').children].forEach((el,i)=>el.classList.toggle('on',i<stars));
  [...$('#hearts').children].forEach((el,i)=>el.classList.toggle('on',i<P.hearts));$('#hearts').classList.toggle('low',P.hearts===1);
  $('#waterfill').style.width=P.water/WATER.max*100+'%';$('#water').classList.toggle('low',P.water<=WATER.low);$('#waterlabel').textContent=P.water<=0?'Thirsty':'Water';
  $('#badges').classList.toggle('flash',stars>0&&RG.seenT>1.5);$('#wantedbox').classList.toggle('hot',stars>0);
  $('#wantedlabel').textContent=stars===0?(RG.disguise>0?'Rangers · disguised':'Rangers · not looking'):RG.seenT<1.5?'Rangers · they see you!':P.hidden?'Rangers · searching (you’re hidden)':'Rangers · searching';
  $('#pocket').textContent=`Gifts in pocket: ${state.gifts.length} · Given: ${state.given}`;
  $('#vibes').textContent=`Good vibes ${state.karma}`;EC.hud();
  const dt2=dreamText();$('#dream').hidden=!dt2;if(dt2)$('#dtext').textContent=dt2;
  const sd=$('#side');sd.hidden=!state.job;if(state.job){$('#stitle').textContent=JOB_INFO[state.job.id].title;$('#stext').textContent=jobText(state.job);}
  let msg='',base='';
  if(P.ride&&P.ride.drop&&drop.active&&drop.active.takeoff){msg='Taking off… full throttle down the runway';}
  else if(P.ride&&P.ride.drop&&state.quest===0&&drop.active){const D=drop.active;const dd=Math.hypot(STADIUM.pos.x-D.pos.x,STADIUM.pos.z-D.pos.z);const ahead=(STADIUM.pos.x-D.pos.x)*D.dir.x+(STADIUM.pos.z-D.pos.z)*D.dir.z>0;msg=dd<130?`<kbd>Space</kbd>JUMP NOW, you're over the Stone Stadium!`:`Stone Stadium ${Math.round(dd)} m ${ahead?'ahead':'behind you'} · <kbd>A</kbd><kbd>D</kbd>/<kbd>Mouse</kbd>Steer <kbd>W</kbd>Faster <kbd>Space</kbd>Jump`;}
  else if(P.ride&&P.ride.drop){msg=touch.on?`Stick: turn &amp; speed · drag to steer · Jump when ready`:`<kbd>A</kbd><kbd>D</kbd>/<kbd>Mouse</kbd>Steer <kbd>Mouse ↑</kbd>Dive <kbd>↓</kbd>Climb <kbd>W</kbd>Faster <kbd>S</kbd>Slower <kbd>Shift</kbd>Boost <kbd>Space</kbd>Jump`;}
  else if(P.ride&&P.ride.big)msg=BC.ridePrompt();
  else if(P.ride)msg=P.ride.pos.y>220?'<kbd>Space</kbd>Jump!':'Climbing to jump altitude…';
  else if(P.sky)msg=P.sky.canopy?'<kbd>W</kbd>Glide where you look · <kbd>A</kbd><kbd>D</kbd>Turn · <kbd>S</kbd>Float':P.sky.vel.y>0?'Rocketing up…':'<kbd>W</kbd>Dive where you look · <kbd>Space</kbd>Open glider · <kbd>V</kbd>Spread your wings';
  else if(P.flying&&!P.struggle)msg='<kbd>Space</kbd>Rise · <kbd>C</kbd>Dive · <kbd>Shift</kbd>Blaze · <kbd>V</kbd>Glide down';
  else if(P.hidden)msg='Hiding… <kbd>E</kbd>Step out';
  else if(DJ.active()||B2B.active())msg='';
  else if(CIN.active())msg='';
  else if(P.struggle)msg=touch.on?'Tap <kbd>Jump</kbd> as fast as you can!':'<kbd>Space</kbd>Mash to break free!';
  else if(P.dead>0)msg='Phoenix is rising from the ashes…';
  else if(!P.onGround&&P.vy<-8&&P.fallTop-P.pos.y>3&&P.pos.y-groundHeight(P.pos.x,P.pos.z)>2)msg=touch.on?'Tap <kbd>Fly</kbd> to spread your wings!':'<kbd>V</kbd>Spread your wings!';
  else if(P.vehicle){msg=turboHigh(P.vehicle)?(P.vehicle.kind==='bike'?'<kbd>E</kbd>Let go and fly':'<kbd>V</kbd>Spread your wings'):`<kbd>E</kbd>${P.vehicle.kind==='car'?'Get out of':'Hop off'} ${P.vehicle.kind==='bike'?'the bike':P.vehicle.name}`;base=rideKeys(P.vehicle.kind);if(P.vehicle.kind==='car'){msg=FC.prompt(P.vehicle,msg,touch.on);if(P.vehicle.air)base='';}}
  else{base=footKeys();const a=nearAction();if(a)msg=a.prompt;}
  // what E does here shows in the middle; the keys come as one to three hints and go when they have been used (gfx/hud.js)
  HUD.prompt(msg,base,P.struggle||P.dead>0?'now':P.ride?(P.ride.drop?'drop':'ride'):P.sky?'sky':P.flying?'fly':P.vehicle?'drive':'foot');
  const airborne=P.flying||P.sky||P.ride;$('#speedo').hidden=!P.vehicle&&!airborne;
  if(P.ride&&P.ride.ground)$('#speedo').hidden=true; // a Splat Tank (fort.js) is a ground ride
  if(airborne&&P.ride&&P.ride.lake){const m=$('#mph');m.firstChild.nodeValue=String(Math.round(P.ride.mph));m.querySelector('small').textContent='MPH';m.classList.remove('over');$('#limit').hidden=true;} // a speedboat (lake.js)
  else if(airborne){const m=$('#mph');m.firstChild.nodeValue=String(Math.round(P.pos.y));m.querySelector('small').textContent='METERS UP';m.classList.remove('over');$('#limit').hidden=true;}else $('#mph small').textContent='MPH';
  if(P.vehicle&&!airborne){const m=$('#mph');m.firstChild.nodeValue=String(Math.round(mphShown));m.classList.toggle('over',P.vehicle.kind==='art'&&mphShown>5.6);$('#limit').hidden=P.vehicle.kind!=='art';}

}

// ================= minimap =================
const mm=$('#mm'),mctx=mm.getContext('2d');
function sizeMinimap(){const r=mm.getBoundingClientRect();const dpr=Math.min(2,window.devicePixelRatio||1);mm.width=Math.max(64,Math.round(r.width*dpr));mm.height=Math.max(64,Math.round(r.height*dpr));}
window.addEventListener('resize',()=>{if(!mm.hidden)sizeMinimap();});
function drawMinimap(){
  const S=mm.width,big=state.mapOpen;const V=big?GPS.view():null;const viewR=big?V.r:240;const k=(S/2)/viewR;const f=focusPos();
  const cx=big?V.x:f.x,cz=big?V.z:f.z;
  mctx.setTransform(1,0,0,1,0,0);mctx.clearRect(0,0,S,S);
  mctx.save();if(!big){mctx.beginPath();mctx.arc(S/2,S/2,S/2,0,TAU);mctx.clip();}
  mctx.translate(S/2,S/2);mctx.scale(k,k);mctx.translate(-cx,-cz);
  GPS.drawBase(mctx,mapCanvas,S,k,cx,cz,big); // the painted sheet, streets, tents and lettering
  const ink=night>.5?'#0b0c30':'#3b1733',sky=night>.5?'#46f1ff':'#0a8fae',mdpr=Math.min(2,window.devicePixelRatio||1);
  const dot=(p,r,col)=>{mctx.fillStyle=col;mctx.beginPath();mctx.arc(p.x,p.z,r*mdpr*.62/k,0,TAU);mctx.fill();if(r>=2.5){mctx.lineWidth=.8*mdpr/k;mctx.strokeStyle=ink;mctx.stroke();}};
  for(const pk of pickups)if(pk.active)dot(pk.g.position,big?2:1.6,pk.kind==='gift'?'#ff8fcf':'#8fd6ff');
  for(const n of npcs)if(n.wants)dot(n.pos,big?2.2:2,'#ff4fa8');
  artCars.forEach((v,i)=>{if(big||d2(v.pos,f)<viewR*1.05)GPS.carMark(mctx,v.pos,k,big,v===FTS.car?'#46d5ff':v.stadenco?'#f0559b':['#ffc93c','#ff8a2b','#2bb3c0','#c98be8','#8fcf6a'][i%5]);});
  if(airport.park){mctx.strokeStyle=sky;mctx.lineWidth=2/k;const ap=airport.park;mctx.beginPath();mctx.moveTo(ap.x-6/k,ap.z);mctx.lineTo(ap.x+6/k,ap.z);mctx.moveTo(ap.x,ap.z-6/k);mctx.lineTo(ap.x,ap.z+6/k);mctx.stroke();}
  if(ambientSky.active)dot(ambientSky.plane.g.position,3,'#ffffff');
  if(drop.active){const D=drop.active;mctx.strokeStyle='rgba(255,255,255,.75)';mctx.setLineDash([10/k,8/k]);mctx.lineWidth=2.5/k;mctx.beginPath();mctx.moveTo(D.pos.x,D.pos.z);mctx.lineTo(D.pos.x+D.dir.x*400,D.pos.z+D.dir.z*400);mctx.stroke();mctx.setLineDash([]);dot(D.pos,5,'#ffd23f');}
  for(const pd of pads){mctx.strokeStyle=sky;mctx.lineWidth=2/k;mctx.beginPath();mctx.arc(pd.pos.x,pd.pos.z,(big?4:3.5)/k,0,TAU);mctx.stroke();}
  for(const c of soundCamps)dot(c.pos,3.5,c.on?'#9b6bff':'#5a4a6a');

  if(ranger.active)dot(ranger.pos,3+1.4*LOOKS.SAFE.wave(performance.now()*.001,1),'#c9b57c');
  for(const r of RG.list){if(d2(r.pos,f)>viewR*1.1)continue;const col=r.swat?(r.st==='chase'?'#ff3b2e':'#3b7bff'):r.st==='chase'?'#ff3b2e':r.st==='search'||r.st==='notice'?'#ffd23f':'#d9c690';
    if(!big){mctx.fillStyle=col+'33';mctx.beginPath();mctx.moveTo(r.pos.x,r.pos.z);const vd=viewDist();mctx.arc(r.pos.x,r.pos.z,vd,Math.PI/2-r.heading-1,Math.PI/2-r.heading+1);mctx.closePath();mctx.fill();}
    dot(r.pos,big?3:2.6,col);}
  for(const dr of RG.drones)dot(dr.pos,3,'#ff6b35');
  if(RG.heli)dot(RG.heli.pos,big?5:4,'#ff3b2e');
  if(RG.swat)dot(RG.swat.pos,big?5:4,`hsl(${35+175*(.5+.5*Math.sin(performance.now()*.006))},95%,62%)`);
  if(wantedStars()>0&&RG.seenT>1.5){mctx.strokeStyle='rgba(255,210,63,.8)';mctx.setLineDash([5/k,4/k]);mctx.lineWidth=2/k;mctx.beginPath();mctx.arc(RG.lastSeen.x,RG.lastSeen.z,18,0,TAU);mctx.stroke();mctx.setLineDash([]);}
  for(const h of RG.hides)if(d2(h.pos,f)<viewR){mctx.fillStyle='#2c6fd1';const hs=(big?3:2.6)/k;mctx.fillRect(h.pos.x-hs/2,h.pos.z-hs/2,hs,hs);}
  for(const k2 of RG.racks){mctx.fillStyle='#ff8fcf';const hs=(big?4:3.2)/k;mctx.fillRect(k2.pos.x-hs/2,k2.pos.z-hs/2,hs,hs);}
  for(const gk in GIVERS){const gv=GIVERS[gk];if(!giverOpen(gv))continue;mctx.fillStyle='#ffb35a';const gs=5/k;mctx.fillRect(gv.pos.x-gs/2,gv.pos.z-gs/2,gs,gs);}
  const J=state.job;if(J&&J.search){mctx.setLineDash([6/k,5/k]);mctx.strokeStyle='#ffb35a';mctx.lineWidth=2/k;mctx.beginPath();mctx.arc(J.search.x,J.search.z,J.radius,0,TAU);mctx.stroke();mctx.setLineDash([]);}
  if(state.dream.stage===1)for(const c of dali.clocks)if(!c.got)dot(c.pos,big?3.4:3,'#b07cff');
  if(dali.phone&&state.dream.stage<2)dot(dali.phone.pos,big?3.6:3.2,'#ff3b2e');
  for(const b of dali.elephants)dot(b.g.position,big?4:3.4,'#e6d2b0');
  FR.drawMap(dot,big);LK.drawMap(dot,big);
  if(STADIUM.S){mctx.save();mctx.translate(STADIUM.pos.x,STADIUM.pos.z);mctx.rotate(-STADIUM.rot);mctx.fillStyle=night>.5?'#2f7a52':'#7cc46a';mctx.fillRect(-32,-20,64,40);mctx.strokeStyle=ink;mctx.lineWidth=1.6*mdpr/k;mctx.strokeRect(-46,-33,92,66);mctx.strokeStyle='#fff8e6';mctx.lineWidth=1*mdpr/k;mctx.strokeRect(-32,-20,64,40);mctx.beginPath();mctx.moveTo(0,-20);mctx.lineTo(0,20);mctx.stroke();mctx.restore();}
  for(const m of masters.pieces){mctx.fillStyle=ARTIST_COL[m.def.artist]||'#fff';const s2=(big?4:3.2)/k;mctx.fillRect(m.pos.x-s2/2,m.pos.z-s2/2,s2,s2);}
  if(J&&J.id==='moop')for(const it of J.items)if(it.visible)dot(it.position,1.6,'#fff2c0');
  const t2=jobTarget();if(t2){mctx.strokeStyle='#ffb35a';mctx.lineWidth=2/k;let tx=t2.x,tz=t2.z;if(!big){const dx=tx-cx,dz=tz-cz,dl=Math.hypot(dx,dz),lim=viewR*.9;if(dl>lim){tx=cx+dx/dl*lim;tz=cz+dz/dl*lim;}}mctx.beginPath();mctx.arc(tx,tz,(5+Math.sin(performance.now()*.008)*1.5)/k,0,TAU);mctx.stroke();}
  const tgt=QUESTS[state.quest]&&QUESTS[state.quest].target();
  if(tgt){const pulse=(6+Math.sin(performance.now()*.006)*2)*mdpr*.7;mctx.strokeStyle='#f0559b';
    let tx=tgt.x,tz=tgt.z;if(!big){const dx=tx-cx,dz=tz-cz,dl=Math.hypot(dx,dz),lim=viewR*.9;if(dl>lim){tx=cx+dx/dl*lim;tz=cz+dz/dl*lim;}}
    mctx.beginPath();mctx.arc(tx,tz,pulse/k,0,TAU);mctx.lineWidth=5*mdpr/k;mctx.strokeStyle=ink;mctx.stroke();mctx.lineWidth=2.8*mdpr/k;mctx.strokeStyle='#ff6fb0';mctx.stroke();}
  GPS.drawMap(mctx,S,k,cx,cz,big);
  if(FIND.v){const now=performance.now();if(now>FIND.until)FIND.v=null;else{ // the art car you asked for (numpad), on top of everything
    let tx=FIND.v.pos.x,tz=FIND.v.pos.z;if(!big){const dx=tx-cx,dz=tz-cz,dl=Math.hypot(dx,dz),lim=viewR*.9;if(dl>lim){tx=cx+dx/dl*lim;tz=cz+dz/dl*lim;}}
    const on=.5+.5*Math.sin(now*.009),r=(big?16:10)+Math.sin(now*.007)*3; // swells about once and a half a second, never a hard blink
    mctx.lineWidth=4/k;mctx.strokeStyle='#140f0b';mctx.beginPath();mctx.arc(tx,tz,r/k,0,TAU);mctx.stroke();
    mctx.lineWidth=2.5/k;mctx.strokeStyle='#ffd23f';mctx.stroke();
    {mctx.fillStyle='#ff4fa8';mctx.beginPath();mctx.arc(tx,tz,(big?8:5.5)*(.55+.45*on)/k,0,TAU);mctx.fill();mctx.lineWidth=1.5/k;mctx.strokeStyle='#fff';mctx.stroke();}
    if(big){mctx.save();mctx.translate(tx,tz);mctx.scale(1/k,1/k);mctx.font="700 13px 'Martian Mono', monospace";mctx.textAlign='center';mctx.lineWidth=3;mctx.strokeStyle='#140f0b';
      const lb=`#${artCarNum(FIND.v)} ${FIND.v.name}`;mctx.strokeText(lb,0,-r-6);mctx.fillStyle='#ffd23f';mctx.fillText(lb,0,-r-6);mctx.restore();}}}
  mctx.save();mctx.translate(f.x,f.z);mctx.rotate(-(P.vehicle?P.vehicle.heading:P.heading));const a=7*mdpr/k;mctx.lineJoin='round';
  mctx.fillStyle='#ff6b35';mctx.strokeStyle='#fff8e6';mctx.lineWidth=5*mdpr/k;mctx.beginPath();mctx.moveTo(0,a*1.3);mctx.lineTo(a*.8,-a);mctx.lineTo(0,-a*.45);mctx.lineTo(-a*.8,-a);mctx.closePath();mctx.stroke();mctx.strokeStyle='#3b1733';mctx.lineWidth=2.4*mdpr/k;mctx.beginPath();mctx.moveTo(0,a*1.3);mctx.lineTo(a*.8,-a);mctx.lineTo(0,-a*.45);mctx.lineTo(-a*.8,-a);mctx.closePath();mctx.fill();mctx.stroke();mctx.restore();
  mctx.restore();GPS.drawTop(mctx,S,big);
  if(!big)GPS.drawRim(mctx,S,touch.on);
}


// ================= boot =================
let ready=false,pendingSave=null;
function startGame(useSave){
  if(!ready)return;MENU.end();
  const resumed=useSave===true&&pendingSave&&!state.started;if(resumed)applySave(pendingSave);pendingSave=null;
  initAudio();if(audio.ctx&&audio.ctx.state==='suspended')audio.ctx.resume();
  $('#start').hidden=true;['#tl','#tr','#mm'].forEach(s=>$(s).hidden=false);if(isTouch)setupTouch();
  sizeMinimap();
  state.paused=false;
  if(!state.started){state.started=true;camera.position.set(P.pos.x+20,12,P.pos.z+30);SB.parkBus();
    if(resumed&&state.landed===false){startDrop(true);}
    else if(resumed){toast(`Welcome back, Phoenix. It’s ${fmtTime(state.time)}.`);if(state.weapon&&WP)equip(state.weapon,true);renderHotbar();if(WP&&!state.weapons.includes(WP.START_WEAPON))setTimeout(()=>giveWeapon(WP.START_WEAPON),1500);}
    else startDrop(true);
    saveGame();}
  canvas.focus();
  if(!touch.on&&P.ride&&P.ride.drop&&canvas.requestPointerLock){try{const pr=canvas.requestPointerLock();if(pr&&pr.catch)pr.catch(()=>{});}catch(_){}}
}
$('#go').addEventListener('click',()=>{if(pendingSave&&pendingSave.fromBackup)dropBackup();startGame(true);});
// "Start a new week" asks twice (it sits right next to "Continue the week"), and the old week stays in a backup until the first landing
$('#go2').addEventListener('click',e=>{const b=e.currentTarget;
  if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Click again to start over';clearTimeout(b._t);b._t=setTimeout(()=>{delete b.dataset.armed;b.textContent='Start a new week';},3000);return;}
  clearTimeout(b._t);delete b.dataset.armed;b.textContent='Start a new week';if(!(pendingSave&&pendingSave.fromBackup))backupSave();clearSave();pendingSave=null;startGame(false);});
function restore(d){
  if(!d||typeof d.time!=='number')return;
  Object.assign(state,{time:d.time,quest:d.quest||0,given:d.given||0,gifts:d.gifts||[],goggles:!!d.goggles});
  if(typeof d.x==='number')P.pos.set(d.x,0,d.z);
}
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot){try{hot.snapshot(()=>({time:state.time,quest:state.quest,given:state.given,gifts:state.gifts,goggles:state.goggles,x:P.pos&&P.pos.x,z:P.pos&&P.pos.z,started:state.started}));}catch(_){}}

let last=performance.now(),mmT=0;
// adaptive resolution: keep frame time near 60 fps on slower machines
var pr=Math.min(window.devicePixelRatio||1,1.5),ftAcc=0,ftN=0,prUp=-1e9,prHold=0;
function adapt(ms){if(window.__fixedPR)return; // tests pin the resolution to compare frame rates
  if(ms>250){ftAcc=ftN=0;return;} // a gap (app switched away, window hidden) is not a slow frame: don't drop resolution for it
  ftAcc+=ms;ftN++;if(ftN<90)return;const avg=ftAcc/ftN;ftAcc=ftN=0;
  const max=Math.min(window.devicePixelRatio||1,prCap);let n=pr;const now=performance.now();
  // a 60 Hz screen never shows a frame faster than 16.7 ms, so "fast enough" is just over the frame budget (17.7 ms at 60 fps, 35 at 30). If going sharper proves too slow, wait a minute before trying again.
  const tgt=1000/fpsCap();
  if(avg>tgt*1.32){n=Math.max(.6,pr-.15);if(now-prUp<15000)prHold=now+60000;}else if(avg<tgt*1.06&&now>prHold&&pr<max){n=Math.min(max,pr+.1);prUp=now;}
  if(Math.abs(n-pr)>.01){pr=n;renderer.setPixelRatio(pr);composer.setPixelRatio(pr);resize();}}
// frame rate: the screen calls frame() at its own rate (60, 120, 144 Hz); a frame that comes too early for the chosen rate is skipped.
// 3 ms slack, so a 60 Hz screen shows every frame at 60 fps and every second one at 30.
function fpsCap(){return settings.fps===30?30:60;}
// stutter watch: at 60 fps, a long slow stretch of real play (after the resolution has already dropped as far as it can help)
// asks once, at a calm moment, whether to switch to 30 fps. Either answer is remembered; the pause menu changes it any time.
const fpsMon={on:true,play:0,n:0,sum:0,spikes:0,bad:0,pending:false};
function watchFps(ms){const m=fpsMon;if(!m.on||settings.fpsAsked||fpsCap()===30)return;
  if(m.pending){if(fpsCalm())askFps();return;}
  if(!state.started||state.paused||IN.S.on||MOON.S.on||ms>250)return; // menus, loading, the Moon and gaps (window hidden) are not play
  m.play+=ms;if(m.play<20000)return; // the first 20 s of play warm up shaders and textures: hitches there are normal
  m.n++;m.sum+=ms;if(ms>25)m.spikes++;if(m.sum<10000)return;
  // a 10 s stretch is slow below about 48 fps on average, or when more than 1 frame in 7 misses the screen's beat
  const slow=m.sum/m.n>21||m.spikes/m.n>.15;m.bad=slow?m.bad+1:0;m.n=m.sum=m.spikes=0;
  if(m.bad>=4)m.pending=true;} // 40 s in a row
function fpsCalm(){return state.started&&!state.paused&&!IN.S.on&&!SLEEP.on&&!state.mapOpen&&!uiOpen()&&!MOON.S.on&&!DJ.active()&&!B2B.active()&&!CIN.active()&&!P.vehicle&&!P.ride&&!P.sky&&!P.flying&&!P.struggle&&!jailed()&&!FR.fighting();} // not mid-fight, mid-air or driving (any mission is fine: the question pauses the game)
function askFps(){fpsMon.pending=false;settings.fpsAsked=true;saveSettings();
  modal('The game is stuttering','Your computer is having a hard time keeping the game at 60 frames a second, so it stutters.\n\nAt 30 frames a second it runs steady and smooth instead. You can change this any time in the pause menu (P) under Frame rate. Lower Graphics there helps too.',
    'Switch to 30 fps',()=>{settings.fps=30;saveSettings();toast('Frame rate: 30 fps. Change it any time in the pause menu (P).');},
    'Keep 60 fps',()=>toast('Staying at 60 fps. The pause menu (P) has Frame rate if you change your mind.'));}
// one bad frame (a module throwing) must never stop the loop: the game froze for good when it did (REVIEW 95)
let frameErrs=0;
function frame(now){try{frameStep(now);}catch(e){console.error(e);if(++frameErrs<=3&&state.started)try{if(!renderer.getContext().isContextLost())toast('Oops, something glitched. The game keeps going.');}catch(_){}requestAnimationFrame(frame);}}
function frameStep(now){
  if(CTX.lost()){last=now;requestAnimationFrame(frame);return;} // nothing moves while there is no picture
  if(now-last<1000/fpsCap()-3){requestAnimationFrame(frame);return;}
  const dt=Math.min(.05,(now-last)/1000);if(state.started)adapt(now-last);watchFps(now-last);last=now;
  if(state.started&&!state.paused&&CIN.big()){CIN.tick(dt);requestAnimationFrame(frame);return;}
  if(IN.S.on)IN.update(dt);
  else if(MOON.S.on){if(!state.paused)MOON.update(dt);}
  else if(state.started&&!state.paused){updateMelt(dt);update(dt*melt.scale,dt);updateCamera(dt,false);}
  else if(!state.started)MENU.frame(dt);
  else if(P.vehicle===null&&player.cur==='Lie_Idle'){player.mixer.update(dt);}
  if(HS&&audio.ctx&&(!state.started||state.paused))HS.out.gain.setTargetAtTime(0,audio.ctx.currentTime,.1);   // was a link in the chain above and shadowed the menu and sleep branches
  if(FTS.gain&&(!state.started||state.paused||MOON.away()))FTS.gain.gain.setTargetAtTime(0,audio.ctx.currentTime,.1);
  if(state.started&&!mm.hidden&&(state.mapOpen||now-mmT>45)){mmT=now;drawMinimap();}
  if(state.started||!document.body.matches('.cover-teaser,.cover-bible'))draw(dt);   // the menu's 3D scene is hidden behind the trailer and the Bible
  requestAnimationFrame(frame);
}
let drawN=0;
// Is a roof, a tarp or a tent wall between the camera and Phoenix? Cheap: walk along the line of sight. Then the batches draw what is
// in the way with a dotted see-through circle (gfx/batch.js, hole).
const _vlA=new THREE.Vector3(),_vlB=new THREE.Vector3();
function veil(){
  const p=P.pos;if(LOOKS.OLD||!p||!state.started||P.hidden||P.dead>0||scoped()||CIN.active()||MOON.away()){BT.hole(null,null,false);return false;}
  const a=_vlA.copy(camera.position),b=_vlB.set(p.x,p.y+1.15,p.z),L=a.distanceTo(b);let hit=false;
  if(L<60&&(a.y<20||b.y<16)){const n=Math.min(48,Math.ceil(L/.45)),home=tentAt(p.x,p.z,0);let was=null;
    for(let i=0;i<=n&&!hit;i++){const t=i/n,x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t),z=lerp(a.z,b.z,t),over=[];
      for(const r of gridAt(ROOFS,x,z)){const h=roofHeight(r,x,z);if(h>0)over.push(r,y>h);}
      if(was)for(let k=0;k<over.length;k+=2){const j=was.indexOf(over[k]);if(j>=0&&was[j+1]!==over[k+1])hit=true;else if(j<0&&!/rect|cone/.test(over[k].t)&&!over[k+1])hit=true;}
      if(!hit&&y<8){const T=tentAt(x,z,0);if(T&&T!==home&&T.roofAt){const q=tentLocal(T,x,z);if(y<T.roofAt(q.x,q.z))hit=true;}}
      was=over;}}
  BT.hole(a,b,hit||LOOKS.U.lkHero.value.w>.02);return hit;
}
// 0 outdoors .. 1 inside a club, a shop or the tent mansion, where the pools of the street do not reach (a small tent lets some of them in)
// The mansion's courtyard has no roof, so TENTS leaves it out; but its walls keep the street's light out just as well (homeIn follows Phoenix in and out)
let homeIn=0,homeT=0;
function roofed(){return clamp(TENTS.light*(TENTS.cur&&(TENTS.cur.club||TENTS.cur.shop||TENTS.cur.home)?1:.55),0,1);}
function indoors(){const t=performance.now();homeIn+=((!LOOKS.OLD&&P.pos&&inHomeTent()?1:0)-homeIn)*(1-Math.exp(-Math.min(.1,(t-homeT)/1000)*3));homeT=t;
  return Math.max(homeIn,roofed());}
// The sun's shadows are redrawn every second frame (Ultra: every frame). The map and its matrix belong together, so what stands still
// is exact; only the shadow of something that moves is a sixtieth of a second old. A jump to another place redraws at once.
const SHD={x:1e9,z:0};
function shadowTurn(){const m=renderer.shadowMap,p=P.pos,far=Math.abs(p.x-SHD.x)+Math.abs(p.z-SHD.z)>4;m.autoUpdate=MOON.away()||far||!sun.shadow.map||settings.gfx==='ultra'||FARSH.pending||(drawN&1)===1;if(m.autoUpdate){SHD.x=p.x;SHD.z=p.z;}}
function draw(dt){if(CTX.lost())return;WALK.restore();BT.begin(scene);drawN++;shadowTurn();LOOKS.occlude(camera,P.pos,1.15,veil());if(MOON.away()){FX.fxDust.value.set(0,0);LOOKS.elsewhere();if(!OLD_PEOPLE)PEOPLE.update(state.paused?0:dt,camera,{night,focus:null});MOON.draw(dt);return;} // on the way to the Moon, or on it: only the Moon's own scenes are drawn (and no playa dust there; envUpdate puts it back)
  if(!OLD_PEOPLE)PEOPLE.update(state.paused?0:dt,camera,{night,focus:P.pos||null});
  if(GD){drawTimed(dt);return;}
  // building fused props and far stand-ins a slice at a time: they take turns, so their costs never land in the same frame
  ROOM.look();FU.update(camera,drawN&1);WALK.step();updateBakedLOD(false);if(!(drawN&1))BC.lod();crowdCull();updateBlobs();napTime();LOOKS.inside(TENTS.light);shareLamps(P.pos,camera);CL.update(renderer,camera,indoors());if(scene.environment)BC.warm(renderer,composer.renderTarget1);try{composer.render(dt);}finally{WALK.done();}}
// ?gfxdebug: how long each piece of per-frame work takes (test/gfx/owners.js reads __gfxT)
function drawTimed(dt){const T=window.__gfxT||(window.__gfxT={n:0}),m=(k,f)=>{const a=performance.now();f();T[k]=(T[k]||0)+performance.now()-a;};T.n++;
  m('fuse',()=>FU.update(camera,drawN&1));m('matrices',()=>{ROOM.look();WALK.step();});m('bakedLOD',()=>updateBakedLOD(false));m('farCityLOD',()=>{if(!(drawN&1))BC.lod();});m('crowdCull',crowdCull);m('blobs',()=>{updateBlobs();napTime();});m('lights',()=>{LOOKS.inside(TENTS.light);shareLamps(P.pos,camera);CL.update(renderer,camera,indoors());});if(scene.environment)m('warm',()=>BC.warm(renderer,composer.renderTarget1));m('render',()=>{try{composer.render(dt);}finally{WALK.done();}});}
// ================= the Moon (moon.js): the saucer at the Landing Site flies Phoenix there, a rocket flies Phoenix home =================
let moonC=null,UFO_SITE=null;
function moonCtx(){if(moonC)return moonC;
  return moonC={scene,camera,renderer,P,state,keys,touch,audio,settings,sfx,toast,stuntText,saveGame,holster,animPerson,oneShot,play,emitSpark,
    earn:(n,why)=>EC.earn(n,why),color:h=>new THREE.Color(h),get player(){return player;},
    look:()=>({yaw:camYaw,pitch:camPitch,dist:camDist}),setLook(y,p){camYaw=y;camPitch=p;lastLook=performance.now();},
    jumpLatch(){const j=jumpLatch;jumpLatch=false;return j;},world:(dt)=>inCtx().world(dt,false),dropHome:moonHome};}
// the UFO calls this when Phoenix steps into its beam; false = not now (the beam just bounces Phoenix up, as before)
function moonTrip(site){
  if(!state.started||MOON.S.on||IN.S.on||jailed()||P.struggle||P.dead>0||DJ.active()||B2B.active()||CIN.active()||P.vehicle||P.ride||P.sky||P.flying||P.hidden)return false;
  return MOON.start(moonCtx(),site);
}
// the rocket comes home: Phoenix falls out of the sky over the Man and the glider opens on its own
function moonHome(){
  clearAir();const x=R(-20,20),z=R(48,62);P.pos.set(x,340,z);P.vel.set(0,0,0);P.vy=0;P.onGround=false;P.sitting=P.dancing=false;
  P.heading=Math.atan2(-x,-z);P.sky={vel:new THREE.Vector3(0,-30,0),heading:P.heading,canopy:null,t:0,top:P.pos.y};P.fallTop=P.pos.y;
  player.g.position.copy(P.pos);camYaw=P.heading+Math.PI;camPitch=.55;camDist=Math.max(camDist,9);lastLook=performance.now();
  camera.position.set(x,P.pos.y+10,z+14);camera.lookAt(P.pos);sfx.whoosh&&sfx.whoosh(0);
}
// ================= the opening (intro.js) =================
let introCtx=null,floorKeep=null;
function inCtx(){if(introCtx)return introCtx;const c=soundCamps[1];
  return introCtx={state,P,camera,audio,settings,burst,emitSpark,emitTrail,draw,get player(){return player;},color:h=>new THREE.Color(h),
    stage:{at:(x,y,z)=>new THREE.Vector3(x,y,z).applyAxisAngle(_up,c.rot).add(c.pos)}, // Disco Oasis: +z is the dance floor
    flyPose(dt,s){play(player,'Jump_Idle',.25);player.mixer.update(dt);if(player.wings){player.wings.rotation.x=-.2+Math.sin(s*13)*.32;player.wings.scale.setScalar(1.35);}},
    restPose(){if(player.wings){player.wings.scale.setScalar(1);player.wings.rotation.x=-.2;}play(player,'Idle',0);player.mixer.update(.01);},
    // only the parts of update() that are for looking at: no quests, toasts, Rangers, money or saves
    // a packed dance floor for the party shot: 170 of the crowd stand in front of the stage, then go back to where they were
    fillFloor(on){if(on){floorKeep=[];for(let i=0;i<crowdN&&floorKeep.length<170;i++){if(!crowdActive(i))continue;floorKeep.push([i,cX[i],cZ[i],cTX[i],cTZ[i],cWait[i],cMode[i],cH[i]]);
          const a=Math.random()*TAU,q=Math.sqrt(Math.random()),p=_cp.set(Math.cos(a)*q*13,0,11+Math.sin(a)*q*8).applyAxisAngle(_up,c.rot).add(c.pos);cX[i]=cTX[i]=p.x;cZ[i]=cTZ[i]=p.z;cH[i]=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+Math.random()*.6-.3;cWait[i]=999;setCrowdMode(i,1);}}
      else if(floorKeep){for(const [i,x,z,tx,tz,w,m,h] of floorKeep){cX[i]=x;cZ[i]=z;cTX[i]=tx;cTZ[i]=tz;cWait[i]=w;cH[i]=h;setCrowdMode(i,m);}floorKeep=null;updateFireworks(9);updateTrail(9);}},
    world(dt,party){frameNo++;envUpdate(dt);updateArtCars(dt);updateNPCs(dt);updateCyclists(dt);updateSoundCamps(dt);
      if(party){c.search.visible=false;for(const v of artCars)if(d2(v.pos,c.pos)<48)v.g.visible=false;} // nothing parked between the camera and the stage
      updateCrowd(dt);updateFireworks(dt);updatePoofs(dt);updatePuffs(dt);updateMotes(dt);updateTrail(dt);updateMasters(dt);
      const t=performance.now()*.001;updateLaserField(t);updateFlares(t);updateSkyFlares(dt);updateLightPool();updatePhoenixLook(dt);beacon.visible=beacon2.visible=false;}};
}
function showMenu(){MENU.start();const s=$('#start');s.hidden=false;s.classList.remove('enter');void s.offsetWidth;s.classList.add('enter');}
const INTRO_KEY='phoenix-dusty-city-intro-seen';
function introSeen(){try{return !!localStorage.getItem(INTRO_KEY);}catch(_){return false;}}
function playIntro(){MENU.end();$('#start').hidden=true;initAudio();IN.play(inCtx(),()=>{try{localStorage.setItem(INTRO_KEY,'1');}catch(_){}showMenu();});}
$('#goIntro').addEventListener('click',e=>{e.currentTarget.blur();if(ready&&!state.started&&!IN.S.on)playIntro();});
// The baked city goes into the batches (gfx/batch.js) behind the loading screen. bigcity.js then "primes" its meshes by drawing
// them once into nothing; the ones the batches already hold skip that.
// A slice at a time: everything the card gets for the first time used to arrive in one go, together with all the shaders.
async function absorbCity(tick){SHARE.done();BT.start();const l=[];scene.traverse(o=>{if(o.isMesh)l.push(o);});let t=performance.now();
  for(let i=0;i<l.length;i+=60){BT.absorb(l.slice(i,i+60));if(performance.now()-t>40){BT.sendNow();await tick(i/l.length);t=performance.now();}}BT.sendNow();}
// Before the first picture (intro.js, prewarm; the light is set by then): the shaders first, side by side, until the card has them all; then the
// shadows alone, with one of every sort of thing that casts one, so that their shaders are linked here too and not in the middle of the first picture.
async function warmCard(){
  if(!scene.environment||CTX.lost())return;const gl=renderer.getContext(),beat=()=>new Promise(r=>setTimeout(r,30));
  BC.warm(renderer,composer.renderTarget1);gl.flush();for(const t=performance.now();performance.now()-t<20000&&renderer.info.programs.some(p=>!p.isReady());)await beat();
  if(!sun.castShadow)return;const kinds=new Map(),was=[],up=camera.clone(),rt1=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType}),old=renderer.getRenderTarget(),K=renderer.shadowMap;
  scene.traverseVisible(o=>{if(!o.isMesh||!o.castShadow||!o.geometry||o.geometry._gone||o._batch||!o.material||Array.isArray(o.material)||o.renderOrder<0)return;const a=o.geometry.attributes,m=o.material,k=[o.isSkinnedMesh,o.isInstancedMesh,!!o.instanceColor,!!o.morphTargetInfluences,o.customDepthMaterial&&o.customDepthMaterial.uuid,m.alphaTest>0&&!!m.map,!!m.alphaMap,m.side,!!a.color].join();if(!kinds.has(k))kinds.set(k,o);});
  up.near=.1;up.far=.2;up.updateProjectionMatrix();up.position.y+=400;up.rotation.set(Math.PI/2,0,0);up.updateMatrixWorld();
  for(const o of kinds.values()){was.push([o,o.frustumCulled]);o.frustumCulled=false;}
  try{K.autoUpdate=true;fastUMW(scene,false);renderer.setRenderTarget(rt1);renderer.render(scene,up);}catch(e){console.warn('warm shadows',e);}finally{renderer.setRenderTarget(old);for(const [o,f] of was)o.frustumCulled=f;rt1.dispose();}
  gl.flush();await beat();
}
function primeRenderer(){return{getRenderTarget:()=>renderer.getRenderTarget(),setRenderTarget:t=>renderer.setRenderTarget(t),
  render(root,cam){const l=[];root.traverse(o=>{if(o.isMesh&&o.layers.isEnabled(6))l.push(o);});BT.absorb(l);let n=0;for(const o of l)if(o.geometry._gone)o.layers.disable(6);else n++;if(n)renderer.render(root,cam);}};}
async function boot(data){
  LOOKS.applyQuality(settings.gfx); // before anything is built: tents, camps and soft edges ask for the level as they are made
  const LS=window.__loading||{set(){return Promise.resolve();},finish(){return Promise.resolve();},fail(){}};
  BT.init({renderer,scene,fxUniforms,uni:FU.uni,low:settings.gfx==='low'});if(BT.multi())FU.bypass(true);/* gfx/batch.js draws the loose parts in one call each frame: merging props as well only costs memory and hitches */VFX.init({root:BT.root,camera,glowMap,fxUniforms,height:()=>renderer.domElement.height});if(FIRE)FIRE.start({root:BT.root});
  WALK.init({scene,camera,sun,cull:CULL,room:ROOM,changes:()=>umwN,umw(c){if(c.updateMatrixWorld!==_nativeUMW)c.updateMatrixWorld(false);else fastUMW(c,false);},umwAll:()=>fastUMW(scene,false),mover:o=>o.userData&&o.userData.char?2:vehicles.some(v=>v.g===o)?1:0});
  try{
    await Promise.all([loadAssets(p=>{LS.set(.1+p*.3,'Unpacking the costumes');}),loadDali(),loadMasters(),loadProps(),loadWeapons(),loadTents()]);
    await LS.set(.42,'Drawing the streets');await buildWorld((p,what)=>LS.set(.42+p*.4,what));await LS.set(.82,'Opening the shops');
    EC.initEconomy(ecCtx());FC.initFlyCar({deepWater:LK.deepWater,P,vehicles,collide,fenceClamp,floorAt:carFloor,fenceIn:FENCE_IN,fenceMsg,jailed,toast,floatText,stuntText,sfx,emitTrail,emitPuff});SHOPS.build(shopCtx());HOME_TENT=MN.build(mnCtx());ST.initStory(stCtx());SB.initBus(sbCtx());B2B.initB2B(b2bCtx());FR.initFriday(frCtx());DJ.initDJ(djCtx());NB.initNight(nbCtx());CR.initCrude(crCtx());FT.initFort(ftCtx());HB.initHarry(Object.assign(ftCtx(),{calm:()=>FR.fighting()||isFinite(MB)||/^(man|lightman)$/.test((QUESTS[state.quest]||{}).id)}));CIN.initCinema(cinCtx());EG.initEggs(egCtx());WN.initWhatsNew(wnCtx());LK.initLake(lkCtx());buildObstacleGrid();TRIP.initTrip(tripCtx());bakeGroundAO();FR.hideDome();GPS.initGPS(gpsCtx());BC.initFar(player.g,[...dali.elephants,...dali.giraffes].map(b=>b.g));BC.initTiles(baked);fxWrapScene(scene);fxWrapScene({traverse:f=>BC.coarse().forEach(m=>f({material:m}))});{const us=new Set(unifiedMats.values());FU.initFuse({scene,baked,neonMats,glowMats,unified:us,farGlow:()=>farGlowMat,artCars,fxUniforms,night:()=>night,neon:()=>LOOKS.E.neon,soften:GX.SURF&&GX.SURF.soften,skip:()=>player&&player.g});BC.linkTiles(baked);}FT.initVehicles();
    AIRP.init({VFX,vehicles,focus:focusPos,off:()=>MOON.away()||roofed()>.5});
    CL.init({scene,renderer,camera,artCars,vehicles,soundCamps,lamps,bulbPos,bulbCol,tents:TENTS,farTents:BC.eachTent,TEMPLE,LAKE:LK.LAKE,own:[headlight,W.ml,...LP.lights],burnt:()=>state.manBurnt,focus:focusPos});
    restore(data||{});
    MENU.init({world:inCtx,play,scene});
    HUD.init({state,P,settings,saveSettings,applySettings,touch,night:()=>night,frames:()=>frameNo});applySettings();pendingSave=loadSave(true);
    const go=$('#go');go.textContent=pendingSave?'Continue the week':'Enter the playa';$('#go2').hidden=!pendingSave;
    window.__game={CTX,SHARE,ROOM,FIRE,SKYW,LOOKS,burst,poof,emitPuff,get manFire(){return manFire;},get templeFire(){return templeFire;},HUD,MENU,fpsMon,composer,FARSH,loadMs:performance.now(),fpsCap,settings,B2B,busWant,get busN(){return busN;},cBus,cMode,GFX:{MOUNT,grade,FARSH,get blobs(){return blobs;},get clouds(){return cloudMesh;},scene},MOON,MN,moonTrip,CIN,NB,CR,SB,FT,WN,fixPR(v){window.__fixedPR=true;pr=v;renderer.setPixelRatio(v);composer.setPixelRatio(v);resize();},IN,BC,FC,FR,applySave,loadSave,saveGame,interact,updateQuest,CLUBS,SHOPS,EC,DJ,soundCamps,get HOME_TENT(){return HOME_TENT;},SLEEP,inHomeTent,sleepBlock,trySleep,wakeTime,rangerChat,rangerStrike,jailed,JAIL,goToJail,get P(){return P;},fallLanded,fallHearts,STADIUM,stadWorld,stadLocal,inStadium,QUESTS,obstacles,compactProp,aimPoint,weaponTargets,startDrop,clearAir,drop,RG,W,mouse,giveWeapon,equip,ammoOf,addAmmo,ensureAmmo,startReload,holster,setWanted,enterHide,leaveHide,armed,pads,TENTS,tentAt,WALKIN,get WP(){return WP;},get PR(){return PR;},CAMP,CENTER,MAN,TEMPLE,exitVehicle,scene,get night(){return night;},LZ,FL,skyFlares,get MB(){return MB;},get TB(){return TB;},setBurns(m,t){MB=m;TB=t;},masters,admire,nearPiece,cX,cZ,crowdBurnGather,airport,ambientSky,toggleFly,boardPlane,jumpOut,dali,step(n,dt){for(let i=0;i<n;i++){update(dt||1/60);updateCamera(dt||1/60,false);}},keys,obstaclesNear,settings,applySettings,CROWD,cH,setCrowdMode,get crowdVerts(){return CROWD.on?JSON.stringify(CROWD.stats()):crowdMeshes.map(m=>m.geometry.attributes.position.count+'x'+m.count).join(' ');},parkPos,ramps,vehicles,groundHeight,state,P,startGame,startJob,enterVehicle,addKarma,poof,artCars,lamps,GIVERS,openPhone,openPause,renderer,camera,get player(){return player;},cyclists,skyBow,cam(y,p,d){camYaw=y;camPitch=p;camDist=d;lastLook=performance.now()+1e6;}};
    window.__game.mk=makeCharacter;window.__game.playClip=play;window.__game.EG=EG;window.__game.FU=FU;window.__game.BT=BT;window.__game.VFX=VFX;window.__game.WALK=WALK;window.__game.LOOKS=LOOKS;Object.assign(window.__game,{LOOK,SC,toggleLook,scoped,handleKey,setArmDist(d){armDist=d;}});window.__game.TRIP=TRIP;window.__game.FTS=FTS;window.__game.LK=LK;window.__game.HB=HB;window.__game.FIND=FIND;window.__game.GPS=GPS;window.__game.findCarNum=n=>{FIND.buf=String(n);findCar();};
  }catch(err){
    console.error(err);LS.fail('Could not load the game. Press Ctrl+R to try again.');return;
  }
  // build the shaders and draw every shot of the opening once, while the loading screen still covers it
  try{await absorbCity(f=>LS.set(.83+.03*f));}catch(e){console.warn('batches',e);}
  try{await IN.prewarm(Object.assign(inCtx(),{warm:warmCard}),(i,n)=>LS.set(.86+.13*i/n,i?'Rehearsing the sunset':'Mixing the paint'));}catch(e){console.warn('intro prewarm',e);}
  try{await BC.prebuild(primeRenderer(),f=>LS.set(.99,'Raising the far city'));}catch(e){console.warn('far city',e);}BT.loaded(); // the city's tiles go to the graphics card now, not mid-ride (bigcity.js)
  initAudio();
  // browsers keep the sound off until you press something; the Windows app does not
  if(!introSeen())$('#loader').classList.add('gentle'); // first launch: whoever wants softer lights has not been asked yet
  await LS.finish(()=>{const c=audio.ctx;return !c||c.state==='running';},()=>{if(audio.ctx)audio.ctx.resume().catch(()=>{});});
  ready=true;$('#go').disabled=false;
  // the opening film plays on the first launch only; "Watch the intro" on the menu plays it again
  try{if(introSeen())showMenu();else{MENU.start();HUD.askFlash(playIntro);}}catch(e){console.error('intro',e);IN.S.on=false;$('#intro').hidden=true;showMenu();}
  requestAnimationFrame(t=>{last=t;frame(t);});
}
if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data?hot.data:{});
