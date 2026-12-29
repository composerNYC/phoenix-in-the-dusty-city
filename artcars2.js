// artcars2.js — 12 more mutant vehicles ("art cars") for "Phoenix in the Dusty City": four painted after Hokusai, Klimt, Munch and Seurat, eight our own
// Same contract as artcars.js: each build() returns
//   { g, deck, seat, dancers, spot, poofers, anims, lasers, update(dt,t,ctx), length, height }
// g origin = ground centre, car faces +Z. ctx = { night: 0..1, speed: m/s } (may be undefined).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE } from './gfx/look.js?v=8';
import { initKit, chassis, finishCar, put, quiet, rbox, slab, curvy, hornTube, puffy, star, ell, lean, panelMat, tiles, skin, ruffle, barrelFn, ballFn, garland, lathe, PT, WD, CL, CHROME, BRASS, lampBall, railing } from './artkit.js?v=8';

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
const A = () => { if (!API) { API = defaultApi(); initKit(API, true); } return API; };
export function initArtCars2(api) { const d = defaultApi(); API = Object.assign(d, api || {}); if (!API.glowMap) API.glowMap = d.glowMap; initKit(API); }
const mat = (c, o) => A().mat(c, o);
const neon = (c, k) => A().neon(c, k);
// own (not game-managed) materials: textured with a night-glow emissive map, or a flat glowing colour
const texMat = (tex, o) => new THREE.MeshStandardMaterial(Object.assign({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: .75 }, o || {}));
const glowMat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, emissive: c, emissiveIntensity: 0, roughness: .55 }, o || {}));

// ============================================================ small utils
let _seed = 1;
function rnd() { _seed |= 0; _seed = _seed + 0x6D2B79F5 | 0; let t = Math.imul(_seed ^ _seed >>> 15, 1 | _seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function srnd(s) { let a = s | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h; }
function seedFrom(str) { _seed = hashStr(str); }
const R = (a, b) => a + rnd() * (b - a);
const NOCTX = { night: 0, speed: 0 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _v1 = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);

function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function M(geo, m, sx = 1, sy = sx, sz = sx, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o;
}
const noSh = (o) => { o.castShadow = false; return o; };
const keep = (o) => { o.userData.keep = true; return o; };
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function rtex(t, rx, ry) { const c = t.clone(); c.repeat.set(rx, ry); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; return c; }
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
// batch sibling meshes sharing a material (per parent). Skips userData.keep, meshes with children, instanced meshes, multi-material meshes.
function mergeStatic(root) {
  const nodes = []; root.traverse(o => { if (!o.isMesh && !o.isSprite && !o.isLight) nodes.push(o); });
  for (const node of nodes) {
    const by = new Map();
    for (const c of node.children) if (c.isMesh && !c.isInstancedMesh && !c.userData.keep && !c.children.length && !Array.isArray(c.material)) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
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
function glowSprite(color, scale) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: A().glowMap, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(scale); return s; }
function makeLasers(n, colors, len) {
  const g = new THREE.Group(); const geo = new THREE.CylinderGeometry(.045, .045, len, 5, 1, true); geo.rotateX(PI / 2); geo.translate(0, 0, len / 2);
  const beams = []; for (let i = 0; i < n; i++) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[i % colors.length]).multiplyScalar(4), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }); const b = new THREE.Mesh(geo, m); b.frustumCulled = false; b.userData.keep = true; g.add(b); beams.push({ b, ph: i / n * TAU, sp: R(.4, 1.1) }); }
  g.userData.beams = beams; g.visible = false; return g;
}
// thin prism-segment polylines (neon outlines)
class Kit {
  constructor() { this.P = []; }
  tri(a, b, c) { this.P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
  bar(a, b, w) {
    const P0 = V(...a), P1 = V(...b), d = P1.clone().sub(P0).normalize();
    const ref = Math.abs(d.y) < .9 ? _UP : V(1, 0, 0); const u = V().crossVectors(d, ref).normalize().multiplyScalar(w), v = V().crossVectors(d, u).normalize().multiplyScalar(w);
    P0.addScaledVector(d, -w * .7); P1.addScaledVector(d, w * .7);
    const cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const ca = cs.map(([p, q]) => P0.clone().addScaledVector(u, p).addScaledVector(v, q).toArray()), cb = cs.map(([p, q]) => P1.clone().addScaledVector(u, p).addScaledVector(v, q).toArray());
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.tri(ca[i], cb[i], cb[j]); this.tri(ca[i], cb[j], ca[j]); }
  }
  line(pts, w, closed) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.bar(pts[i], pts[(i + 1) % pts.length], w); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.computeVertexNormals(); return g; }
}
const neonLine = (parent, pts, w, m, closed) => noSh(M(new Kit().line(pts, w, closed).geo(), m, 1, 1, 1, 0, 0, 0, parent));
// neon rectangle (deck rims etc.) in the XZ plane
function rectNeon(parent, w, l, y, zc, m, t = .07) { for (const s of [-1, 1]) { noSh(M(G.box, m, t, t, l, s * w / 2, y, zc, parent)); noSh(M(G.box, m, w, t, t, 0, y, zc + s * l / 2, parent)); } }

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
  tire: new THREE.CylinderGeometry(1, 1, 1, 16),
  hub: new THREE.CylinderGeometry(1, 1, 1, 10),
  ring: new THREE.TorusGeometry(1, .06, 4, 24),
  plane: new THREE.PlaneGeometry(1, 1),
};
// plane whose UVs pick a (cw x ch) block of cells from an n x n atlas (row 0 = top); flip mirrors U
function atlasGeo(n, col, row, cw = 1, ch = 1, flip = false) {
  const key = `at${n}_${col}_${row}_${cw}_${ch}_${flip ? 1 : 0}`; if (G[key]) return G[key];
  const geo = new THREE.PlaneGeometry(1, 1), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) { let u = uv.getX(i); if (flip) u = 1 - u; uv.setXY(i, (col + u * cw) / n, (n - row - ch + uv.getY(i) * ch) / n); }
  return (G[key] = geo);
}
// two back-to-back planes facing +-X; the image's right side points to +Z (car front) from both sides
function sideCard(m, n, col, row, cw, ch, w, h, parent, x, y, z, gap = .02) {
  const g2 = grp(parent, x, y, z);
  noSh(M(atlasGeo(n, col, row, cw, ch, true), m, w, h, 1, gap, 0, 0, g2)).rotation.y = PI / 2;
  noSh(M(atlasGeo(n, col, row, cw, ch, false), m, w, h, 1, -gap, 0, 0, g2)).rotation.y = -PI / 2;
  return g2;
}
const cardMat = (tex, o) => texMat(tex, Object.assign({ alphaTest: .5, side: THREE.DoubleSide, roughness: .8 }, o || {}));

// ============================================================ textures
const TX = {};
// draw fn at (px,py) and at wrapped copies when the r-radius footprint crosses a tile edge
function wrapDraw(W, H, px, py, r, fn) { for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) { if (ox && px - r >= 0 && px + r <= W) continue; if (oy && py - r >= 0 && py + r <= H) continue; fn(px + ox, py + oy); } }
function dotTex(key, base, pal, n, r0, r1, W = 512) {
  if (TX[key]) return TX[key]; const [c, x] = cnv(W, W), r = srnd(hashStr(key));
  x.fillStyle = base; x.fillRect(0, 0, W, W);
  for (let i = 0; i < n; i++) { const px = r() * W, py = r() * W, rr = r0 + r() * (r1 - r0), col = pal[(r() * pal.length) | 0]; x.fillStyle = col; wrapDraw(W, W, px, py, rr, (a, b) => { x.beginPath(); x.arc(a, b, rr, 0, TAU); x.fill(); }); }
  return (TX[key] = ctex(c, true));
}
function almondPath(x, a, b, w, h) { x.beginPath(); x.moveTo(a - w, b); x.quadraticCurveTo(a, b - h * 2, a + w, b); x.quadraticCurveTo(a, b + h * 2, a - w, b); x.closePath(); }
function petalFlower(x, cx, cy, R0, n, col, edge, center, inner) {
  x.fillStyle = col; x.strokeStyle = edge; x.lineWidth = Math.max(1.5, R0 * .06);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; x.beginPath(); x.ellipse(cx + Math.cos(a) * R0 * .55, cy + Math.sin(a) * R0 * .55, R0 * .48, R0 * .3, a, 0, TAU); x.fill(); x.stroke(); }
  if (inner) { x.fillStyle = inner; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; x.beginPath(); x.ellipse(cx + Math.cos(a) * R0 * .32, cy + Math.sin(a) * R0 * .32, R0 * .3, R0 * .2, a, 0, TAU); x.fill(); } }
  x.fillStyle = center; x.beginPath(); x.arc(cx, cy, R0 * .22, 0, TAU); x.fill();
}

// ---------- Hokusai
function seigaihaTex() {
  if (TX.seig) return TX.seig; const N = 256, S = 64, [c, x] = cnv(N, N);
  x.fillStyle = '#163a6e'; x.fillRect(0, 0, N, N);
  const cols = ['#2a5f9e', '#dbe9f3', '#2a5f9e', '#dbe9f3', '#0f2f5c'];
  for (let j = -2; j <= 2 * N / S + 2; j++) for (let i = -1; i <= N / S + 1; i++) {
    const cx = i * S + (j & 1 ? S / 2 : 0), cy = j * S / 2;
    for (let k = 5; k >= 1; k--) { x.beginPath(); x.arc(cx, cy, S / 2 * k / 5, 0, TAU); x.fillStyle = cols[k - 1]; x.fill(); }
  }
  return (TX.seig = ctex(c, true));
}
function waveSideTex() {
  if (TX.wside) return TX.wside; const [c, x] = cnv(256, 256), r = srnd(12);
  const cols = ['#163f78', '#1d4e89', '#2d66a8', '#3f7abb', '#5a93c8'];
  for (let i = 0; i < 16; i++) { x.fillStyle = cols[(r() * cols.length) | 0]; x.fillRect(0, i * 16, 256, 16); }
  x.strokeStyle = '#e9f3fa'; x.lineWidth = 2.5; for (let i = 0; i < 16; i++) { x.globalAlpha = .45 + r() * .5; x.beginPath(); x.moveTo(0, i * 16 + 8); x.lineTo(256, i * 16 + 8); x.stroke(); }
  x.globalAlpha = 1; return (TX.wside = ctex(c, true));
}
// cap texture painted in shape space: canvas covers z [-4.5,4], y [-.5,8] (metres)
function waveCapTex(outer, inner) {
  if (TX.wcap) return TX.wcap; const N = 1024, [c, x] = cnv(N, N), r = srnd(9);
  const Z0 = -4.5, Y0 = -.5, k = N / 8.5, P = (z, y) => [(z - Z0) * k, N - (y - Y0) * k];
  x.fillStyle = '#123a70'; x.fillRect(0, 0, N, N);
  const nrm = outer.map((p, i) => { const a = outer[Math.max(0, i - 1)], b = outer[Math.min(outer.length - 1, i + 1)], tz = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tz, ty) || 1; return [-ty / l, tz / l]; });
  const off = (d) => outer.map((p, i) => P(p.x - nrm[i][0] * d, p.y - nrm[i][1] * d));
  const poly = (pts, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const q of pts) x.lineTo(q[0], q[1]); x.stroke(); };
  x.lineCap = 'round'; x.lineJoin = 'round';
  const bands = ['#f4f9fd', '#bcd8ee', '#86b6dc', '#5f98cb', '#447fbe', '#2f6aac', '#245a98', '#1d4c88', '#17427c', '#133a70'];
  for (let i = bands.length - 1; i >= 0; i--) poly(off(.1 + i * .2), bands[i], .26 * k);
  for (let i = 1; i < 16; i++) { x.globalAlpha = Math.max(.15, .9 - i * .05); poly(off(i * .2), '#eaf4fb', 2.5); }
  x.globalAlpha = 1;
  poly(off(0), '#ffffff', .16 * k);
  for (let i = Math.floor(outer.length * .35); i < outer.length; i++) for (let j = 0; j < 7; j++) { const d = r() * .45, p = P(outer[i].x - nrm[i][0] * d, outer[i].y - nrm[i][1] * d); x.fillStyle = r() < .7 ? '#ffffff' : '#cfe6f6'; x.beginPath(); x.arc(p[0], p[1], 3 + r() * 9, 0, TAU); x.fill(); }
  poly(inner.map(p => P(p.x, p.y)), '#0b2550', .22 * k);
  return (TX.wcap = ctex(c));
}
function fujiTex() {
  if (TX.fuji) return TX.fuji; const [c, x] = cnv(256, 128), r = srnd(14);
  const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#3a5f9a'); gr.addColorStop(1, '#16305c'); x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#f6f8fb'; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0);
  for (let i = 16; i >= 0; i--) { const px = i * 16; x.lineTo(px, 38 + (i % 2 ? 22 + r() * 18 : r() * 8)); }
  x.closePath(); x.fill();
  return (TX.fuji = ctex(c));
}
// ---------- Klimt
function goldTex() {
  if (TX.gold) return TX.gold; const W = 1024, H = 512, [c, x] = cnv(W, H), r = srnd(808), pk = a => a[(r() * a.length) | 0];
  x.fillStyle = '#c9952e'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { const px = r() * W, py = r() * H, s = 5 + r() * 7; x.fillStyle = pk(['#e2b548', '#f1d27a', '#b8842a', '#d6a63e', '#a87726', '#f6e3a0']); x.fillRect(px, py, s, s * (.8 + r() * .4)); }
  const W2 = (px, py, rr, fn) => wrapDraw(W, H, px, py, rr, fn);
  for (let i = 0; i < 28; i++) {
    const w = 22 + r() * 24, h = 46 + r() * 56, px = r() * W, py = r() * H, dark = r() < .6;
    W2(px, py, Math.max(w, h), (a, b) => { x.fillStyle = dark ? '#151010' : '#f4efe4'; x.fillRect(a - w / 2, b - h / 2, w, h); x.fillStyle = dark ? '#f4efe4' : '#151010'; for (let k = 0; k < 3; k++) for (let q = 0; q < 2; q++) x.fillRect(a - w / 2 + 4 + q * w / 2, b - h / 2 + 5 + k * h / 3, w / 2 - 8, h / 3 - 10); });
  }
  const spiral = (a, b, R0) => { x.strokeStyle = '#3a2408'; x.lineWidth = 3.5; x.beginPath(); for (let k = 0; k <= 60; k++) { const u = k / 60, ang = u * 3 * TAU, rr = R0 * u; const px = a + Math.cos(ang) * rr, py = b + Math.sin(ang) * rr; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); };
  for (let i = 0; i < 34; i++) { const px = r() * W, py = r() * H, R0 = 16 + r() * 24; W2(px, py, R0 + 4, (a, b) => { x.fillStyle = '#efc95e'; x.beginPath(); x.arc(a, b, R0 + 3, 0, TAU); x.fill(); spiral(a, b, R0); }); }
  for (let i = 0; i < 18; i++) {
    const px = r() * W, py = r() * H, w = 26 + r() * 14, h = w * .42, iris = pk(['#2c5fbf', '#b8322a', '#2f8a5a']);
    W2(px, py, w + 4, (a, b) => { almondPath(x, a, b, w, h); x.fillStyle = '#f6f0e0'; x.fill(); x.strokeStyle = '#1a1008'; x.lineWidth = 3; x.stroke(); x.fillStyle = iris; x.beginPath(); x.arc(a, b, h * .9, 0, TAU); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(a, b, h * .4, 0, TAU); x.fill(); });
  }
  for (let i = 0; i < 30; i++) {
    const R0 = 10 + r() * 20, px = r() * W, py = r() * H, col = pk(['#3b5bbf', '#c0392b', '#7b4a9c', '#3e8e5a', '#e07a9a']);
    W2(px, py, R0 + 2, (a, b) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, R0, 0, TAU); x.fill(); x.strokeStyle = '#f6e3a0'; x.lineWidth = 3; x.beginPath(); x.arc(a, b, R0 * .62, 0, TAU); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.arc(a, b, R0 * .2, 0, TAU); x.fill(); });
  }
  return (TX.gold = ctex(c, true));
}
function robeTex() {
  if (TX.robe) return TX.robe; const S = 512, [c, x] = cnv(S, S), r = srnd(909), pk = a => a[(r() * a.length) | 0];
  x.drawImage(goldTex().image, 0, 0, 512, 512, 0, 0, 512, 512);
  // man's half: black & white rectangles
  for (let i = 0; i < 46; i++) { const w = 18 + r() * 22, h = 40 + r() * 60, px = r() * (S / 2 - w), py = r() * (S - h); x.fillStyle = r() < .55 ? '#121010' : r() < .6 ? '#f4efe4' : '#8a8a8a'; x.fillRect(px, py, w, h); x.strokeStyle = '#d6a63e'; x.lineWidth = 2; x.strokeRect(px, py, w, h); }
  // woman's half: flower circles
  for (let i = 0; i < 60; i++) { const R0 = 8 + r() * 18, px = S / 2 + R0 + r() * (S / 2 - 2 * R0), py = r() * S; x.fillStyle = pk(['#3b5bbf', '#c0392b', '#7b4a9c', '#e07a9a', '#3e8e5a', '#f2e6c8']); x.beginPath(); x.arc(px, py, R0, 0, TAU); x.fill(); x.strokeStyle = '#f6e3a0'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, R0 * .6, 0, TAU); x.stroke(); x.fillStyle = '#f6e3a0'; x.beginPath(); x.arc(px, py, R0 * .2, 0, TAU); x.fill(); }
  return (TX.robe = ctex(c));
}
function meadowTex() { return dotTex('meadow', '#2f6b2a', ['#ff6ab4', '#ffd23f', '#6aa8ff', '#ffffff', '#ff3b3b', '#48b03a', '#8ad85a'], 1400, 4, 10, 256); }
// ---------- Munch
function fjordTex() {
  if (TX.fjord) return TX.fjord; const W = 1024, H = 256, [c, x] = cnv(W, H), r = srnd(1893);
  x.fillStyle = '#1b2f6a'; x.fillRect(0, 0, W, H); x.lineCap = 'round';
  const cols = ['#1b2f6a', '#2a4a9a', '#3a63b0', '#1d6a7a', '#2f8a8a', '#132350', '#4a3f7a', '#2a5a3a'];
  for (let i = 0; i < 2600; i++) {
    let px = r() * W, py = r() * H; x.strokeStyle = cols[(r() * cols.length) | 0]; x.lineWidth = 4 + r() * 6; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { const a = Math.sin(px * .012 + py * .03) * 1.1 + Math.sin(py * .05) * .6; px += Math.cos(a) * 9; py += Math.sin(a) * 5; x.lineTo(px, py); } x.stroke();
  }
  for (let i = 0; i < 500; i++) { const px = r() * W, py = 12 + r() * 30 + 10 * Math.sin(px * .01); x.strokeStyle = ['#c86a2a', '#e8902a', '#8a4a1a'][(r() * 3) | 0]; x.lineWidth = 4 + r() * 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 14, py + (r() - .5) * 4); x.stroke(); }
  return (TX.fjord = ctex(c, true));
}
function screamSkyTex() {
  if (TX.ssky) return TX.ssky; const W = 512, H = 512, [c, x] = cnv(W, H), r = srnd(1895);
  x.fillStyle = '#e0601e'; x.fillRect(0, 0, W, H); x.lineCap = 'round';
  const bandCol = (v) => v < .15 ? ['#c8281e', '#e04a1e', '#a81e1a'] : v < .35 ? ['#ff8a1e', '#f0a02a', '#e8601e'] : v < .5 ? ['#ffc23a', '#ffe06a', '#f0a02a'] : v < .62 ? ['#e8601e', '#c8281e', '#ff8a1e'] : ['#2a4a9a', '#1b2f6a', '#3a63b0', '#2f6a7a'];
  for (let i = 0; i < 4200; i++) {
    let px = r() * W, py = r() * H; const v = py / H; x.strokeStyle = bandCol(v)[(r() * 3) | 0]; x.lineWidth = 5 + r() * 7; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { const sl = Math.cos(px * .02 + v * 9) * (v < .62 ? .9 : 1.6); px += 10; py += sl * 4; x.lineTo(px, py); } x.stroke();
  }
  return (TX.ssky = ctex(c));
}
function screamFaceTex() {
  if (TX.sface) return TX.sface; const [c, x] = cnv(256, 128);
  x.fillStyle = '#d9cf96'; x.fillRect(0, 0, 256, 128);
  x.strokeStyle = 'rgba(150,170,90,.5)'; x.lineWidth = 3; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(20 + i * 20, 0); x.quadraticCurveTo(30 + i * 20, 64, 15 + i * 20, 128); x.stroke(); }
  x.fillStyle = '#4a3b26'; for (const ex of [50, 78]) { x.beginPath(); x.ellipse(ex, 52, 9, 12, 0, 0, TAU); x.fill(); }
  x.fillStyle = '#0d0905'; for (const ex of [50, 78]) { x.beginPath(); x.arc(ex, 53, 3.5, 0, TAU); x.fill(); }
  x.fillStyle = '#3a2a18'; x.beginPath(); x.arc(61, 72, 2.5, 0, TAU); x.fill(); x.beginPath(); x.arc(67, 72, 2.5, 0, TAU); x.fill();
  x.fillStyle = '#5a1e14'; x.beginPath(); x.ellipse(64, 95, 10, 17, 0, 0, TAU); x.fill(); x.fillStyle = '#0d0605'; x.beginPath(); x.ellipse(64, 95, 7, 14, 0, 0, TAU); x.fill();
  return (TX.sface = ctex(c));
}
// ---------- Seurat
const riverTex = () => dotTex('river', '#3a62b8', ['#6f9ad8', '#2f4f9a', '#4a7fd0', '#7a5fb0', '#3a8ab0', '#9fbbe8', '#2a3f8a', '#5a8ae0', '#f4efe0', '#e8a04a'], 2000, 10, 17);
const grassTex = () => dotTex('grass', '#4a8a2c', ['#2f6a1e', '#7ab83a', '#c8d84a', '#3a7aa0', '#5aa03a', '#e8d870', '#1f4a1a'], 3200, 7, 13);
const dressTex = () => dotTex('dress', '#1c2236', ['#2a3050', '#3a2a5a', '#101420', '#4a3f7a', '#8a3a3a', '#24304a'], 2600, 6, 11);
const coatTex = () => dotTex('coat', '#18181e', ['#26263a', '#3a2a4a', '#0c0c12', '#2a3a5a', '#4a2a2a'], 2600, 6, 11);
const parA = () => dotTex('parA', '#e07a3a', ['#f0a04a', '#ffd06a', '#c8401e', '#ff8aa0', '#f4e0a0', '#a85ab0'], 2600, 7, 12);
const parB = () => dotTex('parB', '#c9b5e0', ['#ffffff', '#ffb8d0', '#9fbbe8', '#e8d0f8', '#f4e8a0', '#8a7ad0'], 2600, 7, 12);
const treeTex = () => dotTex('tree', '#21462a', ['#2f6a2a', '#16301a', '#3a5aa0', '#6a9a3a', '#c8d84a', '#0f2410', '#4a7a2a'], 3000, 7, 12);
function sparkleTex() {
  if (TX.spark) return TX.spark; const W = 256, [c, x] = cnv(W, W), r = srnd(1884);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, W);
  const cols = ['#fff6d0', '#ffd06a', '#9fd8ff', '#ff9ad0', '#c8ff9a'];
  for (let i = 0; i < 110; i++) { const px = r() * W, py = r() * W, rr = 2 + r() * 3.5; x.fillStyle = cols[(r() * cols.length) | 0]; wrapDraw(W, W, px, py, rr, (a, b) => { x.beginPath(); x.arc(a, b, rr, 0, TAU); x.fill(); }); }
  return (TX.spark = ctex(c, true));
}

