// gfx/people.js — everyone in the Dusty City who is not Phoenix ("Dusty folk"), sculpted in code on the old skeleton.
//   makeCharacter (game.js) keeps its random draws and hands the picks to PEOPLE.make(); the look comes from a small JSON spec,
//   so the same spec builds the same person on any machine. One skinned mesh, one shared material, three levels of detail.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { Sculpt, TAU, clamp, lerp, smooth, gauss, rng, hex, mix, mul, sat, shadeOf, lightOf, lum, FIN, J, HEAD, EYE, BONES, B, W, curve, sub, add3, sc, norm, dot, cross } from './peoplekit.js?v=1';

// ================= body shapes =================
// hip, waist, belly, chest, shoulder width, limb thickness, head size, width and height of the whole figure
const TYPES = {
  slim: { hip: .95, waist: .88, belly: 0, chest: .93, sh: .97, limb: .9, head: .98, w: .97, h: 1.03 },
  soft: { hip: 1.12, waist: 1.08, belly: .02, chest: 1.02, sh: .98, limb: 1.08, head: 1.0, w: 1.02, h: .97 },
  pear: { hip: 1.2, waist: .92, belly: 0, chest: .94, sh: .93, limb: 1.02, head: .99, w: 1, h: .98 },
  broad: { hip: .98, waist: 1.0, belly: 0, chest: 1.2, sh: 1.16, limb: 1.15, head: .97, w: 1.05, h: 1.03 },
  round: { hip: 1.18, waist: 1.34, belly: .075, chest: 1.16, sh: 1.05, limb: 1.14, head: 1.02, w: 1.06, h: .93 },
  tall: { hip: .92, waist: .9, belly: 0, chest: .97, sh: 1.02, limb: .88, head: .92, w: 1.0, h: 1.12 },
  small: { hip: 1.0, waist: .98, belly: .008, chest: .94, sh: .92, limb: 1.0, head: 1.08, w: .95, h: .86 },
};
const TORSO = [[.555, .06, .050, -.008], [.575, .115, .074, -.008], [.61, .150, .102, -.008], [.65, .160, .121, -.006], [.72, .147, .114, -.002], [.80, .130, .1, .004], [.88, .137, .105, .008], [.97, .152, .115, .008], [1.04, .150, .108, .002], [1.09, .122, .090, -.004], [1.125, .086, .076, -.008], [1.15, .064, .064, -.006], [1.24, .057, .060, .002]];
function torsoCurve(T) {
  const f = y => { const h = 1 - smooth(.62, .8, y), c = smooth(.84, .98, y) * (1 - smooth(1.07, 1.12, y)), w = clamp(1 - h - smooth(.84, .98, y), 0, 1), s = smooth(1.02, 1.09, y) * (1 - smooth(1.09, 1.14, y)); return 1 + (T.hip - 1) * h + (T.waist - 1) * w + (T.chest - 1) * c * (1 - s) + (T.sh - 1) * s; };
  return curve(TORSO.map(([y, a, b, z]) => { const k = f(y), be = T.belly * Math.exp(-Math.pow((y - .79) / .1, 2)); return [y, a * k + be * .5, b * k + be * .75, z + be * .75]; }));
}
const LEG = curve([[.1, .043], [.16, .043], [.21, .046], [.28, .058], [.33, .058], [.365, .057], [.42, .065], [.5, .079], [.58, .090], [.66, .090], [.72, .07]]);
const ARM = curve([[.10, .05], [.165, .054], [.22, .05], [.30, .044], [.373, .040], [.43, .042], [.5, .038], [.56, .032], [.61, .030]]);
const legX = (y, s) => [s * lerp(.1, .098, smooth(.2, .65, y)), y < .365 ? lerp(-.024, .01, smooth(.18, .365, y)) : lerp(.01, 0, smooth(.365, .65, y))];

// ================= the head =================
function makeHead(F) { // F: face numbers from the spec
  const rx = HEAD.rx * F.wide, ry = HEAD.ry * F.tall, rz = HEAD.rz;
  const P = d => {
    let x = d[0] * rx, y = d[1] * ry, z = d[2] * rz; const lo = Math.max(0, -d[1]), hi = Math.max(0, d[1]), fr = Math.max(0, d[2]), bk = Math.max(0, -d[2]);
    x *= 1 - F.jaw * Math.pow(lo, 1.7) + .03 * hi * (1 - hi); z *= 1 - .42 * lo * lo * (bk > 0 ? 1 : 0) * Math.min(1, bk * 2) - .10 * lo * lo * fr; z += .02 * bk * (1 - Math.abs(d[1]));
    z += F.chin * gauss(d[0], d[1] + .82, d[2] - .55, .2); y -= F.chin * .6 * gauss(d[0], d[1] + .95, d[2] - .3, .25);
    const ck = gauss(Math.abs(d[0]) - .56, d[1] + .36, d[2] - .72, .24) * F.cheek; x += Math.sign(d[0]) * ck * .6; z += ck;
    z -= .010 * gauss(Math.abs(d[0]) - .4, d[1] - .06, d[2] - .9, .16); z += .006 * gauss(d[0], d[1] - .42, d[2] - .9, .3);
    return [x, HEAD.y + y, HEAD.z + z];
  };
  const at = (x, y, lift = 0) => { // the point of the face in front of (x, y)
    let dx = x / rx, dy = (y - HEAD.y) / ry, d; for (let i = 0; i < 7; i++) { d = norm([dx, dy, Math.sqrt(Math.max(.02, 1 - dx * dx - dy * dy))]); const p = P(d); dx = d[0] + (x - p[0]) / rx; dy = d[1] + (y - p[1]) / ry; }
    const p = P(d), n = norm([d[0] / rx, d[1] / ry, d[2] / rz]); return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
  };
  return { P, at, rx, ry, rz, N: d => norm([d[0] / rx, d[1] / ry, d[2] / rz]) };
}
const dirOf = (th, ph) => { const s = Math.sin(ph); return [Math.cos(th) * s, Math.cos(ph), Math.sin(th) * s]; };
// a shell over the head: mask(d) 0..1 where it shows, th(d) how thick
function headShell(S, mask, th, o) {
  const s = S.s, H = S.H, n = s.seg(o.n || 34, 9), m = s.seg(o.m || 24, 7), v0 = s.nv, i0 = s.I.length, id = [], mk = [];
  for (let i = 0; i <= m; i++) { const r = [], q = []; for (let j = 0; j < n; j++) { const d = dirOf(j / n * TAU, i / m * Math.PI), k = clamp(mask(d), 0, 1), t = k > 0 ? lerp(-.016, th(d), Math.pow(k, .7)) : -.016, p = H.P(d), nn = H.N(d); if (o.def) { const e = o.def(d, t); p[0] += e[0] * k; p[1] += e[1] * k; p[2] += e[2] * k; } q.push(k); r.push(s.vert([p[0] + nn[0] * t, p[1] + nn[1] * t, p[2] + nn[2] * t], o.col ? o.col(d, k) : o.c, o.aof ? o.aof(d, k) : lerp(.55, 1, k), o.w || W.head, o.fin || FIN.hair)); } id.push(r); mk.push(q); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; if (mk[i][j] + mk[i][k] + mk[i + 1][j] + mk[i + 1][k] <= 0) continue; s.tri(id[i][j], id[i][k], id[i + 1][k]); s.tri(id[i][j], id[i + 1][k], id[i + 1][j]); }
  s.finish(v0, i0);
}

function buildHead(S) {
  const { s, sp } = S, F = sp.f, sk = S.skin, H = S.H = makeHead(F), warm = mix(sat(sk, 1.35), hex(0xff6a4a), .22), q = s.q;
  s.w = W.head; s.fin = FIN.skin;
  // skull and face
  const n = s.seg(30, 10), m = s.seg(22, 8), v0 = s.nv, i0 = s.I.length, id = [];
  for (let i = 0; i <= m; i++) { const r = []; for (let j = 0; j < n; j++) { const d = dirOf(j / n * TAU, i / m * Math.PI), p = H.P(d); const bl = gauss(Math.abs(d[0]) - .52, d[1] + .30, d[2] - .78, .17) * F.blush + gauss(d[0], d[1] + .25, d[2] - .97, .12) * .35 + (Math.abs(d[0]) > .9 ? .2 : 0); const c = F.paint && F.paint.on(d) ? F.paint.c : mix(sk, warm, clamp(bl, 0, .8)); r.push(s.vert(p, c, lerp(.62, 1, smooth(-1, -.62, d[1])) , W.head, FIN.skin)); } id.push(r); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; s.tri(id[i][j], id[i][k], id[i + 1][k]); s.tri(id[i][j], id[i + 1][k], id[i + 1][j]); }
  s.finish(v0, i0);
  // ears
  if (!S.noEars && q < 2) for (const e of [-1, 1]) { const c = [e * (H.rx + .002), 1.455, -.005]; s.blob(c, [.020, .046 * F.ear, .034 * F.ear], { rot: [.12, e * .5, e * -.12], n: 10, m: 7, c: mix(sk, warm, .35) }); if (q === 0) s.blob([c[0] + e * .013, c[1] + .002, c[2] + .010], [.010, .027 * F.ear, .017 * F.ear], { rot: [.12, e * .5, e * -.12], n: 8, m: 5, c: shadeOf(mix(sk, warm, .6), .35) }); }
  // nose
  const nz = F.nose, ny = 1.408, np = H.at(0, ny, -.004), nc = mix(sk, warm, .42);
  s.blob([0, ny, np[2] + nz.l * .35], [.021 * nz.w, .019 * nz.h, .019 + nz.l], { n: 12, m: 8, c: nc, rot: [nz.tilt || 0, 0, 0] });
  if (q === 0) { for (const e of [-1, 1]) s.blob([e * .017 * nz.w, ny - .005, np[2] + .004], [.011 * nz.w, .011, .012], { n: 8, m: 5, c: nc }); if (nz.b) s.tube([[0, ny + .058, H.at(0, ny + .058)[2] - .008], [0, ny + .03, np[2] + nz.l * .3], [0, ny + .005, np[2] + nz.l * .7]], t => [.009 + .006 * t, .010], { c: mix(sk, warm, .15), n: 8 }); }
  buildEyes(S); buildMouth(S); if (F.brow) buildBrows(S);
}
function buildEyes(S) {
  const { s, sp } = S, F = sp.f, r = EYE.r * F.eye, sk = S.skin, iris = hex(F.iris), q = s.q, white = [.93, .92, .90];
  for (const e of [1, -1]) {
    const c = [e * EYE.x, EYE.y, EYE.z], w = W.rigid(e > 0 ? B.eyel : B.eyer), a = [.0, .30, .30, .60, .60, .95, 1.5], R = [];
    if (q === 2) { s.blob([c[0], c[1], c[2] + .006], [r * .86, r * .92, r * .9], { c: white, fin: FIN.eye, w: W.head, n: 14, m: 9 }); s.blob([c[0], c[1], c[2] + r * .62], [r * .48, r * .54, r * .42], { c: mul(iris, .35), fin: FIN.eye, w: W.head, n: 14, m: 9 }); continue; }
    const col = [[.012, .010, .016], [.012, .010, .016], null, null, [.10, .09, .11], white, white];
    a.forEach((t, i) => { if (i) R.push({ p: [c[0], c[1], c[2] + r * Math.cos(t)], a: r * Math.sin(t), b: r * Math.sin(t), v: [0, 1, 0], c: col[i], i }); });
    s.loft(R.slice().reverse(), { n: 16, cap1: 1, w, fin: FIN.eye, flat: true, weld: true, col: (th, i, ring, p) => { const c0 = ring.c; if (c0) return c0; const k = Math.sin(th) * .5 + .5; return mix(lightOf(sat(iris, 1.1), .28), mul(iris, .42), k); } });
    if (q === 0) { const g = (x, y, k) => { const d = norm([x, y, 1]), p = add3(c, sc(d, r * 1.018)); s.blob(p, [k, k, k * .3], { rot: [-Math.atan(y), Math.atan(x), 0], n: 9, m: 5, c: [1, 1, 1], fin: [.55, .2, 0, 0], w: W.head, flat: true }); }; g(.20, .27, r * .15); g(-.17, -.2, r * .07); }
    // lids: skin rolled over the eyeball. The upper one turns with the "lids" bone
    const lr = r * 1.075, open = F.lid, lc = F.shadow ? mix(sk, hex(F.shadow), .7) : mix(sk, hex(0xb04a3a), .16), f = (p0, p1) => (u, v) => { const x = Math.cos(u * Math.PI) * -1 * e, k = Math.sqrt(Math.max(.0004, 1 - x * x)), ph = lerp(p0 + (F.tilt || 0) * x * e * 0, p1, v); return [c[0] + lr * x, c[1] + lr * k * Math.sin(ph), c[2] + lr * k * Math.cos(ph)]; };
    s.cloth(f(open, 2.3), 11, 3, { th: 0, c: lc, fin: F.shadow ? FIN.sequin : FIN.skin, w: W.rigid(B.lids), center: c });
    const lash = [], L = F.lash; for (let i = 0; i <= 8; i++) { const u = lerp(.04, .96, i / 8), p = f(open - .03, 0)(u, 0); lash.push([lerp(c[0], p[0], 1.03), lerp(c[1], p[1], 1.03), lerp(c[2], p[2], 1.03)]); }
    const outer = lash[lash.length - 1][0] * e > lash[0][0] * e; if (!outer) lash.reverse(); if (L > 1) { const z = lash[lash.length - 1]; lash.push([z[0] + e * .012, z[1] + .012, z[2] - .006]); }
    s.tube(lash, t => [(.0026 + .0034 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .85)) * L, .0042], { n: 6, c: mix([.012, .008, .014], S.hairC, .12), fin: FIN.ink, w: W.rigid(B.lids), flat: true });
  }
}
function buildBrows(S) {
  const { s, sp, H } = S, F = sp.f, w = [B.browl, B.browr], y0 = EYE.y + EYE.r * F.eye + .021, th = F.brow; if (s.q === 2) return;
  for (const e of [1, -1]) { const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5, x = e * lerp(.034, .136, t), y = y0 + .014 * Math.sin(t * Math.PI * .8) + F.browT * (t - .4) * .03; pts.push(H.at(x, y, .004)); } s.tube(pts, t => [.0085 * th * (1 - .75 * t * t) * smooth(-.25, .2, t) + .0015, .006], { up: [0, 1, 0], n: 7, c: mul(S.browC || S.hairC, .8), fin: FIN.hair, w: W.rigid(e > 0 ? w[0] : w[1]), flat: true }); }
}
export const MOUTH_OPEN = .05; // meters the mouth bone drops when wide open
function buildMouth(S) {
  const { s, sp, H } = S, F = sp.f, y0 = 1.346, W2 = .060 * F.mouth.w, sm = F.mouth.s, n = s.seg(10, 4), k = s.q, dark = [.075, .012, .018], teeth = [.90, .88, .82], tongue = [.62, .12, .13];
  if (S.beakless === false || k === 2) return;
  const top = i => { const t = i / n * 2 - 1, x = t * W2; return [x, y0 + sm * .021 * (t * t - .35) + (F.mouth.t || 0) * t * .008]; };
  const prof = i => { const t = i / n * 2 - 1; return Math.pow(Math.max(0, 1 - t * t), .55); };
  const rows = [[0, dark, 0], [.02, dark, .15], [.02, teeth, .02], [.30, teeth, .03], [.30, dark, .03], [.72, mix(dark, tongue, .45), .6], [.72, tongue, .6], [1, tongue, 1]];
  const line = .0090, pts = rows.map(r => { const a = []; for (let i = 0; i <= n; i++) { const [x, y] = top(i); a.push(H.at(x, y - r[2] * line * (.35 + .65 * prof(i)), .0032)); } return a; });
  s.patch(pts, { c: dark, col: i => rows[i][1], fin: FIN.ink, wt: (i, j) => { const w = rows[i][0] * prof(j); return w > .002 ? [B.head, 1 - w, B.mouth, w] : [B.head, 1]; }, flip: false });
  if (k) return;
  const lip = F.lip ? hex(F.lip) : mul(mix(S.skin, hex(0xb8402e), .34), .88), fin = F.lip ? FIN.gloss : FIN.skin, up = [], lo = [], th = F.mouth.lip, f2 = t => Math.pow(Math.max(0, 1 - (t * 2 - 1) ** 2), .6);
  for (let i = 0; i <= n; i++) { const [x, y] = top(i), p = prof(i), e = f2(i / n) * th; up.push(H.at(x * .97, y + .0055 + .0030 * e, -.0012)); lo.push(H.at(x * .9, y - line * (.35 + .65 * p) - .0045 - .0040 * e, -.0012)); }
  if (F.lip || th > .95) s.tube(up, t => [.0010 + .0036 * th * f2(t), .0012 + .0036 * th * f2(t)], { up: [0, 1, 0], n: 6, c: mul(lip, .84), fin, w: W.head, flat: true });
  const v0 = s.nv; s.tube(lo, t => [.0014 + .0050 * th * f2(t), .0016 + .0056 * th * f2(t)], { up: [0, 1, 0], n: 6, c: lip, fin, w: W.head, flat: true });
  for (let i = v0; i < s.nv; i++) { const t = clamp(s.P[i * 3] / W2, -1, 1), w = Math.pow(Math.max(0, 1 - t * t), .55); s.S[i * 6] = B.head; s.S[i * 6 + 1] = 1 - w; s.S[i * 6 + 2] = B.mouth; s.S[i * 6 + 3] = w; }
}

