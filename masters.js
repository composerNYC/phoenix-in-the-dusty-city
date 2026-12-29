// masters.js — the sculpture gardens of "Phoenix in the Dusty City": two after Monet and Van Gogh, two of our own
// (THE MIRROR CANYON and THE CLOCKWORK ORCHARD; their piece ids and artist keys are old and stay, saves use them)
// Every builder returns { g, obs, update(dt, t, ctx), height, title } (+ extras). g origin = ground centre, facing +Z.
// Paintings become walkable 3D through procedural CanvasTextures: see paintTexture().
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as K from './artkit.js?v=7';

const TAU = Math.PI * 2, PI = Math.PI;

// ============================================================ api / materials
let API = null;
function makeGlowMap() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function defaultApi() {
  const cache = {};
  return {
    mat(c, o) { const k = c + '|' + (o ? JSON.stringify(o) : ''); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85, metalness: 0 }, o || {}))); },
    neon(c, k) { k = k || 1; const key = 'N' + c + '|' + k; if (!cache[key]) { const col = new THREE.Color(c); const m = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(.25), emissive: col, emissiveIntensity: k, roughness: .35 }); m.userData.k = k; cache[key] = m; } return cache[key]; },
    glowMap: makeGlowMap(),
  };
}
const A = () => API || (API = defaultApi());
export function initMasters(api) { const d = defaultApi(); API = Object.assign(d, api || {}); if (!API.glowMap) API.glowMap = d.glowMap; K.initKit(API); }
const mat = (c, o) => A().mat(c, o);
const neon = (c, k) => A().neon(c, k);

// ============================================================ small utils
let _seed = 8675309;
function rnd() { _seed |= 0; _seed = _seed + 0x6D2B79F5 | 0; let t = Math.imul(_seed ^ _seed >>> 15, 1 | _seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function prng(seed) { let s = (seed * 2654435761) | 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = (a, b) => a + rnd() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, u) => a + (b - a) * u;
const NOCTX = { night: 0, playerPos: null };

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _o3 = new THREE.Object3D();
const _UP = new THREE.Vector3(0, 1, 0);

function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function M(geo, m, sx = 1, sy = sx, sz = sx, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o;
}
function placeSeg(o, a, b, r) {
  _v1.subVectors(b, a); const len = _v1.length() || 1e-4;
  o.position.addVectors(a, b).multiplyScalar(.5); _v1.multiplyScalar(1 / len);
  o.quaternion.setFromUnitVectors(_UP, _v1); o.scale.set(r, len, r);
}
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function mtx(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
function segMtx(a, b, r) { const d = new THREE.Vector3().subVectors(b, a); const len = d.length(); return new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(_UP, d.normalize()), new THREE.Vector3(r, len, r)); }
const V3 = (p) => p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]);
// merge [geometry, matrix?] pairs -> one non-indexed geometry (position+normal(+uv)(+color))
function mergeGeo(parts) {
  let n = 0; const list = [];
  for (const [geo, m] of parts) { const gg = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) gg.applyMatrix4(m); list.push(gg); n += gg.attributes.position.count; }
  const hasUv = list.every(gg => gg.attributes.uv), hasCol = list.every(gg => gg.attributes.color);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = hasUv ? new Float32Array(n * 2) : null, col = hasCol ? new Float32Array(n * 3) : null; let o = 0;
  for (const gg of list) { pos.set(gg.attributes.position.array, o * 3); nor.set(gg.attributes.normal.array, o * 3); if (uv) uv.set(gg.attributes.uv.array, o * 2); if (col) col.set(gg.attributes.color.array, o * 3); o += gg.attributes.position.count; gg.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere(); return out;
}
// batch sibling meshes sharing a material into one mesh (per parent). userData.keep / meshes with children are left alone.
function mergeStatic(root) {
  const nodes = []; root.traverse(o => { if (!o.isMesh && !o.isSprite) nodes.push(o); });
  for (const node of nodes) {
    const by = new Map();
    for (const c of node.children) if (c.isMesh && !c.isInstancedMesh && !c.userData.keep && !c.children.length) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
    for (const [m, list] of by) {
      if (list.length < 2) continue;
      const mesh = new THREE.Mesh(mergeGeo(list.map(c => { c.updateMatrix(); return [c.geometry, c.matrix]; })), m);
      mesh.castShadow = list.some(c => c.castShadow); mesh.receiveShadow = true; mesh.renderOrder = list[0].renderOrder;
      for (const c of list) node.remove(c); node.add(mesh);
    }
  }
  return root;
}
const keep = (o) => { o.userData.keep = true; return o; };
const noShadow = (o) => { o.castShadow = false; return o; };
function taperTube(pts, rFn, tubSeg = 16, radSeg = 7, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3), closed);
  const geo = new THREE.TubeGeometry(curve, tubSeg, 1, radSeg, closed);
  const pos = geo.attributes.position, P = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i <= tubSeg; i++) {
    const t = i / tubSeg; curve.getPointAt(t, P); const r = rFn(t);
    for (let j = 0; j <= radSeg; j++) { const k = i * (radSeg + 1) + j; V.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P); pos.setXYZ(k, V.x, V.y, V.z); }
  }
  geo.computeVertexNormals(); geo.userData.curve = curve; return geo;
}
const lin = (a, b, p = 1) => (t) => a + (b - a) * Math.pow(t, p);
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
// flat extruded 2D shape (points [[x,y],...]) of given depth, centred on z=0
function slab(pts, depth = .3, bevel = 0) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -depth / 2); return g;
}
// ellipse points
function ell(cx, cy, rx, ry, n = 14, a0 = 0) { const p = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; }
// grow polygon about centroid (cheap outline offset for mostly-convex shapes)
function grow(pts, d) { let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length; return pts.map(([x, y]) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * d, y + dy / l * d]; }); }
function makeGlowSprite(color, scale) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: A().glowMap, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(scale); return s; }
// textured material that can glow (emissiveMap = its own map) at night; updated through glowList
function paintMat(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? .8, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, alphaTest: o.alphaTest ?? 0, depthWrite: o.transparent ? false : true, vertexColors: !!o.vc });
  if (o.color != null) m.color.set(o.color);
  if (o.glow) { m.emissive.set(o.glowColor ?? 0xffffff); m.emissiveMap = o.emMap || tex; m.userData.g0 = o.glow[0]; m.userData.g1 = o.glow[1]; m.emissiveIntensity = o.glow[0]; }
  return m;
}
function glowUpd(list, night) { for (let i = 0; i < list.length; i++) { const m = list[i]; m.emissiveIntensity = m.userData.g0 + (m.userData.g1 - m.userData.g0) * night; } }
function sprUpd(list, night, t, base = .55) { for (let i = 0; i < list.length; i++) { const s = list[i]; s.material.opacity = night * base * (.8 + .2 * Math.sin(t * 2.3 + i * 1.7)); } }

// ============================================================ shared geometry
const G = {
  sph: new THREE.SphereGeometry(1, 14, 10),
  sphLo: new THREE.SphereGeometry(1, 8, 6),
  hemi: new THREE.SphereGeometry(1, 14, 6, 0, TAU, 0, PI / 2),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  cylLo: new THREE.CylinderGeometry(1, 1, 1, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 10),
  coneLo: new THREE.ConeGeometry(1, 1, 5),
  disc: new THREE.CylinderGeometry(1, 1, 1, 28),
  torus: new THREE.TorusGeometry(1, .12, 6, 28),
  oct: new THREE.OctahedronGeometry(1, 0),
  ico: new THREE.IcosahedronGeometry(1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  circ: new THREE.CircleGeometry(1, 32),
};

// ============================================================ painterly textures
// Exported styles: 'vangogh' | 'monet'.
// Extra internal variants (also accepted): vg: 'cypress','wheat','storm','sunbg','skin','coat','beard','straw','cobble','cafewall','seeds','vase'
// monet: 'water','haystack','haystack2','meadow','dress','parasol','bridge'
const TX = {};
const VG_PAL = {
  vangogh: { bg: '#1a2f6e', a: ['#1d3c8f', '#2a56b5', '#3f72c9', '#6f9ad8', '#a9c6e8', '#14286a', '#4b86c4'], b: ['#f4d23a', '#f7e27a', '#fff3b0', '#e8b52a', '#cfe3f0'], dir: 0, vort: 5, swirl: 1.3 },
  cypress: { bg: '#0d1a10', a: ['#1f3d1e', '#2e5a2a', '#43703a', '#0c160d', '#5d7d3a', '#1a2a3a', '#26462c'], b: ['#6f8f3a', '#1e3348'], dir: -PI / 2, vort: 6, swirl: 1.6 },
  wheat: { bg: '#c9952e', a: ['#e3b53a', '#f0cc55', '#c9902a', '#f6e08a', '#a8761d', '#d9a540'], b: ['#7a8a3a', '#e0732a'], dir: -PI / 2.4, vort: 3, swirl: .7 },
  storm: { bg: '#0f1d4a', a: ['#0e1c4a', '#1d3a8a', '#2c55a8', '#08102a', '#3a6ac0', '#1a2f6a'], b: ['#5f8fd0', '#e8eef8'], dir: 0, vort: 6, swirl: 1.4 },
  sunbg: { bg: '#e2bd45', a: ['#e9c547', '#f2d566', '#d9ad2f', '#f7e39a', '#e6b83a'], b: ['#f0a830', '#c8d26a'], dir: -PI / 2, vort: 2, swirl: .4 },
  skin: { bg: '#c99863', a: ['#d9a66c', '#c48a52', '#8fa36a', '#e6c08a', '#b8783e', '#a3b07a'], b: ['#e8c89a', '#9a5f30'], dir: -PI / 2, vort: 2, swirl: .5 },
  coat: { bg: '#2a4878', a: ['#2b4f8a', '#3d6aa6', '#6b8fb9', '#24406e', '#4f7d6a', '#1c3360'], b: ['#8fb0d0', '#3f7a7a'], dir: -PI / 2.2, vort: 3, swirl: .6 },
  beard: { bg: '#c0601e', a: ['#d2691e', '#e8873a', '#b5501a', '#f0a050', '#c8781e'], b: ['#f6c070', '#8a3a12'], dir: PI / 2, vort: 1, swirl: .3 },
  straw: { bg: '#d8bb62', a: ['#e8cf7a', '#d4b04f', '#f3e2a3', '#b8913a', '#e0c060'], b: ['#9a7a2a'], dir: 0, vort: 0, swirl: 0 },
  cobble: { bg: '#8a6a52', a: ['#c9874a', '#a8693a', '#e0a860', '#6a5a8a', '#4f6a9a', '#b07a50'], b: ['#e8c890'], dir: 0, vort: 4, swirl: .8 },
  cafewall: { bg: '#e8a83a', a: ['#f0b43a', '#e89a2a', '#f6d26a', '#d07a20', '#f8e090'], b: ['#e06a20'], dir: -PI / 2, vort: 2, swirl: .5 },
  seeds: { bg: '#4a2c14', a: ['#5a3818', '#7a4a1e', '#3a2210', '#8a5a2a', '#6a6a2a'], b: ['#c08a3a'], dir: 0, vort: 3, swirl: 2 },
  swirlbg: { bg: '#7fa8b8', a: ['#8fb8c8', '#6fa0b8', '#a9cfd8', '#5f8aa0', '#c8e0e0', '#4f7890'], b: ['#e8f0e0', '#3f6a80'], dir: 0, vort: 7, swirl: 1.6 },
  vase: { bg: '#e0b048', a: ['#e8bc50', '#d8a238', '#f2d27a', '#c88a2a'], b: ['#f6e0a0'], dir: 0, vort: 0, swirl: 0 },
};
const MO_PAL = {
  monet: { bg: ['#d9cfe6', '#cfe0d0'], p: ['#c8a2c8', '#b5c9a5', '#e8b4bc', '#a9cbe0', '#f3ead2', '#9fb98f', '#d6c4e6'], ang: 0, jit: PI },
  water: { bg: ['#6f9bb0', '#4f7f8a'], p: ['#5f8fa8', '#7fb0b8', '#3d6f86', '#a9c9d6', '#c8b6d8', '#6a9a7a', '#e6e0f0', '#4a7a6a'], ang: 0, jit: .25 },
  haystack: { bg: ['#e2a050', '#b8604a'], p: ['#e8a24a', '#d9773a', '#f2c66a', '#c75a4a', '#b38ad0', '#f5d79a', '#8a6ab0', '#e88a6a'], ang: PI / 2, jit: .6 },
  haystack2: { bg: ['#d0b8d8', '#9fb0d0'], p: ['#c9b3e0', '#e8c0a8', '#9fb4d8', '#f0d8c0', '#d89a8a', '#f6e6d0', '#a888c0'], ang: PI / 2, jit: .6 },
  meadow: { bg: ['#9ab878', '#7fa060'], p: ['#8fb06a', '#a9c47a', '#6f9a5a', '#d8d27a', '#c9d9a0', '#e8e0a0', '#5f8a50', '#b8c8e0'], ang: 0, jit: .9 },
  dress: { bg: ['#eef0f0', '#d8e4ec'], p: ['#f4f1e8', '#dfe8f0', '#b9cde0', '#e8e0ef', '#c8d8c8', '#ffffff', '#a8c0d8'], ang: PI / 2, jit: .5 },
  parasol: { bg: ['#7fa86a', '#5f8a50'], p: ['#6f9a5a', '#8fb87a', '#4f7a4a', '#b9d09a', '#d8e0a0'], ang: 0, jit: PI },
  bridge: { bg: ['#4f8a58', '#3a6a48'], p: ['#4f8a58', '#6faa6a', '#2f5a3a', '#8fc080', '#3f7a5a'], ang: 0, jit: .4 },
};
// van Gogh: many short curved impasto strokes following a vortex flow field
function vgPaint(x, S, rr, P) {
  x.fillStyle = P.bg; x.fillRect(0, 0, S, S);
  const vs = []; for (let i = 0; i < P.vort; i++) vs.push([rr() * S, rr() * S, (rr() < .5 ? -1 : 1) * P.swirl, S * (.08 + rr() * .14)]);
  const flow = (px, py) => {
    let dx = Math.cos(P.dir) + .35 * Math.sin(py / S * 9 + px / S * 3), dy = Math.sin(P.dir) + .35 * Math.cos(px / S * 7); let near = 0;
    for (const [cx, cy, s, r] of vs) { let ox = px - cx, oy = py - cy; if (ox > S / 2) ox -= S; if (ox < -S / 2) ox += S; if (oy > S / 2) oy -= S; if (oy < -S / 2) oy += S; const w = Math.exp(-(ox * ox + oy * oy) / (r * r * 2)); dx += -oy / r * s * w * 3; dy += ox / r * s * w * 3; near = Math.max(near, Math.exp(-(ox * ox + oy * oy) / (r * r * .5))); }
    const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, near];
  };
  const n = Math.floor(S * S / 75), sc = S / 512; x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let px = rr() * S, py = rr() * S; const f0 = flow(px, py);
    const pal = (f0[2] > .35 && rr() < .8) || rr() < .07 ? P.b : P.a, c = pal[Math.floor(rr() * pal.length)];
    const w = (2.2 + rr() * 3.5) * sc, steps = 4 + Math.floor(rr() * 5), len = (3 + rr() * 3) * sc, path = [[px, py]];
    for (let k = 0; k < steps; k++) { const f = flow(px, py); px += f[0] * len; py += f[1] * len; path.push([px, py]); }
    for (const [off, col, lw, al] of [[0, c, w, 1], [-.45 * w, 'rgba(255,255,255,.35)', w * .35, 1], [.45 * w, 'rgba(0,0,20,.25)', w * .3, 1]]) {
      x.strokeStyle = col; x.lineWidth = lw; x.globalAlpha = al; x.beginPath();
      for (let k = 0; k < path.length; k++) { const q = path[k]; k ? x.lineTo(q[0] + off * .5, q[1] + off) : x.moveTo(q[0] + off * .5, q[1] + off); }
      x.stroke();
    }
  }
  x.globalAlpha = 1;
}
// Monet: soft pastel dabs over a hazy gradient
function moPaint(x, S, rr, P, H = S) {
  const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, P.bg[0]); gr.addColorStop(1, P.bg[1]); x.fillStyle = gr; x.fillRect(0, 0, S, H);
  const n = Math.floor(S * H / 60), sc = S / 512;
  for (let i = 0; i < n; i++) {
    const px = rr() * S, py = rr() * H; x.globalAlpha = .35 + rr() * .55; x.fillStyle = P.p[Math.floor(rr() * P.p.length)];
    x.beginPath(); x.ellipse(px, py, (4 + rr() * 8) * sc, (1.8 + rr() * 3) * sc, P.ang + (rr() - .5) * P.jit, 0, TAU); x.fill();
  }
  x.globalAlpha = 1;
}
export function paintTexture(style = 'vangogh', seed = 1, size = 512) {
  const key = style + '|' + seed + '|' + size; if (TX[key]) return TX[key];
  const [c, x] = cnv(size, size), rr = prng(seed + style.length * 977);
  if (VG_PAL[style]) vgPaint(x, size, rr, VG_PAL[style]);
  else if (MO_PAL[style]) moPaint(x, size, rr, MO_PAL[style]);
  else vgPaint(x, size, rr, VG_PAL.vangogh);
  return (TX[key] = ctex(c, true));
}

function uvScale(geo, su, sv = su) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }
// bump vertices radially with smooth noise (organic shapes)
function lumpy(geo, amp, f = 3, seed = 1) {
  const p = geo.attributes.position, rr = prng(seed), a = rr() * 9, b = rr() * 9;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (Math.sin(x * f + a) * Math.sin(y * f * .8 + b) + .5 * Math.sin(z * f * 1.3 + a + b)); p.setXYZ(i, x * k, y, z * k); }
  geo.computeVertexNormals(); return geo;
}
function setVC(geo, c) { const n = geo.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
function nonIdx(geo) { return geo.index ? geo.toNonIndexed() : geo; }
const SCATTER = new THREE.Object3D();
function inst(geo, m, n, fn, colFn) {
  const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = true; im.receiveShadow = true;
  for (let i = 0; i < n; i++) { SCATTER.position.set(0, 0, 0); SCATTER.rotation.set(0, 0, 0); SCATTER.scale.set(1, 1, 1); fn(i, SCATTER); SCATTER.updateMatrix(); im.setMatrixAt(i, SCATTER.matrix); if (colFn) im.setColorAt(i, colFn(i)); }
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); return im;
}
const _c = new THREE.Color();
function groundDisc(parent, r, tex, rep = 4, y = .03, sx = 1, sz = 1) {
  const m = M(uvScale(new THREE.CircleGeometry(r, 40).rotateX(-PI / 2), rep), paintMat(tex, { rough: .95 }), sx, 1, sz, 0, y, 0, parent); m.castShadow = false; return m;
}

