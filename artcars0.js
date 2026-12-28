// artcars0.js — the four first art cars of the city, rebuilt by hand: Disco Fish, the Dust Galleon, Neon Snail, Octopus Rex.
// game.js calls buildFirstCar(type, { lasers }) from buildArtCar(). Same decks, seats, dancers, flame horns and light colours as ever.
// No random numbers here: the city is seeded, so nothing in this file may draw from it.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { chassis, finishCar, put, quiet, rbox, slab, curvy, hornTube, puffy, star, ell, tiles, barrelFn, ballFn, garland, lathe, grp, PT, WD, CL, MT, CHROME, BRASS, lampBall, railing, artNeon as neon } from './artkit.js?v=3';

const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), CYL = new THREE.CylinderGeometry(1, 1, 1, 18), BALL = new THREE.SphereGeometry(1, 16, 12);
const post = (g, m, x, y, z, h, r = .06) => put(CYL, m, g, x, y + h / 2, z).scale.set(r, h, r);
// a pair of speakers behind the driver: rounded boxes, a grinning pair of cones
function speakers(g, y, z, paint, ring) {
  for (const s of [-1, 1]) { put(rbox(.92, 1.42, .92, .14), PT(paint), g, s * 1.6, y + .71, z); for (const [dy, r] of [[.42, .24], [.98, .34]]) for (const e of [-1, 1]) { put(new THREE.TorusGeometry(r, .055, 7, 20), neon(ring, .8), g, s * 1.6, y + dy, z + e * .47); put(lathe([[r * .95, .02], [r * .5, -.06], [r * .32, -.02], [0, .05]].reverse(), 16).rotateX(e * PI / 2), PT(0x241a30), g, s * 1.6, y + dy, z + e * .465); } }
}
// big friendly eyes: white, pupil, a spark of light, a heavy lid
function eye(p, x, y, z, r, yaw, lid, k = .32) {
  const e = grp(p, x, y, z); e.rotation.y = yaw; put(BALL, PT(0xfff8ea), e).scale.setScalar(r); put(BALL, PT(0x1c1426), e, 0, 0, r * .62).scale.set(r * .56, r * .62, r * .46); quiet(put(BALL, neon(0xffffff, .7), e, r * .2, r * .24, r * 1.0)).scale.setScalar(r * .13);
  put(new THREE.SphereGeometry(r * 1.09, 18, 8, 0, TAU, 0, PI * k), PT(lid), e, 0, 0, 0, .42); return e;
}

