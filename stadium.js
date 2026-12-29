// stadium.js — the Stone Stadium: a stone colosseum next to the Man where two human teams
// play soccer with a huge carved stone ball. Everything here is in the stadium's LOCAL frame:
// x runs the length of the pitch (goals at x = ±PITCH.hx), z runs across it.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { lamp } from './gfx/lamps.js?v=4';
import { OLD } from './gfx/look.js?v=5';
import { soft } from './gfx/air.js?v=4';
import * as LF from './gfx/lightfield.js?v=4';
import { rng as dice, tube, turn, pleats, puff, slabs, merge } from './gfx/placekit.js?v=2';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

export const PITCH = { hx: 32, hz: 20, goalHalf: 7, goalH: 5.2, goalDepth: 3.2 };
export const FOOT = { hx: 48, hz: 35 };          // outer footprint, used to keep other art out
export const BALL_R = 0.27;                       // the stone ball (54 cm across, about knee high on the players)

export const TEAMS = [
  { name: 'Lava Rocks', short: 'LAVA', glow: 0xff6a1f, css: '#ff8a3d',
    stones: [['Red Jasper', 0x9b3b2a], ['Sandstone', 0xc98a55], ['Amber', 0xc7801e], ['Terracotta', 0xb5562f], ['Pumice', 0xd9b48c]] },
  { name: 'Granite Giants', short: 'GRANITE', glow: 0x3fd8ff, css: '#5fd8ff',
    stones: [['Granite', 0x8d8d8f], ['Basalt', 0x3a3c40], ['Jade', 0x4f8f6a], ['Slate', 0x52607a], ['Marble', 0xe8e4dc]] },
];
// roles: 0 keeper, 1-2 defenders, 3-4 forwards. Homes are in "attack" coords (own goal at fx = -hx).
const HOMES = [[-29, 0], [-17, -8], [-17, 8], [-4, -7], [-4, 7]];

