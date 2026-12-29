// Phoenix in the Dusty City — DJ Stadenco's bus: the biggest art car on the playa, and the first mission after the landing.
// A 26 m double-decker party bus (REVIEW 73): a raised DJ stage at the back with the booth facing the crowd that follows the
// bus, a giant LED screen behind the decks, bunny ears on top, speaker stacks with CO2 jets, a lit dance floor up front,
// a lighting truss with mirror balls and lasers, six flame cannons and two confetti cannons. It is a normal art car
// (game.js addModuleArtCar): anyone can drive it, Space lights the turbo, Q changes the radio, F fires the flame cannons.
// Pressing E at the bus asks first: go back to back with DJ Stadenco (b2b.js plays the set while his crew drives), or just drive.
// game.js keeps a crowd dancing along behind and beside the bus all the time (updateBusCrowd), bigger the more hype there is.
// Mission 'bus' (spliced into QUESTS right after the stadium landing): climb aboard outside the stadium, take the party to
// the Man, and DJ Stadenco drops the beat. Progress lives in state.story.bus (0 not yet, 1 boarded, 2 done), so the save
// format does not change. Everything here uses Math.random, never the seeded rnd(), so the rest of the world stays identical.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as VFX from './gfx/vfx.js?v=6';
import { OLD as VFX_OLD } from './gfx/look.js?v=6';
import * as K from './artkit.js?v=6';

let X = null, bus = null, dj = null, park = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const BPM = 122;                         // Playa FM: the beat the speakers pulse to when no music is running
export const DECK = 4.6, LEN = 26, WID = 6.4;   // top deck height, length, width (the Dust Galleon is 12 m long)
const STAGE = DECK + .5;                 // the raised DJ stage at the back
const BOOTH_Z = -9.6;                    // where the DJs stand, at the back edge of the stage (they face the crowd behind the bus)
const STK_X = WID / 2 + .3;              // the speaker stacks stand on wings out past the sides, so nothing hides the decks
const WALL_Z = -3.6;                     // the LED screen behind them
const SEAT_Z = 11.4;                     // the driver stands at the front of the top deck
export const DUCK_SPOT = [1.7, DECK + .15, SEAT_Z - 1.6];   // eggs.js: the golden duck on the top deck
const ARRIVE = 46;                       // metres from the Man where the drop starts
const drop = { on: false, t: 0, step: 0, tick: 0 };
const S = () => X.state.story;
const stage = () => S().bus || 0;
const onBus = () => !!bus && X.P.vehicle === bus;
let b2bOn = false;                       // b2b.js: Phoenix is on the decks, the crew drives
const FXS = { laser: 0, flash: 0, strobe: 0, hype: 0, screenT: 0, floorT: 0, open: 0, wait: 0 };

// ================= a show that is safe to look at =================
// Nothing on this bus flashes more than twice a second (the limit is three), no bright swell rises faster than a quarter of a
// second, and there is no strobe: a strobe cue becomes a band of light that sweeps the floor. "Reduce flashing" makes it calmer
// still: one slow swell a second at 40% strength. The switch lives here until gfx/look.js has its SAFE setting.
export const reduceFlash = () => typeof window !== 'undefined' && window.__reduceFlash === true;
function flashCue() { if (FXS.wait > 0) return; FXS.open = .3; FXS.wait = reduceFlash() ? 1.1 : .55; }
function flashStep(dt) {   // FXS.flash is the swell itself, 0 to .5
  FXS.open = Math.max(0, FXS.open - dt); FXS.wait = Math.max(0, FXS.wait - dt);
  const top = reduceFlash() ? .2 : .5; FXS.flash += ((FXS.open > 0 ? top : 0) - FXS.flash) * (1 - Math.exp(-dt * (FXS.open > 0 ? 8 : 3.2))); if (FXS.flash < .004) FXS.flash = 0;
}

// ================= textures =================
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; }
function bannerTex(w, h) {
  const { g, t } = canvasTex(w, h);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#16062e'); bg.addColorStop(1, '#2b0b45');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const bulbs = ['#ffd23f', '#ff4fa8', '#46f1ff'];   // chaser bulbs around the edge
  for (let x = 14, i = 0; x < w; x += 28, i++) for (const y of [10, h - 10]) { g.fillStyle = bulbs[i % 3]; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
  for (let y = 38, i = 0; y < h - 30; y += 28, i++) for (const x of [10, w - 10]) { g.fillStyle = bulbs[i % 3]; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
  let size = h * .62; g.font = `900 ${size}px Rubik, system-ui, sans-serif`;
  const text = 'DJ STADENCO', mw = w * .9; const tw = g.measureText(text).width; if (tw > mw) { size *= mw / tw; g.font = `900 ${size}px Rubik, system-ui, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const tg = g.createLinearGradient(w * .08, 0, w * .92, 0);
  tg.addColorStop(0, '#ff4fa8'); tg.addColorStop(.35, '#ffd23f'); tg.addColorStop(.65, '#b4ff39'); tg.addColorStop(1, '#46f1ff');
  g.lineJoin = 'round'; g.lineWidth = size * .14; g.strokeStyle = '#000'; g.strokeText(text, w / 2, h / 2 + size * .04);
  g.fillStyle = tg; g.fillText(text, w / 2, h / 2 + size * .04);
  t.needsUpdate = true; return t;
}
let glowMats = [];   // own materials (never the shared mat()/neon() caches): their glow follows the night and the beat
function glowMat(tex, k) { const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: k || .35, roughness: .6 }); m.userData.k = k || .35; glowMats.push(m); return m; }

// the LED screen behind the decks: a light show with the name on it (and PHOENIX B2B when he is on the decks)
let led = null, ledFloor = null, marquee = null;
const bunny = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * .92, 0, 0, TAU); g.fill(); for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * r * .42, y - r * 1.5, r * .26, r * .95, k * .16, 0, TAU); g.fill(); } };
function drawLED(t, kick) {
  const { g, c } = led, w = c.width, h = c.height, hue = (t * 22) % 360, k = kick * (reduceFlash() ? .4 : 1);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, `hsl(${(hue + 250) % 360},80%,${13 + k * 5}%)`); bg.addColorStop(.62, `hsl(${(hue + 315) % 360},88%,${32 + k * 7}%)`); bg.addColorStop(1, `hsl(${(hue + 20) % 360},95%,${44 + k * 6}%)`);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // a sun that swells with the beat, and rays that turn slowly round it
  const cx = w / 2, cy = h * .66; g.save(); g.translate(cx, cy); g.rotate(t * .16); for (let i = 0; i < 14; i++) { g.rotate(TAU / 14); g.fillStyle = `hsla(${(hue + 35 + (i % 2) * 40) % 360},100%,68%,${.13 + FXS.hype * .1})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(420, -48); g.lineTo(420, 48); g.fill(); } g.restore();
  g.fillStyle = `hsl(${(hue + 45) % 360},100%,68%)`; g.beginPath(); g.arc(cx, cy, h * (.3 + k * .025), 0, TAU); g.fill();
  for (let i = 0; i < 4; i++) { const r = (t * 46 + i * 84) % 336; g.lineWidth = 7; g.strokeStyle = `hsla(${(hue + i * 50) % 360},100%,72%,${.42 * (1 - r / 336)})`; g.beginPath(); g.arc(cx, cy, r + 60, 0, TAU); g.stroke(); }
  // rabbits hop along the hills; the hills are the equalizer
  const n = 32, lv = i => (.3 + .7 * Math.abs(Math.sin(t * (1.1 + (i % 7) * .17) + i * .8))) * (.6 + .4 * k) * (.65 + FXS.hype * .35);
  for (let i = -1; i < 7; i++) { const u = ((t * 26 + i * 88) % 616) - 52, q = Math.abs(Math.sin(t * 3.1 + i)); bunny(g, u, h * .78 - q * 26, 15, `hsl(${(hue + 200 + i * 24) % 360},75%,${24 + (((i + 7) % 3) * 6)}%)`); }
  g.fillStyle = `hsl(${(hue + 265) % 360},70%,17%)`; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= n; i++) g.lineTo(i / n * w, h * .97 - lv(i) * h * .2); g.lineTo(w, h); g.fill();
  for (let i = 0; i < n; i++) { const v = lv(i); g.fillStyle = `hsl(${(hue + 150 + i * 7) % 360},100%,66%)`; g.beginPath(); g.arc((i + .5) / n * w, h * .955 - v * h * .19, 4.2, 0, TAU); g.fill(); }
  // the name: DJ STADENCO, and PHOENIX B2B while Phoenix plays
  const two = b2bOn && Math.floor(t / 2.5) % 2 === 1;
  const text = two ? 'PHOENIX B2B' : 'DJ STADENCO', sub = two ? 'STADENCO' : b2bOn ? 'B2B PHOENIX' : 'ON THE PLAYA';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let size = h * .3 * (1 + k * .05); g.font = `900 ${size}px Rubik, system-ui, sans-serif`;
  const tw = g.measureText(text).width; if (tw > w * .92) { size *= w * .92 / tw; g.font = `900 ${size}px Rubik, system-ui, sans-serif`; }
  g.lineWidth = size * .2; g.strokeStyle = '#1b0838'; g.strokeText(text, w / 2, h * .34);
  const tg = g.createLinearGradient(0, h * .22, 0, h * .46); tg.addColorStop(0, '#fff6d8'); tg.addColorStop(.5, '#ffd23f'); tg.addColorStop(1, '#ff6ab8');
  g.fillStyle = tg; g.fillText(text, w / 2, h * .34);
  g.font = `800 ${h * .095}px Rubik, system-ui, sans-serif`; g.lineWidth = h * .035; g.strokeText(sub, w / 2, h * .56); g.fillStyle = '#fff'; g.fillText(sub, w / 2, h * .56);
  if (FXS.flash > 0) { g.fillStyle = `rgba(255,236,206,${FXS.flash})`; g.fillRect(0, 0, w, h); }   // a warm swell, never a white-out
  led.t.needsUpdate = true;
}
function drawFloor(t, kick) {   // the dance floor: a grid of tiles chasing in colours; a strobe cue sends a band of light down it
  const { g, c } = ledFloor, w = c.width, h = c.height, nx = 6, nz = 12, tw = w / nx, th = h / nz, calm = reduceFlash(), k = kick * (calm ? .4 : 1);
  g.fillStyle = '#12061f'; g.fillRect(0, 0, w, h);
  const go = Math.min(1, FXS.strobe * 2), at = ((t * (calm ? .5 : 1.4)) % 1.5 - .25) * nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const v = .5 + .5 * Math.sin(t * 2.2 + i * .9 + j * .6 + Math.sin(t * .7 + j) * 2), hue = (t * 40 + j * 22 + i * 30) % 360, b = go * Math.max(0, 1 - Math.abs(j - at) / 2.6) * (calm ? .4 : 1);
    g.fillStyle = `hsl(${hue},${95 - b * 40}%,${Math.min(88, 14 + v * 38 + k * 8 + b * 42)}%)`;
    g.beginPath(); g.roundRect(i * tw + 1.5, j * th + 1.5, tw - 3, th - 3, 3); g.fill();
  }
  ledFloor.t.needsUpdate = true;
}

