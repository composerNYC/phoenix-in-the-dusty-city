// fx.js — global look for "Phoenix in the Dusty City"
// Patches three.js shader chunks once, for every material:
//  - height fog: thick near the playa floor, thin up high (great for skydiving), with warm in-scatter toward the sun
//  - stylized rim light: a soft sky-colored edge on characters, cars and art, masked off flat ground
// All values live in shared uniform objects (FX), updated once per frame by the game.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { AIR, OLD } from './gfx/look.js?v=4';
import * as SHADE from './gfx/shade.js?v=3';
import { famOf } from './gfx/surface.js?v=3';

export const FX = {
  fxSunDir: { value: new THREE.Vector3(0, 1, 0) },   // normalized, world space
  fxSunFog: { value: new THREE.Color(0, 0, 0) },     // in-scatter color toward the sun
  fxFalloff: { value: 0.012 },                       // height fog falloff per meter
  fxHeightAmt: { value: 1 },                         // 0 = plain distance fog, 1 = full height fog
  fxRim: { value: new THREE.Color(0, 0, 0) },        // rim light color * strength
  fxRimPow: { value: 3.0 },
  fxDust: { value: new THREE.Vector2(0.65, 0.12) },     // playa dust: x = splash on low walls, y = film on upward faces
  fxDustCol: { value: new THREE.Color(0.55, 0.45, 0.33) }, // linear playa color (darker when wet)
  ...(OLD ? {} : AIR),                                     // the painted light model (gfx/shade.js, gfx/look.js)
};

let installed = false;
export function installFX() {
  if (installed) return; installed = true;
  const C = THREE.ShaderChunk;

  C.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogRay;
#endif`;
  // world-space ray from camera to vertex: (mvPosition * viewMatrix) == inverse(view) rotation for orthonormal views
  C.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogRay = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif`;
  C.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogRay;
  uniform vec3 fxSunDir;
  uniform vec3 fxSunFog;
  uniform float fxFalloff;
  uniform float fxHeightAmt;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  C.fog_fragment = `
#ifdef USE_FOG
  float fxDist = length( vFogRay );
  float fxDens = 1.0;
  if ( fxFalloff > 0.0 ) {
    float camH = max( cameraPosition.y, 0.0 );
    float ry = vFogRay.y;
    float a = exp( - fxFalloff * camH );
    fxDens = abs( ry ) > 0.05 ? ( a - exp( - fxFalloff * max( camH + ry, 0.0 ) ) ) / ( fxFalloff * ry ) : a;
    fxDens = mix( 1.0, clamp( fxDens, 0.0, 1.0 ), fxHeightAmt );
  }
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fxDist * fxDist * fxDens );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, fxDist * fxDens );
  #endif
  float fxSun = fxDist > 0.0 ? max( dot( vFogRay / fxDist, fxSunDir ), 0.0 ) : 0.0;
  vec3 fxFogCol = fogColor + fxSunFog * ( pow( fxSun, 6.0 ) * 0.7 + pow( fxSun, 40.0 ) * 0.8 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fxFogCol, fogFactor );
