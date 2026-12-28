// gfx/carkit.js — the cars: five short, round, toy-like bodies made in code (no files to load). Front at +Z, wheels on the ground.
//   make(type, { color, bare, seed })   'sedan' 4.7 m, 'suv' 4.9, 'van' 5.2, 'truck' 5.4, 'delivery' 7.4 (the camper)
//   color: one paint for the whole body; bare: no luggage, no awning (cars somebody drives). group.userData.paint = the painted mesh,
//   with a second set of texture coordinates in metres for the wraps from the shop.
// The first child is a Group: game.js looks at that to turn a parked car along its plot.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { Shape, rng, hash, frame, on, TAU } from './shapes.js?v=1';

let H = null; export const init = h => { H = h; };
const MC = new Map(), std = (c, fam, o) => { const k = [c, fam, o.roughness, o.metalness].join(); let m = MC.get(k); if (!m) { MC.set(k, m = new THREE.MeshStandardMaterial(Object.assign({ color: c }, o))); m.userData.fam = fam; } return m; };
const gloss = c => std(c, 3, { roughness: .3, metalness: .1 }), plain = c => std(c, 6, { roughness: .85, metalness: 0 }), steel = c => std(c, 4, { roughness: .4, metalness: .7 }), soft = c => std(c, 5, { roughness: .85, metalness: 0 }), sail = c => { const m = std(c, 1, { roughness: .95, metalness: 0 }); m.side = THREE.DoubleSide; return m; };
const GLASS = 0x2b3352, SKY = 0x7fa6c9, TIRE = 0x2a2228, DUST = 0xcbb08a, CREAM = 0xf8ecd4;
const PAINT = { sedan: [0xff6b8a, 0x2fb6a8, 0xffc23d, 0x4a86e0], suv: [0x3f8f5f, 0xf28a2e, 0x3a78c2, 0xd84a3a], van: [0x1fa6b8, 0xff7a3c, 0x8a5cd6, 0x57b05a], truck: [0xd8483a, 0x2f6fc0, 0xf0a52a, 0x2f9a86], delivery: [0xf2e3c2, 0xf5ead6, 0xdff0ea, 0xf6dcc8] };
const ACC = [0xff5a9e, 0x18b3c4, 0xffb52e, 0xff6b35, 0x8a5cff, 0x2fbf8a, 0xe03a4a];

