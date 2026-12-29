// Phoenix in the Dusty City — "Crude Awakening", an oil-rig art installation out on the deep playa (10:45, 230 m).
// A 36 m steel oil derrick on a drill pad, a nodding pumpjack, oil barrels, and eight giant rusted-steel figures
// kneeling and reaching up toward the rig. A neon board counts down, and every 5 minutes of play the rig erupts:
// a white flash, a shockwave ring racing over the dust, a condensation shell, and a fireball that climbs into a
// rolling mushroom cloud ~420 m tall, glowing orange from inside before it cools to grey smoke (~60 s), burning embers raining out,
// and a shockwave: a bending-air dome and a dust wall that race out ~950 m, shoving cars and throwing Phoenix back as they pass.
// The boom, the shake and the punch arrive with the front. It is art: nobody gets hurt and the rig stays standing.
// Hooks in game.js: initCrude(ctx) at boot, update(dt) each frame, prompt() for the controls bar, places() for the GPS.
// Uses Math.random only, so the seeded world stays identical.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { lamp } from './gfx/lamps.js?v=6';
import { OLD, SAFE } from './gfx/look.js?v=7';
import { Shape, frame, on } from './gfx/shapes.js?v=4';
import { M_, lantern } from './gfx/campkit.js?v=4';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const AT = { h: 10.75, r: 230 }, EVERY = 300, LAST = 60, HTOP = 36;
const C = { pos: null, g: null, jack: null, board: null, boardCtx: null, boardTex: null, timer: 0, shown: -1, blast: null, near: false };

// ======================================================================= the installation
function beam(list, a, b, w) { // a box from point a to point b (for the derrick lattice)
  const len = a.distanceTo(b), g = new THREE.BoxGeometry(w, len, w);
  const m = new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m); list.push(g);
}
function derrick(steel) {
  const parts = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const half = y => lerp(5, 1.1, y / HTOP), corner = (i, y) => { const s = half(y), a = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]; return V(a[0] * s, y, a[1] * s); };
  for (let i = 0; i < 4; i++) beam(parts, corner(i, .6), corner(i, HTOP), .42);
  const levels = [.6, 4.5, 8.5, 12.5, 16.5, 20.5, 24.5, 28.5, 32.5, HTOP];
  for (let l = 0; l < levels.length; l++) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4; beam(parts, corner(i, levels[l]), corner(j, levels[l]), .22);
    if (l < levels.length - 1) { beam(parts, corner(i, levels[l]), corner(j, levels[l + 1]), .13); beam(parts, corner(j, levels[l]), corner(i, levels[l + 1]), .13); }
  }
  // the crown block, a gin pole and the drill floor with its little doghouse
  const crown = new THREE.BoxGeometry(3.2, 1.2, 3.2); crown.translate(0, HTOP + .6, 0); parts.push(crown);
  const gin = new THREE.BoxGeometry(.3, 3.5, .3); gin.translate(.9, HTOP + 2.6, 0); parts.push(gin);
  const floor = new THREE.BoxGeometry(9, .4, 9); floor.translate(0, 4.5, 0); parts.push(floor);
  const dog = new THREE.BoxGeometry(3, 2.6, 2.4); dog.translate(5.5, 5.9, 0); parts.push(dog);
  const stairs = new THREE.BoxGeometry(1.2, .2, 6.5); stairs.applyMatrix4(new THREE.Matrix4().makeRotationX(-.62)); stairs.translate(-3.2, 2.4, 6.6); parts.push(stairs);
  const kelly = new THREE.CylinderGeometry(.18, .18, HTOP - 6, 8); kelly.translate(0, 4.6 + (HTOP - 6) / 2, 0); parts.push(kelly);
  const mesh = new THREE.Mesh(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), steel); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
