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
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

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
const FXS = { laser: 0, flash: 0, strobe: 0, hype: 0, screenT: 0, floorT: 0 };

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
function drawLED(t, kick) {
  const { g, c } = led, w = c.width, h = c.height, hue = (t * 40) % 360;
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, `hsl(${hue},85%,${14 + kick * 10}%)`); bg.addColorStop(1, `hsl(${(hue + 120) % 360},85%,${10 + kick * 8}%)`);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // a tunnel of rings pulsing out from the middle
  g.lineWidth = 6; for (let i = 0; i < 7; i++) { const r = ((t * 90 + i * 46) % 322); g.strokeStyle = `hsla(${(hue + i * 40) % 360},100%,60%,${.5 * (1 - r / 322)})`; g.beginPath(); g.ellipse(w / 2, h / 2, r * 1.6, r * .8, 0, 0, TAU); g.stroke(); }
  // an equalizer along the bottom
  const n = 24, bw = w / n; for (let i = 0; i < n; i++) { const v = (.25 + .75 * Math.abs(Math.sin(t * (2 + i * .37) + i))) * (.55 + .45 * kick) * (.6 + FXS.hype * .4); g.fillStyle = `hsl(${(hue + i * 12) % 360},100%,60%)`; g.fillRect(i * bw + 2, h - v * h * .42, bw - 4, v * h * .42); }
  // the name: DJ STADENCO, and PHOENIX B2B while Phoenix plays
  const two = b2bOn && Math.floor(t / 2.5) % 2 === 1;
  const text = two ? 'PHOENIX B2B' : 'DJ STADENCO', sub = two ? 'STADENCO' : b2bOn ? 'B2B PHOENIX' : 'ON THE PLAYA';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = h * .3 * (1 + kick * .06); g.font = `900 ${size}px Rubik, system-ui, sans-serif`;
  const tw = g.measureText(text).width; if (tw > w * .92) { size *= w * .92 / tw; g.font = `900 ${size}px Rubik, system-ui, sans-serif`; }
  g.lineWidth = size * .16; g.strokeStyle = '#000'; g.strokeText(text, w / 2, h * .38);
  const tg = g.createLinearGradient(0, 0, w, 0); tg.addColorStop(0, '#ff4fa8'); tg.addColorStop(.5, '#ffd23f'); tg.addColorStop(1, '#46f1ff');
  g.fillStyle = tg; g.fillText(text, w / 2, h * .38);
  g.font = `800 ${h * .1}px Rubik, system-ui, sans-serif`; g.fillStyle = '#fff'; g.fillText(sub, w / 2, h * .62);
  if (FXS.flash > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(.85, FXS.flash)})`; g.fillRect(0, 0, w, h); }
  led.t.needsUpdate = true;
}
function drawFloor(t, kick) {   // the dance floor: a grid of tiles chasing in colours
  const { g, c } = ledFloor, w = c.width, h = c.height, nx = 6, nz = 12, tw = w / nx, th = h / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const v = .5 + .5 * Math.sin(t * 3 + i * .9 + j * .6 + Math.sin(t + j) * 2), hue = (t * 60 + j * 22 + i * 30) % 360;
    g.fillStyle = FXS.strobe > 0 && Math.floor(t * 16) % 2 ? '#fff' : `hsl(${hue},95%,${12 + v * 40 + kick * 12}%)`;
    g.fillRect(i * tw + 2, j * th + 2, tw - 4, th - 4);
  }
  ledFloor.t.needsUpdate = true;
}

// ================= the bus =================
function buildBus() {
  const g = new THREE.Group(), mat = X.mat, neon = X.neon;
  const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (parent || g).add(o); return o; };
  const cyl = (rt, rb, h, m, x, y, z, seg, parent) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), m); o.position.set(x, y, z); o.castShadow = true; (parent || g).add(o); return o; };
  const plane = (w, h, m, x, y, z, ry, parent) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry || 0; (parent || g).add(o); return o; };
  const paint = mat(0x2a1458, { roughness: .3, metalness: .6 }), black = mat(0x111114, { roughness: .55 }), chrome = mat(0xd8dce6, { roughness: .16, metalness: 1 });
  const gold = mat(0xffc531, { roughness: .25, metalness: 1 }), tyre = mat(0x161616, { roughness: .9 }), glass = mat(0x0b1220, { roughness: .08, metalness: .85 });
  const cab = mat(0x0c0c0e, { roughness: .7 }), rim = mat(0x2a2a30, { roughness: .4, metalness: .6 });
  const anims = [], pulse = [], heads = [];
  const L = LEN / 2, W = WID / 2;

  // chassis and eight wheels (a steering axle up front, three at the back)
  box(5.6, .9, LEN - 1.6, black, 0, 1.15, 0);
  for (const z of [L - 3.2, -L + 7.6, -L + 5.4, -L + 3.2]) for (const x of [-W + .1, W - .1]) {
    const w = cyl(.96, .96, .7, tyre, x, .96, z, 22); w.rotation.z = Math.PI / 2;
    const hub = cyl(.42, .42, .74, chrome, x, .96, z, 12); hub.rotation.z = Math.PI / 2;
  }
  // the body: purple paint, a gold belt line, a row of glowing windows, chrome trim, pink underglow
  box(WID, DECK - 1.4, LEN, paint, 0, 1.4 + (DECK - 1.4) / 2, 0);
  box(WID + .1, .24, LEN + .1, black, 0, DECK - .1, 0);
  for (const s of [-1, 1]) {
    const x = s * (W + .02);
    box(.06, .12, LEN, gold, x, 2.35, 0); box(.06, .1, LEN, chrome, x, DECK - .3, 0);
    box(.05, .78, LEN - 3.4, neon(0x9b6bff, 1.2), x, 3.55, -.6);                              // the windows, lit from inside
    for (let z = -L + 2.2; z < L - 2; z += 1.55) box(.08, .82, .12, black, x + s * .01, 3.55, z);  // mullions
    box(.06, .14, LEN - .6, neon(0xff4fa8, 1.8), x, 1.42, 0);                                // underglow
    for (let z = -L + .5, i = 0; z <= L - .5; z += .62, i++) {                                // chaser bulbs along the roof line
      const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), neon([0xffd23f, 0xff4fa8, 0x46f1ff][i % 3], 2)); b.position.set(x + s * .04, DECK - .5, z); g.add(b);
    }
  }
  // the LED marquee on both sides: the name scrolling past
  marquee = canvasTex(1024, 96);
  { const { g: m, c } = marquee; m.fillStyle = '#0a0418'; m.fillRect(0, 0, c.width, c.height); m.font = '900 62px Rubik, system-ui, sans-serif'; m.textBaseline = 'middle';
    const words = ['DJ STADENCO', '✦', 'THE BEST BUS ON THE PLAYA', '✦']; let x = 10;
    for (let i = 0; i < words.length; i++) { m.fillStyle = ['#ffd23f', '#ff4fa8', '#46f1ff', '#b4ff39'][i]; m.fillText(words[i], x, 50); x += m.measureText(words[i]).width + 24; }
    marquee.t.wrapS = THREE.RepeatWrapping; marquee.t.repeat.set(2, 1); marquee.t.needsUpdate = true; }
  const mq = glowMat(marquee.t, .6);
  for (const s of [-1, 1]) plane(LEN - 4, .85, mq, s * (W + .04), 2.75, -.4, s * Math.PI / 2);
  // the nose: windscreen, chrome grille, headlights, a neon bunny face; the tail: brake lights and the bass bins
  box(WID - .6, 1.5, .08, glass, 0, 3.4, L + .01);
  box(3.2, .8, .1, chrome, 0, 1.95, L + .02);
  for (const x of [-2.4, 2.4]) { const h = cyl(.32, .32, .12, neon(0xfff6d8, 2), x, 2.05, L + .04, 14); h.rotation.x = Math.PI / 2; }
  { const face = new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 8, 28), neon(0xff4fa8, 2.2)); face.position.set(0, 2.3, L + .06); g.add(face);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(.5, .07, 8, 24), neon(0xff4fa8, 2.2)); e.scale.set(.32, 1, 1); e.position.set(s * .28, 3.05, L + .06); e.rotation.z = -s * .18; g.add(e);
      const eye = new THREE.Mesh(new THREE.CircleGeometry(.08, 12), neon(0x46f1ff, 2.5)); eye.position.set(s * .2, 2.38, L + .07); g.add(eye); } }
  for (const x of [-2.6, 2.6]) box(.6, .4, .08, neon(0xff2a3a, 1.6), x, 1.9, -L - .02);
  const back = glowMat(bannerTex(1024, 256), .35);
  plane(5.2, 1.3, back, 0, 3.6, -L - .02, Math.PI);

  // ===== the top deck =====
  // the dance floor up front, lit tile by tile
  ledFloor = canvasTex(96, 192);
  { const fl = plane(WID - .7, 10.6, glowMat(ledFloor.t, .9), 0, DECK + .03, 5.9); fl.rotation.x = -Math.PI / 2; fl.rotation.z = 0; fl.receiveShadow = true; }
  // railing with chrome posts and a cyan neon top rail (open at the back of the stage, where the DJs look out)
  for (let z = -L + .3; z <= L - .2; z += 1.5) for (const x of [-W + .1, W - .1]) cyl(.045, .045, 1.1, chrome, x, DECK + .55, z, 6);
  for (let x = -W + .1; x <= W; x += 1.2) cyl(.045, .045, 1.1, chrome, x, DECK + .55, L - .2, 6);
  for (const x of [-W + .1, W - .1]) box(.09, .09, LEN - .4, neon(0x46f1ff, 1.4), x, DECK + 1.1, 0);
  box(WID - .2, .09, .09, neon(0x46f1ff, 1.4), 0, DECK + 1.1, L - .2);
  // a lighting truss over the dance floor: two mirror balls, moving heads and the lasers
  const TR_Z = 2.2, TR_Y = DECK + 4.2;
  for (const x of [-W + .25, W - .25]) { cyl(.09, .09, 4.2, chrome, x, DECK + 2.1, TR_Z, 8); cyl(.09, .09, 4.2, chrome, x, DECK + 2.1, TR_Z - 1.2, 8); }
  for (const z of [TR_Z, TR_Z - 1.2]) box(WID - .3, .16, .16, chrome, 0, TR_Y, z);
  for (let x = -W + .6; x < W - .4; x += .7) box(.05, .05, 1.2, chrome, x, TR_Y, TR_Z - .6);
  for (const x of [-1.5, 1.5]) {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 2), mat(0xe8e8f0, { roughness: .12, metalness: 1, flatShading: true })); ball.position.set(x, TR_Y - .75, TR_Z - .6); g.add(ball);
    cyl(.02, .02, .3, chrome, x, TR_Y - .16, TR_Z - .6, 4); anims.push({ o: ball, k: 'spin' });
  }
  for (const x of [-2.6, -.4, .4, 2.6]) {   // moving heads: they sweep to the beat (update below)
    const piv = new THREE.Group(); piv.position.set(x, TR_Y - .2, TR_Z - .6); g.add(piv);
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(.34, .36, .3), black); yoke.position.y = -.2; piv.add(yoke);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .05, 12), neon([0xff4fa8, 0x46f1ff, 0xb4ff39, 0xffd23f][heads.length], 3)); lens.position.set(0, -.39, 0); piv.add(lens);
    heads.push({ o: piv, ph: heads.length * 1.3 });
  }
  const lasers = X.makeLasers ? X.makeLasers(10, [0x46f1ff, 0xff4fa8, 0xb4ff39, 0xffd23f], 150) : null;
  if (lasers) { lasers.position.set(0, TR_Y - .1, TR_Z - .6); g.add(lasers); }

  // ===== the DJ stage at the back =====
  box(WID - .3, .5, L + WALL_Z + .2, black, 0, DECK + .25, (-L + WALL_Z) / 2);           // the riser
  box(WID - .3, .08, .08, neon(0xff4fa8, 2), 0, DECK + .48, WALL_Z + .02);
  box(WID - .3, .08, .08, neon(0x46f1ff, 2), 0, DECK + .48, -L + .1);
  // the giant LED screen behind the decks (both faces), on a black frame with a gold edge
  led = canvasTex(512, 256);
  const ledM = glowMat(led.t, 1.1), SW = WID - .4, SH = 3.9, SY = STAGE + .55 + SH / 2;
  box(SW + .3, SH + .3, .36, black, 0, SY, WALL_Z);
  plane(SW, SH, ledM, 0, SY, WALL_Z - .19, Math.PI); plane(SW, SH, ledM, 0, SY, WALL_Z + .19, 0);
  for (const y of [SY - SH / 2 - .16, SY + SH / 2 + .16]) box(SW + .4, .08, .42, gold, 0, y, WALL_Z);
  for (const s of [-1, 1]) box(.08, SH + .4, .42, gold, s * (SW / 2 + .18), SY, WALL_Z);
  // the name above the screen, both ways, and the bunny ears on top
  const top = glowMat(bannerTex(2048, 420), .35), TB_Y = SY + SH / 2 + .95;
  plane(SW, 1.2, top, 0, TB_Y, WALL_Z - .2, Math.PI); plane(SW, 1.2, top, 0, TB_Y, WALL_Z + .2, 0);
  box(SW + .1, 1.3, .36, black, 0, TB_Y, WALL_Z);
  const earOut = neon(0xfff2fa, .35), earIn = neon(0xff4fa8, 1.2), sphere = new THREE.SphereGeometry(1, 20, 14);
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 1.5, TB_Y + .6, WALL_Z); piv.rotation.z = -s * .2; g.add(piv);
    const o = new THREE.Mesh(sphere, earOut); o.scale.set(1.05, 3.8, .4); o.position.y = 3.5; o.castShadow = true; piv.add(o);
    for (const z of [.25, -.25]) { const i = new THREE.Mesh(sphere, earIn); i.scale.set(.62, 3, .22); i.position.set(0, 3.45, z); piv.add(i); }
    anims.push({ o: piv, k: 'wiggle', bx: 0, bz: piv.rotation.z, ph: s * 1.3 });
  }
  // the booth: a long table facing the crowd behind the bus, four CDJs and a mixer, neon along its front
  const TB_Z = BOOTH_Z - 1.05;
  box(4.6, 1.05, .95, black, 0, STAGE + .52, TB_Z);
  box(4.6, .12, .04, neon(0xff4fa8, 2.2), 0, STAGE + .82, TB_Z - .49); box(4.6, .1, .04, neon(0x46f1ff, 2.2), 0, STAGE + .3, TB_Z - .49);
  { const sg = glowMat(bannerTex(1024, 200), .5); plane(3.4, .62, sg, 0, STAGE + .56, TB_Z - .5, Math.PI); }
  for (const x of [-1.75, -.95, .95, 1.75]) {
    box(.62, .1, .66, mat(0x1d1d22, { roughness: .4, metalness: .5 }), x, STAGE + 1.1, TB_Z);
    const jog = cyl(.22, .22, .04, neon(x < 0 ? 0xffd23f : 0xb4ff39, 1.3), x, STAGE + 1.17, TB_Z + .05, 20); anims.push({ o: jog, k: 'spin' });
  }
  box(.7, .1, .6, mat(0x30303a, { roughness: .4, metalness: .6 }), 0, STAGE + 1.1, TB_Z);
  for (let i = 0; i < 6; i++) { const k = cyl(.035, .035, .06, neon([0xff4fa8, 0x46f1ff, 0xffd23f][i % 3], 2), -.2 + (i % 3) * .2, STAGE + 1.18, TB_Z - .15 + Math.floor(i / 3) * .3, 8); void k; }
  // two speaker stacks at the back corners, cones facing the crowd and out to the sides; CO2 jets on top
  const coneGeo = (() => {   // one speaker cone facing +Z, front at z=0: rim ring + cone + dust cap
    const parts = [];
    parts.push(new THREE.TorusGeometry(.38, .045, 6, 20));
    const cn = new THREE.CylinderGeometry(.36, .12, .16, 20, 1, true); cn.rotateX(-Math.PI / 2); cn.translate(0, 0, -.06); parts.push(cn);
    const cap = new THREE.SphereGeometry(.11, 10, 6, 0, TAU, 0, Math.PI / 2); cap.rotateX(Math.PI / 2); cap.translate(0, 0, -.02); parts.push(cap);
    return parts.map(p => p.index ? p.toNonIndexed() : p).map(p => { const q = new THREE.BufferGeometry(); q.setAttribute('position', p.attributes.position); q.setAttribute('normal', p.attributes.normal); return q; });
  })();
  const coneMat = mat(0x232328, { roughness: .5, metalness: .3 });
  function coneBank(spots, faceY, sc) {   // spots: [x,y] on a plane; one merged mesh, front face at local z=0
    const geos = [];
    for (const [x, y] of spots) for (const p of coneGeo) { const q = p.clone(); if (sc) q.scale(sc, sc, sc); q.translate(x, y, 0); geos.push(q); }
    const m = new THREE.Mesh(mergeGeometries(geos, false), coneMat); m.rotation.y = faceY; m.castShadow = true; return m;
  }
  const STK_Z = -L + 1.6;
  for (const s of [-1, 1]) {
    const x = s * STK_X;
    box(1.8, .5, 1.9, black, x, DECK + .25, STK_Z); box(1.8, .08, .08, neon(0xff4fa8, 2), x, DECK + .48, STK_Z - .96);   // the wing it stands on
    box(1.5, 3 * .96, 1.6, cab, x, STAGE + 1.44, STK_Z);
    const spots = []; for (let j = 0; j < 3; j++) spots.push([0, STAGE + .48 + j * .96]);
    const f = coneBank(spots.flatMap(([a, y]) => [[a - .38, y], [a + .38, y]]), Math.PI, .95); f.position.set(x, 0, STK_Z - .81); g.add(f); pulse.push(f);
    const sd = coneBank(spots, s * Math.PI / 2); sd.position.set(x + s * .76, 0, STK_Z); g.add(sd); pulse.push(sd);
    for (let j = 0; j <= 3; j++) box(1.52, .04, .04, rim, x, STAGE + j * .96, STK_Z - .82);
    cyl(.12, .16, .5, chrome, x, STAGE + 2.88 + .25, STK_Z, 10);   // a CO2 jet (BUS_CO2)
    // a line of bass bins low on the back of the body
    const bb = coneBank([[-1.5 * s - .6, 2.1], [-1.5 * s + .6, 2.1]], Math.PI, 1.3); bb.position.set(0, 0, -L - .03); g.add(bb); pulse.push(bb);
    // confetti cannons on top of the screen frame, aimed up and out over the crowd
    const cc = cyl(.16, .2, .9, gold, s * (SW / 2 + .2), SY + SH / 2 + .5, WALL_Z - .3, 10); cc.rotation.x = -.5;   // (BUS_CONF)
  }
  for (const p of pulse) p.userData.pulse = true;
  // six flame cannons along the deck edges
  const poofers = [];
  for (const [x, z] of [[-W + .3, L - 1.4], [W - .3, L - 1.4], [-W + .3, 1.2], [W - .3, 1.2], [-W + .3, -L + 3.4], [W - .3, -L + 3.4]]) {
    cyl(.18, .18, 1.2, chrome, x, DECK + .6, z, 10); cyl(.26, .26, .12, mat(0x222222), x, DECK + .06, z, 10);
    poofers.push([x, DECK + 1.25, z]);
  }

  const seat = [0, DECK, SEAT_Z];
  const dancers = [[-1.6, DECK, 3.6], [1.5, DECK, 4.4], [0, DECK, 2.2], [-.7, DECK, 6.2], [.9, DECK, 7.2], [-1.9, DECK, 8.2], [2, DECK, 9], [.1, DECK, 9.6], [-1.2, DECK, 5], [2.2, DECK, 6.3], [-2.3, DECK, 1.4], [2.3, DECK, 2.4]];

  // every frame near Phoenix (game.js calls this for art cars within 160 m): speakers and lights to the beat, the screens redrawn
  let ledAcc = 0, floorAcc = 0;
  function update(dt, t, c) {
    const kick = kickNow(t), boost = drop.on ? (drop.step >= 2 ? 1.8 : 1.2) : 1 + FXS.hype * .4;
    for (const p of pulse) p.scale.z = 1 + kick * 1.6 * boost;
    for (const h of heads) { h.o.rotation.x = Math.sin(t * 1.3 + h.ph) * .7; h.o.rotation.z = Math.cos(t * .9 + h.ph) * .55; }
    const k = (c && c.night) || 0;
    for (const m of glowMats) m.emissiveIntensity = m.userData.k * (.55 + k * .65) + kick * .06 + (m === ledM && FXS.flash > 0 ? FXS.flash : 0);
    marquee.t.offset.x = (t * .05) % 1;
    ledAcc += dt; if (ledAcc > 1 / 14) { ledAcc = 0; drawLED(t, kick); }
    floorAcc += dt; if (floorAcc > 1 / 10) { floorAcc = 0; drawFloor(t, kick); }
  }
  return { g, deck: DECK, seat, dancers, spot: null, poofers, anims, lasers, update, length: LEN, height: TB_Y + 8 };
}
// the kick of the beat that is playing (0..1, peaks on each beat): from the music clock when there is music, else 122 BPM
function kickNow(t) {
  const A = X && X.audio; let ph;
  if (A && A.ctx && A.beatT && A.musicLevel > .01) { const bl = 60 / ((X.STATIONS && X.STATIONS[A.station] && X.STATIONS[A.station].bpm) || BPM); ph = ((A.ctx.currentTime - A.beatT) / bl) % 1; if (ph < 0) ph += 1; }
  else ph = (t * BPM / 60) % 1;
  return Math.pow(Math.max(0, Math.cos(ph * TAU)), 10);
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
  else if (kind === 'flash') FXS.flash = Math.max(FXS.flash, .9);
  else if (kind === 'strobe') FXS.strobe = Math.max(FXS.strobe, 1.6);
  else if (kind === 'co2') {
    for (const q of bus.co2 || []) { toWorld(q[0], q[1], q[2], _e);
      emit(parts.co2, _e, Math.round(60 * power), () => [R(-1.2, 1.2) + back[0] * R(0, 3), R(14, 24), R(-1.2, 1.2) + back[1] * R(0, 3)], () => { const v = R(.85, 1); return [v, v, v * 1.05]; }, () => R(.9, 1.6)); }
    X.sfx.hiss && X.sfx.hiss();
  } else if (kind === 'confetti') {
    for (const q of bus.confetti || []) { toWorld(q[0], q[1], q[2], _e);
      emit(parts.conf, _e, Math.round(300 * power), () => [back[0] * R(4, 13) + R(-4, 4), R(9, 18), back[1] * R(4, 13) + R(-4, 4)], () => CONF[(Math.random() * CONF.length) | 0], () => R(4, 7)); }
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
  FXS.flash = Math.max(0, FXS.flash - dt * 2.5); FXS.strobe = Math.max(0, FXS.strobe - dt);
  updateParts(dt);
}
export function _dbg() { return { bus, dj, park, drop, stage: stage(), FXS, b2b: b2bOn }; }
