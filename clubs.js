// Phoenix in the Dusty City — night clubs: indoor dance floors with a DJ booth you can take over.
// Two walk-in buildings between Fable and Walk-in Camping: Club Underglow (3:45, techno) and The Velvet Mirage (8:15, disco).
// Each club is also an entry in game.js's soundCamps list (club:true), so the DJ sets in dj.js, the map, the GPS and the radio
// treat it like any other stage. What is different indoors lives here: the building, the light show (synced to the beat),
// the regulars on the floor, the muffled music outside, the dark inside by day, and the way in and out through the door.
// Local axes of a club: +Z is the front door (it faces the Man), the DJ booth stands at the back (-Z).
// game.js calls build(ctx) once, update(dt) with the sound camps, late(dt) after the lights are set, and the small helpers below.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE } from './gfx/look.js?v=3';
import { soft } from './gfx/air.js?v=2';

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
    c.room = { owner: c, club: true, name: c.name, x: pos.x, z: pos.z, c: c.c, s: c.s, R: 19, wallH: H, peak: H,
      inside: (lx, lz, m) => Math.abs(lx) < HW - m && Math.abs(lz) < HD - m, roofAt: () => H - .1 };
    shell(c); furnish(c); show(c); people(c);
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
  const wall = mat(c.wall || (c.style ? 0x6a1c2e : 0x2c2a3e), { roughness: .8 }), trim = mat(c.style ? 0xb98a3a : 0x3a3a4a, { roughness: .45, metalness: .6 });
  const side = HW - DOOR, fx = DOOR + side / 2, y = H / 2;
  g.add(M(G.box, wall, T, H, HD * 2 + T * 2, -HW - T / 2, y, 0), M(G.box, wall, T, H, HD * 2 + T * 2, HW + T / 2, y, 0), M(G.box, wall, HW * 2, H, T, 0, y, -HD - T / 2),
    M(G.box, wall, side, H, T, -fx, y, HD + T / 2), M(G.box, wall, side, H, T, fx, y, HD + T / 2), M(G.box, wall, DOOR * 2, H - DOOR_H, T, 0, DOOR_H + (H - DOOR_H) / 2, HD + T / 2),
    M(G.box, mat(0x121118, { roughness: .95 }), HW * 2 + T * 2, T, HD * 2 + T * 2, 0, H + T / 2, 0));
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
const FLOOR_FS = [
  HEAD + `void main(){vec2 g=vUv*10.,id=floor(g),f=abs(fract(g)-.5);float edge=1.-smoothstep(.44,.5,max(f.x,f.y));
    float d=length(id-vec2(4.5));float w=fract(d*.16-uB*.25);float on=smoothstep(.55,1.,w);float sb=uB/uN+.12,sp=mix(step(.86,h(id+floor(sb)-1.)),step(.86,h(id+floor(sb))),smoothstep(0.,.24,fract(sb)));
    vec3 c=pal(d*.07+uB*.03)*(.05+on*.5+sp*.45*uP);c+=pal(uB*.1)*uF*.8;c*=1.+uK*(uP-.3)*.4;
    gl_FragColor=vec4(c*edge+c0*.16*(1.-edge),1.);}`,
  HEAD + `void main(){vec2 g=vUv*8.,id=floor(g),f=abs(fract(g)-.5);float edge=1.-smoothstep(.43,.5,max(f.x,f.y));
    float sb=uB/uN+.12,t=floor(sb),k1=mod(id.x+id.y+t,2.),ck=mix(1.-k1,k1,smoothstep(0.,.24,fract(sb)));vec3 c=mix(pal(h(id+floor(t*.5-.5))+.33*ck),pal(h(id+floor(t*.5))+.33*ck),smoothstep(0.,.24,fract(sb)))*mix(.14,.5+.22*uP,mix(.5,ck,uC));c*=.75+.25*(1.-smoothstep(0.,.5,length(fract(g)-.5)));
    c+=c1*uF*.8;gl_FragColor=vec4(c*edge,1.);}`,
];
const WALL_FS = [
  HEAD + `void main(){vec2 p=(vUv-.5)*vec2(2.6,1.);float n=floor(vUv.x*32.);float a=abs(n-15.5)/16.;
    float s2=uB*2./uN,v=.16+.5*mix(h(vec2(n,floor(s2))),h(vec2(n,floor(s2)+1.)),smoothstep(0.,1.,fract(s2)))*(1.-a*.6)*(.45+.55*uP)+uK*.25;float bar=step(abs(p.y),v*.5)*step(.18,fract(vUv.x*32.))*step(.25,fract(vUv.y*28.));
    float r=abs(p.x)+abs(p.y)*1.4;float ring=1.-smoothstep(0.,.06,abs(fract(r*1.6-uB*.5)-.5)-.02);
    vec3 c=pal(a*.6+uB*.04)*bar*.9+pal(r*.4-uB*.1)*ring*.4+c0*.02;gl_FragColor=vec4(c*(1.+uF*1.3),1.);}`,
  HEAD + `void main(){vec2 p=(vUv-vec2(.5,.35))*vec2(2.6,1.);float a=atan(p.y,p.x),r=length(p);float ray=smoothstep(-.15,.15,sin(a*14.+uB*.39));
    vec3 c=mix(c2*.18,mix(c0,c1,smoothstep(.1,1.2,r))*.7,ray);float q=fract(r*3.-uB*.5);c+=c1*(1.-smoothstep(0.,.12,abs(q-.5)))*.35*(.4+uP);
    c=mix(c,c1*1.5,1.-smoothstep(.18+.04*uP,.2+.04*uP,r));gl_FragColor=vec4(c*(.8+uK*.5+uF*1.2),1.);}`,
];
const coneGeo = (() => { const g = new THREE.CylinderGeometry(.05, .95, 8, 18, 6, true); g.translate(0, -4, 0); const p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = Math.pow(1 + p.getY(i) / 8, 1.5); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })();
const DOTS = 120, CONF = 220;
function show(c) {
  const g = new THREE.Group(); g.position.copy(c.pos); g.rotation.y = c.rot; g.visible = false; X.scene.add(g); c.g = g;
  const cols = c.colors.map(v => new THREE.Color(v)); c.cols = cols;
  c.u = { uB: { value: 0 }, uP: { value: 0 }, uF: { value: 0 }, uK: { value: 0 }, uN: { value: 1 }, uC: { value: 1 }, c0: { value: cols[0] }, c1: { value: cols[1] }, c2: { value: cols[2] } };
  const sm = fs => new THREE.ShaderMaterial({ uniforms: c.u, vertexShader: VS, fragmentShader: fs, fog: false });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.w, FLOOR.d), sm(FLOOR_FS[c.style])); fl.rotation.x = -Math.PI / 2; fl.position.set(0, .07, FLOOR.z); g.add(fl);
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
  c.conf = points(g, CONF, .22); c.conf.pts.visible = false; c.conf.v = new Float32Array(CONF * 3); c.conf.t = 0;
}
function points(g, n, size) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: X.glowMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pts.frustumCulled = false; g.add(pts); return { pts, pos, col, geo };
}
function confetti(c, k) {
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
const _sw = [0, 1, 2, 3, 4].map(() => new THREE.Color());
function swatch(cols, x, out, ease) { const n = Math.floor(x), k = Math.min(1, (x - n) / ease), at = i => cols[(i % 3 + 3) % 3]; return out.copy(at(n - 1)).lerp(at(n), k * k * (3 - 2 * k)); }
function beatNow(c) {
  const A = X.audio, bpm = X.STATIONS[c.station].bpm;
  if (A.ctx && A.beatT && A.station === c.station && A.musicLevel > .01 && Math.abs(A.ctx.currentTime - A.beatT) < 2) return Math.max(0, A.beatN + (A.ctx.currentTime - A.beatT) * bpm / 60);
  return performance.now() / 60000 * bpm;
}
export function update(dt) {
  const f = X.focusPos(), P = X.P;
  for (const c of list) {
    c.on = true; const d = X.d2(c.pos, f), vis = d < 75 && !P.sky; c.g.visible = vis;
    const decks = X.djCamp() === c; if (!decks) c.build = 0;
    c.dj.g.visible = vis && !decks; for (const s of c.staff) s.g.visible = vis; for (const r of c.regulars) r.p.g.visible = vis;
    if (c.want) { c.flash = Math.min(c.want, c.flash + dt * 3.4); if (c.flash >= c.want) c.want = 0; } else c.flash = Math.max(0, c.flash - dt * 1.1); if (!vis) continue;
    const b = beatNow(c), bps = X.STATIONS[c.station].bpm / 60, pulse = SAFE.beat(b, bps), u = c.u; u.uN.value = SAFE.bars(bps); u.uC.value = SAFE.amount(1); c.pulse = pulse; c.beat = b;
    u.uB.value = b % 4096; u.uP.value = pulse; u.uF.value = c.flash; u.uK.value = c.build;
    // lights
    const dim = 1 - c.build * .6, sweep = b * .39;
    for (const q of c.beams) { q.b.rotation.y = Math.sin(sweep * .5 + q.ph) * .9; q.b.rotation.x = q.dir * (.35 + .3 * Math.sin(sweep + q.ph)); q.b.rotation.z = Math.sin(sweep * .7 + q.ph * 2) * .4; q.m.opacity = (.1 + .12 * pulse) * dim + c.flash * .2; }
    if (c.rings) for (const q of c.rings) { q.h.position.y = 5.3 - q.i * .25 + Math.sin(b * .39 + q.i) * .35; q.h.rotation.x = Math.sin(b * .2 + q.i * .8) * .22; q.h.rotation.z = Math.cos(b * .17 + q.i) * .22; q.h.rotation.y = b * .05 * (q.i % 2 ? 1 : -1); q.m.color.copy(swatch(c.cols, q.i + b / 4, _sw[0], .125)).multiplyScalar((.8 + 1.3 * pulse) * dim + c.flash * 2); }
    if (c.ball) {
      const a0 = b * .1; c.ball.rotation.y = a0; const D = c.dots, by = 5.2, bz = FLOOR.z;
      for (let i = 0; i < DOTS; i++) { const [s, y, a] = c.dirs[i], dx = Math.cos(a + a0) * s, dz = Math.sin(a + a0) * s; // where this ray meets a wall, the floor or the ceiling
        const t = Math.min((HW - .12) / Math.max(1e-4, Math.abs(dx)), dz > 0 ? (HD - .12 - bz) / Math.max(1e-4, dz) : (HD - .12 + bz) / Math.max(1e-4, -dz), y > 0 ? (H - .12 - by) / Math.max(1e-4, y) : (by - .12) / Math.max(1e-4, -y));
        D.pos[i * 3] = dx * t; D.pos[i * 3 + 1] = by + y * t; D.pos[i * 3 + 2] = bz + dz * t; }
      D.geo.attributes.position.needsUpdate = true; D.geo.attributes.color.needsUpdate = true; D.pts.material.opacity = .55 + .35 * pulse;
    }
    const F = c.conf; if (F.t > 0) { F.t -= dt; for (let i = 0; i < CONF; i++) { const k = i * 3; if (F.pos[k + 1] < .1) continue; F.pos[k] += (F.v[k] + Math.sin(F.t * 4 + i) * .7) * dt; F.pos[k + 1] = Math.max(.09, F.pos[k + 1] + F.v[k + 1] * dt); F.pos[k + 2] += F.v[k + 2] * dt; } F.geo.attributes.position.needsUpdate = true; F.pts.material.opacity = clamp(F.t, 0, 1); if (F.t <= 0) F.pts.visible = false; }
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
const _c = new THREE.Color();
export function late(dt) {
  const P = X.P, room = X.room(); cur = room && room.club ? room.owner : null; if (cur) c0 = cur;
  inK = clamp(inK + (cur ? dt : -dt) * 2.5, 0, 1); prevY = P.vehicle ? 0 : P.pos.y;
  const k = inK, c = c0, { hemi, sun, scene, bloom, headlight, lights } = X;
  if (k <= 0 || !c) { if (tinted) { tinted = false; headlight.color.setHex(0xffe2b8); } return; }
  tinted = true; const b = c.beat || 0, pulse = c.pulse || 0, dim = 1 - c.build * .5, col = i => swatch(c.cols, b / 2 + i, _sw[i], .25);
  hemi.intensity = lerp(hemi.intensity, .95 + .2 * pulse + c.flash * .5, k); hemi.color.lerp(_c.copy(col(0)).lerp(c.cols[1], .5), k * .6); hemi.groundColor.lerp(_c.copy(col(1)).multiplyScalar(.5), k);
  sun.intensity *= 1 - .94 * k; scene.environmentIntensity = lerp(scene.environmentIntensity, .08, k);
  scene.fog.near = lerp(scene.fog.near, 200, k); scene.fog.far = lerp(scene.fog.far, 1600, k);   // no dust storm indoors
  bloom.strength = lerp(bloom.strength, .42, k); bloom.threshold = lerp(bloom.threshold, 1, k);
  headlight.color.setHex(0xffe2b8).lerp(col(2), k * .6); headlight.intensity = lerp(headlight.intensity, 9, k);
  if (k > .5) X.hideWeather();
  if (k > .3) SPOTS.forEach((s, i) => { const l = lights[i]; if (!l) return; const a = b * .2 + i * 2.1, w = i < 3; l.position.copy(toWorld(c, s[0] + (w ? Math.sin(a) * 2 : 0), s[1], s[2] + (w ? Math.cos(a) * 2 : 0))); l.distance = 17; l.color.copy(i === 4 ? _c.setHex(0xffc68a) : col(i)); l.intensity = k * s[3] * (w ? (.55 + .6 * pulse) * dim + c.flash * 1.2 : 1); });
}
let c0 = null;
const SPOTS = [[-3.8, 4.6, -1.5, 60], [3.8, 4.6, 5, 60], [0, 4.6, 11, 50], [0, 4.4, -6.2, 42], [8.4, 3.4, 8, 16]];
export const _test = { list, toWorld, toLocal };
