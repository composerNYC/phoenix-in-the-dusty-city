// gfx/lightfield.js — at night every lamp, neon sign, bulb string, lit tent, stage, fire and art car owns a pool of its colour.
// A real light costs work in every pixel of the picture, so the game can afford five. Here the light that reaches the playa is
// painted from above into two small pictures instead: the far one covers the whole world (each street's colour), the near one the
// 192 m round the camera (crisp pools). Every material reads them where it stands (gfx/shade.js, fxPool): one read, however many lamps.
//   add(x, z, color, radius, power)   a light that stays. power: how bright white ground gets in the middle (.05 faint .. 1 stage)
//   harvest(mesh)                     the same, taken from a glowing mesh (surface.js calls it for all of the baked city)
//   move(fn)                          fn(put) runs at each redraw and calls put(x, z, r, g, b, radius, power) for whatever moves
//   mute(k)                           1 outdoors .. 0 inside a place with its own light
//   update(...)                       once per frame, before the picture is drawn
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { AIR, OLD, q } from './look.js?v=3';

const WORLD = 3700, WIN = 192, CELL = 48, SNAP = 8;
const S = [], cells = new Map(), merge = new Map(), movers = [], _c = new THREE.Color(), _s = new THREE.Vector3();
let R = null, near = null, far = null, scene = null, cam = null, mesh = null, geo = null, cap = 0, n = 0, dirty = true, farAt = -1e9, last = 0, wx = 1e9, wz = 1e9, muted = 1, drew = 0;
const ck = (x, z) => (Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500;
const hue = (r, g, b) => (r > g ? r > b ? g > b * 1.4 ? 0 : 1 : 2 : g > b ? r > b * 1.4 ? 0 : 3 : 4);
export function add(x, z, color, radius, power) {
  if (OLD || !(power > .004) || !isFinite(x + z + radius)) return null; _c.set(color); const m = Math.max(_c.r, _c.g, _c.b); if (m <= .001) return null; const r = _c.r / m, g = _c.g / m, b = _c.b / m;
  // a gate made of twenty neon tubes is one light
  const key = Math.round(x / 3) + ',' + Math.round(z / 3) + ',' + hue(r, g, b), old = merge.get(key); if (old) { old.p = Math.min(.85, Math.hypot(old.p, power)); old.rad = Math.max(old.rad, radius); dirty = true; return old; }
  const o = { x, z, r, g, b, rad: radius, p: power }; S.push(o); merge.set(key, o); const k = ck(x, z); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(o); dirty = true; return o;
}
// a glowing mesh: a pool as wide as the thing is big and hangs high
export function harvest(o) {
  const m = o.material; if (OLD || !m || Array.isArray(m) || !m.emissive) return; const k = m.userData.k, e = m.emissive; if (k == null && !(m.emissiveIntensity > .3 && e.r + e.g + e.b > .3)) return; if (m.vertexColors) { if (k != null) spread(o, k); return; }
  const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); _s.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); const s = Math.min(7, g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis()), h = Math.max(0, _s.y); if (h > 45) return;
  add(_s.x, _s.z, e, 3 + s * 1.7 + h * .75, Math.min(.75, (.16 + s * .13) * Math.min(1.2, k == null ? .7 : k)) / (1 + h * h / 90));
}
// many glowing parts in one mesh, coloured per corner: a pool for every 4 m of it
function spread(o, k) {
  const g = o.geometry, P = g.attributes.position, C = g.attributes.color; if (!P || !C || !P.count || !P.array || !P.array.length) return; const by = new Map(), st = Math.max(1, Math.floor(P.count / 6000));
  for (let i = 0; i < P.count; i += st) { const r = C.getX(i), gg = C.getY(i), b = C.getZ(i); if (Math.max(r, gg, b) < .12) continue; _s.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const key = Math.round(_s.x / 4) + ',' + Math.round(_s.z / 4) + ',' + hue(r, gg, b); let a = by.get(key); if (!a) by.set(key, a = [0, 0, 0, 0, 0, 0, 0]); a[0]++; a[1] += _s.x; a[2] += _s.y; a[3] += _s.z; a[4] += r; a[5] += gg; a[6] += b; }
  for (const a of by.values()) { const n = a[0], h = Math.max(0, a[2] / n); if (h > 45) continue; add(a[1] / n, a[3] / n, _c.setRGB(a[4] / n, a[5] / n, a[6] / n).clone(), 5.5 + h * .75, .26 * Math.min(1.2, k) / (1 + h * h / 90)); }
}
export const move = f => movers.push(f), mute = k => { muted = k; };

