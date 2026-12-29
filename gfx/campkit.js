// gfx/campkit.js — the camps: panel yurts, ridge tents, geodesic domes, shade sails, flags, lamp posts, toilets, fences, signs.
//   make(kind, o)   a Group for one thing, feet on the ground, front at +Z; null = keep the old shape (?look=old)
//     'hexayurt' {r}  'tent' {color}  'dome' {r}  'shade' {w, d}  'flag' {h, color, light}  'car' {type}  'potty'  'lampPost' {dyn}  'post' (fence)
//   gather(root, scene)   just before the city is baked: takes every flag out of it and makes them one mesh that moves in the wind
//   walkIn(kind, o, shell), moroccan(o, shell)   the outsides of the walk-in tents (tents.js)
//   M_                    the materials all of it shares
// The sizes, the walls you bump into and the city's dice belong to game.js; nothing here draws from them. Variety comes from the
// sizes themselves (they differ from thing to thing) or from a counter of its own.
// Small parts (ropes, pegs, lanterns, cushions, scallops) sit in a group of their own, userData.lod = 'small': no shadow, gone past 150 m.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, U, q } from './look.js?v=7';
import { Shape, rng, hash, frame, on, archPts, TAU } from './shapes.js?v=4';
import * as CAR from './carkit.js?v=4';

let H = null;
export function init(h) { H = h; CAR.init(h); }   // {mat, neon}: the game's own cached materials, so everything lands in the same few batches
const MC = new Map(), own = (k, f) => { let m = MC.get(k); if (!m) MC.set(k, m = f()); return m; };
const std = (c, fam, o, u) => own([c, fam, JSON.stringify(o), u || ''].join(), () => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c }, o)); m.userData.fam = fam; if (u) m.userData.glow = u; return m; });
// the few finishes everything is made of (few, because each one is a mesh of its own per tile)
export const M_ = {
  cloth: c => std(c, 1, { roughness: .95, metalness: 0, side: THREE.DoubleSide }, .24),       // lit from inside at night
  sail: c => std(c, 1, { roughness: .95, metalness: 0, side: THREE.DoubleSide }),              // cloth with nothing behind it
  wood: c => std(c, 2, { roughness: .85, metalness: 0 }),
  paint: c => std(c, 6, { roughness: .85, metalness: 0 }),
  soft: c => std(c, 5, { roughness: .85, metalness: 0 }),
  metal: c => std(c, 4, { roughness: .4, metalness: .7 }),
  light: (c, k = 1) => H.neon(c, k),
};
export const CREAM = [0xf8ecd4, 0xf4e0c6, 0xeef0ea, 0xf6e6dc, 0xefe4c4], BRIGHT = [0xff5a9e, 0x18b3c4, 0xffb52e, 0xff6b35, 0x8a5cff, 0x2fbf8a, 0xe03a4a, 0x2f7fd6], DEEP = [0x8e2a5c, 0x1d5f7a, 0x9a4a1c, 0x5a3a9a, 0x24704e, 0xa82f3a];
const TIMBER = 0x9a6a3e, DARK = 0x6b4630, ROPE = 0xe8dcc0, WARM = 0xffb35a, INSIDE = 0xff9a4a;
const of = (r, a) => a[Math.floor(r() * a.length) % a.length], low = () => q().level === 0;
// far away only the cloth is left: poles, frames and struts (userData.lod = 'mid') are thinner than a pixel past 220 m
const shell = (s, into) => { const old = into.children.length; s.build(into); const L = into.children.slice(old).filter(m => m.isMesh && [2, 4, 6].includes(m.material.userData.fam)); if (!L.length || L.length === into.children.length - old) return into; const g = new THREE.Group(); g.userData.lod = 'mid'; g.add(...L); into.add(g); return into; };
// two layers: s = what you see from far (casts shadows), f = the small parts
function two(fn) { const s = new Shape(), f = new Shape(); f.wind = []; fn(s, f); const g = shell(s, new THREE.Group()); if (f.B.size) { const k = f.build(new THREE.Group(), false); k.userData.lod = 'small'; g.add(k); } if (f.wind.length) g.add(windMesh(f.wind)); return g; }
let count = 0; const next = () => rng(hash(++count, 77));

// ---------------------------------------------------------------- parts
// a rope from the tent to a peg in the dust
export function guy(f, a, b, r = .02) { if (low()) return; f.bar(M_.sail(ROPE), a, b, r, r, 3); const d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d) || 1; f.bar(M_.paint(0xff7a2e), [b[0] - d[0] / l * .05, 0, b[2] - d[1] / l * .05], [b[0] + d[0] / l * .1, .3, b[2] + d[1] / l * .1], .045, .035, 4, 1); }
// a lantern with a roof, hung by its top at p
export function lantern(f, p, s = 1, c = WARM, k = 1) { const [x, y, z] = p, m = M_.metal(0x4a3a34); f.lathe(m, [[.17 * s, 0], [.1 * s, .07 * s], [.02 * s, .14 * s]], 6, x, y - .14 * s, z); f.lathe(M_.light(c, k), [[.1 * s, 0], [.125 * s, .1 * s], [.1 * s, .26 * s]], 6, x, y - .4 * s, z, false); f.lathe(m, [[0, 0], [.13 * s, 0], [.13 * s, .05 * s], [0, .05 * s]], 6, x, y - .45 * s, z); }
// cloth triangles on a line from a to b
export function bunting(f, a, b, n, colors, size = .34, sag = .35) {
  if (low()) return; const P = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < n; i++) { const p = P((i + .08) / n), r = P((i + .92) / n), m = P((i + .5) / n); f.tri(M_.sail(colors[i % colors.length]), p, [m[0], m[1] - size, m[2]], r); }
}
export function rug(f, x, z, w, d, ry, c1, c2, c3) { const F = { o: [x, .03, z], u: [Math.cos(ry), 0, -Math.sin(ry)], v: [-Math.sin(ry), 0, -Math.cos(ry)], n: [0, 1, 0] }, a = w / 2, b = d / 2; f.rect(M_.soft(c1), F, -a, -b, a, b); f.rect(M_.soft(c2), F, -a * .84, -b * .84, a * .84, b * .84, .012); f.poly(M_.soft(c3), F, [[-a * .6, 0], [0, -b * .66], [a * .6, 0], [0, b * .66]], .024); f.poly(M_.soft(c1), F, [[-a * .3, 0], [0, -b * .34], [a * .3, 0], [0, b * .34]], .036); }
export function cooler(f, x, z, ry, c) { f.box(M_.paint(c), .72, .4, .44, x, .2, z, 0, ry); f.box(M_.paint(0xf7f1e4), .78, .1, .5, x, .44, z, 0, ry); }

