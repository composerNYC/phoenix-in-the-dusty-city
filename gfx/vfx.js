// gfx/vfx.js — billboards (glows, flares, smoke, dust, floating signs) drawn together.
// A THREE.Sprite is one draw call, and the city shows more than a hundred at once. Here every sprite that can share a draw is
// collected while the scene is culled and drawn as one instance of a quad: one draw for things that add light, one for things
// that cover what is behind them. The Sprite objects stay exactly as they are (move, hide, fade, recolor or remove them); only
// the drawing changes. New effects can also draw billboards without any Sprite: see glow() and quad() below.
// Moving things that nobody has to push (dust, embers, fireworks, confetti, rain, blown sand) are further down: each kind is one draw, each
// piece is written once when it is born, and the card works out the rest from CLOCK. CLOCK follows the game's own time (tick), so it
// stops in the pause menu and slows down when time is stretched.
//   puff({x,y,z,vx,vy,vz,size,to,life,a,r,g,b,late})   a soft lump of dust or mist that takes the light of the hour. No r,g,b: playa dust
//   ember(x,y,z,vx,vy,vz,life,size)                    a glowing speck that rides up and cools from yellow to red
//   spark(x,y,z,vx,vy,vz,life,color,kind)              a streak of light: 0 firework, 1 willow (long gold tail), 2 a plain spark
//   confetti(x,y,z,vx,vy,vz,life,color,floor)          a slip of paper that flutters and lies down
//   weather({rain, sand})                              streaks of rain with splashes, sand that races by
//   beam(kind)                                         a material for a line of light: hot core, soft body, dust drifting through it
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { AIR, E, q } from './look.js?v=8';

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

// ================================================================ things that move by themselves
export const eye = () => X && X.camera.matrixWorldInverse;
export const CLOCK = { value: 100 };
export const air = sh => { X.fxUniforms(sh); Object.assign(sh.uniforms, DEP); };   // haze, pools and depth for a hand-written shader
const rnd = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
// four heaps of soft lumps, seen from the front: r, g = which way the surface leans, b = its thickness, a = where it ends
let puffTex = null;
export function puffPicture() {
  if (puffTex) return puffTex; const S = 192, N = S * 2, out = new Uint8Array(N * N * 4); let s = 40961; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let v = 0; v < 4; v++) {
    const h = new Float32Array(S * S), a = new Float32Array(S * S), n = 15 + v * 2;
    for (let i = 0; i < n; i++) { const an = r() * TAU, d = Math.sqrt(r()) * S * (i < 4 ? .12 : .27), x = S / 2 + Math.cos(an) * d, y = S / 2 + Math.sin(an) * d, R = S * (i < 4 ? .17 + r() * .06 : .075 + r() * .085), z = i < 4 ? 0 : (r() - .3) * R * .8;
      for (let py = Math.max(1, y - R | 0); py < Math.min(S - 1, y + R); py++) for (let px = Math.max(1, x - R | 0); px < Math.min(S - 1, x + R); px++) { const q2 = ((px - x) ** 2 + (py - y) ** 2) / (R * R); if (q2 >= 1) continue; const k = py * S + px, H = z + R * Math.sqrt(1 - q2); if (H > h[k]) h[k] = H; a[k] = 1 - (1 - a[k]) * (1 - Math.pow(1 - q2, 1.3)); } }
    const blur = (f, w) => { const t = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let m = 0, c = 0; for (let k = -w; k <= w; k++) { const q2 = x + k; if (q2 >= 0 && q2 < S) { m += f[y * S + q2]; c++; } } t[y * S + x] = m / c; } for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) { let m = 0, c = 0; for (let k = -w; k <= w; k++) { const q2 = y + k; if (q2 >= 0 && q2 < S) { m += t[q2 * S + x]; c++; } } f[y * S + x] = m / c; } };
    blur(h, 2); blur(h, 2); blur(a, 2); const ox = (v % 2) * S, oy = (v >> 1) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, o = ((oy + y) * N + ox + x) * 4, at = (X_, Y_) => h[clamp(Y_, 0, S - 1) * S + clamp(X_, 0, S - 1)]; let nx = (at(x - 2, y) - at(x + 2, y)) / 4, ny = (at(x, y - 2) - at(x, y + 2)) / 4; const l = Math.hypot(nx, ny, 1); out[o] = 127.5 + 127.5 * nx / l; out[o + 1] = 127.5 + 127.5 * ny / l; out[o + 2] = clamp(h[k] / (S * .24), 0, 1) * 255; out[o + 3] = clamp(a[k], 0, 1) * 255; }
  }
  puffTex = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); puffTex.magFilter = THREE.LinearFilter; puffTex.minFilter = THREE.LinearMipmapLinearFilter; puffTex.generateMipmaps = true; puffTex.needsUpdate = true; puffTex.name = 'puffs'; return puffTex;
}
const QUAD = [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], FAR = new THREE.Sphere(new THREE.Vector3(), 1e9);
function shaded(name, geo, vs, fs, uniforms, o = {}) {
  const { order, ...how } = o, m = new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uT: CLOCK }, uniforms), vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: true }, how)); void order;
  m.onBeforeCompile = air; m.userData.fxWrapped = true; const me = new THREE.Mesh(geo, m); me.name = name; me.frustumCulled = false; me.matrixAutoUpdate = false; me.raycast = () => { }; me.visible = false; root.add(me); return me;
}
// the rows lo..hi changed. The card fetches them the next time the mesh is drawn, and three.js empties the list then, not before: the game may take several steps between two pictures
export const send = (a, lo, hi) => { if (a.updateRanges.length > 24) { a.clearUpdateRanges(); lo = 0; hi = a.count - 1; } a.addUpdateRange(lo * 4, (hi - lo + 1) * 4); a.needsUpdate = true; };
// a ring of pieces: the newest takes the place of the oldest
class Pool {
  constructor(name, cap, names, vs, fs, uniforms, o = {}) {
    this.cap = this.room = cap; this.i = 0; this.end = -1; this.lo = 1e9; this.hi = -1; this.n = names.length; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(QUAD, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = FAR; g.instanceCount = 0;
    this.at = names.map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); for (let i = 0; i < cap; i++) this.at[0].array[i * 4 + 3] = -1e6;
    this.geo = g; this.me = shaded(name, g, vs, fs, uniforms, o); if (o.order !== undefined) this.me.renderOrder = o.order; this.u = this.me.material.uniforms;
  }
  // v: numbers, four per list; the fourth of the first list is when it is born, the fourth of the second how long it lives
  put(v) { if (this.i >= this.room) this.i = 0; const i = this.i++, k = i * 4; for (let j = 0; j < this.n; j++) { const a = this.at[j].array, o = j * 4; a[k] = v[o]; a[k + 1] = v[o + 1]; a[k + 2] = v[o + 2]; a[k + 3] = v[o + 3]; } this.end = Math.max(this.end, v[3] + v[7]); if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (this.geo.instanceCount <= i) this.geo.instanceCount = i + 1; }
  flush() { this.me.visible = this.end > CLOCK.value; if (this.hi < 0) return; for (const a of this.at) send(a, this.lo, this.hi); this.lo = 1e9; this.hi = -1; }
}
const V_ = []; function W() { V_.length = arguments.length; for (let i = 0; i < arguments.length; i++) V_[i] = arguments[i]; return V_; }   // one list for every call, no garbage

