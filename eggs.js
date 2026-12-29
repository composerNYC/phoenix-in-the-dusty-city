// Phoenix in the Dusty City — Secrets (REVIEW 63): 18 easter eggs, the phone's Secrets tab and the All-Knowing Owl.
// Found flags live in state.story.eggs = { found:{id:1}, ducks:[bool×12], tier, words:[], making } (state.story is saved
// whole, so the save format does not change). Everything here uses Math.random, never the seeded rnd(), and adds no lights.
// Hooks in game.js: initEggs(ctx) at boot, update(dt) each frame, prompt()/interact() for the E key, onHorn() inside horn(),
// onKey(code) on key-down edges, renderTab() for the phone's Secrets tab, places() for the map, nearUnfound() for Biscuit.
// Hooks elsewhere: nightburn.js calls X.onSkyWrite(text) when a message is committed, playa.js X.onPiano(i) when a key sounds.
// The Picture Palace (cinema.js) and Fort Confetti (fort.js) are optional: they are reached through ctx getters X.CIN / X.FT.
// Without them the ducks, the Owl and a stand-in Hangar 51 still stand where those places will be (positions from their
// local frames), and the cinema-only secret (Best Seat) waits until X.CIN exists.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const V = (x, y, z) => new THREE.Vector3(x, y || 0, z);
const hour = () => ((X.state.time % 24) + 24) % 24;
const dark = () => { const h = hour(); return h >= 20 || h < 5; };
const money = n => '$' + n.toLocaleString('en-US');
let clock = 0, settled = false;   // clock: play seconds (stops while paused)
const onFoot = () => { const P = X.P; return !P.vehicle && !P.flying && !P.sky && !P.ride && !P.hidden; };

// ======================================================================= places and local frames
// local frame: p = clockPos(h, r), rot = atan2(-p.x, -p.z), local +Z looks at the Man
function frameAt(h, r) { const p = X.clockPos(h, r), rot = Math.atan2(-p.x, -p.z); return { p, rot, c: Math.cos(rot), s: Math.sin(rot) }; }
function at(F, lx, lz, y) { return V(F.p.x + lx * F.c + lz * F.s, y, F.p.z - lx * F.s + lz * F.c); }
let CINF, FORTF, DUCKF, BONESF;            // Picture Palace, Fort Confetti, the Duck, the Boneyard
let WHALE, HENGE, PIANO, CORNER, TENTP, CLOUD, OUTPOST, CHAIR;
let fakeCin = null;   // tests only (_dbg.fakeCinema)
const cin = () => { if (fakeCin) return fakeCin; try { return X.CIN || null; } catch (_) { return null; } };
const fort = () => { try { return X.FT || null; } catch (_) { return null; } };
function fortAt(lx, lz, y) { const F = fort(); if (F && F.local) { try { const w = F.local(lx, lz); if (w) return V(w.x, y, w.z); } catch (_) { } } return at(FORTF, lx, lz, y); }
const crudeAt = () => (X.CR && X.CR._dbg && X.CR._dbg.C.pos) || V(-140, 0, -182);
const scribeAt = () => (X.NB && X.NB._dbg && X.NB._dbg.sc.pos) || X.clockPos(4.5, 34);

// ======================================================================= the 18 secrets
const SECRETS = [
  { id: 'quack', name: 'Quack', riddle: 'It is a very big duck. Be polite: say hello three times.', done: 'You honked hello three times. The Duck quacked back three huge quacks and laid a golden egg worth $500.', where: () => at(DUCKF, 0, 0) },
  { id: 'roar', name: 'Roar', riddle: 'Something at 7 o\'clock has been asleep for 65 million years. Honk.', done: 'You honked under the Boneyard dinosaur and it ROARED. The whole playa shook. $150.', where: () => at(BONESF, 0, 0) },
  { id: 'whale', name: 'Whale Song', riddle: 'The whale knows one song. Ask nicely.', done: 'You honked at the Sky Whale. It sang two long sliding notes and spouted glitter. $150.', where: () => WHALE },
  { id: 'dance', name: 'Dance with the Man', riddle: 'The Man hasn\'t danced in years. Show him how. Up close.', done: 'You danced on the Man\'s base after dark, and he swayed along. Fireworks! +15 good vibes.', where: () => V(0, 0, 0) },
  { id: 'corner', name: 'Corner of the World', riddle: 'Walk north until north runs out.', done: 'You sat in the lawn chair at the very top of the world. Population: you. $1,200.', where: () => CORNER },
  { id: 'tent', name: 'Tent 28,001', riddle: 'There are exactly 28,000 tents. Do not check the 2:24 corner.', done: 'A lone purple tent at the 2:24 corner, NOT ON THE LIST. "Shh. Officially there are 28,000." $281.', where: () => TENTP },
  { id: 'cloud', name: 'Cloud Couch', riddle: 'Something soft is parked very high above the Temple. Higher.', done: '800 meters above the Temple: a cloud with a pink couch, a lamp and a sleeping cat. Mrrp. $1,000.', where: () => CLOUD },
  { id: 'stones', name: 'Midnight at the Stones', riddle: 'The stones keep a secret for whoever stands in the middle at midnight.', done: 'At midnight the Stone Circle hummed, twelve lights rose, and so did you. +20 good vibes.', where: () => HENGE },
  { id: 'limbo', name: 'Limbo', riddle: 'How low can a Phoenix go? The train doesn\'t mind.', done: 'You flew under the Dust Rail, lower than 8 meters and faster than 30 m/s. LIMBO! $200.', where: () => { const f = X.focusPos(), r = Math.hypot(f.x, f.z) || 1; return V(f.x / r * 962, 0, f.z / r * 962); }, noHint: true },
  { id: 'moon', name: 'Moonlight Ride', riddle: 'Take a bike. Light the rockets. Say hello to the Man\'s hat.', done: 'A rocket bike, the Man, and the moon. $300.', where: () => V(0, 0, 0) },
  { id: 'words', name: 'Magic Words', riddle: 'The Sky Scribe likes certain words. A farm animal. Party music. Your own name.', done: () => `The Sky Scribe knows magic words. You tried: ${E().words.join(', ') || 'one of them'}. There are five.`, where: () => scribeAt() },
  { id: 'hangar', name: 'Hangar 51', riddle: 'One hangar at Fort Confetti is not on the map. Knock. Then knock again.', done: 'Three knocks and the door rolled up: a small grey alien DJ, the cow, and a UFO. $510.', where: () => fortAt(150, -95) },
  { id: 'front', name: 'Front Row', riddle: 'The rig goes boom every five minutes. How close is too close? (It\'s art.)', done: 'You stood right next to Crude Awakening when it erupted. Sooty from beak to tail. +10 good vibes.', where: () => crudeAt() },
  { id: 'bighead', name: 'Big Head Mode', riddle: 'An old, old cheat code. Up, up, down, down…', done: '↑ ↑ ↓ ↓ ← → ← → on foot: every head on the playa doubles for two minutes. Type it again any time.', where: null, noHint: true },
  { id: 'lemon', name: 'Lemonade Stand-off', riddle: 'The Rangers like a bit of noise at their own front door. Five honks.', done: 'Five honks at the Ranger outpost. Captain Mesa: "FINE. Lemonade\'s on the house." Ranger strikes wiped clean.', where: () => OUTPOST },
  { id: 'piano', name: 'Do-Re-Mi', riddle: 'Four notes everybody knows. Play them with your feet.', done: 'C, D, E, C on the Giant Piano. Confetti everywhere, and the piano played the rest of the song. $200.', where: () => PIANO },
  { id: 'seat', name: 'Best Seat in the House', riddle: 'Front row, right in the middle. Stay to the end.', done: 'You watched a whole film from the best seat in the Picture Palace. A hidden film is now showing.', where: () => seatSpot() },
  { id: 'ducks', name: 'The Golden Ducks', riddle: 'Twelve golden ducks are hiding all over the playa. The Owl knows a riddle for each one.', done: 'All twelve golden ducks! The giant Duck wears a crown, every horn quacks, +$2,000. Duck Commander Phoenix.', where: null },
];
const BY = Object.fromEntries(SECRETS.map(s => [s.id, s]));

