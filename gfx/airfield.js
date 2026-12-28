// gfx/airfield.js — the airport of the dusty city and the sky over it: the jump plane as a chunky toy, a painted runway with candy lights,
// a round control tower round the windsock pole, a striped barrel roof over the hangar shade, and a layer of low clouds for the jump.
// Only looks: the poles and posts that stop Phoenix are the ones game.js places. game.js: plane(), dress(), deck().
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as LF from './lightfield.js?v=3';
import { rng, tube, turn, slabs, merge, painted } from './placekit.js?v=1';

const RED = 0xff5a4a, CREAM = 0xfff0d6, TEAL = 0x28b8c4, GOLD = 0xffc23c, PLUM = 0x4a2a6a, GLASS = 0x7fd8f4, TAU = Math.PI * 2;
let PM = null, geoP = null;
const paint = reg => { if (!PM) { PM = painted(0, .3, { roughness: .42 }); PM.userData.glow = .3; } reg.add(PM); return PM; };

// the same size and the same wheels on the ground as before; +z is the nose, the propeller turns round z
export function plane({ glow, neon }) {
  const g = new THREE.Group(), X90 = Math.PI / 2;
  if (!geoP) {
    const L = [], body = (r0, r1, col, a, b) => { const p = []; for (let i = 0; i <= 14; i++) { const z = a + (b - a) * i / 14; p.push([+R(z).toFixed(3), +z.toFixed(3)]); } L.push([turn(p, 22), 0, 2.45, 0, 1, 1, 1, X90, 0, 0, col]); };
    const R = z => z > 4 ? 1.72 * Math.sqrt(Math.max(0, 1 - ((z - 4) / 5.1) ** 2.6)) + .02 : z < -1 ? 1.72 - 1.42 * Math.pow((-1 - z) / 8.6, 1.35) : 1.72;
    body(0, 0, RED, -9.5, -6.6); body(0, 0, CREAM, -6.6, 5.2); body(0, 0, RED, 5.2, 6.8); body(0, 0, GOLD, 6.8, 8.9);
    for (const s of [-1, 1]) { // a wavy stripe, round windows, a big friendly eye, wheels in little boots
      L.push([tube([[s * 1.55, 2.0, 5.4], [s * 1.74, 2.05, 3], [s * 1.76, 2.3, 0], [s * 1.62, 2.1, -3], [s * 1.12, 2.35, -6.4]], .2, 22, 7), 0, 0, 0, 1, 1, 1, 0, 0, 0, TEAL]);
      for (let k = 0; k < 4; k++) L.push([new THREE.CylinderGeometry(.5, .5, .16, 16), s * (1.62 - (k > 2 ? .06 : 0)), 3.05, -3 + k * 1.7, 1, 1, 1, 0, 0, X90, GOLD], [new THREE.CylinderGeometry(.36, .36, .2, 14), s * (1.64 - (k > 2 ? .06 : 0)), 3.05, -3 + k * 1.7, 1, 1, 1, 0, 0, X90, GLASS]);
      L.push([new THREE.SphereGeometry(.62, 16, 12), s * 1.06, 3.2, 6.3, .8, 1, .8, 0, 0, 0, 0xffffff], [new THREE.SphereGeometry(.34, 12, 10), s * 1.3, 3.16, 6.72, .8, 1.1, .7, 0, 0, 0, 0x2a1a32], [new THREE.SphereGeometry(.11, 8, 6), s * 1.36, 3.36, 6.98, 1, 1, 1, 0, 0, 0, 0xffffff]);
      L.push([new THREE.TorusGeometry(.46, .24, 8, 18), s * 1.7, .7, 2.6, 1, 1, 1, 0, X90, 0, 0x33263e], [new THREE.SphereGeometry(.3, 10, 8), s * 1.7, .7, 2.6, 1, 1, 1, 0, 0, 0, GOLD], [new THREE.SphereGeometry(.72, 14, 10), s * 1.7, 1.12, 2.5, .62, .8, 1.25, 0, 0, 0, RED], [new THREE.CylinderGeometry(.16, .2, 1.2, 8), s * 1.45, 1.6, 2.5, 1, 1, 1, 0, 0, s * .4, RED]);
      L.push([tube([[s * 1.5, 2.3, 1.4], [s * 4.9, 3.95, 1.2]], .13, 2, 6), 0, 0, 0, 1, 1, 1, 0, 0, 0, GOLD]);
      // the wings: thick, round at the tips, red-cream stripes
      for (let k = 0; k < 6; k++) { const w = 1.5, x = s * (.75 + k * w), end = k === 5; L.push(end ? [new THREE.CylinderGeometry(1.55, 1.55, .5, 18, 1, false, s > 0 ? 0 : Math.PI, Math.PI), x - s * .75, 4.15, 1, 1, 1, 1, 0, 0, 0, RED] : [new THREE.CapsuleGeometry(.36, 2.5, 4, 8), x, 4.15, 1, 2.12, 1, .72, X90, 0, 0, k % 2 ? CREAM : RED]); }
      L.push([new THREE.CylinderGeometry(.95, .95, .3, 14, 1, false, s > 0 ? 0 : Math.PI, Math.PI), s * 2.3, 3.0, -8, 1, 1, 1, 0, 0, 0, RED], [new THREE.BoxGeometry(2.4, .3, 1.8), s * 1.15, 3.0, -8, 1, 1, 1, 0, 0, 0, CREAM]);
    }
    // cockpit bubble with a gold rim, a round fin with a sun, nose wheel, the door, a smile
    L.push([new THREE.SphereGeometry(1.15, 20, 12), 0, 3.75, 3.7, 1, .95, 1.35, 0, 0, 0, GLASS], [new THREE.TorusGeometry(1.12, .16, 8, 24), 0, 3.72, 3.7, 1, 1.35, 1, X90, 0, 0, GOLD], [new THREE.CapsuleGeometry(.1, 2.5, 3, 6), 0, 4.72, 3.7, 1, 1, .8, X90, 0, 0, GOLD]);
    const fin = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.02 - i / 12 * 1.02); fin.push([+(Math.cos(a) * 1.55 - 7.9).toFixed(3), +(4.3 + Math.sin(a) * 1.7).toFixed(3)]); }
    L.push([slabs([[-9.35, 2.6], ...fin, [-5.2, 3.3]].reverse(), .5, .16), 0, 0, 0, 1, 1, 1, 0, -X90, 0, TEAL], [new THREE.CylinderGeometry(.72, .72, .62, 18), 0, 4.55, -7.9, 1, 1, 1, 0, 0, X90, GOLD]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.push([new THREE.SphereGeometry(.17, 7, 5), 0, 4.55 + Math.sin(a) * 1.02, -7.9 + Math.cos(a) * 1.02, 1.8, 1, 1, 0, 0, 0, GOLD]); }
    L.push([new THREE.TorusGeometry(.38, .2, 8, 16), 0, .58, 6.4, 1, 1, 1, 0, X90, 0, 0x33263e], [new THREE.CylinderGeometry(.13, .13, 1.3, 8), 0, 1.35, 6.4, 1, 1, 1, 0, 0, 0, GOLD], [new THREE.SphereGeometry(.24, 9, 7), 0, .58, 6.4, 1.2, 1, 1, 0, 0, 0, GOLD]);
    L.push([slabs([[-.62, -.85], [.62, -.85], [.62, .55], [.36, .85], [-.36, .85], [-.62, .55]], .16, .05), -1.68, 2.35, -4.85, 1, 1, 1, 0, X90 + .08, 0, PLUM]);
    L.push([tube([[-.85, 1.75, 7.35], [-.45, 1.38, 7.75], [0, 1.26, 7.9], [.45, 1.38, 7.75], [.85, 1.75, 7.35]], .1, 12, 6), 0, 0, 0, 1, 1, 1, 0, 0, 0, PLUM]);
    geoP = merge(L);
  }
  g.add(new THREE.Mesh(geoP, paint(glow)));
  for (const [x, c] of [[-9.1, 0xff4a4a], [9.1, 0x6aff8a]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 8), neon(c, 1.4)); o.position.set(x, 4.2, 1.2); g.add(o); }
  const prop = new THREE.Group(); prop.position.set(0, 2.45, 9.1);
  const bl = []; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; bl.push([new THREE.CapsuleGeometry(.24, 1.15, 4, 8), -Math.sin(a) * 1.0, Math.cos(a) * 1.0, 0, 1, 1, .35, 0, 0, a, CREAM], [new THREE.SphereGeometry(.27, 10, 8), -Math.sin(a) * 1.75, Math.cos(a) * 1.75, 0, 1, 1, .35, 0, 0, 0, RED]); }
  bl.push([new THREE.SphereGeometry(.5, 14, 10), 0, 0, .05, 1, 1, 1.25, 0, 0, 0, TEAL]); prop.add(new THREE.Mesh(merge(bl), paint(glow))); g.add(prop);
  return { g, prop };
}

