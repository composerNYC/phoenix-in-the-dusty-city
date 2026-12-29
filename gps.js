// Phoenix in the Dusty City — the map and the GPS.
// Big map (M): an icon for every place (Blaster Shop, food stands, Stone Stadium, camp, music, art, hideouts...). Hover one for its
// name, click it (or a row in the side list) for directions. Click empty map to drop a pin. Wheel zooms, drag pans.
// Directions follow the clock streets (you can't walk through camps), cut across the open playa where that is shorter,
// and show up three ways: a blue line on both maps, a glowing chevron path on the ground, and a turn-by-turn bar.
// game.js hands this module a context (initGPS) and calls view(), drawMap(), drawTop(), update(dt) and onMap(open).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as ART from './gfx/mapart.js?v=8';
import * as IC from './gfx/icons.js?v=8';

let X = null;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROUTE = '#3d9bff';
const DEFAULT_VIEW = { x: 0, z: 80, r: 640 }, WHOLE = { x: 0, z: 0, r: 1500 };

const G = {
  dest: null,          // {name, icon, col, pos:{x,z}, r, id?}
  pieces: [],          // the current route, as [{pts:[{x,z}], name, kind}]
  legs: [], total: 0,
  recalc: 0, endLinks: null,
  view: { ...DEFAULT_VIEW },
  hover: null, list: null, listAt: 0, hidden: new Set(),
  ribbon: null, beacon: null, hud: null,
  drag: null,
};

