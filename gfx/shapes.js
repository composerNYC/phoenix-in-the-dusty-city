// gfx/shapes.js — a small workshop for shapes made in code: beams, ropes, bevelled boxes, turned and bent things, cloth.
// Everything that has the same material ends up in one geometry (corners are shared, so it stays light), and build() hands back a
// Group with one mesh per material that the city's baking, the batches and the Giant City's kits take like any other mesh.
//   const s = new Shape();  s.at(x, y, z, turn)  moves the bench; then e.g.  s.box(mat, w, h, d, x, y, z, bevel)
//   s.build()   -> Group           s.one() -> { m, g }[]
// A frame F = frame(x, y, z, turn) is a flat drawing board standing in the world: u to its right, v up, n toward the viewer.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

export const TAU = Math.PI * 2;
export function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// a number that belongs to these sizes or this place, for variety without touching the city's own dice
export function hash(...v) { let h = 2166136261; for (const x of v) { h ^= Math.round(x * 1000) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; }
export const frame = (x, y, z, ry = 0) => { const c = Math.cos(ry), s = Math.sin(ry); return { o: [x, y, z], u: [c, 0, -s], v: [0, 1, 0], n: [s, 0, c] }; };
export const on = (F, u, v, d = 0) => [F.o[0] + F.u[0] * u + F.v[0] * v + F.n[0] * d, F.o[1] + F.u[1] * u + F.v[1] * v + F.n[1] * d, F.o[2] + F.u[2] * u + F.v[2] * v + F.n[2] * d];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

// little balls, by how round they are: 8, 32, 128 triangles
const BALLS = [0, 1, 2].map(d => { const g = new THREE.OctahedronGeometry(1, d), P = g.attributes.position, key = new Map(), v = [], idx = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x * 1e4)).join(); if (!key.has(k)) { key.set(k, v.length); v.push([P.getX(i), P.getY(i), P.getZ(i)]); } idx.push(key.get(k)); } return { v, idx }; });

