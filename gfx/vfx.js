// gfx/vfx.js — billboards (glows, flares, smoke, dust, floating signs) drawn together.
// A THREE.Sprite is one draw call, and the city shows more than a hundred at once. Here every sprite that can share a draw is
// collected while the scene is culled and drawn as one instance of a quad: one draw for things that add light, one for things
// that cover what is behind them. The Sprite objects stay exactly as they are (move, hide, fade, recolor or remove them); only
// the drawing changes. New effects can also draw billboards without any Sprite: see glow() and quad() below.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const AT = 1024, PAD = 3;
let X = null, root = null, off = false, ready = false, cv = null, cx = null, tex = null, dirty = false, shelfX = PAD, shelfY = PAD, shelfH = 0;
const cells = new Map(), free = [], own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const VS = `attribute vec3 iPos;attribute vec4 iSize;attribute vec4 iCol,iCell;varying vec2 vUvA;varying vec4 vC;varying float vFogOn,vSoft;
#include <common>
#include <fog_pars_vertex>
void main(){vec4 mvPosition=viewMatrix*vec4(iPos,1.);vec2 a=position.xy*iSize.xy;float c=cos(iSize.z),s=sin(iSize.z);mvPosition.xy+=vec2(c*a.x-s*a.y,s*a.x+c*a.y);
gl_Position=projectionMatrix*mvPosition;vUvA=iCell.xy+uv*iCell.zw;vC=iCol;vFogOn=iSize.w;vSoft=min(.7,min(iSize.x,iSize.y)*.3);
#include <fog_vertex>
}`;
const FS = `uniform sampler2D map,tDepth;uniform vec4 uDep;varying vec2 vUvA;varying vec4 vC;varying float vFogOn,vSoft;
float zOf(float d){return uDep.z*uDep.w/(uDep.w-d*(uDep.w-uDep.z));}
#include <common>
#include <fog_pars_fragment>
void main(){gl_FragColor=texture2D(map,vUvA)*vC;
// fades where it meets a surface instead of being cut by it (the depth of the picture before this one, gfx/post.js)
if(uDep.x>0.)gl_FragColor.a*=clamp((zOf(texture2D(tDepth,gl_FragCoord.xy*uDep.xy).x)-zOf(gl_FragCoord.z))/vSoft+.15,0.,1.);
vec3 raw=gl_FragColor.rgb;
#include <fog_fragment>
gl_FragColor.rgb=mix(raw,gl_FragColor.rgb,vFogOn);}`;
const DEP = { tDepth: { value: null }, uDep: { value: new THREE.Vector4(0, 0, 1, 2) } };
// t: the depth texture of the picture, w x h pixels; null = hard edges
export function depth(t, w, h, near, far) { DEP.tDepth.value = t; if (t) DEP.uDep.value.set(1 / w, 1 / h, near, far); else DEP.uDep.value.set(0, 0, 1, 2); }
class Batch {
  constructor(blending, order) {
    this.n = 0; this.cap = 0; this.sort = blending === THREE.NormalBlending; this.items = [];
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); this.grow(256);
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]), vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending, fog: true });
    m.onBeforeCompile = sh => { X.fxUniforms(sh); Object.assign(sh.uniforms, DEP); }; m.userData.fxWrapped = true; m.uniforms.map.value = tex;
    this.mesh = new THREE.Mesh(g, m); this.mesh._vfx = this; this.mesh.name = 'billboards'; this.mesh.renderOrder = order; this.mesh.raycast = () => { }; this.mesh.matrixAutoUpdate = false; root.add(this.mesh); this.mesh.updateMatrixWorld(true);
  }
  grow(c) { const old = this.at; this.at = {}; for (const [k, n] of [['iPos', 3], ['iSize', 4], ['iCol', 4], ['iCell', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(c * n), n); a.setUsage(THREE.DynamicDrawUsage); if (old) a.array.set(old[k].array); this.at[k] = a; this.geo.setAttribute(k, a); } this.cap = c; this.geo._maxInstanceCount = undefined; if (old) this.geo.dispose(); }
  add(x, y, z, w, h, rot, r, g, b, a, cell, fog) {
    if (this.n >= this.cap) this.grow(this.cap * 2); const i = this.n++, A = this.at, P = A.iPos.array, S = A.iSize.array, C = A.iCol.array, U = A.iCell.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; const k = i * 4; S[k] = w; S[k + 1] = h; S[k + 2] = rot; S[k + 3] = fog ? 1 : 0; C[k] = r; C[k + 1] = g; C[k + 2] = b; C[k + 3] = a; U[k] = cell[0]; U[k + 1] = cell[1]; U[k + 2] = cell[2]; U[k + 3] = cell[3];
  }
  // called by the culling test when the batch itself comes up: everything has been collected
  flush() {
    const n = this.n; this.last = n; this.n = 0; if (!n) return false; if (this.sort && n > 1) this.backToFront(n);
    this.geo.instanceCount = n; for (const k in this.at) { const a = this.at[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } if (dirty) { tex.needsUpdate = true; dirty = false; } return true;
  }
  backToFront(n) {
    const c = X.camera.matrixWorldInverse.elements, P = this.at.iPos.array, ix = []; for (let i = 0; i < n; i++) ix.push([c[2] * P[i * 3] + c[6] * P[i * 3 + 1] + c[10] * P[i * 3 + 2], i]); ix.sort((a, b) => a[0] - b[0]);
    for (const k in this.at) { const a = this.at[k], s = a.itemSize, src = a.array.slice(0, n * s); for (let j = 0; j < n; j++) a.array.set(src.subarray(ix[j][1] * s, ix[j][1] * s + s), j * s); }
  }
}
let add = null, alpha = null;
// a picture that is thrown away gives its place back, for the next one of the same size (speech bubbles and signs mostly are)
function gone(ev) { const t = ev.target, e = cells.get(t); t.removeEventListener('dispose', gone); cells.delete(t); if (e && !e.no) free.push({ x: e.x, y: e.y, w: e.w, h: e.h }); }
function listen(t) { if (!cells.has(t)) t.addEventListener('dispose', gone); }
// a picture's place in the shared sheet: [u, v, width, height], or null when it can't go in
export function cell(t) {
  let e = cells.get(t); if (e && e.v === t.version) return e.uv; if (e && (e.no || e.edits > 2)) return null;
  const im = t.image; if (!im || !im.width || im.width > 512 || im.height > 256 || t.repeat.x !== 1 || t.repeat.y !== 1 || t.offset.x || t.offset.y || t.rotation) { listen(t); cells.set(t, { no: true, v: -1 }); return null; }
  if (e && (e.w !== im.width || e.h !== im.height)) return null; const w = im.width, h = im.height;
  if (!e) { const k = free.findIndex(q => q.w === w && q.h === h); if (k >= 0) { e = free.splice(k, 1)[0]; e.edits = 0; listen(t); cells.set(t, e); } }
  if (!e) { if (shelfX + w + PAD > AT) { shelfX = PAD; shelfY += shelfH + PAD * 2; shelfH = 0; } if (shelfY + h + PAD > AT) { listen(t); cells.set(t, { no: true, v: -1 }); return null; } listen(t); e = { x: shelfX, y: shelfY, w, h, edits: 0 }; shelfX += w + PAD * 2; shelfH = Math.max(shelfH, h); cells.set(t, e); } else e.edits++;
  cx.clearRect(e.x, e.y, w, h); cx.drawImage(im, e.x, e.y); e.v = t.version; dirty = true; e.uv = [(e.x + .5) / AT, 1 - (e.y + h - .5) / AT, (w - 1) / AT, (h - 1) / AT]; return e.uv;
}
// A sprite that passed the culling test. true: three.js draws it itself. false: it is in a batch.
export function push(o) {
  if (off || !ready) return true; const m = o.material; if (!m.map || m.alphaMap || m.depthWrite || !m.depthTest || !m.transparent || !m.sizeAttenuation || m.alphaTest > 0 || o.renderOrder !== 0 || o.center.x !== .5 || o.center.y !== .5 || own(o, 'onBeforeRender') || own(m, 'onBeforeCompile')) return true;
  const B = m.blending === THREE.AdditiveBlending ? add : m.blending === THREE.NormalBlending ? alpha : null; if (!B) return true; if (m.opacity <= .001) return false;
  if (m.map !== X.glowMap && m.map.colorSpace !== THREE.SRGBColorSpace) return true; const c = cell(m.map); if (!c) return true;
  const e = o.matrixWorld.elements, k = m.color; B.add(e[12], e[13], e[14], Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), m.rotation, k.r, k.g, k.b, m.opacity, c, m.fog); return false;
}
export const isBatch = o => o._vfx;
export function begin() { if (add) { add.n = 0; alpha.n = 0; for (const f of queue) f(); } }
const queue = [];
// For new effects. each(fn): fn runs once per draw of the scene and may call glow() and quad() as often as it likes.
// glow(x,y,z,size,THREE.Color,strength): a soft round light. quad(x,y,z,w,h,THREE.Color,alpha,texture,{add,rot,fog}): any picture (canvas up to 512x256).
export function each(fn) { queue.push(fn); return () => { const i = queue.indexOf(fn); if (i >= 0) queue.splice(i, 1); }; }
export function glow(x, y, z, size, col, k = 1) { if (add) add.add(x, y, z, size, size, 0, col.r, col.g, col.b, k, cell(X.glowMap), true); }
export function quad(x, y, z, w, h, col, a, t, o = {}) { const c = add && cell(t); if (c) (o.add ? add : alpha).add(x, y, z, w, h, o.rot || 0, col.r, col.g, col.b, a, c, o.fog !== false); }
// ctx: { scene root to put the batches in, camera, glowMap, fxUniforms }
export function init(ctx) {
  X = ctx; root = ctx.root; cv = document.createElement('canvas'); cv.width = cv.height = AT; cx = cv.getContext('2d'); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.name = 'billboard sheet';
  alpha = new Batch(THREE.NormalBlending, 0); add = new Batch(THREE.AdditiveBlending, 1); cell(X.glowMap); ready = true;
}
export function bypass(v) { off = v; }
export const stats = () => ({ add: add && add.last, alpha: alpha && alpha.last, pictures: cells.size });
