// Phoenix in the Dusty City — the Phoenix Picture Palace, an open-air cinema (REVIEW item 56).
// Between Phoenix's camp and the Man (clockPos(7.125, 141)): a 20×10 m screen, five rows of seats (beanbags, couches and deck
// chairs), a projector tower with a beam you can see at night, a marquee with chaser bulbs, string lights and the Pop Star
// Popcorn cart. Nine short films play all day (six new ones and the three Dust Drive-In classics), plus a hidden tenth.
// Sit down (E at a seat) and the camera settles behind your seat: 1–9 pick a film, ← → next, Space pauses, F goes full
// screen (the world freezes), O plays your own video file from this computer (nothing is uploaded or kept), E stands up.
// Every film is original and drawn live on a 960×480 canvas with a little silent-film drawing kit; each has its own tune.
// Hooks in game.js: initCinema(ctx) at boot (before buildObstacleGrid), update(dt), hold(dt) instead of the on-foot physics
// while seated, key(code) from handleKey, camera(camera,dt) from updateCamera, big()/tick(dt) from frame(), prompt(),
// interact(), exitXZ() for the save, duck() for the world music, places() for the GPS.
// For the secrets module: onFinish(fn) sets the callback fn(film, seatIndex, info) for a film that plays to its end while
// Phoenix is seated; FRONT_MIDDLE (3) is the front-row middle seat; unlock('making') opens film 10; seatPos(i); screenTop().
// Uses Math.random only, never the seeded rnd(), so the rest of the world stays identical. No lights are added.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

let X = null;
import { OLD, SAFE } from './gfx/look.js?v=9';
import * as LF from './gfx/lightfield.js?v=8';
import { slabs, turn, tube, pleats, painted, merge as bits } from './gfx/placekit.js?v=6';

const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const $ = s => document.querySelector(s);
const UP = new THREE.Vector3(0, 1, 0);

// ================= where it stands (local frame: +Z looks at the Man, the screen is at +Z) =================
const AT = { h: 7.125, r: 141 };
let C0 = null, ROT = 0, cs = 1, sn = 0;
const wx = (lx, lz) => C0.x + lx * cs + lz * sn, wz = (lx, lz) => C0.z - lx * sn + lz * cs;
const W3 = (lx, y, lz) => new THREE.Vector3(wx(lx, lz), y, wz(lx, lz));
const toLocal = p => { const a = p.x - C0.x, b = p.z - C0.z; return { x: a * cs - b * sn, z: a * sn + b * cs }; };

const SCR = { w: 20, h: 10, y: 7.5, z: 36 };              // the screen: centre (0, 7.5, 36), facing −Z
const ROWS = [18, 11, 4, -3, -10], COLS = [-15, -10, -5, 0, 5, 10, 15];
const SEAT_KIND = ['bean', 'bean', 'couch', 'couch', 'deck'];
export const FRONT_MIDDLE = 3;                            // seat index = row * 7 + column; row 0 is the front row, column 3 the middle
const seats = [];                                         // {i, row, col, x, z, kind, occ}
const HIP = { bean: .05, couch: .12, deck: .02 };          // how high Phoenix's feet sit for the chair pose on each kind of seat
const LATE = () => { const h = X.state.time % 24; return h >= 20 || h < 5; };

const S = {
  seat: null, film: 0, t: 0, paused: false, mode: 'film', vids: [], vi: 0, big: false, drawT: 0, uiT: 0, word: '', wordT: 0,
  watched: 0, near: false, carT: 0, mus: { next: 0, step: 0, film: -1 }, chase: 0, cheer: 0, hintT: 0, audT: 0, audOn: false, lit: -1, lastNow: 0,
};
const parts = { screenMat: null, vidMesh: null, vidTex: null, beam: null, lens: null, bulbs: null, strings: null, sign: null, signCtx: null, signTex: null, aud: [], vendor: null, canvas: null, ctx: null, tex: null };

// ================= little geometry helpers =================
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
function beamGeo(list, a, b, w) { // a box from point a to point b (lattice legs)
  const len = a.distanceTo(b), g = new THREE.BoxGeometry(w, len, w);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
  list.push(g);
}
const merge = (list, m) => { const o = new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), m); o.castShadow = true; o.receiveShadow = true; return o; };
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; }

// ================= the build =================
function build() {
  C0 = X.clockPos(AT.h, AT.r); ROT = Math.atan2(-C0.x, -C0.z); cs = Math.cos(ROT); sn = Math.sin(ROT);
  const root = new THREE.Group(); root.position.set(C0.x, 0, C0.z); root.rotation.y = ROT; root.name = 'picture-palace';
  const ob = (lx, lz, r) => X.obstacles.push({ x: wx(lx, lz), z: wz(lx, lz), r });
  const black = X.mat(0x16131a, { roughness: .7 }), steel = X.mat(0x3a3440, { roughness: .5, metalness: .6 }), wood = X.mat(0x8a5a32, { roughness: .85 });
  const red = X.mat(0x9a1530, { roughness: .8 }), gold = X.mat(0xd9a441, { roughness: .3, metalness: .8 });

  // --- the floor: a red carpet up the middle and a darker patch under the seats
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(52, 40), OLD ? X.mat(0xb89a72, { roughness: 1 }) : rugs()); pad.rotation.x = -Math.PI / 2; pad.position.set(0, .02, 4); pad.receiveShadow = true; root.add(pad);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3, 76), X.mat(0xa3122e, { roughness: .95 })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, .04, -6); carpet.receiveShadow = true; root.add(carpet);

  // --- the screen: frame, backing, lattice legs, curtains, the poster on the back
  {
    const L = [], { w, h, y, z } = SCR;
    L.push(box(w + 1.2, .6, .6, 0, y + h / 2 + .3, z + .2), box(w + 1.2, .6, .6, 0, y - h / 2 - .3, z + .2), box(.6, h + 1.2, .6, -w / 2 - .3, y, z + .2), box(.6, h + 1.2, .6, w / 2 + .3, y, z + .2));
    L.push(box(w + .4, h + .4, .25, 0, y, z + .42));
    root.add(merge(L, black));
    const T = [];
    for (const sx of [-9, 9]) {
      const xs = [sx - .7, sx + .7], zs = [z + .7, z + 2.1], top = y + h / 2 + .3;
      for (const a of xs) for (const b of zs) beamGeo(T, new THREE.Vector3(a, 0, b), new THREE.Vector3(a, top, b), .18);
      for (let k = 0; k < 6; k++) {
        const y0 = k * top / 6, y1 = (k + 1) * top / 6;
        beamGeo(T, new THREE.Vector3(xs[0], y0, zs[0]), new THREE.Vector3(xs[1], y1, zs[0]), .1); beamGeo(T, new THREE.Vector3(xs[1], y0, zs[1]), new THREE.Vector3(xs[0], y1, zs[1]), .1);
        beamGeo(T, new THREE.Vector3(xs[0], y0, zs[0]), new THREE.Vector3(xs[0], y1, zs[1]), .1); beamGeo(T, new THREE.Vector3(xs[1], y0, zs[1]), new THREE.Vector3(xs[1], y1, zs[0]), .1);
      }
    }
    for (let x = -4; x <= 4; x += 4) beamGeo(T, new THREE.Vector3(x, 0, z + 1.4), new THREE.Vector3(x, y - h / 2, z + .6), .16);
    root.add(merge(T, steel));
    // red curtains drawn back at both sides, with gold tie-backs
    const cu = [];
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const g = new THREE.CylinderGeometry(.32, .45, h + 1.6, 8); g.translate(s * (w / 2 + .9 + k * .5), y - .2, z - .1 - (k % 2) * .25); cu.push(g); }
    root.add(merge(cu, red));
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1.4, .12, 6, 16), gold); t.position.set(s * (w / 2 + 1.9), y - 1.5, z - .3); t.rotation.y = Math.PI / 2; root.add(t); }
    // the film itself
    const F = canvasTex(960, 480); parts.canvas = F.c; parts.ctx = F.g; parts.tex = F.t;
    parts.screenMat = new THREE.MeshBasicMaterial({ map: F.t, toneMapped: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), parts.screenMat); scr.rotation.y = Math.PI; scr.position.set(0, y, z); root.add(scr);
    // your own movie goes on a plane just in front, sized to the video's shape over black
    parts.vidMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); parts.vidMesh.rotation.y = Math.PI; parts.vidMesh.position.set(0, y, z - .05); parts.vidMesh.visible = false; root.add(parts.vidMesh);
    // the poster on the back, for everyone at the Man
    const P = canvasTex(1024, 512); drawPoster(P.g); const po = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: P.t, roughness: .8, emissive: 0xffffff, emissiveMap: P.t, emissiveIntensity: .25 }));
    po.position.set(0, y, z + .56); root.add(po); parts.poster = P;
    for (let x = -w / 2; x <= w / 2 + .01; x += 2) ob(x, z + .6, 1);
    for (const sx of [-9, 9]) ob(sx, z + 1.4, 1.2);
    for (const s of [-1, 1]) ob(s * (w / 2 + 1.6), z, 1.2);
  }

  // --- the seats (instanced: a handful of draw calls for 35 seats)
  {
    const N = { bean: [], couch: [], deck: [] };
    ROWS.forEach((z, row) => COLS.forEach((x, col) => { const k = SEAT_KIND[row], s = { i: row * 7 + col, row, col, x, z, kind: k, occ: false }; seats.push(s); N[k].push(s); ob(x, z, .9); }));
    const PAL = [0xff4fa8, 0x46f1ff, 0xffd23f, 0x9b6bff, 0x2ee59d, 0xff6b35, 0xff3b2e];
    const inst = (geo, m, list, col, place) => {
      const o = new THREE.InstancedMesh(geo, m, list.length), q = new THREE.Object3D(), c = new THREE.Color();
      list.forEach((s, j) => { q.position.set(s.x, 0, s.z); q.rotation.set(0, 0, 0); q.scale.set(1, 1, 1); if (place) place(q, s, j); q.updateMatrix(); o.setMatrixAt(j, q.matrix); if (col) o.setColorAt(j, c.setHex(col(s, j))); });
      o.castShadow = true; o.receiveShadow = true; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; root.add(o); return o;
    };
    const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 });
    // beanbags: a squashed blob and a softer back
    const bb = new THREE.SphereGeometry(1, 18, 12); bb.scale(.95, .42, .9); bb.translate(0, .36, .05);
    const bk = new THREE.SphereGeometry(1, 16, 10); bk.scale(.8, .55, .42); bk.translate(0, .62, -.5);
    inst(bb, cloth, N.bean, s => PAL[(s.col + s.row * 3) % 7]); inst(bk, cloth, N.bean, s => PAL[(s.col + s.row * 3) % 7]);
    // couches: velvet seat, back and two arms
    const velvet = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), VC = [0x8a1a3a, 0x3a2a7a, 0x1a6a6a, 0x9a5a1a];
    const cseat = mergeGeometries([box(1.9, .42, 1, 0, .3, 0), box(1.7, .16, .8, 0, .58, .05)]), cback = box(1.9, .9, .3, 0, .8, -.42), carm = mergeGeometries([box(.28, .66, 1.05, -1.02, .38, 0), box(.28, .66, 1.05, 1.02, .38, 0)]);
    inst(cseat, velvet, N.couch, s => VC[(s.col + s.row) % 4]); inst(cback, velvet, N.couch, s => VC[(s.col + s.row) % 4]); inst(carm, velvet, N.couch, s => VC[(s.col + s.row) % 4]);
    inst(mergeGeometries([box(.16, .14, .16, -.85, .07, -.4), box(.16, .14, .16, .85, .07, -.4), box(.16, .14, .16, -.85, .07, .4), box(.16, .14, .16, .85, .07, .4)]), gold, N.couch);
    // deck chairs: striped canvas on a wooden frame, leaning back
    const fab = new THREE.PlaneGeometry(.78, 1.5, 1, 1); fab.rotateX(-Math.PI / 2 + 1.05); fab.translate(0, .62, -.2);
    const DC = [0xff3b2e, 0x2a6ad8, 0x2ee59d, 0xffd23f];
    inst(fab, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }), N.deck, s => DC[s.col % 4]);
    const fr = []; for (const sx of [-.42, .42]) { beamGeo(fr, new THREE.Vector3(sx, 0, .45), new THREE.Vector3(sx, 1.25, -.55), .06); beamGeo(fr, new THREE.Vector3(sx, 0, -.6), new THREE.Vector3(sx, .45, .35), .06); beamGeo(fr, new THREE.Vector3(sx, .45, .35), new THREE.Vector3(sx, .45, .6), .06); }
    fr.push(box(.9, .05, .05, 0, .45, .58));
    inst(mergeGeometries(fr.map(g => g.index ? g.toNonIndexed() : g)), wood, N.deck);
  }

  // --- the projector tower at (0, −18), its lens and the beam (seen at night)
  {
    const T = [], z0 = -18;
    for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) beamGeo(T, new THREE.Vector3(a, 0, z0 + b), new THREE.Vector3(a * .8, 4, z0 + b * .8), .2);
    for (let k = 1; k < 4; k++) { const y = k; T.push(box(2.6, .1, .1, 0, y, z0 - 1.2), box(2.6, .1, .1, 0, y, z0 + 1.2), box(.1, .1, 2.6, -1.2, y, z0), box(.1, .1, 2.6, 1.2, y, z0)); }
    T.push(box(3.2, .25, 3.2, 0, 4, z0));
    root.add(merge(T, steel));
    root.add(merge([box(2.6, 2, 2.6, 0, 5.1, z0), box(3, .2, 3, 0, 6.2, z0)], X.mat(0x5a1830, { roughness: .6 })));
    const can = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, 1.2, 14), black); can.rotation.x = Math.PI / 2; can.position.set(0, 5.4, z0 + 1.6); root.add(can);
    for (const s of [-1, 1]) { const reel = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .14, 20), steel); reel.rotation.z = Math.PI / 2; reel.position.set(0, 6.9, z0 + s * .7); root.add(reel); parts['reel' + s] = reel; }
    parts.lens = new THREE.Mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.2), toneMapped: false })); parts.lens.position.set(0, 5.4, z0 + 2.22); root.add(parts.lens);
    // the beam: a four-sided cone from the lens to the screen corners, brightest at the lens
    const a = [0, 5.4, z0 + 2.3], { w, h, y, z } = SCR, c = [[-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2]];
    const pos = [], col = [];
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; pos.push(...a, p[0], p[1], z - .3, q[0], q[1], z - .3); col.push(1, .95, .8, .25, .3, .45, .25, .3, .45); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (!OLD) { // round, so its edges can be soft: 32 sides from the lens to an oval inside the screen
      const P2 = [], N2 = [], I2 = [], q = 32, sx = w * .5, sy = h * .5, zz = z - .4; for (const e of [0, 1]) for (let i = 0; i <= q; i++) { const t = i / q * Math.PI * 2, c = Math.cos(t), d = Math.sin(t); P2.push(e * sx * c + (1 - e) * .3 * c, a[1] + (y - a[1]) * e + d * (e ? sy : .3), a[2] + (zz - a[2]) * e); const l = Math.hypot(c / sx, d / sy); N2.push(c / sx / l, d / sy / l, -.25); }
      for (let i = 0; i < q; i++) I2.push(i, i + 1, i + q + 1, i + 1, i + q + 2, i + q + 1); bg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); bg.deleteAttribute('color'); bg.setIndex(I2); }
    parts.beam = new THREE.Mesh(bg, OLD ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }) : hazeBeam(...a));
    parts.beam.visible = false; root.add(parts.beam);
    ob(0, z0, 2);
    // a little ladder
    const ld = []; for (const s of [-.3, .3]) ld.push(box(.06, 4, .06, s, 2, z0 - 1.9)); for (let k = 0; k < 8; k++) ld.push(box(.6, .05, .05, 0, .3 + k * .5, z0 - 1.9)); root.add(merge(ld, steel));
  }

  // --- the marquee arch at (0, −42): two pillars, the sign, sixty chaser bulbs
  {
    const z = -42, top = 8;
    const M = [];
    for (const s of [-1, 1]) { M.push(box(1.1, top + 1.6, 1.1, s * 8, (top + 1.6) / 2, z), box(1.5, .4, 1.5, s * 8, .2, z), box(1.4, .5, 1.4, s * 8, top + 1.85, z)); ob(s * 8, z, .9); }
    root.add(merge(M, X.mat(0x3a1430, { roughness: .6 })));
    root.add(merge([box(19, .3, 1.9, 0, top - 1.65, z), box(19, .3, 1.9, 0, top + 1.65, z)], gold));
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.1, .35), toneMapped: false })); st.position.set(s * 8, top + 2.8, z); st.scale.set(1, 1.3, .35); root.add(st); }
    const sg = canvasTex(1152, 192); parts.sign = sg.c; parts.signCtx = sg.g; parts.signTex = sg.t;
    const sm = new THREE.MeshStandardMaterial({ map: sg.t, roughness: .7, emissive: 0xffffff, emissiveMap: sg.t, emissiveIntensity: .35 });
    for (const side of [0, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(18, 3), sm); p.position.set(0, top, z + (side ? .72 : -.72)); p.rotation.y = side ? 0 : Math.PI; root.add(p); }
    root.add(new THREE.Mesh(box(18.2, 3.1, 1.4, 0, top, z), black));
    // chaser bulbs round both faces of the sign
    const pts = [], n = 30;
    for (let i = 0; i < n; i++) { const k = i / n, per = 2 * (18.6 + 3.6), d = k * per; let x, y; if (d < 18.6) { x = -9.3 + d; y = top + 1.8; } else if (d < 22.2) { x = 9.3; y = top + 1.8 - (d - 18.6); } else if (d < 40.8) { x = 9.3 - (d - 22.2); y = top - 1.8; } else { x = -9.3; y = top - 1.8 + (d - 40.8); } pts.push([x, y]); }
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n * 2), q = new THREE.Object3D();
    pts.forEach(([x, y], i) => { for (const side of [0, 1]) { q.position.set(x, y, z + (side ? .86 : -.86)); q.updateMatrix(); bulbs.setMatrixAt(i * 2 + side, q.matrix); bulbs.setColorAt(i * 2 + side, new THREE.Color(1, .8, .4)); } });
    bulbs.instanceMatrix.needsUpdate = true; root.add(bulbs); parts.bulbs = bulbs;
  }

  // --- string lights on poles along both sides
  {
    const poles = [], bulbPts = [], PZ = []; for (let k = 0; k < 7; k++) PZ.push(-38 + k * 12.3);
    for (const sx of [-28, 28]) PZ.forEach(z => { poles.push([sx, z]); ob(sx, z, .35); });
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .12, 6.4, 6).translate(0, 3.2, 0), wood, poles.length), q = new THREE.Object3D();
    poles.forEach(([x, z], i) => { q.position.set(x, 0, z); q.updateMatrix(); pm.setMatrixAt(i, q.matrix); }); pm.castShadow = true; root.add(pm);
    for (const sx of [-28, 28]) for (let k = 0; k < PZ.length - 1; k++) for (let j = 0; j < 10; j++) { const u = (j + .5) / 10; bulbPts.push([sx, 6.1 - Math.sin(u * Math.PI) * 1.1, lerp(PZ[k], PZ[k + 1], u)]); }
    // and three strands across the back, behind the projector, so the seats keep a clear view
    for (const z of [-38]) for (let j = 0; j < 40; j++) { const u = (j + .5) / 40; bulbPts.push([lerp(-28, 28, u), 6.1 - Math.sin(u * Math.PI) * 1.8, z]); }
    const sb = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bulbPts.length), SC = [0xffb35a, 0xff4fa8, 0x46f1ff, 0xffd23f, 0x9dff3a], c = new THREE.Color();
    bulbPts.forEach(([x, y, z], i) => { q.position.set(x, y, z); q.updateMatrix(); sb.setMatrixAt(i, q.matrix); sb.setColorAt(i, c.setHex(SC[i % 5])); });
    sb.userData.base = bulbPts.map((_, i) => new THREE.Color(SC[i % 5])); root.add(sb); parts.strings = sb;
    // the wires
    const wp = []; for (const sx of [-28, 28]) for (let k = 0; k < PZ.length - 1; k++) { const a = []; for (let j = 0; j <= 10; j++) { const u = j / 10; a.push(new THREE.Vector3(sx, 6.15 - Math.sin(u * Math.PI) * 1.1, lerp(PZ[k], PZ[k + 1], u))); } wp.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(a), 10, .02, 3)); }
    { const a = []; for (let j = 0; j <= 20; j++) { const u = j / 20; a.push(new THREE.Vector3(lerp(-28, 28, u), 6.15 - Math.sin(u * Math.PI) * 1.8, -38)); } wp.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(a), 24, .02, 3)); }
    root.add(new THREE.Mesh(mergeGeometries(wp), black));
  }

  // --- Pop Star Popcorn: a striped cart at (−14, −34), its counter on the aisle side
  {
    const z = -34, x = -14, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI / 2; // the cart's front (+Z) looks at the aisle (+X)
    const wht = X.mat(0xf4efe6, { roughness: .6 }), rd = X.mat(0xd7263d, { roughness: .55 });
    for (let k = 0; k < 6; k++) g.add(new THREE.Mesh(box(.4, 1, 1.3, -1 + k * .4, .9, 0), k % 2 ? wht : rd));
    g.add(new THREE.Mesh(box(2.5, .12, 1.5, 0, 1.46, 0), gold), new THREE.Mesh(box(2.5, .1, 1.4, 0, .36, 0), black));
    const glass = new THREE.Mesh(box(1.4, .9, 1, -.3, 1.98, 0), new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffd27a, emissiveIntensity: .55, roughness: .3 })); g.add(glass);
    for (let k = 0; k < 18; k++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(.09, 0), X.mat(0xfffbe8, { roughness: .9 })); p.position.set(-.3 + R(-.6, .6), 2.48 + R(0, .08), R(-.4, .4)); g.add(p); }
    for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .12, 16), black); wh.rotation.x = Math.PI / 2; wh.position.set(.6, .42, s * .72); g.add(wh); }
    g.add(new THREE.Mesh(box(.08, 1.6, .08, 1.15, 2.3, .62), gold), new THREE.Mesh(box(.08, 1.6, .08, 1.15, 2.3, -.62), gold), new THREE.Mesh(box(.08, 1.6, .08, -1.15, 2.3, .62), gold), new THREE.Mesh(box(.08, 1.6, .08, -1.15, 2.3, -.62), gold));
    for (let k = 0; k < 8; k++) { const s = new THREE.Mesh(box(2.8 / 8, .08, 1.9, -1.4 + (k + .5) * 2.8 / 8, 3.12, 0), k % 2 ? wht : rd); s.rotation.x = .08; g.add(s); }
    const lab = canvasTex(512, 128); drawCartSign(lab.g); const lp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshStandardMaterial({ map: lab.t, roughness: .6, emissive: 0xffffff, emissiveMap: lab.t, emissiveIntensity: .4 }));
    lp.position.set(0, 3.55, .1); const lp2 = lp.clone(); lp2.rotation.y = Math.PI; lp2.position.z = -.1; g.add(lp, lp2, new THREE.Mesh(box(2.5, .7, .12, 0, 3.55, 0), rd));
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, .3), toneMapped: false })); star.position.set(0, 4.15, 0); star.scale.set(1, 1.2, .4); g.add(star); parts.cartStar = star;
    root.add(g); ob(x, z, 1.5);
    const pos = W3(x, 0, z), counter = W3(x + 2.2, 0, z), front = W3(x + 3.2, 0, z);
    if (X.FOOD) X.FOOD.push({ id: 'popstar', name: 'Pop Star Popcorn', dish: 'bucket of popcorn', heal: 1, price: 8, icon: '🍿', fg: '#ffd23f', bg: '#3a0a14', a: 0xd7263d, b: 0xfff2b0,
      line: 'Still warm. Mostly butter.', pos, rot: ROT + Math.PI / 2, front, counter });
    // the vendor, in a star hat of sorts
    try {
      const v = X.makeCharacter({ kind: 'mage', mask: false, cull: false, body: 0xd7263d, cape: 0xffd23f, hat: 0xffd23f, skin: 0xd9a982, neon: 0xffd23f });
      v.g.position.copy(W3(x - .2, 0, z + 1.9)); v.g.rotation.y = ROT + Math.PI / 2; X.scene.add(v.g); parts.vendor = v;
    } catch (e) { console.warn('popcorn vendor', e); }
  }

  if (!OLD) palace(root);
  X.scene.add(root); parts.root = root;

  // --- the evening audience: twelve film fans (never in the front-row middle seat)
  const TINT = [0xff8cc6, 0x8cf3ff, 0xffe68c, 0xc3a8ff, 0xffab7a, 0x9effcf, 0xa9b0ff, 0xff8080], SK = [0xf0d0b8, 0xd9a982, 0xb07a52, 0x8a5a3a, 0x6a432b], KD = ['rogue', 'barbarian', 'knight', 'mage', 'hooded'], NE = [0xff4fa8, 0x46f1ff, 0xb4ff39, 0xffd23f, 0x9b6bff];
  for (let i = 0; i < 12; i++) {
    try {
      const c = X.makeCharacter({ kind: KD[i % 5], mask: false, body: TINT[i % 8], cape: TINT[(i * 3 + 1) % 8], hat: TINT[(i * 5 + 2) % 8], skin: SK[i % 5], neon: NE[i % 5] });
      c.g.visible = false; X.scene.add(c.g); parts.aud.push({ c, seat: null, t: R(0, 3) });
    } catch (e) { console.warn('audience', e); break; }
  }
}

