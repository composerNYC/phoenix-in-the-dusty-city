// Phoenix in the Dusty City — DJ at the sound camps (REVIEW item 35).
// Walk up to the front of a camp's stage (Subsonic Dust, Disco Oasis, the Sunrise Bus) and press E: Phoenix takes the decks.
// The camp plays whatever Phoenix plays, day or night, and the crowd nearby walks over to dance. Hype decides how far the
// music pulls people in (about 70 m when you start, 245 m at full hype). Hold Space to build (the filter closes, a riser and a
// snare roll come up), let go to drop: the floor goes up, hype climbs, and a full floor tips Dusty Dollars.
// game.js owns the world, the crowd and the music engine. It calls initDJ(ctx) once, update(dt) every frame, hold(dt) instead
// of the on-foot physics while a set is on, key(code) from handleKey, interact()/prompt() for the E key, cutoff() for the music
// filter and exitXZ() for the save. The crowd hooks it calls back are djPull, djFans, djCheer and djRelease in game.js.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

let X = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UP = new THREE.Vector3(0, 1, 0);
const $ = s => document.querySelector(s);
const TRACKS = ['House', 'Techno', 'Downtempo', 'Disco'];   // STATIONS 0–3, keys 1–4
const BUILD_FULL = 3;                                         // seconds of build for the biggest drop

const S = {
  camp: null, hype: 0, build: 0, building: false, touchHold: false, riser: null, rollNext: 0,
  setT: 0, sameT: 0, lastMix: -99, lastDrop: -99, lastTip: -99, hornCd: 0, hornNag: 0, staleTold: false, earlyNag: 0,
  pullT: 0, fans: 0, best: 0, tips: 0, drops: 0, uiT: 0, lastWord: '', wordT: 0,
};

const local = (c, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, c.rot).add(c.pos);
const booth = c => c.club ? local(c, 0, 1, -9.2) : c.bus ? local(c, 0, 3.9, -2) : local(c, 0, 1, -2.4);   // where the resident DJ stands
const front = c => c.club ? local(c, 0, 0, -5) : c.bus ? local(c, 0, 0, 5.5) : local(c, 0, 0, 3.2);     // where you stand to take over (and step off to)
const place = c => c.bus ? 'on the Sunrise Bus' : 'at ' + c.name;

export const active = () => !!S.camp;
export const camp = () => S.camp;
export function exitXZ() { const e = front(S.camp); return { x: e.x, z: e.z }; }
export function stats() { return { camp: S.camp && S.camp.name, hype: S.hype, fans: S.fans, best: S.best, tips: S.tips, drops: S.drops, build: S.build, building: S.building, station: X.audio.station, cue: X.audio.cue }; }

function nearCamp() {
  const P = X.P;
  if (S.camp || P.vehicle || P.flying || P.sky || P.ride || P.hidden || P.dead > 0 || P.struggle) return null;
  for (const c of X.soundCamps) { const f = front(c); if (Math.hypot(f.x - P.pos.x, f.z - P.pos.z) < 4.5 && Math.abs(P.pos.y - f.y) < 2) return c; }
  return null;
}
export function prompt() { const c = nearCamp(); return c ? `<kbd>E</kbd>Take the decks ${place(c)}` : ''; }
export function interact() {
  const c = nearCamp(); if (!c) return false;
  if (X.wantedStars() > 0 || X.jailed()) { X.toast('The Rangers are on your tail. Lose them before you take the decks.'); return true; }
  start(c); return true;
}