// ---------------------------------------------------------------- the panel yurt: six walls, a door, windows, a striped roof with a vent
function hexayurt({ r }) {
  const h = rng(hash(r, 3)), body = of(h, CREAM), acc = of(h, BRIGHT), trim = of(h, BRIGHT.filter(c => c !== acc)), style = Math.floor(h() * 3), ap = r * .8660, W = r * .5, wall = M_.cloth(body), a = M_.cloth(acc), t = M_.cloth(trim), post = M_.wood(TIMBER);
  const E = 2.4, TOP = 3.7;
  return two((s, f) => {
    for (let i = 0; i < 6; i++) {
      const F = frame(Math.sin(i * TAU / 6) * ap, 0, Math.cos(i * TAU / 6) * ap, i * TAU / 6), odd = i % 2;
      // skirt, four sewn panels (two tones, so the seams show), a band under the eave; or a wall with a painted lower half
      s.rect(a, F, -W, 0, W, .42);
      if (style === 2) { s.rect(M_.cloth(mixHex(body, trim, .5)), F, -W, .42, W, 1.12); s.rect(wall, F, -W, 1.12, W, 2.02); f.bar(M_.paint(trim), on(F, -W, 1.12, .02), on(F, W, 1.12, .02), .04, .04, 4); }
      else { const main = style === 1 && odd ? mixHex(body, acc, .62) : body, side = style === 1 && odd ? mixHex(body, acc, .42) : mixHex(body, acc, .3), n = 4; for (let k = 0; k < n; k++) s.rect(M_.cloth(k % 2 ? side : main), F, -W + k * W * 2 / n, .42, -W + (k + 1) * W * 2 / n, 2.02); }
      s.rect(style === 2 ? t : a, F, -W, 2.02, W, E);
      if (style !== 1 || !odd) { const n = 4, w = W * 2 / n; for (let k = 0; k < n; k++) s.tri(style === 2 ? a : t, on(F, -W + k * w, 2.02, .012), on(F, -W + (k + .5) * w, 1.72, .012), on(F, -W + (k + 1) * w, 2.02, .012)); }   // a painted zigzag
      // corner post, eave beam, roof in two colours
      const c0 = on(F, -W, 0, .03), c1 = on(F, -W, E, .03); s.bar(post, c0, [c1[0], E + .04, c1[2]], .085, .075, 5);
      const O = 1.07, e0 = on(F, -W * O, E - .06, ap * (O - 1)), e1 = on(F, W * O, E - .06, ap * (O - 1)), m0 = [e0[0] * .5, (E + TOP) / 2 + .1, e0[2] * .5], m1 = [e1[0] * .5, (E + TOP) / 2 + .1, e1[2] * .5], v0 = [e0[0] * .1, TOP, e0[2] * .1], v1 = [e1[0] * .1, TOP, e1[2] * .1];
      const A = odd ? a : wall, B = style === 2 && odd ? t : A; s.quad(A, e0, e1, m1, m0); s.quad(B, m0, m1, v1, v0); s.bar(M_.paint(style === 2 ? acc : trim), e0, e1, .075, .075, 4);
      // scallops under the eave
      if (!low()) { const n = 4; for (let k = 0; k < n; k++) { const l = [e0[0] + (e1[0] - e0[0]) * k / n, E - .1, e0[2] + (e1[2] - e0[2]) * k / n], q2 = [e0[0] + (e1[0] - e0[0]) * (k + 1) / n, E - .1, e0[2] + (e1[2] - e0[2]) * (k + 1) / n], m = [(l[0] + q2[0]) / 2, E - .36, (l[2] + q2[2]) / 2]; f.tri(k % 2 ? a : wall, l, m, q2); } }
      if (i === 0) door(s, f, F, 0, 1.3, 2.05, trim, acc); else window_(s, f, F, 0, 1.28, Math.min(.42, W * .4), trim);
      if (i !== 0) guy(f, [e0[0], E, e0[2]], [e0[0] * 1.42, 0, e0[2] * 1.42]);
    }
    // the vent hat and its pennant pole
    s.lathe(M_.cloth(trim), [[r * .2, TOP - .02], [r * .16, TOP + .16], [0, TOP + .42]], 6, 0, 0, 0); f.bar(post, [0, TOP + .3, 0], [0, TOP + 1.05, 0], .035, .03, 4); pennant(f, [0, TOP + 1, 0], .5, .3, acc, h() * TAU);
  });
}
export const mixHex = (a, b, t) => _c1.set(a).lerp(_c2.set(b), t).getHex(); const _c1 = new THREE.Color(), _c2 = new THREE.Color();
// a door you can read from the street: warm light behind it, a thick arch, one curtain tied back
export function door(s, f, F, u, w, h, c, c2, d = .03) {
  s.arch(M_.light(INSIDE, .45), F, u, .02, w, h, d, 6); s.arch(M_.cloth(0x7a3a2e), F, u, .02, w * .98, h * .52, d + .012, 2);
  const m = M_.paint(c), P = archPts(u, 0, w + .1, h + .05, 5), L = [...P.slice(1), P[0]].map(p => on(F, p[0], p[1], d + .05)); for (let i = 0; i + 1 < L.length; i++) s.bar(m, L[i], L[i + 1], .075, .075, 4);
  const k = M_.cloth(c2), y1 = h - w * .18; for (const e of [-1, 1]) { const o = u + e * w * .5; s.quad(k, ...(e < 0 ? [on(F, o, .05, d + .1), on(F, o + w * .3, .05, d + .14), on(F, o + w * .16, .95, d + .15), on(F, o, .95, d + .1)] : [on(F, o - w * .3, .05, d + .14), on(F, o, .05, d + .1), on(F, o, .95, d + .1), on(F, o - w * .16, .95, d + .15)])); s.quad(k, ...(e < 0 ? [on(F, o, .95, d + .1), on(F, o + w * .16, .95, d + .15), on(F, u - w * .02, y1 + .1, d + .1), on(F, o + w * .06, y1, d + .1)] : [on(F, o - w * .16, .95, d + .15), on(F, o, .95, d + .1), on(F, o - w * .06, y1, d + .1), on(F, u + w * .02, y1 + .1, d + .1)])); }
  if (f) { const p = on(F, u + w * .5 + .28, h * .98, d + .2); f.bar(M_.wood(DARK), on(F, u + w * .5 + .28, h * .98, d), on(F, u + w * .5 + .28, h * .98, d + .24), .03, .03, 4); lantern(f, p, 1.15); }
}
export function window_(s, f, F, u, v, r, c) { s.disc(M_.light(WARM, .45), F, u, v, r, .02, 8); if (low()) return; const P = Array.from({ length: 8 }, (_, i) => on(F, u + Math.cos(i / 8 * TAU) * r * 1.06, v + Math.sin(i / 8 * TAU) * r * 1.06, .04)); f.bend(M_.paint(c), P, .055, 4, true); f.rect(M_.paint(c), F, u - .03, v - r, u + .03, v + r, .035); f.rect(M_.paint(c), F, u - r, v - .03, u + r, v + .03, .038); }

