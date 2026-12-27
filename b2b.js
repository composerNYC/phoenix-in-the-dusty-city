// Phoenix in the Dusty City — back to back with DJ Stadenco on his bus (REVIEW item 73).
// Press E at the DJ Stadenco Bus and choose "Go B2B!": Phoenix takes the second pair of decks on the bus's stage while the
// crew drives (to the Man during the first mission, a parade around the playa after it). A B2B battle in five rounds:
// DJ Stadenco plays 8 bars of one of his best tunes and sets the mark on the hype meter, then Phoenix has 16 bars to keep up.
// The DJ panel is a mixer between two CDJs: tracks 1–4, eight FX pads (A S D F G H J K) and Space to build and drop.
// Every FX pad pushes the hype (more on the beat, less when you repeat yourself) and the hype pulls people in: game.js keeps
// 70 people dancing along with the bus all the time and up to about 300 at full hype (updateBusCrowd). After the five rounds
// the set goes on as a free party for as long as Phoenix stays. E leaves the decks.
// game.js owns the world, the crowd and the music engine: it calls initB2B(ctx) once, update(dt) every frame, hold(dt)
// instead of the on-foot physics while the set is on, key(code) from handleKey, camera(cam, dt) from updateCamera,
// cutoff() for the music filter and exitXZ() for the save.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

let X = null;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const TAU = Math.PI * 2;
export const MINE = [0, 1, 2, 3];   // Phoenix's crate: the four playa stations, keys 1–4
export const HIS = [4, 5, 6, 7];    // DJ Stadenco's best tunes (game.js STATIONS 4–7)
const ROUNDS = 5, MARKS = [48, 58, 67, 76, 85];
const HIS_BARS = 8, MY_BARS = 16, BUILD_FULL = 3;
// the pads: key, name, hype, own cooldown in seconds (the air horn and the big ones can't be spammed)
const PADS = [
  { code: 'KeyA', key: 'A', id: 'echo', name: 'Echo', gain: 4, col: '#46f1ff' },
  { code: 'KeyS', key: 'S', id: 'sweep', name: 'Filter sweep', gain: 0, col: '#9b6bff', hold: true },
  { code: 'KeyD', key: 'D', id: 'roll', name: 'Beat roll', gain: 4.5, col: '#b4ff39' },
  { code: 'KeyF', key: 'F', id: 'flames', name: 'Flames', gain: 5, col: '#ff6b35', cd: 1.2 },
  { code: 'KeyG', key: 'G', id: 'lasers', name: 'Lasers', gain: 4, col: '#3dff8a' },
  { code: 'KeyH', key: 'H', id: 'horn', name: 'Air horn', gain: 3, col: '#ffd23f' },
  { code: 'KeyJ', key: 'J', id: 'co2', name: 'CO₂ + confetti', gain: 6.5, col: '#ffffff', cd: 2.5 },
  { code: 'KeyK', key: 'K', id: 'brake', name: 'Vinyl brake', gain: 6, col: '#ff4fa8', cd: 3 },
];
const LINES = {
  start: ['Phoenix! Let’s GO! I’ll start, you follow!', 'Back to back! Watch and learn, kid!', 'The playa is watching. Can you keep up?'],
  your: ['Your turn! Show me what you got!', 'Take it, Phoenix!', 'Over to you! Don’t let them stop dancing!', 'Your decks! Keep them jumping!'],
  kept: ['Ohhh you’re GOOD!', 'Okay okay, you kept up!', 'Phoenix! That was fire!', 'The crowd loves you!'],
  lost: ['Not bad, kid! Watch THIS.', 'Close! My turn again.', 'They want more! Let me show you.', 'Hmm, warm. Watch the master.'],
  his: ['This one’s my biggest tune!', 'Hands UP!', 'Can you top THIS?', 'Bunny ears in the air!'],
  free: ['Free party! Let’s go all night!', 'Phoenix and Stadenco! Best B2B on the playa!'],
};

const S = {
  on: false, mode: 'his', round: 0, t: 0, len: 0, waitCue: false, hype: 30, mark: 0, kept: 0, res: [],
  building: false, build: 0, touchHold: false, riser: null, rollNext: 0, sweepOn: false, sweepT: 0, touchSweep: false,
  cd: {}, last: '', lastT: -9, combo: 0, setT: 0, plan: [], hornCd: 0, hornNag: 0, earlyNag: 0, waitNag: 0,
  fans: 0, best: 0, tips: 0, drops: 0, uiT: 0, word: '', wordT: 0, wordHot: false, deckA: 4, deckB: 0, xf: 0, view: 0,
  chain: null, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), camInit: false, his: { building: false, t: 0 },
};
export const active = () => S.on;
export const hype = () => S.on ? S.hype : 0;
export function stats() { return { on: S.on, mode: S.mode, round: S.round, hype: S.hype, mark: S.mark, kept: S.kept, res: S.res.slice(), fans: S.fans, best: S.best, tips: S.tips, drops: S.drops, t: S.t, len: S.len, waitCue: S.waitCue, station: X.audio.station, cue: X.audio.cue }; }
const bus = () => X.SB.busRef();
const barSec = st => 4 * 60 / X.STATIONS[st].bpm;
const beatSec = () => 60 / X.STATIONS[Math.max(0, X.audio.station)].bpm;

