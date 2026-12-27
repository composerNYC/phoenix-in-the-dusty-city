// artcars.js — mutant vehicles ("art cars") for "Phoenix in the Dusty City": three painted after Van Gogh and Monet, the rest our own
// Each build() returns { g, deck, seat, dancers, spot, poofers, anims, lasers, update(dt,t,ctx), length, height }
// g origin = ground centre, car faces +Z. ctx = { night: 0..1, speed: m/s }.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { initKit, chassis, finishCar, put, quiet, rbox, slab, curvy, hornTube, puffy, star, ell, lean, panelMat, tiles, barrelFn, tentFn, ballFn, garland, lathe } from './artkit.js?v=1';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js/+esm';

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
const A = () => { if (!API) { API = defaultApi(); initKit(API); } return API; };
export function initArtCars(api) { const d = defaultApi(); API = Object.assign(d, api || {}); if (!API.glowMap) API.glowMap = d.glowMap; initKit(API); }
const mat = (c, o) => A().mat(c, o);
const neon = (c, k) => A().neon(c, k);

// ============================================================ small utils
let _seed = 1;
function rnd() { _seed |= 0; _seed = _seed + 0x6D2B79F5 | 0; let t = Math.imul(_seed ^ _seed >>> 15, 1 | _seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function srnd(s) { let a = s | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function seedFrom(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); _seed = h; }
const R = (a, b) => a + rnd() * (b - a);
const smooth = (u) => u * u * (3 - 2 * u);
const NOCTX = { night: 0, speed: 0 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _m1 = new THREE.Matrix4(), _q1 = new THREE.Quaternion();
const _UP = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);

function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function M(geo, m, sx = 1, sy = sx, sz = sx, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o;
}
const noSh = (o) => { o.castShadow = false; return o; };
const keep = (o) => { o.userData.keep = true; return o; };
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
// merge [geometry, matrix?] pairs -> one non-indexed geometry (position+normal(+uv))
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
// batch sibling meshes sharing a material (per parent). Skips userData.keep, meshes with children, instanced meshes.
function mergeStatic(root) {
  const nodes = []; root.traverse(o => { if (!o.isMesh && !o.isSprite && !o.isLight) nodes.push(o); });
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
// tapered tube along catmull-rom points; rFn(t) radius
function taperTube(pts, rFn, tubSeg = 16, radSeg = 6) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, tubSeg, 1, radSeg, false);
  const pos = geo.attributes.position, P = new THREE.Vector3(), Q = new THREE.Vector3();
  for (let i = 0; i <= tubSeg; i++) {
    const t = i / tubSeg; curve.getPointAt(t, P); const r = rFn(t);
    for (let j = 0; j <= radSeg; j++) { const k = i * (radSeg + 1) + j; Q.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P); pos.setXYZ(k, Q.x, Q.y, Q.z); }
  }
  geo.computeVertexNormals(); return geo;
}
const lin = (a, b, p = 1) => (t) => a + (b - a) * Math.pow(t, p);
function tube(pts, r, seg = 16, rad = 4, closed = false) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(p[0], p[1], p[2])), closed), seg, r, rad, closed); }
function ellipseTube(rx, rz, y, r, seg = 40) { const pts = []; for (let i = 0; i < seg; i++) { const a = i / seg * TAU; pts.push(V(Math.sin(a) * rx, y, Math.cos(a) * rz)); } return tube(pts, r, seg, 4, true); }
// box with UVs in world units (tw x th metres per texture tile)
function boxGeoUV(w, h, d, tw, th) {
  const geo = new THREE.BoxGeometry(w, h, d); const uv = geo.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tw + f * .31, uv.getY(i) * dims[f][1] / th); }
  return geo;
}
function solveKnee(H, An, L1, L2, bend, out) {
  _v2.subVectors(An, H); let dist = _v2.length(); _v2.multiplyScalar(1 / (dist || 1)); dist = Math.min(dist, (L1 + L2) * .999);
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  _v3.copy(bend).addScaledVector(_v2, -bend.dot(_v2)).normalize();
  out.copy(H).addScaledVector(_v2, a).addScaledVector(_v3, h);
}
function glowSprite(color, scale) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: A().glowMap, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(scale); return s; }
function makeLasers(n, colors, len) {
  const g = new THREE.Group(); const geo = new THREE.CylinderGeometry(.045, .045, len, 5, 1, true); geo.rotateX(PI / 2); geo.translate(0, 0, len / 2);
  const beams = []; for (let i = 0; i < n; i++) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[i % colors.length]).multiplyScalar(4), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }); const b = new THREE.Mesh(geo, m); b.frustumCulled = false; b.userData.keep = true; g.add(b); beams.push({ b, ph: i / n * TAU, sp: R(.4, 1.1) }); }
  g.userData.beams = beams; g.visible = false; return g;
}

// vertex-coloured flat-panel kit (cubist planes with thick black outlines)
class Kit {
  constructor() { this.P = []; this.C = []; this.c = new THREE.Color(); }
  tri(a, b, c, col) { this.P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) this.C.push(col.r, col.g, col.b); }
  poly(pts, hex) { const c = new THREE.Color(hex); for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], c); }
  bar(a, b, w, hex = 0x111111) {
    const c = new THREE.Color(hex), P0 = V(...a), P1 = V(...b), d = P1.clone().sub(P0).normalize();
    const ref = Math.abs(d.y) < .9 ? _UP : V(1, 0, 0); const u = V().crossVectors(d, ref).normalize().multiplyScalar(w), v = V().crossVectors(d, u).normalize().multiplyScalar(w);
    P0.addScaledVector(d, -w * .7); P1.addScaledVector(d, w * .7);
    const cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const ca = cs.map(([p, q]) => P0.clone().addScaledVector(u, p).addScaledVector(v, q).toArray()), cb = cs.map(([p, q]) => P1.clone().addScaledVector(u, p).addScaledVector(v, q).toArray());
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.tri(ca[i], cb[i], cb[j], c); this.tri(ca[i], cb[j], ca[j], c); }
  }
  line(pts, w, hex, closed) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.bar(pts[i], pts[(i + 1) % pts.length], w, hex); }
  panel(pts, hex, w = .065) { this.poly(pts, hex); this.line(pts, w, 0x111111, true); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.computeVertexNormals(); return g; }
}

// ============================================================ shared geometry
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 12, 8),
  sphLo: new THREE.SphereGeometry(1, 8, 6),
  knob: new THREE.SphereGeometry(1, 6, 4),
  oct: new THREE.OctahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cylLo: new THREE.CylinderGeometry(1, 1, 1, 6),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4),
  tire: new THREE.CylinderGeometry(1, 1, 1, 16),
  hub: new THREE.CylinderGeometry(1, 1, 1, 10),
  halo: new THREE.TorusGeometry(1, .07, 4, 16),
  ring: new THREE.TorusGeometry(1, .12, 4, 12),
  plane: new THREE.PlaneGeometry(1, 1),
};
G.lamp = new THREE.IcosahedronGeometry(1, 1); G.eye = new THREE.SphereGeometry(1, 14, 9).rotateX(PI / 2); // iris pole -> +Z

// ============================================================ textures
const TX = {};

