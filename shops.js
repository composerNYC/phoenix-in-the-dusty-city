// Phoenix in the Dusty City — walk-in shops: the Blaster Shop and five themed food places along the Esplanade.
// Each one is a real building with sliding glass doors, big windows, a shopkeeper, its own decor and something moving inside.
// The goods and prices still live in economy.js (EC); this module builds the rooms and says what E does where:
//   Blaster Shop: every blaster floats on its own pedestal (E buys or holds it), plus ammo crates, a wrap bar, a lemonade cart, a car
//   on a turntable and the counter (the whole Shop tab). Food places: E at the counter eats, or drinks if Phoenix is thirsty.
// Local axes of a shop: +Z is the front door (it faces the Esplanade), the counter stands at the back (-Z).
// game.js calls build(ctx) once after the city is built, update(dt) every frame, late(dt) after the lights are set.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

import { OLD } from './gfx/look.js?v=5';
import * as LF from './gfx/lightfield.js?v=4';
import { share } from './gfx/share.js?v=1';
import { slabs, turn, lantern, merge } from './gfx/placekit.js?v=2';

const T = .3, DOOR = 1.5, DOOR_H = 3, FRONT_R = 245;   // wall, half door width, door height, the front wall's distance from the Man
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const css = c => '#' + c.toString(16).padStart(6, '0');
const fmt = n => Math.round(n).toLocaleString('en-US');

// h = clock position (checked clear of ramps, art, camps and parked art cars), hw/hd = half width and depth, H = ceiling
const DEFS = [
  { id: 'blaster', h: 5.3, hw: 9, hd: 6, H: 5, name: 'Blaster Shop', sub: 'WALK IN · TRY ONE · DUSTY DOLLARS WELCOME', wall: 0x2a1a3a, trim: 0xff4fa8, a: 0xff4fa8, b: 0xfff2c0, neon: [0xff4fa8, 0x46f1ff, 0xffd23f], fg: '#ffd23f', bg: '#1a0610', light: 0xffd9c0, accent: 0xff7ac0,
    keeper: { kind: 'rogue', body: 0x2a2a30, cape: 0xff4fa8, hat: 0xffd23f, neon: 0xff4fa8 }, hello: 'Every blaster is on a pedestal. Walk up to one and press E to take it home.' },
  { id: 'flapjack', h: 2.55, wall: 0xb5652a, trim: 0xfff2c0, neon: [0xffb35a, 0xffd23f, 0xff6b35], light: 0xffc98a, accent: 0xffa040,
    keeper: { kind: 'barbarian', body: 0xfff2c0, cape: 0xffb35a, hat: 0xffffff, neon: 0xffb35a, mask: false }, hello: 'It smells of butter in here. Pancake stools, and a fountain that runs on syrup.' },
  { id: 'popsicle', h: 4.15, wall: 0x8fdcf2, trim: 0xffffff, neon: [0x46f1ff, 0xff4fa8, 0x9b6bff], light: 0xd8f4ff, accent: 0x7fdcff,
    keeper: { kind: 'mage', body: 0x46f1ff, cape: 0xffffff, hat: 0xff4fa8, neon: 0x46f1ff, mask: false }, hello: 'It is snowing indoors. In the desert. Nobody is asking questions.' },
  { id: 'grilled', h: 6.45, wall: 0xe8a020, trim: 0x8a4f1c, neon: [0xffd23f, 0xff9a1f, 0xfff2c0], light: 0xffd890, accent: 0xffb020,
    keeper: { kind: 'knight', body: 0xffc531, cape: 0xc98a3c, hat: 0xc98a3c, neon: 0xffd23f }, hello: 'The walls are cheese. The ceiling is dripping. The toaster is taller than you.' },
  { id: 'pickle', h: 8.55, wall: 0x2f7a2c, trim: 0xe0b84a, neon: [0x9dff3a, 0xffd23f, 0x2ee59d], light: 0xe6ffc0, accent: 0x9dff3a,
    keeper: { kind: 'knight', body: 0x5cbf2a, cape: 0x7a1030, hat: 0xffc531, neon: 0x9dff3a }, hello: 'All rise for His Crunchiness, the Pickle King. Please do not tap the tanks.' },
  { id: 'noodle', h: 9.25, wall: 0x1c1040, trim: 0x7a3fff, neon: [0xc9a6ff, 0xff4fa8, 0x46f1ff], light: 0xd0b8ff, accent: 0x8a5cff,
    keeper: { kind: 'hooded', body: 0x7a3fff, cape: 0x160a2e, hat: 0x7a3fff, neon: 0xff4fa8 }, hello: 'The planets go round, the broth stays hot. Mind your head on Saturn.' },
];
const list = [];
let X = null, EC = null, cur = null, lit = null, inK = 0, prevY = 0, lastHello = -1e9;

const toWorld = (s, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, s.rot).add(s.pos);
const toLocal = (s, x, z) => { const dx = x - s.pos.x, dz = z - s.pos.z; return { x: dx * s.c - dz * s.s, z: dx * s.s + dz * s.c }; };
function within(s, x, z, m) { const dx = x - s.pos.x, dz = z - s.pos.z; if (dx * dx + dz * dz > 200) return false; const q = toLocal(s, x, z); return Math.abs(q.x) < s.hw - m && Math.abs(q.z) < s.hd - m; }

// ================= helpers game.js uses =================
// the roofs are solid for anyone who comes from above (skydivers, wings); from below you are indoors
export function at(x, z, m) { for (const s of list) if (within(s, x, z, m || 0)) return s; return null; }
// a car called from inside a shop parks out front, beside the sliding doors (null when (x, z) is not in a shop)
export function curb(x, z) { for (const s of list) if (within(s, x, z, 0)) { const p = toWorld(s, 4.5, 0, s.hd + 4.5); return { x: p.x, z: p.z, h: s.rot }; } return null; }   // a shop's footprint (+ -m metres)
export function roof(x, z) { for (const s of list) if (prevY >= s.H - .2 && within(s, x, z, -.3)) return s.H + T; return 0; }
// a Ranger going in or out aims for the door instead of the wall. Returns the next point to walk to, or null.
const _w = { x: 0, z: 0 };
export function steer(x, z, tx, tz) {
  for (const s of list) {
    const a = within(s, x, z, 0), b = within(s, tx, tz, 0); if (a && b) continue;
    const q = toLocal(s, x, z); let lx, lz;
    if (!a && !b) { // just came out, and the target is round the side or the back: walk along the front first
      const t = toLocal(s, tx, tz); if (t.z > s.hd || Math.abs(q.x) > s.hw + 1 || q.z < s.hd - .1 || q.z > s.hd + 2.6) continue;
      lx = (t.x < 0 ? -1 : 1) * (s.hw + 2.5); lz = s.hd + 2;
    } else if (a) { lx = 0; lz = Math.abs(q.x) < .8 && q.z > s.hd - 2.2 ? s.hd + 2.5 : s.hd - 1.6; }
    else {
      const k = q.x < 0 ? -1 : 1;
      if (q.z > s.hd + .4 || q.z > s.hd - .1 && Math.abs(q.x) < 1) { /* in front, or already in the doorway */ lx = 0; lz = Math.abs(q.x) < .6 && q.z < s.hd + 3 ? s.hd - 1.6 : s.hd + 2.2; }
      else if (Math.abs(q.x) < s.hw + 1.4) { lx = k * (s.hw + 2.5); lz = q.z; }
      else { lx = k * (s.hw + 2.5); lz = s.hd + 3; }
    }
    _w.x = s.pos.x + lx * s.c + lz * s.s; _w.z = s.pos.z - lx * s.s + lz * s.c; return _w;
  }
  return null;
}
// what E does at the pedestal, bar or cart next to Phoenix: { prompt(), act() } or null (counters are handled by economy.js)
export function near() {
  if (!cur || !cur.stations.length) return null; const q = toLocal(cur, X.P.pos.x, X.P.pos.z); let best = null, bd = 1e9;
  for (const st of cur.stations) { const d = Math.hypot(st.x - q.x, st.z - q.z); if (d < st.r && d < bd) { bd = d; best = st; } }
  return best;
}
export function visit(room) {
  const s = room.shop, st = X.state.stats, ids = st.shops || (st.shops = []), now = performance.now();
  s.cheer = 1.5; ding();
  if (!ids.includes(s.id)) { ids.push(s.id); X.toast(`${s.name}. ${s.hello}`); X.addKarma(5, ids.length === 1 ? 'first shop' : 'window shopping'); lastHello = now; }
  else if (now - lastHello > 45000) { lastHello = now; X.toast(`Welcome back to ${s.name}.`); }
}
function ding() { const f = X.sfx; if (!f.tone) return; f.tone(1319, .3, 'sine', .06); setTimeout(() => f.tone(1047, .45, 'sine', .06), 170); }