// ============================================================ Disco Fish: a carp dressed in mirrors for a party in 1977
function buildFish(o) {
  const { g, wheels, Rw, glowM } = chassis({ len: 10, frameW: 2.6, R: .85, axles: [3.5, -3.5], halfW: 1.75, glow: 0x46f1ff, hub: 0xff4fa8, paint: 0x1b3f7a }), deck = 6.35, chrome = CHROME(), gold = BRASS();
  const prof = v => Math.pow(Math.sin(PI * (.045 + .87 * v)), .72), sect = v => ({ y: 3.72 + .25 * Math.sin(v * PI), w: .25 + 2.0 * prof(v), h: .35 + 1.8 * prof(v), k: .94 }), fn = barrelFn(sect, -4.7, 5.1);
  put(new THREE.SphereGeometry(1, 18, 12), PT(0x123a6a), g, 0, 3.85, .2).scale.set(1.9, 1.8, 4.6); put(BALL, PT(0x1a5a8a), g, 0, 3.82, 3.4).scale.set(1.46, 1.44, 1.8);
  // three saddles hold him up: he says he floats
  for (const z of [-2.1, .5, 2.9]) { put(hornTube([[-1.75, 2.75, z], [-1.25, 1.85, z], [0, 1.5, z], [1.25, 1.85, z], [1.75, 2.75, z]], .16, 20, 8, false), gold, g); put(rbox(1.5, .6, .34, .1), PT(0x2a2050), g, 0, 1.25, z); }
  // scales: polished plates, sea green on the back to violet on the flanks, cream below, and every seventh one a real mirror
  const back = [0x18b0c8, 0x2a8ee0, 0x5a6cf0, 0x8a5cf0].map(c => MT(c, .16)), mirror = MT(0xf2f6ff, .06), belly = PT(0xffe6c0);
  for (const [geo, i, j] of tiles(fn, 14, 15, { gap: .03, lift: .07, puff: .07, seg: 2, stagger: true })) { const up = Math.sin(-PI / 2 + (i + .5) / 14 * TAU); put(geo, up < -.55 ? belly : (i * 5 + j * 3) % 7 === 0 ? mirror : back[Math.min(3, Math.floor((1 - up) * 1.7))], g); }
  // the hoops: neon rubbed smooth by a thousand hugs
  for (let i = 0; i < 6; i++) { const v = .17 + i * .125, pts = []; for (let k = 0; k < 26; k++) { const q = V(); fn(k / 26, v, q); const s = sect(v); q.x *= 1.075; q.y = s.y + (q.y - s.y) * 1.075; pts.push(q); } quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 44, .075, 6, true), neon(i % 2 ? 0x46f1ff : 0xff4fa8, i % 2 ? .55 : .85), g)); }
  // the face: mirror-ball eyes under blue eyeshadow, and lips that never stopped singing
  for (const s of [-1, 1]) { eye(g, s * 1.42, 4.55, 3.75, .62, s * .62, 0x7a4cf0, .36); put(puffy(.3, .02, 1, 12, 8), PT(0xff8ac0), g, s * 1.75, 3.45, 3.7).scale.set(.5, .7, 1); }
  put(new THREE.TorusGeometry(.62, .25, 10, 24), PT(0xff4f86), g, 0, 3.42, 5.02).scale.set(1.15, .72, 1); put(BALL, PT(0x4a1230), g, 0, 3.42, 4.95).scale.set(.62, .34, .2); quiet(put(new THREE.TorusGeometry(.62, .05, 6, 24), neon(0xff4fa8, 1), g, 0, 3.42, 5.24)).scale.set(1.15, .72, 1);
  // fins: gold ribs, stained glass between them
  const rib = (p, pts) => put(hornTube(pts, [.09, .04], 8, 6), gold, p), fin = (p, L, c) => { put(slab(curvy(L, 34), .16, .06), PT(c), p); };
  const side = [-1, 1].map(s => { const f = grp(g, s * 2.05, 3.3, 1.4); f.rotation.set(0, s > 0 ? .5 : PI - .5, 0); fin(f, [[0, .35], [.9, .75], [1.7, .35], [1.55, -.35], [.8, -.75], [0, -.35]], 0xff8f3a); for (const a of [-.35, 0, .35]) rib(f, [[.05, a * .7, .1], [.8, a * 1.3, .12], [1.5, a * 1.5, .08]]); return { f, s }; });
  { const d = grp(g, 0, 5.2, -3.0); d.rotation.y = PI / 2; fin(d, [[-1.1, -.2], [-.8, .95], [.0, 1.25], [.55, .7], [1.1, .05], [.6, -.45]], 0xff6b3a); for (const a of [-.7, -.2, .3]) rib(d, [[a, -.1, .1], [a - .1, .55, .11], [a - .2, .95 - Math.abs(a + .3) * .3, .08]]); }
  const tail = grp(g, 0, 3.95, -4.55); { const t = grp(tail); t.rotation.y = PI / 2; fin(t, [[-.1, .4], [.9, 1.0], [2.0, 2.3], [2.35, 1.6], [1.75, .2], [2.2, -1.2], [1.85, -1.9], [.9, -.9], [-.1, -.4]], 0xff8f3a); for (const y of [2.0, 1.1, -.9, -1.6]) rib(t, [[.1, y * .1, .1], [.95, y * .42, .12], [1.95, y * .92, .08]]); quiet(put(new THREE.TorusGeometry(.42, .07, 6, 20), neon(0x46f1ff, 1), tail, 0, 0, .1)); }
  // the dance floor he carries, on six brass poles
  put(rbox(3.7, .24, 4.7, .1), PT(0x2a2050), g, 0, deck - .13, -.6); for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) put(rbox(.66, .05, .7, .03), PT((i + j) % 2 ? 0xff5fa8 : 0x35c8d8), g, -1.4 + i * .7, deck - .01, -2.42 + j * .74);
  for (const x of [-1.55, 1.55]) for (const z of [-2.6, -.6, 1.4]) put(CYL, gold, g, x, deck - .75, z).scale.set(.09, 1.3, .09);
  railing(g, [[-1.75, 1.6], [-1.75, -2.85], [1.75, -2.85], [1.75, 1.6]], deck, .72, chrome, neon(0x46f1ff, .5)); speakers(g, deck, -.2, 0x5a3cc0, 0xffd23f);
  // the ball, on a gantry
  const ball = grp(g, 0, 8.05, -.6); put(BALL, MT(0x8a9ac0, .2), ball).scale.setScalar(.84); for (const [geo] of tiles(ballFn(.88, .88, .88), 16, 9, { gap: .05, lift: .03, puff: 0, seg: 1 })) put(geo, mirror, ball);
  put(hornTube([[-1.72, deck, -.6], [-1.6, 9.0, -.6], [0, 9.55, -.6], [1.6, 9.0, -.6], [1.72, deck, -.6]], .09, 26, 8, false), gold, g); post(g, gold, 0, 8.85, -.6, .7, .035);
  { const q = garland([-1.66, 8.6, -.6], [0, 6.15, 4.0], .5, 8), q2 = garland([1.66, 8.6, -.6], [0, 6.15, 4.0], .5, 8); for (const w of [q, q2]) { put(w.wire, PT(0x2a2050), g); w.bulbs.forEach((b, i) => lampBall(g, [0xffd23f, 0xff4fa8, 0x46f1ff][i % 3], .1, b.x, b.y - .08, b.z, 1.1)); } }
  return finishCar('fish', g, { deck, seat: [0, deck, 1.2], dancers: [[-1, deck, -1.8], [1.1, deck, -2.2], [0, deck, -.8]], poofers: [[-1.3, deck, -2.4], [1.3, deck, -2.4]], spotColor: 0x46f1ff, wheels, Rw, glowM, len: 11, height: 9.6, lasers: o.lasers,
    lights: [[0, 7.1, 1.6, 0xffe0f0, .9], [2.8, 4.2, 2, 0x9fdcff, 1.6], [-2.8, 4.2, 2, 0x9fdcff, 1.6], [2.8, 3.8, -2, 0xff7ac0, 2], [-2.8, 3.8, -2, 0xff7ac0, 2], [0, 4, 6.6, 0xffc0dc, 2.2]],
    update(dt, t, ctx, night, sp) { tail.rotation.y = (.3 + Math.min(.2, sp * .02)) * Math.sin(t * 2.6); ball.rotation.y += dt * 1.2; for (const { f, s } of side) f.rotation.z = s * .22 * Math.sin(t * 2.1 + .6); } });
}

