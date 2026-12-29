// gfx/surface.js — which hand paints a surface, and soft edges on every box.
//   famOf(material)      1 cloth, 2 wood, 3 gloss paint, 4 bare metal, 5 soft, 6 plaster, 7 glow (gfx/shade.js draws them)
//   tag(material, name)  say it yourself: 'canvas' 'wood' 'paint' 'metal' 'soft' 'plaster' 'glow'
//   prep(mesh, tier)     for each mesh before the city is baked (game.js bakeStatic): rounds plain boxes and coarse posts, and hands
//                        glowing things to the light field (lightfield.js). Returns the mesh's family
//   soften(root)         the same rounding for a prop that is not baked
//   paintFam(geo, fam)   writes the family on every corner, for shapes that are merged with others
// mesh.userData.raw = true keeps a box as it is. Shapes only: collisions are separate data and never change.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { q, OLD } from './look.js?v=8';
import * as LF from './lightfield.js?v=7';

const NAMES = { canvas: 1, wood: 2, paint: 3, metal: 4, soft: 5, plaster: 6, glow: 7 }, _h = { h: 0, s: 0, l: 0 };
export const tag = (m, name) => { m.userData.fam = NAMES[name] || 0; return m; };
export function famOf(m) {
  const u = m.userData; if (u.fam) return u.fam; if (OLD || !m.isMeshStandardMaterial) return 0; if (u.k != null) return 7; if (u.glow) return 1;
  const e = m.emissive; if (m.emissiveIntensity > .3 && e.r + e.g + e.b > .3) return 7; if (m.metalness > .5) return 4; if (m.vertexColors || m.map) return 0;
  m.color.getHSL(_h, THREE.SRGBColorSpace); const h = _h.h * 360; if (m.roughness >= .55 && h > 14 && h < 46 && _h.s > .16 && _h.s < .68 && _h.l < .6 && _h.l > .08) return 2;   // browns and tans of planks and poles
  if (m.roughness >= .88) return 1; return m.roughness < .45 ? 3 : 6;
}

// a box whose edges are cut by a small chamfer, with the big faces' own normals at the corners: the light runs smoothly over the
// edge, as if it were round. 24 corners, 44 triangles. (w, h, d): its size in metres where it stands; the result fits a box `g` as it is
const boxes = new Map();
function rounded(g, w, h, d, r) {
  const p = g.parameters, key = [p.width, p.height, p.depth, Math.round(w / r * 4), Math.round(h / r * 4), Math.round(d / r * 4)].join(); let o = boxes.get(key); if (o) return o;
  const H = [p.width / 2, p.height / 2, p.depth / 2], C = [r * p.width / w, r * p.height / h, r * p.depth / d], pos = [], nor = [], uv = [], idx = [], at = (a, sx, sy, sz) => a * 8 + (sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0);
  for (let a = 0; a < 3; a++) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {   // on the face that looks along axis a
    const s = [sx, sy, sz], v = s.map((k, i) => k * (i === a ? H[i] : H[i] - C[i])); pos.push(...v); nor.push(a === 0 ? sx : 0, a === 1 ? sy : 0, a === 2 ? sz : 0);
    uv.push(a === 0 ? .5 - sx * sz * .5 : a === 1 ? sx * .5 + .5 : sx * sz * .5 + .5, a === 1 ? .5 - sy * sz * .5 : sy * .5 + .5);
  }
  const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], tri = (a, b, c) => { const A = P(a), B = P(b), D = P(c), u = B.map((v, i) => v - A[i]), v = D.map((v, i) => v - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n[0] * (A[0] + B[0] + D[0]) + n[1] * (A[1] + B[1] + D[1]) + n[2] * (A[2] + B[2] + D[2]) > 0 ? idx.push(a, b, c) : idx.push(a, c, b); }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) quad(...S.map(([u, v]) => a === 0 ? at(0, s, u, v) : a === 1 ? at(1, u, s, v) : at(2, u, v, s)));   // six faces
  for (const u of [-1, 1]) for (const v of [-1, 1]) {   // twelve edges
    quad(at(1, -1, u, v), at(1, 1, u, v), at(2, 1, u, v), at(2, -1, u, v)); quad(at(0, u, -1, v), at(0, u, 1, v), at(2, u, 1, v), at(2, u, -1, v)); quad(at(0, u, v, -1), at(0, u, v, 1), at(1, u, v, 1), at(1, u, v, -1));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at(0, x, y, z), at(1, x, y, z), at(2, x, y, z));   // eight corners
  o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); boxes.set(key, o); return o;
}
const cyls = new Map(), col = (e, i) => Math.hypot(e[i], e[i + 1], e[i + 2]);
function shape(o, least) {
  const g = o.geometry, p = g && g.parameters; if (!p || o.userData.raw || o.material.transparent || o.material.userData && o.material.userData.raw) return; const e = o.matrixWorld.elements;
  if (g.type === 'BoxGeometry' && p.widthSegments === 1 && p.heightSegments === 1 && p.depthSegments === 1 && !(o.material.map || o.material.emissiveMap)) {
    const w = col(e, 0) * p.width, h = col(e, 4) * p.height, d = col(e, 8) * p.depth, m = Math.min(w, h, d); if (m < least || m < .08 || Math.max(w, h, d) > 60) return;
    o.geometry = rounded(g, w, h, d, Math.min(.15, Math.max(.02, m * .07)));
  } else if (g.type === 'CylinderGeometry' && p.radialSegments === 12 && p.heightSegments === 1 && !p.openEnded && Math.max(p.radiusTop * col(e, 0), p.radiusBottom * col(e, 0)) > .4 && !(o.material.flatShading)) {
    const key = [p.radiusTop, p.radiusBottom, p.height].join(); let c = cyls.get(key); if (!c) cyls.set(key, c = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 20)); o.geometry = c;
  }
}
export function prep(o, tier) {
  if (OLD) return 0; const m = o.material; if (!o.isMesh || Array.isArray(m)) return 0; LF.harvest(o);
  const b = q().bevel; if (b) shape(o, tier === 'small' ? Math.max(b, .3) : b); const fam = famOf(m); if (fam === 1) tarp(o); return fam;
}
// flat cloth overhead: its colour lies on the ground below (ground.js, late)
export const shades = [];
function tarp(o) {
  const g = o.geometry, e = o.matrixWorld.elements; if (e[13] < 1.8 || e[13] > 6) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, s = [col(e, 0) * (b.max.x - b.min.x), col(e, 4) * (b.max.y - b.min.y), col(e, 8) * (b.max.z - b.min.z)], y = [e[1] / col(e, 0), e[5] / col(e, 4), e[9] / col(e, 8)], up = y.findIndex(v => Math.abs(v) > .9);
  if (up < 0 || s[up] > .5) return; const a = up === 0 ? 1 : 0, c = up === 2 ? 1 : 2; if (s[a] < 1.6 || s[c] < 1.6 || s[a] > 40 || s[c] > 40) return; shades.push({ x: e[12], z: e[14], w: s[a], d: s[c], rot: Math.atan2(-e[a * 4 + 2], e[a * 4]), color: '#' + o.material.color.getHexString() });
}
export function paintFam(g, fam) { g.setAttribute('fam', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(fam), 1)); return g; }
export function soften(root) { if (OLD || !q().bevel) return; root.updateMatrixWorld(true); root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry) shape(o, Math.max(.12, q().bevel)); }); }
