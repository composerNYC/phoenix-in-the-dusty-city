// Phoenix in the Dusty City — night clubs: indoor dance floors with a DJ booth you can take over.
// Two walk-in buildings between Fable and Walk-in Camping: Club Underglow (3:45, techno) and The Velvet Mirage (8:15, disco).
// Each club is also an entry in game.js's soundCamps list (club:true), so the DJ sets in dj.js, the map, the GPS and the radio
// treat it like any other stage. What is different indoors lives here: the building, the light show (synced to the beat),
// the regulars on the floor, the muffled music outside, the dark inside by day, and the way in and out through the door.
// Local axes of a club: +Z is the front door (it faces the Man), the DJ booth stands at the back (-Z).
// game.js calls build(ctx) once, update(dt) with the sound camps, late(dt) after the lights are set, and the small helpers below.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE, OLD as CONF_OLD, MIRROR } from './gfx/look.js?v=9';
import * as VFX from './gfx/vfx.js?v=9';
import { soft } from './gfx/air.js?v=8';
import * as LF from './gfx/lightfield.js?v=8';
import { bump } from './gfx/bumps.js?v=5';
import { tube, turn, pleats, puff, slabs, lantern, BALL, DOME } from './gfx/placekit.js?v=6';

const HW = 12, HD = 15, H = 7, T = .3, DOOR = 2.1, DOOR_H = 3.5;   // half width, half depth, height, wall, half door width, door height
const FLOOR = { w: 14, d: 14, z: 1.5 };                            // the LED dance floor
const BOOTH_Z = -9.2;
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const R = (a, b) => a + (b - a) * Math.random();

const DEFS = [
  { name: 'Club Underglow', hour: 3.75, station: 1, style: 0, colors: [0x46f1ff, 0x9b6bff, 0xff4fa8], sub: 'night club · techno, always open',
    hello: 'Bass in the walls, light in the floor. Press G to dance, or walk up to the booth and take the decks.' },
  { name: 'The Velvet Mirage', hour: 8.25, station: 3, style: 1, colors: [0xff4fa8, 0xffd23f, 0xff6b35], sub: 'night club · disco, always open',
    hello: 'A mirror ball, red velvet and a floor that lights up. Press G to dance, or walk up to the booth and take the decks.' },
];
// the big thing on the roof: you know the club from across the city by it
const HERO = { 'Club Underglow': 'jelly', 'The Velvet Mirage': 'ball', 'Electric Cactus': 'cactus', Ultraviolet: 'planet', 'The Golden Hour': 'sun', 'Midnight Mermaid': 'clam', 'Club Ember': 'flame', 'The Dusty Rhino': 'rhino', 'Cloud Nine': 'cloud' };
const list = [];
let X = null, prevY = 0, inK = 0, cur = null, tinted = false;

const toWorld = (c, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, c.rot).add(c.pos);
const toLocal = (c, x, z) => { const dx = x - c.pos.x, dz = z - c.pos.z; return { x: dx * c.c - dz * c.s, z: dx * c.s + dz * c.c }; };
const within = (c, x, z, m) => { const dx = x - c.pos.x, dz = z - c.pos.z; if (dx * dx + dz * dz > 400) return false; const q = toLocal(c, x, z); return Math.abs(q.x) < HW - m && Math.abs(q.z) < HD - m; };

// ================= helpers game.js uses =================
export const inside = (c, x, z) => within(c, x, z, 0);
// a car called from inside a club parks out front, beside the door (null when (x, z) is not in a club)
export function curb(x, z) { for (const c of list) if (within(c, x, z, 0)) { const p = toWorld(c, 6, 0, HD + 5); return { x: p.x, z: p.z, h: c.rot }; } return null; }
export function at(x, z, m) { for (const c of list) if (within(c, x, z, m || 0)) return c.room; return null; }
// the roof is solid for anyone who comes from above (skydivers, wings); from below you are indoors
export function roof(x, z) { if (prevY < H - .2 || !at(x, z, -.3)) return 0; return H + .35; }
export function spot(out) { return out.set(R(-6.3, 6.3), 0, R(-4.6, 8)); }
// is the floor full? (counts everyone inside or on the way, again every second or so)
export function full(c, xs, zs, txs, tzs, n, active, max) {
  if (!(X.frameNo - c.counted < 45)) { c.counted = X.frameNo; c.count = 0; for (let i = 0; i < n; i++) if (active(i) && (within(c, xs[i], zs[i], 0) || within(c, txs[i], tzs[i], 0))) c.count++; }
  if (c.count >= max) return true; c.count++; return false;
}
// how loud the club is at p: full inside, a muffled thump outside, a bit more in front of the open door
export function level(c, p) {
  const q = toLocal(c, p.x, p.z), dx = Math.max(0, Math.abs(q.x) - HW), dz = Math.max(0, Math.abs(q.z) - HD);
  if (!dx && !dz) return (X.P.vehicle ? 0 : X.P.pos.y) > H - .5 ? .4 : 1;
  const wall = .34 * Math.pow(clamp(1 - Math.hypot(dx, dz) / 55, 0, 1), 1.5);
  const door = q.z > 0 ? .7 * Math.pow(clamp(1 - Math.hypot(q.x, q.z - HD) / 22, 0, 1), 1.6) : 0;
  return Math.max(wall, door);
}
// walking between the floor and the playa: aim for the door instead of the wall. Returns the next point to walk to, or null.
const _w = { x: 0, z: 0, club: null };
export function steer(x, z, tx, tz) {
  for (const c of list) {
    const a = within(c, x, z, 0), b = within(c, tx, tz, 0); if (a === b) continue;
    const q = toLocal(c, x, z); let lx, lz;
    if (a) { lx = 0; lz = Math.abs(q.x) < 1 && q.z > HD - 3.2 ? HD + 3 : HD - 2.6; }
    else {
      const s = q.x < 0 ? -1 : 1;
      if (q.z > HD + .5) { lx = 0; lz = Math.abs(q.x) < .7 && q.z < HD + 3.6 ? HD - 2.6 : HD + 2.8; }
      else if (Math.abs(q.x) < HW + 1.6) { lx = s * (HW + 3); lz = q.z; }
      else { lx = s * (HW + 3); lz = HD + 4; }
    }
    _w.x = c.pos.x + lx * c.c + lz * c.s; _w.z = c.pos.z - lx * c.s + lz * c.c; _w.club = b ? c : null; return _w;
  }
  return null;
}
// the regulars count as a crowd (blending in hides you from the Rangers)
export function dancersNear(x, z, r) { let n = 0; for (const c of list) { if (Math.hypot(c.pos.x - x, c.pos.z - z) > 20 + r) continue; for (const d of c.regulars) { const p = d.p.g.position; if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) n++; } } return n; }
export function visit(room) {
  const c = room.owner, st = X.state.stats, ids = st.clubs || (st.clubs = []);
  if (ids.includes(c.name)) { X.toast(`Back at ${c.name}.`); return; }
  ids.push(c.name); X.toast(`${c.name}. ${c.hello}`); X.addKarma(10, ids.length === 1 ? 'first night club' : 'club hopping');
}
// Phoenix starts dancing: the regulars close by turn to face Phoenix
export function dance() { if (!cur) return; for (const d of cur.regulars) if (d.p.g.position.distanceTo(X.P.pos) < 6) d.face = R(5, 9); }

// ================= building =================
export function build(ctx) {
  X = ctx;
  DEFS.concat(X.extra || []).forEach((d, i) => X.withRng(5150 + i * 77, () => {   // extra: the clubs of the Giant City, with their own pos and rot
    const pos = d.pos || X.clockPos(d.hour, 467), rot = d.pos ? d.rot : Math.atan2(-pos.x, -pos.z);
    const c = Object.assign({}, d, { club: true, far: !!d.pos && !d.near, pos, rot, c: Math.cos(rot), s: Math.sin(rot), hours: [0, 24], on: true, dancers: [], regulars: [], build: 0, flash: 0 });
    c.room = { owner: c, club: true, front: [HW, HD, H, DOOR, DOOR_H], name: c.name, x: pos.x, z: pos.z, c: c.c, s: c.s, R: 19, wallH: H, peak: H,
      inside: (lx, lz, m) => Math.abs(lx) < HW - m && Math.abs(lz) < HD - m, roofAt: () => H - .1 };
    shell(c); hero(c); furnish(c); show(c); people(c);
    c.drop = k => { c.want = (window.__reduceFlash === true ? .25 : 1) * (.35 + .45 * k); confetti(c, k); };   // the drop swells in over a quarter of a second
    list.push(c); X.soundCamps.push(c);
  }));
}
const solid = (c, x, z, r) => { const w = toWorld(c, x, 0, z); X.obstacles.push({ x: w.x, z: w.z, r, top: H }); };