// the 12 golden ducks: where, and the Owl's riddle for each
const DUCKS = [
  { riddle: 'Home is where the duck is. Look inside your own tent.', where: () => V(-236, .02, 280) },
  { riddle: 'The Man keeps a duck at one corner of his feet. Climb up and look.', where: () => V(6, 10, 6) },
  { riddle: 'Something pointy at 1 o\'clock has a duck on the very tip.', where: () => V(455, 32, -700) },
  { riddle: 'Front row, middle seat at the Picture Palace. Look down.', where: () => seatSpot(true) },
  { riddle: 'The tallest roof at Fort Confetti. Air traffic control has a passenger.', where: () => towerRoof() },
  { riddle: 'Something with very big bones is standing over a very small duck.', where: () => at(BONESF, 0, 2), nudge: true },
  { riddle: 'The lighthouse keeper\'s duck waits at the door.', where: () => V(0, 0, -1282), nudge: true },
  { riddle: 'The wind points at it. At the airport.', where: () => V(294, 0, 378), nudge: true },
  { riddle: 'The world has five corners. A duck waits at the one at 9:36.', where: () => X.clockPos(9.6, 1730), nudge: true },
  { riddle: 'The loudest bus on the playa has a duck on its top deck.', bus: true, where: () => { const b = bus(); return b ? b.g.localToWorld(V(...busDuck())) : V(0, 0, 0); } },
  { riddle: 'On top of the biggest picture in town. Bring your wings.', where: () => screenTop() },
  { riddle: 'It doesn\'t mind the boom. Look by the oil rig, on the side that faces the Man.', where: () => { const c = crudeAt(), r = Math.hypot(c.x, c.z) || 1; return V(c.x - c.x / r * 9, 0, c.z - c.z / r * 9); }, nudge: true },
];
const bus = () => { try { return X.SB && X.SB._dbg && X.SB._dbg().bus; } catch (_) { return null; } };
const busDuck = () => (X.SB && X.SB.DUCK_SPOT) || [2, 4.25, 7.6];   // on the bus's top deck (stadenco.js)
// the cinema's front-row middle seat (row 1 at local z 18, x 0) and the tip of the star on top of its screen (y 16.25)
function seatSpot(forDuck) {
  const C = cin(); let p = null;
  if (C && C.seatPos) { try { const i = frontMiddle(); const q = i >= 0 && C.seatPos(i); if (q) p = V(q.x, 0, q.z); } catch (_) { } }
  if (!p) p = at(CINF, 0, 18);
  if (forDuck) { p.x += Math.sin(CINF.rot) * .75; p.z += Math.cos(CINF.rot) * .75; p.y = .02; }   // peeking out toward the screen
  return p;
}
let frontIdx = null;
function frontMiddle() { // the seat index nearest local (0, 18): works whatever order cinema.js numbers its seats in
  const C = cin(); if (!C || !C.seatPos) return -1; if (frontIdx != null) return frontIdx;
  const want = at(CINF, 0, 18); let best = -1, bd = 1e9;
  for (let i = 0; i < 60; i++) { let q = null; try { q = C.seatPos(i); } catch (_) { q = null; } if (!q) { if (i > 34) break; continue; } const d = d2(q, want); if (d < bd) { bd = d; best = i; } }
  frontIdx = bd < 3 ? best : 3; return frontIdx;
}
function screenTop() { const C = cin(); if (C && C.screenTop) { try { const q = C.screenTop(); if (q) return V(q.x, q.y != null && q.y > 5 ? q.y + .02 : 16.25, q.z); } catch (_) { } } return at(CINF, 0, 35.6, 16.25); }
function towerRoof() { const F = fort(); if (F && F.towerRoof) { try { const q = F.towerRoof(); if (q) return V(q.x, q.y != null && q.y > 5 ? q.y + .02 : 24.5, q.z); } catch (_) { } } return fortAt(250, 96, 24.5); }

// ======================================================================= saved state
function E() {
  const s = X.state.story; let e = s.eggs; if (!e || typeof e !== 'object') e = s.eggs = {};
  if (!e.found || typeof e.found !== 'object') e.found = {}; if (!Array.isArray(e.ducks)) e.ducks = []; if (!Array.isArray(e.words)) e.words = []; e.tier = e.tier || 0;
  return e;
}
const has = id => !!E().found[id];
export const count = () => X ? SECRETS.reduce((n, s) => n + (has(s.id) ? 1 : 0), 0) : 0;
const ducksFound = () => DUCKS.reduce((n, _, i) => n + (E().ducks[i] ? 1 : 0), 0);

// ======================================================================= sound (own oscillators on the game's sfx bus)
function ac() { const a = X.audio; return a && a.ctx && a.sfx ? a : null; }
function glide(type, f0, f1, dur, vol, delay, filt) {
  const a = ac(); if (!a) return; const t = a.ctx.currentTime + (delay || 0);
  const o = a.ctx.createOscillator(), g = a.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.06, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let out = o; if (filt) { const f = a.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filt; f.Q.value = 1.4; o.connect(f); out = f; }
  out.connect(g); g.connect(a.sfx); o.start(t); o.stop(t + dur + .05);
}
function quack(big, delay) { const k = big ? .62 : 1; glide('sawtooth', 640 * k, 380 * k, .13, big ? .3 : .16, delay, 1100 * k); glide('sawtooth', 560 * k, 300 * k, .2, big ? .28 : .14, (delay || 0) + .12, 900 * k); }
function jingle() { const t = [523, 659, 784, 1046, 1318]; t.forEach((f, i) => X.sfx.tone && X.sfx.tone(f, .3, 'triangle', .09, (ac() ? ac().ctx.currentTime : 0) + i * .08)); }
function hum(dur) { for (const f of [110, 164.8, 220, 277.2, 329.6]) glide('sine', f, f * 1.003, dur, .05, 0); }
function roarSound() {
  glide('sawtooth', 120, 48, 1.8, .32, 0, 260); glide('square', 90, 40, 1.6, .16, .05, 180);
  const a = ac(); if (!a || !a.noise) return; const t = a.ctx.currentTime, s = a.ctx.createBufferSource(); s.buffer = a.noise;
  const f = a.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(140, t + 1.6);
  const g = a.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .15); g.gain.exponentialRampToValueAtTime(.0001, t + 1.8);
  s.connect(f); f.connect(g); g.connect(a.sfx); s.start(t, Math.random(), 1.9);
}
function whaleSong() { glide('sine', 300, 560, 1.3, .14, 0); glide('sine', 302, 565, 1.3, .05, .02); glide('sine', 520, 250, 1.6, .14, 1.35); glide('triangle', 260, 125, 1.6, .05, 1.37); }
function knock(n) { for (let i = 0; i < 2; i++) { glide('sine', 180, 70, .09, .35, i * .16); glide('square', 900, 300, .03, .05, i * .16); } }
const MELODY = [ // Frère Jacques, after C D E C: the piano plays the rest
  [261.6, .3], [293.7, .3], [329.6, .3], [261.6, .3], [329.6, .3], [349.2, .3], [392, .6], [329.6, .3], [349.2, .3], [392, .6],
  [392, .2], [440, .2], [392, .2], [349.2, .2], [329.6, .3], [261.6, .3], [392, .2], [440, .2], [392, .2], [349.2, .2], [329.6, .3], [261.6, .3],
  [261.6, .3], [196, .3], [261.6, .6], [261.6, .3], [196, .3], [261.6, .6]];
function playMelody(from) { const a = ac(); if (!a) return; let t = a.ctx.currentTime + .2; for (let i = from; i < MELODY.length; i++) { const [f, d] = MELODY[i]; X.sfx.tone(f, d * 2.2, 'triangle', .14, t); X.sfx.tone(f * 2, d * 1.2, 'sine', .04, t); t += d * 1.25; } }

