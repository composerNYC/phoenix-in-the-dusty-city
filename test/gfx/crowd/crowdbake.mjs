// test/gfx/crowd/crowdbake.mjs — makes assets/crowd.json, the crowd's figures and moves, from the game's own KayKit characters (CC0).
// Run it only when the figures, the levels or the dances change:
//   npm i meshoptimizer        (anywhere; the game itself does not need it)
//   MESHOPT=/that/folder/node_modules/meshoptimizer node test/gfx/crowd/crowdbake.mjs
// What comes out (gfx/crowd.js reads it):
//   figures  the five kinds at three levels. The painted texture is read once per corner: these figures are painted in flat colours
//            and soft ramps, so colour per corner is the same picture (mean difference 0.4 of 255) and the crowd needs no texture.
//            Triangles nobody can ever see (inside a helmet, under a coat) are left out first. Each corner of a level also knows its place on the next
//            simpler level, so a figure can melt into it before the switch.
//   poses    every move as rows of bone matrices (3 texels a bone, half floats): KayKit's clips, and three dances made here on
//            the same skeleton, feet on the ground.
//   extras   the odd heads (lantern, sundial, fish, teapot) and hats (cowboy, top hat, horns, flower crown) of the old crowd, in this style.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import * as K from './kaykit.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { MeshoptSimplifier: MS } = await import(process.env.MESHOPT ? pathToFileURL(path.resolve(process.env.MESHOPT, 'index.js')).href : 'meshoptimizer'); await MS.ready;

const KINDS = [['rogue', 'anims_full'], ['barbarian', 'barbarian'], ['knight', 'knight'], ['mage', 'mage'], ['hooded', 'rogue_hooded']];
const LEVELS = [{ tris: 2300, belt: [18, 5], eye: 10 }, { tris: 860, belt: [14, 4], eye: 7, brow: 6 }, { tris: 340, belt: [9, 3], eye: 4, brow: 4, out: .035 }];
export const SLOT = n => /Cape/.test(n) ? 2 : /Hat|Helmet/.test(n) ? 3 : /Head/.test(n) ? 5 : /Arm/.test(n) ? 4 : /Body|Leg/.test(n) ? 1 : 0; // 0 as painted, 6 belt
const R = K.rig(K.load(ROOT, 'anims_full')), FIG = KINDS.map(([k, f]) => K.figure(ROOT, f)), BIND = FIG[0].bind;

