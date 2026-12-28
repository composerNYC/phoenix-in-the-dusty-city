// gfx/shade.js — the one light model. Every lit material of the game goes through it: the batches, the art cars, people, feathers,
// instanced tents and crowd, the ground. It works by rewriting pieces of three.js' own shaders before anything is compiled
// (installFX() in fx.js calls install()), so no material has to know about it.
//   light    a soft wrapped step from light to shade; shade is filled with the colour of the hour (violet by day, indigo by night),
//            never grey; light from the playa under roofs and chins; cloth lets the sun through; a rim on the side away from the sun
//   surface  every colour is painted: darker toward the ground, broad brush work, and a hand for each family (cloth, wood, gloss
//            paint, metal, soft, plaster), with the playa's dust low down
//   air      haze that takes the colour of the sky behind it, cloud shadows, and at night the pools of the light field (lightfield.js)
// The values are uniforms in LOOKS.AIR (gfx/look.js), one set for the whole game. ?look=old leaves all of this out.
// Families: 0 work it out from the material, 1 cloth, 2 wood, 3 gloss paint, 4 bare metal, 5 soft, 6 plaster, 7 glow.
//   8 painted by hand (artkit.js, in a batch): as FX_NO_DUST.
//   9 a person: no dust, no brush work, and like 8 only a little of the shade's own colour goes into theirs, so a face stays a face.
//   A mesh in a batch carries its own (gfx/batch.js); any other material: material.userData.fam (uniform fxFam).
// Opt-outs (material.defines): FX_NO_DUST no dust and no brush work (people, art cars: painted by hand), FX_NO_RIM, FX_GROUND the playa.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const DEBUG = typeof location !== 'undefined' && /[?&]gfxdebug/.test(location.search);
// replace that can never fail in silence: a changed three.js would otherwise bring the old look back unnoticed
function swap(C, chunk, find, put) { const a = C[chunk], b = a.replace(find, put); if (a === b) { const m = `shade.js: nothing to replace in ${chunk}: ${find}`; if (DEBUG) throw new Error(m); console.error(m); } C[chunk] = b; }

export const PARS = `
uniform vec3 fxRim;
uniform float fxRimPow;
uniform vec2 fxDust;
uniform vec3 fxDustCol;
uniform vec3 fxShade, fxFloor, fxNearG, fxSideC;
uniform vec4 fxSide;
uniform float fxKeyL, fxEnvD, fxLampN, fxDet, fxFam;
float fxWrap = 1.;   // how far light reaches round a shape: all the way for sun and moon, hardly for a lamp
uniform vec4 fxCloud, fxLFw;
uniform vec3 fxLFk;
uniform sampler2D fxNoise, fxLFn, fxLFf;
#ifdef FX_GROUND
#define FX_LOOKS( d ) true
#else
#define FX_LOOKS( d ) ( d > -.25 )
#endif
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow fxShMap;
// the soft edge three.js makes from 16 reads of the shadow picture (weights 1-f, 1, 1, f each way), from 4: the card itself compares and
// blends four neighbours at a time, so a read at the right spot between two of them gives both with their weights. Same picture.
float fxSunShadow( vec2 size, float strength, float bias, vec4 c ) {
  c.xyz /= c.w; c.z += bias; if ( c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1. ) return 1.;
  vec2 p = c.xy * size + .5, f = fract( p ), b = floor( p ) - .5, wa = 2. - f, wb = 1. + f, pa = ( b - 1. + 1. / wa ) / size, pb = ( b + 1. + f / wb ) / size;
  float s = texture( fxShMap, vec3( pa, c.z ) ) * wa.x * wa.y + texture( fxShMap, vec3( pb.x, pa.y, c.z ) ) * wb.x * wa.y + texture( fxShMap, vec3( pa.x, pb.y, c.z ) ) * wa.x * wb.y + texture( fxShMap, vec3( pb, c.z ) ) * wb.x * wb.y;
  return mix( 1., s / 9., strength );
}
#endif
float fxRamp( float x ) { float w = clamp( ( x + .25 ) / 1.25, 0., 1. ); return mix( max( x, 0. ), w * w * ( 3. - 2. * w ), .6 ); }
// the light field at a place on the playa: crisp near the camera, soft far away; two bright pools together never burn out
vec3 fxPool( vec2 q ) {
  vec2 nu = ( q - fxLFw.xy ) * fxLFw.z, e = abs( nu ); float far = smoothstep( .42, .5, max( e.x, e.y ) );
  vec3 L = vec3( 0. ); if ( far < 1. ) L = texture2D( fxLFn, nu + .5 ).rgb * ( 1. - far ); if ( far > 0. ) L += texture2D( fxLFf, q * fxLFw.w + .5 ).rgb * far;
  float m = max( L.r, max( L.g, L.b ) ), g = dot( L, vec3( .30, .50, .20 ) ); L = max( mix( vec3( g ), L, 1.55 ), 0. );   // where pools overlap the colours stay colours instead of adding up to white
  return L / ( 1. + .75 * m );
}`;

