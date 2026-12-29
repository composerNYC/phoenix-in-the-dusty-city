// Phoenix in the Dusty City — the story missions (see STORY.md; mission numbers S1…S50 are permanent).
// game.js owns the world. It splices quests() into its QUESTS list, hands this module a context (initStory) and calls a few hooks:
//   update(dt), interact() and prompt() for the E key, addTargets(out,f) from weaponTargets, onGoal(e) from the Stone Cup,
//   chatLine() from rangerChat. Everything that must survive a reload lives in state.story (defaults()).
// Wave 1 = Thursday: S2 Join the match, S3 the camp crew, S4 Tinker's paint range, S6 the Ember Ceremony, S7 Get away, S8 the first sleep (dream).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { lamp } from './gfx/lamps.js?v=7';
import { SAFE } from './gfx/look.js?v=8';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function defaults() { return { goal: false, met: false, range: 0, hits: 0, ember: 0, caught: false, away: false, tipT: 0, tips: 0, dreamt: false }; }
const S = () => X.state.story;
const hour = () => ((X.state.time % 24) + 24) % 24;
const dark = () => { const h = hour(); return h >= 20 || h < 5; };

// ================= the cast =================
const cast = {};            // juniper, tinker, cinder: { c (character), pos, name, line, lineT }
let dog = null;             // Biscuit
let ember = null;           // the Ember on its plinth beside the Man
const range = { line: null, targets: [], built: false };
const seq = { on: false, t: 0, step: 0 };   // the Ember Ceremony, scripted

function person(id, name, pos, outfit, faceTo) {
  // cull:false keeps the parts separate: the merged-mesh path drops the head on these hand-dressed characters
  const c = X.makeCharacter(Object.assign({ mask: false, cull: false }, outfit));
  c.g.position.copy(pos); c.g.rotation.y = Math.atan2(faceTo.x - pos.x, faceTo.z - pos.z); X.scene.add(c.g);
  cast[id] = { c, pos: c.g.position, name, home: c.g.rotation.y, sayT: 0 };
  return cast[id];
}
function say(who, line) {
  const p = cast[who]; if (!p) return;
  if (p.bubble) { p.c.g.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); }
  const b = X.makeBubble(line); b.position.y = 3.1; p.c.g.add(b); p.bubble = b; p.sayT = 4;
}

