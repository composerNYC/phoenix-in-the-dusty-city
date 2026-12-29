// Phoenix in the Dusty City — a trip to the Moon.
// The saucer over The Landing Site beams Phoenix up (3 s, in the city), then flies through space for 17 s: away from the Earth,
// through the Dusty Nebula, between two black holes, and down through the rings of the Moon. The Moon is a small world of its own:
// low gravity, craters, a horizon so close you can see it curve, a giant $10,000 note on two towers of gold coins that says
// IN PHOENIX WE TRUST ($10,000 waits under it, once a week), and the rocket base far over the horizon that flies Phoenix home:
// lift-off, 7 s back through space, and Phoenix drops out of the sky over the Man.
//
// game.js: start(ctx, site) when Phoenix steps into the beam. While S.on, frame() calls update(dt) instead of its own update(),
// key(code) gets the keys, and away() says the picture comes from this module's scenes.
// The city is not touched while Phoenix is away: P.pos stays at the Landing Site (a save made on the Moon resumes there), and only
// dropHome() at the very end moves Phoenix, into a skydive over the Man.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE } from './gfx/look.js';
import { puff as lump, turn, slabs, tube, merge } from './gfx/placekit.js';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/EffectComposer.js/+esm';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/RenderPass.js/+esm';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js/+esm';
import { OutputPass } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/OutputPass.js/+esm';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = k => k * k * (3 - 2 * k), smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const $ = s => document.querySelector(s);
const fmt = n => Math.round(n).toLocaleString('en-US');

export const PRIZE = 10000;
const UP_T = 3.2, GO_T = 17, LIFT_T = 7.5, HOME_T = 7;      // seconds: beam up, flight out, rocket lift-off, flight home
const MR = 2600;                                             // the Moon's radius: the ground curves away by d²/2MR
const EDGE = 640;                                            // how far Phoenix may walk from the landing spot
const BILL = new THREE.Vector3(70, 0, -125);                 // the $10,000 note
const BASE = new THREE.Vector3(-265, 0, -290);               // the rocket base (over the horizon from the landing)
const DOOR = BASE.clone().add(new THREE.Vector3(7.5, 0, 5)); // E here: fly home
const G_MOON = 4.2, JUMP = 7.4;                              // low gravity: a jump goes about 6.5 m up and lasts 3.5 s

export const S = { on: false, ph: '', t: 0 };
let X = null, site = null, built = false, R = null;
let space = null, moon = null, env = null;
let saucer = null, saucer2 = null, rocket = null, rocket2 = null, path = null, upBeam = null;
const M = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), vy: 0, ground: true, heading: 0, since: 0, hint: false, step: 0 };
const obs = [];                                              // collision circles on the Moon: [x, z, r]
const keep = {};
let el = null, bus = null, nodes = [], drone = null, lastCap = '';

// ================= small helpers =================
function rng(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .8, metalness: 0 }, o));
const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: .4 });
const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function softDot(size = 64) { return canvasTex(size, size, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }); }
let DOT = null;

// ================= the starfield, shared by both scenes =================
function starfield(n, radius, seed) {
  const r = rng(seed), p = new Float32Array(n * 3), c = new Float32Array(n * 3), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(a) * s * radius; p[i * 3 + 1] = u * radius; p[i * 3 + 2] = Math.sin(a) * s * radius;
    col.setHSL(r() < .7 ? .6 : r() < .5 ? .08 : .95, .5, .55 + r() * .45).multiplyScalar(.6 + r() * 1.6); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, map: DOT, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; pts.renderOrder = -1; return pts;
}

// ================= planets =================
let EARTH = null;
function earthTex() {
  return EARTH || (EARTH = canvasTex(2048, 1024, (g, w, h) => {
    const r = rng(77), sea = g.createLinearGradient(0, 0, 0, h); sea.addColorStop(0, '#2a6fd0'); sea.addColorStop(.35, '#22a6d8'); sea.addColorStop(.5, '#2fc4d6'); sea.addColorStop(.65, '#22a6d8'); sea.addColorStop(1, '#2a5fc4'); g.fillStyle = sea; g.fillRect(0, 0, w, h);
    // each land is a heap of round blobs, painted three times: a pale shallow sea, a sandy beach, the land itself
    const lands = []; for (let k = 0; k < 10; k++) { const cx = (k + .5 + (r() - .5) * .5) / 10 * w, cy = h * (.24 + r() * .52), n = 9 + r() * 8 | 0, b = []; let x = 0, y = 0; for (let i = 0; i < n; i++) { x += (r() - .5) * 120; y += (r() - .5) * 90; b.push([cx + x, cy + y, 34 + r() * 52]); } lands.push([b, ['#58b84a', '#f0a04a', '#7cc84e', '#e8b45a', '#4aa864'][k % 5]]); }
    const blobs = (b, grow, dy = 0) => { for (const o of [-w, 0, w]) for (const [x, y, s] of b) { g.beginPath(); g.ellipse(x + o, y + dy, s + grow, (s + grow) * .8, 0, 0, TAU); g.fill(); } };
    g.fillStyle = 'rgba(150,245,235,.4)'; for (const [b] of lands) blobs(b, 26); g.fillStyle = '#ffe8b0'; for (const [b] of lands) blobs(b, 7);
    for (const [b, c] of lands) { g.fillStyle = c; blobs(b, 0); g.fillStyle = 'rgba(255,255,220,.16)'; blobs(b.filter((_, i) => i % 2), -20, -8); g.fillStyle = 'rgba(20,70,60,.16)'; blobs(b.filter((_, i) => i % 3 === 0), -24, 12); }
    g.fillStyle = '#f6fbff'; for (let x = 0; x <= w; x += 64) for (const [y, k] of [[0, 1], [h, 1]]) { g.beginPath(); g.ellipse(x, y, 74, 40 + 22 * Math.sin(x / w * TAU * 5) * k, 0, 0, TAU); g.fill(); }
    // plump clouds in rows, with a soft shadow under each
    for (let i = 0; i < 74; i++) { const x = r() * w, y = h * (.12 + r() * .76), s = 14 + r() * 22, n = 3 + r() * 5 | 0; for (const [c, dy] of [['rgba(20,60,120,.2)', 10], ['rgba(255,255,255,.93)', 0]]) { g.fillStyle = c; for (const o of [-w, 0, w]) for (let j = 0; j < n; j++) { g.beginPath(); g.ellipse(x + o + j * s * 1.05, y + dy + Math.sin(j * 1.7 + i) * s * .25, s * (1.15 - Math.abs(j - n / 2) / n), s * .6, 0, 0, TAU); g.fill(); } } }
  }));
}
// one soft crater on a canvas: a violet bowl, a sunny far wall, a creamy rim. (x, y) centre, s radius; the sun comes from the left, above
function crater(g, x, y, s, k = 1) {
  let gr = g.createRadialGradient(x, y, s * .2, x, y, s * 1.9); gr.addColorStop(0, `rgba(255,240,214,${.5 * k})`); gr.addColorStop(1, 'rgba(255,240,214,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s * 1.9, 0, TAU); g.fill();
  gr = g.createRadialGradient(x - s * .3, y - s * .3, s * .1, x, y, s); gr.addColorStop(0, `rgba(112,86,178,${.78 * k})`); gr.addColorStop(.62, `rgba(160,128,214,${.6 * k})`); gr.addColorStop(.88, `rgba(255,186,170,${.6 * k})`); gr.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
  g.strokeStyle = `rgba(255,250,232,${.8 * k})`; g.lineWidth = Math.max(1, s * .1); g.lineCap = 'round'; g.beginPath(); g.arc(x, y, s * .98, .1, 1.9); g.stroke();
}
function craterTex(seed) {
  return canvasTex(2048, 1024, (g, w, h) => {
    const r = rng(seed); g.fillStyle = '#efe2cf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = 90 + r() * 260, c = ['196,170,232', '255,206,186', '176,190,240'][i % 3]; for (const o of [-w, 0, w]) { const gr = g.createRadialGradient(x + o, y, 0, x + o, y, s); gr.addColorStop(0, `rgba(${c},.75)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + o - s, y - s, s * 2, s * 2); } }
    for (let i = 0; i < 260; i++) { const x = r() * w, y = h * (.08 + r() * .84), s = Math.pow(r(), 3) * 78 + 5; crater(g, x, y, s); if (x < 160) crater(g, x + w, y, s); if (x > w - 160) crater(g, x - w, y, s); }
  });
}
// bands of the rings: u runs from the inner edge (0) to the outer edge (1)
function ringTex() {
  return canvasTex(1024, 4, (g, w) => {
    const r = rng(9); for (let x = 0; x < w; x++) { const u = x / w; let a = .55 + .35 * Math.sin(u * 60 + Math.sin(u * 13) * 3) * Math.sin(u * 7.3 + 1);
      if (u > .42 && u < .47) a *= .08; if (u > .78 && u < .8) a *= .2; if (u < .04 || u > .97) a *= (u < .04 ? u / .04 : (1 - u) / .03);
      const P = [[255, 214, 150], [255, 150, 190], [186, 150, 255], [120, 214, 240], [255, 236, 190]], q = u * 11 % 5, i = q | 0, t = smooth(.25, .75, q - i), A = P[i], B = P[(i + 1) % 5], c = [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]; g.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a + (r() - .5) * .15, 0, 1)})`; g.fillRect(x, 0, 1, 4); }
  });
}
function rings(inner, outer, opacity = 1) {
  const geo = new THREE.RingGeometry(inner, outer, 256, 1), uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) { const rr = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (rr - inner) / (outer - inner), .5); }
  const m = new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false });
  return new THREE.Mesh(geo, m);
}
function atmosphere(radius, color, power = 2.6, k = 1.2) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, p: { value: power }, k: { value: k } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
    fragmentShader: 'uniform vec3 c;uniform float p;uniform float k;varying vec3 vN;varying vec3 vV;void main(){float f=pow(clamp(1.0-abs(dot(vN,vV)),0.,1.),p);gl_FragColor=vec4(c*f*k,f);}',
  }));
}

// ================= the painted sky: indigo, violet, rose and turquoise clouds with gold edges, painted once on a picture round the sky =================
let SKYTEX = null;
function skyDome(radius, k = 1) {
  if (!SKYTEX) SKYTEX = canvasTex(2048, 1024, (g, w, h) => {
    const r = rng(77), bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2b1458'); bg.addColorStop(.45, '#1c1450'); bg.addColorStop(.62, '#161b52'); bg.addColorStop(1, '#0b0a26'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const blob = (x, y, s, c, a, q = 1) => { for (const o of [-w, 0, w]) { if (x + o < -s || x + o > w + s) continue; g.save(); g.translate(x + o, y); g.scale(1, q); const gr = g.createRadialGradient(0, 0, 0, 0, 0, s); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.5, `rgba(${c},${a * .45})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(-s, -s, s * 2, s * 2); g.restore(); } };
    const band = x => h * .40 + Math.sin(x / w * TAU + .8) * h * .20 + Math.sin(x / w * TAU * 2 + 2.1) * h * .05, gs = () => (r() + r() + r() - 1.5) / 1.5;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) blob(r() * w, r() * h * .85, 120 + r() * 240, ['96,40,170', '30,80,170', '150,40,120'][i % 3], .16, .7);
    for (let i = 0; i < 230; i++) { const x = r() * w, k = .5 + .5 * Math.sin(x / w * TAU * 3 + 1); blob(x, band(x) + gs() * h * .2, 40 + r() * 130, r() < k ? (r() < .5 ? '210,60,150' : '130,60,220') : (r() < .6 ? '40,130,200' : '30,170,170'), .10 + r() * .08, .75); }
    for (let i = 0; i < 90; i++) { const x = r() * w; blob(x, band(x) + gs() * h * .06, 24 + r() * 60, r() < .6 ? '255,170,110' : '255,130,170', .10 + r() * .08, .7); }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 110; i++) { const x = r() * w; blob(x, band(x) + h * .015 + gs() * h * .07, 16 + r() * 52, '20,10,48', .22 + r() * .2, .5); }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 1500; i++) { const x = r() * w, y = band(x) + gs() * h * .16; g.fillStyle = `rgba(255,${200 + r() * 55 | 0},${210 + r() * 45 | 0},${.15 + r() * .4})`; g.fillRect(x, y, 1.2, 1.2); }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), new THREE.MeshBasicMaterial({ map: SKYTEX, color: new THREE.Color(k, k, k), side: THREE.BackSide, depthWrite: false, fog: false })); m.renderOrder = -3; m.frustumCulled = false; return m;
}
// one star in many is a big soft one
function bigStars(radius, seed, n = 150) {
  const s = starfield(n, radius, seed); s.material.size = 11; s.material.opacity = .85; return s;
}