// ================= hair =================
// d is a direction on the head: +z front, +y up. hairline(d): 1 inside the hair
const LOCK = (S, pts, r, c) => S.s.tube(pts, t => { const k = Math.sin(Math.min(1, .25 + t * .9) * Math.PI * .92) ** .7; return [r * k + .002, r * .62 * k + .002]; }, { n: 7, cf: t => mix(shadeOf(c, .3 * (1 - t)), lightOf(c, .12), t * .6), fin: FIN.hair, w: S.hw || W.head });
// Hair is one shell from the crown down to a hairline. line(az) gives the height (as a direction, 1 crown .. -1 chin) where it ends for
// each angle round the head (0 front, PI back), so the edge of the mesh IS the hairline: clean, round and thick, never stepped.
const PI = Math.PI;
function hairShell(S, line, th, o = {}) {
  const s = S.s, H = S.H, n = s.seg(o.n || 40, 11), v0 = s.nv, i0 = s.I.length, id = [], m = s.seg(o.m || 15, 4), vs = []; for (let i = 0; i <= m; i++) vs.push(i / m * .87); if (s.q === 0) vs.push(.93, .975); vs.push(1);
  const az = [], end = []; for (let j = 0; j < n; j++) { const a = j / n * TAU, t = a - .38 * Math.sin(a), z = t > PI ? t - TAU : t; az.push(z); end.push(Math.acos(clamp(line(z), -.97, .97))); }
  for (const v of vs) { const r = []; for (let j = 0; j < n; j++) {
    const ph = v * end[j], k = Math.sin(ph), d = [Math.sin(az[j]) * k, Math.cos(ph), Math.cos(az[j]) * k], e = v <= .87 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - .87) / .13) ** 2)), t = lerp(-.006, S.hat(d, th(d, az[j], v)), e), p = H.P(d), nn = H.N(d); if (o.def) { const q = o.def(d, az[j], v); p[0] += q[0]; p[1] += q[1]; p[2] += q[2]; }
    r.push(s.vert([p[0] + nn[0] * t, p[1] + nn[1] * t, p[2] + nn[2] * t], o.col ? o.col(d, az[j], v) : o.c, lerp(.55, 1, e), o.w || W.head, o.fin || FIN.hair)); } id.push(r); }
  for (let i = 0; i < vs.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; if (i) s.tri(id[i][j], id[i + 1][k], id[i][k]); s.tri(id[i][j], id[i + 1][j], id[i + 1][k]); }
  s.finish(v0, i0); // the crown is a fan: all its points share one place, so give them one normal
  for (let j = 0; j < n; j++) { const a = id[0][j] * 3; s.N[a] = 0; s.N[a + 1] = 1; s.N[a + 2] = 0; }
}
// front: number or fn(az); side: level before the ear; back: level at the nape
const HL = (front, side, back) => az => { const a = Math.abs(az) / PI, f = typeof front === 'function' ? front(az) : front; return a < .46 ? lerp(f, side, smooth(.20, .37, a)) : lerp(side, back, smooth(.5, .74, a)); };
const strand = (az, v, n, tw = 0) => .5 + .5 * Math.cos(az * n + v * tw);
const hcol = (c, k, lo = .32, hi = .12) => mix(shadeOf(c, lo), lightOf(c, hi), k);
// fringes: 0 full and scalloped, 1 swept to one side, 2 parted in the middle
function fringe(S, k = S.sp.v % 3, up = 0) {
  if (S.hatOn || S.sp.mask) return () => .46; const e = S.sp.v & 4 ? 1 : -1;
  return k === 0 ? az => .37 + up - .055 * Math.abs(Math.cos(az * 4.2)) : k === 1 ? az => lerp(.60, .30, smooth(-.75, .75, az * e)) + up : az => lerp(.60, .22, smooth(0, .8, Math.abs(az))) + up;
}
const fold = (az, v, at = 0) => 1 - .55 * Math.exp(-(((az - at) / .10) ** 2)) * smooth(.15, .5, v); // the parting
const HAIR = {
  bald() { },
  buzz(S) { hairShell(S, HL(.52, .12, -.38), () => .007, { c: mix(S.hairC, S.skin, .25), n: 30, m: 9 }); },
  crop(S) { const c = S.hairC, e = S.sp.v & 4 ? 1 : -1, k = (az, v) => strand(az, v, 7, 3 * e); hairShell(S, HL(az => .50 - .05 * strand(az, 1, 7, 3 * e), .02, -.45), (d, az, v) => .020 + .030 * Math.max(0, d[1]) + .034 * Math.exp(-((az / .7) ** 2)) * smooth(.25, .7, v) + .010 * k(az, v) * smooth(.1, .5, v), { col: (d, az, v) => hcol(c, k(az, v) * .7 + .3 * d[1]) }); },
  quiff(S) { const c = S.hairC, q = (d) => Math.exp(-((d[0] / .52) ** 4)) * Math.exp(-(((Math.atan2(d[2], d[1]) - .55) / .55) ** 2)); let W0 = null, wv = 0; const w = d => { if (W0 !== d) { W0 = d; wv = q(d); } return wv; }; hairShell(S, HL(.52, .06, -.42), (d, az, v) => .012 + .105 * w(d) + .014 * strand(az, v, 9, 2) * smooth(.1, .4, v) * smooth(.95, .7, v) * Math.max(0, d[1]), { m: 18, col: (d, az, v) => d[1] < .30 && Math.abs(az) > .8 ? shadeOf(c, .42) : hcol(c, .25 + .5 * strand(az, v, 9, 2) + .4 * w(d)), def: d => [0, .030 * w(d), .012 * w(d)] }); },
  bob(S) { const c = S.hairC, k = S.sp.v % 3, at = k === 2 ? 0 : 9; hairShell(S, HL(fringe(S, k), -.42, -.66), (d, az, v) => (.040 + .034 * smooth(.2, -.4, d[1]) + .008 * strand(az, v, 9) * smooth(.1, .4, v)) * fold(az, v, at), { m: 17, col: (d, az, v) => hcol(c, strand(az, v, 9) * .8 + .2 * smooth(.6, .2, v)), def: d => { const lo = smooth(.1, -.6, d[1]); return [d[0] * .035 * lo, -.045 * lo, d[2] * .02 * lo]; } }); },
  long(S) { const c = S.hairC, k = S.sp.v % 3, at = k === 2 ? 0 : 9; hairShell(S, HL(fringe(S, k), -.18, -.6), (d, az, v) => (.034 + .008 * strand(az, v, 9)) * fold(az, v, at), { col: (d, az, v) => hcol(c, strand(az, v, 9) * .8 + .2 * smooth(.6, .2, v)) }); curtain(S, c, .92, .245, 2.12); },
  curly(S) { lumps(S, 44, .042, .058, .40, HL(S.hatOn || S.sp.mask ? .42 : az => .40 + .05 * Math.sin(az * 9 + 1), -.22, -.66), FIN.hair); },
  afro(S) { const c = S.hairC, b = d => Math.sin(d[0] * 19 + d[1] * 7) * Math.sin(d[1] * 17 + d[2] * 9) * Math.sin(d[2] * 18 + 1); hairShell(S, HL(.45, -.12, -.64), (d, az, v) => (.128 + .02 * d[1] + .012 * b(d)) * lerp(.7, 1, smooth(1, .8, v)), { n: 44, m: 17, col: (d, az, v) => hcol(c, .5 + .5 * b(d), .28, .12), fin: FIN.fur }); },
  puffs(S) { const c = S.hairC; hairShell(S, HL(.48, .02, -.52), (d, az, v) => .014 + .004 * strand(az, v, 12), { col: (d, az, v) => shadeOf(c, .35 - .3 * strand(az, v, 12)) }); for (const e of [-1, 1]) { const y = S.hatOn ? 1.42 : 1.665, x = S.hatOn ? .25 : .175; S.s.hoop(ring([e * (x - .035), y - .035, -.02], .034, [e, .9, 0]), .011, { n: 6, c: S.acc, fin: FIN.gloss, w: W.head }); S.s.blob([e * x, y, -.02], [.098, .095, .098], { n: 19, m: 13, w: W.head, fin: FIN.fur, def: d => 1 + .06 * Math.sin(d[0] * 13) * Math.sin(d[1] * 12) * Math.sin(d[2] * 13), col: d => mix(shadeOf(c, .3), lightOf(c, .1), d[1] * .5 + .5) }); } },
  buns(S) { const c = S.hairC, k = S.sp.v % 3; tied(S, fringe(S, k)); if (!S.hatOn) for (const e of [-1, 1]) S.s.blob([e * .13, 1.725, -.03], [.066, .066, .066], { n: 17, m: 11, w: W.head, fin: FIN.hair, def: d => 1 + .05 * Math.sin(Math.atan2(d[2], d[0]) * 2 + d[1] * 9), col: d => hcol(c, .5 + .5 * Math.sin(Math.atan2(d[2], d[0]) * 2 + d[1] * 9)) }); else for (const e of [-1, 1]) LOCK(S, [[e * .19, 1.44, .02], [e * .235, 1.36, .03], [e * .235, 1.24, .05], [e * .2, 1.13, .06]], .034, c); },
  bun(S) { const c = S.hairC; tied(S, .48); const y = S.hatOn ? 1.42 : 1.765, z = S.hatOn ? -.26 : -.05; S.s.blob([0, y, z], [.080, .070, .080], { n: 17, m: 11, w: W.head, fin: FIN.hair, def: d => 1 + .05 * Math.sin(Math.atan2(d[2], d[0]) * 2 + d[1] * 9), col: d => hcol(c, .5 + .5 * Math.sin(Math.atan2(d[2], d[0]) * 2 + d[1] * 9)) }); S.s.hoop(ring([0, y - (S.hatOn ? 0 : .050), z + (S.hatOn ? .05 : 0)], .050, S.hatOn ? [0, 0, 1] : [0, 1, 0]), .012, { n: 6, c: S.acc, w: W.head }); },
  pony(S) { const c = S.hairC; tied(S, fringe(S)); const y = S.hatOn ? 1.46 : 1.64; S.s.hoop(ring([0, y, -.245], .036, [0, .5, -1]), .014, { n: 6, c: S.acc, w: W.head }); S.s.tube([[0, y - .01, -.22], [0, y + .03, -.30], [0, y - .06, -.37], [.01, y - .2, -.36], [.02, y - .33, -.31], [.03, y - .42, -.32]], t => [.03 + .052 * Math.sin(Math.min(1, t * 1.12) * PI * .85), .026 + .040 * Math.sin(Math.min(1, t * 1.12) * PI * .85)], { n: 11, c, cf: t => mix(shadeOf(c, .25), lightOf(c, .1), t), mod: th => 1 + .07 * Math.cos(th * 5), fin: FIN.hair, w: (x, yy) => yy < 1.3 ? [B.head, .55, B.chest, .45] : [B.head, 1] }); },
  mohawk(S) { const c = S.hairC, a = S.acc; hairShell(S, HL(.52, .05, -.45), () => .006, { c: mix(shadeOf(S.skin, .45), c, .4), n: 28, m: 8 }); if (S.hatOn) return; const n = S.s.q === 0 ? 8 : 7; for (let i = 0; i < n; i++) { const t = i / (n - 1), ph = lerp(.80, -2.1, t), d = [0, Math.cos(ph), Math.sin(ph)], p = S.H.P(d), nn = [0, d[1], d[2]], h = .21 * Math.sin(lerp(.6, 2.6, t)) + .02, b = [0, d[2], -d[1]]; S.s.tube([add3(p, sc(nn, -.03)), add3(p, sc(nn, h * .45)), add3(p, add3(sc(nn, h), sc(b, .055)))], u => [.078 * (1 - u * .62), .042 * (1 - u * .60)], { up: b, n: 10, cf: u => mix(c, a, smooth(.35, 1, u)), fin: FIN.hair, w: W.head }); } },
  braids(S) { const c = S.hairC; hairShell(S, HL(fringe(S, 2), -.05, -.58), (d, az, v) => (.026 + .005 * strand(az, v, 10)) * (Math.abs(d[0]) < .06 ? .4 : 1), { col: (d, az, v) => Math.abs(d[0]) < .05 ? shadeOf(c, .5) : hcol(c, strand(az, v, 10)) }); for (const e of [-1, 1]) { const pts = [], n = S.s.q === 0 ? 14 : 8; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([e * lerp(.205, .165, t), lerp(1.40, .98, t), lerp(.01, .135, smooth(0, .8, t))]); } S.s.tube(pts, t => { const k = 1 + .30 * Math.abs(Math.sin(t * PI * 6)); return [.032 * k * (1 - .35 * t), .029 * k * (1 - .35 * t)]; }, { n: 9, cf: t => mix(shadeOf(c, .28), lightOf(c, .1), Math.abs(Math.sin(t * PI * 6))), fin: FIN.hair, w: (x, y) => y < 1.3 ? [B.chest, smooth(1.3, 1.1, y), B.head, 1 - smooth(1.3, 1.1, y)] : [B.head, 1] }); S.s.blob([e * .163, .965, .138], [.025, .034, .025], { n: 9, m: 6, c: S.acc, fin: FIN.knit, w: W.chest }); } },
  locs(S) { const c = S.hairC; hairShell(S, HL(.48, .02, -.5), (d, az, v) => .026 + .012 * strand(az, v, 11) * smooth(.1, .5, v), { col: (d, az, v) => hcol(c, strand(az, v, 11), .4, .04) }); const n = S.s.q === 0 ? 17 : S.s.q === 1 ? 11 : 9; for (let i = 0; i < n; i++) { const a = lerp(1.02, TAU - 1.02, i / (n - 1)), sx = Math.sin(a), cz = Math.cos(a), len = .24 + .1 * Math.abs(cz) + .05 * Math.sin(i * 5.1), r = .235; const top = S.hatOn ? 1.52 : 1.62, x = sx * r, z = cz * r * .95; S.s.tube([[x * .8, top, z * .8], [x * 1.05, top - .07, z * 1.05], [x * 1.12, top - .16, z * 1.1 - .01], [x * 1.05, top - .16 - len * .5, z * 1.05 - .015], [x * .98, top - .16 - len, z * .98 - .01]], t => (S.s.q ? .025 : .021) * (1 - .25 * t) * (1 + .1 * Math.sin(t * 25)), { n: 8, cf: t => (i % 4 === 0 && t > .72 ? S.acc : mix(shadeOf(c, .3), lightOf(c, .06), t)), fin: FIN.hair, w: (px, y) => y < 1.26 ? [B.head, .6, B.chest, .4] : [B.head, 1] }); } },
  mop(S) { const wav = az => .5 + .5 * Math.sin(az * 8 + S.sp.v), c = S.hairC; hairShell(S, (az => HL(S.hatOn || S.sp.mask ? .42 : x => .38 - .11 * wav(x), -.08, -.60)(az) - (Math.abs(az) > 1.2 ? .07 * wav(az) : 0)), (d, az, v) => .044 + .030 * wav(az + v * 1.1) * smooth(.12, .6, v) + .014 * Math.max(0, d[1]), { n: 46, m: 14, col: (d, az, v) => hcol(c, wav(az + v * 1.1) * .85 + .15 * d[1], .36, .14) }); },
};
function tied(S, front) { const c = S.hairC; hairShell(S, HL(front, -.02, -.52), (d, az, v) => .022 + .005 * strand(az, v, 11), { col: (d, az, v) => hcol(c, strand(az, v, 11)) }); }
// a head of round curls as one surface: the bumps of a raspberry, dark in the valleys
function lumps(S, n, base, amp, rad, line, fin) {
  const c = S.hairC, D = []; for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.8, a = i * 2.39996, k = Math.sqrt(1 - y * y); D.push([Math.cos(a) * k, y, Math.sin(a) * k]); }
  const at = d => { let b = -1; for (const q of D) { const e = d[0] * q[0] + d[1] * q[1] + d[2] * q[2]; if (e > b) b = e; } return Math.sqrt(Math.max(0, 1 - (Math.acos(Math.min(1, b)) / rad) ** 2)); }; let k = 0, ld = null; const L = d => { if (ld !== d) { ld = d; k = at(d); } return k; };
  hairShell(S, line, d => base + amp * L(d), { n: 58, m: 24, col: d => hcol(c, L(d) * 1.15 - .15, .46, .16), fin });
}
function curtain(S, c, y1, x, open) { // hair down the back, one thick sheet that comes forward to frame the face
  S.s.cloth((u, v) => { const a = lerp(-open, open, u) + PI, f = Math.abs(u * 2 - 1), y = lerp(1.60, y1 + .10 * f * f, v), k = 1 + .05 * Math.cos((u - .5) * 40) * smooth(0, .3, v), r = lerp(.205, x, Math.sin(Math.min(1, v * 1.4) * PI * .5)) * k * (1 - .16 * smooth(.6, 1, v)); return [Math.sin(a) * r, y, Math.cos(a) * r * .9 - .012]; }, 32, 9, { th: .036, col: (u, v) => mix(shadeOf(c, .34), lightOf(c, .1), .5 + .5 * Math.cos((u - .5) * 40)), fin: FIN.hair, w: (px, y) => y < 1.36 ? [B.head, 1 - .6 * smooth(1.36, 1.08, y), B.chest, .6 * smooth(1.36, 1.08, y)] : [B.head, 1] });
}
const ring = (c, r, ax, n = 14) => { ax = norm(ax); const u = norm(cross(ax, Math.abs(ax[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), v = cross(ax, u), rr = Array.isArray(r) ? r : [r, r]; return Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return add3(c, add3(sc(u, Math.cos(a) * rr[0]), sc(v, Math.sin(a) * rr[1]))); }); };

// ================= the body, in pieces =================
const yr = (a, b, step = .035) => { const n = Math.max(2, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };
// a band of torso from y0 up to y1, pushed out by off (number or fn(y))
function torso(S, y0, y1, o) {
  const f = typeof o.off === 'function' ? o.off : () => o.off || 0, st = S.s.q === 0 ? .044 : S.s.q === 1 ? .07 : .16;
  S.s.loft(yr(y0, y1, st).map(y => { const [a, b, z] = S.tp(y), k = f(y); return { p: [0, y, z + (o.dz ? o.dz(y) : 0)], a: a + k, b: b + k, e: o.e || .92, ao: (o.ao ? o.ao(y) : 1) * lerp(.80, 1, smooth(.58, .68, y)) }; }), { n: o.n || 22, min: 8, w: o.w || W.torso, fin: o.fin || FIN.cloth, c: o.c, col: o.col, cap0: o.cap0 || 0, cap1: o.cap1 || 0, mod: o.mod });
}
const oneSide = (w, e) => (x, y, z) => w(e * Math.max(.02, x * e), y, z); // a wide trouser may cross the middle: it still belongs to its own leg
function leg(S, y0, y1, o) { // both legs, from y0 (low) to y1
  const f = typeof o.off === 'function' ? o.off : () => o.off || 0, L = S.T.limb, st = o.step && S.s.q === 0 ? o.step : S.s.q === 0 ? .044 : S.s.q === 1 ? .065 : .16;
  for (const e of [1, -1]) S.s.loft(yr(y0, y1, st).map(y => { const [x, z] = legX(y, e), r = (LEG(y)[0] * L + f(y)) * (S.under ? lerp(1, .78, smooth(.2, .42, y)) : 1); return { p: [x, y, z], a: r, b: r * 1.04, ao: o.ao ? o.ao(y) : lerp(1, .84, smooth(.52, .62, y)) }; }), { n: o.n || 12, min: 5, w: oneSide(o.w || W.leg, e), fin: o.fin || FIN.cloth, c: o.c, col: o.col && ((th, i, r, p) => o.col(th, p[1], e)), cap0: o.cap0 || 0, cap1: o.cap1 == null ? 1 : o.cap1, mod: o.mod });
}
function arm(S, x0, x1, o) { // both arms, from the shoulder outward
  const f = typeof o.off === 'function' ? o.off : () => o.off || 0, L = S.T.limb, st = o.step && S.s.q === 0 ? o.step : S.s.q === 0 ? .044 : S.s.q === 1 ? .065 : .16;
  for (const e of [1, -1]) S.s.loft(yr(x0, x1, st).map(x => { const r = ARM(x)[0] * L + f(x), d = o.droop ? o.droop(x) : 0; return { p: [e * x, J.arm[1] - d - .012 * (1 - smooth(.1, .2, x)), 0], u: [0, 0, 1], v: [0, 1, 0], a: r, b: r + d, ao: lerp(.8, 1, smooth(.12, .24, x)) }; }), { n: o.n || 11, min: 5, w: o.w || W.arm, fin: o.fin || FIN.cloth, c: o.c, col: o.col && ((th, i, r, p) => o.col(th, Math.abs(p[0]), e)), cap0: o.cap0 == null ? 2 : o.cap0, cap1: o.cap1 || 0, mod: o.mod });
}
// three fingers and a thumb, resting half closed: reads as a hand up close and as a grip around a blaster or a handlebar
function hands(S, c, fin) {
  const s = S.s, wl = (x, y, z) => { const l = x > 0, t = smooth(.585, .62, Math.abs(x)); return t < .01 ? [l ? B.lowerarml : B.lowerarmr, 1] : t > .99 ? [l ? B.handl : B.handr, 1] : [l ? B.lowerarml : B.lowerarmr, 1 - t, l ? B.handl : B.handr, t]; }, y = J.wrist[1], k = S.T.limb * .35 + .72; fin = fin || FIN.skin; const deep = shadeOf(c, .12);
  for (const e of [1, -1]) {
    const P = (x, dy, z) => [e * (.6 + (x - .6) * k), y + dy * k, z * k];
    if (s.q === 2) { s.blob(P(.665, -.006, 0), [.062, .036, .046], { c, fin, w: wl, n: 14, m: 9 }); continue; }
    if (s.q === 1) { s.loft([[.585, 0, .029, .027], [.62, 0, .042, .030], [.675, -.004, .052, .031], [.725, -.018, .048, .027], [.752, -.045, .040, .022]].map(([x, dy, a, b]) => ({ p: P(x, dy, 0), u: [0, 0, 1], v: [0, 1, 0], a: a * k, b: b * k })), { n: 13, c, fin, w: wl, cap1: 2, round: .6 }); s.tube([P(.615, -.004, .024), P(.65, -.022, .068), P(.69, -.040, .068)], .021 * k, { n: 8, c, fin, w: wl }); continue; }
    s.loft([[.585, 0, .029, .027], [.605, 0, .034, .028], [.635, 0, .045, .030], [.665, -.001, .050, .030], [.690, -.004, .047, .026]].map(([x, dy, a, b]) => ({ p: P(x, dy, 0), u: [0, 0, 1], v: [0, 1, 0], a: a * k, b: b * k })), { n: 11, c, fin, w: wl, cap1: 2, round: .55, e: .9 });
    const fg = [[.032, .076, .0175], [0, .084, .0185], [-.031, .072, .017]];
    for (const [z, len, r] of fg) s.tube([P(.678, -.002, z), P(.678 + len * .45, -.006, z * 1.08), P(.678 + len * .85, -.024, z * 1.1), P(.678 + len * .98, -.050, z * 1.08), P(.678 + len * .84, -.070, z * 1.04)], t => r * k * (1.02 - .16 * t), { n: 7, c, fin, w: wl, cap0: 0, round: .95, cf: t => t < .1 ? deep : c });
    s.tube([P(.612, -.004, .022), P(.634, -.012, .056), P(.662, -.026, .070), P(.690, -.040, .066)], t => (.0205 - .003 * t) * k, { n: 7, c, fin, w: wl, round: .95 });
  }
}
const wFoot = W.foot;
// a chunky shoe: sole and upper as two rounded slabs that run heel to toe
function shoe(S, o) {
  const s = S.s, sole = o.sole || .034, k = o.k || 1;
  for (const e of [1, -1]) {
    const x = e * .1, tw = e * .018, wF = oneSide(wFoot, e), R = (rows, c, fin, col) => s.loft(rows.map(([z, a, y0, y1]) => ({ p: [x + tw * smooth(0, .2, z), (y0 + y1) / 2, z], u: [1, 0, 0], v: [0, 1, 0], a: a * k, b: (y1 - y0) / 2, e: .72 })).filter((_, i, A) => s.q === 0 || i === 0 || i === A.length - 1 || i % 2 === (s.q === 2 ? 1 : 0)), { n: s.q ? 12 : 13, min: 5, c, fin, w: wF, cap0: 1, cap1: 1, col });
    if (s.q < 2) R([[-.112, .026, .008, sole], [-.100, .048, 0, sole], [-.04, .058, 0, sole], [.05, .063, 0, sole], [.12, .073, 0, sole], [.17, .068, .001, sole], [.20, .044, .006, sole + .002], [.21, .02, .012, sole]], o.sc, o.sf || FIN.rubber, o.scol);
    const h = o.h || .1, up = s.q === 2 ? 0 : sole * .55;
    R([[-.103, .024, up, .085 + up], [-.092, .043, up, .115 + up], [-.04, .052, up, .135 + up], [.02, .054, up, .118 + up], [.07, .059, up, h * .92 + up], [.12, .066, up, h * .86 + up], [.16, .060, up, h * .72 + up], [.19, .038, up, h * .48 + up], [.198, .018, up, h * .32 + up]], o.c, o.f || FIN.leather, o.col);
    if (s.q < 1 && o.lace) for (let i = 0; i < 3; i++) { const z = .035 + i * .032, y = up + .112 - i * .012; s.tube([[x - .034, y - .016, z], [x, y + .004, z + .004], [x + .034, y - .016, z]], .006, { n: 5, c: o.lace, fin: FIN.cloth, w: wFoot }); }
  }
}
const wPant = (x, y, z) => y < .3 ? [x > 0 ? B.lowerlegl : B.lowerlegr, 1] : W.leg(x, y, z);
const SHOES = {
  sneaker(S) { shoe(S, { c: S.c.shoe, sc: hex(0xf4efe6), lace: hex(0xfffaf0) }); leg(S, .11, .19, { c: S.c.sock || hex(0xf4efe6), off: .008, fin: FIN.knit, cap1: 0, ao: () => 1 }); },
  boot(S) { const c = S.c.shoe; shoe(S, { c, sc: shadeOf(c, .55), sole: .042, lace: S.c.lace || lightOf(c, .4) }); leg(S, .10, .31, { c, off: y => .013 + .006 * smooth(.26, .31, y), fin: FIN.leather, cap1: 0, ao: () => 1 }); if (S.s.q < 2) for (const e of [1, -1]) S.s.hoop(ring([...legHoop(.305, e)], .072 * S.T.limb + .006, [0, 1, 0]), .010, { n: 6, c: lightOf(c, .2), fin: FIN.leather, w: wPant }); },
  platform(S) { const c = S.c.shoe, a = S.acc; shoe(S, { c, sc: a, sole: .075, h: .115, f: FIN.gloss, sf: FIN.gloss, k: 1.04 }); leg(S, .12, .40, { c, off: y => .012 + .008 * smooth(.3, .4, y), fin: FIN.gloss, cap1: 0, ao: () => 1 }); if (S.s.q === 0) for (const e of [1, -1]) for (let i = 0; i < 4; i++) { const y = .17 + i * .06, [x, z] = legX(y, e); S.s.tube([[x - .05, y, z + .035], [x, y + .004, z + .072], [x + .05, y, z + .035]], .009, { n: 5, c: a, fin: FIN.gloss, w: wPant }); } },
  fur(S) { const c = S.c.fur || S.acc; shoe(S, { c: S.c.shoe, sc: shadeOf(S.c.shoe, .5), sole: .05 }); const xs = y => tier((.375 - y) / .285, 3)[1]; leg(S, .09, .375, { c, off: y => .030 + .040 * xs(y), fin: FIN.fur, cap0: 1, cap1: 2, n: 14, step: .285 / 9, ao: () => 1, mod: (th, i) => 1 + .06 * Math.sin(th * 5 + i * 2.6), col: (th, y) => mix(shadeOf(c, .40), lightOf(c, .2), clamp(xs(y) * 1.2 + .15 * Math.sin(th * 5 + y * 30), 0, 1)) }); },
  sandal(S) { const c = S.skin; shoe(S, { c, sc: hex(0x8a5a34), sole: .022, h: .07, f: FIN.skin }); leg(S, .10, .2, { c, fin: FIN.skin, cap1: 0, ao: () => 1 }); for (const e of [1, -1]) S.s.tube([[e * .1 - .062, .04, .11], [e * .1, .09, .105], [e * .1 + .064, .04, .11]], [[.010, .018], [.010, .018], [.010, .018]], { n: 6, c: S.c.shoe, fin: FIN.leather, w: wFoot }); },
};
const legHoop = (y, e) => { const [x, z] = legX(y, e); return [x, y, z]; };
const stripes = (a, b, k) => (th, y) => Math.sin(y * k) > 0 ? a : b;
// trousers: pelvis + two legs
function pants(S, y0, o) {
  const c = o.c, w = o.w || wPant; torso(S, .558, .80, { off: o.hip || .008, c, fin: o.fin, cap0: 1, col: o.pc || (o.col && ((th, i, r, p) => o.col(th, p[1], 1))) });
  leg(S, y0, .68, { off: o.off, c, fin: o.fin, w, col: o.col, cap1: 2, mod: o.mod });
  if (S.s.q < 1 && o.hem !== false) for (const e of [1, -1]) { const [x, z] = legX(y0, e), r = LEG(y0)[0] * S.T.limb + (typeof o.off === 'function' ? o.off(y0) : o.off); S.s.hoop(ring([x, y0 + .006, z], [r, r * 1.04], [0, 1, 0], 12), [.0075, .013], { n: 6, c: o.hemc || shadeOf(c, .18), fin: o.fin, w: oneSide(w, e) }); }
}
const BOTTOMS = {
  pants(S) { pants(S, .15, { c: S.c.bot, off: y => .014 + .012 * smooth(.3, .12, y) }); },
  cuffed(S) { pants(S, .21, { c: S.c.bot, off: y => .016 + .006 * smooth(.3, .2, y), hemc: lightOf(S.c.bot, .35) }); skinLeg(S, .1, .23); },
  flares(S) { pants(S, .075, { c: S.c.bot, off: y => .007 + .075 * Math.pow(smooth(.40, .07, y), 1.3), col: S.pat && ((th, y) => S.pat(th, y * 1.4)) }); },
  baggy(S) { pants(S, .16, { c: S.c.bot, hip: .022, off: y => .012 + .045 * Math.sin(clamp((y - .16) / .48, 0, 1) * Math.PI) ** .8, mod: (th, i) => 1 + .035 * Math.sin(th * 4 + i) }); },
  leggings(S) { const a = S.c.bot, b = S.acc; pants(S, .15, { c: a, off: .004, fin: FIN.knit, col: S.sp.v & 1 ? stripes(a, b, 78) : (th, y) => mix(b, a, smooth(.15, .6, y)), hem: false }); },
  shorts(S) { skinLeg(S, .1, .5); pants(S, .44, { c: S.c.bot, off: y => .012 + .014 * smooth(.56, .44, y) }); },
  tights(S) { pants(S, .15, { c: S.c.bot, off: .004, fin: FIN.knit, hem: false }); },
  hotpants(S) { skinLeg(S, .1, .62); pants(S, .555, { c: S.c.bot, off: .010, fin: S.sp.v & 1 ? FIN.sequin : FIN.cloth }); },
};
function skinLeg(S, y0, y1) { leg(S, y0, y1, { c: S.skin, fin: FIN.skin, cap1: 0, ao: y => lerp(1, .8, smooth(.4, .56, y)) }); }
const HEM = .72;
function collar(S, y, r, c, fin) { const [a, b, z] = S.tp(y); S.s.hoop(ring([0, y, z], [b + r, a + r], [0, 1, 0], S.s.q ? 12 : 18), [.009, .012], { n: 6, c, fin: fin || FIN.cloth, w: W.torso }); }
function topBody(S, y0, y1, o) { torso(S, y0, y1, Object.assign({ off: y => .014 + .010 * smooth(y0 + .06, y0, y) }, o)); if (S.s.q < 2) { const [a, b, z] = S.tp(y0); S.s.hoop(ring([0, y0 + .005, z], [b + .024, a + .024], [0, 1, 0], S.s.q ? 14 : 20), [.007, .012], { n: 6, c: shadeOf(o.c, .18), fin: o.fin || FIN.cloth, w: W.torso }); } }
const skinTop = (S, y0, y1) => torso(S, y0, y1, { c: S.skin, fin: FIN.skin });
const skinArm = (S, x0, x1 = .605) => arm(S, x0, x1, { c: S.skin, fin: FIN.skin, cap0: x0 < .14 ? 2 : 0 });
const TOPS = {
  tee(S) { const c = S.c.top; skinTop(S, 1.085, 1.235); topBody(S, HEM, 1.12, { c, col: S.pat && ((th, i, r, p) => S.pat(th, p[1])) }); skinArm(S, .24); arm(S, .11, .315, { c, off: x => .014 + .014 * smooth(.22, .315, x) }); collar(S, 1.118, .016, S.acc); },
  tank(S) { const c = S.c.top; skinTop(S, 1.0, 1.235); skinArm(S, .11); topBody(S, HEM, 1.045, { c, col: S.pat && ((th, i, r, p) => S.pat(th, p[1])) }); if (S.s.q < 2) for (const e of [-1, 1]) S.s.tube([[e * .092, 1.03, .112], [e * .098, 1.10, .078], [e * .1, 1.128, .0], [e * .098, 1.10, -.085], [e * .092, 1.03, -.112]], [[.024, .008], [.022, .008], [.022, .008], [.022, .008], [.024, .008]], { n: 7, up: [e, .1, 0], c, fin: FIN.cloth, w: W.torso }); collar(S, 1.045, .013, shadeOf(c, .15)); },
  crop(S) { const c = S.c.top; skinTop(S, .74, .95); skinTop(S, 1.02, 1.235); skinArm(S, .11); topBody(S, .905, 1.05, { c, fin: S.sp.v & 1 ? FIN.sequin : FIN.cloth }); if (S.s.q < 2) for (const e of [-1, 1]) S.s.tube([[e * .085, 1.035, .115], [e * .095, 1.10, .076], [e * .092, 1.13, .0], [e * .095, 1.10, -.083], [e * .085, 1.035, -.112]], .011, { n: 6, c, fin: FIN.cloth, w: W.torso }); if (S.s.q === 0) S.s.blob([0, .80, S.tp(.8)[1] + S.tp(.8)[2] - .002], [.007, .010, .005], { n: 8, m: 5, c: shadeOf(S.skin, .6), fin: FIN.skin, w: W.torso }); },
  long(S) { const c = S.c.top; skinTop(S, 1.09, 1.235); topBody(S, HEM, 1.12, { c, col: S.pat && ((th, i, r, p) => S.pat(th, p[1])) }); arm(S, .11, .592, { c, off: .013, col: S.pat && ((th, x) => S.pat(th, 1.09 - x)) }); cuffs(S, .588, .016, shadeOf(c, .15)); collar(S, 1.122, .016, shadeOf(c, .1)); },
  hoodie(S) { const c = S.c.top; skinTop(S, 1.09, 1.235); topBody(S, .69, 1.13, { c, fin: FIN.knit, off: y => .026 + .012 * smooth(.76, .69, y) }); arm(S, .11, .592, { c, fin: FIN.knit, off: x => .022 + .010 * Math.sin(smooth(.2, .58, x) * Math.PI) }); cuffs(S, .588, .02, shadeOf(c, .15)); S.s.w = W.torso; S.s.blob([0, 1.135, -.105], [.14, .085, .085], { c, fin: FIN.knit, n: 14, m: 9, rot: [.4, 0, 0], aof: d => lerp(1, .5, smooth(.4, 1, d[1])) }); S.s.hoop(ring([0, 1.142, -.02], [.118, .112], [0, 1, .28]), [.028, .034], { n: 8, c: lightOf(c, .08), fin: FIN.knit }); if (S.s.q < 2) { S.s.cloth((u, v) => { const a = lerp(-.95, .95, u) + Math.PI / 2, y = lerp(.87, .755, v), [A, D, z] = S.tp(y); return [Math.cos(a) * (A + .040), y, z + Math.sin(a) * (D + .043)]; }, 8, 3, { th: .014, c: shadeOf(c, .12), fin: FIN.knit, w: W.torso }); for (const e of [-1, 1]) S.s.tube([[e * .035, 1.12, .112], [e * .04, 1.06, .148], [e * .042, .99, .154]], .0055, { n: 5, c: hex(0xfff4e0), w: W.torso }); } },
  shirt(S) { const c = S.c.top; skinTop(S, 1.0, 1.235); skinArm(S, .36); topBody(S, .69, 1.12, { c, col: S.pat && ((th, i, r, p) => S.pat(th, p[1])), off: y => .017 + .012 * smooth(.76, .69, y) }); arm(S, .11, .40, { c, off: x => .017 + .008 * smooth(.3, .4, x), col: S.pat && ((th, x) => S.pat(th, 1.09 - x)) }); lapels(S, c); if (S.s.q < 2) for (let i = 0; i < 4; i++) { const y = 1.02 - i * .08, t = S.tp(y); S.s.blob([0, y, t[2] + t[1] + .017], [.0085, .0085, .005], { n: 7, m: 4, c: S.acc, fin: FIN.gloss, w: W.torso }); } },
  bare(S) { skinTop(S, .72, 1.235); skinArm(S, .11);  },
  harness(S) { TOPS.bare(S); const c = hex(0x2a2030), l = FIN.leather; if (S.s.q === 2) return; for (const e of [-1, 1]) { const f = [], b = []; for (let i = 0; i <= 6; i++) { const t = i / 6, y = lerp(.86, 1.115, t), [a, d, z] = S.tp(y), an = lerp(1.15, .55, t) * e, x = Math.sin(an) * a * .98; f.push([x, y, z + Math.cos(an) * d + .006]); b.push([x, y, z - Math.cos(an) * d - .006]); } S.s.tube(f, [[.006, .014]].concat(Array(6).fill([.006, .014])), { n: 6, up: [0, 0, 1], c, fin: l, w: W.torso }); S.s.tube(b, Array(7).fill([.006, .014]), { n: 6, up: [0, 0, 1], c, fin: l, w: W.torso }); } const t = S.tp(.86); S.s.hoop(ring([0, .86, t[2]], [t[1] + .006, t[0] + .006], [0, 1, 0], 18), [.007, .016], { n: 6, c, fin: l, w: W.torso }); S.s.hoop(ring([0, .985, S.tp(.985)[2] + S.tp(.985)[1] + .008], .028, [0, 0, 1], 12), .007, { n: 6, c: hex(0xffd36b), fin: FIN.metal, w: W.torso }); },
  suit(S) { const c = S.c.top; skinTop(S, 1.09, 1.235); torso(S, .70, 1.12, { c, off: .016 }); arm(S, .11, .592, { c, off: .015 }); cuffs(S, .588, .018, shadeOf(c, .2)); lapels(S, c); if (S.s.q < 2) S.s.tube([.72, .80, .88, .96, 1.04].map(y => { const t = S.tp(y); return [0, y, t[2] + t[1] + .017]; }), [.007, .007, .007, .007, .007], { n: 5, c: shadeOf(c, .5), fin: FIN.metal, w: W.torso }); },
};
function cuffs(S, x, off, c, fin) { if (S.s.q) return; for (const e of [1, -1]) { const r = ARM(x)[0] * S.T.limb + off; S.s.hoop(ring([e * x, 1.088, 0], r, [1, 0, 0], 12), [.009, .013], { n: 6, c, fin: fin || FIN.cloth, w: W.arm }); } }
function lapels(S, c) { if (S.s.q === 2) return; for (const e of [-1, 1]) S.s.cloth((u, v) => { const y = lerp(1.135, 1.02, v), w = lerp(.055, .004, v * v), x = e * lerp(.012 + .035 * (1 - v), .012 + .035 * (1 - v) + w, u), t = S.tp(y); return [x, y + .01 * (1 - v) * u, t[2] + t[1] * Math.sqrt(Math.max(.1, 1 - (x / (t[0] + .02)) ** 2)) + .024 + .012 * u * (1 - v)]; }, 4, 5, { th: .008, c: lightOf(c, .15), w: W.torso, center: [0, 1.05, 0] }); }
// the outline of a coat or skirt at height y: the body above the hips, flaring below
const drape = (S, y, off, fl) => { const [a, b, z] = S.tp(Math.max(y, .66)), d = Math.max(0, .70 - y); return [a + off + d * fl, b + off + d * fl * .9, z]; };
function coat(S, o) { // open at the front; gap(v) half-angle of the opening
  const y0 = o.y0, y1 = o.y1 || 1.115, off = o.off || .035;
  S.s.cloth((u, v) => { const y = lerp(y1, y0, v), g = o.gap ? o.gap(v) : .5, a = Math.PI / 2 + g + u * (TAU - 2 * g), [A, D, z] = drape(S, y, off * (v < .06 ? .55 : 1), o.fl || .22), k = o.bump ? 1 + o.bump(u, v) : 1; return [Math.cos(a) * A * k, y + (o.hem ? o.hem(u, v) : 0), z + Math.sin(a) * D * k]; }, o.nu || 26, o.nv || 12, { th: o.th || .016, c: o.c, col: o.col, lining: o.lining, fin: o.fin, w: W.coat(o.sk == null ? .7 : o.sk), aof: o.aof, center: [0, .9, 0] });
}
const tier = (v, n) => { const x = v * n + 1e-6; return [Math.floor(x), x - Math.floor(x)]; };
const furBump = (n, k, R) => (u, v) => { const [r, f] = tier(v, R); return k * (f * 1.5 + .45 * f * Math.sin(u * n * TAU + r * 2.4)) - .01; };
const furCol = (c, t, R) => (u, v) => { const [r, f] = tier(v, R); return mix(shadeOf(c, .42), lightOf(t || c, .24), clamp(f * 1.15 + .16 * Math.sin(u * 9 * TAU + r * 2.4), 0, 1)); };
const COATS = {
  fur(S) {
    const c = S.c.coat, t = S.sp.v & 2 ? S.acc : c, y0 = [.33, .52, .24][S.sp.v % 3], Rw = S.s.q === 0 ? (y0 > .5 ? 4 : 5) : 3;
    const cl = furCol(c, t, Rw), col = (u, v) => mix(cl(u, v), t, .5 * smooth(.6, 1, v));
    coat(S, { y0, off: .040, th: .034, gap: v => lerp(.42, .62, v), fl: .26, c, col, lining: S.sp.v & 1 ? hex(0x4a1f5c) : shadeOf(S.acc, .3), fin: FIN.fur, bump: furBump(9, .11, Rw), nu: 32, nv: S.s.q === 0 ? Rw * 3 / .84 : 18 });
    const xs = (x, f) => { const [r, k] = tier((x - .115) / .46, 4); return f(r, k); }; arm(S, .115, .575, { c, off: x => xs(x, (r, k) => .024 + .030 * k), fin: FIN.fur, mod: (th, i) => 1 + .05 * Math.sin(th * 4 + i * 2.5), col: (th, x) => xs(x, (r, k) => mix(shadeOf(c, .42), lightOf(t, .24), k * 1.1 > 1 ? 1 : k * 1.1)), n: 12, cap1: 1, step: .46 / 12 });
    furRing(S, ring([0, 1.125, -.005], [.108, .128], [0, 1, .22], S.s.q ? 12 : 20), .050, t === c ? lightOf(c, .15) : t, W.torso); for (const e of [1, -1]) furRing(S, ring([e * .572, 1.088, 0], .044, [1, 0, 0], S.s.q ? 8 : 12), .034, t === c ? lightOf(c, .15) : t, W.arm);
  },
  denim(S) { const c = S.c.coat; coat(S, { y0: .72, off: .030, th: .014, gap: v => lerp(.34, .5, v), c, fin: FIN.cloth }); arm(S, .115, .585, { c, off: .022 }); cuffs(S, .58, .026, lightOf(c, .2)); collarFlaps(S, lightOf(c, .15)); hemBand(S, .735, .036, shadeOf(c, .15), .5); if (S.s.q === 0) { for (const e of [-1, 1]) patchOn(S, e * .85, .98, .045, .038, shadeOf(c, .14), .034); patchOn(S, Math.PI, .96, .085, .085, S.acc, .034, .5); patchOn(S, Math.PI, .96, .05, .05, S.c.glowC, .042, .5, FIN.soft); } },
  vest(S) { const c = S.c.coat; coat(S, { y0: S.vestY || .70, off: .032, th: .018, gap: v => lerp(.36, .72, v), c, fin: S.sp.v & 1 ? FIN.leather : FIN.cloth, col: S.sp.v & 2 ? (u, v) => (Math.sin(u * 30) > .55 ? S.acc : c) : undefined }); if (S.sp.v & 1) furRing(S, ring([0, 1.118, -.005], [.098, .115], [0, 1, .25], S.s.q ? 12 : 18), .038, lightOf(S.acc, .3), W.torso); else collarFlaps(S, lightOf(c, .15)); if (S.s.q === 0) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) patchOn(S, e * .95, .98 - i * .075, .013, .013, i % 2 ? S.acc : S.c.glowC, .036, .5, FIN.gloss); },
  robe(S) { const c = S.c.coat, a = S.acc; coat(S, { y0: .26, off: .030, th: .014, gap: v => lerp(.22, .34, v), fl: .30, c, sk: .8, col: S.pat ? (u, v) => v > .93 ? a : S.pat(u * TAU, 1.1 - v * .85) : (u, v) => v > .93 ? a : mix(c, shadeOf(c, .2), .5 + .5 * Math.sin(u * 44)) }); arm(S, .115, .56, { c, off: x => .018 + .02 * smooth(.3, .56, x), droop: x => .055 * smooth(.32, .56, x), col: (th, x) => x > .53 ? a : c }); bandAround(S, .81, .040, .026, a); frontEdge(S, a, .26, [.22, .34], .034); },
  poncho(S) { const c = S.c.coat, a = S.acc; const cs = [c, a, S.c.top, c, S.c.glowC, c]; S.s.cloth((u, v) => { const A = u * TAU, r = lerp(.085, .335, v), y = 1.135 - .02 * v - .30 * v * v - (1 - Math.abs(Math.cos(A))) * .16 * v, k = 1 - .30 * (1 - Math.abs(Math.cos(A))) * smooth(.2, 1, v) + .02 * Math.sin(A * 9) * v; return [Math.cos(A) * r * k * 1.02, y, Math.sin(A) * r * k * .92 - .004]; }, 30, 10, { closed: true, th: .012, center: [0, .9, 0], col: (u, v) => cs[Math.min(5, Math.floor(v * 7.2)) % 6], fin: FIN.knit, w: (x, y, z) => { const l = smooth(.16, .30, Math.abs(x)) * .75; return [B.chest, 1 - l, x > 0 ? B.upperarml : B.upperarmr, l]; } }); },
  cape(S) { cape(S, S.c.coat, S.acc); },
  cloak(S) { cape(S, S.c.coat, S.acc, .16, .84); S.s.hoop(ring([0, 1.128, -.01], [.10, .112], [0, 1, .3], 18), [.036, .042], { n: 9, c: S.c.coat, fin: FIN.cloth, w: W.torso }); },
  tails(S) { const c = S.c.coat; coat(S, { y0: .34, off: .028, th: .014, gap: v => v < .45 ? lerp(.36, .5, v / .45) : lerp(.5, 1.75, smooth(.45, .75, v)), fl: .16, c, sk: .75, col: (u, v) => v > .95 || u < .03 || u > .97 ? S.acc : c, nv: 14 }); arm(S, .115, .585, { c, off: .021 }); cuffs(S, .57, .030, S.acc); collarFlaps(S, S.acc); if (S.s.q < 2) { for (const e of [-1, 1]) { S.s.blob([e * .168, 1.128, 0], [.05, .018, .055], { n: 12, m: 7, c: hex(0xffd36b), fin: FIN.metal, w: W.torso, rot: [0, 0, e * -.35] }); for (let i = 0; i < 3; i++) patchOn(S, e * .62, .99 - i * .07, .011, .011, hex(0xffd36b), .038, .7, FIN.metal); } } },
};
function furRing(S, pts, r, c, w) { S.s.hoop(pts, r, { n: 10, c, fin: FIN.fur, w, mod: (th, i) => 1 + .16 * Math.sin(th * 3 + i * 2.2) * Math.cos(i * 1.7), col: (t, th) => mix(shadeOf(c, .28), lightOf(c, .25), .5 + .5 * Math.sin(th * 3 + t * 60)) }); }
// a small rounded slab on the coat at angle an (0 = front, PI = back) and height y
function patchOn(S, an, y, w, h, c, off, th = .4, fin) { const [a, b, z] = S.tp(y), x = Math.sin(an) * (a + off), zz = z + Math.cos(an) * (b + off); S.s.blob([x, y, zz], [w, h, .010 + th * .008], { n: 12, m: 7, rot: [0, an, 0], c, fin: fin || FIN.cloth, w: W.torso }); }
function collarFlaps(S, c) { if (S.s.q === 2) return; S.s.cloth((u, v) => { const g = .32, a = Math.PI / 2 + g + u * (TAU - 2 * g), r = lerp(0, .052, v), fold = Math.sin(v * Math.PI) * .018, [A, D, z] = S.tp(1.125); return [Math.cos(a) * (A + .018 + r), 1.150 - .05 * v * v + fold, z + Math.sin(a) * (D + .022 + r)]; }, 18, 3, { th: .010, c, w: W.torso, center: [0, 1.0, 0], flipN: false }); }
function hemBand(S, y, off, c, gap) { if (S.s.q === 2) return; S.s.cloth((u, v) => { const a = Math.PI / 2 + gap + u * (TAU - 2 * gap), yy = lerp(y + .016, y - .022, v), [A, D, z] = drape(S, yy, off, .1); return [Math.cos(a) * A, yy, z + Math.sin(a) * D]; }, 22, 2, { th: .016, c, w: W.coat(.5), center: [0, y, 0] }); }
function bandAround(S, y, off, h, c, fin) { const [A, D, z] = S.tp(y); S.s.hoop(ring([0, y, z], [D + off, A + off], [0, 1, 0], S.s.q ? 14 : 22), [.010, h], { n: 8, c, fin: fin || FIN.cloth, w: W.torso }); }
function frontEdge(S, c, y0, gap, off, fin) { if (S.s.q === 2) return; for (const e of [-1, 1]) { const p = []; for (let i = 0; i <= 10; i++) { const v = i / 10, y = lerp(1.115, y0 + .005, v), g = lerp(gap[0], gap[1], v), [A, D, z] = drape(S, y, off, .30); p.push([Math.sin(g) * A * e, y, z + Math.cos(g) * D + .004]); } S.s.tube(p, fin === FIN.glow ? .0075 : p.map(() => [.018, .009]), { n: 6, up: [1, 0, 0], c, fin: fin || FIN.cloth, w: W.coat(.75) }); } }
function cape(S, c, a, y0 = .30, wrap = .62) { const sp = S.pat; S.s.cloth((u, v) => { const an = lerp(-Math.PI * wrap, Math.PI * wrap, u), y = lerp(1.13, y0, v), fl = lerp(.012, .17, smooth(0, 1, v)), [A, D, z] = drape(S, y, .030, .05), fold = 1 + .06 * Math.sin(u * 30) * smooth(.1, .8, v), rx = lerp(A * .72, A + fl, smooth(0, .16, v)), rz = lerp(D * .8, D + fl * 1.1, smooth(0, .2, v)); return [-Math.sin(an) * rx * fold, y - .02 * Math.cos(u * 30) * smooth(.9, 1, v), z - Math.cos(an) * rz * fold - .004]; }, 26, 11, { th: .012, lining: a, col: (u, v) => v > .93 ? a : sp ? sp(u * 5, 1.1 - v) : mix(c, shadeOf(c, .28), .5 - .5 * Math.sin(u * 30) * smooth(.1, .5, v)), w: W.coat(.55), center: [0, .8, .2] }); if (S.s.q < 2) S.s.hoop(ring([0, 1.132, -.008], [.075, .088], [0, 1, .2], 16), .014, { n: 7, c: a, fin: FIN.metal, w: W.torso }); }
const SKIRTS = {
  tutu(S) { // net petticoats: soft scalloped discs, pleats painted from the waist outward
    const c = S.c.skirt || S.acc, L = S.s.q === 2 ? [[.32, .0]] : S.s.q === 1 ? [[.33, .005], [.31, -.065]] : [[.265, .030], [.335, -.010], [.31, -.070]]; L.forEach(([r, dy], k) => { const cc = k === 0 ? lightOf(c, .32) : k === 1 ? c : shadeOf(c, .22), nn = 11, ph = k * 1.6; S.s.cloth((u, v) => { const a = u * TAU, sw = Math.abs(Math.sin(a * nn / 2 + ph)), rr = lerp(.115, r, Math.pow(v, .8)) * (1 - .075 * (1 - sw) * v * v); return [Math.cos(a) * rr * 1.05, .782 + dy * v * 1.5 - .075 * v * v + .018 * (sw - .5) * v, Math.sin(a) * rr]; }, S.s.q === 0 ? 66 : 60, 4, { closed: true, th: .018, minu: 18, center: [0, .5, 0], col: (u, v) => { const sw = Math.abs(Math.sin(u * PI * nn + ph)); return mix(shadeOf(cc, .45), lightOf(cc, .25), smooth(.05, 1, v) * (.45 + .55 * sw)); }, fin: FIN.knit, w: W.skirt(.80, .55) }); }); bandAround(S, .785, .016, .022, S.c.top || c); },
  long(S) { const c = S.c.skirt || S.c.bot; skirt(S, .2, .30, c); }, midi(S) { skirt(S, .40, .36, S.c.skirt || S.c.bot); },
  kilt(S) { const c = S.c.bot, a = S.acc; S.s.cloth((u, v) => { const y = lerp(.80, .42, v), [A, D, z] = drape(S, y, .018, .22), an = u * TAU, k = 1 + (.5 - ((u * 22) % 1)) * .07 * v; return [Math.cos(an) * A * k, y, z + Math.sin(an) * D * k]; }, 44, 6, { closed: true, th: .010, center: [0, .6, 0], col: (u, v) => (Math.floor(v * 7) % 3 === 1 ? a : Math.floor(u * 22) % 3 === 1 ? mix(c, a, .45) : c), w: W.skirt(.76, .85) }); bandAround(S, .795, .02, .02, hex(0x3a2a22), FIN.leather); },
};
function skirt(S, y0, fl, c) { S.s.cloth((u, v) => { const y = lerp(.80, y0, v), [A, D, z] = drape(S, y, .014, fl), an = u * TAU, k = 1 + .05 * Math.sin(an * 11) * smooth(.15, 1, v); return [Math.cos(an) * A * k, y, z + Math.sin(an) * D * k]; }, 36, 8, { closed: true, th: .010, center: [0, .5, 0], col: (u, v) => { const t = S.sp.v & 1 && v > .55 ? (Math.floor(v * 14) % 2 ? S.acc : c) : c; return mix(t, shadeOf(t, .3), .5 - .5 * Math.sin(u * TAU * 11) * smooth(.1, .5, v)); }, w: W.skirt(.78, .85) }); bandAround(S, .795, .017, .018, S.acc); }

// ================= hats, on top of the hair =================
const HX = .238, HZ = .246, HC = .004; // inside of a hat at the brow line
const hoopH = (y, rx, rz, z = HC, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * rx, y, z + Math.sin(a) * rz]; });
const crown = (S, rows, o) => S.s.loft(rows.map(([y, a, b, z, x]) => ({ p: [x || 0, y, HC + (z || 0)], a, b })), Object.assign({ n: 24, w: W.head, cap1: 2, round: .3 }, o));
function brim(S, y, r, o) { S.s.cloth((u, v) => { const a = u * TAU, c = Math.cos(a), k = Math.sin(a), rr = lerp(.215, r, v), up = (o.curl || 0) * c * c * v * v - (o.dip || 0) * k * k * v * v; return [c * rr * (o.sx || 1), y + up + (o.wave ? o.wave * Math.sin(a * 5) * v * v : 0), HC + k * rr * (o.sz || 1.03)]; }, 34, 4, { closed: true, th: o.th || .016, c: o.c, col: o.col, fin: o.fin, w: W.head, center: [0, y - 1, 0], lining: o.lining || shadeOf(o.c, .4) }); }
const HATS = {
  wide(S) { const c = S.c.hat; brim(S, 1.565, .43, { c, curl: .085, dip: .03, fin: FIN.leather }); crown(S, [[1.55, HX, HZ], [1.60, .225, .235], [1.68, .205, .215], [1.745, .185, .175, -.01]], { c, fin: FIN.leather, mod: (th, i) => i > 2 ? 1 - .12 * Math.pow(Math.abs(Math.sin(th)), 6) : 1 }); S.s.hoop(hoopH(1.592, .234, .242), [.010, .020], { n: 7, c: S.acc, w: W.head }); feather(S, [.225, 1.60, -.04], S.c.glowC); },
  ranger(S) { const c = S.c.hat; brim(S, 1.565, .445, { c, dip: .012, curl: .012, th: .018, fin: FIN.cloth }); crown(S, [[1.55, HX, HZ], [1.62, .222, .230], [1.70, .19, .198], [1.765, .125, .13], [1.79, .06, .06]], { c, mod: (th, i) => i > 0 && i < 5 ? 1 - .13 * Math.pow(Math.abs(Math.cos(th * 2)), 3) : 1, col: (th, i) => mix(c, shadeOf(c, .35), Math.pow(Math.abs(Math.cos(th * 2)), 3) * .7) }); S.s.hoop(hoopH(1.592, .236, .244), [.012, .021], { n: 7, c: S.c.glowC, fin: [.75, .6, 0, 0], w: W.head }); S.s.blob([0, 1.655, .225], [.036, .042, .014], { n: 12, m: 7, c: hex(0xffd36b), fin: FIN.metal, w: W.head, rot: [-.18, 0, 0] }); },
  top(S) { const c = S.c.hat; brim(S, 1.565, .355, { c, curl: .05, fin: FIN.cloth }); crown(S, [[1.55, HX, HZ], [1.60, .222, .228], [1.70, .215, .222], [1.80, .222, .23], [1.885, .238, .246]], { c, round: .1, fin: FIN.cloth }); S.s.hoop(hoopH(1.60, .230, .238), [.010, .030], { n: 7, c: S.acc, fin: FIN.sequin, w: W.head }); feather(S, [-.22, 1.62, .02], S.c.glowC); },
  wizard(S) { const c = S.c.hat; brim(S, 1.565, .42, { c, wave: .022, dip: .02 }); crown(S, [[1.55, HX, HZ], [1.62, .20, .205], [1.72, .15, .155, -.012], [1.83, .105, .105, -.04, .012], [1.92, .068, .068, -.085, .03], [1.98, .038, .038, -.145, .05], [1.985, .02, .02, -.19, .06]], { c, round: 1, col: S.starry && ((th, i, r, p) => S.starry(p)) , mod: (th, i) => 1 + .05 * Math.sin(th * 3 + i * 2) }); S.s.hoop(hoopH(1.60, .222, .228), [.012, .026], { n: 7, c: S.acc, w: W.head }); S.s.blob([.06, 1.975, -.205], [.034, .034, .034], { n: 10, m: 7, c: S.c.glowC, fin: FIN.soft, w: W.head }); if (S.s.q < 2) for (let k = 0; k < 5; k++) { const a = k * 1.35 + .7, y = 1.655 + (k % 2) * .07, r = .185 - (k % 2) * .035; S.s.blob([Math.cos(a) * r, y, Math.sin(a) * r], [.018, .018, .010], { n: 8, m: 5, c: hex(0xffe08a), fin: [.35, .4, .2, 0], w: W.head, rot: [0, Math.PI / 2 - a, 0] }); } },
  beanie(S) { const c = S.c.hat; crown(S, [[1.555, HX, HZ], [1.60, .238, .246], [1.66, .222, .230], [1.72, .175, .182, -.01], [1.755, .11, .115, -.02]], { c, fin: FIN.knit, round: .4, col: (th, i, r, p) => mix(c, S.acc, smooth(.012, .006, Math.abs(p[1] - 1.66))) }); S.s.hoop(hoopH(1.565, .237, .246), [.018, .032], { n: 9, c: lightOf(c, .14), fin: FIN.knit, w: W.head, mod: (th, i) => 1 + .05 * (i % 2) }); S.s.blob([0, 1.815, -.025], [.062, .058, .062], { n: 14, m: 9, c: S.acc, fin: FIN.fur, w: W.head, def: d => 1 + .1 * Math.sin(d[0] * 14) * Math.sin(d[1] * 13) * Math.sin(d[2] * 14) }); },
  bucket(S) { const c = S.c.hat; crown(S, [[1.545, HX + .012, HZ + .012], [1.62, .225, .232], [1.70, .200, .206], [1.725, .16, .165]], { c, round: .15, col: S.pat && ((th, i, r, p) => S.pat(th, p[1])) }); S.s.cloth((u, v) => { const a = u * TAU, r = lerp(.232, .325, v); return [Math.cos(a) * r, 1.572 - .085 * v + .006 * Math.sin(a * 6) * v, HC + Math.sin(a) * r * 1.02]; }, 30, 3, { closed: true, th: .012, c, col: (u, v) => v > .8 ? S.acc : c, w: W.head, center: [0, 1.2, 0] }); },
  furhat(S) { const c = S.c.hat; crown(S, [[1.535, HX, HZ], [1.555, .265, .273], [1.60, .284, .29], [1.66, .286, .292], [1.72, .262, .268], [1.765, .20, .205], [1.79, .12, .125]], { n: 34, c, fin: FIN.fur, mod: (th, i) => 1 + .035 * Math.sin(th * 7 + i * 2.4), col: (th, i) => mix(shadeOf(c, .22), lightOf(c, .2), .5 + .5 * Math.sin(th * 7 + i * 2.4)) }); if (S.sp.v & 1) for (const e of [-1, 1]) S.s.blob([e * .245, 1.40, 0], [.034, .13, .075], { n: 12, m: 9, c, fin: FIN.fur, w: W.head, rot: [0, 0, e * .1], def: d => 1 + .07 * Math.sin(d[1] * 14 + d[2] * 9) }); },
  cap(S) { const c = S.c.hat; crown(S, [[1.55, HX, HZ], [1.61, .234, .242], [1.655, .275, .28, -.012], [1.695, .262, .268, -.018], [1.715, .16, .165, -.018]], { c, round: .1 }); S.s.hoop(hoopH(1.578, .238, .246), [.009, .024], { n: 7, c: S.acc, w: W.head }); S.s.cloth((u, v) => { const a = lerp(.35, Math.PI - .35, u), r = lerp(.225, .345, v * Math.sin((u * .8 + .1) * Math.PI) ** .5); return [Math.cos(a) * r * .93, 1.562 - .05 * v * v, HC + Math.sin(a) * r * 1.05]; }, 14, 3, { th: .012, c: shadeOf(c, .75), fin: FIN.gloss, w: W.head, center: [0, 1, 0] }); S.s.blob([0, 1.628, .262], [.036, .034, .014], { n: 12, m: 7, c: hex(0xffd36b), fin: FIN.metal, w: W.head }); },
  turban(S) { const c = S.c.hat; for (let k = 0; k < 4; k++) S.s.hoop(hoopH(1.572 + k * .046, .236 - k * k * .012, .244 - k * k * .012).map((p, i) => [p[0], p[1] + .022 * Math.sin(i / 22 * TAU + k * 2), p[2]]), [.036, .036], { n: 9, c: k % 2 ? lightOf(c, .12) : c, w: W.head }); S.s.blob([0, 1.70, 0], [.17, .07, .175], { c, w: W.head, n: 14, m: 8 }); S.s.blob([0, 1.64, .268], [.030, .036, .016], { n: 11, m: 7, c: S.c.glowC, fin: [.3, .15, 0, 0], w: W.head }); },
  flowers(S) { const cs = [S.c.top, S.acc, S.c.glowC, hex(0xffffff), S.c.coat], n = S.s.q === 0 ? 11 : S.s.q === 1 ? 9 : 7, r = rng(S.sp.seed + 21); S.s.hoop(hoopH(1.60, .226, .234), .012, { n: 6, c: hex(0x4c8a3a), w: W.head }); for (let i = 0; i < n; i++) { const a = i / n * TAU + .28, k = .85 + r() * .5, c = cs[i % cs.length], p = [Math.cos(a) * .236, 1.605 + .012 * Math.sin(i * 2.2), HC + Math.sin(a) * .244]; S.s.blob(p, [.050 * k, .050 * k, .028], { n: S.s.q ? 9 : 15, m: 7, c, w: W.head, rot: [0, Math.PI / 2 - a, i], fin: FIN.knit, def: d => 1 + .2 * Math.cos(Math.atan2(d[1], d[0]) * 5), col: d => mix(shadeOf(c, .35), c, smooth(.1, .8, Math.hypot(d[0], d[1]))) }); if (S.s.q < 2) S.s.blob([p[0] * 1.1, p[1], HC + (p[2] - HC) * 1.1], [.016 * k, .016 * k, .012], { n: 7, m: 5, c: hex(0xffc83a), w: W.head }); if (S.s.q === 0 && i % 2) S.s.blob([Math.cos(a + .28) * .24, 1.585, HC + Math.sin(a + .28) * .248], [.034, .014, .012], { n: 7, m: 5, c: hex(0x5fa045), w: W.head, rot: [0, Math.PI / 2 - a, .6] }); } },
  horns(S) { const c = S.c.hat; band(S, S.acc); for (const e of [-1, 1]) S.s.tube([[e * .15, 1.66, .07], [e * .205, 1.75, .08], [e * .225, 1.85, .05], [e * .19, 1.94, .0], [e * .13, 1.985, .0]], t => .047 * Math.pow(1 - t, .7) + .007, { n: 10, cf: t => Math.floor(t * 9) % 2 ? shadeOf(c, .12) : mix(c, S.c.glowC, smooth(.5, 1, t) * .6), fin: FIN.gloss, w: W.head }); },
  ears(S) { const c = S.c.hat, kind = S.sp.v % 3, H = [[.055, .145, .02], [.052, .27, -.03], [.082, .085, 0]][kind]; band(S, shadeOf(c, .3)); for (const e of [-1, 1]) { const p = [e * (kind === 1 ? .085 : .145), 1.71 + H[1] * .6, .0]; const def = kind === 0 ? d => (d[1] > 0 ? 1 - .45 * d[1] * Math.abs(d[0]) : 1) : () => 1, rot = [-.1, 0, e * (kind === 1 ? -.14 : -.34)]; S.s.blob(p, [H[0], H[1], .026], { n: 13, m: 10, c, fin: FIN.fur, w: W.head, rot, def }); S.s.blob(add3(p, [0, -.01, .015]), [H[0] * .62, H[1] * .72, .018], { n: 11, m: 8, c: mix(hex(0xff8ab0), S.c.glowC, .2), fin: FIN.knit, w: W.head, rot, def }); } },
  antennae(S) { band(S, S.acc); for (const e of [-1, 1]) { const p = [[e * .09, 1.71, .03], [e * .12, 1.83, .05], [e * .16, 1.92, .09], [e * .20, 1.97, .13]]; S.s.tube(p, .009, { n: 6, c: S.acc, fin: FIN.metal, w: W.head }); S.s.blob(p[3], [.040, .040, .040], { n: 12, m: 8, c: S.c.glowC, fin: FIN.glow, w: W.head }); } },
  halo(S) { band(S, hex(0xffd36b), FIN.metal); const n = S.s.q === 0 ? 11 : 9; for (let i = 0; i < n; i++) { const a = lerp(-1.25, 1.25, i / (n - 1)), h = .15 + .08 * (i % 2 ? 0 : 1) + .05 * Math.cos(a), b = [Math.sin(a) * .215, 1.60 + Math.cos(a) * .10, .02], d = [Math.sin(a), Math.cos(a), 0]; S.s.tube([b, add3(b, sc(d, h * .55)), add3(b, sc(d, h))], t => [.017 * (1 - t * .8), .010 * (1 - t * .7)], { up: [0, 0, 1], n: 6, c: hex(0xffcf5a), fin: FIN.metal, w: W.head }); S.s.blob(add3(b, sc(d, h + .008)), [.016, .016, .016], { n: 8, m: 6, c: S.c.glowC, fin: FIN.glow, w: W.head }); } },
  helmet(S) { const c = S.c.hat; crown(S, [[1.46, .246, .256], [1.55, .256, .264], [1.64, .245, .252], [1.71, .20, .206], [1.755, .115, .12]], { c, fin: S.c.hatFin || FIN.chrome, round: .4 }); S.s.hoop(hoopH(1.468, .250, .260), [.012, .020], { n: 7, c: S.acc, fin: FIN.gloss, w: W.head }); const n = 6; for (let i = 0; i < n; i++) { const t = i / (n - 1), ph = lerp(.95, -1.25, t), p = [0, HEAD.y + Math.cos(ph) * .285, HC + Math.sin(ph) * .275]; S.s.tube([p, [0, p[1] + Math.cos(ph) * .11 + .01, p[2] + Math.sin(ph) * .11 - .02]], u => [.030 * (1 - .5 * u), .014], { up: [0, -Math.sin(ph), Math.cos(ph)], n: 7, c: S.acc, fin: FIN.fur, w: W.head }); } },
  visor(S) { const c = S.c.hat; crown(S, [[1.43, .252, .258, -.012], [1.52, .262, .268], [1.63, .252, .258], [1.71, .205, .212], [1.755, .11, .115]], { c, fin: FIN.rubber, round: .4 }); S.s.cloth((u, v) => { const a = lerp(.28, Math.PI - .28, u), y = lerp(1.62, 1.44, v); return [Math.cos(a) * .268, y, HC + Math.sin(a) * (.285 + .012 * Math.sin(v * Math.PI))]; }, 16, 4, { th: .008, c: hex(0x1a3350), fin: [.06, .08, .3, 0], w: W.head, center: [0, 1.5, 0] }); S.s.hoop(hoopH(1.632, .262, .272), [.010, .014], { n: 6, c: shadeOf(c, .3), fin: FIN.rubber, w: W.head }); },
  hood(S) { const c = S.c.hat; headShell(S, d => { const f = d[2] > 0 ? Math.hypot(d[0] * 1.12, (d[1] + .06) * .92) : 2; return smooth(.70, .82, f) * smooth(-1.02, -.8, d[1] + (d[2] < 0 ? .2 : 0)); }, d => .055 + .03 * Math.max(0, -d[2]) + .02 * Math.max(0, d[1]), { n: 34, m: 24, c, col: (d, k) => k < .9 ? S.acc : mix(c, shadeOf(c, .25), .5 + .5 * Math.sin(d[1] * 16 + d[2] * 5)), fin: FIN.cloth, w: (x, y) => y < 1.32 ? [B.head, .6, B.chest, .4] : [B.head, 1], def: d => [0, .03 * Math.max(0, d[1]) * Math.max(0, -d[2]), 0] }); S.s.hoop(ring([0, 1.15, -.02], [.115, .125], [0, 1, .2], 18), [.040, .046], { n: 9, c, fin: FIN.cloth, w: W.torso }); },
  goggles(S) { goggles(S, 1.625); },
  greycap(S) { const c = S.c.hat; crown(S, [[1.55, HX, HZ], [1.60, .24, .25], [1.65, .255, .27, .012], [1.68, .20, .21, .02]], { c, round: .1 }); S.s.cloth((u, v) => { const a = lerp(.3, Math.PI - .3, u), r = lerp(.225, .335, v * Math.sin((u * .8 + .1) * Math.PI) ** .5); return [Math.cos(a) * r * .9, 1.572 - .03 * v * v, HC + Math.sin(a) * r * 1.05]; }, 12, 3, { th: .014, c: shadeOf(c, .2), w: W.head, center: [0, 1, 0] }); },
};
function band(S, c, fin) { S.s.tube([-1.45, -1.0, -.5, 0, .5, 1.0, 1.45].map(a => [Math.sin(a) * .236, HEAD.y + Math.cos(a) * .262 + (S.hatOn ? .012 : .035), .015]), [.011, .017], { n: 7, up: [0, 0, 1], c, fin: fin || FIN.gloss, w: W.head }); }
function feather(S, p, c) { if (S.s.q === 2) return; const e = Math.sign(p[0]); S.s.tube([p, add3(p, [e * .03, .10, -.03]), add3(p, [e * .03, .2, -.09]), add3(p, [e * -.01, .27, -.17])], t => [.042 * Math.sin(Math.min(1, t * .9 + .12) * Math.PI) + .004, .008], { n: 7, up: [.9, .2, .4], cf: t => mix(shadeOf(c, .2), lightOf(c, .3), t), fin: FIN.feather, w: W.head }); }
function goggles(S, y, on) {
  const s = S.s, up = y - EYE.y, z = on ? .246 : .222 - up * .12, r = .066, c = S.c.goggle || hex(0x3a2a22), l = S.c.glowC, tilt = on ? 0 : -.42;
  s.hoop(hoopH(y - (on ? 0 : .015), on ? .234 : .236, on ? .240 : .243, HC, 24).map(p => [p[0], p[1] - (on ? 0 : .03) * (p[2] > 0 ? -.3 : 1), p[2]]), [.010, .021], { n: 7, c: S.acc, w: W.head });
  if (s.q === 2) { s.blob([0, y, z], [.13, .05, .04], { c: l, fin: FIN.eye, w: W.head, n: 14 }); return; }
  for (const e of [-1, 1]) { const v0 = s.nv, x = e * .078; s.loft([[-.03, r * 1.05], [.0, r * 1.12], [.030, r * 1.08], [.036, r * .95], [.030, r * .84]].map(([dz, a]) => ({ p: [x, y, z + dz], a, b: a * .92, u: [1, 0, 0], v: [0, 1, 0] })), { n: 18, c, fin: FIN.metal, w: W.head, flip: false }); s.blob([x, y, z + .020], [r * .88, r * .80, .024], { n: 16, m: 9, c: l, fin: [.12, .06, .35, 0], w: W.head, col: d => mix(mul(l, .28), lightOf(l, .35), smooth(-.6, .9, d[1] - d[0] * .5)) }); s.xform(v0, s.about([x, y, z], tilt, e * .22, 0)); }
  s.tube([[-.022, y + .004, z + .024], [0, y + .010, z + .03], [.022, y + .004, z + .024]], .010, { n: 6, c, fin: FIN.metal, w: W.head });
}
const EYEWEAR = {
  shades(S) { const s = S.s, v = S.sp.v % 4, c = S.acc, l = v === 3 ? hex(0xff4fa8) : hex(0x1b1526); for (const e of [-1, 1]) { const x = e * .087, y = EYE.y, z = .254; const def = v === 2 ? d => { const a = Math.atan2(d[1], d[0]); return .74 + .2 * Math.abs(Math.cos(a)) + (d[1] > 0 ? .22 * Math.abs(Math.sin(a * 2)) - .12 * Math.pow(Math.abs(Math.sin(a)), 9) : .16 * Math.pow(-d[1], 3)); } : v === 1 ? d => 1 - .12 * Math.max(0, d[1]) : () => 1; const R = v === 0 ? [.066, .066] : v === 1 ? [.074, .058] : v === 2 ? [.084, .080] : [.070, .062]; const v0 = s.nv; s.blob([x, y, z], [R[0], R[1], .017], { n: 20, m: 9, c, fin: FIN.gloss, w: W.head, def }); s.blob([x, y, z + .008], [R[0] * .82, R[1] * .82, .016], { n: 20, m: 9, c: l, fin: [.05, .06, .2, 0], w: W.head, def, col: d => mix(l, lightOf(l, .5), smooth(.2, .9, d[1] - d[0] * .6)) }); s.xform(v0, s.about([x, y, z], 0, e * .24, 0)); if (s.q < 2) s.tube([[e * .150, y + .012, z - .02], [e * .218, y + .012, .15], [e * .236, y, .0]], .008, { n: 5, c, fin: FIN.gloss, w: W.head }); } if (s.q < 2) s.tube([[-.03, EYE.y + .012, .262], [0, EYE.y + .02, .268], [.03, EYE.y + .012, .262]], .008, { n: 5, c, fin: FIN.gloss, w: W.head }); },
  specs(S) { const s = S.s, c = S.acc; if (s.q === 2) return; for (const e of [-1, 1]) { s.hoop(ring([e * .087, EYE.y - .002, .258], [.066, .062], [e * .24, 0, 1], 20), .0065, { n: 6, c, fin: FIN.metal, w: W.head }); s.tube([[e * .150, EYE.y + .012, .236], [e * .222, EYE.y + .01, .13], [e * .238, EYE.y, .0]], .006, { n: 5, c, fin: FIN.metal, w: W.head }); } s.tube([[-.024, EYE.y + .008, .268], [0, EYE.y + .016, .272], [.024, EYE.y + .008, .268]], .006, { n: 5, c, fin: FIN.metal, w: W.head }); },
  goggles(S) { goggles(S, EYE.y, true); },
};
const BEARDS = {
  short(S) { beard(S, .015, .010); stache(S, 1); },
  full(S) { beard(S, .034, .055); stache(S, 1.5); },
  long(S) { BEARDS.full(S); const c = S.browC || S.hairC; S.s.tube([[0, 1.27, .16], [0, 1.18, .195], [0, 1.08, .19], [.004, .98, .175]], t => [.105 * (1 - .75 * t), .05 * (1 - .5 * t)], { n: 14, up: [1, 0, 0], cf: t => mix(c, lightOf(c, .15), t), fin: FIN.hair, mod: th => 1 + .08 * Math.sin(th * 6), w: (x, y) => [B.head, 1 - .55 * smooth(1.22, 1.0, y), B.chest, .55 * smooth(1.22, 1.0, y)] }); S.s.hoop(ring([0, 1.06, .188], [.036, .062], [0, 1, 0], 14), .010, { n: 6, c: S.acc, w: W.torso }); },
  stache(S) { stache(S, 1.25); },
  handlebar(S) { stache(S, 1.3, true); },
};
// from ear to ear under the mouth; like the hair, its upper edge is an edge of the mesh
function beard(S, base, chin) {
  const s = S.s, H = S.H, c = S.browC || S.hairC, n = s.seg(26, 9), m = s.seg(9, 4), v0 = s.nv, i0 = s.I.length, id = [];
  for (let i = 0; i <= m; i++) { const v = i / m, r = []; for (let j = 0; j <= n; j++) { const az = lerp(-1.72, 1.72, j / n), a = Math.abs(az), top = lerp(-.655, .02, smooth(.30, 1.45, a) * .55 + .45 * smooth(.95, 1.6, a)), y = lerp(top, lerp(-.985, -.72, smooth(.6, 1.6, a)), v), k = Math.sqrt(1 - y * y), d = [Math.sin(az) * k, y, Math.cos(az) * k], p = H.P(d), nn = H.N(d), w = .5 + .5 * Math.cos(az * 13 + v * 2), e = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, v * 3.2)) ** 2)) * Math.sqrt(Math.max(0, 1 - ((j / n * 2 - 1) ** 8))), t = lerp(-.004, base + chin * gauss(d[0], d[1] + .8, d[2] - .5, .42) + base * .22 * w, e); r.push(s.vert([p[0] + nn[0] * t, p[1] + nn[1] * t, p[2] + nn[2] * t], hcol(c, w, .30, .08), lerp(.6, 1, e), W.head, FIN.hair)); } id.push(r); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { s.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]); s.tri(id[i][j], id[i + 1][j + 1], id[i][j + 1]); }
  s.finish(v0, i0);
}
function stache(S, k, curl) { if (S.s.q === 2) return; const c = S.browC || S.hairC; for (const e of [-1, 1]) { const p = [S.H.at(e * .004, 1.374, .008), S.H.at(e * .03, 1.374, .014), S.H.at(e * .062, 1.362, .013), curl ? S.H.at(e * .096, 1.372, .022) : S.H.at(e * .086, 1.345, .010)]; if (curl) p.push(S.H.at(e * .108, 1.40, .03), S.H.at(e * .092, 1.412, .036)); S.s.tube(p, t => [(.0135 * (1 - .8 * t) + .003) * k, (.010 * (1 - .7 * t) + .003) * k], { n: 7, up: [0, 1, 0], cf: t => mix(c, lightOf(c, .12), t), fin: FIN.hair, w: W.head }); } }

