// Where does Phoenix's crest stand above the hair? (metres; near 0 is right)
(async()=>{const g=__game,c=g.player||g.P.char||g.P.c;let ch=c;if(!ch){g.GFX.scene.traverse(o=>{const u=o.userData.char;if(u&&u.bird&&!ch)ch=u;});}
ch.g.updateMatrixWorld(true);const out=[];const V=ch.g.position.constructor;const meshes=[];ch.model.traverse(x=>{if(x.isMesh)meshes.push([x.name,x.visible,x.isSkinnedMesh]);});
let hm=null;ch.model.traverse(x=>{if(x.isMesh&&/Head/.test(x.name)&&!hm)hm=x;});const p=new V();let top=-9,n=hm.geometry.attributes.position.count;for(let i=0;i<n;i++){hm.getVertexPosition(i,p);p.applyMatrix4(hm.matrixWorld);top=Math.max(top,p.y);}
for(const k of ch.crest){k.f.getWorldPosition(p);const a=p.clone();const b=new V(0,1,0).applyMatrix4(k.f.matrixWorld);out.push({base:a.toArray().map(x=>+x.toFixed(2)),tip:b.toArray().map(x=>+x.toFixed(2)),par:k.f.parent&&k.f.parent.name});}
return{meshes,headTop:+top.toFixed(2),pos:ch.g.position.toArray(),crest:out};})()