// Biscuit: a small sandy dog in tiny cyan goggles, built from boxes like the camp props
function buildDog(at) {
  const g = new THREE.Group(), fur = X.mat(0xd9a35a, { roughness: .85 }), dark = X.mat(0x5a3a22, { roughness: .8 }), lens = X.neon(0x46f1ff);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  box(.34, .3, .62, fur, 0, .42, 0);                                   // body
  const head = new THREE.Group(); head.position.set(0, .66, .36); g.add(head);
  const hb = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; head.add(o); return o; };
  hb(.3, .28, .3, fur, 0, 0, 0); hb(.18, .14, .16, fur, 0, -.05, .2); hb(.07, .06, .05, dark, 0, -.01, .29);
  hb(.08, .16, .06, dark, -.12, .17, -.04).rotation.z = .3; hb(.08, .16, .06, dark, .12, .17, -.04).rotation.z = -.3;
  hb(.32, .04, .03, dark, 0, .06, .15); hb(.09, .07, .02, lens, -.07, .06, .165); hb(.09, .07, .02, lens, .07, .06, .165);
  const legs = []; for (const [x, z] of [[-.11, .22], [.11, .22], [-.11, -.22], [.11, -.22]]) { const p = new THREE.Group(); p.position.set(x, .3, z); g.add(p); const l = new THREE.Mesh(new THREE.BoxGeometry(.09, .3, .09), fur); l.position.y = -.15; l.castShadow = true; p.add(l); legs.push(p); }
  const tail = new THREE.Group(); tail.position.set(0, .52, -.31); g.add(tail); const tl = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .26), fur); tl.position.z = -.12; tl.rotation.x = -.5; tail.add(tl);
  g.position.copy(at); X.scene.add(g);
  return { g, head, legs, tail, pos: g.position, heading: 0, speed: 0, target: at.clone(), wait: 0, wag: 0, barkT: 0, sniffT: 0, sniff: false, riding: false };
}
// Biscuit comes along (REVIEW 64): "E Pet Biscuit" at camp and he follows Phoenix everywhere (state.story.dog = 'with');
// at camp, E again sends him home. He trots behind (up to 12 m/s), pops up behind Phoenix when left more than 60 m behind,
// rides a bike's rear rack or an art car's deck, stays out of cars and aircraft, and waits during the Ember Ceremony.
// Within 80 m of a secret nobody has found yet (eggs.js) he wags hard and barks: the hint system.
const dogWith = () => S().dog === 'with';
const _dv = new THREE.Vector3();
function dogSeat() { // where Biscuit rides: 'hide' (cars, aircraft), a world point (bike rack, art car deck) or null (on foot)
  const P = X.P, v = P.vehicle;
  if (P.ride) return 'hide';
  if (!v) return null;
  if (v.kind === 'bike') return v.g.localToWorld(_dv.set(0, .8, -.85));
  if (v.kind === 'art') return v.g.localToWorld(_dv.set(-1.3, v.deck || 2, (v.seat ? v.seat[2] : 0) - 1.6));
  return 'hide';
}
function bark(n) { if (!X.sfx.tone) return; for (let i = 0; i < (n || 2); i++) { X.sfx.tone(620 - i * 40, .06, 'square', .05); setTimeout(() => X.sfx.tone(560 - i * 40, .07, 'square', .05), 110 + i * 240); } }
function dogBubble(text) {
  const d = dog; if (d.bubble) { d.g.remove(d.bubble); d.bubble.material.map.dispose(); d.bubble.material.dispose(); }
  const b = X.makeBubble(text); b.position.y = 1.5; b.scale.multiplyScalar(.6); d.g.add(b); d.bubble = b; d.bubbleT = 2.5;
}
function updateDog(dt) {
  if (!dog) return; const d = dog, f = X.focusPos(), camp = X.CAMP, P = X.P;
  const t = performance.now() / 1000;
  if (d.bubble && (d.bubbleT -= dt) <= 0) { d.g.remove(d.bubble); d.bubble.material.map.dispose(); d.bubble.material.dispose(); d.bubble = null; }
  const follow = dogWith();
  // the nose: twice a second, is a secret close?
  if ((d.sniffT -= dt) <= 0) { d.sniffT = .5; const was = d.sniff; d.sniff = follow && !!(X.eggNear && X.eggNear(d.pos, 80));
    if (d.sniff && !was && (d.hintCd || 0) < t) { d.hintCd = t + 45; d.barkT = .3; X.floatText('Biscuit sniffs the air and wags like crazy. Something secret is close!'); } }
  let near = false, want = 0;
  if (follow && !seq.on) {
    const seat = dogSeat();
    d.g.visible = seat !== 'hide';
    if (seat === 'hide') { d.riding = 'hide'; return; }
    if (seat) { // riding along
      d.riding = true; d.pos.copy(seat); d.heading = P.vehicle.heading; d.g.rotation.set(0, d.heading, 0); d.speed = 0;
      for (const l of d.legs) l.rotation.x = 0; d.head.rotation.y = Math.sin(t * .7) * .5;
      d.tail.rotation.y = Math.sin(t * (d.sniff ? 24 : 12)) * .6; dogBarks(dt); return;
    }
    const h = P.heading, tx = f.x - Math.sin(h) * 2.4 + Math.cos(h) * .9, tz = f.z - Math.cos(h) * 2.4 - Math.sin(h) * .9;
    const far = Math.hypot(f.x - d.pos.x, f.z - d.pos.z);
    if (d.riding || far > 60) { // hopped off, or left behind: pop up behind Phoenix
      d.pos.set(tx, 0, tz); if (X.collide) X.collide(d.pos, .3, true); d.speed = 0; d.heading = h;
      if (d.riding !== true) for (let i = 0; i < 6; i++) X.emitPuff(d.pos.x, d.pos.z, .7, .35);
      d.riding = false;
    }
    if (far > 3) d.target.set(tx, 0, tz); else d.target.copy(d.pos);
    want = Math.min(12, Math.hypot(d.target.x - d.pos.x, d.target.z - d.pos.z) * 2.5);
    near = true;
  } else {
    d.g.visible = true; d.riding = false;
    if (!follow && d2(d.pos, camp) > 60) { d.pos.set(camp.x - 1.5, 0, camp.z + 1.5); d.target.copy(d.pos); }
    near = !follow && d2(f, camp) < 30 && !P.vehicle && !P.flying;
    if (near) { // trot to Phoenix's side and stay there
      const dx = f.x - d.pos.x, dz = f.z - d.pos.z, dist = Math.hypot(dx, dz);
      if (dist > 2.4) d.target.set(f.x - dx / dist * 1.8, 0, f.z - dz / dist * 1.8); else d.target.copy(d.pos);
    } else if (!follow && (d.wait -= dt) <= 0) { d.wait = R(3, 7); d.target.set(camp.x + R(-7, 7), 0, camp.z + R(-7, 7)); }
    else if (follow) d.target.copy(d.pos); // the ceremony: sit and watch
    const td0 = Math.hypot(d.target.x - d.pos.x, d.target.z - d.pos.z);
    want = td0 > .4 ? Math.min(near ? 6 : 2.2, td0 * 2) : 0;
  }
  const tx = d.target.x - d.pos.x, tz = d.target.z - d.pos.z, td = Math.hypot(tx, tz);
  if (td <= .4) want = 0;
  d.speed = lerp(d.speed, want, Math.min(1, dt * 6));
  if (td > .4) { const hh = Math.atan2(tx, tz); let dh = hh - d.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); d.heading += dh * Math.min(1, dt * 8); }
  d.pos.x += Math.sin(d.heading) * d.speed * dt; d.pos.z += Math.cos(d.heading) * d.speed * dt;
  if (follow && X.collide) X.collide(d.pos, .3, true);
  d.g.rotation.set(0, d.heading, 0);
  const run = Math.min(1, d.speed / 3), sw = run * Math.sin(t * (d.speed > 6 ? 20 : 14)) * .7;
  d.legs[0].rotation.x = d.legs[3].rotation.x = sw; d.legs[1].rotation.x = d.legs[2].rotation.x = -sw;
  d.wag = d.sniff ? 1.4 : near ? 1 : .35; d.tail.rotation.y = Math.sin(t * (d.sniff ? 24 : near ? 16 : 6)) * .6 * Math.min(1, d.wag);
  d.head.rotation.y = near && d.speed < .5 ? clamp(Math.atan2(f.x - d.pos.x, f.z - d.pos.z) - d.heading, -.8, .8) : 0;
  d.pos.y = (X.groundHeight ? X.groundHeight(d.pos.x, d.pos.z) : 0) + Math.abs(Math.sin(t * 14)) * .03 * Math.min(1, d.speed / 2);
  if (follow) dogBarks(dt);
  else if (near && (d.barkT -= dt) <= 0) { d.barkT = R(9, 16); bark(2); }
}
function dogBarks(dt) { // following: an easy bark now and then, a lot more when a secret is close
  const d = dog; if ((d.barkT -= dt) > 0) return;
  d.barkT = d.sniff ? R(3, 5.5) : R(14, 26); bark(d.sniff ? 3 : 1);
  if (d.sniff && Math.random() < .5) dogBubble(Math.random() < .5 ? 'Woof!' : 'Arf arf!');
}
function nearDog() {
  if (!dog || !dog.g.visible || seq.on) return null; const P = X.P;
  if (P.vehicle || P.flying || P.sky || P.ride || P.hidden) return null;
  if (X.inHomeTent()) return null;   // inside Phoenix's tent mansion, E is for sleeping and drinking
  if (!dogWith()) return d2(dog.pos, P.pos) < 2.2 ? 'pet' : null;
  // following: only at camp, and only while Phoenix looks at him, so he never steals E from bikes, shops and friends
  const dd = d2(dog.pos, P.pos); if (dd > 3.4 || d2(P.pos, X.CAMP) > 40) return null;
  let a = Math.atan2(dog.pos.x - P.pos.x, dog.pos.z - P.pos.z) - P.heading; a = Math.atan2(Math.sin(a), Math.cos(a));
  return dd < 1.6 || Math.abs(a) < .8 ? 'home' : null;
}
function dogInteract(what) {
  if (what === 'pet') {
    S().dog = 'with'; X.toast('Biscuit wants to come along! He follows you everywhere now. At camp, press E beside him to send him home.');
    dogBubble('Woof!'); bark(2); dog.barkT = R(8, 14); X.oneShot && X.oneShot(X.player, 'Interact', .8);
  } else { S().dog = null; X.toast('Biscuit trots back to his spot at camp.'); dogBubble('Arf.'); bark(1); dog.wait = 0; }
}