// ================= a black hole: dark heart, a hot spinning disk, and the lensed ring of light round it =================
const diskFrag = `uniform float t;uniform float hot;varying vec2 vP;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){float r=length(vP);float a=atan(vP.y,vP.x);float sw=a*3.+8./(r+.2)-t*1.6;
    float s=n(vec2(sw*2.,r*14.))*.6+n(vec2(sw*5.,r*30.))*.4;float e=smoothstep(.0,.08,r-.34)*(1.-smoothstep(.62,1.,r));
    vec3 c=mix(vec3(1.,.86,.62)*1.25,mix(vec3(1.,.42,.16)*.95,vec3(.7,.12,.05),smoothstep(.45,1.,r)),smoothstep(.34,.6,r));
    gl_FragColor=vec4(c*(.45+s*.9)*e*hot,e);}`;
function blackHole(size, tilt, hue) {
  const g = new THREE.Group(), u = { t: { value: 0 }, hot: { value: 1 } };
  add(g, new THREE.SphereGeometry(size * .32, 48, 24), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy/' + size.toFixed(1) + ';gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: diskFrag }));
  disk.rotation.x = -Math.PI / 2 + tilt; g.add(disk);
  // the back of the disk, bent over the top by the gravity: a ring that always faces the camera
  const lens = new THREE.Mesh(new THREE.RingGeometry(size * .33, size * .52, 96), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t;varying vec2 vP;void main(){float r=length(vP)/${size.toFixed(1)};float e=smoothstep(.33,.36,r)*(1.-smoothstep(.38,.52,r));float a=atan(vP.y,vP.x);vec3 c=mix(vec3(1.,.82,.55)*1.3,vec3(1.,.45,.12),smoothstep(.36,.5,r));gl_FragColor=vec4(c*e*(.75+.25*sin(a*9.-t*3.)),e);}` }));
  g.add(lens); g.userData = { u, lens };
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: new THREE.Color(hue).multiplyScalar(.7), transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.scale.setScalar(size * 3.4); g.add(halo);
  return g;
}

// ================= the Dusty Nebula =================
const CLOUDS = new Map();
function cloudTex(seed, c1, c2) {
  const key = seed + c1 + c2; if (CLOUDS.has(key)) return CLOUDS.get(key);
  const t = canvasTex(256, 256, (g, w) => {
    const r = rng(seed); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) { const x = w / 2 + (r() - .5) * w * .55, y = w / 2 + (r() - .5) * w * .55, s = 20 + r() * 80, gr = g.createRadialGradient(x, y, 0, x, y, s), c = r() < .55 ? c1 : c2;
      gr.addColorStop(0, `rgba(${c},${.12 + r() * .14})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, w); }
    g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(w / 2, w / 2, w * .1, w / 2, w / 2, w / 2); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, w);
  }); CLOUDS.set(key, t); return t;
}

