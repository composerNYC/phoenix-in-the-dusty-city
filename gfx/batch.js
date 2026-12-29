// gfx/batch.js — one draw call for hundreds of things.
// Every plain solid mesh in the game (a crate, a wheel, a tent wall, a whole baked city tile, a sign) used to cost the CPU its
// own draw call. Here their shapes live together in a few big buffers on the graphics card, and all the ones on screen are drawn
// with one multi-draw call. Each frame, each mesh writes its own row: where it is, its color, roughness, metal, glow, picture.
//
// Nothing about the scene changes. A mesh is still a mesh: move it, hide it, recolor it, swap its material, remove it, raycast it.
// The culling test (game.js, Frustum.intersectsObject) hands a visible mesh to push(); if push() takes it, three.js skips it and
// the batch draws it. If a mesh can't be expressed in a row (see-through, its own shader, maps other than a color picture,
// mirrored) push() says no and three.js draws it as always. bypass(true) turns it all off, to compare.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as ATLAS from './atlas.js?v=8';
import { OLD, U as U_ } from './look.js?v=9';
import { famOf } from './surface.js?v=8';

const KEEP = /[?&]gfxkeep/.test(location.search);   // tests: keep the JavaScript copies, so bypass(true) can draw everything the old way
export const K_MAX = 16;          // glow strengths are stored per vertex as 0..1 of this
const ROW = 32;                   // numbers per drawn thing: 4x4 matrix, color+roughness, glow+metal, flags/array/layer/cutout, picture scale and offset
const PAGE_V = 900000, PAGE_I = 1600000, MAX_PAGES = 28, FULL_HOUSE = 18;   // 32 bytes a corner (40 with picture coordinates) + 4 per index: about 36 MB a page
let R = null, gl = null, X = null, off = false, frame = 0, ready = false, loading = false;
export const root = new THREE.Group(); root.name = 'batches'; root.matrixAutoUpdate = false;
export const pages = [], own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const S = { main: 0, shadow: 0, verts: 0, geos: 0, addMs: 0, fetchMs: 0, rested: 0 };