// ================= building =================
export function build(ctx) {
  X = ctx; EC = X.EC; const root = new THREE.Group();
  // branches in the Giant City (bigcity.js): the same shop with another name, at its own pos and rot
  const all = DEFS.concat((X.extra || []).map(b => { const base = EC.FOOD.find(f => f.id === b.theme); if (base) EC.FOOD.push(Object.assign({}, base, { id: b.id, name: b.name })); return Object.assign({}, DEFS.find(d => d.id === b.theme), b); }));
  all.forEach((d, i) => X.withRng(7300 + i * 61, () => {
    const food = EC.FOOD.find(f => f.id === d.id) || null;
    const s = Object.assign({ hw: 5.6, hd: 4.8, H: 4.3 }, d, { theme: d.theme || d.id, food, anim: [], stations: [], blocks: [], open: 0, cheer: 0, people: [] });
    if (food) Object.assign(s, { name: food.name, a: food.a, b: food.b, fg: food.fg, bg: food.bg, sub: `${food.dish} · ♥ ${food.heal >= 3 ? 'all hearts' : '+' + food.heal} · $${food.price}` });
    if (!d.pos) { s.pos = X.clockPos(s.h, FRONT_R - s.hd); s.rot = Math.atan2(s.pos.x, s.pos.z); } s.c = Math.cos(s.rot); s.s = Math.sin(s.rot);
    s.dyn = new THREE.Group(); s.dyn.position.copy(s.pos); s.dyn.rotation.y = s.rot; s.dyn.visible = false; X.scene.add(s.dyn);
    s.big = new THREE.Group(); s.big.userData.lod = 'big'; s.small = new THREE.Group(); s.small.userData.lod = 'small';
    shell(s); (s.theme === 'blaster' ? blasterRoom : foodRoom)(s);
    for (const g of [s.big, s.small]) { g.position.copy(s.pos); g.rotation.y = s.rot; root.add(g); }
    const door = s.hd + T;
    s.room = { shop: s, front: [s.hw, s.hd, s.H, s.hw, 3.1], name: s.name, x: s.pos.x, z: s.pos.z, c: s.c, s: s.s, R: Math.hypot(s.hw, s.hd), wallH: s.H, peak: s.H + T + .6,
      inside: (x, z, m) => Math.abs(x) < s.hw - m && Math.abs(z) < s.hd - m,
      // the camera may trail Phoenix out through the open door (low, under the awning), and stays out of the tall props
      cam: (x, z, m) => Math.abs(x) < DOOR - .3 && z > 0 && z < door + 8 || Math.abs(x) < s.hw - m && Math.abs(z) < s.hd - m && !s.blocks.some(b => (b[0] - x) ** 2 + (b[1] - z) ** 2 < (b[2] + .3) ** 2),
      roofAt: (x, z) => z > s.hd - 1 ? 2.6 : s.H - .05 };
    X.addRoom(s.room);
    for (const g of [s.dyn, ...s.people.map(q => q.p.g)]) g.traverse(o => { o.castShadow = false; });   // the roof already shades them
    const front = toWorld(s, 0, 0, s.hd + 2), counter = toWorld(s, 0, 0, s.counterZ), t = food || (d.pos ? { id: s.id, name: s.name } : EC.SHOP); if (t !== food && d.pos) EC.SHOP_BRANCHES.push(t);
    t.pos = s.pos.clone(); t.front = front; t.counter = counter; t.rot = s.rot;
    list.push(s);
  }));
  X.bakeStatic(root); drawMap();
}
const solid = (s, x, z, r, tall) => { if (tall) s.blocks.push([x, z, r]); const w = toWorld(s, x, 0, z); X.obstacles.push({ x: w.x, z: w.z, r, top: s.H }); };
function solidRow(s, x0, z0, x1, z1, r) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 1.1))); for (let i = 0; i <= n; i++) solid(s, lerp(x0, x1, i / n), lerp(z0, z1, i / n), r); }
function drawMap() {
  const cv = X.mapCanvas; if (!cv) return; const g = cv.getContext('2d'), k = cv.width / X.WORLD;
  for (const s of list) { g.save(); g.translate(cv.width / 2 + s.pos.x * k, cv.height / 2 + s.pos.z * k); g.rotate(-s.rot); g.fillStyle = css(s.a); g.fillRect(-s.hw * k, -s.hd * k, s.hw * 2 * k, s.hd * 2 * k); g.restore(); }
}

function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
}
const paint = (map, o) => new THREE.MeshStandardMaterial(Object.assign({ map, roughness: .75 }, o || {}));
const lamp = (map, k) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k || 1.3, k || 1.3, k || 1.3) });
function plane(g, w, h, m, x, y, z, rx, ry) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); g.add(o); return o; }
function fitText(x, txt, px, weight, cx, cy, max) { let f = px; do { x.font = `${weight} ${f}px Rubik, system-ui, sans-serif`; f -= 2; } while (x.measureText(txt).width > max && f > 10); x.fillText(txt, cx, cy); }
function torus(g, r, t, m, x, y, z, rx, ry) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 32), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); g.add(o); return o; }
const capsule = (g, r, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 5, 12), m); o.position.set(x, y, z); g.add(o); return o; };

const glass = () => X.mat(0xbfe8ff, { transparent: true, opacity: .16, roughness: .05, metalness: .1, depthWrite: false });

function shell(s) {
  const { M, G, mat, neon } = X, g = s.big, { hw, hd, H } = s, f = hd + T;
  const wall = mat(s.wall, { roughness: .8 }), trim = mat(s.trim, { roughness: .5 }), dark = mat(0x241a1c, { roughness: .9 });
  const W = hw * 2 + T * 2, winB = .7, winT = 3, post = .5, sx = (DOOR + hw) / 2, sw = hw - DOOR;
  // three walls, the roof, and a front that is mostly window
  g.add(M(G.box, wall, T, H, hd * 2 + T * 2, -hw - T / 2, H / 2, 0), M(G.box, wall, T, H, hd * 2 + T * 2, hw + T / 2, H / 2, 0), M(G.box, wall, W, H, T, 0, H / 2, -hd - T / 2),
    M(G.box, dark, W, T, hd * 2 + T * 2, 0, H + T / 2, 0), M(G.box, wall, W, H - winT, T, 0, (H + winT) / 2, hd + T / 2));
  for (const k of [-1, 1]) {
    g.add(M(G.box, wall, sw, winB, T, k * sx, winB / 2, hd + T / 2), M(G.box, wall, post, winT, T, k * (hw - post / 2), winT / 2, hd + T / 2), M(G.box, trim, .22, winT, T + .12, k * (DOOR + .11), winT / 2, hd + T / 2),
      M(G.box, trim, sw + .1, .1, T + .22, k * sx, winB, hd + T / 2), M(G.box, trim, .08, winT - winB, .1, k * sx, (winB + winT) / 2, hd + T / 2));
    s.small.add(M(G.box, glass(), sw - post, winT - winB, .04, k * (sx - post / 2), (winB + winT) / 2, hd + T / 2));
    g.add(M(G.box, trim, .4, .45, hd * 2 + .9, k * (hw + T), H + .4, 0), M(G.box, trim, W + .3, .45, .4, 0, H + .4, k * f));
    g.add(M(G.box, neon(s.neon[0], .8), .07, .08, hd * 2 + .8, k * (hw + T + .22), H + .25, 0), M(G.box, neon(s.neon[0], .8), W + .2, .08, .07, 0, H + .25, k * (f + .22)));
    g.add(M(G.box, neon(s.neon[1], .9), .07, winT, .07, k * (DOOR + .11), winT / 2, f + .1));
  }
  g.add(M(G.box, neon(s.neon[1], .9), DOOR * 2 + .3, .07, .07, 0, winT, f + .1));
  // striped awnings over the windows and the door, with a scalloped edge
  const stripe = tex(512, 64, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = css(i % 2 ? s.b : s.a); x.fillRect(i * w / 16, 0, w / 16, h); } });
  const aw = paint(stripe, { roughness: .7, side: THREE.DoubleSide }), a = new THREE.Mesh(new THREE.BoxGeometry(W - .4, .07, 1.9), aw); a.position.set(0, 3.25, f + .85); a.rotation.x = .2; g.add(a);
  for (let i = 0, n = Math.round((W - .4) / .6); i < n; i++) { const w = (W - .4) / n, e = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, .05, 14, 1, false, 0, Math.PI), mat(i % 2 ? s.b : s.a, { roughness: .7 })); e.rotation.set(Math.PI / 2, 0, -Math.PI / 2, 'ZYX'); e.position.set(-(W - .4) / 2 + w * (i + .5), 3.06, f + 1.78); s.small.add(e); }
  // the big sign in front, a plain one at the back, OPEN in a window
  const sign = k => tex(1024, 224, (x, w, h) => {
    x.fillStyle = s.bg; x.fillRect(0, 0, w, h); x.strokeStyle = s.fg; x.lineWidth = 12; x.strokeRect(12, 12, w - 24, h - 24); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = s.fg;
    x.shadowColor = s.fg; x.shadowBlur = 14; fitText(x, s.name.toUpperCase(), 108, 900, w / 2, k ? h * .42 : h * .53, w - 90); x.shadowBlur = 0; if (k) { x.globalAlpha = .9; fitText(x, s.sub, 38, 600, w / 2, h * .78, w - 110); }
  });
  const signW = Math.min(W - 1.4, 9.5), signH = signW * 224 / 1024, sy = H + .55 + signH / 2;
  g.add(M(G.box, dark, signW + .3, signH + .25, .25, 0, sy, f - .1)); plane(g, signW, signH, lamp(sign(1), 1.25), 0, sy, f + .04);
  plane(g, signW * .7, signH * .7, lamp(sign(0), 1), 0, H * .62, -f - .02, 0, Math.PI);
  plane(s.small, 1.5, .56, lamp(tex(256, 96, (x, w, h) => { x.fillStyle = '#0b070d'; x.fillRect(0, 0, w, h); x.strokeStyle = css(s.neon[1]); x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); x.shadowColor = x.fillStyle = css(s.neon[0]); x.shadowBlur = 16; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, 'OPEN', 62, 900, w / 2, h * .54, w - 40); })), hw - 1.5, 2.55, f + .02);
  facade(s, f, W, sy, signH);
  // doormat and planters
  g.add(M(G.box, mat(s.a, { roughness: 1 }), DOOR * 2 + .4, .04, 2.6, 0, .02, f + 1.3));
  for (const k of [-1, 1]) { const x = k * (DOOR + .75), z = f + .6; s.small.add(M(G.box, trim, .7, .6, .7, x, .3, z), M(G.sph, mat(0x4f9a4a, { roughness: .9 }), .48, .5, .48, x, .95, z)); for (let i = 0; i < 5; i++) s.small.add(M(G.sph, neon(s.neon[i % 3], .6), .07, .07, .07, x + Math.sin(i * 2.1) * .42, 1 + (i % 3) * .14, z + Math.cos(i * 2.1) * .42)); solid(s, x, z, .42); }
  // sliding doors: two glass leaves that get out of the way
  const leaf = k => { const d = new THREE.Group(); d.add(M(G.box, glass(), DOOR - .1, DOOR_H - .1, .04, 0, DOOR_H / 2, 0)); for (const q of [-1, 1]) d.add(M(G.box, trim, .07, DOOR_H - .05, .07, q * (DOOR / 2 - .04), DOOR_H / 2, 0), M(G.box, trim, DOOR, .07, .07, 0, q > 0 ? DOOR_H - .06 : .05, 0)); d.add(M(G.cyl, trim, .03, .9, .03, -k * (DOOR / 2 - .18), 1.2, .08)); d.position.z = hd - .06; s.dyn.add(d); return d; };
  s.doors = [leaf(-1), leaf(1)];
  // walls you bump into (and Rangers can't see through)
  const r = .75, o = .4;
  solidRow(s, -hw - o, -hd - o, -hw - o, hd + .2, r); solidRow(s, hw + o, -hd - o, hw + o, hd + .2, r); solidRow(s, -hw, -hd - o, hw, -hd - o, r);
  for (const k of [-1, 1]) solidRow(s, k * (DOOR + r), hd + .15, k * hw, hd + .15, r);
}

