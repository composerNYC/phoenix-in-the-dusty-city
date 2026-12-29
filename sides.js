// Phoenix in the Dusty City — side stories S44–S57 (STORY.md), objectives 49–62 in the game, after the story ends.
// friday.js runs them (see missionkit.js). Every one is its own small game: rollers, a trail, a surf ride, a breathing game, and so on.
import { SAFE } from './gfx/look.js?v=9';
import { K, X, F, S, P, st, got, TAU, R, pick, clamp, d2, V, ang, PAINT, THREE_ as THREE, box, ball, cyl, rock, glowy, group, glow, cloud, disc, ringFlat, person, act, look, follow, GRAYSON,
  flyThrough, pickups, left, nearestLeft, tip, ask, later, prize, cheer, shove, storm, calmSky } from './missionkit.js?v=9';
import { hat, bowler, rangerHat, buildMesa } from './saturday.js?v=12';

export const IDS = ['dots', 'figures', 'greatwave', 'scream', 'cranes', 'devilking', 'rex', 'bones', 'pancakes', 'dance', 'boxes', 'parade', 'balloons', 'photo'];
const DAY = 'Side story';
const at = (h, r, free = 2) => K.free(X().clockPos(h, r), free);
const cast = (id, or) => X().castPos(id) || or;
const mapDots = fn => { S().map = fn; };
const onFoot = () => !P().vehicle && !P().flying && !P().ride && !P().sky && !P().hidden;

// ================= S44: the lost dots =================
function layDots() {
  const s = S(), cs = [at(2.6, 170, 14), at(9.3, 175, 14), at(5.2, 170, 14)]; s.balls = [];
  // one sphere and five materials for all 30 balls and their 210 dots (was 240 of each: a half-second hitch)
  const SG = new THREE.SphereGeometry(1, 14, 10), cols = [0xff1f3d, 0xffd400, 0xff4fa3, 0xffffff].map(c => glowy(c, .35)), dotM = K.ownMat(0x111111), sph = (m, r, x = 0, y = 0, z = 0, sh = true) => { const o = K.mesh(SG, m, x, y, z, sh); o.scale.setScalar(r); return o; };
  for (let i = 0; i < 30; i++) { const c = cs[i % 3], a = R(0, TAU), r = R(3, 22), rad = R(.5, .95), m = pick(cols), in1 = new THREE.Group(), gone = got().includes(i); in1.add(sph(m, rad)); for (let k = 0; k < 7; k++) { const v = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(rad * .86); in1.add(sph(dotM, rad * .26, v.x, v.y, v.z, false)); } in1.position.y = rad; const g = group(V(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r), in1); g.visible = !gone; s.balls.push({ i, g, in1, rad, pos: g.position, c, gone, vx: 0, vz: 0 }); }
}
function tickDots(dt) {
  const s = S(), f = X().focusPos(); if (!s.balls) return;
  for (const q of s.balls) {
    if (q.gone) continue; const dx = q.pos.x - f.x, dz = q.pos.z - f.z, d = Math.hypot(dx, dz) || .01; if (d > 130) continue;
    if (d < 8 && f.y < 5) { q.vx += dx / d * 15 * dt; q.vz += dz / d * 15 * dt; } const cx = q.c.x - q.pos.x, cz = q.c.z - q.pos.z, cd = Math.hypot(cx, cz); if (cd > 24) { q.vx += cx / cd * 22 * dt; q.vz += cz / cd * 22 * dt; }
    const sp = Math.hypot(q.vx, q.vz), mx = 4.6; if (sp > mx) { q.vx *= mx / sp; q.vz *= mx / sp; } q.vx *= 1 - dt * .5; q.vz *= 1 - dt * .5; q.pos.x += q.vx * dt; q.pos.z += q.vz * dt; X().collide(q.pos, q.rad, true); q.pos.y = sp > 1 ? Math.abs(Math.sin(performance.now() * .008 + q.i)) * .5 : 0; q.in1.rotation.x += q.vz * dt / q.rad; q.in1.rotation.z -= q.vx * dt / q.rad;
    if (d < 1.4 + q.rad && Math.abs(f.y - q.pos.y) < 3) { q.gone = true; q.g.visible = false; got().push(q.i); X().sfx.tone(500 + got().length * 22, .14, 'sine', .16); X().floatText(`Dot ${got().length} of 30`); if (got().length % 5 === 0) K.saveSoon(); }
  }
}

// ================= S45: the dancing figures =================
const FIG = [[4.7, 205], [5.6, 225], [6.6, 228], [7.6, 205], [8.6, 222], [9.6, 205], [10.4, 170], [11.2, 120]];
function tubeMan(m, pose, dir) { // a thick glowing chalk hare, one arm pointing at the next
  const g = new THREE.Group(), L = (x0, y0, x1, y1, z1 = 0) => { const a = V(x0, y0, 0), b = V(x1, y1, z1), o = K.mesh(new THREE.CapsuleGeometry(.16, a.distanceTo(b), 4, 8), m); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); g.add(o); return o; };
  g.add(ball(m, .42, 0, 3.6, 0)); for (const s of [-1, 1]) L(s * .16, 3.9, s * (.3 + pose * .12), 4.85 - (s > 0 ? pose * .3 : 0)); L(0, 1.6, 0, 3); L(0, 1.6, -.6 - pose * .3, .2); L(0, 1.6, .7, .3 + pose * .5); L(0, 2.7, -.9, 3.2 + pose * .4);
  const arm = new THREE.Group(); arm.position.y = 2.7; g.add(arm); const a = K.mesh(new THREE.CapsuleGeometry(.17, 1.9, 4, 8), m, 0, 0, 1.1); a.rotation.x = Math.PI / 2; const tipC = K.mesh(new THREE.ConeGeometry(.42, .8, 10), m, 0, 0, 2.5); tipC.rotation.x = Math.PI / 2; arm.add(a, tipC); arm.rotation.y = dir; return g;
}
function layFigures() {
  const s = S(), ps = FIG.map(([h, r]) => at(h, r, 2)); s.figs = ps.map((p, i) => { const n = ps[i + 1] || V(0, 0, 0), on = got().includes(i), col = PAINT[i % 7], m = glowy(col, on ? 1.8 : .9), in1 = tubeMan(m, i % 2, Math.atan2(n.x - p.x, n.z - p.z)), gl = glow(col, 7, 2.4, .5), g = group(p, in1, gl); return { i, g, in1, m, pos: p, on }; });
  s.wait = 0;
}
function tickFigures(dt) {
  const s = S(); if (!s.figs) return; const n = got().length, night = K.dark(); s.t = (s.t || 0) + dt; s.wait += dt;
  s.figs.forEach((q, i) => { q.g.visible = night && i <= n; if (!q.g.visible) return; q.in1.position.y = Math.abs(Math.sin(s.t * 4 + i)) * .35; q.in1.rotation.z = Math.sin(s.t * 4 + i) * .08; });
  const q = s.figs[n]; if (q && night && d2(q.pos, X().focusPos()) < 7 && X().focusPos().y < 12) { q.on = true; q.m.emissiveIntensity = 1.8; got().push(q.i); s.wait = 0; X().sfx.tone(440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][n] / 12), .4, 'triangle', .16); X().floatText(n < 7 ? `Hare ${n + 1} of 8. Look where it points!` : 'The last one!'); K.saveSoon(); }
}