// ================= S4: Tinker's paint range, along Dune street beside camp =================
// stage 1: five standing cardboard Rangers · stage 2: two far ones (shoot from the line) · stage 3: three sliding ones
const RANGE_H = 7.25, RANGE_R = 380;
function cutoutTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 224; const g = c.getContext('2d');
  g.fillStyle = '#c9a878'; g.fillRect(0, 0, 128, 224);
  g.fillStyle = '#8a7a4a'; g.fillRect(24, 70, 80, 124); g.fillStyle = '#ffa21a'; g.fillRect(24, 112, 80, 9);   // khaki vest, orange band
  g.fillStyle = '#f0d0b8'; g.beginPath(); g.arc(64, 46, 26, 0, TAU); g.fill();
  g.fillStyle = '#6b5a32'; g.fillRect(28, 16, 72, 12); g.fillRect(42, 4, 44, 16);                                     // ranger hat
  g.fillStyle = '#2a1a0e'; g.fillRect(52, 42, 6, 6); g.fillRect(70, 42, 6, 6); g.fillRect(54, 58, 20, 4);
  g.fillStyle = '#fff2c0'; g.font = '900 30px Rubik, system-ui'; g.textAlign = 'center'; g.fillText('R', 64, 166);
  g.strokeStyle = '#6b4f3a'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 218);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildRange() {
  const board = new THREE.MeshStandardMaterial({ map: cutoutTex(), roughness: .9, side: THREE.DoubleSide });
  const postM = X.mat(0x4a3b2e, { roughness: .9 }), paintM = X.mat(0xff4fa8, { roughness: .6 });
  range.line = X.clockPos(RANGE_H, RANGE_R);
  // the firing line: a painted plank across the street and two little flags
  const along = X.clockPos(RANGE_H + .01, RANGE_R).sub(range.line).normalize();
  const line = new THREE.Mesh(new THREE.BoxGeometry(5, .05, .25), paintM); line.position.copy(range.line).setY(.03);
  line.rotation.y = Math.atan2(along.x, along.z) + Math.PI / 2; X.scene.add(line);
  // [hour, kind]: still (stage 1), far (stage 2), slide (stage 3); 1 hour ≈ 199 m along Dune at this radius
  const plan = [[7.30, 1], [7.315, 1], [7.33, 1], [7.345, 1], [7.36, 1], [7.40, 2], [7.43, 2], [7.38, 3], [7.4, 3], [7.42, 3]];
  plan.forEach(([h, stage], i) => {
    const off = (i % 2 ? 1 : -1) * (stage === 2 ? 0 : 1.6);
    const p = X.clockPos(h, RANGE_R + off);
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(range.line.x - p.x, range.line.z - p.z);
    const piv = new THREE.Group(); g.add(piv);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, .06), board); b.position.y = 1.15; b.castShadow = true; piv.add(b);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.1, .3, .1), postM); post.position.y = .15; g.add(post);
    g.visible = false; X.scene.add(g);
    const t = { g, piv, stage, base: h, off, pos: new THREE.Vector3(p.x, .2, p.z), up: false, k: 0, ph: R(0, TAU) };
    t.ref = { ecTarget: { hit: hh => rangeHit(t, hh) } };
    range.targets.push(t);
  });
  range.built = true;
}
function rangeStage() { return S().range; }
function rangeNeed(st) { return st === 1 ? 5 : st === 2 ? 2 : st === 3 ? 3 : 0; }
function startRangeStage(st) {
  S().range = st; S().hits = 0;
  for (const id of ['voidkey', 'splatter']) if (X.state.weapons.includes(id)) X.ensureAmmo(id, 90); // Tinker keeps your blaster topped up
  for (const t of range.targets) { t.up = t.stage === st; if (t.up) t.k = 0; }
  const msg = st === 1 ? 'Five cardboard Rangers. Splash them all. Left mouse fires, R reloads. Paint’s on me today.'
    : st === 2 ? 'Long shots! Stay behind the pink line and hold the right mouse button to aim. Paint drops on the way, so aim a little above them. The far ones only count from the line.'
      : 'Moving targets. Lead them a little: aim where they’re going, not where they are.';
  say('tinker', st === 1 ? 'Show me what you got!' : st === 2 ? 'Now the far ones!' : 'Last round: movers!');
  X.toast(`Tinker: "${msg}"`);
}
function rangeHit(t, h) {
  if (!t.up || !h.direct || X.state.quest !== X.questIdx('range')) return;
  if (t.stage === 2 && d2(X.P.pos, range.line) > 7) { X.floatText('Too close! Shoot from behind the pink line.'); return; }
  t.up = false; S().hits++; X.sfx.tone && X.sfx.tone(980, .08, 'triangle', .1);
  const need = rangeNeed(t.stage);
  X.floatText(`Target ${S().hits} of ${need}`);
  if (S().hits >= need) {
    if (t.stage < 3) { range.next = t.stage + 1; setTimeout(() => { if (range.next === t.stage + 1 && S().range === t.stage && X.state.quest === X.questIdx('range')) startRangeStage(t.stage + 1); range.next = 0; }, 1200); }
    else { S().range = 4; for (const q of range.targets) q.up = false; }
  }
}
// after a reload (or a new game) the cardboard targets are module state: put up the ones this stage still needs
function syncRange() {
  const st = rangeStage(), need = rangeNeed(st);
  for (const t of range.targets) if (t.up && t.stage !== st) t.up = false;
  if (!need || range.next) return;
  if (S().hits >= need) { if (st < 3) startRangeStage(st + 1); else { S().range = 4; } return; }
  let up = range.targets.filter(t => t.up).length;
  for (const t of range.targets) if (t.stage === st && !t.up && up < need - S().hits) { t.up = true; t.k = 0; up++; }
}
export function practising() { return !!X && X.state.quest === X.questIdx('range') && rangeStage() >= 1 && rangeStage() <= 3 && !!range.line && d2(X.P.pos, range.line) < 160; }
function updateRange(dt) {
  if (!range.built) return;
  const on = X.state.quest === X.questIdx('range'), near = d2(X.P.pos, range.line) < 160;
  if (on) syncRange();
  range.clock = (range.clock || 0) + dt; const t0 = range.clock;
  for (const t of range.targets) {
    t.g.visible = on && near && (t.up || t.k > .02);
    if (!t.g.visible) continue;
    t.k = clamp(t.k + (t.up ? dt * 6 : -dt * 4), 0, 1); t.piv.rotation.x = (1 - t.k) * -1.5;
    if (t.stage === 3) { // slide back and forth along the street
      const h = t.base + Math.sin(t0 * .8 + t.ph) * .025; const p = X.clockPos(h, RANGE_R + t.off);
      t.g.position.set(p.x, 0, p.z); t.pos.set(p.x, .2, p.z);
    }
  }
}

