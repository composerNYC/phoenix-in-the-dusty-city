// gfx/landmarks.js — the city's own monuments, made in code: the Man, the Temple, Center Camp and Phoenix's camp.
//   man(ctx)         -> { g, fig, wood, neon }   fig turns and falls in the burn; wood chars and neon dies when game.js says so
//   temple(ctx)      -> { g, wood }              wood.color chars (the fretwork shares it), g.scale.y sinks
//   centerCamp(ctx), camp(ctx) -> Group      art(kind, what the dice said) -> Group: the pieces of the deep playa
// null = keep the old shapes (?look=old). Sizes, obstacles and the ground you walk on are game.js's; the numbers here follow them:
// the Man's platform is 10 m up inside 7.4 m and slopes to the playa at 12.05 m, the Temple's floor is 30 m wide with posts at 13 m,
// Center Camp's roof runs from 7 m at r 25 to 13 m in the middle.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, q } from './look.js?v=4';
import * as LF from './lightfield.js?v=3';
import { Shape, rng, hash, frame, on, archPts, TAU } from './shapes.js?v=1';
import { M_, flagMesh, lantern, rug, mixHex, BRIGHT, CREAM, guy } from './campkit.js?v=1';

const small = (f, g) => { if (!f.B.size) return; const k = f.build(new THREE.Group(), false); k.userData.lod = 'small'; g.add(k); };
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// ---------------------------------------------------------------- the Man: a tall figure of open timber on a stepped pavilion
export function man(ctx) {
  if (OLD) return null;
  const wood = new THREE.MeshStandardMaterial({ color: ctx.WOOD, vertexColors: true, roughness: .85 }); wood.userData.fam = 2; const neon = ctx.unifiedMat(ctx.neon(0xffffff, 1.001)).u;   // a light of its own: when it dies in the fire the city's signs stay on
  const LITE = [1.34, 1.3, 1.22], MID = [1, 1, 1], DARK = [.5, .42, .4], CORE = [.3, .22, .24], CY = rgb(0x46f1ff), PK = rgb(0xff4fa8), GO = rgb(0xffb43a), WARM = rgb(0xff9a3c);
  const g = new THREE.Group(), s = new Shape();
  // ---- the pavilion: four sloped sides in three storeys, each side with stairs in the middle and lit arches left and right
  const R0 = 12.05, R1 = 7.4, SL = Math.hypot(R0 - R1, 10), half = v => R0 - v / SL * (R0 - R1), at = y => y * SL / 10, ST = 2.3;
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4, n = [Math.sin(a), 0, Math.cos(a)], u = [Math.cos(a), 0, -Math.sin(a)], k = (R0 - R1) / SL, F = { o: [n[0] * R0, 0, n[2] * R0], u, v: [-n[0] * k, 10 / SL, -n[2] * k], n: [n[0] * 10 / SL, k, n[2] * 10 / SL] }, deep = (p, d) => { const q2 = on(F, p[0], p[1], 0); return [q2[0] - n[0] * d, q2[1], q2[2] - n[2] * d]; };
    const quad = (t, p, q2, r, w) => { s.tint = t; s.quad(wood, p, q2, r, w); }, poly = (t, P, d = 0) => { s.tint = t; s.poly(wood, F, P, d); };
    for (const [y0, y1, aw, ah, tone] of [[0, 4.4, 3.5, 3.5, MID], [4.4, 7.7, 2.5, 2.6, LITE], [7.7, 10, 0, 0, MID]]) {
      const v0 = at(y0), v1 = at(y1);
      for (const e of [-1, 1]) {
        const X0 = ST, h0 = half(v0), h1 = half(v1), P = (x, v) => [e * x, v], face = (pts, t) => poly(t, e > 0 ? pts.map(p => P(...p)) : pts.map(p => P(...p)).reverse());
        if (!aw) {   // the top storey: a row of diamonds
          face([[X0, v0], [h0, v0], [h1, v1], [X0, v1]], CORE); const n2 = 4, w = (h1 - X0) / n2, vm = (v0 + v1) / 2; for (let j = 0; j < n2; j++) { const c = X0 + w * (j + .5) + (h0 - h1) * .25 * (j + .5) / n2; s.tint = LITE; for (const [p, q2] of [[[c - w / 2, v0], [c, vm]], [[c, vm], [c + w / 2, v0]], [[c - w / 2, v1], [c, vm]], [[c, vm], [c + w / 2, v1]]]) s.bar(wood, on(F, e * p[0], p[1], .04), on(F, e * q2[0], q2[1], .04), .1, .1, 4); s.tint = null; s.tint = j % 2 ? PK : CY; s.disc(neon, F, e * c, vm, .2, .19, 4); }
          continue;
        }
        const c = (X0 + (h0 + h1) / 2) / 2 + .1, r = aw / 2, b = v0 + .35, A = archPts(c, b, aw, at(ah), 6), top = A.slice(2), T = [.86, .84, .8].map((x, j) => x * tone[j]);   // the wall around the opening, in boards of two tones
        face([[X0, v0], [c - r, v0], [c - r, v1], [X0, v1]], tone); face([[c + r, v0], [h0, v0], [h1, v1], [c + r, v1]], tone); face([[c - r, v0], [c + r, v0], [c + r, b], [c - r, b]], T);
        for (let j = 0; j + 1 < top.length; j++) face([[top[j + 1][0], top[j + 1][1]], [top[j][0], top[j][1]], [top[j][0], v1], [top[j + 1][0], v1]], T); { const f = top[0], l = top[top.length - 1]; if (f[0] < c + r - .01) face([[f[0], f[1]], [c + r, f[1]], [c + r, v1], [f[0], v1]], T); void l; }
        // inside: a deep passage with warm light at its end
        const D = 1.7; for (let j = 0; j < A.length; j++) { const p = A[j], q2 = A[(j + 1) % A.length], w = [on(F, e * p[0], p[1]), on(F, e * q2[0], q2[1]), deep([e * q2[0], q2[1]], D), deep([e * p[0], p[1]], D)]; quad(j === 0 ? LITE : DARK, ...(e > 0 ? w : w.reverse())); }
        s.tint = WARM.map(x => x * .75); { const I = A.map(p => deep([e * p[0], p[1]], D)); if (e < 0) I.reverse(); const m = I.map(p => s.vert(neon, p, n)); for (let j = 1; j + 1 < m.length; j++) s.face(neon, m[0], m[j], m[j + 1]); }
        s.tint = CORE; for (const x of [-r * .36, r * .36]) s.bar(wood, deep([e * (c + x), b], D - .12), deep([e * (c + x), b + at(ah) * .9], D - .12), .09, .09, 4); s.bar(wood, deep([e * (c - r), b + at(ah) * .45], D - .12), deep([e * (c + r), b + at(ah) * .45], D - .12), .08, .08, 4);
        // the arch itself, and a lantern in it
        s.tint = [1.5, 1.42, 1.25]; const O = archPts(c, b, aw + .2, at(ah) + .12, 6), L = [...O.slice(1), O[0]].map(p => on(F, e * p[0], p[1], .06)); for (let j = 0; j + 1 < L.length; j++) s.bar(wood, L[j], L[j + 1], .16, .16, 4);
        const lp = deep([e * c, b + at(ah) - .25], .4); s.tint = GO; s.ball(neon, .24, .32, .24, lp[0], lp[1] - .45, lp[2], 1); s.tint = DARK; s.bar(wood, lp, [lp[0], lp[1] - .2, lp[2]], .05, .16, 4);
      }
      s.tint = LITE; const hh = half(v1); for (const e of [-1, 1]) s.bar(wood, on(F, e * ST, v1, .04), on(F, e * hh, v1, .04), .17, .17, 4);   // the ledge above
    }
    // the stairs: fifteen treads along the slope, with stout cheeks
    const N = 15, dy = 10 / N, dz = (R0 - R1) / N, S = (x, y, d) => [n[0] * d + u[0] * x, y, n[2] * d + u[2] * x]; for (let j = 0; j < N; j++) { const y = j * dy, d = R0 - j * dz + .06; quad(DARK, S(-ST, y, d), S(ST, y, d), S(ST, y + dy, d), S(-ST, y + dy, d)); quad(j % 2 ? LITE : MID, S(-ST, y + dy, d), S(ST, y + dy, d), S(ST, y + dy, d - dz - .06), S(-ST, y + dy, d - dz - .06)); }
    for (const e of [-1, 1]) { s.tint = [1.2, 1.15, 1.05]; s.bar(wood, on(F, e * ST, .1, .12), on(F, e * ST, SL + .1, .12), .24, .24, 4, 2); s.tint = CY.map(x => x * .8); s.bar(neon, on(F, e * ST, .5, .39), on(F, e * ST, SL, .39), .05, .05, 4); }
    // corner beam, a lantern post on the deck corner
    s.tint = LITE; const c0 = [n[0] * R0 + u[0] * R0, 0, n[2] * R0 + u[2] * R0], c1 = [n[0] * R1 + u[0] * R1, 10, n[2] * R1 + u[2] * R1]; s.bar(wood, c0, c1, .34, .28, 4, 1); s.box(wood, 1.1, .9, 1.1, c1[0] * .97, 10.4, c1[2] * .97, .1, a); s.tint = GO; s.ball(neon, .4, .52, .4, c1[0] * .97, 11.35, c1[2] * .97, 1); s.tint = DARK; s.lathe(wood, [[.62, 0], [.1, .5], [0, .8]], 4, c1[0] * .97, 11.75, c1[2] * .97, true, a, a + TAU);
  }
  for (let i = 0; i < 8; i++) { s.tint = i % 2 ? MID : LITE; const w = R1 * 2 / 8, x = -R1 + i * w; s.quad(wood, [x, 10, R1], [x + w, 10, R1], [x + w, 10, -R1], [x, 10, -R1]); }
  s.tint = null; const base = s.build(new THREE.Group()); g.add(base);
  // ---- the figure
  const fig = new THREE.Group(); fig.position.y = 10; g.add(fig); const f = new Shape(), V = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  // a limb of open timber from a to b: four rails, crossed laths, a dark core inside, a line of light down both edges, front and back
  const limb = (a, b, w0, w1, n) => {
    const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), x = [d[1] / l, -d[0] / l, 0], P = (t, i, j, o = 0) => { const c = V(a, b, t), w = (w0 + (w1 - w0) * t) / 2 + o; return [c[0] + x[0] * w * i, c[1] + x[1] * w * i, c[2] + w * j]; };
    f.tint = CORE; f.bar(wood, V(a, b, .01), V(a, b, .99), w0 * .3, w1 * .3, 4, 2); f.tint = LITE; for (const i of [-1, 1]) for (const j of [-1, 1]) f.bar(wood, P(0, i, j), P(1, i, j), .17, .15, 4, 2);
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n; f.tint = MID; for (const j of [-1, 1]) { f.bar(wood, P(t0, -1, j), P(t1, 1, j), .1, .1, 4); f.bar(wood, P(t0, 1, j), P(t1, -1, j), .1, .1, 4); } for (const i of [-1, 1]) f.bar(wood, k % 2 ? P(t0, i, -1) : P(t0, i, 1), k % 2 ? P(t1, i, 1) : P(t1, i, -1), .1, .1, 4); f.tint = [1.15, 1.1, 1]; for (const j of [-1, 1]) f.bar(wood, P(t1, -1, j), P(t1, 1, j), .12, .12, 4); }
    f.tint = CY; for (const i of [-1, 1]) for (const j of [-1, 1]) f.bar(neon, P(0, i, j * 1.0, .2), P(1, i, j * 1.0, .2), .085, .085, 4);
  };
  limb([-4, 0, 0], [-1.45, 16, 0], 2.3, 1.9, 6); limb([4, 0, 0], [1.45, 16, 0], 2.3, 1.9, 6); limb([-1.7, 25.6, 0], [-8, 36, 0], 1.9, 1.35, 5); limb([1.7, 25.6, 0], [8, 36, 0], 1.9, 1.35, 5);
  // the body: a tall diamond of a chest that narrows to the waist, ribs, a heart that glows
  { const T = [[15.2, 1.9, 1.0], [17.5, 1.5, .95], [24.6, 2.9, 1.45], [27.2, 2.5, 1.3], [28.4, .95, .8]], C = (k, i, j, o = 0) => [i * (T[k][1] + o), T[k][0], j * (T[k][2] + o)];
    for (let k = 0; k + 1 < T.length; k++) for (const [i, j, I, J] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { f.tint = CORE; f.quad(wood, C(k, i, j, -.3), C(k, I, J, -.3), C(k + 1, I, J, -.3), C(k + 1, i, j, -.3)); f.tint = LITE; f.bar(wood, C(k, i, j), C(k + 1, i, j), .19, .19, 4, 2); f.bar(wood, C(k + 1, i, j), C(k + 1, I, J), .16, .16, 4); const m = k === 1 ? 3 : 1; f.tint = MID; for (let q2 = 0; q2 < m; q2++) { const A = V(C(k, i, j), C(k + 1, i, j), q2 / m), B = V(C(k, I, J), C(k + 1, I, J), (q2 + 1) / m), E = V(C(k, I, J), C(k + 1, I, J), q2 / m), G = V(C(k, i, j), C(k + 1, i, j), (q2 + 1) / m); f.bar(wood, A, B, .11, .11, 4); f.bar(wood, E, G, .11, .11, 4); } }
    for (const j of [-1, 1]) { f.tint = CY; for (let k = 0; k + 1 < T.length; k++) for (const i of [-1, 1]) f.bar(neon, C(k, i, j, .2), C(k + 1, i, j, .2), .085, .085, 4); const F = frame(0, 24.2, j * 1.62, j > 0 ? 0 : TAU / 2), hp = [[0, -1.25], [.95, -.2], [1.05, .45], [.62, .85], [0, .42], [-.62, .85], [-1.05, .45], [-.95, -.2]]; f.tint = PK; const c = f.vert(neon, on(F, 0, .1, .16), F.n), I = hp.map(p => f.vert(neon, on(F, p[0], p[1], .02), F.n)); I.forEach((x, k) => f.face(neon, c, x, I[(k + 1) % 8])); f.tint = LITE; hp.forEach((p, k) => f.bar(wood, on(F, p[0] * 1.12, p[1] * 1.12, .05), on(F, hp[(k + 1) % 8][0] * 1.12, hp[(k + 1) % 8][1] * 1.12, .05), .12, .12, 4)); } }
  // shoulders, feet and hands
  f.tint = [1.2, 1.12, 1]; for (const e of [-1, 1]) { f.box(wood, 3.0, 1.0, 3.2, e * 4.1, .5, .1, .16); f.ball(wood, 1.25, 1.15, 1.15, e * 2.1, 26.2, 0, 1); f.ball(wood, .95, .95, .95, e * 1.3, 16, 0, 1); const h = [e * 8.1, 36.1, 0]; for (const t of [-.75, -.25, .3, .85]) f.bar(wood, h, [h[0] + Math.sin(t + e * .45) * 1.7, h[1] + Math.cos(t + e * .45) * 1.7, (t > .5 ? .5 : 0)], .2, .13, 4, 1); f.tint = GO; f.ball(neon, .5, .5, .5, h[0], h[1] + .1, .55, 1); f.ball(neon, .5, .5, .5, h[0], h[1] + .1, -.55, 1); f.tint = [1.2, 1.12, 1]; }
  // the head: a cut lantern with a crest of five feathers
  { const Y = [[28.2, .7], [30.1, 2.15], [32.6, 2.3], [34.9, .5]], n = 6, P = (k, i, o = 0) => { const a = (i + .5) * TAU / n; return [Math.sin(a) * (Y[k][1] + o), Y[k][0], Math.cos(a) * (Y[k][1] + o) * .8]; };
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { f.tint = CORE; f.quad(wood, P(k, i - 1, -.25), P(k, i, -.25), P(k + 1, i, -.25), P(k + 1, i - 1, -.25)); f.tint = LITE; f.bar(wood, P(k, i), P(k + 1, i), .17, .17, 4, 2); if (k < 2) f.bar(wood, P(k + 1, i - 1), P(k + 1, i), .15, .15, 4); f.tint = CY; if (i % 3 !== 1) f.bar(neon, P(k, i, .22), P(k + 1, i, .22), .08, .08, 4); }
    for (const j of [-1, 1]) { const F = frame(0, 31.4, j * 1.62, j > 0 ? 0 : TAU / 2); f.tint = GO; for (const e of [-1, 1]) f.disc(neon, F, e * .72, .15, .36, .12, 8, .46); f.bend(neon, [[-.62, -.72], [-.3, -.98], [.3, -.98], [.62, -.72]].map(p => on(F, p[0], p[1], .06)), .08, 4); }
    for (let i = -2; i <= 2; i++) { const a = i * .42, l = 3.6 - Math.abs(i) * .55, b = [Math.sin(a) * .7, 34.2, 0], t = [Math.sin(a) * l, 34.2 + Math.cos(a) * l * .92, 0], m = V(b, t, .62), w = [Math.cos(a) * .38, -Math.sin(a) * .38]; f.tint = LITE; f.bar(wood, b, t, .15, .07, 4, 1); f.tint = [1.1, .9, .75]; for (const e of [-1, 1]) f.bar(wood, V(b, t, .25), [m[0] + w[0] * e, m[1] + w[1] * e, 0], .09, .09, 4), f.bar(wood, [m[0] + w[0] * e, m[1] + w[1] * e, 0], t, .09, .06, 4); f.tint = i % 2 ? PK : GO; f.ball(neon, .24, .4, .2, m[0], m[1], 0, 0); } }
  f.tint = null; f.build(fig); g.userData.tris = [s.tris, f.tris]; return { g, fig, wood, neon };
}

