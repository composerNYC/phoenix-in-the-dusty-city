// gfx/walk.js: which top-level things have their matrices looked at in a frame, and why
(async()=>{const g=__game,S=g.state;S.landed=true;if(S.quest===0)S.quest=1;g.clearAir();S.time=13;g.P.pos.set(0,0,80);g.cam(0,.12,9);await new Promise(r=>setTimeout(r,12000));const C={},N={},cp=g.camera.position;let n=0;
for(const c of g.scene.children){if(!c.visible||!c._w)continue;n++;const w=c._w;let k=0;c.traverseVisible(()=>k++);const gap=w.next-w.f,why=(w.mover?'mover'+w.mover:w.dyn?'dyn':w.keep?'keep':w.r===-2?'spread':w.r<0?'unmeasured':'still')+(w.still>12?'':' young')+' looks every '+gap;C[why]=(C[why]||0)+1;N[why]=(N[why]||0)+k;}
return{n,stats:g.WALK.stats(),why:Object.keys(C).sort((a,b)=>N[b]-N[a]).map(k=>C[k]+' things '+N[k]+' nodes: '+k)};})()
