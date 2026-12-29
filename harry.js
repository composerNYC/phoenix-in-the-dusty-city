// Phoenix in the Dusty City — Harry Ballz (REVIEW 91): the big, round, curly monster who guards the Man.
// Built from the owner's photos: a pear-shaped pink body with two big round lobes, a black curly mop, goggly eyes, pink
// cheeks, two teeth, curly black hairs all over, pale trousers and black boots.
// He waddles round and round the Man. Phoenix on foot close to him = he runs at him, everything wobbling, and
// belly-bumps him away (costs a heart, never the last one). Paint knocks him dizzy for 45 s; E tickles him while he is down.
// The wobble: each lobe is a spring kicked by every footstep; the skin and hair vertices follow on the CPU, so the shadow does too.
// Hooks in game.js: initHarry(ctx) after the fort (ctx.calm() = the burn, a fight or a mission at the Man: he only watches), update(dt), addTargets(out, f), onHit(h), prompt()/interact(), places().
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

const TAU = Math.PI * 2, PI = Math.PI;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

const H = 5.8, LEG = 1.35;                     // body height and leg length, metres
const WALK = 2.6, RUN = 8.6;                   // Phoenix walks at 6.2 and sprints at 11: sprinting gets away
const RING = 32, RING_BURN = 52, YARD = 75;      // his rounds: metres from the Man (further out when it burns), and how far he chases
const SEE = 26, HP = 6, DOWN = 45, REACH = 3.3;
let X = null, B = null, bubble = null, bubbleT = 0, clock = 0;
const A = { st: 'patrol', t: 0, hp: HP, head: 0, speed: 0, step: 0, cool: 0, grace: 0, flash: 0, tickled: false, blink: 3, sayT: 0, lean: 0 };
const L = [0, 1].map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3() }));   // the two lobes' springs
const knock = { t: 0, x: 0, z: 0 };
const S = () => { const s = X.state.story; return s.harry || (s.harry = { met: false, downs: 0, bumps: 0 }); };

// ======================================================================= the shape
// half width by height (both as a share of H), measured off the photo
const PROF = [[0, 0], [.004, .2], [.05, .335], [.16, .43], [.3, .42], [.42, .375], [.54, .325], [.66, .285], [.78, .25], [.88, .212], [.95, .145], [.988, .07], [1, 0]];
function half(y) { let i = 1; while (i < PROF.length - 1 && PROF[i][0] < y) i++; const a = PROF[i - 1], b = PROF[i], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  // Catmull-Rom through the measured points, so there are no creases
  const p = PROF[Math.max(0, i - 2)][1], n = PROF[Math.min(PROF.length - 1, i + 1)][1];
  return Math.max(0, .5 * (2 * a[1] + (b[1] - p) * t + (2 * p - 5 * a[1] + 4 * b[1] - n) * t * t + (3 * a[1] - p - 3 * b[1] + n) * t * t * t)); }
