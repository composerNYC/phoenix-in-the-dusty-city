// Phoenix in the Dusty City — Phoenix's tent mansion: an oasis on the street at Camp Lost Unicorn (7:26, between Cosmos and Dune).
// A riad of sand-coloured plaster with horseshoe arches, tiled fountains and corner towers with onion domes. The front gate opens on
// a courtyard with palms and a pool (wade in: the water comes up to the knees), two grand stairs climb to the upstairs gallery, where
// striped tent pavilions shade daybeds. Downstairs, a long majlis full of couches and lanterns; both wings have couches too.
// The mansion is full of ladies: dancing by the pool, sitting on its rim, lounging on the couches and upstairs on the daybeds.
// Phoenix sleeps and drinks here (anywhere inside the walls), and rises here after burning up.
// Local axes: +Z is the front gate (it faces the Man), +Y up. The upper floor (F) is walkable: groundHeight() asks ground().
// game.js calls build(ctx) once after the city is built, update(dt) every frame and late() after the player has moved.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { lamp } from './gfx/lamps.js?v=5';
import * as LF from './gfx/lightfield.js?v=5';
import { OLD } from './gfx/look.js?v=6';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const HW = 15, HD = 9.5, WT = .5, F = 4.2;                    // half width, half depth, wall thickness, upper floor level
const CX = 9.5, CZ = -3.5;                                     // the courtyard: |x| < CX, z > CZ (open to the sky)
const POOL = { x: 0, z: 3.2, hw: 4.6, hd: 2.4, rim: .45, h: .6, water: .48 };
const ST = { x0: 6.7, x1: 9.3, zb: 7.6, zt: CZ };              // the two grand stairs (and their mirror at -x): bottom at zb, top at zt
const TOWER = 1.6;                                             // corner towers: half size, set in from the corners
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const css = c => '#' + c.toString(16).padStart(6, '0');

let X = null, H = null, prevY = 0, clock = 0, cool = 0, wet = false, hiT = 0;
const people = [], anim = [];

// ================= where things are =================
const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, H.rot).add(H.pos);
function local(x, z) { const dx = x - H.pos.x, dz = z - H.pos.z; return { x: dx * H.c - dz * H.s, z: dx * H.s + dz * H.c }; }
const inWalls = (x, z, m = 0) => Math.abs(x) < HW - WT - m && Math.abs(z) < HD - WT - m;
// the covered part: the back hall and both wings (under the upper floor)
const covered = (x, z, m = 0) => inWalls(x, z, m) && (z < CZ - m || Math.abs(x) > CX + m);
const onStairs = (x, z) => Math.abs(x) > ST.x0 && Math.abs(x) < ST.x1 && z > ST.zt && z < ST.zb;
const stairH = z => F * clamp((ST.zb - z) / (ST.zb - ST.zt), 0, 1);
const inPool = (x, z, m = 0) => Math.abs(x - POOL.x) < POOL.hw - m && Math.abs(z - POOL.z) < POOL.hd - m;
const onRim = (x, z) => Math.abs(x - POOL.x) < POOL.hw + POOL.rim && Math.abs(z - POOL.z) < POOL.hd + POOL.rim && !inPool(x, z);
const near = (x, z) => { if (!H) return null; const dx = x - H.pos.x, dz = z - H.pos.z; return dx * dx + dz * dz < 340 ? local(x, z) : null; };

// ================= helpers game.js uses =================
// how high the floor is here: the stairs, the pool rim, and upstairs for anyone already up there (from below it is a ceiling)
export function ground(x, z) {
  const q = near(x, z); if (!q || !inWalls(q.x, q.z, -.1)) return 0;
  if (onStairs(q.x, q.z)) return stairH(q.z);
  if (prevY >= F - .6 && covered(q.x, q.z, -.25)) return F;
  if (onRim(q.x, q.z)) return POOL.h;
  return 0;
}
// a camera over the covered part: under the ceiling while Phoenix is downstairs (eye low), above the upper floor while upstairs
export function camClamp(x, z, y, eye) { const q = near(x, z); if (!q || !covered(q.x, q.z, -.4)) return y; return eye < F - .4 ? Math.min(y, F - .7) : Math.max(y, F + .9); }
// anywhere inside the walls, upstairs or down: Phoenix is home (sleep, drink)
export function home(x, z) { const q = near(x, z); return !!q && inWalls(q.x, q.z, -.2); }
// a car called from inside the walls parks outside the front gate, off to one side (null when (x, z) is not at home)
export function curb(x, z) { if (!home(x, z)) return null; const p = toWorld(6, 0, HD + 5); return { x: p.x, z: p.z, h: H.rot }; }
export const gate = () => H ? curb(H.pos.x, H.pos.z) : null;   // the same spot, asked from anywhere
export function where(x, z) { return home(x, z) ? 'Phoenix’s tent mansion' : null; }
// where Phoenix rises again: in the courtyard, by the pool, facing the gate
export function spawn() { const p = toWorld(0, 0, 7.4); return { x: p.x, z: p.z, heading: H.rot }; }
export function places() { return H ? [{ id: 'mansion', name: 'Phoenix’s Tent Mansion', icon: '🌴', col: '#46f1ff', pos: H.front, sub: 'your oasis · pool · 7:26 & Cosmos' }] : []; }
export const room = () => H && H.room;