// ================= the set =================
export function start() {
  const P = X.P, b = bus();
  if (!b) return false;
  if (X.wantedStars() > 0 || X.jailed()) { X.toast('The Rangers are on your tail. Lose them before you take the decks.'); return false; }
  if (X.armed()) X.holster();
  P.sitting = P.dancing = false; P.vel.set(0, 0, 0); P.vy = 0;
  qaCache = {};
  Object.assign(S, { on: true, mode: 'his', round: 0, t: 0, len: 0, waitCue: false, hype: 32, mark: 0, kept: 0, res: [], building: false, build: 0, touchHold: false,
    sweepOn: false, touchSweep: false, cd: {}, last: '', lastT: -9, combo: 0, setT: 0, plan: [], hornCd: 0, hornNag: 0, earlyNag: 0, waitNag: 0,
    fans: 0, best: 0, tips: 0, drops: 0, uiT: 0, word: '', wordT: 0, deckA: 4, deckB: 0, xf: 0, camInit: false, his: { building: false, t: 0 }, pending: null, lastMix: -99, lastDrop: -99 });
  X.SB.setB2B(true);
  X.audio.cue = null; X.audio.onCue = mixed;
  const st = X.state.stats; st.b2bSets = (st.b2bSets || 0) + 1;
  chainOn();
  X.releaseLock && X.releaseLock();   // the mouse is for the mixer now
  document.body.classList.add('b2b');
  $('#b2b').hidden = false;
  hold(0); X.oneShot(X.player, 'Interact', .6);
  X.SB.say(pick(LINES.start), 4);
  X.toast('Back to back with DJ Stadenco! He plays first and sets the mark. Then it’s your turn: keep the hype above his mark.');
  beginHis();
  render(true);
  return true;
}
export function stop(msg) {
  if (!S.on) return;
  endRiser(); sweepEnd(false); S.on = false; S.building = false; S.touchHold = false;
  X.audio.cue = null; X.audio.onCue = null;
  chainOff();
  X.SB.setB2B(false); X.SB.setHype(0);
  const b = bus(), P = X.P;
  if (b) {   // step off beside the bus, on the ground
    const p = X.SB.toWorld(X.SB.WID / 2 + 2.6, 0, -6, new THREE.Vector3()); X.collide(p, .45);
    P.pos.set(p.x, X.groundHeight(p.x, p.z), p.z); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true; P.heading = b.heading - Math.PI / 2;
    X.player.g.rotation.set(0, P.heading, 0);
    if (!msg) X.SB.say('Thanks for the B2B, Phoenix!', 4);
  }
  const st = X.state.stats; st.b2bBest = Math.max(st.b2bBest || 0, S.best);
  document.body.classList.remove('b2b'); $('#b2b').hidden = true;
  X.toast(msg || `Set over: ${S.best} dancing at the peak${S.tips ? `, $${S.tips} in tips` : ''}. DJ Stadenco keeps the party rolling.`);
  X.relock && X.relock();
}
export function exitXZ() { const p = X.SB.toWorld(X.SB.WID / 2 + 2.6, 0, -6, new THREE.Vector3()); return { x: p.x, z: p.z }; }
// Phoenix stays at his decks while the set is on (game.js calls this instead of the on-foot physics)
const _hp = new THREE.Vector3();
export function hold(dt) {
  const b = bus(), P = X.P, pl = X.player; if (!b) return;
  X.SB.boothWorld(1, _hp); P.pos.copy(_hp); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true; P.heading = b.heading + Math.PI;
  pl.g.rotation.set(0, P.heading, 0);
  X.animPerson(pl, 'dance', dt * (.8 + S.hype / 140), 0);
}
// the camera: out in the crowd behind the bus, looking up at the stage (V: a drone shot from high above)
export function camera(cam, dt) {
  const t = performance.now() * .001;
  X.SB.crowdCam(S.view, t, _cp, _cl);
  if (!S.camInit) { S.camPos.copy(_cp); S.camLook.copy(_cl); S.camInit = true; }
  const k = Math.min(1, dt * 4); S.camPos.lerp(_cp, k); S.camLook.lerp(_cl, k);
  cam.position.copy(S.camPos); cam.lookAt(S.camLook);
  if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); }
}
const _cp = new THREE.Vector3(), _cl = new THREE.Vector3();

// ---- the battle: his turn, then yours ----
let qaCache = {};   // render() runs ~16 times a second: look the panel's nodes up once per set
const qa = sel => { const c = qaCache[sel]; if (c && c.length && c[0].isConnected) return c; return (qaCache[sel] = document.querySelectorAll(sel)); };
function cueTrack(st) {
  const A = X.audio;
  if (!A.ctx || A.musicLevel < .005) { A.station = st; mixed(st); return; }
  if (A.station === st && A.cue == null) { mixed(st); return; }
  A.cue = st; S.waitCue = true; S.cueWait = 0;
}
function mixed(st) {   // the music scheduler calls this when a cued track comes in on the bar
  if (!S.on) return;
  S.waitCue = false;
  if (HIS.includes(st)) S.deckA = st; else S.deckB = st;
  if (S.pending) { const f = S.pending; S.pending = null; f(st); }
  render(true);
}
function beginHis() {
  if (S.building) { endRiser(); S.building = false; S.build = 0; }
  S.round++; S.mode = 'his'; S.mark = MARKS[S.round - 1]; S.xf = -1;
  const st = HIS[(S.round - 1) % HIS.length];
  S.pending = s => { S.t = 0; S.len = HIS_BARS * barSec(s); S.plan = makePlan(); S.his = { building: false, t: 0 }; X.SB.say(pick(LINES.his), 4); };
  cueTrack(st);
  banner(`ROUND ${S.round}: DJ STADENCO`, 'His turn. Watch the mark he sets on the hype meter.');
}
function beginMine() {
  S.mode = 'mine'; S.xf = 1; S.combo = 0;
  S.hype = Math.min(S.hype, S.mark * .65);   // the floor waits to see what the newcomer has got
  const st = MINE.includes(S.deckB) ? S.deckB : MINE[(S.round - 1) % MINE.length];
  S.pending = s => { S.t = 0; S.len = MY_BARS * barSec(s); };
  cueTrack(st);
  X.SB.say(pick(LINES.your), 4);
  banner('YOUR TURN!', `Keep the hype above ${S.mark}: hit the FX pads on the beat, drop with Space.`);
  X.sfx.chime && X.sfx.chime();
}
function endMine() {
  const ok = S.hype >= S.mark; S.res.push(ok); if (ok) S.kept++;
  if (ok) { X.stuntText('YOU KEPT UP!', `Round ${S.round}: ${Math.round(S.hype)} vs his ${S.mark}`); X.SB.say(pick(LINES.kept), 4); X.busCheer(4); X.SB.fx('confetti', .6); }
  else { X.stuntText('Stadenco takes the round', `Round ${S.round}: ${Math.round(S.hype)} vs his ${S.mark}`); X.SB.say(pick(LINES.lost), 4); }
  if (S.round < ROUNDS) beginHis(); else finish();
}
function finish() {
  S.mode = 'free'; S.xf = 0; S.len = 0;
  const st = X.state.stats, won = S.kept >= 3;
  if (won) {
    const first = !st.b2bWins; st.b2bWins = (st.b2bWins || 0) + 1;
    const pay = first ? 1000 : 300; X.earn(pay, 'B2B with DJ Stadenco'); X.addKarma(first ? 40 : 10, 'B2B with DJ Stadenco');
    X.stuntText('PHOENIX KEPT UP WITH DJ STADENCO!', `${S.kept} of ${ROUNDS} rounds · $${pay}`);
    X.SB.say('LEGEND! Best B2B partner I ever had!', 6); X.SB.fx('drop', 1.4); X.busCheer(6);
    X.toast(first ? 'DJ Stadenco: “Phoenix, you’re the real deal. The decks are yours any time.” The party goes on: play as long as you like, E to step off.' : 'Another win back to back with DJ Stadenco! The party goes on: E to step off.');
  } else {
    X.stuntText('DJ Stadenco wins this one', `You kept up in ${S.kept} of ${ROUNDS} rounds. Win 3 to beat him.`);
    X.SB.say('Good set, kid! Practise and come back!', 6);
    X.toast('The battle is over, the party isn’t: keep playing, E to step off. Next time keep up in 3 rounds to win.');
  }
  banner('FREE PARTY', 'No more rounds: you and DJ Stadenco, all night long.');
  X.saveGame && X.saveGame();
}
// DJ Stadenco's turn: a few FX at musical moments, then a build and a drop
function makePlan() {
  const ids = ['echo', 'roll', 'flames', 'lasers', 'horn', 'co2', 'brake', 'lasers', 'flames'];
  const n = 4 + Math.min(3, S.round), plan = [];
  for (let i = 0; i < n; i++) plan.push({ at: .06 + i * (.5 / n) + R(0, .04), id: pick(ids) });
  plan.push({ at: .58, id: 'build' }, { at: .8, id: 'drop' }, { at: .9, id: 'co2' });
  return plan;
}

