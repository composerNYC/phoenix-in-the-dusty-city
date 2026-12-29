// Phoenix in the Dusty City — Fort Confetti (REVIEW items 57–62, 65): home of the Glitter Wing.
// A military base in the 7:12 fence corner where everything fires paint, glitter, confetti and bubbles, nobody gets hurt and
// every target is plywood. Jets, bombers, helicopters and tanks (fortvehicles.js), the Splat Range and its Big Canvas,
// General Glitter, four badges and Wing Commander Phoenix, the three-jet flyby, the Homeward Cannon and the Blue Loos.
// game.js calls initFort(ctx) before the obstacle grid, initVehicles() after the far-LOD/fuse passes, update(dt) every
// frame, key/interact/prompt, engine() for the engine hum, places() for the map and phoneCard()/phoneAct() for the phone.
// Progress lives in state.story.fort, so the save format does not change. Math.random only, never the seeded rnd().
// Local frame: F0 = clockPos(7.2, 1500), +Z looks at the Man; local(lx, lz) turns a spot on the base into the world.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as VFX from './gfx/vfx.js?v=6';
import { SAFE, OLD } from './gfx/look.js?v=6';
import * as LF from './gfx/lightfield.js?v=5';
import { bump } from './gfx/bumps.js?v=2';
import { rng as dice, turn, slabs, puff } from './gfx/placekit.js?v=3';
import * as FV from './fortvehicles.js?v=9';
const { Kit, G, slab, fin, mats, textTex, camoTex, triplanar } = FV;

const TAU = Math.PI * 2, PI = Math.PI;
const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const CONF = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0x9b6bff, 0xffffff, 0xff8a3a];
let X = null;

// ================= the local frame =================
const F0 = (() => { const t = 7.2 / 12 * TAU; return new THREE.Vector3(Math.sin(t) * 1500, 0, -Math.cos(t) * 1500); })();
export const ROT = Math.atan2(-F0.x, -F0.z);
const RC = Math.cos(ROT), RS = Math.sin(ROT);
export function local(lx, lz, y) { return new THREE.Vector3(F0.x + lx * RC + lz * RS, y || 0, F0.z - lx * RS + lz * RC); }
const _tl = { x: 0, z: 0 };
export function toLocal(x, z, out) { const o = out || _tl, dx = x - F0.x, dz = z - F0.z; o.x = dx * RC - dz * RS; o.z = dx * RS + dz * RC; return o; }
const runway = (lx, lz) => Math.abs(lx) < 300 && Math.abs(lz + 10) < 18;
const S = () => { const st = X.state.story; const f = st.fort || (st.fort = {}); f.badges = f.badges || {}; f.best = f.best || {}; f.murals = f.murals || [0, 0, 0, 0, 0]; return f; };

// ================= a sign atlas: every painted word on the base in one texture =================
const AT = { c: null, g: null, W: 1024, H: 1024, x: 0, y: 0, row: 0, tex: null };
function region(w, h, draw) {
  if (AT.x + w > AT.W) { AT.x = 0; AT.y += AT.row; AT.row = 0; }
  const x = AT.x, y = AT.y; AT.x += w; AT.row = Math.max(AT.row, h);
  const g = AT.g; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
  return [x / AT.W, 1 - (y + h) / AT.H, (x + w) / AT.W, 1 - y / AT.H];
}
function words(g, w, h, lines, o) {
  o = o || {}; g.fillStyle = o.bg || '#16062e'; g.fillRect(0, 0, w, h);
  if (o.camo) { const p = g.createPattern(camoTex().image, 'repeat'); g.fillStyle = p; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(22,6,46,.72)'; g.fillRect(h * .08, h * .08, w - h * .16, h - h * .16); }
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = h * .06; g.strokeRect(h * .05, h * .05, w - h * .1, h - h * .1); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    let size = (o.size || .5) * h * (i ? .6 : 1) / Math.max(1, lines.length * .8); g.font = `900 ${size}px Rubik, system-ui, sans-serif`;
    const tw = g.measureText(ln).width, mw = w * .86; if (tw > mw) { size *= mw / tw; g.font = `900 ${size}px Rubik, system-ui, sans-serif`; }
    const y = lines.length === 1 ? h / 2 : h * (.36 + i * .36);
    g.lineJoin = 'round'; g.lineWidth = size * .16; g.strokeStyle = '#000'; g.strokeText(ln, w / 2, y);
    g.fillStyle = (o.fg && o.fg[i]) || '#ffd23f'; g.fillText(ln, w / 2, y);
  });
}

// ================= the base =================
const DYN = {};   // things that move: radar, beacon, flag, Hangar 51 door …
const obs = (lx, lz, r) => { const p = local(lx, lz); const o = { x: p.x, z: p.z, r }; X.obstacles.push(o); return o; };
function obsLine(x0, z0, x1, z1, step, r) { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); const out = []; for (let i = 0; i <= n; i++) out.push(obs(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, r)); return out; }

// pastel slabs with soft joints, tyre dust and a few splashes of paint: 24 m a tile, tinted by the colour of each piece of ground
function panels() {
  const t = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), r = dice(91), W = 1024; x.fillStyle = '#f6f2f4'; x.fillRect(0, 0, W, W);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = 232 + r() * 23 | 0; x.fillStyle = `rgb(${v},${v - 4},${v - 2})`; x.fillRect(i * 256, j * 256, 256, 256); }
    x.strokeStyle = 'rgba(120,90,130,.42)'; x.lineWidth = 5; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 256, 0); x.lineTo(i * 256, W); x.moveTo(0, i * 256); x.lineTo(W, i * 256); x.stroke(); }
    const spot = (a, b, s, c) => { for (const o of [-W, 0, W]) for (const q of [-W, 0, W]) { const g = x.createRadialGradient(a + o, b + q, 0, a + o, b + q, s); g.addColorStop(0, `rgba(${c})`); g.addColorStop(1, `rgba(${c.replace(/[\d.]+$/, '0')})`); x.fillStyle = g; x.fillRect(a + o - s, b + q - s, s * 2, s * 2); } };
    for (let i = 0; i < 40; i++) spot(r() * W, r() * W, 40 + r() * 120, r() < .5 ? '255,226,186,.4' : '150,110,160,.16');
    for (let i = 0; i < 9; i++) { const a = 90 + r() * (W - 180), b = 90 + r() * (W - 180), s = 14 + r() * 26; x.fillStyle = ['#ff8fbe', '#7fe0d6', '#ffe08a', '#bda0f6'][i % 4]; x.beginPath(); for (let j = 0; j <= 30; j++) { const q = j / 30 * TAU, rr = s * (.8 + .28 * Math.sin(q * 5 + i)); x.lineTo(a + Math.cos(q) * rr, b + Math.sin(q) * rr); } x.fill(); for (let j = 0; j < 6; j++) { const q = r() * TAU, d = s * (1.3 + r() * .7); x.beginPath(); x.arc(a + Math.cos(q) * d, b + Math.sin(q) * d, 2 + r() * 5, 0, TAU); x.fill(); } }
    return c; })()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// the toy box: everything here only decorates posts, roofs and paint that were there before
function dressFort(k, { flat, FZ }) {
  const ORB = new THREE.SphereGeometry(1, 9, 6), C = [0xff5f9e, 0x35d0bd, 0xffd23f, 0x9a6cf4], cream = 0xfff1dc, add = (b, g, o) => k.add(b, g, o), T = (r, t, s = 20) => new THREE.TorusGeometry(r, t, 7, s);
  // the runway: candy kerbs, a string of round lights with pools under them, big suns at both ends
  for (let x = -300; x < 300; x += 12) for (const z of [-25.4, 5.4]) flat('paint', x, x + 12, z - .55, z + .55, ((x + 300) / 12) % 2 ? 0xff5f9e : cream, .07);
  for (let x = -300, i = 0; x <= 300; x += 30, i++) for (const z of [-25.6, 5.6]) { add('glow', ORB, { x, y: .75, z, sx: .42, sy: .42, sz: .42, col: [0xffd890, 0xff8ac4, 0x7ae8ff][i % 3], k: 1.3 }); add('plain', G.cyl, { x, y: .2, z, sx: .3, sy: .5, sz: .3, col: cream }); const p = local(x, z); LF.add(p.x, p.z, [0xffc870, 0xff70b4, 0x60d8ff][i % 3], 13, 1); }
  for (const s of [-1, 1]) { const cx = s * 240; add('paint', new THREE.RingGeometry(5.6, 8, 36), { x: cx, y: .07, z: -10, rx: -PI / 2, col: 0xffd23f }); add('paint', new THREE.CircleGeometry(5.6, 36), { x: cx, y: .07, z: -10, rx: -PI / 2, col: 0xff7a4a }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add('paint', new THREE.CircleGeometry(1.7, 3), { x: cx + Math.cos(a) * 10.4, y: .07, z: -10 - Math.sin(a) * 10.4, rx: -PI / 2, rz: a, col: 0xffd23f }); } }
  // masts: striped socks and a round lamp, with a wide pool of light
  for (const [x, z] of [[-130, 46], [-50, 46], [50, 46], [130, 46], [-250, 46], [250, 46], [-110, -38], [0, -38], [110, -38], [-75, -105], [75, -105]]) {
    for (let i = 0; i < 5; i++) add('plain', G.cyl, { x, y: .5 + i * .8, z, sx: .26, sy: .8, sz: .26, col: i % 2 ? cream : C[0] }); add('plain', turn([[1.3, 0], [1.2, .35], [.7, .9], [0, 1.1]], 16), { x, y: 10, z, col: C[1] }); add('glow', ORB, { x, y: 9.9, z, sx: .75, sy: .6, sz: .75, col: 0xffe0a8, k: 1.5 }); const p = local(x, z); LF.add(p.x, p.z, 0xffd090, 17, 1.15);
  }
  // the gate: a drum hat with a gold band and a feather of paint on each pillar, a row of scallops over the arch
  for (const s of [-1, 1]) { const x = s * 14; add('plain', turn([[2.2, 0], [2.45, .1], [2.45, .6], [1.9, .7], [1.8, 3.4], [2.1, 3.9], [0, 4.1]], 18), { x, y: 13, z: FZ, col: s < 0 ? C[0] : C[1] }); for (const y of [13.9, 16.4]) add('plain', T(1.92, .2), { x, y, z: FZ, rx: PI / 2, col: C[2] }); add('glow', turn([[0, 0], [.75, .5], [.95, 1.3], [.5, 2.4], [0, 3.1]], 12), { x, y: 17, z: FZ, col: s < 0 ? 0xffd23f : 0xff70b4, k: .95 }); const p = local(x, FZ + 3); LF.add(p.x, p.z, s < 0 ? 0xff70b4 : 0x60e0d0, 12, 1.1); }
  for (let i = 0; i < 15; i++) add('plain', G.cyl, { x: -14 + i * 2, y: 10.2, z: FZ, rx: PI / 2, sx: 1, sy: 2.5, sz: .85, col: C[i % 4] });
  // barracks: a coloured rim, a round window over the door, two chimneys like candy sticks
  [-180, -150, -120, -90].forEach((x, i) => { for (const z of [90.8, 109.2]) { add('plain', new THREE.TorusGeometry(5.05, .38, 7, 26, PI), { x, z, col: C[i] }); } add('plain', T(.75, .16), { x, y: 3.7, z: 90.75, col: C[(i + 2) % 4] }); add('glow', G.disc, { x, y: 3.7, z: 90.7, ry: PI, sx: .7, sy: .7, col: 0xffc870, k: 1 }); for (let j = 0; j < 4; j++) add('plain', G.cyl, { x: x + 2, y: 4.5 + j * .55, z: 103, sx: .42, sy: .55, sz: .42, col: j % 2 ? cream : C[0] }); const p = local(x, 87); LF.add(p.x, p.z, 0xffb860, 9, .9); });
  // the tower: candy rings, a round hat brim, balls along the roof's edge (the flat roof stays free to stand on)
  for (let i = 0; i < 5; i++) add('plain', G.box, { x: 250, y: 2.2 + i * 4, z: 96, sx: 5.3, sy: .9, sz: 5.3, col: C[i % 4] }); add('plain', T(5.2, .42, 28), { x: 250, y: 24.1, z: 96, rx: PI / 2, col: C[0] }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; add(i % 2 ? 'glow' : 'plain', ORB, { x: 250 + Math.cos(a) * 5.35, y: 24.1, z: 96 + Math.sin(a) * 5.35, sx: .5, sy: .5, sz: .5, col: C[i % 4], k: 1 }); }
  add('glow', new THREE.CylinderGeometry(4.35, 3.9, 2.2, 16, 1, true), { x: 250, y: 22.2, z: 96, col: 0xffc070, k: .55 }); { const p = local(250, 96); LF.add(p.x, p.z, 0x60d8ff, 16, 1.1); }
  // hangars: a fat coloured hoop, bulbs round the mouth, warm light inside
  [-225, -165, 165, 225].forEach((x, i) => { add('plain', new THREE.TorusGeometry(22, .9, 8, 40, PI), { x, y: 0, z: 41.6, sy: 15 / 22, col: C[i] }); for (let j = 0; j <= 16; j++) { const a = j / 16 * PI; add('glow', ORB, { x: x + Math.cos(a) * 22, y: Math.sin(a) * 15, z: 40.6, sx: .42, sy: .42, sz: .42, col: 0xffe0a0, k: 1.2 }); } add('glow', new THREE.CircleGeometry(12, 28, 0, PI), { x, y: .1, z: 74.6, ry: PI, sy: .62, col: 0xffb050, k: .32 }); for (const z of [50, 64]) { const p = local(x, z); LF.add(p.x, p.z, 0xffb060, 16, 1.1); } });
  // the canteen's cupcake: a frilly paper cup and swirls of icing
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; add('plain', G.cyl8, { x: -40 + Math.cos(a) * 1.75, y: 5.8, z: 100 + Math.sin(a) * 1.75, sx: .24, sy: 2.4, sz: .24, col: i % 2 ? cream : C[0] }); } for (const [r, y, q, c] of [[2.05, 7.2, .6, 0xffe0ee], [1.5, 8.05, .5, 0xffb8d6], [.9, 8.75, .42, 0xffe0ee]]) add('plain', T(r, q), { x: -40, y, z: 100, rx: PI / 2, col: c }); { const p = local(-34, 100); LF.add(p.x, p.z, 0xff80b8, 10, 1.1); }
  // helipads and the tank yard get their own colours of light
  for (const [i, x] of [-75, -25, 25, 75].entries()) { const p = local(x, -62); LF.add(p.x, p.z, [0x60d8ff, 0xff70b4][i % 2], 14, .85); } for (const x of [-150, -105]) { const p = local(x, -100); LF.add(p.x, p.z, 0xffb060, 13, .9); }
  for (const x of [-160, -95, -127.5]) for (const z of [-107, -93]) for (let i = 0; i < 6; i++) add('plain', G.cyl, { x, y: .4 + i * .8, z, sx: .32, sy: .8, sz: .32, col: i % 2 ? cream : C[1] });
  // the ground between the buildings, seen from the wings: painted paths, three pinwheels, splashes of confetti, and lollipop trees
  const r = dice(4711), PAST = [0xffa3c4, 0x86e0d2, 0xffdc82, 0xbfa0f4, 0xffb48a, 0x8fc8ff], WHEEL = [0xff5f9e, 0xffd23f, 0x35d0bd, 0xfff1dc, 0x9a6cf4, 0xff7a4a];
  for (const [x0, x1, z] of [[-196, -34, 84], [34, 262, 84]]) { flat('ground', x0, x1, z - 2.2, z + 2.2, 0xffc6b8, .026); for (let x = x0 + 4; x < x1 - 2; x += 8) flat('paint', x - 1.6, x + 1.6, z - .22, z + .22, cream, .05); }
  const wheels = [[112, 101, 13], [-222, 102, 13], [196, 102, 12]]; for (const [cx, cz, R] of wheels) {
    for (let i = 0; i < 12; i++) { const at = (t, k) => { const a = (i + t) / 12 * TAU + k * .55; return [Math.cos(a) * R * k, 0, Math.sin(a) * R * k]; }, v = []; for (let j = 0; j < 4; j++) { const A = at(0, j / 4), B = at(1, j / 4), D = at(1, (j + 1) / 4), E = at(0, (j + 1) / 4); v.push(...A, ...D, ...E); if (j) v.push(...A, ...B, ...D); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); add('paint', g, { x: cx, y: .05, z: cz, col: WHEEL[i % 6] }); }
    add('paint', new THREE.RingGeometry(R + .5, R + 1.5, 40), { x: cx, y: .05, z: cz, rx: -PI / 2, col: cream }); }
  const clear = (x, z, m) => Math.abs(x) > 7 + m && !(Math.abs(x) < 36 + m && z > 84 - m && z < 116 + m) && !(x > -200 && x < -30 + m && z > 86 - m && z < 114 + m) && Math.abs(z - 84) > 2.6 + m && Math.abs(z - 120) > 1.5 + m && !([-225, -165, 165, 225].some(h => Math.abs(x - h) < 24 + m) && z < 78 + m) && !(Math.abs(x - 250) < 7 + m && Math.abs(z - 96) < 7 + m) && !wheels.some(w => Math.hypot(x - w[0], z - w[1]) < w[2] + 1.6 + m) && !(Math.abs(x) > 8 && Math.abs(x) < 24 && z > 112 && z < 126);
  for (let i = 0; i < 330; i++) { const x = -330 + r() * 660, z = 49 + r() * 128, s = .5 + r() * r() * 4.2, ph = r() * 6, sq = r() < .3; if (!clear(x, z, s)) continue;   // confetti: discs, strips and splashes
    const g = sq ? new THREE.PlaneGeometry(s * 1.7, s * .8) : new THREE.CircleGeometry(s, s > 2 ? 22 : 12); if (!sq && s > 2) { const p = g.attributes.position; for (let j = 1; j < p.count; j++) { const a = Math.atan2(p.getY(j), p.getX(j)), k = .8 + .2 * Math.sin(a * 5 + ph); p.setXY(j, p.getX(j) * k, p.getY(j) * k); } } add('paint', g, { x, y: .035, z, rx: -PI / 2, rz: ph, col: PAST[i % 6] }); }
  const tree = (x, z, i) => { const h = 2.6 + r() * .9, s = 1.25 + r() * .5; for (let j = 0; j < 4; j++) add('plain', G.cyl8, { x, y: h * (j + .5) / 4, z, sx: .19, sy: h / 4, sz: .19, col: j % 2 ? cream : C[i % 4] }); add('plain', puff(1, 1, i % 3 + 2, .1), { x, y: h + s * .7, z, sx: s, sy: s * .92, sz: s, ry: r() * 6, col: PAST[i % 6] }); add('plain', T(.92, .12, 14), { x, y: h + s * .7, z, sx: s, sy: s, sz: s, rx: PI / 2 + .35, ry: r() * 6, col: cream }); const p = local(x, z); bump(p.x, p.z, .45); };
  let n = 0; for (let z = 132; z <= 174; z += 14) for (const s of [-1, 1]) tree(s * 10, z, n++); for (const x of [46, 66, 86, 140, 164, 228]) tree(x, 78.5 - (x > 140 ? -10.5 : 0), n++); for (const x of [-204, -72, -56]) tree(x, 78.5, n++);
}

