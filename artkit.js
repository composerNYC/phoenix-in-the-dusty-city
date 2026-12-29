// artkit.js — the shared workshop for the big handmade things: art cars, the sculpture gardens, the Mirage, DJ Stadenco's bus.
//
// THE ONE PLACE WHERE THEIR SURFACES ARE MADE. Builders model with plain mat()/neon() colours; bake() then turns a finished prop
// into one "Painted Dust" surface: every opaque part (paint, wood, cloth, metal and neon trim) becomes a single mesh per moving
// piece, one draw call each. Colour, dust and shade live in the vertices, finish (roughness, metalness, glow) in the uv channel.
// To swap the light model or the surface families later, change artMat() and tone() here and nothing else.
//
// export initKit(api)                 api: the game's { neon } so glowing trim follows the night ramp
// export bake(b, o) -> b              o: { keep:[], anchors:[], probes:[ctx], height, dust }
//                                      lights:[[x, y, z, colour, strength]] painted onto the prop for the night, on top of what its own
//                                      glowing parts shed (every neon part lights its neighbours; no real lights are added)
// export artMat(double) -> material   vertexColors; uv = (roughness, metalness) or (.4, 2 + glow strength); lit = baked night light
// export chassis, torches, finishCar  what every art car shares
// export rbox, slab, puffy, hornTube, ringG, star, scallop, softDisc: chunky rounded shapes
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { lamp } from './gfx/lamps.js?v=5';

const PI = Math.PI, TAU = PI * 2;
export const HUE = { pink: 0xff4fa8, cyan: 0x46f1ff, sun: 0xffd23f, lime: 0xb4ff39, violet: 0x9b6bff, flame: 0xff6b35, mint: 0x2ee59d, lantern: 0xffb35a };

let neonRef = { emissiveIntensity: 1 }, API = null;
export function initKit(api, standIn) { if (standIn && API) return; API = api;   // standIn: a module that was used before its init brings a plain neon of its own, which must not take the game's away
  if (api && api.neon) neonRef = api.neon(0xffffff, 1); }
export const kitReady = () => !!API;
export const artNeon = (c, k = 1) => API.neon(c, k);