export function update(dt) {
  if (!S.on) return;
  const b = bus(), P = X.P;
  if (!b || X.wantedStars() > 0 || X.jailed() || P.struggle || P.dead > 0) { stop('The set is cut short. DJ Stadenco grabs both decks.'); return; }
  S.setT += dt; S.wordT -= dt; S.hornCd -= dt; S.hornNag -= dt; S.earlyNag -= dt; S.waitNag -= dt;
  // the scheduler mixes a cued track in on the bar; if the audio is suspended it never does, so after 4 s just cut over
  if (S.waitCue && (S.cueWait = (S.cueWait || 0) + dt) > 4) { const A = X.audio, st = A.cue; A.cue = null; if (st != null) A.station = st; mixed(st != null ? st : A.station); }
  if (!S.waitCue && S.mode !== 'free') S.t += dt;
  // holds: Space builds (Phoenix's turn and the free party), S sweeps the filter
  if (S.mode !== 'his') {   // DJ Stadenco's own build runs in the turn code below
    const held = !!(X.keys.Space || S.touchHold);
    if (held && !S.building) startBuild(); else if (!held && S.building) drop('mine');
    if (S.building) {
      S.build += dt; const k = clamp(S.build / BUILD_FULL, 0, 1);
      S.rollNext -= dt; if (S.rollNext <= 0) { S.rollNext += beatSec() / (k < .34 ? 2 : k < .67 ? 4 : 8); snare(.05 + .13 * k); }
    }
    const sw = !!(X.keys.KeyS || S.touchSweep);
    if (sw && !S.sweepOn) sweepStart(); else if (!sw && S.sweepOn) sweepEnd(true);
  } else if (S.sweepOn) sweepEnd(false);
  // the turns
  if (S.mode === 'his' && !S.waitCue && S.len > 0) {
    const f = S.t / S.len;
    S.hype += (S.mark - S.hype) * Math.min(1, dt * .5);
    while (S.plan.length && f >= S.plan[0].at) { const e = S.plan.shift(); if (e.id === 'build') { S.his.building = true; S.his.t = 0; startBuild(); } else if (e.id === 'drop') { S.his.building = false; drop('his'); } else runFx(e.id, 'his'); }
    if (S.his.building) { S.his.t += dt; S.build = S.his.t; const k = clamp(S.build / BUILD_FULL, 0, 1); S.rollNext -= dt; if (S.rollNext <= 0) { S.rollNext += beatSec() / (k < .34 ? 2 : k < .67 ? 4 : 8); snare(.05 + .13 * k); } }
    if (f >= 1) beginMine();
  } else if (S.mode === 'mine' && !S.waitCue && S.len > 0) {
    if (S.t >= S.len) endMine();
  }
  // the crowd: hype fades unless you keep it going (DJ Stadenco's turns hold it near his mark)
  if (S.mode !== 'his') S.hype = Math.max(12, S.hype - (.35 + S.hype * .012) * dt);
  X.SB.setHype(S.hype);
  S.fans = X.busFans(); if (S.fans > S.best) S.best = S.fans;
  S.uiT -= dt; if (S.uiT <= 0) { S.uiT = .06; render(false); }
}