// ================= the bus =================
function buildBus() {
  if (!K.kitReady()) K.initKit({ neon: X.neon, mat: X.mat, glowMap: X.glowMap });
  const g = new THREE.Group(), neon = X.neon, { put, quiet, rbox, slab, lathe, puffy, hornTube, curvy, star, ell, grp, placeSeg, PT, CL, MT, lampBall } = K, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const box = (w, h, d, m, x, y, z, p, r) => put(rbox(w, h, d, r), m, p || g, x, y, z), CYL = new THREE.CylinderGeometry(1, 1, 1, 14), KNOB = new THREE.SphereGeometry(1, 12, 9);
  const cyl = (r, h, m, x, y, z, p) => { const o = put(CYL, m, p || g, x, y, z); o.scale.set(r, h, r); return o; }, ball = (r, m, x, y, z, p) => { const o = put(KNOB, m, p || g, x, y, z); o.scale.setScalar(r); return o; };
  const plane = (w, h, m, x, y, z, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry || 0; g.add(o); return o; };
  const seg = (a, b, r, m, p) => placeSeg(put(CYL, m, p || g), V(...a), V(...b), r);
  const violet = PT(0x5b2bb0), plum = PT(0x2f1766), rose = PT(0xe0489c), sun = PT(0xffc83a), sky = PT(0x38c4d8), milk = PT(0xfff0dc), night = PT(0x1c1238), rubber = CL(0x2a2434), gold = MT(0xf2b23c, .26), chrome = MT(0xdfe3ef, .2), glass = MT(0x24365e, .14);
  const anims = [], pulse = [], heads = [], L = LEN / 2, W = WID / 2;

  // the outline of the bus seen from above, with round shoulders at the nose; layers of it make the body
  const plan = (o, rf, rb, z0 = -L, z1 = L) => { const p = [], arc = (x, z, r, a) => { for (let i = 0; i <= 6; i++) { const q = a + i / 6 * PI / 2; p.push([x + Math.cos(q) * r, z + Math.sin(q) * r]); } }, X1 = W + o; arc(X1 - rf, z1 + o - rf, rf, 0); arc(-X1 + rf, z1 + o - rf, rf, PI / 2); arc(-X1 + rb, z0 - o + rb, rb, PI); arc(X1 - rb, z0 - o + rb, rb, PI * 1.5); return p; };
  const layer = (o, y0, y1, m, bev = .08, rf = 1.25, rb = .5, z0, z1) => put(slab(plan(o, rf, rb, z0, z1), y1 - y0, bev, 2).rotateX(PI / 2), m, g, 0, (y0 + y1) / 2, 0);
  box(5.4, .9, LEN - 1.8, rubber, 0, 1.15, 0, g, .2);
  layer(0, 1.36, 2.36, violet, .16); layer(-.05, 2.3, 3.2, night, .02); layer(0, 3.14, DECK - .1, rose, .14); layer(.05, DECK - .24, DECK + .02, plum, .1, .5, .4);
  layer(.035, 2.27, 2.36, gold, .03); layer(.035, 3.13, 3.21, gold, .03); layer(.045, DECK - .34, DECK - .25, gold, .03, .6);
  // the windscreen wraps right round the nose
  layer(.05, 3.3, 4.12, glass, .06, 1.27, .1, L - 1.9, L); for (const x of [-.95, .95]) box(.1, .9, .08, gold, x, 3.71, L + .05, g, .03);
  { const w = slab([[-.02, 0], [1.25, .42], [1.22, .5], [-.06, .09]], .05, .015); for (const s of [-1, 1]) put(w, night, g, s < 0 ? -1.9 : .1, 3.32, L + .12); }

  // eight fat wheels under painted arches (a steering axle up front, three at the back)
  const tyre = lathe([[.55, -.33], [.82, -.36], [.93, -.28], [.96, -.14], [.96, .14], [.93, .28], [.82, .36], [.55, .33]], 28).rotateZ(PI / 2), petal = slab(star(6, .52, .27), .1, .04), arch = slab([...Array(15)].map((_, i) => { const a = i / 14 * PI; return [Math.cos(a) * 1.3, Math.sin(a) * 1.22]; }).concat([...Array(15)].map((_, i) => { const a = PI - i / 14 * PI; return [Math.cos(a) * 1.06, Math.sin(a) * 1.0]; })), .34, .09);
  for (const z of [L - 3.2, -L + 7.6, -L + 5.4, -L + 3.2]) for (const s of [-1, 1]) {
    const x = s * (W - .1); put(tyre, rubber, g, x, .96, z); put(petal, sun, g, x + s * .3, .96, z, 0, PI / 2, z * 1.7); const c = put(new THREE.CylinderGeometry(.6, .6, .5, 22), chrome, g, x, .96, z, 0, 0, PI / 2); c.castShadow = false; ball(.17, rose, x + s * .36, .96, z);
    put(arch, sun, g, s * (W + .03), 1.02, z, 0, PI / 2);
  }

  // along the sides: a painted dust storm with stars in it, windows full of people dancing, bulbs on the roof line
  const skirt = [[-9.2, 1.9], [-6.2, 5.2]].concat([[-1.7, 8.1]]);
  const wave = (z0, z1, hi, ph) => { const n = Math.max(6, Math.round((z1 - z0) * 3)), p = [[z0, 1.45]]; p.push([z1, 1.45]); for (let i = n; i >= 0; i--) { const u = i / n; p.push([z0 + (z1 - z0) * u, 1.56 + hi * Math.sin(u * PI) ** .5 * (.62 + .38 * Math.sin(u * (z1 - z0) * 1.15 + ph))]); } return p; };
  const figure = (k) => { const a = [.5, -.3, 1.1, .2][k % 4], arm = (s, q) => [[s * .1, .08], [s * .24, .08 + q * .18], [s * .2, .13 + q * .2], [s * .05, .17]]; return [ell(.085, .1, 12, a * .06, .27), [[-.12, .16], [.12, .16], [.1, -.12], [.14, -.4], [-.14, -.4], [-.1, -.12]], arm(1, a), arm(-1, .8 - a)]; };
  const figG = [0, 1, 2, 3].map(k => figure(k).map(p => slab(p, .03, .008)));
  for (const s of [-1, 1]) {
    const x = s * (W + .02), side = grp(g, x, 0, 0); side.rotation.y = s * PI / 2;   // inside: +x runs along the bus, +z points out
    for (const [a, b, hi, ph, m] of [[-4.3, 8.4, .66, .4, rose], [-4.1, 8.2, .36, 2.1, sky], [-L + .6, -L + 1.75, .5, 0, rose], [L - 1.75, L - 1.35, .3, 1, sky]]) { const p = wave(a, b, hi, ph); put(slab(p.map(q => [q[0] * -s, q[1]]).sort(() => 0), .07 + (m === sky ? .05 : 0), .025), m, side, 0, 0, 0); }
    for (let i = 0; i < 9; i++) put(slab(star(5, .1 + (i % 3) * .04, .05 + (i % 3) * .02, i), .08, .025), i % 2 ? sun : milk, side, -s * (-3.7 + i * 1.42), 2.06 + .12 * Math.sin(i * 2.3), .02);
    quiet(put(rbox(LEN - 2.4, .1, .07, .03), neon(0xff4fa8, 1.4), side, 0, 1.36, 0));
    for (let i = 0, z = -L + 1.55; z < L - 2.3; z += 1.5, i++) {   // the windows, lit from inside
      const q = -s * z, lit = [0xff9a5a, 0xffc86a, 0xff7ab8, 0xa98bff][(i * 3) % 4]; put(rbox(1.34, .86, .12, .05), plum, side, q, 3.68, 0); quiet(put(rbox(1.18, .7, .1, .04), neon(lit, .55), side, q, 3.68, .025));
      for (let k = 0; k < (i % 3 ? 2 : 1); k++) for (const f of figG[(i + k * 2) % 4]) quiet(put(f, night, side, q + (k ? .3 : -.24) + .06 * Math.sin(i * 3), 3.71 - k * .05, .085));
    }
  }
  // the LED marquee on both sides: the name scrolling past
  marquee = canvasTex(1024, 96);
  { const { g: m, c } = marquee; m.fillStyle = '#140728'; m.fillRect(0, 0, c.width, c.height); m.font = '900 62px Rubik, system-ui, sans-serif'; m.textBaseline = 'middle';
    const words = ['DJ STADENCO', '✦', 'THE BEST BUS ON THE PLAYA', '✦']; let x = 10;
    for (let i = 0; i < words.length; i++) { m.fillStyle = ['#ffd23f', '#ff4fa8', '#46f1ff', '#b4ff39'][i]; m.fillText(words[i], x, 50); x += m.measureText(words[i]).width + 24; }
    marquee.t.wrapS = THREE.RepeatWrapping; marquee.t.repeat.set(2, 1); marquee.t.needsUpdate = true; }
  const mq = glowMat(marquee.t, .6);
  for (const s of [-1, 1]) plane(LEN - 4, .74, mq, s * (W + .04), 2.75, -.4, s * PI / 2);
  // bulbs along the roof line that chase each other slowly forward (one instanced mesh)
  const BN = 40, bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), BN * 2), bm = new THREE.Matrix4(), bc = new THREE.Color(), BC = [0xffd23f, 0xff4fa8, 0x46f1ff].map(c => new THREE.Color(c));
  for (let i = 0; i < BN * 2; i++) { bulbs.setMatrixAt(i, bm.makeTranslation((i % 2 ? 1 : -1) * (W + .07), DECK - .3, -L + .8 + (i >> 1) * (LEN - 2.2) / (BN - 1))); bulbs.setColorAt(i, BC[(i >> 1) % 3]); }
  bulbs.frustumCulled = false; g.add(bulbs);
  const chase = (t, n) => { const calm = reduceFlash(), sp = calm ? .5 : 2.2, a = calm ? .2 : .5; for (let i = 0; i < BN * 2; i++) { const k = i >> 1; bulbs.setColorAt(i, bc.copy(BC[k % 3]).multiplyScalar((.75 + n * .9) * (1 - a + a * Math.sin(k * .55 - t * sp)))); } bulbs.instanceColor.needsUpdate = true; };

  // the nose: a big rabbit who is very pleased to see everybody; headlights, a toothy grille; the tail: brake lights, bass bins
  const face = grp(g, 0, 2.28, L + .02);
  put(lathe([[.84, 0], [.78, .12], [.45, .26], [0, .3]], 30).rotateX(PI / 2), milk, face); for (const s of [-1, 1]) {
    put(slab(curvy([[-.2, 0], [-.26, .55], [0, 1.12], [.26, .55], [.2, 0]], 26), .16, .05), milk, face, s * .36, .6, .02, 0, 0, -s * .2); put(slab(curvy([[-.1, .1], [-.13, .5], [0, .9], [.13, .5], [.1, .1]], 22), .06, .02), rose, face, s * .36, .6, .13, 0, 0, -s * .2);
    ball(.13, night, s * .28, .16, .24, face).scale.set(.1, .14, .06); ball(.04, milk, s * .28 + .03, .22, .3, face); ball(.13, PT(0xff9ab4), s * .5, -.12, .17, face).scale.z = .05; ball(.17, milk, s * .13, -.14, .28, face).scale.set(.18, .14, .1);
    for (const k of [-1, 1]) seg([s * .3, -.12 + k * .03, .34], [s * .78, -.1 + k * .13, .3], .014, plum, face); box(.12, .2, .06, milk, s * .066, -.36, .26, face, .03); }
  ball(.09, rose, 0, -.04, .37, face).scale.set(.1, .07, .06); quiet(put(new THREE.TorusGeometry(.88, .05, 7, 40), neon(0xff4fa8, 1.6), face, 0, 0, .04));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(.16, .62 - i * .07, .1, chrome, s * (1.12 + i * .24), 1.86, L + .02, g, .05);
  for (const s of [-1, 1]) { put(lathe([[.42, 0], [.44, .1], [.36, .16]], 22).rotateX(PI / 2), gold, g, s * 2.28, 1.92, L - .1); quiet(put(lathe([[.36, 0], [.22, .11], [0, .14]], 20).rotateX(PI / 2), neon(0xfff0c8, 1.5), g, s * 2.28, 1.92, L)); }
  box(5.2, .34, .5, chrome, 0, 1.2, L - .18, g, .14); box(WID - .8, .34, .5, chrome, 0, 1.2, -L + .18, g, .14);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) quiet(put(rbox(.3, .3, .1, .1), neon(i === 1 ? 0xffb35a : 0xff3a4a, .9), g, s * 2.72, 1.72 + i * .36, -L - .02));
  const back = glowMat(bannerTex(1024, 256), .6);
  plane(5.2, 1.3, back, 0, 3.78, -L - .07, PI); box(5.5, 1.56, .14, gold, 0, 3.78, -L + .02, g, .06);

  // ===== the top deck =====
  // the dance floor up front, lit tile by tile
  ledFloor = canvasTex(96, 192);
  { const fl = plane(WID - .7, 10.6, glowMat(ledFloor.t, .7), 0, DECK + .045, 5.9); fl.rotation.x = -PI / 2; fl.receiveShadow = true; for (const s of [-1, 1]) box(.14, .1, 10.8, gold, s * (W - .3), DECK + .04, 5.9, g, .04); for (const z of [.55, 11.25]) box(WID - .5, .1, .14, gold, 0, DECK + .04, z, g, .04); }
  // railing: fat posts with a ball on each, a cyan neon top rail, swags of bulbs (open at the back of the stage, where the DJs look out)
  const post = (x, z) => { cyl(.055, 1.04, chrome, x, DECK + .53, z); ball(.1, gold, x, DECK + 1.1, z); };
  for (const x of [-W + .1, W - .1]) { for (let z = -L + .3; z <= L - .2; z += 1.8) post(x, z); quiet(put(rbox(.1, .1, LEN - .5, .04), neon(0x46f1ff, 1.1), g, x, DECK + 1.1, 0)); box(.07, .07, LEN - .5, chrome, x, DECK + .56, 0, g, .03); }
  for (let x = -W + 1.6; x < W - 1; x += 1.55) post(x, L - .2); quiet(put(rbox(WID - .3, .1, .1, .04), neon(0x46f1ff, 1.1), g, 0, DECK + 1.1, L - .2)); box(WID - .3, .07, .07, chrome, 0, DECK + .56, L - .2, g, .03);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z0 = 1.0 + i * 1.86, h = K.garland([s * (W - .02), DECK + 1.04, z0], [s * (W - .02), DECK + 1.04, z0 + 1.86], .1, 3); for (const p of h.bulbs) lampBall(g, [0xffd27a, 0xff8ac0, 0x8ae8ff][i % 3], .055, p.x, p.y - .06, p.z, .9); }
  // a lighting truss over the dance floor: two mirror balls, moving heads and the lasers
  const TR_Z = 2.2, TR_Y = DECK + 4.2, zs = [TR_Z, TR_Z - 1.2];
  for (const x of [-W + .25, W - .25]) { for (const z of zs) cyl(.09, 4.2, chrome, x, DECK + 2.1, z); for (let i = 0; i < 4; i++) seg([x, DECK + .1 + i * 1.02, zs[i % 2]], [x, DECK + 1.12 + i * 1.02, zs[(i + 1) % 2]], .045, chrome); box(.5, .16, 1.7, gold, x, DECK + .1, TR_Z - .6, g, .06); }
  for (const z of zs) for (const y of [0, .34]) { const o = cyl(.07, WID - .3, chrome, 0, TR_Y + y, z); o.rotation.z = PI / 2; } for (let i = 0; i < 9; i++) { const x0 = -W + .3 + i * .65; for (const z of zs) seg([x0, TR_Y + (i % 2) * .34, z], [x0 + .65, TR_Y + ((i + 1) % 2) * .34, z], .035, chrome); seg([x0 + .3, TR_Y + .34, zs[0]], [x0 + .3, TR_Y + .34, zs[1]], .035, chrome); }
  for (const x of [-1.5, 1.5]) {
    const m = X.mat(0xe8e8f4, { roughness: .16, metalness: .9, flatShading: true }), b = put(new THREE.IcosahedronGeometry(.52, 3), m, g, x, TR_Y - .75, TR_Z - .6);
    cyl(.03, .3, chrome, x, TR_Y - .16, TR_Z - .6); anims.push({ o: b, k: 'spin' });
  }
  const HC = [0xff4fa8, 0x46f1ff, 0xb4ff39, 0xffd23f];
  for (const x of [-2.6, -.4, .4, 2.6]) {   // moving heads: they sweep to the beat (update below)
    const piv = grp(g, x, TR_Y - .2, TR_Z - .6), i = heads.length; put(rbox(.38, .16, .3, .06), night, piv, 0, -.02, 0); put(lathe([[.0, 0], [.17, .03], [.2, .2], [.18, .4], [.21, .44], [.21, .48]], 16).rotateX(PI), night, piv, 0, -.06, 0); quiet(put(new THREE.CylinderGeometry(.17, .17, .05, 16), neon(HC[i], 2), piv, 0, -.53, 0)); heads.push({ o: piv, ph: i * 1.3 });
  }
  // their beams: soft cones of colour that only show after dark (one instanced mesh, no lights)
  const BL = 7.5, coneG = new THREE.CylinderGeometry(.16, 1.15, BL, 20, 6, true).translate(0, -BL / 2 - .5, 0); { const p = coneG.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = Math.pow(1 - (-p.getY(i) - .5) / BL, 1.8); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } coneG.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const beamM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), beams = new THREE.InstancedMesh(coneG, beamM, 4); beams.frustumCulled = false; beams.visible = false; HC.forEach((c, i) => beams.setColorAt(i, new THREE.Color(c))); g.add(beams);
  const lasers = X.makeLasers ? X.makeLasers(10, [0x46f1ff, 0xff4fa8, 0xb4ff39, 0xffd23f], 150) : null;
  if (lasers) { lasers.position.set(0, TR_Y - .1, TR_Z - .6); g.add(lasers); }

  // ===== the DJ stage at the back =====
  box(WID - .3, .5, L + WALL_Z + .2, plum, 0, DECK + .25, (-L + WALL_Z) / 2, g, .1);           // the riser
  quiet(box(WID - .3, .08, .08, neon(0xff4fa8, 1.6), 0, DECK + .48, WALL_Z + .02)); quiet(box(WID - .3, .08, .08, neon(0x46f1ff, 1.6), 0, DECK + .48, -L + .1));
  // the giant LED screen behind the decks (both faces), in a fat gold frame with bulbs
  led = canvasTex(512, 256);
  const ledM = glowMat(led.t, .8), SW = WID - .4, SH = 3.9, SY = STAGE + .55 + SH / 2;
  box(SW + .1, SH + .1, .34, night, 0, SY, WALL_Z, g, .05);
  plane(SW, SH, ledM, 0, SY, WALL_Z - .19, PI); plane(SW, SH, ledM, 0, SY, WALL_Z + .19, 0);
  for (const y of [SY - SH / 2 - .1, SY + SH / 2 + .1]) box(SW + .5, .2, .5, gold, 0, y, WALL_Z, g, .08);
  for (const s of [-1, 1]) { box(.2, SH + .4, .5, gold, s * (SW / 2 + .12), SY, WALL_Z, g, .08); for (let i = 0; i < 8; i++) for (const f of [-1, 1]) lampBall(g, HC[i % 4], .06, s * (SW / 2 + .12), SY - SH / 2 + .2 + i * .5, WALL_Z + f * .25, 1); }
  // the name above the screen, both ways, and the bunny ears on top
  const top = glowMat(bannerTex(2048, 420), .6), TB_Y = SY + SH / 2 + .95;
  plane(SW, 1.2, top, 0, TB_Y, WALL_Z - .24, PI); plane(SW, 1.2, top, 0, TB_Y, WALL_Z + .24, 0);
  put(slab(curvy([[-3.2, -.66], [-3.32, 0], [-3.14, .66], [-1.6, .74], [0, .9], [1.6, .74], [3.14, .66], [3.32, 0], [3.2, -.66], [0, -.72]], 60), .44, .08), gold, g, 0, TB_Y, WALL_Z);
  const earOut = PT(0xfff4ee), earIn = neon(0xff6ab0, .8), earO = puffy(1, .025, 2, 22, 16), earI = puffy(1, .02, 3, 18, 12);
  for (const s of [-1, 1]) {
    const piv = grp(g, s * 1.5, TB_Y + .6, WALL_Z); piv.rotation.z = -s * .2;
    put(earO, earOut, piv, 0, 3.5, 0).scale.set(1.05, 3.8, .4); for (const z of [.25, -.25]) quiet(put(earI, earIn, piv, 0, 3.45, z)).scale.set(.62, 3, .22); put(new THREE.TorusGeometry(.6, .14, 8, 24).rotateX(PI / 2), gold, piv, 0, .2, 0).scale.z = .7;
    anims.push({ o: piv, k: 'wiggle', bx: 0, bz: piv.rotation.z, ph: s * 1.3 });
  }
  // the booth: a long table facing the crowd behind the bus, four CDJs and a mixer, neon along its front
  const TB_Z = BOOTH_Z - 1.05;
  box(4.6, 1.05, .95, plum, 0, STAGE + .52, TB_Z, g, .14); box(4.8, .12, 1.08, gold, 0, STAGE + 1.02, TB_Z, g, .05);
  quiet(box(4.4, .1, .05, neon(0xff4fa8, 1.6), 0, STAGE + .9, TB_Z - .49)); quiet(box(4.4, .1, .05, neon(0x46f1ff, 1.6), 0, STAGE + .16, TB_Z - .49));
  { const sg = glowMat(bannerTex(1024, 200), .5); plane(3.4, .62, sg, 0, STAGE + .53, TB_Z - .52, PI); for (const s of [-1, 1]) put(slab(star(5, .24, .12), .1, .03), sun, g, s * 1.98, STAGE + .53, TB_Z - .5, 0, PI, 0); }
  for (const x of [-1.75, -.95, .95, 1.75]) { box(.64, .12, .68, night, x, STAGE + 1.12, TB_Z, g, .04); quiet(cyl(.22, .05, neon(x < 0 ? 0xffd23f : 0xb4ff39, .9), x, STAGE + 1.2, TB_Z + .05)); cyl(.13, .07, chrome, x, STAGE + 1.2, TB_Z + .05); }
  box(.72, .14, .62, violet, 0, STAGE + 1.12, TB_Z, g, .04);
  for (let i = 0; i < 6; i++) quiet(cyl(.04, .08, neon([0xff4fa8, 0x46f1ff, 0xffd23f][i % 3], 1.4), -.2 + (i % 3) * .2, STAGE + 1.21, TB_Z - .15 + Math.floor(i / 3) * .3));
  // two speaker stacks at the back corners, cones facing the crowd and out to the sides; CO2 jets on top
  const rimG = new THREE.TorusGeometry(.39, .055, 8, 22), cnG = lathe([[.1, -.16], [.2, -.13], [.36, .01]], 20).rotateX(PI / 2), cone = (p, x, y, k = 1) => { const q = grp(p, x, y, 0); q.scale.setScalar(k); put(rimG, gold, q); put(cnG, CL(0x4a2f86), q); quiet(put(KNOB, neon(0xff6ab0, .6), q, 0, 0, -.1)).scale.set(.13, .13, .08); };
  cnG.scale(1, 1, 1); { const ix = cnG.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } cnG.computeVertexNormals(); }   // seen from the front
  const STK_Z = -L + 1.6, face2 = (x, y, z, ry) => { const p = grp(g, x, y, z); p.rotation.y = ry; p.userData.pulse = true; pulse.push(p); return p; };
  const crowdSide = face2(0, 0, STK_Z - .81, PI), bins = face2(0, 0, -L - .03, PI);
  for (const s of [-1, 1]) {
    const x = s * STK_X, side = face2(x + s * .76, 0, STK_Z, s * PI / 2);
    box(1.8, .5, 1.9, plum, x, DECK + .25, STK_Z, g, .14); quiet(box(1.7, .08, .08, neon(0xff4fa8, 1.6), x, DECK + .48, STK_Z - .96));   // the wing it stands on
    for (let j = 0; j < 3; j++) { box(1.54 - j * .02, .94, 1.62 - j * .02, j % 2 ? violet : PT(0x43208a), x, STAGE + .48 + j * .96, STK_Z, g, .1); for (const k of [-1, 1]) cone(crowdSide, -x + k * .38, STAGE + .48 + j * .96, .82); cone(side, 0, STAGE + .48 + j * .96, .95); }
    put(lathe([[.2, 0], [.16, .3], [.12, .42], [.16, .5], [.1, .5]], 16), chrome, g, x, STAGE + 2.86, STK_Z);   // a CO2 jet (BUS_CO2)
    for (const k of [-.6, .6]) cone(bins, -1.5 * s + k, 2.1, 1.3);   // bass bins low on the back of the body
    // confetti cannons on top of the screen frame, aimed up and out over the crowd
    const cc = grp(g, s * (SW / 2 + .2), SY + SH / 2 + .5, WALL_Z - .3); cc.rotation.x = -.5; put(lathe([[0, -.45], [.17, -.42], [.2, -.2], [.16, .3], [.23, .46], [.17, .46], [.12, .2]], 18), rose, cc); for (const y of [-.1, .2]) put(new THREE.TorusGeometry(.18, .035, 6, 18).rotateX(PI / 2), sun, cc, 0, y, 0);   // (BUS_CONF)
  }
  // six flame cannons along the deck edges. The rabbits built them out of what they had: carrots
  const poofers = [], leaf = curvy([[0, 0], [.05, .14], [.02, .34], [-.07, .16]], 14);
  for (const [x, z] of [[-W + .3, L - 1.4], [W - .3, L - 1.4], [-W + .3, 1.2], [W - .3, 1.2], [-W + .3, -L + 3.4], [W - .3, -L + 3.4]]) {
    const c = grp(g, x, DECK, z); put(lathe([[0, 0], [.3, .02], [.3, .1], [.1, .16], [.1, .22]], 16), night, c); put(lathe([[.06, .16], [.13, .34], [.2, .7], [.24, .98], [.2, 1.1], [.12, 1.14]], 18), PT(0xff8a2a), c); for (let i = 0; i < 4; i++) { const q = put(new THREE.TorusGeometry(.15 + i * .025, .014, 5, 14, 2), PT(0xd86a1a), c, 0, .42 + i * .16, 0); q.rotation.set(PI / 2, 0, i * 1.9); }
    put(lathe([[.13, 1.1], [.13, 1.22], [.09, 1.22], [.09, 1.12]], 14), chrome, c); for (let i = 0; i < 6; i++) put(slab(leaf, .05, .015), PT(i % 2 ? 0x2fae5e : 0x58c848), c, Math.cos(i * 1.05) * .15, 1.08, Math.sin(i * 1.05) * .15, 0, -i * 1.05, -.5);
    poofers.push([x, DECK + 1.25, z]);
  }

  const seat = [0, DECK, SEAT_Z];
  const dancers = [[-1.6, DECK, 3.6], [1.5, DECK, 4.4], [0, DECK, 2.2], [-.7, DECK, 6.2], [.9, DECK, 7.2], [-1.9, DECK, 8.2], [2, DECK, 9], [.1, DECK, 9.6], [-1.2, DECK, 5], [2.2, DECK, 6.3], [-2.3, DECK, 1.4], [2.3, DECK, 2.4]];

  // every frame near Phoenix (game.js calls this for art cars within 160 m): speakers and lights to the beat, the screens redrawn
  let ledAcc = 0, floorAcc = 0, chaseAcc = 0;
  function update(dt, t, c) {
    const kick = kickNow(t), boost = drop.on ? (drop.step >= 2 ? 1.8 : 1.2) : 1 + FXS.hype * .4, calm = reduceFlash() ? .4 : 1;
    for (const p of pulse) p.scale.z = 1 + kick * 1.6 * boost;
    const k = (c && c.night) || 0, sw = calm < 1 ? .6 : 1;
    heads.forEach((h, i) => { h.o.rotation.x = Math.sin(t * 1.1 * sw + h.ph) * .62; h.o.rotation.z = Math.cos(t * .8 * sw + h.ph) * .3 - Math.sign(h.o.position.x) * .12; h.o.updateMatrix(); beams.setMatrixAt(i, h.o.matrix); }); beams.instanceMatrix.needsUpdate = true;
    beams.visible = k > .12; beamM.opacity = k * (.2 + FXS.hype * .1 + (drop.on ? .08 : 0) + FXS.flash * .2);
    for (const m of glowMats) m.emissiveIntensity = m.userData.k * (.55 + k * .65) + kick * .05 * calm + (m === ledM ? FXS.flash * .5 : 0);
    marquee.t.offset.x = (t * .05) % 1;
    ledAcc += dt; if (ledAcc > 1 / 14) { ledAcc = 0; drawLED(t, kick); }
    floorAcc += dt; if (floorAcc > 1 / 12) { floorAcc = 0; drawFloor(t, kick); }
    chaseAcc += dt; if (chaseAcc > 1 / 20) { chaseAcc = 0; chase(t, k); }
  }
  const out = { g, deck: DECK, seat, dancers, spot: null, poofers, anims, lasers, update, length: LEN, height: TB_Y + 8 };
  K.bake(out, { keep: [lasers, beams, bulbs], anchors: anims.map(a => a.o), height: 9, dust: .8, lights: [[0, DECK + 1, 6, 0xff7ac0, 1.6], [-2, DECK + 1, 3, 0x8a7dff, 1.2], [2, DECK + 1, 9, 0x46c8ff, 1.2], [0, SY, WALL_Z - 1.6, 0xff9a6a, 2.2], [0, SY, WALL_Z + 1.6, 0xff7ab0, 2.2], [0, TB_Y, WALL_Z - 1, 0xffc86a, 1.2], [0, TB_Y + 3, WALL_Z - 2, 0xff9ac8, 1.6], [0, TB_Y + 3, WALL_Z + 2, 0xff9ac8, 1.6]] });
  return out;
}
// seconds between two pulses of the lights: a very fast tune pulses on every second beat, so the show stays under three a second;
// with reduced flashing it never passes one a second
function beatLen(bpm) { let l = 60 / bpm; while (l < (reduceFlash() ? .98 : .36)) l *= 2; return l; }
// the kick of the beat that is playing (0..1, peaks on each beat): from the music clock when there is music, else 122 BPM
function kickNow(t) {
  const A = X && X.audio; let ph;
  if (A && A.ctx && A.beatT && A.musicLevel > .01) { const bl = beatLen((X.STATIONS && X.STATIONS[A.station] && X.STATIONS[A.station].bpm) || BPM); ph = ((A.ctx.currentTime - A.beatT) / bl) % 1; if (ph < 0) ph += 1; }
  else ph = (t / beatLen(BPM)) % 1;
  return Math.pow(Math.max(0, Math.cos(ph * TAU)), reduceFlash() ? 3 : 8);
}