// ============================================================ the surface
const mats = [];
export function artMat(double) {
  const i = double ? 1 : 0; if (mats[i]) return mats[i];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1, side: double ? THREE.DoubleSide : THREE.FrontSide });
  m.name = 'painted-dust'; m.userData.art = true; if (!/[?&]look=old/.test(location.search)) m.userData.bt = 5;   /* gfx/batch.js draws this surface too: change the brush work there as well */ m.defines = Object.assign(m.defines || {}, { FX_NO_DUST: '' });   // brush work and dust are baked in, and must not swim as the car drives
  // the neon ramp runs from .7 (day) to 2.3 (night): night light is read off the same number
  const uNeon = { get value() { return neonRef.emissiveIntensity; }, set value(_) {} };
  m.onBeforeCompile = sh => {
    sh.uniforms.uNeon = uNeon;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lit;varying vec2 vFin;varying vec3 vObj;varying vec3 vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=uv;vObj=position;vLit=lit;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uNeon;varying vec2 vFin;varying vec3 vObj;varying vec3 vLit;
float akH(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float akN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(akH(i),akH(i+vec3(1,0,0)),f.x),mix(akH(i+vec3(0,1,0)),akH(i+vec3(1,1,0)),f.x),f.y),mix(mix(akH(i+vec3(0,0,1)),akH(i+vec3(1,0,1)),f.x),mix(akH(i+vec3(0,1,1)),akH(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      // brush work: long soft strokes and a little mottling, so no surface is one flat plastic colour
      .replace('#include <color_fragment>', `#include <color_fragment>
float akGlow=step(1.5,vFin.y)*(vFin.y-2.);
if(vFin.y<1.5){float b=akN(vObj*vec3(2.1,.7,2.1))*.6+akN(vObj*vec3(7.,2.2,7.)+9.)*.4;diffuseColor.rgb*=.88+.24*b;}else diffuseColor.rgb*=.25;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFin.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFin.y<1.5?vFin.y:0.;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vFin.y>1.5)totalEmissiveRadiance+=vColor.rgb*(akGlow*uNeon*.82);else totalEmissiveRadiance+=diffuseColor.rgb*vLit*clamp((uNeon-.7)/1.6,0.,1.);');
  };
  m.customProgramCacheKey = () => 'painted-dust';
  return (mats[i] = m);
}
// for instanced little things (they cannot be baked): colour per instance, and at night they hold some of their own light
export function crowdMat(rough = .35, glow = .4) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough }), u = { get value() { return neonRef.emissiveIntensity; }, set value(_) {} };
  m.onBeforeCompile = sh => { sh.uniforms.uNeon = u; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNeon;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(clamp((uNeon-.7)/1.6,0.,1.)*${glow.toFixed(2)});`); };
  m.customProgramCacheKey = () => 'crowd' + glow; return m;
}
const DUST = new THREE.Color(0xcdb38c), _c = new THREE.Color(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _m = new THREE.Matrix4();
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// the hand of the painter: darker and cooler toward the ground and underneath, warm on top, playa dust low down and on flat tops
function tone(out, base, p, n, o) {
  const h = ss(0, o.height, p.y), under = Math.max(0, -n.y), top = Math.max(0, n.y);
  const k = (.86 + .16 * h) * (1 - .3 * under) * (1 + .05 * top);
  out.copy(base); out.r *= k * (1 - .06 * under); out.g *= k * (1 - .04 * under); out.b *= k * (1 + .1 * under);
  const d = o.wheel ? .3 : cl(Math.pow(1 - cl(p.y / 2.1, 0, 1), 1.4) * .62 * (.55 + .45 * top) + top * .07, 0, .6) * o.dust;
  return out.lerp(DUST, d);
}
// what a plain material becomes: { rough, metal } or { glow }; null = leave it alone (textured, see-through, animated)
function finishOf(m) {
  if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.map || m.emissiveMap || m.normalMap || m.alphaMap || m.transparent || m.vertexColors || m.alphaTest > 0 || m.wireframe || m.userData.g0 != null || m.userData.own) return null;
  if (m.userData.k != null) return { glow: m.userData.k, c: m.emissive };
  if (m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0) return null;
  // the sky reflections are dim at night: a full metal would read as black, so metals keep some of their own colour
  return { rough: m.roughness, metal: Math.min(.62, m.metalness), c: m.color };
}
const PROBES = [{ night: 1, speed: 5 }, { night: 0, speed: 0 }, { night: .5, speed: 2 }];
export function bake(b, o = {}) {
  const g = b.g, kept = new Set((o.keep || []).filter(Boolean)), moving = new Set((o.anchors || []).filter(Boolean)), snap = new Map();
  g.traverse(q => { q.updateMatrix(); snap.set(q, [q.matrix.clone(), q.visible, q.material]); if (q.userData.keep && !q.isMesh) kept.add(q); });
  if (b.update) (o.probes || PROBES).forEach((c, i) => { b.update([.37, .41, .2][i % 3], 1.3 + i * 1.55, c); g.traverse(q => { const s = snap.get(q); if (!s) return; q.updateMatrix(); if (!s[0].equals(q.matrix) || s[1] !== q.visible || s[2] !== q.material) moving.add(q); }); });
  if (b.anims) for (const a of b.anims) if (a.o) moving.add(a.o);
  g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), box = new THREE.Box3().setFromObject(g), opt = { height: cl(o.height || b.height || box.max.y, 2, 9), dust: o.dust ?? 1, wheel: false };
  const buckets = new Map(), rel = new THREE.Matrix4(), list = [];
  g.traverse(q => {
    if (!q.isMesh || q.isInstancedMesh || q.isSkinnedMesh || q.morphTargetInfluences && q.morphTargetInfluences.length || kept.has(q) || !q.geometry.attributes.normal) return;
    for (let r = q.parent; r && r !== g; r = r.parent) if (kept.has(r)) return;
    const f = finishOf(q.material); if (!f) return;
    let anc = g; const self = moving.has(q) || q.children.length > 0; if (self) anc = q; else for (let r = q.parent; r && r !== g; r = r.parent) if (moving.has(r)) { anc = r; break; }
    list.push([q, f, anc, self]);
  });
  // baked night light: a few points along every glowing part, plus the lamps the builder asked for
  const lamps = []; for (const L of o.lights || []) { const c = new THREE.Color(L[3]); lamps.push([L[0], L[1], L[2], c.r * L[4], c.g * L[4], c.b * L[4]]); }
  for (const [q, f] of list) if (f.glow != null) {
    const pos = q.geometry.attributes.position; rel.copy(inv).multiply(q.matrixWorld); const bb = new THREE.Box3().setFromBufferAttribute(pos).applyMatrix4(rel), sz = bb.getSize(new THREE.Vector3()), long = Math.max(sz.x, sz.y, sz.z), mid = sz.x + sz.y + sz.z - long - Math.min(sz.x, sz.y, sz.z);
    const ns = cl(Math.ceil(long / 1.4), 1, 6), k = f.glow * (.05 + .3 * Math.min(1.2, long / ns) * Math.min(.8, .15 + mid));
    for (let i = 0; i < ns; i++) { if (ns === 1) bb.getCenter(_p); else _p.fromBufferAttribute(pos, Math.floor((i + .5) / ns * pos.count)).applyMatrix4(rel); lamps.push([_p.x, _p.y, _p.z, f.c.r * k, f.c.g * k, f.c.b * k]); }
  }
  while (lamps.length > 70) { const half = []; for (let i = 0; i < lamps.length; i += 2) { const a = lamps[i], b2 = lamps[i + 1]; half.push(b2 && Math.hypot(a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]) < 2.5 ? [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2, a[3] + b2[3], a[4] + b2[4], a[5] + b2[5]] : a[3] + a[4] + a[5] > (b2 ? b2[3] + b2[4] + b2[5] : 0) ? a : b2); } lamps.length = 0; lamps.push(...half); }
  for (const [q, f, anc, self] of list) {
    let geo = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry.clone();
    if (q.material.flatShading) geo.computeVertexNormals();
    rel.copy(inv).multiply(q.matrixWorld); _nm.getNormalMatrix(rel);
    const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2), lit = new Float32Array(n * 3);
    let w = false; for (let r = q; r && r !== g; r = r.parent) if (r.userData.wheel) w = true; opt.wheel = w;
    for (let i = 0; i < n; i++) {
      if (f.glow != null) { col[i * 3] = f.c.r; col[i * 3 + 1] = f.c.g; col[i * 3 + 2] = f.c.b; uv[i * 2] = .4; uv[i * 2 + 1] = 2 + f.glow; continue; }
      _p.fromBufferAttribute(pos, i).applyMatrix4(rel); _n.fromBufferAttribute(nor, i).applyMatrix3(_nm).normalize(); tone(_c, f.c, _p, _n, opt);
      col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; uv[i * 2] = cl(f.rough + (w ? .15 : ss(1.6, 0, _p.y) * .3), .1, 1); uv[i * 2 + 1] = f.metal;
      let r = 0, gg = 0, bl = 0;
      for (const L of lamps) { const dx = L[0] - _p.x, dy = L[1] - _p.y, dz = L[2] - _p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 60) continue; const d = Math.sqrt(d2) + 1e-4, e = (.22 + .78 * Math.max(0, (dx * _n.x + dy * _n.y + dz * _n.z) / d)) / (.35 + d2); r += L[3] * e; gg += L[4] * e; bl += L[5] * e; }
      const mx = Math.max(r, gg, bl), sq = mx > .8 ? (.8 + (mx - .8) * .35) / mx * (mx > 3 ? 3 / mx : 1) : 1, gain = 1.25 * (o.lit ?? 1), wh = (r + gg + bl) / 3 * .3;   // a third of the lamp light is plain, so paint keeps its own colour at night
      lit[i * 3] = (r * .7 + wh) * sq * gain; lit[i * 3 + 1] = (gg * .7 + wh) * sq * gain; lit[i * 3 + 2] = (bl * .7 + wh) * sq * gain;
    }
    if (!self) { _m.copy(anc.matrixWorld).invert().multiply(q.matrixWorld); geo.applyMatrix4(_m); if (_m.determinant() < 0) flip(geo, col, uv, lit); }
    const out = { p: geo.attributes.position.array, n: geo.attributes.normal.array, c: col, u: uv, l: lit, cast: q.castShadow }, dbl = q.material.side === THREE.DoubleSide;
    geo.dispose();
    if (self) { q.geometry = pack([out]); q.material = artMat(dbl); seal(q); continue; }
    const k = anc.uuid + dbl; if (!buckets.has(k)) buckets.set(k, { anc, dbl, parts: [], old: [] }); const bk = buckets.get(k); bk.parts.push(out); bk.old.push(q);
  }
  for (const bk of buckets.values()) {
    for (const q of bk.old) q.parent.remove(q);
    const me = new THREE.Mesh(pack(bk.parts), artMat(bk.dbl)); me.castShadow = bk.parts.some(p => p.cast); me.receiveShadow = true; seal(me); bk.anc.add(me);
  }
  // groups left empty cost nothing to draw but are walked every frame
  const dead = []; g.traverse(q => { if (q !== g && !q.isMesh && !q.isSprite && !q.isLight && !q.isPoints && !q.isLine && !moving.has(q) && !kept.has(q) && !q.children.length && !q.userData.anchor) dead.push(q); });
  if (!o.keepEmpty) for (const q of dead) q.parent && q.parent.remove(q);
  return b;
}
// game.js merges props again after they are built (compactProp) and would drop the painted colours; it leaves anything that
// carries a morph list alone, and an empty list costs nothing to draw
function seal(me) { me.morphTargetInfluences = []; }
function flip(geo, col, uv, lit) { // a mirrored part: turn its triangles back the right way
  const p = geo.attributes.position.array, n = geo.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) for (const [a, s] of [[p, 3], [n, 3], [col, 3], [lit, 3]]) for (let k = 0; k < s; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
  for (let i = 0; i < uv.length; i += 6) for (let k = 0; k < 2; k++) { const t = uv[i + 2 + k]; uv[i + 2 + k] = uv[i + 4 + k]; uv[i + 4 + k] = t; }
}
function pack(parts) {
  const out = new THREE.BufferGeometry(); let n = 0; for (const p of parts) n += p.p.length / 3;
  for (const [key, name, s] of [['p', 'position', 3], ['n', 'normal', 3], ['c', 'color', 3], ['u', 'uv', 2], ['l', 'lit', 3]]) { const a = new Float32Array(n * s); let o = 0; for (const p of parts) { a.set(p[key], o); o += p[key].length; } out.setAttribute(name, new THREE.BufferAttribute(a, s)); }
  out.computeBoundingSphere(); return out;
}