// a point on the skin: a = angle round him (0 = front), y = 0..1 up him
function skin(a, y, out) {
  const w = half(y) * H, low = smooth(.46, .12, y), sx = Math.sin(a), cz = Math.cos(a);
  let x = sx * w, z = cz * w * (.74 + low * .06), Y = y * H;
  const groove = Math.exp(-((x / (.42)) ** 2)) * low;                       // the crease between the two lobes
  z *= 1 - groove * .2; Y += groove * .42 * smooth(.2, 0, y);
  z += Math.sign(cz) * low * .3 * Math.exp(-(((Math.abs(x) - 1.15) / .8) ** 2)) * Math.abs(cz);   // each lobe bulges
  return out.set(x, Y, z);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function skinN(a, y, out) { const e = .01; skin(a + e, y, _a); skin(a - e, y, _b); _a.sub(_b); skin(a, Math.min(.999, y + e), _b); skin(a, Math.max(.001, y - e), _c); _b.sub(_c); return out.crossVectors(_b, _a).normalize().negate(); }
// the front of the face at a sideways offset x (metres)
function faceZ(x, y) { const w = half(y) * H; return skin(Math.asin(clamp(x / w, -.98, .98)), y, _a).z; }

function skinTex() {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, W); gr.addColorStop(0, '#c9917f'); gr.addColorStop(.5, '#bd8577'); gr.addColorStop(1, '#93594f'); g.fillStyle = gr; g.fillRect(0, 0, W, W);
  const soft = (x, y, r, col, sy = 1) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(1, sy); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); };
  for (let i = 0; i < 260; i++) soft(R(0, W), R(0, W), R(20, 70), pick(['rgba(120,62,58,.16)', 'rgba(232,170,160,.16)', 'rgba(150,84,96,.14)']));
  soft(W / 2, W * .6, 120, 'rgba(225,130,135,.4)', 1.5);                                       // the blush down the middle
  for (let i = 0; i < 9000; i++) { g.fillStyle = pick(['rgba(95,48,44,.2)', 'rgba(242,200,185,.2)', 'rgba(130,75,70,.22)']); g.beginPath(); g.arc(R(0, W), R(0, W), R(.8, 3.4), 0, TAU); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 900; i++) { const y = W * (1 - Math.random() ** 1.6 * .5), x = R(0, W); g.strokeStyle = 'rgba(90,44,42,.16)'; g.lineWidth = R(1, 2.4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + R(8, 18), y + R(-7, 7), x + R(20, 36), y + R(-4, 4)); g.stroke(); }
  for (const s of [-1, 1]) { soft(W / 2 + s * 112, W * .74, 105, 'rgba(255,240,228,.62)', 1.15); soft(W / 2 + s * 112, W * .72, 46, 'rgba(255,252,245,.5)'); }   // the two shiny patches
  for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(52,26,24,.8)'; g.beginPath(); g.ellipse(R(0, W), R(W * .42, W * .96), R(2, 5), R(3, 7), R(0, 3), 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}

// the body as a grid, seam at the back. keep(a, y) picks part of it (the hair cap), puff pushes it out along the normal
function shell(nu, nv, y0, keep, puff) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3(), ok = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = (i / nu - .5) * TAU, y = y0 + (1 - y0) * (.5 - .5 * Math.cos(j / nv * PI));
    skin(a, y, p); if (puff) { skinN(a, clamp(y, .02, .985), n); p.addScaledVector(n, puff * (i % nu ? 1 + .5 * Math.sin(i * 2.1 + j * 1.7) : 1)); }
    pos.push(p.x, p.y, p.z); uv.push(i / nu, y); ok.push(!keep || keep(a, y));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i, r = q + nu + 1; if (ok[q] && ok[q + 1] && ok[r] && ok[r + 1]) idx.push(q, q + 1, r, q + 1, r + 1, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const q = j * (nu + 1), r = q + nu; n.set(N.getX(q) + N.getX(r), N.getY(q) + N.getY(r), N.getZ(q) + N.getZ(r)).normalize(); N.setXYZ(q, n.x, n.y, n.z); N.setXYZ(r, n.x, n.y, n.z); }
  return g;
}
// the same grid with every second line left out, on the same corners (so it wobbles along): what he wears from afar
function sparse(g, nu, nv) {
  const on = new Set(g.index.array), idx = [], f = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]);
  for (let j = 0; j < nv; j += 2) for (let i = 0; i < nu; i += 2) { const q = j * (nu + 1) + i, r = q + 2 * (nu + 1); if (on.has(q) + on.has(q + 2) + on.has(r) + on.has(r + 2) > 2) idx.push(q, q + 2, r, q + 2, r + 2, r); }
  f.setIndex(idx); return f;
}
// where his mop grows: a wavy fringe in front, down past the ears at the sides and back
const hairy = (a, y) => { const f = Math.abs(a) / PI; return y > .885 + .016 * Math.sin(a * 9) - .27 * smooth(.2, .42, f); };