// ================= textures =================
function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
}
function star8(g, x, y, r, col) { g.fillStyle = col; for (const a of [0, Math.PI / 4]) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-r * .7071, -r * .7071, r * 1.4142, r * 1.4142); g.restore(); } }
// zellige: eight-pointed stars in cobalt and teal, little crosses in terracotta, white grout
const zellige = rep => tex(512, 512, (g, w) => {
  g.fillStyle = '#f3ead8'; g.fillRect(0, 0, w, w); const c = w / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * c + c / 2, y = j * c + c / 2;
    star8(g, x, y, c * .44, '#1d4fa8'); star8(g, x, y, c * .3, '#f3ead8'); star8(g, x, y, c * .22, (i + j) % 2 ? '#1f9a92' : '#e8b04a');
    g.fillStyle = '#b8502e'; g.save(); g.translate(i * c, j * c); g.rotate(Math.PI / 4); g.fillRect(-c * .1, -c * .1, c * .2, c * .2); g.restore();
  }
  g.strokeStyle = 'rgba(60,40,20,.35)'; g.lineWidth = 2; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * w / 8, 0); g.lineTo(k * w / 8, w); g.moveTo(0, k * w / 8); g.lineTo(w, k * w / 8); g.stroke(); }
}, rep);
const terracotta = rep => tex(256, 256, (g, w) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 150 + ((i * 7 + j * 13) % 5) * 9; g.fillStyle = `rgb(${v + 40},${v - 50},${v - 85})`; g.fillRect(i * 64, j * 64, 64, 64); }
  g.strokeStyle = '#efe2cc'; g.lineWidth = 4; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, w); g.moveTo(0, k * 64); g.lineTo(w, k * 64); g.stroke(); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) star8(g, i * 64, j * 64, 12, '#1f9a92');
}, rep);
const STRIPES = [['#b3202a', '#f2c14e', '#2b3a8c', '#f5ead2'], ['#7a1f6e', '#ffb35a', '#1f7a7a', '#f5ead2'], ['#c2462a', '#f5ead2', '#1d4fa8', '#e8b04a']];
const fabric = (k, rep) => tex(256, 256, (g, w) => {
  const P = STRIPES[k % STRIPES.length]; const bands = [P[0], P[3], P[1], P[3], P[2], P[3], P[0], P[1]];
  let x = 0; const bw = w / 16; for (let i = 0; i < 16; i++) { g.fillStyle = bands[i % bands.length]; g.fillRect(x, 0, bw, w); x += bw; }
  g.fillStyle = P[1]; for (let y = 16; y < w; y += 64) for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * bw, y); g.lineTo(i * bw + bw / 2, y + 10); g.lineTo(i * bw + bw, y); g.closePath(); g.fill(); }
}, rep);
const valance = k => tex(512, 64, (g, w, h) => {
  const P = STRIPES[k % STRIPES.length]; g.clearRect(0, 0, w, h); g.fillStyle = P[0]; g.fillRect(0, 0, w, 30);
  g.fillStyle = P[1]; g.fillRect(0, 22, w, 6); for (let i = 0; i < 16; i++) { g.fillStyle = P[0]; g.beginPath(); g.arc(i * 32 + 16, 30, 16, 0, Math.PI); g.fill(); g.fillStyle = P[1]; g.beginPath(); g.arc(i * 32 + 16, 50, 4, 0, TAU); g.fill(); }
}, [3, 1]);
const rugTex = k => tex(256, 384, (g, w, h) => {
  const C = [['#8e1b24', '#f0c24e', '#1d3c78', '#f3e6cc'], ['#1d3c78', '#e8b04a', '#8e1b24', '#f3e6cc'], ['#6b2a6e', '#f0c24e', '#1f7a7a', '#f3e6cc']][k % 3];
  g.fillStyle = C[0]; g.fillRect(0, 0, w, h); g.fillStyle = C[1]; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = C[2]; g.fillRect(24, 24, w - 48, h - 48);
  g.fillStyle = C[0]; g.fillRect(34, 34, w - 68, h - 68);
  for (let i = 0; i < 3; i++) { const y = h / 2 + (i - 1) * 100; g.fillStyle = C[1]; g.beginPath(); g.moveTo(w / 2, y - 46); g.lineTo(w / 2 + 50, y); g.lineTo(w / 2, y + 46); g.lineTo(w / 2 - 50, y); g.closePath(); g.fill(); star8(g, w / 2, y, 22, C[2]); star8(g, w / 2, y, 10, C[3]); }
  g.fillStyle = C[3]; for (let x = 6; x < w; x += 12) { g.fillRect(x, 0, 3, 8); g.fillRect(x, h - 8, 3, 8); }
});
// a carved wooden screen: interlocking circles (mashrabiya). glow = warm light behind it (windows), else see-through (balustrades)
const lattice = (glow, rep) => tex(128, 128, (g, w) => {
  if (glow) { g.fillStyle = '#ffcf7a'; g.fillRect(0, 0, w, w); } else g.clearRect(0, 0, w, w);
  g.strokeStyle = '#4a2a16'; g.lineWidth = 7; for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) { g.beginPath(); g.arc(i * 64, j * 64, 32, 0, TAU); g.stroke(); }
  g.lineWidth = 5; g.strokeRect(0, 0, w, w); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, w); g.moveTo(0, 64); g.lineTo(w, 64); g.stroke();
}, rep);
const waterTex = () => tex(256, 256, (g, w) => {
  g.fillStyle = '#2fb8d0'; g.fillRect(0, 0, w, w); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = 'rgba(220,255,255,.55)'; g.lineWidth = 2.5; for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * w, rr = 10 + r() * 26; g.beginPath(); g.ellipse(x, y, rr, rr * .6, r() * 3, 0, TAU); g.stroke(); }
}, [2, 1]);
// moving light on water: bright threads where three slow waves meet. One small piece of shader for the pool and for the light round it
const CAUST = `float cWeb(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){float f=float(i);q+=vec2(sin(q.y*1.3+t*(.7+.2*f)+f*2.),cos(q.x*1.2-t*(.6+.13*f)+f))*.55;c+=1./(.35+abs(sin(q.x*1.6+f)+cos(q.y*1.7-f))*3.2);}return smoothstep(1.1,4.6,c);}`;
const cTime = { value: 0 };
function caustic(m) {
  m.onBeforeCompile = s => { s.uniforms.cT = cTime; s.vertexShader = 'varying vec2 cP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncP=position.xy;');
    s.fragmentShader = 'uniform float cT;varying vec2 cP;\n' + CAUST + '\n' + s.fragmentShader.replace('#include <map_fragment>', `float cw=cWeb(cP*2.9,cT*1.3);vec2 ce=vec2(${POOL.hw.toFixed(2)},${POOL.hd.toFixed(2)})-abs(cP);float ed=min(ce.x,ce.y);
      diffuseColor.rgb=mix(vec3(.02,.42,.56),vec3(.16,.80,.80),(1.-smoothstep(.1,1.6,ed))*.6+cw*.35);diffuseColor.rgb+=vec3(.55,.75,.62)*cw;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,1.,1.),(1.-smoothstep(.04,.16+.05*sin(cP.x*5.+cT*1.6)*cos(cP.y*4.-cT),ed))*.8);diffuseColor.a=.86;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=.55+2.2*cw;'); };
}
let shimM = null;
const shimmer = () => shimM = new THREE.ShaderMaterial({ uniforms: { cT: cTime, k: { value: .3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'varying vec2 cP;void main(){cP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float cT,k;varying vec2 cP;${CAUST}void main(){vec2 d=max(abs(cP)-vec2(${(POOL.hw + .45).toFixed(2)},${(POOL.hd + .45).toFixed(2)}),0.);float r=length(d);float a=(1.-smoothstep(.1,2.5,r))*step(.001,r);gl_FragColor=vec4(vec3(.35,.85,.9)*cWeb(cP*2.6+.3,cT)*a*k,1.);}` });
const frondTex = () => tex(128, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = '#3d7a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
  for (let y = 12; y < h - 10; y += 9) { const k = Math.sin(y / h * Math.PI) * .95 + .05, L = w * .48 * k; g.strokeStyle = y % 18 ? '#3f9a3a' : '#2f8030'; g.lineWidth = 4;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + sd * L * .5, y - 6, w / 2 + sd * L, y + 14); g.stroke(); } }
});
const signTex = () => tex(1024, 192, (g, w, h) => {
  g.fillStyle = '#163a86'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8b04a'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
  for (let x = 40; x < w; x += 60) { star8(g, x, 32, 9, '#e8b04a'); star8(g, x, h - 32, 9, '#e8b04a'); }
  g.fillStyle = '#ffd77a'; g.font = '800 92px Rubik, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PHOENIX OASIS', w / 2, h / 2 + 4);
});