#endif`;

  // point lights: skip the full shading where a light adds nothing (switched off, or out of its range). Same picture, much less GPU work.
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/(getPointLightInfo\([\s\S]*?)(RE_Direct\(\s*directLight[^;]*;)/, '$1if ( directLight.visible ) { $2 }');

  if (!OLD) { SHADE.install(C); hook(); return; }   // the painted look replaces everything below

  // rim light, added to indirect diffuse so it is shaded by AO and tinted by albedo
  C.lights_fragment_end = C.lights_fragment_end + `
#ifndef FX_NO_RIM
  {
    vec3 fxUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    float fxUpness = dot( geometryNormal, fxUp );
    float fxF = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), fxRimPow );
    reflectedLight.indirectDiffuse += fxRim * fxF * ( 1. - smoothstep( 0.35, 0.85, fxUpness ) ) * ( 0.35 + 0.65 * diffuseColor.rgb );
  }
#endif`;
  C.lights_pars_begin = C.lights_pars_begin + `
uniform vec3 fxRim;
uniform float fxRimPow;
uniform vec2 fxDust;
uniform vec3 fxDustCol;`;

  // playa dust: everything near the floor wears a ragged band of dust (walls, poles, tires, boots), and tops get a light film.
  // Flat ground-level surfaces (the playa itself, rugs, runways) are left alone. Lit materials only, so neon stays clean.
  const DUST = (pbr) => `
#if defined( USE_FOG ) && !defined( FX_NO_DUST )
  {
    vec3 fxW = cameraPosition + vFogRay;
    vec3 fxUpV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    float fxUpn = clamp( dot( normal, fxUpV ), 0.0, 1.0 );
    float fxN = 0.5 + 0.25 * ( sin( fxW.x * 3.1 + fxW.z * 1.7 ) + sin( fxW.z * 4.3 - fxW.x * 2.2 + sin( fxW.x * 0.9 ) ) );
    float fxLow = 1.0 - smoothstep( 0.0, 0.35 + 0.6 * fxN, fxW.y );
    float fxCoat = fxLow * ( 1.0 - fxUpn ) * fxDust.x + fxUpn * smoothstep( 0.25, 0.7, fxW.y ) * fxDust.y * ( 0.6 + 0.8 * fxN );
    diffuseColor.rgb = mix( diffuseColor.rgb, fxDustCol, fxCoat );
    ${pbr ? 'metalnessFactor *= 1.0 - fxCoat; roughnessFactor = mix( roughnessFactor, 1.0, fxCoat );' : ''}
  }
#endif
`;
  C.lights_physical_fragment = DUST(true) + C.lights_physical_fragment;
  C.lights_lambert_fragment = DUST(false) + C.lights_lambert_fragment;
  C.lights_phong_fragment = DUST(false) + C.lights_phong_fragment;

  hook();
}
// every material gets the shared uniforms, and its own surface family (gfx/shade.js)
function hook() {
  const P = THREE.Material.prototype, base = function fxHook(shader) { fxUniforms(shader, this); };
  if (OLD) { P.onBeforeCompile = base; return; }
  // A material with an onBeforeCompile of its own gets the shared uniforms too, whenever it is made: fxWrapScene below only knows the ones
  // that are in the scene when it runs, and without its shadow picture (a sampler of its own kind) a shader does not draw at all.
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { return base; }, set(f) {
    const wrap = f => { if (typeof f !== 'function' || this.userData && this.userData.fxWrapped) return f; const g = function (sh, r) { fxUniforms(sh, this); f.call(this, sh, r); }; g.toString = () => String(f); return g; };
    let g = wrap(f); Object.defineProperty(this, 'onBeforeCompile', { configurable: true, enumerable: true, get: () => g, set: v => { g = wrap(v); } });
  } });
  // three.js draws every shadow with one depth material and sets it up again whenever a skinned, an instanced and a plain shape take turns.
  // One each for the first two ends that. A cut-out picture keeps three.js' own way (undefined), and whoever sets a depth material keeps it.
  const depth = {}, own = k => depth[k] || (depth[k] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })), plain = m => m && !(m.alphaTest > 0 || m.alphaMap || m.displacementMap || m.clipShadows);
  for (const [T, key] of [[THREE.SkinnedMesh, () => 'skin'], [THREE.InstancedMesh, o => o.instanceColor ? 'instC' : 'inst']])
    Object.defineProperty(T.prototype, 'customDepthMaterial', { configurable: true, get() { const m = this.material; return (Array.isArray(m) ? m.every(plain) : plain(m)) && !this.morphTexture ? own(key(this)) : undefined; },
      set(v) { Object.defineProperty(this, 'customDepthMaterial', { configurable: true, enumerable: true, writable: true, value: v }); } });
}

export function fxUniforms(shader, m) {
  for (const k in FX) shader.uniforms[k] = FX[k];
  if (OLD) return; shader.uniforms.fxFam = { value: m ? famOf(m) : 0 };
  // light on light has no order, so both sides of a beam can be drawn at once; three.js would draw it twice and look its shader up again each time
  // (its side is not asked: while three.js draws it twice, that says something else)
  if (m && m.transparent && m.blending === THREE.AdditiveBlending) m.forceSinglePass = true;
}

// Materials with their own onBeforeCompile miss the prototype hook; wrap them (call before their first compile).
export function fxWrapScene(root) {
  const seen = new Set();
  root.traverse(o => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      if (seen.has(m)) continue; seen.add(m);
      if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') && !m.userData.fxWrapped) {
        const f = m.onBeforeCompile; m.userData.fxWrapped = true;
        m.onBeforeCompile = function (sh, r) { fxUniforms(sh, this); f.call(this, sh, r); }; if (!OLD) m.onBeforeCompile.toString = () => String(f);   // three.js tells shaders apart by this text
        m.needsUpdate = true;
      }
    }
  });
}