// ---------------------------------------------------------------- dust and mist
const PUFF_VS = `
attribute vec4 iP, iV, iS, iC; uniform float uT; uniform vec3 uKey, uLit, uDark, uGlow; uniform vec2 uTint; uniform sampler2D fxLFn; uniform vec4 fxLFw; uniform vec3 fxLFk;
varying vec2 vUvA, vKy; varying vec4 vA, vL, vD;
#include <common>
#include <fog_pars_vertex>
void main() {
  float age = uT - iP.w, k = age / iV.w; if ( k < 0. || k >= 1. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  float seed = iS.w, s = mix( iS.x, iS.y, 1. - ( 1. - k ) * ( 1. - k ) ); vec3 p = iP.xyz + iV.xyz * ( 1. - exp( - 1.5 * age ) ) / 1.5; p.xz += vec2( .55, .18 ) * age * min( 1., s * .5 );
  if ( iC.w < 1.5 ) p.y = max( p.y, s * .26 );   // dust sits on the ground, it does not sink into it
  float r = seed * 6.2832 + ( fract( seed * 7. ) - .5 ) * age * 1.1, C = cos( r ), S = sin( r ); vec4 mvPosition = viewMatrix * vec4( p, 1. ); vec2 q = position.xy * s; mvPosition.xy += vec2( C * q.x - S * q.y, S * q.x + C * q.y ); gl_Position = projectionMatrix * mvPosition;
  float id = floor( fract( seed * 13. ) * 3.99 ); vUvA = ( uv + vec2( mod( id, 2. ), floor( id / 2. ) ) ) * .5;
  vec3 ky = ( viewMatrix * vec4( uKey, 0. ) ).xyz; vKy = vec2( C * ky.x + S * ky.y, - S * ky.x + C * ky.y );
  float back = pow( max( dot( normalize( p - cameraPosition ), uKey ), 0. ), 5. );   // with the sun behind it dust lights up
  vec3 lit = uLit + uGlow * back, dark = uDark + uGlow * back * .5;
  if ( iC.w > .5 ) { lit = iC.rgb * uTint.x; dark = iC.rgb * uTint.y; }
  if ( fxLFk.x > 0. ) { vec2 nu = ( p.xz - fxLFw.xy ) * fxLFw.z; if ( max( abs( nu.x ), abs( nu.y ) ) < .48 ) { vec3 L = texture2D( fxLFn, nu + .5 ).rgb * fxLFk.x; L /= 1. + max( L.r, max( L.g, L.b ) ); lit += L * ( iC.w > .5 ? iC.rgb * .8 : vec3( .50 ) ); dark += L * ( iC.w > .5 ? iC.rgb * .4 : vec3( .22 ) ); } }
  vL = vec4( lit, iS.z * smoothstep( 0., .07, k ) * ( 1. - k ) * ( 1. - k * .35 ) ); vD = vec4( dark, k ); vA = vec4( clamp( s * .30, .06, 1.4 ), smoothstep( .5, 2.2 + s * .5, - mvPosition.z ), 0., 0. );
  #include <fog_vertex>
}`;
const PUFF_FS = `
uniform sampler2D map, tDepth; uniform vec4 uDep; varying vec2 vUvA, vKy; varying vec4 vA, vL, vD;
#include <common>
#include <fog_pars_fragment>
float zOf( float d ) { return uDep.z * uDep.w / ( uDep.w - d * ( uDep.w - uDep.z ) ); }
void main() {
  vec4 t = texture2D( map, vUvA ); float cut = vD.w * .45, a = smoothstep( cut, cut + .55, t.a ) * vL.w * vA.y; if ( a < .004 ) discard;
  float k = smoothstep( -.45, .85, dot( t.rg * 2. - 1., vKy ) + .18 ); k = mix( k, smoothstep( .36, .64, k ), .45 );
  gl_FragColor = vec4( mix( vD.rgb, vL.rgb, k ) * ( .92 + .16 * t.b ), 1. );
  #include <fog_fragment>
  if ( uDep.x > 0. ) a *= clamp( ( zOf( texture2D( tDepth, gl_FragCoord.xy * uDep.xy ).x ) - zOf( gl_FragCoord.z ) ) / vA.x + .1, 0., 1. );
  gl_FragColor.a = a;
}`;
let puffs = null, sparks = null, papers = null;
export function puff(o) { if (!puffs) return; const own_ = o.r !== undefined; puffs.put(W(o.x, o.y || 0, o.z, CLOCK.value + (o.late || 0), o.vx || 0, o.vy || 0, o.vz || 0, o.life || 1.5, o.size || 1, o.to || (o.size || 1) * 2.4, o.a === undefined ? .4 : o.a, rnd(), own_ ? o.r : 1, own_ ? o.g : 1, own_ ? o.b : 1, (own_ ? 1 : 0) + (o.air ? (own_ ? 1 : 2) : 0))); }