// ============================================================ the Dust Galleon: she has never seen the sea and speaks of nothing else
function buildGalleon() {
  const { g, wheels, Rw, glowM } = chassis({ len: 12, frameW: 2.6, R: .85, axles: [4.0, -.2, -4.2], halfW: 2.0, glow: 0xff4fa8, hub: 0xffd23f, paint: 0x5a2f4a }), deck = 4.15, gold = BRASS(), dark = WD(0x4a2a24), plank = [0xa8623a, 0x96542f, 0xb87244].map(WD);
  const hw = v => 2.5 * (.86 + .14 * Math.min(1, v * 5)) * (1 - Math.pow(Math.max(0, (v - .56) / .44), 2.3) * .97), top = v => 4.5 + .75 * Math.pow(Math.max(0, (v - .6) / .4), 1.8) + .5 * Math.pow(Math.max(0, .22 - v) / .22, 1.5);
  const hull = (u, v, q) => { const a = PI + u * PI, w = hw(v), t = top(v), d = (t - 1.55 - .8 * Math.pow(Math.max(0, (v - .7) / .3), 2)); return q.set(Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .62) * w, t + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), .8) * d, -5.7 + 13.6 * v); };
  for (const [geo, i, j] of tiles(hull, 14, 7, { gap: .018, lift: .07, puff: .035, seg: 3 })) put(geo, i === 1 || i === 12 ? PT(0x2f9a94) : i === 0 || i === 13 ? PT(0xf0b440) : plank[(i * 2 + j) % 3], g);
  for (const s of [-1, 1]) { const rim = []; for (let i = 0; i <= 16; i++) { const v = i / 16; rim.push(V(s * hw(v), top(v) + .05, -5.7 + 13.6 * v)); } put(hornTube(rim, .13, 34, 8), gold, g); quiet(put(hornTube(rim.map(p => V(p.x * 1.03 + s * .06, p.y - .24, p.z)), .055, 34, 6), neon(0xff4fa8, 1), g));
    // gunports: no cannons, only cats
    for (let k = 0; k < 4; k++) { const v = .16 + k * .135, p = grp(g, s * (hw(v) + .02), 3.12, -5.7 + 13.6 * v); p.rotation.y = s * PI / 2; put(rbox(.86, .86, .16, .1), gold, p); quiet(put(rbox(.62, .62, .1, .06), neon(0xffb35a, .75), p, 0, 0, .06)); put(slab(curvy([[-.24, -.3], [-.24, .02], [-.2, .24], [-.08, .1], [.08, .1], [.2, .24], [.24, .02], [.24, -.3]], 26), .06, .02), PT(0x2a1830), p, 0, 0, .13); put(rbox(.9, .12, .5, .05), PT(0xd8553a), p, 0, .52, .2, .5); } }
  // dust waves break against her sides
  for (const s of [-1, 1]) for (const [c, x, y, k] of [[0x2f9ab0, 2.42, 1.15, 0], [0x9fe0dc, 2.6, .92, .5]]) { const w = []; for (let i = 0; i <= 36; i++) { const z = -5.6 + i * .3, f = (z * .62 + k) % 1 < 0 ? (z * .62 + k) % 1 + 1 : (z * .62 + k) % 1; w.push([z, .62 * Math.pow(Math.sin(f * PI), .7) * (1 - .35 * f)]); } w.push([5.2, -.45], [-5.6, -.45]); put(slab(w, .12, .04), PT(c), g, s * x, y, 0, 0, -PI / 2, 0); }
  // deck, and a lit cabin at the stern with a crooked window for every captain she has outlived
  for (let i = 0; i < 9; i++) put(rbox(.48, .1, 9.6 - Math.max(0, Math.abs(i - 4) - 2) * 1.0, .03), WD(i % 2 ? 0xd8a468 : 0xc89256), g, -2.0 + i * .5, deck - .06, -.7 - Math.max(0, Math.abs(i - 4) - 2) * .4);
  { const c = grp(g, 0, 0, -5.75); put(rbox(4.5, 2.6, .5, .16), PT(0x7a3a4a), c, 0, 4.0, 0); put(rbox(4.9, .3, .9, .12), gold, c, 0, 5.4, 0); put(slab(curvy([[-2.4, 0], [-1.6, .5], [-.8, .4], [0, 1.0], [.8, .4], [1.6, .5], [2.4, 0]], 40), .3, .09), PT(0xf0b440), c, 0, 5.45, 0); put(slab(star(5, .34, .16), .16, .05), neon(0xffd23f, 1), c, 0, 5.95, -.2);
    [[-1.45, .06], [-.5, -.05], [.5, .07], [1.45, -.04]].forEach(([x, r]) => { const w = grp(c, x, 4.05, -.24); w.rotation.z = r; put(slab(curvy([[-.36, -.6], [.36, -.6], [.38, .25], [0, .68], [-.38, .25]], 26), .16, .05), gold, w); quiet(put(slab(curvy([[-.25, -.48], [.25, -.48], [.27, .2], [0, .52], [-.27, .2]], 26), .08, .02), neon(0xffc873, .9), w, 0, 0, -.08)); put(rbox(.05, 1.0, .05, .02), gold, w, 0, 0, -.14); put(rbox(.6, .05, .05, .02), gold, w, 0, -.05, -.14); });
    for (const s of [-1, 1]) { put(hornTube([[s * 2.3, 5.4, 0], [s * 2.6, 6.0, -.3], [s * 2.5, 6.4, -.6]], .06, 8, 6), gold, c); lampBall(c, 0xffb35a, .24, s * 2.5, 6.25, -.62, 1.1); } }
  // figurehead: a pelican in gold leaf with a lantern in its beak, for looking for the sea at night
  { const f = grp(g, 0, 5.15, 7.7), gp = PT(0xffc23a); put(puffy(.62, .02, 3, 18, 12), gp, f, 0, .1, .1, .5).scale.set(.85, 1.15, .85); put(hornTube([[0, .5, .1], [0, 1.15, -.1], [0, 1.6, .25], [0, 1.72, .6]], [.3, .24], 14, 9), gp, f); put(puffy(.36, .02, 1, 16, 11), gp, f, 0, 1.78, .72); put(hornTube([[0, 1.78, .95], [0, 1.7, 1.6], [0, 1.6, 2.2]], [.17, .06], 8, 8), PT(0xff8f3a), f); put(hornTube([[0, 1.62, .95], [0, 1.2, 1.45], [0, 1.5, 2.1]], [.2, .05], 10, 8), PT(0xffa850), f); quiet(put(BALL, neon(0xffd27a, 1), f, 0, 1.52, 1.5)).scale.set(.18, .2, .3);
    for (const s of [-1, 1]) { put(BALL, PT(0x2a1830), f, s * .26, 1.88, .92).scale.setScalar(.075); put(slab(curvy([[0, .3], [.9, .75], [1.5, .3], [1.0, -.1], [.4, -.35]], 26), .16, .06), gp, f, s * .4, .2, -.2, 0, s > 0 ? .9 : PI - .9, .2); } }
  // the mast: patched sails with the wind permanently in them
  post(g, WD(0x7a4a30), 0, deck, 0, 12.6, .2); quiet(put(CYL, neon(0xffd23f, 1), g, 0, 10.6, .24)).scale.set(.045, 11.6, .045); for (const [y, w] of [[13.2, 5.9], [8.85, 5.9], [17.0, 4.4], [13.7, 4.4]]) { put(CYL, WD(0x7a4a30), g, 0, y, .1, 0, 0, PI / 2).scale.set(.1, w, .1); for (const s of [-1, 1]) put(BALL, gold, g, s * w / 2, y, .1).scale.setScalar(.16); }
  const sailC = [0xfff0d2, 0xff7a5a, 0xfff0d2, 0x35b0a8], sails = [[5.5, 4.2, 11.0, 5], [4.0, 3.1, 15.35, 4]].map(([w, h, y, n], q) => { const s = grp(g, 0, y, .16); for (let i = 0; i < n; i++) { const geo = new THREE.PlaneGeometry(w / n * .97, h, 3, 8), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k) - w / 2 + w / n * (i + .5), yy = p.getY(k); p.setXYZ(k, x, yy - .12 * Math.pow(Math.abs(x) / w * 2, 2) * (yy < 0 ? -1 : 0), 1.0 * Math.cos(x / w * PI * .92) * Math.cos(yy / h * PI * .92)); } geo.computeVertexNormals(); const back = geo.clone(); { const ix = back.index; for (let k = 0; k < ix.count; k += 3) { const a = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, a); } back.translate(0, 0, -.02); back.computeVertexNormals(); } for (const G of [geo, back]) put(G, CL(sailC[(i + q) % 4]), s); }
    put(rbox(.7, .7, .05, .02), CL(0x9b6bff), s, w * .2, -h * .16, .86, .1, .25, .14); return s; });
  put(slab(curvy([[-1.05, 0], [0, .15], [1.05, 0], [.55, -.3], [.7, -.85], [0, -.62], [-.7, -.85], [-.55, -.3]], 30), .1, .03), PT(0x2a1830), sails[0], 0, .55, 1.06);   // a moustache instead of a skull
  { const nest = grp(g, 0, 13.45, 0); put(lathe([[.5, 0], [.72, .1], [.86, .7], [.78, .72], [.62, .14]], 20), plank[0], nest, 0, 0, -.55); quiet(put(new THREE.TorusGeometry(.84, .05, 6, 22).rotateX(PI / 2), neon(0xff4fa8, 1), nest, 0, .72, -.55)); }
  const flag = grp(g, 0, 16.4, 0); put(slab(curvy([[0, .28], [.7, .4], [1.3, .16], [1.9, .3], [1.6, 0], [1.9, -.26], [1.2, -.3], [.6, -.18], [0, -.28]], 30), .07, .02), PT(0xff4fa8), flag, .1, 0, 0);
  for (const s of [-1, 1]) for (const [z, y] of [[5.4, 13.0], [-5.2, 13.0]]) { const q = garland([0, y, 0], [s * 1.6, 5.3, z], .5, 11); put(q.wire, dark, g); q.bulbs.forEach((b, i) => lampBall(g, i % 2 ? 0xffd27a : 0xff8fc4, .11, b.x, b.y - .1, b.z, 1.1)); }
  // the wheel, and speakers built like sea chests
  { const h = grp(g, 0, deck + 1.0, 4.7); post(g, dark, 0, deck, 4.7, 1, .12); put(new THREE.TorusGeometry(.5, .07, 7, 22), gold, h, 0, .1, -.1); for (let i = 0; i < 4; i++) put(CYL, gold, h, 0, .1, -.1, 0, 0, i * PI / 4).scale.set(.035, 1.4, .035); } speakers(g, deck, 2.4, 0x8a4a34, 0xffb35a);
  return finishCar('galleon', g, { deck, seat: [0, deck, 3.8], dancers: [[-1.4, deck, -2], [1.3, deck, -3.4], [0, deck, 0], [1.5, deck, 1.5]], poofers: [[-1.9, 4.2, -4.9], [1.9, 4.2, -4.9]], spotColor: 0xff4fa8, wheels, Rw, glowM, len: 14, height: 17,
    lights: [[0, 5.6, 1.5, 0xffc873, 3], [0, 5.4, -3, 0xffc873, 3], [3.6, 2.8, 2, 0xff8fc4, 3], [-3.6, 2.8, 2, 0xff8fc4, 3], [3.6, 2.8, -3, 0xff8fc4, 3], [-3.6, 2.8, -3, 0xff8fc4, 3], [0, 6.2, 9.6, 0xffd27a, 3], [0, 4.4, -7.4, 0xffc873, 3], [0, 10.5, 3.6, 0xffc99a, 9], [0, 15.2, 3, 0xffc99a, 6], [0, 11, -3.2, 0xffa0c8, 7], [4, .9, 0, 0x9fe8f0, 3], [-4, .9, 0, 0x9fe8f0, 3]],
    update(dt, t) { sails.forEach((s, i) => { s.scale.z = 1 + .12 * Math.sin(t * 1.1 + i); }); flag.rotation.y = .5 + .35 * Math.sin(t * 1.9); } });
}