function starryTex() {
  if (TX.starry) return TX.starry;
  const W = 1024, H = 384, [c, x] = cnv(W, H), r = srnd(11), pk = (a) => a[(r() * a.length) | 0];
  const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#173a86'); gr.addColorStop(.75, '#1f4a9c'); gr.addColorStop(1, '#0f2350'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  const vort = [{ x: 330, y: 160, r: 95, s: 1 }, { x: 545, y: 120, r: 62, s: -1 }, { x: 830, y: 185, r: 80, s: 1 }];
  const stars = [{ x: 110, y: 75, r: 32 }, { x: 225, y: 245, r: 22 }, { x: 455, y: 60, r: 28 }, { x: 660, y: 235, r: 25 }, { x: 705, y: 70, r: 30 }, { x: 980, y: 280, r: 22 }, { x: 40, y: 220, r: 20 }];
  const moon = { x: 925, y: 80, r: 44 }, srcs = stars.concat([moon]);
  const flow = (px, py) => {
    let vx = 1, vy = .45 * Math.sin(px * .011 + py * .004) + .25 * Math.sin(px * .027);
    for (const v of vort) { const dx = px - v.x, dy = py - v.y, d = Math.hypot(dx, dy) + 1e-3, f = 2.6 * Math.exp(-Math.pow(d / (v.r * 1.5), 2)); vx += -dy / d * f * v.s; vy += dx / d * f * v.s; }
    for (const s of srcs) { const dx = px - s.x, dy = py - s.y, d = Math.hypot(dx, dy) + 1e-3, f = 2.2 * Math.exp(-Math.pow(d / (s.r * 2), 2)); vx += -dy / d * f; vy += dx / d * f; }
    const l = Math.hypot(vx, vy); return [vx / l, vy / l];
  };
  const BL = ['#1b419b', '#2a56b0', '#3a69c2', '#163781', '#5585cf', '#86b1e3', '#244d9f', '#0f2c6e'], PALE = ['#a9cdee', '#d8e8f2', '#7fb0e0', '#eef0c8', '#b9d6ea'], YEL = ['#f7e27a', '#fff2a8', '#efc93e', '#f6f0c9', '#e6b52e'];
  x.lineCap = 'round';
  const stroke = (px, py, col, w, steps, step) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < steps; k++) { const f = flow(px, py); px += f[0] * step; py += f[1] * step; x.lineTo(px, py); } x.stroke(); };
  for (let i = 0; i < 7500; i++) {
    const px = r() * W, py = r() * H * .84; let near = 1e9, vn = 1e9;
    for (const s of srcs) near = Math.min(near, Math.hypot(px - s.x, py - s.y) / s.r);
    for (const v of vort) vn = Math.min(vn, Math.hypot(px - v.x, py - v.y) / v.r);
    let col;
    if (near < 2.4) col = (near < 1.4 || r() < .6) ? pk(YEL) : pk(PALE);
    else if (vn < 1.5 && r() < .7) col = r() < .2 ? pk(YEL) : pk(PALE);
    else col = r() < .1 ? pk(PALE) : pk(BL);
    stroke(px, py, col, 2.5 + r() * 3.5, 4 + (r() * 5 | 0), 4 + r() * 2);
  }
  // rolling hills / village band
  for (let i = 0; i < 2200; i++) {
    const px = r() * W, base = H * .84 + 14 * Math.sin(px * .012) + 8 * Math.sin(px * .031), py = base + r() * (H - base) - 4;
    x.strokeStyle = pk(['#14295e', '#1d3a6e', '#25466b', '#1a3b3a', '#2c4f7a', '#3a5f8a']); x.lineWidth = 3 + r() * 3;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 8, py - 3 * r(), px + 16, py + (r() - .5) * 3); x.stroke();
  }
  for (let i = 0; i < 14; i++) { const px = 60 + i * 70 + r() * 30, py = H * .9 + r() * 10; x.fillStyle = '#f5d76e'; x.fillRect(px, py, 5, 5); }
  for (const s of stars) { const g2 = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * .6); g2.addColorStop(0, '#fffef0'); g2.addColorStop(.6, '#fff2a0'); g2.addColorStop(1, 'rgba(255,230,120,0)'); x.fillStyle = g2; x.beginPath(); x.arc(s.x, s.y, s.r * .6, 0, TAU); x.fill(); }
  // crescent moon in an orange halo
  x.fillStyle = 'rgba(240,170,50,.85)'; x.beginPath(); x.arc(moon.x, moon.y, moon.r * .78, 0, TAU); x.fill();
  const [mc, mx] = cnv(128, 128); mx.fillStyle = '#ffe87a'; mx.beginPath(); mx.arc(64, 64, 30, 0, TAU); mx.fill(); mx.globalCompositeOperation = 'destination-out'; mx.beginPath(); mx.arc(78, 54, 27, 0, TAU); mx.fill();
  x.drawImage(mc, moon.x - 64, moon.y - 64);
  return (TX.starry = ctex(c, true));
}
function cypressTex() {
  if (TX.cyp) return TX.cyp; const [c, x] = cnv(128, 256), r = srnd(5);
  x.fillStyle = '#16301b'; x.fillRect(0, 0, 128, 256); x.lineCap = 'round';
  const cols = ['#0f2414', '#2b5a2e', '#3f7a3a', '#183018', '#5a8a40', '#6d6a2a', '#0a160c', '#24482a'];
  for (let i = 0; i < 1100; i++) { const px = r() * 128, py = r() * 270; x.strokeStyle = cols[(r() * cols.length) | 0]; x.lineWidth = 2.5 + r() * 3.5; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + (r() - .5) * 18, py - 12, px + (r() - .5) * 10, py - 24); x.stroke(); }
  return (TX.cyp = ctex(c, true));
}
function signTex(text, fg, bg, w = 512, h = 64) {
  const k = 'sign' + text; if (TX[k]) return TX[k]; const [c, x] = cnv(w, h);
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `bold ${h * .58}px Georgia, "Times New Roman", serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 2);
  return (TX[k] = ctex(c));
}
// vase: lathe v rows follow the profile index (12 pts)
function vaseTex() {
  if (TX.vase) return TX.vase; const W = 512, H = 256, [c, x] = cnv(W, H), r = srnd(21);
  const rowY = (v) => (1 - v) * H;
  x.fillStyle = '#c0603a'; x.fillRect(0, 0, W, H);
  const band = (v0, v1, cols, n) => { for (let i = 0; i < n; i++) { const px = r() * W, py = rowY(v0) - r() * (rowY(v0) - rowY(v1)); x.strokeStyle = cols[(r() * cols.length) | 0]; x.lineWidth = 3 + r() * 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 10 + r() * 12, py + (r() - .5) * 4); x.stroke(); } };
  x.lineCap = 'round';
  band(0, 1, ['#b5532f', '#cf6e43', '#a8482a', '#d98055', '#c26038'], 2200);
  // yellow belly band with "Vincent"
  x.fillStyle = '#e8b53c'; x.fillRect(0, rowY(.37), W, rowY(.17) - rowY(.37));
  band(.17, .37, ['#f2c94c', '#e0a52e', '#f7dd7a', '#d89a2a'], 900);
  x.fillStyle = '#2c5aa0'; x.fillRect(0, rowY(.395), W, 7); x.fillRect(0, rowY(.165), W, 5);
  x.font = 'italic bold 30px "Brush Script MT", "Segoe Script", cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1f4a9a';
  for (const u of [.25, .75]) x.fillText('Vincent', u * W, (rowY(.37) + rowY(.17)) / 2);
  // ochre neck
  x.fillStyle = '#d99a35'; x.fillRect(0, rowY(.78), W, rowY(.5) - rowY(.78)); band(.5, .78, ['#e6ad45', '#c98a2c', '#efc163'], 700);
  x.fillStyle = '#2c5aa0'; x.fillRect(0, rowY(.5), W, 5);
  return (TX.vase = ctex(c, true));
}
function sunflowerTex() {
  if (TX.sun) return TX.sun; const [c, x] = cnv(256, 256), r = srnd(31);
  for (let layer = 0; layer < 2; layer++) {
    const n = layer ? 17 : 21;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + layer * .17 + (r() - .5) * .12, len = (layer ? 92 : 118) * (.85 + r() * .15), w = 15 + r() * 9, curl = (r() - .5) * 18;
      x.save(); x.translate(128, 128); x.rotate(a);
      const gr = x.createLinearGradient(20, 0, len, 0); gr.addColorStop(0, layer ? '#c8701a' : '#d9821e'); gr.addColorStop(.45, '#f2b72a'); gr.addColorStop(1, '#ffe066');
      x.fillStyle = gr; x.beginPath(); x.moveTo(20, 0); x.bezierCurveTo(len * .35, -w, len * .8, -w * .6 + curl * .5, len, curl); x.bezierCurveTo(len * .8, w * .6 + curl * .5, len * .35, w, 20, 0); x.fill();
      x.strokeStyle = 'rgba(150,70,10,.65)'; x.lineWidth = 1.6; x.stroke();
      x.strokeStyle = 'rgba(190,110,20,.5)'; x.lineWidth = 1.2; for (let k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(30, k * 3); x.quadraticCurveTo(len * .6, k * w * .3 + curl * .3, len * .9, curl * .9 + k * 2); x.stroke(); }
      x.restore();
    }
  }
  x.fillStyle = '#4a2a0c'; x.beginPath(); x.arc(128, 128, 30, 0, TAU); x.fill();
  return (TX.sun = ctex(c));
}
function seedTex() {
  if (TX.seed) return TX.seed; const [c, x] = cnv(128, 128);
  x.fillStyle = '#3b230c'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) { const a = i * 2.39996, rr = Math.sqrt(i) * 3.9; const px = 64 + Math.cos(a) * rr, py = 64 + Math.sin(a) * rr; x.fillStyle = i < 30 ? '#6b7a2a' : i % 3 ? '#8a4a12' : '#c8701a'; x.beginPath(); x.arc(px, py, 2.6, 0, TAU); x.fill(); }
  return (TX.seed = ctex(c));
}
function dabTex(key, base, pal, n, horiz) {
  if (TX[key]) return TX[key]; const W = 512, H = 512, [c, x] = cnv(W, H), r = srnd(key.length * 977 + 3);
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    const px = r() * W, py = r() * H, w = (4 + r() * 7) * (horiz ? 1.9 : 1.2), h = 2.5 + r() * 3.5, rot = horiz ? (r() - .5) * .35 : r() * PI;
    x.globalAlpha = .55 + r() * .45; x.fillStyle = pal[(r() * pal.length) | 0];
    for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) { if (ox && (px > 20 && px < W - 20)) continue; if (oy && (py > 20 && py < H - 20)) continue; x.beginPath(); x.ellipse(px + ox, py + oy, w, h, rot, 0, TAU); x.fill(); }
  }
  x.globalAlpha = 1; return (TX[key] = ctex(c, true));
}
const waterTex = () => dabTex('water', '#6f8fc0', ['#8fb0d8', '#b7c9e8', '#c9b4df', '#7fa7a0', '#a8d0b8', '#e9e1f2', '#f2d9a0', '#5e7fb5', '#9fc6c0'], 9000, true);
const gardenTex = () => dabTex('garden', '#7f9fc4', ['#b9a6dc', '#e8a8c8', '#6f9a5a', '#a8c878', '#f2d9a0', '#8cb8d8', '#5a8a5a', '#f4b8b0', '#c8b8f0'], 6000, false);


// ============================================================ shared car parts

// ============================================================ 1. THE STARRY NIGHT EXPRESS (Van Gogh)
function flameLathe(h, rmax, twist, ph) {
  const prof = [[0, 0], [.55, .04], [.85, .12], [.98, .26], [.92, .42], [.76, .57], [.56, .71], [.36, .83], [.18, .92], [.05, .98], [0, 1]];
  const geo = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0] * rmax, p[1] * h)), 10), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(x, z), rr = Math.hypot(x, z), u = y / h;
    const k = 1 + .2 * Math.sin(a * 3 + u * 9 + ph) * u, na = a + twist * u * u;
    pos.setXYZ(i, Math.sin(na) * rr * k + .22 * rmax * Math.sin(u * 7 + ph) * u, y, Math.cos(na) * rr * k);
  }
  geo.computeVertexNormals(); return geo;
}
function buildStarry() {
  seedFrom('starry');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .8, axles: [3.5, -3.4], halfW: 1.3, glow: 0x4fa8ff, hub: 0xffd84a });
  const L = 11, W = 3, y0 = 1.6, H = 3.3, top = y0 + H, nm = [], sprites = [];
  const starMat = new THREE.MeshStandardMaterial({ map: starryTex(), emissiveMap: starryTex(), emissive: 0xffffff, emissiveIntensity: .05, roughness: .8 }); nm.push([starMat, .04, .5]);
  M(boxGeoUV(W, H, L, L, H), starMat, 1, 1, 1, 0, y0 + H / 2, 0, g);
  M(G.box, mat(0x101a3a, { roughness: .7 }), 2.7, .5, 10.4, 0, y0 - .2, 0, g);
  M(G.box, mat(0x14204a, { roughness: .6 }), W + .12, .1, L + .12, 0, top + .05, 0, g);
  const deck = top + .1;
  // window frames (neon outlines so the painting shows through): two rows = double-decker
  const wf = neon(0xffd25a, .55);
  for (const s of [-1, 1]) for (const [yb, yt] of [[2.55, 3.45], [3.85, 4.55]]) {
    const x = s * (W / 2 + .03);
    noSh(M(G.box, wf, .05, .07, 8.6, x, yb, -.35, g)); noSh(M(G.box, wf, .05, .07, 8.6, x, yt, -.35, g));
    for (let i = 0; i <= 6; i++) noSh(M(G.box, wf, .05, yt - yb, .07, x, (yb + yt) / 2, -4.65 + i * 1.433, g));
  }
  // front: windscreens, destination sign, headlights; rear lights
  const glass = mat(0x0e1630, { roughness: .15, metalness: .4 });
  M(G.box, glass, 2.5, .95, .06, 0, 3.0, L / 2 + .01, g); M(G.box, glass, 2.5, .7, .06, 0, 4.2, L / 2 + .01, g);
  const signM = new THREE.MeshBasicMaterial({ map: signTex('STARRY NIGHT EXPRESS', '#ffd84a', '#0b1230') });
  noSh(M(G.plane, signM, 2.6, .34, 1, 0, 4.7, L / 2 + .05, g));
  noSh(M(G.box, wf, 2.6, .06, .06, 0, 3.5, L / 2 + .04, g)); noSh(M(G.box, wf, 2.6, .06, .06, 0, 2.5, L / 2 + .04, g));
  for (const s of [-1, 1]) { noSh(M(G.sphLo, neon(0xfff4d8, 1.3), .22, .22, .1, s * 1.15, 2.05, L / 2 + .03, g)); noSh(M(G.box, neon(0xff2a2a, 1), .3, .25, .06, s * 1.2, 2.1, -L / 2 - .03, g)); }
  // roof railing
  const goldM = mat(0xd9a63a, { roughness: .3, metalness: .5 }), rail = neon(0xffe066, .8);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) M(G.cylLo, goldM, .05, .9, .05, s * 1.45, deck + .45, -5.2 + i * 2.08, g); noSh(M(G.box, rail, .07, .07, 10.6, s * 1.45, deck + .9, 0, g)); }
  noSh(M(G.box, rail, 2.9, .07, .07, 0, deck + .9, 5.3, g)); noSh(M(G.box, rail, 2.9, .07, .07, 0, deck + .9, -5.3, g));
  // stars on poles with rotating halo rings
  const poleM = mat(0x1a1a24, { roughness: .5, metalness: .5 }), spin = [];
  const starSpecs = [{ x: -1.42, z: 3.6, h: 3.2, s: 1.0, lean: .22 }, { x: 1.42, z: 1.2, h: 4.1, s: 1.15, lean: -.2 }, { x: -1.42, z: -2.2, h: 3.7, s: .95, lean: .2 }, { x: 1.42, z: -3.9, h: 2.9, s: .8, lean: -.24 }];
  for (const sp of starSpecs) {
    const pg = grp(g, sp.x, deck, sp.z); pg.rotation.z = sp.lean; M(G.cylLo, poleM, .06, sp.h, .06, 0, sp.h / 2, 0, pg);
    const st = grp(pg, 0, sp.h, 0); st.rotation.z = -sp.lean;
    noSh(M(G.sphLo, neon(0xfff0a0, 1.1), .36 * sp.s, .36 * sp.s, .36 * sp.s, 0, 0, 0, st));
    const r1 = keep(noSh(M(G.halo, neon(0xffd84a, .8), .72 * sp.s, .72 * sp.s, .72 * sp.s, 0, 0, 0, st)));
    const r2 = keep(noSh(M(G.halo, neon(0x9fd4ff, .6), 1.02 * sp.s, 1.02 * sp.s, 1.02 * sp.s, 0, 0, 0, st)));
    const spr = glowSprite(0xffe9a0, 3.0 * sp.s); st.add(spr); sprites.push([spr, .5]);
    spin.push({ r1, r2, ph: R(0, TAU), st, by: sp.h });
  }
  // crescent moon
  const mg = grp(g, 1.42, deck, 4.0); mg.rotation.z = -.18; M(G.cylLo, poleM, .06, 4.4, .06, 0, 2.2, 0, mg);
  const moon = grp(mg, 0, 4.6, 0); moon.rotation.y = PI / 2;
  noSh(M(new THREE.TorusGeometry(.62, .26, 6, 14, PI * 1.15), neon(0xffc83a, 1.3), 1, 1, 1, 0, 0, 0, moon)).rotation.z = -.55;
  const mh = keep(noSh(M(G.halo, neon(0xffa23a, .8), 1.15, 1.15, 1.15, 0, 0, 0, moon)));
  const msp = glowSprite(0xffc060, 4.2); moon.add(msp); sprites.push([msp, .9]);
  // the great swirl (rotating double spiral) above the roof
  const sw = grp(g, -1.42, deck, .2); sw.rotation.z = .1; M(G.cylLo, poleM, .07, 5.6, .07, 0, 2.8, 0, sw);
  const swirl = grp(sw, -.1, 5.9, 0);
  const spiral = (ph) => { const pts = []; for (let i = 0; i <= 44; i++) { const u = i / 44, a = u * 2.7 * TAU + ph, rr = .12 + 1.55 * u; pts.push(V(0, Math.sin(a) * rr, Math.cos(a) * rr)); } return tube(pts, .085, 44, 4); };
  noSh(M(spiral(0), neon(0x8cc8ff, 1.1), 1, 1, 1, 0, 0, 0, swirl)); noSh(M(spiral(PI), neon(0xfff1b0, 1), 1, 1, 1, 0, 0, 0, swirl));
  const ssp = glowSprite(0x9ccfff, 5); swirl.add(ssp); sprites.push([ssp, .5]);
  // flame-shaped cypress at the back
  const cyM = new THREE.MeshStandardMaterial({ map: cypressTex(), roughness: .9, emissive: 0x2a6a30, emissiveIntensity: .0 }); cyM.map.repeat.set(2, 3); nm.push([cyM, 0, .25]);
  const cyp = grp(g, 0, 1.0, -6.0), lobes = [];
  for (const [h, rm, x, z, tw, ph] of [[9.4, 1.25, 0, 0, 1.2, 0], [6.6, .95, .55, .35, -1, 2], [7.6, .85, -.5, -.25, 1.6, 4]]) { const lb = grp(cyp, x, 0, z); M(flameLathe(h, rm, tw, ph), cyM, 1, 1, 1, 0, 0, 0, lb); lobes.push(lb); }
  const len = 12.6;
  return finishCar('starry', g, {
    deck, seat: [0, deck, 4.2], dancers: [[-.7, deck, 1.9], [.8, deck, .3], [-.6, deck, -1.6], [.7, deck, -3.0]],
    poofers: [[-1.1, deck, -4.5], [1.1, deck, -4.5]], spotColor: 0x7fb0ff, nightMats: nm, sprites, wheels, Rw, len, height: 12.4,
    update(dt, t) {
      for (const s of spin) { s.r1.rotation.set(t * 1.1 + s.ph, PI / 2 + .5 * Math.sin(t * .7 + s.ph), 0); s.r2.rotation.set(.6, t * .8 + s.ph, 0); s.st.position.y = s.by + .12 * Math.sin(t * 1.3 + s.ph); }
      mh.rotation.x = t * .6; swirl.rotation.x = -t * .9;
      for (let i = 0; i < lobes.length; i++) lobes[i].rotation.z = .035 * Math.sin(t * 1.1 + i * 2);
    },
  });
}

// ============================================================ 2. SUNFLOWER CRUISER (Van Gogh)
function buildSunflower() {
  seedFrom('sunflower');
  const { g, wheels, Rw, glowM } = chassis({ len: 8.6, frameW: 2.2, R: .8, axles: [3.0, -3.0], halfW: 1.55, glow: 0xffb020, hub: 0x46c8ff });
  const nm = [], SX = 2.1, SZ = 5.0;
  const prof = [[.5, .55], [.78, .9], [.95, 1.5], [1.0, 2.1], [.96, 2.6], [.84, 3.0], [.74, 3.3], [.76, 3.55], [.88, 3.75], [.92, 3.85], [.84, 3.82], [.74, 3.45]];
  const vgeo = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 22); vgeo.scale(SX, 1, SZ);
  const vaseM = new THREE.MeshStandardMaterial({ map: vaseTex(), roughness: .75, side: THREE.DoubleSide, emissiveMap: vaseTex(), emissive: 0xffffff, emissiveIntensity: 0 }); nm.push([vaseM, 0, .35]);
  M(vgeo, vaseM, 1, 1, 1, 0, 0, 0, g);
  M(new THREE.CylinderGeometry(1, 1, .12, 24), mat(0x3a9a96, { roughness: .8 }), 1.52, 1, 3.65, 0, 3.42, 0, g);
  const deck = 3.48;
  noSh(M(ellipseTube(.93 * SX, .93 * SZ, 3.86, .06, 44), neon(0xffc21a, 1), 1, 1, 1, 0, 0, 0, g));
  noSh(M(ellipseTube(.85 * SX, .85 * SZ, 3.0, .06, 44), neon(0x2c7cff, 1), 1, 1, 1, 0, 0, 0, g));
  // sunflowers
  const petalM = new THREE.MeshStandardMaterial({ map: sunflowerTex(), emissiveMap: sunflowerTex(), emissive: 0xffb52a, emissiveIntensity: 0, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 }); nm.push([petalM, .0, 1.1]);
  const seedM = new THREE.MeshStandardMaterial({ map: seedTex(), roughness: .9 }), stalkM = mat(0x4f7a2a, { roughness: .8 }), leafM = mat(0x5d8f2f, { roughness: .8, flatShading: true }), calyxM = mat(0x3f6a22, { roughness: .8 }), ringM = neon(0xff9a1a, 1);
  const discGeo = new THREE.CylinderGeometry(1, 1, 1, 18);
  const specs = [{ phi: PI, h: 5.6, D: 3.1, up: .5 }, { phi: 2.45, h: 4.6, D: 2.6, up: .25 }, { phi: -2.45, h: 4.2, D: 2.5, up: .25 }, { phi: 1.95, h: 3.3, D: 2.1, up: .1 }, { phi: -1.95, h: 3.6, D: 2.2, up: .1 }, { phi: 2.85, h: 2.9, D: 1.8, up: 0 }, { phi: .62, h: 2.3, D: 1.55, up: .3 }, { phi: -.62, h: 2.5, D: 1.6, up: .3 }];
  const heads = [];
  for (const s of specs) {
    const dir = V(Math.sin(s.phi), 0, Math.cos(s.phi)), base = V(dir.x * 1.25, deck, dir.z * 3.15), topP = base.clone().addScaledVector(dir, .9 + s.D * .2).setY(deck + s.h);
    M(taperTube([base, base.clone().addScaledVector(dir, .25).setY(deck + s.h * .45), topP.clone().addScaledVector(dir, -.25).setY(deck + s.h * .85), topP], lin(.15, .09), 10, 5), stalkM, 1, 1, 1, 0, 0, 0, g);
    for (const k of [.35, .6]) { const lp = base.clone().lerp(topP, k), lf = M(G.knob, leafM, .75, .06, .3, lp.x + dir.x * .35, lp.y, lp.z + dir.z * .35, g); lf.rotation.y = Math.atan2(dir.x, dir.z) + PI / 2 + (k > .5 ? .6 : -.6); lf.rotation.z = k > .5 ? .5 : -.4; }
    const piv = grp(g, topP.x, topP.y, topP.z); _v1.set(dir.x, s.up + .3, dir.z * .3 + .45).normalize(); piv.quaternion.setFromUnitVectors(_Z, _v1);
    const bob = grp(piv), D = s.D;
    noSh(M(G.plane, petalM, D, D, 1, 0, 0, 0, bob)); noSh(M(G.plane, petalM, D * .9, D * .9, 1, 0, 0, -.07, bob)).rotation.z = .14;
    M(discGeo, seedM, D * .21, .28, D * .21, 0, 0, .08, bob).rotation.x = PI / 2;
    noSh(M(G.ring, ringM, D * .22, D * .22, D * .22, 0, 0, .1, bob));
    M(G.cone, calyxM, D * .2, .5, D * .2, 0, 0, -.32, bob).rotation.x = -PI / 2;
    heads.push({ bob, ph: R(0, TAU), sp: R(1.2, 2) });
  }
  return finishCar('sunflower', g, {
    deck, seat: [0, deck, 2.4], dancers: [[-.6, deck, .9], [.7, deck, -.5], [-.6, deck, -1.8], [.45, deck, -2.5]],
    poofers: [[-.8, deck, -2.8], [.8, deck, -2.8]], spotColor: 0xffc04a, nightMats: nm, wheels, Rw, glowM, len: 10.6, height: 10.6,
    update(dt, t, ctx, night, sp) {
      const k = 1 + Math.min(1, sp / 5);
      for (const h of heads) { h.bob.rotation.x = Math.sin(t * h.sp + h.ph) * .13 * k; h.bob.rotation.y = Math.sin(t * h.sp * .7 + h.ph * 2) * .1; h.bob.rotation.z = t * .15 + h.ph; }
    },
  });
}

// ============================================================ 3. WATER LILY BARGE (Monet)
function buildLily() {
  seedFrom('lily');
  const { g, wheels, Rw, glowM } = chassis({ len: 9, frameW: 2.2, R: .72, axles: [3.0, -3.0], halfW: 1.55, glow: 0x8ff0ff, hub: 0xff9ccf });
  const nm = [];
  const zs = [-5.2, -4.9, -4.3, -3, -1, 1, 2.5, 3.5, 4.4, 5.1, 5.7], hw = [1.2, 1.7, 1.95, 2.05, 2.05, 2.05, 1.95, 1.7, 1.25, .7, 0];
  const outline = (inset) => { const pts = []; for (let i = 0; i < zs.length; i++) pts.push([Math.max(.05, hw[i] - inset), Math.max(-5.2 + inset, Math.min(zs[i], 5.7 - inset * 2.2))]); return pts; };
  const shapeOf = (inset) => { const p = outline(inset), sh = new THREE.Shape(); sh.moveTo(-p[0][0], -p[0][1]); for (let i = 0; i < p.length; i++) sh.lineTo(p[i][0], -p[i][1]); for (let i = p.length - 2; i >= 0; i--) sh.lineTo(-p[i][0], -p[i][1]); return sh; };
  const hullTex = gardenTex().clone(); hullTex.repeat.set(.13, .2); hullTex.needsUpdate = true;
  const hullM = new THREE.MeshStandardMaterial({ map: hullTex, roughness: .8, emissiveMap: hullTex, emissive: 0xffffff, emissiveIntensity: 0 }); nm.push([hullM, 0, .3]);
  const hull = new THREE.ExtrudeGeometry(shapeOf(0), { depth: 1.2, bevelEnabled: true, bevelThickness: .15, bevelSize: .12, bevelSegments: 2 }); hull.rotateX(-PI / 2);
  M(hull, hullM, 1, 1, 1, 0, 1.25, 0, g);
  const gsh = shapeOf(0); gsh.holes.push(shapeOf(.28));
  const gun = new THREE.ExtrudeGeometry(gsh, { depth: .42, bevelEnabled: false }); gun.rotateX(-PI / 2);
  M(gun, mat(0xf4ecdc, { roughness: .6 }), 1, 1, 1, 0, 2.6, 0, g);
  // waterline glow
  const wl = []; const p0 = outline(-.14); for (let i = 0; i < p0.length; i++) wl.push(V(p0[i][0], 1.5 + .06 * Math.sin(i * 2), p0[i][1])); for (let i = p0.length - 2; i > 0; i--) wl.push(V(-p0[i][0], 1.5 + .06 * Math.sin(i * 2 + 1), p0[i][1]));
  noSh(M(tube(wl, .055, 60, 4, true), neon(0x8ff0ff, .9), 1, 1, 1, 0, 0, 0, g));
  // pond surface
  const wtex = waterTex().clone(); wtex.repeat.set(.13, .13); wtex.needsUpdate = true;
  const waterM = new THREE.MeshStandardMaterial({ map: wtex, roughness: .25, metalness: .1, emissiveMap: wtex, emissive: 0xffffff, emissiveIntensity: .05 }); nm.push([waterM, .05, .45]);
  const wgeo = new THREE.ShapeGeometry(shapeOf(.28)); wgeo.rotateX(-PI / 2); M(wgeo, waterM, 1, 1, 1, 0, 2.62, 0, g);
  const deck = 2.74, wood = mat(0x9a6a3e, { roughness: .8 });
  M(G.box, wood, 2.9, .12, 2.3, 0, deck - .06, 2.85, g); M(G.box, wood, 3.4, .12, 1.85, 0, deck - .06, -3.85, g);
  // Japanese arched bridge (Monet's green bridge), spanning the pond lengthwise
  const bz0 = -2.95, bz1 = 1.75, span = bz1 - bz0, bh = 1.3, bm = mat(0x3d8a5a, { roughness: .6 });
  const arcY = (u) => deck + bh * Math.sin(PI * u);
  for (let i = 0; i < 14; i++) { const u = (i + .5) / 14, pl = M(G.box, bm, 1.5, .09, span / 14 * 1.12, 0, arcY(u), bz0 + u * span, g); pl.rotation.x = -Math.atan(bh * PI / span * Math.cos(PI * u)); }
  for (const s of [-1, 1]) for (const hh of [.55, 1.0]) { const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(V(s * .72, arcY(u) + hh, bz0 + u * span)); } M(tube(pts, .055, 18, 4), bm, 1, 1, 1, 0, 0, 0, g); }
  for (const s of [-1, 1]) for (let i = 0; i <= 5; i++) { const u = i / 5; M(G.cylLo, bm, .06, 1.05, .06, s * .72, arcY(u) + .5, bz0 + u * span, g); }
  // lily pads & flowers on the pond
  const padA = mat(0x4f8f4a, { roughness: .7 }), padB = mat(0x76b05a, { roughness: .7 }), padGeo = new THREE.CircleGeometry(1, 11, .3, TAU - .6).rotateX(-PI / 2);
  const petalP = neon(0xff9ccf, .45), petalW = neon(0xfff0f5, .4), heart = neon(0xffd84a, .8), cupGeo = new THREE.ConeGeometry(1, 1, 6, 1, true).rotateX(PI);
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1, z = R(-2.7, 1.5), x = s * R(1.0, 1.75), pr = R(.28, .55);
    const pd = M(padGeo, i % 3 ? padA : padB, pr, 1, pr, x, 2.65 + i * .001, z, g); pd.rotation.y = R(0, TAU); pd.castShadow = false;
    if (i % 2 === 0 || i % 5 === 0) { const f = R(.22, .32); noSh(M(cupGeo, i % 4 ? petalP : petalW, f, f * .9, f, x + R(-.1, .1), 2.65 + f * .45, z, g)); noSh(M(cupGeo, i % 4 ? petalP : petalW, f * .7, f * .8, f * .7, x, 2.68 + f * .5, z, g)).rotation.y = .5; noSh(M(G.knob, heart, f * .25, f * .25, f * .25, x, 2.7 + f * .3, z, g)); }
  }
  // parasol (Woman with a Parasol) on the stern deck
  const pg = grp(g, -1.15, deck, -4.3); pg.rotation.z = .25; pg.rotation.x = -.15;
  M(G.cylLo, mat(0x6b4f3a), .04, 2.6, .04, 0, 1.3, 0, pg);
  const parM = new THREE.MeshStandardMaterial({ map: gardenTex(), roughness: .8, side: THREE.DoubleSide });
  M(new THREE.ConeGeometry(1.25, .55, 12, 1, true), parM, 1, 1, 1, 0, 2.55, 0, pg);
  // lantern posts + strings of paper lanterns
  const postM = mat(0x3d5a4a, { roughness: .6 }), strM = mat(0x2a2a2a), lcols = [0xffb38a, 0xff9ccf, 0xc8a8ff, 0xfff0a8], lanterns = [];
  const lgeo = new THREE.SphereGeometry(1, 8, 6), capM = mat(0x2a1a12);
  const corners = [[-1.7, 4.0], [1.7, 4.0], [-1.85, -4.6], [1.85, -4.6]], PH = 3.6;
  for (const [x, z] of corners) { M(G.cylLo, postM, .07, PH, .07, x, deck + PH / 2, z, g); noSh(M(lgeo, neon(lcols[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)], .8), .3, .38, .3, x, deck + PH + .3, z, g)); M(G.cylLo, capM, .18, .08, .18, x, deck + PH + .68, z, g); }
  for (const s of [-1, 1]) {
    const a = V(s * 1.7, deck + PH, 4.0), b = V(s * 1.85, deck + PH, -4.6), pts = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(a.clone().lerp(b, u).add(V(0, -.6 * Math.sin(PI * u), 0))); }
    M(tube(pts, .02, 16, 3), strM, 1, 1, 1, 0, 0, 0, g);
    for (let i = 1; i <= 5; i++) { const u = i / 6, p = a.clone().lerp(b, u).add(V(0, -.6 * Math.sin(PI * u), 0)); const lg = grp(g, p.x, p.y, p.z); noSh(M(lgeo, neon(lcols[(i + (s > 0 ? 1 : 0)) % 4], .75), .26, .34, .26, 0, -.42, 0, lg)); M(G.cylLo, capM, .14, .06, .14, 0, -.08, 0, lg); lanterns.push({ lg, ph: R(0, TAU) }); }
  }
  // bow lantern
  noSh(M(lgeo, neon(0xfff0a8, .9), .25, .32, .25, 0, 3.3, 5.35, g));
  return finishCar('lily', g, {
    deck, seat: [0, deck, 3.3], dancers: [[-.9, deck, -3.6], [.9, deck, -4.0], [0, deck + bh + .05, -.6], [-.7, deck, 2.2]],
    poofers: [[-1.25, deck, -4.25], [1.25, deck, -4.25]], spotColor: 0xffb3d9, nightMats: nm, wheels, Rw, glowM, len: 11.2, height: 7.2,
    update(dt, t) {
      wtex.offset.x = (t * .01) % 1; wtex.offset.y = Math.sin(t * .2) * .02;
      for (const l of lanterns) { l.lg.rotation.x = .12 * Math.sin(t * 1.4 + l.ph); l.lg.rotation.z = .1 * Math.sin(t * 1.1 + l.ph * 2); }
    },
  });
}

// ============================================================ paints and small shared pieces
const PT = (c) => mat(c, { roughness: .3 }), WD = (c) => mat(c, { roughness: .8 }), CL = (c) => mat(c, { roughness: .92 }), MT = (c, r = .3) => mat(c, { roughness: r, metalness: .8 });
const CHROME = () => MT(0xdfe3ea, .18), BRASS = () => MT(0xe0a93c, .28);
// a flat 2D cut-out standing on a car: pts, material, depth, place
const cut = (p, pts, m, d, x, y, z, rx, ry, rz, bev) => put(slab(pts, d, bev ?? Math.min(.05, d * .3)), m, p, x, y, z, rx, ry, rz);
function lampBall(p, c, r, x, y, z, k = 1) { const o = quiet(put(r < .16 ? G.lamp : new THREE.SphereGeometry(1, 12, 9), neon(c, k), p, x, y, z)); o.scale.setScalar(r); return o; }
// a paper lantern: ribbed glowing body between two dark caps
function paperLamp(p, c, r, x, y, z, k = .9) {
  const g = grp(p, x, y, z), geo = new THREE.SphereGeometry(r, 16, 10), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 + .05 * Math.cos(q.getY(i) / r * 14); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } geo.computeVertexNormals();
  quiet(put(geo, neon(c, k), g)); for (const s of [-1, 1]) put(G.cyl, WD(0x4a2a1c), g, 0, s * r * .97, 0).scale.set(r * .42, r * .16, r * .42); return g;
}
function railing(p, pts, y, h, post, top) { for (let i = 0; i < pts.length - 1; i++) { const a = V(pts[i][0], y + h, pts[i][1]), b = V(pts[i + 1][0], y + h, pts[i + 1][1]), n = Math.max(1, Math.round(a.distanceTo(b) / 1.1)); for (let k = 0; k <= n; k++) { const q = a.clone().lerp(b, k / n); put(G.cyl, post, p, q.x, y + h / 2, q.z).scale.set(.055, h, .055); } const r = put(G.cyl, top, p); placeSeg(r, a, b, .07); } }

// ============================================================ 4. SCRAPYARD STAG (welded from bonnets, road signs and one very good reflector)
function signTexs() {   // six road signs nobody has ever obeyed, on one sheet
  return TX.signs || (TX.signs = (() => {
    const [c, x] = cnv(768, 512); x.fillStyle = '#fff'; x.fillRect(0, 0, 768, 512);
    const at = (i, f) => { x.save(); x.translate((i % 3) * 256 + 128, Math.floor(i / 3) * 256 + 128); x.lineCap = x.lineJoin = 'round'; f(); x.restore(); };
    const T = (s, px, y, col = '#1d1a18') => { x.fillStyle = col; x.font = `900 ${px}px Rubik, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, y); };
    at(0, () => { x.fillStyle = '#e8402f'; x.beginPath(); x.arc(0, 0, 126, 0, TAU); x.fill(); x.fillStyle = '#fff6e2'; x.beginPath(); x.arc(0, 0, 92, 0, TAU); x.fill(); T('5', 130, 0); T('IF YOU MUST', 21, 62); });
    at(1, () => { x.fillStyle = '#ffc52e'; x.fillRect(-128, -128, 256, 256); x.strokeStyle = '#1d1a18'; x.lineWidth = 15; x.beginPath(); for (let a = 0; a < 15; a += .2) x.lineTo(Math.cos(a) * a * 4.6 - 8, Math.sin(a) * a * 4.6 + 8); x.stroke(); });      // a road that never arrives
    at(2, () => { x.fillStyle = '#2f8f5a'; x.fillRect(-128, -128, 256, 256); T('NOWHERE', 48, -44, '#fff6e2'); T('2 miles', 40, 8, '#ffd23f'); T('back 2', 40, 56, '#fff6e2'); });
    at(3, () => { x.fillStyle = '#2f6fb5'; x.beginPath(); x.arc(0, 0, 126, 0, TAU); x.fill(); x.strokeStyle = '#fff6e2'; x.lineWidth = 24; x.beginPath(); x.arc(0, 4, 56, .25, PI - .25); x.stroke(); x.fillStyle = '#fff6e2'; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 40, -36, 14, 0, TAU); x.fill(); } });      // mandatory smile
    at(4, () => { x.fillStyle = '#ff6b35'; x.fillRect(-128, -128, 256, 256); T('DEER', 66, -38, '#fff6e2'); T('DRIVING', 50, 28, '#1d1a18'); });
    at(5, () => { x.fillStyle = '#fff6e2'; x.fillRect(-128, -128, 256, 256); x.strokeStyle = '#2f6fb5'; x.lineWidth = 10; x.strokeRect(-112, -62, 224, 124); T('0H D33R', 50, 4, '#2f6fb5'); });
    return ctex(c);
  })());
}
const signCell = (geo, i) => { const p = geo.attributes.position, uv = new Float32Array(p.count * 2); geo.computeBoundingBox(); const b = geo.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y; for (let k = 0; k < p.count; k++) { uv[k * 2] = ((i % 3) + .02 + .96 * (p.getX(k) - b.min.x) / w) / 3; uv[k * 2 + 1] = (1 - Math.floor(i / 3) + .02 + .96 * (p.getY(k) - b.min.y) / h) / 2; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; };
function buildStag() {
  seedFrom('stag');
  const { g, wheels, Rw, glowM } = chassis({ len: 8.4, frameW: 2.6, R: .75, axles: [1.7, -3.0], halfW: 1.5, glow: 0xff7a3a, hub: 0xffd23f, paint: 0x9c4a2c });
  const deck = 4.62, nm = [], scrap = [0x3fa7a0, 0xf0dcae, 0xd9582e, 0x5b86b8, 0xe9b23c, 0xc8d8d0, 0xb8452f, 0x7fae72].map(PT), rust = mat(0x6e3a26, { roughness: .75, metalness: .2 }), chrome = CHROME(), tyre = CL(0x24201e);
  const sM = panelMat(signTexs(), { roughness: .4 }); nm.push([sM, .1, .7]);
  // the barrel of the beast: a rusty hull shingled with car bonnets, no two from the same wreck
  const sect = (v) => { const z = -4.2 + 6.3 * v, k = Math.sin(Math.min(1, v * 1.35 + .12) * PI * .5); return { y: 3.18 + .12 * Math.sin(v * 3), w: (1.62 + .16 * Math.sin(v * PI)) * (.72 + .28 * k), h: 1.36 * (.8 + .2 * k), k: .72, z }; };
  const fn = barrelFn(sect, -4.2, 2.1), hull = new THREE.CylinderGeometry(1, 1, 6.2, 20, 1).rotateX(PI / 2); put(hull, rust, g, 0, 3.18, -1.05).scale.set(1.5, 1.24, 1);
  for (const [geo, i, j] of tiles(fn, 7, 5, { gap: .035, lift: .09, puff: .13, seg: 4, stagger: true })) put(geo, scrap[(i * 3 + j * 5 + (i * j) % 3) % 8], g);
  for (const z of [-3.0, -.5, 1.55]) for (const s of [-1, 1]) put(hornTube([[s * .5, 4.6, z], [s * 1.55, 4.3, z], [s * 1.95, 3.2, z], [s * 1.6, 2.2, z]], [.1, .07], 14, 8), chrome, g);   // bumpers for ribs
  // signs riveted to the flanks: they are the best-looking part and he knows it
  const oct = []; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; oct.push([Math.cos(a) * .72, Math.sin(a) * .72]); }
  for (const [s, i, pts, y, z, r] of [[1, 0, ell(.66, .66, 26), 3.35, .55, .1], [1, 1, [[0, .92], [.92, 0], [0, -.92], [-.92, 0]], 3.1, -1.7, -.08], [1, 4, oct, 3.5, -3.3, .12], [-1, 3, ell(.72, .72, 26), 3.3, .4, -.1], [-1, 2, [[-.95, -.55], [.95, -.55], [.95, .55], [-.95, .55]], 3.25, -1.75, .07], [-1, 0, ell(.58, .58, 26), 3.4, -3.4, .15]]) {
    const p = grp(g, s * 1.93, y, z); p.rotation.set(0, s * PI / 2, r); put(slab(pts.map(q => [q[0] * 1.08, q[1] * 1.08]), .08, .03), chrome, p, 0, 0, 0); const f = signCell(new THREE.ShapeGeometry(new THREE.Shape(pts.map(q => V(q[0], q[1], 0)))), i); quiet(put(f, sM, p, 0, 0, .055)); for (const q of [-1, 1]) put(G.knob, chrome, p, q * .1, q * .4, .07).scale.set(.05, .05, .03); }
  { const p = grp(g, 0, 3.0, -4.42); p.rotation.y = PI; quiet(put(signCell(new THREE.PlaneGeometry(1.3, .72), 5), sM, p, 0, 0, .12)); put(rbox(1.4, .82, .1, .04), chrome, p, 0, 0, .04); for (const s of [-1, 1]) lampBall(p, 0xff3a4a, .17, s * 1.0, .25, .08, 1.2); }
  put(hornTube([[0, 4.1, -4.2], [0, 4.5, -4.7], [0, 4.2, -5.1]], [.12, .06], 8, 7), rust, g); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; put(hornTube([[0, 4.2, -5.05], [Math.cos(a) * .3, 4.25 + Math.sin(a) * .3, -5.35], [Math.cos(a) * .42, 4.1 + Math.sin(a) * .42, -5.7]], [.07, .03], 5, 5), i % 2 ? WD(0xf0dcae) : WD(0xd9582e), g); }   // a mop for a tail
  // legs: exhaust pipes and shock absorbers in steel boots
  for (const [s, z, kz] of [[1, 1.15, .35], [-1, 1.15, .35], [1, -3.7, -.45], [-1, -3.7, -.45]]) {
    put(puffy(.62, .04, z + s, 14, 10), scrap[z > 0 ? 2 : 0], g, s * 1.55, 2.85, z).scale.set(.75, 1.15, 1); put(hornTube([[s * 1.75, 2.6, z], [s * 1.95, 1.75, z + kz], [s * 1.95, .9, z - kz * .2]], [.2, .13], 10, 8), chrome, g);
    const coil = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * TAU * 5; coil.push(V(s * 1.95 + Math.cos(a) * .24, 1.75 - u * .8, z + kz * (1 - u) + Math.sin(a) * .24)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 60, .045, 5), PT(0xe8402f), g);
    put(lean(new THREE.CylinderGeometry(.26, .42, .6, 12), 0, .1), rust, g, s * 1.95, .34, z - kz * .1); put(rbox(.8, .16, .95, .07), tyre, g, s * 1.95, .1, z); }
  // deck: a corrugated roof with a roof-rack rail
  put(rbox(3.5, .16, 4.4, .07), WD(0x8a5a3a), g, 0, deck - .08, -1.8); for (let i = 0; i < 9; i++) put(rbox(.3, .05, 4.3, .02), i % 2 ? WD(0xa06a44) : WD(0x935f3c), g, -1.52 + i * .38, deck - .01, -1.8);
  railing(g, [[-1.68, .3], [-1.68, -3.95], [1.68, -3.95], [1.68, .3]], deck, .85, chrome, neon(0xffb35a, .9));
  // the front of the truck he stands on: what is left of the scrapyard, and a sleeping radio
  put(rbox(2.3, .5, .3, .12), chrome, g, 0, 1.5, 4.1); for (let i = 0; i < 9; i++) put(rbox(.09, .36, .1, .03), rust, g, -.96 + i * .24, 1.5, 4.24); put(new THREE.TorusGeometry(.42, .17, 8, 18).rotateX(PI / 2), tyre, g, -.6, 1.33, 3.3); put(new THREE.TorusGeometry(.4, .16, 8, 18).rotateX(PI / 2), tyre, g, -.52, 1.62, 3.26, .08);
  put(rbox(.8, .55, .5, .1), scrap[0], g, .62, 1.45, 3.35, 0, -.35); put(new THREE.CylinderGeometry(.16, .16, .08, 14).rotateX(PI / 2), chrome, g, .4, 1.46, 3.6, 0, -.35); lampBall(g, 0xffd27a, .07, .86, 1.58, 3.55, 1.2); put(G.cyl, chrome, g, .9, 1.98, 3.2, 0, 0, -.4).scale.set(.02, .8, .02);
  // neck of stacked tyres, painted between the treads
  for (let i = 0; i < 6; i++) { const u = i / 5; put(new THREE.TorusGeometry(.78 - u * .2, .26, 9, 20), i % 2 ? tyre : scrap[(i / 2 | 0) * 2 % 8], g, 0, 3.85 + u * 1.75, 2.15 + u * 1.15, -.95 + u * .25); }
  put(hornTube([[0, 3.5, 1.9], [0, 4.6, 2.7], [0, 5.8, 3.4]], [.72, .5], 8, 12), rust, g);
  // the head: a bonnet snout, hubcap eyes, number-plate ears, a reflector for a nose
  const head = grp(g, 0, 6.0, 3.55);
  put(puffy(.85, .03, 3, 18, 12), scrap[4], head, 0, .1, 0).scale.set(1, .95, 1.05);
  put(hornTube([[0, .15, .3], [0, -.1, 1.1], [0, -.35, 1.85], [0, -.42, 2.2]], t => .72 - .26 * t, 12, 14), scrap[1], head); put(rbox(.16, .1, 1.7, .04), chrome, head, 0, .42, 1.15, .27);
  put(puffy(.3, 0, 1, 14, 10), rust, head, 0, -.12, 2.28); lampBall(head, 0xff3020, .24, 0, -.08, 2.42, 1.5);   // the reflector: he is following his own nose
  put(rbox(.8, .16, .7, .06), scrap[6], head, 0, -.72, 1.75, .18); for (let i = 0; i < 5; i++) put(rbox(.1, .16, .06, .02), chrome, head, -.26 + i * .13, -.58, 2.06);
  for (const s of [-1, 1]) {
    put(new THREE.CylinderGeometry(.4, .36, .16, 18).rotateX(PI / 2), chrome, head, s * .52, .34, .66, 0, s * .62); put(new THREE.TorusGeometry(.3, .05, 6, 18), rust, head, s * .57, .34, .74, 0, s * .62); lampBall(head, 0xffe9a8, .19, s * .58, .33, .75, 1.3); put(rbox(.62, .14, .16, .05), scrap[6], head, s * .58, .66, .72, 0, s * .62, -s * .22); }
  const ears = [-1, 1].map(s => { const e = grp(head, s * .75, .45, -.15); e.rotation.set(0, s * .4, -s * .5); const m = quiet(put(signCell(new THREE.PlaneGeometry(1.0, .5), 5), sM, e, s * .55, 0, .06)); m.rotation.z = 0; put(rbox(1.12, .58, .08, .05), chrome, e, s * .55, 0, 0); return { e, s }; });
  // antlers: bent rebar, with a lantern hung wherever a twig ends
  const lampC = [0xffb35a, 0xffd23f, 0xff7a3a, 0xfff0c0];
  for (const s of [-1, 1]) {
    const tip = (pts, r) => put(hornTube(pts.map(p => [p[0] * s, p[1], p[2]]), r, 14, 7), rust, head);
    tip([[.35, .75, -.1], [.95, 1.5, -.35], [1.75, 2.0, -.4], [2.25, 2.8, -.1], [2.2, 3.55, .2]], [.17, .06]); const tw = [[[1.0, 1.55, -.35], [.95, 2.2, .1], [.75, 2.75, .35]], [[1.75, 2.0, -.4], [1.5, 2.8, -.55], [1.45, 3.4, -.4]], [[2.1, 2.5, -.2], [2.75, 2.75, -.1], [3.05, 3.15, .1]], [[.75, 1.25, -.25], [.95, 1.35, .5], [.95, 1.75, .95]]];
    tw.forEach((q, i) => { tip(q, [.1, .05]); const e = q[2]; paperLamp(head, lampC[(i + (s > 0 ? 2 : 0)) % 4], .2 + (i % 2) * .05, e[0] * s, e[1] + .16, e[2], 1); }); paperLamp(head, 0xffd23f, .27, 2.2 * s, 3.75, .2, 1.1);
  }
  return finishCar('cubist', g, {
    deck, seat: [0, deck, -.2], dancers: [[-.9, deck, -1.3], [.5, deck, -2.9], [-.8, deck, -3.5]],
    poofers: [[-1.3, deck, -3.7], [1.3, deck, -3.7]], spotColor: 0xffa050, nightMats: nm, wheels, Rw, glowM, len: 11.2, height: 9.9, lights: [[0, .3, 3.6, 0xffa050, 2.4], [2.6, .3, -1, 0xff7a3a, 1.6], [-2.6, .3, -1, 0xff7a3a, 1.6]],
    update(dt, t, ctx, night, sp) {
      head.rotation.x = .07 * Math.sin(t * 1.3) + Math.min(sp, 12) * .012; head.rotation.y = .1 * Math.sin(t * .5); head.rotation.z = .03 * Math.sin(t * .9);
      for (const { e, s } of ears) e.rotation.z = -s * (.5 + .22 * Math.max(0, Math.sin(t * 2.1 + s)) ** 3);
    },
  });
}