// ================= keys and pads =================
export function key(code) {
  if (!S.on) return false;
  if (code === 'KeyM') return false;                       // the map still opens
  if (code === 'KeyE') { stop(); return true; }
  if (code === 'KeyV') { S.view = 1 - S.view; word(S.view ? 'Drone view' : 'Crowd view'); return true; }
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (m) { track(+m[1] - 1); return true; }
  const p = PADS.find(q => q.code === code); if (p && !p.hold) { press(p.id); return true; }
  return true;                                              // every other key is swallowed while you're on the decks
}
function track(i) {
  const st = MINE[i];
  if (S.mode === 'his') { S.deckB = st; word(`${X.STATIONS[st].name} is cued for your turn`); render(true); return; }
  if (S.waitCue) { word('Mixing on the next bar…'); return; }
  if (X.audio.station === st && X.audio.cue == null) { word(`${X.STATIONS[st].name} is already playing`); return; }
  X.oneShot(X.player, 'Interact', .6); S.deckB = st;
  const fresh = S.setT - (S.lastMix || -99) > 10; S.lastMix = S.setT;
  S.pending = () => { S.hype = Math.min(100, S.hype + (fresh ? 7 : 2)); word(`${X.STATIONS[st].name} is in`); };
  cueTrack(st); render(true);
}
// an FX pad from Phoenix: the effect, and hype for the crowd (more on the beat, less for the same pad twice in a row)
function press(id) {
  const p = PADS.find(q => q.id === id);
  if (S.mode === 'his' && id !== 'horn') { if (S.waitNag <= 0) { S.waitNag = 4; word('Stadenco’s turn! Wait for the handover (the horn is fine).'); } return; }
  if ((S.cd[id] || 0) > S.setT) { word(`${p.name} is recharging`); return; }
  S.cd[id] = S.setT + (p.cd || .3);
  if (id === 'horn') { horn(); return; }
  let gain = p.gain; const on = onBeat();
  if (on) { gain *= 1.6; S.combo = Math.min(8, S.combo + 1); } else S.combo = 0;
  if (S.last === id && S.setT - S.lastT < 2) gain *= .45;
  gain *= 1 + S.combo * .06; S.last = id; S.lastT = S.setT;
  S.hype = Math.min(100, S.hype + gain);
  word(on ? `${p.name} · ON BEAT${S.combo > 2 ? ` ×${S.combo}` : ''}` : p.name, on);
  runFx(id, 'mine'); X.busCheer(1 + gain * .15);
}
function onBeat() {   // within a little of a beat of the music that is playing
  const A = X.audio; if (!A.ctx || !A.beatT || A.musicLevel < .01) return Math.random() < .5;
  const bl = beatSec(); let ph = ((A.ctx.currentTime - A.beatT) / bl) % 1; if (ph < 0) ph += 1;
  return ph < .17 || ph > .85;
}
function horn() {
  if (S.hornCd > 0) {
    S.hype = Math.max(12, S.hype - 3); hornSound(.45);
    if (S.hornNag <= 0) { S.hornNag = 8; word('Easy on the air horn!'); }
    return;
  }
  S.hornCd = 4; S.hype = Math.min(100, S.hype + 3); hornSound(1); X.busCheer(1.5); flash('horn', 'mine'); word('Air horn!');
}
// the effects themselves (both DJs use them)
function runFx(id, who) {
  flash(id, who);
  const SB = X.SB;
  if (id === 'echo') echoThrow();
  else if (id === 'roll') beatRoll();
  else if (id === 'flames') SB.fx('flames');
  else if (id === 'lasers') { SB.fx('lasers'); zap(); }
  else if (id === 'horn') hornSound(.9);
  else if (id === 'co2') { SB.fx('co2'); SB.fx('confetti'); hiss(); }
  else if (id === 'brake') brake();
  if (who === 'his') { const p = PADS.find(q => q.id === id); if (p) word(`Stadenco: ${p.name}!`); X.busCheer(1.5); }
}
function startBuild() {
  S.building = true; S.build = 0; S.rollNext = 0;
  const ctx = ac(); if (!ctx) return; const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = X.audio.noise; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + 4);
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + 4);
  s.connect(f); f.connect(g); g.connect(out()); s.start(t);
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + 4);
  const og = ctx.createGain(); og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.045, t + 4);
  o.connect(og); og.connect(out()); o.start(t);
  S.riser = { s, o, gains: [g, og] };
}
function endRiser() {
  const r = S.riser; S.riser = null; const ctx = ac(); if (!r || !ctx) return; const t = ctx.currentTime;
  for (const g of r.gains) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(.0001, t + .08); }
  r.s.stop(t + .1); r.o.stop(t + .1);
}
function drop(who) {
  const held = S.build, k = clamp(held / BUILD_FULL, 0, 1);
  S.building = false; endRiser(); S.build = 0;
  if (who === 'mine' && held < .6) { S.hype = Math.max(12, S.hype - 2); if (S.earlyNag <= 0) { S.earlyNag = 8; word('Too soon! Hold Space longer, then let go.'); } return; }
  boom(k); X.SB.fx('drop', .6 + k * .8); X.busCheer(2 + 4 * k); X.oneShot(X.player, 'Jump_Full_Short', .7);
  if (who === 'his') { X.stuntText('STADENCO DROPS IT!', `The crowd goes wild · mark ${S.mark}`); return; }
  const since = S.setT - (S.lastDrop || -99); S.lastDrop = S.setT; S.drops++;
  let gain = 7 + 22 * k; if (since < 8) gain *= .35;
  S.hype = Math.min(100, S.hype + gain);
  let tip = 0; if (S.fans >= 10 && k > .4) { tip = Math.min(120, Math.round(S.fans * (.15 + .25 * k))); S.tips += tip; X.earn(tip, 'DJ tips'); }
  X.stuntText(k > .9 ? 'THE DROP!' : k > .6 ? 'Drop!' : 'Small drop', `${S.fans} dancing${tip ? ` · $${tip} in tips` : ''}`);
}
function sweepStart() { S.sweepOn = true; S.sweepT = S.setT; flash('sweep', 'mine', true); const c = S.chain, ctx = ac(); if (c && ctx) { const t = ctx.currentTime; c.hp.frequency.cancelScheduledValues(t); c.hp.frequency.setValueAtTime(Math.max(20, c.hp.frequency.value), t); c.hp.frequency.exponentialRampToValueAtTime(3500, t + beatSec() * 4); } }
function sweepEnd(score) {
  if (!S.sweepOn) return; S.sweepOn = false; flash('sweep', 'mine', false);
  const c = S.chain, ctx = ac(); if (c && ctx) { const t = ctx.currentTime; c.hp.frequency.cancelScheduledValues(t); c.hp.frequency.setValueAtTime(Math.max(20, c.hp.frequency.value), t); c.hp.frequency.exponentialRampToValueAtTime(15, t + .06); }
  if (!score) return;
  const held = S.setT - S.sweepT, k = clamp(held / (beatSec() * 4), 0, 1);
  if (held < .25) return;
  let gain = 2 + 7 * k; const on = onBeat(); if (on) { gain *= 1.5; S.combo = Math.min(8, S.combo + 1); } else S.combo = 0;
  if (S.last === 'sweep' && S.setT - S.lastT < 3) gain *= .5; S.last = 'sweep'; S.lastT = S.setT;
  S.hype = Math.min(100, S.hype + gain); word(on ? 'Filter sweep · ON BEAT' : 'Filter sweep', on); X.busCheer(1 + k * 2);
  if (k > .7) X.SB.fx('flash');
}

