// gfx/fire.js — every flame of the game: the Man, the Temple, flame cannons, burn barrels, the flare of Crude Awakening.
// Fire is drawn as tongues, not dots. A tongue is a strip that bends along its own curve; its outline and four steps of paint (crimson,
// orange, yellow, pale heart) are cut out of moving noise, so the tips curl, tear and break into embers. The card works out all of the
// motion from a clock and one row of numbers per tongue: nothing is sent to it while a fire burns.
//   fire(o)     a great fire, in place of makeFire's particles: {intensity, alive, update(dt)}. o: scene, camera, VFX, x, z, radius, height, calm
//               calm: the Temple. Taller, slower, narrower tongues in rose and gold, few sparks
//   smoke(o)    the column over it, lit from below: {intensity, alive, update(dt)}
//   breath(x,y,z, k)   one shot of a flame cannon, straight up; jet(x,y,z, dx,dy,dz, speed, size, life, hot, late) is one tongue of it, any way round
//   torch(at, size, wide)   a small steady flame. at: {x,y,z}, or an Object3D it follows. -> {size, wide, on}
//   heat(cam)   where the air shimmers over a great fire, for the last pass (null: nowhere near one)
//   blast()     shaders for a cloud of points that is fire and smoke at once (Crude Awakening, crude.js)
//   start(ctx), tick(cam)   once at the start; once per step of the game
// Quality: tongues per great fire are Q.fire (30 / 60 / 90 / 120). Strips instead of square cards and a cap on their width keep them
// under about 6 layers deep.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { AIR, E, SAFE, q } from './look.js?v=6';
import { lamp } from './lamps.js?v=5';
import * as LF from './lightfield.js?v=5';
import * as VFX from './vfx.js?v=6';

const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const PAINT = {   // edge, body, light, heart (how bright: a little over 1, so the heart glows and the outline stays a colour)
  fire: [[.42, .035, .035], [1.12, .20, .03], [1.35, .56, .07], [1.55, 1.12, .50]],
  calm: [[.40, .030, .16], [1.02, .20, .16], [1.26, .58, .20], [1.42, 1.12, .70]],
};
const CLOCK = VFX.CLOCK;

