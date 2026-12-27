(async()=>{const g=__game,r=g.renderer;const out={};
const sizes={};let canv=0,bytes=0,n=0;const seen=new Set();g.scene.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms)for(const k of ['map','emissiveMap','normalMap','alphaMap','roughnessMap','aoMap']){const t=m[k];if(t&&t.image&&!seen.has(t)){seen.add(t);const w=t.image.width||0,h=t.image.height||0;const key=w+'x'+h+(t.isCanvasTexture?' canvas':' file');sizes[key]=(sizes[key]||0)+1;if(t.isCanvasTexture)canv++;bytes+=w*h*4*(t.generateMipmaps?1.33:1);n++;}}});
out.texSizes=Object.entries(sizes).sort((a,b)=>b[1]-a[1]).slice(0,16).map(e=>e.join(' ×'));out.sceneTextures=n;out.canvasTex=canv;out.texMB=Math.round(bytes/1048576);out.mem=r.info.memory;
// which top-level groups own the most meshes
const own={};for(const c of g.scene.children){let m=0,vis=0;c.traverse(o=>{if(o.isMesh){m++;}});if(m>40)own[(c.name||c.type)+'#'+c.id]=m;}
out.bigGroups=Object.entries(own).sort((a,b)=>b[1]-a[1]).slice(0,12);
out.sceneChildren=g.scene.children.length;
let sk=0,skVis=0;g.scene.traverse(o=>{if(o.isSkinnedMesh)sk++;});out.skinned=sk;
out.artCars=g.artCars.length;out.vehicles=g.vehicles.length;out.cyclists=g.cyclists.length;
out.heap=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null;
return out;})()
