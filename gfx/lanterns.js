// gfx/lanterns.js — at night a paper lantern hangs over most tents of the far city, so from the street, the hills and the plane the
// Giant City is a field of lights and not a crowd of tents. One draw call of soft round points; nothing by day, nothing close by (there the
// real tents have their own lamps). bigcity.js: build() once the tents stand, see() every frame.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { U, OLD } from './look.js?v=8';
import { rng } from './placekit.js?v=5';

const WARM = [0xffb45a, 0xffc97a, 0xff9a4a, 0xffd9a0], GAY = [0xff7fb0, 0x7fe0f0, 0xc39aff, 0xa8f0b0]; let pts = null;
// each(i) -> [x, height of the peak, z] of tent i
export function build(scene, n, each) {
  if (OLD) return; const r = rng(2807), pos = [], col = [], size = [], c = new THREE.Color();
  for (let i = 0; i < n; i++) { const on = r() < .62, a = r(), b = r(), s = r(); if (!on) continue; const [x, y, z] = each(i); pos.push(x, y + .35 + s * .5, z); c.set(a < .8 ? WARM[b * 4 | 0] : GAY[b * 4 | 0]).multiplyScalar(.55 + s * .75); col.push(c.r, c.g, c.b); size.push(4.2 + s * 2.6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uNight: U.lkNight, uH: { value: 900 }, uDust: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aSize; uniform float uNight, uH, uDust; varying vec3 vCol;
void main() { vec4 mv = modelViewMatrix * vec4( position, 1. ); float d = length( mv.xyz ), px = aSize * projectionMatrix[ 1 ][ 1 ] * .5 * uH / d, s = max( px, 5. );
  vCol = aCol * uNight * ( 1. - uDust ) * smoothstep( 85., 140., d ) * mix( 1., .3, smoothstep( 500., 1700., d ) ) * ( 1. - smoothstep( 2000., 2600., d ) ) * mix( .55, 1., min( 1., px / s ) );
  gl_PointSize = s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vCol; void main() { float q = length( gl_PointCoord - .5 ) * 2., a = ( exp( - q * q * 34. ) + exp( - q * q * 5. ) * .28 ) * ( 1. - smoothstep( .75, 1., q ) ); gl_FragColor = vec4( vCol * 3., a );
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  m.userData.fxWrapped = true; pts = new THREE.Points(g, m); pts.name = 'lanterns'; pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; scene.add(pts);
  const v = new THREE.Vector2(); pts.onBeforeRender = R => { const t = R.getRenderTarget(); m.uniforms.uH.value = t ? t.height : R.getDrawingBufferSize(v).y; };
}
// dust (0..1): a storm hides them, as it hides the city they hang in
export function see(p, dust = 0) { if (!pts) return; const k = Math.min(1, dust * 1.15); pts.material.uniforms.uDust.value = k; pts.visible = k < .98 && U.lkNight.value > .03 && p.x * p.x + p.z * p.z < 9e6 && p.y < 900; }
