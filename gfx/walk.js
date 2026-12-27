// gfx/walk.js — the scene has more than 5,000 things at its top level, and three.js walks all of them, and all their parts, three
// times a frame: for matrices, for the picture, for the shadows. This looks at each top-level thing once and decides:
//   matrices: a thing that has stood still for a while is only looked at every few frames (sooner when it is close, at once when
//             it appears, gets a new part or is flagged); a person, a vehicle or anything with moving parts, when it is off
//             screen, every third frame, and a person farther than 45 m every second frame;
//   picture:  only things that can be on screen are handed to the renderer; shadows: only things that can reach the shadow map.
// Nothing is removed from the scene: scene.children is swapped for the short list only while the renderer runs (use/restore).
// Things with lights, with frustumCulled=false or with instances are always handed over.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

let X = null, frame = 0, off = false, fresh = false, kids = null; const main = [], shade = [], S = { visited: 0, main: 0, shade: 0, top: 0 };
// the thing whose parts are being updated right now: game.js fastUMW() sets `out` when a part has moved out of its sphere
export const cur = { root: null, x: 0, y: 0, z: 0, r2: 0, out: false };
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
// ctx: { scene, camera, sun, umw(o): update a subtree's matrices, changes(): how many matrices have changed so far, cull: {px, sh}, mover(o): 2 a person, 1 a vehicle, 0 neither }
export function init(ctx) {
  X = ctx; const P = THREE.Object3D.prototype;
  for (const k of ['add', 'attach']) { const f = P[k]; P[k] = function () { const r = f.apply(this, arguments); let q = this; if (q === X.scene) return r; while (q.parent && q.parent !== X.scene) q = q.parent; const w = q._w; if (w) { w.hot = frame + 30; w.still = 0; w.r = -1; } return r; }; }
}
// a sphere around everything in it, hidden parts included. For a person or vehicle: around its own position, with room to move
function measure(c, w) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, keep = false; const R = c.matrixWorld.elements;
  const walk = o => {
    { const e = o.matrixWorld.elements; x0 = Math.min(x0, e[12]); y0 = Math.min(y0, e[13]); z0 = Math.min(z0, e[14]); x1 = Math.max(x1, e[12]); y1 = Math.max(y1, e[13]); z1 = Math.max(z1, e[14]); }
    if (o.isLight || o._batch || o._vfx || o.isInstancedMesh || o.isAudio || (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.frustumCulled) keep = true; if (keep) return;
    if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
      let s = null; if (o.isSprite) { const e = o.matrixWorld.elements; s = { x: e[12], y: e[13], z: e[14], r: .71 * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6])) }; }
      else { let b = o.boundingSphere; if (!b) { const g = o.geometry; if (!g.attributes.position) return; if (!g.boundingSphere) g.computeBoundingSphere(); b = g.boundingSphere; } if (!isFinite(b.radius)) { keep = true; return; } _v.copy(b.center).applyMatrix4(o.matrixWorld); s = { x: _v.x, y: _v.y, z: _v.z, r: b.radius * o.matrixWorld.getMaxScaleOnAxis() }; }
      x0 = Math.min(x0, s.x - s.r); y0 = Math.min(y0, s.y - s.r); z0 = Math.min(z0, s.z - s.r); x1 = Math.max(x1, s.x + s.r); y1 = Math.max(y1, s.y + s.r); z1 = Math.max(z1, s.z + s.r);
    }
    for (const k of o.children) walk(k);
  };
  walk(c); w.keep = keep; w.when = frame; if (keep) { w.r = 1e9; return; }
  if (x1 < x0) { w.r = 0; w.x = R[12]; w.y = R[13]; w.z = R[14]; return; }
  if (w.mover || w.still < 12) { w.dyn = !w.mover; w.x = R[12]; w.y = R[13]; w.z = R[14]; w.r = Math.hypot(Math.max(x1 - R[12], R[12] - x0), Math.max(y1 - R[13], R[13] - y0), Math.max(z1 - R[14], R[14] - z0)) * 1.2 + 1; if (w.dyn && (w.r > 60 || w.r <= 1)) w.r = -2; return; }   // -2: spread too wide to guess about, always handed over
  w.dyn = false; w.x = (x0 + x1) / 2; w.y = (y0 + y1) / 2; w.z = (z0 + z1) / 2; w.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + .5;
}
// once per frame, before drawing: matrices, and the two lists
export function step() {
  frame++; kids = X.scene.children; if (off) { X.umwAll(); fresh = false; return; }
  const cam = X.camera, cp = cam.position, PX = X.cull.px, SH = X.cull.sh; cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const pl = _f.planes;
  const tp = X.sun.target.position; _d.copy(X.sun.position).sub(tp).normalize(); const box = X.sun.shadow.camera.right * 1.45 + 3;
  let nm = 0, ns = 0, nv = 0, room = 24; const n = kids.length;   // measuring is spread out: at most 24 things a frame
  for (let i = 0; i < n; i++) {
    const c = kids[i]; if (!c.visible) continue; let w = c._w; if (!w) w = c._w = { f: -9, next: 0, still: 0, hot: 0, r: -1, x: 0, y: 0, z: 0, keep: false, mover: X.mover(c), dyn: false, when: 0, outs: 0, on: false };
    const seen = w.f === frame - 1; w.f = frame; let look = !seen || frame >= w.next || c.matrixWorldNeedsUpdate || w.hot > frame;
    if (look) {
      nv++; const a = X.changes(), ball = (w.mover || w.dyn) && w.r > 0 && !w.keep; if (ball) { const e = c.matrixWorld.elements; cur.root = c; cur.x = e[12]; cur.y = e[13]; cur.z = e[14]; cur.r2 = w.r * w.r; cur.out = false; }
      X.umw(c); cur.root = null; const moved = X.changes() !== a; w.next = frame + 1; if (ball && cur.out) { w.r = ++w.outs > 6 ? -2 : -1; w.when = frame; }   // a part flew out: hand it over always, until it is measured again
      if (w.mover) { if ((w.when ? frame - w.when > (w.r === -1 ? 20 : 240 + (i & 63)) : true) && room > 0) { room--; measure(c, w); } }
      else if (moved || !seen) { if (moved && !w.dyn && w.r !== -2) w.r = -1; w.still = 0; if (moved && room > 0 && (w.r === -1 ? frame - w.when > 20 : frame - w.when > 240 + (i & 63))) { room--; measure(c, w); } }
      else if (++w.still > 12) { if ((w.r < 0 || w.dyn) && room > 0) { room--; measure(c, w); } }
    }
    let x = w.x, y = w.y, z = w.z; if (w.mover || w.dyn) { if (c.matrixAutoUpdate) { const p = c.position; x = p.x; y = p.y; z = p.z; } else { const e = c.matrixWorld.elements; x = e[12]; y = e[13]; z = e[14]; } }
    if (w.r < 0 || w.keep) { main[nm++] = shade[ns++] = c; if (w.keep && w.still > 12 && look) w.next = frame + 2 + (i & 1); continue; }
    const r = w.r, dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), near = d - r;
    let on = r >= d * PX; if (on) for (let k = 0; k < 6; k++) { const p = pl[k], q = p.normal; if (q.x * x + q.y * y + q.z * z + p.constant < -r) { on = false; break; } } if (on) { main[nm++] = c; if (!look && !w.on && (w.mover || w.dyn)) { nv++; X.umw(c); w.next = frame + 1; } } w.on = on;   // just came into view: its parts are up to two frames old
    if (r >= d * SH) { const a = x - tp.x, b = y - tp.y, e = z - tp.z, h = a * _d.x + b * _d.y + e * _d.z; if (Math.sqrt(Math.max(0, a * a + b * b + e * e - h * h)) < box + r) shade[ns++] = c; }
    if (look && (near > 25 || r > 20 && !w.mover && !w.dyn)) { if (w.mover || w.dyn) { if (!on) w.next = frame + 3; else if (w.mover === 2 && near > 45) w.next = frame + 2; } else if (w.still > 12) w.next = frame + (near > 150 ? 6 : 3) + (i & 1); }
  }
  main.length = nm; shade.length = ns; fresh = true; S.visited = nv; S.main = nm; S.shade = ns; S.top = n;
}
// while the renderer runs. cam: the camera it draws with; another camera gets the whole scene
export function use(which, cam) { if (!fresh || off || cam !== X.camera) return; X.scene.children = which === 'shade' ? shade : main; }
export function restore() { if (kids && X.scene.children !== kids) X.scene.children = kids; }
export function done() { restore(); fresh = false; }
export function bypass(v) { off = v; }
export const stats = () => Object.assign({}, S);
