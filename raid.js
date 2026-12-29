// Phoenix in the Dusty City — "Bring back the Ember": story missions S29–S35 (STORY.md), objectives 34–40 in the game.
// friday.js runs them (see missionkit.js). The last three allies, the raid on the Beige Dome, the Snuffer Mech, the blimp, and lighting the Man.
import { SAFE } from './gfx/look.js?v=8';
import { K, X, F, S, P, st, got, TAU, R, pick, clamp, d2, V, ang, PAINT, THREE_ as THREE, box, ball, cyl, rock, glowy, group, glow, cloud, disc, person, act, look, GRAYSON,
  flyThrough, left, tip, ask, later, prize, ally, has, cheer, shove, solid } from './missionkit.js?v=8';
import { hat, bowler, rangerHat, buildMesa, buildBaron } from './saturday.js?v=11';

export const IDS = ['guardians', 'moonbeam', 'funk', 'raid', 'mech', 'drab', 'lightman'];
const giver = id => X().GIVERS[id].pos;
const onMap = () => { const s = S(); s.map = () => s.dots ? s.dots() : []; };

// ================= S29: the Earth Guardians. Stand in a pile of grey dust while the vacuum works =================
function layDust() {
  const s = S(), c = K.free(X().clockPos(3, 170), 8); s.piles = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, p = K.free(V(c.x + Math.sin(a) * 34, 0, c.z + Math.cos(a) * 34), 4), gone = got().includes(i), m = K.ownMat(0x8b8a86, { roughness: 1 }), heap = new THREE.Group();
    for (let k = 0; k < 9; k++) { const b = ball(m, R(.7, 1.5), R(-1.9, 1.9), .1, R(-1.9, 1.9)); b.scale.y = .6; heap.add(b); }
    const ring = disc(4, 0x2ee59d, .22), g = group(p, heap, ring); g.visible = !gone; s.piles.push({ i, pos: p, g, heap, k: 1, gone });
    if (!gone && i % 2 === 0) { const e = K.makeGrey(K.free(V(p.x + 6, 0, p.z + 4), 1)); e.face = p; }
  }
}
function tickDust(dt) {
  const s = S(); if (!s.piles) return; s.in = null;
  for (const q of s.piles) {
    if (q.gone) continue; const here = d2(q.pos, P().pos) < 4 && P().pos.y < 3 && !P().vehicle; if (!here) { q.k = Math.min(1, q.k + dt * .06); q.heap.scale.setScalar(.2 + q.k * .8); continue; }
    s.in = q; q.k -= dt / 4; q.heap.scale.setScalar(.2 + Math.max(0, q.k) * .8); if (Math.random() < dt * 9) X().emitPuff(q.pos.x + R(-2, 2), q.pos.z + R(-2, 2), 1, .4); if ((s.hum = (s.hum || 0) - dt) <= 0) { s.hum = .5; X().sfx.tone(130 + (1 - q.k) * 160, .5, 'sawtooth', .03); }
    if (q.k <= 0) { q.gone = true; q.g.visible = false; got().push(q.i); X().sfx.chime(); K.splash(q.pos, 7, 3); X().floatText(`Clean! ${got().length} of 6`); X().earn(15, 'grey dust vacuumed'); K.saveSoon(); }
  }
}

// the bike's decorations hang on the bike, not in the mission's built list, so end() frees them itself (the glow map is shared)
function freeDeco(o) { o.traverse(m => { if (m.geometry && m.userData.own) m.geometry.dispose(); if (m.material && (m.userData.own || m.isSprite)) m.material.dispose(); }); }
// ================= S30: Moonbeam's bike, at the end of a trail of fairy lights =================
const trailPt = i => { const k = i / 7; return X().clockPos(9 + k * 1.15 + Math.sin(i * 1.7) * .12, 270 + k * 190); };   // starts 8 m out from the 9:00 launch pad
function layTrail() {
  const s = S(); s.lights = [];
  for (let i = 0; i < 7; i++) { const p = K.free(trailPt(i), 1), g = group(p, cyl(K.ownMat(0x6b4a8a), .05, .05, 1.7, 0, .85, 0, 6)), on = got().includes(i), m = glowy(0xc3a8ff, on ? 1.6 : 0); g.add(ball(m, .28, 0, 1.8, 0)); const gl = glow(0xb48bff, 5, 1.8, on ? .7 : .25); g.add(gl); s.lights.push({ i, pos: p, g, m, gl, on }); }
  s.end = K.free(trailPt(7.6), 3); const v = K.nearestOf(X().vehicles.filter(q => q.kind === 'bike' && !q.lost && !q.cyc && q !== P().vehicle), () => true); s.bike = v;
  if (v) { v.pos.set(s.end.x, 0, s.end.z); v.speed = 0; s.deco = new THREE.Group(); for (let i = 0; i < 7; i++) { const c = ball(glowy(pick(PAINT), 1.4), .07, Math.sin(i / 7 * TAU) * .35, .55 + (i % 3) * .25, -.7 + i * .22); s.deco.add(c); } s.deco.add(glow(0xb48bff, 3.4, .8, .5)); s.deco.visible = st() >= 3; v.g.add(s.deco);
    s.grey = new THREE.Group(); for (let i = 0; i < 6; i++) s.grey.add(ball(K.ownMat(0x9a9890, { transparent: true, opacity: .85, roughness: 1 }), .34, R(-.12, .12), .35 + R(0, .5), -.8 + i * .32)); s.grey.visible = st() < 3; v.g.add(s.grey); s.bhp = 12;
    K.target(v.pos, .9, 1.6, h => { s.bhp -= K.paintOf(h); if (Math.random() < .4) K.splash(v.pos, 1, 1); s.grey.scale.setScalar(clamp(s.bhp / 12, .05, 1)); if (s.bhp <= 0 && st() === 2) { F().st = 3; s.grey.visible = false; s.deco.visible = true; K.splash(v.pos, 8, 2); X().sfx.chime(); X().stuntText('Purple again!', 'Hop on and ride it back to Moonbeam.'); K.saveSoon(); } }, () => st() === 2 && !v.driven);
    if (st() < 3) for (let i = 0; i < 2; i++) { const e = K.makeGrey(V(s.end.x + (i ? 5 : -5), 0, s.end.z + 4)); e.face = s.end; } }
}

