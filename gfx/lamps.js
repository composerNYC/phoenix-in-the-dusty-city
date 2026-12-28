// gfx/lamps.js — the few real lights of the game, shared out. A PointLight costs work in every pixel of the picture, near or far, lit or
// not, and three.js wants their number fixed. So nobody owns one: a fire, a lantern or a muzzle flash is a Lamp (used exactly like a
// THREE.PointLight: color, intensity, distance, decay, position, add it to anything), and each frame the lamps that matter most where
// Phoenix is get one of the SLOTS real lights. The shader stops at the last one in use (AIR.fxLampN): by day it does no lamp work at all.
// A lamp without a real light is still seen: citylights.js paints its pool on the ground (l.held: 0 no real light .. 1 it has one).
//   lamp(color, intensity, distance, decay)   a new lamp. ?look=old: a real PointLight, as before
//   init(scene)                               the real lights
//   update(focus, camera)                     once per frame, before the picture
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, AIR, q } from './look.js?v=3';

export const SLOTS = 6, all = new Set();
class Lamp extends THREE.Object3D {
  constructor(color, intensity, distance, decay) {
    super(); this.type = 'Lamp'; this.isLamp = true; this.color = new THREE.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay;
    this.at = new THREE.Vector3(); this.on = false; this.held = 0; this.score = 0; this.addEventListener('added', () => all.add(this)); this.addEventListener('removed', () => all.delete(this));
  }
}
export const lamp = (color, intensity = 1, distance = 0, decay = 2) => OLD ? new THREE.PointLight(color, intensity, distance, decay) : new Lamp(color, intensity, distance, decay);

const real = [], list = []; let root = null;
export function init(scene) { if (OLD) return; root = scene; for (let i = 0; i < SLOTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 1, 2); l.name = 'real light ' + i; real.push(l); scene.add(l); } }
const lit = l => { let o = l; while (o) { if (!o.visible) return false; if (o === root) return true; o = o.parent; } return false; };
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();
export function update(focus, camera) {
  if (OLD || !root) return; const p = focus || camera.position, most = Math.min(SLOTS, q().lights); list.length = 0;
  camera.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const l of all) {
    l.held = 0; l.on = l.intensity > .02 && lit(l); if (!l.on) continue;
    if (l.parent === root) l.at.copy(l.position); else { l.updateWorldMatrix(true, false); l.at.setFromMatrixPosition(l.matrixWorld); }
    const d = l.at.distanceTo(p); if (l.distance > 0) { if (d > l.distance + 60) continue; _s.center.copy(l.at); _s.radius = l.distance; if (!_f.intersectsSphere(_s)) continue; }   // lights nothing on screen
    l.score = l.intensity / Math.pow(Math.max(d, 1.5), l.decay); if (l.score > .004) list.push(l);
  }
  list.sort((a, b) => b.score - a.score); const n = Math.min(most, list.length), next = list.length > n ? list[n].score : 0;
  for (let i = 0; i < SLOTS; i++) {
    const r = real[i], l = i < n ? list[i] : null; if (!l) { r.intensity = 0; continue; }
    let k = next > 0 ? Math.min(1, (l.score / next - 1) / .6) : 1; k = k * k * (3 - 2 * k);   // the last one fades out before another takes its place
    r.position.copy(l.at); r.color.copy(l.color); r.intensity = l.intensity * k; r.distance = l.distance; r.decay = l.decay; l.held = k;
  }
  AIR.fxLampN.value = n;
}
export const stats = () => ({ lamps: all.size, on: list.length, real: AIR.fxLampN.value });
