// Which obstacles and ramps move by themselves, and a fingerprint of all the others.
(async()=>{const g=__game,f=v=>(+v).toFixed(2),h=s=>{let x=2166136261>>>0;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)>>>0;}return x.toString(16);};
const snap=()=>({o:g.obstacles.map(o=>f(o.x)+','+f(o.z)+','+f(o.r)),r:g.ramps.map(r=>{const p=r.pos||r;return f(p.x)+','+f(p.z);})});
const A=snap(),mv={o:new Set(),r:new Set()};for(let k=0;k<6;k++){await new Promise(q=>setTimeout(q,1500));const B=snap();for(const c of['o','r'])B[c].forEach((s,i)=>{if(s!==A[c][i])mv[c].add(i);});}
const out={};for(const c of['o','r']){out[c+' count']=A[c].length;out[c+' moving']=[...mv[c]].length+': '+[...mv[c]].sort((a,b)=>a-b).slice(0,60).join(' ');out[c+' chunks']=[];for(let i=0;i<A[c].length;i+=c==='o'?2500:10)out[c+' chunks'].push(h(A[c].slice(i,i+(c==='o'?2500:10)).filter((s,j)=>!mv[c].has(i+j)).join(';')));out[c+' chunks']=out[c+' chunks'].join(' ');}
return out;})()