// ============================================================ Neon Snail: fastest snail on the playa, by default
function buildSnail() {
  const { g, wheels, Rw, glowM } = chassis({ len: 9, frameW: 2.5, R: .75, axles: [3.2, -3.2], halfW: 1.7, glow: 0xb4ff39, hub: 0xff4fa8, paint: 0x2f7a4a }), deck = 3, skin = PT(0x74cc5a), skinD = PT(0x4aa858), belly = PT(0xf4f0b0), gold = BRASS();
  const sect = v => { const n = Math.sin(PI * Math.min(1, .12 + v * 1.0) * .5); return { y: 1.75 + .1 * n, w: .15 + 1.75 * Math.pow(n, .8), h: .16 + .95 * n, k: .78 }; }, fn = barrelFn(sect, -6.4, 4.6);
  for (const [geo, i, j] of tiles(fn, 12, 11, { gap: .02, lift: .05, puff: .06, seg: 2, stagger: true })) { const up = Math.sin(-PI / 2 + (i + .5) / 12 * TAU); put(geo, up < -.4 ? belly : (i * 3 + j * 2) % 5 ? skin : skinD, g); } put(BALL, skinD, g, 0, 1.75, -.4).scale.set(1.6, .8, 4.6);
  // a frilly hem that glows, like wet neon on the ground
  for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 40; i++) { const v = i / 40, q = sect(v); p.push(V(s * (q.w + .1 + .1 * Math.sin(i * 1.9)), 1.2 + .09 * Math.cos(i * 1.9), -6.4 + 11 * v)); } quiet(put(hornTube(p, .1, 90, 6), neon(0xb4ff39, .5), g)); }
  // head: a long neck, a small smile, two eyes on stalks that look at whatever they like
  const head = grp(g, 0, 2.3, 4.6); put(hornTube([[0, -.6, -1.0], [0, .1, .1], [0, 1.0, .5], [0, 1.5, .75]], [1.05, .82], 16, 16), skin, head); put(puffy(1.05, .02, 2, 20, 14), skin, head, 0, 1.55, .85).scale.set(1.05, .92, 1); for (const s of [-1, 1]) { put(BALL, PT(0xff9ab8), head, s * .72, 1.35, 1.5).scale.set(.2, .15, .1); }
  put(hornTube([[-.45, 1.3, 1.68], [0, 1.1, 1.86], [.45, 1.3, 1.68]], .055, 12, 6), PT(0x1f4a34), head); put(hornTube([[0, -.35, .75], [0, .5, 1.25], [0, 1.0, 1.5]], [.5, .3], 8, 10), belly, head);
  const stalks = [-1, 1].map(s => { const k = grp(head, s * .5, 2.2, .75); put(hornTube([[0, -.2, 0], [s * .12, .55, .12], [s * .3, 1.25, .25]], [.17, .11], 10, 8), skin, k); const e = grp(k, s * .32, 1.5, .28); quiet(put(new THREE.TorusGeometry(.4, .07, 7, 22), neon(0xb4ff39, .6), e, 0, 0, -.06)); eye(e, 0, 0, 0, .4, s * .12, 0x4aa858, .3); return { k, s }; });
  // the shell: candy-striped, coiled by hand, every turn hung with little lamps
  const shell = grp(g, 0, 4.7, -1.5), N = 30, at = t => { const a = -.9 + t * TAU * 1.72, r = 2.5 * Math.exp(-t * 1.75); return V(0, Math.sin(a) * r, -Math.cos(a) * r); }, rad = t => 1.62 * Math.exp(-t * 1.62) + .1, C = [0xff8a34, 0xff5a94, 0xffc23a, 0xb04ac8].map(PT);
  for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1.06) / N, pts = [0, 1, 2, 3].map(k => at(t0 + (t1 - t0) * k / 3)); const ge = hornTube(pts, u => rad(t0 + (t1 - t0) * u) * (1 + .05 * Math.sin(u * PI)), 5, 18, false); const p = ge.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) * 1.12); ge.computeVertexNormals(); put(ge, C[i % 4], shell); if (i % 2 === 0) { const q = at(t0), r = rad(t0) * 1.12; for (const s of [-1, 1]) lampBall(shell, i % 4 ? 0xffe08a : 0xff6ab8, .06 + r * .085, s * (r + .02), q.y, q.z, 1.1); } }
  { const q = at(0), m = put(new THREE.TorusGeometry(rad(0), .2, 9, 30), gold, shell, 0, q.y, q.z, 0, 0, 0); const d = at(.02).sub(at(0)).normalize(); m.quaternion.setFromUnitVectors(V(0, 0, 1), d); m.scale.x = 1.12; const w = put(new THREE.CircleGeometry(rad(0) * .96, 28), neon(0xffb35a, .55), shell, 0, q.y, q.z); quiet(w).quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().negate()); w.scale.x = 1.12; }
  // the saddle deck
  put(rbox(3.3, .24, 3.7, .1), PT(0x6a3a7a), g, 0, deck - .13, 2.3); for (let i = 0; i < 6; i++) put(rbox(.5, .06, 3.5, .025), WD(i % 2 ? 0xe0a868 : 0xcc9254), g, -1.3 + i * .52, deck - .01, 2.3);
  for (const s of [-1, 1]) { railing(g, [[s * 1.55, 3.9], [s * 1.55, .6]], deck, .62, gold, neon(0xff4fa8, .9)); for (let i = 0; i < 7; i++) put(slab(curvy([[-.24, 0], [.24, 0], [.2, -.32], [0, -.46], [-.2, -.32]], 18), .07, .025), PT([0xff5a94, 0xffc23a, 0x35c8b8][i % 3]), g, s * 1.68, deck - .16, .8 + i * .5, 0, PI / 2); } speakers(g, deck, 1.2, 0x7a3a8a, 0xb4ff39);
  return finishCar('snail', g, { deck, seat: [0, deck, 2.6], dancers: [[-.8, deck, 1.4], [.9, deck, 3.2]], poofers: [[-1.1, 3, -4.1], [1.1, 3, -4.1]], spotColor: 0xb4ff39, wheels, Rw, glowM, len: 11.5, height: 8.4,
    lights: [[0, 5.2, 7.6, 0xfff0c8, 1.5], [2.8, 5, -1.5, 0xffb0d0, 3], [-2.8, 5, -1.5, 0xffb0d0, 3], [2.6, 1.4, 2.5, 0xc8ff70, 1.3], [-2.6, 1.4, 2.5, 0xc8ff70, 1.3], [2.6, 1.4, -4, 0xc8ff70, 1.3], [-2.6, 1.4, -4, 0xc8ff70, 1.3], [0, 7.6, 1.4, 0xffd0a0, 1.8]],
    update(dt, t, ctx, night, sp) { shell.rotation.x = .035 * Math.sin(t * 1.2); shell.position.y = 4.7 + .04 * Math.sin(t * 2.4); head.rotation.x = .05 * Math.sin(t * .8); for (const { k, s } of stalks) { k.rotation.z = -s * .12 * Math.sin(t * .9 + s); k.rotation.x = .16 * Math.sin(t * .7 + s * 1.4); } } });
}