// ============================================================ shared car parts
// standard painted hull block + deck plate; returns deck height
function hull(g, tex, w, h, len, zc, tw, th, deckMat, nm, lo = 0, hi = .35, y0 = 1.05) {
  const m = texMat(tex, { roughness: .7 }); nm.push([m, lo, hi]);
  M(boxGeoUV(w, h, len, tw, th), m, 1, 1, 1, 0, y0 + h / 2, zc, g);
  M(G.box, deckMat, w + .1, .1, len + .1, 0, y0 + h + .05, zc, g);
  return Math.round((y0 + h + .1) * 1000) / 1000;
}

// ============================================================ 1. THE GREAT WAVE (Hokusai)
function waveShape() {
  const OZ = 1.3, sh = new THREE.Shape(), P = (z, y) => [z + OZ, y];
  const c = (a, b, d) => sh.bezierCurveTo(...P(...a), ...P(...b), ...P(...d));
  sh.moveTo(...P(-5.4, 0));
  c([-5.6, 2.6], [-5.0, 5.2], [-3.6, 5.8]);
  c([-2.4, 6.7], [-.6, 6.7], [.6, 6.0]);
  c([1.6, 5.6], [2.1, 4.2], [1.6, 3.2]);
  c([1.1, 3.3], [.7, 4.2], [.1, 4.6]);
  c([-.7, 5.1], [-1.8, 5.0], [-2.3, 4.3]);
  c([-2.8, 3.5], [-2.9, 1.6], [-2.7, 0]);
  sh.closePath(); return sh;
}
function buildWave() {
  seedFrom('wave');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .8, axles: [3.4, -3.6], halfW: 1.55, glow: 0x46c8ff, hub: 0xeaf6ff });
  const nm = [], sprites = [];
  const hullT = rtex(seigaihaTex(), 1, 1), hullM = texMat(hullT, { roughness: .6 }); nm.push([hullM, 0, .3]);
  M(boxGeoUV(3.0, 1.3, 10.8, 1.1, 1.1), hullM, 1, 1, 1, 0, 1.75, -.6, g);
  const navy = mat(0x163a6e, { roughness: .6 });
  M(new THREE.CylinderGeometry(1, 1, 1.3, 3), navy, 1.73, 1, 1.2, 0, 1.75, 5.4, g);
  M(G.box, mat(0x6b4a2e, { roughness: .8 }), 3.1, .1, 10.9, 0, 2.45, -.6, g);
  const deck = 2.5;
  neonLine(g, [[-1.53, 2.42, -6.0], [-1.53, 2.42, 4.8], [0, 2.42, 6.62], [1.53, 2.42, 4.8], [1.53, 2.42, -6.0]], .045, neon(0x7fe0ff, 1), true);
  // the wave: extruded side silhouette, swept across the car
  const sh = waveShape(), D = 2.8, PZ = -4.1, outer = [], inner = [];
  for (let ci = 0; ci < 3; ci++) for (let i = 0; i <= 16; i++) { if (ci && !i) continue; outer.push(sh.curves[ci].getPoint(i / 16)); }
  for (let ci = 3; ci < 6; ci++) for (let i = 0; i <= 16; i++) { if (ci > 3 && !i) continue; inner.push(sh.curves[ci].getPoint(i / 16)); }
  const capT = waveCapTex(outer, inner); capT.repeat.set(1 / 8.5, 1 / 8.5); capT.offset.set(4.5 / 8.5, .5 / 8.5);
  const capM = texMat(capT, { roughness: .7 }); nm.push([capM, .02, .3]);
  const sideT = rtex(waveSideTex(), .5, 1 / .7), sideM = texMat(sideT, { roughness: .85, color: 0x8a9ab8 }); nm.push([sideM, 0, .2]);
  const wgeo = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 18 }); wgeo.rotateY(-PI / 2); wgeo.translate(D / 2, 0, 0);
  const piv = grp(g, 0, deck, PZ), wi = grp(piv, 0, 0, -PZ);
  keep(M(wgeo, [capM, sideM], 1, 1, 1, 0, 0, 0, wi));
  const toV = (arr, xx) => arr.map(p => V(xx, p.y, p.x));
  const foamN = neon(0xd8f2ff, 1.2), deepN = neon(0x2f8bff, 1);
  for (const s of [-1, 1]) { noSh(M(tube(toV(outer, s * (D / 2 + .03)), .06, 64, 3), foamN, 1, 1, 1, 0, 0, 0, wi)); noSh(M(tube(toV(inner, s * (D / 2 + .03)), .05, 48, 3), deepN, 1, 1, 1, 0, 0, 0, wi)); }
  // foam claws along the crest
  const clawM = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: .45, emissive: 0xcfeaff, emissiveIntensity: 0 }); nm.push([clawM, 0, .6]);
  const tipM = neon(0xeaf8ff, 1.4), T = new THREE.Vector2(), Pp = new THREE.Vector2();
  const spots = [[1, .5], [1, .68], [1, .86], [2, .04], [2, .24], [2, .44], [2, .64], [2, .82]];
  let row = 0;
  for (const [ci, tt] of spots) {
    sh.curves[ci].getPoint(tt, Pp); sh.curves[ci].getTangent(tt, T);
    const nz = -T.y, ny = T.x, xs = row++ % 2 ? [-1.05, -.35, .35, 1.05] : [-.7, 0, .7];
    for (const xx of xs) {
      const s = R(.75, 1.15), j = R(-.12, .12), q = (a, b) => V(xx + j, Pp.y + (ny * a + T.y * b) * s, Pp.x + (nz * a + T.x * b) * s);
      const pts = [q(-.15, 0), q(.3, .12), q(.55, .45), q(.42, .8), q(.15, .92)];
      M(taperTube(pts, lin(.2, .035, .8), 8, 4), clawM, 1, 1, 1, 0, 0, 0, wi);
      noSh(M(G.oct, tipM, .07, .07, .07, pts[4].x, pts[4].y, pts[4].z, wi));
    }
  }
  // spray droplets
  const spray = grp(wi), sprayM = neon(0xf0faff, 1.1);
  for (let i = 0; i < 16; i++) { const s = R(.05, .11); noSh(M(G.oct, sprayM, s, s, s, R(-1.4, 1.4), R(4.6, 7.0), R(1.6, 3.9), spray)); }
  const fsp = glowSprite(0xbfe6ff, 6); fsp.position.set(0, 5.6, 2.2); wi.add(fsp); sprites.push([fsp, .4]);
  // Mt Fuji at the back
  const fujiM = texMat(fujiTex(), { roughness: .8 }); nm.push([fujiM, 0, .4]);
  M(new THREE.ConeGeometry(1.5, 2.6, 16, 1, true), fujiM, 1, 1, 1, 0, deck + 1.3, -5.2, g);
  noSh(M(G.oct, neon(0xff4a2a, 1.2), .22, .22, .22, 0, deck + 3.4, -5.2, g));
  const sun = glowSprite(0xff6a3a, 2.2); sun.position.set(0, deck + 3.4, -5.2); g.add(sun); sprites.push([sun, .5]);
  return finishCar('wave', g, {
    deck, seat: [0, deck, 4.1], dancers: [[-.7, deck, 1.6], [.7, deck, .6], [-.5, deck, -.7], [.6, deck, 2.4]],
    poofers: [[-1.3, deck, -5.75], [1.3, deck, -5.75]], spotColor: 0x8fd8ff, nightMats: nm, sprites, wheels, Rw, glowM, len: 12.6, height: 9.6,
    update(dt, t) {
      piv.rotation.x = .025 + .025 * Math.sin(t * .9); piv.scale.y = 1 + .02 * Math.sin(t * .9 + .6);
      spray.position.y = .14 * Math.sin(t * 2.1); spray.position.z = .12 * Math.sin(t * 1.3);
    },
  });
}


// ============================================================ 3. THE GOLDEN KISS (Klimt)
function buildKlimt() {
  seedFrom('klimt');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.8, frameW: 2.4, R: .78, axles: [3.5, -3.5], halfW: 1.6, glow: 0xffc030, hub: 0xfff0b0 });
  const nm = [], sprites = [];
  const gt = rtex(goldTex(), 1, 1), hullM = texMat(gt, { metalness: .55, roughness: .38 }); nm.push([hullM, .02, .5]);
  M(boxGeoUV(3.3, 1.45, 11.2, 4.4, 2.2), hullM, 1, 1, 1, 0, 1.05 + .725, -.2, g);
  M(G.box, mat(0x1a1410, { roughness: .6 }), 3.4, .1, 11.3, 0, 2.55, -.2, g);
  const deck = 2.6, goldM = mat(0xd9a63a, { roughness: .3, metalness: .6 });
  rectNeon(g, 3.4, 11.3, deck, -.2, neon(0xffc030, 1.1));
  for (const s of [-1, 1]) noSh(M(G.box, neon(0xffe9a0, .8), .07, .07, 11.1, s * 1.68, 1.07, -.2, g));
  // twinkling tesserae along the flanks
  const tess = [0xfff2c0, 0x2ad4d0, 0xff3b30].map(c => glowMat(c, { roughness: .4 }));
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) M(G.box, tess[i % 3], .05, .26, .26, s * 1.66, 2.22, -5.3 + i * .93, g);
  // turntable with the embracing couple
  const KZ = -3.0, tt = grp(g, 0, deck, KZ);
  const meadowM = texMat(rtex(meadowTex(), 3, 1), { roughness: .8 }); nm.push([meadowM, 0, .6]);
  M(new THREE.CylinderGeometry(1.6, 1.7, .3, 24), meadowM, 1, 1, 1, 0, .15, 0, tt);
  noSh(M(new THREE.TorusGeometry(1.68, .05, 4, 28), neon(0xffd23f, 1.1), 1, 1, 1, 0, .3, 0, tt)).rotation.x = PI / 2;
  const robeM = texMat(robeTex(), { metalness: .45, roughness: .4 }); nm.push([robeM, .03, .42]);
  const prof = [[0, 0], [1.25, 0], [1.3, .3], [1.15, 1.0], [1.0, 2.0], [.92, 3.0], [.86, 3.6], [.74, 4.0], [.5, 4.28], [.2, 4.4], [0, 4.42]];
  const cloak = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 18); cloak.scale(1, 1, .72);
  M(cloak, robeM, 1, 1, 1, 0, .3, 0, tt);
  const skin = mat(0xf0d2b8, { roughness: .6 }), hairM = mat(0x1a1208, { roughness: .7 }), auburn = mat(0x8a3a1a, { roughness: .7 });
  const kiss = grp(tt, 0, .3, 0);
  const mh = grp(kiss, -.3, 4.75, 0); mh.rotation.z = -.6; M(G.sph, hairM, .44, .52, .46, 0, 0, 0, mh); M(G.cylLo, skin, .18, .5, .18, 0, -.45, 0, mh);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; noSh(M(G.knob, neon(0x6adf5a, .9), .11, .07, .11, Math.sin(a) * .42, .22, Math.cos(a) * .44, mh)); }
  const wh = grp(kiss, .55, 4.25, 0); wh.rotation.z = -1.3;
  M(G.sph, skin, .36, .44, .36, 0, 0, 0, wh); M(G.sph, auburn, .38, .36, .4, -.12, .18, -.02, wh);
  for (const s of [-1, 1]) M(G.knob, hairM, .09, .02, .03, .08, .06, s * .14, wh);
  M(G.knob, mat(0xc8283a), .07, .03, .1, .2, -.25, 0, wh);
  const fl = [neon(0xff6ab4, 1), neon(0x6aa8ff, 1), neon(0xfff2a0, 1)];
  for (let i = 0; i < 7; i++) noSh(M(G.oct, fl[i % 3], .09, .09, .09, -.16 + R(-.25, .25), .32 + R(-.1, .14), R(-.32, .32), wh));
  for (const [x, y, z] of [[.78, 4.55, .2], [.25, 4.05, .26], [.0, 4.55, .3]]) M(G.sphLo, skin, .13, .18, .1, x, y, z, kiss);
  noSh(M(ellipseTube(1.75, 2.85, 0, .06, 36), neon(0xffd23f, 1.2), 1, 1, 1, 0, 2.85, 0, kiss)).rotation.x = PI / 2;
  // two Tree-of-Life trees with spinning spiral branches
  const spirals = [], spN = [neon(0xffd23f, 1.1), neon(0xffa020, 1)];
  const spiralGeo = (r1, turns) => { const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30, a = u * turns * TAU, rr = .06 + r1 * u; pts.push(V(0, Math.sin(a) * rr, Math.cos(a) * rr)); } return tube(pts, .06, 24, 3); };
  for (const [x, z] of [[-1.42, 2.9], [1.42, 2.9]]) {
    const tg = grp(g, x, deck, z), sx = Math.sign(x);
    M(taperTube([[0, 0, 0], [0, 1.2, .05], [sx * .05, 2.4, 0], [0, 3.0, 0]], lin(.13, .06), 8, 5), goldM, 1, 1, 1, 0, 0, 0, tg);
    for (const [y, dz, r1, turns] of [[3.5, 0, .7, 2.6], [2.35, .85, .48, 2.2], [1.85, -.85, .45, 2.2]]) {
      if (dz) M(taperTube([[0, y - .75, 0], [0, y - .35, dz * .45], [0, y, dz]], lin(.06, .04), 6, 4), goldM, 1, 1, 1, 0, 0, 0, tg);
      const sw = grp(tg, sx * .04, y, dz); noSh(M(spiralGeo(r1, turns), spN[dz ? 1 : 0], 1, 1, 1, 0, 0, 0, sw));
      noSh(M(G.sphLo, neon(0xfff2c0, 1.2), .1, .1, .1, 0, 0, 0, sw));
      spirals.push({ sw, sp: (dz >= 0 ? .7 : -.8) * sx });
    }
    for (const [y, dz] of [[1.2, .35], [2.9, -.4], [2.9, .45]]) { const e = noSh(M(G.sphLo, neon(0x2ad4d0, 1), .06, .1, .16, 0, y, dz, tg)); e.rotation.x = .4; }
  }
  return finishCar('klimt', g, {
    deck, seat: [0, deck, 4.3], dancers: [[-.6, deck, 2.2], [.7, deck, 1.4], [-.5, deck, -.4], [.6, deck, -.9]],
    poofers: [[-1.3, deck, -5.3], [1.3, deck, -5.3]], spotColor: 0xffc860, nightMats: nm, sprites, wheels, Rw, glowM, len: 11.4, height: 8.6,
    update(dt, t, ctx, night) {
      tt.rotation.y += dt * .3;
      const sh = .85 + .15 * Math.sin(t * 2.1); hullM.emissiveIntensity *= sh; robeM.emissiveIntensity *= 1.15 - (sh - .85);
      for (let i = 0; i < 3; i++) tess[i].emissiveIntensity = .05 + night * (.35 + (i === 2 ? .7 : 1.2) * SAFE.wave(t, .4, i * 2.1) ** 2);   // the red stones glow softest
      for (const s of spirals) s.sw.rotation.x = t * s.sp;
      kiss.rotation.z = .02 * Math.sin(t * .8);
    },
  });
}






