// Phoenix in the Dusty City — the Giant City: everything past Walk-in Camping.
// Fourteen more rings of streets (Gypsum to Twilight) all the way around, walk-in tents to bring the whole city to exactly 28,000, plazas with
// clubs, shops and rides, the Dust Rail that circles the city, and big strange things out on the deep playa.
//
// How 27,000+ tents fit in memory and on the screen: a tent here is only a row of numbers (which model, where, which way, what color).
//   near Phoenix   the real furnished tents, drawn with instancing from about twenty models ("kits")
//   farther away   one simple merged mesh per 90 m tile, so the skyline still shows every single tent
//   collision      worked out on demand for the 10 m squares somebody walks through (obs), and then remembered
// The old city is not touched: this module has its own random numbers, and game.js only asks it about places past 620 m.
// game.js calls build(ctx) in buildWorld, update(dt) every frame, lod() before drawing, and the small helpers below.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as MID from './playa.js?v=10';
import * as LAN from './gfx/lanterns.js?v=5';
import { soft } from './gfx/air.js?v=8';
import { thinning } from './gfx/thin.js?v=8';
import * as KIT from './gfx/campkit.js?v=6';
import * as FIRE from './gfx/fire.js?v=6';
import * as BT from './gfx/batch.js?v=9';
import { edge as lakeEdge } from './lake.js?v=9';   // Oasis Lake (lake.js): no tents, lamps or props on the lake and its beach   // the places between the Temple and the first ring

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const fmt = n => Math.round(n).toLocaleString('en-US');
const clockPos = (h, r) => { const t = h / 12 * TAU; return new THREE.Vector3(Math.sin(t) * r, 0, -Math.cos(t) * r); };
const clockOf = (x, z) => { let t = Math.atan2(x, -z); if (t < 0) t += TAU; return t / TAU * 12; };

// ================= layout =================
export const TOTAL = 28000;                         // every tent in the city, old and new
const FIRST = 20000;                                // the ones that were there before the rings closed at the top. Saved games count on their numbers: keep them
export const STREETS = [['Gypsum', 650], ['Halo', 702], ['Indigo', 754], ['Jubilee', 806], ['Kismet', 858], ['Lantern', 910], ['Mirage', 962],
  ['Nomad', 1014], ['Oasis', 1066], ['Pilgrim', 1118], ['Quartz', 1170], ['Rhythm', 1222], ['Stardust', 1274], ['Twilight', 1326]];
export const R0 = 650, R1 = 1326, H0 = 2, H1 = 10, FENCE = 1760, SIZE = 3700;
const ROWS = [[9.2, -1], [19, 1], [33, -1], [42.8, 1]];   // tents in a block: distance from the inner street, and which way the door looks
const RUNWAY = { h0: 4.55, h1: 5.05, r: 770 };             // kept clear for planes taking off
const RAIL_R = 962, RAIL_Y = 9.6;

// The places. R = how much ground each one keeps free of tents. big: shows on the map even when zoomed far out.
const DEF = [
  { id: 'square', h: 6, r: 858, R: 64, name: 'Phoenix Square', icon: '🔥', sub: 'the golden phoenix · shops · food', hello: 'A golden phoenix as tall as a house. They built it for you. Mostly.' },
  { id: 'fair', h: 4, r: 806, R: 66, name: 'Dust Devil Fair', icon: '🎡', sub: 'Ferris wheel · carousel · trampolines', hello: 'A whole fairground in the middle of the desert. Ride the big wheel, then the carousel.' },
  { id: 'market', h: 8, r: 806, R: 60, name: 'Midnight Market', icon: '🏮', sub: 'food stalls · mystery gifts', hello: 'Rows of stalls under a thousand lanterns. Follow your nose.' },
  { id: 'alley', h: 3, r: 1066, R: 62, name: 'Neon Alley', icon: '🌈', sub: 'two night clubs, door to door', hello: 'Two clubs facing each other across a tunnel of light. Neither will turn the music down.' },
  { id: 'row', h: 9, r: 1066, R: 62, name: 'Velvet Row', icon: '🪩', sub: 'two night clubs and the biggest mirror ball', hello: 'That mirror ball is fourteen meters across. Nobody remembers how it got up there.' },
  { id: 'skate', h: 5, r: 1118, R: 62, name: 'Skate Canyon', icon: '🛹', sub: 'giant ramps · free bikes', hello: 'Grab a bike and hit the big ramp flat out. Helmets are a state of mind.' },
  { id: 'bones', h: 7, r: 1118, R: 60, name: 'The Boneyard', icon: '🦖', sub: 'a dinosaur you can walk under', hello: 'It is made of wood. Probably. It was here before the city was.' },
  { id: 'rocket', h: 2.5, r: 858, R: 48, name: 'Rocket Base', icon: '🚀', sub: 'get launched into the sky', hello: 'The launch button is big, red and not locked. Press E at the bottom of the rocket.' },
  { id: 'cove', h: 9.5, r: 858, R: 48, name: 'Pirate Cove', icon: '🏴‍☠️', sub: 'a shipwreck, a long way from any sea', hello: 'The nearest ocean is three hundred miles away. The crew is still looking for it.' },
  { id: 'harbor', h: 6, r: 1222, R: 64, name: 'Balloon Harbor', icon: '🎈', sub: 'hot-air balloon rides', hello: 'Step into the striped balloon by the dock. Jump out whenever you like.' },
  { id: 'canyon', h: 3.5, r: 1248, R: 54, name: 'Bass Canyon', icon: '🔊', sub: 'open-air stage · nights', hello: 'You can feel this stage two streets away.' },
  { id: 'lotus', h: 8.5, r: 1248, R: 54, name: 'Lotus Garden', icon: '🪷', sub: 'open-air stage · nights', hello: 'Glowing flowers taller than the tents. The music is slower here.' },
  { id: 'coaster', h: 10.95, r: 815, R: 80, name: 'The Dust Devil Express', icon: '🎢', sub: 'roller coaster with a real loop', hello: 'Arms up, wings in. Press E at the station to ride.' },
  { id: 'pyramid', h: 1.1, r: 835, R: 62, name: 'The Great Pyramid', icon: '🔺', sub: 'climb to the top', hello: 'You can walk right up the side. Somebody left something at the top.' },
  { id: 'ufo', h: .25, r: 790, R: 40, name: 'The Landing Site', icon: '🛸', sub: 'stand in the beam · a ride to the Moon', hello: 'They come for the art every year. Step into the beam: they fly you to the Moon.' },
  { id: 'henge', h: 11.6, r: 1120, R: 44, name: 'The Stone Circle', icon: '🗿', sub: 'older than the festival', hello: 'The stones hum a little at night. Nobody has been brave enough to ask why.' },
  { id: 'light', h: 12, r: 1290, R: 34, name: 'The Lighthouse', icon: '🗼', sub: 'guides ships through the dust', hello: 'In ten years it has not lost a single ship.' },
  { id: 'maze', h: 10.4, r: 1130, R: 56, name: 'The Dust Maze', icon: '🌀', sub: 'something shiny in the middle', hello: 'Right hand on the wall and keep walking. Flying over it is cheating. Nobody is checking.' },
  { id: 'chess', h: 1.6, r: 1130, R: 44, name: 'The Giant Chessboard', icon: '♟️', sub: 'white to move, since 1998', hello: 'The same game has been going on for years. It is still the opening.' },
  { id: 'duck', h: .75, r: 1150, R: 26, name: 'The Duck', icon: '🦆', sub: 'it is a very big duck', hello: 'Quack.' },
];
export const PLACES = DEF.concat(MID.DEF.map(d => Object.assign({ mid: true }, d))).map(d => { const p = clockPos(d.h, d.r), rot = Math.atan2(-p.x, -p.z); return Object.assign({}, d, { x: p.x, z: p.z, pos: p, rot, c: Math.cos(rot), s: Math.sin(rot) }); });
const PL = {}; for (const p of PLACES) PL[p.id] = p;
// local coordinates of a place: +Z looks at the Man
const at = (p, lx, lz) => new THREE.Vector3(p.x + lx * p.c + lz * p.s, 0, p.z - lx * p.s + lz * p.c);
const rotAt = (p, ry) => p.rot + ry;
// a spot on the rim of a plaza, facing its middle
function rim(id, deg, dist) { const p = PL[id], a = deg / 360 * TAU, q = at(p, Math.sin(a) * dist, Math.cos(a) * dist); return { pos: q, rot: Math.atan2(p.x - q.x, p.z - q.z) }; }

// walk-in shops (built by shops.js): new branches of the Blaster Shop and the food places
export const SHOPS = [
  { id: 'blaster2', theme: 'blaster', name: 'Blaster Shop · Phoenix Square', ...rim('square', 180, 46) },
  { id: 'flapjack2', theme: 'flapjack', name: 'Flapjack Shack Two', ...rim('square', 118, 44) },
  { id: 'noodle2', theme: 'noodle', name: 'Noodle Nebula Two', ...rim('square', 242, 44) },
  { id: 'popsicle2', theme: 'popsicle', name: 'Popsicle Fairground', ...rim('fair', 60, 50) },
  { id: 'pickle2', theme: 'pickle', name: 'Pickle Palace East', ...rim('market', 180, 44) },
  { id: 'grilled2', theme: 'grilled', name: 'Grilled Cheese Harbor', ...rim('harbor', 125, 48) },
  { id: 'blaster3', theme: 'blaster', name: 'Blaster Shop · Balloon Harbor', ...rim('harbor', 235, 47) },
  { id: 'blaster4', theme: 'blaster', name: 'Blaster Shop · Tumbleweed Town', ...rim('town', 180, 34) },
];
// night clubs (built by clubs.js)
export const CLUBS = [
  { name: 'Electric Cactus', station: 1, style: 0, wall: 0x16382c, colors: [0xb4ff39, 0x2ee59d, 0x46f1ff], sub: 'night club · techno, always open', hello: 'Everything in here glows green, including the bouncer.', ...rim('alley', 90, 36) },
  { name: 'Ultraviolet', station: 0, style: 0, wall: 0x2a1250, colors: [0x9b6bff, 0xff4fa8, 0x46f1ff], sub: 'night club · deep house, always open', hello: 'Deep house and deeper purple. Press G to dance.', ...rim('alley', 270, 36) },
  { name: 'The Golden Hour', station: 3, style: 1, wall: 0x7a4a12, colors: [0xffd23f, 0xff9a1f, 0xff4fa8], sub: 'night club · disco, always open', hello: 'It is always sunset in here.', ...rim('row', 90, 36) },
  { name: 'Midnight Mermaid', station: 2, style: 1, wall: 0x0e3a4a, colors: [0x46f1ff, 0x2ee59d, 0x9b6bff], sub: 'night club · slow and dreamy, always open', hello: 'An underwater disco, in a desert. The decks are yours if you want them.', ...rim('row', 270, 36) },
  { name: 'Club Ember', station: 1, style: 0, wall: 0x4a1410, colors: [0xff3b2e, 0xff9a1f, 0xffd23f], sub: 'night club · techno, always open', hello: 'Named after somebody you know. It is warm in here.', ...rim('square', 300, 42) },
  { name: 'The Dusty Rhino', station: 3, style: 1, wall: 0x45454f, colors: [0xff6b35, 0xb4ff39, 0xffd23f], sub: 'night club · funk, always open', hello: 'Loud, sweaty and very friendly. Mind the horn.', ...rim('harbor', 300, 43) },
  { name: 'Cloud Nine', near: true, station: 2, style: 0, wall: 0x1c3a6a, colors: [0x46f1ff, 0xffffff, 0x9b6bff], sub: 'night club · cruising altitude, always open', hello: 'Please return your seat to the upright position and dance.', ...rim('jet', 62, 31) },
];
// open-air stages (built by buildSoundCamps in game.js)
export const STAGES = [
  { name: 'Bass Canyon', pos: at(PL.canyon, 0, -18), station: 1, colors: [0xff3b2e, 0xffd23f, 0xff4fa8], hours: [18, 7] },
  { name: 'Lotus Garden', pos: at(PL.lotus, 0, -18), station: 2, colors: [0xff4fa8, 0x9b6bff, 0x46f1ff], hours: [18, 7] },
];
// food stalls: a counter with a striped roof. E buys and eats, water is free, like at every food place
const KIOSKS = [
  { id: 'taco', name: 'Taco Comet', dish: 'comet taco', heal: 2, price: 35, icon: '🌮', fg: '#ffd23f', bg: '#3a1408', a: 0xff6b35, b: 0xfff2c0, line: 'It leaves a trail. Of salsa.', ...rim('market', 45, 27) },
  { id: 'donut', name: 'Dusty Donuts', dish: 'dusty donut', heal: 1, price: 12, icon: '🍩', fg: '#ff9ed0', bg: '#2a0a1c', a: 0xff4fa8, b: 0xffffff, line: 'That is powdered sugar. Mostly.', ...rim('market', 90, 27) },
  { id: 'coffee', name: 'Lava Coffee', dish: 'cup of lava', heal: 1, price: 8, icon: '☕', fg: '#ffb35a', bg: '#1c0f06', a: 0x6d3812, b: 0xffb35a, line: 'You can hear colors now.', ...rim('market', 270, 27) },
  { id: 'pizza', name: 'Pizza Planet Nine', dish: 'slice of the ninth planet', heal: 2, price: 30, icon: '🍕', fg: '#ff6b4a', bg: '#2a0c06', a: 0xd7263d, b: 0xffe9b0, line: 'Out of this world, and folded in half.', ...rim('market', 315, 27) },
  { id: 'churro', name: 'Churro Cloud', dish: 'churro', heal: 1, price: 15, icon: '🥨', fg: '#ffe1a8', bg: '#3a220a', a: 0xe8a020, b: 0xffffff, line: 'Crunchy, warm, gone in three bites.', ...rim('fair', 300, 50) },
  { id: 'cotton', name: 'Cotton Candy Nebula', dish: 'cloud on a stick', heal: 1, price: 10, icon: '🍬', fg: '#8fe4ff', bg: '#0c2233', a: 0x7fdcff, b: 0xff8cc6, line: 'Like eating a cloud that loves you.', ...rim('fair', 150, 50) },
  { id: 'bones', name: 'Bone Broth Bar', dish: 'mug of broth', heal: 2, price: 25, icon: '🍖', fg: '#f1ece1', bg: '#231d15', a: 0xe6dcc3, b: 0x8a5a30, line: 'Not made from the dinosaur. They checked.', ...rim('bones', 140, 44) },
  { id: 'rum', name: 'The Dry Dock', dish: 'fish that never saw water', heal: 2, price: 28, icon: '🐟', fg: '#9fd8ff', bg: '#0a1f33', a: 0x2b6cb0, b: 0xffffff, line: 'Caught fresh in a freezer truck.', ...rim('cove', 150, 36) },
  { id: 'shake', name: 'Canyon Shakes', dish: 'milkshake', heal: 1, price: 14, icon: '🥤', fg: '#ffb0dc', bg: '#2a0a1c', a: 0xff8cc6, b: 0xffffff, line: 'The bass shakes it for you.', ...rim('canyon', 70, 40) },
  { id: 'tea', name: 'Lotus Tea House', dish: 'pot of lotus tea', heal: 2, price: 22, icon: '🍵', fg: '#b4ff8a', bg: '#0f2a10', a: 0x2f8e70, b: 0xfff2c0, line: 'Everything slows down. In a good way.', ...rim('lotus', 290, 40) },
];
const MID_KIOSKS = [
  { id: 'popcorn', name: 'Popcorn Palace', dish: 'bucket of popcorn', heal: 1, price: 10, icon: '🍿', fg: '#ffd23f', bg: '#5a0c14', a: 0xd7263d, b: 0xffffff, line: 'One bucket is never enough. Two is too many.', ...rim('drive', 75, 37) },
  { id: 'coco', name: 'Coconut Corner', dish: 'fresh coconut', heal: 2, price: 18, icon: '🥥', fg: '#b4ff8a', bg: '#12301c', a: 0x2f8e70, b: 0xfff2c0, line: 'Picked this morning. By a very tall camel.', ...rim('oasis', 62, 39) },
  { id: 'beans', name: 'Cowboy Beans', dish: 'bowl of beans', heal: 2, price: 16, icon: '🫘', fg: '#ffb35a', bg: '#2a1408', a: 0x9a5a2a, b: 0xffe1a8, line: 'Beans again. Nobody complains twice.', ...rim('town', 95, 37) },
  { id: 'shroom', name: 'Toadstool Soup', dish: 'glowing soup', heal: 2, price: 20, icon: '🍲', fg: '#d9b0ff', bg: '#1c1030', a: 0x9b6bff, b: 0xf2e6d0, line: 'It is supposed to glow. Probably.', ...rim('mush', 28, 39) },
];
const STATIONS = [[2.5, 'Rocket Base'], [3, 'Neon Alley'], [4, 'Dust Devil Fair'], [5, 'Skate Canyon'], [6, 'Phoenix Square'], [7, 'The Boneyard'], [8, 'Midnight Market'], [9, 'Velvet Row'], [9.5, 'Pirate Cove'], [10.8, 'Dust Devil Express'], [0, 'Midnight Crossing'], [1.2, 'The Great Pyramid']]
  .map(([h, name]) => ({ h, name, a: h / 12 * TAU, pos: clockPos(h + 10 / RAIL_R / TAU * 12, RAIL_R + 9) }));

// is this spot kept free of tents?
const LAKE_VOID = { id: 'lake', R: 0 };
function voidAt(x, z, m) {
  if (lakeEdge(x, z) > -34 - m) return LAKE_VOID;
  for (const p of PLACES) { const dx = x - p.x, dz = z - p.z, r = p.R + m; if (dx * dx + dz * dz < r * r) return p; }
  for (const s of STATIONS) { const dx = x - s.pos.x, dz = z - s.pos.z, r = 6.5 + m; if (dx * dx + dz * dz < r * r) return s; }
  return null;
}
const inRunway = (h, r, m) => r < RUNWAY.r + m && h > RUNWAY.h0 - m / r / TAU * 12 && h < RUNWAY.h1 + m / r / TAU * 12;
export function placeAt(x, z, m) { for (const p of PLACES) { const dx = x - p.x, dz = z - p.z, r = p.R + (m || 0); if (dx * dx + dz * dz < r * r) return p; } return null; }
// for the GPS: does this bit of street run into the walls of the maze?
export const walled = (a, b) => { for (let i = 0; i <= 12; i++) if (Math.hypot(a.x + (b.x - a.x) * i / 12 - PL.maze.x, a.z + (b.z - a.z) * i / 12 - PL.maze.z) < PL.maze.R - 4) return true; return false; };
// for the GPS: can you not walk here? (inside a block of tents)
export function blocked(x, z) {
  const r = Math.hypot(x, z); if (r < R0 + 4 || r > R1 - 4) return false;
  if (lakeEdge(x, z) > -34) return false;   // the lake and its beach are open ground (and water)
  const h = clockOf(x, z);
  const k = (r - R0) / 52; if (Math.abs(k - Math.round(k)) * 52 < 5) return false;
  const hh = Math.round(h * 2) / 2; if (Math.abs(h - hh) / 12 * TAU * r < 5) return false;
  return !inRunway(h, r, 0) && !placeAt(x, z, 0);
}
export function address(x, z) {
  const p = placeAt(x, z, 0); if (p) return p.name;
  const r = Math.hypot(x, z), h = clockOf(x, z); if (r < R0 - 8 || r > R1 + 20) return null;
  const s = STREETS[clamp(Math.round((r - R0) / 52), 0, STREETS.length - 1)]; return X.fmtClock(h) + ' & ' + s[0];
}