// ================= S46: surfing the Great Wave =================
const WR = 105, CRF = 2.2, CRY = 8.8;   // ride circle, and where the top of the crest is (centre 11:04 / 512 m: the circle and the wave's width clear the deep-playa art, the Sandcastle's towers included)
function buildWave() {
  const s = S(), c = s.wc = at(11.068, 512, 6), g = group(V(0, 0, 0)), blue = K.ownMat(0x2f6fb0, { roughness: .35, emissive: 0x16307a, emissiveIntensity: .35, side: THREE.DoubleSide }), foam = K.ownMat(0xf4f7fb, { roughness: .9, emissive: 0xbfd8ff, emissiveIntensity: .35 });
  const sh = new THREE.Shape(); sh.moveTo(-7, 0); sh.bezierCurveTo(-5, 2, -3.5, 6, 0, 8); sh.bezierCurveTo(2.2, 9, 5, 8.2, 5.4, 5.8); sh.bezierCurveTo(4, 7, 1.8, 6.4, 1.4, 4.2); sh.bezierCurveTo(1.2, 2.4, 2.6, 1, 5, .3); sh.lineTo(5, 0); sh.closePath();
  const w = K.mesh(new THREE.ExtrudeGeometry(sh, { depth: 18, bevelEnabled: false, curveSegments: 14 }), blue); w.rotation.y = -Math.PI / 2; w.position.set(9, 0, 0); g.add(w);
  for (let i = 0; i < 26; i++) g.add(ball(foam, R(.35, .85), R(-9, 9), R(5.4, 8.6), R(3.6, 5.6))); for (let i = 0; i < 16; i++) g.add(ball(foam, R(.3, .6), R(-9, 9), .3, R(4.4, 5.6)));
  s.wave = { g, a: 0, u: 0, on: false, pos: g.position, last: V(0, 0, 0) }; s.drops = [];
  for (let i = 0; i < 14; i++) { const d = group(V(0, 0, 0), ball(glowy(PAINT[i % 7], .9), .6), glow(PAINT[i % 7], 4, 0, .6)); d.visible = false; s.drops.push({ g: d, a: 0, u: 0, live: false }); } s.nextDrop = .2; poseWave(s.wave); void c;
}
function poseWave(w) { const c = S().wc; w.pos.set(c.x + Math.sin(w.a) * WR, 0, c.z + Math.cos(w.a) * WR); w.g.rotation.y = w.a + Math.PI / 2; }
// step off the crest to the side and land softly on the playa (E, or after the last drop)
function hopOffWave() {
  const s = S(), w = s.wave, f = P().pos; if (!w || !w.on) return; w.on = false; const yaw = w.g.rotation.y, side = w.u < 0 ? -1 : 1;
  f.set(w.pos.x + Math.cos(yaw) * 11 * side, 0, w.pos.z - Math.sin(yaw) * 11 * side); X().collide(f, .45); f.y = X().groundHeight(f.x, f.z);
  P().vy = 0; P().onGround = true; P().fallTop = f.y; K.puffs(f, 6, 1, 1.4); X().sfx.whoosh(0);
}
function tickWave(dt) {
  const s = S(), w = s.wave; if (!w) return; const f = P().pos;
  // the storm rides with the wave: only while surfing or within 250 m of it, so the rest of the city stays clear
  if (w.on || d2(w.pos, f) < 250) { storm(); s.stormy = true; } else if (s.stormy) { s.stormy = false; calmSky(); }
  const sp = w.on ? 13 : 6; w.a += sp * dt / WR; poseWave(w); const yaw = w.g.rotation.y, sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (Math.random() < dt * 14) X().emitPuff(w.pos.x + sx * R(-9, 9) - fx * 6, w.pos.z + sz * R(-9, 9) - fz * 6, 2, .4);
  if (!w.on) { for (const d of s.drops) d.g.visible = d.live = false; return; }
  if (!onFoot() || P().dead > 0 || P().struggle || (X().jailed && X().jailed())) { w.on = false; X().toast('You fell off the wave! Catch it again.'); return; }   // burned up, grabbed or jailed: the wave lets go instead of pulling him back
  // Phoenix stands on the crest: steps to the side steer, the wave does the rest
  X().turnCam(yaw, dt * 3); const cy = X().camYaw; w.u = clamp(w.u - ((f.x - w.last.x) * Math.cos(cy) - (f.z - w.last.z) * Math.sin(cy)) * 1.15, -8, 8); f.set(w.pos.x + sx * w.u + fx * CRF, CRY + Math.sin(performance.now() * .004) * .2, w.pos.z + sz * w.u + fz * CRF); P().vy = 0; P().onGround = true; P().fallTop = f.y; P().heading = yaw; w.last.copy(f);
  if ((s.nextDrop -= dt) <= 0) { s.nextDrop = 1.25; const d = s.drops.find(q => !q.live); if (d) { d.live = true; d.a = w.a + 46 / WR; d.u = R(-7, 7); d.g.visible = true; const c = s.wc, yw = d.a + Math.PI / 2; d.g.position.set(c.x + Math.sin(d.a) * WR + Math.cos(yw) * d.u + Math.sin(yw) * CRF, CRY + 1.3, c.z + Math.cos(d.a) * WR - Math.sin(yw) * d.u + Math.cos(yw) * CRF); } }
  for (const d of s.drops) { if (!d.live) continue; const q = Math.hypot(d.g.position.x - f.x, d.g.position.z - f.z); if (q < 2.1) { d.live = d.g.visible = false; s.n = (s.n || 0) + 1; X().sfx.tone(600 + s.n * 45, .16, 'sine', .16); X().floatText(`Splash! ${s.n} of 12`); if (s.n >= 12) { F().st = 1; hopOffWave(); } } else if (d.a < w.a - .03) d.live = d.g.visible = false; }
}

// ================= S47: the Scream tent =================
function buildScream() {
  const s = S(), p = s.sp = at(8.1, 205, 7), face = Math.atan2(-p.x, -p.z), m = K.ownMat(0xff7a35, { emissive: 0xff5a2e, emissiveIntensity: .3, side: THREE.DoubleSide }), b = K.ownMat(0x2a3f7a, { side: THREE.DoubleSide }), tent = group(p); tent.rotation.y = face;
  for (let i = 0; i < 5; i++) { const t = K.mesh(new THREE.ConeGeometry(4.4 - i * .75, 1.5, 9, 1, true), i % 2 ? b : m, Math.sin(i) * .2, 1.6 + i * 1.05, 0); t.rotation.y = i * .4; tent.add(t); } tent.add(cyl(m, 3.6, 3.9, 1.8, 0, .9, 0, 9)); const sg = K.board(['AAAAAAH!', 'a performance, probably'], 3.4, 1.1, '#2a3f7a', '#ffb347'); sg.position.set(0, 2.6, 4); tent.add(sg);
  const q = V(p.x + Math.sin(face) * 6.2, 0, p.z + Math.cos(face) * 6.2); s.edda = person(q, V(0, 0, 0), { kind: 'hooded', body: 0x2a3f7a, cape: 0x1d2a52, hat: 0x2a3f7a, skin: 0xf6ead0 }); s.ring = ringFlat(1, 0x8fe0ff, .06); s.goal = ringFlat(2.5, 0xb4ff39, .55); for (const r of [s.ring, s.goal]) { r.position.set(q.x, r === s.goal ? .1 : .13, q.z); r.visible = false; K.keep(r); } s.b = 0; s.good = 0; s.cry = 3; s.shake = 0; s.tent = tent;
}
const breath = () => 1.1 + (1 - Math.cos(S().b * 1.75)) * .95;   // the ring breathes between 1.1 and 3 m
function tickScream(dt) {
  const s = S(); if (!s.edda) return; const night = K.dark(), d = d2(s.sp, P().pos); s.edda.c.g.visible = night; act(s.edda, dt, st() >= 2 ? 'dance' : 'idle'); s.shake = Math.max(0, s.shake - dt); s.tent.position.x = s.sp.x + (s.shake > 0 ? Math.sin(s.shake * 60) * .12 : 0);
  if (night && (s.cry -= dt) <= 0 && st() < 2) { s.cry = st() ? 9 : 6; s.shake = .8; if (d < 130) { X().sfx.tone(700, .7, 'sawtooth', .06 * clamp(1.2 - d / 130, 0, 1)); K.say(s.edda, 'AAAAAAH!'); } }
  s.ring.visible = s.goal.visible = night && st() === 1; if (st() === 1) { s.b += dt; s.ring.scale.setScalar(breath()); }
}

// ================= S48: a thousand cranes =================
function crane(col) { const m = K.ownMat(col, { side: THREE.DoubleSide, flatShading: true, emissive: col, emissiveIntensity: .25 }), g = new THREE.Group(), tri = (...p) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); return K.mesh(b, m); }; const l = new THREE.Group(), r = new THREE.Group(); l.add(tri(0, 0, .6, 0, 0, -.6, 2, .5, -.1)); r.add(tri(0, 0, .6, 0, 0, -.6, -2, .5, -.1)); g.add(l, r, tri(0, 0, .4, 0, -.35, 0, 0, 1, 1.5), tri(0, 0, -.4, 0, -.35, 0, 0, .9, -1.6), tri(0, 1, 1.5, 0, .8, 1.3, 0, .75, 2)); g.userData.w = [l, r]; return g; }
function layCranes() { const s = S(), c = s.cc = at(9.9, 150, 4); s.cranes = []; for (let i = 0; i < 10; i++) { const g = crane(pick([0xffffff, 0xe0352b, 0xf6c6d0, 0x8fd0ff, 0xffd23f])), gone = got().includes(i); g.add(glow(0xfff0c0, 5, 0, .35)); g.visible = !gone; K.keep(g); s.cranes.push({ i, g, pos: g.position, gone, a: i * 1.9, r: 18 + (i * 13) % 46, y: 10 + (i * 7) % 26, v: (i % 2 ? 1 : -1) * R(.1, .17) }); } }
function tickCranes(dt) {
  const s = S(); if (s.host) { look(s.host, dt); act(s.host, dt, 'idle'); } if (!s.cranes) return; s.t = (s.t || 0) + dt;
  for (const q of s.cranes) { if (q.gone) continue; q.a += q.v * dt; q.pos.set(s.cc.x + Math.sin(q.a) * q.r, q.y + Math.sin(s.t + q.i) * 2, s.cc.z + Math.cos(q.a) * q.r); q.g.rotation.y = q.a + (q.v > 0 ? Math.PI / 2 : -Math.PI / 2); const f = Math.sin(s.t * 7 + q.i) * .5; q.g.userData.w[0].rotation.z = f; q.g.userData.w[1].rotation.z = -f;
    if (flyThrough(q.pos, 4.6)) { q.gone = true; q.g.visible = false; got().push(q.i); X().sfx.tone(700 + got().length * 50, .25, 'sine', .14); X().floatText(`Crane ${got().length} of 10`); K.saveSoon(); if (got().length === 10) X().toast('You have all ten! Take them back to the origami camp.'); } }
}