// ================= S6: the Ember, beside the Man =================
function buildEmber(at) {
  const g = new THREE.Group(); g.position.copy(at);
  const stone = X.mat(0x5a4a3c, { roughness: .9 }), wood = X.mat(0x7a5232, { roughness: .8 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.55, .75, 1.1, 8), stone); plinth.position.y = .55; plinth.castShadow = true; g.add(plinth);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.6, .35, .25, 12, 1, true), wood); bowl.position.y = 1.22; g.add(bowl);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 1), new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff7a1f, emissiveIntensity: 3, roughness: .3 }));
  core.position.y = 1.5; g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0xff9a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(2.2); halo.position.y = 1.5; g.add(halo);
  const light = lamp(0xff8a3a, 0, 14, 1.6); light.position.y = 1.7; g.add(light);
  X.scene.add(g);
  return { g, core, halo, light, pos: g.position, flare: 0, gone: false };
}
function potty(p) {
  const PR = X.PR; if (!PR || !PR.buildPorta || !X.compactProp) return;
  const rot = Math.atan2(-p.x, -p.z), b0 = PR.buildPorta(), b = X.compactProp(b0, [b0.door]);   // door faces the Man
  b.g.position.set(p.x, 0, p.z); b.g.rotation.y = rot; X.scene.add(b.g); X.obstacles.push({ x: p.x, z: p.z, r: .9 });
  X.RG.hides.push({ b, pos: new THREE.Vector3(p.x, 0, p.z), front: new THREE.Vector3(p.x + Math.sin(rot) * 1.4, 0, p.z + Math.cos(rot) * 1.4), door: 0, want: 0, occ: false });
}
function updateEmber(dt) {
  if (!ember) return; ember.clock = (ember.clock || 0) + dt; const t = ember.clock;
  const gone = S().ember >= 1 && !seq.on;
  ember.core.visible = ember.halo.visible = !gone && !ember.gone;
  if (!ember.core.visible) { ember.light.intensity = 0; return; }
  ember.flare = Math.max(0, ember.flare - dt * .5);
  const pulse = 1 + Math.sin(t * 3) * .08 + Math.sin(t * 7.3) * .04 + ember.flare * 1.6;
  ember.core.scale.setScalar(pulse); ember.core.rotation.y += dt * .8;
  ember.halo.scale.setScalar(2.2 * pulse + ember.flare * 3);
  ember.halo.material.color.setHex(ember.flare > .3 ? 0xffd23f : 0xff9a2a);
  ember.light.intensity = (2 + X.night * 6) * pulse;
}
function ceremonyStart() {
  X.modal('The Ember Ceremony', 'Old Cinder lifts the Ember out of its bowl. It hums like a tiny sun. "Every year the Man waits for this spark, and every year a Phoenix wakes it. Touch it with your wing, little bird, and it will be ready for Saturday."', 'Touch the Ember', () => {
    seq.on = true; seq.t = 0; seq.step = 0;
    X.P.heading = Math.atan2(ember.pos.x - X.P.pos.x, ember.pos.z - X.P.pos.z); X.player.g.rotation.y = X.P.heading;
    X.oneShot(X.player, 'Interact', 1.2);
  });
}
function updateCeremony(dt) {
  if (!seq.on) return; seq.t += dt;
  const at = ember.pos;
  if (seq.step === 0 && seq.t > .5) { seq.step = 1; ember.flare = 1; X.sfx.chime(); X.stuntText('The Ember wakes', 'It flares gold under your wing.'); say('cinder', 'Beautiful!'); }
  if (seq.step === 1 && seq.t > 2.4) { seq.step = 2; X.sfx.whoosh && X.sfx.whoosh(0); }
  if (seq.step === 2) { // the light stutters, and grey dust rolls in low across the plaza
    ember.light.intensity *= .24 + .76 * SAFE.wave(seq.t, 2);   // it gutters twice a second, it does not strobe
    for (let i = 0; i < 6; i++) X.emitPuff(at.x + R(-6, 6), at.z + R(-6, 6), R(1.4, 2.6), .6);
    if (seq.t > 3.6) { seq.step = 3; ember.gone = true; X.W.shake = Math.max(X.W.shake, .8);
      for (let i = 0; i < 40; i++) X.emitPuff(at.x + R(-2, 2), at.z + R(-2, 2), R(1.6, 3), .75);
      X.stuntText('The Ember is gone!', 'Snatched away in a puff of grey dust.'); say('cinder', 'The Ember! Where…?'); }
  }
  if (seq.step === 3 && seq.t > 5.6) {
    seq.step = 4;
    X.modal('Stop, thief!', 'The dust settles. The bowl is empty. A hundred people turn around, and in the dark there is only one thing still glowing: your wings.\n\nA radio crackles. "This is Captain Mesa. Bird-person by the Man, do not move!"\n\nRangers are running in from every side.', 'Run!', () => {
      seq.on = false; S().ember = 1; S().tipT = 0; S().tips = 0;
      const RG = X.RG; RG.lastSeen.copy(X.P.pos); RG.everSeen = true; RG.seenT = 0;
      X.setWanted(2.3);
      // three Rangers come running from 25–35 m out
      const list = RG.list.filter(r => r.g && !r.fx).sort((a, b) => d2(a.pos, X.P.pos) - d2(b.pos, X.P.pos)).slice(0, 3);
      list.forEach((r, i) => { const a = X.P.heading + Math.PI + (i - 1) * 1.1, d = R(25, 35); r.pos.set(X.P.pos.x + Math.sin(a) * d, 0, X.P.pos.z + Math.cos(a) * d); X.collide(r.pos, .5); r.st = 'chase'; r.sus = 1; r.stT = 0; r.g.visible = true; });
      X.toast('Ranger radio: "Bird-person spotted! Moving in."');
    });
  }
}