// ================= state =================
let X = null, G = null, M = null, mat = null, neon = null, R = null, pick = null;
const kits = [], tentKits = {}, propKits = {};
let N = 0, nTents = 0;                                     // items in all; the first nTents of them are tents
let iKit, iX, iZ, iC, iS, iCol;                            // one entry per item
const TILE = 90, tiles = new Map(), GS = 20, grid = new Map();
const gk = (ix, iz) => (ix + 200) * 1000 + (iz + 200);
const CLOTH = [0xff6b35, 0x3a74b0, 0x2f8e70, 0xe0a03a, 0x6c4a9e, 0xd7263d, 0x46a0c8, 0x9bbf3a, 0xff4fa8, 0xf2efe8, 0x2ee59d, 0xffd23f];
const CREAM = [0xffffff, 0xf6ead2, 0xe9dcc0, 0xffe2c4, 0xdfe6ea, 0xf0d8c8];
const PAL = CLOTH.concat(CREAM).map(c => new THREE.Color(c)); // dome tents use the first twelve, the canvas kinds a light tint from the rest
const dyn = [];                                            // things that move: {g, pos, far, update(t, dt, d)}
const actions = [];                                        // E spots: {pos, r, y?, prompt(), act()}

// merge a group into one geometry per material (plain colors share the game's vertex-colored materials)
// coarse = 1: every plain surface shares one material and every neon another, so a whole model is two to four draw calls
// coarse = 2: for stand-ins seen from far away; the same for plain materials the game could not merge, and faint glass is dropped
const CO = {};
function coarseMats() {
  CO.solid = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .8, metalness: .08, side: THREE.DoubleSide });
  CO.neon = X.unifiedMat(neon(0xffffff, .8)).u;
}
const _col = new THREE.Color();
// a tiny copy of a texture to read colors from: {d: pixels, flip} or null
const tinyTex = new Map(); let tc = null;
function tiny(t) {
  let o = tinyTex.get(t); if (o !== undefined) return o; o = null;
  try { if (!tc) { const c = document.createElement('canvas'); c.width = c.height = 64; tc = c.getContext('2d', { willReadFrequently: true }); } tc.clearRect(0, 0, 64, 64); tc.drawImage(t.image, 0, 0, 64, 64); const d = tc.getImageData(0, 0, 64, 64).data, f = new Float32Array(64 * 64 * 3); for (let i = 0; i < 4096; i++) { _col.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, THREE.SRGBColorSpace); f[i * 3] = _col.r; f[i * 3 + 1] = _col.g; f[i * 3 + 2] = _col.b; } o = { d: f, flip: t.flipY, t }; } catch (_) { }
  tinyTex.set(t, o); return o;
}
// the merged material for m: {u: material or null (keep m), col, tex: read the colors from this}; null = leave it out
function matFor(m, coarse) {
  const u = X.unifiedMat(m); if (!coarse) return u || { u: null };
  if (u) { if (m.userData.glow) return u; if (X.neonMats.includes(m)) return { u: CO.neon, col: _col.copy(m.emissive).multiplyScalar(Math.min(1.4, (m.userData.k || .8) / .8)).clone() }; return { u: CO.solid, col: m.color }; }
  if (coarse < 2 || !m.color) return { u: null }; const k = m.userData.k;
  if (m.vertexColors) { if (m.map || m.transparent) return { u: null }; return X.neonMats.includes(m) ? { u: CO.neon, col: m.emissive, vc: 1, k: Math.min(1.4, k / .8) } : m.userData.glow ? { u: null } : { u: CO.solid, col: m.color, vc: 1 }; }
  if (m.transparent && (m.opacity < .5 || m.blending === THREE.AdditiveBlending)) return null;
  const map = m.map || m.emissiveMap, tex = map && tiny(map); if (map && !tex) return { u: null };
  const e = m.emissive && m.emissiveIntensity > .3 && m.emissive.r + m.emissive.g + m.emissive.b > .3 && !m.userData.glow; return { u: e || m.isMeshBasicMaterial ? CO.neon : CO.solid, col: e && !m.map ? m.emissive : m.color, tex };
}
// keep = leave textures on big flat things like paintings (fewer than 60 triangles)
// A generator, so a stand-in can be made a slice at a time (farPass); it yields after each mesh. The meshes and where they sit
// are taken when it starts, so a moving group (an art car) still comes out in one piece.
// far (coarse stand-ins only): how near one is ever looked at, in metres. Parts that would be less than a pixel or two there are left
// out, as the renderer leaves them out one by one, and the rest is thinned to what can be seen from there (gfx/thin.js)
const OLD_LOOK = /[?&]look=old/.test(location.search);
// far2: a second, coarser copy (p.g2) for beyond that distance
function* flattening(group, coarse, keep, far, far2) {
  const by = new Map(), list = [];
  if (Array.isArray(group)) for (const o of group) list.push([o, o.matrixWorld]); else { group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(); group.traverseVisible(o => { if (o.isMesh) list.push([o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); }); }
  for (const [o, rel] of list) {
    if (o.isInstancedMesh || o.isSkinnedMesh || o._fused || Array.isArray(o.material) || !o.geometry) continue;
    if (far && !OLD_LOOK && !Array.isArray(group)) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < far * .0007) continue; }
    const tx = coarse > 1 && (o.material.map || o.material.emissiveMap); if (tx && !tinyTex.has(tx)) { yield 'tex'; tiny(tx); yield 'tex'; }   // reading a texture's colors is slow: a slice of its own
    let q0 = matFor(o.material, coarse); if (!q0) continue; if (keep && q0.tex && (o.geometry.index || o.geometry.attributes.position).count < 180) q0 = { u: null };
    let src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); if (!src.attributes.normal) src.computeVertexNormals();
    if (!Array.isArray(group)) src.applyMatrix4(rel);
    const u = q0.u ? q0 : null, m = u ? u.u : o.material; if (m.userData && m.userData.glow) X.glowMats.add(m);
    const vc = (!u && m.vertexColors || u && u.vc) && src.attributes.color; let b = by.get(m); if (!b) { b = { m, pos: [], nor: [], uv: [], col: [], n: 0, u: !!u || !!vc, map: !u && !!(m.map || m.emissiveMap) }; by.set(m, b); }
    const n = src.attributes.position.count, P = new Float32Array(n * 3), Q = new Float32Array(n * 3), p = src.attributes.position, q = src.attributes.normal, t = src.attributes.uv;
    for (let i = 0; i < n; i++) { P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); Q[i * 3] = q.getX(i); Q[i * 3 + 1] = q.getY(i); Q[i * 3 + 2] = q.getZ(i); if ((i & 16383) === 16383) yield; }
    b.pos.push(P); b.nor.push(Q); b.n += n;
    if (b.map) { const U = new Float32Array(n * 2); if (t) for (let i = 0; i < n; i++) { U[i * 2] = t.getX(i); U[i * 2 + 1] = t.getY(i); } b.uv.push(U); }
    if (b.u) {
      const C = new Float32Array(n * 3), X2 = u && u.tex && t ? u.tex : null, k = u ? u.k || 1 : 1, cr = (u && u.vc && u.u === CO.neon ? 1 : u ? u.col.r : 1) * k, cg = (u && u.vc && u.u === CO.neon ? 1 : u ? u.col.g : 1) * k, cb = (u && u.vc && u.u === CO.neon ? 1 : u ? u.col.b : 1) * k;
      for (let i = 0; i < n; i++) {
        let a = cr, g = cg, d = cb; if (vc) { a *= vc.getX(i); g *= vc.getY(i); d *= vc.getZ(i); }
        if (X2) { const f = i - i % 3, g3 = f + 2 < n, T = X2.t; let x = g3 ? (t.getX(f) + t.getX(f + 1) + t.getX(f + 2)) / 3 : t.getX(i), y = g3 ? (t.getY(f) + t.getY(f + 1) + t.getY(f + 2)) / 3 : t.getY(i); x = x * T.repeat.x + T.offset.x; y = y * T.repeat.y + T.offset.y; x -= Math.floor(x); y -= Math.floor(y); if (X2.flip) y = 1 - y; const e = (Math.min(63, y * 64 | 0) * 64 + Math.min(63, x * 64 | 0)) * 3; a *= X2.d[e]; g *= X2.d[e + 1]; d *= X2.d[e + 2]; }
        C[i * 3] = a; C[i * 3 + 1] = g; C[i * 3 + 2] = d; if ((i & 8191) === 8191) yield;
      }
      b.col.push(C);
    }
    yield;
  }
  const cat = a => { let n = 0; for (const x of a) n += x.length; const o = new Float32Array(n); n = 0; for (const x of a) { o.set(x, n); n += x.length; } return o; };
  const out = [];
  for (const b of by.values()) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(cat(b.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(b.nor), 3));
    if (b.map) g.setAttribute('uv', new THREE.BufferAttribute(cat(b.uv), 2)); if (b.u) g.setAttribute('color', new THREE.BufferAttribute(cat(b.col), 3));
    let g2 = null; if (far && !OLD_LOOK && !b.map && b.n > 60) { b.pos = b.nor = b.col = null; const full = g; g = yield* thinning(full, far / 1300); if (far2 > far * 1.5) { g2 = yield* thinning(full, far2 / 1300); if (g2.index.count > g.index.count * .8) g2 = null; } }
    else if (far2 && !OLD_LOOK && b.map && b.n > 600) { g2 = yield* thinning(g, far2 / 1300); if (g2.index.count > b.n * .8) g2 = null; }   // painted parts keep every corner near by, not out there
    out.push({ m: b.m, g, g2, neon: X.neonMats.includes(b.m), glow: !!(b.m.userData && b.m.userData.glow), tris: b.n / 3 });
  }
  return out;
}
function flatten(group, coarse, keep, far) { const it = flattening(group, coarse, keep, far); let r; while (!(r = it.next()).done); return r.value; }
const merged = (group, shadow = true) => { const g = new THREE.Group(); for (const p of flatten(group, 1)) { const o = new THREE.Mesh(p.g, p.m); o.castShadow = shadow; o.receiveShadow = true; g.add(o); } return g; };

// ================= kits: the models that get repeated =================
// an instanced copy of a material (the same material on normal and instanced meshes makes three.js swap programs all the time)
const insts = new Map();
function inst(m) {
  let c = insts.get(m); if (c) return c; c = m.clone(); insts.set(m, c);
  for (const k of ['onBeforeCompile', 'customProgramCacheKey']) if (Object.prototype.hasOwnProperty.call(m, k)) c[k] = m[k];
  if (X.neonMats.includes(m)) X.neonMats.push(c); if (m.userData.glow) X.glowMats.add(c); return c;
}
const instMesh = (g, m, n) => { const o = new THREE.InstancedMesh(g, inst(m), n); o.frustumCulled = false; return o; };
function instanceSet(parts, cap, shadow, colored) {
  const set = { n: 0, cap, mtx: null, col: null, meshes: [] };
  const alloc = c => {
    set.cap = c; const a = new THREE.InstancedBufferAttribute(new Float32Array(c * 16), 16); a.setUsage(THREE.DynamicDrawUsage); if (set.mtx) a.array.set(set.mtx.array); set.mtx = a;
    const b = new THREE.InstancedBufferAttribute(new Float32Array(c * 3).fill(1), 3); b.setUsage(THREE.DynamicDrawUsage); if (set.col) b.array.set(set.col.array); set.col = b;
    for (const m of set.meshes) { m.instanceMatrix = a; if (m.userData.tint) m.instanceColor = b; }
  };
  for (const p of parts) { const m = instMesh(p.g, p.m, 1); m.castShadow = shadow && !p.neon; m.receiveShadow = true; m.count = 0; m.matrixAutoUpdate = false; m.userData.tint = colored && p.glow; set.meshes.push(m); X.scene.add(m); }
  set.grow = () => alloc(set.cap * 2); alloc(cap); return set;
}
function addKit(k) { k.id = kits.length; kits.push(k); return k; }
// the small parts (userData.lod 'small' or 'inner': ropes, lanterns, luggage) are drawn only as near as the furniture is
const fine = g => { const f = new THREE.Group(), L = []; g.updateMatrixWorld(true); g.traverse(o => { if (o !== g && (o.userData.lod === 'small' || o.userData.lod === 'inner') && !L.some(p => { let q = o; while (q && q !== p) q = q.parent; return q; })) L.push(o); }); for (const o of L) f.attach(o); return f; };
function makeKits() {
  const T = X.TENTMOD; KIT.set.still = true;
  const tent = (kind, seed, opts, w) => {
    const rng = X.mulberry32(seed), t = T.buildTent(kind, rng, opts), I = t.info, Rr = I.shape === 'round' ? I.R : Math.hypot(I.hw, I.hd);
    const small = fine(t.shell); small.add(t.interior);
    const foot = I.shape === 'rect' ? I.hw + .25 : kind === 'bell' ? Rr + .9 : Rr + .1;
    const k = addKit({ tent: true, kind, w, info: I, R: Rr, foot, wall: t.wall.concat(t.furniture), bulbs: t.bulbs, roofAt: t.roofAt, inside: t.inside,
      shell: instanceSet(flatten(t.shell, 1), 64, true, true), interior: instanceSet(flatten(small, 1), 16, false, true) });
    k.far = farShape(kind, I); (tentKits[kind] || (tentKits[kind] = [])).push(k);
  };
  if (T) {
    [[901, 3], [902, 3.15], [903, 3.3], [904, 3.45], [905, 3.1]].forEach(([s, r]) => tent('dome', s, { R: r, color: 0xffffff }, .5));
    [[911, 3.1], [912, 3.3], [913, 3.45], [914, 3.2]].forEach(([s, r]) => tent('bell', s, { R: r }, .2));
    [[921, 3.3], [922, 3.5], [923, 3.7], [924, 3.4]].forEach(([s, r]) => tent('yurt', s, { R: r }, .16));
    [[931, 3, 2.6], [932, 3.2, 2.7], [933, 3.1, 2.5], [937, 3.3, 2.8]].forEach(([s, hw, hd]) => tent('moroccan', s, { hw, hd }, .14));
  }
  // everything that is not a tent
  const prop = (name, b, w, foot, far) => { const f = fine(b.g), k = addKit({ name, w, foot, wall: b.obs || [], shell: instanceSet(flatten(b.g, 1), 16, true, false), interior: f.children.length ? instanceSet(flatten(f, 1), 16, false, false) : null, far }); (propKits[name] || (propKits[name] = [])).push(k); return k; };
  const box = (w, h, d, c, y) => ({ solid: 'box', w, h, d, c: new THREE.Color(c), y: y || 0 });
  const B = X.builders;
  for (let i = 0; i < 3; i++) { const b = B.hexayurt(); prop('camp', b, 1, 3.5, { solid: 'hex', r: b.obs[0][2], c: new THREE.Color(/[?&]look=old/.test(location.search) ? 0xd9dde0 : 0xefe0c6) }); }
  for (let i = 0; i < 2; i++) prop('camp', B.shade(6, 5), 1.2, 4.2, box(6.4, .12, 5.4, 0xc9ccd0, 2.65));
  for (const f of ['van', 'delivery', 'suv', 'truck', 'sedan']) { const g = new THREE.Group(), c = X.carModel(f, { bare: false, seed: 31 + f.length }); g.add(c); const L = X.CAR_LEN[f]; prop('camp', { g, obs: [[0, -L * .28, 1.4], [0, L * .28, 1.4]] }, .5, L * .5 + .4, box(2, 1.9, L * .9, 0x9aa4ad, .2)); }
  prop('camp', B.burnBarrel(), .8, 1.2, null).flame = !OLD_LOOK; if (!OLD_LOOK && !flames.length) for (let i = 0; i < 12; i++) { const f = FIRE.torch({ x: 0, y: .92, z: 0 }, 1.05, .58); f.on = 0; flames.push(f); }
  for (const k of ['couch', 'lounge', 'rug', 'bikepile', 'banner', 'sign']) if (X.PR && X.PR.buildCampDecor) { const d = X.PR.buildCampDecor(k, 4242); prop('decor', { g: d.g, obs: d.obs || [] }, 1, 2.4, null); }
  for (let i = 0; i < 5; i++) prop('flag', B.flag(), 1, .5, null);
  prop('lamp', B.lampPost(false), 1, .4, null);
  // market stalls in five colors
  for (const [a, b] of [[0xff4fa8, 0xffffff], [0x46f1ff, 0x2a1250], [0xffd23f, 0xd7263d], [0x2ee59d, 0xfff2c0], [0xff6b35, 0x3a1408]]) prop('stall', stall(a, b), 1, 2.6, box(4, 2.8, 2.6, a, 0));
  KIT.set.still = false;
}
function stall(a, b) {
  const g = new THREE.Group(), wood = mat(0x7a5532, { roughness: .8 });
  g.add(M(G.box, wood, 3.8, .95, .9, 0, .48, .7), M(G.box, mat(0x4a3018), 4, .08, 1.1, 0, .98, .7), M(G.box, wood, 3.8, 1.2, .1, 0, .6, -1));
  for (const x of [-1.9, 1.9]) for (const z of [-1.1, 1.2]) g.add(M(G.box, wood, .1, 2.7, .1, x, 1.35, z));
  for (let i = 0; i < 8; i++) { const r = M(G.box, mat(i % 2 ? a : b, { roughness: .9 }), .52, .05, 2.9, -1.82 + i * .52, 2.78, .1); r.rotation.x = .14; g.add(r); }
  for (let i = 0; i < 9; i++) g.add(M(G.sph, i % 3 ? mat([0xd7263d, 0xffd23f, 0x2ee59d, 0x9b6bff][i % 4], { roughness: .5 }) : neon([0xffb35a, 0xff4fa8, 0x46f1ff][i % 3], .7), .17, .17, .17, -1.5 + i * .37, 1.16, .6 + (i % 2) * .22));
  for (const x of [-1.2, 0, 1.2]) g.add(M(G.sph, neon(0xffb35a, .9), .16, .2, .16, x, 2.35, 1.35));
  return { g, obs: [[-1.2, .7, .75], [0, .7, .75], [1.2, .7, .75], [-1.3, -.9, .6], [1.3, -.9, .6]] };
}
// the simple shape of a tent for the far tiles: {v:[x,y,z,...], n:[...], c: tint, i:[...]}
function farShape(kind, I) {
  if (kind === 'moroccan') return { solid: 'gable', hw: I.hw, hd: I.hd, h: I.wallH, p: I.peak, c: new THREE.Color([0x8a4a3a, 0x3f5f7a, 0x4a6a4a, 0x6a4a7a][Math.floor(I.hw * 7) % 4]) };
  const rings = kind === 'dome' ? [[I.R, 0], [I.R * .88, I.peak * .6], [0, I.peak]] : [[I.R, 0], [I.R, I.wallH], [0, I.peak]];
  return { solid: 'round', rings, c: new THREE.Color(kind === 'dome' ? 0xffffff : kind === 'yurt' ? 0xe0d8c8 : 0xe2d6bc) };
}
function farGeo(f, thin) {   // thin: a round tent with four sides for the tiles past 700 m, where it is five pixels wide

  const tone = [], pos = [], nor = [], idx = [], quad = (a, b, c, d) => { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); const o = pos.length / 3, L = d ? [a, b, c, d] : [a, b, c]; for (const v of L) { pos.push(...v); nor.push(...n); } idx.push(o, o + 1, o + 2); if (d) idx.push(o, o + 2, o + 3); };
  if (f.solid === 'round') {
    const S = thin ? 4 : 8, w = thin ? 1.1 : 1; f.rings.forEach(([r0, y], k) => { const r = r0 * w; for (let i = 0; i < (r ? S : 1); i++) { const a = (i + (thin ? .5 : 0)) / S * TAU; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); const up = k === 0 ? 0 : k === 1 ? .5 : 1; if (!OLD_LOOK) tone.push(thin ? [.93, .86, 1][k] : k === 1 && i % 2 ? .72 : k === 0 && i % 2 ? .86 : 1); nor.push(Math.sin(a) * (1 - up), up, Math.cos(a) * (1 - up)); } });
    for (let i = 0; i < S; i++) { const j = (i + 1) % S; idx.push(i, j, S + j, i, S + j, S + i, S + i, S + j, S * 2); }
  } else if (f.solid === 'gable') {
    const { hw: w, hd: d, h, p } = f; quad([-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d]); quad([w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d]); quad([w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d]); quad([-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d]);
    quad([-w, h, d], [w, h, d], [w, p, 0], [-w, p, 0]); quad([w, h, -d], [-w, h, -d], [-w, p, 0], [w, p, 0]);
  } else if (f.solid === 'hex') {
    const S = 6; for (let i = 0; i < S; i++) { const a = i / S * TAU, b = (i + 1) / S * TAU, P = (q, r, y) => [Math.sin(q) * r, y, Math.cos(q) * r]; quad(P(a, f.r, 0), P(b, f.r, 0), P(b, f.r, 2.4), P(a, f.r, 2.4)); quad(P(a, f.r, 2.4), P(b, f.r, 2.4), [0, 3.7, 0]); }
  } else {
    const w = f.w / 2, d = f.d / 2, y0 = f.y, y1 = f.y + f.h; quad([-w, y0, d], [w, y0, d], [w, y1, d], [-w, y1, d]); quad([w, y0, -d], [-w, y0, -d], [-w, y1, -d], [w, y1, -d]); quad([w, y0, d], [w, y0, -d], [w, y1, -d], [w, y1, d]); quad([-w, y0, -d], [-w, y0, d], [-w, y1, d], [-w, y1, -d]); quad([-w, y1, d], [w, y1, d], [w, y1, -d], [-w, y1, -d]);
  }
  return { pos, nor, idx, tone };   // tone: the gores of the cloth, as light and dark corners
}

