// gfx/peoplekit.js — the sculpting tools behind the people of the Dusty City (used by people.js and phoenix.js).
// Everything is built in code, in meters, in the rest pose: standing, arms straight out, palms down, facing +z, left hand at +x.
// A Sculpt collects vertices with four things baked in: painted color, finish (glow, roughness, metal, fuzz), bone weights, normal.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const gauss = (x, y, z, s) => Math.exp(-(x * x + y * y + z * z) / (2 * s * s));
export function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- color (linear rgb triples) ----------
const s2l = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
const _hc = new Map();
export function hex(h) { if (Array.isArray(h)) return h; let c = _hc.get(h); if (!c) _hc.set(h, c = [s2l((h >> 16 & 255) / 255), s2l((h >> 8 & 255) / 255), s2l((h & 255) / 255)]); return c; }
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => typeof k === 'number' ? [a[0] * k, a[1] * k, a[2] * k] : [a[0] * k[0], a[1] * k[1], a[2] * k[2]];
export const lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
export const sat = (c, k) => { const l = lum(c); return [Math.max(0, l + (c[0] - l) * k), Math.max(0, l + (c[1] - l) * k), Math.max(0, l + (c[2] - l) * k)]; };
// darker the way a painter does it: toward violet, never toward grey
export const shadeOf = (c, k) => mul(c, [lerp(1, .52, k), lerp(1, .42, k), lerp(1, .62, k)]);
export const lightOf = (c, k) => mix(c, [1, .95, .85], k);

// ---------- finishes: [glow, roughness, metal, fuzz] ----------
export const FIN = { skin: [0, .58, 0, .55], cloth: [0, .92, 0, .2], knit: [0, 1, 0, .6], fur: [0, 1, 0, 1], leather: [0, .5, 0, .05], rubber: [0, .7, 0, 0], gloss: [0, .22, 0, 0], metal: [0, .28, .85, 0], chrome: [0, .12, .95, 0], hair: [0, .55, 0, .35], eye: [0, .12, 0, 0], ink: [0, .8, 0, 0], sequin: [.06, .25, .6, .2], glow: [1, .5, 0, 0], soft: [.45, .7, 0, .3], feather: [.12, .7, 0, .6] };

// ---------- proportions ----------
// The one place that says how tall, long and wide people are (6.5 heads). people.js, phoenix.js and the crowd (G20) all read it.
// Pattern space: the clothes are cut on a pattern (the numbers in people.js: knee at .365, waist at .88, shoulder at 1.088, head from
// 1.206 to 1.73, arm from .165 to .744) and fitted to the body by the maps below, the way a tailor's block is fitted to a client.
export const J = {
  hips: [0, .76, 0], spine: [0, 1.0, -.004], chest: [0, 1.205, -.006], head: [0, 1.492, -.004],
  arm: [.158, 1.368, -.008], elbow: [.436, 1.368, -.008], wrist: [.688, 1.368, -.008], hand: [.732, 1.368, -.008], slot: [.782, 1.342, .0],
  leg: [.087, .9, -.004], knee: [.087, .492, -.004], ankle: [.087, .1, -.004], toes: [.087, .022, .122],
};
export const CHIN = 1.484, HEAD = { y: 1.6065, z: .004, rx: .080, ry: .1225, rz: .092 }; // the skull; hair comes on top
export const EYE = { x: .0330, y: 1.6060, z: .0635, r: .0174 };
// bones of the new rig (the old names, minus the 18 IK helpers nobody drew, plus six small ones for the face)
export const BONES = ['root', 'hips', 'spine', 'chest', 'head', 'upperarml', 'lowerarml', 'wristl', 'handl', 'handslotl', 'upperarmr', 'lowerarmr', 'wristr', 'handr', 'handslotr', 'upperlegl', 'lowerlegl', 'footl', 'toesl', 'upperlegr', 'lowerlegr', 'footr', 'toesr', 'eyel', 'eyer', 'lids', 'browl', 'browr', 'mouth'];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