// ================= sound: an FX chain on the music (high-pass, gate, echo), and one-shots into the music bus =================
const ac = () => X.audio.ctx;
const out = () => X.audio.musicVol;
function chainOn() {
  const A = X.audio, ctx = A.ctx; if (!ctx || S.chain || !A.lp || !A.musicVol) return;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 15; hp.Q.value = .9;
  const gate = ctx.createGain(); gate.gain.value = 1;
  const send = ctx.createGain(); send.gain.value = 0; const dl = ctx.createDelay(2); dl.delayTime.value = .37;
  const fb = ctx.createGain(); fb.gain.value = .55; const wet = ctx.createGain(); wet.gain.value = .75;
  try { A.lp.disconnect(A.musicVol); } catch (_) {}
  A.lp.connect(hp); hp.connect(gate); gate.connect(A.musicVol); gate.connect(send); send.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(A.musicVol);
  S.chain = { hp, gate, send, dl, fb, wet };
}
function chainOff() {
  const A = X.audio, c = S.chain; if (!c) return; S.chain = null;
  try { A.lp.disconnect(c.hp); } catch (_) {}
  try { A.lp.connect(A.musicVol); } catch (_) {}
  for (const n of [c.hp, c.gate, c.send, c.dl, c.fb, c.wet]) try { n.disconnect(); } catch (_) {}
}
function echoThrow() {
  const c = S.chain, ctx = ac(); if (!c || !ctx) return; const t = ctx.currentTime, b = beatSec();
  c.dl.delayTime.setValueAtTime(b * .75, t); c.send.gain.cancelScheduledValues(t);
  c.send.gain.setValueAtTime(1, t); c.send.gain.setValueAtTime(0, t + b);
}
function beatRoll() {   // the beat chopped into sixteenths for two beats, faster at the end
  const c = S.chain, ctx = ac(); if (!c || !ctx) return; const t0 = ctx.currentTime, b = beatSec(), G = c.gate.gain;
  G.cancelScheduledValues(t0); G.setValueAtTime(1, t0);
  for (let k = 0; k < 12; k++) { const at = t0 + (k < 8 ? k * b / 4 : 2 * b + (k - 8) * b / 8); G.setValueAtTime(k % 2 ? .06 : 1, at); }
  G.setValueAtTime(1, t0 + 2.5 * b);
  snare(.12); setTimeout(() => snare(.16), b * 1000);
}
function brake() {   // the vinyl stops dead, a beat of silence, then everything slams back in
  const c = S.chain, ctx = ac(); if (!c || !ctx) return; const t = ctx.currentTime, b = beatSec(), G = c.gate.gain;
  G.cancelScheduledValues(t); G.setValueAtTime(1, t); G.linearRampToValueAtTime(.0001, t + b * 1.5); G.setValueAtTime(.0001, t + b * 2); G.setValueAtTime(1, t + b * 2.02);
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(28, t + b * 1.5);
  g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0001, t + b * 1.5); o.connect(g); g.connect(out()); o.start(t); o.stop(t + b * 1.6);
  setTimeout(() => { if (S.on) { boom(.6); X.SB.fx('flames'); X.busCheer(2.5); } }, b * 2000);
}
function snare(vol) {
  const ctx = ac(); if (!ctx) return; const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = X.audio.noise; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .11);
  s.connect(f); f.connect(g); g.connect(out()); s.start(t, Math.random(), .14);
}
function boom(k) {
  const ctx = ac(); if (!ctx) return; const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(32, t + .9);
  g.gain.setValueAtTime(.45 + .4 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.4); o.connect(g); g.connect(out()); o.start(t); o.stop(t + 1.5);
  const s = ctx.createBufferSource(); s.buffer = X.audio.noise; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4500;
  const cg = ctx.createGain(); cg.gain.setValueAtTime(.08 + .22 * k, t); cg.gain.exponentialRampToValueAtTime(.001, t + 1.8);
  s.connect(f); f.connect(cg); cg.connect(out()); s.start(t, Math.random(), 1.9);
  X.sfx.woo && X.sfx.woo();
}
function hornSound(v) {   // the classic three-blast air horn
  const ctx = ac(); if (!ctx) return; const t0 = ctx.currentTime;
  [[0, .16], [.22, .16], [.44, .55]].forEach(([at, len]) => {
    for (const [hz, vol] of [[466, .07], [698, .05], [470, .05]]) {
      const t = t0 + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * .94, t); o.frequency.exponentialRampToValueAtTime(hz, t + .05);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + .02); g.gain.setValueAtTime(vol * v, t + len - .03); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g); g.connect(out()); o.start(t); o.stop(t + len + .02);
    }
  });
}
function zap() {   // laser zaps: three quick falling sines
  const ctx = ac(); if (!ctx) return; const t0 = ctx.currentTime;
  for (let i = 0; i < 3; i++) { const t = t0 + i * .09, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(2400 - i * 300, t); o.frequency.exponentialRampToValueAtTime(180, t + .16);
    g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.0001, t + .17); o.connect(g); g.connect(out()); o.start(t); o.stop(t + .18); }
}
function hiss() {   // the CO2 cannons
  const ctx = ac(); if (!ctx) return; const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = X.audio.noise; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + 1.2);
  s.connect(f); f.connect(g); g.connect(out()); s.start(t, Math.random(), 1.3);
}
// the music's low-pass while the set is on: closes during a build (either DJ's)
export function cutoff() {
  if (!S.building) return 14350;
  const k = clamp(S.build / BUILD_FULL, 0, 1); return 300 + 14000 * Math.pow(1 - k, 2.2);
}