// ================= papier-mache faces (index 0-7 keeps the old mask numbers) =================
const maskPlate = (S, c, o = {}) => S.s.cloth((u, v) => { const a = u * TAU, r = v, x = Math.cos(a) * .205 * r, y = Math.sin(a) * (Math.sin(a) > 0 ? .225 : .205) * r, k = o.edge ? o.edge(a, v) : 1; const p = S.H.at(x * .98, 1.45 + y * .98, .036); return [p[0] * 1.08 * k, 1.45 + (p[1] - 1.45) * 1.05 * k, p[2] - .055 * r * r * r]; }, 28, 7, { closed: true, th: .012, center: [0, 1.45, -.4], c, col: o.col, w: W.head, fin: FIN.cloth, lining: hex(0x8a6a4a), minv: 3, minu: 10 });
const onMask = (S, x, y, l = .05) => { const p = S.H.at(x, y, l); return p; };
const mEye = (S, e, o = {}) => { const s = S.s, p = onMask(S, e * .088, 1.475, .040); if (o.closed) s.tube([-1, -.5, 0, .5, 1].map(t => onMask(S, e * .088 + t * .042, 1.468 + (o.closed > 0 ? 1 : -1) * .022 * (1 - t * t), .046)), .007, { n: 6, c: hex(0x231528), fin: FIN.ink, w: W.head }); else { s.blob(p, [.050 * (o.k || 1), .050 * (o.k || 1), .014], { n: 16, m: 7, c: hex(o.w || 0xfff6e0), w: W.head, rot: [0, e * .35, 0] }); s.blob(add3(p, [0, 0, .010]), [.026, .032, .010], { n: 12, m: 6, c: hex(0x231528), fin: FIN.gloss, w: W.head, rot: [0, e * .35, 0] }); } };
const mSmile = (S, w, y, k, c) => S.s.tube([-1, -.6, -.2, .2, .6, 1].map(t => onMask(S, t * w, y + k * t * t, .044)), t => .004 + .006 * Math.sin(t * Math.PI), { n: 6, c: c || hex(0x5a1a2a), fin: FIN.ink, w: W.head });
const MASKS = [
  S => { const c = hex(0xffc23a); maskPlate(S, c, { col: (u, v) => mix(hex(0xffdf7a), hex(0xff8a2a), v * v) }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .13, k = i % 2 ? .085 : .125, d = [Math.cos(a), Math.sin(a), 0], b = [d[0] * .205, 1.45 + d[1] * .225, .155]; S.s.tube([b, add3(b, sc(d, k * .6)), add3(b, add3(sc(d, k), [0, 0, -.01]))], t => [.040 * (1 - t) + .004, .014 * (1 - t * .6)], { n: 6, up: [-d[1], d[0], 0], c: i % 2 ? hex(0xff7a2a) : hex(0xffd23f), w: W.head }); } mEye(S, 1, { closed: 1 }); mEye(S, -1, { closed: 1 }); mSmile(S, .07, 1.35, .03); for (const e of [-1, 1]) S.s.blob(onMask(S, e * .12, 1.40, .038), [.028, .022, .010], { n: 10, m: 6, c: hex(0xff6a3a), w: W.head }); S.s.blob(onMask(S, 0, 1.42, .046), [.022, .030, .022], { n: 9, m: 6, c: hex(0xff9a2e), w: W.head }); },
  S => { const a = hex(0x7f8fe8), b = hex(0xf0ecff); maskPlate(S, a, { col: (u, v) => { const x = Math.cos(u * TAU) * v + .42, y = Math.sin(u * TAU) * v; return Math.hypot(x, y) > .95 ? b : mix(hex(0x5a64c8), a, v); } }); mEye(S, 1, { closed: -1 }); mEye(S, -1, { closed: -1 }); mSmile(S, .045, 1.355, .015, hex(0x3a2a6a)); for (const [x, y, k] of [[-.13, 1.57, .02], [-.06, 1.61, .014], [-.15, 1.37, .015]]) S.s.blob(onMask(S, x, y, .042), [k, k, .008], { n: 8, m: 5, c: hex(0xffe08a), fin: FIN.soft, w: W.head }); },
  S => { const c = hex(0xf07a2a), w = hex(0xfff2dc); maskPlate(S, c, { col: (u, v) => { const y = Math.sin(u * TAU) * v, x = Math.abs(Math.cos(u * TAU) * v); return y < -.12 + x * -.2 + .1 && x > .16 ? w : c; } }); S.s.tube([[0, 1.40, .23], [0, 1.385, .30], [0, 1.375, .36]], t => [.070 * (1 - .72 * t), .058 * (1 - .70 * t)], { n: 12, up: [1, 0, 0], cf: t => mix(c, w, .3), w: W.head }); S.s.blob([0, 1.385, .378], [.024, .020, .018], { n: 10, m: 6, c: hex(0x2a1520), fin: FIN.gloss, w: W.head }); for (const e of [-1, 1]) { S.s.tube([[e * .13, 1.62, .12], [e * .165, 1.72, .10], [e * .185, 1.80, .08]], t => [.066 * (1 - t) + .004, .020], { n: 9, up: [1, 0, 0], cf: t => mix(c, hex(0x3a1a1a), smooth(.55, .9, t)), w: W.head }); mEye(S, e, { k: .85, w: 0xffd84a }); } },
  S => { const c = hex(0x8a5a34); maskPlate(S, c, { col: (u, v) => mix(hex(0xc98d4f), hex(0x6a4028), .5 + .5 * Math.sin(v * 22 + Math.sin(u * TAU * 8) * 1.5)) }); for (const e of [-1, 1]) { S.s.blob(onMask(S, e * .092, 1.485, .034), [.088, .088, .018], { n: 18, m: 7, c: hex(0xffe6b0), w: W.head, rot: [0, e * .35, 0], def: d => 1 + .06 * Math.cos(Math.atan2(d[1], d[0]) * 12) }); S.s.blob(onMask(S, e * .092, 1.485, .050), [.052, .052, .012], { n: 16, m: 7, c: hex(0xffb02a), w: W.head, rot: [0, e * .35, 0], fin: FIN.gloss }); S.s.blob(onMask(S, e * .090, 1.485, .060), [.027, .027, .010], { n: 12, m: 6, c: hex(0x1a1020), fin: FIN.gloss, w: W.head, rot: [0, e * .35, 0] }); S.s.tube([[e * .10, 1.62, .15], [e * .17, 1.71, .12], [e * .22, 1.77, .07]], t => [.034 * (1 - t) + .003, .014], { n: 7, up: [0, 1, 0], c: hex(0x6a4028), w: W.head }); } S.s.tube([[0, 1.43, .27], [0, 1.40, .305], [0, 1.365, .30]], t => [.026 * (1 - .8 * t), .024 * (1 - .7 * t)], { n: 8, c: hex(0xffa02e), fin: FIN.gloss, w: W.head }); },
  S => { const c = hex(0x3fc6c0); maskPlate(S, c, { col: (u, v) => mix(hex(0x9af0e4), hex(0x2a8fb0), .5 + .5 * Math.sin(u * TAU + v * 9)) }); for (const e of [-1, 1]) { S.s.blob(onMask(S, e * .115, 1.385, .040), [.054, .050, .036], { n: 12, m: 8, c: hex(0x7fe8d8), w: W.head }); mEye(S, e, { closed: 1 }); const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = t * 7.2, r = .075 * (1 - t * .8); pts.push([e * (.16 + Math.cos(a) * r), 1.66 + Math.sin(a) * r, .13]); } S.s.tube(pts, t => .021 * (1 - .5 * t), { n: 7, c: hex(0xeafffa), w: W.head }); } S.s.hoop(ring(onMask(S, 0, 1.345, .050), [.026, .024], [0, 0, 1], 12), .012, { n: 7, c: hex(0xff8a7a), w: W.head }); S.s.blob(onMask(S, 0, 1.345, .038), [.022, .020, .012], { n: 9, m: 5, c: hex(0x1f3a55), w: W.head }); },
  S => { const c = hex(0xf6efe8); maskPlate(S, c, { col: (u, v) => mix(c, hex(0xf2b8c8), smooth(.6, 1, v) * .6) }); for (const e of [-1, 1]) { mEye(S, e, { k: .8, w: 0xff9ac0 }); S.s.tube([[e * .08, 1.63, .13], [e * .095, 1.76, .11], [e * .10, 1.90, .07], [e * .125, 1.98, .02]], t => [.050 * Math.sin((.2 + t * .75) * Math.PI) + .004, .018], { n: 9, up: [1, 0, 0], c, fin: FIN.knit, w: W.head }); S.s.tube([[e * .082, 1.68, .145], [e * .094, 1.78, .126], [e * .10, 1.88, .096]], t => [.026 * Math.sin((.15 + t * .75) * Math.PI) + .002, .012], { n: 7, up: [1, 0, 0], c: hex(0xff8ab0), w: W.head }); } S.s.blob(onMask(S, 0, 1.405, .048), [.024, .018, .014], { n: 9, m: 6, c: hex(0xff6a94), fin: FIN.gloss, w: W.head }); mSmile(S, .04, 1.355, .02); },
  S => { const c = hex(0x3f9a56); maskPlate(S, c, { col: u => mix(shadeOf(c, .3), lightOf(c, .15), .5 + .5 * Math.cos(u * TAU * 12)) }); mEye(S, 1, { k: .9 }); mEye(S, -1, { k: .9 }); S.s.blob(onMask(S, 0, 1.355, .040), [.040, .030, .014], { n: 12, m: 6, c: hex(0x2a1520), w: W.head }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; S.s.blob([Math.cos(a) * .042 + .05, 1.70, .12 + Math.sin(a) * .042], [.032, .014, .022], { n: 8, m: 5, c: hex(0xff5aa8), w: W.head, rot: [0, -a, .25] }); } S.s.blob([.05, 1.712, .12], [.024, .018, .024], { n: 8, m: 5, c: hex(0xffd23f), w: W.head }); },
  S => { const c = hex(0x7a48d8); maskPlate(S, c, { edge: (a, v) => 1 + .30 * v * v * (Math.pow(Math.abs(Math.cos((a - Math.PI / 2) * 2.5)), 2.2) - .28), col: (u, v) => mix(hex(0xff7ac8), hex(0x5a2ab8), v) }); mEye(S, 1, { k: .9, w: 0x9affea }); mEye(S, -1, { k: .9, w: 0x9affea }); mSmile(S, .06, 1.36, .028, hex(0xfff0a0)); },
];
function mask(S, i, mode) { // mode 0 on the face, 1 pushed up on the forehead
  const s = S.s, v0 = s.nv; MASKS[((i % 8) + 8) % 8](S); if (mode) s.xform(v0, new THREE.Matrix4().makeTranslation(0, .222, -.040).multiply(s.about([0, 1.45, .1], -.86, 0, .10, .80)));
  s.hoop(hoopH(mode ? 1.60 : 1.47, .236, .242, HC, 20), [.005, .010], { n: 5, c: hex(0x3a2030), w: W.head });
}