// ---------------------------------------------------------------- the shader
// No "flat" varyings here or in any shader of this game: on a Mac each draw call with one makes the driver rewrite its index list on
// the graphics card (another corner of the triangle decides the value there), which cost 20 GB and 500 ms a frame. Plain ones, rounded.
const PARS = `
#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	vec4 btRow( int k ) { int j = ( gl_DrawID + int( modelMatrix[ 3 ][ 0 ] + .5 ) ) * 8 + k; return texelFetch( batchingTexture, ivec2( j & 1023, j >> 10 ), 0 ); }
	mat4 getBatchingMatrix( const in float i ) { return mat4( btRow( 0 ), btRow( 1 ), btRow( 2 ), btRow( 3 ) ); }
	float getIndirectIndex( const in int i ) { return float( i ); }
	// a page has no place of its own in the world: its matrix only carries the number of its first row in the shared list
	#define modelMatrix mat4( 1. )
	#define modelViewMatrix viewMatrix
#endif`;
// where a point is on its own thing, in metres, and which way it faces there: the paint (gfx/shade.js) stays put when the thing moves
const OBJ = OLD ? '' : '\n#define FX_OBJ\nvarying vec3 vBPos,vBNor;\n';
// the brush work of artkit.js (art cars, the Man's toys): the same noise, so a car looks the same drawn here or on its own
const BRUSH = `
float btH( vec3 p ) { p = fract( p * .3183 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float btN( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( btH( i ), btH( i + vec3( 1, 0, 0 ) ), f.x ), mix( btH( i + vec3( 0, 1, 0 ) ), btH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( btH( i + vec3( 0, 0, 1 ) ), btH( i + vec3( 1, 0, 1 ) ), f.x ), mix( btH( i + vec3( 0, 1, 1 ) ), btH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float btBrush( vec3 p ) { return .88 + .24 * ( btN( p * vec3( 2.1, .7, 2.1 ) ) * .6 + btN( p * vec3( 7., 2.2, 7. ) + 9. ) * .4 ); }`;
const mats = {}, view = { value: new THREE.Vector2(1, 1) };
// which: 0 front, 1 back, 2 both sides; +4 for cut-out pictures. Those need "discard", and a shader with it anywhere makes a Mac's
// graphics card shade every hidden layer behind the picture too, so everything else is drawn by one without.
function material(which) {
  if (which > 7) return holed(which);
  if (mats[which]) return mats[which]; const cut = which >= 4;
  const m = mats[which] = new THREE.MeshStandardMaterial({ color: 0xffffff, side: which & 3 }); m.userData.fxWrapped = true; m.userData.batch = true;
  m.onBeforeCompile = sh => {
    X.fxUniforms(sh); Object.assign(sh.uniforms, ATLAS.uniforms, X.uni, { lkTime: U_.lkTime });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCol,aEm,aK;varying vec4 vBCol,vBEm;varying vec2 vBUV;varying vec4 vBP;varying float vFam;uniform float uNeon,uNight,lkTime;' + OBJ)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	{ vec4 r4 = btRow( 4 ), r5 = btRow( 5 ), r7 = btRow( 7 ); vBP = btRow( 6 ); vec4 c8 = aCol * aCol, e8 = aEm * aEm; vBCol = c8 * r4;
	vBEm = vec4( e8.rgb * r5.rgb * ( ( aK.x + aK.y * uNeon + aK.z * uNight ) * ${K_MAX}.0 ), e8.a * r5.a ); vBUV = uv * r7.xy + r7.zw;
	float fl = floor( vBP.x / 32. ); vFam = fl > 0. ? fl : floor( aK.w * 255. + .5 );${ OLD ? '' : ` vec3 sc = max( vec3( length( btRow( 0 ).xyz ), length( btRow( 1 ).xyz ), length( btRow( 2 ).xyz ) ), 1e-4 ); vBPos = position * sc; vBNor = normalize( normal / sc );
	if ( vFam == 1. ) {   // canvas breathes in the wind: a slow swell that runs over tents and tarps, a few centimetres, nothing at the ground
	  vec3 w = ( getBatchingMatrix( 0. ) * vec4( position, 1. ) ).xyz; float a = w.x * .55 + w.z * .38, s = ( sin( a + lkTime * 1.5 ) * .6 + sin( a * 2.7 - w.y * .8 + lkTime * 2.6 ) * .4 ) * .045 * smoothstep( .5, 2.6, w.y );
	  vec3 d = vec3( .8, .55, .5 ) * s; transformed += vec3( dot( d, btRow( 0 ).xyz ), dot( d, btRow( 1 ).xyz ), dot( d, btRow( 2 ).xyz ) ) / ( sc * sc );
	}` } }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBCol,vBEm;varying vec2 vBUV;varying vec4 vBP;varying float vFam;\n' + OBJ + ATLAS.GLSL.pars + (OLD ? '' : BRUSH))
      // one flag per thing: does it take shadows (three.js has this as one switch per draw call)
      .replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace('uniform bool receiveShadow;', '#define receiveShadow ( btBit( 0 ) )\nbool btBit( int b ) { return ( ( int( vBP.x + .5 ) >> b ) & 1 ) == 1; }').replace('fxDet, fxFam;', 'fxDet;\n#define fxFam vFam'))
      .replace('#include <map_fragment>', `vec3 btEm = vBEm.rgb;
	if ( vBP.y > -.5 ) {
		vec2 q = vBUV; if ( btBit( 3 ) ) q = clamp( q, vec2( .004 ), vec2( .996 ) );
		vec4 px = atPic( vBP.y, vec3( q, vBP.z ), dFdx( vBUV ), dFdy( vBUV ) );
		${ cut ? 'if ( px.a < vBP.w ) discard;' : '' }
		if ( btBit( 1 ) ) diffuseColor.rgb *= px.rgb;
		if ( btBit( 2 ) ) btEm *= px.rgb;
	}
	diffuseColor.rgb *= vBCol.rgb;${ OLD ? '' : ' if ( vFam > 7.5 && vFam < 8.5 ) { float b = btBrush( vBPos ); diffuseColor.rgb *= b; btEm *= b; }' } vec3 btFlat = diffuseColor.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vBCol.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vBEm.a;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += btEm;')
      .replace('#include <opaque_fragment>', 'if ( btBit( 4 ) ) outgoingLight = btFlat;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => cut ? 'batch-cut' : 'batch'; return m;
}
// +8: the same with a dotted see-through circle round Phoenix. Only what stands between the camera and Phoenix is drawn with it, and only
// while something does (hole(), set by the game), because a shader that can throw pixels away is slow everywhere it is used.
let gap = null;
export function hole(from, to, on) { gap = on ? { a: from, b: to } : null; }
const _h = new THREE.Vector3(), _l = new THREE.Vector3();
function inGap(o) { const g = o.geometry; if (!g.boundingSphere) return false; _h.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); _l.subVectors(gap.b, gap.a); const L = _l.lengthSq() || 1, t = Math.max(0, Math.min(1, ((_h.x - gap.a.x) * _l.x + (_h.y - gap.a.y) * _l.y + (_h.z - gap.a.z) * _l.z) / L)); return _l.multiplyScalar(t).add(gap.a).distanceToSquared(_h) < r * r; }
function holed(which) {
  const m = material(which & 7).clone(), base = material(which & 7).onBeforeCompile; mats[which] = m; m.userData.fxWrapped = true;
  m.onBeforeCompile = function (sh, r) { base.call(this, sh, r); sh.uniforms.lkHero = U_.lkHero; sh.uniforms.uView = view;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 lkHero;uniform vec2 uView;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
	if ( lkHero.w > .01 && length( vViewPosition ) < lkHero.z - .8 ) {
		vec2 q = gl_FragCoord.xy / uView - lkHero.xy; q.x *= uView.x / uView.y; float c = 1. - smoothstep( .13, .23, length( q ) );
		vec2 g = floor( mod( gl_FragCoord.xy, 4. ) ); float b = fract( ( g.x * 5. + g.y * 7. + mod( g.x + g.y, 2. ) * 8. + .5 ) / 16. );
		if ( c * lkHero.w * .94 > b ) discard;
	}`); };
  m.customProgramCacheKey = () => 'batch-hole' + (which & 4); return m;
}
const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