// ---------------------------------------------------------------- flags: collected into one mesh that the wind moves
export const set = { still: false };   // still: flags as plain cloth, for things drawn in great numbers (bigcity.js)
function cloth(s, m, p, w, h, ry, c, c2, tail) {   // p: top of the pole side; hangs down h, flies w toward the turn ry
  const X = Math.cos(ry), Z = -Math.sin(ry), n = 4, R = (u, v) => { const x = u * w, y = -v * h; return [p[0] + X * x, p[1] + y - u * u * h * .12, p[2] + Z * x]; }, N = [Math.sin(ry), 0, Math.cos(ry)], col = [new THREE.Color(c), new THREE.Color(c2)];
  for (let j = 0; j < 2; j++) { const k = col[j]; let a = null; for (let i = 0; i <= n; i++) { const u = i / n, e = i === n && tail ? j ? .5 + .5 * .2 : .5 : null, t0 = [u, j * .5], t1 = [u, j * .5 + .5]; if (e !== null && tail) { if (j === 0) t1[0] = u - .2; else t0[0] = u - .2; } const w0 = t0[0], w1 = t1[0], b = [s.vert(m, R(...t0), N, [k.r, k.g, k.b]), s.vert(m, R(...t1), N, [k.r, k.g, k.b])]; s.W.push(w0, w1); if (a) { s.face(m, a[1], b[1], b[0]); s.face(m, a[1], b[0], a[0]); } a = b; } }
}
const flagMat = own('wind', () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .9, side: THREE.DoubleSide }); m.userData.fam = 1; m.name = 'flags';
  m.onBeforeCompile = sh => {
    sh.uniforms.lkTime = U.lkTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWind;uniform float lkTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
	{ vec4 w = vec4( position, 1. );
	#ifdef USE_INSTANCING
	w = instanceMatrix * w;
	#endif
	w = modelMatrix * w; float a = w.x * .31 + w.z * .23, g = .75 + .25 * sin( lkTime * .7 + a * .2 );
	transformed += objectNormal * ( aWind * g * ( sin( lkTime * 4.1 + a - aWind * 4.2 ) * .16 + sin( lkTime * 6.7 + a * 1.7 - aWind * 7. ) * .05 ) ); transformed.y += aWind * ( g - .85 ) * .4; }`);
  }; m.customProgramCacheKey = () => 'flags'; return m;
});
export function flagMesh(p, w, h, ry, c, c2, tail) { const s = new Shape(); s.W = []; cloth(s, flagMat, p, w, h, ry, c, c2, tail); const { g } = s.one()[0]; g.setAttribute('aWind', new THREE.Float32BufferAttribute(s.W, 1)); const o = new THREE.Mesh(g, flagMat); o.userData.wind = true; o.castShadow = false; o.receiveShadow = false; return o; }
// small loose cloth (the little flags along a tarp, the pennants on the tents) goes the same way: three corners each, w = how freely the last corner blows.
// All of the city's comes out as part of the one flags mesh, so the wind costs no draw call. Things drawn in great numbers (set.still) keep it plain.
function blow(f, c, a, b, tip, w) { if (set.still || !f.wind) { f.tri(M_.sail(c), a, b, tip); return; } f.wind.push([c, a, b, tip, w]); }
function windMesh(L) {
  const P = [], N = [], C = [], W = [], I = []; for (const [c, a, b, t, w] of L) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [t[0] - a[0], t[1] - a[1], t[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, k = P.length / 3; _c1.set(c); for (const p of [a, b, t]) { P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(_c1.r, _c1.g, _c1.b); } W.push(0, 0, w); I.push(k, k + 1, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aWind', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); const o = new THREE.Mesh(g, flagMat); o.userData.wind = true; o.castShadow = o.receiveShadow = false; return o;
}
export function pennant(f, p, w, h, c, ry) { blow(f, c, p, [p[0], p[1] - h, p[2]], [p[0] + Math.cos(ry) * w, p[1] - h * .5, p[2] - Math.sin(ry) * w], .7); }
export function gather(root, scene) {
  if (OLD) return; root.updateMatrixWorld(true); const L = []; root.traverse(o => { if (o.isMesh && o.userData.wind) L.push(o); }); if (!L.length) return;
  let nv = 0, ni = 0; for (const o of L) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), W = new Float32Array(nv), I = new Uint32Array(ni); let v = 0, i = 0;
  for (const o of L) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld), n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); C.set(g.attributes.color.array, v * 3); W.set(g.attributes.aWind.array, v); for (let k = 0; k < g.index.count; k++) I[i++] = g.index.getX(k) + v; v += n; o.parent.remove(o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aWind', new THREE.BufferAttribute(W, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, flagMat); m.name = 'flags'; m.matrixAutoUpdate = false; m.receiveShadow = false; scene.add(m); return m;
}
function flag({ h, color, light }) {
  const r = rng(hash(h, 5)), c2 = of(r, BRIGHT.filter(c => c !== color)), g = two((s, f) => { s.bar(M_.wood(0x7a5a44), [0, 0, 0], [0, h, 0], .075, .05, 5); s.ball(M_.light(light), .17, .17, .17, 0, h + .12, 0, 1); f.lathe(M_.paint(c2), [[.2, 0], [.17, .22], [.075, .3]], 6); f.bar(M_.paint(c2), [0, h * .42, 0], [0, h * .42 + .22, 0], .085, .085, 5); });
  const c3 = r() < .55 ? c2 : color, tail = r() < .5; if (set.still) { const F = frame(0, h - 1.05, 0), k = new Shape(); k.rect(M_.sail(color), F, .05, .48, 1.5, .95); k.rect(M_.sail(c3), F, .05, 0, 1.5, .48); k.build(g, false); } else g.add(flagMesh([.05, h - .1, 0], 1.55, .95, 0, color, c3, tail)); return g;
}

// ---------------------------------------------------------------- the little ridge tent: two poles, a striped fly, an open front
function tent({ color }) {
  const h = next(), c2 = of(h, h() < .6 ? CREAM : BRIGHT), a = M_.cloth(color), b = M_.cloth(c2), D = 1.7, W = 1.45, T = 2.15, wood = M_.wood(TIMBER);
  return two((s, f) => {
    for (const e of [-1, 1]) { const n = 5; for (let i = 0; i < n; i++) { const z0 = -D + i * 2 * D / n, z1 = z0 + 2 * D / n, y = z => T - .16 * (1 - (z / D) ** 2), m = i % 2 ? b : a, P = (z, k) => [e * W * (k === 0 ? 0 : k === 1 ? .46 : 1), k === 0 ? y(z) : k === 1 ? y(z) * .5 : .06, z]; for (const k of [0, 1]) e > 0 ? s.quad(m, P(z1, k + 1), P(z0, k + 1), P(z0, k), P(z1, k)) : s.quad(m, P(z0, k + 1), P(z1, k + 1), P(z1, k), P(z0, k)); } }
    const F = frame(0, 0, D - .06), B = frame(0, 0, -D + .03, Math.PI); s.poly(b, B, [[-W * .97, .05], [W * .97, .05], [0, T - .04]]); s.poly(M_.light(INSIDE, .4), F, [[-W * .9, .05], [W * .9, .05], [0, T - .12]], -.55); 
    for (const e of [-1, 1]) { const L = [on(F, e * W * .99, .05, .02), on(F, e * W * .44, .05, .22), on(F, 0, T - .06, .02)]; e > 0 ? s.tri(a, L[1], L[0], L[2]) : s.tri(a, L[0], L[1], L[2]); }   // the flaps
    for (const z of [-D - .02, D + .04]) s.bar(wood, [0, 0, z], [0, T + .22, z], .055, .05, 5, 1); s.bar(wood, [0, T - .02, -D - .1], [0, T - .02, D + .12], .035, .035, 4);
    for (const z of [-1, 1]) { guy(f, [0, T + .1, z * D], [z * .35, 0, z * (D + 1.15)]); for (const e of [-1, 1]) guy(f, [e * W * .46, T * .5, z * D * .9], [e * (W + .55), 0, z * (D + .25)], .016); }
    lantern(f, [0, T - .15, D + .14], .8); f.lathe(M_.soft(of(h, BRIGHT)), [[.17, 0], [.2, .09], [.17, .18], [0, .18]], 8, .45, .06, D - .5);
  });
}

// ---------------------------------------------------------------- the geodesic dome: forty cloth triangles in a frame of bars
const DOME = (() => {   // half a ball of twenty triangles, each cut in four, standing on its point: the rim is level by itself
  const V = [], key = new Map(), add = p => { const l = Math.hypot(...p), k = p.map(x => Math.round(x / l * 1e4)).join(); if (!key.has(k)) { key.set(k, V.length); V.push(p.map(x => x / l)); } return key.get(k); };
  const y = 1 / Math.sqrt(5), r = 2 / Math.sqrt(5), up = Array.from({ length: 5 }, (_, i) => [Math.sin(i * TAU / 5) * r, y, Math.cos(i * TAU / 5) * r]), dn = Array.from({ length: 5 }, (_, i) => [Math.sin((i + .5) * TAU / 5) * r, -y, Math.cos((i + .5) * TAU / 5) * r]), T = [], F = [], E = new Map();
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; T.push([[0, 1, 0], up[i], up[j]], [up[i], dn[i], up[j]], [up[j], dn[i], dn[j]]); }
  const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2); for (const [a, b, c] of T) { const d = mid(a, b), e = mid(b, c), f = mid(c, a); for (const [t, k] of [[[a, d, f], 0], [[d, b, e], 0], [[f, e, c], 0], [[d, e, f], 1]]) { if (t.some(p => p[1] < -1e-6)) continue; const I = t.map(add); F.push([...I, k, t.some(p => p === a && a[1] === 1) ? 1 : 0]); for (let q = 0; q < 3; q++) { const x = I[q], z = I[(q + 1) % 3]; E.set(Math.min(x, z) + ',' + Math.max(x, z), [x, z]); } } }
  return { V, F, E: [...E.values()] };
})();
function dome({ r }) {
  const h = rng(hash(r, 9)), body = of(h, CREAM), acc = of(h, BRIGHT), c2 = of(h, BRIGHT.filter(c => c !== acc)), style = Math.floor(h() * 4), bars = M_.paint(h() < .5 ? 0x7a5a78 : of(h, DEEP)), P = DOME.V.map(v => v.map(x => x * r));
  const B = M_.cloth(body), B2 = M_.cloth(mixHex(body, acc, .26)), A = M_.cloth(acc), C = M_.cloth(c2);
  return two((s, f) => {
    DOME.F.forEach(([a, b, c, inner, top], i) => { const y = (P[a][1] + P[b][1] + P[c][1]) / 3 / r; let m = style === 0 ? inner ? A : B : style === 1 ? y > .62 ? A : y > .4 ? inner ? C : B : B2 : style === 2 ? h() < .3 ? A : h() < .25 ? C : i % 2 ? B : B2 : top ? A : inner ? C : B; s.tri(m, P[a], P[b], P[c]); });
    const k = r > 4.6 ? .075 : .06; for (const [a, b] of DOME.E) { const p = P[a], q2 = P[b]; if (p[1] < .01 && q2[1] < .01) continue; s.bar(bars, p, q2, k, k, 4); }
    // the way in: a short barrel with a thick arch
    const w = 1.5, H = 2.15, zi = Math.sqrt(Math.max(0, r * r - H * H)) * .93, zo = Math.max(zi + .5, r * 1.0), F = frame(0, 0, zo), Q = archPts(0, 0, w, H, 6), L = [...Q.slice(1), Q[0]];
    for (let i = 0; i + 1 < L.length; i++) { const p = L[i], n = L[i + 1]; s.quad(i % 2 ? A : B, [p[0], p[1], zo - .02], [p[0], p[1], zi], [n[0], n[1], zi], [n[0], n[1], zo - .02]); } door(s, f, F, 0, w - .1, H - .05, c2, acc, -.12);
    // round windows, a pennant on top, ropes
    if (r > 3.4 && !low()) for (const a of [2.1, -2.1, Math.PI]) window2(f, r, a, .42, c2); f.lathe(bars, [[.24, r - .03], [.18, r + .1], [0, r + .16]], 6); f.bar(bars, [0, r, 0], [0, r + 1.1, 0], .035, .03, 4); pennant(f, [0, r + 1.05, 0], .75, .42, acc, h() * TAU);
    for (const a of [.9, 2.3, 3.98, 5.38]) { const x = Math.sin(a), z = Math.cos(a); guy(f, [x * r * .86, r * .52, z * r * .86], [x * (r + .9), 0, z * (r + .9)]); }
  });
}
function window2(f, r, a, el, c) { const y = Math.sin(el), k = Math.cos(el), n = [Math.sin(a) * k, y, Math.cos(a) * k], u = [Math.cos(a), 0, -Math.sin(a)], v = [-Math.sin(a) * y, k, -Math.cos(a) * y], F = { o: n.map(x => x * r * .965), u, v, n }, R = Math.min(.62, r * .13); f.disc(M_.light(WARM, .45), F, 0, 0, R, .03, 8); f.bend(M_.paint(c), Array.from({ length: 8 }, (_, i) => on(F, Math.cos(i / 8 * TAU) * R * 1.05, Math.sin(i / 8 * TAU) * R * 1.05, .04)), .06, 4, true); }

// ---------------------------------------------------------------- the shade: a striped sail on four posts, a rug, cushions, a lantern
function shade({ w, d }) {
  const h = rng(hash(w, d)), c1 = of(h, BRIGHT), c2 = of(h, h() < .7 ? CREAM : BRIGHT.filter(c => c !== c1)), c3 = of(h, BRIGHT.filter(c => c !== c1)), a = M_.sail(c1), b = M_.sail(c2), big = w > 12, nu = big ? 14 : 8, X = w / 2 + .3, Z = d / 2 + .3, wood = M_.wood(TIMBER);
  const at = (u, v) => { const x = u * 2 - 1, z = v * 2 - 1, pull = .1; return [x * X * (1 - pull * (1 - z * z)), 2.72 - (1 - x * x) * (1 - z * z) * Math.min(w, d) * .05 + (x * x * z * z) * .12, z * Z * (1 - pull * (1 - x * x))]; };
  return two((s, f) => {
    s.sheet(a, nu, 4, (u, v) => at(u, 1 - v), i => i % 2 ? b : a);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const px = x * w / 2, pz = z * d / 2; s.bar(wood, [px, 0, pz], [px * 1.0, 2.95, pz], .1, .075, 6, 1); f.bar(M_.paint(c3), [px, .9, pz], [px, 1.2, pz], .112, .108, 6); f.ball(M_.paint(c3), .13, .13, .13, px, 3.02, pz, 1); f.lathe(M_.soft(0xc9a06a), [[.3, 0], [.34, .1], [.22, .24], [0, .26]], 7, px, 0, pz, false);   // a sandbag on the foot
      guy(f, [px, 2.8, pz], [px + x * 1.1, 0, pz + z * .25]); guy(f, [px, 2.8, pz], [px + x * .25, 0, pz + z * 1.1]);
    }
    // little flags along the edges
    const E = (z, n) => { for (let i = 0; i < n; i++) { const p = at((i + .1) / n, z), q2 = at((i + .9) / n, z), m = at((i + .5) / n, z); blow(f, i % 2 ? c3 : i % 4 ? c1 : c2, [q2[0], q2[1] - .02, q2[2]], [p[0], p[1] - .02, p[2]], [m[0], m[1] - .3, m[2]], .5); } }; if (!low()) { const n = big ? 24 : 12; E(1, n); E(0, n); }
    lantern(f, [0, 2.72 - Math.min(w, d) * .05, 0], big ? 2 : 1.25);
    if (big || low()) return;
    const c = of(h, DEEP), t = h() * .6 - .3; rug(f, 0, 0, w * .62, d * .6, t, c, of(h, CREAM), c3); const n = 3 + Math.floor(h() * 3);
    for (let i = 0; i < n; i++) { const k = i / n * TAU + h(), rr = Math.min(w, d) * .27; f.ball(M_.soft(of(h, BRIGHT)), .4, .17, .34, Math.cos(k) * rr * 1.25, .19, Math.sin(k) * rr, 1); }
    f.lathe(wood, [[.1, 0], [.1, .3], [.5, .3], [.5, .38], [0, .38]], 8); f.ball(M_.metal(0xd9a441), .12, .11, .12, .1, .48, .05, 1); f.bar(M_.paint(0x2ec4b6), [-.2, .38, .1], [-.2, .52, .1], .05, .06, 5, 1);
    cooler(f, -w / 2 + .55, d / 2 - .3, .25, c1);
  });
}

// ---------------------------------------------------------------- the walk-in tents (tents.js): the shells only, same size, same way in
// skin(s, A, L, pick): cloth over a round frame. A: the angles of the seams (the door is between the last and the first), L: [[radius, height], ...]
// from the ground up, pick(i, j): the cloth of field i between two heights (0 = left open). Field A.length - 1 is the one over the door
function skin(s, A, L, pick) { const n = A.length; s.sheet(null, n, L.length - 1, (u, v) => { const i = Math.round(u * n), a = i === n ? A[0] + TAU : A[i], [r, y, k = 0] = L[Math.round(v * (L.length - 1))]; return [Math.sin(a) * (r + (i % 2 ? k : 0)), y, Math.cos(a) * (r + (i % 2 ? k : 0))]; }, pick); }
const seams = (half, n) => Array.from({ length: n + 1 }, (_, i) => half + (TAU - 2 * half) * i / n);
const pt = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
// cloth triangles hanging from the eave between two seams
const fringe = (f, a0, a1, r, y, m, n = 2, h = .26) => { for (let k = 0; k < n; k++) { const p = pt(a0 + (a1 - a0) * k / n, r, y), q2 = pt(a0 + (a1 - a0) * (k + 1) / n, r, y); f.tri(m, p, [(p[0] + q2[0]) / 2, y - h, (p[2] + q2[2]) / 2], q2); } };
function windowAt(s, f, a, r, y, R, c) { window_(s, f, frame(Math.sin(a) * r, 0, Math.cos(a) * r, a), 0, y, R, c); }
const flap = (s, m, a, r, h, e) => { const p = pt(a, r + .04, h * .96), q2 = pt(a, r + .06, .04), o = pt(a + e * .1, r + .34, h * .45), t = pt(a + e * .22, r + .3, .06); e > 0 ? (s.tri(m, o, p, q2), s.tri(m, q2, t, o)) : (s.tri(m, p, o, q2), s.tri(m, t, q2, o)); };
export function walkIn(kind, o, shell) {
  const s = new Shape(), f = new Shape(), { R, wallH: W, peak: T, half, color, accent } = o, h = rng(hash(R, T, W)), body = M_.cloth(color), tone = M_.cloth(color === 0xffffff ? 0xcfc4d8 : mixHex(color, kind === 'dome' ? 0xfff2d8 : accent, kind === 'dome' ? .55 : .5)), wood = M_.wood(TIMBER), acc = M_.paint(accent), cream = M_.sail(0xfbeed2), dz = Math.cos(half) * R, dx = Math.sin(half) * R;
  const porch = (H, c) => { const m = M_.paint(c), b = [[-dx - .04, 0], [-dx - .04, H - .42], [-dx * .55, H - .05], [0, H + .06], [dx * .55, H - .05], [dx + .04, H - .42], [dx + .04, 0]].map(p => [p[0], p[1], dz + .04]); for (let i = 0; i < 6; i++) s.bar(m, b[i], b[i + 1], .085, .085, 4); const l = [dx + .32, H - .1, dz + .12]; f.bar(wood, [dx, H - .1, dz], l, .035, .035, 4); lantern(f, l, 1.05); };
  if (kind === 'bell') { f.wind = [];
    const n = 12, A = seams(half, n), eave = [R + .3, W + .1], roof = [eave, [R * .56, W + (T - W) * .36], [.1, T]]; skin(s, A, [[R, 0], [R, .38], [R, W + .16]], (i, j) => i === n ? 0 : j === 0 ? tone : i % 2 ? tone : body);   // the edge of the roof is 2 m up and has no fringe over the door: Phoenix walks in upright
    const B = [...A.slice(0, -1).flatMap((a, i) => [a, (a + A[i + 1]) / 2]), A[n], TAU];
    skin(s, B, roof, i => (i >> 1) % 2 ? tone : body); s.lathe(acc, [[.2, T - .12], [.14, T + .1], [0, T + .16]], 6); s.bar(wood, [0, 0, 0], [0, T + .95, 0], .07, .05, 6); pennant(f, [0, T + .92, 0], .85, .5, accent, h() * TAU);
    for (let i = 0; i < n; i++) { fringe(f, A[i], A[i + 1], eave[0], eave[1] + .02, i % 2 ? cream : acc, 3); if (i % 3 === 1) windowAt(s, f, (A[i] + A[i + 1]) / 2, R * .985, 1.2, .3, accent); if (i % 2) { const a = A[i]; guy(f, pt(a, eave[0], eave[1]), pt(a, R + 1.35, 0)); } }
    flap(s, tone, half, R, W, 1); flap(s, tone, -half, R, W, -1); porch(W + .06, accent);
  } else if (kind === 'yurt') {
    const n = 14, A = seams(half, n), acc2 = M_.paint(o.accent2); skin(s, A, [[R, 0], [R, .3], [R + .04, 1.15], [R, W]], (i, j) => i === n ? 0 : j === 0 ? tone : body); skin(s, A, [[R + .22, W - .12], [R * .62, W + (T - W) * .5], [.55, T]], i => i % 2 ? tone : body);
    for (let i = 0; i < n; i++) { const a = A[i], b = A[i + 1], m = (a + b) / 2, r = R + .05; s.quad(acc, pt(a, r, W - .52), pt(b, r, W - .52), pt(b, r, W - .16), pt(a, r, W - .16)); f.quad(cream, pt(m, r * Math.cos((b - a) / 2) + .015, W - .49), pt(m + (b - a) * .3, r - .01, W - .34), pt(m, r * Math.cos((b - a) / 2) + .015, W - .19), pt(m - (b - a) * .3, r - .01, W - .34)); s.bar(M_.sail(ROPE), pt(a, r, .75), pt(b, r, .75), .03, .03, 3); if (i % 4 === 2) windowAt(s, f, m, (R + .04) * Math.cos((b - a) / 2), 1.05, .27, accent); }
    const K = Array.from({ length: 10 }, (_, i) => pt(i * TAU / 10, .6, T + .03)); s.bend(wood, K, .1, 5, true); s.lathe(M_.light(WARM, .45), [[.55, T], [.3, T + .2], [0, T + .26]], 8); for (let i = 0; i < 2; i++) f.bend(wood, [pt(i * TAU / 4, .56, T + .05), pt(i * TAU / 4, .28, T + .27), pt(i * TAU / 4, -.28, T + .27), pt(i * TAU / 4, -.56, T + .05)], .035, 4);
    porch(W, o.accent2); const leaf = frame(dx + .06, 0, dz + .06, 1.05); s.at(dx + .1, 0, dz + .1, -1.0); s.box(acc2, dx * .95, W - .5, .07, dx * .48, W / 2 - .2, 0, .02); f.box(cream, dx * .55, W * .3, .09, dx * .48, W * .28, 0, 0); f.box(cream, dx * .55, W * .26, .09, dx * .48, W * .6, 0, 0); s.at(); void leaf;
  } else {   // the cabin dome: ribs of cloth over bent poles, a pale stripe over the top, a little porch
    const n = 11, A = seams(half, n), r = y => R * Math.sqrt(Math.sqrt(Math.max(0, 1 - (y / T) ** 2))), Y = [0, .35, 1.15, 1.8, 2.05, T * .93, T], pole = M_.paint(accent); skin(s, A, Y.map((y, i) => [i === 6 ? .02 : r(y), y]), (i, j) => i === n && j < 4 ? 0 : j === 0 ? tone : i % 2 ? tone : body);
    for (let i = 0; i <= n; i++) if (i % 2 === 0 || i === n) s.bend(pole, Y.map((y, k) => pt(A[i], (k === 6 ? .1 : r(y)) + .02, y + .02)), .05, 4); s.lathe(pole, [[.3, T - .03], [.22, T + .1], [0, T + .15]], 6); for (const i of [2, 4, 6, 8]) { const a = (A[i] + A[i + 1]) / 2, k = Math.cos((A[1] - A[0]) / 2); if (i % 4 === 2) { const F0 = frame(Math.sin(a) * (r(.6) * k + .03), 0, Math.cos(a) * (r(.6) * k + .03), a); window_(s, f, F0, 0, .82, .27, accent); } guy(f, pt(A[i], r(1.8), 1.8), pt(A[i], R + .95, 0)); }
    const z1 = dz + .95, y1 = 2.0; for (const e of [-1, 1]) { const q2 = [[e * (dx + .12), 1.72, dz - .5], [0, 2.32, dz - .5], [0, 2.26, z1], [e * (dx + .22), 1.62, z1]]; s.quad(tone, ...(e > 0 ? q2.reverse() : q2)); s.bar(wood, [e * (dx + .2), 0, z1 - .06], [e * (dx + .2), 1.66, z1 - .06], .055, .05, 5); f.tri(cream, ...(e > 0 ? [[0, 2.26, z1], [e * (dx + .22) * .5, 1.66, z1 + .01], [e * (dx + .22), 1.62, z1]] : [[e * (dx + .22), 1.62, z1], [e * (dx + .22) * .5, 1.66, z1 + .01], [0, 2.26, z1]])); guy(f, [e * (dx + .2), 1.62, z1], [e * (dx + .7), 0, z1 + .8]); } void y1; f.bar(wood, [dx + .2, 1.6, z1 - .06], [dx + .52, 1.72, z1 - .06], .03, .03, 4); lantern(f, [dx + .5, 1.72, z1 - .06], .9);
  }
  if (!low()) rug(f, 0, dz + .75, 1.35, .8, 0, accent, 0xfbeed2, mixHex(accent, 0x301028, .5));
  finish(s, f, shell);
}
function finish(s, f, into) { shell(s, into); if (f.B.size) { const k = f.build(new THREE.Group(), false); k.userData.lod = 'small'; into.add(k); } if (f.wind) into.add(windMesh(f.wind)); }
// the Moroccan tent: tents.js draws the patterned walls, this is everything else
export function moroccan(o, shell) {
  const s = new Shape(), f = new Shape(), { hw, hd, wallH: W, peak: T, color, door: D } = o, a = M_.cloth(color), b = M_.cloth(mixHex(color, 0xf6d9a0, .8)), gold = M_.paint(0xe0a83a), wood = M_.wood(DARK), X = hw + .32, Z = hd + .34, yE = W - .14, n = 10;
  for (const e of [-1, 1]) s.sheet(null, n, 3, (u, v) => { const t = v, z = Z * (1 - t); return [(u * 2 - 1) * X * e, yE + (T - yE) * t - Math.sin(t * Math.PI) * .14, z * e]; }, i => i % 2 ? b : a);
  for (const e of [-1, 1]) { const F = frame(e * hw, 0, 0, e * TAU / 4); s.poly(a, F, [[-hd, W], [hd, W], [0, T - .06]]); f.disc(gold, F, 0, W + .45, .26, .02, 8); f.disc(M_.light(WARM, .45), F, 0, W + .45, .17, .03, 8); }
  s.bar(gold, [-X - .1, T + .02, 0], [X + .1, T + .02, 0], .07, .07, 4, 2); for (const e of [-1, 1]) { s.lathe(gold, [[.09, 0], [.17, .16], [.05, .32], [0, .62]], 6, e * X, T + .04, 0, false); s.bar(gold, [-X, yE, e * Z], [X, yE, e * Z], .06, .06, 4); const m = 14; for (let i = 0; i < m; i++) { const x0 = -X + i * 2 * X / m, x1 = x0 + 2 * X / m; if (e > 0 && Math.abs(x0 + x1) < D) continue;   // none over the way in
    const P = [[x0, yE, e * Z], [(x0 + x1) / 2, yE - .34, e * Z], [x1, yE, e * Z]]; f.tri(i % 2 ? b : a, ...(e > 0 ? P : P.reverse())); } }
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [-D / 2, hd], [D / 2, hd]]) { s.bar(wood, [x, 0, z], [x, W, z], .085, .075, 5); if (Math.abs(x) === hw) { guy(f, [x, W - .1, z], [x * 1.32, 0, z * 1.4]); f.ball(gold, .1, .1, .1, x, W + .03, z, 0); } } for (const e of [-1, 1]) s.bar(wood, [e * hw * .5, 0, 0], [e * hw * .5, T, 0], .07, .06, 6);
  const K = Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI, k = i === 4 ? .12 : 0; return [Math.cos(t) * D / 2, W - .62 + Math.sin(t) * .5 + k, hd + .05]; }); s.bend(gold, K, .08, 4); for (const e of [-1, 1]) { s.poly(b, frame(0, 0, hd + .03), e > 0 ? [[D / 2, W - .62], [D / 2, W], [0, W], [.35, W - .13], [.66, W - .3]] : [[-D / 2, W - .62], [-.66, W - .3], [-.35, W - .13], [0, W], [-D / 2, W]]); const P = [[e * D / 2, .04, hd + .08], [e * (D / 2 - .34), .04, hd + .3], [e * (D / 2 - .14), 1.0, hd + .22], [e * D / 2, 1.0, hd + .08]], Q = [[e * D / 2, 1.0, hd + .08], [e * (D / 2 - .14), 1.0, hd + .22], [e * .46, W - .16, hd + .08], [e * D / 2, W - .45, hd + .08]]; for (const q2 of [P, Q]) s.quad(a, ...(e > 0 ? q2.reverse() : q2)); lantern(f, [e * (D / 2 + .3), W - .28, hd + .34], 1.1); }
  if (!low()) rug(f, 0, hd + .9, 1.7, 1.1, 0, color, 0xf2e0b8, 0xe0a83a); finish(s, f, shell);
}

// ---------------------------------------------------------------- street furniture
// the lamp post: a stout foot, a bent arm, a glass lantern (dyn: game.js hangs a lamp of its own there, and lights it)
function lampPost({ dyn }) {
  const wood = M_.wood(0x7a5236), m = M_.metal(0x4a3a34), g = new THREE.Group(), s = new Shape();
  s.lathe(wood, [[.24, 0], [.24, .28], [.14, .42]], 6); s.bar(wood, [0, .3, 0], [0, 3.3, 0], .11, .075, 6); s.bend(wood, [[0, 3.1, 0], [.06, 3.46, 0], [.4, 3.56, 0], [.8, 3.44, 0]], [.075, .075, .065, .05], 5);
  const c = M_.paint(0xd7563a); s.bar(c, [0, 1.5, 0], [0, 1.72, 0], .112, .108, 6); s.bar(M_.paint(0xffc04a), [0, 1.72, 0], [0, 1.82, 0], .106, .104, 6);
  s.lathe(m, [[.27, 3.24], [.19, 3.32], [.04, 3.46]], 6, .8); s.lathe(m, [[0, 2.82], [.2, 2.82], [.17, 2.9], [0, 2.9]], 6, .8); if (!dyn) s.lathe(M_.light(WARM), [[.13, 2.9], [.18, 3.06], [.2, 3.25]], 6, .8, 0, 0, false); else for (let i = 0; i < 4; i++) { const a = (i + .5) * TAU / 4; s.bar(m, [.8 + Math.cos(a) * .17, 2.88, Math.sin(a) * .17], [.8 + Math.cos(a) * .19, 3.26, Math.sin(a) * .19], .018, .018, 3); }
  return s.build(g);
}
const SEATS = [0x2f7fd6, 0x2f7fd6, 0x18a7a0, 0xe0577a];
function potty() {
  const h = next(), c = of(h, SEATS), p = M_.paint(c), pale = M_.paint(mixHex(c, 0xffffff, .45)), white = M_.paint(0xf7f1e4), dk = M_.paint(mixHex(c, 0x1a1030, .45));
  return two((s, f) => {
    s.box(dk, 1.42, .2, 1.42, 0, .1, 0, .05); s.box(p, 1.3, 2.05, 1.3, 0, 1.2, 0, .12); s.lathe(white, [[1.0, 2.2], [.98, 2.32], [.62, 2.52], [0, 2.58]], 4, 0, 0, 0, true, TAU / 8, TAU / 8 + TAU); s.bar(white, [-.42, 2.2, -.42], [-.42, 2.98, -.42], .07, .07, 6, 1);
    const F = frame(0, 0, .65); s.rect(pale, F, -.48, .26, .48, 2.02, .02); for (const y of [.42, 1.12]) f.rect(p, F, -.38, y, .38, y + .56, .03);
    f.poly(white, F, Array.from({ length: 9 }, (_, i) => { const a = -1.9 + i / 8 * 3.8; return [Math.cos(a) * .15 - .02, 1.84 + Math.sin(a) * .15]; }), .035); f.disc(pale, F, -.07, 1.86, .115, .042, 8); f.box(M_.metal(0xd8dce0), .05, .2, .06, .38, 1.1, .7); f.disc(M_.light(h() < .7 ? 0x2ee59d : 0xff3b4e, 1), F, .36, 1.36, .04, .035, 5);
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const S = frame(e * .65, 0, 0, e * TAU / 4); f.rect(dk, S, -.36, 1.72 + i * .11, .36, 1.78 + i * .11, .012); }
  });
}
// a wooden ramp from (0, 0) to (len, h): boards across the way, open timber below, a painted edge, a lip of light
function ramp({ len, h, w, c }) {
  const n = Math.max(6, Math.min(26, Math.round(len / .8))), Y = u => h * Math.pow(u / len, 1.25), a = M_.wood(0xd0a468), b = M_.wood(0xb98a50), d = M_.wood(0x8a5f38), k = rng(hash(len, h, w)), e1 = M_.paint(of(k, BRIGHT)), e2 = M_.paint(0xfbeed2), X = w / 2;
  return two((s, f) => {
    for (let i = 0; i < n; i++) { const z0 = len * i / n, z1 = len * (i + 1) / n - .03, y0 = Y(z0), y1 = Y(z1), m = i % 2 ? a : b; s.quad(m, [-X, y0, z0], [-X, y1, z1], [X, y1, z1], [X, y0, z0]); s.quad(d, [X, y0 - .1, z0], [X, y1 - .1, z1], [-X, y1 - .1, z1], [-X, y0 - .1, z0]); if (i % 2) for (const e of [-1, 1]) { const q = [[e * X, y0, z0], [e * X, y1, z1], [e * X, y1 - .22, z1], [e * X, y0 - .22, z0]]; s.quad(e1, ...(e > 0 ? q.reverse() : q)); } else for (const e of [-1, 1]) { const q = [[e * X, y0, z0], [e * X, y1, z1], [e * X, y1 - .22, z1], [e * X, y0 - .22, z0]]; s.quad(e2, ...(e > 0 ? q.reverse() : q)); } }
    const u = Math.max(2, Math.round(len / 2.6)), t = Math.min(.14, .07 + h * .01); for (const e of [-1, 1]) { const x = e * (X - t); s.bar(d, [x, t, 0], [x, t, len], t, t, 4); let P = null; for (let i = 1; i <= u; i++) { const z = len * i / u - t, y = Y(z) - .1; s.bar(d, [x, 0, z], [x, y, z], t, t, 4); const q = [x, y, z], g = [x, .1, z]; if (P) s.bar(d, i % 2 ? P.g : P.q, i % 2 ? q : g, t * .75, t * .75, 4); P = { q, g }; } }
    const z = len - t; if (h > 1.8) { s.bar(d, [-X, .1, z], [X, h - .2, z], t, t, 4); s.bar(d, [X, .1, z], [-X, h - .2, z], t, t, 4); } s.bar(d, [-X, h - .16, z], [X, h - .16, z], t, t, 4);
    s.bar(M_.light(c, .9), [-X, h + .04, len - .05], [X, h + .04, len - .05], .06, .06, 4, 2); if (h > 3) for (const e of [-1, 1]) { f.bar(d, [e * X, h - .2, len - .1], [e * X, h + 1.5, len - .1], .07, .05, 5); pennant(f, [e * X, h + 1.5, len - .1], .8, .5, e1.color.getHex(), -.6); }
  });
}
function post() { const s = new Shape(); s.bar(M_.wood(0x7a5a3c), [0, 0, 0], [.03, 1.42, 0], .1, .075, 5, 1); s.bar(M_.paint(0xff7a2e), [.02, 1.12, 0], [.025, 1.26, 0], .1, .095, 5); return s.build(); }

// a burn barrel on bricks, hearts of glow cut in its side (the flames are the game's own)
function barrel() {
  const h = next(), c = of(h, DEEP); return two((s, f) => {
    s.lathe(M_.paint(c), [[.4, .1], [.47, .3], [.47, .78], [.42, .95]], 10, 0, 0, 0, false); s.lathe(M_.light(0xff7a2e, .8), [[.41, .9], [0, .92]], 10); for (const y of [.3, .74]) s.lathe(M_.metal(0x4a3a34), [[.47, 0], [.51, .03], [.47, .07]], 10, 0, y, 0);
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; f.disc(M_.light(0xffa03a, .9), frame(Math.sin(a) * .465, 0, Math.cos(a) * .465, a), 0, .56, .08, .012, 6, .11); } for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .4; f.box(M_.paint(0xb5653a), .26, .14, .2, Math.sin(a) * .36, .07, Math.cos(a) * .36, .02, a); }
  });
}
const KINDS = { barrel, hexayurt, tent, dome, shade, flag, lampPost, potty, post, ramp, car: o => CAR.make(o.type, o) };
export function make(kind, o) { return OLD || !H || !KINDS[kind] ? null : KINDS[kind](o || {}); }