// the outside, the storybook way: a curvy gable behind the sign with fat bulbs along its edge, a striped onion turret on each front corner,
// a row of round tiles under the roof, and warm light falling out of the windows onto the playa
function facade(s, f, W, sy, signH) {
  if (OLD) return; const { M, mat, neon, G } = X, g = s.big, { H } = s, add = (geo, m, x, y, z, ry) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; o.castShadow = true; g.add(o); return o; };
  const top = sy + signH / 2 + .35, hw = W / 2 - .2, pts = [], n = 22, y0 = H + .3; pts.push([-hw, y0]);
  const edge = u => { const a = Math.abs(u), k = Math.cos(Math.min(1, a / .72) * Math.PI) * .5 + .5; return y0 + .55 + (top - y0 + .1) * Math.pow(k, .62) + .32 * Math.abs(Math.sin(u * Math.PI * 4)) * (1 - k); };
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; pts.push([+(u * hw).toFixed(3), +edge(u).toFixed(3)]); } pts.push([hw, y0]);
  add(slabs(pts.slice().reverse(), .34, .1), lantern(s.a, .3), 0, 0, f - .42);
  const bulbs = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; bulbs.push([G.sph.type ? new THREE.SphereGeometry(.13, 8, 6) : G.sph, u * (hw - .1), edge(u) + .06, 0]); } add(merge(bulbs), neon(0xffd890, 1), 0, 0, f - .24);
  for (const k of [-1, 1]) { const x = k * (s.hw + .1), z = f - .35;
    add(turn([[.62, 0], [.62, .15], [.5, .3], [.5, 1.5], [.72, 1.7], [.72, 1.85]], 14), mat(s.trim, { roughness: .6 }), x, H + .25, z);
    add(turn([[.62, 0], [.92, .5], [.9, .95], [.5, 1.5], [.16, 1.95], [.07, 2.5], [0, 2.55]], 12), lantern(k < 0 ? s.a : s.b, .55), x, H + 2.05, z); add(new THREE.SphereGeometry(.17, 10, 8), neon(s.neon[1], 1), x, H + 4.65, z); }
  // round tiles in the blank band over the awning
  const c = [[], [], []], m = Math.round((W - 1.2) / .95), y = (H + 3.65) / 2; for (let i = 0; i < m; i++) c[i % 3].push([new THREE.CylinderGeometry(.3, .34, .14, 14), -(W - 1.2) / 2 + (i + .5) * (W - 1.2) / m, y, 0, 1, 1, 1, Math.PI / 2, 0, 0]);
  if (H > 4) c.forEach((l, i) => add(merge(l), lantern([s.a, s.b, s.trim][i], .45), 0, 0, f + .04));
  for (const k of [-1, 1]) { const p = toWorld(s, k * (DOOR + s.hw) / 2, 0, f + 2.4); LF.add(p.x, p.z, s.light, s.hw * .75, 1); }
}
// floor, wall panels, ceiling lamps: shared by every room
function dressRoom(s, floorTex, wallTex, lampCol) {
  const { M, G, mat, neon } = X, g = s.small, { hw, hd, H } = s;
  // at night the room glows by itself, so its colours are seen through the glass from the Esplanade
  const warm = (m, k) => { if (!OLD) { m.emissive.setHex(s.light); m.emissiveMap = m.map; m.emissiveIntensity = 0; m.userData.glow = k; } return m; };
  plane(g, hw * 2, hd * 2, warm(paint(floorTex, { roughness: .45 }), .22), 0, .03, 0, -Math.PI / 2);
  const wm = warm(paint(wallTex, { roughness: .85 }), .42);
  plane(g, hd * 2, H, wm, -hw + .02, H / 2, 0, 0, Math.PI / 2); plane(g, hd * 2, H, wm, hw - .02, H / 2, 0, 0, -Math.PI / 2); plane(g, hw * 2, H, wm, 0, H / 2, -hd + .02);
  if (!OLD) { // a painted ceiling: soft rays in the shop's two colours
    const cm = warm(paint(tex(512, 512, (x, w) => { x.fillStyle = css(s.wall); x.fillRect(0, 0, w, w); for (let i = 0; i < 24; i++) { x.fillStyle = css(i % 2 ? s.a : s.trim); x.globalAlpha = .34; x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 400, i / 24 * TAU, (i + 1) / 24 * TAU); x.fill(); } x.globalAlpha = 1; x.fillStyle = css(s.b); x.beginPath(); x.arc(256, 256, 54, 0, TAU); x.fill(); }), { roughness: .9 }), .34); plane(g, hw * 2, hd * 2, cm, 0, H - .03, 0, Math.PI / 2); }
  for (const k of [-1, 1]) g.add(M(G.box, neon(s.neon[0], .6), .05, .06, hd * 2, k * (hw - .05), H - .12, 0)); g.add(M(G.box, neon(s.neon[0], .6), hw * 2, .06, .05, 0, H - .12, -hd + .05));
  if (lampCol) for (const x of [-hw * .55, hw * .55]) for (const z of [-hd * .3, hd * .5]) g.add(M(G.cyl, mat(0x2a2224), .02, .7, .02, x, H - .35, z), M(G.cone6, mat(s.trim, { roughness: .5 }), .34, .3, .34, x, H - .78, z), M(G.sph, neon(lampCol, 1), .15, .15, .15, x, H - .95, z));
}
function person(s, o, x, y, z, ry, mode) { const p = X.makeCharacter(o); p.g.position.copy(toWorld(s, x, y, z)); p.g.rotation.y = s.rot + ry; p.g.visible = false; X.scene.add(p.g); const q = { p, mode, ry: s.rot + ry }; s.people.push(q); return q; }