// ============================================================ 9. THE SCREAM (Munch)
function buildScream() {
  seedFrom('scream');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.8, frameW: 2.4, R: .78, axles: [3.5, -3.5], halfW: 1.55, glow: 0xff6a1a, hub: 0x3a8cff });
  const nm = [], sprites = [];
  const plankM = mat(0x8a4a22, { roughness: .85 });
  const deck = hull(g, rtex(fjordTex(), 1, 1), 3.2, 1.4, 11.2, -.4, 5.6, 1.4, plankM, nm, .02, .4);
  for (let i = 0; i < 18; i++) M(G.box, mat(0x3a1e0e), 3.2, .02, .03, 0, deck + .005, -5.9 + i * .62, g);
  for (const s of [-1, 1]) noSh(M(G.box, neon(0x3a8cff, 1), .07, .07, 11.1, s * 1.63, 1.08, -.4, g));
  // bridge railing along the deck
  const railM = mat(0x7a4a26, { roughness: .8 }), railN = neon(0xff7a1a, 1.1);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) M(G.cylLo, railM, .05, 1.0, .05, s * 1.52, deck + .5, -5.8 + i * 1.22, g);
    M(G.box, railM, .07, .07, 9.9, s * 1.52, deck + .5, -.9, g); noSh(M(G.box, railN, .08, .08, 9.9, s * 1.52, deck + 1.0, -.9, g));
    for (let i = 0; i < 8; i++) { const z0 = -5.8 + i * 1.22; M(tube([[s * 1.52, deck + .05, z0], [s * 1.52, deck + .95, z0 + 1.22]], .025, 1, 3), railM, 1, 1, 1, 0, 0, 0, g); }
  }
  // the swirling sky panel (two-sided, rippling)
  const skyM = texMat(screamSkyTex(), { side: THREE.DoubleSide, roughness: .8 }); nm.push([skyM, .05, .8]);
  const SL = 4.6, SH = 5.0, sgeo = new THREE.PlaneGeometry(SL, SH, 20, 8); sgeo.rotateY(PI / 2);
  const spos = sgeo.attributes.position, base = Float32Array.from(spos.array);
  for (let i = 0; i < spos.count; i++) { const y = base[i * 3 + 1], z = base[i * 3 + 2], v = (y + SH / 2) / SH; base[i * 3 + 1] = -SH / 2 + v * (SH + v * (.45 * Math.sin(z * 2.2) + .25 * Math.sin(z * 3.7 + 1))); }
  spos.array.set(base); sgeo.computeVertexNormals();
  const SZ = -3.2, sky = keep(noSh(M(sgeo, skyM, 1, 1, 1, 0, deck + SH / 2, SZ, g)));
  M(G.box, mat(0x2a1a10), .12, .3, SL, 0, deck + .15, SZ, g);
  for (const z of [SZ - SL / 2 - .05, SZ + SL / 2 + .05]) noSh(M(G.box, neon(0xffc23a, 1), .08, SH * .95, .08, 0, deck + SH * .47, z, g));
  const ssp = glowSprite(0xff7a2a, 7); ssp.position.set(0, deck + 3.2, SZ); g.add(ssp); sprites.push([ssp, .3]);
  // the wailing figure
  const fig = grp(g, 0, deck, 1.5), navy = mat(0x1a2238, { roughness: .8 }); fig.scale.setScalar(1.12);
  M(taperTube([[0, 0, 0], [.3, 1.0, -.1], [-.25, 2.1, 0], [.1, 3.0, .1], [0, 3.6, .05]], (t) => .22 + .5 * Math.pow(1 - t, 1.5), 16, 8), navy, 1, 1, 1, 0, 0, 0, fig);
  M(G.sphLo, navy, .52, .24, .32, 0, 3.32, .05, fig);
  const hg = new THREE.SphereGeometry(1, 18, 14), hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), k = y < 0 ? 1 + .45 * y : 1 + .08 * y; hp.setXYZ(i, x * k * .62, y * .9, z * k * .58); }
  hg.computeVertexNormals();
  const faceM = texMat(screamFaceTex(), { roughness: .7 }); nm.push([faceM, .02, .7]);
  const head = grp(fig, 0, 4.35, .08); head.scale.setScalar(.85);
  M(hg, faceM, 1, 1, 1, 0, 0, 0, head);
  const skinM = mat(0xd9cf96, { roughness: .7 });
  for (const s of [-1, 1]) {
    const hand = M(G.sphLo, skinM, .14, .36, .2, s * .58, -.18, .14, head); hand.rotation.z = s * .2;
    M(taperTube([[s * .45, 3.35, 0], [s * .95, 2.8, .25], [s * .62, 4.0, .25]], lin(.13, .09), 10, 5), navy, 1, 1, 1, 0, 0, 0, fig);
  }
  const fsp = glowSprite(0xfff0b0, 2.6); fsp.position.set(0, 4.3, .5); fig.add(fsp); sprites.push([fsp, .35]);
  return finishCar('scream', g, {
    deck, seat: [0, deck, 3.9], dancers: [[-.85, deck, -1.8], [.85, deck, -3.4], [-.75, deck, .0], [.85, deck, 2.9]],
    poofers: [[-1.2, deck, -5.6], [1.2, deck, -5.6]], spotColor: 0xff8a3a, nightMats: nm, sprites, wheels, Rw, glowM, len: 11.4, height: 8.2,
    update(dt, t, ctx, night, sp) {
      fig.rotation.z = .07 * Math.sin(t * .8); fig.rotation.y = 1.25 * Math.sin(t * .33);
      head.rotation.z = -.1 * Math.sin(t * .8 + .5); head.position.y = 4.35 + .04 * Math.sin(t * 2.5);
      const a = .22 + Math.min(.15, sp * .02);
      for (let i = 0; i < spos.count; i++) { const y = base[i * 3 + 1], z = base[i * 3 + 2], v = (y + SH / 2) / SH; spos.array[i * 3] = a * v * Math.sin(z * 1.6 - t * 1.8) + .08 * Math.sin(y * 1.3 + t); }
      spos.needsUpdate = true; sky.geometry.computeBoundingSphere();
    },
  });
}



// ============================================================ 12. POINTILLIST PARASOL (Seurat)
function buildSeurat() {
  seedFrom('seurat');
  const { g, wheels, Rw, glowM } = chassis({ len: 10, frameW: 2.4, R: .8, axles: [3.6, -3.6], halfW: 1.6, glow: 0x9fd8ff, hub: 0xffd27a });
  const nm = [], sprites = [], spark = sparkleTex(), sparks = [];
  const dotM = (tex, rx, ry, o) => { const sp = rtex(spark, rx, ry); const m = new THREE.MeshStandardMaterial(Object.assign({ map: rtex(tex, rx, ry), emissiveMap: sp, emissive: 0xffffff, emissiveIntensity: 0, roughness: .8 }, o || {})); nm.push([m, 0, 1.0]); sparks.push(sp); return m; };
  const rivM = new THREE.MeshStandardMaterial({ map: rtex(riverTex(), 1, 1), emissiveMap: rtex(spark, 1, 1), emissive: 0xffffff, emissiveIntensity: 0, roughness: .6 }); nm.push([rivM, 0, 1.0]); sparks.push(rivM.emissiveMap);
  M(boxGeoUV(3.4, 1.25, 11.6, 1.6, 1.6), rivM, 1, 1, 1, 0, 1.68, -.4, g);
  const grassM = dotM(grassTex(), 3, 10);
  M(G.box, grassM, 3.5, .12, 11.7, 0, 2.36, -.4, g);
  const deck = 2.42;
  // pointillist bulbs along the deck edges
  const bulb = [neon(0xfff2c8, 1.3), neon(0xff9ad0, 1.3), neon(0x9fd8ff, 1.3)];
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) noSh(M(G.oct, bulb[i % 3], .07, .07, .07, s * 1.76, deck - .02, -6.1 + i * .5, g));
  for (let i = 0; i < 7; i++) for (const z of [-6.25, 5.45]) noSh(M(G.oct, bulb[i % 3], .07, .07, .07, -1.5 + i * .5, deck - .02, z, g));
  for (const s of [-1, 1]) noSh(M(G.box, neon(0x6fa8ff, .9), .07, .07, 11.4, s * 1.73, 1.07, -.4, g));
  const skin = mat(0xe8c8a8, { roughness: .7 }), dress = dotM(dressTex(), 2, 2), coat = dotM(coatTex(), 2, 2), black = mat(0x111114, { roughness: .5 });
  const pA = dotM(parA(), 3, 1, { side: THREE.DoubleSide }), pB = dotM(parB(), 3, 1, { side: THREE.DoubleSide });
  const lady = (x, z, ry, pm, s) => {
    const L = grp(g, x, deck, z); L.rotation.y = ry; L.scale.setScalar(s);
    const sk = new THREE.LatheGeometry([[0, 0], [.46, 0], [.44, .25], [.38, .6], [.3, .85], [.18, .98], [.12, 1.02]].map(p => new THREE.Vector2(p[0], p[1])), 16), sp2 = sk.attributes.position;
    for (let i = 0; i < sp2.count; i++) { const z2 = sp2.getZ(i), y = sp2.getY(i); if (z2 < 0) sp2.setZ(i, z2 * (1 + 1.1 * Math.exp(-Math.pow((y - .78) / .2, 2)))); }
    sk.computeVertexNormals(); M(sk, dress, 1, 1, 1, 0, 0, 0, L);
    M(G.cylLo, dress, .12, .36, .1, 0, 1.18, 0, L); M(G.sphLo, dress, .15, .15, .14, 0, 1.33, .04, L);
    M(G.sphLo, skin, .1, .12, .1, 0, 1.6, .01, L); M(G.sphLo, black, .09, .07, .09, 0, 1.66, -.06, L);
    M(new THREE.CylinderGeometry(.13, .15, .07, 10), black, 1, 1, 1, 0, 1.72, 0, L); M(G.knob, mat(0xc8402e), .05, .09, .05, .06, 1.79, -.04, L);
    M(taperTube([[.13, 1.38, 0], [.22, 1.2, .1], [.12, 1.12, .2]], lin(.05, .04), 6, 4), dress, 1, 1, 1, 0, 0, 0, L);
    const par = grp(L, .14, 1.12, .2); par.rotation.z = -.15;
    M(G.cylLo, black, .015, 1.2, .015, 0, .6, 0, par); M(new THREE.ConeGeometry(.75, .3, 12, 1, true), pm, 1, 1, 1, 0, 1.25, 0, par);
    return L;
  };
  // the couple (lady with bustle + top-hatted gentleman) and the little monkey
  lady(-.6, -3.7, 0, pA, 1.55);
  const gent = grp(g, .65, deck, -3.5); gent.scale.setScalar(1.55);
  for (const s of [-1, 1]) M(G.cylLo, black, .08, .85, .08, s * .1, .43, 0, gent);
  M(new THREE.LatheGeometry([[.0, .75], [.26, .72], [.24, 1.1], [.22, 1.4], [.1, 1.48], [0, 1.5]].map(p => new THREE.Vector2(p[0], p[1])), 12), coat, 1, 1, 1, 0, 0, 0, gent);
  M(G.sphLo, skin, .1, .12, .1, 0, 1.62, 0, gent); M(G.cylLo, black, .1, .32, .1, 0, 1.86, 0, gent); M(new THREE.CylinderGeometry(.18, .18, .02, 12), black, 1, 1, 1, 0, 1.71, 0, gent);
  M(taperTube([[.22, 1.38, 0], [.3, 1.0, .12], [.28, .9, .22]], lin(.06, .05), 6, 4), coat, 1, 1, 1, 0, 0, 0, gent);
  M(G.cylLo, mat(0x5a3a1a), .015, 1.0, .015, .32, .45, .28, gent).rotation.x = .12;
  const mky = grp(g, -1.3, deck, -2.4); mky.scale.setScalar(1.5); M(G.sphLo, black, .12, .18, .12, 0, .3, 0, mky); M(G.sphLo, black, .1, .1, .1, 0, .54, .04, mky); M(tube([[0, .2, -.1], [0, .1, -.35], [0, .35, -.45]], .025, 6, 3), black, 1, 1, 1, 0, 0, 0, mky);
  lady(1.05, 2.6, -.2, pB, 1.45);
  // big festival parasols over the deck
  const pars = [];
  for (const [x, z, pm, lean] of [[-1.4, 1.0, pA, .2], [1.4, -1.3, pB, -.2]]) {
    const p = grp(g, x, deck, z); p.rotation.z = lean;
    M(G.cylLo, mat(0x3a2a1a), .05, 3.9, .05, 0, 1.95, 0, p);
    const can = grp(p, 0, 3.75, 0); M(new THREE.ConeGeometry(2.0, .7, 16, 1, true), pm, 1, 1, 1, 0, 0, 0, can);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; noSh(M(G.oct, bulb[i % 3], .08, .08, .08, Math.sin(a) * 2.0, -.36, Math.cos(a) * 2.0, can)); }
    noSh(M(G.sphLo, neon(0xfff2c8, 1.2), .1, .1, .1, 0, .4, 0, can));
    pars.push({ can, sp: x > 0 ? .25 : -.2 });
  }
  // dotted tree at the stern
  const tree = grp(g, -.6, deck, -5.5), trM = dotM(treeTex(), 2, 2);
  M(taperTube([[0, 0, 0], [.1, 1.4, 0], [.0, 2.8, .05]], lin(.22, .14), 6, 6), mat(0x3a2a1e, { roughness: .9 }), 1, 1, 1, 0, 0, 0, tree);
  M(G.sph, trM, 1.5, 1.7, 1.3, 0, 3.8, 0, tree); M(G.sph, trM, 1.0, 1.1, .9, .9, 3.0, .2, tree);
  return finishCar('seurat', g, {
    deck, seat: [0, deck, 4.4], dancers: [[-.5, deck, 1.8], [.55, deck, .5], [-.45, deck, -.8], [.3, deck, -1.9]],
    poofers: [[1.3, deck, -5.9], [-1.4, deck, -6.0]], spotColor: 0xffe0b0, nightMats: nm, sprites, wheels, Rw, glowM, len: 12.2, height: 8.0,
    update(dt, t) {
      for (let i = 0; i < sparks.length; i++) { sparks[i].offset.set((t * .013 * (i % 2 ? 1 : -1)) % 1, (t * .009) % 1); }
      for (const p of pars) p.can.rotation.y = t * p.sp;
      mky.rotation.y = .4 * Math.sin(t * .9); tree.rotation.z = .02 * Math.sin(t * .7);
    },
  });
}