// ================= around the neck, on the back, and light =================
const NECKS = {
  scarf(S) { const c = S.acc, d = S.c.scarf2 || lightOf(c, .4); S.s.hoop(ring([0, 1.142, .0], [.108, .112], [0, 1, -.12], S.s.q ? 14 : 22), [.040, .046], { n: 10, w: W.torso, fin: FIN.knit, mod: (th, i) => 1 + .06 * Math.sin(i * 1.9 + th * 2), col: t => Math.floor(t * 12) % 3 === 0 ? d : c }); for (const [e, l] of S.sp.v & 1 ? [[1, 1]] : [[1, .95], [.25, .62]]) S.s.tube([[e * .05, 1.13, .12], [e * .075 + .01, 1.03, .175 + .012 * e], [e * .09 + .01, 1.12 - .22 * l, .188 + .012 * e], [e * .115 + .01, 1.12 - .36 * l, .180 + .012 * e]], t => [.036 + .012 * t, .013], { n: 8, up: [1, 0, 0], cap1: 1, cf: t => Math.floor(t * 9) % 3 === 0 ? d : c, fin: FIN.knit, w: W.torso }); },
  bandana(S) { const c = S.acc; S.s.hoop(ring([0, 1.145, .0], [.080, .080], [0, 1, -.2], 16), [.018, .026], { n: 8, c, w: W.torso }); S.s.cloth((u, v) => { const w = .105 * (1 - v * .95), x = lerp(-w, w, u); return [x, 1.135 - .125 * v, .085 + .062 * Math.sin(v * 2.2) + .02 * (1 - (u * 2 - 1) ** 2)]; }, 8, 5, { th: .010, col: (u, v) => (Math.sin(u * 19) * Math.sin(v * 17) > .55 ? hex(0xfff4e0) : c), w: W.torso, center: [0, 1.1, -.2] }); },
  dustmask(S) { const c = S.acc; S.s.cloth((u, v) => { const a = lerp(-1.5, 1.5, u), y = lerp(1.235, 1.135, v), r = lerp(.135, .105, v); return [Math.sin(a) * r, y - .02 * Math.cos(a), .02 + Math.cos(a) * (r + .025)]; }, 14, 5, { th: .012, col: (u, v) => Math.sin(u * 26 + v * 9) > .3 ? c : shadeOf(c, .3), w: W.torso, center: [0, 1.18, 0] }); },
  beads(S) { const n = S.s.q === 0 ? 20 : 12, cs = [S.acc, S.c.glowC, S.c.top, hex(0xffe8c0)]; if (S.s.q === 2) return; for (let i = 0; i < n; i++) { const a = i / n * TAU, f = Math.cos(a) * .5 + .5, y = lerp(1.128, .985, f * f), t = S.tp(y); S.s.blob([Math.sin(a) * lerp(.07, .085, f), y, f > .5 ? t[2] + t[1] + .028 : lerp(-.075, .11, f)], [.0145, .0145, .0145], { n: 7, m: 5, c: cs[i % 4], fin: FIN.gloss, w: W.torso }); } },
  lei(S) { const n = S.s.q === 0 ? 16 : S.s.q === 1 ? 11 : 7, cs = [hex(0xff5aa8), hex(0xffd23f), hex(0xffffff), hex(0xff7a3a), hex(0x9b6bff)]; for (let i = 0; i < n; i++) { const a = i / n * TAU, f = Math.cos(a) * .5 + .5, y = lerp(1.145, 1.03, f * f), t = S.tp(y), c = cs[i % 5]; S.s.blob([Math.sin(a) * .112, y, lerp(-.095, t[2] + t[1] + .035, f)], [.036, .034, .030], { n: 10, m: 6, c, fin: FIN.knit, w: W.torso, def: d => 1 + .16 * Math.sin(d[0] * 9) * Math.sin(d[1] * 9 + d[2] * 9), col: d => mix(shadeOf(c, .3), c, d[2] * .5 + .5) }); } },
  tie(S) { const c = S.acc; S.s.tube([[0, 1.105, .10], [0, 1.06, .142], [0, .94, .152], [0, .83, .148]], t => [t < .1 ? .018 : .016 + .02 * t, .008], { n: 8, up: [1, 0, 0], c, w: W.torso }); S.s.blob([0, 1.112, .098], [.022, .018, .014], { n: 8, m: 5, c, w: W.torso }); },
};
const wBack = (x, y) => W.torso(x, Math.max(y, .86));
const BACKS = {
  pack(S) { const c = S.c.pack || S.acc, s = S.s, z = -S.tp(.98)[1] - .05; s.blob([0, .945, z - .035], [.135, .155, .085], { n: 18, m: 12, c, w: wBack, fin: FIN.cloth, def: d => 1 / Math.pow(Math.pow(Math.abs(d[0]), 4) + Math.pow(Math.abs(d[1]), 4) + Math.pow(Math.abs(d[2]), 4), .25) * .82 }); if (s.q === 2) return; s.blob([0, .89, z - .10], [.095, .070, .035], { n: 14, m: 8, c: lightOf(c, .15), w: wBack }); s.tube([[-.10, 1.108, z - .03], [0, 1.118, z - .04], [.10, 1.108, z - .03]], .050, { n: 10, c: S.c.glowC, fin: FIN.cloth, w: wBack }); straps(S, shadeOf(c, .4)); if (S.sp.v & 1) s.tube([[.13, .87, z - .03], [.15, .96, z - .03], [.15, 1.02, z - .03]], [.030, .030, .018], { n: 9, c: S.c.glowC, fin: FIN.gloss, w: wBack }); },
  radio(S) { const s = S.s, z = -S.tp(.98)[1] - .045, c = hex(0x4a4634); s.blob([0, .95, z - .02], [.10, .125, .058], { n: 14, m: 9, c, fin: FIN.rubber, w: wBack, def: d => 1 / Math.pow(Math.pow(Math.abs(d[0]), 5) + Math.pow(Math.abs(d[1]), 5) + Math.pow(Math.abs(d[2]), 5), .2) * .86 }); s.tube([[.07, 1.03, z - .02], [.075, 1.30, z - .035], [.085, 1.62, z - .075], [.10, 1.86, z - .14]], [.0085, .0075, .0065, .005], { n: 5, c: hex(0x26242a), fin: FIN.rubber, w: wBack }); s.blob([.10, 1.87, z - .142], [.018, .018, .018], { n: 8, m: 6, c: S.c.glowC, fin: FIN.glow, w: wBack }); if (s.q < 2) { s.blob([-.04, .99, z - .078], [.022, .022, .010], { n: 9, m: 5, c: S.c.glowC, fin: FIN.glow, w: wBack }); s.blob([.03, .92, z - .076], [.045, .035, .008], { n: 9, m: 5, c: shadeOf(c, .4), w: wBack }); } },
  wingsF(S) { const c = S.c.glowC, a = S.acc, s = S.s, z = -S.tp(1.0)[1] - .045; for (const e of [-1, 1]) for (const [y, l, h, an] of [[1.05, .36, .20, .55], [.93, .25, .14, -.45]]) { const v0 = s.nv; s.blob([e * l * .55, y, z - .02], [l * .56, h * .8, .012], { n: 20, m: 9, w: wBack, fin: [.30, .4, 0, .3], def: d => 1 + .10 * Math.cos(Math.atan2(d[1], d[0]) * 5), col: d => { const r = Math.hypot(d[0], d[1]); return r > .82 ? shadeOf(a, .5) : Math.sin(r * 14) > .4 ? c : a; } }); s.xform(v0, s.about([e * .03, y, z], 0, e * .5, e * an)); } if (s.q < 2) straps(S, shadeOf(a, .4)); },
  parasol(S) { },
};
function straps(S, c) { for (const e of [-1, 1]) { const p = []; for (let i = 0; i <= 7; i++) { const t = i / 7, a = lerp(-.4, Math.PI + .5, t), y = 1.0 + .15 * Math.sin(clamp(a, 0, Math.PI)) - (a < 0 || a > Math.PI ? .05 : 0), [A, D, z] = S.tp(Math.min(1.09, y)); p.push([e * lerp(.105, .095, Math.sin(clamp(a, 0, Math.PI))), Math.min(y, 1.145), z - Math.cos(a) * (D + .034) * 1]); } S.s.tube(p, p.map(() => [.019, .008]), { n: 6, up: [1, 0, 0], c, w: W.torso }); } }
function glowWire(S) { // LED piping: hem and front of the coat, or arms and legs
  const c = S.c.glowC, s = S.s, w = S.sp.glow, k = s.q === 2 ? .012 : .0078; if (!w) return;
  if (w === 'belt' || w === 'both') { const [A, D, z] = S.tp(.80), o = S.coatOff || .030; s.hoop(ring([0, .80, z], [D + o, A + o], [0, 1, 0], s.q ? 14 : 24), [.012, .017], { n: 6, c, fin: FIN.glow, w: W.torso }); }
  if (w === 'coat') { const y0 = S.coatY, [A, D, z] = drape(S, y0, S.coatHem || .045, S.coatFl || .3); if (s.q < 2) frontEdge(S, c, y0, S.coatGap || [.42, .62], S.coatEdge || .062, FIN.glow); const g = (S.coatGap || [.42, .62])[1], P = [], m = s.q ? 10 : 20; for (let i = 0; i <= m; i++) { const a = Math.PI / 2 + g + i / m * (TAU - 2 * g); P.push([Math.cos(a) * A, y0 + .012, z + Math.sin(a) * D]); } s.tube(P, k, { n: 5, c, fin: FIN.glow, w: W.coat(.7) }); }
  if (w === 'limbs' || w === 'both') { for (const e of [1, -1]) { s.tube([.16, .22, .30, .373, .44, .52, .585].map(x => [e * x, 1.088 + (ARM(x)[0] * S.T.limb + (S.sleeve ? .024 : S.sp.top === 'shirt' ? .02 : .005)), .004]), k, { n: 5, c, fin: FIN.glow, w: W.arm }); if (!S.skirted) s.tube([.62, .54, .46, .365, .28, .2].map(y => { const [x, z] = legX(y, e); return [x + e * (LEG(y)[0] * S.T.limb + ({ baggy: .045, flares: .012, leggings: .008, tights: .008, shorts: .006, hotpants: .006 }[S.sp.bot] || .024)), y, z]; }), k, { n: 5, c, fin: FIN.glow, w: wPant }); } }
  if (w === 'neck') { const n = s.q ? 14 : 22, P = [], o = S.sp.coat ? .05 : S.sp.top === 'bare' || S.sp.top === 'harness' ? .012 : .028; for (let i = 0; i < n; i++) { const a = i / n * TAU, f = Math.cos(a) * .5 + .5, y = lerp(1.150, 1.035, f * f), t = S.tp(y); P.push([Math.sin(a) * lerp(.078, .105, f), y, f > .5 ? lerp(.03, t[2] + t[1] + o, smooth(.5, .85, f)) : lerp(-.092, .03, f * 2)]); } s.hoop(P, .0095, { n: 6, c, fin: FIN.glow, w: W.torso }); }
  if ((w === 'neck' || w === 'bands') && s.q < 2) for (const e of [1, -1]) for (const x of w === 'bands' ? [.50, .54, .575] : [.565]) s.hoop(ring([e * x, 1.088, 0], .032 * S.T.limb + (S.sleeve ? .024 : .007), [1, 0, 0], 12), .0085, { n: 6, c: x === .54 ? S.acc : c, fin: FIN.glow, w: W.arm });
}
export const KIT = { buildEyes, buildBrows, hairShell, HL, hoopH, brim, crown, furRing, oneSide, collarFlaps, frontEdge,  torsoCurve, makeHead, headShell, buildHead, ring, LEG, ARM, legX, HAIR, TYPES, torso, leg, arm, hands, shoe, SHOES, BOTTOMS, TOPS, COATS, SKIRTS, HATS, NECKS, BACKS, EYEWEAR, goggles, bandAround, cuffs, collar, coat, cape, drape, patchOn, glowWire, pants, W, wPant, dirOf, LOCK };