// ---------------------------------------------------------------- the Temple: eight-sided tiers of cut timber, light inside
function lace() {   // one square of fretwork, 256 x 256 twice: [0] a wall panel, [1] an arched screen
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.clearRect(0, 0, 512, 256); x.fillStyle = x.strokeStyle = '#fff';
  x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'destination-out'; const hole = (px, py, r, n, a0 = 0, k = .55) => { x.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = a0 + i / (n * 2) * TAU, q2 = i % 2 ? r * k : r; x[i ? 'lineTo' : 'moveTo'](px + Math.sin(a) * q2, py - Math.cos(a) * q2); } x.closePath(); x.fill(); }, petal = (px, py, a, l, w) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, -l * .2); x.quadraticCurveTo(w, -l * .6, 0, -l); x.quadraticCurveTo(-w, -l * .6, 0, -l * .2); x.fill(); x.restore(); };
  for (let i = 0; i < 12; i++) { petal(128, 128, i * TAU / 12, 62, 15); petal(128, 128, (i + .5) * TAU / 12, 108, 14); } hole(128, 128, 11, 6); for (const [u, v] of [[34, 34], [222, 34], [34, 222], [222, 222]]) { for (let i = 0; i < 6; i++) petal(u, v, i * TAU / 6, 27, 9); } for (let i = 0; i < 7; i++) for (const v of [9, 247]) hole(32 + i * 32, v, 7, 4, 0, .6);
  x.globalCompositeOperation = 'source-over'; x.fillRect(256, 0, 256, 256); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(256 + 16, 256); x.lineTo(256 + 16, 178); x.quadraticCurveTo(256 + 20, 104, 256 + 128, 84); x.quadraticCurveTo(512 - 20, 104, 512 - 16, 178); x.lineTo(512 - 16, 256); x.fill();   // the opening
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * .3; petal(384, 178, a, 0, 0); hole(384 + Math.sin(a) * 118, 176 - Math.cos(a) * 112, 10.5, 4, a, .7); } for (const u of [296, 472]) for (let i = 0; i < 6; i++) petal(u, 40, i * TAU / 6, 26, 9); for (let i = 0; i < 8; i++) petal(384, 36, i * TAU / 8, 27, 8); for (let i = 0; i < 8; i++) hole(272 + i * 32, 8, 6, 4, 0, .6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function temple(ctx) {
  if (OLD) return null;
  const wood = new THREE.MeshStandardMaterial({ color: 0xd8b37a, vertexColors: true, roughness: .85 }); wood.userData.fam = 2; const cut = new THREE.MeshStandardMaterial({ map: lace(), alphaTest: .45, side: THREE.DoubleSide, roughness: .85 }); cut.color = wood.color; cut.userData.fam = 2;   // the same colour object: the lace chars with the beams
  const neon = ctx.unifiedMat(ctx.neon(0xffffff, .72)).u, WARM = rgb(0xff9238), HOT = rgb(0xffc268), LITE = [1.22, 1.22, 1.22], MID = [1, 1, 1], DARK = [.62, .5, .46], ROOF = [.8, .52, .46], g = new THREE.Group(), s = new Shape(), f = new Shape(), P = [], N = [], U = [], I = [];
  const panel = (a, b, y0, y1, k, turns = 1, n) => { const i = P.length / 3, d = n || (() => { const x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z); return [-x / l, 0, -z / l]; })(); for (const [p, y, u, v] of [[a, y0, 0, 0], [b, y0, turns, 0], [b, y1, turns, 1], [a, y1, 0, 1]]) { P.push(p[0], y, p[1]); N.push(...d); U.push((k + Math.min(1, u) * .998 + .001) / 2, v); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  // the floor: two low steps and a star laid in it
  s.tint = MID; s.box(wood, 30, .5, 30, 0, .25, 0, .1); s.tint = LITE; s.box(wood, 28.4, .34, 28.4, 0, .63, 0, .1); const FL = { o: [0, .81, 0], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0] }; for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r = 11.6; s.tint = i % 2 ? DARK : ROOF; s.poly(wood, FL, [[Math.cos(a) * 6, Math.sin(a) * 6], [Math.cos(a + .09) * r * .8, Math.sin(a + .09) * r * .8], [Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a - .09) * r * .8, Math.sin(a - .09) * r * .8]]); }
  // the round walk: twelve posts, lace between them, a ring beam, a petal over every opening
  const at = (i, r) => [Math.cos(i * TAU / 12) * r, Math.sin(i * TAU / 12) * r];
  for (let i = 0; i < 12; i++) {
    const [x, z] = at(i, 13), [X, Z] = at(i + 1, 13), m = at(i + .5, 12.62); s.tint = MID; s.box(wood, 1.3, .8, 1.3, x, 1.2, z, .12, -i * TAU / 12); s.tint = LITE; s.bar(wood, [x, 1.5, z], [x, 9.3, z], .42, .36, 6); s.tint = DARK; s.bar(wood, [x, 5.0, z], [x, 5.5, z], .5, .5, 6); s.tint = MID; s.box(wood, 1.1, .5, 1.1, x, 9.2, z, .1, -i * TAU / 12); s.tint = LITE; s.bar(wood, [x, 9.65, z], [X, 9.65, Z], .3, .3, 4); s.tint = ROOF; s.bar(wood, [x * 1.02, 10.05, z * 1.02], [X * 1.02, 10.05, Z * 1.02], .42, .3, 4);
    panel([x * .985, z * .985], [X * .985, Z * .985], .9, 9.4, 1); s.tint = LITE; s.lathe(wood, [[.5, 0], [.62, .35], [.2, 1.1], [.12, 1.9], [0, 2.5]], 6, x, 10.2, z);
    const y = 9.9; s.tint = MID; const T = [m[0] * 1.06, y + 2.3, m[1] * 1.06], q2 = Math.atan2(m[0], m[1]), F = frame(m[0] * 1.03, y, m[1] * 1.03, q2); s.poly(wood, F, [[-1.7, .1], [1.7, .1], [1.1, 1.1], [0, 2.4], [-1.1, 1.1]]); s.poly(wood, frame(m[0] * 1.03, y, m[1] * 1.03, q2 + Math.PI), [[-1.7, .1], [1.7, .1], [1.1, 1.1], [0, 2.4], [-1.1, 1.1]]); s.tint = HOT; s.disc(neon, F, 0, .95, .42, .03, 6); void T;
    s.tint = HOT; f.tint = HOT; f.ball(neon, .3, .4, .3, m[0] * .98, 6.1, m[1] * .98, 1); f.tint = DARK; f.bar(wood, [m[0] * .98, 6.4, m[1] * .98], [m[0] * .98, 7.2, m[1] * .98], .06, .06, 4);
  }
  // the tower: lace walls around a light, flared roofs with horns, each tier smaller
  const oct = (r, i, o = .5) => [Math.sin((i + o) * TAU / 8) * r, Math.cos((i + o) * TAU / 8) * r]; let y = .8, r = 6.5;
  for (let t = 0; t < 4; t++) {
    const h = [5.2, 4.0, 3.2, 2.6][t], e = r * (t ? 1.4 : 1.36), H = 2.2 - t * .25, nr = r * .7;
    s.tint = WARM.map(x => x * (t ? .95 : .8)); s.lathe(neon, [[r * .8, 0], [r * .8, h]], 8, 0, y, 0, false, TAU / 16, TAU / 16 + TAU);
    s.tint = MID; s.lathe(wood, [[r * 1.1, 0], [r * 1.1, .3], [r * .99, .45], [r * .7, .45]], 8, 0, y, 0, true, TAU / 16, TAU / 16 + TAU);
    for (let i = 0; i < 8; i++) { const a = oct(r, i), b = oct(r, i + 1); panel(a, b, y + .3, y + h, 0); s.tint = LITE; s.bar(wood, [a[0], y, a[1]], [a[0], y + h, a[1]], .24 - t * .02, .22 - t * .02, 4); if (t < 2) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; s.bar(wood, [m[0], y + .3, m[1]], [m[0], y + h, m[1]], .1, .1, 4); } }
    // roof: a flare that lifts at its edge
    const Y = y + h; s.tint = DARK; s.lathe(wood, [[r * .9, .25], [e, 0]], 8, 0, Y - .15, 0, true, TAU / 16, TAU / 16 + TAU); s.tint = LITE; s.lathe(wood, [[e, -.15], [e + .1, .12]], 8, 0, Y, 0, true, TAU / 16, TAU / 16 + TAU); s.tint = ROOF; s.lathe(wood, [[e + .1, .12], [e * .82, .42], [r * .86, 1.1], [nr * .98, H]], 8, 0, Y, 0, true, TAU / 16, TAU / 16 + TAU);
    for (let i = 0; i < 8; i++) { const a = oct(1, i); s.tint = LITE; s.bend(wood, [[a[0] * nr, Y + H, a[1] * nr], [a[0] * r * .88, Y + 1.15, a[1] * r * .88], [a[0] * e, Y + .2, a[1] * e], [a[0] * (e + .75), Y + .75, a[1] * (e + .75)]], [.13, .15, .17, .05], 4); if (t < 3) { f.tint = HOT; f.ball(neon, .17, .24, .17, a[0] * (e + .35), Y - .2, a[1] * (e + .35), 0); } }
    y = Y + H - .1; r = nr;
  }
  // the spire: rings that shrink, a star of light at the top
  s.tint = LITE; s.lathe(wood, [[r * 1.02, 0], [r * .9, .8], [r * .45, 1.5], [.62, 2.4], [.36, 4.6], [.2, 34.4 - y], [0, 34.7 - y]], 8, 0, y, 0, false); for (const [k, q2] of [[2.5, 1.05], [3.7, .8], [4.8, .6]]) { if (y + k > 34) continue; s.tint = ROOF; s.lathe(wood, [[q2 * .4, -.16], [q2, 0], [q2 * .4, .16]], 8, 0, y + k, 0); }
  s.tint = HOT; s.ball(neon, .7, .7, .7, 0, 35.3, 0, 1); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; s.ball(neon, .3, .3, .3, Math.sin(a) * .95, 35.3, Math.cos(a) * .95, 0); } s.ball(neon, .22, 1.0, .22, 0, 36.4, 0, 0);
  // the door side: steps toward the city and a tall arch on each of the four faces of the ground tier
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4, F = frame(Math.sin(a) * 6.03, .8, Math.cos(a) * 6.03, a), O = archPts(0, 0, 2.6, 4.2, 6), L = [...O.slice(1), O[0]].map(p => on(F, p[0], p[1], .16)); s.tint = HOT; s.arch(neon, F, 0, .1, 2.4, 4.1, .1, 6); s.tint = LITE; for (let j = 0; j + 1 < L.length; j++) s.bar(wood, L[j], L[j + 1], .2, .2, 4); s.tint = DARK; s.bar(wood, on(F, 0, 0, .14), on(F, 0, 4.1, .14), .07, .07, 4); for (const v of [1.4, 2.7]) s.bar(wood, on(F, -1.2, v, .14), on(F, 1.2, v, .14), .07, .07, 4); }
  s.tint = f.tint = null; s.build(g); f.build(g, false); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); pg.setIndex(I); const pm = new THREE.Mesh(pg, cut); pm.name = 'lace'; g.add(pm);
  g.userData.tris = [s.tris, f.tris, I.length / 3]; return { g, wood };
}

