// Phoenix in the Dusty City — "Crude Awakening", an oil-rig art installation out on the deep playa (10:45, 230 m).
// A 36 m steel oil derrick on a drill pad, a nodding pumpjack, oil barrels, and eight giant rusted-steel figures
// kneeling and reaching up toward the rig. A neon board counts down, and every 5 minutes of play the rig erupts:
// a white flash, a shockwave ring racing over the dust, a condensation shell, and a fireball that climbs into a
// rolling mushroom cloud on a tall stem, glowing orange from inside before it cools to grey smoke (~40 s).
// The sound and the shake reach you late, at the speed of sound. It is art: nobody gets hurt and the rig stays standing.
// Hooks in game.js: initCrude(ctx) at boot, update(dt) each frame, prompt() for the controls bar, places() for the GPS.
// Uses Math.random only, so the seeded world stays identical.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const AT = { h: 10.75, r: 230 }, EVERY = 300, LAST = 46, HTOP = 36;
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
  const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1 ?? r0, r0, len, 10);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
  parts.push(g);
}
function ball(parts, p, r, sy) { const g = new THREE.SphereGeometry(r, 12, 9); if (sy) g.scale(1, sy, 1); g.translate(p.x, p.y, p.z); parts.push(g); }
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
  for (let i = 0; i < 4; i++) { const k = (i + 1) / 5, c = pelvis.clone().lerp(chest, k); const b = new THREE.Mesh(new THREE.TorusGeometry(1.03 + k * .32, .07, 4, 22), dark); b.position.copy(c); b.rotation.x = Math.PI / 2 - lean; g.add(b); }
  return g;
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
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, beam: beamG, crank, rod };
}
function barrel(paint) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 1.25, 14), paint); b.position.y = .63; g.add(b); for (const y of [.25, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.43, .03, 4, 16), X.mat(0x222222)); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); } b.castShadow = true; return g; }
function drawBoard(sec) {
  const x = C.boardCtx, w = 1024, h = 420;
  x.fillStyle = '#0a0705'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ff6b35'; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20);
  x.textAlign = 'center'; x.shadowColor = '#ff6b35'; x.shadowBlur = 24; x.fillStyle = '#ffb35a'; x.font = '800 104px Rubik, system-ui, sans-serif'; x.fillText('CRUDE AWAKENING', w / 2, 130);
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
  const pad = new THREE.Mesh(new THREE.BoxGeometry(14, .6, 14), X.mat(0x6d665e, { roughness: .95 })); pad.position.y = .3; pad.receiveShadow = true; g.add(pad);
  g.add(derrick(steel));
  // eight worshippers in a ring, all reaching for the rig
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + TAU / 16, r = 19 + (i % 2) * 2.5, f = figure(rust, dark, { lean: .22 + (i % 3) * .1, arms: [R(.3, 1), R(.3, 1)] });
    f.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); f.rotation.y = a + Math.PI; f.scale.setScalar(R(1.05, 1.25)); g.add(f);
    const w = new THREE.Vector3(); f.getWorldPosition(w);
  }
  const pj = pumpjack(steel, new THREE.MeshStandardMaterial({ color: 0xd9a21a, metalness: .5, roughness: .45 })); pj.g.position.set(-11, 0, -8); pj.g.rotation.y = .6; g.add(pj.g); C.jack = pj;
  for (let i = 0; i < 9; i++) { const b = barrel(i % 3 ? paint : new THREE.MeshStandardMaterial({ color: 0x9a2a18, metalness: .5, roughness: .5 })); const a = R(0, TAU), r = R(8.5, 13); b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); if (i % 4 === 0) { b.rotation.z = Math.PI / 2; b.position.y = .42; } g.add(b); }
  // a pipe run to the pumpjack and a flare stack that burns at night
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, 12, 10), steel); pipe.rotation.z = Math.PI / 2; pipe.rotation.y = .6; pipe.position.set(-5.5, .45, -4); g.add(pipe);
  // the countdown board on two legs, facing the Man
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 420; C.boardCtx = cv.getContext('2d');
  C.boardTex = new THREE.CanvasTexture(cv); C.boardTex.colorSpace = THREE.SRGBColorSpace;
  C.board = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.7), new THREE.MeshStandardMaterial({ map: C.boardTex, emissive: 0xffffff, emissiveMap: C.boardTex, emissiveIntensity: .9 }));
  C.board.position.set(0, 5.2, 30); g.add(C.board);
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
  [[0xff4a10, 1.4, 5], [0xff9a2a, 1, 4], [0xffe9a0, .5, 2.6]].forEach(([c, r, h]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending })); m.geometry.translate(0, h / 2, 0); fg.add(m); C.flames.push(m); });
  C.flareLight = new THREE.PointLight(0xff8a3a, 0, 0, 2); C.flareLight.position.set(0, 3, 0); fg.add(C.flareLight);
  buildBlast();
}