// ================================================================ the tongue
const SEG = 7;
function strip() {
  const p = [], ix = []; for (let i = 0; i <= SEG; i++) p.push(-1, i / SEG, 0, 1, i / SEG, 0); for (let i = 0; i < SEG; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return g;
}
const VS = `
attribute vec4 iA, iB;
#ifndef GREAT
attribute vec4 iC;
#endif
uniform float uT; uniform vec3 uAt; uniform vec4 uFire;   // how strong, radius, height, pace
uniform vec2 uWind;
varying vec2 vU; varying vec4 vF;   // vF: seed, how far it has burnt out, height in metres, how soft it meets things
#include <common>
#include <fog_pars_vertex>
float h11( float n ) { return fract( sin( n * 127.1 + 3.7 ) * 43758.5453 ); }
void main() {
  float v = position.y, u = position.x, w, h, burnt = 0., sway, seed = iA.x; vec3 base, axis = vec3( 0., 1., 0. );
  #ifdef GREAT
    // iA: seed, place in the queue, free (0 rooted, 1 a lick that has torn off), pace.  iB: width, height, lean, distance from the middle
    float on = smoothstep( iA.y * .92, iA.y * .92 + .16, uFire.x ), t = uT * uFire.w * iA.w + seed * 7., cyc = floor( t ), p = fract( t ), H = uFire.z * ( .34 + .66 * min( uFire.x, 1. ) ) * ( 1. + .32 * max( uFire.x - 1., 0. ) );
    float a = h11( seed * 91. + cyc ) * 6.2832, rr = uFire.y * iB.w * sqrt( h11( seed * 37. + cyc * 1.7 ) ), life = sin( 3.14159 * pow( p, .8 ) );
    vec3 foot = uAt + vec3( cos( a ) * rr, 0., sin( a ) * rr );
    if ( iA.z < .5 ) { h = H * iB.y * ( .22 + .78 * life ); w = iB.x * uFire.y * ( .55 + .45 * life ); base = foot - vec3( 0., h * .06, 0. ); base.xz -= ( foot.xz - uAt.xz ) * .22; burnt = smoothstep( .62, 1., p ) * .55; axis = normalize( vec3( ( uAt.xz - foot.xz ) / uFire.z * .9 + uWind, 1. ).xzy ); }
    else { float y = mix( .30, 1.12, p ); h = H * iB.y * ( 1. - p * .45 ); w = iB.x * uFire.y * ( 1. - p * .55 ); base = mix( foot, uAt, .35 + .45 * y ) + vec3( 0., H * y, 0. ); base.xz += uWind * H * y * y * 1.1 + vec2( sin( t * 5. + seed * 40. ), cos( t * 4.3 + seed * 23. ) ) * uFire.y * .10 * y; burnt = .12 + p * .85; }
    w *= on; h *= on; sway = uFire.w;
  #else
    #ifdef JET
      // iA: seed, born, life, heat.  iB: where from, size.  iC: which way, how fast
      float age = uT - iA.y, k = age / iA.z; if ( k < 0. || k >= 1. ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
      float go = ( 1. - exp( - 2.3 * age ) ) / 2.3; axis = normalize( iC.xyz + vec3( 0., k * .35, 0. ) ); base = iB.xyz + iC.xyz * iC.w * go + vec3( 0., 1.6 * age * age, 0. );
      float s = iB.w * ( .38 + 1.1 * pow( k, .55 ) ); w = s * .50; h = s * 1.75; base -= axis * h * .35; burnt = k * k * 1.25 + ( 1. - iA.w ) * .25; sway = 2.2;
    #else
      // iA: seed, width, height, on.  iB: foot
      w = iA.y * iA.w; h = iA.z * iA.w * ( .86 + .14 * sin( uT * 3.1 + seed * 50. ) ); base = iB.xyz; sway = 1.5; burnt = .10; axis = normalize( vec3( uWind * .8, 1. ).xzy );
    #endif
  #endif
  // a card that turns round its own axis toward the camera
  vec3 toCam = cameraPosition - ( base + axis * h * .5 ), side = cross( axis, toCam ); float sl = length( side ); side = sl > 1e-3 ? side / sl : vec3( 1., 0., 0. );
  axis = normalize( axis + vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y ) * .30 );
  float tt = uT * sway, bend = ( sin( tt * 1.9 + seed * 44. - v * 2.6 ) * .30 * v * v + sin( tt * 1.13 + seed * 71. ) * .34 * v * v * v ) * min( w * 1.5, h * .42 );
  #ifdef JET
    float foot_ = sqrt( smoothstep( 0., .34, v ) );   // a drop with a round end, not cut off flat
  #else
    float foot_ = mix( .74, 1., smoothstep( 0., .26, v ) );
  #endif
  float body = foot_ * mix( 1., pow( max( 1. - v, 0. ), .62 ), smoothstep( .18, 1., v ) );
  vec3 P = base + axis * h * v + side * ( u * w * .5 * ( body + .10 ) + bend );
  vec4 mvPosition = viewMatrix * vec4( P, 1. ); gl_Position = projectionMatrix * mvPosition;
  vU = vec2( u, v ); vF = vec4( seed, burnt, h, clamp( w * .35, .08, 3. ) );
  #include <fog_vertex>
}`;
const FS = `
uniform sampler2D uNoise, tDepth; uniform vec4 uDep; uniform float uT, uPace, uTear; uniform vec3 uPaint[ 4 ]; varying vec2 vU; varying vec4 vF;
#include <common>
#include <fog_pars_fragment>
float zOf( float d ) { return uDep.z * uDep.w / ( uDep.w - d * ( uDep.w - uDep.z ) ); }
void main() {
  float u = vU.x, v = vU.y, up = uT * uPace, m = clamp( vF.z, .6, 26. ) * .010 + .05;
  // two sheets of noise rise through the tongue, the finer one faster
  float a = texture2D( uNoise, vec2( u * .036 + vF.x * 3.1, v * m * 1.15 - up * .080 + vF.x ) ).r, b = texture2D( uNoise, vec2( u * .026 - vF.x * 2.3, v * m * .95 - up * .125 - vF.x ) ).a, c = texture2D( uNoise, vec2( u * .05 + vF.x * 1.7, v * m * 1.4 - up * .165 ) ).g;
  float x = u + ( a - .5 ) * ( .5 + 1.7 * v );
  float d = .97 - abs( x ) - ( b - .36 ) * ( .42 + 1.0 * v ) - vF.y * ( .35 + .65 * v );   // inside the flame above 0
  d -= smoothstep( .52, 1., v ) * ( .10 + ( c - .30 ) * uTear );                           // the tip tears into pieces
  d *= smoothstep( 0., .05, v ) ;
  float aa = clamp( fwidth( d ) * 1.2, .02, .20 ), A = smoothstep( 0., aa + .03, d ); if ( A < .004 ) discard;
  float heat = d * ( 1.35 - .55 * v ) + ( .20 - v * .34 ) * step( .001, v ) - vF.y * .22;
  vec3 col = mix( uPaint[ 0 ], uPaint[ 1 ], smoothstep( .055, .055 + aa + .05, heat ) ); col = mix( col, uPaint[ 2 ], smoothstep( .30, .30 + aa + .07, heat ) ); col = mix( col, uPaint[ 3 ], smoothstep( .60, .60 + aa + .10, heat ) );
  if ( uDep.x > 0. ) A *= clamp( ( zOf( texture2D( tDepth, gl_FragCoord.xy * uDep.xy ).x ) - zOf( gl_FragCoord.z ) ) / vF.w + .2, 0., 1. );
  gl_FragColor = vec4( col, 1. ); vec3 raw = col;
  #include <fog_fragment>
  col = mix( raw, gl_FragColor.rgb, .55 );
  gl_FragColor = vec4( col * A, A * mix( .94, .72, smoothstep( .3, .8, heat ) ) );   // it covers what is behind it, the heart a little less: fires add up without going white
}`;
let fxUni = null; const vec3s = L => L.map(c => new THREE.Vector3(...c));
function material(def, u, paint) {
  const m = new THREE.ShaderMaterial({ defines: def, uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uT: CLOCK, uAt: { value: new THREE.Vector3() }, uFire: { value: new THREE.Vector4(0, 1, 1, 1) }, uWind: { value: new THREE.Vector2(.05, .02) }, uPace: { value: 1 }, uTear: { value: 1.15 }, uPaint: { value: vec3s(PAINT[paint || 'fire']) } }, u),
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = sh => { VFX.air(sh); sh.uniforms.uNoise = AIR.fxNoise; }; m.userData.fxWrapped = true; return m;
}
function mesh(geo, mat, name, order) { const o = new THREE.Mesh(geo, mat); o.name = name; o.frustumCulled = false; o.renderOrder = order; o.raycast = () => { }; o.matrixAutoUpdate = false; o.visible = false; return o; }

// ================================================================ a great fire
const WIND = new THREE.Vector2(.10, .035), greats = [];
export function fire(o) {
  const calm = !!o.calm, N = 120, geo = strip(), A = new Float32Array(N * 4), B = new Float32Array(N * 4), H = o.height * (calm ? 1.45 : 1);
  // the queue: a spread-out order, so a weak fire is a small fire everywhere, not a corner of a big one
  for (let i = 0; i < N; i++) { const free = i % (calm ? 8 : 4) === 3 ? 1 : 0, skirt = !free && i % 4 === 1, k = i * 4; A.set([(i * .61803) % 1, 0, free, R(.85, 1.2)], k); B.set(free ? [R(.26, .42), R(.13, .24), 0, 1] : skirt ? [R(.70, .95) * (calm ? .75 : 1), R(.16, .30), 0, 1.12] : calm ? [R(.40, .60), R(.42, 1), 0, .72] : [R(.62, .95), R(.36, .88) * (i % 7 ? 1 : 1.15), 0, .82], k); }
  geo.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
  const pace = calm ? .17 : .38, mat = material({ GREAT: '' }, { uPace: { value: calm ? .55 : 1 }, uTear: { value: calm ? .8 : 1.2 } }, calm ? 'calm' : 'fire'), me = mesh(geo, mat, 'great fire', 3); o.scene.add(me);
  mat.uniforms.uAt.value.set(o.x, 0, o.z); mat.uniforms.uWind.value.copy(WIND);
  const light = lamp(calm ? 0xff9a52 : 0xff7a2a, 0, 0, 2); light.position.set(o.x, o.height * .35, o.z); o.scene.add(light);
  let n = 0, ember = 0; const f = { intensity: 0, alive: false, k: 0, x: o.x, z: o.z, H, R: o.radius, calm, update(dt) {
    if (f.intensity <= 0 && f.k < .003) { if (me.visible) { me.visible = false; light.intensity = 0; f.alive = false; f.k = 0; } return; }
    f.k += (f.intensity - f.k) * Math.min(1, dt * 1.6); f.alive = true; me.visible = true;
    const want = Math.round(q().fire * (calm ? .7 : 1)); if (want !== n) { n = want; for (let i = 0; i < N; i++) A[i * 4 + 1] = i / n; geo.attributes.iA.needsUpdate = true; geo.instanceCount = n; }
    const t = CLOCK.value, breath = SAFE.flame(t * (calm ? .55 : .8), .16, o.x); mat.uniforms.uFire.value.set(f.k, o.radius, H, pace);
    light.intensity = f.k * (calm ? 8200 : 11900) * breath; f.glow = f.k * breath;
    // embers: a steady stream that rides the hot air up and out
    ember += dt * Math.min(1.3, f.k) * (calm ? 9 : 46) * Math.min(1, q().particles / 2000); const far = o.camera.position.distanceToSquared(light.position) > 900 * 900; if (far) ember = 0;
    while (ember > 1) { ember--; const a = R(0, TAU), r = Math.sqrt(Math.random()) * o.radius * .8, y = H * R(.10, .75) * Math.min(1, f.k); VFX.ember(o.x + Math.cos(a) * r, y, o.z + Math.sin(a) * r, R(-3, 3) + WIND.x * 60, calm ? R(4, 8) : R(9, 20), R(-3, 3) + WIND.y * 60, calm ? R(5, 9) : R(2.4, 5), calm ? R(.16, .30) : R(.14, .34)); }
  } };
  greats.push(f); return f;
}
const _c = new THREE.Color();
// the light of a great fire on the playa, hundreds of metres out, and the glow in the air round it. Called once by vfx.js
export function start(ctx) {
  LF.move(put => { for (const f of greats) if (f.k > .02) { const g = Math.min(1.25, f.glow || 0), r = 90 + 150 * Math.min(1, f.k); put(f.x, f.z, 1, f.calm ? .40 : .33, f.calm ? .12 : .045, r, .50 * g); put(f.x, f.z, 1, .52, .13, f.R * 3.2, .45 * g); } });
  VFX.each(() => { for (const f of greats) if (f.k > .02) { const g = Math.min(1.2, f.glow || 0), s = f.H * (.8 + .9 * Math.min(1, f.k)); _c.setRGB(1, f.calm ? .40 : .33, f.calm ? .13 : .07); VFX.glow(f.x, f.H * .32, f.z, s * 2.4, _c, .20 * g * (.35 + .65 * E.night)); } });
  buildSmall(ctx);
}
// for the last pass: {x, y, z, r, k} of the strongest fire near the camera, or null
export function heat(cam) { let b = null; for (const f of greats) if (f.k > .1 && (!b || f.k > b.k)) { const d = Math.hypot(cam.x - f.x, cam.z - f.z); if (d < 420) b = { x: f.x, y: f.H * .62, z: f.z, r: f.H * .55, k: Math.min(1, f.k) * clamp((420 - d) / 160, 0, 1) }; } return b; }
export const strongest = () => { let b = null; for (const f of greats) if (!b || f.k > b.k) b = f; return b; };

// ================================================================ the smoke over it
const SVS = `
attribute vec4 iA; uniform float uT, uPow, uTurn; uniform vec4 uAt; uniform vec2 uWind; uniform vec3 uKey;   // uAt: x, base, z, radius
varying vec2 vUvA, vQ; varying vec4 vS; varying vec2 vDn, vKy;   // vS: how thick, heat from below, seed, torn
#include <common>
#include <fog_pars_vertex>
void main() {
  float p = fract( uT / uTurn + iA.x ), cyc = floor( uT / uTurn + iA.x ), a = fract( sin( ( iA.x * 91. + cyc ) * 12.9898 ) * 43758.5453 ) * 6.2832, up = ( 1. - pow( 1. - p, 1.45 ) ) * uAt.w * 17.;
  float on = smoothstep( iA.y * .8, iA.y * .8 + .25, uPow ), s = uAt.w * mix( 2.0, 5.6, pow( p, .75 ) ) * iA.z;
  vec3 c = vec3( uAt.x + cos( a ) * uAt.w * ( .35 + p * .8 ), uAt.y + up, uAt.z + sin( a ) * uAt.w * ( .35 + p * .8 ) ); c.xz += uWind * ( up + up * up * .0042 );
  float r = iA.w + ( iA.x - .5 ) * p * 2.2, C = cos( r ), S = sin( r ); vec2 q = position.xy * s; vec4 mvPosition = viewMatrix * vec4( c, 1. ); mvPosition.xy += vec2( C * q.x - S * q.y, S * q.x + C * q.y ); gl_Position = projectionMatrix * mvPosition;
  vQ = position.xy * 2.; float id = floor( iA.x * 3.99 ); vUvA = ( uv + vec2( mod( id, 2. ), floor( id / 2. ) ) ) * .5;
  // where 'down' and the key light are, seen from the turned picture
  vec3 dn = ( viewMatrix * vec4( normalize( vec3( uAt.x, uAt.y, uAt.z ) - c + vec3( 0., - 1., 0. ) ), 0. ) ).xyz, ky = ( viewMatrix * vec4( uKey, 0. ) ).xyz; vDn = vec2( C * dn.x + S * dn.y, - S * dn.x + C * dn.y ); vKy = vec2( C * ky.x + S * ky.y, - S * ky.x + C * ky.y );
  vS = vec4( on * smoothstep( 0., .10, p ) * ( 1. - smoothstep( .45, 1., p ) ), exp( - up / ( uAt.w * 7.5 ) ), iA.x, p );
  #include <fog_vertex>
}`;
const SFS = `
uniform sampler2D map; uniform vec3 uLit, uDark, uHot; uniform float uThick; varying vec2 vQ, vUvA, vDn, vKy; varying vec4 vS;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D( map, vUvA ); float cut = vS.w * .18, a = smoothstep( cut, cut + .75, t.a * ( .30 + .85 * smoothstep( .04, .62, t.b ) ) ) * ( 1. - smoothstep( .10, .88, dot( vQ, vQ ) ) ) * vS.x; if ( a < .006 ) discard;   // thick in the middle, nothing at the rim: the heaps melt into one another
  vec2 n = t.rg * 2. - 1.; float k = smoothstep( -.6, .95, dot( n, vKy ) + .15 ), g = smoothstep( -.5, .9, dot( n, vDn ) + .10 );
  vec3 c = mix( uDark, uLit, k ) * ( .86 + .24 * t.b );
  float h = vS.y * g * ( .55 + .45 * t.b ) + vS.y * vS.y * .35; c = mix( c, uHot * vec3( 1., .62 + .38 * h, .6 + .4 * h ), clamp( h, 0., 1. ) );
  gl_FragColor = vec4( c, 1. );
  #include <fog_fragment>
  gl_FragColor.a = a * uThick;
}`;
export function smoke(o) {
  const N = 40, geo = new THREE.InstancedBufferGeometry(), A = new Float32Array(N * 4); geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < N; i++) A.set([(i * .61803) % 1, 0, R(.85, 1.2), R(0, TAU)], i * 4); geo.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const u = Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uT: CLOCK, uPow: { value: 0 }, uTurn: { value: o.calm ? 30 : 21 }, uAt: { value: new THREE.Vector4(o.x, o.base * (o.calm ? 1.15 : .62), o.z, o.radius * (o.calm ? 1.55 : 1.45)) }, uThick: { value: o.calm ? .95 : .88 }, uWind: { value: WIND.clone().multiplyScalar(3.4) }, uKey: { value: new THREE.Vector3(0, 1, 0) }, map: { value: VFX.puffPicture() }, uLit: { value: new THREE.Vector3() }, uDark: { value: new THREE.Vector3() }, uHot: { value: new THREE.Vector3() } });
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SVS, fragmentShader: SFS, transparent: true, depthWrite: false, fog: true }); m.onBeforeCompile = sh => VFX.air(sh); m.userData.fxWrapped = true; const me = mesh(geo, m, 'fire smoke', 2); o.scene.add(me);
  let n = 0; const s = { intensity: 0, alive: false, k: 0, update(dt) {
    if (s.intensity <= .02 && s.k < .02) { me.visible = false; s.alive = false; return; }
    s.k += (Math.min(1, s.intensity * 1.6) - s.k) * Math.min(1, dt * .45); s.alive = true; me.visible = true; u.uPow.value = s.k;
    const want = [12, 20, 28, 38][q().level]; if (want !== n) { n = want; for (let i = 0; i < N; i++) A[i * 4 + 1] = i / n; geo.attributes.iA.needsUpdate = true; geo.instanceCount = n; }
    const d = E.day, S = AIR.fxShade.value, K = E.key, k = Math.min(1, s.intensity) * SAFE.flame(CLOCK.value * .7, .14, 5);
    u.uKey.value.copy(E.keyDir); u.uLit.value.set(.046 + .40 * d * (.6 + .4 * K.r), .040 + .36 * d * (.6 + .4 * K.g), .078 + .34 * d * (.6 + .4 * K.b)); u.uDark.value.set(.010 + .17 * d + S.r * .10, .008 + .13 * d + S.g * .10, .020 + .15 * d + S.b * .10);
    const hot = k * (.30 + .70 * E.night) * (o.calm ? .75 : 1), warm = (.06 + hot) * E.night;   // at night the whole column is a warm brown that stands out from the sky, brightest underneath
    u.uLit.value.x += .30 * warm; u.uLit.value.y += .135 * warm; u.uLit.value.z += .115 * warm; u.uDark.value.x += .115 * warm; u.uDark.value.y += .040 * warm; u.uDark.value.z += .055 * warm; u.uHot.value.set(1.05 * hot + .10 * d, .33 * hot + .05 * d, .085 * hot + .03 * d);
  } };
  return s;
}