// ---------------------------------------------------------------- Center Camp: a big top in two colours
export function centerCamp(ctx) {
  if (OLD) return null; LF.add(ctx.CENTER.x, ctx.CENTER.z, 0xffb35a, 27, .5);   // the lanterns under the roof
  const g = new THREE.Group(), s = new Shape(), f = new Shape(), n = 18, wood = M_.wood(0x9a6a3e), A = M_.cloth(0xe8584a), B = M_.cloth(0xfbeed2), C = M_.cloth(0x1fa3b4), gold = M_.paint(0xffb52e), W = 36;
  const top = (u, r) => { const a = u * TAU, t = (25 - r) / 25, k = Math.cos(u * TAU * n) * .5 + .5; return [Math.cos(a) * r, 7 + 6 * t - Math.sin(t * Math.PI) * .35 - (1 - k) * .28 * Math.min(1, r / 12), Math.sin(a) * r]; }, S = [25, 17, 8.5, 2.2];
  // cloth in gores, swagged between the posts; a blue ring round the crown
  s.sheet(B, W * 2, 3, (u, v) => top(1 - u, S[Math.round(v * 3)]), (i, j) => j === 2 && i % 4 < 2 ? C : i % 4 < 2 ? A : B);
  for (let i = 0; i < W * 2; i++) { const p = top(i / W / 2, 25), q2 = top((i + 1) / W / 2, 25), m = [(p[0] + q2[0]) / 2, 5.95, (p[2] + q2[2]) / 2], k = i % 4 < 2 ? B : A; s.quad(k, q2, p, [p[0], p[1] - .55, p[2]], [q2[0], q2[1] - .55, q2[2]]); s.tri(k, [p[0], p[1] - .55, p[2]], m, [q2[0], q2[1] - .55, q2[2]]); }
  s.bend(gold, Array.from({ length: W }, (_, i) => { const p = top(i / W, 25); return [p[0], p[1] + .02, p[2]]; }), .11, 4, true);
  s.lathe(C, [[2.3, 12.35], [2.05, 13.1], [.7, 14.2], [0, 14.3]], 12, 0, 0, 0); s.lathe(gold, [[2.5, 12.3], [2.42, 12.62]], 12, 0, 0, 0);
  // the mast and the posts, wrapped in colour, with a brace each side
  s.bar(wood, [0, 0, 0], [0, 12.6, 0], .62, .5, 8); s.lathe(wood, [[1.25, 0], [1.25, .5], [.95, .7], [.6, .75]], 8); for (const [y, c] of [[2, 0xe8584a], [2.55, 0xffb52e], [3.1, 0x1fa3b4]]) s.bar(M_.paint(c), [0, y, 0], [0, y + .5, 0], .66, .65, 8);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, x = Math.cos(a) * 22, z = Math.sin(a) * 22, c = [0xe8584a, 0xffb52e, 0x1fa3b4][i % 3], y = top(i / n, 22)[1] - .1; s.bar(wood, [x, 0, z], [x, y, z], .26, .2, 6); s.lathe(wood, [[.5, 0], [.5, .3], [.27, .42]], 6, x, 0, z); f.bar(M_.paint(c), [x, 1.5, z], [x, 2.5, z], .28, .275, 6); f.bar(M_.paint(0xfbeed2), [x, 2.5, z], [x, 2.75, z], .275, .27, 6);
    const d = [-Math.sin(a), Math.cos(a)]; for (const e of [-1, 1]) s.bar(wood, [x, 4.7, z], [x + d[0] * e * 1.7, 6.5, z + d[1] * e * 1.7], .1, .1, 4);
    const o = [Math.cos(a) * 25, Math.sin(a) * 25]; if (i % 2) lantern(f, [Math.cos(a) * 20.4, 6.3, Math.sin(a) * 20.4], 2); if (i % 3 === 0) { s.bar(wood, [o[0], 6.8, o[1]], [o[0], 9.8, o[1]], .09, .06, 5); g.add(flagMesh([o[0], 9.7, o[1]], 2.0, 1.15, a + .6, c, 0xfbeed2, true)); }
  }
  s.bar(wood, [0, 14, 0], [0, 17.6, 0], .11, .07, 5); s.ball(M_.light(0xffb35a), .3, .3, .3, 0, 17.8, 0, 1); g.add(flagMesh([0, 17.4, 0], 3.6, 2.0, .5, 0xffb52e, 0xe8584a, true));
  // rugs and floor cushions in a ring round the mast
  const h = rng(5); for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * TAU, x = Math.cos(a) * 7.5, z = Math.sin(a) * 7.5, c = BRIGHT[i % 8]; rug(f, x, z, 3.6, 2.6, -a + TAU / 4, mixHex(c, 0x401030, .35), CREAM[i % 5], c); for (let k = 0; k < 3; k++) f.ball(M_.soft(BRIGHT[Math.floor(h() * 8)]), .5, .22, .42, x + (h() - .5) * 2.6, .24, z + (h() - .5) * 1.9, 1); }
  s.build(g); small(f, g); g.userData.tris = [s.tris, f.tris]; return g;
}