// ---- the picture palace round it all: a gold shell over the screen, two candy columns with onion tops, a red pelmet, paper lanterns down the
// aisle, and a floor of rugs. The columns stand where the curtains already stop you; the lanterns hang from thin hooks beside the seats.
function rugs() {
  const R2 = canvasTex(1664, 1280), g = R2.g, k = 32, P = [['#c8385a', '#ffc24a', '#5a2a6a', '#fff0d0'], ['#2a8a9a', '#ffd88a', '#c8385a', '#fff0d0'], ['#e8843a', '#6a2a5a', '#ffd88a', '#fff0d0'], ['#6a3a9a', '#ff9ab0', '#2a8a9a', '#fff0d0']];
  g.fillStyle = '#d99a62'; g.fillRect(0, 0, 1664, 1280);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const x = i < 2 ? 14 + i * 384 : 894 + (i - 2) * 384, y = 14 + j * 254, w = 368, h = 236, c = P[(i * 3 + j) % 4]; g.save(); g.beginPath(); g.roundRect(x, y, w, h, 18); g.clip(); g.fillStyle = c[0]; g.fillRect(x, y, w, h); g.strokeStyle = c[1]; g.lineWidth = 12; g.strokeRect(x + 16, y + 16, w - 32, h - 32); g.strokeStyle = c[2]; g.lineWidth = 6; g.strokeRect(x + 32, y + 32, w - 64, h - 64);
    for (let q = 0; q < 3; q++) { const cx = x + w * (.25 + q * .25), cy = y + h / 2, s = q === 1 ? 62 : 40; for (const [m, col] of [[1, c[1]], [.68, c[2]], [.38, c[3]]]) { g.fillStyle = col; g.beginPath(); for (let a = 0; a < 16; a++) { const r = s * m * (a % 2 ? .74 : 1), t = a / 16 * TAU; g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); } g.fill(); } }
    g.fillStyle = 'rgba(255,236,200,.05)'; for (let q = 0; q < h; q += 6) g.fillRect(x, y + q, w, 2); g.restore(); }
  return new THREE.MeshStandardMaterial({ map: R2.t, roughness: 1 });
}
function palace(root) {
  const { w, h, y, z } = SCR, gold = 0xffc23c, solid = [], glowing = [], top = y + h / 2 + .6; parts.night = [];
  const mesh = (list, m, sh) => { const o = new THREE.Mesh(bits(list), m); o.castShadow = !!sh; o.receiveShadow = true; root.add(o); if (m.userData.night) parts.night.push(m.userData.night); return o; };
  // the shell: seven rounded rays, alternating, with a star in front
  for (let i = -4; i <= 4; i++) { const a = i / 4 * 1.28, L = 6.4 - Math.abs(i) * .55; glowing.push([slabs([[-.55, 0], [-1.05, L * .72], [-.8, L * .92], [0, L], [.8, L * .92], [1.05, L * .72], [.55, 0]], .7, .2), 0, top - .4, z + .55 + Math.abs(i) * .04, 1, 1, 1, 0, 0, -a, [0xffc23c, 0xff5a7a, 0xffe6b0, 0x35c4c0][Math.abs(i) % 4]]); }
  const star = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .85 : 1.9; star.push([+(Math.cos(a) * r).toFixed(3), +(Math.sin(a) * r).toFixed(3)]); } glowing.push([slabs(star, .7, .2), 0, top + 1.3, z - .15, 1, 1, 1, 0, 0, 0, 0xfff0b0]);
  solid.push([new THREE.CapsuleGeometry(.5, w + 3, 4, 10), 0, top + .1, z - .05, 1, 1, 1, 0, 0, Math.PI / 2, gold]);
  for (const s of [-1, 1]) { const x = s * (w / 2 + 3.9), zz = z + .4;
    solid.push([turn([[1.5, 0], [1.6, .5], [1.2, .9], [1.0, 1.2], [1.0, 11.6], [1.3, 12], [1.7, 12.6], [1.7, 13]], 18), x, 0, zz, 1, 1, 1, 0, 0, 0, 0xffe2c0]);
    for (let i = 0; i < 5; i++) glowing.push([new THREE.TorusGeometry(1.06, .26, 7, 20), x, 2.3 + i * 2.1, zz, 1, 1, 1, Math.PI / 2, 0, 0, i % 2 ? 0x35c4c0 : 0xff5a7a]);
    glowing.push([turn([[1.2, 0], [1.75, .9], [1.65, 1.8], [.9, 2.9], [.3, 3.7], [.12, 4.6], [0, 4.7]], 14), x, 13, zz, 1, 1, 1, 0, 0, 0, s < 0 ? 0xff5a7a : 0x35c4c0], [new THREE.SphereGeometry(.4, 12, 9), x, 18, zz, 1, 1, 1, 0, 0, 0, gold]); }
  mesh(solid, painted(0, .1), true); mesh(glowing, painted(.02, .75), true);
  const pel = new THREE.Mesh(pleats(w + 1.4, 1.7, 20, .13, 0), X.mat(0xc81e44, { roughness: .8, side: THREE.DoubleSide })); pel.position.set(0, top - .3, z - .35); root.add(pel);
  // lanterns down the aisle
  const paper = turn(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [+(Math.sin(a) * .4 * (i % 2 ? 1 : .95)).toFixed(3), +(-Math.cos(a) * .38).toFixed(3)]; }), 20), rib = new THREE.TorusGeometry(1, .035, 5, 20).rotateX(Math.PI / 2);   // round, with paper ribs
  const post = [], lan = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = s * 2.35, zz = -13.6 + i * 7; post.push([tube([[x, 0, zz], [x, 2.5, zz], [x - s * .12, 2.95, zz], [x - s * .5, 3.05, zz], [x - s * .72, 2.85, zz]], .055, 14, 6), 0, 0, 0, 1, 1, 1, 0, 0, 0, 0x5a2a4a], [turn([[.3, 0], [.22, .12], [.08, .2]], 10), x, 0, zz, 1, 1, 1, 0, 0, 0, gold]); const c = [0xffb04a, 0xff7a6a, 0xffd86a][i % 3]; lan.push([paper, x - s * .72, 2.42, zz, 1, 1, 1, 0, 0, 0, c]); for (const y of [-.24, -.09, .09, .24]) { const r = .4 * Math.sqrt(1 - (y / .38) ** 2); lan.push([rib, x - s * .72, 2.42 + y, zz, r, 1, r, 0, 0, 0, [0xc85a1e, 0xc03a3a, 0xc8861e][i % 3]]); } for (const y of [-.38, .38]) post.push([new THREE.CylinderGeometry(.13, .13, .09, 10), x - s * .72, 2.42 + y, zz, 1, 1, 1, 0, 0, 0, gold]); const p = W3(x, 0, zz); LF.add(p.x, p.z, c, 5.5, .85); }
  mesh(post, painted(0, .05)); mesh(lan, painted(.12, .8));
  for (const [x, zz, r, k] of [[0, 30, 15, .9], [-10, 24, 12, .55], [10, 24, 12, .55]]) { const p = W3(x, 0, zz); LF.add(p.x, p.z, 0x9ac4ff, r, k); }
  for (const s of [-1, 1]) for (const zz of [-12, 6, 22]) { const p = W3(s * 21, 0, zz); LF.add(p.x, p.z, zz === 6 ? 0xff7ab0 : 0xffa24a, 12, .8); }
}
// the projector's light seen in the dust: soft at the sides, brightest at the lens, slow swirls of dust drifting through
function hazeBeam(lx, ly, lz) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { opacity: { value: 0 }, t: { value: 0 }, L: { value: new THREE.Vector3(lx, ly, lz) }, D: { value: new THREE.Vector3(0, SCR.y, SCR.z) } },
    vertexShader: 'varying vec3 vP,vW,vN;void main(){vP=position;vN=normalMatrix*normal;vec4 w=modelViewMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*w;}',
    fragmentShader: `uniform float opacity,t;uniform vec3 L,D;varying vec3 vP,vW,vN;float h(vec2 p){return fract(sin(dot(p,vec2(12.7,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float u=clamp((vP.z-L.z)/(D.z-L.z),0.,1.);float d=.55*n(vP.xz*.35+vec2(t*.12,-t*.2)+vP.y*.4)+.45*n(vP.xy*.9+vec2(-t*.18,t*.07)+vP.z*.5);float k=mix(1.5,.42,pow(u,.5))*(.45+.9*d);k*=smoothstep(.4,5.,-vW.z)*(1.-smoothstep(.55,1.,u*.9))*pow(abs(dot(normalize(vN),normalize(vW))),1.6)*1.7;gl_FragColor=vec4(vec3(.80,.88,1.)*k*opacity,1.);}` });
  Object.defineProperty(m, 'opacity', { get() { return m.uniforms.opacity.value; }, set(v) { if (m.uniforms) m.uniforms.opacity.value = v; } }); return m;
}

function drawCartSign(g) {
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#d7263d'); gr.addColorStop(1, '#8a0f24'); g.fillStyle = gr; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#ffd23f'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#fff6d8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 50px Rubik, system-ui, sans-serif'; g.fillText('POP STAR POPCORN', 256, 58);
  g.font = '600 22px Rubik, system-ui, sans-serif'; g.fillStyle = '#ffd23f'; g.fillText('★ $8 a bucket ★', 256, 102);
}