// a giant welded figure kneeling in the dust, leaning in and reaching both arms up toward the rig (local +Z faces it).
// Built from joints, so every limb meets the next one.
function limb(parts, a, b, r0, r1) {
  const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1 ?? r0, r0, len, OLD ? 10 : 8);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
  parts.push(g);
}
function ball(parts, p, r, sy) { const g = new THREE.SphereGeometry(r, OLD ? 12 : 10, OLD ? 9 : 6); if (sy) g.scale(1, sy, 1); g.translate(p.x, p.y, p.z); parts.push(g); }
function figure(rust, dark, pose) {
  const g = new THREE.Group(), parts = [], V = (x, y, z) => new THREE.Vector3(x, y, z), lean = pose.lean;
  const pelvis = V(0, 3.4, -.6), chest = V(0, 3.4 + 4.3 * Math.cos(lean), -.6 + 4.3 * Math.sin(lean));
  for (const s of [-1, 1]) {
    const knee = V(s * 1, .55, .9), foot = V(s * 1, .45, -2.6), hip = V(s * .85, 3.3, -.6);
    limb(parts, foot, knee, .5, .55); ball(parts, knee, .62); limb(parts, knee, hip, .62, .7); ball(parts, foot, .5, .8);
  }
  ball(parts, pelvis, 1.05, .8); limb(parts, pelvis, chest, 1.0, 1.35); ball(parts, chest, 1.35, .85);
  const neck = chest.clone().add(V(0, 1.1, .25)); limb(parts, chest, neck, .5); ball(parts, neck.clone().add(V(0, .75, .2)), .95, 1.12);
  for (const s of [-1, 1]) {
    const up = pose.arms[s < 0 ? 0 : 1], sh = chest.clone().add(V(s * 1.45, .35, 0));
    const el = sh.clone().add(V(s * (.9 - up * .4), 2.4 + up * .6, 1.4 + (1 - up) * .8));
    const hand = el.clone().add(V(s * (.2 - up * .3), 2.2 + up * .8, 1.6 - up * .5));
    ball(parts, sh, .62); limb(parts, sh, el, .5, .42); ball(parts, el, .45); limb(parts, el, hand, .42, .34);
    // an open hand: palm + four splayed fingers
    ball(parts, hand, .48, .6);
    for (let f = 0; f < 4; f++) { const a = (f - 1.5) * .32; limb(parts, hand, hand.clone().add(V(Math.sin(a) * .5 + s * .1, .85, Math.cos(a) * .25)), .1, .07); }
  }
  const body = new THREE.Mesh(mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q)), rust); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // welded seams: dark bands round the torso
  for (let i = 0; i < 4; i++) { const k = (i + 1) / 5, c = pelvis.clone().lerp(chest, k); const b = new THREE.Mesh(new THREE.TorusGeometry(1.03 + k * .32, .07, 4, OLD ? 22 : 12), dark); b.position.copy(c); b.rotation.x = Math.PI / 2 - lean; g.add(b); }
  if (!OLD) figureLights(g, chest, neck, lean);
  return g;
}
// what makes the rig a piece of art and not a machine: painted bands and lamps up the derrick, a striped pad, bunting-coloured barrels round
// the edge of it, and a lit heart and eyes in every kneeling figure (figureLights)
function dress(g) {
  const s = new Shape(), red = M_.paint(0xd8492e), cream = M_.paint(0xfbeed2), gold = M_.paint(0xffb52e), teal = M_.paint(0x1fa3a0), half = y => lerp(5, 1.1, y / HTOP) + .05, lit = M_.light(0xff9a3c), S = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const [a, b] of S) for (let i = 0; i < 8; i++) { const y0 = 4.9 + i * 3.9, y1 = y0 + 1.9; s.bar(i % 2 ? cream : red, [a * half(y0), y0, b * half(y0)], [a * half(y1), y1, b * half(y1)], .3, .3, 4); if (i < 8) s.ball(lit, .3, .3, .3, a * (half(y0) + .35), y0 - .2, b * (half(y0) + .35), 0); }
  s.box(gold, 3.7, .5, 3.7, 0, HTOP + 1.3, 0, .12); s.box(red, 3.5, .5, 3.5, 0, HTOP + .1, 0, .12); for (let i = 0; i < 4; i++) { const F = frame(Math.sin(i * TAU / 4) * 4.62, 0, Math.cos(i * TAU / 4) * 4.62, i * TAU / 4); for (let k = 0; k < 9; k++) s.rect(k % 2 ? cream : red, F, -4.5 + k, 4.25, -3.5 + k, 4.8, 0); }
  for (let i = 0; i < 4; i++) { const F = { ...frame(Math.sin(i * TAU / 4) * 7.02, 0, Math.cos(i * TAU / 4) * 7.02, i * TAU / 4) }; for (let k = 0; k < 14; k++) s.quad(k % 2 ? gold : M_.paint(0x3a2a34), on(F, -7 + k, .02), on(F, -6 + k, .02), on(F, -6 + Math.min(13, k + .5), .6), on(F, -7 + k + .5 * (k < 13 ? 1 : 0), .6)); }
  s.box(teal, 3.3, .3, 2.7, 5.5, 7.35, 0, .1); s.box(M_.light(0xffc070, .8), .06, 1.0, 1.1, 7.03, 6.1, 0); for (const e of [-1, 1]) { s.bar(red, [e * 4.4, 3.3, 29.6], [e * 4.4, 7.9, 29.6], .16, .16, 4, 2); lantern(s, [e * 4.95, 7.6, 29.7], 2); s.bar(red, [e * 4.4, 7.6, 29.7], [e * 5.0, 7.6, 29.7], .08, .08, 4); } s.bar(red, [-4.8, 7.4, 29.7], [4.8, 7.4, 29.7], .14, .14, 4, 2); s.build(g);
}
// eyes, a grille in the chest with fire behind it, shoulder plates: at the joints figure() worked out
function figureLights(g, chest, neck, lean) {
  const s = new Shape(), eye = M_.light(0xffc04a, 1), brass = M_.metal(0xd9a441), hx = neck.y + .75, hz = neck.z + .2; s.at(0, chest.y, chest.z, 0, lean); for (const e of [-1, 1]) s.lathe(brass, [[.78, 0], [.6, .34], [0, .46]], 8, e * 1.4, .45, 0);
  const F = frame(0, -.35, 1.24); s.disc(M_.light(0xff6a2a, .9), F, 0, 0, .72, .03, 10); for (const u of [-.42, 0, .42]) s.bar(brass, on(F, u, -.66, .1), on(F, u, .66, .1), .07, .07, 4); s.bend(brass, Array.from({ length: 10 }, (_, i) => on(F, Math.cos(i / 10 * TAU) * .78, Math.sin(i / 10 * TAU) * .78, .06)), .1, 4, true);
  s.at(0, hx, hz, 0, -.55); const E = frame(0, 0, .88); for (const e of [-1, 1]) s.disc(eye, E, e * .36, .12, .23, .04, 8, .3); s.rect(M_.paint(0x2a1218), E, -.32, -.42, .32, -.3, .02); s.lathe(brass, [[.42, .92], [.3, 1.25], [0, 1.7]], 6, 0, 0, 0); s.at(); s.build(g);
}
function pumpjack(steel, paint) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, .4, 8), steel); base.position.y = .2; g.add(base);
  const sam = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.5, .5), steel); sam.position.set(0, 2.5, 0); g.add(sam);
  const beamG = new THREE.Group(); beamG.position.set(0, 4.8, 0); g.add(beamG);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(.6, .7, 8.4), paint); walk.position.z = .4; beamG.add(walk);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, .7, 16, 1, false, 0, Math.PI * .8), paint); head.rotation.z = Math.PI / 2; head.rotation.x = Math.PI * .6; head.position.set(0, -.3, 4.6); beamG.add(head);
  const crank = new THREE.Group(); crank.position.set(0, 1.6, -3.2); g.add(crank);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.3, 2.6, 1), paint); w.position.set(s * .7, -.5, 0); crank.add(w); }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 6, 6), steel); rod.position.set(0, 1.6, 5.9); g.add(rod);
  if (!OLD) { const s = new Shape(), w = M_.paint(0xfbeed2), k = M_.paint(0x2a1830), r = M_.paint(0xd8492e); for (const e of [-1, 1]) { const F = frame(e * .37, -.1, 4.7, e * TAU / 4); s.disc(w, F, 0, .35, .36, .02, 9); s.disc(k, F, e * -.08, .35, .17, .04, 7); s.disc(r, F, e * -.55, -.3, .16, .03, 7); for (let i = 0; i < 5; i++) s.rect(i % 2 ? w : r, frame(e * .31, .4, 0, e * TAU / 4), -3 + i * 1.1, -.35, -2.45 + i * 1.1, .33, .02); } for (let i = 0; i < 6; i++) s.lathe(r, [[.24, 0], [0, .7]], 4, 0, .35, 4.6 - i * .75, true, 0, TAU, .6, 1); s.build(beamG); const b = new Shape(); for (const e of [-1, 1]) for (const z of [-1.7, 1.7]) b.bar(steel, [e * .7, .3, z], [0, 4.7, 0], .16, .13, 4); b.build(g); }   // the head nods like an animal's: eyes, stripes, a crest
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, beam: beamG, crank, rod };
}
function barrel(paint) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 1.25, 14), paint); b.position.y = .63; g.add(b); for (const y of [.25, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.43, .03, 4, 16), X.mat(0x222222)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); } b.castShadow = true; return g; }
function drawBoard(sec) {
  const x = C.boardCtx, w = 1024, h = 420;
  x.fillStyle = '#0a0705'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ff6b35'; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20);
  x.textAlign = 'center'; x.shadowColor = '#ff6b35'; x.shadowBlur = 24; x.fillStyle = '#ffb35a'; x.font = `800 ${OLD ? 104 : 92}px Rubik, system-ui, sans-serif`; x.fillText('CRUDE AWAKENING', w / 2, 130);
  x.shadowBlur = 0; x.fillStyle = '#d8c39c'; x.font = '600 40px Rubik, system-ui, sans-serif'; x.fillText(sec < 0 ? 'ERUPTING NOW!' : 'NEXT ERUPTION IN', w / 2, 220);
  if (sec >= 0) { x.shadowColor = '#ff2a10'; x.shadowBlur = 30; x.fillStyle = sec <= 10 ? '#ff3b2a' : '#ffd23f'; x.font = '800 150px "SF Mono", Menlo, monospace'; x.fillText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, w / 2, 372); }
  C.boardTex.needsUpdate = true;
}
function buildRig() {
  const p = X.clockPos(AT.h, AT.r); C.pos = p;
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(-p.x, -p.z); // +Z faces the Man
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4440, metalness: .75, roughness: .55 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x7a3d1c, metalness: .55, roughness: .82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1a12, metalness: .6, roughness: .7 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x1d1d1d, metalness: .4, roughness: .5 });
  if (!OLD) { steel.color.set(0x6a5a5e); steel.metalness = .35; rust.color.set(0xb0532c); rust.metalness = .15; dark.color.set(0x5a2c20); dark.metalness = .2; paint.color.set(0x3a3448); paint.metalness = .1; steel.userData.fam = 4; rust.userData.fam = dark.userData.fam = 6; }   // painted, not black: it has to read by day
  const pad = new THREE.Mesh(new THREE.BoxGeometry(14, .6, 14), X.mat(0x6d665e, { roughness: .95 })); pad.position.y = .3; pad.receiveShadow = true; g.add(pad);
  g.add(derrick(steel));
  // eight worshippers in a ring, all reaching for the rig
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + TAU / 16, r = 19 + (i % 2) * 2.5, f = figure(rust, dark, { lean: .22 + (i % 3) * .1, arms: [R(.3, 1), R(.3, 1)] });
    f.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); f.rotation.y = a + Math.PI; f.scale.setScalar(R(1.05, 1.25)); g.add(f);
    const w = new THREE.Vector3(); f.getWorldPosition(w);
  }
  const pj = pumpjack(steel, new THREE.MeshStandardMaterial({ color: 0xd9a21a, metalness: .5, roughness: .45 })); pj.g.position.set(-11, 0, -8); pj.g.rotation.y = .6; g.add(pj.g); C.jack = pj;
  for (let i = 0; i < 9; i++) { const b = barrel(!OLD ? M_.paint([0xd8492e, 0x1fa3a0, 0xffb52e][i % 3]) : i % 3 ? paint : new THREE.MeshStandardMaterial({ color: 0x9a2a18, metalness: .5, roughness: .5 })); const a = R(0, TAU), r = R(8.5, 13); b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); if (i % 4 === 0) { b.rotation.z = Math.PI / 2; b.position.y = .42; } g.add(b); }
  // a pipe run to the pumpjack and a flare stack that burns at night
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, 12, 10), steel); pipe.rotation.z = Math.PI / 2; pipe.rotation.y = .6; pipe.position.set(-5.5, .45, -4); g.add(pipe);
  // the countdown board on two legs, facing the Man
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 420; C.boardCtx = cv.getContext('2d');
  C.boardTex = new THREE.CanvasTexture(cv); C.boardTex.colorSpace = THREE.SRGBColorSpace;
  C.board = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.7), new THREE.MeshStandardMaterial({ map: C.boardTex, emissive: 0xffffff, emissiveMap: C.boardTex, emissiveIntensity: .9 }));
  C.board.position.set(0, 5.2, 30); g.add(C.board); if (!OLD) dress(g);
  const back = new THREE.Mesh(new THREE.BoxGeometry(9.4, 4, .3), paint); back.position.set(0, 5.2, 29.8); g.add(back);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.3, 3.4, .3), steel); leg.position.set(s * 3.8, 1.7, 29.8); g.add(leg); }
  drawBoard(EVERY);
  X.scene.add(g); C.g = g; g.updateMatrixWorld(true);
  // obstacles: the pad (a ramp you can walk up), each figure, the board legs, the pumpjack
  X.obstacles.push({ x: p.x, z: p.z, r: 6.5 });
  g.children.forEach(o => { if (o.isGroup && o !== pj.g) { const w = new THREE.Vector3(); o.getWorldPosition(w); if (Math.hypot(w.x - p.x, w.z - p.z) > 15 && Math.hypot(w.x - p.x, w.z - p.z) < 25) X.obstacles.push({ x: w.x, z: w.z, r: 2.6 }); } });
  { const w = new THREE.Vector3(); pj.g.getWorldPosition(w); X.obstacles.push({ x: w.x, z: w.z, r: 2.2 }); }
  for (const s of [-1, 1]) { const w = new THREE.Vector3(s * 3.8, 0, 29.8).applyMatrix4(g.matrixWorld); X.obstacles.push({ x: w.x, z: w.z, r: .5 }); }
  // the flare stack on the gin pole: three flickering flame cones and a warm light, brighter at night
  const fg = new THREE.Group(); fg.position.set(.9, HTOP + 4.4, 0); g.add(fg); C.flames = [];
  [[0xff4a10, 1.4, 5], [0xff9a2a, 1, 4], [0xffe9a0, .5, 2.6]].forEach(([c, r, h]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending })); m.geometry.translate(0, h / 2, 0); fg.add(m); C.flames.push(m); if (X.FIRE) m.visible = false; });
  if (X.FIRE) C.torch = X.FIRE.torch(fg, 6.4, .52);
  C.flareLight = lamp(0xff8a3a, 0, 140, 2); C.flareLight.position.set(0, 3, 0); fg.add(C.flareLight);
  buildBlast();
}