// ================= S31: three songs at Funk Camp =================
const SONGS = ['“Dust in Your Disco”', '“Boogie Till the Burn”', '“Please Remain Sparkly”'];
// the Disco Oasis plays all day while Funk Camp needs its three songs (its hours come back when the mission ends)
let funkHours = null;
function funkOn(on) { const c = floor().c; if (on && !funkHours) { funkHours = c.hours; c.hours = [0, 24]; } else if (!on && funkHours) { c.hours = funkHours; funkHours = null; } }
function floor() { const c = X().soundCamps.find(q => q.name === 'Disco Oasis') || X().soundCamps[0], f = c.rot; return { c, mid: V(c.pos.x + Math.sin(f) * 17, 0, c.pos.z + Math.cos(f) * 17), f }; }
function wave() {
  const s = S(), n = got().length, N = 4 + n; s.music = 1; s.rest = 0;
  // a retry sends the same grey suits back in; painted ones that have run off are cleared away
  const pool = (s.wave || []).filter(e => e.again); s.old = (s.old || []).concat((s.wave || []).filter(e => !e.again)).filter(e => e.st === 'gone' ? (K.retire(e), false) : true); s.wave = [];
  for (let i = 0; i < N; i++) { const a = s.fl.f + (i / (N - 1) - .5) * 2.4, p = K.free(V(s.fl.mid.x + Math.sin(a) * 42, 0, s.fl.mid.z + Math.cos(a) * 42), 1), e = pool.length ? pool.pop() : K.makeGrey(p);
    if (e.again) { e.again = false; e.pos.copy(p); e.st = 'work'; e.hp = 5; e.t = 0; e.c.g.visible = true; } e.home.set(s.fl.mid.x + Math.sin(a) * 4, 0, s.fl.mid.z + Math.cos(a) * 4); e.face = s.fl.c.pos; s.wave.push(e); }
  X().toast(`Song ${n + 1} of 3: ${SONGS[n]}. ${N} Greyscales are marching on the speakers!`);
}
function tickFunk(dt) {
  const s = S(); if (s.dj) { look(s.dj, dt); act(s.dj, dt, st() ? 'dance' : 'idle'); } if (!s.wave) return; if (s.rest > 0) { if ((s.rest -= dt) <= 0) wave(); return; }
  if (d2(s.fl.mid, P().pos) > 150) { K.showBar(''); return; }
  const at = s.wave.filter(e => K.standing(e) && d2(e.pos, s.fl.mid) < 9).length; s.music = clamp(s.music - at * dt * .028 + (at ? 0 : dt * .02), 0, 1); K.showBar(`${SONGS[got().length] || ''} · volume`, s.music, s.music < .35); K.calm();
  if (s.music <= 0) { s.rest = 3; for (const e of s.wave) if (K.standing(e)) { e.st = 'run'; e.t = 0; e.again = true; } X().toast('They turned the music off! The DJ puts the record back on. Here they come again…'); return; }
  if (s.wave.every(e => !K.standing(e))) { got().push(got().length); K.saveSoon(); X().sfx.chime(); cheer(s.fl.mid, 4); if (got().length >= 3) { s.wave = null; K.showBar(''); F().st = 2; } else { s.rest = 5; X().stuntText('What a song!', `${got().length} of 3. Catch your breath.`); } }
}