// ================= S7: get away — the escape tips come one at a time =================
const TIPS = [
  'Tip: dance (G) in the middle of a crowd. Rangers can barely see you there.',
  'Tip: duck into a porta-potty (E). Make sure no Ranger sees you go in.',
  'Tip: a free costume closet (E) gets you a new look and knocks off a star.',
];
function updateGetaway(dt) {
  if (X.state.quest !== X.questIdx('getaway') || S().ember < 1 || X.wantedStars() <= 0) return;
  S().tipT -= dt;
  if (S().tipT <= 0 && S().tips < TIPS.length) { X.toast(TIPS[S().tips]); S().tips++; S().tipT = 18; }
}
export function chatLine() {
  if (!X || X.state.quest !== X.questIdx('getaway')) return null;
  S().caught = true;
  return 'Captain Mesa herself is waiting at the outpost: tall, sunburnt, a clipboard full of complaints about glitter. "The Ember is missing, and you were the one glowing next to it. That looks bad, bird." She studies your wings for a long moment. "But thieves don’t usually stand there looking shocked. Go. I’ll be watching you."';
}

// ================= missions (spliced into QUESTS by game.js) =================
export function quests() {
  return {
    match: { id: 'match', day: 'Thursday', title: 'Score a goal',
      text: () => 'Run into the stone ball to push it. Get it into either goal.',
      target: () => X.ballPos ? X.ballPos() : X.STADIUM.pos, done: () => S().goal,
      reward() { X.addKarma(15); X.toast('Pebble, the stone bookie, rolls up the touchline: "Not bad, kid. Come back Saturday. Big money match." Now go find your camp.'); } },
    range: { id: 'range', day: 'Thursday', title: 'Target practice with Tinker',
      text: () => { const st = rangeStage(); if (!st) return 'Go to Tinker, next to your camp, and press E to talk.'; const n = rangeNeed(st);
        return st === 1 ? `Shoot the cardboard Rangers with the left mouse button. Hit: ${S().hits} of ${n}.` : st === 2 ? `Stand behind the pink line and shoot the 2 far targets. Hold the right mouse button and aim a little above them. Hit: ${S().hits} of ${n}.` : `Shoot the moving targets. Aim a little ahead of them. Hit: ${S().hits} of ${n}.`; },
      target: () => { const st = rangeStage(); if (!st || !range.built) return cast.tinker && cast.tinker.pos; const t = range.targets.find(q => q.up); return t ? t.pos : range.line; },
      way: () => !rangeStage() || d2(X.P.pos, range.line) > 90, // at the range, stay put: don't send Phoenix to the targets
      done: () => S().range >= 4,
      reward() { X.addKarma(15); X.giveWeapon('kazoo');
        setTimeout(() => X.toast('Tinker: "Not bad! Take my Kazoo Derringer. Two barrels, two kazoos: anyone you hit has to do a little dance. Old Cinder wants you at the Man after dark, by the way."'), 2400); } },
    ceremony: { id: 'ceremony', day: 'Thursday', title: 'Go to the Ember Ceremony',
      text: () => S().ember >= 1 || seq.on ? 'Watch the Ember…' : dark() ? 'Go to Old Cinder, next to the giant statue, and press E to talk.' : 'Meet Old Cinder next to the giant statue after 8 PM. ' + X.skipHint(),
      target: () => cast.cinder && cast.cinder.pos, done: () => S().ember >= 1 && !seq.on },
    getaway: { id: 'getaway', day: 'Thursday', title: 'Escape the Rangers',
      text: () => 'Run until the Rangers can’t see you. Then go to the porta-potty at the blue light, press E to hide, and wait until your stars are gone.',
      target: () => { const f = X.focusPos(); let best = null, bd = 1e9; for (const h of X.RG.hides || []) { if (h.occ) continue; const p = h.pos || (h.g && h.g.position); if (!p) continue; const d = d2(p, f); if (d < bd) { bd = d; best = p; } } return best; },
      done: () => S().ember >= 1 && X.wantedStars() <= 0,
      reward() {
        S().away = !S().caught;
        if (!S().caught) { X.addKarma(20, 'first getaway'); X.earn && X.earn(150, 'got away from the Ember chase'); X.stuntText('You got away!', 'The Rangers lost your trail.'); }
        setTimeout(() => X.modal('A call from camp', 'Your phone buzzes. It’s Juniper.\n\n"Phoenix! The whole city is talking about the Ember. Some people are saying you took it." A pause. "We don’t believe that for a second. Tinker doesn’t, Biscuit definitely doesn’t. But we’re going to have to prove it. Tomorrow we follow the grey dust, wherever it went."', 'Tomorrow, then', null), S().caught ? 400 : 2600);
      } },
  };
}

