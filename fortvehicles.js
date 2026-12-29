// Phoenix in the Dusty City — Fort Confetti's vehicles (REVIEW items 58–61): the models and how each one handles.
// Six Glitter Eagle jets, two Big Sprinkle bombers, two Dragonfly and two Double Scoop helicopters, four Splat Tanks,
// and three flyby jets. Every model is a handful of merged meshes (by material), so a parked fleet is cheap to draw.
// fort.js owns the base, the paint/confetti/smoke effects and the badges; this file only builds and flies.
// The ride protocol (game.js): P.ride = { big:true, update(dt,inp), prompt(), exit() } hands Phoenix the controls.
// clearAir() (jail, a new drop, the airport plane) nulls P.ride without calling exit(): update() notices and sends the
// vehicle home. Math.random only, never the game's seeded rnd().
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const wrapA = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const R = (a, b) => a + Math.random() * (b - a);

import { OLD } from './gfx/look.js?v=9';
import { rng as dice, slabs, turn } from './gfx/placekit.js?v=6';

// ================= a tiny mesh kit: parts collected per bucket, merged into one mesh each =================
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
export class Kit {
  constructor() { this.b = {}; }
  // o: {x,y,z, rx,ry,rz, sx,sy,sz, col, uv:[u0,v0,u1,v1]}
  add(bucket, geo, o) {
    o = o || {};
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (o.uv) { const a = g.attributes.uv, [u0, v0, u1, v1] = o.uv; for (let i = 0; i < n; i++) a.setXY(i, u0 + a.getX(i) * (u1 - u0), v0 + a.getY(i) * (v1 - v0)); }
    _c.set(o.col == null ? 0xffffff : o.col); if (o.k) _c.multiplyScalar(o.k);
    const col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
    _m.compose(_p.set(o.x || 0, o.y || 0, o.z || 0), _q.setFromEuler(_e), _s.set(o.sx || 1, o.sy || 1, o.sz || 1));
    g.applyMatrix4(_m);
    (this.b[bucket] || (this.b[bucket] = [])).push(g);
    return g;
  }
  geo(bucket, camoScale) {
    const l = this.b[bucket]; if (!l || !l.length) return null;
    const g = mergeGeometries(l, false); if (camoScale) triplanar(g, camoScale); return g;
  }
  mesh(bucket, mat, camoScale) {
    const g = this.geo(bucket, camoScale); if (!g) return null;
    const m = new THREE.Mesh(g, mat); m.name = bucket; return m;
  }
}
// camo UVs from the position, so the blobs are the same size on every surface
export function triplanar(g, k) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k);
    else if (ax >= az) uv.setXY(i, p.getZ(i) * k, p.getY(i) * k);
    else uv.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  uv.needsUpdate = true;
}
// a flat slab from an outline in the XZ plane (x, z pairs), `t` thick, centred on y=0
export function slab(pts, t) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  if (!OLD) { const b = Math.min(.16, t * .5), g = new THREE.ExtrudeGeometry(s, { depth: t * .5, bevelEnabled: true, bevelThickness: t * .55, bevelSize: b, bevelSegments: 2, curveSegments: 4 }); g.rotateX(PI / 2); g.translate(0, t * .25, 0); return g; }   // a soft, thick toy wing
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.rotateX(PI / 2); g.translate(0, t / 2, 0); return g;
}
// a fin in the YZ plane from (z, y) pairs, `t` thick in x
export function fin(pts, t) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  if (!OLD) { const g = new THREE.ExtrudeGeometry(s, { depth: t * .6, bevelEnabled: true, bevelThickness: t * .5, bevelSize: Math.min(.16, t * .6), bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -t * .3); g.rotateY(-PI / 2); return g; }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.rotateY(-PI / 2); return g;
}
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  sph: new THREE.SphereGeometry(1, 16, 10), cone: new THREE.ConeGeometry(1, 1, 14), hemi: new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, PI / 2),
  disc: new THREE.CircleGeometry(1, 20), plane: new THREE.PlaneGeometry(1, 1), torus: new THREE.TorusGeometry(1, .12, 6, 16),
};
export { G };

// ================= shared textures =================
let camoT = null;
export function camoTex() {
  if (camoT) return camoT;
  // candy camouflage: fat drops of strawberry, mint, lemon and grape on cream, each with a darker lower edge and a sugar shine
  const W = OLD ? 256 : 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), r = dice(57), q = W / 256;
  g.fillStyle = '#fff1dc'; g.fillRect(0, 0, W, W);
  const cols = [['#ff5f9e', '#e03a80', '#ff9cc4'], ['#35d0bd', '#17a596', '#8ff0e2'], ['#ffd23f', '#f2a81c', '#ffeb9a'], ['#9a6cf4', '#7446d2', '#c8a8ff']], put = [];
  for (let i = 0, n = 0; i < 400 && n < 19; i++) { const x = r() * W, y = r() * W, R0 = (19 + r() * 17) * q; if (put.some(p => { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, W - dx); dy = Math.min(dy, W - dy); return Math.hypot(dx, dy) < (p[2] + R0) * .86; })) continue; put.push([x, y, R0]); const C = cols[n++ % 4], ph = r() * 6, lob = r() < .5 ? 3 : 4;
    const blob = (k, ox, oy) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) { g.beginPath(); for (let j = 0; j <= 40; j++) { const a = j / 40 * TAU, rr = R0 * k * (.86 + .2 * Math.sin(a * lob + ph)); g.lineTo(x + dx + ox + Math.cos(a) * rr, y + dy + oy + Math.sin(a) * rr * .86); } g.fill(); } };
    g.fillStyle = C[1]; blob(1, 0, 2.4 * q); g.fillStyle = C[0]; blob(.96, 0, 0); g.fillStyle = C[2]; blob(.2, -R0 * .36, -R0 * .34); }
  for (let i = 0; i < 150; i++) { g.fillStyle = ['#ffffff', '#ff5f9e', '#35d0bd', '#ffd23f', '#9a6cf4'][i % 5]; g.save(); g.translate(r() * W, r() * W); g.rotate(r() * TAU); g.beginPath(); g.roundRect(-3 * q, -1.1 * q, 6 * q, 2.2 * q, 1.1 * q); g.fill(); g.restore(); }
  camoT = new THREE.CanvasTexture(c); camoT.wrapS = camoT.wrapT = THREE.RepeatWrapping; camoT.colorSpace = THREE.SRGBColorSpace; camoT.anisotropy = 4;
  return camoT;
}
export function textTex(lines, w, h, o) {
  o = o || {};
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = o.bg || '#16062e'; g.fillRect(0, 0, w, h);
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.max(4, h * .06); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    let size = (o.size || .62) * h / n * (i === 0 ? 1 : .72); g.font = `900 ${size}px Rubik, system-ui, sans-serif`;
    const tw = g.measureText(ln).width, mw = w * .9; if (tw > mw) { size *= mw / tw; g.font = `900 ${size}px Rubik, system-ui, sans-serif`; }
    const y = h * (i + .5) / n;
    if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = size * .14; g.strokeStyle = o.stroke; g.strokeText(ln, w / 2, y); }
    g.fillStyle = (o.fg && o.fg[i]) || (o.fg && o.fg[0]) || '#ffd23f'; g.fillText(ln, w / 2, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ================= materials =================
// toys keep a little of their own colour after dark: night(0..1), called by fort.js
const GL = []; export const night = n => { for (const m of GL) m.emissiveIntensity = n * m.userData.nk; };
export function glows(m, k = .2) { if (OLD) return m; m.emissive.setHex(0xffffff); m.emissiveIntensity = 0; m.userData.nk = k; GL.push(m); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'); }; return m; }
let MAT = null;
export function mats() {
  if (MAT) return MAT;
  MAT = {
    camo: glows(new THREE.MeshStandardMaterial({ map: camoTex(), vertexColors: true, roughness: OLD ? .55 : .42, metalness: OLD ? .15 : 0 })),
    plain: glows(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: OLD ? .6 : .45, metalness: OLD ? .25 : 0 })),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  MAT.glow.userData.night = true;
  return MAT;
}
function nameMesh(name, w, h, spots, col) {
  const t = textTex([name.toUpperCase()], 512, 96, { bg: '#16062e', fg: [col || '#ffd23f'], border: '#ff4fa8', size: .7 });
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .25, roughness: .5 });
  const k = new Kit(); for (const s of spots) k.add('n', G.plane, Object.assign({ sx: w, sy: h }, s));
  const mesh = k.mesh('n', m); mesh.userData.nameMat = m; return mesh;
}
function finish(g, parts) { for (const p of parts) if (p) { p.castShadow = p.name === 'camo' || p.name === 'plain' || p.name === 'hull' || p.name === 'turret'; g.add(p); } return g; }