// ---------- weights: each returns [bone, weight, bone, weight, ...] ----------
const two = (a, b, t) => t <= .001 ? [a, 1] : t >= .999 ? [b, 1] : [a, 1 - t, b, t];
export const W = {
  rigid: b => { const w = [b, 1]; return () => w; },
  torso: (x, y) => y < .74 ? two(B.hips, B.spine, smooth(.6, .74, y)) : y < 1.05 ? two(B.spine, B.chest, smooth(.83, 1.0, y)) : two(B.chest, B.head, smooth(1.15, 1.225, y)),
  arm: (x, y, z) => { const t = Math.abs(x), l = x > 0; if (t < .24) return two(B.chest, l ? B.upperarml : B.upperarmr, smooth(.09, .235, t)); if (t < .48) return two(l ? B.upperarml : B.upperarmr, l ? B.lowerarml : B.lowerarmr, smooth(.325, .42, t)); return two(l ? B.lowerarml : B.lowerarmr, l ? B.handl : B.handr, smooth(.575, .615, t)); },
  leg: (x, y, z) => { const l = x > 0; if (y > .5) return two(l ? B.upperlegl : B.upperlegr, B.hips, .5 * smooth(.62, .74, y)); if (y > .26) return two(l ? B.lowerlegl : B.lowerlegr, l ? B.upperlegl : B.upperlegr, smooth(.31, .42, y)); return two(l ? B.footl : B.footr, l ? B.lowerlegl : B.lowerlegr, smooth(.13, .215, y)); },
  foot: (x, y, z) => two(x > 0 ? B.footl : B.footr, x > 0 ? B.toesl : B.toesr, smooth(.085, .15, z)),
  // cloth that hangs from the waist: follows the hips on top and both legs below, so a coat or a skirt opens when they sit or run
  skirt: (top, k = .85) => (x, y, z) => { const d = smooth(top, top - .34, y) * k * lerp(.42, 1, smooth(-.14, .06, z)); if (d < .01) return [B.hips, 1]; const s = smooth(-.09, .09, x); return [B.hips, 1 - d, B.upperlegl, d * s, B.upperlegr, d * (1 - s)]; },
};
W.head = W.rigid(B.head); W.chest = W.rigid(B.chest); W.hips = W.rigid(B.hips);
// a long garment: torso weights above the hips, skirt weights below
W.coat = (k) => { const s = W.skirt(.66, k); return (x, y, z) => y > .7 ? W.torso(x, y) : s(x, y, z); };

const V3 = (a, b, c) => [a, b, c], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export { sub, add3, sc };
const rotAx = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };

