// Phoenix in the Dusty City — "Clear your name": story missions S19–S28 (STORY.md), objectives 24–33 in the game.
// friday.js runs them: it hands over its kit K (grey patches, Greyscales, boss bar, helpers) and adds missions() to its own list,
// so saving, the E key, paint targets and the map all go through the same hooks. Lasting bits in state.fri: friends (the Rangers
// switched sides in S25) and allies (camps that join the raid later).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const IDS = ['jar', 'dustmop', 'dawn', 'proof', 'bet', 'final', 'mesa', 'twins', 'lanterns', 'derby'];
export const DAWN = [5.2, 7.5];
let K = null;
const X = () => K.X, F = () => K.F(), S = () => K.S;
let tipT = -99; const tip = (msg, gap = 2.5) => { const n = performance.now() / 1000; if (n - tipT > gap) { tipT = n; X().floatText(msg); } };
const box = (m, w, h, d, x, y, z) => K.mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const jobs = id => X().state.jobsDone[id] || 0;
const stepBack = (p, r) => { // keep Phoenix (or the car Phoenix drives) out of something solid that moves
  const v = X().P.vehicle, f = v ? v.pos : X().P.pos, rr = r + (v ? v.r * .7 : .5), dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || .01;
  if (d < rr && f.y < 3.4 && !X().P.ride) { f.x = p.x + dx / d * rr; f.z = p.z + dz / d * rr; if (v) v.speed *= .9; }
};

// ================= people =================
// put a hat on a character after its own hat is hidden; make() builds it one head wide
function hat(c, make) {
  const head = c.model.getObjectByName('head'); let hm = null;
  c.model.traverse(o => { if (!o.isMesh) return; if (/Hat|Helmet/.test(o.name)) o.visible = false; else if (/Head/.test(o.name) && !hm) hm = o; });
  if (!head || !hm) return; c.g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(hm), w = b.max.x - b.min.x, g = make();
  g.scale.setScalar(w); g.position.set((b.min.x + b.max.x) / 2, b.max.y - w * .1, (b.min.z + b.max.z) / 2); X().scene.add(g); head.attach(g);
}
const bowler = col => () => { const g = new THREE.Group(), m = K.ownMat(col, { roughness: .9 }), top = K.mesh(new THREE.SphereGeometry(.44, 16, 10, 0, TAU, 0, Math.PI / 2), m, 0, .02, 0); top.scale.y = 1.1; g.add(top, K.mesh(new THREE.CylinderGeometry(.68, .68, .05, 20), m, 0, .03, 0)); return g; };
const rangerHat = () => { const g = new THREE.Group(), m = K.ownMat(0x8a7a4a, { roughness: .9 }); g.add(K.mesh(new THREE.CylinderGeometry(.34, .46, .42, 16), m, 0, .22, 0), K.mesh(new THREE.CylinderGeometry(.82, .82, .05, 22), m, 0, .03, 0), K.mesh(new THREE.CylinderGeometry(.47, .48, .08, 16), K.ownMat(0xffa21a), 0, .09, 0)); return g; };