// ================= who is this? the spec =================
// A spec is plain JSON: send it over the wire and the same person stands there. Nothing in it is random at build time.
const PALS = [ // top, coat, legs, accent, glow
  [0xff7a59, 0x2a7f8e, 0x3a2c5a, 0xffd23f, 0x46f1ff], [0xf4c95d, 0xb5375e, 0x2f4858, 0x7ee0c3, 0xff4fa8], [0x7fd0c2, 0xf2784b, 0x6b3f8f, 0xffe6a7, 0xffd23f], [0xfff1dc, 0x5a2a83, 0xd6336c, 0x46d8ea, 0x46f1ff],
  [0x3f5fd0, 0xffb03a, 0x7a1f4f, 0xff8fc7, 0xff4fa8], [0xe8486b, 0xf6e7cb, 0x1f3b57, 0xffc23a, 0xb4ff39], [0x9b6bff, 0xff8fb8, 0x24305e, 0xc6f04a, 0xb4ff39], [0x35cf95, 0x4a2f78, 0xff6b35, 0xfff2c0, 0x9b6bff],
  [0xd94f2b, 0xe2b65b, 0x4b5d3a, 0x5ad1e0, 0xff6b35], [0xff4fa8, 0x27348b, 0xffb35a, 0x46f1ff, 0x46f1ff], [0x5ab0d8, 0x9a5230, 0xe9d3a5, 0xff5e5b, 0xffd23f], [0xc7e36b, 0x7b2d8b, 0x30454f, 0xff9f43, 0x2ee59d],
  [0xffffff, 0xe04b8a, 0x2b2350, 0xffd23f, 0xff4fa8], [0x20304f, 0xff5a3c, 0x20304f, 0xffe08a, 0xff6b35], [0xffc4a3, 0x3d8b7a, 0x8a3b52, 0xf6e27a, 0x2ee59d], [0x6a2c91, 0x2ec4b6, 0xffb703, 0xffffff, 0x9b6bff],
];
const SKINS = [0xffdcc2, 0xf6c7a2, 0xe3a87c, 0xc08153, 0x935735, 0x633a26], SKIN_OF = { 0xffffff: 0, 0xf0d0b8: 1, 0xd9a982: 2, 0xb07a52: 3, 0x8a5a3a: 4, 0x6a432b: 5 };
const NATURAL = [0x2a1a1a, 0x3b2218, 0x5a3420, 0x8a5228, 0xb8742e, 0xe0b060, 0xc2542a, 0x1c1722], DYED = [0xff4fa8, 0x2ec4b6, 0x5a6bff, 0xff7a2a, 0xa6e22e, 0x9b5de5, 0xf7f0ff, 0xe63950], GREYS = [0xd9d4d6, 0xf2eee8, 0xa8a2ac];
const IRIS = [0x5a3418, 0x6b4a1e, 0x3f8f5a, 0x3a86c8, 0x8a5ad0, 0x2aa39a, 0xb06a1e, 0x4a2a18];
export const ROLES = { // how the game's fixed looks are recognised without touching the files that make them
  ranger: [0xd9c690, 0xe8d6a0], swat: [0x2b313b], grey: [0x9a9994, 0xb3a78f, 0xb9b3a4],
};
const roleOf = o => { if (o.role) return o.role; for (const k in ROLES) if (ROLES[k].includes(o.body) && (k !== 'grey' || o.flat)) return k; return null; };
function hashOf(...a) { let h = 2166136261; for (const x of a) { const s = String(x); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ 31, 16777619); } return h >>> 0; }
// o: makeCharacter's options; d: the values it drew; both together name one person
export function spec(o = {}, d = {}) {
  const seed = o.seed != null ? o.seed >>> 0 : hashOf(d.kind, d.body, d.cape, d.hat, d.skin, d.mask, d.neon, o.name || ''), r = rng(seed); for (let i = 0; i < 3; i++) r();
  const pick = a => a[Math.floor(r() * a.length)], chance = p => r() < p, W1 = L => { let t = 0; for (const x of L) t += x[1]; let k = r() * t; for (const x of L) if ((k -= x[1]) < 0) return x[0]; return L[0][0]; }, role = roleOf(o), kind = d.kind || o.kind || 'rogue';
  const P = pick(PALS), fixed = o.body != null, si = SKIN_OF[d.skin != null ? d.skin : o.skin], skin = si != null ? SKINS[si] : o.skin != null ? o.skin : pick(SKINS), v = Math.floor(r() * 64);
  const fem = r(), age = r() < .16 ? 2 : r() < .12 ? 0 : 1, type = age === 0 ? 'small' : W1([['slim', 3], ['soft', 2.4], ['pear', fem > .5 ? 2 : .4], ['broad', fem < .5 ? 2.4 : .5], ['round', 1.7], ['tall', 1.7], ['small', .9]]);
  const c = { top: fixed ? o.body : P[0], coat: o.cape != null ? o.cape : P[1], bot: o.legs != null ? o.legs : P[2], hat: o.hat != null ? o.hat : pick([P[1], P[3], P[2]]), glow: o.neon ? o.neon : d.neon != null && d.neon !== false ? d.neon : P[4], acc: fixed ? (o.hat != null ? o.hat : P[3]) : P[3], shoe: pick([0x4a2c22, 0x2b2030, 0x7a4a2a, 0xe8dcc8, 0x8c2f39]), fur: P[1], pack: P[3], skirt: P[3] };
  const dark = si >= 4;
  const sp = {
    v, seed, role, type, skin, c, pat: chance(.42) ? 1 + Math.floor(r() * 5) : 0,
    f: {
      wide: .96 + r() * .10, tall: .96 + r() * .07, jaw: lerp(.20, .02, r()) + (fem > .5 ? .05 : -.02), cheek: .006 + r() * .013, chin: fem > .5 ? .004 + r() * .008 : .008 + r() * .016, blush: dark ? .35 : .35 + r() * .4, ear: .88 + r() * .3,
      eye: 1 + r() * .16, iris: pick(IRIS), lid: .50 + r() * .38, lash: fem > .5 ? 1.5 + r() * .7 : .8 + r() * .3, brow: fem > .5 ? .7 + r() * .4 : 1.05 + r() * .6, browT: r() * 1.6 - .8, shadow: fem > .45 && chance(.5) ? pick([P[4], P[3], 0x9b6bff, 0x46d8ea]) : 0,
      nose: pick([{ w: .95, h: .95, l: .010 }, { w: 1.1, h: 1, l: .016, b: 1 }, { w: 1.4, h: 1.05, l: .012 }, { w: .85, h: .85, l: .008 }, { w: 1.05, h: 1.1, l: .028, b: 1 }, { w: 1.2, h: 1.2, l: .020 }]),
      mouth: { w: .82 + r() * .42, s: .5 + r() * 1.0, t: chance(.25) ? r() * 2 - 1 : 0, lip: fem > .5 ? 1.0 + r() * .5 : .5 + r() * .5 }, lip: fem > .55 && chance(.5) ? pick([0xd0274a, 0xb02a6a, 0xff5a5a, 0x7a2a8a]) : 0,
      paint: chance(.22) ? { k: pick(['band', 'cheeks', 'half', 'nose']), c: pick([P[4], P[3], 0xffffff]) } : 0,
    },
  };
  const hc = age === 2 ? pick(GREYS) : chance(.36) ? pick(DYED) : dark ? pick(NATURAL.slice(0, 3).concat(0x1c1722)) : pick(NATURAL);
  sp.hair = { s: dark ? W1([['afro', 2.4], ['puffs', fem > .5 ? 2 : .2], ['locs', 2], ['buzz', 1.2], ['curly', 1], ['braids', 1], ['bald', fem < .5 ? .8 : .1], ['mohawk', .5]]) : fem > .5 ? W1([['long', 2], ['bob', 2], ['curly', 1.4], ['buns', 1.4], ['pony', 1.5], ['braids', 1.5], ['bun', 1], ['mop', .7], ['mohawk', .5], ['locs', .4]]) : W1([['crop', 2], ['quiff', 1.8], ['mop', 1.6], ['bald', .9], ['buzz', .8], ['bun', .8], ['mohawk', .9], ['curly', 1], ['long', .6], ['locs', .4]]), c: hc };
  if (fem < .42 && age) sp.beard = W1([[0, 2.2], ['short', 1.4], ['full', 1.4], ['long', age === 2 ? 1.6 : .5], ['stache', .8], ['handlebar', .8]]);
  // clothes
  sp.top = W1([['tee', 1.5], ['tank', 1.5], ['crop', fem > .45 ? 2 : .1], ['long', 1.2], ['hoodie', 1], ['shirt', 1.6], ['bare', fem < .45 ? .8 : 0], ['harness', fem < .5 ? 1 : .2]]);
  sp.bot = W1([['pants', 1.2], ['cuffed', 1], ['flares', 1.8], ['baggy', 1.4], ['leggings', 1.5], ['shorts', 1.6], ['hotpants', fem > .5 ? 1.2 : .2]]);
  sp.skirt = W1([[0, 5], ['tutu', fem > .4 ? 2.6 : 1], ['long', fem > .5 ? 1.1 : .1], ['midi', fem > .5 ? 1 : 0], ['kilt', fem < .5 ? 1 : .2]]);
  sp.coat = W1([[0, 3.4], ['fur', 3], ['denim', 1], ['vest', 1.4], ['robe', 1.1], ['poncho', .8], ['cape', .9], ['tails', 1]]);
  sp.shoes = W1([['sneaker', 1], ['boot', 2], ['platform', 1.7], ['fur', 1.6]]);
  sp.hat = W1([[0, 3.2], ['wide', 1.4], ['top', 1], ['beanie', .8], ['bucket', 1], ['furhat', 1.1], ['cap', .8], ['turban', .8], ['flowers', fem > .4 ? 1.6 : .5], ['horns', 1], ['ears', fem > .4 ? 1.3 : .6], ['antennae', .7], ['halo', fem > .4 ? 1.1 : .5], ['goggles', 1.9], ['wizard', .5]]);
  sp.eye = W1([[0, 6], ['shades', 1.6], ['specs', age === 2 ? 3 : .7]]);
  sp.neck = W1([[0, 2], ['scarf', 1.5], ['bandana', 1.2], ['dustmask', .9], ['beads', 1.3], ['lei', .8]]);
  sp.back = W1([[0, 4], ['pack', 1.6], ['wingsF', fem > .5 ? .9 : .3]]);
  // the old template figures become a leaning, not a uniform
  if (kind === 'barbarian' && (fixed || chance(.45))) { sp.coat = 'fur'; sp.hat = fixed ? 'furhat' : pick(['horns', 'furhat']); }
  if (kind === 'mage' && (fixed || chance(.4))) { sp.coat = pick(['robe', 'cape']); sp.hat = fixed ? pick(['wizard', 'top', 'turban']) : pick(['wizard', 'top', 'halo']); }
  if (kind === 'hooded' && (fixed || chance(.4))) { sp.coat = 'cloak'; sp.hat = 'hood'; }
  if (kind === 'knight' && (fixed || chance(.4))) { sp.coat = 'tails'; sp.hat = pick(['cap', 'helmet']); }
  // what cannot be worn together
  if (sp.coat === 'poncho' || sp.coat === 'cape' || sp.coat === 'cloak') sp.back = 0; if (sp.coat === 'fur' || sp.coat === 'robe' || sp.coat === 'tails') { if (sp.skirt !== 'tutu') sp.skirt = 0; else if (sp.coat !== 'fur') sp.skirt = 0; if (sp.back === 'wingsF') sp.back = 0; if (sp.neck === 'dustmask' && sp.coat === 'fur') sp.neck = 'beads'; if (sp.top === 'hoodie') sp.top = 'tee'; }
  if (sp.coat === 'fur') { sp.v = (sp.v & ~3) | (sp.v & 3); if (sp.neck === 'scarf') sp.neck = 'beads'; if (sp.bot === 'flares') sp.bot = 'leggings'; } if (sp.top === 'hoodie' && (sp.coat || sp.neck === 'scarf')) { sp.coat = sp.coat === 'vest' ? 'vest' : 0; sp.neck = 0; }
  if (sp.skirt) { sp.bot = sp.skirt === 'long' ? 'tights' : W1([['leggings', 2], ['tights', 2], ['hotpants', 1]]); if (sp.skirt === 'kilt') sp.bot = 'hotpants'; } if (sp.bot === 'flares' && sp.shoes !== 'platform') sp.shoes = 'sneaker'; if ((sp.bot === 'baggy' || sp.bot === 'pants') && sp.shoes === 'fur') sp.shoes = 'boot';
  if (sp.hat === 'hood' && sp.neck === 'scarf') sp.neck = 0; if (age === 0) { sp.beard = 0; sp.f.lip = 0; if (sp.top === 'bare' || sp.top === 'harness' || sp.top === 'crop') sp.top = 'tee'; if (sp.bot === 'hotpants') sp.bot = 'shorts'; }
  if (sp.coat === 'poncho' && sp.neck) sp.neck = sp.neck === 'dustmask' ? 'dustmask' : 0;
  sp.glow = o.neon === false || d.neon === false ? 0 : ['fur', 'robe'].includes(sp.coat) ? W1([['coat', 3], ['neck', 1]]) : W1([['belt', 2], ['limbs', sp.coat === 'poncho' ? 0 : 2], ['neck', 1.4], ['bands', 1.4]]);
  const mi = d.mask != null && d.mask >= 0 ? d.mask : o.mask != null && o.mask !== false ? o.mask : -1; if (mi >= 0 && o.mask !== false) { const on = chance(.45); if (on && sp.beard !== 'long') sp.beard = 0; sp.mask = [mi, on ? 0 : 1]; if (!on) sp.hat = 0; else { sp.eye = 0; if (['goggles', 'cap', 'wide', 'bucket', 'ears', 'horns', 'antennae', 'hood'].includes(sp.hat)) sp.hat = 0; } }
  // uniforms
  if (role === 'ranger') { const off = o.hat === 0x8a7a4a; Object.assign(sp, { top: 'shirt', bot: v & 1 ? 'shorts' : 'pants', skirt: 0, coat: 'rangervest', shoes: 'boot', hat: 'ranger', neck: 'bandana', back: 'radio', mask: 0, glow: 0, pat: 0, eye: v % 3 === 0 ? 'shades' : 0 }); sp.f.paint = 0; sp.f.shadow = 0; Object.assign(c, { top: 0xd2b878, bot: 0x7d6a42, hat: off ? 0x8a6a3a : 0xc9a862, acc: 0xff8a1f, glow: 0xffa21a, coat: 0xffa21a, shoe: 0x5a3a24 }); if (['afro', 'mohawk', 'puffs'].includes(sp.hair.s)) sp.hair.s = 'crop'; if (['long', 'handlebar'].includes(sp.beard)) sp.beard = 'stache'; }
  else if (role === 'swat') { Object.assign(sp, { type: 'broad', top: 'long', bot: 'pants', skirt: 0, coat: 'armor', shoes: 'boot', hat: 'visor', neck: 0, back: 0, mask: 0, glow: 0, pat: 0, eye: 0, beard: 0 }); Object.assign(c, { top: 0x39435a, bot: 0x2c3448, hat: 0x232a3a, acc: 0x3b7bff, glow: 0x3b7bff, coat: 0x1b2130, shoe: 0x15161f }); sp.f.mouth.s = -.25; sp.f.lip = 0; }
  else if (role === 'grey') { Object.assign(sp, { top: 'suit', bot: 'pants', skirt: 0, coat: 0, shoes: 'boot', hat: 'greycap', neck: 'tie', back: 0, mask: 0, glow: 0, pat: 0, eye: v & 1 ? 'specs' : 0, beard: 0 }); sp.f.paint = 0; sp.f.shadow = 0; sp.f.lip = 0; sp.f.blush = .08; sp.f.mouth.s = -.5; sp.f.lid = .5; sp.skin = lerpHex(sp.skin, 0xb8b0a8, .55); Object.assign(c, { top: o.body, bot: o.legs != null ? o.legs : lerpHex(o.body, 0x6a6862, .25), hat: o.hat != null ? o.hat : 0x74736f, acc: 0x5c5a56, glow: 0xc9c7bd, shoe: 0x4c4a48 }); sp.hair = { s: 'crop', c: 0x6f6c6a }; }
  if (['helmet', 'visor'].includes(sp.hat) && !['long', 'braids', 'pony', 'bun', 'locs', 'bald'].includes(sp.hair.s)) sp.hair = { s: 'buzz', c: sp.hair.c };
  if (sp.role === 'swat' && ['long', 'braids', 'locs'].includes(sp.hair.s)) sp.hair = { s: 'buzz', c: sp.hair.c }; // nothing hangs out of an officer's helmet
  if (sp.mask && sp.mask[1] && sp.hair.s === 'mohawk') sp.hair = { s: 'buzz', c: sp.hair.c };
  if (o.wear) for (const k in o.wear) { if (k === 'c' || k === 'f') Object.assign(sp[k], o.wear[k]); else sp[k] = o.wear[k]; }
  return sp;
}
const lerpHex = (a, b, t) => { const f = s => Math.round(lerp(a >> s & 255, b >> s & 255, t)); return f(16) << 16 | f(8) << 8 | f(0); };
Object.assign(COATS, {
  // Rangers: an amber hi-vis vest that glows, with pale bars
  rangervest(S) { const c = hex(0xff8a1f); coat(S, { y0: .74, off: .034, th: .014, gap: v => lerp(.30, .36, v), c, fin: [.10, .7, 0, 0] }); const g = [.85, .5, 0, 0], y = hex(0xffd23f); if (S.s.q < 2) for (const e of [-1, 1]) for (const f of [1, -1]) { const p = [.77, .86, .95, 1.04, 1.105].map(yy => { const [A, D, z] = S.tp(yy), a = .55; return [e * Math.sin(a) * (A + .036), yy, z + f * Math.cos(a) * (D + .038)]; }); S.s.tube(p, p.map(() => [.016, .005]), { n: 6, up: [e, 0, 0], c: y, fin: g, w: W.torso }); } bandAround(S, .86, .036, .015, y, g); S.coatOff = .04; if (S.s.q < 2) { bandAround(S, .785, .022, .020, hex(0x4a3222), FIN.leather); for (const e of [-1, 1]) S.s.blob([e * .155, 1.13, 0], [.048, .012, .036], { n: 9, m: 5, c: hex(0xb8964e), w: W.torso, rot: [0, 0, e * -.32] }); S.s.blob([.165, .77, .06], [.026, .05, .030], { n: 9, m: 6, c: hex(0x2a2a30), fin: FIN.rubber, w: W.hips }); } },
  armor(S) { const c = S.c.coat; coat(S, { y0: .74, off: .058, th: .04, gap: () => .02, c, fin: FIN.rubber }); for (const e of [-1, 1]) S.s.blob([e * .185, 1.10, 0], [.062, .045, .068], { n: 12, m: 7, c, fin: FIN.rubber, w: W.arm }); if (S.s.q === 2) return; for (const e of [-1, 0, 1]) S.s.blob([e * .078, .83, S.tp(.83)[1] + .068], [.034, .040, .022], { n: 10, m: 6, c: lightOf(c, .1), fin: FIN.rubber, w: W.torso, rot: [0, e * .4, 0] }); for (const e of [-1, 1]) { const [x, z] = legX(.365, e); S.s.blob([x, .37, z + .055], [.052, .062, .032], { n: 11, m: 7, c, fin: FIN.rubber, w: W.leg }); } },
});