// ================= S8: sleep at camp — the first night's sleep after the getaway brings a dream =================
export function sleepDream() {
  if (!X || S().dreamt) return false;
  const gi = X.questIdx('getaway'); if (gi < 0 || X.state.quest <= gi) return false;
  S().dreamt = true; X.addKarma(10, 'a good night’s sleep');
  X.modal('A strange dream', 'Before you drifted off, Juniper poked her head into the tent: "We believe you, Phoenix. Now let’s prove it."\n\nThen the dream. The playa is upside down and the Man is made of jelly. An old radio with a very fine moustache of wire trots past on four brass legs, turns its own dial and whispers:\n\n"Follow the grey."\n\nYou wake up with grey dust on your pillow.', 'Wake up', null);
  return true;
}

// ================= hooks =================
export function initStory(ctx) {
  X = ctx; if (!X.state.story) X.state.story = defaults();
  const camp = X.CAMP;
  const jPos = X.clockPos(7.205, 373), tPos = X.clockPos(RANGE_H - .012, RANGE_R - 2.5);
  person('juniper', 'Juniper', jPos, { kind: 'rogue', body: 0x7be0a0, cape: 0xffd23f, hat: 0x3fae6a, neon: 0xffd23f }, X.clockPos(7.205, 395));
  person('tinker', 'Tinker', tPos, { kind: 'barbarian', body: 0xff9a3a, cape: 0x2ec4b6, hat: 0xffd23f, neon: 0x46f1ff }, X.clockPos(RANGE_H + .05, RANGE_R));
  // beside the Man, between the 6:00 ramp up its base and the diagonal stairs (the ramps run up the 12/3/6/9 o'clock faces)
  const cAt = X.clockPos(6.42, 22.5);
  person('cinder', 'Old Cinder', cAt, { kind: 'mage', body: 0xb0482a, cape: 0xff6a2a, hat: 0xffb020, neon: 0xff7a1f }, X.clockPos(6.42, 60));
  ember = buildEmber(X.clockPos(6.62, 20.5));
  // two porta-potties out on the playa between the Man and camp, so the getaway's first blue light is a short run (the city's nearest are 258 m out)
  for (const h of [6.9, 6.96]) potty(X.clockPos(h, 70));
  dog = buildDog(camp.clone().add(new THREE.Vector3(-1.5, 0, 1.5)));
  buildRange();
}