function buildMesa(pos, face, coat) {
  const c = X().makeCharacter({ mask: false, cull: false, flat: true, kind: 'rogue', body: 0xd9c690, cape: 0xb39a5e, hat: 0x8a7a4a, skin: 0xc98d5f, neon: 0xffa21a }); hat(c, rangerHat);
  if (coat) { const m = K.ownMat(0xffb9dd, { roughness: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; const n = c.dusty; c.g.add(K.mesh(new THREE.SphereGeometry(n ? .075 : .17, 8, 6), m, Math.cos(a) * (n ? .19 : .4), n ? 1.42 : 1.22, Math.sin(a) * (n ? .15 : .34))); } }
  c.g.position.copy(pos); c.g.rotation.y = Math.atan2(face.x - pos.x, face.z - pos.z); K.keep(c.g); return { c, pos: c.g.position };
}
function buildBaron(pos, face) {
  const c = X().makeCharacter({ mask: false, cull: false, flat: true, kind: 'rogue', body: 0xb3a78f, cape: 0xa39880, hat: 0x8d8779, legs: 0x9a8f7a, skin: 0xe6ddd0, neon: 0xd8ccb2 }); c.g.scale.setScalar(1.12); hat(c, bowler(0x8d8779));
  const m = K.ownMat(0x6f6a5e); c.g.add(box(m, .3, .34, .26, .5, .95, .05)); const pipe = K.mesh(new THREE.CylinderGeometry(.07, .11, .9, 10), m, .5, .85, .6); pipe.rotation.x = Math.PI / 2.2; c.g.add(pipe);
  c.g.position.copy(pos); c.g.rotation.y = Math.atan2(face.x - pos.x, face.z - pos.z); K.keep(c.g); return { c, pos: c.g.position };
}

// ================= S19: parts for the Un-Snuffer =================
const PARTS = ['a disco ball', 'a megaphone', 'a brass horn'];
function makePart(i, pos) {
  const g = new THREE.Group(), in1 = new THREE.Group(); g.position.copy(pos); in1.position.y = 1.4; g.add(in1);
  const gold = K.ownMat(0xffc531, { metalness: .6, roughness: .3, emissive: 0xffa21a, emissiveIntensity: .25 }), pink = K.ownMat(0xff4fa8, { emissive: 0xff4fa8, emissiveIntensity: .25 });
  if (i === 0) in1.add(K.mesh(new THREE.IcosahedronGeometry(.6, 2), K.ownMat(0xdfe8ff, { metalness: .9, roughness: .15, flatShading: true, emissive: 0x9fb8ff, emissiveIntensity: .35 })), K.mesh(new THREE.CylinderGeometry(.08, .08, .2, 8), gold, 0, .66, 0));
  else if (i === 1) { const a = K.mesh(new THREE.CylinderGeometry(.16, .55, 1, 18, 1, true), pink); a.material.side = THREE.DoubleSide; a.rotation.z = 1.2; in1.add(a, box(gold, .12, .4, .12, .2, -.3, 0)); }
  else { const a = K.mesh(new THREE.TorusGeometry(.38, .09, 10, 24), gold), b = K.mesh(new THREE.CylinderGeometry(.08, .42, .7, 18, 1, true), gold, .62, .3, 0); b.material.side = THREE.DoubleSide; b.rotation.z = Math.PI - .6; in1.add(a, b); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: X().glowMap, color: 0xfff0c0, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = 1.4; glow.scale.setScalar(3.4); g.add(glow);
  K.keep(g); return { g, in1, pos: g.position, i, gone: false };
}

// ================= S20: BOSS, Dame Dustmop =================
const DM = { r: 247, h0: 6.7, h1: 9.3, round: 30, rounds: 3 };
function buildSweeper() {
  const g = new THREE.Group(), beige = K.ownMat(0xcfc3a8, { roughness: .8, emissive: 0xcfc3a8, emissiveIntensity: .16 }), dk = K.ownMat(0x7d786b), glass = K.ownMat(0x3a3f46, { roughness: .2, metalness: .4 }), tyre = K.ownMat(0x2a2825);
  g.add(box(beige, 3, 1.9, 5.2, 0, 1.75, -.3), box(beige, 2.6, 1.5, 1.9, 0, 3.2, 1.2), box(glass, 2.3, 1, .1, 0, 3.25, 2.18), box(dk, 3.2, .35, 5.6, 0, .75, -.2), box(K.ownMat(0xffd23f, { emissive: 0xffa21a, emissiveIntensity: 1.4 }), .5, .3, .5, 0, 4.1, 1.1));
  for (const s of [-1, 1]) for (const z of [-1.9, 1.5]) { const w = K.mesh(new THREE.CylinderGeometry(.62, .62, .5, 16), tyre, s * 1.6, .62, z); w.rotation.z = Math.PI / 2; g.add(w); }
  const sign = K.board(['DAME DUSTMOP', 'Colour-free streets'], 3.4, 1.1, '#e6dcc6', '#6b665a'); sign.position.set(0, 2.1, -2.98); sign.rotation.y = Math.PI; g.add(sign);
  // one big roller in front and two round brushes: the soft spot
  const brushes = [], bm = []; const bristle = () => { const m = K.ownMat(0x8b8a86, { emissive: 0xff4fa8, emissiveIntensity: 0, roughness: 1, flatShading: true }); bm.push(m); return m; };
  const roll = K.mesh(new THREE.CylinderGeometry(.75, .75, 3.6, 14), bristle(), 0, .8, 3.2); roll.rotation.z = Math.PI / 2; g.add(roll); brushes.push({ o: roll, ax: 'x' });
  for (const s of [-1, 1]) { const b = K.mesh(new THREE.CylinderGeometry(1.05, 1.25, .4, 12), bristle(), s * 2.1, .35, 2.2); g.add(b); brushes.push({ o: b, ax: 'y' }); }
  const foam = new THREE.Group(), fm = K.ownMat(0xf4f1ea, { roughness: 1, emissive: 0xe8ecff, emissiveIntensity: .22, transparent: true, opacity: .96 }); g.add(foam);
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU * 5, k = i / 46, b = K.mesh(new THREE.SphereGeometry(R(.55, 1), 9, 7), fm, Math.cos(a) * R(1.7, 2.3), .5 + k * 3.1, Math.sin(a) * R(2.6, 3.4) + .2); foam.add(b); }
  const dame = X().makeCharacter({ mask: false, cull: false, flat: true, kind: 'mage', body: 0xb9b3a4, cape: 0x8d8779, hat: 0xd8d2c4, skin: 0xe6ddd0, neon: 0xd8ccb2 }); dame.g.position.set(0, 2.75, -1.4); g.add(dame.g);
  K.keep(g);
  const D = { g, pos: g.position, brushes, bm, foam, fm, dame, h: DM.h0 + .6, dir: 1, yaw: 0, on: false, won: false, mode: 'drive', t: 0, shield: 1, left: DM.round * DM.rounds, round: DM.round, burnT: 0, poof: 0, throwT: 3, trail: [], trailT: 0, hitK: 0 };
  D.target = K.target(D.pos, 2.5, 3.6, h => {
    if (!D.on || D.won) return;
    if (D.mode !== 'jam') { tip('The foam washes your paint off! Burn it away with an art car’s flame cannons (F).'); return; }
    const p = Math.min(K.paintOf(h), D.round); D.round -= p; D.left -= p; D.hitK = 1; const k = 1 - D.round / DM.round; for (const m of D.bm) { m.color.setHex(0x8b8a86).lerp(new THREE.Color(0xff4fa8), k); m.emissiveIntensity = k * .5; }
    if (Math.random() < .3) K.splash(D.pos, 1, 3);
    if (D.left <= .01) beatDame(D); else if (D.round <= .01) unjam(D, 'One brush pink! She scrubs up more foam and drives on.');
  }, () => D.on && !D.won);
  poseSweeper(D, 0); return D;
}
function poseSweeper(D) {
  const p = X().clockPos(D.h, DM.r), q = X().clockPos(D.h + D.dir * .01, DM.r); D.pos.set(p.x, 0, p.z); X().collide(D.pos, 2.4, true); D.pos.y = 0;
  const want = Math.atan2(q.x - p.x, q.z - p.z); D.yaw += Math.atan2(Math.sin(want - D.yaw), Math.cos(want - D.yaw)) * .08; D.g.rotation.y = D.yaw;
}
function unjam(D, msg) { D.mode = 'drive'; D.t = 0; D.shield = 1; D.round = DM.round; D.left = Math.ceil((D.left - 1e-6) / DM.round) * DM.round; /* the -1e-6: fractional paint left 60.000000000000014, which plain ceil turned back into 90 (the brush just won was given back); a brush not finished in time still goes back */ D.foam.visible = true; for (const m of D.bm) { m.color.setHex(0x8b8a86); m.emissiveIntensity = 0; } X().toast(msg); }
function greyTrail(D) { // a grey stripe on the street behind her
  let t; if (D.trail.length < 44) { t = K.mesh(new THREE.PlaneGeometry(6.5, 6.5), new THREE.MeshStandardMaterial({ map: K.blotchTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, .05, 0, false); t.rotation.x = -Math.PI / 2; t.renderOrder = 1; K.keep(t); } else t = D.trail.shift();
  t.position.set(D.pos.x - Math.sin(D.yaw) * 3, .05, D.pos.z - Math.cos(D.yaw) * 3); t.rotation.z = R(0, TAU); D.trail.push(t);
}
function updateDame(dt) {
  const D = S().dame; if (!D) return; const P = X().P, f = X().focusPos(), d = d2(D.pos, f); D.t += dt; D.g.visible = d < 420;
  X().animPerson(D.dame, D.won ? 'sit' : 'idle', dt, 0);
  if (D.won) { for (const t of D.trail) t.material.opacity = Math.max(0, t.material.opacity - dt * .5); return; }
  stepBack(D.pos, 2.9);
  if (D.mode === 'drive') {
    // well under an art car's 8 m/s, so 'chase her' really is a chase
    const sp = D.on ? 3 + (DM.rounds - Math.ceil(D.left / DM.round)) * .6 : 3; D.h += D.dir * sp * dt / DM.r * 12 / TAU; if (D.h > DM.h1) D.dir = -1; else if (D.h < DM.h0) D.dir = 1; poseSweeper(D);
    for (const b of D.brushes) { if (b.ax === 'x') b.o.rotation.x += dt * 9; else b.o.rotation.y += dt * 11; }
    if ((D.trailT += dt * sp) > 4.5) { D.trailT = 0; greyTrail(D); if (d < 160) X().emitPuff(D.pos.x, D.pos.z, 2.4, .4); }
  }
  if (!D.on) {
    if (d < 45 && K.canSee() && !X().state.paused) X().modal('BOSS: Dame Dustmop', 'A beige street sweeper rumbles along the Esplanade. Everything behind it is grey. On top, a very tidy lady waves a feather duster.\n\n"Sticky! Glittery! Filthy!" cries Dame Dustmop. "I shall scrub this whole city until it is the colour of oatmeal!"\n\nHer machine is covered in foam, and paint slides right off it. But foam hates fire. Chase her in an art car and use the flame cannons (F). When the foam is gone, hop off and paint her brushes!', 'After her!', () => { D.on = true; D.t = 0; });
    return;
  }
  if (d > 190) { K.showBar(''); return; }
  K.showBar('Dame Dustmop', 1 - D.left / (DM.round * DM.rounds)); K.calm();
  D.burnT -= dt; const v = P.vehicle;
  if (D.mode === 'drive') {
    D.shield = Math.min(1, D.shield + dt * .02); D.foam.scale.setScalar(.55 + D.shield * .45);
    if (v && v.lastPoof && v.lastPoof !== D.poof) { D.poof = v.lastPoof;
      if (d < 24 && D.burnT <= 0) { D.burnT = .5; D.shield -= .25; K.puffs(D.pos, 10, 3, 2.6); X().sfx.whoosh(0); if (D.shield > .01) X().floatText(`Foam ${Math.max(0, Math.round(D.shield * 100))}%`); }
      else if (d >= 24) tip('Too far away. Get the art car closer to her!'); }
    if (D.shield <= .01) { D.mode = 'jam'; D.t = 0; D.foam.visible = false; X().sfx.boom(); K.puffs(D.pos, 14, 3.5, 3); X().toast('The foam is gone and her brushes are stuck! Hop off (E) and paint the sweeper, quick!'); }
    if ((D.throwT -= dt) <= 0 && d < 42 && d > 7) { D.throwT = R(2.4, 3.6); K.throwGlob(D.pos, 4, .5); }
  } else { D.g.position.x += Math.sin(D.t * 40) * .02; if (D.t > 16) unjam(D, 'Her brushes spin again, and the foam is back. Catch up and flame her once more!'); }
}
function beatDame(D) {
  D.won = true; D.on = false; K.showBar(''); D.foam.visible = false; for (const m of D.bm) { m.color.setHex(pick([0xff4fa8, 0x46f1ff, 0xffd23f])); m.emissiveIntensity = .4; }
  K.splash(D.pos, 18, 6); K.puffs(D.pos, 10, 3, 2); X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .8); X().stuntText('Squeaky pink!', 'Dame Dustmop’s brushes now paint the street.');
}

// ================= S22: proof =================
const SPOTS = [[4.15, 232], [8.25, 232], [10.5, 176]];
const _v = new THREE.Vector3();
const blocks = (c, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, k = clamp(((c.x - a.x) * dx + (c.z - a.z) * dz) / l2, 0, 1); return k > .1 && k < .95 && Math.hypot(a.x + dx * k - c.x, a.z + dz * k - c.z) < 3.2; };
function inShot(p, h, max) { // is this spot in the picture, close enough and not behind a tent?
  const cam = X().camera; if (cam.position.distanceTo(p) > max) return false; _v.copy(p); _v.y += h; _v.project(cam);
  return _v.z < 1 && Math.abs(_v.x) < .72 && Math.abs(_v.y) < .8 && X().lineClear(X().P.pos, p) && !X().artCars.some(c => blocks(c.pos, X().P.pos, p));
}
function subject() { // what a photo would show right now
  const s = S(); if (!s.groups) return null;
  for (const g of s.groups) if (!g.done && g.list.some(e => inShot(e.pos, 1.2, 75))) return { g, busy: g.list.some(e => e.st === 'fight') };
  if (s.baron && s.baron.here && inShot(s.baron.pos, 1.2, 70)) return { baron: true };
  return null;
}
function snap() {
  const q = subject(), s = S(); X().flash();
  if (!q) { X().floatText('Nice picture, but there is no proof in it.'); return; }
  if (q.busy) { X().floatText('They saw you and stopped spraying! Back off until they go on.'); return; }
  if (q.baron) { F().got.push(9); X().sfx.chime(); s.baron.leave = 1.5; return; }
  q.g.done = true; F().got.push(q.g.i); const n = F().got.filter(i => i < 9).length; X().sfx.chime(); X().earn(60, `proof photo ${n} of 3`); X().addKarma(3); K.saveSoon();
  for (const e of q.g.list) { e.st = 'run'; e.t = 0; } K.say(q.g.list[0], 'Was that a CAMERA?!');
  if (n === 3) X().toast('Three photos! But a Ranger will ask who is in charge. Someone saw a man in a beige suit at the Stone Stadium.');
  else X().floatText(`Got it! Proof ${n} of 3`);
}

// ================= S24: BOSS, the Stone Cup Final =================
const GX = 26.5, PW = 2.8;                       // the wall: five panels of PW meters in front of the goal at +x
const world = (x, z) => { const w = X().stadWorld(x, z); return V(w.x, 0, w.z); };
function buildFinal() {
  const C = X().STADIUM.S; if (!C) return null; const keeper = C.players.find(p => p.ti === 1 && p.idx === 0);
  const B = { C, keeper, k: 1.9, on: false, goals: 0, giggle: 0, dizzy: 0, rest: 0, panels: [], growT: 0, px: 0, pos: world(30, 0) };
  keeper.g.scale.multiplyScalar(B.k); keeper.scale *= B.k; if (keeper.obs) keeper.obs.r *= B.k;
  const m = K.ownMat(0x8f8c86, { roughness: .95, flatShading: true });
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * PW, g = new THREE.Group(), w = world(GX, z); g.position.copy(w); g.rotation.y = X().STADIUM.rot; K.keep(g); const mm = m.clone();
    for (let j = 0; j < 3; j++) { const b = K.mesh(new THREE.DodecahedronGeometry(.95, 0), mm, R(-.1, .1), .7 + j * 1.05, (j % 2 ? -.35 : .35)); b.scale.set(.8, .75, 1.35); b.rotation.set(R(0, 3), R(-.2, .2), 0); g.add(b); }
    const p = { z, g, m: mm, hp: 0, k: 0, up: false, pos: w }; g.visible = false;
    p.t = K.target(w, 1.25, 3, h => { if (!p.up) return; p.hp -= K.paintOf(h); mm.color.lerp(new THREE.Color(pick([0xff4fa8, 0xffd23f, 0x46f1ff])), .18); if (p.hp <= 0) { p.up = false; K.puffs(w, 7, 1.2, 1.8); X().sfx.thud && X().sfx.thud(); } }, () => p.up);
    B.panels.push(p);
  }
  K.target(B.pos, 1.5, 3.4, h => {
    if (!B.on || B.dizzy > 0) return; if (B.rest > 0) { tip('Big Boulder is still grumpy. Try again in a moment.'); return; }
    B.giggle += K.paintOf(h); if (B.giggle >= 9) { B.giggle = 0; B.dizzy = 6; B.rest = 12; keeper.beaten = 6; keeper.diveZ = (B.C.ball.p.z > 0 ? -1 : 1) * 10; X().stuntText('That tickles!', 'Big Boulder stumbles off his line. Shoot!'); X().sfx.boing(); K.splash(B.pos, 8, 2); }
  }, () => B.on);
  return B;
}
function growWall(B) { for (const p of B.panels) if (!p.up) { p.up = true; p.hp = 7; p.m.color.setHex(0x8f8c86); } B.growT = 16; X().sfx.boom(); X().W.shake = Math.max(X().W.shake, .35); }
function updateFinal(dt) {
  const B = S().cup; if (!B) return; const C = B.C, P = X().P, l = X().stadLocal(P.pos.x, P.pos.z), b = C.ball;
  const w = X().stadWorld(B.keeper.pos.x, B.keeper.pos.z); B.pos.set(w.x, 0, w.z); B.dizzy -= dt; B.rest -= dt;
  for (const p of B.panels) { p.k += ((p.up ? 1 : 0) - p.k) * Math.min(1, dt * 5); p.g.visible = p.k > .03; p.g.scale.set(1, Math.max(.03, p.k), 1); }
  if (!B.on) {
    if (C.inPitch(l.x, l.z, 1) && !P.vehicle && !P.flying && !P.ride && !P.sky && P.pos.y < 2 && !X().state.paused && !B.asked) { B.asked = true;
      X().modal('The Stone Cup Final', 'Pebble rolls onto the pitch with a megaphone. "The FINAL! The Lava Rocks, with Phoenix… against the Granite Giants, with their new keeper: BIG BOULDER!"\n\nThe ground shakes. Big Boulder is twice as big as any stone you have ever seen.\n\nScore 3 goals in the goal he guards, at the blue light. Run into the ball to kick it. He grows a stone wall in front of the goal: paint cracks it. And if you paint HIM, he gets the giggles and leaves his line.', 'Kick off', () => { B.on = true; C.score[0] = C.score[1] = 0; growWall(B); }); }
    if (C.inPitch(l.x, l.z, 1) && P.vehicle && !B.asked) tip('Hop off (E) to play the Final.', 6);
    if (d2(P.pos, X().STADIUM.pos) > 60) B.asked = false; return;
  }
  if (d2(P.pos, X().STADIUM.pos) > 110) { B.on = B.asked = false; K.showBar(''); X().toast('You left the Final. Your goals still count: go back to the pitch when you’re ready.'); return; }
  K.calm(); K.showBar(`Big Boulder · goals ${B.goals} of 3`, B.goals / 3);
  if ((B.growT -= dt) <= 0 && C.phase === 'play' && b.p.x < GX - 5) growWall(B); else if (B.growT <= 0) B.growT = .5;
  // the wall stops whatever rolls toward the goal; clearances from behind it get through
  const at = z => B.panels.find(p => p.up && p.k > .5 && Math.abs(z - p.z) < PW / 2 + .1);
  if (B.px <= GX - .8 && b.p.x > GX - .8 && b.p.y < 3.2 && b.v.x > 0) { const p = at(b.p.z); if (p) { b.p.x = GX - .85; b.v.x *= -.45; p.hp -= 2; if (p.hp <= 0) p.up = false; X().sfx.thud && X().sfx.thud(); if (C.lastTouch === 'phoenix') tip('Off the wall! Paint cracks it.'); } }
  B.px = b.p.x;
  for (const q of C.players) if (q !== B.keeper && Math.abs(q.pos.x - GX) < 1.1 && at(q.pos.z)) q.pos.x = GX + (q.pos.x < GX ? -1.1 : 1.1);
  if (P.pos.y < 2.4 && Math.abs(l.x - GX) < 1 && at(l.z)) { const n = X().stadWorld(GX + (l.x < GX ? -1 : 1), l.z); P.pos.x = n.x; P.pos.z = n.z; }
}
function endFinal() { const B = S().cup; if (!B) return; B.keeper.g.scale.multiplyScalar(1 / B.k); B.keeper.scale /= B.k; if (B.keeper.obs) B.keeper.obs.r /= B.k; B.keeper.beaten = 0; B.on = false; }
export function onGoal(e) {
  const B = S() && S().cup; if (!B || !B.on || !e.byPhoenix) return;
  if (e.team.short !== 'LAVA') { X().toast('Oops, wrong goal! Yours is the one Big Boulder guards, at the blue light.'); return; }
  B.goals++; F().got.push(B.goals); K.saveSoon(); if (B.goals < 3) setTimeout(() => X().toast(B.goals === 1 ? 'Big Boulder rubs his head. "Lucky." Two more!' : 'The stands are shaking. One more goal!'), 1200);
}

// ================= S26: BOSS, the Clipboard Twins =================
const TW = [{ name: 'DENIED!', col: 0xe0483a, css: 'Miss Denied' }, { name: 'APPROVED!', col: 0x3fae5a, css: 'Mr. Approved' }];
function buildTwins() {
  const ice = X().GIVERS.ice.pos, mid = K.free(X().clockPos(5.55, 226), 9), T = { mid, on: false, won: false, list: [], t: 0, open: -1, next: 0, ring: null, froze: 0, at: V(0, 0, 0) };
  // the Ice Depot, frozen solid
  const im = K.ownMat(0xa8dcf5, { transparent: true, opacity: .72, roughness: .1 }); T.ice = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = R(3.2, 5), b = box(im, R(1.2, 2), R(1.2, 2.8), R(1.2, 2), ice.x + Math.cos(a) * r, .9, ice.z + Math.sin(a) * r); b.rotation.y = R(0, 3); K.keep(b); T.ice.push(b); }
  TW.forEach((w, i) => {
    const c = K.greyLook({ hat: 0x6f6a5e }); hat(c, bowler(w.col)); c.g.scale.setScalar(1.28); const s = i ? 1 : -1, cb = box(K.ownMat(0xc9b48c), .42, .56, .05, .44, 1.05, .3); cb.rotation.x = -.5; c.g.add(cb, box(K.ownMat(w.col), .2, .26, .2, -.46, 1, .28));
    c.g.position.set(mid.x + s * 6, 0, mid.z); K.keep(c.g); const sm = new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: .3, roughness: .1, depthWrite: false }), sh = K.mesh(new THREE.SphereGeometry(1.35, 18, 12), sm, 0, 1, 0, false); K.keep(sh);
    const e = { c, pos: c.g.position, hp: 45, max: 45, i, sh, sm, a: i * Math.PI, spd: 0, sayT: 0, throwT: 2, down: false };
    e.target = K.target(e.pos, .9, 2.6, h => {
      if (!T.on || e.down) return; if (T.open !== i) { tip(`Blocked by the ice shield! Paint the one who just stamped.`); sm.opacity = .7; return; }
      e.hp -= K.paintOf(h); if (Math.random() < .25) K.splash(e.pos, 1, 1.2); if (e.hp <= 0) downTwin(T, e);
    }, () => T.on && !e.down); T.list.push(e);
  });
  const rg = K.mesh(new THREE.RingGeometry(3.5, 4, 40), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }), 0, .1, 0, false); rg.rotation.x = -Math.PI / 2; rg.visible = false; K.keep(rg); T.rg = rg;
  T.cube = K.mesh(new THREE.BoxGeometry(1.5, 2.3, 1.5), K.ownMat(0xa8dcf5, { transparent: true, opacity: .45, roughness: .1 }), 0, 0, 0, false); T.cube.visible = false; K.keep(T.cube);
  return T;
}
function downTwin(T, e) {
  e.down = true; e.sh.visible = false; K.splash(e.pos, 14, 3.5); X().sfx.boom(); const scale = e.c.g.scale.x; K.recolour(e, { kind: 'rogue' }); e.c.g.scale.setScalar(scale); hat(e.c, bowler(0xffd23f)); T.open = -1; T.t = 0; K.say(e, e.i ? 'I approve of this!' : 'Denied… denied? No: YES!');
  if (T.list.every(q => q.down)) { T.won = true; T.on = false; T.rg.visible = T.cube.visible = false; K.showBar(''); X().W.shake = Math.max(X().W.shake, .8); X().stuntText('APPROVED!', 'The Clipboard Twins sit down and giggle.'); for (const b of T.ice) K.puffs(b.position, 2, 1, 1.4); }
  else X().toast(`${TW[e.i].css} is full of colour! One twin to go.`);
}
function updateTwins(dt) {
  const T = S().twins; if (!T) return; const P = X().P, f = P.pos, d = d2(T.mid, f); T.t += dt;
  for (const b of T.ice) if (T.won) { b.scale.multiplyScalar(Math.max(.01, 1 - dt * 1.5)); if (b.scale.x < .03) b.visible = false; }
  for (const e of T.list) { if (e.bubble && (e.sayT -= dt) <= 0) K.hush(e); e.c.g.visible = d < 240; e.spd = 0; if (e.down) X().animPerson(e.c, 'sit', dt, 0); }
  if (T.won) return;
  if (!T.on) {
    for (const e of T.list) { K.face(e, f, dt, 3); X().animPerson(e.c, 'idle', dt, 0); e.sh.visible = false; }
    if (d > 34) T.asked = false; else if (d < 24 && P.vehicle) tip('Hop off (E) to face the Clipboard Twins.', 6);
    if (d < 24 && !P.vehicle && K.canSee() && !X().state.paused && !T.asked) { T.asked = true;
      X().modal('BOSS: The Clipboard Twins', 'The Ice Depot is one solid block of ice, with a red stamp on it: DENIED.\n\n"No cold drinks without Form 12-B," says one twin.\n"And Form 12-B is out of stock," says the other.\n\nOne twin stamps DENIED and freezes the ground: when you see a blue ring, get out of it! The other stamps APPROVED and throws beige.\n\nThey take turns, and an ice shield protects them. The one who just stamped has no shield. Paint that one!', 'Stamp this!', () => { T.on = true; T.t = 0; T.open = -1; for (const e of T.list) if (!e.down) e.hp = e.max; }); }
    return;
  }
  if (d > 75) { T.on = T.asked = false; T.rg.visible = T.cube.visible = false; T.ring = null; T.froze = 0; for (const e of T.list) e.sh.visible = false; K.showBar(''); X().toast('"No appeal possible," say the twins. Go back when you’re ready.'); return; }
  K.calm(); K.showBar('The Clipboard Twins', 1 - T.list.reduce((s, e) => s + Math.max(0, e.hp), 0) / 90);
  const up = T.list.filter(e => !e.down), openT = up.length > 1 ? 4 : 3.2;
  if (T.open < 0 && T.t > 1.3) { // somebody stamps
    let e = T.list[T.next % 2]; T.next++; if (e.down) e = up[0]; T.open = e.i; T.t = 0; K.say(e, TW[e.i].name); X().oneShot(e.c, 'Interact', .9); X().sfx.thud && X().sfx.thud();
    if (e.i === 0 || up.length === 1) { T.ring = { t: 0, x: f.x, z: f.z }; T.rg.position.set(f.x, .1, f.z); T.rg.visible = true; }
    if (e.i === 1) for (let k = 0; k < 3; k++) setTimeout(() => { if (T.on) K.throwGlob(e.pos, 2, k * .35); }, 500 + k * 350);
  } else if (T.open >= 0 && T.t > openT) { T.open = -1; T.t = 0; }
  if (T.ring) { T.ring.t += dt; T.rg.scale.setScalar(1 + Math.sin(T.ring.t * 14) * .04); T.rg.material.opacity = .5 + T.ring.t * .4;
    if (T.ring.t > 1.25) { if (Math.hypot(f.x - T.ring.x, f.z - T.ring.z) < 4 && f.y < 1.2 && !P.roll) { T.froze = 1.5; T.at.copy(f); X().floatText('DENIED! Frozen solid.'); X().sfx.tone(1600, .3, 'triangle', .12); } K.puffs(V(T.ring.x, 0, T.ring.z), 8, 3, 1.4); T.ring = null; T.rg.visible = false; } }
  T.cube.visible = T.froze > 0; if (T.froze > 0) { T.froze -= dt; P.vel.set(0, 0, 0); P.pos.x = T.at.x; P.pos.z = T.at.z; T.cube.position.set(f.x, f.y + 1.1, f.z); }
  for (const e of up) {
    const open = T.open === e.i; e.sh.visible = !open && e.c.g.visible; e.sh.position.set(e.pos.x, 1.2, e.pos.z); e.sm.opacity += (.3 - e.sm.opacity) * Math.min(1, dt * 5);
    if (open) { K.face(e, f, dt); X().animPerson(e.c, 'idle', dt, 0); continue; }
    e.a += dt * .5; K.walk(e, T.mid.x + Math.sin(e.a) * 8, T.mid.z + Math.cos(e.a) * 8, 4, dt); K.face(e, f, dt); X().animPerson(e.c, 'walk', dt, e.spd);
  }
}