// the runway's picture: 22 x 190 m, plum asphalt gone dusty, piano keys, arrows, a big sun where the planes line up
export function runwayTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 2048; const x = c.getContext('2d'), r = rng(31), k = 256 / 22;
  x.fillStyle = '#84688a'; x.fillRect(0, 0, 256, 2048);
  for (let i = 0; i < 260; i++) { const a = r() * 256, b = r() * 2048, s = 20 + r() * 70, g = x.createRadialGradient(a, b, 0, a, b, s), q = r() < .6 ? '236,196,150' : '92,66,110'; g.addColorStop(0, `rgba(${q},.24)`); g.addColorStop(1, `rgba(${q},0)`); x.fillStyle = g; x.fillRect(a - s, b - s, s * 2, s * 2); }
  for (let y = 0; y < 2048; y += 32) for (const e of [0, 242]) { x.fillStyle = (y / 32) % 2 ? '#ff5a4a' : '#fff0d6'; x.fillRect(e, y, 14, 32); }
  x.fillStyle = '#fff4de'; for (const y of [40, 1890]) for (let i = 0; i < 8; i++) { x.beginPath(); x.roundRect(28 + i * 26, y, 16, 118, 7); x.fill(); }
  for (let y = 420; y < 1700; y += 96) { x.beginPath(); x.roundRect(122, y, 12, 52, 6); x.fill(); }
  const sun = (cx, cy) => { for (const [R1, R2, n, col] of [[64, 88, 14, '#ffc23c'], [0, 58, 0, '#ff6f4a'], [0, 40, 0, '#ffd77a']]) { x.fillStyle = col; if (n) for (let i = 0; i < n; i++) { const a = i / n * TAU; x.beginPath(); x.moveTo(cx + Math.cos(a - .15) * R1, cy + Math.sin(a - .15) * R1); x.lineTo(cx + Math.cos(a) * R2, cy + Math.sin(a) * R2); x.lineTo(cx + Math.cos(a + .15) * R1, cy + Math.sin(a + .15) * R1); x.fill(); } else { x.beginPath(); x.arc(cx, cy, R2, 0, TAU); x.fill(); } } };
  sun(128, 280); sun(128, 1770);
  x.fillStyle = '#ffd77a'; for (const y of [620, 1010, 1400]) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * 70, y - 34); x.lineTo(128 + s * 96, y + 14); x.lineTo(128 + s * 70, y); x.lineTo(128 + s * 44, y + 14); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// a: {dir, park, heading, sock, hangar} from buildAirport
