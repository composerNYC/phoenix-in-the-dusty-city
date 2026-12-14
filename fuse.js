// fuse.js — fewer draw calls, same picture.
// A sculpture, an art car or a camp is built from dozens of small meshes, and each one costs the CPU a draw call.
// Seen from a little way off, each prop's unmoving parts are drawn as one fused mesh instead. Paint, roughness, metal and
// glow ride along per vertex, so parts with different finishes can share that mesh.
// Nothing is removed from the scene: the originals are only skipped while the fused copy stands in. A part that moves,
// hides or changes color drops out of the fused copy and draws itself from then on.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

const NEAR = 25;                  // closer than this (meters from the prop's edge) the original parts are drawn
const K_MAX = 16;                 // glow strengths are stored as 0..1 of this
const roots = [], uni = { uNeon: { value: 1 }, uNight: { value: 0 } };
const mats = {}; let G = null, cursor = 0, frame = 0;
const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3();
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function fusedMat(side) {
  if (mats[side]) return mats[side];
  const m = mats[side] = new THREE.MeshStandardMaterial({ color: 0xffffff, side });
  m.userData.fxWrapped = true;
  m.onBeforeCompile = sh => {
    G.fxUniforms(sh); sh.uniforms.uNeon = uni.uNeon; sh.uniforms.uNight = uni.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 fCol,fEm,fK;varying vec4 vFCol,vFEm;uniform float uNeon,uNight;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFCol=fCol;vFEm=vec4(fEm.rgb*(fK.x+fK.y*uNeon+fK.z*uNight)*${K_MAX}.0,fEm.a);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFCol,vFEm;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vFCol.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFCol.a;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFEm.a;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vFEm.rgb;');
  };
  m.customProgramCacheKey = () => 'fused';
  return m;
}

// What a plain material looks like, or null if it can't be expressed per vertex (textures, see-through, custom shaders).
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'lightMap', 'bumpMap', 'displacementMap', 'envMap'];
function plain(m) {
  if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.alphaTest > 0 || m.wireframe || m.side === THREE.BackSide) return null;
  if (m.envMapIntensity !== 1 || !m.fog || !m.depthWrite || !m.depthTest || !m.toneMapped || m.polygonOffset || !m.visible) return null;
  for (const k of MAPS) if (m[k]) return null;
  const unified = G.unified.has(m), farGlow = m === G.farGlow();
  if (own(m, 'onBeforeCompile') && !unified && !farGlow) return null;
  if (m.vertexColors && !unified && !farGlow) return null;
  if (Math.max(m.color.r, m.color.g, m.color.b) > 1) return null;
  let base = 0, neon = 0, glow = 0;
  if (G.neonMats.includes(m)) { neon = m.userData.k || 1; if (Math.abs(m.emissiveIntensity - uni.uNeon.value * neon) > .02) return null; }
  else if (G.glowMats.has(m)) glow = m.userData.glow || 0;
  else base = m.emissiveIntensity;
  return { base, neon, glow, vc: !!m.vertexColors, emVc: unified && (neon || glow), emis: farGlow };
}
const look = (m, p) => p ? m.color.getHex() + ',' + m.emissive.getHex() + ',' + (p.neon || p.glow ? '' : m.emissiveIntensity) + ',' + m.roughness + ',' + m.metalness : '';