// a beam of light: full where the eye looks through its middle, nothing at its edges, thinning out along its way (y0: strong end, y1: gone)
function softBeam(m, y0, y1) {
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vBN,vBV;varying float vBY;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvBN=normalize(normalMatrix*normal);vBV=-mvPosition.xyz;vBY=position.y;');
    s.fragmentShader = 'varying vec3 vBN,vBV;varying float vBY;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float bE=abs(dot(normalize(vBN),normalize(vBV)));diffuseColor.a*=bE*bE*bE*clamp((vBY-(${y1.toFixed(2)}))/(${(y0 - y1).toFixed(2)}),0.,1.);\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'moonBeam' + y0 + '_' + y1; return m;
}
// ================= the saucer and the rocket =================
export function buildSaucer() {
  const g = new THREE.Group(), hull = mat(0xe6d8ff, { metalness: .35, roughness: .25, envMapIntensity: 2 }), dark = mat(0xff6fae, { metalness: .1, roughness: .35 });
  const prof = [[0, -1.25], [2.6, -1.15], [5.6, -.55], [7.1, -.05], [7.2, .1], [6.4, .45], [3.4, .95], [2.6, 1.05], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y));
  add(g, new THREE.LatheGeometry(prof, 64), hull);
  add(g, new THREE.TorusGeometry(7.15, .3, 10, 96), dark).rotation.x = Math.PI / 2;
  const dome = add(g, new THREE.SphereGeometry(2.75, 40, 20, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8ffd0, emissive: 0x2a7a40, emissiveIntensity: .25, transparent: true, opacity: .22, roughness: .05, metalness: .2, depthWrite: false }), 0, 1.0, 0);
  dome.renderOrder = 2;
  const lights = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, l = add(g, new THREE.SphereGeometry(.24, 12, 8), glow([0x9dff3a, 0x46f1ff, 0xff4fa8][i % 3], 3), Math.cos(a) * 6.55, .2, Math.sin(a) * 6.55); lights.push(l); }
  add(g, new THREE.CircleGeometry(2.4, 40), glow(0x9dff3a, 2.5), 0, -1.27, 0).rotation.x = Math.PI / 2;
  const beam = add(g, new THREE.CylinderGeometry(2.3, 6.5, 22, 40, 6, true), softBeam(new THREE.MeshBasicMaterial({ color: 0x9dffb0, transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 11, -13), 0, -12.2, 0);
  g.userData = { lights, beam, seat: new THREE.Vector3(0, .95, 0) };
  return g;
}
function phoenixLivery() {
  return canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff6a1a'; g.fillRect(0, h * .78, w, h * .08); g.fillStyle = '#c4231a'; g.fillRect(0, h * .88, w, h * .04);
    g.fillStyle = '#ff6a1a'; g.fillRect(0, h * .1, w, h * .03);
    g.save(); g.translate(w * .25, h * .52); g.rotate(-Math.PI / 2); g.fillStyle = '#c4231a'; g.font = '900 86px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PHOENIX ONE', 0, 0); g.restore();
    g.save(); g.translate(w * .75, h * .52); g.rotate(-Math.PI / 2); g.fillStyle = '#c4231a'; g.font = '900 86px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PHOENIX ONE', 0, 0); g.restore();
  });
}
export function buildRocket() {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ map: phoenixLivery(), roughness: .45, metalness: .1 }), red = mat(0xc4231a, { roughness: .4 }), dark = mat(0x2a2c32, { metalness: .8, roughness: .3 });
  add(g, new THREE.CylinderGeometry(3.2, 3.2, 38, 40, 1, true), body, 0, 24, 0);
  const nose = [[3.2, 0], [3.1, 3], [2.6, 7], [1.7, 10.5], [.7, 12.6], [0, 13.2]].map(([x, y]) => new THREE.Vector2(x, y));
  add(g, new THREE.LatheGeometry(nose, 40), red, 0, 43, 0);
  add(g, new THREE.CylinderGeometry(3.25, 3.25, .6, 40), dark, 0, 5.2, 0);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4, f = add(g, slabs([[0, 11], [1.6, 9.6], [4.2, 5.2], [5, 1.4], [4.7, -.2], [3.9, -.4], [2.8, 1.6], [0, 2.6]], .75, .24), i % 2 ? red : mat(0xffb42e, { roughness: .4 }), Math.cos(a) * 2.9, 0, Math.sin(a) * 2.9); f.rotation.y = -a; }
  for (const [x, z] of [[0, 0], [1.6, .9], [-1.6, .9], [0, -1.8]]) add(g, new THREE.CylinderGeometry(.75, 1.25, 2.4, 20, 1, true), dark, x, 2.6, z);
  for (let i = 0; i < 3; i++) { add(g, new THREE.CircleGeometry(.85, 24), glow(0x9ee7ff, 1.6), 0, 38.6 - i * 2.6, 3.24); add(g, new THREE.TorusGeometry(.9, .2, 8, 24), mat(0xffb42e, { roughness: .35 }), 0, 38.6 - i * 2.6, 3.2); }
  const flame = new THREE.Group(); flame.position.y = 2.6; g.add(flame);
  const f1 = add(flame, new THREE.ConeGeometry(2.4, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, -7, 0); f1.rotation.x = Math.PI;
  const f2 = add(flame, new THREE.ConeGeometry(1.3, 8, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, -4, 0); f2.rotation.x = Math.PI;
  flame.visible = false; g.userData = { flame, f1, f2 };
  return g;
}

// ================= the Moon (the walkable one) =================
const CRATERS = [];
function siteFlat(x, z) { // 0 on the flat sites (landing, the note, the rocket base), 1 out in the craters
  const a = Math.hypot(x, z), b = Math.hypot(x - BILL.x, z - BILL.z), c = Math.hypot(x - BASE.x, z - BASE.z), d = Math.hypot(x - BILL.x * .5, z - BILL.z * .5);
  return Math.min(smooth(22, 48, a), smooth(30, 55, b), smooth(52, 85, c), smooth(10, 26, d));
}
function heightAt(x, z) {
  let h = 2.4 * Math.sin(x * .011 + 1.3) * Math.cos(z * .013) + 1.3 * Math.sin((x + z) * .021) + .5 * Math.sin(x * .053 - z * .041);
  for (const c of CRATERS) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > c.r * 1.7 || Math.abs(dz) > c.r * 1.7) continue; const q = Math.hypot(dx, dz) / c.r; if (q < 1) h += c.d * (q * q - 1); h += c.d * .32 * Math.exp(-(((q - 1) / .2) ** 2)); }
  return h * siteFlat(x, z) - (x * x + z * z) / (2 * MR);
}
export const groundAt = heightAt;
const GS = 1900;                                             // the ground's square, metres
// the whole Moon painted from above (0.93 m a dot): cream and lilac ground, violet bowls, sunny rims, pebbly little craters in between
function moonPaint() {
  return canvasTex(2048, 2048, (g, w) => {
    const r = rng(5), k = w / GS, at = v => (v / GS + .5) * w; g.fillStyle = '#dcc6d0'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * w, s = 60 + r() * 220, c = ['150,122,222', '255,206,158', '128,150,230', '240,150,192'][i % 4], gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, `rgba(${c},.72)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (const c of [...CRATERS].sort((a, b) => b.r - a.r)) if (siteFlat(c.x, c.z) > .4) crater(g, at(c.x), at(c.z), c.r * k * 1.02, .9);
    for (let i = 0; i < 1500; i++) { const x = (r() - .5) * GS, z = (r() - .5) * GS, s = 1.2 + Math.pow(r(), 3) * 7; if (siteFlat(x, z) < .3 && s > 2) continue; crater(g, at(x), at(z), s * k, .62); }
  });
}
// close to the eye: soft grains and dimples, tiled every 9 m
function moonGrain() {
  const t = canvasTex(512, 512, (g, w) => { const r = rng(6); g.fillStyle = '#e6e2e6'; g.fillRect(0, 0, w, w);
    const spot = (x, y, s, c) => { for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { if (x + a < -s || x + a > w + s || y + b < -s || y + b > w + s) continue; const gr = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, s); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x + a - s, y + b - s, s * 2, s * 2); } };
    for (let i = 0; i < 70; i++) spot(r() * w, r() * w, 30 + r() * 70, i % 2 ? 'rgba(178,164,206,.34)' : 'rgba(255,250,240,.5)');
    for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * w, s = 3 + r() * 6; spot(x + s * .35, y + s * .35, s * 1.1, 'rgba(255,255,250,.5)'); spot(x, y, s, 'rgba(140,120,182,.34)'); }
    for (let i = 0; i < 5200; i++) { const v = r() < .5; g.fillStyle = v ? 'rgba(255,255,255,.4)' : 'rgba(150,132,186,.32)'; g.beginPath(); g.arc(r() * w, r() * w, .6 + r() * 1.3, 0, TAU); g.fill(); } }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); return t;
}
function moonGround() {
  const m = new THREE.MeshStandardMaterial({ map: moonPaint(), roughness: 1, color: 0xffffff }), grain = { value: moonGrain() };
  m.onBeforeCompile = s => {
    s.uniforms.uGr = grain; s.vertexShader = 'varying vec2 vMx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMx=position.xz;');
    s.fragmentShader = 'uniform sampler2D uGr;varying vec2 vMx;float mSpark;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      float mD=length(vViewPosition);vec3 mg=mix(texture2D(uGr,vMx/9.).rgb,texture2D(uGr,mat2(.8,.6,-.6,.8)*vMx/31.+.37).rgb,smoothstep(12.,90.,mD)*.8+.2);diffuseColor.rgb*=mix(vec3(.88),mg*mix(vec3(.80,.74,.96),vec3(1.1,1.04,.98),smoothstep(.72,.95,texture2D(uGr,mat2(.6,-.8,.8,.6)*vMx/67.).g)),1.-.6*smoothstep(120.,500.,mD));
      // little toy craters round the feet: a violet bowl, a sunny lip on the far side; and star dust that winks as Phoenix walks
      for(int k=0;k<2;k++){float cs=k==0?8.5:3.7;vec2 q=vMx/cs+float(k)*3.7,ci=floor(q);vec2 h=fract(sin(vec2(dot(ci,vec2(12.98,78.23)),dot(ci,vec2(39.34,11.13))))*vec2(4375.5,2831.7));if(fract(h.x*7.+h.y*3.)<.52){
        float cr=.10+.17*h.y*h.y;vec2 o=fract(q)-.5-(h-.5)*(.96-2.6*cr);float d=length(o)/cr,l=dot(o/cr,vec2(-.74,.67)),fa=1.-smoothstep(60.,190.,mD);
        float bowl=1.-smoothstep(.62,.98,d),lip=smoothstep(.70,1.,d)*(1.-smoothstep(1.,1.28,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(1.04,.98,1.),vec3(.50,.42,.82),smoothstep(-.6,.8,l)),bowl*.8*fa);diffuseColor.rgb*=1.+lip*fa*(.22+.30*l);}}
      {vec2 q=vMx*5.,ci=floor(q);float h=fract(sin(dot(mod(ci,811.),vec2(12.98,78.23)))*4375.5),w=fract(h*91.7+dot(normalize(vViewPosition),vec3(3.1,2.3,1.7)));mSpark=step(.965,h)*(1.-smoothstep(0.,.38,length(fract(q)-.5)))*smoothstep(.55,1.,w)*(1.-smoothstep(10.,38.,mD));}`)
      .replace('#include <opaque_fragment>', `// a storybook edge: slopes turned away from the eye catch a rose and blue light, the horizon melts into it
      float mR=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=mix(vec3(.10,.07,.26),vec3(.62,.30,.52),smoothstep(30.,420.,mD))*mR*.45;outgoingLight+=mSpark*vec3(1.5,1.2,1.9);
      #include <opaque_fragment>`);
  };
  return m;
}
function billTex(back) {
  return canvasTex(2048, 870, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#dfe9cf'); bg.addColorStop(.5, '#c4dcb0'); bg.addColorStop(1, '#d5e3c2'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,96,60,.16)'; g.lineWidth = 2; for (let k = 0; k < 70; k++) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * .06 + k * 11 + Math.sin(x * .012 + k * .4) * 18 + Math.sin(x * .031 + k) * 6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.strokeStyle = '#1e4d2e'; g.lineWidth = 26; g.strokeRect(26, 26, w - 52, h - 52); g.lineWidth = 6; g.strokeRect(62, 62, w - 124, h - 124);
    g.strokeStyle = '#b8902e'; g.lineWidth = 4; g.strokeRect(78, 78, w - 156, h - 156);
    const corner = (x, y) => { g.fillStyle = '#1e4d2e'; g.beginPath(); g.ellipse(x, y, 170, 100, 0, 0, TAU); g.fill(); g.fillStyle = '#e9d27a'; g.font = '900 92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('10000', x, y + 6); };
    corner(250, 190); corner(w - 250, 190); corner(250, h - 190); corner(w - 250, h - 190);
    g.fillStyle = '#1e4d2e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 64px Georgia, serif'; g.fillText(back ? 'THE MOON RESERVE OF THE DUSTY CITY' : 'THE DUSTY STATES OF THE PLAYA', w / 2, 140);
    g.font = '700 46px Georgia, serif'; g.fillText('TEN THOUSAND DUSTY DOLLARS', w / 2, 212);
    // the portrait: a phoenix rising out of a ring of gold
    const cx = w / 2, cy = h * .5; g.fillStyle = '#f3e7b8'; g.beginPath(); g.ellipse(cx, cy, 190, 215, 0, 0, TAU); g.fill(); g.lineWidth = 14; g.strokeStyle = '#b8902e'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#1e4d2e'; g.beginPath(); g.ellipse(cx, cy, 168, 193, 0, 0, TAU); g.stroke();
    const fl = (c, s, dy) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - 150 * s + dy); g.bezierCurveTo(cx + 40 * s, cy - 60 * s + dy, cx + 150 * s, cy - 90 * s + dy, cx + 160 * s, cy - 150 * s + dy); g.bezierCurveTo(cx + 150 * s, cy - 20 * s + dy, cx + 70 * s, cy + 40 * s + dy, cx + 30 * s, cy + 70 * s + dy); g.bezierCurveTo(cx + 60 * s, cy + 110 * s + dy, cx + 20 * s, cy + 150 * s + dy, cx, cy + 165 * s + dy); g.bezierCurveTo(cx - 20 * s, cy + 150 * s + dy, cx - 60 * s, cy + 110 * s + dy, cx - 30 * s, cy + 70 * s + dy); g.bezierCurveTo(cx - 70 * s, cy + 40 * s + dy, cx - 150 * s, cy - 20 * s + dy, cx - 160 * s, cy - 150 * s + dy); g.bezierCurveTo(cx - 150 * s, cy - 90 * s + dy, cx - 40 * s, cy - 60 * s + dy, cx, cy - 150 * s + dy); g.fill(); };
    fl('#c4231a', 1, 0); fl('#ff7a1a', .74, 18); fl('#ffd23f', .45, 36);
    g.fillStyle = '#1e4d2e'; g.beginPath(); g.arc(cx, cy - 92, 16, 0, TAU); g.fill();
    // the motto, big, across the bottom
    g.fillStyle = '#7a1b12'; g.font = '900 104px Georgia, serif'; g.fillText('IN PHOENIX WE TRUST', w / 2, h - 150);
    g.fillStyle = '#1e4d2e'; g.font = '700 52px Georgia, serif'; g.fillText('$10,000', 520, h * .5); g.fillText('$10,000', w - 520, h * .5);
    g.font = '600 30px ui-monospace, monospace'; g.fillText('PX 10000 0001 A', 520, h * .5 + 70); g.fillText('PX 10000 0001 A', w - 520, h * .5 + 70);
    const seal = (x, y, c) => { g.strokeStyle = c; g.lineWidth = 8; g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = i % 2 ? 66 : 78; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); g.fillStyle = c; g.font = '800 26px Georgia, serif'; g.fillText(back ? 'MOON' : 'PLAYA', x, y - 10); g.fillText('RESERVE', x, y + 22); };
    seal(520, h * .5 - 160, '#1e4d2e'); seal(w - 520, h * .5 - 160, '#b8902e');
  });
}
function* buildBill(parent) {
  const g = new THREE.Group(); g.position.copy(BILL); g.position.y = heightAt(BILL.x, BILL.z); g.rotation.y = Math.atan2(-BILL.x, -BILL.z); parent.add(g);
  const W = 40, H = 17, geo = new THREE.PlaneGeometry(W, H, 64, 8), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 1.4 * Math.sin(x * .16) + .5 * Math.sin(x * .33 + 1) + .25 * Math.sin(y * .4 + x * .1)); }
  geo.computeVertexNormals();
  const texF = billTex(false); yield; const texB = billTex(true); yield;
  const front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texF, roughness: .7, side: THREE.FrontSide, emissive: 0xffffff, emissiveMap: texF, emissiveIntensity: .22 }));
  const back = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texB, roughness: .7, side: THREE.BackSide }));
  back.material.map.wrapS = THREE.RepeatWrapping; back.material.map.repeat.x = -1;
  for (const m of [front, back]) { m.position.y = 13.5 + H / 2; m.castShadow = true; g.add(m); }
  // two towers of gold coins hold it up
  const gold = mat(0xffc23c, { metalness: .55, roughness: .3, emissive: 0x7a3c00, emissiveIntensity: .35, envMapIntensity: 2.4 }), rim = mat(0xe08a1c, { metalness: .5, roughness: .4, emissive: 0x6a2c00, emissiveIntensity: .3, envMapIntensity: 2 }), coin = new THREE.CylinderGeometry(2.2, 2.2, .55, 40), edge = new THREE.TorusGeometry(2.2, .09, 6, 40);
  const r = rng(31);
  for (const sx of [-15.5, 15.5]) for (let i = 0; i < 25; i++) { const y = .3 + i * .56, ox = (r() - .5) * .35, oz = (r() - .5) * .35; add(g, coin, gold, sx + ox, y, oz).castShadow = true; add(g, edge, rim, sx + ox, y, oz).rotation.x = Math.PI / 2; }
  for (const sx of [-15.5, 15.5]) obs.push([...local(g, sx, 0), 2.4]);
  // the neon frame and a glowing sign under it
  const neonG = glow(0x9dff3a, 2.2), fr = new THREE.Group(); fr.position.y = 13.5 + H / 2; g.add(fr);
  for (const [w2, h2, x, y] of [[W + 1, .22, 0, H / 2 + .4], [W + 1, .22, 0, -H / 2 - .4]]) add(fr, new THREE.BoxGeometry(w2, h2, .22), neonG, x, y, 2.1);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 3), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 140, (c, w, h) => { c.fillStyle = '#05140a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9dff3a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#d8ff9a'; c.font = '900 78px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#9dff3a'; c.shadowBlur = 24; c.fillText('IN PHOENIX WE TRUST', w / 2, h / 2 + 4); }), side: THREE.DoubleSide, fog: false }));
  sign.position.set(0, 10, 0); g.add(sign);   // under the gold bar of the frame, not across it
  // the gold: a plump frame with curled corners round the note, a phoenix with open wings on top, ball feet under the towers
  const cy = 13.5 + H / 2, hw = W / 2 + 1.3, hh = H / 2 + 1.3, bits = [];
  for (const [x, y, l, z] of [[0, hh, hw * 2, 0], [0, -hh, hw * 2, 0], [-hw, 0, hh * 2, 1], [hw, 0, hh * 2, 1]]) bits.push([new THREE.CapsuleGeometry(.62, l, 4, 10), x, y, 0, 1, 1, 1, 0, 0, z ? 0 : Math.PI / 2]);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const c = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 4.6, q = 2.5 * (1 - i / 14 * .72); c.push([+(sx * (hw - 2.6 + Math.sin(a) * q + a * .3)).toFixed(3), +(sy * (hh - .2 + 2.1 - Math.cos(a) * q * .85)).toFixed(3), 0]); } bits.push([tube(c, .46, 26, 8, .5), 0, 0, 0], [new THREE.SphereGeometry(1.05, 14, 10), sx * hw, sy * hh, 0]); }
  const wing = s => { const f = []; for (let i = 0; i < 6; i++) { const a = .16 + i * .24, L = 8.4 - i * .85; f.push([slabs([[0, -.5], [L * .5, -.85], [L * .86, -.6], [L, 0], [L * .84, .5], [L * .5, .62], [0, .5]], .5, .16), s * 1.0, hh + 3.2 - i * .1, i * .1, s, 1, 1, 0, 0, s * a]); } return f; };
  bits.push(...wing(1), ...wing(-1).map(b => { b[0] = b[0].clone().scale(-1, 1, 1); const ix = b[0].index, a = b[0].attributes.position; if (ix) { for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 2)); ix.setX(i + 2, t); } } else for (const at of [a, b[0].attributes.normal]) for (let i = 0; i < at.count; i += 3) { const v = [at.getX(i), at.getY(i), at.getZ(i)]; at.setXYZ(i, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)); at.setXYZ(i + 2, ...v); } b[4] = 1; return b; }));
  bits.push([turn([[0, -1.9], [1.1, -1.3], [1.75, 0], [1.5, 1.4], [.8, 2.5], [.75, 3.1], [0, 3.2]], 18), 0, hh + 2.4, .2], [new THREE.SphereGeometry(1.25, 18, 13), 0, hh + 6, .35], [new THREE.ConeGeometry(.42, 1.1, 10), 0, hh + 5.8, 1.75, 1, 1, 1, Math.PI / 2]);
  for (const k of [-1, 0, 1]) bits.push([slabs([[-.3, 0], [-.42, .9], [0, 2], [.42, .9], [.3, 0]], .3, .1), k * .55, hh + 7, .1, 1, 1 + (k ? 0 : .3), 1, 0, 0, -k * .5]);
  const crest = add(g, merge(bits), gold, 0, cy, 0); crest.castShadow = true;
  add(g, merge([[new THREE.SphereGeometry(.2, 10, 8), -.46, 0, 0], [new THREE.SphereGeometry(.2, 10, 8), .46, 0, 0]]), mat(0x3a1a08, { roughness: .2 }), 0, cy + hh + 6.2, 1.4);
  // the treasure under it: a gold dais, bundles of cash, a spinning dollar sign
  const pile = new THREE.Group(); g.add(pile);
  add(pile, new THREE.CylinderGeometry(5.5, 5.9, .45, 48), gold, 0, .22, 0).receiveShadow = true;
  add(pile, new THREE.TorusGeometry(5.7, .12, 6, 64), glow(0xffd23f, 2), 0, .46, 0).rotation.x = Math.PI / 2;
  const cash = mat(0x7fae6a, { roughness: .8 }), band = mat(0xf4ecd0, { roughness: .6 }), bundle = new THREE.BoxGeometry(1.5, .32, .7), strap = new THREE.BoxGeometry(.3, .34, .72);
  const stacks = new THREE.Group(); pile.add(stacks);
  for (let lay = 0; lay < 5; lay++) for (let i = -2 + lay * .5; i <= 2 - lay * .5; i += 1) for (let j = -1; j <= 1; j++) { const x = i * 1.55, z = j * .75, y = .62 + lay * .33; add(stacks, bundle, cash, x, y, z); add(stacks, strap, band, x, y, z); }
  const dollar = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c, w) => { c.fillStyle = '#ffd23f'; c.font = '900 230px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ffb020'; c.shadowBlur = 30; c.fillText('$', w / 2, w / 2 + 10); }), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  dollar.position.y = 4.6; pile.add(dollar);
  const lamp = new THREE.PointLight(0xffd27a, 60, 22, 2); lamp.position.y = 5; pile.add(lamp);
  return { g, pile, stacks, dollar, lamp, front };
}
function local(g, x, z) { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + x * c + z * s, g.position.z - x * s + z * c]; }