// a body: a side view [[z, y], ...] made W wide, its edges rounded by b; lean(y): how far the sides lean in at that height
function hull(s, m, P, W, b, lean = () => 0) {
  let A = 0, cz = 0, cy = 0; const n = P.length; for (let i = 0; i < n; i++) { const [z, y] = P[i], [q, r] = P[(i + 1) % n], k = z * r - q * y; A += k; cz += (z + q) * k; cy += (y + r) * k; } cz /= 3 * A; cy /= 3 * A; if (A < 0) P = [...P].reverse();   // the side view runs against the clock, seen from the left
  const E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }), N = P.map((_, i) => { const a = E[(i + n - 1) % n], c = E[i], l = Math.hypot(a[0] + c[0], a[1] + c[1]) || 1; return [(a[0] + c[0]) / l, (a[1] + c[1]) / l]; });
  const U = [], C = [], w = y => W / 2 - lean(y);
  for (const e of [-1, 1]) { U.push(P.map(([z, y], i) => s.vert(m, [e * (w(y) - b), y, z], [e * .25, N[i][1], N[i][0]]))); C.push(P.map(([z, y], i) => { const Y = y - N[i][1] * b, Z = z - N[i][0] * b; return s.vert(m, [e * w(Y), Y, Z], [e, N[i][1] * .3, N[i][0] * .3]); })); }
  const quad = (a, c, d, f, k) => { if (k) { s.face(m, a, c, d); s.face(m, a, d, f); } else { s.face(m, a, d, c); s.face(m, a, f, d); } };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(U[0][i], U[0][j], U[1][j], U[1][i], false); quad(U[1][i], U[1][j], C[1][j], C[1][i], false); quad(U[0][i], U[0][j], C[0][j], C[0][i], true); }
  for (const e of [0, 1]) { const c = s.vert(m, [(e ? 1 : -1) * w(cy), cy, cz], [e ? 1 : -1, 0, 0]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; e ? s.face(m, c, C[1][j], C[1][i]) : s.face(m, c, C[0][i], C[0][j]); } }
}
function wheels(s, W, zs, r, hub, arch) {
  const t = plain(TIRE); for (const z of zs) for (const e of [-1, 1]) { const x = e * (W / 2 - .1), a = [x - e * .16, r, z], b = [x + e * .14, r, z]; s.bar(t, a, b, r, r, 10, 1); s.bar(hub, [x + e * .13, r, z], [x + e * .19, r, z], r * .58, r * .42, 8, 1);
    if (arch) { const F = frame(e * (W / 2), 0, z, e * TAU / 4), Q = []; for (let i = 0; i <= 6; i++) { const k = i / 6 * Math.PI; Q.push(on(F, Math.cos(k) * r * 1.22, r + Math.sin(k) * r * 1.16, .02)); } s.bend(arch, Q, .085, 4); s.poly(t, F, Array.from({ length: 7 }, (_, i) => [Math.cos(i / 6 * Math.PI) * r * 1.2, r + Math.sin(i / 6 * Math.PI) * r * 1.12]), .012); } }
}
// a window with a streak of sky across it
const pane = (s, F, P, d = .015) => { s.poly(std(GLASS, 3, { roughness: .2, metalness: .1 }), F, P, d); if (P.length !== 4) return; const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [a, b, c, e] = P; s.poly(std(SKY, 3, { roughness: .2, metalness: .1 }), F, [L(a, b, .18), L(a, b, .36), L(e, c, .62), L(e, c, .44)], d + .008); };
// a sloped board: from (z0, y0) up to (z1, y1), looking forward (f = 1) or back
const slope = (z0, y0, z1, y1, f) => { const l = Math.hypot(z1 - z0, y1 - y0), v = [0, (y1 - y0) / l, (z1 - z0) / l]; return { F: { o: [0, y0, z0], u: [f, 0, 0], v, n: f > 0 ? [0, -v[2], v[1]] : [0, v[2], -v[1]] }, l }; };
const glassOn = (s, z0, y0, z1, y1, f, w0, w1, d = .02) => { const { F, l } = slope(z0, y0, z1, y1, f); pane(s, F, [[-w0, .06], [w0, .06], [w1, l - .06], [-w1, l - .06]], d); };
const side = (e, W) => frame(e * W / 2, 0, 0, e * TAU / 4);   // the board on one flank: u runs to -Z on the right side (e = 1), to +Z on the left
const U = (e, z) => e > 0 ? -z : z, sidePane = (s, e, W, z0, z1, y0, y1, k0 = 0, k1 = 0, d) => { const a = U(e, z0), b = U(e, z1), c = U(e, z1 - k1), g = U(e, z0 + k0), F = side(e, W); pane(s, F, e > 0 ? [[b, y0], [a, y0], [g, y1], [c, y1]] : [[a, y0], [b, y0], [c, y1], [g, y1]], d); }, band = (s, m, e, W, z0, z1, y0, y1, d) => { const a = U(e, z0), b = U(e, z1); s.rect(m, side(e, W), Math.min(a, b), y0, Math.max(a, b), y1, d); };
function lights(s, W, zf, zb, y, r = .17, big = 1) {
  const F = frame(0, 0, zf), B = frame(0, 0, zb, Math.PI), c = steel(0xe8e4dc); for (const e of [-1, 1]) { s.bar(c, [e * W * .34, y, zf - .1], [e * W * .34, y, zf + .05], r * 1.25, r * 1.2, 8, 1); s.disc(H.neon(0xfff0c8, 1), F, e * W * .34, y, r, .06, 8); s.box(H.neon(0xff3b30, 1), .22 * big, .3 * big, .08, e * W * .4, y, zb, 0); }
  s.rect(plain(CREAM), B, -.26, y - .32, .26, y - .12, .1);
}
const bumper = (s, m, W, z, y = .42) => { s.box(m, W * .98, .2, .2, 0, y, z, .06); };
function rack(s, f, W, z0, z1, y, h, load, m = steel(0x4a3a34)) {
  for (const e of [-1, 1]) { f.bar(m, [e * W, y, z0], [e * W, y, z1], .035, .035, 4, 2); for (const z of [z0 + .15, z1 - .15]) f.bar(m, [e * W, y - .16, z], [e * W, y, z], .03, .03, 4); } const n = Math.max(2, Math.round((z1 - z0) / .7)); for (let i = 0; i <= n; i++) f.bar(m, [-W, y, z0 + (z1 - z0) * i / n], [W, y, z0 + (z1 - z0) * i / n], .025, .025, 4); if (!load) return;
  const of = a => a[Math.floor(h() * a.length) % a.length], d = z1 - z0; f.box(soft(of(ACC)), W * 1.1, .42, d * .34, -W * .3, y + .24, z0 + d * .24, .1, .08); f.box(plain(0x9a6a3e), W * .8, .5, d * .26, W * .35, y + .28, z0 + d * .6, .05, -.1); f.bar(soft(of(ACC)), [-W * .85, y + .2, z0 + d * .85], [W * .75, y + .2, z0 + d * .82], .19, .19, 8, 2); f.bar(soft(CREAM), [-W * .5, y + .2, z0 + d * .85], [-W * .42, y + .2, z0 + d * .85], .2, .2, 8);
}
export function bike(f, x, y, z, ry, c) { f.at(x, y, z, ry); const t = plain(TIRE), m = gloss(c), a = [0, .36, -.55], b = [0, .36, .55]; for (const w of [a, b]) f.bend(t, Array.from({ length: 10 }, (_, i) => [0, w[1] + Math.sin(i / 10 * TAU) * .34, w[2] + Math.cos(i / 10 * TAU) * .34]), .045, 4, true); const p = [0, .4, -.05], q = [0, .84, -.2], h = [0, .88, .38]; for (const [i, j] of [[a, p], [a, q], [p, q], [q, h], [p, h], [h, b]]) f.bar(m, i, j, .04, .04, 4); f.box(plain(0x3a2a2a), .18, .09, .3, 0, .95, -.22, 0); f.bar(steel(0xd8dce0), [-.28, 1.06, .34], [.28, 1.06, .34], .03, .03, 4); f.at(); }
function awning(s, f, W, z0, z1, y, e, c1, c2) { const n = 6, x = e * W / 2, X = x + e * 1.9; for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, m = sail(i % 2 ? c2 : c1), q = [[x, y, a], [x, y, b], [X, y - .42, b], [X, y - .42, a]]; s.quad(m, ...(e > 0 ? [q[1], q[0], q[3], q[2]] : q)); f.tri(m, [X, y - .42, a], [X, y - .68, (a + b) / 2], [X, y - .42, b]); } for (const z of [z0 + .1, z1 - .1]) f.bar(plain(0x9a6a3e), [X - e * .05, 0, z], [X - e * .05, y - .42, z], .05, .045, 5); }