// ================= shapes =================
// a wall panel w wide and h tall with a horseshoe arch cut out of it (radius r, centre at height c), d deep, centred on x = 0
function archShape(w, h, r, c, n = 18) {
  const s = new THREE.Shape(), dl = .3, jx = r * Math.cos(dl);
  s.moveTo(-w / 2, 0); s.lineTo(-jx, 0);
  for (let i = 0; i <= n; i++) { const a = Math.PI + dl - (Math.PI + 2 * dl) * i / n; s.lineTo(r * Math.cos(a), c + r * Math.sin(a)); }
  s.lineTo(jx, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return s;
}
// the opening itself, filled: from height b up to the top of the arch
function archFill(r, c, b, n = 18) {
  const s = new THREE.Shape(), dl = .3, jx = r * Math.cos(dl); s.moveTo(-jx, b);
  for (let i = 0; i <= n; i++) { const a = Math.PI + dl - (Math.PI + 2 * dl) * i / n; s.lineTo(r * Math.cos(a), c + r * Math.sin(a)); }
  s.lineTo(jx, b); s.closePath(); return s;
}
function archPanel(w, h, r, c, d) { const g = new THREE.ExtrudeGeometry(archShape(w, h, r, c), { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }
// the tiled band that follows the arch (both faces)
function archBand(r, c, b, n = 18) {
  const s = new THREE.Shape(), dl = .3;
  for (let i = 0; i <= n; i++) { const a = -dl + (Math.PI + 2 * dl) * i / n; const x = (r + b) * Math.cos(a), y = c + (r + b) * Math.sin(a); i ? s.lineTo(x, y) : s.moveTo(x, y); }
  for (let i = n; i >= 0; i--) { const a = -dl + (Math.PI + 2 * dl) * i / n; s.lineTo(r * Math.cos(a), c + r * Math.sin(a)); }
  s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false });
}
function onion(size) {
  const p = [[0, 0], [1, 0], [1.16, .32], [1.22, .66], [1.1, 1.08], [.82, 1.5], [.48, 1.9], [.2, 2.28], [.06, 2.55], [0, 2.65]].map(([x, y]) => new THREE.Vector2(x * size, y * size));
  return new THREE.LatheGeometry(p, 24);
}
// a palm leaf: a long blade that arches over and droops
function frondGeo() {
  const g = new THREE.PlaneGeometry(1.1, 3.8, 1, 10); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 1.9) / 3.8; p.setXYZ(i, p.getX(i) * (1 - v * .3), 0, v * 3.6); p.setY(i, Math.sin(v * 1.4) * 1.1 - v * v * 2.2); }
  g.computeVertexNormals(); return g;
}

