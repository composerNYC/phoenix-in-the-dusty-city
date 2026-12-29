// gfx/weather.js — the big weather: the front of a dust storm and what the sky looks like inside it, dust devils, the rainbow.
// (Rain, blown sand and loose dust are moving things: gfx/vfx.js. Wet ground: U.lkWet in gfx/look.js, painted by gfx/ground.js.)
//   dome(mesh)            gives the storm's sky depth: dark and heavy at the horizon, lighter overhead, a dull sun, slow billows
//   front(dt, on, focus)  the wall that rolls in when a storm starts. -> how much of the storm has arrived, 0..1 (1: no wall on the way)
//   billows(dt, k, cam)   heaps of dust that sweep past the camera inside a storm
//   funnel()              one dust devil: {mesh, tick(dt, x, z, grow)}
//   bow()                 the rainbow, painted in six bands with a faint second one: a mesh with material.uniforms.op
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { AIR, E, SPECIAL, q } from './look.js?v=7';
import * as VFX from './vfx.js?v=7';

const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, V3 = () => ({ value: new THREE.Vector3() }), FOGU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
const WX = .943, WZ = .333;   // where the wind blows to
const _s = new THREE.Color();
const stormCol = () => _s.copy(SPECIAL.dustNight).lerp(SPECIAL.dustDay, E.day);
function own(o) { const m = new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false }, o)); m.userData.fxWrapped = true; m.onBeforeCompile = sh => { if (o.fog) VFX.air(sh); sh.uniforms.uNoise = AIR.fxNoise; }; return m; }