// ================= S32: the raid =================
const front = r => V(K.dome.pos.x + Math.sin(K.dome.yaw) * r, 0, K.dome.pos.z + Math.cos(K.dome.yaw) * r);
const around = (a, r) => V(K.dome.pos.x + Math.sin(K.dome.yaw + a) * r, 0, K.dome.pos.z + Math.cos(K.dome.yaw + a) * r);
const PANELS = 8;
function stoneBuddy(p, col) { const m = K.ownMat(col, { roughness: .95, flatShading: true }), g = group(p, rock(m, 1.1, 0, 1, 0), rock(m, .7, 0, 2.4, 0), ball(K.ownMat(0xffffff), .16, -.25, 2.5, .6), ball(K.ownMat(0xffffff), .16, .25, 2.5, .6), ball(K.ownMat(0x111111), .08, -.25, 2.5, .74), ball(K.ownMat(0x111111), .08, .25, 2.5, .74)); return { g, pos: g.position }; }
function rider(i) { const g = group(around(i * 2.1, 34)), p = person(V(0, 0, 0), null, { kind: 'barbarian', body: 0xffd23f, cape: 0xff6b35, hat: 0xffe68c }, { anim: 'ride' }), k = K.ownMat(0x22232a); p.c.g.position.set(0, .25, -.15); g.add(p.c.g); for (const z of [-.75, .75]) { const w = K.mesh(new THREE.TorusGeometry(.42, .06, 8, 20), k, 0, .45, z); w.rotation.y = Math.PI / 2; g.add(w); } g.add(box(glowy(pick(PAINT), .5), .08, .1, 1.4, 0, .62, 0)); return { g, p, a: i * 2.1, hit: 2 }; }
function camp32() { // everybody who said they would come
  const s = S(), at = front(44); s.mesa = buildMesa(K.free(V(at.x, 0, at.z), 1), K.dome.pos, false); s.crew = []; s.riders = [];
  const side = (x, z) => { const p = front(44 + z), c = Math.cos(K.dome.yaw), n = Math.sin(K.dome.yaw); return V(p.x + c * x, 0, p.z - n * x); };
  if (has('stones')) s.stones = [stoneBuddy(side(-7, 0), 0x8a5a4a), stoneBuddy(side(-9.5, 3), 0x8f8c86)];
  if (has('moop')) s.crew.push(person(side(5, 2), K.dome.pos, { kind: 'hooded', body: 0x9effcf, cape: 0x2ee59d, hat: 0x9effcf }));
  if (has('moon')) s.crew.push(person(side(7, 0), K.dome.pos, { kind: 'rogue', body: 0xc3a8ff, cape: 0x9b6bff, hat: 0xc3a8ff }));
  if (has('funk')) s.crew.push(person(side(9, 3), K.dome.pos, { kind: 'mage', body: 0xff4fa8, cape: 0xffd23f, hat: 0xff6b35 }, { anim: 'dance' }));
  if (has('lamp')) { s.crew.push(person(side(3.4, 4), K.dome.pos, { kind: 'mage', body: 0xfff2c0, cape: 0xffd36b, hat: 0xffe68c })); for (let i = 0; i < 10; i++) { const g = group(around(i / 10 * TAU + .3, 23), cyl(K.ownMat(0x6e4b2e), .07, .05, 2.4, 0, 1.2, 0, 6), ball(glowy(0xffc060, 1.8), .3, 0, 2.5, 0), glow(0xffb35a, 8, 2.5, .6)); s.lit = (s.lit || []).concat(g); } }
  if (has('race')) for (let i = 0; i < 3; i++) s.riders.push(rider(i));
}
function guards(n, r) { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.2, e = K.makeGrey(around(a, r)); e.face = front(60); S().guard.push(e); } }
function buildPanels() { // the Dome's skin in eight slices; paint fills each with colour
  const s = S(); s.panels = [];
  for (let i = 0; i < PANELS; i++) {
    const a = (i + .5) / PANELS * TAU, m = glowy(PAINT[i % 7], .25, { transparent: true, opacity: 0, roughness: .6, flatShading: true });
    const g = K.mesh(new THREE.SphereGeometry(K.DOME_R + .14, 6, 8, K.dome.yaw + i / PANELS * TAU + Math.PI / 2, TAU / PANELS, 0, Math.PI / 2), m, K.dome.pos.x, 0, K.dome.pos.z, false); K.keep(g);
    const q = { i, a, m, hp: 14, done: got().includes(i), pos: around(a, K.DOME_R - .6) }; if (q.done) m.opacity = 1; s.panels.push(q); }
  for (const q of s.panels) q.t = K.target(q.pos, 4.6, 9, h => { if (q.done) return; q.hp -= K.paintOf(h); q.m.opacity = clamp(1 - q.hp / 14, 0, 1) * .8; if (Math.random() < .2) K.splash(around(q.a, K.DOME_R + 1.5), 1, 1.5); if (q.hp <= 0) { q.done = true; q.m.opacity = 1; got().push(q.i); X().sfx.chime(); X().floatText(`Dome painted: ${got().length} of ${PANELS}`); K.saveSoon(); if (got().length >= PANELS) { F().st = 3; cheer(K.dome.pos, 6); X().stuntText('A rainbow dome!', 'Now the back door. The code is 1-1-1-1.'); } } }, () => !q.done && st() === 2);
}
function tickRaid(dt) {
  const s = S(); if (!s.crew) return; s.t = (s.t || 0) + dt; act(s.mesa, dt, 'idle'); for (const c of s.crew) act(c, dt); if (s.stones) s.stones.forEach((q, i) => { q.g.position.y = Math.abs(Math.sin(s.t * 5 + i)) * .25; });
  for (const r of s.riders) { r.a += dt * .42 * (st() >= 1 ? 1 : .3); const p = around(r.a, 30); r.g.position.set(p.x, 0, p.z); r.g.rotation.y = K.dome.yaw + r.a + Math.PI / 2; act(r.p, dt, 'ride');
    if (st() === 1 && (r.hit -= dt) <= 0) { const e = s.guard.find(q => K.standing(q) && q.hp > 2.2 && d2(q.pos, p) < 14); if (e) { r.hit = 2.5; K.splash(e.pos, 2, 1); K.greyHit(e, { weapon: { rate: 9 }, direct: true }); } } }
  if (st() === 1 && s.guard.length && s.guard.every(e => !K.standing(e))) { if (!s.second) { s.second = true; guards(5, 21); X().toast('More of them come running out of the Dome!'); } else { F().st = 2; F().got = []; K.saveSoon(); buildPanels(); X().stuntText('The way is clear', 'Now paint the Dome. All the way around!'); } }
}

