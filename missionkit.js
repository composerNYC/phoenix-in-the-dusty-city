// Phoenix in the Dusty City — small tools shared by raid.js, sunday.js and sides.js (story missions S29–S57).
// friday.js owns the mission runner and its kit K; setKit(K) hands it over once, before any mission is built.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

export const TAU = Math.PI * 2;
export const R = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const PAINT = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0x9b6bff, 0xff6b35, 0x2ee59d];

export let K = null;
export const setKit = k => { K = k; };
export const X = () => K.X, F = () => K.F(), S = () => K.S, P = () => K.X.P, st = () => K.F().st, got = () => K.F().got;

// ---------------- building
export const box = (m, w, h, d, x = 0, y = 0, z = 0) => K.mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const ball = (m, r, x = 0, y = 0, z = 0) => K.mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, z);
export const cyl = (m, r0, r1, h, x = 0, y = 0, z = 0, seg = 14) => K.mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m, x, y, z);
export const rock = (m, r, x = 0, y = 0, z = 0) => K.mesh(new THREE.DodecahedronGeometry(r, 0), m, x, y, z);
export const glowy = (c, k = .8, o) => K.ownMat(c, Object.assign({ emissive: c, emissiveIntensity: k }, o || {}));
export const group = (pos, ...list) => { const g = new THREE.Group(); g.position.copy(pos); if (list.length) g.add(...list); K.keep(g); return g; };
export function glow(color, size, y = 0, op = .6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: X().glowMap, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.userData.ownSprite = true; s.position.y = y; s.scale.setScalar(size); return s;   // its material is freed with the mission (never the shared sprite quad)
}
export const cloud = (color, size, op = .6) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: X().glowMap, color, transparent: true, opacity: op, depthWrite: false })); s.userData.ownSprite = true; s.scale.setScalar(size); return s; };
// a glowing hoop to fly or drive through
export const hoop = (r, color, tube = .3) => K.mesh(new THREE.TorusGeometry(r, tube, 10, 40), glowy(color, 1.2), 0, 0, 0, false);
export const disc = (r, color, op = .35) => { const m = K.mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }), 0, .07, 0, false); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m; };
export const ringFlat = (r, color, w = .5) => { const m = K.mesh(new THREE.RingGeometry(r - w, r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }), 0, .12, 0, false); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m; };
export const THREE_ = THREE;

// ---------------- people
export function person(pos, face, look, o = {}) {
  const c = X().makeCharacter(Object.assign({ mask: false, cull: false, flat: true, kind: 'rogue', body: pick(PAINT), cape: pick(PAINT), hat: pick(PAINT), skin: pick([0xf0d0b8, 0xc98d5f, 0x8a5a3a, 0xe0b48a]), neon: 0xffd23f }, look || {}));
  if (o.scale) c.g.scale.setScalar(o.scale);
  c.g.position.copy(pos); if (face) c.g.rotation.y = Math.atan2(face.x - pos.x, face.z - pos.z); K.keep(c.g);
  return { c, pos: c.g.position, anim: o.anim || 'idle', spd: 0, sayT: 0 };
}
// idle (or whatever anim) when somebody is close enough to see it; also ages speech bubbles
export function act(p, dt, anim, r = 110) { if (p.bubble && (p.sayT -= dt) <= 0) K.hush(p); if (d2(p.pos, X().focusPos()) < r) X().animPerson(p.c, anim || p.anim, dt, p.spd || 0); }
export const look = (p, dt) => K.face(p, P().pos, dt, 3);
// walk after a spot without getting stuck: whoever falls far behind takes a short cut
export function follow(p, to, gap, dt, sp = 7) {
  const d = d2(p.pos, to); p.spd = 0; if (d > gap) { K.walk(p, to.x, to.z, d > 18 ? sp * 1.5 : sp, dt); K.face(p, to, dt); } act(p, dt, p.spd ? 'walk' : 'idle');
}
export const GRAYSON = { body: 0xb3a78f, cape: 0xa39880, hat: 0x8d8779, legs: 0x9a8f7a, skin: 0xe6ddd0, neon: 0xd8ccb2 };

