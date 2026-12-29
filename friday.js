// Phoenix in the Dusty City — "Follow the grey": story missions S9–S18 (STORY.md), objectives 14–23 in the game.
// It also runs the missions from saturday.js (S19–S28, objectives 24–33), raid.js (S29–S35, 34–40), sunday.js (S36–S43, 41–48) and sides.js (S44–S57, 49–62).
// They come after the Temple burn, so a save that finished the old 13 objectives carries straight on at the Colour Compass.
// game.js owns the world. It puts quests() into QUESTS before free roam, hands this module a context (initFriday) and calls:
//   update(dt), interact() and prompt() for the E key, addTargets(out) from weaponTargets, silenced(camp) from campOn, drawMap().
// Saved in state.fri: m = the mission st/got belong to, st = its stage, got = things found, plus lasting bits
// (compass, hunts painted, dome found). Fights start over after a reload; stages and found pieces are kept.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';
import * as SAT from './saturday.js?v=12';
import { setKit } from './missionkit.js?v=9';
import * as RAID from './raid.js?v=11';
import * as SUN from './sunday.js?v=11';
import * as SIDE from './sides.js?v=11';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const IDS = ['compass', 'contact', 'lilies', 'faces', 'stars', 'lobster', 'mute', 'rumour', 'sign', 'trucks', ...SAT.IDS, ...RAID.IDS, ...SUN.IDS, ...SIDE.IDS];
export function defaults() { return { m: '', st: 0, got: [], jobs0: -1, compass: false, hunts: [], dome: false, friends: false, allies: [], gift: 0, temple: false }; }
const F = () => X.state.fri;
const curId = () => { const q = X.QUESTS[X.state.quest]; return q ? q.id : ''; };
const is = id => curId() === id;
const hour = () => ((X.state.time % 24) + 24) % 24;
const dark = () => { const h = hour(); return h >= 20 || h < 5; };
const PAINT = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0x9b6bff, 0xff6b35, 0x2ee59d];
const GREY = new THREE.Color(0x8b8a86);

// ================= scene helpers =================
// Things a mission builds go through keep(): when the mission ends they stay until Phoenix walks away, then they are removed.
let built = [], trash = [], live = [];            // live = things paint can hit: { pos, r, h, ref, on() }
function keep(o) { X.scene.add(o); built.push(o); return o; }
function dropObj(o) {
  X.scene.remove(o);
  o.traverse(m => { if (m.userData.ownSprite && m.material) m.material.dispose(); if (m.userData.own) { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map && m.userData.ownMap) m.material.map.dispose(); m.material.dispose(); } } });
  if (X.disposeCharacter) X.disposeCharacter(o);   // the characters inside: belt, mask, skeleton, mixer
}
const ownMat = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .6 }, extra || {}));
function mesh(geo, m, x = 0, y = 0, z = 0, shadow = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.userData.own = true; return o; }
// the nearest spot around p with r meters free of tents, art and the stadium
function free(p, r) {
  const ok = q => Math.hypot(q.x, q.z) > 40 && !X.inStadium(q, r) && !X.obstacles.some(o => o.r > 0 && Math.hypot(o.x - q.x, o.z - q.z) < o.r + r) && !X.TENTS.list.some(t => Math.hypot(t.x - q.x, t.z - q.z) < t.R + r);
  if (ok(p)) return p.clone();
  for (let d = 3; d < 90; d += 3) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + d; const q = V(p.x + Math.sin(a) * d, 0, p.z + Math.cos(a) * d); if (ok(q)) return q; }
  return p.clone();
}
function target(pos, r, h, hit, on) { const t = { pos, r, h, on: on || (() => true), ref: { ecTarget: { hit } } }; live.push(t); return t; }
// every blaster does about the same paint per second, so no gun is useless and none skips the fight
function paintOf(h) { const w = h.weapon, per = w.beam ? w.rate : w.rate * (w.pellets || 1); return clamp(9 / per, .35, 7) * (h.direct ? 1 : .5); }
function splash(p, n = 5, r = 1.6) { const s = X.W.sys; if (!s) return; for (let i = 0; i < n; i++) s.splat(V(p.x + R(-r, r), X.groundHeight(p.x, p.z), p.z + R(-r, r)), true, pick(PAINT), 'paint', R(.7, 1.7)); }
function puffs(p, n = 8, r = 1, size = 1.5) { for (let i = 0; i < n; i++) X.emitPuff(p.x + R(-r, r), p.z + R(-r, r), R(size * .7, size * 1.2), .5); }

// ================= HUD: boss bar and Colour Compass =================
let bar = null, pill = null;
function buildHud() {
  const st = document.createElement('style');
  st.textContent = `#bossbar{left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);width:min(420px,calc(100vw - 32px));text-align:center;background:var(--panel);padding:7px 14px 10px;border-radius:8px;box-sizing:border-box}
#bossbar b{display:block;font:400 20px/1.2 var(--display);color:#fff3dc}
#bossbar i{display:block;height:10px;border-radius:5px;background:#77756f;overflow:hidden;margin-top:5px}
#bossbar em{display:block;height:100%;width:0;border-radius:5px;background:linear-gradient(90deg,#ff4fa8,#ffd23f,#b4ff39,#46f1ff,#9b6bff);transition:width .15s}
#bossbar.warn em{background:linear-gradient(90deg,#ffd23f,#ff3b2e)}
body.bossfight #gps{visibility:hidden}
#ccomp{display:flex;align-items:center;gap:8px;font:600 11px var(--mono);color:var(--dust);background:var(--panel);padding:6px 10px;width:max-content}
#ccomp i{width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:13px solid #ff4fa8}
body.photo #bossbar,body.photo #ccomp{visibility:hidden}`;
  document.head.appendChild(st);
  bar = document.createElement('div'); bar.className = 'hud'; bar.id = 'bossbar'; bar.hidden = true; bar.innerHTML = '<b></b><i><em></em></i>'; document.body.appendChild(bar);
  pill = document.createElement('div'); pill.id = 'ccomp'; pill.hidden = true; pill.innerHTML = '<i></i><span></span>'; document.querySelector('#tl').appendChild(pill);
}
let barKey = null;
function showBar(name, k, warn) {
  const key = name ? name + '|' + Math.round(clamp(k, 0, 1) * 400) + '|' + !!warn : '';   // runs every frame: touch the page only when something shows a change
  if (key === barKey) return; barKey = key;
  bar.hidden = !name; document.body.classList.toggle('bossfight', !!name); if (!name) return;
  bar.classList.toggle('warn', !!warn); const b = bar.firstChild; if (b.textContent !== name) b.textContent = name;
  bar.querySelector('em').style.width = clamp(k, 0, 1) * 100 + '%';
}
const _dir = new THREE.Vector3();
function updateCompass() {
  const f = X.focusPos(); let best = null, bd = 1e9;
  if (F().compass) for (const h of hunts) if (!h.done) { const d = d2(h.pos, f); if (d < bd) { bd = d; best = h; } }
  if (pill.hidden !== !best) pill.hidden = !best; if (!best) return;
  X.camera.getWorldDirection(_dir);
  const a = angDiff(Math.atan2(_dir.x, _dir.z), Math.atan2(best.pos.x - f.x, best.pos.z - f.z));
  const rot = `rotate(${a.toFixed(2)}rad)`; if (pill.firstChild.style.transform !== rot) pill.firstChild.style.transform = rot;
  const txt = `Grey patch ${Math.round(bd / 5) * 5} m · ${F().hunts.length}/${hunts.length} painted`; if (pill.lastChild.textContent !== txt) pill.lastChild.textContent = txt;
}

