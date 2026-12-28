// The painted map (used by gps.js for the big map and the minimap): cream paper, ink streets, blocks washed in the colour of
// their district, hills outside the fence; the same sheet in indigo after dark. The washes are painted once per light onto a
// canvas; streets, railway and lettering are drawn as lines every time, so they stay sharp at every zoom.
// Nothing here asks the game for random numbers: the shapes come from h(), a hash of the place.
const TAU = Math.PI * 2, N = 2048;
const SPOKES = [[10.68, 320, 645], [.32, 280, 645], [1.56, 320, 645]]; // the deep playa's lamp-lit ways, as in playa.js
let X = null, W = 3700, sheets = {}, lines = null, anchors = null, lake = null;
const h = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const pt = (t, r) => { const a = t / 12 * TAU; return [Math.sin(a) * r, -Math.cos(a) * r]; }, arc = t => t / 12 * TAU - Math.PI / 2;
const rgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`; };
const rgba = (c, a) => `rgba(${rgb(c).join()},${a})`;
const DAY = { out: '#e8bd82', hill: '#c98a5c', hill2: '#a8644f', ink: '#5a2740', land: '#fdeecb', land2: '#f3d6a0', road: '#fff8e4', edge: '#7a4a55', cell: .5, water: '#35b4c9', deep: '#1c7fa8', shore: '#f7dda2', text: '#4b1f3e', halo: '#fff3d6' };
const NITE = { out: '#0f1036', hill: '#1d1c56', hill2: '#2a2468', ink: '#070822', land: '#1d2158', land2: '#15173f', road: '#6b6fc0', edge: '#0b0c30', cell: .56, water: '#1d8fb8', deep: '#0c3f78', shore: '#3b3f86', text: '#ffeed0', halo: '#14163f' };
// district colours, the same families as the city's lights: sound camps pink and violet, Center Camp amber, the lake teal
const TINT = ['#f0559b', '#8f63e0', '#ff9a3c', '#2bb3a8', '#e8563f', '#4f8be0', '#e9b82e', '#63b34e'];

export function init(ctx) { X = ctx; W = ctx.WORLD || 3700; lake = ctx.LAKE || { cx: -150, cz: -850, R0: 170 }; }
const shore = a => (lake.shoreR ? lake.shoreR(a) : lake.R0 * (1 + .09 * Math.sin(2 * a + .7) + .06 * Math.sin(3 * a + 2.1) + .03 * Math.sin(5 * a + .4)));

function findAnchors() {
  anchors = []; const add = (p, c) => anchors.push({ x: p.x, z: p.z, c });
  add(X.CENTER, TINT[2]); add(X.CAMP, TINT[0]); X.soundCamps.forEach((c, i) => { if (Math.hypot(c.pos.x, c.pos.z) < 620) add(c.pos, TINT[i % 2]); });
  for (const [t, r, c] of [[2.4, 380, 5], [3.6, 400, 3], [4.6, 420, 6], [8.3, 420, 3], [9.6, 400, 4], [3, 560, 6], [6.2, 560, 5], [8.8, 560, 7]]) { const [x, z] = pt(t, r); add({ x, z }, TINT[c]); }
  if (X.BIG) X.BIG.PLACES.forEach((p, i) => { if (Math.hypot(p.x, p.z) > 640) add(p, TINT[(i * 5 + 1) % 8]); });
}
const tint = (x, z) => { let b = null, bd = 1e9; for (const a of anchors) { const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; b = a; } } return b.c; };

function paint(nite) {
  const C = nite ? NITE : DAY, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', {}), k = N / W;   // {}: on the graphics card, it is copied all the time (game.js, canvasCtx)
  if (!anchors) findAnchors();
  g.fillStyle = C.out; g.fillRect(0, 0, N, N); g.setTransform(k, 0, 0, k, N / 2, N / 2); g.lineJoin = g.lineCap = 'round';
  // hills in the corners, rows of them, the near ones last
  for (let row = 0; row < 7; row++) for (let i = 0; i < 26; i++) {
    const z = -1850 + row * 640 + h(i, row) * 360, x = -1900 + i * 152 + h(row, i, 3) * 90, w = 70 + h(i, row, 5) * 95, t = 40 + h(i, row, 7) * 62;
    if (Math.hypot(x, z) < 1700) continue;
    g.beginPath(); g.moveTo(x - w, z); g.quadraticCurveTo(x - w * .4, z - t * .7, x - w * .1, z - t); g.quadraticCurveTo(x + w * .35, z - t * .75, x + w, z); g.closePath();
    g.fillStyle = h(i, row, 9) > .5 ? C.hill : C.hill2; g.globalAlpha = .75; g.fill(); g.globalAlpha = .8; g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    g.globalAlpha = .4; g.lineWidth = 3; g.beginPath(); g.moveTo(x - w * .1, z - t); g.quadraticCurveTo(x + w * .08, z - t * .5, x - w * .02, z - 6); g.stroke();
  }
  g.globalAlpha = 1;
  // the playa inside the fence
  const fence = () => { g.beginPath(); for (let i = 0; i < 5; i++) { const [x, z] = pt(i * 2.4, X.BIG ? X.BIG.FENCE : 1760); i ? g.lineTo(x, z) : g.moveTo(x, z); } g.closePath(); };
  fence(); const land = g.createRadialGradient(0, 0, 100, 0, 0, 1760); land.addColorStop(0, C.land); land.addColorStop(1, C.land2); g.fillStyle = land; g.fill();
  g.save(); fence(); g.clip();
  for (let i = 0; i < 90; i++) { // soft stains, as wet paper dries
    const x = (h(i) - .5) * 3300, z = (h(i, 2) - .5) * 3300, r = 90 + h(i, 4) * 260, gr = g.createRadialGradient(x, z, r * .2, x, z, r), c = nite ? (h(i, 6) > .5 ? '#3a3f94' : '#0d0f38') : (h(i, 6) > .5 ? '#fff9e6' : '#dda868');
    gr.addColorStop(0, rgba(c, .3)); gr.addColorStop(1, rgba(c, 0)); g.fillStyle = gr; g.fillRect(x - r, z - r, r * 2, r * 2);
  }
  // blocks: each one a brush stroke of the district colour, paler in the middle, darker at the wet edge
  const block = (r0, r1, t0, t1, s) => {
    const m = pt((t0 + t1) / 2, (r0 + r1) / 2), c = tint(m[0] + (h(s, r0) - .5) * 90, m[1] + (h(r0, s) - .5) * 90), q = h(s, r0, 11);
    if (Math.hypot(m[0] - lake.cx, m[1] - lake.cz) < lake.R0 + 45) return;
    const w = 3 / ((r0 + r1) / 2) / TAU * 12, path = i => { g.beginPath(); g.arc(0, 0, r1 - 6 - i, arc(t0 + w * 2 + i / r1 * 2), arc(t1 - w * 2 - i / r1 * 2)); g.arc(0, 0, r0 + 6 + i, arc(t1 - w * 2 - i / r0 * 2), arc(t0 + w * 2 + i / r0 * 2), true); g.closePath(); };
    path(0); g.fillStyle = rgba(c, C.cell * (.62 + q * .5)); g.fill(); path(2); g.strokeStyle = rgba(c, nite ? .5 : .42); g.lineWidth = 4; g.stroke();
    if (q > .4) { path(9); g.fillStyle = nite ? 'rgba(10,10,50,.16)' : 'rgba(255,250,232,.2)'; g.fill(); }
  };
  const S = X.STREETS, Wk = X.WALKIN;
  for (let i = 0; i < S.length - 1; i++) for (let t = 2; t < 9.99; t += .5) block(S[i][1], S[i + 1][1], t, t + .5, t);
  for (let t = Wk.h0; t < Wk.h1 - .1; t += .55) { const e = Math.min(Wk.h1, t + .55), gap = Wk.gaps.some(q => e > q[0] && t < q[1]); if (!gap) { block(500, 548, t, e, t); block(544, 606, t, e, t + .3); } }
  if (X.BIG) { const B = X.BIG.STREETS; for (let i = 0; i < B.length - 1; i++) for (let t = 0; t < 11.99; t += .5) if (!(t === 4.5 && i < 3)) block(B[i][1], B[i + 1][1], t, t + .5, t + 20); }
  // light around the places everybody knows
  const glow = (p, r, c, a) => { const gr = g.createRadialGradient(p.x, p.z, r * .1, p.x, p.z, r); gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0)); g.fillStyle = gr; g.fillRect(p.x - r, p.z - r, r * 2, r * 2); };
  glow({ x: 0, z: 0 }, 130, nite ? '#46e6ff' : '#ffb84d', nite ? .5 : .5); glow(X.TEMPLE, 110, nite ? '#ffe0a8' : '#fff6da', .55); glow(X.STADIUM.pos, 90, '#63b34e', .35);
  // the lake: sand, water, a deep middle and two brush lines
  const ring = (o, sc = 1) => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = (shore(a) + o) * sc; g.lineTo(lake.cx + Math.cos(a) * r, lake.cz + Math.sin(a) * r); } g.closePath(); };
  ring(28); g.fillStyle = C.shore; g.fill(); ring(1); g.fillStyle = C.water; g.fill(); g.strokeStyle = C.ink; g.globalAlpha = .75; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1;
  { const gr = g.createRadialGradient(lake.cx, lake.cz, 10, lake.cx, lake.cz, 165); gr.addColorStop(0, C.deep); gr.addColorStop(1, rgba(C.deep, 0)); ring(-8); g.fillStyle = gr; g.fill(); }
  g.strokeStyle = nite ? 'rgba(160,235,255,.6)' : 'rgba(255,255,255,.75)'; g.lineWidth = 3.5; for (const s of [.84, .62]) for (const a0 of [.3, 2.5, 4.4]) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = a0 + s + i * .07, r = shore(a) * s; g.lineTo(lake.cx + Math.cos(a) * r, lake.cz + Math.sin(a) * r); } g.stroke(); }
  g.restore();
  fence(); g.strokeStyle = C.ink; g.lineWidth = 9; g.stroke(); g.strokeStyle = nite ? '#ff9a5c' : '#ff8a3c'; g.lineWidth = 4; g.setLineDash([26, 14]); g.stroke(); g.setLineDash([]);
  // the title, painted on the hills below the city
  g.save(); g.translate(-1300, 1130); g.textAlign = 'center'; g.lineWidth = 16; g.strokeStyle = C.out; g.fillStyle = C.text; g.font = "400 96px 'Rubik Dirt', Rubik, sans-serif";
  ['The', 'Dusty', 'City'].forEach((w, i) => { g.strokeText(w, 0, i * 94); g.fillText(w, 0, i * 94); }); g.restore();
  // paper grain
  g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? 'rgba(255,250,235,.07)' : 'rgba(60,20,40,.05)'; g.fillRect(h(i, 1) * N, h(i, 5) * N, 1 + h(i, 8) * 2, 1 + h(i, 9) * 2); }
  return cv;
}
const sheet = nite => sheets[nite] || (sheets[nite] = paint(nite === 'n'));
// the first look at the map must not stutter: both sheets are painted while the game is still loading
export function warm() { sheet('d'); sheet('n'); buildLines(); }
export function forget() { sheets = {}; }

function buildLines() {
  const A = new Path2D(), B = new Path2D(), R = new Path2D(), D = new Path2D(), S = X.STREETS, K = X.WALKIN, seg = (P, t, a, b) => { const u = pt(t, a), v = pt(t, b); P.moveTo(u[0], u[1]); P.lineTo(v[0], v[1]); }, bow = (P, r, t0, t1) => { const u = pt(t0, r); P.moveTo(u[0], u[1]); P.arc(0, 0, r, arc(t0), arc(t1)); };
  for (const [, r] of S) bow(A, r, 2, 10);
  for (let t = 2; t <= 10.001; t += .5) seg(A, t, X.ESP, S[S.length - 1][1]);
  bow(A, K.road, K.h0 - .05, K.h1 + .05); for (const t of [12, 3, 6, 9]) seg(A, t, 30, t === 12 ? 175 : X.ESP);
  for (const r of K.lanes) { let t = K.h0; for (const g of [...K.gaps, [K.h1, K.h1]]) { bow(B, r, t, g[0]); t = g[1]; } }
  for (let t = 2.5; t <= 9.5001; t += K.paths) if (!K.gaps.some(g => t > g[0] - .02 && t < g[1] + .02)) seg(B, t, 440, K.r1);
  if (X.BIG) {
    const Q = X.BIG, a = Q.R0, b = Q.R1;
    for (const [, r] of Q.STREETS) bow(A, r, 0, 12);
    for (let t = .5; t <= 12; t += .5) seg(A, t, t === 5 ? 770 : t >= 2 && t <= 10 ? 604 : a, b);
    for (let t = .25; t < 12; t += .5) seg(B, t, t === 4.75 ? 770 : a, b);
    for (const [t, u, v] of SPOKES) seg(B, t, u, v); bow(B, 505, 10, 14);
    for (const p of Q.PLACES) { D.moveTo(p.x + p.R - 5, p.z); D.arc(p.x, p.z, p.R - 5, 0, TAU); }
    bow(R, 962, 0, 12);
  }
  D.moveTo(28, 0); D.arc(0, 0, 28, 0, TAU); D.moveTo(X.CENTER.x + 22, X.CENTER.z); D.arc(X.CENTER.x, X.CENTER.z, 22, 0, TAU);
  lines = { A, B, R, D };
}
// The minimap: nothing in the sheet moves, so it is drawn once onto a square a good deal larger than the round window, and again only
// when Phoenix nears its edge, the light changes a step, something burnt, or every eight seconds (tents are still being marked while the city loads)
let tile = null;
export function mini(ctx, tents, S, k, cx, cz) {
  const n = Math.round(Math.max(0, Math.min(1, X.night)) * 24), burnt = (X.state.manBurnt ? 1 : 0) + (X.state.templeBurnt ? 2 : 0), now = performance.now(), T = Math.ceil(S * 1.7), slack = (T - S) / 2 / k;
  if (!tile || tile.S !== S || tile.k !== k || tile.n !== n || tile.b !== burnt || now - tile.at > 8000 || Math.abs(cx - tile.x) > slack || Math.abs(cz - tile.z) > slack) {
    const c = tile ? tile.c : document.createElement('canvas'), g = c.getContext('2d', {}); if (c.width !== T) c.width = c.height = T;
    g.setTransform(k, 0, 0, k, T / 2 - cx * k, T / 2 - cz * k); base(g, tents, T, k, cx, cz, false); tile = { c, S, k, n, b: burnt, x: cx, z: cz, at: now };
  }
  const w = T / k; ctx.drawImage(tile.c, tile.x - w / 2, tile.z - w / 2, w, w);
}
// ctx is in world space (metres), as game.js sets it up; tents = the canvas on which the game marks every tent and shop
export function base(ctx, tents, S, k, cx, cz, big) {
  if (!lines) buildLines(); const n = Math.max(0, Math.min(1, X.night)), px = 1 / k, H = W / 2, m = (a, b) => mix(DAY[a], NITE[b || a], n);
  ctx.fillStyle = m('out'); ctx.fillRect(cx - S / 2 * px, cz - S / 2 * px, S * px, S * px);
  if (n < .99) ctx.drawImage(sheet('d'), -H, -H, W, W); if (n > .01) { ctx.save(); ctx.globalAlpha = n; ctx.drawImage(sheet('n'), -H, -H, W, W); ctx.restore(); }
  const { A, B, R, D } = lines, dpr = big ? Math.min(2, window.devicePixelRatio || 1) : 1.4, rim = 1.1 * dpr * px, main = Math.max(big ? 7.5 : 9, 2 * dpr * px), foot = Math.max(3.4, 1.1 * dpr * px);
  // on the lake no streets: the water is cut out of the drawing area
  ctx.save(); const cut = new Path2D(); cut.rect(-H * 2, -H * 2, W * 2, W * 2); for (let i = 0; i <= 60; i++) { const a = -i / 60 * TAU, r = shore(a) + 8, x = lake.cx + Math.cos(a) * r, z = lake.cz + Math.sin(a) * r; i ? cut.lineTo(x, z) : cut.moveTo(x, z); } ctx.clip(cut, 'evenodd');
  ctx.lineCap = 'butt'; ctx.strokeStyle = m('edge'); ctx.globalAlpha = .85; ctx.lineWidth = main + rim * 2; ctx.stroke(A); ctx.lineWidth = foot + rim * 1.4; ctx.stroke(B); ctx.lineWidth = rim * 2; ctx.stroke(D);
  ctx.globalAlpha = 1; ctx.strokeStyle = m('road'); ctx.lineWidth = foot; ctx.stroke(B); ctx.lineWidth = main; ctx.stroke(A); ctx.fillStyle = ctx.strokeStyle; ctx.fill(D);
  // the Dust Rail: a dark rail with sleepers
  ctx.strokeStyle = mix('#5a2740', '#0b0c30', n); ctx.lineWidth = 4.4; ctx.stroke(R); ctx.lineWidth = 9; ctx.setLineDash([2.4, 6]); ctx.stroke(R); ctx.setLineDash([]); ctx.strokeStyle = mix('#ff8a3c', '#63e6ff', n); ctx.lineWidth = 2; ctx.stroke(R);
  ctx.restore();
  // the dock and the whirlpool of the lake
  if (lake.marks) { const { dock, whirl } = lake.marks(); ctx.lineCap = ctx.lineJoin = 'round'; const wood = new Path2D(); for (const L of dock) L.forEach((p, i) => i ? wood.lineTo(p.x, p.z) : wood.moveTo(p.x, p.z));
    ctx.strokeStyle = m('ink'); ctx.lineWidth = 7 + rim * 2; ctx.stroke(wood); ctx.strokeStyle = mix('#c98a4b', '#a5734c', n); ctx.lineWidth = 7; ctx.stroke(wood);
    ctx.strokeStyle = mix('#ffffff', '#a0ebff', n); ctx.globalAlpha = .85; ctx.lineWidth = Math.max(3, 1.2 * dpr * px); for (const L of whirl) { ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)); ctx.stroke(); } ctx.globalAlpha = 1; }
  if (tents) ctx.drawImage(tents, -H, -H, W, W);
  // what the fire left: a black star of ash with embers in the middle
  const ash = (x, z, r) => { ctx.fillStyle = m('ink'); ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, q = r * (i % 2 ? .62 + h(i, r) * .16 : .9 + h(i, r, 3) * .25); i ? ctx.lineTo(x + Math.cos(a) * q, z + Math.sin(a) * q) : ctx.moveTo(x + q, z); } ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff7a2b'; ctx.beginPath(); ctx.arc(x, z, r * .34, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, z, r * .15, 0, TAU); ctx.fill(); };
  if (X.state.manBurnt) ash(0, 0, 25); if (X.state.templeBurnt) ash(X.TEMPLE.x, X.TEMPLE.z, 27);
}
// clock hours and street names, in screen space, big map only
export function letters(ctx, S, k, cx, cz) {
  const n = X.night > .5, C = n ? NITE : DAY, dpr = Math.min(2, window.devicePixelRatio || 1), z = k / dpr, at = (t, r) => { const p = pt(t, r); return [S / 2 + (p[0] - cx) * k, S / 2 + (p[1] - cz) * k]; };
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = C.halo; ctx.fillStyle = C.text;
  const f = Math.max(.68, Math.min(1, S / dpr / 700)), write = (s, x, y, w) => { if (x < -60 || y < -40 || x > S + 60 || y > S + 40) return; const q = ctx.measureText(s).width / 2 + 5 * dpr; if (x > -q && x < S + q) x = Math.max(q, Math.min(S - q, x)); if (y > -9 * dpr) y = Math.max(13 * dpr * f, Math.min(S - 12 * dpr * f, y)); ctx.lineWidth = w * dpr; ctx.strokeText(s, x, y); ctx.fillText(s, x, y); };
  ctx.font = `400 ${Math.round(19 * dpr * f)}px 'Rubik Dirt', Rubik, sans-serif`;
  if (z > .34) for (let t = 2; t <= 10; t++) write(t + ':00', ...at(t, 469), 5);
  if (X.BIG) for (let t = 1; t <= 12; t++) write(t + ':00', ...at(t, X.BIG.R1 + 40), 5);
  if (z > .55 && X.WALKIN) { ctx.font = `700 ${Math.round(12 * dpr * f)}px Rubik, system-ui, sans-serif`; write('Walk-in Camping', ...at(6, X.WALKIN.r1 + 22), 4); }
  const names = X.STREETS.concat(X.BIG && z > .45 ? X.BIG.STREETS : []), hs = z > 1.1 ? [5.75, 2.25, 9.75] : [5.75];
  ctx.font = `700 ${Math.round(12 * dpr)}px Rubik, system-ui, sans-serif`;
  if (z > .4) names.forEach(([name, r], i) => { if (z < .75 && i % 2) return; for (const t of hs) { const [x, y] = at(t, r); let a = t / 12 * TAU - Math.PI; while (a > Math.PI / 2) a -= Math.PI; while (a < -Math.PI / 2) a += Math.PI; ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (x > -60 && y > -40 && x < S + 60 && y < S + 40) { ctx.lineWidth = 4 * dpr; ctx.strokeText(name, 0, 0); ctx.fillText(name, 0, 0); } ctx.restore(); } });
  ctx.restore();
}
// an art car on the map: a small bus seen from the side; the pick of cars keeps the colour the game gave it
export function car(ctx, x, z, k, big, col) {
  const d = Math.min(2, window.devicePixelRatio || 1), s = (big ? 1.1 * Math.max(.6, Math.min(1, ctx.canvas.width / d / 700)) : .66) * d / k; ctx.save(); ctx.translate(x, z); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineWidth = 1.5; ctx.strokeStyle = '#3b1733'; ctx.fillStyle = col || '#2bb3c0';
  ctx.beginPath(); ctx.moveTo(-7, 3); ctx.lineTo(-7, -2.5); ctx.quadraticCurveTo(-6.6, -5, -4, -5); ctx.lineTo(3, -5); ctx.lineTo(7, -.6); ctx.lineTo(7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.fillRect(-5, -3.4, 3, 2.6); ctx.fillRect(-1, -3.4, 3, 2.6); ctx.fillStyle = '#3b1733'; for (const w of [-3.8, 3.8]) { ctx.beginPath(); ctx.arc(w, 3.4, 2, 0, TAU); ctx.fill(); } ctx.restore();
}