// ============================================================ MONET
// 1. Water-lily pond with the green Japanese footbridge
export function buildMonetPond() {
  const g = new THREE.Group(), RX = 11.5, RZ = 8.5, glows = [], sprs = [];
  const bank = lathe([[.97, -.05], [1.0, .22], [1.05, .32], [1.14, .22], [1.2, 0]], 36);
  M(uvScale(bank, 10, 1), paintMat(paintTexture('meadow', 3), { rough: .95 }), RX, 1, RZ, 0, 0, 0, g).castShadow = false;
  M(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), mat(0x1d3b3a, { roughness: 1 }), RX, 1, RZ, 0, .02, 0, g).castShadow = false;
  const wt = paintTexture('water', 5).clone(); wt.needsUpdate = true; wt.repeat.set(2.5, 2.5);
  const wm = paintMat(wt, { rough: .1, metal: .25, glow: [0, .35] }); glows.push(wm);
  const water = M(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), wm, RX, 1, RZ, 0, .14, 0, g); water.castShadow = false;
  // lily pads (notched discs) + flowers
  const rr = prng(11), inEll = (o, k) => { for (;;) { const x = (rr() * 2 - 1), z = (rr() * 2 - 1); if (x * x + z * z < k * k) { o.x = x * RX; o.z = z * RZ; return o; } } };
  const pt = { x: 0, z: 0 }, padPts = [];
  const pads = inst(new THREE.CircleGeometry(1, 9, .4, TAU - .4).rotateX(-PI / 2), mat(0xffffff, { roughness: .6 }), 56, (i, o) => { inEll(pt, .9); padPts.push([pt.x, pt.z]); const s = .45 + rr() * .9; o.position.set(pt.x, .16 + i * .0006, pt.z); o.rotation.y = rr() * TAU; o.scale.set(s, 1, s); }, () => _c.setHSL(.24 + rr() * .1, .45 + rr() * .2, .28 + rr() * .14));
  pads.castShadow = false; g.add(pads);
  const fl = [];
  { // star-shaped water lily with yellow heart (vertex colours)
    const pos = [], col = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); };
    for (const [n, R0, H, rot] of [[7, .55, .2, 0], [5, .36, .34, .4]]) for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, da = PI / n; const c0 = [0, .04, 0], l = [Math.cos(a - da) * .12, .06, Math.sin(a - da) * .12], r = [Math.cos(a + da) * .12, .06, Math.sin(a + da) * .12], tp = [Math.cos(a) * R0, H, Math.sin(a) * R0]; tri(c0, r, tp, [1, 1, 1]); tri(c0, tp, l, [1, 1, 1]); tri(l, tp, r, [1, .95, .95]); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, b = (i + 1) / 4 * TAU; tri([0, .2, 0], [Math.cos(b) * .1, .08, Math.sin(b) * .1], [Math.cos(a) * .1, .08, Math.sin(a) * .1], [1, .8, .1]); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fg.computeVertexNormals();
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide, emissive: 0xffd6e8, emissiveIntensity: 0 }); fm.userData.g0 = 0; fm.userData.g1 = .35; glows.push(fm);
    g.add(inst(fg, fm, 26, (i, o) => { const p = padPts[i * 2 % padPts.length]; o.position.set(p[0] + .2, .17, p[1] + .15); o.rotation.y = rr() * TAU; o.scale.setScalar(1.1 + rr() * .9); }, (i) => i % 3 ? _c.set(0xf7a8c8) : _c.set(0xffffff)));
  }
  // reeds / irises along the bank
  { const parts = [], pc = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rr() * .2; if (Math.abs(Math.cos(a)) > .9) continue; const x = Math.cos(a) * RX * 1.03, z = Math.sin(a) * RZ * 1.03; for (let k = 0; k < 3; k++) { const h = 1.2 + rr() * 1.4; parts.push([G.coneLo, mtx(x + rr() * .5, h / 2, z + rr() * .5, (rr() - .5) * .3, 0, (rr() - .5) * .3, .07, h, .07)]); } pc.push([G.oct, mtx(x, 1.5 + rr() * .5, z, 0, 0, 0, .16, .24, .16)]); }
    M(mergeGeo(parts), mat(0x4f7f3a, { roughness: .9 }), 1, 1, 1, 0, 0, 0, g); M(mergeGeo(pc), mat(0x6a4fc0, { roughness: .7 }), 1, 1, 1, 0, 0, 0, g); }
  // the arched green footbridge (along X)
  const green = mat(0x3f8a52, { roughness: .6 }), L = 13.2, W = 1.2, yAt = (x) => .35 + 2.1 * (1 - (x / L) * (x / L));
  const bp = g; const N = 14, deck = [], rails = [], posts = [];
  for (let i = 0; i < N; i++) { const x0 = -L + i / N * 2 * L, x1 = -L + (i + 1) / N * 2 * L, y0 = yAt(x0), y1 = yAt(x1); deck.push([G.box, mtx((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0) + .05, .22, W * 2)]); }
  M(mergeGeo(deck), mat(0x6f7a58, { roughness: .8 }), 1, 1, 1, 0, 0, 0, bp);
  for (const s of [-1, 1]) {
    const top = [], mid = [];
    for (let i = 0; i <= N; i++) { const x = -L + i / N * 2 * L, y = yAt(x); posts.push([G.box, mtx(x, y + .55, s * W, 0, 0, 0, .14, 1.1, .14)]); top.push([x, y + 1.1, s * W]); mid.push([x, y + .55, s * W]); if (i < N) for (let k = 1; k < 2; k++) { const xx = x + k / 2 * 2 * L / N; posts.push([G.box, mtx(xx, yAt(xx) + .55, s * W, 0, 0, 0, .05, 1.0, .05)]); } }
    rails.push([taperTube(top, () => .07, 28, 4)], [taperTube(mid, () => .045, 28, 3)]);
  }
  // trellis arch with wisteria
  for (const sx of [-6.5, 6.5]) for (const s of [-1, 1]) posts.push([G.box, mtx(sx, 2.6, s * (W + .15), 0, 0, 0, .2, 5.2, .2)]);
  for (const s of [-1, 1]) rails.push([taperTube([[-7.4, 5.1, s * (W + .15)], [-3, 5.7, s * (W + .15)], [3, 5.7, s * (W + .15)], [7.4, 5.1, s * (W + .15)]], () => .12, 16, 5)]);
  for (let i = 0; i < 7; i++) { const x = -6 + i * 2; posts.push([G.box, mtx(x, 5.55 - Math.abs(x) * .03, 0, 0, 0, 0, .12, .12, W * 2 + .6)]); }
  M(mergeGeo([...posts, ...rails]), green, 1, 1, 1, 0, 0, 0, bp);
  const wis = grp(g), wp = [];
  for (let i = 0; i < 30; i++) { const x = -6.8 + rr() * 13.6, z = (rr() * 2 - 1) * (W + .4), y = 5.4 - Math.abs(x) * .03, h = .6 + rr() * 1.1; wp.push([G.coneLo, mtx(x, y - h / 2, z, PI, 0, 0, .3, h, .3)]); }
  M(mergeGeo(wp), mat(0xb08ad8, { roughness: .8 }), 1, 1, 1, 0, 0, 0, wis);
  const leaf = []; for (let i = 0; i < 9; i++) leaf.push([G.oct, mtx(-7 + rr() * 14, 5.75, (rr() * 2 - 1) * (W + .3), 0, 0, 0, .9, .3, .7)]);
  M(mergeGeo(leaf), mat(0x5f9a4a, { roughness: .9 }), 1, 1, 1, 0, 0, 0, wis);
  // paper lanterns
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; M(G.sphLo, neon(0xffb26a, .9), .32, .42, .32, x, 4.6, 0, g).castShadow = false; const s = makeGlowSprite(0xffa050, 3.2); s.position.set(x, 4.6, 0); g.add(s); sprs.push(s); }
  mergeStatic(g);
  let wob = 0;
  function update(dt, t, ctx) {
    ctx = ctx || NOCTX; wt.offset.set(Math.sin(t * .07) * .04, t * .006 % 1); wob = Math.sin(t * .4) * .015; pads.rotation.y = wob; wis.rotation.z = Math.sin(t * .8) * .006;
    glowUpd(glows, ctx.night); sprUpd(sprs, ctx.night, t, .7);
  }
  const obs = []; for (const x of [-L, L]) for (const s of [-1, 1]) obs.push([x, s * W, .25]); for (const x of [-6.5, 6.5]) for (const s of [-1, 1]) obs.push([x, s * (W + .15), .3]);
  return { g, obs, update, height: 6.2, title: 'Water Lilies & the Japanese Bridge' };
}

// 2. Haystacks at sunset
export function buildMonetHaystacks() {
  const g = new THREE.Group(), glows = [], obs = [];
  groundDisc(g, 10.5, paintTexture('meadow', 21), 5);
  const ma = paintMat(paintTexture('haystack', 4), { rough: .95, glow: [0, .45], glowColor: 0xffc890 }), mb = paintMat(paintTexture('haystack2', 9), { rough: .95, glow: [0, .45], glowColor: 0xd8c0ff });
  glows.push(ma, mb);
  const prof = [[0, 0], [1, 0], [1.05, .2], [1.0, .44], [.92, .53], [.98, .57], [.66, .74], [.3, .9], [.06, .99], [0, 1]];
  for (const [x, z, h, m, sd] of [[-4.6, -2.6, 5.4, ma, 1], [2.6, -4.2, 4.8, mb, 2], [5.4, 2.4, 4.2, ma, 3], [-1.4, 4.0, 3.6, mb, 4]]) {
    const r = h * .42, geo = lumpy(uvScale(lathe(prof, 22), 3, 1.5), .05, 2.2, sd);
    const s = M(geo, m, r, h, r, x, 0, z, g); s.rotation.y = sd;
    obs.push([x, z, r * .95]);
  }
  // little shadows of hay tufts
  const tufts = []; const rr = prng(5); for (let i = 0; i < 24; i++) tufts.push([G.sphLo, mtx((rr() - .5) * 16, .05, (rr() - .5) * 16, 0, rr() * 3, 0, .5 + rr() * .5, .15, .3)]);
  M(mergeGeo(tufts), mat(0xd9a050, { roughness: 1 }), 1, 1, 1, 0, 0, 0, g);
  mergeStatic(g);
  return { g, obs, update(dt, t, ctx) { glowUpd(glows, (ctx || NOCTX).night); }, height: 5.4, title: 'Haystacks (Sunset)' };
}

// 3. Poppy field with the woman with a parasol
function poppyGroundTex() {
  if (TX.poppyGround) return TX.poppyGround; const S = 512, [c, x] = cnv(S, S), rr = prng(77);
  moPaint(x, S, rr, MO_PAL.meadow);
  for (let i = 0; i < 1400; i++) { const px = rr() * S, py = rr() * S; if (rr() > .35 + .6 * Math.exp(-Math.pow((px + py - S) / (S * .35), 2))) continue; x.globalAlpha = .6 + rr() * .4; x.fillStyle = rr() < .8 ? '#d8281e' : '#f05a2a'; x.beginPath(); x.ellipse(px, py, 3 + rr() * 4, 2 + rr() * 2, rr() * PI, 0, TAU); x.fill(); }
  x.globalAlpha = 1; return (TX.poppyGround = ctex(c, true));
}
export function buildMonetPoppies() {
  const g = new THREE.Group(), glows = [], rr = prng(31);
  groundDisc(g, 10.5, poppyGroundTex(), 2);
  { // instanced poppies: red cup with dark heart + stem (vertex colours)
    const pos = [], col = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); };
    const H = .75; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; tri([0, H, 0], [Math.cos(b) * .22, H + .14, Math.sin(b) * .22], [Math.cos(a) * .22, H + .14, Math.sin(a) * .22], i % 2 ? [.86, .1, .06] : [.95, .2, .1]); tri([0, H + .02, 0], [Math.cos(b) * .05, H + .03, Math.sin(b) * .05], [Math.cos(a) * .05, H + .03, Math.sin(a) * .05], [.06, .04, .05]); }
    tri([-.02, 0, 0], [.02, 0, 0], [0, H, 0], [.25, .45, .15]); tri([0, 0, -.02], [0, 0, .02], [0, H, 0], [.25, .45, .15]);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); pg.computeVertexNormals();
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide });
    var pop = inst(pg, pm, 230, (i, o) => { let x, z; for (;;) { x = (rr() * 2 - 1) * 10; z = (rr() * 2 - 1) * 10; if (x * x + z * z > 98) continue; const band = Math.exp(-Math.pow((x - z) / 7, 2)); if (rr() < .25 + .75 * band && Math.hypot(x - 1.5, z + 1) > 2.2) break; } o.position.set(x, 0, z); o.rotation.set((rr() - .5) * .3, rr() * TAU, (rr() - .5) * .3); o.scale.setScalar(.8 + rr() * .7); });
    pop.castShadow = false; g.add(pop);
  }
  // woman with parasol (~4.3 m) + child
  const fig = grp(g, 1.5, 0, -1);
  fig.rotation.y = -.5;
  const dm = paintMat(paintTexture('dress', 8), { rough: .9 }), skin = mat(0xf0d0b4, { roughness: .7 }), dark = mat(0x2a2a3a, { roughness: .8 });
  M(lumpy(lathe([[0, 0], [1.25, 0], [1.15, .4], [.9, 1.1], [.6, 1.8], [.36, 2.3], [0, 2.32]], 18), .04, 3, 2), dm, 1, 1, 1, 0, 0, 0, fig);
  M(lathe([[0, 0], [.38, 0], [.42, .4], [.36, .8], [.18, .95], [0, 1]], 14), dm, 1, 1, .8, 0, 2.28, 0, fig);
  M(G.cyl, skin, .1, .25, .1, 0, 3.3, 0, fig); M(G.sph, skin, .26, .32, .28, 0, 3.6, .02, fig);
  M(G.disc, mat(0x2a2a3a, { roughness: .8 }), .55, .05, .55, 0, 3.86, 0, fig); M(G.cyl, dark, .26, .22, .26, 0, 3.97, 0, fig);
  M(G.sphLo, mat(0xc8402a), .1, .08, .1, .2, 3.95, .2, fig);
  const veil = grp(fig, -.2, 3.9, -.1); M(new THREE.PlaneGeometry(1.6, .5, 4, 1).translate(-.8, -.2, 0), mat(0x8fb0d0, { roughness: .9, side: THREE.DoubleSide }), 1, 1, 1, 0, 0, 0, veil).castShadow = false; keep(veil.children[0]);
  // arm + parasol
  const arm = grp(fig, .32, 3.15, .1); M(G.cyl, dm, .08, .7, .08, 0, .3, 0, arm); arm.rotation.z = -.5; arm.rotation.x = -.2;
  const par = grp(fig, .7, 3.6, .3); par.rotation.z = -.35; par.rotation.x = -.25;
  M(G.cylLo, mat(0x3a2a1a), .03, 2.0, .03, 0, .6, 0, par);
  M(new THREE.ConeGeometry(1.7, .75, 18, 1, true), paintMat(paintTexture('parasol', 2), { rough: .8, side: THREE.DoubleSide }), 1, 1, 1, 0, 1.55, 0, par);
  // child in front
  const ch = grp(g, 3.2, 0, .6); ch.rotation.y = -.3;
  M(lathe([[0, 0], [.42, 0], [.36, .5], [.2, 1.0], [0, 1.05]], 12), mat(0xf2ece0, { roughness: .9 }), 1, 1, 1, 0, 0, 0, ch);
  M(G.sph, skin, .16, .19, .17, 0, 1.2, 0, ch); M(G.disc, mat(0xd8281e, { roughness: .8 }), .32, .04, .32, 0, 1.35, 0, ch);
  mergeStatic(g);
  function update(dt, t, ctx) { veil.rotation.y = .4 + .25 * Math.sin(t * 1.7); veil.rotation.x = .15 * Math.sin(t * 2.3); par.rotation.y = .08 * Math.sin(t * .6); pop.rotation.y = .004 * Math.sin(t * .9); }
  return { g, obs: [[1.5, -1, 1.15], [3.2, .6, .4]], update, height: 5.2, title: 'Poppy Field (Argenteuil)' };
}

// 4. Giant easel with "Impression, Sunrise"
function impressionTex() {
  if (TX.impression) return TX.impression; const W = 512, H = 360, [c, x] = cnv(W, H), rr = prng(1872);
  const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#8aa6ac'); gr.addColorStop(.35, '#b8a8a0'); gr.addColorStop(.5, '#7f9aa4'); gr.addColorStop(1, '#3f5a70'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  const dab = (px, py, w, h, col, a, ang = 0) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.ellipse(px, py, w, h, ang, 0, TAU); x.fill(); };
  for (let i = 0; i < 2600; i++) { const py = rr() * H, warm = Math.exp(-Math.pow((py - H * .33) / 50, 2)); dab(rr() * W, py, 5 + rr() * 9, 1.5 + rr() * 2.5, rr() < warm * .5 ? ['#e8a088', '#f0b890', '#d89a9a'][i % 3] : ['#6f8fa0', '#8aa8b0', '#4f6f86', '#9ab0b8', '#5a7890', '#a0b8b8'][i % 6], .4 + rr() * .4, (rr() - .5) * .3); }
  // misty cranes & masts
  x.globalAlpha = .35; x.strokeStyle = '#3f5468'; x.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const px = 30 + rr() * 260, w = 2 + rr() * 3; x.lineWidth = w; x.beginPath(); x.moveTo(px, H * .52); x.lineTo(px + rr() * 6 - 3, H * (.12 + rr() * .25)); x.stroke(); }
  x.fillStyle = '#4a5f72'; x.fillRect(0, H * .45, W * .45, H * .08);
  // the sun & its broken reflection
  x.globalAlpha = 1; const sx = W * .56, sy = H * .36; const sg = x.createRadialGradient(sx, sy, 2, sx, sy, 60); sg.addColorStop(0, 'rgba(255,140,60,.55)'); sg.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = sg; x.fillRect(sx - 60, sy - 60, 120, 120);
  x.fillStyle = '#ff5a1e'; x.beginPath(); x.arc(sx, sy, 17, 0, TAU); x.fill();
  for (let i = 0; i < 9; i++) { const py = H * .5 + i * 16 + rr() * 6, w = 26 - i * 1.6 + rr() * 6; dab(sx + (rr() - .5) * 10, py, w, 3.2, i % 2 ? '#ff6a28' : '#ff8a3a', .95, (rr() - .5) * .1); }
  // boats
  for (const [bx, by, s] of [[W * .3, H * .72, 1.3], [W * .52, H * .64, .9], [W * .7, H * .58, .6]]) {
    x.globalAlpha = .92; x.fillStyle = '#1f2a3a'; x.beginPath(); x.moveTo(bx - 34 * s, by); x.quadraticCurveTo(bx, by + 12 * s, bx + 34 * s, by - 3 * s); x.lineTo(bx + 26 * s, by + 4 * s); x.quadraticCurveTo(bx, by + 14 * s, bx - 30 * s, by + 4 * s); x.fill();
    x.fillRect(bx - 4 * s, by - 18 * s, 7 * s, 16 * s); x.beginPath(); x.arc(bx, by - 20 * s, 4 * s, 0, TAU); x.fill();
  }
  x.globalAlpha = 1; x.fillStyle = '#2a3a50'; x.font = 'italic 14px Georgia, serif'; x.fillText('Claude Monet 72', W - 130, H - 14);
  return (TX.impression = ctex(c));
}
export function buildMonetEasel() {
  const g = new THREE.Group(), glows = [], sprs = [];
  const wood = mat(0x8a6038, { roughness: .75 }), parts = [];
  const leg = (a, b, r) => parts.push([G.box, segMtx(V3(a), V3(b), 1).multiply(new THREE.Matrix4().makeScale(r, 1, r))]);
  leg([-2.4, 0, .9], [-.5, 8.2, .1], .28); leg([2.4, 0, .9], [.5, 8.2, .1], .28); leg([0, 0, -2.8], [0, 7.9, -.15], .26);
  parts.push([G.box, mtx(0, 2.35, .62, 0, 0, 0, 6.6, .22, .7)], [G.box, mtx(0, 7.0, .35, 0, 0, 0, 2.2, .3, .3)], [G.box, mtx(0, 1.0, .5, 0, 0, 0, 4.4, .16, .16)]);
  M(mergeGeo(parts), wood, 1, 1, 1, 0, 0, 0, g);
  const cw = 6.4, chh = 4.5, cg = grp(g, 0, 2.5 + chh / 2, .6); cg.rotation.x = -.07;
  M(G.box, mat(0xe8dcc0, { roughness: .9 }), cw, chh, .16, 0, 0, 0, cg);
  const cm = paintMat(impressionTex(), { rough: .85, glow: [.04, 1.0] }); glows.push(cm);
  M(G.plane, cm, cw - .1, chh - .1, 1, 0, 0, .085, cg).castShadow = false;
  const fr = mat(0xc9962f, { roughness: .35, metalness: .55 });
  for (const [x, y, w, h] of [[0, chh / 2, cw + .3, .18], [0, -chh / 2, cw + .3, .18], [cw / 2, 0, .18, chh + .3], [-cw / 2, 0, .18, chh + .3]]) M(G.box, fr, w, h, .26, x, y, .05, cg);
  const sun = makeGlowSprite(0xff7a30, 3.5); sun.position.set(cw * .06, chh * .14, .4); cg.add(sun); sprs.push(sun);
  // palette & giant brushes leaning on the easel
  const pal = grp(g, -3.2, 1.1, 1.6); pal.rotation.set(-1.1, .3, .2);
  M(slab([...ell(0, 0, 1.4, 1.0, 16)], .08), mat(0xb88a50, { roughness: .6 }), 1, 1, 1, 0, 0, 0, pal);
  const dabs = ['#ff5a1e', '#2a56b5', '#f2d27a', '#f4efe4', '#6f9a5a', '#c8a2c8']; dabs.forEach((c, i) => { const a = .6 + i * .55; M(G.sphLo, mat(new THREE.Color(c).getHex(), { roughness: .4 }), .2, .2, .1, Math.cos(a) * .95, Math.sin(a) * .65, .08, pal); });
  for (const [x, z, rz, c] of [[3.0, 1.5, -.35, 0xff5a1e], [3.4, 1.2, -.22, 0x2a56b5]]) { const b = grp(g, x, 0, z); b.rotation.z = rz; M(G.cyl, mat(0x3a2a1e, { roughness: .5 }), .09, 3.6, .09, 0, 1.8, 0, b); M(G.cyl, mat(0xbfbfbf, { metalness: .7, roughness: .3 }), .11, .4, .11, 0, 3.8, 0, b); M(G.cone, mat(c, { roughness: .5 }), .14, .6, .14, 0, 4.3, 0, b).rotation.x = PI; }
  mergeStatic(g);
  return { g, obs: [[-2.4, .9, .3], [2.4, .9, .3], [0, -2.8, .3]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(glows, ctx.night); sprUpd(sprs, ctx.night, t, .8); }, height: 8.3, title: 'Impression, Sunrise (Easel)' };
}