// ======================================================================= little builders
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function signTex(lines, w, h, bg, fg, sizes) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length; lines.forEach((l, i) => { let s = sizes ? sizes[i] : h / (n + 1.2); g.font = `900 ${s}px Rubik, system-ui, sans-serif`; const mw = w * .88, tw = g.measureText(l).width; if (tw > mw) { s *= mw / tw; g.font = `900 ${s}px Rubik, system-ui, sans-serif`; } g.fillText(l, w / 2, h * (i + 1) / (n + 1)); });
  });
}
const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; if (parent) parent.add(o); return o; };
const ball = (r, m, x, y, z, sx, sy, sz, parent) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); o.castShadow = true; if (parent) parent.add(o); return o; };
let goldM = null, rubberM = null, beakM = null, eyeM = null;
function mats() {
  if (goldM) return;
  goldM = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: .85, roughness: .22, emissive: 0x7a4c00, emissiveIntensity: .55 });
  rubberM = new THREE.MeshStandardMaterial({ color: 0xffd93a, roughness: .45 });
  beakM = new THREE.MeshStandardMaterial({ color: 0xff8a1f, roughness: .45 });
  eyeM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .2 });
}
function duckMesh(m, s) {
  mats(); const g = new THREE.Group();
  ball(.26, m, 0, .2, 0, 1, .75, 1.25, g); ball(.16, m, 0, .45, .2, 1, 1, 1, g); ball(.09, beakM, 0, .43, .36, 1, .45, 1.4, g);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.09, .2, 8), m); tail.position.set(0, .3, -.32); tail.rotation.x = -1.1; g.add(tail);
  for (const x of [-.08, .08]) ball(.03, eyeM, x, .5, .33, 1, 1, 1, g);
  g.scale.setScalar(s || 1); return g;
}
function rubberDuckGeo() { // one geometry (body + head), the beak separately, for the instanced duck rain
  const b = new THREE.SphereGeometry(.26, 12, 9); b.scale(1, .75, 1.25); b.translate(0, .2, 0);
  const h = new THREE.SphereGeometry(.16, 10, 8); h.translate(0, .45, .2);
  const k = new THREE.SphereGeometry(.09, 8, 6); k.scale(1, .45, 1.4); k.translate(0, .43, .36);
  return { body: mergeGeometries([b, h]), beak: k };
}
function glowSprite(col, s, op) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op == null ? .8 : op })); m.scale.setScalar(s); return m; }
function buildCow(sunnies) {
  const g = new THREE.Group(), w = X.mat(0xf4f1ea, { roughness: .8 }), k = X.mat(0x1a1a1a, { roughness: .8 }), pink = X.mat(0xff9fb4, { roughness: .7 });
  box(1.1, .8, 1.9, w, 0, 1.15, 0, g); box(.5, .5, .6, w, 0, 1.45, 1.15, g); box(.42, .26, .2, pink, 0, 1.3, 1.5, g);
  box(.6, .45, .05, k, .3, 1.3, .2, g).rotation.y = .2; box(.4, .4, .05, k, -.56, 1.2, -.4, g).rotation.y = Math.PI / 2; box(.7, .05, .5, k, .1, 1.56, -.3, g);
  for (const [x, z] of [[-.4, .7], [.4, .7], [-.4, -.7], [.4, -.7]]) box(.2, .75, .2, w, x, .38, z, g);
  for (const s of [-1, 1]) { box(.1, .18, .1, X.mat(0xe8dcc0), s * .2, 1.78, 1.05, g); box(.24, .08, .14, w, s * .34, 1.6, 1.05, g); }
  if (sunnies) { const sm = X.mat(0x111111, { roughness: .1, metalness: .6 }); for (const s of [-1, 1]) box(.18, .12, .04, sm, s * .13, 1.55, 1.46, g); box(.5, .03, .03, sm, 0, 1.58, 1.46, g); }
  const tail = box(.06, .7, .06, w, 0, .95, -1, g); tail.rotation.x = .3;
  return g;
}
function buildUFO(s) {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0xc8ccd6, metalness: .9, roughness: .25 });
  const disc = new THREE.Mesh(new THREE.SphereGeometry(4, 28, 12), metal); disc.scale.set(1, .22, 1); disc.userData.ownMat = true; g.add(disc);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 20, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x46f1ff, emissive: 0x1aa8c0, emissiveIntensity: .8, transparent: true, opacity: .7, roughness: .1 }));
  dome.position.y = .6; dome.userData.ownMat = true; g.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.9, .12, 6, 40), X.neon(0xb4ff39, 1.6)); ring.rotation.x = Math.PI / 2; g.add(ring);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; const b = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), X.neon(i % 2 ? 0xff4fa8 : 0xffd23f, 2)); b.position.set(Math.sin(a) * 3.2, -.55, Math.cos(a) * 3.2); g.add(b); }
  g.scale.setScalar(s || 1); return g;
}
function beamCone(h, r, col) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.6, r, h, 20, 1, true), new THREE.MeshBasicMaterial({ color: col || 0xb4ff39, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.y = -h / 2; m.userData.ownMat = true; return m; }

// ======================================================================= the props that stand in the world from boot
const owl = { g: null, head: null, eyes: [], pos: null, last: null, blink: 0 };
function buildOwl() {
  // a fortune-teller booth by the Picture Palace marquee: a brass owl in a glass case on a painted cabinet
  const p = at(CINF, 12, -44), g = new THREE.Group(); g.position.copy(p); g.rotation.y = CINF.rot + Math.PI; // faces the way people walk in
  const wood = X.mat(0x5a2a6a, { roughness: .6 }), gold = X.mat(0xd9a441, { metalness: .7, roughness: .3 }), brass = new THREE.MeshStandardMaterial({ color: 0xc8963c, metalness: .85, roughness: .3 });
  box(1.6, 1.3, 1.2, wood, 0, .65, 0, g); box(1.7, .1, 1.3, gold, 0, 1.33, 0, g); box(1.7, .1, 1.3, gold, 0, 3.05, 0, g);
  for (const [x, z] of [[-.8, -.6], [.8, -.6], [-.8, .6], [.8, .6]]) box(.08, 1.7, .08, gold, x, 2.2, z, g);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.62, 1.15), new THREE.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: .14, roughness: .05, depthWrite: false })); glass.position.y = 2.2; g.add(glass);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .55), new THREE.MeshStandardMaterial({ map: signTex(['THE ALL-KNOWING OWL', 'ask me anything*  *about secrets'], 512, 150, '#2b0b45', '#ffd23f', [54, 30]), emissive: 0xffffff, emissiveIntensity: .25, emissiveMap: null, roughness: .7 }));
  sign.material.emissiveMap = sign.material.map; sign.position.set(0, 3.45, .62); g.add(sign);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .9), new THREE.MeshStandardMaterial({ map: signTex(['🦉', 'ONE RIDDLE', 'FREE'], 256, 180, '#3a1446', '#ffd23f', [70, 34, 30]), roughness: .7 })); front.position.set(0, .7, .61); g.add(front);
  // the owl
  const o = new THREE.Group(); o.position.set(0, 1.4, 0); g.add(o);
  ball(.42, brass, 0, .45, 0, 1, 1.15, .9, o); ball(.3, X.mat(0xf3e3c0, { roughness: .6 }), 0, .4, .2, 1, 1.2, .6, o);
  for (const s of [-1, 1]) { const w = ball(.25, brass, s * .38, .45, -.05, .45, 1.1, .9, o); w.rotation.z = s * .2; }
  const head = new THREE.Group(); head.position.set(0, 1.05, 0); o.add(head); owl.head = head;
  ball(.36, brass, 0, 0, 0, 1.15, 1, 1, head);
  for (const s of [-1, 1]) {
    ball(.15, X.mat(0xf3e3c0), s * .16, .02, .27, 1, 1, .5, head);
    const e = ball(.085, X.neon(0xffd23f, 2.2), s * .16, .02, .33, 1, 1, .6, head); owl.eyes.push(e);
    const t = new THREE.Mesh(new THREE.ConeGeometry(.09, .3, 6), brass); t.position.set(s * .24, .36, 0); t.rotation.z = -s * .35; head.add(t);
  }
  const bk = new THREE.Mesh(new THREE.ConeGeometry(.06, .16, 6), X.mat(0xff8a1f)); bk.rotation.x = Math.PI / 2 + .5; bk.position.set(0, -.08, .36); head.add(bk);
  const halo = glowSprite(0xffd23f, 2.2, .18); halo.position.y = 2.5; g.add(halo);
  X.scene.add(g); X.obstacles.push({ x: p.x, z: p.z, r: 1.1 });
  owl.g = g; owl.pos = p;
}
function buildCorner() {
  // the 12:00 fence corner: a sign facing the city and a lawn chair looking back at it
  const F = frameAt(12, 1736), g = new THREE.Group(); g.position.copy(F.p); g.rotation.y = F.rot;
  const post = X.mat(0x6b4f3a, { roughness: .9 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.4), new THREE.MeshStandardMaterial({ map: signTex(['YOU HAVE REACHED', 'THE CORNER OF THE WORLD.', 'Population: you.'], 1024, 384, '#1d3a8a', '#fff3dc', [78, 86, 56]), roughness: .8 }));
  sign.position.set(0, 2.9, -2); g.add(sign); box(6.5, 2.5, .1, post, 0, 2.9, -2.08, g); for (const x of [-2.9, 2.9]) box(.18, 4, .18, post, x, 2, -2.16, g);
  // the lawn chair (low, like a beach chair: Phoenix sits on the floor in it)
  const frame = new THREE.MeshStandardMaterial({ color: 0xd8dce6, metalness: .8, roughness: .3 });
  const web = new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = ['#2ec4b6', '#fff3dc', '#ff6b35', '#fff3dc'][i % 4]; c.fillRect(i * 8, 0, 8, 64); } }), roughness: .8, side: THREE.DoubleSide });
  const ch = new THREE.Group(); ch.position.set(0, 0, 1.2); g.add(ch);
  const seat = new THREE.Mesh(new THREE.PlaneGeometry(.75, .65), web); seat.rotation.x = -Math.PI / 2 + .12; seat.position.set(0, .26, 0); ch.add(seat);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(.75, .8), web); back.rotation.x = -.38; back.position.set(0, .6, -.42); ch.add(back);
  for (const x of [-.38, .38]) { box(.04, .04, .9, frame, x, .26, -.05, ch); box(.04, .85, .04, frame, x, .6, -.42, ch).rotation.x = -.38; box(.04, .26, .04, frame, x, .13, .33, ch); box(.04, .04, .5, frame, x, .48, .1, ch); }
  X.scene.add(g);
  for (const x of [-2.9, 0, 2.9]) { const w = at(F, x, -2.08); X.obstacles.push({ x: w.x, z: w.z, r: .4 }); }
  CHAIR = at(F, 0, 1.2); CHAIR.heading = F.rot; // sit facing the Man
}
function buildTent() {
  const F = frameAt(2.4, 1690), g = new THREE.Group(); g.position.copy(F.p); g.rotation.y = F.rot;
  const purple = X.mat(0x7a3fc8, { roughness: .8 }), dk = X.mat(0x2a1440, { roughness: .9 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 24, 12, 0, TAU, 0, Math.PI / 2), purple); dome.scale.y = .8; dome.castShadow = true; g.add(dome);
  const door = new THREE.Mesh(new THREE.CircleGeometry(.75, 16, 0, Math.PI), dk); door.position.set(0, 0, 2.27); g.add(door);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.31, .035, 4, 24, Math.PI), X.mat(0xd8c9ff)); r.rotation.y = i * Math.PI / 4; r.scale.y = .8; g.add(r); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .7), new THREE.MeshStandardMaterial({ map: signTex(['NOT ON', 'THE LIST'], 256, 112, '#fff3dc', '#7a3fc8', [40, 40]), roughness: .8 }));
  const sg = new THREE.Group(); sg.position.set(1.9, 0, 2.6); sg.rotation.y = -.25; g.add(sg); sign.position.set(0, 1.3, .03); sg.add(sign);
  box(1.66, .76, .05, X.mat(0x6b4f3a), 0, 1.3, 0, sg); box(.08, 1.3, .08, X.mat(0x6b4f3a), 0, .5, -.04, sg);
  const lamp = ball(.12, X.neon(0xff4fa8, 2), -1.2, 1.2, 2.2, 1, 1, 1, g);
  X.scene.add(g); X.obstacles.push({ x: F.p.x, z: F.p.z, r: 2.4 });
  TENTP = at(F, 0, 3.2);
}
const cloud = { g: null, cat: null, bubble: null, t: 0 };
function buildCloud() {
  const g = new THREE.Group(); g.position.copy(CLOUD);
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xfff4f0, emissiveIntensity: .22 });
  for (const [x, y, z, r] of [[0, -1.5, 0, 6], [5, -1.8, 1, 4.6], [-5, -1.6, -1, 4.8], [2, -1.2, -4, 4.2], [-2, -1.3, 4, 4.4], [7.5, -2.4, -2, 3.2], [-7.4, -2.4, 2, 3.4], [0, -2.8, 6, 3.6]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), white); s.scale.y = .62; s.position.set(x, y, z); g.add(s); }
  const pink = X.mat(0xff7fbf, { roughness: .7 }), wood = X.mat(0x7a5232);
  box(3.2, .55, 1.2, pink, 0, 1.75, 0, g); box(3.2, 1, .4, pink, 0, 2.3, -.55, g); for (const s of [-1, 1]) box(.4, .8, 1.2, pink, s * 1.7, 2.05, 0, g);
  box(.08, 1.8, .08, wood, 2.5, 2.3, -.3, g); const shade = new THREE.Mesh(new THREE.CylinderGeometry(.25, .45, .45, 12, 1, true), X.neon(0xffd38a, 1.4)); shade.position.set(2.5, 3.3, -.3); g.add(shade);
  // the cat, curled up asleep on the couch
  const cat = new THREE.Group(); cat.position.set(-.6, 2.1, .1); g.add(cat); const fur = X.mat(0xe08a3a, { roughness: .9 });
  ball(.32, fur, 0, 0, 0, 1.2, .6, 1, cat); ball(.17, fur, .32, .05, .12, 1, .9, 1, cat);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.06, .12, 4), fur); e.position.set(.34 + s * .07, .2, .12); cat.add(e); }
  const tail = new THREE.Mesh(new THREE.TorusGeometry(.3, .05, 6, 16, Math.PI * 1.2), fur); tail.rotation.x = Math.PI / 2; tail.position.y = -.05; cat.add(tail);
  cloud.cat = cat; X.scene.add(g); cloud.g = g;
}
// Hangar 51: Fort Confetti builds the real one. Until fort.js exists, a stand-in shed stands at the fort's local (150, -95).
const h51 = { shed: null, door: null, doorObs: [], open: 0, opening: false, knocks: [], stuff: null, alien: null, ufo: null, dj: null };
function buildHangar() {
  const c = fortAt(150, -95), rot = FORTF.rot, g = new THREE.Group(); g.position.copy(c); g.rotation.y = rot;
  const tin = X.mat(0x8d949c, { roughness: .55, metalness: .5 }), dk = X.mat(0x3a3f46, { roughness: .7 });
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 16, 24, 1, true, -Math.PI / 2, Math.PI), tin); roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, .8); roof.material.side = THREE.DoubleSide; g.add(roof);
  const back = new THREE.Mesh(new THREE.CircleGeometry(9, 24, 0, Math.PI), tin); back.scale.y = .8; back.position.z = -8; back.rotation.y = 0; g.add(back);
  const door = new THREE.Group(); door.position.set(0, 0, 8); g.add(door);
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.8), new THREE.MeshStandardMaterial({ map: canvasTex(256, 140, (x) => { x.fillStyle = '#7d848c'; x.fillRect(0, 0, 256, 140); for (let i = 0; i < 140; i += 7) { x.fillStyle = i % 14 ? '#6a7178' : '#8e959d'; x.fillRect(0, i, 256, 3); } x.fillStyle = '#d7263d'; x.font = '900 48px Rubik, system-ui'; x.textAlign = 'center'; x.fillText('51', 128, 90); }), roughness: .6, metalness: .4, side: THREE.DoubleSide }));
  dm.position.set(0, 2.4, .05); door.add(dm); h51.door = dm;
  const frontArc = new THREE.Mesh(new THREE.RingGeometry(6, 9, 24, 1, 0, Math.PI), tin); frontArc.scale.y = .8; frontArc.position.z = 8; g.add(frontArc);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(11.5, .5), new THREE.MeshBasicMaterial({ color: 0x5cff6a, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending })); glow.rotation.x = -Math.PI / 2; glow.position.set(0, .03, 8.35); g.add(glow);
  box(12.4, .3, 16.2, dk, 0, .02, 0, g).receiveShadow = true;
  X.scene.add(g); h51.shed = g;
  // walls as obstacles; the door's own ones shrink to nothing when it rolls up
  for (let z = -8; z <= 8; z += 3) for (const x of [-8.6, 8.6]) { const w = at({ p: c, c: Math.cos(rot), s: Math.sin(rot) }, x, z); X.obstacles.push({ x: w.x, z: w.z, r: 1.6 }); }
  for (let x = -7.5; x <= 7.5; x += 3) { const w = at({ p: c, c: Math.cos(rot), s: Math.sin(rot) }, x, -8.2); X.obstacles.push({ x: w.x, z: w.z, r: 1.6 }); }
  for (let x = -5; x <= 5; x += 2.5) { const w = at({ p: c, c: Math.cos(rot), s: Math.sin(rot) }, x, 8.2); const o = { x: w.x, z: w.z, r: 1.4 }; X.obstacles.push(o); h51.doorObs.push(o); }
}
const doorSpot = () => { const F = fort(); if (F && F.hangar51Pos) { try { const q = F.hangar51Pos(); if (q) return V(q.x, 0, q.z); } catch (_) { } } return fortAt(150, -95 + 10.5); };
function buildHangarStuff() {
  // inside: a small grey alien DJ at a tiny booth, the cow (sunglasses on), and a parked UFO
  const g = new THREE.Group(), c = fortAt(150, -95); g.position.copy(c); g.rotation.y = FORTF.rot; g.visible = false;
  const grey = X.mat(0xa9b0b8, { roughness: .6 }), blk = X.mat(0x050505, { roughness: .1 });
  const al = new THREE.Group(); al.position.set(-3.2, 0, 1.5); al.rotation.y = .3; g.add(al);
  ball(.28, grey, 0, .75, 0, 1, 1.5, .8, al); for (const s of [-1, 1]) { box(.1, .5, .1, grey, s * .12, .25, 0, al); box(.08, .5, .08, grey, s * .3, .85, .08, al).rotation.z = s * .5; }
  const head = new THREE.Group(); head.position.y = 1.45; al.add(head); ball(.38, grey, 0, 0, 0, 1, 1.2, 1, head);
  for (const s of [-1, 1]) { const e = ball(.12, blk, s * .15, .02, .3, .9, 1.4, .5, head); e.rotation.z = s * .5; }
  const phones = new THREE.Mesh(new THREE.TorusGeometry(.4, .04, 6, 18, Math.PI), X.neon(0xb4ff39, 1.6)); phones.position.y = .05; head.add(phones);
  for (const s of [-1, 1]) ball(.09, X.neon(0xb4ff39, 1.6), s * .4, .02, 0, 1, 1, 1, head);
  const desk = new THREE.Group(); desk.position.set(-3.2, 0, 2.4); desk.rotation.y = .3; g.add(desk);
  box(1.6, .9, .6, X.mat(0x1a1a22), 0, .45, 0, desk); for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .04, 16), X.neon(0xff4fa8, 1.4)); t.position.set(s * .45, .92, 0); desk.add(t); }
  const cow = buildCow(true); cow.position.set(1.2, 0, 3); cow.rotation.y = -2.4; g.add(cow);
  const ufo = buildUFO(.85); ufo.position.set(2.5, 1.3, -3); g.add(ufo);
  X.scene.add(g); h51.stuff = g; h51.alien = head; h51.dj = al; h51.ufo = ufo;
}
let statue = null;
function buildStatue() { // open ground 13 m from camp
  if (statue) return;
  const p = X.clockPos(7.18, 366), g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(X.CAMP.x - p.x, X.CAMP.z - p.z);
  mats(); const stone = X.mat(0x5a4a3c, { roughness: .9 });
  box(1.2, 1, 1.2, stone, 0, .5, 0, g); box(1.35, .12, 1.35, X.mat(0xd9a441, { metalness: .7, roughness: .3 }), 0, 1.04, 0, g);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1, .4), new THREE.MeshStandardMaterial({ map: signTex(['PHOENIX', 'finder of all 18 secrets'], 256, 100, '#2a1a0e', '#ffd23f', [40, 20]), roughness: .6 })); plate.position.set(0, .55, .61); g.add(plate);
  const b = new THREE.Group(); b.position.y = 1.1; g.add(b);
  ball(.32, goldM, 0, .55, 0, .9, 1.3, .8, b); ball(.22, goldM, 0, 1.15, .05, 1, 1, 1, b);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(.07, .22, 8), goldM); bk.rotation.x = Math.PI / 2 + .3; bk.position.set(0, 1.12, .28); b.add(bk);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.3, 4), goldM); w.position.set(s * .55, 1, -.05); w.rotation.z = s * 1.0; b.add(w); }
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.05, .4, 5), goldM); f.position.set((i - 2) * .05, 1.42, .05 - i * .07); f.rotation.x = -.4 - i * .18; b.add(f); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.15, .7, 5), goldM); tail.position.set(0, .3, -.35); tail.rotation.x = -2.2; b.add(tail);
  X.scene.add(g); statue = g;
}
let crown = null, egg = null;
function buildCrown() {
  if (crown) return; mats(); const g = new THREE.Group(), p = at(DUCKF, 0, 4); g.position.set(p.x, 14.3, p.z); g.rotation.y = DUCKF.rot;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.55, 1.1, 24, 1, true), goldM); band.material.side = THREE.DoubleSide; g.add(band);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, s = new THREE.Mesh(new THREE.ConeGeometry(.32, 1.1, 6), goldM); s.position.set(Math.sin(a) * 1.65, 1.05, Math.cos(a) * 1.65); g.add(s); const j = ball(.17, X.neon([0xff3b2e, 0x46f1ff, 0xb4ff39][i % 3], 1.4), Math.sin(a) * 1.72, .1, Math.cos(a) * 1.72); g.add(j); }
  X.scene.add(g); crown = g;
}
function buildEgg() { if (egg) return; mats(); const p = at(DUCKF, 2.2, 9.4); egg = ball(.6, goldM, p.x, .75, p.z, 1, 1.3, 1); X.scene.add(egg); }