// ================= building =================
export function build(ctx) {
  X = ctx; const { M, G, mat, neon } = X;
  const p = X.clockPos(7.43, 365), rot = Math.atan2(-p.x, -p.z);
  H = { pos: new THREE.Vector3(p.x, 0, p.z), rot, c: Math.cos(rot), s: Math.sin(rot) };
  H.front = toWorld(0, 0, HD + 3);
  X.withRng(7340, () => {
    const R = X.R, big = new THREE.Group(), small = new THREE.Group(); big.userData.lod = 'big'; small.userData.lod = 'small';
    const dyn = new THREE.Group(); H.dyn = dyn;
    for (const g of [big, small, dyn]) { g.position.copy(H.pos); g.rotation.y = rot; }
    const plaster = mat(0xe8caa0, { roughness: .92 }), plaster2 = mat(0xd9ae7c, { roughness: .9 }), trimC = mat(0xb5652a, { roughness: .8 }),
      teal = mat(0x1f8a8a, { roughness: .45 }), cobalt = mat(0x1d4fa8, { roughness: .45 }), gold = mat(0xd4a838, { roughness: .3, metalness: .75 }),
      wood = mat(0x5e3a20, { roughness: .8 }), marble = mat(0xf4efe6, { roughness: .35 }), dark = mat(0x2a1a12, { roughness: .9 }), leafM = mat(0x2f8e4a, { roughness: .7 });
    const zelM = new THREE.MeshStandardMaterial({ map: zellige([10, 7]), roughness: .4 }), zelBand = new THREE.MeshStandardMaterial({ map: zellige([24, 1]), roughness: .4 });
    const tileM = new THREE.MeshStandardMaterial({ map: terracotta([16, 6]), roughness: .7 }), poolTile = new THREE.MeshStandardMaterial({ map: zellige([4, 2]), color: 0x9fe6f0, roughness: .3 });
    const winM = new THREE.MeshStandardMaterial({ map: lattice(true), emissive: 0xffb060, emissiveMap: lattice(true), emissiveIntensity: .2, roughness: .8 }); H.winM = winM;
    const balM = new THREE.MeshStandardMaterial({ map: lattice(false, [1, 1]), transparent: false, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 });
    const box = (g, m, sx, sy, sz, x, y, z) => { const o = M(G.box, m, sx, sy, sz, x, y, z); g.add(o); return o; };
    const cyl = (g, m, r, h, x, y, z, geo) => { const o = M(geo || G.cyl, m, r, h, r, x, y, z); g.add(o); return o; };
    const obs = (x, z, r, top, bot) => { const w = toWorld(x, 0, z); const o = { x: w.x, z: w.z, r, top }; if (bot) o.bot = bot; X.obstacles.push(o); };
    const row = (x0, z0, x1, z1, r, top, bot) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 1.2))); for (let i = 0; i <= n; i++) obs(lerp(x0, x1, i / n), lerp(z0, z1, i / n), r, top, bot); };
    const plane = (g, m, w, h, x, y, z, rx, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); g.add(o); return o; };
    const WH = F + 1.1;   // outer walls: the ground storey and a parapet round the upper floor

    // ---- floors: tiles under the roof, zellige in the courtyard ----
    plane(big, tileM, HW * 2 - .2, HD * 2 - .2, 0, .02, 0, -Math.PI / 2);
    plane(big, zelM, CX * 2, HD - WT - CZ, 0, .035, (HD - WT + CZ) / 2, -Math.PI / 2);
    // ---- the outer walls, with merlons on top, a tiled dado outside and carved screens upstairs ----
    box(big, plaster, HW * 2, WH, WT, 0, WH / 2, -HD + WT / 2); row(-HW + .3, -HD + .3, HW - .3, -HD + .3, .45, F + 2.4);
    for (const k of [-1, 1]) { box(big, plaster, WT, WH, HD * 2, k * (HW - WT / 2), WH / 2, 0); row(k * (HW - .3), -HD + .3, k * (HW - .3), HD - .3, .45, F + 2.4); }
    const GW = 3.3;   // half width of the gate block
    for (const k of [-1, 1]) { const x0 = k * GW, x1 = k * HW; box(big, plaster, Math.abs(x1 - x0), WH, WT, (x0 + x1) / 2, WH / 2, HD - WT / 2); row(x0 + k * .6, HD - .3, x1 - k * .3, HD - .3, .45, F + 2.4); }
    for (let x = -HW + .6; x <= HW - .5; x += 1.2) for (const z of [-HD + WT / 2, HD - WT / 2]) { if (z > 0 && Math.abs(x) < GW + .4) continue; box(big, plaster2, .55, .5, WT + .04, x, WH + .25, z); }
    for (let z = -HD + .6; z <= HD - .5; z += 1.2) for (const k of [-1, 1]) box(big, plaster2, WT + .04, .5, .55, k * (HW - WT / 2), WH + .25, z);
    const band = (x, z, w, ry) => { const o = plane(big, zelBand, w, 1.1, x, .58, z, 0, ry); return o; };
    band(0, -HD - .01, HW * 2, Math.PI); for (const k of [-1, 1]) { band(k * (HW + .01), 0, HD * 2, k * Math.PI / 2); band(k * (GW + HW) / 2, HD + .01, HW - GW, 0); }
    const niche = new THREE.ShapeGeometry(archFill(.55, 2.3, 1.3));
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { // carved screens (lit from inside at night) on the upper storey outside, and arched windows below
      const x = k * (GW + 1.6 + i * 2.75); plane(big, winM, 1.3, 1.6, x, F + .95, HD + .02, 0, 0); box(big, trimC, 1.55, .14, .12, x, F + 1.82, HD + .04); box(big, trimC, 1.55, .14, .12, x, F + .1, HD + .04);
      const b = new THREE.Mesh(archBand(.55, 2.3, .14), cobalt); b.position.set(x, 0, HD + .01); big.add(b); const n = new THREE.Mesh(niche, winM); n.position.set(x, 0, HD + .015); big.add(n);
    }
    for (let i = -3; i <= 3; i++) { const x = i * 3.1; plane(big, winM, 1.3, 1.6, x, F + .95, -HD - .02, 0, Math.PI); }
    for (const k of [-1, 1]) for (const z of [-4.4, -1.5, 1.5, 4.4]) plane(big, winM, 1.3, 1.6, k * (HW + .02), F + .95, z, 0, k * Math.PI / 2);
    // ---- the gate: a tall tiled frame round a great horseshoe arch, the sign, gold doors standing open ----
    { const gh = 9, gate = new THREE.Mesh(archPanel(GW * 2, gh, 2.05, 4.1, 1.1), plaster); gate.position.set(0, 0, HD - WT / 2); big.add(gate);
      for (const z of [HD - WT / 2 + .56, HD - WT / 2 - .61]) { const b = new THREE.Mesh(archBand(2.05, 4.1, .28), teal); b.position.set(0, 0, z); big.add(b); const b2 = new THREE.Mesh(archBand(2.33, 4.1, .12), gold); b2.position.set(0, 0, z + .01); big.add(b2); }
      const fz = HD - WT / 2 + .57;   // the gate's front face
      for (const k of [-1, 1]) { box(big, cobalt, .3, 8.3, .06, k * (GW - .35), 4.15, fz); obs(k * 2.65, HD - .3, .6, 12); obs(k * 2.95, HD - .3, .5, 12); }
      box(big, cobalt, GW * 2 - .4, .3, .06, 0, 8.25, fz); box(big, cobalt, GW * 2 - .4, .3, .06, 0, 6.85, fz);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.0), new THREE.MeshBasicMaterial({ map: signTex(), color: new THREE.Color(1.25, 1.25, 1.25) })); sg.position.set(0, 7.55, fz + .02); small.add(sg);
      for (let x = -GW + .35; x <= GW - .3; x += .95) box(big, plaster2, .5, .55, 1.1, x, gh + .27, HD - WT / 2);
      for (const k of [-1, 1]) { cyl(big, gold, .22, 1.3, k * (GW - .1), gh + .65, HD - WT / 2); const d = new THREE.Mesh(onion(.36), teal); d.position.set(k * (GW - .1), gh + 1.3, HD - WT / 2); big.add(d); }
      for (const k of [-1, 1]) { const d = box(big, gold, 1.9, 4.6, .1, k * (1.96 + .67), 2.3, fz + .67); d.rotation.y = k * -Math.PI / 4; obs(k * 2.6, fz + .65, .55, 5); }
      for (const k of [-1, 1]) { cyl(big, plaster2, .5, 1.1, k * 4.6, .55, HD + 1); const pt = cyl(big, mat(0x3a8a3a, { roughness: .8 }), .75, .9, k * 4.6, 1.4, HD + 1, G.sph); pt.scale.y = .7; obs(k * 4.6, HD + 1, .6, 2); }
    }
    // ---- the corner towers: tiled bands, arched slits, a balcony and an onion dome each ----
    for (const kx of [-1, 1]) for (const kz of [-1, 1]) {
      const x = kx * (HW - TOWER), z = kz * (HD - TOWER), th = 10.4, dm = (kx + kz) % 4 === 0 ? gold : teal;
      box(big, plaster, TOWER * 2, th, TOWER * 2, x, th / 2, z); obs(x, z, TOWER * 1.3, 40);
      for (const y of [F + .1, 8.3]) box(big, teal, TOWER * 2 + .06, .35, TOWER * 2 + .06, x, y, z);
      for (const [ox, oz, ry] of [[0, TOWER + .02, 0], [TOWER + .02, 0, Math.PI / 2], [0, -TOWER - .02, Math.PI], [-TOWER - .02, 0, -Math.PI / 2]]) {
        const b = new THREE.Mesh(archBand(.32, 6.6, .1), cobalt); b.position.set(x + ox, 0, z + oz); b.rotation.y = ry; big.add(b);
        const sl = box(big, dark, .62, 1.5, .04, x + ox * 1.001, 6.35, z + oz * 1.001); sl.rotation.y = ry;
      }
      box(big, plaster2, TOWER * 2 + .5, .3, TOWER * 2 + .5, x, th + .15, z);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; cyl(big, plaster2, .09, .7, x + Math.cos(a) * 1.25, th + .65, z + Math.sin(a) * 1.25); }
      cyl(big, plaster, 1.15, 1.5, x, th + .75, z, G.hex); const d = new THREE.Mesh(onion(1.05), dm); d.position.set(x, th + 1.5, z); big.add(d);
      cyl(big, gold, .05, 1.2, x, th + 4.4, z); cyl(big, gold, .16, .16, x, th + 4.4, z, G.sph); cyl(big, gold, .1, .1, x, th + 4.85, z, G.sph);
    }
    // ---- the upper floor (over the back hall and both wings) ----
    box(big, tileM, HW * 2 - .2, .3, HD + CZ - .1, 0, F - .15, (CZ - HD) / 2);
    for (const k of [-1, 1]) box(big, tileM, HW - CX - .1, .3, HD - CZ, k * (CX + HW) / 2, F - .15, (HD + CZ) / 2);
    box(big, teal, CX * 2, .26, .1, 0, F - .17, CZ + .02); for (const k of [-1, 1]) box(big, teal, .1, .26, HD - CZ, k * (CX - .02), F - .17, (HD + CZ) / 2);
    // ---- the arcades round the courtyard: horseshoe arches on slim marble columns ----
    const bays = (n, len) => len / n;
    { const n = 5, bw = bays(n, CX * 2); for (let i = 0; i < n; i++) { const x = -CX + bw * (i + .5);
        const a = new THREE.Mesh(archPanel(bw, F - .3, 1.3, 2.2, .4), plaster); a.position.set(x, 0, CZ); big.add(a);
        for (const z of [CZ + .21, CZ - .26]) { const b = new THREE.Mesh(archBand(1.3, 2.2, .16), (i % 2 ? teal : cobalt)); b.position.set(x, 0, z); big.add(b); } }
      for (let i = 0; i <= n; i++) { const x = -CX + bw * i; if (i > 0 && i < n) { obs(x, CZ, .5, F - .1); } cyl(big, marble, .16, 2.1, x, 1.05, CZ + .32); cyl(big, gold, .26, .22, x, 2.15, CZ + .32); } }
    for (const k of [-1, 1]) { const n = 4, len = HD - WT - CZ, bw = len / n; for (let i = 0; i < n; i++) { const z = CZ + bw * (i + .5);
        const a = new THREE.Mesh(archPanel(bw, F - .3, 1.08, 2.15, .4), plaster); a.position.set(k * CX, 0, z); a.rotation.y = Math.PI / 2; big.add(a);
        for (const xo of [.21, -.26]) { const b = new THREE.Mesh(archBand(1.08, 2.15, .14), (i % 2 ? cobalt : teal)); b.position.set(k * CX + k * -xo, 0, z); b.rotation.y = k * -Math.PI / 2; big.add(b); } }
      for (let i = 1; i < n; i++) obs(k * CX, CZ + bw * i, .5, F - .1); }
    // ---- the grand stairs: a tiled flight up each side of the courtyard to the gallery ----
    for (const k of [-1, 1]) {
      const sx = k * (ST.x0 + ST.x1) / 2, sw = ST.x1 - ST.x0, n = 22, run = ST.zb - ST.zt;
      for (let i = 0; i < n; i++) { const z0 = ST.zb - run * (i + 1) / n, hh = F * (i + 1) / n; box(big, i % 2 ? plaster : plaster2, sw, hh, run / n, sx, hh / 2, z0 + run / n / 2); box(big, i % 3 ? teal : cobalt, sw + .02, .05, .08, sx, hh - .02, z0 + run / n - .04); }
      // the balustrade on the courtyard side follows the slope; the side against the arcade is a wall
      const bx = k * (ST.x0 + .08), cv = new THREE.Mesh(new THREE.BoxGeometry(.16, .9, Math.hypot(run, F)), plaster2); cv.position.set(bx, F / 2 + .55, (ST.zb + ST.zt) / 2); cv.rotation.x = Math.atan2(F, run); big.add(cv);
      const rl = new THREE.Mesh(new THREE.BoxGeometry(.26, .1, Math.hypot(run, F)), gold); rl.position.set(bx, F / 2 + 1.03, (ST.zb + ST.zt) / 2); rl.rotation.x = Math.atan2(F, run); big.add(rl);
      for (let z = ST.zt + .3; z < ST.zb - 1.2; z += .5) obs(k * (ST.x0 - .2), z, .3, F + 3, stairH(z));
      row(k * (ST.x1 + .25), ST.zt + .2, k * (ST.x1 + .25), ST.zb - .3, .3, F + 3);
      cyl(big, marble, .2, 1.4, k * (ST.x0 + .1), .7, ST.zb + .1); cyl(big, gold, .26, .26, k * (ST.x0 + .1), 1.5, ST.zb + .1, G.sph); obs(k * (ST.x0 + .1), ST.zb + .1, .3, 2);
    }
    // ---- upstairs: balustrades of carved screens round the courtyard ----
    const balRun = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
      const pnl = plane(big, balM, L, .75, mx, F + .5, mz, 0, ry); pnl.material.map.repeat.set(1, 1);
      const top = box(big, gold, L, .08, .18, mx, F + .92, mz); top.rotation.y = ry; const bot = box(big, plaster2, L, .14, .22, mx, F + .07, mz); bot.rotation.y = ry;
      row(x0, z0, x1, z1, .3, F + 3, F);
    };
    balRun(-ST.x0, CZ - .05, ST.x0, CZ - .05);
    for (const k of [-1, 1]) balRun(k * (CX + .05), CZ - .05, k * (CX + .05), HD - WT - .05);
    for (const k of [-1, 1]) { box(big, gold, .2, 1.1, .2, k * ST.x0, F + .55, CZ - .05); box(big, gold, .2, 1.1, .2, k * (CX + .05), F + .55, CZ - .05); }
    // ---- the tent pavilions upstairs: a grand striped Bedouin tent over the gallery, a smaller one on each wing ----
    const pavilion = (cx, cz, hw, hd, h, k, peaks) => {
      const fm = new THREE.MeshStandardMaterial({ map: fabric(k, [2, 2]), side: THREE.DoubleSide, roughness: .85 });
      const vm = new THREE.MeshStandardMaterial({ map: valance(k), side: THREE.DoubleSide, alphaTest: .5, transparent: false, roughness: .85 });
      if (!OLD) for (const [m, q] of [[fm, .5], [vm, .6]]) { m.emissive.setHex(0xffc08a); m.emissiveMap = m.map; m.emissiveIntensity = 0; m.userData.glow = q; }   // lamps behind cloth
      const y0 = F + h;
      for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, -hd], [0, hd]]) { if (!x && hw < 3) continue; cyl(big, wood, .09, h, cx + x, F + h / 2, cz + z); cyl(big, gold, .13, .3, cx + x, F + h - .2, cz + z); obs(cx + x, cz + z, .25, F + 6, F); }
      const pw = hw * 2 / peaks;
      const cg = new THREE.ConeGeometry(1, 1, 4, 1, true); cg.rotateY(Math.PI / 4); vm.map.repeat.set(Math.round(hw * 2 / 3), 1);
      for (let i = 0; i < peaks; i++) { const pk = new THREE.Mesh(cg, fm); pk.scale.set(pw / 2 * 1.4142, 1.9, hd * 1.4142); pk.position.set(cx - hw + pw * (i + .5), y0 + .95, cz); big.add(pk);
        cyl(big, gold, .05, .8, pk.position.x, y0 + 2.2, cz); const o = new THREE.Mesh(onion(.16), gold); o.position.set(pk.position.x, y0 + 2.55, cz); big.add(o); }
      for (const [w, x, z, ry] of [[hw * 2, 0, hd, 0], [hw * 2, 0, -hd, Math.PI], [hd * 2, hw, 0, Math.PI / 2], [hd * 2, -hw, 0, -Math.PI / 2]]) { plane(big, vm, w, .5, cx + x * 1.01, y0 - .2, cz + z * 1.01, 0, ry); }
      for (const [x, z] of [[-hw, hd], [hw, hd]]) { const cu = box(big, fm, .5, h - .5, .25, cx + x * .93, F + (h - .5) / 2 + .4, cz + z); cu.scale.x = .5; }
    };
    pavilion(0, -6.4, 6.3, 2.5, 3.3, 0, 3);
    for (const k of [-1, 1]) pavilion(k * 12.2, 3.6, 2.1, 2.1, 3, k > 0 ? 1 : 2, 1);
    // daybeds and cushions under them
    const RUGS = [0, 1, 2].map(k => new THREE.MeshStandardMaterial({ map: rugTex(k), roughness: .95 }));
    const rug = (g, k, w, d, x, y, z, ry) => { const o = plane(g, RUGS[k % 3], w, d, x, y + .045, z, -Math.PI / 2, 0); o.rotation.set(-Math.PI / 2, 0, ry || 0); return o; };
    const CUSH = [0xb3202a, 0xf2c14e, 0x2b3a8c, 0x1f7a7a, 0x7a1f6e, 0xff8cc6, 0xf5ead2].map(c => mat(c, { roughness: .9 }));
    const daybed = (g, x, y, z, w, d, ry, ci) => { const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.y = ry || 0; g.add(b);
      box(b, wood, w, .28, d, 0, .14, 0); box(b, CUSH[ci % 7], w - .1, .2, d - .1, 0, .38, 0); box(b, CUSH[(ci + 1) % 7], w - .2, .45, .26, 0, .7, -d / 2 + .2);
      for (let i = 0; i < Math.max(2, Math.floor(w / .8)); i++) { const c = box(b, CUSH[(ci + 2 + i) % 7], .5, .32, .18, -w / 2 + .45 + i * (w - .9) / Math.max(1, Math.floor(w / .8) - 1), .62, -d / 2 + .42); c.rotation.x = -.25; }
      return b; };
    rug(big, 0, 11, 4.2, 0, F, -6.4);
    for (const [x, z, ry, ci] of [[-3.6, -7.9, 0, 0], [3.6, -7.9, 0, 3], [0, -8.2, 0, 5]]) { daybed(big, x, F, z, 2.6, 1.3, ry, ci); row(x - .9, z, x + .9, z, .6, F + 1.2, F); }
    cyl(big, gold, .55, .06, 0, F + .45, -5.9); cyl(big, wood, .12, .4, 0, F + .22, -5.9); obs(0, -5.9, .55, F + .9, F);
    for (const k of [-1, 1]) { rug(big, 1 + (k > 0 ? 1 : 0), 3.6, 3.6, k * 12.2, F, 3.6); const b = daybed(big, k * 13.3, F, 3.6, 2.6, 1.2, k * -Math.PI / 2, k > 0 ? 2 : 4); obs(k * 13.3, 3, .8, F + 1.2, F); obs(k * 13.3, 4.2, .8, F + 1.2, F); }
    // ---- downstairs: the majlis (long couches along the back wall), the wings, rugs, poufs and brass trays ----
    const couch = (x, z, w, ry, ci) => { const b = daybed(big, x, 0, z, w, 1.1, ry, ci); return b; };
    for (const [x, w, ci] of [[-7.6, 7, 0], [0, 6, 2], [7.6, 7, 4]]) { couch(x, -HD + WT + .62, w, 0, ci); row(x - w / 2 + .5, -HD + WT + .6, x + w / 2 - .5, -HD + WT + .6, .55, 1.4); }
    for (const k of [-1, 1]) { couch(k * (HW - WT - .62), 1.2, 6.5, k * -Math.PI / 2, k > 0 ? 1 : 5); row(k * (HW - WT - .6), -1.6, k * (HW - WT - .6), 4, .55, 1.4);
      couch(k * (HW - WT - .62), -4.9, 2.4, k * -Math.PI / 2, 6); row(k * (HW - WT - .6), -5.7, k * (HW - WT - .6), -4.1, .55, 1.4); }
    rug(big, 2, 16, 3.6, 0, 0, -6.3); for (const k of [-1, 1]) { rug(big, 0, 3.2, 7, k * 12.2, 0, 1.2); rug(big, 1, 3.2, 2.4, k * 11.8, 0, -5); }
    for (const [x, z] of [[-6.5, -6.3], [0, -6.2], [6.5, -6.3], [-12, 1.2], [12, 1.2]]) { cyl(small, gold, .62, .05, x, .46, z); cyl(small, wood, .14, .44, x, .22, z); for (let i = 0; i < 4; i++) cyl(small, mat(0xbfe8ff, { roughness: .1 }), .05, .1, x + Math.cos(i * 1.6) * .3, .54, z + Math.sin(i * 1.6) * .3); cyl(small, gold, .12, .22, x, .6, z); obs(x, z, .6, .9); }
    for (let i = 0; i < 14; i++) { const x = R(-11, 11), z = R(-7.4, -4.6); if (Math.abs(x) < 1 && Math.abs(z + 6.2) < 1) continue; const pf = cyl(small, CUSH[i % 7], .34, .34, x, .18, z, G.sph); pf.scale.y = .2; }
    // ---- lanterns hanging under the arcades and in the halls, brass lanterns on the gallery posts ----
    const lantern = (g, x, y, z, col, s = 1) => { cyl(g, gold, .012, .5 * s, x, y + .25 * s, z); const c = M(G.cone6, gold, .2 * s, .22 * s, .2 * s, x, y - .02, z); g.add(c);
      cyl(g, neon(col, .8), .14 * s, .34 * s, x, y - .3 * s, z, G.hex); const b = M(G.cone6, gold, .16 * s, .16 * s, .16 * s, x, y - .55 * s, z); b.rotation.x = Math.PI; g.add(b); };
    const LC = [0xffb35a, 0xff6b35, 0xffd23f, 0xff4fa8, 0x46f1ff];
    for (let i = 0; i < 7; i++) lantern(big, -9 + i * 3, F - .55, -6.3, LC[i % 5]);
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) lantern(big, k * 12.2, F - .55, -1.5 + i * 3, LC[(i + 2) % 5]);
    for (const [x, z] of [[-3.6, -6.4], [3.6, -6.4], [0, -6.4]]) lantern(big, x, F + 2.9, z, LC[(x + 5) % 5 | 0], 1.3);
    // ---- the courtyard: the pool with its fountain, palms, orange trees in pots, lanterns on posts ----
    { const P0 = POOL, rimM = new THREE.MeshStandardMaterial({ map: zellige([6, 1]), roughness: .4 });
      for (const k of [-1, 1]) { box(big, rimM, P0.hw * 2 + P0.rim * 2, P0.h, P0.rim, P0.x, P0.h / 2, P0.z + k * (P0.hd + P0.rim / 2)); box(big, rimM, P0.rim, P0.h, P0.hd * 2, P0.x + k * (P0.hw + P0.rim / 2), P0.h / 2, P0.z); }
      box(big, marble, P0.hw * 2 + P0.rim * 2 + .1, .06, P0.rim + .1, P0.x, P0.h + .03, P0.z + P0.hd + P0.rim / 2); box(big, marble, P0.hw * 2 + P0.rim * 2 + .1, .06, P0.rim + .1, P0.x, P0.h + .03, P0.z - P0.hd - P0.rim / 2);
      for (const k of [-1, 1]) box(big, marble, P0.rim + .1, .06, P0.hd * 2, P0.x + k * (P0.hw + P0.rim / 2), P0.h + .03, P0.z);
      plane(big, poolTile, P0.hw * 2, P0.hd * 2, P0.x, .05, P0.z, -Math.PI / 2);
      const wt = OLD ? waterTex() : null; H.water = wt;
      const wm = new THREE.MeshStandardMaterial({ map: wt, color: 0xbff4ff, roughness: .08, metalness: .2, emissive: 0x0b6f86, emissiveIntensity: .5, transparent: true, opacity: .82, depthWrite: false });
      if (!OLD) caustic(wm);
      plane(dyn, wm, P0.hw * 2, P0.hd * 2, P0.x, P0.water, P0.z, -Math.PI / 2);
      if (!OLD) { // the water's light dances on the tiles round the pool and up the walls beside it
        const lm = shimmer(); plane(dyn, lm, P0.hw * 2 + 6, P0.hd * 2 + 6, P0.x, .075, P0.z, -Math.PI / 2).renderOrder = 2;
        for (const k of [-1, 1]) LF.add(toWorld(k * 4, 0, P0.z).x, toWorld(k * 4, 0, P0.z).z, 0x5fe0ff, 7, .7); for (const [x, z] of [[-3, 8.2], [3, 8.2], [-8, -5], [8, -5], [0, 10.5]]) { const p = toWorld(x, 0, z); LF.add(p.x, p.z, 0xffa850, 5, .9); } }
      // the fountain: a marble basin on a fluted column, a little one above it, and the water falling
      cyl(big, marble, .32, 1.5, P0.x, .75, P0.z); cyl(big, rimM, .95, .22, P0.x, 1.52, P0.z); cyl(big, marble, 1.02, .06, P0.x, 1.64, P0.z); cyl(big, marble, .16, .8, P0.x, 2.05, P0.z); cyl(big, teal, .45, .14, P0.x, 2.45, P0.z); cyl(big, gold, .1, .4, P0.x, 2.7, P0.z, G.sph);
      obs(P0.x, P0.z, 1.05, 2.8);
      const jm = new THREE.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0x7fd8ff, emissiveIntensity: .35, transparent: true, opacity: .45, depthWrite: false, roughness: .1 });
      const fall = new THREE.Mesh(new THREE.CylinderGeometry(.96, 1.05, 1.1, 24, 1, true), jm); fall.position.set(P0.x, 1.0, P0.z); dyn.add(fall);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(.08, .8, 8, 1, true), jm); jet.position.set(P0.x, 3.2, P0.z); dyn.add(jet);
      const fall2 = new THREE.Mesh(new THREE.CylinderGeometry(.44, .55, .8, 16, 1, true), jm); fall2.position.set(P0.x, 2.0, P0.z); dyn.add(fall2);
      anim.push(t => { if (wt) wt.offset.set(t * .025, Math.sin(t * .4) * .04); jet.scale.y = 1 + Math.sin(t * 6) * .12; fall.material.opacity = .4 + Math.sin(t * 3) * .05; });
    }
    // palms: ringed trunks that lean a little, a crown of arching leaves and dates
    const fg = frondGeo(), fm = new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: .45, side: THREE.DoubleSide, roughness: .75 });
    const palm = (x, z, h, lean) => { const g = new THREE.Group(); g.position.set(x, 0, z); big.add(g);
      let px = 0, py = 0; const n = 9; for (let i = 0; i < n; i++) { const k = i / n, sh = h / n, r = .24 - k * .08; const s = M(G.cyl, i % 2 ? trimC : wood, r, sh + .02, r, px + lean * (k * k) * h * .25, py + sh / 2, 0); s.rotation.z = -lean * .25 * k; g.add(s); py += sh; }
      const tx = lean * h * .25; for (let i = 0; i < 11; i++) { const f = new THREE.Mesh(fg, fm); f.position.set(tx, h, 0); f.rotation.order = 'YXZ'; f.rotation.y = i / 11 * TAU + (i % 2) * .2; f.rotation.x = (i % 3) * .12 - .1; g.add(f); }
      for (let i = 0; i < 5; i++) g.add(M(G.sph, mat(0xc0702a, { roughness: .6 }), .14, .14, .14, tx + Math.cos(i * 1.3) * .3, h - .35, Math.sin(i * 1.3) * .3));
      obs(x, z, .45, 30); };
    for (const [x, z, h, l] of [[-5.2, 7.9, 7.4, .6], [5.2, 7.9, 6.8, -.6], [-5.6, -1.9, 8.2, .3], [5.6, -1.9, 7.8, -.4]]) palm(x, z, h, l);
    const pot = (x, z, fruit) => { cyl(big, trimC, .45, .7, x, .35, z); cyl(big, teal, .5, .1, x, .72, z); const tr = cyl(big, leafM, .7, .9, x, 1.75, z, G.sph); tr.scale.y = .8; cyl(big, wood, .07, .9, x, 1.1, z);
      if (fruit) for (let i = 0; i < 6; i++) cyl(big, mat(0xff8a1f, { roughness: .5 }), .09, .09, x + Math.cos(i) * .55, 1.75 + Math.sin(i * 2) * .3, z + Math.sin(i) * .55, G.sph); obs(x, z, .8, 2.6); };
    for (const [x, z] of [[-2.7, -2.6], [2.7, -2.6]]) pot(x, z, true);
    for (const [x, z] of [[-3, 8.2], [3, 8.2]]) { cyl(big, wood, .07, 2.4, x, 1.2, z); lantern(big, x, 2.75, z, LC[(x > 0 ? 2 : 0)], 1.1); obs(x, z, .25, 2.8); }
    // fairy lights strung across the courtyard between the galleries
    { const pos = [], col = [], c = new THREE.Color(); const pal = [0xffd23f, 0xff8cc6, 0x46f1ff, 0xffb35a, 0xb4ff39];
      const strand = (a, b, n) => { for (let i = 0; i <= n; i++) { const t = i / n; const w = new THREE.Vector3(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * .9, lerp(a[2], b[2], t)); pos.push(w.x, w.y, w.z); c.setHex(pal[i % pal.length]).multiplyScalar(1.6); col.push(c.r, c.g, c.b); } };
      for (let z = -2.5; z <= 8.5; z += 2.2) strand([-CX, F + 1.6, z], [CX, F + 1.6, z + 1.1], 26);
      strand([-CX, F + 1.6, CZ], [CX, F + 1.6, HD - 1], 34); strand([CX, F + 1.6, CZ], [-CX, F + 1.6, HD - 1], 34);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .22, map: X.glowMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); dyn.add(pts); H.bulbs = pts;
    }
    // the lanterns that really give light after dark: the two on posts by the pool, and one in the hall behind them
    if (!OLD) H.lamps = [[-3, 2.35, 8.2], [3, 2.35, 8.2], [0, F - 1, -5.4]].map(([x, y, z]) => { const l = lamp(0xffb765, 0, 13, 2); l.position.copy(toWorld(x, y, z)); X.scene.add(l); return l; });
    X.scene.add(dyn); const root = new THREE.Group(); root.add(big, small); X.bakeStatic(root);
    // ---- the ladies ----
    ladies();
  });
  // one room for the game: the covered halls (warm light, the camera keeps under the ceiling); the courtyard stays open sky
  const T = H.room = { id: 'home', home: true, mansion: true, name: 'Phoenix’s tent mansion', x: H.pos.x, z: H.pos.z, c: H.c, s: H.s, R: Math.hypot(HW, HD), wallH: F - .3, peak: F + .3,
    inside: (x, z, m) => covered(x, z, m), cam: (x, z, m) => inWalls(x, z, m) && !(Math.abs(x) > ST.x0 - .3 && Math.abs(x) < ST.x1 + .3 && z > ST.zt - .2),
    roofAt: (x, z) => covered(x, z, -.4) ? F - .35 : F + 4 };
  X.addRoom(T); drawMap();
  return T;
}

