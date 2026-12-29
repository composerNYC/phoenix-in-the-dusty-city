// gfx/airfield.js — the airport of the dusty city and the sky over it: the jump plane as a chunky toy, a painted runway with candy lights,
// a round control tower round the windsock pole, a striped barrel roof over the hangar shade, and a layer of low clouds for the jump.
// Only looks: the poles and posts that stop Phoenix are the ones game.js places. game.js: plane(), dress(), deck().
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as LF from './lightfield.js?v=6';
import { rng, tube, turn, slabs, merge, painted } from './placekit.js?v=4';

const RED = 0xff5a4a, CREAM = 0xfff0d6, TEAL = 0x28b8c4, GOLD = 0xffc23c, PLUM = 0x4a2a6a, GLASS = 0x7fd8f4, TAU = Math.PI * 2;
let PM = null, geoP = null;
const paint = reg => { if (!PM) { PM = painted(0, .42, { roughness: .42 }); PM.userData.glow = .42; } reg.add(PM); return PM; };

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

// The plane of the first jump is Phoenix's own bird: a fat round body with a beak and big eyes, wings that end in fat feathers, a tail like
// the crest on Phoenix's head (that is what the player looks at all the way), an open back with a striped ramp and warm bulbs inside.
// Same size and same door as the bird plane of props.js, +z is the nose. Returns {g, door, update(dt, t, {night})}.
let geoB = null, LAMP = null;
export function birdPlane({ glow, neon, wave }) {
  const g = new THREE.Group(), X90 = Math.PI / 2, ORANGE = 0xff8a2a, PINK = 0xff5f9e;
  if (!LAMP) LAMP = painted(.55, 1.15, { roughness: .6 });
  const leaf = (x, y, z, a, len, w, col, t = .34) => [new THREE.SphereGeometry(1, 14, 10), x + Math.sin(a) * len, y + Math.cos(a) * len, z, w, len, t, 0, 0, -a, col];
  if (!geoB) {
    const L = [], I = [], R = z => z > 4.5 ? 2.3 * Math.sqrt(Math.max(0, 1 - ((z - 4.5) / 5.6) ** 2.6)) + .02 : z < -3 ? 2.3 - .22 * (-3 - z) / 5 : 2.3;
    const body = (a, b, col, k = 1, n = 12) => { const p = []; for (let i = 0; i <= n; i++) { const z = a + (b - a) * i / n; p.push([+(R(z) * Math.abs(k)).toFixed(3), +z.toFixed(3)]); } if (k < 0) p.reverse(); return [turn(p, 26), 0, 0, 0, 1, 1, 1, X90, 0, 0, col]; };
    L.push(body(-8, -2.6, RED), body(-2.6, -1.5, GOLD, 1.012, 2), body(-1.5, 5, CREAM), body(5, 10.08, RED), [new THREE.TorusGeometry(2.08, .24, 10, 30), 0, 0, -8, 1, 1, 1, 0, 0, 0, GOLD]);
    I.push(body(-8, 2.2, 0x9a4ab8, -.93, 4), [new THREE.CylinderGeometry(2.12, 2.12, .1, 26), 0, 0, 2.2, 1, 1, 1, X90, 0, 0, 0xff9a4a], [new THREE.CylinderGeometry(1.1, 1.1, .12, 22), 0, .1, 2.12, 1, 1, 1, X90, 0, 0, 0xffd76a]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; I.push([new THREE.SphereGeometry(.2, 7, 5), Math.sin(a) * 1.5, .1 + Math.cos(a) * 1.5, 2.1, 1, 1, .5, 0, 0, 0, 0xffd76a]); }
    L.push([new THREE.BoxGeometry(3.2, .16, 10.2), 0, -1.24, -2.9, 1, 1, 1, 0, 0, 0, 0x6a3f86]);
    // the ramp (hinge at 0, -1.25, -8, hangs down .33): fat round stripes, soft side rails
    const rc = Math.cos(.33), rs = Math.sin(.33), at = d => [-1.25 - rs * d, -8 - rc * d];
    for (let i = 0; i < 6; i++) { const [y, z] = at(.36 + i * .62); L.push([new THREE.CapsuleGeometry(.31, 2.3, 4, 8), 0, y, z, .42, 1, 1.06, -.33, 0, X90, i % 2 ? CREAM : PINK]); }
    for (const s of [-1, 1]) { const [y0, z0] = at(0), [y1, z1] = at(3.8); L.push([tube([[s * 1.52, y0 + .22, z0 + .1], [s * 1.52, y1 + .22, z1]], .19, 2, 8), 0, 0, 0, 1, 1, 1, 0, 0, 0, GOLD], [new THREE.SphereGeometry(.27, 10, 8), s * 1.52, y1 + .22, z1, 1, 1, 1, 0, 0, 0, RED]);
      for (let i = 0; i < 6; i++) I.push([new THREE.SphereGeometry(.13, 8, 6), s * 1.35, 1.12 - (i % 2) * .12, -7.4 + i * 1.7, 1, 1, 1, 0, 0, 0, [0xffd76a, 0xff7fb0, 0x7fe0f0][i % 3]]); }
    // the tail: a fat boom over the open back, a fan of flame feathers, two short tail wings
    L.push([tube([[0, 1.5, -5], [0, 2.15, -8.4], [0, 2.7, -12.6]], .82, 12, 14, .7), 0, 0, 0, 1, 1, 1, 0, 0, 0, RED], [new THREE.SphereGeometry(.8, 16, 12), 0, 2.75, -12.7, 1, 1, 1, 0, 0, 0, GOLD]);
    for (const [k, a] of [-1.12, 1.12, -.76, .76, -.38, .38, 0].entries()) { const l = [1.55, 1.55, 1.95, 1.95, 2.3, 2.3, 2.55][k], z = -12.9 + k * .02; L.push(leaf(0, 2.75, z, a, l, .62, RED), leaf(0, 2.75, z - .16, a, l * .78, .46, ORANGE), leaf(0, 2.75, z - .3, a, l * .52, .3, GOLD)); }
    for (const s of [-1, 1]) L.push([new THREE.CapsuleGeometry(.3, 2.5, 5, 10), s * 1.7, 2.6, -12, 1.9, 1, .72, X90, 0, 0, TEAL], [new THREE.CapsuleGeometry(.29, 1.9, 5, 10), s * 2.9, 2.62, -12.2, 1.9, 1, .72, X90, 0, 0, CREAM]);
    for (const s of [-1, 1]) {
      // the wings: striped and thick, a little higher at the ends, four fat feathers spread at the tip
      for (let k = 0; k < 7; k++) { const x = 1.1 + k * 1.55, c = 1.42 - k * .06; L.push([new THREE.CapsuleGeometry(.4, 2.5 * c, 5, 10), s * x, 2.05 + x * .055, 1.2 - x * .06, 2.0, 1, .85, X90, 0, 0, k % 2 ? CREAM : k % 4 ? RED : ORANGE]); }
      for (let k = 0; k < 4; k++) { const a = X90 - .1 + k * .3, l = 2.1 - k * .18, col = [RED, ORANGE, GOLD, TEAL][k]; L.push([new THREE.SphereGeometry(1, 14, 10), s * (11.4 + Math.sin(a) * l * .8), 2.72 - k * .05, 1.6 - k * .65 + Math.cos(a) * l * .8, l, .34, .62, 0, s * -(X90 - a), s * .08, col]); }
      for (let k = 0; k < 9; k++) I.push([new THREE.SphereGeometry(.17, 8, 6), s * (1.9 + k * 1.12), 1.72 + k * .062 - Math.sin((k % 3) / 2 * Math.PI) * .16, -.75 + k * .05, 1, 1, 1, 0, 0, 0, [0xffd76a, 0xff7fb0, 0x7fe0f0, 0xffa24a][k % 4]]);
      // two fat engines a side, eyes, windows
      for (const [x, c] of [[4.6, TEAL], [8.6, GOLD]]) { const y = 1.35 + x * .055; L.push([new THREE.CapsuleGeometry(.82, 2, 8, 16), s * x, y, 2.1, 1, 1, 1, X90, 0, 0, c], [new THREE.TorusGeometry(.74, .17, 8, 20), s * x, y, 3.45, 1, 1, 1, 0, 0, 0, CREAM], [new THREE.SphereGeometry(.42, 12, 8), s * x, y, .15, 1, 1, .8, 0, 0, 0, RED]); }
      L.push([new THREE.SphereGeometry(.8, 18, 14), s * 1.32, 1.1, 7.7, .85, 1.05, .8, 0, 0, 0, 0xffffff], [new THREE.SphereGeometry(.44, 14, 12), s * 1.6, 1.12, 8.2, .8, 1.1, .7, 0, 0, 0, 0x2a1a32], [new THREE.SphereGeometry(.15, 8, 6), s * 1.68, 1.36, 8.5, 1, 1, 1, 0, 0, 0, 0xffffff]);
      for (let k = 0; k < 4; k++) L.push([new THREE.CylinderGeometry(.52, .52, .16, 18), s * 2.27, .45, -.6 + k * 1.5, 1, 1, 1, 0, 0, X90, GOLD], [new THREE.CylinderGeometry(.37, .37, .2, 16), s * 2.29, .45, -.6 + k * 1.5, 1, 1, 1, 0, 0, X90, GLASS]);
    }
    // windscreen, beak, and three feathers on the head
    L.push([new THREE.SphereGeometry(1.35, 20, 12), 0, 1.75, 5.6, 1, .72, 1.1, 0, 0, 0, GLASS], [new THREE.SphereGeometry(1, 18, 12), 0, -.1, 10.2, .85, .52, 1.25, .22, 0, 0, GOLD], [new THREE.SphereGeometry(1, 16, 10), 0, -.62, 9.8, .6, .34, .95, .12, 0, 0, ORANGE]);
    for (const [a, l, c] of [[-.5, 1, RED], [0, 1.3, ORANGE], [.5, 1, GOLD]]) L.push([new THREE.SphereGeometry(1, 12, 9), Math.sin(a) * l, 2.3 + Math.cos(a) * l * .8, 3.6, .36, l, .3, -.5, 0, -a, c]);
    geoB = { out: merge(L), lit: merge(I) };
  }
  const shell = new THREE.Mesh(geoB.out, paint(glow)), lit = new THREE.Mesh(geoB.lit, LAMP); shell.castShadow = shell.receiveShadow = true; g.add(shell, lit);
  const nav = [[-12.9, 2.75, .9, 0xff4a4a], [12.9, 2.75, .9, 0x6aff8a], [0, 8.05, -13, 0xffe0a0]].map(([x, y, z, c]) => { const m = neon(c, 1.4).clone(), o = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 8), m); o.position.set(x, y, z); g.add(o); return m; });
  const props = [], bl = []; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; bl.push([new THREE.CapsuleGeometry(.22, .95, 4, 8), -Math.sin(a) * .85, Math.cos(a) * .85, 0, 1, 1, .4, 0, 0, a, CREAM], [new THREE.SphereGeometry(.25, 10, 8), -Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0, 1, 1, .4, 0, 0, 0, RED]); }
  bl.push([new THREE.SphereGeometry(.4, 14, 10), 0, 0, .05, 1, 1, 1.2, 0, 0, 0, PINK]); const bg = merge(bl);
  for (const x of [-8.6, -4.6, 4.6, 8.6]) { const p = new THREE.Group(); p.position.set(x, 1.35 + Math.abs(x) * .055, 3.85); p.add(new THREE.Mesh(bg, paint(glow))); g.add(p); props.push(p); }
  const door = new THREE.Object3D(); door.name = 'jumpDoor'; door.position.set(0, -1.25 - Math.sin(.33) * 3.6 + .2, -8 - Math.cos(.33) * 3.6); g.add(door);
  return { g, door, props, update(dt, t, { night }) { for (const p of props) p.rotation.z += dt * 28; LAMP.userData.night(night); nav.forEach((m, i) => { m.emissiveIntensity = 1.1 + night * .8 + (i === 2 ? wave(t, .8) : 0); }); } };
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
  for (let i = 0; i <= 16; i++) for (const s of [-1, 1]) { const al = 466 + i * 11.75, p = at(al, s * 11.9), c = i % 3; feet.push([new THREE.CylinderGeometry(.24, .4, .4, 10), p.x, .2, p.z, 1, 1, 1, 0, 0, 0, CREAM]); bulbs[c].push([new THREE.SphereGeometry(.34, 12, 9), p.x, .62, p.z]); if (i % 2 === 0) LF.add(p.x, p.z, cols[c], 9, 1.15); }
  bulbs.forEach((b, i) => { const o = new THREE.Mesh(merge(b), neon(cols[i], 1)); g.add(o); });
  // the tower: a fat striped stem round the windsock's pole, a glass cabin, a mushroom cap the pole comes out of
  const T = a.sock, L = feet, add = (geo, y, c, sx = 1, sy = 1) => L.push([geo, T.x, y, T.z, sx, sy, sx, 0, 0, 0, c]);
  add(turn([[1.0, 0], [.62, .35], [.46, .9], [.42, 5.2], [.62, 6]], 16), 0, CREAM); for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.5, .13, 7, 18).rotateX(Math.PI / 2), 1.1 + i * 1.15, i % 2 ? TEAL : RED);
  add(turn([[.5, 0], [1.5, .5], [1.85, .9], [1.85, 1.15], [1.55, 1.2]], 18), 5.8, RED); const cab = [[turn([[1.5, 0], [1.62, .65], [1.6, 1.3]], 18), T.x, 7, T.z, 1, 1, 1, 0, 0, 0, GLASS]]; for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; L.push([new THREE.CylinderGeometry(.08, .08, 1.35, 6), T.x + Math.cos(q) * 1.64, 7.62, T.z + Math.sin(q) * 1.64, 1, 1, 1, 0, 0, 0, GOLD]); }
  add(turn([[1.7, 0], [2.35, .1], [2.2, .75], [1.5, 1.45], [.55, 1.85], [0, 1.95]], 20), 8.25, TEAL); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + .3; L.push([new THREE.SphereGeometry(.3, 9, 7), T.x + Math.cos(q) * 1.85, 9.15, T.z + Math.sin(q) * 1.85, 1, .7, 1, 0, 0, 0, CREAM]); }
  add(new THREE.CylinderGeometry(.09, .09, 1.6, 8), 10.9, GOLD);
  L.push([new THREE.TorusGeometry(.62, .1, 7, 16), T.x, 11.4, T.z + .1, 1, 1, 1, 0, 0, 0, GOLD]); for (let i = 0; i < 5; i++) L.push([new THREE.CylinderGeometry(.6 - i * .075, .53 - i * .075, .62, 14, 1, true), T.x, 11.4 - i * i * .035, T.z + .45 + i * .6, 1, 1, 1, Math.PI / 2 + i * .05, 0, 0, i % 2 ? CREAM : RED]);
  // the hangar: a striped barrel roof with scalloped ends that stands on the shade's posts
  const H = a.hangar, c = Math.cos(a.heading), s = Math.sin(a.heading), hx = (lx, lz) => [H.x + lx * c + lz * s, H.z - lx * s + lz * c];
  for (let i = 0; i < 8; i++) { const [x, z] = hx(0, -4.8 + i * 1.37); L.push([new THREE.CylinderGeometry(7.6, 7.6, 1.37, 22, 1, true, Math.PI * .5, Math.PI).rotateX(Math.PI / 2).rotateZ(0), x, 2.75, z, 1, .52, 1, 0, a.heading, 0, i % 2 ? CREAM : RED]); }
  for (const e of [-1, 1]) for (let i = 0; i < 13; i++) { const q = (i + .5) / 13 * Math.PI, [x, z] = hx(Math.cos(q) * 7.6, e * 5.5); L.push([new THREE.SphereGeometry(.62, 10, 8), x, 2.75 + Math.sin(q) * 3.95, z, 1, 1, .6, 0, a.heading, 0, i % 2 ? GOLD : TEAL]); }
  const M2 = painted(0, .5, { side: THREE.DoubleSide }); M2.userData.glow = .5; glow.add(M2); const o = new THREE.Mesh(merge(L), M2); o.castShadow = o.receiveShadow = true; g.add(o);
  const w = at(478, 4); const M3 = painted(0, 1.1); M3.userData.glow = 1.1; glow.add(M3); g.add(new THREE.Mesh(merge(cab), M3));   // somebody is up in the tower
  // the lit apron: round the tower, under the hangar and its two mouths, both sides of the plane, at the sign
  LF.add(T.x, T.z, 0x5fe0ff, 12, 1.25); LF.add(H.x, H.z, 0xffb060, 16, 1.5); for (const e of [-1, 1]) { const [x, z] = hx(0, e * 9); LF.add(x, z, 0xffb060, 12, 1.1); } LF.add(w.x, w.z, 0xffd8a0, 18, 1.35); for (const [al, sd, c] of [[472, -8, 0xffc890], [488, -8, 0xff9ac8], [486, 14, 0xffc890], [464, -8, 0x5fe0ff], [470, 8, 0xffd8a0]]) { const p = at(al, sd); LF.add(p.x, p.z, c, 13, 1.1); }
  const lamp = []; for (let i = 0; i < 3; i++) { const [x, z] = hx(0, -3.2 + i * 3.2); lamp.push([new THREE.SphereGeometry(.34, 12, 9), x, 5.6, z]); } g.add(new THREE.Mesh(merge(lamp), neon(0xffc070, 1.2)));
  scene.add(g); return g;
}