// ================= S27: the lanterns =================
const lit = () => X().lamps.filter(l => l.lit).length;
export const lampsOut = () => !!K && K.S.id === 'lanterns' && F().st >= 1 && K.dark();   // game.js: the lanterns don't switch on by themselves now
function nextLamp(e) { const on = X().lamps.filter(l => l.lit && !S().snuff.some(q => q !== e && q.lamp === l)); e.lamp = on.length ? on.reduce((a, b) => d2(a.pos, e.pos) < d2(b.pos, e.pos) ? a : b) : pick(X().lamps); const a = R(0, TAU); e.home.set(e.lamp.pos.x + Math.sin(a) * 1.2, 0, e.lamp.pos.z + Math.cos(a) * 1.2); e.face = e.lamp.pos; e.blow = 0; }
function setupLanterns() {
  const s = S(); s.snuff = []; for (const l of X().lamps) l.lit = false; const L = X().lamps;
  for (let i = 0; i < 3; i++) { const l = L[Math.floor((i + .5) / 3 * L.length)], e = K.makeGrey(V(l.pos.x + 3, 0, l.pos.z + 2)); e.lamp = null; s.snuff.push(e); }
  for (const e of s.snuff) nextLamp(e);
}

// ================= missions =================
export function missions(kit) {
  K = kit; const near = (p, r) => K.near(p, r), tinker = () => X().castPos('tinker'), far = (p, r) => K.far(p, r), hint = () => X().skipHint();
  const n3 = () => F().got.filter(i => i < 9).length, isDawn = () => { const h = K.hour(); return h >= DAWN[0] && h < DAWN[1]; };
  const bus = () => X().soundCamps.find(c => c.bus), cup = () => X().GIVERS.cup && X().GIVERS.cup.pos;
  const flamer = () => K.nearestOf(X().artCars, c => c.poofers && c.poofers.length);
  return {
    jar: {
      day: 'Friday', title: 'Tell Tinker', setup() { S().parts = []; if (F().st >= 1) M.jar.lay(); },
      lay() { const at = [X().clockPos(8.9, 236), X().clockPos(2.4, 170), X().clockPos(5.2, 228)]; at.forEach((p, i) => { if (!F().got.includes(i)) S().parts.push(makePart(i, K.free(p, 2))); }); },
      tick(dt) { S().t = (S().t || 0) + dt; for (const q of S().parts) { if (q.gone) continue; q.in1.rotation.y += dt * 1.3; q.in1.position.y = 1.4 + Math.sin(S().t * 2 + q.i) * .15; if (d2(q.pos, X().focusPos()) < 2.6 && X().P.pos.y < 6) { q.gone = true; q.g.visible = false; F().got.push(q.i); X().sfx.pick(); X().floatText(`Got ${PARTS[q.i]}! ${F().got.length} of 3`); K.saveSoon(); } } },
      text: () => F().st === 0 ? 'You saw Tinker’s mark on the Baron’s machine. Go to camp and ask Tinker about it (press E).' : F().got.length < 3 ? `Tinker needs three loud things to build the Un-Snuffer. Walk into them to pick them up. Found: ${F().got.length} of 3.` : 'You have all three! Bring them to Tinker and press E.',
      target: () => F().st === 0 || F().got.length >= 3 ? tinker() : (K.nearestOf(S().parts || [], q => !q.gone) || {}).pos, done: () => F().st === 2,
      prompt: () => (F().st === 0 || F().st === 1 && F().got.length >= 3) && near(tinker(), 3.6) ? (F().st ? 'Give Tinker the parts' : 'Ask Tinker about the machine') : null,
      act() {
        if (F().st === 0) X().modal('A very quiet jar', 'Tinker stops hammering. "My mark? On a… oh. Oh no."\n\n"A month ago a man came by. Grey suit, very polite. He said he couldn’t sleep, and could I build him a very quiet jar? So I did. It was my best work. I even put a smile on the gear."\n\nTinker sits down on a crate. "Phoenix, I built the Snuffer."\n\nThen Tinker stands up again. "So I can UN-build it. An Un-Snuffer! I need the three loudest things in the city."', 'I’ll find them', () => { F().st = 1; M.jar.lay(); K.saveSoon(); });
        else X().modal('The Un-Snuffer', 'Tinker bolts the horn to the megaphone and hangs the disco ball in the middle. It looks terrible. It hums.\n\n"It needs a day to warm up," says Tinker. "When it’s ready, it will open any quiet jar in the world."\n\nOutside, something rumbles. Juniper runs in. "There’s a street sweeper on the Esplanade! Everything behind it is turning grey!"', 'On my way', () => { F().st = 2; });
      },
      reward() { X().addKarma(20, 'a friend forgiven'); X().earn(100, 'parts for the Un-Snuffer'); },
    },
    dustmop: {
      day: 'Friday', title: 'BOSS: Dame Dustmop', setup() { S().dame = buildSweeper(); }, tick(dt) { updateDame(dt); }, end() { K.showBar(''); },
      text: () => { const D = S().dame, v = X().P.vehicle, art = v && v.kind === 'art'; return !D || !D.on ? (art ? 'A street sweeper is scrubbing the Esplanade grey. Drive to the blue light.' : 'A street sweeper is scrubbing the Esplanade grey! Get in an art car (press E): you’ll need its flame cannons.') : D.mode === 'jam' ? 'Her brushes are stuck! Hop off (E) and shoot the sweeper with paint before she gets going again.' : art ? 'Drive close to the sweeper and press F for the flame cannons, until all her foam is gone.' : 'Paint slides off the foam. Get in an art car (press E) and burn the foam away.'; },
      target: () => { const D = S().dame, v = X().P.vehicle; if (!D || D.won) return null; if (D.on && D.mode === 'jam' || v && v.kind === 'art') return far(D.pos, 26); const c = flamer(); return c ? far(c.pos, 8) : D.pos; },
      done: () => !!S().dame && S().dame.won,
      reward() { X().addKarma(40, 'the Esplanade is colourful again'); X().earn(350, 'beat Dame Dustmop'); K.winGun('foam'); setTimeout(() => X().modal('Dame Dustmop', 'Pink water runs down the street. Dame Dustmop watches it, then drags a finger through it and draws a tiny flower.\n\n"Forty years I have been tidying," she says. "Nobody ever said I could make a mess."\n\nShe gives you a wink. "The Rangers still think YOU took the Ember, dear. If you want them to listen, try their captain. She never misses a sunrise at the Sunrise Bus."', 'A sunrise, then', null), 3000); },
    },
    dawn: {
      day: 'Saturday', title: 'Sunrise with Captain Mesa', setup() { const b = bus(); if (!b) return; const a = Math.atan2(-b.pos.x, -b.pos.z), p = K.free(V(b.pos.x + Math.sin(a) * 19, 0, b.pos.z + Math.cos(a) * 19), 1.4); S().mesa = buildMesa(p, b.pos, true); },
      tick(dt) { const m = S().mesa; if (!m) return; const on = isDawn(); if (m.c.g.visible !== on) m.c.g.visible = on; if (on && d2(m.pos, X().P.pos) < 90) X().animPerson(m.c, 'idle', dt, 0); },
      text: () => isDawn() ? 'The sun is coming up. Find Captain Mesa at the Sunrise Bus and press E to talk. She’s in a fluffy pink coat.' : 'Captain Mesa never misses a sunrise. Be at the Sunrise Bus at about 5:30 in the morning. ' + hint(),
      target: () => S().mesa ? S().mesa.pos : bus() && bus().pos, done: () => F().st === 1 || !bus(),
      prompt: () => S().mesa && isDawn() && near(S().mesa.pos, 3.8) ? 'Talk to Captain Mesa' : null,
      act() { X().state.wanted = 0; X().modal('Captain Mesa', 'The head of the Rangers is wearing a fluffy pink coat and holding a cup of tea. She sees you and doesn’t move.\n\n"I’m off duty," says Captain Mesa. "Sunrise is sacred. Sit."\n\nYou tell her everything: the grey dust, the trucks, the Dome, the jar. She watches the sun come up.\n\n"That’s a good story," she says at last. "But I can’t arrest people with a story. You’ve got until sunset to show me something real. Pictures."', 'You’ll get pictures', () => { F().st = 1; }); },
      reward() { X().addKarma(20, 'sunrise with the captain'); },
    },
    proof: {
      day: 'Saturday', title: 'Take photos as proof', setup() {
        S().groups = SPOTS.map(([h, r], i) => { const g = { i, done: F().got.includes(i), list: [], pos: null }; if (g.done) return g; g.pos = K.free(X().clockPos(h, r), 6); K.makePatch(g.pos, 12); for (let k = 0; k < 2; k++) { const a = k * Math.PI + .6, e = K.makeGrey(V(g.pos.x + Math.sin(a) * 4, 0, g.pos.z + Math.cos(a) * 4), { hit: () => tip('Not yet! Take their picture first.') }); e.face = g.pos; g.list.push(e); } return g; });
      },
      tick(dt) {
        const s = S(), f = X().P.pos; if (n3() < 3) return; const p0 = cup(); if (!p0) return;
        if (!s.baron) { const out = V(p0.x - X().STADIUM.pos.x, 0, p0.z - X().STADIUM.pos.z).normalize(); const b = buildBaron(V(p0.x + out.x * 2 + out.z * .4, 0, p0.z + out.z * 2 - out.x * .4), p0); s.baron = Object.assign(b, { here: true, leave: 0 }); }
        const b = s.baron, d = d2(b.pos, f); X().animPerson(b.c, 'idle', dt, 0);
        if (b.leave > 0) { b.leave -= dt; if (b.leave <= 0) { b.here = false; b.c.g.visible = false; K.puffs(b.pos, 12, 1.5, 2.4); X().sfx.whoosh(0); F().st = 1; } return; }
        if (b.here && d < 12 && K.canSee()) { b.here = false; b.c.g.visible = false; K.puffs(b.pos, 12, 1.5, 2.4); X().sfx.whoosh(0); X().toast('The Baron saw you! He blew up a cloud of dust with his leaf blower and slipped away. Step back and wait for him to return.'); }
        else if (!b.here && d > 28) { b.here = true; b.c.g.visible = true; }
      },
      text: () => n3() < 3 ? `Photograph the grey people while they spray. Stay about 30 m away so they don’t see you, look at them and press E (or K). Photos: ${n3()} of 3.` : 'Now get a photo of their boss. A man in a beige suit is at the Stone Stadium. Don’t go too close. Look at him and press E (or K).',
      target: () => { const s = S(); if (!s.groups) return null; if (n3() < 3) { const g = K.nearestOf(s.groups, q => !q.done); return g && far(g.pos, 55); } return s.baron ? far(s.baron.pos, 40) : cup(); },
      done: () => F().st === 1 || !cup() && n3() >= 3,
      prompt: () => { const P = X().P; if (P.vehicle || P.flying || P.ride || P.sky || P.hidden || S().baron && S().baron.leave > 0) return null; const q = subject(); return q ? (q.busy ? null : q.baron ? 'Take the Baron’s photo' : 'Take the photo') : null; },
      act() { snap(); }, photo() { snap(); },
      reward() { X().addKarma(20, 'proof'); X().earn(150, 'front-page photos'); X().modal('Look closer', 'Four perfect photos. You zoom in on the last one.\n\nThe Beige Baron is giving somebody a betting slip. Somebody round. Somebody made of stone.\n\nIt’s Pebble.\n\nThe slip says: “ALL MY MONEY. The Ember never comes back, and the Man never gets a real burn again.”', 'Pebble?!', null); },
    },
    bet: {
      day: 'Saturday', title: 'Talk to Pebble', setup() {}, text: () => 'Pebble made a bet with the Baron! Go to Pebble outside the Stone Stadium and press E.', target: cup, done: () => F().st === 1 || !cup(),
      prompt: () => near(cup(), 4) ? 'Show Pebble the photo' : null,
      act() { X().modal('Pebble’s bet', 'Pebble looks at the photo for a long time. Stones are good at that.\n\n"…Fine. Yes. He gave me a thousand to one. Everybody says the Ember is gone for good. I’m a bookie, birdie. I bet on what’s likely."\n\nPebble shuffles. "I don’t LIKE that it’s likely."\n\n"Tell you what. Final of the Stone Cup. Today. The Giants have a new keeper, and nobody has ever scored on him. Put three past Big Boulder, and I’ll tell you everything I know about that Dome."', 'You’re on', () => { F().st = 1; }); },
      reward() { X().addKarma(10); },
    },
    final: {
      day: 'Saturday', title: 'BOSS: The Stone Cup Final', setup() { const B = S().cup = buildFinal(); if (B) B.goals = Math.min(2, F().got.length); }, tick(dt) { updateFinal(dt); }, end() { endFinal(); K.showBar(''); },
      text: () => { const B = S().cup; return !B || !B.on ? 'Walk onto the grass of the Stone Stadium to start the Final.' : `Score in the goal at the blue light. Shoot the stone wall to break it. Paint Big Boulder and he leaves his goal. Goals: ${B.goals} of 3.`; },
      target: () => { const B = S().cup; return B && B.on ? world(34.4, 0) : X().STADIUM.pos; }, way: () => !(S().cup && S().cup.on), done: () => !S().cup || S().cup.goals >= 3 && !X().state.paused,
      reward() { X().addKarma(40, 'Stone Cup champion'); X().earn(400, 'the Stone Cup'); K.winGun('pow'); if (!F().allies.includes('stones')) F().allies.push('stones'); setTimeout(() => X().modal('Champions!', 'The whole stadium rumbles. Big Boulder picks you up, very gently, and puts you on his head.\n\n"Best bet I ever lost," says Pebble, and gives you a piece of paper. "The Baron pays me in secrets. That’s the code for the Dome’s back door. 1-1-1-1. He likes it simple."\n\nThe Lava Rocks and the Granite Giants line up together. "When you go in there," says Big Boulder, "we go too."\n\nNow you have something real. Time to walk into the Ranger outpost.', 'To the Rangers', null), 3000); },
    },
    mesa: {
      day: 'Saturday', title: 'Show Captain Mesa', setup() {
        const at = X().RG.outpostSpot || X().CAMP, p = K.free(V(at.x, 0, at.z), 1); S().mesa = buildMesa(p, V(0, 0, 0), false); S().greys = []; if (F().st >= 1) M.mesa.raid(false);
      },
      raid(pull = true) { const c = S().mesa.pos; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5, e = K.makeGrey(K.free(V(c.x + Math.sin(a) * 19, 0, c.z + Math.cos(a) * 19), 1)); e.face = c; e.st = 'fight'; S().greys.push(e); } if (pull) X().RG.list.filter(r => !r.rope && r.st !== 'chase').slice(0, 3).forEach((r, i) => { r.pos.set(c.x + (i - 1) * 3, 0, c.z + 3); X().collide(r.pos, .5, true); }); },
      tick(dt) { const m = S().mesa; if (m && d2(m.pos, X().P.pos) < 90) { K.face(m, X().P.pos, dt, 3); X().animPerson(m.c, 'idle', dt, 0); } },
      text: () => F().st === 0 ? 'Bring your photos to Captain Mesa at the Ranger outpost and press E. Yes, the place you have avoided all week.' : `The Greyscales want your photos back! The Rangers are on your side now. Splash them all: ${S().greys ? S().greys.filter(e => !K.standing(e)).length : 0} of 4.`,
      target: () => { if (!S().mesa) return null; if (F().st === 0) return S().mesa.pos; const e = K.nearestOf(S().greys, K.standing); return e && d2(e.pos, X().focusPos()) > 16 ? e.pos : null; }, done: () => F().st >= 1 && !!S().greys && S().greys.length > 0 && S().greys.every(e => !K.standing(e)),
      prompt: () => F().st === 0 && S().mesa && near(S().mesa.pos, 4) ? 'Show Captain Mesa the photos' : null,
      act() { X().modal('Something real', 'Every Ranger in the outpost stops talking. Captain Mesa puts down her tea.\n\nShe looks at the photos one by one. The spray cans. The Baron. The slip.\n\n"All week," she says, "I had my best people chasing the wrong bird." She takes off her hat. "Phoenix, I’m sorry."\n\nThen she picks up her radio. "All Rangers. New orders. Leave the Phoenix alone. We’re looking for people in GREY."\n\nSomebody shouts outside. The Greyscales are here, and they want those photos back!', 'Let’s go!', () => { X().state.wanted = 0; F().friends = true; F().st = 1; M.mesa.raid(); K.saveSoon(); X().stuntText('Your name is clear!', 'The Rangers are your friends now.'); }); },
      reward() { X().addKarma(40, 'your name is clear'); X().earn(200, 'a Ranger apology'); K.winGun('hammock'); setTimeout(() => X().toast('From now on the Rangers help you splash Greyscales. You only get stars if you blast a Ranger. But trouble never waits: the Ice Depot has frozen solid!'), 3000); },
    },
    twins: {
      day: 'Saturday', title: 'BOSS: The Clipboard Twins', setup() { S().twins = buildTwins(); }, tick(dt) { updateTwins(dt); }, end() { K.showBar(''); },
      text: () => { const T = S().twins; return T && T.on ? (T.open >= 0 ? `${TW[T.open].css} just stamped and has no shield. Paint that one! Stay out of the blue ring.` : 'Wait for a stamp. The twin who stamps loses their ice shield.') : 'Two people with clipboards froze the Ice Depot. Go there and stop them.'; },
      target: () => S().twins && !S().twins.on ? S().twins.mid : null, done: () => !!S().twins && S().twins.won,
      reward() { X().addKarma(40, 'the ice is free'); X().earn(350, 'beat the Clipboard Twins'); K.winGun('glitter'); setTimeout(() => X().modal('Form 12-B', 'The ice melts and the whole Esplanade cheers. The twins look at their rainbow suits, then at each other.\n\n"We have never been approved of before," says one.\n\nThey sign a form and hand it to you. It says: “Permission to have fun. Valid forever.”\n\nCaptain Mesa calls on the radio. "Good work. But that Dome is full of Greyscales. You’ll need more friends. Start with the Lamplighters: something is wrong with their lanterns."', 'To the Lamplighters', null), 3000); },
    },
    lanterns: {
      day: 'Saturday', title: 'Help the Lamplighters', setup() { if (F().st >= 1) setupLanterns(); },
      tick(dt) { const s = S(); if (!s.snuff || !K.dark()) return; for (const e of s.snuff) { if (e.st !== 'work') continue; if (d2(e.pos, e.lamp.pos) < 2.2) { e.blow += dt; if (e.blow > 2.6) { if (e.lamp.lit) { e.lamp.lit = false; K.puffs(e.lamp.pos, 3, .5, 1); if (d2(e.pos, X().P.pos) < 70) tip('A Greyscale blew out a lantern!'); } nextLamp(e); } } else if ((e.slow = (e.slow || 0) + dt) > 14) { e.slow = 0; nextLamp(e); } } },
      text: () => F().st === 0 ? 'The Lamplighters need help. Go to them on the 6:00 promenade and press E.' : !K.dark() ? 'The lanterns are lit after dark. Come back after 8 PM. ' + hint() : `Light every lantern on the promenade: walk up to one and press E. The Greyscales blow them out again, so splash them. Lit: ${lit()} of ${X().lamps.length}.`,
      target: () => { if (F().st === 0) return X().GIVERS.lamp.pos; if (!K.dark()) return null; const l = K.nearestOf(X().lamps, q => !q.lit); return l && far(l.pos, 5); }, done: () => F().st >= 1 && K.dark() && X().lamps.length > 0 && lit() === X().lamps.length,
      prompt: () => F().st === 0 ? (near(X().GIVERS.lamp.pos, 4) ? 'Talk to the Lamplighters' : null) : K.dark() && !(X().state.job && X().state.job.id === 'lamp') && X().lamps.some(l => !l.lit && near(l.pos, 3.2)) ? 'Light the lantern' : !X().state.job && near(X().GIVERS.lamp.pos, 3.6) ? 'Talk to the Lamplighters' : null,   // during the mission the Lamplighters don't hand out their side job
      act() {
        if (F().st === 0) { X().modal('The Lamplighters', '"Every night we light the promenade," says the Lamplighter, "and every night the grey people blow it out again. Now we’re all out of matches."\n\nThey look at your feathers. They glow a little.\n\n"You, though. You ARE a match."', 'Let there be light', () => { F().st = 1; setupLanterns(); K.saveSoon(); }); return; }
        const l = X().lamps.filter(q => !q.lit && near(q.pos, 3.2)).sort((a, b) => d2(a.pos, X().P.pos) - d2(b.pos, X().P.pos))[0];
        if (!l) { if (near(X().GIVERS.lamp.pos, 3.6)) X().toast(K.dark() ? 'The Lamplighters: "Go, go! Every lantern on the promenade. You are the match!"' : 'The Lamplighters: "Tonight the lanterns are all yours. Come back after 8 PM!"'); return; } l.lit = true; X().oneShot(X().player, 'Interact', .5); X().sfx.chime(); X().floatText(`Lantern ${lit()} of ${X().lamps.length}`);
      },
      reward() { X().addKarma(30, 'the Lamplighters join you'); X().earn(200, 'a bright promenade'); K.winGun('lantern'); if (!F().allies.includes('lamp')) F().allies.push('lamp'); setTimeout(() => X().toast('The Lamplighters will light up the Dome for you. Next: the Gravity Optional crew, at the bike park. They only follow winners.'), 2600); },
    },
    derby: {
      day: 'Saturday', title: 'Win the Dust Derby', setup() {
        if (F().jobs0 < 0) F().jobs0 = jobs('race'); const at = X().GIVERS.race.pos, bikes = X().vehicles.filter(v => v.kind === 'bike' && !v.driven && !v.lost && !v.cyc);
        if (bikes.length && !bikes.some(v => d2(v.pos, at) < 20)) { const v = bikes.reduce((b, q) => d2(q.pos, at) < d2(b.pos, at) ? q : b), p = K.free(V(at.x + 4, 0, at.z + 3), 1); v.pos.set(p.x, 0, p.z); }
      },
      text: () => { const J = X().state.job; return J && J.id === 'race' ? 'Get on a bike and ride through all ten gates in order before the time runs out.' : J ? 'Finish your side job first. Then talk to the Gravity Optional crew at the bike park.' : 'Win the Dust Derby! Talk to the Gravity Optional crew at the bike park (press E). If you run out of time, just try again.'; },
      target: () => X().state.job ? null : X().GIVERS.race.pos, done: () => F().jobs0 >= 0 && jobs('race') > F().jobs0 && !X().state.paused,
      reward() { X().addKarma(30, 'Gravity Optional join you'); X().earn(200, 'derby champion'); K.winGun('silly'); if (!F().allies.includes('race')) F().allies.push('race'); setTimeout(() => X().modal('Three more friends', '"Ten gates!" yells the crew. "When you ride on that Dome, we ride too."\n\nYou have the stone teams, the Rangers, the Lamplighters and Gravity Optional on your side. But the Dome is big, and the Baron has a lot of beige.\n\nCaptain Mesa counts on her fingers. "The Earth Guardians, Moonbeam, and Funk Camp. Get those three, and we go in tonight."', 'Three more', () => X().saveGame()), 3200); },
    },
  };
}
// missions call each other's extra steps (lay, raid) through this
const M = { get jar() { return K.M.jar; }, get mesa() { return K.M.mesa; } };
export function onPhoto() { const m = K && K.S.id === 'proof' ? K.M.proof : null; if (m) m.photo(); }
export const fight = () => { if (!K) return false; const s = K.S; return !!(s.dame && s.dame.on || s.cup && s.cup.on || s.twins && s.twins.on); };
export { hat, bowler, rangerHat, buildMesa, buildBaron };
export function drawMap(dot, big) { if (!K) return; const s = K.S, k = big ? 5 : 4; if (s.dame && !s.dame.won) dot(s.dame.pos, k, '#ff4fa8'); if (s.baron && s.baron.here) dot(s.baron.pos, k, '#cfc3a8'); if (s.parts) for (const q of s.parts) if (!q.gone) dot(q.pos, k - 1, '#ffd23f'); }
