// Phoenix in the Dusty City — walk-in tents.
// Every tent has a real doorway (local +Z), a furnished inside and a wall you bump into.
// buildTent(kind, rng, opts) returns:
//   shell     Group: the tent itself (fabric is double-sided so it reads from inside too)
//   interior  Group: rugs, beds, lanterns, cushions... (small details, culled close by the game)
//   wall      [[x,z,r],...] collision circles along the wall, leaving the doorway open
//   furniture [[x,z,r],...] collision for big furniture (beds, tables)
//   bulbs     [[x,y,z,color],...] fairy lights inside
//   info      {shape:'round'|'rect', R | hw,hd, wallH, peak, kind, label}
//   roofAt(lx,lz) height of the ceiling at a local point (for the camera), inside(lx,lz,m) footprint test
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as KIT from './gfx/campkit.js?v=2';   // the outsides (?look=old: the ones in here)
import { OLD } from './gfx/look.js?v=5';

export const TENT_KINDS = ['bell', 'yurt', 'dome', 'moroccan'];
const DISCO = new THREE.IcosahedronGeometry(.16, 1);
const CROWN = new THREE.TorusGeometry(.55, .07, 6, 20);
const DOME_POLE = new THREE.TorusGeometry(1, .025, 4, 24, Math.PI);
const TAU = Math.PI * 2;
let H = { neon: (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c }) };
export function initTents(helpers) { H = Object.assign(H, helpers || {}); }

// ---------- materials (cached; the game merges plain colors by finish anyway) ----------
const MC = new Map();
function mat(color, o = {}) {
  let k = '' + color; for (const n in o) k += '|' + n + ':' + (o[n] && o[n].isTexture ? o[n].uuid : o[n]); // (JSON.stringify would serialize a texture's whole image)
  if (!MC.has(k)) MC.set(k, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .9, metalness: 0 }, o)));
  return MC.get(k);
}
// canvas glows warm at night from the lanterns inside: userData.glow is picked up by the game's night ramp
const fabric = c => { const m = mat(c, { roughness: .95, side: THREE.DoubleSide }); m.userData.glow = .24; return m; };
const TEX = new Map();
function patternTex(key, draw, w = 256, h = 256, rep = [1, 1]) {
  if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4;
  TEX.set(key, t); return t;
}
// Moroccan wall cloth: bands of stars and diamonds
const MOR_PAL = [['#7a1f2b', '#e0a83a', '#1f4f7a', '#f2e6c8'], ['#1d3b5c', '#d9a441', '#a3263a', '#efe2c2'], ['#2e5a3a', '#e6b450', '#8c2f39', '#f4ead2'], ['#5a2a6b', '#e9b949', '#2b7a78', '#f6ecd6']];
function moroccanTex(i) {
  const p = MOR_PAL[i % MOR_PAL.length];
  return patternTex('mor' + i, (x, w, h) => {
    x.fillStyle = p[0]; x.fillRect(0, 0, w, h);
    x.fillStyle = p[1]; x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14);
    for (let row = 0; row < 3; row++) {
      const cy = 50 + row * 78;
      for (let k = 0; k < 4; k++) {
        const cx = 32 + k * 64; x.fillStyle = row % 2 ? p[2] : p[3];
        x.beginPath(); x.moveTo(cx, cy - 24); x.lineTo(cx + 22, cy); x.lineTo(cx, cy + 24); x.lineTo(cx - 22, cy); x.closePath(); x.fill();
        x.fillStyle = p[1]; x.beginPath(); for (let s = 0; s < 16; s++) { const a = s / 16 * TAU, r = s % 2 ? 4 : 10; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.fill();
      }
    }
  }, 256, 256, [2, 1]);
}
const RUG_PAL = [['#8c2f39', '#e6b450', '#2b4c6f'], ['#2b4c6f', '#e9d8a6', '#bb3e03'], ['#3d405b', '#f2cc8f', '#e07a5f'], ['#264653', '#e9c46a', '#e76f51'], ['#6d2e46', '#d5b9b2', '#a26769']];
function rugTex(i) {
  const p = RUG_PAL[i % RUG_PAL.length];
  return patternTex('rug' + i, (x, w, h) => {
    x.fillStyle = p[0]; x.fillRect(0, 0, w, h);
    x.strokeStyle = p[1]; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28);
    x.lineWidth = 4; x.strokeRect(30, 30, w - 60, h - 60);
    x.fillStyle = p[2]; x.beginPath(); x.moveTo(w / 2, 50); x.lineTo(w - 50, h / 2); x.lineTo(w / 2, h - 50); x.lineTo(50, h / 2); x.closePath(); x.fill();
    x.fillStyle = p[1]; x.beginPath(); x.moveTo(w / 2, 90); x.lineTo(w - 90, h / 2); x.lineTo(w / 2, h - 90); x.lineTo(90, h / 2); x.closePath(); x.fill();
    x.fillStyle = p[0]; x.beginPath(); x.arc(w / 2, h / 2, 16, 0, TAU); x.fill();
  });
}
const tapestryTex = i => patternTex('tap' + i, (x, w, h) => {
  const cols = [['#2a0e5c', '#ff4fa8', '#46f1ff', '#ffd23f'], ['#0d3b4a', '#ffb35a', '#9b6bff', '#2ee59d'], ['#3b0d2a', '#ffd23f', '#ff6b35', '#46f1ff']][i % 3];
  x.fillStyle = cols[0]; x.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  for (let r = 6; r >= 1; r--) { x.fillStyle = cols[1 + r % 3]; x.beginPath(); for (let s = 0; s <= 48; s++) { const a = s / 48 * TAU, rr = r * 18 * (1 + .12 * Math.sin(a * 8)); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); }
});