// ======================================================================= the golden ducks (added after boot: they bob and spin)
const ducks = [];
function placeDucks() {
  for (let i = 0; i < DUCKS.length; i++) {
    const d = DUCKS[i], m = duckMesh(goldM, 1.4), s = glowSprite(0xffd23f, 1.6, .22); s.position.y = .4; m.add(s);
    let p = d.where();
    if (d.bus) { const b = bus(); if (b) { m.position.set(...busDuck()); b.g.add(m); } else { m.position.copy(p); X.scene.add(m); } }
    else {
      if (d.nudge && X.collide) { const q = V(p.x, 0, p.z); X.collide(q, .5); p.x = q.x; p.z = q.z; }
      if (p.y < .5 && X.groundHeight) p.y = Math.max(p.y, X.groundHeight(p.x, p.z));
      m.position.copy(p); X.scene.add(m);
    }
    m.userData.base = m.position.y; m.rotation.y = R(0, TAU);
    ducks.push({ m, i, got: false, pop: 0 });
  }
}
const _w = new THREE.Vector3();
function duckWorld(k) { return k.m.getWorldPosition(_w); }
function updateDucks(dt) {
  const e = E(), P = X.P, f = X.focusPos(), me = _me.set(f.x, (P.vehicle ? f.y : P.pos.y) + .8, f.z);
  for (const k of ducks) {
    if (k.got) { if (k.pop > 0) { k.pop -= dt; k.m.position.y += dt * 6; k.m.rotation.y += dt * 18; k.m.scale.setScalar(1.4 * Math.max(.01, k.pop / .6)); if (k.pop <= 0) k.m.visible = false; } continue; }
    if (e.ducks[k.i]) { k.got = true; k.m.visible = false; continue; }
    k.m.rotation.y += dt * 1.2; k.m.position.y = k.m.userData.base + Math.abs(Math.sin(clock * 2.4 + k.i)) * .12;
    const w = duckWorld(k); if (Math.abs(w.x - me.x) > 4 || Math.abs(w.z - me.z) > 4) continue;
    if (w.distanceTo(me) < 2.5 || w.distanceTo(_me2.set(f.x, P.vehicle ? f.y : P.pos.y, f.z)) < 2.5) getDuck(k);
  }
}
const _me = new THREE.Vector3(), _me2 = new THREE.Vector3();
function getDuck(k) {
  const e = E(); e.ducks[k.i] = true; k.got = true; k.pop = .6; const n = ducksFound();
  quack(false); X.sfx.chime && X.sfx.chime();
  X.floatText(n < 12 ? `Golden duck ${n} of 12!` : 'All twelve golden ducks!');
  if (n >= 12) setTimeout(() => {
    if (find('ducks', 'every horn quacks now · +$2,000')) {
      X.earn(2000, 'Duck Commander'); buildCrown(); quack(true); quack(true, .5);
      setTimeout(() => X.toast('Duck Commander Phoenix! The giant Duck at 12:45 is wearing a crown, and every horn you honk quacks.'), 2400);
    }
  }, 700);
  else X.saveGame && X.saveGame();
}