// ---------------------------------------------------------------- the big buffers
class List { constructor() { this.n = 0; this.cap = 0; this.base = 0; this.grow(128); }
  grow(c) { const d = new Float32Array(c * ROW), st = new Int32Array(c), ct = new Int32Array(c); if (this.cap) { d.set(this.data); st.set(this.starts); ct.set(this.counts); } this.data = d; this.starts = st; this.counts = ct; this.cap = c; } }
// All rows of a pass (picture, shadows) travel to the graphics card together, in one texture
class Rows { constructor() { this.cap = 0; this.size(1024); }
  size(c) { if (this.tex) this.tex.dispose(); this.cap = c; const t = this.tex = new THREE.DataTexture(this.data = new Float32Array(c * ROW), 1024, c * 8 / 1024, THREE.RGBAFormat, THREE.FloatType); t.generateMipmaps = false; }
  pack(k) { let n = 0; for (const m of all) { m[k].base = n; n += m[k].n; } let c = this.cap; while (c < n) c *= 2; if (c !== this.cap) this.size(c); for (const m of all) { const L = m[k]; if (L.n) this.data.set(L.data.subarray(0, L.n * ROW), L.base * ROW); } this.tex.needsUpdate = true; } }
const rows = { main: null, shade: null }, all = [];   // all: every page's mesh, in the order they are asked for
class Page {
  constructor(nv, ni, uv) {
    this.uv = uv; this.nv = nv; this.ni = ni; this.fv = [[0, nv]]; this.fi = [[0, ni]]; this.mesh = {}; const g = this.geo = new THREE.BufferGeometry(); this.buf = {};
    const at = (name, type, items, size, norm) => { const b = gl.createBuffer(); gl.bindBuffer(gl.COPY_WRITE_BUFFER, b); gl.bufferData(gl.COPY_WRITE_BUFFER, nv * items * size, gl.STATIC_DRAW); this.buf[name] = b; const a = new THREE.GLBufferAttribute(b, type, items, size, nv); a.normalized = !!norm; g.setAttribute(name, a); };
    at('position', gl.FLOAT, 3, 4); at('normal', gl.INT_2_10_10_10_REV, 4, 1, true); at('aCol', gl.UNSIGNED_BYTE, 4, 1, true); at('aEm', gl.UNSIGNED_BYTE, 4, 1, true); at('aK', gl.UNSIGNED_SHORT, 4, 2, true); if (uv) at('uv', gl.FLOAT, 2, 4);
    const ib = this.buf.index = gl.createBuffer(); const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ni * 4, gl.STATIC_DRAW); gl.bindVertexArray(vao); /* an index buffer must be born as one */
    g.index = new THREE.GLBufferAttribute(ib, gl.UNSIGNED_INT, 1, 4, ni); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e9, -1e9, -1e9), new THREE.Vector3(1e9, 1e9, 1e9));
  }
  on(which) {
    let m = this.mesh[which]; if (m) return m; m = this.mesh[which] = new THREE.Mesh(this.geo, material(which)); m.name = 'batch'; m.isBatchedMesh = true; m._batch = true; m.raycast = () => { }; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.customDepthMaterial = depthMat;
    m._multiDrawInstances = null; m._multiDrawCount = 0; m._colorsTexture = null; m.colorTexture = null; m._indirectTexture = null; m.main = new List(); m.shade = new List();
    const use = k => { const L = m[k]; m._matricesTexture = rows[k].tex; m._multiDrawStarts = L.starts; m._multiDrawCounts = L.counts; m._multiDrawCount = L.n; m.matrixWorld.elements[12] = L.base; };
    m.onBeforeRender = () => use('main'); m.onBeforeShadow = () => use('shade'); m.onAfterShadow = () => { S.shadow += m.shade.n; m.shade.n = 0; };
    use('main'); all.push(m); root.add(m); m.updateMatrixWorld(true); return m;
  }
}
const take = (F, n) => { for (let i = 0; i < F.length; i++) { const f = F[i]; if (f[1] >= n) { const s = f[0]; f[0] += n; f[1] -= n; if (!f[1]) F.splice(i, 1); return s; } } return -1; };
const give = (F, s, n) => { let i = 0; while (i < F.length && F[i][0] < s) i++; F.splice(i, 0, [s, n]); if (i + 1 < F.length && s + n === F[i + 1][0]) { F[i][1] += F[i + 1][1]; F.splice(i + 1, 1); } if (i && F[i - 1][0] + F[i - 1][1] === s) { F[i - 1][1] += F[i][1]; F.splice(i, 1); } };
function space(nv, ni, uv, more = true) {   // more: a new page may be opened
  for (const p of pages) { if (p.uv !== uv) continue; const v = take(p.fv, nv); if (v < 0) continue; const i = take(p.fi, ni); if (i < 0) { give(p.fv, v, nv); continue; } return { p, v, i }; }
  if (!more || pages.length >= MAX_PAGES) return null; const k = uv ? .3 : 1, p = new Page(Math.max(PAGE_V * k | 0, nv), Math.max(PAGE_I * k | 0, ni), uv); pages.push(p); return { p, v: take(p.fv, nv), i: take(p.fi, ni) };
}
const U = v => v <= 0 ? 0 : v >= 1 ? 65535 : v * 65535 + .5 | 0;
const Q8 = v => v <= 0 ? 0 : v >= 1 ? 255 : Math.sqrt(v) * 255 + .5 | 0;   // colors in 8 bits, finer in the dark (the shader squares them)
const N10 = (x, y, z) => (x * 511 & 1023) | (y * 511 & 1023) << 10 | (z * 511 & 1023) << 20;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
// Copy a shape into a page. kind: 0 plain, 1 painted per vertex, 2 the same and the paint also colors the glow, 3 its own glow
// color per vertex ('emis'), 4 fuse.js format (fCol, fEm, fK), 5 artkit.js paint (color, uv = finish, lit)
function store(g, kind, flat, uv) {
  const A = g.attributes, P = A.position, ix = flat && kind !== 4 ? null : g.index, src = flat && kind !== 4 && g.index ? g.index : null, n = src ? src.count : P.count, ni = ix ? ix.count : n; if (!n || !P.array && !P.data || P.array && !P.array.length) return null;
  const roomy = pages.length < FULL_HOUSE, s = space(n, ni, uv, roomy) || sweep() && space(n, ni, uv, false) || space(n, ni, uv); if (!s) return 0; const at = src ? i => src.getX(i) : i => i;
  const pos = P.array instanceof Float32Array && P.itemSize === 3 && !src && !P.isInterleavedBufferAttribute ? P.array.subarray(0, n * 3) : (() => { const q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = at(i); q[i * 3] = P.getX(j); q[i * 3 + 1] = P.getY(j); q[i * 3 + 2] = P.getZ(j); } return q; })();
  const nor = new Int32Array(n), N = A.normal;
  if (flat && kind !== 4) for (let i = 0; i + 2 < n; i += 3) { _a.fromArray(pos, i * 3); _b.fromArray(pos, i * 3 + 3).sub(_a); _c.fromArray(pos, i * 3 + 6).sub(_a); _b.cross(_c).normalize(); nor[i] = nor[i + 1] = nor[i + 2] = N10(_b.x, _b.y, _b.z); }
  else if (N.array instanceof Int16Array && N.itemSize === 4 && N.normalized) for (let i = 0, a = N.array; i < n; i++) nor[i] = N10(a[i * 4] / 32767, a[i * 4 + 1] / 32767, a[i * 4 + 2] / 32767);
  else for (let i = 0; i < n; i++) { const j = at(i), x = N.getX(j), y = N.getY(j), z = N.getZ(j), l = 1 / (Math.hypot(x, y, z) || 1); nor[i] = N10(x * l, y * l, z * l); }
  const col = new Uint8Array(n * 4).fill(255), em = new Uint8Array(n * 4).fill(255); let k, gain = 1;
  if (kind === 4) { const c = A.fCol.array, e = A.fEm.array; k = A.fK.array; for (let i = 0; i < n * 4; i++) { col[i] = Q8(c[i] / 65535); em[i] = Q8(e[i] / 65535); } }
  else if (kind === 5) {   // glowing trim follows the neon, the lamp light baked into the paint follows the night; family 8 is painted by hand
    k = new Uint16Array(n * 4); const C = A.color, F = A.uv, B = A.lit;
    for (let i = 0; i < n; i++) {
      const j = at(i), o = i * 4, r = C.getX(j), gg = C.getY(j), b = C.getZ(j), m = F.getY(j), glow = m > 1.5, dim = glow ? .25 : 1; col[o] = Q8(r * dim); col[o + 1] = Q8(gg * dim); col[o + 2] = Q8(b * dim); col[o + 3] = Q8(F.getX(j)); em[o + 3] = glow ? 0 : Q8(m);
      const x = glow ? r : r * B.getX(j), y = glow ? gg : gg * B.getY(j), z = glow ? b : b * B.getZ(j), top = Math.max(1e-5, x, y, z); em[o] = Q8(x / top); em[o + 1] = Q8(y / top); em[o + 2] = Q8(z / top); k[o + (glow ? 1 : 2)] = U(top * (glow ? (m - 2) * .82 : 1) / K_MAX); k[o + 3] = U((glow ? 7 : 8) / 255);
    }
  }
  else {
    k = new Uint16Array(n * 4); const one = 65535 / K_MAX + .5 | 0; for (let i = 0; i < n; i++) k[i * 4] = one;
    const C = kind && A.color; if (C) {   // paint lighter than 1 (the pale edges of the Man and the Temple) does not fit in 8 bits: the shape carries its brightest, each drawn row multiplies by it
      for (let i = 0; i < n; i++) { const j = at(i); gain = Math.max(gain, C.getX(j), C.getY(j), C.getZ(j)); }
      for (let i = 0; i < n; i++) { const j = at(i); col[i * 4] = Q8(C.getX(j) / gain); col[i * 4 + 1] = Q8(C.getY(j) / gain); col[i * 4 + 2] = Q8(C.getZ(j) / gain); } }
    const E = kind === 2 ? C : kind === 3 ? A.emis : null; if (E) for (let i = 0; i < n; i++) { const j = at(i), r = E.getX(j), gg = E.getY(j), b = E.getZ(j), top = Math.max(1, r, gg, b); em[i * 4] = Q8(r / top); em[i * 4 + 1] = Q8(gg / top); em[i * 4 + 2] = Q8(b / top); k[i * 4] = U(top / K_MAX); }
  }
  if (A.fam && kind < 4) for (let i = 0; i < n; i++) k[i * 4 + 3] = U(A.fam.getX(at(i)) / 255);   // material family per corner (G12)
  const idx = new Uint32Array(ni); if (ix) for (let i = 0; i < ni; i++) idx[i] = s.v + ix.getX(i); else for (let i = 0; i < ni; i++) idx[i] = s.v + i;
  const put = (name, off, d) => up.push([s.p.buf[name], off, d]);
  put('position', s.v * 12, pos); put('normal', s.v * 4, nor); put('aCol', s.v * 4, col); put('aEm', s.v * 4, em); put('aK', s.v * 8, k);
  if (uv) { const V = A.uv, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const j = at(i); uv[i * 2] = V.getX(j); uv[i * 2 + 1] = V.getY(j); } put('uv', s.v * 8, uv); }
  put('index', s.i * 4, idx); upN += n * 40; if (upN > 6e6) send(); S.verts += n; S.geos++;
  return { p: s.p, v: s.v, nv: n, i: s.i, ni, gain, dead: false };
}
// Uploads. Writing straight into a page the graphics card is still drawing from makes the driver copy the whole 36 MB page first
// (measured: 57 GB of dead copies). So everything new goes into one small buffer, and the card copies it into the pages itself.
const up = []; let upN = 0;
function send() {
  if (!up.length) return; const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  for (const ix of [false, true]) {   // indices travel apart: WebGL never mixes the two sorts of buffer
    const L = up.filter(u => (u[2] instanceof Uint32Array) === ix); if (!L.length) continue; let size = 0; for (const u of L) size += u[2].byteLength;
    const all = new Uint8Array(size), b = gl.createBuffer(); let o = 0; for (const u of L) { all.set(new Uint8Array(u[2].buffer, u[2].byteOffset, u[2].byteLength), o); o += u[2].byteLength; }
    if (ix) { gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STREAM_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.bindVertexArray(vao); }
    gl.bindBuffer(gl.COPY_READ_BUFFER, b); if (!ix) gl.bufferData(gl.COPY_READ_BUFFER, all, gl.STREAM_COPY);
    o = 0; for (const u of L) { gl.bindBuffer(gl.COPY_WRITE_BUFFER, u[0]); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, o, u[1], u[2].byteLength); o += u[2].byteLength; }
    gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); gl.deleteBuffer(b);
  }
  up.length = 0; upN = 0;
}
// from the 18th page on, room is made before another page is opened: shapes that nothing has drawn for half a minute (ten seconds when no page is left) and that can be taken again are let go
const taken = new Set(); let swept = -1e9;
function sweep() { if (frame - swept < 120) return false; swept = frame; const age = pages.length < MAX_PAGES ? 1800 : 600; let n = 0; for (const r of taken) if (!r.g._gone && frame - r.used > age) { n++; gone({ target: r.g }); } return n > 0; }
// one record per shape, with up to one copy per kind. _bt.no = this shape changes all the time, leave it alone
function shapeOf(g, kind, flat, tex, hold, far) {
  const uv = !!tex; let G = g._bt; if (!G) { G = g._bt = { k: {}, no: false, ver: vers(g) }; g.addEventListener('dispose', gone); }
  if (G.no) return null; const key = kind * 4 + (flat ? 1 : 0) + (uv ? 2 : 0), e = G.k[key]; if (e) return e;
  const once = g.attributes.position.onUploadCallback && own(g.attributes.position, 'onUploadCallback');   // numbers that go away once uploaded (baked tiles, fused props): take them now
  if (!once && !loading && (far ? S.fetchMs > 1 : S.addMs > 1.2)) return null;   // a few a frame; behind the loading screen, all of them
  if (G.wait > frame) return undefined;
  const t = performance.now(), r = store(g, kind, flat, uv); S[far ? 'fetchMs' : 'addMs'] += performance.now() - t; if (!r) { if (r === 0) { G.wait = frame + 300; return undefined; } G.no = true; return null; }
  G.k[key] = r; r.g = g; r.used = frame; taken.add(r); if (G.three) { G.three = false; twice.push(g); }
  if (once && !KEEP && !hold && !g.userData.keep && (!tex || ATLAS.can(tex, true))) release(g); return r;
}
// A shape that had to wait was drawn by three.js meanwhile, which keeps a copy on the card of its own. That one can go as soon as the page has it.
const twice = [];
function dropTwice() { for (const g of twice) { const G = g._bt; if (!G || G.no || g._gone) continue; G.own = true; g.dispose(); G.own = false; } twice.length = 0; }
// A model that is about to be seen (bigcity.js, game.js: its far stand-in is still up). Takes its shapes and pictures in, about a millisecond a frame
// for all such models together. true: everything is here, show it.
export function fetch(root) {
  if (off || !ready) return true; let ok = true;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || o.geometry._gone || !ok && S.fetchMs > 1 && !loading) return; const m = o.material; let b = o._b; if (!b || b.m !== m || b.g !== o.geometry || b.many === undefined && b.v !== m.version) b = bind(o); if (b.no) return;
    for (const q of b.many || [b]) { if (q.m.transparent) continue; let e = q.e; if (!e || e.dead) e = q.e = shapeOf(q.g, q.L.kind, q.L.flat, q.L.tex, true, true); if (e) e.used = frame; else if (e === null && !(q.g._bt && q.g._bt.no)) ok = false; if (q.L.tex && !loading && ATLAS.layer(q.L.tex) === null) ok = false; }
  });
  return ok;
}
// A model that has been far away for a minute: whatever only it was using leaves the card. The numbers stay in memory, and fetch() brings them back.
export function rest(root) {
  if (!ready) return 0; let n = 0;
  root.traverse(o => { const g = o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry, G = g && g._bt; if (!G || G.no || g._gone || !g.attributes.position.array.length || own(g.attributes.position, 'onUploadCallback')) return;
    let e = null; for (const k in G.k) { e = G.k[k]; if (frame - e.used < 600) return; } if (e) { n += e.nv; g.dispose(); } });
  S.rested += n; return n;
}
const vers = g => { const A = g.attributes; return (A.position.version || 0) + (A.normal && A.normal.version || 0) * 1e3 + (A.color && A.color.version || 0) * 1e6; };
// the arrays are on the graphics card now; keep only the bounds
function release(g) { if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox(); for (const a of [...Object.values(g.attributes), g.index]) if (a && a.array) a.array = new a.array.constructor(0); g._gone = true; }
function gone(ev) { const G = ev.target._bt; if (!G || G.own) return; for (const k in G.k) { const e = G.k[k]; if (!e) continue; e.dead = true; taken.delete(e); give(e.p.fv, e.v, e.nv); give(e.p.fi, e.i, e.ni); S.verts -= e.nv; S.geos--; } ev.target._bt = null; ev.target.removeEventListener('dispose', gone); }