// ================= put a person together =================
const PAINT = { // on(d): is this spot of the face painted?
  band: d => d[2] > 0 && Math.abs(d[1] - .02) < .14, cheeks: d => d[2] > 0 && Math.hypot(Math.abs(d[0]) - .52, d[1] + .28) < .13, half: d => d[0] > .03 && d[2] > 0 && d[1] < .55, nose: d => d[2] > 0 && Math.abs(d[1] + .22) < .055,
};
const patOf = (k, a, b, c) => [null, (th, y) => mix(a, b, smooth(-.25, .25, Math.sin(y * 38))), (th, y) => { const w = Math.sin(th * 2 + y * 14) + .7 * Math.sin(y * 21 - th * 3); return mix(mix(a, b, smooth(-.3, .5, w)), c, smooth(.7, 1.3, w)); }, (th, y) => mix(a, b, smooth(.72, 1.08, y)), (th, y) => mix(a, b, smooth(-.12, .12, Math.cos(th * 2) - .1)), (th, y) => mix(b, a, smooth(.06, .14, Math.abs(y - .95)))][k];
export function context(sp, q) {
  const s = new Sculpt(q), T = TYPES[sp.type] || TYPES.slim, c = {}; for (const k in sp.c) c[k] = hex(sp.c[k]); c.glowC = c.glow;
  const S = { s, sp, T, tp: torsoCurve(T), skin: hex(sp.skin), hairC: hex(sp.hair ? sp.hair.c : 0x2a1a1a), c, acc: c.acc, skirted: !!sp.skirt, under: sp.skirt === 'long' || sp.skirt === 'midi' };
  S.pat = sp.pat ? patOf(sp.pat, c.top, c.acc, c.coat) : null; S.hatOn = !!sp.hat && !['goggles', 'horns', 'ears', 'antennae', 'halo', 'flowers'].includes(sp.hat) || !!sp.hatGone; S.sleeve = sp.coat && !['vest', 'cape', 'poncho', 'rangervest', 'armor'].includes(sp.coat) || ['long', 'hoodie', 'suit'].includes(sp.top);
  S.hat = (d, t) => S.hatOn ? lerp(t, .004, smooth(.12, .36, d[1])) : sp.mask && sp.mask[1] ? lerp(t, .006, smooth(.05, .3, d[1]) * smooth(-.2, .25, d[2])) : t; S.browC = sp.hair && ['bald', 'buzz'].includes(sp.hair.s) ? hex(sp.hair.c) : null; return S;
}
// the build comes in steps, so that a frame can stop after any of them (a full person takes a few milliseconds)
function build(sp, q) {
  const S = context(sp, q), s = S.s, F = sp.f; if (F.paint) { const on = PAINT[F.paint.k], pc = hex(F.paint.c); S.sp = Object.assign({}, sp, { f: Object.assign({}, F, { paint: { on, c: mix(S.skin, pc, .82) } }) }); }
  const far = q === 2, st = [() => buildHead(S), () => { if (sp.hat !== 'hood' && sp.hair) (HAIR[sp.hair.s] || HAIR.crop)(S); }, () => { if (sp.beard) BEARDS[sp.beard](S); }, () => { if (sp.hat && HATS[sp.hat]) HATS[sp.hat](S); if (sp.eye) EYEWEAR[sp.eye](S); if (sp.mask) mask(S, sp.mask[0], sp.mask[1]); headSize(s, 0, S.T.head); },
    () => TOPS[sp.top](S), () => BOTTOMS[sp.bot](S), () => { hands(S, sp.gloves ? hex(sp.gloves) : S.skin); SHOES[sp.shoes](S); }, () => { if (sp.skirt) SKIRTS[sp.skirt](S); },
    () => { if (sp.coat) { if (!S.coatY) S.coatY = { fur: [.33, .52, .24][sp.v % 3], robe: .26, tails: .5 }[sp.coat]; S.coatGap = { fur: [.42, .62], robe: [.22, .34], tails: [.36, .5] }[sp.coat]; S.coatEdge = { fur: .062, robe: .045, tails: .040 }[sp.coat]; S.coatHem = { fur: .058, robe: .034, tails: .032 }[sp.coat]; S.coatFl = { fur: .26, robe: .30, tails: .16 }[sp.coat]; COATS[sp.coat](S); } },
    () => { if (sp.neck && !(far && ['beads', 'tie', 'dustmask', 'bandana'].includes(sp.neck))) NECKS[sp.neck](S); if (sp.back) BACKS[sp.back](S); glowWire(S); }];
  return { s, st };
}
function headSize(s, v0, k) { if (k !== 1) s.xform(v0, new THREE.Matrix4().makeTranslation(0, 1.21, 0).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(0, -1.21, 0))); }
const plan = (sp, q) => (sp.bird && birdBuild ? birdBuild : build)(sp, q);
export function geometryFor(sp, q) { const j = plan(sp, q); for (const f of j.st) f(); return j.s.geometry(); }
let birdBuild = null; export function setBird(fn) { birdBuild = fn; }