// ============================================================ 2. MARIGOLD GARDEN (an altar to whatever you miss, with free seating for hummingbirds)
const CHC = [0xff7ab0, 0x7fd8e8, 0xffd86a, 0xa8e08a, 0xc8a0f0, 0xf4f0e4];
function buildMarigold() {
  seedFrom('marigold');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .78, axles: [3.4, -3.4], halfW: 1.55, glow: 0xff9a2a, hub: 0xffd23f, paint: 0xc8482c });
  const deck = 2.45, nm = [], org = [0xff8c1a, 0xffb020, 0xf26a12, 0xffc848].map(CL), leaf = [0x3f8a4a, 0x5aa858, 0x2f6f48].map(CL), clay = WD(0xc8683c), clayD = WD(0x9c4a2c), wood = WD(0x7a4630), brass = BRASS();
  const F = [ruffle(1, 9, 1), ruffle(1, 11, 2.4), ruffle(1, 8, 4)], flower = (p, x, y, z, r, i, rx = 0, rz = 0) => put(F[i % 3], org[i % 4], p, x, y, z, rx, i * 1.3, rz).scale.set(r, r, r);
  // body: a woven basket, wider at the rim, heaped so full it spills
  const sect = v => ({ y: 1.72, w: 1.6 + .12 * Math.sin(v * PI), h: .66, k: .45 }), wk = [0xd8a058, 0xc08a48, 0xe4b670].map(WD);
  put(skin(barrelFn(v => { const s = sect(v); s.w -= .06; s.h -= .05; return s; }, -5.6, 5.0), 20, 3), WD(0x8a5a30), g);
  for (const [geo, i, j] of tiles(barrelFn(sect, -5.6, 5.0), 24, 22, { gap: .05, lift: .045, puff: .05, seg: 2, stagger: true, skip: (i) => { const a = -PI / 2 + (i + .5) / 24 * TAU; return Math.sin(a) > .75 || Math.sin(a) < -.75; } })) put(geo, wk[(i + j) % 3], g);
  put(rbox(3.3, .16, 10.7, .07), WD(0xb87444), g, 0, deck - .08, -.3); for (let i = 0; i < 20; i++) put(rbox(3.0, .04, .46, .015), WD(i % 2 ? 0xd08a54 : 0xc27c48), g, 0, deck - .01, -5.3 + i * .53);
  const rimP = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU; rimP.push(V(Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), .35) * 1.72, deck + .03 + .04 * Math.sin(a * 30), -.3 + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .35) * 5.4)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimP), 90, .1, 6), wk[2], g);
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const z = -5.3 + i * .63 + R(-.1, .1); flower(g, s * (1.72 + R(0, .12)), deck + R(-.02, .14), z, R(.22, .36), i + (s > 0 ? 2 : 0), .2, -s * .6); if (i % 2) put(slab(curvy([[0, .1], [.16, -.25], [0, -.75], [-.16, -.25]], 14), .05, .02), leaf[i % 3], g, s * 1.86, deck - .1, z + .3, 0, s * PI / 2, .25 * (i % 3 - 1)); }
  // the altar: painted steps, candles, clay pots, one lost flip-flop
  const steps = [0xe85a7a, 0x3fb0b8, 0xffc23a, 0x7a5ab8]; for (let k = 0; k < 4; k++) { const w = 3.0 - k * .52, z = -2.4 - k * .62, y = deck + k * .55; put(rbox(w, .6, 3.2 - k * .62, .08), PT(steps[k]), g, 0, y + .28, z - (3.2 - k * .62) / 2 + .55); for (let i = 0; i < 7; i++) put(slab(ell(.09, .09, 10), .05, .015), WD(0xfff0d8), g, (i - 3) * w * .14, y + .28, z + .56);
    for (let i = -2; i <= 2; i++) { const x = i * w * .21; if ((i + k) % 2 === 0) { const h = R(.22, .42); put(G.cyl, CL(0xfff2da), g, x, y + .58 + h / 2, z + .3).scale.set(.09, h, .09); quiet(put(G.sph, neon(0xffb84a, 1.7), g, x, y + .66 + h, z + .3)).scale.set(.05, .11, .05); } else if (k < 3) { put(lathe([[0, 0], [.14, 0], [.22, .14], [.17, .28], [.2, .34], [.16, .33]], 14), i % 2 ? clay : PT(steps[(k + 2) % 4]), g, x, y + .57, z + .28); flower(g, x, y + 1.0, z + .28, .17, i + k + 4); } } }
  { const f = grp(g, .95, deck + 1.72, -3.2); f.rotation.y = .5; put(slab(curvy([[-.12, -.3], [.12, -.3], [.16, .15], [0, .33], [-.16, .15]], 16), .07, .025), PT(0x46c8ff), f, 0, 0, 0, -PI / 2 + .3); put(new THREE.TorusGeometry(.13, .025, 5, 12, PI), PT(0xffd23f), f, 0, .06, -.05); }
  // the arch: marigolds shoulder to shoulder, with lamps in the gaps
  const arch = t => { const a = (t - .5) * PI * 1.12; return V(Math.sin(a) * 1.75, deck + 2.35 + Math.cos(a) * 2.45, -4.6); };
  { const pts = []; for (let i = 0; i <= 20; i++) pts.push(arch(i / 20)); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .2, 7), leaf[2], g); for (let i = 0; i < 40; i++) { const p = arch((i + .5) / 40), s = i % 2 ? 1 : -1; flower(g, p.x + R(-.06, .06), p.y, p.z + s * .17, R(.26, .38), i, s > 0 ? 1.1 : -1.1, R(-.4, .4)); if (i % 5 === 2) lampBall(g, 0xffc060, .13, p.x * 1.13, p.y + .12, p.z + .3, 1.4); } }
  { const sun = grp(g, 0, deck + 5.05, -4.6); put(ruffle(.62, 14, 1, 40, 12), org[1], sun, 0, 0, .1, PI / 2); quiet(put(G.sph, neon(0xffd86a, 1.2), sun, 0, 0, .55)).scale.set(.24, .24, .14); }
  // posts and paper bunting, cut with birds and stars (never the same bird twice)
  const pap = [], hues = [0xff5a9a, 0x2fc0c8, 0xffc02a, 0x8a5ad0, 0x4fc070, 0xff7a3a];
  for (const s of [-1, 1]) for (const z of [4.75, 1.0]) { put(G.cyl, wood, g, s * 1.5, deck + 1.65, z).scale.set(.08, 3.3, .08); flower(g, s * 1.5, deck + 3.32, z, .26, z > 2 ? 1 : 2); put(hornTube([[s * 1.5 + .1, deck, z], [s * 1.5 - .1, deck + 1.1, z + .1], [s * 1.5 + .1, deck + 2.2, z - .05], [s * 1.5, deck + 3.1, z]], .035, 14, 5), leaf[1], g); }
  const lines = [[[-1.5, deck + 3.2, 4.75], [1.5, deck + 3.2, 4.75]], [[-1.5, deck + 3.2, 1.0], [1.5, deck + 3.2, 1.0]], [[-1.5, deck + 3.2, 4.75], [-1.5, deck + 3.2, 1.0]], [[1.5, deck + 3.2, 4.75], [1.5, deck + 3.2, 1.0]], [[-1.5, deck + 3.2, 1.0], [-1.6, deck + 3.4, -4.5]], [[1.5, deck + 3.2, 1.0], [1.6, deck + 3.4, -4.5]]];
  lines.forEach(([a, b], li) => { const n = li > 3 ? 7 : li > 1 ? 5 : 4, q = garland(a, b, .28, n), ry = li > 1 ? PI / 2 : 0; put(q.wire, wood, g); q.bulbs.forEach((v, i) => { const p = grp(g, v.x, v.y - .03, v.z); p.rotation.y = ry; const S = .3, hole = (i + li) % 2 ? star(5, .13, .055).map(c => [c[0], c[1] - .3]) : [[-.16, -.3], [-.03, -.27], [.02, -.17], [.08, -.27], [.2, -.24], [.08, -.36], [.02, -.44], [-.03, -.35]]; const out = [[-S, 0], [S, 0]]; for (let k = 0; k < 6; k++) { out.push([S - k * .1, -.62], [S - .05 - k * .1, -.54]); } out.push([-S, -.62]); const geo = slab(out, .025, .004, 1, [hole]); put(geo, mat(hues[(i + li * 2) % 6], { roughness: .9 }), p); if (i % 3 === 1) lampBall(p, 0xffd27a, .07, S + .04, -.02, 0, 1.3); pap.push(p); p.userData.ph = li + i * .7; }); });
  // hummingbirds: three regulars and a pilot
  const birds = [[0xff5a7a, 0x2fc09a], [0x46b8ff, 0x2f8fd0], [0xffc23a, 0x8a5ad0]].map(([c, d], i) => { const b = grp(g), body = PT(d); put(puffy(.2, .02, i, 12, 9), body, b).scale.set(.8, .85, 1.5); put(G.sph, body, b, 0, .14, .28).scale.setScalar(.14); put(G.sph, PT(c), b, 0, .03, .26).scale.set(.12, .1, .12); put(hornTube([[0, .15, .38], [0, .13, .82]], [.025, .008], 4, 5), WD(0x2a2430), b); put(slab([[-.05, 0], [.05, 0], [.16, -.42], [0, -.3], [-.16, -.42]], .04, .012), PT(c), b, 0, -.02, -.24, 1.9); for (const s of [-1, 1]) put(G.knob, WD(0x1a1620), b, s * .11, .17, .33).scale.setScalar(.035);
    if (i === 2) { for (const s of [-1, 1]) { put(new THREE.TorusGeometry(.055, .018, 5, 12), wood, b, s * .1, .18, .36, 0, s * .8); } put(new THREE.TorusGeometry(.14, .018, 5, 16).rotateX(PI / 2), wood, b, 0, .18, .28); }
    const wings = [-1, 1].map(s => { const w = grp(b, s * .1, .08, 0); put(slab(curvy([[0, .05], [.35, .16], [.62, .05], [.35, -.1], [0, -.06]], 14), .025, .008), PT(c), w, 0, 0, 0, PI / 2, 0, s > 0 ? 0 : PI); return { w, s }; }); return { b, wings, ph: i * 2.1 }; });
  return finishCar('kahlo', g, {
    deck, seat: [0, deck, 4.0], dancers: [[-.55, deck, 2.3], [.65, deck, 1.1], [-.5, deck, -.5], [.35, deck, -.4]],
    poofers: [[-1.2, deck, -5.3], [1.2, deck, -5.3]], spotColor: 0xffa040, nightMats: nm, wheels, Rw, glowM, len: 11.2, height: 7.5, lights: [[0, deck + 2.2, -3.2, 0xffa040, 3], [2.8, 1.2, 1, 0xff9a2a, 2], [-2.8, 1.2, 1, 0xff9a2a, 2]],
    update(dt, t) { for (const { b, wings, ph } of birds) { const u = t * .55 + ph, hov = Math.sin(u * 2.3) * .12; b.position.set(Math.sin(u) * 1.95, deck + 2.6 + Math.sin(u * 1.7) * .9 + hov, -1.4 + Math.cos(u * .8) * 2.9); b.rotation.set(-.25, Math.atan2(Math.cos(u) * 1.95, -Math.sin(u * .8) * 2.3), 0); for (const { w, s } of wings) w.rotation.z = s * Math.sin(t * 34 + ph) * .85; } },
  });
}

// ============================================================ 4. PIXEL QUILT (a beat you can sit on: every pad lights when its note comes round)
const SEQ_BPM = 122;
function buildPixelQuilt() {
  seedFrom('pixelquilt');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .78, axles: [3.4, -3.6], halfW: 1.55, glow: 0xff7ab8, hub: 0x7fe8d0, paint: 0x4a2f5e });
  const deck = 2.82, nm = [], plum = CL(0x3a2448), cream = PT(0xffeed8), chrome = CHROME(), pads = [0xff7a6a, 0xffb27a, 0xffe08a, 0x9ae8c0, 0x6ad0d8, 0xb09af0, 0xff9ad0];
  // the pads read their light from a tiny picture, 16 steps by 8 rows: one row per sound
  const NX = 16, NY = 8, on = new Uint8Array(NX * NY), lev = new Float32Array(NX * NY), data = new Uint8Array(NX * NY * 4), r = srnd(77), base = pads.map(c => new THREE.Color(c));
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) on[y * NX + x] = y === 0 ? +(x % 4 === 0) : y === 1 ? +(x % 8 === 4) : y === 2 ? +(x % 2 === 1) : +(r() < .26);
  const T = new THREE.DataTexture(data, NX, NY); T.colorSpace = THREE.SRGBColorSpace; T.magFilter = T.minFilter = THREE.NearestFilter; T.needsUpdate = true;
  const padM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissiveMap: T, emissive: 0xffffff, emissiveIntensity: .5 }), parts = [];
  const quilt = (fn, nu, nv, o, cell) => { for (const [geo, i, j] of tiles(fn, nu, nv, Object.assign({ gap: .07, lift: .07, puff: .1, seg: 3 }, o))) { const [cx, cy] = cell(i, j), n = geo.attributes.position.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3), c = base[(cy + (cx >> 2) * 3) % 7]; for (let k = 0; k < n; k++) { uv[k * 2] = (cx + .5) / NX; uv[k * 2 + 1] = (cy + .5) / NY; col.set([c.r, c.g, c.b], k * 3); } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push([geo]); } };
  const sect = v => ({ y: 1.92, w: 1.62, h: .92, k: .42 }), bodyF = barrelFn(sect, -5.3, 4.9); put(skin(barrelFn(v => ({ y: 1.92, w: 1.6, h: .88, k: .42 }), -5.35, 4.95), 24, 2), plum, g);
  quilt(bodyF, 20, 16, { skip: i => { const a = Math.sin(-PI / 2 + (i + .5) / 20 * TAU); return a > .8 || a < -.8; } }, (i, j) => [j, Math.floor((i % 10) * .8) % NY]);
  // the front: a drum machine's face. Two knobs for eyes and a fader for a mouth
  put(rbox(3.2, 1.7, .5, .2), cream, g, 0, 1.95, 5.05); const knobs = [-1, 1].map(s => { const k = grp(g, s * .85, 2.3, 5.3); put(new THREE.CylinderGeometry(.42, .5, .3, 20).rotateX(PI / 2), PT(0x3a2448), k, 0, 0, .1); put(new THREE.TorusGeometry(.56, .05, 6, 26), chrome, g, s * .85, 2.3, 5.32); quiet(put(rbox(.1, .36, .06, .025), neon(0xffe08a, 1.5), k, 0, .17, .27)); for (let i = 0; i < 7; i++) { const a = -2.2 + i * .73; lampBall(g, 0xff9ad0, .045, s * .85 + Math.sin(a) * .7, 2.3 + Math.cos(a) * .7, 5.32, 1.2); } return { k, s }; });
  put(hornTube([[-.95, 1.62, 5.33], [-.4, 1.4, 5.36], [.4, 1.4, 5.36], [.95, 1.62, 5.33]], .07, 14, 7), PT(0x3a2448), g); const fader = grp(g, 0, 1.4, 5.42); put(rbox(.3, .42, .2, .08), PT(0xff7a6a), fader); put(rbox(.3, .05, .22, .02), cream, fader);
  // deck and rail of rounded keys
  put(rbox(3.3, .16, 10.0, .07), PT(0x5a3a6e), g, 0, deck - .08, -.2); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) put(rbox(.94, .05, .98, .06), (i + j) % 2 ? CL(0x8a6aa8) : CL(0x745694), g, -1.02 + j * 1.02, deck - .01, 4.2 - i * 1.05);
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) put(rbox(.2, .5 + .16 * Math.sin(i * 1.1) + .1 * (i % 2), .46, .09), PT(pads[(i * 3 + (s > 0 ? 2 : 0)) % 7]), g, s * 1.58, deck + .26, 4.4 - i * .56);
  // the tower at the stern: a stack of three speaker-boxes, not quite straight, one padded face each way
  let y = deck; [[2.7, 1.5, 1.3, .03], [2.45, 1.35, 1.2, -.05], [2.1, 1.1, 1.0, .06]].forEach(([w, h, d, tilt], k) => { const b = grp(g, -.1 + k * .05, y + h / 2, -4.75); b.rotation.z = tilt; put(rbox(w, h, d, .16), PT([0x4a2f5e, 0x5f3f78, 0x7a5292][k]), b); b.updateMatrixWorld(true); const m = b.matrixWorld;
    for (const f of [1, -1]) quilt((u, v, o) => o.set((u - .5) * w * .92 * f, (v - .5) * h * .88, f * (d / 2 + .0)).applyMatrix4(m), 6, 3, { gap: .09, lift: .05, puff: .07 }, (i, j) => [(i + k * 5) % NX, (j + k * 2 + 1) % NY]); y += h - .02; });
  put(G.cyl, chrome, g, .5, 7.05, -4.0).scale.set(.06, 1.2, .06); put(G.sph, chrome, g, .5, 7.62, -4.0).scale.setScalar(.16);
  const ball = grp(g, -.35, y + .62, -4.75); { const fb = ballFn(.52, .52, .52, 0, 0, 0); for (const [geo, i, j] of tiles(fb, 12, 7, { gap: .05, lift: .02, puff: .01, seg: 1 })) put(geo, PT(pads[(i + j * 3) % 7]), ball); put(new THREE.SphereGeometry(.5, 12, 9), plum, ball); }
  const merged = mergeGeo(parts), qm = put(merged, padM, g); qm.castShadow = false;
  const lasers = makeLasers(4, [0xff9ad0, 0x7fe8d0], 80); lasers.position.set(.5, 7.6, -4.0);
  const paintSteps = (t, dt) => { const pos = t * SAFE.hz(SEQ_BPM / 60) % NX, st = Math.floor(pos), into = pos - st, k = Math.exp(-dt * 1.7), up = 1 - Math.exp(-dt * 12);   // one column a beat; a pad swells when its note comes round and fades slowly, nothing switches
    for (let y0 = 0; y0 < NY; y0++) for (let x = 0; x < NX; x++) { const i = y0 * NX + x; lev[i] = x === st && into < .5 ? Math.max(lev[i], lev[i] + (SAFE.amount(on[i] ? 1 : .22) - lev[i]) * up) : lev[i] * k; const near = Math.max(0, 1 - Math.min((pos - x + NX) % NX, (x - pos + NX) % NX) / 3) * .1, v = (.2 + near + lev[i] * .8), c = base[(y0 + (x >> 2) * 3) % 7], q = i * 4; data[q] = Math.min(255, Math.sqrt(c.r) * 255 * v); data[q + 1] = Math.min(255, Math.sqrt(c.g) * 255 * v); data[q + 2] = Math.min(255, Math.sqrt(c.b) * 255 * v); data[q + 3] = 255; } T.needsUpdate = true; };
  let acc = 1;
  return finishCar('mondrian', g, {
    deck, seat: [0, deck, 3.4], dancers: [[-.7, deck, 1.9], [.7, deck, .8], [-.6, deck, -.7], [.6, deck, -2.3]],
    poofers: [[-1.2, deck, -3.75], [1.2, deck, -3.75]], spotColor: 0xff9ac8, nightMats: [[padM, .5, 2.1]], wheels, Rw, glowM, lasers, len: 11.0, height: 7.6, lights: [[2.7, 1.6, 0, 0xff9ad0, 3], [-2.7, 1.6, 0, 0x7fe8d0, 3], [0, 3.2, 6.6, 0xffb27a, 3]],
    update(dt, t) { acc += dt; if (acc > 1 / 30) { paintSteps(t, acc); acc = 0; } for (const { k, s } of knobs) k.rotation.z = s * .9 * Math.sin(t * .5 + s); fader.position.x = .7 * Math.sin(t * .8); ball.rotation.y = t * .4; },
  });
}