function rng(seed) { let a = seed | 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// lumpy boulder: icosahedron with per-vertex jitter (vertices keyed by position so it stays closed)
function rockGeo(seed, detail = 1, jag = 0.18) {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, m = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
    let s = m.get(k); if (s === undefined) { s = 1 + (r() - 0.5) * 2 * jag; m.set(k, s); }
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  g.computeVertexNormals(); return g;
}
const stoneMat = (col, rough = 0.9) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: 0, flatShading: true });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ------------------------------------------------------------------ carved stone
// one picture of a wall, 8 x 8 m, laid on every block in metres: rows of rounded blocks in honey, peach, rose and ochre, worn at the corners,
// sand blown into the joints. 'plain' is the same stone without joints (columns, lintels, posts).
const STONE = {};
function stoneTex(kind) {
  if (STONE[kind]) return STONE[kind];
  const t = canvasTex(1024, 1024, (x, w) => {
    const r = dice(kind === 'plain' ? 3 : 8), tones = kind === 'dark' ? ['#a86a58', '#b87a5c', '#9c6466', '#c08a5e'] : ['#efc690', '#e8b27e', '#f3d3a2', '#dfa47c', '#eebc94', '#e6c08a'];
    x.fillStyle = kind === 'dark' ? '#6b4048' : '#a8714f'; x.fillRect(0, 0, w, w);
    const block = (bx, by, bw, bh) => { for (const o of [0, w]) { const X = bx - o; if (X + bw < 0) continue;
      const c = tones[r.k = (r() * tones.length) | 0], q = 9; x.save(); x.beginPath(); x.roundRect(X + 3, by + 3, bw - 6, bh - 6, 16); x.clip(); x.fillStyle = c; x.fillRect(X, by, bw, bh);
      let g = x.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, 'rgba(255,248,220,.5)'); g.addColorStop(.18, 'rgba(255,240,210,.08)'); g.addColorStop(.75, 'rgba(120,60,60,.03)'); g.addColorStop(1, 'rgba(110,50,60,.36)'); x.fillStyle = g; x.fillRect(X, by, bw, bh);
      x.fillStyle = 'rgba(255,250,230,.25)'; x.fillRect(X + 3, by, q, bh); x.fillStyle = 'rgba(110,50,60,.2)'; x.fillRect(X + bw - q - 3, by, q, bh); x.restore(); } };
    if (kind === 'plain') { x.fillStyle = tones[0]; x.fillRect(0, 0, w, w); }
    else for (let y = 0, n = 0; y < w; y += 128, n++) { let px = n % 2 ? -90 : 0; const end = px + w; while (px < end - 1) { let bw = 150 + r() * 150; if (end - px - bw < 140) bw = end - px; block(px + (px < 0 ? w : 0), y, bw, 128); if (px < 0) block(px, y, bw, 128); px += bw; } }
    // weather: soft stains, pits and chips
    for (let i = 0; i < 60; i++) { const a = r() * w, b = r() * w, s = 40 + r() * 130, c = r() < .5 ? '255,236,200' : r() < .5 ? '190,96,84' : '150,110,140'; for (const o of [-w, 0, w]) for (const q of [-w, 0, w]) { const g = x.createRadialGradient(a + o, b + q, 0, a + o, b + q, s); g.addColorStop(0, `rgba(${c},.2)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(a + o - s, b + q - s, s * 2, s * 2); } }
    for (let i = 0; i < 420; i++) { const a = r() * w, b = r() * w, s = 1.5 + r() * r() * 9; x.fillStyle = 'rgba(120,64,60,.34)'; x.beginPath(); x.ellipse(a, b, s, s * .7, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,246,222,.4)'; x.beginPath(); x.ellipse(a, b + s * .8, s * .9, s * .35, 0, 0, 7); x.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return STONE[kind] = t;
}
// texture coordinates in metres from the way each face looks (box, wall or column alike); the foot of a wall is sandier and rosier
function carve(g) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) { const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let j = i; j < i + 3; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); uv[j * 2] = (ny > nx && ny > nz ? X : nx > nz ? Z : X) / 8; uv[j * 2 + 1] = (ny > nx && ny > nz ? Z : Y) / 8;
      const k = Math.min(1, Math.max(0, Y / 3.4)), up = ny > nx && ny > nz ? 1.1 : 1; c[j * 3] = (.95 + .1 * k) * up; c[j * 3 + 1] = (.80 + .24 * k) * up; c[j * 3 + 2] = (.76 + .28 * k) * up; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const carved = (kind, color = 0xffffff) => { const m = new THREE.MeshStandardMaterial({ map: stoneTex(kind), color, roughness: .92, vertexColors: true }); m.userData.carved = 1; return m; };
// everything new round the bowl: striped sails over the back rows, arches with lanterns in the outer wall, banners, a tiled band, bowls of fire
function dressBowl({ box, addStatic, stone, stoneD, root, TIERS, tierH }) {
  const nightMats = [], glowy = (color, day, nite) => { const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: day, roughness: .6 }); nightMats.push([m, day, nite]); return m; };
  const put = (list, m, shadow = true) => { const o = new THREE.Mesh(merge(list), m); o.castShadow = shadow; o.receiveShadow = true; root.add(o); return o; };
  const vc = (nite, tex) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0 });
    m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'); }; nightMats.push([m, 0, nite]); return m; };
  const LAVA = [0xff7a2e, 0xffe2b0], GRAN = [0x2fb4e8, 0xf4fbff], sails = [], cloth = [];
  // sails: strips of cloth from the crown down to poles over the third row, each with a round scallop at its edge
  const strip = (w, L, drop) => { const nx = 6, nz = 6, pos = [], idx = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz, sc = j === nz ? Math.sin(u * Math.PI) * .7 : 0; pos.push((u - .5) * w, -drop * v - Math.sin(v * Math.PI) * .7 - sc, v * L); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const s1 = strip(2.42, 6.6, 1.9), poles = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) { const x = -27.8 + i * 2.42, T = x < 0 ? LAVA : GRAN; if (Math.abs(x) < 15.2) continue; sails.push([s1, x, 14.5, s * 33, 1, 1, 1, 0, s > 0 ? Math.PI : 0, 0, T[i % 2]]); }
    for (let i = 0; i < 12; i++) { const z = -13.3 + i * 2.42, T = s < 0 ? LAVA : GRAN; if (Math.abs(z) < 10.2) continue; sails.push([s1, s * 46, 14.5, z, 1, 1, 1, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0, T[i % 2]]); }
    for (const x of [-28.6, -21.4, -16.4, 16.4, 21.4, 28.6]) poles.push([new THREE.CylinderGeometry(.13, .17, 7.8, 8), x, 8.6, s * 26.6], [new THREE.SphereGeometry(.34, 10, 8), x, 12.6, s * 26.6]);
  }
  if (sails.length) put(sails, vc(.34)); put(poles, new THREE.MeshStandardMaterial({ color: 0xffc23c, roughness: .4, metalness: .2 }));
  // the outer wall: an arch between every two buttresses, dark plum inside, a lantern in each; a band of coloured tiles above
  const arch = (w, h, d) => { const c = []; for (let i = 0; i <= 10; i++) { const a = Math.PI - i / 10 * Math.PI; c.push([Math.cos(a) * w / 2, h - w / 2 + Math.sin(a) * w / 2]); } return slabs([[w / 2, 0], ...c.reverse(), [-w / 2, 0]].reverse(), d, .04); };
  const inA = arch(3.0, 5.4, .3), rim = tube([[-1.7, 0, 0], [-1.7, 3.8, 0], [-1.2, 5.1, 0], [0, 5.7, 0], [1.2, 5.1, 0], [1.7, 3.8, 0], [1.7, 0, 0]], .32, 20, 6), inn = [], rims = [], lights = [[], []], tiles = [], pots = [];
  const face = (x, z, ry, T) => { const c = Math.cos(ry), q = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * q, z - lx * q + lz * c];
    let [a, b] = at(0, .02); inn.push([inA, a, 0, b, 1, 1, 1, 0, ry, 0]); [a, b] = at(0, .2); rims.push([rim, a, 0, b, 1, 1, 1, 0, ry, 0]); [a, b] = at(0, .55); lights[T].push([turn([[0, -.62], [.3, -.5], [.52, 0], [.4, .44], [.12, .6], [0, .62]], 10), a, 3.7, b]);
    for (let i = -4; i <= 4; i++) { [a, b] = at(i * .66, .1); tiles.push([slabs([[-.28, 0], [0, -.42], [.28, 0], [0, .42]], .16, .05), a, 7.1, b, 1, 1, 1, 0, ry, 0, [0x18b0b0, 0xff6f91, 0xffd23f][(i + 6) % 3]]); } };
  for (const s of [-1, 1]) { for (let x = -24; x <= 24; x += 6) face(x, s * 34.42, s > 0 ? 0 : Math.PI, x < 0 ? 0 : 1); for (const z of [-10.5, -3.5, 3.5, 10.5]) face(s * 47.42, z, s * Math.PI / 2, s < 0 ? 0 : 1); }
  put(inn, new THREE.MeshStandardMaterial({ color: 0x6a3a5c, roughness: 1 }), false); addStatic(merge(rims), stone); put(tiles, vc(.25), false);
  const lan = [put(lights[0], glowy(0xffa040, .35, 1.9), false), put(lights[1], glowy(0x48d8ff, .35, 1.9), false)];
  // fish-scale teeth along the back walls, and stone balls on the buttresses
  const teeth = [], balls = [], tooth = slabs([[-.8, 0], [-.8, .7], [-.5, 1.15], [0, 1.32], [.5, 1.15], [.8, .7], [.8, 0]], 1.1, .14);
  for (const s of [-1, 1]) { for (let x = -30; x <= 30; x += 2) { const near = [-26, -13, 13, 26].some(q => Math.abs(x - q) < 4.4); if (!near) teeth.push([tooth, x, 8.5, s * 33.7]); } for (let z = -16; z <= 16; z += 2) if (![-11, 11].some(q => Math.abs(z - q) < 4.4)) teeth.push([tooth, s * 46.7, 8.5, z, 1, 1, 1, 0, Math.PI / 2, 0]);
    for (let x = -27; x <= 27; x += 6) balls.push([puff(.95, 2, 4, .05), x, 8.75, s * 34.9]); for (let z = -14; z <= 14; z += 7) balls.push([puff(.95, 2, 5, .05), s * 47.9, 8.75, z]); }
  addStatic(merge(teeth), stone); addStatic(merge(balls), stoneD);
  // long banners in the four open corners and between the uprights: team colours, a sun for Lava, a mountain for Granite
  const flag = (T, k) => canvasTex(256, 640, (x, w, h) => { const c = T ? ['#1f8fd8', '#8fe6ff', '#f4fbff'] : ['#f0582a', '#ffc23c', '#fff0d0']; x.fillStyle = c[0]; x.fillRect(0, 0, w, h); x.fillStyle = c[1]; x.fillRect(0, 0, w, 40); x.fillRect(18, 0, 12, h); x.fillRect(w - 30, 0, 12, h); for (let y = 420; y < h; y += 60) { x.beginPath(); x.moveTo(30, y + 50); x.lineTo(w / 2, y); x.lineTo(w - 30, y + 50); x.lineTo(w - 30, y + 74); x.lineTo(w / 2, y + 24); x.lineTo(30, y + 74); x.fill(); }
    x.fillStyle = c[2]; x.beginPath(); x.arc(w / 2, 220, 78, 0, 7); x.fill(); x.fillStyle = c[0]; if (T) { x.beginPath(); x.moveTo(w / 2 - 56, 254); x.lineTo(w / 2 - 14, 176); x.lineTo(w / 2 + 6, 212); x.lineTo(w / 2 + 22, 190); x.lineTo(w / 2 + 58, 254); x.fill(); } else { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; x.beginPath(); x.moveTo(w / 2 + Math.cos(a - .2) * 40, 220 + Math.sin(a - .2) * 40); x.lineTo(w / 2 + Math.cos(a) * 68, 220 + Math.sin(a) * 68); x.lineTo(w / 2 + Math.cos(a + .2) * 40, 220 + Math.sin(a + .2) * 40); x.fill(); } x.beginPath(); x.arc(w / 2, 220, 34, 0, 7); x.fill(); } });
  const hang = (w, h) => { const g = new THREE.PlaneGeometry(w, h, 8, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w, v = .5 - p.getY(i) / h; p.setZ(i, Math.sin(u * 9 + v * 3) * .16 * v); if (v > .99) p.setY(i, p.getY(i) + (Math.abs(u) - .5) * 1.4 + .3); } g.computeVertexNormals(); return g; }, hg = hang(3.4, 8.2);
  const flags = [0, 1].map(T => { const t = flag(T), m = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }); nightMats.push([m, .04, .5]); return m; });
  const fl = [[], []]; const fly = (T, x, y, z, ry) => { const g = hg.clone(); g.rotateY(ry); g.translate(x, y, z); fl[T].push(g); };
  for (const s of [-1, 1]) { for (const x of [-26, -13, 13, 26]) { fly(x < 0 ? 0 : 1, x, 10.6, s * 34.9, s > 0 ? 0 : Math.PI); } for (const z of [-11, 11]) fly(s < 0 ? 0 : 1, s * 47.9, 10.6, z, s * Math.PI / 2); for (const x of [-13, 13]) fly(x < 0 ? 0 : 1, x, 10.6, s * 32.6, s > 0 ? Math.PI : 0); }
  fl.forEach((l, T) => { const m = new THREE.Mesh(mergeGeometries(l), flags[T]); m.castShadow = true; root.add(m); });
  // bowls of fire on the trilithons: steady coloured flames, one shape
  const bowl = turn([[0, 0], [.5, .05], [.7, .3], [1.3, .75], [1.35, 1], [1.1, 1]], 14), fire = turn([[0, 0], [.75, .1], [.95, .55], [.6, 1.3], [.2, 2.1], [0, 2.5]], 10), bw = [], fr = [[], []];
  for (const s of [-1, 1]) { for (const x of [-26, 26]) { bw.push([bowl, x, 16.2, s * 33.7]); fr[x < 0 ? 0 : 1].push([fire, x, 17, s * 33.7]); } for (const z of [-11, 11]) { bw.push([bowl, s * 46.7, 16.2, z]); fr[s < 0 ? 0 : 1].push([fire, s * 46.7, 17, z]); } }
  addStatic(merge(bw), stoneD); const fires = [put(fr[0], glowy(0xff8a2a, .8, 2.6), false), put(fr[1], glowy(0x4fdcff, .8, 2.4), false)];
  return n => { for (const [m, a, b] of nightMats) m.emissiveIntensity = a + (b - a) * n; };
}
// a sandstone square with a rose running track and a sun carved round the pitch
function floorTex() {
  return canvasTex(1504, 1088, (x, w, h) => { const k = 16, r = dice(4); x.fillStyle = '#f0cd9c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2; x.fillStyle = i % 2 ? 'rgba(236,150,104,.35)' : 'rgba(255,238,206,.5)'; x.beginPath(); x.moveTo(w / 2, h / 2); x.arc(w / 2, h / 2, w, a, a + Math.PI / 23); x.fill(); }
    const rr = (a, b, rad, c, lw) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); x.roundRect(w / 2 - a * k, h / 2 - b * k, a * 2 * k, b * 2 * k, rad * k); x.stroke(); };
    rr(34.7, 21.7, 3, '#e0705a', 2.6 * k); for (const d of [-1.3, -.45, .45, 1.3]) rr(34.7 + d, 21.7 + d, 3 + d, 'rgba(255,244,224,.85)', 3);
    for (let i = 0; i < 90; i++) { const a = r() * w, b = r() * h, s = 30 + r() * 110, g = x.createRadialGradient(a, b, 0, a, b, s); g.addColorStop(0, 'rgba(255,226,180,.42)'); g.addColorStop(1, 'rgba(255,226,180,0)'); x.fillStyle = g; x.fillRect(a - s, b - s, s * 2, s * 2); }
  });
}
// the grass: bright mown stripes, soft tufts, and sand worn through where the players run most
function dustPitch(x, w, h, m) {
  const r = dice(12); for (let i = 0; i < 5200; i++) { x.fillStyle = r() < .5 ? 'rgba(190,236,110,.28)' : 'rgba(24,96,58,.2)'; x.fillRect(r() * w, r() * h, 1.5, 3 + r() * 4); }
  const worn = (a, b, s, k) => { for (let i = 0; i < 26; i++) { const an = r() * 6.28, d = Math.sqrt(r()) * s, q = s * (.16 + r() * .3), px = a + Math.cos(an) * d, py = b + Math.sin(an) * d * .8, g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, `rgba(240,198,136,${k})`); g.addColorStop(1, 'rgba(240,198,136,0)'); x.fillStyle = g; x.fillRect(px - q, py - q, q * 2, q * 2); } };
  worn(w / 2, h / 2, m(5), .22); for (const s of [-1, 1]) { worn(w / 2 + s * m(PITCH.hx - 3), h / 2, m(6), .3); worn(w / 2 + s * m(PITCH.hx * .5), h / 2 + s * m(7), m(6), .1); } for (let i = 0; i < 34; i++) worn(r() * w, r() < .5 ? 0 : h, m(2.2), .2);
}

// ------------------------------------------------------------------ the players (human athletes)
// Built in meters at ~1.8 m tall, facing +Z, origin at the feet. Each rigid piece of the rig (torso, head, upper arm,
// forearm, thigh, shin) is ONE merged vertex-coloured mesh (+ a glow trim mesh), so a player costs ~20 draw calls.
const KITS = [
  { jersey: '#f0642a', dark: '#b3311b', trim: '#ffd23f', shorts: '#2b1a16', socks: 0xf0642a, boots: 0x1c1c1f, keeper: { jersey: '#8fe33a', dark: '#4f9a1c', trim: '#1d3b12', gloves: 0xffe14d } },
  { jersey: '#2f8fd8', dark: '#1d5c99', trim: '#e9f6ff', shorts: '#f2f4f7', socks: 0x1c3355, boots: 0xf4f4f4, keeper: { jersey: '#ff4fa3', dark: '#b81f6a', trim: '#2a0d1c', gloves: 0x31e0c4 } },
];
const NUMBERS = [[1, 4, 5, 9, 10], [1, 3, 6, 7, 11]];
const SKINS = [0xf5c6a0, 0xe3ae87, 0xc68b62, 0xa56c45, 0x7d4c2f, 0x5b3622];
const HAIRS = [0x1b1411, 0x2e1d14, 0x5a3820, 0x9a6a3a, 0xd8b26a, 0x8f2f14];
let VC_MAT = null; const GLOW_MATS = {};
const vcMat = () => VC_MAT || (VC_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }));
const glowMat = (c) => GLOW_MATS[c] || (GLOW_MATS[c] = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 1.7, roughness: 0.5 }));
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler(), _v4 = new THREE.Vector3(), _s4 = new THREE.Vector3();
// part list -> one mesh: every part gets the same attribute set (position, normal, uv, color) so they merge
function partsMesh(parts, mat) {
  const list = parts.map(([geo, col, t]) => {
    const g = geo.clone(); // all base shapes here are indexed, so they merge
    const [x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0] = t;
    g.applyMatrix4(_m4.compose(_v4.set(x, y, z), _q4.setFromEuler(_e4.set(rx, ry, rz)), _s4.set(sx, sy, sz)));
    const c = new THREE.Color(col ?? 0xffffff), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  });
  const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.castShadow = true; return m;
}
// the jersey: a lathed torso, sampled evenly in height so the canvas maps straight onto it (v = height)
const JERSEY_Y0 = 0.86, JERSEY_Y1 = 1.49;
const JERSEY_R = [[0.86, 0.168], [0.92, 0.158], [1.0, 0.152], [1.08, 0.155], [1.16, 0.164], [1.24, 0.176], [1.31, 0.184], [1.37, 0.182], [1.41, 0.172], [1.44, 0.152], [1.465, 0.118], [1.48, 0.085], [1.49, 0.062]];
let JERSEY_GEO = null;
function jerseyGeo() {
  if (JERSEY_GEO) return JERSEY_GEO;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const y = JERSEY_Y0 + (JERSEY_Y1 - JERSEY_Y0) * i / 24; let k = 0;
    while (k < JERSEY_R.length - 2 && JERSEY_R[k + 1][0] < y) k++;
    const [y0, r0] = JERSEY_R[k], [y1, r1] = JERSEY_R[k + 1], f = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    pts.push(new THREE.Vector2(r0 + (r1 - r0) * (f * f * (3 - 2 * f)), y));
  }
  const g = new THREE.LatheGeometry(pts, 28); g.scale(1.24, 1, 0.8); g.computeVertexNormals(); return JERSEY_GEO = g;
}
function jerseyTexture(kit, number, nick, teamName) {
  return canvasTex(512, 256, (x, w, h) => {
    const V = (y) => (1 - (y - JERSEY_Y0) / (JERSEY_Y1 - JERSEY_Y0)) * h; // torso height -> canvas row
    const grd = x.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, kit.jersey); grd.addColorStop(0.75, kit.jersey); grd.addColorStop(1, kit.dark);
    x.fillStyle = grd; x.fillRect(0, 0, w, h);
    // side panels (u = 0.25 and 0.75 are the player's flanks)
    x.fillStyle = kit.dark; for (const u of [0.25, 0.75]) x.fillRect(u * w - 18, V(1.4), 36, h);
    x.fillStyle = kit.trim; for (const u of [0.25, 0.75]) x.fillRect(u * w - 3, V(1.4), 6, h);
    // collar band + hem
    x.fillRect(0, 0, w, V(1.475)); x.fillRect(0, V(0.885), w, h);
    // back (u = 0.5): nickname over a big number
    x.fillStyle = '#ffffff'; x.strokeStyle = 'rgba(0,0,0,0.55)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.font = '800 30px system-ui,sans-serif'; const nw = x.measureText(nick).width, ns = Math.min(1, 104 / nw);
    x.save(); x.translate(w / 2, V(1.375)); x.scale(ns, 1); x.lineWidth = 5; x.strokeText(nick, 0, 0); x.fillText(nick, 0, 0); x.restore();
    x.font = '900 104px system-ui,sans-serif'; x.lineWidth = 8; x.strokeText(String(number), w / 2, V(1.15)); x.fillText(String(number), w / 2, V(1.15));
    // front: crest on the left chest (u ~ 0.07) and a small number on the right chest (u ~ 0.93)
    const cy = V(1.3); x.fillStyle = kit.trim; x.beginPath(); x.moveTo(0.07 * w - 15, cy - 16); x.lineTo(0.07 * w + 15, cy - 16); x.lineTo(0.07 * w + 15, cy + 2); x.quadraticCurveTo(0.07 * w + 15, cy + 16, 0.07 * w, cy + 22); x.quadraticCurveTo(0.07 * w - 15, cy + 16, 0.07 * w - 15, cy + 2); x.closePath(); x.fill();
    x.fillStyle = kit.jersey; x.font = '900 18px system-ui,sans-serif'; x.fillText(teamName[0], 0.07 * w, cy);
    x.fillStyle = '#ffffff'; x.font = '900 36px system-ui,sans-serif'; x.lineWidth = 4; x.strokeText(String(number), 0.93 * w, cy); x.fillText(String(number), 0.93 * w, cy);
  });
}
const SPH = new THREE.SphereGeometry(1, 18, 12), BOX = new THREE.BoxGeometry(1, 1, 1);
// head: a sphere whose lower half narrows into a jaw and chin (one piece, so no seam)
const HEAD = (() => { const g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = -y; p.setX(i, p.getX(i) * (1 - 0.26 * k * k)); p.setZ(i, p.getZ(i) * (1 - 0.08 * k) + 0.06 * k * k); } }
  g.computeVertexNormals(); return g; })();
const cyl = (rt, rb, h, y0) => { const g = new THREE.CylinderGeometry(rt, rb, h, 14); g.translate(0, y0 - h / 2, 0); return g; }; // top at y0
const ring = (r, tube) => { const g = new THREE.TorusGeometry(r, tube, 6, 18); g.rotateX(Math.PI / 2); return g; };
// a hair cap: part of the unit sphere tilted back BEFORE scaling, so it stays an even shell over the skull
const cap = (theta, tilt) => new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, theta).rotateX(tilt);

function buildBaller(team, idx, ti) {
  const [stoneName] = team.stones[idx];
  const keeper = idx === 0, kitT = KITS[ti], kit = keeper ? { ...kitT, ...kitT.keeper } : kitT;
  const h = ti * 5 + idx, skin = SKINS[(h * 7 + 3) % SKINS.length], hair = HAIRS[(h * 5 + 1) % HAIRS.length], style = (h * 3 + ti) % 5;
  const glow = glowMat(team.glow), vc = vcMat();
  const nick = stoneName.split(' ').pop().toUpperCase(), number = NUMBERS[ti][idx];
  const shorts = new THREE.Color(kit.shorts).getHex(), sleeve = new THREE.Color(kit.jersey).getHex();
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const seg = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
  const build = (grp, parts, glows) => { grp.add(partsMesh(parts, vc)); if (glows && glows.length) grp.add(partsMesh(glows.map(([geo, t]) => [geo, 0xffffff, t]), glow)); };

  // torso: jersey (own textured mesh), shorts, neck
  const jm = new THREE.Mesh(jerseyGeo(), new THREE.MeshStandardMaterial({ map: jerseyTexture(kit, number, nick, team.short), roughness: 0.68 }));
  jm.castShadow = true; body.add(jm);
  build(body, [
    [cyl(0.152, 0.16, 0.13, 0.97), shorts, [0, 0, 0, 1.12, 1, 0.72]],              // shorts waist
    [cyl(0.052, 0.06, 0.12, 1.56), skin, []],                                         // neck
  ], [[ring(0.064, 0.012), [0, 1.488, 0.004, 1.1, 1, 0.95]]]);                     // glowing collar

  // head (pivots at the neck top so it can nod)
  const head = seg(body, 0, 1.54, 0);
  const H = [
    [HEAD, skin, [0, 0.12, 0.004, 0.096, 0.122, 0.106]],                                  // skull, face, jaw
    [SPH, skin, [0, 0.1, 0.104, 0.014, 0.022, 0.016]],                                    // nose
    [BOX, 0x8a3b35, [0, 0.062, 0.096, 0.03, 0.006, 0.01]],                                 // mouth
  ];
  for (const sx of [-1, 1]) {
    H.push([SPH, skin, [sx * 0.096, 0.112, 0, 0.018, 0.03, 0.022]]);                     // ears
    if (OLD) H.push([SPH, 0xffffff, [sx * 0.037, 0.13, 0.09, 0.02, 0.014, 0.012]]);       // eye whites
    H.push(OLD ? [SPH, 0x231a14, [sx * 0.037, 0.13, 0.1, 0.009, 0.009, 0.006]] : [SPH, 0x2a1a22, [sx * 0.04, 0.118, 0.094, 0.0135, 0.02, 0.01]]); if (!OLD) H.push([SPH, 0xffffff, [sx * 0.04 + .004, 0.126, 0.1035, 0.0045, 0.0055, 0.003]], [SPH, 0xff9a8a, [sx * .06, .086, .084, .016, .01, .008]]);                // pupils
    H.push([BOX, hair, [sx * 0.04, 0.156, 0.097, 0.038, 0.009, 0.012, 0, 0, sx * -0.12]]); // brows
  }
  // hair: 0 short crop, 1 buzz, 2 ponytail, 3 afro, 4 top knot
  if (style === 3) H.push([SPH, hair, [0, 0.19, -0.04, 0.135, 0.12, 0.13]]);
  else {
    const tight = style === 1 ? 1.035 : 1.07;
    H.push([cap(style === 1 ? 1.5 : 1.68, -0.56), hair, [0, 0.12, 0.004, 0.096 * tight, 0.122 * tight, 0.106 * tight]]);
    if (style === 2) { H.push([SPH, hair, [0, 0.17, -0.1, 0.04, 0.04, 0.04]]); H.push([cyl(0.028, 0.012, 0.16, 0.16), hair, [0, 0, -0.14, 1, 1, 1, 0.3]]); }
    if (style === 4) H.push([SPH, hair, [0, 0.245, -0.03, 0.045, 0.04, 0.045]]);
  }
  build(head, H, style === 0 || style === 2 ? [[ring(0.094, 0.01), [0, 0.17, 0, 1, 1, 1.1]]] : null); // headband for some

  // arms: shoulder pivot -> upper arm, elbow pivot -> forearm + hand
  const arm = (side) => {
    const sh = seg(body, side * 0.215, 1.405, 0), el = seg(sh, 0, -0.285, 0);
    const longSleeve = keeper;
    build(sh, [
      [SPH, sleeve, [0, -0.005, 0, 0.06, 0.062, 0.06]],
      [cyl(0.056, 0.052, longSleeve ? 0.27 : 0.14, -0.01), sleeve, []],
      ...(longSleeve ? [] : [[cyl(0.047, 0.042, 0.16, -0.12), skin, []]]),
      [SPH, longSleeve ? sleeve : skin, [0, -0.28, 0, 0.044, 0.044, 0.044]],             // elbow
    ]);
    const hand = keeper ? KITS[ti].keeper.gloves : skin;
    build(el, [
      [cyl(0.043, 0.034, 0.24, 0), longSleeve ? sleeve : skin, []],
      [SPH, hand, keeper ? [0, -0.28, 0.006, 0.05, 0.068, 0.036] : [0, -0.28, 0.004, 0.034, 0.05, 0.022]],
    ], !keeper && idx % 2 === 1 ? [[cyl(0.041, 0.041, 0.035, -0.19), []]] : null);         // wristband
    return { sh, el };
  };
  // legs: hip pivot -> shorts leg + thigh, knee pivot -> shin, sock, boot
  const leg = (side) => {
    const hp = seg(body, side * 0.098, 0.9, 0), kn = seg(hp, 0, -0.43, 0);
    build(hp, [
      [cyl(0.094, 0.09, 0.17, 0.01), shorts, []],
      [cyl(0.072, 0.054, 0.3, -0.12), skin, []],
      [SPH, skin, [0, -0.43, 0.004, 0.05, 0.046, 0.05]],                                 // knee
    ]);
    build(kn, [
      [cyl(0.052, 0.04, 0.12, 0), skin, []],
      [cyl(0.054, 0.04, 0.29, -0.1), kit.socks, []],
      [SPH, kit.boots, [0, -0.435, 0.04, 0.052, 0.042, 0.115]],                         // boot
      [BOX, 0x111111, [0, -0.47, 0.04, 0.08, 0.012, 0.21]],                               // sole
    ], [[ring(0.05, 0.007), [0, -0.135, 0]], [BOX, [side * 0.05, -0.43, 0.05, 0.006, 0.02, 0.12]]]); // sock stripe + boot flash
    return { hp, kn };
  };
  const A = arm(-1), B = arm(1), L = leg(-1), R = leg(1);
  const tall = keeper ? 1.93 : 1.72 + ((h * 37) % 10) / 50;
  g.scale.setScalar(tall / 1.8);
  // toy figures like the rest of the city: a big head, a round body, sturdy arms and legs (the joints stay where they were)
  if (!OLD) { g.scale.multiplyScalar(.9); head.scale.set(2.35, 2.15, 2.25); head.position.y = 1.47; jm.scale.set(1.22, 1, 1.4); for (const l of [A, B]) l.sh.scale.set(1.5, 1, 1.5); A.sh.position.x = -.262; B.sh.position.x = .262; for (const l of [L, R]) l.hp.scale.set(1.42, 1, 1.42); L.hp.position.x = -.125; R.hp.position.x = .125; }
  return { g, body, head, armL: A.sh, armR: B.sh, elbowL: A.el, elbowR: B.el, legL: L.hp, legR: R.hp, kneeL: L.kn, kneeR: R.kn,
    scale: 0.46 * tall / 1.8, name: stoneName, team, idx,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), face: 0, ph: Math.random() * 6, kickT: 0, cool: 0, aimZ: 0, side: 1 };
}

// ------------------------------------------------------------------ the big stone ball
function buildBall() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(rockGeo(4242, 3, 0.025), stoneMat(0xd8cfbf, 0.8)); core.scale.setScalar(BALL_R); core.castShadow = true; g.add(core);
  // twelve carved dark pentagons on the icosahedron's vertex directions = a soccer ball made of stone
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set(), dark = stoneMat(0x2c2a28, 0.85);
  const pent = new THREE.CylinderGeometry(BALL_R * 0.36, BALL_R * 0.4, BALL_R * 0.107, 5);
  for (let i = 0; i < ico.count; i++) {
    const v = new THREE.Vector3(ico.getX(i), ico.getY(i), ico.getZ(i)).normalize(), k = v.toArray().map(n => n.toFixed(2)).join();
    if (seen.has(k)) continue; seen.add(k);
    const p = new THREE.Mesh(pent, dark); p.position.copy(v).multiplyScalar(BALL_R * 0.985);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(p);
  }
  return g;
}

// ------------------------------------------------------------------ build
export function buildStadium(opts = {}) {
  const neon = opts.neon || ((c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1 + i) }));
  const glowMap = opts.glowMap;
  const root = new THREE.Group(); root.name = 'stoneStadium';
  const obstacles = [];                       // [lx, lz, r] in local coords
  const statics = new Map();                  // material -> geometries (merged at the end)
  const addStatic = (geo, mat) => { if (!statics.has(mat)) statics.set(mat, []); statics.get(mat).push(geo); };
  const box = (mat, w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); addStatic(g, mat); };

  const stoneA = OLD ? stoneMat(0xb89a74, 0.95) : carved('wall'), stoneB = OLD ? stoneMat(0x9a7f5f, 0.95) : carved('wall', 0xf4c8b4), stoneC = OLD ? stoneMat(0x7d6850, 0.95) : carved('dark', 0xffe6d8), crown = OLD ? stoneMat(0xa89c8c, 0.9) : carved('plain', 0xfff0dc);
  // blocks with soft edges for the crown and the buttresses
  const block = OLD ? box : (mat, w, h, d, x, y, z, ry = 0) => { const a = w / 2, b = h / 2, g = slabs([[-a, -b], [a, -b], [a, b], [-a, b]], d, Math.min(.28, d * .2)).clone(); if (ry) g.rotateY(ry); g.translate(x, y, z); addStatic(g, mat); };

  // packed-sandstone floor inside the bowl, then the pitch
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FOOT.hx * 2 - 2, FOOT.hz * 2 - 2),
    new THREE.MeshStandardMaterial({ color: OLD ? 0xc9b08a : 0xffffff, map: OLD ? null : floorTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.03; floor.receiveShadow = true; root.add(floor);
  const PX = 16; // pixels per meter
  const pitchTex = canvasTex((PITCH.hx * 2 + 4) * PX, (PITCH.hz * 2 + 4) * PX, (x, w, h) => {
    const m = (v) => v * PX, cx = w / 2, cy = h / 2;
    for (let i = 0; i < 17; i++) { x.fillStyle = OLD ? (i % 2 ? '#3e8a38' : '#4b9a42') : i % 2 ? '#4fae4a' : '#78c850'; x.fillRect(i * w / 17, 0, w / 17 + 1, h); }
    if (!OLD) dustPitch(x, w, h, m);
    x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 4;
    x.strokeRect(m(2), m(2), m(PITCH.hx * 2), m(PITCH.hz * 2));
    x.beginPath(); x.moveTo(cx, m(2)); x.lineTo(cx, h - m(2)); x.stroke();
    x.beginPath(); x.arc(cx, cy, m(6), 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, 6, 0, Math.PI * 2); x.fill();
    for (const s of [-1, 1]) {
      const gx = cx + s * m(PITCH.hx);
      x.strokeRect(Math.min(gx, gx - s * m(10)), cy - m(12), m(10), m(24));
      x.strokeRect(Math.min(gx, gx - s * m(4)), cy - m(7.5), m(4), m(15));
      x.beginPath(); x.arc(gx - s * m(7.5), cy, 5, 0, Math.PI * 2); x.fill();
    }
    // the Man, painted at center
    x.strokeStyle = 'rgba(255,214,120,.55)'; x.lineWidth = 5; x.beginPath();
    x.moveTo(cx, cy - m(3)); x.lineTo(cx, cy + m(1.2)); x.moveTo(cx - m(2), cy - m(2.4)); x.lineTo(cx, cy - m(1)); x.lineTo(cx + m(2), cy - m(2.4));
    x.moveTo(cx - m(1.4), cy + m(3.2)); x.lineTo(cx, cy + m(1.2)); x.lineTo(cx + m(1.4), cy + m(3.2)); x.stroke();
  });
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.hx * 2 + 4, PITCH.hz * 2 + 4),
    new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  pitch.rotation.x = -Math.PI / 2; pitch.position.y = 0.06; pitch.receiveShadow = true; root.add(pitch);

  // tiered stone stands: long sides (|z| > 23) and ends (|x| > 36). Corners stay open as entrances.
  const TIERS = 5, tierH = (i) => 0.9 + i * 1.25;
  for (const s of [-1, 1]) {
    for (let i = 0; i < TIERS; i++) {
      const h = tierH(i), z0 = 23 + i * 2, mat = i % 2 ? stoneB : stoneA;
      box(mat, 60, h, 2, 0, h / 2, s * (z0 + 1));
      const x0 = 36 + i * 2;
      box(mat, 2, h, 32, s * (x0 + 1), h / 2, 0);
    }
    box(stoneC, 62, 8.6, 1.4, 0, 4.3, s * 33.7);   // back walls
    box(stoneC, 1.4, 8.6, 34, s * 46.7, 4.3, 0);
    for (let x = -28; x <= 28; x += 2.6) for (let z = 24; z <= 33.5; z += 2.6) obstacles.push([x, s * z, 1.9]);
    for (let z = -15; z <= 15; z += 2.6) for (let x = 37; x <= 46.5; x += 2.6) obstacles.push([s * x, z, 1.9]);
  }
  // neon strips along the tier fronts: orange on the Lava half, cyan on the Granite half
  const nOr = neon(TEAMS[0].glow, 1.1), nCy = neon(TEAMS[1].glow, 1.1);
  for (const s of [-1, 1]) for (let i = 0; i < TIERS; i += 2) {
    const h = tierH(i), z0 = 23 + i * 2;
    box(nOr, 29.6, 0.12, 0.12, -15, h + 0.02, s * (z0 - 0.02));
    box(nCy, 29.6, 0.12, 0.12, 15, h + 0.02, s * (z0 - 0.02));
    box(s < 0 ? nOr : nCy, 0.12, 0.12, 31.6, s * (36 + i * 2 - 0.02), h + 0.02, 0);
  }
  // Stonehenge crown: trilithons along the rim
  // chunky trilithons (two uprights + a lintel), like Stonehenge, spaced around the rim
  for (const s of [-1, 1]) {
    for (const x of [-26, -13, 13, 26]) { block(crown, 2.2, 6.2, 1.9, x - 2.6, 8.6 + 3.1, s * 33.7); block(crown, 2.2, 6.2, 1.9, x + 2.6, 8.6 + 3.1, s * 33.7); block(crown, 8.4, 1.5, 2.2, x, 15.45, s * 33.7, (s * x % 3) * 0.02); }
    for (const z of [-11, 11]) { block(crown, 1.9, 6.2, 2.2, s * 46.7, 8.6 + 3.1, z - 2.6); block(crown, 1.9, 6.2, 2.2, s * 46.7, 8.6 + 3.1, z + 2.6); block(crown, 2.2, 1.5, 8.4, s * 46.7, 15.45, z); }
    // buttresses on the outside walls so the stadium reads as stone from the playa
    for (let x = -27; x <= 27; x += 6) block(stoneB, 1.8, 8.2, 1.1, x, 4.1, s * 34.9);
    for (let z = -14; z <= 14; z += 7) block(stoneB, 1.1, 8.2, 1.8, s * 47.9, 4.1, z);
  }
  // pitch boards with playa slogans (the ball bounces off these)
  const boardTex = canvasTex(1024, 64, (x, w, h) => {
    x.fillStyle = '#16111f'; x.fillRect(0, 0, w, h);
    const words = ['STONE CUP', 'DUST IS LOVE', 'LEAVE NO TRACE', 'GIFT EVERYTHING', 'ROCK ON'];
    x.font = '800 34px system-ui,sans-serif'; x.textBaseline = 'middle'; let px = 16;
    words.forEach((wd, i) => { x.fillStyle = i % 2 ? '#5fd8ff' : '#ff8a3d'; x.fillText(wd, px, h / 2 + 2); px += x.measureText(wd).width + 40; });
  });
  boardTex.wrapS = THREE.RepeatWrapping;
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false });
  const boardMatX = boardMat.clone(); boardMatX.map = boardTex.clone(); boardMatX.map.repeat.set(2.5, 1); boardMatX.map.wrapS = THREE.RepeatWrapping; boardMatX.map.needsUpdate = true;
  boardMat.map.repeat.set(4.5, 1);
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(PITCH.hx * 2 + 1, 0.9, 0.25), [stoneC, stoneC, stoneC, stoneC, boardMat, boardMat]);
    b.position.set(0, 0.45, s * (PITCH.hz + 0.6)); root.add(b);
    for (const t of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, PITCH.hz - PITCH.goalHalf), [boardMatX, boardMatX, stoneC, stoneC, stoneC, stoneC]);
      e.position.set(s * (PITCH.hx + 0.6), 0.45, t * (PITCH.goalHalf + (PITCH.hz - PITCH.goalHalf) / 2)); root.add(e);
    }
  }
  // goals: marble posts, crossbar and a rope net
  const netTex = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
  const netMat = new THREE.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, forceSinglePass: true, roughness: 1 });
  const marble = stoneMat(0xf1ece2, 0.5);
  for (const s of [-1, 1]) {
    const gx = s * PITCH.hx, D = PITCH.goalDepth, Hh = PITCH.goalH, W = PITCH.goalHalf;
    for (const t of [-1, 1]) {
      box(marble, 0.5, Hh, 0.5, gx, Hh / 2, t * W);
      obstacles.push([gx, t * W, 0.5]);
      const side = new THREE.Mesh(new THREE.PlaneGeometry(D, Hh), netMat); side.position.set(gx + s * D / 2, Hh / 2, t * W); root.add(side);
      side.material.map.repeat.set(2, 3);
    }
    box(marble, 0.5, 0.5, W * 2 + 0.5, gx, Hh, 0);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, Hh), netMat); back.rotation.y = Math.PI / 2; back.position.set(gx + s * D, Hh / 2, 0); root.add(back);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(D, W * 2), netMat); top.rotation.x = -Math.PI / 2; top.position.set(gx + s * D / 2, Hh, 0); root.add(top);
    for (let z = -W; z <= W; z += 2.2) obstacles.push([gx + s * (D + 0.3), z, 0.6]);
  }
  // floodlight obelisks in the open corners
  const lampHeads = [];
  const headMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff1d6, emissiveIntensity: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 41, z = sz * 29.5;
    const ob = new THREE.CylinderGeometry(0.8, 1.7, 21, 4); ob.rotateY(Math.PI / 4); ob.translate(x, 10.5, z); addStatic(ob, stoneC);
    box(stoneB, 4, 0.6, 4, x, 0.3, z);
    obstacles.push([x, z, 2.2]);
    const head = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 0.8), headMat);
    head.position.set(x, 22, z); head.lookAt(0, 0, 0); root.add(head); lampHeads.push(head);
    if (glowMap) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: 0xfff1d6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.setScalar(16); sp.position.set(x * 0.97, 22, z * 0.97); root.add(sp); head.userData.sprite = sp; }
  }
  // at night each obelisk pours a soft cone of light over the pitch
  const cones = [];
  if (!OLD) { const cm = soft(new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 'y');   // the near side only: the far side as well was a second screen of see-through light, and on the pitch, inside a cone, nothing else
    for (const h of lampHeads) { const to = new THREE.Vector3(h.position.x * .3, 0, h.position.z * .25), d = to.clone().sub(h.position), L = d.length(), c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 10, L, 28, 1, true).translate(0, -L / 2, 0), cm); c.position.copy(h.position); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); c.renderOrder = 4; root.add(c); cones.push(c); } }
  // scoreboards above both ends, plus a "STONE CUP" banner
  const sbCanvas = document.createElement('canvas'); sbCanvas.width = 768; sbCanvas.height = 256;
  const sbTex = new THREE.CanvasTexture(sbCanvas); sbTex.colorSpace = THREE.SRGBColorSpace;
  const sbMat = new THREE.MeshBasicMaterial({ map: sbTex, toneMapped: false });
  for (const s of [-1, 1]) {
    box(stoneC, 1.2, 8, 20, s * 47.2, 19, 0);
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(18, 6), sbMat); sb.position.set(s * 46.5, 19, 0); sb.rotation.y = -s * Math.PI / 2; root.add(sb);
    const so = sb.clone(); so.position.x = s * 47.85; so.rotation.y = s * Math.PI / 2; root.add(so);
  }
  const bannerTex = canvasTex(1024, 160, (x, w, h) => {
    x.fillStyle = '#100c18'; x.fillRect(0, 0, w, h);
    x.font = '900 104px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ff8a3d'); gr.addColorStop(0.5, '#ffe9b0'); gr.addColorStop(1, '#5fd8ff');
    x.fillStyle = gr; x.fillText('THE STONE CUP', w / 2, h / 2 + 6);
  });
  for (const s of [-1, 1]) {
    const bn = new THREE.Mesh(new THREE.PlaneGeometry(28, 4.4), new THREE.MeshBasicMaterial({ map: bannerTex, toneMapped: false }));
    bn.position.set(0, 17.6, s * 33.6); bn.rotation.y = s > 0 ? Math.PI : 0; root.add(bn);
    const bo = bn.clone(); bo.position.z = s * 34.65; bo.rotation.y = s > 0 ? 0 : Math.PI; root.add(bo);
    box(stoneC, 29, 5, 0.8, 0, 17.6, s * 34.2);
  }

  const dress = OLD ? null : dressBowl({ box, addStatic, stone: crown, stoneD: stoneC, root, TIERS, tierH });
  // merge all static stone by material (one draw call each)
  for (const [mat, geos] of statics) {
    const merged = mergeGeometries(geos.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'uv' && !mat.userData.carved)) g.deleteAttribute(k); return g; }), false);
    if (mat.userData.carved) carve(merged);
    const m = new THREE.Mesh(merged, mat); m.castShadow = mat !== nOr && mat !== nCy; m.receiveShadow = true; root.add(m);
  }

  // ---------------------------------------------------------------- pebble fans in the stands
  const fanSpots = [], fr = rng(99);
  for (const s of [-1, 1]) for (let i = 0; i < TIERS; i++) {
    const h = tierH(i), z0 = 23 + i * 2;
    for (let x = -28.5; x <= 28.5; x += 1.5) if (fr() < 0.62) fanSpots.push([x + (fr() - 0.5) * 0.5, h, s * (z0 + 1), x < 0 ? 0 : 1]);
    const x0 = 36 + i * 2;
    for (let z = -14.5; z <= 14.5; z += 1.5) if (fr() < 0.62) fanSpots.push([s * (x0 + 1), h, z + (fr() - 0.5) * 0.5, s < 0 ? 0 : 1]);
  }
  const fanGeo = OLD ? rockGeo(7, 0, 0.2) : puff(1, 1, 7, .05);
  const fans = new THREE.InstancedMesh(fanGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: OLD }), fanSpots.length);
  const fanEyes = new THREE.InstancedMesh(OLD ? new THREE.BoxGeometry(0.42, 0.08, 0.05) : merge([[new THREE.SphereGeometry(.17, 6, 4), -.3, 0, 0, 1, 1.25, .5], [new THREE.SphereGeometry(.17, 6, 4), .3, 0, 0, 1, 1.25, .5], [tube([[-.86, -.62, -.5], [-.6, -.74, .02], [0, -.8, .16], [.6, -.74, .02], [.86, -.62, -.5]], .15, 4, 4), 0, 0, 0]]), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), fanSpots.length);
  const allStones = [...TEAMS[0].stones, ...TEAMS[1].stones].map(s => s[1]);
  const _c = new THREE.Color(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _sv = new THREE.Vector3(), _pv = new THREE.Vector3(), _e = new THREE.Euler();
  const fanPh = fanSpots.map(() => fr() * 6.28), fanSz = fanSpots.map(() => 0.42 + fr() * 0.2);
  fanSpots.forEach((f, i) => {
    fans.setColorAt(i, _c.setHex(allStones[(fr() * allStones.length) | 0]));
    fanEyes.setColorAt(i, _c.setHex(TEAMS[f[3]].glow).multiplyScalar(OLD ? 2.2 : 1.25));
  });
  fans.castShadow = false; root.add(fans, fanEyes);
  const fanFace = (f) => Math.atan2(-f[0], -f[2]);
  function updateFans(t, excite) {
    for (let i = 0; i < fanSpots.length; i++) {
      const f = fanSpots[i], s = fanSz[i];
      const cheer = excite[f[3]];
      const hop = Math.max(0, Math.sin(t * (3 + cheer * 6) + fanPh[i])) * (0.06 + cheer * 0.55);
      const y = f[1] + s * 1.25 + hop, ry = fanFace(f);
      _q.setFromEuler(_e.set(0, ry, 0)); _m4.compose(_pv.set(f[0], y, f[2]), _q, _sv.set(s, s * 1.3, s)); fans.setMatrixAt(i, _m4);
      const ex = f[0] + Math.sin(ry) * s * 0.92, ez = f[2] + Math.cos(ry) * s * 0.92;
      _m4.compose(_pv.set(ex, y + s * 0.35, ez), _q, OLD ? _sv.set(s * 1.1, 1, 1) : _sv.set(s, s, s)); fanEyes.setMatrixAt(i, _m4);
    }
    fans.instanceMatrix.needsUpdate = true; fanEyes.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- players + ball
  const players = [];
  TEAMS.forEach((team, ti) => { for (let i = 0; i < 5; i++) { const p = buildBaller(team, i, ti); p.ti = ti; p.dir = ti === 0 ? 1 : -1; root.add(p.g); players.push(p); } });
  const ball = { g: buildBall(), p: new THREE.Vector3(0, BALL_R, 0), v: new THREE.Vector3(), vy: 0 };
  root.add(ball.g);

  // pools for the night light field: a bright pitch, team colours under the stands and along the outer wall
  let lit = 0; const pools = () => { const v = new THREE.Vector3(), add = (x, z, c, r, k) => { v.set(x, 0, z).applyMatrix4(root.matrixWorld); LF.add(v.x, v.z, c, r, k); };
    for (const x of [-22, 0, 22]) for (const z of [-11, 11]) add(x, z, 0xffe0c0, 17, .5); for (const s of [-1, 1]) { for (const x of [-21, -9, 9, 21]) { add(x, s * 26, x < 0 ? 0xff8a3a : 0x48c8ff, 10, .8); add(x, s * 38, x < 0 ? 0xff8a3a : 0x48c8ff, 9, .9); } for (const z of [-9, 9]) { add(s * 40, z, s < 0 ? 0xff8a3a : 0x48c8ff, 10, .8); add(s * 51, z, s < 0 ? 0xff8a3a : 0x48c8ff, 9, .9); } } };
  const night = { light: lamp(0xfff0d8, 0, 120, 1.1) };
  night.light.position.set(0, 26, 0); root.add(night.light);

  const S = {
    root, obstacles, players, ball, TEAMS,
    score: [0, 0], phase: 'kickoff', timer: 2.5, kickoffTeam: 0, lastTouch: null, excite: [0, 0], clock: 0, half: 1, msg: '',
    playerCool: 0, chaser: [null, null],
  };

  function drawBoard(t) {
    const x = sbCanvas.getContext('2d'), w = sbCanvas.width, h = sbCanvas.height;
    x.fillStyle = '#0d0a14'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#3a2f4a'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
    x.textBaseline = 'middle'; x.font = '800 44px system-ui,sans-serif';
    x.textAlign = 'left'; x.fillStyle = TEAMS[0].css; x.fillText(TEAMS[0].short, 34, 70);
    x.textAlign = 'right'; x.fillStyle = TEAMS[1].css; x.fillText(TEAMS[1].short, w - 34, 70);
    x.textAlign = 'center'; x.fillStyle = '#fff6e0'; x.font = '900 110px system-ui,sans-serif'; x.fillText(`${S.score[0]} : ${S.score[1]}`, w / 2, 112);
    x.font = '700 34px system-ui,sans-serif'; x.fillStyle = S.phase === 'goal' ? '#ffe36b' : '#bfb3d6';
    const mins = Math.floor(S.clock / 60), secs = Math.floor(S.clock % 60);
    x.fillText(S.phase === 'goal' ? S.msg : `THE STONE CUP · ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, w / 2, 206);
    sbTex.needsUpdate = true;
  }
  drawBoard(0);

  // positions for kickoff
  function lineUp(snap) {
    for (const p of players) {
      const [hx, hz] = HOMES[p.idx];
      let fx = hx, fz = hz;
      if (p.idx >= 3) fx = p.ti === S.kickoffTeam ? -1.2 : -8;   // kicking team stands at the ball
      if (p.idx === 3 && p.ti === S.kickoffTeam) { fx = -BALL_R - 1.0; fz = 0; }
      p.home = [fx, fz];
      if (snap) { p.pos.set(fx * p.dir, 0, fz * p.dir); p.vel.set(0, 0, 0); p.face = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
    }
  }
  function resetBall() { ball.p.set(0, BALL_R, 0); ball.v.set(0, 0, 0); ball.vy = 0; }
  lineUp(true); resetBall();

  const _a = new THREE.Vector3(), _g = new THREE.Vector3(), _b = new THREE.Vector3(), _axis = new THREE.Vector3(), _rq = new THREE.Quaternion();
  const clampP = (v, mx, mz) => { v.x = Math.max(-mx, Math.min(mx, v.x)); v.z = Math.max(-mz, Math.min(mz, v.z)); };

  function kick(p, dirX, dirZ, speed, loft) {
    const l = Math.hypot(dirX, dirZ) || 1;
    ball.v.set(dirX / l * speed, 0, dirZ / l * speed); if (loft) ball.vy = loft;
    p.kickT = 0.38; p.cool = 0.75; S.lastTouch = p;
    // a hard shot at goal: the other keeper guesses wrong about half the time
    if (speed > 13 && p.idx !== 0) { const gk = players.find(q => q.ti !== p.ti && q.idx === 0); if (gk && Math.random() < 0.55) { gk.beaten = 1.4; gk.diveZ = -Math.sign(dirZ || 1) * (PITCH.goalHalf + 1); } }
    if (opts.onKick) opts.onKick(Math.min(1, speed / 18), ball.p);
  }

  function steerTo(p, tx, tz, maxSp, dt) {
    _a.set(tx - p.pos.x, 0, tz - p.pos.z); const d = _a.length();
    const want = d > 0.3 ? Math.min(maxSp, d * 2.2) : 0;
    if (d > 0.001) _a.multiplyScalar(want / d); else _a.set(0, 0, 0);
    p.vel.x += (_a.x - p.vel.x) * Math.min(1, dt * 5); p.vel.z += (_a.z - p.vel.z) * Math.min(1, dt * 5);
  }

  function aiPlayer(p, dt, playing) {
    const own = -PITCH.hx * p.dir, tgtX = PITCH.hx * p.dir;
    const b = ball.p;
    if (!playing) { steerTo(p, p.home[0] * p.dir, p.home[1] * p.dir, 5, dt); return; }
    const ballF = b.x * p.dir; // ball position in this team's attacking frame
    if (p.idx === 0) {
      if (p.beaten > 0) { p.beaten -= dt; steerTo(p, own + p.dir * 1.2, p.diveZ, 7, dt); return; }
      // keeper: guard the line, rush the ball when it comes close
      const dOwn = Math.hypot(b.x - own, b.z);
      if (dOwn < 7.5 && p.cool <= 0 && (p.react = (p.react || 0) + dt) > 0.35) {
        steerTo(p, b.x - p.dir * (BALL_R + 0.8), b.z, 7, dt);
        if (Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < BALL_R + 1.7) kick(p, p.dir, (Math.random() - 0.5) * 1.4, 16 + Math.random() * 4, 4 + Math.random() * 3);
      } else { if (dOwn >= 7.5) p.react = 0; steerTo(p, own + p.dir * 1.8, Math.max(-PITCH.goalHalf + 1.5, Math.min(PITCH.goalHalf - 1.5, b.z * 0.45)), 3.6, dt); }
      return;
    }
    if (S.chaser[p.ti] === p) {
      // go around behind the ball, then strike toward the goal (or a teammate)
      if (p.aimZ === undefined || p.cool > 0.6) p.aimZ = (Math.random() - 0.5) * (PITCH.goalHalf * 1.4);
      _g.set(tgtX - b.x, 0, p.aimZ - b.z).normalize();
      const behindX = b.x - _g.x * (BALL_R + 1.1), behindZ = b.z - _g.z * (BALL_R + 1.1);
      const toBallX = b.x - p.pos.x, toBallZ = b.z - p.pos.z, dB = Math.hypot(toBallX, toBallZ);
      const ahead = (p.pos.x - b.x) * _g.x + (p.pos.z - b.z) * _g.z; // >0 = wrong side of the ball
      let tx = behindX, tz = behindZ;
      if (ahead > -0.4 && dB < BALL_R + 5) { const side = ((p.pos.x - b.x) * -_g.z + (p.pos.z - b.z) * _g.x) >= 0 ? 1 : -1; tx = b.x - _g.z * side * (BALL_R + 2.4) - _g.x * 1.5; tz = b.z + _g.x * side * (BALL_R + 2.4) - _g.z * 1.5; }
      steerTo(p, tx, tz, 7.2, dt);
      const pinned = Math.abs(b.z) > PITCH.hz - BALL_R - 1.6 || Math.abs(b.x) > PITCH.hx - BALL_R - 1.6;
      if (p.cool <= 0 && dB < BALL_R + 1.8 && ((toBallX * _g.x + toBallZ * _g.z) / Math.max(dB, 0.01) > 0.35 || pinned)) {
        const distGoal = Math.hypot(tgtX - b.x, b.z);
        // pass to a teammate further upfield sometimes
        let mate = null;
        if (distGoal > 18 && Math.random() < 0.35) for (const q of players) if (q.ti === p.ti && q !== p && q.idx > 0 && q.pos.x * p.dir > b.x * p.dir + 4) { mate = q; break; }
        if (mate) kick(p, mate.pos.x + mate.vel.x * 0.6 - b.x, mate.pos.z + mate.vel.z * 0.6 - b.z, 10 + Math.random() * 3, 0);
        else if (distGoal < 30) kick(p, _g.x, _g.z, 16 + Math.random() * 5, Math.random() < 0.35 ? 3 + Math.random() * 4 : 0);
        else kick(p, _g.x + (Math.random() - 0.5) * 0.3, _g.z + (Math.random() - 0.5) * 0.3, 8 + Math.random() * 3, 0);
      }
      return;
    }
    // support: hold a formation spot that slides with the ball
    const [hx, hz] = HOMES[p.idx];
    let fx = hx + (Math.max(-26, Math.min(26, ballF)) + 6) * (p.idx >= 3 ? 0.62 : 0.5);
    if (p.idx < 3) fx = Math.min(fx, ballF - 3);
    const fz = hz * 0.9 + b.z * p.dir * 0.3;
    steerTo(p, fx * p.dir, fz * p.dir, 5.6, dt);
  }

  function animate(p, dt, t) {
    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (sp > 0.4) { const f = Math.atan2(p.vel.x, p.vel.z); let d = f - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 7); }
    else { const f = Math.atan2(ball.p.x - p.pos.x, ball.p.z - p.pos.z); let d = f - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 3); }
    // run cycle: one phase drives both legs; knees fold while a leg swings forward, elbows bend with speed
    p.ph += (sp * 1.45 + (sp > 0.4 ? 2.2 : 0)) * dt;
    const run = Math.min(1, sp / 6), sw = 0.25 + run * 0.6, s = Math.sin(p.ph), c = Math.cos(p.ph);
    const moving = sp > 0.4 ? 1 : 0;
    let lift = moving * Math.abs(s) * (0.03 + 0.06 * run);
    p.legL.rotation.x = s * sw * moving; p.legR.rotation.x = -s * sw * moving;
    p.kneeL.rotation.x = moving * (0.15 + (0.5 + run * 0.9) * Math.max(0, -c)); p.kneeR.rotation.x = moving * (0.15 + (0.5 + run * 0.9) * Math.max(0, c));
    p.armL.rotation.x = -s * sw * 0.9 * moving; p.armR.rotation.x = s * sw * 0.9 * moving;
    p.armL.rotation.z = -0.12; p.armR.rotation.z = 0.12;
    p.elbowL.rotation.x = p.elbowR.rotation.x = -(0.25 + run * 1.15) * (moving ? 1 : 0.6);
    p.body.rotation.x = Math.min(0.22, sp * 0.03); p.head.rotation.x = -p.body.rotation.x * 0.6;
    // keepers wait in a crouch with their gloves out
    if (p.idx === 0 && sp < 2.5 && S.phase === 'play') { p.armL.rotation.z = -0.55; p.armR.rotation.z = 0.55; p.armL.rotation.x = p.armR.rotation.x = -0.35; p.elbowL.rotation.x = p.elbowR.rotation.x = -0.9; p.kneeL.rotation.x = p.kneeR.rotation.x = 0.45; p.legL.rotation.x = p.legR.rotation.x = -0.25; p.body.rotation.x = 0.2; lift = -0.06; }
    if (p.kickT > 0) {
      // wind up (thigh back, knee folded), swing through (knee snaps straight), follow through; arms out for balance
      const k = 1 - p.kickT / 0.38, ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
      p.legR.rotation.x = 0.7 * ss(0, 0.3, k) - 2.0 * ss(0.3, 0.6, k) + 1.3 * ss(0.6, 1, k);
      p.kneeR.rotation.x = 1.4 * ss(0, 0.3, k) - 1.35 * ss(0.3, 0.55, k) - 0.05 * ss(0.6, 1, k);
      p.legL.rotation.x = 0.1; p.kneeL.rotation.x = 0.3;
      p.armL.rotation.z = -0.9; p.armR.rotation.z = 0.5; p.armL.rotation.x = -0.5; p.armR.rotation.x = 0.3;
      p.body.rotation.x = -0.12 * Math.sin(k * Math.PI);
    }
    if (S.phase === 'goal') {
      const scorer = S.goalTeam;
      if (p.ti === scorer) { lift = Math.abs(Math.sin(t * 6 + p.idx)) * 0.45; p.armL.rotation.z = -2.6; p.armR.rotation.z = 2.6; p.elbowL.rotation.x = p.elbowR.rotation.x = -0.2; }
      else { p.head.rotation.x = 0.45; p.body.rotation.x = 0.2; p.armL.rotation.x = p.armR.rotation.x = 0; }
    }
    p.body.position.y = lift;
    p.g.position.set(p.pos.x, 0.06, p.pos.z); p.g.rotation.y = p.face;
  }

  S.update = function (dt, ctx = {}) {
    dt = Math.min(dt, 0.05);
    const t = ctx.t || performance.now() * 0.001;
    const playing = S.phase === 'play';
    S.excite[0] = Math.max(0, S.excite[0] - dt * 0.25); S.excite[1] = Math.max(0, S.excite[1] - dt * 0.25);
    if (S.phase === 'kickoff') { S.timer -= dt; if (S.timer <= 0) { S.phase = 'play'; const k = players.find(p => p.ti === S.kickoffTeam && p.idx === 3); kick(k, 1 * k.dir, (Math.random() - 0.5) * 0.8, 7, 0); } }
    if (S.phase === 'goal') { S.timer -= dt; if (S.timer <= 0) { S.phase = 'kickoff'; S.timer = 2.2; lineUp(false); resetBall(); drawBoard(t); } }
    if (playing) { S.clock += dt; if (Math.floor(S.clock) !== Math.floor(S.clock - dt)) drawBoard(t); }

    // choose a chaser per team (with a little stickiness)
    for (let ti = 0; ti < 2; ti++) {
      let best = null, bd = 1e9;
      for (const p of players) { if (p.ti !== ti || p.idx === 0) continue; const d = Math.hypot(p.pos.x - ball.p.x, p.pos.z - ball.p.z) - (S.chaser[ti] === p ? 2.5 : 0); if (d < bd) { bd = d; best = p; } }
      S.chaser[ti] = best;
    }
    for (const p of players) { p.cool -= dt; p.kickT = Math.max(0, p.kickT - dt); aiPlayer(p, dt, playing); }
    // integrate + separate players (from each other, from the ball, from Phoenix)
    const pl = ctx.player;
    for (const p of players) {
      p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
      for (const q of players) { if (q === p) continue; _b.set(p.pos.x - q.pos.x, 0, p.pos.z - q.pos.z); const d = _b.length(), md = 2.1 * (p.scale + q.scale) / 2; if (d < md && d > 0.001) { _b.multiplyScalar((md - d) / d * 0.5); p.pos.add(_b); } }
      _b.set(p.pos.x - ball.p.x, 0, p.pos.z - ball.p.z); let d = _b.length(); const mb = BALL_R + 0.85 * p.scale;
      if (d < mb && d > 0.001) { _b.multiplyScalar((mb - d) / d); p.pos.add(_b); ball.v.x -= _b.x * 2; ball.v.z -= _b.z * 2; }
      if (pl && pl.onFoot) { _b.set(p.pos.x - pl.x, 0, p.pos.z - pl.z); d = _b.length(); if (d < 1.6 && d > 0.001) { _b.multiplyScalar((1.6 - d) / d * 0.5); p.pos.add(_b); } }
      clampP(p.pos, PITCH.hx + 2.5, PITCH.hz - 0.2);
    }

    // Phoenix can play too: run into the ball to kick it
    S.playerCool -= dt;
    if (pl && pl.onFoot && S.phase !== 'goal') {
      const dx = ball.p.x - pl.x, dz = ball.p.z - pl.z, d = Math.hypot(dx, dz) || 1e-4;   // never 0: a NaN kick stuck in the ball for good
      if (d < BALL_R + 0.75 && S.playerCool <= 0) {
        const ps = Math.hypot(pl.vx, pl.vz);
        let kx = dx / d, kz = dz / d;
        if (ps > 0.5) { kx = kx * 0.4 + pl.vx / ps * 0.6; kz = kz * 0.4 + pl.vz / ps * 0.6; }
        const l = Math.hypot(kx, kz) || 1, power = 7 + ps * 1.4;
        ball.v.set(kx / l * power, 0, kz / l * power); if (ps > 6) ball.vy = 3;
        S.playerCool = 0.35; S.lastTouch = 'phoenix'; if (S.phase === 'kickoff') { S.phase = 'play'; }
        if (opts.onPlayerKick) opts.onPlayerKick(Math.min(1, power / 18));
      }
    }

    // ball physics
    const b = ball.p, v = ball.v;
    const px = b.x; b.x += v.x * dt; b.z += v.z * dt;   // px: last x, so a fast ball cannot skip through the end wall
    ball.vy -= 22 * dt; b.y += ball.vy * dt;
    if (b.y < BALL_R) { if (ball.vy < -4 && opts.onKick) opts.onKick(Math.min(1, -ball.vy / 14) * 0.6, b); b.y = BALL_R; ball.vy = ball.vy < -2 ? -ball.vy * 0.38 : 0; }
    const fr = Math.exp(-(b.y > BALL_R + 0.05 ? 0.12 : 0.5) * dt); v.x *= fr; v.z *= fr;
    if (Math.abs(b.z) > PITCH.hz - BALL_R) { b.z = Math.sign(b.z) * (PITCH.hz - BALL_R); v.z *= -0.6; }
    const inMouth = Math.abs(b.z) < PITCH.goalHalf - BALL_R * 0.55 && b.y - BALL_R < PITCH.goalH - 0.4;
    if (Math.abs(b.x) > PITCH.hx - BALL_R && !inMouth) {
      if (Math.abs(px) <= PITCH.hx || Math.abs(b.x) < PITCH.hx + 0.5) { b.x = Math.sign(b.x) * (PITCH.hx - BALL_R); v.x *= -0.6; }
    }
    if (inMouth && Math.abs(b.x) > PITCH.hx + BALL_R * 0.6 && S.phase === 'play') {
      const team = b.x > 0 ? 0 : 1; S.score[team]++; S.phase = 'goal'; S.timer = 5; S.goalTeam = team; S.excite[team] = 1;
      const who = S.lastTouch === 'phoenix' ? 'Phoenix' : S.lastTouch && S.lastTouch.ti === team ? S.lastTouch.name : 'an own goal';
      S.msg = who === 'an own goal' ? `GOAL! ${TEAMS[team].short} (own goal!)` : `GOAL! ${who.toUpperCase()}`;
      drawBoard(t);
      if (opts.onGoal) opts.onGoal({ team: TEAMS[team], scorer: who, score: S.score.slice(), byPhoenix: S.lastTouch === 'phoenix' });
    }
    if (Math.abs(b.x) > PITCH.hx + PITCH.goalDepth - BALL_R) { b.x = Math.sign(b.x) * (PITCH.hx + PITCH.goalDepth - BALL_R); v.x *= -0.2; v.z *= 0.5; }
    if (Math.abs(b.x) > PITCH.hx && Math.abs(b.z) > PITCH.goalHalf - BALL_R) { b.z = Math.sign(b.z) * (PITCH.goalHalf - BALL_R); v.z *= -0.4; }
    // roll the stone
    const sp = Math.hypot(v.x, v.z);
    if (sp > 0.01) { _axis.set(v.z, 0, -v.x).normalize(); _rq.setFromAxisAngle(_axis, sp * dt / BALL_R); ball.g.quaternion.premultiply(_rq); }
    ball.g.position.set(b.x, b.y + 0.06, b.z);

    for (const p of players) animate(p, dt, t);
    if (ctx.near !== false) updateFans(t, S.excite);
    // floodlights come up at night
    const n = ctx.night || 0;
    headMat.emissiveIntensity = 0.4 + n * 2.5; night.light.intensity = n * 140;
    if (dress) { dress(n); const cone = n * .17 * Math.max(0, Math.min(1, (430 - (ctx.player ? Math.hypot(ctx.player.x, ctx.player.z) : 0)) / 130)); for (const c of cones) { c.visible = cone > .005; c.material.opacity = cone; } if (!lit) { lit = 1; pools(); } }
    for (const h of lampHeads) if (h.userData.sprite) h.userData.sprite.material.opacity = n * 0.6;
  };
  S.excitePhoenix = function () { S.excite[0] = S.excite[1] = 1; };
  S.inPitch = (lx, lz, m = 0) => Math.abs(lx) < PITCH.hx + m && Math.abs(lz) < PITCH.hz + m;
  S.inBowl = (lx, lz) => Math.abs(lx) < 36 && Math.abs(lz) < 23;
  updateFans(0, S.excite);
  return S;
}