// ================= planning the streets =================
function plan() {
  const T = [], P = []; // [kit, x, z, rot, color]
  const any = Object.keys(tentKits).length > 0, weights = Object.entries(tentKits).map(([k, l]) => [l, l[0].w]);
  const pickKit = () => { let t = R(0, 1); for (const [l, w] of weights) if ((t -= w) < 0) return pick(l); return weights[0][0][0]; };
  const pickProp = name => { const l = propKits[name]; if (!l) return null; let s = 0; for (const k of l) s += k.w; let t = R(0, s); for (const k of l) if ((t -= k.w) < 0) return k; return l[0]; };
  const prop = (name, x, z, rot) => { const k = pickProp(name); if (k) P.push([k.id, x, z, rot, 0]); };
  const rows = (T, h0, h1) => { if (any) for (let ri = 0; ri < STREETS.length - 1; ri++) for (const [off, dir] of ROWS) {
    const rr = STREETS[ri][1] + off, L = TAU * rr, s1 = h1 / 12 * L; let s = h0 / 12 * L + 3, prev = 0;
    for (; ;) {
      const k = pickKit(); let sn = s + prev + k.foot + R(.7, 1.9);
      const half = L / 24, near = Math.round(sn / half) * half, quarter = Math.round(sn / (half / 2)) * (half / 2), w = Math.abs(near - quarter) < 1 ? 5.4 : 2.4; // avenues every half hour, footpaths in between
      if (Math.abs(sn - quarter) < w + k.foot) sn = quarter + w + k.foot + R(.1, .6);
      if (sn + k.foot > s1 - 3) break;
      s = sn; prev = k.foot; const h = sn / L * 12, p = clockPos(h, rr + R(-.5, .5));
      if (inRunway(h, rr, k.foot + 2) || voidAt(p.x, p.z, k.foot)) continue;
      const rot = (dir < 0 ? Math.atan2(-p.x, -p.z) : Math.atan2(p.x, p.z)) + R(-.12, .12);
      const q = R(0, 1);
      if (q < .07) { const c = pickProp(q < .045 ? 'camp' : 'decor'); if (c) { P.push([c.id, p.x, p.z, rot, 0]); prev = Math.max(k.foot, c.foot); } continue; }
      T.push([k.id, p.x, p.z, rot, k.kind === 'dome' ? Math.floor(R(0, 12)) : 12 + Math.floor(R(0, 6))]);
      if (q > .86) { const f = clockPos(h + (k.foot + .3) / L * 12, rr + dir * R(1, 3)); if (!voidAt(f.x, f.z, 1)) prop('flag', f.x, f.z, R(0, TAU)); }
    }
  } };
  // an exact number of tents: the spare spots, spread evenly over the city, become little lounges
  const tents = [], trim = (T, want) => { let extra = T.length - want; spare += extra; if (extra > 0) { const step = T.length / extra; let nx = step / 2; T.forEach((t, i) => { if (extra > 0 && i >= nx) { nx += step; extra--; prop(R(0, 1) < .5 ? 'decor' : 'camp', t[1], t[2], t[3]); } else tents.push(t); }); } else for (const t of T) tents.push(t); };
  rows(T, H0, H1); trim(T, FIRST - X.oldTents());
  X.withRng(20007, () => { const top = []; rows(top, H1, H0 + 12); trim(top, TOTAL - FIRST); }); // the top of the circle, 10:00 around to 2:00
  // lamps along the rings
  for (const [, r] of STREETS) { const L = TAU * r; let k = 0; for (let s = H0 / 12 * L + 14; s < (H0 / 12 + 1) * L; s += 44) { const h = s / L * 12, side = k++ % 2 ? 1 : -1, hh = Math.round(h * 2) / 2; if (Math.abs(h - hh) / 12 * L < 7 || inRunway(h, r, 4)) continue; const q = clockPos(h, r + side * 4.6); if (voidAt(q.x, q.z, 2)) continue; lamp(P, q, -h / 12 * TAU + (side > 0 ? Math.PI / 2 : -Math.PI / 2)); } }
  // the Midnight Market: rows of stalls
  for (const lz of [-8, 8, 22]) for (let i = -3; i <= 3; i++) { if (lz === 22 && Math.abs(i) < 2 || lz !== 22 && i === 0) continue; const q = at(PL.market, i * 5.4, lz === 22 ? 34 : lz); if (KIOSKS.some(k => k.pos.distanceTo(q) < 6.5)) continue; const k = propKits.stall[(i + 20 + lz) % 5 | 0] || propKits.stall[0]; P.push([k.id, q.x, q.z, rotAt(PL.market, lz < 0 || lz === 22 ? 0 : Math.PI) + (lz === 22 ? Math.PI : 0), 0]); }
  for (const id of ['fair', 'harbor']) for (const deg of [200, 218]) { const q = rim(id, deg, 52); if (id === 'harbor') continue; P.push([pick(propKits.stall).id, q.pos.x, q.pos.z, q.rot, 0]); }
  // the paths, lamps and small camps of the Deep Playa. These are inside 620 m, so their walls go on the game's own list
  X.withRng(20031, () => {
    const from = P.length, own = X.obstacles.filter(o => MID.inMiddle(o.x, o.z)), free = (x, z, m) => !own.some(o => Math.hypot(o.x - x, o.z - z) < o.r + m);
    MID.scatter({ R, prop, voidAt, clockPos, free, lamp: (q, rot) => lamp(P, q, rot) });
    for (const t of P.slice(from)) { if (outside(t[1], t[2])) continue; const c = Math.cos(t[3]), s = Math.sin(t[3]); for (const w of kits[t[0]].wall) X.obstacles.push({ x: t[1] + w[0] * c + w[1] * s, z: t[2] - w[0] * s + w[1] * c, r: w[2] }); }
  });
  nTents = tents.length; const all = tents.concat(P); N = all.length;
  iKit = new Uint8Array(N); iX = new Float32Array(N); iZ = new Float32Array(N); iC = new Float32Array(N); iS = new Float32Array(N); iCol = new Uint8Array(N);
  all.forEach((t, i) => {
    iKit[i] = t[0]; iX[i] = t[1]; iZ[i] = t[2]; iC[i] = Math.cos(t[3]); iS[i] = Math.sin(t[3]); iCol[i] = t[4];
    const tk = gk(Math.floor(t[1] / TILE), Math.floor(t[2] / TILE)); let l = tiles.get(tk); if (!l) tiles.set(tk, l = { x: (Math.floor(t[1] / TILE) + .5) * TILE, z: (Math.floor(t[2] / TILE) + .5) * TILE, items: [], mesh: null, near: false }); l.items.push(i);
    const g = gk(Math.floor(t[1] / GS), Math.floor(t[2] / GS)); let c = grid.get(g); if (!c) grid.set(g, c = []); c.push(i);
  });
}
let spare = 0;
function lamp(P, q, rot) { P.push([propKits.lamp[0].id, q.x, q.z, rot, 0]); const c = X.lampCol; X.bulbPos.push(q.x + Math.cos(rot) * .8, 3.05, q.z - Math.sin(rot) * .8); X.bulbCol.push(c.r, c.g, c.b); }

// the doorways of a far tile: a lit arch on the side of the street, so the rows still read as rooms with people in them
const blocks = [];   // 2 x 2 tiles: the simplest tents are one mesh a block, so the far city is a quarter of the meshes
function doors(t) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color(0xff9a4a);
  for (const i of t.items) { const k = kits[iKit[i]], f = k.far; if (!f || !(k.tent || f.solid === 'hex')) continue; const z = (f.solid === 'round' ? f.rings[0][0] : f.solid === 'gable' ? f.hd : f.r * .87) + .06, C = iC[i], S = iS[i], o = pos.length / 3; for (const [x, y] of [[-.62, .05], [.62, .05], [.62, 1.45], [0, 1.95], [-.62, 1.45]]) { pos.push(iX[i] + x * C + z * S, y, iZ[i] - x * S + z * C); nor.push(S, 0, C); col.push(c.r, c.g, c.b); } idx.push(o, o + 1, o + 2, o, o + 2, o + 4, o + 4, o + 2, o + 3); }
  if (!idx.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere(); drop(g);
  const m = t.door = new THREE.Mesh(g, X.unifiedMat(neon(0xffffff, .45)).u); m.matrixAutoUpdate = false;   // in the scene only while it is near enough to be seen (lod)
}
// one mesh per tile with every tent in it as a simple shape
function buildTiles() {
  const m = X.farMat;
  if (!OLD_LOOK) { const by = new Map(), B = TILE * 2; for (const t of tiles.values()) { const bx = Math.floor(t.x / B), bz = Math.floor(t.z / B), k = gk(bx, bz); let b = by.get(k); if (!b) { by.set(k, b = { x: (bx + .5) * B, z: (bz + .5) * B, items: [], thin: null, far: false }); blocks.push(b); } for (const i of t.items) b.items.push(i); t.block = b; } }
  for (const thin of OLD_LOOK ? [false] : [false, true]) { const geos = kits.map(k => k.far ? farGeo(k.far, thin) : null); for (const t of thin ? blocks : tiles.values()) {
    let nv = 0, ni = 0; for (const i of t.items) { const g = geos[iKit[i]]; if (g) { nv += g.pos.length / 3; ni += g.idx.length; } } if (!nv) continue;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let v = 0, q = 0;
    for (const i of t.items) {
      const k = kits[iKit[i]], g = geos[k.id]; if (!g) continue; const c = iC[i], s = iS[i], x = iX[i], z = iZ[i], a = k.far.c, b = k.tent ? PAL[iCol[i]] : null, cr = a.r * (b ? b.r : 1), cg = a.g * (b ? b.g : 1), cb = a.b * (b ? b.b : 1), o = v;
      for (let e = 0; e < g.pos.length; e += 3, v++) {
        const px = g.pos[e], pz = g.pos[e + 2], nx = g.nor[e], nz = g.nor[e + 2], w = v * 3;
        pos[w] = x + px * c + pz * s; pos[w + 1] = g.pos[e + 1]; pos[w + 2] = z - px * s + pz * c; nor[w] = nx * c + nz * s; nor[w + 1] = g.nor[e + 1]; nor[w + 2] = -nx * s + nz * c; const T1 = g.tone[e / 3] ?? 1; col[w] = cr * T1; col[w + 1] = cg * T1; col[w + 2] = cb * T1;
      }
      for (const e of g.idx) idx[q++] = o + e;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); drop(geo);
    const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = !thin; mesh.matrixAutoUpdate = false; X.scene.add(mesh); if (thin) { mesh.visible = false; t.thin = mesh; } else { t.mesh = mesh; if (!OLD_LOOK) doors(t); }
  } }
}

// ================= drawing: who is near enough for the real model =================
const flames = [];   // small living flames for the burn barrels nearest to the camera
let lx = 1e9, ly = 0, lz = 0, fairy = null; const FAIRY = 1600;
export function lod(force) {
  if (!X) return; if (groups.length) farPass(); const cp = X.camera.position; LAN.see(cp, X.state.dust); const moved = (cp.x - lx) ** 2 + (cp.y - ly) ** 2 + (cp.z - lz) ** 2; if (!force && moved < 6) return;
  lx = cp.x; ly = cp.y; lz = cp.z; const V = X.VIEW / 200, near = 88 * V, fog = X.scene.fog.far * 1.15 + 120;
  for (const k of kits) { k.shell.n = 0; if (k.interior) k.interior.n = 0; }
  for (const f of flames) { f.on = 0; f.q = 1e9; }
  let nf = 0; const room = (34 * V + 10) ** 2;
  for (const b of blocks) { const d = Math.hypot(Math.max(0, Math.abs(cp.x - b.x) - TILE), Math.max(0, Math.abs(cp.z - b.z) - TILE), Math.max(0, cp.y - 8)); b.far = d > 700 * V; if (b.thin) b.thin.visible = b.far && d < fog; }
  for (const t of tiles.values()) {
    const dx = Math.max(0, Math.abs(cp.x - t.x) - TILE / 2), dz = Math.max(0, Math.abs(cp.z - t.z) - TILE / 2), d = Math.hypot(dx, dz, Math.max(0, cp.y - 8));
    t.near = d < (t.near ? near + 10 : near); if (t.mesh) t.mesh.visible = !t.near && d < fog && !(t.block && t.block.far); if (t.door) { const on = !t.near && d < 420 * V; if (on !== !!t.door.parent) on ? X.scene.add(t.door) : X.scene.remove(t.door); } if (!t.near) continue;
    for (const i of t.items) {
      const k = kits[iKit[i]], S = k.shell; put(S, i);
      if (k.flame) { const q = (iX[i] - cp.x) ** 2 + (iZ[i] - cp.z) ** 2; let w = flames[0]; for (const f of flames) if (f.q > w.q) w = f; if (q < w.q) { w.q = q; w.on = 1; w.at.x = iX[i]; w.at.z = iZ[i]; w.seed = i * .37 % 1; } }
      if (!k.interior) continue;
      const q = (iX[i] - cp.x) ** 2 + (iZ[i] - cp.z) ** 2 + cp.y * cp.y; if (q > room) continue; put(k.interior, i);
      if (q < 900 && k.bulbs) for (const b of k.bulbs) { if (nf >= FAIRY) break; fairy.p[nf * 3] = iX[i] + b[0] * iC[i] + b[2] * iS[i]; fairy.p[nf * 3 + 1] = b[1]; fairy.p[nf * 3 + 2] = iZ[i] - b[0] * iS[i] + b[2] * iC[i]; const c = bulbColor(b[3]); fairy.c[nf * 3] = c.r; fairy.c[nf * 3 + 1] = c.g; fairy.c[nf * 3 + 2] = c.b; nf++; }
    }
  }
  for (const k of kits) for (const S of [k.shell, k.interior]) if (S) { for (const m of S.meshes) { m.count = S.n; m.visible = S.n > 0; } if (S.n) { S.mtx.needsUpdate = true; S.col.needsUpdate = true; } }
  fairy.geo.setDrawRange(0, nf); fairy.geo.attributes.position.needsUpdate = fairy.geo.attributes.color.needsUpdate = true;
}
const _bc = new Map(), bulbColor = c => { let o = _bc.get(c); if (!o) _bc.set(c, o = new THREE.Color(c)); return o; };
function put(S, i) {
  if (S.n >= S.cap) S.grow(); const a = S.mtx.array, o = S.n * 16, c = iC[i], s = iS[i];
  a[o] = c; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = iX[i]; a[o + 13] = 0; a[o + 14] = iZ[i]; a[o + 15] = 1;
  const p = PAL[iCol[i]]; S.col.array[S.n * 3] = p.r; S.col.array[S.n * 3 + 1] = p.g; S.col.array[S.n * 3 + 2] = p.b; S.n++;
}

// ================= collision and tents, on demand =================
const cells = new Map();
export const outside = (x, z) => x * x + z * z > 620 * 620;
export function resetCells() { cells.clear(); }
// obstacles of the 10 m square (ix, iz): the fixed ones (own) plus the walls of every tent that reaches into it
export function cell(ix, iz, key, own) {
  let l = cells.get(key); if (l) return l; if (cells.size > 6000) cells.clear();
  l = own.slice(); const x0 = ix * 10 - 5, x1 = x0 + 20, z0 = iz * 10 - 5, z1 = z0 + 20;
  for (let gx = Math.floor((x0 - 6) / GS); gx <= Math.floor((x1 + 6) / GS); gx++) for (let gz = Math.floor((z0 - 6) / GS); gz <= Math.floor((z1 + 6) / GS); gz++) {
    const g = grid.get(gk(gx, gz)); if (!g) continue;
    for (const i of g) { const k = kits[iKit[i]], c = iC[i], s = iS[i], f = k.foot + 2; if (iX[i] < x0 - f || iX[i] > x1 + f || iZ[i] < z0 - f || iZ[i] > z1 + f) continue;
      for (const w of k.wall) { const x = iX[i] + w[0] * c + w[1] * s, z = iZ[i] - w[0] * s + w[1] * c, r = w[2]; if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) l.push({ x, z, r }); } }
  }
  cells.set(key, l); return l;
}
const made = new Map();
function tentOf(i) {
  let T = made.get(i); if (T) return T; const k = kits[iKit[i]], I = k.info, c = iC[i], s = iS[i], x = iX[i], z = iZ[i];
  T = { id: 'b' + i, big: i + 1, kind: k.kind, x, z, c, s, R: k.R, info: I, roofAt: k.roofAt, inside: k.inside, name: X.NAMES[X.tentHash('b' + i) % X.NAMES.length] + '’s ' + I.label, peak: I.peak, wallH: I.wallH, door: { x: x + (k.R + .8) * s, z: z + (k.R + .8) * c } };
  if (made.size > 3000) made.clear(); made.set(i, T); return T;
}
export function tentAt(x, z, m) {
  if (!X || !outside(x, z)) return null; const gx = Math.floor(x / GS), gz = Math.floor(z / GS);
  for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) { const g = grid.get(gk(a, b)); if (g) for (const i of g) { if (i >= nTents) continue; const k = kits[iKit[i]], dx = x - iX[i], dz = z - iZ[i], r = k.R + .5; if (dx * dx + dz * dz > r * r) continue; if (k.inside(dx * iC[i] - dz * iS[i], dx * iS[i] + dz * iC[i], m || 0)) return tentOf(i); } }
  return null;
}