// ---------------------------------------------------------------- sky
// Stylized physical-ish sky: zenith/horizon gradient, sunset fan toward the sun, a pink "belt" opposite,
// layered sun glow, moon, and a procedural Milky Way at night.
export const SKY_FRAG = `
uniform vec3 top, horizon, below, sunCol;
uniform vec3 sunDir, moonDir;
uniform float sunVis, moonVis, uDusk, uNight, uDust, uTime, uTrip;
varying vec3 vDir;
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
// magic mushrooms (trip.js): the Starry Night. The sky's directions are wound round a few great swirls (rotations about
// axes on the dome), brush strokes follow the wound bands, and big stars and a crescent moon glow in rings of light
vec3 spin(vec3 v, vec3 a, float t){ float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }
vec3 starryNight(vec3 d, float tm){
  vec3 q = d;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec3 a = normalize(vec3(sin(fi * 2.4 + .6), .28 + .14 * mod(fi, 2.), cos(fi * 2.4 + .6)));
    float w = i == 0 ? .05 : .025, k = exp(-(1. - dot(q, a)) / w);
    q = spin(q, a, k * ((i == 0 ? 7. : 4.5) + sin(tm * .5 + fi) * .8) + k * tm * .35);
  }
  float n = fbm(q * 3.2 + vec3(0., 0., tm * .03));
  float bands = sin(q.y * 46. + n * 7. + tm * .4) * .5 + .5;
  float fine = sin(q.y * 140. + fbm(q * 11.) * 14.) * .5 + .5;
  vec3 col = mix(vec3(.025, .07, .3), vec3(.1, .26, .66), smoothstep(.25, .8, n));
  col = mix(col, vec3(.3, .5, .85), smoothstep(.5, .95, bands) * .7);
  col = mix(col, vec3(1., .93, .58), smoothstep(.75, 1., bands * fine) * smoothstep(.4, .75, n) * .7);
  col = mix(col, vec3(.3, .52, .74), exp(-max(d.y, 0.) * 7.) * .55);   // the pale band over the hills
  for (int i = 0; i < 14; i++) {   // the stars
    float fi = float(i), r1 = fract(sin(fi * 12.9898) * 43758.55), r2 = fract(sin(fi * 78.233) * 24634.63);
    vec3 sp = normalize(vec3(sin(fi * 2.399 + r1), .12 + r2 * .75, cos(fi * 2.399 + r1)));
    float L = acos(clamp(dot(d, sp), -1., 1.)), sz = .012 + r1 * .014;
    float rings = (sin(L * 260. - tm * 3. + fi) * .5 + .5) * (1. - smoothstep(sz * 1.5, sz * 6., L));
    col = mix(col, vec3(1., .86, .3), clamp(exp(-L / (sz * 2.2)) * .85 + rings * .3, 0., 1.));
    col += vec3(1., .98, .78) * (1. - smoothstep(sz * .35, sz, L)) * 1.6;
  }
  vec3 md = normalize(vec3(-.62, .5, .6));   // the crescent moon, top right of the painting
  float lm = acos(clamp(dot(d, md), -1., 1.)), lc = acos(clamp(dot(d, normalize(md + vec3(.03, .012, -.02))), -1., 1.));
  col = mix(col, vec3(1., .78, .25), clamp(exp(-lm / .06) * .8 + (sin(lm * 160. - tm * 2.) * .5 + .5) * (1. - smoothstep(.05, .13, lm)) * .25, 0., 1.));
  col += vec3(1., .86, .3) * (1. - smoothstep(.036, .042, lm)) * smoothstep(.03, .04, lc) * 1.8;
  return col * mix(.3, 1.1, smoothstep(.0, .5, sunVis * (1. - uNight)));   // darker at night, so the bloom keeps the stars, not the whole sky
}
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 sd3 = normalize(sunDir);
  float sd = max(dot(d, sd3), 0.0);
  float t = pow(clamp(h, 0.0, 1.0), 0.42);
  vec3 c = mix(horizon, top, t);
  // dusk: warm fan toward the sun along the horizon, violet + pink belt on the far side
  vec2 ah = normalize(d.xz + 1e-5), sh = normalize(sd3.xz + 1e-5);
  float az = dot(ah, sh) * 0.5 + 0.5;
  float band = exp(-max(h, 0.0) * 5.0);
  c += uDusk * band * (az * az * az * vec3(1.0, 0.38, 0.1) * 1.1 + (1.0 - az) * vec3(0.30, 0.14, 0.34) * 0.45);
  c += uDusk * (1.0 - az) * exp(-abs(h - 0.1) * 14.0) * vec3(0.55, 0.26, 0.42) * 0.55;
  c = mix(c, below, (1. - smoothstep(-0.06, 0.0, h)));
  // sun glow layers + disc
  c += sunCol * (pow(sd, 3.0) * 0.14 + pow(sd, 24.0) * 0.35 + pow(sd, 300.0) * 1.4) * sunVis;
  c += sunCol * smoothstep(0.99955, 0.9997, sd) * 30.0 * sunVis * step(-0.02, h);
  // moon
  float md = max(dot(d, normalize(moonDir)), 0.0);
  c += vec3(0.75, 0.8, 1.0) * (smoothstep(0.99965, 0.99978, md) * 4.0 + pow(md, 200.0) * 0.25 + pow(md, 12.0) * 0.04) * moonVis;
  // Milky Way: a dusty band across the sky
  if (uNight > 0.01) {
    vec3 n = normalize(vec3(0.35, 0.45, 0.82));
    float off = dot(d, n);
    float core = exp(-off * off * 28.0);
    float neb = fbm(d * 6.0) * 0.65 + fbm(d * 18.0) * 0.35;
    float lanes = smoothstep(0.35, 0.75, fbm(d * 9.0 + 3.1));
    vec3 mw = mix(vec3(0.42, 0.45, 0.75), vec3(0.95, 0.78, 0.62), neb) * core * (neb * 1.25 - lanes * 0.45);
    float stars = pow(h31(floor(d * 900.0)), 60.0) * 2.5 * (0.6 + core);
    float fade = smoothstep(-0.02, 0.25, h);
    c += (max(mw, 0.0) * 0.32 + vec3(stars)) * smoothstep(0.5, 0.95, uNight) * (1.0 - uDust) * fade; // no stars in a golden-hour sky
  }
  if (uTrip > 0.001) c = mix(c, starryNight(d, uTime), uTrip * smoothstep(-0.03, 0.06, h));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- color grade
export const GRADE_FRAG = `
uniform sampler2D tDiffuse; uniform float uTime, uVig, uWarm, uSat, uDream, uContrast, uCA, uHurt, uAlert, uShimmer, uHorizon, uRays, uGrain;
uniform vec3 uShadowTint, uHighTint, uRayCol; uniform vec2 uSunUV, uAspect; uniform vec4 uHeat; // uHeat: where on screen (xy), how big, how strong
uniform float uTrip, uPulse; // magic mushrooms (trip.js): how far into the trip (0..1), and the beat
vec3 hueRot(vec3 c, float a){ const vec3 k = vec3(.57735); float ca = cos(a); return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1. - ca); }
uniform vec3 uShock; uniform float uShockAmt, uPunch; // Crude Awakening: the blast dome's rim on screen (xy centre, z radius), and the punch as the wave goes by
varying vec2 vUv;
void main(){
  vec2 uv = vUv + uDream * vec2(sin(vUv.y * 14. + uTime * 2.) * .006, sin(vUv.x * 11. + uTime * 1.7) * .008 * (1. - vUv.y));
  // midday heat shimmer: the far playa just under the horizon wobbles
  if (uShimmer > 0.001) { float below = uHorizon - vUv.y; float w = smoothstep(-0.004, 0.006, below) * (1. - smoothstep(0.01, 0.06, below));
    uv.x += sin(vUv.y * 900. + uTime * 7.) * sin(vUv.y * 310. - uTime * 3.1) * 0.0011 * w * uShimmer; }
  // hot air over a great fire: what is behind it swims upward
  if (uHeat.w > 0.001) { vec2 d = (vUv - uHeat.xy) * uAspect / uHeat.z; d.y *= d.y > 0. ? .62 : 1.25; float k = 1. - smoothstep(.25, 1., length(d));
    if (k > 0.) { float y = (vUv.y - uHeat.y) / uHeat.z, x = d.x; uv += vec2(sin(y * 17. - uTime * 5.1 + x * 5.) + .6 * sin(y * 31. - uTime * 7.9 - x * 9.), .5 * sin(x * 15. + y * 9. - uTime * 4.3)) * .0021 * min(1., uHeat.z * 4.) * k * uHeat.w; } }
  // the shockwave: the air bends along the edge of the blast dome, and the whole picture jolts when the wave passes
  float shockGlow = 0.;
  if (uShockAmt > 0.001) { vec2 d = (uv - uShock.xy) * uAspect; float L = length(d); float e = (L - uShock.z) / (.018 + uShock.z * .06);
    float k = exp(-e * e) * uShockAmt; uv -= d / max(L, 1e-4) / uAspect * k * .022; shockGlow = k; }
  if (uPunch > 0.001) { vec2 q = uv - .5; uv = .5 + q * (1. - uPunch * (.05 + .015 * sin(uTime * 24.))); }
  // the trip: the picture breathes on the beat, swirls slowly round the middle and ripples like warm air
  if (uTrip > 0.001) { vec2 q = (uv - .5) * uAspect; float r = length(q);
    q *= 1. - uTrip * (.02 + uPulse * .03);
    float a = uTrip * .22 * sin(uTime * .37) * (1. - smoothstep(0., 1.1, r)); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    q += uTrip * .016 * vec2(sin(q.y * 8. + uTime * 1.3) + .35 * sin(q.y * 23. - uTime * 2.2), sin(q.x * 6. - uTime * 1.1) + .35 * sin(q.x * 19. + uTime * 1.7));
    uv = q / uAspect + .5; }
  vec2 cd = (uv - .5);
  float ca = (uCA + uPunch * .12 + uTrip * (.07 + uPulse * .05)) * dot(cd, cd);
  vec3 c;
  c.r = texture2D(tDiffuse, uv - cd * ca).r;
  c.g = texture2D(tDiffuse, uv).g;
  c.b = texture2D(tDiffuse, uv + cd * ca).b;
  c += vec3(1., .88, .7) * shockGlow * .09;
  if (uTrip > 0.001) c = mix(c, max(c, texture2D(tDiffuse, vec2(1. - uv.x, uv.y)).rgb), .2 * uTrip);   // a mirrored ghost of the world
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat);
  // split toning: cool shadows, warm highlights
  c *= mix(uShadowTint, uHighTint, smoothstep(0.05, 0.75, l));
  // gentle S-curve
  c = mix(c, c * c * (3. - 2. * c), uContrast);
  c *= mix(vec3(1.), vec3(1.06, 1., .9), uWarm);
  if (uTrip > 0.001) {   // colours flow through the rainbow, brighter and more saturated, with rainbow rings round the edge
    c = mix(c, clamp(hueRot(c, uTime * .55 + l * 3. + (vUv.x + vUv.y) * 1.6), 0., 2.), .55 * uTrip);
    float lt = dot(c, vec3(.3, .59, .11)); c = mix(vec3(lt), c, 1. + .55 * uTrip);
    float e = length((vUv - .5) * uAspect / uAspect.x);
    vec3 rb = .5 + .5 * cos(6.2832 * (e * 3.2 - uTime * .35) + vec3(0., 2.1, 4.2));
    c += rb * (smoothstep(.2, .62, e) * .2 + uPulse * .05) * uTrip;
  }
  // sun rays near sunrise and sunset: bright sky around the sun streams past anything standing in front of it
  if (uRays > 0.001) {
    vec2 dl = (uSunUV - vUv) / 22.;
    vec2 p = vUv + dl * fract(sin(dot(vUv, vec2(91.7, 37.3)) + uTime) * 4375.85);
    float acc = 0., w = 1.;
    for (int i = 0; i < 22; i++) { vec3 s = texture2D(tDiffuse, p).rgb; acc += max(dot(s, vec3(.3, .59, .11)) - .5, 0.) * w; w *= .93; p += dl; }
    float fall = 1. - smoothstep(0., .85, length((vUv - uSunUV) * uAspect));
    c += uRayCol * (acc / 22.) * uRays * fall * fall * 2.5;
  }
  c = mix(c, vec3(dot(c, vec3(.35, .5, .15))) * vec3(1.25, 1., .62), uDream * .45);
  vec2 d = vUv - .5;
  c *= 1. - dot(d, d) * (uVig + uDream * 1.4);
  // wanted-level edge: the ranger lights roll from amber to blue and back, once a second, never a hard switch
  float edge = smoothstep(0.18, 0.5, length(d));
  c += edge * uAlert * mix(vec3(.95, .52, .12), vec3(.12, .34, 1.), .5 + .5 * sin(uTime * 6.)) * .2;
  c = mix(c, c * vec3(1.2, .55, .5), uHurt * edge);
  float n = fract(sin(dot(vUv * vec2(1271., 311.) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - .5) * uGrain;
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;