// one springy hair: a loop, an S or a corkscrew standing on the skin. t = 0 at the root, 1 at the tip
function curl(a, y, kind, size) {
  const root = skin(a, y, new THREE.Vector3()), n = skinN(a, y, new THREE.Vector3()), u = new THREE.Vector3(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u);
  const s = R(0, TAU), U = u.clone().multiplyScalar(Math.cos(s)).addScaledVector(v, Math.sin(s)), V = n.clone().cross(U), pts = [], N = kind === 2 ? 20 : 12;
  for (let i = 0; i <= N; i++) { const t = i / N; let du, dv, dn;
    if (kind === 0) { const q = t * TAU * .92; du = Math.sin(q) * .5; dv = (1 - Math.cos(q)) * .5; dn = .12 + t * .25; }          // a loop
    else if (kind === 1) { du = Math.sin(t * TAU) * .42; dv = t * 1.3; dn = .1 + Math.sin(t * PI) * .35; }                       // an S
    else { const q = t * TAU * 2.6, r = .26 * (1 - t * .35); du = Math.sin(q) * r; dv = Math.cos(q) * r - .26 + t * .3; dn = t * 1.9; }   // a corkscrew that stands up
    pts.push(root.clone().addScaledVector(U, du * size).addScaledVector(V, dv * size).addScaledVector(n, dn * size)); }
  const seg = N, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, .021, 4, false); g.deleteAttribute('uv');
  const tip = new Float32Array(g.attributes.position.count), rt = new Float32Array(tip.length * 3);
  for (let i = 0; i < tip.length; i++) { tip[i] = Math.floor(i / 5) / seg; rt[i * 3] = root.x; rt[i * 3 + 1] = root.y; rt[i * 3 + 2] = root.z; }
  g.setAttribute('tip', new THREE.BufferAttribute(tip, 1)); g.setAttribute('root', new THREE.BufferAttribute(rt, 3)); return g;
}

// which vertices wobble, how much, and with which lobe
function soften(mesh) {
  const g = mesh.geometry, P = g.attributes.position, rt = g.attributes.root, tp = g.attributes.tip, i0 = [], kL = [], kR = [], ph = [];
  for (let i = 0; i < P.count; i++) {
    const x = rt ? rt.getX(i) : P.getX(i), y = (rt ? rt.getY(i) : P.getY(i)) / H, w = smooth(.56, .14, y) * (1 + (tp ? tp.getX(i) * .55 : 0));
    if (w < .004) continue; const r = smooth(-.5, .5, x); i0.push(i); kL.push(w * (1 - r)); kR.push(w * r); ph.push(y * 11);
  }
  if (rt) { g.deleteAttribute('root'); g.deleteAttribute('tip'); }
  P.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
  return { P, base: P.array.slice(), i0, kL, kR, ph };
}