// ============================================================ chunky shapes
const GC = new Map(), memo = (k, f) => { let v = GC.get(k); if (!v) GC.set(k, v = f()); return v; };
// a box with soft, rounded edges (radius r), 108 triangles, smooth normals
export function rbox(w, h, d, r) {
  r = Math.min(r ?? Math.min(w, h, d) * .16, w * .49, h * .49, d * .49);
  return memo(`rb${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r.toFixed(3)}`, () => {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, nn = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      for (let a = 0; a < 3; a++) { const u = Math.round((p.getComponent(i, a) + .5) * 3); v[a] = [-H[a], -H[a] + r, H[a] - r, H[a]][u]; c[a] = cl(v[a], -H[a] + r, H[a] - r); }
      _n.set(v[0] - c[0], v[1] - c[1], v[2] - c[2]); if (_n.lengthSq() < 1e-9) _n.fromBufferAttribute(nn, i); _n.normalize();
      p.setXYZ(i, c[0] + _n.x * r, c[1] + _n.y * r, c[2] + _n.z * r); nn.setXYZ(i, _n.x, _n.y, _n.z);
    }
    return g;
  });
}
// a flat cut-out with puffy edges, centred on z = 0. pts: [[x, y], ...] or a THREE.Shape
export function slab(pts, depth = .3, bevel = .06, seg = 1, holes) {
  const s = pts.isShape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  if (holes) for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const d = Math.max(.01, depth - bevel * 2), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 10 });
  g.translate(0, 0, -d / 2); return softEdge(g);
}
// one bevel step, shaded smooth: the edge normals lean out, so it catches light like a rounded rim
function softEdge(g) { const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { _n.fromBufferAttribute(n, i); if (Math.abs(_n.z) > .95) continue; for (let k = 0; k < 3; k++) { const z = p.getZ(i + k); _p.set(_n.x, _n.y, Math.sign(z) * .9).normalize(); if (Math.abs(_n.z) > .1) n.setXYZ(i + k, _p.x, _p.y, _p.z); } } return g; }
// smooth closed outline through a few points
export function curvy(pts, n = 48) { return new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal').getPoints(n).slice(0, -1).map(v => [v.x, v.y]); }
// tapered tube along points; r: number, [start, end] or function of t
export function hornTube(pts, r, tubSeg = 16, radSeg = 8, caps = true) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2] || 0))), rf = typeof r === 'function' ? r : Array.isArray(r) ? t => r[0] + (r[1] - r[0]) * t : () => r;
  const g = new THREE.TubeGeometry(curve, tubSeg, 1, radSeg, false), pos = g.attributes.position, P = new THREE.Vector3(), Q = new THREE.Vector3();
  for (let i = 0; i <= tubSeg; i++) { const t = i / tubSeg; curve.getPointAt(t, P); const k = rf(t) * (caps && (i === 0 || i === tubSeg) ? .02 : 1); for (let j = 0; j <= radSeg; j++) { const q = i * (radSeg + 1) + j; Q.fromBufferAttribute(pos, q).sub(P).multiplyScalar(k).add(P); pos.setXYZ(q, Q.x, Q.y, Q.z); } }
  g.computeVertexNormals(); return g;
}
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
export function star(n, R, r, rot = PI / 2) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i / (n * 2) * TAU, q = i % 2 ? r : R; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return p; }
export function ell(rx, ry, n = 28, cx = 0, cy = 0) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; }
export const heart = (s) => curvy([[0, -s], [s * .75, -s * .1], [s * .9, s * .55], [s * .45, s * .85], [0, s * .45], [-s * .45, s * .85], [-s * .9, s * .55], [-s * .75, -s * .1]], 32);
// a lumpy hand-shaped ball: lump = how uneven, seed picks the shape
export function puffy(r, lump = .06, seed = 1, w = 18, h = 12) {
  const g = new THREE.SphereGeometry(r, w, h), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); const q = _p.clone().multiplyScalar(2.2 / r), k = 1 + lump * (Math.sin(q.x * 1.7 + seed) + Math.sin(q.y * 2.1 + seed * 2.3) + Math.sin(q.z * 1.9 + seed * .7)); p.setXYZ(i, _p.x * k, _p.y * k, _p.z * k); }
  g.computeVertexNormals(); return g;
}
export function lean(geo, x = 0, z = 0, taper = 0, h = 1) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h, k = 1 - taper * y; p.setX(i, p.getX(i) * k + x * y); p.setZ(i, p.getZ(i) * k + z * y); } geo.computeVertexNormals(); return geo; }

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
// a painted panel that also glows: map = emissive map. Add [m, day, night] to nightMats.
export function panelMat(t, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .12, roughness: .55 }, o)); }

