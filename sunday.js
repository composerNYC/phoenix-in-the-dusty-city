// Phoenix in the Dusty City — "Rise": story missions S36–S43 (STORY.md), objectives 41–48 in the game.
// friday.js runs them (see missionkit.js). The Great Grey wakes, Grayson, the three anchors, the gift, the final boss and the Temple burn.
import { SAFE } from './gfx/look.js?v=8';
import { K, X, F, S, P, st, got, TAU, R, pick, clamp, d2, V, PAINT, THREE_ as THREE, box, ball, cyl, rock, glowy, group, glow, cloud, hoop, disc, ringFlat, person, act, look, follow, GRAYSON,
  flyThrough, tip, ask, later, prize, has, cheer, shove, solid, storm, calmSky } from './missionkit.js?v=8';
import { hat, bowler, buildMesa } from './saturday.js?v=11';

export const IDS = ['whiteout', 'grayson', 'anchor1', 'anchor2', 'golem', 'gift', 'greatgrey', 'ashes'];
const mapDots = fn => { S().map = fn; };
const outpost = () => { const o = X().RG.outpostSpot || X().CAMP; return V(o.x, 0, o.z); };
const cast = (id, or) => X().castPos(id) || or;
// the Temple burned down at the end of the first week; the whole city builds it again for the last part of the story
const temple = () => { if (!F().temple) { F().temple = true; X().rebuild('temple'); } };
function grayson(pos, face, anim = 'sit') { const p = person(pos, face, GRAYSON, { scale: 1.1, anim }); hat(p.c, bowler(0x8d8779)); return p; }
const GIFTS = [null, { what: 'kazoo', who: 'Juniper' }, { what: 'football', who: 'Pebble' }, { what: 'bike bell', who: 'Moonbeam' }];

// ================= S36: the whiteout rescue =================
const LOST = [{ n: 'Marigold', h: 6.95, r: 330, look: { kind: 'hooded', body: 0xffa21a, cape: 0xff6b35, hat: 0xffd23f } }, { n: 'Fitz', h: 7.75, r: 345, look: { kind: 'knight', body: 0x46f1ff, cape: 0x2a5bd7, hat: 0xd8f4ff } }, { n: 'Bo', h: 7.3, r: 445, look: { kind: 'barbarian', body: 0xb4ff39, cape: 0x2ee59d, hat: 0xffffff } }];
const CALLS = ['Hello? Anybody?', 'I can’t see my own feet!', 'Marco!', 'Is that a tent or a camel?'];
function tickLost(dt) {
  const s = S(); if (!s.lost) return; if (st() === 1 && got().length < 3) storm();
  s.lost.forEach((q, i) => {
    if (q.safe) { act(q, dt, 'dance'); return; }
    if (q.with) { follow(q, P().pos, 2.6 + i * 1.1, dt); if (d2(q.pos, X().CAMP) < 17) { q.safe = true; q.with = false; got().push(i); K.say(q, 'Home!'); X().sfx.chime(); X().floatText(`${q.name} is safe. ${got().length} of 3`); X().earn(40, 'a campmate brought home'); K.saveSoon(); } }
    else { act(q, dt, 'idle'); if ((q.callT -= dt) <= 0) { q.callT = R(5, 8); const d = d2(q.pos, P().pos); if (d < 130) { K.say(q, pick(CALLS)); X().sfx.tone(560, .3, 'sine', .1 * clamp(1.2 - d / 130, 0, 1)); X().sfx.tone(430, .4, 'sine', .08 * clamp(1.2 - d / 130, 0, 1)); } } }
  });
}

// ================= S38: anchor one. Keep the clumps away from the vacuums =================
function buildAnchor(pos) {
  const m = K.ownMat(0x77756f, { roughness: 1, flatShading: true }), g = group(pos); for (let i = 0; i < 7; i++) g.add(rock(m, R(1, 1.9), R(-1.7, 1.7), .6 + i * .55, R(-1.7, 1.7)));
  const pm = new THREE.MeshBasicMaterial({ color: 0x9a9890, transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide }), rope = K.mesh(new THREE.CylinderGeometry(2.6, 1.1, 150, 14, 1, true), pm, 0, 78, 0, false); g.add(rope); return { g, m, pm, pos: g.position };
}
function startDefence() {
  const s = S(); s.hot = true; s.k = 0; s.kf = 0; s.spawn = 1; if (s.clumps) return;   // a retry reuses the 14 clumps
  s.clumps = [];
  for (let i = 0; i < 14; i++) { const m = K.ownMat(0x6f6d68, { roughness: 1, flatShading: true }), g = group(V(0, -20, 0), rock(m, 1, 0, 1.2, 0), rock(m, .7, .7, .8, .3), rock(m, .6, -.6, .9, -.4)); g.visible = false; const c = { g, m, pos: g.position, on: false, hp: 3, to: null }; c.t = K.target(c.pos, 1.3, 2.6, h => { c.hp -= K.paintOf(h); m.color.lerp(new THREE.Color(pick(PAINT)), .5); if (c.hp <= 0) { c.on = g.visible = false; K.splash(c.pos, 4, 1.4); K.puffs(c.pos, 3, .6, 1.4); X().sfx.tone(620, .12, 'triangle', .1); } }, () => c.on); s.clumps.push(c); }
}
function tickDefence(dt) {
  const s = S(); if (!s.vac) return; for (const v of s.vac) { act(v.p, dt, 'idle'); if (s.hot) v.head.rotation.y += dt * 8; }
  if (!s.hot) return; if (d2(s.anchor.pos, P().pos) > 120) { s.hot = false; for (const c of s.clumps) c.on = c.g.visible = false; K.showBar(''); X().toast('The Earth Guardians switch off the vacuums and wait for you.'); return; }
  s.k += dt / 70; s.kf = Math.max(s.kf || 0, Math.floor(s.k * 10) / 10); K.showBar('The vacuums are pulling', s.k); K.calm();   // every full tenth is kept: a clog never undoes it
  if ((s.spawn -= dt) <= 0) { s.spawn = 2.1 - s.k * .5; const c = s.clumps.find(q => !q.on); if (c) { const v = pick(s.vac), a = R(0, TAU); c.on = c.g.visible = true; c.hp = 3; c.m.color.setHex(0x6f6d68); c.to = v; c.pos.set(v.pos.x + Math.sin(a) * 42, 0, v.pos.z + Math.cos(a) * 42); } }
  for (const c of s.clumps) { if (!c.on) continue; const dx = c.to.pos.x - c.pos.x, dz = c.to.pos.z - c.pos.z, d = Math.hypot(dx, dz), sp = 4.4 + s.k * 1.6; c.pos.x += dx / d * sp * dt; c.pos.z += dz / d * sp * dt; c.pos.y = Math.abs(Math.sin(d * .8)) * .9; c.g.rotation.x += dt * 5; if (Math.random() < dt * 3) X().emitPuff(c.pos.x, c.pos.z, 1.2, .4);
    if (d < 2) { c.on = c.g.visible = false; s.k = Math.max(s.kf || 0, s.k - .03); X().sfx.boom(); K.puffs(c.to.pos, 8, 1.5, 2); tip('A vacuum is clogged! Shoot the grey clumps before they get there.'); } }
  if (s.k >= 1) { s.hot = false; F().st = 2; K.showBar(''); for (const c of s.clumps) c.on = c.g.visible = false; s.anchor.g.visible = false; K.puffs(s.anchor.pos, 20, 4, 3); K.splash(s.anchor.pos, 14, 6); X().W.shake = Math.max(X().W.shake, .9); X().sfx.boom(); cheer(s.anchor.pos, 5); X().stuntText('Anchor one is gone!', 'The storm wobbles.'); }
}