// ================= the Blaster Shop =================
function blasterRoom(s) {
  const { M, G, mat, neon, WP } = X, g = s.small, { hw, hd, H } = s; s.counterZ = -1.9;
  const steel = mat(0x8a8e96, { roughness: .35, metalness: .7 }), dark = mat(0x1d1426, { roughness: .6 }), pink = mat(0xff4fa8, { roughness: .45 }), cream = mat(0xfff2c0, { roughness: .6 });
  dressRoom(s, tex(512, 512, (x, w, h) => { x.fillStyle = OLD ? '#17101f' : '#452a78'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2) { x.fillStyle = OLD ? '#2b1d3b' : '#6a3d9e'; x.fillRect(i * 64, j * 64, 64, 64); } const c = ['#ff4fa8', '#46f1ff', '#ffd23f', '#9dff3a', '#ff6b35']; for (let i = 0; i < 46; i++) { const px = X.R(0, w), py = X.R(0, h), r = X.R(3, 16); x.fillStyle = c[i % 5]; x.globalAlpha = .75; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); for (let k = 0; k < 5; k++) { const a = X.R(0, TAU), d = r * X.R(1.3, 2.6); x.beginPath(); x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, r * .18, 0, TAU); x.fill(); } } x.globalAlpha = 1; }, [2.2, 1.5]),
    tex(1024, 512, (x, w, h) => { x.fillStyle = '#5a3a80'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.28)'; for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) { x.beginPath(); x.arc(i * 32 + 16, j * 32 + 16, 4, 0, TAU); x.fill(); } x.fillStyle = '#ff4fa8'; x.fillRect(0, h - 74, w, 10); x.fillStyle = '#1d1426'; x.fillRect(0, h - 64, w, 64); }), 0xffd9a0);

  // ten pedestals: one row along the left wall, one island row facing the room
  const guns = WP ? WP.WEAPONS.filter(w => !w.story) : [];
  guns.forEach((w, i) => {
    const row = i < 5 ? 0 : 1, x = row ? -3.9 : -8.1, z = -3.9 + (i % 5) * 2, col = w.color;
    g.add(M(G.cyl, dark, .52, .14, .52, x, .07, z), M(G.cyl, steel, .36, .9, .36, x, .55, z), M(G.cyl, dark, .48, .08, .48, x, 1.02, z)); torus(g, .49, .03, neon(col, 1), x, 1.04, z, Math.PI / 2); torus(g, .53, .025, neon(col, .7), x, .05, z, Math.PI / 2);
    if (!row) g.add(M(G.cyl, neon(col, .35), .85, .04, .85, -hw + .06, 1.95, z).rotateZ(Math.PI / 2));   // a round of color on the wall behind it
    const piv = new THREE.Group(); piv.position.set(x, 1.65, z); s.dyn.add(piv);
    try { const gun = WP.buildGun(w.id); fit(gun.g, 1.15); piv.add(gun.g); X.compactProp({ g: piv }); share(piv); } catch (err) { console.warn('shop blaster', w.id, err); }
    s.anim.push((t, dt) => { piv.rotation.y = t * .7 + i; piv.position.y = 1.65 + Math.sin(t * 1.6 + i) * .06; });
    // a price tag that knows whether the blaster is yours
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 128; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const tag = plane(s.dyn, .95, .38, new THREE.MeshBasicMaterial({ map: tx }), x + .47, .72, z, 0, Math.PI / 2); tag.rotation.order = 'YXZ'; tag.rotation.x = -.18;
    const price = EC.gunPrice(w.id), owned = () => X.state.weapons.includes(w.id); let shown = null;
    s.tags = s.tags || []; s.tags.push(() => {
      const txt = X.state.weapon === w.id ? 'IN HAND' : owned() ? 'YOURS' : price ? '$' + fmt(price) : 'FREE'; if (txt === shown) return; shown = txt; const c = cv.getContext('2d');
      c.fillStyle = '#140b1a'; c.fillRect(0, 0, 320, 128); c.strokeStyle = css(col); c.lineWidth = 8; c.strokeRect(4, 4, 312, 120); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff6e4'; fitText(c, w.name, 34, 700, 160, 42, 290); c.fillStyle = owned() ? '#9dff3a' : '#ffd23f'; fitText(c, txt, 46, 900, 160, 90, 280); tx.needsUpdate = true;
    });
    solid(s, x, z, .5);
    s.stations.push({ x: x + .9, z, r: 1.25,
      prompt: () => X.state.weapon === w.id ? `${w.name} · in your hand` : owned() ? `<kbd>E</kbd>Hold the ${w.name}` : `<kbd>E</kbd>${price ? 'Buy' : 'Take'} the ${w.name} · $${fmt(price)}${X.state.eco.cash < price ? ` · you have $${fmt(X.state.eco.cash)}` : ''}`,
      act: () => { if (X.state.weapon === w.id) return; const had = owned(); EC.shopAction(had ? 'equip:' + w.id : 'buy:gun:' + w.id); if (!had && owned()) s.cheer = 2; X.saveGame(); } });
  });

  // the counter, the neon wall behind it and the shopkeeper
  g.add(M(G.box, cream, 4.4, 1.05, .9, 0, .53, -3.1), M(G.box, dark, 4.7, .1, 1.1, 0, 1.1, -3.1), M(G.box, neon(0xff4fa8, 1), 4.42, .06, .04, 0, .9, -2.63), M(G.box, neon(0x46f1ff, 1), 4.42, .06, .04, 0, .15, -2.63));
  for (let i = 0; i < 7; i++) g.add(M(G.box, i % 2 ? cream : pink, .63, .6, .05, -1.89 + i * .63, .52, -2.64));
  g.add(M(G.box, steel, .6, .34, .45, 1.4, 1.32, -3.1), M(G.box, neon(0x9dff3a, .8), .4, .14, .03, 1.4, 1.42, -2.86)); // cash register
  plane(g, 5.4, 2, lamp(tex(1024, 380, (x, w, h) => { x.fillStyle = '#140a1c'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowBlur = 26; x.shadowColor = x.fillStyle = '#ff4fa8'; fitText(x, 'MAKE A MESS', 150, 900, w / 2, h * .38, w - 80); x.shadowColor = x.fillStyle = '#46f1ff'; fitText(x, 'paint, glitter, bubbles · nobody gets hurt', 46, 600, w / 2, h * .76, w - 80); }), 1.3), 0, 3.2, -hd + .06);
  solidRow(s, -2.2, -3.1, 2.2, -3.1, .55); solidRow(s, -2.5, -3.6, -2.5, -5.6, .5); solidRow(s, 2.5, -3.6, 2.5, -5.6, .5);
  s.keeper = person(s, s.keeper, 0, .35, -4.35, 0, 'idle');

  // wrap bar on the right wall: a ball of every wrap, and a blaster trying them all on
  const bx = hw - .55, bz = -2.2;
  g.add(M(G.box, dark, .9, 1, 4.2, bx, .5, bz), M(G.box, pink, 1.05, .08, 4.4, bx, 1.04, bz), M(G.box, neon(0xffd23f, .9), .04, .06, 4.2, bx - .47, .9, bz)); solidRow(s, bx, bz - 1.9, bx, bz + 1.9, .55);
  const ball = new THREE.SphereGeometry(.19, 20, 14);
  EC.WRAPS.filter(w => w.id !== 'factory').forEach((w, i) => { const o = new THREE.Mesh(ball, EC.wrapMat(w, 0)), col = i % 6, row = Math.floor(i / 6); o.position.set(hw - .3, 1.95 + row * .58, bz - 1.75 + col * .7); s.dyn.add(o); g.add(M(G.box, steel, .4, .03, .5, hw - .2, 1.74 + row * .58, bz - 1.75 + col * .7)); });
  header(s, 'WRAP BAR', hw - .06, 3.95, bz, -Math.PI / 2, '#ff4fa8');
  if (WP) try {
    const demo = WP.buildGun('firework'); fit(demo.g, 1); const piv = new THREE.Group(); piv.position.set(bx - .05, 1.5, bz); piv.add(demo.g); s.dyn.add(piv); let at = -1;
    s.anim.push(t => { piv.rotation.y = t * 1.1; const k = Math.floor(t / 1.6) % (EC.WRAPS.length - 1); if (k !== at) { at = k; EC.dressGun(demo, EC.WRAPS[k + 1]); } });
  } catch (err) { console.warn('wrap bar', err); }
  s.stations.push({ x: bx - 1.2, z: bz, r: 2, prompt: () => '<kbd>E</kbd>Browse the wraps', act: () => X.openShop('Wraps') });

  // a car on a turntable in the front window
  const cx = 6.7, cz = 3.8; g.add(M(G.cyl, dark, 1.75, .3, 1.75, cx, .15, cz)); torus(g, 1.75, .05, neon(0x46f1ff, 1), cx, .3, cz, Math.PI / 2); solid(s, cx, cz, 1.7);
  try { const car = X.carModel('sedan'), piv = new THREE.Group(); car.scale.setScalar(.66); piv.add(car); piv.position.set(cx, .31, cz); s.dyn.add(piv); s.anim.push(t => { piv.rotation.y = t * .35; }); } catch (err) { console.warn('shop car', err); }
  header(s, 'PLAYA MOTORS', hw - .06, 3.3, cz, -Math.PI / 2, '#46f1ff');
  s.stations.push({ x: cx - .6, z: cz - .6, r: 2.7, prompt: () => '<kbd>E</kbd>Look at the cars', act: () => X.openShop('Playa Motors') });

  // lemonade for the Rangers, next to the counter
  const lx = 6.2, lz = -4.6, lemon = mat(0xffe23f, { roughness: .5 });
  g.add(M(G.box, lemon, 1.9, .95, .8, lx, .48, lz), M(G.box, cream, 2.1, .08, 1, lx, .99, lz), M(G.cyl, mat(0xfff3a0, { transparent: true, opacity: .55, roughness: .1 }), .27, .62, .27, lx - .3, 1.34, lz), M(G.cyl, lemon, .23, .44, .23, lx - .3, 1.26, lz));
  for (let i = 0; i < 6; i++) g.add(M(G.sph, lemon, .12, .1, .1, lx + .3 + (i % 3) * .2, 1.12 + (i > 2 ? .15 : 0), lz + (i % 2) * .12)); solidRow(s, lx - .8, lz, lx + .8, lz, .5);
  header(s, 'RANGER LEMONADE', lx, 2.35, -hd + .06, 0, '#ffe23f', 2.5);
  s.stations.push({ x: lx, z: lz + 1.2, r: 1.3,
    prompt: () => { const n = X.wantedStars(); return n ? `<kbd>E</kbd>Send the Rangers lemonade · one star off · $${fmt(EC.lemonadePrice(n, false))}` : 'Lemonade for the Rangers · come back when they’re after you'; },
    act: () => { EC.shopAction('lem:1'); X.saveGame(); } });

  // the ammo crates: a refill for the blaster in hand
  const ax = 3.8, az = -4.6, crate = mat(0x8a5a30, { roughness: .9 });
  g.add(M(G.box, crate, 1.7, .9, .9, ax, .45, az), M(G.box, dark, 1.5, .03, .7, ax, .91, az), M(G.box, crate, .8, .6, .7, ax - .35, 1.22, az - .05)); for (const k of [-.78, .78]) g.add(M(G.box, steel, .07, .92, .92, ax + k, .46, az));
  for (let i = 0; i < 9; i++) g.add(M(G.sph, mat([0xff4fa8, 0x46f1ff, 0xffd23f, 0x9dff3a, 0xff6b35][i % 5], { roughness: .25 }), .13, .13, .13, ax + .25 + (i % 3) * .2, 1.02 + (i > 5 ? .12 : 0), az - .2 + Math.floor(i / 3) % 2 * .25 + (i > 5 ? .12 : 0)));
  solidRow(s, ax - .6, az, ax + .6, az, .55); header(s, 'AMMO', ax, 2.35, -hd + .06, 0, '#9dff3a', 1.9);
  const held = () => X.state.weapon && EC.ammoOffer(X.state.weapon);
  s.stations.push({ x: ax, z: az + 1.2, r: 1.3,
    prompt: () => { const a = held(); return !a ? '<kbd>E</kbd>Browse the ammo' : a.full ? `${a.name} · ammo full` : `<kbd>E</kbd>${fmt(a.n)} shots for the ${a.name} · ${a.free ? 'free' : '$' + fmt(a.price)}`; },
    act: () => { const a = held(); if (!a) X.openShop('Ammo'); else if (!a.full) { EC.shopAction('ammo:' + X.state.weapon); X.saveGame(); } } });

  // a giant Splatter Blaster turning on the roof
  if (WP) try { const big = WP.buildGun('splatter'); fit(big.g, 4.6); const piv = new THREE.Group(); piv.position.set(0, H + 4.5, -.6); piv.add(big.g); X.compactProp({ g: piv }); s.roofSpin = piv; } catch (_) {}
  roofStand(s, H + 3.1);
}
function header(s, txt, x, y, z, ry, col, w) {
  w = w || 3; plane(s.small, w, w * .17, lamp(tex(512, 87, (c, cw, ch) => { c.fillStyle = '#140a1c'; c.fillRect(0, 0, cw, ch); c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(4, 4, cw - 8, ch - 8); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, txt, 54, 900, cw / 2, ch * .54, cw - 50); }), 1.25), x, y, z, 0, ry);
}
// scale a model so its longest side is `size`, centered on its parent
const _b = new THREE.Box3(), _v = new THREE.Vector3();
function fit(g, size) { g.position.set(0, 0, 0); g.scale.setScalar(1); g.updateMatrixWorld(true); _b.setFromObject(g); _b.getSize(_v); const k = size / Math.max(_v.x, _v.y, _v.z, .01); _b.getCenter(_v); g.scale.setScalar(k); g.position.copy(_v).multiplyScalar(-k); }
function roofStand(s, y) { const { M, G, mat, neon } = X, h = y - s.H - T; s.big.add(M(G.cyl, mat(0x3a3238, { roughness: .6 }), .14, h, .14, 0, s.H + T + h / 2, -.6)); torus(s.big, .75, .06, neon(s.neon[2], 1), 0, y, -.6, Math.PI / 2); if (s.roofSpin) { share(s.roofSpin); X.scene.add(s.roofSpin); s.roofSpin.position.copy(toWorld(s, 0, s.roofSpin.position.y, -.6)); s.roofY = s.roofSpin.position.y; } }