// painted detail. pbr: the material has roughness and metalness
const SURFACE = pbr => `
#if defined( USE_FOG ) && !defined( FX_NO_DUST )
if ( fxDet > 0. ) {
  vec3 fxW = cameraPosition + vFogRay; float fxD = length( vFogRay ), fam = floor( fxFam + .5 ), fxHand = 1. - smoothstep( 70., 120., fxD ), fxPatch = .5;   // brush work ends where nobody can see it: small far things are the dear ones
  ${pbr ? 'if ( fam < .5 ) fam = metalnessFactor > .5 ? 4. : roughnessFactor < .45 ? 3. : 6.; if ( fam > 4.5 && fam < 6.5 || fam < 2.5 ) metalnessFactor *= .25;   // half-metal paint mirrors the grey of the sky picture: paint is paint' : 'if ( fam < .5 ) fam = 6.;'}
  if ( fam < 6.5 && fxHand <= 0. ) { float low = smoothstep( -.2, 3.4, fxW.y ); diffuseColor.rgb = mix( max( diffuseColor.rgb * mix( .87, 1.04, low ), vec3( .012, .011, .018 ) ), fxDustCol, ( 1. - smoothstep( 0., .72, fxW.y ) ) * ( 1. - clamp( inverseTransformDirection( normal, viewMatrix ).y, 0., 1. ) ) * fxDust.x ); }   // dust climbs walls; what lies flat (a pitch, a painted floor) keeps its colour
  else if ( fam < 6.5 ) {
  vec3 fxN3 = inverseTransformDirection( normal, viewMatrix );
  #ifdef FX_OBJ
    vec3 fxP = vBPos, fxQ = abs( vBNor );   // stays on the thing when it moves
  #else
    vec3 fxP = fxW, fxQ = abs( fxN3 );
  #endif
  bool fxTop = fxQ.y > .7; vec2 fxU = fxTop ? fxP.xz : fxQ.x > fxQ.z + .004 ? fxP.zy : fxP.xy;
  vec4 n1 = fxDet > 1.5 ? texture2D( fxNoise, fxU * .011 + fxP.y * .0007 ) : vec4( .5 );
  n1 = mix( vec4( .5 ), n1, fxHand ); fxPatch = n1.r;
  {
    float low = smoothstep( -.2, 3.4, fxW.y ), brush = ( n1.g + n1.a - 1. ), fine = 0.;
    vec3 c = diffuseColor.rgb;
    c *= mix( .87, 1.04, low ) * ( 1. + brush * .34 ); c *= 1. + vec3( .06, .0, -.07 ) * ( n1.r - .5 ) * 2.;   // lighter up, brush work, warm and cool patches
    float close = 1. - smoothstep( 9., 34., fxD );
    if ( fxDet > 2.5 && close > 0. ) {
      if ( fam < 1.5 ) {          // cloth: sewn from strips, sun-bleached on top, a weave up close
        float s = abs( fract( fxU.x / 1.2 ) - .5 ) * 1.2, aa = fxD * .0012; float seam = 1. - smoothstep( .012 + aa, .03 + aa, .6 - s ), fold = 1. - smoothstep( .0, .16, .6 - s );
        float wv = 1. - smoothstep( 1.2, 3.2, fxD ); vec2 w2 = sin( fxU * 190. );
        c *= 1. + ( - seam * .26 + fold * .055 ) * close + w2.x * w2.y * .07 * wv; c = mix( c, c * 1.10 + .012, clamp( fxN3.y, 0., 1. ) * .8 );
      } else if ( fam < 2.5 ) {   // wood: boards and long strokes of grain
        vec2 g = fxTop ? fxU.yx : fxU; fine = texture2D( fxNoise, g * vec2( .46, .045 ) ).g - .5; float b = fract( g.x / .24 + floor( g.x / .24 ) * .0 ), aa = fxD * .006;
        c *= 1. + ( fine * .55 - ( 1. - smoothstep( .03 + aa, .08 + aa, min( b, 1. - b ) ) ) * .22 + ( fract( sin( floor( g.x / .24 ) * 12.9898 ) * 43758.5 ) - .5 ) * .14 ) * close;
      } else if ( fam < 3.5 ) {   // gloss paint: orange peel only where dust has dulled it
        fine = texture2D( fxNoise, fxU * .21 ).g - .5; ${pbr ? 'roughnessFactor = clamp( roughnessFactor + fine * .22 * close, .08, 1. );' : ''}
      } else if ( fam < 4.5 ) {   // bare metal: brushed
        fine = texture2D( fxNoise, fxU * vec2( .02, .9 ) ).g - .5; ${pbr ? 'roughnessFactor = clamp( roughnessFactor + fine * .35 * close, .06, 1. );' : ''} c *= 1. + fine * .22 * close;
      } else { fine = texture2D( fxNoise, fxU * .19 ).g - .5; c *= 1. + fine * .10 * close; }
    }
    diffuseColor.rgb = max( c, vec3( .012, .011, .018 ) );
    // the playa's dust: a ragged band low on everything that stands on it, a film on top
    float up = clamp( fxN3.y, 0., 1. ), nn = fxDet > 1.5 ? clamp( n1.a * 1.6 - .3, 0., 1. ) : .5, lowb = 1. - smoothstep( 0., .35 + .75 * nn, fxW.y ), third = fam > 2.5 && fam < 3.5 ? ( 1. - smoothstep( .3, 1.5 + nn, fxW.y ) ) * .4 : 0.;
    float coat = max( lowb, third ) * ( 1. - up ) * fxDust.x + up * smoothstep( .25, .7, fxW.y ) * fxDust.y * ( .5 + nn );
    diffuseColor.rgb = mix( diffuseColor.rgb, fxDustCol, coat );
    ${pbr ? 'metalnessFactor *= 1. - coat; roughnessFactor = mix( roughnessFactor, 1., coat );' : ''}
  }
  }
  // tents are lanterns: the light inside sits low, near the door and the lamp, and dies away toward the peak and the floor
  if ( fam < 1.5 ) { float h = ( fxW.y - 1.25 ) / 1.25; totalEmissiveRadiance *= ( .32 + 1.5 * exp( - h * h ) ) * ( .72 + fxPatch * .56 ); }
}
#endif
`;