// ---------- small helpers ----------
function box(m, w, h, d, x, y, z, parent, ry = 0) { const o = new THREE.Mesh(BOX, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o; }
// shared unit shapes, scaled per use: thousands of tents share a handful of geometries
const GC = new Map();
function cylGeo(rt, rb, seg) { const k = rt.toFixed(3) + '|' + rb.toFixed(3) + '|' + seg; if (!GC.has(k)) GC.set(k, new THREE.CylinderGeometry(rt, rb, 1, seg)); return GC.get(k); }
function cyl(m, rt, rb, h, x, y, z, parent, seg = 10) { const o = new THREE.Mesh(cylGeo(rt, rb, seg), m); o.scale.y = h; o.position.set(x, y, z); parent.add(o); return o; }
const CIRCLE = new THREE.CircleGeometry(1, 28), PLANE = new THREE.PlaneGeometry(1, 1);
function sph(m, sx, sy, sz, x, y, z, parent) { const o = new THREE.Mesh(SPH, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); parent.add(o); return o; }
const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = OLD ? new THREE.SphereGeometry(1, 10, 7) : new THREE.SphereGeometry(1, 8, 5);
// drop the triangles of a shell that sit in the doorway (centered on local +Z)
function cutDoor(geo, half, doorH) {
  const g = geo.index ? geo.toNonIndexed() : geo; const p = g.attributes.position, n = p.count / 3; const keep = [];
  for (let t = 0; t < n; t++) {
    let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += p.getX(t * 3 + k); cy += p.getY(t * 3 + k); cz += p.getZ(t * 3 + k); }
    cx /= 3; cy /= 3; cz /= 3; const a = Math.atan2(cx, cz);
    if (Math.abs(a) < half && cy < doorH) continue; keep.push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const src = g.attributes[name], sz = src.itemSize, arr = new Float32Array(keep.length * 3 * sz);
    keep.forEach((t, i) => { for (let k = 0; k < 3 * sz; k++) arr[i * 3 * sz + k] = src.array[t * 3 * sz + k]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, sz));
  }
  return out;
}
function lathe(profile, seg = 40) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
function ringCircles(R, doorHalf, out, rr = .32) {
  const n = Math.ceil(TAU * R / .42);
  for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI; if (Math.abs(a) < doorHalf + rr / R * .9) continue; out.push([Math.sin(a) * R, Math.cos(a) * R, rr]); }
}

