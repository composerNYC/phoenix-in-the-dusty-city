// Flying cars: press V at the wheel of any of Phoenix's cars and it sprouts fire wings.
// FLY_TIME seconds of power, then it glides down by itself, then COOLDOWN seconds before it can fly again.
// One timer is shared by all cars, so swapping cars doesn't skip the wait. game.js calls key(), drive(),
// update() and prompt(); everything else stays in here.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

export const FLY_TIME = 10, COOLDOWN = 60;
const CEILING = 45, SINK = 12, CRUISE = 30, BLAZE = 44;
let X = null, hinted = false;
export const S = { on: false, v: null, left: 0, cool: 0, age: 0 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (a, b, k) => a + (b - a) * Math.min(1, k);

// X: P, vehicles, collide, fenceClamp, floorAt(x,z), fenceIn, fenceMsg, jailed, toast, floatText, stuntText, sfx, emitTrail, emitPuff,
// deepWater(p) (lake.js: null, or the way to the shore and the water's height): only Full Throttle floats, so no landing on the lake
export function initFlyCar(ctx) { X = ctx; }
export const isUp = v => !!(v && v.kind === 'car' && v.air && v.pos.y > 2.5);

// ---------------- fire wings
let wingGeo = null, wingMat = null;
function makeWingGeo() {
  const pos = [], col = [], root = [2.2, 1.5, .35], mid = [1.8, .62, .08], tip = [1.1, .12, .04];
  for (let i = 0; i < 6; i++) { // six feathers fanned from front to back
    const a = -.25 + i * .24, L = 3.3 - i * .32, z = .7 - i * .28, w = .3, c = Math.cos(a), s = Math.sin(a), y = i * .03;
    const A = [0, y, z], B = [c * L * .5 + s * w, y + .22, z - s * L * .5 + c * w], C = [c * L, y + .5, z - s * L], D = [c * L * .5 - s * w, y + .22, z - s * L * .5 - c * w];
    for (const [p, k] of [[A, root], [B, mid], [C, tip], [A, root], [C, tip], [D, mid]]) { pos.push(...p); col.push(...k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function wings(v) {
  if (v.fw) return v.fw;
  if (!wingGeo) { wingGeo = makeWingGeo(); wingMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .92, depthWrite: false }); }
  const ry = v.g.rotation.clone(), p = v.g.position.clone(); v.g.rotation.set(0, 0, 0); v.g.position.set(0, 0, 0); v.g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(v.g); v.g.position.copy(p); v.g.rotation.copy(ry); v.g.updateMatrixWorld(true);
  const w = { l: new THREE.Group(), r: new THREE.Group(), k: 0, back: b.min.z, hw: b.max.x * .7 };
  for (const [g, side] of [[w.l, 1], [w.r, -1]]) { g.add(new THREE.Mesh(wingGeo, wingMat)); g.position.set(side * b.max.x * .9, b.max.y * .55, 0); g.visible = false; v.g.add(g); }
  return (v.fw = w);
}
function poseWings(v, dt) {
  const w = v.fw; if (!w) return; w.k = ease(w.k, S.on && S.v === v ? 1 : 0, dt * 5); const show = w.k > .03; w.l.visible = w.r.visible = show; if (!show) return;
  const flap = .12 + Math.sin(performance.now() * .009) * .3; w.l.scale.set(w.k, w.k, w.k); w.r.scale.set(-w.k, w.k, w.k); w.l.rotation.z = flap; w.r.rotation.z = -flap;
}

// ---------------- the V key
// true = the key was for the car (Phoenix's own wings need him out of it first)
export function key() {
  const v = X.P.vehicle; if (!v || v.kind !== 'car') return false;
  if (S.on) { powerOff(); X.floatText('Coming down'); return true; }
  if (v.air) return true;
  if (S.cool > 0) { X.floatText(`The car can fly again in ${Math.ceil(S.cool)} s`); return true; }
  if (X.jailed()) return true;
  S.on = true; S.v = v; S.left = FLY_TIME; S.age = 0; v.air = true; v.vy = 0; v.fs = v.speed; v.g.rotation.order = 'YXZ'; wings(v);
  X.sfx.whoosh(0); X.stuntText('Liftoff!', `${FLY_TIME} seconds of flight`);
  if (!hinted) { hinted = true; X.toast(`Your car has wings! Space to rise, C to dive, Shift to blaze. It floats down after ${FLY_TIME} seconds and needs a minute to recharge.`); }
  return true;
}
function powerOff() { S.on = false; S.left = 0; S.cool = COOLDOWN; S.v = null; X.sfx.whoosh(0); }
function land(v) {
  v.pos.y = 0; v.air = false; v.vy = 0; v.wet = false; v.speed = clamp(v.fs || 0, -v.max * .4, v.max); v.fs = 0; X.collide(v.pos, v.r * .8);
  if (S.on && S.v === v) powerOff();
  X.sfx.thud(); for (let i = 0; i < 10; i++) X.emitPuff(v.pos.x + (Math.random() - .5) * 4, v.pos.z + (Math.random() - .5) * 4, 1.3, .35);
}

// ---------------- flying
// true while the car is off the ground, so game.js skips its road handling
export function drive(v, dt, inp) {
  if (v.kind !== 'car' || !v.air) return false;
  const power = S.on && S.v === v, p = v.pos;
  const top = inp.boost ? BLAZE : CRUISE, want = inp.thr > 0 ? top * inp.thr : inp.thr < 0 ? 8 * inp.thr : 0;
  v.fs = ease(v.fs, want, dt * (inp.thr ? 1.1 : .5)); v.heading += inp.steer * 1.5 * dt;
  let vy = -Math.min(SINK, 2.5 + p.y * 1.6); // no power: float down, softer near the ground
  if (power) { vy = inp.up ? 12 : inp.dive ? -14 : S.age < .9 ? 8 : 0; if (inp.dive) vy = Math.max(vy, -(3 + p.y * 1.6)); if (vy > 0) vy = Math.min(vy, (CEILING - p.y) * 2); }
  fall(v, dt, vy);
  const g = v.g.rotation; g.y = v.heading; g.x = ease(g.x, clamp(-v.vy * .022, -.3, .3), dt * 4); g.z = ease(g.z, -inp.steer * .32, dt * 4);
  if (power) for (const s of [-1, 1]) { // fire trail from the back corners
    const c = Math.cos(v.heading), n = Math.sin(v.heading), x = s * v.fw.hw, z = v.fw.back; X.emitTrail(p.x + x * c + z * n, p.y + .5, p.z - x * n + z * c, 1);
  }
  // economy.js reads v.speed for speeding: there is no speed limit in the sky
  if (v.air) v.speed = clamp(v.fs, -v.max, v.max);
  return true;
}
function fall(v, dt, vy) {
  const p = v.pos, ox = p.x, oz = p.z, was = X.floorAt(ox, oz); v.vy = ease(v.vy, vy, dt * 4);
  // on top of a roof with no power left: roll off the edge instead of parking up there
  const onRoof = was > .5 && p.y >= was - .6 && p.y < was + .6; if (onRoof && vy < 0 && v.fs < 9) v.fs = ease(v.fs, 9, dt * 3);
  p.x += Math.sin(v.heading) * v.fs * dt; p.z += Math.cos(v.heading) * v.fs * dt;
  let fl = X.floorAt(p.x, p.z);
  if (fl > p.y + .6 && was <= p.y + .6) { p.x = ox; p.z = oz; v.fs *= -.3; fl = was; X.sfx.thud(); } // flew into the side of a building
  p.y += v.vy * dt; if (p.y - v.vy * dt >= fl - .6 && p.y < fl) { p.y = fl; v.vy = Math.max(0, v.vy); }
  if (X.fenceClamp(p, v.r)) X.fenceMsg();   // the same trash fence as everything else (game.js fenceClamp)
  if (p.y < 4 && X.collide(p, v.r * .8)) v.fs *= Math.pow(.2, dt);
  const w = p.y < 4 && X.deepWater ? X.deepWater(p) : null;   // over deep water: skim it and glide on to the shore
  if (w) {
    if (p.y < w.y + 1.2) { p.y = w.y + 1.2; if (v.vy < 0) v.vy = 0; }
    if (!(S.on && S.v === v)) { p.x += w.x * 8 * dt; p.z += w.z * 8 * dt; }
    if (!v.wet && v === X.P.vehicle) X.floatText('Too deep to land here! Gliding on to the shore');
    v.wet = true; return;
  }
  if (p.y <= .02 && v.vy <= 0) land(v);
}

export function update(dt, rdt) {
  if (!X) return; const cur = X.P.vehicle;
  if (S.on) { S.age += dt; S.left -= rdt; if (cur !== S.v) powerOff(); else if (S.left <= 0) { powerOff(); X.floatText('Out of fire! Gliding down'); } }
  else if (S.cool > 0) { S.cool -= rdt; if (S.cool <= 0) { S.cool = 0; if (cur && cur.kind === 'car') { X.floatText('Your car is ready to fly again (V)'); X.sfx.chime(); } } }
  for (const v of X.vehicles) { if (v.kind !== 'car') continue;
    if (v.air && v !== cur) { v.fs = ease(v.fs || 0, 0, dt); fall(v, dt, -Math.min(SINK, 2.5 + v.pos.y * 1.6)); if (v.air) v.speed = 0; else { v.speed = 0; } } // Phoenix bailed out: the empty car comes down alone
    if (!v.air && (v.g.rotation.x || v.g.rotation.z)) { const r = v.g.rotation; r.x = Math.abs(r.x) < .01 ? 0 : ease(r.x, 0, dt * 9); r.z = Math.abs(r.z) < .01 ? 0 : ease(r.z, 0, dt * 9); }
    poseWings(v, dt); }
}

// ---------------- HUD
export const speed = v => v.air ? v.fs : v.speed;
export function prompt(v, out, touch) {
  if (v.kind !== 'car') return out;
  const k = touch ? '<kbd>Fly</kbd>' : '<kbd>V</kbd>';
  if (S.on) return `<b>Flying ${Math.ceil(S.left)} s</b> · ` + (touch ? `Hold <kbd>Jump</kbd> to rise · ${k}Land` : `<kbd>Space</kbd>Rise · <kbd>C</kbd>Dive · <kbd>Shift</kbd>Blaze · ${k}Land`);
  if (v.air) return 'Gliding down…';
  return out + (S.cool > 0 ? ` · Flight ready in ${Math.ceil(S.cool)} s` : ` · ${k}Fly`);
}