// ---------------------------------------------------------------- inside: the sky of a storm
export function dome(me) {
  const u = { op: { value: 0 }, uT: VFX.CLOCK, uLow: V3(), uHigh: V3(), uSun: V3(), uSunC: V3() };
  me.material = own({ side: THREE.BackSide, uniforms: u, vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D uNoise; uniform float op, uT; uniform vec3 uLow, uHigh, uSun, uSunC; varying vec3 vD;
void main() { vec3 d = normalize( vD ); float y = max( d.y, 0. ), an = atan( d.x, d.z + 1e-5 ) / 6.2832;
  float n = texture2D( uNoise, vec2( an * 2. - uT * .012, y * .55 - uT * .004 ) ).r * .6 + texture2D( uNoise, vec2( an * 1. - uT * .026, y * .9 + .4 ) ).a * .4;
  float up = smoothstep( .015, .75, y + ( n - .45 ) * .5 * smoothstep( .0, .12, y ) ); vec3 c = mix( uLow, uHigh, up );
  float s = max( dot( d, uSun ), 0. ); c += uSunC * ( pow( s, 7. ) * .30 + smoothstep( .9975, .9990, s ) * .30 ) * ( .7 + .6 * n );
  gl_FragColor = vec4( c, op ); }` });
  return { set(dust) { u.op.value = clamp(dust * 1.15, 0, 1); me.visible = dust > .004; if (!me.visible) return; const h = E.haze; u.uLow.value.set(h.r, h.g, h.b); stormCol(); u.uHigh.value.set(_s.r * 1.04, _s.g * .98, _s.b * .90); u.uSun.value.copy(E.sunUp ? E.sunDir : E.moonDir); u.uSunC.value.set(E.key.r, E.key.g * .86, E.key.b * .62).multiplyScalar(E.sunUp ? .9 : .12); } };
}

// ---------------------------------------------------------------- the front
const FVS = `attribute float iL; uniform float uT, uGo; uniform vec3 uAt; varying vec4 vP; varying vec2 vW;
#include <common>
#include <fog_pars_vertex>
void main() { float u = position.x, v = position.y, seed = iL * 3.7, h = ( 118. + iL * 46. ) * ( .82 + .18 * sin( u * 7. + seed + uT * .21 ) + .12 * sin( u * 17. - uT * .33 + seed * 2. ) );
  float lean = v * v * 34. - ( 1. - v ) * ( 1. - v ) * 10.;                                     // the head runs ahead of its foot
  float d = uGo + iL * 46. - lean + u * u * 300. + 14. * sin( u * 26. + seed );
  vec3 p = uAt - vec3( ${WX}, 0., ${WZ} ) * d + vec3( - ${WZ}, 0., ${WX} ) * u * 1000.; p.y = v * h - 1.;
  vP = vec4( u * 1000., p.y, v, iL ); vW = vec2( u, 0. ); vec4 mvPosition = viewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FFS = `uniform sampler2D uNoise; uniform float uT, uK; uniform vec3 uLit, uMid, uDark; uniform vec2 uL; varying vec4 vP; varying vec2 vW;
#include <common>
#include <fog_pars_fragment>
// heaps piled up like the clouds of a picture book: each is a round lump, the lower ones stand in front. -> which way it faces, how high it is, how high the pile is here (for the outline)
vec4 heaps( vec2 p ) { vec2 g = floor( p ), f = p - g; float top = 0., all = 0.; vec2 n = vec2( 0. );
  for ( int j = 1; j >= -1; j-- ) for ( int i = -1; i <= 1; i++ ) { vec2 o = vec2( float( i ), float( j ) ), q = g + o, r = fract( sin( vec2( dot( q, vec2( 127.1, 311.7 ) ), dot( q, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 ), c = f - o - .5 - .20 * sin( r * 6.2832 + uT * .35 ); float R = .70 + .22 * r.x, H = 1. - dot( c, c ) / ( R * R ), s = smoothstep( .0, .16, H ); n = mix( n, c / R, s ); top = mix( top, max( H, 0. ), s ); all = max( all, H ); }   // row by row from the top down, so every lump covers the one behind it with a round edge
  return vec4( n, top, all ); }
void main() { vec2 p = vec2( vP.x + vP.w * 91., vP.y * 1.05 - uT * 5. ); vec4 A = heaps( p / 62. + vP.w * 7.3 ), B = heaps( p / 26. + vP.w * 3.9 + 3.1 ); float h = A.z * .68 + B.z * .34; vec2 n = A.xy * .78 + B.xy * .30;
  float edge = vP.z + ( .55 - A.w * .68 - B.w * .34 ) * .40, a = ( 1. - smoothstep( .80, .86, edge ) ) * ( 1. - smoothstep( .72, 1., abs( vW.x ) ) );
  float k = clamp( .56 + dot( n, uL ) * .34 + n.y * .30 + ( vP.z - .45 ) * .45, 0., 1. ); k = smoothstep( .08, .92, k );
  if ( a < .04 ) discard;   // it writes depth, so the low clouds stay behind it
  vec3 c = mix( uMid, uLit, k ); float foot = 1. - smoothstep( .02, .50, vP.z + ( h - .55 ) * .16 ); c = mix( c, uDark, foot * .72 );   // the dark band underneath
  c = mix( c, uMid, ( 1. - smoothstep( .0, .045, vP.z ) ) * .5 ); gl_FragColor = vec4( c, 1. );
  #include <fog_fragment>
  gl_FragColor.rgb = mix( c, gl_FragColor.rgb, .30 );   // it is the haze itself, so the haze in front of it hides little of it
  gl_FragColor.a = a * uK * ( vP.w > .5 ? .92 : 1. ); }`;
let wall = null, go = -1e9, was = false;
export function front(dt, on, f, dust, root) {
  const fresh = on && !was && dust < .12; was = on; if (fresh) go = 640; if (!on && go > 0) go = -1e9;
  if (go < -160) { if (wall) wall.visible = false; return 1; }
  if (!wall) {
    const g = new THREE.InstancedBufferGeometry(), src = new THREE.PlaneGeometry(2, 1, 56, 9); g.setIndex(src.index); const p = src.attributes.position.clone(); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + .5); g.setAttribute('position', p); g.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array([1, 0]), 1)); g.instanceCount = 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    wall = new THREE.Mesh(g, own({ side: THREE.DoubleSide, depthWrite: true, fog: true, vertexShader: FVS, fragmentShader: FFS, uniforms: Object.assign(FOGU(), { uT: VFX.CLOCK, uGo: { value: 0 }, uK: { value: 1 }, uAt: V3(), uLit: V3(), uMid: V3(), uDark: V3(), uL: { value: new THREE.Vector2() } }) }));
    wall.name = 'storm front'; wall.frustumCulled = false; wall.renderOrder = .5; wall.raycast = () => { }; root.add(wall);
  }
  go -= dt * 82; const u = wall.material.uniforms, s = stormCol(), kd = .35 + .65 * E.day; wall.visible = true; u.uGo.value = go; u.uAt.value.set(f.x, 0, f.z); u.uK.value = clamp((go + 60) / 110, 0, 1) * clamp((640 - go) / 90, 0, 1);
  const g = E.key; u.uLit.value.set(s.r * 1.06 * (.72 + .28 * g.r), s.g * 1.02 * (.72 + .28 * g.g), s.b * .96 * (.72 + .28 * g.b)); u.uMid.value.set(s.r * .74 * (.80 + .20 * g.r), s.g * .62 * (.80 + .20 * g.g), s.b * .60 * (.80 + .20 * g.b)); u.uDark.value.set(s.r * .34 * kd + .01, s.g * .25 * kd, s.b * .27 * kd + .012);
  u.uL.value.set(E.keyDir.x * -WZ + E.keyDir.z * WX, Math.max(.35, E.keyDir.y)).normalize();
  if (go < 260 && go > -40 && q().level > 0) for (let i = 0; i < 2; i++) { const w = R(-55, 55), d = go * .25 + R(4, 26); VFX.puff({ x: f.x - WX * d - WZ * w, y: R(.4, 3), z: f.z - WZ * d + WX * w, vx: WX * 30, vz: WZ * 30, vy: R(0, 2), size: R(2, 4), to: R(7, 11), life: R(1.2, 2), a: .34 }); }
  return clamp((150 - go) / 190, 0, 1);
}
let billT = 0;
export function billows(dt, k, c) {
  if (k < .15) return; billT -= dt; if (billT > 0) return; billT = [.5, .24, .13, .11][q().level] / k; const s = stormCol(), w = R(-20, 20), d = R(6, 26), t = Math.random() < .4 ? .56 : R(.80, 1.12), B = q().level > 1 ? 1 : .8;
  VFX.puff({ x: c.x - WX * d - WZ * w, y: Math.max(.6, c.y - 2 + R(-1, 6)), z: c.z - WZ * d + WX * w, vx: WX * R(26, 40), vz: WZ * R(26, 40), vy: R(-.4, 1.2), size: R(2.5, 5) * B, to: R(8, 14) * B, life: R(1.3, 2.2), a: .24 * k, r: s.r * t, g: s.g * t * .93, b: s.b * t * .86 });
}

// ---------------------------------------------------------------- a dust devil
const DVS = `uniform float uT, uGrow, uSeed; varying vec3 vP; varying float vK;
#include <common>
#include <fog_pars_vertex>
void main() { float t = uv.y, a = uv.x * 6.28318, in_ = position.z, r = mix( .55, 6.2, pow( t, 1.7 ) ) * mix( 1., .55, in_ ) * ( 1. + .10 * sin( a * 3. + uT * 5. + t * 9. ) ); vec3 p = vec3( cos( a ) * r, t * 30., sin( a ) * r );
  p.x += sin( t * 4.2 + uT * 1.3 + uSeed ) * 1.5 * t + t * t * 3.4; p.z += cos( t * 3.4 - uT * 1.1 + uSeed ) * 1.3 * t; p *= uGrow; vec3 w = ( modelMatrix * vec4( p, 1. ) ).xyz, n = vec3( cos( a ), - .22, sin( a ) ), v = normalize( cameraPosition - w );
  float fc = abs( dot( normalize( n ), v ) ); vK = smoothstep( .0, .75, fc ) * ( 1. - smoothstep( .55, 1., t ) ) * smoothstep( 0., .02, t + .012 ); vP = vec3( uv.x, t, dot( n.xz, normalize( vec2( viewMatrix[ 0 ].x, viewMatrix[ 2 ].x ) ) ) );
  vec4 mvPosition = viewMatrix * vec4( w, 1. ); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const DFS = `uniform sampler2D uNoise; uniform float uT, uOp; uniform vec3 uLit, uDark; uniform float uSide; varying vec3 vP; varying float vK;
#include <common>
#include <fog_pars_fragment>
void main() { float spin = uT * .62 - vP.y * ( 1.1 + .25 * sin( uT * .4 ) );   // a fixed twist. (A top that turns slower than the foot winds up for ever: after some minutes it was all thin stripes)
  vec2 p = vec2( vP.x * .25 * 1. - spin * .25, vP.y * .42 - uT * .07 + vP.x * .25 ); p.x = fract( vP.x - spin ) ; float s = abs( p.x * 2. - 1. );
  float n = texture2D( uNoise, vec2( s * .16, vP.y * .50 - uT * .09 + s * .10 ) ).r * .65 + texture2D( uNoise, vec2( s * .30 + .4, vP.y * 1.1 - uT * .16 ) ).g * .35;
  float a = smoothstep( .30 + vP.y * .16, .62 + vP.y * .12, n ) * vK * uOp; if ( a < .005 ) discard; float k = smoothstep( -.35, .55, vP.z * uSide + ( n - .5 ) * 1.6 );
  gl_FragColor = vec4( mix( uDark, uLit, k ), 1. );
  #include <fog_fragment>
  gl_FragColor.a = a; }`;
let devGeo = null;
export function funnel() {
  if (!devGeo) { const p = [], uv = [], ix = []; for (let s = 0; s < 2; s++) { const o = p.length / 3; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 22; i++) { p.push(0, 0, s); uv.push(i / 22, j / 14); } for (let j = 0; j < 14; j++) for (let i = 0; i < 22; i++) { const a = o + j * 23 + i; ix.push(a, a + 1, a + 23, a + 1, a + 24, a + 23); } } devGeo = new THREE.BufferGeometry(); devGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); devGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); devGeo.setIndex(ix); devGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 15, 0), 22); }
  const u = Object.assign(FOGU(), { uT: VFX.CLOCK, uGrow: { value: 1 }, uSeed: { value: Math.random() * 9 }, uOp: { value: .5 }, uSide: { value: 1 }, uLit: V3(), uDark: V3() }), me = new THREE.Mesh(devGeo, own({ side: THREE.DoubleSide, fog: true, uniforms: u, vertexShader: DVS, fragmentShader: DFS })); me.name = 'dust devil'; me.frustumCulled = false; me.renderOrder = 1; me.raycast = () => { }; let t = 0;
  return { mesh: me, tick(dt, x, z, grow, cam) {
    const g = E.ground0, s = E.groundSh; u.uGrow.value = grow; u.uOp.value = .62 * clamp(grow * 1.4, 0, 1); u.uLit.value.set(g.r * 1.04, g.g, g.b * .96); u.uDark.value.set((g.r + s.r) * .44, (g.g + s.g) * .41, (g.b + s.b) * .42);
    const vx = x - cam.x, vz = z - cam.z; u.uSide.value = E.keyDir.x * -vz + E.keyDir.z * vx > 0 ? 1 : -1; t -= dt; if (t > 0) return; t = q().level > 1 ? .07 : .15;   // it tears dust off the ground all round its foot
    const a = R(0, 6.283), r = R(.8, 2.4) * grow; VFX.puff({ x: x + Math.cos(a) * r, y: .2, z: z + Math.sin(a) * r, vx: -Math.sin(a) * 6 + Math.cos(a) * 2, vz: Math.cos(a) * 6 + Math.sin(a) * 2, vy: R(.6, 2.4), size: 1.1 * grow, to: 3.8 * grow, life: R(1, 1.8), a: .42 });
  } };
}

// ---------------------------------------------------------------- the rainbow
export function bow() {
  const m = own({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { op: { value: 0 } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float op; varying vec2 vP;
vec3 band( float t ) { vec3 C[ 6 ]; C[ 0 ] = vec3( .46, .24, .95 ); C[ 1 ] = vec3( .14, .50, 1. ); C[ 2 ] = vec3( .16, .80, .42 ); C[ 3 ] = vec3( 1., .84, .16 ); C[ 4 ] = vec3( 1., .50, .12 ); C[ 5 ] = vec3( .98, .20, .26 ); float x = clamp( t, 0., .9999 ) * 6., i = floor( x ), f = smoothstep( .72, 1., fract( x ) ); vec3 a = C[ 5 ], b = C[ 5 ]; for ( int k = 0; k < 6; k ++ ) { if ( float( k ) == i ) a = C[ k ]; if ( float( k ) == min( i + 1., 5. ) ) b = C[ k ]; } return mix( a, b, f ); }
void main() { float r = length( vP ), t = ( r - 812. ) / 96., w = ( r - 1024. ) / 74.; float a = smoothstep( 0., .10, t ) * ( 1. - smoothstep( .90, 1., t ) ), b = smoothstep( 0., .16, w ) * ( 1. - smoothstep( .84, 1., w ) ) * .32;
  float glow = smoothstep( 640., 812., r ) * ( 1. - step( 812., r ) ) * .10; vec3 c = band( t ) * a * .62 + band( 1. - w ) * b * .62 + vec3( 1. ) * glow; float A = a * .50 + b * .50 + glow * .5; float feet = smoothstep( 0., 260., vP.y - 250. ); gl_FragColor = vec4( c, A ) * op * mix( .55, 1., feet ); }` });
  const me = new THREE.Mesh(new THREE.RingGeometry(640, 1100, 96, 1, 0, Math.PI), m); me.name = 'rainbow'; me.frustumCulled = false; me.renderOrder = -1; me.raycast = () => { }; return me;
}