// ================= a set =================
function start(c) {
  const P = X.P;
  if (X.armed()) X.holster();
  P.sitting = P.dancing = false; P.vel.set(0, 0, 0); P.vy = 0;
  Object.assign(S, { camp: c, hype: 20, build: 0, building: false, touchHold: false, setT: 0, sameT: 0, lastMix: -99, lastDrop: -99, lastTip: -99,
    hornCd: 0, hornNag: 0, staleTold: false, earlyNag: 0, pullT: 0, fans: 0, best: 0, tips: 0, drops: 0, uiT: 0, lastWord: '', wordT: 0 });
  X.audio.cue = null; X.audio.onCue = mixed; X.audio.station = c.station;
  const st = X.state.stats; st.djSets = (st.djSets || 0) + 1;
  if (st.djSets === 1) X.addKarma(15, 'first DJ set');
  scratch();
  X.toast(`Phoenix takes the decks ${place(c)}. ${X.night > .4 ? 'The floor is waiting.' : 'A daytime set! Pull them in.'}`);
  hold(0); X.camDJ(); X.oneShot(X.player, 'Interact', .6);
  $('#dj').hidden = false; render(true);
}
export function stop(msg) {
  const c = S.camp; if (!c) return;
  endRiser(); S.building = false; S.touchHold = false; S.camp = null;
  X.audio.cue = null; X.audio.onCue = null; X.djRelease();
  const P = X.P, e = front(c);
  P.pos.set(e.x, X.groundHeight(e.x, e.z), e.z); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true; P.heading = c.rot;
  X.player.g.rotation.set(0, c.rot, 0);
  const st = X.state.stats; st.djBest = Math.max(st.djBest || 0, S.best);
  $('#dj').hidden = true;
  X.toast(msg || `Set over ${place(c)}: ${S.best} dancing at the peak${S.tips ? `, $${S.tips} in tips` : ''}. The resident DJ takes it from here.`);
}
// Phoenix stays at the booth while the set is on (game.js calls this instead of the on-foot physics)
export function hold(dt) {
  const c = S.camp, P = X.P, pl = X.player;
  P.pos.copy(booth(c)); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true; P.heading = c.rot;
  pl.g.rotation.set(0, c.rot, 0);
  X.animPerson(pl, 'dance', dt * (.8 + S.hype / 160), 0);
}

export function update(dt) {
  const c = S.camp; if (!c) return;
  if (X.wantedStars() > 0 || X.jailed() || X.P.struggle || X.P.dead > 0) { stop('The set is cut short. The resident DJ grabs the decks back.'); return; }
  S.setT += dt; S.sameT += dt; S.hornCd -= dt; S.hornNag -= dt; S.earlyNag -= dt; S.wordT -= dt;
  if (X.audio.cue == null) c.station = X.audio.station;
  // build: hold Space (or the touch Drop button), let go to drop
  const held = !!(X.keys.Space || S.touchHold);
  if (held && !S.building) startBuild();
  else if (!held && S.building) drop();
  if (S.building) {
    S.build += dt;
    const k = clamp(S.build / BUILD_FULL, 0, 1), beat = 60 / X.STATIONS[X.audio.station].bpm;
    S.rollNext -= dt; if (S.rollNext <= 0) { S.rollNext += beat / (k < .34 ? 2 : k < .67 ? 4 : 8); snare(.05 + .13 * k); }
  }
  c.build = S.building ? clamp(S.build / BUILD_FULL, 0, 1) : 0;   // a night club's lights follow the build-up
  // the crowd: hype fades unless you keep it going, and fades faster when the same track has run on too long
  const stale = S.sameT > 90;
  if (stale && !S.staleTold) { S.staleTold = true; X.toast('The floor wants something new. Mix in another track (1–4).'); }
  S.hype = Math.max(10, S.hype - (.15 + S.hype * .006 + (stale ? 1 : 0)) * dt);   // never below 10: the people right by the stage always come
  S.pullT -= dt;
  if (S.pullT <= 0) {
    S.pullT = .5;
    X.djPull(c, 25 + S.hype * 2.2, .04 + S.hype * .0035, Math.round(40 + S.hype * 1.6));
    S.fans = X.djFans(c); if (S.fans > S.best) S.best = S.fans;
  }
  S.uiT -= dt; if (S.uiT <= 0) { S.uiT = .12; render(false); }
}