function build() {
  const g = new THREE.Group(), body = new THREE.Group(), face = new THREE.Group(); body.position.y = LEG; g.add(body); body.add(face);
  const std = (color, rough = .6, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, o));
  const M = { skin: new THREE.MeshStandardMaterial({ map: skinTex(), roughness: .62, emissive: 0xff5fa8, emissiveIntensity: 0 }), hair: std(0x0b0908, .85, { side: THREE.DoubleSide }), white: std(0xffffff, .18), pink: std(0xd9707c, .4), rim: std(0xc97f84, .6), iris: std(0x5a3a1e, .3), black: std(0x070505, .25), mouth: std(0x3a0f10, .8, { side: THREE.DoubleSide }), tooth: std(0xfffbe8, .25), jeans: std(0xa9c3d6, .9), boot: std(0x0d0d10, .35) };
  const add = (geo, m, p, par = face) => { const q = new THREE.Mesh(geo, m); if (p) q.position.copy(p); q.castShadow = true; par.add(q); return q; };
  const skinM = add(shell(84, 64, 0), M.skin, null, body); skinM.receiveShadow = true;
  // curly body hair: mostly on the two lobes, thinning out toward the face
  const curls = []; for (let i = 0; i < 230; i++) { const y = .05 + Math.random() ** 1.35 * .52, a = R(-PI, PI); if (y > .46 && Math.abs(a) < .75) continue; curls.push(curl(a, y, pick([0, 0, 1, 2, 2]), R(.2, .4))); }
  const hairM = add(mergeGeometries(curls), M.hair, null, body);
  // the mop: a dark cap with hundreds of little ringlets on it
  const capM = add(shell(84, 64, 0, hairy, .07), M.hair, null, body);
  const ring = [], mid = [], afar = [], n = new THREE.Vector3(), p = new THREE.Vector3(), qt = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 4000 && ring.length < 620; i++) { const a = R(-PI, PI), y = R(.6, .995); if (!hairy(a, y - .008)) continue; skin(a, y, p); skinN(a, Math.min(y, .985), n);
    const r0 = R(.08, .15), r1 = R(.026, .04); qt.setFromUnitVectors(Z, n); const ax = R(-.9, .9), ay = R(-.9, .9);
    const put = (L, t) => { t.rotateX(ax); t.rotateY(ay); t.applyQuaternion(qt); t.translate(p.x + n.x * .12, p.y + n.y * .12, p.z + n.z * .12); L.push(t); };
    put(ring, new THREE.TorusGeometry(r0, r1, 4, 8)); put(mid, new THREE.TorusGeometry(r0, r1 * 1.05, 3, 6)); if (ring.length % 3 === 0) put(afar, new THREE.TorusGeometry(r0 * 1.35, r1 * 1.7, 3, 4)); }
  const ringM = add(mergeGeometries(ring), M.hair, null, body);
  // [mesh, up close, from 45 m, from 110 m]: forty thousand of his triangles were hair, also when he was twenty pixels tall
  const lod = [[skinM, skinM.geometry, skinM.geometry, sparse(skinM.geometry, 84, 64)], [capM, capM.geometry, capM.geometry, sparse(capM.geometry, 84, 64)], [ringM, ringM.geometry, mergeGeometries(mid), mergeGeometries(afar)]];
  // eyes: big, white and a little too close together
  const ball = new THREE.SphereGeometry(1, 24, 16), eyes = [], pupils = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(), y = .772, x = s * .37; e.position.set(x, y * H, faceZ(x, y) - .02); e.rotation.y = s * .2; face.add(e); eyes.push(e);
    add(ball, M.rim, null, e).scale.set(.33, .41, .14); add(ball, M.white, new THREE.Vector3(0, .01, .06), e).scale.set(.26, .34, .2);
    const q = new THREE.Group(); e.add(q); pupils.push(q);
    add(ball, M.iris, new THREE.Vector3(-s * .02, -.02, .215), q).scale.set(.145, .165, .06); add(ball, M.black, new THREE.Vector3(-s * .02, -.02, .25), q).scale.set(.085, .1, .045); add(ball, M.white, new THREE.Vector3(-s * .02 + .045, .04, .285), q).scale.setScalar(.026);
  }
  const brows = [-1, 1].map(s => { const c = new THREE.CatmullRomCurve3([[-.24, -.04], [-.08, .06], [.1, .07], [.25, -.03]].map(([x, y]) => new THREE.Vector3(x, y, 0))), b = add(new THREE.TubeGeometry(c, 12, .045, 6), M.hair, new THREE.Vector3(s * .42, .868 * H, faceZ(s * .42, .868) + .05)); b.rotation.y = s * .3; return b; });
  add(ball, M.pink, new THREE.Vector3(0, .69 * H, faceZ(0, .69) + .1)).scale.set(.22, .22, .2);
  for (const s of [-1, 1]) { const q = add(ball, M.pink, new THREE.Vector3(s * .82, .652 * H, faceZ(s * .82, .652) + .02)); q.scale.set(.33, .25, .22); q.rotation.y = s * .5; }
  // the grin: a crescent that hugs the skin, a lip round it, one tooth up and one down
  const top = s => .612 * H + .2 * s * s - .12, bot = s => top(s) - .5 * Math.sqrt(Math.max(0, 1 - s * s)), mw = .56;
  const at = (s, k, o) => { const y = top(s) + (bot(s) - top(s)) * k; return new THREE.Vector3(s * mw, y, faceZ(s * mw, y / H) + o); };
  const mp = [], mi = []; for (let i = 0; i <= 24; i++) for (let j = 0; j <= 6; j++) { const v = at(i / 12 - 1, j / 6, .025); mp.push(v.x, v.y, v.z); if (i < 24 && j < 6) { const q = i * 7 + j; mi.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); } }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setIndex(mi); mg.computeVertexNormals(); add(mg, M.mouth);
  for (const k of [0, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => at(i / 8 - 1, k, .03))), 32, .04, 6), M.rim);
  const tooth = new THREE.CapsuleGeometry(.085, .06, 4, 12); tooth.rotateZ(PI / 2);
  add(tooth, M.tooth, at(.03, .16, .06)).scale.set(1.05, 1.1, .6); add(tooth, M.tooth, at(-.02, .86, .06)).scale.set(.85, .9, .6);
  // legs: pale trousers, tall black boots
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .62, LEG + .45, 0); g.add(l);
    add(new THREE.CylinderGeometry(.36, .31, 1, 14), M.jeans, new THREE.Vector3(0, -.5, 0), l); add(new THREE.CylinderGeometry(.36, .33, .85, 14), M.boot, new THREE.Vector3(0, -1.35, 0), l);
    add(ball, M.boot, new THREE.Vector3(0, -1.63, .2), l).scale.set(.34, .17, .56); return l; });
  // dizzy stars
  const stars = new THREE.Group(); stars.position.y = H + .7; stars.visible = false; body.add(stars);
  const sm = new THREE.MeshBasicMaterial({ color: 0xffd23f }); for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.OctahedronGeometry(.2), sm); q.position.set(Math.sin(i / 6 * TAU) * 1.5, 0, Math.cos(i / 6 * TAU) * 1.5); stars.add(q); }
  return { g, body, face, M, lod, level: 0, hairM, eyes, pupils, brows, legs, stars, soft: [soften(skinM), soften(hairM)] };
}