// ================= S39: anchor two, up in the wind =================
function buildSky() {
  const s = S(), c = s.c = K.free(X().clockPos(10.9, 330), 14); s.hoops = []; for (let i = 0; i < 7; i++) { const a = i * 1.05, r = 34 - i * 2, o = hoop(6, i % 2 ? 0x46f1ff : 0xffd23f, .35); o.position.set(c.x + Math.sin(a) * r, 18 + i * 13, c.z + Math.cos(a) * r); K.keep(o); s.hoops.push({ i, o, pos: o.position, done: got().includes(i) }); o.visible = !got().includes(i); }
  for (const h of s.hoops) { const n = s.hoops[h.i + 1]; const q = n ? n.pos : V(c.x, 118, c.z); h.o.lookAt(q); }
  const m = s.cm = K.ownMat(0x77756f, { roughness: 1, flatShading: true, emissive: 0xff8a1f, emissiveIntensity: 0 }); s.core = group(V(c.x, 118, c.z), rock(m, 4.2), rock(m, 2.4, 3, 1, 1), rock(m, 2.2, -3, -1, .6), glow(0xffa21a, 18, 0, .35)); s.hits = got().filter(i => i >= 100).length; s.cm.emissiveIntensity = s.hits * .5; s.away = true;   // core hits are saved as 100, 101, 102
  s.wisps = []; for (let i = 0; i < 26; i++) { const w = cloud(0xb9b3a4, R(6, 12), .28); K.keep(w); s.wisps.push({ w, a: R(0, TAU), r: R(14, 48), y: R(6, 125), v: R(.5, 1.1) }); }
}
function tickSky(dt) {
  const s = S(); if (!s.core) return; const f = P().pos, n = s.hoops.filter(h => h.done).length; s.t = (s.t || 0) + dt;
  for (const w of s.wisps) { w.a += dt * w.v; w.w.position.set(s.c.x + Math.sin(w.a) * w.r, w.y, s.c.z + Math.cos(w.a) * w.r); }
  s.core.rotation.y += dt * .5; s.hoops.forEach((h, i) => { if (!h.done) h.o.material.emissiveIntensity = i === n ? .9 + SAFE.wave(s.t, .95) : .25; });
  const d = d2(s.c, f); if (P().flying && d < 70 && f.y > 8) { const a = Math.atan2(f.x - s.c.x, f.z - s.c.z), k = (3 + Math.sin(s.t * .9) * 3) * dt; f.x += Math.cos(a) * k; f.z -= Math.sin(a) * k; f.y += Math.sin(s.t * 1.7) * 1.6 * dt; }
  const h = s.hoops[n]; if (h && flyThrough(h.pos, 7)) { h.done = true; h.o.visible = false; got().push(h.i); X().sfx.tone(500 + h.i * 80, .3, 'sine', .14); X().floatText(`Wind ring ${n + 1} of 7`); K.saveSoon(); if (n === 6) X().toast('There is the anchor! Fly straight through it with Shift. Three times should do it.'); }
  if (!h) { const q = s.core.position; if (!s.away && Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z) > 17) s.away = true; if (s.away && flyThrough(q, 6)) { s.away = false; s.hits++; got().push(99 + s.hits); K.saveSoon(); s.cm.emissiveIntensity = s.hits * .5; X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .6); X().burst(q.x, q.y, q.z, pick(PAINT)); if (s.hits >= 3) { F().st = 2; s.core.visible = false; for (const w of s.wisps) w.w.visible = false; cheer(V(s.c.x, 60, s.c.z), 6); X().stuntText('Anchor two is gone!', 'It falls apart in a shower of sparks.'); } else X().stuntText(`${s.hits} of 3!`, 'Turn around and go again.'); } }
}

