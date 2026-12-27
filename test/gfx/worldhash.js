// Seeded-world fingerprint: must be IDENTICAL on main and on the graphics branch (same save, same city, same multiplayer rooms).
(()=>{const g=__game;const h=s=>{let x=2166136261>>>0;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)>>>0;}return ('0000000'+x.toString(16)).slice(-8);};
const f=v=>(+v).toFixed(2);const P=p=>p&&p.x!==undefined?f(p.x)+','+f(p.z):'-';
const defs={
 obstacles:()=>g.obstacles.map(o=>f(o.x)+','+f(o.z)+','+f(o.r)).join(';'),
 lamps:()=>g.lamps.map(l=>P(l.pos)).join(';'),
 soundCamps:()=>g.soundCamps.map(c=>P(c.pos)).join(';'),
 masters:()=>g.masters.map(m=>P(m.pos||(m.g&&m.g.position))).join(';'),
 pads:()=>g.pads.map(p=>P(p.pos||p)).join(';'),
 artCarTypes:()=>g.artCars.map(v=>String(v.type||v.name||'?')).join(';'),
 ramps:()=>g.ramps.map(r=>P(r.pos||r)).join(';'),
 givers:()=>Object.keys(g.GIVERS).join(';')};
const out={},all=[];for(const k in defs){let s;try{s=defs[k]();}catch(e){s='ERR '+e.message;}all.push(s);out[k]=s.startsWith('ERR')?s:h(s)+' ('+s.split(';').length+')';}out.ALL=h(all.join('|'));return out;})()