// ---------------------------------------------------------------- sparks: embers and fireworks
const SPARK_VS = `
attribute vec4 iP, iV, iC; uniform float uT, uPx; varying vec2 vU; varying vec4 vC; varying float vL;
#include <common>
#include <fog_pars_vertex>
vec3 at( float t, float drag, float g ) { t = max( t, 0. ); float e = ( 1. - exp( - drag * t ) ) / drag; return iP.xyz + iV.xyz * e - vec3( 0., g * ( t - e ) / drag, 0. ); }
void main() {
  float age = uT - iP.w, k = age / iV.w; if ( k < 0. || k >= 1. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  float kind = floor( iC.w ), size = fract( iC.w ) * 2., drag = kind < .5 ? 1.35 : kind < 1.5 ? 1.05 : kind < 2.5 ? .7 : .35, g = kind < .5 ? 6.5 : kind < 1.5 ? 5. : kind < 2.5 ? 9. : -.6, tail = kind < .5 ? .16 : kind < 1.5 ? .55 : kind < 2.5 ? .05 : .07;
  vec3 p1 = at( age, drag, g ), p0 = at( age - tail * ( .4 + .6 * k ), drag, g );
  if ( kind > 2.5 ) { float s = iP.x + iP.z * 3.; vec3 w = vec3( sin( age * 2.3 + s * 5. ), 0., cos( age * 1.9 + s * 7. ) ) * age * .55; p1 += w; p0 += w * .97; size *= .45; }
  vec4 a = viewMatrix * vec4( p0, 1. ), b = viewMatrix * vec4( p1, 1. ), mvPosition = b; vec2 d = b.xy - a.xy; float l = length( d ), w = max( size, - b.z * uPx ); vec2 dir = l > 1e-4 ? d / l : vec2( 0., 1. );
  mvPosition.xyz = mix( a.xyz, b.xyz, uv.y ); mvPosition.xy += dir * ( uv.y - .5 ) * w * 2. + vec2( dir.y, - dir.x ) * position.x * 2. * w; gl_Position = projectionMatrix * mvPosition;
  vL = l / w; vU = vec2( position.x * 2., uv.y * ( vL + 2. ) - 1. );   // measured in half widths, so both ends are round however short it is
  vec3 col = iC.rgb; float f = ( 1. - k * k ) * smoothstep( 0., .10, age ) * smoothstep( .6, 3.5, - b.z );   // nothing bright on the lens itself: it would flash
 
  if ( kind > 2.5 ) { col = mix( vec3( 1.15, .66, .16 ), vec3( .95, .24, .03 ), smoothstep( .1, .5, k ) ); col = mix( col, vec3( .55, .05, .03 ), smoothstep( .5, 1., k ) ); }
  else if ( kind > .5 && kind < 1.5 ) col = mix( col, vec3( 1.2, .55, .12 ), k * .8 );
  vC = vec4( col, f * min( 1., size / max( - b.z * uPx, 1e-4 ) + .35 ) );
  #include <fog_vertex>
}`;
const SPARK_FS = `varying vec2 vU; varying vec4 vC; varying float vL;
#include <common>
#include <fog_pars_fragment>
void main() { float r = length( vec2( vU.x, vU.y - clamp( vU.y, 0., vL ) ) ), x = 1. - smoothstep( .35, 1., r ), along = clamp( ( vU.y + 1. ) / ( vL + 2. ), 0., 1. ), head = 1. - smoothstep( .3, 1.6, abs( vU.y - vL ) ); float a = x * smoothstep( - .1, .8, along ) * ( .45 + head ) * vC.a; if ( a < .004 ) discard;
  vec3 c = mix( vC.rgb * 1.5, vec3( 1.9, 1.8, 1.6 ), head * x * x * ( vL < 1.2 ? .15 : .45 ) ); gl_FragColor = vec4( c, a );
  #ifdef USE_FOG
  gl_FragColor.a *= 1. - .40 * smoothstep( fogNear, fogFar, length( vFogRay ) );   // light carries through haze
  #endif
}`;
export function ember(x, y, z, vx, vy, vz, life, size = .08) { if (sparks) sparks.put(W(x, y, z, CLOCK.value, vx, vy, vz, life, 1, 1, 1, 3 + Math.min(.49, size * .5))); }
export function spark(x, y, z, vx, vy, vz, life, c, kind = 2, size = .1, late = 0) { if (sparks) sparks.put(W(x, y, z, CLOCK.value + late, vx, vy, vz, life, c.r, c.g, c.b, kind + Math.min(.49, size * .5))); }