// ============================================================ 5. THE SCORE (five lines of music that got off the page. Please sit on the notes)
function buildScore() {
  seedFrom('score');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .78, axles: [3.4, -3.4], halfW: 1.55, glow: 0xffc070, hub: 0x9ad8ff, paint: 0x6a3218 });
  const deck = 2.45, nm = [], varnish = mat(0xa8501f, { roughness: .24 }), spruce = mat(0xe0a35a, { roughness: .3 }), ebony = mat(0x231a1c, { roughness: .25 }), ivory = PT(0xfff2da), brass = BRASS();
  // the body is a cello lying on its back: waisted, bound in ivory, with two lit sound holes
  const wid = z => { const u = (z + 5.4) / 10.6; return 1.72 - .42 * Math.exp(-(((u - .52) / .1) ** 2)) + .12 * Math.sin(u * PI) - Math.pow(Math.max(0, u - .86) / .14, 2) * .75 - Math.pow(Math.max(0, .1 - u) / .1, 2) * .6; };
  const out = []; for (let i = 0; i <= 40; i++) { const z = -5.4 + i / 40 * 10.6; out.push([wid(z), z]); } const poly = [...out, ...out.slice().reverse().map(([x, z]) => [-x, z])];
  put(slab(poly, 1.25, .16, 3), varnish, g, 0, 1.72, 0, PI / 2, 0, 0).scale.y = 1; put(slab(poly.map(([x, z]) => [x * .985, z * .995]), .12, .05), spruce, g, 0, deck - .06, 0, PI / 2);
  for (const y of [1.12, 2.34]) { const pts = poly.map(([x, z]) => V(x * 1.01, y, z)); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, .065, 6, true), ivory, g); }
  for (const s of [-1, 1]) { const f = [[.0, 1.0], [.28, .9], [.2, .55], [.02, .1], [-.08, -.45], [-.25, -.85], [-.02, -1.0]].map(([a, b]) => V(0, a * .5, b * 1.15)); const p = grp(g, s * 1.79, 1.75, -2.3); quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(f), 24, .08, 6), neon(0xffb35a, 1.2), p)); lampBall(p, 0xffb35a, .15, 0, .42, 1.12, 1.2); lampBall(p, 0xffb35a, .15, 0, -.44, -1.12, 1.2);
    const p2 = grp(g, s * 1.74, 1.72, 2.6); [0, 1, 2, 3].forEach(i => put(new THREE.SphereGeometry(.09, 9, 7), ivory, p2, 0, -.3 + i * .2, 0)); }
  // the neck of the cello is the driver's console: scroll at the prow with four pegs
  put(hornTube([[0, 2.2, 4.9], [0, 2.7, 5.35], [0, 3.35, 5.5], [0, 3.75, 5.25], [0, 3.72, 4.98], [0, 3.5, 4.98], [0, 3.46, 5.16]], t => .3 - .12 * t, 26, 12), varnish, g); for (const s of [-1, 1]) for (const y of [2.75, 3.1]) { put(G.cyl, ebony, g, s * .42, y, 5.42, 0, 0, PI / 2).scale.set(.06, .5, .06); put(puffy(.15, 0, 1, 10, 8), ebony, g, s * .72, y, 5.42).scale.set(1, .8, .5); }
  // ebony deck runners like a fingerboard, ivory inlay dots
  for (const x of [-.95, 0, .95]) put(rbox(.72, .05, 9.4, .02), WD(x ? 0xc88848 : 0xb87438), g, x, deck - .005, -.3); for (let i = 0; i < 6; i++) put(new THREE.CylinderGeometry(.1, .1, .03, 14), ivory, g, 0, deck + .025, 3.2 - i * 1.3);
  // the staff: five brass lines leave the tail, climb, and curl over everybody's heads
  const path = u => { const a = u * 1.0; return V(-1.3 + 2.0 * Math.sin(a * PI * 1.55) * (1 - .25 * a), deck + .7 + 6.0 * Math.sin(Math.min(1, a * 1.25) * PI / 2) - 1.9 * Math.pow(Math.max(0, a - .55) / .45, 1.6), -5.0 + 9.4 * a - 1.2 * Math.sin(a * PI)); };
  const up = u => V(.55 * Math.sin(u * 5 + .5), 1, .25 * Math.cos(u * 4)).normalize(), ends = [];
  for (let k = 0; k < 5; k++) { const pts = []; for (let i = 0; i <= 44; i++) { const u = i / 44; pts.push(path(u).addScaledVector(up(u), (k - 2) * (.34 - .06 * u))); } const e = pts[44], b = pts[43], dir = e.clone().sub(b).normalize(); for (let q = 1; q <= 9; q++) { const a = q / 9 * PI * (1.0 + k * .12), rr = .28 + k * .05; pts.push(e.clone().addScaledVector(dir, Math.sin(a) * rr).add(V(0, -(1 - Math.cos(a)) * rr, 0))); } ends.push(pts); quiet(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, k === 2 ? .062 : .05, 6), k === 2 ? neon(0xffe0a0, 1.2) : brass, g)); }
  for (const u of [.02, .3, .62]) { const p = path(u), f = V(p.x * .7, deck, p.z); put(hornTube([f, V(p.x * .95, (deck + p.y) / 2, p.z - .15), p.clone().addScaledVector(up(u), -.7)], [.1, .06], 10, 7), ebony, g); }
  for (const u of [.0, .36, .72]) { const a = path(u).addScaledVector(up(u), -.72), b = path(u).addScaledVector(up(u), .72), o = put(G.cyl, brass, g); placeSegK(o, a, b, .055); }
  // a clef of our own: a snail, because it is slow and it curls
  { const p = grp(g, 0, 0, 0); const c = path(.1); p.position.copy(c); p.rotation.y = .9; const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 1.9, rr = .72 * (1 - i / 46); pts.push(V(Math.cos(a) * rr, Math.sin(a) * rr, .1)); } put(hornTube(pts, t => .13 - .07 * t, 50, 8), PT(0xff8a5a), p); put(hornTube([[.72, 0, .1], [.7, -.75, .1], [.2, -.95, .1], [-.75, -.98, .1]], [.15, .06], 14, 8), PT(0xf4c88a), p); for (const s of [0, 1]) { put(hornTube([[.6, -.65, .1], [1.0 + s * .22, -.35 - s * .1, .1]], .035, 4, 5), PT(0xf4c88a), p); lampBall(p, 0xfff0c0, .075, 1.02 + s * .22, -.32 - s * .1, .1, 1.3); } }
  // the notes: lamps with stems, bobbing on the lines; four low ones are stools; the last one has slipped off and is hanging on
  const hue = [0xff7a5a, 0xffc24a, 0x7ad0ff, 0xb08af0, 0x7fe0a8], notes = [];
  for (let i = 0; i < 11; i++) { const u = .16 + i * .074, line = [1, -1, 0, 2, -2, 1, 0, -1, 2, 0, -2][i], p = grp(g); p.position.copy(path(u).addScaledVector(up(u), line * .32)); const c = hue[i % 5]; quiet(put(new THREE.SphereGeometry(.27, 14, 10), neon(c, 1), p, 0, 0, 0, 0, 0, .4)).scale.set(1.22, .86, .9); put(G.cyl, ebony, p, .28, .62, 0).scale.set(.045, 1.2, .045); if (i % 3 !== 1) put(slab(curvy([[0, 0], [.3, -.16], [.42, -.52], [.3, -.38], [0, -.3]], 16), .07, .025), ebony, p, .29, 1.2, 0); else put(G.sph, ebony, p, 0, 0, .2).scale.set(.1, .1, .05); notes.push([p, p.position.y, u]); }
  for (const [x, z, i] of [[-1.05, 3.0, 0], [1.1, -.6, 1], [-1.1, -2.9, 2], [1.05, -3.6, 3]]) { const p = grp(g, x, deck, z); quiet(put(new THREE.SphereGeometry(.46, 18, 12), neon(hue[i + 1], .6), p, 0, .36, 0)).scale.set(1.12, .78, 1); put(G.cyl, ebony, p, -.42, 1.1, 0, 0, 0, .06).scale.set(.06, 1.7, .06); put(slab(curvy([[0, 0], [-.38, -.2], [-.5, -.68], [-.34, -.5], [0, -.4]], 16), .09, .035), ebony, p, -.47, 1.92, 0); }
  const last = grp(g); last.position.copy(ends[0][52]).add(V(0, -.12, 0)); { const q = grp(last); quiet(put(new THREE.SphereGeometry(.34, 16, 11), neon(0xff6a8a, 1), q, 0, -.95, 0)).scale.set(1.15, .88, .9); for (const s of [-1, 1]) { put(G.sph, ivory, q, s * .13, -.88, .27).scale.setScalar(.085); put(G.knob, ebony, q, s * .13, -.86, .34).scale.setScalar(.045); put(hornTube([[s * .3, -.8, .05], [s * .32, -.35, .05], [s * .08, .02, 0]], .04, 8, 5), ebony, q); } put(new THREE.TorusGeometry(.06, .02, 5, 10), ebony, q, 0, -1.05, .3); }
  const lasers = makeLasers(4, [0xffc070, 0x9ad8ff], 85); lasers.position.set(0, deck + 5.3, -1.2);
  return finishCar('kandinsky', g, {
    deck, seat: [0, deck, 4.1], dancers: [[-.5, deck, 2.4], [.55, deck, .8], [-.6, deck, -.6], [.55, deck, -1.9]],
    poofers: [[-1.3, deck, -5.4], [1.3, deck, -5.4]], spotColor: 0xffc890, nightMats: nm, wheels, Rw, glowM, lasers, len: 11.0, height: 9.8, lights: [[2.8, 1.4, 1, 0xffb35a, 3], [-2.8, 1.4, 1, 0xffb35a, 3], [0, 4.6, 6.6, 0xffc890, 2.5]],
    update(dt, t) { notes.forEach(([p, y, u]) => { p.position.y = y + .1 * Math.sin(t * 2.1 - u * 9); p.rotation.z = .12 * Math.sin(t * 2.1 - u * 9 + 1); }); last.rotation.z = .35 * Math.sin(t * 1.7); last.rotation.x = .12 * Math.sin(t * 1.1); },
  });
}
const mtx = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
function placeSegK(o, a, b, r) { const d = b.clone().sub(a), l = d.length(); o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(_UP, d.normalize()); o.scale.set(r, l, r); }

