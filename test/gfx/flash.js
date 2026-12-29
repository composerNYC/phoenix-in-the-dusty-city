// Flash safety (docs/graphics/PLAN.md, G38). Run: BATCH=nightA EVAL_FILE=flash.js ONLY=stadenco-bus test/gfx/run.sh
// Part of it: QUERY='?flash=Crude,club&modes=full' (names of events by their beginning, or 1 for all; modes full, reduced)
// runs=3: every case three times (no two runs are the same). keep=1: with every failure the pictures at the turning points of the worst window, as data URLs (to see WHAT flashed).
// Plays the brightest moments at night from three distances each, reads EVERY picture back and counts flashes. While a moment is recorded the
// game lives on a clock of this test: each picture is exactly 1/60 s after the one before, however long the Mac needs for it, so nothing is
// missed between two pictures and a slow or busy Mac gives the same answer.
// A flash is a rise and a fall (or a fall and a rise). Counted, inside any one second, in the light of the whole picture, of every quarter
// and of every window of 2 x 2 tiles (the picture has 12 x 8 tiles: a window is 1/24 of it, about the smallest area the web's safety rule for
// flashes, WCAG 2.3.1, looks at):
//   light  swings of a tenth of full brightness or more, the darker side below .8
//   (Nothing may pass in front of the lens: walkers within 14 m and art cars within 30 m of the camera are sent away, the test is about light.)
//   red    swings of 20/320 or more in how much redder than green and blue it is, with a saturated red on at least one side
// Allowed: 2, or 1 with "Reduce flashing". (The law of this game is 3 a second. The test asks for one less, because no two runs are the same.)
(async () => {
  const g = __game, S = g.state, sl = ms => new Promise(r => setTimeout(r, ms)), gl = g.renderer.getContext(), out = {}, LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = Math.pow(i / 255, 2.2);
  const ask = new URLSearchParams(location.search), ONLY = (ask.get('flash') || '1') === '1' ? null : ask.get('flash').split(','), MODES = (ask.get('modes') || 'full,reduced').split(','), KEEP = ask.get('keep') === '1', RUNS = +ask.get('runs') || 1, LIMIT = { full: 2, reduced: 1 }, SEC = 6, STEP = 1000 / 60;
  const W = 12, H = 8, n = W * H;

  // ---------------------------------------------------------------- the clock
  const real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), time: window.setTimeout.bind(window), clear: window.clearTimeout.bind(window) };
  let inTheOpen = false, shift = 0, held = null, queue = [], timers = [], ids = 5e8; const now = () => held === null ? real.now() + shift : held;   // held: the time now while a moment is recorded
  performance.now = now; window.requestAnimationFrame = f => { if (held === null) return real.raf(() => window.requestAnimationFrame.late ? window.requestAnimationFrame.late(f) : f(now())); queue.push(f); return ++ids; };
  window.requestAnimationFrame.late = f => { if (held === null) f(now()); else queue.push(f); };   // asked for before the clock was stopped
  window.setTimeout = (f, ms, ...a) => { if (held === null || typeof f !== 'function') return real.time(f, ms, ...a); timers.push({ at: held + (ms || 0), f, a, id: ++ids }); return ids; };
  window.clearTimeout = id => { const i = timers.findIndex(q => q.id === id); if (i >= 0) timers.splice(i, 1); else real.clear(id); };
  // the music keeps the same time (the lights follow its beat)
  { const P = (window.BaseAudioContext || function () { }).prototype, d = Object.getOwnPropertyDescriptor(P, 'currentTime'), T = new WeakMap(); if (d) Object.defineProperty(P, 'currentTime', { configurable: true, get() { if (!T.has(this)) T.set(this, d.get.call(this) - now() / 1000); return T.get(this) + now() / 1000; } }); }
  const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

  // one row per picture: light and red (all of it, and the part that is saturated) of 12 x 8 tiles
  const look = (w, h, px) => { const L = new Float32Array(n), R = new Float32Array(n), Q = new Float32Array(n), N = new Uint16Array(n);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const o = (y * w + x) * 4, k = (y * H / h | 0) * W + (x * W / w | 0), a = LIN[px[o]], b = LIN[px[o + 1]], c = LIN[px[o + 2]]; L[k] += .2126 * a + .7152 * b + .0722 * c; const e = a - b - c; if (e > 0) { R[k] += e; if (a >= .8 * (a + b + c)) Q[k] += e; } N[k]++; }
    for (let i = 0; i < n; i++) { L[i] /= N[i]; R[i] /= N[i]; Q[i] /= N[i]; } return { L, R, Q }; };
  const record = async (sec, kick) => { const rows = [], w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); held = now(); await sleepReal(60); let last = g.renderer.info.render.frame, idle = 0; const t0 = held;
    try { kick(); while (held - t0 < sec * 1000) {
      held += STEP; for (let i = 0; i < timers.length; i++) if (timers[i].at <= held) { const q = timers.splice(i--, 1)[0]; try { q.f(...q.a); } catch (e) { console.error(e); } }
      if (inTheOpen) apart(); const go = queue; queue = []; for (const f of go) f(held);
      const fr = g.renderer.info.render.frame; if (fr === last) { if (++idle > 200) throw new Error('the game draws no pictures'); await breathe(); continue; } last = fr; idle = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); rows.push([held / 1000, look(w, h, px), KEEP && px.slice()]); await breathe(); }
    } finally { shift = held - real.now(); held = null; const go = queue; queue = []; for (const f of go) window.requestAnimationFrame(f); for (const q of timers.splice(0)) real.time(q.f, Math.max(0, q.at - now()), ...q.a); } return rows; };
  const sleepReal = ms => new Promise(r => real.time(r, ms));

  // ---------------------------------------------------------------- the counting
  // turning points at least `low` apart; two of them in opposite directions make one flash. sat: only a turn with saturated red on one side of it counts
  const count = (t, v, low, sat) => { let dir = 0, ext = v[0], at = 0, lo = v[0], hi = v[0]; const turns = [], ok = (i, j) => sat ? Math.max(sat[i] / Math.max(v[i], 1e-6), sat[j] / Math.max(v[j], 1e-6)) >= .5 : Math.min(v[i], v[j]) < .8;
    for (let i = 1; i < v.length; i++) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; const d = v[i] - ext; if (dir > 0 ? d > 0 : dir < 0 ? d < 0 : false) { ext = v[i]; at = i; } else if (Math.abs(d) >= low) { if (ok(i, at)) turns.push(t[i]); dir = Math.sign(d); ext = v[i]; at = i; } }
    let most = 0, when = 0; for (let i = 0; i < turns.length; i++) { let k = 0; while (i + k < turns.length && turns[i + k] - turns[i] < 1) k++; if (k >> 1 > most) { most = k >> 1; when = turns[i]; } } return { most, turns: turns.length, range: hi - lo, when, all: turns }; };
  const png = (px, w, h) => { const c = document.createElement('canvas'), x = c.getContext('2d'), im = new ImageData(w, h); c.width = w; c.height = h; for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', .7); };
  const area = (T, x0, y0, w, h) => { let s = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) s += T[y * W + x]; return s / w / h; };
  const worst = (R, t, w, h) => { let b = null, wide = 0; for (let y = 0; y + h <= H; y++) for (let x = 0; x + w <= W; x++) for (const kind of ['light', 'red']) { const v = R.map(r => area(kind === 'light' ? r[1].L : r[1].R, x, y, w, h)), c = count(t, v, kind === 'light' ? .1 : .0625, kind === 'red' && R.map(r => area(r[1].Q, x, y, w, h))); wide = Math.max(wide, c.range); if (!b || c.most > b.most || (c.most === b.most && (c.turns > b.turns || (c.turns === b.turns && c.range > b.range)))) b = Object.assign(c, { kind, x, y, v }); } b.wide = wide; return b; };   // wide: the largest swing of any window, to know that the camera saw the moment at all

  // ---------------------------------------------------------------- the moments
  const bus = () => g.artCars.find(v => v.stadenco), quiet = () => { g.clearAir(); S.landed = true; if (!S.quest) S.quest = 1; S.paused = false; S.time = 23; S.dust = S.dustTarget = S.rain = S.rainTarget = 0; S.nextStorm = S.nextRain = S.time + 50; if (!document.querySelector('#modal').hidden) document.querySelector('#mbtn').click(); };
  const crude = d => () => { const p = g.CR._dbg.C.pos, l = Math.hypot(p.x, p.z), b = g.CR._dbg.C.blast; if (b) b.t = 61; g.CR._dbg.setTimer(20); g.P.pos.set(p.x - p.x / l * d, 0, p.z - p.z / l * d); g.cam(Math.atan2(-p.x, -p.z), -.1, 10); }, club = z => () => { const c = g.CLUBS._test.list[0], p = g.CLUBS._test.toWorld(c, 0, 0, z); g.P.pos.set(p.x, 0, p.z); g.cam(c.rot, .1, 5); };
  const behind = d => () => { const v = bus(), s = Math.sin(v.heading), c = Math.cos(v.heading); g.P.pos.set(v.pos.x - s * d, 0, v.pos.z - c * d); g.cam(v.heading + Math.PI, .02, 8); }, apart = (near = 30) => { const c = g.camera.position; for (let i = 0; i < g.cX.length; i++) if ((g.cX[i] - c.x) ** 2 + (g.cZ[i] - c.z) ** 2 < 196) { g.cX[i] = c.x * 1.5; g.cZ[i] = c.z * 1.5 + 60; } for (const v of g.artCars) if (!v.stadenco && Math.hypot(v.pos.x - c.x, v.pos.z - c.z) < near) v.pos.x += v.pos.x < 0 ? -300 : 300; }, out_ = (d, pitch) => () => { g.P.pos.set(10, 0, d); g.cam(0, pitch, 9); for (const v of g.artCars) if (Math.hypot(v.pos.x - g.P.pos.x, v.pos.z - g.P.pos.z) < 60) v.pos.x += v.pos.x < 0 ? -300 : 300; };
  const NO = 1e9, MAN = { 78: out_(78, -.08), 105: out_(105, -.02), 200: out_(200, 0) }, lit = (place, man, temple) => () => { place(); g.setBurns(S.time - man, S.time - temple); }, temple = d => () => { g.P.pos.set(g.TEMPLE.x + 8, 0, g.TEMPLE.z + d); g.cam(0, -.05, 9); }, C = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xffffff, 0xff6b35];
  // name: [where to stand, for each distance], what starts it, seconds
  const E = {
    'bus drop': [{ 14: behind(14), 24: behind(24), 60: behind(60) }, () => { g.SB.fx('drop', 1.2); setTimeout(() => g.SB.fx('flames'), 600); setTimeout(() => g.SB.fx('drop', 1), 1300); }],
    'club drop': [{ 8: club(8), 5: club(5), 1: club(1) }, () => { const c = g.CLUBS._test.list[0]; c.drop(1); setTimeout(() => c.drop(1), 2500); }],
    'the Man is lit': [{ 78: out_(78, -.35), 105: out_(105, -.28), 200: out_(200, -.16) }, () => { S.manBurnt = S.manFell = false; g.setBurns(S.time + .04, NO); }, 9],   // with the show in the sky that opens the burn
    'the Man in full fire': [{ 78: lit(MAN[78], .3, -NO), 105: lit(MAN[105], .3, -NO), 200: lit(MAN[200], .3, -NO) }, () => { }],
    'the Temple in full fire': [{ 70: lit(temple(70), -NO, .4), 92: lit(temple(92), -NO, .4), 125: lit(temple(125), -NO, .4) }, () => { }],
    'the gas can burn': [MAN, () => { g.NB._dbg.light(); }, 9],
    'the Man falls': [MAN, () => { S.manFell = false; g.setBurns(S.time - .415, NO); }],
    'fireworks': [{ 80: out_(80, -.3), 150: out_(150, -.16), 240: out_(240, -.12) }, () => { for (let k = 0; k < 60; k++) setTimeout(() => g.burst((k * 37 % 120) - 60, 60 + k * 17 % 60, -30 + k * 23 % 50, C[k % 6]), k * 90); }],
    'Crude Awakening': [{ 60: crude(60), 140: crude(140), 330: crude(330) }, () => { g.CR._dbg.erupt(); }],
  };
  let ok = true, size = [0, 0];
  for (const mode of MODES) {
    g.settings.flash = mode; g.applySettings(); g.fixPR(.25); size = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    for (const k in E) { if (ONLY && !ONLY.some(q => k.toLowerCase().includes(q.toLowerCase()))) continue;
      for (const d of Object.keys(E[k][0])) for (let run = 1; run <= RUNS; run++) { const name = `${mode} / ${k} / ${d} m${RUNS > 1 ? ' / ' + run : ''}`; g.setBurns(NO, NO); g.NB._dbg.fd.burn = null; quiet(); E[k][0][d](); await sl(2600); quiet(); E[k][0][d](); if (!/club/.test(k)) apart(60); await sl(300);
        inTheOpen = !/club/.test(k); let R; try { R = await record(E[k][2] || SEC, E[k][1]); } catch (e) { out[name] = 'NOT PLAYED: ' + (e.stack || e); ok = false; continue; }
        const t = R.map(r => r[0]), a = worst(R, t, W, H), b = worst(R, t, 6, 4), c = worst(R, t, 2, 2), blind = c.wide < .03, pass = !blind && Math.max(a.most, b.most, c.most) <= LIMIT[mode]; ok = ok && pass;
        const line = o => `${o.most} (${o.kind}, ${o.turns} swings in all, range ${o.range.toFixed(2)})`; out[name] = { pass, flashesInASecond: { picture: line(a), quarter: line(b), window: line(c) }, pictures: R.length }; if (blind) { out[name].blind = 'nothing moved in the picture: something stands in the way'; if (KEEP) out[name].seen = [[0, png(R[R.length >> 1][2], gl.drawingBufferWidth, gl.drawingBufferHeight)]]; continue; }
        if (!pass) { const w = [a, b, c].find(o => o.most > LIMIT[mode]); out[name].worst = { tiles: [w.x, w.y], kind: w.kind, from: +(w.when - t[0]).toFixed(2), curve: R.map((r, i) => i % 2 ? '' : Math.round(w.v[i] * 100)).filter(q => q !== '').join(' ') };
          if (KEEP) out[name].seen = w.all.filter(q => q >= w.when && q < w.when + 1).flatMap(q => { const i = t.indexOf(q); return [i - 1, i].map(i => [+(t[Math.max(0, i)] - t[0]).toFixed(3), png(R[Math.max(0, i)][2], gl.drawingBufferWidth, gl.drawingBufferHeight)]); }); } } }
  }
  g.setBurns(NO, NO); performance.now = now; out.size = size; out.PASS = ok; return out;
})()