// ================= the food places =================
function foodRoom(s) {
  const { M, G, mat, neon } = X, g = s.small, { hw, hd, H, food } = s, D = THEME[s.theme]; s.counterZ = -.75;
  dressRoom(s, D.floor(), D.wall(), D.lamp);
  const top = mat(D.top, { roughness: .35 }), body = mat(D.body, { roughness: .6 }), cz = -1.9;
  const stripes = tex(512, 64, (x, w, h) => { for (let i = 0; i < 12; i++) { x.fillStyle = css(i % 2 ? s.b : s.a); x.fillRect(i * w / 12, 0, w / 12 + 1, h); } });
  g.add(M(G.box, body, 6.4, 1.05, .9, 0, .53, cz), M(G.box, top, 6.7, .1, 1.1, 0, 1.1, cz), M(G.box, neon(s.neon[0], 1), 6.42, .06, .04, 0, .93, cz + .47)); plane(g, 6.4, .74, paint(stripes), 0, .48, cz + .46);
  solidRow(s, -3.1, cz, 3.1, cz, .55); for (const k of [-1, 1]) solidRow(s, k * 3.4, cz, k * 3.4, -hd + .5, .5);
  for (const x of [-1.7, 1.7]) { const d = EC.foodModel(s.theme); d.scale.setScalar(.42); d.position.set(x, 1.2, cz); g.add(d); }
  // the menu board
  plane(g, 4.6, 1.72, lamp(tex(1024, 384, (x, w, h) => {
    x.fillStyle = s.bg; x.fillRect(0, 0, w, h); x.strokeStyle = s.fg; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = s.fg; fitText(x, 'TODAY’S MENU', 58, 900, w / 2, 62, w - 80);
    x.fillStyle = '#fff8ea'; fitText(x, `${food.dish} · $${food.price}`, 78, 800, w / 2, 166, w - 90); x.fillStyle = '#ff8fa8'; fitText(x, '♥'.repeat(food.heal) + (food.heal >= 3 ? ' all hearts' : food.heal > 1 ? ' two hearts' : ' one heart'), 50, 700, w / 2, 246, w - 90); x.fillStyle = '#8fe4ff'; fitText(x, 'water · free, always', 44, 600, w / 2, 316, w - 90);
  }), 1.15), 0, 2.95, -hd + .06);
  s.keeper = person(s, s.keeper, 0, .35, -3.1, 0, 'idle');
  // two tables, each with a dish and somebody enjoying it
  for (const k of [-1, 1]) {
    const x = k * 3.55, z = 1.5; D.table(g, x, z, s); const d = EC.foodModel(s.theme); d.scale.setScalar(.4); d.position.set(x, .86, z); g.add(d); solid(s, x, z, .7);
    for (const q of [-1, 1]) { D.seat(g, x, z + q * 1.15, s); solid(s, x, z + q * 1.15, .36); }
    person(s, {}, x, 0, z + k * 1.15, k > 0 ? Math.PI : 0, 'ride');
  }
  D.decor(s, g);
  const big = EC.foodModel(s.theme), piv = new THREE.Group(); fit(big, 3); piv.add(big); piv.position.y = H + 4.5; X.compactProp({ g: piv }); s.roofSpin = piv; roofStand(s, H + 2.75);
}
const checker = (a, b, rep) => tex(256, 256, (x) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * 64, j * 64, 64, 64); } }, rep || [2.4, 2]);
const roundTable = (top, leg) => (g, x, z) => { const { M, G, mat } = X; g.add(M(G.cyl, mat(top, { roughness: .4 }), .68, .1, .68, x, .8, z), M(G.cyl, mat(leg, { roughness: .5 }), .1, .76, .1, x, .38, z), M(G.cyl, mat(leg, { roughness: .5 }), .38, .06, .38, x, .04, z)); };
const stool = (top, leg) => (g, x, z) => { const { M, G, mat } = X; g.add(M(G.cyl, mat(top, { roughness: .6 }), .33, .14, .33, x, .43, z), M(G.cyl, mat(leg, { roughness: .5 }), .07, .4, .07, x, .2, z), M(G.cyl, mat(leg, { roughness: .5 }), .25, .05, .25, x, .03, z)); };