// ================= the street graph =================
const clockOf = (x, z) => ((Math.atan2(x, -z) / TAU * 12) + 12) % 12;
const clockName = h => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
const nodes = [], adj = [], edges = [];
let frontier = null;
function addNode(p) { nodes.push({ x: p.x, z: p.z }); adj.push([]); return nodes.length - 1; }
function addEdge(a, b, name, kind, arc) {
  const A = nodes[a], B = nodes[b];
  const len = arc ? Math.abs(arc.h1 - arc.h0) / 12 * TAU * arc.r : Math.hypot(B.x - A.x, B.z - A.z);
  const e = { a, b, name, kind, arc, len }; edges.push(e);
  adj[a].push({ to: b, len, e, fwd: true }); adj[b].push({ to: a, len, e, fwd: false });
}
// points along an edge from one end to a fraction t (0 = a, 1 = b)
function edgePts(e, t0, t1) {
  if (!e.arc) { const A = nodes[e.a], B = nodes[e.b]; return [t0, t1].map(t => ({ x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t })); }
  const { r, h0, h1 } = e.arc, n = Math.max(1, Math.ceil(Math.abs(t1 - t0) * e.len / 8)), out = [];
  for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, h = h0 + (h1 - h0) * t, a = h / 12 * TAU; out.push({ x: Math.sin(a) * r, z: -Math.cos(a) * r }); }
  return out;
}
function project(e, p) { // closest point on edge e to p: {t, x, z, d}
  let t;
  if (e.arc) { const { h0, h1 } = e.arc; let h = clockOf(p.x, p.z); t = clamp((h - h0) / (h1 - h0), 0, 1); }
  else { const A = nodes[e.a], B = nodes[e.b], dx = B.x - A.x, dz = B.z - A.z; t = clamp(((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz), 0, 1); }
  const q = edgePts(e, t, t)[0]; return { t, x: q.x, z: q.z, d: Math.hypot(q.x - p.x, q.z - p.z) };
}
function buildGraph() {
  const { STREETS, WALKIN: W } = X; const HRS = []; for (let i = 0; i <= 16; i++) HRS.push(2 + i * .5);
  const N = STREETS.map(([, r]) => HRS.map(h => addNode(X.clockPos(h, r))));
  STREETS.forEach(([name, r], ri) => { for (let i = 0; i < HRS.length - 1; i++) addEdge(N[ri][i], N[ri][i + 1], name, 'street', { r, h0: HRS[i], h1: HRS[i + 1] }); });
  HRS.forEach((h, hi) => { for (let ri = 0; ri < STREETS.length - 1; ri++) addEdge(N[ri][hi], N[ri + 1][hi], clockName(h), 'street'); });
  // walk-in camping: footpaths out from Fable, the access road, two lanes (broken at the runway gap)
  const inGap = (a, b) => W.gaps.some(g => a < g[1] && b > g[0]);
  const PH = []; for (let h = 2.5; h <= 9.5001; h += W.paths) if (!W.gaps.some(g => h > g[0] - .02 && h < g[1] + .02)) PH.push(Math.round(h * 2) / 2);
  const rad = [W.road, ...W.lanes, W.r1], fable = STREETS.length - 1;
  const WN = PH.map(h => [N[fable][HRS.indexOf(h)], ...rad.map(r => addNode(X.clockPos(h, r)))]);
  PH.forEach((h, i) => { for (let k = 0; k < rad.length; k++) addEdge(WN[i][k], WN[i][k + 1], `the ${clockName(h)} footpath`, 'path'); });
  for (let i = 0; i < PH.length - 1; i++) {
    addEdge(WN[i][1], WN[i + 1][1], 'the walk-in road', 'street', { r: W.road, h0: PH[i], h1: PH[i + 1] });
    if (!inGap(PH[i], PH[i + 1])) W.lanes.forEach((r, k) => addEdge(WN[i][2 + k], WN[i + 1][2 + k], 'a walk-in lane', 'path', { r, h0: PH[i], h1: PH[i + 1] }));
  }
  // the Giant City: fourteen full rings, a crossing every half hour, and the footpaths of Walk-in Camping carry on into it
  if (X.BIG) {
    const B = X.BIG, BH = []; for (let i = 0; i < 24; i++) BH.push(i * .5);   // 0 is 12 o'clock
    const BN = B.STREETS.map(([, r]) => BH.map(h => addNode(X.clockPos(h, r)))), street = (a, b, ...o) => { if (!B.walled(nodes[a], nodes[b])) addEdge(a, b, ...o); };
    B.STREETS.forEach(([name, r], ri) => { for (let i = 0; i < 24; i++) street(BN[ri][i], BN[ri][(i + 1) % 24], name, 'street', { r, h0: BH[i], h1: BH[i] + .5 }); });
    BH.forEach((h, hi) => { for (let ri = 0; ri < B.STREETS.length - 1; ri++) street(BN[ri][hi], BN[ri + 1][hi], clockName(h || 12), 'street'); });
    PH.forEach((h, i) => addEdge(WN[i][rad.length], BN[0][h * 2], clockName(h), 'street'));
    for (const h of [2, 10]) addEdge(N[fable][HRS.indexOf(h)], BN[0][h * 2], clockName(h), 'street');
  }
}
// Camps fill the blocks between streets; everything else (inner playa, the 10–2 wedge, outside the city) is open.
function blocked(x, z) {
  const r = Math.hypot(x, z); if (r < X.ESP + 4) return false;
  const h = clockOf(x, z), W = X.WALKIN, lastR = X.STREETS[X.STREETS.length - 1][1];
  const nearHalfHour = (lim, lo, hi) => { const hh = Math.round(h * 2) / 2; return hh >= lo && hh <= hi && Math.abs(h - hh) / 12 * TAU * r < lim; };
  if (r < lastR + 4) {
    if (h <= 2 || h >= 10) return false;
    for (const s of X.STREETS) if (Math.abs(r - s[1]) < 5) return false;
    return !nearHalfHour(5, 2, 10);
  }
  if (r > W.r0 - 3 && r < W.r1 + 3) {
    if (h <= W.h0 || h >= W.h1 || W.gaps.some(g => h > g[0] && h < g[1])) return false;
    for (const l of W.lanes) if (Math.abs(r - l) < 3.5) return false;
    return !nearHalfHour(3.5, 2.5, 9.5);
  }
  return !!X.BIG && X.BIG.blocked(x, z);
}
// a straight walk from a to b that stays out of the camps (the first ea / last eb meters may be inside one)
function clear(a, b, ea = 0, eb = 0) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 3);
  for (let i = 1; i < n; i++) { const d = L * i / n; if (d < ea || L - d < eb) continue; if (blocked(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; }
  return true;
}
// shortcuts across the open playa between street ends (done once, the first time a route is asked for)
function buildFrontier() {
  frontier = [];
  for (let i = 0; i < nodes.length; i++) {
    const p = nodes[i], r = Math.hypot(p.x, p.z), h = clockOf(p.x, p.z);
    if ([[8, 1], [8, -1], [-8, 1], [-8, -1]].some(([dr, s]) => { const q = X.clockPos(h + s * 8 / r / TAU * 12, r + dr); return !blocked(q.x, q.z); })) frontier.push(i);
  }
  const oldN = frontier.filter(i => Math.hypot(nodes[i].x, nodes[i].z) < 620).length;   // nodes of the old city come first in the list
  const linked = new Set(edges.map(e => e.a + ':' + e.b));
  for (let i = 0; i < frontier.length; i++) for (let j = i + 1; j < frontier.length; j++) {
    const a = frontier[i], b = frontier[j]; if (linked.has(a + ':' + b) || linked.has(b + ':' + a)) continue;
    if ((i >= oldN || j >= oldN) && Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) > 620) continue; // long hauls go street by street
    if (clear(nodes[a], nodes[b])) { addEdge(a, b, 'the open playa', 'playa'); edges[edges.length - 1].len *= 1.04; adj[a][adj[a].length - 1].len *= 1.04; adj[b][adj[b].length - 1].len *= 1.04; }
  }
}
// every way from a free point p onto the graph: [{node, len, pieces}] (pieces run from p to the node)
function links(p, far) {
  const out = [], inCamp = blocked(p.x, p.z), allow = inCamp ? 22 : 2, near = inCamp ? 70 : far ? 1e9 : 480;
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], d = Math.hypot(q.x - p.x, q.z - p.z); if (d > near || d < .01) { if (d < .01) out.push({ node: i, len: 0, pieces: [] }); continue; }
    if (clear(p, q, allow, 0)) out.push({ node: i, len: d * 1.02, pieces: [{ pts: [p, q], name: inCamp ? 'off' : 'the open playa', kind: inCamp ? 'off' : 'playa' }] });
  }
  for (const e of edges) {
    if (e.kind === 'playa') continue;
    const q = project(e, p); if (q.d > 80 || q.t <= .001 || q.t >= .999 || !clear(p, q, allow, 0)) continue;
    const walk = { pts: [p, { x: q.x, z: q.z }], name: 'off', kind: 'off' };
    out.push({ node: e.a, len: q.d + q.t * e.len, pieces: [walk, { pts: edgePts(e, q.t, 0), name: e.name, kind: e.kind }] });
    out.push({ node: e.b, len: q.d + (1 - q.t) * e.len, pieces: [walk, { pts: edgePts(e, q.t, 1), name: e.name, kind: e.kind }] });
  }
  return out.length || inCamp || far ? out : links(p, true);
}
const reversePieces = ps => ps.slice().reverse().map(pc => ({ ...pc, pts: pc.pts.slice().reverse() }));
function findRoute(S, E) {
  if (!frontier) buildFrontier();
  const n = nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Array(n).fill(null), done = new Uint8Array(n);
  let best = Infinity, bestEnd = null;
  if (clear(S, E, blocked(S.x, S.z) ? 22 : 2, blocked(E.x, E.z) ? 22 : 2)) { best = Math.hypot(E.x - S.x, E.z - S.z); bestEnd = 'direct'; }
  for (const l of links(S)) if (l.len < dist[l.node]) { dist[l.node] = l.len; prev[l.node] = { start: l }; }
  const key = E.x.toFixed(1) + ',' + E.z.toFixed(1); if (G.endKey !== key) { G.endLinks = links(E); G.endKey = key; }
  const ends = G.endLinks, endBy = new Map(); for (const l of ends) { const o = endBy.get(l.node); if (!o || l.len < o.len) endBy.set(l.node, l); }
  for (;;) {
    let u = -1, du = Infinity; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; }
    if (u < 0 || du >= best) break; done[u] = 1;
    const el = endBy.get(u); if (el && du + el.len < best) { best = du + el.len; bestEnd = u; }
    for (const a of adj[u]) { const nd = du + a.len; if (nd < dist[a.to]) { dist[a.to] = nd; prev[a.to] = { from: u, a }; } }
  }
  if (bestEnd === null) return null;
  if (bestEnd === 'direct') return [{ pts: [S, E], name: blocked(S.x, S.z) || blocked(E.x, E.z) ? 'off' : 'the open playa', kind: 'playa' }];
  const out = reversePieces(endBy.get(bestEnd).pieces);
  for (let u = bestEnd; ;) {
    const pv = prev[u]; if (pv.start) { out.unshift(...pv.start.pieces); break; }
    const e = pv.a.e; out.unshift({ pts: edgePts(e, pv.a.fwd ? 0 : 1, pv.a.fwd ? 1 : 0), name: e.name, kind: e.kind }); u = pv.from;
  }
  return out;
}
const plen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return s; };
// merge pieces into named legs; short walks on and off the streets fold into their neighbour
function toLegs(pieces) {
  const legs = [];
  for (const pc of pieces) {
    const L = plen(pc.pts); if (L < .01) continue;
    const last = legs[legs.length - 1];
    if (last && (last.name === pc.name || (pc.kind === 'off' && L < 25))) { last.pts.push(...pc.pts.slice(1)); last.len += L; continue; }
    if (last && last.kind === 'off' && last.len < 25) { last.name = pc.name; last.kind = pc.kind; last.pts.push(...pc.pts.slice(1)); last.len += L; continue; }
    legs.push({ name: pc.name, kind: pc.kind, pts: pc.pts.slice(), len: L });
  }
  return legs;
}