// ======================================================================= the eruption
const N_CAP = 1500, N_STEM = 620, N_BASE = 460, N_COL = 260, N = N_CAP + N_STEM + N_BASE + N_COL;
const P_VERT = `attribute vec3 color;attribute float alpha;attribute float size;uniform float uScale;varying vec3 vC;varying float vA;
void main(){vC=color;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uScale/max(1.,-mv.z);gl_Position=projectionMatrix*mv;}`;
const P_FRAG_FIRE = `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float a=pow(1.-d,1.6)*vA;gl_FragColor=vec4(vC*a,1.);}`;
const P_FRAG_SMOKE = `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float a=smoothstep(1.,.15,d)*vA;gl_FragColor=vec4(vC,a);}`;
const B = { fire: null, smoke: null, pos: null, fc: null, fa: null, sc: null, sa: null, fs: null, ss: null, th: null, ph: null, rr: null, u: null, j: null, light: null, flash: null, shell: null, ring: null, ringMat: null, shellMat: null, flashMat: null };
function buildBlast() {
  B.pos = new Float32Array(N * 3); B.fc = new Float32Array(N * 3); B.fa = new Float32Array(N); B.sc = new Float32Array(N * 3); B.sa = new Float32Array(N);
  B.fs = new Float32Array(N); B.ss = new Float32Array(N); B.th = new Float32Array(N); B.ph = new Float32Array(N); B.rr = new Float32Array(N); B.u = new Float32Array(N); B.j = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { B.th[i] = R(0, TAU); B.ph[i] = R(0, TAU); B.rr[i] = Math.sqrt(R(.05, 1)); B.u[i] = Math.random(); for (let k = 0; k < 3; k++) B.j[i * 3 + k] = R(-1, 1);
    const cap = i < N_CAP, stem = !cap && i < N_CAP + N_STEM, col = i >= N_CAP + N_STEM + N_BASE; B.fs[i] = cap ? R(20, 36) : stem ? R(13, 22) : col ? R(8, 14) : R(14, 24); B.ss[i] = cap ? R(32, 56) : stem ? R(18, 30) : col ? R(14, 24) : R(24, 44); }
  const posAttr = new THREE.BufferAttribute(B.pos, 3); posAttr.setUsage(THREE.DynamicDrawUsage);
  const mk = (col, a, sz, frag, blending) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', posAttr); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('alpha', new THREE.BufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 500 } }, vertexShader: P_VERT, fragmentShader: frag, transparent: true, depthWrite: false, blending, fog: false });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.visible = false; X.scene.add(pts); return pts;
  };
  B.smoke = mk(B.sc, B.sa, B.ss, P_FRAG_SMOKE, THREE.NormalBlending); B.smoke.renderOrder = 3;
  B.fire = mk(B.fc, B.fa, B.fs, P_FRAG_FIRE, THREE.AdditiveBlending); B.fire.renderOrder = 4;
  B.light = new THREE.PointLight(0xffc27a, 0, 0, 2); X.scene.add(B.light);
  B.flashMat = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  B.flash = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), B.flashMat); B.flash.visible = false; X.scene.add(B.flash);
  B.shellMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
  B.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20, 0, TAU, 0, Math.PI * .62), B.shellMat); B.shell.visible = false; X.scene.add(B.shell);
  B.ringMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  B.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 96), B.ringMat); B.ring.rotation.x = -Math.PI / 2; B.ring.visible = false; X.scene.add(B.ring);
}
// heat → colour: white, yellow, orange, deep red, black
function heat(T, out, k) { const t = clamp(T, 0, 1);
  const r = t > .15 ? 1 : t / .15, g = t < .25 ? 0 : t < .7 ? (t - .25) / .45 * .75 : .75 + (t - .7) / .3 * .25, b = t < .65 ? 0 : (t - .65) / .35 * .85;
  out[k] = r * r; out[k + 1] = g; out[k + 2] = b; }