const BODY = {
  sedan(s, f, c, h, o) {
    const W = 2.0, m = gloss(c), t = gloss(o.color ? c : CREAM); hull(s, m, [[-2.2, .34], [-2.3, .7], [-2.05, 1.0], [-1.2, 1.12], [.9, 1.12], [1.8, 1.0], [2.25, .74], [2.25, .34]], W, .16);
    hull(s, t, [[-1.65, 1.0], [-1.25, 1.52], [-.75, 1.72], [.15, 1.72], [.55, 1.55], [1.05, 1.0]], W - .14, .14, y => Math.max(0, y - 1.05) * .28);
    glassOn(s, 1.05, 1.1, .5, 1.62, 1, .72, .6, .03); glassOn(s, -1.62, 1.1, -1.2, 1.58, -1, .68, .56, .03); for (const e of [-1, 1]) { lean(s, e, W - .14, .17, () => { sidePane(s, e, 0, -.28, .68, 1.14, 1.56, 0, .3); sidePane(s, e, 0, -1.28, -.4, 1.14, 1.56, .28, 0); }); band(s, gloss(o.color ? c : mix(c, 0xffffff, .35)), e, W, -1.9, 2.0, .62, .7, .015); band(s, plain(DUST), e, W, -1.05, 1.0, .36, .46, .012); f.box(steel(0xe8e4dc), .04, .05, .2, e * (W / 2 + .02), .92, -.1); }
    bumper(s, steel(0xd8d2c8), W, 2.3); bumper(s, steel(0xd8d2c8), W, -2.3); lights(s, W, 2.2, -2.24, .78); wheels(s, W, [-1.42, 1.42], .4, steel(0xe8e4dc), m); if (!o.bare) rack(s, f, .68, -1.0, .3, 1.88, h, 1);
  },
  suv(s, f, c, h, o) {
    const W = 2.1, m = gloss(c), t = gloss(o.color ? c : CREAM); hull(s, m, [[-2.2, .5], [-2.25, 1.0], [-2.15, 1.2], [1.95, 1.2], [2.25, 1.05], [2.25, .5]], W, .13);
    hull(s, t, [[-2.12, 1.15], [-2.05, 1.95], [-1.85, 2.08], [.45, 2.08], [.72, 1.95], [1.02, 1.15]], W - .12, .11, y => Math.max(0, y - 1.2) * .1);
    glassOn(s, 1.03, 1.24, .72, 1.95, 1, .84, .8); glassOn(s, -2.14, 1.3, -2.08, 1.86, -1, .7, .66, .03); for (const e of [-1, 1]) { lean(s, e, W - .12, .1, () => { sidePane(s, e, 0, -.05, .78, 1.28, 1.88, 0, .22); sidePane(s, e, 0, -1.02, -.2, 1.28, 1.88); sidePane(s, e, 0, -1.9, -1.17, 1.28, 1.88); }); band(s, plain(DUST), e, W, -1.0, .95, .52, .66, .012); s.box(plain(0x4a3a40), .22, .1, 1.5, e * (W / 2 + .06), .5, 0, .03); }
    s.box(plain(0x4a3a40), W * .62, .34, .08, 0, .92, 2.24, .03); bumper(s, plain(0x4a3a40), W, 2.36, .56); bumper(s, plain(0x4a3a40), W, -2.32, .56); lights(s, W, 2.22, -2.24, .94, .18); s.bar(plain(TIRE), [0, 1.18, -2.2], [0, 1.18, -2.48], .42, .42, 10, 1); s.bar(t, [0, 1.18, -2.48], [0, 1.18, -2.52], .26, .22, 8, 1); wheels(s, W, [-1.42, 1.42], .47, t, plain(0x4a3a40)); if (!o.bare) rack(s, f, .8, -1.8, .3, 2.26, h, 1);
  },
  van(s, f, c, h, o) {
    const W = 2.1, m = gloss(c), t = gloss(o.color ? c : CREAM), L = y => Math.max(0, y - 1.1) * .13; hull(s, m, [[-2.5, .36], [-2.58, .7], [-2.55, 1.2], [2.42, 1.2], [2.56, .85], [2.5, .36]], W, .15);
    hull(s, t, [[-2.55, 1.12], [-2.42, 1.9], [-2.15, 2.16], [1.55, 2.16], [1.86, 1.96], [2.4, 1.12]], W, .15, L);
    glassOn(s, 2.36, 1.24, 1.9, 1.96, 1, .86, .76, .03); s.rect(t, slope(2.36, 1.24, 1.9, 1.96, 1).F, -.035, .05, .035, .85, .045); glassOn(s, -2.52, 1.3, -2.44, 1.86, -1, .66, .6, .03); const cur = soft(mix(ACC[Math.floor(h() * 7) % 7], 0xffffff, .3));
    for (const e of [-1, 1]) { lean(s, e, W, .13, () => { for (const [a, b] of [[-2.15, -1.3], [-1.15, -.3], [-.15, .75]]) { sidePane(s, e, 0, a, b, 1.3, 1.86); for (const [p, q] of [[a, a + .2], [b - .2, b]]) band(s, cur, e, 0, p, q, 1.3, 1.86, .03); } sidePane(s, e, 0, .92, 1.75, 1.3, 1.86, 0, .24); }, 1.1); band(s, t, e, W, -2.4, 2.35, 1.08, 1.17, .014); band(s, plain(DUST), e, W, -1.1, 1.05, .38, .52, .012); for (const z of [.82, -.22]) band(s, plain(mix(c, 0x1a1030, .4)), e, W, z - .015, z + .015, .5, 1.06, .014); f.box(steel(0xe8e4dc), .05, .05, .2, e * (W / 2 + .03), .98, .6); }
    const F = frame(0, 0, 2.5); s.disc(t, F, 0, .92, .24, .07, 10); s.disc(m, F, 0, .92, .15, .08, 5); bumper(s, t, W, 2.62); bumper(s, t, W, -2.62); lights(s, W, 2.5, -2.56, .82, .19); wheels(s, W, [-1.62, 1.6], .42, steel(0xe8e4dc), m);
    if (o.bare) return; rack(s, f, .78, -2.1, .2, 2.34, h, 1); if (h() < .6) awning(s, f, W - .2, -1.9, .7, 2.14, 1, ACC[Math.floor(h() * 7) % 7], CREAM); bike(f, -.05, .55, -2.88, TAU / 4, ACC[Math.floor(h() * 7) % 7]);
  },
  truck(s, f, c, h, o) {
    const W = 2.1, m = gloss(c), t = gloss(o.color ? c : mix(c, 0xffffff, .3)), dk = plain(0x4a3a40); hull(s, m, [[-.4, .5], [-.4, 1.24], [1.75, 1.24], [2.35, 1.12], [2.55, .9], [2.5, .5]], W, .15); hull(s, t, [[-.32, 1.16], [-.26, 1.98], [-.08, 2.16], [.82, 2.16], [1.04, 2.0], [1.38, 1.16]], W - .1, .13, y => Math.max(0, y - 1.2) * .13);
    glassOn(s, 1.38, 1.26, 1.05, 1.99, 1, .84, .74, .02); glassOn(s, -.32, 1.34, -.27, 1.9, -1, .72, .66, .03); for (const e of [-1, 1]) { lean(s, e, W - .1, .13, () => sidePane(s, e, 0, -.06, 1.08, 1.32, 1.9, 0, .26)); s.box(m, .14, .66, 2.2, e * (W / 2 - .08), .93, -1.5, .05); band(s, plain(DUST), e, W, -.35, 1.0, .52, .66, .012); s.box(steel(0xd8d2c8), .05, .06, .22, e * (W / 2 + .02), 1.08, .1); }
    s.box(m, W - .04, .62, .14, 0, .93, -2.6, .05); s.box(dk, W - .2, .12, 2.3, 0, .66, -1.5); s.box(dk, W * .6, .3, .08, 0, .9, 2.54, .03); bumper(s, steel(0xd8d2c8), W, 2.66, .56); bumper(s, dk, W, -2.68, .56); lights(s, W, 2.5, -2.66, .92, .18); wheels(s, W, [-1.62, 1.6], .47, steel(0xe8e4dc), m); if (o.bare) return;
    const of = () => ACC[Math.floor(h() * 7) % 7], p = h(); if (p < .5) { const k = soft(of()); f.box(k, 1.6, .4, .74, 0, .98, -1.0, .1); f.box(k, 1.6, .62, .24, 0, 1.24, -.72, .1); for (const e of [-1, 1]) f.box(k, .26, .52, .74, e * .72, 1.08, -1.0, .09); f.box(plain(0x9a6a3e), 1.1, .7, .8, .2, 1.1, -2.05, .05, .15); } else { for (const x of [-.5, .5]) f.lathe(plain(x < 0 ? 0x2f7fd6 : of()), [[.4, 0], [.42, .4], [.4, .85], [0, .86]], 9, x, .74, -1.1, false); f.bar(soft(of()), [-.8, 1.02, -2.0], [.8, 1.02, -2.1], .27, .27, 8, 2); }
    bike(f, .7, 1.0, -1.7, 0, of());
  },
  delivery(s, f, c, h, o) {   // the camper: a bunk over the cab, a stripe, a door, an awning, a ladder, two bikes
    const W = 2.4, m = gloss(c), a1 = ACC[Math.floor(h() * 7) % 7], a2 = ACC[(ACC.indexOf(a1) + 2 + Math.floor(h() * 3)) % 7], t = gloss(o.color ? mix(c, 0xffffff, .12) : a1), t2 = gloss(o.color ? c : a2), dk = plain(0x4a3a40);
    hull(s, m, [[-3.5, .46], [-3.58, 2.7], [-3.4, 2.98], [2.35, 2.98], [2.72, 2.72], [2.6, 2.16], [1.85, 2.02], [1.75, .46]], W, .15); hull(s, t, [[1.6, .46], [1.6, 2.02], [2.42, 2.0], [2.98, 1.3], [3.48, 1.14], [3.58, .86], [3.5, .46]], W - .2, .14, y => Math.max(0, y - 1.2) * .1);
    glassOn(s, 2.99, 1.3, 2.45, 1.98, 1, .9, .84, .02); pane(s, slope(2.6, 2.2, 2.7, 2.68, 1).F, [[-.7, .1], [.7, .1], [.7, .42], [-.7, .42]], .03);
    for (const e of [-1, 1]) { sidePane(s, e, W - .26, 1.82, 2.72, 1.3, 1.86, 0, .4); band(s, t, e, W, -3.36, 1.7, 1.02, 1.22, .014); band(s, t2, e, W, -3.36, 1.7, .86, .96, .014); band(s, plain(DUST), e, W, -1.3, 1.6, .48, .66, .012); for (const [p, q] of e > 0 ? [[-3.0, -1.9], [-1.4, -.5]] : [[-3.0, -1.7], [-1.1, .2], [.6, 1.4]]) { const F = side(e, W), u0 = Math.min(U(e, p), U(e, q)), u1 = Math.max(U(e, p), U(e, q)); s.rect(t2, F, u0 - .07, 1.45, u1 + .07, 2.17, .014); pane(s, F, [[u0, 1.52], [u1, 1.52], [u1, 2.1], [u0, 2.1]], .026); const k = soft(mix(a2, 0xffffff, .4)); s.rect(k, F, u0, 1.52, u0 + .18, 2.1, .042); s.rect(k, F, u1 - .18, 1.52, u1, 2.1, .042); } }
    const F = side(1, W), D = U(1, .75); s.rect(t2, F, D - .46, .5, D + .46, 2.42, .016); s.rect(m, F, D - .39, .57, D + .39, 2.35, .028); pane(s, F, [[D - .22, 1.55], [D + .22, 1.55], [D + .22, 2.1], [D - .22, 2.1]], .04); f.box(dk, .5, .1, .8, W / 2 + .22, .3, .75, 0); s.box(H.neon(0xffc070, 1), .08, .16, .26, W / 2 + .06, 2.4, 1.42);
    const B = frame(0, 0, -3.56, Math.PI); pane(s, B, [[-.6, 1.6], [.6, 1.6], [.6, 2.2], [-.6, 2.2]], .02); for (const x of [.72, .98]) f.bar(steel(0xd8dce0), [-x, .7, -3.66], [-x, 3.04, -3.66], .03, .03, 4); for (let i = 0; i < 6; i++) f.bar(steel(0xd8dce0), [-.72, .95 + i * .36, -3.66], [-.98, .95 + i * .36, -3.66], .025, .025, 4);
    s.box(plain(0xe8e0d0), .9, .26, 1.1, 0, 3.08, -1.2, .06); f.box(plain(0xe8e0d0), .6, .14, .6, -.4, 3.04, 1.2, .04); s.box(dk, W * .55, .28, .08, 0, .86, 3.52, .03); bumper(s, steel(0xd8d2c8), W - .1, 3.62, .5); bumper(s, dk, W, -3.64, .56); lights(s, W - .1, 3.48, -3.6, .92, .2); wheels(s, W, [-2.25, 2.35], .46, steel(0xe8e4dc), null); if (o.bare) return;
    awning(s, f, W, -2.9, .1, 2.62, 1, a1, CREAM); bike(f, .25, .8, -3.86, TAU / 4, a2); rack(s, f, .9, -3.2, -2.0, 3.16, h, 1);
  },
};
const _a = new THREE.Color(), _b = new THREE.Color(), mix = (a, b, t) => _a.set(a).lerp(_b.set(b), t).getHex();
// draws on a flank that leans in by k per metre above y0
function lean(s, e, W, k, draw, y0 = 1.2) { const V = s.vert; s.vert = function (m, p, n, c) { return V.call(this, m, [e * (W / 2 - Math.max(0, p[1] - y0) * k) + p[0], p[1], p[2]], n, c); }; try { draw(); } finally { delete s.vert; } }

