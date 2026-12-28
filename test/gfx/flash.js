// Flash safety (docs/graphics/PLAN.md, G38). Run: BATCH=nightA EVAL_FILE=flash.js test/gfx/run.sh
// Plays the five brightest moments at night, reads every picture back for a few seconds and counts flashes: a flash is a rise and a fall (or a fall
// and a rise) of a tenth of full brightness or more, starting from something darker than .8. Counted for the whole picture and for nine windows that
// each cover a quarter of it (a flash in a corner counts too). Allowed inside any one second: 3, or 1 with "Reduce flashing".
// EVENTS=... and MODES=... cannot be passed in; edit ONLY below for a short run. Numbers: most flashes in a second, biggest swing, pictures a second.
(async () => {
  const g = __game, S = g.state, sl = ms => new Promise(r => setTimeout(r, ms)), ONLY = null, SEC = 6, gl = g.renderer.getContext(), out = {}, LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = Math.pow(i / 255, 2.2);
  g.fixPR(.25); const W = 12, H = 8;
  // one row per picture: brightness (0..1, as light) of 12 x 8 tiles
  const record = async sec => { const rows = [], w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4), t0 = performance.now(); let last = g.renderer.info.render.frame;
    await new Promise(done => { const f = () => { const now = performance.now(), fr = g.renderer.info.render.frame; if (fr !== last) { last = fr; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const T = new Float32Array(W * H), N = new Uint16Array(W * H); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const o = (y * w + x) * 4, k = (y * H / h | 0) * W + (x * W / w | 0); T[k] += .2126 * LIN[px[o]] + .7152 * LIN[px[o + 1]] + .0722 * LIN[px[o + 2]]; N[k]++; } for (let i = 0; i < T.length; i++) T[i] /= N[i]; rows.push([now / 1000, T]); } if (now - t0 < sec * 1000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); return rows; };
  const area = (T, x0, y0, w, h) => { let s = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) s += T[y * W + x]; return s / w / h; };
  // turning points at least .1 apart; two of them in opposite directions make one flash. low: the smallest swing that counts
  const count = (t, v, low = .1) => { let dir = 0, ext = v[0], big = 0; const turns = []; for (let i = 1; i < v.length; i++) { const d = v[i] - ext; if (dir >= 0 && v[i] > ext && dir) ext = v[i]; else if (dir < 0 && v[i] < ext) ext = v[i]; else if (Math.abs(d) >= low && Math.min(v[i], ext) < .8) { turns.push(t[i]); dir = Math.sign(d); ext = v[i]; } } for (let i = 1; i < v.length; i++) big = Math.max(big, Math.abs(v[i] - v[0])); let most = 0; for (let i = 0; i < turns.length; i++) { let n = 0; while (i + n < turns.length && turns[i + n] - turns[i] < 1) n++; most = Math.max(most, Math.floor(n / 2)); } return [most, turns.length, Math.max(...v) - Math.min(...v)]; };
  const bus = () => g.artCars.find(v => v.stadenco), quiet = () => { g.clearAir(); S.landed = true; S.time = 23; S.dust = S.dustTarget = S.rain = S.rainTarget = 0; S.nextStorm = S.nextRain = S.time + 50; if (!document.querySelector('#modal').hidden) document.querySelector('#mbtn').click(); };
  const E = {
    'bus drop': [() => { const v = bus(), s = Math.sin(v.heading), c = Math.cos(v.heading); g.P.pos.set(v.pos.x - s * 24, 0, v.pos.z - c * 24); g.cam(v.heading + Math.PI, .02, 8); }, () => { g.SB.fx('drop', 1.2); setTimeout(() => g.SB.fx('flames'), 600); setTimeout(() => g.SB.fx('drop', 1), 1300); }],
    'club drop': [() => { const c = g.CLUBS._test.list[0], p = g.CLUBS._test.toWorld(c, 0, 0, 5); g.P.pos.set(p.x, 0, p.z); g.cam(c.rot, .1, 5); }, () => { const c = g.CLUBS._test.list[0]; c.drop(1); setTimeout(() => c.drop(1), 2500); }],
    'the Man burn': [() => { g.P.pos.set(10, 0, 105); g.cam(0, -.02, 9); }, () => { g.NB._dbg.light(); }, 9],
    'fireworks': [() => { g.P.pos.set(0, 0, 150); g.cam(0, -.16, 9); }, () => { const C = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xffffff, 0xff6b35]; for (let k = 0; k < 60; k++) setTimeout(() => g.burst((k * 37 % 120) - 60, 60 + k * 17 % 60, -30 + k * 23 % 50, C[k % 6]), k * 90); }],
    'Crude Awakening': [() => { const p = g.CR._dbg.C.pos, l = Math.hypot(p.x, p.z); g.CR._dbg.setTimer(20); g.P.pos.set(p.x - p.x / l * 140, 0, p.z - p.z / l * 140); g.cam(Math.atan2(-p.x, -p.z), -.1, 10); }, () => { g.CR._dbg.erupt(); }],
  };
  let ok = true;
  for (const mode of ['full', 'reduced']) {
    g.settings.flash = mode; g.applySettings(); g.fixPR(.25);
    for (const k in E) { if (ONLY && !ONLY.includes(k)) continue; quiet(); E[k][0](); await sl(4500); quiet(); try { E[k][1](); } catch (e) { out[mode + ' / ' + k] = 'NOT STARTED: ' + e.message; ok = false; continue; }
      const R = await record(E[k][2] || SEC), t = R.map(r => r[0]), whole = count(t, R.map(r => area(r[1], 0, 0, W, H))), best = [0, 0, 0]; for (const x of [0, 3, 6]) for (const y of [0, 2, 4]) { const c = count(t, R.map(r => area(r[1], x, y, 6, 4))); for (let i = 0; i < 3; i++) best[i] = Math.max(best[i], c[i]); }
      const lim = mode === 'full' ? 3 : 1, pass = whole[0] <= lim && best[0] <= lim; ok = ok && pass; out[mode + ' / ' + k] = { pass, flashesInASecond: { picture: whole[0], quarter: best[0] }, swingsInAll: { picture: whole[1], quarter: best[1] }, range: { picture: +whole[2].toFixed(3), quarter: +best[2].toFixed(3) }, ...(pass ? {} : { curve: R.filter((r, i) => i % 4 === 0).map(r => Math.round(area(r[1], 0, 0, W, H) * 100)).join(' ') }), pictures: R.length, fps: +(R.length / (t[t.length - 1] - t[0])).toFixed(0) }; await sl(1500); }
  }
  out.PASS = ok; return out;
})()