// ---------------- flying: blasters are folded away in the air, so Phoenix's own fire does the work
export const flyThrough = (p, r) => P().flying && Math.hypot(P().pos.x - p.x, P().pos.y + 1 - p.y, P().pos.z - p.z) < r;
export const free3 = () => !P().vehicle && !P().ride && !P().sky;

// ---------------- pick-ups: things you walk, ride or fly into
export function pickups(list, dt, onGet, r = 2.6) {
  const f = X().focusPos(); S().pt = (S().pt || 0) + dt;
  for (const q of list) {
    if (q.gone) continue; if (q.spin) { q.spin.rotation.y += dt * 1.4; q.spin.position.y = q.y0 + Math.sin(S().pt * 2 + q.i) * .15; }
    if (d2(q.pos, f) < r && Math.abs(f.y - q.pos.y) < 5) { q.gone = true; q.g.visible = false; got().push(q.i); X().sfx.pick(); onGet(q, got().length); K.saveSoon(); }
  }
}
export function pickup(i, pos, color, ...parts) {
  const g = new THREE.Group(), spin = new THREE.Group(); g.position.copy(pos); spin.position.y = 1.4; spin.add(...parts); g.add(spin, glow(color, 3.2, 1.4, .5)); K.keep(g); return { i, g, spin, y0: 1.4, pos: g.position, gone: false };
}
export const left = l => l ? l.filter(q => !q.gone).length : 0;
export const nearestLeft = l => { const q = l && K.nearestOf(l, z => !z.gone); return q ? q.pos : null; };

// ---------------- weather and words
export function storm() { const s = X().state; s.dustTarget = 1; s.stormEnd = s.time + .6; s.nextStorm = s.time + 8; }
export function calmSky() { const s = X().state; if (s.dustTarget) { s.dustTarget = 0; s.nextStorm = s.time + 8; } }
let tipT = -99;
export const tip = (msg, gap = 2.5) => { const n = performance.now() / 1000; if (n - tipT > gap) { tipT = n; X().floatText(msg); } };
export const ask = (title, body, btn, cb, btn2, cb2) => X().modal(title, body, btn, cb || null, btn2, cb2);
export const later = (fn, ms = 2800) => setTimeout(fn, ms);
export function prize(karma, why, money, what, gun) { if (karma) X().addKarma(karma, why); if (money) X().earn(money, what); if (gun) K.winGun(gun); }
export const ally = id => { if (!F().allies.includes(id)) F().allies.push(id); };
export const has = id => F().allies.includes(id);
// colour comes back to a grey place: rings of paint run outward and it splashes
export function ripple(p, r = 4) { const s = X().W.sys; if (s && s.ripple) s.ripple(V(p.x, X().groundHeight(p.x, p.z), p.z), r); }
export function cheer(p, n = 8) { for (let i = 0; i < n; i++) setTimeout(() => X().burst(p.x + R(-35, 35), R(35, 80), p.z + R(-35, 35), pick(PAINT)), i * 220); }
// shove Phoenix (or the ride) away from a point
export function shove(p, k, up = 0) {
  const v = P().vehicle, f = v ? v.pos : P().pos, dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || .01;
  if (P().flying) { P().fv.x += dx / d * k; P().fv.z += dz / d * k; P().fv.y += up; } else if (v) { f.x += dx / d * 2; f.z += dz / d * 2; v.speed *= -.4; } else { P().vel.x += dx / d * k; P().vel.z += dz / d * k; }
}
export const solid = (p, r) => { const v = P().vehicle, f = v ? v.pos : P().pos, rr = r + (v ? v.r * .7 : .5), dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || .01; if (d < rr && f.y < p.y + r * 1.6 && !P().ride) { f.x = p.x + dx / d * rr; f.z = p.z + dz / d * rr; if (v) v.speed *= .9; } };