// ================= the drawing kit (a 960×480 canvas; y grows down, the ground is usually at y 380) =================
const FW = 960, FH = 480, GY = 380;
const FONT = 'Rubik, system-ui, sans-serif', DISPLAY = '"Rubik Dirt", Rubik, system-ui, sans-serif';
const ease = u => u * u * (3 - 2 * u);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const K = {
  sky(g, a, b, c) { const gr = g.createLinearGradient(0, 0, 0, FH); gr.addColorStop(0, a); gr.addColorStop(.72, b || a); gr.addColorStop(1, c || b || a); g.fillStyle = gr; g.fillRect(0, 0, FW, FH); },
  stars(g, t, n = 90, a = 1) { g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const x = (i * 137.5 + 40) % FW, y = (i * 71.3 + 11) % 300, k = .5 + .5 * Math.sin(t * 2.2 + i * 1.7); g.globalAlpha = a * (.25 + .75 * k); const s = i % 7 ? 2 : 3; g.fillRect(x, y, s, s); } g.globalAlpha = 1; },
  sun(g, x, y, r, col = '#ffd23f') { const gr = g.createRadialGradient(x, y, r * .2, x, y, r * 2.4); gr.addColorStop(0, 'rgba(255,230,140,.7)'); gr.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = gr; g.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5); g.fillStyle = col; K.disc(g, x, y, r); },
  disc(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); },
  ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); },
  line(g, pts, w, col) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); },
  poly(g, pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); },
  moon(g, x, y, r, o = {}) {
    const gr = g.createRadialGradient(x, y, r * .8, x, y, r * 2); gr.addColorStop(0, 'rgba(255,245,200,.35)'); gr.addColorStop(1, 'rgba(255,245,200,0)'); g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    if (o.feather) K.feather(g, x + r * .82, y - r * .55, r * .9, .5);
    g.fillStyle = '#fff4c8'; K.disc(g, x, y, r); g.fillStyle = 'rgba(200,190,150,.55)'; for (const [a, b, c] of [[-.4, -.3, .16], [.35, .4, .12], [.1, -.55, .09], [-.5, .45, .1]]) K.disc(g, x + a * r, y + b * r, c * r);
    if (o.face) {
      g.fillStyle = '#5a4a2a'; const bl = o.blink ? .15 : 1; K.ell(g, x - r * .3, y - r * .12, r * .07, r * .1 * bl); K.ell(g, x + r * .3, y - r * .12, r * .07, r * .1 * bl);
      g.strokeStyle = '#5a4a2a'; g.lineWidth = r * .06; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + r * .12, r * .32, .2 * Math.PI, .8 * Math.PI); g.stroke();
      g.fillStyle = 'rgba(255,120,120,.35)'; K.disc(g, x - r * .5, y + r * .15, r * .1); K.disc(g, x + r * .5, y + r * .15, r * .1);
    }
  },
  feather(g, x, y, s, rot) { g.save(); g.translate(x, y); g.rotate(rot); const gr = g.createLinearGradient(0, -s, 0, s * .4); gr.addColorStop(0, '#ffd23f'); gr.addColorStop(.5, '#ff6b35'); gr.addColorStop(1, '#d7263d'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, s * .4); g.quadraticCurveTo(s * .3, -s * .2, 0, -s); g.quadraticCurveTo(-s * .3, -s * .2, 0, s * .4); g.fill(); K.line(g, [[0, s * .45], [0, -s * .8]], 2, '#7a1a10'); g.restore(); },
  ground(g, col = '#d9b98a', y = GY) { g.fillStyle = col; g.fillRect(0, y, FW, FH - y); },
  dunes(g, s, y, col, amp = 26, f = .006) { g.fillStyle = col; g.beginPath(); g.moveTo(0, FH); for (let x = 0; x <= FW; x += 16) g.lineTo(x, y - amp * (.6 + .4 * Math.sin((x + s) * f) * Math.sin((x + s) * f * .37 + 1))); g.lineTo(FW, FH); g.closePath(); g.fill(); },
  tents(g, s, y, sc = 1, dark) {
    const C = dark ? ['#3a2a4a', '#2a2a40', '#4a2a3a'] : ['#ff6b35', '#46a1ff', '#ffd23f', '#ff4fa8', '#2ee59d', '#9b6bff'], step = 130 * sc;
    for (let i = -1; i < FW / step + 2; i++) {
      const k = Math.floor(i + s / step), x = i * step - (s % step + step) % step, c = C[((k % C.length) + C.length) % C.length], w = (70 + (k * 37 % 30)) * sc, h = (52 + (k * 13 % 20)) * sc;
      if (k % 3 === 0) { g.fillStyle = c; g.beginPath(); g.arc(x, y, w * .55, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 8 * sc, y - 22 * sc, 16 * sc, 22 * sc); }
      else { K.poly(g, [[x - w / 2, y], [x, y - h], [x + w / 2, y]], c); K.poly(g, [[x - 8 * sc, y], [x, y - h * .45], [x + 8 * sc, y]], 'rgba(0,0,0,.3)'); }
      if (dark && k % 2) { g.fillStyle = 'rgba(255,200,90,.9)'; K.disc(g, x + 14 * sc, y - 12 * sc, 3 * sc); }
    }
  },
  man(g, x, y, s, o = {}) { // the Man on his base; o.hat (0..1 tip), o.glow
    g.save(); g.translate(x, y); g.scale(s, s);
    K.poly(g, [[-70, 0], [70, 0], [52, -46], [-52, -46]], '#7a5a3a'); g.fillStyle = '#5a3e26'; for (let i = -2; i <= 2; i++) g.fillRect(i * 22 - 3, -44, 6, 44);
    const c = o.glow ? '#8ff3ff' : '#c8a070', w = 9;
    K.line(g, [[-18, -46], [-8, -110], [0, -150], [8, -110], [18, -46]], w, c); K.line(g, [[0, -150], [0, -215]], w + 3, c);
    K.line(g, [[0, -200], [-40, -250], [-52, -300]], w, c); K.line(g, [[0, -200], [40, -250], [52, -300]], w, c);
    K.poly(g, [[0, -270], [-17, -238], [0, -218], [17, -238]], c);
    if (o.glow) { g.globalAlpha = .25; K.line(g, [[0, -150], [0, -215]], 26, '#46f1ff'); g.globalAlpha = 1; }
    if (o.hat != null) K.hat(g, 0, -268 - o.hat * 30, 1.05, -o.hat * .3);
    g.restore();
  },
  hat(g, x, y, s, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.fillStyle = '#1a1420'; g.fillRect(-46, -6, 92, 12); g.fillRect(-30, -76, 60, 72); g.fillStyle = '#d7263d'; g.fillRect(-30, -22, 60, 12); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-24, -72, 8, 48); g.restore(); },
  phoenix(g, x, y, s, flap, o = {}) { // faces right; flap is a phase
    g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s); if (o.rot) g.rotate(o.rot);
    const a = Math.sin(flap) * .9;
    for (let i = 0; i < 3; i++) { const c = ['#ffd23f', '#ff6b35', '#d7263d'][i], w = Math.sin(flap * 1.3 + i) * 6; g.fillStyle = c; g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(-60, -14 + i * 12 + w, -92 + i * 6, -6 + i * 14 + w); g.quadraticCurveTo(-60, 4 + i * 6, -28, 8); g.fill(); }
    const wing = (k, col) => { g.save(); g.translate(-4, -8); g.rotate(-a * k); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-20, -50, -58, -66); g.quadraticCurveTo(-34, -36, -40, -22); g.quadraticCurveTo(-22, -16, 0, 6); g.fill(); g.restore(); };
    wing(.8, '#c41e2e');
    g.fillStyle = '#ff4a26'; K.ell(g, 0, 0, 36, 20); g.fillStyle = '#ffb020'; K.ell(g, 6, 7, 22, 9);
    g.fillStyle = '#ffb020'; K.disc(g, 32, -16, 16);
    for (let i = 0; i < 3; i++) K.poly(g, [[22 + i * 7, -28], [20 + i * 9, -46 - i * 3 + Math.sin(flap * 2 + i) * 3], [30 + i * 7, -28]], ['#ff6b35', '#ffd23f', '#ff3b2e'][i]);
    K.poly(g, [[44, -20], [62, -14], [44, -9]], '#ffe14a');
    g.fillStyle = '#fff'; K.disc(g, 36, -19, 5.5); g.fillStyle = '#1a0a08'; K.disc(g, 37.5, -19, 3);
    wing(1, '#ff7a2e');
    if (o.hold) o.hold(g);
    g.restore();
  },
  person(g, x, y, s, col, o = {}) { // a round little person, feet at y; o: walk (phase), dance (phase), up (arms up), hat, skin, flip, face
    g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s);
    const wk = o.walk != null ? Math.sin(o.walk) : 0, dn = o.dance != null ? Math.sin(o.dance) : 0, bob = o.dance != null ? Math.abs(Math.cos(o.dance)) * 6 : o.walk != null ? Math.abs(Math.cos(o.walk)) * 3 : 0;
    g.translate(0, -bob);
    K.line(g, [[-7, -34], [-7 - wk * 13 - dn * 6, 0 + bob]], 7, '#2a2030'); K.line(g, [[7, -34], [7 + wk * 13 + dn * 6, 0 + bob]], 7, '#2a2030');
    const sk = o.skin || '#f0c8a0';
    const arm = (sx, ph) => { const up = o.up ? 1 : o.dance != null ? .5 + .5 * Math.sin(o.dance + ph) : 0, sw = o.walk != null ? Math.sin(o.walk + ph) * .5 : 0; const ax = sx * (16 + 10 * (1 - up)), ay = -64 - up * 52 + (1 - up) * 34; K.line(g, [[sx * 12, -76], [ax + sw * 8, ay]], 7, col); g.fillStyle = sk; K.disc(g, ax + sw * 8, ay, 5); };
    arm(-1, 0); arm(1, Math.PI);
    g.fillStyle = col; g.beginPath(); g.roundRect(-17, -92, 34, 62, 14); g.fill();
    if (o.badge) { g.fillStyle = '#ffd23f'; K.disc(g, -7, -74, 4); }
    g.fillStyle = sk; K.disc(g, 0, -106, 15);
    if (o.face !== false) { g.fillStyle = '#2a1a10'; K.disc(g, 5, -108, 2.2); K.disc(g, -5, -108, 2.2); g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.beginPath(); o.oh ? g.arc(0, -98, 3.5, 0, TAU) : g.arc(0, -101, 6, .15 * Math.PI, .85 * Math.PI); g.stroke(); }
    const h = o.hat;
    if (h === 'ranger') { g.fillStyle = '#8a6a3a'; g.fillRect(-24, -120, 48, 5); K.poly(g, [[-12, -120], [-9, -134], [0, -137], [9, -134], [12, -120]], '#a07a44'); }
    else if (h === 'cap') { g.fillStyle = o.hatCol || '#d7263d'; g.beginPath(); g.arc(0, -114, 14, Math.PI, 0); g.fill(); g.fillRect(0, -116, 22, 4); }
    else if (h === 'bunny') { g.fillStyle = '#fff'; K.ell(g, -8, -134, 5, 18, -.2); K.ell(g, 8, -134, 5, 18, .2); g.fillStyle = '#ffb0d0'; K.ell(g, -8, -134, 2.5, 12, -.2); K.ell(g, 8, -134, 2.5, 12, .2); }
    else if (h === 'top') K.hat(g, 0, -118, .32);
    else if (h === 'cowboy') { g.fillStyle = o.hatCol || '#7a4a2a'; K.ell(g, 0, -118, 24, 5); g.fillRect(-11, -134, 22, 16); }
    if (o.hold) o.hold(g);
    g.restore();
  },
  ranger(g, x, y, s, o = {}) { K.person(g, x, y, s, '#b08a52', Object.assign({ hat: 'ranger', badge: true, skin: '#e8b890' }, o)); },
  dog(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); const w = Math.sin(t * 14) * 4; g.fillStyle = '#8a5a32'; K.ell(g, 0, -22, 26, 12); for (const lx of [-16, -8, 10, 18]) g.fillRect(lx - 3, -14, 6, 14 + (lx % 2 ? w * .3 : -w * .3)); K.disc(g, 26, -32, 11); K.ell(g, 20, -38, 5, 9, -.5); g.fillStyle = '#2a1a10'; K.disc(g, 30, -34, 2); K.disc(g, 37, -30, 3); K.line(g, [[-24, -26], [-36, -36 + w]], 5, '#8a5a32'); g.restore(); },
  cow(g, x, y, s, o = {}) {
    g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s); const t = o.t || 0;
    g.fillStyle = '#fbfaf4'; g.beginPath(); g.roundRect(-46, -74, 92, 46, 20); g.fill();
    g.fillStyle = '#1a1414'; K.ell(g, -18, -58, 13, 9, .3); K.ell(g, 20, -48, 9, 7, -.2); K.ell(g, 2, -68, 7, 5);
    for (const lx of [-34, -18, 18, 34]) { g.fillStyle = '#fbfaf4'; g.fillRect(lx - 5, -32, 10, 32); g.fillStyle = '#3a2a2a'; g.fillRect(lx - 5, -6, 10, 6); }
    K.line(g, [[-46, -66], [-60, -48 + Math.sin(t * 5) * 6]], 4, '#fbfaf4');
    g.fillStyle = '#fbfaf4'; K.ell(g, 52, -78, 20, 17); g.fillStyle = '#ffb8c8'; K.ell(g, 60, -68, 14, 9);
    g.fillStyle = '#e8d8a0'; K.poly(g, [[40, -92], [34, -106], [46, -94]], '#e8d8a0'); K.poly(g, [[58, -94], [66, -108], [64, -92]], '#e8d8a0');
    if (o.shades) { g.fillStyle = '#111'; g.fillRect(40, -86, 30, 4); K.ell(g, 46, -82, 8, 6); K.ell(g, 64, -82, 8, 6); g.fillStyle = 'rgba(120,220,255,.6)'; K.ell(g, 44, -84, 3, 2); }
    else { g.fillStyle = '#1a1414'; K.disc(g, 46, -82, 3); K.disc(g, 62, -82, 3); }
    if (o.case) { g.fillStyle = o.case; g.beginPath(); g.roundRect(-20, -26, 40, 26, 4); g.fill(); g.fillStyle = '#1a1414'; g.fillRect(-8, -32, 16, 6); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-14, -16, 28, 3); }
    g.restore();
  },
  ufo(g, x, y, s, t, beam) {
    g.save(); g.translate(x, y); g.scale(s, s);
    if (beam) { const gr = g.createLinearGradient(0, 0, 0, beam); gr.addColorStop(0, 'rgba(157,255,58,.55)'); gr.addColorStop(1, 'rgba(157,255,58,.08)'); g.fillStyle = gr; g.beginPath(); g.moveTo(-22, 8); g.lineTo(22, 8); g.lineTo(70, beam); g.lineTo(-70, beam); g.fill(); }
    g.fillStyle = '#9dff3a'; g.beginPath(); g.arc(0, -10, 26, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; K.ell(g, -8, -22, 7, 4, -.4);
    g.fillStyle = '#aab4c0'; K.ell(g, 0, 0, 74, 18); g.fillStyle = '#7a8494'; K.ell(g, 0, 6, 60, 8);
    for (let i = 0; i < 7; i++) { g.fillStyle = (Math.floor(t * 6) + i) % 3 ? '#ffd23f' : '#ff4fa8'; K.disc(g, -54 + i * 18, 2, 4.5); }
    g.restore();
  },
  wheel(g, x, y, r, t) { g.fillStyle = '#1a1414'; K.disc(g, x, y, r); g.fillStyle = '#8a8e96'; K.disc(g, x, y, r * .45); K.line(g, [[x + Math.cos(t) * r * .8, y + Math.sin(t) * r * .8], [x - Math.cos(t) * r * .8, y - Math.sin(t) * r * .8]], 3, '#555'); },
  car(g, kind, x, y, s, t, o = {}) { // art cars: 'snail' | 'fish' | 'galleon'; feet at y
    g.save(); g.translate(x, y); g.scale(s, s); const roll = t * 2;
    if (kind === 'snail') {
      g.fillStyle = '#9dff3a'; g.beginPath(); g.roundRect(-70, -34, 150, 22, 10); g.fill();
      K.line(g, [[60, -30], [70, -62]], 5, '#9dff3a'); K.line(g, [[72, -30], [86, -60]], 5, '#9dff3a'); g.fillStyle = '#111'; K.disc(g, 70, -64, 5); K.disc(g, 86, -62, 5);
      g.fillStyle = '#ff9a3a'; K.disc(g, -10, -70, 44); g.strokeStyle = '#a0521a'; g.lineWidth = 6; g.beginPath(); for (let a = 0; a < 12; a += .2) { const r = 40 - a * 3.2; g.lineTo(-10 + Math.cos(a + 1) * r, -70 + Math.sin(a + 1) * r); } g.stroke();
      for (let i = 0; i < 5; i++) { g.fillStyle = ['#ff4fa8', '#46f1ff', '#ffd23f'][i % 3]; K.disc(g, -46 + i * 18, -30, 3); }
      K.wheel(g, -46, -8, 10, roll); K.wheel(g, 50, -8, 10, roll);
    } else if (kind === 'fish') {
      g.fillStyle = '#46a1ff'; g.beginPath(); g.ellipse(0, -62, 80, 40, 0, 0, TAU); g.fill();
      K.poly(g, [[-74, -62], [-118, -96 + Math.sin(t * 4) * 6], [-108, -62], [-118, -28 + Math.sin(t * 4) * 6]], '#2a6ad8');
      g.fillStyle = '#9b6bff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-34 + i * 22, -62, 12, -Math.PI / 2, Math.PI / 2); g.fill(); }
      g.fillStyle = '#fff'; K.disc(g, 52, -72, 12); g.fillStyle = '#111'; K.disc(g, 55, -72, 6); g.strokeStyle = '#1a3a8a'; g.lineWidth = 3; g.beginPath(); g.arc(70, -52, 8, 0, Math.PI); g.stroke();
      K.poly(g, [[-10, -100], [20, -118], [26, -98]], '#2a6ad8');
      K.wheel(g, -40, -14, 13, roll); K.wheel(g, 40, -14, 13, roll);
    } else {
      g.fillStyle = '#7a4a22'; g.beginPath(); g.moveTo(-100, -70); g.lineTo(100, -70); g.lineTo(80, -24); g.lineTo(-84, -24); g.closePath(); g.fill();
      g.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) K.disc(g, -66 + i * 26, -48, 5);
      K.poly(g, [[-100, -70], [-110, -96], [-70, -70]], '#7a4a22');
      for (const [mx, h] of [[-30, 150], [34, 120]]) { K.line(g, [[mx, -70], [mx, -70 - h]], 5, '#4a2a12'); g.fillStyle = '#f4efe6'; g.beginPath(); g.moveTo(mx - 40, -80 - h * .85); g.quadraticCurveTo(mx + (o.wind || 10), -76 - h * .5, mx - 40, -78); g.lineTo(mx + 38, -78); g.quadraticCurveTo(mx + 38 + (o.wind || 10), -76 - h * .5, mx + 38, -80 - h * .85); g.closePath(); g.fill(); }
      K.poly(g, [[-30, -220], [-30, -200], [-4, -210]], '#ff4fa8');
      for (const wx2 of [-60, -10, 40]) K.wheel(g, wx2, -14, 12, roll);
    }
    g.restore();
  },
  balloon(g, x, y, s, col = '#ff3b2e', sx, sy) { // sx, sy: where the string ends (default: hangs down)
    const ex = sx != null ? sx : x + 4, ey = sy != null ? sy : y + 80 * s;
    g.strokeStyle = '#eee'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 30 * s); g.quadraticCurveTo(x - 10 * s, (y + ey) / 2, ex, ey); g.stroke();
    g.fillStyle = col; K.ell(g, x, y, 22 * s, 28 * s); K.poly(g, [[x - 4 * s, y + 30 * s], [x, y + 24 * s], [x + 4 * s, y + 30 * s]], col);
    g.fillStyle = 'rgba(255,255,255,.45)'; K.ell(g, x - 8 * s, y - 10 * s, 5 * s, 9 * s, -.4);
  },
  porta(g, x, y, s, open = 0, col = '#2c6fd1') {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = col; g.fillRect(-30, -140, 60, 140); g.fillStyle = '#e8ecf4'; g.fillRect(-34, -150, 68, 12);
    g.fillStyle = '#163a7a'; g.fillRect(-24, -128, 48 * (1 - open), 124); g.fillStyle = '#ffd23f'; K.disc(g, -12, -116, 5);
    if (open > 0) { g.fillStyle = '#1a2a4a'; g.fillRect(-24 + 48 * (1 - open), -128, 48 * open, 124); }
    g.restore();
  },
  tricycle(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); K.wheel(g, 22, -18, 18, t * 8); K.wheel(g, -20, -8, 8, t * 12); K.line(g, [[22, -18], [10, -46], [-20, -30], [-20, -8]], 5, '#d7263d'); K.line(g, [[10, -46], [18, -56]], 4, '#888'); g.restore(); },
  tumbleweed(g, x, y, r, t) { g.save(); g.translate(x, y - r); g.rotate(t * 4); g.strokeStyle = '#a8854a'; g.lineWidth = 2.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(0, 0, r, r * .5, i * .7, 0, TAU); g.stroke(); } g.restore(); },
  devil(g, x, y, h, t, a = 1) { g.save(); g.globalAlpha = a; for (let i = 0; i < 26; i++) { const k = i / 26, yy = y - k * h, w = 10 + k * k * 70, ph = t * 9 + i * .9; g.fillStyle = `rgba(${200 - i * 2},${170 - i * 2},${120},${.5 - k * .25})`; K.ell(g, x + Math.sin(ph) * w * .3 + Math.sin(t * 2 + k * 3) * 14, yy, w, 6); } g.restore(); },
  dome(g, x, y, r) { g.fillStyle = '#e6e2d8'; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); g.strokeStyle = 'rgba(80,80,90,.6)'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(x, y, r, Math.PI + i * .78, Math.PI + i * .78 + .01); g.lineTo(x, y); g.stroke(); } g.beginPath(); g.arc(x, y, r * .55, Math.PI, 0); g.stroke(); },
  whale(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#2f5f8a'; g.beginPath(); g.ellipse(0, -80, 110, 52, 0, 0, TAU); g.fill(); K.poly(g, [[-100, -80], [-150, -130 + Math.sin(t * 3) * 6], [-130, -80], [-150, -36 + Math.sin(t * 3) * 6]], '#2f5f8a'); g.fillStyle = '#dfe8ee'; K.ell(g, 20, -50, 74, 22); g.fillStyle = '#111'; K.disc(g, 64, -88, 6); K.wheel(g, -50, -16, 16, t * 2); K.wheel(g, 50, -16, 16, t * 2); g.restore(); },
  giraffe(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#f2b64a'; for (const lx of [-30, -16, 18, 32]) g.fillRect(lx - 4, -90, 8, 90); g.beginPath(); g.roundRect(-40, -130, 84, 44, 18); g.fill(); g.save(); g.translate(30, -120); g.rotate(-.25 + Math.sin(t) * .05); g.fillRect(-8, -150, 18, 150); g.beginPath(); g.roundRect(-10, -178, 46, 26, 10); g.fill(); g.restore(); g.fillStyle = '#a0601a'; for (const [a, b] of [[-20, -112], [6, -120], [24, -100], [-30, -100]]) K.disc(g, a, b, 7); g.restore(); },
  firework(g, x, y, r, u, col) { if (u <= 0 || u >= 1) return; const k = ease(u); g.globalAlpha = 1 - u; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; K.line(g, [[x + Math.cos(a) * r * k * .55, y + Math.sin(a) * r * k * .55 + u * 20], [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k + u * 24]], 3, col); } g.globalAlpha = 1; },
  puff(g, x, y, r, a = .6) { g.fillStyle = `rgba(230,210,170,${a})`; for (let i = 0; i < 5; i++) K.disc(g, x + Math.cos(i * 1.3) * r * .6, y + Math.sin(i * 2.1) * r * .25, r * (.5 + (i % 3) * .2)); },
  notes(g, x, y, t, col = '#ffd23f') { g.fillStyle = col; g.font = `600 30px ${FONT}`; for (let i = 0; i < 3; i++) { const k = (t * .7 + i / 3) % 1; g.globalAlpha = 1 - k; g.fillText(i % 2 ? '♪' : '♫', x + Math.sin(k * 6 + i) * 20, y - k * 80); } g.globalAlpha = 1; },
  wrap(g, text, maxW) { const words = text.split(' '), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; },
  caption(g, text, a = 1) { // the silent-film bar
    if (!text) return; g.font = `600 34px ${FONT}`; const L = K.wrap(g, text, 880), h = 22 + L.length * 40;
    g.globalAlpha = .82 * a; g.fillStyle = '#0c0907'; g.fillRect(0, FH - h, FW, h); g.globalAlpha = a;
    g.fillStyle = '#fff1d6'; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, FW / 2, FH - h + 31 + i * 40)); g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  },
  card(g, title, sub, u, o = {}) { // a title (or end) card with an ornate border
    g.fillStyle = o.bg || '#120c18'; g.fillRect(0, 0, FW, FH);
    g.strokeStyle = o.col || '#ffd23f'; g.lineWidth = 4; g.strokeRect(40, 40, FW - 80, FH - 80); g.lineWidth = 1.5; g.strokeRect(54, 54, FW - 108, FH - 108);
    for (const [x, y] of [[40, 40], [FW - 40, 40], [40, FH - 40], [FW - 40, FH - 40]]) { g.fillStyle = o.col || '#ffd23f'; K.disc(g, x, y, 9); }
    const a = clamp(u * 3, 0, 1) * clamp((1 - u) * 6, 0, 1); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = o.fg || '#fff1d6'; g.font = `400 ${o.size || 62}px ${DISPLAY}`; const L = K.wrap(g, title, 780); L.forEach((l, i) => g.fillText(l, FW / 2, FH / 2 - 20 - (L.length - 1) * 34 + i * 68));
    if (sub) { g.font = `600 26px ${FONT}`; g.fillStyle = o.col || '#ffd23f'; g.fillText(sub, FW / 2, FH / 2 + 30 + (L.length - 1) * 34 + 30); }
    g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (o.bird) K.phoenix(g, FW / 2, 110, .7, u * 30);
  },
  grain(g, t, a = .25) { g.fillStyle = `rgba(0,0,0,${a})`; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * FW, Math.random() * FH, 2, 2); g.fillStyle = `rgba(255,255,255,${a * .6})`; for (let i = 0; i < 20; i++) g.fillRect(Math.random() * FW, Math.random() * FH, 2, 2); if (Math.random() < .5) { g.fillStyle = `rgba(0,0,0,${a * .7})`; g.fillRect(Math.random() * FW, 0, 1.5, FH); } },
  sepia(g, a = .85) { g.globalCompositeOperation = 'color'; g.globalAlpha = a; g.fillStyle = '#a07a4a'; g.fillRect(0, 0, FW, FH); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; },
  vignette(g, a = .55) { const gr = g.createRadialGradient(FW / 2, FH / 2, FH * .35, FW / 2, FH / 2, FW * .62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, FW, FH); },
  iris(g, u) { if (u <= 0) return; g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, FW, FH); g.arc(FW / 2, FH / 2, Math.max(1, (1 - u) * 560), 0, TAU, true); g.fill('evenodd'); },
  fade(g, a, col = '#000') { if (a <= 0) return; g.globalAlpha = clamp(a, 0, 1); g.fillStyle = col; g.fillRect(0, 0, FW, FH); g.globalAlpha = 1; },
};
const daySky = g => { K.sky(g, '#5ab0f0', '#bfe3f7', '#f2dcb4'); };
const sunsetSky = g => { K.sky(g, '#3a1a5a', '#ff6b35', '#ffb35a'); };
const nightSky = (g, t) => { K.sky(g, '#05061a', '#14183a', '#2a1a3a'); K.stars(g, t); };
const camp = (g, s, t, night) => { K.dunes(g, s * .2, 300, night ? '#2a2236' : '#e6c99a', 24); K.tents(g, s * .5, 336, .8, night); K.ground(g, night ? '#3a2e3a' : '#d9b98a', 360); };