function erupt() {
  const p = C.pos; C.blast = { t: 0, heard: false, x: p.x, z: p.z, delay: d2(X.focusPos(), p) / 340 };
  for (const o of [B.fire, B.smoke]) o.visible = true;
  B.flash.visible = B.shell.visible = B.ring.visible = true;
  drawBoard(-1); C.shown = -2;
  const dd = d2(X.focusPos(), p);
  if (dd < 900) X.toast(dd < 120 ? 'CRUDE AWAKENING ERUPTS! The rig vanishes in a blinding white flash!' : 'A blinding flash out on the deep playa: Crude Awakening erupts!');
  if (dd < 700 && X.flash) X.flash();
}
function updateBlast(dt) {
  const E = C.blast; if (!E) return;
  E.t += dt; const t = E.t, px = E.x, pz = E.z, f = X.focusPos(), dist = d2(f, C.pos);
  // the boom arrives at the speed of sound
  if (!E.heard && t >= E.delay) { E.heard = true; const near = clamp(1 - dist / 700, 0, 1); X.sfx.boom(); setTimeout(() => X.sfx.boom(), 180); setTimeout(() => X.sfx.boom(), 520); X.W.shake = Math.max(X.W.shake, .3 + near * 2.2);
    if (dist < 260) { const Cr = X.crowd; for (let i = 0; i < Cr.n; i++) if ((Cr.cX[i] - px) ** 2 + (Cr.cZ[i] - pz) ** 2 < 260 * 260 && Math.random() < .7) Cr.cheer(i, R(2, 5)); } }
  if (E.heard && t < E.delay + 6) X.W.shake = Math.max(X.W.shake, clamp(1 - dist / 700, 0, 1) * (1 - (t - E.delay) / 6) * 1.2);
  // the flash and the light
  const fl = Math.exp(-t * 1.6);
  B.light.position.set(px, 30 + t * 8, pz); B.light.intensity = 9e6 * fl + 6e5 * Math.max(0, 1 - t / 14);
  B.flash.position.set(px, 18 + t * 8, pz); B.flash.scale.setScalar(8 + 62 * Math.min(1, t / .6)); B.flashMat.opacity = Math.max(0, 1 - t / 1.9);
  // the condensation shell and the ground shockwave
  const sr = 12 + 150 * (1 - Math.exp(-t * 1.4)); B.shell.position.set(px, -sr * .25, pz); B.shell.scale.setScalar(sr); B.shellMat.opacity = t < .3 ? t / .3 * .32 : Math.max(0, .32 * (1 - (t - .3) / 1.6));
  const rr = 4 + 430 * (1 - Math.exp(-t * .7)); B.ring.position.set(px, .4, pz); B.ring.scale.setScalar(rr); B.ringMat.opacity = Math.max(0, .9 * (1 - t / 5));
  // the cloud: a fireball that climbs and turns into a rolling torus on a stem, with a base surge of dust
  const H = 16 + 244 * (1 - Math.exp(-t / 8)), Rm = 8 + 54 * (1 - Math.exp(-t / 6.5)), rm = 9 + 25 * (1 - Math.exp(-t / 6));
  const morph = sstep(1.2, 5.5, t), roll = t * .55, grow = sstep(0, 4, t);
  const T0 = Math.exp(-t / 5), fade = 1 - sstep(LAST - 12, LAST, t), glow = clamp(X.night * 1.3, .35, 1);
  const pos = B.pos, fc = B.fc, fa = B.fa, sc = B.sc, sa = B.sa;
  for (let i = 0; i < N; i++) {
    const th = B.th[i] + t * .05, k = i * 3, jx = B.j[k], jy = B.j[k + 1], jz = B.j[k + 2];
    let x, y, z, hot;
    if (i < N_CAP) {
      // fireball (sphere) → torus that rolls outward over the top
      const fr = (8 + 32 * Math.min(1, t / 2.5)) * B.rr[i], ph0 = B.ph[i];
      const sx = Math.cos(th) * Math.sin(ph0) * fr, sy = Math.cos(ph0) * fr * .85, sz = Math.sin(th) * Math.sin(ph0) * fr;
      const ph = ph0 + roll, a = rm * (.35 + .65 * B.rr[i]), ring = Rm + a * Math.cos(ph);
      const tx = Math.cos(th) * ring, ty = a * Math.sin(ph) * .72 + (B.u[i] < .25 ? rm * .45 * (1 - B.rr[i]) : 0), tz = Math.sin(th) * ring;
      x = lerp(sx, tx, morph); y = lerp(sy, ty, morph) + H; z = lerp(sz, tz, morph);
      hot = T0 * (1.25 - B.rr[i] * .5) * (1 + .25 * Math.sin(ph));
    } else if (i < N_CAP + N_STEM) {
      const u = B.u[i], top = Math.max(0, H - rm * .55), sw = th + t * .9 * (1 - u);
      const rad = ((4 + 7 * u) * grow + Math.pow(1 - u, 5) * 24 * grow) * (.55 + .45 * B.rr[i]);
      x = Math.cos(sw) * rad; z = Math.sin(sw) * rad; y = u * top * sstep(.6, 4, t);
      hot = T0 * .9 * (.6 + .4 * u);
    } else if (i >= N_CAP + N_STEM + N_BASE) {
      // the condensation collar: a thin white skirt ring around the stem
      const cr = (Rm * .95 + 6) * (.8 + .2 * B.rr[i]); x = Math.cos(th) * cr; z = Math.sin(th) * cr; y = H * .52 + B.u[i] * 5;
      hot = 0;
    } else {
      const R0 = (12 + 230 * (1 - Math.exp(-t / 5))) * (.72 + .28 * B.rr[i]);
      x = Math.cos(th) * R0; z = Math.sin(th) * R0; y = (1.5 + B.u[i] * 9) * (1 + t * .08);
      hot = T0 * .35 * (1 - B.rr[i] * .5);
    }
    pos[k] = px + x + jx * 2.2; pos[k + 1] = Math.max(.5, y + jy * 2.2); pos[k + 2] = pz + z + jz * 2.2;
    heat(hot, fc, k); const fA = clamp(hot * 1.6, 0, 1) * fade; fa[i] = fA * (i < N_CAP ? 1 : .8);
    // smoke: grey-brown, lit orange from inside while it is still hot (more so at night)
    const collar = i >= N_CAP + N_STEM + N_BASE, lit = clamp(hot * 1.4, 0, 1) * glow, base = collar ? .85 : i >= N_CAP + N_STEM ? .55 : .3;
    const dim = base * (1 - .75 * X.night);   // cooled smoke is unlit (fog:false): dark at night, not a pale cut-out over the stars
    sc[k] = dim * (1 - lit) + lit * 1.0; sc[k + 1] = dim * .92 * (1 - lit) + lit * .45; sc[k + 2] = dim * .85 * (1 - lit) + lit * .12;
    sa[i] = collar ? sstep(6, 10, t) * (1 - sstep(16, 24, t)) * .5 : clamp(sstep(.4, 3, t) * .95 * (1 - hot * .45), 0, .93) * fade * (i >= N_CAP + N_STEM ? .55 : 1);
  }
  for (const o of [B.fire, B.smoke]) { const g = o.geometry; for (const n of ['position', 'color', 'alpha']) g.attributes[n].needsUpdate = true; o.material.uniforms.uScale.value = X.renderer ? X.renderer.domElement.height * .5 / Math.tan(X.camera.fov * Math.PI / 360) : 500; }
  if (t > LAST) { C.blast = null; B.fire.visible = B.smoke.visible = B.flash.visible = B.shell.visible = B.ring.visible = false; B.light.intensity = 0; }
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
  { const n = clamp(X.night * 1.5, .35, 1); C.flames.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 13 + i) * .12, n * (1 + Math.sin(t * 9.7 + i * 2) * .25 + Math.random() * .12), 1 + Math.cos(t * 11 + i) * .12); m.rotation.y = t * (1 + i); }); C.flareLight.intensity = X.night * 9000 * (.85 + Math.random() * .3); }
  C.near = d2(X.focusPos(), C.pos) < 40;
  updateBlast(dt);
}
export function prompt() { if (!X || !C.near) return ''; if (C.blast) return 'Crude Awakening is erupting!'; const s = Math.ceil(EVERY - C.timer); return `Crude Awakening · next eruption in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
export function places() { return [{ id: 'crude', name: 'Crude Awakening', icon: '🛢️', col: '#ff6b35', pos: C.pos, sub: 'oil rig art · erupts every 5 minutes' }]; }
export const _dbg = { C, B, erupt, get left() { return EVERY - C.timer; }, setTimer(s) { C.timer = s; } };