// ---------- interiors ----------
const BAG = [0x2f6db5, 0xc8463a, 0x2f8e70, 0x6c4a9e, 0xe0a03a, 0x48525e, 0xb83a72];
const BLANKET = [0xd7263d, 0x3a74b0, 0xffd23f, 0x2ee59d, 0x9b6bff, 0xf4a261, 0xe9e1cf, 0xff8cc6];
const WARM = [0xffc46b, 0xffb347, 0xffe1a8, 0xff9e5e];
const RAINBOW = [0xff4fa8, 0x46f1ff, 0xb4ff39, 0xffd23f, 0x9b6bff, 0xff6b35];
function lantern(rng, x, y, z, parent, hang) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const frame = mat(0x2a2a2e, { roughness: .5, metalness: .6 });
  cyl(frame, .09, .11, .04, 0, 0, 0, g, 10); cyl(frame, .07, .09, .05, 0, .3, 0, g, 10);
  const glow = H.neon(pick(rng, WARM), .8); cyl(glow, .075, .075, .24, 0, .15, 0, g, 10);
  if (hang) cyl(frame, .008, .008, hang, 0, .33 + hang / 2, 0, g, 4);
  return g;
}
function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
function bed(rng, x, z, ry, parent, furn, double) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const w = double ? 1.45 : .78, L = 1.95;
  if (double) { box(mat(0x3d4f6b, { roughness: .6 }), w, .24, L, 0, .12, 0, g); }
  else box(mat(0x3a3f44, { roughness: .8 }), w, .05, L, 0, .03, 0, g); // sleeping pad
  const bc = pick(rng, double ? BLANKET : BAG), top = double ? .25 : .06;
  box(mat(bc, { roughness: .95 }), w * .96, .14, L * .72, 0, top + .07, .2, g); // blanket / bag
  if (double) box(mat(pick(rng, BLANKET), { roughness: .95 }), w * .97, .03, L * .3, 0, top + .16, -.05, g);
  const pw = double ? .55 : .5; for (let k = 0; k < (double ? 2 : 1); k++) sph(mat(rng() < .6 ? 0xf3efe6 : pick(rng, BLANKET), { roughness: .9 }), pw / 2, .09, .2, double ? (k ? .33 : -.33) : 0, top + .1, -L / 2 + .25, g);
  // collision: two circles along the bed
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const lz of [-.55, .45]) furn.push([x + lz * s, z + lz * c, double ? .72 : .45]);
  return g;
}
function cooler(rng, x, z, ry, parent) {
  const col = pick(rng, [0x2f6db5, 0xd7263d, 0x2f8e70, 0xe9e1cf]);
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  box(mat(col, { roughness: .5 }), .72, .4, .42, 0, .2, 0, g); box(mat(0xf2f2f2, { roughness: .5 }), .74, .06, .44, 0, .42, 0, g);
  return g;
}
function crate(rng, x, z, ry, parent, y = 0) {
  const col = pick(rng, [0x2f6db5, 0xd7263d, 0x2f8e70, 0xffd23f, 0x6c4a9e, 0x2a2a30]);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const m = mat(col, { roughness: .6 });
  box(m, .4, .05, .4, 0, .02, 0, g); box(m, .4, .3, .04, 0, .17, .18, g); box(m, .4, .3, .04, 0, .17, -.18, g); box(m, .04, .3, .4, .18, .17, 0, g); box(m, .04, .3, .4, -.18, .17, 0, g);
  return g;
}
function backpack(rng, x, z, ry, parent) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const m = mat(pick(rng, BAG), { roughness: .8 });
  box(m, .36, .5, .22, 0, .25, 0, g); sph(m, .18, .06, .11, 0, .5, 0, g); box(mat(0x222222), .3, .14, .06, 0, .18, .13, g);
  return g;
}
function jug(x, z, parent) { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g); box(mat(0x3b8fd6, { roughness: .3 }), .3, .42, .3, 0, .21, 0, g); cyl(mat(0x1d3b5c), .05, .05, .06, 0, .45, 0, g, 8); return g; }
function pouf(rng, x, z, parent) { sph(mat(pick(rng, BLANKET), { roughness: .95 }), .32, .18, .32, x, .16, z, parent); }
function cushion(rng, x, z, ry, parent) { const o = box(mat(pick(rng, BLANKET), { roughness: .95 }), .6, .14, .6, x, .07, z, parent, ry); return o; }
function lowTable(rng, x, z, parent, furn) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const wood = mat(0x7a5532, { roughness: .7 });
  cyl(wood, .55, .55, .05, 0, .36, 0, g, 18); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4; cyl(wood, .03, .03, .34, Math.cos(a) * .4, .17, Math.sin(a) * .4, g, 6); }
  const brass = mat(0xc9a03a, { roughness: .3, metalness: .8 });
  sph(brass, .1, .09, .1, .12, .46, -.05, g); cyl(brass, .015, .02, .12, .22, .48, -.05, g, 6);
  for (let k = 0; k < 3; k++) cyl(mat(pick(rng, [0x3a8fd6, 0xd7263d, 0x2ee59d, 0xffd23f]), { roughness: .2 }), .035, .03, .08, -.15 + k * .1, .43, .18, g, 8);
  furn.push([x, z, .62]);
  return g;
}
function costumeRack(rng, x, z, ry, parent) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const pole = mat(0x9a9ea3, { metalness: .7, roughness: .4 });
  cyl(pole, .02, .02, 1.5, -.55, .75, 0, g, 6); cyl(pole, .02, .02, 1.5, .55, .75, 0, g, 6);
  const bar = cyl(pole, .02, .02, 1.12, 0, 1.48, 0, g, 6); bar.rotation.z = Math.PI / 2;
  for (let k = 0; k < 6; k++) {
    const col = pick(rng, [0xff4fa8, 0x46f1ff, 0xffd23f, 0x9b6bff, 0xff6b35, 0x2ee59d, 0xf2efe8, 0xd7263d]);
    const glowy = rng() < .3; const m = glowy ? H.neon(col, .35) : mat(col, { roughness: rng() < .4 ? .25 : .8, metalness: rng() < .3 ? .6 : 0 });
    box(m, .08, R(rng, .7, 1.1), R(rng, .34, .46), -.45 + k * .18, 1.45 - .45, 0, g);
  }
  return g;
}
function discoBall(x, y, z, parent) {
  const m = mat(0xffffff, { roughness: .05, metalness: 1, flatShading: true });
  const o = new THREE.Mesh(DISCO, m); o.position.set(x, y, z); parent.add(o);
  cyl(mat(0x222222), .006, .006, .5, x, y + .4, z, parent, 4);
}
function R(rng, a, b) { return a + (b - a) * rng(); }
function rug(rng, shape, a, b, parent) {
  const patterned = rng() < .65;
  const m = patterned ? mat(0xffffff, { map: rugTex(Math.floor(rng() * RUG_PAL.length)), roughness: 1 }) : mat(pick(rng, [0x8c2f39, 0x2b4c6f, 0x6c4a9e, 0x2f8e70, 0xc8a06a]), { roughness: 1 });
  const o = new THREE.Mesh(shape === 'round' ? CIRCLE : PLANE, m); o.scale.set(a, shape === 'round' ? a : b, 1); o.rotation.x = -Math.PI / 2; o.position.y = .025; parent.add(o); return o;
}
// lay out the furniture of a round tent of interior radius r (door at +Z)
function furnishRound(rng, r, wallH, parent, furn, kind) {
  rug(rng, 'round', r - .15, 0, parent);
  const double = rng() < .55;
  // bed against the back wall, long side along X
  bed(rng, R(rng, -.4, .4), -(r - (double ? 1.05 : .75)), Math.PI / 2 + R(rng, -.12, .12), parent, furn, double);
  if (!double && rng() < .7) bed(rng, (rng() < .5 ? -1 : 1) * (r - .8), R(rng, -.6, .3), R(rng, -.2, .2), parent, furn, false);
  const side = rng() < .5 ? -1 : 1;
  // bedside crate with a lantern
  const cx = side * (r - .75), cz = -r * .35; crate(rng, cx, cz, R(rng, 0, 1), parent); lantern(rng, cx, .33, cz, parent);
  cooler(rng, -side * (r - .7), r * .25, R(rng, -.3, .3) + Math.PI / 2, parent);
  if (rng() < .7) backpack(rng, side * (r - .7), r * .3, R(rng, 0, TAU), parent);
  if (rng() < .6) jug(-side * (r - .9), -r * .1, parent);
  if (kind === 'yurt' || rng() < .35) { for (let k = 0; k < 3; k++) pouf(rng, R(rng, -.6, .6), R(rng, -.2, .7), parent); }
  if (rng() < .4) costumeRack(rng, side * (r - .55), -.2, Math.PI / 2 * side, parent);
  if (rng() < .3) discoBall(0, wallH * .95, 0, parent);
}
function furnishRect(rng, hw, hd, wallH, parent, furn) {
  rug(rng, 'rect', hw * 2 - .5, hd * 2 - .5, parent);
  // a lounge: cushions round a low table, bed at the back
  bed(rng, R(rng, -.5, .5), -(hd - .95), Math.PI / 2, parent, furn, true);
  lowTable(rng, 0, .35, parent, furn);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; cushion(rng, Math.cos(a) * 1.05, .35 + Math.sin(a) * 1.05, a, parent); }
  for (const sx of [-1, 1]) { lantern(rng, sx * (hw - .5), 0, hd - .6, parent); pouf(rng, sx * (hw - .6), -.2, parent); }
  lantern(rng, 0, wallH + .1, .35, parent, .5);
  const tp = new THREE.Mesh(PLANE, mat(0xffffff, { map: tapestryTex(Math.floor(rng() * 3)), roughness: 1, side: THREE.DoubleSide }));
  tp.scale.set(1.8, 1.1, 1); tp.position.set(0, 1.25, -hd + .06); parent.add(tp);
  if (rng() < .5) costumeRack(rng, hw - .5, -.4, -Math.PI / 2, parent);
}
function fairyRound(rng, r, y, doorHalf, bulbs) {
  const pal = rng() < .55 ? WARM : RAINBOW; const n = Math.round(r * 6);
  for (let i = 0; i < n; i++) { const a = -Math.PI + (i + .5) / n * TAU; if (Math.abs(a) < doorHalf + .05) continue; bulbs.push([Math.sin(a) * r, y - Math.abs(Math.sin(i * 1.7)) * .12, Math.cos(a) * r, pick(rng, pal)]); }
}