// ======================================================================= finding a secret
function find(id, small) {
  const e = E(); if (e.found[id]) return false;
  e.found[id] = 1; const n = count(), s = BY[id];
  X.stuntText(`Secret: ${s.name}`, `${small ? small + ' · ' : ''}${n} of ${SECRETS.length} secrets found`);
  jingle(); tiers(true); X.saveGame && X.saveGame();
  return true;
}
function unlockFilm() { const e = E(); e.making = true; const C = cin(); if (C && C.unlock) { try { C.unlock('making'); } catch (_) { } } }
function tiers(loud) {
  const e = E(), n = count(), U = X.state.unlocks || (X.state.unlocks = {});
  if (n >= 4) U.agent = true;
  if (n >= 8) U.rainbowTrail = true;              // item 66 reads this flag for the rainbow rocket trail
  if (n >= 12 || has('seat')) unlockFilm();
  if (n >= 18) buildStatue();
  if (has('ducks')) buildCrown();
  if (has('quack')) buildEgg();
  const tier = n >= 18 ? 4 : n >= 12 ? 3 : n >= 8 ? 2 : n >= 4 ? 1 : 0;
  if (!loud) { e.tier = Math.max(e.tier, tier); return; }
  const say = [];
  if (tier >= 1 && e.tier < 1) say.push('4 secrets! New outfit unlocked: Secret Agent. Open your phone (Tab) to wear it.');
  if (tier >= 2 && e.tier < 2) say.push('8 secrets! Your rocket rainbows are now SUPER: twice as wide and they glow twice as long.');
  if (tier >= 3 && e.tier < 3) say.push('12 secrets! A hidden film is now showing at the Phoenix Picture Palace.');
  if (tier >= 4 && e.tier < 4) {
    X.earn(5000, 'every secret on the playa'); say.push('ALL 18 SECRETS! +$5,000, and a golden Phoenix statue now stands at camp.');
    for (let i = 0; i < 6; i++) setTimeout(() => { const f = X.focusPos(); X.burst(f.x + R(-30, 30), R(40, 70), f.z + R(-30, 30), pick([0xffd23f, 0xff4fa8, 0x46f1ff, 0xb4ff39])); }, 800 + i * 450);
  }
  e.tier = Math.max(e.tier, tier);
  say.forEach((t, i) => setTimeout(() => X.toast(t), 2600 + i * 2400));
}

// ======================================================================= effects that play out over a few seconds
const fx = [];
function addFx(dur, upd, end) { const f = { t: 0, dur, upd, end }; fx.push(f); return f; }
function updateFx(dt) { for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.upd) f.upd(dt, f.t, f); if (f.t >= f.dur) { fx.splice(i, 1); if (f.end) f.end(); } } }
function dispose(o) { X.scene.remove(o); o.traverse(m => { if (m.isSprite) m.material.dispose(); else if (m.geometry) m.geometry.dispose(); if (m.userData.ownMat) m.material.dispose(); }); }   // shared maps, cached materials and three.js's one sprite quad stay; ownMat = made for this object alone