// less of him from afar (the body hairs are thinner than half a pixel past 110 m); 5 m of slack, so nothing flickers at the limit
function detail(d) {
  const n = d > 110 - (B.level > 1 ? 5 : 0) ? 2 : d > 45 - (B.level > 0 ? 5 : 0) ? 1 : 0; if (n === B.level) return; B.level = n;
  for (const l of B.lod) l[0].geometry = l[n + 1]; B.hairM.visible = n < 2;
}

// ======================================================================= the wobble
const _d = new THREE.Vector3();
function kick(i, x, y, z) { const v = L[i].v; v.x += x; v.y += y; v.z += z; }
let lag = 0, rest = 0;
function wobble(dt) {
  const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n;
  for (const s of L) { for (let k = 0; k < n; k++) { s.v.addScaledVector(s.p, -150 * h).multiplyScalar(Math.exp(-2.6 * h)); s.p.addScaledVector(s.v, h); } const m = s.p.length(); if (m > .72) { s.p.multiplyScalar(.72 / m); s.v.multiplyScalar(.7); } }
  const a = L[0].p, b = L[1].p, rip = Math.min(.13, (L[0].v.length() + L[1].v.length()) * .011), t = clock * 15;
  for (const s of B.soft) {
    const o = s.P.array, q = s.base;
    for (let k = 0; k < s.i0.length; k++) {
      const i = s.i0[k] * 3, l = s.kL[k], r = s.kR[k], w = 1 + Math.sin(t - s.ph[k]) * rip * (l + r);   // a ripple runs up through the fat
      o[i] = q[i] * w + a.x * l + b.x * r; o[i + 1] = q[i + 1] + a.y * l + b.y * r; o[i + 2] = q[i + 2] * w + a.z * l + b.z * r;
    }
    s.P.needsUpdate = true;
  }
}