// ---------- the tents ----------
export function buildTent(kind, rng, opts = {}) {
  const shell = new THREE.Group(), interior = new THREE.Group();
  const wall = [], furn = [], bulbs = [];
  let info, roofAt, inside;
  if (kind === 'moroccan') {
    const hw = opts.hw || R(rng, 3, 3.5), hd = opts.hd || R(rng, 2.5, 2.9), wallH = 2.15, peak = 3.35, doorW = 1.7;
    const pal = Math.floor(rng() * MOR_PAL.length), cloth = mat(0xffffff, { map: moroccanTex(pal), emissiveMap: moroccanTex(pal), emissive: 0xffc890, emissiveIntensity: 0, roughness: .95, side: THREE.DoubleSide }); cloth.userData.glow = .2;
    const roofC = fabric(['#7a1f2b', '#1d3b5c', '#2e5a3a', '#5a2a6b'].map(c => new THREE.Color(c).getHex())[pal]);
    const wallPanel = (w, x, z, ry) => { const o = new THREE.Mesh(PLANE, cloth); o.scale.set(w, wallH, 1); o.position.set(x, wallH / 2, z); o.rotation.y = ry; shell.add(o); };
    wallPanel(hw * 2, 0, -hd, 0); wallPanel(hd * 2, -hw, 0, Math.PI / 2); wallPanel(hd * 2, hw, 0, Math.PI / 2);
    const sideW = hw - doorW / 2; wallPanel(sideW, -(doorW / 2 + sideW / 2), hd, 0); wallPanel(sideW, doorW / 2 + sideW / 2, hd, 0);
    if (OLD) {
    // gable roof, ridge along X
    const rg = new THREE.BufferGeometry(); const o = .25, X = hw + o, Z = hd + o, yE = wallH - .12;
    const v = [-X, yE, Z, X, yE, Z, X, peak, 0, -X, yE, Z, X, peak, 0, -X, peak, 0, X, yE, -Z, -X, yE, -Z, -X, peak, 0, X, yE, -Z, -X, peak, 0, X, peak, 0,
      -hw, wallH, hd, -hw, wallH, -hd, -hw, peak - .05, 0, hw, wallH, -hd, hw, wallH, hd, hw, peak - .05, 0];
    rg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); rg.computeVertexNormals(); shell.add(new THREE.Mesh(rg, roofC));
    // scalloped valance, door frame and posts
    const gold = mat(0xd9a441, { roughness: .5, metalness: .3 });
    for (const z of [-Z, Z]) box(gold, X * 2, .14, .04, 0, yE - .02, z, shell);
    const post = mat(0x6b4a2a, { roughness: .7 });
    for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [-doorW / 2, hd], [doorW / 2, hd]]) cyl(post, .05, .05, wallH, x, wallH / 2, z, shell, 6);
    cyl(post, .05, .05, peak, -hw * .5, peak / 2, 0, shell, 6); cyl(post, .05, .05, peak, hw * .5, peak / 2, 0, shell, 6);
    for (const s of [-1, 1]) { const flap = new THREE.Mesh(PLANE, cloth); flap.scale.set(.5, wallH * .9, 1); flap.position.set(s * (doorW / 2 + .22), wallH * .45, hd + .05); flap.rotation.y = s * .5; shell.add(flap); }
    } else KIT.moroccan({ hw, hd, wallH, peak, door: doorW, color: roofC.color.getHex() }, shell);
    furn.push([-hw * .5, 0, .2], [hw * .5, 0, .2]);
    // walls: circles along the rectangle, door gap on +Z
    const rr = .3, step = .42;
    for (let x = -hw; x <= hw + 1e-6; x += step) { wall.push([x, -hd, rr]); if (Math.abs(x) > doorW / 2 + rr * .9) wall.push([x, hd, rr]); }
    for (let z = -hd + step; z < hd; z += step) { wall.push([-hw, z, rr]); wall.push([hw, z, rr]); }
    furnishRect(rng, hw, hd, wallH, interior, furn);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const t = (k + .5) / 9; bulbs.push([-hw + .1 + t * (hw * 2 - .2), wallH - .05 - Math.sin(t * Math.PI) * .25, s * (hd - .12), pick(rng, WARM)]); }
    info = { shape: 'rect', hw, hd, wallH, peak, kind, label: 'Moroccan tent' };
    roofAt = (lx, lz) => wallH + (peak - wallH) * Math.max(0, 1 - Math.abs(lz) / hd);
    inside = (lx, lz, m = 0) => Math.abs(lx) < hw - m && Math.abs(lz) < hd - m;
  } else {
    let R0, wallH, peak, profile, col, label, doorH;
    const C = opts.color;
    if (kind === 'bell') {
      R0 = opts.R || R(rng, 3.1, 3.8); wallH = 1.95; peak = R(rng, 3.7, 4.1); doorH = wallH + .02;
      profile = [[R0, 0], [R0, wallH], [R0 + .12, wallH - .05], [.08, peak]];
      col = C || pick(rng, [0xece2cc, 0xe6dcc3, 0xdccfb2, 0xf0e8d6, 0xd9c7a0, 0xc9b28a]); label = 'bell tent';
    } else if (kind === 'yurt') {
      R0 = opts.R || R(rng, 3.4, 4.2); wallH = 2.05; peak = R(rng, 3.2, 3.5); doorH = wallH + .02;
      profile = [[R0, 0], [R0, wallH], [R0 + .08, wallH - .02], [.55, peak]];
      col = C || pick(rng, [0xf1ece1, 0xe9e1cf, 0xd8c9a8, 0xcfc6b4, 0xb9b09c]); label = 'yurt';
    } else { // dome: a tall cabin dome tent
      R0 = opts.R || R(rng, 3, 3.5); wallH = 1.6; peak = R(rng, 2.55, 2.75); doorH = 2.05;
      profile = []; for (let i = 0; i <= 9; i++) { const t = i / 9, r = R0 * Math.cos(t * Math.PI / 2) ** .5, y = peak * Math.sin(t * Math.PI / 2); profile.push([Math.max(.02, r), y]); }
      col = C || pick(rng, [0xff6b35, 0x3a74b0, 0x2f8e70, 0xe0a03a, 0x6c4a9e, 0xd7263d, 0x46a0c8, 0x9bbf3a]); label = 'dome tent';
    }
    const doorHalf = Math.asin(Math.min(.9, .86 / R0));
    if (OLD) { const geo = cutDoor(lathe(profile, kind === 'dome' ? 30 : 32), doorHalf, doorH); // keeps the lathe's smooth normals
    shell.add(new THREE.Mesh(geo, fabric(col))); }
    const skin = (accent, accent2) => KIT.walkIn(kind, { R: R0, wallH, peak, half: doorHalf, color: col, accent, accent2 }, shell);
    if (kind === 'bell' && !OLD) { furn.push([0, 0, .14]); skin(pick(rng, [0xd7263d, 0xffb52e, 0x3a74b0, 0xff4fa8])); lantern(rng, 0, wallH + .25, .25, interior, .6); }
    else if (kind === 'yurt' && !OLD) { const a = pick(rng, [0xd2483a, 0x2f6f9f, 0x2f8e70, 0xe0a52e]); skin(a, pick(rng, [0xd7263d, 0x2b6cb0, 0xe9a23b, 0x2f8e70])); }
    else if (kind === 'dome' && !OLD) { skin([0xffc23d, 0xff6b8a, 0x2fb6a8, 0xffffff, 0xff8a3c][Math.floor(R0 * 977) % 5]); lantern(rng, 0, peak - .55, 0, interior, .2); }
    else if (kind === 'bell') {
      const pole = mat(0x8a6a44, { roughness: .7 }); cyl(pole, .05, .05, peak, 0, peak / 2, 0, shell, 8); furn.push([0, 0, .14]);
      // tied-back door flaps and a little pennant
      for (const s of [-1, 1]) { const f = new THREE.Mesh(PLANE, fabric(col)); f.scale.set(.45, wallH, 1); const a = s * (doorHalf + .1); f.position.set(Math.sin(a) * (R0 + .05), wallH / 2, Math.cos(a) * (R0 + .05)); f.rotation.y = a + s * .6; shell.add(f); }
      const pen = new THREE.Mesh(PLANE, fabric(pick(rng, [0xd7263d, 0xffd23f, 0x3a74b0, 0xff4fa8]))); pen.scale.set(.5, .3, 1); pen.position.set(.26, peak + .35, 0); shell.add(pen); cyl(pole, .02, .02, .7, 0, peak + .3, 0, shell, 6);
      lantern(rng, 0, wallH + .25, .25, interior, .6);
      // guy ropes and stakes
      const rope = mat(0xb9a884, { roughness: 1 });
      for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < doorHalf + .25) continue; const x0 = Math.sin(a) * (R0 + .1), z0 = Math.cos(a) * (R0 + .1), x1 = Math.sin(a) * (R0 + 1.3), z1 = Math.cos(a) * (R0 + 1.3); const L = Math.hypot(x1 - x0, wallH - .1, z1 - z0); const r = cyl(rope, .012, .012, L, (x0 + x1) / 2, wallH / 2, (z0 + z1) / 2, shell, 4); r.lookAt(x1, 0, z1); r.rotateX(Math.PI / 2); }
    } else if (kind === 'yurt') {
      const wood = mat(0xb5793d, { roughness: .6 });
      const crown = new THREE.Mesh(CROWN, wood); crown.rotation.x = Math.PI / 2; crown.position.y = peak + .02; shell.add(crown);
      const sky = new THREE.Mesh(CIRCLE, mat(0xbfd8e6, { roughness: .2, metalness: .1, side: THREE.DoubleSide })); sky.scale.set(.55, .55, 1); sky.rotation.x = -Math.PI / 2; sky.position.y = peak + .03; shell.add(sky);
      // roof rafters inside, wall band outside, painted door frame
      for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; const x0 = Math.sin(a) * .55, z0 = Math.cos(a) * .55, x1 = Math.sin(a) * (R0 - .05), z1 = Math.cos(a) * (R0 - .05); const L = Math.hypot(x1 - x0, peak - wallH, z1 - z0); const r = cyl(wood, .025, .025, L, (x0 + x1) / 2, (peak + wallH) / 2 - .05, (z0 + z1) / 2, interior, 4); r.lookAt(x1, wallH - .05, z1); r.rotateX(Math.PI / 2); }
      const band = new THREE.Mesh(new THREE.CylinderGeometry(R0 + .03, R0 + .03, .16, 32, 1, true), mat(pick(rng, [0xa82f25, 0x2b4c6f, 0x2f8e70, 0xc9a03a]), { roughness: .8, side: THREE.DoubleSide })); band.position.y = wallH - .25; shell.add(band);
      const doorC = mat(pick(rng, [0xd7263d, 0x2b6cb0, 0xe9a23b, 0x2f8e70]), { roughness: .5 }); const dx = Math.sin(doorHalf) * R0, dz = Math.cos(doorHalf) * R0;
      for (const s of [-1, 1]) box(doorC, .12, wallH, .12, s * dx, wallH / 2, dz, shell); box(doorC, dx * 2 + .12, .14, .14, 0, wallH - .05, dz, shell);
      const leaf = box(doorC, .06, wallH - .2, dx * 1.6, dx + .05, (wallH - .2) / 2, dz + dx * .8, shell);
      leaf.rotation.y = .15;
    } else {
      // dome: crossing poles and a rain fly stripe
      const pole = mat(0x2a2a30, { roughness: .4, metalness: .5 });
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const t = new THREE.Mesh(DOME_POLE, pole); t.scale.set(R0 + .02, peak + .02, 1); t.rotation.y = a; shell.add(t); }
      lantern(rng, 0, peak - .55, 0, interior, .2);
    }
    ringCircles(R0 - .02, doorHalf, wall);
    const rIn = R0 - .45;
    furnishRound(rng, rIn, Math.min(wallH, peak - .4), interior, furn, kind);
    if (kind === 'dome') { const fy = peak * .62; fairyRound(rng, R0 * Math.pow(1 - .62 * .62, .25) - .15, fy, doorHalf, bulbs); }
    else fairyRound(rng, R0 - .12, wallH - .05, doorHalf, bulbs);
    info = { shape: 'round', R: R0, wallH, peak, kind, label };
    if (kind === 'dome') roofAt = (lx, lz) => { const r = Math.min(1, Math.hypot(lx, lz) / R0); return peak * Math.sqrt(Math.max(0, 1 - r ** 4)); };
    else roofAt = (lx, lz) => { const r = Math.hypot(lx, lz); return r >= R0 ? wallH : wallH + (peak - wallH) * Math.min(1, (R0 - r) / (R0 - (kind === 'yurt' ? .55 : .08))); };
    inside = (lx, lz, m = 0) => Math.hypot(lx, lz) < R0 - m;
  }
  shell.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  interior.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  return { shell, interior, wall, furniture: furn, bulbs, info, roofAt, inside };
}
