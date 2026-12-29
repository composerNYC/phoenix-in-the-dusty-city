// The crews of the art cars are carried along as one piece between two steps of their animation (game.js, riding). This works out
// where every fifth bone puts the skin, as sent to the graphics card, then does the same the long way, and prints the largest
// difference in metres, seen from the car (a far car itself is brought up to date every second or third frame, walk.js). Run: EVAL_FILE=riders.js test/gfx/run.sh
(async()=>{const g=window.__game,S=g.state,sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};
const T=(await import('https://cdn.jsdelivr.net/npm/three@0.170.0/+esm')),A=new T.Matrix4(),B=new T.Matrix4();
const I=new T.Matrix4(),pose=(mesh,i)=>{const k=mesh.skeleton;return A.copy(I).multiply(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(B.fromArray(k.boneMatrices,i*16)).elements.slice();};
if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();S.landed=true;if(S.quest===0)S.quest=1;S.time=13;S.nextStorm=S.nextRain=1e9;S.dust=S.rain=0;g.clearAir();g.P.pos.set(0,0,80);g.cam(0,.12,9);await sl(3000);
let worst=0,n=0,parts=0;
for(let t=0;t<40;t++){await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
  for(const v of g.vehicles){if(v.kind!=='art'||!v.g.visible)continue;for(const c of v.crew){if(!c.g.visible||!c.model._ride)continue;const m=c.model,sk=m._ride.map(q=>q[0]).filter(o=>o.isSkinnedMesh&&o.skeleton.boneTexture);
    if(!sk.length||m._skin!==false)continue;const was=[];I.copy(v.g.matrixWorld).invert();for(const o of sk)for(let i=0;i<o.skeleton.bones.length;i+=5)was.push(pose(o,i));const at=m._ride.map(q=>A.multiplyMatrices(I,q[0].matrixWorld).elements.slice());
    if(m._pose)continue;T.Object3D.prototype.updateMatrixWorld.call(v.g,true);I.copy(v.g.matrixWorld).invert();let w=0;for(const o of sk)T.Skeleton.prototype.update.call(o.skeleton);
    let j=0;for(const o of sk)for(let i=0;i<o.skeleton.bones.length;i+=5){const a=was[j++],b=pose(o,i);for(let e=12;e<15;e++)w=Math.max(w,Math.abs(a[e]-b[e]));}
    m._ride.forEach((q,k)=>{parts++;const b=A.multiplyMatrices(I,q[0].matrixWorld).elements;for(let e=0;e<16;e++)w=Math.max(w,Math.abs(at[k][e]-b[e]));});
    n++;if(w>worst){worst=w;out.where=v.name;}}}}
out.compared=n;out.parts=parts;out.worst=worst;
return out;})()