// ================= grey patches: art the Greyscales sprayed. Paint brings the colour back =================
let blotch = null;
function blotchTex() {
  if (blotch) return blotch; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 78, r = R(14, 42); g.fillStyle = `rgba(${pick(['128,127,122', '150,149,143', '112,111,107'])},.75)`; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r, 0, TAU); g.fill(); }
  blotch = new THREE.CanvasTexture(c); blotch.colorSpace = THREE.SRGBColorSpace; return blotch;
}
function makePatch(pos, hp, onDone, lasting) {
  const g = new THREE.Group(); g.position.copy(pos);
  const dm = new THREE.MeshStandardMaterial({ map: blotchTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const disc = mesh(new THREE.PlaneGeometry(8, 8), dm, 0, .05, 0, false); disc.rotation.x = -Math.PI / 2; disc.renderOrder = 1; g.add(disc);
  // a little garden of playa flowers, sprayed grey
  const tint = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + .4, r = i ? 1.5 : 0, h = i ? R(.9, 1.5) : 2.1, col = new THREE.Color(PAINT[i % PAINT.length]);
    const m = ownMat(GREY, { emissive: col, emissiveIntensity: 0 }); tint.push({ m, col });
    // stem, six petals and the middle as one mesh per flower (was 8), no shadows
    const x = Math.cos(a) * r, z = Math.sin(a) * r, parts = [new THREE.CylinderGeometry(.05, .07, h, 6).translate(x, h / 2, z), new THREE.SphereGeometry(.16, 8, 6).translate(x, h, z + .06)];
    for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; parts.push(new THREE.SphereGeometry(.2, 8, 6).scale(1, 1, .5).translate(x + Math.cos(b) * .27, h + Math.sin(b) * .27, z)); }
    g.add(mesh(mergeGeometries(parts), m, 0, 0, 0, false)); for (const q of parts) q.dispose();
  }
  if (lasting) X.scene.add(g); else keep(g);
  const p = { g, pos: g.position, hp, max: hp, done: false, set(k) { dm.opacity = 1 - k; disc.visible = k < .99; for (const t of tint) { t.m.color.copy(GREY).lerp(t.col, k); t.m.emissiveIntensity = k * .35; } } };
  p.t = { pos: g.position, r: 2.3, h: 2.3, on: () => !p.done, ref: { ecTarget: { hit(h) {
    if (p.done) return; p.hp -= paintOf(h); p.set(clamp(1 - p.hp / p.max, 0, 1) * .8);
    if (p.hp <= 0) { p.done = true; p.set(1); splash(p.pos, 9, 2.6); if (X.W.sys && X.W.sys.ripple) X.W.sys.ripple(V(p.pos.x, X.groundHeight(p.pos.x, p.pos.z), p.pos.z), 6); X.sfx.chime(); X.earn(15, 'colour restored'); if (onDone) onDone(p); }
  } } } };
  if (!lasting) live.push(p.t);
  return p;
}
// extra patches around the city, for anyone with the Colour Compass
const HUNT_AT = [[2.7, 250], [3.6, 246], [4.9, 246], [6.7, 246], [7.8, 246], [8.6, 246], [9.4, 250], [10.6, 235], [1.0, 225], [11.4, 215]];
const hunts = []; let huntT = 0;
function buildHunts() {
  if (hunts.length) return;
  HUNT_AT.forEach(([h, r], i) => {
    const p = makePatch(free(X.clockPos(h, r), 4.5), 10, () => {
      F().hunts.push(i); const n = F().hunts.length; X.addKarma(3, `grey patch ${n} of ${HUNT_AT.length}`);
      if (n === HUNT_AT.length) { X.earn(300, 'every grey patch painted'); X.stuntText('Colour is back!', 'You painted every grey patch in the city.'); }
    }, true);
    p.i = i; if (F().hunts.includes(i)) { p.done = true; p.set(1); } hunts.push(p);
  });
}

// ================= the Greyscales =================
const GLINES = ['Please stop being colourful!', 'This is an approved shade!', 'Form 12-B, sir!', 'Not the overalls!', 'Who authorised pink?'];
const people = [];
function say(e, line) { hush(e); const b = X.makeBubble(line); b.position.y = 3; e.c.g.add(b); e.bubble = b; e.sayT = 2.6; }
function hush(e) { if (!e.bubble) return; e.c.g.remove(e.bubble); e.bubble.material.map.dispose(); e.bubble.material.dispose(); e.bubble = null; }
function greyLook(extra) { return X.makeCharacter(Object.assign({ mask: false, cull: false, flat: true, kind: 'rogue', body: 0x9a9994, cape: 0x74736f, hat: 0x82817c, skin: 0xe0d8cc, neon: 0xc9c7bd }, extra || {})); }
function makeGrey(pos, o = {}) {
  const c = greyLook(); const cb = mesh(new THREE.BoxGeometry(.34, .44, .04), ownMat(0xc9b48c), .42, 1.05, .28); cb.rotation.x = -.5; c.g.add(cb);
  c.g.position.copy(pos); c.g.rotation.y = R(0, TAU); keep(c.g);
  const e = { c, pos: c.g.position, home: pos.clone(), hp: o.hp || 5, st: 'work', t: 0, throwT: R(1.5, 3), dir: Math.random() < .5 ? -1 : 1, sayT: 0, look: o.look || null, spd: 0, cone: null };
  e.target = target(e.pos, .6, 1.9, h => o.hit ? o.hit(e, h) : greyHit(e, h), () => e.st !== 'down' && e.st !== 'run' && e.st !== 'gone' && e.c.g.visible);
  people.push(e); return e;
}
function greyHit(e, h) {
  if (e.st === 'down' || e.st === 'run' || e.st === 'gone') return;
  e.hp -= paintOf(h); if (e.st === 'work') e.st = 'fight';
  if (e.hp > 0) return;
  // the jumpsuit fills with colour; they sit down dizzy, then run for it
  const n = recolour(e); splash(e.pos, 6); X.sfx.chime(); X.earn(20, 'splashed a Greyscale'); e.st = 'down'; e.t = 0; say(n, pick(['I… I like it?', 'Oh. Purple.', 'My mum will notice.', 'So THAT is fun.']));
}
// take a Greyscale out of the mission for good (a reused wave clears its painted runners)
function retire(e) { hush(e); const i = people.indexOf(e); if (i >= 0) people.splice(i, 1); live = live.filter(t => t !== e.target); const j = built.indexOf(e.c.g); if (j >= 0) built.splice(j, 1); dropObj(e.c.g); }
function recolour(e, look) {
  hush(e); const old = e.c, a = pick(PAINT), b = pick(PAINT.filter(x => x !== a));
  const c = X.makeCharacter(Object.assign({ mask: false, cull: false, flat: true, kind: 'rogue', body: a, cape: b, hat: pick(PAINT), skin: 0xe0d8cc, neon: b }, look || {}));
  c.g.position.copy(old.g.position); c.g.rotation.copy(old.g.rotation); dropObj(old.g); const i = built.indexOf(old.g); if (i >= 0) built[i] = c.g; else built.push(c.g);
  X.scene.add(c.g); e.c = c; e.pos = c.g.position; e.target.pos = c.g.position; return e;
}
function face(e, p, dt, k = 8) { const g = e.c.g; g.rotation.y += angDiff(Math.atan2(p.x - g.position.x, p.z - g.position.z), g.rotation.y) * Math.min(1, dt * k); }
function walk(e, x, z, sp, dt) { const dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz); if (d < .4) { e.spd = 0; return true; } e.spd = sp; const m = Math.min(d, sp * dt); e.pos.x += dx / d * m; e.pos.z += dz / d * m; X.collide(e.pos, .5); return false; }
const canSee = () => !X.P.hidden && !X.P.ride && !X.P.sky && X.P.pos.y < 45;
function updateGrey(e, dt) {
  const g = e.c.g, f = X.P.pos, d = d2(e.pos, f); e.t += dt; e.spd = 0;
  if (e.bubble && (e.sayT -= dt) <= 0) hush(e);
  if (e.st === 'gone') return;
  if (e.st === 'down') { X.animPerson(e.c, 'sit', dt, 0); if (e.t > 3) { e.st = 'run'; e.t = 0; } return; }
  if (e.st === 'run') {
    const a = Math.atan2(e.pos.x - f.x, e.pos.z - f.z); walk(e, e.pos.x + Math.sin(a) * 9, e.pos.z + Math.cos(a) * 9, 7.5, dt); g.rotation.y = a; X.animPerson(e.c, 'walk', dt, e.spd);
    if (e.t > 6) { e.st = 'gone'; hush(e); g.visible = false; puffs(e.pos); } return;
  }
  g.visible = d < 220; if (!g.visible) return;
  if (e.look) return updateLookout(e, dt, d);
  if (e.st === 'work') {
    const back = walk(e, e.home.x, e.home.z, 2, dt); if (back && e.face) face(e, e.face, dt, 3); else if (!back) face(e, e.home, dt);
    if (back && Math.random() < dt * 1.5) X.emitPuff(e.pos.x + Math.sin(g.rotation.y) * 1.4, e.pos.z + Math.cos(g.rotation.y) * 1.4, .9, .5);
    if (d < 22 && canSee()) { e.st = 'fight'; say(e, pick(GLINES)); }
  } else { // fight: circle around Phoenix and throw cans of beige
    if (d > 45 || !canSee()) { e.st = 'work'; return; }
    const a = Math.atan2(e.pos.x - f.x, e.pos.z - f.z) + e.dir * dt * .9; const want = 12; e.t > 4 && (e.dir *= -1, e.t = 0);
    walk(e, f.x + Math.sin(a + e.dir * .25) * want, f.z + Math.cos(a + e.dir * .25) * want, d > 16 ? 5 : 3.2, dt); face(e, f, dt);
    if ((e.throwT -= dt) <= 0 && d < 28) { e.throwT = R(2.6, 4.2); throwGlob(e.pos, 1.5); if (Math.random() < .3) say(e, pick(GLINES)); }
  }
  X.animPerson(e.c, 'walk', dt, e.spd);
}
// a flashlight lying on the ground in front of somebody
function makeCone(len, half) {
  const geo = new THREE.CircleGeometry(len, 20, Math.PI / 2 - half, half * 2); geo.rotateX(Math.PI / 2); // now opens toward +Z
  const m = mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, .09, 0, false);
  m.renderOrder = 2; return { m, len, half };
}
const inCone = (c, x, z, yaw, p) => Math.hypot(p.x - x, p.z - z) < c.len && Math.abs(angDiff(Math.atan2(p.x - x, p.z - z), yaw)) < c.half;
function updateLookout(e, dt, d) {
  const L = e.look, f = X.P.pos, g = e.c.g; g.visible = g.visible && dark(); if (!g.visible) return;
  if (e.hp < 5) e.hp = Math.min(5, e.hp + dt * .3);
  L.a += L.sp * dt; const p = { x: L.c.x + Math.sin(L.a) * L.r, z: L.c.z + Math.cos(L.a) * L.r };
  walk(e, p.x, p.z, 3, dt); face(e, { x: L.c.x + Math.sin(L.a + Math.sign(L.sp) * .3) * L.r, z: L.c.z + Math.cos(L.a + Math.sign(L.sp) * .3) * L.r }, dt, 4);
  X.animPerson(e.c, 'walk', dt, e.spd);
  L.cool = Math.max(0, L.cool - dt); e.cone.m.material.color.setHex(L.cool > 0 ? 0xff7a45 : 0xfff0b0);
  if (L.cool <= 0 && d < 30 && canSee() && f.y < 6 && inCone(e.cone, e.pos.x, e.pos.z, g.rotation.y, f)) { L.cool = 6; say(e, 'Hey! Lights OFF!'); throwGlob(e.pos, 1.5); L.spot(); }
}