// ---------------------------------------------------------------- Camp Lost Unicorn: the rainbow out of two clouds, the unicorn, the water tower
const BOW = [0xff3b3b, 0xff9a2e, 0xffe53b, 0x3bd36b, 0x3b9dff, 0x9b6bff];
export function camp() {
  if (OLD) return null;
  const g = new THREE.Group(), s = new Shape(), f = new Shape(), wood = M_.wood(0x9a6a3e);
  BOW.forEach((c, i) => { const r = 9 - i * .66; s.bend(M_.light(c, .7), Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, -6]; }), .35, 6); });
  const puff = M_.soft(0xfdf6ff); for (const e of [-1, 1]) for (const [x, y, z, r] of [[7.4, .5, 0, 1.25], [8.9, .55, .3, 1.05], [6.2, .4, .2, .85], [7.9, 1.25, -.1, .85], [8.2, .4, -.8, .8]]) s.ball(puff, r * 1.1, r * .85, r * .9, e * x, y, z - 6, 1);
  // the unicorn: a round body, a big head, a mane in six colours
  s.at(6, 0, 4, -.6); const w = M_.soft(0xfdf4ff), hoof = M_.paint(0xffb52e), pink = M_.soft(0xffa9d0), ink = M_.paint(0x2a1830);
  s.ball(w, 1.05, 1.0, 1.75, 0, 2.35, 0, 2); for (const x of [-.55, .55]) for (const z of [-1.05, 1.05]) { s.lathe(w, [[.36, .35], [.3, 1.0], [.42, 1.9]], 7, x, 0, z, false); s.lathe(hoof, [[.4, 0], [.38, .36], [0, .4]], 7, x, 0, z); }
  s.bar(w, [0, 2.7, 1.1], [0, 4.0, 1.75], .72, .56, 8); s.ball(w, .85, .82, .95, 0, 4.45, 2.0, 2); s.ball(pink, .56, .46, .5, 0, 4.12, 2.82, 1); for (const e of [-1, 1]) { s.ball(ink, .09, .16, .15, e * .73, 4.58, 2.45, 1); s.ball(M_.soft(0xffffff), .045, .06, .06, e * .8, 4.66, 2.52, 0); s.ball(pink, .1, .1, .16, e * .73, 4.27, 2.45, 0); s.ball(ink, .05, .06, .05, e * .2, 4.2, 3.28, 0); s.lathe(w, [[.2, 0], [.16, .3], [0, .62]], 5, e * .48, 5.05, 1.75, false); }
  s.lathe(M_.light(0xffd23f), [[.26, 0], [.2, .45], [0, 1.75]], 7, 0, 5.1, 2.35); for (let i = 0; i < 3; i++) s.lathe(hoof, [[.27 - i * .07, .1 + i * .42], [.27 - i * .07, .22 + i * .42]], 7, 0, 5.1, 2.35);
  BOW.forEach((c, i) => { const m = M_.light(c, .7), t = i / 5; s.ball(m, .3, .42, .42, 0, 5.35 - t * 2.0, 1.75 - t * .95 - Math.sin(t * Math.PI) * .22, 1); s.ball(m, .22, .5, .26, (i % 2 ? .3 : -.3) * .8, 3.0 - t * 1.1 + .35, -1.75 - Math.sin(t * Math.PI) * .55, 1); }); s.ball(M_.light(BOW[0], .7), .28, .3, .34, 0, 5.3, 2.35 - .35, 1);
  s.at();
  // the water tower: a blue barrel with hoops and a painted wave, a red hat, a tap
  const blue = M_.paint(0x3a8ae0), x = -6, z = 4; for (let i = 0; i < 4; i++) { const a = (i + .5) * TAU / 4; s.bar(wood, [x + Math.cos(a) * 1.35, 0, z + Math.sin(a) * 1.35], [x + Math.cos(a) * 1.25, .75, z + Math.sin(a) * 1.25], .15, .15, 4); } s.lathe(wood, [[1.62, .62], [1.62, .8], [0, .8]], 12, x, 0, z);
  s.lathe(blue, [[1.42, .8], [1.52, 1.7], [1.42, 2.9]], 14, x, 0, z, false); for (const y of [1.0, 2.62]) s.lathe(M_.paint(0xffb52e), [[1.5, y], [1.55, y + .16]], 14, x, 0, z); s.lathe(M_.paint(0xe8584a), [[1.68, 2.88], [1.6, 3.02], [.5, 3.6], [0, 3.68]], 14, x, 0, z);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, F = frame(x + Math.sin(a) * 1.53, 0, z + Math.cos(a) * 1.53, a); f.poly(M_.paint(0xf2fbff), F, [[-.4, 1.42], [.4, 1.42], [.1, 1.95]], .01); }
  f.bar(M_.metal(0xd9a441), [x, 1.15, z + 1.45], [x, 1.15, z + 1.85], .08, .08, 6); f.bar(M_.metal(0xd9a441), [x, 1.15, z + 1.8], [x, .92, z + 1.85], .07, .06, 6); f.bar(M_.paint(0xe03a4a), [x - .18, 1.36, z + 1.65], [x + .18, 1.36, z + 1.65], .05, .05, 4, 2); f.lathe(M_.paint(0x2ec4b6), [[.3, 0], [.36, .4]], 8, x, 0, z + 1.95);
  s.build(g); small(f, g); g.userData.tris = [s.tris, f.tris]; return g;
}