function init(renderer) {
  R = renderer; const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  far = new THREE.WebGLRenderTarget(1024, 1024, opt); far.texture.name = 'light field, far'; AIR.fxLFf.value = far.texture; AIR.fxLFw.value.w = 1 / WORLD;
  geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); room(1024);
  const m = new THREE.ShaderMaterial({
    uniforms: { win: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fog: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: 'attribute vec4 iAt;attribute vec4 iCol;uniform vec4 win;varying vec2 vP;varying vec3 vC;void main(){vP=position.xy;float r=max(iAt.z,win.w);vC=iCol.rgb*iCol.a*(iAt.z/r);gl_Position=vec4((iAt.xy+position.xy*r-win.xy)*win.z*2.,0.,1.);}',
    // a warm heart and a long soft skirt
    fragmentShader: 'varying vec2 vP;varying vec3 vC;void main(){float f=max(1.-dot(vP,vP),0.);f*=f;gl_FragColor=vec4(vC*(f*.55+f*f*f*.75),1.);}' });
  mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; m.userData.fxWrapped = true; m.onBeforeCompile = () => { }; scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; scene.add(mesh); cam = new THREE.Camera();
}
function room(c) { cap = c; for (const [k, w] of [['iAt', 4], ['iCol', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(c * w), w); a.setUsage(THREE.DynamicDrawUsage); const o = geo.attributes[k]; if (o) a.array.set(o.array); geo.setAttribute(k, a); } geo._maxInstanceCount = undefined; }
function put(x, z, r, g, b, rad, p) { if (!(p > .002)) return; if (n >= cap) { room(cap * 2); geo.dispose(); } const i = n++ * 4, A = geo.attributes.iAt.array, C = geo.attributes.iCol.array; A[i] = x; A[i + 1] = z; A[i + 2] = rad; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = p; }
function paint(target, x, z, size, least) {
  geo.instanceCount = n; for (const k of ['iAt', 'iCol']) { const a = geo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } mesh.material.uniforms.win.value.set(x, z, 1 / size, least);
  const t = R.getRenderTarget(), a = R.autoClear, s = R.shadowMap.autoUpdate; R.autoClear = true; R.shadowMap.autoUpdate = false; R.setRenderTarget(target); R.render(scene, cam); R.setRenderTarget(t); R.autoClear = a; R.shadowMap.autoUpdate = s; drew++;
}
// strength: 0 by day .. 1 at night
export function update(renderer, camera, strength, now) {
  if (OLD) return; const Q = q(), k = AIR.fxLFk.value, on = strength * muted; if (on <= .003 || !Q.light) { k.set(0, 0, 0); return; } if (!R) init(renderer);
  k.set(on, Q.fogReads ? .85 * strength : 0, Q.fogReads ? .11 * strength : 0);
  if (dirty && now - farAt > 4000) { farAt = now; dirty = false; n = 0; for (const o of S) put(o.x, o.z, o.r, o.g, o.b, o.rad * 1.25, o.p * .8); paint(far, 0, 0, WORLD, 5.5); }
  if (Q.light < 2) { AIR.fxLFw.value.set(1e6, 1e6, 1 / WIN, 1 / WORLD); return; }
  const size = Q.light > 2 ? 1024 : 512; if (!near || near.width !== size) { if (near) near.dispose(); near = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); near.texture.name = 'light field, near'; AIR.fxLFn.value = near.texture; wx = 1e9; }
  const e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, cx = Math.round((camera.position.x - e[8] / l * 34) / SNAP) * SNAP, cz = Math.round((camera.position.z - e[10] / l * 34) / SNAP) * SNAP, jump = Math.abs(cx - wx) + Math.abs(cz - wz);
  if (now - last < (jump > 60 ? 0 : 1000 / Q.lightHz)) return; last = now; wx = cx; wz = cz; n = 0; const H = WIN / 2 + 26;
  for (let x = Math.floor((cx - H) / CELL); x <= Math.floor((cx + H) / CELL); x++) for (let z = Math.floor((cz - H) / CELL); z <= Math.floor((cz + H) / CELL); z++) { const L = cells.get((x + 500) * 1000 + z + 500); if (L) for (const o of L) if (Math.abs(o.x - cx) < WIN / 2 + o.rad && Math.abs(o.z - cz) < WIN / 2 + o.rad) put(o.x, o.z, o.r, o.g, o.b, o.rad, o.p); }
  for (const f of movers) f(put, cx, cz); paint(near, cx, cz, WIN, .4); AIR.fxLFw.value.set(cx, cz, 1 / WIN, 1 / WORLD);
}
export const stats = () => ({ lights: S.length, near: n, redraws: drew });