function signTex(lines, fg, bg, border) {
  return canvasTex(1024, 360, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = border; c.lineWidth = 12; c.strokeRect(10, 10, w - 20, h - 20); c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach(([t, size, y, col]) => { c.fillStyle = col || fg; c.font = `900 ${size}px system-ui, sans-serif`; c.fillText(t, w / 2, y * h); }); });
}
function buildBase(parent) {
  const g = new THREE.Group(); g.position.copy(BASE); g.position.y = heightAt(BASE.x, BASE.z); parent.add(g);
  const concrete = mat(0x8f7fc0, { roughness: .95 }), steel = mat(0xff8a4a, { metalness: .15, roughness: .5 }), white = mat(0xfff2e2, { roughness: .45 }), red = glow(0xff2a1a, 3);
  add(g, new THREE.CylinderGeometry(17, 18, .5, 64), concrete, 0, .25, 0).receiveShadow = true;
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; add(g, new THREE.BoxGeometry(2.2, .08, .9), mat(i % 2 ? 0xff5a9a : 0xffd23f, { roughness: .6 }), Math.cos(a) * 16.4, .52, Math.sin(a) * 16.4).rotation.y = -a; }
  for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; add(g, new THREE.SphereGeometry(.22, 8, 6), glow(i % 2 ? 0x46f1ff : 0xffd23f, 2.4), Math.cos(a) * 17.6, .6, Math.sin(a) * 17.6); }
  rocket = buildRocket(); rocket.position.y = .5; g.add(rocket); obs.push([BASE.x, BASE.z, 4.6]);
  // the gantry tower and the lift cage at its foot (the door: E flies Phoenix home)
  const tw = new THREE.Group(); tw.position.set(8, .5, 0); g.add(tw);
  for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { add(tw, new THREE.BoxGeometry(.4, 50, .4), steel, x, 25, z).castShadow = true; obs.push([...local(g, 8 + x, z), .5]); }
  for (let y = 3; y < 50; y += 3.2) { for (const [w, d, x, z] of [[3.6, .25, 0, -1.6], [3.6, .25, 0, 1.6], [.25, 3.6, -1.6, 0], [.25, 3.6, 1.6, 0]]) add(tw, new THREE.BoxGeometry(w, .25, d), steel, x, y, z); const b = add(tw, new THREE.BoxGeometry(4.4, .18, .18), steel, 0, y + 1.6, 1.6); b.rotation.z = .7; }
  add(tw, new THREE.BoxGeometry(5.5, .4, 1.6), steel, -3.6, 41, 0);
  const beacon = add(tw, new THREE.SphereGeometry(.6, 16, 10), red, 0, 50.8, 0); const beacon2 = add(rocket, new THREE.SphereGeometry(.5, 16, 10), red.clone(), 0, 56.6, 0);
  const cage = add(g, new THREE.BoxGeometry(2.6, 3.2, 2.6), new THREE.MeshStandardMaterial({ color: 0x46f1ff, emissive: 0x46f1ff, emissiveIntensity: .6, transparent: true, opacity: .35, depthWrite: false }), 7.5, 2.1, 3.4);
  add(g, new THREE.CylinderGeometry(1.8, 1.8, .1, 32), glow(0x46f1ff, 1.6), DOOR.x - BASE.x, .56, DOOR.z - BASE.z);
  // fuel spheres, two habitat domes with a tunnel, a big sign
  for (const [x, z] of [[-24, 10], [-24, -6]]) { add(g, new THREE.SphereGeometry(4, 32, 18), white, x, 6.2, z).castShadow = true; for (const [q, y] of [[3.55, 1.95], [4.06, 0], [3.55, -1.95]]) add(g, new THREE.TorusGeometry(q, .2, 8, 40), y ? mat(0xff6fa0, { roughness: .5 }) : glow(0x46f1ff, 1.3), x, 6.2 + y, z).rotation.x = Math.PI / 2; for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) add(g, new THREE.CylinderGeometry(.2, .2, 4.4, 8), steel, x + a, 2.2, z + b); obs.push([...local(g, x, z), 4.3]); }
  const stripes = [[0xff6fa0, 0xfff2e2], [0x35c4c0, 0xfff2e2]]; const hab = mat(0xffe4c4, { roughness: .6 }), win = glow(0xffcf7a, 1.8);
  for (const [x, z, r] of [[26, 20, 6.5], [38, 4, 5]]) { const cs = stripes[r > 6 ? 0 : 1], gores = []; for (let i = 0; i < 12; i++) gores.push([new THREE.SphereGeometry(r, 4, 14, i / 12 * TAU, TAU / 12, 0, Math.PI / 2), 0, 0, 0, 1, 1, 1, 0, 0, 0, cs[i % 2]]); gores.push([new THREE.TorusGeometry(r, .32, 8, 40), 0, .3, 0, 1, 1, 1, Math.PI / 2, 0, 0, 0xffd23f], [new THREE.SphereGeometry(.7, 14, 10), 0, r + .4, 0, 1, 1, 1, 0, 0, 0, 0xffd23f]); add(g, merge(gores), mat(0xffffff, { vertexColors: true, roughness: .55 }), x, 0, z).castShadow = true; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, w = add(g, new THREE.BoxGeometry(1.1, .5, .1), win, x + Math.cos(a) * r * .87, r * .45, z + Math.sin(a) * r * .87); w.rotation.y = -a + Math.PI / 2; w.rotation.x = -.45; } obs.push([...local(g, x, z), r + .3]); }
  const tube = add(g, new THREE.CylinderGeometry(1.4, 1.4, 14, 16), hab, 32, 1.4, 12); tube.rotation.z = Math.PI / 2; tube.rotation.y = .95;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(16, 5.6), new THREE.MeshBasicMaterial({ map: signTex([['MOON BASE', 120, .33, '#ffffff'], ['ROCKET HOME TO THE PLAYA', 66, .68, '#ffd23f']], '#fff', '#0d1a33', '#ff6a1a'), side: THREE.DoubleSide, fog: false }));
  const toLanding = Math.atan2(-BASE.x, -BASE.z); s.position.set(Math.sin(toLanding) * 26, 7.5, Math.cos(toLanding) * 26); s.rotation.y = toLanding; g.add(s);
  for (const o of [-6.5, 6.5]) { add(g, new THREE.BoxGeometry(.5, 5, .5), steel, s.position.x + Math.cos(toLanding) * o, 2.5, s.position.z - Math.sin(toLanding) * o); obs.push([...local(g, s.position.x + Math.cos(toLanding) * o, s.position.z - Math.sin(toLanding) * o), .5]); }
  // searchlights sweeping the sky, so the base can be found from the horizon
  const beams = []; for (const [x, z] of [[-14, -14], [14, -14], [0, 18]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(9, .7, 240, 36, 10, true), softBeam(new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, 240)); b.geometry.translate(0, 120, 0); const h = new THREE.Group(); h.position.set(x, .5, z); h.add(b); g.add(h); beams.push(h); add(g, new THREE.CylinderGeometry(.8, 1, 1, 16), steel, x, .9, z); }
  return { g, beacon, beacon2, beams, cage };
}
// crystals that glow in candy colours along the crater rims, great spires beyond the walkable edge, and round lanterns that lead the eye
// from the landing to the note and on to the rocket base. Nothing here is solid.
function storybook() {
  const r = rng(909), gem = merge([[new THREE.CylinderGeometry(.16, .34, 1.5, 6), 0, .75, 0], [new THREE.ConeGeometry(.16, .34, 6), 0, 1.67, 0], [new THREE.CylinderGeometry(.1, .22, .9, 6), .36, .42, .1, 1, 1, 1, 0, 0, -.42], [new THREE.ConeGeometry(.1, .22, 6), .565, .92, .1, 1, 1, 1, 0, 0, -.42], [new THREE.CylinderGeometry(.09, .2, .7, 6), -.3, .32, -.14, 1, 1, 1, .2, 0, .5], [new THREE.ConeGeometry(.09, .2, 6), -.5, .69, -.06, 1, 1, 1, .2, 0, .5]]);
  const pal = ['#ff6fae', '#7ae8ff', '#b48cff', '#ffd36a', '#7dffc4'].map(c => new THREE.Color(c)), o = new THREE.Object3D(), spots = [];
  for (const c of CRATERS) { if (c.r < 9 || Math.hypot(c.x, c.z) > 700) continue; const n = 2 + r() * 4 | 0, a0 = r() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i * .16 + r() * .1, d = c.r * (.93 + r() * .2), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (siteFlat(x, z) < .5) continue; spots.push([x, z, .7 + r() * 1.3, spots.length % 7 < 4 ? c.x * 7 | 0 : i]); } }
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 690 + r() * 190; spots.push([Math.cos(a) * d, Math.sin(a) * d, 9 + r() * 20, i]); }
  const gems = pal.map(c => new THREE.InstancedMesh(gem, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .75, roughness: .25, flatShading: true }), spots.length)), n = pal.map(() => 0);
  for (const [x, z, s, k] of spots) { const g = (k % 5 + 5) % 5; o.position.set(x, heightAt(x, z) - .1 * s, z); o.rotation.set((r() - .5) * .3, r() * TAU, (r() - .5) * .3); o.scale.setScalar(s); o.updateMatrix(); gems[g].setMatrixAt(n[g]++, o.matrix); }
  gems.forEach((g, i) => { g.count = n[i]; g.frustumCulled = false; moon.add(g); });
  // the lantern path
  const way = []; const line = (a, b, st) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d; for (let s = 14; s < d - 20; s += st) { const k = way.length % 2 ? 3.4 : -3.4, wob = Math.sin(s * .04) * 5; way.push([a[0] + (b[0] - a[0]) * s / d + nx * (k + wob), a[1] + (b[1] - a[1]) * s / d + nz * (k + wob)]); } };
  line([0, 4], [BILL.x, BILL.z], 9); line([BILL.x, BILL.z], [BASE.x, BASE.z], 13);
  const post = new THREE.InstancedMesh(merge([[new THREE.CylinderGeometry(.05, .09, .9, 7), 0, .45, 0], [new THREE.CylinderGeometry(.16, .2, .1, 9), 0, .92, 0]]), mat(0x6a5a9a), way.length), bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(.27, 12, 9), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45a, emissiveIntensity: 1.7 }), way.length);
  const pool = new THREE.InstancedMesh(new THREE.CircleGeometry(2.6, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: DOT, color: 0xffa860, transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, fog: false }), way.length);
  way.forEach(([x, z], i) => { o.position.set(x, heightAt(x, z), z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); post.setMatrixAt(i, o.matrix); o.position.y += 1.2; o.updateMatrix(); bulb.setMatrixAt(i, o.matrix); o.position.y -= 1.1; o.updateMatrix(); pool.setMatrixAt(i, o.matrix); });
  for (const m of [post, bulb, pool]) { m.frustumCulled = false; moon.add(m); }
}
function* buildMoon() {
  moon = new THREE.Scene(); moon.fog = new THREE.Fog(0x000000, 6000, 9000); moon.background = new THREE.Color(0x000004); moon.environment = env; moon.environmentIntensity = .35;
  const r = rng(4242);
  for (let i = 0; i < 90; i++) { const x = (r() - .5) * 1300, z = (r() - .5) * 1300, cr = 4 + Math.pow(r(), 2.4) * 70; CRATERS.push({ x, z, r: cr, d: cr * (.16 + r() * .1) }); }
  const S = GS, N = 300, geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2); const near = v => { const u = v / S * 2; return S / 2 * (.34 * u + .66 * u * u * u); }; // small squares near the landing, big ones at the horizon
  const p = geo.attributes.position, uvs = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { if (i % 6000 === 0) yield; const x = near(p.getX(i)), z = near(p.getZ(i)); p.setXYZ(i, x, heightAt(x, z), z); uvs.setXY(i, x / S + .5, .5 - z / S); }
  geo.computeVertexNormals();
  const gm = moonGround(); yield;
  const ground = new THREE.Mesh(geo, gm); ground.receiveShadow = true; moon.add(ground);
  yield; // boulders
  const rocks = [1, 2, 3].map(k => new THREE.InstancedMesh(lump(1, 3, k * 7, .17), new THREE.MeshStandardMaterial({ roughness: .95 }), 140)), rc = [0, 0, 0], tint = ['#d9c8ee', '#ffdcc8', '#b9b4e6', '#f2cfe2'].map(c => new THREE.Color(c)), o3 = new THREE.Object3D();
  for (let i = 0; i < 140; i++) { const x = (r() - .5) * 1100, z = (r() - .5) * 1100; if (siteFlat(x, z) < .9) continue; const s = .4 + Math.pow(r(), 3) * 4.5; o3.position.set(x, heightAt(x, z) + s * .3, z); o3.scale.set(s * (1 + r() * .5), s * (.6 + r() * .5), s * (1 + r() * .5)); o3.rotation.set(r() * 3, r() * 3, r() * 3); o3.updateMatrix(); const k = i % 3; rocks[k].setMatrixAt(rc[k], o3.matrix); rocks[k].setColorAt(rc[k]++, tint[i % 4]); if (s > 1.2) obs.push([x, z, s * 1.1]); }
  rocks.forEach((b, k) => { b.count = rc[k]; b.castShadow = b.receiveShadow = true; b.frustumCulled = false; moon.add(b); });
  storybook();
  yield; // sky: stars, the Earth, a nebula, the Moon's own rings arching overhead, the sun
  R.mStars = starfield(7000, 7000, 11); moon.add(R.mStars);
  R.mSky = new THREE.Group(); moon.add(R.mSky); R.mSky.add(skyDome(6800, 1.1), bigStars(6900, 21));
  const earth = add(R.mSky, new THREE.SphereGeometry(1050, 80, 40), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: .8, emissive: 0xffffff, emissiveMap: earthTex(), emissiveIntensity: .16 }), 4250, 1420, -4700); earth.rotation.set(.25, 2.2, .2);
  earth.add(atmosphere(1125, 0x7cc4ff, 2.6, 1.6)); R.earthM = earth;
  for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(60 + i, i % 2 ? '255,80,170' : '120,90,255', '70,220,255'), transparent: true, opacity: .34, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.position.set(-4200 + i * 500, 1800 + Math.sin(i) * 700, 4600 - i * 300); sp.scale.setScalar(2600 + r() * 1200); R.mSky.add(sp); }
  const rg2 = rings(MR * 1.45, MR * 2.5, .95); rg2.position.set(0, -MR, 0); rg2.rotation.set(-Math.PI / 2 + 1.0, .35, 0); moon.add(rg2); R.mRings = rg2;
  R.sunDir = new THREE.Vector3(-.55, .42, .5).normalize();
  const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: 0xfff2d8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sunSp.scale.setScalar(900); R.mSky.add(sunSp); sunSp.position.copy(R.sunDir).multiplyScalar(6500);
  const sun = new THREE.DirectionalLight(0xffe6c4, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 600 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; moon.add(sun, sun.target); R.mSun = sun;
  moon.add(new THREE.HemisphereLight(0x8a7cff, 0x7a3a78, .62));
  // the saucer that brought Phoenix, hovering over the landing spot
  saucer2 = buildSaucer(); saucer2.position.set(0, 15, 0); moon.add(saucer2);
  yield; R.bill = yield* buildBill(moon); yield; R.base = buildBase(moon); yield;
  // a little rover and a flag by the landing, for scale
  const rover = new THREE.Group(); rover.position.set(-14, heightAt(-14, 9), 9); rover.rotation.y = .6; moon.add(rover);
  add(rover, new THREE.BoxGeometry(3.2, .5, 2), mat(0xd8d8d2, { metalness: .4, roughness: .5 }), 0, 1, 0); for (const [x, z] of [[-1.2, -1.1], [1.2, -1.1], [-1.2, 1.1], [1.2, 1.1]]) add(rover, new THREE.CylinderGeometry(.5, .5, .4, 16), mat(0x2a2a2e), x, .5, z).rotation.x = Math.PI / 2;
  add(rover, new THREE.CylinderGeometry(.04, .04, 2, 6), mat(0x999999), .9, 2, .4); add(rover, new THREE.CircleGeometry(.55, 20), mat(0xdddddd, { side: THREE.DoubleSide }), .9, 3, .4).rotation.x = -1; obs.push([-14, 9, 2]);
  const flag = new THREE.Group(); flag.position.set(9, heightAt(9, -7), -7); moon.add(flag); add(flag, new THREE.CylinderGeometry(.06, .06, 4.5, 8), mat(0xdddddd, { metalness: .6 }), 0, 2.25, 0);
  add(flag, new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshStandardMaterial({ map: canvasTex(260, 160, (c, w, h) => { c.fillStyle = '#ff6a1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = '900 34px system-ui'; c.textAlign = 'center'; c.fillText('PHOENIX', w / 2, 70); c.font = '700 26px system-ui'; c.fillText('WAS HERE', w / 2, 112); }), side: THREE.DoubleSide }), 1.35, 3.6, 0);
  obs.push([9, -7, .4]);
  // moon dust: little grey puffs from Phoenix's feet
  R.puffs = []; const pm = new THREE.SpriteMaterial({ map: DOT, color: 0xf0dcea, transparent: true, opacity: 0, depthWrite: false, fog: false });
  for (let i = 0; i < 48; i++) { const s = new THREE.Sprite(pm.clone()); s.visible = false; moon.add(s); R.puffs.push({ s, life: 0, v: new THREE.Vector3() }); }
}
function puff(x, y, z, n, spread = 1) {
  for (let k = 0; k < n; k++) { const p = R.puffs.find(q => q.life <= 0); if (!p) return; p.life = 1.2 + Math.random() * .8; p.s.visible = true; p.s.position.set(x + (Math.random() - .5) * spread, y + .2, z + (Math.random() - .5) * spread); p.v.set((Math.random() - .5) * 2.4, .6 + Math.random() * 1.2, (Math.random() - .5) * 2.4); p.s.scale.setScalar(.5); }
}
function updatePuffs(dt) { for (const p of R.puffs) { if (p.life <= 0) continue; p.life -= dt; p.v.y -= G_MOON * .25 * dt; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(.5 + (2 - p.life) * 1.1); p.s.material.opacity = clamp(p.life, 0, 1) * .45; if (p.life <= 0) p.s.visible = false; } }

// ================= space (the flight there and back) =================
function* buildSpace() {
  space = new THREE.Scene(); space.fog = new THREE.Fog(0x000000, 8000, 9000); space.background = new THREE.Color(0x01010a); space.environment = env; space.environmentIntensity = .5;
  R.sStars = starfield(9000, 7000, 3); R.sStars.add(skyDome(6800, 1.1), bigStars(6900, 22)); space.add(R.sStars);
  const sun = new THREE.DirectionalLight(0xfff2e0, 3); sun.position.set(-1, .6, .4); space.add(sun); space.add(new THREE.AmbientLight(0x6070a0, .35));
  // the Earth we leave, below the start
  earthTex(); yield;
  const earth = add(space, new THREE.SphereGeometry(1400, 96, 48), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: .85, emissive: 0xffffff, emissiveMap: earthTex(), emissiveIntensity: .1 }), 0, -1480, 300); earth.rotation.z = .3;
  earth.add(atmosphere(1440, 0x6fb6ff, 2.6, 1.7)); R.sEarth = earth;
  yield; // the Dusty Nebula: soft clouds the saucer flies through
  const r = rng(808), pal = [['255,80,170', '120,90,255'], ['70,220,255', '150,80,255'], ['255,150,60', '255,70,120'], ['120,255,190', '60,140,255']];
  R.clouds = [];
  for (let i = 0; i < 46; i++) { if (i % 6 === 0) yield; const z = -700 - r() * 1500, a = r() * TAU, d = 30 + Math.pow(r(), .6) * 420, pc = pal[i % pal.length];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(100 + i % 14, pc[0], pc[1]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.userData.o = .07 + r() * .08;
    sp.position.set(Math.cos(a) * d, 230 + Math.sin(a) * d * .7, z); sp.scale.setScalar(260 + r() * 520); sp.material.rotation = r() * TAU; space.add(sp); R.clouds.push(sp); }
  yield; // two black holes either side of the route
  R.holes = [blackHole(150, .35, 0xff9a40), blackHole(110, -.5, 0x9b6bff)];
  R.holes[0].position.set(-260, 260, -2520); R.holes[1].position.set(250, 210, -2950); space.add(...R.holes);
  yield; // the Moon, with rings
  const ctex = craterTex(12); yield;
  const mn = add(space, new THREE.SphereGeometry(320, 96, 48), new THREE.MeshStandardMaterial({ map: ctex, roughness: 1 }), 0, -110, -4380); R.sMoon = mn; mn.add(atmosphere(334, 0xc89cff, 3, 1.1));
  const rg = rings(470, 820, 1); rg.position.copy(mn.position); rg.rotation.set(-Math.PI / 2 + .42, .2, 0); space.add(rg);
  // the saucer (Phoenix rides in the dome) and the rocket for the way home
  saucer = buildSaucer(); saucer.userData.beam.visible = false; space.add(saucer);
  rocket2 = buildRocket(); rocket2.visible = false; space.add(rocket2);
  path = new THREE.CatmullRomCurve3([[0, 30, 0], [0, 150, -350], [30, 240, -850], [-40, 250, -1400], [40, 240, -1950], [0, 240, -2500], [-20, 230, -2950], [120, 260, -3500], [330, 190, -4000], [180, 260, -4300], [0, 232, -4380]].map(a => new THREE.Vector3(...a)), false, 'catmullrom', .5);
  R.pathLen = path.getLength();
}

// a cloud the camera flies into fades away instead of filling the screen with white
function fadeClouds() { const c = X.camera.position; for (const sp of R.clouds) { const d = sp.position.distanceTo(c), k = sp.scale.x; sp.material.opacity = sp.userData.o * smooth(k * .12, k * .55, d); } }
// while Phoenix floats up the beam: shaders compiled and textures sent to the GPU, a few at a time, so the flight starts smooth
let warm = null;
function prewarm() {
  const r = X.renderer;
  if (!warm) { warm = []; const seen = new Set(); for (const sc of [space, moon]) sc.traverse(o => { const ms = o.material ? [].concat(o.material) : []; for (const m of ms) for (const k of ['map', 'emissiveMap']) { const t = m[k]; if (t && !seen.has(t)) { seen.add(t); warm.push(() => r.initTexture(t)); } } });
    for (const sc of [space, moon]) { const reps = [], mats = new Set(); sc.traverse(o => { if (!(o.isMesh || o.isPoints || o.isSprite)) return; const k = [].concat(o.material).map(m => m.uuid).join(); if (mats.has(k)) return; mats.add(k); reps.push(o); });
      for (let i = 0; i < reps.length; i += 3) { const part = reps.slice(i, i + 3); warm.push(() => compileFor(sc, part)); }
      warm.push(() => compileFor(sc, null)); }
    warm.push(() => warmRender(space), () => warmRender(moon)); }
  for (let i = 0; i < 2 && warm.length; i++) try { warm.shift()(); } catch (_) { }
}
// one real, tiny, unculled render of a scene: shadow shaders compiled and every mesh sent to the GPU before the trip
let warmRT = null;
function warmRender(sc) {
  const r = X.renderer, g = X.player && X.player.g, home = g && g.parent, prev = r.getRenderTarget(), fc = [];
  warmRT = warmRT || new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType });
  sc.traverse(o => { if (o.frustumCulled) { fc.push(o); o.frustumCulled = false; } });
  const withMe = g && !S.on; if (withMe) sc.add(g);
  try { r.setRenderTarget(warmRT); r.render(sc, X.camera); }
  finally { for (const o of fc) o.frustumCulled = true; if (withMe && home) home.add(g); r.setRenderTarget(prev); }
}
// compile shaders exactly as they will be drawn: into the bloom buffer (linear colour, not the screen's). A few materials at a time
// (everything else hidden for that moment), and last Phoenix's own, in the light of each scene.
function compileFor(sc, part) {
  const r = X.renderer, g = X.player && X.player.g, home = g && g.parent, prev = r.getRenderTarget(), hid = [];
  ensureComposer(); r.setRenderTarget(comp.readBuffer);
  sc.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && !(part && part.includes(o))) { o.visible = false; hid.push(o); } });
  const withMe = !part && g && !S.on; if (withMe) sc.add(g);
  try { const p = r.compileAsync ? r.compileAsync(sc, X.camera) : r.compile(sc, X.camera); if (p && p.catch) p.catch(() => { }); }
  finally { for (const o of hid) o.visible = true; if (withMe && home) home.add(g); r.setRenderTarget(prev); }
}