function signTex(c, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  const hex = v => '#' + v.toString(16).padStart(6, '0');
  g.fillStyle = '#07060b'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = c.style ? `italic 800 ${h * .5}px Rubik, system-ui, sans-serif` : `800 ${h * .46}px Rubik, system-ui, sans-serif`;
  const t = c.style ? c.name : c.name.toUpperCase();
  g.shadowColor = hex(c.colors[0]); g.shadowBlur = h * .18; g.lineWidth = h * .035; g.strokeStyle = hex(c.colors[0]); g.strokeText(t, w / 2, h * .53, w * .9);
  g.shadowBlur = h * .08; g.fillStyle = c.style ? '#fff0c4' : '#eafcff'; g.fillText(t, w / 2, h * .53, w * .9);
  g.shadowBlur = 0; g.lineWidth = h * .05; g.strokeStyle = hex(c.colors[1]); g.strokeRect(h * .06, h * .06, w - h * .12, h - h * .12);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
function shell(c) {
  const { M, G, mat, neon } = X, g = new THREE.Group(); g.userData.lod = 'big';
  const wall = mat(c.wall || (c.style ? 0x8a2a3e : 0x45406a), { roughness: .8 }), trim = mat(c.style ? 0xb98a3a : 0x3a3a4a, { roughness: .45, metalness: .6 });
  const side = HW - DOOR, fx = DOOR + side / 2, y = H / 2;
  g.add(M(G.box, wall, T, H, HD * 2 + T * 2, -HW - T / 2, y, 0), M(G.box, wall, T, H, HD * 2 + T * 2, HW + T / 2, y, 0), M(G.box, wall, HW * 2, H, T, 0, y, -HD - T / 2),
    M(G.box, wall, side, H, T, -fx, y, HD + T / 2), M(G.box, wall, side, H, T, fx, y, HD + T / 2), M(G.box, wall, DOOR * 2, H - DOOR_H, T, 0, DOOR_H + (H - DOOR_H) / 2, HD + T / 2),
    M(G.box, mat(0x2a2638, { roughness: .95 }), HW * 2 + T * 2, T, HD * 2 + T * 2, 0, H + T / 2, 0));
  // parapet and glowing edges
  for (const s of [-1, 1]) { g.add(M(G.box, trim, .5, .5, HD * 2 + .9, s * (HW + T), H + .3, 0), M(G.box, trim, HW * 2 + 1.1, .5, .5, 0, H + .3, s * (HD + T)));
    g.add(M(G.box, neon(c.colors[0], .9), .08, .1, HD * 2 + .8, s * (HW + T + .27), H + .1, 0)); }
  g.add(M(G.box, neon(c.colors[0], .9), HW * 2 + 1, .1, .08, 0, H + .1, HD + T + .27), M(G.box, neon(c.colors[0], .9), HW * 2 + 1, .1, .08, 0, H + .1, -HD - T - .27));
  // the front: door frame, fins or arches
  const f = HD + T;
  for (const s of [-1, 1]) g.add(M(G.box, trim, .3, DOOR_H + .2, .5, s * (DOOR + .1), DOOR_H / 2, f), M(G.box, neon(c.colors[1], 1), .09, DOOR_H, .09, s * (DOOR + .12), DOOR_H / 2, f + .28));
  g.add(M(G.box, trim, DOOR * 2 + .7, .3, .5, 0, DOOR_H + .1, f), M(G.box, neon(c.colors[1], 1), DOOR * 2 + .3, .09, .09, 0, DOOR_H + .05, f + .28));
  if (c.style) for (const x of [-9.8, -6.8, 6.8, 9.8]) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(1.15, .1, 6, 20, Math.PI), trim); a.position.set(x, 3.2, f + .05); g.add(a);
    g.add(M(G.box, trim, .2, 3.2, .2, x - 1.15, 1.6, f + .05), M(G.box, trim, .2, 3.2, .2, x + 1.15, 1.6, f + .05), M(G.box, neon(c.colors[1], .5), 1.5, .07, .07, x, .5, f + .05), M(G.box, neon(c.colors[0], .5), .07, 2.6, .07, x, 1.9, f + .05));
  } else for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = s * (4 + i * 1.5); g.add(M(G.box, trim, .18, H - .4, .5, x, H / 2, f + .2), M(G.box, neon(c.colors[i % 3], .7), .07, 1.2 + i * .75, .07, x, (1.2 + i * .75) / 2 + .3, f + .5)); }
  const sm = new THREE.MeshBasicMaterial({ map: signTex(c, 1024, 160), color: new THREE.Color(1.5, 1.5, 1.5) });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.62), sm); sign.position.set(0, 5.35, f + .62); g.add(M(G.box, trim, 10.8, 1.95, .5, 0, 5.35, f + .34), sign);
  // carpet and rope posts (the posts also keep art cars off the dance floor)
  g.add(M(G.box, mat(c.style ? 0x8a1428 : 0x2a2140, { roughness: 1 }), 2.6, .04, 5, 0, .02, f + 2.6));
  for (const s of [-1, 1]) for (const z of [1.2, 3, 4.8]) { g.add(M(G.cyl, trim, .05, 1, .05, s * 1.5, .5, f + z), M(G.cyl, trim, .2, .05, .2, s * 1.5, .03, f + z)); if (z < 4) { const r = M(G.cyl, mat(c.colors[0], { roughness: .9 }), .035, 1.8, .035, s * 1.5, .88, f + z + .9); r.rotation.x = Math.PI / 2; g.add(r); } solid(c, s * 1.5, f + z, .12); }
  X.place({ g, obs: [] }, c.pos.x, c.pos.z, c.rot);
  // walls you bump into (and Rangers can't see through)
  const r = .75, o = .25;
  for (let z = -HD; z <= HD + .01; z += 1) { solid(c, -HW - o, z, r); solid(c, HW + o, z, r); }
  for (let x = -HW; x <= HW + .01; x += 1) solid(c, x, -HD - o, r);
  for (const s of [-1, 1]) for (let x = DOOR + r; x <= HW + .2; x += 1) solid(c, s * x, HD + o, r);
}
// a face: two round eyes with a glint, and a smile. w: how far apart the eyes are
function face(g, x, y, z, w, tilt = 0) {
  const { M, mat, neon } = X, ink = mat(0x1a1026, { roughness: .2 }), h = new THREE.Group(); h.position.set(x, y, z); h.rotation.x = tilt; g.add(h);
  for (const s of [-1, 1]) h.add(M(BALL, ink, w * .26, w * .34, w * .14, s * w * .5, 0, 0), M(BALL, neon(0xffffff, .5), w * .08, w * .1, w * .06, s * w * .5 + w * .08, w * .13, w * .12), M(BALL, mat(0xff8fb8), w * .15, w * .08, w * .06, s * w * .92, -w * .26, -.04));
  h.add(M(tube([[-.24, 0, 0], [0, -.15, .05], [.24, 0, 0]], .05, 6, 5), ink, w, w, w, 0, -w * .3, w * .04));
}
const HEROES = {
  // Club Underglow: a sleepy jellyfish sits on the roof and hangs its arms over the front
  jelly(c, g, M, mat, neon) {
    const [a, b, d] = c.colors, y = H + .5, z = HD - 3.2, bell = turn([[2.9, .5], [3.7, 0], [4.35, .35], [4.5, 1.2], [4.1, 2.5], [3.1, 3.7], [1.6, 4.5], [0, 4.75]], 22);
    g.add(M(bell, lantern(b, 1.5), 1, 1, .92, 0, y, z), M(DOME, lantern(d, 1.2), 2.8, 1.6, 2.6, 0, y - .1, z));
    for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + .2, m = M(tube([[4.4, .5, 0], [4.45, 1.3, 0], [3.95, 2.75, 0], [2.4, 4.15, 0], [.5, 4.85, 0]], .1, 9, 5, .5), neon(a, .75), 1, 1, .92, 0, y, z); m.rotation.y = q; g.add(m); }
    for (let i = 0; i < 16; i++) { const q = i / 16 * TAU; g.add(M(BALL, neon(i % 2 ? a : d, .8), .3, .3, .3, Math.sin(q) * 4.2, y + .15, z + Math.cos(q) * 3.86)); }
    face(g, 0, y + 1.6, z + 4.05, 1.9, -.16);
    [[6.3, 2.7], [8.7, 2.4], [11, 3.1]].forEach(([x, end], i) => { for (const s of [-1, 1]) { g.add(M(tube([[s * 2.6, y + .3, z + 1.6], [s * (x * .62), y + 1 - i * .2, z + 3], [s * x, H + .75, HD + .5], [s * (x + .35), H - 1.6, HD + 1.35], [s * (x - .3), end + 1.2, HD + 1.05], [s * (x + .25), end, HD + 1.35], [s * (x + .75), end + .35, HD + 1.6]], .36, 22, 8, .35), lantern(i % 2 ? d : b, 2.2), 1, 1, 1));
      for (let k = 0; k < 3; k++) g.add(M(BALL, neon(a, .9), .13, .13, .1, s * (x + .1), end + 1 + k * 1.1, HD + 1.5)); } });
  },
  // The Velvet Mirage: a mirror ball as big as a bus, in a golden crown
  ball(c, g, M, mat, neon) {
    const gold = mat(0xe2a83c, { roughness: .28, metalness: .7 }), y = H + .5, z = HD - 3.6;
    const b = M(new THREE.IcosahedronGeometry(3, 3), mat(0xf4ecff, { roughness: .14, metalness: 1, flatShading: true }), 1, 1, 1, 0, y + 3.7, z); g.add(b, M(turn([[2.3, 0], [3.1, .1], [3.25, .5], [2.7, .8], [2.65, 1.5], [3, 1.8]], 22), gold, 1, 1, 1, 0, y, z));
    for (let i = 0; i < 9; i++) { const q = i / 9 * TAU, x = Math.sin(q) * 2.95, w = z + Math.cos(q) * 2.95; const p = M(turn([[.02, 0], [.42, .3], [.3, .9], [0, 1.6]], 8), gold, 1, 1, .6, x, y + 1.7, w); p.rotation.y = q; g.add(p, M(BALL, neon(c.colors[i % 3], 1), .24, .24, .24, x, y + 3.35, w)); }
    for (let i = 0; i < 34; i++) { const q = i * 2.39996, e = 1 - (i + .5) / 34 * 1.5, r = Math.sqrt(1 - e * e) * 3.04; g.add(M(BALL, neon([c.colors[0], c.colors[1], 0xffffff][i % 3], .8), .2, .2, .2, Math.sin(q) * r, y + 3.7 + e * 3.04, z + Math.cos(q) * r)); }
  },
  cactus(c, g, M, mat, neon) {
    const m = lantern(0x3fae5a, 1.8), y = H + .3, z = HD - 3.4, sp = neon(c.colors[0], .9);
    g.add(M(turn([[1.25, 0], [1.4, .8], [1.45, 4.2], [1.2, 5.4], [.6, 6.2], [0, 6.4]], 14), m, 1, 1, 1, 0, y, z)); for (const [s, a, b] of [[-1, 1.8, 4.6], [1, 2.7, 5.4]]) g.add(M(tube([[0, a, 0], [s * 2.1, a + .1, 0], [s * 2.9, a + .9, 0], [s * 2.9, b, 0]], .72, 14, 10), m, 1, 1, 1, 0, y, z));
    for (let i = 0; i < 10; i++) { const q = i / 10 * TAU; g.add(M(G.cyl, sp, .07, 5, .07, Math.sin(q) * 1.45, y + 2.7, z + Math.cos(q) * 1.45)); } for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; g.add(M(BALL, neon(0xff4fa8, .8), .5, .22, .5, Math.sin(q) * .5, y + 6.5, z + Math.cos(q) * .5)); } face(g, 0, y + 3.7, z + 1.48, 1.25);
  },
  planet(c, g, M, mat, neon) {
    const y = H + 4.2, z = HD - 3.4; g.add(M(BALL2, lantern(c.colors[0], 1.6), 3.1, 3.1, 3.1, 0, y, z), M(turn([[1.6, 0], [1.2, .4], [.5, 1.2]], 12), mat(0x3a3a4a, { roughness: .45, metalness: .6 }), 1, 1, 1, 0, H + .2, z));
    for (const [r, t, k] of [[4.3, .22, 1], [4.95, .12, 2], [5.4, .07, 1]]) { const o = M(new THREE.TorusGeometry(r, t, 7, 44), neon(c.colors[k], .9), 1, 1, .5, 0, y, z); o.rotation.set(1.25, .25, 0); g.add(o); } face(g, 0, y + .5, z + 2.95, 1.7);
  },
  sun(c, g, M, mat, neon) {
    const y = H + .3, z = HD - 2.4; g.add(M(new THREE.CylinderGeometry(3.9, 3.9, .9, 34, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(0), lantern(0xffb02e, 2), 1, 1, 1, 0, y, z)); arch(g, M, neon(0xff6b35, 1), 3.95, .16, y, z + .45); face(g, 0, y + 1.9, z + .55, 1.7);
    for (let i = 0; i < 9; i++) { const q = (i + .5) / 9 * Math.PI, L = i % 2 ? 2.6 : 1.8, r = M(slabs([[-.62, 0], [.62, 0], [.16, L], [-.16, L]], .5, .1), lantern(i % 2 ? 0xff7a3a : 0xffd23f, 2), 1, 1, 1, Math.cos(q) * 4.5, y + Math.sin(q) * 4.5, z); r.rotation.z = q - Math.PI / 2; g.add(r); }
  },
  clam(c, g, M, mat, neon) {
    const y = H + .3, z = HD - 4.2; for (let i = 0; i < 9; i++) { const q = (i - 4) / 4, a = q * 1.12, L = 5.6 - Math.abs(q) * 1.4, r = M(tube([[0, 0, 0], [0, L * .45, -.5], [0, L * .85, .1], [0, L, .9]], .78, 9, 8, .8), lantern(i % 2 ? 0x2ec4b6 : 0x7ef0dc, 1.7), 1, 1, .7, 0, y, z); r.rotation.z = -a; g.add(r); }
    for (let i = 0; i < 9; i++) { const q = (i - 4) / 4; const r = M(tube([[0, 0, .3], [0, .35, 2.4], [0, 1, 4]], .66, 7, 8, .8), lantern(i % 2 ? 0xff8fb8 : 0xffc6d8, 1.4), 1, .6, 1, 0, y, z); r.rotation.y = q * 1.05; g.add(r); } g.add(M(BALL2, neon(0xfff2ff, .55), 1.35, 1.35, 1.35, 0, y + 1.9, z + 1.7));
  },
  flame(c, g, M, mat, neon) {
    const y = H + .2, z = HD - 3.2, F = [[0, 0], [1.9, .5], [2.6, 2.2], [1.9, 3.6], [1.7, 2.9], [1.3, 4.9], [-.2, 7], [-.1, 5.3], [-1.3, 4.3], [-1.6, 3.2], [-2.1, 4.1], [-2.6, 2], [-1.8, .5]]; g.add(M(slabs(F, 1.5, .3), lantern(0xff4a1c, 2.4), 1.15, 1, 1, 0, y, z), M(slabs(F, 1.5, .3), lantern(0xff9a1f, 2.8), .74, .72, 1.25, 0, y + .15, z), M(slabs(F, 1.5, .3), neon(0xffd23f, .55), .4, .42, 1.55, 0, y + .3, z)); face(g, 0, y + 1.7, z + 1.35, 1.1);
  },
  rhino(c, g, M, mat, neon) {
    const m = lantern(0x8d8aa6, 1.1), y = H + .3, z = HD - 3.4; g.add(M(BALL2, m, 3, 2.6, 2.8, 0, y + 2.2, z), M(BALL2, m, 2.1, 1.7, 2.3, 0, y + 1.5, z + 2), M(turn([[.95, 0], [.85, .8], [.5, 2.1], [0, 3.4]], 12), lantern(0xffd23f, 2), 1, 1, 1, 0, y + 2.6, z + 3)); for (const s of [-1, 1]) g.add(M(turn([[.2, 0], [.7, .5], [.55, 1.3], [0, 1.8]], 10), m, 1, 1, .6, s * 2.1, y + 3.9, z - .3), M(BALL, mat(0x1a1026, { roughness: .2 }), .3, .4, .25, s * 1.5, y + 2.9, z + 2.35), M(BALL, neon(0xffffff, .5), .1, .12, .1, s * 1.5 + .1, y + 3.05, z + 2.55), M(BALL, mat(0x5f5c78), .22, .3, .2, s * .7, y + 1.6, z + 4.2));
  },
  cloud(c, g, M, mat, neon) {
    const y = H + .4, z = HD - 3.4, m = lantern(0xf2f6ff, .9); [[0, 2.2, 0, 2.9], [-3, 1.5, 0, 2.1], [3, 1.6, .2, 2.2], [-5.1, 1, 0, 1.4], [5.2, 1.1, 0, 1.5], [-1.5, 3.3, -.6, 1.9], [1.7, 3.5, -.6, 2]].forEach(([x, h, d, r]) => g.add(M(BALL2, m, r, r * .86, r * .8, x, y + h, z + d)));
    face(g, 0, y + 2.3, z + 2.35, 1.6); const h = M(new THREE.TorusGeometry(2.2, .2, 8, 36), neon(0x46f1ff, 1), 1, 1, 1, 0, y + 6.1, z - .3); h.rotation.x = 1.25; g.add(h);
  },
};
const BALL2 = new THREE.SphereGeometry(1, 22, 14);
function arch(g, M, m, r, t, y, z) { g.add(M(new THREE.TorusGeometry(r, t, 7, 36, Math.PI), m, 1, 1, 1, 0, y, z)); }
function hero(c) {
  const { M, G: GG, mat, neon } = X, g = new THREE.Group(); G = GG; g.userData.lod = 'big'; const f = HD + T, gold = mat(c.style ? 0xe2a83c : 0x6a6a86, { roughness: .3, metalness: .6 });
  (HEROES[HERO[c.name]] || HEROES[c.style ? 'ball' : 'jelly'])(c, g, M, mat, neon);
  // round corner towers with a lit cap, and bulbs round the sign
  for (const s of [-1, 1]) { g.add(M(turn([[1.15, 0], [1.15, .5], [.85, .7], [.8, H - .5], [1.05, H - .1], [1.05, H + .6], [.6, H + .9]], 14), mat(c.wall || (c.style ? 0x8a2a3e : 0x4a4668), { roughness: .8 }), 1, 1, 1, s * (HW + .25), 0, f - .1), M(DOME, lantern(c.colors[s < 0 ? 0 : 1], 1.8), .95, 1.05, .95, s * (HW + .25), H + .75, f - .1)); const w = toWorld(c, s * (HW + .25), 0, f - .1); bump(w.x, w.z, 1.15, H); }
  const bulb = neon(c.style ? 0xffd98a : c.colors[0], 1.1); for (let i = 0; i < 18; i++) { const x = -5.1 + i * .6; for (const y of [4.42, 6.28]) g.add(M(BALL, bulb, .1, .1, .1, x, y, f + .66)); }
  if (c.style) {   // velvet swags along the roof line and a striped barrel canopy over the door
    const vel = mat(c.wall || 0xb01c40, { roughness: .8, side: 2 }); for (const s of [-1, 1]) for (const x of [6.7, 10]) g.add(M(pleats(3.1, 2.1, 6, .13, 1.25), vel, 1, 1, 1, s * x, H + .1, f + .5), M(BALL, gold, .2, .28, .2, s * (x + 1.55), H - .1, f + .55));
    for (let i = 0; i < 6; i++) { const p = new THREE.CylinderGeometry(2.7, 2.7, .42, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2); g.add(M(p, mat(i % 2 ? 0xfff0d8 : 0xd22a50, { roughness: .85, side: 2 }), 1, .42, 1, 0, DOOR_H + .15, f + .3 + i * .42)); } arch(g, (a, m, ...r) => M(a, m, 1, .42, 1, r[3], r[4], r[5]), neon(c.colors[1], 1), 2.72, .07, DOOR_H + .15, f + 2.66);
  } else {   // a wave of light under the roof line and round portholes with somebody's lamp behind them
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) g.add(M(tube(Array.from({ length: 9 }, (_, i) => [2.8 + i * 1.12, Math.sin(i * 1.5 + k * 1.4) * .28, 0]), .07, 26, 5), neon(c.colors[k * 2], .8), s, 1, 1, 0, 6.75 - k * .28, f + .62));
  }
  X.place({ g, obs: [] }, c.pos.x, c.pos.z, c.rot);
}
let G = null;
// ================= the open-air stages (game.js, buildSoundCamps): the set round the bare truss =================
// g: the stage's group before it is baked; d: the camp; X2: { M, G, mat, neon }. Local axes: +Z the dance floor. Everything hangs over the stage or on it: nothing new to bump into
export function dressStage(g, d, X2) {
  const { M, mat, neon } = X2, [a, b, e] = d.colors, blk = mat(0x24212e, { roughness: .55 }), rim = mat(0x4a4560, { roughness: .4, metalness: .4 }), G2 = X2.G;
  const speaker = (x, y, z, r, col, ry = 0) => { const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = ry; h.add(M(turn([[0, .1], [.35, .12], [.42, .3], [.8, .12], [1, .3], [1.12, .2], [1.12, 0]], 18).clone().rotateX(Math.PI / 2), mat(0x2f2b3a, { roughness: .45, side: 2 }), r, r, r, 0, 0, 0), M(new THREE.TorusGeometry(1.06, .07, 6, 26), neon(col, .9), r, r, r, 0, 0, r * .2), M(BALL, neon(col, .55), r * .26, r * .26, r * .14, 0, 0, r * .2)); g.add(h); };
  if (d.bus) {   // the Sunrise Bus: half a sun comes up over the roof
    const y = 4.2, z = -6.2; g.add(M(new THREE.CylinderGeometry(2.6, 2.6, .7, 30, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), lantern(0xffb02e, 2.4), 1, 1, 1, 0, y, z)); arch(g, M, neon(0xff6b35, 1), 2.66, .12, y, z + .36);
    for (let i = 0; i < 9; i++) { const q = (i + .5) / 9 * Math.PI, L = i % 2 ? 2.5 : 1.6, r = M(slabs([[-.5, 0], [.5, 0], [.12, L], [-.12, L]], .4, .08), lantern([0xff4fa8, 0xffd23f, 0xff7a3a][i % 3], 2.4), 1, 1, 1, Math.cos(q) * 3.05, y + Math.sin(q) * 3.05, z); r.rotation.z = q - Math.PI / 2; g.add(r); }
    for (const s of [-1, 1]) { speaker(s * 1.0, 5.25, 2.2, .72, s < 0 ? b : e); for (let i = 0; i < 7; i++) g.add(M(BALL, neon([a, b, e][i % 3], 1), .1, .1, .1, s * 1.55, 3.72, 2.4 - i * 1.8)); }
    g.add(M(tube([[-1.6, 3.9, 2.8], [-1.75, 4.6, .8], [0, 5.1, .2], [1.75, 4.6, .8], [1.6, 3.9, 2.8]], .06, 16, 5), neon(b, .8), 1, 1, 1)); return;
  }
  // a hung line of speakers either side, bent like a banana; a wall of cones under each
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const q = i * .13, m = M(G2.box, blk, 1.9, .62, 1.1, s * 6.2, 7.1 - i * .64, 1.35 - i * i * .045); m.rotation.x = q; g.add(m); const n = M(G2.box, neon([a, b, e][i % 3], .6), 1.5, .06, .05, s * 6.2, 7.1 - i * .64 - .05, 1.93 - i * i * .045); n.rotation.x = q; g.add(n); }
    speaker(s * 6.2, 1.62, .86, .92, s < 0 ? a : e); speaker(s * 6.2, 3.42, .82, .7, b);
    g.add(M(turn([[.55, 0], [.5, .3], [.28, .5], [.26, 7.6], [.55, 7.9], [.3, 8.3], [0, 8.5]], 10), rim, 1, 1, 1, s * 7.35, 0, 1.2), M(BALL, lantern(s < 0 ? a : e, 2.4), .5, .5, .5, s * 7.35, 8.75, 1.2));
    const h = Math.atan2(-d.pos.x, -d.pos.z), k = Math.cos(h), q = Math.sin(h); for (const [x, z, r] of [[7.35, 1.2, .5], [7, -5.5, .3]]) bump(d.pos.x + s * x * k + z * q, d.pos.z - s * x * q + z * k, r, 8);   // the posts of the roof
  }
  g.add(M(pleats(13.6, 1.5, 15, .1, .001), lantern(d.station === 3 ? 0xc22450 : d.station === 2 ? 0x7a3fae : 0x3a3f9e, .9, { side: 2 }), 1, 1, 1, 0, 7.75, 1.55), M(G2.box, neon(a, 1.1), 14, .1, .08, 0, .98, .06), M(G2.box, neon(e, .8), 14, .07, .07, 0, .3, .06));
  for (let i = 0; i < 5; i++) { const x = -4.8 + i * 2.4; g.add(M(turn([[.2, 0], [.34, .15], [.36, .7], [.22, .9]], 10).clone().rotateX(Math.PI * .72), blk, 1, 1, 1, x, 7.2, .9), M(BALL, neon([a, b, e][i % 3], 1.2), .26, .26, .12, x, 6.62, 1.3)); }
  // the booth: a rounded shell with a lit rim
  g.add(M(new THREE.TorusGeometry(2.15, .52, 9, 26, Math.PI).rotateX(Math.PI / 2), mat(0x342c4e, { roughness: .4 }), 1, 1, .5, 0, 1.55, -2), M(new THREE.TorusGeometry(2.2, .08, 6, 30, Math.PI).rotateX(Math.PI / 2), neon(a, 1.1), 1, 1, .62, 0, 2.05, -1.98), M(new THREE.TorusGeometry(2.4, .06, 6, 30, Math.PI).rotateX(Math.PI / 2), neon(b, .9), 1, 1, .62, 0, 1.25, -1.98));
  const z = -5.2;
  if (d.station === 3) {   // Disco Oasis: a golden shell with a mirror ball in it, between two paper palms
    for (let i = 0; i < 11; i++) { const q = (i - 5) / 5, L = 9.4 - Math.abs(q) * 1.6, r = M(slabs([[-.12, 0], [.12, 0], [.98, L - .6], [.6, L], [-.6, L], [-.98, L - .6]], .4, .1), lantern([0xffc03a, 0xff7ab8, 0xff8a4a][i % 3], 1.5), 1, 1, 1, 0, 1, z - .02 * i); r.rotation.z = -q * 1.32; g.add(r); }
    arch(g, M, neon(b, .9), 8.2, .1, 1.4, z + .3); arch(g, M, neon(a, .9), 5.6, .09, 1.4, z + .3); g.add(M(new THREE.IcosahedronGeometry(1.35, 2), mat(0xf4ecff, { roughness: .12, metalness: 1, flatShading: true }), 1, 1, 1, 0, 6.1, z + 1.7), M(G2.cyl, rim, .05, 1.4, .05, 0, 7.6, z + 1.7));
  } else if (d.station === 2) {   // Lotus Garden: petals that open behind the DJ
    for (const [n, L, w, c1, t, k] of [[7, 8.6, 1.5, 0xb56bff, .95, -.3], [6, 6.6, 1.5, 0xff6fb5, .74, .1], [5, 4.8, 1.35, 0xffc6e0, .55, .5]]) for (let i = 0; i < n; i++) { const q = n > 1 ? (i / (n - 1) - .5) * 2 : 0, r = M(slabs([[0, 0], [w * .7, L * .3], [w, L * .6], [w * .55, L * .86], [0, L], [-w * .55, L * .86], [-w, L * .6], [-w * .7, L * .3]], .45, .14), lantern(c1, 1.7), 1, 1, 1, 0, 1, z + k); r.rotation.z = -q * t * 1.25; r.rotation.x = -.1 + k * .2; g.add(r); }
    g.add(M(BALL2, neon(0xffd23f, .6), .9, .9, .6, 0, 4.2, z + .9));
  } else {   // Subsonic Dust, Bass Canyon: one enormous loudspeaker, looking at you
    speaker(0, 5.3, z - .2, 3.7, a); g.add(M(new THREE.TorusGeometry(4.5, .3, 8, 40), rim, 1, 1, 1, 0, 5.3, z - .3), M(new THREE.TorusGeometry(2.45, .08, 6, 34), neon(b, 1), 1, 1, 1, 0, 5.3, z + .55), M(new THREE.TorusGeometry(4.86, .1, 6, 44), neon(e, .9), 1, 1, 1, 0, 5.3, z - .1));
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, r = M(slabs([[-.42, 0], [.42, 0], [0, 1.9]], .4, .08), lantern(i % 2 ? b : a, 2.2), 1, 1, 1, Math.sin(q) * 4.95, 5.3 + Math.cos(q) * 4.95, z - .2); r.rotation.z = -q; if (Math.cos(q) > -.7) g.add(r); }
  }
}
function furnish(c) {
  const { M, G, mat, neon } = X, g = new THREE.Group(); g.userData.lod = 'small';
  const dark = mat(0x26242f, { roughness: .6, envMapIntensity: .5 }), blk = mat(0x0f0f13, { roughness: .6, envMapIntensity: .5 }), cone = mat(0x34343e, { roughness: .4, metalness: .3 });
  const seat = mat(c.style ? 0x9c1f3c : 0x3b2a6e, { roughness: .8 }), top = mat(c.style ? 0xb98a3a : 0x55556a, { roughness: .3, metalness: .7 }), tr = mat(0x8a8e96, { metalness: .8, roughness: .35 });
  g.add(M(G.box, mat(c.style ? 0x4a1f28 : 0x2a2a3a, { roughness: .7, envMapIntensity: .5 }), HW * 2, .04, HD * 2, 0, .02, 0));
  // stage, booth, speaker stacks
  g.add(M(G.box, dark, 13, 1, 7.6, 0, .5, -11.1), M(G.box, neon(c.colors[0], 1.2), 13, .08, .06, 0, .96, -7.28), M(G.box, neon(c.colors[1], 1), 13, .06, .06, 0, .12, -7.28));
  g.add(M(G.box, blk, 3.6, 1.05, 1, 0, 1.52, -8), M(G.box, neon(c.colors[2], 1.1), 3.62, .07, 1.02, 0, 2.06, -8));
  for (const x of [-1.05, 1.05]) g.add(M(G.box, cone, .95, .08, .75, x, 2.13, -8), M(G.cyl, blk, .3, .04, .3, x, 2.19, -8)); g.add(M(G.box, top, .7, .1, .7, 0, 2.14, -8));
  for (const x of [-8.4, 8.4]) for (let k = 0; k < 3; k++) { const y = .85 + k * 1.65; g.add(M(G.box, blk, 1.9, 1.6, 1.5, x, y, -8.2)); const q = M(G.cyl, cone, k ? .55 : .7, .1, k ? .55 : .7, x, y, -7.42); q.rotation.x = Math.PI / 2; g.add(q); const ring = new THREE.Mesh(new THREE.TorusGeometry(k ? .6 : .74, .025, 5, 24), neon(c.colors[k % 3], .8)); ring.position.set(x, y, -7.38); g.add(ring); }
  for (let x = -HW + .6; x < HW; x += 1.2) solid(c, x, -8.1, .95);
  // the booth has presence: a rounded shell with lit rims, lamps on stalks, towers of light either side, and a wall of horns
  g.add(M(new THREE.TorusGeometry(2.5, .5, 9, 28, Math.PI).rotateX(Math.PI / 2), mat(c.style ? 0x7a1f3a : 0x3a3266, { roughness: .35 }), 1, 1, .44, 0, 1.5, -8.55), M(new THREE.TorusGeometry(2.62, .08, 6, 30, Math.PI).rotateX(Math.PI / 2), neon(c.colors[0], 1.1), 1, 1, .5, 0, 2.02, -8.5), M(new THREE.TorusGeometry(2.86, .06, 6, 30, Math.PI).rotateX(Math.PI / 2), neon(c.colors[2], .9), 1, 1, .5, 0, 1.24, -8.5));
  for (const s of [-1, 1]) { g.add(M(tube([[s * 1.9, 2, -8.3], [s * 2.1, 2.7, -8.3], [s * 1.6, 3.05, -8.1]], .05, 8, 6), tr, 1, 1, 1), M(BALL, neon(c.colors[1], 1.1), .16, .16, .16, s * 1.55, 3.05, -8.05));
    for (let k = 0; k < 7; k++) g.add(M(BALL, neon(c.colors[k % 3], .8), .34, .27, .3, s * 5.6, 1.35 + k * .58, -9.4)); g.add(M(G.cyl, blk, .5, .3, .5, s * 5.6, 1.1, -9.4));
    for (let k = 0; k < 3; k++) g.add(M(turn([[0, .1], [.4, .12], [.5, .3], [.85, .14], [1, .26], [1.06, 0]], 16).clone().rotateX(Math.PI / 2), mat(0x3c3850, { roughness: .4, side: 2 }), k ? .62 : .78, k ? .62 : .78, .8, s * 8.4, .85 + k * 1.65, -7.44), M(BALL, neon(c.colors[k % 3], .5), .17, .17, .1, s * 8.4, .85 + k * 1.65, -7.22)); }
  // big soft lamps over the bar and the sofas
  for (const [x, z] of [[-10.2, 2], [-10.2, 6.2], [-10.2, 10.4], [9.8, 3.4], [9.8, 6.4], [9.8, 9.4]]) { const col = c.colors[x < 0 ? 1 : 2]; g.add(M(G.cyl, tr, .025, 2.6, .025, x, 5.7, z));
    if (c.style) g.add(M(turn([[.1, .75], [.3, .7], [.62, .2], [.7, 0]], 14), mat(0xe2a83c, { roughness: .3, metalness: .7, side: 2 }), 1, 1, 1, x, 3.75, z), M(BALL, neon(0xffb35a, .9), .24, .3, .24, x, 3.8, z));
    else { g.add(M(DOME, neon(col, .42), .62, .55, .62, x, 3.9, z)); for (let k = 0; k < 5; k++) { const q = k / 5 * TAU; g.add(M(tube([[0, 0, 0], [.09, -.4, 0], [-.07, -.8, 0], [.05, -1.2, 0]], .045, 8, 5, .4), neon(c.colors[k % 3], .7), 1, 1, 1, x + Math.sin(q) * .4, 3.92, z + Math.cos(q) * .4)); } } }
  if (c.style) { const vel = mat(0x9c1f3c, { roughness: .85, side: 2 }); for (const s of [-1, 1]) for (const z of [-5, 3.8, 12.4]) { const p = M(pleats(3.4, 5.8, 7, .12), vel, 1, 1, 1, s * (HW - .22), 6.1, z + (z > 12 ? .5 : -2.2)); p.rotation.y = -s * Math.PI / 2; g.add(p); } g.add(M(pleats(23, 1.3, 22, .12, .6), vel, 1, 1, 1, 0, 6.95, -HD + .35)); }
  // bar along the right wall
  const bx = 9.7; g.add(M(G.box, dark, .9, 1.1, 9.6, bx, .55, 6.4), M(G.box, top, 1.15, .08, 9.8, bx, 1.14, 6.4), M(G.box, neon(c.colors[1], 1), .05, .07, 9.6, bx - .5, .95, 6.4), M(G.box, neon(c.colors[1], .7), .05, .05, 9.6, bx - .48, .1, 6.4));
  for (let k = 0; k < 3; k++) { g.add(M(G.box, top, .4, .05, 8.6, HW - .22, 1.5 + k * .6, 6.4), M(G.box, neon(c.colors[k], .7), .04, .05, 8.6, HW - .4, 1.46 + k * .6, 6.4)); for (let i = 0; i < 15; i++) if ((i * 7 + k * 5) % 6) g.add(M(G.cyl, neon([0xffd23f, 0x2ee59d, 0xff4fa8, 0x46f1ff, 0xff6b35][(i + k * 2) % 5], .28), .06, .32 + (i % 3) * .05, .06, HW - .22, 1.7 + k * .6, 2.5 + i * .56)); }
  for (let i = 0; i < 6; i++) { const z = 2.6 + i * 1.5; g.add(M(G.cyl, tr, .04, .75, .04, bx - 1.2, .38, z), M(G.cyl, seat, .24, .1, .24, bx - 1.2, .78, z)); solid(c, bx - 1.2, z, .2); }
  for (let z = 1.9; z < 11.4; z += .8) solid(c, bx, z, .55); for (const z of [1.6, 11.2]) for (const x of [10.6, 11.4]) solid(c, x, z, .5);
  // lounge along the left wall
  for (const z of [2, 6.2, 10.4]) { g.add(M(G.box, seat, 1.2, .45, 3.2, -10.9, .35, z), M(G.box, seat, .4, 1.1, 3.2, -11.65, .75, z), M(G.box, neon(c.colors[0], .6), .04, .05, 3.2, -10.28, .1, z)); for (const s of [-1.6, 1.6]) g.add(M(G.box, seat, 1.2, .7, .3, -10.9, .45, z + s)); g.add(M(G.cyl, top, .45, .06, .45, -9.4, .6, z), M(G.cyl, tr, .05, .6, .05, -9.4, .3, z), M(G.sph, neon(c.colors[1], .8), .1, .12, .1, -9.4, .73, z)); for (const s of [-1.1, 0, 1.1]) solid(c, -11.1, z + s, .8); solid(c, -9.4, z, .4); }
  // ceiling truss
  for (const x of [-6.8, 6.8]) g.add(M(G.box, tr, .22, .22, 17, x, 6.4, 1)); for (const z of [-6, 1.2, 8.5]) g.add(M(G.box, tr, 13.8, .22, .22, 0, 6.4, z));
  for (const x of [-5, 0, 5]) for (const z of [-6, 8.5]) g.add(M(G.cyl, blk, .22, .4, .22, x, 6.1, z));
  // neon lines on the walls
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -5 + i * 4.4; if (c.style) { const a = new THREE.Mesh(new THREE.TorusGeometry(1.1, .045, 5, 24, Math.PI), neon(c.colors[i % 3], .9)); a.position.set(s * (HW - .06), 4.1, z); a.rotation.y = Math.PI / 2; g.add(a); } else for (const k of [-1, 1]) { const b = M(G.box, neon(c.colors[i % 3], .9), .05, .07, 2.6, s * (HW - .06), 4.5, z + k * .95); b.rotation.x = k * .75; g.add(b); } }
  X.place({ g, obs: [] }, c.pos.x, c.pos.z, c.rot);
}