// ============================================================ what every art car stands on
const SPOKE = new THREE.CylinderGeometry(.06, .1, .34, 6), CYL = new THREE.CylinderGeometry(1, 1, 1, 20), KNOB = new THREE.SphereGeometry(1, 10, 7), PL = new THREE.PlaneGeometry(1, 1);
const put = (geo, m, p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
const quiet = o => { o.castShadow = false; return o; };
let tyreG = null, rimG = null, ringG_ = null;
function wheelGeo() {
  if (tyreG) return;
  const prof = [[.6, -.27], [.86, -.3], [.97, -.23], [1, -.12], [1, .12], [.97, .23], [.86, .3], [.6, .27]];   // a fat soft tyre
  tyreG = lathe(prof, 26).rotateZ(PI / 2);
  rimG = lathe([[.64, -.27], [.6, -.29], [.55, -.2], [.5, -.12], [.2, -.16], [.14, -.24], [0, -.25]], 18).rotateZ(PI / 2);   // dished rim, one side
  ringG_ = new THREE.TorusGeometry(.6, .035, 5, 22).rotateY(PI / 2);
}
// { len, frameW, R, axles, halfW, glow, hub, paint, trim } -> { g, wheels, Rw, glowM }
export function chassis(o) {
  const g = new THREE.Group(), Rw = o.R || .75, fw = o.frameW || 2.4, L = o.len, mat = API.mat, neon = API.neon;
  const dark = mat(0x33291f, { roughness: .6 }), chrome = mat(0xdfe3ea, { roughness: .18, metalness: .9 }), rub = mat(0x1d1a18, { roughness: .92 }), paint = mat(o.paint ?? 0x3a2a52, { roughness: .34 });
  put(rbox(fw, .5, L, .12), dark, g, 0, Rw + .15, 0);
  // painted side sills with a chrome lip, tucked in just above the wheels' centres
  for (const s of [-1, 1]) { put(rbox(.16, .34, L * .97, .07), paint, g, s * (fw / 2 + .06), Rw + .2, 0); put(rbox(.1, .07, L * .97, .03), chrome, g, s * (fw / 2 + .13), Rw + .36, 0); if (o.glow != null) quiet(put(rbox(.09, .08, L * .93, .03), neon(o.glow, 1), g, s * (fw / 2 + .06), Rw - .02, 0)); }
  // bumpers with lamps
  if (o.bumpers !== false) for (const e of [-1, 1]) { const z = e * (L / 2 + .08); put(hornTube([[-fw * .56, 0, -e * .32], [-fw * .5, 0, 0], [0, 0, e * .1], [fw * .5, 0, 0], [fw * .56, 0, -e * .32]], .1, 14, 8), chrome, g, 0, Rw - .02, z);
    for (const s of [-1, 1]) { put(CYL, chrome, g, s * fw * .4, Rw + .24, z + e * .02, PI / 2).scale.set(.19, .16, .19); quiet(put(KNOB, neon(e > 0 ? 0xfff0c8 : 0xff3a4a, e > 0 ? 1.1 : .8), g, s * fw * .4, Rw + .24, z + e * .09)).scale.set(.14, .14, .07); } }
  wheelGeo(); const wheels = [], hubM = neon(o.hub ?? o.glow ?? HUE.sun, 1), rimM = o.rim != null ? mat(o.rim, { roughness: .3, metalness: .35 }) : chrome;
  for (const z of o.axles) {
    put(CYL, dark, g, 0, Rw, z, 0, 0, PI / 2).scale.set(.1, o.halfW * 2, .1);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * o.halfW, Rw, z); w.userData.wheel = true; g.add(w);
      put(tyreG, rub, w).scale.setScalar(Rw).multiply(new THREE.Vector3(1.05, 1, 1));
      put(rimG, rimM, w, 0, 0, 0, 0, s > 0 ? PI : 0).scale.setScalar(Rw);
      quiet(put(ringG_, hubM, w, s * Rw * .3)).scale.setScalar(Rw);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; put(SPOKE, rimM, w, s * Rw * .24, Math.cos(a) * Rw * .36, Math.sin(a) * Rw * .36, a).scale.setScalar(Rw / .75); }
      quiet(put(KNOB, hubM, w, s * Rw * .25)).scale.set(Rw * .12, Rw * .15, Rw * .15);
      wheels.push(w);
      if (o.fenders !== false) { const f = new THREE.CylinderGeometry(Rw * 1.2, Rw * 1.2, .5, 16, 1, true, -PI * .42, PI * .84).rotateZ(PI / 2).rotateX(-PI / 2); const m = put(f, mat(o.paint ?? 0x3a2a52, { roughness: .34, side: THREE.DoubleSide }), g, s * o.halfW, Rw, z); m.rotation.x = 0; put(new THREE.TorusGeometry(Rw * 1.2, .045, 5, 14, PI * .84).rotateZ(PI * .08).rotateY(PI / 2), chrome, g, s * (o.halfW + .25), Rw, z); }
    }
  }
  // a pool of coloured light on the ground, only there at night
  let glowM = null; if (o.glow != null && API.glowMap) { glowM = new THREE.MeshBasicMaterial({ map: API.glowMap, color: o.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); const p = quiet(put(PL, glowM, g, 0, .07, 0, -PI / 2)); p.receiveShadow = false; p.scale.set(fw * 3.6, L * 1.75, 1); p.userData.flat = true; p.renderOrder = 2; glowM.userData.pool = p; }
  return { g, wheels, Rw, glowM };
}
// flame horns: a turned brass bell on a post. The flame leaves from the lip (p.y + 1.15).
export function torches(g, pts) {
  const brass = API.mat(0xe0a93c, { roughness: .28, metalness: .8 }), base = API.mat(0x3a2c26, { roughness: .6 }), lip = API.neon(0xff7a2a, 1);
  const bell = memo('bell', () => lathe([[.001, 0], [.2, 0], [.22, .08], [.1, .16], [.085, .55], [.11, .7], [.2, .92], [.25, 1.08], [.22, 1.1], [.13, .9]], 16)), ring = memo('lip', () => new THREE.TorusGeometry(.235, .035, 6, 18).rotateX(PI / 2));
  for (const p of pts) { put(bell, brass, g, p[0], p[1], p[2]); put(CYL, base, g, p[0], p[1] + .04, p[2]).scale.set(.3, .08, .3); quiet(put(ring, lip, g, p[0], p[1] + 1.09, p[2])); p[1] += 1.15; }
  return pts;
}
const NOCTX = { night: 0, speed: 0 };
// the last step of every art car: flame horns, the coloured spot, one painted surface, and the shared update
export function finishCar(type, g, o) {
  for (const e of o.nightMats || []) e[0].userData.own = true;   // these follow the night by themselves
  const poofers = o.bareHorns ? o.poofers.map(p => [p[0], p[1] + 1.15, p[2]]) : torches(g, o.poofers), spot = lamp(o.spotColor, 0, 28, 2); spot.name = 'spot'; spot.position.set(0, o.deck + 3, o.spotZ || 0); g.add(spot);
  if (o.lasers) g.add(o.lasers);
  const nm = o.nightMats || [], sprites = o.sprites || [], wheels = o.wheels || [], Rw = o.Rw || .75, own = o.update, gl = o.glowM, pool = gl && gl.userData.pool; if (pool) delete gl.userData.pool;
  const update = (dt, t, ctx) => {
    ctx = ctx || NOCTX; const night = ctx.night || 0, sp = ctx.speed || 0;
    for (const w of wheels) w.rotation.x += sp * dt / Rw;
    for (const [m, lo, hi] of nm) m.emissiveIntensity = lo + (hi - lo) * night;
    for (const [s, op] of sprites) s.material.opacity = op * night;
    if (pool) { gl.opacity = night * .55; pool.visible = night > .05; }
    if (own) own(dt, t, ctx, night, sp);
  };
  update(0, 0, NOCTX); g.userData.artType = type;
  const car = { g, deck: o.deck, seat: o.seat, dancers: o.dancers, spot, poofers, anims: [], lasers: o.lasers || null, update, length: o.len, height: o.height };
  bake(car, { keep: [spot, o.lasers], anchors: o.anchors, height: Math.min(o.height, 8), lights: o.lights, lit: o.lit }); update(0, 0, NOCTX); return car;
}