// one burst. shape: 0 a ball, 1 a willow of long gold tails, 2 a ring with a small ball in it, 3 a palm of thick arms, 4 a heart, 5 a star. The last two always face the camera
const _w = new THREE.Color(), _white = new THREE.Color(1, 1, 1), _g = new THREE.Color(1.25, .72, .20), _r = new THREE.Vector3(), _u = new THREE.Vector3();
export const SHAPES = 6; let shell = -99;
export const show = () => clamp((shell + 3.4 - CLOCK.value) / 1.2, 0, 1);   // 1 while fireworks fill the sky (nightburn.js dims its sky writing for them)
export function firework(x, y, z, c, shape = Math.floor(rnd() * SHAPES), k = 1) {
  if (!sparks) return; if (y > 45) shell = CLOCK.value; k *= 1 + .8 * clamp((Math.hypot(x - X.camera.position.x, y - X.camera.position.y, z - X.camera.position.z) - 90) / 190, 0, 1);   // far shells are bigger ones, as at a real show
  const n = Math.round([44, 74, 118, 150][q().level] * (shape === 3 ? .62 : 1)), big = 30 * k; _w.copy(c).lerp(_white, .55); const e = X.camera.matrixWorld.elements; _r.set(e[0], 0, e[2]).normalize(); _u.set(0, 1, 0); const tilt = rnd() * TAU, ty = rnd() * 1.2;
  for (let i = 0; i < n; i++) {
    let dx, dy, dz, s = big * (.93 + rnd() * .12), life = 1.5 + rnd() * .5, kind = 0, col = c, size = .74 * k; const h = Math.acos(1 - 2 * (i + .5) / n), a = i * 2.39996 + tilt; dx = Math.sin(h) * Math.cos(a); dy = Math.cos(h); dz = Math.sin(h) * Math.sin(a);   // evenly spread over a ball
    if (shape === 0) { if (i % 3 === 0) { s *= .52; col = _w; } }
    else if (shape === 1) { s *= .80; life = 2.3 + rnd() * .8; kind = 1; col = _g; size = .60 * k; }
    else if (shape === 2) { if (i % 4 === 0) { s *= .38; col = _w; } else { const b = i / n * TAU; dx = Math.cos(b) * Math.cos(tilt) - Math.sin(b) * Math.sin(ty) * Math.sin(tilt); dy = Math.sin(b) * Math.cos(ty); dz = Math.cos(b) * Math.sin(tilt) + Math.sin(b) * Math.sin(ty) * Math.cos(tilt); } }
    else if (shape === 3) { const arm = i % 9, b = arm / 9 * TAU + tilt, up = .25 + .5 * ((arm * 7) % 9) / 9, l = Math.hypot(1, up); dx = Math.cos(b) / l; dy = up / l; dz = Math.sin(b) / l; s = big * (.35 + .85 * rnd()); kind = 1; size = .88 * k; life = 1.6 + rnd() * .7; }
    else { const b = i / n * TAU; let px, py; if (shape === 4) { const q2 = Math.sin(b); px = q2 * q2 * q2; py = (13 * Math.cos(b) - 5 * Math.cos(2 * b) - 2 * Math.cos(3 * b) - Math.cos(4 * b)) / 16 + .1; } else { const m = (b / TAU * 5 + .5) % 1, l = .42 + .62 * Math.abs(m - .5) * 2; px = Math.sin(b + Math.PI / 5 * 0) * l; py = Math.cos(b) * l; }
      if (i % 7 === 0) { px *= .5; py *= .5; col = _w; } dx = _r.x * px; dy = py; dz = _r.z * px; s = big * .92; life = 1.7 + rnd() * .25; }
    spark(x, y, z, dx * s, dy * s, dz * s, life, col, kind, size);
  }
}