// the jump plane: a fat round toy with a sunny tail. Same size as the old one: nose at +Z 9, wing 18 m at y 3.75, dark door at x -1.33, z -2.2
export function plane(o = {}) {
  if (!H) return null; const s = new Shape(), w = gloss(CREAM), r = gloss(o.color ?? 0xff5a4a), y = gloss(0xffc23d), b = gloss(0x18b3c4), dk = plain(0x3a2a34), st = steel(0xd8d2c8), X = TAU / 4;
  s.at(0, 2.4, 0, 0, X); s.lathe(w, [[.5, -6.6], [1.02, -4.4], [1.32, -2], [1.38, 5.6]], 14, 0, 0, 0, false); s.lathe(r, [[.06, -9.7], [.3, -9.1], [.5, -6.6]], 12, 0, 0, 0, false); s.lathe(r, [[1.38, 5.6], [1.36, 6.6], [1.16, 7.9], [.8, 8.7]], 14, 0, 0, 0, false); s.lathe(y, [[1.4, 5.5], [1.44, 5.6], [1.44, 5.95], [1.4, 6.05]], 14, 0, 0, 0, false); s.lathe(dk, [[.8, 8.7], [.5, 8.82], [0, 8.84]], 14); s.at();
  for (const e of [-1, 1]) { const F = frame(e * 1.375, 0, 0, e * X), u = z => e > 0 ? -z : z;
    for (const [m, v, q] of [[r, 1.95, 1.28], [y, 1.66, 1.12]]) s.box(m, .1, .22, 9.4, e * q, v, .9, .03);
    for (let k = 0; k < 6; k++) { const z = -.9 + k * 1.05; s.disc(st, F, u(z), 2.75, .36, .0, 10); s.disc(std(GLASS, 3, { roughness: .2, metalness: .1 }), F, u(z), 2.75, .28, .02, 10); s.disc(std(SKY, 3, { roughness: .25, metalness: 0 }), F, u(z) - .08, 2.84, .09, .03, 6); }
    s.bar(st, [e * 1.1, 1.75, 1.3], [e * 4.9, 3.68, 1.1], .1, .1, 6); s.bar(st, [e * 1.0, 1.9, 2.5], [e * 1.75, .62, 2.6], .11, .1, 6); s.bar(dk, [e * 1.52, .5, 2.6], [e * 1.98, .5, 2.6], .5, .5, 12, 1); s.bar(y, [e * 1.98, .5, 2.6], [e * 2.03, .5, 2.6], .24, .18, 8, 1); s.box(r, .56, .34, 1.1, e * 1.75, .96, 2.6, .12);
    s.box(w, 7.6, .34, 2.6, e * 3.8, 3.75, 1, .14); s.box(r, 1.0, .38, 2.7, e * 8.1, 3.75, 1, .16); s.box(y, .34, .37, 2.66, e * 7.3, 3.75, 1, .1); s.ball(H.neon(e > 0 ? 0x5dff8a : 0xff4a4a, 1), .13, .11, .2, e * 8.66, 3.78, 1.6, 0); s.box(w, 2.6, .24, 1.6, e * 1.5, 2.75, -8.1, .1); s.box(r, .5, .27, 1.66, e * 2.7, 2.75, -8.1, .11); s.box(b, 2.9, .06, .5, e * 3.6, 3.95, .1); }
  s.box(w, 1.5, .5, 2.9, 0, 3.72, 1, .14); s.box(r, .3, 2.7, 1.9, 0, 4.0, -8.2, .13, 0, -.24); for (const e of [-1, 1]) { const F = frame(e * .16, 0, 0, e * X), c = e > 0 ? 8.3 : -8.3; s.disc(y, F, c, 4.35, .46, .01, 12); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, q = d => [c + Math.cos(a + d) * .54, 4.35 + Math.sin(a + d) * .54]; s.poly(y, F, [q(-.2), [c + Math.cos(a) * .78, 4.35 + Math.sin(a) * .78], q(.2)], .01); } }
  s.box(w, 2.0, .9, 2.0, 0, 3.4, 4.5, .3); glassOn(s, 5.6, 3.3, 5.0, 3.95, 1, .86, .74, .0);
  for (const e of [-1, 1]) pane(s, frame(e * 1.0, 0, 4.5, e * X), [[-.6, 3.3], [.6, 3.3], [.5, 3.72], [-.5, 3.72]], .02);
  s.box(dk, .1, 1.7, 1.3, -1.36, 2.3, -2.2); for (const z of [-2.92, -1.48]) s.box(y, .16, 1.86, .14, -1.37, 2.32, z, .03); s.box(y, .16, .14, 1.58, -1.37, 3.24, -2.2, .03); s.box(st, .5, .1, 1.3, -1.6, 1.38, -2.2, .03);
  s.bar(st, [0, 1.4, 6.6], [0, .5, 6.75], .1, .1, 6); s.bar(dk, [-.17, .42, 6.75], [.17, .42, 6.75], .42, .42, 12, 2);
  const g = s.build(), p = new Shape(); p.at(0, 0, 0, 0, X); p.lathe(y, [[.42, -.1], [.36, .2], [.18, .48], [0, .56]], 10, 0, 0, 0, false); p.at(); for (let k = 0; k < 3; k++) { p.at(0, 0, .08, 0, 0, k / 3 * TAU); p.box(dk, .3, 1.35, .09, 0, .95, 0, .04); p.box(y, .31, .3, .1, 0, 1.72, 0, .04); } p.at();
  const prop = p.build(); prop.position.set(0, 2.4, 9.0); g.add(prop); g.userData.prop = prop; g.userData.tris = [s.tris, p.tris]; return g;
}