// ============================================================ VAN GOGH
// transparent stroke textures: 'swirl' (spiral of strokes for rotating sky rings) / 'halo' (concentric star halo)
function strokeRingTex(kind) {
  const key = 'ring|' + kind; if (TX[key]) return TX[key]; const S = 512, [c, x] = cnv(S, S), rr = prng(kind.length * 17); x.lineCap = 'round';
  const pal = kind === 'halo' ? ['#fff3a0', '#f6d23a', '#ffffff', '#e8b52a', '#cfe8ff'] : ['#cfe3f0', '#a9c6e8', '#ffffff', '#f7e27a', '#6f9ad8', '#e8f2ff'];
  const n = kind === 'halo' ? 900 : 1500;
  for (let i = 0; i < n; i++) {
    const r = S * (.12 + .37 * Math.sqrt(rr())), a0 = rr() * TAU + (kind === 'swirl' ? r / S * 7 : 0), len = (.08 + rr() * .15) * (kind === 'halo' ? .6 : 1);
    x.strokeStyle = pal[Math.floor(rr() * pal.length)]; x.globalAlpha = .55 + rr() * .45; x.lineWidth = 3 + rr() * 6; x.beginPath();
    for (let k = 0; k <= 5; k++) { const a = a0 + k / 5 * len * TAU / 3, rk = r * (1 - (kind === 'swirl' ? k * .012 : 0)); const px = S / 2 + Math.cos(a) * rk, py = S / 2 + Math.sin(a) * rk; k ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
  }
  x.globalAlpha = 1; return (TX[key] = ctex(c));
}
// flame-shaped twisted cypress (uv-mapped for the cypress stroke texture)
function cypressGeo(h, r, seed) {
  const rr = prng(seed), prof = [], ph = rr() * TAU, tw = 1.6 + rr() * 1.2;
  for (let i = 0; i <= 26; i++) { const t = i / 26; prof.push([Math.max(.02, r * Math.pow(Math.sin(PI * Math.min(1, (t + .06) / 1.06)), .5) * (1 - .62 * t) * (t < .05 ? .5 : 1)), t * h]); }
  prof[26][0] = 0;
  const geo = uvScale(lathe(prof, 14), 3, 4), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = y / h, a = Math.atan2(x, z), rad = Math.hypot(x, z) * (1 + .2 * Math.sin(a * 4 + t * 16 + ph) * Math.min(1, t * 3));
    const aa = a + t * tw; x = Math.sin(aa) * rad + Math.sin(t * PI * 2.4 + ph) * r * .3 * t; z = Math.cos(aa) * rad + Math.cos(t * PI * 1.7 + ph) * r * .15 * t;
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals(); return geo;
}
// 5. Starry Night
export function buildStarryNight() {
  const g = new THREE.Group(), glows = [], sprs = [], spin = [], stars = [];
  const DR = 7.6, DY = 8.6, DX = 2.2;
  const sky = paintMat(paintTexture('vangogh', 1889), { rough: .7, glow: [.03, .7] }); glows.push(sky);
  const disc = grp(g, DX, DY, -1.2);
  M(new THREE.CircleGeometry(DR, 48), sky, 1, 1, 1, 0, 0, .21, disc).castShadow = false;
  M(new THREE.CircleGeometry(DR, 48).rotateY(PI), sky, 1, 1, 1, 0, 0, -.21, disc);
  M(G.disc, mat(0x16245a, { roughness: .6 }), DR + .05, .4, DR + .05, 0, 0, 0, disc).rotation.x = PI / 2;
  M(G.torus, mat(0xd9a63a, { roughness: .35, metalness: .5 }), DR + .1, DR + .1, 2.2, 0, 0, 0, disc);
  // rotating stroke rings (the great swirls)
  const swM = new THREE.MeshStandardMaterial({ map: strokeRingTex('swirl'), transparent: true, depthWrite: false, roughness: .7, emissive: 0xbfd8ff, emissiveMap: strokeRingTex('swirl'), emissiveIntensity: .05 }); swM.userData.g0 = .05; swM.userData.g1 = .9; glows.push(swM);
  for (const [x, y, r0, r1, sp] of [[-1.2, 1.2, .5, 3.4, .25], [3.0, 3.6, .3, 1.7, -.4], [-4.4, -1.6, .3, 1.5, .35], [1.8, -2.2, .6, 2.2, -.2]]) {
    const rg = grp(disc, x, y, .3 + spin.length * .04); const m = M(new THREE.RingGeometry(r0, r1, 40, 1), swM, 1, 1, 1, 0, 0, 0, rg); m.castShadow = false; m.renderOrder = 2;
    spin.push({ o: rg, sp });
  }
  { // glowing spiral at the heart of the big swirl
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * TAU * 2.2, r = .3 + t * 2.9; pts.push([Math.cos(a) * r, Math.sin(a) * r * .8, .05 * t]); }
    M(taperTube(pts, lin(.06, .2), 60, 4), neon(0xcfe6ff, .55), 1, 1, 1, 0, 0, 0, spin[0].o).castShadow = false;
  }
  // stars with stroke halos
  const halo = new THREE.MeshStandardMaterial({ map: strokeRingTex('halo'), transparent: true, depthWrite: false, roughness: .6, emissive: 0xffe680, emissiveMap: strokeRingTex('halo'), emissiveIntensity: .2 }); halo.userData.g0 = .2; halo.userData.g1 = 1.4; glows.push(halo);
  const starM = neon(0xffe36a, 1.3);
  for (const [x, y, s] of [[-5.6, 3.4, .55], [-3.4, 5.4, .45], [-.6, 5.9, .5], [1.6, 6.4, .35], [5.2, 1.6, .5], [-6.6, -.4, .4], [4.4, -3.6, .45], [-2.4, -4.8, .35], [.4, 2.8, .32], [6.4, -1.4, .3], [-4.2, 1.2, .3]]) {
    const sg = grp(disc, x, y, .5); M(G.sphLo, starM, s, s, s * .6, x, y, .5, disc).castShadow = false;
    const h = M(G.circ, halo, s * 2.6, s * 2.6, 1, 0, 0, -.12, sg); h.castShadow = false; h.renderOrder = 3; keep(h);
    const sp = makeGlowSprite(0xffe68a, s * 6); sg.add(sp); sprs.push(sp); stars.push({ h, s, ph: x * 1.7 + y });
  }
  // crescent moon
  const cres = []; for (let i = 0; i <= 16; i++) { const a = PI / 2 + i / 16 * PI; cres.push([Math.cos(a) * 1.4, Math.sin(a) * 1.4]); } for (let i = 16; i >= 0; i--) { const a = PI / 2 + i / 16 * PI; cres.push([Math.cos(a) * .55, Math.sin(a) * 1.4 * .97]); }
  const moon = grp(disc, 5.1, 4.2, .55); moon.rotation.z = PI + .5; M(slab(cres, .5), neon(0xffc83a, 1.4), 1, 1, 1, 0, 0, 0, moon).castShadow = false;
  const mh = M(G.circ, halo, 2.6, 2.6, 1, -.3, 0, -.3, moon); mh.castShadow = false; mh.renderOrder = 3;
  const msp = makeGlowSprite(0xffd060, 7); moon.add(msp); sprs.push(msp);
  // supports
  const steel = mat(0x1c2440, { roughness: .6 }), parts = [];
  for (const s of [-1, 1]) parts.push([G.box, segMtx(V3([DX + s * 3.2, 0, -3.2]), V3([DX + s * 2.4, DY - 1, -1.6]), 1).multiply(new THREE.Matrix4().makeScale(.35, 1, .35))]);
  parts.push([G.box, mtx(DX, .45, -1.2, 0, 0, 0, 7, .9, 1.6)]);
  M(mergeGeo(parts), steel, 1, 1, 1, 0, 0, 0, g);
  // the sleeping village
  const vh = [], win = [], vw = mat(0x2a3a72, { roughness: .8 }), vr = mat(0x18224a, { roughness: .8 }), rp = [], rr = prng(42);
  for (let i = 0; i < 9; i++) { const x = -3 + i * 1.25 + rr() * .4, z = 1.6 + rr() * 1.6, w = .9 + rr() * .7, h = .9 + rr() * 1.1; vh.push([G.box, mtx(x, h / 2, z, 0, 0, 0, w, h, .9)]); rp.push([G.box, mtx(x, h, z, PI / 4, 0, 0, w + .1, .62, .62)]); win.push([G.box, mtx(x - w * .2, h * .55, z + .46, 0, 0, 0, .2, .26, .04)]); if (rr() < .6) win.push([G.box, mtx(x + w * .22, h * .55, z + .46, 0, 0, 0, .2, .26, .04)]); }
  vh.push([G.box, mtx(1.4, 1.4, 3.6, 0, 0, 0, 1.0, 2.8, 1.6)]); rp.push([G.coneLo, mtx(1.4, 4.6, 3.6, 0, 0, 0, .45, 3.6, .45)]);
  M(mergeGeo(vh), vw, 1, 1, 1, 0, 0, 0, g); M(mergeGeo(rp), vr, 1, 1, 1, 0, 0, 0, g); M(mergeGeo(win), neon(0xffc860, 1), 1, 1, 1, 0, 0, 0, g).castShadow = false;
  // flame cypress
  const cyp = grp(g, -5.6, 0, 1.4);
  const cm = paintMat(paintTexture('cypress', 7), { rough: .85 });
  M(cypressGeo(16.5, 2.3, 3), cm, 1, 1, 1, 0, 0, 0, cyp);
  mergeStatic(g);
  function update(dt, t, ctx) {
    ctx = ctx || NOCTX; const n = ctx.night;
    for (const s of spin) s.o.rotation.z += s.sp * dt;
    for (let i = 0; i < stars.length; i++) { const s = stars[i], k = 1 + (.06 + .2 * n) * Math.sin(t * 2.2 + s.ph); s.h.scale.set(s.s * 2.6 * k, s.s * 2.6 * k, 1); s.h.rotation.z = t * .15 + s.ph; }
    cyp.rotation.z = .015 * Math.sin(t * .7); cyp.rotation.x = .01 * Math.sin(t * .53);
    glowUpd(glows, n); sprUpd(sprs, n, t, .6);
  }
  update(0, 0, NOCTX);
  return { g, obs: [[DX - 3.2, -3.2, .4], [DX + 3.2, -3.2, .4], [DX - 2.5, -1.2, 1], [DX, -1.2, 1], [DX + 2.5, -1.2, 1], [-5.6, 1.4, 1.2], [1.4, 3.6, .9]], update, height: 16.5, title: 'The Starry Night' };
}

// 6. Sunflowers in a vase
function vaseTex() {
  if (TX.vase) return TX.vase; const S = 512, [c, x] = cnv(S, S), rr = prng(1888); vgPaint(x, S, rr, VG_PAL.vase);
  x.globalAlpha = .75; x.fillStyle = '#c8862a'; x.fillRect(0, S * .56, S, S * .44); x.globalAlpha = 1;
  x.lineCap = 'round'; for (let i = 0; i < 600; i++) { const px = rr() * S, py = S * (.58 + rr() * .42); x.strokeStyle = ['#d8962e', '#b8741e', '#e8b04a'][i % 3]; x.lineWidth = 3 + rr() * 3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 10 + rr() * 8, py + rr() * 4 - 2); x.stroke(); }
  x.fillStyle = '#2a56b5'; x.fillRect(0, S * .545, S, S * .03);
  x.font = 'italic bold 46px Georgia, serif'; x.textAlign = 'center'; x.fillText('Vincent', S / 2, S * .72);
  return (TX.vase = ctex(c));
}
let _petalGeo = null;
function petalRingGeo() {
  if (_petalGeo) return _petalGeo; const sh = [[0, 0], [.13, .25], [.11, .7], [0, 1], [-.11, .7], [-.13, .25]], base = new THREE.ShapeGeometry(new THREE.Shape(sh.map(p => new THREE.Vector2(p[0], p[1]))));
  const out = [];
  for (const [n, rc, len, tilt, ph] of [[15, .55, .75, -.35, 0], [11, .5, .55, -.6, .2]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + ph, m = new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeScale(1.2, len, 1)); m.setPosition(-Math.sin(a) * rc, Math.cos(a) * rc, -.04); out.push([setVC(base.clone(), rc > .52 ? 0xf2b21e : 0xe07a18), m]); }
  return (_petalGeo = mergeGeo(out));
}
export function buildSunflowers() {
  const g = new THREE.Group(), glows = [], heads = [], rr = prng(1889);
  // painted backdrop: yellow wall + ochre table + blue line
  const bg = paintMat(paintTexture('sunbg', 3), { rough: .9, glow: [0, .45] }); glows.push(bg);
  M(G.box, mat(0x8a6a2a, { roughness: .8 }), 10.4, 10.2, .4, 0, 5.1, -2.2, g);
  M(G.plane, bg, 10, 9.8, 1, 0, 5.1, -1.98, g).castShadow = false; M(G.plane, bg, 10, 9.8, 1, 0, 5.1, -2.42, g).rotation.y = PI;
  M(G.box, mat(0xd99a3a, { roughness: .8 }), 7, 1.4, 3, 0, .7, 0, g);
  M(G.box, mat(0x2a56b5, { roughness: .6 }), 7.05, .14, 3.05, 0, 1.4, 0, g);
  const vase = M(uvScale(lathe([[0, 0], [.95, 0], [1.3, .6], [1.4, 1.2], [1.2, 1.9], [.82, 2.5], [.76, 2.9], [.88, 3.2], [.72, 3.2], [0, 3.1]], 22), 1, 1), paintMat(vaseTex(), { rough: .55 }), 1, 1, 1, 0, 1.47, 0, g); vase.rotation.y = PI;
  const topY = 1.47 + 3.1;
  const petM = mat(0xffffff, { roughness: .7, side: THREE.DoubleSide, vertexColors: true });
  const seed = paintMat(paintTexture('seeds', 5), { rough: .9, glow: [0, .8], glowColor: 0xffb040 }); glows.push(seed);
  const stems = [], leaves = [];
  const spots = [[0, 8.8, .3, 1.25], [-2.1, 7.6, .4, 1.15], [2.2, 7.9, .2, 1.2], [-3.3, 5.9, .7, 1.0], [3.4, 6.2, .5, 1.05], [-1.1, 6.4, 1.3, .9], [1.2, 6.8, 1.2, .95], [-.2, 5.5, 1.7, .85], [2.6, 5.0, 1.4, .8], [-2.5, 4.9, 1.5, .8], [.9, 9.6, -.5, .95]];
  for (const [x, y, z, s] of spots) {
    const tip = V3([x, y, z]); stems.push([taperTube([[x * .12, topY - .3, z * .1], [x * .45, topY + (y - topY) * .55, z * .5 + .1], tip], lin(.11, .07), 8, 4)]);
    const h = grp(g, x, y, z); h.scale.setScalar(s); h.lookAt(x * 2.2, y + (y - 6) * .5 - 1.5, z + 6); h.userData.rest = h.quaternion.clone();
    M(petalRingGeo(), petM, 1, 1, 1, 0, 0, 0, h);
    M(G.cyl, seed, .62, .28, .62, 0, 0, .08, h).rotation.x = PI / 2; M(G.coneLo, mat(0x4f6a2a, { roughness: .8 }), .5, .5, .5, 0, 0, -.25, h).rotation.x = -PI / 2;
    heads.push(h);
    leaves.push([G.oct, mtx(x * .6, topY + (y - topY) * .35, z * .4 + .3, .4, x * .3, x > 0 ? -.9 : .9, .16, .7, .4)]);
  }
  M(mergeGeo(stems), mat(0x5f7a2a, { roughness: .8 }), 1, 1, 1, 0, 0, 0, g); M(mergeGeo(leaves), mat(0x4f7a2a, { roughness: .8 }), 1, 1, 1, 0, 0, 0, g);
  // a couple of fallen flowers on the table
  for (const [x, z] of [[-2.6, .9], [2.8, .6]]) { const h = grp(g, x, 1.5, z); h.rotation.x = -PI / 2.3; h.scale.setScalar(.7); M(petalRingGeo(), petM, 1, 1, 1, 0, 0, 0, h); M(G.disc, seed, .62, .28, .62, 0, 0, .08, h).rotation.x = PI / 2; }
  mergeStatic(g);
  function update(dt, t, ctx) {
    ctx = ctx || NOCTX; const k = Math.min(1, dt * .9);
    for (let i = 0; i < heads.length; i++) {
      const h = heads[i]; _q1.copy(h.quaternion);
      if (ctx.playerPos) { h.lookAt(ctx.playerPos); _q2.copy(h.userData.rest).slerp(h.quaternion, .7); } else _q2.copy(h.userData.rest);
      h.quaternion.copy(_q1).slerp(_q2, k); h.rotateZ(.0015 * Math.sin(t * .8 + i));
    }
    glowUpd(glows, ctx.night);
  }
  return { g, obs: [[-2.4, 0, 1.5], [0, 0, 1.6], [2.4, 0, 1.5], [-4.2, -2.2, .7], [-1.4, -2.2, .7], [1.4, -2.2, .7], [4.2, -2.2, .7]], update, height: 10.2, title: 'Sunflowers' };
}

// 7. Café Terrace at Night
export function buildCafeTerrace() {
  const g = new THREE.Group(), glows = [], sprs = [], seats = [];
  const floor = paintMat(paintTexture('cobble', 4), { rough: .9, glow: [0, .5], glowColor: 0xffc070 }); glows.push(floor);
  M(uvScale(new THREE.PlaneGeometry(12, 9).rotateX(-PI / 2), 2.4, 1.8), floor, 1, 1, 1, 0, .03, .5, g).castShadow = false;
  const wallM = paintMat(paintTexture('cafewall', 6), { rough: .85, glow: [.02, .9], glowColor: 0xffd080 }); glows.push(wallM);
  const upM = paintMat(paintTexture('coat', 15), { rough: .85 });
  M(G.box, mat(0x3a3a5a, { roughness: .8 }), 12, 8, .6, 0, 4, -3.8, g);
  M(uvScale(new THREE.PlaneGeometry(11.9, 3.9), 2, .7), wallM, 1, 1, 1, 0, 1.95, -3.49, g).castShadow = false;
  M(uvScale(new THREE.PlaneGeometry(11.9, 4.0), 2, .7), upM, 1, 1, 1, 0, 6.0, -3.49, g).castShadow = false;
  // windows & door
  const shut = [], winLit = [];
  for (let i = 0; i < 4; i++) { const x = -4.4 + i * 2.9; winLit.push([G.box, mtx(x, 6.2, -3.47, 0, 0, 0, 1.0, 1.6, .05)]); shut.push([G.box, mtx(x - .75, 6.2, -3.45, 0, 0, 0, .45, 1.7, .08)], [G.box, mtx(x + .75, 6.2, -3.45, 0, 0, 0, .45, 1.7, .08)]); }
  for (const x of [-3.6, 3.6]) winLit.push([G.box, mtx(x, 1.6, -3.47, 0, 0, 0, 2.0, 2.2, .05)]);
  M(mergeGeo(shut), mat(0x3f7a5a, { roughness: .7 }), 1, 1, 1, 0, 0, 0, g); M(mergeGeo(winLit), neon(0xffb24a, .8), 1, 1, 1, 0, 0, 0, g).castShadow = false;
  M(G.box, mat(0x3a2414, { roughness: .7 }), 1.6, 2.8, .1, 0, 1.4, -3.45, g);
  // awning
  const aw = grp(g, 0, 3.95, -3.5); aw.rotation.x = .3;
  M(G.box, neon(0xf0b030, .3), 11, .16, 4.2, 0, 0, 2.1, aw);
  M(G.plane, neon(0xffc23a, .75), 10.9, 4.1, 1, 0, -.09, 2.1, aw).rotation.x = PI / 2;
  M(G.box, mat(0xe89a20, { roughness: .6 }), 11, .7, .08, 0, -.32, 4.2, aw); M(G.box, neon(0xfff0a0, .9), 11, .07, .1, 0, -.68, 4.22, aw).castShadow = false;
  const frontY = 3.95 - Math.sin(.3) * 4.2, frontZ = -3.5 + Math.cos(.3) * 4.2;
  const pole = mat(0x2a2a2a, { roughness: .5 });
  for (const x of [-5.3, 5.3]) M(G.cylLo, pole, .07, frontY, .07, x, frontY / 2, frontZ, g);
  const lamp = grp(g, 3.2, frontY - .1, frontZ - 1); M(G.cylLo, pole, .02, .5, .02, 0, -.2, 0, lamp); M(G.sphLo, neon(0xfff0a0, 1.6), .28, .36, .28, 0, -.6, 0, lamp).castShadow = false;
  for (const [x, z, s] of [[0, -1.2, 9], [3.2, frontZ - 1.6, 4], [-3.2, -1.4, 6]]) { const sp = makeGlowSprite(0xffc060, s); sp.position.set(x, 2.4, z); g.add(sp); sprs.push(sp); }
  // tables & chairs
  const marble = mat(0xece6d6, { roughness: .4 }), chairM = mat(0x5a3a1e, { roughness: .7 }), tp = [], cp = [], obs = [];
  for (const [tx, tz] of [[-3.6, -1.6], [0, -1.0], [3.6, -1.6], [-2.2, 1.6], [2.0, 1.8], [-4.8, 2.6]]) {
    tp.push([G.cyl, mtx(tx, .95, tz, 0, 0, 0, .6, .06, .6)], [G.cylLo, mtx(tx, .48, tz, 0, 0, 0, .06, .95, .06)], [G.cylLo, mtx(tx, .03, tz, 0, 0, 0, .3, .06, .3)]);
    obs.push([tx, tz, .45]);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + tx, cx = tx + Math.sin(a) * 1.0, cz = tz + Math.cos(a) * 1.0, ry = a + PI; seats.push([cx, cz, ry]);
      const ch = new THREE.Matrix4().makeRotationY(ry).setPosition(cx, 0, cz);
      for (const m of [mtx(0, .5, 0, 0, 0, 0, .48, .06, .48), mtx(0, .85, -.22, 0, 0, 0, .48, .66, .05), mtx(-.2, .25, .2, 0, 0, 0, .05, .5, .05), mtx(.2, .25, .2, 0, 0, 0, .05, .5, .05), mtx(-.2, .55, -.22, 0, 0, 0, .05, 1.1, .05), mtx(.2, .55, -.22, 0, 0, 0, .05, 1.1, .05)]) cp.push([G.box, ch.clone().multiply(m)]);
    }
  }
  M(mergeGeo(tp), marble, 1, 1, 1, 0, 0, 0, g); M(mergeGeo(cp), chairM, 1, 1, 1, 0, 0, 0, g);
  for (let x = -5.4; x <= 5.5; x += 1.35) obs.push([x, -3.8, .75]);
  obs.push([-5.3, frontZ, .15], [5.3, frontZ, .15]);
  mergeStatic(g);
  function update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(glows, ctx.night); sprUpd(sprs, ctx.night, t, .55); lamp.rotation.z = .04 * Math.sin(t * 1.3); }
  return { g, obs, update, height: 8, title: 'Café Terrace at Night', seats };
}