// ---------------------------------------------------------------- confetti
const PAPER_VS = `
attribute vec4 iP, iV, iC; uniform float uT; uniform vec3 uKey; uniform vec2 uTint; uniform sampler2D fxLFn; uniform vec4 fxLFw; uniform vec3 fxLFk; varying vec3 vC;
#include <common>
#include <fog_pars_vertex>
void main() {
  float age = uT - iP.w, k = age / iV.w; if ( k < 0. || k >= 1. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  float s = fract( iP.x * 7.13 + iP.z * 3.7 + iP.w * 11.3 + iV.x ), e = ( 1. - exp( - 2.1 * age ) ) / 2.1, fall = 1.1 + s * 1.1; vec3 p = iP.xyz + iV.xyz * e; p.y -= fall * ( age - e ); float hang = min( 1., age * .7 );
  p.xz += vec2( sin( age * ( 2.1 + s * 2. ) + s * 40. ), cos( age * ( 1.7 + s * 2.3 ) + s * 23. ) ) * .42 * hang; float floorY = iC.w, land = 1. - smoothstep( 0., .35, p.y - floorY );
  float a = age * ( 4. + s * 5. ) + s * 30., b = age * ( 1.3 + s * 2. ) + s * 11.; a = mix( a, floor( a / 6.2832 ) * 6.2832, land ); vec3 X = vec3( cos( b ), 0., sin( b ) ), Y = vec3( - sin( b ) * cos( a ), sin( a ), cos( b ) * cos( a ) ), N = cross( X, Y );
  p.y = max( p.y, floorY + .03 + s * .02 ); float sz = ( .15 + s * .09 ) * ( 1. - smoothstep( .86, 1., k ) ) * smoothstep( .8, 4., distance( p, cameraPosition ) ); p += X * position.x * sz * 1.5 + Y * position.y * sz;
  vec4 mvPosition = viewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mvPosition; float l = abs( dot( N, uKey ) ); vC = iC.rgb * mix( uTint.y, uTint.x, .25 + .75 * l );
  if ( fxLFk.x > 0. ) { vec2 nu = ( p.xz - fxLFw.xy ) * fxLFw.z; if ( max( abs( nu.x ), abs( nu.y ) ) < .48 ) { vec3 L = texture2D( fxLFn, nu + .5 ).rgb * fxLFk.x; vC += iC.rgb * ( L + dot( L, vec3( .3 ) ) ) * ( .4 + .6 * l ); } }
  #include <fog_vertex>
}`;
const PAPER_FS = `varying vec3 vC;
#include <common>
#include <fog_pars_fragment>
void main() { gl_FragColor = vec4( vC, 1. );
  #include <fog_fragment>
}`;
export function confetti(x, y, z, vx, vy, vz, life, c, floor = 0) { if (papers) papers.put(W(x, y, z, CLOCK.value, vx, vy, vz, life, c.r, c.g, c.b, floor)); }