// ============================================================ surfaces made of many small handmade pieces
export { put, quiet };
// cover a surface with separate little pieces: fn(u, v, out) gives the point at u, v (0..1). Every cell becomes its own pad.
// o: { gap: .06 (share of a cell), lift: .05 (thickness), puff: .04 (how much it bulges), nu, nv, seg: 3, skip(i, j), stagger }
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c2 = new THREE.Vector3(), _d = new THREE.Vector3();
export function tiles(fn, nu, nv, o = {}) {
  const gap = o.gap ?? .06, lift = o.lift ?? .05, puff = o.puff ?? .04, S = o.seg ?? 3, out = [];
  const at = (u, v, h, t) => { fn(u, v, t); if (!h) return t; const e = 1e-3; fn(u + e, v, _a); fn(u, v + e, _b); fn(u, v, _c2); _a.sub(_c2); _b.sub(_c2); _d.crossVectors(_a, _b).normalize(); return t.addScaledVector(_d, h * (o.inside ? -1 : 1)); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (o.skip && o.skip(i, j)) continue;
    const off = o.stagger && j % 2 ? .5 / nu : 0, u0 = (i + gap) / nu + off, u1 = (i + 1 - gap) / nu + off, v0 = (j + gap) / nv, v1 = (j + 1 - gap) / nv, P = [], idx = [], W = S + 1, t = new THREE.Vector3();
    for (let a = 0; a <= S; a++) for (let b = 0; b <= S; b++) { const x = a / S, y = b / S, edge = a === 0 || b === 0 || a === S || b === S, bx = Math.sin(x * PI), by = Math.sin(y * PI); at(u0 + (u1 - u0) * x, v0 + (v1 - v0) * y, edge ? lift * .55 : lift + puff * bx * by, t); P.push(t.x, t.y, t.z); }
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) { const k = a * W + b; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
    const rim = []; for (let a = 0; a < S; a++) rim.push(a * W); for (let b = 0; b < S; b++) rim.push(S * W + b); for (let a = S; a > 0; a--) rim.push(a * W + S); for (let b = S; b > 0; b--) rim.push(b);
    const base = P.length / 3; for (const r of rim) { const a = Math.floor(r / W) / S, b = (r % W) / S, gx = (.5 - a) * -.06, gy = (.5 - b) * -.06; at(u0 + (u1 - u0) * (a + gx * .5), v0 + (v1 - v0) * (b + gy * .5), -lift * .4, t); P.push(t.x, t.y, t.z); }
    for (let r = 0; r < rim.length; r++) { const q = (r + 1) % rim.length; idx.push(rim[r], rim[q], base + r, rim[q], base + q, base + r); }
    if (o.inside) for (let k = 0; k < idx.length; k += 3) { const x = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = x; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); out.push([g, i, j]);
  }
  return out;
}
// the same surface as one smooth skin, with uv running along u and v (for painted textures). capped: closes the two ends
export function skin(fn, nu, nv, ru = 1, rv = 1, capped = true) {
  const P = [], U = [], idx = [], t = new THREE.Vector3(), W = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { fn(i / nu, j / nv, t); P.push(t.x, t.y, t.z); U.push(i / nu * ru, j / nv * rv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = i * W + j; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j, b = nu * W + j; _a.fromBufferAttribute(n, a).add(_b.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, _a.x, _a.y, _a.z); n.setXYZ(b, _a.x, _a.y, _a.z); }   // no seam in the shading
  if (!capped) return g;
  const q = g.toNonIndexed(), pp = [], nn = [], uu = []; for (const e of [0, 1]) { const c = new THREE.Vector3(), ring = []; for (let i = 0; i < nu; i++) { const v = new THREE.Vector3(); fn(i / nu, e, v); c.add(v); ring.push(v); } c.multiplyScalar(1 / nu); const m = new THREE.Vector3(); fn(0, e ? .98 : .02, t); fn(0, e, m); const s = Math.sign(m.z - t.z) || (e ? 1 : -1); for (let i = 0; i < nu; i++) { const a = ring[i], b = ring[(i + 1) % nu], tri = s > 0 ? [c, a, b] : [c, b, a]; for (const w of tri) { pp.push(w.x, w.y, w.z); nn.push(0, 0, s); uu.push(w.x * .1, w.y * .1); } } }
  const o = new THREE.BufferGeometry(); for (const [nm, sz, ex] of [['position', 3, pp], ['normal', 3, nn], ['uv', 2, uu]]) { const a = q.attributes[nm].array, r = new Float32Array(a.length + ex.length); r.set(a); r.set(ex, a.length); o.setAttribute(nm, new THREE.BufferAttribute(r, sz)); } return o;
}
// a ruffled flower head: a ball whose surface is all petal edges
export function ruffle(r, petals = 7, seed = 1, w = 15, h = 7) { const g = new THREE.SphereGeometry(r, w, h, 0, TAU, 0, PI * .72), p = g.attributes.position; for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); const a = Math.atan2(_p.x, _p.z), y = _p.y / r, k = 1 + .13 * Math.sin(a * petals + Math.round((1 - y) * 5) * PI + seed) + .06 * Math.sin(y * 21); p.setXYZ(i, _p.x * k, _p.y * (.72 + .08 * Math.sin(a * petals)), _p.z * k); } g.computeVertexNormals(); return g; }
// surface functions for tiles(): a barrel along Z with a rounded-square section, a tent, a ball
export const barrelFn = (sect, z0, z1, a0 = -PI * .5, a1 = PI * 1.5) => (u, v, o) => { const z = z0 + (z1 - z0) * v, s = sect(v), a = a0 + (a1 - a0) * u, c = Math.cos(a), q = Math.sin(a), k = s.k || .8; return o.set((s.x || 0) + Math.sign(c) * Math.pow(Math.abs(c), k) * s.w, s.y + Math.sign(q) * Math.pow(Math.abs(q), k) * s.h, z); };
export const tentFn = (r0, y0, r1, y1, sag = .3, sectors = 0, scoop = 0) => (u, v, o) => { const a = u * TAU, r = r0 + (r1 - r0) * v, s = sectors ? 1 - scoop * Math.abs(Math.sin(a * sectors / 2)) * (1 - v) : 1; return o.set(Math.sin(a) * r * s, y0 + (y1 - y0) * v - Math.sin(v * PI) * sag, Math.cos(a) * r * s); };
export const ballFn = (rx, ry, rz, cx = 0, cy = 0, cz = 0, v0 = .04, v1 = .96) => (u, v, o) => { const a = u * TAU, p = (v0 + (v1 - v0) * v) * PI; return o.set(cx + Math.sin(a) * Math.sin(p) * rx, cy - Math.cos(p) * ry, cz + Math.cos(a) * Math.sin(p) * rz); };
// a string of little lamps along a sagging line: { wire, bulbs:[pos] }
export function garland(a, b, sag, n) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(A.clone().lerp(B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); } const c = new THREE.CatmullRomCurve3(pts), bulbs = []; for (let i = 0; i < n; i++) bulbs.push(c.getPointAt((i + .5) / n)); return { wire: new THREE.TubeGeometry(c, 14, .022, 4), bulbs }; }
export { lathe };