// 8. Cypress grove
export function buildCypresses() {
  const g = new THREE.Group(), trees = [], obs = [];
  groundDisc(g, 6.5, paintTexture('wheat', 8), 3);
  const cm = paintMat(paintTexture('cypress', 11), { rough: .85 });
  for (const [x, z, h, r, sd] of [[-2.6, .4, 9.6, 1.5, 1], [1.6, -1.8, 10.4, 1.7, 2], [3.4, 2.0, 6.6, 1.1, 3], [-.4, 3.4, 7.4, 1.2, 4], [-4.2, -2.6, 6.2, 1.0, 5]]) {
    const tg = grp(g, x, 0, z); M(cypressGeo(h, r, sd), cm, 1, 1, 1, 0, 0, 0, tg); trees.push({ tg, ph: sd * 1.3, k: 1 / h }); obs.push([x, z, r * .6]);
  }
  mergeStatic(g);
  function update(dt, t) { for (const s of trees) { s.tg.rotation.z = .025 * Math.sin(t * .8 + s.ph); s.tg.rotation.x = .018 * Math.sin(t * .63 + s.ph * 2); } }
  return { g, obs, update, height: 10.4, title: 'Cypresses' };
}

// 9. Self-portrait bust (bandaged ear, straw hat)
export function buildVanGoghBust() {
  const g = new THREE.Group(), glows = [];
  const panel = paintMat(paintTexture('swirlbg', 1889), { rough: .85, glow: [0, .55] }); glows.push(panel);
  M(G.box, mat(0x2a3a4a, { roughness: .8 }), 7.4, 8.6, .4, 0, 4.3, -2.4, g);
  M(G.plane, panel, 7.1, 8.3, 1, 0, 4.3, -2.18, g).castShadow = false; M(G.plane, panel, 7.1, 8.3, 1, 0, 4.3, -2.62, g).rotation.y = PI;
  M(G.box, mat(0x3a3028, { roughness: .8 }), 4.2, 1, 3, 0, .5, 0, g);
  const coat = paintMat(paintTexture('coat', 21), { rough: .85 }), skin = paintMat(paintTexture('skin', 3), { rough: .7 }), beard = paintMat(paintTexture('beard', 4), { rough: .9 }), straw = paintMat(paintTexture('straw', 5), { rough: .9 });
  M(uvScale(lathe([[0, 0], [2.4, 0], [2.45, .9], [2.3, 1.6], [1.75, 2.1], [.8, 2.4], [0, 2.45]], 20), 2, 1), coat, 1, 1, .55, 0, 1, 0, g);
  // lapels
  for (const s of [-1, 1]) M(slab([[0, 0], [s * .9, .4], [s * .55, 2.2], [s * .15, 2.6]], .12), coat, 1, 1, 1, s * .1, 1.2, 1.32, g).rotation.x = -.35;
  M(G.cyl, skin, .55, 1.0, .5, 0, 4.0, 0, g);
  const hd = grp(g, 0, 5.0, .15); hd.rotation.y = -.25;
  M(G.sph, skin, .95, 1.22, 1.0, 0, 0, 0, hd);
  const bd = M(G.hemi, beard, 1.0, .95, 1.06, 0, -.05, .04, hd); bd.rotation.x = PI;
  M(G.sph, beard, .6, .3, .3, 0, -.32, .78, hd);
  M(G.hemi, beard, .99, .75, 1.03, 0, .3, -.05, hd);
  // face
  const dark = mat(0x2a1a10, { roughness: .6 }), white = mat(0xf2ead8, { roughness: .5 });
  for (const s of [-1, 1]) {
    M(G.sphLo, white, .2, .13, .1, s * .36, .25, .86, hd); M(G.sphLo, mat(0x3f7a6a, { roughness: .3 }), .1, .1, .06, s * .36, .25, .93, hd); M(G.sphLo, dark, .05, .05, .03, s * .36, .25, .98, hd);
    M(G.box, mat(0xb8501a, { roughness: .8 }), .44, .09, .1, s * .37, .45, .88, hd).rotation.z = s * .12;
  }
  const nose = M(G.coneLo, skin, .16, .55, .2, 0, .02, 1.0, hd); nose.rotation.x = .25;
  M(G.box, mat(0x8a2a1a, { roughness: .6 }), .3, .06, .08, 0, -.42, .98, hd);
  // ears: left ear + bandaged right ear
  M(G.sphLo, skin, .12, .25, .16, -.95, .1, 0, hd);
  const ban = mat(0xf6f3ec, { roughness: .9 });
  M(G.sph, ban, .32, .42, .4, .95, .0, 0, hd);
  const wrap = M(G.torus, ban, 1, 1, 1, .66, .05, -.05, hd); wrap.rotation.set(0, PI / 2, -.12); wrap.scale.set(.82, 1.08, 1.6);
  // straw hat
  const hat = grp(hd, 0, .95, -.05); hat.rotation.set(-.08, 0, .06);
  M(G.disc, straw, 2.0, .1, 2.0, 0, 0, 0, hat); M(G.cyl, straw, .95, .9, .95, 0, .45, 0, hat); M(G.cyl, mat(0x2a56b5, { roughness: .6 }), .97, .2, .97, 0, .15, 0, hat);
  M(G.disc, straw, .95, .05, .95, 0, .92, 0, hat);
  // pipe (a wisp of glowing ember)
  const pp = grp(hd, -.12, -.45, .95); pp.rotation.y = -.35; const pipeM = mat(0x5a3418, { roughness: .5 }); M(G.cylLo, dark, .05, .9, .05, 0, -.08, .42, pp).rotation.x = PI / 2.3; M(G.cyl, pipeM, .15, .36, .15, 0, .02, .86, pp); M(G.sphLo, neon(0xff6a20, 1.2), .11, .04, .11, 0, .2, .86, pp).castShadow = false;
  mergeStatic(g);
  function update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(glows, ctx.night); hd.rotation.y = -.25 + .06 * Math.sin(t * .25); }
  return { g, obs: [[-1.4, 0, 1.2], [0, 0, 1.4], [1.4, 0, 1.2], [-2.5, -2.4, .7], [0, -2.4, .7], [2.5, -2.4, .7]], update, height: 7.3, title: 'Self-Portrait with Bandaged Ear' };
}

// 10. Wheatfield with crows
function wheatClumpTex() {
  if (TX.wheatClump) return TX.wheatClump; const S = 128, [c, x] = cnv(S, S), rr = prng(1890); x.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const bx = 8 + rr() * (S - 16), lean = (rr() - .5) * 26, h = S * (.55 + rr() * .42); x.strokeStyle = ['#e3b53a', '#f0cc55', '#c9902a', '#f6e08a', '#a8761d'][i % 5]; x.lineWidth = 2 + rr() * 2.5; x.beginPath(); x.moveTo(bx, S); x.quadraticCurveTo(bx + lean * .3, S - h * .5, bx + lean, S - h); x.stroke(); if (rr() < .6) { x.lineWidth = 4.5; x.beginPath(); x.moveTo(bx + lean, S - h); x.lineTo(bx + lean * 1.1, S - h - 10); x.stroke(); } }
  return (TX.wheatClump = ctex(c));
}
let _crowBody = null, _crowWing = null;
function crowGeos() {
  if (_crowBody) return; _crowBody = mergeGeo([[G.oct, mtx(0, 0, 0, 0, 0, 0, .18, .16, .5)], [G.sphLo, mtx(0, .06, .42, 0, 0, 0, .13, .12, .14)], [G.coneLo, mtx(0, .04, .62, PI / 2, 0, 0, .05, .18, .05)], [G.coneLo, mtx(0, 0, -.55, -PI / 2, 0, 0, .14, .35, .04)]]);
  _crowWing = mergeGeo([[slab([[0, -.2], [.35, -.18], [.75, -.32], [1.05, -.42], [.95, -.2], [.6, .05], [.3, .2], [0, .22]], .03), mtx(0, 0, 0, PI / 2, 0, 0)]]);
}
export function buildWheatfield() {
  const g = new THREE.Group(), glows = [], rr = prng(1890), W = 22, D = 13;
  const fieldM = paintMat(paintTexture('wheat', 1890), { rough: .95 });
  M(uvScale(new THREE.PlaneGeometry(W, D).rotateX(-PI / 2), 3, 2), fieldM, 1, 1, 1, 0, .03, 0, g).castShadow = false;
  // the three paths
  const P0 = [0, 5.6], PATHS = [[0, -6.4, 1.7], [-10.8, -1.2, 1.3], [10.8, -2.4, 1.3]], pathP = [];
  for (const [x1, z1, w] of PATHS) { const dx = x1 - P0[0], dz = z1 - P0[1]; pathP.push([G.box, mtx((P0[0] + x1) / 2, .02, (P0[1] + z1) / 2, 0, Math.atan2(dx, dz), 0, w, .04, Math.hypot(dx, dz) + w)]); }
  M(mergeGeo(pathP), mat(0x9a4a22, { roughness: 1 }), 1, 1, 1, 0, 0, 0, g).castShadow = false;
  const segD = (x, z, x1, z1) => { const dx = x1 - P0[0], dz = z1 - P0[1], u = clamp(((x - P0[0]) * dx + (z - P0[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - P0[0] - dx * u, z - P0[1] - dz * u); };
  // wheat: alpha-tested crossed quads, swaying in a vertex shader
  const wq = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), wg = mergeGeo([[wq, null], [wq, new THREE.Matrix4().makeRotationY(PI / 2)]]);
  const wm = new THREE.MeshStandardMaterial({ map: wheatClumpTex(), alphaTest: .45, side: THREE.DoubleSide, roughness: .9 });
  const uT = { value: 0 };
  wm.onBeforeCompile = (sh) => { sh.uniforms.uT = uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * .35 + instanceMatrix[3].z * .2;\n#else\n float ph = 0.;\n#endif\n transformed.x += sin(uT * 1.6 + ph) * transformed.y * .18; transformed.z += cos(uT * 1.1 + ph) * transformed.y * .08;'); };
  wm.customProgramCacheKey = () => 'mastersWheat';
  const onPath = (x, z) => PATHS.some(([x1, z1, w]) => segD(x, z, x1, z1) < w / 2 + .35);
  const wheat = inst(wg, wm, 420, (i, o) => { let x, z; do { x = (rr() - .5) * W * .96; z = (rr() - .5) * D * .96; } while (onPath(x, z)); o.position.set(x, 0, z); o.rotation.y = rr() * PI; const s = 1.1 + rr() * .7; o.scale.set(s * 1.1, s, s * 1.1); });
  wheat.castShadow = false; g.add(wheat);
  // stormy sky backdrop (curved screen)
  const sky = paintMat(paintTexture('storm', 1890), { rough: .8, glow: [0, .5], side: THREE.DoubleSide }); glows.push(sky);
  const scr = new THREE.CylinderGeometry(16, 16, 7.5, 24, 1, true, PI - .75, 1.5); uvScale(scr, 2, 1);
  M(scr, sky, 1, 1, 1, 0, 3.75 + .4, 9.5, g);
  const frame = mat(0x1a1a2a, { roughness: .7 }), fp = [];
  for (let i = 0; i <= 4; i++) { const a = PI - .75 + i / 4 * 1.5; fp.push([G.box, mtx(Math.sin(a) * 16.1, 4.1, 9.5 + Math.cos(a) * 16.1, 0, a, 0, .25, 8.2, .25)]); }
  M(mergeGeo(fp), frame, 1, 1, 1, 0, 0, 0, g);
  // crows (instanced bodies & wings)
  crowGeos(); const NC = 12, cm = mat(0x111114, { roughness: .5 });
  const bodies = new THREE.InstancedMesh(_crowBody, cm, NC), wl = new THREE.InstancedMesh(_crowWing, cm, NC), wr = new THREE.InstancedMesh(_crowWing, cm, NC);
  for (const m of [bodies, wl, wr]) { m.castShadow = true; m.frustumCulled = false; g.add(m); }
  const crows = []; for (let i = 0; i < NC; i++) crows.push({ cx: (rr() - .5) * 10, cz: -2 + (rr() - .5) * 6, r: 3 + rr() * 5, h: 5 + rr() * 6, sp: (.35 + rr() * .3) * (rr() < .5 ? -1 : 1), ph: rr() * TAU, fl: 6 + rr() * 3, s: .85 + rr() * .35 });
  const eul = new THREE.Euler();
  function update(dt, t, ctx) {
    ctx = ctx || NOCTX; uT.value = t; glowUpd(glows, ctx.night);
    for (let i = 0; i < NC; i++) {
      const c = crows[i], a = c.ph + t * c.sp, x = c.cx + Math.cos(a) * c.r, z = c.cz + Math.sin(a) * c.r * .7, y = c.h + Math.sin(t * .9 + c.ph) * .8;
      const yaw = Math.atan2(-Math.sin(a) * c.sp, Math.cos(a) * c.sp * .7), bank = -.35 * Math.sign(c.sp), flap = .15 + Math.sin(t * c.fl + c.ph) * .55;
      _o3.position.set(x, y, z); _o3.rotation.set(0, yaw, bank); _o3.scale.setScalar(c.s); _o3.updateMatrix(); bodies.setMatrixAt(i, _o3.matrix);
      _m1.copy(_o3.matrix);
      _o3.position.set(.12, .05, 0); _o3.rotation.set(0, 0, flap); _o3.scale.setScalar(1); _o3.updateMatrix(); _o3.matrix.premultiply(_m1); wl.setMatrixAt(i, _o3.matrix);
      _o3.position.set(-.12, .05, 0); _o3.rotation.set(0, PI, -flap); _o3.updateMatrix(); _o3.matrix.premultiply(_m1); wr.setMatrixAt(i, _o3.matrix);
    }
    bodies.instanceMatrix.needsUpdate = wl.instanceMatrix.needsUpdate = wr.instanceMatrix.needsUpdate = true;
  }
  update(0, 0, NOCTX); mergeStatic(g);
  const obs = []; for (let i = 0; i <= 4; i++) { const a = PI - .75 + i / 4 * 1.5; obs.push([Math.sin(a) * 16.1, 9.5 + Math.cos(a) * 16.1, .3]); }
  return { g, obs, update, height: 11.5, title: 'Wheatfield with Crows' };
}

// ============================================================ shared by the two new gardens
const FAR = new THREE.Vector3(0, 0, 400), NEAR = new THREE.Vector3(0, 0, 3);
const PROBES = [{ night: 1, playerPos: FAR }, { night: 0, playerPos: NEAR }, { night: .5, playerPos: NEAR }, { night: 1, playerPos: NEAR }];
const done = (b, o) => K.bake(b, Object.assign({ probes: PROBES, height: 7 }, o || {}));
const { put, quiet, rbox, PT, WD, CL, MT, lampBall, hornTube, puffy, curvy, star } = K;
const pad = (pts, d, bev = .04) => K.slab(pts, d, bev);
const nearK = (g, ctx, r) => { if (!ctx.playerPos) return 0; _v1.copy(ctx.playerPos); g.worldToLocal(_v1); return _v1.x * _v1.x + _v1.z * _v1.z < r * r ? 1 : 0; };
const rod = (p, a, b, r, m) => { const o = put(G.cyl, m, p); return K.placeSeg(o, V3(a), V3(b), r); };

// ============================================================ THE MIRROR CANYON
// Seven leaning mirrors in a gorge of layered sandstone. They are honest, but they are honest about somewhere else.
// One painted sheet holds the eight views the mirrors show instead of you.
function elsewhereTex() {
  if (TX.elsewhere) return TX.elsewhere; const S = 512, [c, x] = cnv(S * 4, S * 2), rr = prng(71);
  const sky = (a, b, m, d) => { const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, a); g.addColorStop(m, b); g.addColorStop(1, d || b); x.fillStyle = g; x.fillRect(0, 0, S, S); };
  const hill = (y, a, f, ph, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, S); for (let i = 0; i <= 64; i++) x.lineTo(i * 8, y + a * Math.sin(i * .098 * f + ph) + a * .4 * Math.sin(i * .098 * f * 2.3 + ph * 2)); x.lineTo(S, S); x.fill(); };
  const blob = (cx, cy, rx, ry, col, rot = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, TAU); x.fill(); };
  const V = [
    () => { sky('#ff9d7a', '#ffe0a8', .5, '#2f8fa8'); blob(360, 215, 48, 48, '#fff3c8'); for (let i = 0; i < 9; i++) hill(262 + i * 28, 7 + i, 3 + i * .4, i * 2, ['#2f9aa8', '#268a9c', '#1f7890', '#1a6a86', '#175c78'][i % 5]); x.fillStyle = '#fff4dc'; x.beginPath(); x.moveTo(150, 262); x.lineTo(150, 130); x.lineTo(238, 252); x.fill(); x.fillStyle = '#ff5f6d'; x.beginPath(); x.moveTo(140, 262); x.lineTo(140, 160); x.lineTo(88, 250); x.fill(); x.fillStyle = '#7a3a2a'; x.beginPath(); x.moveTo(80, 266); x.lineTo(236, 266); x.lineTo(206, 300); x.lineTo(110, 300); x.fill(); },   // the sea, one small boat
    () => { sky('#140c3a', '#5a3a9a', .8, '#8a5ac0'); for (let i = 0; i < 90; i++) blob(rr() * S, rr() * 330, 1 + rr() * 2.4, 1 + rr() * 2.4, rr() > .5 ? '#ffffff' : '#ffd9a0'); blob(330, 140, 70, 70, '#fff0c0'); blob(300, 122, 62, 62, '#35207a'); hill(380, 26, 1.6, 0, '#3a2470'); hill(430, 22, 2.2, 2, '#241450'); },   // the night before
    () => { sky('#a8c8e8', '#eef6ff', .7); hill(330, 30, 1.7, 1, '#d8e8f8'); hill(400, 24, 2.1, 3, '#ffffff'); for (const [a, h] of [[120, 170], [300, 120], [410, 190]]) { x.strokeStyle = '#3f9a72'; x.lineWidth = 34; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, 420); x.lineTo(a, 420 - h); x.moveTo(a, 350); x.lineTo(a + 48, 350); x.lineTo(a + 48, 310); x.stroke(); blob(a, 402 - h, 22, 13, '#ffffff'); blob(a + 48, 296, 20, 11, '#ffffff'); } for (let i = 0; i < 130; i++) blob(rr() * S, rr() * S, 2 + rr() * 4, 2 + rr() * 4, '#ffffff'); },   // snow on the cactuses
    () => { sky('#0f5a4a', '#5fb870', .75, '#1c6a48'); for (let i = 0; i < 46; i++) { const a = rr() * S, b = rr() * S; x.save(); x.translate(a, b); x.rotate(rr() * TAU); blob(0, 0, 70, 20, ['#1f7a52', '#2f9a5a', '#7ac85a', '#145a44'][i % 4]); x.strokeStyle = 'rgba(255,255,200,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-60, 0); x.lineTo(60, 0); x.stroke(); x.restore(); } blob(270, 250, 46, 66, '#ff5a4a', .3); blob(300, 184, 34, 32, '#ff5a4a'); blob(246, 330, 16, 70, '#ffc93f', .3); blob(310, 178, 12, 12, '#fff'); blob(313, 178, 5, 5, '#111'); blob(338, 196, 18, 11, '#ffd23f', .5); },   // a jungle, one parrot, not impressed
    () => { sky('#ffb27a', '#ffd9b8', .6); for (let i = 0; i < 8; i++) { const w = 60 + rr() * 40, h = 130 + rr() * 210, a = i * 64 - 10; x.fillStyle = ['#7a4a8a', '#a85a7a', '#c87a6a', '#5a4a8a'][i % 4]; x.fillRect(a, S - h, w, h); for (let k = 0; k < h / 34 - 1; k++) for (let q = 0; q < 2; q++) { x.fillStyle = (i * 3 + k + q) % 3 ? '#ffe9a8' : '#4a3060'; x.fillRect(a + 12 + q * 26, S - h + 16 + k * 34, 14, 18); } } x.strokeStyle = '#4a3040'; x.lineWidth = 3; x.beginPath(); x.moveTo(20, 170); x.quadraticCurveTo(250, 230, 500, 150); x.stroke(); ['#ff5f8a', '#46c8d8', '#ffffff', '#ffd23f', '#9b6bff'].forEach((q, i) => { x.fillStyle = q; x.fillRect(80 + i * 78, 194 + Math.sin(i * 1.2) * 8, 46, 58); }); },   // washing day over the roofs of a town
    () => { sky('#5ab0f0', '#d8f0ff', .8); for (let i = 0; i < 26; i++) blob(rr() * S, 380 + rr() * 130, 70, 36, i % 3 ? '#ffffff' : '#e4f0fc'); const bx = 240, by = 180; for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#ffd23f' : '#ff4fa8'; x.beginPath(); x.ellipse(bx, by, 100 * Math.cos(i * PI / 12) + 2, 112, 0, i % 2 ? 0 : 0, TAU); x.fill(); } x.strokeStyle = '#6a4a2a'; x.lineWidth = 3; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(bx + q * 62, by + 86); x.lineTo(bx + q * 20, by + 150); x.stroke(); } x.fillStyle = '#a86a3a'; x.fillRect(bx - 24, by + 148, 48, 36); },   // above the weather
    () => { sky('#1a7a9a', '#0f3f6a', .9); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(200,255,250,.10)'; x.beginPath(); x.moveTo(60 + i * 80, 0); x.lineTo(100 + i * 80, 0); x.lineTo(40 + i * 96, S); x.lineTo(-40 + i * 96, S); x.fill(); } for (const [a, b, r, q] of [[150, 170, 58, '#ffb0d0'], [340, 260, 74, '#ffd9a0'], [230, 380, 40, '#b8f4e8']]) { x.strokeStyle = q; x.lineWidth = 6; for (let i = -2; i <= 2; i++) { x.beginPath(); for (let k = 0; k < 9; k++) x.lineTo(a + i * r * .3 + 8 * Math.sin(k + i), b + k * r * .22); x.stroke(); } x.fillStyle = q; x.beginPath(); x.arc(a, b, r, PI, 0); x.quadraticCurveTo(a, b + r * .3, a - r, b); x.fill(); } for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(220,255,255,.6)'; x.lineWidth = 2; x.beginPath(); x.arc(rr() * S, rr() * S, 2 + rr() * 8, 0, TAU); x.stroke(); } },   // under a lake that is not there any more
    () => { sky('#6a5a9a', '#c89ab0', .8, '#7a5a80'); hill(420, 8, 2, 1, '#5a4270'); [['#ff5f6d', 110, 300, 78], ['#ffd23f', 260, 260, 92], ['#46c8d8', 408, 310, 74]].forEach(([q, a, b, r]) => { x.fillStyle = '#3a2a4a'; x.fillRect(a - 3, b, 7, 130); x.fillStyle = q; x.beginPath(); x.arc(a, b, r, PI, 0); for (let i = 0; i < 4; i++) x.arc(a + r - (i + .5) * r / 2, b, r / 4, 0, PI, true); x.fill(); }); x.strokeStyle = 'rgba(230,240,255,.55)'; x.lineWidth = 3; for (let i = 0; i < 120; i++) { const a = rr() * S, b = rr() * S; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 7, b + 26); x.stroke(); } },   // rain, three umbrellas, a queue for nothing
  ];
  V.forEach((f, i) => { x.save(); x.translate((i % 4) * S, (i >> 2) * S); x.beginPath(); x.rect(0, 0, S, S); x.clip(); f(); for (const [o, w, al] of [[60, 60, .26], [150, 18, .3], [400, 90, .13]]) { x.fillStyle = `rgba(255,255,255,${al})`; x.beginPath(); x.moveTo(o + 160, 0); x.lineTo(o + 160 + w, 0); x.lineTo(o + w - 160, S); x.lineTo(o - 160, S); x.fill(); } x.restore(); });
  return (TX.elsewhere = ctex(c));
}
let GLASS = null;
const glass = () => GLASS || (GLASS = paintMat(elsewhereTex(), { rough: .16, metal: .25, glow: [.16, .8] }));
// a pane cut to any outline; view 0..7. It fills its cell without stretching.
function paneGeo(pts, view, upside) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))), p = geo.attributes.position, uv = geo.attributes.uv; geo.computeBoundingBox(); const b = geo.boundingBox, s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) * 1.03, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (view % 4 + .5 + (p.getX(i) - cx) / s) / 4, (1 - (view >> 2) + .5 + (p.getY(i) - cy) / s * (upside ? -1 : 1)) / 2); return geo;
}
const STONE = [0xc8553d, 0xe8806a, 0xf6b98a, 0xfbe3c0, 0xa84a62, 0xefa070], RIM = [0x46f1ff, 0xff4fa8, 0xffd23f, 0x9b6bff, 0x2ee59d];
// a leaning pillar of layered sandstone, worn round by wind that no longer blows here
function gorge(p, x, z, w, d, h, o = {}) {
  const r = prng(o.seed || 3), n = o.n || Math.max(3, Math.round(h / .75)), lx = o.lx || 0, lz = o.lz || 0, waist = o.waist ?? .16; let y = o.y || 0;
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, hh = h / n * (.8 + .4 * r()), k = 1 - waist * Math.sin(u * PI) + .16 * (r() - .5), q = put(rbox(w * k, hh * 1.14, d * k * (.95 + .1 * r()), Math.min(hh * .42, .3)), CL(STONE[(i * 2 + (o.seed || 0)) % 6]), p, x + lx * u * h, y + hh / 2, z + lz * u * h); q.rotation.y = .16 * (r() - .5); y += hh; if (i % 3 === 1) put(rbox(w * k * 1.03, .06, d * k * 1.03, .03), CL(0x2f9a94), p, x + lx * u * h, y, z + lz * u * h).rotation.y = q.rotation.y; }
  return y;
}
const chain = (o, f) => { f(o); return o; };
// one framed mirror: { pts, view, frame colour, rim colour, fw frame width, d depth }. Panes are collected in `set` and become one mesh.
function looking(p, set, pts, view, x, y, z, rx, ry, rz, o = {}) {
  const f = grp(p, x, y, z); f.rotation.set(rx, ry, rz); const d = o.d || .26, big = grow(pts, o.fw || .22);
  put(pad(big, d, Math.min(.07, d * .3)), PT(o.frame ?? 0xe0a93c), f); if (o.rim !== null) quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(grow(pts, .035).map(q => new THREE.Vector3(q[0], q[1], d / 2 + .015)), true, 'catmullrom', .25), Math.min(90, pts.length * 3), .045, 5, true), neon(o.rim ?? RIM[view % 5], .9), f));
  f.updateMatrix(); set.push([paneGeo(pts, view), chain(f.matrix.clone(), m => m.multiply(mtx(0, 0, d / 2 + .02)))]); if (o.back != null) { set.push([paneGeo(pts, o.back), chain(f.matrix.clone(), m => m.multiply(mtx(0, 0, -d / 2 - .02, 0, PI)))]); }
  return f;
}
const panes = (p, set) => { const m = M(mergeGeo(set), glass(), 1, 1, 1, 0, 0, 0, p); m.castShadow = false; return m; };
const shard = (w, h, seed, n = 7) => { const r = prng(seed), o = []; for (let i = 0; i < n; i++) { const a = -PI / 2 + i / n * TAU + (r() - .5) * .3; o.push([Math.cos(a) * w / 2 * (.85 + .3 * r()), Math.sin(a) * h / 2 * (.85 + .3 * r())]); } return o; };
const oval = (rx, ry, n = 30) => K.ell(rx, ry, n);
// pebbles and mirror crumbs around a foot
function crumbs(p, r0, r1, n, seed) { const r = prng(seed); for (let i = 0; i < n; i++) { const a = r() * TAU, q = r0 + (r1 - r0) * r(), s = .1 + r() * .2; put(puffy(s, .1, i, 8, 6), CL(STONE[i % 6]), p, Math.cos(a) * q, s * .35, Math.sin(a) * q).scale.y = .7; } }