// ================= DJ Stadenco: on the stage, in bunny ears =================
function buildDJ() {
  const c = X.makeCharacter({ kind: 'barbarian', mask: false, cull: false, body: 0x1a1236, cape: 0xff4fa8, hat: 0xffffff, skin: 0xd9a77e, neon: 0x46f1ff });
  c.model.traverse(o => { if (o.isMesh && /Hat|Helmet/.test(o.name)) o.visible = false; });
  c.g.updateMatrixWorld(true);
  const head = c.model.getObjectByName('head'); let hm = null; c.model.traverse(o => { if (!hm && o.isMesh && /Head/.test(o.name)) hm = o; });
  if (head && hm) {
    const hb = new THREE.Box3().setFromObject(hm), hw = hb.max.x - hb.min.x, cz = (hb.min.z + hb.max.z) / 2, top = hb.max.y;
    const fur = new THREE.MeshStandardMaterial({ color: 0xf7f3f0, roughness: .95 }), pink = new THREE.MeshStandardMaterial({ color: 0xff8ac4, roughness: .8 });
    const sph = new THREE.SphereGeometry(1, 14, 10);
    for (const s of [-1, 1]) {
      const ear = new THREE.Group(); ear.position.set(s * hw * .24, top - .02, cz); ear.rotation.z = -s * .16; if (s > 0) ear.rotation.x = -.28; // one ear flops a little
      const o = new THREE.Mesh(sph, fur); o.scale.set(hw * .22, hw * .9, hw * .11); o.position.y = hw * .8; o.castShadow = true; ear.add(o);
      const i = new THREE.Mesh(sph, pink); i.scale.set(hw * .13, hw * .7, hw * .06); i.position.set(0, hw * .8, hw * .07); ear.add(i);
      c.g.add(ear); head.attach(ear);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(hw * .5, hw * .035, 6, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xff4fa8, roughness: .5 }));
    band.position.set(0, top - hw * .42, cz); c.g.add(band); head.attach(band);
  }
  return c;
}
let bubble = null, bubbleT = 0;
export function say(line, secs) {
  if (!dj) return;
  if (bubble) { dj.g.remove(bubble); bubble.material.map && bubble.material.map.dispose(); bubble.material.dispose(); }
  bubble = X.makeBubble(line); bubble.position.set(0, 2.6, 0);
  dj.g.add(bubble); bubbleT = secs || 5;
}
// where a DJ stands, in the bus's frame: 0 = DJ Stadenco, 1 = Phoenix (alone, Stadenco takes the middle)
function djLocal(which) { return [b2bOn ? (which ? 1.15 : -1.15) : 0, STAGE, BOOTH_Z]; }
const _w = new THREE.Vector3();
export function toWorld(x, y, z, out) {   // bus frame -> world, from the bus's own position and heading (no matrices needed)
  const s = Math.sin(bus.heading), c = Math.cos(bus.heading); out = out || _w;
  return out.set(bus.pos.x + x * c + z * s, bus.pos.y + y, bus.pos.z - x * s + z * c);
}
export function boothWorld(which, out) { const l = djLocal(which); return toWorld(l[0], l[1], l[2], out); }
// the crowd camera (b2b.js): out among the people behind the bus, looking up at the stage and the screen
export function crowdCam(view, t, pos, look) {
  const c = CAM;
  if (view === 1) { toWorld(Math.sin(t * .1) * 12, DECK + 22, -L_ - 26, pos); toWorld(0, DECK, -2, look); }
  else { toWorld(Math.sin(t * .17) * c.sway, c.y, -L_ - c.z, pos); toWorld(0, c.ly, c.lz, look); }
}
// crowd view: where the camera rides (z = metres behind the bus) and where it looks (bus frame)
export const CAM = { sway: 1.5, y: STAGE + 2.6, z: 13, ly: STAGE - .9, lz: BOOTH_Z };
const L_ = LEN / 2;