// ---------------------------------------------------------------- rain, splashes and blown sand: no lists at all, a box of streaks that goes with the camera
const FALL_VS = `
attribute vec4 iA; uniform vec3 uBox, uOff, uGo; uniform vec4 uHow, uRoofA; uniform vec2 uRoofB; varying vec2 vU; varying float vK;   // uRoofA, uRoofB: see roof(); uHow: length in seconds, width, strength, how low they stay (0: anywhere)
#include <common>
#include <fog_pars_vertex>
void main() {
  if ( iA.w > uHow.z * 1.05 ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  vec3 sp = uGo * ( .8 + .4 * iA.w ), p = mod( iA.xyz * uBox + uOff, uBox ) - uBox * .5, e = abs( p ) / uBox * 2.; p += cameraPosition; if ( uHow.w > 0. ) p.y = pow( iA.y, 2.2 ) * uHow.w + .04;
  { vec2 q = p.xz - uRoofA.xy; q = abs( vec2( q.x * uRoofA.z - q.y * uRoofA.w, q.x * uRoofA.w + q.y * uRoofA.z ) ); if ( q.x < uRoofB.x && q.y < uRoofB.y ) { gl_Position = vec4( 2., 2., 2., 1. ); return; } }
  vec3 a = p, b = p + sp * uHow.x; float up = min( a.y, b.y ); vec3 m = mix( a, b, uv.y ), side = normalize( cross( b - a, cameraPosition - m ) + 1e-5 ); float dist = distance( m, cameraPosition );
  m += side * position.x * max( uHow.y, dist * .0011 ); vec4 mvPosition = viewMatrix * vec4( m, 1. ); gl_Position = projectionMatrix * mvPosition;
  vU = vec2( position.x * 2., uv.y ); vK = ( 1. - smoothstep( .7, 1., max( e.x, e.z ) ) ) * smoothstep( 1.6, 6., dist ) * step( .0, up ) * uHow.z;
  #include <fog_vertex>
}`;
const FALL_FS = `uniform vec4 uCol; varying vec2 vU; varying float vK;
#include <common>
#include <fog_pars_fragment>
void main() { float a = ( 1. - vU.x * vU.x ) * smoothstep( 0., .35, vU.y ) * ( 1. - smoothstep( .8, 1., vU.y ) ) * vK * uCol.a; if ( a < .004 ) discard; gl_FragColor = vec4( uCol.rgb, 1. );
  #include <fog_fragment>
  gl_FragColor.a = a; }`;