// ================================================================ moves
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), S = Math.sin, C = Math.cos, TAU = Math.PI * 2;
const quatOf = m => { // rotation of a matrix with even scale
  const s = Math.hypot(m[0], m[1], m[2]), a = m[0] / s, b = m[1] / s, c = m[2] / s, d = m[4] / s, e = m[5] / s, f = m[6] / s, g = m[8] / s, h = m[9] / s, i = m[10] / s, t = a + e + i;
  return K.qnorm(t > 0 ? [f - h, g - c, b - d, 1 + t] : a > e && a > i ? [1 + a - e - i, d + b, g + c, f - h] : e > i ? [d + b, 1 + e - a - i, h + f, g - c] : [g + c, h + f, 1 + i - a - e, b - d]);
};
// turn a bone by a rotation given in the figure's own space
const turn = (P, bone, q) => { const W = R.world(P), p = quatOf(W[R.parentOf(bone)]); P[bone].q = K.qnorm(K.qmul(K.qmul(K.qmul(K.qconj(p), q), p), P[bone].q)); };
const at = (P, b) => { const m = R.world(P)[b]; return [m[12], m[13], m[14]]; };
const aim = (P, bone, child, d) => turn(P, bone, K.qbetween(K.norm(K.sub(at(P, child), at(P, bone))), K.norm(d)));
// thigh and shin so that the ankle comes to `to`, knee forward
function leg(P, s, to) {
  const a = at(P, 'upperleg.' + s), k = at(P, 'lowerleg.' + s), f = at(P, 'foot.' + s), l1 = Math.hypot(...K.sub(k, a)), l2 = Math.hypot(...K.sub(f, k)), v = K.sub(to, a), D = Math.min(Math.hypot(...v), (l1 + l2) * .999), u = K.norm(v), c = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D);
  const fw = K.norm(K.sub([s === 'l' ? .25 : -.25, 0, 1], K.scl(u, K.dot([s === 'l' ? .25 : -.25, 0, 1], u)))), q0 = quatOf(R.world(P)['foot.' + s]);
  aim(P, 'upperleg.' + s, 'lowerleg.' + s, K.add(K.scl(u, c), K.scl(fw, Math.sqrt(Math.max(0, 1 - c * c))))); aim(P, 'lowerleg.' + s, 'foot.' + s, K.sub(to, at(P, 'lowerleg.' + s)));
  const p = quatOf(R.world(P)['lowerleg.' + s]); P['foot.' + s].q = K.qnorm(K.qmul(K.qconj(p), q0));   // the sole stays flat
}
const arms = (P, l, r) => { for (const [s, v] of [['l', l], ['r', r]]) { const m = s === 'l' ? 1 : -1, f = d => [d[0] * m, d[1], d[2]]; aim(P, 'upperarm.' + s, 'lowerarm.' + s, f(v[0])); aim(P, 'lowerarm.' + s, 'wrist.' + s, f(v[1])); } };
const shift = (P, bone, d) => { const W = R.world(P)[R.parentOf(bone)], q = K.qconj(quatOf(W)), s = Math.hypot(W[0], W[1], W[2]), m = K.trs([0, 0, 0], q, [1 / s, 1 / s, 1 / s]); P[bone].t = K.add(P[bone].t, K.pt(m, d)); };
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
// a dance: f(u, P) gets the time 0..1 in the loop and a standing figure
const DANCE = {
  // knees going, fists pumping in turn low in front
  bounce: { dur: 1, f(u, P, F) { const b = u * TAU, dip = .5 - .5 * C(b * 2), sw = S(b); shift(P, 'hips', [sw * .07, -.02 - dip * .1, 0]); turn(P, 'hips', K.qaxis(Z, -sw * .06)); turn(P, 'spine', K.qaxis(Y, sw * .22)); turn(P, 'chest', K.qaxis(X, .06 + dip * .1)); turn(P, 'head', K.qaxis(X, dip * .16 - .06)); turn(P, 'head', K.qaxis(Z, sw * .08));
    const h = k => [[.62, -.72 + k * .25, .28 + k * .25], [-.05, .5 + k * .55, .8 - k * .1]]; arms(P, h(.5 + .5 * S(b * 2 + .4)), h(.5 - .5 * S(b * 2 + .4))); for (const s of 'lr') leg(P, s, F[s]); } },
  // both hands high, swaying like a field of grass
  wave: { dur: 2, f(u, P, F) { const b = u * TAU, sw = S(b), dip = .5 - .5 * C(b * 4); shift(P, 'hips', [sw * .1, -.02 - dip * .05, 0]); turn(P, 'hips', K.qaxis(Z, -sw * .07)); turn(P, 'spine', K.qaxis(Z, -sw * .1)); turn(P, 'head', K.qaxis(Z, -sw * .12)); turn(P, 'head', K.qaxis(X, -.1 + dip * .08));
    const w = S(b - .5) * .42; arms(P, [[1 + w * .3, .62, .12], [.42 + w, 1, .14]], [[1 - w * .3, .62, .12], [.42 - w, 1, .14]]); for (const s of 'lr') leg(P, s, F[s]); } },
  // two steps to one side, two back, arms swinging across
  step: { dur: 2, f(u, P, F) { const b = u * TAU, x = S(b) * .16, dip = .5 - .5 * C(b * 4), tw = C(b); shift(P, 'hips', [x, -.03 - dip * .06, 0]); turn(P, 'hips', K.qaxis(Y, tw * .18)); turn(P, 'spine', K.qaxis(Y, tw * .2)); turn(P, 'spine', K.qaxis(Z, -S(b) * .08)); turn(P, 'head', K.qaxis(Y, -tw * .22)); turn(P, 'head', K.qaxis(X, dip * .1));
    const a = S(b * 2) * .5; arms(P, [[.7, -.55 + a * .5, .25 + a * .5], [.1 - a * .3, .35 + a * .5, .9]], [[.7, -.55 - a * .5, .25 - a * .5], [.1 + a * .3, .35 - a * .5, .9]]);
    leg(P, 'l', K.add(F.l, [Math.max(-.02, x), Math.max(0, S(b * 2)) * .09 * (C(b) > 0 ? 1 : 0), 0])); leg(P, 'r', K.add(F.r, [Math.min(.02, x), Math.max(0, -S(b * 2)) * .09 * (C(b) < 0 ? 1 : 0), 0])); } },
};
const CLIPS = [['idle', 'Idle', 15], ['stand', 'Unarmed_Idle', 15], ['walk', 'Walking_A', 30], ['run', 'Running_A', 30], ['sit', 'Sit_Floor_Idle', 8], ['cheer', 'Cheer', 24], ['bounce', DANCE.bounce, 24], ['wave', DANCE.wave, 16], ['step', DANCE.step, 20]];
const used = new Set(['hips']); for (const f of FIG) for (const p of f.parts) for (const v of p.V) for (const b in v.w) used.add(b);
const BONES = FIG[0].bones.filter(b => used.has(b)), rows = [], moves = {};
for (const [name, src, fps] of CLIPS) {
  const dur = src.f ? src.dur : R.clip(src).dur, n = Math.round(dur * fps), foot = [];
  const base = () => { const P = R.pose('Unarmed_Idle', 0); aim(P, 'spine', 'chest', Y); return P; }, F = src.f && (() => { const P = base(); return { l: at(P, 'foot.l'), r: at(P, 'foot.r') }; })();
  moves[name] = { row: rows.length, n, dur: +dur.toFixed(4) };
  for (let i = 0; i < n; i++) { const t = i / n; let P; if (src.f) { P = base(); src.f(t, P, F); } else P = R.pose(src, t * dur); const W = R.world(P); rows.push(BONES.map(b => K.mul(W[b], BIND[b]))); foot.push(['l', 'r'].map(s => [W['toes.' + s][13], W['toes.' + s][14]])); }
  if (name === 'walk' || name === 'run') { // ground covered in one round: how fast the foot that carries the weight goes back under the body
    let v = 0, c = 0; for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = foot[i][s], b = foot[(i + 1) % n][s], low = Math.min(...foot.map(q => q[s][0])), up = name === 'run' ? .05 : .025; if (a[0] < low + up && b[0] < low + up && b[1] < a[1]) { v += a[1] - b[1]; c++; } } moves[name].stride = +(v / c * n).toFixed(3); }
}
export const POSE = rows, MOVES = moves, BONELIST = BONES;
const skinned = (v, M) => { let p = [0, 0, 0], n = [0, 0, 0]; for (const [b, w] of [[v.b[0], v.w], [v.b[1], 1 - v.w]]) if (w > 0) { p = K.add(p, K.scl(K.pt(M[b], v.p), w)); n = K.add(n, K.scl(K.dir(M[b], v.n), w)); } return { p, n: K.norm(n) }; };