// ================= S33: BOSS, the Snuffer Mech =================
const MX = { a: 36, b: 36, c: 26 };
function buildMech() {
  const mid = front(40), g = group(mid), beige = K.ownMat(0xcfc3a8, { roughness: .7, emissive: 0xcfc3a8, emissiveIntensity: .12 }), dk = K.ownMat(0x6f6a5e, { metalness: .3 }), plates = [];
  for (const x of [-1.5, 1.5]) { const l = new THREE.Group(); l.position.set(x, 3, 0); l.add(cyl(dk, .4, .34, 2.4, 0, -1.3, 0), box(beige, 1.1, .5, 1.9, 0, -2.75, .25)); g.add(l); plates.push(l); }
  const body = new THREE.Group(); body.position.y = 4.4; g.add(body); body.add(box(dk, 3.4, 2.6, 2.6)); const pm = [0, 1, 2].map(() => K.ownMat(0xd9cdb2, { roughness: .5, emissive: 0xff4fa8, emissiveIntensity: 0 })); body.add(box(pm[0], 3.9, 1.2, .4, 0, .6, 1.4), box(pm[1], .4, 2.4, 2.8, -1.9, 0, 0), box(pm[2], .4, 2.4, 2.8, 1.9, 0, 0));
  const tank = cyl(glowy(0xffd27a, .9, { transparent: true, opacity: .75 }), .95, .95, 2.4, 0, .3, -2, 18); const ember = glow(0xffa21a, 4.5, .3, .9); ember.position.z = -2.2; body.add(tank, cyl(dk, 1.05, 1.05, .25, 0, 1.6, -2), cyl(dk, 1.05, 1.05, .25, 0, -1, -2), ember);
  const hose = new THREE.Group(); hose.position.set(0, -.5, 1.6); body.add(hose); const pipe = cyl(dk, .4, .5, 2.2, 0, 0, 1); pipe.rotation.x = Math.PI / 2; const mouth = cyl(beige, .6, 1.35, 1.2, 0, 0, 2.5, 20); mouth.rotation.x = Math.PI / 2; hose.add(pipe, mouth);
  const b = person(V(0, 0, 0), null, GRAYSON, { scale: 1.1 }); hat(b.c, bowler(0x8d8779)); b.c.g.position.set(0, 1.35, .2); b.c.g.rotation.y = 0; body.add(b.c.g);
  const wind = []; for (let i = 0; i < 12; i++) { const c = cloud(0xcfc3a8, 1.6, .55); c.visible = false; K.keep(c); wind.push({ c, k: i / 12, a: R(0, TAU) }); }
  const M = { g, pos: g.position, body, legs: plates, pm, tank, ember, hose, baron: b, wind, mid: mid.clone(), yaw: K.dome.yaw, ph: 1, hp: MX.a, on: false, won: false, t: 0, suck: 0, throwT: 3, spit: 0, step: 0 };
  const full = () => [0, MX.a, MX.b, MX.c][M.ph];
  K.target(M.pos, 2.5, 7.2, h => {
    if (!M.on || M.won) return; let k = K.paintOf(h);
    if (M.ph === 2) { const back = Math.abs(ang(Math.atan2(P().pos.x - M.pos.x, P().pos.z - M.pos.z), M.yaw + Math.PI)); if (back > 1.2) { tip('His armour is colourful already. Get behind him and hit the glowing tank!'); return; } X().sfx.tone(700, .06, 'triangle', .05); }
    M.hp -= k; if (Math.random() < .25) K.splash(M.pos, 1, 3); if (M.ph === 1) { const q = 1 - M.hp / full(); M.pm.forEach((m, i) => { m.color.setHex(0xd9cdb2).lerp(new THREE.Color(PAINT[i * 2]), q); m.emissive.setHex(PAINT[i * 2]); m.emissiveIntensity = q * .35; }); }
    if (M.hp <= 0) nextPhase(M);
  }, () => M.on && !M.won);
  M.full = full; return M;
}
function nextPhase(M) {
  X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .7); K.splash(M.pos, 12, 5); K.puffs(M.pos, 10, 3, 2.4); M.suck = 0; M.t = 0;
  if (M.ph === 1) { M.ph = 2; M.hp = MX.b; X().stuntText('Armour painted!', 'The Ember is in the tank on his back. He can’t turn while he sucks: run around him!'); }
  else if (M.ph === 2) { M.ph = 3; M.hp = MX.c; X().stuntText('The tank cracks!', 'Here come your friends! Everybody, paint!'); cheer(M.pos, 5); }
  else { M.won = true; M.on = false; S().hot = false; K.showBar(''); M.baron.c.g.visible = false; K.puffs(M.pos, 18, 4, 3); cheer(M.pos, 8); X().stuntText('The Snuffer is snuffed!', 'But where did the Baron go?'); }
}
function tickMech(dt) {
  const M = S().mech, f = P().pos; if (!M) return; const d = d2(M.pos, f); M.t += dt; act(M.baron, dt, 'idle'); for (const w of M.wind) w.c.visible = false;
  if (M.won) { M.body.position.y += (2.6 - M.body.position.y) * Math.min(1, dt * 2); M.body.rotation.z += (.25 - M.body.rotation.z) * Math.min(1, dt * 2); return; }
  solid(M.pos, 2.6);
  if (!M.on) { M.yaw += ang(Math.atan2(f.x - M.pos.x, f.z - M.pos.z), M.yaw) * Math.min(1, dt); M.g.rotation.y = M.yaw;
    if (d > 44) M.asked = false; else if (d < 34 && P().vehicle) tip('Hop off (E) to face the Snuffer Mech.', 6);
    if (d < 34 && K.canSee() && !P().vehicle && !X().state.paused && !M.asked) { M.asked = true; ask('BOSS: The Snuffer Mech', 'The front of the Dome falls open. Out stomps a huge beige walking machine with a vacuum cleaner for an arm. On its back is a glass tank, and in the tank: the Ember!\n\nOn top sits the Beige Baron, with a clipboard.\n\n"You have painted my Dome," he says. "It is LOUD now. Do you know how long it takes to choose a quiet colour?"\n\nFirst paint his armour. Don’t let the vacuum pull you in!', 'Give it back!', () => { M.on = true; M.t = 0; S().hot = true; }); }
    return; }
  if (d2(M.mid, f) > 95) { M.on = M.asked = false; S().hot = false; M.ph = 1; M.hp = MX.a; M.pos.copy(M.mid); K.showBar(''); X().toast('"Finally, some peace," says the Baron. Go back when you’re ready.'); return; }
  K.calm(); K.showBar(`The Snuffer Mech · part ${M.ph} of 3`, 1 - M.hp / M.full());
  if (M.suck > 0) { // the vacuum: run sideways or away
    if ((M.suck -= dt) <= 0) M.t = 0; const yaw = Math.atan2(f.x - M.pos.x, f.z - M.pos.z), facing = Math.abs(ang(yaw, M.yaw)) < .7; M.hose.rotation.z = Math.sin(M.t * 30) * .05;
    for (const w of M.wind) { w.k -= dt * 1.4; if (w.k < 0) { w.k = 1; w.a = R(-.6, .6); } const r = 4 + w.k * 20; w.c.visible = true; w.c.position.set(M.pos.x + Math.sin(M.yaw + w.a * w.k) * r, 3.4 - w.k * 2, M.pos.z + Math.cos(M.yaw + w.a * w.k) * r); }
    if (facing && d < 28 && f.y < 8) { const k = (1 - d / 40) * 8.2 * dt; f.x -= Math.sin(yaw) * k; f.z -= Math.cos(yaw) * k;
      if (d < 4.4 && M.spit <= 0) { M.spit = 3; M.suck = 0; K.beiged({ x: Math.sin(M.yaw) * 60, z: Math.cos(M.yaw) * 60 }); shove(M.pos, 26, 4); M.hp = Math.min(M.full(), M.hp + 4); X().sfx.boing(); X().floatText('Ptooey! The Snuffer spits you out.'); } }
  } else {
    const turn = M.ph === 2 ? .75 : 1.3; M.yaw += clamp(ang(Math.atan2(f.x - M.pos.x, f.z - M.pos.z), M.yaw), -turn * dt, turn * dt); M.step += dt * 5; M.legs.forEach((l, i) => { l.rotation.x = Math.sin(M.step + i * Math.PI) * .35; }); M.body.position.y = 4.4 + Math.abs(Math.sin(M.step)) * .15;
    if (d > 9) { M.pos.x += Math.sin(M.yaw) * 2.3 * dt; M.pos.z += Math.cos(M.yaw) * 2.3 * dt; } const c = K.dome.pos, q = d2(M.pos, c); if (q < K.DOME_R + 5) { M.pos.x = c.x + (M.pos.x - c.x) / q * (K.DOME_R + 5); M.pos.z = c.z + (M.pos.z - c.z) / q * (K.DOME_R + 5); }
    if ((M.throwT -= dt) <= 0 && d > 6) { M.throwT = M.ph === 3 ? 1.5 : 2.3; K.throwGlob(M.pos, 5.5, .4); }
    if (M.t > 5.5) { M.t = 0; M.suck = 3.4; X().sfx.whoosh(0); tip('Vacuum! Run to the side!', 1); }
  }
  M.spit -= dt; M.g.rotation.y = M.yaw;
  if (M.ph === 3) { M.hp -= dt * .7; if (Math.random() < dt * 5) { K.splash(M.pos, 1, 4); if (Math.random() < .3) X().burst(M.pos.x, 22, M.pos.z, pick(PAINT)); } if (M.hp <= 0) nextPhase(M); }
}