// ================================================================ small fires: cannons, barrels, flares
const JETS = 160, TORCHES = 96; let jets = null, torches = null, jetCur = 0, jetEnd = -1, jetLo = 1e9, jetHi = -1; const lit = [];
function buildSmall(ctx) {
  const mk = (N, names, mat, name) => { const g = strip(), at = {}; for (const k of names) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); at[k] = a; } const me = mesh(g, mat, name, 3); g.instanceCount = N; ctx.root.add(me); return { me, at, g }; };
  jets = mk(JETS, ['iA', 'iB', 'iC'], material({ JET: '' }, { uPace: { value: 2.6 }, uTear: { value: 1.5 } }), 'flame jets'); jets.at.iA.array.fill(-1e6); torches = mk(TORCHES, ['iA', 'iB', 'iC'], material({}, { uPace: { value: 1.7 }, uTear: { value: 1.2 } }), 'small flames');
}
// late: seconds until it starts, so a breath of fire leaves the horn piece by piece
export function jet(x, y, z, dx, dy, dz, speed, size, life, hot = 1, late = 0) {
  if (!jets) return; const i = jetCur, k = i * 4; jetCur = (jetCur + 1) % JETS; const b = CLOCK.value + late; jets.at.iA.array.set([Math.random(), b, life, hot], k); jets.at.iB.array.set([x, y, z, size], k); jets.at.iC.array.set([dx, dy, dz, speed], k); jetEnd = Math.max(jetEnd, b + life); jetLo = Math.min(jetLo, i); jetHi = Math.max(jetHi, i);
}
// a flame cannon: eight tongues up the same column, a puff of smoke after them
export function breath(x, y, z, k = 1) {
  const n = q().level < 1 ? 4 : 7; for (let i = 0; i < n; i++) jet(x + R(-.12, .12), y, z + R(-.12, .12), R(-.07, .07), 1, R(-.07, .07), R(12, 21) * k, R(2.3, 3.5) * k, R(.62, .98), 1, i * .045);
  for (let i = 0; i < 9; i++) VFX.ember(x, y + R(1, 4) * k, z, R(-2, 2), R(6, 15) * k, R(-2, 2), R(.7, 1.5), R(.05, .09));
  if (q().level > 0) for (let i = 0; i < 2; i++) VFX.puff({ x, y: y + (6.5 + i * 2) * k, z, vx: R(-.6, .9), vy: R(1.8, 3), vz: R(-.6, .6), size: 1.7 * k, to: 4.6 * k, life: R(1.8, 2.6), a: .26, r: .20, g: .16, b: .20, late: .45 + i * .12, air: true });
}
export function torch(at, size = 1, wide = .62) { const t = { at, size, wide, on: 1, seed: (lit.length * .37) % 1 }; lit.push(t); return t; }
const _v = new THREE.Vector3(), near = [], byDist = (a, b) => a.d - b.d;
export function tick(cam) {
  if (!jets) return; jets.me.visible = jetEnd > CLOCK.value;
  if (jetHi >= 0) { for (const k in jets.at) VFX.send(jets.at[k], jetLo, jetHi); jetLo = 1e9; jetHi = -1; }
  let n = 0; const A = torches.at.iA.array, B = torches.at.iB.array;
  near.length = 0; for (const t of lit) { if (!(t.on > .01)) continue; if (t.at.isObject3D) { _v.setFromMatrixPosition(t.at.matrixWorld); let o = t.at.parent, v = true; while (o) { v = v && o.visible; o = o.parent; } if (!v) continue; } else _v.set(t.at.x, t.at.y, t.at.z);
    const d = _v.distanceTo(cam), far = 70 + t.size * 60; if (d > far) continue; t.d = d; t.x = _v.x; t.y = _v.y; t.z = _v.z; near.push(t); }
  if (near.length * 3 > TORCHES) near.sort(byDist);   // too many: the far ones wait
  for (const t of near) { if (n > TORCHES - 3) break; const d = t.d, far = 70 + t.size * 60, s = t.size * Math.min(1, (far - d) / (far * .15));
    // three tongues: a tall one, a wide low one, a small wild one
    for (let j = 0; j < 3; j++) { const k = n++ * 4, w = [1, 1.15, .55][j] * t.wide * s, h = [1.25, .78, 1.0][j] * s, a = t.seed * 9 + j * 2.1; A[k] = (t.seed + j * .31) % 1; A[k + 1] = w; A[k + 2] = h; A[k + 3] = t.on; B[k] = t.x + Math.cos(a) * .13 * j * s * t.wide; B[k + 1] = t.y; B[k + 2] = t.z + Math.sin(a) * .13 * j * s * t.wide; } }
  torches.me.visible = n > 0; torches.g.instanceCount = n; if (n) for (const k of ['iA', 'iB']) { const a = torches.at[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
}
// a cloud of points as billows: every point is a lump of smoke or fire from the puff picture, turned its own way, lit from the side the light is on
export function blast() {
  const u = () => ({ uScale: { value: 500 }, map: { value: VFX.puffPicture() }, uKy: { value: _ky }, uK: { value: _kk }, uTn: { value: _kt } });
  const vert = `attribute vec3 color; attribute float alpha, size; uniform float uScale; varying vec3 vC; varying float vA; varying vec4 vR;
void main() { vC = color; vA = alpha; float s = fract( size * 7.31 + float( gl_VertexID ) * .61803 ), r = s * 6.2832; vR = vec4( cos( r ), sin( r ), floor( fract( s * 13. ) * 3.99 ), s ); vec4 mv = modelViewMatrix * vec4( position, 1. ); vA *= smoothstep( 4., 24., - mv.z );   // a chunk on the lens would be a flash
  gl_PointSize = alpha > .003 ? 1.22 * size * uScale / max( 1., - mv.z ) : 0.; gl_Position = alpha > .003 ? projectionMatrix * mv : vec4( 2., 2., 2., 1. ); }`;
  const pick_ = `uniform sampler2D map; uniform vec3 uKy, uTn; uniform vec2 uK; varying vec3 vC; varying float vA; varying vec4 vR;
vec4 lump( out vec2 n ) { vec2 q = vec2( gl_PointCoord.x - .5, .5 - gl_PointCoord.y ); q = vec2( vR.x * q.x - vR.y * q.y, vR.y * q.x + vR.x * q.y ); if ( max( abs( q.x ), abs( q.y ) ) > .495 ) discard; vec4 t = texture2D( map, ( q + .5 + vec2( mod( vR.z, 2. ), floor( vR.z / 2. ) ) ) * .5 ); vec2 m = t.rg * 2. - 1.; n = vec2( vR.x * m.x + vR.y * m.y, - vR.y * m.x + vR.x * m.y ); return t; }`;
  return { vert, uniforms: u, tick() { const e = VFX.eye(); if (!e) return; const m = Math.max(E.key.r, E.key.g, E.key.b, .01), d = E.day; _kt.set(.72 + .36 * d * E.key.r / m, .78 + .24 * d * E.key.g / m, 1.35 - .60 * d + .22 * d * E.key.b / m); _d.copy(E.keyDir).transformDirection(e); _ky.copy(_d); _kk.set(.40 + .30 * E.night, 1.06 + .10 * E.day); },
    smoke: pick_ + `
void main() { vec2 n; vec4 t = lump( n ); float a = smoothstep( .10, .62, t.a ) * vA; if ( a < .01 ) discard; float hot = clamp( vC.r - vC.b * 1.15, 0., 1. ), k = smoothstep( -.40, .80, dot( n, uKy.xy ) + .16 ), g = smoothstep( -.3, .7, - n.y ); k = mix( k, smoothstep( .36, .64, k ), .55 ); g = mix( g, smoothstep( .35, .65, g ), .5 );
  vec3 c = vC * mix( uTn * mix( uK.x, uK.y, k ), vec3( mix( .34, 1.25, g ) ), hot ); gl_FragColor = vec4( c, a ); }`,   // cool smoke by the sun or the moon, hot smoke from the fire below it
    fire: pick_ + `
void main() { vec2 n; vec4 t = lump( n ); float T = vC.g * .72 + vC.b * .32, a = smoothstep( .16, .60, t.a ) * vA * smoothstep( 0., .24, T + .04 ); if ( a < .01 ) discard; float g = smoothstep( -.5, .8, - n.y ), e = t.b * .52 + T * .50 + g * .16 - .14;   // four steps of paint, hottest where the lump is thick and faces the fire
  vec3 c = mix( vec3( .40, .035, .035 ), vec3( 1.05, .19, .03 ), smoothstep( .16, .24, e ) ); c = mix( c, vec3( 1.28, .54, .07 ), smoothstep( .44, .52, e ) ); c = mix( c, vec3( 1.40, 1.02, .42 ), smoothstep( .76, .84, e ) ); gl_FragColor = vec4( c * a, a * .92 ); }` };
}
const _kt = new THREE.Vector3(1, 1, 1), _ky = new THREE.Vector3(0, 1, 0), _kk = new THREE.Vector2(.5, 1.1), _d = new THREE.Vector3();
export const stats = () => ({ great: greats.map(f => +f.k.toFixed(2)), torches: lit.length, jets: jetEnd > CLOCK.value });