// ================= effects (b2b.js fires these; the mission's drop too) =================
let parts = null;   // CO2 and confetti: one Points cloud each, in world space
function initParts() {
  if (!VFX_OLD) return;   // ?look=old only: the new look has VFX.puff and VFX.confetti
  const mk = (n, size, map, blend) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size, map: map || null, vertexColors: true, transparent: true, depthWrite: false, blending: blend || THREE.NormalBlending, opacity: map ? .8 : 1 });
    const p = new THREE.Points(geo, m); p.frustumCulled = false; p.visible = false; X.scene.add(p);
    return { p, pos, col, vel: new Float32Array(n * 3), life: new Float32Array(n), n, cur: 0, live: 0 };
  };
  parts = { co2: mk(500, 2.2, X.glowMap), conf: mk(900, .22) };
}
const _e = new THREE.Vector3();
function emit(P, at, n, vel, col, life) {
  for (let k = 0; k < n; k++) {
    const i = P.cur; P.cur = (P.cur + 1) % P.n;
    P.pos[i * 3] = at.x; P.pos[i * 3 + 1] = at.y; P.pos[i * 3 + 2] = at.z;
    const v = vel(); P.vel[i * 3] = v[0]; P.vel[i * 3 + 1] = v[1]; P.vel[i * 3 + 2] = v[2];
    const c = col(); P.col[i * 3] = c[0]; P.col[i * 3 + 1] = c[1]; P.col[i * 3 + 2] = c[2];
    P.life[i] = life();
  }
  P.live = Math.max(P.live, 3); P.p.visible = true;
}
function updateParts(dt) {
  if (!parts) return;
  for (const [key, P] of [['co2', parts.co2], ['conf', parts.conf]]) {
    if (P.live <= 0) { P.p.visible = false; continue; }
    P.live -= dt; let any = false;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0) continue; any = true; P.life[i] -= dt;
      const j = i * 3;
      if (key === 'co2') { P.vel[j + 1] *= Math.pow(.25, dt); P.vel[j] *= Math.pow(.5, dt); P.vel[j + 2] *= Math.pow(.5, dt); }
      else { P.vel[j + 1] = Math.max(-2.2, P.vel[j + 1] - 9 * dt); P.vel[j] += Math.sin(P.life[i] * 9 + i) * dt * 3; P.vel[j + 2] += Math.cos(P.life[i] * 7 + i) * dt * 3; }
      P.pos[j] += P.vel[j] * dt; P.pos[j + 1] += P.vel[j + 1] * dt; P.pos[j + 2] += P.vel[j + 2] * dt;
      if (P.life[i] <= 0 || P.pos[j + 1] < .05) { P.life[i] = 0; P.pos[j + 1] = -500; }
    }
    if (any) P.live = Math.max(P.live, .2);
    P.p.geometry.attributes.position.needsUpdate = true; P.p.geometry.attributes.color.needsUpdate = true;
  }
}
const CONF = [[1, .31, .66], [.27, .95, 1], [1, .82, .25], [.7, 1, .22], [.6, .42, 1], [1, 1, 1]];
export function fx(kind, power) {
  if (!bus) return; power = power || 1;
  const s = Math.sin(bus.heading), c = Math.cos(bus.heading), back = [-s, -c];   // the way the crowd is (behind the bus)
  if (kind === 'flames') X.poof(bus);
  else if (kind === 'lasers') { FXS.laser = Math.max(FXS.laser, 3 + power * 2); bus.forceLasers = FXS.laser; }
  else if (kind === 'flash') flashCue();
  else if (kind === 'strobe') FXS.strobe = Math.max(FXS.strobe, 2.4);
  else if (kind === 'co2') {
    for (const q of bus.co2 || []) { toWorld(q[0], q[1], q[2], _e);
      if (!VFX_OLD) { for (let i = 0; i < 9 * power; i++) VFX.puff({ x: _e.x, y: _e.y, z: _e.z, vx: R(-1, 1) + back[0] * R(0, 3), vy: R(13, 23), vz: R(-1, 1) + back[1] * R(0, 3), size: .7, to: 4.2, life: R(1, 1.7), a: .5, r: .92, g: .96, b: 1, late: i * .035, air: true }); } else emit(parts.co2, _e, Math.round(60 * power), () => [R(-1.2, 1.2) + back[0] * R(0, 3), R(14, 24), R(-1.2, 1.2) + back[1] * R(0, 3)], () => { const v = R(.85, 1); return [v, v, v * 1.05]; }, () => R(.9, 1.6)); }
    X.sfx.hiss && X.sfx.hiss();
  } else if (kind === 'confetti') {
    for (const q of bus.confetti || []) { toWorld(q[0], q[1], q[2], _e);
      if (!VFX_OLD) { for (let i = 0; i < 260 * power; i++) { const c = CONF[(Math.random() * CONF.length) | 0]; VFX.confetti(_e.x, _e.y, _e.z, back[0] * R(6, 22) + R(-8, 8), R(10, 26), back[1] * R(6, 22) + R(-8, 8), R(6, 9), { r: c[0], g: c[1], b: c[2] }, .02); } } else emit(parts.conf, _e, Math.round(300 * power), () => [back[0] * R(4, 13) + R(-4, 4), R(9, 18), back[1] * R(4, 13) + R(-4, 4)], () => CONF[(Math.random() * CONF.length) | 0], () => R(4, 7)); }
  } else if (kind === 'drop') {
    fx('flames'); fx('co2', 1.4); fx('confetti', 1.2); fx('flash'); fx('strobe'); fx('lasers', 2);
    const p = bus.pos; for (let i = 0; i < 4; i++) X.burst(p.x + back[0] * 24 + R(-22, 22), R(32, 50), p.z + back[1] * 24 + R(-22, 22), [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39][i]);
    X.W.shake = Math.max(X.W.shake || 0, .5 + power * .3);
  }
}
export function setHype(h) { FXS.hype = clamp(h / 100, 0, 1); }