function bubbleAt(text, pos, scale, life) {
  const b = X.makeBubble(text); b.position.copy(pos); b.scale.multiplyScalar(scale || 1); X.scene.add(b);
  addFx(life || 4, null, () => { X.scene.remove(b); b.material.map.dispose(); b.material.dispose(); });
}
// 1. the Duck quacks back
let hornLog = [];
function duckQuacks() {
  const head = at(DUCKF, 0, 4); for (let i = 0; i < 3; i++) quack(true, i * .55);
  bubbleAt('QUACK.', V(head.x, 18.5, head.z), 4.5, 4.5);
  X.W.shake = Math.max(X.W.shake || 0, .35);
  if (find('quack', 'three huge quacks · a golden egg · +$500')) { X.earn(500, 'a golden egg'); buildEgg(); }
}
// 2. the dinosaur roars
let roarCd = 0;
function roar() {
  if (roarCd > 0) return; roarCd = 5; roarSound(); X.W.shake = Math.max(X.W.shake || 0, 1.6);
  const h = at(BONESF, 0, 20); for (let i = 0; i < 24; i++) X.emitPuff(h.x + R(-8, 8), h.z + R(-8, 8), R(1.4, 2.6), .6);
  if (find('roar', 'ROOOAR · +$150')) X.earn(150, 'woke the dinosaur');
}
// 3. the whale sings
let whaleCd = 0;
function whale() {
  if (whaleCd > 0) return; whaleCd = 4; whaleSong();
  for (let i = 0; i < 5; i++) setTimeout(() => X.burst(WHALE.x + R(-2, 2), 16 + i * 5, WHALE.z + R(-2, 2), [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xffffff][i]), 1200 + i * 220);
  addFx(3.5, (dt, t) => { if (t > 1.2) for (let k = 0; k < 4; k++) X.emitTrail(WHALE.x + R(-1, 1), 12 + R(0, 16), WHALE.z + R(-1, 1), 1.4); });
  if (find('whale', 'two sliding notes · +$150')) X.earn(150, 'a whale song');
}
// 4. the Man dances
let manDance = null, danceT = 0;
function manSway() {
  const fig = X.manFig && X.manFig(); if (!fig || manDance) return;
  manDance = addFx(8, (dt, t) => { fig.rotation.z = Math.sin(t * 3.2) * .14 * Math.min(1, t, 8 - t); fig.rotation.y = Math.sin(t * 1.6) * .1 * Math.min(1, t, 8 - t); }, () => { fig.rotation.z = 0; fig.rotation.y = 0; manDance = null; });
  for (let i = 0; i < 4; i++) setTimeout(() => X.burst(R(-30, 30), R(70, 110), R(-30, 30), [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39][i]), 600 + i * 1500);
  X.sfx.woo && X.sfx.woo();
  if (find('dance', 'the Man danced with you · +15 good vibes')) X.addKarma(15, 'danced with the Man');
}
// 8. midnight at the stones
let stonesCd = 0;
function stonesWake() {
  if (stonesCd > 0) return; stonesCd = 30; hum(6);
  const lights = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = glowSprite(i % 2 ? 0x46f1ff : 0xfff2c0, 2.4, .9); s.position.set(HENGE.x + Math.sin(a) * 18, 1, HENGE.z + Math.cos(a) * 18); X.scene.add(s); lights.push({ s, a }); }
  addFx(7, (dt, t) => { for (const l of lights) { const k = t / 7; l.s.position.y = 1 + k * k * 60; const r = 18 * (1 - k * .7); l.s.position.x = HENGE.x + Math.sin(l.a + t * .6) * r; l.s.position.z = HENGE.z + Math.cos(l.a + t * .6) * r; l.s.material.opacity = .9 * Math.min(1, (7 - t) / 2); } }, () => lights.forEach(l => { X.scene.remove(l.s); l.s.material.dispose(); }));
  addFx(1.6, null, () => { if (onFoot() && d2(X.P.pos, HENGE) < 10) X.launch(40); });
  if (find('stones', 'the stones hum · +20 good vibes')) X.addKarma(20, 'midnight at the stones');
}
// 13. soot
let soot = null;
function sootUp() {
  if (soot) { soot.t = 60; return; }
  const g = new THREE.Group(), parts = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0x2a2420, transparent: true, opacity: .55, depthWrite: false })); s.scale.setScalar(R(.6, 1.1)); g.add(s); parts.push({ s, a: R(0, TAU), y: R(.6, 2.1), r: R(.25, .55), w: R(1.5, 3) }); }
  X.scene.add(g); soot = { g, parts, t: 60, puff: 0 };
}
function updateSoot(dt) {
  if (!soot) return; soot.t -= dt; const p = X.player && X.player.g.position; if (!p) return;
  soot.g.position.copy(p); const k = Math.min(1, soot.t / 4);
  for (const q of soot.parts) { q.a += dt * q.w; q.s.position.set(Math.sin(q.a) * q.r, q.y + Math.sin(q.a * 1.7) * .1, Math.cos(q.a) * q.r); q.s.material.opacity = .55 * k; }
  if ((soot.puff -= dt) <= 0) { soot.puff = .25; X.emitPuff(p.x, p.z, .8, .25); }
  if (soot.t <= 0) { X.scene.remove(soot.g); soot.parts.forEach(q => q.s.material.dispose()); soot = null; X.floatText('The soot finally shakes off.'); }
}
// 14. big heads
const big = { t: 0, bones: [], k: 1, me: null, meBone: null };
function bigHeads() {
  big.t = 120; big.bones = []; X.scene.traverse(o => { if (o.isBone && o.name === 'head') big.bones.push(o); });
  X.stuntText('BIG HEAD MODE', 'Every head on the playa ×2 for two minutes');
  X.sfx.warp && X.sfx.warp(true);
  if (!has('bighead')) find('bighead', 'every head ×2 for two minutes');
}
function updateBig(dt) {
  if (big.t <= 0 && big.k <= 1.001) return;
  big.t = Math.max(0, big.t - dt); const want = big.t > 0 ? 2 : 1; big.k = lerp(big.k, want, Math.min(1, dt * 3)); if (big.t <= 0 && Math.abs(big.k - 1) < .01) big.k = 1;
  const pl = X.player; if (pl && pl !== big.me) { big.me = pl; big.meBone = pl.model && pl.model.getObjectByName('head'); }
  for (const b of big.bones) b.scale.setScalar(big.k);
  if (big.meBone) big.meBone.scale.setScalar(big.k);
  if (big.k === 1) big.bones = [];
}
// 11. the magic words
const MAGIC = ['DISCO', 'QUACK', 'MOO', 'PHOENIX', 'DAD'];
let echo = false;
export function onSkyWrite(text) {
  if (!X || echo) return; const w = String(text || '').toUpperCase().replace(/[^A-Z]/g, ''); if (!MAGIC.includes(w)) return;
  const e = E(); if (!e.words.includes(w)) e.words.push(w);
  const delay = 1500 + w.length * 160;
  setTimeout(() => ({ DISCO: disco, QUACK: duckRain, MOO: ufoCrossing, PHOENIX: fireBird, DAD: hiDad })[w](), delay);
  if (!find('words', `the sky heard ${w}`)) X.floatText(`Magic word: ${w}! (${e.words.length} of 5)`);
}
function disco() { const C = [0xff3b2e, 0xff8a1f, 0xffd23f, 0x2ee59d, 0x46f1ff, 0x6b7bff, 0xff4fa8]; for (let i = 0; i < 14; i++) setTimeout(() => X.burst(R(-60, 60), R(95, 150), R(-60, 60), C[i % 7]), i * 330); X.toast('DISCO! Rainbow fireworks fill the sky.'); }
function hiDad() { echo = true; try { X.NB && X.NB.writeSky && X.NB.writeSky('HI DAD ♥', '#ff4fa8'); } finally { echo = false; } X.toast('The sky writes back: "HI DAD ♥"'); }
let rain = null;
function duckRain() {
  if (rain) { rain.t = 0; for (const d of rain.d) { d.x = R(-40, 40); d.z = R(-40, 40); d.y = R(60, 130); d.vy = 0; } return; }
  mats(); const G = rubberDuckGeo(), N = 40;
  const body = new THREE.InstancedMesh(G.body, rubberM, N), beak = new THREE.InstancedMesh(G.beak, beakM, N); body.frustumCulled = beak.frustumCulled = false; body.castShadow = true;
  X.scene.add(body, beak); const d = []; for (let i = 0; i < N; i++) { const a = R(0, TAU), r = R(12, 45); d.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, y: R(60, 140), vy: 0, h: R(0, TAU), s: R(2, 3.2), sp: R(-3, 3) }); }
  rain = { body, beak, d, t: 0 }; X.toast('QUACK! Forty rubber ducks rain down around the Man.');
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3(), _e = new THREE.Euler();
function updateRain(dt) {
  if (!rain) return; rain.t += dt; const fade = rain.t > 40 ? Math.max(0, 1 - (rain.t - 40) / 3) : 1;
  rain.d.forEach((d, i) => {
    const gy = X.groundHeight ? X.groundHeight(d.x, d.z) : 0;
    if (d.y > gy) { d.vy -= 20 * dt; d.y += d.vy * dt; d.h += d.sp * dt; if (d.y <= gy) { d.y = gy; if (d.vy < -6) { d.vy = -d.vy * .35; if (Math.random() < .15) quack(false); } else d.vy = 0; } }
    _e.set(d.y > gy + .05 ? Math.sin(rain.t * 3 + i) * .4 : 0, d.h, 0); _q.setFromEuler(_e); _s3.setScalar(d.s * fade + .0001); _p3.set(d.x, d.y, d.z);
    _m4.compose(_p3, _q, _s3); rain.body.setMatrixAt(i, _m4); rain.beak.setMatrixAt(i, _m4);
  });
  rain.body.instanceMatrix.needsUpdate = rain.beak.instanceMatrix.needsUpdate = true;
  if (fade <= 0) { X.scene.remove(rain.body, rain.beak); rain.body.geometry.dispose(); rain.beak.geometry.dispose(); rain.body.dispose(); rain.beak.dispose(); rain = null; }
}
let skyObj = null;   // the last thing crossing the sky (tests)
function ufoCrossing() {
  const g = new THREE.Group(), u = buildUFO(2.2), cow = buildCow(false), beam = beamCone(16, 4.5, 0xb4ff39);
  skyObj = g; g.add(u); u.add(beam); cow.position.y = -14; cow.scale.setScalar(1.6); g.add(cow); X.scene.add(g);
  const a = R(0, TAU), from = V(Math.sin(a) * 420, 115, Math.cos(a) * 420), to = V(-Math.sin(a) * 420, 125, -Math.cos(a) * 420);
  g.rotation.y = a; glide('sine', 500, 900, .8, .08, 0); glide('sine', 900, 400, .8, .08, .8);
  addFx(24, (dt, t) => { const k = t / 24; g.position.lerpVectors(from, to, k); g.position.y += Math.sin(t * 1.3) * 3; u.rotation.y += dt * 2; cow.rotation.y = Math.sin(t * .7) * 1.2; cow.rotation.z = Math.sin(t * 1.1) * .2; if (Math.random() < dt * .4) glide('triangle', 180, 140, .5, .05, 0); }, () => dispose(g));
  X.toast('MOO! A UFO crosses the sky with a very calm cow in its beam.');
}
function fireBird() {
  const g = new THREE.Group(), body = new THREE.Group(), wings = [];
  const add = (parent, x, y, z, col, s) => { const sp = glowSprite(col, s, .95); sp.position.set(x, y, z); parent.add(sp); };
  for (let i = 0; i < 10; i++) add(body, 0, Math.sin(i / 9 * Math.PI) * .4, -2 + i * .55, i > 7 ? 0xffd23f : 0xff8a1f, 2.4 - Math.abs(i - 5) * .12);
  add(body, 0, .9, 3.6, 0xfff2c0, 2.4);
  for (let i = 0; i < 9; i++) { add(body, (i % 3 - 1) * .7, -.3 - i * .05, -2.5 - i * .75, [0xff3b2e, 0xff6b35, 0xffd23f][i % 3], 1.8 - i * .1); }
  for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * .4, .2, .5); body.add(w); wings.push({ w, s });
    for (let i = 0; i < 14; i++) { const k = i / 13, x = s * k * 9, z = -Math.pow(k, 1.6) * 3.5 + Math.sin(k * Math.PI) * 1.2; add(w, x, Math.sin(k * Math.PI) * .6, z, [0xffd23f, 0xff8a1f, 0xff3b2e][i % 3], 2.2 - k * .8); if (i % 2) add(w, x, 0, z - 1.2, 0xff6b35, 1.4); } }
  skyObj = g; g.add(body); g.scale.setScalar(3); X.scene.add(g);
  const a = R(0, TAU), from = V(Math.sin(a) * 380, 110, Math.cos(a) * 380), to = V(-Math.sin(a) * 380, 150, -Math.cos(a) * 380);
  g.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  addFx(16, (dt, t) => { g.position.lerpVectors(from, to, t / 16); g.position.y += Math.sin(t * 2) * 4; for (const q of wings) q.w.rotation.z = q.s * Math.sin(t * 5) * .45; for (let k = 0; k < 6; k++) X.emitTrail(g.position.x + R(-8, 8), g.position.y + R(-3, 3), g.position.z + R(-8, 8), 1.6); if (t > 15.2) g.scale.multiplyScalar(1 - dt * 3); },
    () => { for (let i = 0; i < 4; i++) X.burst(to.x + R(-10, 10), to.y, to.z + R(-10, 10), pick([0xff8a1f, 0xffd23f, 0xff3b2e])); dispose(g); });
  glide('sawtooth', 300, 900, 1.2, .07, 0, 1400); X.toast('PHOENIX! A bird made of fire sparks sweeps across the sky.');
}
// 16. the piano
let notes = [], pianoCd = 0;
export function onPiano(i) {
  if (!X || i < 0) return; notes.push(i); if (notes.length > 6) notes.shift();
  const n = notes.map(k => k % 7), L = n.length;
  const tail = (arr) => arr.length <= L && arr.every((v, k) => v === n[L - arr.length + k]);
  if (pianoCd > 0 || !(tail([0, 1, 2, 0]) || tail([0, 1, 2, 1, 0]))) return;   // the D you walk over on the way back is fine
  pianoCd = 20; notes = [];
  setTimeout(() => {
    playMelody(4);
    for (let k = 0; k < 8; k++) setTimeout(() => X.burst(PIANO.x + R(-14, 14), R(8, 18), PIANO.z + R(-6, 6), pick([0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xff6b35])), k * 260);
    if (find('piano', 'confetti, and the piano plays on · +$200')) X.earn(200, 'Do-Re-Mi');
  }, 350);
}
// 17. the best seat (cinema.js calls onFilmEnd, or its onFinish callback does)
export function onFilmEnd(film, seat, info) {
  if (!X || (info && info.whole === false)) return; const C = cin(); let ok = seat === frontMiddle();
  if (!ok && C && C.seatPos) { try { const q = C.seatPos(seat); ok = q && d2(q, at(CINF, 0, 18)) < 1.5; } catch (_) { } }
  if (!ok) return;
  if (find('seat', 'the best seat in the house')) { unlockFilm(); if (!(C && C.unlock)) setTimeout(() => X.toast('A hidden film is now showing at the Picture Palace: The Making of Phoenix in the Dusty City.'), 2600); }
}
let cinHooked = null;
function hookCinema() {
  const C = cin(); if (!C || cinHooked === C) return; cinHooked = C;
  if (typeof C.onFinish === 'function' && C.hooks) { C.onFinish(onFilmEnd); return; }   // cinema.js: onFinish(fn) is a setter function
  try { C.onFinish = onFilmEnd; if (C.onFinish === onFilmEnd) return; } catch (_) { }  // a settable property on an object
  if (typeof C.setOnFinish === 'function') { C.setOnFinish(onFilmEnd); return; }
  // module namespaces can't be written to: game.js wires CIN's finish callback to EG.onFilmEnd instead (see MERGE note there)
}