// ================================================================ figures
function box(f) { // the height game.js measures (loadAssets): skin in the rest pose, and for a rigid part the box around its box
  const W = R.world(R.rest()); let lo = 1e9, hi = -1e9; for (const p of f.parts) { const rigid = p.V.every(v => Object.keys(v.w).length === 1) && /Cape|Hat|Helmet|Shield/.test(p.name); if (rigid) continue; for (const v of p.V) { let y = 0; for (const b in v.w) y += v.w[b] * K.pt(K.mul(W[b], BIND[b]), v.p)[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } }
  const g = f.F.g; g.nodes.forEach((q, i) => { if (q.mesh === undefined || q.skin !== undefined) return; const a = g.accessors[g.meshes[q.mesh].primitives[0].attributes.POSITION], bn = g.nodes[f.F.parent[i]].name, m = K.mul(W[bn], K.trs(q.translation || [0, 0, 0], q.rotation || [0, 0, 0, 1], q.scale || [1, 1, 1])); for (let c = 0; c < 8; c++) { const y = K.pt(m, [0, 1, 2].map(k => (c >> k & 1 ? a.max : a.min)[k] / 32767))[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } }); return hi - lo;
}
function corners(f, skip) { // one list of welded corners { p, n, c, b, w, s } and triangles
  const V = [], I = [], key = new Map();
  for (const p of f.parts) { const s = SLOT(p.name), ix = p.V.map(v => {
    const w = Object.entries(v.w).sort((a, b) => b[1] - a[1]).slice(0, 2), t = w.reduce((a, b) => a + b[1], 0), c = K.sample(f.img, ...v.uv), b = [BONES.indexOf(w[0][0]), w[1] ? BONES.indexOf(w[1][0]) : 0], q = { p: v.p, n: v.n, c, b, w: w[1] ? w[0][1] / t : 1, s };
    const k = [s, ...v.p.map(x => Math.round(x * 2000)), ...v.n.map(x => Math.round(x * 12)), ...c.map(x => Math.round(K.srgb(x) / 6))].join(); let i = key.get(k); if (i === undefined) { i = V.push(q) - 1; key.set(k, i); } return i; });
    for (let i = 0; i < p.I.length; i += 3) { if (skip(p, i)) continue; const t = [ix[p.I[i]], ix[p.I[i + 1]], ix[p.I[i + 2]]]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) I.push(t); } }
  return { V, I };
}
// The face is what people look at and what a simplifier spoils first, so eyes and brows are taken out of its hands: each is a piece of its
// own in these models, and every level gets it again as a small dome with the outline of the painted one.
function features(f) {
  const out = []; for (const p of f.parts) { if (SLOT(p.name) !== 5 && SLOT(p.name) !== 3) continue; const id = new Map(), par = [], find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, vi = p.V.map(v => { const k = v.p.map(x => Math.round(x * 2000)).join(); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); });
    for (let i = 0; i < p.I.length; i += 3) for (const j of [1, 2]) par[find(vi[p.I[i + j]])] = find(vi[p.I[i]]);
    const G = new Map(); for (let i = 0; i < p.I.length; i += 3) { const r = find(vi[p.I[i]]); if (!G.has(r)) G.set(r, []); G.get(r).push(i); }
    for (const L of G.values()) { const v = [...new Set(L.flatMap(i => [p.I[i], p.I[i + 1], p.I[i + 2]]))].map(i => p.V[i]), ax = k => { const q = v.map(x => x.p[k]); return [Math.min(...q), Math.max(...q)]; }, x = ax(0), y = ax(1), z = ax(2), w = x[1] - x[0], h = y[1] - y[0], side = Math.min(Math.abs(x[0]), Math.abs(x[1])); if (z[0] < .24 || w > .32 || h > .24) continue;
      const lum = v.reduce((a, q) => a + K.sample(f.img, ...q.uv).reduce((m, c) => m + K.srgb(c), 0) / 3, 0) / v.length, hat = SLOT(p.name) === 3; const kind = lum < 60 && h > w * .6 ? 'eye' : !hat && side > .05 && w > h * 1.4 ? 'brow' : !hat && side < .2 && z[1] > .5 ? 'nose' : null; if (!kind) continue;
      const n = K.norm(v.reduce((a, q) => K.add(a, q.n), [0, 0, 0])), c = [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], b = Object.keys(v[0].w)[0], col = v.reduce((a, q) => K.add(a, K.scl(K.sample(f.img, ...q.uv), 1 / v.length)), [0, 0, 0]);
      out.push({ kind, p, tris: new Set(L), v, n, c, col, b: BONES.indexOf(b), s: SLOT(p.name) }); } }
  return out;
}
function dome(q, seg, out) { // the outline of a feature as a fan that bulges a little
  const x = K.norm(K.cross([0, 1, 0], q.n)), y = K.cross(q.n, x), V = [], I = [], back = Math.min(...q.v.map(v => K.dot(v.p, q.n))), front = Math.max(...q.v.map(v => K.dot(v.p, q.n))), mk = (p, n) => V.push({ p: K.add(p, K.scl(q.n, out)), n: K.norm(n), c: q.col, b: [q.b, 0], w: 1, s: q.s });
  mk(K.add(q.c, K.scl(q.n, front - K.dot(q.c, q.n))), q.n); for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * TAU, d = K.add(K.scl(x, C(a)), K.scl(y, S(a))); let best = q.v[0], m = -1e9; for (const v of q.v) { const k = K.dot(v.p, d); if (k > m) { m = k; best = v; } } const p = K.add(best.p, K.scl(q.n, back + (front - back) * .55 - K.dot(best.p, q.n))); mk(p, K.add(q.n, K.scl(d, .8))); I.push([0, 1 + i, 1 + (i + 1) % seg]); }
  return { V, I };
}
function visible(M) { // triangles that show from somewhere, in some pose, with or without the hat
  const seen = new Uint8Array(M.I.length), W = 300, H = 300, poses = Object.values(moves).flatMap(m => [0, .33, .66].map(k => m.row + Math.floor(m.n * k)));
  for (const r of poses) { const X = M.V.map(v => skinned(v, rows[r]).p); for (const hat of [1, 0]) { const T = []; M.I.forEach((t, id) => { if (hat || M.V[t[0]].s !== 3) T.push({ v: t.map(i => X[i]), id }); }); if (!hat && T.length === M.I.length) continue;
    for (const pitch of [-.25, .15, .6, 1.2]) for (let y = 0; y < 8; y++) { const o = K.raster(T, W, H, { yaw: y / 8 * TAU + pitch, pitch, c: [0, 1.15, 0], span: 2.9 }); for (const i of o.id) if (i >= 0) seen[i] = 1; } } }
  return M.I.filter((_, i) => seen[i]);
}
// KEEP=folder: remember what visible() found (it takes 10 s a figure) while trying out levels
const seenBefore = (k, M) => { const f = process.env.KEEP && path.join(process.env.KEEP, k + '-seen.json'); if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f)); const r = visible(M); if (f) fs.writeFileSync(f, JSON.stringify(r)); return r; };
function simplify(M, tris, lvl) {
  const n = M.V.length, P = new Float32Array(n * 3), A = new Float32Array(n * 6), ix = new Uint32Array(M.I.flat()); M.V.forEach((v, i) => { P.set(v.p, i * 3); A.set([...v.n, ...v.c.map(c => K.srgb(c) / 255)], i * 6); });
  // corners may be given a better place, normal and colour than any the painter made: that is what keeps a hand a hand with few triangles
  const nw = [.25, .16, .1][lvl], cw = [.9, .7, .5][lvl], [cnt, err] = MS.simplifyWithUpdate(ix, P, 3, A, 6, [nw, nw, nw, cw, cw, cw], null, tris * 3, 1, lvl ? ['Permissive', 'Prune', 'RegularizeLight'] : ['Permissive', 'RegularizeLight']), out = ix.subarray(0, cnt), un = c => K.lin(Math.min(1, Math.max(0, c)) * 255);
  const map = new Map(), V = [], I = []; for (let i = 0; i < out.length; i += 3) I.push([0, 1, 2].map(k => { const o = out[i + k]; if (!map.has(o)) map.set(o, V.push({ ...M.V[o], p: [...P.subarray(o * 3, o * 3 + 3)], n: K.norm([...A.subarray(o * 6, o * 6 + 3)]), c: [...A.subarray(o * 6 + 3, o * 6 + 6)].map(un) }) - 1); return map.get(o); })); return { V, I, err: err * MS.getScale(P, 3) };
}
function belt(f, h, [seg, tube]) { // the glowing ring at the hips: same size as attached in makeCharacter
  const s = 1.8 / h, W = R.world(R.rest()).hips, m = K.inv(K.mul(W, BIND.hips)), y = W[13] + .02 / s, V = [], I = [], b = [BONES.indexOf('hips'), 0];
  for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) { const a = i / seg * TAU, q = j / tube * TAU, r = (.36 + .027 * C(q)) / s; V.push({ p: K.pt(m, [C(a) * r, y + .027 * S(q) / s, S(a) * r]), n: K.dir(m, [C(a) * C(q), S(q), S(a) * C(q)]), c: [1, 1, 1], b, w: 1, s: 6 }); const i2 = (i + 1) % seg, j2 = (j + 1) % tube, e = [i * tube + j, i * tube + j2, i2 * tube + j2, i2 * tube + j]; I.push([e[0], e[1], e[2]], [e[0], e[2], e[3]]); }
  return { V, I };
}
const join = (a, b) => ({ V: [...a.V, ...b.V], I: [...a.I, ...b.I.map(t => t.map(i => i + a.V.length))], err: a.err });
const near = (p, a, b, c) => { // closest point of a triangle, as weights (Ericson)
  const ab = K.sub(b, a), ac = K.sub(c, a), ap = K.sub(p, a), d1 = K.dot(ab, ap), d2 = K.dot(ac, ap); if (d1 <= 0 && d2 <= 0) return [1, 0, 0]; const bp = K.sub(p, b), d3 = K.dot(ab, bp), d4 = K.dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0]; const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = K.sub(p, c), d5 = K.dot(ab, cp), d6 = K.dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1]; const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; } const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return [0, 1 - w, w]; } const D = 1 / (va + vb + vc); return [1 - vb * D - vc * D, vb * D, vc * D]; };