// ================= S49: BOSS, the Dust Devil King =================
function twister(col, h, r) { const g = new THREE.Group(), m = K.ownMat(col, { transparent: true, opacity: .62, roughness: 1, side: THREE.DoubleSide, emissive: col, emissiveIntensity: .12 }); for (let i = 0; i < 7; i++) { const k = i / 6, t = K.mesh(new THREE.TorusGeometry(r * (.25 + k * .9), r * (.16 + k * .12), 8, 18), m, 0, h * (.06 + k * .9), 0); t.rotation.x = Math.PI / 2; g.add(t); } g.userData.m = m; return g; }
const spin = (g, dt, t) => g.children.forEach((c, i) => { if (!c.isMesh) return; c.rotation.z += dt * (5 - i * .4); c.position.x = Math.sin(t * 2.2 + i * .7) * .18 * i * .5; c.position.z = Math.cos(t * 1.9 + i * .7) * .18 * i * .5; });
function buildKing() {
  const s = S(), p = at(11.5, 420, 16), g = twister(0xa9773f, 13, 4.4), crown = new THREE.Group(), gold = glowy(0xffd23f, .7, { metalness: .6 }); crown.add(cyl(gold, 1.6, 1.8, .8, 0, 0, 0, 12)); for (let i = 0; i < 6; i++) crown.add(K.mesh(new THREE.ConeGeometry(.4, 1.3, 6), gold, Math.sin(i / 6 * TAU) * 1.6, .9, Math.cos(i / 6 * TAU) * 1.6)); crown.position.y = 14; g.add(crown); const eyes = [-.8, .8].map(x => ball(glowy(0xffffff, 1), .45, x, 10, 3.6)); g.add(...eyes); g.position.copy(p); K.keep(g);
  const D = s.king = { g, crown, pos: g.position, k: 12, on: false, won: false, t: 0, kids: [], spawn: 0 };
  for (let i = 0; i < 7; i++) { const q = twister(0x9a5f2c, 3, 1), c = { g: q, pos: q.position, on: false, hp: 4, happy: 0 }; q.visible = false; K.keep(q); c.t = K.target(q.position, 1.3, 3.2, h => { if (!c.on || c.happy > 0) return; c.hp -= K.paintOf(h); if (c.hp <= 0) { c.happy = 4; const col = pick(PAINT); q.userData.m.color.setHex(col); q.userData.m.emissive.setHex(col); K.splash(q.position, 5, 2); X().sfx.chime(); D.k--; if (D.k <= 0) { D.won = true; D.on = s.hot = false; K.showBar(''); cheer(D.pos, 6); X().stuntText('All blown out!', 'The King is now the size of a teapot.'); } } }, () => c.on && c.happy <= 0); D.kids.push(c); }
}
function tickKing(dt) {
  const s = S(), D = s.king; if (!D) return; D.t += dt; const f = P().pos, d = d2(D.pos, f); spin(D.g, dt, D.t); const size = D.won ? .12 : .35 + D.k / 12 * .65; D.g.scale.setScalar(D.g.scale.x + (size - D.g.scale.x) * Math.min(1, dt * 2));
  for (const c of D.kids) { if (!c.g.visible) continue; spin(c.g, dt * 1.6, D.t); if (c.happy > 0) { c.happy -= dt; c.pos.y += dt * 3.5; if (c.happy <= 0) { c.on = c.g.visible = false; } } }
  if (!D.on) { if (d > 58) D.asked = false; else if (!D.won && d < 48 && P().vehicle) tip('Hop off (E) to face the Dust Devil King.', 6);
    if (!D.won && d < 48 && !P().vehicle && !X().state.paused && !D.asked) { D.asked = true; ask('BOSS: The Dust Devil King', 'A whirlwind as tall as a house, wearing a crown.\n\n"I AM THE KING OF WIND," it howls. "BOW! OR AT LEAST HOLD ON TO YOUR HAT!"\n\nLittle dust devils spin in from all sides. Every one he swallows makes him bigger. Paint them before he eats them, and he shrinks!', 'Hold on to your hat', () => { D.on = s.hot = true; }); } return; }
  if (d > 120) { D.on = D.asked = s.hot = false; D.k = 12; for (const c of D.kids) c.on = c.g.visible = false; K.showBar(''); X().toast('"HA HA," says the wind. Go back when you’re ready.'); return; }
  K.showBar('The Dust Devil King', 1 - D.k / 12); K.calm(); D.pos.x += Math.sin(D.t * .3) * dt; D.pos.z += Math.cos(D.t * .23) * dt;
  if ((D.spawn -= dt) <= 0) { D.spawn = 1.9; const c = D.kids.find(q => !q.g.visible); if (c) { const a = R(0, TAU); c.on = c.g.visible = true; c.hp = 4; c.happy = 0; c.g.userData.m.color.setHex(0x9a5f2c); c.g.userData.m.emissive.setHex(0x9a5f2c); c.pos.set(D.pos.x + Math.sin(a) * 40, 0, D.pos.z + Math.cos(a) * 40); c.w = R(0, 6); } }
  for (const c of D.kids) { if (!c.on || c.happy > 0) continue; const dx = D.pos.x - c.pos.x, dz = D.pos.z - c.pos.z, q = Math.hypot(dx, dz), w = Math.sin(D.t * 1.6 + c.w) * .9; c.pos.x += (dx / q + dz / q * w) * 3.4 * dt; c.pos.z += (dz / q - dx / q * w) * 3.4 * dt; if (q < 4.5) { c.on = c.g.visible = false; D.k = Math.min(12, D.k + 1); X().sfx.boom(); tip('Gulp! He swallowed one and grew.'); } }
  if (d < 5 * size + 1 && f.y < 14) { shove(D.pos, 16, 5); if (!P().flying && !P().vehicle && P().onGround) { P().vy = 7; P().onGround = false; } tip('Whoosh! Don’t get too close.'); }
}

// ================= S50: Ranger Rex's race =================
const ROUTE = [[8, 210], [9.6, 215], [11.4, 235], [.9, 225], [2.8, 215], [4.3, 225]];   // every leg, the last one home included, keeps 11 m or more clear of the launch pads
function buildRex() {
  const s = S(); s.cps = ROUTE.map(([h, r]) => at(h, r, 3)); s.home = at(6, 130, 4); s.rex = person(s.home.clone(), V(0, 0, 0), { kind: 'rogue', body: 0xd9c690, cape: 0x39ffb0, hat: 0x8a7a4a, skin: 0xb9805a }); hat(s.rex.c, rangerHat); s.gate = group(s.cps[0].clone(), cyl(K.ownMat(0x2a2825), .2, .2, 6, -4, 3, 0, 8), cyl(K.ownMat(0x2a2825), .2, .2, 6, 4, 3, 0, 8), box(glowy(0x39ffb0, 1), 8.4, .9, .3, 0, 6, 0)); s.gate.visible = false; s.run = null;
}
function tickRex(dt) {
  const s = S(), r = s.run; if (!s.rex) return; if (!r) { look(s.rex, dt); act(s.rex, dt, 'idle'); return; } const path = s.cps.concat([s.home]), f = X().focusPos(); K.calm();
  if (r.count > 0) { const a = Math.ceil(r.count); r.count -= dt; if (Math.ceil(r.count) !== a) { X().sfx.tone(r.count > 0 ? 440 : 880, .25, 'square', .08); X().floatText(r.count > 0 ? String(Math.ceil(r.count)) : 'GO!'); } act(s.rex, dt, 'idle'); return; }
  if (r.me < path.length && d2(path[r.me], f) < 11) { r.me++; X().sfx.chime(); if (r.me < path.length) X().floatText(`${r.me} of ${path.length} · ${r.me >= r.it ? 'You’re ahead!' : 'Rex is ahead!'}`); }
  const t = path[r.it]; if (t) { const dx = t.x - s.rex.pos.x, dz = t.z - s.rex.pos.z, d = Math.hypot(dx, dz), sp = 12.5; s.rex.pos.x += dx / d * sp * dt; s.rex.pos.z += dz / d * sp * dt; s.rex.pos.y = Math.abs(Math.sin(performance.now() * .006)) * .7; s.rex.c.g.rotation.y = Math.atan2(dx, dz); s.rex.spd = 9; act(s.rex, dt, 'walk', 160); if (Math.random() < dt * 8) X().emitPuff(s.rex.pos.x, s.rex.pos.z, 1.2, .4); if (d < 4) r.it++; }
  s.gate.visible = r.me < path.length; if (s.gate.visible) { const q = path[r.me], b = path[r.me - 1] || s.home; s.gate.position.set(q.x, 0, q.z); s.gate.rotation.y = Math.atan2(q.x - b.x, q.z - b.z); }
  if (r.me >= path.length) { F().st = 1; s.run = null; s.gate.visible = false; } else if (r.it >= path.length) { s.run = null; s.gate.visible = false; s.rex.spd = 0; s.rex.pos.copy(s.home); X().toast('Rex wins this one! "Good race! Again?" Try a bike, a car or your wings.'); }
}

