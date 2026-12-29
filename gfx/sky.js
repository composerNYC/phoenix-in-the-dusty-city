// gfx/sky.js — the painted sky: colours from the script (gfx/look.js), a soft sun with a halo, a moon with a ring of haze, stars that
// are points instead of noise, a brighter Milky Way, now and then a shooting star, and the glow of the city on the night horizon.
//   frag(old)   the fragment shader; `old` is fx.js' SKY_FRAG, whose noise and Starry Night (the mushroom trip) are used again
//   uniforms    what it needs on top of the game's SKY uniforms
// The mountains (game.js buildMountains) and the clouds take their colours from here too: MOUNTAIN, clouds(E, out)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { AIR } from './look.js?v=7';

export const uniforms = () => ({ azim: AIR.fxAzim, farSky: { value: new THREE.Color() }, farFog: AIR.fxFogFar });
export const frag = old => old.slice(0, old.indexOf('void main(){')) + `
uniform vec3 farSky, farFog;
uniform vec2 azim;   // the warm side: the sun's until the colours are the night's, then the moon's
// stars on a grid of cells laid through the dome: s cells to the radius, only the ones whose hash passes 'rare'
vec3 starCells( vec3 d, float s, float rare, float size ) {
  vec3 p = d * s, i = floor( p ), j = vec3( h31( i + 7.1 ), h31( i + 19.7 ), h31( i + 41.3 ) ) - .5; float h = h31( i + 3.3 ); if ( h < rare ) return vec3( 0. );
  vec3 c = normalize( i + .5 + j * .5 ) * s; vec3 e = abs( c - i - .5 ); if ( max( e.x, max( e.y, e.z ) ) > .5 - size ) return vec3( 0. );
  float big = ( h - rare ) / ( 1. - rare ), r = size * ( .45 + .55 * big * big ), l = length( p - c ) / r, tw = .72 + .28 * sin( uTime * ( .9 + j.x * 1.4 ) + j.y * 40. );
  return mix( vec3( .72, .82, 1. ), vec3( 1., .86, .7 ), smoothstep( .1, .4, j.z ) ) * exp( - l * l * 2.2 ) * ( .35 + big * big * 1.5 ) * tw;
}
void main(){
  vec3 d = normalize( vDir ), sd3 = normalize( sunDir ), mn = normalize( moonDir ); float h = d.y, up = max( h, 0. ), sd = max( dot( d, sd3 ), 0. ), md = max( dot( d, mn ), 0. );
  vec2 ah = normalize( d.xz + 1e-5 ); float az = dot( ah, azim );
  float side = smoothstep( -.75, .85, az );
  vec3 hor = mix( farSky, horizon, side );
  // three broad bands of paint: the horizon, a middle that keeps its colour, the top
  vec3 mid = mix( hor, top, .52 ); float g = dot( mid, vec3( .2126, .7152, .0722 ) ); mid = max( mix( vec3( g ), mid, 1.14 ), 0. );
  vec3 c = mix( hor, mid, smoothstep( 0., .26, up ) ); c = mix( c, top, smoothstep( .16, .78, up ) );
  // low sun: a warm fan on its side and a rose belt over the far hills
  c += uDusk * exp( - up * 7. ) * pow( max( az, 0. ), 6. ) * vec3( 1., .46, .13 ) * .32;
  c += uDusk * ( 1. - side ) * exp( - abs( h - .13 ) * 13. ) * vec3( .42, .15, .26 ) * .35;
  // the sun: disc, painted halo, wide glow
  float ang = acos( clamp( dot( d, sd3 ), -1., 1. ) );
  c += sunCol * ( exp( - ang * 3.4 ) * .16 + exp( - ang * 13. ) * .34 + ( 1. - smoothstep( .100, .118, ang ) ) * .055 ) * sunVis;
  c = mix( c, sunCol * 1.6 + vec3( 1.5, 1.35, 1.1 ), ( 1. - smoothstep( .036, .047, ang ) ) * sunVis * smoothstep( -.03, .0, h ) );
  // the moon: a pale disc with soft seas, and a ring of haze
  float am = acos( clamp( dot( d, mn ), -1., 1. ) );
  if ( moonVis > 0. && am < .6 ) {
    c += vec3( .42, .52, .95 ) * ( exp( - am * 9. ) * .15 + exp( - am * 30. ) * .22 + exp( - ( am - .155 ) * ( am - .155 ) * 2500. ) * .032 ) * moonVis;
    float disc = 1. - smoothstep( .0318, .0345, am ); if ( disc > 0. ) c = mix( c, vec3( .93, .95, 1. ) * ( 1.18 - .42 * smoothstep( .42, .62, fbm( d * 46. + 4. ) ) ), disc * moonVis );
  }
  if ( uNight > .01 ) {
    float on = smoothstep( .5, .95, uNight ) * ( 1. - uDust ), fade = smoothstep( .0, .22, h );
    vec3 n = normalize( vec3( .35, .45, .82 ) ); float off = dot( d, n ), core = exp( - off * off * 24. );
    if ( core * fade * on > .01 ) {   // the Milky Way: rose and blue dust with dark lanes
      float neb = fbm( d * 5. ) * .65 + fbm( d * 15. ) * .35, lanes = smoothstep( .42, .72, fbm( d * 8. + 3.1 ) );
      vec3 mw = mix( vec3( .20, .26, .72 ), vec3( .86, .46, .66 ), smoothstep( .35, .65, neb ) ) * core * max( neb * 1.35 - lanes * .55 - .12, 0. ); c += mw * .42 * on * fade;
    }
    vec3 st = starCells( d, 70., .994, .20 ) + starCells( d.zxy, 135., .9925 - core * .012, .19 ) * .42; c += st * on * fade * ( 1. - smoothstep( .05, .12, .12 - am ) );
    // one shooting star in every 62 seconds, half a second or so, never brighter than the Milky Way
    float k = floor( uTime / 62. ), t0 = 4. + 28. * h31( vec3( k, 1.7, 9.2 ) ), t = ( uTime - k * 62. - t0 ) / .8;
    if ( t > 0. && t < 1. ) { float a = h31( vec3( k, 5.1, 2.4 ) ) * 6.283; vec3 A = normalize( vec3( cos( a ), .55 + .5 * h31( vec3( k, 8., 3. ) ), sin( a ) ) ), T = normalize( cross( A, vec3( .3, .2, 1. ) ) - vec3( 0., .5, 0. ) );
      vec3 q = d - A; float u = dot( q, T ), v = length( q - T * u ), hd = t * .42; c += vec3( .75, .85, 1. ) * exp( - v * v * 360000. ) * smoothstep( hd - .13, hd, u ) * step( u, hd ) * sin( t * 3.1416 ) * .45 * on; }
    // the city's own light on the dust over the horizon, strongest where the city is
    vec2 home = - cameraPosition.xz; float away = smoothstep( 250., 1500., length( home ) ), cg = mix( .55, max( dot( ah, normalize( home + 1e-3 ) ), 0. ) * 1.2, away );
    c += vec3( .30, .13, .26 ) * exp( - up * 8.5 ) * cg * .30 * uNight * ( 1. - uDust );
  }
  // under the horizon the haze of the ground (gfx/shade.js, FOG), so the edge of the world never shows
  c = mix( c, mix( farFog, below, smoothstep( -.8, .7, az ) ), 1. - smoothstep( -.03, .012, h ) );
  if ( uTrip > .001 ) c = mix( c, starryNight( d, uTime ), uTrip * smoothstep( -.03, .06, h ) );
  gl_FragColor = vec4( c, 1. );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ranges of paint: light and shade from the script, a band of dust at their feet, and the haze of the sky behind them
export const MOUNTAIN = {
  uniforms: { uFar: AIR.fxFogFar, uShade: AIR.fxShade, uAz: AIR.fxAzim },
  vertex: `attribute vec3 color;varying vec3 vC,vN,vW;varying float vT;attribute float aT;