function melt(A, B) { // where each corner of A lies on the simpler B
  const T = B.I.map(t => t.map(i => B.V[i])), mix = (t, w, k) => t[0][k].map((_, i) => t[0][k][i] * w[0] + t[1][k][i] * w[1] + t[2][k][i] * w[2]); let far = 0;
  for (const v of A.V) { let best = 1e9, bt = null, bw = null; for (const t of T) { if (t[0].s !== v.s) continue; const w = near(v.p, t[0].p, t[1].p, t[2].p), q = mix(t, w, 'p'), n = K.norm(mix(t, w, 'n')), d = Math.hypot(...K.sub(q, v.p)) + .06 * (1 - K.dot(n, v.n)); if (d < best) { best = d; bt = t; bw = w; } }
    if (bt) { v.mp = mix(bt, bw, 'p'); v.mn = K.norm(mix(bt, bw, 'n')); v.mc = mix(bt, bw, 'c'); far = Math.max(far, Math.hypot(...K.sub(v.mp, v.p))); } else { v.mp = v.p; v.mn = v.n; v.mc = v.c; } }   // a button that is gone on the next level lies flat on nothing: it stays
  return far;
}
const figures = KINDS.map(([kind], fi) => {
  const f = FIG[fi], h = box(f), ft = features(f), all = f.parts.reduce((a, p) => a + p.I.length / 3, 0), own = LEVELS.map((l, i) => corners(f, (p, k) => ft.some(q => q.p === p && q.tris.has(k) && (q.kind === 'eye' || i && q.kind === 'brow' || i === 2 && q.kind === 'nose')))), M = own[0]; own.forEach((m, i) => { m.I = seenBefore(kind + i, m); });
  const lv = LEVELS.map((l, i) => { const D = ft.filter(q => q.kind === 'eye' || i && q.kind === 'brow').map(q => dome(q, q.kind === 'eye' ? l.eye : l.brow, l.out || .004)), m = simplify(own[i], l.tris - l.belt[0] * l.belt[1] * 2 - D.reduce((a, d) => a + d.I.length, 0), i), e = m.err; for (const d of D) { const j = join(m, d); m.V = j.V; m.I = j.I; } const j = join({ V: m.V.map(v => ({ ...v })), I: m.I }, belt(f, h, l.belt)); j.err = e; return j; });
  const hd = f.parts.find(p => SLOT(p.name) === 5).V, ax = k => { const v = hd.map(q => q.p[k]); return [Math.min(...v), Math.max(...v)]; }, hx = ax(0), hy = ax(1), hz = ax(2);
  const m0 = melt(lv[0], lv[1]), m1 = melt(lv[1], lv[2]);
  console.log(kind.padEnd(10), 'face', ft.map(q => q.kind).join(' '), '|', 'height', h.toFixed(3), '| triangles', all, '->', M.I.length, 'visible ->', lv.map(l => l.I.length).join(' / '), '| corners', lv.map(l => l.V.length).join(' / '), '| error mm', lv.map(l => (l.err * 1000 * 1.8 / h).toFixed(0)).join(' / '), '| melts up to mm', (m0 * 1000).toFixed(0), (m1 * 1000).toFixed(0));
  return { kind, height: h, head: { w: hx[1] - hx[0], y: hy, z: hz }, lv };
});
export const FIGURES = figures;