// ================= flight cameras =================
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _fw = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _sd = new THREE.Vector3();
function poseFlight(obj, u, roll, dir = 1) {
  const p = path.getPointAt(u), q = path.getPointAt(clamp(u + .002 * dir, 0, 1));
  obj.position.copy(p); _fw.subVectors(q, p).normalize(); obj.lookAt(_a.copy(p).add(_fw)); obj.rotateZ(roll || 0);
  return p;
}
function flightCam(s, p, home) {
  const cam = X.camera; _sd.crossVectors(_fw, _up).normalize();
  // blend between the shots by time, so there are no cuts
  const shots = home ? [
    [0, () => _a.copy(p).addScaledVector(_fw, -26).addScaledVector(_up, 7), () => _b.copy(p).addScaledVector(_fw, 40)],
    [3.2, () => _a.copy(p).addScaledVector(_sd, 30).addScaledVector(_fw, -10).addScaledVector(_up, 4), () => _b.copy(p)],
    [5.4, () => _a.copy(p).addScaledVector(_fw, -18).addScaledVector(_up, 10), () => _b.copy(p).addScaledVector(_fw, 60).addScaledVector(_up, -30)],
  ] : [
    [0, () => _a.copy(p).addScaledVector(_fw, -20).addScaledVector(_up, 16).addScaledVector(_sd, 10), () => _b.copy(p).addScaledVector(_up, -30).addScaledVector(_fw, 30)],
    [3.4, () => _a.copy(p).addScaledVector(_fw, -17).addScaledVector(_up, 4.5), () => _b.copy(p).addScaledVector(_fw, 30)],
    [8.2, () => _a.copy(p).addScaledVector(_fw, -42).addScaledVector(_up, 16).addScaledVector(_sd, 22), () => _b.copy(p).addScaledVector(_fw, 50)],
    [11.2, () => _a.copy(p).addScaledVector(_fw, 26).addScaledVector(_up, 7).addScaledVector(_sd, -12), () => _b.copy(p).addScaledVector(_fw, -60).addScaledVector(_up, 10)], // looking back: the black holes behind
    [13.8, () => _a.copy(p).addScaledVector(_fw, -30).addScaledVector(_up, 9).addScaledVector(_sd, 8), () => _b.copy(p).addScaledVector(_fw, 90).addScaledVector(_up, -25)], // and ahead: the Moon
    [15.3, () => _a.copy(p).addScaledVector(_up, 22).addScaledVector(_fw, -14), () => _b.copy(p).addScaledVector(_up, -8)],
  ];
  let i = 0; while (i + 1 < shots.length && s >= shots[i + 1][0]) i++;
  const A = shots[i], B = shots[Math.min(i + 1, shots.length - 1)];
  const k = i + 1 < shots.length ? smooth(B[0] - 1.4, B[0], s) : 0;
  const ca = A[1]().clone(), la = A[2]().clone(); const cb = B[1]().clone(), lb = B[2]().clone();
  cam.position.lerpVectors(ca, cb, k); _c.lerpVectors(la, lb, k); cam.up.set(0, 1, 0); cam.lookAt(_c);
}

