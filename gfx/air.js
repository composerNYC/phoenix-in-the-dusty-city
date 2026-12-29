// gfx/air.js — what hangs in the air: thin sheets of dust drifting at ankle height, and a wide soft light round every beam.
//   init(ctx)              ctx: VFX, focus()
//   wide(instancedMesh)    a second, broad and faint drawing of the same beams (shares their positions and colours)
//   soft(material)         a cone or tube of light whose edge fades instead of ending in a line
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, E, q } from './look.js?v=7';

const N = 40, W = 46; let tex = null, X = null, halo = null; const _c = new THREE.Color();
function wispPicture() {   // own numbers: a long soft smear with torn ends
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); let s = 6151; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const x = 34 + r() * 188, y = 36 + (r() - .5) * 20, R = 9 + r() * 20 * (1 - Math.abs(x - 128) / 150), a = .05 + r() * .09, k = g.createRadialGradient(x, y, 0, x, y, R); k.addColorStop(0, `rgba(255,255,255,${a})`); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(x - R, y - R, R * 2, R * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function init(ctx) {
  if (OLD) return; X = ctx; tex = wispPicture();
  X.VFX.each(() => {
    const f = X.focus(); if (!q().air || !f || X.off()) return; const t = performance.now() * .001, low = E.low || 0, k = (.10 + .20 * low * E.day + .06 * E.night + .5 * E.dust) * (1 - E.rain); if (k < .02) return;
    _c.copy(E.haze).lerp(E.key, .12 * E.day); if (E.day > .2) _c.lerp(E.ground0, .35);
    const go = []; for (const v of X.vehicles || []) if (Math.abs(v.speed || 0) > 2 && v.g.visible && (v.pos.x - f.x) ** 2 + (v.pos.z - f.z) ** 2 < W * W) go.push(v);   // whatever drives stirs the dust up
    for (let i = 0; i < N; i++) {   // each one belongs to a place on an endless sheet that drifts with the wind
      const a = i * 12.9898, h = v => { const x = Math.sin(a + v) * 43758.5453; return x - Math.floor(x); }, sp = 1.1 + h(1) * 1.6;
      let x = f.x + ((h(2) * W * 2 + t * sp - f.x) % (W * 2) + W * 2) % (W * 2) - W, z = f.z + ((h(3) * W * 2 + t * sp * .35 - f.z) % (W * 2) + W * 2) % (W * 2) - W, d = Math.hypot(x - f.x, z - f.z), e = Math.min(1, (W - d) / 14) * Math.min(1, Math.max(0, (d - 4) / 6)); if (e <= 0) continue; let stir = 0;
      for (const v of go) { const dx = x - v.pos.x, dz = z - v.pos.z, r = Math.hypot(dx, dz); if (r < 9) { const s = (1 - r / 9) * Math.min(1, Math.abs(v.speed) / 9); stir = Math.max(stir, s); x += dx / (r + .1) * s * 3; z += dz / (r + .1) * s * 3; } }
      const w = 7 + h(4) * 8; X.VFX.quad(x, .42 + h(5) * .35 + stir * .7, z, w, w * (.17 + stir * .2), _c, k * e * (1 + stir * 2.2) * (.55 + .45 * Math.sin(t * .3 + i)), tex);
    }
  });
}
const FADE = m => { m.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEdge;').replace('#include <project_vertex>', `#include <project_vertex>
	{ vec3 nn = vec3( position.x, position.y, position.z ) * vec3( AXIS ); mat3 mm = mat3( modelViewMatrix );
	#ifdef USE_INSTANCING
	mm = mm * mat3( instanceMatrix );
	#endif
	vEdge = abs( dot( normalize( mm * nn + 1e-6 ), normalize( - mvPosition.xyz ) ) ); ${m.userData.beamEnd ? 'vEdge *= smoothstep( 0., .6, uv.y );' : ''} }`.replace('AXIS', m.userData.axis === 'y' ? '1., 0., 1.' : '1., 1., 0.'));
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEdge;').replace('#include <opaque_fragment>', 'diffuseColor.a *= vEdge * vEdge;\n#include <opaque_fragment>');
}; m.customProgramCacheKey = () => 'soft-beam' + (m.userData.axis || 'z') + (m.userData.beamEnd ? 'e' : ''); return m; };
// end: the wide end dies away too (cylinders: uv.y = 0 there)
export function soft(m, axis = 'z', end = false) { if (OLD) return m; m.userData.axis = axis; m.userData.beamEnd = end; return FADE(m); }
export function wide(mesh) {
  if (OLD) return null; const g = mesh.geometry.clone(); g.scale(11, 11, 1); const m = soft(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide }));
  halo = new THREE.InstancedMesh(g, m, 1); halo.instanceMatrix = mesh.instanceMatrix; halo.instanceColor = mesh.instanceColor; halo.count = 0; halo.frustumCulled = false; halo.renderOrder = 4;
  halo.userData.sync = () => { halo.visible = mesh.visible && q().air; halo.count = mesh.count; halo.material.opacity = .03 + .05 * E.dust; }; return halo;
}
export const sync = () => { if (halo) halo.userData.sync(); };