export class Shape {
  constructor() { this.B = new Map(); this.T = null; }
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { if (!x && !y && !z && !ry && !rx && !rz && s === 1) { this.T = null; return this; } this.T = new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s)); _s.set(1, 1, 1); return this; }
  // corner i of material m: place and direction. c: an extra colour or weight per corner (only landmarks and flags use it)
  vert(m, p, n, c) {
    let b = this.B.get(m); if (!b) this.B.set(m, b = { pos: [], nor: [], idx: [], col: null, n: 0 }); if (c && !b.col) b.col = new Array(b.n * 3).fill(1);
    const T = this.T; if (T) { const e = T.elements; b.pos.push(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]); const l = unit([e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]]); b.nor.push(l[0], l[1], l[2]); }
    else { b.pos.push(p[0], p[1], p[2]); b.nor.push(n[0], n[1], n[2]); }
    const t = c || this.tint; if (t && !b.col) b.col = new Array(b.n * 3).fill(1); if (b.col) { const k = t || WHITE; b.col.push(k[0], k[1], k[2]); } return b.n++;
  }
  face(m, a, b, c) { this.B.get(m).idx.push(a, b, c); }
  tri(m, a, b, c) { const n = unit(cross(sub(b, a), sub(c, a))); this.face(m, this.vert(m, a, n), this.vert(m, b, n), this.vert(m, c, n)); }
  quad(m, a, b, c, d) { const n = unit(cross(sub(c, a), sub(d, b))), i = this.vert(m, a, n), j = this.vert(m, b, n), k = this.vert(m, c, n), l = this.vert(m, d, n); this.face(m, i, j, k); this.face(m, i, k, l); }
  // drawn on a board F, d in front of it
  rect(m, F, u0, v0, u1, v1, d = 0) { this.quad(m, on(F, u0, v0, d), on(F, u1, v0, d), on(F, u1, v1, d), on(F, u0, v1, d)); }
  poly(m, F, pts, d = 0) { const i = pts.map(p => this.vert(m, on(F, p[0], p[1], d), F.n)); for (let k = 1; k + 1 < i.length; k++) this.face(m, i[0], i[k], i[k + 1]); }
  disc(m, F, u, v, r, d = 0, n = 10, r2 = r) { this.poly(m, F, Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * TAU) * r, v + Math.sin(i / n * TAU) * r2]), d); }
  arch(m, F, u, v, w, h, d = 0, n = 6) { this.poly(m, F, archPts(u, v, w, h, n), d); }
  // a round or square bar from a to b. n sides (4 = square timber, flat faces), caps: 1 at b, 2 both
  bar(m, a, b, r0, r1 = r0, n = 4, caps = 0) {
    const d = unit(sub(b, a)), ref = Math.abs(d[1]) > .95 ? [0, 0, 1] : [0, 1, 0], x = unit(cross(ref, d)), y = cross(d, x), o = n === 4 ? TAU / 8 : 0, k = n === 4 ? 1.4142 : 1, at = (i, c, r) => { const t = i / n * TAU + o, s = Math.cos(t) * r * k, q = Math.sin(t) * r * k; return [c[0] + x[0] * s + y[0] * q, c[1] + x[1] * s + y[1] * q, c[2] + x[2] * s + y[2] * q]; };
    if (n === 4) for (let i = 0; i < 4; i++) this.quad(m, at(i, a, r0), at(i + 1, a, r0), at(i + 1, b, r1), at(i, b, r1));
    else { const A = [], B = []; for (let i = 0; i < n; i++) { const t = i / n * TAU, N = [x[0] * Math.cos(t) + y[0] * Math.sin(t), x[1] * Math.cos(t) + y[1] * Math.sin(t), x[2] * Math.cos(t) + y[2] * Math.sin(t)]; A.push(this.vert(m, at(i, a, r0), N)); B.push(this.vert(m, at(i, b, r1), N)); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face(m, A[i], A[j], B[j]); this.face(m, A[i], B[j], B[i]); } }
    for (const [c, r, N, s] of [[b, r1, d, 1], [a, r0, d.map(v => -v), -1]]) { if (s > 0 ? caps < 1 : caps < 2) continue; const I = []; for (let i = 0; i < n; i++) I.push(this.vert(m, at(i, c, r), N)); for (let i = 1; i + 1 < n; i++) s > 0 ? this.face(m, I[0], I[i], I[i + 1]) : this.face(m, I[0], I[i + 1], I[i]); }
  }
  // a bent bar through points; closed: the last joins the first
  bend(m, pts, r, n = 5, closed = false) {
    const L = pts.length, R = []; let x = null;
    for (let i = 0; i < L; i++) {
      const a = pts[closed ? (i + L - 1) % L : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % L : Math.min(L - 1, i + 1)], d = unit(sub(b, a)); if (!x) x = unit(cross(Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0], d)); const k = dot(x, d); x = unit([x[0] - d[0] * k, x[1] - d[1] * k, x[2] - d[2] * k]); const y = cross(d, x), rr = Array.isArray(r) ? r[i] : r, ring = [];
      for (let j = 0; j < n; j++) { const t = j / n * TAU, c = Math.cos(t), s = Math.sin(t), N = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; ring.push(this.vert(m, [pts[i][0] + N[0] * rr, pts[i][1] + N[1] * rr, pts[i][2] + N[2] * rr], N)); } R.push(ring);
    }
    for (let i = 0; i < (closed ? L : L - 1); i++) { const A = R[i], B = R[(i + 1) % L]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.face(m, A[j], A[k], B[k]); this.face(m, A[j], B[k], B[j]); } }
  }
  // a box standing on (x, y, z) = its middle. bevel: how much of each edge is cut (0 = a plain box, for small things)
  box(m, w, h, d, x = 0, y = 0, z = 0, bevel = 0, ry = 0, rx = 0, rz = 0) {
    const H = [w / 2, h / 2, d / 2], b = Math.min(bevel, H[0] * .5, H[1] * .5, H[2] * .5), I = []; let T = null; if (ry || rx || rz) T = _m.makeRotationFromEuler(_e.set(rx, ry, rz, 'YXZ')).elements.slice();
    const put = (p, n) => { if (T) { p = [T[0] * p[0] + T[4] * p[1] + T[8] * p[2], T[1] * p[0] + T[5] * p[1] + T[9] * p[2], T[2] * p[0] + T[6] * p[1] + T[10] * p[2]]; n = [T[0] * n[0] + T[4] * n[1] + T[8] * n[2], T[1] * n[0] + T[5] * n[1] + T[9] * n[2], T[2] * n[0] + T[6] * n[1] + T[10] * n[2]]; } return this.vert(m, [p[0] + x, p[1] + y, p[2] + z], n); };
    for (let a = 0; a < 3; a++) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const s = [sx, sy, sz], n = [0, 0, 0]; n[a] = s[a]; I.push(put(s.map((k, i) => k * (i === a ? H[i] : H[i] - b)), n)); }
    const at = (a, x, y, z) => I[a * 8 + (x > 0 ? 4 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 1 : 0)], q4 = (a, b, c, d, f) => { if (f) { this.face(m, a, c, b); this.face(m, a, d, c); } else { this.face(m, a, b, c); this.face(m, a, c, d); } }, S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) q4(...S.map(([u, v]) => a === 0 ? at(0, s, u, v) : a === 1 ? at(1, u, s, v) : at(2, u, v, s)), a === 1 ? s > 0 : s < 0);
    if (!b) return;
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const f = u * v > 0; q4(at(1, -1, u, v), at(1, 1, u, v), at(2, 1, u, v), at(2, -1, u, v), f); q4(at(0, u, -1, v), at(0, u, 1, v), at(2, u, 1, v), at(2, u, -1, v), !f); q4(at(0, u, v, -1), at(0, u, v, 1), at(1, u, v, 1), at(1, u, v, -1), f); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const f = x * y * z > 0, i = at(0, x, y, z), j = at(1, x, y, z), k = at(2, x, y, z); f ? this.face(m, i, j, k) : this.face(m, i, k, j); }
  }
  // turned on a lathe: [[radius, height], ...] from the bottom up (outside), n sides. sharp: every step of the outline keeps its edge
  lathe(m, P, n = 12, x = 0, y = 0, z = 0, sharp = true, a0 = 0, a1 = TAU, sx = 1, sz = 1) {
    const full = Math.abs(a1 - a0 - TAU) < 1e-6, N = full ? n : n + 1, ring = (r, h, nr, nh) => { const o = []; for (let i = 0; i < N; i++) { const t = a0 + (a1 - a0) * i / n, s = Math.sin(t), c = Math.cos(t); o.push(this.vert(m, [x + s * r * sx, y + h, z + c * r * sz], unit([s * nr / sx, nh, c * nr / sz]))); } return o; };
    const dir = i => { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }; let last = null;
    for (let i = 0; i + 1 < P.length; i++) {
      const d = dir(i), p = i ? dir(i - 1) : d, q = i + 2 < P.length ? dir(i + 1) : d, A = !sharp && last ? last : ring(P[i][0], P[i][1], sharp ? d[0] : d[0] + p[0], sharp ? d[1] : d[1] + p[1]), B = ring(P[i + 1][0], P[i + 1][1], sharp ? d[0] : d[0] + q[0], sharp ? d[1] : d[1] + q[1]); last = B;
      for (let j = 0; j < n; j++) { const k = (j + 1) % N; if (P[i][0] > 1e-5) this.face(m, A[j], A[k], B[k]); if (P[i + 1][0] > 1e-5) this.face(m, A[j], B[k], B[j]); }
    }
  }
  ball(m, rx, ry, rz, x = 0, y = 0, z = 0, fine = 1) { const g = BALLS[fine], I = g.v.map(v => this.vert(m, [x + v[0] * rx, y + v[1] * ry, z + v[2] * rz], unit([v[0] / rx, v[1] / ry, v[2] / rz]))); for (let i = 0; i < g.idx.length; i += 3) this.face(m, I[g.idx[i]], I[g.idx[i + 1]], I[g.idx[i + 2]]); }
  // cloth and other bent sheets: f(u, v) -> [x, y, z], u and v 0..1. pick(i, j): the material of one field (false: a hole)
  sheet(m, nu, nv, f, pick) {
    const P = [], N = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(f(i / nu, j / nv)); N.push([0, 0, 0]); } const id = (i, j) => j * (nu + 1) + i;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1), n = cross(sub(P[c], P[a]), sub(P[d], P[b])); for (const k of [a, b, c, d]) for (let q = 0; q < 3; q++) N[k][q] += n[q]; }
    const made = new Map(), V = (M, k) => { let o = made.get(M); if (!o) made.set(M, o = new Map()); let i = o.get(k); if (i === undefined) o.set(k, i = this.vert(M, P[k], unit(N[k]))); return i; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const M = pick ? pick(i, j) : m; if (!M) continue; const a = V(M, id(i, j)), b = V(M, id(i + 1, j)), c = V(M, id(i + 1, j + 1)), d = V(M, id(i, j + 1)); this.face(M, a, b, c); this.face(M, a, c, d); }
  }
  one() {
    const out = []; for (const [m, b] of this.B) { if (!b.idx.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); if (b.col) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); g.setIndex(b.idx); out.push({ m, g }); } return out;
  }
  build(into = new THREE.Group(), shadow = true) { for (const { m, g } of this.one()) { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; into.add(o); } return into; }
  get tris() { let n = 0; for (const b of this.B.values()) n += b.idx.length / 3; return n; }
}
const WHITE = [1, 1, 1];
export const archPts = (u, v, w, h, n = 6) => { const r = w / 2, o = [[u - r, v], [u + r, v]]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; o.push([u + Math.cos(a) * r, v + h - r + Math.sin(a) * r]); } return o; };