// ================= HUD and captions =================
function ui() {
  if (el) return el;
  const st = document.createElement('style');
  st.textContent = `body.moonTrip #tl .quest,body.moonTrip #mm,body.moonTrip #gps,body.moonTrip #speedo,body.moonTrip #wantedbox,body.moonTrip #water,body.moonTrip #gpsPanel{display:none!important}
  #moonFade{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:14}
  #moonCap{position:fixed;left:24px;right:24px;bottom:15vh;text-align:center;font:600 clamp(20px,3vw,38px)/1.2 var(--body,system-ui);color:#f2fbff;text-shadow:0 2px 14px rgba(0,0,0,.8);opacity:0;transition:opacity .5s;z-index:14;pointer-events:none}
  #moonCap.in{opacity:1}
  #moonQuest{display:none}body.moonTrip #moonQuest{display:block}
  #moonQuest .way{display:flex;align-items:center;gap:8px}#moonQuest .arrow{display:inline-block;width:18px;height:18px;transition:transform .15s}`;
  document.head.appendChild(st);
  const f = document.createElement('div'); f.id = 'moonFade'; document.body.appendChild(f);
  const c = document.createElement('div'); c.id = 'moonCap'; document.body.appendChild(c);
  const q = document.createElement('div'); q.className = 'quest'; q.id = 'moonQuest'; q.innerHTML = '<div class="label">The Moon</div><h3 id="mqT"></h3><p id="mqP"></p><div class="way" id="mqW"></div>';
  const tl = $('#tl'); if (tl) tl.appendChild(q);
  return el = { f, c, q, t: q.querySelector('#mqT'), p: q.querySelector('#mqP'), w: q.querySelector('#mqW') };
}
function caption(text) { if (text === lastCap) return; lastCap = text; el.c.classList.remove('in'); if (!text) return; setTimeout(() => { el.c.textContent = text; el.c.classList.add('in'); }, text ? 120 : 0); }
function fade(v) { el.f.style.opacity = clamp(v, 0, 1); }

// ================= building it all, a slice at a time =================
// game.js calls preload() while Phoenix is near the Landing Site: about 1 s of building and the shader warm-up are spread over many
// frames (a few ms each), so stepping into the beam starts the trip at once. start() finishes whatever is left in one go.
let loading = null, warmed = false;
function* buildAll() {
  DOT = softDot(); R = {}; yield;
  const pm = new THREE.PMREMGenerator(X.renderer), es = new THREE.Scene(); es.background = new THREE.Color(0x3a4a7a);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); lamp.position.set(-3, 4, 2); lamp.scale.setScalar(1.6); es.add(lamp);
  const lo = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 8), new THREE.MeshBasicMaterial({ color: 0x14141c, side: THREE.BackSide })); lo.position.y = -12; es.add(lo);
  env = pm.fromScene(es, .03).texture; pm.dispose(); yield;
  yield* buildSpace(); yield* buildMoon(); built = true;
}
export const ready = () => built && warmed;
export function preload(ctx, budgetMs = 6) {
  if (S.on || (built && warmed)) return; X = X || ctx;
  const t0 = performance.now();
  if (!built) { if (!loading) loading = buildAll(); while (performance.now() - t0 < budgetMs) if (loading.next().done) { loading = null; break; } return; }
  prewarm(); if (warm && !warm.length) warmed = true;
}

// ================= start, and the way home =================
export function start(ctx, at) {
  if (S.on) return false;
  X = ctx; site = at; const P = X.P;
  if (!built) { if (!loading) loading = buildAll(); while (!loading.next().done); loading = null; }
  ui(); X.holster(); P.sitting = P.dancing = false; P.vel.set(0, 0, 0);
  const st = X.state.stats; st.moon = st.moon || { trips: 0, cash: 0, home: 0 }; st.moon.trips++;
  Object.assign(keep, { fov: X.camera.fov, exposure: X.renderer.toneMappingExposure });
  S.on = true; S.ph = 'up'; S.t = 0; S.last = 0; lastCap = ''; M.since = 0; M.hint = false;
  document.body.classList.add('moonTrip'); el.q.style.display = '';
  // a brighter beam for the lift, and Phoenix floats up it
  upBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 26, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xc8ff9a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  upBeam.position.set(site.x, 13, site.z); X.scene.add(upBeam);
  keep.from = P.pos.clone();
  hushWorld(); score(); X.sfx.warp && X.sfx.warp();
  X.toast && X.toast('The beam has you. Hold on, Phoenix: next stop, the Moon.');
  return true;
}
export function away() { return S.on && S.ph !== 'up'; }
// where a save made during the trip puts Phoenix: beside the Landing Site (P.pos is Phoenix's model, so it holds Moon numbers out here)
export function cityXZ() { const f = keep.from, dx = f.x - site.x, dz = f.z - site.z, d = Math.hypot(dx, dz) || 1; return { x: site.x + dx / d * 12, z: site.z + dz / d * 12 }; }
// the Moon has its own small post chain (picture, bloom, tone mapping): the city's chain is tuned for the playa
let comp = null, rp = null, bl = null, cw = 0, ch = 0, cpr = 0; const _sz = new THREE.Vector2();
function ensureComposer() { if (!comp) { comp = new EffectComposer(X.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); rp = new RenderPass(space, X.camera); bl = new UnrealBloomPass(new THREE.Vector2(1, 1), .7, .5, .75); comp.addPass(rp); comp.addPass(bl); comp.addPass(new OutputPass()); } }
export function draw(dt) {
  const r = X.renderer; r.getSize(_sz); const pr = r.getPixelRatio();
  ensureComposer();
  if (_sz.x !== cw || _sz.y !== ch || pr !== cpr) { cw = _sz.x; ch = _sz.y; cpr = pr; comp.setPixelRatio(pr); comp.setSize(cw, ch); }
  const onMoon = S.ph === 'moon' || S.ph === 'lift'; rp.scene = onMoon ? moon : space;
  bl.strength = onMoon ? .45 : .55; bl.threshold = onMoon ? 1.1 : .85; bl.radius = onMoon ? .4 : .5;
  comp.render(dt);
}

function toSpace(home) {
  const g = X.player.g;
  if (!home) { saucer.add(g); g.position.copy(saucer.userData.seat); g.rotation.set(0, 0, 0); g.visible = true; saucer.visible = true; rocket2.visible = false; }
  else { g.visible = false; saucer.visible = false; rocket2.visible = true; rocket2.userData.flame.visible = true; }
  X.camera.fov = 62; X.camera.updateProjectionMatrix(); X.renderer.toneMappingExposure = 1;
}
function toMoon() {
  const g = X.player.g; moon.add(g); g.visible = true; g.scale.setScalar(1); g.rotation.set(0, 0, 0);
  M.pos.set(0, heightAt(0, 4), 4); M.vel.set(0, 0, 0); M.vy = 0; M.ground = true; M.heading = Math.atan2(BILL.x, BILL.z);
  X.setLook(M.heading + Math.PI, .18);
  X.renderer.toneMappingExposure = 1; X.camera.fov = 60; X.camera.updateProjectionMatrix();
  R.base.cage.visible = true; R.bill.pile.visible = !X.state.stats.moon.cash; R.bill.stacks.visible = !X.state.stats.moon.cash;
  rocket.position.y = .5; rocket.userData.flame.visible = false; rocket.visible = true;
  drone = moonDrone();
}