// ================================================================ odd heads and hats: the head's middle is 0, half its width is 1
function maker() {
  const V = [], I = [];
  const o = { V, I, grid(nu, nv, f, col, { wrap = true, slot = 0, flat = false } = {}) { const b = V.length, w = wrap ? nu : nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const p = f(i / nu, j / nv); V.push({ p, n: [0, 0, 0], c: typeof col === 'function' ? col(i / nu, j / nv, p) : col, s: slot }); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const i2 = wrap ? (i + 1) % nu : i + 1, q = [b + j * w + i, b + (j + 1) * w + i, b + (j + 1) * w + i2, b + j * w + i2]; o.tri(q[0], q[1], q[2]); o.tri(q[0], q[2], q[3]); } void flat; return o; },
    tri(a, b, c) { const n = K.cross(K.sub(V[b].p, V[a].p), K.sub(V[c].p, V[a].p)); if (Math.hypot(...n) < 1e-7) return; I.push([a, b, c]); for (const i of [a, b, c]) V[i].n = K.add(V[i].n, n); },
    ball(c, r, nu, nv, col, opt = {}) { return o.grid(nu, nv, (u, v) => { const a = u * TAU, e = v * Math.PI; return [c[0] + S(a) * S(e) * r[0], c[1] + C(e) * r[1], c[2] + C(a) * S(e) * r[2]]; }, col, opt); },
    // a turned shape round an axis from a: profile [[radius, along]...]
    turned(a, ax, prof, nu, col, opt = {}) { const y = K.norm(ax), x = K.norm(K.cross(Math.abs(y[1]) > .9 ? [0, 0, 1] : [0, 1, 0], y)), z = K.cross(x, y), n = prof.length - 1; return o.grid(nu, n, (u, v) => { const [r, h] = prof[Math.round(v * n)], t = -u * TAU; return K.add(a, K.add(K.scl(y, h), K.add(K.scl(x, S(t) * r), K.scl(z, C(t) * r)))); }, col, opt); },
    done() { for (const v of V) v.n = K.norm(v.n); return o; } };
  return o;
}
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(K.lin), INK = hex(0x201c26), shade = (a, b) => (u, v) => lerp3(a, b, v);
const eyes = (o, y, z, dx = .34, r = .13) => { o.eyes = { from: o.I.length, y, z: z + r * .5, dx, r }; for (const s of [-1, 1]) o.ball([s * dx, y, z], [r, r * 1.45, r * .5], 6, 4, INK); o.eyes.to = o.I.length; };
const EXTRAS = { heads: [
  (o => { const a = hex(0xffe9b0), b = hex(0xf0b25a); o.ball([0, .05, 0], [1.12, 1.08, 1.12], 14, 8, (u, v, p) => lerp3(a, b, Math.min(1, Math.abs(p[1]) ** 2 * .9 + (Math.round(v * 8) % 2 ? .0 : .28))), { slot: 7 }); o.turned([0, 1.04, 0], Y, [[.46, 0], [.5, .1], [.3, .2], [0, .2]], 10, hex(0x8a4a2a)); o.turned([0, -.94, 0], [0, -1, 0], [[.42, 0], [.46, .1], [0, .12]], 10, hex(0x8a4a2a)); eyes(o, .1, 1.1); return o.done(); })(maker()),
  (o => { const g = hex(0xd9962e), l = hex(0xf3cf6a), st = hex(0xe6d6b0); o.turned([0, .1, -.16], Z, [[0, 0], [1.02, 0], [1.1, .1], [1.02, .26], [.86, .3], [.82, .24], [0, .24]], 16, (u, v) => v > .7 ? st : v > .5 ? l : g); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .39, d = [S(a), C(a), 0]; o.turned(K.add([0, .1, 0], K.scl(d, 1)), d, [[.24, 0], [.12, .28], [0, .5]], 4, shade(g, l)); }
    o.turned([0, .1, .08], [0, .35, 1], [[.13, 0], [.09, .3], [0, .62]], 5, g); eyes(o, .22, .1, .4, .12); o.grid(6, 1, (u, v) => { const a = (u - .5) * 1.5; return [S(a) * (.42 + v * .07), -.05 - C(a) * (.3 + v * .07), .1]; }, INK, { wrap: false }); return o.done(); })(maker()),
  (o => { const a = hex(0xdfeaf0), b = hex(0x9fb6c8), fin = hex(0xf08a5a); o.grid(12, 8, (u, v) => { const t = u * TAU, z = 1.3 - v * 2.5, r = S(Math.min(1, v * 1.02 + .03) * Math.PI) ** .62 * (1 - v * .25), m = v < .08 ? .7 : 1; return [S(-t) * .82 * r * m, .08 + C(t) * 1 * r * m, z]; }, (u, v, p) => lerp3(a, b, Math.min(1, Math.max(0, p[1] * .5 + .5))), { slot: 8 });
    for (const s of [-1, 1]) { o.ball([s * .62, .34, .5], [.2, .27, .27], 7, 5, hex(0xffffff)); o.ball([s * .75, .34, .6], [.1, .16, .15], 6, 4, INK); o.grid(1, 2, (u, v) => [s * (.7 + v * .42), -.18 - u * .5 + v * .1, .1 - v * .55], fin, { wrap: false }); } o.grid(2, 2, (u, v) => [0, .1 + (u - .5) * (.3 + v * 1.7), -1.05 - v * .62 + Math.abs(u - .5) * -.4 * v], fin, { wrap: false }); o.grid(3, 1, (u, v) => [0, .92 + v * (.5 - u * .28), .45 - u * 1 - v * .25], fin, { wrap: false });
    o.turned([0, .02, 1.16], Z, [[.34, 0], [.36, .12], [.2, .16], [.17, .02]], 9, hex(0xe8785a)); for (const v of o.V) v.p[1] -= .2; return o.done(); })(maker()),
  (o => { const a = hex(0xffffff), b = hex(0xc9c2d6), gold = hex(0xe8b440); o.turned([0, -.98, 0], Y, [[0, 0], [.6, 0], [.66, .1], [1.02, .5], [1.12, .95], [.98, 1.42], [.66, 1.74], [.62, 1.8]], 14, (u, v) => v > .3 && v < .45 ? gold : lerp3(b, a, v), { slot: 8 }); o.turned([0, .78, 0], Y, [[.7, 0], [.62, .12], [.3, .24], [.12, .28], [.2, .42], [.12, .54], [0, .56]], 12, (u, v) => v > .55 ? gold : a, { slot: 0 });
    for (let i = 0; i < 5; i++) { const p0 = k => { const t = k / 5; return [.86 + t * .72, -.32 + t * t * .86, 0]; }, r = k => .27 - k * .034; void p0; void r; } o.grid(8, 5, (u, v) => { const t = u * TAU, r = .3 - v * .15, x = .84 + v * .78, y = -.36 + v * v * .95; return [x - C(t) * r * v * .7, y + C(t) * r, S(t) * r]; }, a, { slot: 8 }); o.grid(5, 8, (u, v) => { const t = u * TAU, q = v * Math.PI * 1.1 - .15, R0 = .5; return [-.86 - S(q) * (R0 + C(t) * .1), .12 + C(q) * (R0 + .06 + C(t) * .1), S(t) * .11]; }, a, { slot: 8 }); eyes(o, .08, 1.04); return o.done(); })(maker())],