// ============================================================ 5. PATCHWORK CAROUSEL (the hare is always one place behind the tortoise)
function buildPatchwork() {
  seedFrom('patchwork');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.2, frameW: 2.6, R: .7, axles: [2.8, -3.4], halfW: 1.9, glow: 0xff9a5a, hub: 0x7fe0c8, paint: 0x2f7f78 });
  const deck = 1.95, CZ = -.6, nm = [], quilt = [0xe86a5a, 0xf6d08a, 0x3f9f94, 0xf4ead2, 0x6a5aa8, 0xf2a03c, 0x8cc4d8, 0xd65a8c].map(CL), stitch = CL(0xfff6e0), wood = WD(0x8a5534), brass = BRASS();
  // the round floor: a sewn sun, twelve wedges of cloth under varnish
  put(new THREE.CylinderGeometry(3.6, 3.45, .34, 40), wood, g, 0, deck - .23, CZ); put(new THREE.TorusGeometry(3.58, .09, 8, 48).rotateX(PI / 2), brass, g, 0, deck - .1, CZ);
  const flat = (u, v, o) => { const a = u * TAU, r = 3.4 - v * 2.9; return o.set(Math.sin(a) * r, deck - .05, CZ + Math.cos(a) * r); };
  for (const [geo, i, j] of tiles(flat, 14, 3, { gap: .03, lift: .04, puff: .008, seg: 3, stagger: true })) put(geo, quilt[(i * 3 + j * 2) % 8], g);
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; lampBall(g, i % 2 ? 0xffd27a : 0xff8f6a, .1, Math.sin(a) * 3.62, deck - .3, CZ + Math.cos(a) * 3.62, 1.1); }
  // the driver's cab: a sewing machine
  put(rbox(2.8, .28, 2.0, .1), wood, g, 0, deck - .16, 4.0); put(rbox(2.6, .9, .4, .16), PT(0x2f7f78), g, 0, deck + .38, 5.0);
  const mach = PT(0x24384f); put(rbox(.5, 1.5, .5, .16), mach, g, 1.15, deck + .85, 5.15); put(rbox(2.4, .55, .55, .22), mach, g, 0, deck + 1.65, 5.15); put(rbox(.46, .8, .46, .16), mach, g, -1.1, deck + 1.35, 5.15);
  put(G.cyl, CHROME(), g, -1.1, deck + .75, 5.15).scale.set(.05, .7, .05); put(new THREE.CylinderGeometry(.2, .2, .5, 12), quilt[7], g, .35, deck + 2.15, 5.15); put(new THREE.CylinderGeometry(.27, .27, .07, 14), wood, g, .35, deck + 2.42, 5.15); put(new THREE.CylinderGeometry(.27, .27, .07, 14), wood, g, .35, deck + 1.92, 5.15);
  const fly = grp(g, 1.55, deck + 1.65, 5.15); put(new THREE.TorusGeometry(.36, .07, 8, 20).rotateY(PI / 2), brass, fly); for (let i = 0; i < 3; i++) put(rbox(.06, .68, .08, .03), brass, fly, 0, 0, 0, i / 3 * PI);
  // in the middle: a cotton reel the size of a wardrobe, wound with glowing thread
  put(lathe([[0, 0], [1.1, 0], [1.14, .12], [1.08, .24], [.82, .34], [.8, 3.5], [1.02, 3.62], [1.08, 3.74], [1.02, 3.86], [.5, 3.9], [.42, 4.7]], 26), PT(0xe8b878), g, 0, deck, CZ);
  { const pts = [], glo = []; for (let i = 0; i <= 150; i++) { const u = i / 150, a = u * TAU * 13; pts.push(V(Math.sin(a) * .85, deck + .42 + u * 3.02, CZ + Math.cos(a) * .85)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 210, .1, 5), quilt[2], g); for (let i = 0; i <= 50; i++) { const u = i / 50, a = u * TAU * 3; glo.push(V(Math.sin(a) * .93, deck + .5 + u * 2.9, CZ + Math.cos(a) * .93)); } quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(glo), 70, .055, 5), neon(0xffb35a, 1), g)); }
  const top = grp(g, 0, 0, CZ), TY = deck + 4.35, tent = tentFn(4.25, TY, .25, TY + 2.45, .35), under = new THREE.ConeGeometry(4.15, 2.2, 32, 1, true); put(under, mat(0xf0c890, { roughness: .9, side: THREE.DoubleSide }), top, 0, TY + 1.02, 0);
  for (const [geo, i, j] of tiles(tent, 16, 5, { gap: .02, lift: .05, puff: .1, seg: 4, stagger: true })) put(geo, quilt[(i * 5 + j * 3) % 8], top);
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, p = grp(top, Math.sin(a) * 4.22, TY - .02, Math.cos(a) * 4.22); p.rotation.y = a; put(slab(curvy([[-.8, .1], [.8, .1], [.72, -.3], [0, -.72], [-.72, -.3]], 22), .09, .035), quilt[(i * 3 + 1) % 8], p); lampBall(p, i % 2 ? 0xffd27a : 0xff9a6a, .1, 0, -.82, 0, 1.2); }
  put(new THREE.TorusGeometry(4.2, .08, 8, 44).rotateX(PI / 2), brass, top, 0, TY + .08, 0); put(puffy(.42, .02, 1, 16, 12), quilt[7], top, 0, TY + 2.65, 0); for (let i = 0; i < 4; i++) put(G.cyl, stitch, top, 0, TY + 2.75, 0, 0, 0, i * PI / 4).scale.set(.03, .84, .03);   // a pincushion with pins
  put(hornTube([[.1, TY + 2.7, 0], [.5, TY + 3.2, .1]], .035, 4, 5), CHROME(), top); lampBall(top, 0xff4f8a, .13, .55, TY + 3.28, .12, 1.4);
  // the riders: sewn, stuffed, and turning very slowly
  const ring = grp(g, 0, deck, CZ), riders = [];
  const pole = (p) => { put(G.cyl, brass, p, 0, 1.5, 0).scale.set(.06, 4.6, .06); };
  const quilted = (p, rx, ry, rz, x, y, z, k, nu = 8, nv = 5) => { put(new THREE.SphereGeometry(1, 16, 12), stitch, p, x, y, z).scale.set(rx * .97, ry * .97, rz * .97); for (const [geo, i, j] of tiles(ballFn(rx, ry, rz, x, y, z), nu, nv, { gap: .04, lift: .02, puff: .06 * Math.min(rx, ry, rz) + .015, seg: 3 })) put(geo, quilt[(i * 3 + j * k + k) % 8], p); };
  const eye = (p, x, y, z, r = .09) => { put(G.sph, stitch, p, x, y, z).scale.setScalar(r * 1.5); put(G.sph, PT(0x1d1a18), p, x * 1.12, y, z + r * .7).scale.setScalar(r); };
  { const p = grp(ring); p.userData.anchor = 1; pole(p); quilted(p, .52, .55, .85, 0, .95, 0, 3); quilted(p, .36, .4, .42, 0, 1.62, .75, 5, 7, 4); for (const s of [-1, 1]) { put(hornTube([[s * .15, 1.95, .65], [s * .22, 2.5, .4], [s * .3, 2.95, .1 - s * .25]], t => .13 * (1 - Math.abs(t - .4)) + .03, 10, 8), quilt[s > 0 ? 1 : 7], p); eye(p, s * .2, 1.7, 1.08); put(hornTube([[s * .35, .75, .6], [s * .4, .35, .95], [s * .4, .1, 1.35]], .13, 8, 7), quilt[4], p); put(hornTube([[s * .4, .8, -.45], [s * .5, .3, -.9], [s * .45, .08, -1.4]], [.22, .12], 8, 7), quilt[2], p); }
    put(puffy(.2, .1, 2, 10, 8), stitch, p, 0, 1.1, -.9); put(puffy(.08, 0, 1, 8, 6), quilt[7], p, 0, 1.58, 1.18); cut(p, star(5, .22, .1), PT(0x8cc4d8), .06, .5, 1.25, .3, 0, PI / 2); riders.push([p, 0]); }              // the hare, second place
  { const p = grp(ring); pole(p); quilted(p, .82, .62, .95, 0, .85, 0, 2, 9, 5); put(new THREE.CylinderGeometry(.9, .95, .16, 24), quilt[5], p, 0, .62, 0).scale.set(1, 1, 1.14); put(hornTube([[0, .75, .85], [0, .95, 1.2], [0, 1.2, 1.4]], [.2, .2], 6, 9), quilt[2], p); put(puffy(.3, .03, 1, 14, 10), quilt[2], p, 0, 1.32, 1.5); for (const s of [-1, 1]) { eye(p, s * .17, 1.42, 1.68, .075); for (const z of [.6, -.6]) put(hornTube([[s * .55, .55, z], [s * .78, .3, z * 1.2], [s * .82, .08, z * 1.25]], .16, 6, 7), quilt[2], p); }
    cut(p, star(12, .34, .27), PT(0xffd23f), .1, .86, 1.0, .1, 0, PI / 2); cut(p, [[-.05, -.15], [.05, -.15], [.05, .16], [-.03, .16], [-.1, .08], [-.05, .08]], PT(0xb8452f), .06, .93, 1.0, .1, 0, PI / 2); for (const s of [-1, 1]) cut(p, [[-.09, 0], [.09, 0], [.12, -.5], [0, -.38], [-.12, -.5]], PT(0xe86a5a), .05, .86, .76, .1 + s * .12, 0, PI / 2, s * .2); riders.push([p, 1]); }   // the tortoise, first
  { const p = grp(ring); pole(p); quilted(p, .46, .5, .8, 0, 1.35, 0, 7); put(hornTube([[0, 1.6, .6], [0, 2.15, .95], [0, 2.4, .6], [0, 2.85, .75]], [.2, .12], 14, 9), quilt[6], p); put(puffy(.22, .02, 1, 12, 9), quilt[6], p, 0, 2.95, .85); put(hornTube([[0, 2.95, .95], [0, 2.88, 1.6]], [.09, .02], 5, 7), PT(0xf2a03c), p); put(hornTube([[0, 3.1, .75], [0, 3.3, .4], [0, 3.15, .05]], [.06, .02], 8, 6), quilt[7], p);
    for (const s of [-1, 1]) { eye(p, s * .13, 3.02, .98, .055); put(hornTube([[s * .2, 1.0, -.1], [s * .24, .5, .1], [s * .22, .02, -.1]], .05, 6, 6), PT(0xf2a03c), p); put(slab(curvy([[0, .28], [.75, .1], [1.05, -.1], [.55, -.28], [0, -.2]], 20), .1, .04), quilt[4], p, s * .5, 1.45, .25, 0, PI / 2); } riders.push([p, 2]); }   // the heron, not racing
  riders.forEach(([p, i]) => { const a = [0, 1.1, 3.3][i]; p.position.set(Math.sin(a) * 2.72, 0, Math.cos(a) * 2.72); p.rotation.y = a + PI / 2; p.scale.setScalar(.92); });
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; paperLamp(top, [0xffb35a, 0xff8f6a, 0xffd27a][i % 3], .26, Math.sin(a) * 3.0, TY - .5, Math.cos(a) * 3.0, 1); put(G.cyl, brass, top, Math.sin(a) * 3.0, TY - .05, Math.cos(a) * 3.0).scale.set(.02, .5, .02); }
  return finishCar('harlequin', g, {
    deck, seat: [0, deck, 4.3], dancers: [[-1.6, deck, -.3], [1.55, deck, -1.0], [-.2, deck, -2.4], [.9, deck, .9]],
    poofers: [[-1.1, deck, 4.55], [1.1, deck, 4.55]], spotColor: 0xffa070, nightMats: nm, wheels, Rw, glowM, len: 10.0, height: 9.2, lights: [[0, deck + 3.4, CZ, 0xffb35a, 1.2]],
    update(dt, t) { ring.rotation.y = (t * .28) % TAU; top.rotation.y = -(t * .06) % TAU; riders.forEach(([p, i]) => { p.position.y = [.34 * Math.abs(Math.sin(t * 2.6)), .06 * Math.sin(t * .9), .2 + .18 * Math.sin(t * 1.3 + 2)][i]; p.rotation.x = [.12 * Math.sin(t * 2.6), 0, .05 * Math.sin(t * 1.3)][i]; }); fly.rotation.x = t * 1.6; },
  });
}