// ================= the DJ panel: two CDJs and a mixer =================
const CSS = `
#b2b{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:7;width:min(940px,calc(100vw - 340px));min-width:min(720px,calc(100vw - 24px));box-sizing:border-box;
  background:linear-gradient(180deg,rgba(22,10,40,.94),rgba(10,6,20,.96));border:1px solid rgba(255,79,168,.45);border-radius:14px;padding:10px 12px 8px;color:var(--dust);font-family:var(--body);
  box-shadow:0 0 30px rgba(255,79,168,.25),inset 0 1px 0 rgba(255,255,255,.06);pointer-events:auto;user-select:none}
#b2b[hidden]{display:none}
body.b2b #botc{visibility:hidden}
body.photo #b2b{visibility:hidden}
#b2b .bt{display:flex;align-items:center;gap:12px;margin-bottom:8px}
#b2b .bt b{font-family:var(--display);font-weight:400;font-size:22px;letter-spacing:.02em;background:linear-gradient(90deg,#ff4fa8,#ffd23f,#46f1ff);-webkit-background-clip:text;background-clip:text;color:transparent;white-space:nowrap}
#b2b .bt .sub{font-size:13px;color:var(--dust-dim);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#b2b .bt .bars{font-family:var(--mono);font-size:12px;letter-spacing:.1em;color:#ffd23f;white-space:nowrap}
#b2b .bt .rd{display:flex;gap:4px}
#b2b .bt .rd i{width:12px;height:12px;border-radius:50%;border:1px solid rgba(234,220,192,.35)}
#b2b .bt .rd i.ok{background:#b4ff39;border-color:#b4ff39;box-shadow:0 0 8px #b4ff39}
#b2b .bt .rd i.no{background:#ff4fa8;border-color:#ff4fa8}
#b2b .bt .rd i.now{border-color:#ffd23f;animation:bbp 1s ease-in-out infinite}
@keyframes bbp{50%{border-color:rgba(255,210,63,.3)}}
#b2b .bm{display:grid;grid-template-columns:1fr 230px 1fr;gap:10px}
#b2b .deck{background:rgba(255,255,255,.035);border:1px solid rgba(234,220,192,.14);border-radius:10px;padding:8px;display:grid;grid-template-columns:86px 1fr;gap:8px;align-items:center;transition:border-color .2s,box-shadow .2s}
#b2b .deck.live{border-color:var(--dc);box-shadow:0 0 16px color-mix(in srgb,var(--dc) 40%,transparent)}
#b2b .deck .dh{grid-column:1/3;display:flex;justify-content:space-between;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--dust-dim)}
#b2b .deck .dh .who{color:var(--dc)}
#b2b .jog{width:86px;height:86px;border-radius:50%;position:relative;background:radial-gradient(circle,#222 0 22%,transparent 23%),conic-gradient(from 0deg,#2b2b33,#55556a 10%,#2b2b33 20%,#55556a 30%,#2b2b33 40%,#55556a 50%,#2b2b33 60%,#55556a 70%,#2b2b33 80%,#55556a 90%,#2b2b33);border:3px solid #111;box-shadow:0 0 0 2px var(--dc),0 0 14px color-mix(in srgb,var(--dc) 50%,transparent)}
#b2b .jog::after{content:"";position:absolute;left:50%;top:5px;width:3px;height:16px;margin-left:-1.5px;background:var(--dc);border-radius:2px}
#b2b .dinfo{min-width:0}
#b2b .dinfo .tn{font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#b2b .dinfo .tg{font-size:12px;color:var(--dust-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#b2b .dinfo canvas{display:block;width:100%;height:34px;margin:5px 0 3px;border-radius:4px;background:rgba(0,0,0,.35)}
#b2b .dinfo .bpm{font-family:var(--mono);font-size:12px;color:var(--dc);letter-spacing:.08em}
#b2b .tr{display:flex;gap:4px;margin-top:5px}
#b2b .tr button{flex:1;font:inherit;font-size:11px;color:var(--dust);background:rgba(234,220,192,.06);border:1px solid rgba(234,220,192,.2);border-radius:5px;padding:3px 2px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#b2b .tr button.on{border-color:#46f1ff;background:rgba(70,241,255,.18)}
#b2b .tr button.cue{border-style:dashed;border-color:#ffd23f}
#b2b .mx{background:rgba(255,255,255,.035);border:1px solid rgba(234,220,192,.14);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:7px}
#b2b .mx .row{display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:11px;letter-spacing:.1em;color:var(--dust-dim);text-transform:uppercase}
#b2b .vu{display:flex;gap:3px;height:58px;align-items:flex-end}
#b2b .vu i{width:7px;border-radius:2px;background:linear-gradient(0deg,#3dff8a,#ffd23f 70%,#ff4fa8);height:10%}
#b2b .hyp{flex:1;height:58px;position:relative;border-radius:6px;background:rgba(234,220,192,.08);overflow:hidden}
#b2b .hyp .f{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(0deg,#ff6b35,#ff4fa8 40%,#9b6bff 70%,#46f1ff)}
#b2b .hyp .mk{position:absolute;left:0;right:0;height:2px;background:#ffd23f;box-shadow:0 0 6px #ffd23f}
#b2b .hyp .mk span{position:absolute;right:4px;top:-15px;font-size:10px;color:#ffd23f;letter-spacing:.06em}
#b2b .hyp .hv{position:absolute;left:6px;top:4px;font-size:18px;font-weight:700;color:#fff;font-family:var(--mono);text-shadow:0 1px 3px #000}
#b2b .xf{position:relative;height:16px;border-radius:8px;background:rgba(234,220,192,.1)}
#b2b .xf i{position:absolute;top:-3px;width:26px;height:22px;margin-left:-13px;border-radius:5px;background:linear-gradient(180deg,#eee,#999);box-shadow:0 1px 3px #000;transition:left .5s}
#b2b .stat{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 12px;font-family:var(--mono);font-size:12px;color:var(--dust)}#b2b .stat span{white-space:nowrap}
#b2b .stat b{color:#fff}
#b2b .pads{display:grid;grid-template-columns:repeat(8,1fr) 1.6fr;gap:6px;margin-top:9px}
#b2b .pad{position:relative;font:inherit;color:#fff;border:1px solid color-mix(in srgb,var(--pc) 60%,transparent);border-radius:8px;padding:7px 4px 6px;cursor:pointer;
  background:color-mix(in srgb,var(--pc) 12%,rgba(0,0,0,.4));text-align:center;line-height:1.1;font-size:12px;transition:background .12s,box-shadow .12s,transform .08s}
#b2b .pad kbd{display:block;margin:0 auto 3px;width:max-content}
#b2b .pad.hit{background:color-mix(in srgb,var(--pc) 70%,transparent);box-shadow:0 0 18px var(--pc);transform:scale(.96)}
#b2b .pad.his{box-shadow:0 0 0 2px #ff4fa8,0 0 18px #ff4fa8}
#b2b .pad.dim{opacity:.45}
#b2b .pad.drop{--pc:#ff4fa8;font-weight:700;font-size:13px}
#b2b .pad.drop .bb{position:absolute;left:0;bottom:0;height:4px;border-radius:0 0 8px 8px;background:linear-gradient(90deg,#ffd23f,#fff);width:0}
#b2b .wd{height:18px;margin-top:6px;text-align:center;font-family:var(--mono);font-size:13px;letter-spacing:.08em;color:#ffd23f}
#b2b .wd.hot{color:#b4ff39;text-shadow:0 0 8px #b4ff39}
#b2b .ks{text-align:center;font-size:12px;opacity:.78;line-height:1.6}
#b2b .ks kbd{white-space:nowrap}
#b2b .ks .sep{display:inline-block;width:1px;height:11px;background:rgba(234,220,192,.3);margin:0 9px;vertical-align:-1px}
#b2b .lv{display:none}
body.touch #b2b{width:calc(100vw - 16px);min-width:0;padding:8px}
body.touch #b2b .ks{display:none}
body.touch #b2b .lv{display:block;font:inherit;font-size:13px;color:var(--dust);background:rgba(234,220,192,.1);border:1px solid rgba(234,220,192,.3);border-radius:8px;padding:6px 10px}
`;
function buildPanel() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'b2b'; el.hidden = true;
  const deck = (id, who, col) => `<div class="deck" id="${id}" style="--dc:${col}"><div class="dh"><span class="who">${who}</span><span class="st"></span></div>
    <div class="jog"></div><div class="dinfo"><div class="tn"></div><div class="tg"></div><canvas width="260" height="34"></canvas><div class="bpm"></div>${id === 'bbB' ? `<div class="tr">${MINE.map((s, i) => `<button data-t="${i}">${i + 1} ${X.STATIONS[s].name}</button>`).join('')}</div>` : ''}</div></div>`;
  el.innerHTML = `<div class="bt"><b id="bbTitle">B2B</b><span class="sub" id="bbSub"></span><span class="bars" id="bbBars"></span><span class="rd" id="bbRd">${'<i></i>'.repeat(ROUNDS)}</span><button class="lv" id="bbLeave">Leave</button></div>
    <div class="bm">${deck('bbA', 'Deck 1 · DJ Stadenco', '#ff4fa8')}
      <div class="mx"><div class="row"><span class="vu" id="bbVu">${'<i></i>'.repeat(8)}</span><span class="hyp" id="bbHyp"><span class="f"></span><span class="mk"><span></span></span><span class="hv"></span></span></div>
        <div class="xf" id="bbXf"><i></i></div>
        <div class="stat"><span><b id="bbFans">0</b> dancing</span><span><b id="bbTips">$0</b> tips</span><span>kept <b id="bbKept">0</b>/${ROUNDS}</span></div></div>
      ${deck('bbB', 'Deck 2 · Phoenix', '#46f1ff')}</div>
    <div class="pads" id="bbPads">${PADS.map(p => `<button class="pad" data-p="${p.id}" style="--pc:${p.col}"><kbd>${p.key}</kbd>${p.name}</button>`).join('')}<button class="pad drop" data-p="drop"><kbd>Space</kbd>Hold: build · let go: drop<span class="bb"></span></button></div>
    <div class="wd" id="bbWord"></div>
    <div class="ks"><kbd>1</kbd>–<kbd>4</kbd>Your tracks<i class="sep"></i><kbd>A</kbd>–<kbd>K</kbd>FX pads, on the beat for more<i class="sep"></i><kbd>Space</kbd>Hold to build, let go to drop<i class="sep"></i><kbd>V</kbd>View<i class="sep"></i><kbd>E</kbd>Leave the decks</div>`;
  document.body.appendChild(el);
  const stopEv = e => { e.preventDefault(); e.stopPropagation(); };
  el.querySelectorAll('#bbB .tr button').forEach(b => b.addEventListener('pointerdown', e => { stopEv(e); if (S.on) track(+b.dataset.t); }));
  el.querySelectorAll('#bbPads .pad').forEach(b => {
    const id = b.dataset.p;
    b.addEventListener('pointerdown', e => { stopEv(e); if (!S.on) return; if (id === 'drop') S.touchHold = true; else if (id === 'sweep') S.touchSweep = true; else press(id); });
    if (id === 'drop' || id === 'sweep') for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (id === 'drop') S.touchHold = false; else S.touchSweep = false; });
  });
  el.querySelector('#bbLeave').addEventListener('pointerdown', e => { stopEv(e); if (S.on) stop(); });
  el.addEventListener('pointerdown', e => e.stopPropagation());   // clicks on the panel never turn the camera or fire a gun
}
let bannerT = 0;
function banner(title, sub) { $('#bbTitle').textContent = title; $('#bbSub').textContent = sub; bannerT = 0; }
function word(t, hot) { S.word = t; S.wordT = 2.2; S.wordHot = !!hot; }
const flashT = {};
function flash(id, who, holdOn) {
  const b = document.querySelector(`#bbPads .pad[data-p="${id}"]`); if (!b) return;
  const cls = who === 'his' ? 'his' : 'hit'; b.classList.add(cls); clearTimeout(flashT[id + cls]);
  if (holdOn !== true) flashT[id + cls] = setTimeout(() => b.classList.remove(cls), who === 'his' ? 420 : 160);
}
// a made-up waveform per track, scrolling past a playhead
const waves = {};
function waveOf(st) { if (waves[st]) return waves[st]; const a = []; let v = .5; for (let i = 0; i < 400; i++) { v = clamp(v + (Math.sin(i * .37 + st * 3) + Math.sin(i * .11 + st)) * .08 + (Math.random() - .5) * .12, .15, 1); a.push(i % 16 === 0 ? 1 : v); } return (waves[st] = a); }
function drawWave(cv, st, live, t) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, a = waveOf(st), bpm = X.STATIONS[st].bpm, off = live ? t * bpm / 60 * 4 : 0;
  g.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x += 2) { const i = Math.floor(off + x / 2) % a.length, v = a[i] * (h * .45); g.fillStyle = x < w / 2 ? 'rgba(234,220,192,.35)' : (live ? '#46f1ff' : 'rgba(70,241,255,.5)'); g.fillRect(x, h / 2 - v, 1.5, v * 2); }
  g.fillStyle = '#ffd23f'; g.fillRect(w / 2 - 1, 0, 2, h);
}
function render(force) {
  if (!S.on) return;
  const A = X.audio, t = performance.now() * .001;
  // the decks
  for (const [id, st, mine] of [['bbA', S.deckA, false], ['bbB', S.deckB, true]]) {
    const d = $('#' + id), live = A.station === st && A.cue == null;
    d.classList.toggle('live', live);
    if (force) { d.querySelector('.tn').textContent = X.STATIONS[st].name; d.querySelector('.tg').textContent = X.STATIONS[st].genre; d.querySelector('.bpm').textContent = `${X.STATIONS[st].bpm} BPM`; }
    d.querySelector('.st').textContent = live ? 'on air' : A.cue === st ? 'cued' : mine && S.mode === 'his' ? 'next up' : '';
    d.querySelector('.jog').style.transform = `rotate(${live ? (t * 200) % 360 : 0}deg)`;
    drawWave(d.querySelector('canvas'), st, live, t);
  }
  qa('#bbB .tr button').forEach((b, i) => { b.classList.toggle('on', A.station === MINE[i] && A.cue == null); b.classList.toggle('cue', A.cue === MINE[i] || (S.mode === 'his' && S.deckB === MINE[i])); });
  // the mixer
  const kick = A.ctx && A.beatT ? Math.pow(Math.max(0, Math.cos((((A.ctx.currentTime - A.beatT) / beatSec()) % 1) * TAU)), 6) : .5 + .5 * Math.sin(t * 8);
  qa('#bbVu i').forEach((v, i) => { v.style.height = `${clamp((20 + kick * 70 + Math.sin(t * 9 + i) * 10) * (.5 + S.hype / 200), 5, 100)}%`; });
  $('#bbHyp .f').style.height = S.hype.toFixed(1) + '%';
  $('#bbHyp .hv').textContent = Math.round(S.hype);
  const mk = $('#bbHyp .mk'); mk.style.display = S.mode === 'free' ? 'none' : ''; mk.style.bottom = S.mark + '%'; mk.querySelector('span').textContent = `STADENCO ${S.mark}`;
  $('#bbXf i').style.left = `${50 + S.xf * 38}%`;
  $('#bbFans').textContent = S.fans; $('#bbTips').textContent = '$' + S.tips; $('#bbKept').textContent = S.kept;
  // rounds and bars left
  qa('#bbRd i').forEach((d, i) => { d.className = i < S.res.length ? (S.res[i] ? 'ok' : 'no') : i === S.round - 1 && S.mode !== 'free' ? 'now' : ''; });
  const left = S.len > 0 && S.mode !== 'free' ? Math.max(0, Math.ceil((S.len - S.t) / barSec(A.station >= 0 ? A.station : 0))) : 0;
  $('#bbBars').textContent = S.waitCue ? 'mixing on the bar…' : S.mode === 'free' ? '' : `${left} bar${left === 1 ? '' : 's'} left`;
  // pads: dimmed on his turn (the horn stays live), the drop bar fills while building
  qa('#bbPads .pad').forEach(b => b.classList.toggle('dim', S.mode === 'his' && b.dataset.p !== 'horn'));
  $('#bbPads .drop .bb').style.width = (S.building && S.mode !== 'his' ? clamp(S.build / BUILD_FULL, 0, 1) * 100 : 0).toFixed(0) + '%';
  const w = $('#bbWord'); w.textContent = S.wordT > 0 ? S.word : S.building && S.mode !== 'his' ? (S.build / BUILD_FULL < 1 ? 'building… let go to drop' : 'FULL! let go!') : ''; w.classList.toggle('hot', S.wordT > 0 && S.wordHot);
  void bannerT;
}

export function initB2B(ctx) { X = ctx; buildPanel(); }
// test hook (offscreen scripted runs)
export const _test = { get X() { return X; }, S, PADS, press, track, beginMine, endMine, finish, MARKS };