// ---------------------------------------------------------------- the eight works of art out in the deep playa. The dice are thrown in game.js; o carries what came up
const INK = 0x2a1830, iron = 0x3a332c;
const ART = {
  // the portal: a ring of light in a sunburst of timber (the hole stays 7 m wide: Phoenix flies through it)
  ring(s, f, { a, b }) {
    const loop = (r, k, z = 0) => Array.from({ length: k }, (_, i) => [Math.sin(i / k * TAU) * r, 7.6 + Math.cos(i / k * TAU) * r, z]), wood = M_.wood(0x8a5a34); s.bend(M_.light(a), loop(7, 40), .5, 6, true); s.bend(M_.light(b), loop(5.6, 32), .2, 4, true); for (const z of [-.45, .45]) s.bend(wood, loop(7.7, 24, z), .16, 4, true);
    for (let i = 0; i < 20; i++) { const t = (i + .5) / 20 * TAU, l = i % 2 ? 9.6 : 8.7, x = Math.sin(t), y = Math.cos(t); if (7.6 + y * l < .3) continue; s.bar(wood, [x * 7.6, 7.6 + y * 7.6, 0], [x * l, 7.6 + y * l, 0], .24, .08, 4, 1); f.ball(M_.light(i % 2 ? a : b), .17, .17, .17, x * (l + .1), 7.6 + y * (l + .1), 0, 0); }
    s.box(M_.paint(iron), 4.4, .4, 3.0, 0, .2, 0, .08); s.box(wood, 3.2, .4, 2.2, 0, .55, 0, .08); for (const e of [-1, 1]) for (const z of [-1, 1]) s.bar(wood, [e * 1.9, .3, z * 1.2], [e * 3.6, 1.6, z * .35], .16, .12, 4);
  },
  // the totem: a stack of blocks with faces, each its own colour, wings and ears here and there, a sun on top
  totem(s, f, { list, top }) {
    const cream = M_.paint(0xfbeed2), ink = M_.paint(INK), gold = M_.paint(0xffb52e); let y = 0;
    list.forEach(([h, w, hexa, c], i) => {
      const m = M_.paint(c), r = w / 2 * (hexa ? 1.7 : 1), d = hexa ? w * .87 : w / 2, F = frame(0, y, d), u = Math.min(1, h / 2) * (hexa ? Math.min(1.25, w / 1.7) : w / 2); if (hexa) s.lathe(m, [[w * .94, .02], [w, .16], [w, h - .16], [w * .94, h - .02], [0, h - .02]], 6, 0, y, 0, true, TAU / 12, TAU / 12 + TAU); else s.box(m, w, h - .04, w, 0, y + h / 2, 0, .12);
      s.box(gold, w * (hexa ? 1.5 : .92), .12, w * (hexa ? 1.5 : .92), 0, y, 0, .03); const W = i % 3;
      for (const back of [0, 1]) { const B = back ? frame(0, y, -d, TAU / 2) : F; for (const e of [-1, 1]) { s.disc(cream, B, e * .38 * u, h * .6, .27 * u, .03, 9, .3 * u); s.disc(ink, B, e * .34 * u, h * .58, .13 * u, .05, 7); f.disc(cream, B, e * .3 * u, h * .63, .045 * u, .06, 5); s.poly(ink, B, W === 0 ? [[e * .7 * u, h * .8], [e * .14 * u, h * .74], [e * .14 * u, h * .8], [e * .7 * u, h * .88]][e > 0 ? 'reverse' : 'slice']() : [[e * .66 * u, h * .86], [e * .2 * u, h * .86], [e * .2 * u, h * .92], [e * .66 * u, h * .92]][e > 0 ? 'reverse' : 'slice'](), .04); }
        if (W === 0) { s.poly(ink, B, [[-.5 * u, h * .26], [0, h * .1], [.5 * u, h * .26], [.36 * u, h * .3], [-.36 * u, h * .3]], .03); for (const e of [-1, 0, 1]) s.poly(cream, B, [[(e * .24 - .09) * u, h * .295], [e * .24 * u, h * .2], [(e * .24 + .09) * u, h * .295]], .05); } else if (W === 1) { const n = B.n; s.lathe(gold, [[.16 * u, 0], [0, .5 * u]], 5, 0, y + h * .34, B.o[2] + n[2] * .05); s.rect(ink, B, -.42 * u, h * .16, .42 * u, h * .24, .03); } else s.disc(ink, B, 0, h * .22, .2 * u, .03, 8, .14 * u); }
      if (W === 1) for (const e of [-1, 1]) { const x = e * (hexa ? r : r + .02), P = [[x, y + h * .75, 0], [x + e * 1.9, y + h * 1.0, 0], [x + e * 1.5, y + h * .45, 0], [x, y + h * .2, 0]]; s.quad(m, ...(e > 0 ? P.slice().reverse() : P)); s.quad(m, ...(e > 0 ? P : P.slice().reverse())); s.bar(gold, P[0], P[1], .09, .06, 4); s.bar(gold, P[1], P[2], .06, .06, 4); } if (W === 2) for (const e of [-1, 1]) s.lathe(gold, [[.24, 0], [.16, .5], [0, .9]], 5, e * w * .36, y + h * .98, 0, false); y += h;
    });
    s.ball(M_.light(top, .6), 1.1, 1.1, 1.1, 0, y + 1.0, 0, 1); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; s.bar(gold, [Math.sin(t) * 1.15, y + 1 + Math.cos(t) * 1.15, 0], [Math.sin(t) * 1.9, y + 1 + Math.cos(t) * 1.9, 0], .16, .04, 4); }
  },
  // the mirror cube keeps its glass (game.js); this is its brass frame and the ring it stands in
  mirror(s) {
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.62, .78, 0)).elements, P = (x, y, z) => { const a = [x * 3.03, y * 3.03, z * 3.03]; return [0, 1, 2].map(i => e[i] * a[0] + e[4 + i] * a[1] + e[8 + i] * a[2] + (i === 1 ? 4.6 : 0)); }, gold = M_.metal(0xd9a441), S = [-1, 1];
    for (const a of S) for (const b of S) { s.bar(gold, P(-1, a, b), P(1, a, b), .13, .13, 4, 2); s.bar(gold, P(a, -1, b), P(a, 1, b), .13, .13, 4, 2); s.bar(gold, P(a, b, -1), P(a, b, 1), .13, .13, 4, 2); for (const c of S) s.ball(M_.light(0xff4fa8, .8), .26, .26, .26, ...P(a, b, c), 1); }
    s.lathe(M_.paint(iron), [[3.4, 0], [3.4, .3], [2.7, .7], [0, .75]], 10); s.bend(M_.light(0x46f1ff, .8), Array.from({ length: 20 }, (_, i) => [Math.sin(i / 20 * TAU) * 3.1, .42, Math.cos(i / 20 * TAU) * 3.1]), .09, 4, true);
  },
  // the lotus: two rings of petals that curl open round a pearl of light
  lotus(s, f, { c }) {
    const pet = (a, r0, r1, h, w, m) => { const X = Math.cos(a), Z = Math.sin(a), at = (u, v) => { const t = v, r = r0 + (r1 - r0) * Math.sin(t * 1.9) / Math.sin(1.9) + (t > .7 ? (t - .7) * 1.6 : 0), y = .25 + h * Math.sin(t * Math.PI / 2 * .98), k = w * Math.sin(Math.min(1, t * 1.05 + .1) * Math.PI) ** .7 * (u * 2 - 1), cup = (1 - (u * 2 - 1) ** 2) * .45 * (1 - t * t); return [X * (r + cup) - Z * k, y, Z * (r + cup) + X * k]; }; s.sheet(m, 2, 5, at); s.sheet(m, 2, 5, (u, v) => at(1 - u, v)); f.bend(M_.light(0xffd9f0, .7), [0, .25, .5, .75, 1].map(v => at(.5, v).map((x, i) => i === 0 ? x + X * .03 : i === 2 ? x + Z * .03 : x)), .05, 3); };
    for (let i = 0; i < 9; i++) pet(i / 9 * TAU, 1.0, 3.7, 4.6, 1.25, M_.light(c, .3)); for (let i = 0; i < 6; i++) pet((i + .5) / 6 * TAU, .7, 2.2, 6.6, 1.05, M_.light(c, .42)); s.ball(M_.light(0xffe6b0, .9), 1.15, 1.15, 1.15, 0, 1.7, 0, 2); s.lathe(M_.paint(0x2f8e70), [[3.0, 0], [2.4, .35], [0, .4]], 12);
  },
  // the spire: a twisted tower of boards with a ring of light on every storey
  spire(s, f, { h, rings }) {
    const wood = M_.wood(0x8a5a34), dark = M_.wood(0x6e4b2e), r = y => 2.3 * (1 - y / h) + .12, n = Math.ceil(h / 3.2), P = (k, i) => { const y = Math.min(h, k * 3.2), a = i / 6 * TAU + k * .32; return [Math.sin(a) * r(y), y, Math.cos(a) * r(y)]; };
    for (let k = 0; k < n; k++) for (let i = 0; i < 6; i++) { s.quad((i + k) % 2 ? wood : dark, P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i)); s.bar(M_.paint(0xe8a13a), P(k, i), P(k + 1, i), .09, .08, 4); }
    for (const [y, c] of rings) { const q2 = r(y) + .32; s.bend(M_.light(c), Array.from({ length: 12 }, (_, i) => [Math.sin(i / 12 * TAU) * q2, y, Math.cos(i / 12 * TAU) * q2]), .12, 4, true); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.bar(dark, [Math.sin(a) * 3.3, 0, Math.cos(a) * 3.3], [Math.sin(a) * 1.7, 3.6, Math.cos(a) * 1.7], .2, .15, 4); } s.ball(M_.light(0xffd23f), .42, .42, .42, 0, h + .3, 0, 1); s.bar(M_.light(0xffd23f), [0, h + .5, 0], [0, h + 1.8, 0], .12, .02, 4);
  },
  // the gate: two carved posts, a boat-shaped beam, a sun between them, lanterns below
  arch(s, f) {
    const red = M_.paint(0xc93a2c), dark = M_.paint(0x7a2230), gold = M_.paint(0xffb52e); for (const e of [-1, 1]) { s.lathe(dark, [[1.25, 0], [1.25, .5], [.85, .9]], 6, e * 5, 0, 0); s.bar(red, [e * 5, .6, 0], [e * 4.8, 10, 0], .72, .52, 6); for (const y of [2.2, 5.2]) { s.lathe(gold, [[.78, 0], [.78, .3]], 6, e * (5 - y * .02), y, 0); } for (const z of [-1, 1]) s.bar(dark, [e * 5, 0, z * 2.1], [e * 4.9, 3.4, z * .4], .2, .16, 4); }
    const B = (x, y0, k) => y0 + k * (x / 7.6) ** 2; for (const [y0, k, hh, d, X, m] of [[10.2, 1.0, .95, 1.7, 7.6, red], [11.15, 1.15, .28, 2.2, 8.0, dark], [8.3, .15, .6, .8, 5.9, red]]) { const n = 8; for (let i = 0; i < n; i++) { const a = -X + i * 2 * X / n, b = a + 2 * X / n, ya = B(a, y0, k), yb = B(b, y0, k), z = d / 2; s.quad(m, [a, ya, z], [b, yb, z], [b, yb + hh, z], [a, ya + hh, z]); s.quad(m, [b, yb, -z], [a, ya, -z], [a, ya + hh, -z], [b, yb + hh, -z]); s.quad(m, [a, ya + hh, z], [b, yb + hh, z], [b, yb + hh, -z], [a, ya + hh, -z]); s.quad(m, [a, ya, -z], [b, yb, -z], [b, yb, z], [a, ya, z]); } for (const e of [-1, 1]) { const y = B(X, y0, k), q2 = [[e * X, y, -d / 2], [e * X, y, d / 2], [e * X, y + hh, d / 2], [e * X, y + hh, -d / 2]]; s.quad(gold, ...(e > 0 ? q2.reverse() : q2)); } }
    for (const j of [0, 1]) { const F = frame(0, 9.55, j ? -.42 : .42, j ? TAU / 2 : 0); s.disc(M_.light(0xffb35a), F, 0, 0, .8, .1, 12); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; s.tri(gold, on(F, Math.cos(a - .2) * .95, Math.sin(a - .2) * .95, .08), on(F, Math.cos(a + .2) * .95, Math.sin(a + .2) * .95, .08), on(F, Math.cos(a) * 1.35, Math.sin(a) * 1.35, .08)); } } s.bar(M_.light(0xffb35a), [-5.6, 8.1, 0], [5.6, 8.1, 0], .07, .07, 4); for (let i = -3; i <= 3; i++) if (i) lantern(f, [i * 1.35, 8.1, 0], 2.1, [0xffb35a, 0xff4fa8, 0x46f1ff][Math.abs(i) - 1]);
  },
  // the climbing ball: half a globe of bars with painted joints
  gym(s, f, { c }) {
    const g = new THREE.IcosahedronGeometry(7, 1).attributes.position, key = new Map(), V = [], seen = new Set(), id = i => { const p = [g.getX(i), g.getY(i) + 2.5, g.getZ(i)], k = p.map(x => Math.round(x * 100)).join(); if (!key.has(k)) { key.set(k, V.length); V.push(p); } return key.get(k); }, bar = M_.light(c, .8), steel = M_.metal(0xc8ccd4);
    for (let t = 0; t < g.count; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { let a = id(t + i), b = id(t + j); if (a > b) [a, b] = [b, a]; const k = a + ',' + b; if (seen.has(k)) continue; seen.add(k); let p = V[a], q2 = V[b]; if (p[1] < 0 && q2[1] < 0) continue; if (p[1] > q2[1]) [p, q2] = [q2, p]; if (p[1] < 0) { const u = p[1] / (p[1] - q2[1]); p = p.map((x, n) => x + (q2[n] - x) * u); } s.bar((a + b) % 3 ? steel : bar, p, q2, .1, .1, 4); }
    V.forEach((p, i) => { if (p[1] > .2) s.ball(i % 2 ? bar : M_.paint([0xff5a9e, 0xffb52e, 0x18b3c4][i % 3]), .26, .26, .26, p[0], p[1], p[2], 0); });
  },
};
// kind: ring totem mirror lotus spire arch gym. A Group on the ground, or null for the old piece
export function art(kind, o = {}) { if (OLD || !ART[kind]) return null; const s = new Shape(), f = new Shape(); ART[kind](s, f, o); const g = s.build(new THREE.Group()); small(f, g); return g; }