// ============================================================ 6. CAPTAIN WHISKERS (a walrus who is also a submarine)
function whiskersTex() {
  return TX.whisk || (TX.whisk = (() => {
    const [c, x] = cnv(1024, 128); x.fillStyle = '#f7ead0'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#d8553a'; x.fillRect(0, 0, 1024, 12); x.fillRect(0, 116, 1024, 12);
    x.font = '900 74px Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1f4a58'; x.fillText('CAPTAIN WHISKERS', 512, 58); x.font = '700 20px Rubik, sans-serif'; x.fillStyle = '#d8553a'; x.fillText('RATED FOR 0 METRES  *  HERRING RIDE FREE', 512, 100); return ctex(c);
  })());
}
function buildWhiskers() {
  seedFrom('whiskers');
  const { g, wheels, Rw, glowM } = chassis({ len: 10, frameW: 2.4, R: .75, axles: [3.7, -3.8], halfW: 1.8, glow: 0x2ee5d0, hub: 0xffb35a, paint: 0x1f5a66 });
  const deck = 3.05, nm = [], skin = PT(0x4f93a0), skinD = PT(0x3a7684), belly = PT(0xf0dfc0), brass = BRASS(), dark = PT(0x24333c), ivory = mat(0xfff4dc, { roughness: .28 });
  // a riveted hull of steel plates, fat in front and thin behind
  const sect = v => ({ y: 1.95 + .3 * v * v, w: .5 + 1.45 * Math.sin(Math.min(1, .1 + v * 1.15) * PI / 2), h: .5 + .82 * Math.sin(Math.min(1, .1 + v * 1.2) * PI / 2), k: .85 }), fn = barrelFn(sect, -6.0, 3.6);
  for (const [geo, i, j] of tiles(fn, 9, 8, { gap: .012, lift: .05, puff: .05, seg: 3 })) { const a = -PI / 2 + (i + .5) / 9 * TAU; put(geo, Math.sin(a) < -.35 ? belly : (i + j) % 4 ? skin : skinD, g); }
  put(new THREE.SphereGeometry(1, 20, 14), dark, g, 0, 2.05, -1.4).scale.set(1.5, 1.05, 4.5);
  for (const z of [-3.9, -1.5, .9]) { const v = (z + 6) / 9.6, pts = []; for (let i = 0; i < 28; i++) { const o = V(); fn(i / 28, v, o); pts.push(o); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, .085, 6, true), brass, g); }
  // portholes: lit cabins, and herring who got on without a ticket
  for (const s of [-1, 1]) for (const [z, i] of [[-2.8, 0], [-.35, 1], [2.0, 2]]) { const p = grp(g, s * (1.62 + i * .16), 2.35 + i * .07, z); p.rotation.y = s * PI / 2; put(new THREE.TorusGeometry(.46, .11, 8, 22), brass, p); quiet(put(new THREE.CircleGeometry(.44, 22), neon(0xffc873, .95), p, 0, 0, .02)); const f = [[-.28, 0], [-.05, .13], [.2, .03], [.33, .13], [.33, -.13], [.2, -.03], [-.05, -.13]]; cut(p, f, dark, .05, 0, -.04 + i * .04, .07); if (i === 1) cut(p, [[-.12, 0], [.1, 0], [.1, .1], [.03, .1], [.03, .17], [-.08, .17], [-.08, .1], [-.12, .1]], PT(0xd8553a), .05, -.1, .12, .08); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; put(G.knob, brass, p, Math.cos(a) * .6, Math.sin(a) * .6, 0).scale.setScalar(.05); } }
  const wm = panelMat(whiskersTex()); nm.push([wm, .08, .75]); for (const s of [-1, 1]) { const p = grp(g, s * 1.8, 1.42, -1.2); p.rotation.y = s * PI / 2; quiet(put(new THREE.PlaneGeometry(5.2, .62), wm, p, 0, 0, .1)); put(rbox(5.36, .76, .14, .06), brass, p, 0, 0, 0); }
  // deck: planks and a rope rail
  put(rbox(3.5, .22, 6.3, .09), WD(0x7a4a30), g, 0, deck - .13, -1.8); for (let i = 0; i < 10; i++) put(rbox(.33, .05, 6.2, .02), WD(i % 3 ? 0xb87c4c : 0xa76c40), g, -1.55 + i * .345, deck - .01, -1.8);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 1.2 - i * 1.2; put(G.cyl, brass, g, s * 1.66, deck + .42, z).scale.set(.055, .84, .055); put(G.knob, brass, g, s * 1.66, deck + .88, z).scale.setScalar(.09); if (i < 5) { put(garland([s * 1.66, deck + .82, z], [s * 1.66, deck + .82, z - 1.2], .1, 1).wire, CL(0xf0dfc0), g).scale.set(1, 1, 1); lampBall(g, 0xffd27a, .075, s * 1.66, deck + .66, z - .6, 1.2); } }
  // the captain himself
  const head = grp(g, 0, 2.75, 3.7);
  put(puffy(1.72, .025, 4, 24, 16), skin, head, 0, .1, .1).scale.set(1.02, 1, .95);
  for (const s of [-1, 1]) {   // cheek pads, whiskers, tusks, lamp eyes under heavy brows
    put(puffy(.82, .03, 2 + s, 18, 13), belly, head, s * .62, -.42, 1.42).scale.set(1.05, .92, .9); for (let i = 0; i < 9; i++) { const a = -.7 + (i % 3) * .5, r = .3 + Math.floor(i / 3) * .22, x = s * (.62 + r * 1.1), y = -.42 + Math.sin(a) * r * 1.2; put(hornTube([[x, y, 1.9 - r * .4], [x + s * .5, y - .05 + a * .2, 2.15 - r * .5], [x + s * 1.0, y - .3 + a * .45, 2.0 - r * .6]], [.045, .015], 7, 5), brass, head); }
    put(hornTube([[s * .5, -.95, 1.55], [s * .6, -1.55, 1.95], [s * .46, -2.1, 1.98]], [.2, .05], 10, 10), ivory, head); put(new THREE.TorusGeometry(.215, .05, 6, 14).rotateX(PI / 2 + .5), brass, head, s * .515, -1.05, 1.63);
    put(new THREE.CylinderGeometry(.36, .42, .2, 18).rotateX(PI / 2), brass, head, s * .72, .52, 1.42, -.2, s * .4); lampBall(head, 0xfff0c0, .28, s * .74, .53, 1.46, 1.2); put(G.sph, dark, head, s * .7, .5, 1.72).scale.set(.12, .15, .07); put(rbox(.78, .24, .3, .1), skinD, head, s * .78, .86, 1.5, 0, s * .4, -s * .2); }
  put(puffy(.27, .02, 1, 14, 10), dark, head, 0, -.08, 2.1).scale.set(1.3, .8, .8); put(puffy(.5, .03, 5, 14, 10), PT(0xc8665a), head, 0, -1.02, 1.35).scale.set(1, .5, .8);
  put(new THREE.CylinderGeometry(1.32, 1.0, .62, 26), PT(0x20304a), head, 0, 1.72, -.05, -.12); put(new THREE.CylinderGeometry(1.02, 1.04, .34, 26), PT(0xf7ead0), head, 0, 1.35, .02, -.12); put(slab(curvy([[-.95, 0], [0, .15], [.95, 0], [.62, -.6], [0, -.78], [-.62, -.6]], 26), .12, .05), dark, head, 0, 1.24, 1.02, PI / 2 + .3 + PI, 0, PI);   // the cap that came with the job
  { const a = grp(head, 0, 1.76, 1.24); a.rotation.x = -.25; put(new THREE.TorusGeometry(.2, .05, 6, 16, PI).rotateZ(PI), neon(0xffd23f, 1), a, 0, 0, 0); put(rbox(.08, .5, .08, .03), neon(0xffd23f, 1), a, 0, .06, 0); put(new THREE.TorusGeometry(.08, .03, 6, 12), neon(0xffd23f, 1), a, 0, .36, 0); }
  // flippers for mudguards, and a tail with a propeller
  const flips = [-1, 1].map(s => { const f = grp(g, s * 1.75, 2.0, 2.4); put(slab(curvy([[0, .45], [.7, .35], [1.35, -.1], [1.55, -.55], [.95, -.6], [.3, -.35], [0, -.3]], 28), .24, .1), skinD, f, 0, 0, 0, -.3, s > 0 ? .5 : PI - .5, 0); return { f, s }; });
  put(hornTube([[0, 2.0, -5.7], [0, 2.3, -6.1], [0, 2.7, -6.25]], [.45, .22], 8, 10), skin, g); for (const s of [-1, 1]) put(slab(curvy([[0, .18], [.7, .5], [1.35, .42], [1.05, 0], [.45, -.2], [0, -.18]], 24), .2, .08), skinD, g, 0, 2.75, -6.25, -.9, s > 0 ? 0 : PI, 0);
  const prop = grp(g, 0, 1.55, -6.2); put(G.sph, brass, prop).scale.set(.2, .2, .26); for (let i = 0; i < 4; i++) { const b = grp(prop); b.rotation.z = i / 4 * TAU; put(puffy(.3, .02, 1, 12, 8), brass, b, 0, .5, 0, 0, .7).scale.set(.75, 1.25, .14); } put(new THREE.TorusGeometry(.92, .07, 8, 28), dark, g, 0, 1.55, -6.15);
  // the periscope: always looking for the sea
  put(G.cyl, brass, g, 1.15, deck + 1.55, 1.05).scale.set(.13, 3.1, .13); put(G.cyl, dark, g, 1.15, deck + .2, 1.05).scale.set(.26, .4, .26); const peri = grp(g, 1.15, deck + 3.1, 1.05); put(G.cyl, brass, peri, 0, .3, 0).scale.set(.17, .7, .17); put(hornTube([[0, .5, -.05], [0, .78, .12], [0, .78, .5]], .23, 8, 12, false), brass, peri); quiet(put(new THREE.CircleGeometry(.2, 18), neon(0x46f1ff, 1.3), peri, 0, .78, .52)); put(new THREE.TorusGeometry(.23, .05, 6, 18), dark, peri, 0, .78, .5); for (const s of [-1, 1]) put(G.cyl, dark, peri, s * .28, .05, 0, 0, 0, PI / 2).scale.set(.04, .34, .04);
  // a mast of signal lamps behind the dancers
  { put(G.cyl, brass, g, 0, deck + 2.2, -4.75).scale.set(.09, 4.4, .09); put(G.cyl, brass, g, 0, deck + 3.5, -4.75, 0, 0, PI / 2).scale.set(.06, 2.2, .06); lampBall(g, 0xff5a4a, .2, -1.1, deck + 3.5, -4.75, 1.2); lampBall(g, 0x2ee59d, .2, 1.1, deck + 3.5, -4.75, 1.2); lampBall(g, 0xffe9a8, .24, 0, deck + 4.5, -4.75, 1.4);
    for (const e of [[-1.1, deck + 3.5, -4.75], [1.1, deck + 3.5, -4.75]]) { const q = garland(e, [Math.sign(e[0]) * 1.6, deck + .9, 1.0], .35, 9); put(q.wire, dark, g); q.bulbs.forEach((b, i) => lampBall(g, [0xffd27a, 0x7fe8d8, 0xff8f6a][i % 3], .1, b.x, b.y - .08, b.z, 1.1)); } }
  return finishCar('mustache', g, {
    deck, seat: [0, deck, .7], dancers: [[-.8, deck, -1.3], [.9, deck, -2.6], [-.5, deck, -3.9]],
    poofers: [[-1.15, deck, -4.0], [1.15, deck, -4.0]], spotColor: 0x5fe0d0, nightMats: nm, wheels, Rw, glowM, len: 12.4, height: 7.9, lights: [[0, .4, 6.4, 0xffc873, 4.5], [0, deck + 1.6, -2, 0xffc873, 1.6]],
    update(dt, t, ctx, night, sp) { head.rotation.y = .07 * Math.sin(t * .6); head.rotation.z = .035 * Math.sin(t * 1.1); head.position.y = 2.75 + .05 * Math.sin(t * 1.4); peri.rotation.y = 1.5 * Math.sin(t * .45) + .5 * Math.sin(t * 1.3); prop.rotation.z += dt * (1 + sp * .7); for (const { f, s } of flips) f.rotation.z = s * .18 * Math.sin(t * 1.7 + s); },
  });
}