function drawPoster(g) { // the back of the screen
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#2a0b3a'); gr.addColorStop(1, '#6a1530'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = 'rgba(255,210,63,.12)'; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(512, 300); const a = i / 24 * TAU; g.lineTo(512 + Math.cos(a) * 900, 300 + Math.sin(a) * 900); g.lineTo(512 + Math.cos(a + .1) * 900, 300 + Math.sin(a + .1) * 900); g.fill(); }
  g.strokeStyle = '#ffd23f'; g.lineWidth = 10; g.strokeRect(14, 14, 996, 484);
  g.save(); g.scale(1024 / FW, 512 / FH); K.phoenix(g, FW / 2, 175, 1.5, 1.1); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff1d6'; let ps = 84; g.font = `400 ${ps}px ${DISPLAY}`; while (g.measureText('PHOENIX PICTURE PALACE').width > 790 && ps > 30) { ps -= 2; g.font = `400 ${ps}px ${DISPLAY}`; } g.fillText('PHOENIX PICTURE PALACE', 512, 340);
  g.font = `600 34px ${FONT}`; g.fillStyle = '#ffd23f'; g.fillText('films all day  ·  bring your own movie', 512, 420);
}

// ================= the films (all original). A scene = {d seconds, draw(g, u 0..1, t film seconds), cap} =================
const film = (id, title, sub, music, scenes, o = {}) => ({ id, title, sub, music, scenes, len: scenes.reduce((a, s) => a + s.d, 0), ...o });
const title = (t, sub, o) => ({ d: 5, draw: (g, u, tt) => K.card(g, t, sub, u, Object.assign({ bird: true }, o)) });
const theEnd = (d, line, o) => ({ d, draw: (g, u) => K.card(g, 'The End', line, u, o) });

// 1. Phoenix and the Runaway Balloon
const F1 = film('balloon', 'Phoenix and the Runaway Balloon', '70 s · music box', 'box', [
  title('Phoenix and the Runaway Balloon', 'a Phoenix Picture Palace short'),
  { d: 8, cap: 'One windy afternoon, a red balloon got away.', draw(g, u, t) {
    daySky(g); K.sun(g, 820, 90, 40); camp(g, 0, t);
    const let_ = seg(u, .25, .4), bx = 330 + let_ * 40 + seg(u, .4, 1) * 200, by = 200 - seg(u, .35, 1) * 260;
    K.person(g, 300, 400, 1, '#46a1ff', { skin: '#d9a982', up: u > .45, oh: u > .45 });
    K.balloon(g, bx, by, 1.2, '#ff3b2e', u < .3 ? 318 : bx + 4, u < .3 ? 300 : by + 90);
    if (u > .45) { g.font = `600 30px ${FONT}`; g.fillStyle = '#2a1a10'; g.fillText('Oh no!', 240, 250); }
  } },
  { d: 9, cap: 'Phoenix saw it go. "I\'ll get it!"', draw(g, u, t) {
    daySky(g); K.sun(g, 820, 90, 40); camp(g, t * 260, t);
    K.balloon(g, 700 + Math.sin(t) * 20, 140 + Math.sin(t * 1.3) * 15, 1.1);
    K.phoenix(g, 200 + u * 260, 220 + Math.sin(t * 3) * 18, 1, t * 9);
  } },
  { d: 9, cap: 'Over the tents. Past the Man. Higher and higher.', draw(g, u, t) {
    sunsetSky(g); K.sun(g, 760, 300, 50, '#ffb35a'); K.dunes(g, 0, 330, '#7a3a3a', 20); K.ground(g, '#a0604a', 360);
    K.man(g, 480 - u * 120, 372, 1, { glow: false });
    K.balloon(g, 560 + u * 200, 230 - u * 220, 1); K.phoenix(g, 200 + u * 420, 300 - u * 230, .9, t * 9);
  } },
  { d: 9, cap: 'At the top of the sky, the Moon caught it. "Mine now," said the Moon.', draw(g, u, t) {
    nightSky(g, t); K.moon(g, 620, 190, 110, { face: true, blink: Math.sin(t * 2) > .95 });
    const k = ease(seg(u, 0, .5)); K.balloon(g, lerp(300, 470, k), lerp(420, 150, k), 1, '#ff3b2e', lerp(300, 540, k), lerp(500, 240, k));
    K.phoenix(g, lerp(-80, 200, ease(seg(u, .3, .9))), 300 + Math.sin(t * 3) * 12, .9, t * 9);
  } },
  { d: 9, cap: 'Phoenix had an idea. "I\'ll trade you. One shiny feather?"', draw(g, u, t) {
    nightSky(g, t); K.moon(g, 620, 190, 110, { face: true, blink: u > .6 && u < .66 });
    K.balloon(g, 470, 150, 1, '#ff3b2e', 540, 240);
    K.phoenix(g, 220, 290 + Math.sin(t * 3) * 10, 1, t * 9, { hold: g2 => { if (u > .3) K.feather(g2, 70, -60, 30, .6 + Math.sin(t * 4) * .1); } });
    if (u > .55) { g.font = `600 44px ${FONT}`; g.fillStyle = '#fff1d6'; g.fillText('Hmm...', 700, 330); }
  } },
  { d: 8, cap: 'The Moon thought about it. "Deal!"', draw(g, u, t) {
    nightSky(g, t); const k = ease(seg(u, .2, .8));
    K.moon(g, 620, 190, 110, { face: true, feather: k > .95 });
    K.balloon(g, lerp(470, 300, k), lerp(150, 200, k), 1, '#ff3b2e', lerp(540, 300, k), lerp(240, 270, k));
    if (k < .95) K.feather(g, lerp(290, 700, k), lerp(240, 130, k) - Math.sin(k * Math.PI) * 60, 32, k * 4);
    K.phoenix(g, 250, 300 + Math.sin(t * 3) * 10, 1, t * 9);
  } },
  { d: 7, cap: 'And the red balloon went home.', draw(g, u, t) {
    K.sky(g, '#1a1a40', '#3a3060', '#5a4060'); K.stars(g, t, 50, .7); camp(g, 0, t, true);
    K.phoenix(g, lerp(700, 420, ease(seg(u, 0, .5))), lerp(120, 250, ease(seg(u, 0, .5))), .8, t * 9, { flip: true });
    K.balloon(g, 340, 230, 1.1, '#ff3b2e', u > .5 ? 318 : lerp(400, 318, seg(u, .3, .5)), u > .5 ? 330 : 300);
    K.person(g, 300, 400, 1, '#46a1ff', { skin: '#d9a982', up: u > .55, dance: u > .55 ? t * 8 : null });
  } },
  { d: 6, cap: 'The Moon still wears that feather. Look up tonight.', draw(g, u, t) {
    nightSky(g, t); K.moon(g, 480, 210, 150, { face: true, feather: true, blink: u > .7 && u < .75 }); K.iris(g, seg(u, .8, 1));
  } },
], { col: '#ff4fa8' });

