(async()=>{const g=__game,S=g.state;const sl=ms=>new Promise(r=>setTimeout(r,ms));
if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;g.P.pos.set(0,0,80);S.time=13;await sl(2500);
const W=innerWidth,H=innerHeight;const rects=[];const names=[];
for(const el of document.querySelectorAll('.hud,#mm,#tl>*,#tr')){const r=el.getBoundingClientRect();const cs=getComputedStyle(el);if(r.width<4||r.height<4||cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<.05)continue;if(el.classList.contains('hud')&&(el.id==='tl'||el.id==='crosshair'))continue;rects.push(r);names.push((el.id||el.className)+' '+Math.round(r.width)+'x'+Math.round(r.height));}
// union area on a coarse grid
const G=4;let on=0,tot=0;for(let y=0;y<H;y+=G)for(let x=0;x<W;x+=G){tot++;for(const r of rects){if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom){on++;break;}}}
const res=performance.getEntriesByType('resource');let bytes=0,ext=0,extN=0;const by={};for(const e of res){const b=e.transferSize||e.encodedBodySize||0;bytes+=b;const u=new URL(e.name);const k=u.host===location.host?(u.pathname.split('/')[1]==='assets'?'assets':'code'):u.host;by[k]=(by[k]||0)+b;if(u.host!==location.host){ext+=b;extN++;}}
return {win:[W,H],hudCoverPct:+(on/tot*100).toFixed(1),hudParts:names,resources:res.length,totalMB:+(bytes/1048576).toFixed(2),byHostKB:Object.fromEntries(Object.entries(by).map(([k,v])=>[k,Math.round(v/1024)])),externalRequests:extN};})()
