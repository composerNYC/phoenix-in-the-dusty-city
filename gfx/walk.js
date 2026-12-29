// gfx/walk.js — the scene has more than 5,000 things at its top level, and three.js walks all of them, and all their parts, three
// times a frame: for matrices, for the picture, for the shadows. This looks at each top-level thing once and decides:
//   matrices: a thing that has stood still for a while is only looked at every few frames (sooner when it is close, at once when
//             it appears, gets a new part or is flagged); a person, a vehicle or anything with moving parts, when it is off
//             screen, every third frame, and every second frame when it is a person farther
//             than 45 m or anything else farther than 120 m; a parked bike every third;
//   picture:  only things that can be on screen are handed to the renderer, and plain meshes go straight to the batches (feed); shadows: only things that can reach the shadow map.
// Nothing is removed from the scene: scene.children is swapped for the short list only while the renderer runs (use/restore).
// Lights, and parts with frustumCulled=false or with instances, are always handed over.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

let X = null, base = 0, tail = null, frame = 0, off = false, fresh = false, kids = null; const main = [], shade = [], fast = [], S = { visited: 0, main: 0, shade: 0, top: 0 };
// the thing whose parts are being updated right now: game.js fastUMW() sets `out` when a part has moved out of its sphere
export const cur = { root: null, x: 0, y: 0, z: 0, r2: 0, out: false };
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
// room: { on, hides(x, y, z, r), off(thing, x, y, z, r) }: Phoenix is indoors, and walls stand in front of this sphere (game.js, ROOM)
// ctx: { scene, camera, sun, room, umw(o): update a subtree's matrices, changes(): how many matrices have changed so far, cull: {px, sh}, mover(o): 2 a person, 1 a vehicle, 0 neither }
export function init(ctx) {
  X = ctx; const P = THREE.Object3D.prototype;
  // the scene's own list, also while the short one is in its place: a thing added or taken away during a draw must not get lost with it
  const whole = (f, o, a) => { if (o !== X.scene || !kids || o.children === kids) return f.apply(o, a); const c = o.children; o.children = kids; try { return f.apply(o, a); } finally { o.children = c; } };
  for (const k of ['add', 'attach']) { const f = P[k]; P[k] = function () { const r = whole(f, this, arguments); let q = this; if (q === X.scene) return r; while (q.parent && q.parent !== X.scene) q = q.parent; const w = q._w; if (w) { w.hot = frame + 30; w.still = 0; w.r = -1; w.leaf = null; w.no = 0; } return r; }; }
  { const f = P.remove; P.remove = function () { let q = this; if (q !== X.scene) { while (q.parent && q.parent !== X.scene) q = q.parent; if (q._w) q._w.leaf = null; } return whole(f, this, arguments); }; }
}
// A thing with many parts (an art car, a stage) is handed over as a list of just the parts that can cover a pixel from here, not as
// a tree to walk: every bolt, group and bone in between costs time. Parts too small now stay out until the camera has come 15 %
// nearer (or 4 m); the list is made again then, when a part is added, removed or moved, and every two seconds (moving things: twice a second).
function leaves(c, w, d, x, y, z) {
  const M = [], H = [], A = [], Z = [], PX = X.cull.px * .8, SH = X.cull.sh * .8, SM = X.cull.shMin * .8, cp = X.camera.position, slack = Math.max(4, d * .15); let n = 0, ok = true;
  const walk = (o, up) => {
    n++; const path = o === c ? up : [...up, o]; let m = null, h = null, a = null, f = null;
    for (const k of o.children) {
      if (k._batch || k._vfx) { ok = false; return; } if (k.isAudio) continue;
      if (k.name === 'shadowProxy') { n++; H.push([path, [k]]); continue; }   // game.js switches this one on only while the shadows are drawn
      if (k.isLight) { n++; (a || (a = [])).push(k); continue; }
      const draws = k.isMesh || k.isSprite || k.isPoints || k.isLine;
      if (k.children.length && (draws || k.isLOD || k.renderOrder !== 0) || k.isInstancedMesh || draws && !k.frustumCulled) { n++; (a || (a = [])).push(k); (h || (h = [])).push(k); continue; }   // whole, as it is
      if (k.isMesh && k.geometry) {
        n++; let b = k.boundingSphere; if (!b) { const g = k.geometry; if (!g.boundingSphere) { if (!g.attributes.position) continue; g.computeBoundingSphere(); } b = g.boundingSphere; }
        const r = b.radius * k.matrixWorld.getMaxScaleOnAxis(), q = Math.max(0, _v.copy(b.center).applyMatrix4(k.matrixWorld).distanceTo(cp) - slack * 1.2);
        if (!(r < q * PX)) { if (plain(k)) (f || (f = [])).push(k); else (m || (m = [])).push(k); } if (k.castShadow && !(r < q * SH || r < SM)) (h || (h = [])).push(k);
      } else if (draws) { n++; (m || (m = [])).push(k); }
      else { walk(k, path); if (!ok) return; }
    }
    if (m) M.push([path, m]); if (f) Z.push([path, f]); if (h) H.push([path, h]); if (a) A.push([path, a]);
  };
  if (c.isMesh || c.isSprite || c.isPoints || c.isLine || c.isLight || c.isLOD || c.isAudio || c._batch || c.renderOrder !== 0) ok = false; else walk(c, []);
  w.no = ok && n > 5 ? 0 : frame + 600; w.leaf = w.no ? null : { x: cp.x - x, y: cp.y - y, z: cp.z - z, s2: slack * slack, at: frame, n, main: M, shade: H, always: A, fast: Z }; return n;
}
const stale = (L, w, i, x, y, z) => { const a = x - L.x, b = y - L.y, e = z - L.z; return a * a + b * b + e * e > L.s2 || frame - L.at > (w.mover || w.dyn ? 30 : 120) + (i & 15); };
const plain = k => k.isMesh && !k.isSkinnedMesh && !k.isInstancedMesh && !k.children.length && k.frustumCulled && k.layers.mask === 1 && k.renderOrder === 0;
const shown = up => { for (let i = 0; i < up.length; i++) if (!up[i].visible) return false; return true; };
const spill = (G, L, n, all) => { for (let i = 0; i < G.length; i++) { const g = G[i]; if (g[0].length && !shown(g[0])) continue; const q = g[1]; for (let j = 0; j < q.length; j++) if (q[j].visible || all && q[j].name === 'shadowProxy') L[n++] = q[j]; } return n; };
// a sphere around everything in it, hidden parts included. For a person or vehicle: around its own position, with room to move
function measure(c, w) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, keep = false; const R = c.matrixWorld.elements;
  const walk = o => {
    { const e = o.matrixWorld.elements; x0 = Math.min(x0, e[12]); y0 = Math.min(y0, e[13]); z0 = Math.min(z0, e[14]); x1 = Math.max(x1, e[12]); y1 = Math.max(y1, e[13]); z1 = Math.max(z1, e[14]); }
    if (o.isLight || o._batch || o._vfx || o.isInstancedMesh || o.isAudio || (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.frustumCulled) keep = true; if (o._batch || o._vfx) return;
    if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
      let s = null; if (o.isSprite) { const e = o.matrixWorld.elements; s = { x: e[12], y: e[13], z: e[14], r: .71 * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6])) }; }
      else { let b = o.boundingSphere; if (!b) { const g = o.geometry; if (!g.attributes.position) return; if (!g.boundingSphere) g.computeBoundingSphere(); b = g.boundingSphere; } if (!isFinite(b.radius) || b.radius > 1e6) { keep = true; return; } _v.copy(b.center).applyMatrix4(o.matrixWorld); s = { x: _v.x, y: _v.y, z: _v.z, r: b.radius * o.matrixWorld.getMaxScaleOnAxis() }; }
      x0 = Math.min(x0, s.x - s.r); y0 = Math.min(y0, s.y - s.r); z0 = Math.min(z0, s.z - s.r); x1 = Math.max(x1, s.x + s.r); y1 = Math.max(y1, s.y + s.r); z1 = Math.max(z1, s.z + s.r);
    }
    for (const k of o.children) walk(k);
  };
  walk(c); w.keep = keep; w.when = frame; if (keep) { w.r = 1e9; w.reach = Math.hypot(Math.max(x1 - R[12], R[12] - x0), Math.max(y1 - R[13], R[13] - y0), Math.max(z1 - R[14], R[14] - z0)) + 2; return; }
  if (x1 < x0) { w.r = 0; w.x = R[12]; w.y = R[13]; w.z = R[14]; return; }
  if (w.mover || w.still < 12) { w.dyn = !w.mover; w.x = R[12]; w.y = R[13]; w.z = R[14]; w.r = Math.hypot(Math.max(x1 - R[12], R[12] - x0), Math.max(y1 - R[13], R[13] - y0), Math.max(z1 - R[14], R[14] - z0)) * 1.2 + 1; if (w.dyn && (w.r > 60 || w.r <= 1)) w.r = -2; return; }   // -2: spread too wide to guess about, always handed over
  w.dyn = false; w.x = (x0 + x1) / 2; w.y = (y0 + y1) / 2; w.z = (z0 + z1) / 2; w.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + .5;
}
// once per frame, before drawing: matrices, and the two lists
export function step() {
  frame++; const RM = X.room; kids = X.scene.children; if (off) { X.umwAll(); fresh = false; return; }
  const cam = X.camera, cp = cam.position, PX = X.cull.px, SH = X.cull.sh; cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const pl = _f.planes;
  const tp = X.sun.target.position; _d.copy(X.sun.position).sub(tp).normalize(); const box = X.sun.shadow.camera.right * 1.45 + 3;
  let nm = 0, ns = 0, nv = 0, nf = 0, room = 24, parts = 1500; const n = kids.length;   // measuring is spread out: at most 24 things a frame
  for (let i = 0; i < n; i++) {
    const c = kids[i]; if (!c.visible) continue; let w = c._w; if (!w) w = c._w = { f: -9, next: 0, still: 0, hot: 0, r: -1, x: 0, y: 0, z: 0, keep: false, mover: X.mover(c), dyn: false, when: 0, outs: 0, on: false, quiet: 0, leaf: null, no: 0, reach: 0 };
    const seen = w.f === frame - 1; w.f = frame; let look = !seen || frame >= w.next || c.matrixWorldNeedsUpdate || w.hot > frame;
    if (look) {
      nv++; const a = X.changes(), ball = (w.mover || w.dyn) && w.r > 0 && !w.keep; if (ball) { const e = c.matrixWorld.elements; cur.root = c; cur.x = e[12]; cur.y = e[13]; cur.z = e[14]; cur.r2 = w.r * w.r; cur.out = false; }
      X.umw(c); cur.root = null; const moved = X.changes() !== a; w.next = frame + 1; if (ball && cur.out) { w.r = ++w.outs > 6 ? -2 : -1; w.when = frame; }   // a part flew out: hand it over always, until it is measured again
      if (moved && !w.mover && !w.dyn) w.leaf = null;
      if (w.mover) { w.quiet = moved ? 0 : w.quiet + 1; if ((w.when ? frame - w.when > (w.r === -1 ? 20 : 240 + (i & 63)) : true) && room > 0) { room--; measure(c, w); } }
      else if (moved || !seen) { if (moved && !w.dyn && !w.keep && w.r !== -2) w.r = -1; w.still = 0; if (moved && room > 0 && (w.r === -1 ? frame - w.when > 20 : frame - w.when > 240 + (i & 63))) { room--; measure(c, w); } }
      else if (++w.still > 12) { if ((w.r < 0 || w.dyn) && room > 0) { room--; measure(c, w); } }
    }
    let x = w.x, y = w.y, z = w.z; if (w.mover || w.dyn) { if (c.matrixAutoUpdate) { const p = c.position; x = p.x; y = p.y; z = p.z; } else { const e = c.matrixWorld.elements; x = e[12]; y = e[13]; z = e[14]; } }
    if (w.r < 0 || w.keep) {
      const e = c.matrixWorld.elements, ex = cp.x - e[12], ey = cp.y - e[13], ez = cp.z - e[14], d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (w.keep && w.no <= frame && parts > 0 && c.children.length && (!w.leaf || stale(w.leaf, w, i, ex, ey, ez))) parts -= leaves(c, w, d, e[12], e[13], e[14]);
      if (w.keep && w.leaf) { nm = spill(w.leaf.always, main, nm, false); const R = w.reach * 1.2; let on = true, all = true; for (let k = 0; k < 6; k++) { const p = pl[k], q = p.normal, a = q.x * e[12] + q.y * e[13] + q.z * e[14] + p.constant; if (a < -R) { on = false; break; } if (a < R) all = false; } if (on && RM.on && RM.hides(e[12], e[13], e[14], R)) on = false; if (on) { nm = spill(w.leaf.main, main, nm, false); if (all) nf = spill(w.leaf.fast, fast, nf, false); else nm = spill(w.leaf.fast, main, nm, false); } ns = spill(w.leaf.shade, shade, ns, true); } else main[nm++] = shade[ns++] = c;
      if (w.keep && look) { if (w.still > 12) w.next = frame + 2 + (i & 1); else if (d - w.reach > 70) w.next = frame + (d - w.reach > 180 ? 4 : 2); } continue;
    }
    const r = w.r, dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), near = d - r;
    if (w.no <= frame && parts > 0 && c.children.length && (w.leaf ? stale(w.leaf, w, i, -dx, -dy, -dz) : r >= d * PX)) parts -= leaves(c, w, d, x, y, z); const F = w.leaf;
    let on = r >= d * PX, all = true; if (on) for (let k = 0; k < 6; k++) { const p = pl[k], q = p.normal, a = q.x * x + q.y * y + q.z * z + p.constant; if (a < -r) { on = false; break; } if (a < r) all = false; } if (on && RM.on && RM.off(c, x, y, z, r)) on = false; if (on) { if (F) { nm = spill(F.main, main, nm, false); if (all) nf = spill(F.fast, fast, nf, false); else nm = spill(F.fast, main, nm, false); if (F.always.length) nm = spill(F.always, main, nm, false); } else if (plain(c)) fast[nf++] = c; else main[nm++] = c; if (!look && !w.on && (w.mover || w.dyn)) { nv++; X.umw(c); w.next = frame + 1; } } w.on = on;   // just came into view: its parts are up to two frames old
    if (r >= d * SH) { const a = x - tp.x, b = y - tp.y, e = z - tp.z, h = a * _d.x + b * _d.y + e * _d.z; if (Math.sqrt(Math.max(0, a * a + b * b + e * e - h * h)) < box + r) { if (F) ns = spill(F.shade, shade, ns, true); else shade[ns++] = c; } }
    if (look && (near > 25 || r > 20 && !w.mover && !w.dyn)) { if (w.mover || w.dyn) { if (!on || w.quiet > 12) w.next = frame + (!on && near > 90 ? 6 : 3); else if (w.mover === 2 ? near > 45 : near > (w.mover ? 120 : 70)) w.next = frame + (!w.mover && near > 180 ? 3 : 2); } else if (w.still > 12) w.next = frame + (near > 150 ? 6 : 3) * (w.still > 60 && near > 40 ? 2 : 1) + (i & 1); }
  }
  main.length = nm; shade.length = ns; fast.length = nf; base = nm; tail = main[nm - 1]; fresh = true; S.visited = nv; S.main = nm; S.fast = nf; S.shade = ns; S.top = n;
}
// while the renderer runs. cam: the camera it draws with; another camera gets the whole scene
export function use(which, cam) { if (!fresh || off || cam !== X.camera) return; X.scene.children = which === 'shade' ? shade : main; }
// Right after the batches are emptied for this picture: every plain mesh that is on screen goes to its batch without the renderer
// having to look at it. What the batch does not take (push says true) is put on the renderer's list after all, before the last
// entry, which is the batches' own group and must stay last.
export function feed(cam, push) {
  if (!fresh || off || cam !== X.camera) return; const last = tail; let n = base - 1;
  for (let i = 0; i < fast.length; i++) { const o = fast[i]; if (o.visible && (o._fuse && o._fuse.on || push(o, false))) main[n++] = o; } main[n++] = last; main.length = n;
}
export function restore() { if (kids && X.scene.children !== kids) X.scene.children = kids; }
export function done() { restore(); fresh = false; }
export function bypass(v) { off = v; }
export const stats = () => Object.assign({}, S);
export const peek = () => main.slice();   // for test/gfx/lists.js