// ================= the light show =================
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HEAD = 'varying vec2 vUv;uniform float uB,uP,uF,uK,uN,uC;uniform vec3 c0,c1,c2;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}vec3 pal(float t){t=fract(t)*3.;return t<1.?mix(c0,c1,t):t<2.?mix(c1,c2,t-1.):mix(c2,c0,t-2.);}\n';
// uB = beats so far (a whole number at every kick), uP = 1 on the kick and fading to 0 (SAFE.beat: every second or fourth kick when the music is too fast), uN = beats per pulse, uF = flash after a drop, uK = build-up
// tile(uv): the LED dance floor. pic(uv): the LED wall behind the DJ. wash(s, y): lamps on the ground throwing colour up the wall, s along it.
// The room's floor uses all three: what it mirrors is worked out where it would be seen, not drawn a second time
const TILE = [
  `vec3 tile(vec2 v){vec2 g=v*10.,id=floor(g),f=abs(fract(g)-.5);float r=length(max(f-vec2(.3),0.)),edge=1.-smoothstep(.12,.16,r);
    float d=length(id-vec2(4.5));float w=fract(d*.16-uB*.25);float on=smoothstep(.45,1.,w);float sb=uB/uN+.12,sp=mix(step(.86,h(id+floor(sb)-1.)),step(.86,h(id+floor(sb))),smoothstep(0.,.24,fract(sb)));
    float core=.62+.5*(1.-smoothstep(0.,.42,length(f)));vec3 c=pal(d*.07+uB*.03)*(.10+on*.62+sp*.5*uP)*core;c+=pal(uB*.1)*uF*.8;c*=1.+uK*(uP-.3)*.4;
    return c*edge+c0*.10*(1.-edge);}`,
  `vec3 tile(vec2 v){vec2 g=v*8.,id=floor(g),f=abs(fract(g)-.5);float r=length(max(f-vec2(.3),0.)),edge=1.-smoothstep(.12,.16,r);
    float sb=uB/uN+.12,t=floor(sb),k1=mod(id.x+id.y+t,2.),ck=mix(1.-k1,k1,smoothstep(0.,.24,fract(sb)));vec3 c=mix(pal(h(id+floor(t*.5-.5))+.33*ck),pal(h(id+floor(t*.5))+.33*ck),smoothstep(0.,.24,fract(sb)))*mix(.18,.55+.25*uP,mix(.5,ck,uC));c*=.62+.55*(1.-smoothstep(0.,.45,length(f)));
    c+=c1*uF*.8;return c*edge+c1*.05*(1.-edge);}`,
];
const PIC = [
  `vec3 pic(vec2 v){vec2 p=(v-.5)*vec2(2.6,1.);float n=floor(v.x*32.);float a=abs(n-15.5)/16.;
    float s2=uB*2./uN,q=.16+.5*mix(h(vec2(n,floor(s2))),h(vec2(n,floor(s2)+1.)),smoothstep(0.,1.,fract(s2)))*(1.-a*.6)*(.45+.55*uP)+uK*.25;float bar=step(abs(p.y),q*.5)*step(.18,fract(v.x*32.))*step(.25,fract(v.y*28.));
    float r=abs(p.x)+abs(p.y)*1.4;float ring=1.-smoothstep(0.,.10,abs(fract(r*1.6-uB*.125)-.5)-.02);
    return (pal(a*.6+uB*.04)*bar*1.1+pal(r*.4-uB*.1)*ring*.55+mix(c1,c0,v.y)*.07)*(1.+uF*1.3);}`,
  `vec3 pic(vec2 v){vec2 p=(v-vec2(.5,.35))*vec2(2.6,1.);float a=atan(p.y,p.x),r=length(p);float ray=smoothstep(-.15,.15,sin(a*14.+uB*.39));
    vec3 c=mix(c2*.18,mix(c0,c1,smoothstep(.1,1.2,r))*.7,ray);float q=fract(r*3.-uB*.125);c+=c1*(1.-smoothstep(0.,.12,abs(q-.5)))*.35*(.4+uP);
    c=mix(c,c1*1.5,1.-smoothstep(.18+.04*uP,.2+.04*uP,r));return c*(.8+uK*.5+uF*1.2);}`,
];
const WASH = `vec3 wash(float s,float y){float k=s/4.4,n=floor(k+.5),d=(k-n)*4.4,w=.22+.30*y;float lamp=exp(-d*d/(w*w))*exp(-y*.30)*1.15+exp(-(d*d+y*y)*9.)*2.;
  return pal(n*.37+uB*.02)*lamp*(.72+.28*uP)*(1.-uK*.5)+mix(c1,c0,.5+.5*sin(s*.4))*(.035+.05*exp(-y*.5));}`;
