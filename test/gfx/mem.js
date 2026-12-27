// What holds the graphics memory: after loading, after eight places, and after coming home. Prints the batches' pages, how much of them can be let go, the picture arrays, three.js' own buffers and textures.
(async()=>{const g=__game,S=g.state,r=g.renderer,sl=ms=>new Promise(q=>setTimeout(q,ms)),out={};g.settings.gfx='high';g.applySettings();g.fixPR(1.5);g.clearAir();S.landed=true;if(S.quest===0)S.quest=1;S.nextStorm=S.nextRain=1e9;S.time=13;
const snap=()=>{const o=g.BT?g.BT.stats():{};let bytes=0;const seen=new Set();let gone=0,kept=0;g.GFX.scene.traverse(m=>{const G=m.geometry;if(!G||seen.has(G))return;seen.add(G);if(G._bt)for(const k in G._bt.k){const e=G._bt.k[k];if(e)G._gone?gone+=e.nv:kept+=e.nv;}});
 let tex=0;const T=new Set(),add=t=>{if(!t||!t.isTexture||T.has(t))return;T.add(t);const p=r.properties.get(t);if(!p.__webglTexture)return;const im=t.image;if(im&&im.width)tex+=im.width*im.height*(im.depth||1)*4*1.33;};
 g.GFX.scene.traverse(m=>{for(const q of Array.isArray(m.material)?m.material:[m.material])if(q)for(const k in q)add(q[k]);});
 return{pages:o.pages,shapes:o.shapes,Mverts:o.verts&&+(o.verts/1e6).toFixed(1),permanent:+(gone/1e6).toFixed(1),kept:+(kept/1e6).toFixed(1),arraysMB:o.pictures&&o.pictures.mb,arrays:o.pictures&&o.pictures.arrays,textures:r.info.memory.textures,sceneTexMB:Math.round(tex/1e6),geometries:r.info.memory.geometries};};
out.start=snap();const at=(h,d)=>[Math.sin(h/12*Math.PI*2)*d,-Math.cos(h/12*Math.PI*2)*d];
const P=[[0,80],at(4.25,335),at(3.5,262),[g.TEMPLE.x+6,g.TEMPLE.z+46],at(6,300),at(8,380),at(9.5,300),at(2.2,420),[0,80]];
for(const [x,z] of P){g.P.pos.set(x,0,z);await sl(3500);}out.end=snap();return out;})()