// ---------------------------------------------------------------- can this material be written as a row?
const MAPS = ['normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'lightMap', 'bumpMap', 'displacementMap', 'envMap', 'specularMap', 'gradientMap'];
function look(m) {
  let L = m._btl; if (L && L.v === m.version && L.map === m.map) return L; L = m._btl = { v: m.version, map: m.map, ok: false, kind: 0, unlit: false, flat: false, tex: null, em: false };
  const std = m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial, basic = m.isMeshBasicMaterial; if (!std && !basic) return L;
  if (m.side === THREE.BackSide || m.wireframe || !m.fog || !m.depthWrite || !m.depthTest || m.polygonOffset || m.stencilWrite || !m.colorWrite || m.blending !== THREE.NormalBlending || m.alphaHash || !m.visible || m.clippingPlanes || m.batchNo) return L;
  for (const k of MAPS) if (m[k]) return L; const bt = m.userData.bt || 0; if (!bt && (own(m, 'onBeforeCompile') || own(m, 'customProgramCacheKey'))) return L;
  if (std && m.emissiveMap) { if (m.map && m.map !== m.emissiveMap) return L; L.em = true; L.tex = m.emissiveMap; } if (m.map) L.tex = m.map; if (m.alphaTest > 0 && !L.tex) return L;
  L.kind = bt || (m.vertexColors ? 1 : 0); L.unlit = !!basic; L.flat = !!m.flatShading && std; L.fam = L.kind >= 4 || L.unlit ? 0 : famOf(m); L.ok = true; return L;
}
function bind(o) {
  const m = o.material, g = o.geometry, b = o._b = { m, g, v: 0, e: null, L: null, no: true, wait: 0 };
  b.why = 'object'; if (!m || o.isSkinnedMesh || o.isInstancedMesh || o.renderOrder !== 0 || o.morphTargetInfluences && o.morphTargetInfluences.length || own(o, 'onBeforeRender') || own(o, 'onAfterRender') || own(o, 'onBeforeShadow') || o.customDepthMaterial || o.userData.raw3) return b;
  b.why = 'geometry'; if (!g || !g.isBufferGeometry || g.isInstancedBufferGeometry || !g.attributes.position || !g.attributes.normal || g.morphAttributes.position || g.drawRange.count !== Infinity || g.attributes.position.usage === THREE.DynamicDrawUsage) return b;
  if (Array.isArray(m)) {   // a box with a picture on one side: each material's part of the shape is a row of its own
    b.why = 'materials'; b.many = []; for (const q of g.groups) { const n = m[q.materialIndex]; if (!n) continue; const L = look(n); if (!L.ok || n.transparent || n.alphaTest > 0 || L.kind || L.tex && !g.attributes.uv || q.count === Infinity) return b; b.many.push({ m: n, g, v: n.version, e: null, L, no: false, wait: 0, at: q.start, count: q.count }); }
    if (!b.many.length) return b; b.no = false; b.why = ''; return b;
  }
  b.why = 'material'; b.v = m.version; const L = b.L = look(m); if (!L.ok || L.kind && L.kind < 4 && !g.attributes.color || L.kind === 4 && !g.attributes.fCol || L.kind === 5 && !g.attributes.lit) return b; if (L.tex && !g.attributes.uv) return b;
  b.no = false; b.why = ''; return b;
}
const _z = [0, 0, 0];
// A mesh that passed the culling test. true: three.js should draw it itself. false: the batch has it.
export function push(o, shadow) {
  if (!take1(o, shadow)) return false; const g = o.geometry; if (!g._gone) return true;
  if (!g._told) { g._told = true; console.warn('batch: a shape whose numbers were let go is wanted elsewhere', o.name || o.type, o._b && o._b.why, o.material && o.material.type, shadow ? 'shadow' : 'main', 'see-through ' + o.material.transparent, 'cut ' + o.material.alphaTest, 'picture ' + !!o.material.map, 'waited ' + (o._b && o._b.wait), 'at ' + o.matrixWorld.elements.slice(12, 15).map(Math.round), 'in ' + (o.parent && (o.parent.name || o.parent.type)), JSON.stringify(o.userData).slice(0, 80)); } return false;
}
// cut-outs cast their own shadow and mirrored things are drawn by three.js, so their numbers must stay
const flipped = o => o.matrixWorld.determinant() <= 0;
function take1(o, shadow) {
  if (off || !ready) return true; const m = o.material; let b = o._b; if (b === undefined || b.m !== m || b.g !== o.geometry || b.many === undefined && b.v !== m.version) b = bind(o);
  if (b.many && !b.no) {   // all of it or nothing: first check that every part can go, then write them
    for (const q of b.many) if (q.v !== q.m.version || q.m.transparent) { o._b = undefined; return true; } if (flipped(o)) return true;
    let own3 = false; for (const q of b.many) if (part(o, q.m, q, shadow, true)) { if (q.no) b.no = true; own3 = true; } if (own3) return true; for (const q of b.many) if (q.ready) part(o, q.m, q, shadow, false); return false;
  }
  return part(o, m, b, shadow, false);
}
// one row: mesh o with material m. test: only ask whether it could be written now (true: no). A part still waiting for its shape or picture is left out for now
function part(o, m, b, shadow, test) {
  if (b.no || m.transparent) return true; const L = b.L; if (L.map !== m.map) { o._b = undefined; b.no = b.many !== undefined; return true; }
  if (shadow && m.alphaTest > 0) return true;   // a cut-out casts its own cut-out shadow
  let e = b.e; if (!e || e.dead) { e = b.e = shapeOf(b.g, L.kind, L.flat, L.tex, m.alphaTest > 0 || b.at !== undefined || flipped(o)); if (!e) { if (e === undefined) { b.why = 'no room'; return true; } if (b.g._bt && b.g._bt.no) { b.no = true; b.why = 'odd shape'; return true; } b.why = 'waiting'; b.ready = false; if (!L.tex || ++b.wait > 60) { b.g._bt.three = true; return true; } return false; } b.why = ''; }
  if (!b.g._gone && b.g._bt.ver !== vers(b.g)) { const g = b.g; gone({ target: g }); g._bt = { k: {}, no: true }; b.e = null; b.no = true; b.why = 'shape changes'; return true; }
  let cls = -1, lay = 0, T = null; if (L.tex && !shadow) { T = L.tex; b.ready = false; if (loading) return false; const q = ATLAS.layer(T); if (!q) { if (q === false) { if (b.g._gone && ATLAS.can(T, true)) return false; b.no = true; b.why = 'picture'; return true; } return ++b.wait > 60 && !b.g._gone; } /* its picture is packed within a frame or two; drawing it the old way meanwhile would upload it twice */ b.wait = 0; cls = q.c; lay = q.l; }
  const w = o.matrixWorld.elements; if (w[0] * (w[5] * w[10] - w[6] * w[9]) - w[4] * (w[1] * w[10] - w[2] * w[9]) + w[8] * (w[1] * w[6] - w[2] * w[5]) <= 0) { b.why = 'mirrored'; return true; }
  b.ready = true; e.used = frame; if (test) return false;
  const which = (m.alphaTest > 0 ? m.side + 4 : m.side) + (gap && !shadow && inGap(o) ? 8 : 0), M = e.p.mesh[which] || e.p.on(which), Q = shadow ? M.shade : M.main, n = Q.n; if (n >= Q.cap) Q.grow(Q.cap * 2);
  Q.starts[n] = (e.i + (b.at || 0)) * 4; Q.counts[n] = b.count || e.ni; const d = Q.data; let k = n * ROW; Q.n = n + 1;
  d[k] = w[0]; d[k + 1] = w[1]; d[k + 2] = w[2]; d[k + 3] = 0; d[k + 4] = w[4]; d[k + 5] = w[5]; d[k + 6] = w[6]; d[k + 7] = 0; d[k + 8] = w[8]; d[k + 9] = w[9]; d[k + 10] = w[10]; d[k + 11] = 0; d[k + 12] = w[12]; d[k + 13] = w[13]; d[k + 14] = w[14]; d[k + 15] = 1;
  if (shadow) return false;
  k += 16; const c = m.color; const G = e.gain; d[k] = c.r * G; d[k + 1] = c.g * G; d[k + 2] = c.b * G;
  if (L.unlit) { d[k + 3] = 1; d[k + 4] = d[k + 5] = d[k + 6] = d[k + 7] = 0; }
  else { const E = m.emissive, i = m.emissiveIntensity; d[k + 3] = m.roughness; d[k + 4] = E.r * i; d[k + 5] = E.g * i; d[k + 6] = E.b * i; d[k + 7] = m.metalness; if (L.kind >= 4) { d[k + 4] = d[k + 5] = d[k + 6] = 1; d[k + 3] = d[k + 7] = 1; } }
  d[k + 8] = (o.receiveShadow ? 1 : 0) + (L.tex && m.map ? 2 : 0) + (L.em ? 4 : 0) + (T && T.wrapS !== THREE.RepeatWrapping ? 8 : 0) + (L.unlit ? 16 : 0) + L.fam * 32; d[k + 9] = cls; d[k + 10] = lay; d[k + 11] = m.alphaTest > 0 ? m.alphaTest : -1;
  if (T) { d[k + 12] = T.repeat.x; d[k + 13] = T.repeat.y; d[k + 14] = T.offset.x; d[k + 15] = T.offset.y; } else { d[k + 12] = d[k + 13] = 1; d[k + 14] = d[k + 15] = 0; }
  return false;
}
// is there anything in this batch this pass? (asked by the culling test, after every other object: root is the scene's last child)
export function any(m, shadow) { if (m === all[0]) { send(); rows[shadow ? 'shade' : 'main'].pack(shadow ? 'shade' : 'main'); } if (shadow) return m.shade.n > 0; S.main += m.main.n; return m.main.n > 0; }

// ---------------------------------------------------------------- frame by frame
export function init(ctx) {
  rows.main = new Rows(); rows.shade = new Rows();
  X = ctx; R = ctx.renderer; gl = R.getContext(); THREE.ShaderChunk.batching_pars_vertex = PARS; ATLAS.init(R, ctx.low ? 2 : 1); ctx.scene.add(root);
}
// before the first picture: take these shapes now, and let their JavaScript copies go
export function absorb(list) { for (const o of list) { if (!o.isMesh || !o.geometry || o.geometry._gone) continue; const b = o._b || bind(o); if (b.no || b.e || b.many || o.material.transparent) continue; const once = own(o.geometry.attributes.position, 'onUploadCallback'); if (!once) continue; b.e = shapeOf(b.g, b.L.kind, b.L.flat, b.L.tex, o.material.alphaTest > 0 || flipped(o)); } }
export function sendNow() { send(); }   // what absorb() has gathered goes to the card now
export function low(v) { ATLAS.scale(v ? 2 : 1); }   // Low keeps its pictures at half size
export function start() { ready = loading = true; }
export function loaded() { loading = false; }   // the loading screen is about to go: from here on a little at a time
// once per frame, before the scene is drawn
export function begin(scene) {
  frame++; R && R.getDrawingBufferSize(view.value); S.addMs = S.fetchMs = 0; if (twice.length) dropTwice(); S.lastMain = S.main; S.lastShadow = S.shadow; S.main = S.shadow = 0; if (!ready) return;
  ATLAS.flush(ATLAS.pending() > 30 ? 2.5 : 1.5); const c = scene.children; if (c[c.length - 1] !== root) { const i = c.indexOf(root); if (i >= 0) c.splice(i, 1); c.push(root); root.parent = scene; }
}
// at the start of every draw of the scene (a second camera, a picture for a screen): the lists are for this draw only
export function reset() { for (const p of pages) for (const s in p.mesh) { p.mesh[s].main.n = 0; p.mesh[s].shade.n = 0; } }
export function bypass(v) { off = v; }
export const multi = () => !!gl && !!gl.getExtension('WEBGL_multi_draw');   // hundreds of things in one call: every Mac and every current browser
export const stats = () => ({ pages: pages.length, shapes: S.geos, verts: S.verts, rested: S.rested, drawn: S.lastMain, shadows: S.lastShadow, pictures: ATLAS.stats() });