// 11. Seven Weathers: a stack of mirrors, each sure about its own forecast
export function buildSevenWeathers() {
  const g = new THREE.Group(), set = [], turn = [], views = [6, 0, 7, 2, 1, 3, 5]; put(rbox(2.7, .5, 2.4, .18), CL(STONE[0]), g, 0, .22, 0); crumbs(g, 1.6, 2.1, 9, 5);
  for (let i = 0; i < 7; i++) {
    const y = 1.12 + i * 1.33, w = 2.55 - i * .14, p = grp(g, .13 * Math.sin(i * 2.1), y, 0); p.rotation.y = .34 * Math.sin(i * 1.9); const sp = i % 3 === 2, own = sp ? [] : set, q = sp ? grp(p) : p;
    put(rbox(w * .62, 1.3, .95, .26), CL(STONE[(i * 2 + 1) % 6]), q); const pts = i % 2 ? curvy([[-w / 2, -.35], [0, -.56], [w / 2, -.35], [w * .46, .4], [0, .55], [-w * .46, .4]], 26) : shard(w, 1.12, i + 3, 9);
    const a = looking(sp ? q : g, own, pts, views[i], 0, 0, .52, 0, 0, 0, { frame: [0xe8806a, 0xffd9a0, 0x7a4f9a, 0x2f9a94, 0xffb35a][i % 5], fw: .15, d: .2 }), b = looking(sp ? q : g, own, pts, views[(i + 3) % 7], 0, 0, -.52, 0, PI, 0, { frame: [0x2f9a94, 0xe8806a, 0xffb35a][i % 3], fw: .15, d: .2 });
    if (!sp) { for (const [f, s] of [[a, 1], [b, -1]]) { set.splice(-2, 1); f.removeFromParent(); p.add(f); p.updateMatrix(); f.updateMatrix(); set.push([paneGeo(pts, s > 0 ? views[i] : views[(i + 3) % 7]), chain(p.matrix.clone().multiply(f.matrix), m => m.multiply(mtx(0, 0, .12)))]); } } else { panes(q, own); turn.push(q); }
  }
  // the instrument on top measures all of them and gives up
  const v = grp(g, .08, 9.98, 0); put(G.cyl, K.BRASS(), v, 0, .1, 0).scale.set(.06, .7, .06); put(pad(curvy([[-.8, -.1], [.2, -.1], [.2, -.3], [.8, 0], [.2, .3], [.2, .1], [-.8, .1]], 24), .1, .03), K.BRASS(), v, 0, .3, 0); put(new THREE.SphereGeometry(.36, 14, 6, 0, TAU, 0, PI * .5), PT(0xff4fa8), v, 0, .48, 0); lampBall(v, 0xffd23f, .1, 0, .84, 0, 1.4);
  panes(g, set); mergeStatic(g); const gl = [glass()];
  return done({ g, obs: [[0, 0, 1.45]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); turn.forEach((q, i) => { q.rotation.y = (i ? -1 : 1) * t * .16; }); v.rotation.y = 1.4 * Math.sin(t * .3) + .5 * Math.sin(t * 1.1); }, height: 11.1, title: 'Seven Weathers' }, { lights: [[0, 3, 2.4, 0x46f1ff, 3], [0, 7, -2.4, 0xff4fa8, 3], [0, .6, 2, 0xffb35a, 2]] });
}

// 12. The Second Opinion: a giant's hand mirror, left standing in the sand with the comb and the brush. It nods.
export function buildSecondOpinion() {
  const g = new THREE.Group(), set = [], rose = PT(0xd8486a), cream = PT(0xffe9d0), brass = K.BRASS(); crumbs(g, .8, 2.4, 10, 9);
  put(puffy(.95, .08, 2, 16, 9), CL(STONE[2]), g, 0, .05, 0).scale.y = .4; put(K.lathe([[.5, 0], [.36, .4], [.3, 1.3], [.42, 1.7], [.3, 2.0], [.34, 2.9], [.55, 3.2]], 20), rose, g, 0, .1, 0); for (const y of [1.8, 3.0]) put(new THREE.TorusGeometry(.4, .07, 6, 20).rotateX(PI / 2), brass, g, 0, y, 0);
  const h = grp(g, 0, 3.3, 0); put(pad(oval(2.32, 2.72, 40), .5, .16), rose, h, 0, 2.75, 0); const f = looking(h, set, oval(1.85, 2.25, 40), 5, 0, 2.75, .1, 0, 0, 0, { frame: 0xffe9d0, fw: .16, d: .48, rim: 0xffd9a0 }); void f;
  // the back is where it keeps its opinions: a carved smile, an eyebrow, a heart
  put(hornTube([[-.8, 2.4, -.3], [0, 1.9, -.34], [.8, 2.4, -.3]], .1, 14, 7), brass, h); for (const s of [-1, 1]) { put(puffy(.24, 0, 1, 12, 8), brass, h, s * .7, 3.35, -.28).scale.z = .4; put(hornTube([[s * .35, 3.75 + (s > 0 ? .25 : 0), -.3], [s * .75, 3.95 + (s > 0 ? .25 : 0), -.32], [s * 1.1, 3.75 + (s > 0 ? .25 : 0), -.3]], .07, 8, 6), brass, h); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; lampBall(h, i % 2 ? 0xffd9a0 : 0xff9ac0, .1, Math.sin(a) * 2.2, 2.75 + Math.cos(a) * 2.6, .24, 1); } put(pad(K.heart(.36), .22, .06), PT(0xffd23f), h, 0, 5.52, .1);
  // comb (some teeth are taking a break) and brush
  const c = grp(g, -1.6, 0, -.6); c.rotation.set(.06, .5, .14); put(rbox(.5, 2.9, .22, .1), PT(0x2f9a94), c, 0, 1.3, 0); for (let i = 0; i < 10; i++) if (i !== 3 && i !== 6) put(rbox(.6, .14, .14, .05), PT(0x46c8b8), c, -.5, .7 + i * .22, 0); const b = grp(g, 1.6, 0, -.6); b.rotation.set(.05, -.6, -.16); put(hornTube([[0, 0, 0], [0, 1.2, 0]], [.16, .2], 6, 9), PT(0x7a4f9a), b); put(pad(oval(.5, .85, 24), .3, .1), PT(0x7a4f9a), b, 0, 1.95, 0); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .08 * Math.sqrt(i); put(G.cone, cream, b, Math.cos(a) * r * .9, 1.95 + Math.sin(a) * r * 1.5, .28, PI / 2).scale.set(.045, .36, .045); }
  panes(h, set); mergeStatic(g); const gl = [glass()]; let k = 0;
  return done({ g, obs: [[0, 0, .8], [-1.6, -.6, .5], [1.6, -.6, .5]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); k += (nearK(g, ctx, 9) - k) * Math.min(1, dt * 1.5); h.rotation.x = -.06 + (.015 + .075 * k) * Math.sin(t * (1.6)); h.rotation.z = .03 * Math.sin(t * .5); }, height: 9.0, title: 'The Second Opinion' }, { lights: [[0, 5.5, 3, 0xffd9a0, 4], [0, 1, 2, 0xff4fa8, 2.5], [0, 5, -2.6, 0xffb35a, 3]] });
}

// 13. Echo Chimes: says everything back, one beat late
export function buildEchoChimes() {
  const g = new THREE.Group(), gl = [glass()], hang = []; gorge(g, -1.55, 0, 1.25, 1.25, 7.15, { seed: 4, lx: -.02 }); gorge(g, 1.55, 0, 1.25, 1.25, 7.15, { seed: 8, lx: .03 }); crumbs(g, 1.2, 3.1, 12, 3);
  for (let i = 0; i < 5; i++) put(rbox(1.3, .85, 1.35, .28), CL(STONE[(i * 2 + 1) % 6]), g, -2.1 + i * 1.05, 7.15 + .5 * Math.sin(i / 4 * PI) , 0, 0, .1 * Math.sin(i * 2), .22 - i * .11); put(rbox(.5, .5, .5, .1), PT(0xffd23f), g, .1, 8.2, 0, .5, .6, .2);
  // the listening stone, with an ear on it
  put(K.lathe([[0, 0], [.95, .02], [.9, .3], [.7, .5], [.72, .95], [.86, 1.1], [.8, 1.25], [0, 1.28]], 22), CL(STONE[3]), g); put(hornTube([[.1, 1.25, 0], [.12, 1.65, .05], [.1, 2.1, .3], [.05, 2.25, .75]], t => .1 + .42 * t * t * t, 16, 14, false), K.BRASS(), g); quiet(put(new THREE.TorusGeometry(.5, .05, 6, 22), neon(0xff4fa8, 1), g, .05, 2.26, .78, -.35));
  for (let k = 0; k < 3; k++) { const p = grp(g, 0, 7.0, (k - 1) * .32), set = []; for (let i = 0; i < 3; i++) { const x = -1.05 + i * .8 + k * .26, L = 1.1 + ((i * 2 + k) % 4) * .55, w = .52, h = 1.15 - (i % 2) * .25; rod(p, [x, 0, 0], [x, -L, 0], .02, WD(0x6a4a3a)); looking(p, set, shard(w, h, i * 3 + k + 1, 6), (i * 3 + k) % 8, x, -L - h / 2, 0, 0, .4 * Math.sin(i + k), 0, { frame: [0xffd9a0, 0x2f9a94, 0xe8806a][(i + k) % 3], fw: .07, d: .1, rim: null, back: (i + k * 2 + 4) % 8 }); lampBall(p, RIM[(i + k) % 5], .08, x, -L, .02, 1.2); } panes(p, set); hang.push(p); }
  mergeStatic(g); let k = 0;
  return done({ g, obs: [[-1.5, 0, .7], [0, 0, .9], [1.5, 0, .7]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); k += (nearK(g, ctx, 8) - k) * Math.min(1, dt * 1.2); hang.forEach((p, i) => { p.rotation.x = (.04 + .16 * k) * Math.sin(t * 1.7 - i * .9); p.rotation.z = (.02 + .05 * k) * Math.sin(t * 1.3 - i * .9); }); }, height: 8.6, title: 'Echo Chimes' }, { lights: [[0, 4.5, 1.8, 0x46f1ff, 3], [0, 2.4, 2, 0xff4fa8, 3], [0, 5, -2, 0xffb35a, 3]] });
}

// 14. The Whale Is Passing: a folding screen of five mirrors. The same whale has been crossing it for years.
function passingTex() {
  if (TX.passing) return TX.passing; const W = 2048, H = 512, [c, x] = cnv(W, H), rr = prng(5), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7ae0d8'); g.addColorStop(.35, '#2f9ab0'); g.addColorStop(1, '#143a72'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(230,255,240,.09)'; const a = i * 79; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + 40, 0); x.lineTo(a - 60, H); x.lineTo(a - 150, H); x.fill(); }
  for (let i = 0; i <= 64; i++) { const h = 40 + 24 * Math.sin(i / 64 * TAU * 4) + 14 * Math.sin(i / 64 * TAU * 9); x.fillStyle = i % 2 ? '#1c5a7a' : '#184f70'; x.fillRect(i * 32, H - h, 33, h); } for (let i = 0; i < 40; i++) { const a = rr() * W, h = 50 + rr() * 90; x.strokeStyle = ['#ff7a8a', '#ffb35a', '#2fb08a', '#c86ab8'][i % 4]; x.lineWidth = 10; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, H); x.quadraticCurveTo(a + 24, H - h * .6, a - 6, H - h); x.stroke(); }
  // the whale: striped jumper, small hat, in no hurry
  const wx = 700, wy = 235; x.fillStyle = '#27406e'; x.beginPath(); x.moveTo(wx - 330, wy + 10); x.bezierCurveTo(wx - 330, wy - 150, wx + 60, wy - 190, wx + 300, wy - 10); x.bezierCurveTo(wx + 350, wy + 20, wx + 400, wy - 60, wx + 460, wy - 70); x.bezierCurveTo(wx + 450, wy - 10, wx + 470, wy + 40, wx + 440, wy + 70); x.bezierCurveTo(wx + 390, wy + 30, wx + 330, wy + 60, wx + 280, wy + 60); x.bezierCurveTo(wx + 40, wy + 170, wx - 300, wy + 150, wx - 330, wy + 10); x.fill();
  x.save(); x.clip(); for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#ffb347' : '#ffe9b8'; x.fillRect(wx - 90 + i * 38, wy - 200, 38, 420); } x.fillStyle = '#cfe4ee'; x.beginPath(); x.ellipse(wx - 230, wy + 110, 170, 60, .1, 0, TAU); x.fill(); x.restore(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(wx - 235, wy - 5, 17, 0, TAU); x.fill(); x.fillStyle = '#10182c'; x.beginPath(); x.arc(wx - 240, wy - 3, 9, 0, TAU); x.fill(); x.strokeStyle = '#10182c'; x.lineWidth = 6; x.beginPath(); x.arc(wx - 275, wy + 25, 44, .2, 1.4); x.stroke(); x.fillStyle = '#ff5f8a'; x.fillRect(wx - 230, wy - 128, 78, 14); x.fillRect(wx - 214, wy - 168, 48, 44);
  for (let i = 0; i < 46; i++) { const a = rr() * W, b = 60 + rr() * 330, s = 7 + rr() * 9, q = ['#ffd23f', '#ff9ac0', '#fff0d8', '#ff7a4a'][i % 4]; if (Math.abs(a - 740) < 440) continue; x.fillStyle = q; x.beginPath(); x.ellipse(a, b, s * 1.5, s * .8, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(a + s * 1.2, b); x.lineTo(a + s * 2.4, b - s); x.lineTo(a + s * 2.4, b + s); x.fill(); }
  const t = ctex(c, true); return (TX.passing = t);
}
export function buildWhalePassing() {
  const g = new THREE.Group(), tx = passingTex(), gm = paintMat(tx, { rough: .16, metal: .2, glow: [.16, .85] }), set = [], P = [[-5.6, -.9], [-3.3, .6], [-1.1, -.9], [1.1, .8], [3.4, -.7], [5.6, .7]], teal = PT(0x1f7a8a), coral = PT(0xff7a5e), brass = K.BRASS(), HH = [6.3, 7.0, 7.5, 7.0, 6.3]; let u0 = 0;
  for (let i = 0; i < 5; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), h = HH[i], p = grp(g, (ax + bx) / 2, 0, (az + bz) / 2); p.rotation.y = -Math.atan2(bz - az, bx - ax); p.rotation.x = -.045; const w = L - .3, top = []; for (let k = 0; k <= 12; k++) { const u = k / 12; top.push([w / 2 - u * w, h - .5 + .42 * Math.sin(u * PI)]); } const out = [[-w / 2, .7], [w / 2, .7], ...top];
    put(pad(grow(out, .2), .34, .1), i % 2 ? coral : teal, p); quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(grow(out, .03).map(q => new THREE.Vector3(q[0], q[1], .19)), true, 'catmullrom', .12), 70, .05, 5, true), neon(i % 2 ? 0xffd9a0 : 0x7af0e0, .9), p));
    const geo = new THREE.ShapeGeometry(new THREE.Shape(out.map(q => new THREE.Vector2(q[0], q[1])))), q = geo.attributes.position, uv = geo.attributes.uv; for (let k = 0; k < q.count; k++) uv.setXY(k, u0 + (q.getX(k) + w / 2) / 14, (q.getY(k) - .5) / 7.4); u0 += L / 14; p.updateMatrix(); set.push([geo, chain(p.matrix.clone(), m => m.multiply(mtx(0, 0, .185)))]);
    // the back is planks, and a chalked count of whales seen: one
    for (let k = 0; k < 4; k++) put(rbox(w * .23, h - 1.5, .08, .03), WD(k % 2 ? 0xb87a4a : 0xa86a3e), p, -w * .36 + k * w * .24, h / 2 + .1, -.2); if (i === 2) { put(rbox(1.3, .8, .06, .03), CL(0x24382f), p, 0, 3.4, -.27); put(rbox(.06, .45, .04, .01), CL(0xfff4e0), p, .2, 3.4, -.31, 0, 0, .1); }
    put(pad(star(5, .3, .15), .16, .04), PT(0xffd23f), p, 0, h + .12, .05);
  }
  for (const [x, z] of P) { put(hornTube([[x, 0, z], [x, 6.4, z]], .13, 6, 9), brass, g); put(puffy(.24, 0, 1, 12, 8), PT(0xffd9a0), g, x, 6.55, z); } for (const [x, z] of [[-4.2, -.4], [-1.6, -.4], [1.2, .5], [4, .5]]) put(rbox(.95, .5, 1.3, .18), CL(STONE[4]), g, x, .22, z);
  // a tail made it out of the last mirror
  const tail = grp(g, 0, 7.55, .1); put(hornTube([[0, -.6, 0], [0, .2, 0], [.05, .7, .08]], [.42, .16], 8, 10), PT(0x3a5a94), tail); for (const s of [-1, 1]) put(pad(curvy([[0, -.05], [.5, .2], [1.05, .55], [.95, .1], [.55, -.18]].map(q => [q[0] * s, q[1]]), 18), .16, .05), PT(0x3a5a94), tail, 0, .72, .08); quiet(put(new THREE.TorusGeometry(.62, .05, 5, 22).rotateX(PI / 2), neon(0x7af0e0, 1), g, 0, 7.6, .1)); crumbs(g, 2, 5.5, 12, 6);
  const m = M(mergeGeo(set), gm, 1, 1, 1, 0, 0, 0, g); m.castShadow = false; mergeStatic(g); const gl = [gm];
  return done({ g, obs: [[-4.35, -.1, 1.3], [-1.75, -.1, 1.3], [1.35, .05, 1.45], [4.35, 0, 1.35]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); tx.offset.x = (t * .012) % 1; tail.rotation.x = .28 * Math.sin(t * .9); tail.rotation.z = .1 * Math.sin(t * .6); }, height: 8.9, title: 'The Whale Is Passing' }, { lights: [[-3, 3, 2.6, 0x46f1ff, 4], [3, 3, 2.8, 0x46f1ff, 4], [0, 3, -3, 0xffb35a, 4]] });
}