// ================= placing it =================
// in line with the stadium's corner gate on the Man's side (stadium-local; +z faces the Man), nose to the Man: from the
// pitch a straight run goes out through the gate to the bus, and the road to the Man is clear (checked with the 26 m bus)
export const PARK_LOCAL = [-60.9, 34.6];
function pickParking() {
  const w = X.stadWorld(PARK_LOCAL[0], PARK_LOCAL[1]); return new THREE.Vector3(w.x, 0, w.z);
}

export function initBus(ctx) {
  X = ctx; glowMats = [];
  park = pickParking();
  const v = X.addModuleArtCar({ name: 'the DJ Stadenco Bus', artist: 'DJ Stadenco', type: 'stadenco', build: buildBus }, park.x, park.z);
  if (!v) return;
  bus = v; v.r = 9.5; v.station = 0; v.flareCol = 0xff4fa8; v.camMin = 28; v.stadenco = true; v.length = LEN;   // game.js treats a long car as a row of solid circles
  v.cruise = 2.6;    // a parade pace, so the crowd keeps up (other art cars cruise at 4.5)
  v.party = true;    // the crew on the deck dances day and night
  v.parked = true;   // updateArtCars leaves a parked car alone, so it waits here even on the title screen (update() runs only in play)
  v.heading = Math.atan2(X.MAN.x - park.x, X.MAN.z - park.z); v.g.rotation.y = v.heading;
  v.co2 = BUS_CO2; v.confetti = BUS_CONF;   // the CO2 jets and confetti cannons, for fx()
  dj = buildDJ(); { const l = djLocal(0); dj.g.position.set(l[0], l[1], l[2]); dj.g.rotation.y = Math.PI; } v.g.add(dj.g);
  initParts();
}
// the nozzles, in the bus's frame (the same numbers buildBus uses)
const BUS_CO2 = [-1, 1].map(s => [s * STK_X, STAGE + 3.2, -LEN / 2 + 1.6]);
const BUS_CONF = [-1, 1].map(s => [s * ((WID - .4) / 2 + .2), STAGE + .55 + 3.9 + 1, WALL_Z - .6]);
export function busRef() { return bus; }
export function djRef() { return dj; }
// startGame: until the mission is done the bus waits at its spot, nose to the Man, whatever happened before Start
export function parkBus() {
  if (!bus || stage() >= 2 || bus.driven) return;
  bus.parked = true; bus.speed = 0; bus.target = null; bus.turbo = null; bus.ghost = false;
  bus.pos.set(park.x, 0, park.z); bus.heading = Math.atan2(X.MAN.x - park.x, X.MAN.z - park.z); bus.g.rotation.set(0, bus.heading, 0);
}