// the Rangers join in once they are friends (S25): the nearest three run up to a Greyscale and splash it
function rangerHelp(dt) {
  if (!F().friends) return; for (const r of X.RG.list) r.help = false; let n = 0;
  for (const e of people) {
    if (n >= 3) break; if (!standing(e) || !e.c.g.visible || is('proof') || d2(e.pos, X.P.pos) > 80) continue; let r = null, bd = 70;
    for (const q of X.RG.list) { if (q.help || q.fx || q.rope || q.st !== 'patrol') continue; const d = d2(q.pos, e.pos); if (d < bd) { bd = d; r = q; } }
    if (!r) continue; n++; r.help = true; r.target.copy(e.pos);
    if (bd < 5 && (r.helpT = (r.helpT || 0) - dt) <= 0) { r.helpT = 1.8; splash(e.pos, 1, .8); if (e.hp > 2) greyHit(e, { weapon: { rate: 9 }, direct: true }); } // the last hit is always left to Phoenix
  }
}
// while a boss fight is on, nobody arrests Phoenix
function calm() { X.state.wanted = 0; X.RG.grace = Math.max(X.RG.grace || 0, 5); for (const r of X.RG.list) if (d2(r.pos, X.focusPos()) < 120) r.sus = 0; }

// ---------------- flying blobs of beige
const globs = []; let greyT = 0, shield = 0;
const globGeo = new THREE.SphereGeometry(.2, 10, 8);
function throwGlob(from, y, lead = 0) {
  let g = globs.find(q => !q.on); if (!g) { if (globs.length > 24) return; g = { o: new THREE.Mesh(globGeo, X.mat(0xb3ab9a, { roughness: .4 })), v: V(0, 0, 0), on: false }; X.scene.add(g.o); globs.push(g); }
  const f = X.P.pos, tx = f.x + X.P.vel.x * lead, tz = f.z + X.P.vel.z * lead, d = Math.max(3, Math.hypot(tx - from.x, tz - from.z)), T = d / 14;
  g.on = true; g.o.visible = true; g.t = 0; g.o.position.set(from.x, from.y + y, from.z); g.v.set((tx - from.x) / T, (f.y + 1 - from.y - y) / T + 4.5 * T, (tz - from.z) / T); X.sfx.tone(220, .12, 'sine', .08);
}
function updateGlobs(dt) {
  const f = X.P.pos; shield = Math.max(0, shield - dt);
  for (const g of globs) {
    if (!g.on) continue; g.t += dt; g.v.y -= 9 * dt; const p = g.o.position; p.addScaledVector(g.v, dt);
    if (Math.abs(p.y - f.y - 1) < 1.2 && Math.hypot(p.x - f.x, p.z - f.z) < .8 && !X.P.hidden) { g.on = g.o.visible = false; beiged(g.v); }
    else if (p.y < X.groundHeight(p.x, p.z) + .1 || g.t > 5) { g.on = g.o.visible = false; X.emitPuff(p.x, p.z, 1, .6); if (X.W.sys) X.W.sys.splat(V(p.x, X.groundHeight(p.x, p.z), p.z), true, 0xa8a294, 'paint', R(.6, 1)); }
  }
  if (greyT > 0) { greyT -= dt; if (greyT <= 0) X.canvas.style.filter = ''; }
}
function unbeige() { greyT = 0; if (X.canvas.style.filter) X.canvas.style.filter = ''; }
// nobody gets hurt: the world just goes beige for a moment, and a boss gets some grey back
function beiged(v) {
  if (shield > 0 || X.P.roll) return; shield = 1.6; greyT = 1.8; X.canvas.style.filter = 'grayscale(.92)';
  X.P.vel.x += v.x * .2; X.P.vel.z += v.z * .2; X.sfx.tone(140, .25, 'sawtooth', .07); X.floatText('Splat! You’ve been beiged.');
  if (mute && mute.on) mute.hp = Math.min(mute.max, mute.hp + .5);
}

// ================= mission pieces =================
let S = {};                 // whatever the running mission needs; rebuilt on every start and reload
let mute = null;
const piece = id => X.masters.pieces.find(p => p.def.id === id);
const nearestOf = (list, ok) => { const f = X.focusPos(); let b = null, bd = 1e9; for (const x of list) { if (!ok(x)) continue; const d = d2(x.pos, f); if (d < bd) { bd = d; b = x; } } return b; };
const standing = e => e.st === 'work' || e.st === 'fight';
function winGun(id) {
  const w = X.WP && X.WP.WEAPONS.find(q => q.id === id); if (!w) return;
  if (X.state.weapons.includes(id)) { X.addAmmo(id, 999); X.earn(200, `you already had the ${w.name}`); X.toast(`You already own the ${w.name}, so it gets a full refill and you get $200.`); }
  else X.giveWeapon(id);
}
const saveSoon = () => setTimeout(() => X.saveGame(), 60);