// 15. The Quick Change: a dressing room for people who cannot decide. The mirror goes round so you do not have to.
export function buildQuickChange() {
  const g = new THREE.Group(), set = [], brass = K.BRASS(), plum = PT(0x7a3f8a), pink = PT(0xff7ab0); put(K.lathe([[0, 0], [1.45, 0], [1.5, .16], [1.38, .26], [1.4, .5], [1.28, .6], [0, .62]], 30), plum, g); quiet(put(new THREE.TorusGeometry(1.46, .05, 6, 40).rotateX(PI / 2), neon(0xff4fa8, 1), g, 0, .3, 0));
  const r = grp(g, 0, .62, 0); put(K.lathe([[.5, 0], [.3, .15], [.2, .5], [.3, .8]], 16), brass, r); put(rbox(2.3, .28, .8, .12), pink, r, 0, .9, 0); for (const s of [-1, 1]) { put(rbox(.5, .22, .06, .03), plum, r, s * .55, .9, .42); put(G.knob || G.sph, brass, r, s * .55, .9, .48).scale.setScalar(.06); }
  const wing = [[0, 0, 0, 1.75, 4.6, 0], [-1.42, .26, .62, 1.05, 3.8, 6], [1.42, .26, -.62, 1.05, 3.8, 3]]; for (const e of [1, -1]) for (const [x, z, ry, w, h, v] of wing) { const pts = curvy([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h * .3], [w * .26, h * .46], [0, h / 2 + .08], [-w * .26, h * .46], [-w / 2, h * .3]], 40), q = grp(r, x, 1.15 + h / 2, e * (z + .16)); q.rotation.y = e > 0 ? ry : PI - ry; r.updateMatrix(); q.updateMatrix(); const s2 = []; looking(q, s2, pts, e > 0 ? v : (v + 1) % 8, 0, 0, 0, 0, 0, 0, { frame: w > 1.5 ? 0xffd9a0 : 0xff9ac0, fw: .16, d: .16, rim: null }); set.push([s2[0][0], q.matrix.clone().multiply(s2[0][1])]); for (let i = 0; i < 9; i++) { const a = pts[Math.floor((i + .5) / 9 * pts.length)]; lampBall(q, 0xffe0a8, .1, a[0] * 1.1, a[1] * 1.05, .12, .9); } }
  put(pad(K.heart(.42), .26, .08), PT(0xff4fa8), r, 0, 5.95, 0); panes(r, set);
  // two hat stands. Somebody started a system and somebody else joined in.
  const hats = [[p => { put(K.lathe([[0, .5], [.34, .5], [.36, .06], [.62, .02], [.6, -.02], [0, -.02]], 18), PT(0x46c8b8), p); put(new THREE.TorusGeometry(.36, .05, 5, 18).rotateX(PI / 2), PT(0xffd23f), p, 0, .12, 0); }], [p => { put(G.cone, PT(0xffb35a), p, 0, .45, 0).scale.set(.4, .95, .4); lampBall(p, 0xff4fa8, .13, 0, .95, 0, 1); }], [p => { put(new THREE.SphereGeometry(.46, 16, 8, 0, TAU, 0, PI * .5), PT(0xe84a5a), p); for (let i = 0; i < 6; i++) put(puffy(.08, 0, 1, 8, 6), PT(0xfff4e0), p, .36 * Math.sin(i * 1.05), .24, .36 * Math.cos(i * 1.05)); }], [p => { put(puffy(.5, .05, 3, 16, 9), PT(0x9b6bff), p, .08, .16, 0).scale.y = .4; }]].map(q => q[0]);
  for (const s of [-1, 1]) { const p = grp(g, s * 2.4, 0, -1.8); put(K.lathe([[0, 0], [.42, 0], [.36, .1], [.1, .2], [.09, 2.2], [0, 2.25]], 14), WD(0x8a4a3a), p); let y = 2.2; for (let i = 0; i < 4; i++) { const h = grp(p, .05 * Math.sin(i * 2 + s), y, 0); h.rotation.set(.07 * Math.sin(i * 3), i, .1 * Math.sin(i * 2 + s)); hats[(i + (s > 0 ? 2 : 0)) % 4](h); y += [.52, .62, .45, .32][(i + (s > 0 ? 2 : 0)) % 4]; } for (let i = 0; i < 3; i++) { const a = i * 2.1; put(hornTube([[0, 1.5, 0], [.3 * Math.cos(a), 1.55, .3 * Math.sin(a)], [.42 * Math.cos(a), 1.8, .42 * Math.sin(a)]], .04, 6, 6), brass, p); } put(hornTube([[.3, 1.7, .1], [.36, 1.2, .3], [.2, .8, .42]], [.09, .16], 8, 6), PT([0xffd23f, 0x46c8d8][s > 0 ? 1 : 0]), p); }
  crumbs(g, 1.8, 3.2, 8, 12); mergeStatic(g); const gl = [glass()];
  return done({ g, obs: [[0, 0, 1.35], [-2.4, -1.8, .4], [2.4, -1.8, .4]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); r.rotation.y = t * .22; }, height: 7.0, title: 'The Quick Change' }, { lit: .8, lights: [[0, 1, 2.4, 0xff4fa8, 3], [-2.4, 3, 0, 0xffb35a, 2], [2.4, 3, 0, 0xffb35a, 2]] });
}

// 16. The Standing Puddle: it got up one morning. The duck has not noticed.
export function buildStandingPuddle() {
  const g = new THREE.Group(), set = [], blob = curvy([[0, -3.45], [1.5, -3.1], [2.35, -1.9], [2.05, -.7], [2.6, .7], [2.0, 2.4], [.7, 3.3], [-.7, 2.9], [-1.9, 2.95], [-2.6, 1.5], [-2.1, .1], [-2.5, -1.4], [-1.6, -2.9]], 70), CY = 4.55, wet = PT(0x2f8fc0), wood = WD(0xa8683e);
  for (const s of [-1, 1]) { gorge(g, s * 2.62, 0, 1.0, 1.0, 2.6, { seed: 5 + s, waist: .05 }); put(hornTube([[s * 2.62, 2.4, 0], [s * 2.8, 4.4, -.05], [s * 2.66, 6.2, 0]], [.16, .1], 10, 8), wood, g); for (const y of [3.4, 5.6]) put(hornTube([[s * 2.75, y, 0], [s * 2.3, y - .1, .05]], .05, 4, 6), WD(0xf0d8a0), g); put(rbox(.7, .42, .1, .05), wood, g, s * 2.7, 6.45, .05, 0, 0, s * .1); }
  put(pad(grow(blob, .16), .34, .13), wet, g, 0, CY, 0); quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(grow(blob, .05).map(q => new THREE.Vector3(q[0], q[1], .17)), true), 130, .06, 6, true), neon(0x46f1ff, 1), g, 0, CY, 0)); set.push([paneGeo(blob, 4, true), mtx(0, CY, .19)], [paneGeo(blob, 4, true), mtx(0, CY, -.19, 0, PI)]);
  // rings run across it, the wrong way up
  const rings = [0, 1, 2].map(i => { const q = grp(g, .5, CY + .9, .22); quiet(put(new THREE.TorusGeometry(1, .035, 5, 44), neon(0xd8f8ff, .7), q)); return q; });
  // the duck and a paper boat, floating straight out toward you
  const duck = grp(g, 0, CY, .2), dk = grp(duck, 0, 0, 0); dk.rotation.x = PI / 2; const yel = PT(0xffd23f); put(puffy(.5, .03, 2, 18, 12), yel, dk, 0, .3, 0).scale.set(.85, .72, 1.1); put(puffy(.34, .02, 1, 16, 11), yel, dk, 0, .9, .3); put(rbox(.3, .1, .34, .05), PT(0xff7a2a), dk, 0, .86, .66); put(hornTube([[0, .45, -.4], [0, .75, -.68]], [.2, .05], 6, 8), yel, dk); for (const s of [-1, 1]) { put(G.sph, PT(0x1a1420), dk, s * .17, 1.0, .56).scale.setScalar(.055); put(pad(curvy([[-.3, 0], [.1, .16], [.32, .02], [.08, -.14]], 16), .1, .04), PT(0xffc020), dk, s * .43, .35, -.02, 0, PI / 2); }
  const boat = grp(g, -.8, CY - 1.6, .2), bt = grp(boat); bt.scale.setScalar(1.5); bt.rotation.x = PI / 2; put(pad([[-.6, .32], [.6, .32], [.34, 0], [-.34, 0]], .4, .05), CL(0xfff4e0), bt); put(pad([[-.32, .3], [.32, .3], [0, .85]], .12, .03), CL(0xffe0d0), bt); put(rbox(.03, .4, .03, .01), wood, bt, 0, 1.0, 0); put(pad([[0, 0], [.3, .1], [0, .2]], .03, .01), PT(0xff4fa8), bt, 0, 1.0, 0);
  for (const [x, y, r] of [[2.9, 5.6, .16], [-3.0, 4.6, .13], [1.7, 8.15, .2], [-.4, 7.95, .12]]) put(puffy(r, .02, 1, 12, 9), wet, g, x, y, 0).scale.y = 1.25; crumbs(g, 2.2, 3.8, 10, 21); panes(g, set); mergeStatic(g); const gl = [glass()];
  return done({ g, obs: [[-2.45, 0, 1.15], [2.45, 0, 1.15]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); rings.forEach((q, i) => { const u = (t * .16 + i / 3) % 1; q.position.x = duck.position.x; q.position.y = duck.position.y; q.scale.set(.3 + u * 1.1, .3 + u * 1.1, 1 - u * .9); }); duck.position.set(.85 * Math.sin(t * .21), CY + .6 + 1.0 * Math.sin(t * .13 + 1), .2); dk.rotation.y = Math.sin(t * .21) * 1.4; dk.rotation.z = .08 * Math.sin(t * 1.4); boat.position.set(-.75 + .4 * Math.sin(t * .17), CY - 1.7 + .25 * Math.sin(t * .23), .2); bt.rotation.y = .5 * Math.sin(t * .2); bt.rotation.z = .1 * Math.sin(t * 1.1 + 1); }, height: 8.45, title: 'The Standing Puddle' }, { lights: [[0, 4.6, 3, 0x46f1ff, 4], [0, 1, 2, 0x46f1ff, 3], [0, 4.6, -3, 0xffb35a, 3]] });
}

// 17. Canyon Gate: walk in, walk out, compare. The goat up there can see fourteen goats.
export function buildCanyonGate() {
  const g = new THREE.Group(), set = [], obs = []; for (const s of [-1, 1]) { for (const x of [3.2, 4.6, 6.1]) obs.push([s * x, 0, .8]); gorge(g, s * 3.45, 0, 1.9, 2.0, 7.6, { seed: 6 + s, lx: -s * .035, waist: .1 }); gorge(g, s * 5.1, -.1, 1.9, 1.9, 6.0, { seed: 11 + s, lx: -s * .03 }); gorge(g, s * 6.5, .1, 1.5, 1.6, 3.6, { seed: 15 + s, lx: -s * .05 }); }
  for (let i = 0; i < 7; i++) { const u = i / 6 * 2 - 1; put(rbox(1.35, 1.35 + .3 * (1 - u * u), 1.95, .34), CL(STONE[(i * 2 + 1) % 6]), g, u * 3.1, 8.05 + .75 * (1 - u * u), 0, 0, .1 * Math.sin(i * 2), -u * .3); }
  const V = [[3.35, 2.3, 1.1, 1.5, 2.7, 0], [3.3, 5.3, 1.05, 1.35, 2.2, 1], [5.05, 1.7, 1.05, 1.4, 1.9, 2], [4.95, 4.1, 1.0, 1.25, 1.8, 3], [6.35, 1.5, .95, 1.0, 1.7, 4]], fr = [0xffd9a0, 0x2f9a94, 0x7a4f9a, 0xffb35a, 0xff7a8a];
  for (const s of [-1, 1]) V.forEach(([x, y, z, w, h, k], i) => { const v = (k * 2 + (s > 0 ? 0 : 3)) % 8, pts = (i + (s > 0 ? 1 : 0)) % 2 ? shard(w, h, k * 3 + s + 4, 7) : curvy([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h * .25], [0, h / 2], [-w / 2, h * .25]], 26); looking(g, set, pts, v, s * x, y, z, -.07, -s * .22, s * .06 * Math.sin(k * 2), { frame: fr[(k + (s > 0 ? 2 : 0)) % 5], fw: .14, d: .2 }); looking(g, set, pts, (v + 4) % 8, s * x, y, -z, .07, PI + s * .22, 0, { frame: fr[(k + 1) % 5], fw: .14, d: .2 }); if (i < 2) { const q = looking(g, set, oval(.55, .95, 18), (v + 1) % 8, s * (2.5 - .035 * y), y + .1, 0, 0, -s * PI / 2, 0, { frame: fr[(k + 3) % 5], fw: .1, d: .14 }); void q; } });
  for (const e of [1, -1]) looking(g, set, star(8, .95, .62), e > 0 ? 1 : 5, 0, 8.85, e * 1.05, 0, e > 0 ? 0 : PI, 0, { frame: 0xffd23f, fw: .16, d: .22, rim: 0xffd23f });
  // the goat: resident, unbothered, wears a bell
  const goat = grp(g, 1.0, 9.45, 0), fur = CL(0xfff0dc), dk = PT(0x5a3a4a); goat.rotation.y = .7; put(rbox(.62, .6, 1.15, .24), fur, goat, 0, .75, 0); for (const [x, z] of [[-.2, .4], [.2, .4], [-.2, -.4], [.2, -.4]]) { put(rbox(.15, .55, .15, .05), fur, goat, x, .25, z); put(rbox(.17, .12, .17, .04), dk, goat, x, .04, z); } put(hornTube([[0, 1.1, -.55], [0, 1.25, -.72]], [.1, .05], 4, 6), fur, goat);
  const hd = grp(goat, 0, 1.15, .6); put(rbox(.4, .42, .62, .16), fur, hd, 0, .1, .12); put(G.cone, fur, hd, 0, -.2, .3, PI).scale.set(.08, .3, .08); for (const s of [-1, 1]) { put(hornTube([[s * .1, .28, 0], [s * .17, .55, -.1], [s * .22, .6, -.36]], [.07, .025], 8, 6), PT(0xe0a93c), hd); put(pad(curvy([[0, 0], [.16, .06], [.34, -.04], [.16, -.1]].map(q => [q[0] * s, q[1]]), 12), .06, .02), PT(0xff9ac0), hd, s * .18, .16, 0); put(G.sph, dk, hd, s * .19, .16, .26).scale.setScalar(.05); } lampBall(goat, 0xffd23f, .12, 0, .82, .64, 1.2);
  rod(g, [-6.9, 0, 1.3], [-6.35, 3.7, .9], .06, WD(0xb87a4a)); rod(g, [-6.35, 0, 1.5], [-5.8, 3.7, 1.1], .06, WD(0xb87a4a)); for (let i = 0; i < 7; i++) rod(g, [-6.83 + i * .075, .45 + i * .48, 1.27 - i * .05], [-6.28 + i * .075, .45 + i * .48, 1.45 - i * .05], .045, WD(0xd89a5a)); crumbs(g, 3.2, 7.2, 16, 31);
  for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; lampBall(g, RIM[i % 5], .13, u * 2.35, 7.15 + .55 * (1 - u * u), .7, 1.1); lampBall(g, RIM[(i + 2) % 5], .13, u * 2.35, 7.15 + .55 * (1 - u * u), -.7, 1.1); }
  panes(g, set); mergeStatic(g); const gl = [glass()];
  return done({ g, obs, update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); hd.rotation.y = .7 * Math.sin(t * .37) * Math.sin(t * .11); hd.rotation.x = .06 * Math.sin(t * 2.2); }, height: 11.2, title: 'Canyon Gate' }, { height: 9, lights: [[0, 3, 0, 0xffb35a, 5], [0, 6.5, 0, 0xff4fa8, 3], [-4.5, 2.5, 3, 0x46f1ff, 4], [4.5, 2.5, 3, 0x9b6bff, 4], [-4.5, 2.5, -3, 0x9b6bff, 4], [4.5, 2.5, -3, 0x46f1ff, 4]] });
}