export function update(dt) {
  // flights run on the wall clock (a slow frame must not stretch the 20 s); walking uses the game's capped dt
  const now = performance.now(), rdt = Math.min(.25, S.last ? (now - S.last) / 1000 : dt); S.last = now;
  S.t += S.ph === 'moon' ? dt : rdt; const t = S.t; dt = S.ph === 'moon' ? dt : rdt;
  if (S.ph === 'up') return updateUp(dt, t);
  if (S.ph === 'go') return updateGo(dt, t);
  if (S.ph === 'moon') return updateMoon(dt);
  if (S.ph === 'lift') return updateLift(dt, t);
  if (S.ph === 'home') return updateHome(dt, t);
}
function updateUp(dt, t) {
  X.world(dt); prewarm(); const g = X.player.g, k = ease(clamp((t - .4) / (UP_T - .6), 0, 1)), P = keep.from;
  g.position.set(lerp(P.x, site.x, k * .8), P.y + k * 23, lerp(P.z, site.z, k * .8)); g.rotation.set(0, t * 2.2, 0); g.visible = true;
  X.play(X.player, 'Jump_Idle', .3); X.player.mixer.update(dt);
  upBeam.material.opacity = Math.min(.4, t * .5) * (.6 + .4 * SAFE.wave(t, 2));
  if (Math.random() < dt * 40) X.emitSpark(g.position.x + (Math.random() - .5) * 4, g.position.y + Math.random() * 2, g.position.z + (Math.random() - .5) * 4, X.color(0x9dff3a), 3, 1);
  const cam = X.camera, a = Math.atan2(P.x - site.x, P.z - site.z) + .5;
  cam.position.set(site.x + Math.sin(a) * 22, 2.5 + k * 6, site.z + Math.cos(a) * 22); cam.lookAt(g.position.x, g.position.y + 1 + k * 4, g.position.z);
  caption('Beamed up!'); fade(smooth(UP_T - .5, UP_T, t));
  if (t >= UP_T) { X.scene.remove(upBeam); upBeam.geometry.dispose(); upBeam.material.dispose(); upBeam = null; S.ph = 'go'; S.t = 0; toSpace(false); }
}
function updateGo(dt, t) {
  const u = clamp(ease(clamp(t / GO_T, 0, 1)) * .55 + clamp(t / GO_T, 0, 1) * .45, 0, 1);
  const roll = Math.sin(t * .9) * .12 + (t > 8.6 && t < 13 ? Math.sin(t * 3.1) * .35 : 0);
  const p = poseFlight(saucer, u, roll);
  saucer.userData.lights.forEach((l, i) => l.material.emissiveIntensity = 1 + 3 * SAFE.wave(t, 1.2, -i * .7));
  const g = X.player.g; X.play(X.player, t > 8.4 && t < 12.8 ? 'Jump_Idle' : 'Cheer', .3); X.player.mixer.update(dt);
  flightCam(t, p, false);
  if (t > 8.6 && t < 13) { const s = .25 * Math.sin((t - 8.6) / 4.4 * Math.PI); X.camera.rotateZ(Math.sin(t * 17) * .01 * s * 4); }
  for (const h of R.holes) { h.userData.u.t.value = t; h.userData.lens.quaternion.copy(X.camera.quaternion); }
  R.sStars.position.copy(X.camera.position); fadeClouds();
  caption(t < 3.6 ? 'Leaving the Dusty City…' : t < 8.4 ? 'Through the Dusty Nebula' : t < 13.2 ? 'Two black holes! Hold on tight, Phoenix.' : 'The Moon. It has rings now.');
  fade(Math.max(1 - smooth(0, .6, t), smooth(GO_T - .7, GO_T, t)));
  if (t >= GO_T) { S.ph = 'moon'; S.t = 0; caption(''); toMoon(); X.toast && X.toast('Welcome to the Moon! Low gravity: Space jumps really high. Find the rocket base to fly home.'); }
}

// ================= walking on the Moon =================
const _m = new THREE.Vector3();
function updateMoon(dt) {
  M.since += dt; const k = X.keys, P = X.P, g = X.player.g, T = X.touch || { jx: 0, jy: 0 };
  const fwd = k.KeyW || k.ArrowUp, back = k.KeyS || k.ArrowDown, left = k.KeyA || k.ArrowLeft, right = k.KeyD || k.ArrowRight, run = k.ShiftLeft || k.ShiftRight || T.run;
  const L = X.look(), yaw = L.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let ix = 0, iz = 0; if (fwd) { ix += fx; iz += fz; } if (back) { ix -= fx; iz -= fz; } if (right) { ix += rx; iz += rz; } if (left) { ix -= rx; iz -= rz; }
  ix += fx * -(T.jy || 0) + rx * (T.jx || 0); iz += fz * -(T.jy || 0) + rz * (T.jx || 0);
  const len = Math.hypot(ix, iz), sp = (run ? 12.5 : 6.5) * Math.min(1, len), air = !M.ground;
  const tvx = len > .05 ? ix / len * sp : 0, tvz = len > .05 ? iz / len * sp : 0;
  M.vel.x = lerp(M.vel.x, tvx, Math.min(1, dt * (air ? 2.5 : 9))); M.vel.z = lerp(M.vel.z, tvz, Math.min(1, dt * (air ? 2.5 : 9)));
  M.pos.x += M.vel.x * dt; M.pos.z += M.vel.z * dt;
  for (const o of obs) { const dx = M.pos.x - o[0], dz = M.pos.z - o[1], rr = o[2] + .45; if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue; const d = Math.hypot(dx, dz); if (d < rr) { M.pos.x = o[0] + dx / (d || 1) * rr; M.pos.z = o[1] + dz / (d || 1) * rr; } }
  const far = Math.hypot(M.pos.x, M.pos.z); if (far > EDGE) { M.pos.x *= EDGE / far; M.pos.z *= EDGE / far; if (!M.edgeT || performance.now() - M.edgeT > 6000) { M.edgeT = performance.now(); X.toast && X.toast('The Moon keeps curving away out here. The rocket base is back the other way.'); } }
  if ((k.Space || T.jump || X.jumpLatch()) && M.ground) { if (T.jump) T.jump = false; M.vy = JUMP; M.ground = false; X.oneShot(X.player, 'Jump_Full_Short', .6); puff(M.pos.x, M.pos.y, M.pos.z, 5); }
  const gh = heightAt(M.pos.x, M.pos.z); M.vy -= G_MOON * dt; M.pos.y += M.vy * dt;
  if (M.pos.y <= gh) { if (!M.ground && M.vy < -3) { puff(M.pos.x, gh, M.pos.z, 8, 1.6); X.sfx.step && X.sfx.step(); } M.pos.y = gh; M.vy = 0; M.ground = true; }
  else if (M.pos.y > gh + .3) M.ground = false;
  const spd = Math.hypot(M.vel.x, M.vel.z); if (spd > .3) M.heading = lerpAng(M.heading, Math.atan2(M.vel.x, M.vel.z), Math.min(1, dt * 9));
  g.position.copy(M.pos); g.rotation.set(0, M.heading, 0);
  if (M.ground) { X.animPerson(X.player, 'walk', dt, spd); M.step -= dt * spd; if (spd > 1 && M.step <= 0) { M.step = 2.2; puff(M.pos.x, M.pos.y, M.pos.z, 1, .4); } }
  else { if (X.player.lock > 0) { X.player.lock -= dt; } else X.play(X.player, 'Jump_Idle', .25); X.player.mixer.update(dt); }
  updatePuffs(dt);
  // camera: the game's mouse look, a bit further out on the Moon
  const dd = clamp(L.dist, 5, 16) + 1.5, ux = Math.sin(yaw) * Math.cos(L.pitch), uz = Math.cos(yaw) * Math.cos(L.pitch), uy = Math.sin(L.pitch), ty = M.pos.y + 1.6;
  _m.set(M.pos.x + ux * dd, ty + uy * dd, M.pos.z + uz * dd); _m.y = Math.max(_m.y, heightAt(_m.x, _m.z) + .6);
  X.camera.position.lerp(_m, Math.min(1, dt * 10)); X.camera.lookAt(M.pos.x, ty, M.pos.z);
  // the sky follows the camera, the sun's shadow follows Phoenix
  R.mStars.position.copy(X.camera.position); R.mSky.position.copy(X.camera.position);
  R.mSun.position.copy(M.pos).addScaledVector(R.sunDir, 300); R.mSun.target.position.copy(M.pos);
  // the base, the note
  const t = performance.now() * .001, B = R.base; B.beacon.material.emissiveIntensity = .3 + 3.7 * SAFE.pulse(t, .64); B.beacon2.material.emissiveIntensity = .3 + 3.7 * SAFE.pulse(t + .37, .64);
  B.beams.forEach((b, i) => { b.rotation.set(.32 * Math.sin(t * .5 + i * 2.1), 0, .32 * Math.cos(t * .37 + i)); });
  const Bl = R.bill; Bl.dollar.rotation.y = t * 1.4; Bl.dollar.position.y = 4.6 + Math.sin(t * 2) * .3;
  saucer2.rotation.y = t * .4; saucer2.position.y = 15 + Math.sin(t * .8) * .6; saucer2.userData.lights.forEach((l, i) => l.material.emissiveIntensity = 1 + 3 * SAFE.wave(t, .95, -i * .7)); saucer2.userData.beam.material.opacity = .12 + .05 * Math.sin(t * 3);
  // $10,000 under the note, once a week
  const st = X.state.stats.moon, dB = Math.hypot(M.pos.x - BILL.x, M.pos.z - BILL.z);
  if (!st.cash && dB < 6 && M.pos.y < heightAt(BILL.x, BILL.z) + 2) collect();
  if (R.rain) updateRain(dt);
  fade(1 - smooth(0, .9, M.since));
  M.hudT = (M.hudT || 0) - dt; if (M.hudT <= 0) { M.hudT = .1; hud(dB); }
}
function lerpAng(a, b, t) { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * t; }
function collect() {
  const st = X.state.stats.moon; st.cash = 1; X.earn(PRIZE, 'the Moon money');
  X.stuntText('$10,000!', 'In Phoenix we trust. Fly home rich.'); R.bill.stacks.visible = false;
  for (let i = 0; i < 6; i++) setTimeout(() => X.sfx.tone && X.sfx.tone(520 + i * 120, .3, 'triangle', .12), i * 90);
  // a shower of bills
  if (!R.rain) { R.rain = []; const tex = canvasTex(64, 32, (c, w, h) => { c.fillStyle = '#8fc27a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2d5a32'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#2d5a32'; c.font = '900 18px Georgia'; c.textAlign = 'center'; c.fillText('$', w / 2, 23); });
    const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, fog: false }); for (let i = 0; i < 90; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(.8, .4), m); moon.add(q); R.rain.push({ q, v: new THREE.Vector3(), s: Math.random() * 10, life: 0 }); } }
  const y0 = heightAt(BILL.x, BILL.z); for (const b of R.rain) { b.life = 5 + Math.random() * 3; b.q.visible = true; b.q.position.set(BILL.x + (Math.random() - .5) * 30, y0 + 14 + Math.random() * 12, BILL.z + (Math.random() - .5) * 12); b.v.set((Math.random() - .5) * 1.5, -1.2 - Math.random(), (Math.random() - .5) * 1.5); }
  X.saveGame();
}
function updateRain(dt) { let any = false; for (const b of R.rain) { if (b.life <= 0) continue; any = true; b.life -= dt; b.s += dt * 3; b.q.position.addScaledVector(b.v, dt); b.q.position.x += Math.sin(b.s) * dt * 1.5; b.q.rotation.set(Math.sin(b.s) * 1.2, b.s, Math.cos(b.s * .7)); const gh = heightAt(b.q.position.x, b.q.position.z) + .05; if (b.q.position.y < gh) { b.q.position.y = gh; b.v.set(0, 0, 0); b.q.rotation.set(-Math.PI / 2, b.s, 0); } if (b.life <= 0) b.q.visible = false; } if (!any) R.rainDone = true; }
function hud(dB) {
  const st = X.state.stats.moon, dR = Math.hypot(M.pos.x - DOOR.x, M.pos.z - DOOR.z);
  el.t.textContent = st.cash ? 'Find the rocket base' : 'Explore the Moon';
  el.p.innerHTML = st.cash ? 'You are $10,000 richer. The rocket base flies you home to the playa: look for the blinking red light and the searchlights on the horizon.' : 'A giant $10,000 note stands on towers of gold. Something waits under it. Then find the rocket base to fly home.';
  // after a while, point the way
  if (M.since > 40 && !M.hint) { M.hint = true; X.toast && X.toast('Lost? The arrow in the corner points to the rocket base.'); }
  if (M.hint || dR < 160) { const a = Math.atan2(DOOR.x - M.pos.x, DOOR.z - M.pos.z), rel = a - (X.look().yaw + Math.PI); el.w.innerHTML = `<svg class="arrow" viewBox="0 0 20 20" style="transform:rotate(${(-rel) * 180 / Math.PI}deg)"><path d="M10 2 L16 16 L10 12 L4 16 Z" fill="#46f1ff"/></svg><span>Rocket base · ${Math.round(dR)} m</span>`; el.w.hidden = false; }
  else el.w.hidden = true;
  const pr = $('#prompt'); if (pr) { pr.hidden = false;
    const keys = '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>Move<i class="psep"></i><kbd>Shift</kbd>Run<i class="psep"></i><kbd>Space</kbd>Moon jump';
    pr.innerHTML = dR < 5 ? '<kbd>E</kbd>Fly home to the playa<i class="psep"></i>' + keys : dB < 9 && st.cash ? 'IN PHOENIX WE TRUST · the money is yours<i class="psep"></i>' + keys : Math.hypot(M.pos.x, M.pos.z) < 7 ? 'The saucer hums. Your ride home is the rocket base.<i class="psep"></i>' + keys : keys; }
  const wh = $('#where'); if (wh) wh.textContent = dR < 40 ? 'The Moon · Rocket base' : dB < 30 ? 'The Moon · In Phoenix We Trust' : 'The Moon';
}
// returns true when the key was used here; on the Moon the game still handles Escape (pause)
export function key(code) {
  if (S.ph !== 'moon') { if (code === 'Escape' || code === 'Enter' || code === 'Space') skipFlight(); return true; }
  if (code === 'KeyE' && Math.hypot(M.pos.x - DOOR.x, M.pos.z - DOOR.z) < 5 && M.ground) { launch(); return true; }
  return code !== 'Escape' && code !== 'KeyP';
}
// a key during a flight skips to its end (the first trip plays in full: keys are ignored for the first 5 s)
function skipFlight() { if (S.ph === 'go' && (S.t > 5 || X.state.stats.moon.trips > 1)) S.t = Math.max(S.t, GO_T - .7); else if (S.ph === 'home' && S.t > 2) S.t = Math.max(S.t, HOME_T - .7); }