// ================= places =================
function places() {
  if (G.list && performance.now() - G.listAt < 5000) return G.list;
  const L = [], add = (cat, id, name, icon, col, pos, o) => { if (pos) L.push(Object.assign({ cat, id, name, icon, col, pos: { x: pos.x, z: pos.z }, r: 10 }, o)); };
  const { RG, GIVERS, JOB_INFO } = X;
  add('main', 'man', 'The Man', '🔥', '#ffb35a', X.clockPos(6, 36), { major: 1, r: 18, sub: 'the center of everything' });
  add('main', 'temple', 'The Temple', '🛕', '#e8c890', X.state.templeBurnt ? { x: X.TEMPLE.x, z: X.TEMPLE.z + 40 } : X.TEMPLE, { major: 1, r: 20, sub: '12:00, out on the playa' });
  add('main', 'stadium', 'Stone Stadium', '⚽', '#57c26a', X.STADIUM.pos, { major: 1, r: 34, sub: 'soccer field · the Stone Cup' });
  add('main', 'camp', 'Camp Lost Unicorn', '🦄', '#ff8fcf', X.CAMP, { major: 1, r: 14, sub: 'your camp · 7:15 & Dune' });
  add('main', 'center', 'Center Camp', '☕', '#e6dcc3', X.CENTER, { major: 1, r: 20, sub: '6:00 & Esplanade' });
  if (X.SHOP) add('shop', 'shop', 'Blaster Shop', '🔫', '#ff4fa8', X.SHOP.front, { major: 1, r: 6, sub: 'blasters · wraps · lemonade' });
  for (const s of (X.SHOP_BRANCHES || [])) add('shop', 'shop:' + s.id, s.name, '🔫', '#ff4fa8', s.front, { major: 1, r: 6, sub: 'blasters · wraps · lemonade' });
  for (const f of (X.FOOD || [])) add('food', 'food:' + f.id, f.name, f.icon, f.fg, f.front, { major: 1, r: 6, sub: `${f.dish} · ${f.heal >= 3 ? 'all hearts' : '+' + f.heal + ' ♥'} · $${f.price} · free water` });
  for (const q of (X.extra ? X.extra() : [])) add('main', q.id, q.name, q.icon, q.col, q.pos, { major: 1, r: 10, sub: q.sub, live: q.live || null }); // nightburn.js + crude.js; live: it moves (Full Throttle), follow it
  if (X.airport.park) add('main', 'airport', 'Airport', '✈️', '#46f1ff', X.airport.park, { major: 1, r: 14, sub: 'fly the plane yourself' });
  add('main', 'bikepark', 'Bike Park', '🚲', '#ffd23f', X.clockPos(4.5, 170), { r: 22, sub: 'Gravity Optional ramps' });
  add('main', 'walkin', 'Walk-in Camping', '⛺', '#d8c9a8', X.clockPos(6.25, X.WALKIN.lanes[0]), { r: 20, sub: 'tents open · please knock' });
  if (RG.outpostSpot) add('main', 'outpost', 'Ranger Outpost', '⭐', '#c9b57c', RG.outpostSpot, { major: 1, r: 12, sub: '4:20 & Aether' });
  for (const c of X.soundCamps) add('music', 'sc:' + c.name, c.name.replace(/^the /, 'The '), c.club ? '🪩' : '🎵', '#9b6bff', c.club ? { x: c.pos.x + c.s * 18, z: c.pos.z + c.c * 18 } : c.pos, { major: 1, r: c.club ? 6 : 16, sub: c.club ? c.sub : c.bus ? 'sunrise sets' : 'dance camp · nights' });
  for (const k in GIVERS) { const gv = GIVERS[k], info = JOB_INFO[gv.job] || {}; add('jobs', 'job:' + k, info.title || gv.name, '💼', '#ffb35a', gv.pos, { r: 5, sub: gv.name.replace(/^the /, 'The ') }); }
  for (const m of (X.masters.pieces || [])) add('art', 'art:' + m.def.title, m.def.title, '🖼️', (X.ARTIST_COL || {})[m.def.artist] || '#fff', m.pos, { r: (m.r || 4) + 4, small: 1, sub: (X.ARTIST_NAME || {})[m.def.artist] || 'art' });
  X.pads.forEach((p, i) => add('fun', 'pad' + i, 'Launch pad', '🚀', '#46f1ff', p.pos, { r: 4, small: 1, sub: 'step on it' }));
  RG.racks.forEach((k, i) => add('hide', 'rack' + i, 'Costume closet', '👗', '#ff8fcf', k.pos, { r: 4, small: 1, sub: 'new look, lose a star' }));
  RG.hides.forEach((h, i) => add('hide', 'potty' + i, 'Porta-potty', '🚽', '#2c6fd1', h.pos, { r: 4, small: 1, sub: 'hide from the Rangers' }));
  // every art car by its number (the numpad / number-row finder uses the same numbers); they drive, so the GPS follows the car itself
  if (X.artCarList) for (const c of X.artCarList()) add('cars', 'car:' + c.n, `#${c.n} ${c.name}`, c.icon, c.col, c.pos, { r: 8, small: 1, live: c.pos, sub: c.sub });
  if (X.BIG) L.push(...X.BIG.mapPlaces());
  G.listAt = performance.now(); return (G.list = L);
}
const CATS = [['main', 'Places'], ['cars', 'Art cars'], ['deep', 'Deep Playa'], ['giant', 'Giant City'], ['rail', 'Dust Rail'], ['shop', 'Shops'], ['food', 'Food'], ['jobs', 'Side jobs'], ['music', 'Music'], ['art', 'Art'], ['fun', 'Launch pads'], ['hide', 'Hideouts']];