// S11: grey water lilies in the fog
function makeLily(pos, i) {
  const g = new THREE.Group(); g.position.copy(pos); const col = new THREE.Color(pick([0xff8fc8, 0xffffff, 0xffb0e0])), m = ownMat(GREY, { emissive: col, emissiveIntensity: 0, side: THREE.DoubleSide });
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + ring * .4, p = mesh(new THREE.SphereGeometry(.5, 8, 6), m, Math.cos(a) * (.62 - ring * .28), .3 + ring * .2, Math.sin(a) * (.62 - ring * .28)); p.scale.set(.9, .35, .45); p.rotation.set(0, -a, .5 + ring * .4, 'YXZ'); g.add(p); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0xffffff, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = .8; glow.scale.setScalar(2.4); g.add(glow); keep(g);
  const L = { g, pos: g.position, hp: 5, done: false, glow, bloom() { L.done = true; m.color.copy(col); m.emissiveIntensity = .5; glow.material.color.copy(col); if (!F().got.includes(i)) F().got.push(i); } };
  target(L.pos, 1, 1.3, h => { if (L.done) return; L.hp -= paintOf(h); m.color.copy(GREY).lerp(col, clamp(1 - L.hp / 5, 0, 1)); if (L.hp <= 0) { L.bloom(); X.sfx.chime(); X.floatText(`Water lily ${S.lilies.filter(q => q.done).length} of ${S.lilies.length}`); saveSoon(); } }, () => !L.done);
  return L;
}
// S12: pieces of the big nodding mirror
function makeShard(pos, i) {
  const g = new THREE.Group(); g.position.copy(pos);
  const a = ownMat(PAINT[i % 7], { flatShading: true, emissive: PAINT[i % 7], emissiveIntensity: .25 }), b = ownMat(PAINT[(i + 3) % 7], { flatShading: true }), k = ownMat(0xdff4ff, { flatShading: true, emissive: 0x9ad8ff, emissiveIntensity: .5 });
  const geo = [() => new THREE.TetrahedronGeometry(.8), () => new THREE.BoxGeometry(.9, 1.1, .3), () => new THREE.ConeGeometry(.6, 1.2, 3), () => new THREE.OctahedronGeometry(.7), () => new THREE.BoxGeometry(1.2, .6, .4)][i % 5];
  const in1 = new THREE.Group(); in1.position.y = 1.5; g.add(in1); in1.add(mesh(geo(), a), mesh(new THREE.TetrahedronGeometry(.5), b, .4, .3, .1), mesh(new THREE.OctahedronGeometry(.34), k, -.3, .4, .35)); keep(g);
  return { g, in1, pos: g.position, i };
}
// S13: dark stars on poles
function makeStar(pos, h, i) {
  const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + Math.PI / 2, r = k % 2 ? .38 : .9; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.Group(); g.position.copy(pos); const m = ownMat(0x55565c, { emissive: 0xffd23f, emissiveIntensity: 0, side: THREE.DoubleSide });
  const s = mesh(new THREE.ExtrudeGeometry(sh, { depth: .18, bevelEnabled: false }), m, 0, h, 0); g.add(s, mesh(new THREE.CylinderGeometry(.06, .1, h, 6), ownMat(0x2a2f48), 0, h / 2, 0));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0xffd060, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = h; glow.scale.setScalar(5); g.add(glow); keep(g);
  const q = { g, s, pos: g.position, h, hp: 4, lit: false, set(on) { q.lit = on; q.hp = 4; const gl = F().got, k = gl.indexOf(i); if (on && k < 0) gl.push(i); else if (!on && k >= 0) gl.splice(k, 1); saveSoon(); m.color.setHex(on ? 0xffd23f : 0x55565c); m.emissiveIntensity = on ? 2 : 0; glow.material.opacity = on ? .8 : 0; } };
  target(V(pos.x, h - .9, pos.z), 1, 1.8, hh => { if (q.lit || !dark()) return; q.hp -= paintOf(hh); if (q.hp <= 0) { q.set(true); X.sfx.tone(1200, .3, 'sine', .12); X.floatText(`Star ${S.stars.filter(z => z.lit).length} of ${S.stars.length}`); } }, () => !q.lit && dark());
  return q;
}
// S17 and the Dome: a printed board
function board(text, w, h, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; text.forEach((t, i) => { g.font = `${i ? 600 : 800} ${i ? 34 : 50}px Rubik, system-ui`; g.fillText(t, 256, c.height / 2 + (i - (text.length - 1) / 2) * 58, 470); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = mesh(new THREE.BoxGeometry(w, h, .1), ownMat(0xffffff, { map: t, roughness: .9 })); o.userData.ownMap = true; return o;
}

// ================= S18: the Beige Dome, out past the Temple =================
const DOME_R = 16; let dome = null;
function placeDome() { // reserve the spot before the collision grid is built; it only turns solid once the Dome shows
  const p = free(X.clockPos(11.3, 610), DOME_R + 14); const ob = { x: p.x, z: p.z, r: DOME_R, top: DOME_R };
  X.obstacles.push(ob); dome = { pos: p, ob, g: null, yaw: Math.atan2(-p.x, -p.z) };
  dome.win = V(p.x + Math.sin(dome.yaw + .5) * (DOME_R + 1.3), 0, p.z + Math.cos(dome.yaw + .5) * (DOME_R + 1.3));
}
function showDome() {
  dome.ob.r = DOME_R; if (dome.g) return;
  const g = new THREE.Group(); g.position.copy(dome.pos); g.rotation.y = dome.yaw; dome.g = g;
  const skin = ownMat(0xcfc3a8, { flatShading: true, roughness: .95 }), trim = ownMat(0x8d8779);
  const geo = new THREE.SphereGeometry(DOME_R, 18, 8, 0, TAU, 0, Math.PI / 2); g.add(mesh(geo, skin));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ color: 0x8d8779 })));
  g.add(mesh(new THREE.BoxGeometry(5, 4.4, 3), trim, 0, 2.2, DOME_R - .6), mesh(new THREE.BoxGeometry(3.4, 3.6, .2), ownMat(0x5f5c54), 0, 1.8, DOME_R + 1));
  const sg = board(['THE BEIGE DOME', 'Quiet, please.'], 5, 1.5, '#d8ccb2', '#5f5c54'); sg.position.set(0, 5.3, DOME_R + .9); g.add(sg);
  const w = mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), Math.sin(.5) * (DOME_R + .05), 1.9, Math.cos(.5) * (DOME_R + .05), false); w.rotation.y = .5; g.add(w);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(.07, .07, 5, 6), trim, s * 4.5, 2.5, DOME_R + 4 + i * 5), mesh(new THREE.BoxGeometry(1.3, .8, .04), ownMat(0xb5ab95), s * 4.5 + .65, 4.5, DOME_R + 4 + i * 5));
  X.scene.add(g);
}
const truckMat = new THREE.MeshStandardMaterial({ color: 0x8f8d86, roughness: .75 });
function buildTrucks() {
  const pts = [X.clockPos(12, 250), X.clockPos(11.9, 340), X.clockPos(11.65, 450), V(dome.pos.x + Math.sin(dome.yaw) * 42, 0, dome.pos.z + Math.cos(dome.yaw) * 42)];
  const curve = new THREE.CatmullRomCurve3(pts), len = curve.getLength(), list = [];
  for (let i = 0; i < 3; i++) { const g = X.carModel('delivery'); g.traverse(o => { if (o.isMesh) o.material = truckMat; }); keep(g); list.push({ g, pos: g.position, off: (2 - i) * 13 }); }
  const cone = makeCone(32, .3); keep(cone.m);
  return { curve, len, list, cone, s: 0, sus: 0, halt: 0, clear: 0, sw: 0, yaw: 0 };
}
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
function poseTrucks(T) {
  for (const t of T.list) { const u = clamp((T.s + t.off) / T.len, 0, 1); T.curve.getPointAt(u, _p); T.curve.getTangentAt(u, _q); t.pos.set(_p.x, 0, _p.z); X.collide(t.pos, 2, true); t.pos.y = 0; t.g.rotation.y = Math.atan2(_q.x, _q.z); }
}
function pushOut(p) { const f = X.P.pos, dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || .01; if (d < 2.9 && f.y < 3 && !X.P.vehicle && !X.P.ride) { f.x = p.x + dx / d * 2.9; f.z = p.z + dz / d * 2.9; } }
function updateTrucks(dt) {
  const T = S.trucks; if (!T) return; const f = X.P.pos, last = T.list[2], st = F().st, night = dark();
  for (const t of T.list) t.g.visible = night || st >= 2; T.cone.m.visible = night && st === 1;
  if (st === 0) { poseTrucks(T); if (night && d2(last.pos, f) < 70) { F().st = 1; X.toast('Three grey trucks, lights off. Follow them, but stay out of the flashlight beam.'); } return; }
  if (st >= 2) { T.s = T.len - 26; poseTrucks(T); for (const t of T.list) pushOut(t.pos); showBar(''); return; }
  if (!night) { showBar(''); return; }
  for (const t of T.list) pushOut(t.pos);
  const d = d2(last.pos, f);
  if (T.halt > 0) { // spotted: they wait until Phoenix backs off
    T.throwT -= dt; if (d < 32 && T.throwT <= 0 && canSee()) { T.throwT = 1.6; throwGlob(last.pos, 2.4, .4); }
    T.clear = d > 42 || X.P.hidden ? T.clear + dt : 0; if (T.clear > 2.5) { T.halt = 0; T.sus = 0; X.toast('"Must have been the wind." The trucks roll on.'); }
  } else { // the convoy never loses Phoenix: it slows down, then stops to "check a tyre"
    T.s += (d > 130 ? 0 : d > 75 ? 3 : 7) * dt;
    if (T.s + 26 >= T.len) { T.s = T.len - 26; F().st = 2; F().dome = true; X.stuntText('The Beige Dome', 'So this is where the colour goes.'); showBar(''); }
    else if (Math.random() < dt * 12) X.emitPuff(last.pos.x, last.pos.z, 2, .35);
  }
  poseTrucks(T); T.sw += dt; T.yaw = last.g.rotation.y + Math.PI + Math.sin(T.sw * .9) * .85;
  const back = last.g.rotation.y + Math.PI, cx = last.pos.x + Math.sin(back) * 3.8, cz = last.pos.z + Math.cos(back) * 3.8;
  T.cone.m.position.set(cx, .09, cz); T.cone.m.rotation.y = T.yaw; T.cone.m.material.color.setHex(T.halt > 0 ? 0xff5a2e : 0xfff0b0);
  if (T.halt <= 0 && F().st === 1) {
    const seen = canSee() && (inCone(T.cone, cx, cz, T.yaw, f) || T.list.some(t => d2(t.pos, f) < 13));
    T.sus = clamp(T.sus + (seen ? dt * .8 : -dt * .3), 0, 1);
    if (T.sus >= 1) { T.halt = 1; T.clear = 0; T.throwT = .4; X.sfx.ranger(); X.toast('"WHO’S THERE?" They spotted you! Back off until they give up.'); }
  }
  if (F().st === 1) showBar(T.halt > 0 ? 'Spotted! Back off' : T.sus > .02 ? 'They’re getting suspicious' : '', T.sus, true);
}