// ================= boarding: B2B or drive =================
export function board(drive, b2b) {
  if (!bus) return;
  const mission = stage() < 2;
  X.modal('Go back to back with DJ Stadenco?',
    `DJ Stadenco is the most famous DJ on the playa, and he just waved you up to the second pair of decks.\n\n“Phoenix! Can you keep up with my best tunes?”${mission ? '\n\nEither way, the party rolls to the Man.' : ''}`,
    'Go B2B!', b2b, 'Just drive the bus', drive);
}
// b2b.js: the set starts or ends. While it runs the crew drives (the mission's way to the Man, else a parade around the playa)
export function setB2B(on) {
  b2bOn = !!on; if (!bus) return;
  { const l = djLocal(0); dj.g.position.set(l[0], l[1], l[2]); }
  if (on && (stage() >= 2 || inMission())) { bus.parked = false; bus.wait = 0; if (stage() < 1) S().bus = 1; }
}
export const b2b = () => b2bOn;

// ================= the mission =================
export function quest() {
  return { id: 'bus', day: 'Thursday', title: 'Ride with DJ Stadenco',
    text: () => drop.on ? 'DJ Stadenco is dropping the beat!'
      : b2bOn ? 'You’re back to back with DJ Stadenco! His crew drives the bus to the Man, the giant statue. Keep the party going.'
        : onBus() ? 'You’re driving the biggest art car on the playa! Take the party to the Man, the giant statue. Go slowly: art cars crawl at 5 mph.'
          : stage() >= 1 ? 'Get back on the DJ Stadenco bus (press E next to it) and take the party to the Man.'
            : 'Hear that bass? DJ Stadenco’s giant party bus is parked outside the stadium. Leave through a corner gate, walk up to the bus and press E to climb aboard.',
    target: () => !bus ? null : (onBus() || b2bOn) ? X.MAN : bus.pos,
    done: () => stage() >= 2,
    reward() {
      X.addKarma(25, 'DJ Stadenco bus party'); X.earn && X.earn(100, 'DJ Stadenco’s bus party');
      setTimeout(() => X.toast('DJ Stadenco: “Phoenix! What a party. She’s yours any time: drive her, or come back to back with me.” Now head back to the stadium: the Stone Cup needs one more player.'), 2600);
    } };
}
function inMission() { return X.state.quest === X.questIdx('bus'); }