// ============================================================ 7. THE STILT HERON (carries a pagoda, wades in dust)
function buildHeron() {
  seedFrom('heron');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.2, frameW: 2.4, R: .8, axles: [3.4, -3.4], halfW: 1.55, glow: 0x3fb8d8, hub: 0xffb35a, paint: 0x27466e });
  const deck = 8.45, nm = [], blue = [0x2f5f94, 0x3f7fae, 0x4f9fc0, 0x74bcc8, 0x35507f].map(PT), cream = PT(0xf6ead2), gold = BRASS(), leg = PT(0xe8963a), legD = PT(0xb8622a), ink = PT(0x1c2438), red = PT(0xc8402f), wood = WD(0x7c4630);
  // the lift that really holds him up: a reed bed with a lantern in it
  put(new THREE.CylinderGeometry(.42, .62, 5.2, 16), wood, g, 0, 3.7, 0); for (const y of [1.9, 3.3, 4.7]) quiet(put(new THREE.TorusGeometry(.62 - y * .035, .06, 6, 24).rotateX(PI / 2), neon(0xffb35a, 1), g, 0, y, 0));
  put(slab(curvy([[-1.1, 4.3], [0, 4.5], [1.1, 4.3], [1.2, 2], [1.12, 0], [1.2, -2.4], [1.05, -4.3], [0, -4.5], [-1.05, -4.3], [-1.18, -2], [-1.12, .5], [-1.2, 2.4]], 40), .14, .05), mat(0x1f6f86, { roughness: .12 }), g, 0, 1.25, 0, -PI / 2); for (let i = 0; i < 12; i++) { const a = i * 2.4, z = -3.8 + i * .68, x = Math.sin(a) * .75; put(new THREE.CylinderGeometry(.27, .27, .05, 14, 1, false, .3, 5.7), WD(i % 2 ? 0x5f9f5f : 0x7fb85f), g, x, 1.35, z, 0, a); if (i % 4 === 1) for (let k = 0; k < 6; k++) put(puffy(.13, 0, 1, 7, 5), i % 3 ? CL(0xffb8d0) : CL(0xfff0dc), g, x + Math.sin(k * 1.05) * .1, 1.46, z + Math.cos(k * 1.05) * .1, Math.cos(k * 1.05) * .7, 0, -Math.sin(k * 1.05) * .7).scale.set(.5, 1.2, .5); }
  for (let i = 0; i < 26; i++) { const a = R(0, TAU), r = R(.75, 1.1), h = R(1.2, 3.0), z = Math.cos(a) * r * 2.6, x = Math.sin(a) * r, l = R(-.25, .25); put(hornTube([[x, 1.1, z], [x + l * .4, 1.1 + h * .6, z], [x + l, 1.1 + h, z + l]], [.05, .02], 6, 5), i % 3 ? WD(0x5f9a5a) : WD(0x8ab85a), g); if (i % 3 === 0) put(new THREE.CapsuleGeometry(.09, .34, 4, 8), WD(0x7a4628), g, x + l * .9, 1.0 + h * .95, z + l * .9); }
  // body: a basket boat of a bird, feathers laid like roof tiles
  const sect = v => ({ y: 6.75 + .35 * v, w: .25 + 1.5 * Math.sin(Math.min(1, v * .95 + .06) * PI) ** .7, h: .2 + 1.12 * Math.sin(Math.min(1, v * .92 + .08) * PI) ** .7, k: 1 }), fn = barrelFn(sect, -4.6, 3.3);
  put(new THREE.SphereGeometry(1, 20, 14), blue[4], g, 0, 6.9, -.4).scale.set(1.6, 1.14, 3.7);
  for (const [geo, i, j] of tiles(fn, 12, 11, { gap: .02, lift: .05, puff: .08, seg: 3, stagger: true })) { const a = -PI / 2 + (i + .5) / 12 * TAU; put(geo, Math.sin(a) < -.2 ? cream : blue[(i * 2 + j * 3) % 5], g); }
  for (let i = 0; i < 7; i++) put(slab(curvy([[-.22, 0], [.22, 0], [.3, -1.3], [0, -1.9], [-.3, -1.3]], 20), .09, .035), i % 2 ? blue[0] : blue[3], g, (i - 3) * .26, 6.95 - Math.abs(i - 3) * .05, -4.1, -1.25, 0, (i - 3) * .13);   // tail
  // wings: three rows of long feathers, gold on every quill
  const wings = [-1, 1].map(s => { const w = grp(g, s * 1.72, 7.55, 1.7); for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) { const L = 2.1 - r * .45 + i * .14, f = grp(w, s * (.05 + (2 - r) * -.02 + r * .1), -r * .02 - .05, -.35 - i * .62); f.rotation.set(-.55 - i * .05, 0, s * .1); put(slab(curvy([[-.3, .1], [.3, .1], [.36, -L * .7], [0, -L], [-.36, -L * .7]], 20), .1, .04), blue[(r * 2 + i) % 5], f, 0, 0, 0, 0, PI / 2); put(rbox(.05, L * .8, .05, .02), gold, f, s * .06, -L * .42, 0); } return { w, s }; });
  // neck, head and a very confident beak
  const neck = grp(g, 0, 7.3, 2.6);
  put(hornTube([[0, -.2, -.1], [0, .5, 1.1], [0, 1.6, 1.35], [0, 2.7, .75], [0, 3.8, .75], [0, 4.55, 1.25]], t => .62 - .34 * Math.pow(t, .7), 30, 14), cream, neck);
  const head = grp(neck, 0, 4.7, 1.35); put(puffy(.52, .02, 2, 18, 13), cream, head, 0, 0, 0).scale.set(.85, .85, 1.15); const up = put(hornTube([[0, .05, .4], [0, .02, 1.3], [0, -.12, 2.5]], [.24, .025], 9, 10), leg, head); up.scale.set(.8, 1, 1); const jaw = grp(head, 0, -.12, .4); put(hornTube([[0, 0, 0], [0, -.06, .9], [0, -.05, 1.95]], [.17, .02], 8, 9), legD, jaw).scale.set(.8, 1, 1);
  for (const s of [-1, 1]) { put(G.sph, ink, head, s * .36, .12, .28).scale.set(.12, .22, .3); lampBall(head, 0xffd23f, .12, s * .42, .13, .32, 1.4); put(G.sph, ink, head, s * .5, .13, .37).scale.set(.05, .07, .07); put(hornTube([[s * .2, .28, .1], [s * .3, .6, -.7], [s * .35, .35, -1.6], [s * .5, .05, -2.1]], [.13, .02], 14, 7), ink, head); }
  put(new THREE.ConeGeometry(.55, .42, 20), WD(0xd8a860), head, 0, .56, -.05, -.1); put(new THREE.TorusGeometry(.53, .04, 6, 22).rotateX(PI / 2), red, head, 0, .37, -.03, -.1);   // a rice-straw hat against the sun
  put(G.cyl, ink, head, 0, -.42, 2.2).scale.set(.012, .55, .012); { const f = grp(head, 0, -.95, 2.2); quiet(put(new THREE.SphereGeometry(.34, 16, 11), neon(0xff8a3a, 1.2), f)).scale.set(.7, .8, 1.1); for (const s of [-1, 1]) put(slab([[0, 0], [.32, .24], [.26, 0], [.32, -.24]], .06, .02), red, f, 0, s * .02, -.3, 0, PI / 2 + s * .25); lampBall(f, 0xfff4d0, .07, .2, .06, .2, 1.4); }   // he caught a lantern. It is a fish, he says.
  // pagoda on his back
  put(rbox(3.4, .5, 5.0, .16), wood, g, 0, deck - .4, 0); put(rbox(3.55, .16, 5.1, .06), red, g, 0, deck - .1, 0); for (let i = 0; i < 9; i++) put(rbox(3.3, .04, .5, .015), WD(i % 2 ? 0xb8794a : 0xa66a40), g, 0, deck - .015, -2.24 + i * .56);
  railing(g, [[-1.68, 2.45], [-1.68, -2.45]], deck, .85, red, gold); railing(g, [[1.68, 2.45], [1.68, -2.45]], deck, .85, red, gold); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) lampBall(g, 0xffb35a, .09, s * 1.8, deck - .32, -2.2 + i * .88, 1.2);
  const PZ = -1.9; let y = deck; const roof = (w, y0, h) => { const pts = [[w * .3, h], [w * .42, h * .5], [w * .7, h * .16], [w, h * .1], [w * 1.02, 0], [w * .3, -.02]].map(p => new THREE.Vector2(p[0], p[1])), geo = new THREE.LatheGeometry(pts, 4).rotateY(PI / 4).toNonIndexed(); geo.computeVertexNormals(); put(geo, red, g, 0, y0, PZ); for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2, q = w * 1.0; put(hornTube([[Math.sin(a) * q * .5, y0 + h * .42, PZ + Math.cos(a) * q * .5], [Math.sin(a) * q * .85, y0 + h * .14, PZ + Math.cos(a) * q * .85], [Math.sin(a) * q * 1.12, y0 + h * .34, PZ + Math.cos(a) * q * 1.12]], [.08, .04], 8, 6), gold, g); lampBall(g, 0xffd27a, .1, Math.sin(a) * q * 1.08, y0 - .06, PZ + Math.cos(a) * q * 1.08, 1.3); } };
  for (const [w, h] of [[.88, 1.25], [.7, 1.0], [.52, .8]]) { put(rbox(w * 2.05, .1, w * 2.05, .04), gold, g, 0, y + .05, PZ); quiet(put(rbox(w * 1.7, h, w * 1.7, .1), neon(0xffa85a, .95), g, 0, y + h / 2 + .06, PZ)); for (const a of [-1, 1]) for (const b of [-1, 0, 1]) { put(rbox(.09, h, .09, .03), wood, g, a * w * .87, y + h / 2 + .06, PZ + b * w * .87); put(rbox(.09, h, .09, .03), wood, g, b * w * .87, y + h / 2 + .06, PZ + a * w * .87); } for (const a of [-1, 1]) { put(rbox(w * 1.8, .07, .06, .02), wood, g, 0, y + h * .55, PZ + a * w * .87); put(rbox(.06, .07, w * 1.8, .02), wood, g, a * w * .87, y + h * .55, PZ); } y += h; roof(w * 1.5, y, .62); y += .52; }
  put(G.cyl, gold, g, 0, y + .55, PZ).scale.set(.06, 1.1, .06); for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(.2 - i * .035, .035, 6, 16).rotateX(PI / 2), gold, g, 0, y + .3 + i * .18, PZ); const tipY = 14.0; lampBall(g, 0xffe0a0, .2, 0, y + 1.15, PZ, 1.6);
  const lasers = makeLasers(4, [0xffd23f, 0x46f1ff], 90); lasers.position.set(0, tipY + .6, PZ);
  // the famous legs (for show: the wheels do the driving). The knees bend the wrong way because they are ankles.
  const legs = [], ST = .62, AMPZ = 1.35, L1 = 3.35, L2 = 3.35;
  for (const s of [-1, 1]) { const l = { s, off: s > 0 ? 0 : .5, H: V(s * 1.0, 6.35, -.3), x: s * 2.35, An: V(), K: V(), bend: V(s * .12, .1, -1).normalize() }; put(puffy(.62, .03, s, 14, 10), cream, g, l.H.x, l.H.y + .1, l.H.z).scale.set(.8, 1.2, 1); l.up = put(G.cyl, leg, g); l.lo = put(G.cyl, leg, g); l.kn = put(G.sph, legD, g); l.kn.scale.setScalar(.25); l.ring = quiet(put(new THREE.TorusGeometry(.2, .05, 6, 16).rotateX(PI / 2), neon(0xffb35a, 1.2), g)); l.foot = grp(g); put(G.sph, legD, l.foot).scale.setScalar(.2); for (const a of [-.6, 0, .6, PI]) put(hornTube([[0, 0, 0], [Math.sin(a) * .55, .02, Math.cos(a) * .55], [Math.sin(a) * 1.0, -.1, Math.cos(a) * 1.0]], [.13, .04], 6, 7), leg, l.foot); legs.push(l); }
  let phase = .1, amp = .2;
  const step = (dt, sp) => { amp += ((sp > .05 ? 1 : .18) - amp) * Math.min(1, dt * 1.5); phase = (phase + dt * Math.max(sp, .3) * ST / (2 * AMPZ)) % 1;
    for (const l of legs) { const p = (phase + l.off) % 1; let dz, lift = 0; if (p < ST) dz = AMPZ - 2 * AMPZ * (p / ST); else { const u = (p - ST) / (1 - ST); dz = -AMPZ + 2 * AMPZ * smooth(u); lift = Math.sin(PI * u) * 1.7; }
      l.An.set(l.x, .16 + lift * amp, .2 + dz * amp); solveKnee(l.H, l.An, L1, L2, l.bend, l.K); placeSeg(l.up, l.H, l.K, .15); placeSeg(l.lo, l.K, l.An, .11); l.kn.position.copy(l.K); l.ring.position.copy(l.K).lerp(l.An, .16); l.ring.quaternion.copy(l.lo.quaternion); l.foot.position.copy(l.An); l.foot.rotation.x = lift * amp * .35; } };
  step(0, 0);
  return finishCar('elephant', g, {
    deck, seat: [0, deck, 1.9], dancers: [[-.9, deck, .8], [.9, deck, -.5], [-.8, deck, -.6]],
    poofers: [[-1.25, deck, -2.0], [1.25, deck, -2.0]], spotColor: 0xffb35a, nightMats: nm, wheels, Rw, glowM, lasers, len: 12.2, height: 15, lights: [[0, 1.2, 4.6, 0x46c8ff, 5], [2.8, 2.5, -1, 0x3fb8d8, 4], [-2.8, 2.5, -1, 0x3fb8d8, 4], [0, 11, 6.5, 0xffb35a, 2.5]],
    update(dt, t, ctx, night, sp) { step(dt, sp); neck.rotation.x = .05 * Math.sin(t * .8) + .03 * Math.sin(phase * TAU * 2) * amp; neck.rotation.z = .04 * Math.sin(t * .5); head.rotation.x = -.07 * Math.sin(t * .8) + .04; jaw.rotation.x = .1 + .08 * Math.max(0, Math.sin(t * .9)); for (const { w, s } of wings) w.rotation.z = s * (.05 + .05 * Math.sin(t * 1.1)); },
  });
}