hats: [
  (o => { const a = hex(0xffffff), d = hex(0xb9a48c); o.grid(16, 3, (u, v) => { const t = u * TAU, r = .78 + v * .98, up = Math.abs(S(t)) ** 3 * v * v * .5; return [S(t) * r * (1 - v * .06), .72 + up - v * .06, C(t) * r * 1.04 + .02]; }, a, { slot: 8 }); o.turned([0, .68, 0], Y, [[.86, 0], [.84, .18]], 14, d); o.grid(14, 4, (u, v) => { const t = u * TAU, r = .84 * (1 - v ** 5 * .55), pinch = 1 - .22 * v * Math.abs(S(t)); return [S(t) * r * pinch, .84 + v * .72 - (v > .9 ? .16 : 0) - (1 - Math.abs(S(t))) * v * .04, C(t) * r]; }, a, { slot: 8 }); o.ball([0, 1.36, 0], [.42, .08, .44], 10, 2, a, { slot: 8 }); return o.done(); })(maker()),
  (o => { const a = hex(0x3a3444), b = hex(0x565066); o.turned([0, .74, 0], Y, [[.7, .04], [1.3, .02], [1.34, .08], [1.28, .12], [.76, .14]], 16, b); o.turned([0, .86, 0], Y, [[.79, 0], [.8, .26]], 14, hex(0xffffff), { slot: 8 }); o.turned([0, 1.12, 0], Y, [[.78, 0], [.84, .92], [.8, 1], [0, 1]], 14, (u, v) => v > .9 ? b : a); return o.done(); })(maker()),
  (o => { const a = hex(0xf3e6c8), b = hex(0x8a5a3a); for (const s of [-1, 1]) o.grid(7, 6, (u, v) => { const t = u * TAU, r = .25 * (1 - v * .94), x = .62 + S(v * 1.7) * .62, y = .62 + v * 1.12 - C(v * 1.7) * .12; return [s * (x + C(t) * r * .8), y + C(t) * r * .5, S(t) * s * r]; }, shade(b, a)); o.turned([0, .56, 0], Y, [[1.02, 0], [1.0, .16]], 14, hex(0xffffff), { slot: 8 }); return o.done(); })(maker()),
  (o => { const g = hex(0x4f8f46); o.grid(16, 3, (u, v) => { const t = u * TAU, q = v * TAU; return [S(t) * (.99 + C(q) * .07), .58 + S(q) * .07 + C(t) * .06, C(t) * (1.02 + C(q) * .07)]; }, g); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU, d = [S(t), .25, C(t)], c = [S(t) * 1.03, .6 + C(t) * .06, C(t) * 1.06], big = i % 2 ? .23 : .29; o.turned(c, d, [[big * .2, 0], [big, .06], [big * 1.05, .1], [big * .4, .09]], 6, i % 3 ? hex(0xffffff) : hex(0xffe08a), { slot: i % 3 === 1 ? 8 : 0 }); o.turned(K.add(c, K.scl(K.norm(d), .07)), d, [[big * .42, 0], [0, .1]], 5, hex(0xf2b632)); } return o.done(); })(maker())] };