// zoomed out: only the landmarks, so the map stays readable
const tooFar = (p, z) => p !== G.hover && (p.small && z < .7 || !p.big && p.cat !== 'main' && z < .34);

// ================= setting a destination =================
export function go(p) {
  if (!p || !p.pos) return;
  G.dest = { name: p.name, icon: p.icon || '📍', col: p.col || ROUTE, pos: { x: p.pos.x, z: p.pos.z }, r: p.r || 8, id: p.id || null, sub: p.sub || '', live: p.live || null };
  if (p.cat === 'cars' && X.pickCar) X.pickCar(+p.id.slice(4)); // and it blinks on the map, like the numpad finder
  G.endKey = null; G.recalc = 0; computeRoute();
  const d = G.total; X.toast(`GPS: ${G.dest.name}${d > 0 ? `, ${fmtDist(d)} away` : ''}. Follow the blue line.`);
  renderPanel();
}
export function stop(quiet) { G.dest = null; G.pieces = []; G.legs = []; G.total = 0; if (G.ribbon) G.ribbon.visible = false; if (G.beacon) G.beacon.visible = false; if (G.hud) G.hud.hidden = true; if (!quiet) X.toast('GPS off.'); renderPanel(); }
export const dest = () => G.dest;
const fmtDist = d => d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`;
function airborne() { const P = X.P; return P.flying || P.sky || P.ride; }
function computeRoute() {
  if (!G.dest) return;
  if (G.dest.live) { G.dest.pos.x = G.dest.live.x; G.dest.pos.z = G.dest.live.z; } // an art car keeps driving
  const f = X.focusPos(), S = { x: f.x, z: f.z }, E = G.dest.pos;
  let pieces = airborne() ? [{ pts: [S, E], name: 'the sky', kind: 'sky' }] : findRoute(S, E);
  if (!pieces) pieces = [{ pts: [S, E], name: 'the open playa', kind: 'playa' }];
  G.pieces = pieces; G.legs = toLegs(pieces); G.total = G.legs.reduce((s, l) => s + l.len, 0);
  updateRibbon();
}

// ================= in the world: the chevron path and a beacon =================
function chevronTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(61,155,255,.55)'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(12, 46); g.lineTo(32, 18); g.lineTo(52, 46); g.lineTo(41, 46); g.lineTo(32, 33); g.lineTo(23, 46); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 0, 5, 64); g.fillRect(59, 0, 5, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const RIB_MAX = 400;
function buildRibbon() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RIB_MAX * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(RIB_MAX * 2 * 2), 2).setUsage(THREE.DynamicDrawUsage));
  const idx = []; for (let i = 0; i < RIB_MAX - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } geo.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: chevronTex(), transparent: true, opacity: .92, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  G.ribbon = new THREE.Mesh(geo, m); G.ribbon.frustumCulled = false; G.ribbon.renderOrder = 3; G.ribbon.visible = false; X.scene.add(G.ribbon);
  G.beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 260, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(ROUTE).multiplyScalar(1.6), transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  G.beacon.position.y = 130; G.beacon.visible = false; X.scene.add(G.beacon);
}
function updateRibbon() {
  const R = G.ribbon; if (!R) return;
  // resample the route every 2 m for the first 300 m
  const pts = []; let acc = 0, carry = 1.2;
  outer: for (const lg of G.legs) for (let i = 1; i < lg.pts.length; i++) {
    const a = lg.pts[i - 1], b = lg.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < .001) continue;
    let s = carry; for (; s <= L; s += 2) { pts.push({ x: a.x + (b.x - a.x) * s / L, z: a.z + (b.z - a.z) * s / L, u: acc + s }); if (pts.length >= RIB_MAX || acc + s > 300) break outer; }
    carry = s - L; acc += L;
  }
  const n = pts.length; if (n < 2) { R.visible = false; return; }
  const pos = R.geometry.attributes.position.array, uv = R.geometry.attributes.uv.array, w = airborne() ? 2.2 : 1.1;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const p = pts[i], y = (X.groundHeight ? X.groundHeight(p.x, p.z) : 0) + .1, nx = -dz * w, nz = dx * w;
    pos.set([p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz], i * 6);
    const v = p.u / 2.4; uv.set([0, v, 1, v], i * 4);
  }
  R.geometry.setDrawRange(0, (n - 1) * 6); R.geometry.attributes.position.needsUpdate = true; R.geometry.attributes.uv.needsUpdate = true; R.visible = true;
}

// ================= every frame =================
export function update(dt) {
  if (!G.dest) return;
  const f = X.focusPos(), D = G.dest, d = Math.hypot(D.pos.x - f.x, D.pos.z - f.z);
  if (d < D.r + (X.P.vehicle ? 4 : 0) && !airborne()) { X.toast(`You made it: ${D.name}! GPS off.`); if (X.sfx && X.sfx.chime) X.sfx.chime(); stop(true); return; }
  G.recalc -= dt; if (G.recalc <= 0) { G.recalc = .5; computeRoute(); }
  if (G.ribbon && G.ribbon.visible) G.ribbon.material.map.offset.y -= dt * .9;
  // beacon over the destination, fading out as you get close (like the quest beacons)
  const B = G.beacon; B.visible = true; B.position.x = D.pos.x; B.position.z = D.pos.z;
  const cp = X.camera.position, kf = clamp((Math.hypot(cp.x - D.pos.x, cp.z - D.pos.z) - 8) / 50, 0, 1); B.material.opacity = (.16 + X.night * .26) * kf; B.visible = kf > 0;
  hud(f);
}
function hud(f) {
  if (!G.hud) return;
  const legs = G.legs, D = G.dest, jail = $('#jail'); if (!legs.length || (jail && !jail.hidden)) { G.hud.hidden = true; return; } // the jail countdown owns the top of the screen
  // the arrow points at the route about 14 m ahead, relative to where the camera looks
  let look = legs[legs.length - 1].pts[legs[legs.length - 1].pts.length - 1], acc = 0;
  outer: for (const lg of legs) for (let i = 1; i < lg.pts.length; i++) { const a = lg.pts[i - 1], b = lg.pts[i]; acc += Math.hypot(b.x - a.x, b.z - a.z); if (acc > 14) { look = b; break outer; } }
  const yaw = X.camYaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), vx = look.x - f.x, vz = look.z - f.z;
  const ang = Math.atan2(fx * vz - fz * vx, fx * vx + fz * vz);
  let main, sub;
  const first = legs[0], next = legs[1];
  if (airborne()) { main = `Fly to ${D.name}`; sub = fmtDist(G.total); }
  else if (!next) { main = `${D.name} is straight ahead`; sub = fmtDist(G.total); }
  else {
    const t = turnBetween(first, next), last = next === legs[legs.length - 1] && next.kind === 'off';
    if (last) main = `${D.name} is on your ${t > 0 ? 'right' : 'left'}`;
    else if (next.kind === 'playa') main = `Head out onto the open playa`;
    else main = `${Math.abs(t) < .5 ? 'Keep going onto' : Math.abs(t) < 1.1 ? `Bear ${t > 0 ? 'right' : 'left'} onto` : Math.abs(t) > 2.7 ? 'Turn around onto' : `Turn ${t > 0 ? 'right' : 'left'} onto`} ${next.kind === 'off' ? 'the path between the camps' : next.name}`;
    sub = `in ${fmtDist(first.len)} · ${D.name} ${fmtDist(G.total)}`;
  }
  G.hud.hidden = false;
  const arr = G.hud.querySelector('.ga'); arr.style.transform = `rotate(${ang}rad)`;
  const b = G.hud.querySelector('b'), s = G.hud.querySelector('span');
  if (b.textContent !== main) b.textContent = main; if (s.textContent !== sub) s.textContent = sub;
}
function turnBetween(a, b) { // signed angle (+ = right) where leg a meets leg b, measured ~8 m either side
  const pa = a.pts, pb = b.pts, J = pa[pa.length - 1];
  const back = walk(pa.slice().reverse(), 8), fwd = walk(pb, 8);
  const d1x = J.x - back.x, d1z = J.z - back.z, d2x = fwd.x - J.x, d2z = fwd.z - J.z;
  return Math.atan2(d1x * d2z - d1z * d2x, d1x * d2x + d1z * d2z);
}
function walk(pts, dist) { let acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (acc + L >= dist) { const t = (dist - acc) / L; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; } acc += L; } return pts[pts.length - 1]; }

// ================= drawing on the minimap and the big map =================
const iconCache = new Map();
// a place on the map: its painted sticker on a cream coin with an ink rim, the ring in the colour of the place; the destination is a pin
function iconImg(icon, col, px, pin) {
  const n = X.night > .5, key = icon + col + px + (pin ? 'p' : '') + (n ? 'n' : ''); let c = iconCache.get(key); if (c) return c;
  const pic = IC.has(icon) ? IC.image(icon, col) : undefined, has = pic !== undefined;
  const pad = Math.ceil(px * .16), w = px + pad * 2, h = pin ? Math.round(px * 1.45) + pad * 2 : w;
  c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const cx = w / 2, cy = pad + px / 2, r = px / 2, ink = n ? '#0b0c30' : '#3b1733';
  g.shadowColor = n ? 'rgba(4,4,24,.7)' : 'rgba(59,23,51,.45)'; g.shadowBlur = pad * .8; g.shadowOffsetY = pad * .4; g.lineJoin = 'round';
  if (pin) { g.beginPath(); g.arc(cx, cy, r, Math.PI * .8, Math.PI * .2); g.lineTo(cx, pad + px * 1.42); g.closePath(); g.fillStyle = ROUTE; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = Math.max(1.5, px * .07); g.strokeStyle = ink; g.stroke(); g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(cx, cy, r * .78, 0, TAU); g.fill(); }
  else { g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r - Math.max(1, px * .055), 0, TAU); g.fill(); g.fillStyle = n ? '#fff3dc' : '#fffaf0'; g.beginPath(); g.arc(cx, cy, r - Math.max(2.4, px * .15), 0, TAU); g.fill(); }
  if (pic) { const q = px * (pin ? .66 : .8); g.imageSmoothingQuality = 'high'; g.drawImage(pic, cx - q / 2, cy - q / 2, q, q); }
  else if (!has) { g.font = `${Math.round(px * (pin ? .5 : .56))}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3b1733'; g.fillText(icon, cx, cy + px * .04); }
  c.anchorY = pin ? h - pad : h / 2; if (pic || !has) iconCache.set(key, c); return c; // a sticker that is still being decoded is asked for again next time
}
// the painted sheet under everything: game.js calls it with its world transform set; tents = the canvas with every tent and shop
export function drawBase(ctx, tents, S, k, cx, cz, big) { if (!big) { ART.mini(ctx, tents, S, k, cx, cz); return; } ART.base(ctx, tents, S, k, cx, cz, big); { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ART.letters(ctx, S, k, cx, cz); ctx.restore(); } }
export const carMark = (ctx, p, k, big, col) => ART.car(ctx, p.x, p.z, k, big, col);
// the rim of the minimap: 12 at the top, and the key that opens the big map until the player has used it a few times
let opened = 0; try { opened = +localStorage.getItem('phoenix.mapOpened') || 0; } catch (_) {}
export function drawRim(ctx, S, touch) {
  const n = X.night > .5, badge = (t, x, y, f, bg, fg, w) => { ctx.font = `800 ${f}px Rubik, system-ui, sans-serif`; ctx.fillStyle = bg; ctx.strokeStyle = n ? '#0b0c30' : '#3b1733'; ctx.lineWidth = S * .009; ctx.beginPath(); ctx.roundRect(x - w / 2, y - f * .72, w, f * 1.44, f * .4); ctx.fill(); ctx.stroke(); ctx.fillStyle = fg; ctx.fillText(t, x, y + f * .06); };
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  badge('12', S / 2, S * .068, S * .075, n ? '#2f3577' : '#fff8e6', n ? '#ffeed0' : '#3b1733', S * .135);
  if (!touch && opened < 5) { badge('M', S * .39, S * .925, S * .08, '#ffb35a', '#3b1733', S * .12); badge('Map', S * .57, S * .925, S * .08, n ? '#2f3577' : '#fff8e6', n ? '#ffeed0' : '#3b1733', S * .2); }
  ctx.restore();
}
let lastXf = null; // the transform used for the last big-map frame, for clicks and hovers
export function view() { return G.view; }
export function drawMap(ctx, S, k, cx, cz, big) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  lastXf = big ? { S, k, cx, cz, dpr } : null;
  // the route, in world space (the caller's transform)
  if (G.dest && G.legs.length) {
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    for (const [col, w] of [['#12305e', 8.5], ['#fff8e6', 6.4], ['#1f86f2', 4]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w * dpr / k; ctx.beginPath(); let first = true;
      for (const lg of G.legs) for (const p of lg.pts) { if (first) { ctx.moveTo(p.x, p.z); first = false; } else ctx.lineTo(p.x, p.z); }
      ctx.stroke();
    }
    ctx.restore();
  }
  // icons, in screen space (the clip stays)
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const sx = x => S / 2 + (x - cx) * k, sz = z => S / 2 + (z - cz) * k;
  const zoomed = k / dpr;
  for (const p of places()) {
    if (big && G.hidden.has(p.cat)) continue;
    if (!big && !p.major) continue;
    if (big && tooFar(p, zoomed)) continue;
    if (G.dest && G.dest.id === p.id) continue;
    const x = sx(p.pos.x), y = sz(p.pos.z); if (x < -20 || y < -20 || x > S + 20 || y > S + 20) continue;
    const px = Math.round((big ? (p.small ? 20 : p.major ? 30 : 25) : 18) * dpr * (big ? Math.max(.62, Math.min(1, S / dpr / 700)) : 1) * (G.hover === p ? 1.25 : 1));
    const im = iconImg(p.icon, p.col, px, false); ctx.drawImage(im, x - im.width / 2, y - im.anchorY);
  }
  if (G.dest) { // the destination pin; on the minimap it sticks to the rim when it's out of view
    let x = sx(G.dest.pos.x), y = sz(G.dest.pos.z);
    if (!big) { const dx = x - S / 2, dy = y - S / 2, dl = Math.hypot(dx, dy), lim = S / 2 * .84; if (dl > lim) { x = S / 2 + dx / dl * lim; y = S / 2 + dy / dl * lim; } }
    const im = iconImg(G.dest.icon, G.dest.col, Math.round((big ? 36 : 22) * dpr), true);
    const bob = Math.sin(performance.now() * .005) * 2 * dpr; ctx.drawImage(im, x - im.width / 2, y - im.anchorY + bob);
  }
  ctx.restore();
}
export function drawTop(ctx, S, big) {
  if (!big || !G.hover || !lastXf) return;
  const { k, cx, cz, dpr } = lastXf, p = G.hover, f = X.focusPos();
  const x = S / 2 + (p.pos.x - cx) * k, y = S / 2 + (p.pos.z - cz) * k - 22 * dpr;
  const d = Math.hypot(p.pos.x - f.x, p.pos.z - f.z);
  const l1 = p.name, l2 = `${p.sub ? p.sub + ' · ' : ''}${fmtDist(d)} · ${G.dest && G.dest.id === p.id ? 'click to stop' : 'click for directions'}`;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `700 ${Math.round(14 * dpr)}px Rubik, system-ui, sans-serif`; const w1 = ctx.measureText(l1).width;
  ctx.font = `500 ${Math.round(12 * dpr)}px Rubik, system-ui, sans-serif`; const w2 = ctx.measureText(l2).width;
  const w = Math.max(w1, w2) + 20 * dpr, h = 44 * dpr; let bx = clamp(x - w / 2, 6 * dpr, S - w - 6 * dpr), by = y - h - 6 * dpr; if (by < 6 * dpr) by = y + 50 * dpr;
  const n = X.night > .5; ctx.shadowColor = 'rgba(30,8,30,.45)'; ctx.shadowBlur = 10 * dpr; ctx.shadowOffsetY = 3 * dpr; ctx.fillStyle = n ? '#2f3577' : '#fff8e6'; ctx.strokeStyle = n ? '#0b0c30' : '#3b1733'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.roundRect(bx, by, w, h, [11 * dpr, 7 * dpr, 12 * dpr, 8 * dpr]); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = n ? '#ffeed0' : '#3b1733'; ctx.font = `700 ${Math.round(14 * dpr)}px Rubik, system-ui, sans-serif`; ctx.fillText(l1, bx + 10 * dpr, by + 7 * dpr);
  ctx.fillStyle = n ? '#c3b9ec' : '#75495f'; ctx.font = `500 ${Math.round(12 * dpr)}px Rubik, system-ui, sans-serif`; ctx.fillText(l2, bx + 10 * dpr, by + 26 * dpr);
  ctx.restore();
}