// ============================================================ THE CLOCKWORK ORCHARD
// Brass trees, and time is what grows on them. Nothing here is late; it is only not ripe yet.
const PATINA = [0xe0a93c, 0xc88a34, 0xf0c25a], LEAFB = [0x3f9a72, 0x5ab88a, 0x2f7a68], FRUIT = [[0xff5a4a, 0xffb35a], [0xffc23a, 0xffe08a], [0x9ad84a, 0xd8ff8a], [0xff7ab0, 0xffc0e0]];
const BR = (i = 0) => MT(PATINA[i % 3], .3);
// a chunky gear, flat in the xy plane
function gear(n, R0, d = .16, spokes = 5) { const p = [], th = R0 * .16; for (let i = 0; i < n; i++) for (const [a, r] of [[.04, R0 - th], [.18, R0], [.5, R0], [.64, R0 - th]]) { const q = (i + a) / n * TAU; p.push([Math.cos(q) * r, Math.sin(q) * r]); } const holes = []; for (let i = 0; i < spokes; i++) { const a0 = (i + .16) / spokes * TAU, a1 = (i + .84) / spokes * TAU, h = []; for (let k = 0; k <= 4; k++) { const q = a0 + (a1 - a0) * k / 4; h.push([Math.cos(q) * R0 * .68, Math.sin(q) * R0 * .68]); } for (let k = 4; k >= 0; k--) { const q = a0 + (a1 - a0) * (.12 + .76 * k / 4); h.push([Math.cos(q) * R0 * .32, Math.sin(q) * R0 * .32]); } holes.push(h.reverse()); } return K.slab(p, d, .025, 1, holes); }
// a cream dial with stubby hands; o: { h, m (turns), rim, seeds }
function dial(p, r, x, y, z, o = {}) { const f = grp(p, x, y, z); f.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); put(new THREE.CylinderGeometry(r, r, .14, 28).rotateX(PI / 2), BR(o.b || 0), f); quiet(put(new THREE.CylinderGeometry(r * .86, r * .86, .06, 26).rotateX(PI / 2), neon(o.lit ?? 0xffe9c0, .5), f, 0, 0, .06)); const ink = PT(0x4a2a3a), n = o.n || 12; for (let i = 0; i < n; i++) { const a = i / n * TAU; put(rbox(r * .06, r * (i % 3 ? .1 : .18), .04, .01), ink, f, Math.sin(a) * r * .7, Math.cos(a) * r * .7, .1, 0, 0, -a); } const hand = (L, w, a, c) => { const q = grp(f, 0, 0, .12); q.rotation.z = -a; put(rbox(r * w, r * L, .05, .02), PT(c), q, 0, r * L * .42, 0); return q; }; const H = hand(.5, .13, o.h ?? 1, 0x4a2a3a), Mi = hand(.72, .09, o.m ?? 4, 0xe84a5a); put(G.sph, BR(), f, 0, 0, .15).scale.setScalar(r * .1); return { f, H, Mi }; }
// a fruit on a rod: hangs from (x, y, z), length L, kind of fruit k. Returns the swinging group.
function pendulum(p, x, y, z, L, k, r = .42) { const q = grp(p, x, y, z), [a, b] = FRUIT[k % 4]; put(G.cyl, BR(1), q, 0, -L / 2, 0).scale.set(.035, L, .035); const f = grp(q, 0, -L - r * .7, 0), geo = k % 4 === 1 ? K.lathe([[0, -1], [.55, -.92], [.92, -.4], [.72, .25], [.42, .7], [.2, 1], [0, 1.02]], 18) : k % 4 === 3 ? puffy(1, .05, 2, 16, 11) : K.lathe([[0, -.78], [.4, -.92], [.88, -.55], [1, .05], [.8, .62], [.4, .8], [0, .62]], 18); put(geo, PT(a), f).scale.setScalar(r); quiet(put(new THREE.TorusGeometry(r * .98, r * .09, 5, 24).rotateX(PI / 2), neon(b, 1), f, 0, r * -.05, 0)); quiet(put(new THREE.CylinderGeometry(r * .34, r * .34, .06, 14).rotateX(PI / 2), neon(b, .9), f, 0, 0, r * .95)); for (const s of [-1, 1]) put(pad(curvy([[0, 0], [.18, .13], [.42, .04], [.2, -.1]].map(v => [v[0] * s, v[1]]), 14), .06, .02), PT(LEAFB[k % 3]), f, 0, r * .85, 0); return q; }
// a clump of enamel leaves around a point
function leaves(p, x, y, z, R0, n, seed) { const r = prng(seed), L = curvy([[0, -.6], [.36, -.2], [.32, .3], [0, .75], [-.32, .3], [-.36, -.2]], 12); for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, b = -.5 + 1.6 * r(), q = R0 * (.7 + .4 * r()), m = put(pad(L, .08, .025), i % 5 === 4 ? BR(2) : PT(LEAFB[i % 3]), p, x + Math.cos(a) * Math.cos(b) * q, y + Math.sin(b) * q * .7, z + Math.sin(a) * Math.cos(b) * q); m.rotation.set(-.9 + r() * .8, PI / 2 - a, r() - .5); m.scale.setScalar(.8 + .5 * r()); } }
const limb = (p, pts, r0, r1, i = 1) => put(hornTube(pts, [r0, r1], 12, 9), BR(i), p);
function rivets(p, r, y, n) { for (let i = 0; i < n; i++) { const a = i / n * TAU; put(G.sph, BR(2), p, Math.cos(a) * r, y, Math.sin(a) * r).scale.setScalar(.055); } }
// roots like fat springs, and a ring of small gears trodden into the sand
function roots(p, r, n, seed) { for (let i = 0; i < n; i++) { const a = i / n * TAU + seed; limb(p, [[Math.cos(a) * r * .4, .5, Math.sin(a) * r * .4], [Math.cos(a) * r * .9, .16, Math.sin(a) * r * .9], [Math.cos(a + .2) * r * 1.5, .05, Math.sin(a + .2) * r * 1.5]], .2, .05); } }

// 18. The Ticking Pear: ripe at noon
export function buildTickingPear() {
  const g = new THREE.Group(), skinM = PT(0xc8c84a), prof = [[0, 0], [1.0, .04], [1.62, .5], [1.85, 1.35], [1.72, 2.3], [1.28, 3.3], [.98, 4.1], [.9, 4.7], [.72, 5.25], [.3, 5.5], [0, 5.5]]; const pts = new THREE.CatmullRomCurve3(prof.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(34).map(v => [Math.max(0, v.x), v.y]); put(K.lathe(pts, 34), skinM, g, 0, .12, 0); crumbs(g, 1.9, 2.5, 6, 2);
  for (const [y, r] of [[.95, 1.82], [3.35, 1.3]]) { put(new THREE.TorusGeometry(r, .09, 7, 36).rotateX(PI / 2), BR(), g, 0, y, 0); rivets(g, r + .08, y, 14); } for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; put(hornTube([[Math.cos(a) * 1.8, .9, Math.sin(a) * 1.8], [Math.cos(a) * 1.86, 1.6, Math.sin(a) * 1.86], [Math.cos(a) * 1.72, 2.5, Math.sin(a) * 1.72], [Math.cos(a) * 1.3, 3.4, Math.sin(a) * 1.3]], .06, 12, 6), BR(1), g); }
  // the window into the works
  const w = grp(g, 0, 2.05, 1.5); w.rotation.x = -.12; put(new THREE.CylinderGeometry(1.08, 1.12, .5, 30).rotateX(PI / 2), BR(), w, 0, 0, 0); quiet(put(new THREE.CylinderGeometry(.92, .92, .06, 28).rotateX(PI / 2), neon(0xffb35a, .55), w, 0, 0, .25)); const g1 = grp(w, -.26, .16, .34), g2 = grp(w, .42, -.3, .38), g3 = grp(w, .38, .5, .42); put(gear(12, .56, .1), BR(2), g1); put(gear(9, .4, .1, 4), PT(0xe84a5a), g2); put(gear(7, .28, .1, 3), PT(0x2f9a94), g3); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put(G.sph, BR(2), w, Math.cos(a) * 1.0, Math.sin(a) * 1.0, .27).scale.setScalar(.06); }
  // the neck wears a small dial; the stalk is a crown you could wind; the bird checks the time and goes back in
  const d = dial(g, .55, 0, 4.35, .92, { rx: -.12, h: .25, m: 5 }); put(hornTube([[0, 5.4, 0], [.08, 6.0, 0], [.4, 6.5, .1]], [.17, .12], 8, 8), WD(0x7a4a30), g); put(new THREE.CylinderGeometry(.3, .3, .34, 14), BR(2), g, .46, 6.62, .12, 0, 0, -.55); put(pad(curvy([[0, -.1], [.5, .35], [1.25, .3], [1.5, -.05], [.8, -.25]], 24), .14, .05), PT(0x5ab88a), g, .15, 5.9, 0, .3, .3, .15);
  const door = grp(g, -.42, 5.55, .1); put(new THREE.CylinderGeometry(.34, .4, .5, 16), BR(1), door); const bird = grp(g, -.42, 5.6, .1); put(puffy(.27, .03, 2, 14, 10), PT(0x46b8e0), bird, 0, .3, 0); put(puffy(.2, .02, 2, 12, 9), PT(0x46b8e0), bird, 0, .62, .08); put(G.cone, PT(0xffa030), bird, 0, .6, .32, PI / 2).scale.set(.07, .2, .07); for (const s of [-1, 1]) put(G.sph, PT(0x1a1420), bird, s * .11, .68, .22).scale.setScalar(.035);
  const key = grp(g, 0, 2.2, -1.75); put(G.cyl, BR(1), key, 0, 0, -.25, PI / 2).scale.set(.1, .7, .1); for (const s of [-1, 1]) put(new THREE.TorusGeometry(.34, .1, 7, 18), BR(2), key, s * .36, 0, -.62); for (const [x, z] of [[-1.9, .7], [1.95, .9]]) lampBall(g, 0xffd27a, .16, x, .3, z, 1.2); mergeStatic(g);
  return done({ g, obs: [[0, 0, 1.7]], update(dt, t) { g1.rotation.z = t * .4; g2.rotation.z = -t * .4 * 12 / 9 + .2; g3.rotation.z = t * .4 * 12 / 7; key.rotation.z = -t * .25; d.Mi.rotation.z = -t * .12; const u = (t * .09) % 1; bird.position.y = 5.35 + .55 * clamp(Math.sin(u * TAU) * 3 - 1.6, 0, 1); bird.rotation.y = 1.2 * Math.sin(t * 1.1) * (u < .5 ? 1 : 0); }, height: 7.4, title: 'The Ticking Pear' }, { lights: [[0, 2, 3.1, 0xffb35a, 5], [-2, .8, 1.6, 0xffd27a, 2], [0, 5.5, 2, 0xffd27a, 2.5], [0, 2, -3, 0xff7a4a, 3]] });
}

// 19. The Grandmother Tree: older than the grandfather clock, and she will tell you so
export function buildGrandmotherTree() {
  const g = new THREE.Group(), wood = WD(0x9a4f3a), wd2 = WD(0xc0704a), fr = [], cream = PT(0xffe9c8); roots(g, 1.1, 7, .3); put(rbox(1.95, .5, 1.75, .16), wood, g, 0, .28, -.1); put(rbox(1.45, 3.5, 1.3, .2), wood, g, 0, 2.2, -.1); put(rbox(1.8, .3, 1.6, .12), wd2, g, 0, 3.95, -.1); put(rbox(1.0, 2.6, .1, .06), BR(), g, 0, 2.15, .56); quiet(put(rbox(.82, 2.4, .1, .05), neon(0xffa84a, .42), g, 0, 2.15, .59));
  const bob = grp(g, 0, 3.35, .72); put(G.cyl, BR(2), bob, 0, -.9, 0).scale.set(.04, 1.7, .04); put(new THREE.CylinderGeometry(.33, .33, .1, 22).rotateX(PI / 2), BR(2), bob, 0, -1.8, 0); put(pad(K.heart(.17), .06, .02), PT(0xe84a5a), bob, 0, -1.8, .08);
  // her face: spectacles, bun, and a dial that is right twice a day and says so every day
  put(puffy(1.12, .02, 1, 24, 15), wd2, g, 0, 5.0, -.1).scale.set(1.08, 1, .82); const d = dial(g, .92, 0, 5.0, .78, { h: 1.9, m: .4 }); for (const s of [-1, 1]) { put(new THREE.TorusGeometry(.3, .045, 6, 22), PT(0x4a2a3a), g, s * .36, 5.18, 1.04); put(G.sph, PT(0x4a2a3a), g, s * .36, 5.14, 1.0).scale.set(.07, .1, .04); put(puffy(.15, 0, 1, 10, 8), PT(0xff9a90), g, s * .58, 4.8, .9).scale.z = .4; } put(hornTube([[-.1, 5.2, 1.06], [0, 5.26, 1.1], [.1, 5.2, 1.06]], .03, 5, 5), PT(0x4a2a3a), g); put(hornTube([[-.26, 4.66, 1.0], [0, 4.52, 1.02], [.26, 4.66, 1.0]], .045, 9, 6), PT(0xc83a4a), g);
  // crown: seven limbs, leaves of enamel, five fruit keeping five different times
  const T = [[-3.0, 6.7, .5], [3.1, 6.5, .3], [-1.9, 8.3, -.7], [1.7, 8.5, -.6], [0, 9.0, .2], [-1.2, 7.4, 1.7], [1.5, 7.2, 1.8]]; T.forEach(([x, y, z], i) => { limb(g, [[x * .12, 5.6, -.2], [x * .4, 6.0 + (y - 6) * .3, z * .3], [x * .8, y - .25, z * .85], [x, y, z]], .3, .08, i); leaves(g, x, y + .05, z, .92, 13, i + 1); }); leaves(g, 0, 6.7, -.6, 1.7, 22, 9); leaves(g, 0, 7.7, .2, 1.4, 16, 14);
  [[-3.0, 6.6, .55, 1.6, 0], [3.1, 6.4, .35, 1.2, 1], [-1.35, 7.3, 1.8, .8, 2], [1.6, 7.1, 1.95, 1.0, 3], [-2.1, 8.0, -.9, 2.2, 1], [2.0, 8.2, -.9, 2.7, 0]].forEach(([x, y, z, L, k], i) => { const q = pendulum(g, x, y, z, L, k, .44); fr.push([q, Math.sqrt(9 / (L + .6)) * .55, i * 1.1]); }); put(puffy(.5, .05, 2, 14, 9), cream, g, 0, 6.25, -.3).scale.y = .8;
  for (let i = 0; i < 5; i++) lampBall(g, 0xffd27a, .12, Math.cos(i * 1.3 + .4) * 1.5, .16, Math.sin(i * 1.3 + .4) * 1.5, 1.2); mergeStatic(g);
  return done({ g, obs: [[0, -.1, .85]], update(dt, t) { bob.rotation.z = .16 * Math.sin(t * 2.0); d.Mi.rotation.z = -t * .1; for (const [q, w, ph] of fr) { q.rotation.z = .2 * Math.sin(t * w + ph); q.rotation.x = .05 * Math.sin(t * w * .7 + ph); } }, height: 9.6, title: 'The Grandmother Tree' }, { height: 8, lights: [[0, 2.2, 2, 0xffa84a, 4], [0, 5, 3, 0xffe0a8, 3], [0, 7, 0, 0xffb35a, 5], [-3, 5, 1, 0xff7a4a, 2], [3, 5, 1, 0xffd23f, 2]] });
}

// 20. The Fruit Picker: a ladder with a job. It went up for one pear in spring and has not come down.
export function buildFruitPicker() {
  const g = new THREE.Group(), F = [[1.38, 3.2], [-1.38, 3.2], [1.38, -3.36], [-1.38, -3.36]], top = 12.4, red = PT(0xd8503f), teal = PT(0x2f9a94), cream = PT(0xffecd0);
  for (const [x, z] of F) { const a = [x, 0, z], b = [x * .5, top, z * .3], at = u => [a[0] + (b[0] - a[0]) * u, top * u, a[2] + (b[2] - a[2]) * u + .18 * Math.sin(u * PI) * Math.sign(z)]; put(hornTube([at(0), at(.33), at(.66), at(1)], [.13, .17], 18, 8), BR(), g); for (const u of [.02, .34, .67]) { const q = at(u); put(puffy(u < .1 ? .3 : .24, .02, 1, 14, 10), u < .1 ? WD(0x6a4030) : red, g, q[0], q[1] + (u < .1 ? .1 : 0), q[2]).scale.y = u < .1 ? .7 : 1; } }
  // rungs front and back; one is missing, and there is a note about it
  for (const s of [1, -1]) for (let i = 0; i < 13; i++) { if (s > 0 && i === 4) continue; const u = .07 + i * .072, x = 1.38 * (1 - .5 * u), z = s * (s > 0 ? 3.2 : 3.36) * (1 - .7 * u) + .18 * Math.sin(u * PI) * s; put(rbox(x * 2, .13, .16, .05), WD(i % 2 ? 0xc88a4a : 0xb8743a), g, 0, top * u, z); } put(rbox(.6, .34, .05, .02), CL(0xfff4d8), g, .35, 4.35, 2.55, -.1, 0, .12);
  const b = grp(g, 0, top, 0); put(rbox(2.0, .3, 2.7, .12), teal, b, 0, .1, 0); put(K.lathe([[.9, 0], [1.15, .5], [1.22, 1.2], [1.1, 1.3], [1.04, .6], [.8, .1]], 22), WD(0xd89a50), b, 0, .25, -.35); for (let i = 0; i < 3; i++) put(new THREE.TorusGeometry(1.02 + i * .1, .05, 5, 26).rotateX(PI / 2), WD(0xa8683a), b, 0, .5 + i * .38, -.35); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .3 * Math.sqrt(i * .9); const q = put(puffy(.3, .03, i, 12, 9), PT(FRUIT[i % 4][0]), b, Math.cos(a) * r, 1.45 + .2 * Math.cos(r * 2), -.35 + Math.sin(a) * r); void q; }
  // the head: a lamp with a straw hat, a long arm with a net, and patience
  const h = grp(b, 0, .3, 1.05); put(hornTube([[0, 0, 0], [0, .9, .35], [0, 1.6, .2]], [.2, .13], 10, 8), BR(1), h); const hd = grp(h, 0, 2.0, .35); put(puffy(.52, .02, 1, 18, 12), cream, hd); quiet(put(new THREE.CylinderGeometry(.32, .32, .1, 20).rotateX(PI / 2), neon(0xffe0a0, 1.2), hd, 0, 0, .47)); put(new THREE.TorusGeometry(.35, .06, 6, 20), BR(), hd, 0, 0, .48); put(K.lathe([[0, .62], [.4, .58], [.46, .2], [1.05, .06], [1.02, .0], [0, .1]], 24), WD(0xf0cc78), hd, 0, .32, 0, -.12); put(new THREE.TorusGeometry(.46, .06, 5, 22).rotateX(PI / 2), red, hd, 0, .56, 0, -.12);
  const arm = grp(b, 1.0, .9, .6); put(hornTube([[0, 0, 0], [1.0, .9, .3], [2.3, .7, .6], [3.1, 1.4, .7]], [.15, .08], 14, 8), BR(), arm); put(new THREE.TorusGeometry(.5, .06, 6, 22).rotateX(PI / 2.4), red, arm, 3.5, 1.6, .75); put(new THREE.SphereGeometry(.48, 12, 6, 0, TAU, PI * .5, PI * .5), CL(0xfff0d8), arm, 3.5, 1.6, .75); const pr = pendulum(g, -2.6, 13.4, 2.2, 1.0, 1, .5); limb(b, [[-.9, .3, .3], [-1.7, 1.2, 1.2], [-2.6, 1.0, 2.2]], .12, .05);
  lampBall(b, 0xff5a4a, .13, 0, .05, 1.5, 1.2); for (const s of [-1, 1]) lampBall(b, 0xffd27a, .15, s * 1.05, .1, 1.35, 1.2); mergeStatic(g);
  return done({ g, obs: F.map(([x, z]) => [x, z, .3]), update(dt, t) { b.rotation.z = .018 * Math.sin(t * .6); hd.rotation.y = .7 * Math.sin(t * .31); hd.rotation.x = .1 * Math.sin(t * .5); arm.rotation.y = .5 * Math.sin(t * .27) - .1; arm.rotation.z = .12 * Math.sin(t * .4); pr.rotation.x = .2 * Math.sin(t * 1.5); }, height: 17, title: 'The Fruit Picker' }, { height: 9, lights: [[0, 14, 3, 0xffe0a0, 4], [0, 12, -2, 0xff7a4a, 3], [0, 4, 0, 0xffb35a, 3]] });
}

