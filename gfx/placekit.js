// gfx/placekit.js — shapes for the places (clubs, stages, shops, stadium, lake, fort, airport): chunky, rounded, made of few triangles.
// Every helper returns a plain BufferGeometry, cached by its numbers, so equal parts share one shape. They carry no colour: use them with
// the game's own mat() and neon() and let bakeStatic() put them in the shared batches.
//   tube(points, radius, bends, sides, taper)  a bent pipe with round ends (taper: how thin its end gets, 1 = not at all)
//   turn([[radius, y], ...], sides)            something turned on a lathe: pots, horns, towers, onion domes
//   pleats(w, h, folds, depth, swag)           a hanging curtain, top edge at y 0; swag: drawn up in the middle
//   puff(r, detail, seed, amount)              a rounded lump: rocks, clouds, bushes
//   slabs(points, depth, bevel)                a flat outline with soft edges, standing in the x-y plane: signs, rays, fins
//   merge(list)                                [[geometry, x, y, z, sx, sy, sz, rx, ry, rz, colour?], ...] in one shape
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

const cache = new Map(), keep = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function tube(pts, r, bends = 12, sides = 7, taper = 1) {
  return keep('t' + JSON.stringify([pts, r, bends, sides, taper]), () => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), F = c.computeFrenetFrames(bends, false), pos = [], idx = [], p = new THREE.Vector3();
    const ring = (t, i, k) => { c.getPointAt(t, p); for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2, x = Math.cos(a) * k, y = Math.sin(a) * k, N = F.normals[i], B = F.binormals[i]; pos.push(p.x + N.x * x + B.x * y, p.y + N.y * x + B.y * y, p.z + N.z * x + B.z * y); } };
    const R = t => r * (1 + (taper - 1) * t); ring(0, 0, R(0) * .55); for (let i = 0; i <= bends; i++) ring(Math.min(1, Math.max(0, i / bends)), i, R(i / bends)); ring(1, bends, R(1) * .55);
    const n = bends + 3; for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
    for (const [o, f] of [[0, 1], [(n - 1) * sides, 0]]) for (let j = 1; j < sides - 1; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1);
    return done(pos, idx);
  });
}
function done(pos, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; }
export const turn = (pts, sides = 16) => keep('l' + sides + JSON.stringify(pts), () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), sides));
export function pleats(w, h, folds = 8, depth = .16, swag = 0) {
  return keep(['p', w, h, folds, depth, swag].join(), () => {
    const pos = [], idx = [], nx = folds * 4, ny = swag ? 5 : 2;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, s = swag * Math.sin(u * Math.PI); pos.push((u - .5) * w, -v * (h - s), Math.sin(u * folds * Math.PI * 2) * depth * (.55 + .45 * v)); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    return done(pos, idx);
  });
}
export function puff(r = 1, detail = 2, seed = 1, amount = .16) {
  return keep(['u', r, detail, seed, amount].join(), () => {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, R = rng(seed), w = Array.from({ length: 5 }, () => [R() * 6 - 3, R() * 6 - 3, R() * 6 - 3, R() * 6]);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r; let s = 0; for (const q of w) s += Math.sin(x * q[0] + y * q[1] + z * q[2] + q[3]); s = 1 + s / 5 * amount * 2; p.setXYZ(i, x * r * s, y * r * s, z * r * s); }
    // corners at one place share one normal: round, not cut
    const N = new Map(), key = i => p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); g.computeVertexNormals(); const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const k = key(i), v = N.get(k) || N.set(k, new THREE.Vector3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
    for (const v of N.values()) v.normalize(); for (let i = 0; i < p.count; i++) { const v = N.get(key(i)); n.setXYZ(i, v.x, v.y, v.z); } return g;
  });
}
export function slabs(pts, depth = .3, bevel = .08) {
  return keep('s' + JSON.stringify([pts, depth, bevel]), () => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -depth / 2 + bevel); return g; });
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export function merge(list) {
  const coloured = list.some(p => p[10] != null);
  return mergeGeometries(list.map(([geo, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, col]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && col == null)) g.deleteAttribute(k);
    g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)));
    if (coloured && !g.attributes.color) { _c.set(col == null ? 0xffffff : col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    return g;
  }), false);
}
// paint by day, a lantern in its own colour at night: the big friendly shapes on roofs and stages. k: how bright at night
const lamps = new Map();
export function lantern(color, k = .8, o = {}) {
  const id = color + '|' + k + JSON.stringify(o); let m = lamps.get(id); if (m) return m;
  m = new THREE.MeshStandardMaterial({ color, roughness: .55, ...o }); m.userData.glow = k; m.userData.fam = 5; lamps.set(id, m); return m;
}
// one material for things painted in vertex colours that glow in those colours at night: m.userData.night(0..1), called by their owner.
// (bakeStatic only looks after materials with userData.glow; this one is for places that are not baked: the stadium, the cinema, the fort)
export function painted(day = 0, nite = .4, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: 0xffffff, emissiveIntensity: day, ...o });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=diffuseColor.rgb;'); };
  m.userData.night = n => { m.emissiveIntensity = day + (nite - day) * n; }; return m;
}
export const BALL = new THREE.SphereGeometry(1, 9, 7), DOME = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2);