// ============================================================ 8. FACES OF THE PLAYA (papier-mache: two of them breathe fire)
function buildFaces() {
  seedFrom('faces');
  const { g, wheels, Rw, glowM } = chassis({ len: 10.6, frameW: 2.6, R: .72, axles: [3.8, 0, -3.8], halfW: 2.45, glow: 0xff8f3a, hub: 0x8fd0ff, paint: 0x5a3a7a });
  const deck = 2.05, nm = [], paper = (c) => { const k = new THREE.Color(c); return [0, .06, -.05, .1].map(d => CL(k.clone().offsetHSL(0, 0, d).getHex())); }, wood = WD(0x8a5a38), ink = CL(0x2a1f2e), white = CL(0xfff4e0);
  put(rbox(4.7, .36, 11.7, .14), PT(0x5a3a7a), g, 0, deck - .22, 0); for (let i = 0; i < 24; i++) put(rbox(4.5, .05, .44, .02), WD(i % 3 ? 0xc48a56 : 0xb27846), g, 0, deck - .02, -5.6 + i * .487);
  // skirt: torn paper waves, night sky behind them
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const p = grp(g, s * 2.42, deck - .3, -5.35 + i * .97); p.rotation.y = s * PI / 2; put(slab(curvy([[-.5, .18], [.5, .18], [.46, -.35], [.1, -.7], [-.3, -.5], [-.5, -.3]], 22), .1, .035), CL([0xffb03a, 0xe8583a, 0x7fc8d8, 0xf4e2b8][i % 4]), p, 0, 0, .06); lampBall(p, i % 2 ? 0xffc06a : 0x8fd0ff, .1, .48, .2, .1, 1.1); }
  // strips of paper over a ball: the way every one of these heads was made, by hand, in Center Camp
  const mache = (p, r, sx, sy, sz, cols, seed, nu = 13, nv = 9) => { const L = paper(cols), rr = srnd(seed); put(new THREE.SphereGeometry(r * .985, 14, 10), L[2], p).scale.set(sx, sy, sz); for (const [geo] of tiles(ballFn(r * sx, r * sy, r * sz, 0, 0, 0, .03, .97), nu, nv, { gap: -.03, lift: .018 * r, puff: .012 * r, seg: 2, stagger: true })) put(geo, L[(rr() * 4) | 0], p); };
  const eye = (p, x, y, z, r, iris, lid, open = .7, ry = 0) => { const e = grp(p, x, y, z); e.rotation.y = ry; put(new THREE.SphereGeometry(r, 16, 12), white, e).scale.set(1.15, 1, .5); lampBall(e, iris, r * .55, 0, 0, r * .3, 1).scale.z *= .5; put(new THREE.SphereGeometry(r * .26, 10, 8), ink, e, 0, 0, r * .58).scale.set(1, 1.2, .5); const l = put(new THREE.SphereGeometry(r * 1.12, 16, 8, 0, TAU, 0, PI * .5), lid, e, 0, 0, 0, .2 + open * -.9); l.scale.set(1.15, 1, .62); return l; };
  const lids = [];
  // SUN and MOON, heads thrown back at the stern, singing the same note: the flames come out of their mouths
  const singer = (s, sun) => {
    const p = grp(g, s * 1.95, deck + 4.05, -5.2), r = sun ? 1.55 : 1.4; p.rotation.x = -.42; put(hornTube([[s * 1.95, deck, -5.35], [s * 1.95, deck + 1.4, -5.6], [s * 1.95, deck + 2.8, -5.3]], [.32, .2], 8, 10), wood, g);
    mache(p, r, 1, 1.05, .82, sun ? 0xffb52e : 0xb9cbe8, sun ? 5 : 9);
    if (sun) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, long = i % 2; put(slab(curvy([[-.24, 0], [.24, 0], [.16 + (long ? .15 : 0), .55], [0, long ? 1.25 : .8], [-.14, .5]], 18), .16, .06), CL(long ? 0xf2703a : 0xffd25a), p, Math.sin(a) * r * .94, Math.cos(a) * r * .98, -.1, 0, 0, -a); }
    else { put(slab(curvy([[-1.75, 1.0], [-1.95, -.2], [-1.0, -1.6], [.4, -1.75], [-.7, -1.0], [-1.15, 0], [-.95, 1.0]], 34), .35, .13), CL(0xe8f0ff), p, 0, .1, -.1); for (const [x, y, q] of [[.9, 1.55, .2], [1.55, .7, .14], [-1.2, 1.6, .15]]) { const st = quiet(put(slab(star(5, q * 1.7, q * .75), .08, .02), neon(0xfff2c0, 1.1), p, x, y, -.1)); st.rotation.z = q * 3; } }
    // the open mouth, up at the sky
    put(new THREE.TorusGeometry(.42, .15, 8, 22), CL(sun ? 0xd8452f : 0x5a6ab0), p, 0, -.28 + (sun ? 0 : .02), r * .8, -.1).scale.set(1, 1.15, 1); quiet(put(new THREE.SphereGeometry(.42, 14, 10), neon(sun ? 0xff6a2a : 0x6ab8ff, .9), p, 0, -.28, r * .72)).scale.set(1, 1.12, .45); put(rbox(.5, .14, .12, .05), white, p, 0, .1, r * .87);
    for (const q of [-1, 1]) { lids.push(eye(p, q * .55, .5, r * .7, .27, sun ? 0xff8a2a : 0x8fd0ff, CL(sun ? 0xf29a2a : 0x93a8d0), .62, q * .35)); put(puffy(.3, .02, 1, 12, 9), CL(sun ? 0xff8a4a : 0xd8b8e0), p, q * .85, -.25, r * .62).scale.set(1, .85, .5); put(hornTube([[q * .3, .82, r * .74], [q * .6, 1.0, r * .66], [q * .9, .78, r * .55]], [.05, .08], 7, 6), CL(sun ? 0xc85a2a : 0x5a6ab0), p); }
    put(hornTube([[0, .55, r * .8], [0, .3, r * .98], [0, .12, r * .92]], [.1, .17], 6, 9), CL(sun ? 0xffc85a : 0xcfdcf4), p); return p;
  };
  const sun = singer(-1, true), moon = singer(1, false);
  // FOX at the prow: a map in his grin, knows a shortcut, there is no shortcut
  const fox = grp(g, 0, deck + .75, 5.55); mache(fox, 1.25, 1.12, .98, .85, 0xe8692a, 3, 12, 8);
  put(hornTube([[0, -.2, .7], [0, -.32, 1.4], [0, -.4, 1.95]], [.62, .16], 9, 14), CL(0xf28a45), fox); put(puffy(.2, .02, 1, 12, 9), ink, fox, 0, -.34, 2.02); for (const s of [-1, 1]) { put(puffy(.52, .03, s, 14, 10), CL(0xfff0d8), fox, s * .62, -.5, .72).scale.set(1.05, .75, .75); put(slab(curvy([[-.42, 0], [.42, 0], [.3, .7], [0, 1.25], [-.3, .7]], 22), .26, .1), CL(0xe8692a), fox, s * .82, .85, -.05, -.1, 0, -s * .32); quiet(put(slab(curvy([[-.2, .1], [.2, .1], [0, .85]], 16), .08, .03), neon(0xffa85a, .7), fox, s * .82, .88, .1, -.1, 0, -s * .32)); lids.push(eye(fox, s * .55, .3, .85, .26, 0x8cff6a, CL(0xc8501f), .7, s * .35)); put(hornTube([[s * .5, -.35, 1.3], [s * 1.0, -.3, 1.25], [s * 1.5, -.1, 1.05]], [.03, .012], 6, 5), ink, fox); } put(hornTube([[-.42, -.55, 1.35], [0, -.72, 1.6], [.5, -.42, 1.3]], .045, 8, 5), ink, fox);
  // OWL and WIND on poles along the deck
  const owl = grp(g, -1.85, deck + 3.35, 2.2); put(G.cyl, wood, g, -1.85, deck + 1.2, 2.2).scale.set(.11, 2.4, .11); mache(owl, .98, 1.05, 1.05, .8, 0x8a6a9a, 7, 11, 7);
  for (const s of [-1, 1]) { const f = grp(owl, s * .42, .2, .6); f.rotation.y = s * .3; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(slab(curvy([[-.09, 0], [.09, 0], [.1, .28], [0, .42], [-.1, .28]], 12), .06, .02), CL(i % 2 ? 0xf4e2b8 : 0xd8b88a), f, Math.sin(a) * .26, Math.cos(a) * .26, 0, .25, 0, -a); } lids.push(eye(f, 0, 0, .12, .28, 0xffb52e, CL(0x6a4a7a), .85)); put(slab(curvy([[-.2, 0], [.2, 0], [.05, .62]], 14), .14, .05), CL(0x6a4a7a), owl, s * .62, .85, .1, 0, 0, -s * .35); }
  put(hornTube([[0, .12, .8], [0, -.05, 1.08], [0, -.25, .98]], [.14, .03], 7, 8), CL(0xf2a03c), owl);
  const wind = grp(g, 1.85, deck + 3.5, 1.4); put(G.cyl, wood, g, 1.85, deck + 1.3, 1.4).scale.set(.11, 2.6, .11); wind.rotation.y = .5; mache(wind, 1.0, 1.08, .98, .86, 0x7fd0d8, 11, 11, 7);
  for (const s of [-1, 1]) { put(puffy(.46, .02, s, 14, 10), CL(0xa8e4e4), wind, s * .55, -.22, .62); lids.push(eye(wind, s * .4, .38, .72, .2, 0x46c8ff, CL(0x4fa8b8), .55, s * .3)); put(hornTube([[s * .3, .85, .35], [s * .9, 1.25, 0], [s * .75, 1.75, -.35], [s * 1.35, 1.7, -.5]], [.17, .04], 14, 7), CL(0xf4faf4), wind); } put(new THREE.TorusGeometry(.17, .08, 7, 16), CL(0xd8708a), wind, 0, -.3, .95);
  const gust = [0, 1, 2].map(i => { const pts = []; for (let k = 0; k <= 16; k++) { const u = k / 16, a = u * TAU * 1.2 + i * 2.1; pts.push([Math.sin(a) * (.08 + u * .42), -.3 + Math.cos(a) * (.08 + u * .42), 1.1 + u * 2.0]); } const q = grp(wind); put(hornTube(pts, t => .05 * (1 - t * .6), 26, 5), i === 1 ? neon(0x8ff0ff, .9) : CL(0xfff4e0), q); return q; });
  // bunting from face to face
  for (const [a, b] of [[[-1.85, deck + 3.2, 2.2], [-1.95, deck + 3.3, -4.6]], [[1.85, deck + 3.3, 1.4], [1.95, deck + 3.3, -4.6]]]) { const q = garland(a, b, .8, 11); put(q.wire, ink, g); q.bulbs.forEach((v, i) => { if (i % 2) lampBall(g, 0xffc873, .13, v.x, v.y - .15, v.z, 1.2); else put(slab([[-.2, 0], [.2, 0], [0, -.44]], .04, .012), CL([0xe8583a, 0xffb03a, 0x7fc8d8][i % 3]), g, v.x, v.y, v.z, 0, PI / 2); }); }
  const lasers = makeLasers(4, [0xffb35a, 0x46f1ff], 90); lasers.position.set(0, deck + 4.7, -5.45);
  return finishCar('mask', g, {
    deck, seat: [0, deck, 3.6], dancers: [[-1.2, deck, .6], [1.1, deck, -1.0], [-.9, deck, -2.7], [1.0, deck, -3.8]], bareHorns: true,
    poofers: [[-1.95, deck + 4.6, -5.45], [1.95, deck + 4.6, -5.45]], spotColor: 0xffa860, nightMats: nm, wheels, Rw, glowM, lasers, len: 12.0, height: 9.0,
    lights: [[-1.95, deck + 2.2, -2.8, 0xffa040, 7], [1.95, deck + 2.2, -2.8, 0x7ab0ff, 7], [0, .5, 8.2, 0xffa860, 5], [-.6, deck + 1.6, 3.6, 0xc890ff, 2], [2.4, deck + 1.8, 3.2, 0x6af0e0, 2]],
    update(dt, t) {
      sun.rotation.z = .06 * Math.sin(t * 1.6); moon.rotation.z = -.06 * Math.sin(t * 1.6 + .4); sun.rotation.x = -.42 - .05 * Math.max(0, Math.sin(t * 3.2)); moon.rotation.x = -.42 - .05 * Math.max(0, Math.sin(t * 3.2 + 1.5)); fox.rotation.y = .09 * Math.sin(t * .7); fox.rotation.x = .04 * Math.sin(t * 1.3); owl.rotation.y = 1.1 * smooth(Math.min(1, Math.max(0, .5 + 1.2 * Math.sin(t * .4)))) - .3; wind.rotation.x = -.05 + .05 * Math.sin(t * 2);
      gust.forEach((q, i) => { const u = (t * .5 + i / 3) % 1; q.scale.set(.6 + u * .6, .6 + u * .6, .35 + u); q.rotation.z = 0; });
      for (let i = 0; i < lids.length; i++) lids[i].rotation.x = Math.sin(t * .8 + i * .37) > .985 ? .75 : lids[i].userData.r ?? (lids[i].userData.r = lids[i].rotation.x);
    },
  });
}

