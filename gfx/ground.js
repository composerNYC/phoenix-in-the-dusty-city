// gfx/ground.js — the playa as a painted floor. Its colour comes straight from the script (gfx/look.js: ground in the light, ground in
// the shade), broken by the drawn streets, dust drifts and cracks, with the pools of the night on top. It is not worked out from a
// lamp and a grey material, so it can never turn to concrete.
//   paint(sh, o)     change a MeshStandardMaterial's shader into the painted floor. o: {base: average colour of its picture, cracks, main}
//   defines          what such a material needs (material.defines)
//   tracks(ctx,S,o)  ruts, footpaths and soft berms, drawn into the ground picture once, with its own random numbers (seed 5150)
//   late(ctx,S,o)    after the city stands: trodden ground at tent doors, the coloured light under every tarp
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { U } from './look.js?v=7';

export const defines = { FX_NO_DUST: '', FX_NO_RIM: '', FX_GROUND: '' };
// a tiling picture of dried mud, 8 m wide: r = how near a crack is, g = a tone for each plate, b = a second, finer net of cracks
let net = null;
export function cracks() {
  if (net) return net; const N = 512, d = new Uint8Array(N * N * 4); let s = 90210; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  // miss: how many plates have grown together with a neighbour, so no two are the same size; bend: how far the edges wander
  const layer = (cells, miss, bend, put) => {
    const P = []; for (let i = 0; i < cells * cells; i++) P.push([.06 + r() * .88, .06 + r() * .88, r(), r() < miss]); const T = Math.PI * 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = x / N * T, Y = y / N * T, u = x / N * cells + bend * ( Math.sin(Y * 3 + X) + .6 * Math.sin(Y * 7 - X * 2) + .35 * Math.sin(Y * 17 + X * 11) ), v = y / N * cells + bend * ( Math.cos(X * 3 - Y) + .6 * Math.sin(X * 8 + Y * 3) + .35 * Math.cos(X * 19 - Y * 9) ), ci = Math.floor(u), cj = Math.floor(v); let f1 = 9, ax = 0, ay = 0, tone = 0; const L = [];
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = P[(cj + j + cells * 2) % cells * cells + (ci + i + cells * 2) % cells]; if (p[3]) continue; const px = ci + i + p[0] - u, py = cj + j + p[1] - v, q = px * px + py * py; L.push(px, py); if (q < f1) { f1 = q; ax = px; ay = py; tone = p[2]; } }
      let e = 9; for (let k = 0; k < L.length; k += 2) { const dx = L[k] - ax, dy = L[k + 1] - ay, l = Math.hypot(dx, dy); if (l > 1e-5) e = Math.min(e, ((L[k] + ax) * dx + (L[k + 1] + ay) * dy) * .5 / l); }   // true distance to the edge: every crack equally wide
      put((y * N + x) * 4, e, tone);
    }
  };
  layer(19, .34, .22, (o, e, t) => { d[o] = Math.min(255, e * 420); d[o + 1] = t * 255; d[o + 3] = 255; }); layer(43, .2, .3, (o, e) => { d[o + 2] = Math.min(255, e * 520); });
  net = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); net.wrapS = net.wrapT = THREE.RepeatWrapping; net.magFilter = THREE.LinearFilter; net.minFilter = THREE.LinearMipmapLinearFilter; net.generateMipmaps = true; net.anisotropy = 8; net.needsUpdate = true; return net;
}
// The playa as Phoenix sees it falling out of the plane: soft washes of colour, every street a painted ribbon, a sun raked round the Man,
// lilac shade under the clouds. It comes in with height (from 26 m, whole at 120 m), so on the ground nothing changes and nothing is paid.
const fromAir = streets => `
	float air = smoothstep( 26., 120., cameraPosition.y ) * ( 1. - lkNight * .8 );
	if ( air > .01 ) { float wa = texture2D( fxNoise, pos.xz * .00105 + .2 ).r, wb = texture2D( fxNoise, pos.xz * .0023 + .6 ).b; vec3 wash = mix( vec3( 1.13, .92, .92 ), vec3( 1.10, 1.05, .80 ), smoothstep( .44, .56, wa ) );
	  wash = mix( wash, vec3( .86, 1.06, .98 ), smoothstep( .54, .64, wb ) * .85 ); wash = mix( wash, vec3( 1., .88, 1.16 ), ( 1. - smoothstep( .36, .46, wb ) ) * .85 );
	  ${streets ? `float rr = length( pos.xz ), clk = fract( atan( pos.x, - pos.z ) / 6.283185 + 1. ) * 12., aa = max( .5, gDist * .002 ), town = step( 2., clk ) * step( clk, 10. ), far = step( 620., rr );
	  float sun = smoothstep( - .12, .12, sin( clk * 12.566 + .6 * sin( rr * .03 ) ) ) * smoothstep( 16., 30., rr ) * ( 1. - smoothstep( 150., 232., rr ) ); wash = mix( wash, vec3( 1.20, 1.08, .74 ), sun * .7 );
	  float ring = far > .5 ? ( rr - 650. ) / 52. : ( rr - 260. ) / 30., id = floor( ring + .5 ), rd = abs( ring - id ) * ( far > .5 ? 52. : 30. ), on = step( - .5, id ) * ( far > .5 ? step( id, 13.5 ) * ( 1. - step( 4.5, clk ) * step( clk, 5.1 ) * step( rr, 790. ) ) : step( id, 6.5 ) * town );
	  float inTown = far > .5 ? step( 646., rr ) * step( rr, 1330. ) : town * step( 256., rr ) * step( rr, 444. ), sd = abs( fract( clk * 2. + .5 ) - .5 ) * .2618 * rr;
	  vec3 hue = 1.02 + vec3( .34, .30, .46 ) * cos( 6.283185 * ( id * .382 + far * .2 + vec3( 0., .36, .68 ) ) );
	  float sp = ( 1. - smoothstep( 2.6 - aa * .5, 2.6 + aa, sd ) ) * inTown, st = ( 1. - smoothstep( 3.4 - aa * .5, 3.4 + aa, rd ) ) * on, rim = ( 1. - smoothstep( 4.6 - aa * .5, 4.6 + aa, rd ) ) * on;
	  wash = mix( wash, vec3( 1.26, 1.20, 1.22 ), max( sp, rim ) * .85 ); wash = mix( wash, hue, st * .9 );` : ''}
	  if ( fxCloud.z > 0. ) { float cl = texture2D( fxNoise, pos.xz * .00042 + fxCloud.xy ).b * .7 + texture2D( fxNoise, pos.xz * .0011 + fxCloud.xy * 2. ).b * .3; wash *= mix( vec3( 1. ), vec3( .80, .80, 1.02 ), smoothstep( .5, .6, cl ) ); }
	  patt *= mix( vec3( 1. ), wash, air ); }`;