// big scratch arrays, reused: building a person makes almost no garbage
const POOL = [], grow = (o, n) => { const b = { n, P: new Float32Array(n * 3), N: new Float32Array(n * 3), C: new Float32Array(n * 3), F: new Float32Array(n * 4), K: new Float32Array(n), S: new Float32Array(n * 6) }; if (o) for (const k of ['P', 'N', 'C', 'F', 'K', 'S']) b[k].set(o[k]); return b; };
export class Sculpt {
  // q: 0 hero, 1 mid, 2 far
  constructor(q) { this.q = q; this.sp = null; const b = this.buf = POOL.pop() || grow(null, 9000); this.use(b); this.I = []; this.nv = 0; this.fin = FIN.cloth; this.w = W.torso; this.paint = true; this.part = 0; }
  use(b) { this.buf = b; this.P = b.P; this.N = b.N; this.C = b.C; this.F = b.F; this.K = b.K; this.S = b.S; }
  free() { if (this.buf && POOL.length < 3) POOL.push(this.buf); this.buf = null; }
  seg(n, min = 3) { return Math.max(min, Math.round(n * (this.q === 0 ? .67 : this.q === 1 ? .36 : .28))); }
  // how many corners something round of radius R (meters) needs: a finger or a bead gets few, a torso all it asked for. slack: how far
  // the edge may cut the true curve (1.7 mm at the head and hands of somebody close by). Heads and hair ask seg() directly and stay fine
  corners(n, min, R) { const k = this.q === 0 ? .56 : this.q === 1 ? .31 : .28, slack = this.q === 0 ? .0017 : .0045; n = Math.round(n * k); return Math.max(min, R > slack ? Math.min(n, Math.ceil(Math.PI / Math.acos(1 - slack / R))) : min); }
  vert(p, c, ao, w, fin) {
    const M = w.map || this.sp, d0 = p; if (M) p = M(p); // from the pattern to the body
    if (this.nv >= this.buf.n) this.use(grow(this.buf, this.buf.n * 2)); const n = this.nv, a = n * 3, f = n * 4, g = n * 6, P = this.P, N = this.N, C = this.C, F = this.F, S = this.S;
    P[a] = p[0]; P[a + 1] = p[1]; P[a + 2] = p[2]; N[a] = N[a + 1] = N[a + 2] = 0; C[a] = c[0]; C[a + 1] = c[1]; C[a + 2] = c[2]; F[f] = fin[0]; F[f + 1] = fin[1]; F[f + 2] = fin[2]; F[f + 3] = fin[3]; this.K[n] = ao;
    const k = w(d0[0], d0[1], d0[2]), m = k.length; S[g] = k[0]; S[g + 1] = k[1]; S[g + 2] = m > 2 ? k[2] : 0; S[g + 3] = m > 2 ? k[3] : 0; S[g + 4] = m > 4 ? k[4] : 0; S[g + 5] = m > 4 ? k[5] : 0; return this.nv++;
  }
  // smooth normals for the vertices added since v0, joining the ones that share a place (hard color edges stay smooth in shape)
  finish(v0, i0, o) {
    const P = this.P, N = this.N, I = this.I;
    for (let i = i0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz;
    }
    if (o && o.weld) { const M = new Map(), key = i => Math.round((P[i * 3] + 4) * 20000) * 3.4359738368e10 + Math.round((P[i * 3 + 1] + 4) * 20000) * 185363 + Math.round((P[i * 3 + 2] + 4) * 20000);
      for (let i = v0; i < this.nv; i++) { const k = key(i), m = M.get(k); if (m == null) M.set(k, i); else { N[m * 3] += N[i * 3]; N[m * 3 + 1] += N[i * 3 + 1]; N[m * 3 + 2] += N[i * 3 + 2]; } } for (let i = v0; i < this.nv; i++) { const m = M.get(key(i)); if (m !== i) { N[i * 3] = N[m * 3]; N[i * 3 + 1] = N[m * 3 + 1]; N[i * 3 + 2] = N[m * 3 + 2]; } } }
    for (let i = v0 * 3; i < this.nv * 3; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    if (o && o.nor && !o.flat) for (let i = v0; i < this.nv; i++) { const k = i * 3, n = o.nor([P[k], P[k + 1], P[k + 2]], [N[k], N[k + 1], N[k + 2]]); N[k] = n[0]; N[k + 1] = n[1]; N[k + 2] = n[2]; }
    if (this.paint && !(o && o.flat)) this.shade(v0, o);
  }
  // the painted light: darker and violet toward the feet, in creases and underneath; warmer and lighter on top
  shade(v0, o) {
    const P = this.P, N = this.N, C = this.C, F = this.F, K = this.K;
    for (let i = v0; i < this.nv; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], ax = Math.abs(x); const h = ax > .21 && y > 1.27 && y < 1.5 ? 1.40 - (ax - .17) * .95 : y; // an arm is painted as if it hangs
      const g = smooth(-.05, 1.45, h), up = N[i * 3 + 1] * .5 + .5, ao = K[i], gl = F[i * 4];
      const k = 1 - Math.min(1, gl);
      let r = lerp(.70, 1.03, g) * lerp(.82, 1.05, up), gg = lerp(.62, 1.02, g) * lerp(.75, 1.04, up), b = lerp(.84, 1.0, g) * lerp(.92, 1.02, up);
      r *= lerp(.52, 1, ao); gg *= lerp(.42, 1, ao); b *= lerp(.62, 1, ao);
      C[i * 3] *= lerp(1, r, k); C[i * 3 + 1] *= lerp(1, gg, k); C[i * 3 + 2] *= lerp(1, b, k); if (y < .13 && k > .5) { const t = .42 * smooth(.13, .01, y) * (.6 + .4 * Math.sin(x * 90 + P[i * 3 + 2] * 60)); C[i * 3] = lerp(C[i * 3], .50, t); C[i * 3 + 1] = lerp(C[i * 3 + 1], .38, t); C[i * 3 + 2] = lerp(C[i * 3 + 2], .26, t); }
    }
  }
  tri(a, b, c, flip) { if (flip) this.I.push(a, c, b); else this.I.push(a, b, c); }
  // rings that say nothing new are left out: where place, size, color, shade and bones run straight from the ring before to the ring after
  thin(R, w) {
    const e = this.q === 0 ? .0011 : this.q === 1 ? .0028 : .005, out = [R[0]], W = r => { const k = (r.w || w)(r.p[0], r.p[1], r.p[2]), m = {}; for (let i = 0; i < k.length; i += 2) m[k[i]] = (m[k[i]] || 0) + k[i + 1]; return m; }; let a = 0;
    const same = (A, r, D, t) => { for (let k = 0; k < 3; k++) if (Math.abs(lerp(A.p[k], D.p[k], t) - r.p[k]) > e) return false; if (Math.abs(lerp(A.a, D.a, t) - r.a) > e || Math.abs(lerp(A.b, D.b, t) - r.b) > e || (A.e || 1) !== (r.e || 1) || (D.e || 1) !== (r.e || 1)) return false;
      if (A.f !== r.f || D.f !== r.f) return false; for (const X of [A, D]) if (X.c !== r.c && (!X.c || !r.c || Math.abs(X.c[0] - r.c[0]) + Math.abs(X.c[1] - r.c[1]) + Math.abs(X.c[2] - r.c[2]) > .02)) return false;
      if (A.u && r.u && (dot(A.u, r.u) < .995 || dot(D.u, r.u) < .995)) return false; const ao = x => x.ao == null ? 1 : x.ao; if (Math.abs(lerp(ao(A), ao(D), t) - ao(r)) > .05) return false; const p = W(A), q = W(r), s = W(D); for (const k of new Set([...Object.keys(p), ...Object.keys(q), ...Object.keys(s)])) if (Math.abs(lerp(p[k] || 0, s[k] || 0, t) - (q[k] || 0)) > .05) return false; return true; };
    const L = (x, y) => Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1], x.p[2] - y.p[2]);
    for (let i = 1; i < R.length - 1; i++) { const D = R[i + 1]; let ok = true; for (let j = a + 1; j <= i && ok; j++) { const l = L(R[a], R[j]), t = l / (l + L(R[j], D) || 1); ok = same(R[a], R[j], D, t); } if (!ok) { out.push(R[i]); a = i; } }
    out.push(R[R.length - 1]); return R.length < 3 ? R : out;
  }
  // A skin over a list of rings. ring: {p, u, v, a, b, e (squareness), c, ao, f, w}. o: n, cap0/cap1 (0 open, 1 flat, 2 round), mod(angle, i), col(angle, i)
  loft(R, o = {}) {
    let big = 0; for (const r of R) big = Math.max(big, r.a, r.b); if (o.mod) big *= 1.6;
    const n = this.corners(o.n || 12, o.min || 5 - this.q, big), v0 = this.nv, i0 = this.I.length, w = o.w || this.w, fin = o.fin || this.fin, idx = []; R = R.slice();
    if (!o.col && !o.mod && !o.warp) R = this.thin(R, w);
    const dir = (a, b) => norm(sub(a.p, b.p));
    const dome = (e, d, k) => { const out = []; const rr = Math.min(e.a, e.b) * k; const S = this.q ? [.8] : rr < .013 ? [.72] : [.5, .85]; for (const s of S) { const c = Math.sqrt(1 - s * s); out.push(Object.assign({}, e, { p: add3(e.p, sc(d, rr * s)), a: e.a * c, b: e.b * c })); } out.pole = add3(e.p, sc(d, rr)); return out; };
    let pole0 = null, pole1 = null;
    if (o.cap1) { const e = R[R.length - 1], d = dir(e, R[R.length - 2]); if (o.cap1 === 1) pole1 = e.p; else { const x = dome(e, d, o.round || .8); pole1 = x.pole; R.push(...x); } }
    if (o.cap0) { const e = R[0], d = dir(e, R[1]); if (o.cap0 === 1) pole0 = e.p; else { const x = dome(e, d, o.round || .8); pole0 = x.pole; R.unshift(...x.reverse()); } }
    const at = (r, i, j) => {
      const th = j / n * TAU + (o.phase || 0); let cs = Math.cos(th), sn = Math.sin(th); const e = r.e || 1;
      if (e !== 1) { cs = Math.sign(cs) * Math.pow(Math.abs(cs), e); sn = Math.sign(sn) * Math.pow(Math.abs(sn), e); }
      const m = o.mod ? o.mod(th, i, r) : 1, a = r.a * m * cs, b = r.b * m * sn, u = r.u || [1, 0, 0], v = r.v || [0, 0, 1];
      const p = [r.p[0] + u[0] * a + v[0] * b, r.p[1] + u[1] * a + v[1] * b, r.p[2] + u[2] * a + v[2] * b]; if (o.warp) o.warp(p, th, i, r);
      return this.vert(p, o.col ? o.col(th, i, r, p) : r.c || o.c, r.ao == null ? 1 : r.ao, r.w || w, r.f || fin);
    };
    R.forEach((r, i) => { const row = []; for (let j = 0; j < n; j++) row.push(at(r, i, j)); idx.push(row); });
    // which way is out?
    const r0 = R[0], r1 = R[R.length - 1], ax = sub(r1.p, r0.p), uv = cross(R[1].u || [1, 0, 0], R[1].v || [0, 0, 1]); const flip = o.flip != null ? o.flip : dot(ax, uv) > 0;
    for (let i = 0; i < idx.length - 1; i++) { const A = idx[i], D = idx[i + 1]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.tri(A[j], D[j], D[k], flip); this.tri(A[j], D[k], A[k], flip); } }
    const cap = (pt, r, row, f) => { const q = this.vert(pt, o.col ? o.col(0, r === R[0] ? 0 : R.length - 1, r, pt) : r.c || o.c, r.ao == null ? 1 : r.ao, r.w || w, r.f || fin); for (let j = 0; j < n; j++) this.tri(q, row[j], row[(j + 1) % n], f); };
    if (pole0) cap(pole0, R[0], idx[0], flip); if (pole1) cap(pole1, R[R.length - 1], idx[idx.length - 1], !flip);
    this.finish(v0, i0, o); return this;
  }
  // a tube along a line of points; radii: number, [a,b] pairs, or a function of t
  tube(pts, rad, o = {}) {
    if (Array.isArray(rad) && rad.length === 2 && typeof rad[0] === 'number' && pts.length > 2) { const ab = rad; rad = () => ab; } const R = []; let up = o.up ? norm(o.up) : null; const m = pts.length; let prev = null;
    for (let i = 0; i < m; i++) {
      const d = norm(sub(pts[Math.min(m - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (!up) up = norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
      if (prev) { const a = cross(prev, d), l = Math.hypot(...a); if (l > 1e-5) up = rotAx(up, sc(a, 1 / l), Math.asin(clamp(l, -1, 1))); }
      let u = sub(up, sc(d, dot(up, d))); u = norm(u); const v = cross(d, u); prev = d; if (!o.up) up = u; else up = norm(o.up);
      const t = i / (m - 1), r = typeof rad === 'function' ? rad(t, i) : Array.isArray(rad) ? rad[i] : rad, ab = Array.isArray(r) ? r : [r, r];
      R.push({ p: pts[i], u, v, a: ab[0], b: ab[1], c: o.cols ? o.cols[i] : o.cf ? o.cf(t) : o.c, ao: o.aof ? o.aof(t) : o.ao, f: o.finf ? o.finf(t) : undefined });
    }
    return this.loft(R, Object.assign({ n: 7, cap0: 2, cap1: 2 }, o));
  }
  // a closed ring of tube: pts go round once; r: number or [a,b] or fn(t); o.mod/o.col as in loft
  hoop(pts, r, o = {}) {
    const r0 = typeof r === 'function' ? Math.max(...[0, .25, .5, .75].map(t => Math.max(...[].concat(r(t))))) : Math.max(...[].concat(r)), n = this.corners(o.n || 7, this.q ? 3 : 4, r0), v0 = this.nv, i0 = this.I.length, w = o.w || this.w, fin = o.fin || this.fin, id = []; if (this.q && pts.length > 15) pts = pts.filter((_, i) => i % 2 === 0); const m = pts.length; let c = [0, 0, 0]; for (const p of pts) c = add3(c, sc(p, 1 / m)); if (o.center) c = o.center;
    for (let i = 0; i < m; i++) {
      const d = norm(sub(pts[(i + 1) % m], pts[(i + m - 1) % m])); let u = sub(pts[i], c); u = norm(sub(u, sc(d, dot(u, d)))); const v = cross(d, u), t = i / m, q = typeof r === 'function' ? r(t) : r, a = Array.isArray(q) ? q[0] : q, b = Array.isArray(q) ? q[1] : q, row = [];
      for (let j = 0; j < n; j++) { const th = j / n * TAU, k = o.mod ? o.mod(th, i, t) : 1, x = Math.cos(th) * a * k, y = Math.sin(th) * b * k; row.push(this.vert([pts[i][0] + u[0] * x + v[0] * y, pts[i][1] + u[1] * x + v[1] * y, pts[i][2] + u[2] * x + v[2] * y], o.col ? o.col(t, th) : o.c, o.ao == null ? 1 : o.ao, w, fin)); } id.push(row);
    }
    for (let i = 0; i < m; i++) { const A = id[i], D = id[(i + 1) % m]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.tri(A[j], D[k], D[j]); this.tri(A[j], A[k], D[k]); } }
    this.finish(v0, i0, o); return this;
  }
  // an egg: c center, r [x,y,z], rot [x,y,z] euler; def(p unit) may bend it; col(unit)
  blob(c, r, o = {}) {
    const big = Math.max(r[0], r[1], r[2]) * (o.def ? 1.6 : 1), n = this.corners(o.n || 12, 5 - (this.q > 1), big), m = Math.min(this.seg(o.m || 8, 4 - (this.q > 1)), Math.max(4 - (this.q > 1), Math.ceil(n * .7))), v0 = this.nv, i0 = this.I.length, w = o.w || this.w, fin = o.fin || this.fin, E = o.rot ? new THREE.Euler(o.rot[0], o.rot[1], o.rot[2]) : null, t = new THREE.Vector3(); let prev = null, first, last;
    const at = (th, ph) => { const s = Math.sin(ph), d = [Math.cos(th) * s, Math.cos(ph), Math.sin(th) * s]; const k = o.def ? o.def(d) : 1; t.set(d[0] * r[0] * k, d[1] * r[1] * k, d[2] * r[2] * k); if (E) t.applyEuler(E); return this.vert([c[0] + t.x, c[1] + t.y, c[2] + t.z], o.col ? o.col(d) : o.c, o.aof ? o.aof(d) : o.ao == null ? 1 : o.ao, w, fin); };
    first = at(0, o.p0 || 0);
    for (let i = 1; i < m; i++) { const row = []; for (let j = 0; j < n; j++) row.push(at(j / n * TAU, lerp(o.p0 || 0, Math.PI, i / m))); for (let j = 0; j < n; j++) { const k = (j + 1) % n; if (!prev) this.tri(first, row[k], row[j]); else { this.tri(prev[j], row[k], row[j]); this.tri(prev[j], prev[k], row[k]); } } prev = row; }
    last = at(0, Math.PI); for (let j = 0; j < n; j++) this.tri(prev[j], prev[(j + 1) % n], last);
    this.finish(v0, i0, o); return this;
  }
  // cloth with thickness: fn(u, v) gives the outer face; th pushes the lining inward. closed: u wraps around. rim: color of the edges
  cloth(fn, nu, nv, o = {}) {
    const th = o.th == null ? .012 : o.th; nu = this.seg(nu, o.minu || 4); nv = this.seg(nv, o.minv || 2); if (th) { nu += nu & 1; if (nv > 3) nv += nv & 1; } // the lining is cut half as fine as the face
    const v0 = this.nv, i0 = this.I.length, w = o.w || this.w, fin = o.fin || this.fin, cl = !!o.closed, mu = cl ? nu : nu + 1, su = th && nu >= 8 ? 2 : 1, sv = th && nv >= 4 ? 2 : 1;
    const g = []; for (let i = 0; i <= nv; i++) { const r = []; for (let j = 0; j < mu; j++) r.push(fn(j / nu, i / nv)); g.push(r); }
    const nrm = (i, j) => { const a = g[i][cl ? (j + 1) % mu : Math.min(mu - 1, j + 1)], b = g[i][cl ? (j + mu - 1) % mu : Math.max(0, j - 1)], c = g[Math.min(nv, i + 1)][j], d = g[Math.max(0, i - 1)][j]; return norm(cross(sub(a, b), sub(c, d))); };
    let s = 1; { const i = nv >> 1, j = mu >> 1, q = nrm(i, j), c = o.center || [0, g[i][j][1], 0]; if (dot(q, sub(g[i][j], c)) < 0) s = -1; if (o.flipN) s = -s; }
    const col = (u, v, inner) => { const c = o.col ? o.col(u, v, inner) : o.c; return c; };
    const fa = o.aof || (() => 1), O = [], IN = [];
    for (let i = 0; i <= nv; i++) { const a = [], b = []; for (let j = 0; j < mu; j++) { const p = g[i][j], u = j / nu, v = i / nv; a.push(this.vert(p, col(u, v, false), fa(u, v), w, o.finf ? o.finf(u, v) : fin)); if (th && !(i % sv) && !(j % su)) { const q = nrm(i, j), k = typeof th === 'function' ? th(u, v) : th; b[j] = this.vert([p[0] - q[0] * s * k, p[1] - q[1] * s * k, p[2] - q[2] * s * k], o.lining ? o.lining : shadeOf(col(u, v, true), .35), fa(u, v) * .75, w, fin); } } O.push(a); IN.push(b); }
    const f = s > 0, J = j => cl ? j % mu : j;
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const k = J(j + 1); this.tri(O[i][j], O[i][k], O[i + 1][k], !f); this.tri(O[i][j], O[i + 1][k], O[i + 1][j], !f); }
    if (th) { for (let i = 0; i < nv; i += sv) for (let j = 0; j < nu; j += su) { const k = J(j + su); this.tri(IN[i][j], IN[i + sv][k], IN[i][k], !f); this.tri(IN[i][j], IN[i + sv][j], IN[i + sv][k], !f); }
      // rims join lining and face, with the same vertices, so the edge reads as a soft fold
      for (let j = 0; j < nu; j += su) { const k = J(j + su), m = J(j + 1); for (const [i, fl] of [[0, !f], [nv, f]]) { this.tri(O[i][j], IN[i][j], IN[i][k], fl); this.tri(O[i][j], IN[i][k], O[i][m], fl); if (su > 1) this.tri(O[i][m], IN[i][k], O[i][k], fl); } }
      if (!cl) for (let i = 0; i < nv; i += sv) { const k = i + sv, m = i + 1; for (const [j, fl] of [[0, f], [nu, !f]]) { this.tri(O[i][j], IN[i][j], IN[k][j], fl); this.tri(O[i][j], IN[k][j], O[m][j], fl); if (sv > 1) this.tri(O[m][j], IN[k][j], O[k][j], fl); } } }
    this.finish(v0, i0, o); return this;
  }
  // a flat patch given as rows of points, normals pointing toward dir; used for eyes, mouths and paint on the face
  patch(rows, o = {}) {
    const v0 = this.nv, w = o.w || this.w, fin = o.fin || this.fin, d = o.dir || [0, 0, 1]; const id = rows.map((r, i) => r.map((p, j) => { const wt = o.wt ? o.wt(i, j) : null; const q = this.vert(p, o.col ? o.col(i, j) : o.c, 1, wt ? () => wt : w, fin); const n = o.nor ? o.nor(i, j) : d; this.N[q * 3] = n[0]; this.N[q * 3 + 1] = n[1]; this.N[q * 3 + 2] = n[2]; return q; }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) { this.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1], o.flip); this.tri(id[i][j], id[i + 1][j + 1], id[i][j + 1], o.flip); }
    return v0;
  }
  // move everything added since v0 (a mask pushed up on the forehead, a tilted hat); m is meant in the space things are being built in
  xform(v0, m) {
    if (this.sp && this.sp.mat) m = this.sp.mat.clone().multiply(m).multiply(this.sp.mat.clone().invert());
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = v0; i < this.nv; i++) { v.set(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]).applyMatrix4(m); this.P[i * 3] = v.x; this.P[i * 3 + 1] = v.y; this.P[i * 3 + 2] = v.z; v.set(this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]).applyMatrix3(nm).normalize(); this.N[i * 3] = v.x; this.N[i * 3 + 1] = v.y; this.N[i * 3 + 2] = v.z; }
  }
  about(p, rx, ry, rz, k = 1) { return new THREE.Matrix4().makeTranslation(p[0], p[1], p[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); }
  geometry() {
    const n = this.nv, g = new THREE.BufferGeometry(), P = this.P.slice(0, n * 3), N = new Int16Array(n * 4), C = new Uint16Array(n * 4), F = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(clamp(this.N[i * 3 + k], -1, 1) * 32767); C[i * 4 + k] = Math.round(clamp(this.C[i * 3 + k], 0, 1) * 65535); } C[i * 4 + 3] = 65535;
      for (let k = 0; k < 4; k++) F[i * 4 + k] = Math.round(clamp(this.F[i * 4 + k], 0, 1) * 255);
      const s = i * 6; let a = Math.round(this.S[s + 1] * 255), b = Math.round(this.S[s + 3] * 255), c = Math.round(this.S[s + 5] * 255); a += 255 - a - b - c;
      si[i * 4] = this.S[s]; si[i * 4 + 1] = this.S[s + 2]; si[i * 4 + 2] = this.S[s + 4]; sw[i * 4] = a; sw[i * 4 + 1] = b; sw[i * 4 + 2] = c;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
    g.setAttribute('fin', new THREE.BufferAttribute(F, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); this.free(); return g;
  }
}