// 2. The Ranger Who Couldn't Catch Anything (sepia, fast piano)
const crowd = (g, t, n, x0, sp, y = 400, sc = .8) => { const C = ['#ff4fa8', '#46a1ff', '#ffd23f', '#2ee59d', '#9b6bff', '#ff6b35']; for (let i = 0; i < n; i++) K.person(g, x0 + i * sp, y + (i % 2) * 14, sc, C[i % 6], { dance: t * 7 + i * 1.3, up: i % 3 === 0, hat: i % 4 === 1 ? 'cap' : i % 5 === 2 ? 'bunny' : null, flip: i % 2 === 1 }); };
const F2 = film('ranger', 'The Ranger Who Couldn\'t Catch Anything', '65 s · silent comedy', 'piano', [
  title('The Ranger Who Couldn\'t Catch Anything', 'a silent comedy in four chases', { bg: '#1a1410' }),
  { d: 9, cap: 'Meet Ranger Rex. He has never caught anything. Not once.', draw(g, u, t) {
    K.sky(g, '#d8c8a8', '#efe2c4'); K.ground(g, '#c8b088', 370); K.ranger(g, 480, 400, 1.7, { up: u > .5, oh: u > .7 });
    K.phoenix(g, lerp(-100, 1100, seg(u, .55, .9)), 160, .7, t * 12);
  } },
  { d: 10, cap: 'Phoenix hid in a porta-potty. Rex opened the wrong one. Then the other wrong one.', draw(g, u, t) {
    K.sky(g, '#d8c8a8', '#efe2c4'); K.ground(g, '#c8b088', 390);
    const o1 = seg(u, .25, .32) - seg(u, .45, .5), o2 = seg(u, .6, .66) - seg(u, .85, .9);
    K.porta(g, 280, 400, 1, o1); K.porta(g, 480, 400, 1, 0); K.porta(g, 680, 400, 1, o2);
    if (o1 > .1) { K.cow(g, 280, 386, .55, { t }); g.font = `600 30px ${FONT}`; g.fillStyle = '#1a1410'; g.fillText('Moo?', 300, 200); }
    if (o2 > .1) { K.person(g, 690, 396, .8, '#9b6bff', { oh: true, up: true }); g.font = `600 30px ${FONT}`; g.fillStyle = '#1a1410'; g.fillText('Occupied!', 650, 200); }
    const rx = u < .5 ? lerp(120, 220, seg(u, 0, .25)) : lerp(220, 620, seg(u, .5, .6)); K.ranger(g, rx, 410, 1, { walk: t * 10, oh: o1 > .1 || o2 > .1 });
    if (u > .9) K.phoenix(g, lerp(480, 1000, seg(u, .9, 1)), 260, .6, t * 12);
  } },
  { d: 12, cap: 'A race! Phoenix brought a bike. Rex brought a tricycle.', draw(g, u, t) {
    K.sky(g, '#d8c8a8', '#efe2c4'); K.tents(g, t * 300, 330, .7); K.ground(g, '#c8b088', 340);
    for (let i = 0; i < 6; i++) { const x = ((i * 190 - t * 420) % 1140 + 1140) % 1140 - 90; K.line(g, [[x, 420], [x + 60, 420]], 4, '#a89068'); }
    K.phoenix(g, 560 + u * 300, 330 + Math.sin(t * 16) * 4, .7, t * 14);
    K.wheel(g, 540 + u * 300, 400, 22, t * 20); K.wheel(g, 620 + u * 300, 400, 22, t * 20);
    K.tricycle(g, 300 - u * 160, 410, 1.2, t); K.ranger(g, 280 - u * 160, 372, .7, { walk: t * 30 });
    K.puff(g, 220 - u * 160, 405, 30, .4);
  } },
  { d: 12, cap: 'Phoenix vanished into a dancing crowd. Rex looked left. Rex looked right. Rex... started to dance.', draw(g, u, t) {
    K.sky(g, '#2a2018', '#4a3a2a'); K.stars(g, t, 40, .6); K.ground(g, '#5a4a3a', 380);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(255,240,200,${.12 + .1 * Math.sin(t * 6 + i)})`; g.beginPath(); g.moveTo(480, 0); g.lineTo(i * 140 - 40, 480); g.lineTo(i * 140 + 30, 480); g.fill(); }
    crowd(g, t, 9, 80, 105);
    const look = u < .5 ? Math.sin(t * 3) > 0 : false, dance = u > .55;
    K.ranger(g, 480, 440, 1.1, { flip: look, dance: dance ? t * 7 : null, up: u > .8 });
    if (u > .3 && u < .55) { g.font = `600 40px ${FONT}`; g.fillStyle = '#fff1d6'; g.fillText('?', 520, 270); }
  } },
  { d: 10, cap: 'Nobody got caught. Everybody danced.', draw(g, u, t) {
    K.sky(g, '#2a2018', '#4a3a2a'); K.stars(g, t, 40, .6); K.ground(g, '#5a4a3a', 380); crowd(g, t, 9, 60, 110, 410, .7);
    K.ranger(g, 400, 440, 1, { dance: t * 8, up: true }); K.phoenix(g, 560, 340 + Math.sin(t * 8) * 10, .8, t * 12);
    K.notes(g, 480, 200, t, '#fff1d6');
  } },
  theEnd(7, '(Rex is still dancing.)', { bg: '#1a1410' }),
], { sepia: true, col: '#d9b98a' });

// 3. The Slowest Race on the Playa
const F3 = film('race', 'The Slowest Race on the Playa', '75 s · the 5 MPH Grand Prix', 'race', [
  title('The Slowest Race on the Playa', 'the 5 MPH Grand Prix'),
  { d: 9, cap: 'The 5 MPH Grand Prix! Ready... set... CRAWL!', draw(g, u, t) {
    daySky(g); K.dunes(g, 0, 330, '#e6c99a', 18); K.ground(g, '#d9b98a', 350);
    g.fillStyle = '#fff'; g.fillRect(90, 140, 12, 260); g.fillRect(860, 140, 12, 260); g.fillStyle = '#d7263d'; g.fillRect(90, 140, 782, 50);
    g.font = `400 36px ${DISPLAY}`; g.fillStyle = '#fff1d6'; g.textAlign = 'center'; g.fillText('5 MPH GRAND PRIX', 480, 178); g.textAlign = 'left';
    K.car(g, 'snail', 220, 420, .8, t * .2); K.car(g, 'fish', 480, 430, .7, t * .2); K.car(g, 'galleon', 760, 440, .6, t * .2);
    if (u > .7) { g.fillStyle = '#111'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) g.fillRect(470 + i * 14 + Math.sin(t * 10) * 6, 60 + j * 14, 14, 14); }
  } },
  { d: 11, cap: 'A walker overtook them. Then a tumbleweed.', draw(g, u, t) {
    daySky(g); K.dunes(g, t * 10, 330, '#e6c99a', 18); K.ground(g, '#d9b98a', 350);
    K.car(g, 'snail', 200 + u * 30, 420, .7, t * .3); K.car(g, 'fish', 420 + u * 30, 430, .6, t * .3); K.car(g, 'galleon', 680 + u * 30, 445, .5, t * .3);
    K.person(g, lerp(-40, 1000, u), 440, .9, '#9b6bff', { walk: t * 8, hat: 'cap' }); K.tumbleweed(g, lerp(-200, 900, seg(u, .35, 1)), 455, 26, t);
  } },
  { d: 11, cap: 'The Fish stopped to dance. Who can blame it?', draw(g, u, t) {
    K.sky(g, '#5ab0f0', '#ffd8a8'); K.ground(g, '#d9b98a', 350);
    g.save(); g.translate(480, 420); g.rotate(Math.sin(t * 6) * .08); K.car(g, 'fish', 0, Math.abs(Math.sin(t * 6)) * -16, 1.1, t); g.restore(); K.notes(g, 560, 200, t);
    K.car(g, 'snail', 120 + u * 40, 430, .5, t * .3);
  } },
  { d: 11, cap: 'The Galleon stopped to watch the sunset.', draw(g, u, t) {
    sunsetSky(g); K.sun(g, 720, 300 + u * 60, 60, '#ffb35a'); K.ground(g, '#a0604a', 360);
    K.car(g, 'galleon', 380, 440, 1, t * .1, { wind: Math.sin(t) * 10 });
    K.person(g, 330, 300, .45, '#46a1ff', { up: true }); K.person(g, 380, 300, .45, '#ff4fa8', {}); g.font = `600 28px ${FONT}`; g.fillStyle = '#fff1d6'; if (u > .4) g.fillText('Ooooh...', 420, 230);
  } },
  { d: 12, cap: 'The Snail just kept going. All. Night. Long.', draw(g, u, t) {
    nightSky(g, t); K.moon(g, lerp(100, 860, u), 140 - Math.sin(u * Math.PI) * 60, 44); K.dunes(g, t * 4, 330, '#2a2236', 18); K.ground(g, '#3a2e3a', 350);
    K.car(g, 'snail', 300 + u * 200, 430, 1, t * .3); g.font = `600 26px ${FONT}`; g.fillStyle = '#fff1d6'; g.fillText('z', 640 + u * 200, 300 - (t * 20 % 40)); g.fillText('...inch...', 520 + u * 200, 330);
  } },
  { d: 10, cap: 'At sunrise, the Snail crossed the line. THE WINNER!', draw(g, u, t) {
    K.sky(g, '#ff9a6a', '#ffd8a8', '#f2dcb4'); K.sun(g, 160, 330 - u * 80, 50); K.ground(g, '#d9b98a', 350);
    g.fillStyle = '#fff'; g.fillRect(600, 160, 10, 240); g.fillStyle = '#111'; for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) g.fillRect(600 + i * 10, 160 + j * 20, 10, 20);
    K.car(g, 'snail', lerp(420, 760, seg(u, 0, .5)), 430, .9, t * .4);
    if (u > .5) { const k = seg(u, .5, 1); for (let i = 0; i < 6; i++) K.firework(g, 200 + i * 120, 120 + (i % 2) * 60, 90, (k * 2 + i * .17) % 1, ['#ff4fa8', '#ffd23f', '#46f1ff'][i % 3]); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(760, 260); g.lineTo(800, 260); g.lineTo(790, 300); g.lineTo(770, 300); g.fill(); g.fillRect(772, 300, 16, 20); }
  } },
  theEnd(6, 'Slow and steady wins. (The tumbleweed came second.)'),
], { col: '#ffd23f' });

// 4. How the Man Got His Hat
const F4 = film('hat', 'How the Man Got His Hat', '60 s · a dusty fable', 'waltz', [
  title('How the Man Got His Hat', 'a dusty fable'),
  { d: 7, cap: 'This is the biggest hat in the world. And here comes a dust devil.', draw(g, u, t) {
    daySky(g); K.ground(g, '#d9b98a', 360); g.fillStyle = '#7a5a3a'; g.fillRect(300, 300, 120, 70); K.hat(g, 360, 300, 1.4);
    g.font = `600 22px ${FONT}`; g.fillStyle = '#2a1a10'; g.fillText('HAT CAMP', 315, 345); K.devil(g, lerp(1000, 640, u), 380, 300, t);
  } },
  { d: 8, cap: 'Whoosh! The dust devil took it for a spin.', draw(g, u, t) {
    daySky(g); K.ground(g, '#d9b98a', 360); g.fillStyle = '#7a5a3a'; g.fillRect(300, 300, 120, 70);
    const x = lerp(420, 900, u); K.devil(g, x, 380, 300, t); K.hat(g, x + Math.sin(t * 6) * 40, 300 - seg(u, 0, .3) * 180, 1.1, t * 5);
    K.person(g, 220, 400, .9, '#46a1ff', { up: true, oh: true, hat: 'cowboy' });
  } },
  { d: 7, cap: 'It tried the hat on a dome tent. Too round.', draw(g, u, t) {
    daySky(g); K.ground(g, '#d9b98a', 360); K.dome(g, 480, 380, 120); K.hat(g, 480, 262 - Math.abs(Math.sin(t * 3)) * 6, 1, Math.sin(t * 3) * .3); K.devil(g, 820, 380, 260, t, .7);
  } },
  { d: 7, cap: 'On a whale. Too splashy.', draw(g, u, t) {
    K.sky(g, '#5ab0f0', '#bfe3f7'); K.ground(g, '#d9b98a', 380); K.whale(g, 470, 420, 1.2, t); K.hat(g, 520, 300 - Math.abs(Math.sin(t * 2)) * 10, .9, -.2);
    for (let i = 0; i < 10; i++) { const k = (t * .9 + i / 10) % 1; g.fillStyle = `rgba(190,230,255,${1 - k})`; K.disc(g, 470 + Math.sin(i * 2.4) * k * 90, 230 - k * 140 + k * k * 120, 7); }
  } },
  { d: 7, cap: 'On a giraffe. Too tall. (The giraffe liked it.)', draw(g, u, t) {
    K.sky(g, '#ffb35a', '#ffd8a8'); K.ground(g, '#d9b98a', 400); K.giraffe(g, 440, 420, 1.15, t); K.hat(g, 470, 98, .55, -.1); K.devil(g, lerp(700, 1000, u), 400, 240, t, .6);
  } },
  { d: 9, cap: 'At sunset, it dropped onto the Man. A perfect fit.', draw(g, u, t) {
    sunsetSky(g); K.sun(g, 760, 330, 50, '#ffb35a'); K.ground(g, '#7a4a3a', 380);
    const k = ease(seg(u, 0, .6)); K.man(g, 480, 400, .95, { hat: k < 1 ? null : 0, glow: true }); if (k < 1) K.hat(g, 480 + Math.sin(k * 8) * 60 * (1 - k), lerp(-60, 400 - 268 * .95, k), 1, Math.sin(k * 10) * (1 - k));
    if (u > .65) for (let i = 0; i < 5; i++) K.firework(g, 160 + i * 160, 120 + (i % 2) * 50, 90, (seg(u, .65, 1) * 1.6 + i * .2) % 1, ['#ff4fa8', '#ffd23f', '#46f1ff', '#9dff3a', '#ff6b35'][i]);
  } },
  { d: 5, cap: 'He tips it to everyone who passes by.', draw(g, u, t) {
    nightSky(g, t); K.ground(g, '#2a2236', 380); K.man(g, 480, 400, .95, { hat: Math.max(0, Math.sin(u * Math.PI * 2)), glow: true });
    for (let i = 0; i < 4; i++) K.firework(g, 200 + i * 190, 110 + (i % 2) * 40, 80, (u * 1.4 + i * .25) % 1, ['#ffd23f', '#46f1ff', '#ff4fa8', '#9dff3a'][i]);
  } },
  theEnd(5, 'Hats off to you.'),
], { col: '#ff6b35' });

// 5. Moo Are Not Alone 2: The Cow Comes Home
const slide = (g, x, y, w, h, n, t) => {
  g.fillStyle = '#f4efe6'; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x + 8, y + 8, w - 16, h - 16); g.clip();
  if (n === 0) { g.fillStyle = '#05061a'; g.fillRect(x, y, w, h); K.stars(g, t, 30); g.fillStyle = '#e8c890'; K.disc(g, x + w * .6, y + h * .55, h * .3); g.strokeStyle = '#c9a6ff'; g.lineWidth = 6; g.beginPath(); g.ellipse(x + w * .6, y + h * .55, h * .55, h * .12, -.2, 0, TAU); g.stroke(); K.cow(g, x + w * .32, y + h * .66, .5, { shades: true }); }
  else if (n === 1) { g.fillStyle = '#1a0a3a'; g.fillRect(x, y, w, h); g.fillStyle = '#9dff3a'; for (let i = 0; i < 14; i++) K.poly(g, [[x + i * 24, y + h], [x + i * 24 + 10, y + h - 40 - (i % 3) * 14], [x + i * 24 + 20, y + h]], '#9dff3a'); K.cow(g, x + w * .4, y + h - 20, .55, { shades: true }); g.fillStyle = '#9dff3a'; K.disc(g, x + w * .78, y + h * .5, 22); g.fillStyle = '#111'; K.disc(g, x + w * .75, y + h * .47, 4); K.disc(g, x + w * .81, y + h * .47, 4); }
  else { g.fillStyle = '#0a0c2a'; g.fillRect(x, y, w, h); K.moon(g, x + w * .5, y + h * .7, h * .25, {}); K.cow(g, x + w * .5 + 30, y + h * .4 - Math.sin(t * 2) * 10, .5, { shades: true }); }
  g.restore();
};
const F5 = film('moo2', 'Moo Are Not Alone 2: The Cow Comes Home', '60 s · science fiction (mostly cows)', 'space', [
  title('Moo Are Not Alone 2', 'The Cow Comes Home', { col: '#9dff3a' }),
  { d: 9, cap: 'Remember the cow the UFO borrowed? She is back. In sunglasses.', draw(g, u, t) {
    nightSky(g, t); K.dunes(g, 0, 340, '#2a2236', 18); K.ground(g, '#3a2e3a', 360);
    const ux = lerp(1100, 480, ease(seg(u, 0, .4))); K.ufo(g, ux, 110, 1, t, u > .4 ? 300 : 0);
    if (u > .4) K.cow(g, 470, lerp(200, 400, ease(seg(u, .45, .9))), .9, { shades: true, t });
  } },
  { d: 8, cap: '"Hello, everyone! You will NOT believe my holiday."', draw(g, u, t) {
    nightSky(g, t); K.ground(g, '#3a2e3a', 360); K.cow(g, 280, 410, 1, { shades: true, t }); K.cow(g, 620, 400, .8, { t, flip: true }); K.cow(g, 780, 420, .8, { t: t + 1, flip: true });
    g.font = `600 44px ${FONT}`; g.fillStyle = '#fff1d6'; if (u > .5) { g.fillText('!', 640, 260); g.fillText('!', 800, 280); }
  } },
  { d: 14, cap: '', draw(g, u, t) {
    g.fillStyle = '#2a1a12'; g.fillRect(0, 0, FW, FH); g.fillStyle = '#4a2e1e'; for (let i = 0; i < 12; i++) g.fillRect(i * 84, 0, 4, FH);
    const n = Math.min(2, Math.floor(u * 3)); slide(g, 260, 40, 440, 280, n, t);
    for (let i = 0; i < 5; i++) K.cow(g, 120 + i * 180, 470, .6, { t: t + i, flip: i % 2 === 0 });
    S.capOverride = ['Slide one: Saturn. Very ringy.', 'Slide two: space grass. Crunchy.', 'Slide three: she finally jumped over the Moon.'][n];
  } },
  { d: 10, cap: 'Now the whole herd wants to go.', draw(g, u, t) {
    nightSky(g, t); K.ground(g, '#3a2e3a', 360); K.ufo(g, 820, 120, .9, t, 260);
    const C = ['#ff4fa8', '#46a1ff', '#ffd23f', '#2ee59d', '#9b6bff']; for (let i = 0; i < 6; i++) K.cow(g, 660 - i * 120 + Math.sin(t * 4 + i) * 3, 420 + (i % 2) * 10, .7, { t: t + i, case: C[i % 5], shades: i === 0 });
  } },
  { d: 9, cap: 'The UFO is going to need a bigger UFO.', draw(g, u, t) {
    nightSky(g, t); K.ground(g, '#3a2e3a', 360); const k = seg(u, 0, 1); K.ufo(g, 480 + Math.sin(t * 9) * 6 * k, 150 + k * 40, 1.1 + k * .2, t, 250);
    for (let i = 0; i < 4; i++) { const kk = clamp(k * 4 - i, 0, 1); K.cow(g, 400 + i * 50, lerp(420, 160, kk), .5, { t }); }
    g.fillStyle = '#9dff3a'; g.font = `600 30px ${FONT}`; if (u > .5) g.fillText('(groan)', 560, 90);
  } },
  theEnd(5, 'Moo-ve over, stars.', { col: '#9dff3a' }),
], { col: '#9dff3a' });

// 6. Night Flight (no captions, a lullaby)
const city = (g, s, y, sc, col, light, seed) => {
  const step = 90 * sc;
  for (let i = -1; i < FW / step + 2; i++) {
    const k = Math.floor(i + s / step), x = i * step - (s % step + step) % step, h = (40 + ((k * 7919 + seed) % 60)) * sc, w = step * .9;
    g.fillStyle = col; if (k % 3 === 0) { g.beginPath(); g.arc(x + w / 2, y, w / 2, Math.PI, 0); g.fill(); } else K.poly(g, [[x, y], [x + w / 2, y - h], [x + w, y]], col);
    for (let j = 0; j < 3; j++) { g.fillStyle = light[(k + j) % light.length]; g.globalAlpha = .6 + .4 * Math.sin(s * .02 + k + j); K.disc(g, x + w * (.3 + j * .2), y - 8 * sc - (j % 2) * 10 * sc, 2.5 * sc); }
    g.globalAlpha = 1;
  }
  g.fillStyle = col; g.fillRect(0, y, FW, FH - y);
};
const F6 = film('night', 'Night Flight', '90 s · a lullaby, no words', 'lullaby', [
  title('Night Flight', 'a lullaby with no words', { bg: '#05061a', col: '#c9a6ff' }),
  { d: 80, draw(g, u, t) {
    K.sky(g, '#020312', '#0a0c2a', '#1a1238'); K.stars(g, t, 120);
    const au = seg(u, .2, .5) * (1 - seg(u, .85, 1)); if (au > 0) for (let b = 0; b < 3; b++) { g.globalAlpha = au * .22; g.fillStyle = ['#2ee59d', '#9b6bff', '#46f1ff'][b]; g.beginPath(); g.moveTo(0, 120 + b * 30); for (let x = 0; x <= FW; x += 20) g.lineTo(x, 100 + b * 30 + Math.sin(x * .008 + t * .3 + b) * 40); for (let x = FW; x >= 0; x -= 20) g.lineTo(x, 160 + b * 30 + Math.sin(x * .01 + t * .25 + b) * 30); g.fill(); } g.globalAlpha = 1;
    K.moon(g, 800, 90, 36);
    for (let i = 0; i < 2; i++) { const k = (t * .23 + i * .5) % 1; if (k < .12) { const q = k / .12, x = 200 + i * 400 + q * 300, y = 60 + i * 40 + q * 80; K.line(g, [[x - 60, y - 16], [x, y]], 2, `rgba(255,255,255,${1 - q})`); } }
    city(g, t * 20, 330, .7, '#141030', ['#ffd23f', '#ff4fa8', '#46f1ff'], 3);
    city(g, t * 45, 380, 1, '#0e0b22', ['#ffb35a', '#9dff3a', '#ff6b35'], 11);
    K.phoenix(g, 380 + Math.sin(t * .4) * 60, 230 + Math.sin(t * .7) * 30, .9, t * (2 + Math.sin(t * .3)), { rot: Math.sin(t * .5) * .08 });
    city(g, t * 90, 450, 1.5, '#070512', ['#ffd23f', '#ff4fa8', '#46f1ff', '#9b6bff'], 29);
  } },
  { d: 5, draw(g, u, t) { K.card(g, 'Good night, Dusty City.', '', u, { bg: '#05061a', col: '#c9a6ff', size: 54 }); } },
], { col: '#c9a6ff', nocap: true });

// 7–9. Drive-In Classics: the three Dust Drive-In films (playa.js), drawn at 256×128 and scaled up 3.75×
const classic = (id, title2, sub, music, fn) => film(id, title2, sub, music, [
  { d: 4, draw: (g, u) => K.card(g, title2, 'a Dust Drive-In classic', u, { bg: '#1a0e08', col: '#ff6b35', size: 50 }) },
  { d: 41, draw(g, u, t) { g.save(); g.scale(3.75, 3.75); fn(g, t); g.restore(); K.vignette(g, .4); } },
], { col: '#ff6b35', classic: true });
const F7 = classic('late', 'The Phoenix Who Was Late for Dinner', '45 s · Drive-In classic', 'box', (x, t) => { const g0 = x.createLinearGradient(0, 0, 0, 128); g0.addColorStop(0, '#2a1250'); g0.addColorStop(.7, '#ff6b35'); x.fillStyle = g0; x.fillRect(0, 0, 256, 128); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(190, 74, 20, 0, TAU); x.fill(); x.fillStyle = '#3a1408'; for (let k = 0; k < 9; k++) { const q = ((k * 47 - t * 26) % 320 + 320) % 320 - 40; x.beginPath(); x.moveTo(q - 14, 104); x.lineTo(q, 84); x.lineTo(q + 14, 104); x.fill(); } x.fillRect(0, 102, 256, 26); const y = 50 + Math.sin(t * 2) * 12, f = Math.sin(t * 11) * 16; x.fillStyle = '#ff3b2e'; x.beginPath(); x.moveTo(92, y); x.lineTo(62, y - 18 - f); x.lineTo(106, y - 5); x.lineTo(142, y - 18 - f); x.lineTo(114, y + 3); x.lineTo(98, y + 22); x.fill(); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(112, y - 4, 7, 0, TAU); x.fill(); });
const F8 = classic('moo1', 'Moo Are Not Alone', '45 s · Drive-In classic', 'space', (x, t) => { x.fillStyle = '#070a1c'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff'; for (let k = 0; k < 40; k++) x.fillRect((k * 67) % 256, (k * 41) % 90, 1 + k % 2, 1 + k % 2); x.fillStyle = '#4a3a2a'; x.fillRect(0, 104, 256, 24); const q = 128 + Math.sin(t * .7) * 80; x.fillStyle = 'rgba(157,255,58,.35)'; x.beginPath(); x.moveTo(q - 8, 40); x.lineTo(q + 8, 40); x.lineTo(q + 30, 106); x.lineTo(q - 30, 106); x.fill(); x.fillStyle = '#aab4c0'; x.beginPath(); x.ellipse(q, 38, 28, 8, 0, 0, TAU); x.fill(); x.fillStyle = '#9dff3a'; x.beginPath(); x.arc(q, 32, 11, Math.PI, TAU); x.fill(); x.fillStyle = '#fff'; const cy = 98 - Math.max(0, Math.cos(t * .7)) * 34; x.fillRect(q - 9, cy, 18, 9); x.fillRect(q + 8, cy - 4, 7, 7); x.fillStyle = '#000'; x.fillRect(q - 4, cy + 1, 5, 4); });
const F9 = classic('wheel', 'The Runaway Wheel', '45 s · silent film, 1926', 'piano', (x, t) => { x.fillStyle = '#e8d8b0'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#1a1410'; x.fillRect(0, 106, 256, 3); const q = (t * 40) % 340 - 40; x.beginPath(); x.arc(q, 70, 9, 0, TAU); x.fill(); x.fillRect(q - 3, 78, 6, 18); x.fillRect(q - 10, 57, 20, 4); x.fillRect(q - 6, 48, 12, 10); const l = Math.sin(t * 12) * 8; x.lineWidth = 4; x.strokeStyle = '#1a1410'; x.beginPath(); x.moveTo(q, 94); x.lineTo(q - l, 106); x.moveTo(q, 94); x.lineTo(q + l, 106); x.stroke(); x.beginPath(); x.arc(q - 64, 88, 17, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(q - 64 + Math.cos(t * 5) * 17, 88 + Math.sin(t * 5) * 17); x.lineTo(q - 64 - Math.cos(t * 5) * 17, 88 - Math.sin(t * 5) * 17); x.stroke(); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect((t * 997) % 256, 0, 1, 128); x.fillRect((t * 613) % 256, 0, 1, 128); });

// 10. Hidden: The Making of Phoenix in the Dusty City (doodled credits on notebook paper)
const CRED = [
  ['THE MAKING OF', 54], ['PHOENIX IN THE DUSTY CITY', 54], ['', 30],
  ['Starring', 26], ['PHOENIX', 46], ['', 20], ['Ranger Rex  ·  as himself', 32], ['The Moon  ·  now with a feather', 32], ['The Cow  ·  back from her holiday', 32], ['DJ Stadenco  ·  bunny ears by DJ Stadenco', 32], ['The Snail  ·  still the champion', 32], ['', 30],
  ['Characters by Kay Lousberg (KayKit, CC0)', 28], ['Cars by Kenney (CC0)', 28], ['Skies and textures from Poly Haven (CC0)', 28], ['3D engine: three.js', 28], ['', 26],
  ['Dust  ·  the playa (no charge)', 30], ['Popcorn  ·  Pop Star Popcorn', 30], ['Catering  ·  the Noodle Nebula', 30], ['No Rangers were caught in the making of this game.', 28], ['', 30],
  ['Made with love for one very special player.', 34], ['', 40], ['Thanks for playing!', 48],
];
const doodle = (g, kind, x, y, t) => {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t + x) * .05); g.globalAlpha = .85;
  if (kind === 0) K.phoenix(g, 0, 0, .6, t * 6); else if (kind === 1) K.cow(g, 0, 30, .45, { shades: true, t }); else if (kind === 2) K.car(g, 'snail', 0, 40, .45, t); else if (kind === 3) K.moon(g, 0, 0, 36, { face: true, feather: true }); else if (kind === 4) K.ranger(g, 0, 60, .5, { dance: t * 6 }); else K.hat(g, 0, 20, .6, .2);
  g.restore(); g.globalAlpha = 1;
};
const F10 = film('making', 'The Making of Phoenix in the Dusty City', '60 s · secret · doodled credits', 'making', [
  { d: 60, draw(g, u, t) {
    g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, FW, FH); g.strokeStyle = 'rgba(70,140,230,.35)'; g.lineWidth = 1.5; for (let y = 60; y < FH; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(FW, y); g.stroke(); } g.strokeStyle = 'rgba(230,60,80,.5)'; g.beginPath(); g.moveTo(90, 0); g.lineTo(90, FH); g.stroke();
    for (let i = 0; i < 6; i++) doodle(g, i, i % 2 ? 830 : 180, FH + 80 - ((u * 1500 + i * 230) % (FH + 200)), t);
    const total = CRED.reduce((a, c) => a + c[1] * 1.5, 0), lastAt = total - CRED[CRED.length - 1][1] * 1.5, y0 = lerp(FH * .3, FH / 2 - lastAt, seg(u, .06, .92));
    g.textAlign = 'center'; g.textBaseline = 'middle'; let y = y0;
    for (const [txt, size] of CRED) { if (txt && y > -40 && y < FH + 40) { g.font = `${size > 40 ? 800 : 600} ${size}px ${FONT}`; g.fillStyle = size > 40 ? '#d7263d' : '#2a3a7a'; g.fillText(txt, FW / 2 + Math.sin(y * .02) * 4, y); } y += size * 1.5; }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  } },
], { col: '#d7263d', secret: true, nocap: true });

const FILMS = [F1, F2, F3, F4, F5, F6, F7, F8, F9, F10];
const unlocked = f => !f.secret || !!(X && X.state.story && X.state.story.cin && X.state.story.cin.making);

// ================= the tunes: a tiny step sequencer per film (eighth notes, '.' holds a rest) =================
const NOTE = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); if (!m) return 0; const k = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; return 440 * Math.pow(2, (k - 69) / 12); };
const seq = s => s.trim().split(/\s+/).map(x => x === '.' ? 0 : NOTE(x));
const TUNES = {
  box: { bpm: 96, wave: 'triangle', dec: .9, vol: .16, lead: seq('E6 G6 C7 G6 E6 G6 C7 G6 F6 A6 C7 A6 G6 B6 D7 B6 E6 G6 C7 E7 D7 C7 B6 G6 A6 C7 F6 A6 G6 . C7 .'), bass: seq('C4 . . . C4 . . . F3 . . . G3 . . . C4 . . . A3 . . . F3 . . . G3 . . .'), bwave: 'sine', bvol: .12 },
  piano: { bpm: 168, wave: 'triangle', dec: .22, vol: .14, lead: seq('C5 E5 G5 E5 A5 G5 E5 C5 D5 F5 A5 F5 G5 . B4 . C5 E5 G5 C6 B5 G5 E5 G5 F5 D5 B4 D5 C5 . . .'), bass: seq('C3 G3 C3 G3 F3 C4 F3 C4 G3 D4 G3 D4 G3 D4 G3 B3 C3 G3 C3 G3 F3 C4 F3 C4 G3 D4 G3 D4 C3 G3 C3 .'), bwave: 'triangle', bvol: .1 },
  race: { bpm: 112, wave: 'square', dec: .18, vol: .05, lead: seq('G4 . G4 A4 B4 . G4 . C5 . B4 A4 G4 . . . E4 . E4 F4 G4 . E4 . A4 G4 F4 E4 D4 . . .'), bass: seq('G2 . D3 . G2 . D3 . C3 . G3 . G2 . D3 . C3 . G3 . C3 . G3 . D3 . A3 . G2 . D3 .'), bwave: 'triangle', bvol: .13 },
  waltz: { bpm: 132, wave: 'sine', dec: .6, vol: .14, lead: seq('D5 . F#5 A5 . F#5 G5 . B5 D6 . B5 A5 . F#5 D5 . E5 F#5 . . . . . E5 . G5 B5 . G5 F#5 . A5 D6 . A5 G5 . E5 C#5 . E5 D5 . . . . .'), bass: seq('D3 . A3 . A3 . G3 . D4 . D4 . D3 . A3 . A3 . D3 . A3 . A3 . A2 . E3 . E3 . D3 . A3 . A3 . A2 . E3 . E3 . D3 . A3 . A3 .'), bwave: 'triangle', bvol: .1 },
  space: { bpm: 84, wave: 'sine', dec: 1.2, vol: .12, lead: seq('A5 . E6 . D6 . C6 . B5 . . . E5 . . . A5 . C6 . B5 . G5 . A5 . . . . . . .'), bass: seq('A2 . . . . . . . F2 . . . . . . . D2 . . . . . . . E2 . . . . . . .'), bwave: 'sawtooth', bvol: .035 },
  lullaby: { bpm: 66, wave: 'sine', dec: 1.4, vol: .14, lead: seq('E5 . G5 . E5 . C5 . D5 . E5 . G5 . . . A5 . G5 . E5 . C5 . D5 . . . C5 . . .'), bass: seq('C3 . . . G3 . . . F3 . . . G3 . . . A2 . . . E3 . . . F3 . . . C3 . . .'), bwave: 'sine', bvol: .09 },
  making: { bpm: 120, wave: 'triangle', dec: .3, vol: .12, lead: seq('C5 D5 E5 G5 . E5 G5 . A5 G5 E5 C5 D5 . . . C5 D5 E5 G5 . E5 G5 C6 B5 A5 G5 E5 G5 . . .'), bass: seq('C3 . G3 . A2 . E3 . F2 . C3 . G2 . D3 . C3 . G3 . A2 . E3 . F2 . G2 . C3 . . .'), bwave: 'triangle', bvol: .11 },
};

// ================= the projector: draw the current frame =================
const cur = () => FILMS[S.film];
function sceneAt(f, t) { let a = 0; for (const s of f.scenes) { if (t < a + s.d) return { s, u: (t - a) / s.d }; a += s.d; } const s = f.scenes[f.scenes.length - 1]; return { s, u: 1 }; }
function drawFrame() {
  const g = parts.ctx, f = cur(); if (!g || S.mode !== 'film') return;
  const t = Math.min(S.t, f.len - .001), { s, u } = sceneAt(f, t);
  g.save(); S.capOverride = null;
  try { s.draw(g, u, t); } catch (e) { console.warn('film', f.id, e); }
  if (f.sepia) { K.sepia(g); K.grain(g, t, .3); K.vignette(g, .7); } else if (f.classic) K.grain(g, t, .12);
  const cap = S.capOverride != null ? S.capOverride : s.cap; if (cap && !f.nocap) K.caption(g, cap, clamp(u * 8, 0, 1));
  K.fade(g, 1 - clamp(t * 2, 0, 1));
  if (S.paused) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, FW, FH); g.fillStyle = '#fff1d6'; g.fillRect(430, 190, 34, 100); g.fillRect(496, 190, 34, 100); }
  g.restore(); parts.tex.needsUpdate = true;
}

// ================= music: full volume in a seat, fading to nothing at 90 m =================
let mg = null, mgTo = -1;
function musicGain() { const A = X.audio; if (!A || !A.ctx || !A.musicVol) return null; if (!mg) { mg = A.ctx.createGain(); mg.gain.value = 0; mg.connect(A.musicVol); } return mg; }
function music(vol) {
  const g = musicGain(); if (!g) return; const ctx = X.audio.ctx, now = ctx.currentTime, M = S.mus;
  if (Math.abs(vol - mgTo) > .01 || (vol === 0 && mgTo !== 0)) { mgTo = vol; g.gain.setTargetAtTime(vol, now, .25); }   // a new automation event only when the level really moves, not every frame
  const f = cur(), T = TUNES[f.music];
  if (vol <= .001 || S.paused || S.mode !== 'film' || !T || S.t < .4 || S.t > f.len - .6) { M.next = 0; return; }
  if (M.film !== S.film) { M.film = S.film; M.step = 0; M.next = 0; }
  const st = 60 / T.bpm / 2; if (M.next < now) M.next = now + .05;
  while (M.next < now + .25) {
    const i = M.step % T.lead.length, a = T.lead[i], b = T.bass[M.step % T.bass.length];
    if (a) note(ctx, g, a, M.next, T.wave, T.dec, T.vol); if (b) note(ctx, g, b, M.next, T.bwave, Math.min(T.dec * 1.5, st * 3.5), T.bvol);
    M.next += st; M.step++;
  }
}
function note(ctx, out, hz, t, wave, dec, vol) {
  const o = ctx.createOscillator(), e = ctx.createGain(); o.type = wave; o.frequency.value = hz;
  e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + .012); e.gain.exponentialRampToValueAtTime(.0001, t + dec);
  o.connect(e); e.connect(out); o.start(t); o.stop(t + dec + .05);
}

// ================= the playlist =================
function setFilm(i, quiet) {
  i = ((i % FILMS.length) + FILMS.length) % FILMS.length;
  if (!unlocked(FILMS[i])) { if (!quiet) word('That reel is locked. A secret opens it.'); return false; }
  if (S.mode === 'video') stopVideo(true);
  S.film = i; S.t = 0; S.watched = 0; S.paused = false; S.mus.film = -1; marquee(); drawFrame(); render(true);
  if (!quiet) { word(FILMS[i].title); X.sfx && X.sfx.pick && X.sfx.pick(); }
  return true;
}
function nextFilm(dir = 1, quiet) { let i = S.film; for (let k = 0; k < FILMS.length; k++) { i = ((i + dir) % FILMS.length + FILMS.length) % FILMS.length; if (unlocked(FILMS[i])) return setFilm(i, quiet); } return false; }
function finished() {
  const f = cur(), seated = !!S.seat;
  if (seated) {
    const st = X.state.stats, whole = S.watched >= f.len * .5;
    if (whole) { st.films = (st.films || 0) + 1; if (st.films === 1) X.addKarma(10, 'your first film at the Picture Palace'); }
    X.stuntText('The End', `${f.title}${whole && st.films === 1 ? ' · +10 vibes' : ''}`);
    try { if (hooks.onFinish) hooks.onFinish({ id: f.id, title: f.title, index: S.film + 1 }, S.seat.i, { whole, watched: S.watched, len: f.len }); } catch (e) { console.warn('cinema onFinish', e); }
  }
  if (LATE()) S.cheer = 3.5;
  nextFilm(1, true);
}
function advance(dt) {
  if (S.mode === 'film') {
    if (!S.paused) { S.t += dt; if (S.seat) S.watched += dt; if (S.t >= cur().len) finished(); }
  }
}

// ================= the world each frame =================
const _sp = new THREE.Vector3(), _cp = new THREE.Vector3();
function screenW() { return _sp.copy(W3(0, SCR.y, SCR.z)); }
function distToScreen() { const f = X.focusPos(); return Math.hypot(f.x - wx(0, 10), f.z - wz(0, 10)); }
function lerpVol(d) { return S.seat ? 1 : Math.pow(clamp(1 - (d - 12) / 78, 0, 1), 1.3); }
const _bulbC = new THREE.Color(), _strC = new THREE.Color();   // reused every frame
export function update(dt) {
  if (!X || !C0) return;
  const now = performance.now(), rdt = S.lastNow ? Math.min(.1, (now - S.lastNow) / 1000) : dt; S.lastNow = now;
  const d = distToScreen(); S.near = d < 150;
  advance(dt);
  // redraw at 15 fps while anyone can see it
  S.drawT -= rdt; if (S.near && S.drawT <= 0) { S.drawT = 1 / 15; drawFrame(); }
  music(S.near ? lerpVol(d) : 0);
  video(d);
  if (S.seat && (X.wantedStars() > 0 || X.jailed() || X.P.struggle || X.P.dead > 0 || X.P.vehicle)) stand('The film flickers. Phoenix has to go!');
  S.wordT -= dt; S.uiT -= rdt; if (S.seat && S.uiT <= 0) { S.uiT = .15; render(false); }
  if (S.big) bigHint(rdt);
  // night dressing: chaser bulbs, the beam, the string lights, the audience
  if (d > 700) return;
  const n = X.night, late = LATE();
  S.chase += rdt * (late ? 9 : 2.5);
  if (parts.bulbs) {
    const B = parts.bulbs, c = _bulbC, step = Math.floor(S.chase), m = B.count / 2;
    if (step !== S.lit) { S.lit = step; for (let i = 0; i < m; i++) { const on = late ? (i + step) % 4 === 0 || (i + step) % 4 === 1 : (i + step) % 6 === 0; const k = on ? (late ? 2.2 : 1.2) : (late ? .35 : .55); c.setRGB(1 * k, .78 * k, .38 * k); B.setColorAt(i * 2, c); B.setColorAt(i * 2 + 1, c); } B.instanceColor.needsUpdate = true; }
  }
  if (parts.strings && Math.abs((parts.strings.userData.n ?? -1) - n) > .02) {
    const sb = parts.strings, c = _strC, k = .45 + n * 1.5; sb.userData.n = n;
    sb.userData.base.forEach((b, i) => sb.setColorAt(i, c.copy(b).multiplyScalar(k))); sb.instanceColor.needsUpdate = true;
  }
  const playing = S.mode === 'video' ? !!(S.vEl && !S.vEl.paused) : !S.paused;
  parts.beam.visible = n > .05 && playing; if (parts.beam.visible) { parts.beam.material.opacity = (OLD ? .05 + .008 * Math.sin(now * .013) * Math.sin(now * .0071) : .05 * SAFE.flame(now * .001, .14, 5)) * n * (OLD ? 1 : 3.2); if (!OLD) parts.beam.material.uniforms.t.value = now * .001; }
  if (parts.night) for (const f of parts.night) f(n);
  parts.lens.material.color.setScalar(playing ? 1.6 : .3);
  for (const s of [-1, 1]) if (parts['reel' + s] && playing) parts['reel' + s].rotation.x += rdt * 2.4 * s;
  parts.screenMat.color.setScalar(S.mode === 'video' ? 0 : n > .4 ? .88 : 1);
  if (parts.cartStar) parts.cartStar.rotation.y += rdt * 1.5;
  if (parts.vendor && d < 60) { parts.vendor.g.visible = true; X.animPerson(parts.vendor, 'idle', dt, 0); }
  audience(dt, d, late);
  S.carT -= dt; if (S.carT <= 0) { S.carT = .5; shoo(); }
}
function audience(dt, d, late) {
  const want = late && d < 160;
  if (want !== S.audOn) {
    S.audOn = want; for (const s of seats) if (s !== S.seat) s.occ = false;
    if (want) {
      const free = seats.filter(s => s !== S.seat && s.i !== FRONT_MIDDLE);
      for (const a of parts.aud) { const k = Math.floor(Math.random() * free.length), s = free.splice(k, 1)[0]; a.seat = s; s.occ = true; placeSitter(a.c, s); a.c.g.visible = true; }
    } else for (const a of parts.aud) { a.c.g.visible = false; a.seat = null; }
  }
  if (!want) return;
  S.cheer = Math.max(0, S.cheer - dt); S.audT = (S.audT + 1) % 2;
  parts.aud.forEach((a, i) => { if (a.seat === S.seat && S.seat) { a.c.g.visible = false; return; } if ((i + S.audT) % 2 === 0 && d < 90) X.animPerson(a.c, S.cheer > 0 && i % 3 !== 1 ? 'dance' : 'ride', dt * 2, 0); });
}
const inside = (l, m) => l.x > -32 - m && l.x < 32 + m && l.z > -50 - m && l.z < 44 + m;
function shoo() { // art cars wander the open playa: steer them round the cinema, and never let one park in the seats
  for (const v of (X.artCars || [])) {
    if (v.driven || v === X.P.vehicle || Math.hypot(v.pos.x - C0.x, v.pos.z - C0.z) > 150) continue;
    const l = toLocal(v.pos), inNow = inside(l, 2);
    let cross = false; if (!inNow && v.target) for (let k = 1; k <= 8 && !cross; k++) { const q = toLocal({ x: lerp(v.pos.x, v.target.x, k / 8), z: lerp(v.pos.z, v.target.z, k / 8) }); cross = inside(q, 6); }
    if (!inNow && !cross) { v._cin = null; continue; }
    const a = Math.atan2(v.pos.x - C0.x, v.pos.z - C0.z) + (inNow ? 0 : (Math.random() < .5 ? -1 : 1) * R(.5, .9)), r = R(85, 120);
    v.target = new THREE.Vector3(C0.x + Math.sin(a) * r, 0, C0.z + Math.cos(a) * r); if (inNow) v.wait = 0;
    // wedged between the seats (left here by a driver, say): ease it out toward the nearest edge
    if (inNow) { const o = v._cin; if (o && Math.hypot(v.pos.x - o.x, v.pos.z - o.z) < .6) { const e = edgeOut(l), w = W3(e.x, 0, e.z), dx = w.x - v.pos.x, dz = w.z - v.pos.z, dd = Math.hypot(dx, dz) || 1, k = Math.min(dd, 2.5); v.pos.x += dx / dd * k; v.pos.z += dz / dd * k; v.heading = Math.atan2(dx, dz); } v._cin = { x: v.pos.x, z: v.pos.z }; }
  }
}
const edgeOut = l => { const c = [[-40, l.z, l.x + 40], [40, l.z, 40 - l.x], [l.x, -58, l.z + 58], [l.x, 52, 52 - l.z]].sort((a, b) => a[2] - b[2])[0]; return { x: c[0], z: c[1] }; };
function clearCars() { // art cars that were parked here before the cinema went up move to the nearest edge
  for (const v of (X.artCars || [])) { const l = toLocal(v.pos); if (!inside(l, 8)) continue; const e = edgeOut(l), w = W3(e.x, 0, e.z); v.pos.x = w.x; v.pos.z = w.z; if (v.g && v.g.position !== v.pos) v.g.position.set(w.x, v.g.position.y, w.z); v.target = null; }
}
function placeSitter(c, s) { c.g.position.copy(W3(s.x, HIP[s.kind], s.z - .05)); c.g.rotation.set(0, ROT, 0); X.animPerson(c, 'ride', .01, 0); }

// ================= sitting down =================
function nearSeat() {
  const P = X.P;
  if (S.seat || P.vehicle || P.flying || P.sky || P.ride || P.hidden || P.dead > 0 || P.struggle || !C0) return null;
  if (Math.abs(P.pos.y) > 1.5) return null;
  const l = toLocal(P.pos); if (l.x < -20 || l.x > 20 || l.z < -14 || l.z > 22) return null;
  let best = null, bd = 2; for (const s of seats) { const dd = Math.hypot(l.x - s.x, l.z - s.z); if (dd < bd && !s.occ) { bd = dd; best = s; } }
  return best;
}
function nearMarquee() { if (!C0 || S.seat) return false; const l = toLocal(X.P.pos); return Math.abs(l.x) < 9 && l.z > -48 && l.z < -36 && !X.P.vehicle; }
export function prompt() {
  const s = nearSeat(); if (s) return `<kbd>E</kbd>Take a seat${s.i === FRONT_MIDDLE ? ' · front row, right in the middle' : ''} · now showing "${S.mode === 'video' ? 'your own movie' : cur().title}"`;
  if (nearMarquee()) return `Phoenix Picture Palace · now showing "${S.mode === 'video' ? 'your own movie' : cur().title}" · find a seat`;
  return '';
}
export function interact() {
  const s = nearSeat(); if (!s) return false;
  if (X.wantedStars() > 0) { X.toast('Not with Rangers after you. Lose them first, then enjoy the film.'); return true; }
  if (X.jailed()) { X.toast('No films in the Ranger pen. Sorry!'); return true; }
  sit(s); return true;
}
function sit(s) {
  const P = X.P; if (X.armed()) X.holster();
  P.sitting = P.dancing = false; P.vel.set(0, 0, 0); P.vy = 0;
  S.seat = s; s.occ = true; S.watched = 0; S.camSnap = true;
  for (const a of parts.aud) if (a.seat === s) { a.c.g.visible = false; }
  hold(0); $('#cin').hidden = false; document.body.classList.add('cin-seated'); render(true);
  const f = cur(), left = Math.max(0, Math.round(f.len - S.t));
  X.toast(S.mode === 'video' ? 'Phoenix settles in. Your own movie is on the big screen.' : `Phoenix settles in. "${f.title}" ${S.t < 3 ? 'is just starting.' : `has ${left} s to go. Press 1–9 to start a film from the top.`}`);
  X.oneShot && X.oneShot(X.player, 'Interact', .5);
}
function stand(msg) {
  const s = S.seat; if (!s) return; if (S.big) setBig(false);
  S.seat = null; s.occ = false; if (S.mode === 'film') S.paused = false;
  const P = X.P, e = exitSpot(s);
  P.pos.set(e.x, X.groundHeight(e.x, e.z), e.z); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true; P.heading = ROT;
  X.player.g.rotation.set(0, ROT, 0);
  $('#cin').hidden = true; document.body.classList.remove('cin-seated');
  if (S.wingsOff) { S.wingsOff.visible = true; S.wingsOff = null; }
  for (const a of parts.aud) if (a.seat) a.c.g.visible = S.audOn;
  if (msg) X.toast(msg);
}
const exitSpot = s => ({ x: wx(s.x + 2.5, s.z), z: wz(s.x + 2.5, s.z) });
export function hold(dt) {
  const s = S.seat, P = X.P, pl = X.player; if (!s) return;
  P.pos.copy(W3(s.x, HIP[s.kind], s.z - .05)); P.vel.set(0, 0, 0); P.vy = 0; P.onGround = true; P.heading = ROT;
  pl.g.rotation.set(0, ROT, 0); pl.emberT = 1;           // seated, his embers settle (they would drift right across the picture)
  if (pl.wings && pl.wings.visible) { pl.wings.visible = false; S.wingsOff = pl.wings; }   // his own big wings would fill the bottom of the picture from the seat camera
  X.animPerson(pl, S.cheer > 0 ? 'dance' : 'ride', dt, 0);
}
export function camera(cam, dt) {
  const s = S.seat; if (!s) return;
  _cp.copy(W3(s.x, 1.9 + HIP[s.kind], s.z - 3.2));
  if (S.camSnap) { cam.position.copy(_cp); S.camSnap = false; } else cam.position.lerp(_cp, Math.min(1, dt * 6));
  cam.lookAt(screenW());
  if (Math.abs(cam.fov - 55) > .01) { cam.fov = 55; cam.updateProjectionMatrix(); }
}
export function key(code) {
  if (!S.seat) return false;
  if (S.big && (code === 'Escape' || code === 'KeyF')) { setBig(false); return true; }
  if (S.big) { bigHint(0, true); if (code === 'Tab' || code === 'KeyM' || code === 'KeyP') return true; }   // full screen: nothing opens underneath it
  if (code === 'Escape' || code === 'KeyM' || code === 'Tab' || code === 'KeyP') return false;   // pause, map and phone still open
  if (code === 'KeyE') { stand(); return true; }
  if (code === 'KeyF') { setBig(true); return true; }
  if (code === 'KeyO') { pickFiles(); return true; }
  if (code === 'Space') { togglePause(); return true; }
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(code);
  if (m) { const i = m[1] === '0' ? 9 : +m[1] - 1; setFilm(i); return true; }
  if (S.mode === 'video') {
    const v = S.vEl;
    if (code === 'ArrowRight' && v) { v.currentTime = Math.min((v.duration || 0) - .1, v.currentTime + 10); word('+10 s'); return true; }
    if (code === 'ArrowLeft' && v) { v.currentTime = Math.max(0, v.currentTime - 10); word('−10 s'); return true; }
    if (code === 'KeyN') { nextVideo(); return true; }
  } else {
    if (code === 'ArrowRight') { nextFilm(1); return true; }
    if (code === 'ArrowLeft') { nextFilm(-1); return true; }
  }
  return true;                                              // every other key is swallowed while you're in a seat
}
function togglePause() {
  if (S.mode === 'video') { const v = S.vEl; if (!v) return; if (S.vMuted) { S.vMuted = false; v.muted = false; if (v.paused) playV(); word('Sound on'); } else if (v.paused) { playV(); S.vPaused = false; word('Playing'); } else { v.pause(); S.vPaused = true; word('Paused'); } }
  else { S.paused = !S.paused; word(S.paused ? 'Paused' : 'Playing'); drawFrame(); }
  if (S.big) bigHint(0, true);
  render(true);
}
function word(t) { S.word = t; S.wordT = 2.6; render(true); }
export const duck = () => S.seat ? 0 : 1;                    // the world's music, scaled: off while Phoenix is in a seat

// ================= the marquee sign =================
function marquee() {
  const g = parts.signCtx; if (!g) return;
  g.clearRect(0, 0, 1152, 192);
  const gr = g.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, '#5a0f2a'); gr.addColorStop(1, '#2a0618'); g.fillStyle = gr; g.fillRect(0, 0, 1152, 118);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23f'; let ts = 76; g.font = `400 ${ts}px ${DISPLAY}`; while (g.measureText('PHOENIX PICTURE PALACE').width > 1080 && ts > 30) { ts -= 2; g.font = `400 ${ts}px ${DISPLAY}`; } g.fillText('PHOENIX PICTURE PALACE', 576, 62);
  g.fillStyle = '#fff6e0'; g.fillRect(0, 118, 1152, 74); g.fillStyle = '#1a1014'; g.fillRect(0, 118, 1152, 5);
  const t = S.mode === 'video' ? 'YOUR OWN MOVIE' : cur().title.toUpperCase(); let size = 44; g.font = `800 ${size}px ${FONT}`;
  const full = 'NOW SHOWING: ' + t; while (g.measureText(full).width > 1090 && size > 22) { size -= 2; g.font = `800 ${size}px ${FONT}`; }
  g.fillStyle = '#1a1014'; g.fillText(full, 576, 157);
  parts.signTex.needsUpdate = true;
}

// ================= your own movie (a local file: nothing is uploaded or kept) =================
let input = null;
function pickFiles() {
  if (!input) {
    input = document.createElement('input'); input.type = 'file'; input.accept = 'video/*'; input.multiple = true; input.style.display = 'none'; document.body.appendChild(input);
    input.addEventListener('change', () => { const fs = [...(input.files || [])]; input.value = ''; if (fs.length) playFiles(fs); if (X.relock) X.relock(); });
    input.addEventListener('cancel', () => { if (X.relock) X.relock(); });   // the mouse comes back to the game either way
  }
  if (X.releaseLock) X.releaseLock(); if (X.clearKeys) X.clearKeys();
  try { input.click(); } catch (e) { word('The projector cannot open files here.'); }
}
export function playFiles(files) { // files: File objects (or {name, url} for tests)
  for (const v of S.vids) if (v.own) URL.revokeObjectURL(v.url);
  S.vids = files.map(f => f.url ? { name: f.name || 'movie', url: f.url, own: false } : { name: f.name, url: URL.createObjectURL(f), own: true });
  S.vi = 0; startVideo();
}
function videoEl() {
  if (S.vEl) return S.vEl;
  const v = document.createElement('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous';
  $('#cinHold').appendChild(v);
  v.addEventListener('loadedmetadata', fitVideo);
  v.addEventListener('ended', () => nextVideo(true));
  v.addEventListener('error', () => { if (S.mode !== 'video') return; X.toast('The projector can\'t read that one. Try an .mp4.'); nextVideo(true); });
  S.vEl = v; parts.vidTex = new THREE.VideoTexture(v); parts.vidTex.colorSpace = THREE.SRGBColorSpace; parts.vidMesh.material.map = parts.vidTex; parts.vidMesh.material.needsUpdate = true;
  return v;
}
function startVideo() {
  const it = S.vids[S.vi]; if (!it) { stopVideo(); return; }
  const v = videoEl(); S.mode = 'video'; S.vPaused = false; S.mus.next = 0;
  v.src = it.url; v.currentTime = 0; v.volume = 0; v.muted = false; S.vMuted = false; playV();
  parts.vidMesh.visible = false; marquee(); render(true); word(`Your own movie: ${it.name}`);
  if (S.big) bigShow();
}
function playV() { // a browser that wants a click before sound gets a muted start, and Space turns the sound on
  const v = S.vEl; if (!v) return;
  v.play().catch(err => { if (err && err.name === 'NotAllowedError' && !v.muted) { v.muted = true; S.vMuted = true; v.play().catch(() => {}); word('Press Space for sound'); } });
}
function fitVideo() {
  const v = S.vEl; if (!v || !v.videoWidth) return; const a = v.videoWidth / v.videoHeight, w = a > SCR.w / SCR.h ? SCR.w : SCR.h * a, h = w / a;
  parts.vidMesh.scale.set(w, h, 1); parts.vidMesh.visible = S.mode === 'video';
}
function nextVideo(auto) { if (S.mode !== 'video') return; S.vi++; if (S.vi >= S.vids.length) { stopVideo(); if (auto) word('That was the last one. Back to the shorts.'); return; } startVideo(); }
function stopVideo(keepFilm) {
  const v = S.vEl; if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
  parts.vidMesh.visible = false; S.mode = 'film';
  for (const it of S.vids) if (it.own) URL.revokeObjectURL(it.url); S.vids = [];   // back to the shorts: only playFiles() starts own movies again, so let the files go
  if (!keepFilm) { S.t = 0; S.watched = 0; S.paused = false; marquee(); drawFrame(); render(true); if (S.big) bigShow(); }
}
function video(d) {
  const v = S.vEl; if (!v || S.mode !== 'video') return;
  const k = S.seat || S.big ? 1 : clamp(1 - (d - 12) / 78, 0, 1), vol = clamp((X.settings ? X.settings.vol : .8) * k, 0, 1);
  if (Math.abs(v.volume - vol) > .01) v.volume = vol;
  if (d > 150 && !S.big && !v.paused) { v.pause(); S.vFar = true; }
  else if (d <= 150 && S.vFar && !S.vPaused) { S.vFar = false; playV(); }
}

export function gamePause(on) { // game.js syncPause: the pause menu, the phone or a card stops your own movie too, and it plays on after
  const v = S.vEl; if (!v || S.mode !== 'video') { S.vHeld = false; return; }
  if (on) { if (!v.paused) { v.pause(); S.vHeld = true; } }
  else if (S.vHeld) { S.vHeld = false; if (!S.vPaused && !S.vFar) playV(); }
}

// ================= full screen: the film alone, the world frozen =================
export const big = () => S.big && !!S.seat;
function setBig(on) {
  S.big = on; const el = $('#cinBig'); el.hidden = !on;
  if (on) { bigShow(); bigHint(0, true); if (X.releaseLock) X.releaseLock(); }
  else { const h = $('#cinHold'); if (parts.canvas.parentNode !== h) h.appendChild(parts.canvas); if (S.vEl && S.vEl.parentNode !== h) h.appendChild(S.vEl); S.camSnap = true; if (X.relock) X.relock(); }
}
function bigShow() { const el = $('#cinBig'), m = el.querySelector('.cbm'); const want = S.mode === 'video' && S.vEl ? S.vEl : parts.canvas; if (want.parentNode !== m) { m.textContent = ''; m.appendChild(want); } const other = want === parts.canvas ? S.vEl : parts.canvas; if (other && other.parentNode === m) $('#cinHold').appendChild(other); }
function bigHint(dt, show) { S.hintT = show ? 3 : S.hintT - dt; const h = $('#cinBig .cbh'); if (h) h.style.opacity = S.hintT > 0 ? 1 : 0; }
export function tick(dt) {                                  // full screen: game.js calls this instead of the world update
  const now = performance.now(); S.lastNow = now;
  advance(dt); S.drawT -= dt; if (S.drawT <= 0) { S.drawT = 1 / 30; drawFrame(); }
  music(1); video(0); bigHint(dt); S.uiT -= dt; if (S.uiT <= 0) { S.uiT = .3; render(false); }
}

// ================= the panel =================
const CSS = `
#cin{position:fixed;left:50%;bottom:calc(22px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:6;background:var(--panel);border:1px solid rgba(234,220,192,.18);border-radius:10px;padding:10px 14px 9px;width:min(660px,calc(100vw - 440px));min-width:360px;box-sizing:border-box;color:var(--dust);font-family:var(--body);text-shadow:0 1px 2px rgba(0,0,0,.6)}
#cin[hidden]{display:none}
#cin .cih{display:flex;align-items:baseline;gap:10px;font-family:var(--mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--dust-dim);white-space:nowrap;overflow:hidden}
#cin .cih b{font-family:var(--display);font-weight:400;font-size:18px;letter-spacing:.02em;text-transform:none;color:var(--dust)}
#cin .cih .ciw{margin-left:auto;color:#ffd23f;letter-spacing:.06em;overflow:hidden;text-overflow:ellipsis}
#cin .cif{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:8px 0}
#cin .cif button{min-width:0;font:inherit;font-size:11.5px;color:var(--dust);background:rgba(234,220,192,.06);border:1px solid rgba(234,220,192,.22);border-radius:7px;padding:5px 6px 4px;cursor:pointer;text-align:left;line-height:1.15;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5px;align-items:start;align-content:start;overflow:hidden}
#cin .cif button kbd{margin:0;grid-row:1/span 2}
#cin .cif button[hidden]{display:none}
#cin .cif button:nth-child(10){grid-column:1/-1}
#cin .cif button span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
#cin .cif button small{display:block;font-size:9.5px;color:var(--dust-dim);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cin .cif button.on{border-color:var(--cc,#ffd23f);background:color-mix(in srgb,var(--cc,#ffd23f) 22%,transparent);box-shadow:0 0 12px color-mix(in srgb,var(--cc,#ffd23f) 45%,transparent)}
#cin .cif button.lock{opacity:.45}
#cin .cim{display:flex;align-items:center;gap:12px;font-family:var(--mono);font-size:11px;letter-spacing:.06em}
#cin .cim .lbl{color:var(--dust-dim);font-size:10px;letter-spacing:.14em;text-transform:uppercase;min-width:58px}
#cin .cibar{flex:1;height:9px;border-radius:5px;background:rgba(234,220,192,.12);overflow:hidden;position:relative}
#cin .cibar i{position:absolute;inset:0 auto 0 0;width:0;border-radius:5px;background:linear-gradient(90deg,#ff6b35,#ffd23f)}
#cin .cik{margin-top:8px;font-size:12px;opacity:.82;line-height:1.7}
#cin .cik .sep{display:inline-block;width:1px;height:11px;background:rgba(234,220,192,.3);margin:0 8px;vertical-align:-1px}
#cin .cit{display:none;gap:6px;margin-top:8px}
#cin .cit button{flex:1;font:inherit;font-size:14px;color:var(--dust);background:rgba(234,220,192,.1);border:1px solid rgba(234,220,192,.3);border-radius:8px;padding:10px 6px}
@media (max-width:860px){#cin{left:auto;right:12px;transform:none;min-width:0;width:calc(100vw - 222px)}}
body.touch #cin{min-width:0;width:calc(100vw - 24px)}
body.touch #cin .cik{display:none}
body.touch #cin .cit{display:flex}
body.photo #cin{visibility:hidden}
body.cin-seated #hotbar{visibility:hidden}
#cinHold{position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1}
#cinBig{position:fixed;inset:0;z-index:20;background:#000;display:grid;place-items:center}
#cinBig[hidden]{display:none}
#cinBig .cbm{position:absolute;inset:0;display:grid;place-items:center}
#cinBig .cbm canvas,#cinBig .cbm video{width:100%;height:100%;object-fit:contain;display:block}
#cinBig .cbh{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(20,15,11,.7);color:var(--dust);font-family:var(--body);font-size:13px;padding:7px 14px;border-radius:8px;white-space:nowrap;transition:opacity .6s;text-shadow:0 1px 2px #000}
#cinBig .cbx{display:none;position:absolute;right:calc(14px + env(safe-area-inset-right,0px));top:calc(14px + env(safe-area-inset-top,0px));font:inherit;font-family:var(--body);font-size:15px;color:var(--dust);background:rgba(20,15,11,.75);border:1px solid rgba(234,220,192,.35);border-radius:10px;padding:10px 16px;z-index:1}
body.touch #cinBig .cbx{display:block}
body.touch #cinBig .cbh{display:none}
`;
function buildPanel() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const hold = document.createElement('div'); hold.id = 'cinHold'; document.body.appendChild(hold); hold.appendChild(parts.canvas);
  const bg = document.createElement('div'); bg.id = 'cinBig'; bg.hidden = true; bg.innerHTML = `<div class="cbm"></div><div class="cbh"><kbd>Esc</kbd><kbd>F</kbd>Back to the seat · <kbd>Space</kbd>Pause · <kbd>←</kbd><kbd>→</kbd>Next · <kbd>1</kbd>–<kbd>9</kbd>Pick · <kbd>E</kbd>Leave</div><button class="cbx" type="button">✕ Back to the seat</button>`; document.body.appendChild(bg);
  bg.addEventListener('pointerdown', e => { e.preventDefault(); bigHint(0, true); });
  bg.querySelector('.cbx').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.big) setBig(false); });   // touch has no Esc / F: a visible way out
  const el = document.createElement('div'); el.id = 'cin'; el.hidden = true;
  el.innerHTML = `<div class="cih"><b>Phoenix Picture Palace</b><span id="cinnow"></span><span class="ciw" id="cinword"></span></div>
    <div class="cif" id="cinf">${FILMS.map((f, i) => `<button data-f="${i}"><kbd>${(i + 1) % 10}</kbd><span></span><small></small></button>`).join('')}</div>
    <div class="cim"><span class="lbl" id="cinstate">Playing</span><span class="cibar" id="cinbar"><i></i></span><span id="cintime">0:00 / 0:00</span></div>
    <div class="cik" id="cinkeys"></div>
    <div class="cit"><button data-a="prev">◀</button><button data-a="pause">Pause</button><button data-a="next">▶</button><button data-a="big">Full screen</button><button data-a="own">Own movie</button><button data-a="leave">Leave</button></div>`;
  document.body.appendChild(el);
  el.querySelectorAll('#cinf button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.seat) setFilm(+b.dataset.f); }));
  el.querySelectorAll('.cit button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!S.seat) return; const a = b.dataset.a; if (a === 'prev') key('ArrowLeft'); else if (a === 'next') key('ArrowRight'); else if (a === 'pause') togglePause(); else if (a === 'big') setBig(true); else if (a === 'own') pickFiles(); else stand(); }));
}
const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const KEYS_FILM = '<kbd>1</kbd>–<kbd>9</kbd>Pick<i class="sep"></i><kbd>←</kbd><kbd>→</kbd>Next<i class="sep"></i><kbd>Space</kbd>Pause<i class="sep"></i><kbd>F</kbd>Full screen<i class="sep"></i><kbd>O</kbd>Your own movie<i class="sep"></i><kbd>E</kbd>Leave';
const KEYS_VID = '<kbd>←</kbd><kbd>→</kbd>Seek 10 s<i class="sep"></i><kbd>N</kbd>Next file<i class="sep"></i><kbd>Space</kbd>Pause<i class="sep"></i><kbd>F</kbd>Full screen<i class="sep"></i><kbd>1</kbd>–<kbd>9</kbd>Back to the shorts<i class="sep"></i><kbd>E</kbd>Leave';
function render(force) {
  if (!S.seat) return; const vid = S.mode === 'video', v = S.vEl, f = cur();
  if (force) {
    $('#cinnow').textContent = vid ? 'your own movie' : 'now showing';
    $('#cinkeys').innerHTML = vid ? KEYS_VID : KEYS_FILM;
    document.querySelectorAll('#cinf button').forEach((b, i) => {
      const F = FILMS[i], ok = unlocked(F); b.classList.toggle('on', !vid && i === S.film); b.classList.toggle('lock', !ok); b.style.setProperty('--cc', F.col || '#ffd23f');
      b.hidden = !ok;   // nine films, three by three like the number keys; the secret reel joins them (full width) once it is found
      b.querySelector('span').textContent = ok ? F.title : '???'; b.querySelector('small').textContent = ok ? F.sub : 'a secret reel'; b.title = ok ? F.title : 'Locked';
    });
  }
  $('#cinword').textContent = S.wordT > 0 ? S.word : vid ? (S.vids[S.vi] ? S.vids[S.vi].name : '') : f.title;
  const paused = vid ? !!(v && v.paused) : S.paused, t = vid ? (v ? v.currentTime : 0) : S.t, len = vid ? (v && isFinite(v.duration) ? v.duration : 0) : f.len;
  $('#cinstate').textContent = paused ? 'Paused' : 'Playing';
  $('#cinbar i').style.width = (len ? clamp(t / len, 0, 1) * 100 : 0).toFixed(1) + '%';
  $('#cintime').textContent = `${mmss(t)} / ${mmss(len)}`;
}

// ================= the API =================
export const hooks = { onFinish: null };
export function onFinish(fn) { hooks.onFinish = typeof fn === 'function' ? fn : null; }   // fn(film {id,title,index}, seatIndex, {whole, watched, len})
export function unlock(what) {
  if (what !== 'making') return false; const st = X.state.story; st.cin = st.cin || {}; if (st.cin.making) return false;
  st.cin.making = true; render(true); X.toast('A secret reel arrived at the Phoenix Picture Palace: "The Making of Phoenix in the Dusty City". Press 0 in a seat.'); return true;
}
export const active = () => !!S.seat;
export const seatIndex = () => S.seat ? S.seat.i : -1;
export function exitXZ() { return S.seat ? exitSpot(S.seat) : { x: X.P.pos.x, z: X.P.pos.z }; }
export function seatPos(i) { const s = seats[i]; return s ? W3(s.x, 0, s.z) : null; }
export function screenTop() { return W3(0, SCR.y + SCR.h / 2 + 3.75, SCR.z - .4); }   // the tip of the star on top of the screen: golden duck 11 sits there, in front of the shell
export function places() { return C0 ? [{ id: 'cinema', name: 'Phoenix Picture Palace', icon: '🎬', col: '#ffd23f', pos: W3(0, 0, -46), sub: 'films all day · bring your own movie' }] : []; }
export const films = () => FILMS.map((f, i) => ({ i, id: f.id, title: f.title, len: f.len, locked: !unlocked(f) }));
export const tex = () => parts.tex;                          // the film texture (for a second screen, e.g. the Drive-In)
export function initCinema(ctx) {
  X = ctx;
  try { build(); clearCars(); buildPanel(); S.film = Math.floor(Math.random() * 6); S.t = Math.random() * FILMS[S.film].len * .5; marquee(); drawFrame(); }
  catch (e) { console.error('cinema', e); }
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load(`400 60px ${DISPLAY}`), document.fonts.load(`600 34px ${FONT}`), document.fonts.load(`800 34px ${FONT}`)]).then(() => { marquee(); drawFrame(); if (parts.poster) { drawPoster(parts.poster.g); parts.poster.t.needsUpdate = true; } }).catch(() => {});
}
// test hook (offscreen scripted runs)
export const _test = { S, seats, parts, FILMS, setFilm, nextFilm, finished, sit: i => sit(seats[i]), stand, setBig, startVideo, stopVideo, drawFrame, W3, toLocal, get C0() { return C0; }, ROT: () => ROT };