const END = `
{
  vec3 fxNw = inverseTransformDirection( geometryNormal, viewMatrix );
  #if NUM_DIR_LIGHTS > 0
  {
    // what the key does not reach is painted in the shade colour of the hour
    // and that colour wins over the thing's own, as a painter would mix it: cream in the shade is violet, not grey. People and art cars (FX_NO_DUST) keep the colour of their paint and costume
    #ifdef FX_NO_DUST
      const float own = .14;
    #else
      float own = fxFam > 7.5 ? .14 : .38;
    #endif
    vec3 fxC = mix( material.diffuseColor, vec3( dot( material.diffuseColor, vec3( .3, .5, .2 ) ) ), own );
    float fxW1 = dot( fxNw, fxSide.xyz ) * .5 + .5; fxW1 *= fxW1;   // while neither sun nor moon is up: the side of the afterglow is lighter and warmer
    reflectedLight.indirectDiffuse += ( fxC * fxShade * ( ( 1. - fxLit ) * ( .74 + .26 * fxNw.y ) * mix( 1., .5 + .95 * fxW1, fxSide.w ) ) + material.diffuseColor * ( fxFloor + fxSideC * fxW1 ) ) * fxAlive;
    #ifdef USE_FOG
    if ( fxNearG.r > 0. ) reflectedLight.indirectDiffuse += material.diffuseColor * fxNearG * ( ( 1. - fxLit ) * ( .62 - .38 * fxNw.y ) * exp( - max( cameraPosition.y + vFogRay.y, 0. ) * .55 ) );   // the sunlit playa throws its warm light into the shade close above it
    #endif
    reflectedLight.indirectDiffuse += fxFloor * .5 * fxAlive;
    #ifdef USE_FOG
    if ( fxFam > .5 && fxFam < 1.5 ) {   // cloth in front of the sun glows
      float t = max( - dot( geometryNormal, directionalLights[ 0 ].direction ), 0. ); vec3 k = directionalLights[ 0 ].color; reflectedLight.indirectDiffuse += material.diffuseColor * material.diffuseColor * k * ( t * sqrt( t ) * .045 * ( 1. + 3. * ( 1. - k.b / max( k.r, 1e-4 ) ) ) );
    }
    #endif
  }
  #endif
  #ifndef FX_NO_RIM
  {
    float fxF = pow( 1. - saturate( dot( geometryNormal, geometryViewDir ) ), fxRimPow );
    reflectedLight.indirectDiffuse += fxRim * fxF * ( 1. - smoothstep( .35, .85, fxNw.y ) ) * ( .35 + .65 * diffuseColor.rgb ) * ( 1. - .6 * fxLit );
  }
  #endif
  #if defined( USE_FOG ) && !defined( FX_GROUND )
  if ( fxLFk.x > 0. ) {   // the pools of the night. Read a step along the surface's own direction: the side that faces the lamp is the bright one
    vec3 fxW2 = cameraPosition + vFogRay; vec3 L = fxPool( fxW2.xz + fxNw.xz * 1.5 );
    float h = max( fxW2.y - 1.8, 0. ) * .19, k = fxLFk.x * ( fxNw.y > 0. ? mix( .85, 1., fxNw.y ) : mix( .85, .4, - fxNw.y ) ) / ( 1. + h * h );
    reflectedLight.indirectDiffuse += material.diffuseColor * L * k;
    #ifdef STANDARD
      reflectedLight.indirectSpecular += material.specularColor * L * ( k * .8 );
    #endif
  }
  #endif
}`;