// ================= S40: BOSS, the Pale Golem =================
const CR = [[0, 5.6, 1.9, 'chest'], [-3.2, 5.2, .6, 'right arm'], [3.2, 5.2, .6, 'left arm'], [-1.3, 2, 1, 'right knee'], [1.3, 2, 1, 'left knee']], CHP = 15;
function buildGolem() {
  const sp = X().STADIUM.pos, l = Math.hypot(sp.x, sp.z), mid = K.free(V(sp.x * (l - 95) / l, 0, sp.z * (l - 95) / l), 17), g = group(mid), m = K.ownMat(0xa5a29a, { roughness: 1, flatShading: true, emissive: 0x8b8a86, emissiveIntensity: .12 }), part = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = rock(m, r, x, y, z); o.scale.set(sx, sy, sz); return o; };
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 2.9, 7, 0); a.add(part(1.1, s * .3, -.9, 0, 1, 1.5, 1), part(1.35, s * .5, -3.4, .3, 1, 1.3, 1)); g.add(a); return a; });
  g.add(part(1.3, -1.3, 1.5, 0, 1, 1.5, 1), part(1.3, 1.3, 1.5, 0, 1, 1.5, 1), part(2.6, 0, 5.2, 0, 1.15, 1.05, .8), part(1.5, 0, 8.7, .2)); const eye = glowy(0xffffff, .9); g.add(ball(eye, .26, -.5, 8.9, 1.5), ball(eye, .26, .5, 8.9, 1.5));
  const cracks = CR.map(([x, y, z], i) => { const cm = glowy(0xff6b35, .1), o = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = box(cm, .22, .9, .25, (k % 2 ? .22 : -.22), 1 - k * .65, 0); b.rotation.z = k % 2 ? .6 : -.6; o.add(b); } o.position.set(x, y, z); g.add(o); const gl = glow(0xffa21a, 4.5, 0, 0); o.add(gl); return { i, o, cm, gl, hp: CHP, done: false, w: V(0, 0, 0) }; });
  const shock = ringFlat(1, 0xd8d2c4, .12); shock.visible = false; K.keep(shock);
  const G = { g, m, arms, cracks, shock, pos: g.position, mid: mid.clone(), yaw: 0, on: false, won: false, now: -1, t: 0, r: 0, throwT: 3, eye, buddies: [] };
  for (const q of cracks) q.t = K.target(q.w, 1.5, 2.6, h => { if (!G.on || q.done) return; if (G.now !== q.i) return; q.hp -= K.paintOf(h); q.cm.emissiveIntensity = 2.4 - q.hp / CHP; if (Math.random() < .3) K.splash(G.pos, 1, 3); if (q.hp <= 0) crackDone(G, q); }, () => G.on && G.now === q.i);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .6, bm = K.ownMat(i % 2 ? 0x8a5a4a : 0x8f8c86, { roughness: .95, flatShading: true }), b = group(V(mid.x + Math.sin(a) * 15, 0, mid.z + Math.cos(a) * 15), rock(bm, .9, 0, .9, 0), rock(bm, .6, 0, 2, 0)); G.buddies.push({ b, a }); }
  return G;
}
function crackDone(G, q) {
  q.done = true; q.gl.material.opacity = 0; q.cm.color.setHex(PAINT[q.i]); q.cm.emissive.setHex(PAINT[q.i]); q.cm.emissiveIntensity = 1; G.m.color.lerp(new THREE.Color(PAINT[q.i]), .22); K.splash(G.pos, 8, 4); X().sfx.boom(); G.now = -1; G.t = 0; const n = G.cracks.filter(c => c.done).length; if (n < 5) X().floatText(`Crack ${n} of 5 painted`);
  else { G.won = true; G.on = S().hot = false; K.showBar(''); G.shock.visible = false; cheer(G.pos, 8); X().W.shake = Math.max(X().W.shake, 1); X().stuntText('Rock solid friends!', 'The Golem sits down and falls apart into laughing stones.'); }
}
function tickGolem(dt) {
  const G = S().golem, f = P().pos; if (!G) return; const d = d2(G.pos, f); G.t += dt; for (const q of G.buddies) q.b.position.y = Math.abs(Math.sin(X().state.time * 400 + q.a * 3)) * (G.on || G.won ? .6 : .1);
  if (G.won) { G.g.position.y += (-3 - G.g.position.y) * Math.min(1, dt * .7); return; }
  solid(G.pos, 3.2);
  if (!G.on) { if (d > 52) G.asked = false; else if (d < 42 && P().vehicle) tip('Hop off (E) to face the Pale Golem.', 6);
    if (d < 42 && K.canSee() && !P().vehicle && !X().state.paused && !G.asked) { G.asked = true; ask('BOSS: The Pale Golem', 'The Stone Cup has stopped. The grey has soaked into the stones, and half the stadium has stuck together into one enormous, sleepy, very heavy giant.\n\n"Those are my PLAYERS in there!" cries Pebble.\n\nOne crack at a time glows orange. Paint the glowing crack. When he stomps, jump over the ring of dust (Space)!', 'Let’s rock', () => { G.on = S().hot = true; G.t = 0; }); } return; }
  if (d > 95) { G.on = G.asked = S().hot = false; G.now = -1; G.shock.visible = false; K.showBar(''); X().toast('The Golem yawns and waits. Go back when you’re ready.'); return; }
  const left = G.cracks.filter(c => !c.done); K.calm(); K.showBar('The Pale Golem', 1 - left.reduce((a, c) => a + Math.max(0, c.hp), 0) / (CHP * 5));
  K.face({ c: { g: G.g } }, f, dt, .9); G.g.updateMatrixWorld(true); for (const c of G.cracks) { c.o.getWorldPosition(c.w); c.w.y -= 1.3; c.gl.material.opacity = G.now === c.i ? .35 + .5 * SAFE.wave(G.t, 1.2) : 0; if (!c.done && G.now !== c.i) c.cm.emissiveIntensity = .1; }
  if (G.now < 0 && G.t > 1) { G.now = pick(left).i; G.cracks[G.now].cm.emissiveIntensity = 1.5; }
  G.st = (G.st || 0) + dt; const up = G.st > 3.8 ? Math.min(1, (G.st - 3.8) / .9) : 0; G.arms.forEach((a, i) => { a.rotation.x = -up * 2.6 + (up ? 0 : Math.sin(G.t * 2 + i * 3) * .15); });
  if (G.st > 4.9) { G.st = 0; G.r = 3; G.hit = false; X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .6); K.puffs(G.pos, 10, 3, 2); }
  if (G.r > 0) { const r0 = G.r; G.r += dt * 13; G.shock.visible = true; G.shock.position.set(G.pos.x, .14, G.pos.z); G.shock.scale.setScalar(G.r); G.shock.material.opacity = clamp(1.2 - G.r / 34, 0, .9); if (!G.hit && d > r0 - .3 && d < G.r + .3 && f.y < .5 && !P().flying) { G.hit = true; K.beiged({ x: 0, z: 0 }); shove(G.pos, 13); tip('Jump over the ring!'); } if (G.r > 34) { G.r = 0; G.shock.visible = false; } }
  if ((G.throwT -= dt) <= 0 && d > 10) { G.throwT = R(2.6, 3.6); K.throwGlob(G.pos, 8, .4); }
}