export function dress(scene, a, { glow, neon }) {
  const g = new THREE.Group(), side = new THREE.Vector3(a.dir.z, 0, -a.dir.x), at = (al, sd, y = 0) => new THREE.Vector3(a.dir.x * al + side.x * sd, y, a.dir.z * al + side.z * sd);
  // candy lights down both edges, a pool of light under every other one
  const bulbs = [[], [], []], feet = [], cols = [0xffd36a, 0xff6fae, 0x5fe0ff];
  for (let i = 0; i <= 16; i++) for (const s of [-1, 1]) { const al = 466 + i * 11.75, p = at(al, s * 11.9), c = i % 3; feet.push([new THREE.CylinderGeometry(.24, .4, .4, 10), p.x, .2, p.z, 1, 1, 1, 0, 0, 0, CREAM]); bulbs[c].push([new THREE.SphereGeometry(.34, 12, 9), p.x, .62, p.z]); if (i % 2 === 0) LF.add(p.x, p.z, cols[c], 8, .95); }
  bulbs.forEach((b, i) => { const o = new THREE.Mesh(merge(b), neon(cols[i], 1)); g.add(o); });
  // the tower: a fat striped stem round the windsock's pole, a glass cabin, a mushroom cap the pole comes out of
  const T = a.sock, L = feet, add = (geo, y, c, sx = 1, sy = 1) => L.push([geo, T.x, y, T.z, sx, sy, sx, 0, 0, 0, c]);
  add(turn([[1.0, 0], [.62, .35], [.46, .9], [.42, 5.2], [.62, 6]], 16), 0, CREAM); for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.5, .13, 7, 18).rotateX(Math.PI / 2), 1.1 + i * 1.15, i % 2 ? TEAL : RED);
  add(turn([[.5, 0], [1.5, .5], [1.85, .9], [1.85, 1.15], [1.55, 1.2]], 18), 5.8, RED); add(turn([[1.5, 0], [1.62, .65], [1.6, 1.3]], 18), 7, GLASS); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; L.push([new THREE.CylinderGeometry(.08, .08, 1.35, 6), T.x + Math.cos(q) * 1.64, 7.62, T.z + Math.sin(q) * 1.64, 1, 1, 1, 0, 0, 0, GOLD]); }
  add(turn([[1.7, 0], [2.35, .1], [2.2, .75], [1.5, 1.45], [.55, 1.85], [0, 1.95]], 20), 8.25, TEAL); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + .3; L.push([new THREE.SphereGeometry(.3, 9, 7), T.x + Math.cos(q) * 1.85, 9.15, T.z + Math.sin(q) * 1.85, 1, .7, 1, 0, 0, 0, CREAM]); }
  add(new THREE.CylinderGeometry(.09, .09, 1.6, 8), 10.9, GOLD);
  L.push([new THREE.TorusGeometry(.62, .1, 7, 16), T.x, 11.4, T.z + .1, 1, 1, 1, 0, 0, 0, GOLD]); for (let i = 0; i < 5; i++) L.push([new THREE.CylinderGeometry(.6 - i * .075, .53 - i * .075, .62, 14, 1, true), T.x, 11.4 - i * i * .035, T.z + .45 + i * .6, 1, 1, 1, Math.PI / 2 + i * .05, 0, 0, i % 2 ? CREAM : RED]);
  // the hangar: a striped barrel roof with scalloped ends that stands on the shade's posts
  const H = a.hangar, c = Math.cos(a.heading), s = Math.sin(a.heading), hx = (lx, lz) => [H.x + lx * c + lz * s, H.z - lx * s + lz * c];
  for (let i = 0; i < 8; i++) { const [x, z] = hx(0, -4.8 + i * 1.37); L.push([new THREE.CylinderGeometry(7.6, 7.6, 1.37, 22, 1, true, Math.PI * .5, Math.PI).rotateX(Math.PI / 2).rotateZ(0), x, 2.75, z, 1, .52, 1, 0, a.heading, 0, i % 2 ? CREAM : RED]); }
  for (const e of [-1, 1]) for (let i = 0; i < 13; i++) { const q = (i + .5) / 13 * Math.PI, [x, z] = hx(Math.cos(q) * 7.6, e * 5.5); L.push([new THREE.SphereGeometry(.62, 10, 8), x, 2.75 + Math.sin(q) * 3.95, z, 1, 1, .6, 0, a.heading, 0, i % 2 ? GOLD : TEAL]); }
  const M2 = painted(0, .34, { side: THREE.DoubleSide }); M2.userData.glow = .34; glow.add(M2); const o = new THREE.Mesh(merge(L), M2); o.castShadow = o.receiveShadow = true; g.add(o);
  const w = at(478, 4); LF.add(T.x, T.z, 0x5fe0ff, 8, 1); LF.add(H.x, H.z, 0xffb060, 13, 1.1); LF.add(w.x, w.z, 0xffd8a0, 13, 1);
  const lamp = []; for (let i = 0; i < 3; i++) { const [x, z] = hx(0, -3.2 + i * 3.2); lamp.push([new THREE.SphereGeometry(.34, 12, 9), x, 5.6, z]); } g.add(new THREE.Mesh(merge(lamp), neon(0xffc070, 1.2)));
  scene.add(g); return g;
}