const FOG_PARS = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogRay;
  uniform vec3 fxSunDir;
  uniform vec3 fxSunFog;
  uniform vec3 fxFogFar;
  uniform vec2 fxAzim;
  uniform float fxFalloff;
  uniform float fxHeightAmt;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
const FOG = `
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
    // two veils: a thin one that starts early and lifts the middle distance, and the thick one at the end
    float fxE = fxDist * fxDens, fogFactor = max( smoothstep( fogNear, fogFar, fxE ), .42 * ( 1. - exp( - max( fxE - fogNear, 0. ) * 2.6 / fogFar ) ) );
  #endif
  vec3 fxDir = vFogRay / max( fxDist, 1e-4 ); float fxSun = max( dot( fxDir, fxSunDir ), 0.0 );
  // the haze has the colour of the sky behind it: warm toward the sun, the far colour on the other side
  vec3 fxFogCol = mix( fxFogFar, fogColor, smoothstep( -.8, .7, dot( normalize( vFogRay.xz + 1e-5 ), fxAzim ) ) ) + fxSunFog * ( pow( fxSun, 5.0 ) * 0.45 + pow( fxSun, 32.0 ) * 0.6 );
  #if ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) ) && defined( RE_IndirectDiffuse )
  if ( fxLFk.y > 0. ) {   // light in the air: the haze over a lit street takes its colour, and a little of it shows close by too
    vec3 L = texture2D( fxLFf, ( cameraPosition.xz + vFogRay.xz * .82 ) * fxLFw.w + .5 ).rgb * exp( - max( cameraPosition.y + vFogRay.y - 2., 0. ) * .05 );
    fxFogCol += L * fxLFk.y; gl_FragColor.rgb += L * fxLFk.z * ( 1. - exp( - fxE * .012 ) ) * ( 1. - fogFactor );
  }
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fxFogCol, fogFactor );
#endif`;