let count = 0;
export function make(type, o = {}) {
  if (!H || !BODY[type]) return null; const h = rng(o.seed ?? hash(++count, 41)), a = PAINT[type], c = o.color ?? a[Math.floor(h() * a.length) % a.length], s = new Shape(), f = new Shape(); BODY[type](s, f, c, h, o);
  const g = new THREE.Group(), car = new THREE.Group(); g.add(car); s.build(car); { const m = new THREE.Group(); m.userData.lod = 'mid'; m.add(...car.children.filter(x => ![3, undefined].includes(x.material.userData.fam))); if (m.children.length) car.add(m); }   // from far a car is its body and its glass
  if (f.B.size) { const k = f.build(new THREE.Group(), false); k.userData.lod = 'small'; g.add(k); }
  const p = car.children.find(x => x.material === gloss(c)); if (p) { const P = p.geometry.attributes.position, N = p.geometry.attributes.normal, u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)); u[i * 2] = (x >= y && x >= z ? P.getZ(i) : P.getX(i)) / 1.6; u[i * 2 + 1] = (y > x && y > z ? P.getZ(i) : P.getY(i)) / 1.6; } if (o.wrap) p.geometry.setAttribute('uv1', new THREE.BufferAttribute(u, 2)); g.userData.paint = p; }
  g.userData.tris = [s.tris, f.tris]; return g;
}