// ================= S51: Biscuit's buried treasure =================
const BONES = [[7.0, 300], [6.4, 215], [8.4, 200], [7.6, 140], [5.5, 150]], BNAME = ['a squeaky shoe', 'half a pancake', 'Tinker’s missing spanner', 'a very good stick', 'a golden bone'];
const heat = d => d < 4 ? 'RIGHT HERE! Press E to dig' : d < 14 ? 'boiling hot' : d < 30 ? 'hot' : d < 55 ? 'warm' : d < 95 ? 'cool' : d < 160 ? 'cold' : 'freezing';
function tickBones(dt) { const s = S(); if (!s.spots || st() < 1) return; const q = s.spots[got().length]; if (!q) return; const d = d2(q, P().pos); if ((s.sn = (s.sn || 0) - dt) <= 0) { s.sn = clamp(d / 45, .25, 2.4); if (d < 120) X().sfx.tone(d < 14 ? 900 : 620, .07, 'triangle', .09); } if (d < 9 && Math.random() < dt * 6) X().emitPuff(q.x + R(-.6, .6), q.z + R(-.6, .6), .6, .4); }

// ================= S52: pancakes =================
const EAT = [[5.4, 225], [6.7, 226], [7.7, 215], [8.6, 215]];
function buildPancakes() {   // the kitchen sits 31 m from Sir Boing, the bounce sofa, at 6:00
  const s = S(); s.kitchen = at(6.25, 236, 3); group(s.kitchen, box(K.ownMat(0xff8a4a), 3.4, 1.1, 1.2, 0, .55, 0), cyl(K.ownMat(0x2a2825), .7, .7, .12, 0, 1.18, 0), cyl(glowy(0xe8b060, .2), .5, .5, .5, 1.1, 1.36, 0)).rotation.y = .3; s.cook = person(V(s.kitchen.x, 0, s.kitchen.z + 1.8), s.kitchen, { kind: 'mage', body: 0xffffff, cape: 0xff8a4a, hat: 0xffffff });
  s.eat = EAT.map(([h, r], i) => { const p = at(h, r, 2); return Object.assign(person(p, V(0, 0, 0)), { i, fed: got().includes(i) }); }); s.stack = new THREE.Group(); const pm = K.ownMat(0xe8b060, { roughness: .7, emissive: 0xb07a30, emissiveIntensity: .15 }); for (let i = 0; i < 12; i++) s.stack.add(cyl(pm, .42, .42, .09, 0, i * .1, 0, 18)); s.stack.add(box(glowy(0xfff0a0, .4), .16, .06, .16, 0, 1.22, 0)); s.stack.visible = false; K.keep(s.stack); s.have = false; s.w = 0; s.last = P().pos.clone();
}
function dropCakes(why) { const s = S(); s.have = false; s.stack.visible = false; K.showBar(''); X().sfx.boing(); K.puffs(P().pos, 4, .6, 1); X().toast(`${why} Pancakes everywhere! Get a new stack from the kitchen.`); }
function tickPancakes(dt) {
  const s = S(), f = P().pos; if (!s.eat) return; act(s.cook, dt, 'idle'); for (const e of s.eat) { if (!e.fed) look(e, dt); act(e, dt, e.fed ? 'dance' : 'idle'); } if (!s.have) return;
  const v = Math.hypot(f.x - s.last.x, f.z - s.last.z) / Math.max(dt, .001); s.last.copy(f); if (v > 60) return; if (P().flying || P().roll) { dropCakes(P().roll ? 'You rolled!' : 'You took off!'); return; } if (P().vehicle) { if (v > 17) s.w += dt * .5; }
  // walking is 6.2 m/s and a plain bike 14: only running (11) or Shift on a bike (20) wobbles the stack; a hop under 0.3 s is forgiven
  s.air = P().onGround || P().vehicle ? 0 : (s.air || 0) + dt;
  const over = P().vehicle ? v - 15 : v - 7.5; s.w = clamp(s.w + (over > 0 ? dt * (.22 + over * .07) : -dt * .5) + (s.air > .3 ? dt * .9 : 0), 0, 1.02); s.t = (s.t || 0) + dt * (3 + s.w * 9); const n = s.stack.children.length; s.stack.position.set(f.x, f.y + (P().vehicle ? 2.6 : 2.15), f.z); s.stack.children.forEach((c, i) => { c.position.x = Math.sin(s.t + i * .25) * s.w * .05 * i; c.position.z = Math.cos(s.t * .8 + i * .25) * s.w * .04 * i; }); void n;
  K.showBar('Pancake wobble', s.w, s.w > .6); if (s.w >= 1) dropCakes('Too fast!');
}

// ================= S53: Mr. Mute's dance =================
const PADS = [[0, 0xff4fa8, 'pink', 392], [1, 0x46f1ff, 'blue', 494], [2, 0xffd23f, 'yellow', 587], [3, 0xb4ff39, 'green', 784]], LENS = [3, 4, 5, 6];
function buildDance() {
  const s = S(), c = X().soundCamps.find(q => q.name === 'Subsonic Dust') || X().soundCamps[0], f = c.rot, m = s.mid = V(c.pos.x + Math.sin(f) * 19, 0, c.pos.z + Math.cos(f) * 19); s.pads = PADS.map(([i, col]) => { const a = f + i / 4 * TAU + Math.PI / 4, o = cyl(glowy(col, .15), 1.5, 1.5, .12, m.x + Math.sin(a) * 4, .07, m.z + Math.cos(a) * 4, 28); K.keep(o); return { o, pos: o.position, lit: 0 }; });
  s.mute = person(V(m.x + Math.sin(f) * -7, 0, m.z + Math.cos(f) * -7), m, { kind: 'mage', body: 0xff4fa8, cape: 0x46f1ff, hat: 0xffd23f, skin: 0xffffff }, { scale: 1.3 }); s.mode = 'off'; s.seq = []; s.k = 0; s.t = 0; s.on = -1;
}
function newSeq() { const s = S(), n = LENS[got().length] || 6; s.seq = []; while (s.seq.length < n) { const q = Math.floor(Math.random() * 4); if (q !== s.seq[s.seq.length - 1]) s.seq.push(q); } s.mode = 'show'; s.k = 0; s.t = -.8; }
function flashPad(i, d = .45) { const q = S().pads[i]; q.lit = d; X().sfx.tone(PADS[i][3], .3, 'triangle', .18); }
function tickDance(dt) {
  const s = S(), f = P().pos; if (!s.pads) return; act(s.mute, dt, s.mode === 'off' ? 'idle' : 'dance'); for (const q of s.pads) { q.lit = Math.max(0, q.lit - dt); q.o.material.emissiveIntensity += ((q.lit > 0 ? SAFE.amount(1.45) + .15 : .15) - q.o.material.emissiveIntensity) * (1 - Math.exp(-dt * 14)); q.o.position.y = q.lit > 0 ? .14 : .07; }
  if (s.mode === 'off') return; if (d2(s.mid, f) > 40) { s.mode = 'off'; X().toast('Mr. Mute stops and waits for you.'); return; } const now = f.y < 1 && onFoot() ? s.pads.findIndex(q => d2(q.pos, f) < 1.5) : -1; s.t += dt;
  if (s.mode === 'show') { const k = Math.floor(s.t / .75); if (s.t >= 0 && k >= s.k && s.k < s.seq.length) { flashPad(s.seq[s.k]); s.k++; } if (s.k >= s.seq.length && s.t > s.seq.length * .75 + .3) { s.mode = 'play'; s.k = 0; s.on = now; X().floatText('Your turn!'); } }
  else if (s.mode === 'play') { if (now !== s.on) { s.on = now; if (now >= 0) { if (now === s.seq[s.k]) { flashPad(now); s.k++; if (s.k >= s.seq.length) { got().push(got().length); K.saveSoon(); X().sfx.chime(); cheer(s.mid, 3); if (got().length >= 4) { s.mode = 'off'; F().st = 1; } else { X().stuntText('Perfect!', `${got().length} of 4. The next one is longer.`); newSeq(); s.t = -2; } } } else { X().sfx.tone(130, .4, 'sawtooth', .09); X().floatText('Oops! Watch again.'); s.mode = 'show'; s.k = 0; s.t = -1.4; } } } }
}