// C: THREE.ShaderChunk, already with fx.js' fog ray in the vertex shader
export function install(C) {
  // Khronos' neutral tone curve keeps colours true but pulls every dark one toward black first; the night is painted in dark colours
  swap(C, 'tonemapping_pars_fragment', 'float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;', 'float offset = 0.;');
  // very bright orange goes through yellow on its way to white, as fire does; without this it turns pink
  swap(C, 'tonemapping_pars_fragment', 'const float StartCompression = 0.8 - 0.04;', 'color.g += max( color.r - .8, 0. ) * .30 * smoothstep( .02, .22, ( color.g - color.b ) / max( color.r, 1e-4 ) );\n\tconst float StartCompression = 0.8 - 0.04;');
  C.fog_pars_fragment = FOG_PARS; C.fog_fragment = FOG;
  C.lights_pars_begin = C.lights_pars_begin + PARS;
  // lamps (gfx/lamps.js): stop at the last one in use, and light wraps round a shape much less than the sky's does
  swap(C, 'lights_fragment_begin', 'pointLight = pointLights[ i ];', 'if ( float( UNROLLED_LOOP_INDEX ) < fxLampN ) {\n\t\tpointLight = pointLights[ i ];');
  swap(C, 'lights_fragment_begin', /if \( directLight\.visible \) \{ (RE_Direct[^}]*)\}/, 'if ( directLight.visible ) { fxWrap = .25; $1 fxWrap = 1.; } }');
  // the key light: how much of it arrives (shadow, clouds), remembered for the shade
  C.lights_fragment_begin = 'float fxLit = 0., fxAlive = 0., fxSh = 1.;\n' + C.lights_fragment_begin;
  swap(C, 'lights_fragment_begin', /(getDirectionalLightInfo\([\s\S]*?)(RE_Direct\(\s*directLight[^;]*;)/, `$1
		#ifdef USE_FOG
		if ( fxCloud.z > 0. ) { vec3 q = cameraPosition + vFogRay; float cl = texture2D( fxNoise, q.xz * .00042 + fxCloud.xy ).b * .7 + texture2D( fxNoise, q.xz * .0011 + fxCloud.xy * 2. ).b * .3; directLight.color *= 1. - fxCloud.z * smoothstep( .5, .66, cl ); }
		#endif
		fxSh = dot( directLight.color, vec3( 1. ) ) / max( dot( directionalLight.color, vec3( 1. ) ), 1e-5 ); fxLit = max( fxLit, fxRamp( dot( geometryNormal, directLight.direction ) ) * fxSh ); fxAlive = min( 1., dot( directionalLight.color, vec3( 1. ) ) * fxKeyL );
		$2`);
  for (const k of ['physical', 'lambert', 'phong']) swap(C, `lights_${k}_pars_fragment`, 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'float fxNL = dot( geometryNormal, directLight.direction ); reflectedLight.directDiffuse += mix( max( fxNL, 0. ), fxRamp( fxNL ), fxWrap ) * directLight.color * BRDF_Lambert( material.diffuseColor );');
  swap(C, 'lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += getIBLIrradiance( geometryNormal ) * fxEnvD;');
  // where the surface faces away nothing of the sun arrives, shadow or not: no need to look. The painted ground asks for the shadow itself (fxSh), so it always looks: skipping it lit the rims of the cracks inside a shadow
  swap(C, 'lights_fragment_begin', /getShadow\( directionalShadowMap\[ i \], ([^,]+), ([^,]+), ([^,]+), [^,]+, vDirectionalShadowCoord\[ i \] \)/, '( FX_LOOKS( dot( geometryNormal, directLight.direction ) ) ? fxSunShadow( $1, $2, $3, vDirectionalShadowCoord[ i ] ) : 1. )');
  C.lights_fragment_end += END;
  C.lights_physical_fragment = SURFACE(true) + C.lights_physical_fragment;
  C.lights_lambert_fragment = SURFACE(false) + C.lights_lambert_fragment;
  C.lights_phong_fragment = SURFACE(false) + C.lights_phong_fragment;
}