// ================= the one material =================
// The single place where people meet the light. G9/G12 replace the body of this function (family "Soft"); nothing else changes.
export const uni = { uGlow: { value: .35 }, uTime: { value: 0 } };
let _mat = null;
export const material = () => _mat || (_mat = makeMaterial('people'));
// o.vertex(shader): more work in the vertex shader (Phoenix's feathers); o.glow: extra factor on the glow
export function makeMaterial(name, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1 }); m.name = name; m.defines = Object.assign(m.defines || {}, { FX_NO_DUST: '' }); /* their own dust is painted on, thinner */ m.userData.fxWrapped = true;
  m.onBeforeCompile = function (sh, r) {
    THREE.Material.prototype.onBeforeCompile.call(this, sh, r); sh.uniforms.uPGlow = uni.uGlow; sh.uniforms.uPTime = uni.uTime; if (o.vertex) o.vertex(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin;varying vec4 vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=fin;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFin;uniform float uPGlow;uniform float uPTime;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFin.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFin.z;')
      // rough things (cloth, skin, feathers) must not flash white at their edges when a lamp stands behind them
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = mix( 0.12, 1.0, max( vFin.z, smoothstep( 0.6, 0.25, vFin.y ) ) );')
      // glow: colored core, never flat white. fuzz: a soft lit edge on skin, fur and wool, taken from the surface's own color
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * vFin.x * uPGlow${o.glow ? ' * ' + o.glow : ''};
        { float pNV = saturate( dot( normal, normalize( vViewPosition ) ) ); diffuseColor.rgb *= 1.0 + vFin.w * 0.55 * pow( 1.0 - pNV, 2.0 ); diffuseColor.rgb = min( diffuseColor.rgb, vec3( 1.0 ) ); }`);
  };
  m.customProgramCacheKey = () => name + '2'; return m;
}

// ================= the skeleton and the old animations =================
const rig = { rest: null, inv: null, parent: null };
const KL = 1.25, KT = .828, KA = .86, FACE_BONES = { eyel: [EYE.x, EYE.y, EYE.z], eyer: [-EYE.x, EYE.y, EYE.z], lids: [0, EYE.y, EYE.z], browl: [.085, EYE.y + .085, .2], browr: [-.085, EYE.y + .085, .2], mouth: [0, 1.35, .2] };
const FACTOR = n => /leg|foot|toes|root|hips/.test(n) ? KL : /lowerarm|wrist|hand/.test(n) ? KA : KT;
const newOffset = (n, p) => { const k = FACTOR(n), s = n.endsWith('r') ? -1 : 1; if (/^upperleg/.test(n)) return [J.leg[0] * s, p[1] * k, p[2] * k]; if (/^upperarm/.test(n)) return [J.arm[0] * s, p[1] * k, p[2] * k]; return [p[0] * k, p[1] * k, p[2] * k]; };
export function init({ templ, clips }) {
  const src = {}; templ.traverse(o => { if (!src[o.name]) src[o.name] = o; }); rig.old = {}; rig.rest = BONES.map(n => { const o = src[n]; if (!o) { const h = FACE_BONES[n]; return { n, parent: B.head, p: sub(h, [0, .406 * KL + .836 * KT, 0]), q: [0, 0, 0, 1] }; } const p = o.position.toArray(), q = o.quaternion.toArray(); rig.old[n] = { p, q }; return { n, parent: o.parent && B[o.parent.name] != null ? B[o.parent.name] : -1, p: newOffset(n, p), q }; });
  const b = bones(); b[0].updateMatrixWorld(true); rig.inv = b.map(x => x.matrixWorld.clone().invert()); adapt(clips);
}
function bones() { const L = rig.rest.map(r => { const b = new THREE.Bone(); b.name = r.n; b.position.fromArray(r.p); b.quaternion.fromArray(r.q); return b; }); rig.rest.forEach((r, i) => { if (r.parent >= 0) L[r.parent].add(L[i]); }); return L; }
// Every clip is re-timed and re-fitted once to the new figure: longer legs, narrower hips, arms that hang instead of sticking out.
const HIP = { Sit_Chair_Idle: -.30, Sit_Chair_Pose: -.30, Sit_Floor_Idle: .02, Sit_Floor_Pose: .02, Lie_Idle: -.21, Lie_Pose: -.21 }; // meters added to the hips so seats, floor and back meet the new body
const PACE = { Walking_A: .58, Walking_B: .58, Walking_C: .58, Walking_Backwards: .60, Running_A: .84, Running_B: .84 };
function adapt(CL) {
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qi = new THREE.Quaternion(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3();
  for (const name of Object.keys(CL)) {
    const c = CL[name]; if (c.userData && c.userData.dusty) continue; const out = [], pace = PACE[name] || 1;
    for (const t of c.tracks) {
      const [n, prop] = t.name.split('.'); if (B[n] == null || !rig.old[n]) continue; // the IK helpers
      if (prop === 'scale') continue;
      const old = rig.old[n], rest = rig.rest[B[n]];
      if (prop === 'position') {
        let d = 0; for (let i = 0; i < t.values.length; i++) d = Math.max(d, Math.abs(t.values[i] - old.p[i % 3])); if (d < .004 && n !== 'hips') continue;
        const k = /^upperarm|handslot/.test(n) ? .5 : FACTOR(n), V = new Float32Array(t.values.length); for (let i = 0; i < V.length; i++) V[i] = rest.p[i % 3] + (t.values[i] - old.p[i % 3]) * k; if (n === 'hips' && HIP[name]) for (let i = 0; i < V.length; i++) if (i % 3 !== 1) V[i] = t.values[i]; if (n === 'hips' && HIP[name]) for (let i = 1; i < V.length; i += 3) V[i] += HIP[name];
        const u = new THREE.VectorKeyframeTrack(t.name, t.times, V); out.push(u);
      } else out.push(new THREE.QuaternionKeyframeTrack(t.name, t.times, t.values));
    }
    if (!/Ranged|Lie|Sit_Floor|Block/.test(name)) for (const e of ['l', 'r']) { // arms: bring hanging arms in toward the slimmer body
      const U = out.find(t => t.name === `upperarm${e}.quaternion`), L = out.find(t => t.name === `lowerarm${e}.quaternion`); if (!U) continue; const li = L && L.createInterpolant(new Float32Array(4)), sg = e === 'l' ? 1 : -1; const nu = new Float32Array(U.values.length), extra = [];
      for (let i = 0; i < U.times.length; i++) { q.fromArray(U.values, i * 4); a.copy(Y).applyQuaternion(q); const hang = smooth(.15, -.45, a.y), nx = lerp(a.x, sg * Math.max(.10, Math.abs(a.x) * .38), hang); v.set(nx, a.y, a.z).normalize(); q2.setFromUnitVectors(a, v); extra.push(q2.clone(), hang); q.premultiply(q2); q.toArray(nu, i * 4); }
      U.values = nu;
      if (L) { const nl = new Float32Array(U.times.length * 4); for (let i = 0; i < U.times.length; i++) { q.fromArray(U.values, i * 4); const r = li.evaluate(U.times[i]); q2.fromArray(r); a.copy(Y).applyQuaternion(q2).applyQuaternion(q); const h = extra[i * 2 + 1], tx = lerp(a.x, sg * clamp(a.x * sg, -.16, .10), h); v.set(tx, a.y, a.z).normalize(); qi.setFromUnitVectors(a, v); q2.premultiply(q).premultiply(qi).premultiply(q.clone().invert()); q2.toArray(nl, i * 4); } L.times = U.times.slice(); L.values = nl; }
    }
    if (pace !== 1) for (const t of out) t.times = Array.prototype.map.call(t.times, x => x * pace) && Float32Array.from(t.times, x => x * pace);
    const k = new THREE.AnimationClip(c.name, c.duration * pace, out); k.userData = { dusty: true }; CL[name] = k;
  }
  if (CL.Sit_Chair_Idle) { sitLegs(CL.Sit_Chair_Idle); if (CL.Sit_Chair_Pose) sitLegs(CL.Sit_Chair_Pose); authorAll(CL); }
}
const _r = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Quaternion(), m: new THREE.Matrix4() };
// two-bone leg solve: puts the ankle at `t` (world), knee toward `pole`; writes local rotations of the three leg bones; the foot keeps `fq` (world)
export function solveLeg(L, e, t, pole, fq) {
  const U = L[B['upperleg' + e]], K = L[B['lowerleg' + e]], F = L[B['foot' + e]], { a, b, c, d, q, p } = _r; U.parent.updateWorldMatrix(true, false); U.updateMatrix(); a.setFromMatrixPosition(U.matrixWorld.multiplyMatrices(U.parent.matrixWorld, U.matrix));
  const l1 = K.position.length(), l2 = F.position.length(), D = Math.min(l1 + l2 - .002, Math.max(.05, a.distanceTo(t))); b.copy(t).sub(a).normalize(); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); c.copy(pole).addScaledVector(b, -pole.dot(b)).normalize(); d.copy(a).addScaledVector(b, x).addScaledVector(c, h); // the knee
  const frame = (from, to) => { const y = to.clone().sub(from).normalize(), xx = new THREE.Vector3().crossVectors(y, c).normalize(), z = new THREE.Vector3().crossVectors(xx, y); return new THREE.Quaternion().setFromRotationMatrix(_r.m.makeBasis(xx, y, z)); };
  U.parent.getWorldQuaternion(q); const wu = frame(a, d), an = a.clone().addScaledVector(b, D), wl = frame(d, an); U.quaternion.copy(q.clone().invert().multiply(wu)); K.quaternion.copy(wu.clone().invert().multiply(wl)); if (fq) F.quaternion.copy(wl.clone().invert().multiply(fq));
}
function footRest() { const b = bones(); b[0].updateMatrixWorld(true); return { l: b[B.footl].getWorldQuaternion(new THREE.Quaternion()), r: b[B.footr].getWorldQuaternion(new THREE.Quaternion()) }; }
// two-bone arm: swings the upper arm and the forearm from the pose they are in, so the natural twist of the hand stays
export function solveArm(L, e, t, pole) {
  const U = L[B['upperarm' + e]], K = L[B['lowerarm' + e]], H = L[B['hand' + e]], Y = new THREE.Vector3(0, 1, 0), aim = (b, to) => { b.parent.updateWorldMatrix(true, false); b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix); const o = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), pq = b.parent.getWorldQuaternion(new THREE.Quaternion()), w = pq.clone().multiply(b.quaternion), y = Y.clone().applyQuaternion(w); w.premultiply(new THREE.Quaternion().setFromUnitVectors(y, to.clone().sub(o).normalize())); b.quaternion.copy(pq.invert().multiply(w)); b.updateMatrixWorld(true); };
  U.parent.updateWorldMatrix(true, false); U.updateMatrix(); const a = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(U.parent.matrixWorld, U.matrix)), l1 = K.position.length(), l2 = L[B['wrist' + e]].position.length() + H.position.length(), D = clamp(a.distanceTo(t), .1, l1 + l2 - .004), b = t.clone().sub(a).normalize(), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), c = pole.clone().addScaledVector(b, -pole.dot(b)).normalize();
  aim(U, a.clone().addScaledVector(b, x).addScaledVector(c, Math.sqrt(Math.max(0, l1 * l1 - x * x)))); aim(K, a.clone().addScaledVector(b, D));
}
// New clips, written as poses: fn(L, t, h) moves the bones of one frame; t runs 0..1 over the clip. base: the old clip to start from
const qx = a => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a), qy = a => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), qz = a => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
function author(CL, name, base, dur, N, fn) {
  if (CL[name] || !CL[base]) return; const F = footRest(), out = {}, push = (n, k, v) => (out[n + '.' + k] = out[n + '.' + k] || []).push(...v), times = Array.from({ length: N + 1 }, (_, i) => i / N * dur), src = CL[base].tracks.map(t => [t.name.split('.'), t.createInterpolant(new Float32Array(t.getValueSize()))]);
  for (let i = 0; i <= N; i++) {
    const L = bones(), t = i / N; for (const [[n, p], I] of src) { const v = I.evaluate(t % 1 * CL[base].duration); if (p === 'quaternion') L[B[n]].quaternion.fromArray(v); else L[B[n]].position.fromArray(v); } L[0].updateMatrixWorld(true); const up = () => L[0].updateMatrixWorld(true), V = (x, y, z) => new THREE.Vector3(x, y, z);
    const an = {}; for (const e of ['l', 'r']) an[e] = V().setFromMatrixPosition(L[B['foot' + e]].matrixWorld);
    fn(L, t, { up, V, an, turn: (n, q) => L[B[n]].quaternion.multiply(q), hand: (e, x, y, z, px = .8, py = -.6, pz = -.2) => solveArm(L, e, V(x, y, z), V(px * (e === 'l' ? 1 : -1), py, pz)), foot: (e, x, y, z, rx = 0, ry = 0) => { const s = e === 'l' ? 1 : -1; solveLeg(L, e, V(x, y, z), V(s * .22, .3, 1), qy(ry).multiply(qx(rx)).multiply(F[e])); } });
    push('hips', 'position', L[B.hips].position.toArray()); for (const n of BONES.slice(1, 22)) if (!/slot/.test(n)) push(n, 'quaternion', L[B[n]].quaternion.toArray());
  }
  const k = new THREE.AnimationClip(name, dur, Object.keys(out).map(n => new (/position/.test(n) ? THREE.VectorKeyframeTrack : THREE.QuaternionKeyframeTrack)(n, times, out[n]))); k.userData = { dusty: true }; CL[name] = k;
}
const S1 = a => Math.sin(a * TAU), C1 = a => Math.cos(a * TAU);
export const IDLES = ['Idle', 'Idle_Hip', 'Idle_Back', 'Idle_Ease', 'Idle_Chin'], DANCES = ['Cheer', 'Dance_Step', 'Dance_Wave', 'Dance_Bounce'];
function authorAll(CL) {
  // riding a bicycle: seat, bars and turning pedals of the game's bike (its rider stands .18 up and .18 back). One turn a second
  author(CL, 'Ride_Bike', 'Sit_Chair_Idle', 1, 16, (L, t, h) => {
    L[B.hips].position.set(S1(t) * .008, .655 + S1(t * 2) * .006, .06); h.turn('hips', qx(.16)); h.turn('spine', qx(.17)); h.turn('chest', qx(.12)); h.turn('head', qx(-.36)); h.up();
    for (const e of ['l', 'r']) { const s = e === 'l' ? 1 : -1, a = t + (s > 0 ? 0 : .5); h.foot(e, s * .115, .43 + C1(a) * .10, .045 + S1(a) * .10, .10 + .16 * S1(a)); h.hand(e, s * .235, .855, .60, .8, -.6, -.1); }
  });
  // four more ways to stand around
  const lean = (L, h, x, br) => { L[B.hips].position.x += x; h.turn('hips', qz(-x * 1.6)); h.turn('spine', qz(x * 2.4)); h.turn('chest', qx(br)); h.up(); for (const e of ['l', 'r']) { const s = e === 'l' ? 1 : -1; h.foot(e, h.an[e].x * .92, h.an[e].y, h.an[e].z + (s * x < 0 ? .045 : 0), 0, s * .22); } };
  author(CL, 'Idle_Hip', 'Idle', 3.2, 8, (L, t, h) => { lean(L, h, .035, .012 * S1(t)); h.hand('l', .20, .70, .055, 1, -.05, -.35); h.hand('r', -.245, .655 + .004 * S1(t), .03, .3, -.1, -1); });
  author(CL, 'Idle_Back', 'Idle', 3.6, 8, (L, t, h) => { lean(L, h, -.012, -.05 + .014 * S1(t)); h.hand('l', .07, .72, -.165, 1, 0, -.6); h.hand('r', -.07, .69, -.175, 1, 0, -.6); });
  author(CL, 'Idle_Ease', 'Idle', 3.4, 8, (L, t, h) => { lean(L, h, -.034, .012 * S1(t)); h.hand('l', .245, .64 + .004 * S1(t), .05, .3, -.1, -1); h.hand('r', -.235, .645, .015, .3, -.1, -1); });
  author(CL, 'Idle_Chin', 'Idle', 4.2, 8, (L, t, h) => { lean(L, h, .028, .010 * S1(t)); h.turn('head', qz(.05 + .03 * S1(t))); h.up(); h.hand('l', -.03, .90, .185, .8, -.5, .1); h.hand('r', -.075, 1.115 + .006 * S1(t), .20, .7, -.9, .2); });
  // three more dances; four beats each
  const step = (L, h, x, y, tw) => { L[B.hips].position.x += x; L[B.hips].position.y -= y; h.turn('hips', qy(tw).multiply(qz(-x * 2.2))); h.turn('spine', qz(x * 2.6)); h.turn('chest', qy(-tw * 1.4)); h.turn('head', qy(tw * .5)); h.up(); };
  author(CL, 'Dance_Step', 'Idle', 2, 24, (L, t, h) => { const a = S1(t * 2), b = Math.abs(S1(t * 2)); step(L, h, a * .065, .035 * (1 - b) + .012, a * .22); for (const e of ['l', 'r']) { const s = e === 'l' ? 1 : -1, w = Math.max(0, -s * a); h.foot(e, s * .135 + (s * a < 0 ? -s * .05 * w : 0), .19 + .075 * w * (1 - .3 * w), .0 + .03 * w, .25 * w, s * .25); h.hand(e, s * lerp(.27, .30, w), lerp(.88, 1.42, w), lerp(.20, .16, w), .9, -.6, -.3); } });
  author(CL, 'Dance_Wave', 'Idle', 4, 24, (L, t, h) => { const a = S1(t), a2 = S1(t * 4); step(L, h, a * .055, .022 + .014 * a2, a * .12); for (const e of ['l', 'r']) { const s = e === 'l' ? 1 : -1; h.foot(e, s * .14, .185, 0, 0, s * .25); h.hand(e, s * .20 + a * .15 + .02 * a2, 1.52 - .05 * s * a, .04 + .05 * C1(t * 2 + s * .1), 1, -.2, .1); } });
  author(CL, 'Dance_Bounce', 'Idle', 1, 16, (L, t, h) => { const a = S1(t), b = .5 - .5 * C1(t * 2); step(L, h, a * .02, .05 * b, a * .34); h.turn('head', qx(.12 * b)); h.up(); for (const e of ['l', 'r']) { const s = e === 'l' ? 1 : -1; h.foot(e, s * .15, .19 + .02 * Math.max(0, s * a), .01, 0, s * .3); h.hand(e, s * .20 + a * .04, .93 + .07 * s * a, .24 + .05 * s * a, 1, -.4, -.5); } });
}
// on a chair: the old short legs stuck straight out; these bend at the knee and reach for the floor
function sitLegs(c) {
  const L = bones(), F = footRest(), h = c.tracks.find(t => t.name === 'hips.position'), hq = c.tracks.find(t => t.name === 'hips.quaternion'); L[B.hips].position.fromArray(h.values, 0); if (hq) L[B.hips].quaternion.fromArray(hq.values, 0); L[0].updateMatrixWorld(true); const hp = L[B.hips].getWorldPosition(new THREE.Vector3());
  for (const e of ['l', 'r']) { const s = e === 'l' ? 1 : -1, fq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, s * .22, 0)).multiply(F[e]); solveLeg(L, e, new THREE.Vector3(s * .135, Math.max(.181, hp.y + .141 - .20), hp.z + .30), new THREE.Vector3(s * .25, 1, .55), fq); }
  c.tracks = c.tracks.filter(t => !/leg|foot|toes/.test(t.name)); for (const e of ['l', 'r']) for (const n of ['upperleg', 'lowerleg', 'foot']) c.tracks.push(new THREE.QuaternionKeyframeTrack(`${n}${e}.quaternion`, [0], L[B[n + e]].quaternion.toArray()));
}

// ================= live people =================
const live = new Set(), stub = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 4)); g.setAttribute('fin', new THREE.BufferAttribute(new Float32Array(12), 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(12), 4, true)); return g; })();
let frame = 0; const Q = { hero: 8, mid: 30, heroD: 12, midD: 40, ms: 4 };
export function setQuality(q) { Object.assign(Q, { low: { hero: 1, mid: 6 }, medium: { hero: 4, mid: 16 }, high: { hero: 8, mid: 30 }, ultra: { hero: 12, mid: 48 } }[q] || {}); }
const headBox = new THREE.BoxGeometry(HEAD.rx * 2, HEAD.ry * 2, HEAD.rz * 2), noGeo = new THREE.BufferGeometry();
// returns the same object makeCharacter always returned: {g, model, mixer, actions, cur, lock, acc, kind, wings}
export function make(sp, o = {}) {
  const g = new THREE.Group(), m = new THREE.Group(), L = bones(), T = TYPES[sp.type] || TYPES.slim; g.add(m); m.name = 'Dusty'; m.add(L[0]); const k = sp.size || 1; m.scale.set(T.w * k, T.h * k, T.w * k);
  const mesh = new THREE.SkinnedMesh(stub, material()); mesh.name = 'CharacterMerged'; mesh.castShadow = mesh.receiveShadow = true; m.add(mesh); mesh.bind(new THREE.Skeleton(L, rig.inv), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), sp.bird ? 2.6 : 1.7); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-.4, 0, -.3), new THREE.Vector3(.4, 1.78, .3)); mesh.frustumCulled = o.cull !== false || !sp.bird;
  // stand-ins for the parts other files look for by name: the head's box (to size a hat) and a hat that can be taken off
  const hb = new THREE.Mesh(headBox, material()); hb.name = 'Head_box'; hb.visible = false; hb.position.set(0, HEAD.y - J.head[1], HEAD.z); L[B.head].add(hb);
  const ht = new THREE.Mesh(noGeo, material()); ht.name = 'Hat_part'; L[B.head].add(ht);
  const c = { g, model: m, mixer: new THREE.AnimationMixer(m), actions: {}, cur: null, lock: 0, acc: 0, kind: o.kind || 'rogue', wings: null, spec: sp, mesh, bones: L, geo: [null, null, null], lod: -1, seen: -9, d: 1e9, idle: sp.role || sp.bird ? null : IDLES[(sp.seed >>> 5) % 5], dance: sp.bird ? null : DANCES[(sp.seed >>> 9) % 4], face: { t: (sp.seed % 97) / 20, blink: 0, open: 0, up: 0, yaw: 0, pitch: 0 }, dusty: true };
  Object.defineProperty(ht, 'visible', { get: () => false, set: v => { if (!v && c.spec.hat) respec(c, Object.assign({}, c.spec, { hat: 0, hatGone: 1 })); } });
  mesh.onBeforeRender = () => { c.seen = frame; }; g.userData.char = c; live.add(c); return c;
}
let job = null; // {c, q, sp, j}: the person being sculpted right now, a few steps a frame
function work(c, q, end) { if (job && (job.c !== c || job.q !== q || job.sp !== c.spec)) { if (job.c.gone || job.c.spec !== job.sp) { job.j.s.free(); job = null; } else c = job.c, q = job.q; } if (!job) { const j = plan(c.spec, q); job = { c, q, sp: c.spec, j }; } while (job.j.st.length) { job.j.st.shift()(); if (performance.now() > end && job.j.st.length) return false; } c.geo[q] = job.j.s.geometry(); job = null; return true; }
export function respec(c, sp) { c.spec = sp; c.geo.forEach(x => x && x.dispose()); c.geo = [null, null, null]; if (c.lod >= 0) use(c, c.lod); }
function use(c, q) { if (!c.geo[q]) c.geo[q] = geometryFor(c.spec, q); if (c.mesh.geometry !== c.geo[q]) c.mesh.geometry = c.geo[q]; c.lod = q; }
export function dispose(c) { live.delete(c); if (c.free) c.free(); c.geo.forEach(x => x && x.dispose()); c.geo = [null, null, null]; c.mesh.geometry = stub; c.mixer.stopAllAction(); c.mixer.uncacheRoot(c.model); c.mesh.skeleton.dispose(); c.gone = true; }
export function force(c, q) { c.fixed = q; use(c, q); }
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
// once per frame, after the animations and before drawing. env: {night 0..1, focus: Vector3 (where Phoenix is), time}
export function update(dt, camera, env = {}) {
  frame++; uni.uTime.value += dt; if (env.night != null) uni.uGlow.value = lerp(.35, 1.25, env.night); const list = [], cp = _v.setFromMatrixPosition(camera.matrixWorld).clone();
  for (const c of live) { if (frame - c.seen > 2) { if (c.lod < 0 || frame - c.seen < 900) continue; if (c.geo[0] && !c.fixed) { c.geo[0].dispose(); c.geo[0] = null; if (c.lod === 0) { c.lod = -1; c.mesh.geometry = c.geo[2] || c.geo[1] || stub; } } continue; } const e = c.g.matrixWorld.elements; c.d = Math.hypot(e[12] - cp.x, e[13] + 1 - cp.y, e[14] - cp.z); list.push(c); }
  list.sort((a, b) => a.d - b.d); const end = performance.now() + Q.ms; let h = Q.hero, m = Q.mid;
  for (const c of list) {
    let q = c.fixed != null ? c.fixed : c.spec.bird && c.main ? 0 : c.d < Q.heroD * (c.lod === 0 ? 1.12 : 1) && h > 0 ? 0 : c.d < Q.midD * (c.lod === 1 ? 1.1 : 1) && m > 0 ? 1 : 2; if (q === 0) h--; else if (q === 1) m--;
    if (q !== c.lod) { if (c.geo[q]) use(c, q); else if (performance.now() < end) { if (c.lod < 0 && q === 0 && !c.geo[2]) { if (work(c, 2, end)) use(c, 2); } else if (work(c, q, end) && c.geo[q]) use(c, q); } if (q > 0 && c.geo[0] && c.d > 30 && c.fixed == null) { c.geo[0].dispose(); c.geo[0] = null; } }
    if (c.tick) c.tick(dt, env); if (c.lod < 2 && c.d < 22) faceLife(c, dt, env);
  }
}
const MOOD = { Cheer: [.85, 1], Jump_Idle: [.7, 1], Jump_Full_Short: [.6, 1], Hit_A: [.9, .8], Hit_B: [.9, .8], Death_A: [.4, 0], Running_A: [.25, .1], Lie_Idle: [.08, 0], Lie_Pose: [.08, 0], Interact: [.35, .5], Throw: [.5, .4] };
function faceLife(c, dt, env) {
  const f = c.face, L = c.bones, sp = c.spec; f.t -= dt; if (f.t < 0) f.t = 2.2 + ((sp.seed >>> 3) % 31) / 10 + Math.random() * 1.5; const asleep = c.cur === 'Lie_Idle' && !c.awake, b = asleep ? 1 : f.t < .16 ? Math.sin(f.t / .16 * Math.PI) : 0; const lid = (sp.f.lid || .6) + .42; L[B.lids].rotation.x = b * lid;
  const md = c.mood || MOOD[c.cur] || MOOD[(c.cur || '').replace(/__.*/, '')] || [0, 0], k = Math.min(1, dt * 9); f.open += (md[0] - f.open) * k; f.up += (md[1] - f.up) * k; const mw = f.open * (1 + .12 * Math.sin(uni.uTime.value * 11 + sp.seed)), r = rig.rest;
  L[B.mouth].position.y = r[B.mouth].p[1] - MOUTH_OPEN * Math.max(0, mw); L[B.browl].position.y = r[B.browl].p[1] + .014 * f.up; L[B.browr].position.y = r[B.browr].p[1] + .014 * f.up; L[B.browl].rotation.z = -.12 * f.up; L[B.browr].rotation.z = .12 * f.up;
  // look: eyes first, then the head follows (the head turn is taken off again before the animation writes its next pose)
  const H = L[B.head]; if (f.left && H.quaternion.equals(f.left)) H.quaternion.copy(f.base); let yaw = 0, pit = 0;
  if (env.focus && !c.main && !asleep && c.d < 16) { H.updateWorldMatrix(true, false); _w.copy(env.focus); _w.y += 1.3; H.worldToLocal(_w); const dd = _w.length(); if (dd > .5 && dd < 9 && _w.z > dd * .05) { yaw = clamp(Math.atan2(_w.x, _w.z), -1, 1); pit = clamp(-Math.atan2(_w.y - .27, Math.hypot(_w.x, _w.z)), -.45, .45); } }
  if (!yaw) { const s = Math.sin(uni.uTime.value * .37 + sp.seed) + Math.sin(uni.uTime.value * .23 + sp.seed * 2); yaw = Math.abs(s) > 1.1 ? .3 * Math.sign(s) : 0; }
  f.yaw += (yaw - f.yaw) * Math.min(1, dt * 5); f.pitch += (pit - f.pitch) * Math.min(1, dt * 5); f.base = (f.base || new THREE.Quaternion()).copy(H.quaternion); H.quaternion.multiply(_q.setFromEuler(_e.set(f.pitch * .45, f.yaw * .55, 0))); f.left = (f.left || new THREE.Quaternion()).copy(H.quaternion);
  const ey = clamp(f.yaw * .5, -.42, .42), ep = clamp(f.pitch * .55, -.25, .25); L[B.eyel].rotation.set(ep, ey - .03, 0); L[B.eyer].rotation.set(ep, ey + .03, 0);
}
export const _dbg = { rig, bones, live, Q, B, footRest };