// ============================================================ paints and the small pieces everybody uses
const LAMP = new THREE.IcosahedronGeometry(1, 1), vec = (x, y, z) => new THREE.Vector3(x, y, z), UP = vec(0, 1, 0);
export function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
export function placeSeg(o, a, b, r) { const d = b.clone().sub(a), l = d.length() || 1e-4; o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)); o.scale.set(r, l, r); return o; }
export const PT = (c) => API.mat(c, { roughness: .3 }), WD = (c) => API.mat(c, { roughness: .8 }), CL = (c) => API.mat(c, { roughness: .92 }), MT = (c, r = .3) => API.mat(c, { roughness: r, metalness: .8 });
export const CHROME = () => MT(0xdfe3ea, .18), BRASS = () => MT(0xe0a93c, .28);
// a flat 2D cut-out standing on a car: pts, material, depth, place
export const cut = (p, pts, m, d, x, y, z, rx, ry, rz, bev) => put(slab(pts, d, bev ?? Math.min(.05, d * .3)), m, p, x, y, z, rx, ry, rz);
export function lampBall(p, c, r, x, y, z, k = 1) { const o = quiet(put(r < .16 ? LAMP : new THREE.SphereGeometry(1, 12, 9), API.neon(c, k), p, x, y, z)); o.scale.setScalar(r); return o; }
// a paper lantern: ribbed glowing body between two dark caps
export function paperLamp(p, c, r, x, y, z, k = .9) {
  const g = grp(p, x, y, z), geo = new THREE.SphereGeometry(r, 16, 10), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 + .05 * Math.cos(q.getY(i) / r * 14); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } geo.computeVertexNormals();
  quiet(put(geo, API.neon(c, k), g)); for (const s of [-1, 1]) put(CYL, WD(0x4a2a1c), g, 0, s * r * .97, 0).scale.set(r * .42, r * .16, r * .42); return g;
}
export function railing(p, pts, y, h, post, top) { for (let i = 0; i < pts.length - 1; i++) { const a = vec(pts[i][0], y + h, pts[i][1]), b = vec(pts[i + 1][0], y + h, pts[i + 1][1]), n = Math.max(1, Math.round(a.distanceTo(b) / 1.1)); for (let k = 0; k <= n; k++) { const q = a.clone().lerp(b, k / n); put(CYL, post, p, q.x, y + h / 2, q.z).scale.set(.055, h, .055); } const r = put(CYL, top, p); placeSeg(r, a, b, .07); } }