// ================= the big map: hover, click, drag, zoom, side list =================
let mm = null;
const mmRect = () => mm.getBoundingClientRect();
function toWorld(e) {
  const r = mmRect(), xf = lastXf; if (!xf) return null;
  const px = (e.clientX - r.left) * xf.dpr, py = (e.clientY - r.top) * xf.dpr;
  return { x: xf.cx + (px - xf.S / 2) / xf.k, z: xf.cz + (py - xf.S / 2) / xf.k, px, py };
}
function hit(e) {
  const w = toWorld(e); if (!w) return null; const { S, k, cx, cz, dpr } = lastXf; let best = null, bd = 16 * dpr;
  for (const p of places()) {
    if (G.hidden.has(p.cat) || tooFar(p, k / dpr)) continue;
    const x = S / 2 + (p.pos.x - cx) * k, y = S / 2 + (p.pos.z - cz) * k, d = Math.hypot(x - w.px, y - w.py); if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function zoomAt(e, factor) {
  const V = G.view, w = e && toWorld(e), nr = clamp(V.r * factor, 120, 1800);
  if (w && lastXf) { const S = lastXf.S, k2 = (S / 2) / nr; V.x = w.x - (w.px - S / 2) / k2; V.z = w.z - (w.py - S / 2) / k2; }
  V.r = nr;
}
function bindMap() {
  mm = $('#mm');
  mm.addEventListener('pointerdown', e => { if (!X.state.mapOpen) return; e.preventDefault(); mm.setPointerCapture(e.pointerId); G.drag = { x: e.clientX, y: e.clientY, moved: false }; });
  mm.addEventListener('pointermove', e => {
    if (!X.state.mapOpen) return;
    if (G.drag && e.buttons) {
      const dx = e.clientX - G.drag.x, dy = e.clientY - G.drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) G.drag.moved = true;
      if (G.drag.moved && lastXf) { const s = lastXf.dpr / lastXf.k; G.view.x -= dx * s; G.view.z -= dy * s; G.drag.x = e.clientX; G.drag.y = e.clientY; }
      return;
    }
    G.hover = hit(e); mm.style.cursor = G.hover ? 'pointer' : 'grab';
  });
  mm.addEventListener('pointerup', e => {
    if (!X.state.mapOpen || !G.drag) return; const moved = G.drag.moved; G.drag = null; if (moved) return;
    const p = hit(e);
    if (p) { if (G.dest && G.dest.id === p.id) stop(); else go(p); return; }
    const w = toWorld(e); if (!w) return;
    if (G.dest && !G.dest.id && Math.hypot(G.dest.pos.x - w.x, G.dest.pos.z - w.z) < 18 * lastXf.dpr / lastXf.k) { stop(); return; }
    go({ name: 'your pin', icon: '📍', pos: w, r: 8, sub: X.address ? X.address(w.x, w.z) : '' });
  });
  mm.addEventListener('pointerleave', () => { G.hover = null; });
  mm.addEventListener('wheel', e => { if (!X.state.mapOpen) return; e.preventDefault(); zoomAt(e, Math.exp(e.deltaY * .0015)); }, { passive: false });
  mm.addEventListener('dblclick', e => { if (X.state.mapOpen) zoomAt(e, .6); });
  const dim = $('#mapdim'); if (dim) dim.addEventListener('pointerdown', e => { if (e.target === dim) X.closeMap(); });
  const pan = $('#gpsPanel'); if (!pan) return;
  pan.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; e.preventDefault(); const a = b.dataset.act;
    if (a === 'go') { const p = places().find(q => q.id === b.dataset.id); if (p) { if (G.dest && G.dest.id === p.id) stop(); else go(p); } }
    else if (a === 'quest') { const q = questTarget(); if (q) go(q); }
    else if (a === 'stop') stop();
    else if (a === 'in') zoomAt(null, .7); else if (a === 'out') zoomAt(null, 1.4);
    else if (a === 'me') { const f = X.focusPos(); Object.assign(G.view, { x: f.x, z: f.z, r: Math.min(G.view.r, 260) }); }
    else if (a === 'all') Object.assign(G.view, WHOLE);
    else if (a === 'close') X.closeMap();
    else if (a === 'cat') { const c = b.dataset.cat; G.hidden.has(c) ? G.hidden.delete(c) : G.hidden.add(c); renderPanel(); }
  });
  pan.addEventListener('pointerover', e => { const r = e.target.closest('[data-id]'); G.hover = r ? places().find(q => q.id === r.dataset.id) || null : null; });
  pan.addEventListener('pointerleave', () => { G.hover = null; });
}
function questTarget() {
  const Q = X.QUESTS && X.QUESTS[X.state.quest]; const t = Q && Q.target && Q.target(); if (!t) return null;
  return { id: 'quest', name: Q.title, icon: '⭐', col: '#46f1ff', pos: t, r: 14 };
}
const TOOL = { in: ['Zoom in', 'M12 5V19M5 12H19'], out: ['Zoom out', 'M5 12H19'], me: ['Center on Phoenix', 'M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5M12 6.5a5.5 5.5 0 1 0 .01 0Z'], all: ['Whole city', 'M4 9V4H9M15 4h5V9M20 15v5H15M9 20H4V15'], close: ['Close (M)', 'M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5'] };
const tool = a => `<button data-act="${a}" title="${TOOL[a][0]}" aria-label="${TOOL[a][0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TOOL[a][1]}"/></svg></button>`;
const pic = (i, c) => IC.has(i) ? IC.html(i, c) : i;
function renderPanel() {
  const pan = $('#gpsPanel'); if (!pan || pan.hidden) return;
  const f = X.focusPos(), dist = p => Math.hypot(p.pos.x - f.x, p.pos.z - f.z), D = G.dest, q = questTarget();
  let h = `<div class="gp-head"><b>Map</b><span class="gp-tools">${Object.keys(TOOL).map(tool).join('')}</span></div>`;
  h += D ? `<div class="gp-route"><i>${pic(D.icon, D.col)}</i><div><b>${esc(D.name)}</b><span>${fmtDist(G.total)} by the streets · follow the blue line</span></div><button data-act="stop">Stop</button></div>`
    : `<div class="gp-hint">Click a place on the map or in this list for directions. Click empty map to drop a pin. Scroll to zoom, drag to move.</div>`;
  if (q) h += `<div class="gp-row gp-quest" data-act="quest"><i>${pic('⭐')}</i><span>${esc(q.name)}<small>story goal · ${fmtDist(dist(q))}</small></span></div>`;
  h += `<div class="gp-cats">${CATS.map(([c, n]) => `<button data-act="cat" data-cat="${c}" class="${G.hidden.has(c) ? 'off' : ''}">${n}</button>`).join('')}</div>`;
  const all = places();
  for (const [c, n] of CATS) {
    if (G.hidden.has(c)) continue;
    let list = all.filter(p => p.cat === c).sort((a, b) => dist(a) - dist(b));
    if (!list.length) continue;
    // repeated things (launch pads, porta-potties, closets): only the nearest two of each
    const seen = {}; list = list.filter(p => { const c = list.filter(q => q.name === p.name).length; seen[p.name] = (seen[p.name] || 0) + 1; return c <= 4 || seen[p.name] <= 2; });
    h += `<h6>${n}</h6>` + list.map(p => `<div class="gp-row${D && D.id === p.id ? ' on' : ''}" data-act="go" data-id="${esc(p.id)}"><i style="--c:${p.col}">${pic(p.icon, p.col)}</i><span>${esc(p.name)}<small>${esc(p.sub || '')}</small></span><em>${fmtDist(dist(p))}</em></div>`).join('');
  }
  const st = pan.scrollTop; pan.innerHTML = h; pan.scrollTop = st; shownFor = panelKey();
}
// while the map stays open only the distances change: written into the rows that are there (building 200 rows of drawings again took a whole frame)
let shownFor = '';
const panelKey = () => { const q = questTarget(); return (G.dest ? G.dest.id + G.dest.name : '') + '|' + (q ? q.name : '') + '|' + places().length; };
function refreshPanel() {
  const pan = $('#gpsPanel'); if (!pan || pan.hidden) return; if (panelKey() !== shownFor) { renderPanel(); return; }
  const f = X.focusPos(), by = new Map(places().map(p => [p.id, p])), put = (el, s) => { if (el && el.textContent !== s) el.textContent = s; }, dist = p => fmtDist(Math.hypot(p.pos.x - f.x, p.pos.z - f.z));
  for (const r of pan.querySelectorAll('.gp-row[data-id]')) { const p = by.get(r.dataset.id); if (p) put(r.lastElementChild, dist(p)); }
  const q = questTarget(); if (q) put(pan.querySelector('.gp-quest small'), `story goal · ${dist(q)}`); if (G.dest) put(pan.querySelector('.gp-route span'), `${fmtDist(G.total)} by the streets · follow the blue line`);
}
export function onMap(open) {
  const pan = $('#gpsPanel'), dim = $('#mapdim');
  if (pan) pan.hidden = !open; if (dim) dim.hidden = !open;
  mm.style.pointerEvents = open ? 'auto' : ''; mm.style.cursor = open ? 'grab' : '';
  G.hover = null; G.drag = null;
  if (open) { try { localStorage.setItem('phoenix.mapOpened', ++opened); } catch (_) {}
    const f = X.focusPos(); Object.assign(G.view, DEFAULT_VIEW); if (Math.hypot(f.x - G.view.x, f.z - G.view.z) > G.view.r * .8) { G.view.x = f.x; G.view.z = f.z; } G.list = null; renderPanel(); }
}

export function initGPS(ctx) {
  X = ctx; buildGraph(); buildRibbon(); bindMap();
  ART.init(ctx); G.hud = $('#gps');
  setTimeout(ART.warm, 0);
  setInterval(() => { if (X.state.mapOpen) refreshPanel(); }, 1500);
}
// for tests
export const _dbg = { G, nodes, edges, blocked, findRoute, toLegs, places, links, get frontier() { return frontier; } };