// 1–4: mix a track in on the next bar
function cue(st) {
  const A = X.audio;
  if (st === A.station && A.cue == null) { word(`${X.STATIONS[st].name} is already playing`); return; }
  X.oneShot(X.player, 'Interact', .6);
  if (!A.ctx) { A.station = st; mixed(st); return; }
  A.cue = st; render(true);
}
function mixed(st) {   // called by the music scheduler when the cued track comes in on the bar
  const c = S.camp; if (!c) return;
  c.station = st; S.sameT = 0; S.staleTold = false;
  S.hype = Math.min(100, S.hype + (S.setT - S.lastMix > 12 ? 8 : 2)); S.lastMix = S.setT;
  word(`${X.STATIONS[st].name} is in`); render(true);
}
export function key(code) {
  if (!S.camp) return false;
  if (code === 'KeyM') return false;                       // the map still opens
  if (code === 'KeyE') { stop(); return true; }
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (m) { cue(+m[1] - 1); return true; }
  if (code === 'KeyH') { horn(); return true; }
  return true;                                              // every other key is swallowed while you're on the decks
}
export function cutoff() {                                  // the music's low-pass while a set is on
  if (!S.building) return 14350;
  const k = clamp(S.build / BUILD_FULL, 0, 1); return 300 + 14000 * Math.pow(1 - k, 2.2);
}

function drop() {
  const c = S.camp, held = S.build, k = clamp(held / BUILD_FULL, 0, 1);
  S.building = false; endRiser(); S.build = 0;
  if (held < .6) { S.hype = Math.max(10, S.hype - 2); if (S.earlyNag <= 0) { S.earlyNag = 8; X.toast('Too soon! Hold Space longer to build it up, then let go.'); } return; }
  const since = S.setT - S.lastDrop; S.lastDrop = S.setT; S.drops++;
  let gain = 6 + 20 * k; if (since < 8) gain *= .35; if (S.sameT > 90) gain *= .5;
  S.hype = Math.min(100, S.hype + gain);
  boom(k); X.djCheer(c, 2 + 3 * k); X.oneShot(X.player, 'Jump_Full_Short', .7);
  if (c.drop) c.drop(k);                                      // indoors: confetti and a flash of light instead of fireworks
  else if (k > .6 && S.hype >= 45) for (const x of [-6.2, 6.2]) { const p = local(c, x, c.bus ? 9 : 10, 0); X.burst(p.x, p.y, p.z, c.colors[x < 0 ? 0 : 1]); }
  let tip = 0;
  if (S.fans >= 3 && k > .4) {                               // the crowd tips a drop, not a stutter: nothing within 4 s of the last tip, full again after 8 s
    const fresh = clamp((S.setT - S.lastTip - 4) / 4, 0, 1);
    tip = Math.round(Math.min(80, S.fans * (.3 + .5 * k)) * fresh);
    if (tip > 0) { S.lastTip = S.setT; S.tips += tip; X.earn(tip, 'DJ tips'); }
  }
  const big = k > .9 ? 'THE DROP!' : k > .6 ? 'Drop!' : 'Small drop';
  X.stuntText(big, `${S.fans} dancing${tip ? ` · $${tip} in tips` : ''}`);
  render(true);
}
function horn() {
  if (S.hornCd > 0) {
    S.hype = Math.max(10, S.hype - 4); hornSound(.45);
    if (S.hornNag <= 0) { S.hornNag = 8; X.toast('Easy on the air horn! The crowd covers their ears.'); }
    return;
  }
  S.hornCd = 5; S.hype = Math.min(100, S.hype + 3); hornSound(1); X.djCheer(S.camp, 1.5);
}
function word(t) { S.lastWord = t; S.wordT = 2.5; render(true); }