// ================= S15: BOSS, Mr. Mute =================
// the wizard hat comes off; a mime wears a beret
function beret(c, col = 0x111111) {
  const head = c.model.getObjectByName('head'); let hm = null; c.model.traverse(o => { if (!o.isMesh) return; if (/Hat/.test(o.name)) o.visible = false; else if (/Head/.test(o.name) && !hm) hm = o; });
  if (!head || !hm) return; c.g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(hm), w = b.max.x - b.min.x;
  const g = new THREE.Group(), m = ownMat(col, { roughness: .9 }), top = mesh(new THREE.SphereGeometry(.5, 16, 10), m); top.scale.set(1.15, .34, 1.15); g.add(top, mesh(new THREE.CylinderGeometry(.03, .03, .16, 6), m, 0, .2, 0));
  g.scale.setScalar(w); g.position.set((b.min.x + b.max.x) / 2 + w * .06, b.max.y - w * .02, (b.min.z + b.max.z) / 2); g.rotation.z = -.16; X.scene.add(g); head.attach(g);
}
function buildMute() {
  const camp = X.soundCamps.find(c => c.name === 'Subsonic Dust') || X.soundCamps[0], fw = camp.rot, at = k => V(camp.pos.x + Math.sin(fw) * k, 0, camp.pos.z + Math.cos(fw) * k);
  const c = X.makeCharacter({ mask: false, cull: false, flat: true, legs: 0x1a1a1a, kind: 'mage', body: 0xf4f4f0, cape: 0x111111, hat: 0x111111, skin: 0xffffff, neon: 0xffffff }); c.g.scale.setScalar(1.35); beret(c); const p = at(14); c.g.position.copy(p); keep(c.g);
  const e = { c, pos: c.g.position, camp, mid: at(17), hp: 50, max: 50, on: false, won: false, t: 0, mode: 'walk', dir: 1, throwT: 2, sayT: 0, walls: [], spd: 0 };
  e.target = target(e.pos, 1, 2.7, h => {
    if (!e.on) return; e.hp -= paintOf(h) * (e.mode === 'rope' ? 1.5 : 1); if (Math.random() < .25) splash(e.pos, 1, 1.2);
    if (e.hp <= 0) beatMute(e);
  }, () => e.on);
  return e;
}
function muteWall(e) {
  const f = X.P.pos, yaw = Math.atan2(f.x - e.pos.x, f.z - e.pos.z), g = new THREE.Group(); g.position.set(e.pos.x + Math.sin(yaw) * 2.6, 0, e.pos.z + Math.cos(yaw) * 2.6); g.rotation.y = yaw;
  const w = { g, hp: 7, t: 0, dead: false, ts: [], panes: [] };
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.05, m = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .07, roughness: .05, depthWrite: false, side: THREE.DoubleSide });
    g.add(mesh(new THREE.BoxGeometry(1.05, 3, .08), m, x, 1.5, 0, false)); w.panes.push(m);
    const pos = V(g.position.x + Math.cos(yaw) * x, 0, g.position.z - Math.sin(yaw) * x);
    w.ts.push(target(pos, .55, 3, h => { if (w.dead) return; w.hp -= paintOf(h); if (m.opacity < .5) m.color.setHex(pick(PAINT)); m.opacity = .72; if (w.hp <= 0) breakWall(w); }, () => !w.dead));
  }
  keep(g); e.walls.push(w); if (!S.wallTip) { S.wallTip = true; X.toast('Mr. Mute built an invisible wall! Paint it to see it, then keep shooting to break it.'); }
}
function breakWall(w) { w.dead = true; w.g.visible = false; live = live.filter(t => !w.ts.includes(t)); puffs(w.g.position, 6, 1.5); X.sfx.tone(1500, .2, 'triangle', .12); X.sfx.tone(900, .3, 'triangle', .1); }
function updateMute(dt) {
  const e = mute; if (!e) return; const f = X.P.pos, d = d2(e.pos, f), g = e.c.g; e.t += dt; e.spd = 0; if (e.bubble && (e.sayT -= dt) <= 0) hush(e);
  if (e.won) { X.animPerson(e.c, 'sit', dt, 0); return; }
  g.visible = d < 220;
  if (!e.on) { // frozen silence until Phoenix walks onto the dance floor
    face(e, f, dt, 3); X.animPerson(e.c, 'idle', dt, 0);
    if (d2(e.mid, f) > 32) S.intro = false; else if (d2(e.mid, f) < 22 && X.P.vehicle && !(performance.now() < S.hopT)) { S.hopT = performance.now() + 6000; X.floatText('Hop off (E) to face Mr. Mute.'); }
    if (d2(e.mid, f) < 22 && !X.P.vehicle && canSee() && !X.state.paused && !S.intro) { S.intro = true;
      X.modal('Mr. Mute', 'The speakers are pumping, but there is no sound. The dancers stand frozen. In the middle of the floor a mime in white gloves puts one finger to his lips.\n\nHe pulls on an invisible rope, and the last bit of music slides out of the speakers and into his pocket.\n\nHe builds walls you can’t see. Paint them to break them. He drops his guard while he pulls his rope: that’s when paint works best.', 'Bring the bass back', () => { e.on = true; e.t = 0; e.mode = 'walk'; }); }
    return;
  }
  if (d2(e.mid, f) > 75) { e.on = false; S.intro = false; e.hp = e.max; for (const w of e.walls) if (!w.dead) breakWall(w); showBar(''); X.toast('Mr. Mute waves goodbye without a word. Go back when you’re ready.'); return; }
  showBar('Mr. Mute', 1 - e.hp / e.max);
  // it's so quiet that the Rangers' radios are dead too: nobody arrests Phoenix in the middle of the fight
  X.state.wanted = 0; X.RG.grace = Math.max(X.RG.grace || 0, 5); for (const r of X.RG.list) if (d2(r.pos, f) < 120) { r.sus = 0; if (r.st !== 'patrol') { r.st = 'search'; r.target.copy(r.pos); } }
  for (const w of e.walls) if (!w.dead && (w.t += dt) > 5) breakWall(w);
  face(e, f, dt);
  if (e.mode === 'walk') {
    const a = Math.atan2(e.pos.x - e.mid.x, e.pos.z - e.mid.z) + e.dir * .5; walk(e, e.mid.x + Math.sin(a) * 8, e.mid.z + Math.cos(a) * 8, e.hp < e.max / 2 ? 5.5 : 4, dt);
    if ((e.throwT -= dt) <= 0) { e.throwT = e.hp < e.max / 2 ? 1.6 : 2.4; throwGlob(e.pos, 2.2, .35); }
    if (e.t > 4.5) { e.t = 0; e.mode = 'wall'; muteWall(e); X.oneShot(e.c, 'Interact', .9); }
  } else if (e.mode === 'wall') { if (e.t > 1.2) { e.t = 0; e.mode = 'rope'; say(e, '…!'); X.oneShot(e.c, 'Interact', 3); } }
  else if (e.t > 3.2) { e.t = 0; e.mode = 'walk'; e.dir *= -1; }
  X.animPerson(e.c, 'walk', dt, e.spd);
}
function beatMute(e) {
  if (e.won) return; e.won = true; e.on = false; showBar(''); for (const w of e.walls) if (!w.dead) breakWall(w);
  recolour(e, { kind: 'mage', body: 0xff4fa8, cape: 0x46f1ff, hat: 0xffd23f, neon: 0xb4ff39 }); e.c.g.scale.setScalar(1.35); beret(e.c, 0xffd23f);
  splash(e.pos, 16, 4); X.sfx.boom(); X.W.shake = Math.max(X.W.shake, .8); X.stuntText('The bass is back!', 'Mr. Mute sits down, dizzy and giggling.'); say(e, 'Ha… ha ha!');
}