// festival clothes in warm and bright colours, flower crowns, glowing belts
const DRESS = [0xff5fa8, 0xffd23f, 0x46d8ff, 0xb48cff, 0xff8a4a, 0x3fe0a0, 0xfff2c0, 0xff4f6a, 0xffffff];
const BLOOM = [0xff4fa8, 0xffd23f, 0xffffff, 0xff8a3a, 0xc39bff];
const SPOTS = [ // x, floor y, z, facing, mode
  [-2.4, 0, 7.1, Math.PI * .9, 'dance'], [2.2, 0, 7.2, -Math.PI * .85, 'dance'], [-3.6, 0, -1.2, Math.PI * .2, 'dance'],
  [-1.6, POOL.h - .06, POOL.z + POOL.hd + .25, 0, 'ride'], [1.9, POOL.h - .06, POOL.z + POOL.hd + .25, 0, 'ride'], [POOL.hw + .25, POOL.h - .06, POOL.z - .8, Math.PI / 2, 'ride'],
  [-10.2, .42, -HD + WT + .62, 0, 'ride'], [-8.8, .42, -HD + WT + .62, 0, 'ride'], [9.3, .42, -HD + WT + .62, 0, 'ride'], [1.2, .42, -HD + WT + .62, 0, 'ride'],
  [-(HW - WT - .62), .42, 2.6, Math.PI / 2, 'ride'], [HW - WT - .62, .42, -.4, -Math.PI / 2, 'ride'],
  [-3.6, F + .45, -7.9, Math.PI / 2, 'lie'], [3.6, F + .45, -7.9, -Math.PI / 2, 'lie'], [-1.2, F, -4.9, Math.PI, 'dance'], [1.4, F, -5.2, Math.PI * .8, 'dance'], [12, F, 5.2, Math.PI, 'dance'],
];
function ladies() {
  const { R } = X;
  SPOTS.forEach((s, i) => {
    const c = X.makeCharacter({ kind: 'rogue', mask: false, flat: true, wear: { hat: 'flowers' }, body: DRESS[i % DRESS.length], legs: DRESS[(i + 2) % DRESS.length], cape: DRESS[(i + 4) % DRESS.length], hat: DRESS[(i + 5) % DRESS.length], neon: BLOOM[i % BLOOM.length] });
    const g = c.g; g.position.copy(toWorld(s[0], s[1], s[2])); g.rotation.y = H.rot + s[3]; X.scene.add(g);
    // a flower crown on the head
    const head = c.model.getObjectByName('head');
    if (head && !c.dusty) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c.model), top = b.max.y - g.position.y, cr = new THREE.Group();
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, f = new THREE.Mesh(X.G.sph, X.neon(BLOOM[(k + i) % BLOOM.length], .45)); f.scale.setScalar(.055); f.position.set(Math.cos(a) * .2, 0, Math.sin(a) * .2); cr.add(f); }
      cr.position.set(0, top - .17, 0); g.add(cr); g.updateMatrixWorld(true); head.attach(cr); }
    const p = { c, mode: s[4], ry: H.rot + s[3], ph: R(0, 6), y: s[1], spot: s, hi: 0 };
    people.push(p);
  });
}
const LINES = ['Welcome home, Phoenix!', 'Phoenix! Come for a swim!', 'Nice feathers, Phoenix.', 'The pool is perfect today.', 'Dance with us, Phoenix!', 'Tea is on the tray, help yourself.', 'Phoenix is home!', 'Best tent on the playa.'];