// ================= sound (into the music bus after its filter, so the Music volume setting applies) =================
const ac = () => X.audio.ctx;
function out() { return X.audio.musicVol; }
function scratch() {
  const ctx = ac(); if (!ctx) return; const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = X.audio.noise; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6;
  f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + .12); f.frequency.exponentialRampToValueAtTime(500, t + .3);
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .34);
  s.connect(f); f.connect(g); g.connect(out()); s.start(t, Math.random(), .4);
}
function startBuild() {
  S.building = true; S.build = 0; S.rollNext = 0;
  const ctx = ac(); if (!ctx) return; const t = ctx.currentTime, A = X.audio;
  const s = ctx.createBufferSource(); s.buffer = A.noise; s.loop = true;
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
  X.sfx.woo();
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

// ================= the DJ panel =================
const CSS = `
#dj{position:fixed;left:50%;bottom:calc(22px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:6;background:var(--panel);border:1px solid rgba(234,220,192,.18);border-radius:10px;padding:10px 14px 9px;min-width:520px;max-width:calc(100vw - 32px);box-sizing:border-box;pointer-events:auto;color:var(--dust);font-family:var(--body);text-shadow:0 1px 2px rgba(0,0,0,.6)}
#dj[hidden]{display:none}
#botc>#dj{position:static;transform:none;min-width:min(520px,100%);max-width:100%}
#dj .djh{display:flex;align-items:baseline;gap:10px;font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--dust-dim)}
#dj .djh b{font-family:var(--display);font-weight:400;font-size:18px;letter-spacing:.02em;text-transform:none;color:var(--dust)}
#dj .djh .djword{margin-left:auto;color:#ffd23f;letter-spacing:.08em}
#dj .djtr{display:flex;gap:6px;margin:8px 0}
#dj .djtr button{flex:1;font:inherit;font-size:12px;color:var(--dust);background:rgba(234,220,192,.06);border:1px solid rgba(234,220,192,.22);border-radius:7px;padding:6px 6px 5px;cursor:pointer;text-align:left;line-height:1.15}
#dj .djtr button kbd{margin-right:5px}
#dj .djtr button small{display:block;font-size:12px;color:var(--dust-dim);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#dj .djtr button.on{border-color:var(--cc,#46f1ff);background:color-mix(in srgb,var(--cc,#46f1ff) 22%,transparent);box-shadow:0 0 12px color-mix(in srgb,var(--cc,#46f1ff) 45%,transparent)}
#dj .djtr button.cue{border-style:dashed;border-color:#ffd23f;animation:djblink 1s ease-in-out infinite}
@keyframes djblink{50%{border-color:rgba(255,210,63,.25)}}
#dj .djm{display:flex;align-items:center;gap:12px;font-family:var(--mono);font-size:12px;letter-spacing:.06em}
#dj .djbar{flex:1;height:9px;border-radius:5px;background:rgba(234,220,192,.12);overflow:hidden;position:relative}
#dj .djbar i{position:absolute;inset:0 auto 0 0;width:0;border-radius:5px;background:linear-gradient(90deg,#ff6b35,#ff4fa8,#9b6bff,#46f1ff)}
#dj .djbar.build i{background:linear-gradient(90deg,#ffd23f,#fff)}
#dj .djm .lbl{color:var(--dust-dim);font-size:12px;letter-spacing:.14em;text-transform:uppercase;min-width:42px}
#dj .djm b{color:var(--dust);font-weight:600}
#dj .djrow2{margin-top:6px}
#dj .djrow2[hidden]{display:none}
#dj .djk{margin-top:8px;font-size:12.5px;line-height:1.7;opacity:.82;text-align:center}
#dj .djk kbd{white-space:nowrap}
#dj .djk .sep{display:inline-block;width:1px;height:11px;background:rgba(234,220,192,.3);margin:0 10px;vertical-align:-1px}
#dj .djt{display:none;gap:6px;margin-top:8px}
#dj .djt button{flex:1;font:inherit;font-size:14px;color:var(--dust);background:rgba(234,220,192,.1);border:1px solid rgba(234,220,192,.3);border-radius:8px;padding:10px 6px}
#dj .djt button.drop{background:rgba(255,79,168,.25);border-color:#ff4fa8}
body.touch #dj{min-width:0;width:calc(100vw - 24px)}
body.touch #botc>#dj{position:fixed;left:50%;transform:translateX(-50%)}
body.touch #dj .djk{display:none}
body.touch #dj .djt{display:flex}
body.photo #dj{visibility:hidden}
`;
function buildPanel() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'dj'; el.hidden = true;
  el.innerHTML = `<div class="djh"><b id="djcamp"></b><span>Phoenix on the decks</span><span class="djword" id="djword"></span></div>
    <div class="djtr" id="djtr">${TRACKS.map((n, i) => `<button data-t="${i}"><kbd>${i + 1}</kbd>${n}<small></small></button>`).join('')}</div>
    <div class="djm"><span class="lbl">Hype</span><span class="djbar" id="djhype"><i></i></span><span><b id="djfans">0</b> dancing</span><span><b id="djtips">$0</b> tips</span></div>
    <div class="djm djrow2" id="djbuildrow" hidden><span class="lbl">Build</span><span class="djbar build" id="djbuild"><i></i></span><span id="djbuildtxt" style="min-width:150px"></span></div>
    <div class="djk"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd>Mix in a track<i class="sep"></i><kbd>Space</kbd>Hold to build, let go to drop<i class="sep"></i><kbd>H</kbd>Air horn<i class="sep"></i><kbd>E</kbd>Leave the decks</div>
    <div class="djt"><button class="drop" id="djdrop">Hold: build · let go: drop</button><button id="djhorn">Air horn</button><button id="djleave">Leave</button></div>`;
  (document.getElementById('botc') || document.body).appendChild(el); // the bottom lane, above the controls bar, clear of minimap and speedo
  el.querySelectorAll('#djtr button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.camp) cue(+b.dataset.t); }));
  const dropB = el.querySelector('#djdrop');
  dropB.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); S.touchHold = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) dropB.addEventListener(ev, () => { S.touchHold = false; });
  el.querySelector('#djhorn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.camp) horn(); });
  el.querySelector('#djleave').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.camp) stop(); });
}
const hex = c => '#' + c.toString(16).padStart(6, '0');
function render(force) {
  const c = S.camp; if (!c) return;
  $('#djcamp').textContent = c.bus ? 'The Sunrise Bus' : c.name;
  $('#djword').textContent = S.wordT > 0 ? S.lastWord : X.audio.cue != null ? 'Mixing in on the next bar…' : '';
  const A = X.audio, btns = document.querySelectorAll('#djtr button');
  btns.forEach((b, i) => {
    b.classList.toggle('on', i === A.station); b.classList.toggle('cue', i === A.cue);
    b.style.setProperty('--cc', hex(c.colors[i % c.colors.length]));
    if (force) b.querySelector('small').textContent = X.STATIONS[i].genre;
  });
  $('#djhype i').style.width = S.hype.toFixed(1) + '%';
  $('#djfans').textContent = S.fans; $('#djtips').textContent = '$' + S.tips;
  const br = $('#djbuildrow'); br.hidden = !S.building;
  if (S.building) {
    const k = clamp(S.build / BUILD_FULL, 0, 1); $('#djbuild i').style.width = (k * 100).toFixed(0) + '%';
    $('#djbuildtxt').textContent = k < .2 ? 'keep holding…' : k < 1 ? 'building… let go to drop' : 'FULL! let go!';
  }
}

export function initDJ(ctx) { X = ctx; buildPanel(); }
// test hook (offscreen scripted runs): the context, the camps and the stage spots
export const _test = { get X() { return X; }, S, front, booth };