// ======================================================================= the Owl
let owlLast = null;
function askOwl() {
  const e = E(), open = SECRETS.filter(s => !has(s.id));
  if (!open.length) { X.modal('The All-Knowing Owl', '"Hoo-hoo! You have found all eighteen secrets. Even I don\'t know any more. Well. Maybe one. But I\'m keeping that one."', 'Thanks, Owl', null); return; }
  let s = pick(open.length > 1 ? open.filter(q => q.id !== owlLast) : open); owlLast = s.id;
  let riddle = s.riddle, spot = null;
  if (s.id === 'ducks') { const left = DUCKS.map((d, i) => i).filter(i => !e.ducks[i]); if (left.length) { const i = pick(left); riddle = `A golden duck: ${DUCKS[i].riddle}`; spot = DUCKS[i].where(); } else if (s.where) spot = s.where(); }
  else if (s.where) spot = s.where();
  for (const q of owl.eyes) q.scale.set(1.4, 1.4, .6);
  glide('sine', 520, 400, .25, .1, 0); glide('sine', 470, 360, .35, .1, .3);
  const body = `The owl's eyes glow. Its head turns all the way around, twice.\n\n"Hoo. ${riddle}"\n\nSecrets found: ${count()} of ${SECRETS.length}.`;
  if (spot) X.modal('The All-Knowing Owl', body, 'Thanks, Owl', null, 'Show me roughly where', () => pinNear(spot, s.name));
  else X.modal('The All-Knowing Owl', body + (s.id === 'bighead' ? '\n\n(This one works anywhere. Walk somewhere quiet first.)' : ''), 'Thanks, Owl', null);
  owl.spin = 1.6;
}
function pinNear(p, name) {
  const a = R(0, TAU), r = R(40, 140); let x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; const d = Math.hypot(x, z); if (d > 1690) { x *= 1690 / d; z *= 1690 / d; }
  X.GPS && X.GPS.go({ id: 'owl-hunch', name: 'The Owl\'s hunch', icon: '🦉', col: '#ffd23f', pos: V(x, 0, z), r: 40, sub: 'somewhere around here' });
  X.toast('The Owl dropped a pin on your GPS. It\'s somewhere within 150 m of there.');
}
function updateOwl(dt) {
  if (!owl.g) return; const f = X.P.pos, d = d2(f, owl.pos);
  owl.blink -= dt; if (owl.blink < -.12) owl.blink = R(2.5, 6); const shut = owl.blink < 0;
  for (const q of owl.eyes) { q.scale.x = lerp(q.scale.x, 1, Math.min(1, dt * 3)); q.scale.y = shut ? .1 : lerp(Math.max(q.scale.y, .1), q.scale.x, Math.min(1, dt * 8)); }
  if (owl.spin > 0) { owl.spin -= dt; owl.head.rotation.y += dt * TAU * 1.3; return; }
  if (d < 14) { const want = Math.atan2(f.x - owl.pos.x, f.z - owl.pos.z) - owl.g.rotation.y; let dh = want - owl.head.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); owl.head.rotation.y += clamp(dh, -1.2, 1.2) * Math.min(1, dt * 4); owl.head.rotation.y = Math.atan2(Math.sin(owl.head.rotation.y), Math.cos(owl.head.rotation.y)); }
}

// ======================================================================= triggers checked every frame
let danceCd = 0, danceHold = 0, sitWas = false, prevR = null, prevF = new THREE.Vector3(), lemonLog = [], frontWas = false, cloudCd = 0, moonCd = 0;
function checks(dt) {
  const P = X.P, f = X.focusPos(), e = E();
  roarCd -= dt; whaleCd -= dt; danceCd -= dt; stonesCd -= dt; pianoCd -= dt; cloudCd -= dt; moonCd -= dt;
  // 4. dance on the Man's base, after dark, the Man not burnt and no gas-can party on
  const onBase = !P.vehicle && P.pos.y > 8.8 && Math.hypot(P.pos.x, P.pos.z) < 7.4;
  if (onBase && P.dancing && dark() && !X.state.manBurnt && !(X.NB && X.NB.party && X.NB.party())) { danceHold += dt; if (danceHold > 6 && !manDance && danceCd <= 0) { danceHold = 0; danceCd = 30; manSway(); } } else danceHold = 0;
  // 5. sit (C) in the lawn chair at the corner of the world
  if (P.sitting && !sitWas && CHAIR && d2(P.pos, CHAIR) < 2.5) {
    P.pos.x = CHAIR.x; P.pos.z = CHAIR.z; P.heading = CHAIR.heading; if (X.player) X.player.g.rotation.y = P.heading;
    if (find('corner', 'Population: you · +$1,200')) X.earn(1200, 'the corner of the world'); else X.floatText('Population: you.');
  }
  sitWas = !!P.sitting;
  // 7. the cloud couch, 800 m above the Temple
  if (cloud.g && Math.abs(f.y - CLOUD.y) < 30 && cloudCd <= 0) {
    const me = V(f.x, P.pos.y, f.z); if (me.distanceTo(CLOUD) < 10 + 2) { cloudCd = 20; bubbleAt('mrrp', cloud.cat.getWorldPosition(V(0, 0, 0)).add(V(0, 1.1, 0)), 1, 4); glide('triangle', 520, 760, .25, .08, 0); glide('triangle', 760, 620, .2, .06, .22);
      if (find('cloud', 'a couch, a lamp and a cat · +$1,000')) X.earn(1000, 'the cloud couch'); }
  }
  // 8. midnight in the middle of the stones
  if (hour() >= 0 && hour() < 1 && d2(f, HENGE) < 6 && f.y < 4) stonesWake();
  // 9. limbo: on wings under the Dust Rail, low and fast
  const r = Math.hypot(P.pos.x, P.pos.z), sp = dt > 0 ? Math.hypot(P.pos.x - prevF.x, P.pos.z - prevF.z) / dt : 0;
  if (P.flying && prevR != null && (prevR - 962) * (r - 962) <= 0 && prevR !== r && P.pos.y < 8 && sp > 30 && sp < 400) { X.stuntText('LIMBO!', 'Under the Dust Rail, low and fast'); if (find('limbo', 'how low can you go · +$200')) X.earn(200, 'limbo under the Dust Rail'); }
  prevR = r; prevF.copy(P.pos);
  // 10. a rocket bike in turbo, close to the Man, at night
  const v = P.vehicle;
  if (v && v.kind === 'bike' && v.turbo && dark() && Math.hypot(v.pos.x, v.pos.z) < 12 && moonCd <= 0) { moonCd = 30; X.stuntText('Moonlight Ride', 'The Man tips his hat'); if (find('moon', 'a rocket bike at night · +$300')) X.earn(300, 'a moonlight ride'); }
  // 13. front row at Crude Awakening when it erupts
  const C = X.CR && X.CR._dbg && X.CR._dbg.C, blast = !!(C && C.blast);
  if (blast && !frontWas && C.pos && d2(f, C.pos) < 20) { sootUp(); setTimeout(() => { X.stuntText('Front Row!', 'Sooty from beak to tail'); if (find('front', 'sooty for a minute · +10 good vibes')) X.addKarma(10, 'front row at the eruption'); }, 1800); }
  frontWas = blast;
}