const DROP_VS = `
attribute vec4 iA; uniform float uT; uniform vec2 uCam, uRoofB; uniform vec4 uRoofA; uniform float uK; varying vec3 vU; varying float vK;
void main() {
  float t = uT / ( .34 + iA.z * .22 ) + iA.w * 9., c = floor( t ), k = fract( t ); vec2 h = fract( sin( vec2( c * 12.9 + iA.x * 78.2, c * 39.3 + iA.y * 41.7 ) ) * 43758.5453 ); vec2 box = vec2( 34. ); vec2 g = mod( h * box * 7. - uCam, box ) - box * .5; float d = length( g );
  if ( iA.w > uK || d > 17. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
  vec3 p = vec3( uCam.x + g.x, .035, uCam.y + g.y );
  { vec2 q = p.xz - uRoofA.xy; q = abs( vec2( q.x * uRoofA.z - q.y * uRoofA.w, q.x * uRoofA.w + q.y * uRoofA.z ) ); if ( q.x < uRoofB.x && q.y < uRoofB.y ) { gl_Position = vec4( 2., 2., 2., 1. ); return; } }
  float up = step( .55, iA.w * 1.7 / max( uK, .01 ) - floor( iA.w * 1.7 / max( uK, .01 ) ) );   // half of them a ring on the ground, half a drop that hops up
  if ( up < .5 ) p.xz += position.xy * mix( .05, .46, k ); else { vec3 r = vec3( viewMatrix[ 0 ].x, viewMatrix[ 1 ].x, viewMatrix[ 2 ].x ); float w = .055 * ( 1. - k * .5 ); p += r * ( position.x * w + ( iA.x - .5 ) * .5 * k ) + vec3( 0., position.y * w + .04 + .9 * k * ( 1. - k ) * ( .5 + iA.y ), 0. ); }
  vU = vec3( position.xy * 2., up ); vK = ( 1. - k ) * ( 1. - smoothstep( 11., 17., d ) ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
}`;
const DROP_FS = `uniform vec4 uCol; varying vec3 vU; varying float vK; void main() { float r = length( vU.xy ), a = vU.z < .5 ? smoothstep( .62, .82, r ) * ( 1. - smoothstep( .86, 1., r ) ) : 1. - smoothstep( .6, 1., r ); a *= vK * uCol.a; if ( a < .01 ) discard; gl_FragColor = vec4( uCol.rgb, a ); }`;
let rainM = null, dropM = null, sandM = null, rainK = 0, sandK = 0;
function streaks(name, n, vs, fs, uniforms) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(QUAD, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = rnd(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.boundingSphere = FAR; g.instanceCount = n; const m = shaded(name, g, vs, fs, uniforms, { side: THREE.DoubleSide }); m.renderOrder = 4; m.userData.most = n; return m; }
const V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), V4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) });
export function weather(o) { rainK = o.rain; sandK = o.sand; }
// a room with walls and an open door: nothing falls inside it, and through the door you see the rain. x, z: its middle, c, s: its turn, hw, hd: half its size (0: no room)
const ROOF_A = V4(0, 0, 1, 0), ROOF_B = { value: new THREE.Vector2() };
export function roof(x = 0, z = 0, c = 1, s = 0, hw = 0, hd = 0) { ROOF_A.value.set(x, z, c, s); ROOF_B.value.set(hw, hd); }
const wrap = (v, b) => ((v % b) + b) % b;
const SHARE = [.22, .45, .8, 1], on = (m, k) => { m.visible = k > .02; m.geometry.instanceCount = Math.round(m.userData.most * SHARE[q().level]); return m.visible; };
const go = m => { const c = X.camera.position, T = CLOCK.value, u = m.material.uniforms, g = u.uGo.value, b = u.uBox.value; u.uOff.value.set(wrap(g.x * T - c.x, b.x), wrap(g.y * T - c.y, b.y), wrap(g.z * T - c.z, b.z)); };
function weatherTick() {
  const c = X.camera.position, lv = q().level;
  const k = lerp(.16, .86, E.day);
  if (on(rainM, rainK)) { go(rainM); const u = rainM.material.uniforms; u.uHow.value.z = rainK; u.uCol.value.set(k * .92 + .05, k * .98 + .07, k * 1.06 + .14, .42 + .18 * E.night); }
  if (lv < 1) dropM.visible = false; else if (on(dropM, rainK) ) { const u = dropM.material.uniforms; u.uCam.value.set(c.x, c.z); u.uK.value = rainK; u.uCol.value.set(k * .95 + .08, k + .10, k * 1.05 + .18, .55); if (c.y > 25) dropM.visible = false; }
  if (on(sandM, sandK)) { go(sandM); const u = sandM.material.uniforms; u.uHow.value.z = sandK; const h = E.haze; u.uCol.value.set(h.r * 1.75 + .05, h.g * 1.7 + .04, h.b * 1.55 + .03, .50); }
}

// ---------------------------------------------------------------- beams
// A line of light as one flat ribbon that always shows its broad side: a hot core as wide as the beam, a soft body eleven times as wide, dust
// drifting through it, and an end that dies away. instanced: instanceMatrix (z: along the beam, x: its width) and instanceColor.
const BEAM_VS = `uniform float uW; uniform vec3 uTintB; varying vec3 vU; varying vec3 vC; varying float vS;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = M * instanceMatrix;
  #endif
  vec3 o = M[ 3 ].xyz, z = M[ 2 ].xyz; float wide = length( M[ 0 ].xyz ) * uW, l = length( z ); vec3 dir = z / max( l, 1e-4 ), p = o + z * uv.y, to = cameraPosition - p; float d = length( to ); vec3 side = cross( dir, to ); side /= max( length( side ), 1e-4 );
  float core = max( wide, d * .0008 ), body = max( wide * 11., d * .0062 ) * ( .55 + .75 * uv.y ); p += side * position.x * 2. * body; vec4 mvPosition = viewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mvPosition;
  vU = vec3( position.x * 2., uv.y, l * uv.y ); vS = body / core; vC = uTintB;
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  #include <fog_vertex>
}`;
const BEAM_FS = `uniform sampler2D uNoise; uniform float uT, uA; varying vec3 vU; varying vec3 vC; varying float vS;
#include <common>
#include <fog_pars_fragment>
void main() {
  float x = abs( vU.x ), core = 1. - smoothstep( .55, 1.25, x * vS ), body = 1. - x; body *= body; float n = texture2D( uNoise, vec2( vU.z * .0045 - uT * .010, vU.x * .06 + uT * .004 ) ).a;
  float end = ( 1. - smoothstep( .25, 1., vU.y ) * .92 ) * smoothstep( 0., .004, vU.y ), haze = body * mix( .35, 1.25, smoothstep( .30, .66, n ) );
  vec3 c = vC * ( haze * .11 + core * .62 ) + dot( vC, vec3( .34 ) ) * core * .30; gl_FragColor = vec4( c * end * uA, 1. );
  #ifdef USE_FOG
  gl_FragColor.rgb *= 1. - .7 * smoothstep( fogNear, fogFar, length( vFogRay ) );
  #endif
}`;
export function beam(color = 0xffffff, uA = 1) {
  const c = new THREE.Color(color), m = new THREE.ShaderMaterial({ uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uT: CLOCK, uW: { value: 1 }, uA: { value: uA }, uTintB: { value: new THREE.Vector3(c.r, c.g, c.b) } }), vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = sh => { air(sh); sh.uniforms.uNoise = AIR.fxNoise; }; m.userData.fxWrapped = true; m.userData.beam = true; return m;
}
export function beamGeometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(QUAD, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = FAR.clone(); return g; }