// ======================================================================= what he does
const LINES = {
  patrol: ['Nobody touches my Man!', 'Left… right… left… right…', 'It’s breezy out here.', 'I have a hairy job.', 'Just hanging around.'],
  see: ['HEY! HANDS OFF THE MAN!', 'YOU! BIRD! STOP!', 'NOT ON MY WATCH!'], run: ['WOBBLE WOBBLE WOBBLE!', 'I’M COMING!', 'COME BACK HERE!', 'THIS IS NOT COMFORTABLE!'],
  bump: ['BOING!', 'BELLY BUMP!', 'Bounce off!'], hit: ['Hey, that’s cold!', 'Not there!', 'Ooh! Right in the curls!'], down: ['I need to sit down…'], tickle: ['HAHAHA! STOP! HAHA!', 'HEEHEE! NOT THE CURLS!'], up: ['Right. Back to work.'], lost: ['Yeah, you better run!'],
};
function hush() { if (!bubble) return; B.g.remove(bubble); bubble.material.map.dispose(); bubble.material.dispose(); bubble = null; }
function say(k) { hush(); bubble = X.makeBubble(pick(LINES[k])); bubble.position.set(0, LEG + H + 1.5, 0); bubble.scale.multiplyScalar(2.6); bubble.renderOrder = 70; B.g.add(bubble); bubbleT = 2.8; }
function go(st) { A.st = st; A.t = 0; }
const onFoot = () => { const P = X.P; return !P.vehicle && !P.flying && !P.sky && !P.ride && !P.hidden && !(P.dead > 0) && !X.jailed(); };
const inYard = m => Math.hypot(X.P.pos.x, X.P.pos.z) < YARD + m && X.P.pos.y < 4;   // the Man stands at 0, 0
const calm = () => !!(X.calm && X.calm());
const dist = () => Math.hypot(X.P.pos.x - B.g.position.x, X.P.pos.z - B.g.position.z);
const near = r => dist() < r;

function bump() {
  const P = X.P, p = B.g.position, d = dist() || 1; go('bump'); A.cool = 2.2; A.speed = 0; S().bumps++;
  knock.t = .75; knock.x = (P.pos.x - p.x) / d * 22; knock.z = (P.pos.z - p.z) / d * 22; P.vy = 8; P.onGround = false;
  for (const i of [0, 1]) kick(i, R(-3, 3), 4, 9);
  if (P.hearts > 1) { P.hearts--; for (const [id, c] of [['hurt', 'go'], ['hearts', 'hit']]) { const el = document.getElementById(id); if (el) { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); } } }
  X.W.shake = Math.max(X.W.shake || 0, .9); say('bump'); X.stuntText('BOING!', 'Harry Ballz belly-bumped you');
  X.sfx.tone(90, .35, 'sine', .2); X.sfx.tone(240, .25, 'triangle', .1); setTimeout(() => X.sfx.tone(420, .25, 'triangle', .07), 90);
}
function down() {
  const s = S(); go('dizzy'); A.speed = 0; A.tickled = false; say('down'); s.downs++; for (const i of [0, 1]) kick(i, R(-4, 4), -9, 3);
  X.sfx.tone(130, .6, 'sine', .18); X.sfx.tone(70, .7, 'triangle', .16); X.W.shake = Math.max(X.W.shake || 0, .8);
  for (let i = 0; i < 18; i++) X.emitPuff(B.g.position.x + R(-3, 3), B.g.position.z + R(-3, 3), 2, .5);
  X.stuntText('Harry is down!', 'The Man is yours for 45 seconds'); if (s.downs === 1) X.earn(150, 'Knocked Harry Ballz dizzy'); X.saveGame && X.saveGame();
}
export function addTargets(out, f) { if (B && B.g.visible && A.st !== 'dizzy' && Math.hypot(B.g.position.x - f.x, B.g.position.z - f.z) < 320) out.push({ pos: B.g.position, r: 2.1, h: LEG + H, ref: A }); }
export function onHit(h) {
  if (h.ref !== A) return false; if (A.st === 'dizzy') return true;
  const w = h.weapon, per = w.rate * (w.pellets || 1);
  A.hp -= clamp(1 / per, .03, 1.2) * (h.direct ? 1 : .5); A.flash = 1; X.W.hitT = .18;            // about six seconds of steady fire from any gun
  const i = Math.random() < .5 ? 0 : 1, k = clamp(6 / per, .6, 5); kick(i, (h.dir ? h.dir.x : 0) * k, R(0, k), -k);
  if (A.hp <= 0) down(); else { if (A.sayT <= 0) { say('hit'); A.sayT = 4; } if (A.st === 'patrol' && onFoot() && inYard(35) && !calm()) { go('chase'); say('see'); } }
  return true;
}
export function prompt() { return B && A.st === 'dizzy' && !A.tickled && onFoot() && near(5) ? '<kbd>E</kbd>Tickle Harry Ballz' : null; }
export function interact() {
  A.tickled = true; A.t = Math.max(0, A.t - 15); say('tickle'); X.oneShot && X.oneShot(X.player, 'Interact', .8); X.floatText('Harry can’t stop giggling: 15 more seconds');
  for (let i = 0; i < 14; i++) setTimeout(() => { kick(i % 2, R(-3, 3), R(2, 5), R(-2, 3)); X.sfx.tone(R(300, 560), .09, 'triangle', .07); }, i * 130);
}
export function places() { return B ? [{ id: 'harry', name: 'Harry Ballz', icon: '🥜', col: '#e08a8a', pos: B.g.position, sub: 'the jiggly monster who guards the Man' }] : []; }

