// Phoenix in the Dusty City — the opening: a short film shot with the real city, then the title.
//
// game.js calls prewarm() behind the loading screen (it draws every shot once, so nothing stutters later), then play().
// While S.on is true, frame() calls update() instead of the menu camera. Any key or click skips it.
// The film borrows the clock, Phoenix and the camera. end() puts back everything it touched, so saves never notice.
// Cuts and music share one time line, in seconds (120 bpm: one bar = 2 s). Move a cut and the music in score() has to move too.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = k => k * k * (3 - 2 * k);
const $ = s => document.querySelector(s);
const FIRE = [0xfff0a0, 0xffc040, 0xff8a1e, 0xff4a1c];
const SPARKS = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xffffff, 0xff6b35];
const TITLE_AT = 26, END_AT = 33.5, FADE = .7;

export const S = { on: false, t: 0 };
let X = null, keep = null, t0 = 0, shot = -1, done = null, skipAt = 0, nodes = [], bus = null, fire = [], nextBurst = 0, sinceTitle = false;

// ================= the shots =================
// from..to in seconds, hour = time of day, cam(k, s) with k 0..1 over the shot and s = seconds into it.
// focus = where the game thinks Phoenix is: people, art cars and lights only come alive around that spot.
const v = (x, y, z) => ({ x, y, z });
const mix = (a, b, k) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const SHOTS = [
  { from: 0, to: 6, hour: 17.55, text: 'Once a year, the desert wakes up.', focus: v(1500, 0, -520),
    cam: k => ({ p: mix(v(2080, 2.2, -800), v(1800, 17, -690), k * k * .6 + k * .4), l: mix(v(0, 60, 250), v(0, 10, 160), k), fov: 42 }) },
  { from: 6, to: 12, hour: 17.95, text: '28,000 tents. One week.', focus: v(700, 0, -80),
    cam: k => ({ p: mix(v(1330, 30, -330), v(690, 20, -120), k), l: mix(v(300, 0, 10), v(0, 16, 20), k), fov: 58, roll: Math.sin(k * 3) * .05 }) },
  { from: 12, to: 16, hour: 22, text: 'Everything glows. Everybody dances.', stage: true,
    cam: (k, s, c) => ({ p: c.at(lerp(-15, 11, k), lerp(2.2, 5.5, k), lerp(25, 21, k)), l: c.at(lerp(-2, 1, k), 4.6, 0), fov: 60 }) },
  { from: 16, to: 20, hour: 23, text: 'And everyone is waiting for the Man to burn.', focus: v(0, 0, 40),
    cam: k => { const a = lerp(.5, -.15, k); return { p: v(Math.sin(a) * 62, lerp(2, 15, ease(k)), Math.cos(a) * 62), l: v(0, lerp(15, 27, k), 0), fov: 58 }; } },
  { from: 20, to: TITLE_AT, hour: 23, text: 'This year, something is falling from the sky.', fly: 'dive' },
  { from: TITLE_AT, to: END_AT, hour: 23, fly: 'circle',
    cam: k => { const a = -.42 + k * .22; return { p: v(Math.sin(a) * 135, lerp(17, 30, k), Math.cos(a) * 135), l: v(0, 38, 0), fov: 56 }; } },
];

// Phoenix in the last two shots: a dive over the rooftops, then laps around the Man
function flight(kind, s) {
  if (kind === 'dive') {
    const a = v(330, 175, 400), b = v(34, 30, 52), k = clamp(s / 6, 0, 1), q = lerp(k, k * k, .45);
    return v(lerp(a.x, b.x, q) + Math.sin(k * Math.PI) * 26, lerp(a.y, b.y, Math.sin(q * Math.PI / 2)), lerp(a.z, b.z, q));
  }
  const a = .7 + s * 1.5; return v(Math.sin(a) * 30, 24 + s * 4.2 + Math.sin(s * 2) * 2, Math.cos(a) * 30);
}