// low clouds between the plane and the city: the same soft puffs as the high ones, small, with the middle of the city left open.
// Only drawn from the air. update(height of the eye)
export function deck(scene, clouds) {
  const r = rng(77), N = 300, src = clouds.geometry, geo = new THREE.InstancedBufferGeometry(); geo.index = src.index; geo.setAttribute('position', src.attributes.position); geo.setAttribute('uv', src.attributes.uv);
  const off = new Float32Array(N * 3), sc = new Float32Array(N), rot = new Float32Array(N), sh = new Float32Array(N); let i = 0;
  while (i < N) { const a = r() * TAU, d = 250 + Math.sqrt(r()) * 1250, cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = 172 + r() * 46, k = 4 + r() * 5 | 0; for (let j = 0; j < k && i < N; j++, i++) { off[i * 3] = cx + (r() - .5) * 95; off[i * 3 + 1] = cy + (r() - .5) * 14; off[i * 3 + 2] = cz + (r() - .5) * 95; sc[i] = 34 + r() * 44; rot[i] = r() * TAU; sh[i] = .85 + r() * .15; } }
  for (const [k, a, n] of [['aOff', off, 3], ['aScale', sc, 1], ['aRot', rot, 1], ['aShade', sh, 1]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, n)); geo.instanceCount = N;
  const m = clouds.material.clone(); for (const k in clouds.material.uniforms) m.uniforms[k] = clouds.material.uniforms[k]; m.uniforms.uOpacity = { value: 0 };
  m.vertexShader = m.vertexShader.replace('smoothstep(25.,180.,d)', 'smoothstep(14.,95.,d)').replace('smoothstep(3800.,5600.,d)', 'smoothstep(1500.,2600.,d)');
  const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 3; o.visible = false; scene.add(o);
  return y => { const k = Math.min(1, Math.max(0, (y - 95) / 70)); o.visible = k > .01; if (o.visible) m.uniforms.uOpacity.value = clouds.material.uniforms.uOpacity.value * k * .85; };
}
