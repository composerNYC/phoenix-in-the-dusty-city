// gfx/lamps.js — the few real lights of the game, shared out. A PointLight costs work in every pixel of the picture, near or far, lit or
// not, and three.js wants their number fixed. So nobody owns one: a fire, a lantern or a muzzle flash is a Lamp (used exactly like a
// THREE.PointLight: color, intensity, distance, decay, position, add it to anything), and each frame the lamps that matter most where
// Phoenix is get one of the SLOTS real lights. The shader stops at the last one in use (AIR.fxLampN): by day it does no lamp work at all.
// A lamp without a real light is still seen: citylights.js paints its pool on the ground (l.held: 0 no real light .. 1 it has one).
//   lamp(color, intensity, distance, decay)   a new lamp. ?look=old: a real PointLight, as before
//   init(scene)                               the real lights
//   update(focus, camera)                     once per frame, before the picture
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, AIR, q } from './look.js?v=7';

export const SLOTS = 6, all = new Set();
class Lamp extends THREE.Object3D {
  constructor(color, intensity, distance, decay) {
    super(); this.type = 'Lamp'; this.isLamp = true; this.color = new THREE.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay;
    this.at = new THREE.Vector3(); this.on = false; this.held = 0; this.score = 0; this.seen = -1; this.addEventListener('added', () => all.add(this)); this.addEventListener('removed', () => all.delete(this));
  }
  copy(o, deep) { super.copy(o, deep); this.color.copy(o.color); this.intensity = o.intensity; this.distance = o.distance; this.decay = o.decay; return this; }   // so a cloned group keeps its lamps
}
export const lamp = (color, intensity = 1, distance = 0, decay = 2) => OLD ? new THREE.PointLight(color, intensity, distance, decay) : new Lamp(color, intensity, distance, decay);

const real = [], list = [], holders = []; let root = null, turn = 0, then = 0; const FADE = .2;   // seconds a lamp takes to hand its real light on
export function init(scene) { if (OLD) return; root = scene; for (let i = 0; i < SLOTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 1, 2); l.name = 'real light ' + i; real.push(l); scene.add(l); } }
const lit = l => { let o = l; while (o) { if (!o.visible) return false; if (o === root) return true; o = o.parent; } return false; };
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();
export function update(focus, camera) {
  if (OLD || !root) return; const p = focus || camera.position, most = Math.min(SLOTS, q().lights), now = performance.now(), dt = Math.min(.1, (now - then) / 1000); then = now; list.length = 0; turn++;
  camera.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const l of all) {
    l.on = l.intensity > .02 && lit(l); if (!l.on) continue;
    if (l.parent === root) l.at.copy(l.position); else { l.updateWorldMatrix(true, false); l.at.setFromMatrixPosition(l.matrixWorld); }
    const d = l.at.distanceTo(p); if (l.distance > 0) { if (d > l.distance + 60) continue; _s.center.copy(l.at); _s.radius = l.distance; if (!_f.intersectsSphere(_s)) continue; }   // lights nothing on screen
    l.score = l.intensity / Math.pow(Math.max(d, 1.5), l.decay); if (l.score <= .004) continue;
    l.fresh = l.seen !== turn - 1; l.seen = turn; list.push(l);   // fresh: it was not in the picture (or not lit) a frame ago, so nobody sees it start
    l.rank = l.score * (l.held > 0 ? 1.25 : 1);   // who has a light keeps it until another is clearly stronger
  }
  list.sort((a, b) => b.rank - a.rank); const n = Math.min(most, list.length); for (let i = 0; i < list.length; i++) list[i].wins = i < n;
  // who has a real light and is outdone fades out first and only then gives it away; out of the picture or switched off, it goes at once
  let k = 0; for (const l of holders) { if (l.seen === turn && all.has(l)) l.held = l.wins ? Math.min(1, l.held + dt / FADE) : l.held - dt / FADE; else l.held = 0; if (l.held > 0) holders[k++] = l; else l.held = 0; }
  holders.length = k;
  for (let i = 0; i < n && holders.length < most; i++) { const l = list[i]; if (l.held > 0) continue; l.held = l.fresh ? 1 : Math.max(.01, Math.min(1, dt / FADE)); holders.push(l); }
  for (let i = 0; i < SLOTS; i++) {
    const r = real[i], l = holders[i]; if (!l) { r.intensity = 0; continue; }
    r.position.copy(l.at); r.updateMatrix(); r.matrixWorld.copy(r.matrix);   // at once: the frame's matrices are made before this, and a strong light in the place of the lamp before it is a flash of one picture
    r.color.copy(l.color); r.intensity = l.intensity * l.held * l.held * (3 - 2 * l.held); r.distance = l.distance; r.decay = l.decay;
  }
  AIR.fxLampN.value = holders.length;
}
export const stats = () => ({ lamps: all.size, on: list.length, real: AIR.fxLampN.value });