function pose(i, s, dt) {
  const Q = SHOTS[i], P = X.P, g = X.player.g, cam = X.camera, k = clamp(s / (Q.to - Q.from), 0, 1);
  let c;
  if (Q.fly) {
    const p = flight(Q.fly, s), n = flight(Q.fly, s + .05), dx = n.x - p.x, dy = n.y - p.y, dz = n.z - p.z, h = Math.atan2(dx, dz);
    P.pos.set(p.x, p.y, p.z); P.heading = h; P.flying = true; P.fv.set(dx / .05, dy / .05, dz / .05);
    g.visible = true; g.rotation.order = 'YXZ'; g.rotation.set(1.2 + Math.atan2(-dy, Math.hypot(dx, dz)) * .7, h, Q.fly === 'circle' ? -.5 : Math.sin(s * 1.7) * .25);
    X.flyPose(dt, s);
    // a comet tail of sparks: from far away it is the only thing you see of Phoenix
    for (let j = 0, m = dt > 0 && Q.fly === 'circle' ? 9 : 0; j < m; j++) { const b = Math.random() * dt * 1.2; X.emitSpark(p.x - dx / .05 * b, p.y + .8 - dy / .05 * b, p.z - dz / .05 * b, fire[j % fire.length], -1, .5 + Math.random() * 1.3); }
    if (dt > 0 && Q.fly === 'dive') for (const w of [-1, 0, 1]) X.emitTrail(p.x - Math.sin(h) * .7 + Math.cos(h) * w * .7, p.y + 1, p.z - Math.cos(h) * .7 - Math.sin(h) * w * .7, 1.3);
    if (Q.fly === 'dive') { // start beside him, end up right behind his shoulder with the Man dead ahead
      const far = .8 + 9 * k * k, a = h + lerp(1.75, Math.PI + .22, ease(clamp(k * 1.25, 0, 1))), d = lerp(4.6, 8.2, k);
      c = { p: v(p.x + Math.sin(a) * d, p.y + lerp(.6, 2.7, k), p.z + Math.cos(a) * d), l: v(p.x + Math.sin(h) * far, p.y + .9 - far * .12, p.z + Math.cos(h) * far), fov: lerp(48, 66, k) };
    } else c = Q.cam(k, s);
  } else {
    const st = Q.stage ? X.stage : null, f = st ? st.at(0, 0, 10) : Q.focus;
    P.flying = false; P.pos.set(f.x, 0, f.z); g.visible = false; c = Q.cam(k, s, st);
  }
  cam.position.set(c.p.x, c.p.y, c.p.z); cam.lookAt(c.l.x, c.l.y, c.l.z); if (c.roll) cam.rotateZ(c.roll);
  if (Math.abs(cam.fov - c.fov) > .01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
}

// ================= borrow the world, and give it back =================
function borrow() {
  const { state, P, player, camera } = X, g = player.g;
  keep = { time: state.time, pos: P.pos.clone(), heading: P.heading, flying: P.flying, fv: P.fv.clone(), vis: g.visible, rot: g.rotation.clone(), fov: camera.fov };
  X.fillFloor(true);
}
function giveBack() {
  if (!keep) return; const { state, P, player, camera } = X, g = player.g, K = keep; keep = null;
  state.time = K.time; P.pos.copy(K.pos); P.heading = K.heading; P.flying = K.flying; P.fv.copy(K.fv); g.visible = K.vis; g.rotation.copy(K.rot);
  camera.fov = K.fov; camera.updateProjectionMatrix(); X.restPose(); X.fillFloor(false);
}

// draw each shot once while the loading screen is still up. step(i, n) lets the loading screen breathe in between
export async function prewarm(ctx, step) {
  X = ctx; borrow();
  try {
    for (let i = 0; i < SHOTS.length; i++) {
      await step(i, SHOTS.length); const Q = SHOTS[i]; X.state.time = Q.hour;
      for (const k of [.05, .85]) { pose(i, k * (Q.to - Q.from), 0); X.world(1 / 60, !!Q.stage); if (X.warm) { const w = X.warm; X.warm = null; await w(); } X.draw(1 / 60); }   // warm: shaders and shadows ahead of the first picture
    }
  } finally { giveBack(); }
}

// ================= play =================
export function play(ctx, onEnd) {
  X = ctx; borrow(); fire = FIRE.map(c => X.color(c)); done = onEnd; S.on = true; S.t = 0; shot = -1; skipAt = 0; nextBurst = 0; sinceTitle = false; t0 = performance.now();
  const el = $('#intro'); el.hidden = false; el.className = 'on'; $('#introFade').style.opacity = 1; $('#introCap').textContent = '';
  addEventListener('keydown', onKey, true); addEventListener('pointerdown', skip, true);
  try { score(); } catch (e) { removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', skip, true); throw e; }   // else every key stays swallowed after the game's catch shows the menu
}
function onKey(e) {
  if (e.repeat || /^(Shift|Control|Alt|Meta|F\d+|Audio|Media|CapsLock|PrintScreen)/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); e.stopImmediatePropagation(); skip();
}
function skip() { if (!skipAt && S.t > .25) { skipAt = performance.now(); hush(.35); } }

export function update(dt) {
  const t = S.t = (performance.now() - t0) / 1000, fade = $('#introFade');
  if (skipAt) { const k = (performance.now() - skipAt) / 380; if (k >= 1) return end(); fade.style.opacity = Math.max(k, +fade.style.opacity); }
  if (t >= END_AT) return end();
  let i = SHOTS.findIndex(q => t < q.to); const Q = SHOTS[i], s = t - Q.from;
  if (i !== shot) {
    shot = i; X.state.time = Q.hour; const cap = $('#introCap'); cap.classList.remove('in'); cap.textContent = Q.text || ''; void cap.offsetWidth; if (Q.text) cap.classList.add('in');
    cap.style.setProperty('--d', (Q.to - Q.from - .25) + 's');
  }
  if (t >= TITLE_AT && !sinceTitle) { sinceTitle = true; $('#intro').classList.add('title'); for (let j = 0; j < 5; j++) boom(); }
  if (t >= TITLE_AT && t < END_AT - 1.5 && t > nextBurst) { nextBurst = t + .16 + Math.random() * .4; boom(); }
  pose(i, s, dt); X.world(dt, !!Q.stage);
  // black at the very start and end, and a blink of it on the quiet cuts
  if (!skipAt) fade.style.opacity = t < 1.6 ? 1 - ease(t / 1.6) : t > END_AT - FADE ? (t - END_AT + FADE) / FADE : t < TITLE_AT && (s < .18 && i > 0) ? .85 * (1 - s / .18) : 0;
}
function boom() { const a = Math.random() * TAU, r = 22 + Math.random() * 48; X.burst(Math.sin(a) * r, 52 + Math.random() * 45, Math.cos(a) * r - 20, SPARKS[Math.floor(Math.random() * SPARKS.length)]); }
function end() {
  S.on = false; removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', skip, true);
  const el = $('#intro'); el.className = ''; el.hidden = true; hush(.5); giveBack(); const f = done; done = null; if (f) f();
}

// ================= music =================
// Everything is scheduled in one go on its own volume knob, so a skip only has to turn that down and stop the notes.
function hush(sec) {
  if (!bus) return; const a = X.audio, t = a.ctx.currentTime, b = bus, L = nodes; bus = null; nodes = [];
  b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + sec);
  for (const n of L) try { n.stop(t + sec + .05); } catch (_) { }
  setTimeout(() => b.disconnect(), sec * 1000 + 200);
}
function score() {
  const a = X.audio, ctx = a.ctx; if (!ctx || ctx.state !== 'running') return;
  const T = ctx.currentTime + .05, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  bus = ctx.createGain(); bus.gain.value = .85 * X.settings.music; bus.connect(a.master);
  const wet = ctx.createDelay(1), fb = ctx.createGain(), wg = ctx.createGain(); wet.delayTime.value = .375; fb.gain.value = .42; wg.gain.value = .35; wet.connect(fb); fb.connect(wet); wet.connect(wg); wg.connect(bus);
  const out = (g, echo) => { g.connect(bus); if (echo) g.connect(wet); };
  // one note: attack, then fade away over d seconds, through a closing low-pass filter
  const note = (t, m, type, d, vol, o = {}) => {
    const n = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), at = o.att || .005; n.type = type; n.frequency.value = hz(m); n.detune.value = o.detune || 0;
    f.type = 'lowpass'; f.frequency.setValueAtTime(o.cut || 8000, T + t); f.frequency.exponentialRampToValueAtTime(o.to || o.cut || 8000, T + t + d);
    g.gain.setValueAtTime(.0001, T + t); g.gain.exponentialRampToValueAtTime(vol, T + t + at); g.gain.setValueAtTime(vol, T + t + Math.max(at, d * (o.hold || 0))); g.gain.exponentialRampToValueAtTime(.0001, T + t + d);
    n.connect(f); f.connect(g); out(g, o.echo); n.start(T + t); n.stop(T + t + d + .05); nodes.push(n);
  };
  const noise = (t, d, type, f0, f1, v0, v1) => {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = a.noise; n.loop = true; f.type = type; f.Q.value = .8;
    f.frequency.setValueAtTime(f0, T + t); f.frequency.exponentialRampToValueAtTime(f1, T + t + d); g.gain.setValueAtTime(v0, T + t); g.gain.exponentialRampToValueAtTime(v1, T + t + d);
    n.connect(f); f.connect(g); out(g); n.start(T + t, Math.random()); n.stop(T + t + d + .05); nodes.push(n);
  };
  const drum = (t, f0, f1, d, vol) => {
    const n = ctx.createOscillator(), g = ctx.createGain(); n.frequency.setValueAtTime(f0, T + t); n.frequency.exponentialRampToValueAtTime(f1, T + t + d * .4); g.gain.setValueAtTime(vol, T + t); g.gain.exponentialRampToValueAtTime(.001, T + t + d);
    n.connect(g); out(g); n.start(T + t); n.stop(T + t + d + .05); nodes.push(n);
  };
  const pad = (t, d, notes, vol, cut, to) => { for (const m of notes) for (const s of [-7, 7]) note(t, m, 'sawtooth', d, vol, { att: Math.min(1.5, d * .3), hold: .6, cut, to, detune: s }); };
  const Am = [45, 57, 60, 64], F = [41, 57, 60, 65], C = [48, 55, 60, 64], G = [43, 55, 59, 62];
  // 0-12 the desert: a low drone, slow chords, a lonely bell, then a heartbeat
  note(0, 33, 'sawtooth', 12.5, .1, { att: 3, hold: .8, cut: 130, to: 420 }); note(0, 45, 'sine', 12.5, .07, { att: 3, hold: .8 });
  pad(1, 5.4, Am, .018, 350, 900); pad(6, 3.2, F, .024, 500, 1400); pad(9, 3.2, G, .028, 700, 2400);
  [[2, 76], [2.75, 72], [3.5, 69], [5, 71], [6, 72], [7.5, 69], [8.25, 72], [9, 74], [10.5, 71], [11.25, 74]].forEach(([t, m]) => note(t, m, 'triangle', 1.8, .055, { echo: true }));
  for (let t = 6; t < 12; t += 1) { drum(t, 90, 40, .4, .4); drum(t + .25, 80, 38, .3, .2); }
  noise(10, 2, 'bandpass', 300, 5000, .004, .16); drum(12, 140, 30, 1.2, .8); noise(12, 1, 'highpass', 5000, 9000, .16, .001);
  // 12-20 the party
  const bars = [Am, F, C, G];
  for (let q = 0; q < 32; q++) {
    const t = 12 + q * .25, ch = bars[Math.floor(q / 8)]; if (q % 2 === 0) drum(t, 150, 42, .3, .6); else noise(t, .07, 'highpass', 7000, 8000, .12, .001); if (q % 4 === 2) noise(t, .14, 'bandpass', 1700, 1500, .2, .001);
    if (q % 2) note(t, ch[0] - 12, 'sawtooth', .2, .17, { cut: 900, to: 250 }); note(t + .125, ch[0] - 12, 'sawtooth', .12, .12, { cut: 700, to: 200 });
    note(t, ch[1 + q % 3] + 12, 'square', .16, .035, { cut: 3200, to: 900, echo: true }); if (q % 8 === 0) pad(t, 2, ch.slice(1), .016, 2200, 1400);
  }
  // 20-26 the dive: everything drops away, then climbs
  drum(20, 120, 28, 1.6, .7); pad(20, 3, F, .022, 500, 1600); pad(23, 2.75, G, .028, 900, 5000); noise(20, 5.7, 'bandpass', 250, 6500, .012, .28);
  for (let t = 22; t < 25.6; t += t < 24 ? .5 : t < 25 ? .25 : .125) drum(t, 190, 90, .16, .12 + (t - 22) * .09);
  // 26 the title: one huge hit, then the melody rings out
  drum(26, 160, 24, 2.6, 1); noise(26, 2.4, 'lowpass', 6000, 200, .4, .001); noise(26, 3, 'highpass', 4000, 9000, .14, .001);
  pad(26, 4, [33, ...Am, 69], .03, 5000, 1200); pad(30, 3.4, [29, ...F, 69], .024, 3000, 500);
  [[26, 81], [26.75, 76], [27.5, 84], [28.25, 83], [29, 79], [30, 81], [31.5, 77]].forEach(([t, m], i) => { note(t, m, 'triangle', 2.2, .1, { echo: true }); note(t, m - 12, 'sawtooth', 1.2, .03, { cut: 2600, to: 700, echo: true }); });
  for (let t = 28; t < 31; t += 1) drum(t, 110, 36, .6, .45);
}