// ================= models =================
// Glitter Eagle: an F-15-style twin-tail jet, 19 m long, 13 m span, nose along +Z, wheels on y=0
export function buildJet(name, tint, decoy) {
  const k = new Kit(), M = mats(), Y = 1.9;
  const glass = 0x1d3550, dark = 0x2b2d36, grey = 0x8a909c;
  if (OLD) { k.add('camo', G.cone, { x: 0, y: Y, z: 8.1, rx: PI / 2, sx: .95, sy: 3.2, sz: .82, col: tint });
  k.add('plain', G.cone, { x: 0, y: Y, z: 9.55, rx: PI / 2, sx: .3, sy: .4, sz: .26, col: dark }); }
  else { // a toy: a plump body, a round nose with a button, two shiny eyes and a smile
    const pink = 0xff5f9e, cream = 0xfff1dc;
    k.add('camo', turn([[0, 9.0], [.7, 8.75], [1.15, 7.9], [1.42, 6.4], [1.5, 4], [1.5, 1], [1.62, -2], [1.5, -5.5], [1.1, -8]].reverse(), 20), { y: Y + .1, rx: PI / 2, sz: .92, col: tint });
    k.add('plain', turn([[0, 9.06], [.71, 8.8], [1.02, 8.2], [1.03, 8.12]].reverse(), 20), { y: Y + .1, rx: PI / 2, sz: .92, col: pink }); k.add('plain', G.sph, { y: Y + .1, z: 9.15, sx: .3, sy: .3, sz: .3, col: 0xffd23f });
    for (const s of [-1, 1]) { k.add('plain', G.sph, { x: s * .78, y: Y + .72, z: 7.35, sx: .4, sy: .46, sz: .4, col: 0xffffff }); k.add('plain', G.sph, { x: s * .9, y: Y + .74, z: 7.66, sx: .22, sy: .28, sz: .2, col: 0x2a1a32 }); k.add('glow', G.sph, { x: s * .92, y: Y + .87, z: 7.82, sx: .07, sy: .07, sz: .06, col: 0xffffff, k: 1 }); }
    k.add('plain', new THREE.TorusGeometry(1.18, .13, 6, 24), { y: Y + 1.06, z: 4.2, rx: PI / 2, sy: 1.75, col: 0xffd23f });
  }
  k.add('camo', G.cyl, { x: 0, y: Y, z: 4.3, rx: PI / 2, sx: .96, sy: 4.4, sz: .86, col: tint });
  k.add('camo', G.box, { x: 0, y: Y - .05, z: -2.6, sx: 3.5, sy: 1.5, sz: 9.6, col: tint });
  k.add('camo', G.box, { x: 0, y: Y + .55, z: 1.2, sx: 1.6, sy: .8, sz: 6, col: tint });  // spine behind the canopy
  for (const s of [-1, 1]) {
    k.add('camo', G.box, { x: s * 1.95, y: Y - .2, z: 1.6, sx: 1.05, sy: 1.6, sz: 3.4, col: tint });       // intakes
    k.add('plain', G.box, { x: s * 1.95, y: Y - .2, z: 3.32, sx: .85, sy: 1.35, sz: .06, col: 0x111114 });
    k.add('plain', G.cyl, { x: s * .85, y: Y - .05, z: -8.2, rx: PI / 2, sx: .8, sy: 2.6, sz: .8, col: grey });   // engines
    k.add('plain', G.cyl, { x: s * .85, y: Y - .05, z: -9.6, rx: PI / 2, sx: .7, sy: .3, sz: .7, col: dark });
    k.add('glow', G.disc, { x: s * .85, y: Y - .05, z: -9.76, ry: PI, sx: .55, sy: .55, col: 0xff7a2a, k: .9 });
    // wing, stabiliser, canted tail
    k.add('camo', slab([[s * 1.6, 1.6], [s * 6.5, -3.9], [s * 6.5, -5.5], [s * 1.6, -6.1]], .24), { y: Y, col: tint });
    k.add('camo', slab([[s * 1.5, -6.9], [s * 4.4, -8.7], [s * 4.4, -9.7], [s * 1.5, -9.5]], .18), { y: Y - .1, col: tint });
    k.add('camo', fin([[-5.6, 0], [-8.3, 3.3], [-9.4, 3.3], [-9.3, 0]], .2), { x: s * 1.45, y: Y + .55, rz: -s * .22, col: tint });
    k.add('glow', G.sph, { x: s * 6.55, y: Y, z: -4.6, sx: .16, sy: .16, sz: .16, col: s > 0 ? 0xff2a3a : 0x2aff6a, k: 1.6 });
    k.add('glow', G.box, { x: s * 1.8, y: Y - .45, z: -3, sx: .04, sy: .1, sz: 8.6, col: 0xff4fa8, k: 1.3 });   // neon stripe
    k.add('glow', G.sph, { x: s * (1.45 + .75), y: Y + 3.75, z: -9, sx: .12, sy: .12, sz: .12, col: 0xffffff, k: 1.6 });
    // main gear
    k.add('plain', G.cyl8, { x: s * 1.6, y: .75, z: -2.2, sx: .1, sy: 1.1, sz: .1, col: grey });
    k.add('plain', G.cyl, { x: s * 1.6, y: .42, z: -2.2, rz: PI / 2, sx: .42, sy: OLD ? .3 : .55, sz: .42, col: OLD ? 0x161616 : 0x3a2a4a });
  }
  k.add('plain', G.sph, OLD ? { x: 0, y: Y + .72, z: 4.4, sx: .62, sy: .62, sz: 1.9, col: glass } : { x: 0, y: Y + 1.0, z: 4.2, sx: 1.08, sy: 1.05, sz: 1.95, col: 0x7fdcf6 });   // canopy
  k.add('plain', G.cyl8, { x: 0, y: .75, z: 6.4, sx: .08, sy: 1.1, sz: .08, col: grey });
  k.add('plain', G.cyl, { x: 0, y: .35, z: 6.4, rz: PI / 2, sx: .35, sy: .22, sz: .35, col: 0x161616 });
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const parts = [k.mesh('camo', M.camo, .22), k.mesh('plain', M.plain), k.mesh('glow', M.glow)];
  if (!decoy) parts.push(nameMesh(name, 2.4, .46, [{ x: 1.0, y: Y + .05, z: 5.2, ry: PI / 2 }, { x: -1.0, y: Y + .05, z: 5.2, ry: -PI / 2 }]));
  // afterburner flames, scaled by throttle
  const f = new Kit(); for (const s of [-1, 1]) { f.add('f', G.cone, { x: s * .85, y: Y - .05, z: -11.2, rx: -PI / 2, sx: .55, sy: 2.8, sz: .55, col: 0xff8a3a }); f.add('f', G.cone, { x: s * .85, y: Y - .05, z: -10.8, rx: -PI / 2, sx: .32, sy: 1.8, sz: .32, col: 0xff4fa8 }); }
  const flame = f.mesh('f', M.flame); flame.visible = false; parts.push(flame);
  finish(g, parts);
  return { g, flame, tips: [new THREE.Vector3(6.5, Y, -5), new THREE.Vector3(-6.5, Y, -5)], tail: new THREE.Vector3(0, Y, -10.5), nose: new THREE.Vector3(0, Y, 10), len: 19, span: 13 };
}