function startDrop() {
  drop.on = true; drop.t = 0; drop.step = 0; drop.tick = 0;
  say('Make some noise for Phoenix!');
  X.stuntText('Here it comes…', 'DJ Stadenco is building it up');
}
function updateDrop(dt) {
  drop.t += dt; const p = bus.pos;
  if (drop.step === 0) {   // the build: a rising riser, faster and faster
    drop.tick -= dt;
    if (drop.tick <= 0) { const k = clamp(drop.t / 3, 0, 1); drop.tick = .16 - k * .11; X.sfx.tone && X.sfx.tone(220 + k * k * 1300, .1, 'sawtooth', .035 + k * .04); }
    if (drop.t >= 3) {
      drop.step = 1;
      X.stuntText('DJ STADENCO DROPS THE BEAT!', 'The whole playa goes wild.');
      X.sfx.boom && X.sfx.boom(); X.W.shake = Math.max(X.W.shake || 0, .9);
      fx('drop', 1.2);
      for (let a = 0; a < 20; a++) { const q = a / 20 * TAU; X.emitPuff(p.x + Math.sin(q) * 13, p.z + Math.cos(q) * 13, 2.6, .4); }
      X.busCheer && X.busCheer(6);
      say('WOOOOO!');
    }
  } else if (drop.step === 1) {
    if (drop.t > 3.6 && !drop.p2) { drop.p2 = 1; X.poof(bus); X.burst(p.x + R(-20, 20), R(35, 50), p.z + R(-20, 20), 0xffd23f); }
    if (drop.t > 4.3 && !drop.p3) { drop.p3 = 1; X.poof(bus); fx('confetti'); X.burst(p.x + R(-20, 20), R(35, 50), p.z + R(-20, 20), 0xff4fa8); X.burst(p.x + R(-20, 20), R(35, 50), p.z + R(-20, 20), 0x46f1ff); }
    if (drop.t > 6.2) { drop.step = 2; drop.on = false; drop.p2 = drop.p3 = 0; S().bus = 2; bus.target = null; X.saveGame && X.saveGame(); }
  }
}