// position, normal (and uv) as plain numbers in the prop's own space
function shape(o, rel, uv, flat) {
  let src = o.geometry; if (flat && src.index) src = src.toNonIndexed();
  const a = src.attributes, n = a.position.count, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { _v.fromBufferAttribute(a.position, i).applyMatrix4(rel); pos[i * 3] = _v.x; pos[i * 3 + 1] = _v.y; pos[i * 3 + 2] = _v.z; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = new Int16Array(n * 4);
  if (flat) g.computeVertexNormals(); else _n3.getNormalMatrix(rel);
  for (let i = 0; i < n; i++) {
    if (flat) _v.fromBufferAttribute(g.attributes.normal, i); else _v.fromBufferAttribute(a.normal, i).applyMatrix3(_n3).normalize();
    nor[i * 4] = _v.x * 32767; nor[i * 4 + 1] = _v.y * 32767; nor[i * 4 + 2] = _v.z * 32767;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  if (uv) { const t = new Float32Array(n * 2); if (a.uv) for (let i = 0; i < n; i++) { t[i * 2] = a.uv.getX(i); t[i * 2 + 1] = a.uv.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); }
  const ix = new Uint32Array(src.index ? src.index.count : n); for (let i = 0; i < ix.length; i++) ix[i] = src.index ? src.index.getX(i) : i;
  g.setIndex(new THREE.BufferAttribute(ix, 1));
  return g;
}
function paint(g, o, m, p) {
  const n = g.attributes.position.count, sa = o.geometry.attributes, U = v => Math.round(Math.min(1, Math.max(0, v)) * 65535);
  const flat = m.flatShading && o.geometry.index, at = i => flat ? o.geometry.index.getX(i) : i;
  const col = new Uint16Array(n * 4), em = new Uint16Array(n * 4), k = new Uint16Array(n * 4), E = m.emissive, vc = p.vc && sa.color, ve = p.emis && sa.emis;
  for (let i = 0; i < n; i++) {
    const j = at(i), none = p.vc ? 0 : 1, r = vc ? vc.getX(j) : none, gg = vc ? vc.getY(j) : none, b = vc ? vc.getZ(j) : none;
    col[i * 4] = U(m.color.r * r); col[i * 4 + 1] = U(m.color.g * gg); col[i * 4 + 2] = U(m.color.b * b); col[i * 4 + 3] = U(m.roughness);
    let er = E.r, eg = E.g, eb = E.b; if (p.emVc) { er *= r; eg *= gg; eb *= b; } if (ve) { er *= ve.getX(j); eg *= ve.getY(j); eb *= ve.getZ(j); }
    const top = Math.max(1, er, eg, eb);
    em[i * 4] = U(er / top); em[i * 4 + 1] = U(eg / top); em[i * 4 + 2] = U(eb / top); em[i * 4 + 3] = U(m.metalness);
    k[i * 4] = U(p.base * top / K_MAX); k[i * 4 + 1] = U(p.neon * top / K_MAX); k[i * 4 + 2] = U(p.glow * top / K_MAX);
  }
  g.setAttribute('fCol', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('fEm', new THREE.BufferAttribute(em, 4, true)); g.setAttribute('fK', new THREE.BufferAttribute(k, 4, true));
}

const usable = o => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.isBatchedMesh && !Array.isArray(o.material) && o.frustumCulled && o.renderOrder === 0 && o.layers.mask === 1 &&
  !o.morphTargetInfluences && !own(o, 'onBeforeRender') && !o.customDepthMaterial && !o._live && o.geometry.attributes.position && o.geometry.attributes.normal && o.geometry.drawRange.count === Infinity;
// is this part on show, and has nothing between it and the prop's root ever moved?
function settled(o, g) { for (let q = o; q !== g; q = q.parent) { if (!q || !q.visible || q._moved || q.isBone) return false; } return true; }

function build(R) {
  for (const s of R.src) s.o._fuse = null;
  for (const m of R.meshes) { m.geometry.dispose(); R.g.remove(m); }
  R.src = []; R.meshes = []; R.dirty = false; R.on = false; R.built = true;
  const B = new Map();
  R.g.updateWorldMatrix(true, false); _inv.copy(R.g.matrixWorld).invert();
  R.g.traverse(o => {
    if (o !== R.g) o._root = R;
    if (o._fused || !usable(o) || !settled(o, R.g)) return;
    const m = o.material, p = plain(m);
    if (!p && (m.transparent || m.vertexColors || own(m, 'onBeforeCompile') || !m.visible || o.geometry.attributes.uv1 || o.geometry.attributes.tangent)) return;
    const key = (p ? 'P' + m.side : m.uuid) + '|' + (o.castShadow ? 1 : 0);
    if (!B.has(key)) B.set(key, { p: !!p, mat: p ? fusedMat(m.side) : m, cast: o.castShadow, list: [] });
    B.get(key).list.push({ o, p });
  });
  for (const b of B.values()) {
    if (b.list.length < 2) continue;
    const geos = [], used = [];
    for (const { o, p } of b.list) {
      // matrix from the part up to the root, without trusting world matrices of things that were hidden
      _m.identity(); for (let q = o; q !== R.g; q = q.parent) { if (q.matrixAutoUpdate) q.updateMatrix(); _m.premultiply(q.matrix); }
      if (_m.determinant() <= 0) continue;
      const g = shape(o, _m, !p, o.material.flatShading && !!p); if (p) paint(g, o, o.material, p);
      geos.push(g); used.push({ o, m: o.material, look: look(o.material, p), p: !!p });
    }
    if (geos.length < 2) continue;
    const mg = mergeGeometries(geos, false); if (!mg) continue;
    mg.computeBoundingSphere();
    const mesh = new THREE.Mesh(mg, b.mat); mesh._fused = true; mesh.raycast = () => {}; mesh.castShadow = b.cast; mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'fused';
    R.g.add(mesh); R.meshes.push(mesh); for (const u of used) { u.o._fuse = R; R.src.push(u); }
  }
  if (R.meshes.length) {
    const s = R.sphere = new THREE.Sphere(); const bx = new THREE.Box3(), t = new THREE.Box3();
    for (const m of R.meshes) { m.geometry.computeBoundingBox(); bx.union(t.copy(m.geometry.boundingBox)); } bx.getBoundingSphere(s);
  }
}
// the cheap check that catches what movement can't show: hidden parts, swapped or repainted materials
function verify(R) {
  let bad = false;
  for (const s of R.src) {
    const o = s.o; let ok = o.material === s.m;
    if (ok) for (let q = o; q !== R.g; q = q.parent) if (!q || !q.visible) { ok = false; break; }
    if (ok && s.p) { const p = plain(s.m); ok = !!p && look(s.m, p) === s.look; }
    if (!ok) { o._live = true; bad = true; }
  }
  if (bad) { R.dirty = true; R.wait = frame + 1; show(R, false); }
}
function show(R, on) { R.on = on; for (const m of R.meshes) m.visible = on; }

// called by the matrix pass when something under a fused prop changes place
export function moved(o) { o._moved = true; const R = o._root; if (R && !R.dirty && R.built) { let hit = false; for (const s of R.src) { for (let q = s.o; q && q !== R.g; q = q.parent) if (q === o) { hit = true; break; } if (hit) break; } if (hit) { R.dirty = true; R.wait = frame + 45; show(R, false); } } }

// The baked city tiles: one mesh per tile and tier instead of one per paint finish.
function fuseBaked() {
  const B = new Map(), id = new THREE.Matrix4();
  for (const b of G.baked) {
    const o = b.m; if (!o.isMesh || !o.geometry.attributes.normal) continue; const p = plain(o.material); if (!p) continue;
    const key = b.tier + '|' + (b.cell !== undefined ? b.cell : Math.floor(b.c.x / 80) + ':' + Math.floor(b.c.z / 80)) + '|' + o.material.side + '|' + o.castShadow;
    if (!B.has(key)) B.set(key, []); B.get(key).push({ b, p });
  }
  for (const L of B.values()) {
    if (L.length < 2) continue;
    const geos = L.map(({ b, p }) => { const g = shape(b.m, id, false, b.m.material.flatShading); paint(g, b.m, b.m.material, p); return g; });
    const mg = mergeGeometries(geos, false); if (!mg) continue; mg.computeBoundingSphere();
    const o0 = L[0].b.m, m = new THREE.Mesh(mg, fusedMat(o0.material.side)); m.castShadow = o0.castShadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    for (const { b } of L) { G.scene.remove(b.m); b.m.geometry.dispose(); G.baked.splice(G.baked.indexOf(b), 1); }
    G.scene.add(m); G.baked.push({ m, c: mg.boundingSphere.center, r: mg.boundingSphere.radius, tier: L[0].b.tier, cell: L[0].b.cell });
  }
}

export function initFuse(ctx) {
  G = ctx; setNight(G.night());
  try { fuseBaked(); } catch (e) { console.warn('fuse tiles', e); }
  const add = g => { if (g && g.children.length > 1 || g && g.children.some(c => c.children.length)) roots.push({ g, src: [], meshes: [], built: false, dirty: false, on: false, wait: 0, sphere: null }); };
  const cars = new Set();
  for (const v of G.artCars) if (v.lod) { cars.add(v.g); add(v.lod.near); add(v.lod.far); add(v.lod.sh); }
  for (const o of G.scene.children) if (!o.isMesh && !o.isLight && !o.isSprite && !o.isPoints && !o.isCamera && !cars.has(o) && o !== G.skip()) add(o);
}
export function setNight(n) { uni.uNight.value = n; uni.uNeon.value = .7 + (2.3 - .7) * n; }
export function update(cam) {
  if (!G || off) return; frame++; setNight(G.night()); let made = 0; const cp = cam.position;
  for (let i = 0; i < roots.length; i++) {
    const R = roots[i], g = R.g; if (!g.parent) continue;
    if (g._far || g.parent._far) { if (R.on) show(R, false); continue; }
    const shadowOnly = g.name === 'shadowProxy';
    if (!shadowOnly) { let vis = true; for (let q = g; q; q = q.parent) if (!q.visible) { vis = false; break; } if (!vis) continue; }
    else if (!g.userData.want) continue;
    if (!R.built || R.dirty) {
      if (made || frame < R.wait || frame < 30) continue;
      // props are fused one at a time, the first time they are seen from far enough away
      if (!shadowOnly && Math.hypot(g.matrixWorld.elements[12] - cp.x, g.matrixWorld.elements[14] - cp.z) < NEAR) continue;
      made = 1; try { build(R); } catch (e) { console.warn('fuse', e); R.built = true; R.dirty = false; R.src = []; }
    }
    if (!R.meshes.length) continue;
    let on = true;
    if (!shadowOnly) { _c.copy(R.sphere.center).applyMatrix4(g.matrixWorld); const d = _c.distanceTo(cp) - R.sphere.radius * g.matrixWorld.getMaxScaleOnAxis(); on = R.on ? d > NEAR - 3 : d > NEAR; }
    if (on && !R.on) verify(R); if (R.dirty) continue;
    if (on !== R.on) show(R, on);
  }
  // look over a few props each frame for parts that were hidden or repainted
  for (let k = 0; k < 8 && roots.length; k++) { cursor = (cursor + 1) % roots.length; const R = roots[cursor]; if (R.on && !R.dirty) verify(R); }
}
// testing: draw everything the old way (true) to compare
let off = false;
export function bypass(v) { off = v; for (const R of roots) if (R.on) show(R, false); }
export const stats = () => ({ props: roots.length, built: roots.filter(r => r.built).length, on: roots.filter(r => r.on).length, parts: roots.reduce((a, r) => a + r.src.length, 0) });