// ================= missions =================
// setup(): build what the mission needs (on start and after a reload). tick(dt): every frame while it runs.
const M = {
  compass: {
    title: 'Get the Colour Compass', setup() { if (F().st > 0) S.patch = makePatch(free(X.CAMP.clone().multiplyScalar(.9), 5), 12, () => { F().st = 2; }); },
    text: () => F().st ? 'Shoot the grey patch with any blaster until its colours come back.' : 'Tinker has found something. Go to Tinker, next to your camp, and press E to talk.',
    target: () => F().st ? S.patch && S.patch.pos : X.castPos('tinker'), done: () => F().st === 2,
    prompt: () => F().st === 0 && near(X.castPos('tinker'), 3.6) ? 'Ask Tinker about the grey dust' : null,
    act() { X.modal('The Colour Compass', '"They burned the Man with a plain old match," says Tinker. "The real Ember is still missing, and look what’s happening since." Tinker wipes a finger along the workbench. It comes off grey.\n\n"Something is sucking the colour out of the city. Here, I fixed up your goggles. They point at the grey spots now. Any paint brings the colour back. Try the one outside camp."', 'Follow the grey', () => { F().st = 1; M.compass.setup(); X.toast('Got it: the Colour Compass.'); saveSoon(); }); },
    reward() { F().compass = true; buildHunts(); X.addKarma(15); X.earn(50, 'first patch painted'); X.toast('The colour floods back! Your Colour Compass now shows more grey patches around the city. Paint them any time for extra money.'); },
  },
  contact: {
    title: 'Save Center Camp', setup() {
      const at = [[5.87, 246], [6.0, 238], [6.16, 238]].map(([h, r]) => free(X.clockPos(h, r), 4)); S.patches = at.map(p => makePatch(p, 10));
      S.greys = []; at.forEach((p, i) => { for (let k = 0; k < (i === 1 ? 1 : 2); k++) { const a = R(0, TAU), e = makeGrey(V(p.x + Math.sin(a) * 4.2, 0, p.z + Math.cos(a) * 4.2)); e.face = p; S.greys.push(e); } });
    },
    text: () => `People in grey suits are spraying Center Camp beige! Splash them all and paint the grey patches. Grey suits: ${S.greys ? S.greys.filter(e => !standing(e)).length : 0} of 5. Patches: ${S.patches ? S.patches.filter(p => p.done).length : 0} of 3.`,
    target: () => { if (!S.greys) return X.CENTER; const e = nearestOf(S.greys, standing) || nearestOf(S.patches, p => !p.done); return e && d2(e.pos, X.focusPos()) > 16 ? e.pos : null; },
    done: () => !!S.greys && S.greys.every(e => !standing(e)) && S.patches.every(p => p.done),
    reward() { X.addKarma(20); winGun('bubble'); setTimeout(() => X.modal('The Greyscales', 'The barista climbs out from behind the espresso machine. "They call themselves the Greyscales! They had a clipboard and everything. They said our cups were too loud."\n\nOne of them dropped a note: "Next: the pond. Too many flowers."', 'To the pond', null), 2400); },
  },
  lilies: {
    title: 'Find the lilies in the fog', setup() {
      const m = piece('monet_pond'); S.c = m ? m.pos : free(X.clockPos(3, 160), 20); S.lilies = []; S.fog = [];
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5, r = i % 2 ? 10.5 : 7; S.lilies.push(makeLily(V(S.c.x + Math.sin(a) * r, .25, S.c.z + Math.cos(a) * r), i)); }
      for (const L of S.lilies) if (F().got.includes(S.lilies.indexOf(L))) L.bloom();   // painted before a reload
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 17 : 8, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0xa9a8a3, transparent: true, opacity: .8, depthWrite: false })); s.userData.own = true; s.position.set(S.c.x + Math.sin(a) * r, 3.3, S.c.z + Math.cos(a) * r); s.scale.set(15, 6.8, 1); s.renderOrder = 4; keep(s); S.fog.push({ s, a, r }); }
      for (let i = 0; i < 2; i++) { const e = makeGrey(free(V(S.c.x + (i ? 21 : -21), 0, S.c.z + 8), 1.5)); e.face = S.c; }
    },
    tick(dt) { const k = 1 - S.lilies.filter(l => l.done).length / S.lilies.length; S.ft = (S.ft || 0) + dt; for (const f of S.fog) { f.s.material.opacity += ((.12 + .68 * k) * (k ? 1 : 0) - f.s.material.opacity) * Math.min(1, dt * 2); const a = f.a + S.ft * .04; f.s.position.x = S.c.x + Math.sin(a) * f.r; f.s.position.z = S.c.z + Math.cos(a) * f.r; } for (const l of S.lilies) { l.glow.material.opacity = .3 + .2 * Math.sin(S.ft * 3 + l.pos.x); } },
    text: () => `Grey fog covers Monet’s pond. Look for faint glows and paint the 6 water lilies. Painted: ${S.lilies ? S.lilies.filter(l => l.done).length : 0} of 6.`,
    target: () => far(S.c, 28), done: () => !!S.lilies && S.lilies.every(l => l.done),
    reward() { X.addKarma(20); winGun('lily'); setTimeout(() => X.toast('The fog melts into pink and green. Biscuit barks from far away: something is wrong in the Mirror Canyon.'), 2600); },
  },
  faces: {
    title: 'Put the mirror back together', setup() {
      const m = piece('pic_head'); S.c = m ? m.pos : free(X.clockPos(1.1, 300), 6); S.r = m ? m.r : 4; S.shards = []; const h0 = Math.atan2(S.c.x, -S.c.z), r0 = Math.hypot(S.c.x, S.c.z);
      [[-.28, 60], [.2, 95], [-.12, 150], [.3, 10], [.02, -60]].forEach(([a, r], i) => { if (F().got.includes(i)) return; const p = free(V(Math.sin(h0 + a) * (r0 + r), 0, -Math.cos(h0 + a) * (r0 + r)), 3); S.shards.push(makeShard(p, i)); if (i % 2) { const e = makeGrey(free(V(p.x + 5, 0, p.z + 3), 1)); e.face = p; } });
    },
    tick(dt) { S.t = (S.t || 0) + dt; const f = X.P.pos; for (const q of S.shards) { if (q.gone) continue; q.in1.rotation.y += dt * 1.2; q.in1.position.y = 1.5 + Math.sin(S.t * 2 + q.i) * .15; if (d2(q.pos, f) < 2.4 && Math.abs(f.y - q.pos.y) < 4) { q.gone = true; q.g.visible = false; F().got.push(q.i); X.sfx.pick(); X.floatText(`Piece of mirror ${F().got.length} of 5`); saveSoon(); } } },
    text: () => F().got.length < 5 ? `The wind blew the big nodding mirror apart. Walk into the pieces to pick them up. Biscuit sniffed out where they landed. Found: ${F().got.length} of 5.` : 'You have all 5 pieces! Go to the Second Opinion, the big hand mirror, and press E to put it back together.',
    target: () => F().got.length < 5 ? (S.shards && (nearestOf(S.shards, q => !q.gone) || {}).pos) : S.c, done: () => F().st === 1,
    prompt: () => F().got.length >= 5 && S.c && d2(S.c, X.P.pos) < S.r + 4 ? 'Put the mirror back together' : null,
    act() { F().st = 1; X.oneShot(X.player, 'Interact', 1); splash(S.c, 12, S.r + 1); },
    reward() { X.addKarma(20); winGun('cubist'); setTimeout(() => X.toast('The big mirror looks you up and down, and nods. It says the scarf was the right choice. Next: the stars of the Starry Night have gone dark.'), 2600); },
  },
  stars: {
    title: 'Light the Starry Night', setup() {
      const m = piece('vg_starry'); S.c = m ? m.pos : free(X.clockPos(9, 160), 20); const r = (m ? m.r : 12); S.stars = []; S.look = [];
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .2; S.stars.push(makeStar(free(V(S.c.x + Math.sin(a) * (r + 1), 0, S.c.z + Math.cos(a) * (r + 1)), .6), 3.2 + (i % 3) * .9, i)); }
      S.stars.forEach((q, i) => { if (F().got.includes(i)) q.set(true); });   // lit before a reload
      for (let i = 0; i < 2; i++) { const a = i * Math.PI; const e = makeGrey(V(S.c.x + Math.sin(a) * (r + 7), 0, S.c.z + Math.cos(a) * (r + 7)), { look: { c: S.c, r: r + 7, a, sp: .11, cool: 0, spot() { const l = S.stars.filter(s => s.lit); if (l.length) { pick(l).set(false); X.toast('A lookout caught you in the flashlight and switched a star off again!'); } else X.toast('A lookout saw you! Stay out of the flashlights.'); } } }); e.cone = makeCone(13, .42); e.cone.m.scale.setScalar(1 / e.c.g.scale.x); e.c.g.add(e.cone.m); S.look.push(e); }
    },
    tick() { for (const s of S.stars) s.s.rotation.y = Math.atan2(X.camera.position.x - s.pos.x, X.camera.position.z - s.pos.z); },
    text: () => dark() ? `Shoot the 7 dark stars to light them up. Stay out of the flashlights, or a star goes dark again. Lit: ${S.stars ? S.stars.filter(s => s.lit).length : 0} of 7.` : 'The Starry Night only shines in the dark. Come back after 8 PM. ' + X.skipHint(),
    target: () => far(S.c, 34),
    done: () => !!S.stars && S.stars.every(s => s.lit),
    reward() { X.addKarma(20); winGun('starry'); setTimeout(() => X.toast('The whole sky swirls again. Somewhere out past the Temple, an old radio has switched itself on. It is asking for you by name.'), 2600); },
  },
  lobster: {
    title: 'The Oracle Radio', setup() {},
    text: () => { const st = X.state.dream.stage, n = X.dali.clocks.filter(c => c.got).length; return st === 0 ? 'The Oracle Radio is humming your name. Go to it and press E to listen.' : st === 1 ? (n < 7 ? `Find the 7 sleepy sundials and press E to pick each one up. Found: ${n} of 7.` : 'You have all 7 sundials! Go back to the Oracle Radio and press E.') : 'You already know how to stretch time. Go to the Oracle Radio: it has something for you.'; },
    target: () => X.dali.phone && (X.state.dream.stage === 1 ? (nearestOf(X.dali.clocks, c => !c.got) || X.dali.phone).pos : X.dali.phone.pos),
    done: () => !X.dali.phone || X.state.dream.stage === 2 && d2(X.dali.phone.pos, X.P.pos) < 9 && !X.state.paused,
    reward() { X.addKarma(20); X.state.meltPower = true; winGun('clock'); setTimeout(() => X.modal('One more thing', 'The moustache crackles. "The thief stretched a minute to get away, Phoenix. That is why nobody saw a thing. I have let it snap back."\n\nA valve blinks. "Now listen. Do you hear that? No? Exactly. Dust Devil Radio has gone silent. Go to Subsonic Dust. And mind the walls."', 'What walls?', null), 2600); },
  },
  mute: {
    title: 'BOSS: Mr. Mute', setup() { mute = buildMute(); S.mute = mute; }, tick(dt) { updateMute(dt); },
    text: () => mute && mute.on ? 'Paint Mr. Mute until his bar is full of colour. Break his invisible walls. Roll (Z) to dodge the beige.' : 'The music at Subsonic Dust has stopped. Go there and walk onto the dance floor.',
    target: () => mute && !mute.on ? mute.mid : null, done: () => !!mute && mute.won,
    reward() { X.addKarma(40, 'first boss beaten'); X.earn(300, 'beat Mr. Mute'); winGun('subwoofer'); setTimeout(() => X.modal('Mr. Mute speaks', 'The dance floor roars. The mime looks down at his bright pink sleeves and whispers, "…I like it loud."\n\nHe leans in. "I work for a Board. Five of us. Our boss wants it all quiet and grey. I don’t know where he is. But the camps see things at night. Help someone out, and ask around."', 'Ask around', null), 3000); },
  },
  rumour: {
    title: 'Ask around', setup() { if (F().jobs0 < 0) F().jobs0 = jobsDone(); },
    text: () => X.state.job ? 'Finish your side job, then ask what they have seen.' : 'Finish one more side job, and ask about the grey people. Go to the blue light, or open your phone with Tab to see every job.',
    target: () => { const q = X.QUESTS.find(z => z.id === 'job'); return q && q.target(); }, done: () => F().jobs0 >= 0 && jobsDone() > F().jobs0 && !X.state.paused,
    reward() { X.addKarma(15); X.modal('A rumour', '"Grey people? Oh, sure. Grey trucks go out past the Temple every night. No lights on. We thought they were the toilet trucks."\n\nThey think for a moment. "Somebody nailed up a weird sign out there too, by the Temple."', 'Let’s look at that sign', null); },
  },
  sign: {
    title: 'Find the sign at the Temple', setup() {
      const p = free(X.clockPos(12, 160), 2.5), g = new THREE.Group(); g.position.copy(p); const b = board(['THE BEIGE BARON', 'Making Fun Quieter', 'Since Forever'], 2.6, 1.6, '#cfc3a8', '#55524a'); b.position.y = 1.9; g.add(b, mesh(new THREE.BoxGeometry(.12, 1.2, .12), ownMat(0x6f6a5e), -.9, .6, 0), mesh(new THREE.BoxGeometry(.12, 1.2, .12), ownMat(0x6f6a5e), .9, .6, 0)); keep(g); S.sign = p;
    },
    tick() { const v = X.P.vehicle; if (!F().st && v && v.kind === 'art' && d2(v.pos, X.TEMPLE) < 60) { F().st = 1; X.toast('You roll up to the Temple. There is the sign. Hop off (E) and take a look.'); } },
    text: () => F().st ? 'Walk up to the beige sign and press E to read it.' : X.P.vehicle && X.P.vehicle.kind === 'art' ? 'Drive to the Temple. Go slowly: the speed limit is 5 mph.' : 'The road to the Temple is watched. Blend in: find an art car and press E to get in.',
    target: () => F().st ? S.sign : X.P.vehicle && X.P.vehicle.kind === 'art' ? X.TEMPLE : (nearestOf(X.artCars, () => true) || { pos: X.TEMPLE }).pos, done: () => F().st === 2,
    prompt: () => F().st === 1 && near(S.sign, 4) ? 'Read the sign' : null,
    act() { X.modal('A very beige sign', '“THE BEIGE BARON: Making Fun Quieter Since Forever.”\n\nUnder it, in small neat letters: “Deliveries after 8 PM. Please do not enjoy yourself.”\n\nThere are fresh tyre tracks in the dust, leading out into the dark.', 'Wait for the trucks', () => { F().st = 2; }); },
    reward() { X.addKarma(15); },
  },
  trucks: {
    title: 'Follow the grey trucks', setup() { showDome(); S.trucks = buildTrucks(); poseTrucks(S.trucks); }, tick(dt) { updateTrucks(dt); },
    text: () => F().st === 0 ? (dark() ? 'The trucks are behind the Temple. Go there, but don’t get too close.' : 'The trucks only drive at night. Wait behind the Temple after 8 PM. ' + X.skipHint())
      : F().st === 1 ? (!dark() ? 'The trucks parked for the day. They roll again after 8 PM. ' + X.skipHint() : 'Follow the trucks. Stay about 40 m behind, and keep out of the flashlight beam.') : 'They went into the Beige Dome! Sneak to the bright round window and press E to listen.',
    target: () => F().st >= 2 ? dome.win : S.trucks && S.trucks.list[2].pos, way: () => F().st !== 1, done: () => F().st === 3,
    prompt: () => F().st === 2 && near(dome.win, 4) ? 'Listen at the window' : null,
    act() { X.modal('At the window', 'Inside, everything is beige. A man in a grey suit stands in front of a huge machine with a hose and a jar. In the jar, something small and golden is glowing.\n\n"Tomorrow night," says the Beige Baron, ticking a box on his clipboard, "the Ember goes into the Snuffer. No more sparks. No more burning Man. No more… fun." He shivers.\n\nThen you see the side of the machine. There is a maker’s mark on it, a tiny gear with a smile. You know that mark.\n\nIt’s Tinker’s.', 'Oh no', () => { F().st = 3; }); },
    reward() { X.addKarma(40, 'found the Beige Dome'); X.earn(400, 'what the Baron is planning'); X.state.unlocks.greysuit = true; F().dome = true; X.stuntText('Greyscale jumpsuit', 'A new outfit is in your wardrobe (Tab).'); setTimeout(() => X.modal('Tinker’s mark', 'You know who took the Ember, you know where it is, and you know whose machine is going to put it out.\n\nThere has to be an explanation. Go and ask Tinker.', 'Back to camp', () => X.saveGame()), 3200); },
  },
};
const near = (p, r) => !!p && !X.P.vehicle && !X.P.flying && !X.P.sky && !X.P.ride && !X.P.hidden && d2(p, X.P.pos) < r;
const far = (p, r) => p && d2(p, X.focusPos()) > r ? p : null;   // the blue light switches off once you're there, so it never hides the targets
const jobsDone = () => Object.values(X.state.jobsDone).reduce((a, b) => a + b, 0);
const running = () => { const id = curId(); return S.id === id ? M[id] : null; };   // only once setup has run