function buildBase() {
  AT.c = document.createElement('canvas'); AT.c.width = AT.W; AT.c.height = AT.H; AT.g = AT.c.getContext('2d');
  const k = new Kit();
  const flat = (bucket, x0, x1, z0, z1, col, y) => k.add(bucket, G.plane, { x: (x0 + x1) / 2, y: y || .03, z: (z0 + z1) / 2, rx: -PI / 2, sx: x1 - x0, sy: z1 - z0, col });
  const box = (b, x, y, z, sx, sy, sz, col, o) => k.add(b, G.box, Object.assign({ x, y, z, sx, sy, sz, col }, o || {}));
  const cyl = (b, x, y, z, r, h, col, o) => k.add(b, G.cyl, Object.assign({ x, y, z, sx: r, sy: h, sz: r, col }, o || {}));
  const CONC = OLD ? 0x9d978b : 0xe6c6ae, ASPH = OLD ? 0x35353d : 0x745c8c, WHITE = 0xf2efe6, YEL = 0xffd23f, METAL = OLD ? 0x8f959e : 0xc9c2e0, DARK = OLD ? 0x2b2d36 : 0x4a3560;

  // ---- ground: runway, aprons, the road in, the parade square, the tank yard
  flat('ground', -308, 308, -26, 6, ASPH, .03);
  flat('ground', -250, 250, 6, 45, CONC, .028);
  for (const x of [-225, -165, 165, 225]) flat('ground', x - 23, x + 23, 41, 76, CONC, .032);
  flat('ground', -228, 214, -84, -40, CONC, .028);
  flat('ground', -40, 40, -40, -26, CONC, .028);
  flat('ground', -5, 5, 45, 176, CONC, .03);
  flat('ground', -34, 34, 86, 114, OLD ? 0xb7b0a0 : 0xffd9a0, .036);
  flat('ground', -168, -88, -116, -84, 0x8a6a48, .026);
  flat('ground', 132, 168, -110, -80, CONC, .03);
  // runway paint: centreline, edge lines, piano keys at both ends
  for (let x = -280; x <= 280; x += 30) flat('paint', x - 7, x + 7, -10.5, -9.5, WHITE, .05);
  for (const z of [-24.6, 4.6]) flat('paint', -305, 305, z - .4, z + .4, WHITE, .05);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -23.5 + i * 3.2, x0 = s > 0 ? 278 : -300; flat('paint', x0, x0 + 22, a, a + 1.8, WHITE, .05); flat('paint', x0, x0 + 22, -21.8 - a, -20 - a, WHITE, .05); }
  // taxi lines and the flight-line stands
  flat('paint', -.4, .4, -40, 45, YEL, .05);
  for (let i = 0; i < 6; i++) { const x = -100 + i * 40; flat('paint', x - .3, x + .3, 16, 42, YEL, .05); flat('paint', x - 6, x + 6, 41.4, 42, YEL, .05); }
  for (const [cx, cz] of [[-200, -62], [185, -62]]) { flat('paint', cx - 20, cx + 20, cz - 17.3, cz - 16.7, YEL, .05); flat('paint', cx - 20, cx + 20, cz + 16.7, cz + 17.3, YEL, .05); flat('paint', cx - 20.3, cx - 19.7, cz - 17, cz + 17, YEL, .05); flat('paint', cx + 19.7, cx + 20.3, cz - 17, cz + 17, YEL, .05); }
  flat('paint', -70, 70, -110.6, -109.4, YEL, .05);   // the firing line
  for (let x = -66; x <= 66; x += 12) flat('paint', x - 2, x + 2, -109.2, -108.6, 0xff4fa8, .05);

  if (!OLD) dressFort(k, { flat, box, cyl, FZ: 120 });
  // ---- runway edge lights + threshold lights (glow)
  if (OLD) for (let x = -300; x <= 300; x += 30) for (const z of [-25.6, 5.6]) box('glow', x, .3, z, .5, .5, .5, 0xfff2c0, { k: 1.4 });
  for (const s of [-1, 1]) for (let z = -24; z <= 4; z += 4) box('glow', s * 306, .3, z, .5, .5, .5, s < 0 ? 0x2aff6a : 0xff2a3a, { k: 1.4 });
  for (let z = -36; z >= -82; z -= 8) box('glow', -2, .25, z, .35, .35, .35, 0x46f1ff, { k: 1.2 });
  // floodlight masts along the flight line, the helipads and the range (glowing heads, no real lights)
  for (const [x, z] of [[-130, 46], [-50, 46], [50, 46], [130, 46], [-250, 46], [250, 46], [-110, -38], [0, -38], [110, -38], [-75, -105], [75, -105]]) {
    k.add('metal', G.cyl8, { x, y: 5, z, sx: .14, sy: 10, sz: .14, col: METAL }); box('plain', x, 10.1, z, 1.6, .5, .5, DARK); box('glow', x, 9.9, z + (z > 0 ? -.27 : .27), 1.4, .3, .05, 0xfff2c0, { k: 1.6 }); obs(x, z, .4);
  }
  for (const s of [-1, 1]) { box('glow', 0, .08, s > 0 ? 45.2 : 6.2, 500, .08, .18, s > 0 ? 0xff4fa8 : 0x46f1ff, { k: .9 }); }

  // ---- the front fence: chain link on posts, bunting on top, a 24 m gap for the gate
  const FZ = 120, HALF = 516;
  for (const [x0, x1] of [[-HALF, -12], [12, HALF]]) {
    const len = x1 - x0, mx = (x0 + x1) / 2;
    k.add('link', G.plane, { x: mx, y: 1.75, z: FZ, sx: len, sy: 3.3, uv: [0, 0, len / 1.6, 3.3 / 1.6] });
    cyl('metal', mx, 3.4, FZ, .06, len, METAL, { rz: PI / 2 });
    cyl('metal', mx, .2, FZ, .05, len, METAL, { rz: PI / 2 });
    for (let x = x0; x <= x1 + .01; x += 3) k.add('metal', G.cyl8, { x, y: 1.75, z: FZ, sx: .07, sy: 3.5, sz: .07, col: METAL });
    for (let x = x0 + 1.5, i = 0; x < x1; x += 4, i++) k.add('plain', new THREE.ConeGeometry(.55, 1.1, 3), { x, y: 3.0, z: FZ + .05, rx: PI, ry: PI / 2, sz: .08, col: CONF[i % 6] });
    obsLine(x0, FZ, x1, FZ, 3, 1.6);
  }
  // ---- the gate: two camo pillars, an arch with the sign, a striped boom (up) and a guard hut
  for (const s of [-1, 1]) { box('camo', s * 14, 5.2, FZ, 3, 10.4, 3); obs(s * 14, FZ, 2.4); }
  box('camo', 0, 11.6, FZ, 31, 2.8, 2.2);
  const gate = region(1024, 128, (g, w, h) => words(g, w, h, ['FORT CONFETTI · WE COME IN PAINT'], { fg: ['#ffd23f'], border: '#ff4fa8', size: .62 }));
  for (const s of [1, -1]) k.add('sign', G.plane, { x: 0, y: 11.6, z: FZ + s * 1.12, ry: s > 0 ? 0 : PI, sx: 28, sy: 3.5, uv: gate });
  for (let i = 0; i < 6; i++) box('plain', 11.4, 1.3 + i * 1.6, FZ + 3.2, .35, 1.6, .35, i % 2 ? 0xd7263d : WHITE);   // the boom, raised
  box('plain', 9.5, 1.2, FZ + 5, 3.4, 2.4, 3.4, 0xe9e2d2); box('camo', 9.5, 2.6, FZ + 5, 4, .3, 4); obs(9.5, FZ + 5, 2.4);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box('plain', s * (16.5 + i * 1.6), 1.4, FZ + 2.6, .6, 2.8 - i * .5, .6, [0xff4fa8, 0x46f1ff, 0xffd23f][i]);   // paint-pot planters

  // ---- parade square: flagpole (the flag waves, see DYN), plinth, chalk star
  cyl('metal', 0, 7, 100, .16, 14, METAL); cyl('plain', 0, .4, 100, 1.6, .8, 0xe9e2d2); obs(0, 100, 1.8);
  // ---- Sprinkle Canteen: a little camo hut with a giant cupcake on the roof, serving from the +X side
  box('camo', -40, 2.2, 100, 7, 4.4, 10); box('plain', -40, 4.55, 100, 8, .3, 11, 0xff4fa8);
  box('plain', -36.1, 1.1, 100, .8, 2.2, 7, 0xe9e2d2); box('plain', -35.7, 2.25, 100, 1.6, .1, 7.4, 0xffd23f);
  cyl('plain', -40, 5.8, 100, 1.8, 2.4, 0xff8ac4, { sx: 1.8 }); k.add('plain', G.hemi, { x: -40, y: 7, z: 100, sx: 2.3, sy: 2.2, sz: 2.3, col: 0xfff6fb }); k.add('plain', G.sph, { x: -40, y: 9.4, z: 100, sx: .55, sy: .55, sz: .55, col: 0xd7263d });
  for (let i = 0; i < 18; i++) { const a = R(0, TAU), r = R(.4, 2.1); box('glow', -40 + Math.cos(a) * r, 7.2 + Math.sqrt(Math.max(0, 4.8 - r * r)) * .9, 100 + Math.sin(a) * r, .35, .1, .1, CONF[i % 5], { ry: R(0, 3), k: .7 }); }
  const can = region(512, 96, (g, w, h) => words(g, w, h, ['SPRINKLE CANTEEN'], { fg: ['#ff8ac4'], border: '#46f1ff', size: .62 }));
  k.add('sign', G.plane, { x: -36.4, y: 3.6, z: 100, ry: PI / 2, sx: 7, sy: 1.3, uv: can });
  obs(-40, 96, 3.8); obs(-40, 104, 3.8);
  // ---- barracks: four quonset huts
  for (const x of [-180, -150, -120, -90]) {
    k.add('camo', new THREE.CylinderGeometry(5, 5, 18, 16, 1, true, -PI / 2, PI), { x, y: 0, z: 100, rx: -PI / 2 });
    for (const z of [91, 109]) k.add('camo', new THREE.CircleGeometry(5, 16, 0, PI), { x, y: 0, z, ry: z < 100 ? PI : 0 });
    box('plain', x, 1.2, 90.9, 1.8, 2.4, .1, DARK); box('glow', x, 2.7, 90.85, 1.2, .25, .06, 0xffd98a, { k: 1 });
    for (let z = 92; z <= 108; z += 4) obs(x, z, 5.2);
  }
  // ---- control tower: shaft, glass cab with a glowing band, flat roof at 24.5 m (radar + beacon in DYN)
  box('camo', 250, 10, 96, 5, 20, 5); obs(250, 96, 4.2);
  k.add('metal', new THREE.CylinderGeometry(4.6, 3.8, 4, 8), { x: 250, y: 22, z: 96, col: 0x24415f });
  k.add('glow', new THREE.CylinderGeometry(4.65, 4.65, .25, 8, 1, true), { x: 250, y: 20.4, z: 96, col: 0x46f1ff, k: 1.2 });
  cyl('plain', 250, 24.25, 96, 5.2, .5, 0xe9e2d2);
  box('plain', 250, 1.4, 98.6, 1.6, 2.8, .1, DARK);
  // ---- four hangars, open toward the runway, numbered
  const nums = [1, 2, 3, 4].map(n => region(128, 128, (g, w, h) => { g.fillStyle = '#16062e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = '900 104px Rubik, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#ff4fa8'; g.strokeText(String(n), 64, 70); g.fillText(String(n), 64, 70); }));
  [-225, -165, 165, 225].forEach((x, i) => {
    const sh = new THREE.CylinderGeometry(22, 22, 34, 24, 1, true, -PI / 2, PI);
    k.add('camo', sh, { x, y: 0, z: 58, rx: -PI / 2, sz: 15 / 22 });
    k.add('plain', sh, { x, y: 0, z: 58, rx: -PI / 2, sx: -.985, sz: 14.7 / 22, col: 0x3b3e48 });
    k.add('camo', new THREE.CircleGeometry(22, 24, 0, PI), { x, y: 0, z: 75, sy: 15 / 22 });
    k.add('plain', new THREE.CircleGeometry(21.6, 24, 0, PI), { x, y: 0, z: 74.8, ry: PI, sy: 14.7 / 22, col: 0x3b3e48 });
    k.add('glow', new THREE.TorusGeometry(22, .22, 4, 32, PI), { x, y: 0, z: 41.1, sy: 15 / 22, col: [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39][i], k: 1.1 });
    k.add('sign', G.plane, { x, y: 12.2, z: 40.9, ry: PI, sx: 3.6, sy: 3.6, uv: nums[i] });
    for (let z = 42; z <= 75; z += 3) { obs(x - 21.5, z, 1.6); obs(x + 21.5, z, 1.6); }
    for (let xx = x - 20; xx <= x + 20; xx += 3) obs(xx, 75, 1.6);
  });
  // ---- helipads: a painted H in a circle, little lights around the rim
  const hpad = region(256, 256, (g, w, h) => { g.fillStyle = '#3a3a44'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd23f'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 110, 0, TAU); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(78, 62, 26, 132); g.fillRect(152, 62, 26, 132); g.fillRect(78, 116, 100, 24); });
  for (const x of [-75, -25, 25, 75]) {
    k.add('sign', new THREE.CircleGeometry(11, 36), { x, y: .045, z: -62, rx: -PI / 2, uv: hpad });
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; box('glow', x + Math.cos(a) * 11.6, .2, -62 + Math.sin(a) * 11.6, .35, .3, .35, 0x46f1ff, { k: 1.2 }); }
  }
  // ---- bomber stands get chocks; the tank carport
  for (const x of [-160, -95]) for (const z of [-107, -93]) { cyl('metal', x, 2.4, z, .22, 4.8, METAL); obs(x, z, .6); }
  for (const x of [-127.5]) for (const z of [-107, -93]) { cyl('metal', x, 2.4, z, .22, 4.8, METAL); obs(x, z, .6); }
  box('camo', -127.5, 5, -100, 70, .4, 15.5);
  // ---- Splat Range: the Big Canvas frame, target posts, a little scorer's stand
  for (const s of [-1, 1]) { box('plain', s * 20.8, 8, -222.4, .8, 16, .8, 0x7a5532); obs(s * 20.8, -222.4, 1); }
  box('plain', 0, 15.4, -222.4, 42.4, .8, .8, 0x7a5532); box('plain', 0, .6, -222.4, 42.4, 1.2, .8, 0x7a5532);
  for (let x = -19; x <= 19; x += 4) obs(x, -222.4, 2);
  box('plain', 0, 1.0, -112, 6, 2, 3, 0xe9e2d2); box('camo', 0, 2.2, -112, 7, .3, 4); obs(0, -112, 3);
  // ---- Hangar 51: closed, rusty, a little away from everything (door and glow in DYN)
  {
    const sh = new THREE.CylinderGeometry(12, 12, 18, 18, 1, true, -PI / 2, PI);
    k.add('plain', sh, { x: 150, y: 0, z: -95, rx: -PI / 2, sz: 10 / 12, col: 0x7d6a5a });
    k.add('plain', new THREE.CircleGeometry(12, 18, 0, PI), { x: 150, y: 0, z: -104, ry: PI, sy: 10 / 12, col: 0x6e5c4e });
    const fc = new THREE.Shape(); fc.moveTo(12, 0); fc.absarc(0, 0, 12, 0, PI, false);   // front wall: an arch with a 13 x 8 m doorway cut up the middle
    fc.lineTo(-6.5, 0); fc.lineTo(-6.5, 9.6); fc.lineTo(6.5, 9.6); fc.lineTo(6.5, 0); fc.closePath();
    k.add('plain', new THREE.ShapeGeometry(fc, 18), { x: 150, y: 0, z: -86, sy: 10 / 12, col: 0x6e5c4e });
    const h51 = region(256, 96, (g, w, h) => words(g, w, h, ['HANGAR 51', 'NOTHING TO SEE HERE'], { bg: '#2a241e', fg: ['#d8d2c4', '#8af58a'], size: .55 }));
    k.add('sign', G.plane, { x: 150, y: 8.6, z: -85.8, sx: 6, sy: 2.25, uv: h51 });
    for (let z = -103; z <= -87; z += 3) { obs(138.5, z, 1.6); obs(161.5, z, 1.6); }
    for (let x = 140; x <= 160; x += 3) obs(x, -104, 1.6);
    for (const x of [139.5, 142, 158, 160.5]) obs(x, -86, 1.4);
    DYN.h51door = obsLine(144, -86, 156, -86, 3, 1.6);
  }
  // ---- badge boards: Tank School, Special Delivery, Ring Run, Operation Colour Drop
  const boards = [['tank', -82, -104, 'TANK SCHOOL', 'hit 10 pop-ups in 90 s'], ['heli', -100, -48, 'SPECIAL DELIVERY', 'three crates, eight minutes'], ['jet', -132, 34, 'RING RUN', '13 rings · gold under 60 s'], ['bomb', -236, -40, 'OPERATION COLOUR DROP', 'paint the five grey murals']];
  DYN.boards = boards.map(([id, x, z, a, b]) => {
    const uv = region(512, 192, (g, w, h) => words(g, w, h, [a, b], { camo: true, fg: ['#ffd23f', '#ffffff'], size: .62 }));
    k.add('sign', G.plane, { x, y: 3, z: z + .08, sx: 5, sy: 1.875, uv }); k.add('sign', G.plane, { x, y: 3, z: z - .08, ry: PI, sx: 5, sy: 1.875, uv });
    for (const s of [-1, 1]) cyl('metal', x + s * 2.2, 1.9, z, .1, 3.8, METAL);
    obs(x, z, 1.2); return { id, pos: local(x, z + 2.2), lx: x, lz: z };
  });
  // ---- the Homeward Cannon: striped barrel aimed at camp, big wheels, a sign
  {
    const cw = local(60, 100), dir = Math.atan2(X.CAMP.x - cw.x, X.CAMP.z - cw.z), hl = dir - ROT, el = Math.atan2(80, 120);
    DYN.cannon = { pos: cw, heading: dir, el, lp: { x: 60, z: 100 } };
    const dx = Math.sin(hl), dz = Math.cos(hl), cx = 60, cz = 100, py = 2.4;
    for (let i = 0; i < 6; i++) { const t0 = -1.5 + i * 1.6; k.add('plain', new THREE.CylinderGeometry(1.15 - i * .03, 1.2 - i * .03, 1.6, 16), { x: cx + dx * Math.cos(el) * t0, y: py + Math.sin(el) * t0, z: cz + dz * Math.cos(el) * t0, rx: PI / 2 - el, ry: hl, col: [0xd7263d, 0xffffff, 0xffd23f][i % 3] }); }
    k.add('plain', new THREE.TorusGeometry(1.25, .22, 6, 18), { x: cx + dx * Math.cos(el) * 6.9, y: py + Math.sin(el) * 6.9, z: cz + dz * Math.cos(el) * 6.9, rx: PI / 2 - el + PI / 2, ry: hl, col: 0xffd23f });
    for (const s of [-1, 1]) { k.add('plain', new THREE.CylinderGeometry(1.7, 1.7, .4, 18), { x: cx + Math.cos(hl) * s * 1.6, y: 1.7, z: cz - Math.sin(hl) * s * 1.6, rz: PI / 2, ry: hl, col: 0x46f1ff }); }
    k.add('plain', G.box, { x: cx, y: .9, z: cz, sx: 2.6, sy: 1.8, sz: 3.4, ry: hl, col: 0x9b6bff });
    const cs = region(512, 128, (g, w, h) => words(g, w, h, ['HOMEWARD CANNON', 'fires you home to camp'], { fg: ['#ffd23f', '#46f1ff'], border: '#d7263d', size: .6 }));
    k.add('sign', G.plane, { x: cx - Math.sin(hl) * 3.6, y: 1.6, z: cz - Math.cos(hl) * 3.6, ry: hl + PI, sx: 4, sy: 1, uv: cs });
    obs(cx, cz, 2.6);
  }
  // ---- a Blue Loo just inside the gate
  const looUV = region(256, 96, (g, w, h) => words(g, w, h, ['BLUE LOO', '~ wormhole ~'], { bg: '#0d3b8f', fg: ['#ffffff', '#8fe9ff'], size: .6 }));
  DYN.looUV = looUV;
  looModel(k, -20, 108, 0, looUV); obs(-20, 108.6, 1.2);

  // ---- merge everything into a few meshes, placed in the local frame
  const M = mats();
  const camoMat = FV.glows(new THREE.MeshStandardMaterial({ map: camoTex(), vertexColors: true, roughness: OLD ? .8 : .6 }), .26);
  const plain = FV.glows(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: OLD ? .8 : .6 }), .24);
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: OLD ? .7 : .2 });
  const ground = new THREE.MeshStandardMaterial({ map: OLD ? null : panels(), vertexColors: true, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  AT.tex = new THREE.CanvasTexture(AT.c); AT.tex.colorSpace = THREE.SRGBColorSpace; AT.tex.anisotropy = 8;
  const sign = new THREE.MeshStandardMaterial({ map: AT.tex, emissiveMap: AT.tex, emissive: 0xffffff, emissiveIntensity: .2, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const link = new THREE.MeshStandardMaterial({ map: linkTex(), alphaTest: .5, side: THREE.DoubleSide, roughness: .4, metalness: .6, color: 0xc9ced6 });
  NIGHT.sign = sign;
  const inner = new THREE.Group(); inner.position.copy(F0); inner.rotation.y = ROT; inner.name = 'fort-static';
  for (const [b, m, cs] of [['camo', camoMat, .12], ['plain', plain], ['metal', metal], ['ground', ground, OLD ? 0 : 1 / 24], ['paint', paint], ['glow', M.glow], ['sign', sign], ['link', link]]) {
    const mesh = k.mesh(b, m, cs); if (!mesh) continue;
    mesh.receiveShadow = b !== 'glow' && b !== 'link'; mesh.castShadow = b === 'camo' || b === 'plain' || b === 'metal';
    inner.add(mesh);
  }
  const root = new THREE.Group(); root.name = 'fort'; root.add(inner);   // at the origin, so the far-LOD pass leaves it alone
  X.scene.add(root); DYN.root = root; DYN.inner = inner;
}
function linkTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function looModel(k, x, z, ry, uv) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  let p = at(0, 0); k.add('plain', G.box, { x: p[0], y: 1.25, z: p[1], ry, sx: 1.6, sy: 2.5, sz: 1.6, col: 0x1f6dff });
  k.add('plain', G.cyl, { x: p[0], y: 2.6, z: p[1], ry, sx: .95, sy: .2, sz: .95, col: 0x8fe9ff });
  p = at(0, -.81); k.add('plain', G.box, { x: p[0], y: 1.1, z: p[1], ry, sx: 1.1, sy: 2, sz: .04, col: 0x174fbf });
  p = at(0, -.84); k.add('sign', G.plane, { x: p[0], y: 2.25, z: p[1], ry: ry + PI, sx: 1.4, sy: .52, uv });
  p = at(0, 0); k.add('glow', G.torus, { x: p[0], y: 2.85, z: p[1], rx: PI / 2, sx: .6, sy: .6, sz: 2, col: 0x46f1ff, k: 1.2 });
}

// ================= the moving parts and the effects =================
const NIGHT = {};
let fleet = null, general = null, flybyJets = [];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();

// ---- pooled projectiles: paint shells, confetti rounds, water balloons, glitter bombs
const PJ_N = 60, PJ = [];
let pjMesh = null;
const KIND = { confetti: { g: 9.8, r: 3, sc: .45 }, shell: { g: 14, r: 3.5, sc: .55 }, water: { g: 9.8, r: 4, sc: .9 }, bomb: { g: 9.8, r: 9, sc: 1.2 } };
function shoot(kind, x, y, z, vx, vy, vz, col, extra) {
  let p = null; for (const q of PJ) if (!q.on) { p = q; break; } if (!p) { p = PJ[0]; for (const q of PJ) if (q.t > p.t) p = q; }
  Object.assign(p, { on: true, kind, x, y, z, vx, vy, vz, t: 0, col, valid: true, src: null }, extra || {}); pjMesh.setColorAt(PJ.indexOf(p), _c.set(col)); pjMesh.instanceColor.needsUpdate = true; return p;
}
// ---- splats on the ground: an instanced decal ring buffer
const SP_N = 200; let spMesh = null, spCur = 0;
function splatTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = 38 + Math.random() * 14; i ? g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r) : g.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill();
  for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, d = R(44, 58), r = R(3, 8); g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); return t;
}
function splat(x, y, z, r, col) {
  const i = spCur; spCur = (spCur + 1) % SP_N;
  _e.set(-PI / 2, 0, R(0, TAU), 'YXZ'); _q.setFromEuler(_e); _m4.compose(_v.set(x, y + .06 + i * .0002, z), _q, _s.set(r * 2, r * 2, 1)); spMesh.setMatrixAt(i, _m4); spMesh.setColorAt(i, _c.set(col));
  spMesh.instanceMatrix.needsUpdate = true; spMesh.instanceColor.needsUpdate = true; spMesh.count = Math.max(spMesh.count, i + 1);
}
// ---- confetti: one point cloud of 800 flakes
const CF_N = 800; let cfPts = null, cfAlive = 0, cfCur = 0; const cfP = new Float32Array(CF_N * 3), cfV = new Float32Array(CF_N * 3), cfC = new Float32Array(CF_N * 3), cfL = new Float32Array(CF_N);
function confetti(x, y, z, n, spd, cols) {
  if (!OLD) { for (let k = 0; k < n * 1.6; k++) { const a = R(0, TAU), u = R(-.2, 1), s = R(.3, 1) * (spd || 8) * 1.5; _c.set(pick(cols || CONF)); VFX.confetti(x, y, z, Math.cos(a) * Math.sqrt(1 - u * u) * s, u * s + 4, Math.sin(a) * Math.sqrt(1 - u * u) * s, R(3, 5), _c, y > 1.5 ? 0 : Math.max(0, y - .5)); } return; }
  for (let k = 0; k < n; k++) {
    const i = cfCur; cfCur = (cfCur + 1) % CF_N; const a = R(0, TAU), u = R(-.2, 1), s = R(.3, 1) * (spd || 8);
    cfP[i * 3] = x; cfP[i * 3 + 1] = y; cfP[i * 3 + 2] = z; cfV[i * 3] = Math.cos(a) * Math.sqrt(1 - u * u) * s; cfV[i * 3 + 1] = u * s + 3; cfV[i * 3 + 2] = Math.sin(a) * Math.sqrt(1 - u * u) * s;
    _c.set(pick(cols || CONF)); cfC[i * 3] = _c.r; cfC[i * 3 + 1] = _c.g; cfC[i * 3 + 2] = _c.b; if (cfL[i] <= 0) cfAlive++; cfL[i] = R(1.8, 3.2);
  }
  cfPts.geometry.attributes.color.needsUpdate = true; cfPts.visible = true;
}
function updateConfetti(dt) {
  if (!cfPts) return; if (!cfAlive) { cfPts.visible = false; return; }
  let alive = 0;
  for (let i = 0; i < CF_N; i++) {
    if (cfL[i] <= 0) continue; cfL[i] -= dt; if (cfL[i] <= 0) { cfP[i * 3 + 1] = -999; continue; } alive++;
    const j = i * 3, d = Math.exp(-dt * 1.6); cfV[j] *= d; cfV[j + 2] *= d; cfV[j + 1] = Math.max(-2.2, cfV[j + 1] - 9.8 * dt);
    cfP[j] += (cfV[j] + Math.sin(cfL[i] * 7 + i) * .8) * dt; cfP[j + 1] += cfV[j + 1] * dt; cfP[j + 2] += cfV[j + 2] * dt; if (cfP[j + 1] < .05) { cfP[j + 1] = .05; cfV[j] = cfV[j + 2] = 0; }
  }
  cfAlive = alive; cfPts.geometry.attributes.position.needsUpdate = true;
}
// ---- smoke: 2,400 soft points that hang in the sky for 45 s (sky drawing)
const SM_N = 2400, SM_LIFE = 45; let smPts = null, smCur = 0, smClock = 0; const smP = new Float32Array(SM_N * 3), smC = new Float32Array(SM_N * 3), smB = new Float32Array(SM_N).fill(-1e4), smS = new Float32Array(SM_N);
function smoke(x, y, z, col, size) {
  const i = smCur; smCur = (smCur + 1) % SM_N; smP[i * 3] = x; smP[i * 3 + 1] = y; smP[i * 3 + 2] = z; _c.set(col); smC[i * 3] = _c.r; smC[i * 3 + 1] = _c.g; smC[i * 3 + 2] = _c.b; smB[i] = smClock; smS[i] = size || 7;
  const a = smPts.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = a.birth.needsUpdate = a.psize.needsUpdate = true;
}
function smokeMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLife: { value: SM_LIFE }, uScale: { value: 600 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float birth;attribute float psize;attribute vec3 color;uniform float uTime,uLife,uScale;varying vec3 vCol;varying float vA;
      void main(){float age=uTime-birth;vec4 mv=modelViewMatrix*vec4(position+vec3(0.,age*.35,0.),1.);float k=clamp(age/uLife,0.,1.);
      vA=(age<0.||age>uLife)?0.:(1.-k)*(1.-k)*smoothstep(0.,.25,age)*clamp(1.-(-mv.z)/3200.,0.,1.);
      gl_PointSize=min(psize*(1.+age*.1)*uScale/max(1.,-mv.z),256.);gl_Position=projectionMatrix*mv;vCol=color;if(vA<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 vCol;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=dot(c,c)*4.;${OLD ? 'if(d>1.)discard;gl_FragColor=vec4(vCol,vA*(1.-d)*.8);' : `// a puff of paint: round edge, lit from above, the shade side in its own deeper colour
        float e=1.-smoothstep(.45,1.,d);float l=smoothstep(-.42,.38,-c.y+.22*(1.-d));vec3 k=mix(vCol*vCol*.75+vCol*.12,mix(vCol,vec3(1.),.42),l);gl_FragColor=vec4(k,vA*e*.92);`}}`,
  });
}
// ---- bubbles from the Double Scoop
const BB_N = 24; let bbMesh = null; const BB = [];
// ---- the Big Canvas keeps its last CV_MAX splats (own key, so the save format does not change). The painting belongs to
// one week: state.story.fort.cv is that week's id and the stored canvas carries it, so "Start a new week" (which drops the
// save) starts a clean canvas and the Masterpiece can be earned again. A load swaps state.story; update() then re-syncs.
const CV_KEY = 'phoenix-canvas-v1', CV_MAX = 600;
const CV = { c: null, g: null, tex: null, grid: new Uint8Array(40 * 14), list: [], done: false, story: null, id: null, dirty: false, saveT: 0 };   // id: the week the painting belongs to
function canvasPaint(lx, y, r, col, quiet) {
  const g = CV.g, px = (lx + 20) / 40 * 512, py = (15 - y) / 14 * 180, pr = r / 40 * 512;
  g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.beginPath();
  for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, rr = pr * R(.75, 1.1); i ? g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr) : g.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } g.fill();
  for (let i = 0; i < 3; i++) { const dx = px + R(-pr, pr) * .6; g.fillRect(dx - 2, py, 4, pr * R(.8, 1.8)); }   // drips
  CV.tex.needsUpdate = true;
  for (let cx = 0; cx < 40; cx++) for (let cy = 0; cy < 14; cy++) if ((cx + .5 - (lx + 20)) ** 2 + (cy + .5 - (y - 1)) ** 2 < r * r) CV.grid[cy * 40 + cx] = 1;
  if (quiet) return;
  CV.list.push([+lx.toFixed(2), +y.toFixed(2), r, col]); if (CV.list.length > CV_MAX) CV.list.shift();
  const cov = CV.grid.reduce((a, b) => a + b, 0) / CV.grid.length;
  if (cov >= .6 && !CV.done) { CV.done = true; X.stuntText('Masterpiece!', 'The Big Canvas is officially art. The Rangers checked. Twice.'); X.earn && X.earn(100, 'Big Canvas masterpiece'); X.sfx.chime(); CV.dirty = true; canvasSave(); }   // stored at once, so the $100 can't pay twice after a quick quit
  if (!CV.id) CV.id = canvasId(); CV.dirty = true;   // written by canvasSave() at most once a second (a minigun paints 22 times a second)
}
function canvasId() { const f = S(); return f.cv || (f.cv = Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); }
function canvasSave() { CV.dirty = false; try { localStorage.setItem(CV_KEY, JSON.stringify({ id: CV.id || canvasId(), l: CV.list, done: CV.done })); } catch (_) { } }
function canvasClear() { CV.g.fillStyle = '#f7f3ea'; CV.g.fillRect(0, 0, 512, 180); CV.grid.fill(0); CV.list = []; CV.done = false; CV.tex.needsUpdate = true; }
// show the stored canvas if it belongs to this story's week; a canvas from another week is hidden, not deleted (the save
// may still be on its way in), and the first new splat overwrites it
function canvasSync() {
  if (CV.dirty) canvasSave();   // still under the old week's id
  CV.story = X.state.story; canvasClear(); CV.id = S().cv || null;
  let d = null; try { d = JSON.parse(localStorage.getItem(CV_KEY) || 'null'); } catch (_) { }
  if (!d || !Array.isArray(d.l)) return;
  const f = S();
  if (!d.id && !f.cv) CV.id = canvasId();   // a canvas from before week ids: it joins this week
  else if (d.id !== f.cv) return;
  for (const s of d.l) canvasPaint(s[0], s[1], s[2], s[3], true);
  CV.list = d.l.slice(-CV_MAX); CV.done = !!d.done;
  if (!d.id) canvasSave();
}
addEventListener('pagehide', () => { if (CV.dirty) canvasSave(); });   // the last second of paint before a quit
function canvasUpdate(dt) {
  if (!CV.g) return;
  if (X.state.story !== CV.story) canvasSync();
  if (CV.dirty && (CV.saveT -= dt) <= 0) { CV.saveT = 1; canvasSave(); }
}
function buildCanvas() {
  CV.c = document.createElement('canvas'); CV.c.width = 512; CV.c.height = 180; CV.g = CV.c.getContext('2d'); CV.g.fillStyle = '#f7f3ea'; CV.g.fillRect(0, 0, 512, 180);
  CV.tex = new THREE.CanvasTexture(CV.c); CV.tex.colorSpace = THREE.SRGBColorSpace; CV.tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshStandardMaterial({ map: CV.tex, emissiveMap: CV.tex, emissive: 0xffffff, emissiveIntensity: .12, roughness: .9 }));
  const p = local(0, -222); m.position.set(p.x, 8, p.z); m.rotation.y = ROT; m.receiveShadow = true; X.scene.add(m); NIGHT.canvas = m.material;
}
// ---- pop-up targets: plywood bullseyes, a cactus and a grumpy cloud
const TG_SPOTS = [[-50, -130], [-25, -138], [0, -132], [25, -140], [50, -128], [-40, -160], [-12, -168], [15, -162], [42, -158], [0, -190]];
const TG = [];
let tgBull = null, tgOne = [];
function targetTex() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#c8a26a'; g.fillRect(0, 0, 384, 128);
  ['#ffffff', '#ff4fa8', '#ffffff', '#46f1ff', '#ffd23f'].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(64, 64, 58 - i * 12, 0, TAU); g.fill(); });
  g.fillStyle = '#3bd36b'; g.fillRect(180, 20, 24, 108); g.fillRect(150, 50, 14, 40); g.fillRect(150, 50, 30, 12); g.fillRect(220, 36, 14, 40); g.fillRect(204, 64, 30, 12);
  g.fillStyle = '#1a1020'; g.fillRect(186, 44, 4, 6); g.fillRect(196, 44, 4, 6); g.beginPath(); g.arc(193, 60, 6, 0, PI); g.fill();
  g.fillStyle = '#d8dde6'; for (const [x, y, r] of [[300, 70, 30], [330, 58, 30], [358, 72, 24], [276, 80, 20]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.fillStyle = '#1a1020'; g.fillRect(304, 62, 10, 4); g.fillRect(330, 62, 10, 4); g.lineWidth = 4; g.strokeStyle = '#1a1020'; g.beginPath(); g.arc(322, 88, 10, PI + .3, -.3); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildTargets() {
  const mat = new THREE.MeshStandardMaterial({ map: targetTex(), roughness: .8, side: THREE.DoubleSide });
  const geo = u0 => { const g = new THREE.PlaneGeometry(3, 3); g.translate(0, 1.5, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) / 3); return g; };
  tgBull = new THREE.InstancedMesh(geo(0), mat, 8); tgBull.castShadow = true; tgBull.frustumCulled = false; X.scene.add(tgBull);
  tgOne = [new THREE.Mesh(geo(1 / 3), mat), new THREE.Mesh(geo(2 / 3), mat)]; for (const m of tgOne) { m.castShadow = true; X.scene.add(m); }
  // posts (static, one mesh)
  const k = new Kit(); TG_SPOTS.forEach(([x, z]) => { const p = local(x, z); k.add('p', G.box, { x: p.x, y: .5, z: p.z, ry: ROT, sx: 3.4, sy: 1, sz: .6, col: 0x7a5532 }); });
  X.scene.add(k.mesh('p', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })));
  TG_SPOTS.forEach(([x, z], i) => { const p = local(x, z); TG.push({ i, pos: p, up: 1, want: 1, back: 0, lx: x, lz: z }); });
  poseTargets();
}
function poseTargets() {
  let bi = 0;
  for (const t of TG) {
    _e.set(-(1 - t.up) * PI / 2, ROT, 0, 'YXZ'); _q.setFromEuler(_e); _m4.compose(_v.set(t.pos.x, 1, t.pos.z), _q, _s.set(1, 1, 1));
    if (t.i < 8) tgBull.setMatrixAt(bi++, _m4); else { const m = tgOne[t.i - 8]; m.position.set(t.pos.x, 1, t.pos.z); m.quaternion.copy(_q); }
  }
  tgBull.instanceMatrix.needsUpdate = true;
}
// ---- target balloons over the range
const BL = []; let blMesh = null, blLines = null;
function buildBalloons() {
  blMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: .25, metalness: .1 }), 12); blMesh.castShadow = true; blMesh.frustumCulled = false; X.scene.add(blMesh);
  const pos = new Float32Array(12 * 6); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  blLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x8a8070, transparent: true, opacity: .35 })); blLines.frustumCulled = false; X.scene.add(blLines);
  for (let i = 0; i < 12; i++) { const lx = R(-80, 80), lz = R(-210, -120); BL.push({ lx, lz, base: local(lx, lz), y: R(25, 70), ph: R(0, TAU), on: 1, back: 0, col: CONF[i % 5], pos: new THREE.Vector3() }); blMesh.setColorAt(i, _c.set(CONF[i % 5])); }
}
// ---- crates for Special Delivery
const CRATES = [
  { id: 'ice', what: 'ice cream', to: 'Camp Lost Unicorn', who: 'for Juniper', col: 0xff8ac4, lx: 110, lz: -50 },
  { id: 'oranges', what: 'half-time oranges', to: 'the Stone Stadium pitch', who: 'for the Stone Cup', col: 0xff8a1f, lx: 120, lz: -50 },
  { id: 'pickles', what: 'pickles', to: 'the Lighthouse', who: 'for the keeper', col: 0x5cbf2a, lx: 130, lz: -50 },
];
let rope = null, beam = null;
function buildCrates() {
  for (const c of CRATES) {
    const k = new Kit(); k.add('c', G.box, { y: 1.2, sx: 2.4, sy: 2.4, sz: 2.4, col: 0xc8a26a }); for (const s of [-1, 1]) { k.add('c', G.box, { y: 1.2, x: s * 1.22, sx: .06, sy: 1.6, sz: 1.6, col: c.col }); k.add('c', G.box, { y: 1.2, z: s * 1.22, sx: 1.6, sy: 1.6, sz: .06, col: c.col }); }
    k.add('c', G.box, { y: 2.42, sx: 1.6, sy: .06, sz: 1.6, col: c.col });
    const g = new THREE.Group(); const m = k.mesh('c', mats().plain); m.castShadow = true; g.add(m);
    const ck = new Kit(); ck.add('k', new THREE.SphereGeometry(3.2, 12, 6, 0, TAU, 0, PI / 2), { y: 6, col: c.col }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; ck.add('k', G.cyl8, { x: Math.cos(a) * 1.6, y: 4.2, z: Math.sin(a) * 1.6, rz: Math.cos(a) * .5, rx: -Math.sin(a) * .5, sx: .03, sy: 4.2, sz: .03, col: 0xffffff }); }
    const chute = ck.mesh('k', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide })); chute.visible = false; g.add(chute);
    c.home = local(c.lx, c.lz); c.g = g; c.chute = chute; c.st = 'home'; c.vy = 0; c.t = 0; g.position.copy(c.home); g.rotation.y = ROT; X.scene.add(g);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  rope = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x222222 })); rope.frustumCulled = false; rope.visible = false; X.scene.add(rope);
  beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 160, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd23f).multiplyScalar(1.5), transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.visible = false; X.scene.add(beam);
}
let _dest = null; const DEST = () => _dest || (_dest = { ice: X.CAMP, oranges: X.STADIUM.pos, pickles: new THREE.Vector3(0, 0, -1290) });   // 12 o'clock, 1290 m
// ---- Ring Run: 13 neon rings
const RINGS = [[7.2, 1300, 70], [7, 1118, 60], [6.5, 900, 90], [6, 858, 110], [5.4, 600, 120], [4.8, 560, 60], [3.5, 300, 80], [1.6, 112, 70], [null, 0, 90], [10.75, 230, 110], [9, 700, 90], [8, 1100, 70], [7.4, 1380, 50]];
let ringMesh = null; const RP = [];
function buildRings() {
  for (const [h, r, y] of RINGS) { const t = (h || 0) / 12 * TAU; RP.push(new THREE.Vector3(Math.sin(t) * r, y, -Math.cos(t) * r)); }
  ringMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(14, 1.1, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), RP.length);
  for (let i = 0; i < RP.length; i++) { const a = RP[i], b = RP[Math.min(i + 1, RP.length - 1)], c = RP[Math.max(i - 1, 0)]; const dx = (b.x - c.x), dz = (b.z - c.z); _e.set(0, Math.atan2(dx, dz), 0, 'YXZ'); _q.setFromEuler(_e); _m4.compose(a, _q, _s.set(1, 1, 1)); ringMesh.setMatrixAt(i, _m4); ringMesh.setColorAt(i, _c.set(0x46f1ff)); }
  ringMesh.visible = false; ringMesh.frustumCulled = false; X.scene.add(ringMesh);
}
// ---- Operation Colour Drop: five grey murals on the deep playa
const MURALS = [[6, 1380, 'sunflower'], [8.4, 1380, 'rainbow'], [9.6, 1550, 'heart'], [4.8, 1550, 'sun'], [12, 1550, 'phoenix']];
const MU = [];
function muralCanvas(kind, col) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), C = (a, b) => col ? a : b;
  g.fillStyle = C('#f2e3c4', '#8d8a84'); g.beginPath(); g.arc(128, 128, 127, 0, TAU); g.fill();
  g.lineWidth = 10; g.strokeStyle = C('#ff4fa8', '#6e6b66'); g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.stroke();
  if (kind === 'sunflower') { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.fillStyle = C('#ffd23f', '#b5b2ab'); g.beginPath(); g.ellipse(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60, 34, 14, a, 0, TAU); g.fill(); } g.fillStyle = C('#7a4a1f', '#5e5b57'); g.beginPath(); g.arc(128, 128, 40, 0, TAU); g.fill(); }
  else if (kind === 'rainbow') { ['#ff3b3b', '#ff9a2e', '#ffe53b', '#3bd36b', '#3b9dff', '#9b6bff'].forEach((h, i) => { g.lineWidth = 14; g.strokeStyle = col ? h : ['#a5a29c', '#9a9791', '#b2afa9', '#8f8c86', '#a09d97', '#96938d'][i]; g.beginPath(); g.arc(128, 170, 96 - i * 14, PI, 0); g.stroke(); }); }
  else if (kind === 'heart') { g.fillStyle = C('#ff2a6a', '#a09d97'); g.beginPath(); g.moveTo(128, 210); g.bezierCurveTo(20, 140, 50, 50, 128, 96); g.bezierCurveTo(206, 50, 236, 140, 128, 210); g.fill(); }
  else if (kind === 'sun') { g.fillStyle = C('#ffb020', '#a8a59f'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(128 + Math.cos(a - .14) * 62, 128 + Math.sin(a - .14) * 62); g.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); g.lineTo(128 + Math.cos(a + .14) * 62, 128 + Math.sin(a + .14) * 62); g.fill(); } g.fillStyle = C('#ffd23f', '#b5b2ab'); g.beginPath(); g.arc(128, 128, 62, 0, TAU); g.fill(); g.fillStyle = '#3a2a1a'; g.fillRect(104, 110, 10, 14); g.fillRect(142, 110, 10, 14); g.lineWidth = 7; g.strokeStyle = '#3a2a1a'; g.beginPath(); g.arc(128, 132, 28, .3, PI - .3); g.stroke(); }
  else { g.fillStyle = C('#ff6b35', '#a09d97'); g.beginPath(); g.moveTo(128, 60); g.quadraticCurveTo(40, 80, 24, 150); g.quadraticCurveTo(90, 120, 110, 150); g.lineTo(128, 220); g.lineTo(146, 150); g.quadraticCurveTo(166, 120, 232, 150); g.quadraticCurveTo(216, 80, 128, 60); g.fill(); g.fillStyle = C('#ffd23f', '#b5b2ab'); g.beginPath(); g.arc(128, 84, 16, 0, TAU); g.fill(); }
  return c;
}
function buildMurals() {
  MURALS.forEach(([h, r, kind], i) => {
    const t = h / 12 * TAU, p = new THREE.Vector3(Math.sin(t) * r, 0, -Math.cos(t) * r);
    const grey = muralCanvas(kind, false), col = muralCanvas(kind, true), c = document.createElement('canvas'); c.width = c.height = 256;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.CircleGeometry(22, 40), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .08, roughness: .9, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -PI / 2; m.position.set(p.x, .06, p.z); m.receiveShadow = true; X.scene.add(m);
    const o = { i, kind, pos: p, mesh: m, grey, col, c, tex, draw() { const n = S().murals[i] || 0, g = c.getContext('2d'); g.clearRect(0, 0, 256, 256); g.drawImage(grey, 0, 0); if (n > 0) { g.globalAlpha = n >= 3 ? 1 : n * .28; g.drawImage(col, 0, 0); g.globalAlpha = 1; } tex.needsUpdate = true; } };
    o.draw(); MU.push(o);
  });
  muStory = X.state.story;
}
// a load replaces state.story: repaint every mural from the saved counts (update() notices the swap)
let muStory = null;
function redrawMurals() { muStory = X.state.story; for (const m of MU) m.draw(); }
// ---- Hangar 51's secret
const H51 = { open: false, k: 0, door: null, inside: null, ufo: null, alien: null, glow: null };
function buildHangar51() {
  const door = new THREE.Mesh(new THREE.BoxGeometry(13, 8, .3), new THREE.MeshStandardMaterial({ color: 0x6f665c, roughness: .8, metalness: .4 }));
  const ribs = new Kit(); for (let y = .6; y < 8; y += .9) ribs.add('r', G.box, { y: y - 4, z: .18, sx: 13, sy: .12, sz: .08, col: 0x4f4740 }); door.add(ribs.mesh('r', mats().plain));
  const p = local(150, -86.1); door.position.set(p.x, 4, p.z); door.rotation.y = ROT; door.castShadow = true; X.scene.add(door); H51.door = door;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x55ff77).multiplyScalar(1.4), transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }));
  const gp = local(150, -85.3); glow.position.set(gp.x, .08, gp.z); glow.rotation.set(-PI / 2, 0, -ROT, 'YXZ'); glow.rotation.order = 'YXZ'; glow.rotation.set(-PI / 2, ROT, 0); X.scene.add(glow); H51.glow = glow;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(13, .2, .1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6bff8a).multiplyScalar(1.5) })); const sp = local(150, -85.8); strip.position.set(sp.x, .1, sp.z); strip.rotation.y = ROT; X.scene.add(strip); H51.strip = strip;
  // inside: an alien DJ at decks, a cow in sunglasses, a little UFO (hidden until the door opens)
  const k = new Kit(), at = (x, z) => local(150 + x, -95 + z);
  const inside = new THREE.Group(); const c0 = local(150, -95); inside.position.copy(c0); inside.rotation.y = ROT;
  const ak = new Kit();
  ak.add('a', G.box, { y: 1.15, z: -2.5, sx: 4.2, sy: 1.1, sz: 1.4, col: 0x1a1a22 });   // the decks
  for (const s of [-1, 1]) ak.add('g', G.cyl, { x: s * 1.2, y: 1.75, z: -2.5, sx: .5, sy: .05, sz: .5, col: s > 0 ? 0x55ff77 : 0xff4fa8, k: 1.4 });
  ak.add('a', G.cyl, { y: 1.2, z: -3.6, sx: .4, sy: 1.6, sz: .4, col: 0x8fa38a });   // body
  ak.add('a', G.sph, { y: 2.6, z: -3.6, sx: .75, sy: .9, sz: .7, col: 0x9fb59a });   // big head
  for (const s of [-1, 1]) { ak.add('a', G.sph, { x: s * .3, y: 2.6, z: -3.0, sx: .22, sy: .3, sz: .1, ry: s * .3, col: 0x050505 }); ak.add('a', G.cyl8, { x: s * .5, y: 1.55, z: -3.1, rx: -1, sx: .1, sy: .9, sz: .1, col: 0x8fa38a }); }
  ak.add('a', G.torus, { y: 2.95, z: -3.6, rx: 0, sx: .8, sy: .8, sz: 2, col: 0x1a1a22 });   // headphones
  // the cow
  ak.add('w', G.box, { x: -5, y: 1.5, z: -1, sx: 1.4, sy: 1.3, sz: 2.6, col: 0xffffff });
  for (const [x, z] of [[-5.5, -.4], [-4.6, .5], [-5.2, -1.6]]) ak.add('a', G.box, { x: x - .2 * Math.sign(x + 5), y: 1.7, z, sx: 1.45, sy: .5, sz: .6, col: 0x111111 });
  ak.add('w', G.box, { x: -5, y: 2.15, z: .55, sx: .9, sy: .9, sz: 1, col: 0xffffff }); ak.add('a', G.box, { x: -5, y: 1.95, z: 1.08, sx: .7, sy: .4, sz: .1, col: 0xff9ab8 });
  ak.add('a', G.box, { x: -5, y: 2.35, z: 1.07, sx: .95, sy: .22, sz: .06, col: 0x050505 });   // sunglasses
  for (const s of [-1, 1]) { ak.add('a', G.cone, { x: -5 + s * .38, y: 2.75, z: .5, sx: .1, sy: .35, sz: .1, col: 0xf2e3c4 }); for (const z of [-1.9, -.1]) ak.add('w', G.cyl8, { x: -5 + s * .5, y: .45, z, sx: .16, sy: .9, sz: .16, col: 0xffffff }); }
  ak.add('g', G.disc, { y: .06, rx: -PI / 2, sx: 6, sy: 6, col: 0x1f8a3a, k: 1 });
  for (let i = 0; i < 7; i++) { const a = PI * (i + .5) / 7; ak.add('g', G.box, { x: -Math.cos(a) * 11.2, y: Math.sin(a) * 9.2, z: 0, rz: a - PI / 2, sx: .12, sy: 1.2, sz: 17, col: [0x55ff77, 0xff4fa8, 0x46f1ff][i % 3], k: 1.2 }); }
  const alien = new THREE.Group(); const pm = ak.mesh('a', mats().plain), wm = ak.mesh('w', mats().plain), gm = ak.mesh('g', mats().glow);
  for (const m of [pm, wm, gm]) if (m) alien.add(m); inside.add(alien); H51.alien = alien;
  const uk = new Kit(); uk.add('u', G.sph, { sx: 2.2, sy: .5, sz: 2.2, col: 0xb8c0cc }); uk.add('u', G.hemi, { y: .25, sx: 1, sy: .9, sz: 1, col: 0x7cf0a0 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; uk.add('g', G.sph, { x: Math.cos(a) * 1.9, z: Math.sin(a) * 1.9, sx: .14, sy: .14, sz: .14, col: CONF[i % 5], k: 1.6 }); }
  const ufo = new THREE.Group(); ufo.add(uk.mesh('u', mats().plain)); ufo.add(uk.mesh('g', mats().glow)); ufo.position.set(5, 3.5, -1); inside.add(ufo); H51.ufo = ufo;
  // the hangar's insides: the shell and back wall seen from within (only drawn once the door is up)
  const wall = new THREE.MeshStandardMaterial({ color: 0x3a3a44, emissive: 0x0c2a14, roughness: .9, side: THREE.BackSide });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 11.8, 17.6, 18, 1, true, -PI / 2, PI), wall); shell.rotation.x = -PI / 2; shell.scale.z = 9.8 / 12; inside.add(shell);
  const back = new THREE.Mesh(new THREE.CircleGeometry(11.8, 18, 0, PI), wall); back.material = wall; back.position.z = -8.7; back.scale.y = 9.8 / 12; back.rotation.y = PI; inside.add(back);
  inside.visible = false; X.scene.add(inside); H51.inside = inside; void k; void at;
}
export function openHangar51() {
  if (H51.open) return false; H51.open = true; H51.inside.visible = true;
  for (const o of DYN.h51door || []) o.x = 1e6;   // the doorway is walkable now
  X.sfx.tone && (X.sfx.tone(90, 1.6, 'sawtooth', .06), X.sfx.tone(140, 1.6, 'square', .03));
  return true;
}
export const hangar51Pos = () => local(150, -86, 0);
export const hangar51Open = () => H51.open;   // eggs.js hides its knock prompt once the door is up
export const towerRoof = () => local(250, 96, 24.5);

// ================= General Glitter =================
let bubble = null, bubbleT = 0;
function say(line) {
  if (!general) return; if (bubble) { general.g.remove(bubble); bubble.material.map && bubble.material.map.dispose(); bubble.material.dispose(); }
  bubble = X.makeBubble(line); bubble.position.set(0, 2.6, 0); general.g.add(bubble); bubbleT = 5;
}
function buildGeneral() {
  general = X.makeCharacter({ kind: 'knight', mask: false, cull: false, body: 0xff8cc6, cape: 0x2ec4b6, hat: 0xff4fa8, skin: 0xc68a5e, neon: 0xffd23f });
  const p = local(8, 104); general.g.position.copy(p); general.g.rotation.y = ROT + PI * .85; X.scene.add(general.g);
  // bottle-cap medals
  const k = new Kit(); for (let i = 0; i < 5; i++) k.add('m', G.cyl, { x: -.18 + (i % 3) * .14, y: 1.32 - Math.floor(i / 3) * .14, z: .26, rx: PI / 2, sx: .06, sy: .02, sz: .06, col: CONF[i] });
  general.g.add(k.mesh('m', mats().plain));
}
const GENERAL_LINES = [
  'Glitter Wing motto: we come in paint!', 'Tank School is down by the range. Ten pop-ups, ninety seconds.',
  'Special Delivery: hook a crate under a helicopter and drop it on target.', 'Ring Run: thirteen rings, one jet, no dawdling.',
  'Colour Drop: those grey murals out on the playa need a bomber full of glitter.', 'Space bar in a jet climbs. C dives. R brings you home.',
];

// ================= init =================
export function initFort(ctx) {
  X = ctx;
  buildBase();
  // things that stand on the base but are built later (after the obstacle grid): their footprints go in now.
  // parked vehicles and crates switch theirs off while they are away (fortvehicles.js solid(), updateCargo)
  FV.reserveParking(X.obstacles, local, ROT);
  for (const c of CRATES) { const p = local(c.lx, c.lz); c.obs = { x: p.x, z: p.z, r: 1.5, top: 2.4 }; c.obsX = p.x; X.obstacles.push(c.obs); }
  { const p = local(8, 104); X.obstacles.push({ x: p.x, z: p.z, r: .7 }); }   // General Glitter
  // the Sprinkle Canteen sells ration cupcakes (economy.js handles eating and water)
  const front = local(-32.6, 100), counter = local(-34, 100);
  X.FOOD.push({ id: 'cupcake', name: 'Sprinkle Canteen', dish: 'ration cupcake', heal: 2, price: 25, icon: '🧁', fg: '#ff8ac4', bg: '#2a0a1e', a: 0xff8ac4, b: 0xffffff, line: 'General Glitter’s own recipe. Sprinkles are mandatory.', pos: front, rot: ROT, front, counter });
  // the Blue Loo at camp
  {
    const k = new Kit(), p = LOOS[1].pos, face = Math.atan2(X.CAMP.x - p.x, X.CAMP.z - p.z);
    LOOS[1].face = face; looModel(k, 0, 0, face + PI, DYN.looUV);
    const g = new THREE.Group(); g.position.copy(p); g.name = 'blue-loo'; for (const [b, m] of [['plain', mats().plain], ['glow', mats().glow], ['sign', NIGHT.sign]]) { const mm = k.mesh(b, m); if (mm) { mm.castShadow = b === 'plain'; g.add(mm); } }
    X.scene.add(g); X.obstacles.push({ x: p.x, z: p.z, r: 1.2 });
  }
  LOOS[0].pos = local(-20, 108); LOOS[0].face = ROT + PI; LOOS[0].front = local(-20, 106.4);
  LOOS[1].front = new THREE.Vector3(LOOS[1].pos.x + Math.sin(LOOS[1].face) * 1.6, 0, LOOS[1].pos.z + Math.cos(LOOS[1].face) * 1.6);
}
const LOOS = [{ pos: null }, { pos: new THREE.Vector3(-261, 0, 273) }];

export function initVehicles() {
  if (!X) return;
  // flag, radar and beacon
  {
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.8, 8, 1), new THREE.MeshStandardMaterial({ map: camoTex(), side: THREE.DoubleSide, roughness: .8 }));
    fg.geometry.translate(2.2, 0, 0); const p = local(0, 100); fg.position.set(p.x, 12.4, p.z); fg.castShadow = true; X.scene.add(fg); DYN.flag = fg; DYN.flagBase = fg.geometry.attributes.position.array.slice();
    const rk = new Kit(); rk.add('r', G.box, { sx: 6, sy: .5, sz: .3, col: 0xe9e2d2 }); rk.add('r', G.box, { y: -.6, sx: .3, sy: 1, sz: .3, col: 0x8f959e });
    const radar = rk.mesh('r', mats().plain); const rp = local(250, 96); radar.position.set(rp.x, 25.6, rp.z); X.scene.add(radar); DYN.radar = radar;
    const bc = new THREE.Mesh(new THREE.SphereGeometry(.45, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3355).multiplyScalar(2.5) }));
    bc.position.set(rp.x + 2.4 * Math.cos(ROT), 25.2, rp.z - 2.4 * Math.sin(ROT)); X.scene.add(bc); DYN.beacon = bc;
  }
  buildGeneral(); buildCanvas(); buildTargets(); buildBalloons(); buildCrates(); buildRings(); buildMurals(); buildHangar51();
  // pools
  pjMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), PJ_N); pjMesh.frustumCulled = false;
  for (let i = 0; i < PJ_N; i++) { PJ.push({ on: false, t: 0 }); pjMesh.setMatrixAt(i, _m4.makeScale(0, 0, 0)); pjMesh.setColorAt(i, _c.set(0xffffff)); } X.scene.add(pjMesh);
  spMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: splatTex(), transparent: true, depthWrite: false, roughness: .55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), SP_N);
  spMesh.count = 0; spMesh.frustumCulled = false; spMesh.receiveShadow = true; for (let i = 0; i < SP_N; i++) spMesh.setColorAt(i, _c.set(0xffffff)); X.scene.add(spMesh);
  if (VFX_OLD) { const g = new THREE.BufferGeometry(); cfP.fill(-999); g.setAttribute('position', new THREE.BufferAttribute(cfP, 3)); g.setAttribute('color', new THREE.BufferAttribute(cfC, 3));
    cfPts = new THREE.Points(g, new THREE.PointsMaterial({ size: .5, vertexColors: true, sizeAttenuation: true })); cfPts.frustumCulled = false; cfPts.visible = false; X.scene.add(cfPts); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(smP, 3)); g.setAttribute('color', new THREE.BufferAttribute(smC, 3)); g.setAttribute('birth', new THREE.BufferAttribute(smB, 1)); g.setAttribute('psize', new THREE.BufferAttribute(smS, 1));
    smPts = new THREE.Points(g, smokeMat()); smPts.frustumCulled = false; smPts.renderOrder = 2; X.scene.add(smPts); }
  bbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .32, roughness: .05, metalness: .3, emissive: 0x6a4a8a, emissiveIntensity: .25, depthWrite: false }), BB_N);
  bbMesh.frustumCulled = false; for (let i = 0; i < BB_N; i++) { BB.push({ on: false }); bbMesh.setMatrixAt(i, _m4.makeScale(0, 0, 0)); bbMesh.setColorAt(i, _c.set(0xffffff)); } X.scene.add(bbMesh);
  sight = new THREE.Mesh(new THREE.RingGeometry(7, 9, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd23f).multiplyScalar(1.6), transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  sight.rotation.x = -PI / 2; sight.visible = false; X.scene.add(sight);
  // the fleet, and three jets for the flyby
  fleet = FV.initFleet(K());
  for (let i = 0; i < 3; i++) { const m = FV.buildJet('', 0xffffff, true); m.g.visible = false; X.scene.add(m.g); flybyJets.push(m); }
}
let sight = null;

// ================= the kit fortvehicles.js uses =================
let KK = null;
function K() {
  if (KK) return KK;
  KK = {
    X, local, toLocal, ROT, runway, FX: { confetti, smoke, shoot },
    prompt: ridePrompt, onBoard, onLeave, afterRide, fireJet, dropBomb, smokeTrail, waterBalloon, bubbles, releaseCargo, hookCheck, dropCargo, fireShell, poppers,
  };
  return KK;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function worldOf(v, lp, out) { v.g.updateMatrixWorld(true); return out.copy(lp).applyMatrix4(v.g.matrixWorld); }
function fireJet(v) {
  worldOf(v, v.m.nose, _a); _b.set(0, 0, 1).applyQuaternion(v.g.quaternion);
  const s = v.speed + 130; shoot('confetti', _a.x, _a.y, _a.z, _b.x * s, _b.y * s - 2, _b.z * s, pick(CONF));
  if (Math.random() < .5) X.sfx.tone(1400 + R(-200, 200), .05, 'square', .02);
}
function dropBomb(v) {
  worldOf(v, v.m.bay, _a); const s = v.speed; shoot('bomb', _a.x, _a.y, _a.z, Math.sin(v.heading) * s, -2, Math.cos(v.heading) * s, pick(CONF));
  X.sfx.tone(420, .25, 'triangle', .05);
}
function smokeTrail(v, dt) {
  v.smAcc = (v.smAcc || 0) + dt * (v.type === 'bomber' ? 30 : 26);
  while (v.smAcc >= 1) {
    v.smAcc -= 1; v.smI = (v.smI || 0) + 1;
    if (v.smoke === 'rainbow') { worldOf(v, v.m.tail, _a); smoke(_a.x, _a.y, _a.z, [0xff3b3b, 0xff9a2e, 0xffe53b, 0x3bd36b, 0x3b9dff, 0x9b6bff][v.smI % 6], 11); }
    else for (let i = 0; i < 2; i++) { worldOf(v, v.m.tips[i], _a); smoke(_a.x, _a.y, _a.z, v.smoke[i], 7); }
  }
}
function waterBalloon(v) { shoot('water', v.pos.x, v.pos.y - .5, v.pos.z, Math.sin(v.heading) * v.speed * .9, -2, Math.cos(v.heading) * v.speed * .9, pick([0x46f1ff, 0x3b9dff, 0x8fe9ff, 0xb4ff39])); X.sfx.tone(300, .12, 'sine', .05); }
function bubbles(v) {
  let n = 0;
  for (let i = 0; i < BB_N && n < 12; i++) { const b = BB[i]; if (b.on) continue; n++; Object.assign(b, { on: true, t: 0, x: v.pos.x + R(-3, 3), y: v.pos.y - 1 + R(-1, 1), z: v.pos.z + R(-3, 3), vx: Math.sin(v.heading) * v.speed * .5 + R(-2, 2), vz: Math.cos(v.heading) * v.speed * .5 + R(-2, 2), vy: R(-1.6, -.6), r: R(1.4, 2.6), ph: R(0, TAU) }); bbMesh.setColorAt(i, _c.setHSL(Math.random(), .7, .8)); }
  bbMesh.instanceColor.needsUpdate = true; X.sfx.tone(700, .2, 'sine', .05); X.sfx.tone(980, .2, 'sine', .04);
}
function fireShell(v) {
  v.g.updateMatrixWorld(true); FV.muzzleWorld(v, _a); const h = v.turretH, s = 75;
  const lp = toLocal(v.pos.x, v.pos.z);
  shoot('shell', _a.x, _a.y, _a.z, Math.sin(h) * s * Math.cos(.122), s * Math.sin(.122), Math.cos(h) * s * Math.cos(.122), pick(CONF), { valid: lp.z > -110 });
  X.sfx.tone(160, .25, 'triangle', .14); X.sfx.tone(90, .3, 'sine', .12); confetti(_a.x, _a.y, _a.z, 14, 5);
}
function poppers(v) {
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; confetti(v.pos.x + Math.cos(a) * 6, v.pos.y + 2, v.pos.z + Math.sin(a) * 6, 40, 11); }
  X.sfx.boom && X.sfx.boom(); X.floatText('Party poppers!'); cheer(v.pos.x, v.pos.z, 25);
}

// ================= hits =================
function cheer(x, z, r) {
  const C = X.crowd; if (C && C.n) for (let i = 0; i < C.n; i++) if ((C.cX[i] - x) ** 2 + (C.cZ[i] - z) ** 2 < r * r) C.cheer(i, 3);
  for (const n of X.npcs) if (n.pos && (n.pos.x - x) ** 2 + (n.pos.z - z) ** 2 < r * r) n.happy = Math.max(n.happy || 0, 3);
}
function stun(x, z, r) {
  for (const q of X.RG.list) if (q.g && q.g.visible && (q.pos.x - x) ** 2 + (q.pos.z - z) ** 2 < r * r) {
    X.rangerHit(q, { effect: 'stun', effectDur: 4 / .7, direct: false }); X.floatText('Glitter stun! The Ranger sparkles.');
    if (!S().artToast) { S().artToast = 1; X.toast('Glitter Wing paint is officially art. The Rangers checked. Twice.'); }
  }
}
function impact(p, x, y, z) {
  const K0 = KIND[p.kind];
  splat(x, y, z, K0.r, p.col); confetti(x, y + .5, z, p.kind === 'bomb' ? 70 : 18, p.kind === 'bomb' ? 14 : 7);
  if (p.kind === 'bomb') { if (Math.hypot(x - X.focusPos().x, z - X.focusPos().z) < 600) { X.sfx.boom && X.sfx.boom(); } cheer(x, z, 24); for (let i = 0; i < 6; i++) X.emitPuff(x + R(-5, 5), z + R(-5, 5), 3, .4); muralHit(x, z); }
  else { if (Math.hypot(x - X.focusPos().x, z - X.focusPos().z) < 200) X.sfx.tone(120 + R(0, 60), .15, 'triangle', .07); cheer(x, z, 12); }
  stun(x, z, 6);
}
const _lo = { x: 0, z: 0 }, _ln = { x: 0, z: 0 }, _bs = new THREE.Vector2();
function updateProjectiles(dt) {
  let any = false;
  for (let i = 0; i < PJ_N; i++) {
    const p = PJ[i]; if (!p.on) continue; any = true; const K0 = KIND[p.kind];
    p.t += dt; p.vy -= K0.g * dt; const ox = p.x, oy = p.y, oz = p.z; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    let hit = false;
    // the Big Canvas (crossing its plane)
    const lo = toLocal(ox, oz, _lo), ln = toLocal(p.x, p.z, _ln);
    if (lo.z > -221.6 && ln.z <= -221.6) { const k = (lo.z + 221.6) / (lo.z - ln.z), cx = lerp(lo.x, ln.x, k), cy = lerp(oy, p.y, k); if (Math.abs(cx) < 20 && cy > 1 && cy < 15) { canvasPaint(cx, cy, K0.r, p.col); confetti(p.x, cy, p.z, 12, 5); X.sfx.tone(200, .12, 'triangle', .06); hit = true; } }
    // pop-up targets
    // pop-up targets: each one is a column (3 m board, up to 7 m), so a shell on its arc hits from any distance behind the line.
    // the shell's path this frame is checked where it crosses the board's plane, so a fast shell never skips through
    if (!hit && Math.min(lo.z, ln.z) < -118 && Math.max(lo.z, ln.z) > -197) for (const t of TG) {
      if (t.up < .9) continue; const a = lo.z - t.lz, b = ln.z - t.lz;
      let k = -1; if (Math.abs(b) < 1.6) k = 1; else if (a * b < 0) k = a / (a - b);
      if (k < 0) continue; const cx = lerp(lo.x, ln.x, k), cy = lerp(oy, p.y, k);
      if (Math.abs(cx - t.lx) < 2.1 && cy > 0 && cy < 7) { knock(t, p); hit = true; break; }
    }
    // balloons
    if (!hit) for (const b of BL) { if (!b.on) continue; if ((p.x - b.pos.x) ** 2 + (p.y - b.pos.y) ** 2 + (p.z - b.pos.z) ** 2 < 9) { popBalloon(b); hit = true; break; } }
    if (!hit) { const gh = X.groundHeight(p.x, p.z); if (p.y <= gh) { impact(p, p.x, gh, p.z); hit = true; } }
    if (hit || p.t > 9) { p.on = false; pjMesh.setMatrixAt(i, _m4.makeScale(0, 0, 0)); continue; }
    const sc = K0.sc; _m4.makeScale(sc, sc, sc).setPosition(p.x, p.y, p.z); pjMesh.setMatrixAt(i, _m4);
  }
  if (any || pjMesh.userData.dirty) { pjMesh.instanceMatrix.needsUpdate = true; pjMesh.userData.dirty = any; }
}
function knock(t, p) {
  t.up = .99; t.want = 0; t.back = CH && CH.id === 'tank' ? 0 : 6; X.sfx.tone(240, .2, 'square', .06); X.sfx.tone(160, .25, 'triangle', .08);
  confetti(t.pos.x, 2.5, t.pos.z, 30, 7);
  if (CH && CH.id === 'tank') {
    if (!p.valid) { X.floatText('Get back behind the yellow line!'); t.want = 1; return; }
    if (CH.up.includes(t.i)) { CH.hits++; CH.up = CH.up.filter(i => i !== t.i); X.floatText(`Splat! ${CH.hits} of 10`); raiseNext(); if (CH.hits >= 10) finishTank(); }
  } else X.floatText('Splat!');
}
function popBalloon(b) {
  b.on = 0; b.back = 30; confetti(b.pos.x, b.pos.y, b.pos.z, 50, 10, [b.col, 0xffffff]); X.sfx.tone(1200, .08, 'square', .06); X.sfx.tone(600, .12, 'triangle', .05); X.floatText('Pop!');
}
function updateRange(dt) {
  let ch = false;
  for (const t of TG) { const goal = t.want ? 1 : 0; if (t.back > 0 && !t.want) { t.back -= dt; if (t.back <= 0) t.want = 1; } const nu = goal > t.up ? Math.min(1, t.up + dt * 3) : goal < t.up ? Math.max(0, t.up - dt * 4) : t.up; if (nu !== t.up) { t.up = nu; ch = true; } }
  if (ch) poseTargets();
  const tt = performance.now() * .001;
  for (let i = 0; i < BL.length; i++) {
    const b = BL[i]; if (!b.on) { b.back -= dt; if (b.back <= 0) b.on = 1; }
    b.pos.set(b.base.x + Math.sin(tt * .4 + b.ph) * 2, b.y + Math.sin(tt * .7 + b.ph) * 1.5, b.base.z + Math.cos(tt * .3 + b.ph) * 2);
    const s = b.on ? 1 : 0; _m4.compose(b.pos, _q.identity(), _s.set(1.6 * s, 1.95 * s, 1.6 * s)); blMesh.setMatrixAt(i, _m4);
    const a = blLines.geometry.attributes.position.array; a[i * 6] = b.pos.x; a[i * 6 + 1] = b.on ? b.pos.y - 1.9 : 0; a[i * 6 + 2] = b.pos.z; a[i * 6 + 3] = b.base.x; a[i * 6 + 4] = 0; a[i * 6 + 5] = b.base.z;
  }
  blMesh.instanceMatrix.needsUpdate = true; blLines.geometry.attributes.position.needsUpdate = true;
}
function muralHit(x, z) {
  for (const m of MU) {
    if (Math.hypot(x - m.pos.x, z - m.pos.z) > 22) continue; const f = S(); if (f.murals[m.i] >= 3) continue;
    f.murals[m.i]++; m.draw();
    if (f.murals[m.i] >= 3) { X.stuntText('Colour drop!', `The ${m.kind === 'sun' ? 'smiling sun' : m.kind} mural blooms. ${f.murals.filter(n => n >= 3).length} of 5`); X.sfx.chime(); for (let i = 0; i < 4; i++) X.burst(m.pos.x + R(-15, 15), R(30, 50), m.pos.z + R(-15, 15), pick(CONF)); if (f.murals.every(n => n >= 3)) award('bomb'); }
    else X.floatText(`Mural hit! ${f.murals[m.i]} of 3`);
    X.saveGame && X.saveGame();
  }
}

// ================= cargo =================
function hookCheck(v, dt) {
  if (v.cargo) return;
  let best = null; for (const c of CRATES) { if (c.st !== 'home' && c.st !== 'down') continue; const dx = v.pos.x - c.g.position.x, dz = v.pos.z - c.g.position.z, dy = v.pos.y - c.g.position.y; if (dx * dx + dz * dz < 36 && dy > 2 && dy < 16) best = c; }
  if (!best) { v.hookT = 0; return; }
  v.hookT = (v.hookT || 0) + dt; if (v.hookT < 1) return;
  v.cargo = best; best.st = 'hung'; v.hookT = 0; X.floatText(`Hooked the ${best.what}! F drops it`); X.sfx.tone(520, .15, 'square', .05);
}
function releaseCargo(v) {
  const c = v.cargo; if (!c) return; v.cargo = null; c.st = 'fall'; c.vy = 0; c.chute.visible = true;
  const d = DEST()[c.id], dist = Math.hypot(c.g.position.x - d.x, c.g.position.z - d.z), agl = v.pos.y - X.groundHeight(v.pos.x, v.pos.z);
  c.ok = CH && CH.id === 'heli' && !CH.done[c.id] && dist < 15 && agl < 40;
  if (CH && CH.id === 'heli' && !c.ok) X.floatText(dist >= 15 ? `Missed! ${c.to} is ${Math.round(dist)} m away` : 'Too high! Come down under 40 m');
}
function dropCargo(v, instant) { const c = v.cargo; if (!c) return; v.cargo = null; if (instant) { c.st = 'home'; c.g.position.copy(c.home); c.chute.visible = false; } else { c.st = 'fall'; c.chute.visible = true; } }
function updateCargo(dt) {
  let hung = null;
  for (const c of CRATES) {
    if (c.obs) c.obs.x = c.st === 'home' ? c.obsX : 1e6;   // solid only on its pallet
    if (c.st === 'hung') {
      const v = fleet.find(o => o.cargo === c); if (!v) { c.st = 'fall'; c.chute.visible = true; continue; }
      _a.set(v.pos.x, v.pos.y - 7.5, v.pos.z); c.g.position.lerp(_a, Math.min(1, dt * 6)); c.g.rotation.y = v.heading; hung = { c, v };
    } else if (c.st === 'fall') {
      c.vy = lerp(c.vy, -6, Math.min(1, dt * 2)); c.g.position.y += c.vy * dt; const gh = X.groundHeight(c.g.position.x, c.g.position.z);
      if (c.g.position.y <= gh) {
        c.g.position.y = gh; c.chute.visible = false; confetti(c.g.position.x, gh + 1.5, c.g.position.z, 80, 10, [c.col, 0xffffff, 0xffd23f]); X.sfx.tone(800, .15, 'square', .05);
        if (c.ok && CH && CH.id === 'heli' && CH.done && !CH.done[c.id]) { c.ok = false; CH.done[c.id] = 1; X.earn && X.earn(150, `${c.what} delivered`); X.stuntText('Special delivery!', `${c.what[0].toUpperCase() + c.what.slice(1)} for ${c.to}`); cheer(c.g.position.x, c.g.position.z, 40); if (CRATES.every(q => CH.done[q.id])) finishHeli(); }
        c.ok = false;
        c.st = 'gone'; c.t = 4; c.g.visible = false;
      }
    } else if (c.st === 'gone') { c.t -= dt; if (c.t <= 0) { c.st = 'home'; c.g.position.copy(c.home); c.g.visible = true; } }
  }
  rope.visible = !!hung;
  if (hung) { const a = rope.geometry.attributes.position.array; a[0] = hung.v.pos.x; a[1] = hung.v.pos.y; a[2] = hung.v.pos.z; a[3] = hung.c.g.position.x; a[4] = hung.c.g.position.y + 2.4; a[5] = hung.c.g.position.z; rope.geometry.attributes.position.needsUpdate = true; }
}

// ================= challenges and badges =================
let CH = null;
const TANK_T = 90, HELI_T = 480, GOLD_T = 60;   // Tank School and Special Delivery time limits, Ring Run gold (s)
const BADGE = { tank: 'Tank School', heli: 'Special Delivery', jet: 'Ring Run', bomb: 'Operation Colour Drop' };
function startChallenge(id) {
  const P = X.P; if (P.ride || P.vehicle) return;
  if (X.wantedStars() > 0) { X.toast('The General won’t hand over keys while Rangers are after you.'); return; }
  const want = { tank: 'tank', heli: 'heli', jet: 'jet', bomb: 'bomber' }[id];
  const list = fleet.filter(v => (v.type === want || (id === 'heli' && v.type === 'scoop')) && v.st !== 'ride');
  list.sort((a, b) => Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) - Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z));
  const v = list[0]; if (!v) return;
  if (v.st !== 'park') FV.sendHome(v); if (!FV.board(v)) return;
  CH = { id, t: 0, v };
  if (id === 'tank') { CH.hits = 0; CH.up = []; CH.pool = TG.map(t => t.i).sort(() => Math.random() - .5); for (const t of TG) { t.want = 0; t.back = 0; } raiseNext(); raiseNext(); X.stuntText('Tank School!', 'Hit all 10 pop-ups in 90 seconds. Stay behind the yellow line.'); }
  else if (id === 'heli') { CH.done = {}; for (const c of CRATES) if (c.st !== 'hung') { c.st = 'home'; c.g.position.copy(c.home); c.g.visible = true; c.chute.visible = false; } X.stuntText('Special Delivery!', 'Hover over a crate to hook it. Eight minutes for all three. Shift flies fast.'); }
  else if (id === 'jet') { CH.next = 0; CH.go = false; ringMesh.visible = true; colourRings(); X.stuntText('Ring Run!', 'Thirteen rings. The clock starts at the first one.'); }
  else { X.stuntText('Operation Colour Drop!', 'Three glitter bombs on each grey mural. The ring on the ground shows where they land.'); }
}
function raiseNext() { if (!CH || !CH.pool.length) return; const i = CH.pool.shift(); CH.up.push(i); TG[i].want = 1; }
function endChallenge(msg) {
  if (!CH) return; const id = CH.id; CH = null; ringMesh.visible = false; beam.visible = false;
  for (const c of CRATES) c.ok = false;   // a crate still in the air no longer counts
  if (id === 'tank') for (const t of TG) t.want = 1;
  if (msg) X.toast(msg);
}
function finishTank() { const t = CH.t; endChallenge(); award('tank', `${t.toFixed(1)} s`); S().best.tank = Math.min(S().best.tank || 999, t); X.earn && X.earn(150, 'Tank School'); }
function finishHeli() { endChallenge(); award('heli'); }
function award(id, sub) {
  const f = S(), first = !f.badges[id]; f.badges[id] = 1;
  X.stuntText(first ? `${BADGE[id]} badge!` : `${BADGE[id]} again!`, sub || 'General Glitter salutes you');
  X.sfx.chime(); const p = X.focusPos(); for (let i = 0; i < 3; i++) setTimeout(() => X.burst(p.x + R(-30, 30), p.y + R(40, 60), p.z + R(-30, 30), pick(CONF)), i * 300);
  if (first && id === 'bomb') X.earn && X.earn(150, 'Operation Colour Drop');
  if (!f.wing && ['tank', 'heli', 'jet', 'bomb'].every(b => f.badges[b])) {
    f.wing = true; X.unlock('wings'); X.earn && X.earn(2000, 'Wing Commander');   // paid now, saved below; the timeout is only the party
    setTimeout(() => { X.stuntText('WING COMMANDER PHOENIX', 'All four badges. The Glitter Wing is yours. $2,000!'); const q = X.focusPos(); for (let i = 0; i < 10; i++) setTimeout(() => X.burst(q.x + R(-50, 50), q.y + R(45, 80), q.z + R(-50, 50), pick(CONF)), i * 220); X.toast('New outfit: Wing Commander (phone, Wear tab). And a new phone button: Call a flyby.'); flyby(); }, 2600);
  }
  X.saveGame && X.saveGame();
}
function colourRings() { for (let i = 0; i < RP.length; i++) ringMesh.setColorAt(i, _c.set(i === CH.next ? 0xffd23f : i === CH.next + 1 ? 0xff4fa8 : 0x46f1ff).multiplyScalar(i === CH.next ? 2.4 : i < CH.next ? .25 : .9)); ringMesh.instanceColor.needsUpdate = true; }
function updateChallenge(dt) {
  if (!CH) return; CH.t += dt; const cur = FV.cur;
  if (cur !== CH.v && !(CH.id === 'heli' && CH.t < 1)) { if (!(CH.id === 'bomb')) { endChallenge(`${BADGE[CH.id]} stopped. Come back to the board any time.`); return; } }
  if (CH.id === 'tank' && CH.t > TANK_T) { endChallenge(`Out of time! ${CH.hits} of 10. Try again at the Tank School board.`); return; }
  if (CH.id === 'heli') {
    if (CH.t > HELI_T) { endChallenge('Eight minutes are up. Try Special Delivery again at the board.'); return; }
    const c = cur && cur.cargo; beam.visible = !!c && !CH.done[c.id]; if (beam.visible) { const d = DEST()[c.id]; beam.position.set(d.x, 80, d.z); }
  }
  if (CH.id === 'jet' && cur && cur.type === 'jet') {
    if (!CH.go) CH.t = 0;
    const r = RP[CH.next]; if (r && cur.pos.distanceTo(r) < 17) {
      if (CH.next === 0) CH.go = true; CH.next++; X.sfx.tone(660 + CH.next * 40, .18, 'triangle', .08); colourRings();
      if (CH.next >= RP.length) { const t = CH.t, f = S(); endChallenge(); f.best.jet = Math.min(f.best.jet || 999, t); if (t < 75) { award('jet', `${t.toFixed(1)} s${t < GOLD_T ? ' · GOLD!' : ''}`); X.earn && X.earn(t < GOLD_T ? 250 : 150, t < GOLD_T ? 'Ring Run gold' : 'Ring Run'); if (t < GOLD_T) f.best.jetGold = 1; } else X.toast(`All 13 rings in ${t.toFixed(1)} s. Under 75 s for the badge!`); }
    }
    if (CH && CH.t > 240) endChallenge('Ring Run timed out. Try again from the board.');
  }
}
function challengeLine(v) {
  if (!CH) return '';
  const tm = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  if (CH.id === 'tank') return `<b>Tank School ${CH.hits}/10 · ${Math.max(0, TANK_T - CH.t).toFixed(0)} s</b> · `;
  if (CH.id === 'heli') { const c = v.cargo; const left = CRATES.filter(q => !CH.done[q.id]).length; let s = `<b>Delivery ${3 - left}/3 · ${tm(Math.max(0, HELI_T - CH.t))}</b> · `; if (c) { const d = DEST()[c.id]; s += `${c.what} → ${c.to} ${Math.round(Math.hypot(d.x - v.pos.x, d.z - v.pos.z))} m · `; } else s += 'hover over a crate by the helipads · '; return s; }
  if (CH.id === 'jet') return `<b>Ring ${Math.min(CH.next + 1, 13)}/13 · ${CH.go ? tm(CH.t) : 'fly through the first ring'}</b> · `;
  if (CH.id === 'bomb') { const f = S(); let best = null, bd = 1e9; for (const m of MU) { if (f.murals[m.i] >= 3) continue; const d = Math.hypot(m.pos.x - v.pos.x, m.pos.z - v.pos.z); if (d < bd) { bd = d; best = m; } } return `<b>Murals ${f.murals.filter(n => n >= 3).length}/5</b>${best ? ` · next: ${best.kind} ${Math.round(bd)} m` : ''} · `; }
  return '';
}

// ================= riding: prompts and hooks =================
function onBoard(v) { if (CH && CH.v !== v && CH.id !== 'bomb') endChallenge(); if (v.type === 'bomber' && !CH) CH = { id: 'bomb', t: 0, v, quiet: true }; else if (CH && CH.id === 'bomb') CH.v = v; }
function onLeave(v) { if (CH && CH.id === 'bomb' && CH.v === v) { CH = null; } sight.visible = false; beam.visible = false; }
function afterRide(v, dt) {
  if (v.type === 'bomber') {   // bomb-sight ring: where a bomb dropped now would land
    const gh = X.groundHeight(v.pos.x, v.pos.z), h = Math.max(1, v.pos.y - 2 - gh), t = Math.sqrt(2 * h / 9.8);
    const x = v.pos.x + Math.sin(v.heading) * v.speed * t, z = v.pos.z + Math.cos(v.heading) * v.speed * t;
    sight.visible = !v.takeoff && !v.land; sight.position.set(x, X.groundHeight(x, z) + .3, z); sight.scale.setScalar(1 + h / 300);
  }
}
function ridePrompt(v) {
  const k = s => `<kbd>${s}</kbd>`, base = s => `<span class="pbase">${s}</span>`;
  const cl = challengeLine(v);
  if (v.takeoff) return `${cl}Taking off… hands off the stick, cadet`;
  if (v.land) return `${cl}Landing… ${v.name} is bringing you in`;
  if (v.type === 'jet') return `${cl}${k('E')}Eject` + base(`${k('A')}${k('D')}Turn ${k('Space')}Climb ${k('C')}Dive ${k('W')}${k('S')}Speed ${k('F')}Confetti ${k('Q')}Smoke ${k('Z')}Roll ${k('X')}Loop ${k('R')}Land`);
  if (v.type === 'bomber') return `${cl}${k('E')}Bail out · ${v.rack > 0 ? `${v.rack}/12 bombs` : 'reloading…'}` + base(`${k('A')}${k('D')}Turn ${k('Space')}${k('C')}Climb/dive ${k('W')}${k('S')}Speed ${k('F')}Glitter bomb ${k('Q')}Rainbow ${k('R')}Land`);
  if (v.type === 'tank') return `${cl}${k('E')}Hop out` + base(`${k('W')}${k('S')}Drive ${k('A')}${k('D')}Turn ${k('Mouse')}Aim ${k('F')}Paint ${k('Space')}Party poppers ${k('H')}Horn`);
  const agl = v.pos.y - X.carFloor(v.pos.x, v.pos.z);
  return `${cl}${k('E')}${agl > 2.5 ? 'Jump out' : 'Hop out'}${v.cargo ? ' · carrying ' + v.cargo.what : ''}` + base(`${k('W')}${k('S')}Fly ${k('Shift')}Fast ${k('A')}${k('D')}Turn ${k('Space')}Up ${k('C')}Down ${k('F')}${v.cargo ? 'Drop crate' : v.type === 'heli' ? 'Water balloon' : 'Bubbles'}`);
}

// ================= the flyby =================
const FB = { on: false, t: 0, c: new THREE.Vector3(), dir: 0, y: 120, len: 3200, sp: 170 };
export function flyby(at, heading) {
  if (!flybyJets.length || FB.on) return false;
  const c = at || X.focusPos(); FB.c.set(c.x, 0, c.z); FB.y = X.groundHeight(c.x, c.z) + 120; FB.dir = heading == null ? X.camYaw + PI + R(-.6, .6) : heading; FB.t = 0; FB.on = true;
  X.toast('Three Glitter Eagles roar over trailing rainbow smoke. They came from the 7 o’clock corner…');
  return true;
}
const FBC = [[0xff3b3b, 0xff9a2e], [0xffe53b, 0x3bd36b], [0x3b9dff, 0x9b6bff]];
function updateFlyby(dt) {
  if (!FB.on) return;
  FB.t += dt; const s = -FB.len / 2 + FB.t * FB.sp, dx = Math.sin(FB.dir), dz = Math.cos(FB.dir), sx = Math.cos(FB.dir), sz = -Math.sin(FB.dir);
  const offs = [[0, 0], [-28, 22], [-28, -22]];
  flybyJets.forEach((m, i) => {
    const [back, side] = offs[i]; m.g.visible = true; m.g.position.set(FB.c.x + dx * (s + back) + sx * side, FB.y, FB.c.z + dz * (s + back) + sz * side); m.g.rotation.set(0, FB.dir, 0);
    m.flame.visible = true; m.acc = (m.acc || 0) + dt * 22;
    while (m.acc >= 1) { m.acc -= 1; for (let j = 0; j < 2; j++) { m.g.updateMatrixWorld(true); _a.copy(m.tips[j]).applyMatrix4(m.g.matrixWorld); smoke(_a.x, _a.y, _a.z, FBC[i][(side > 0) === (j === 0) ? 0 : 1], 9); } }
  });
  if (s > FB.len / 2) { FB.on = false; for (const m of flybyJets) m.g.visible = false; }
}

// ================= every frame =================
let nightK = 0, lastHour = -1;
export function update(dt) {
  if (!X || !fleet) return;
  if (X.state.story !== muStory) redrawMurals();
  canvasUpdate(dt);
  const P = X.P, f = X.focusPos(), near = Math.hypot(f.x - F0.x, f.z - F0.z) < 1100;
  FV.update(dt);
  smClock += dt; smPts.material.uniforms.uTime.value = smClock;
  { const h = X.renderer.getDrawingBufferSize(_bs).y; smPts.material.uniforms.uScale.value = h / (2 * Math.tan(X.camera.fov * PI / 360)); }
  updateProjectiles(dt); updateConfetti(dt); updateBubbles(dt); updateFlyby(dt); updateChallenge(dt); updateCannon(dt); updateCargo(dt);   // cargo always: the drops are far from the fort
  if (near) {
    updateRange(dt);
    const t = performance.now() * .001;
    if (DYN.radar) DYN.radar.rotation.y = t * 1.4;
    if (DYN.beacon) DYN.beacon.scale.setScalar(.35 + .75 * SAFE.pulse(t, .7, .3));
    if (DYN.flag) { const a = DYN.flag.geometry.attributes.position, b = DYN.flagBase; for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 1.3 - t * 4) * .35 * (x / 4.4); } a.needsUpdate = true; DYN.flag.rotation.y = ROT + PI / 2 + Math.sin(t * .3) * .2; }
    if (general && Math.hypot(general.g.position.x - f.x, general.g.position.z - f.z) < 120) X.animPerson(general, 'idle', dt, 0);
    if (H51.open) { H51.k = Math.min(1, H51.k + dt / 3); H51.door.scale.y = 1 - H51.k * .9; H51.door.position.y = 4 + H51.k * 3.6; H51.alien.position.y = Math.abs(Math.sin(t * 4.1)) * .12; H51.ufo.position.y = 3.5 + Math.sin(t * 1.7) * .5; H51.ufo.rotation.y = t * 1.2; H51.glow.material.opacity = .15 + .6 * SAFE.wave(t, .95); }
    else H51.glow.material.opacity = .25 + .12 * Math.sin(t * 1.3) + .2 * nightK;
    for (const c of CRATES) if (c.st !== 'hung' && c.st !== 'fall') c.g.visible = c.st !== 'gone';
  }
  if (bubble && (bubbleT -= dt) <= 0) { general.g.remove(bubble); bubble.material.map && bubble.material.map.dispose(); bubble.material.dispose(); bubble = null; }
  // signs glow a little brighter at night
  nightK = X.night || 0; FV.night(nightK); NIGHT.sign.emissiveIntensity = .18 + nightK * .45; if (NIGHT.canvas) NIGHT.canvas.emissiveIntensity = .1 + nightK * .25;
  mats().glow.color.setScalar(1 + nightK * 1.4);
  for (const m of MU) m.mesh.material.emissiveIntensity = .06 + nightK * .3;
  // 7 PM: the flyby crosses the Man if Phoenix is close
  const day = Math.floor(X.state.time / 24), hr = X.state.time % 24, fs = S();
  if (hr >= 19 && hr < 19.5 && fs.flyDay !== day && Math.hypot(P.pos.x, P.pos.z) < 700 && X.state.started) { fs.flyDay = day; flyby(X.MAN, R(0, TAU)); }
  if (fs.flyCool > 0) fs.flyCool = Math.max(0, fs.flyCool - dt);
  void lastHour;
}
function updateBubbles(dt) {
  let any = false;
  for (let i = 0; i < BB_N; i++) {
    const b = BB[i]; if (!b.on) continue; any = true; b.t += dt;
    const d = Math.exp(-dt * .6); b.vx *= d; b.vz *= d; b.x += (b.vx + Math.sin(b.t * 1.3 + b.ph) * 1.2) * dt; b.z += (b.vz + Math.cos(b.t * 1.1 + b.ph) * 1.2) * dt; b.y += b.vy * dt;
    const gh = X.groundHeight(b.x, b.z);
    if (b.y - b.r < gh || b.t > 22) { b.on = false; bbMesh.setMatrixAt(i, _m4.makeScale(0, 0, 0)); confetti(b.x, Math.max(gh + .5, b.y), b.z, 26, 6); X.sfx.tone(900 + R(0, 400), .06, 'sine', .04); cheer(b.x, b.z, 12); stun(b.x, b.z, 6); continue; }
    const w = 1 + Math.sin(b.t * 5 + b.ph) * .05; _m4.compose(_v.set(b.x, b.y, b.z), _q.identity(), _s.set(b.r * w, b.r / w, b.r * w)); bbMesh.setMatrixAt(i, _m4);
  }
  if (any || bbMesh.userData.dirty) { bbMesh.instanceMatrix.needsUpdate = true; bbMesh.userData.dirty = any; }
}

// ================= on foot: what E does here =================
function nearThing() {
  const P = X.P; if (P.ride || P.vehicle || P.flying || P.sky || P.hidden || !fleet) return null;
  const p = P.pos, d = q => Math.hypot(q.x - p.x, q.z - p.z);
  if (Math.hypot(p.x - F0.x, p.z - F0.z) > 800 && d(LOOS[1].pos) > 8) {   // far from the fort: only a vehicle Phoenix left out there
    for (const v of fleet) if (v.st === 'left' && Math.abs(v.pos.y - p.y) < 3 && d(v.pos) < v.r + 2.5) return { k: 'veh', v };
    return null;
  }
  for (const l of LOOS) if (l.front && d(l.front) < 2.2) return { k: 'loo', l };
  if (general && d(general.g.position) < 4.2) return { k: 'general' };
  for (const b of DYN.boards) if (d(b.pos) < 3.2) return { k: 'board', b };
  if (DYN.cannon && d(DYN.cannon.pos) < 4.2 && !CAN.on) return { k: 'cannon' };
  // a helicopter left hovering low or on a roof is boarded where it is (same height test as far from the fort)
  let best = null, bd = 1e9; for (const v of fleet) { if (v.st === 'ride' || v.st === 'auto' || (v.pos.y > 1.5 && !(v.st === 'left' && Math.abs(v.pos.y - p.y) < 3))) continue; const dd = d(v.pos); if (dd < v.r + 2.5 && dd < bd) { bd = dd; best = v; } }
  if (best) return { k: 'veh', v: best };
  return null;
}
export function prompt() {
  const t = X && nearThing(); if (!t) return '';
  const stars = X.wantedStars() > 0, no = 'No badge flights while Rangers are after you. But the jets are free to take!', noVeh = 'Rangers are after you: the General only lends out jets. Take one and get away!';
  if (t.k === 'loo') return '<kbd>E</kbd>Flush yourself through the Blue Loo';
  if (t.k === 'general') return '<kbd>E</kbd>Talk to General Glitter';
  if (t.k === 'board') { const f = S(); return stars ? no : `<kbd>E</kbd>Start ${BADGE[t.b.id]}${f.badges[t.b.id] ? ' · badge earned ✓' : ''}${t.b.id === 'jet' && f.best.jet ? ` · best ${f.best.jet.toFixed(1)} s` : ''}`; }
  if (t.k === 'cannon') return '<kbd>E</kbd>Climb into the Homeward Cannon · fires you home to camp';
  if (t.k === 'veh') return stars && t.v.type !== 'jet' ? noVeh : `<kbd>E</kbd>${FV.verb(t.v)} ${FV.label(t.v)}`;
  return '';
}
export function interact() {
  const t = X && nearThing(); if (!t) return false;
  if (t.k === 'loo') { flush(t.l); return true; }
  if (t.k === 'general') { const f = S(); if (!f.met) { f.met = true; say('Keys are in them, cadet. Bring them back sparkly.'); X.toast('General Glitter: “Jets, choppers, bombers, tanks. All free. All paint. Badge boards are by each area if you want a challenge.”'); X.saveGame && X.saveGame(); } else { const left = ['tank', 'heli', 'jet', 'bomb'].filter(b => !f.badges[b]); say(f.wing ? 'Wing Commander on deck! Ten-hut!' : left.length ? GENERAL_LINES[1 + ['tank', 'heli', 'jet', 'bomb'].indexOf(pick(left))] : pick(GENERAL_LINES)); } X.sfx.chime(); return true; }
  if (X.wantedStars() > 0 && (t.k === 'board' || (t.k === 'veh' && t.v.type !== 'jet'))) { X.toast('Rangers are after you! The General only lends out jets for a getaway.'); X.sfx.fail && X.sfx.fail(); return true; }
  if (t.k === 'board') { startChallenge(t.b.id); return true; }
  if (t.k === 'cannon') { cannonIn(); return true; }
  if (t.k === 'veh') { if (CH && CH.v !== t.v && CH.id !== 'bomb') endChallenge(); const run = X.wantedStars() > 0; if (FV.board(t.v) && run) say('A getaway? I saw nothing, cadet. GO GO GO!'); return true; }
  return false;
}
export function key(code) {
  const P = X && X.P; if (!P || !P.ride) return false;
  if (P.ride.cannon) return /^(KeyF|KeyQ|KeyR|KeyZ|KeyX|KeyC|KeyG|KeyH|Digit[0-9])$/.test(code);
  const v = FV.cur; if (!v || P.ride.v !== v) return false;
  if (code === 'KeyQ') { if (v.type === 'jet' || v.type === 'bomber') { v.smokeOn = !v.smokeOn; X.floatText(v.smokeOn ? 'Smoke on' : 'Smoke off'); } return true; }
  if (code === 'KeyR') { if (!FV.returnToBase(v)) X.floatText('Fly it home yourself, cadet'); return true; }
  if (code === 'KeyZ') { FV.trick(v, 'roll'); return true; }
  if (code === 'KeyX') { FV.trick(v, 'loop'); return true; }
  if (code === 'KeyH') { X.sfx.tone(v.type === 'tank' ? 70 : 110, .7, 'sawtooth', .12); X.sfx.tone(v.type === 'tank' ? 105 : 165, .7, 'square', .05); cheer(v.pos.x, v.pos.z, 20); return true; }
  return /^(KeyF|KeyC|KeyG|Digit[0-9])$/.test(code);
}
// the engine hum, through game.js's audio.engine oscillators
export function engine() {
  const v = FV.cur;
  if (v && X.P.ride && X.P.ride.v === v) {
    if (v.type === 'jet') return { g: .085, f: 55 + v.speed * .35 };
    if (v.type === 'bomber') return { g: .08, f: 38 + v.speed * .25 };
    if (v.type === 'tank') return { g: .06, f: 30 + Math.abs(v.speed) * 2 };
    return { g: .07, f: 24 + v.rotor * .8 };
  }
  if (FB.on && flybyJets[0]) { const d = flybyJets[0].g.position.distanceTo(X.camera.position); if (d < 1400) return { g: clamp(1 - d / 1400, 0, 1) * .11, f: 70 + (1 - d / 1400) * 40 }; }
  return null;
}
export function places() { return [{ id: 'fort', name: 'Fort Confetti', icon: '🎖️', col: '#ff4fa8', pos: local(0, 128), sub: 'jets, helicopters, bombers, tanks' }]; }

// ================= the Homeward Cannon =================
const CAN = { on: false, t: 0, n: 0 };
// 8 s of carried speed (the design) overshoots camp by ~300 m once the glider has glided its last 230 m: 5.6 s lands on camp
export let CANNON_KEEP = 5.6; export function _setKeep(k) { CANNON_KEEP = k; }
function cannonIn() {
  const P = X.P, C = DYN.cannon; X.holster(); CAN.on = true; CAN.t = 0; CAN.n = 4;
  X.player.g.visible = false; P.sitting = P.dancing = false; P.vel.set(0, 0, 0);
  const ride = { big: true, cannon: true, stand: true, heading: C.heading, dist: 16, pos: P.pos, t: 0,
    update(dt) { P.pos.set(C.pos.x, 3, C.pos.z); },
    prompt: () => `The Homeward Cannon is aimed at camp… ${CAN.n > 3 ? 'get comfy' : CAN.n} · <kbd>E</kbd>Climb out`,
    exit() { if (X.P.ride === ride) X.P.ride = null; CAN.on = false; X.player.g.visible = true; X.P.pos.set(C.pos.x + Math.cos(C.heading) * 4, 0, C.pos.z - Math.sin(C.heading) * 4); X.P.onGround = true; } };
  CAN.ride = ride; P.ride = ride; X.setCam(C.heading + PI, .35);
  X.toast('Phoenix squeezes into the Homeward Cannon. Next stop: camp!'); X.sfx.tone(300, .3, 'triangle', .06);
}
function updateCannon(dt) {
  if (!CAN.on) return; const P = X.P;
  if (P.ride !== CAN.ride) { CAN.on = false; return; }
  CAN.t += dt; const n = 4 - Math.floor(CAN.t);
  if (n !== CAN.n && n >= 1 && n <= 3) { CAN.n = n; X.stuntText(String(n), 'Homeward Cannon'); X.sfx.tone(440 + (3 - n) * 110, .2, 'square', .06); }
  if (CAN.t >= 4) {
    const C = DYN.cannon, dx = Math.sin(C.heading), dz = Math.cos(C.heading);
    P.ride = null; CAN.on = false; X.player.g.visible = true; P.onGround = false; P.flying = false;
    P.pos.set(C.pos.x + dx * 7, 7.5, C.pos.z + dz * 7);
    P.sky = { vel: new THREE.Vector3(dx * 120, 80, dz * 120), keep: CANNON_KEEP, kx: dx * 120, kz: dz * 120, launch: true, heading: C.heading, canopy: null, t: 0, top: P.pos.y };
    X.stuntText('BOOM!', 'Next stop: camp'); X.sfx.boom && X.sfx.boom(); X.W.shake = Math.max(X.W.shake || 0, 1.2);
    confetti(P.pos.x, P.pos.y, P.pos.z, 120, 16); for (let i = 0; i < 6; i++) X.emitPuff(C.pos.x + R(-3, 3), C.pos.z + R(-3, 3), 3, .5);
    X.state.stats.cannon = (X.state.stats.cannon || 0) + 1;
  }
}

// ================= the Blue Loos =================
let looCool = 0;
function flush(from) {
  const now = performance.now(); if (now - looCool < 2500) return; looCool = now;
  const to = LOOS[from === LOOS[0] ? 1 : 0], P = X.P;
  X.sfx.tone(700, .5, 'sine', .07); setTimeout(() => X.sfx.tone(260, .6, 'sine', .07), 120); setTimeout(() => X.sfx.tone(120, .5, 'triangle', .08), 300);
  confetti(from.front.x, 1.5, from.front.z, 40, 6, [0x1f6dff, 0x46f1ff, 0xffffff]);
  X.flash && X.flash();
  P.pos.set(to.front.x, 0, to.front.z); X.collide(P.pos, .45); P.pos.y = X.groundHeight(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true;
  P.heading = to.face; X.player.g.rotation.set(0, P.heading, 0); X.setCam(P.heading + PI, null);
  confetti(to.front.x, 1.5, to.front.z, 60, 7, [0x1f6dff, 0x46f1ff, 0xffffff]);
  X.stuntText('Whoosh!', to === LOOS[1] ? 'Out of the Blue Loo at camp' : 'Out of the Blue Loo at Fort Confetti');
  X.state.stats.loos = (X.state.stats.loos || 0) + 1;
}

// ================= the phone =================
export function phoneCard() {
  if (!X) return ''; const f = S(), b = ['tank', 'heli', 'jet', 'bomb'];
  const got = b.filter(x => f.badges[x]).length;
  let h = `<div class="ph-card${f.wing ? ' on' : ''}"><span class="meta">Fort Confetti · 7:12 corner${f.wing ? ' · Wing Commander' : ` · ${got} of 4 badges`}</span><h4>The Glitter Wing</h4><p>Jets, helicopters, bombers and tanks that fire paint, glitter, confetti and bubbles. Badges: ${b.map(x => `${BADGE[x]} ${f.badges[x] ? '✓' : '·'}`).join(', ')}.</p><button data-act="ft-way">Directions to Fort Confetti</button>`;
  if (f.wing) h += ` <button data-act="ft-flyby" ${f.flyCool > 0 || FB.on ? 'disabled' : ''}>${f.flyCool > 0 ? `Flyby ready in ${Math.ceil(f.flyCool)} s` : 'Call a flyby'}</button>`;
  return h + '</div>';
}
export function phoneAct(act) {
  if (act === 'ft-way') { X.go && X.go(Object.assign({ r: 14 }, places()[0])); return; }
  if (act === 'ft-flyby') { const f = S(); if (!f.wing || f.flyCool > 0) return; if (flyby()) f.flyCool = 60; }
}
// the phone's Rides tab: any jet comes to Phoenix wherever he is, stars or no stars
export const jets = () => fleet ? fleet.filter(v => v.type === 'jet') : [];
export function callJet(i, at) {
  const v = jets()[i]; if (!v || X.P.ride) return false;
  if (v.st !== 'park') FV.sendHome(v);
  return FV.board(v, at);
}
export const OUTFIT = { id: 'wing', name: 'Wing Commander', need: 0, unlock: 'wings', how: 'Earn all four Fort Confetti badges', o: { kind: 'knight', body: 0xff8cc6, cape: 0x2ec4b6, hat: 0xffd23f, neon: 0xff4fa8 } };

// for the offscreen tests
export const _dbg = { F0, local, toLocal, fleet: () => fleet, FV, CH: () => CH, startChallenge, award, CV, TG, BL, CRATES, MU, RP, H51, CAN, LOOS, DYN, FB, PJ, S };