// ================= tents visited (a bit per tent, kept in the save) =================
let bits = null, bitsStr = null, found = 0;
const MILES = [[1, 50], [10, 250], [50, 1000], [100, 2500], [250, 5000], [500, 10000], [1000, 25000], [2500, 60000], [5000, 150000], [10000, 400000], [20000, 750000], [TOTAL, 1000000]];
function loadBits() {
  const s = X.state.stats.bigTents || ''; if (bits && s === bitsStr) return; bits = new Uint8Array(Math.ceil(nTents / 8)); bitsStr = s; found = 0;
  try { const b = atob(s); for (let i = 0; i < b.length && i < bits.length; i++) bits[i] = b.charCodeAt(i); } catch (_) { }
  for (const b of bits) for (let v = b; v; v &= v - 1) found++;
}
export function greet(T) {
  loadBits(); const i = T.big - 1; if (bits[i >> 3] & (1 << (i & 7))) return;
  const before = tentTotal(); bits[i >> 3] |= 1 << (i & 7); found++; let s = ''; for (const b of bits) s += String.fromCharCode(b); bitsStr = X.state.stats.bigTents = btoa(s);
  const all = found + X.oldFound(), next = MILES.find(m => m[0] > all);
  X.toast(`You duck into ${T.name}. ${fmt(all)} of ${fmt(TOTAL)} tents explored${next ? `. Next prize at ${fmt(next[0])}: $${fmt(next[1])}` : ''}.`);
  X.addKarma(1, 'cozy tent'); tentMiles(before);
}
// every tent counts, old city and Giant City alike: game.js asks tentTotal() before it counts an old-city tent and calls
// tentMiles(before) after, so a milestone reached in either city pays. stats.tentMile = the highest milestone already paid.
export function tentTotal() { if (!X) return 0; loadBits(); return found + X.oldFound(); }
export function tentMiles(before) {
  if (!X) return; const st = X.state.stats, all = tentTotal(); if (before == null) before = all - 1;
  if (st.tentMile == null) { let m = 0; for (const q of MILES) if (q[0] <= before) m = q[0]; st.tentMile = m; } // a save from before this rule: what it had reached counts as paid
  let paid = false; for (const [n, prize] of MILES) { if (n <= st.tentMile || n > all) continue; st.tentMile = n; paid = true; X.earn(prize, `${fmt(n)} tents explored`); X.stuntText(`${fmt(n)} tents!`, `+$${fmt(prize)} Dusty Dollars`); }
  if (paid) { X.sfx.chime(); X.saveGame(); }
}
export function statsRows() {
  if (!X) return []; loadBits(); const st = X.state.stats;
  return [['Giant City tents', `${fmt(found)} of ${fmt(nTents)}`], ['Giant City places', `${(st.places || []).length} of ${PLACES.length}`], ['Golden chests', `${(st.chests || []).length} of ${chests.length}`], ['Rides taken', st.rides || 0]];
}