function drawMap() {
  const cv = X.mapCanvas; if (!cv) return; const g = cv.getContext('2d'), k = cv.width / X.WORLD;
  g.save(); g.translate(cv.width / 2 + H.pos.x * k, cv.height / 2 + H.pos.z * k); g.rotate(-H.rot);
  g.fillStyle = '#e8caa0'; g.fillRect(-HW * k, -HD * k, HW * 2 * k, HD * 2 * k); g.fillStyle = '#c9a676'; g.fillRect(-CX * k, CZ * k, CX * 2 * k, (HD - CZ) * k);
  g.fillStyle = '#2fb8d0'; g.fillRect((POOL.x - POOL.hw) * k, (POOL.z - POOL.hd) * k, POOL.hw * 2 * k, POOL.hd * 2 * k); g.restore();
}

// ================= every frame =================
export function update(dt) {
  if (!H) return; clock += dt; cool -= dt; hiT -= dt;
  const f = X.focusPos(), P = X.P, d = Math.hypot(f.x - H.pos.x, f.z - H.pos.z), vis = d < 130 && !P.sky;
  H.dyn.visible = d < 260; if (H.winM) H.winM.emissiveIntensity = .15 + X.night * 1.4;
  if (H.bulbs) H.bulbs.material.opacity = .45 + X.night * .55;
  cTime.value = clock; if (shimM) shimM.uniforms.k.value = .12 + .4 * X.night;
  if (H.lamps) H.lamps.forEach((l, i) => { l.intensity = X.night * (i < 2 ? 9 : 13); });
  if (H.dyn.visible) for (const fn of anim) fn(clock, dt);
  const q = d < 25 ? local(P.pos.x, P.pos.z) : null, dancing = P.dancing && d < 30;
  for (const p of people) {
    const g = p.c.g; g.visible = vis; if (!vis) continue;
    const near = q && Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z) < 3.4 && Math.abs(P.pos.y - p.y) < 2;
    let ry = p.ry;
    if (near && p.mode !== 'lie') { const a = Math.atan2(P.pos.x - g.position.x, P.pos.z - g.position.z), o = ((a - p.ry + Math.PI) % TAU + TAU) % TAU - Math.PI; ry = p.ry + clamp(o, -1.2, 1.2);
      if (hiT <= 0 && p.hi <= clock) { hiT = 7; p.hi = clock + 40; X.floatText && X.floatText('“' + LINES[Math.floor(Math.random() * LINES.length)] + '”'); } }
    else if (p.mode === 'dance') ry = p.ry + Math.sin(clock * .7 + p.ph) * .5;
    g.rotation.y += (((ry - g.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI) * Math.min(1, dt * 4);
    const mode = p.mode === 'dance' || (dancing && p.mode !== 'lie' && p.mode !== 'ride') ? 'dance' : p.mode;
    X.animPerson(p.c, mode, dt * (.9 + (p.ph % 1) * .2), 0);
  }
  // wading into the pool
  if (q) { const w = inPool(q.x, q.z, .1) && P.pos.y < .3 && !P.vehicle;
    if (w && !wet) { for (let i = 0; i < 10; i++) X.emitPuff && X.emitPuff(P.pos.x + (Math.random() - .5) * 1.4, P.pos.z + (Math.random() - .5) * 1.4, .8, .4);
      if (X.sfx && X.sfx.tone) { X.sfx.tone(320, .15, 'sine', .05); setTimeout(() => X.sfx.tone(220, .2, 'sine', .04), 90); }
      const st = X.state.stats; if (!st.poolDip) { st.poolDip = 1; X.toast('Splash! The water is cool and comes up to Phoenix’s knees. The ladies cheer.'); } P.water = Math.max(P.water || 0, 100); }
    wet = w; }
}
// after the player has moved: remember how high Phoenix is (upstairs or down) for ground()
export function late() { if (X) prevY = X.P.vehicle ? 0 : X.P.pos.y; }
export const _test = { get H() { return H; }, local, toWorld, ground, people, POOL, ST, F };