// ================= S42: FINAL BOSS, the Great Grey =================
const FRIENDS = [{ kind: 'barbarian', body: 0xff9a3a, cape: 0x2ec4b6, hat: 0xffd23f }, { kind: 'mage', body: 0xff4fa8, cape: 0x46f1ff, hat: 0xffd23f }, { kind: 'rogue', body: 0xd9c690, cape: 0xb39a5e, hat: 0x8a7a4a }, { kind: 'hooded', body: 0x9effcf, cape: 0x2ee59d, hat: 0x9effcf }, { kind: 'rogue', body: 0xc3a8ff, cape: 0x9b6bff, hat: 0xc3a8ff }, { kind: 'mage', body: 0xfff2c0, cape: 0xffd36b, hat: 0xffe68c }, { kind: 'barbarian', body: 0xffd23f, cape: 0xff6b35, hat: 0xffe68c }, { kind: 'knight', body: 0xe0483a, cape: 0x3fae5a, hat: 0xffffff }];
function buildGrey() {
  const s = S(), T = X().TEMPLE, B = s.big = { pos: V(T.x, 46, T.z), puffs: [], hearts: [], t: 0, on: st() > 0, asked: st() > 0, away: true, dives: got().filter(i => i >= 10).length, slowT: 0, fin: 0, glowT: 0 };
  for (let i = 0; i < 46; i++) { const c = cloud(pick([0x5c5a56, 0x77756f, 0x3f3e3b, 0x8f8c86]), R(28, 54), .55); K.keep(c); const y = R(-1, 1); B.puffs.push({ c, y, r: Math.sqrt(1 - y * y) * R(18, 36), a: R(0, TAU), v: R(.25, .7) }); }
  B.eyes = [-1, 1].map(() => { const e = glow(0xffe0b0, 14, 0, 1); K.keep(e); return e; });
  B.core = group(B.pos, glow(0xff6b35, 16, 0, .7)); B.core.visible = false;
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .8, p = K.free(V(T.x + Math.sin(a) * (62 + i * 9), 0, T.z + Math.cos(a) * (62 + i * 9)), 3), m = K.ownMat(0x6f6d68, { roughness: 1, flatShading: true, emissive: PAINT[i * 2], emissiveIntensity: .1 }), g = group(p, rock(m, 1.5, 0, 2.2, 0), glow(PAINT[i * 2], 8, 2.2, .5)), h = { i, g, m, pos: p, hp: 16, done: got().includes(i) }; g.visible = !h.done;
    K.target(p, 1.7, 4.2, q => { if (h.done) return; h.hp -= K.paintOf(q); m.emissiveIntensity = .1 + (1 - h.hp / 16) * .9; if (h.hp <= 0) { h.done = true; g.visible = false; got().push(h.i); K.splash(p, 10, 3); X().sfx.boom(); X().burst(p.x, 25, p.z, PAINT[h.i * 2]); X().stuntText(`Heart ${got().length} of 3!`, 'The Great Grey howls.'); K.saveSoon(); if (got().length >= 3) toDive(); } }, () => B.on && st() === 1 && !h.done); B.hearts.push(h); }
  s.folk = FRIENDS.map((l, i) => { const a = i / FRIENDS.length * TAU; return person(V(T.x + Math.sin(a) * 27, 0, T.z + Math.cos(a) * 27), T, l); }); const a = .4; s.gray = grayson(V(T.x + Math.sin(a) * 31, 0, T.z + Math.cos(a) * 31), T, 'idle'); s.stand = V(T.x * .84, 0, T.z * .84);
  s.ring = group(s.stand, disc(3, 0xffd23f, .45), ringFlat(3.3, 0xffd23f, .45), glow(0xffd9a0, 5, 1.4, .4)); s.ring.visible = false;   // the golden circle of the last step
}
function toDive() { F().st = 2; calmSky(); S().big.core.visible = true; later(() => ask('Your paint is gone!', 'The Great Grey breathes in, and all the colour drops out of your blaster. Click. Click. Grey.\n\n"It eats paint," shouts Grayson through the wind. "It’s MADE of things that were colourful once! But it can’t eat fire. It never could. That’s why I wanted the Ember gone."\n\nYou look at your wings. They are burning.\n\nFly (V), and dive right through its burning heart, above the Temple. Use Shift!', 'Burn bright', null), 600); }
function tickGrey(dt) {
  const s = S(), B = s.big; if (!B) return; const f = P().pos, d = d2(B.pos, f), stg = st(); B.t += dt; const shrink = stg < 3 ? 1 - B.dives * .1 : Math.max(0, .6 - B.fin * .6), T = X().TEMPLE;
  if (s.ring) s.ring.visible = stg === 3 && !B.go;
  for (const q of B.puffs) { q.a += dt * q.v; q.c.visible = shrink > .02; q.c.position.set(B.pos.x + Math.sin(q.a) * q.r * shrink, B.pos.y + q.y * 21 * shrink, B.pos.z + Math.cos(q.a) * q.r * shrink); }
  const cam = X().camera.position, cy = Math.atan2(cam.x - B.pos.x, cam.z - B.pos.z); B.eyes.forEach((e, i) => { const a = cy + (i ? .3 : -.3); e.visible = shrink > .1 && Math.sin(B.t * .9) > -.96; e.position.set(B.pos.x + Math.sin(a) * 42 * shrink, B.pos.y + 7, B.pos.z + Math.cos(a) * 42 * shrink); });
  for (const p of s.folk) act(p, dt, stg >= 3 ? 'dance' : 'idle'); look(s.gray, dt); act(s.gray, dt, stg >= 3 ? 'dance' : 'idle');
  if (!B.on) { if (d > 90 && stg === 0) B.asked = false; else if (d < 75 && P().vehicle) tip('Hop off (E) to face the Great Grey.', 6);
    if (d < 75 && !P().vehicle && !P().ride && !P().sky && !X().state.paused && !B.asked) { B.asked = true; ask('FINAL BOSS: The Great Grey', `The sky over the Temple folds in on itself. Two pale eyes open in the dust.\n\nIt is every colour anyone ever took from this city, all mixed together until nothing was left but grey. It doesn’t talk. It just wants everything to stop.\n\nBehind you, one by one, your friends walk out of the storm. Tinker. Mr. Mute. Captain Mesa. The twins, Moonbeam, the Lamplighters.\n\nAnd Grayson, with his new ${(GIFTS[F().gift] || GIFTS[1]).what}. "It has three hearts," he says. "They’re hidden in the dust. Find them. I’ll… make some noise."`, 'Together', () => { B.on = true; F().st = 1; s.hot = true; K.saveSoon(); }); } return; }
  s.hot = stg < 4; if (d > 170) { K.showBar(''); return; } K.calm();
  // what Grayson does depends on the gift
  if (stg < 3) { B.slowT -= dt; if (B.slowT <= 0) { const g = F().gift; B.slowT = g === 2 ? 7 : 12; if (d < 110) { if (g === 2 && stg === 1) { const h = B.hearts.find(q => !q.done); if (h) { h.hp = Math.max(1, h.hp - 2); X().burst(h.pos.x, 12, h.pos.z, 0xffffff); tip('Grayson kicks his football right through the storm!', 6); } } else if (g === 3 && X().state.weapon) { X().addAmmo(X().state.weapon, 12); tip('Ding ding! Grayson rides past and throws you some paint.', 6); } else if (g === 1) { B.calmT = 6; tip('Grayson plays his kazoo. The Great Grey is confused!', 6); } } } B.calmT = (B.calmT || 0) - dt; }
  if (stg === 1) { storm(); const h = B.hearts.filter(q => !q.done); K.showBar('The Great Grey · hearts', (3 - h.length) / 3); for (const q of B.hearts) { q.g.children[0].rotation.y += dt; q.g.children[1].material.opacity = .4 + Math.sin(B.t * 4 + q.i) * .25; }
    if (B.calmT <= 0 && (B.thr = (B.thr || 3) - dt) <= 0) { B.thr = R(2.5, 4); const q = K.nearestOf(h, () => true); if (q && d2(q.pos, f) < 40) K.throwGlob(q.pos, 3, .4); } }
  else if (stg === 2) { K.showBar('The Great Grey', .34 + B.dives * .11); const c = B.core.position; c.copy(B.pos); B.core.children[0].scale.setScalar(16 + Math.sin(B.t * 7) * 3); const dd = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z); if (dd > 26) B.away = true;
    if (P().flying && dd < 45 && B.calmT <= 0) { const a = Math.atan2(f.x - c.x, f.z - c.z); f.x += Math.cos(a) * 4 * dt; f.z -= Math.sin(a) * 4 * dt; }
    if (B.away && flyThrough(c, 8)) { B.away = false; B.dives++; got().push(9 + B.dives); X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .8); cheer(c, 3); for (let i = 0; i < 30; i++) X().emitTrail(f.x + R(-3, 3), f.y + R(-3, 3), f.z + R(-3, 3), 2); K.saveSoon(); if (B.dives >= 4) { F().st = 3; B.core.visible = false; X().stuntText('It’s breaking!', 'Land in front of the Temple. Your friends are ready.'); } else X().stuntText(`Dive ${B.dives} of 4!`, pick(['Right through the middle!', 'The grey is burning off!', 'Circle round and go again!'])); } }
  else if (stg === 3) { K.showBar('The Great Grey', .78 + B.fin * .22); if (Math.random() < dt * (B.go ? 5 : 1.2)) { const p = pick(s.folk); X().burst(p.pos.x, R(22, 50), p.pos.z, pick(PAINT)); } if (B.go) { B.fin += dt / 9; const p = P().pos; for (let i = 0; i < 3; i++) X().emitTrail(p.x + R(-1.5, 1.5), p.y + R(0, 4), p.z + R(-1.5, 1.5), 2.2); if (B.fin >= 1) { F().st = 4; s.hot = false; K.showBar(''); cheer(T, 20); X().W.shake = 1; X().sfx.boom(); X().stuntText('COLOUR!', 'It rains down on the whole city.'); } } }
}