// ============================================================ 6. STICKER BOMB BUS (nine fruit companies, none of them real, all of them proud)
function stickerTex() {
  return TX.stickers || (TX.stickers = (() => {
    const W = 1536, H = 1536, [c, x] = cnv(W, H), S = 512; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const F = (px, w = 900) => `${w} ${px}px Rubik, sans-serif`, T = (s, px, y, col, out, mw = 420) => { x.font = F(px); const w = x.measureText(s).width; if (w > mw) x.font = F(px * mw / w); if (out) { x.strokeStyle = out; x.lineWidth = px * .22; x.strokeText(s, 0, y); } x.fillStyle = col; x.fillText(s, 0, y); };
    const blob = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); }, O = (cx, cy, r, col, ry = r) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, r, ry, 0, 0, TAU); x.fill(); };
    const rays = (n, a, b, r) => { for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? a : b; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, i / n * TAU, (i + 1) / n * TAU); x.fill(); } };
    const card = (i, bg, f) => { x.save(); x.translate((i % 3 + .5) * S, (Math.floor(i / 3) + .5) * S); x.beginPath(); x.rect(-S / 2, -S / 2, S, S); x.clip(); x.fillStyle = bg; x.fillRect(-S / 2, -S / 2, S, S); f(); x.restore(); };
    const leafy = (cx, cy, a, l, col) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -l * .35, l, 0); x.quadraticCurveTo(l * .5, l * .35, 0, 0); x.fill(); x.restore(); };
    card(0, '#ffd84a', () => { rays(24, '#ffe788', '#ffd02e', 400); O(0, 30, 118, '#fff6e0'); blob([[-90, -40], [-150, -150], [-60, -90]], '#fff6e0'); blob([[90, -40], [150, -150], [60, -90]], '#fff6e0'); O(0, 90, 66, '#ffc0a0', 48); for (const s of [-1, 1]) { O(s * 46, 10, 20, '#2a2430'); O(s * 20, 86, 8, '#a0503a'); leafy(s * 100, -10, s > 0 ? .5 : PI - .5, 80, '#fff6e0'); } O(0, 136, 40, '#ffe14a', 24); T('LUCKY GOAT', 74, -190, '#d8402a', '#fff6e0'); T('LEMONS', 60, 208, '#2f7f4a', '#fff6e0'); });
    card(1, '#24386e', () => { for (let i = 0; i < 40; i++) O(Math.sin(i * 7.1) * 240, Math.cos(i * 4.3) * 240, 2 + i % 3, '#ffeeb0'); O(0, 0, 150, '#7fd08a'); x.lineWidth = 12; x.strokeStyle = '#3f9a5a'; for (let i = -3; i <= 3; i++) { x.beginPath(); x.ellipse(0, 0, Math.abs(i) * 48 + 2, 150, 0, 0, TAU); x.stroke(); } O(60, -10, 116, '#ff8a6a'); O(60, -10, 98, '#ff6a5a'); for (let i = 0; i < 9; i++) O(60 + Math.sin(i * 2.4) * 60, -10 + Math.cos(i * 2.4) * 60, 6, '#3a2028', 9); T('MOON MELON', 76, -196, '#ffeeb0', '#101a3a'); T('picked on the dark side', 36, 200, '#ffeeb0'); });
    card(2, '#ff9ab8', () => { rays(18, '#ffb2c8', '#ff9ab8', 400); for (const [a, b] of [[-70, 60], [70, 78]]) { x.strokeStyle = '#3f8a4a'; x.lineWidth = 12; x.beginPath(); x.moveTo(a, b - 60); x.quadraticCurveTo(a * .5, -90, 20, -120); x.stroke(); O(a, b, 78, '#c8203a'); O(a - 24, b - 28, 16, '#ff8a9a'); for (const s of [-1, 1]) { O(a + s * 24, b - 4, 11, '#fff'); O(a + s * 24, b - 2, 5, '#2a1420'); } x.strokeStyle = '#2a1420'; x.lineWidth = 7; x.beginPath(); x.arc(a, b + 52, 22, PI * 1.15, PI * 1.85); x.stroke(); } leafy(20, -118, -.4, 110, '#4fa85a'); T('SOUR PAIR', 84, -192, '#fff', '#a01830'); T('cherries, not speaking', 36, 200, '#a01830'); });
    card(3, '#5a3a8a', () => { rays(20, '#6a4a9e', '#5a3a8a', 400); O(0, 26, 116, '#c82a6a', 126); blob([[-20, 140], [20, 140], [0, 220]], '#c82a6a'); for (let i = 0; i < 5; i++) leafy((i - 2) * 16, -88, -PI / 2 + (i - 2) * .34, 110, i % 2 ? '#5fb060' : '#3f8f50'); x.strokeStyle = '#ff7aa8'; x.lineWidth = 9; for (const q of [0, 1]) { x.beginPath(); x.arc(0, 26, 90 - q * 40, .4, 2.2); x.stroke(); } O(-34, 0, 22, '#fff'); O(34, 0, 22, '#fff'); O(-34, 0, 9, '#201030'); O(34, 0, 9, '#201030'); T('UNBEETABLE', 78, -204, '#ffd84a', '#2a1848'); T('ROOT CO-OP', 40, 214, '#ffd84a'); });
    card(4, '#2fa8a0', () => { rays(16, '#46bdb4', '#2fa8a0', 400); O(0, 20, 138, '#ff8f2a'); O(-44, -30, 26, '#ffc07a'); for (const s of [-1, 1]) { x.fillStyle = '#1d1a28'; x.beginPath(); x.roundRect(s > 0 ? 10 : -96, -18, 86, 58, 22); x.fill(); } x.fillRect(-14, -10, 28, 12); x.strokeStyle = '#1d1a28'; x.lineWidth = 10; x.beginPath(); x.arc(0, 62, 46, .2, PI - .2); x.stroke(); leafy(0, -114, -.5, 90, '#e8f07a'); T('BIG SHADY', 88, -196, '#fff4d8', '#0f5a5a'); T('ORANGES', 52, 208, '#fff4d8', '#0f5a5a'); });
    card(5, '#fff0d8', () => { x.strokeStyle = '#e8583a'; x.lineWidth = 22; x.strokeRect(-236, -236, 472, 472); O(0, 6, 88, '#8a5ab8', 100); O(-26, -34, 18, '#b88ae0', 26); blob([[-60, -86], [60, -86], [30, -122], [0, -98], [-30, -122]], '#4f9a58'); for (const s of [-1, 1]) { blob([[s * 80, 10], [s * 190, -40], [s * 170, 10], [s * 200, 40], [s * 84, 40]], '#ffc83a'); } T('FLYING FIG', 82, -172, '#e8583a'); T('NOW BOARDING', 42, 176, '#e8583a'); });
    card(6, '#e8482f', () => { rays(22, '#f05a3a', '#e8482f', 400); blob([[-150, 60], [-60, -60], [90, -90], [170, -20], [120, 90], [-30, 120]], '#ffd84a'); O(100, -30, 26, '#fff4c0'); for (let i = 0; i < 22; i++) { const a = i * .9, r = 20 + i * 5; O(Math.cos(a) * r * .9, Math.sin(a) * r * .5 + 10, 5, '#c88a1a'); } leafy(-150, 60, 2.6, 80, '#5fb060'); T('SLOW MANGO', 80, -186, '#fff4c0', '#8a1e14'); T('READY WHEN IT IS READY', 40, 204, '#fff4c0'); });
    card(7, '#aee0f4', () => { O(-150, -70, 60, '#fff'); O(-90, -90, 50, '#fff'); O(150, 40, 50, '#fff'); O(0, 40, 120, '#e8405a', 128); O(-40, -10, 24, '#ff9aa8'); for (let i = 0; i < 26; i++) O(Math.sin(i * 2.4) * (20 + i * 3.6), 40 + Math.cos(i * 2.4) * (20 + i * 3.8), 4, '#ffe08a', 7); for (let i = 0; i < 6; i++) leafy(0, -78, -PI / 2 + (i - 2.5) * .55, 78, '#4fa85a'); T('BERRY LOST', 84, -190, '#24386e', '#fff'); T('if found, eat', 42, 206, '#24386e'); });
    card(8, '#1f1d2c', () => { x.save(); x.rotate(PI); blob([[-150, 20], [0, -170], [150, 20], [64, 20], [64, 170], [-64, 170], [-64, 20]], '#ffb35a'); x.restore(); T('THIS SIDE UP', 74, -196, '#ffb35a'); T('OR SO THEY SAY', 40, 214, '#ffb35a'); });
    for (let i = 0; i < 9; i++) { const X0 = (i % 3) * S, Y0 = Math.floor(i / 3) * S; x.strokeStyle = 'rgba(255,250,235,.95)'; x.lineWidth = 18; x.strokeRect(X0 + 9, Y0 + 9, S - 18, S - 18); }
    // sun, dust and one bad winter
    const r = srnd(9); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(214,190,150,${.04 + r() * .1})`; x.beginPath(); x.arc(r() * W, r() * H, 4 + r() * 40, 0, TAU); x.fill(); } return ctex(c);
  })());
}
function buildStickerBus() {
  seedFrom('stickers');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.8, frameW: 2.4, R: .8, axles: [3.5, -3.5], halfW: 1.6, glow: 0xffa83a, hub: 0xff6a5a, paint: 0x2f8f88 });
  const deck = 2.45, nm = [], sm = panelMat(stickerTex(), { roughness: .5 }), teal = PT(0x3aa8a0), cream = PT(0xfff0d8), wood = [0xd8a262, 0xc88e50, 0xe2b274].map(WD), dark = WD(0x5a3a28), chrome = CHROME(); nm.push([sm, .1, .55]);
  // a sticker: slightly puffed, slightly crooked, peeling at one corner
  const parts = [], sticker = (i, w, h, m4, curl = .12) => { const geo = new THREE.PlaneGeometry(w, h, 5, 5), p = geo.attributes.position, uv = geo.attributes.uv; for (let k = 0; k < p.count; k++) { const u = uv.getX(k), v = uv.getY(k), c = Math.max(0, u + v - 1.62); p.setZ(k, .025 + c * c * curl * 9); uv.setXY(k, (i % 3 + .012 + u * .976) / 3, (2 - Math.floor(i / 3) + .012 + v * .976) / 3); } geo.computeVertexNormals(); parts.push([geo, m4]); };
  // the van: a round-shouldered loaf, teal over cream
  const sect = v => { const n = Math.pow(Math.max(0, v - .86) / .14, 2) * .3; return { y: 1.72 - n * .3, w: 1.68 - n * .55, h: .72 - n * .25, k: .5 }; }; put(skin(barrelFn(sect, -5.9, 5.5), 28, 14), teal, g); put(rbox(3.44, .2, 10.9, .09), cream, g, 0, deck - .1, -.25);
  for (const s of [-1, 1]) { put(rbox(.08, .1, 10.9, .03), chrome, g, s * 1.72, 1.95, -.3); }
  // face: two lamps and a grille that has heard every fruit joke
  for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(.42, .46, .3, 20).rotateX(PI / 2), cream, g, s * .95, 1.85, 5.48); lampBall(g, 0xfff0c0, .33, s * .95, 1.85, 5.6, .5).scale.z *= .4; } put(hornTube([[-.6, 1.55, 5.58], [0, 1.38, 5.62], [.6, 1.55, 5.58]], .07, 10, 7), chrome, g); put(puffy(.18, 0, 1, 12, 9), PT(0xff8f2a), g, 0, 1.82, 5.6);
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const z = -4.9 + k * 1.18, big = k % 2, w = big ? 1.5 : 1.3; sticker([0, 4, 2, 7, 1, 5, 3, 6, 8][(k + (s > 0 ? 0 : 4)) % 9], w, w, mtx(s * (1.70 + (big ? .02 : 0)), 1.68 + (big ? .1 : -.06), z, 0, s * PI / 2, R(-.14, .14))); }
  // deck boards
  for (let i = 0; i < 10; i++) put(rbox(3.2, .05, .44, .02), wood[i % 3], g, 0, deck - .01, 5.0 - i * .36);
  // the crate: one enormous fruit box, lit from inside by what is in it
  const CH = 5.0, cz = -.9, cw = 3.3, cd = 3.5, top = deck + CH; for (const a of [-1, 1]) for (const b of [-1, 1]) put(rbox(.24, CH, .24, .06), dark, g, a * (cw / 2 - .1), deck + CH / 2, cz + b * (cd / 2 - .1));
  for (let k = 0; k < 5; k++) { const y = deck + .55 + k * .98; for (const s of [-1, 1]) { const t = R(-.012, .012); put(rbox(.14, .74, cd + .08, .05), wood[(k + (s > 0 ? 1 : 0)) % 3], g, s * (cw / 2 + .02), y, cz, t); put(rbox(cw + .08, .74, .14, .05), wood[(k + 2) % 3], g, 0, y, cz + s * (cd / 2 + .02), 0, 0, t); } }
  quiet(put(rbox(cw - .5, CH - .4, cd - .5, .2), neon(0xff8f2a, .8), g, 0, deck + CH / 2, cz)); put(rbox(cw + .3, .16, cd + .3, .06), wood[1], g, 0, top - .08, cz); for (let i = 0; i < 7; i++) put(rbox(cw + .24, .05, .46, .02), wood[i % 3], g, 0, top - .01, cz - 1.56 + i * .52);
  for (const s of [-1, 1]) { sticker(s > 0 ? 4 : 0, 2.7, 2.7, mtx(s * (cw / 2 + .11), deck + 3.05, cz + .1, 0, s * PI / 2, s * .05), .2); sticker(s > 0 ? 8 : 3, 1.15, 1.15, mtx(s * (cw / 2 + .12), deck + 1.0, cz + s * .8, 0, s * PI / 2, -.12), .2); } sticker(6, 2.6, 2.6, mtx(0, deck + 3.2, cz + cd / 2 + .11, 0, 0, -.05), .2); sticker(1, 2.7, 2.7, mtx(0, deck + 2.9, cz - cd / 2 - .11, 0, PI, .06), .2);
  // fruit that would not fit in the box
  const fruit = [[0xff8f2a, .42], [0xffc83a, .36], [0xe8405a, .34], [0x8a5ab8, .32], [0x9ad04a, .38]].map(([c, r]) => [PT(c), r]), pile = (x, y, z, i) => { const [m, r] = fruit[i % 5]; put(puffy(r, .03, i, 14, 10), m, g, x, y + r * .9, z); put(slab(curvy([[0, .05], [.22, .12], [.36, 0], [.2, -.1]], 12), .04, .015), WD(0x4fa85a), g, x + .03, y + r * 1.8, z, -PI / 2 + .5, 0, i); };
  for (let i = 0; i < 12; i++) pile(-1.35 + (i % 4) * .9 + R(-.1, .1), deck, -3.35 - Math.floor(i / 4) * .72, i); pile(-.9, deck + .62, -3.7, 2); pile(0, deck + .6, -3.95, 5); pile(.85, deck + .62, -3.7, 4); pile(1.25, top, cz - 1.25, 0); pile(-1.25, top, cz - 1.3, 3); pile(-.75, top, cz - 1.42, 1);
  // rails and a string of lemon lights
  railing(g, [[-1.5, 5.0], [-1.5, 1.1]], deck, .85, chrome, neon(0xffc23a, 1)); railing(g, [[1.5, 5.0], [1.5, 1.1]], deck, .85, chrome, neon(0xffc23a, 1)); for (const s of [-1, 1]) { const q = garland([s * 1.5, deck + .95, 5.0], [s * (cw / 2 + .1), top + .1, cz + cd / 2], .5, 9); put(q.wire, dark, g); q.bulbs.forEach((v, i) => { const b = lampBall(g, i % 2 ? 0xffe04a : 0xffa83a, .15, v.x, v.y - .14, v.z, 1.2); b.scale.y *= 1.35; }); }
  for (const s of [-1, 1]) for (const z of [cz - cd / 2 - .1, cz + cd / 2 + .1]) lampBall(g, 0xffc23a, .15, s * (cw / 2 + .12), top + .08, z, 1.3);
  const sticks = put(mergeGeo(parts), sm, g); sticks.castShadow = false;
  const lasers = makeLasers(4, [0xffa83a, 0x46f1ff], 85); lasers.position.set(0, deck + 5.2, -.2);
  return finishCar('warhol', g, {
    deck, seat: [0, deck, 4.0], dancers: [[-.7, deck, 2.6], [.7, deck, 2.2], [0, deck + 5.02, -.5], [-.4, deck + 5.02, .3]],
    poofers: [[-1.35, deck, -5.6], [1.35, deck, -5.6]], spotColor: 0xffb04a, nightMats: nm, wheels, Rw, glowM, lasers, len: 11.8, height: deck + CH + 1.3, lights: [[2.9, 1.2, 0, 0xffa83a, 3], [-2.9, 1.2, 0, 0xffa83a, 3], [0, 2.4, 7, 0xfff0c0, 2]],
  });
}

// ============================================================ 7. CHALK DRAGON (detention, but it breathes fire. The crowd draws on it all week)
function chalkTex(emis) {
  const key = emis ? 'chalkE' : 'chalk'; if (TX[key]) return TX[key];
  const W = 1024, H = 1024, [c, x] = cnv(W, H), r = srnd(41); x.fillStyle = emis ? '#04100c' : '#24463c'; x.fillRect(0, 0, W, H);
  if (!emis) for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(190,215,200,${.015 + r() * .035})`; x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 3); x.fillRect(-120, -14, 240, 28); x.restore(); }
  const cols = emis ? ['#ff4fa8', '#46f1ff', '#ffe04a', '#8aff5a', '#b48aff', '#ffffff'] : ['#ffb0cc', '#a8e4f0', '#ffe9a0', '#c0eaa8', '#d4bef4', '#f8f6ec'];
  const chalk = (col, w, f) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; f(); }, at = (px, py, rot, f) => { x.save(); x.translate(px, py); x.rotate(rot); f(); x.restore(); }, line = (...p) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) i ? x.lineTo(p[i], p[i + 1]) : x.moveTo(p[i], p[i + 1]); x.stroke(); }, arc = (a, b, q, s = 0, e = TAU) => { x.beginPath(); x.arc(a, b, q, s, e); x.stroke(); }, txt = (s, px, a, b) => { x.font = `800 ${px}px Rubik, sans-serif`; x.fillText(s, a, b); };
  for (let i = 0; i < 6; i++) at(60, 60 + i * 34, .015 * (i - 3), () => chalk(cols[5], 3, () => txt('I must not set fire to the teacher', 25 - (i > 3 ? i : 0), 0, 0)));
  at(640, 90, -.05, () => chalk(cols[2], 5, () => { txt('2 + 2 = lots', 58, 0, 0); arc(300, -60, 26); for (let k = 0; k < 8; k++) line(300 + Math.cos(k * .785) * 36, -60 + Math.sin(k * .785) * 36, 300 + Math.cos(k * .785) * 54, -60 + Math.sin(k * .785) * 54); }));
  at(150, 400, 0, () => chalk(cols[0], 7, () => { for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(Math.cos(k * 1.047) * 46, Math.sin(k * 1.047) * 46, 30, 17, k * 1.047, 0, TAU); x.stroke(); } arc(0, 0, 20); line(0, 60, 14, 160); }));
  at(400, 330, 0, () => chalk(cols[1], 6, () => { for (let k = 0; k < 5; k++) { x.strokeRect(k % 2 ? -46 : -22, k * 46, 44, 44); txt(String(k + 1), 30, (k % 2 ? -46 : -22) + 13, k * 46 + 33); if (k % 2) { x.strokeRect(2, k * 46, 44, 44); } } }));
  at(700, 300, .08, () => chalk(cols[3], 7, () => { line(-90, 70, -90, -10, 0, -80, 90, -10, 90, 70, -90, 70); x.strokeRect(-20, 20, 40, 50); arc(44, 6, 15); line(56, -50, 56, -96, 78, -96, 78, -30); x.beginPath(); for (let a = 0; a < 12; a += .3) x.lineTo(80 + a * 6, -110 - a * 5 + Math.sin(a * 2) * 12); x.stroke(); }));
  at(900, 420, 0, () => chalk(cols[4], 6, () => { arc(0, 0, 50); arc(-18, -12, 6); arc(18, -12, 6); arc(0, 4, 26, .3, PI - .3); txt('me', 34, -24, 100); }));
  at(120, 680, -.06, () => chalk(cols[5], 6, () => { txt('SEE ME AFTER BURN', 50, 0, 0); line(0, 18, 470, 14); })); at(700, 610, .04, () => chalk(cols[2], 6, () => { x.beginPath(); for (let k = 0; k < 11; k++) { const a = -PI / 2 + k * PI / 5 * 1, q = k % 2 ? 26 : 62; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.stroke(); }));
  at(860, 640, 0, () => chalk(cols[0], 6, () => { x.beginPath(); x.moveTo(0, 50); x.bezierCurveTo(-90, -10, -40, -70, 0, -24); x.bezierCurveTo(40, -70, 90, -10, 0, 50); x.stroke(); }));
  at(120, 850, 0, () => chalk(cols[1], 7, () => { x.beginPath(); x.ellipse(0, 0, 80, 40, 0, 0, TAU); x.stroke(); line(78, 0, 122, -34, 122, 34, 78, 0); arc(-40, -8, 6); arc(-90, -50, 9); arc(-106, -76, 6); })); at(420, 830, .03, () => chalk(cols[3], 6, () => { txt('TODAY: DUST', 48, -110, -20); txt('TOMORROW: DUST', 48, -110, 36); }));
  at(820, 850, 0, () => chalk(cols[4], 6, () => { x.beginPath(); for (let a = 0; a < 16; a += .2) x.lineTo(Math.cos(a) * a * 5, Math.sin(a) * a * 5); x.stroke(); })); for (let i = 0; i < 46; i++) at(r() * W, r() * H, r() * 6, () => chalk(cols[(r() * 6) | 0], 5, () => { const k = r(); if (k < .4) { line(-10, 0, 10, 0); line(0, -10, 0, 10); } else if (k < .7) arc(0, 0, 8); else line(-14, 8, -5, -8, 5, 8, 14, -8); }));
  for (let i = 0; i < 9000; i++) { x.fillStyle = emis ? 'rgba(4,16,12,.5)' : 'rgba(36,70,60,.45)'; x.fillRect(r() * W, r() * H, 2, 2); }
  return (TX[key] = ctex(c, true));
}
function buildChalkDragon() {
  seedFrom('chalk');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.8, frameW: 2.4, R: .78, axles: [3.4, -3.8], halfW: 1.55, glow: 0x8a5aff, hub: 0x8aff9a, paint: 0x2a5a4c });
  const deck = 2.55, nm = [], bm = new THREE.MeshStandardMaterial({ map: chalkTex(), emissiveMap: chalkTex(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .92 }), slate = CL(0x2c5548), slateD = CL(0x1f3d34), sticks = [0xffb0cc, 0xa8e4f0, 0xffe9a0, 0xc0eaa8, 0xd4bef4, 0xfffdf2], wood = WD(0xb8804a), ivory = CL(0xfffaf0); nm.push([bm, .04, 1.5]);
  const uvN = [0xff4fa8, 0x46f1ff, 0xffe04a, 0x8aff5a, 0xb48aff, 0xffffff], stick = (p, i, r, h, x, y, z, rx = 0, rz = 0) => { const k = grp(p, x, y, z); k.rotation.set(rx, 0, rz); put(new THREE.CylinderGeometry(r * .82, r, h, 12), CL(sticks[i % 6]), k, 0, h / 2, 0); quiet(put(new THREE.SphereGeometry(r * .8, 10, 6, 0, TAU, 0, PI / 2), neon(uvN[i % 6], .8), k, 0, h, 0)); return k; };
  // the body: one long blackboard beast; the flat of its back is the deck
  const sect = v => { const b = Math.sin(Math.min(1, .16 + v * 1.0) * PI * .62); return { y: 1.72 + .1 * Math.sin(v * 9), w: .75 + .92 * b, h: .45 + .42 * b, k: .7 }; };
  put(skin(barrelFn(sect, -6.2, 4.9), 30, 26, 2, 2), bm, g); put(rbox(3.0, .14, 9.2, .06), wood, g, 0, deck - .07, -.35); for (let i = 0; i < 17; i++) put(rbox(2.9, .05, .5, .02), WD(i % 2 ? 0xc89058 : 0xba824c), g, 0, deck - .01, 3.95 - i * .54);
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) stick(g, i + (s > 0 ? 3 : 0), .13, .55 + .2 * Math.sin(i * 1.3) + .15 * (i % 2), s * 1.5, deck - .05, 3.8 - i * .56, 0, -s * .06);   // a rail of chalks: help yourself
  // haunches with chalk claws, over the wheels
  for (const [z, s] of [[3.4, 1], [3.4, -1], [-3.8, 1], [-3.8, -1]]) { const q = put(new THREE.SphereGeometry(1, 18, 12), bm, g, s * 1.62, 1.75, z - .1); q.scale.set(.42, .72, 1.12); for (let k = 0; k < 3; k++) put(hornTube([[s * 1.95, 1.0, z + .6 + (k - 1) * .22], [s * 2.05, .75, z + .95 + (k - 1) * .24], [s * 2.0, .45, z + 1.08 + (k - 1) * .24]], [.12, .03], 7, 8), ivory, g); }
  // the neck, up and over, and a head like a school satchel with teeth
  const neck = grp(g, 0, 1.9, 4.3); put(hornTube([[0, -.2, -.2], [0, .6, .75], [0, 2.0, .95], [0, 3.1, .55]], t => .95 - .45 * t, 22, 16), bm, neck); for (let i = 0; i < 6; i++) stick(neck, i, .12 - i * .008, .5, 0, .9 + i * .42, .1 + .28 * Math.sin(i * .6) - (i > 3 ? (i - 3) * .18 : 0), -.9);
  const head = grp(neck, 0, 3.35, .75); put(puffy(.78, .02, 3, 20, 14), bm, head).scale.set(1.05, .85, 1.1); put(rbox(1.15, .5, 1.5, .22), slate, head, 0, .02, 1.05, .08); put(rbox(1.2, .16, 1.55, .07), slateD, head, 0, .27, 1.05, .08); const jaw = grp(head, 0, -.3, .35); put(rbox(1.0, .26, 1.5, .12), slate, jaw, 0, -.08, .7); quiet(put(rbox(.7, .1, 1.1, .05), neon(0xff6a3a, 1), jaw, 0, .07, .6));
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { put(new THREE.CylinderGeometry(.075, .075, .24, 9), CL(sticks[(i + 1) % 6]), head, s * .47, -.3, .55 + i * .27); if (i < 4) put(new THREE.CylinderGeometry(.06, .06, .18, 9), ivory, jaw, s * .4, .12, .4 + i * .28); } put(puffy(.17, 0, 1, 10, 8), slateD, head, s * .34, .36, 1.7); lampBall(head, 0xffa03a, .07, s * .34, .4, 1.8, 1.4);
    put(new THREE.SphereGeometry(.27, 14, 10), ivory, head, s * .52, .48, .45); lampBall(head, 0x8aff5a, .15, s * .62, .5, .63, 1.3); put(G.sph, WD(0x14201c), head, s * .66, .5, .74).scale.set(.05, .1, .05); put(rbox(.5, .13, .3, .05), slateD, head, s * .55, .72, .5, 0, s * .3, -s * .28);
    put(hornTube([[s * .42, .5, -.2], [s * .7, 1.1, -.65], [s * .85, 1.6, -.5], [s * .8, 1.95, -.15]], t => .19 - .15 * t, 14, 9), CL(s > 0 ? 0xffb0cc : 0xa8e4f0), head); put(slab(curvy([[0, .25], [.62, .42], [.95, .1], [.55, -.1], [0, -.2]], 20), .1, .04), slate, head, s * .7, .1, -.35, 0, s > 0 ? .5 : PI - .5, 0); }
  for (let i = 0; i < 3; i++) stick(head, i + 1, .11, .42, 0, .55 - i * .02, .3 - i * .38, -.5);
  // wings: two folding blackboards on brass hinges, writing on both sides
  const wings = [-1, 1].map(s => { const w = grp(g, s * 1.5, deck + .5, -2.4), pts = [[0, 0], [.5, 2.6], [1.25, 3.3], [1.75, 2.3], [2.3, 2.5], [2.2, 1.4], [2.7, 1.2], [2.0, .3], [1.1, .1]]; const pan = slab(pts, .1, .03), uv = pan.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .32, uv.getY(i) * .3); const m = put(pan, bm, w, 0, 0, 0, 0, s > 0 ? .75 : PI - .75, 0); for (const [a, b] of [[[0, 0], [1.25, 3.3]], [[0, 0], [2.3, 2.5]], [[0, 0], [2.7, 1.2]]]) put(hornTube([[a[0], a[1], 0], [(a[0] + b[0]) / 2 + .08, (a[1] + b[1]) / 2, 0], [b[0], b[1], 0]], [.1, .05], 6, 7), wood, m); return { w, s }; });
  // the tail ends in a board rubber
  const tail = [grp(g, 0, 1.8, -5.9)]; put(hornTube([[0, 0, .3], [0, .1, -.4], [0, .55, -.95]], [.5, .3], 9, 12), bm, tail[0]); tail.push(grp(tail[0], 0, .55, -.95)); put(hornTube([[0, 0, 0], [0, .5, -.35], [0, 1.15, -.3]], [.3, .17], 9, 10), bm, tail[1]); const er = grp(tail[1], 0, 1.3, -.25); er.rotation.x = .3; put(rbox(1.15, .3, .5, .1), wood, er); put(rbox(1.1, .28, .48, .1), CL(0xf4efe4), er, 0, .26, 0); put(rbox(1.0, .06, .4, .03), CL(0xd4bef4), er, 0, .41, 0); for (let i = 0; i < 4; i++) stick(g, i + 2, .13, .6 - i * .05, 0, deck - .1, -4.35 - i * .42, -.5);
  return finishCar('haring', g, {
    deck, seat: [0, deck + .1, 3.6], dancers: [[-.7, deck, 2.4], [.7, deck, .2], [-.65, deck, -.9], [.6, deck, -1.5]],
    poofers: [[-1.2, deck, -4.6], [1.2, deck, -4.6]], spotColor: 0xa08aff, nightMats: nm, wheels, Rw, glowM, len: 12.0, height: 8.4, lights: [[2.8, 1.2, 0, 0x8a5aff, 4], [-2.8, 1.2, 0, 0x8a5aff, 4], [0, 4.2, 8, 0x8a7aff, 3]],
    update(dt, t) { neck.rotation.y = .16 * Math.sin(t * .6); neck.rotation.x = .04 * Math.sin(t * 1.2); head.rotation.y = .14 * Math.sin(t * .6 + .8); head.rotation.x = .05 * Math.sin(t * 1.2 + 1); jaw.rotation.x = .1 + .12 * Math.max(0, Math.sin(t * .9)); for (const { w, s } of wings) w.rotation.z = -s * (.1 + .1 * Math.sin(t * 1.3)); tail[0].rotation.y = .25 * Math.sin(t * .9); tail[1].rotation.y = .35 * Math.sin(t * .9 - .7); er.rotation.z = .25 * Math.sin(t * .9 - 1.3); },
  });
}

