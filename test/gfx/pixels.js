// What the graphics card costs: camp street at night, one frozen moment drawn 50 times without a pause (time per frame, and js alone) with the batches, with changed batch shaders, and the old way. QUERY='?gfxkeep'
(async()=>{const g=__game,S=g.state,r=g.renderer,gl=r.getContext(),sl=ms=>new Promise(r=>setTimeout(r,ms)),out={},px=new Uint8Array(4);
g.settings.gfx='high';g.applySettings();g.fixPR(1.5);S.landed=true;if(S.quest===0)S.quest=1;g.clearAir();S.nextStorm=S.nextRain=1e9;S.time=23;{const h=4.25/12*Math.PI*2;g.P.pos.set(Math.sin(h)*335,0,-Math.cos(h)*335);g.cam(.6,.14,7);}await sl(12000);S.paused=true;await sl(500);
const med=a=>+a.sort((x,y)=>x-y)[a.length>>1].toFixed(1);const wait=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
const raf=window.requestAnimationFrame;const cb=await new Promise(res=>{window.requestAnimationFrame=c=>{if(/frame/.test(c.name)){window.requestAnimationFrame=raf;res(c);return 0;}return raf(c);};});let T=performance.now();
const one=async n=>{window.requestAnimationFrame=()=>0;try{return await one1(n);}finally{window.requestAnimationFrame=raf;}};
const one1=async(name)=>{wait();const J=[],Q=[],n=130;console.warn('MARK '+name);await sl(60);const t0=performance.now();for(let i=0;i<n;i++){const a=performance.now();T=Math.max(T+17,a+17);const q=gl.createQuery();gl.beginQuery(35007,q);cb(T);gl.endQuery(35007);Q.push(q);J.push(performance.now()-a);if(i%6===5)await new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0);});}wait();const e=((performance.now()-t0)/n).toFixed(1);console.warn('MARK end '+n+' | time '+e+' js '+med(J)+' calls '+r.info.render.calls);await sl(300);const G=Q.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);for(const q of Q)gl.deleteQuery(q);return e+' gpu '+med(G)+' (js '+med(J)+')';};
const both=async n=>{out[n]=await one(n);};
const T0=g.scene,big=[];const vis=async(n,f,u)=>{f();await sl(400);await both(n);u();await sl(200);};
gl.getExtension('EXT_disjoint_timer_query_webgl2');
const mats=()=>{const s=new Set();for(const p of g.BT.pages)for(const w in p.mesh)s.add(p.mesh[w].material);return[...s];};const keep=mats().map(m=>[m,m.onBeforeCompile,m.customProgramCacheKey]);
const variant=async(n,f)=>{for(const[m,o,k]of keep){m.onBeforeCompile=(sh,re)=>{o.call(m,sh,re);f(sh);};m.customProgramCacheKey=()=>k()+n;m.needsUpdate=true;}await sl(1500);await both(n);for(const[m,o,k]of keep){m.onBeforeCompile=o;m.customProgramCacheKey=k;m.needsUpdate=true;}await sl(300);};
const sizes=async n=>{for(const pr of[1.5,.75,.25]){g.fixPR(pr);await sl(300);await both(n+' @'+pr);}g.fixPR(1.5);await sl(300);};
await sizes('batches');{const k=r.shadowMap.render;await vis('batches, no shadow redraw',()=>r.shadowMap.render=()=>{},()=>r.shadowMap.render=k);}
await variant('no pictures',s=>{s.fragmentShader=s.fragmentShader.replace(/vec4 px = atPic[^;]*;/,'vec4 px = vec4( 1. );');});
await variant('plain colour',s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>','').replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','');});
await variant('empty shader',s=>{s.fragmentShader='void main(){gl_FragColor=vec4(.2);}';});
await sizes('batches again');
g.BT.bypass(true);await sl(2500);await sizes('old way');g.BT.bypass(false);S.paused=false;raf(cb);return out;})()