// ================= the rocket home =================
function launch() {
  S.ph = 'lift'; S.t = 0; X.player.g.visible = false; R.base.cage.visible = false; X.sfx.chime && X.sfx.chime(); el.w.hidden = true;
  const pr = $('#prompt'); if (pr) pr.hidden = true; roar();
}
function updateLift(dt, t) {
  const r = rocket, f = r.userData, base = R.base.g.position, h = t < 3 ? 0 : Math.pow(t - 3, 2.2) * 3.2;
  r.position.y = .5 + h; r.rotation.z = t > 3 ? Math.sin(t * 30) * .003 : 0;
  f.flame.visible = t > 2.2; const fl = .8 + Math.random() * .4; f.flame.scale.set(fl, (t > 3 ? 1.4 : .6) * fl, fl);
  if (t > 2) for (let i = 0; i < 3; i++) puff(base.x + (Math.random() - .5) * 12, base.y, base.z + (Math.random() - .5) * 12, 1, 4);
  updatePuffs(dt);
  caption(t < 1 ? '3…' : t < 2 ? '2…' : t < 3 ? '1…' : 'Lift-off! Next stop: the playa.');
  const cam = X.camera, a = Math.atan2(-BASE.x, -BASE.z) + .7, top = r.position.y + 30;
  cam.position.set(base.x + Math.sin(a) * 70, base.y + 8 + Math.min(h * .35, 40), base.z + Math.cos(a) * 70); cam.lookAt(base.x, base.y + Math.min(top, 30 + h * .9), base.z);
  if (t > 3) cam.rotateZ(Math.sin(t * 40) * .004 * clamp(4 - (t - 3), 0, 4) / 4);
  R.mStars.position.copy(cam.position); R.mSky.position.copy(cam.position);
  fade(smooth(LIFT_T - .7, LIFT_T, t));
  if (t >= LIFT_T) { S.ph = 'home'; S.t = 0; toSpace(true); }
}
function updateHome(dt, t) {
  const k = clamp(t / HOME_T, 0, 1), u = 1 - (ease(k) * .5 + k * .5);
  const p = poseFlight(rocket2, u, t * .8, -1); rocket2.rotateX(Math.PI / 2); // the rocket's nose is +Y: point it along the way home
  const f = rocket2.userData; const fl = .8 + Math.random() * .4; f.flame.scale.set(fl, 1.6 * fl, fl);
  flightCam(t, p, true);
  for (const h of R.holes) { h.userData.u.t.value = 20 + t; h.userData.lens.quaternion.copy(X.camera.quaternion); }
  R.sStars.position.copy(X.camera.position); fadeClouds();
  caption(t < 3 ? 'Home through the nebula…' : t < 5.5 ? 'There it is: the Earth!' : 'Coming in hot over the playa!');
  fade(Math.max(1 - smooth(0, .6, t), smooth(HOME_T - .6, HOME_T, t)));
  if (t >= HOME_T) end();
}
function end() {
  const g = X.player.g; X.scene.add(g); g.visible = true; g.scale.setScalar(1); g.rotation.set(0, 0, 0);
  rocket2.visible = false; saucer.visible = true;
  X.camera.fov = keep.fov; X.camera.updateProjectionMatrix(); X.renderer.toneMappingExposure = keep.exposure;
  S.on = false; S.ph = ''; caption(''); fade(0); document.body.classList.remove('moonTrip');
  const wh = $('#where'); if (wh) wh.textContent = '';
  stopDrone(); hush(.6);
  const st = X.state.stats.moon; st.home = (st.home || 0) + 1;
  X.dropHome();
  X.stuntText('Back on the playa!', st.cash ? 'You went to the Moon and came home rich.' : 'You went to the Moon and back. The money is still up there.');
  X.saveGame();
}

// ================= sound =================
function hushWorld() { const a = X.audio, c = a && a.ctx; if (!c) return; const t = c.currentTime; for (const n of [a.music, a.wind, a.crowdG, a.engine && a.engine.g]) if (n && n.gain) n.gain.setTargetAtTime(0, t, .3); }
function hush(sec) {
  if (!bus) return; const a = X.audio, t = a.ctx.currentTime, b = bus, L = nodes; bus = null; nodes = [];
  b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + sec);
  for (const n of L) try { n.stop(t + sec + .05); } catch (_) { }
  setTimeout(() => b.disconnect(), sec * 1000 + 200);
}
function newBus() { const a = X.audio; if (!a || !a.ctx || a.ctx.state !== 'running') return null; if (bus) hush(.2); bus = a.ctx.createGain(); bus.gain.value = .8 * (X.settings.music ?? 1); bus.connect(a.master); return bus; }
// the flight there: a rising drone, a twinkling arpeggio, a deep swell past the black holes, a soft chord on the Moon
function score() {
  const a = X.audio; if (!newBus()) return; const ctx = a.ctx, T = ctx.currentTime + .05, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const wet = ctx.createDelay(1), fb = ctx.createGain(), wg = ctx.createGain(); wet.delayTime.value = .33; fb.gain.value = .45; wg.gain.value = .4; wet.connect(fb); fb.connect(wet); wet.connect(wg); wg.connect(bus);
  const note = (t, m, type, d, vol, o = {}) => { const n = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), at = o.att || .01; n.type = type; n.frequency.value = hz(m); n.detune.value = o.detune || 0;
    f.type = 'lowpass'; f.frequency.setValueAtTime(o.cut || 6000, T + t); f.frequency.exponentialRampToValueAtTime(o.to || o.cut || 6000, T + t + d);
    g.gain.setValueAtTime(.0001, T + t); g.gain.exponentialRampToValueAtTime(vol, T + t + at); g.gain.setValueAtTime(vol, T + t + Math.max(at, d * (o.hold || 0))); g.gain.exponentialRampToValueAtTime(.0001, T + t + d);
    n.connect(f); f.connect(g); g.connect(bus); if (o.echo) g.connect(wet); n.start(T + t); n.stop(T + t + d + .05); nodes.push(n); };
  const sweep = (t, d, f0, f1, v) => { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = a.noise; n.loop = true; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, T + t); f.frequency.exponentialRampToValueAtTime(f1, T + t + d); g.gain.setValueAtTime(.0001, T + t); g.gain.exponentialRampToValueAtTime(v, T + t + d * .5); g.gain.exponentialRampToValueAtTime(.0001, T + t + d); n.connect(f); f.connect(g); g.connect(bus); n.start(T + t, Math.random()); n.stop(T + t + d + .05); nodes.push(n); };
  const pad = (t, d, ms, v, cut) => { for (const m of ms) for (const s of [-8, 8]) note(t, m, 'sawtooth', d, v, { att: Math.min(1.6, d * .3), hold: .55, cut, to: cut * 2.2, detune: s }); };
  // beam up: a warbling rise
  for (let i = 0; i < 12; i++) note(i * .24, 64 + i * 2, 'sine', .4, .06, { echo: true });
  sweep(0, 3.4, 200, 5000, .2);
  // out of the atmosphere and into the nebula (3.2 – 11.6)
  const D = [50, 57, 62, 65], Bb = [46, 53, 58, 62], F = [41, 53, 57, 60], C = [48, 55, 60, 64];
  pad(3.2, 4.4, D, .016, 500); pad(7.4, 4.4, Bb, .018, 700);
  const arp = [74, 77, 81, 86, 81, 77]; for (let i = 0; i < 34; i++) note(3.4 + i * .25, arp[i % 6] + (i >= 16 ? -2 : 0), 'triangle', .5, .045, { echo: true, cut: 5000, to: 1500 });
  // the black holes (11.6 – 16.2): a deep swell and a sucking sweep
  note(11.6, 26, 'sawtooth', 5, .14, { att: 1.5, hold: .6, cut: 160, to: 600 }); note(11.6, 38, 'sine', 5, .12, { att: 1, hold: .6 }); sweep(11.6, 4.6, 3000, 90, .25); pad(11.6, 4.6, F, .02, 300);
  // the Moon (16.2 –): an open, bright chord and three bells
  pad(16.2, 6, C.concat([67, 72]), .02, 1400); [[16.4, 84], [17.1, 79], [17.8, 88], [18.6, 91]].forEach(([t, m]) => note(t, m, 'sine', 2.2, .07, { echo: true }));
}
function moonDrone() {
  const a = X.audio; if (!newBus()) return null; const c = a.ctx, t = c.currentTime, out = c.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.05, t + 4); out.connect(bus);
  const L = []; for (const [m, d] of [[45, -6], [52, 5], [57, 0], [64, 9]]) { const o = c.createOscillator(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); o.detune.value = d; f.type = 'lowpass'; f.frequency.value = 500;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .05 + Math.random() * .08; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency); o.connect(f); f.connect(out); o.start(); lfo.start(); L.push(o, lfo); nodes.push(o, lfo); }
  return { out, L };
}
function stopDrone() { drone = null; }
function roar() {
  const a = X.audio; if (!a || !a.ctx || a.ctx.state !== 'running') return; if (!bus) newBus(); if (!bus) return; const c = a.ctx, T = c.currentTime;
  for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(.0001, T + i); g.gain.exponentialRampToValueAtTime(.08, T + i + .02); g.gain.exponentialRampToValueAtTime(.0001, T + i + .35); o.connect(g); g.connect(bus); o.start(T + i); o.stop(T + i + .4); nodes.push(o); }
  const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = a.noise; n.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(200, T + 2.2); f.frequency.exponentialRampToValueAtTime(1400, T + 6); f.frequency.exponentialRampToValueAtTime(300, T + 14);
  g.gain.setValueAtTime(.0001, T + 2.2); g.gain.exponentialRampToValueAtTime(.6, T + 3.2); g.gain.setValueAtTime(.6, T + 7); g.gain.exponentialRampToValueAtTime(.15, T + 8); g.gain.exponentialRampToValueAtTime(.0001, T + 14.5); n.connect(f); f.connect(g); g.connect(bus); n.start(T + 2.2); n.stop(T + 14.6); nodes.push(n);
  const hz = m => 440 * Math.pow(2, (m - 69) / 12); [[8, 74], [9.5, 79], [11, 83], [12.5, 86]].forEach(([t, m]) => { const o = c.createOscillator(), gg = c.createGain(); o.type = 'triangle'; o.frequency.value = hz(m); gg.gain.setValueAtTime(.0001, T + t); gg.gain.exponentialRampToValueAtTime(.06, T + t + .02); gg.gain.exponentialRampToValueAtTime(.0001, T + t + 1.8); o.connect(gg); gg.connect(bus); o.start(T + t); o.stop(T + t + 1.9); nodes.push(o); });
}

// test hooks
export const _dbg = { get comp() { return comp; }, get bl() { return bl; }, M, BILL, BASE, DOOR, heightAt, get X() { return X; }, get R() { return R; }, toMoon() { S.t = GO_T; }, at(x, z) { M.pos.set(x, heightAt(x, z), z); }, launch };