// move toward a point; obstacles push him aside
function walk(x, z, sp, dt) {
  const p = B.g.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  A.head = turn(A.head, Math.atan2(dx, dz), dt * 5); A.speed += (sp - A.speed) * Math.min(1, dt * 4);
  if (d > .3) { const m = Math.min(d, A.speed * dt); p.x += Math.sin(A.head) * m; p.z += Math.cos(A.head) * m; const y = p.y; X.collide(p, 1.7); p.y = y; }
  return d;
}
export function initHarry(ctx) {
  X = ctx; B = build(); B.g.position.set(0, 0, RING); X.scene.add(B.g);
}
export function update(dt) {
  if (!B || !dt) return;
  const P = X.P, p = B.g.position;
  if (knock.t > 0) { knock.t -= dt; if (onFoot()) { P.pos.x += knock.x * dt; P.pos.z += knock.z * dt; X.collide(P.pos, .45); } }
  const f = X.focusPos(), far = Math.hypot(f.x - p.x, f.z - p.z); B.g.visible = far < 700;
  if (!B.g.visible) { if (A.st !== 'patrol') { go('patrol'); A.hp = HP; } hush(); return; }
  detail(X.camera ? X.camera.position.distanceTo(p) : far);
  dt = Math.min(dt, .1); clock += dt; A.t += dt; A.cool -= dt; A.sayT -= dt; A.flash = Math.max(0, A.flash - dt * 5);
  if (P.ride || P.vehicle || P.sky) A.grace = 6; else A.grace -= dt;                                        // just got off a ride or landed: a head start
  if (bubble && (bubbleT -= dt) <= 0) hush();
  const foot = onFoot();

  if (A.st === 'patrol') {
    const a = Math.atan2(p.x, p.z) + .22, r = X.state.manBurnt ? RING_BURN : RING, q = { x: Math.sin(a) * r, z: Math.cos(a) * r }; walk(q.x, q.z, WALK, dt); A.hp = Math.min(HP, A.hp + dt * .15);
    if (foot && near(40) && A.sayT <= 0) { say('patrol'); A.sayT = R(8, 14); }
    if (foot && A.grace <= 0 && A.cool <= 0 && near(SEE) && inYard(0) && !calm()) {
      go('see'); say('see'); A.sayT = 3; X.sfx.tone(180, .3, 'sawtooth', .08); for (const i of [0, 1]) kick(i, 0, 5, 0);
      if (!S().met) { S().met = true; X.toast('Harry Ballz guards the Man! Sprint past him, or knock him dizzy with paint.'); }
    }
  } else if (A.st === 'see') {                                                                     // a startled hop first
    A.speed = 0; A.head = turn(A.head, Math.atan2(P.pos.x - p.x, P.pos.z - p.z), dt * 9); if (A.t > .6) go('chase');
  } else if (A.st === 'chase') {
    if (!foot || !inYard(30) || calm()) { go('patrol'); if (near(120)) say('lost'); A.cool = 1.5; }
    else { walk(P.pos.x, P.pos.z, RUN, dt); if (A.sayT <= 0) { say('run'); A.sayT = R(4, 7); } if (near(REACH) && A.cool <= 0 && P.pos.y < 4) bump(); }
  } else if (A.st === 'bump') { A.speed = 0; if (A.t > 1.4) go(foot && inYard(30) && !calm() ? 'chase' : 'patrol'); }
  else if (A.st === 'dizzy' && A.t > DOWN) { go('patrol'); A.hp = HP; A.cool = 2; say('up'); for (const i of [0, 1]) kick(i, 0, 6, 0); }

  // feet: every footfall throws the lobes up on that side and out to the other
  const run = clamp(A.speed / RUN, 0, 1), was = A.step; A.step += dt * (A.speed > .2 ? 2.2 + run * 3.4 : 0);
  if (Math.floor(A.step) !== Math.floor(was)) {
    const i = Math.floor(A.step) % 2, k = 1.4 + run * 4.6, sd = i ? 1 : -1; kick(i, sd * k * .7, k, R(-.3, .5) * k); kick(1 - i, sd * k * .55, -k * .65, R(-.5, .3) * k);
    if (far < 60) { const v = (1 - far / 60); X.sfx.tone(i ? 88 : 74, .16, 'sine', .13 * v * (.4 + run)); if (run > .5) X.sfx.tone(i ? 210 : 170, .1, 'triangle', .045 * v); }
    if (run > .5) { X.emitPuff(p.x, p.z, 1.2, .35); if (far < 14) X.W.shake = Math.max(X.W.shake || 0, .22); }
  }
  if (A.st !== 'dizzy' && Math.random() < dt * .5) kick(Math.random() < .5 ? 0 : 1, R(-.6, .6), R(.3, .9), 0);   // even standing still he is never quite still

  const dz = A.st === 'dizzy' ? smooth(0, .5, A.t) * smooth(DOWN, DOWN - .6, A.t) : 0, c = A.step * PI, hop = A.st === 'see' ? Math.sin(Math.min(1, A.t / .6) * PI) * 1.1 : A.st === 'bump' ? Math.max(0, Math.sin(Math.min(1, A.t / .35) * PI)) * .4 : 0;
  A.lean += ((A.st === 'bump' ? (A.t < .3 ? .45 : -.12) : run * .16) - A.lean) * Math.min(1, dt * 10);
  B.g.rotation.y = A.head; B.g.position.y = hop;
  B.body.position.y = LEG * (1 - dz) + Math.abs(Math.sin(c)) * (.1 + run * .3) * (A.speed > .2 ? 1 : 0) + dz * .05 + Math.sin(clock * 2) * .03;
  B.body.rotation.set(A.lean, Math.sin(c) * .1 * run, Math.cos(c) * (A.speed > .2 ? .07 + run * .08 : 0) + dz * Math.sin(clock * 2.4) * .1);
  B.legs.forEach((l, i) => { const s = A.speed > .2 ? Math.sin(c + i * PI) * (.35 + run * .65) : 0; l.rotation.x = s * (1 - dz) - dz * 1.5; l.position.y = (LEG + .45) * (1 - dz) + dz * .42; l.position.z = dz * 1.1; });
  // the face: pupils follow Phoenix, brows knit when he is cross, eyes blink (and spin when dizzy)
  const angry = A.st === 'chase' || A.st === 'see' || A.st === 'bump' ? 1 : 0, rel = Math.atan2(P.pos.x - p.x, P.pos.z - p.z) - A.head;
  if ((A.blink -= dt) < -.14) A.blink = R(1.5, 4.5);
  B.eyes.forEach((e, i) => { e.scale.y = A.blink < 0 ? .12 : 1; const q = B.pupils[i].position; if (dz) q.set(Math.sin(clock * 7 + i * 2) * .07, Math.cos(clock * 7 + i * 2) * .09, 0); else q.set(Math.sin(rel) * .07, angry ? -.03 : 0, 0); });
  B.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z += (s * (angry ? .5 : -.08) - b.rotation.z) * Math.min(1, dt * 10); });
  B.stars.visible = dz > 0; B.stars.rotation.y = clock * 3; B.M.skin.emissiveIntensity = A.flash * .45;
  if (far < 220) { lag += dt; if (far < 45 || ++rest % 4 === 0) { wobble(Math.min(.1, lag)); lag = 0; } }   // from afar a jiggle every fourth frame is plenty: it rewrites every corner of him
}
export const _dbg = { A, L, get B() { return B; }, go, kick, down, bump };