// ======================================================================= the eruption
// particle groups, in order: cap (fireball → mushroom), stem, base surge, condensation collar, flying embers, the dust wall on the shock front
const N_CAP = 2100, N_STEM = 820, N_BASE = 620, N_COL = 340, N_DEB = 420, N_WALL = 1100;
const E1 = N_CAP, E2 = E1 + N_STEM, E3 = E2 + N_BASE, E4 = E3 + N_COL, E5 = E4 + N_DEB, N = E5 + N_WALL;
// the shock front: about the speed of sound at first, slowing as it spreads, out to ~950 m
const SHOCK_MAX = 950, SHOCK_K = 2.7, shockR = t => SHOCK_MAX * (1 - Math.exp(-t / SHOCK_K));
const P_VERT = `attribute vec3 color;attribute float alpha;attribute float size;uniform float uScale;varying vec3 vC;varying float vA;
void main(){vC=color;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uScale/max(1.,-mv.z);gl_Position=projectionMatrix*mv;}`;
const P_FRAG_FIRE = `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float a=pow(1.-d,1.6)*vA;gl_FragColor=vec4(vC*a,1.);}`;
const P_FRAG_SMOKE = `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float a=(1.-smoothstep(.15,1.,d))*vA;gl_FragColor=vec4(vC,a);}`;
// the blast dome: only its rim shows (bright where you look along the surface), like the air itself bending
const DOME_VERT = `varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const DOME_FRAG = `uniform vec3 uCol;uniform float uA;varying vec3 vN;varying vec3 vV;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));f=pow(f,4.)*smoothstep(15.,90.,length(vV));gl_FragColor=vec4(uCol*f*uA,1.);}`;   // it fades where it is close, so its wall never fills the picture as it goes by
const B = { fire: null, smoke: null, pos: null, fc: null, fa: null, sc: null, sa: null, fs: null, ss: null, th: null, ph: null, rr: null, u: null, j: null, light: null, flash: null, shell: null, ring: null, ring2: null, dome: null, ringMat: null, ring2Mat: null, shellMat: null, flashMat: null, domeMat: null };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function buildBlast() {
  B.pos = new Float32Array(N * 3); B.fc = new Float32Array(N * 3); B.fa = new Float32Array(N); B.sc = new Float32Array(N * 3); B.sa = new Float32Array(N);
  B.fs = new Float32Array(N); B.ss = new Float32Array(N); B.th = new Float32Array(N); B.ph = new Float32Array(N); B.rr = new Float32Array(N); B.u = new Float32Array(N); B.j = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { B.th[i] = R(0, TAU); B.ph[i] = R(0, TAU); B.rr[i] = Math.sqrt(R(.05, 1)); B.u[i] = Math.random(); for (let k = 0; k < 3; k++) B.j[i * 3 + k] = R(-1, 1);
    const g = i < E1 ? 0 : i < E2 ? 1 : i < E3 ? 2 : i < E4 ? 3 : i < E5 ? 4 : 5;
    B.fs[i] = [R(30, 54), R(19, 32), R(20, 34), R(10, 18), R(5, 11), 0][g]; B.ss[i] = [R(48, 84), R(26, 44), R(34, 62), R(20, 34), R(6, 12), R(38, 70)][g]; }
  const posAttr = new THREE.BufferAttribute(B.pos, 3); posAttr.setUsage(THREE.DynamicDrawUsage);
  const SH = B.sh = X.FIRE ? X.FIRE.blast() : null;   // billows instead of round dots
  const mk = (col, a, sz, frag, blending) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', posAttr); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('alpha', new THREE.BufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({ uniforms: SH ? SH.uniforms() : { uScale: { value: 500 } }, vertexShader: SH ? SH.vert : P_VERT, fragmentShader: SH ? (frag === P_FRAG_FIRE ? SH.fire : SH.smoke) : frag, transparent: true, depthWrite: false, blending, fog: false });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.visible = false; X.scene.add(pts); return pts;
  };
  B.smoke = mk(B.sc, B.sa, B.ss, P_FRAG_SMOKE, THREE.NormalBlending); B.smoke.renderOrder = 3;
  B.fire = mk(B.fc, B.fa, B.fs, P_FRAG_FIRE, THREE.AdditiveBlending); B.fire.renderOrder = 4; if (SH) Object.assign(B.fire.material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });   // paint over paint, so the ball keeps its colours
  B.light = lamp(0xffc27a, 0, 0, 2); X.scene.add(B.light);
  B.flashMat = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  B.flash = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), B.flashMat); B.flash.visible = false; X.scene.add(B.flash);
  B.shellMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
  B.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20, 0, TAU, 0, Math.PI * .62), B.shellMat); B.shell.visible = false; X.scene.add(B.shell);
  B.domeMat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(1, .86, .66) }, uA: { value: 0 } }, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  B.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 24, 0, TAU, 0, Math.PI / 2), B.domeMat); B.dome.visible = false; B.dome.frustumCulled = false; X.scene.add(B.dome);
  B.ringMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  B.ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 128), B.ringMat); B.ring.rotation.x = -Math.PI / 2; B.ring.visible = false; X.scene.add(B.ring);
  // a second, fiery ring that follows close behind the front, scorching the dust
  B.ring2Mat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  B.ring2 = new THREE.Mesh(new THREE.RingGeometry(.7, 1, 128), B.ring2Mat); B.ring2.rotation.x = -Math.PI / 2; B.ring2.visible = false; X.scene.add(B.ring2);
}
// heat → colour: white, yellow, orange, deep red, black
function heat(T, out, k) { const t = clamp(T, 0, 1);
  const r = t > .15 ? 1 : t / .15, g = t < .25 ? 0 : t < .7 ? (t - .25) / .45 * .75 : .75 + (t - .7) / .3 * .25, b = t < .65 ? 0 : (t - .65) / .35 * .85;
  out[k] = r * r; out[k + 1] = g; out[k + 2] = b; }
function erupt() {
  const p = C.pos, dd = d2(X.focusPos(), p);
  // the boom and the punch come with the shock front (or, past where it fades out, at the speed of sound)
  const delay = dd < SHOCK_MAX * .97 ? -SHOCK_K * Math.log(1 - dd / SHOCK_MAX) : -SHOCK_K * Math.log(.03) + (dd - SHOCK_MAX * .97) / 340;
  C.blast = { t: 0, heard: false, x: p.x, z: p.z, delay, lastR: 0, punch: 0, want: 0 };
  for (const o of [B.fire, B.smoke]) o.visible = true;
  B.flash.visible = B.shell.visible = B.ring.visible = B.ring2.visible = B.dome.visible = true;
  drawBoard(-1); C.shown = -2;
  if (dd < 1200) X.toast(dd < 160 ? 'CRUDE AWAKENING ERUPTS! Hold on, here comes the shockwave!' : 'A blinding flash out on the deep playa: Crude Awakening erupts! Watch for the shockwave!');
  // no photo flash over the whole picture here: the fireball and the grade carry the moment
}
function setGrade(E, t) {
  const g = X.grade && X.grade.uniforms; if (!g || !g.uShock) return;
  g.uPunch.value = E ? E.punch : 0;
  let amt = 0;
  if (E && t < 7) {
    const S = shockR(t), cam = X.camera, cd = Math.hypot(cam.position.x - E.x, cam.position.z - E.z);
    if (S < cd - 4) {   // the camera is still outside the dome: bend the air along its rim
      _v.set(E.x, 0, E.z).project(cam); _w.set(E.x, S, E.z).project(cam);
      if (_v.z < 1 && _w.z < 1) { const a = cam.aspect; g.uAspect.value.set(a, 1);
        g.uShock.value.set(_v.x * .5 + .5, _v.y * .5 + .5, Math.hypot((_w.x - _v.x) * .5 * a, (_w.y - _v.y) * .5));
        amt = (1 - sstep(3.5, 7, t)) * clamp(1.4 - cd / 1400, .35, 1); }
    }
  }
  g.uShockAmt.value = amt;
}
const _fr = new THREE.Frustum(), _m4 = new THREE.Matrix4(), _sph = new THREE.Sphere();
function updateBlast(dt) {
  const E = C.blast; if (!E) { setGrade(null, 0); return; }
  E.t += dt; const t = E.t, px = E.x, pz = E.z, f = X.focusPos(), dist = d2(f, C.pos);
  const S = shockR(t), less = SAFE.reduced, soft = less ? .25 : B.sh ? .7 : 1, rise = less ? 1.3 : B.sh ? .6 : .28;   // Reduce flashing: everything swells once, slowly, and the picture hardly shakes
  // the shock front shoves everything it passes: cars slide and rock, Phoenix is thrown back (game.js decides how)
  if (X.shock && S > E.lastR && S < SHOCK_MAX * .97) X.shock(px, pz, E.lastR, S);
  E.lastR = S;
  if (!E.heard && t >= E.delay) { E.heard = true; const near = clamp(1 - dist / 900, 0, 1); X.sfx.boom(); setTimeout(() => X.sfx.boom(), 140); setTimeout(() => X.sfx.boom(), 420); setTimeout(() => X.sfx.boom(), 900);
    X.W.shake = Math.max(X.W.shake, (.4 + near * 3) * soft); E.want = (.35 + near * .65) * soft;
    if (dist < 400) { const Cr = X.crowd; for (let i = 0; i < Cr.n; i++) if ((Cr.cX[i] - px) ** 2 + (Cr.cZ[i] - pz) ** 2 < 400 * 400 && Math.random() < .75) Cr.cheer(i, R(2, 6)); }
    if (dist < 700 && X.stuntText) X.stuntText('SHOCKWAVE!', dist < 200 ? 'right in the face' : 'felt that from ' + Math.round(dist) + ' m'); }
  if (E.heard && t < E.delay + 7) X.W.shake = Math.max(X.W.shake, clamp(1 - dist / 900, 0, 1) * (1 - (t - E.delay) / 7) * 1.5 * soft);
  E.want *= Math.pow(.02, dt); E.punch += (E.want - E.punch) * (1 - Math.exp(-dt * 9)); setGrade(E, t);   // the punch swells in over a quarter of a second
  // the flash and the light
  const fl = sstep(0, rise, t) * Math.exp(-t * (less ? .5 : 1.4)) * (less ? .16 : 1);   // the light swells, it never snaps on
  B.light.position.set(px, 40 + t * 10, pz); B.light.intensity = 2.2e7 * fl + 7e5 * Math.min(1, t / .3) * soft * Math.max(0, 1 - t / 14);
  B.flash.position.set(px, 22 + t * 10, pz); B.flash.scale.setScalar(10 + 110 * Math.min(1, t / .6)); B.flashMat.opacity = (less ? .14 : B.sh ? .34 : .7) * sstep(0, rise, t) * Math.max(0, 1 - t / 2.2);
  // the condensation shell, the blast dome and the ground rings
  const sr = 16 + 260 * (1 - Math.exp(-t * 1.4)); B.shell.position.set(px, -sr * .25, pz); B.shell.scale.setScalar(sr); B.shellMat.opacity = (less ? .25 : B.sh ? .5 : 1) * (t < .3 ? t / .3 * .36 : Math.max(0, .36 * (1 - (t - .3) / 1.8)));
  B.dome.position.set(px, 0, pz); B.dome.scale.set(S, S * .62, S); B.domeMat.uniforms.uA.value = sstep(0, .35, t) * (less ? .25 : B.sh ? .7 : 1) * (1 - sstep(2.5, 7, t)) * (.55 + .45 * X.night);
  const by = Math.min(1, t / .25) * (less ? .3 : 1) * (.35 + .65 * sstep(10, 90, Math.abs(S - Math.hypot(X.camera.position.x - px, X.camera.position.z - pz))));   // the rings swell in, and dim while they run under the camera
  B.ring.position.set(px, .45, pz); B.ring.scale.setScalar(S); B.ringMat.opacity = by * Math.max(0, 1 - t / 7);
  const S2 = S * .86; B.ring2.position.set(px, .4, pz); B.ring2.scale.setScalar(S2); B.ring2Mat.opacity = by * Math.max(0, .75 * (1 - t / 4.5));
  // the cloud: a fireball that climbs and turns into a rolling torus on a tall stem, with a base surge of dust
  const H = 20 + 400 * (1 - Math.exp(-t / 9)), Rm = 10 + 90 * (1 - Math.exp(-t / 7)), rm = 12 + 40 * (1 - Math.exp(-t / 6.5));
  const morph = sstep(1.2, 6, t), roll = t * .5, grow = sstep(0, 4.5, t);
  const T0 = Math.exp(-t / 5.5), fade = 1 - sstep(LAST - 14, LAST, t), glow = clamp(X.night * 1.3, .35, 1);
  const wallA = sstep(0, .25, t) * (1 - sstep(3.5, 9, t)) * .75;
  // the 5,400 particles are recomputed from t alone, so frames can be skipped: none while the cloud is off camera, fewer when far away
  const cam = X.camera, cd = Math.hypot(cam.position.x - px, cam.position.z - pz);
  _sph.center.set(px, H * .5, pz); _sph.radius = Math.max(S, H) + 90;
  _fr.setFromProjectionMatrix(_m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  E.n = (E.n || 0) + 1; const every = cd > 1200 ? 3 : cd > 600 ? 2 : 1;
  if (t <= LAST && (!_fr.intersectsSphere(_sph) || (E.n % every && E.drawn))) return;
  E.drawn = true;
  const pos = B.pos, fc = B.fc, fa = B.fa, sc = B.sc, sa = B.sa;
  for (let i = 0; i < N; i++) {
    const th = B.th[i] + t * .05, k = i * 3, jx = B.j[k], jy = B.j[k + 1], jz = B.j[k + 2];
    let x, y, z, hot, jit = 2.6;
    if (i < E1) {
      // fireball (sphere) → torus that rolls outward over the top
      const fr = (12 + 52 * Math.min(1, t / 2.5)) * B.rr[i], ph0 = B.ph[i];
      const sx = Math.cos(th) * Math.sin(ph0) * fr, sy = Math.cos(ph0) * fr * .85, sz = Math.sin(th) * Math.sin(ph0) * fr;
      const ph = ph0 + roll, a = rm * (.35 + .65 * B.rr[i]), ring = Rm + a * Math.cos(ph);
      const tx = Math.cos(th) * ring, ty = a * Math.sin(ph) * .72 + (B.u[i] < .25 ? rm * .45 * (1 - B.rr[i]) : 0), tz = Math.sin(th) * ring;
      x = lerp(sx, tx, morph); y = lerp(sy, ty, morph) + H; z = lerp(sz, tz, morph);
      hot = T0 * (1.3 - B.rr[i] * .5) * (1 + .25 * Math.sin(ph));
    } else if (i < E2) {
      const u = B.u[i], top = Math.max(0, H - rm * .55), sw = th + t * .9 * (1 - u);
      const rad = ((6 + 11 * u) * grow + Math.pow(1 - u, 5) * 38 * grow) * (.55 + .45 * B.rr[i]);
      x = Math.cos(sw) * rad; z = Math.sin(sw) * rad; y = u * top * sstep(.6, 4.5, t);
      hot = T0 * .95 * (.6 + .4 * u);
    } else if (i < E3) {
      const R0 = (16 + 380 * (1 - Math.exp(-t / 5.5))) * (.72 + .28 * B.rr[i]);
      x = Math.cos(th) * R0; z = Math.sin(th) * R0; y = (2 + B.u[i] * 13) * (1 + t * .08);
      hot = T0 * .35 * (1 - B.rr[i] * .5);
    } else if (i < E4) {
      // the condensation collar: a thin white skirt ring around the stem
      const cr = (Rm * .95 + 9) * (.8 + .2 * B.rr[i]); x = Math.cos(th) * cr; z = Math.sin(th) * cr; y = H * .52 + B.u[i] * 7;
      hot = 0;
    } else if (i < E5) {
      // burning chunks thrown out in arcs, falling back as glowing embers
      const v0 = 40 + 75 * B.u[i], el = .3 + B.rr[i] * 1.05, tt = (1 - Math.exp(-t * .45)) / .45;
      x = Math.cos(th) * Math.cos(el) * v0 * tt; z = Math.sin(th) * Math.cos(el) * v0 * tt; y = 24 + Math.sin(el) * v0 * tt - 4.2 * t * t;
      hot = y > 1 ? Math.exp(-t / 4) * 1.2 : Math.exp(-t / 4) * .5 * Math.max(0, 1 - (t - 4) / 6); jit = .4;
    } else {
      // the dust wall kicked up along the shock front, racing out over the playa
      const cr = S * (.95 + .05 * B.rr[i]); x = Math.cos(B.th[i]) * cr; z = Math.sin(B.th[i]) * cr; y = B.u[i] * (5 + 16 * B.rr[i]) * (.4 + .6 * sstep(0, 2, t));
      hot = 0; jit = 1.5;
    }
    pos[k] = px + x + jx * jit; pos[k + 1] = Math.max(.5, y + jy * jit); pos[k + 2] = pz + z + jz * jit;
    heat(hot, fc, k); const fA = clamp(hot * 1.6, 0, 1) * fade; fa[i] = i >= E5 ? 0 : fA * (i < E1 ? 1 : .8);
    if (i >= E5) { const d = .62 * (1 - .7 * X.night); sc[k] = d * 1.08; sc[k + 1] = d * .9; sc[k + 2] = d * .7; sa[i] = wallA * (1 - B.u[i] * .5); continue; }
    if (i >= E4) { sc[k] = sc[k + 1] = sc[k + 2] = .1; sa[i] = 0; continue; }
    // smoke: grey-brown, lit orange from inside while it is still hot (more so at night)
    const collar = i >= E3, lit = clamp(hot * 1.4, 0, 1) * glow, base = collar ? .85 : i >= E1 ? .55 : .3;
    const dim = base * (1 - .75 * X.night);   // cooled smoke is unlit (fog:false): dark at night, not a pale cut-out over the stars
    sc[k] = dim * (1 - lit) + lit * 1.0; sc[k + 1] = dim * .92 * (1 - lit) + lit * .45; sc[k + 2] = dim * .85 * (1 - lit) + lit * .12;
    sa[i] = collar ? sstep(6, 10, t) * (1 - sstep(18, 28, t)) * .5 : clamp(sstep(.4, 3, t) * .95 * (1 - hot * .45), 0, .93) * fade * (i >= E1 ? .55 : 1);
  }
  if (B.sh) B.sh.tick();
  for (const o of [B.fire, B.smoke]) { const g = o.geometry; for (const n of ['position', 'color', 'alpha']) g.attributes[n].needsUpdate = true; o.material.uniforms.uScale.value = X.renderer ? X.renderer.domElement.height * .5 / Math.tan(X.camera.fov * Math.PI / 360) : 500; }
  if (t > LAST) { C.blast = null; setGrade(null, 0); B.fire.visible = B.smoke.visible = B.flash.visible = B.shell.visible = B.ring.visible = B.ring2.visible = B.dome.visible = false; B.light.intensity = 0; }
}

// ======================================================================= hooks
export function initCrude(ctx) { X = ctx; buildRig(); }
export function update(dt) {
  if (!X) return;
  C.timer += dt; const left = Math.max(0, Math.ceil(EVERY - C.timer));
  if (C.timer >= EVERY) { C.timer = 0; erupt(); }
  const seen = d2(X.focusPos(), C.pos) < 400;   // the 1024 px board canvas is only redrawn where someone can read it
  if (!C.blast && left !== C.shown && seen) { C.shown = left; drawBoard(left); }
  else if (C.blast && C.blast.t > 8 && C.shown === -2) { C.shown = -1; }
  // the pumpjack nods, the flare stack burns at night
  const t = performance.now() * .001, ph = t * 1.4; C.jack.beam.rotation.x = Math.sin(ph) * .32; C.jack.crank.rotation.x = ph;
  { const n = clamp(X.night * 1.5, .35, 1); if (C.torch) C.torch.size = 4.4 + 2 * n; else C.flames.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 13 + i) * .12, n * (1 + Math.sin(t * 9.7 + i * 2) * .25 + Math.random() * .12), 1 + Math.cos(t * 11 + i) * .12); m.rotation.y = t * (1 + i); }); C.flareLight.intensity = X.night * 5200 * (1 + .08 * Math.sin(t * 5.1) + .05 * Math.sin(t * 8.3 + 1)); }   // it breathes like fire; it never jumps
  C.near = d2(X.focusPos(), C.pos) < 40;
  updateBlast(dt);
}
export function prompt() { if (!X || !C.near) return ''; if (C.blast) return 'Crude Awakening is erupting!'; const s = Math.ceil(EVERY - C.timer); return `Crude Awakening · next eruption in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
export function places() { return [{ id: 'crude', name: 'Crude Awakening', icon: '🛢️', col: '#ff6b35', pos: C.pos, sub: 'oil rig art · erupts every 5 minutes' }]; }
export const _dbg = { C, B, erupt, get left() { return EVERY - C.timer; }, setTimer(s) { C.timer = s; } };