export function update(dt) {
  if (!bus) return;
  const f = X.focusPos(), near = d2(bus.pos, f) < 190;
  if (dj && near && bus.g.visible) X.animPerson(dj, 'dance', dt * (1 + FXS.hype * .6), 0);
  if (bubble && (bubbleT -= dt) <= 0) { dj.g.remove(bubble); bubble.material.map && bubble.material.map.dispose(); bubble.material.dispose(); bubble = null; }
  if (stage() < 2 && X.state.quest > X.questIdx('bus')) S().bus = 2;   // a save from before the bus existed: already past it
  if (stage() < 2) {
    bus.parked = !(b2bOn && inMission());   // stays parked (wherever Phoenix leaves it) until the mission is done; a B2B set in the mission rolls to the Man, one before it parties in place
    if (onBus() && stage() < 1) { S().bus = 1; setTimeout(() => say('Phoenix! Take the wheel. To the Man!'), 600); }
    if (b2bOn && !drop.on && inMission()) bus.target = X.MAN;   // the crew heads for the Man
    if (inMission() && !drop.on && (onBus() || b2bOn) && d2(bus.pos, X.MAN) < ARRIVE) startDrop();
  }
  else bus.parked = false;   // after the party DJ Stadenco cruises the playa like any art car
  if (drop.on) updateDrop(dt);
  FXS.laser = Math.max(0, FXS.laser - dt); bus.forceLasers = FXS.laser;
  flashStep(dt); FXS.strobe = Math.max(0, FXS.strobe - dt);
  updateParts(dt);
}
export function _build(ctx) { X = ctx; glowMats = []; return buildBus(); }   // the art gallery in test/gfx builds one bus on its own
export function _dbg() { return { bus, dj, park, drop, stage: stage(), FXS, b2b: b2bOn }; }