const FLOOR_VS = 'varying vec3 vL,vC;void main(){vL=position;vC=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FLOOR_FS = st => HEAD.replace('varying vec2 vUv;', 'varying vec3 vL,vC;uniform vec4 uS[6];') + TILE[st] + PIC[st] + WASH + `
void main(){vec2 p=vL.xz;vec3 V=vL-vC;float far=length(V);V/=far;
  vec2 q=(p-vec2(0.,${FLOOR.z.toFixed(1)}))/${FLOOR.w.toFixed(1)}+.5;float led=step(max(abs(q.x-.5),abs(q.y-.5)),.5);
  vec2 bd=abs(fract(p/vec2(2.4,2.4)+.5)-.5)*2.4;float seam=smoothstep(.015,.05+far*.002,min(bd.x,bd.y)),chk=mod(floor(p.x/2.4+.5)+floor(p.y/2.4+.5),2.);
  vec3 c=led>.5?tile(q):mix(c1,c2,chk)*(.020+.022*chk)*seam+c1*.012;
  // light that falls on it: the lamps in the truss, the LED floor, the walls
  vec3 lit=vec3(0.);for(int i=0;i<6;i++){vec2 e=(p-uS[i].xy)/uS[i].z;float k=max(1.-dot(e,e),0.);lit+=pal(float(i)/3.+.001)*k*k*uS[i].w;}
  if(led<.5){vec2 o=max(abs(p-vec2(0.,${FLOOR.z.toFixed(1)}))-${(FLOOR.w / 2).toFixed(1)},0.);lit+=pal(uB*.03)*.30*exp(-length(o)*.9);}
  float wx=12.-abs(p.x),wz=min(15.-p.y,20.);lit+=pal(floor(p.y/4.4+.5)*.37+uB*.02)*.30*exp(-wx*.8)+c0*.18*exp(-wz*.8);
  c+=lit*(led>.5?.16:.30)*mix(.7,1.,seam);
  // the mirror
  vec2 rp=vec2(sin(p.x*3.1+p.y*1.7),cos(p.y*2.7-p.x*1.3))*.010+(vec2(h(floor(p*46.)),h(floor(p*46.)+7.))-.5)*.022;vec3 r=normalize(vec3(V.x+rp.x,-V.y,V.z+rp.y)),m=vec3(0.);
  if(r.z<0.){float t=(-14.94-p.y)/r.z;vec2 a=vec2(p.x+r.x*t,r.y*t),u=(a-vec2(0.,3.9))/vec2(12.6,4.6)+.5;if(abs(a.x)<12.&&a.y<7.){if(max(abs(u.x-.5),abs(u.y-.5))<.5)m=pic(u);else m=wash(a.x,a.y);}}
  {float s=r.x<0.?-1.:1.,t=(s*11.94-p.x)/r.x,y=r.y*t,z=p.y+r.z*t;if(y<7.&&abs(z)<15.){m+=wash(z,y);float d=abs(z-(-5.+4.4*floor((z+5.)/4.4+.5)));m+=pal(floor((z+5.)/4.4+.5)/3.)*exp(-(y-4.6)*(y-4.6)*9.)*(1.-smoothstep(1.2,1.9,d))*.9;}}
  {float t=5.3/r.y;vec2 a=p+r.xz*t;float d=length(a-vec2(0.,${FLOOR.z.toFixed(1)}));${st ? 'm+=vec3(1.1,1.,.95)*(1.-smoothstep(.7,1.1,d));' : 'for(int i=0;i<3;i++){float rw=(d-(4.4-1.4*float(i)))*3.2;m+=pal(float(i)/3.)*exp(-rw*rw)*(.5+.8*uP);}'}}
  float f=1.-max(-V.y,0.);f=.10+.62*f*f*f;c+=min(m,vec3(1.6))*f*mix(.75,1.,seam);
  gl_FragColor=vec4(c,${CONF_OLD ? '1.' : '1.-.6*seam'});}`;   // a polished floor (LOOKS.MIRROR)
const WALL_FS = PIC.map(q => HEAD + q + 'void main(){vec2 e=abs(vUv-.5)*vec2(12.6,4.6);float r=length(max(e-vec2(5.8,1.8),0.));vec3 c=pic(vUv);gl_FragColor=vec4(mix(c,c0*1.4,smoothstep(.36,.42,r)),1.);if(r>.5)discard;}');
// colour on the walls and the ceiling, added to their paint: a room lit by its own show has no black corner
const ROOM_FS = st => HEAD + WASH + `varying vec3 vL;varying float vWall;
void main(){vec3 c;if(vWall<.5){vec2 p=vL.xz*.55;float t=uB*.05;${st
    ? 'vec2 g=p*1.3+vec2(t,-t*.6),f=fract(g)-.5;float d=length(f-(vec2(h(floor(g)),h(floor(g)+9.))-.5)*.5);c=pal(h(floor(g)+3.))*exp(-d*d*60.)*.55+mix(c1,c0,.5)*.055;'
    : 'float v=0.;for(int i=0;i<3;i++){float a=float(i)*2.1;vec2 d=vec2(cos(a),sin(a));p+=.42*vec2(sin(p.y*1.7+t*3.+a),cos(p.x*1.5-t*2.4+a));v+=1.-abs(sin(dot(p,d)*1.6+t*4.));}v=pow(v/3.,5.);c=mix(c0,c1,.4)*v*.85+c1*.045;'}}
  else{if(vL.z>14.&&abs(vL.x)<${(DOOR + .15).toFixed(2)}&&vL.y<${(DOOR_H + .2).toFixed(2)})discard;c=wash(vUv.x,vL.y);}
  gl_FragColor=vec4(c*(1.+uF*.6),1.);}`;
const ROOM_VS = 'attribute float aWall;varying vec2 vUv;varying vec3 vL;varying float vWall;void main(){vUv=uv;vL=position;vWall=aWall;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const roomGeo = (() => {   // four walls and the ceiling, seen from inside; uv.x: metres along the wall
  const pos = [], uv = [], w = [], idx = [], x = HW - .03, z = HD - .03, y = H - .03, quad = (a, b, c, d, u0, u1, k) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(u0, 0, u1, 0, u1, 1, u0, 1); w.push(k, k, k, k); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad([-x, 0, z], [-x, 0, -z], [-x, y, -z], [-x, y, z], z, -z, 1); quad([x, 0, -z], [x, 0, z], [x, y, z], [x, y, -z], -z, z, 1); quad([-x, 0, -z], [x, 0, -z], [x, y, -z], [-x, y, -z], -x, x, 1); quad([x, 0, z], [-x, 0, z], [-x, y, z], [x, y, z], x, -x, 1); quad([-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z], -x, x, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aWall', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx); return g;
})();
const coneGeo = (() => { const g = new THREE.CylinderGeometry(.09, 1.35, 7.4, 20, 6, true); g.translate(0, -3.7, 0); const p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = Math.pow(Math.max(0, 1 + p.getY(i) / 7.4), 1.1); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })();
const DOTS = 120, CONF = 220;
function show(c) {
  const g = new THREE.Group(); g.position.copy(c.pos); g.rotation.y = c.rot; g.visible = false; X.scene.add(g); c.g = g;
  const cols = c.colors.map(v => new THREE.Color(v)); c.cols = cols;
  c.u = { uB: { value: 0 }, uP: { value: 0 }, uF: { value: 0 }, uK: { value: 0 }, uN: { value: 1 }, uC: { value: 1 }, c0: { value: cols[0] }, c1: { value: cols[1] }, c2: { value: cols[2] } };
  const sm = fs => new THREE.ShaderMaterial({ uniforms: c.u, vertexShader: VS, fragmentShader: fs, fog: false });
  c.u.uS = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HD * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: c.u, vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS(c.style), fog: false })); fl.position.y = .062; g.add(fl);
  const rm = new THREE.Mesh(roomGeo, new THREE.ShaderMaterial({ uniforms: c.u, vertexShader: ROOM_VS, fragmentShader: ROOM_FS(c.style), fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); rm.renderOrder = 1; g.add(rm);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 4.6), sm(WALL_FS[c.style])); wl.position.set(0, 3.9, -HD + .06); g.add(wl);
  const add = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  c.beams = [];
  for (const z of [-6, 8.5]) for (const x of [-5, 0, 5]) { const m = add(cols[c.beams.length % 3].clone(), .16); m.vertexColors = true; soft(m, 'y'); const b = new THREE.Mesh(coneGeo, m); b.position.set(x, 5.9, z); b.rotation.order = 'YXZ'; g.add(b); c.beams.push({ b, m, dir: z < 0 ? -1 : 1, ph: c.beams.length * 1.1 }); }
  if (c.style) {
    // the mirror ball and its travelling dots
    const bg = new THREE.IcosahedronGeometry(.85, 3), n = bg.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { const k = .12 + Math.pow(X.rnd(), 3) * 1.5; for (let j = 0; j < 3; j++) { col[(i + j) * 3] = k; col[(i + j) * 3 + 1] = k * .95; col[(i + j) * 3 + 2] = k * 1.05; } }
    bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    c.ball = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); c.ball.position.set(0, 5.2, FLOOR.z); g.add(c.ball);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 6), new THREE.MeshBasicMaterial({ color: 0x333333 })); rod.position.set(0, 6.5, FLOOR.z); g.add(rod);
    c.dirs = []; for (let i = 0; i < DOTS; i++) { const y = 1 - (i + .5) / DOTS * 1.85, a = i * 2.39996; c.dirs.push([Math.sqrt(1 - y * y), y, a]); }
    c.dots = points(g, DOTS, .55); for (let i = 0; i < DOTS; i++) cols[i % 5 ? 1 : 0].clone().lerp(new THREE.Color(1, 1, 1), .5).multiplyScalar(.8).toArray(c.dots.col, i * 3);
  } else {
    // three neon rings over the floor that rise and tilt with the music
    c.rings = [4.6, 3.2, 1.8].map((r, i) => { const m = new THREE.MeshBasicMaterial({ color: cols[i].clone(), fog: false }); const t = new THREE.Mesh(new THREE.TorusGeometry(r, .07, 6, 6), m); t.rotation.x = Math.PI / 2; const h = new THREE.Group(); h.add(t); h.position.set(0, 5.4 - i * .2, FLOOR.z); g.add(h); return { h, m, i }; });
  }
  if (CONF_OLD) { c.conf = points(g, CONF, .22); c.conf.pts.visible = false; c.conf.v = new Float32Array(CONF * 3); c.conf.t = 0; }
}
function points(g, n, size) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: X.glowMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pts.frustumCulled = false; g.add(pts); return { pts, pos, col, geo };
}
function confetti(c, k) {
  if (!CONF_OLD) { for (let i = 0; i < CONF * (.3 + .7 * k); i++) { const p = toWorld(c, R(-6.5, 6.5), R(4.6, 6.6), R(-5, 8)); VFX.confetti(p.x, p.y, p.z, R(-1.2, 1.2), R(-.5, 1), R(-1.2, 1.2), R(6, 9), c.cols[i % 3], .03); } return; }
  const F = c.conf; F.t = 5; F.pts.visible = true;
  for (let i = 0; i < CONF; i++) { F.pos[i * 3] = R(-6.5, 6.5); F.pos[i * 3 + 1] = i < CONF * (.3 + .7 * k) ? R(5.4, 6.8) : -5; F.pos[i * 3 + 2] = R(-5, 8); F.v[i * 3] = R(-.5, .5); F.v[i * 3 + 1] = -R(.9, 2); F.v[i * 3 + 2] = R(-.5, .5); c.cols[i % 3].clone().multiplyScalar(1.4).toArray(F.col, i * 3); }
  F.geo.attributes.color.needsUpdate = true;
}

// ================= people =================
function people(c) {
  const R = X.R, mk = (o, x, y, z, ry) => { const p = X.makeCharacter(o); p.g.position.copy(toWorld(c, x, y, z)); p.g.rotation.y = c.rot + ry; p.g.visible = false; X.scene.add(p.g); return p; };
  c.dj = mk({ neon: c.colors[0] }, 0, 1, BOOTH_Z, 0);
  c.staff = [mk({ kind: 'rogue', body: 0x1a1a22, hat: c.colors[0], cape: c.colors[1], neon: c.colors[1] }, 10.75, .45, 6.4, -Math.PI / 2), mk({ kind: 'barbarian', body: 0x15151a, hat: 0x222228, cape: 0x222228, neon: c.colors[0], mask: false }, 3.4, 0, HD + 1.7, 0)];
  for (let i = 0; i < 16; i++) { // a loose grid, so nobody stands inside somebody else
    const x = -5.1 + (i % 4) * 3.4 + R(-.8, .8), z = -2.9 + Math.floor(i / 4) * 3.1 + R(-.8, .8), ry = Math.PI + (i % 5 === 0 ? R(-2, 2) : R(-.5, .5));
    const p = mk({}, x, 0, z, ry); c.regulars.push({ p, x: p.g.position.x, z: p.g.position.z, ox: 0, oz: 0, ry: c.rot + ry, ph: R(0, TAU), sp: R(.85, 1.2), face: 0 }); c.dancers.push(p);
  }
}

// ================= every frame =================
// beats so far, from the music scheduler when it is playing this club's track, otherwise from the clock
// the club's three colours in turn, x counting them: each slides into the next in the first `ease` of its time, no hard change
const _v = new THREE.Vector3(), _sw = [0, 1, 2, 3, 4].map(() => new THREE.Color());
function swatch(cols, x, out, ease) { const n = Math.floor(x), k = Math.min(1, (x - n) / ease), at = i => cols[(i % 3 + 3) % 3]; return out.copy(at(n - 1)).lerp(at(n), k * k * (3 - 2 * k)); }
function beatNow(c) {
  const A = X.audio, bpm = X.STATIONS[c.station].bpm;
  if (A.ctx && A.beatT && A.station === c.station && A.musicLevel > .01 && Math.abs(A.ctx.currentTime - A.beatT) < 2) return Math.max(0, A.beatN + (A.ctx.currentTime - A.beatT) * bpm / 60);
  return performance.now() / 60000 * bpm;
}
export function update(dt) {
  const f = X.focusPos(), P = X.P; MIRROR.room = MIRROR.still = 0;
  for (const c of list) {
    c.on = true; const d = X.d2(c.pos, f), vis = d < 75 && !P.sky; c.g.visible = vis; if (vis) { MIRROR.room = 1; if (inside(c, f.x, f.z)) MIRROR.still = 1; }
    const decks = X.djCamp() === c; if (!decks) c.build = 0;
    c.dj.g.visible = vis && !decks; for (const s of c.staff) s.g.visible = vis; for (const r of c.regulars) r.p.g.visible = vis;
    if (c.want) { c.flash = Math.min(c.want, c.flash + dt * 3.4); if (c.flash >= c.want) c.want = 0; } else c.flash = Math.max(0, c.flash - dt * 1.1); if (!vis) continue;
    const b = beatNow(c), bps = X.STATIONS[c.station].bpm / 60, pulse = SAFE.beat(b, bps), u = c.u; u.uN.value = SAFE.bars(bps); u.uC.value = SAFE.amount(1); c.pulse = pulse; c.beat = b;
    u.uB.value = b % 4096; u.uP.value = pulse; u.uF.value = c.flash; u.uK.value = c.build;
    // lights
    const dim = 1 - c.build * .6, sweep = b * .39;
    for (const q of c.beams) { q.b.rotation.y = Math.sin(sweep * .5 + q.ph) * .9; q.b.rotation.x = q.dir * (.35 + .3 * Math.sin(sweep + q.ph)); q.b.rotation.z = Math.sin(sweep * .7 + q.ph * 2) * .4; q.m.opacity = (.13 + .13 * pulse) * dim + c.flash * .2; }
    c.beams.forEach((q, i) => { const d = _v.set(0, -1, 0).applyEuler(q.b.rotation), t = 5.84 / Math.max(.3, -d.y); u.uS.value[i].set(q.b.position.x + d.x * t, q.b.position.z + d.z * t, 1.7 + t * .12, (1.1 + .9 * pulse) * dim); });
    if (c.rings) for (const q of c.rings) { q.h.position.y = 5.3 - q.i * .25 + Math.sin(b * .39 + q.i) * .35; q.h.rotation.x = Math.sin(b * .2 + q.i * .8) * .22; q.h.rotation.z = Math.cos(b * .17 + q.i) * .22; q.h.rotation.y = b * .05 * (q.i % 2 ? 1 : -1); q.m.color.copy(swatch(c.cols, q.i + b / 4, _sw[0], .125)).multiplyScalar((.8 + 1.3 * pulse) * dim + c.flash * 2); }
    if (c.ball) {
      const a0 = b * .1; c.ball.rotation.y = a0; const D = c.dots, by = 5.2, bz = FLOOR.z;
      for (let i = 0; i < DOTS; i++) { const [s, y, a] = c.dirs[i], dx = Math.cos(a + a0) * s, dz = Math.sin(a + a0) * s; // where this ray meets a wall, the floor or the ceiling
        const t = Math.min((HW - .12) / Math.max(1e-4, Math.abs(dx)), dz > 0 ? (HD - .12 - bz) / Math.max(1e-4, dz) : (HD - .12 + bz) / Math.max(1e-4, -dz), y > 0 ? (H - .12 - by) / Math.max(1e-4, y) : (by - .12) / Math.max(1e-4, -y));
        D.pos[i * 3] = dx * t; D.pos[i * 3 + 1] = by + y * t; D.pos[i * 3 + 2] = bz + dz * t; }
      D.geo.attributes.position.needsUpdate = true; D.geo.attributes.color.needsUpdate = true; D.pts.material.opacity = .55 + .35 * pulse;
    }
    const F = c.conf; if (F && F.t > 0) { F.t -= dt; for (let i = 0; i < CONF; i++) { const k = i * 3; if (F.pos[k + 1] < .1) continue; F.pos[k] += (F.v[k] + Math.sin(F.t * 4 + i) * .7) * dt; F.pos[k + 1] = Math.max(.09, F.pos[k + 1] + F.v[k + 1] * dt); F.pos[k + 2] += F.v[k + 2] * dt; } F.geo.attributes.position.needsUpdate = true; F.pts.material.opacity = clamp(F.t, 0, 1); if (F.t <= 0) F.pts.visible = false; }
    // people
    if (!decks) X.animPerson(c.dj, 'dance', dt * .9, 0); for (const s of c.staff) X.animPerson(s, 'idle', dt, 0);
    c.regulars.forEach((r, i) => {
      const g = r.p.g, dx = r.x + r.ox - P.pos.x, dz = r.z + r.oz - P.pos.z, dd = Math.hypot(dx, dz);
      if (dd < .95 && P.pos.y < 2) { const k = (.95 - dd) / (dd || .01); r.ox += dx * k; r.oz += dz * k; } else { const k = 1 - Math.min(1, dt * .8); r.ox *= k; r.oz *= k; } // make room for Phoenix
      let ry = r.ry + Math.sin(b * Math.PI / 4 + r.ph) * .35; if (r.face > 0) { r.face -= dt; ry = Math.atan2(-dx, -dz); }
      const cr = g.rotation.y, df = ((ry - cr + Math.PI) % TAU + TAU) % TAU - Math.PI; g.rotation.y = cr + df * Math.min(1, dt * 5);
      const side = Math.sin(b * Math.PI / 2 + r.ph) * .16;
      g.position.set(r.x + r.ox + c.c * side, .07 + Math.abs(Math.sin(b * Math.PI)) * .1 * r.sp, r.z + r.oz - c.s * side);
      if ((i + X.frameNo) % 2 === 0) X.animPerson(r.p, 'dance', dt * 2 * r.sp * (1 + c.build * .5), 0);
    });
  }
}
// after the sky and the light pool are set: inside a club it is dark whatever the hour, lit by the club's own colors
const _c = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
export function late(dt) {
  const P = X.P, room = X.room(); cur = room && room.club ? room.owner : null; if (cur) c0 = cur;
  inK = clamp(inK + (cur ? dt : -dt) * 2.5, 0, 1); prevY = P.vehicle ? 0 : P.pos.y;
  const k = inK, c = c0, { hemi, sun, scene, bloom, headlight, lights } = X;
  if (k <= 0 || !c) { if (tinted) { tinted = false; headlight.color.setHex(0xffe2b8); } return; }
  tinted = true; const b = c.beat || 0, pulse = c.pulse || 0, dim = 1 - c.build * .5, col = i => swatch(c.cols, b / 2 + i, _sw[i], .25);
  hemi.intensity = lerp(hemi.intensity, 1.7 + .3 * pulse + c.flash * .5, k); hemi.color.lerp(_c.copy(col(0)).lerp(c.cols[1], .5).lerp(WHITE, .35), k * .85); hemi.groundColor.lerp(_c.copy(col(1)).lerp(WHITE, .12).multiplyScalar(.8), k);   // light comes up from the floor as much as down from the lamps
  sun.intensity *= 1 - .94 * k; scene.environmentIntensity = lerp(scene.environmentIntensity, .08, k);
  scene.fog.near = lerp(scene.fog.near, 7, k); scene.fog.far = lerp(scene.fog.far, 120, k); scene.fog.color.lerp(_c.copy(col(1)).lerp(c.cols[1], .6).multiplyScalar(.16), k);   // the club's own haze, no dust storm indoors
  bloom.strength = lerp(bloom.strength, .34, k); bloom.threshold = lerp(bloom.threshold, 1.05, k);
  headlight.color.setHex(0xffe2b8).lerp(col(2), k * .6); headlight.intensity = lerp(headlight.intensity, 9, k);
  if (k > .5) X.hideWeather();
  if (k > .3) SPOTS.forEach((s, i) => { const l = lights[i]; if (!l) return; const a = b * .2 + i * 2.1, w = i < 2; l.position.copy(toWorld(c, s[0] + (w ? Math.sin(a) * 2 : 0), s[1], s[2] + (w ? Math.cos(a) * 2 : 0))); l.distance = 17; l.color.copy(col(i)).lerp(WHITE, w ? .1 : .3); l.intensity = k * s[3] * (w ? (.55 + .6 * pulse) * dim + c.flash * 1.2 : 1); });
}
// slow clouds of stage fog that carry the colour of the lamp above them
VFX.each(() => {
  const c = cur; if (!c || !c.g.visible) return; const t = (c.beat || 0) * .06;
  for (let i = 0; i < 12; i++) { const a = i * 2.39996 + t * (i % 2 ? .5 : -.4), r = 3 + (i * 1.7) % 8, x = Math.sin(a) * r * 1.05, z = Math.cos(a) * r * 1.2 - 1; toWorld2(c, x, z); VFX.glow(_w3.x, 1.3 + (i * .9) % 3.4 + Math.sin(t * 3 + i) * .3, _w3.z, 6 + i % 4, c.cols[i % 3], .05 + .02 * (c.pulse || 0)); }
});
const _w3 = { x: 0, z: 0 }; function toWorld2(c, x, z) { _w3.x = c.pos.x + x * c.c + z * c.s; _w3.z = c.pos.z - x * c.s + z * c.c; }
let c0 = null;
const SPOTS = [[-3.8, 4.9, -.5, 95], [3.8, 4.9, 6, 95], [0, 4.4, -6.2, 60], [0, 0, 0, 0], [0, 0, 0, 0]];   // three real lamps: two over the floor, one on the booth. The rest of the light is painted (ROOM_FS, FLOOR_FS)
export const _test = { list, toWorld, toLocal };