// ============================================================ Octopus Rex: king of all he can reach, which is a lot
function buildOcto() {
  const { g, wheels, Rw, glowM } = chassis({ len: 10, frameW: 2.8, R: .85, axles: [3.6, -3.6], halfW: 1.95, glow: 0xff6b35, hub: 0xffb35a, paint: 0x4a2a7a }), deck = 1.85, skin = PT(0x9250d8), skinL = PT(0xb87af0), skinD = PT(0x6a34b0), pale = PT(0xffc8dc), gold = BRASS();
  // the head: soft, dented, freckled
  const head = grp(g, 0, 2.0, -1.5); put(lathe([[2.35, 0], [2.7, .5], [2.55, 1.1], [2.75, 1.9], [3.0, 2.9], [2.75, 3.9], [2.05, 4.7], [1.0, 5.15], [0, 5.25]], 34), skin, head).scale.set(1, 1, .98);
  const spot = (a, y, r, s) => { const p = grp(head, Math.sin(a) * r, y, Math.cos(a) * r); p.lookAt(p.position.x * 2, y + .2, p.position.z * 2); p.rotation.set(Math.atan2(-(y - 2.8) * .5, 3), a, 0, 'YXZ'); put(puffy(s, .03, a * 3, 12, 8), skinL, p).scale.z = .22; };
  for (const [a, y, r, s] of [[1.3, 3.6, 2.75, .42], [1.75, 3.0, 2.9, .3], [1.5, 2.3, 2.75, .24], [-1.3, 3.3, 2.88, .4], [-1.7, 2.6, 2.86, .28], [-1.45, 4.1, 2.5, .26], [2.6, 3.5, 2.8, .5], [3.3, 2.7, 2.88, .36], [2.9, 4.4, 2.25, .3], [-2.5, 3.2, 2.88, .44], [.62, 4.35, 2.3, .3], [-.5, 4.5, 2.15, .24]]) spot(a, y, r, s);
  for (const s of [-1, 1]) { eye(head, s * 1.12, 2.5, 2.42, .82, s * .3, 0x6a34b0, .33); put(BALL, PT(0xff8ab4), head, s * 1.95, 1.62, 2.0).scale.set(.34, .22, .16); put(rbox(.9, .2, .3, .09), skinD, head, s * 1.1, 3.5, 2.55, -.2, s * .3, -s * .24); }
  put(hornTube([[-.6, 1.4, 2.6], [0, 1.12, 2.78], [.6, 1.4, 2.6]], .075, 14, 7), PT(0x3a1a5a), head); put(slab(curvy([[-.16, 0], [.16, 0], [.12, -.26], [-.12, -.26]], 12), .1, .03), PT(0xffffff), head, .22, 1.2, 2.74);
  // a crown, one size too small, worn with confidence
  { const c = grp(head, .35, 5.0, .15); c.rotation.set(.1, 0, -.16); put(lathe([[1.02, 0], [1.12, .06], [1.12, .42], [1.0, .44], [.96, .06]], 28), gold, c); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, p = grp(c, Math.sin(a) * 1.05, .4, Math.cos(a) * 1.05); p.rotation.y = a; put(slab(curvy([[-.36, 0], [.36, 0], [.12, .45], [0, .95], [-.12, .45]], 20), .13, .045), gold, p, 0, 0, 0, .14); lampBall(p, [0xff6b35, 0x46f1ff, 0xff4fa8][i % 3], .13, 0, 1.0, .16, 1.1); quiet(put(BALL, neon([0x46f1ff, 0xffd23f, 0xff6b35][i % 3], .9), p, 0, -.16, .08)).scale.set(.12, .15, .07); } put(new THREE.SphereGeometry(.95, 20, 8, 0, TAU, 0, PI / 2), CL(0xd83a5a), c, 0, .1, 0).scale.y = .9; }
  // eight arms, two by two: hello, goodbye, more music, whose bike is this
  const arms = [0, 1, 2, 3].map(() => grp(g, 0, 1.9, -1.5)); for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * TAU, up = i % 2, L = up ? 1 : 1.08, side = i % 4 < 2 ? 1 : -1, P = (r, y, tw) => [Math.sin(a + tw * side) * r, y, Math.cos(a + tw * side) * r * (Math.cos(a) > .5 ? .8 : 1)], pts = up ? [P(1.7, .7, 0), P(3.0, .5, .05), P(4.2, .75, .14), P(4.75, 1.9, .2), P(4.4, 2.8, .1), P(3.85, 2.6, .02), P(4.0, 2.1, .04)] : [P(1.7, .4, 0), P(3.1, -.2, .06), P(4.4, -1.1, .18), P(5.3, -1.45, .34), P(5.7, -1.0, .52), P(5.3, -.75, .58), P(5.1, -1.05, .5)], C = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), rf = t => (.78 * (1 - t) + .13) * L, p = arms[i % 4];
    if (Math.cos(a) > .6 && !up) { for (const q of C.points) q.y += .25; }
    put(hornTube(C.points, rf, 26, 11), i % 3 ? skin : skinD, p); for (let k = 0; k < 9; k++) { const t = .22 + k * .085, c = C.getPointAt(t), tg = C.getTangentAt(t), sd = V(0, 1, 0).cross(tg).normalize(), dn = tg.clone().cross(sd).normalize().negate(), r = rf(t); for (const s of [-1, 1]) { const q = c.clone().addScaledVector(dn, up ? r * .8 : -r * .2).addScaledVector(sd, s * r * (up ? .5 : .95)); put(BALL, pale, p, q.x, q.y, q.z).scale.setScalar(r * .3); } }
    const e = C.getPointAt(1); lampBall(p, 0xff6b35, .27, e.x, e.y, e.z, 1.15); }
  // the driver's box: a little parlour in front of the king
  put(rbox(4.7, .24, 3.5, .1), PT(0x4a2a7a), g, 0, deck - .13, 3.1); for (let i = 0; i < 9; i++) put(rbox(.48, .06, 3.3, .025), WD(i % 2 ? 0xe0a868 : 0xcc9254), g, -2.0 + i * .5, deck - .01, 3.1); railing(g, [[-2.25, 1.7], [-2.25, 4.7], [2.25, 4.7], [2.25, 1.7]], deck, .6, gold, neon(0xff6b35, .9));
  for (let i = 0; i < 9; i++) put(slab(curvy([[-.24, 0], [.24, 0], [.2, -.34], [0, -.5], [-.2, -.34]], 18), .07, .025), PT([0xff8a34, 0xffd23f, 0xff5a94][i % 3]), g, -2.0 + i * .5, deck - .16, 4.92); speakers(g, deck, 2.0, 0x5a2f9a, 0xffb35a);
  return finishCar('octo', g, { deck, seat: [0, deck, 3.4], dancers: [[-1.6, deck, 2.6], [1.7, deck, 2.8]], poofers: [[-2.1, deck, 4.3], [2.1, deck, 4.3]], spotColor: 0xff6b35, wheels, Rw, glowM, len: 12, height: 8.4,
    lights: [[0, 4.2, 3.6, 0xffc0a0, 4], [3.6, 4.4, -1.5, 0xff9a6a, 3], [-3.6, 4.4, -1.5, 0xff9a6a, 3], [0, 4.6, -5.2, 0xff9a6a, 3], [0, 8.4, -.6, 0xffd9a0, 3], [4.6, 1.6, 1.2, 0xff8a5a, 2], [-4.6, 1.6, 1.2, 0xff8a5a, 2], [4.2, 1.6, -4.6, 0xff8a5a, 2], [-4.2, 1.6, -4.6, 0xff8a5a, 2]],
    update(dt, t) { head.scale.set(1 + .012 * Math.sin(t * 1.5), 1 + .02 * Math.sin(t * 1.5 + PI), 1 + .012 * Math.sin(t * 1.5)); arms.forEach((a, i) => { a.rotation.y = .07 * Math.sin(t * .9 + i * 1.7); a.rotation.x = .035 * Math.sin(t * 1.2 + i * 2.1); a.rotation.z = .035 * Math.cos(t * 1.05 + i * 1.3); }); } });
}

export const FIRST_CARS = { fish: buildFish, galleon: buildGalleon, snail: buildSnail, octo: buildOcto };
export function buildFirstCar(type, o = {}) { const f = FIRST_CARS[type]; return f ? f(o) : null; }