export function update(dt) {
  if (!X) return;
  const f = X.P.pos;
  for (const id in cast) {
    const p = cast[id], d = d2(p.pos, f);
    p.c.g.visible = d < 220;
    if (d < 90) X.animPerson(p.c, 'idle', dt, 0);
    // turn to face Phoenix when close, back to the usual spot otherwise
    const want = d < 7 ? Math.atan2(f.x - p.pos.x, f.z - p.pos.z) : p.home; let dh = want - p.c.g.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); p.c.g.rotation.y += dh * Math.min(1, dt * 5);
    if (p.bubble && (p.sayT -= dt) <= 0) { p.c.g.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); p.bubble = null; }
  }
  updateDog(dt); updateRange(dt); updateEmber(dt); updateCeremony(dt); updateGetaway(dt);
}

export function addTargets(out, f) {
  if (!X || !range.built || X.state.quest !== X.questIdx('range')) return;
  for (const t of range.targets) if (t.up && t.k > .6 && t.pos.distanceTo(f) < 140) out.push({ pos: t.pos, r: .55, h: 1.9, ref: t.ref });
}

export function onGoal(e) { if (X && e && e.byPhoenix) S().goal = true; }

function talk(id) {
  const q = X.state.quest;
  if (id === 'tinker') {
    if (q === X.questIdx('range') && !rangeStage()) { if (!X.state.weapons.length) X.giveWeapon('voidkey'); startRangeStage(1); return; }
    if (q === X.questIdx('range')) { X.toast('Tinker: "Keep going, you’re doing great!"'); return; }
    say('tinker', q < X.questIdx('range') ? 'Building a range! Come back soon.' : 'Kazoo treating you well?'); return;
  }
  if (id === 'juniper') { say('juniper', q <= X.questIdx('camp') ? 'Welcome home!' : S().ember ? 'We believe you, Phoenix.' : 'Go, explore! Be back by dark.'); return; }
  if (id === 'cinder') {
    if (q === X.questIdx('ceremony') && !seq.on && !S().ember) { if (!dark()) { say('cinder', 'After dark, little bird.'); X.toast('Old Cinder: "The Ember only wakes at night. Come back after 8 PM." ' + X.skipHint()); return; } ceremonyStart(); return; }
    say('cinder', S().ember ? 'Find it, little bird.' : 'Saturday, the Man burns!'); return;
  }
}
function nearCast() { if (!X) return null; const f = X.P.pos; for (const id in cast) if (d2(cast[id].pos, f) < 3.4) return id; return null; }
export function interact() { const id = nearCast(); if (id && !seq.on) { talk(id); return true; } const dw = nearDog(); if (dw) { dogInteract(dw); return true; } return false; }
export function prompt() {
  const id = nearCast(); if (!id || seq.on) { const dw = nearDog(); return dw === 'pet' ? '<kbd>E</kbd>Pet Biscuit' : dw === 'home' ? '<kbd>E</kbd>Send Biscuit home' : null; }
  if (id === 'cinder' && X.state.quest === X.questIdx('ceremony') && !S().ember && dark()) return '<kbd>E</kbd>Join the Ember Ceremony';
  if (id === 'tinker' && X.state.quest === X.questIdx('range') && !rangeStage()) return '<kbd>E</kbd>Try Tinker’s paint range';
  return `<kbd>E</kbd>Talk to ${cast[id].name}`;
}

// S3: the camp crew says hello (called from the camp mission's reward)
export function campWelcome() {
  S().met = true; say('juniper', 'PHOENIX!');
  X.modal('Camp Lost Unicorn', 'Juniper spots you first and nearly knocks you over with a hug. "You made it!"\n\nTinker, the camp’s builder, hands you a pair of dust goggles with hand-soldered hinges. "For the storms. And come see my paint range on Dune street, it’s right over there."\n\nBiscuit, the camp dog, is wearing tiny goggles of his own and is very interested in your tail feathers.\n\n"Old Cinder has been asking for you all day," Juniper says. "The Ember Ceremony is tonight at the Man."', 'Home sweet home', null);
}
export function castPos(id) { return cast[id] && cast[id].pos; }   // friday.js talks to the crew too
// S5: the last gift brings the first rumour
export const GIFT_RUMOUR = 'Gifting complete. The last burner leans in: "Saw some folks in grey jumpsuits handing out beige stickers by the Man. Weird vibe." Then a hug and a sticker that says DUST IS LOVE.';
export const _dog = () => dog;   // tests