// ---------------------------------------------------------------- once per step of the game
function start() {
  const tint = { value: new THREE.Vector2(1, .6) }, key = V3(0, 1, 0);
  puffs = new Pool('puffs', 700, ['iP', 'iV', 'iS', 'iC'], PUFF_VS, PUFF_FS, { map: { value: puffPicture() }, uKey: key, uLit: V3(), uDark: V3(), uGlow: V3(), uTint: tint }, { order: 1 });
  sparks = new Pool('sparks', 4200, ['iP', 'iV', 'iC'], SPARK_VS, SPARK_FS, { uPx: { value: .001 } }, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide, order: 4 });
  papers = new Pool('confetti', 1600, ['iP', 'iV', 'iC'], PAPER_VS, PAPER_FS, { uKey: key, uTint: { value: new THREE.Vector2(1, .66) } }, { side: THREE.DoubleSide, transparent: false, depthWrite: true });
  rainM = streaks('rain', 1500, FALL_VS, FALL_FS, { uBox: V3(34, 22, 34), uOff: V3(), uGo: V3(-4.2, -23, -1.2), uHow: V4(.045, .008, 0, 0), uCol: V4(1, 1, 1, 1), uRoofA: ROOF_A, uRoofB: ROOF_B });
  sandM = streaks('blown sand', 900, FALL_VS, FALL_FS, { uBox: V3(40, 40, 40), uOff: V3(), uGo: V3(19, .3, 6.5), uHow: V4(.06, .022, 0, 5), uCol: V4(1, 1, 1, 1), uRoofA: ROOF_A, uRoofB: ROOF_B });
  dropM = streaks('splashes', 420, DROP_VS, DROP_FS, { uCam: { value: new THREE.Vector2() }, uK: { value: 0 }, uCol: V4(1, 1, 1, 1), uRoofA: ROOF_A, uRoofB: ROOF_B });
}
export function tick(dt) {
  if (!X) return; if (!puffs) start(); CLOCK.value += dt > 1 ? dt : Math.min(dt, .1);   // a big step (the opening uses one) clears the sky
  const Q = q(); puffs.room = [120, 260, 520, 700][Q.level]; sparks.room = [900, 1800, 3400, 4200][Q.level]; papers.room = [300, 700, 1300, 1600][Q.level];
  const u = puffs.u, g = E.ground0, s = E.groundSh, k = Math.min(1, E.keyK / Math.PI), low = E.low || 0; u.uKey.value.copy(E.keyDir);
  const up = lerp(1.10, 1.28, E.day), kk = k * lerp(.07, .12, E.day), dk = lerp(.33, .16, E.day);   // by day clearly lighter than the ground on one side and darker on the other, or it cannot be seen on it
  u.uLit.value.set(g.r * up + E.key.r * kk, g.g * up + E.key.g * kk, g.b * up + E.key.b * kk); u.uDark.value.set(lerp(s.r, g.r, dk), lerp(s.g, g.g, dk), lerp(s.b, g.b, dk)); u.uGlow.value.set(E.key.r, E.key.g, E.key.b).multiplyScalar(k * (.10 + .55 * low) * (E.sunUp ? 1 : .25));
  u.uTint.value.set(lerp(.30, 1, E.day), lerp(.17, .66, E.day)); papers.u.uTint.value.set(lerp(.80, 1, E.day), lerp(.54, .66, E.day));   // paper keeps its colour at night, or nobody sees it
  sparks.u.uPx.value = Math.tan(X.camera.fov * Math.PI / 360) / Math.max(1, X.height ? X.height() : 900) * 1.9;
  weatherTick(); puffs.flush(); sparks.flush(); papers.flush();
}
export const moving = () => puffs ? { puffs: puffs.me.visible, sparks: sparks.me.visible, papers: papers.me.visible, clock: +CLOCK.value.toFixed(1) } : null;