// smooth curve through control rows [[t, a, b, ...], ...]
export function curve(rows) {
  return t => {
    let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++; const p1 = rows[i], p2 = rows[i + 1], p0 = rows[Math.max(0, i - 1)], p3 = rows[Math.min(rows.length - 1, i + 2)];
    const h = p2[0] - p1[0] || 1, s = clamp((t - p1[0]) / h, 0, 1), s2 = s * s, s3 = s2 * s, out = [];
    for (let k = 1; k < p1.length; k++) { const m1 = i ? (p2[k] - p0[k]) / (p2[0] - p0[0]) * h : p2[k] - p1[k], m2 = i < rows.length - 2 ? (p3[k] - p1[k]) / (p3[0] - p1[0]) * h : p2[k] - p1[k]; out.push((2 * s3 - 3 * s2 + 1) * p1[k] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2[k] + (s3 - s2) * m2); }
    return out;
  };
}

// ---------- pattern -> body ----------
const lut = (rows, max) => { const c = curve(rows), N = 1000, T = new Float32Array(N + 2); for (let i = 0; i <= N + 1; i++) T[i] = c(i / N * max)[0]; return v => { const x = clamp(v / max, 0, 1) * N, i = Math.floor(x); return T[i] + (T[i + 1] - T[i]) * (x - i) + Math.max(0, v - max) + Math.min(0, v); }; };
export const Y = lut([[0, 0], [.10, .066], [.181, .112], [.26, .27], [.365, .492], [.46, .65], [.56, .802], [.649, .90], [.72, .966], [.80, 1.036], [.88, 1.115], [.977, 1.24], [1.045, 1.336], [1.088, 1.384], [1.125, 1.436], [1.16, 1.468], [1.206, 1.505], [1.25, 1.545], [1.9, 2.2]], 1.9);
export const X = lut([[0, 0], [.10, .098], [.165, .158], [.27, .295], [.373, .436], [.48, .556], [.597, .688], [.661, .732], [.75, .82]], .75);
export const mapBody = p => [p[0], Y(p[1]), p[2]];
export const mapArm = p => [Math.sign(p[0]) * X(Math.abs(p[0])), J.arm[1] + p[1] - 1.088, p[2] + J.arm[2]];
export const mapFoot = p => { const e = p[0] < 0 ? -1 : 1; return [e * J.leg[0] + (p[0] - e * .1) * .76, Y(p[1]), p[2] * .88 + .026]; };
export const real = p => p; // already in body space
// the head: center and half sizes of a skull, for everything that is worn on it. Below the chin things hang down long and stand off the neck
export function mapHead(h) {
  const kx = h.rx / .222, ky = h.ry / .262, kz = h.rz / .228, M = p => { const d = 1.206 - p[1]; if (d <= 0) return [p[0] * kx, h.y + (p[1] - 1.468) * ky, h.z + (p[2] - .012) * kz]; const w = 1 + .95 * smooth(0, .2, d); return [p[0] * kx * w, h.y - h.ry - d * 1.05, h.z - .004 * w + (p[2] - .012) * kz * w]; };
  M.mat = new THREE.Matrix4().makeTranslation(0, h.y, h.z).multiply(new THREE.Matrix4().makeScale(kx, ky, kz)).multiply(new THREE.Matrix4().makeTranslation(0, -1.468, -.012));
  M.inv = p => [p[0] / kx, 1.468 + (p[1] - h.y) / ky, .012 + (p[2] - h.z) / kz]; M.k = [kx, ky, kz]; return M;
}
W.torso.map = mapBody; W.arm.map = mapArm; W.foot.map = mapFoot;