// ================= missions =================
export function missions() {
  return {
    whiteout: {
      day: 'Sunday', title: 'Find your campmates', setup() { temple(); const s = S(); s.lost = LOST.map((l, i) => { const safe = got().includes(i), p = safe ? V(X().CAMP.x + 4 + i * 1.6, 0, X().CAMP.z + 5) : K.free(X().clockPos(l.h, l.r), 1.5), q = person(p, null, l.look); return Object.assign(q, { name: l.n, safe, with: false, callT: 2 + i * 2 }); }); mapDots(() => s.lost.filter(q => q.with).map(q => [q.pos, '#b4ff39'])); },
      tick(dt) { tickLost(dt); }, end() { calmSky(); },
      text: () => { const s = S(); return st() === 0 ? 'It’s Sunday, and something is wrong with the sky. Go to Juniper at camp and press E.' : s.lost && s.lost.some(q => q.with) ? `Lead them back to camp. Walk, don’t fly, or you’ll lose them! Safe: ${got().length} of 3.` : `Your campmates are lost in the whiteout. Listen for them, walk up to them and press E. Safe: ${got().length} of 3.`; },
      target: () => { const s = S(); if (!s.lost) return null; if (st() === 0) return cast('juniper', X().CAMP); if (s.lost.some(q => q.with)) return X().CAMP; const q = K.nearestOf(s.lost, z => !z.safe && !z.with); return q && K.far(q.pos, 30); }, done: () => st() === 1 && got().length >= 3,
      prompt: () => { if (st() === 0) return K.near(cast('juniper', X().CAMP), 4) ? 'Talk to Juniper' : null; const q = S().lost && S().lost.find(z => !z.safe && !z.with && K.near(z.pos, 4)); return q ? `“Follow me, ${q.name}!”` : null; },
      act() { if (st() === 0) { ask('The Great Grey', 'There is no sunrise. There is only grey.\n\n"It started in the night," says Juniper. "All that dust the Baron had squeezed into his jar. It’s awake, Phoenix. It’s MOVING."\n\nShe counts heads. Then she counts again.\n\n"Marigold, Fitz and Bo aren’t here. They went out to look at the sunrise, and now you can’t see your own hand out there. Please. Bring them home."', 'I’ll find them', () => { F().st = 1; storm(); K.saveSoon(); }); return; } const q = S().lost.find(z => !z.safe && !z.with && K.near(z.pos, 4)); if (q) { q.with = true; K.say(q, 'Oh, thank goodness!'); X().sfx.chime(); } },
      reward() { prize(40, 'everyone is home', 250, 'three campmates rescued'); later(() => ask('Who could stop this?', 'Juniper hands out blankets and cocoa. Everybody is safe, for now.\n\n"The dust came out of the Baron’s jar," says Tinker. "So the Baron must know how to put it back. The Rangers have him at the outpost."\n\nJuniper shakes her head. "He hasn’t said a single word since last night."', 'I’ll talk to him', null)); },
    },
    grayson: {
      day: 'Sunday', title: 'Talk to the Baron', setup() { const s = S(), o = outpost(), p = K.free(V(o.x, 0, o.z), 1.5), q = K.free(V(p.x + 5, 0, p.z + 2), 1); s.gray = grayson(p, X().CENTER); s.mesa = buildMesa(q, p, false); s.tea = K.free(X().clockPos(6, 262), 1.5); const stand = s.stand = group(s.tea, box(K.ownMat(0x8a5a3a), 1.6, 1, .8, 0, .5, 0), cyl(glowy(0xffd23f, .4), .28, .22, .45, 0, 1.22, 0), glow(0xffd9a0, 2.6, 1.5, .5)); stand.visible = st() >= 1; },
      tick(dt) { const s = S(); act(s.gray, dt, st() >= 3 ? 'idle' : 'sit'); act(s.mesa, dt, 'idle'); if (st() === 1 && Math.random() < dt * 2) X().emitPuff(s.tea.x, s.tea.z, .5, .3); },
      text: () => ['The Rangers caught the Beige Baron. Go to the Ranger outpost, sit down with him and press E.', 'He won’t talk. Maybe he’s cold. Fetch a cup of tea from the tea stand at Center Camp (press E).', 'You have a hot cup of tea. Bring it to the Baron and press E.', ''][Math.min(3, st())],
      target: () => S().gray ? (st() === 1 ? S().tea : S().gray.pos) : null, done: () => st() === 3,
      prompt: () => { const s = S(); if (!s.gray) return null; return st() === 1 ? (K.near(s.tea, 4) ? 'Take a cup of tea' : null) : st() < 3 && K.near(s.gray.pos, 4) ? (st() ? 'Give him the tea' : 'Sit down with the Baron') : null; },
      act() {
        const s = S(); if (st() === 0) ask('The quiet one', 'The Beige Baron sits on a folding chair with his hat in his hands. Without his Dome he looks very small.\n\nYou ask him how to stop the dust.\n\n"Nobody would listen anyway," he says, and that’s all he says.\n\nCaptain Mesa pulls you aside. "He’s been shivering all morning. Won’t take anything from us. Center Camp has tea. Just a thought."', 'One tea, coming up', () => { F().st = 1; s.stand.visible = true; K.saveSoon(); });
        else if (st() === 1) { F().st = 2; X().sfx.pick(); X().floatText('One hot tea, with a little umbrella in it'); K.saveSoon(); }
        else ask('Grayson', 'He holds the cup for a long time.\n\n"It has an umbrella in it," he says. His voice wobbles. "My name is Grayson."\n\n"My first year here, I wore my best grey suit. I didn’t know you were supposed to… I walked around all week. Nobody talked to me. Nobody gave me anything. Everyone was so bright, and I thought: if I can’t be colourful, then nobody should be."\n\nHe looks at the sky. "I never wanted THAT."\n\n"Three anchors hold it to the ground. One at the 3:00 plaza. One up in the wind. And one… one is made of stone. Break all three, and it can fall."', 'Thank you, Grayson', () => { F().st = 3; });
      },
      reward() { prize(40, 'you listened'); later(() => X().toast('First anchor: the 3:00 plaza. The Earth Guardians are already on their way with every vacuum they have.')); },
    },
    anchor1: {
      day: 'Sunday', title: 'Break anchor one', setup() { const s = S(), c = K.free(X().clockPos(3, 185), 15); s.anchor = buildAnchor(c); s.vac = [0, 1, 2].map(i => { const a = i / 3 * TAU + .3, p = V(c.x + Math.sin(a) * 9, 0, c.z + Math.cos(a) * 9), head = new THREE.Group(), gm = glowy(0x2ee59d, .35); head.position.y = 1.5; for (let k = 0; k < 4; k++) head.add(box(K.ownMat(0x2a2825), .2, .9, .2, Math.sin(k / 4 * TAU) * .4, 0, Math.cos(k / 4 * TAU) * .4)); const g = group(p, cyl(gm, 1, .8, 1.3, 0, .65, 0), head); return { g, pos: g.position, head, p: person(V(p.x + Math.sin(a) * 2, 0, p.z + Math.cos(a) * 2), c, { kind: 'hooded', body: 0x9effcf, cape: 0x2ee59d, hat: 0x9effcf }) }; }); mapDots(() => s.hot ? s.clumps.filter(q => q.on).map(q => [q.pos, '#ff6b35']) : []); },
      tick(dt) { tickDefence(dt); }, end() { K.showBar(''); },
      text: () => S().hot ? 'Protect the three green vacuums! Shoot the rolling grey clumps before they reach one.' : 'The first anchor holds the storm down at the 3:00 plaza. Go there and press E to start the vacuums.',
      target: () => S().anchor && !S().hot ? S().anchor.pos : null, done: () => st() === 2, prompt: () => S().anchor && !S().hot && st() < 2 && d2(S().anchor.pos, P().pos) < 14 && K.near(S().anchor.pos, 14) ? 'Start the vacuums' : null,
      act() { ask('Anchor one', '"We turned the vacuums around," says the Earth Guardian proudly. "They don’t suck any more. They BLOW."\n\nThe anchor is a lump of grey rock with a rope of dust that goes all the way up into the storm.\n\n"It will take a minute or so. And it won’t like it. If any of that grey stuff rolls at us, you keep it off our hoses!"', 'Switch them on', () => { F().st = 1; startDefence(); }); },
      reward() { prize(40, 'one anchor down', 300, 'anchor one'); later(() => X().toast('One down, two to go. The second anchor is high up in the wind. You’ll need your wings.')); },
    },
    anchor2: {
      day: 'Sunday', title: 'Break anchor two', setup() { buildSky(); }, tick(dt) { tickSky(dt); },
      text: () => { const n = got().filter(i => i < 7).length; return n < 7 ? `The second anchor floats up in the storm. Press V to fly, and follow the rings up through the wind. The bright ring is next. Rings: ${n} of 7.` : `Fly up the blue light to the anchor, about 118 m up, and through it at full speed (Shift). Your fire breaks it. Hits: ${S().hits || 0} of 3.`; },
      target: () => { const s = S(); if (!s.core) return null; const h = s.hoops.find(q => !q.done); return h ? h.pos : s.core.position; }, done: () => st() === 2,
      reward() { prize(40, 'two anchors down', 350, 'anchor two'); later(() => ask('The third anchor', 'Grey pebbles rain down on the playa. From up here you can see the whole city, and the storm on top of it, hanging on by one last thread.\n\nThe thread goes down, and down, right into the Stone Stadium.\n\nThen the stadium stands up.', 'The stadium does WHAT?', null)); },
    },
    golem: {
      day: 'Sunday', title: 'BOSS: The Pale Golem', setup() { S().golem = buildGolem(); mapDots(() => S().golem.won ? [] : [[S().golem.pos, '#e8e6dc']]); }, tick(dt) { tickGolem(dt); }, end() { K.showBar(''); },
      text: () => { const g = S().golem; return !g || !g.on ? 'The third anchor is a giant made of the stadium’s own stones! Go to the blue light.' : g.now >= 0 ? `Paint the glowing crack on his ${CR[g.now][3]}. Jump (Space) over the dust ring when he stomps!` : 'Wait for the next crack to glow. Jump (Space) over the dust ring when he stomps!'; },
      target: () => S().golem && !S().golem.on && !S().golem.won ? S().golem.pos : null, done: () => !!S().golem && S().golem.won,
      reward() { prize(50, 'all three anchors down', 500, 'beat the Pale Golem', 'prism'); later(() => ask('One more thing', 'The stones roll around, laughing and looking for their own arms. Big Boulder gives you a very careful high five.\n\nThe last anchor is gone. But the Great Grey doesn’t fall. It drifts to the Temple, and curls up above it.\n\nYou think of a cup of tea with an umbrella in it, and of somebody who walked around for a whole week and never got a single gift.\n\nMaybe that’s where you start.', 'A gift for Grayson', null), 3200); },
    },
    gift: {
      day: 'Sunday', title: 'A gift for Grayson', setup() { const s = S(), p = K.free(outpost(), 1.5); s.gray = grayson(p, X().CENTER); },
      tick(dt) { act(S().gray, dt, st() >= 2 ? 'dance' : 'sit'); },
      spots: () => [null, cast('juniper', X().CAMP), X().GIVERS.cup ? X().GIVERS.cup.pos : X().STADIUM.pos, X().GIVERS.bike.pos],
      text: () => st() === 0 ? 'What would Grayson like? Ask Juniper at camp, Pebble at the stadium, or Moonbeam at 9:00. Each has an idea. Pick one!' : `You have a ${(GIFTS[F().gift] || GIFTS[1]).what} for Grayson. Bring it to him at the Ranger outpost and press E.`,
      target() { if (st() > 0) return S().gray && S().gray.pos; const l = K.M.gift.spots().slice(1).map(p => ({ pos: p })); const q = K.nearestOf(l, z => !(S().no || []).includes(l.indexOf(z) + 1)) || l[0]; return q.pos; }, done: () => st() === 2,
      prompt() { if (st() === 1) return S().gray && K.near(S().gray.pos, 4) ? 'Give Grayson his gift' : null; if (st()) return null; const i = K.M.gift.spots().findIndex((p, k) => k && K.near(p, 4)); return i > 0 ? `Ask ${GIFTS[i].who} about a gift` : null; },
      act() {
        if (st() === 1) { const g = F().gift; ask('For me?', ['', 'Grayson unwraps the kazoo. He turns it over. He blows, very softly. It goes: pffrt.\n\nHe laughs. It’s a rusty little laugh, as if he hasn’t used it for years. One sleeve of his suit turns yellow.', 'Grayson holds the football as if it might break. "I was never picked," he says. Then he kicks it, straight over the outpost.\n\nCaptain Mesa whistles. One leg of his suit turns green.', 'Grayson rings the bike bell. Ding ding! He rings it again. Ding ding!\n\n"I could have just… said hello," he says. "All this time." One sleeve of his suit turns purple.'][g] + '\n\nThen he stands up and puts on his hat. "That thing is out there because of me. I’m coming with you."', 'Good to have you', () => { F().st = 2; }); return; }
        const i = K.M.gift.spots().findIndex((p, k) => k && K.near(p, 4)); if (i < 1) return; const s = S(); s.no = (s.no || []).filter(q => q !== i).concat(i); if (s.no.length > 2) s.no = [i];
        ask(`${GIFTS[i].who}’s idea`, ['', '"Something that makes a silly noise," says Juniper at once. "You can’t be sad with a kazoo. It’s physically impossible. Tinker tested it."', '"Something to kick," says Pebble. "You give somebody a ball, they’re not alone any more. That’s just how balls work. I’d bet on it."', '"A bell for a bike!" says Moonbeam. "So people hear you coming. And then they look up. And THEN you say hello."'][i] + `\n\nTake the ${GIFTS[i].what}?`, `Take the ${GIFTS[i].what}`, () => { F().gift = i; F().st = 1; X().sfx.pick(); K.saveSoon(); }, 'Keep looking', null);
      },
      reward() { prize(50, 'his first gift'); later(() => X().toast('Everyone is gathering at the Temple. This is it. Fill up on paint and food before you go!')); },
    },
    greatgrey: {
      day: 'Sunday', title: 'FINAL BOSS: The Great Grey', setup() { temple(); buildGrey(); if (st() === 2) S().big.core.visible = true; mapDots(() => [[X().TEMPLE, '#8b8a86']]); }, tick(dt) { tickGrey(dt); }, end() { K.showBar(''); calmSky(); if (S().gray) S().gray.c.g.visible = false; },
      text: () => { const B = S().big; if (!B) return ''; if (st() === 1) { const h = K.nearestOf(B.hearts, q => !q.done); return `Find the three glowing hearts in the dust around the Temple and paint them. ${h ? `The nearest one is ${Math.round(d2(h.pos, P().pos) / 5) * 5} m away.` : ''} Painted: ${got().filter(i => i < 3).length} of 3.`; } return st() === 0 ? 'The Great Grey is waiting above the Temple. Your friends are coming too.' : st() === 2 ? `Paint won’t work now. Fly (V) and dive through the burning heart above the Temple with Shift, about 46 m up. Dives: ${B.dives} of 4.` : B.go ? 'Burn, Phoenix, burn!' : 'Land, go to the golden circle in front of the Temple and press E to become the Ember.'; },
      target: () => { const s = S(); if (!s.big) return null; if (st() === 1) { const h = K.nearestOf(s.big.hearts, q => !q.done); return h && K.far(h.pos, 35); } return st() === 3 ? (s.big.go ? null : s.stand) : st() === 2 ? null : X().TEMPLE; }, done: () => st() === 4,
      prompt: () => st() === 3 && !S().big.go && K.near(S().stand, 9) ? 'Become the Ember' : null,
      act() { ask('Become the Ember', 'They are all here. Every person you helped, every boss you painted, every Ranger who ever chased you. They raise their hands, and colour shoots into the sky: pink, blue, gold, green.\n\nIt all bends toward you.\n\nOld Cinder was right. The Ember was never a thing in a jar. It’s what happens when a phoenix stops being afraid of the fire.\n\nYou close your eyes, and spread your wings.', 'RISE', () => { S().big.go = true; X().sfx.whoosh(0); cheer(X().TEMPLE, 14); }); },
      reward() { prize(150, 'you saved the city', 2000, 'the Great Grey is gone', 'feather'); later(() => ask('Every colour there is', 'It rains colour. It lands on tents and hats and bikes and noses. People stand with their mouths open, laughing, and getting pink on their teeth.\n\nGrayson holds out his hand and catches one drop. His whole sleeve turns orange.\n\n"Oh," he says. "So that’s what it was all for."\n\nOnly one thing is left to do. Tonight, when it’s dark, the Temple burns.', 'After dark, then', null), 3500); },
    },
    ashes: {
      day: 'Sunday', title: 'The Temple burns', setup() { temple(); if (st() === 1 && !isFinite(X().burnAt('temple'))) F().st = 0; const s = S(), T = X().TEMPLE; s.wall = V(T.x * .87, 0, T.z * .87); s.gray = person(V(T.x * .86 + 3, 0, T.z * .86), T, { kind: 'rogue', body: 0xff9a3a, cape: 0x9b6bff, hat: 0x46f1ff, legs: 0x2ee59d, skin: 0xe6ddd0, neon: 0xffd23f }, { scale: 1.1 }); hat(s.gray.c, bowler(0xff4fa8)); s.mark = group(s.wall, disc(2.4, 0xffd23f, .3), glow(0xffd9a0, 4, 1.4, .4)); },
      tick(dt) { const s = S(); act(s.gray, dt, 'idle'); s.mark.visible = st() === 0 && K.dark(); },
      text: () => st() >= 1 ? 'The Temple is burning. Sit with your friends and watch.' : K.dark() ? 'Go to the Temple. There is room on the wall for one more message. Press E to write it.' : 'Come to the Temple after dark to say goodbye to the week. ' + X().skipHint(),
      target: () => st() === 0 ? S().wall : null, done: () => st() === 1 && X().state.time > X().burnAt('temple') + .42, prompt: () => st() === 0 && K.dark() && K.near(S().wall, 6) ? 'Write on the wall' : null,
      act() { const w = (t, b) => () => { F().st = 1; X().setBurn('temple', X().state.time + .2); X().sfx.chime(); X().toast(t); K.saveSoon(); void b; }; ask('One more message', 'The walls are covered in names, wishes and goodbyes. Grayson is writing something very small in the corner. He won’t say what.\n\nHe gives you the pen.\n\nWhat do you write?', '“Thank you”', w('You write “Thank you”. People step back. Somebody lights a match.'), '“See you next year”', w('You write “See you next year”. People step back. Somebody lights a match.')); },
      reward() { X().state.unlocks.rainbow = true; prize(100, 'the Temple burns'); later(() => ask('Phoenix rises', 'The Temple burns without a sound. Nobody cheers. Somebody takes your hand, and it’s Grayson. There isn’t one grey thread left in his suit.\n\nWhen the last wall falls, the ashes swirl up, warm and golden, and for a moment they look like a bird.\n\nThat’s what a phoenix is for. Everything burns. And then, every single time, somebody gets up, shakes off the dust, and says: so, what shall we build next year?\n\nTHE END. (Well. The city still has a few silly things for you to do.)', 'What silly things?', () => { X().toast('New outfit: Rainbow Phoenix! It’s in your wardrobe (Tab).'); X().saveGame(); }), 3500); },
    },
  };
}