// ================= S54: the box game =================
function buildBoxes() {
  const s = S(), c = s.bc = at(5.4, 180, 16), order = [...Array(14).keys()].sort(() => Math.random() - .5), need = 5 - got().length;
  if (s.boxes) { for (const b of s.boxes) { b.full = order.indexOf(b.i) < need; b.open = false; b.w = 0; b.t = R(1, 5); b.g.visible = true; b.in1.rotation.set(0, 0, 0); } s.oops = 0; return; }   // everybody hides again: same boxes, new hiding spots
  const cm = K.ownMat(0xc49a6a, { roughness: 1 }), tape = K.ownMat(0xe8d8b0); s.boxes = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU * 2.4, r = 4 + i * .95, in1 = new THREE.Group(); in1.add(box(cm, 1.5, 1.6, 1.5, 0, .8, 0), box(tape, 1.54, .12, .4, 0, 1.2, 0)); const g = group(V(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r), in1); s.boxes.push({ i, g, in1, pos: g.position, full: order.indexOf(i) < need, open: false, t: R(1, 5), w: 0 }); } s.oops = 0;
}
const WHO = [{ n: 'Dame Dustmop', l: 'You found me, dear! I was dusting in here.', o: { kind: 'mage', body: 0xff4fa8, cape: 0xffd23f, hat: 0xb4ff39 } }, { n: 'Miss Denied', l: 'Hiding: DENIED.', o: { kind: 'rogue', body: 0xe0483a, cape: 0xffd23f, hat: 0xff6b35 } }, { n: 'Mr. Approved', l: 'Good seeking. Approved!', o: { kind: 'rogue', body: 0x3fae5a, cape: 0x46f1ff, hat: 0xb4ff39 } }, { n: 'Captain Drab', l: 'This is your captain giggling.', o: { kind: 'knight', body: 0x46f1ff, cape: 0xff4fa8, hat: 0xffd23f } }, { n: 'Mr. Mute', l: '…!!!', o: { kind: 'mage', body: 0x9b6bff, cape: 0x46f1ff, hat: 0xffd23f, skin: 0xffffff } }];
function tickBoxes(dt) {
  const s = S(); if (!s.boxes) return; for (const p of s.found || []) act(p, dt, 'dance'); if (!st()) return;
  for (const q of s.boxes) { if (q.open) { q.in1.rotation.x += (-1.9 - q.in1.rotation.x) * Math.min(1, dt * 6); continue; } if (!q.full) continue; q.w = Math.max(0, q.w - dt); q.in1.rotation.z = q.w > 0 ? Math.sin(q.w * 34) * .09 : 0; if ((q.t -= dt) <= 0) { q.t = R(3, 6.5); q.w = .55; if (d2(q.pos, P().pos) < 30) X().sfx.tone(R(900, 1300), .07, 'sine', .08); } }
}

// ================= S55: the parade =================
const PAR = [[5.0, 205], [5.35, 212], [5.7, 208], [6.05, 214], [6.4, 208], [6.75, 213], [7.1, 206]];
function buildParade() {
  const s = S(); s.gates = PAR.map(([h, r], i) => { const p = at(h, r, 5), n = X().clockPos(h + .2, r), m = glowy(PAINT[i], .8), g = group(p); for (let k = 0; k < 11; k++) { const a = k / 10 * Math.PI; g.add(ball(m, .62, Math.cos(a) * 5.4, .4 + Math.sin(a) * 6.4, 0)); } g.rotation.y = Math.atan2(n.x - p.x, n.z - p.z); const done = got().includes(i); if (done) g.visible = false; return { i, g, pos: p, done }; }); s.train = []; s.path = []; for (let i = 0; i < got().length * 2; i++) addDancer();
}
function addDancer() { const s = S(), f = X().focusPos(), p = person(V(f.x + R(-5, 5), 0, f.z + R(-5, 5)), null, { kind: pick(['mage', 'rogue', 'barbarian', 'hooded', 'knight']) }, { anim: 'dance' }); s.train.push(p); }
function tickParade(dt) {
  const s = S(); if (!s.gates) return; const v = P().vehicle, f = X().focusPos(), art = v && v.kind === 'art'; if (!s.path.length || d2(s.path[0], f) > 1.1) { s.path.unshift({ x: f.x, y: 0, z: f.z }); if (s.path.length > 70) s.path.pop(); }
  s.train.forEach((p, i) => { const q = s.path[Math.min(s.path.length - 1, 7 + i * 2)] || f, d = d2(p.pos, q); p.spd = 0; if (d > 60) p.pos.set(q.x, 0, q.z); else if (d > .8) { K.walk(p, q.x, q.z, d > 8 ? 9 : 4.5, dt); K.face(p, q, dt); } act(p, dt, p.spd ? 'walk' : 'dance'); });
  const g = s.gates.find(q => !q.done); if (g && art && d2(g.pos, v.pos) < 8) { g.done = true; g.g.visible = false; got().push(g.i); for (let i = 0; i < 7; i++) X().burst(g.pos.x + R(-8, 8), R(14, 28), g.pos.z + R(-8, 8), PAINT[i]); X().sfx.chime(); addDancer(); addDancer(); X().floatText(`Balloon arch ${got().length} of 7 · ${s.train.length} dancers`); K.saveSoon(); }
}

// ================= S56: the balloon rodeo =================
function buildBalloons() {
  const s = S(), c = s.bc = at(3.9, 165, 18); s.bs = []; for (let i = 0; i < 12; i++) { const m = glowy(PAINT[i % 7], .35, { roughness: .25 }), b = ball(m, .95, 0, 1.3, 0); b.scale.y = 1.2; const g = group(V(c.x, -30, c.z), b, cyl(K.ownMat(0xffffff), .015, .015, 1.6, 0, -.5, 0, 5)); g.visible = false; const q = { g, m, pos: g.position, on: false, v: 1 }; q.t = K.target(g.position, 1.1, 2.9, () => { if (!q.on || !s.run) return; q.on = g.visible = false; s.n++; K.puffs(q.pos, 1, .3, .8); X().burst(q.pos.x, q.pos.y + 2, q.pos.z, m.color.getHex()); X().sfx.tone(900 + s.n * 12, .08, 'square', .08); }, () => q.on && !!s.run); s.bs.push(q); }
  s.host = person(c, V(0, 0, 0), { kind: 'barbarian', body: 0xff4fa8, cape: 0xffd23f, hat: 0x46f1ff }); s.run = null; s.n = 0; s.best = 0;
}
function tickBalloons(dt) {
  const s = S(); if (!s.bs) return; look(s.host, dt); act(s.host, dt, s.run ? 'dance' : 'idle'); for (const q of s.bs) { if (!q.on) continue; q.pos.y += q.v * dt; q.pos.x += Math.sin(q.pos.y + q.w) * dt * .8; if (q.pos.y > 13) q.on = q.g.visible = false; }
  if (!s.run) return; s.run.t -= dt; K.showBar(`Balloons ${s.n} of 25 · ${Math.max(0, Math.ceil(s.run.t))} s`, s.n / 25, s.run.t < 12); K.calm(); if ((s.run.next -= dt) <= 0) { s.run.next = .95; const q = s.bs.find(z => !z.on); if (q) { const a = R(0, TAU), r = R(7, 17); q.pos.set(s.bc.x + Math.sin(a) * r, 0, s.bc.z + Math.cos(a) * r); q.v = R(1, 1.9); q.w = R(0, 6); q.on = q.g.visible = true; } }
  if (s.n >= 25) { s.run = null; s.hot = false; F().st = 1; } else if (s.run.t <= 0) { s.run = null; s.hot = false; K.showBar(''); for (const q of s.bs) q.on = q.g.visible = false; X().toast(`Time’s up: ${s.n} balloons. You need 25. Talk to the balloon wrangler to try again!`); }
}