// 21. Half an Hour: an apple the size of a shed, cut clean through, still going. The caterpillar is the second hand.
export function buildHalfAnHour() {
  const g = new THREE.Group(), R0 = 3.05, body = grp(g, 0, 1.55, -.35), glows = []; body.rotation.x = -.5; const geo = new THREE.SphereGeometry(R0, 34, 18, 0, TAU, 0, PI * .5).rotateX(-PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, y), dip = 1 - .16 * Math.exp(-a * a * 9) - .07 * Math.exp(-(PI - Math.abs(a)) * (PI - Math.abs(a)) * 9); p.setXYZ(i, x * dip, y * dip * .95, z * .8); } geo.computeVertexNormals(); put(geo, PT(0xd83a3f), body);
  const out = []; for (let i = 0; i < 56; i++) { const a = i / 56 * TAU, q = a > PI ? a - TAU : a, dip = 1 - .16 * Math.exp(-q * q * 9) - .07 * Math.exp(-(PI - Math.abs(q)) * (PI - Math.abs(q)) * 9); out.push([Math.sin(a) * R0 * dip, Math.cos(a) * R0 * dip * .95]); } put(pad(out, .16, .05), PT(0xd83a3f), body, 0, 0, .02); put(pad(out.map(q => [q[0] * .94, q[1] * .94]), .16, .05), CL(0xfff2cf), body, 0, 0, .1);
  quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out.map(q => new THREE.Vector3(q[0] * .955, q[1] * .955, .2)), true), 100, .05, 5, true), neon(0xffb35a, .9), body)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(pad(curvy([[0, .26], [.12, 0], [0, -.16], [-.12, 0]], 14), .12, .04), PT(0x5a2f22), body, Math.sin(a) * 2.2, Math.cos(a) * 2.1, .22, 0, 0, PI - a); }   // seeds for hours
  put(pad(curvy([[0, 1.3], [.95, .9], [1.15, 0], [.95, -.9], [0, -1.3], [-.95, -.9], [-1.15, 0], [-.95, .9]], 40), .1, .03), CL(0xf0d490), body, 0, 0, .2); const g1 = grp(body, -.32, .25, .3), g2 = grp(body, .52, -.36, .3); put(gear(14, .78, .12), BR(), g1); put(gear(9, .5, .12, 4), BR(2), g2); quiet(put(new THREE.CylinderGeometry(.24, .24, .08, 14).rotateX(PI / 2), neon(0xffd27a, 1), g1, 0, 0, .06));
  const H = grp(body, 0, 0, .5), Mi = grp(body, 0, 0, .58); put(rbox(.2, 1.3, .1, .05), PT(0x4a2a3a), H, 0, .5, 0); put(rbox(.13, 1.95, .1, .04), PT(0x4a2a3a), Mi, 0, .8, 0); put(G.sph, BR(), Mi).scale.setScalar(.18); put(hornTube([[0, 2.35, -.3], [.12, 3.0, -.35], [.5, 3.4, -.3]], [.16, .11], 8, 8), WD(0x7a4a30), body); put(pad(curvy([[0, 0], [.6, .45], [1.4, .25], [.8, -.18]], 20), .12, .04), PT(0x5ab88a), body, .3, 3.0, -.3, 0, .2, .2);
  put(rbox(3.4, .8, 1.5, .3), WD(0xa8683e), g, 0, .3, .1); for (const s of [-1, 1]) put(rbox(.7, 1.1, 2.6, .26), WD(0x8a4f34), g, s * 1.9, .5, -.4);
  // a key somebody left out in front, tall as a person
  const key = grp(g, 0, 0, R0 + 1.25); put(puffy(.5, .05, 2, 14, 8), CL(0xd8b888), key).scale.y = .3; put(G.cyl, BR(1), key, 0, .8, 0).scale.set(.1, 1.6, .1); const ks = grp(key, 0, 1.9, 0); for (const s of [-1, 1]) put(new THREE.TorusGeometry(.34, .1, 7, 18), BR(2), ks, s * .38, 0, 0); put(G.sph, BR(), ks).scale.setScalar(.17);
  // the caterpillar: eleven brass-buttoned segments, one bow tie, always exactly on time
  const seg = new THREE.InstancedMesh(new THREE.SphereGeometry(.42, 14, 10), K.crowdMat(.35, .45), 11), kn = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 8, 6), neon(0xffe08a, 1), 22); seg.castShadow = true; seg.boundingSphere = kn.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), 7.4); for (let i = 0; i < 11; i++) seg.setColorAt(i, _c.set(i % 2 ? 0x8ad04a : 0x4fb070)); g.add(seg, kn);
  const hd = grp(g); put(puffy(.52, .02, 1, 18, 12), PT(0xffc23a), hd, 0, .62, 0); for (const s of [-1, 1]) { put(G.sph, cream2(), hd, s * .2, .78, .42).scale.set(.13, .16, .09); put(G.sph, PT(0x1a1420), hd, s * .2, .77, .5).scale.set(.06, .08, .05); put(hornTube([[s * .16, 1.05, 0], [s * .26, 1.4, .1], [s * .42, 1.5, .2]], [.05, .03], 7, 6), PT(0xffc23a), hd); lampBall(hd, 0xffd27a, .1, s * .44, 1.52, .2, 1.3); put(pad(curvy([[0, 0], [.26, .15], [.26, -.15]].map(v => [v[0] * s, v[1]]), 10), .08, .03), PT(0xe84a5a), hd, 0, .28, .46); } put(hornTube([[-.18, .52, .48], [0, .44, .52], [.18, .52, .48]], .03, 7, 5), PT(0x4a2a3a), hd); mergeStatic(g); crumbs(g, 4.2, 7, 12, 8);
  const at = (u, o) => { const a = u, r = 5.9 + .55 * Math.sin(a * 3); return o.set(Math.sin(a) * r, 0, Math.cos(a) * r); }, A1 = new THREE.Vector3(), B1 = new THREE.Vector3(), O = new THREE.Object3D();
  function update(dt, t) { g1.rotation.z = t * .3; g2.rotation.z = -t * .3 * 14 / 9; Mi.rotation.z = -t * .1; H.rotation.z = -t * .1 / 12 - 1; ks.rotation.y = t * .4; const u = t * .05;
    for (let i = 0; i < 11; i++) { at(u + .52 - i * .112 + .1, A1); const y = .4 + .16 * Math.max(0, Math.sin(t * 2.4 + i * .9)); O.position.set(A1.x, y, A1.z); O.scale.setScalar(1 - i * .022); O.rotation.set(0, 0, 0); O.updateMatrix(); seg.setMatrixAt(i, O.matrix); const l = Math.hypot(A1.x, A1.z); for (const s of [0, 1]) { const k = s ? .4 : -.4; O.position.set(A1.x + A1.x / l * k, y + .08, A1.z + A1.z / l * k); O.scale.setScalar(.9); O.updateMatrix(); kn.setMatrixAt(i * 2 + s, O.matrix); } }
    seg.instanceMatrix.needsUpdate = kn.instanceMatrix.needsUpdate = true; at(u + .52 + .1 + .125, A1); at(u + .7, B1); hd.position.set(A1.x, .1 + .06 * Math.sin(t * 2.4 + .9), A1.z); hd.rotation.y = Math.atan2(at(u + .85, B1).x - A1.x, B1.z - A1.z); }
  void glows; return done({ g, obs: [[0, 0, R0 + .15], [0, R0 + 1.25, .5]], update, height: 3.6, title: 'Half an Hour' }, { height: 4.5, lights: [[0, 3.4, 2.6, 0xffd27a, 5], [3.4, .8, 1.5, 0xff7a4a, 3], [-3.4, .8, 1.5, 0xff7a4a, 3], [0, 1.4, -4, 0xffb35a, 3]] });
}
const cream2 = () => PT(0xfff6e4);

// 22. The Sorting Machine: puts minutes in crates. EARLY is empty, LATE is full, and JUST RIGHT is locked.
function crateTex() { if (TX.crates) return TX.crates; const [c, x] = cnv(512, 256); ['EARLY', 'LATE', 'JUST RIGHT', 'MINUTES IN'].forEach((s, i) => { const X = (i % 2) * 256, Y = (i >> 1) * 128; x.fillStyle = ['#ffd23f', '#ff7a5e', '#5ab88a', '#fff0d0'][i]; x.fillRect(X, Y, 256, 128); x.strokeStyle = '#4a2a3a'; x.lineWidth = 8; x.strokeRect(X + 9, Y + 9, 238, 110); x.fillStyle = '#4a2a3a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${s.length > 6 ? 34 : 54}px Rubik, sans-serif`; x.fillText(s, X + 128, Y + 68); }); return (TX.crates = ctex(c)); }
export function buildSortingMachine() {
  const g = new THREE.Group(), sm = paintMat(crateTex(), { rough: .7, glow: [.05, .55] }), teal = PT(0x2f8f98), red = PT(0xe0503f), signs = [], sign = (i, w, h, m) => { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (i % 2 + uv.getX(k)) / 2, (1 - (i >> 1) + uv.getY(k)) / 2); signs.push([q, m]); };
  // the body: a boiler with a funnel for minutes, a cheerful dial and a chimney that rings
  put(rbox(2.5, 2.1, 2.1, .42), teal, g, -1.0, 1.25, 0); for (const x of [-1.9, -.1]) put(rbox(.16, 2.2, 2.2, .06), BR(), g, x, 1.25, 0); for (const [x, z] of [[-1.8, .8], [-.2, .8], [-1.8, -.8], [-.2, -.8]]) put(puffy(.24, 0, 1, 12, 8), BR(1), g, x, .16, z); put(K.lathe([[.3, 0], [.34, .4], [1.0, 1.2], [1.06, 1.3], [.92, 1.24], [.24, .4]], 24), BR(2), g, -1.35, 2.25, 0); quiet(put(new THREE.TorusGeometry(1.03, .05, 6, 30).rotateX(PI / 2), neon(0xffb35a, 1), g, -1.35, 3.55, 0)); for (let i = 0; i < 6; i++) put(puffy(.26, .04, i, 10, 8), PT(FRUIT[i % 4][0]), g, -1.35 + .45 * Math.cos(i * 1.05), 3.5, .45 * Math.sin(i * 1.05)); const d = dial(g, .56, -1.0, 1.45, 1.1, { h: 2, m: 5 }); sign(3, 1.15, .5, mtx(-1.35, 2.78, 1.02, -.52)); put(rbox(1.25, .58, .06, .03), WD(0x8a4f34), g, -1.35, 2.77, .98, -.52);
  // the belt
  put(rbox(4.0, .5, 1.15, .2), red, g, 2.0, 1.05, 0); put(rbox(3.9, .1, .85, .04), CL(0x3a2c34), g, 2.0, 1.33, 0); for (const x of [.8, 2.2, 3.6]) for (const s of [-1, 1]) put(rbox(.16, .95, .16, .05), BR(1), g, x, .48, s * .42); const W = []; for (const x of [.55, 1.55, 2.55, 3.55]) { const q = grp(g, x, 1.05, .62); put(gear(9, .3, .1, 4), BR(2), q); W.push(q); } quiet(put(rbox(3.7, .06, .06, .02), neon(0x46f1ff, 1), g, 2.05, 1.36, .56));
  const belt = new THREE.InstancedMesh(K.lathe([[0, -.78], [.4, -.92], [.88, -.55], [1, .05], [.8, .62], [.4, .8], [0, .62]], 14), K.crowdMat(.3, .5), 7), FC = [0xff5a4a, 0xffc23a, 0x9ad84a, 0xff7ab0]; belt.castShadow = true; belt.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 1.6, 0), 4.2); for (let i = 0; i < 7; i++) belt.setColorAt(i, _c.set(FC[i % 4])); g.add(belt);
  // the arm that decides, and the crates
  const arm = grp(g, 3.2, 0, -.7); put(hornTube([[0, 0, 0], [0, 1.6, 0], [0, 2.5, .2], [0, 2.7, .75]], [.2, .12], 14, 9), BR(), arm); const claw = grp(arm, 0, 2.65, .8); put(puffy(.2, 0, 1, 12, 8), red, claw); for (let i = 0; i < 3; i++) { const a = i * 2.1; put(hornTube([[0, -.1, 0], [.3 * Math.cos(a), -.32, .3 * Math.sin(a)], [.14 * Math.cos(a), -.62, .14 * Math.sin(a)]], [.06, .03], 8, 6), BR(2), claw); } lampBall(arm, 0xff4fa8, .13, 0, 2.95, .55, 1.3);
  const crate = (x, y, z, w, i, full, ry = 0) => { const q = grp(g, x, y, z); q.rotation.y = ry; for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { put(rbox(w, .22, .07, .02), WD(k % 2 ? 0xc88a4a : 0xb8743a), q, 0, .14 + k * .26, s * w * .46); put(rbox(.07, .22, w, .02), WD(k % 2 ? 0xb8743a : 0xc88a4a), q, s * w * .46, .14 + k * .26, 0); } put(rbox(w * .95, .08, w * .95, .02), WD(0x8a4f34), q, 0, .06, 0); for (let k = 0; k < full; k++) put(puffy(.23, .03, k, 10, 8), PT(FC[k % 4]), q, w * .28 * Math.cos(k * 2.1), .45 + (k > 4 ? .34 : 0) + (k > 4 ? 0 : .2), w * .28 * Math.sin(k * 2.1)); q.updateMatrix(); sign(i, w * .84, w * .42, q.matrix.clone().multiply(mtx(0, .42, w * .5 + .02))); return q; };
  crate(5.0, 0, .3, 1.05, 1, 9, .12); const lk = crate(4.95, .86, .25, .85, 2, 0, -.15); put(rbox(.9, .1, .9, .03), WD(0xa8683a), lk, 0, .84, 0); put(rbox(.24, .26, .1, .04), BR(2), lk, 0, .72, .48); crate(-2.4, 0, 1.3, .8, 0, 0, .5); put(puffy(.1, 0, 1, 8, 6), PT(0x9a7a6a), g, -2.4, .16, 1.35);   // a mouse lives in EARLY
  for (const [x, z, k] of [[4.2, 1.4, 0], [1.2, 1.5, 2], [2.9, -1.5, 3]]) put(puffy(.22, .03, k, 10, 8), PT(FC[k]), g, x, .18, z); const sg = M(mergeGeo(signs), sm, 1, 1, 1, 0, 0, 0, g); sg.castShadow = false; mergeStatic(g); const O = new THREE.Object3D(), gl = [sm];
  return done({ g, obs: [[-1.0, 0, 1.4], [1.3, 0, 1.2], [3.2, 0, .8], [5.0, .3, .6], [-2.4, 1.3, .4]], update(dt, t, ctx) { ctx = ctx || NOCTX; glowUpd(gl, ctx.night); W.forEach(q => { q.rotation.z = -t * .9; }); d.Mi.rotation.z = -t * .5; claw.rotation.y = t * .5; claw.position.y = 2.65 - .28 * Math.max(0, Math.sin(t * .8)); for (let i = 0; i < 7; i++) { const u = (t * .055 + i / 7) % 1, x = .25 + u * 4.05, off = clamp((u - .93) / .07, 0, 1); O.position.set(x + off * .35, 1.62 - off * off * .8, .05 * Math.sin(i * 3)); O.rotation.set(0, i, .04 * Math.sin(t * 5 + i)); O.scale.setScalar(.27 * Math.min(1, u * 14)); O.updateMatrix(); belt.setMatrixAt(i, O.matrix); } belt.instanceMatrix.needsUpdate = true; }, height: 4.1, title: 'The Sorting Machine' }, { height: 4, lights: [[-1, 1.6, 2.6, 0xffb35a, 4], [2.2, 2, 1.8, 0x46f1ff, 3], [4.6, 1, 2, 0xffb35a, 3], [1, 1.5, -2.5, 0xff7a4a, 4]] });
}

// 23. The Early Birds: a tree of alarm clocks. Come close and every one of them is sure it is morning.
export function buildEarlyBirds() {
  const g = new THREE.Group(), bells = [], T = [[3.3, 5.0, .6], [-3.2, 4.6, -.2], [1.6, 6.5, -1.5], [-1.9, 6.3, 1.2], [1.0, 3.9, 2.6], [.1, 7.1, 0]]; roots(g, .95, 6, .9); put(hornTube([[0, 0, 0], [.22, 1.4, .1], [-.18, 2.8, 0], [.06, 4.2, -.1], [0, 5.4, 0]], t => .5 - .3 * t + .28 * Math.pow(1 - t, 6), 22, 12), BR(), g); for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(.5 - i * .045, .055, 6, 20).rotateX(PI / 2), BR(2), g, [.1, .2, .1, -.1, -.1][i], .6 + i * .75, .04);
  T.forEach(([x, y, z], i) => { limb(g, [[0, 2.6 + (i % 3) * .7, 0], [x * .45, y * .82, z * .4], [x * .85, y - .05, z * .85], [x, y, z]], .2, .07, i); leaves(g, x, y + .1, z, .75, 11, i + 3); }); leaves(g, 0, 5.6, 0, 1.3, 18, 40);
  T.forEach(([x, y, z], i) => {
    const L = .8 + (i % 3) * .4, p = grp(g, x, y, z), c = [0xff5a6a, 0x46b8d8, 0xffc23a, 0x9b6bff, 0x5ab88a, 0xff7ab0][i], r = .46; put(G.cyl, BR(1), p, 0, -L / 2, 0).scale.set(.03, L, .03); const k = grp(p, 0, -L - r, 0); k.rotation.y = Math.atan2(x, z) * .6; put(new THREE.CylinderGeometry(r, r, .36, 22).rotateX(PI / 2), PT(c), k); dial(k, r * .9, 0, 0, .16, { h: i, m: i * 2.3, n: 8 }); for (const s of [-1, 1]) { put(new THREE.SphereGeometry(.2, 12, 6, 0, TAU, 0, PI * .5), BR(2), k, s * .27, r * .86, 0, 0, 0, -s * .5); put(rbox(.09, .2, .09, .03), BR(1), k, s * .25, -r * 1.02, .04, 0, 0, s * .4); } put(rbox(.07, .2, .07, .02), PT(0x4a2a3a), k, 0, r + .1, 0); const halo = quiet(put(new THREE.TorusGeometry(r * 1.02, .035, 5, 24), neon(0xffd27a, 1), k, 0, 0, .2)); void halo; bells.push({ p, L, ph: i * 1.7 });
  });
  // the birds on the branches: round, cross and very awake
  const birds = [[2.2, 5.0, .4, 0x46b8e0], [-2.1, 4.55, -.1, 0xff9a3a], [.9, 6.2, -.6, 0xffd23f], [-1.1, 5.9, .9, 0xff7ab0]].map(([x, y, z, c], i) => { const b = grp(g, x, y, z); b.rotation.y = i * 1.3; put(puffy(.3, .04, i, 14, 10), PT(c), b, 0, .3, 0); put(G.cone, PT(0xffa030), b, 0, .36, .34, PI / 2).scale.set(.08, .2, .08); put(pad(curvy([[0, 0], [.1, .3], [0, .4], [-.1, .3]], 12), .06, .02), PT(c), b, 0, .28, -.32, -1.0); for (const s of [-1, 1]) { put(G.sph, cream2(), b, s * .12, .42, .22).scale.setScalar(.075); put(G.sph, PT(0x1a1420), b, s * .12, .42, .285).scale.setScalar(.035); put(rbox(.13, .03, .03, .01), PT(0x4a2a3a), b, s * .12, .52, .28, 0, 0, s * .4); } return b; });
  for (const [x, z] of [[1.7, 1.4], [-1.5, 1.9]]) { const c = grp(g, x, .42, z); c.rotation.set(-.5, x, .3); put(new THREE.CylinderGeometry(.42, .42, .34, 20).rotateX(PI / 2), PT(x > 0 ? 0xff7ab0 : 0x46b8d8), c); dial(c, .38, 0, 0, .15, { h: 3, m: 1, n: 8 }); } crumbs(g, 1.2, 3.4, 9, 14); mergeStatic(g); let ring = 0;
  return done({ g, obs: [[0, 0, .6]], update(dt, t, ctx) { ctx = ctx || NOCTX; ring += (nearK(g, ctx, 9) - ring) * Math.min(1, dt * 2); const on = ring * clamp(Math.sin(t * 1.5) * 3, 0, 1); for (let i = 0; i < bells.length; i++) { const q = bells[i]; q.p.rotation.z = .16 * Math.sin(t * 1.1 + q.ph) + on * .07 * Math.sin(t * 27 + i); q.p.rotation.x = .1 * Math.sin(t * .8 + q.ph * 2); } birds.forEach((b, i) => { b.scale.y = 1 + .06 * Math.sin(t * 2 + i) + on * .16 * Math.sin(t * 9 + i); b.rotation.z = .12 * Math.sin(t * .7 + i * 2); }); }, height: 7.5, title: 'The Early Birds' }, { lights: [[0, 4.5, 2.5, 0xffd27a, 4], [2.5, 3.6, 1, 0xffb35a, 3], [-2.5, 3.4, 1, 0xffb35a, 3], [0, 4, -2.5, 0xff7a4a, 3]] });
}

// ============================================================ registry
export const MASTER_PIECES = [
  { id: 'monet_pond', artist: 'monet', title: 'Water Lilies & the Japanese Bridge', build: buildMonetPond, footprint: 14 },
  { id: 'monet_haystacks', artist: 'monet', title: 'Haystacks (Sunset)', build: buildMonetHaystacks, footprint: 10.5 },
  { id: 'monet_poppies', artist: 'monet', title: 'Poppy Field (Argenteuil)', build: buildMonetPoppies, footprint: 10.5 },
  { id: 'monet_easel', artist: 'monet', title: 'Impression, Sunrise (Easel)', build: buildMonetEasel, footprint: 4.5 },
  { id: 'vg_starry', artist: 'vangogh', title: 'The Starry Night', build: buildStarryNight, footprint: 10 },
  { id: 'vg_sunflowers', artist: 'vangogh', title: 'Sunflowers', build: buildSunflowers, footprint: 5.5 },
  { id: 'vg_cafe', artist: 'vangogh', title: 'Café Terrace at Night', build: buildCafeTerrace, footprint: 7.5 },
  { id: 'vg_cypress', artist: 'vangogh', title: 'Cypresses', build: buildCypresses, footprint: 6.5 },
  { id: 'vg_bust', artist: 'vangogh', title: 'Self-Portrait with Bandaged Ear', build: buildVanGoghBust, footprint: 4 },
  { id: 'vg_wheat', artist: 'vangogh', title: 'Wheatfield with Crows', build: buildWheatfield, footprint: 12.5 },
  { id: 'pic_masks', artist: 'picasso', title: 'Seven Weathers', build: buildSevenWeathers, footprint: 2.2 },
  { id: 'pic_head', artist: 'picasso', title: 'The Second Opinion', build: buildSecondOpinion, footprint: 3.5 },
  { id: 'pic_guitar', artist: 'picasso', title: 'Echo Chimes', build: buildEchoChimes, footprint: 3.5 },
  { id: 'pic_bull', artist: 'picasso', title: 'The Whale Is Passing', build: buildWhalePassing, footprint: 6.5 },
  { id: 'pic_harlequin', artist: 'picasso', title: 'The Quick Change', build: buildQuickChange, footprint: 3.5 },
  { id: 'pic_weeping', artist: 'picasso', title: 'The Standing Puddle', build: buildStandingPuddle, footprint: 4.2 },
  { id: 'pic_mask_wall', artist: 'picasso', title: 'Canyon Gate', build: buildCanyonGate, footprint: 7.5 },
  { id: 'dali_rhino', artist: 'dali', title: 'The Ticking Pear', build: buildTickingPear, footprint: 2.6 },
  { id: 'dali_hand_egg', artist: 'dali', title: 'The Grandmother Tree', build: buildGrandmotherTree, footprint: 4.3 },
  { id: 'dali_spindly_horse', artist: 'dali', title: 'The Fruit Picker', build: buildFruitPicker, footprint: 4.5 },
  { id: 'dali_ants_clock', artist: 'dali', title: 'Half an Hour', build: buildHalfAnHour, footprint: 9.5 },
  { id: 'dali_cabinet', artist: 'dali', title: 'The Sorting Machine', build: buildSortingMachine, footprint: 4.6 },
  { id: 'dali_telephone_tree', artist: 'dali', title: 'The Early Birds', build: buildEarlyBirds, footprint: 4 },
];