// Big Sprinkle: a four-prop bomber, 32 m span, 24 m long
export function buildBomber(name, tint) {
  const k = new Kit(), M = mats(), Y = 3.3, grey = 0x8a909c, dark = 0x2b2d36;
  k.add('camo', G.cyl, { x: 0, y: Y, z: 0, rx: PI / 2, sx: 1.9, sy: 16, sz: 1.9, col: tint });
  k.add('plain', G.sph, { x: 0, y: Y, z: 8, sx: 1.9, sy: 1.9, sz: 2.6, col: OLD ? 0x2a4a6c : 0x7fdcf6 });       // glazed nose
  if (!OLD) for (const s of [-1, 1]) { k.add('plain', G.sph, { x: s * 1.05, y: Y + .8, z: 9.35, sx: .52, sy: .6, sz: .5, col: 0xffffff }); k.add('plain', G.sph, { x: s * 1.2, y: Y + .84, z: 9.72, sx: .28, sy: .36, sz: .24, col: 0x2a1a32 }); }
  k.add('camo', G.cone, { x: 0, y: Y + .5, z: -10, rx: -PI / 2, sx: 1.9, sy: 4, sz: 1.5, col: tint });
  k.add('plain', G.sph, { x: 0, y: Y + 1.5, z: 5.4, sx: 1.1, sy: OLD ? .75 : 1.1, sz: 1.6, col: OLD ? 0x1d3550 : 0x7fdcf6 });  // cockpit
  k.add('plain', G.box, { x: 0, y: Y - 1.85, z: 0, sx: 1.6, sy: .1, sz: 6, col: 0x3a3048 });       // bomb bay
  k.add('camo', fin([[-7.2, 0], [-10.6, 5.6], [-12.2, 5.6], [-12, 0]], .35), { x: 0, y: Y + 1, col: tint });
  for (const s of [-1, 1]) {
    k.add('camo', slab([[s * 1.6, 4.2], [s * 16, 2.4], [s * 16, .2], [s * 1.6, -1.6]], .45), { y: Y + .4, col: tint });
    k.add('camo', slab([[s * .6, -9], [s * 5.6, -10], [s * 5.6, -11.6], [s * .6, -11.8]], .25), { y: Y + 1, col: tint });
    for (const x of [5.5, 10.5]) {
      k.add('plain', G.cyl, { x: s * x, y: Y + .25, z: 3.1, rx: PI / 2, sx: OLD ? .85 : 1.0, sy: 4.4, sz: OLD ? .85 : 1.0, col: OLD ? grey : 0x35d0bd });
      if (!OLD) k.add('plain', G.torus, { x: s * x, y: Y + .25, z: 5.25, sx: 1, sy: 1, sz: 2, col: 0xffd23f });
      k.add('plain', OLD ? G.cone : G.sph, { x: s * x, y: Y + .25, z: 5.6, rx: PI / 2, sx: .5, sy: .8, sz: .5, col: 0xff4fa8 });
    }
    k.add('plain', G.cyl8, { x: s * 5.5, y: 1.3, z: 2.5, sx: .14, sy: 2.4, sz: .14, col: grey });
    k.add('plain', G.cyl, { x: s * 5.5, y: .6, z: 2.5, rz: PI / 2, sx: .6, sy: .45, sz: .6, col: 0x161616 });
    k.add('glow', G.sph, { x: s * 16.1, y: Y + .4, z: 1.2, sx: .2, sy: .2, sz: .2, col: s > 0 ? 0xff2a3a : 0x2aff6a, k: 1.6 });
  }
  const rb = [0xff3b3b, 0xff9a2e, 0xffe53b, 0x3bd36b, 0x3b9dff, 0x9b6bff];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.add('glow', G.box, { x: s * 1.92, y: Y - .2 - i * .16, z: -1, sx: .04, sy: .14, sz: 12, col: rb[i], k: 1.1 });
  k.add('plain', G.cyl8, { x: 0, y: .9, z: -9.5, sx: .1, sy: 1.6, sz: .1, col: grey });
  k.add('plain', G.cyl, { x: 0, y: .3, z: -9.5, rz: PI / 2, sx: .3, sy: .2, sz: .3, col: 0x161616 });
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  // four propellers: one instanced mesh, spun every frame
  const pk = new Kit(); for (let i = 0; i < 3; i++) pk.add('p', G.box, { y: 1.1, rz: i / 3 * TAU, sx: .32, sy: 2.2, sz: .08, col: dark });
  const pg = pk.geo('p');
  const props = new THREE.InstancedMesh(pg, M.plain, 4); props.name = 'props'; props.frustumCulled = false;
  const spots = []; for (const s of [-1, 1]) for (const x of [5.5, 10.5]) spots.push(new THREE.Vector3(s * x, Y + .25, 5.85));
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pe = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const spin = a => { for (let i = 0; i < 4; i++) { pe.set(0, 0, a + i * .7); pm.compose(spots[i], pq.setFromEuler(pe), one); props.setMatrixAt(i, pm); } props.instanceMatrix.needsUpdate = true; };
  spin(0);
  finish(g, [k.mesh('camo', M.camo, .16), k.mesh('plain', M.plain), k.mesh('glow', M.glow), props,
    nameMesh(name, 3.6, .7, [{ x: 1.92, y: Y + .5, z: 4.8, ry: PI / 2 }, { x: -1.92, y: Y + .5, z: 4.8, ry: -PI / 2 }])]);
  return { g, spin, tips: [new THREE.Vector3(16, Y + .4, 0), new THREE.Vector3(-16, Y + .4, 0)], tail: new THREE.Vector3(0, Y + .5, -12.5), bay: new THREE.Vector3(0, Y - 2, 0), len: 24, span: 32 };
}

// Dragonfly: a scout helicopter with a bubble canopy. Double Scoop: a twin-rotor transport with two ice-cream scoops.
export function buildHeli(name, tint, big) {
  const k = new Kit(), M = mats(), grey = 0x8a909c, dark = 0x2b2d36;
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  let rotors, tailRotor = null, hooks;
  if (!big) {
    k.add('plain', G.sph, { x: 0, y: 1.9, z: .9, sx: 1.45, sy: 1.35, sz: 1.55, col: 0x7cc8f0 });
    k.add('camo', G.sph, { x: 0, y: 1.95, z: -.8, sx: 1.3, sy: 1.25, sz: 1.6, col: tint });
    k.add('camo', G.cyl, { x: 0, y: 2.2, z: -4.6, rx: PI / 2, sx: .28, sy: 6, sz: .32, col: tint });
    k.add('camo', fin([[-6.8, 0], [-7.6, 1.7], [-8.2, 1.7], [-8.1, -.4]], .14), { x: 0, y: 2.2, col: tint });
    k.add('plain', G.cyl8, { x: 0, y: 3.35, z: -.5, sx: .18, sy: .6, sz: .18, col: grey });
    for (const s of [-1, 1]) {
      k.add('plain', G.cyl8, { x: s * 1.15, y: .12, z: 0, rx: PI / 2, sx: .09, sy: 4, sz: .09, col: grey });
      for (const z of [-.9, .9]) k.add('plain', G.cyl8, { x: s * 1.0, y: .6, z, rz: s * .3, sx: .06, sy: 1.0, sz: .06, col: grey });
      k.add('plain', G.sph, { x: s * .62, y: 2.55, z: 1.9, sx: .32, sy: .32, sz: .32, col: 0x1a1a22 });   // bug eyes
      k.add('glow', G.sph, { x: s * .62, y: 2.6, z: 2.15, sx: .1, sy: .1, sz: .1, col: 0xffffff, k: 1.2 });
      k.add('glow', G.box, { x: s * 1.3, y: 1.5, z: -.8, sx: .04, sy: .1, sz: 2.2, col: 0x46f1ff, k: 1.2 });
    }
    k.add('glow', G.sph, { x: 0, y: 3.95, z: -8.1, sx: .12, sy: .12, sz: .12, col: 0xff2a3a, k: 1.6 });
    const rk = new Kit(); rk.add('r', G.box, { sx: 12, sy: .07, sz: .42, col: dark }); rk.add('r', G.cyl, { y: .05, sx: .3, sy: .25, sz: .3, col: grey });
    rotors = rk.mesh('r', M.plain); rotors.position.set(0, 3.7, -.5); rotors.name = 'rotor';
    const tk = new Kit(); tk.add('t', G.box, { sx: .06, sy: 1.8, sz: .2, col: dark }); tailRotor = tk.mesh('t', M.plain); tailRotor.position.set(.2, 2.9, -8);
    hooks = new THREE.Vector3(0, .2, 0);
  } else {
    k.add('camo', G.box, { x: 0, y: 2.4, z: 0, sx: 3, sy: 2.8, sz: 11.5, col: tint });
    k.add('camo', G.sph, { x: 0, y: 2.4, z: 5.75, sx: 1.5, sy: 1.4, sz: 1.4, col: tint });
    k.add('plain', G.box, { x: 0, y: 2.9, z: 6.6, rx: -.5, sx: 2.2, sy: .9, sz: .1, col: 0x1d3550 });
    k.add('camo', G.box, { x: 0, y: 2.7, z: -6.2, rx: .45, sx: 3, sy: 2.2, sz: 1.6, col: tint });
    k.add('camo', G.box, { x: 0, y: 4.2, z: -4.6, sx: 1.4, sy: 1.6, sz: 2.4, col: tint });   // rear pylon
    k.add('plain', G.hemi, { x: 0, y: 4.0, z: 4.6, sx: 1.25, sy: 1.1, sz: 1.25, col: 0xff8ac4 });   // strawberry scoop
    k.add('plain', G.hemi, { x: 0, y: 5.0, z: -4.6, sx: 1.25, sy: 1.1, sz: 1.25, col: 0x8ff0c8 });  // mint scoop
    for (let i = 0; i < 8; i++) k.add('glow', G.box, { x: R(-.8, .8), y: 4.4 + R(0, .5), z: 4.6 + R(-.8, .8), ry: R(0, 3), sx: .3, sy: .08, sz: .08, col: [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39][i % 4], k: .8 });
    for (const s of [-1, 1]) {
      for (const z of [3.6, -3.6]) { k.add('plain', G.cyl, { x: s * 1.45, y: .45, z, rz: PI / 2, sx: .45, sy: .35, sz: .45, col: 0x161616 }); }
      for (let i = 0; i < 4; i++) k.add('plain', G.box, { x: s * 1.51, y: 2.8, z: 3.4 - i * 2.2, sx: .04, sy: .8, sz: 1.2, col: 0x1d3550 });
      k.add('glow', G.box, { x: s * 1.52, y: 1.4, z: 0, sx: .04, sy: .12, sz: 10, col: 0xff4fa8, k: 1.2 });
    }
    const rk = new Kit(); for (let i = 0; i < 3; i++) rk.add('r', G.box, { ry: i / 3 * TAU, x: 0, sx: .45, sy: .07, sz: 14, col: dark }); rk.add('r', G.cyl, { y: .05, sx: .35, sy: .3, sz: .35, col: grey });
    const rgeo = rk.geo('r'); rotors = new THREE.InstancedMesh(rgeo, M.plain, 2); rotors.name = 'rotor'; rotors.frustumCulled = false;
    hooks = new THREE.Vector3(0, .1, 0);
  }
  const parts = [k.mesh('camo', M.camo, .3), k.mesh('plain', M.plain), k.mesh('glow', M.glow), rotors];
  if (tailRotor) parts.push(tailRotor);
  parts.push(big ? nameMesh(name, 3.4, .62, [{ x: 1.52, y: 1.75, z: -2.6, ry: PI / 2 }, { x: -1.52, y: 1.75, z: -2.6, ry: -PI / 2 }]) : nameMesh(name, 1.6, .32, [{ x: .7, y: 2.0, z: -3.2, ry: PI / 2 }, { x: -.7, y: 2.0, z: -3.2, ry: -PI / 2 }]));
  finish(g, parts);
  const rm = new THREE.Matrix4(), rq = new THREE.Quaternion(), re = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), rp = [new THREE.Vector3(0, 4.9, 4.6), new THREE.Vector3(0, 5.9, -4.6)];
  function spin(a) {
    if (!big) { rotors.rotation.y = a; tailRotor.rotation.x = a * 1.7; return; }
    for (let i = 0; i < 2; i++) { re.set(0, i ? -a : a, 0); rm.compose(rp[i], rq.setFromEuler(re), one); rotors.setMatrixAt(i, rm); } rotors.instanceMatrix.needsUpdate = true;
  }
  spin(0);
  return { g, spin, hook: hooks, len: big ? 14 : 9, r: big ? 7.5 : 6 };
}