// ======================================================================= hooks
export function onHorn() {
  if (!X || !settled) return; const f = X.focusPos(), t = clock;
  if (has('ducks') && X.P.vehicle) quack(false, .05);     // Duck Commander: every horn quacks
  hornLog.push({ t, x: f.x, z: f.z }); hornLog = hornLog.filter(h => t - h.t < 20);
  const near = (p, r, win) => hornLog.filter(h => t - h.t < win && Math.hypot(h.x - p.x, h.z - p.z) < r).length;
  if (d2(f, at(DUCKF, 0, 0)) < 30 && near(at(DUCKF, 0, 0), 30, 10) >= 3) { hornLog = []; duckQuacks(); return; }
  if (d2(f, at(BONESF, 0, -2)) < 16) { roar(); return; }
  if (d2(f, WHALE) < 30) { whale(); return; }
  if (OUTPOST && d2(f, OUTPOST) < 15 && near(OUTPOST, 15, 20) >= 5) {
    hornLog = [];
    if (X.wantedStars && X.wantedStars() > 0) { X.toast('Captain Mesa leans out of the outpost: "Honk all you like, bird. You still have stars."'); return; }
    X.state.strikes = 0; X.stuntText('Lemonade Stand-off', 'Captain Mesa gives up');
    X.toast('Captain Mesa stomps out of the outpost: "FINE. Lemonade\'s on the house." She tears up your Ranger strikes.');
    find('lemon', 'Ranger strikes wiped');
  }
}
const CHEAT = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'];
let cheat = [];
export function onKey(code) {
  if (!X || !/^Arrow/.test(code)) return;
  cheat.push(code); if (cheat.length > CHEAT.length) cheat.shift();
  if (cheat.length === CHEAT.length && cheat.every((c, i) => c === CHEAT[i])) { cheat = []; if (!X.P.vehicle) bigHeads(); }
}
const nearOwl = () => owl.g && onFoot() && d2(X.P.pos, owl.pos) < 3;
const nearTent = () => TENTP && onFoot() && d2(X.P.pos, TENTP) < 3.2;
const fortDoorOpen = () => { const F = fort(); if (!F || !F.hangar51Open) return false; try { return !!F.hangar51Open(); } catch (_) { return false; } };
const nearDoor = () => !has('hangar') && !h51.opening && !fortDoorOpen() && onFoot() && d2(X.P.pos, doorSpot()) < 7;
const nearChair = () => CHAIR && onFoot() && !X.P.sitting && d2(X.P.pos, CHAIR) < 2.5;
export function prompt() {
  if (!X || !settled) return null;
  if (nearOwl()) return '<kbd>E</kbd>Ask the All-Knowing Owl';
  if (nearTent()) return '<kbd>E</kbd>Knock on the purple tent';
  if (nearDoor()) { const n = h51.knocks.filter(t => clock - t < 8).length; return n ? `<kbd>E</kbd>Knock again (${n} of 3)` : '<kbd>E</kbd>Knock on the hangar door'; }
  if (nearChair()) return '<kbd>C</kbd>Sit in the lawn chair';
  return null;
}
export function interact() {
  if (!X || !settled) return false;
  if (nearOwl()) { askOwl(); return true; }
  if (nearTent()) {
    glide('sine', 900, 500, .4, .05, 0); bubbleAt('Shh.', V(TENTP.x, 3.4, TENTP.z), 1, 3.5);
    if (find('tent', '"Shh. Officially there are 28,000." · +$281')) X.earn(281, 'tent 28,001'); else X.toast('A whisper from inside the purple tent: "Shh. Officially there are 28,000."');
    return true;
  }
  if (nearDoor()) {
    h51.knocks = h51.knocks.filter(t => clock - t < 8); h51.knocks.push(clock); knock();
    const n = h51.knocks.length; X.floatText(n === 1 ? 'Knock knock.' : n === 2 ? 'Knock knock. Something shuffles inside…' : 'Knock knock knock!');
    if (n >= 3) { h51.knocks = []; openHangar(true); }
    return true;
  }
  return false;
}
function openHangar(loud) {
  const F = fort(); if (F && F.openHangar51) { try { F.openHangar51(); } catch (_) { } }
  h51.opening = true; if (h51.stuff) h51.stuff.visible = true;
  for (const o of h51.doorObs) o.r = 0;
  if (!loud) { h51.open = 1; return; }
  glide('sawtooth', 80, 120, 2.2, .08, 0, 300);
  setTimeout(() => { for (const f of [523, 659, 784, 988]) glide('square', f, f, .12, .05, (f - 500) / 1500); }, 2300);
  setTimeout(() => { X.toast('The door rolls up. A small grey alien DJ looks up from the decks, waves, and turns the music up. The cow is here too. So is a UFO.'); if (find('hangar', 'an alien DJ, the cow and a UFO · +$510')) X.earn(510, 'Hangar 51'); }, 2400);
}
function updateHangar(dt) {
  if (h51.opening && h51.open < 1) h51.open = Math.min(1, h51.open + dt / 2.4);
  if (h51.door) { const k = h51.open; h51.door.scale.y = Math.max(.02, 1 - k); h51.door.position.y = 2.4 + k * 2.4 * .97; }
  if (h51.stuff && h51.stuff.visible && d2(X.P.pos, h51.stuff.position) < 120) {
    h51.alien.rotation.x = Math.sin(clock * 8) * .15; h51.dj.rotation.z = Math.sin(clock * 4) * .06; h51.ufo.rotation.y += dt * .4; h51.ufo.position.y = 1.3 + Math.sin(clock * 1.5) * .15;
  }
}
// Biscuit's nose (story.js): is there an unfound secret within r metres?
let hintPts = [];
export function nearUnfound(p, r) {
  if (!X || !settled || !p) return false; const e = E();
  for (const h of hintPts) { if (h.duck != null ? e.ducks[h.duck] : has(h.id)) continue; const q = h.pos; if (Math.abs(q.x - p.x) < r && Math.abs(q.z - p.z) < r && Math.hypot(q.x - p.x, q.z - p.z) < r) return true; }
  return false;
}
export function places() { return owl.pos ? [{ id: 'owl', name: 'The All-Knowing Owl', icon: '🦉', col: '#ffd23f', pos: owl.pos, sub: 'one riddle about a secret, free' }] : []; }

// ======================================================================= the phone's Secrets tab
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function renderTab() {
  if (!X) return ''; const e = E(), n = count(), dk = ducksFound();
  let h = `<div class="ph-card on"><span class="meta">Secrets</span><h4>${n} of ${SECRETS.length}</h4><p>Hidden all over the playa. Stuck? The All-Knowing Owl by the Picture Palace gives out free riddles.</p>`;
  h += `<p>${[[4, 'Secret Agent outfit'], [8, 'super rainbow trail'], [12, 'a hidden film'], [18, '$5,000 and a statue']].map(([k, t]) => `${n >= k ? '✓' : '·'} ${k}: ${t}`).join('<br>')}</p></div>`;
  SECRETS.forEach((s, i) => {
    const got = has(s.id), done = typeof s.done === 'function' ? s.done() : s.done;
    const meta = `#${i + 1}${s.id === 'ducks' ? ` · ${dk} of 12 ducks` : s.id === 'words' && e.words.length ? ` · ${e.words.length} of 5 words` : ''}${got ? ' · found' : ''}`;
    h += `<div class="ph-card${got ? ' on' : ''}"><span class="meta">${esc(meta)}</span><h4>${got ? esc(s.name) : '???'}</h4><p>${esc(got ? done : s.riddle)}</p></div>`;
  });
  return h;
}

// ======================================================================= boot + per frame
export function initEggs(ctx) {
  X = ctx;
  CINF = frameAt(7.125, 141); FORTF = frameAt(7.2, 1500); DUCKF = frameAt(.75, 1150); BONESF = frameAt(7, 1118);
  WHALE = X.clockPos(1.74, 470); HENGE = X.clockPos(11.6, 1120); PIANO = X.clockPos(.06, 450); CORNER = X.clockPos(12, 1736);
  CLOUD = V(0, 800, -190); OUTPOST = V(239, 0, 186);
  E();
  if (X.OUTFITS && !X.OUTFITS.some(o => o.id === 'agent')) X.OUTFITS.push({ id: 'agent', name: 'Secret Agent', need: 0, unlock: 'agent', how: 'Find 4 secrets', o: { kind: 'rogue', body: 0x24272e, cape: 0x111216, hat: 0x2c2f36, neon: 0x46f1ff } });
  mats(); buildOwl(); buildCorner(); buildTent(); buildCloud();
  if (!fort()) buildHangar();      // fort.js builds the real Hangar 51
}
function settle() { // first frame: the obstacle grid exists, the bus is parked, cinema.js / fort.js (if any) are built
  settled = true;
  if (X.RG && X.RG.outpostSpot) OUTPOST = V(X.RG.outpostSpot.x, 0, X.RG.outpostSpot.z);
  if (!fort()) buildHangarStuff();   // fort.js has its own alien DJ, cow and UFO inside the real Hangar 51
  placeDucks();
  hintPts = SECRETS.filter(s => s.where && !s.noHint && s.id !== 'ducks').map(s => ({ id: s.id, pos: s.where() }));
  DUCKS.forEach((d, i) => { if (!d.bus) hintPts.push({ id: 'ducks', duck: i, pos: d.where() }); });
  resync();
}
let lastStory = null;
function resync() { // after a load (state.story replaced) put the world back the way the save says
  lastStory = X.state.story; const e = E();
  for (const k of ducks) { const got = !!e.ducks[k.i]; k.got = got; k.pop = 0; k.m.visible = !got; if (!got) k.m.scale.setScalar(1.4); }
  if (has('hangar')) openHangar(false);
  tiers(false); hookCinema();
  if (ducksFound() >= 12 && find('ducks', 'every horn quacks now · +$2,000')) { X.earn(2000, 'Duck Commander'); buildCrown(); }   // the game closed inside getDuck's 0.7 s wait: pay the secret now
}
export function update(dt) {
  if (!X) return;
  if (!settled) settle();
  if (X.state.story !== lastStory) resync();
  clock += dt;
  hookCinema();
  updateDucks(dt); checks(dt); updateFx(dt); updateSoot(dt); updateBig(dt); updateRain(dt); updateOwl(dt); updateHangar(dt);
  if (cloud.cat) { cloud.t += dt; cloud.cat.scale.y = 1 + Math.sin(cloud.t * 1.6) * .04; }
}
export const _dbg = { fakeCinema(c) { fakeCin = c; frontIdx = null; cinHooked = null; }, SECRETS, DUCKS, ducks, E, find, count, h51, owl, cloud, big, getDuck, bigHeads, askOwl, onFilmEnd, duckRain, ufoCrossing, fireBird, disco, frontMiddle,
  get rain() { return rain; }, get skyObj() { return skyObj; }, get statue() { return statue; }, get soot() { return soot; }, get CHAIR() { return CHAIR; }, get TENTP() { return TENTP; }, get OUTPOST() { return OUTPOST; }, doorSpot, seatSpot, screenTop, towerRoof, at, get CINF() { return CINF; }, get FORTF() { return FORTF; } };