// low clouds between the plane and the city: the same soft puffs as the high ones, small, with the middle of the city left open.
// Only drawn from the air. update(height of the eye)
export function deck(scene, clouds) {
  const r = rng(77), N = 390, src = clouds.geometry, geo = new THREE.InstancedBufferGeometry(); geo.index = src.index; geo.setAttribute('position', src.attributes.position); geo.setAttribute('uv', src.attributes.uv);
  const off = new Float32Array(N * 3), sc = new Float32Array(N), rot = new Float32Array(N), sh = new Float32Array(N); let i = 0;
  while (i < N) { const mid = i >= 300, a = r() * TAU, d = mid ? 50 + r() * 260 : 250 + Math.sqrt(r()) * 1250, cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = mid ? 150 + r() * 80 : 172 + r() * 46, k = mid ? 3 + r() * 3 | 0 : 4 + r() * 5 | 0; for (let j = 0; j < k && i < N; j++, i++) { off[i * 3] = cx + (r() - .5) * 95; off[i * 3 + 1] = cy + (r() - .5) * 14; off[i * 3 + 2] = cz + (r() - .5) * 95; sc[i] = 34 + r() * 44; rot[i] = r() * TAU; sh[i] = .85 + r() * .15; } }
  for (const [k, a, n] of [['aOff', off, 3], ['aScale', sc, 1], ['aRot', rot, 1], ['aShade', sh, 1]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, n)); geo.instanceCount = N;
  const m = clouds.material.clone(); for (const k in clouds.material.uniforms) m.uniforms[k] = clouds.material.uniforms[k]; m.uniforms.uOpacity = { value: 0 };
  m.vertexShader = m.vertexShader.replace('smoothstep(25.,180.,d)', 'smoothstep(14.,95.,d)').replace('smoothstep(3800.,5600.,d)', 'smoothstep(1500.,2600.,d)');
  const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 3; o.visible = false; scene.add(o);
  return y => { const k = Math.min(1, Math.max(0, (y - 95) / 70)); o.visible = k > .01; if (o.visible) m.uniforms.uOpacity.value = clouds.material.uniforms.uOpacity.value * k * .85; };
}