// ================= the ground, the maps =================
export function drawLayout(ctx, k, cx, cy, mode) { // no random numbers from the game in here
  const P = v => [cx + v.x * k, cy + v.z * k], arc = h => h / 12 * TAU - Math.PI / 2, road = mode === 'ground' ? 'rgba(226,216,196,.5)' : 'rgba(234,220,192,.42)';
  ctx.save(); ctx.strokeStyle = road; ctx.lineWidth = Math.max(1, 9 * k);
  for (const [, r] of STREETS) { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, TAU); ctx.stroke(); }
  for (let h = .5; h <= 12; h += .5) { const a = P(clockPos(h, h === 5 ? RUNWAY.r : h >= H0 && h <= H1 ? 604 : R0)), b = P(clockPos(h, R1)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  ctx.strokeStyle = mode === 'ground' ? 'rgba(230,220,200,.35)' : 'rgba(234,220,192,.2)'; ctx.lineWidth = Math.max(.7, 4 * k);
  for (let h = .25; h < 12; h += .5) { const a = P(clockPos(h, h === 4.75 ? RUNWAY.r : R0)), b = P(clockPos(h, R1)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  for (const [h, a, b] of MID.SPOKES) { const u = P(clockPos(h, a)), v = P(clockPos(h, b)); ctx.beginPath(); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); ctx.stroke(); } ctx.beginPath(); ctx.arc(cx, cy, MID.HALF.r * k, arc(MID.HALF.h0), arc(MID.HALF.h1)); ctx.stroke();
  for (const p of PLACES) { const q = P(p); ctx.fillStyle = mode === 'ground' ? 'rgba(232,222,202,.5)' : 'rgba(255,200,120,.2)'; ctx.beginPath(); ctx.arc(q[0], q[1], (p.R - 4) * k, 0, TAU); ctx.fill(); }
  if (mode === 'map') {
    ctx.strokeStyle = 'rgba(70,241,255,.55)'; ctx.setLineDash([7 * k, 5 * k]); ctx.lineWidth = Math.max(1, 3 * k); ctx.beginPath(); ctx.arc(cx, cy, RAIL_R * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(34 * k)}px 'Martian Mono', monospace`; ctx.fillStyle = 'rgba(234,220,192,.7)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let h = 1; h <= 12; h++) { const q = P(clockPos(h, R1 + 34)); ctx.fillText(h + ':00', q[0], q[1]); }
  }
  ctx.restore();
}
function drawTents() {
  const cv = X.mapCanvas, g = cv.getContext('2d'), k = cv.width / X.WORLD, c = cv.width / 2; g.save(); g.globalAlpha = .85;
  for (let q = 0; q < PAL.length; q++) { g.fillStyle = '#' + PAL[q].getHexString(); for (let i = 0; i < nTents; i++) if (iCol[i] === q) g.fillRect(c + iX[i] * k - 1.2, c + iZ[i] * k - 1.2, 2.4, 2.4); } g.restore();
}
// places for the GPS
export function mapPlaces() {
  const L = PLACES.map(p => ({ cat: p.mid ? 'deep' : 'giant', id: 'big:' + p.id, name: p.name, icon: p.icon, col: '#ffd23f', pos: p.gps || p.pos, r: p.gps ? 8 : 16, major: 1, big: 1, sub: p.sub }));
  STATIONS.forEach((s, i) => L.push({ cat: 'rail', id: 'rail' + i, name: 'Dust Rail · ' + s.name, icon: '🚝', col: '#46f1ff', pos: s.pos, r: 5, sub: 'ride around the city' })); return L;
}

// ================= far away, art and art cars are drawn as one simple mesh =================
// Every sculpture, car and shop sign in the game is a group of 10 to 100 meshes. From the edge of a city this size you can see
// hundreds at once, so past ~110 m a group swaps to a merged copy of itself (made the first time it is needed) and small things
// disappear when they are only a few pixels tall. Only the layers of the meshes change, never .visible: the game uses that itself.
const groups = []; let gi = 0;
// the GPU has its own copy of the numbers after the first upload, so the JavaScript one can go
function drop(geo) { for (const a of [...Object.values(geo.attributes), geo.index]) if (a) a.onUpload(function () { this.array = new this.array.constructor(0); }); }
// walkers: the lost lighthouses and tea camels, whose legs you can see moving from much farther away
export function initFar(me, walkers) {
  const no = new Set([me].concat(dyn.map(o => o.g))), slow = new Set(walkers), bikes = new Set(), cars = new Map(); for (const v of X.vehicles) v.kind === 'bike' ? bikes.add(v.g) : cars.set(v.g, v);
  for (const g of X.scene.children) {
    if (!g.isGroup || no.has(g) || g.name === 'weapons-fx' || !g.position.x && !g.position.z) continue; let n = 0, sk = false, r = 0; g.updateMatrixWorld(true);
    g.traverse(o => { if (o.isSkinnedMesh) sk = true; else if (o.isMesh && !o.isInstancedMesh) { n++; const m = o.material; if (m.transparent || m.blending === THREE.AdditiveBlending) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere, q = _s.copy(b.center).applyMatrix4(o.matrixWorld).sub(g.position); r = Math.max(r, q.length() + b.radius * o.matrixWorld.getMaxScaleOnAxis() * .7); } });
    if (n < 4 && !bikes.has(g) || sk && !cars.has(g) && !bikes.has(g)) continue; r = Math.min(r, 40);   // a bike is two meshes now, and still hides past 190 m
    groups.push({ g, r, bike: bikes.has(g), v: cars.get(g) || null, near: slow.has(g) ? 380 : Math.max(110, r * 9) + r, hide: bikes.has(g) ? 190 : slow.has(g) ? 1e9 : r * 170 + 80, st: 0, list: null, px: null });
  }
}
// the static tiles of the old city, the same way: per 80 m cell, everything but the small clutter in two or three meshes
let bakedRef = null; const NEARBY = { small: 1, inner: 1, mid: 1 };   // tiers that are gone before a stand-in comes on: poles and frames (mid), tent insides, clutter
export function initTiles(baked) {
  bakedRef = baked;
  const by = new Map(); for (const b of baked) { const k = b.cell = Math.floor(b.c.x / 80) + ':' + Math.floor(b.c.z / 80); if (NEARBY[b.tier] || !b.m.isMesh) continue; let l = by.get(k); if (!l) by.set(k, l = []); l.push(b); }
  for (const [cell, l] of by) {
    if (l.length < 4) continue; const c = new THREE.Vector3(); for (const b of l) c.add(b.c); c.divideScalar(l.length); const px = new THREE.Group(); px.position.copy(c); px.userData.tile = true;
    for (const p of flatten(l.map(b => b.m), 2, false, 200)) { p.g.translate(-c.x, -c.y, -c.z); p.g.computeBoundingSphere(); drop(p.g); const o = new THREE.Mesh(p.g, p.m); px.add(o); }
    const root = new THREE.Group(); root.position.copy(c); px.position.set(0, 0, 0); X.scene.add(root); groups.push({ g: root, r: 60, bike: false, v: null, near: 250, hide: 1e9, st: 0, list: [], cell, px });
  }
}
// fuse.js has merged the tiles since: these are the meshes to switch off when a stand-in is on
export function linkTiles(baked) {
  const by = new Map(); for (const e of groups) if (e.cell) by.set(e.cell, e);
  for (const b of baked) { const e = !NEARBY[b.tier] && b.m.isMesh && by.get(b.cell); if (e) e.list.push(b.m); }
}
// Building a shader takes a third of a second, and the first look at a new corner of the city can need a dozen. So the graphics
// card gets all of them at once just before the first picture, and works through them side by side.
let warmed = false;
export function warm(renderer, target) {
  if (warmed) return; warmed = true;
  const seen = new Set(), L = [], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9), 3));
  const add = o => { const a = o.geometry && o.geometry.attributes; if (!a || !o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const k = [m.uuid, o.type, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, !!a.tangent, a.color && a.color.itemSize, !!o.morphTargetInfluences].join(); if (!seen.has(k)) { seen.add(k); L.push(o); } } };
  X.scene.traverse(add); for (const e of groups) if (e.px) e.px.traverse(add); for (const m of [CO.solid, CO.neon, X.farMat]) add(new THREE.Mesh(geo, m));
  const old = renderer.getRenderTarget(); renderer.setRenderTarget(target);
  try { renderer.compile({ traverse: f => L.forEach(f), traverseVisible() { } }, X.camera, X.scene); } catch (e) { console.warn('warm', e); }
  renderer.setRenderTarget(old);
}
export const coarse = () => [CO.solid, CO.neon, X.farMat, ...insts.values()];
// ================= ahead of time, behind the loading screen =================
// The first trip across the city used to stall on sending tiles to the graphics card: that happens here instead, after
// warm(), while the loading screen is still up. (Stand-ins, and the texture colors they read with tiny(), are made a slice
// at a time in farPass: reading all 900-odd textures here would add seconds to every load.)
// tick(fraction) is awaited now and then so the loading bar keeps moving.
const PRIME = 6;   // a layer nothing else uses
// draw things once, unlit, into a 1x1 target: the graphics card gets their numbers, and drop() lets the JavaScript copies go
function prime(renderer, root, list) {
  const cam = new THREE.PerspectiveCamera(), rt = new THREE.WebGLRenderTarget(1, 1), over = new THREE.MeshBasicMaterial(), old = renderer.getRenderTarget(), oo = root.overrideMaterial;
  cam.layers.set(PRIME); cam.updateMatrixWorld(); const was = list.map(o => [o.visible, o.frustumCulled]);
  for (const o of list) { o.visible = true; o.frustumCulled = false; o.layers.enable(PRIME); }
  try { root.overrideMaterial = over; renderer.setRenderTarget(rt); renderer.render(root, cam); }
  finally { root.overrideMaterial = oo; renderer.setRenderTarget(old); list.forEach((o, k) => { o.visible = was[k][0]; o.frustumCulled = was[k][1]; o.layers.disable(PRIME); }); rt.dispose(); over.dispose(); }
}
export const prep = {};
export async function prebuild(renderer, tick) {
  if (!X) return; let last = performance.now(); const T0 = last; const pause = async f => { if (performance.now() - last > 60) { await tick(f); last = performance.now(); } };
  // the baked city (fused by fuse.js), the far tiles and the tile stand-ins (initTiles), a few hundred at a time
  const inScene = (bakedRef || []).map(b => b.m).filter(m => m && m.parent === X.scene); for (const t of tiles.values()) if (t.mesh) inScene.push(t.mesh);
  for (let i = 0; i < inScene.length; i += 300) { prime(renderer, X.scene, inScene.slice(i, i + 300)); await pause(i / inScene.length * .8); }
  const loose = groups.filter(e => e.px && !e.px.parent).map(e => e.px), tmp = new THREE.Scene();
  for (let i = 0; i < loose.length; i += 100) {
    const part = loose.slice(i, i + 100), meshes = []; for (const px of part) { tmp.add(px); px.traverse(o => { if (o.isMesh) meshes.push(o); }); }
    try { prime(renderer, tmp, meshes); } finally { for (const px of part) tmp.remove(px); }
    await pause(.85 + i / loose.length * .15);
  }
  prep.total = Math.round(performance.now() - T0);
}
// A stand-in is made a slice at a time (STAND_MS a frame); the full model stays until it is ready.
let job = null; const STAND_MS = 1.2, FAR2 = 320;   // FAR2: past it a stand-in is drawn from its second, coarser copy; what that leaves out is less than a pixel there
function standInStep() {
  const e = job.e, t0 = performance.now(); let r;
  if (!e.g.parent) { job = null; return; }
  while (!(r = job.it.next()).done) if (r.value === 'tex' || performance.now() - t0 > STAND_MS) return;
  e.px = new THREE.Group(); e.two = null; e.isFar = false; const put = (g, m) => { g.computeBoundingSphere(); drop(g); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; e.px.add(o); return o; };
  for (const p of r.value) { const o = put(p.g, p.m); if (p.g2) { const q = put(p.g2, p.m); q.visible = false; (e.two || (e.two = [])).push([o, q]); } }
  job = null;
}
function farPass() {
  const cp = X.camera.position, V = X.VIEW / 200;
  if (job) try { standInStep(); } catch (err) { console.warn('stand-in', err); job.e.px = new THREE.Group(); job = null; }
  for (let j = Math.ceil(groups.length / 6); j > 0; j--) {
    const e = groups[gi = (gi + 1) % groups.length], g = e.g; if (!g.parent) continue;
    if (!g.visible) { if (!e.v && !e.rest) { if (!e.off) e.off = performance.now(); else if (performance.now() - e.off > 60000) { e.rest = true; e.n = 0; BT.rest(g); } } continue; } e.off = 0;
    const d = Math.hypot(g.position.x - cp.x, g.position.y - cp.y, g.position.z - cp.z), edge = e.st ? -8 : 8;   // 16 m of slack, so nothing flickers at the limit
    const w = e.v && e.v.driven ? 0 : d > e.hide * V + edge ? 2 : d > e.near + edge && !e.bike ? 1 : 0; if (e.two && w === 1) { const far = d > FAR2 + (e.isFar ? -8 : 8); if (far !== e.isFar) { e.isFar = far; for (const [a, b] of e.two) { a.visible = !far; b.visible = far; } } }
    if (w === e.st) { if (w && !e.v && !e.rest && performance.now() - e.t > 60000) { e.rest = true; e.n = 0; BT.rest(g); } if (!w) e.rest = false; continue; }   // a minute out of sight: its shapes leave the graphics card (batch.js)
    if (!e.list) { e.list = []; g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o._fused) e.list.push(o); }); }
    if (w === 1 && !e.px) { if (!job) job = { e, it: flattening(g, 2, !e.v, e.near - e.r, FAR2) }; continue; }
    if (!w && e.rest && d > e.near * .55 && !BT.fetch(g) && ++e.n < 200) continue;   // coming back: the stand-in stays until they are there again
    e.st = w; e.rest = false; e.t = performance.now(); g._far = w > 0; for (const o of e.list) o.layers.set(w ? 1 : 0); if (e.px) { if (w === 1) g.add(e.px); else g.remove(e.px); }
  }
}

// ================= walking on things =================
export function ground(x, z) {
  if (!outside(x, z)) return 0; const p = PL.pyramid, dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > 3600) return 0;
  const d = Math.max(Math.abs(dx * p.c - dz * p.s), Math.abs(dx * p.s + dz * p.c)); return d >= PYR.b ? 0 : Math.min(PYR.h, PYR.h * (PYR.b - d) / (PYR.b - PYR.t));
}
const PYR = { b: 40, t: 4, h: 32 };
// ================= the crowd follows Phoenix out here =================
const _s = new THREE.Vector3();
// a place to stroll to, starting from (x, z); null when that spot is not in the Giant City
export function stroll(x, z) {
  if (!outside(x, z)) { const p = MID.inMiddle(x, z) && placeAt(x, z, 14); if (!p || X.rnd() < .12) return null; const a = X.rnd() * TAU, d = p.R * (.3 + X.rnd() * .6); return _s.set(p.x + Math.sin(a) * d, 0, p.z + Math.cos(a) * d); } const r = Math.hypot(x, z), h = clockOf(x, z); if (r < R0 - 14 || r > R1 + 10) return null;
  const p = placeAt(x, z, 30); if (p && X.rnd() < .8) { const a = X.rnd() * TAU, d = p.R * (.25 + X.rnd() * .6); return _s.set(p.x + Math.sin(a) * d, 0, p.z + Math.cos(a) * d); }
  const s = STREETS[clamp(Math.round((r - R0) / 52), 0, STREETS.length - 1)][1]; _s.copy(clockPos(h + (X.rnd() - .5) * 60 / s, s + (X.rnd() - .5) * 6)); return lakeEdge(_s.x, _s.z) > -4 ? null : _s;
}
// someone far from Phoenix turns up nearby instead, out of sight: on these streets when Phoenix is out here, back in the old
// city when Phoenix has gone home. f = Phoenix, (x, z) = that person. Returns the new spot or null.
export function recruit(f, x, z) {
  if (!outside(f.x, f.z)) {
    if (MID.inMiddle(f.x, f.z)) { // out on the Deep Playa people turn up at the places around Phoenix
      const L = PLACES.filter(p => p.mid && Math.hypot(p.x - f.x, p.z - f.z) < 190); if (!L.length) return null; const p = L[Math.floor(X.rnd() * L.length)], a = X.rnd() * TAU, d = p.R * (.35 + X.rnd() * .55); _s.set(p.x + Math.sin(a) * d, 0, p.z + Math.cos(a) * d); return (_s.x - f.x) ** 2 + (_s.z - f.z) ** 2 > 3200 ? _s : null;
    }
    if (!outside(x, z)) return null; _s.copy(clockPos(2.05 + X.rnd() * 7.9, 260 + 30 * Math.floor(X.rnd() * 7))); return (_s.x - f.x) ** 2 + (_s.z - f.z) ** 2 > 14400 ? _s : null; }
  for (let k = 0; k < 4; k++) {
    const a = X.rnd() * TAU, d = 70 + X.rnd() * 120, q = stroll(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d); if (!q) continue;
    if ((q.x - f.x) ** 2 + (q.z - f.z) ** 2 > 3200) return q;
  }
  return null;
}
// people go to the music they can walk to: the old stages in the old city, the new ones out here
export function campsNear(list, x, z) { const o = outside(x, z); return list.filter(c => !!c.far === o && (!o || (c.pos.x - x) ** 2 + (c.pos.z - z) ** 2 < 90000)); }

// ================= building it all =================
export function build(ctx) {
  X = ctx; ({ G, M, mat, neon, R, pick } = X);
  X.withRng(20000, () => {
    coarseMats(); makeKits(); plan(); buildTiles(); drawTents(); LAN.build(X.scene, nTents, i => { const f = kits[iKit[i]].far || {}; return [iX[i], f.rings ? f.rings[f.rings.length - 1][1] : f.p || f.h || 2.4, iZ[i]]; });
    const geo = new THREE.BufferGeometry(); fairy = { p: new Float32Array(FAIRY * 3), c: new Float32Array(FAIRY * 3), geo }; geo.setAttribute('position', new THREE.BufferAttribute(fairy.p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(fairy.c, 3)); geo.setDrawRange(0, 0);
    const pts = fairy.pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .17, map: X.glowMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; X.scene.add(pts);
    for (const p of PLACES) { if (p.mid) continue; const f = LAND[p.id]; if (f) f(p); ring(p); }
    KIOSKS.forEach(kiosk); rail();
  });
  X.withRng(20030, () => {
    const L = MID.lands({ X, G, M, mat, neon, R, pick, at, put3, move, chest, signBoard, merged, trampolines, board, leave, ride, actions });
    for (const p of PLACES) if (p.mid) { L[p.id](p); ring(p); } MID_KIOSKS.forEach(kiosk);
  });
}
// after the vehicles, the Rangers and the launch pads of the old city exist
export function late() {
  X.withRng(20001, () => {
    hideouts(); X.pads([at(PL.square, 22, 34), at(PL.harbor, 24, 30), at(PL.row, 0, 44), at(PL.alley, 0, 44), at(PL.bones, 34, 30), at(PL.market, -40, 30), at(PL.cove, 30, 28), at(PL.henge, 32, 26), at(PL.light, 22, 14)]);
  });
}
const put3 = (g, obs, p, lx, lz, ry, lod) => { const q = at(p, lx, lz); X.place({ g, obs: obs || [] }, q.x, q.z, rotAt(p, ry || 0), null, lod || 'far'); return q; };
function move(g, p, lx, lz, ry, far, update, y) { const q = at(p, lx, lz); g.position.set(q.x, y || 0, q.z); g.rotation.y = rotAt(p, ry || 0); X.scene.add(g); const o = { g, pos: q, far, update }; dyn.push(o); return o; }
// light poles and bulbs around a plaza
function ring(p) {
  if (['coaster', 'pyramid', 'maze'].includes(p.id)) return; const n = Math.round(p.R / 5.5), g = new THREE.Group(), obs = [], pts = [], pole = mat(0x5b4632), r = p.R - 5;
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; g.add(M(G.cyl, pole, .09, 5, .09, x, 2.5, z)); obs.push([x, z, .25]); const q = at(p, x, z); q.y = 4.9; pts.push(q); }
  for (let i = 0; i < n; i++) X.strand(pts[i], pts[(i + 1) % n], 12, p.h > 10 || p.h < 2 ? X.WARM : X.RAINBOW); put3(g, obs, p, 0, 0, 0, 'big');
}
const chests = [];
function chest(id, pos, y) {
  const g = new THREE.Group(), gold = mat(0xe0b84a, { roughness: .25, metalness: .75 }), wood = mat(0x7a3f1c, { roughness: .7 });
  g.add(M(G.box, wood, 1.1, .6, .75, 0, .3, 0), M(G.box, gold, 1.16, .08, .8, 0, .6, 0), M(G.box, wood, 1.1, .22, .75, 0, .74, 0), M(G.box, gold, .18, .3, .05, 0, .6, .4)); for (const x of [-.48, .48]) g.add(M(G.box, gold, .09, .9, .8, x, .44, 0));
  const m = merged(g); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0xffd23f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .7 })); s.scale.setScalar(4); s.position.y = .7; m.add(s);
  m.position.set(pos.x, y || 0, pos.z); m.rotation.y = R(0, TAU); X.scene.add(m); const c = { id, pos, y: y || 0 }; chests.push(c); const got = () => (X.state.stats.chests || []).includes(id);
  dyn.push({ g: m, pos, far: 220, hide: got, update(t) { s.material.opacity = .5 + Math.sin(t * 3) * .2; } });
  actions.push({ pos, r: 2.6, y: c.y, on: () => !got(), prompt: () => '<kbd>E</kbd>Open the golden chest', act() {
    const l = X.state.stats.chests || (X.state.stats.chests = []); l.push(id); X.earn(1000, 'golden chest'); X.addKarma(15, 'treasure'); X.burst(pos.x, c.y + 9, pos.z, 0xffd23f); X.sfx.chime();
    if (l.length === chests.length) { X.earn(25000, 'every golden chest'); X.stuntText('Every golden chest!', '+$25,000 Dusty Dollars'); } else X.stuntText('Golden chest!', `+$1,000 · ${l.length} of ${chests.length} found`); X.saveGame();
  } });
}
function signBoard(txt, col, bg, w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, c.height); x.strokeStyle = col; x.lineWidth = 10; x.strokeRect(8, 8, 496, c.height - 16); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = c.height * .5; do { x.font = `900 ${f}px Rubik, system-ui, sans-serif`; f -= 2; } while (x.measureText(txt).width > 460 && f > 12); x.fillText(txt, 256, c.height * .54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.15, 1.15, 1.15) }), o = new THREE.Group(), b = new THREE.Mesh(g, m); b.rotation.y = Math.PI; b.position.z = -.03; o.add(new THREE.Mesh(g, m), b); return o; // readable from both sides
}
// a food stall with somebody behind the counter
function kiosk(k) {
  const g = new THREE.Group(), a = mat(k.a, { roughness: .6 }), b = mat(k.b, { roughness: .6 }), top = mat(0x2a2224, { roughness: .5 });
  g.add(M(G.box, a, 5, 1.05, .8, 0, .53, 1.2), M(G.box, top, 5.3, .1, 1.1, 0, 1.1, 1.2), M(G.box, neon(k.a, .9), 5.02, .07, .05, 0, .9, 1.62), M(G.box, a, 5, 3, .2, 0, 1.5, -1.5)); for (const x of [-2.5, 2.5]) g.add(M(G.box, b, .2, 3, 2.9, x, 1.5, -.1));
  for (let i = 0; i < 10; i++) { const r = M(G.box, i % 2 ? a : b, .56, .08, 4.4, -2.52 + i * .56, 3.15, .4); r.rotation.x = .1; g.add(r); }
  const s = signBoard(k.name.toUpperCase(), k.fg, k.bg, 5, 1.1); s.position.set(0, 3.95, 1.5); g.add(s); g.add(M(G.box, top, 5.2, 1.25, .12, 0, 3.95, 1.4));
  for (const x of [-1.6, 1.6]) g.add(M(G.cyl, b, .34, .1, .34, x, 1.2, 1.2), M(G.sph, a, .26, .2, .26, x, 1.35, 1.2), M(G.sph, neon(k.a, .5), .08, .08, .08, x, 1.56, 1.2));
  g.add(M(G.cyl, mat(0x9fd8ff, { transparent: true, opacity: .6, roughness: .1 }), .25, .6, .25, 0, 1.45, 1.1));
  X.place({ g, obs: [[-2, 1.2, .6], [-1, 1.2, .6], [0, 1.2, .6], [1, 1.2, .6], [2, 1.2, .6], [-2.5, 0, .5], [2.5, 0, .5], [-2.4, -1.2, .6], [2.4, -1.2, .6], [-1.2, -1.5, .7], [0, -1.5, .7], [1.2, -1.5, .7]] }, k.pos.x, k.pos.z, k.rot, null, 'big');
  const c = Math.cos(k.rot), sn = Math.sin(k.rot), w = (x, z) => new THREE.Vector3(k.pos.x + x * c + z * sn, 0, k.pos.z - x * sn + z * c), p = X.makeCharacter({ body: k.a, hat: k.b, cape: k.b, mask: false });
  p.g.position.copy(w(0, -.2)); p.g.rotation.y = k.rot; X.scene.add(p.g); dyn.push({ g: p.g, pos: p.g.position, far: 80, update(t, dt) { X.animPerson(p, 'idle', dt, 0); } });
  X.FOOD.push(Object.assign({}, k, { pos: k.pos, rot: k.rot, front: w(0, 3), counter: w(0, 2.4) }));
}
// places to hide from the Rangers, and free costumes, all over the new streets
function hideouts() {
  X.withRng(20008, () => { // the top of the circle
    for (let i = 0; i < 15; i++) { const h = 10.12 + i * .26, r = STREETS[(i * 5 + 2) % STREETS.length][1], q = clockPos(h, r + (i % 2 ? 4.2 : -4.2)); if (!voidAt(q.x, q.z, 2)) X.porta(q.x, q.z, -h / 12 * TAU + (i % 2 ? 0 : Math.PI)); }
    for (let i = 0; i < 13; i++) { const q = clockPos(R(10.1, 13.9), STREETS[Math.floor(R(0, STREETS.length))][1] + R(-3, 3)); if (!voidAt(q.x, q.z, 2)) X.addBike(q.x, q.z, R(0, TAU)); }
  });
  for (let i = 0; i < 30; i++) { const h = 2.12 + i * .26, r = STREETS[(i * 5) % STREETS.length][1]; const q = clockPos(h, r + (i % 2 ? 4.2 : -4.2)); if (inRunway(h, r, 5) || voidAt(q.x, q.z, 2)) continue; X.porta(q.x, q.z, -h / 12 * TAU + (i % 2 ? 0 : Math.PI)); }
  X.withRng(20032, () => { for (const p of PLACES) if (p.mid) { const q = at(p, -(p.R - 4) * .8, (p.R - 4) * .56); X.porta(q.x, q.z, rotAt(p, Math.PI * .7)); if (R(0, 1) < .75) { const b = at(p, (p.R - 6) * .5, (p.R - 6) * .84); X.addBike(b.x, b.z, R(0, TAU)); } } });
  for (const p of PLACES) if (!p.mid) { const q = at(p, -(p.R - 9), 18); X.porta(q.x, q.z, rotAt(p, Math.PI / 2)); }
  for (const id of ['square', 'fair', 'market', 'alley', 'row', 'harbor', 'rocket', 'cove', 'henge']) { const p = PL[id], q = at(p, p.R - 10, 18); X.rack(q.x, q.z, rotAt(p, -Math.PI / 2)); }
  for (const id of ['skate', 'skate', 'skate', 'skate', 'square', 'square', 'fair', 'market', 'bones', 'harbor', 'row', 'alley', 'pyramid', 'coaster', 'henge', 'light', 'rocket', 'cove']) { const p = PL[id], a = R(0, TAU), q = at(p, Math.sin(a) * (p.R - 12), Math.cos(a) * (p.R - 12)); X.addBike(q.x, q.z, R(0, TAU)); }
  for (let i = 0; i < 26; i++) { const h = R(2.1, 9.9), r = STREETS[Math.floor(R(0, STREETS.length))][1]; if (!inRunway(h, r, 6)) { const q = clockPos(h, r + R(-3, 3)); X.addBike(q.x, q.z, R(0, TAU)); } }
}

// ================= landmarks =================
const LAND = {
  square(p) { // the golden phoenix
    const g = new THREE.Group(), gold = mat(0xf0b63a, { roughness: .25, metalness: .7 }), deep = mat(0xd9682a, { roughness: .35, metalness: .5 }), stone = mat(0x8a7560, { roughness: .9 });
    [[9, .8, .4], [7.4, .8, 1.2], [5.8, 1.4, 2.3]].forEach(([r, h, y]) => g.add(M(G.cyl, stone, r, h, r, 0, y, 0))); for (const [r, y] of [[9.05, .82], [7.45, 1.62]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .07, 6, 48), neon(0xffb35a, .9)); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    g.add(M(G.sph, gold, 2.7, 4.6, 2.5, 0, 8.6, 0), M(G.sph, gold, 1.35, 2.6, 1.35, 0, 13.4, .5), M(G.sph, gold, 1.7, 1.6, 1.8, 0, 15.8, .8)); const beak = M(G.cone6, deep, .6, 2.2, .6, 0, 15.5, 3.2); beak.rotation.x = Math.PI / 2 + .25; g.add(beak);
    for (const s of [-1, 1]) { g.add(M(G.sph, neon(0x46f1ff, 1), .28, .28, .28, s * 1.15, 16.2, 2.05)); for (let i = 0; i < 11; i++) { const L = 7 + i * .95, a = 1.35 - i * .19, f = M(G.box, i % 3 === 1 ? neon(0xffb35a, .35) : i % 2 ? gold : deep, 1.25, L, .3, 0, 0, 0), w = new THREE.Group(); f.position.y = L / 2; w.add(f, M(G.cone4, gold, .62, 1.5, .2, 0, L + .6, 0)); w.position.set(s * 1.9, 9.6 + i * .12, -.4 - i * .05); w.rotation.z = -s * a; g.add(w); } }
    for (let i = 0; i < 7; i++) { const f = M(G.box, i % 2 ? deep : gold, .9, 9, .25, (i - 3) * .9, 4.4, -4.2 - Math.abs(i - 3) * .2); f.rotation.x = -.62; f.rotation.z = (i - 3) * .1; g.add(f); } for (let i = 0; i < 5; i++) { const f = M(G.cone4, neon(0xff6b35, .8), .3, 2.6, .3, (i - 2) * .5, 18.2 - Math.abs(i - 2) * .35, .2); f.rotation.z = -(i - 2) * .28; g.add(f); }
    put3(g, [[0, 0, 9.2]], p, 0, 0); chest('square', at(p, -12, -10));
  },
  fair(p) { ferris(p); carousel(p); trampolines(p, [[18, 34], [26, 34], [34, 34]]); const s = signBoard('DUST DEVIL FAIR', '#ffd23f', '#2a0a1c', 16, 3.4), g = new THREE.Group(); s.position.y = 8.6; g.add(s, M(G.box, mat(0x5b4632), .7, 10, .7, -8.4, 5, 0), M(G.box, mat(0x5b4632), .7, 10, .7, 8.4, 5, 0), M(G.box, neon(0xff4fa8, .9), 17, .18, .18, 0, 10.2, 0)); put3(g, [[-8.4, 0, .7], [8.4, 0, .7]], p, 0, 54); chest('fair', at(p, -30, 40)); },
  market(p) { // a pagoda of lanterns in the middle, and a stall that sells mystery gifts
    const g = new THREE.Group(), red = mat(0xa8262a, { roughness: .6 }), wood = mat(0x5b3a22); let y = 0; for (let i = 0; i < 5; i++) { const w = 4.4 - i * .65; g.add(M(G.box, wood, w, 2.4, w, 0, y + 1.2, 0)); const r = M(G.cone4, red, w * 1.25, 1.5, w * 1.25, 0, y + 3, 0); r.rotation.y = Math.PI / 4; g.add(r); for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(M(G.sph, neon(0xffb35a, .9), .3, .38, .3, a * w * .84, y + 2.1, b * w * .84)); y += 3.1; } g.add(M(G.cone6, neon(0xffd23f, .8), .35, 2.2, .35, 0, y + 1, 0)); put3(g, [[0, 0, 3.1]], p, 0, 0);
    for (let i = -4; i <= 4; i++) X.strand(at(p, i * 6, -18).setY(5.2), at(p, i * 6, 30).setY(5.2), 22, [0xffb35a, 0xff6b35, 0xff4fa8]);
    const q = at(p, 40, 20), pos = at(p, 37.6, 20); X.place({ g: stall(0x9b6bff, 0xffd23f).g, obs: stall(0, 0).obs }, q.x, q.z, rotAt(p, -Math.PI / 2), null, 'big'); const sb = signBoard('MYSTERY GIFTS', '#ffd23f', '#1c0f30', 3.8, .9); const sg = new THREE.Group(); sb.position.set(0, 3.5, 1.2); sg.add(sb); X.place({ g: sg, obs: [] }, q.x, q.z, rotAt(p, -Math.PI / 2), null, 'big');
    actions.push({ pos, r: 2.6, prompt: () => '<kbd>E</kbd>Buy a mystery gift · $25', act() { if (!X.spend(25)) return; const it = X.GIFTS[Math.floor(Math.random() * X.GIFTS.length)]; X.state.gifts.push(it); X.sfx.chime(); X.toast(`The vendor hands you a ${it}. Somebody out there would love it.`); X.saveGame(); } }); chest('market', at(p, -34, -22));
  },
  alley(p) { // a tunnel of light between the clubs
    const g = new THREE.Group(), C = [0xff4fa8, 0x46f1ff, 0xb4ff39, 0xffd23f, 0x9b6bff]; for (let i = 0; i < 11; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(6.5, .16, 6, 5, Math.PI), neon(C[i % 5], .9)); t.position.set(0, 0, -30 + i * 6); g.add(t); } put3(g, [], p, 0, 0); chest('alley', at(p, 0, -44));
  },
  row(p) { // the giant mirror ball
    const g = new THREE.Group(), tr = mat(0x8a8e96, { metalness: .8, roughness: .35 }); for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) { g.add(M(G.box, tr, .7, 27, .7, x, 13.5, z)); } g.add(M(G.box, tr, 19, .6, .6, 0, 27, -9), M(G.box, tr, 19, .6, .6, 0, 27, 9), M(G.box, tr, .6, .6, 19, -9, 27, 0), M(G.box, tr, .6, .6, 19, 9, 27, 0), M(G.box, tr, 25, .5, .5, 0, 27, 0).rotateY(Math.PI / 4), M(G.cyl, tr, .18, 3, .18, 0, 25.5, 0)); put3(g, [[-9, -9, .8], [9, -9, .8], [-9, 9, .8], [9, 9, .8]], p, 0, 0);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .08, metalness: 1, flatShading: true, emissive: 0x6a4a8a, emissiveIntensity: .25 })); b.castShadow = true; move(b, p, 0, 0, 0, 1500, t => { b.rotation.y = t * .25; }, 17); chest('row', at(p, 0, -44));
  },
  skate(p) { // big ramps, a spine and bikes
    const add = (x, z, ry, L, h, w) => { const q = at(p, x, z); X.addRamp(q.x, q.z, rotAt(p, ry), L, h, w); }; add(0, -40, 0, 26, 9, 9); add(0, 40, Math.PI, 20, 6, 9); for (const s of [-1, 1]) { add(s * 24, -22, 0, 12, 3.4, 5); add(s * 24, 22, Math.PI, 12, 3.4, 5); add(s * 42, 0, -s * Math.PI / 2, 14, 4.2, 8); add(s * 12, 0, s * Math.PI / 2, 6, 1.8, 4); }
    const g = new THREE.Group(), s = signBoard('SKATE CANYON', '#46f1ff', '#0a1f33', 14, 3); s.position.y = 8; g.add(s, M(G.box, mat(0x4a4a55), .5, 9.5, .5, -7.3, 4.75, 0), M(G.box, mat(0x4a4a55), .5, 9.5, .5, 7.3, 4.75, 0)); put3(g, [[-7.3, 0, .6], [7.3, 0, .6]], p, 0, 54); trampolines(p, [[-34, 34], [34, 34]]); chest('skate', at(p, -36, -38));
  },
  bones(p) { // the dinosaur
    const g = new THREE.Group(), b = mat(0xe9dfc4, { roughness: .85 }), seg = (x0, y0, z0, x1, y1, z1, w) => { const a = new THREE.Vector3(x0, y0, z0), c = new THREE.Vector3(x1, y1, z1), L = a.distanceTo(c), m = M(G.hex, b, w, L, w, 0, 0, 0); m.position.copy(a).lerp(c, .5); m.quaternion.setFromUnitVectors(UP, c.clone().sub(a).normalize()); g.add(m, M(G.sph, b, w * 1.5, w * 1.5, w * 1.5, x0, y0, z0)); };
    const sp = []; for (let i = 0; i <= 26; i++) { const t = i / 26, z = -26 + t * 44; sp.push([Math.sin(t * 4) * 1.5 * (1 - t), t < .45 ? 5 + t * 11 : t < .72 ? 10 + Math.sin((t - .45) * 5.8) * 1.4 : 11.4 + (t - .72) * 18, z]); }
    for (let i = 0; i < 26; i++) { const w = .22 + Math.sin(i / 26 * Math.PI) * .42; seg(...sp[i], ...sp[i + 1], w); if (i > 3) g.add(M(G.cone4, b, .2, 1.3 * Math.sin(i / 26 * Math.PI) + .3, .5, sp[i][0], sp[i][1] + .8, sp[i][2])); }
    for (let i = 12; i < 19; i++) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(3.3 - Math.abs(i - 15) * .3, .2, 6, 12, Math.PI * .85), b); r.scale.y = 1.35; r.position.set(sp[i][0], sp[i][1] - 3.6, sp[i][2]); r.rotation.y = s > 0 ? 0 : Math.PI; r.rotation.z = -.6; g.add(r); }
    for (const s of [-1, 1]) { seg(s * 1.2, 9.6, -6, s * 3.4, 6, -2.5, .55); seg(s * 3.4, 6, -2.5, s * 3.1, 2.4, -6.4, .42); seg(s * 3.1, 2.4, -6.4, s * 3.1, .4, -3.6, .34); for (const q of [-1, 0, 1]) seg(s * 3.1, .4, -3.6, s * 3.1 + q, .15, -1.6, .2); seg(s * 1.6, 10.2, 8.2, s * 2.4, 8, 10, .24); seg(s * 2.4, 8, 10, s * 1.8, 7.4, 11.6, .18); }
    const h = new THREE.Group(); h.position.set(...sp[26]); h.add(M(G.box, b, 2.8, 2.4, 3.2, 0, .7, 1), M(G.box, b, 2.2, 1.5, 4, 0, .5, 4.2)); const jaw = M(G.box, b, 2, .6, 5.6, 0, -1.4, 3); jaw.rotation.x = .28; h.add(jaw); for (const s of [-1, 1]) { h.add(M(G.sph, neon(0xff6b35, .9), .4, .45, .4, s * 1.35, 1.2, 1.4)); for (let i = 0; i < 7; i++) h.add(M(G.cone4, mat(0xffffff, { roughness: .4 }), .17, .8, .17, s * 1, -.5, 2.6 + i * .55).rotateX(Math.PI), M(G.cone4, mat(0xffffff, { roughness: .4 }), .15, .6, .15, s * .9, -1.5 - i * .13 + .45, 2.2 + i * .5)); } g.add(h);
    put3(g, [[3.1, -3.4, 1], [-3.1, -3.4, 1], [3.2, -6, .8], [-3.2, -6, .8]], p, 0, 2); const r = new THREE.Group(); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(4.6, .3, 6, 10, Math.PI * .46), b); t.position.set(0, 0, i * 3); t.rotation.y = s > 0 ? 0 : Math.PI; r.add(t); } put3(r, [], p, 34, -8, 0, 'big'); chest('bones', at(p, 34, -1));
  },
  rocket(p) {
    const g = new THREE.Group(), w = mat(0xf2efe8, { roughness: .35, metalness: .15 }), red = mat(0xd7263d, { roughness: .4 }), st = mat(0x6a6e76, { metalness: .6, roughness: .5 });
    g.add(M(G.cyl, w, 3.4, 30, 3.4, 0, 20, 0), M(G.cyl, red, 3.45, 2, 3.45, 0, 33, 0), M(G.cyl, red, 3.45, 1.2, 3.45, 0, 10, 0), M(G.cone6, red, 3.5, 9, 3.5, 0, 39.5, 0), M(G.cyl, st, 2.2, 3, 2.2, 0, 3.8, 0), M(G.cyl, neon(0xff9a1f, .9), 1.7, .5, 1.7, 0, 2.2, 0)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, f = M(G.box, red, 4.6, 9, .5, Math.cos(a) * 4.6, 7, Math.sin(a) * 4.6); f.rotation.y = -a; g.add(f); } for (let i = 0; i < 4; i++) g.add(M(G.sph, neon(0x46f1ff, .8), .9, .9, .35, 0, 16 + i * 4.5, 3.25));
    for (let y = 0; y < 42; y += 6) { g.add(M(G.box, st, 4.4, .35, .35, -9, y + 6, 2), M(G.box, st, 4.4, .35, .35, -9, y + 6, -2)); const d = M(G.box, st, .25, 7.4, .25, -9, y + 3, 2); d.rotation.z = .62 * (y % 12 ? 1 : -1); g.add(d); } for (const x of [-11, -7]) for (const z of [-2, 2]) g.add(M(G.box, st, .45, 43, .45, x, 21.5, z)); g.add(M(G.box, st, 6, .5, 2, -4.6, 30, 0), M(G.cyl, mat(0x4a4a50), 12, .5, 12, 0, .05, 0), M(G.sph, neon(0xff3b2e, 1), .5, .5, .5, -9, 43.5, 0));
    const t = new THREE.Mesh(new THREE.TorusGeometry(11.6, .12, 6, 40), neon(0xffd23f, .9)); t.rotation.x = Math.PI / 2; t.position.y = .35; g.add(t); put3(g, [[0, 0, 2.6], [4.6, 0, 1.6], [-4.6, 0, 1.6], [0, 4.6, 1.6], [0, -4.6, 1.6], [-9, 2, .8], [-9, -2, .8]], p, 0, -6);
    const b = new THREE.Group(); b.add(M(G.cyl, st, .5, 1, .5, 0, .5, 0), M(G.cyl, neon(0xff3b2e, 1), .36, .16, .36, 0, 1.06, 0)); const q = put3(b, [[0, 0, .6]], p, 0, 8, 0, 'big'); actions.push({ pos: q, r: 3, prompt: () => '<kbd>E</kbd>Press the big red button', act() { ride(); X.launch(112); X.stuntText('LIFTOFF!', 'Space opens your glider. V spreads your wings.'); X.sfx.boom(); for (let i = 0; i < 30; i++) X.emitPuff(q.x + (Math.random() - .5) * 9, q.z + (Math.random() - .5) * 9, 2.2, .5); } }); chest('rocket', at(p, -20, -22));
  },
  cove(p) { // a pirate ship stuck in the dust
    const g = new THREE.Group(), S = 18, A = 10, pos = [], idx = [], L = 17, W = 5.4; for (let i = 0; i <= S; i++) { const t = i / S * 2 - 1, w = W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), .6), top = 5.2 + t * t * 2.6; for (let j = 0; j <= A; j++) { const a = j / A * Math.PI; pos.push(Math.cos(a) * w, top - Math.pow(Math.sin(a), .6) * (top + .6), t * L); } } for (let i = 0; i < S; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setIndex(idx); hg.computeVertexNormals(); const hull = new THREE.Mesh(hg, mat(0x5a3418, { roughness: .85, side: THREE.DoubleSide })), wood = mat(0x8a5a30, { roughness: .8 }), sail = mat(0xe9dfc8, { roughness: 1, side: THREE.DoubleSide });
    g.add(hull, M(G.box, wood, 8.6, .25, 21, 0, 4.3, 0), M(G.box, mat(0xd9a441, { roughness: .4, metalness: .4 }), .3, .3, 22, 5.1, 5.35, 0), M(G.box, mat(0xd9a441, { roughness: .4, metalness: .4 }), .3, .3, 22, -5.1, 5.35, 0), M(G.box, wood, 7, 2.6, 5.4, 0, 5.8, -11.6)); for (let i = 0; i < 3; i++) g.add(M(G.box, neon(0xffb35a, .8), 1, 1, .15, (i - 1) * 2, 5.9, -14.35));
    for (const [z, h, w] of [[8, 17, 9], [0, 22, 12], [-8.5, 15, 8]]) { g.add(M(G.cyl, wood, .35, h, .35, 0, 4 + h / 2, z)); for (const k of [.45, .8]) { g.add(M(G.cyl, wood, .16, w * (1.25 - k * .5), .16, 0, 4 + h * k + h * .14, z).rotateZ(Math.PI / 2)); const s = new THREE.Mesh(new THREE.PlaneGeometry(w * (1.1 - k * .4), h * .28, 6, 4), sail), q = s.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.cos(q.getX(i) / w * 2.4) * 1.5); s.geometry.computeVertexNormals(); s.position.set(0, 4 + h * k, z + .3); g.add(s); } } g.add(M(G.cyl, wood, 1, 1, 1, 0, 22, 0), M(G.box, mat(0x16161c, { side: THREE.DoubleSide }), 2.6, 1.6, .05, 1.4, 25.6, 0)); const bow = M(G.cyl, wood, .22, 9, .22, 0, 8.6, 19.5); bow.rotation.x = 1.1; g.add(bow); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.add(M(G.cyl, mat(0x22242a, { metalness: .5 }), .28, 1.6, .28, s * 5, 3.6, -7 + i * 3.6).rotateZ(Math.PI / 2));
    g.rotation.z = .1; const w = new THREE.Group(); w.add(g); g.position.y = -.4; const obs = []; for (let i = -7; i <= 7; i++) obs.push([0, i * 2.2, 5.2 * Math.pow(1 - Math.pow(Math.abs(i / 8), 2.6), .6)]); put3(w, obs, p, 0, -6, .5); chest('cove', at(p, 18, -22));
  },
  harbor(p) { balloons(p); const g = new THREE.Group(), w = mat(0x8a5a30, { roughness: .85 }); g.add(M(G.box, w, 6, .3, 12, 0, .15, 0)); for (const x of [-2.8, 2.8]) for (const z of [-5.5, 0, 5.5]) g.add(M(G.cyl, w, .2, 1.6, .2, x, .8, z)); const s = signBoard('BALLOON RIDES', '#ff9ed0', '#1c1030', 6, 1.4); s.position.set(0, 4.4, 5.6); g.add(s, M(G.box, w, .25, 5, .25, -2.9, 2.5, 5.6), M(G.box, w, .25, 5, .25, 2.9, 2.5, 5.6)); put3(g, [[-2.8, 5.5, .4], [2.8, 5.5, .4]], p, 0, 15, 0, 'big'); chest('harbor', at(p, 8, -50)); },
  canyon(p) { const g = new THREE.Group(), m = mat(0x9a4a2a, { roughness: 1, flatShading: true }), obs = []; for (let i = 0; i < 16; i++) { const a = Math.PI * .62 + i / 15 * Math.PI * .76, r = 43 + R(-2, 3), h = R(7, 17), x = Math.sin(a) * r, z = Math.cos(a) * r, k = R(3, 5); const b = M(G.hex, m, k, h, k, x, h / 2 - .4, z); b.rotation.set(R(-.07, .07), R(0, 2), R(-.07, .07)); g.add(b, M(G.box, neon(0xff6b35, .6), .25, h * .6, .25, x * .91, h * .35, z * .91)); obs.push([x, z, k]); } put3(g, obs, p, 0, 0); chest('canyon', at(p, -38, 20)); },
  lotus(p) { const g = new THREE.Group(), obs = [], C = [0xff4fa8, 0x9b6bff, 0x46f1ff, 0xff8cc6]; for (let i = 0; i < 9; i++) { const a = Math.PI * .55 + i / 8 * Math.PI * .9, r = i % 2 ? 42 : 36, x = Math.sin(a) * r, z = Math.cos(a) * r, H = R(5, 11), c = neon(C[i % 4], .3); g.add(M(G.cyl, mat(0x2f8e70), .3, H, .3, x, H / 2, z), M(G.sph, neon(0xffd23f, .8), .9, .7, .9, x, H + .6, z)); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU, q = M(G.cone4, c, 1, 4.4, .3, x + Math.cos(b) * 1.7, H + 1.5, z + Math.sin(b) * 1.7); q.rotation.order = 'YXZ'; q.rotation.y = -b + Math.PI / 2; q.rotation.x = .75; g.add(q); } obs.push([x, z, .6]); } put3(g, obs, p, 0, 0); chest('lotus', at(p, 38, 20)); },
  coaster, maze, chess,
  pyramid(p) {
    const g = new THREE.Group(), k = Math.SQRT2, body = new THREE.Mesh(new THREE.CylinderGeometry(PYR.t * k, PYR.b * k, PYR.h, 4, 16).toNonIndexed(), mat(0xc9a56a, { roughness: .95, flatShading: true })); body.geometry.computeVertexNormals(); body.rotation.y = Math.PI / 4; body.position.y = PYR.h / 2; g.add(body);
    for (let i = 1; i < 6; i++) { const y = i * PYR.h / 6, w = PYR.b - (PYR.b - PYR.t) * i / 6 + .06; for (const s of [-1, 1]) g.add(M(G.box, neon(i % 2 ? 0xffb35a : 0xff4fa8, .7), w * 2, .16, .16, 0, y, s * w), M(G.box, neon(i % 2 ? 0xffb35a : 0xff4fa8, .7), .16, .16, w * 2, s * w, y, 0)); }
    const L = Math.hypot((PYR.b - PYR.t) * k, PYR.h); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, m = (PYR.b + PYR.t) / 2 * k, e = M(G.box, neon(0x46f1ff, .8), .28, L, .28, Math.sin(a) * m, PYR.h / 2, Math.cos(a) * m); e.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.sin(a) * (PYR.t - PYR.b) * k, PYR.h, Math.cos(a) * (PYR.t - PYR.b) * k).normalize()); g.add(e); }
    for (const s of [-1, 1]) for (let i = -35; i <= 35; i += 7) for (const [x, z] of [[i, s * 35], [s * 35, i]]) { const q = at(p, x, z); X.obstacles.push({ x: q.x, z: q.z, r: 5, ramp: true }); } // solid for cars and crowds, a ramp for Phoenix
    put3(g, [], p, 0, 0); const cap = new THREE.Mesh(new THREE.OctahedronGeometry(2.4), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb020, emissiveIntensity: 1.6, roughness: .2 })); move(cap, p, 0, 0, 0, 1800, t => { cap.rotation.y = t * .6; cap.position.y = PYR.h + 7 + Math.sin(t) * .6; }, PYR.h + 7); chest('pyramid', at(p, 1.6, 1.6), PYR.h);
  },
  ufo(p) {
    const g = new THREE.Group(), m = mat(0xaab4c0, { metalness: .85, roughness: .25 }); g.add(M(G.sph, m, 12, 2, 12, 0, 0, 0), M(G.sph, mat(0x6a7684, { metalness: .8, roughness: .3 }), 7, 1.6, 7, 0, -1, 0), M(G.sph, neon(0x9dff3a, .4), 4.4, 3.2, 4.4, 0, 1.4, 0)); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.add(M(G.sph, neon([0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39][i % 4], 1), .5, .35, .5, Math.cos(a) * 10.4, -.6, Math.sin(a) * 10.4)); }
    const s = merged(g); const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 6, 25, 28, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9dff3a), transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = -13.5; s.add(beam); let cool = 0;
    move(s, p, 0, 0, 0, 1500, (t, dt) => { s.rotation.y = t * .4; s.position.y = 26 + Math.sin(t * .8) * 1.2; beam.material.opacity = .12 + .07 * Math.sin(t * 3); cool -= dt; const P = X.P; if (cool <= 0 && !P.vehicle && !P.sky && !P.ride && !P.flying && P.pos.y < 2 && (P.pos.x - p.x) ** 2 + (P.pos.z - p.z) ** 2 < 25) { cool = 6; ride(); if (!(X.moonTrip && X.moonTrip(p))) { X.launch(86); X.stuntText('Beamed up!', 'They had a look and let you go.'); } } }, 26); // the beam takes Phoenix to the Moon (moon.js)
    const c = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(6, .2, 6, 40), neon(0x9dff3a, .9)); t.rotation.x = Math.PI / 2; t.position.y = .1; c.add(t); for (let i = 0; i < 3; i++) { const u = new THREE.Mesh(new THREE.TorusGeometry(11 + i * 6, .5, 4, 48), mat(0xa88f66, { roughness: 1 })); u.rotation.x = Math.PI / 2; u.position.y = -.2; c.add(u); } put3(c, [], p, 0, 0, 0, 'big'); chest('ufo', at(p, 26, 12));
  },
  henge(p) { const g = new THREE.Group(), m = mat(0x8d8a84, { roughness: 1 }), obs = [], n = 16; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a) * 22, z = Math.cos(a) * 22, s = M(G.box, m, 2.6, 8, 1.6, x, 4, z); s.rotation.y = a; g.add(s); obs.push([x, z, 1.4]); if (i % 4 !== 3) { const b = (i + .5) / n * TAU, l = M(G.box, m, 9.2, 1.3, 1.9, Math.sin(b) * 21.8, 8.6, Math.cos(b) * 21.8); l.rotation.y = b; g.add(l); } } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3, x = Math.sin(a) * 10, z = Math.cos(a) * 10, s = M(G.box, m, 3, 11, 2, x, 5.4, z); s.rotation.y = a; g.add(s, M(G.box, neon(0x46f1ff, .6), .14, 6, .1, x - Math.sin(a) * 1.05, 5, z - Math.cos(a) * 1.05).rotateY(a)); obs.push([x, z, 1.7]); } g.add(M(G.cyl, m, 3, .9, 3, 0, .45, 0)); obs.push([0, 0, 3]); put3(g, obs, p, 0, 0); chest('henge', at(p, 0, 4.6)); },
  light(p) {
    const g = new THREE.Group(); for (let i = 0; i < 8; i++) g.add(new THREE.Mesh(new THREE.CylinderGeometry(4.6 - (i + 1) * .28, 4.6 - i * .28, 5, 20), mat(i % 2 ? 0xd7263d : 0xf4f1ea, { roughness: .6 })).translateY(2.5 + i * 5)); const d = mat(0x2a2a30, { metalness: .5 }); g.add(M(G.cyl, d, 4, .5, 4, 0, 40.2, 0), M(G.cyl, neon(0xffe6a0, 1.1), 1.6, 3.4, 1.6, 0, 42.2, 0), M(G.cone6, mat(0xd7263d), 3.2, 2.8, 3.2, 0, 45.4, 0)); for (let i = 0; i < 8; i++) g.add(M(G.box, d, .16, 3.6, .16, Math.cos(i / 8 * TAU) * 2.8, 42.2, Math.sin(i / 8 * TAU) * 2.8)); put3(g, [[0, 0, 4.7]], p, 0, 0);
    const geo = new THREE.CylinderGeometry(.8, 12, 190, 18, 1, true); geo.translate(0, -95, 0); geo.rotateX(-Math.PI / 2); const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe6a0), transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), b = new THREE.Group(); soft(m, 'z', true); b.add(new THREE.Mesh(geo, m), new THREE.Mesh(geo, m)); b.children[1].rotation.y = Math.PI; move(b, p, 0, 0, 0, 1800, t => { b.rotation.y = t * .5; m.opacity = X.night * .11; b.visible = b.visible && X.night > .3; }, 42.2); chest('light', at(p, -7, -5));
  },
  duck(p) { const g = new THREE.Group(), y = mat(0xffd23f, { roughness: .35 }), o = mat(0xff8a1f, { roughness: .4 }); g.add(M(G.sph, y, 6.4, 4.6, 8, 0, 4, 0), M(G.sph, y, 4, 3.9, 4, 0, 10.6, 4), M(G.sph, o, 2.1, .55, 2, 0, 10.2, 8.2), M(G.sph, o, 1.8, .45, 1.6, 0, 9.5, 7.9)); const t = M(G.cone6, y, 2, 4, 2, 0, 6.6, -7.6); t.rotation.x = -.9; g.add(t); for (const s of [-1, 1]) { g.add(M(G.sph, mat(0x16161c, { roughness: .1 }), .6, .7, .5, s * 1.8, 11.9, 7.3), M(G.sph, mat(0xffffff), .2, .22, .15, s * 1.7, 12.2, 7.75)); const w = M(G.sph, y, 1, 2.6, 4.6, s * 6, 4.8, -.6); w.rotation.x = .3; g.add(w); } put3(g, [[0, -2.5, 6], [0, 3.5, 5.6]], p, 0, 0); chest('duck', at(p, 0, -13)); },
};
function trampolines(p, l) {
  for (const [x, z] of l) { const g = new THREE.Group(); g.add(M(G.cyl, mat(0x15151a, { roughness: .9 }), 2.2, .12, 2.2, 0, .62, 0)); const t = new THREE.Mesh(new THREE.TorusGeometry(2.35, .16, 8, 32), neon(pick([0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39]), .7)); t.rotation.x = Math.PI / 2; t.position.y = .62; g.add(t); for (let i = 0; i < 6; i++) g.add(M(G.cyl, mat(0x55555e, { metalness: .6 }), .06, .62, .06, Math.cos(i / 6 * TAU) * 2.3, .31, Math.sin(i / 6 * TAU) * 2.3)); const q = put3(g, [], p, x, z, 0, 'big'); bounce.push(q); }
}
const bounce = [];
function maze(p) { // a fresh-looking maze from a fixed seed: every cell connects, so there is always a way in
  const n = 15, S = 5, g = new THREE.Group(), obs = [], wm = mat(0xb48a5a, { roughness: .95 }), seen = new Set([7 * n + 7]), open = new Set(), st = [[7, 7]], key = (a, b, c, d) => a < c || b < d ? `${a},${b},${c},${d}` : `${c},${d},${a},${b}`;
  while (st.length) { const [x, z] = st[st.length - 1], o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < n && z + b >= 0 && z + b < n && !seen.has((z + b) * n + x + a)); if (!o.length) { st.pop(); continue; } const [a, b] = pick(o); seen.add((z + b) * n + x + a); open.add(key(x, z, x + a, z + b)); st.push([x + a, z + b]); }
  const off = n * S / 2, wall = (cx, cz, along) => { g.add(M(G.box, wm, along ? S + .5 : .5, 3.4, along ? .5 : S + .5, cx, 1.7, cz), M(G.box, neon(0xffb35a, .45), along ? S + .5 : .1, .08, along ? .1 : S + .5, cx, 3.44, cz)); for (let i = -2; i <= 2; i++) obs.push([cx + (along ? i * 1.15 : 0), cz + (along ? 0 : i * 1.15), .7]); };
  for (let z = 0; z <= n; z++) for (let x = 0; x < n; x++) { if (z === n && x === 7) continue; if (z === 0 || z === n || !open.has(key(x, z - 1, x, z))) wall((x + .5) * S - off, z * S - off, true); } for (let x = 0; x <= n; x++) for (let z = 0; z < n; z++) if (x === 0 || x === n || !open.has(key(x - 1, z, x, z))) wall(x * S - off, (z + .5) * S - off, false);
  put3(g, obs, p, 0, 0, 0, 'big'); p.gps = at(p, 0, off + 4); const f = new THREE.Group(); f.add(M(G.cyl, mat(0x77787a), .1, 11, .1, 0, 5.5, 0), M(G.sph, neon(0xffd23f, 1), .7, .7, .7, 0, 11.4, 0)); put3(f, [], p, 1.6, 1.6); chest('maze', at(p, 0, 0));
}
function chess(p) {
  const g = new THREE.Group(), C = 5.6, L = (pr, m, x, z) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 12), m); o.position.set(x, 0, z); g.add(o); }, W = mat(0xf1ece1, { roughness: .4 }), K = mat(0x2a1c2e, { roughness: .35 }), obs = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) g.add(M(G.box, mat((i + j) % 2 ? 0xe6dcc3 : 0x3a2a3a, { roughness: .8 }), C, .08, C, (i - 3.5) * C, .04, (j - 3.5) * C)); const base = [[1.5, 0], [1.5, .5], [1, .9], [.65, 1.6]];
  for (const [m, r0, r1] of [[W, 7, 6], [K, 0, 1]]) for (let i = 0; i < 8; i++) { const x = (i - 3.5) * C; let z = (r1 - 3.5) * C; if (i === 4 && m === W) z = (4 - 3.5) * C; if (i === 4 && m === K) z = (3 - 3.5) * C; L([...base, [.5, 3], [.9, 3.2], [.95, 3.9], [.5, 4.5], [0, 4.7]], m, x, z); obs.push([x, z, 1.5]); z = (r0 - 3.5) * C; obs.push([x, z, 1.6]); const t = [0, 1, 2, 3, 4, 2, 1, 0][i];
    if (t === 0) L([...base, [.8, 4], [1.2, 4.3], [1.2, 5.4], [.8, 5.4], [.8, 4.9], [0, 4.9]], m, x, z); else if (t === 1) { L([...base, [.7, 3], [0, 3.2]], m, x, z); const h = M(G.box, m, 1, 2.6, 1.4, x, 4.2, z); h.rotation.x = m === W ? -.25 : .25; g.add(h, M(G.box, m, .9, .9, 2.2, x, 5.3, z + (m === W ? -.7 : .7))); } else L([...base, [.5, 4.4 + t * .4], [1, 4.7 + t * .4], [.7, 5.8 + t * .4], [0, 6.5 + t * .4]], m, x, z); if (t === 4) g.add(M(G.box, m, .3, 1.6, .3, x, 8.6, z), M(G.box, m, 1, .3, .3, x, 8.8, z)); if (t === 3) g.add(M(G.sph, neon(0xffd23f, .7), .45, .45, .45, x, 8, z)); }
  put3(g, obs, p, 0, 0); chest('chess', at(p, C, C * .5));
}

// ================= rides =================
// P.ride = { big:true, update(dt, inp), prompt(), exit(), heading, dist } : game.js hands the controls over while it is set.
let cur = null;
const ride = () => { X.state.stats.rides = (X.state.stats.rides || 0) + 1; };
function board(o) { const P = X.P; if (P.ride || P.vehicle) return; X.holster(); P.sitting = P.dancing = false; P.flying = false; P.vel.set(0, 0, 0); cur = Object.assign({ big: true, heading: P.heading, dist: 11, pos: P.pos, t: 0 }, o); P.ride = cur; ride(); X.sfx.chime(); if (o.hello) X.toast(o.hello); }
export function hold(dt, inp) { const r = X.P.ride; r.t += dt; r.update(dt, inp); if (X.P.ride === r) X.animPerson(X.player, r.stand ? 'idle' : 'ride', dt, 0); }
export const ridePrompt = () => X.P.ride.prompt();
export function exit() { const r = X.P.ride; if (r && r.big) r.exit(); }
// while Phoenix is on one of these rides the ride owns the keyboard, like the lake boats and Fort vehicles (game.js handleKey)
export function key(code) { return !!(X && cur && X.P.ride === cur) && /^(Key[FQGXZCJV]|Digit\d)$/.test(code); }
function leave(pos, y) { // step off; high up Phoenix spreads his wings instead of falling
  const P = X.P; P.ride = cur = null; X.player.g.rotation.order = 'XYZ'; X.player.g.rotation.set(0, P.heading, 0); if (pos) P.pos.set(pos.x, y || 0, pos.z); P.vy = 0; P.vel.set(0, 0, 0);
  if (P.pos.y - X.groundHeight(P.pos.x, P.pos.z) > 2.5) { P.flying = true; P.onGround = false; P.fv.set(0, 4, 0); X.floatText('Wings out!'); } else { P.pos.y = X.groundHeight(P.pos.x, P.pos.z); P.onGround = true; P.fallTop = P.pos.y; X.collide(P.pos, .45); }
}
function ferris(p) {
  const RW = 22, HY = 25, n = 16, g = new THREE.Group(), st = mat(0xf2efe8, { roughness: .5, metalness: .3 }), C = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39], lx = -14, lz = -20;
  for (const z of [-2.4, 2.4]) { for (const r of [RW, RW * .62]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .22, 6, 64), st); t.position.z = z; g.add(t); } const t = new THREE.Mesh(new THREE.TorusGeometry(RW + .25, .1, 5, 64), neon(z > 0 ? 0xff4fa8 : 0x46f1ff, 1)); t.position.z = z; g.add(t); for (let i = 0; i < n; i++) { const a = i / n * TAU, s = M(G.box, st, .2, RW, .2, Math.cos(a) * RW / 2, Math.sin(a) * RW / 2, z); s.rotation.z = a - Math.PI / 2; g.add(s); for (const k of [.35, .6, .85]) g.add(M(G.sph, neon(C[i % 4], 1), .22, .22, .22, Math.cos(a) * RW * k, Math.sin(a) * RW * k, z + Math.sign(z) * .2)); } }
  for (let i = 0; i < n; i++) { const a = i / n * TAU; g.add(M(G.box, st, .2, .2, 5, Math.cos(a) * RW, Math.sin(a) * RW, 0)); } g.add(M(G.cyl, mat(0xd7263d), 1.6, 6, 1.6, 0, 0, 0).rotateX(Math.PI / 2)); const wheel = merged(g); const root = new THREE.Group(); root.add(wheel); wheel.position.y = HY;
  const cab = new THREE.Group(), red = mat(0xffffff, { roughness: .5 }); cab.add(M(G.cyl, red, 1.35, .9, 1.35, 0, -2.2, 0), M(G.cone6, mat(0xd7263d, { roughness: .6 }), 1.7, .9, 1.7, 0, -.1, 0), M(G.cyl, neon(0xffd23f, .6), 1.38, .12, 1.38, 0, -1.8, 0)); for (let i = 0; i < 4; i++) cab.add(M(G.cyl, st, .05, 1.6, .05, Math.cos(i * TAU / 4) * 1.2, -1.2, Math.sin(i * TAU / 4) * 1.2));
  const cabs = flatten(cab, 1).map(q => { const m = instMesh(q.g, q.m, n); m.castShadow = true; root.add(m); return m; }), mm = new THREE.Matrix4(); let th = 0;
  move(root, p, lx, lz, 0, 1600, (t, dt) => { th = (th + dt * TAU / 75) % TAU; wheel.rotation.z = th; for (let i = 0; i < n; i++) { const a = th + i / n * TAU; mm.makeTranslation(Math.cos(a) * RW, HY + Math.sin(a) * RW, 0); for (const c of cabs) c.setMatrixAt(i, mm); } for (const c of cabs) c.instanceMatrix.needsUpdate = true; });
  const legs = new THREE.Group(); for (const z of [-3.6, 3.6]) for (const s of [-1, 1]) { const L = Math.hypot(HY, 9), b = M(G.box, st, .7, L, .7, s * 4.5, HY / 2, z); b.rotation.z = s * Math.atan2(9, HY); legs.add(b); } legs.add(M(G.box, mat(0x7a5532), 7, .5, 7, 0, .1, 0)); put3(legs, [[-9, 3.6, .7], [9, 3.6, .7], [-9, -3.6, .7], [9, -3.6, .7]], p, lx, lz); const spot = at(p, lx, lz + 6);
  actions.push({ pos: spot, r: 3.6, prompt: () => '<kbd>E</kbd>Ride the Ferris wheel', act() { let k = 0, best = 9; for (let i = 0; i < n; i++) { const s = Math.sin(th + i / n * TAU); if (s < best) { best = s; k = i; } } board({ dist: 13, stand: true, hello: 'Up you go. From the top you can see the whole city.', update(dt) { const a = th + k / n * TAU, q = at(p, lx + Math.cos(a) * RW, lz); X.P.pos.set(q.x, HY + Math.sin(a) * RW - 1.75, q.z); this.heading = p.rot; X.P.heading = p.rot; X.player.g.rotation.set(0, p.rot, 0); }, prompt: () => X.P.pos.y > 5 ? '<kbd>E</kbd>Jump off with your wings out' : '<kbd>E</kbd>Step off', exit() { X.P.pos.y > 5 ? leave() : leave(spot); } }); } }); p.ferris = () => th;
}
function carousel(p) {
  const g = new THREE.Group(), n = 12, lx = 24, lz = -6, gold = mat(0xe0b84a, { roughness: .3, metalness: .6 }); g.add(M(G.cyl, mat(0x8a2a4a), 7.6, .4, 7.6, 0, .3, 0), M(G.cyl, gold, 1.2, 5.4, 1.2, 0, 3, 0)); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, w = new THREE.Mesh(new THREE.CylinderGeometry(.2, 8.2, 2.4, 1, 1, true, a, TAU / 16), mat(i % 2 ? 0xff4fa8 : 0xfff2c0, { side: THREE.DoubleSide, roughness: .8 })); w.position.y = 6.6; g.add(w); g.add(M(G.sph, neon(0xffd23f, 1), .16, .16, .16, Math.sin(a) * 8.1, 5.45, Math.cos(a) * 8.1)); } const top = merged(g);
  const beast = i => { const h = new THREE.Group(), c = mat([0xffffff, 0x9b6bff, 0x46f1ff, 0xff8cc6][i % 4], { roughness: .4 }); h.add(M(G.sph, c, .42, .45, .95, 0, 1.3, 0), M(G.box, c, .3, 1, .4, 0, 1.95, .75), M(G.box, c, .3, .4, .75, 0, 2.4, 1), M(G.cone6, gold, .08, .6, .08, 0, 2.85, 1.1), M(G.cyl, gold, .04, 4.6, .04, 0, 2.9, 0)); for (const x of [-.22, .22]) for (const z of [-.6, .6]) h.add(M(G.box, c, .15, .9, .15, x, .7, z)); return merged(h); }, B = []; for (let i = 0; i < n; i++) { const b = beast(i), a = i / n * TAU; b.position.set(Math.sin(a) * 5.8, .4, Math.cos(a) * 5.8); b.rotation.y = a + Math.PI / 2; top.add(b); B.push(b); }
  const o = move(top, p, lx, lz, 0, 700, t => { top.rotation.y = t * .42; B.forEach((b, i) => { b.position.y = .4 + Math.sin(t * 1.7 + i * 1.9) * .35; }); }), obs = new THREE.Group(); put3(obs, [[0, 0, 7.4]], p, lx, lz, 0, 'big'); const spot = at(p, lx, lz + 9.4), v = new THREE.Vector3();
  actions.push({ pos: spot, r: 3.4, prompt: () => '<kbd>E</kbd>Ride the carousel', act() { board({ dist: 9, hello: 'You picked the unicorn. Obviously.', update() { const b = B[0]; top.updateMatrixWorld(true); b.getWorldPosition(v); X.P.pos.set(v.x, v.y + 1.05, v.z); X.P.heading = this.heading = top.rotation.y + b.rotation.y; X.player.g.rotation.set(0, this.heading, 0); }, prompt: () => '<kbd>E</kbd>Hop off', exit: () => leave(spot) }); } }); return o;
}
function balloons(p) {
  const C = [[0xff4fa8, 0xffd23f], [0x46f1ff, 0xffffff], [0xd7263d, 0xfff2c0], [0x9b6bff, 0xb4ff39], [0xff6b35, 0x2b6cb0], [0x2ee59d, 0xffffff], [0xffd23f, 0x6c4a9e]], make = ([a, b]) => { const g = new THREE.Group(), pr = [[.9, 0], [1.6, 1], [3.6, 4], [5, 7.6], [5.1, 10], [4.2, 12.6], [2.2, 14.4], [.05, 15]].map(([r, y]) => new THREE.Vector2(r, y)); for (let i = 0; i < 16; i++) g.add(new THREE.Mesh(new THREE.LatheGeometry(pr, 2, i / 16 * TAU, TAU / 16), mat(i % 2 ? a : b, { roughness: .6, side: THREE.DoubleSide })).translateY(3.4)); g.add(M(G.box, mat(0x8a5a30, { roughness: .9 }), 1.9, 1.1, 1.9, 0, .55, 0), M(G.box, mat(0x5a3418), 2, .12, 2, 0, 1.12, 0), M(G.sph, neon(0xff9a1f, 1), .3, .5, .3, 0, 2.9, 0)); for (const x of [-.85, .85]) for (const z of [-.85, .85]) g.add(M(G.cyl, mat(0xb9a884), .025, 2.6, .025, x, 2.3, z)); return merged(g); };
  [[-34, -10, 6], [-24, -34, 24], [30, -38, 14], [6, -44, 40], [-44, 22, 18], [46, 14, 30]].forEach(([x, z, y], i) => { const b = make(C[i + 1]); move(b, p, x, z, i, 1700, t => { b.position.y = y + Math.sin(t * .4 + i * 2) * 2.5; b.rotation.y = t * .05 + i; }, y); });
  const b = make(C[0]), home = at(p, 0, 5), S = { y: .1, on: false, a: 0, r: 0 }; move(b, p, 0, 5, 0, 1800, (t, dt) => { if (S.on && !(X.P.ride && X.P.ride.balloon)) S.on = false; if (!S.on) { S.y = Math.max(.1, S.y - dt * 9); S.r = Math.max(0, S.r - dt * 12); } b.position.set(home.x + Math.sin(S.a) * S.r, S.y + Math.sin(t) * .08, home.z + Math.cos(S.a) * S.r); });
  actions.push({ pos: home, r: 4, on: () => S.y < 1, prompt: () => '<kbd>E</kbd>Ride the balloon', act() { S.on = true; board({ balloon: true, dist: 22, stand: true, hello: 'The burner roars and the ground drops away. Jump whenever you like.', update(dt) { S.y = Math.min(170, S.y + dt * Math.min(7, 1 + this.t)); S.a += dt * .05; S.r = Math.min(90, S.r + dt * 2.4); X.P.pos.set(b.position.x, b.position.y + .35, b.position.z); X.player.g.rotation.set(0, X.P.heading, 0); this.heading = X.camYaw() - Math.PI; }, prompt: () => S.y > 60 ? '<kbd>E</kbd>Jump! · Space opens your glider' : S.y > 4 ? '<kbd>E</kbd>Jump out with your wings' : '<kbd>E</kbd>Climb out', exit() { S.on = false; if (S.y < 4) { leave(at(p, 4, 8)); return; } if (S.y < 60) { leave(); return; } const P = X.P; P.ride = cur = null; X.player.g.rotation.order = 'XYZ'; P.onGround = false; P.sky = { vel: new THREE.Vector3(Math.sin(P.heading) * 5, -1, Math.cos(P.heading) * 5), heading: P.heading, canopy: null, t: 0, top: P.pos.y }; X.stuntText('Geronimo!', `Jumping from ${Math.round(P.pos.y)} m`); X.sfx.whoosh(0); } }); } });
}
function coaster(p) {
  const K = [[-40, 2.6, -36], [-12, 2.6, -36], [14, 3.4, -36], [44, 21, -34], [61, 34, -18], [63, 34, 4], [52, 21, 20], [32, 4, 24], [10, 14, 25], [-8, 5, 26], [-26, 4, 26], [-35, 13, 25], [-26, 22, 23.4], [-17, 13, 21.8], [-26, 4, 20.4], [-44, 6, 19], [-60, 15, 8], [-62, 12, -12], [-54, 4, -30]].map(a => new THREE.Vector3(...a)), curve = new THREE.CatmullRomCurve3(K, true, 'centripetal'), NS = 720, L = curve.getLength(); curve.arcLengthDivisions = 1200; curve.updateArcLengths();
  const pt = [], tan = [], ups = [], spd = []; for (let i = 0; i < NS; i++) { pt.push(curve.getPointAt(i / NS)); tan.push(curve.getTangentAt(i / NS)); } const ds = L / NS, top = pt.reduce((b, q, i) => q.y > pt[b].y ? i : b, 0); let e = 0;
  for (let i = 0; i < NS; i++) { if (i <= top) { spd[i] = 4 + 5 * Math.min(1, i / 60); e = 2 * 9.8 * pt[i].y + 60; } else { e -= ds * .3; spd[i] = Math.sqrt(Math.max(30, e - 2 * 9.8 * pt[i].y)); if (NS - i < 60) spd[i] = Math.min(spd[i], 4 + (NS - i) * .3); } }
  // "up" is where the riders feel it: gravity plus the pull of the curve. That banks the turns and holds the loop.
  for (let i = 0; i < NS; i++) { const a = new THREE.Vector3(0, 9.8, 0); for (let k = -5; k <= 5; k++) { const j = (i + k + NS) % NS; a.addScaledVector(tan[(j + 1) % NS].clone().sub(tan[(j + NS - 1) % NS]).divideScalar(2 * ds), spd[j] * spd[j] / 11); } ups.push(a.addScaledVector(tan[i], -a.dot(tan[i])).normalize()); }
  const g = new THREE.Group(), tube = (sx, sy, w, m, n) => { const pos = [], idx = []; for (let i = 0; i <= NS; i++) { const j = i % NS, u = ups[j], s = new THREE.Vector3().crossVectors(u, tan[j]); for (let k = 0; k < n; k++) { const a = k / n * TAU, q = pt[j].clone().addScaledVector(s, sx + Math.cos(a) * w).addScaledVector(u, sy + Math.sin(a) * w); pos.push(q.x, q.y, q.z); if (i < NS) { const A = i * n + k, B = i * n + (k + 1) % n; idx.push(A, A + n, B, B, A + n, B + n); } } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); g.add(new THREE.Mesh(o, m)); }, red = mat(0xd7263d, { roughness: .4, metalness: .3, side: THREE.DoubleSide });
  tube(-.75, 0, .13, red, 5); tube(.75, 0, .13, red, 5); tube(0, -.6, .24, mat(0xf2efe8, { roughness: .5, side: THREE.DoubleSide }), 5); tube(0, -.95, .07, neon(0xff9a1f, .9), 4); const q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), steel = mat(0xe6dcc3, { roughness: .6 }), obs = [];
  for (let i = 0; i < NS; i += 4) { const s = new THREE.Vector3().crossVectors(ups[i], tan[i]); m4.makeBasis(s, ups[i], tan[i]); const b = M(G.box, steel, 1.6, .12, .2, 0, 0, 0); b.position.copy(pt[i]).addScaledVector(ups[i], -.25); b.quaternion.copy(q4.setFromRotationMatrix(m4)); g.add(b); }
  for (let i = 0; i < NS; i += 13) { if (ups[i].y < .35 || pt[i].y < 2) continue; const h = pt[i].y - .8; if (pt.some((q, j) => Math.min(Math.abs(i - j), NS - Math.abs(i - j)) > 20 && q.y < pt[i].y - 1 && Math.hypot(q.x - pt[i].x, q.z - pt[i].z) < 2.4)) continue; g.add(M(G.cyl, steel, .26, h, .26, pt[i].x, h / 2, pt[i].z)); obs.push([pt[i].x, pt[i].z, .4]); if (h > 12) { const b = M(G.cyl, steel, .16, h * 1.08, .16, pt[i].x + h * .16, h / 2, pt[i].z); b.rotation.z = .32; g.add(b); } }
  const wood = mat(0x7a5532, { roughness: .85 }); g.add(M(G.box, wood, 26, 1.6, 5, -26, .8, -40.6), M(G.box, mat(0xff4fa8, { roughness: .8 }), 27, .2, 9, -26, 7, -38.6)); for (const x of [-38, -14]) g.add(M(G.box, wood, .4, 6, .4, x, 4, -42.6)); const s = signBoard('DUST DEVIL EXPRESS', '#ffd23f', '#3a0a0a', 18, 3); s.position.set(-26, 9, -43); s.rotation.y = Math.PI; g.add(s); for (let x = -37; x <= -15; x += 2.4) obs.push([x, -40.6, 1.6]); put3(g, obs, p, 0, 0);
  const car = new THREE.Group(); car.add(M(G.box, mat(0x2b2b3a, { roughness: .4 }), 1.5, .5, 2.3, 0, .35, 0), M(G.box, mat(0xff6b35, { roughness: .35 }), 1.7, .75, 2.2, 0, .75, 0), M(G.box, mat(0x1c1c22), 1.3, .5, 1.5, 0, 1.02, -.1), M(G.box, mat(0xffd23f), 1.3, .9, .18, 0, 1.45, -.85), M(G.box, neon(0xffd23f, .9), 1.72, .08, 2.22, 0, .5, 0)); const NC = 5, parts = flatten(car, 1).map(q => { const m = instMesh(q.g, q.m, NC); m.castShadow = true; return m; }), root = new THREE.Group(); root.add(...parts); let S = 20, wait = 4, v = 0; const home = 24;
  const sample = (d, o) => { const f = ((d / ds) % NS + NS) % NS, i = Math.floor(f), j = (i + 1) % NS, k = f - i; o.p.copy(pt[i]).lerp(pt[j], k); o.t.copy(tan[i]).lerp(tan[j], k).normalize(); o.u.copy(ups[i]).lerp(ups[j], k); o.u.addScaledVector(o.t, -o.u.dot(o.t)).normalize(); o.s.crossVectors(o.u, o.t); return i; }, fr = { p: new THREE.Vector3(), t: new THREE.Vector3(), u: new THREE.Vector3(), s: new THREE.Vector3() }; let here = null, scream = 0;
  move(root, p, 0, 0, 0, 1500, (t, dt) => { if (wait > 0) { wait -= dt; v = 0; } else { const i = Math.floor(((S / ds) % NS + NS) % NS); v = lerp(v, spd[i], Math.min(1, dt * 4)); const was = S; S = (S + v * dt) % L; if (was < home && S >= home || was > S && S >= home) { S = home; wait = here ? 1.2 : 5; if (here) { const h = here; here = null; h.done(); } } } for (let c = 0; c < NC; c++) { sample(S - c * 2.6, fr); m4.makeBasis(fr.s, fr.u, fr.t).setPosition(fr.p); for (const m of parts) m.setMatrixAt(c, m4); } for (const m of parts) m.instanceMatrix.needsUpdate = true; });
  const spot = at(p, -26, -45.5); p.gps = spot; const rq = new THREE.Quaternion().setFromAxisAngle(UP, p.rot);
  actions.push({ pos: spot, r: 4.5, prompt: () => '<kbd>E</kbd>Ride the Dust Devil Express', act() {
    S = home; wait = 1.5; let hd = p.rot; here = { done() { if (!cur || X.P.ride !== cur) return; X.earn(50, 'coaster rider'); X.stuntText('What a ride!', 'Your feathers may never be the same.'); leave(spot); } };
    board({ dist: 8.5, hello: 'Keep your wings inside the ride at all times.', update(dt) { sample(S, fr); const q = fr.p.clone().addScaledVector(fr.u, .75), w = at(p, q.x, q.z); X.P.pos.set(w.x, q.y, w.z); m4.makeBasis(fr.s, fr.u, fr.t); X.player.g.quaternion.setFromRotationMatrix(m4).premultiply(rq); if (fr.u.y > .1 && Math.hypot(fr.t.x, fr.t.z) > .4) { hd = p.rot + Math.atan2(fr.t.x, fr.t.z); this.heading = X.P.heading = hd; } scream -= dt; if (v > 20 && scream <= 0) { scream = 2.5; X.sfx.whoosh(0); X.emitTrail(w.x, q.y, w.z, 1); } }, prompt: () => `${Math.round(v * 2.24)} MPH · <kbd>E</kbd>Bail out with your wings`, exit() { here = null; X.P.pos.y > 4 ? leave() : leave(spot); } });
  } });
}

// ================= the Dust Rail =================
function rail() {
  const g = new THREE.Group(), n = 302, beam = mat(0xd8d2c4, { roughness: .6 }), leg = mat(0x8a8478, { roughness: .8 }), root = new THREE.Group();
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, x = Math.sin(a) * RAIL_R, z = -Math.cos(a) * RAIL_R, L = TAU * RAIL_R / n + .1, b = M(G.box, beam, L, .9, 1, x, RAIL_Y, z); b.rotation.y = -a; g.add(b); const l = M(G.box, neon(0x46f1ff, .7), L, .08, .08, Math.sin(a) * (RAIL_R + .54), RAIL_Y, -Math.cos(a) * (RAIL_R + .54)); l.rotation.y = -a; g.add(l);
    if (i % 2) continue; const h = a / TAU * 12, hh = Math.round(h * 2) / 2; if (Math.abs(h - hh) / 12 * TAU * RAIL_R < 6) continue; g.add(M(G.cyl, leg, .42, RAIL_Y, .42, x, RAIL_Y / 2, z), M(G.box, leg, 1, .5, 2.2, x, RAIL_Y - .7, z)); X.obstacles.push({ x, z, r: .55 }); }
  g.userData.lod = 'big'; X.staticRoot.add(g);
  STATIONS.forEach(s => { const a = s.a, b = new THREE.Group(), m = mat(0xf2efe8, { roughness: .6 }); b.add(M(G.box, m, 7, .3, 5, 0, .15, 0), M(G.box, mat(0xff6b35, { roughness: .7 }), 8, .25, 6, 0, 4, 0)); for (const x of [-3.2, 3.2]) for (const z of [-2, 2]) b.add(M(G.box, m, .25, 4, .25, x, 2, z)); b.add(M(G.box, neon(0x46f1ff, 1), 8.05, .1, 6.05, 0, 3.85, 0), M(G.box, mat(0x7a5532), 4, .45, .7, 0, .5, -1.6)); const sg = signBoard('DUST RAIL · ' + s.name.toUpperCase(), '#46f1ff', '#0a1f2a', 7.4, 1.1); sg.position.set(0, 4.8, 3.05); b.add(sg); X.place({ g: b, obs: [[-3.2, -2, .3], [3.2, -2, .3], [-3.2, 2, .3], [3.2, 2, .3], [-1.2, -1.6, .6], [0, -1.6, .6], [1.2, -1.6, .6]] }, s.pos.x, s.pos.z, -a, null, 'big');
    const deck = new THREE.Group(); deck.add(M(G.box, beam, 16, .3, 3, 0, RAIL_Y + .4, 2.2), M(G.box, neon(0xffd23f, .8), 16, .1, .1, 0, RAIL_Y + .6, .8)); for (const x of [-6, 6]) deck.add(M(G.cyl, leg, .2, RAIL_Y, .2, x, RAIL_Y / 2, 3)); const q = clockPos(s.h, RAIL_R); X.place({ g: deck, obs: [] }, q.x, q.z, -a + Math.PI, null, 'big');
    actions.push({ pos: s.pos, r: 4, prompt: () => '<kbd>E</kbd>Take the Dust Rail · look the way you want to go', act: () => boardRail(s) }); });
  const car = new THREE.Group(); car.add(M(G.box, mat(0xf2efe8, { roughness: .3, metalness: .3 }), 10, 2.5, 2.4, 0, 1.9, 0), M(G.box, mat(0x1c2a3a, { roughness: .1, metalness: .5 }), 9.2, 1, 2.46, 0, 2.2, 0), M(G.box, mat(0xff6b35, { roughness: .4 }), 10.05, .35, 2.46, 0, 1.2, 0), M(G.box, neon(0xffd23f, .5), 8.6, .1, 2.5, 0, 2.85, 0), M(G.box, mat(0x2a2a30), 8, .5, 1.6, 0, .7, 0)); const NC = 16;
  const parts = flatten(car, 1).map(q => { const m = instMesh(q.g, q.m, NC); m.castShadow = true; root.add(m); return m; }), mm = new THREE.Matrix4(), ro = new THREE.Matrix4(), T = [0, TAU / 3, TAU * 2 / 3].map(a => ({ a, v: 26 }));
  RL.set = (i, a) => { mm.makeRotationY(-a).setPosition(Math.sin(a) * RAIL_R, RAIL_Y + .35, -Math.cos(a) * RAIL_R); for (const m of parts) m.setMatrixAt(i, mm); }; X.scene.add(root);
  dyn.push({ g: root, pos: null, far: 1e9, update(t, dt) { T.forEach((q, k) => { q.a = (q.a + q.v / RAIL_R * dt) % TAU; for (let c = 0; c < 4; c++) RL.set(k * 4 + c, q.a - c * 10.6 / RAIL_R); }); for (let c = 0; c < 4; c++) { if (RL.on) RL.set(12 + c, RL.a - RL.dir * c * 10.6 / RAIL_R); else { mm.makeScale(0, 0, 0); for (const m of parts) m.setMatrixAt(12 + c, mm); } } for (const m of parts) m.instanceMatrix.needsUpdate = true; } });
}
const RL = { on: false, a: 0, dir: 1, v: 0 };
function boardRail(s) {
  const yaw = X.camYaw() + Math.PI, cw = new THREE.Vector3(Math.cos(s.a), 0, Math.sin(s.a)), dir = Math.sin(yaw) * cw.x + Math.cos(yaw) * cw.z >= 0 ? 1 : -1; Object.assign(RL, { on: true, a: s.a, dir, v: 0 }); let stop = null, gone = 0;
  const next = () => { let b = null, bd = 9; for (const q of STATIONS) { let d = ((q.a - RL.a) * dir % TAU + TAU) % TAU; if (d < .004 || d > TAU - .0005) d += TAU; if (d < bd) { bd = d; b = q; } } return [b, bd]; };
  const off = q => { RL.on = false; leave(q.pos.clone().add(clockPos(q.h, 1).setY(0).multiplyScalar(-4.5)), 0); X.toast(`${q.name}. Mind the gap.`); };
  board({ dist: 17, hello: `All aboard the Dust Rail, ${dir > 0 ? 'clockwise' : 'counter-clockwise'}. Press E to get off at the next stop.`, update(dt) {
    const [nx, d] = next(), dist = stop ? ((stop.a - RL.a) * dir % TAU + TAU) % TAU * RAIL_R : 1e9; RL.v = lerp(RL.v, stop ? clamp(dist * .55 + 2, 3, 62) : 62, Math.min(1, dt * (stop ? 3 : .7))); const step = RL.v * dt; gone += step; if (stop && dist <= step + 1.5) { off(stop); return; } RL.a = (RL.a + dir * step / RAIL_R + TAU) % TAU; this.nx = nx;
    const a = RL.a; X.P.pos.set(Math.sin(a) * RAIL_R, RAIL_Y + 3.6, -Math.cos(a) * RAIL_R); this.heading = X.P.heading = Math.atan2(Math.cos(a) * dir, Math.sin(a) * dir); X.player.g.rotation.set(0, this.heading, 0);
  }, prompt() { return stop ? `Stopping at ${stop.name}…` : `Next stop: ${this.nx ? this.nx.name : '…'} · <kbd>E</kbd>Get off there`; }, exit() { if (!stop) { let [q, d] = next(); if (d * RAIL_R < 25) { const a0 = RL.a; RL.a = (RL.a + dir * 30 / RAIL_R + TAU) % TAU; [q] = next(); RL.a = a0; } stop = q; X.sfx.chime(); } } });
}

// ================= every frame =================
let clock = 0, look = 0;
export function update(dt) {
  if (!X) return; clock += dt; const P = X.P, f = X.focusPos(), cp = X.camera.position;
  if (RL.on && !(P.ride && P.ride.big)) RL.on = false;
  fairy.pts.material.opacity = .55 + X.night * .45; fairy.pts.material.color.setScalar(1 + X.night * 1.4);
  for (const o of dyn) { if (o.pos) { const d = Math.hypot(o.pos.x - cp.x, o.pos.z - cp.z), v = d < o.far && !(o.hide && o.hide()); o.g.visible = v; if (!v && !(cur && P.ride === cur && (o.pos.x - P.pos.x) ** 2 + (o.pos.z - P.pos.z) ** 2 < 250 * 250)) continue; } o.update(clock, dt); }
  // trampolines: the fair and Skate Canyon out in the Giant City, the Mushroom Forest and the Moon in the Deep Playa (inside 620 m)
  if (P.onGround && !P.vehicle && !P.flying && !P.ride && !P.sky) for (const b of bounce) if ((b.x - P.pos.x) ** 2 + (b.z - P.pos.z) ** 2 < 5.3) { P.vy = 15.5; P.pos.y = .7; P.onGround = false; X.sfx.tone(180, .25, 'sine', .2); break; }
  if (P.vy > 0 && P.vy < 16 && !P.onGround) for (const b of bounce) if ((b.x - P.pos.x) ** 2 + (b.z - P.pos.z) ** 2 < 9) P.fallTop = P.pos.y;
  look -= dt; if (look > 0) return; look = .4;
  if (P.sky || P.ride && P.ride.drop || P.pos.y > 45) return; const p = placeAt(f.x, f.z, -4); if (!p) return; const st = X.state.stats, l = st.places || (st.places = []); if (l.includes(p.id)) return; l.push(p.id);
  X.toast(`${p.name}. ${p.hello}`); X.earn(250, 'new place'); X.addKarma(5, 'explorer'); if (l.length === PLACES.length) { X.earn(10000, 'every place in the Giant City'); X.stuntText('You have seen it all!', '+$10,000 Dusty Dollars'); } X.saveGame();
}
function nearAction() { const P = X.P; if (P.ride || P.vehicle || P.flying || P.sky) return null; let b = null, bd = 1e9; for (const a of actions) { const d = Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z); if (d < a.r && d < bd && Math.abs(P.pos.y - (a.y || 0)) < 3 && (!a.on || a.on())) { bd = d; b = a; } } return b; }
export const prompt = () => { const a = X && nearAction(); return a ? a.prompt() : ''; };
export function interact() { const a = X && nearAction(); if (!a) return false; a.act(); return true; }
export const RINGS = STREETS.map(s => s[1]);   // radius of every ring street
// every tent of the Giant City, for the lights of the night: fn(x, z, colour)
export function eachTent(fn) { for (let i = 0; i < nTents; i++) { const d = OLD_LOOK ? 0 : kits[iKit[i]].foot * .95; fn(iX[i] + iS[i] * d, iZ[i] + iC[i] * d, PAL[iCol[i]]); } }
export const _test = { flames, groups, kits, tiles, PL, at, STATIONS, actions, chests, dyn, RL, get n() { return { nTents, N, spare, tiles: tiles.size, cells: cells.size }; }, tent: i => ({ x: iX[i], z: iZ[i], T: tentOf(i) }) };