// ================= S34: BOSS, Captain Drab and the stolen blimp =================
function buildBlimp() {
  const g = group(V(0, 46, 150)), bm = K.ownMat(0xd2c6aa, { roughness: .8, emissive: 0xcfc3a8, emissiveIntensity: .18 }), dk = K.ownMat(0x6f6a5e), hull = ball(bm, 1); hull.scale.set(5, 5, 12); g.add(hull, box(dk, 2.4, 1.5, 5, 0, -5.4, 1));
  const sign = K.board(['QUIET, PLEASE', 'Beige Air'], 9, 2.4, '#e6dcc6', '#6b665a'); sign.position.set(4.95, 0, 0); sign.rotation.y = Math.PI / 2; const s2 = K.board(['QUIET, PLEASE', 'Beige Air'], 9, 2.4, '#e6dcc6', '#6b665a'); s2.position.set(-4.95, 0, 0); s2.rotation.y = -Math.PI / 2; g.add(sign, s2);
  const drab = K.greyLook({ hat: 0x6f6a5e }); drab.g.scale.setScalar(1.3); drab.g.position.set(0, -4.6, 3.4); g.add(drab.g);
  const fins = [[0, 4.2], [0, -4.2], [4.2, 0], [-4.2, 0]].map(([x, y], i) => { const m = K.ownMat(0x8b8a86, { emissive: PAINT[i], emissiveIntensity: 0, side: THREE.DoubleSide }), f = box(m, x ? 4.6 : .35, y ? 4.6 : .35, 3.4, x * .9, y * .9, -10.5), ring = hoopFor(); ring.position.set(x * 1.15, y * 1.15, -10.5); const gl = glow(0xffb35a, 9, 0, .7); gl.position.copy(ring.position); g.add(f, ring, gl); return { i, m, ring, gl, lp: ring.position.clone(), w: V(0, 0, 0), done: got().includes(i) }; });
  for (const f of fins) if (f.done) { f.m.color.setHex(PAINT[f.i]); f.m.emissiveIntensity = .6; f.ring.visible = f.gl.visible = false; }
  const B = { g, pos: g.position, drab, fins, a: 0, t: 0, on: st() > 0, puffs: [], pT: 0, slow: 0, sag: 0 }; for (let i = 0; i < 14; i++) { const c = cloud(pick([0xcfc3a8, 0xb9b3a4]), 9, .8); c.visible = false; K.keep(c); B.puffs.push({ c, t: 9, p: c.position }); } placeBlimp(B); return B;
}
const hoopFor = () => K.mesh(new THREE.TorusGeometry(3.1, .22, 8, 30), glowy(0xffa21a, 1.4), 0, 0, 0, false);
function placeBlimp(B) { const r = 165; B.pos.set(Math.sin(B.a) * r, 46 + Math.sin(B.t * .3) * 5 - B.sag, Math.cos(B.a) * r); B.g.rotation.set(0, B.a + Math.PI / 2, B.sag * .01); B.g.updateMatrixWorld(true); for (const f of B.fins) f.w.copy(f.lp).applyMatrix4(B.g.matrixWorld); }
function dropEmber(B) { const s = S(), p = V(B.pos.x, Math.max(26, B.pos.y - 8), B.pos.z), g = group(p, ball(glowy(0xff8a1f, 2.5), .55), glow(0xffa21a, 9, 0, .95), glow(0xfff0c0, 4, 0, .9)); s.ember = { g, pos: g.position }; }
function tickDrab(dt) {
  const s = S(), B = s.blimp; if (!B) return; const f = X().focusPos(), d = Math.hypot(d2(B.pos, f)); B.t += dt; X().animPerson(B.drab, 'idle', dt, 0);
  if (st() === 2) { B.sag = Math.min(34, B.sag + dt * 4); B.a += dt * .01; placeBlimp(B); if (!s.ember) dropEmber(B); const e = s.ember.pos, gy = X().groundHeight(e.x, e.z) + 1.2; e.y = Math.max(gy, e.y - dt * 3.2); if (Math.random() < dt * 20) X().emitTrail(e.x, e.y, e.z, 1.4);
    if (Math.hypot(f.x - e.x, f.y + 1 - e.y, f.z - e.z) < 4.2) { F().st = 3; s.ember.g.visible = false; X().sfx.chime(); } return; }
  if (st() === 3) return;
  const n = got().length, sp = B.on ? 8 + n * 1.6 : 6; B.a += dt * sp / 165; placeBlimp(B);
  if (!B.on) { if (d > 185) B.asked = false; if (d < 170 && !X().state.paused && !P().ride && !B.asked) { B.asked = true; ask('BOSS: Captain Drab', 'A shadow slides over the playa. It’s the Rangers’ own blimp, and it has been painted beige!\n\n"This is your captain speaking," booms a voice. "Our flight today will be slow, grey and very, very quiet. The Baron is on board, and so is the Ember. Please do not look out of the windows."\n\nSpread your wings (V) and fly after it. You can’t use a blaster in the air, but your feathers are on fire: fly right through the four glowing hoops on its tail to burn the beige off.', 'Catch that blimp!', () => { B.on = true; F().st = 1; }); } return; }
  K.showBar('Captain Drab’s blimp', n / 4); K.calm();
  // beige confetti clouds: flying into one clogs the wings for a moment
  if ((B.pT -= dt) <= 0 && d < 90) { B.pT = 1.15 - n * .12; const q = B.puffs.reduce((a, b) => a.t > b.t ? a : b); q.t = 0; const back = B.g.rotation.y + Math.PI; q.p.set(B.pos.x + Math.sin(back) * 17 + R(-7, 7), B.pos.y + R(-6, 6), B.pos.z + Math.cos(back) * 17 + R(-7, 7)); q.c.visible = true; }
  for (const q of B.puffs) { if (!q.c.visible) continue; q.t += dt; q.c.material.opacity = .8 * clamp(1 - q.t / 8, 0, 1); if (q.t > 8) q.c.visible = false; else if (B.slow <= 0 && P().flying && Math.hypot(f.x - q.p.x, f.y + 1 - q.p.y, f.z - q.p.z) < 4) { B.slow = 1.1; q.c.visible = false; tip('Beige confetti in your feathers!', 1.5); X().sfx.tone(160, .25, 'sawtooth', .06); } }
  if (B.slow > 0) { B.slow -= dt; P().fv.multiplyScalar(Math.max(0, 1 - dt * 3)); }
  for (const q of B.fins) { if (q.done) continue; q.gl.material.opacity = .25 + .5 * SAFE.wave(B.t, .95, q.i); if (flyThrough(q.w, 5)) { q.done = true; got().push(q.i); q.m.color.setHex(PAINT[q.i]); q.m.emissiveIntensity = .6; q.ring.visible = q.gl.visible = false; X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .5); X().burst(q.w.x, q.w.y + 4, q.w.z, PAINT[q.i]); K.saveSoon(); if (got().length < 4) X().stuntText(`Fin ${got().length} of 4!`, pick(['"Turbulence!" yells Captain Drab.', '"Please remain seated!"', '"That was a load-bearing beige!"'])); } }
  if (got().length >= 4) { F().st = 2; K.showBar(''); cheer(B.pos, 6); X().stuntText('The Ember is falling!', 'Catch it!'); K.saveSoon(); }
}