// ================= S57: the family photo =================
const FAM = [{ n: 'Tinker', at: () => cast('tinker', X().CAMP), l: '"A photo? Give me a second, I’ll build a better camera. No? Fine. Coming!"', o: { kind: 'barbarian', body: 0xff9a3a, cape: 0x2ec4b6, hat: 0xffd23f } }, { n: 'Juniper', at: () => cast('juniper', X().CAMP), l: '"All of us in one picture? Somebody is going to blink. It’ll be Tinker."', o: { kind: 'rogue', body: 0x7be0a0, cape: 0xffd23f, hat: 0x3fae6a } }, { n: 'Pebble', at: () => X().GIVERS.cup ? X().GIVERS.cup.pos : X().STADIUM.pos, l: '"What are the odds? …No, really, I’d like to offer odds."', stone: true }, { n: 'Moonbeam', at: () => X().GIVERS.bike.pos, l: '"Yes! I’ll ride my bike there! …Has anyone seen my bike?"', o: { kind: 'rogue', body: 0xc3a8ff, cape: 0x9b6bff, hat: 0xc3a8ff } }, { n: 'Captain Mesa', at: () => V((X().RG.outpostSpot || X().CAMP).x, 0, (X().RG.outpostSpot || X().CAMP).z), l: '"The Rangers do not pose for photographs." She puts on the fluffy pink coat. "I’m off duty."', mesa: true }, { n: 'Grayson', at: () => S().gp, l: '"Me? In the picture?" He fixes his hat three times. "I’ve never been in the picture."', o: { kind: 'rogue', body: 0xff9a3a, cape: 0x9b6bff, hat: 0x46f1ff, legs: 0x2ee59d, skin: 0xe6ddd0 }, g: true }];
function buildPhoto() {
  const s = S(); s.gp = at(6, 250, 2); s.spot = V(0, 0, 46); s.home = []; FAM.forEach((q, i) => { if (got().includes(i)) lineUp(i); else if (q.mesa) { const p = K.free(q.at(), 1.2); s.home[i] = buildMesa(p, V(0, 0, 0), true); } else if (q.g) { s.home[i] = person(s.gp, V(0, 0, 0), q.o, { scale: 1.1 }); hat(s.home[i].c, bowler(0xff4fa8)); } });
  s.mark = group(s.spot, disc(1.6, 0xffd23f, .45), glow(0xffd9a0, 4, 1.4, .4));
}
function famPos(i) { return S().home[i] ? S().home[i].pos : FAM[i].at(); }
function lineUp(i) { const s = S(), q = FAM[i], p = V((i - 2.5) * 2.1, 0, 43 - (i % 2) * 1.4), to = V(p.x * .4, 0, 70); if (s.home[i]) s.home[i].c.g.visible = false; s.line = s.line || []; if (q.stone) { const m = K.ownMat(0x8f8c86, { roughness: .95, flatShading: true }); group(p, rock(m, .8, 0, .8, 0), rock(m, .5, 0, 1.75, 0), ball(K.ownMat(0x111111), .07, -.16, 1.85, .46), ball(K.ownMat(0x111111), .07, .16, 1.85, .46)); } else if (q.mesa) s.line.push(buildMesa(p, to, true)); else { const a = person(p, to, q.o, { anim: 'dance' }); if (q.g) hat(a.c, bowler(0xff4fa8)); s.line.push(a); } }