export { EXTRAS };
// all four of a set travel in one shape and every person shows one of them, so far away they have to be cheap: a light version, and the way to it
const LIGHT = {}; for (const k in EXTRAS) LIGHT[k] = EXTRAS[k].map(o => { o.V.forEach(v => { v.b = [0, 0]; v.w = 1; }); const E = o.eyes, m = simplify(E ? { V: o.V, I: o.I.filter((_, i) => i < E.from || i >= E.to) } : o, k === 'heads' ? 76 : 60, 2);
  if (E) for (const s of [-1, 1]) { const b = m.V.length; for (const [x, y] of [[-1, 0], [0, -1.45], [1, 0], [0, 1.45]]) m.V.push({ p: [s * E.dx + x * E.r, E.y + y * E.r, E.z], n: [0, 0, 1], c: INK, b: [0, 0], w: 1, s: 0 }); m.I.push([b, b + 1, b + 2], [b, b + 2, b + 3]); }
  melt(o, m); return m; });
for (const k in EXTRAS) console.log(k, EXTRAS[k].map((o, i) => o.I.length + ' / ' + LIGHT[k][i].I.length).join(' + '), 'triangles');

// ================================================================ the file
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const half = v => { const f = new Float32Array([v]), x = new Uint32Array(f.buffer)[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112, m = x & 0x7fffff; if (e <= 0) return e < -10 ? s : s | (m | 0x800000) >> (14 - e); return s | e << 10 | m >> 13; };
const pos = (V, k) => b64(Int16Array.from(V.flatMap(v => v[k].map(x => Math.round(x * 8192))))), nrm = (V, k) => b64(Int8Array.from(V.flatMap(v => [...v[k].map(x => Math.round(x * 127)), 0]))), col = (V, k) => b64(Uint8Array.from(V.flatMap(v => [...v[k].map(K.srgb), v.s])));
// corners in the order the triangles ask for them, so the card finds them in its cache
const pack = (V, I, extra) => { const map = new Int32Array(V.length).fill(-1), W = []; const ix = I.flat().map(i => { if (map[i] < 0) map[i] = W.push(V[i]) - 1; return map[i]; }); return { n: W.length, p: pos(W, 'p'), nor: nrm(W, 'n'), col: col(W, 'c'), ix: b64(Uint16Array.from(ix)), ...extra(W) }; };
const bones = W => ({ b: b64(Uint8Array.from(W.flatMap(v => { const w = Math.round(v.w * 255); return [v.b[0], v.b[1], w, 0]; }))) });
const out = { about: 'Made by test/gfx/crowd/crowdbake.mjs from the KayKit Adventurers characters (CC0, LICENSE-kaykit.txt).', bones: BONES, head: BONES.indexOf('head'), moves, rows: rows.length,
  poses: b64(Uint16Array.from(rows.flatMap(r => r.flatMap(m => [0, 1, 2].flatMap(k => [m[k], m[4 + k], m[8 + k], m[12 + k]].map(half)))))),
  figures: figures.map(f => ({ kind: f.kind, height: +f.height.toFixed(4), head: f.head, lv: f.lv.map((l, i) => pack(l.V, l.I, W => ({ ...bones(W), ...(i < 2 ? { mp: pos(W, 'mp'), mn: nrm(W, 'mn'), mc: col(W, 'mc') } : {}) }))) })),
  extras: Object.fromEntries([['heads', EXTRAS.heads, 1], ['hats', EXTRAS.hats, 1], ['headsFar', LIGHT.heads], ['hatsFar', LIGHT.hats]].map(([k, L, near]) => { const V = [], I = []; L.forEach((o, j) => { const b = V.length; o.V.forEach(v => V.push({ ...v, j })); o.I.forEach(t => I.push(t.map(i => i + b))); }); return [k, pack(V, I, W => ({ j: b64(Uint8Array.from(W.map(v => v.j))), ...(near ? { mp: pos(W, 'mp'), mn: nrm(W, 'mn'), mc: col(W, 'mc') } : {}) }))]; })) };
if (!process.env.DRY) { fs.writeFileSync(path.join(ROOT, 'assets/crowd.json'), JSON.stringify(out)); console.log('assets/crowd.json', (fs.statSync(path.join(ROOT, 'assets/crowd.json')).size / 1024).toFixed(0), 'KB,', rows.length, 'poses of', BONES.length, 'bones'); }
console.log(JSON.stringify(moves));