// ================= missions =================
export function missions() {
  const M = {
    guardians: {
      day: 'Saturday', title: 'Help the Earth Guardians', setup() { onMap(); if (st() >= 1) layDust(); S().dots = () => (S().piles || []).filter(q => !q.gone).map(q => [q.pos, '#8b8a86']); }, tick(dt) { tickDust(dt); },
      text: () => st() === 0 ? 'You need three more friends for the raid. Start with the Earth Guardians: go to them and press E.' : S().in ? `Stay in the green circle while the vacuum works! ${Math.round((1 - S().in.k) * 100)}%` : `Vacuum up the grey dust: stand in a pile for a few seconds. Splash the Greyscales if they bother you. Clean: ${got().length} of 6.`,
      target: () => { if (st() === 0) return giver('moop'); const q = K.nearestOf(S().piles || [], z => !z.gone); return q && K.far(q.pos, 5); }, done: () => st() >= 1 && got().length >= 6,
      prompt: () => st() === 0 && K.near(giver('moop'), 4.5) ? 'Talk to the Earth Guardians' : null,
      act() { ask('The Earth Guardians', '"MOOP!" shouts the Earth Guardian. "Matter Out Of Place! Look at it! Grey dust, everywhere, and it isn’t even OUR dust!"\n\nThey strap a huge humming vacuum cleaner to your back.\n\n"Stand in a pile and let her rip. Clean up all six, and we’ll bring every vacuum we own to that Dome."', 'Leave no trace', () => { F().st = 1; layDust(); K.saveSoon(); }); },
      reward() { ally('moop'); prize(30, 'the Earth Guardians join you', 200, 'a spotless playa', 'hose'); later(() => X().toast('"One Dome, coming up spotless!" Next friend: Moonbeam, at 9:00. Something about a bike.')); },
    },
    moonbeam: {
      day: 'Saturday', title: 'Find Moonbeam’s bike', setup() { onMap(); if (st() >= 1) layTrail(); }, end() { const s = S(); for (const o of [s.deco, s.grey]) if (o) { if (o.parent) o.parent.remove(o); freeDeco(o); } s.deco = s.grey = null; },
      tick() { const s = S(); if (!s.lights || st() < 1) return; if (st() === 1) { const q = s.lights.find(z => !z.on); if (q && d2(q.pos, X().focusPos()) < 9 && X().focusPos().y < 12) { q.on = true; q.m.emissiveIntensity = 1.6; q.gl.material.opacity = .7; got().push(q.i); X().sfx.tone(520 + q.i * 90, .35, 'sine', .12); K.saveSoon(); if (got().length >= 7) { F().st = 2; X().toast('There’s the bike! But somebody sprayed it grey. Paint it purple again.'); } } } },
      text: () => [`Moonbeam has lost the purple bike again. Go to Moonbeam and press E.`, `Follow the trail of fairy lights into the deep playa. A bike or your wings (V) make it faster. Lights: ${got().length} of 7.`, 'Somebody sprayed the bike grey! Shoot it with paint until it’s purple again.', 'Get on the purple bike (E) and ride it back to Moonbeam.'][Math.min(3, st())],
      target: () => { const s = S(); if (st() === 0) return giver('bike'); if (!s.lights) return null; if (st() === 1) { const q = s.lights.find(z => !z.on); return q && q.pos; } if (!s.bike) return giver('bike'); return st() === 3 && P().vehicle === s.bike ? giver('bike') : K.far(s.bike.pos, 8); },
      done: () => st() === 3 && (!S().bike || P().vehicle === S().bike && d2(P().vehicle.pos, giver('bike')) < 14), prompt: () => st() === 0 && K.near(giver('bike'), 4.5) ? 'Talk to Moonbeam' : null,
      act() { ask('Moonbeam', '"Phoenix! I parked my bike at some art and now I can’t remember which art," says Moonbeam. "Yes, again."\n\nMoonbeam points at the desert. "But THIS time I was smart. I dropped a fairy light every few minutes. Just follow them!"\n\nFar out on the playa, something tiny twinkles.', 'Follow the lights', () => { F().st = 1; layTrail(); K.saveSoon(); }); },
      reward() { ally('moon'); prize(30, 'Moonbeam joins you', 200, 'one purple bike', 'crown'); later(() => ask('A distraction', '"You found it! AGAIN!" Moonbeam hugs the bike, then you, then the bike.\n\n"When you go into that Dome, I’ll ride around it with every fairy light I own. Nobody can look away from fairy lights."\n\nThen you both hear it: the music at Funk Camp stops, starts, and stops again.', 'To Funk Camp', null)); },
    },
    funk: {
      day: 'Saturday', title: 'Save the dance floor', setup() { onMap(); funkOn(true); const s = S(); s.fl = floor(); const a = s.fl.f; s.dj = person(V(s.fl.mid.x + Math.cos(a) * 5, 0, s.fl.mid.z - Math.sin(a) * 5), null, { kind: 'mage', body: 0xff4fa8, cape: 0xffd23f, hat: 0xff6b35 }); if (st() === 1) s.rest = 2, s.wave = []; }, tick(dt) { tickFunk(dt); }, end() { K.showBar(''); funkOn(false); },
      text: () => st() === 0 ? 'Funk Camp is playing at the Disco Oasis. Go to the dance floor and press E to talk to the DJ.' : S().rest > 0 ? 'Get ready. The next ones are on their way!' : `Greyscales want to turn the music off. Splash them before they reach the speakers! Songs finished: ${got().length} of 3.`,
      target: () => { const s = S(); if (!s.fl) return null; if (st() === 0) return s.dj.pos; const e = s.wave && K.nearestOf(s.wave, K.standing); return e ? K.far(e.pos, 16) : K.far(s.fl.mid, 25); }, done: () => st() === 2,
      prompt: () => st() === 0 && S().dj && K.near(S().dj.pos, 4) ? 'Talk to the DJ' : null,
      act() { ask('Funk Camp', '"They keep coming back!" shouts the DJ over the bass. "Every time I find the groove, some grey guy finds the plug!"\n\nThe DJ puts on a fresh record. "Three songs. If my people can dance for three whole songs, Funk Camp will follow you ANYWHERE."\n\nAt the edge of the dance floor, clipboards are coming.', 'Drop the needle', () => { F().st = 1; wave(); K.saveSoon(); }); },
      reward() { ally('funk'); prize(35, 'Funk Camp joins you', 300, 'three whole songs', 'confetti'); later(() => ask('Everyone is ready', 'The whole dance floor jumps at once.\n\nYour phone buzzes. It’s Captain Mesa. "That’s everybody. The stones, the lanterns, the bikes, the vacuums, the fairy lights, and now apparently a disco. Meet me in front of the Beige Dome."\n\nA pause. "Bring paint."', 'Let’s raid that Dome', null)); },
    },
    raid: {
      day: 'Saturday', title: 'Raid the Beige Dome', setup() { onMap(); S().guard = []; camp32(); if (st() === 1) guards(5, 24); if (st() === 2) buildPanels(); S().dots = () => (S().panels || []).filter(q => !q.done).map(q => [q.pos, '#ff4fa8']); }, tick(dt) { tickRaid(dt); },
      text: () => [`Your friends are waiting in front of the Beige Dome, past the Temple. Go to Captain Mesa and press E.`, `The raid is on! Splash the guards: ${S().guard ? S().guard.filter(e => !K.standing(e)).length : 0} of ${S().second ? 10 : 5}${S().second ? '' : ', for now'}.`, `Paint the Beige Dome! Walk all the way around it and shoot every grey side. Painted: ${got().length} of ${PANELS}.`, 'Go to the back door of the Dome and press E to type in the code.'][Math.min(3, st())],
      target: () => { const s = S(); if (!s.mesa) return null; if (st() === 0) return s.mesa.pos; if (st() === 1) { const e = K.nearestOf(s.guard, K.standing); return e && K.far(e.pos, 16); } if (st() === 2) { const q = K.nearestOf(s.panels || [], z => !z.done); return q && K.far(around(q.a, 22), 14); } return around(Math.PI, K.DOME_R + 2); }, done: () => st() === 4,
      prompt: () => st() === 0 && S().mesa && K.near(S().mesa.pos, 4.5) ? 'Start the raid' : st() === 3 && K.near(around(Math.PI, K.DOME_R + 2), 5) ? 'Type 1-1-1-1' : null,
      act() {
        if (st() === 0) ask('The raid', 'Everybody came. Two football teams made of stone. The Lamplighters. Bikes, vacuums, fairy lights, and a disco ball on a trolley.\n\nTinker hands you the Un-Snuffer. It hums like a happy bee. "Point the horn at the jar," says Tinker, "and stand back."\n\nCaptain Mesa puts on her hat. "All right, people. We go in LOUD."', 'CHARGE!', () => { F().st = 1; guards(5, 24); X().sfx.boom(); cheer(front(40), 5); K.saveSoon(); });
        else ask('1-1-1-1', 'The door says: “Thank you for being quiet.”\n\nInside, shelf after shelf of jars. Every jar holds a colour. Sunset orange. Bubblegum pink. A very small jar of glitter.\n\nYou point the Un-Snuffer. The megaphone screams, the horn toots, the disco ball spins, and every jar pops open at once. Colour pours out of the Dome and runs down the playa like a river.\n\nOnly the big jar, the one with the Ember, is gone. And the floor is shaking.', 'What is that?', () => { F().st = 4; });
      },
      reward() { prize(50, 'the Beige Dome is a rainbow', 500, 'the raid on the Beige Dome'); },
    },
    mech: {
      day: 'Saturday', title: 'BOSS: The Snuffer Mech', setup() { onMap(); S().mech = buildMech(); S().dots = () => S().mech.won ? [] : [[S().mech.pos, '#ffd23f']]; }, tick(dt) { tickMech(dt); }, end() { K.showBar(''); },
      text: () => { const m = S().mech; return !m || !m.on ? 'Something huge is stomping around in front of the Dome. Go and look.' : m.suck > 0 ? 'The vacuum is on! Run to the side, and don’t get pulled in.' : ['', 'Paint the Snuffer Mech until its armour is full of colour.', 'Get behind it and shoot the glowing tank on its back. It can’t turn while the vacuum is on.', 'Your friends are here! Keep painting, anywhere you like.'][m.ph]; },
      target: () => S().mech && !S().mech.on && !S().mech.won ? S().mech.pos : null, done: () => !!S().mech && S().mech.won,
      reward() { prize(50, 'the Snuffer is broken', 500, 'beat the Snuffer Mech'); later(() => ask('Up, up and away', 'The Snuffer Mech sits down with a long, sad vacuum noise. The cloud of dust clears.\n\nThe Baron is gone, and the tank is empty.\n\n"LOOK!" shouts Captain Mesa. "That’s MY BLIMP!"\n\nHigh above the playa, the Ranger blimp floats away. Somebody has painted it beige. And inside, something small and golden is glowing.', 'After it!', null), 3000); },
    },
    drab: {
      day: 'Saturday', title: 'BOSS: Captain Drab', setup() { onMap(); if (st() === 0) F().got = []; S().blimp = buildBlimp(); S().dots = () => [[st() === 2 && S().ember ? S().ember.pos : S().blimp.pos, st() === 2 ? '#ffa21a' : '#cfc3a8']]; }, tick(dt) { tickDrab(dt); }, end() { K.showBar(''); },
      text: () => { const n = got().length; return st() === 0 ? 'The Baron got away in the Ranger blimp. It’s circling over the playa. Go to the blue light.' : st() === 1 ? `Press V to fly, hold Shift to go fast. Fly through the glowing hoops on the blimp’s tail, about 45 m up. Dodge the beige clouds. Hoops: ${n} of 4.` : 'The Ember is falling! Catch it. If you’re too late, it will be waiting on the ground.'; },
      target: () => { const s = S(); if (!s.blimp || st() === 3) return null; return st() === 2 ? s.ember && s.ember.pos : s.blimp.pos; }, done: () => st() === 3,
      reward() { prize(60, 'you caught the Ember', 600, 'beat Captain Drab', 'firework'); later(() => ask('The Ember', 'It’s warm. It’s no bigger than a plum, and it knows you.\n\nThe blimp sags down onto the playa like a tired balloon. Captain Drab climbs out. "We have now landed," he says, and starts to giggle. The Baron slides down a rope, straight into the arms of Captain Mesa.\n\n"You’re making a mistake," the Baron says quietly. "That jar cracked when we landed. I put ALL the grey in there. You don’t know what you have let out."\n\nBut nobody is listening. They are all looking at the Man.', 'Light the Man', null), 3200); },
    },
    lightman: {
      day: 'Saturday', title: 'Light the Man', setup() { onMap(); if (st() === 0) X().rebuild('man'); if (st() === 1 && !isFinite(X().burnAt('man'))) F().st = 0; const g = S().heart = group(V(0, 35, 2.5), glow(0xffa21a, 10, 0, .8)), h = K.mesh(new THREE.TorusGeometry(3.6, .25, 8, 36), glowy(0xffa21a, 1.6), 0, 0, 0, false); g.add(h); g.visible = false; },
      tick(dt) { const s = S(); s.t = (s.t || 0) + dt; s.heart.visible = st() === 0 && K.dark(); s.heart.rotation.y = s.t; if (st() === 0 && K.dark() && flyThrough(s.heart.position, 6)) { F().st = 1; X().setBurn('man', X().state.time + .13); X().sfx.boom(); cheer(V(0, 0, 0), 10); X().stuntText('The Ember is home!', 'Fly clear. Here it comes!'); K.saveSoon(); } },
      text: () => st() >= 1 ? 'You lit the Man! Find a good spot and watch him burn.' : K.dark() ? 'Everybody is waiting. Press V to fly, and carry the Ember through the golden hoop at the Man’s heart, about 35 m up.' : 'The builders put the Man back together, just for you. Come back after 8 PM to light him. ' + X().skipHint(),
      target: () => V(0, 0, 0), way: () => st() === 0, done: () => st() >= 1 && X().state.time > X().burnAt('man') + .42,
      reward() { X().state.unlocks.ember = true; prize(100, 'you lit the Man', 1000, 'the keeper of the Ember'); cheer(V(0, 0, 0), 16); later(() => ask('It’s yours', 'Seventy thousand people roar at once. The ground shakes with it.\n\nOld Cinder stands next to you with sparks in his beard. "Fifty years I kept that Ember," he says. "It never once burned like that."\n\nHe puts a hand on your wing. "Go on. It’s yours now."\n\nFar away, behind the fire, where nobody is looking, the dust begins to move.', 'Sleep well, Phoenix', () => X().toast('New outfit: Ember Keeper. It’s in your wardrobe (Tab).')), 3500); },
    },
  };
  return M;
}