// ================= missions =================
export function missions() {
  const giftTo = p => K.far(p, 4);
  return {
    dots: {
      day: DAY, title: 'The lost dots', setup() { layDots(); mapDots(() => S().balls.filter(q => !q.gone).map(q => [q.pos, '#ff1f3d'])); }, tick(dt) { tickDots(dt); },
      text: () => `The polka dots have rolled away from the dot camp! Run into them to catch them. They roll away when you get close, so be quick or come at them from the side. Caught: ${got().length} of 30.`,
      target: () => { const p = nearestLeft(S().balls); return p && K.far(p, 26); }, done: () => !!S().balls && got().length >= 30, reward() { prize(30, 'every dot is home', 350, 'thirty polka dots', 'dots'); later(() => X().toast('The dot camp covers itself, the ground and you in polka dots. Next: somebody has seen glowing hares dancing at night.')); },
    },
    figures: {
      day: DAY, title: 'The dancing hares', setup() { layFigures(); }, tick(dt) { tickFigures(dt); },
      text: () => !K.dark() ? 'People say glowing chalk hares dance around the city at night. Come back after 8 PM. ' + X().skipHint() : got().length === 0 ? 'A glowing hare is dancing near 4:45. Go and say hello.' : `Each hare points at the next one. Follow the pointing arm! Found: ${got().length} of 8.${S().wait > 40 ? ' Lost? The blue light is on now.' : ''}`,
      target: () => { const s = S(), n = got().length; if (!s.figs || !s.figs[n] || !K.dark()) return null; return n === 0 || s.wait > 40 ? s.figs[n].pos : null; }, done: () => got().length >= 8, reward() { prize(30, 'you followed the dance', 350, 'eight dancing hares', 'neon'); later(() => X().toast('The last hare takes a bow and turns into a ribbon of neon. Next: a storm is coming, and there is a wave in it. Yes, a wave.')); },
    },
    greatwave: {
      day: DAY, title: 'Surf the Great Wave', setup() { buildWave(); mapDots(() => [[S().wave.pos, '#7fb2ff']]); }, tick(dt) { tickWave(dt); }, end() { calmSky(); },
      text: () => { const w = S().wave; return w && w.on ? `You’re surfing! Use A and D to slide left and right, and catch the drops of colour. E hops off. ${S().n || 0} of 12.` : 'An art car shaped like a giant blue wave rides the dust storms, out past the Temple. Get next to it and press E to jump on.'; },
      target: () => S().wave && !S().wave.on && st() === 0 ? S().wave.pos : null, done: () => st() === 1, prompt: () => { const w = S().wave; return w && w.on ? 'Hop off the wave' : w && !w.on && st() === 0 && K.near(w.pos, 13) ? 'Jump on the wave' : null; },
      act() { const w = S().wave; if (w.on) { hopOffWave(); X().toast('You hop off the wave. Press E next to it to jump back on.'); return; } w.on = true; w.u = 0; const y = w.g.rotation.y; P().pos.set(w.pos.x + Math.sin(y) * CRF, CRY, w.pos.z + Math.cos(y) * CRF); w.last.copy(P().pos); X().sfx.whoosh(0); X().stuntText('Surf’s up!', 'A and D to slide. Catch the colours.'); }, reward() { prize(35, 'you surfed a desert', 400, 'one perfect wave', 'wave'); later(() => X().toast('"Dude," says the wave. Next: a tent near 8:00 screams every night. Somebody should check on it.')); },
    },
    scream: {
      day: DAY, title: 'The tent that screams', setup() { buildScream(); if (st() === 1) S().good = 0; }, tick(dt) { tickScream(dt); },
      text: () => !K.dark() ? 'A tent near 8:00 screams every night. Come back after 8 PM. ' + X().skipHint() : st() === 0 ? 'Find the screaming tent and press E to talk to whoever is screaming.' : `Breathe with Edda: press E when the blue ring is inside the green one. Deep breaths: ${S().good || 0} of 5.`,
      target: () => S().edda && K.dark() ? K.far(S().edda.pos, 6) : null, done: () => st() === 2, prompt: () => !S().edda || !K.dark() || !K.near(S().edda.pos, 6) || st() > 1 ? null : st() ? 'Breathe' : 'Ask if everything is OK',
      act() { const s = S(); if (st() === 0) { ask('Edda', '"AAAAAAH! Oh. Hello. Sorry. I’m rehearsing."\n\nEdda is a performance artist. Tomorrow is the big show. It’s called “Scream”, and Edda has forgotten everything except the screaming.\n\n"I’m so nervous I can’t stop! What if nobody comes? What if EVERYBODY comes?"\n\nMaybe you could take a few deep breaths together.', 'Breathe with me', () => { F().st = 1; K.saveSoon(); }); return; }
        if (s.gap && performance.now() - s.gap < 900) return; s.gap = performance.now(); const r = breath(); if (r > 1.9 && r < 2.62) { s.good++; X().sfx.tone(330 + s.good * 50, .6, 'sine', .14); X().floatText(pick(['In… and out…', 'Lovely.', 'That’s it.'])); if (s.good >= 5) F().st = 2; } else { s.good = Math.max(0, s.good - 1); s.cry = 0; X().floatText('Not yet… wait for the green ring.'); } },
      reward() { prize(35, 'a calm artist', 300, 'five deep breaths', 'scream'); later(() => ask('Scream', 'Edda breathes out. The tent stops shaking.\n\n"I remember now," Edda says. "It was never about being scared. It’s about how GOOD it feels to let it out."\n\nYou both count to three, and scream at the moon together. Somewhere far away, seventy thousand people scream back.', 'AAAAAAH!', null)); },
    },
    cranes: {
      day: DAY, title: 'A thousand paper cranes', setup() { const s = S(), p = at(9.5, 225, 3); s.host = person(p, V(0, 0, 0), { kind: 'hooded', body: 0xf3ece0, cape: 0xe0352b, hat: 0xf3ece0 }); for (let i = 0; i < 4; i++) { const c = crane(pick([0xffffff, 0xe0352b, 0xf6c6d0])); c.position.set(p.x + R(-3, 3), 2.6 + i * .5, p.z + R(-3, 3)); c.scale.setScalar(.5); K.keep(c); } layCranes(); mapDots(() => S().cranes.filter(q => !q.gone).map(q => [q.pos, '#ffffff'])); }, tick(dt) { tickCranes(dt); },
      text: () => got().length < 10 ? `The wind took the origami camp’s paper cranes! Press V to fly, and catch them in the air. Caught: ${got().length} of 10.` : 'You have all ten cranes. Bring them back to the origami camp near 9:30 and press E.',
      target: () => { const s = S(); if (!s.cranes) return null; if (got().length >= 10) return s.host.pos; return nearestLeft(s.cranes); }, done: () => st() === 1, prompt: () => got().length >= 10 && st() === 0 && K.near(S().host.pos, 4.5) ? 'Give back the cranes' : null,
      act() { ask('The origami camp', '"Nine hundred and ninety-nine, and… one thousand!" The folder closes their eyes for a moment.\n\n"If you fold a thousand cranes, you get one wish. But you caught the last ten, so the wish is yours."\n\nYou think about it. Then you give it to the kid folding in the corner, who wishes for a dog, right away, very loudly.', 'Good wish', () => { F().st = 1; }); }, reward() { prize(35, 'a thousand cranes', 350, 'ten flying cranes', 'crane'); later(() => X().toast('Next: out on the deep playa, the wind has started wearing a crown.')); },
    },
    devilking: {
      day: DAY, title: 'BOSS: The Dust Devil King', setup() { buildKing(); mapDots(() => [[S().king.pos, '#ffd23f']].concat(S().king.kids.filter(c => c.on && c.happy <= 0).map(c => [c.pos, '#d9b27c']))); }, tick(dt) { tickKing(dt); }, end() { K.showBar(''); },
      text: () => S().king && S().king.on ? 'Paint the little dust devils before the King swallows them! Each one you paint makes him smaller.' : 'A giant dust devil with a crown is spinning on the deep playa, past the Temple. Go and meet the King.', target: () => S().king && !S().king.on && !S().king.won ? S().king.pos : null, done: () => !!S().king && S().king.won,
      reward() { prize(50, 'the King of Wind bows to you', 500, 'beat the Dust Devil King', 'devil'); later(() => ask('Your Majesty', '"all right, all right," squeaks the King, who now fits in a teacup. "you win. it is very hard to be scary at this size."\n\nHe bows so low that his crown falls off.\n\nYour phone buzzes. It’s a text from Ranger Rex: “HEARD YOU’RE FAST. I’M FASTER. 6:00 PROMENADE. BRING WHATEVER YOU LIKE.”', 'You’re on, Rex', null), 3000); },
    },
    rex: {
      day: DAY, title: 'Race Ranger Rex', setup() { buildRex(); mapDots(() => S().run ? [[S().rex.pos, '#39ffb0']] : []); }, tick(dt) { tickRex(dt); },
      text: () => { const r = S().run; return r ? `Race! Get to the blue light before Rex. Any way you like: bike, car or wings. Checkpoints: ${r.me} of 7. Rex: ${r.it}.` : 'Ranger Rex, the fastest Ranger in the city, wants to race you. Find Rex on the 6:00 promenade and press E.'; },
      target: () => { const s = S(); if (!s.rex) return null; return s.run ? s.cps.concat([s.home])[s.run.me] || null : s.home; }, done: () => st() === 1, prompt: () => S().rex && !S().run && st() === 0 && K.near(S().rex.pos, 5) ? 'Race Rex' : null,
      act() { ask('Ranger Rex', '"All week I chased you," says Rex, stretching one leg. "ALL WEEK. Never even touched a feather. Do you know what that does to a Ranger?"\n\nRex grins. "So. One lap around the city, six checkpoints and back here. Bike, car, wings, I don’t care. I’ve got these." Rex points at two very worn-out boots.', 'Ready, set…', () => { S().run = { me: 0, it: 0, count: 3.01 }; }, 'Not yet', null); },
      reward() { prize(50, 'the fastest bird in the city', 500, 'beat Ranger Rex', 'flare'); later(() => ask('Photo finish', 'Rex lies flat on the ground, breathing like a steam train, and laughing.\n\n"WORTH it," says Rex. "Same time next year?"\n\nThen a small dog in tiny goggles trots up, drops a map at your feet, and looks at you very seriously.', 'What is it, Biscuit?', null), 2800); },
    },
    bones: {
      day: DAY, title: 'Biscuit’s buried treasure', setup() { S().spots = BONES.map(([h, r]) => at(h, r, 2)); }, tick(dt) { tickBones(dt); },
      text: () => { const s = S(), n = got().length; return st() === 0 ? 'Biscuit the dog has buried five treasures, and forgotten where. Go to camp and press E to look at the map.' : !s.spots || n >= 5 ? '' : `Walk around and follow your nose. Treasure ${n + 1} of 5: ${heat(d2(s.spots[n], P().pos))}.`; },
      target: () => { const s = S(); if (!s.spots) return null; if (st() === 0) return cast('juniper', X().CAMP); const q = s.spots[got().length]; return q && d2(q, P().pos) > 120 ? q : null; }, done: () => st() === 1 && got().length >= 5,
      prompt: () => { const s = S(); if (!s.spots) return null; if (st() === 0) return K.near(cast('juniper', X().CAMP), 5) || K.near(X().CAMP, 9) ? 'Look at Biscuit’s map' : null; const q = s.spots[got().length]; return q && K.near(q, 4) ? 'Dig!' : null; },
      act() { const s = S(); if (st() === 0) { ask('A very good map', 'The map is drawn in crayon, and it has been chewed. It shows five Xs, one sausage and a drawing of you.\n\n"I think it goes: warm, warmer, HOT," says Juniper. "That’s how Biscuit finds things. I don’t think there’s a system."\n\nWoof, says Biscuit. There is no system.', 'Good dog', () => { F().st = 1; K.saveSoon(); }); return; }
        const n = got().length, q = s.spots[n]; X().oneShot(X().player, 'Interact', .8); K.puffs(q, 8, .8, 1.5); got().push(n); X().sfx.pick(); X().sfx.chime(); X().earn(30 + n * 20, BNAME[n]); X().stuntText(`You found ${BNAME[n]}!`, n < 4 ? `${n + 1} of 5. Biscuit does a little spin.` : 'Biscuit is SO proud.'); K.saveSoon(); },
      reward() { prize(30, 'who’s a good dog?', 300, 'Biscuit’s treasure'); later(() => X().toast('Biscuit gives you the golden bone, then takes it back. Next: the pancake camp at 6:00 needs a delivery bird.')); },
    },
    pancakes: {
      day: DAY, title: 'Pancake delivery', setup() { buildPancakes(); }, tick(dt) { tickPancakes(dt); }, end() { K.showBar(''); },
      text: () => S().have ? `Take the pancakes to the hungry camps. Walk, don’t run! If the stack wobbles too much, it falls. No flying. Fed: ${got().length} of 4.` : `Four camps ordered pancakes. Get a stack from the pancake kitchen near 6:00 (press E). Fed: ${got().length} of 4.`,
      target: () => { const s = S(); if (!s.eat) return null; if (!s.have) return s.kitchen; const e = K.nearestOf(s.eat, q => !q.fed); return e && giftTo(e.pos); }, done: () => got().length >= 4,
      prompt: () => { const s = S(); if (!s.eat) return null; if (!s.have) return K.near(s.kitchen, 4.5) ? 'Pick up the pancakes' : null; const e = s.eat.find(q => !q.fed && K.near(q.pos, 4)); return e ? 'Serve breakfast' : null; },
      act() { const s = S(); if (!s.have) { s.have = true; s.w = 0; s.last.copy(P().pos); s.stack.visible = true; X().sfx.pick(); X().toast('A tower of hot pancakes! Walk slowly. Holding Shift is a bad idea.'); return; } const e = s.eat.find(q => !q.fed && K.near(q.pos, 4)); if (!e) return; e.fed = true; got().push(e.i); s.w = 0; K.say(e, pick(['PANCAKES!', 'You’re an angel!', 'With butter?!', 'Best. Morning. Ever.'])); X().sfx.chime(); X().earn(40, 'a pancake breakfast'); if (got().length >= 4) s.stack.visible = s.have = false; K.saveSoon(); },
      reward() { prize(30, 'breakfast hero', 250, 'four happy camps'); later(() => X().toast('Full bellies everywhere. Next: Mr. Mute is at Subsonic Dust, pointing at the dance floor, then at you.')); },
    },
    dance: {
      day: DAY, title: 'Dance with Mr. Mute', setup() { buildDance(); }, tick(dt) { tickDance(dt); },
      text: () => { const s = S(); return !s.mid || s.mode === 'off' ? 'Mr. Mute wants to teach you a dance. Go to the dance floor at Subsonic Dust, stand in the middle and press E.' : s.mode === 'show' ? `Watch the colours! Dance ${got().length + 1} of 4.` : `Your turn! Step on the same colours in the same order. Step ${s.k + 1} of ${s.seq.length}.`; },
      target: () => S().mid && S().mode === 'off' ? K.far(S().mid, 5) : null, done: () => st() === 1, prompt: () => S().mid && S().mode === 'off' && st() === 0 && K.near(S().mid, 6) ? 'Start the dance' : null, act() { X().toast('Mr. Mute holds up one finger. Watch the colours, then step on them in the same order.'); newSeq(); },
      reward() { prize(30, 'what moves!', 300, 'four perfect dances'); later(() => ask('Mr. Mute says', 'Mr. Mute claps. Then he opens his mouth, and the whole dance floor goes quiet to listen.\n\n"Again," he says, "but LOUDER."\n\nThen he looks at his watch, gasps, and runs off to hide in a cardboard box. He does not explain.', 'A box?', null)); },
    },
    boxes: {
      day: DAY, title: 'Hide and seek', setup() { S().found = []; if (st() === 1) buildBoxes(); else S().bc = at(5.4, 180, 16); }, tick(dt) { tickBoxes(dt); },
      text: () => st() === 0 ? 'Somebody has put a lot of cardboard boxes on the playa, near 5:30. They’re giggling. Go and look (press E).' : `Your old enemies are hiding in the boxes! Only lift a box that wiggles. Found: ${got().length} of 5.`, target: () => S().bc && K.far(S().bc, 20), done: () => st() === 1 && got().length >= 5,
      prompt: () => { const s = S(); if (!s.bc) return null; if (st() === 0) return K.near(s.bc, 12) ? 'Start the game' : null; const q = (s.boxes || []).find(b => !b.open && K.near(b.pos, 2.4)); return q ? 'Lift the box' : null; },
      act() { const s = S(); if (st() === 0) { ask('Ready or not', 'A note is taped to the first box. It has been stamped APPROVED.\n\n“RULES OF HIDE AND SEEK (Form 7-C). 1. We hide. 2. You seek. 3. A box that wiggles has somebody in it. 4. If you lift three empty boxes, we all hide again. 5. No giggling.”\n\nAll the boxes are giggling.', 'Here I come!', () => { F().st = 1; buildBoxes(); K.saveSoon(); }); return; }
        const q = s.boxes.filter(b => !b.open && K.near(b.pos, 2.4)).sort((a, b) => d2(a.pos, P().pos) - d2(b.pos, P().pos))[0]; if (!q) return; q.open = true; if (q.full) { const w = WHO[got().length], p = person(V(q.pos.x, 0, q.pos.z), P().pos, w.o, { anim: 'dance' }); s.found.push(p); K.say(p, w.l); got().push(got().length); X().sfx.chime(); K.splash(q.pos, 5, 2); X().stuntText(`Found ${w.n}!`, `${got().length} of 5`); K.saveSoon(); } else { s.oops++; X().sfx.boing(); X().floatText(s.oops < 3 ? `Empty! ${3 - s.oops} more and they hide again.` : 'Empty! Everybody hides again!'); if (s.oops >= 3) { for (const b of s.boxes) b.g.visible = false; K.puffs(s.bc, 14, 8, 2.4); buildBoxes(); } } },
      reward() { prize(30, 'found you!', 300, 'a game of hide and seek'); later(() => X().toast('"Again! Again!" shout five former villains. But first: the city wants a parade, and a parade needs an art car.')); },
    },
    parade: {
      day: DAY, title: 'Lead the parade', setup() { buildParade(); }, tick(dt) { tickParade(dt); },
      text: () => { const v = P().vehicle, n = got().length; return !v || v.kind !== 'art' ? `The city wants a parade! Get in an art car (press E). Arches: ${n} of 7.` : `Drive through the balloon arches, nice and slowly, so the dancers can keep up. H honks, F shoots flames. Arches: ${n} of 7.`; },
      target: () => { const s = S(), v = P().vehicle; if (!s.gates) return null; if (!v || v.kind !== 'art') { const c = K.nearestOf(X().artCars, () => true); return c && c.pos; } const g = s.gates.find(q => !q.done); return g && g.pos; }, done: () => got().length >= 7,
      reward() { prize(35, 'best parade ever', 400, 'leading the parade'); cheer(X().focusPos(), 10); later(() => X().toast('The whole Esplanade is dancing. Next: the balloon wrangler near 4:00 has a problem. A floating one.')); },
    },
    balloons: {
      day: DAY, title: 'The balloon rodeo', setup() { buildBalloons(); }, tick(dt) { tickBalloons(dt); }, end() { K.showBar(''); },
      text: () => S().run ? 'Pop the balloons before they fly away!' : 'The balloon wrangler near 4:00 needs a good shot. Pop 25 balloons in 75 seconds. Press E to start.', target: () => S().host && !S().run ? S().host.pos : null, done: () => st() === 1, prompt: () => S().host && !S().run && st() === 0 && K.near(S().host.pos, 4.5) ? 'Start the rodeo' : null,
      act() { ask('Yee-haw!', '"They keep getting LOOSE!" yells the balloon wrangler, holding on to nine of them and floating a little.\n\n"Pop twenty-five before the minute and a quarter is up. And don’t worry about the mess, they’re made of sugar. The ants love it."', 'Giddy up', () => { const s = S(); s.run = { t: 75, next: 0 }; s.n = 0; s.hot = true; X().ensureAmmo('splatter', 200); }); },
      reward() { K.showBar(''); for (const q of S().bs) q.on = q.g.visible = false; prize(30, 'rodeo champion', 350, 'twenty-five balloons'); later(() => ask('One last thing', 'The wrangler lands, finally, and hugs the ground.\n\nThe sun is low, and the dust is gold. All week you have run, flown, painted and danced across this city, and you haven’t got one single picture of everybody together.\n\nThat can’t be right.', 'Get everybody!', null)); },
    },
    photo: {
      day: DAY, title: 'The family photo', setup() { buildPhoto(); mapDots(() => FAM.map((q, i) => got().includes(i) ? null : [famPos(i), '#ffd23f']).filter(Boolean)); }, tick(dt) { const s = S(); for (const q of s.home || []) if (q) act(q, dt, 'idle'); for (const q of s.line || []) act(q, dt, 'dance'); },
      text: () => got().length < 6 ? `Invite your friends to a photo in front of the Man: Tinker, Juniper, Pebble, Moonbeam, Captain Mesa and Grayson. Press E to ask. Coming: ${got().length} of 6.` : 'Everybody is at the Man! Stand on the golden circle with your friends and press E.',
      target: () => { if (!S().spot) return null; if (got().length >= 6) return S().spot; const l = FAM.map((q, i) => ({ i, pos: famPos(i) })), q = K.nearestOf(l, z => !got().includes(z.i)); return q && q.pos; }, done: () => st() === 1,
      prompt: () => { if (!S().spot || st()) return null; if (got().length >= 6) return K.near(S().spot, 3.4) ? 'Say cheese!' : null; const i = FAM.findIndex((q, k) => !got().includes(k) && K.near(famPos(k), 4)); return i < 0 ? null : `Invite ${FAM[i].n}`; },
      act() { if (got().length >= 6) { X().flash(); X().sfx.chime(); cheer(V(0, 0, 0), 12); F().st = 1; return; } const i = FAM.findIndex((q, k) => !got().includes(k) && K.near(famPos(k), 4)); if (i < 0) return; ask(FAM[i].n, FAM[i].l, 'See you at the Man', () => { got().push(i); lineUp(i); X().sfx.chime(); K.saveSoon(); }); },
      reward() { prize(100, 'your whole family', 1500, 'the best picture of the week'); later(() => ask('Click', 'Tinker blinked. Juniper is laughing at Tinker. Pebble is offering somebody odds. Moonbeam’s bike is in the picture, but Moonbeam isn’t sure whose bike it is. Captain Mesa is wearing the pink coat, and will deny it.\n\nAnd right in the middle, next to a phoenix, stands a man in a suit of every colour there is. He isn’t looking at the camera. He’s looking at all of you.\n\nIt’s the best picture anyone has ever taken.\n\nYou finished every single mission. Thank you for playing, Phoenix. Welcome home.', 'Welcome home', () => { X().saveGame(); X().weekSummary(); }), 3200); },
    },
  };
}