export function paint(sh, o) {
  const b = new THREE.Color(o.base), v = `vec3( ${b.r.toFixed(4)}, ${b.g.toFixed(4)}, ${b.b.toFixed(4)} )`;
  sh.uniforms.lkNight = U.lkNight; if (o.cracks) Object.assign(sh.uniforms, { lkWet: U.lkWet, lkRain: U.lkTime, lkSky: U.lkSky, lkTop: U.lkTop, lkSheen: U.lkSheen, lkFine: U.lkFine }); if (o.cracks) sh.uniforms.gNet = { value: cracks() };
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float lkNight;uniform vec3 fxGround, fxGroundSh;${o.cracks ? 'uniform sampler2D gNet; uniform float lkWet, lkRain, lkSheen, lkFine; uniform vec3 lkSky, lkTop;' : ''}\nfloat gFar = 1., gMirror = 0.;`)
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('DirectionalLight directionalLight;', 'vec3 gPoint = reflectedLight.directDiffuse;\n\tDirectionalLight directionalLight;'))
    .replace('#include <opaque_fragment>', `{
	vec3 gUp = ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz, patt = diffuseColor.rgb / ${v}, pos = cameraPosition + vFogRay; patt = mix( vec3( dot( patt, vec3( .333 ) ) ), patt, .8 );
	float flat0 = dot( gUp, directionalLights[ 0 ].direction ), rel = clamp( 1. + ( dot( geometryNormal, directionalLights[ 0 ].direction ) - flat0 ) / max( flat0, .34 ) * .42, .74, 1.24 ), lit = fxSh * gFar;
	${o.cracks ? `// dried mud close by: plates of every size, half buried by drifts, their cracks fine and here and there healed
	float gTone = micro, near = 1. - smoothstep( 9., 34., gDist ); if ( near > 0. ) { vec4 q = texture2D( gNet, pos.xz / 8. ); gTone = mix( micro, q.g, near ); float open = ( 1. - drift * .92 ) * near * smoothstep( .40, .58, meso );
	  float line = ( 1. - smoothstep( .01, .11, q.r ) ) * smoothstep( .30, .62, micro + ( q.g - .5 ) * .5 );
	  patt *= 1. + ( ( q.g - .5 ) * .075 + ( smoothstep( .12, .24, q.r ) - smoothstep( .24, .60, q.r ) ) * .05 - ( 1. - smoothstep( .04, .18, q.b ) ) * .03 ) * open; patt *= mix( vec3( 1. ), vec3( .80, .74, .82 ), line * open ); }` : ''}${fromAir(o.cracks)}
	// the side of a ridge that turns away from the sun goes toward the shade colour, not toward grey
	vec3 c = mix( fxGroundSh, fxGround, lit * clamp( 1. - ( 1. - rel ) * 1.5, .4, 1. ) ) * patt * mix( 1., max( rel, 1. ), lit );
	#ifdef USE_AOMAP
	c *= mix( 1., ambientOcclusion, .5 );
	#endif
	// light at night brings the mud out instead of covering it: cracks and drifts stay in every pool, and the pool leans to the blue of the ground it lies on
	vec3 mud = patt * mix( vec3( 1. ), patt, lkNight ), cool = mix( vec3( 1. ), vec3( .80, .84, 1.12 ), lkNight );
	c += gPoint * mud * cool * mix( 1., .42, lkNight );
	vec3 gHere = vec3( 0. ); if ( fxLFk.x > 0. ) { gHere = fxPool( pos.xz ); c += gHere * cool * mud * ( fxLFk.x * mix( .30, .50, lit ) ); }   // a shadow at night is a dark place in the pool, not a yellow one
	${o.cracks ? `// a mirror shows a light of height h where the ground point G = here + away * h * (flat distance to the eye / height of the eye): the pools read there are the reflections
	vec3 gV = normalize( vFogRay ); vec2 gAway = gV.xz / max( length( gV.xz ), .001 ); float gRun = min( length( vFogRay.xz ) / max( - vFogRay.y, .5 ), 14. ), gG = 1. - clamp( - gV.y, 0., 1. ); gG *= gG; gG *= gG;
	float gS = lkSheen * gG * ( 1. - drift * .9 ) * ( 1. - smoothstep( 90., 200., gDist ) );
	if ( fxLFk.x > 0. && gS > .004 ) { float j = ( .7 + .6 * gTone ) * gRun;   // every plate of mud catches its own slice of the light; what is lit already gets nothing on top
	  vec3 T = max( fxPool( pos.xz + gAway * 1.6 * j ) - gHere, 0. ) + max( fxPool( pos.xz + gAway * 4.5 * j ) - gHere, 0. ) * .7;
	  c += T * cool * mix( vec3( 1. ), mud, .5 ) * ( fxLFk.x * gS ); }
	// rain: the dust turns to dark mud, water gathers in the low places and mirrors the sky and the lights; it dries from the edges in
	if ( lkWet > .003 ) { float low = texture2D( fxNoise, pos.xz * .021 + .13 ).r * .62 + texture2D( fxNoise, pos.xz * .083 + .4 ).r * .38, damp = smoothstep( .0, .35, lkWet + ( low - .5 ) * .5 * ( 1. - lkWet ) );
	  float pw = lkWet * .52 + low - 1.02, pud = smoothstep( .0, .045, pw ) * ( 1. - smoothstep( 90., 220., gDist ) ); c = mix( c, c * mix( vec3( .60, .50, .50 ), vec3( .74, .70, .78 ), lkNight ), damp );
	  c *= 1. - .22 * smoothstep( - .07, 0., pw ) * lkWet;   // a soaked rim
	  if ( pud > .002 ) { float up = clamp( - gV.y, 0., 1. ), fr = .18 + .66 * pow( 1. - up, 3. ), rp = sin( pos.x * 9. + lkRain * 7. ) * sin( pos.z * 8. - lkRain * 5.3 ) * .06;
	    vec3 sky = mix( lkSky, lkTop, clamp( up * 1.1 + rp, 0., 1. ) ) * mix( vec3( .74, .86, 1.02 ), vec3( 1.5 ), lkNight ); vec3 L = vec3( 0. ); if ( fxLFk.x > 0. ) {   // High and Ultra: at the distances a mirror asks for; below that the three fixed steps they always had
	      vec3 at = mix( vec3( 2.5, 6.5, 12. ) + rp * vec3( 8., 14., 20. ), ( vec3( 1.2, 3., 6.5 ) + rp * vec3( 4., 8., 14. ) ) * gRun, lkFine );
	      L = ( fxPool( pos.xz + gAway * at.x ) + fxPool( pos.xz + gAway * at.y ) + fxPool( pos.xz + gAway * at.z ) * mix( 1., .8, lkFine ) ) * fxLFk.x * mix( .42, .60, lkFine ); }
	    c = mix( c, mix( c * .72, sky, fr ) + L * fr, pud ); gMirror = pud; } }` : ''}
	outgoingLight = c;
	}
	#include <opaque_fragment>
	gl_FragColor.a = 1. - gMirror;`);   // LOOKS.MIRROR
}

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// o: {world, rings: [radius, clock from, clock to], spokes: [clock, r from, r to]}; clock hours as in the game
export function tracks(g, S, o) {
  const k = S / o.world, c = S / 2, R = rng(5150), at = (h, r) => { const a = h / 12 * Math.PI * 2; return [c + Math.sin(a) * r * k, c - Math.cos(a) * r * k]; };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (P, w, col) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  // along a path given by f(t) -> [x, y, normal x, normal y]: two darker ruts that wander, a pale berm of pushed-up dust on both sides
  const road = (f, len, half) => {
    const n = Math.max(6, Math.round(len / 7)), P = Array.from({ length: n + 1 }, (_, i) => f(i / n)), off = d => { let w = 0; return P.map(p => { w = w * .8 + (R() - .5) * .9; return [p[0] + p[2] * (d + w) * k, p[1] + p[3] * (d + w) * k]; }); };
    for (const s of [-1, 1]) { line(off(s * half), 2.6 * k, 'rgba(255,246,226,.30)'); line(off(s * (half + 1.7)), 1.6 * k, 'rgba(96,70,92,.16)'); }
    for (let j = 0; j < 3; j++) { const m = (R() - .5) * half * 1.1; for (const s of [-1, 1]) line(off(m + s * .85), .9 * k, `rgba(92,66,84,${(.15 + R() * .16).toFixed(2)})`); }
  };
  for (const [r, a, b] of o.rings) { const len = (b - a) / 12 * Math.PI * 2 * r, seg = Math.ceil(len / 260); for (let i = 0; i < seg; i++) { const h0 = a + (b - a) * i / seg, h1 = a + (b - a) * (i + 1) / seg; road(t => { const h = h0 + (h1 - h0) * t, q = h / 12 * Math.PI * 2, p = at(h, r); return [p[0], p[1], Math.sin(q), -Math.cos(q)]; }, len / seg, 4.4); } }
  for (const [h, a, b] of o.spokes) { const q = h / 12 * Math.PI * 2; road(t => { const p = at(h, a + (b - a) * t); return [p[0], p[1], Math.cos(q), Math.sin(q)]; }, b - a, 4.2); }
  // paths of feet across the open playa: pairs of small marks, one behind the other
  for (let i = 0; i < 150; i++) { let x = c + (R() - .5) * 1100 * k, y = c + (R() - .5) * 1100 * k, a = R() * 6.283; g.fillStyle = `rgba(88,62,82,${(.14 + R() * .12).toFixed(2)})`; const n = 30 + R() * 60; for (let j = 0; j < n; j++) { a += (R() - .5) * .16; x += Math.cos(a) * 1.5 * k; y += Math.sin(a) * 1.5 * k; const s = j % 2 ? .3 : -.3; g.fillRect(x - Math.sin(a) * s * k - .4, y + Math.cos(a) * s * k - .4, .9, .9); } }
  g.restore();
}
// o: {world, tents: [{x, z, door: {x, z}}], shades: [{x, z, w, d, rot, color}]}
export function late(g, S, o) {
  const k = S / o.world, c = S / 2, R = rng(5151), blot = (x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const T of o.tents) { const x = c + T.door.x * k, y = c + T.door.z * k, dx = T.door.x - T.x, dz = T.door.z - T.z, l = Math.hypot(dx, dz) || 1; blot(x + dx / l * 1.4 * k, y + dz / l * 1.4 * k, 3.4 * k, '104,76,88', .26); g.fillStyle = 'rgba(84,58,78,.22)'; for (let i = 0; i < 12; i++) { const u = R() * 7, w = (R() - .5) * (1 + u * .4); g.fillRect(x + (dx * u - dz * w) / l * k, y + (dz * u + dx * w) / l * k, .9, .9); } }
  // light that comes through coloured cloth lies on the ground under it
  const q = new THREE.Color(), hsl = {}; g.save(); for (const s of o.shades) { q.set(s.color).getHSL(hsl, THREE.SRGBColorSpace); if (hsl.s < .12) continue; q.setHSL(hsl.h, Math.min(1, hsl.s * 1.1), Math.max(.42, hsl.l), THREE.SRGBColorSpace);
    g.setTransform(Math.cos(s.rot), -Math.sin(s.rot), Math.sin(s.rot), Math.cos(s.rot), c + s.x * k, c + s.z * k); const w = s.w * k, d = s.d * k; g.fillStyle = q.getStyle(); g.globalAlpha = .20; g.fillRect(-w / 2 - 1, -d / 2 - 1, w + 2, d + 2); g.globalAlpha = .26; g.fillRect(-w / 2 + .5, -d / 2 + .5, w - 1, d - 1); }
  g.restore();
}