const THEME = {
  // ---- butter, wood and a syrup fountain ----
  flapjack: {
    top: 0x8a4a1c, body: 0xfff2c0, lamp: 0xffb35a, floor: () => checker('#f7dfae', '#c9752e'),
    wall: () => tex(512, 256, (x, w, h) => { x.fillStyle = '#ffd98a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffcb66'; for (let i = 0; i < 16; i += 2) x.fillRect(i * 32, 0, 32, h); x.fillStyle = '#8a4a1c'; x.fillRect(0, h - 78, w, 78); x.fillStyle = '#6d3812'; for (let i = 0; i < 16; i++) x.fillRect(i * 32, h - 72, 3, 72); x.fillRect(0, h - 82, w, 7); }),
    table: roundTable(0xfff2c0, 0x8a4a1c),
    seat(g, x, z) { const { M, G, mat } = X; for (let i = 0; i < 4; i++) g.add(M(G.cyl, mat(i % 2 ? 0xe0a850 : 0xc9823a, { roughness: .8 }), .36 - (i % 2) * .02, .115, .36 - (i % 2) * .02, x, .06 + i * .12, z)); g.add(M(G.box, mat(0xfff1a0, { roughness: .4 }), .16, .05, .16, x + .1, .52, z)); },
    decor(s, g) {
      const { M, G, mat } = X, syrup = mat(0x8a3d0a, { roughness: .08, metalness: .1 }), china = mat(0xfff6e0, { roughness: .3 }), x = -4.55, z = -.8;
      // three-tier syrup fountain with running drops
      [[.85, .35], [.58, 1], [.34, 1.55]].forEach(([r, y]) => g.add(M(G.cyl, china, r, .16, r, x, y, z), M(G.cyl, syrup, r * .9, .05, r * .9, x, y + .08, z))); g.add(M(G.cyl, china, .13, 1.7, .13, x, .85, z), M(G.sph, syrup, .2, .2, .2, x, 1.8, z)); solid(s, x, z, .85);
      const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 8, 6), syrup, 36), m = new THREE.Matrix4(); drops.frustumCulled = false; s.dyn.add(drops);
      s.anim.push(t => { for (let i = 0; i < 36; i++) { const tier = i % 2, k = (t * 1.1 + i * .37) % 1, a = i / 36 * TAU, r = (tier ? .6 : .36) + k * .06, y = (tier ? 1.02 : 1.57) - k * k * .58; m.makeScale(1, 1.9, 1).setPosition(x + Math.cos(a) * r, y, z + Math.sin(a) * r); drops.setMatrixAt(i, m); } drops.instanceMatrix.needsUpdate = true; });
      // the griddle, and a pancake that never stops flipping
      g.add(M(G.box, mat(0x2a2a30, { roughness: .4, metalness: .5 }), 1.3, .1, .7, 2.35, 1.2, -2.9), M(G.box, mat(0x55555e, { roughness: .5 }), 1.4, 1.15, .8, 2.35, .57, -2.9));
      const cake = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .06, 20), mat(0xd99a4a, { roughness: .7 })); s.dyn.add(cake); s.anim.push(t => { const k = (t * .75) % 1.6, u = Math.min(1, k); cake.position.set(2.35, 1.3 + Math.sin(u * Math.PI) * 1.5, -2.9); cake.rotation.x = u * TAU * 1.5; });
      // pans on the wall, and a tower of pancakes in the corner
      for (let i = 0; i < 4; i++) { const pz = -.4 + i * 1.15, pan = M(G.cyl, mat(0x2a2a30, { roughness: .4, metalness: .5 }), .36, .07, .36, 5.5, 2.75, pz); pan.rotation.z = Math.PI / 2; g.add(pan, M(G.box, mat(0x2a2a30, { roughness: .4, metalness: .5 }), .05, .55, .08, 5.5, 2.15, pz)); }
      for (let i = 0; i < 16; i++) g.add(M(G.cyl, mat(i % 2 ? 0xe0a850 : 0xc9823a, { roughness: .8 }), .58, .14, .58, 4.75 + Math.sin(i * 1.7) * .04, .07 + i * .145, -1.1 + Math.cos(i * 2.1) * .04)); g.add(M(G.cyl, syrup, .5, .05, .5, 4.75, 2.4, -1.1), M(G.box, mat(0xfff1a0, { roughness: .4 }), .26, .14, .26, 4.75, 2.48, -1.1)); solid(s, 4.75, -1.1, .6);
    },
  },
  // ---- an indoor winter ----
  popsicle: {
    top: 0xffffff, body: 0x8fe4ff, lamp: 0x46f1ff,
    floor: () => tex(512, 512, (x, w, h) => { x.fillStyle = '#bdeaf8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${.1 + X.rnd() * .2})`; x.beginPath(); x.ellipse(X.rnd() * w, X.rnd() * h, 20 + X.rnd() * 70, 10 + X.rnd() * 30, X.rnd() * 3, 0, TAU); x.fill(); } x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2; for (let i = 0; i < 26; i++) { let px = X.rnd() * w, py = X.rnd() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += X.R(-55, 55); py += X.R(-55, 55); x.lineTo(px, py); } x.stroke(); } }),
    wall: () => tex(512, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fc6ea'); gr.addColorStop(.7, '#bfeefb'); gr.addColorStop(1, '#ffffff'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; for (let i = 0; i < 14; i++) { const px = X.rnd() * w, py = 20 + X.rnd() * 150, r = 8 + X.rnd() * 15; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); x.stroke(); } } }),
    table: roundTable(0xffffff, 0x8fe4ff), seat: stool(0xff8fc4, 0xffffff),
    decor(s, g) {
      const { M, G, mat } = X, { hw, hd, H } = s, snow = mat(0xffffff, { roughness: .95 }), ice = mat(0xd4f5ff, { roughness: .12, metalness: .1 });
      for (let i = 0; i < 26; i++) { const k = i % 2 ? 1 : -1, z = -hd + (i >> 1) * .8 + .3, r = X.R(.25, .55); g.add(M(G.sph, snow, r * 1.2, r * .7, r * 1.3, k * (hw - .05), 0, z)); }   // drifts along the walls
      for (let i = 0; i < 44; i++) { const k = i % 2 ? 1 : -1, l = X.R(.2, .75), c = M(G.cone6, ice, .07, l, .07, k * (hw - .15 - X.rnd() * .25), H - l / 2, X.R(-hd + .3, hd - .3)); c.rotation.x = Math.PI; g.add(c); }
      for (let i = 0; i < 24; i++) { const l = X.R(.2, .6), c = M(G.cone6, ice, .06, l, .06, X.R(-hw + .3, hw - .3), H - l / 2, -hd + .15 + X.rnd() * .25); c.rotation.x = Math.PI; g.add(c); }
      // giant popsicles either side of the counter
      [[-4.7, [0xff4fa8, 0xffe600, 0x46f1ff]], [4.7, [0x9dff3a, 0xff9a1f, 0xff3b5c]]].forEach(([x, cols]) => { g.add(M(G.box, mat(0xe8c890, { roughness: .8 }), .22, 1, .1, x, .5, -1.1)); cols.forEach((c, i) => g.add(M(G.box, mat(c, { roughness: .2 }), .95, .62, .42, x, 1.1 + i * .62, -1.1))); const cap = M(G.cyl, mat(cols[2], { roughness: .2 }), .475, .42, .475, x, 2.65, -1.1); cap.rotation.x = Math.PI / 2; g.add(cap); solid(s, x, -1.1, .6, true); });
      // a snowman by the window
      const x = -4.7, z = 3.75; g.add(M(G.sph, snow, .5, .46, .5, x, .4, z), M(G.sph, snow, .36, .34, .36, x, 1.05, z), M(G.sph, snow, .25, .25, .25, x, 1.52, z), M(G.cyl, mat(0x16161c), .3, .03, .3, x, 1.7, z), M(G.cyl, mat(0x16161c), .2, .3, .2, x, 1.86, z)); torus(g, .27, .06, mat(0xff4fa8), x, 1.32, z, Math.PI / 2);
      const nose = M(G.cone6, mat(0xff7a1f), .05, .28, .05, x + .25, 1.52, z - .25); nose.rotation.set(-Math.PI / 2, 0, -Math.PI / 4); g.add(nose); for (const q of [-.1, .1]) g.add(M(G.sph, mat(0x16161c), .035, .035, .035, x + .17 + q * .7, 1.6, z - .17 + q * .7)); solid(s, x, z, .5);
      // and real (indoor) snow
      const n = 260, pos = new Float32Array(n * 3), sp = new Float32Array(n), geo = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { pos[i * 3] = X.R(-hw + .2, hw - .2); pos[i * 3 + 1] = X.R(0, H); pos[i * 3 + 2] = X.R(-hd + .2, hd - .2); sp[i] = X.R(.3, .7); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .09, map: X.glowMap, color: 0xffffff, transparent: true, depthWrite: false })); pts.frustumCulled = false; s.dyn.add(pts);
      s.anim.push((t, dt) => { for (let i = 0; i < n; i++) { const k = i * 3; pos[k + 1] -= sp[i] * dt; if (pos[k + 1] < .05) pos[k + 1] = H - .05; pos[k] = clamp(pos[k] + Math.sin(t + i) * .12 * dt, -hw + .1, hw - .1); } geo.attributes.position.needsUpdate = true; });
    },
  },
  // ---- a room made of lunch ----
  grilled: {
    top: 0xc98a3c, body: 0xffc531, lamp: 0xffd23f,
    floor: () => tex(512, 512, (x, w, h) => { x.fillStyle = '#8a4f1c'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8b463'; x.fillRect(22, 22, w - 44, h - 44); for (let i = 0; i < 320; i++) { x.fillStyle = X.rnd() < .5 ? 'rgba(160,96,32,.28)' : 'rgba(255,226,160,.35)'; x.beginPath(); x.ellipse(30 + X.rnd() * (w - 60), 30 + X.rnd() * (h - 60), 3 + X.rnd() * 9, 2 + X.rnd() * 6, X.rnd() * 3, 0, TAU); x.fill(); } x.strokeStyle = 'rgba(110,56,14,.4)'; x.lineWidth = 11; for (let i = -6; i < 14; i++) { x.beginPath(); x.moveTo(i * 62, 22); x.lineTo(i * 62 + 300, h - 22); x.stroke(); } }),
    wall: () => tex(1024, 512, (x, w, h) => { x.fillStyle = '#ffc531'; x.fillRect(0, 0, w, h); for (let i = 0; i < 34; i++) { const px = X.rnd() * w, py = X.rnd() * h, r = 12 + X.rnd() * 44; x.fillStyle = '#d99212'; x.beginPath(); x.ellipse(px, py, r, r * .82, 0, 0, TAU); x.fill(); x.fillStyle = '#efae1e'; x.beginPath(); x.ellipse(px + r * .1, py + r * .14, r * .84, r * .66, 0, 0, TAU); x.fill(); } }),
    table(g, x, z) { const { M, G, mat } = X; g.add(M(G.cyl, mat(0xc9302a, { roughness: .4 }), .7, .74, .7, x, .37, z), M(G.cyl, mat(0xffd557, { roughness: .4 }), .66, .12, .66, x, .8, z)); },
    seat(g, x, z) { const { M, G, mat } = X; g.add(M(G.box, mat(0xb8742c, { roughness: .9 }), .62, .16, .56, x, .1, z), M(G.box, mat(0xffc531, { roughness: .4 }), .66, .08, .6, x, .22, z), M(G.box, mat(0xb8742c, { roughness: .9 }), .62, .2, .56, x, .36, z)); },
    decor(s, g) {
      const { M, G, mat } = X, { hw, hd, H } = s, cheese = mat(0xffb31a, { roughness: .25 });
      for (let i = 0; i < 46; i++) { const side = i % 3, l = X.R(.15, 1), x = side === 0 ? -hw + .12 : side === 1 ? hw - .12 : X.R(-hw + .3, hw - .3), z = side === 2 ? -hd + .12 : X.R(-hd + .3, hd - .3); if (side === 2 && Math.abs(x) < 2.7) continue; capsule(g, X.R(.09, .17), l, cheese, x, H - l / 2, z); }   // drips down the walls
      for (const k of [-1, 1]) g.add(M(G.box, cheese, .36, .28, hd * 2, k * (hw - .16), H - .12, 0)); g.add(M(G.box, cheese, hw * 2, .28, .36, 0, H - .12, -hd + .16));
      // a toaster taller than Phoenix; the toast pops
      const x = 4.5, z = -.95, chrome = mat(0xd8dce2, { roughness: .15, metalness: .9 }), black = mat(0x1c1c22, { roughness: .4 }); g.add(M(G.box, chrome, 1.5, 1.5, 1.15, x, .87, z), M(G.box, black, 1.6, .16, 1.25, x, .08, z), M(G.box, black, 1.2, .03, .2, x, 1.63, z - .25), M(G.box, black, 1.2, .03, .2, x, 1.63, z + .25), M(G.box, black, .06, .9, .12, x - .77, .95, z), M(G.box, mat(0xc9302a), .16, .12, .34, x - .84, 1.25, z)); solid(s, x, z, .85);
      const toast = [-.25, .25].map(q => { const o = new THREE.Group(); o.add(M(G.box, mat(0xb8742c, { roughness: .9 }), 1.04, .95, .15, 0, 0, 0), M(G.box, mat(0xe8b463, { roughness: .9 }), .9, .8, .17, 0, 0, 0)); o.position.set(x, 1.3, z + q); s.dyn.add(o); return o; });
      s.anim.push(t => { const k = t % 5, y = k < .7 ? Math.sin(k / .7 * Math.PI) * 1.35 + (k / .7) * .42 : k < 3.6 ? .42 : lerp(.42, 0, Math.min(1, (k - 3.6) / .5)); toast.forEach((o, i) => { o.position.y = 1.3 + y * (i ? .92 : 1); o.rotation.z = k < .7 ? Math.sin(k / .7 * Math.PI) * (i ? -.12 : .12) : 0; }); });
      // a wheel of cheese with a slice missing
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .6, 28, 1, false, .9, TAU - .9), mat(0xffc531, { roughness: .5, side: THREE.DoubleSide })); wheel.position.set(-4.55, .3, -.95); g.add(wheel); const w2 = wheel.clone(); w2.scale.set(.7, .8, .7); w2.position.y = .84; w2.rotation.y = 1.2; g.add(w2); solid(s, -4.55, -.95, .85);
    },
  },
  // ---- a throne room, pickled ----
  pickle: {
    top: 0xe0b84a, body: 0x3f8f34, lamp: 0xffe9a0, floor: () => checker('#eef0d8', '#4c9a3c', [2.8, 2.4]),
    wall: () => tex(512, 256, (x, w, h) => { x.fillStyle = '#245e2a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e0b84a'; x.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const px = i * 64 + (j % 2) * 32, py = 26 + j * 52; x.fillStyle = '#4fa63c'; x.beginPath(); x.ellipse(px, py, 8, 18, .5, 0, TAU); x.fill(); x.stroke(); } x.fillStyle = '#e0b84a'; x.fillRect(0, h - 34, w, 8); x.fillRect(0, 0, w, 8); }),
    table: roundTable(0xe0b84a, 0x2f7a2c), seat: stool(0x8a1430, 0xe0b84a),
    decor(s, g) {
      const { M, G, mat, neon } = X, { hw, hd, H } = s, gold = mat(0xe0b84a, { roughness: .25, metalness: .75 }), green = mat(0x5cbf2a, { roughness: .4 }), red = mat(0x8a1430, { roughness: .9 });
      g.add(M(G.box, red, 1.9, .03, 6.1, 0, .05, 1.75)); for (const k of [-1, 1]) g.add(M(G.box, gold, .07, .035, 6.1, k * .95, .052, 1.75));   // the red carpet
      for (const k of [-1, 1]) for (const z of [-1.1, hd - .45]) { const x = k * (hw - .45); g.add(M(G.cyl, gold, .24, H, .24, x, H / 2, z), M(G.box, gold, .7, .2, .7, x, .1, z), M(G.box, gold, .7, .2, .7, x, H - .1, z)); solid(s, x, z, .35); }
      // brine tanks with pickles bobbing in them
      const glassM = mat(0xc8ff9a, { transparent: true, opacity: .25, roughness: .05, depthWrite: false }), pk = new THREE.CapsuleGeometry(.12, .34, 6, 12), pm = new THREE.MeshStandardMaterial({ color: 0x6fce34, emissive: 0x4fae1a, emissiveIntensity: .55, roughness: .4 });
      for (const k of [-1, 1]) { const x = k * 2.55, z = -hd + .75; g.add(M(G.cyl, gold, .62, .9, .62, x, .45, z), M(G.cyl, glassM, .55, 1.5, .55, x, 1.65, z), M(G.cyl, gold, .62, .1, .62, x, 2.43, z), M(G.cyl, neon(0x9dff3a, .8), .5, .04, .5, x, .93, z));
        for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(pk, pm); s.dyn.add(o); const a = i / 6 * TAU; s.anim.push(t => { o.position.set(x + Math.cos(a + t * .25) * .28, 1.65 + Math.sin(t * .7 + i * 1.9 + k) * .5, z + Math.sin(a + t * .25) * .28); o.rotation.set(Math.sin(t * .5 + i) * .7, t * .3, Math.cos(t * .4 + i * 2) * .7); }); } }
      // the Pickle King on his throne
      const x = -4.35, z = -1.65, kg = new THREE.Group(); kg.position.set(x, 0, z + .1); kg.rotation.y = .75; g.add(kg);
      kg.add(M(G.box, gold, 1.15, .5, .95, 0, .25, 0), M(G.box, red, .95, .1, .8, 0, .54, .03), M(G.box, gold, 1.15, 1.9, .16, 0, 1.2, -.45), M(G.sph, neon(0xffd23f, .5), .13, .13, .13, 0, 2.28, -.45)); for (const q of [-1, 1]) kg.add(M(G.box, gold, .14, .75, .9, q * .52, .7, 0), M(G.sph, gold, .12, .12, .12, q * .52, 2.2, -.45));
      capsule(kg, .28, .75, green, 0, 1.2, .02); for (let i = 0; i < 16; i++) { const a = i * 2.4; kg.add(M(G.sph, mat(0x8fe05a, { roughness: .5 }), .045, .045, .045, Math.sin(a) * .27, .85 + (i % 8) * .1, .02 + Math.cos(a) * .27)); }
      for (const q of [-.1, .1]) kg.add(M(G.sph, mat(0xffffff, { roughness: .2 }), .075, .09, .05, q, 1.46, .27), M(G.sph, mat(0x111111), .035, .045, .03, q, 1.46, .315)); const smile = new THREE.Mesh(new THREE.TorusGeometry(.11, .018, 6, 14, Math.PI), mat(0x1d3a10)); smile.position.set(0, 1.32, .29); smile.rotation.z = Math.PI; kg.add(smile);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(.22, .2, .14, 16, 1, true), mat(0xe0b84a, { roughness: .25, metalness: .75, side: THREE.DoubleSide })); crown.position.set(0, 1.87, .02); kg.add(crown); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; kg.add(M(G.cone4, gold, .06, .17, .06, Math.cos(a) * .21, 2.01, .02 + Math.sin(a) * .21)); } solid(s, x, z + .1, .8);
      // a chandelier
      for (const r of [.9, .5]) torus(g, r, .04, gold, 0, r > .6 ? 3.35 : 3.65, 1.4, Math.PI / 2); g.add(M(G.cyl, gold, .03, .9, .03, 0, H - .45, 1.4)); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.add(M(G.sph, neon(0xffe9a0, 1), .06, .1, .06, Math.cos(a) * .9, 3.46, 1.4 + Math.sin(a) * .9)); }
    },
  },
  // ---- outer space with broth ----
  noodle: {
    top: 0x7a3fff, body: 0x2a1458, lamp: 0,
    floor: () => tex(1024, 1024, (x, w, h) => { x.fillStyle = '#0b0622'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 300; i++) { const a = i * .09, r = 40 + i * 1.55, arm = i % 2 ? Math.PI : 0, px = w / 2 + Math.cos(a + arm) * r, py = h / 2 + Math.sin(a + arm) * r, q = 26 + X.rnd() * 52, gr = x.createRadialGradient(px, py, 0, px, py, q), c = ['255,79,168', '122,63,255', '70,200,255'][i % 3]; gr.addColorStop(0, `rgba(${c},.13)`); gr.addColorStop(1, `rgba(${c},0)`); x.fillStyle = gr; x.fillRect(px - q, py - q, q * 2, q * 2); } for (let i = 0; i < 620; i++) { x.fillStyle = `rgba(255,255,255,${.3 + X.rnd() * .7})`; const q = X.rnd() < .1 ? 4 : 2; x.fillRect(X.rnd() * w, X.rnd() * h, q, q); } }),
    wall: () => tex(1024, 512, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a0524'); gr.addColorStop(.6, '#2a1262'); gr.addColorStop(1, '#5a1f7a'); x.fillStyle = gr; x.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${.35 + X.rnd() * .65})`; const q = X.rnd() < .12 ? 4 : 2; x.fillRect(X.rnd() * w, X.rnd() * h, q, q); } x.lineWidth = 7; x.strokeStyle = 'rgba(255,225,150,.75)'; for (let k = 0; k < 3; k++) { x.beginPath(); for (let px = 0; px <= w; px += 8) x.lineTo(px, h * .62 + k * 17 + Math.sin(px * Math.PI * 2 / w * 4 + k * .5) * 26); x.stroke(); } }),
    table: roundTable(0x7a3fff, 0x2a1458), seat: stool(0xff4fa8, 0x46f1ff),
    decor(s, g) {
      const { M, G, mat, neon } = X, { hw, hd, H } = s;
      // planets circling a glowing bowl of broth under a ceiling of stars
      plane(g, hw * 2, hd * 2, lamp(tex(1024, 1024, (x, w, h) => { x.fillStyle = '#080318'; x.fillRect(0, 0, w, h); for (let i = 0; i < 760; i++) { x.fillStyle = `rgba(255,255,255,${.3 + X.rnd() * .7})`; const q = X.rnd() < .12 ? 5 : 2.5; x.beginPath(); x.arc(X.rnd() * w, X.rnd() * h, q / 2, 0, TAU); x.fill(); } }), 1.2), 0, H - .02, 0, Math.PI / 2);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2), mat(0xff4fa8, { roughness: .3, side: THREE.DoubleSide })); bowl.position.set(0, 3.55, 1.1); g.add(bowl, M(G.cyl, neon(0xffd23f, 1.1), .47, .03, .47, 0, 3.5, 1.1));
      [[1.15, .16, 0xff6b35, .9, 0], [1.75, .24, 0x46f1ff, .55, 2], [2.5, .3, 0xffd23f, .35, 4], [3.2, .18, 0x9dff3a, .25, 1]].forEach(([r, q, c, sp, ph], i) => {
        const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.SphereGeometry(q, 20, 14), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35, roughness: .6 }))); if (i === 2) { const ring = new THREE.Mesh(new THREE.TorusGeometry(q * 1.75, q * .16, 4, 36), new THREE.MeshStandardMaterial({ color: 0xfff1a0, emissive: 0xffd23f, emissiveIntensity: .4 })); ring.rotation.x = 1.25; o.add(ring); } s.dyn.add(o);
        torus(g, r, .008, neon(0x7a3fff, .6), 0, 3.5, 1.1, Math.PI / 2); s.anim.push(t => { const a = t * sp + ph; o.position.set(Math.cos(a) * r, 3.5, 1.1 + Math.sin(a) * r); o.rotation.y = t; });
      });
      // giant chopsticks in a giant bowl
      const x = -4.5, z = -.95; const pot = new THREE.Mesh(new THREE.SphereGeometry(.9, 28, 14, 0, TAU, Math.PI / 2, Math.PI / 2), mat(0x46f1ff, { roughness: .3, side: THREE.DoubleSide })); pot.position.set(x, .92, z); g.add(pot, M(G.cyl, mat(0xffb35a, { roughness: .2 }), .84, .05, .84, x, .82, z)); for (let i = 0; i < 9; i++) torus(g, .2 + (i % 3) * .14, .045, mat(0xfff1a0, { roughness: .5 }), x + Math.sin(i * 2) * .3, .88 + (i % 2) * .05, z + Math.cos(i * 2.6) * .3, Math.PI / 2 + Math.sin(i) * .25);
      for (const q of [-.12, .12]) { const c = M(G.cyl, mat(0xff4fa8, { roughness: .4 }), .05, 2.9, .05, x + .25 + q, 1.95, z - .1 + q); c.rotation.set(-.12, 0, -.3 + q * .4); g.add(c); } solid(s, x, z, .85);
      // a rocket in the other corner
      const rx = 4.55, rz = -1; g.add(M(G.cyl, mat(0xf4f1ea, { roughness: .3 }), .42, 1.5, .42, rx, 1.15, rz), M(G.cone6, mat(0xff4fa8, { roughness: .4 }), .44, .75, .44, rx, 2.27, rz), M(G.cyl, neon(0xff9a1f, 1), .28, .22, .28, rx, .28, rz)); torus(g, .17, .04, mat(0xe0b84a, { metalness: .7, roughness: .3 }), rx, 1.45, rz + .41); g.add(M(G.sph, neon(0x46f1ff, .8), .15, .15, .05, rx, 1.45, rz + .4)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78, f = M(G.box, mat(0xff4fa8, { roughness: .4 }), .5, .6, .06, rx + Math.cos(a) * .5, .52, rz + Math.sin(a) * .5); f.rotation.y = -a; g.add(f); } solid(s, rx, rz, .75, true);
    },
  },
};