// ============================================================ 8. LANTERN GOURD (a hotel for fireflies. No bookings, no checkout time)
function gourdTex(emis) {
  const key = emis ? 'gourdE' : 'gourd'; if (TX[key]) return TX[key]; const W = 1024, H = 512, [c, x] = cnv(W, H), r = srnd(12), gr = x.createLinearGradient(0, 0, 0, H);
  if (emis) { gr.addColorStop(0, '#ff9a3a'); gr.addColorStop(.35, '#ffc060'); gr.addColorStop(.75, '#e87a2a'); gr.addColorStop(1, '#a8401a'); } else { gr.addColorStop(0, '#e0b85a'); gr.addColorStop(.4, '#f2d488'); gr.addColorStop(.8, '#d89a48'); gr.addColorStop(1, '#a8683a'); }
  x.fillStyle = gr; x.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) { const g2 = x.createLinearGradient(i * 64, 0, i * 64 + 64, 0), d = emis ? 'rgba(90,20,0,' : 'rgba(130,80,30,'; g2.addColorStop(0, d + '.5)'); g2.addColorStop(.12, d + '0)'); g2.addColorStop(.88, d + '0)'); g2.addColorStop(1, d + '.5)'); x.fillStyle = g2; x.fillRect(i * 64, 0, 64, H); }
  for (let i = 0; i < 900; i++) { x.strokeStyle = emis ? `rgba(255,230,150,${r() * .1})` : `rgba(255,244,214,${r() * .16})`; x.lineWidth = 1 + r() * 2; const a = r() * W, b = r() * H; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 20, b + r() * 20 - 10, a + 50, b + r() * 24 - 12); x.stroke(); }
  // star windows, cut by hand, no two the same size
  for (let i = 0; i < 46; i++) { const a = (i * 157) % W, b = 60 + ((i * 89) % 380), s = 9 + (i * 7) % 15; x.save(); x.translate(a, b); x.rotate(i); x.fillStyle = emis ? '#fff6cc' : '#7a3a14'; if (emis) { x.shadowColor = '#ffdc80'; x.shadowBlur = 16; } x.beginPath(); for (let k = 0; k < 10; k++) { const q = k % 2 ? s * .45 : s, an = k * PI / 5; x.lineTo(Math.cos(an) * q * .7, Math.sin(an) * q); } x.fill(); x.restore(); }
  return (TX[key] = ctex(c, true));
}
function buildGourd() {
  seedFrom('gourd');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .78, axles: [3.4, -3.4], halfW: 1.55, glow: 0xb4ff5a, hub: 0xffb35a, paint: 0x3f6a3a });
  const deck = 2.45, nm = [], gm = new THREE.MeshStandardMaterial({ map: gourdTex(), emissiveMap: gourdTex(true), emissive: 0xffffff, emissiveIntensity: .06, roughness: .7 }), leaf = [0x4f8a42, 0x6aa84e, 0x3c7040].map(CL), vine = CL(0x5a7a3a), wood = WD(0x8a5c38), pale = WD(0xf2dcae); nm.push([gm, .06, .42]);
  // a garden cart: dug-out log hull with bark staves and moss in the cracks
  put(rbox(3.2, 1.25, 10.9, .3), CL(0x4f6a38), g, 0, 1.75, -.3); for (const s of [-1, 1]) for (let i = 0; i < 18; i++) put(lean(rbox(.16, 1.15 + .12 * Math.sin(i * 2.2), .5, .06).clone(), 0, .03 * Math.sin(i)), WD([0x9a6a40, 0x86582f, 0xab7a4c][i % 3]), g, s * 1.64, 1.75, -5.45 + i * .605); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) put(rbox(.48, 1.15, .16, .06), WD(i % 2 ? 0x9a6a40 : 0x86582f), g, -1.35 + i * .54, 1.75, -.3 + e * 5.5);
  for (let i = 0; i < 20; i++) put(rbox(3.15, .1, .5, .04), WD([0xb8804c, 0xa87040, 0xc28c58][i % 3]), g, 0, deck - .05, 4.9 - i * .535);
  // the gourd: two rooms, a stalk like a pig's tail and a front door
  const GZ = -3.0, prof = [[.02, 0], [1.1, .06], [1.95, .7], [2.2, 1.5], [1.9, 2.35], [1.2, 2.95], [.98, 3.2], [1.2, 3.55], [1.42, 4.0], [1.28, 4.5], [.8, 4.88], [.3, 4.98], [.02, 4.92]], pts = new THREE.CatmullRomCurve3(prof.map(p => V(p[0], p[1], 0))).getPoints(40), gg = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(.02, p.x), p.y)), 64), gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) { const a = Math.atan2(gp.getX(i), gp.getZ(i)), k = 1 - .06 * Math.pow(Math.abs(Math.cos(a * 8)), 6), y = gp.getY(i); gp.setXYZ(i, gp.getX(i) * k + .1 * Math.sin(y * .7), y, gp.getZ(i) * k); } gg.computeVertexNormals(); const G0 = grp(g, 0, deck, GZ); put(gg, gm, G0).scale.set(.84, 1, 1.02);
  put(hornTube([[.02, 4.8, 0], [.1, 5.2, 0], [.45, 5.45, .1], [.7, 5.2, .25], [.5, 5.0, .3]], [.2, .05], 20, 8), vine, G0);
  { const d = grp(G0, 0, .1, 2.05); put(slab(curvy([[-.42, 0], [.42, 0], [.46, .8], [.28, 1.18], [0, 1.28], [-.28, 1.18], [-.46, .8]], 30), .2, .06), wood, d, 0, 0, 0, -.1); quiet(put(slab(curvy([[-.32, .06], [.32, .06], [.35, .78], [0, 1.14], [-.35, .78]], 24), .1, .03), neon(0xffd27a, .7), d, 0, 0, .08, -.1)); put(G.cyl, wood, d, 0, .55, .12, -.1).scale.set(.03, 1.05, .03); for (let i = 0; i < 3; i++) put(rbox(.95 - i * .1, .12, .3, .04), pale, d, 0, .02 - i * .0, .55 - i * .2); lampBall(d, 0xb4ff5a, .1, .6, .95, .05, 1.6); }
  { const p = grp(g, 1.3, deck, -.5); put(G.cyl, wood, p, 0, .75, 0).scale.set(.06, 1.5, .06); const s = grp(p, 0, 1.45, 0); s.rotation.set(0, .25, -.06); put(rbox(1.15, .62, .1, .04), wood, s); const [c, x] = cnv(256, 128); x.fillStyle = '#f2dcae'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#4a3018'; x.textAlign = 'center'; x.font = '900 40px Rubik, sans-serif'; x.fillText('FIREFLY', 128, 46); x.fillText('HOTEL', 128, 86); x.font = '700 20px Rubik, sans-serif'; x.fillText('lights ON after 9', 128, 114); const sm = panelMat(ctex(c)); nm.push([sm, .1, .8]); quiet(put(new THREE.PlaneGeometry(1.05, .53), sm, s, 0, 0, .06)); quiet(put(new THREE.PlaneGeometry(1.05, .53), sm, s, 0, 0, -.06, 0, PI)); }
  // vines over everything, leaves, small gourds hung as lamps
  const L = curvy([[0, .5], [.32, .42], [.55, .1], [.3, -.1], [.12, -.35], [0, -.5], [-.12, -.35], [-.3, -.1], [-.55, .1], [-.32, .42]], 24); const leafAt = (p, x, y, z, s, rx, ry, i) => put(slab(L, .07, .025), leaf[i % 3], p, x, y, z, rx, ry, i).scale.setScalar(s);
  for (const s of [-1, 1]) { const vp = []; for (let i = 0; i <= 16; i++) vp.push(V(s * (1.5 + .12 * Math.sin(i * 1.9)), deck + .62 + .3 * Math.sin(i * 1.1), 4.9 - i * .46)); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vp), 50, .055, 6), vine, g); for (let i = 0; i < 9; i++) { const z = 4.9 - i * .85; put(hornTube([[s * 1.5, deck, z], [s * 1.56, deck + .5, z + .05], [s * 1.5, deck + 1.0, z]], [.07, .045], 6, 6), wood, g); } for (let i = 0; i < 15; i++) { const v = vp[i + 1]; leafAt(g, v.x + s * .16, v.y + .05, v.z, .62 + .25 * (i % 3) * .5, -.5, s * (PI / 2 + .3 * Math.sin(i)), i); }
    for (let i = 0; i < 4; i++) { const p = grp(g, s * 1.85, deck - .3, 4.2 - i * 2.0); put(hornTube([[-s * .3, .8, 0], [0, .75, 0], [0, .42, 0]], .03, 7, 5), vine, p); quiet(put(lathe([[.01, 0], [.17, .04], [.23, .2], [.13, .36], [.15, .46], [.08, .56], [.02, .56]], 14), neon([0xffb35a, 0xff8f3a, 0xffd27a, 0xb4ff5a][i], 1), p, 0, -.12, 0)); } }
  put(hornTube([[-1.4, deck + .2, -1.2], [-1.9, deck + 1.4, -2.0], [-1.7, deck + 2.7, -3.1], [-1.0, deck + 3.2, -3.9], [.3, deck + 3.25, -4.05], [1.1, deck + 3.6, -3.3], [.9, deck + 4.4, -2.4]], [.1, .04], 40, 7), vine, g); [[-1.85, 1.3, -1.9], [-1.95, 2.2, -2.7], [-1.35, 3.2, -3.6], [.4, 3.35, -4.3], [1.35, 3.6, -3.4], [1.15, 4.3, -2.5]].forEach((q, i) => leafAt(g, q[0], deck + q[1], q[2], 1.0, -.3, Math.atan2(q[0], q[2] - GZ), i)); for (let i = 0; i < 6; i++) leafAt(g, Math.sin(i * 1.05) * .5, deck + 5.02, GZ + Math.cos(i * 1.05) * .5, .75, -1.2, i * 1.05, i);
  // the night porter: a snail with a lamp on his shell
  const snail = grp(g, -1.0, deck, 3.4); { const b = PT(0xe8c890); put(hornTube([[0, .1, -.5], [0, .13, 0], [0, .16, .42], [0, .42, .6]], [.1, .16], 12, 9), b, snail); const sp = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 1.7, q = .34 * (1 - i / 32); sp.push(V(0, .44 + Math.sin(a) * q, -.12 + Math.cos(a) * q)); } put(hornTube(sp, t => .15 - .07 * t, 34, 9), PT(0xc86a4a), snail); for (const s of [-1, 1]) { put(hornTube([[s * .06, .46, .6], [s * .13, .72, .72]], .025, 4, 5), b, snail); put(G.knob, WD(0x2a2018), snail, s * .13, .74, .73).scale.setScalar(.05); } lampBall(snail, 0xffd27a, .13, 0, .98, -.12, 1.5); put(G.cyl, wood, snail, 0, .85, -.12).scale.set(.1, .06, .1); }
  // the guests
  const swarms = [0, 1, 2].map(k => { const s = grp(g, 0, deck + 2.6, GZ + (k === 2 ? 4.6 : 0)); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + k, q = k === 2 ? 1.2 + (i % 3) * .3 : 2.35 + (i % 3) * .35; lampBall(s, i % 3 ? 0xc8ff5a : 0xffe07a, .055 + .02 * (i % 2), Math.sin(a) * q, -1.4 + ((i * 7 + k * 3) % 9) * .45, Math.cos(a) * q, 2); } return s; });
  return finishCar('kusama', g, {
    deck, seat: [0, deck, 4.2], dancers: [[-.55, deck, 2.4], [.6, deck, 2.0], [-.4, deck, .5], [.45, deck, .1]],
    poofers: [[-.55, deck, -5.6], [.55, deck, -5.6]], spotColor: 0xffc060, nightMats: nm, wheels, Rw, glowM, len: 11.2, height: 7.6, lit: .58, lights: [[0, deck + 1.4, .3, 0xffb35a, 2.2], [2.7, 1.4, .5, 0xb4ff5a, 2], [-2.7, 1.4, .5, 0xb4ff5a, 2]],
    update(dt, t) { swarms.forEach((s, k) => { s.rotation.y = t * [.23, -.17, .31][k]; s.position.y = deck + 2.6 + .3 * Math.sin(t * .8 + k * 2); s.rotation.z = .08 * Math.sin(t * .5 + k); }); snail.position.z = 3.4 + .5 * Math.sin(t * .05); snail.scale.z = 1 + .08 * Math.sin(t * 1.4); },
  });
}

