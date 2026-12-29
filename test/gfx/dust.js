// Dust, exhaust and weather by the clock, not by the picture, and never under a roof. Run: BATCH=nightA EVAL_FILE=dust.js ONLY=man test/gfx/run.sh
// Plays 4 seconds of walking and riding in steps of 1/30 s and of 1/120 s and counts what was born. The two numbers must be about the same.
(async()=>{const g=__game,S=g.state,P=g.P,sl=ms=>new Promise(r=>setTimeout(r,ms)),out={};if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();
g.clearAir();S.landed=true;if(!S.quest)S.quest=1;g.setWanted(0);S.time=13;S.nextStorm=S.nextRain=S.time+50;S.dust=S.dustTarget=S.rain=S.rainTarget=0;
const find=n=>{let r;g.scene.traverse(o=>{if(!r&&o.name===n)r=o});return r},puffs=find('puffs'),jets=find('flame jets'),
// born since the last look, near Phoenix or what Phoenix rides (the traffic makes dust as well)
seen=new Map(),born=(o,k,at,where,r)=>{const a=o.geometry.attributes[k].array,was=seen.get(o)||a.slice();seen.set(o,a.slice());const w=o.geometry.attributes[where].array,p=(P.vehicle||P).pos;let n=0;for(let i=0;i<a.length;i+=4)if(a[i+at]!==was[i+at]&&Math.hypot(w[i]-p.x,w[i+2]-p.z)<r)n++;return n};
const play=(dt,sec,each)=>{let a=0,b=0;const c0=g.VFX.CLOCK.value;born(puffs,'iP',3,'iP',4);born(jets,'iA',1,'iB',12);for(let t=0;t<sec-1e-6;t+=dt){each&&each(t);g.step(1,dt);a+=born(puffs,'iP',3,'iP',4);b+=born(jets,'iA',1,'iB',12);}return{puffs:a,jets:b,clock:+(g.VFX.CLOCK.value-c0).toFixed(2)}};
const key=(c,on)=>{g.keys[c]=!!on};
S.paused=false;
for(const dt of[1/30,1/120]){const n=' at '+Math.round(1/dt)+' a second';
  P.pos.set(60,0,-150);P.vel.set(0,0,0);key('KeyW',1);out['walk outside'+n]=play(dt,4);key('KeyW',0);
  const c=g.CLUBS._test.list[0],p=g.CLUBS._test.toWorld(c,0,0,1);P.pos.set(p.x,0,p.z);play(1/60,1.5);
  let turn=0;out['walk in a club'+n]=Object.assign(play(dt,4,t=>{const k=Math.floor(t*1.5)%2;key('KeyW',!k);key('KeyS',k);turn=Math.max(turn,Math.hypot(P.vel.x,P.vel.z))}),{speed:+turn.toFixed(1),under:+g.TENTS.light.toFixed(2)});key('KeyW',0);key('KeyS',0);
  S.rain=S.rainTarget=1;S.rainEnd=S.time+5;S.dust=S.dustTarget=.6;S.stormEnd=S.time+50;play(1/60,.5);const w=()=>['rain','splashes','sand','blown sand'].map(n=>find(n)).filter(Boolean).map(o=>o.name+' '+(o.visible?o.material.uniforms.uHow?o.material.uniforms.uHow.value.z.toFixed(2):'on':'off')).join(', ');out['weather in the club'+n]=w();
  P.pos.set(60,0,-150);const door=[];let last=null;for(let t=0;t<1;t+=1/60){g.step(1,1/60);const m=find('rain'),r=m.visible?m.material.uniforms.uHow.value.z:0;if(last!==null)door.push(Math.abs(r-last));last=r;}out['weather outside'+n]=w()+', biggest step from one picture to the next '+Math.max(...door).toFixed(2);S.rain=S.rainTarget=0;S.dust=S.dustTarget=0;S.stormEnd=0;
  const v=g.vehicles.find(v=>v.kind==='bike'&&!v.driven);P.pos.set(v.pos.x+2,0,v.pos.z);play(1/60,.4);g.enterVehicle(v);v.pos.set(60,0,-150);play(1/60,.3);key('KeyW',1);out['bike'+n]=Object.assign(play(dt,4),{on:P.vehicle===v});key('KeyW',0);v.pos.set(60,0,-150);v.turbo={ph:'charge',t:-9,vy:0,pitch:0,bank:0,air:0,tricks:0,trick:null,trickCd:0,rx:0,ry:0,rz:0};out['turbo'+n]=play(dt,2);v.turbo=null;v.pos.y=0;g.exitVehicle();play(1/60,.5);}
// the fires go out
const b=S.time;for(const h of[.5,3,8,9.5]){g.setBurns(b-h,b-h);await sl(200);for(let i=0;i<40;i++)g.step(1,.1);out['fires '+h+' h after they were lit']=[g.manFire.intensity.toFixed(2),g.templeFire.intensity.toFixed(2),'burning: '+g.manFire.alive+' '+g.templeFire.alive].join(' ');}
g.setBurns(1e9,1e9);return out})()