// ============================================================ the festival masks the crowd wears and hangs on poles
// Eight papier-mâché faces: sun, moon, fox, owl, cloud, cat, flower, wave. S: size of the square, k: which one.
export function playaMask(g, ox, oy, S, k) {
  const X = v => ox + v * S, Y = v => oy + v * S, ink = '#3a2036', el = (x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(X(x), Y(y), rx * S, ry * S, a, 0, TAU); g.fill(); }, li = (p, c, w) => { g.strokeStyle = c; g.lineWidth = w * S; g.beginPath(); p.forEach((q, i) => q.length > 2 ? g.quadraticCurveTo(X(q[0]), Y(q[1]), X(q[2]), Y(q[3])) : i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.stroke(); },
    po = (p, c, r = .03) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = r * 2 * S; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.closePath(); g.fill(); g.stroke(); },
    eyes = (y = .47, d = .15, r = .055, lid) => { for (const s of [-1, 1]) { if (lid) li([[.5 + s * d - r, y], [.5 + s * d, y + r * 1.5, .5 + s * d + r, y]], ink, .022); else { el(.5 + s * d, y, r * 1.25, r * 1.45, '#fffaf0'); el(.5 + s * d + r * .2, y + r * .2, r * .72, r * .85, ink); el(.5 + s * d - r * .1, y - r * .25, r * .24, r * .24, '#fff'); } } },
    smile = (y = .66, w = .1, h = .07) => li([[.5 - w, y], [.5, y + h * 2, .5 + w, y]], ink, .024), cheeks = (c, y = .6, d = .24) => { for (const s of [-1, 1]) el(.5 + s * d, y, .055, .042, c); };
  g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.rect(ox, oy, S, S); g.clip();
  switch (((k % 8) + 8) % 8) {
    case 0: for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = a + .15, r = i % 2 ? .46 : .4; po([[.5 + Math.cos(a - .14) * .33, .5 + Math.sin(a - .14) * .33], [.5 + Math.cos(q) * r, .5 + Math.sin(q) * r], [.5 + Math.cos(a + .2) * .33, .5 + Math.sin(a + .2) * .33]], i % 2 ? '#ff7a4a' : '#ffb03a', .012); } el(.5, .5, .33, .33, '#ffd65a'); el(.5, .44, .27, .2, 'rgba(255,255,255,.25)'); eyes(.46, .13, .05); cheeks('#ff9a6a', .57, .2); smile(.6, .1, .07); break;
    case 1: el(.5, .5, .42, .44, '#5a62b8'); el(.42, .5, .33, .42, '#e6e9ff'); el(.3, .3, .05, .045, '#c3c9f2'); el(.36, .76, .04, .035, '#c3c9f2'); eyes(.47, .13, .055, true); cheeks('#f0a8c8', .57, .2); smile(.63, .06, .04); for (const [x, y, r] of [[.78, .3, .025], [.84, .52, .018], [.76, .7, .022]]) el(x, y, r, r, '#ffe9a0'); break;
    case 2: for (const s of [-1, 1]) { po([[.5 + s * .4, .1], [.5 + s * .1, .28], [.5 + s * .42, .42]], '#e8743a'); po([[.5 + s * .35, .19], [.5 + s * .2, .29], [.5 + s * .36, .36]], '#5a2f3a', .01); } po([[.1, .42], [.5, .24], [.9, .42], [.5, .9]], '#f0853f', .05); po([[.16, .5], [.44, .56], [.5, .86]], '#fff0dc', .02); po([[.84, .5], [.56, .56], [.5, .86]], '#fff0dc', .02); eyes(.48, .16, .045); el(.5, .87, .05, .038, ink); li([[.5, .3], [.5, .42]], '#ffd23f', .03); break;
    case 3: for (const s of [-1, 1]) po([[.5 + s * .38, .06], [.5 + s * .08, .24], [.5 + s * .4, .36]], '#6a4a9a'); el(.5, .54, .41, .4, '#8a66c0'); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) li([[.3 + i * .1 - .035, .8 + j * .06], [.3 + i * .1, .84 + j * .06, .3 + i * .1 + .035, .8 + j * .06]], '#d8c4f4', .014); for (const s of [-1, 1]) { el(.5 + s * .18, .47, .16, .16, '#ffd98a'); el(.5 + s * .18, .47, .115, .115, '#fffaf0'); el(.5 + s * .165, .48, .06, .065, ink); el(.5 + s * .15, .455, .02, .02, '#fff'); } po([[.44, .56], [.56, .56], [.5, .69]], '#ff9f3a', .012); break;
    case 4: for (const [x, y, r] of [[.26, .56, .19], [.42, .36, .22], [.64, .38, .2], [.77, .57, .17], [.5, .62, .24]]) el(x, y, r, r * .95, '#dff1ff'); el(.48, .4, .2, .1, '#ffffff'); eyes(.5, .13, .05, true); cheeks('#ffb0cc', .6, .22); el(.5, .66, .04, .05, '#5a6a9a'); for (const [x, y] of [[.3, .86], [.5, .92], [.7, .86]]) el(x, y, .022, .038, '#6ac0f0'); break;
    case 5: for (const s of [-1, 1]) { po([[.5 + s * .36, .08], [.5 + s * .1, .24], [.5 + s * .4, .4]], '#2ea89a'); po([[.5 + s * .33, .17], [.5 + s * .2, .26], [.5 + s * .35, .33]], '#ffb0c8', .008); } el(.5, .54, .41, .37, '#3cc0ae'); for (const y of [.24, .3]) li([[.42, y], [.5, y + .05, .58, y]], '#1f7a78', .026); for (const s of [-1, 1]) { el(.5 + s * .17, .49, .09, .1, '#ffe98a'); el(.5 + s * .17, .49, .028, .085, ink); for (const d of [-.03, .03]) li([[.5 + s * .2, .65], [.5 + s * .4, .63 + d * 1.6]], '#eafff8', .012); } po([[.47, .6], [.53, .6], [.5, .635]], '#ff6a9a', .01); li([[.4, .69], [.45, .76, .5, .68], [.55, .76, .6, .69]], ink, .022); break;
    case 6: for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; el(.5 + Math.cos(a) * .3, .5 + Math.sin(a) * .3, .15, .105, i % 2 ? '#ff8ac0' : '#ff6aa8', a); } el(.5, .5, .26, .26, '#ffe08a'); eyes(.47, .1, .042); smile(.58, .07, .05); cheeks('#ff9a7a', .56, .16); break;
    default: el(.5, .54, .41, .4, '#2f78c8'); for (let j = 0; j < 3; j++) li([[.1, .7 + j * .1], [.23, .62 + j * .1, .36, .7 + j * .1], [.5, .78 + j * .1, .64, .7 + j * .1], [.78, .62 + j * .1, .9, .7 + j * .1]], j % 2 ? '#8ad4f4' : '#d8f4ff', .03); for (const [x, y, r] of [[.22, .26, .1], [.38, .17, .12], [.56, .16, .1], [.72, .23, .11]]) el(x, y, r, r, '#f4fbff'); eyes(.45, .15, .052); cheeks('#7ab8f0', .56, .24); smile(.55, .07, .04);
  }
  g.restore();
}