// what saturday.js may use
const K = { get X() { return X; }, get S() { return S; }, get M() { return M; }, F, hour, dark, keep, ownMat, mesh, free, target, paintOf, splash, puffs, showBar, makePatch, blotchTex, makeGrey, retire, greyLook, recolour, say, hush, face, walk, canSee, throwGlob, nearestOf, standing, winGun, saveSoon, board, near, far, calm, beiged, greyHit, get dome() { return dome; }, DOME_R, GLINES };
setKit(K); Object.assign(M, SAT.missions(K), RAID.missions(), SUN.missions(), SIDE.missions());

export function quests() {
  return IDS.map(id => { const m = M[id]; return { id, day: m.day || 'Friday', title: m.title, text: m.text,
    target: () => S.id === id ? m.target() || null : null, way: m.way, done: () => S.id === id && !!m.done(),
    reward() { unbeige(); m.reward(); saveSoon(); } }; });
}

function start(id) {
  const old = M[S.id]; if (old && old.end) old.end();
  // the last mission's things stay until Phoenix walks away
  if (built.length) trash.push({ at: X.P.pos.clone(), list: built }); built = []; live = []; S = { id }; mute = null; showBar('');
  for (const e of people) hush(e); people.length = 0;
  if (!M[id]) return;
  if (F().m !== id) Object.assign(F(), { m: id, st: 0, got: [], jobs0: -1 });
  for (const id of ['voidkey', 'splatter']) if (X.state.weapons.includes(id)) X.ensureAmmo(id, 120);
  M[id].setup();
}