// ============================================================ FULL THROTTLE (a pontoon boat that brings its own lake)
// Not in ART_CAR_TYPES: game.js places exactly one, plays its own song near it (assets/fullthrottle) and flies its flag.
const FLAG_URL = 'assets/fullthrottle/flag.jpg', FLAG_W = 2.85, FLAG_H = 1.9;
// the captain: a 3D scan (slimmed to ~9k triangles), face toward +Z, base at y 0, 0.64 m tall. A copy shrunk 6 mm along
// its normals, coloured from the texture, sits just inside it so the scan's seams never show daylight.
const CAPTAIN = { glb: 'assets/fullthrottle/captain.glb', tex: 'assets/fullthrottle/captain.jpg', scale: 2.8, H: .637, W: .469, D: .337 }; // H W D: the scan's size at scale 1
function addCaptain(parent) {
  const tex = new THREE.TextureLoader().load(CAPTAIN.tex); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const skin = new THREE.MeshStandardMaterial({ map: tex, roughness: .8, side: THREE.DoubleSide });
  const fill = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide });
  new GLTFLoader().load(CAPTAIN.glb, (gl) => {
    let geo = null; gl.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry; }); if (!geo) return;
    const inner = geo.clone(), p = inner.attributes.position, n = inner.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * .006, p.getY(i) - n.getY(i) * .006, p.getZ(i) - n.getZ(i) * .006);
    for (const [gm, m] of [[geo, skin], [inner, fill]]) { const o = new THREE.Mesh(gm, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); }
  }, undefined, (e) => console.warn('Full Throttle captain did not load', e));
}
function throttleSideTex() {
  if (TX.throttleSide) return TX.throttleSide;
  const W = 1024, H = 128, [c, x] = cnv(W, H);
  x.fillStyle = '#1b2440'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c9ced6'; x.lineCap = 'round';
  x.lineWidth = 5; x.beginPath(); x.moveTo(-10, 118); x.bezierCurveTo(260, 116, 520, 112, 1034, 100); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.moveTo(620, 128); x.bezierCurveTo(760, 92, 880, 40, 1034, 18); x.stroke();
  x.font = '900 66px "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#0b1022'; x.strokeText('FULL THROTTLE', W * .44, 56);
  x.fillStyle = '#ffb72b'; x.fillText('FULL THROTTLE', W * .44, 56);
  return TX.throttleSide = ctex(c);
}
function lakeTex() {
  if (TX.lake) return TX.lake;
  const S = 256, [c, x] = cnv(S, S), r = srnd(77);
  x.fillStyle = '#2b86b0'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const px = r() * S, py = r() * S, w = 8 + r() * 26;
    x.strokeStyle = r() < .5 ? 'rgba(150,225,245,.55)' : 'rgba(30,90,140,.5)'; x.lineWidth = 1 + r() * 2;
    x.beginPath(); x.moveTo(px - w, py); x.quadraticCurveTo(px, py - 3 - r() * 3, px + w, py); x.stroke();
    for (const dx of [-S, S]) { x.beginPath(); x.moveTo(px - w + dx, py); x.quadraticCurveTo(px + dx, py - 4, px + w + dx, py); x.stroke(); }
  }
  return TX.lake = ctex(c, true);
}
function lakeAlpha() {
  if (TX.lakeA) return TX.lakeA;
  const S = 128, [c, x] = cnv(S, S), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#fff'); gr.addColorStop(.72, '#eee'); gr.addColorStop(1, '#000');
  x.fillStyle = gr; x.fillRect(0, 0, S, S); return TX.lakeA = new THREE.CanvasTexture(c);
}
function flagTex() {   // [front, back]: the back is mirrored so the artwork reads the right way round from either side
  if (TX.flag) return TX.flag;
  const ts = [new THREE.Texture(), new THREE.Texture()];
  for (const t of ts) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  ts[1].wrapS = THREE.RepeatWrapping; ts[1].repeat.x = -1; ts[1].offset.x = 1;
  new THREE.ImageLoader().load(FLAG_URL, (img) => { for (const t of ts) { t.image = img; t.needsUpdate = true; } }, undefined, (e) => console.warn('Full Throttle flag did not load', e));
  return TX.flag = ts;
}
function buildThrottle() {
  seedFrom('throttle');
  const { g, wheels, Rw, glowM } = chassis({ len: 8.4, frameW: 1.4, R: .55, axles: [2.9, -3.1], halfW: 1.15, glow: 0x2ee5d0, hub: 0x2ee5d0 });
  const nm = [], deck = 1.6;
  const alu = mat(0xc9c4b8, { roughness: .32, metalness: .75 }), chrome = mat(0xe4e6ea, { roughness: .15, metalness: 1 });
  const navy = mat(0x1b2440, { roughness: .5, metalness: .25 }), carpet = mat(0xb6a07a, { roughness: .95 });
  const cushion = mat(0xe8dcc2, { roughness: .9 }), cushBase = mat(0xcfc2a6, { roughness: .9 }), dark = mat(0x2a2e36, { roughness: .5, metalness: .3 });
  const rod = (a, b, r = .035, m = chrome) => { const o = M(G.cylLo, m, 1, 1, 1, 0, 0, 0, g); placeSeg(o, a, b, r); return o; };
  // the boat's own little lake, rippling under it wherever it goes
  const ripple = lakeTex().clone(); ripple.repeat.set(2, 4); ripple.needsUpdate = true;
  const lakeM = new THREE.MeshStandardMaterial({ map: ripple, alphaMap: lakeAlpha(), transparent: true, depthWrite: false, roughness: .12, metalness: .15, emissive: 0x1a7fa8, emissiveIntensity: .1, polygonOffset: true, polygonOffsetFactor: -2 });
  nm.push([lakeM, .1, .55]);
  const lake = M(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), lakeM, 3.4, 1, 6.6, 0, .04, -.3, g); lake.castShadow = false; lake.renderOrder = 1;
  // pontoon tubes with upturned noses, a teal glow line along each
  for (const s of [-1, 1]) {
    M(G.cyl, alu, .45, 8.8, .45, s * 1.15, .95, -.35, g).rotation.x = PI / 2;
    M(G.sph, alu, .45, .45, .95, s * 1.15, .99, 4.05, g).rotation.x = -.12; // rounded, slightly upturned nose
    M(G.cyl, alu, .45, .04, .45, s * 1.15, .95, -4.75, g).rotation.x = PI / 2;
    noSh(M(G.box, neon(0x2ee5d0, .9), .06, .06, 8.4, s * 1.6, .95, -.35, g));
  }
  // deck: carpet, bow deck in front of the fence, swim deck behind, chrome rub rail
  M(G.box, carpet, 3.5, .16, 9.4, 0, deck - .08, -.15, g);
  for (const s of [-1, 1]) M(G.box, chrome, .06, .1, 9.4, s * 1.76, deck - .1, -.15, g);
  M(G.box, chrome, 3.5, .1, .06, 0, deck - .1, 4.56, g); M(G.box, chrome, 3.5, .1, .06, 0, deck - .1, -4.86, g);
  // fence: navy panels in silver rails, a gate at the bow and the stern
  const FY = .84, segs = [[1.62, -3.7, 1.62, 3.3], [-1.62, -3.7, -1.62, 3.3], [-1.62, 3.3, -.55, 3.3], [.55, 3.3, 1.62, 3.3], [-1.62, -3.7, -.55, -3.7], [.55, -3.7, 1.62, -3.7]];
  for (const [x0, z0, x1, z1] of segs) {
    const len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongZ = Math.abs(z1 - z0) > .01;
    M(G.box, navy, alongZ ? .05 : len, .78, alongZ ? len : .05, cx, deck + .42, cz, g);
    rod(V(x0, deck + FY, z0), V(x1, deck + FY, z1), .04);
    rod(V(x0, deck + .06, z0), V(x1, deck + .06, z1), .025);
    const n = Math.max(1, Math.round(len / 1.75));
    for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; rod(V(x, deck, z), V(x, deck + FY, z), .03); }
  }
  // her name down both sides (each side reads left to right from outside)
  const sideM = new THREE.MeshStandardMaterial({ map: throttleSideTex(), roughness: .45, metalness: .2, emissiveMap: throttleSideTex(), emissive: 0xffffff, emissiveIntensity: 0 });
  nm.push([sideM, 0, .45]);
  for (const s of [-1, 1]) M(G.plane, sideM, 6.9, .74, 1, s * 1.652, deck + .42, -.2, g).rotation.y = s * PI / 2;
  // beige wraparound seating
  const couch = (cx, cz, w, d, back) => {
    M(G.box, cushBase, w, .3, d, cx, deck + .15, cz, g); M(G.box, cushion, w - .04, .14, d - .04, cx, deck + .37, cz, g);
    const bx = back === 'x' ? Math.sign(cx) : 0, bz = back === 'z' ? Math.sign(cz) : 0;
    const bw = bx ? .16 : w, bd = bz ? .16 : d;
    M(G.box, cushion, bw, .5, bd, cx + bx * (w / 2 - .08), deck + .66, cz + bz * (d / 2 - .08), g);
  };
  for (const s of [-1, 1]) { couch(s * 1.08, 3.0, .95, .5, 'z'); couch(s * 1.32, 2.05, .5, 1.4, 'x'); couch(s * 1.32, -2.75, .5, 1.6, 'x'); }
  couch(-1.32, -.15, .5, 1.9, 'x');
  // helm: console, dash, wheel, little windscreen
  M(G.box, cushBase, .8, .95, .8, 1.16, deck + .48, .45, g);
  M(G.box, dark, .82, .1, .7, 1.16, deck + 1.0, .42, g).rotation.x = -.35;
  const sw = M(new THREE.TorusGeometry(.19, .028, 6, 18), dark, 1, 1, 1, 1.12, deck + 1.12, .08, g); sw.rotation.x = -.5;
  M(G.cylLo, dark, .03, .25, .03, 1.12, deck + 1.04, .18, g).rotation.x = PI / 2 - .5;
  M(G.box, mat(0x0d1018, { roughness: .1, metalness: .4 }), .78, .3, .04, 1.16, deck + 1.18, .78, g).rotation.x = -.45;
  noSh(M(G.box, neon(0x46f1ff, .6), .3, .02, .16, 1.16, deck + 1.06, .38, g)).rotation.x = -.35;
  // the captain, larger than life, in his chair: sits as high as he can with his head 8 cm under the bimini canvas
  // (the canvas is an arc of radius 4.2 m topping out 2.35 m above the deck), and moved inboard so his shoulders stay aboard
  const CS = CAPTAIN.scale, CX = Math.min(1.16, 1.5 - CAPTAIN.W * CS / 2), CZ = -.52;
  const roofY = (x) => deck + 2.35 - 4.2 + Math.sqrt(4.2 * 4.2 - x * x);
  const SEAT = Math.min(deck + .7, roofY(Math.abs(CX) + .25) - .08 - CAPTAIN.H * CS);
  if (SEAT - deck > .2) M(G.cylLo, chrome, .07, SEAT - deck - .08, .07, CX, (SEAT + deck) / 2, CZ, g);
  M(G.box, cushion, .3 + CAPTAIN.W * CS * .7, .16, .3 + CAPTAIN.D * CS, CX, Math.max(deck + .08, SEAT - .08), CZ, g);
  const backH = CAPTAIN.H * CS * .75; M(G.box, cushion, .2 + CAPTAIN.W * CS * .85, backH, .16, CX, SEAT + backH / 2, CZ - CAPTAIN.D * CS / 2 - .08, g);
  const fk = CS / 1.3; M(G.sph, mat(0x3f5fa0, { roughness: .9 }), .2 * fk, .16 * fk, .12 * fk, CX, SEAT + .15 * CS, CZ, g); // closes the open back of the scan
  const cap = grp(g, CX, SEAT, CZ); cap.scale.setScalar(CS); keep(cap); addCaptain(cap);
  // the red cooler from the poster
  M(G.box, mat(0xc8372d, { roughness: .6 }), .62, .42, .4, .85, deck + .21, -2.1, g); M(G.box, mat(0xf2f2f2, { roughness: .5 }), .64, .06, .42, .85, deck + .45, -2.1, g);
  // bimini top: navy canvas on a silver frame, warm string lights round its hem
  const TOP = deck + 2.35, CR = 4.2, CA = .42, z0 = -2.7, z1 = 1.2, edgeY = TOP - CR * (1 - Math.cos(CA)), edgeX = CR * Math.sin(CA);
  const canvasM = mat(0x1c2747, { roughness: .9, side: THREE.DoubleSide });
  const canvasGeo = new THREE.CylinderGeometry(CR, CR, z1 - z0, 18, 1, true, -CA, CA * 2).rotateX(-PI / 2);
  M(canvasGeo, canvasM, 1, 1, 1, 0, TOP - CR, (z0 + z1) / 2, g);
  for (const s of [-1, 1]) {
    rod(V(s * edgeX, edgeY - .02, z0), V(s * edgeX, edgeY - .02, z1), .03);
    rod(V(s * 1.6, deck + FY, 2.15), V(s * edgeX, edgeY - .04, z1 - .05));
    rod(V(s * 1.6, deck + FY, -3.55), V(s * edgeX, edgeY - .04, z0 + .05));
    rod(V(s * 1.62, deck + FY, -.75), V(s * edgeX, edgeY - .04, -.75));
  }
  for (const z of [z0, z1]) { const pts = []; for (let i = 0; i <= 10; i++) { const a = -CA + i / 10 * CA * 2; pts.push(V(Math.sin(a) * CR, TOP - CR + Math.cos(a) * CR - .03, z)); } M(tube(pts, .03, 12, 4), chrome, 1, 1, 1, 0, 0, 0, g); }
  const bulbs = [0xffd27a, 0xff9a5c, 0xfff0c0, 0xffb84d];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = z0 + .2 + i / 8 * (z1 - z0 - .4); noSh(M(G.knob, neon(bulbs[i % 4], .9), .07, .09, .07, s * (edgeX + .02), edgeY - .14 - .05 * Math.sin(i / 8 * PI * 4), z, g)); }
  // flag pole on the swim deck, and the flag itself (the artwork; readable from both sides)
  const PZ = -4.45, PT = deck + 5.6;
  M(G.cylLo, chrome, .05, PT - deck, .05, 0, (PT + deck) / 2, PZ, g); M(G.cylLo, chrome, .12, .1, .12, 0, deck + .05, PZ, g);
  noSh(M(G.knob, neon(0xffc23a, .7), .13, .13, .13, 0, PT + .1, PZ, g));
  const [ftex, ftexB] = flagTex();
  const flagM = (map, side) => { const m = new THREE.MeshStandardMaterial({ map, side, roughness: .85, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .05 }); nm.push([m, .05, .6]); return m; };
  const fgeo = new THREE.PlaneGeometry(FLAG_W, FLAG_H, 24, 12).translate(FLAG_W / 2, -FLAG_H / 2, 0);
  const fpos = fgeo.attributes.position, fbase = Float32Array.from(fpos.array);
  const flags = [THREE.FrontSide, THREE.BackSide].map((side, i) => { const f = keep(noSh(M(fgeo, flagM(i ? ftexB : ftex, side), 1, 1, 1, 0, PT - .1, PZ, g))); f.rotation.y = PI / 2; return f; });
  return finishCar('throttle', g, {
    deck, seat: [-.45, deck, -.45], dancers: [[-.55, deck, 2.3], [.55, deck, 1.95], [-.7, deck, -1.9], [.15, deck, -3.1]],
    poofers: [[-1.45, deck, -4.4], [1.45, deck, -4.4]], spotColor: 0x2ee5d0, spotZ: -.7, nightMats: nm, wheels, Rw, glowM, len: 12.2, height: 7.4,
    update(dt, t, ctx, night, sp) {
      ripple.offset.y = (t * (.04 + sp * .02)) % 1; ripple.offset.x = Math.sin(t * .3) * .05;
      const amp = .09 + Math.min(sp, 16) * .014, w = 4.5 + Math.min(sp, 16) * .3;
      for (let i = 0; i < fpos.count; i++) { const x = fbase[i * 3], y = fbase[i * 3 + 1], u = x / FLAG_W; fpos.setZ(i, amp * u * (Math.sin(2.3 * x - t * w) + .35 * Math.sin(1.6 * x + 1.4 * y - t * w * .7))); }
      fpos.needsUpdate = true; fgeo.computeVertexNormals();
      for (const f of flags) f.rotation.y = PI / 2 + .06 * Math.sin(t * .6);
    },
  });
}
export const FULL_THROTTLE = { type: 'throttle', name: 'Full Throttle', artist: 'You gotta pump it up', build: buildThrottle };

// ============================================================ registry
export const ART_CAR_TYPES = [
  { type: 'starry', name: 'The Starry Night Express', artist: 'Vincent van Gogh', build: buildStarry },
  { type: 'sunflower', name: 'Sunflower Cruiser', artist: 'Vincent van Gogh', build: buildSunflower },
  { type: 'lily', name: 'Water Lily Barge', artist: 'Claude Monet', build: buildLily },
  // from here on: originals. The type ids are old and stay (saves and the seeded world use them).
  { type: 'cubist', name: 'Scrapyard Stag', artist: 'The Weld County Fair', build: buildStag },
  { type: 'harlequin', name: 'Patchwork Carousel', artist: 'The Night Stitchers', build: buildPatchwork },
  { type: 'mustache', name: 'Captain Whiskers', artist: 'The Dry Dock Crew', build: buildWhiskers },
  { type: 'elephant', name: 'The Stilt Heron', artist: 'Reed & Lantern', build: buildHeron },
  { type: 'mask', name: 'Faces of the Playa', artist: 'The Paper Heads', build: buildFaces },
];