// ============================================================ 10. CLOUD COMMUTER (the 8:15. Its smoke is a cloud on a lead, and it rains glitter)
function buildCloudCommuter() {
  seedFrom('cloud');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .78, axles: [3.4, -3.4], halfW: 1.55, glow: 0x7ac8ff, hub: 0xffc878, paint: 0x8a2f3a });
  const deck = 2.55, nm = [], sprites = [], red = PT(0xb83a42), redD = PT(0x8a2834), navy = PT(0x24365e), cream = PT(0xfff0d4), brass = BRASS(), dark = PT(0x2a2430), white = CL(0xf6f8ff), wood = WD(0x9a6238);
  // engine: short, round and exactly on time
  put(new THREE.CylinderGeometry(1.12, 1.12, 2.7, 28).rotateX(PI / 2), red, g, 0, 2.15, 3.95 - .55); for (const z of [2.3, 3.4, 4.55]) put(new THREE.TorusGeometry(1.13, .06, 7, 30), brass, g, 0, 2.15, z); put(new THREE.CylinderGeometry(1.0, 1.14, .22, 28).rotateX(PI / 2), dark, g, 0, 2.15, 4.84); put(new THREE.CylinderGeometry(.86, .86, .1, 26).rotateX(PI / 2), cream, g, 0, 2.15, 4.97);
  for (const s of [-1, 1]) lampBall(g, 0xfff0c0, .23, s * .86, 1.15, 5.0, 1.2);
  // the front is the station clock, taken along so that nobody is ever late: it says 8:15 and has always said 8:15
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(rbox(i % 3 ? .05 : .09, i % 3 ? .1 : .18, .05, .015), i % 3 ? dark : redD, g, Math.sin(a) * .7, 2.15 + Math.cos(a) * .7, 5.03, 0, 0, -a); } put(rbox(.1, .5, .05, .03), dark, g, -.2, 2.0, 5.05, 0, 0, 2.0944 + .03); put(rbox(.075, .66, .05, .03), dark, g, .26, 2.15, 5.07, 0, 0, -PI / 2); put(G.sph, brass, g, 0, 2.15, 5.08).scale.set(.09, .09, .06);
  for (const s of [-1, 1]) { put(new THREE.SphereGeometry(.27, 14, 7, 0, TAU, 0, PI * .5), brass, g, s * .62, 3.12, 4.62, 0, 0, -s * .5); put(G.knob, brass, g, s * .78, 3.4, 4.62).scale.setScalar(.06); } put(hornTube([[-.05, 3.2, 4.62], [0, 3.42, 4.62], [.02, 3.5, 4.62]], [.035, .08], 5, 6), dark, g);   // two alarm bells and a hammer: this is how it says hello
  for (let i = 0; i < 7; i++) put(lean(rbox(.13, .75, .13, .04).clone(), (i - 3) * .12, .4), brass, g, (i - 3) * .3, .85, 5.05); put(lathe([[0, 0], [.34, 0], [.3, .25], [.24, .9], [.42, 1.15], [.46, 1.25], [.3, 1.2]], 20), dark, g, 0, 3.15, 4.2); put(new THREE.TorusGeometry(.43, .05, 6, 22).rotateX(PI / 2), brass, g, 0, 4.36, 4.2); put(lathe([[0, .55], [.2, .5], [.34, .3], [.36, 0]], 18), brass, g, 0, 3.1, 2.75);
  put(G.cyl, brass, g, .72, 3.55, 4.2, 0, 0, -.35).scale.set(.03, 1.2, .03); put(new THREE.SphereGeometry(.62, 16, 7, 0, TAU, 0, PI * .42), PT(0xffc24a), g, .36, 4.5, 4.2, 0, 0, .28);   // an umbrella, in case of its own weather
  // carriage: open top, brass windows warm inside, the timetable painted on
  put(rbox(3.2, 1.35, 7.6, .24), navy, g, 0, 1.78, -1.95); for (const y of [1.18, 2.42]) put(rbox(3.28, .09, 7.66, .035), brass, g, 0, y, -1.95);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 1.1 - i * 1.22, p = grp(g, s * 1.62, 1.85, z); p.rotation.y = s * PI / 2; put(rbox(.94, .82, .1, .12), brass, p); quiet(put(rbox(.78, .66, .12, .1), neon(0xffc878, .9), p, 0, 0, .01)); const k = (i + (s > 0 ? 0 : 3)) % 6, sil = WD(0x3a2a40); if (k !== 2) { put(G.sph, sil, p, 0, .0, .08).scale.set(.13, .16, .03); put(slab(curvy([[-.26, -.32], [.26, -.32], [.2, -.14], [0, -.06], [-.2, -.14]], 14), .03, .01), sil, p, 0, 0, .08); if (k % 2) { put(rbox(.32, .05, .03, .01), sil, p, 0, .13, .08); put(rbox(.2, .16, .03, .02), sil, p, 0, .22, .08); } if (k === 4) for (const e of [-1, 1]) put(G.cone, sil, p, e * .09, .2, .08).scale.set(.05, .14, .03); } }   // regulars, one of them a cat
  put(rbox(3.0, .14, 7.4, .06), wood, g, 0, deck - .07, -1.95); for (let i = 0; i < 14; i++) put(rbox(2.95, .05, .48, .02), WD(i % 2 ? 0xc48a56 : 0xb67c48), g, 0, deck - .01, 1.45 - i * .53); put(rbox(2.3, .14, 3.0, .06), redD, g, 0, deck + .62 - .7, 3.4).visible = true;
  railing(g, [[-1.5, 1.6], [-1.5, -5.55]], deck, .85, brass, brass); railing(g, [[1.5, 1.6], [1.5, -5.55]], deck, .85, brass, brass); put(rbox(2.1, .12, 1.4, .05), wood, g, 0, deck + .72 - .72, 4.1);
  // luggage at the back, and a clockless station lamp
  [[-.7, .3, -4.3, .9, .6, .5, 0xc8683c], [.45, .26, -4.45, .8, .52, .55, 0x3f8f88], [-.45, .82, -4.35, .75, .42, .45, 0xf0c05a], [.5, .72, -4.4, .55, .36, .42, 0x8a5ab8]].forEach(([x, y, z, w, h, d, c], i) => { const p = grp(g, x, deck + y, z); p.rotation.y = .2 * (i % 2 ? 1 : -1); put(rbox(w, h, d, .09), PT(c), p); for (const s of [-1, 1]) put(rbox(.07, h + .03, d + .03, .02), wood, p, s * w * .28, 0, 0); put(new THREE.TorusGeometry(.1, .025, 5, 12, PI), wood, p, 0, h / 2, 0); });
  // THE CLOUD, on six ropes, with an anchor just in case
  const cloud = grp(g, 0, 7.0, -1.1), puffs = [[0, 0, 0, 1.5], [-1.2, -.15, .5, 1.05], [1.25, -.1, .35, 1.1], [.3, .1, 1.7, 1.15], [-.5, .05, -1.7, 1.2], [.7, -.1, -2.7, .85], [-.9, .45, 1.0, .85], [.8, .6, -.8, .95], [-.3, .7, -.4, 1.0], [.1, -.15, 2.7, .75]];
  puffs.forEach(([x, y, z, r], i) => put(puffy(r, .035, i * 1.7, 18, 13), white, cloud, x, y, z).scale.y = .78); const glowC = []; for (let i = 0; i < 9; i++) glowC.push(lampBall(cloud, i % 2 ? 0x9ad8ff : 0xffd0f0, .16, Math.sin(i * 2.4) * 1.3, -.9 + .1 * (i % 3), -2.2 + i * .55, .1));
  put(hornTube([[0, 1.1, 5.3], [0, .5, 4.6], [0, .1, 3.6], [.05, 0, 2.6]].map(p => [p[0], p[1] - 1.6 + (p[2] > 4 ? -.2 : .9), p[2]]), t => .2 + .5 * t, 14, 10), white, cloud); for (let i = 0; i < 3; i++) put(puffy(.3 + i * .12, .04, i, 11, 8), white, cloud, .05 * i, -1.55 + i * .55, 5.15 - i * .62);
  const ropes = [[-1.5, 1.4], [1.5, 1.4], [-1.5, -2.0], [1.5, -2.0], [-1.5, -5.4], [1.5, -5.4]].map(([x, z]) => { const o = put(G.cyl, WD(0xe0c080), g); o.userData.a = V(x, deck + .85, z); o.userData.b = V(x * .5, -.75, (z + 1.1) * .55); put(G.sph, brass, g, x, deck + .9, z).scale.setScalar(.09); return o; });
  const _a = V(), rain = 90, rg = new THREE.BufferGeometry(), rp = new Float32Array(rain * 3), rc = new Float32Array(rain * 3), rr = srnd(4), seedR = []; for (let i = 0; i < rain; i++) { seedR.push([rr() * 2.6 - 1.3, rr(), rr() * 5.6 - 3.8, .16 + rr() * .2]); const c = new THREE.Color([0x9ae8ff, 0xffd0f0, 0xffe9a0, 0xd0c0ff][i % 4]); rc.set([c.r, c.g, c.b], i * 3); } rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.BufferAttribute(rc, 3)); const rm = new THREE.PointsMaterial({ size: .17, map: A().glowMap, vertexColors: true, transparent: true, depthWrite: false, opacity: .8 }), rpts = new THREE.Points(rg, rm); rg.boundingSphere = new THREE.Sphere(V(0, 4.5, -1), 5); g.add(rpts);
  return finishCar('magritte', g, {
    deck, seat: [0, deck, 1.35], dancers: [[-.65, deck, .4], [.7, deck, -.3], [-.6, deck, -1.5], [.65, deck, -2.4]],   // everybody behind the boiler, not in it
    poofers: [[-1.3, deck, -5.3], [1.3, deck, -5.3]], spotColor: 0x54708a, nightMats: nm, sprites, wheels, Rw, glowM, len: 11.2, height: 8.6, lit: .45, lights: [[0, 4.6, -1, 0x9ad8ff, .4], [0, 4.4, 6.4, 0xffc878, 2.4], [2.8, 1.5, -2, 0x7ac8ff, 2], [-2.8, 1.5, -2, 0x7ac8ff, 2]],
    update(dt, t, ctx, night) { cloud.position.set(.18 * Math.sin(t * .5), 7.0 + .16 * Math.sin(t * .9), -1.1); cloud.rotation.z = .035 * Math.sin(t * .7); cloud.scale.set(1 + .015 * Math.sin(t * 1.1), 1 - .015 * Math.sin(t * 1.1), 1);
      for (const o of ropes) { _a.copy(o.userData.b).add(cloud.position); placeSegK(o, o.userData.a, _a, .03); }
      for (let i = 0; i < rain; i++) { const [x, p, z, v] = seedR[i], u = (t * v + p) % 1; rp[i * 3] = x + .12 * Math.sin(t * 1.5 + i); rp[i * 3 + 1] = 6.2 - u * 3.6; rp[i * 3 + 2] = z; } rg.attributes.position.needsUpdate = true; rm.opacity = .55 + night * .45; },
  });
}

// ============================================================ 11. PAPER REEF (nine layers of card, two pairs of scissors, no water)
function buildPaperReef() {
  seedFrom('paperreef');
  const { g, wheels, Rw, glowM } = chassis({ len: 9.6, frameW: 2.4, R: .78, axles: [3.4, -3.4], halfW: 1.55, glow: 0x2ee0d0, hub: 0xffa07a, paint: 0x1f5a78 });
  const deck = 2.45, nm = [], card = (c) => CL(c), sea = [0x173f5e, 0x1f6480, 0x2f8f9c, 0x6cc0b8, 0xb8e4d0].map(card), coral = [0xff7a5e, 0xffa078, 0xe8506a, 0xffc890, 0xc8407a, 0xf6e0b0].map(card), edge = CL(0xfff8ea), clip = CHROME();
  // two sheets, the lower one white and a hair bigger: a cut edge you can see
  const sheet = (p, pts, m, x, y, z, rx = 0, ry = 0, rz = 0, d = .09) => { const k = grp(p, x, y, z); k.rotation.set(rx, ry, rz); let cx = 0, cy = 0; for (const q of pts) { cx += q[0]; cy += q[1]; } cx /= pts.length; cy /= pts.length; put(slab(pts.map(([a, b]) => { const l = Math.hypot(a - cx, b - cy) || 1; return [a + (a - cx) / l * .045, b + (b - cy) / l * .045]; }), d * .5, .01), edge, k, 0, 0, -d * .35); put(slab(pts, d * .7, .012), m, k); return k; };
  put(rbox(3.0, 1.2, 10.7, .2), sea[0], g, 0, 1.75, -.3); put(rbox(3.2, .14, 10.9, .06), WD(0xd8a878), g, 0, deck - .07, -.3); for (let i = 0; i < 20; i++) put(rbox(3.0, .04, .5, .015), card(i % 2 ? 0xf0d0a0 : 0xe8c490), g, 0, deck - .005, 4.8 - i * .535);
  // waves in layers along both sides, each cut to a different rhythm
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const pts = [], n = 60, L = 10.8; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([-L / 2 + u * L, .5 - k * .27 + .14 * Math.sin(u * TAU * (5 + k) + k * 1.7) + .07 * Math.sin(u * TAU * 11 + k)]); } pts.push([L / 2, -.72], [-L / 2, -.72]); sheet(g, pts, sea[k + 1], s * (1.56 + k * .075), 1.75, -.3, 0, s * PI / 2, 0, .1); if (k === 1) for (let i = 0; i < 11; i++) lampBall(g, i % 2 ? 0x7af0e0 : 0xffc890, .085, s * 1.66, 2.12 + .1 * Math.sin(i * 2), 4.6 - i * .98, 1.3); }
  { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([-1.7 + u * 3.4, .62 + .16 * Math.sin(u * TAU * 3)]); } pts.push([1.6, -.8], [-1.6, -.8]); sheet(g, pts, sea[2], 0, 1.8, 5.16); sheet(g, pts.map(([a, b]) => [a * .95, b - .32]), sea[3], 0, 1.8, 5.27); sheet(g, pts, sea[2], 0, 1.8, -5.76, 0, PI); }
  // corals: branches, fans and brains, each a stack of card
  const branch = (h, w, seed) => { const r = srnd(seed), tips = 4, L = [], Rr = []; L.push([-.13 * w, 0]); for (let i = 0; i < tips; i++) { const y0 = h * (.25 + .18 * i), out = w * (.55 - .06 * i + r() * .1); L.push([-.12 * w, y0], [-out, y0 + h * .13], [-out - .03, y0 + h * .28], [-out + .16 * w, y0 + h * .28], [-.12 * w, y0 + h * .16]); Rr.push([.12 * w, y0 + h * .07], [out, y0 + h * .2], [out + .03, y0 + h * .34], [out - .16 * w, y0 + h * .34], [.12 * w, y0 + h * .22]); } return curvy([...L, [0, h * 1.08], ...Rr.reverse(), [.15 * w, 0]], 58); };
  const fan = (r) => { const p = []; for (let i = 0; i <= 26; i++) { const a = -.35 + i / 26 * (PI + .7); p.push([Math.cos(a) * r * (1 + .07 * Math.sin(i * 1.6)), r * .75 + Math.sin(a) * r * (1 + .07 * Math.sin(i * 1.6))]); } p.push([-.12, 0], [.12, 0]); return p; };
  const sway = [], beds = [0, 1, 2, 3].map(i => { const q = grp(g, 0, deck - .1, 0); sway.push([q, i * 1.7, [.022, .022, .035, .035][i]]); return q; }); let bed = 0; const plant = (kind, x, z, h, i, ry) => { const p = grp(beds[bed++ % 2], x, 0, z); p.rotation.y = ry; for (let k = 0; k < 3; k++) { const s = 1 - k * .24; if (kind === 'b') sheet(p, branch(h, h * .5, i + k * 7).map(([a, b]) => [a * s, b * s]), coral[(i + k * 2) % 6], 0, 0, k * .16); else sheet(p, fan(h * .5).map(([a, b]) => [a * s, b * s]), coral[(i + k) % 6], 0, 0, k * .15); } if (kind === 'f') for (let q = 0; q < 5; q++) { const a = .5 + q * .53; quiet(put(rbox(.05, h * .5, .03, .012), neon(0xffc890, .8), p, Math.cos(a) * h * .22, h * .36 + Math.sin(a) * h * .2, .42, 0, 0, a - PI / 2)); } return p; };
  plant('b', -1.15, -3.6, 3.6, 0, .5); plant('f', 1.1, -4.2, 3.1, 1, -.45); plant('b', 1.25, -2.6, 2.3, 2, -.7); plant('f', -1.3, -2.2, 1.7, 3, .8); plant('b', 0, -5.3, 4.3, 4, 0); plant('f', -1.45, 4.3, 1.25, 5, .9); plant('b', 1.45, 4.5, 1.6, 0, -.9); plant('b', -1.45, 1.4, 1.2, 2, 1.3); plant('f', 1.5, -.6, 1.1, 4, -1.3);
  // kelp ribbons
  for (let i = 0; i < 7; i++) { const p = grp(beds[2 + i % 2], [-1.4, 1.42, -.6, .75, -1.42, 1.35, .2][i], .1, [-4.9, -5.2, -5.5, -5.5, -1.3, -3.4, -5.55][i]), h = 2.6 + (i % 3) * .7, pts = []; for (let k = 0; k <= 12; k++) pts.push([-.15 + .12 * Math.sin(k * 1.1), k / 12 * h]); for (let k = 12; k >= 0; k--) pts.push([.13 + .12 * Math.sin(k * 1.1), k / 12 * h * 1.02]); sheet(p, pts, card([0x3fa070, 0x6cc088, 0x2f7f68][i % 3]), 0, 0, 0, 0, i * .7); }
  // the shoal: folded card fish on wires. The big one is held together by a paper clip
  const fish = (s, body, fin, big) => { const f = grp(g), pts = curvy([[1, 0], [.62, .42], [0, .55], [-.6, .26], [-.78, 0], [-.6, -.26], [0, -.55], [.62, -.42]], 34).map(p => [p[0] * s, p[1] * s]); for (const q of [-1, 1]) { const h = sheet(f, pts, body, 0, 0, 0, 0, q > 0 ? .16 : PI - .16, 0, .07); void h; } const tail = grp(f, -.7 * s, 0, 0); sheet(tail, [[0, .1], [-.55, .5], [-.42, 0], [-.55, -.5], [0, -.1]].map(p => [p[0] * s, p[1] * s]), fin, 0, 0, 0); for (const q of [-1, 1]) { for (let k = 0; k < 3; k++) put(slab(curvy([[-.05, .3], [.06, .3], [.1, 0], [.06, -.3], [-.05, -.3], [0, 0]].map(p => [p[0] * s, p[1] * s * (1 - k * .18)]), 14), .03, .008), fin, f, (.32 - k * .3) * s, 0, q * (.16 + .05 * (k ? 1 : .6)) * s, 0, q * .16); put(new THREE.CylinderGeometry(.11 * s, .11 * s, .03, 14).rotateX(PI / 2), edge, f, .58 * s, .12 * s, q * .15 * s); put(new THREE.CylinderGeometry(.055 * s, .055 * s, .04, 10).rotateX(PI / 2), sea[0], f, .6 * s, .12 * s, q * .165 * s); }
    sheet(f, [[-.35, 0], [.3, 0], [-.05, .36], [-.4, .3]].map(p => [p[0] * s, p[1] * s]), fin, 0, .5 * s, 0); if (big) { const c = [[.0, .7], [.5, .7], [.5, .5], [.02, .5], [.02, .62], [.42, .62]].map(p => V((p[0] - .3) * s, (p[1] - .15) * s, .24 * s)); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, false, 'catmullrom', .2), 24, .025, 5), clip, f); } return { f, tail }; };
  const shoal = [[1.15, coral[1], coral[2], true, 0], [.62, coral[3], coral[4], false, 1.6], [.55, sea[3], coral[0], false, 2.5], [.7, coral[2], coral[3], false, 3.6], [.5, coral[5], sea[2], false, 4.7]].map(([s, a, b, big, ph]) => Object.assign(fish(s, a, b, big), { ph, big }));
  // moon jellies as lamps
  const jel = [[-.9, 6.0, -4.2, .5], [.95, 5.6, -3.4, .4], [.1, 6.7, -5.0, .6]].map(([x, y, z, r], i) => { const p = grp(g, x, y, z); quiet(put(new THREE.SphereGeometry(r, 16, 8, 0, TAU, 0, PI * .55), neon([0x7af0e0, 0xffa0b8, 0xffd0a0][i], .45), p)); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, pts = []; for (let q = 0; q <= 6; q++) pts.push([.03 * Math.sin(q * 2) - .03, -q * .2 * r * 2], ); for (let q = 6; q >= 0; q--) pts.push([.03 * Math.sin(q * 2) + .05, -q * .2 * r * 2]); put(slab(pts, .02, .004), edge, p, Math.sin(a) * r * .6, .02, Math.cos(a) * r * .6, 0, a); } return [p, y, i]; });
  return finishCar('matisse', g, {
    deck, seat: [0, deck, 4.0], dancers: [[-.5, deck, 2.2], [.55, deck, .9], [-.55, deck, -.3], [.5, deck, 2.8]],
    poofers: [[-.6, deck, -5.6], [.6, deck, -5.6]], spotColor: 0x6ae8dc, nightMats: nm, wheels, Rw, glowM, len: 11.1, height: 7.4, lit: .5, lights: [[2.8, 1.4, 1, 0x2ee0d0, 4], [-2.8, 1.4, 1, 0x2ee0d0, 4], [0, deck + .6, -1.6, 0xff8a7a, 2], [0, 2, 7, 0x2ee0d0, 3]],
    update(dt, t) { for (const [p, ph, a] of sway) p.rotation.z = a * Math.sin(t * .9 + ph); for (const { f, tail, ph, big } of shoal) { const u = t * (big ? .26 : .34) + ph, rx = big ? 1.9 : 1.75, rz = big ? 3.0 : 3.4; f.position.set(Math.sin(u) * rx, deck + (big ? 3.5 : 2.7) + .5 * Math.sin(u * 2.3 + ph), -1.4 + Math.cos(u) * rz); f.rotation.y = Math.atan2(Math.sin(u) * rz, Math.cos(u) * rx); if (big) tail.rotation.y = .4 * Math.sin(t * 4 + ph); } for (const [p, y, i] of jel) { p.position.y = y + .25 * Math.sin(t * .8 + i * 2); const q = 1 + .08 * Math.sin(t * 1.6 + i * 2); p.scale.set(q, 2 - q, q); } },
  });
}

// ============================================================ registry
// four after long-gone painters, eight of our own. The type ids are old and stay (saves and the seeded world use them).
export const ART_CAR_TYPES_2 = [
  { type: 'wave', name: 'The Great Wave', artist: 'Katsushika Hokusai', build: buildWave },
  { type: 'kahlo', name: 'Marigold Garden', artist: 'The Altar Gardeners', build: buildMarigold },
  { type: 'klimt', name: 'The Golden Kiss', artist: 'Gustav Klimt', build: buildKlimt },
  { type: 'mondrian', name: 'Pixel Quilt', artist: 'Step Sixteen', build: buildPixelQuilt },
  { type: 'kandinsky', name: 'The Score', artist: 'The Sleeping Quartet', build: buildScore },
  { type: 'warhol', name: 'Sticker Bomb Bus', artist: 'Slow Mango & Sons', build: buildStickerBus },
  { type: 'haring', name: 'Chalk Dragon', artist: 'Detention Club', build: buildChalkDragon },
  { type: 'kusama', name: 'Lantern Gourd', artist: 'The Firefly Hotel', build: buildGourd },
  { type: 'scream', name: 'The Scream', artist: 'Edvard Munch', build: buildScream },
  { type: 'magritte', name: 'Cloud Commuter', artist: 'The 8:15 Society', build: buildCloudCommuter },
  { type: 'matisse', name: 'Paper Reef', artist: 'Two Pairs of Scissors', build: buildPaperReef },
  { type: 'seurat', name: 'Pointillist Parasol', artist: 'Georges Seurat', build: buildSeurat },
];