void main(){vC=color;vN=normalize(normal);vW=position;vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragment: `uniform vec3 uSun,uSunCol,uAmb,uHaze,uFar,uShade;uniform vec2 uAz;uniform float uDust,uHazeAmt;varying vec3 vC,vN,vW;varying float vT;
void main(){vec3 n=normalize(vN),s=normalize(uSun);float l=smoothstep(-.12,.62,dot(n,s));
vec3 paint=mix(vC,vec3(dot(vC,vec3(.33)))*vec3(1.12,.92,1.22),.6);
vec3 c=paint*mix(uShade*1.15+uAmb,uSunCol,l);
vec2 a=normalize(vW.xz-cameraPosition.xz);vec3 hz=mix(uFar,uHaze,smoothstep(-.8,.7,dot(a,uAz)));
hz=mix(hz,uShade*1.5+hz*.34,.42*(1.-uDust));   // distant hills are a blue of their own, deeper than the sky behind them
float foot=exp(-max(vW.y,0.)/70.);float haze=clamp(uHazeAmt+foot*.55,0.,1.);
c=mix(c,hz,mix(haze,1.,uDust));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` };

const _k = new THREE.Color();
// lit and shaded side of the clouds for this moment
export function clouds(E, lit, shade, glow) {
  const m = Math.max(E.key.r, E.key.g, E.key.b) || 1, day = E.day; _k.copy(E.key).multiplyScalar(1 / m);
  lit.copy(E.horizon).lerp(_k, .25 + .5 * day).multiplyScalar(.5 + .52 * day + .1 * E.dusk); shade.copy(AIR.fxShade.value).multiplyScalar(.9).lerp(E.haze, .35 + .3 * day);
  glow.copy(_k).multiplyScalar((.16 + .34 * E.dusk) * (1 - E.dust) * (E.sunUp ? 1 : .15));
}