// ================= hooks =================
export function initFriday(ctx) { X = ctx; const modal = X.modal; X.modal = (...a) => { unbeige(); return modal(...a); };   // a modal pauses the world: don't leave it grey underneath
  if (!X.state.fri) X.state.fri = defaults(); buildHud(); placeDome(); }
// after the collision grid is built: the Dome isn't there yet
export function hideDome() { if (!dome.g) dome.ob.r = -10; }
let ammoT = 0;
export function update(dt) {
  if (!X) return; const id = curId();
  if (S.id !== id) start(id);
  if (F().compass && !hunts.length) buildHunts();
  if (hunts.length && (huntT -= dt) <= 0) { huntT = .5; const f = X.focusPos(); for (const h of hunts) h.g.visible = d2(h.pos, f) < 150; }   // far patches aren't drawn
  if (F().dome && !dome.g) showDome();
  const m = running(); if (m && m.tick) m.tick(dt);
  for (const e of people) updateGrey(e, dt);
  rangerHelp(dt);
  updateGlobs(dt); updateCompass();
  // nobody gets stuck without paint in the middle of a mission
  if (m && live.length && (ammoT -= dt) <= 0) { ammoT = 2; const id = ['voidkey', 'splatter'].find(k => X.state.weapons.includes(k)); if (id) { const a = X.ammoOf(id); if (a.m + a.r < 10) { X.ensureAmmo(id, 60); X.toast(`Tinker’s delivery drone drops off more shots for your ${id === 'voidkey' ? 'Void Key' : 'Splatter Blaster'}.`); } } }
  for (let i = trash.length - 1; i >= 0; i--) if (d2(trash[i].at, X.P.pos) > 130) { for (const o of trash[i].list) dropObj(o); trash.splice(i, 1); }
}
export function addTargets(out, f) {
  if (!X) return;
  for (const t of live) if (d2(t.pos, f) < 140 && t.on()) out.push(t);
  if (F().compass) for (const h of hunts) if (!h.done && d2(h.pos, f) < 90) out.push(h.t);
}
export function prompt() { if (!X) return null; const m = running(), p = m && m.prompt && m.prompt(); return p ? `<kbd>E</kbd>${p}` : null; }
export function interact() { const m = X && running(); if (!m || !m.prompt || !m.prompt()) return false; m.act(); return true; }
// Mr. Mute has the music of Subsonic Dust in his pocket
export function silenced(c) { return !!(X && mute && !mute.won && mute.camp === c); }
// while a fight is on, stray paint on a bystander is forgiven (game.js blastAlarm)
export function fighting() { return !!(X && (mute && mute.on || people.some(e => e.st === 'fight') || S.hot || SAT.fight())); }
export const friends = () => !!(X && F().friends);
export const onPhoto = () => { if (X) SAT.onPhoto(); };
export const onGoal = e => { if (X) SAT.onGoal(e); };
export const lampsOut = () => !!X && SAT.lampsOut();
export function drawMap(dot, big) {
  if (!X) return;
  if (F().compass) for (const h of hunts) if (!h.done) dot(h.pos, big ? 3 : 2.4, '#a9a8a3');
  for (const e of people) if (standing(e) && e.c.g.visible) dot(e.pos, big ? 3 : 2.6, '#e8e6dc');
  if (dome.g) dot(dome.pos, big ? 6 : 4.5, '#cfc3a8');
  SAT.drawMap(dot, big);
  if (S.map) for (const [p, c] of S.map()) if (p) dot(p, big ? 4 : 3, c);   // newer missions hand over their own dots
}
export const _test = { get S() { return S; }, get mute() { return mute; }, get live() { return live; }, get dome() { return dome; }, people, hunts, globs, beiged, K };