// Splat Tank: 7.5 x 3.6 x 2.8 m, one colour, a smile on the front and a daisy in the muzzle
export function buildTank(name, col) {
  const k = new Kit(), M = mats(), dark = 0x26262c, grey = 0x8a909c;
  const g = new THREE.Group();
  k.add('plain', G.box, { y: 1.25, sx: 3.2, sy: 1.0, sz: 6.4, col });
  k.add('plain', G.box, { y: 1.15, z: 3.55, rx: -.75, sx: 3.2, sy: .9, sz: 1.3, col });        // sloped glacis
  k.add('plain', G.box, { y: 1.15, z: -3.35, rx: .6, sx: 3.2, sy: .9, sz: .9, col });
  for (const s of [-1, 1]) {
    k.add('plain', G.box, { x: s * 1.45, y: .55, sx: .75, sy: 1.0, sz: 7.4, col: dark });
    k.add('plain', G.box, { x: s * 1.45, y: 1.12, sx: .9, sy: .1, sz: 7.5, col });                // fenders
    for (let i = 0; i < 6; i++) k.add('plain', G.cyl, { x: s * 1.86, y: .5, z: -2.9 + i * 1.16, rz: PI / 2, sx: .42, sy: .06, sz: .42, col: grey });
    k.add('glow', G.cyl, { x: s * 1.1, y: 1.55, z: 3.75, rx: PI / 2 - .75, sx: .2, sy: .06, sz: .2, col: 0xfff2c0, k: 1.3 });
  }
  // a big painted smile and the name on both sides
  const t = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#' + new THREE.Color(col).getHexString(); x.fillRect(0, 0, 512, 256);
    x.lineCap = 'round'; x.strokeStyle = '#1a1020'; x.lineWidth = 16; x.beginPath(); x.arc(128, 40, 86, .35, PI - .35); x.stroke();
    x.fillStyle = '#1a1020'; for (const ex of [92, 164]) { x.beginPath(); x.ellipse(ex, 40, 9, 14, 0, 0, TAU); x.fill(); }
    x.fillStyle = '#ff8ac4'; for (const ex of [64, 192]) { x.beginPath(); x.arc(ex, 92, 16, 0, TAU); x.fill(); }
    x.fillStyle = '#ffffff'; x.font = '900 70px Rubik, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = '#1a1020'; x.strokeText(name.toUpperCase(), 256, 196); x.fillText(name.toUpperCase(), 256, 196);
    const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; return tt;
  })();
  const dk = new Kit();
  dk.add('d', G.plane, { y: 1.3, z: 3.86, rx: -.75, sx: 2.9, sy: 1.2, uv: [0, .5, .5, 1] });
  for (const s of [-1, 1]) dk.add('d', G.plane, { x: s * 1.61, y: 1.3, z: -.4, ry: s * PI / 2, sx: 4.6, sy: .9, uv: [0, 0, 1, .5] });
  const deco = dk.mesh('d', new THREE.MeshStandardMaterial({ map: t, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
  // turret with barrel and hatch (turns on its own)
  const tk = new Kit();
  tk.add('t', G.cyl, { y: .45, sx: 1.45, sy: .9, sz: 1.45, col });
  tk.add('t', G.hemi, { y: .9, sx: 1.4, sy: .35, sz: 1.4, col });
  tk.add('t', G.cyl, { y: .5, z: 2.8, rx: PI / 2, sx: .24, sy: 3.4, sz: .24, col });
  tk.add('t', G.cyl, { y: .5, z: 4.5, rx: PI / 2, sx: .34, sy: .35, sz: .34, col: 0xffffff });
  tk.add('t', G.torus, { y: 1.22, z: -.45, rx: PI / 2, sx: .62, sy: .62, sz: .9, col: dark });                 // hatch ring
  tk.add('t', G.box, { y: 1.6, z: -1.2, rx: -1.1, sx: 1.0, sy: .08, sz: .9, col });                            // open hatch lid
  const turret = tk.mesh('t', M.plain); turret.name = 'turret';
  const tg = new THREE.Group(); tg.position.set(0, 1.75, -.3); tg.add(turret);
  // the daisy: pops out of the muzzle with each shot
  const dz = new Kit(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; dz.add('z', G.sph, { x: Math.cos(a) * .32, y: Math.sin(a) * .32, sx: .16, sy: .08, sz: .05, rz: a, col: 0xffffff }); }
  dz.add('z', G.sph, { sx: .14, sy: .14, sz: .08, col: 0xffd23f });
  const daisy = dz.mesh('z', M.plain); daisy.position.set(0, .5, 4.7); tg.add(daisy);
  finish(g, [k.mesh('plain', M.plain), k.mesh('glow', M.glow), deco]); g.add(tg);
  g.children[0].name = 'hull';
  return { g, turret: tg, daisy, hatch: new THREE.Vector3(0, 1.4, -.75), muzzle: new THREE.Vector3(0, .5, 4.9), len: 7.5 };
}

// ================= the rides =================
// K (from fort.js): X, local(lx,lz), toLocal(x,z), ROT, FX: { shoot(kind, pos, vel, col), confetti(x,y,z,n,spd,cols), smoke(x,y,z,col,size), bubbles(x,y,z,n) },
//   onLand(v), cityR, runway(lx,lz) → true over the runway box, badge hooks, ringCheck(v), sight(v)
let K = null, X = null;
export const fleet = [];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
export let cur = null;   // the vehicle Phoenix is in
const TYPE = { jet: 'Glitter Eagle', bomber: 'Big Sprinkle bomber', heli: 'Whirlybird', scoop: 'Double Scoop', tank: 'Splat Tank' };

// where each one parks: fort-local x, z and heading. fort.js reserves their footprints in the obstacle grid (built before the
// fleet is), and a footprint is solid only while its vehicle is parked there
const JETS = [['Sparkle One', 0xffffff, [0xff4fa8, 0x46f1ff]], ['Bubblegum', 0xffd6ec, [0xff8ac4, 0xffffff]], ['Disco Falcon', 0xe6dcff, [0x9b6bff, 0xffd23f]], ['Sprinkles', 0xfff2d0, [0xffd23f, 0xff4fa8]], ['Cotton Candy', 0xd8f4ff, [0x8fd3ff, 0xffb0dc]], ['Lemon Zest', 0xf4ffd0, [0xe8ff4a, 0x46f1ff]]];
const PLAN = [
  ...JETS.map(([n, t, sc], i) => ({ type: 'jet', name: n, lx: -100 + i * 40, lz: 30, lh: PI, make: () => buildJet(n, t), extra: { smoke: sc } })),
  { type: 'bomber', name: 'Big Sprinkle', lx: -200, lz: -62, lh: 0, make: () => buildBomber('Big Sprinkle', 0xffffff), extra: { smoke: 'rainbow' } },
  { type: 'bomber', name: 'Rainbow Belle', lx: 185, lz: -62, lh: 0, make: () => buildBomber('Rainbow Belle', 0xffe0f0), extra: { smoke: 'rainbow' } },
  { type: 'heli', name: 'Dragonfly', lx: -75, lz: -62, lh: 0, make: () => buildHeli('Dragonfly', 0xd8fff0, false) },
  { type: 'heli', name: 'Damselfly', lx: -25, lz: -62, lh: 0, make: () => buildHeli('Damselfly', 0xffe6f6, false) },
  { type: 'scoop', name: 'Double Scoop', lx: 25, lz: -62, lh: 0, make: () => buildHeli('Double Scoop', 0xfff4e0, true) },
  { type: 'scoop', name: 'Triple Scoop', lx: 75, lz: -62, lh: 0, make: () => buildHeli('Triple Scoop', 0xe8f0ff, true) },
  ...[['Tickle', 0xff6fb5], ['Giggles', 0x2ed3c0], ['Sprinkle', 0xffd23f], ['Pudding', 0x9b6bff]].map(([n, c], i) => ({ type: 'tank', name: n, lx: -150 + i * 15, lz: -100, lh: PI, make: () => buildTank(n, c) })),
];
// footprints in the model's own frame (x right, z forward, radius): fuselage, wing roots and gear; Phoenix still walks under high wings
const FOOT = {
  jet: [[0, 8.5, 1], [0, 6.2, 1.2], [0, 3.2, 2.4], [0, .4, 2.4], [0, -2.4, 1.9], [0, -5.2, 1.9], [0, -8, 1.8], [3.8, -2.6, 1.7], [-3.8, -2.6, 1.7], [5.6, -4.6, 1.1], [-5.6, -4.6, 1.1], [3, -8.6, 1.2], [-3, -8.6, 1.2]],
  bomber: [[0, 8, 2], [0, 4.5, 2], [0, 1, 2], [0, -2.5, 2], [0, -6, 2], [0, -9.5, 1.8], [5.5, 2.5, .8], [-5.5, 2.5, .8]],
  heli: [[0, .8, 1.7], [0, -1, 1.6]],
  scoop: [[0, 5.5, 1.8], [0, 2.75, 1.8], [0, 0, 1.8], [0, -2.75, 1.8], [0, -5.5, 1.8]],
  tank: [[0, 2.4, 1.9], [0, 0, 1.9], [0, -2.4, 1.9]],
};
let RES = null;
export function reserveParking(obstacles, local, ROT) {
  RES = PLAN.map(pl => {
    const p = local(pl.lx, pl.lz), h = pl.lh + ROT, c = Math.cos(h), s = Math.sin(h);
    return FOOT[pl.type].map(([x, z, r]) => { const o = { x: p.x + x * c + z * s, z: p.z - x * s + z * c, r }; o.x0 = o.x; obstacles.push(o); return o; });
  });
}
function solid(v) {   // the parking footprint is there only while the vehicle is parked on it
  const on = v.st === 'park'; if (v.solid === on || !v.obs) return; v.solid = on;
  for (const o of v.obs) o.x = on ? o.x0 : 1e6;
}
export function initFleet(k) {
  K = k; X = k.X;
  const L = K.local, H = h => h + K.ROT;   // local heading → world heading
  PLAN.forEach((pl, i) => { const v = add(pl.type, pl.name, pl.make(), L(pl.lx, pl.lz), H(pl.lh), pl.extra); v.obs = RES ? RES[i] : null; solid(v); });
  return fleet;
}
function add(type, name, m, pos, heading, extra) {
  const v = Object.assign({ type, name, m, g: m.g, home: { x: pos.x, z: pos.z, h: heading }, pos: m.g.position, heading, speed: 0, vy: 0, bank: 0, st: 'park', away: 0, smokeOn: true, spinA: 0, rotor: 0, turretH: heading, fireT: 0, rack: 12, reload: 0 }, extra || {});
  v.r = type === 'jet' ? 9 : type === 'bomber' ? 14 : type === 'tank' ? 4.2 : type === 'scoop' ? 7 : 5;
  park(v); X.scene.add(v.g); fleet.push(v); return v;
}
function park(v) {
  v.pos.set(v.home.x, 0, v.home.z); v.heading = v.home.h; v.speed = v.vy = v.bank = 0; v.st = 'park'; v.away = 0; v.auto = null; v.trick = null; v.land = null; v.takeoff = null; v.turretH = v.heading;
  v.g.rotation.set(0, v.heading, 0); if (v.m.flame) v.m.flame.visible = false; if (v.m.turret) v.m.turret.rotation.y = 0; v.cargo && K.dropCargo(v, true);
  solid(v);
}
export function sendHome(v, fly) {
  if (!v) return;
  if (fly && (v.type === 'jet' || v.type === 'bomber' || v.type === 'heli' || v.type === 'scoop') && v.pos.y > 8) { v.st = 'auto'; v.auto = { t: 0 }; return; }
  if (v.g.visible && Math.hypot(v.pos.x - X.P.pos.x, v.pos.z - X.P.pos.z) < 200) K.FX.confetti(v.pos.x, v.pos.y + 2, v.pos.z, 40, 8);
  park(v);
}
const airborne = v => v.type === 'jet' || v.type === 'bomber';
const heliT = v => v.type === 'heli' || v.type === 'scoop';
export function label(v) { return `${v.name} (${v.type === 'bomber' ? 'Big Sprinkle bomber' : v.type === 'jet' ? 'Glitter Eagle' : TYPE[v.type]})`; }
export function verb(v) { return v.type === 'tank' ? 'Drive' : 'Fly'; }

// ---------------- boarding
// pickup (a world position): called from the phone, a jet swoops in and scoops Phoenix up right there, no runway
export function board(v, pickup) {
  const P = X.P;
  if (P.ride || P.vehicle || X.jailed()) return false;
  for (const o of fleet) if (o !== v && o.st !== 'park' && o !== cur) sendHome(o);   // one vehicle out at a time
  X.holster(); P.sitting = P.dancing = false; P.flying = false; P.vel.set(0, 0, 0);
  cur = v; v.st = 'ride'; v.away = 0; v.fireT = 0; v.camP = null; solid(v);
  const ride = { big: true, fort: true, ground: v.type === 'tank', stand: v.type === 'tank', heading: v.heading, dist: 26, pos: v.pos, t: 0, v,
    update: (dt, inp) => rideUpdate(v, dt, inp), prompt: () => K.prompt(v), exit: () => leave(v) };
  if (pickup && airborne(v)) {
    v.pos.set(pickup.x, Math.max(pickup.y, X.carFloor(pickup.x, pickup.z)) + 12, pickup.z); v.heading = P.heading; v.speed = 60; v.vy = 30; v.bank = 0; v.takeoff = { t: 0, ph: 'climb', vy: 42 };
    X.flash && X.flash(); X.setCam(v.heading + PI, .2); X.sfx.whoosh(0);
    X.toast(`${v.name} swoops in and scoops Phoenix up! Hands off the stick until it says so.`);
  } else if (airborne(v)) {
    // hands-off take-off from the west end of the runway
    const p = K.local(-280, -10); v.pos.set(p.x, 0, p.z); v.heading = K.ROT + PI / 2; v.speed = 0; v.vy = 0; v.bank = 0; v.takeoff = { t: 0, ph: 'spool' };
    X.flash && X.flash(); ride.dist = v.type === 'bomber' ? 40 : 26;
    X.setCam(v.heading + PI, v.type === 'bomber' ? .35 : .2);
    X.toast(v.type === 'bomber' ? `${v.name} rumbles onto the runway. Hang on, cadet: she takes off by herself.` : `${v.name} lines up on the runway. Hands off the stick until it says so!`);
  } else if (heliT(v)) { ride.dist = v.type === 'scoop' ? 22 : 17; X.setCam(v.heading + PI, .3); X.toast(touchOn() ? `${v.name} spins up. Hold Jump to lift off, Fly to come down.` : `${v.name} spins up. Space to lift off, C to come down.`); }
  else { ride.dist = 15; X.setCam(v.heading + PI, .3); X.toast(`Phoenix climbs into ${v.name}'s hatch. W to roll, the mouse aims the turret, F fires paint.`); }
  ride.heading = v.heading; P.ride = ride; v.ride = ride;
  X.player.g.visible = v.type === 'tank';
  X.sfx.chime();
  K.onBoard && K.onBoard(v);
  return true;
}
// Phoenix gets out: on the ground next to it, in the air with wings or a skydive
function leave(v) {
  const P = X.P; if (cur !== v) return;
  if (v.takeoff && v.takeoff.ph !== 'climb') { endRide(v, true); stepOut(v); sendHome(v); return; }
  const agl = v.pos.y - X.carFloor(v.pos.x, v.pos.z);
  if (v.type === 'tank') { if (Math.abs(v.speed) > 3) { X.floatText('Slow down to hop out (S)'); return; } endRide(v); stepOut(v); return; }
  if (airborne(v) && agl > 3) {   // eject!
    endRide(v); const d = _v.set(Math.sin(v.heading), 0, Math.cos(v.heading)), s = Math.min(v.speed, 90) * .35;
    P.pos.set(v.pos.x, v.pos.y + 3, v.pos.z); P.onGround = false;
    P.sky = { vel: new THREE.Vector3(d.x * s, 6, d.z * s), heading: v.heading, canopy: null, t: 0, top: P.pos.y };
    X.stuntText('Geronimo!', `Ejecting from ${Math.round(v.pos.y)} m. ${v.name} flies herself home.`); X.sfx.whoosh(0); sendHome(v, true); return;
  }
  if (heliT(v) && agl > 2.5) {
    endRide(v); P.pos.set(v.pos.x, v.pos.y - 1, v.pos.z); P.flying = true; P.onGround = false; P.fv.set(0, 4, 0);
    X.floatText('Wings out!'); sendHome(v, true); return;
  }
  if (airborne(v) && v.speed > 4) { X.floatText('Wait until she stops rolling'); return; }
  endRide(v); stepOut(v);
}
function endRide(v, quiet) {
  const P = X.P; if (P.ride && P.ride.v === v) P.ride = null; cur = null; v.ride = null;
  X.player.g.visible = true; X.player.g.rotation.order = 'XYZ'; X.player.g.rotation.set(0, P.heading, 0);
  if (v.st === 'ride') v.st = 'left'; v.away = 0; solid(v); if (v.m.flame) v.m.flame.visible = false; v.trick = null;
  K.onLeave && K.onLeave(v, quiet);
}
function stepOut(v) {
  const P = X.P, side = v.type === 'bomber' ? 6 : v.type === 'jet' ? 5 : v.type === 'tank' ? 3.2 : 4;
  const c = Math.cos(v.heading), s = Math.sin(v.heading);
  P.pos.set(v.pos.x + c * side, 0, v.pos.z - s * side); X.collide(P.pos, .45); P.pos.y = X.groundHeight(P.pos.x, P.pos.z);
  P.vy = 0; P.onGround = true; P.heading = v.heading; P.fallTop = P.pos.y; X.player.g.rotation.set(0, v.heading, 0);
}

// ---------------- every frame
export function update(dt) {
  const P = X.P, f = X.focusPos();
  if (cur && (!P.ride || P.ride.v !== cur)) {   // somebody cleared the ride from outside (jail, a new drop, the airport plane)
    const v = cur; cur = null; v.ride = null; v.trick = null; sendHome(v); X.player.g.visible = true; K.onLeave && K.onLeave(v, true);   // bomb sight, Colour Drop
  }
  for (const v of fleet) {
    solid(v);
    const near = Math.hypot(v.pos.x - f.x, v.pos.z - f.z) < 900;
    v.g.visible = near || v === cur || v.st === 'auto';
    if (v.st === 'auto') flyHome(v, dt);
    else if (v.st === 'left') {   // left somewhere: home after a minute with Phoenix over 150 m away
      if (Math.hypot(v.pos.x - P.pos.x, v.pos.z - P.pos.z) > 150) { v.away += dt; if (v.away > 60) sendHome(v); } else v.away = 0;
    }
    if (!v.g.visible) continue;
    const spinning = v === cur || v.st === 'auto' || (v.st === 'left' && v.pos.y > .5);
    if (v.m.spin) { v.rotor = lerp(v.rotor, spinning ? (heliT(v) ? 26 : 40) : 0, dt * (spinning ? 1.5 : .6)); if (v.rotor > .05) { v.spinA += v.rotor * dt; v.m.spin(v.spinA); } }
    if (v.type === 'tank' && v.m.daisy.scale.x > 1.001) { const s = lerp(v.m.daisy.scale.x, 1, dt * 5); v.m.daisy.scale.setScalar(s); v.m.daisy.position.z = 4.7 + (s - 1) * .5; }
  }
}
function flyHome(v, dt) {
  const A = v.auto; A.t += dt;
  v.speed = heliT(v) ? 25 : Math.max(v.speed, 80); v.bank = lerp(v.bank, 0, dt * 2);
  v.pos.x += Math.sin(v.heading) * v.speed * dt; v.pos.z += Math.cos(v.heading) * v.speed * dt; v.pos.y += (heliT(v) ? 8 : 20) * dt;
  v.g.rotation.set(heliT(v) ? .15 : -.15, v.heading, -v.bank);
  if (v.m.flame) v.m.flame.visible = true;
  if (A.t > 9) park(v);
}

// touch controls (X.touch = game.js's touch object: jx/jy stick, on): the stick steers, the Jump button held = up,
// the Fly button held = down (V does nothing else while riding). game.js only latches touch.jump on press, so the two
// buttons are watched here for their held state.
const TH = { up: false, down: false, wired: false }, _ti = { fwd: false, back: false, left: false, right: false, boost: false, up: false, down: false };
function wireTouch() {
  if (TH.wired || typeof document === 'undefined') return; TH.wired = true;
  const hold = (k, key) => { const b = document.querySelector(`#touchUI [data-k="${k}"]`); if (!b) return; const on = () => { TH[key] = true; }, off = () => { TH[key] = false; }; b.addEventListener('touchstart', on, { passive: true }); b.addEventListener('touchend', off); b.addEventListener('touchcancel', off); };
  hold('Space', 'up'); hold('KeyV', 'down');
}
function touchOn() { return !!(X.touch && X.touch.on); }
function withTouch(inp) {
  const t = X.touch; if (!t || !t.on) return inp; wireTouch();
  const o = _ti; o.boost = !!inp.boost;
  o.fwd = !!inp.fwd || t.jy < -.35; o.back = !!inp.back || t.jy > .35; o.left = !!inp.left || t.jx < -.35; o.right = !!inp.right || t.jx > .35;
  o.up = TH.up || !!t.jump; o.down = TH.down; return o;
}
function rideUpdate(v, dt, inp) {
  inp = withTouch(inp);
  const P = X.P, k = X.keys, fire = !!(k.KeyF || X.mouse.l);
  if (v.type === 'tank') tankUpdate(v, dt, inp, fire);
  else if (heliT(v)) heliUpdate(v, dt, inp, fire);
  else planeUpdate(v, dt, inp, fire);
  if (!v.ride) return;   // the update itself ended the ride (landed, ejected)
  v.ride.heading = v.heading;
  if (v.type !== 'tank') P.pos.set(v.pos.x, v.pos.y + (heliT(v) ? 1 : 1.5), v.pos.z);
  K.afterRide && K.afterRide(v, dt);
}

// ---------------- jets and bombers
const SPEC = {
  jet: { cruise: 110, w: 140, shift: 190, s: 55, bank: 1.05, turn: .95, climb: 50, ceil: 900, floorCity: 45, floor: 25, accel: 35, rotate: 60, cam: 26 },
  bomber: { cruise: 75, w: 95, shift: 120, s: 50, bank: .6, turn: .45, climb: 25, ceil: 600, floorCity: 60, floor: 40, accel: 20, rotate: 45, cam: 40 },
};
function planeUpdate(v, dt, inp, fire) {
  const S = SPEC[v.type], P = X.P, k = X.keys, g = v.g;
  const lp = K.toLocal(v.pos.x, v.pos.z), onRunway = K.runway(lp.x, lp.z);
  if (v.takeoff) {
    const T = v.takeoff; T.t += dt;
    if (T.ph === 'spool') { v.m.flame && (v.m.flame.visible = true, v.m.flame.scale.set(1, 1, .5 + T.t)); if (T.t > .8) { T.ph = 'roll'; X.sfx.whoosh(0); } }
    else if (T.ph === 'roll') { v.speed += S.accel * dt; if (v.speed >= S.rotate) { T.ph = 'climb'; X.floatText('Rotate!'); } }
    else { v.speed = Math.min(S.cruise, v.speed + S.accel * .5 * dt); v.vy = lerp(v.vy, T.vy || (v.type === 'bomber' ? 12 : 22), dt * 2); if (v.pos.y >= 80) { v.takeoff = null; v.vy = 0; X.stuntText("It's yours, cadet.", v.type === 'bomber' ? 'F drops glitter bombs · Q rainbow smoke · R home' : 'F confetti cannon · Q smoke · Z roll · X loop · R home'); } }
    v.pos.x += Math.sin(v.heading) * v.speed * dt; v.pos.z += Math.cos(v.heading) * v.speed * dt; v.pos.y = Math.max(0, v.pos.y + v.vy * dt);
    g.rotation.set(T.ph === 'climb' ? -.18 : 0, v.heading, 0);
    v.ride.dist = Math.max(8, S.cam - v.speed / 9);
    if (v.m.flame) { v.m.flame.visible = v.type === 'jet'; v.m.flame.scale.set(1, 1, 1.2); }
    return;
  }
  if (v.land) { landing(v, dt); return; }
  // R: return to base. White flash, short final, she lands herself
  if (v.goHome) { v.goHome = false; startAutoLand(v); return; }
  const turn0 = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  let turn = turn0;
  const r0 = Math.hypot(v.pos.x, v.pos.z);
  if (r0 > 2200) { const toC = Math.atan2(-v.pos.x, -v.pos.z); turn = clamp(wrapA(toC - v.heading) * 2, -1, 1); if (!v.warned) { v.warned = true; X.toast('Edge of the desert. Turning back toward the city.'); } } else if (r0 < 2000) v.warned = false;
  const T = v.trick;
  v.bank = lerp(v.bank, turn * S.bank, Math.min(1, dt * (v.type === 'bomber' ? 2 : 3)));
  if (!T || T.k !== 'loop') v.heading = wrapA(v.heading + (v.type === 'bomber' ? v.bank / S.bank * S.turn : Math.sin(v.bank) * S.turn) * dt);
  const want = inp.boost ? S.shift : inp.fwd ? S.w : inp.back ? S.s : S.cruise;
  v.speed = lerp(v.speed, want, Math.min(1, dt * .9));
  const climb = (k.Space || inp.up ? 1 : 0) - (k.KeyC || inp.down ? 1 : 0);
  v.vy = lerp(v.vy, climb * S.climb, Math.min(1, dt * 2.5));
  const dir = _v.set(Math.sin(v.heading), 0, Math.cos(v.heading));
  let pitch = -Math.atan2(v.vy, Math.max(v.speed, 1)) * .8, roll = -v.bank;
  if (T) {   // Z barrel roll, X loop
    T.t += dt;
    if (T.k === 'roll') { roll -= T.s * TAU * clamp(T.t / .9, 0, 1); if (T.t >= .9) v.trick = null; }
    else {
      const th = TAU * clamp(T.t / 3.2, 0, 1), Rr = T.R;
      v.pos.set(T.x + dir.x * Rr * Math.sin(th), T.y + Rr * (1 - Math.cos(th)), T.z + dir.z * Rr * Math.sin(th));
      pitch = -th; v.vy = 0; if (T.t >= 3.2) { v.trick = null; v.pos.set(T.x, T.y, T.z); X.stuntText('Loop the loop!', ''); }
    }
  }
  if (!T || T.k !== 'loop') {
    v.pos.addScaledVector(dir, v.speed * dt);
    const lp2 = K.toLocal(v.pos.x, v.pos.z), rw = K.runway(lp2.x, lp2.z), city = Math.hypot(v.pos.x, v.pos.z) < 1330;
    const floor = rw ? 0 : city ? S.floorCity : S.floor;
    v.pos.y += v.vy * dt;
    if (v.pos.y < floor) { v.pos.y = Math.min(floor, v.pos.y + Math.max(dt * 30, (floor - v.pos.y) * dt * 3)); v.vy = Math.max(0, v.vy); }
    if (v.pos.y > S.ceil) { v.pos.y = S.ceil; v.vy = Math.min(0, v.vy); }
    // by hand onto the runway: low and slow enough, she flares and stops herself
    if (rw && v.pos.y < 15) {
      if (v.speed < 90 && !inp.boost) { startFlare(v); return; }
      v.pos.y = Math.max(v.pos.y, 2); if (!v.fastHint) { v.fastHint = true; X.floatText('Too fast to land! Slow down with S'); }
    } else if (!rw) v.fastHint = false;
    if (city && v.pos.y < 90 && !v.towerSaid) { v.towerSaid = true; X.toast('Ranger Tower to Glitter Eagle: nice flying, Phoenix. Keep it above the tents.'); }
  }
  g.rotation.set(pitch, v.heading, roll);
  if (v.m.flame) { v.m.flame.visible = inp.boost || v.speed > 150; v.m.flame.scale.set(1, 1, .6 + clamp((v.speed - 110) / 80, 0, 1)); }
  v.ride.dist = Math.max(8, S.cam - v.speed / 9);
  // weapons and smoke
  v.fireT -= dt;
  if (v.type === 'jet' && fire && v.fireT <= 0) { v.fireT = 1 / 8; K.fireJet(v); }
  if (v.type === 'bomber') {
    if (v.rack <= 0) { v.reload -= dt; if (v.reload <= 0) { v.rack = 12; X.floatText('Bomb racks reloaded'); } }
    if (fire && v.fireT <= 0 && v.rack > 0) { v.fireT = .3; v.rack--; K.dropBomb(v); if (v.rack <= 0) v.reload = 5; }
  }
  if (v.smokeOn) K.smokeTrail(v, dt);
}
export function trick(v, kind) {
  if (v.takeoff || v.land || v.trick || v.type !== 'jet') return false;
  if (kind === 'roll') { v.trick = { k: 'roll', t: 0, s: v.bank < -.05 ? -1 : 1 }; X.sfx.whoosh(0); return true; }
  const Rr = Math.max(v.speed, 90) * 3.2 / TAU;
  if (v.pos.y + 2 * Rr > 900) { X.floatText('Not enough sky above you for a loop'); return true; }
  if (v.pos.y < 30) { X.floatText('Climb a little first'); return true; }
  v.trick = { k: 'loop', t: 0, R: Rr, x: v.pos.x, y: v.pos.y, z: v.pos.z }; X.sfx.whoosh(0); return true;
}
function startFlare(v) {
  const lp = K.toLocal(v.pos.x, v.pos.z);
  v.land = { t: 0, ph: 'flare', y0: v.pos.y, by: 'hand', dirX: Math.sin(v.heading - K.ROT) >= 0 ? 1 : -1 };
  v.trick = null; X.floatText('Flare… and touchdown');
}
function startAutoLand(v) {
  // short final: line up on the runway from the west, 35 m up, and she lands herself in about 4 seconds
  X.flash && X.flash(); v.trick = null;
  const p = K.local(-430, -10); v.pos.set(p.x, 35, p.z); v.heading = K.ROT + PI / 2; v.speed = v.type === 'bomber' ? 60 : 75; v.vy = 0; v.bank = 0;
  v.land = { t: 0, ph: 'final', y0: 35, by: 'auto', dirX: 1 };
  X.setCam(v.heading + PI, .25);
  X.stuntText('Fort Confetti tower', `${v.name}, cleared to land`);
}
function landing(v, dt) {
  const L = v.land, g = v.g; L.t += dt;
  // follow the runway centreline toward the far end
  const want = K.ROT + (L.dirX > 0 ? PI / 2 : -PI / 2); v.heading = v.heading + wrapA(want - v.heading) * Math.min(1, dt * 2);
  const lp = K.toLocal(v.pos.x, v.pos.z); const side = lp.z + 10;   // drift back onto the centreline
  if (L.ph === 'final' || L.ph === 'flare') {
    const T = L.ph === 'final' ? 2.6 : 1.5, k = clamp(L.t / T, 0, 1);
    v.pos.y = L.y0 * (1 - (k * k * (3 - 2 * k)));
    v.speed = Math.max(0, v.speed - (L.ph === 'final' ? 4 : 10) * dt);
    if (k >= 1) { L.ph = 'roll'; L.t = 0; X.sfx.thud && X.sfx.thud(); for (let i = 0; i < 6; i++) X.emitPuff(v.pos.x + R(-3, 3), v.pos.z + R(-3, 3), 1.5, .4); }
  } else {
    // brake hard enough to stop before the end of the runway
    const left = Math.max(20, 300 - lp.x * L.dirX); const dec = Math.max(22, v.speed * v.speed / (2 * left));
    v.speed = Math.max(0, v.speed - dec * dt); v.pos.y = 0;
    if (v.speed <= 0) { done(v); return; }
  }
  v.bank = lerp(v.bank, 0, dt * 3);
  v.pos.x += Math.sin(v.heading) * v.speed * dt; v.pos.z += Math.cos(v.heading) * v.speed * dt;
  // ease sideways onto the centreline
  const fix = clamp(-side, -6, 6) * dt; const nx = Math.sin(K.ROT), nz = Math.cos(K.ROT); v.pos.x += nx * fix; v.pos.z += nz * fix;
  g.rotation.set(L.ph === 'roll' ? 0 : -.08, v.heading, -v.bank);
  if (v.m.flame) v.m.flame.visible = false;
  v.ride.dist = Math.max(8, SPEC[v.type].cam - v.speed / 9);
}
function done(v) {
  const L = v.land; v.land = null; v.speed = 0;
  if (L.by === 'hand') { X.stuntText('Butter!', 'A perfect landing at Fort Confetti'); X.earn && X.earn(50, 'butter landing'); }
  else X.floatText(`${v.name} is home. Nice flying, cadet.`);
  endRide(v); stepOut(v);
}
export function returnToBase(v) {
  if (!airborne(v)) return false;
  if (v.takeoff) { X.floatText('Take off first!'); return true; }
  if (v.land) return true;
  v.goHome = true; return true;
}

// ---------------- helicopters
const HS = { heli: { top: 30, shift: 42 }, scoop: { top: 24, shift: 34 } };
function heliUpdate(v, dt, inp, fire) {
  const S = HS[v.type], k = X.keys, g = v.g, p = v.pos;
  const fwd = (inp.fwd ? 1 : 0) - (inp.back ? 1 : 0), turn = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  const want = fwd > 0 ? (inp.boost ? S.shift : S.top) : fwd < 0 ? -12 : 0;
  const floor = X.carFloor(p.x, p.z), grounded = p.y - floor < .15;
  v.speed = lerp(v.speed, grounded && v.vy <= 0 ? 0 : want, Math.min(1, dt * (fwd ? 1.1 : .8)));
  v.heading = wrapA(v.heading + turn * 1.5 * dt);
  const vyT = k.Space || inp.up ? 10 : k.KeyC || inp.down ? -12 : 0; v.vy = lerp(v.vy, vyT, Math.min(1, dt * 3));
  const ox = p.x, oz = p.z;
  p.x += Math.sin(v.heading) * v.speed * dt; p.z += Math.cos(v.heading) * v.speed * dt;
  let fl = X.carFloor(p.x, p.z);
  if (fl > p.y + .6) { p.x = ox; p.z = oz; v.speed *= -.2; fl = floor; X.sfx.thud && X.sfx.thud(); }   // flew into a wall
  p.y += v.vy * dt; if (p.y < fl) { p.y = fl; v.vy = Math.max(0, v.vy); }
  if (p.y > 300) { p.y = 300; v.vy = Math.min(0, v.vy); }
  for (let i = 0; i < 5; i++) { const m = (i * 72 + 36) / 360 * TAU, nx = Math.sin(m), nz = -Math.cos(m), over = p.x * nx + p.z * nz - (X.FENCE_IN - 4 - v.r); if (over > 0) { p.x -= nx * over; p.z -= nz * over; X.fenceMsg(); } }
  if (p.y - fl < 4 && X.collide(p, v.r * .7)) v.speed *= Math.pow(.2, dt);
  const sp = v.speed / S.shift;
  g.rotation.set(lerp(g.rotation.x, sp * .32, dt * 3), v.heading, lerp(g.rotation.z, -turn * .18 * (.3 + Math.abs(sp)), dt * 3));
  if (p.y - fl < 6 && v.rotor > 10) { v.dustT = (v.dustT || 0) - dt; if (v.dustT <= 0) { v.dustT = .06; const a = Math.random() * TAU, d = R(3, 9); X.emitPuff(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 2.2, .35); } }
  v.ride.dist = v.type === 'scoop' ? 22 : 17;
  v.fireT -= dt;
  if (fire && v.fireT <= 0) {
    if (v.cargo) { v.fireT = .6; K.releaseCargo(v); }
    else if (v.type === 'heli') { v.fireT = .45; K.waterBalloon(v); }
    else { v.fireT = 2.5; K.bubbles(v); }
  }
  K.hookCheck && K.hookCheck(v, dt);
}

// ---------------- tanks
function tankUpdate(v, dt, inp, fire) {
  const P = X.P, p = v.pos, g = v.g;
  const thr = (inp.fwd ? 1 : 0) - (inp.back ? 1 : 0), turn = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  const want = thr > 0 ? (inp.boost ? 19 : 14) : thr < 0 ? -7 : 0;
  v.speed = lerp(v.speed, want, Math.min(1, dt * (thr ? 1.6 : 3)));
  v.heading = wrapA(v.heading + turn * 1.1 * dt);
  p.x += Math.sin(v.heading) * v.speed * dt; p.z += Math.cos(v.heading) * v.speed * dt;
  if (X.collide(p, 3.2)) v.speed *= .5;
  const r = Math.hypot(p.x, p.z);
  if (r < 1338) { const k = 1338 / Math.max(r, 1); p.x *= k; p.z *= k; v.speed *= .3; const t = performance.now(); if (t - (v.toeT || 0) > 5000) { v.toeT = t; X.toast('Tanks stay out of the city. Too many toes.'); } }
  p.y = X.groundHeight(p.x, p.z);
  g.rotation.set(0, v.heading, 0);
  // the turret follows the camera
  const aim = X.camYaw + PI; const d = wrapA(aim - v.turretH); v.turretH = wrapA(v.turretH + clamp(d, -2.5 * dt, 2.5 * dt));
  v.m.turret.rotation.y = wrapA(v.turretH - v.heading);
  // Phoenix stands in the open hatch
  const c = Math.cos(v.turretH), s = Math.sin(v.turretH), hx = v.m.hatch.x, hz = v.m.hatch.z, ty = 1.75 - .3;
  _u.set(0, 0, -.3).applyAxisAngle(_w.set(0, 1, 0), v.heading);
  P.pos.set(p.x + _u.x + hx * c + hz * s, p.y + 2.6, p.z + _u.z - hx * s + hz * c); void ty;
  X.player.g.rotation.order = 'XYZ'; X.player.g.rotation.set(0, v.turretH, 0); P.heading = v.turretH;
  v.ride.dist = 15;
  // the tank carport's roof is 4.8 m up, and a chase camera at the usual height looks at the tank through it: while the tank
  // or the stretch behind it is under the roof, the camera drops to roof-beam height, then eases back up outside
  let under = false; const cy = X.camYaw;
  for (let t = 0; t <= 15 && !under; t += 1.5) { const l = K.toLocal(P.pos.x + Math.sin(cy) * t, P.pos.z + Math.cos(cy) * t); under = l.x > -163.5 && l.x < -91.5 && l.z > -108.75 && l.z < -91.25; }
  if (under) { v.camP = v.camP == null ? .03 : lerp(v.camP, .03, Math.min(1, dt * 6)); X.setCam(null, v.camP); }
  else if (v.camP != null) { v.camP = lerp(v.camP, .3, Math.min(1, dt * 2)); X.setCam(null, v.camP); if (v.camP > .29) v.camP = null; }
  v.fireT -= dt; v.popT = Math.max(0, (v.popT || 0) - dt);
  if (fire && v.fireT <= 0) { v.fireT = .7; K.fireShell(v); v.m.daisy.scale.setScalar(2.2); }
  if ((X.keys.Space || inp.up) && v.popT <= 0) { v.popT = 6; K.poppers(v); }
  if (Math.abs(v.speed) > 2) { v.dustT = (v.dustT || 0) - dt; if (v.dustT <= 0) { v.dustT = .12; X.emitPuff(p.x - Math.sin(v.heading) * 3.5, p.z - Math.cos(v.heading) * 3.5, 1.4, .3); } }
}
export function muzzleWorld(v, out) { return out.copy(v.m.muzzle).applyMatrix4(v.m.turret.matrixWorld); }
export const _dbg = { fleet, get cur() { return cur; } };