// ================= every frame =================
let clock = 0, tagT = 0;
export function update(dt) {
  const f = X.focusPos(), P = X.P; clock += dt; tagT -= dt; const retag = tagT <= 0; if (retag) tagT = .3;
  cur = X.room() && X.room().shop || null; lit = null; let ld = 34;
  for (const s of list) {
    const d = Math.hypot(s.pos.x - f.x, s.pos.z - f.z), vis = d < 70 && !P.sky; if (d < ld) { ld = d; lit = s; }
    if (s.roofSpin) { s.roofSpin.visible = d < 420; if (d < 420) { s.roofSpin.rotation.y += dt * .7; s.roofSpin.position.y = s.roofY + Math.sin(clock * 1.5 + s.h) * .12; } }
    s.dyn.visible = vis; for (const q of s.people) q.p.g.visible = vis; if (!vis) continue;
    // the doors notice Phoenix coming
    const q = toLocal(s, f.x, f.z), want = Math.abs(q.x) < 5 && Math.abs(q.z - s.hd) < 6.5 && !P.vehicle ? 1 : 0; s.open += clamp(want - s.open, -dt * 2.2, dt * 2.8);
    const e = s.open * s.open * (3 - 2 * s.open); s.doors[0].position.x = -DOOR / 2 - e * (DOOR - .06); s.doors[1].position.x = DOOR / 2 + e * (DOOR - .06);
    for (const fn of s.anim) fn(clock, dt); if (retag && s.tags) for (const fn of s.tags) fn();
    s.cheer = Math.max(0, s.cheer - dt);
    for (const p of s.people) {
      const k = p === s.keeper, g = p.p.g; let ry = p.ry; if (k && d < 14) { const a = Math.atan2(f.x - g.position.x, f.z - g.position.z), o = ((a - p.ry + Math.PI) % TAU + TAU) % TAU - Math.PI; ry = p.ry + clamp(o, -1.1, 1.1); }
      g.rotation.y += (((ry - g.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI) * Math.min(1, dt * 4);
      X.animPerson(p.p, k && s.cheer > 0 ? 'dance' : p.mode, dt, 0);
    }
  }
}
// after the sky and the light pool are set: warm, even light indoors at any hour, and a glow in the windows at night
const _c = new THREE.Color(); let shown = null;
export function late(dt) {
  prevY = X.P.vehicle ? 0 : X.P.pos.y; if (cur) shown = cur; inK = clamp(inK + (cur ? dt : -dt) * 3, 0, 1);
  const { hemi, scene, bloom, headlight, lights } = X, k = inK;
  if (k > 0 && shown) {
    const s = shown; hemi.intensity = lerp(hemi.intensity, 1.05, k); hemi.color.lerp(_c.setHex(s.light), k * .8); hemi.groundColor.lerp(_c.setHex(s.light).multiplyScalar(.55), k);
    X.sun.intensity *= 1 - .85 * k; scene.environmentIntensity = lerp(scene.environmentIntensity, .3, k); headlight.intensity = lerp(headlight.intensity, 3, k);
    scene.fog.near = lerp(scene.fog.near, 200, k); scene.fog.far = lerp(scene.fog.far, 1600, k); bloom.strength = lerp(bloom.strength, .28, k); bloom.threshold = lerp(bloom.threshold, 1.15, k);
    if (k > .5) X.hideWeather();
    place(lights, s, k);
  } else if (lit && X.night > .25) { const l = lights[lights.length - 1], l2 = lights[lights.length - 2]; aim(l, lit, 0, lit.H - 1, -.5, lit.light, 26 * X.night, lit.hw * 2.4); aim(l2, lit, 0, 2.6, lit.hd + 1.6, lit.accent, 9 * X.night, 10); }
}
function aim(l, s, x, y, z, col, power, dist) { l.position.copy(toWorld(s, x, y, z)); l.color.setHex(col); l.intensity = power; l.distance = dist; }
function place(lights, s, k) {
  const x = s.hw * .55, y = s.H - .9, p = s.hw > 7 ? 22 : 8, d = s.hw * 2.2;
  [[-x, y, s.hd * .45, s.light, p], [x, y, s.hd * .45, s.light, p], [-x, y, -s.hd * .4, s.light, p * .8], [x, y, -s.hd * .4, s.light, p * .8], [0, 2.4, -s.hd + 1.1, s.accent, p * .7]].forEach((q, i) => { if (lights[i]) aim(lights[i], s, q[0], q[1], q[2], q[3], q[4] * k, d); });
}
export const _test = { list, toWorld, toLocal };
