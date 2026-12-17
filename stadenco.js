// Phoenix in the Dusty City — DJ Stadenco's bus: the biggest art car on the playa, and the first mission after the landing.
// A double-decker party bus with a wall of speakers, a DJ booth on the top deck, DJ Stadenco in bunny ears, a giant
// "DJ STADENCO" banner and a pair of glowing bunny ears on the roof. It is a normal art car (game.js addModuleArtCar):
// anyone can drive it, Space lights the turbo, Q changes the radio, F fires the flame cannons.
// Mission 'bus' (spliced into QUESTS right after the stadium landing): climb aboard outside the stadium, drive the party to
// the Man, and DJ Stadenco drops the beat. Progress lives in state.story.bus (0 not yet, 1 boarded, 2 done), so the save
// format does not change. Everything here uses Math.random, never the seeded rnd(), so the rest of the world stays identical.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

let X = null, bus = null, dj = null, park = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const BPM = 122;                      // Playa FM, the bus's station
const DECK = 4.1, LEN = 18, WID = 5;  // top deck height, length, width (the Dust Galleon is 12 m long)
const ARRIVE = 42;                    // metres from the Man where the drop starts
const drop = { on: false, t: 0, step: 0, tick: 0 };
const S = () => X.state.story;
const stage = () => S().bus || 0;
const onBus = () => !!bus && X.P.vehicle === bus;

// ================= the banner =================
function bannerTex(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#16062e'); bg.addColorStop(1, '#2b0b45');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // chaser bulbs around the edge
  const bulbs = ['#ffd23f', '#ff4fa8', '#46f1ff'];
  for (let x = 14, i = 0; x < w; x += 28, i++) for (const y of [10, h - 10]) { g.fillStyle = bulbs[i % 3]; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
  for (let y = 38, i = 0; y < h - 30; y += 28, i++) for (const x of [10, w - 10]) { g.fillStyle = bulbs[i % 3]; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
  // the name, as big as it fits
  let size = h * .62; g.font = `900 ${size}px Rubik, system-ui, sans-serif`;
  const text = 'DJ STADENCO', mw = w * .9; const tw = g.measureText(text).width; if (tw > mw) { size *= mw / tw; g.font = `900 ${size}px Rubik, system-ui, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const tg = g.createLinearGradient(w * .08, 0, w * .92, 0);
  tg.addColorStop(0, '#ff4fa8'); tg.addColorStop(.35, '#ffd23f'); tg.addColorStop(.65, '#b4ff39'); tg.addColorStop(1, '#46f1ff');
  g.lineJoin = 'round'; g.lineWidth = size * .14; g.strokeStyle = '#000'; g.strokeText(text, w / 2, h / 2 + size * .04);
  g.fillStyle = tg; g.fillText(text, w / 2, h / 2 + size * .04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let bannerMats = [];
function bannerMat(w, h) {
  const tex = bannerTex(w, h);
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .35, roughness: .6 });
  bannerMats.push(m); return m;
}

// ================= the bus =================
function buildBus() {
  const g = new THREE.Group(), mat = X.mat, neon = X.neon;
  const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (parent || g).add(o); return o; };
  const cyl = (rt, rb, h, m, x, y, z, seg, parent) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), m); o.position.set(x, y, z); o.castShadow = true; (parent || g).add(o); return o; };
  const paint = mat(0x2a1458, { roughness: .32, metalness: .55 }), black = mat(0x111114, { roughness: .55 }), chrome = mat(0xd8dce6, { roughness: .18, metalness: 1 });
  const tyre = mat(0x161616, { roughness: .9 }), glass = mat(0x0b1220, { roughness: .08, metalness: .85 });
  const anims = [];

  // chassis and six wheels (double rear axle)
  box(4.6, .8, LEN - 1, black, 0, 1.0, 0);
  for (const z of [6.2, -4.6, -6.4]) for (const x of [-WID / 2 + .05, WID / 2 - .05]) {
    const w = cyl(.78, .78, .55, tyre, x, .78, z, 20); w.rotation.z = Math.PI / 2;
    const hub = cyl(.34, .34, .58, chrome, x, .78, z, 12); hub.rotation.z = Math.PI / 2;
  }
  // lower body, roof deck, chrome trim and pink underglow
  box(WID, 2.6, LEN, paint, 0, 2.6, 0);
  box(WID + .1, .22, LEN + .1, black, 0, DECK - .1, 0);
  for (const x of [-WID / 2 - .03, WID / 2 + .03]) {
    box(.06, .09, LEN, chrome, x, 3.86, 0);
    box(.06, .12, LEN - .4, neon(0xff4fa8, 1.6), x, 1.33, 0);
  }
  // nose: windscreen, grille, headlights; tail: brake lights
  box(WID - .5, 1.25, .08, glass, 0, 3.15, LEN / 2 + .01);
  box(2.4, .7, .1, chrome, 0, 1.85, LEN / 2 + .02);
  for (const x of [-1.85, 1.85]) { const h = cyl(.28, .28, .12, neon(0xfff6d8, 2), x, 1.95, LEN / 2 + .04, 14); h.rotation.x = Math.PI / 2; }
  for (const x of [-2.05, 2.05]) box(.5, .35, .08, neon(0xff2a3a, 1.4), x, 1.8, -LEN / 2 - .02);

  // "DJ STADENCO" on both sides of the body, the back, and on top of the speaker wall (both faces)
  const side = bannerMat(2048, 256);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 1.92), side); p.position.set(s * (WID / 2 + .02), 2.55, -.2); p.rotation.y = s * Math.PI / 2; g.add(p); }
  const back = bannerMat(1024, 256);
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.12), back); p.position.set(0, 2.75, -LEN / 2 - .02); p.rotation.y = Math.PI; g.add(p); }

  // top deck: railing with posts and a cyan neon top rail
  for (let z = -LEN / 2 + .3; z <= LEN / 2 - .2; z += 1.5) for (const x of [-WID / 2 + .1, WID / 2 - .1]) cyl(.04, .04, 1.05, chrome, x, DECK + .52, z, 6);
  for (let x = -WID / 2 + .1; x <= WID / 2; x += 1.2) cyl(.04, .04, 1.05, chrome, x, DECK + .52, LEN / 2 - .2, 6);
  for (const x of [-WID / 2 + .1, WID / 2 - .1]) box(.08, .08, LEN - .4, neon(0x46f1ff, 1.3), x, DECK + 1.06, 0);
  box(WID - .2, .08, .08, neon(0x46f1ff, 1.3), 0, DECK + 1.06, LEN / 2 - .2);

  // ===== the wall of sound: 5 x 3 cabinets, two deep, cones on both faces; plus two side towers
  const cab = mat(0x0c0c0e, { roughness: .7 }), rim = mat(0x2a2a30, { roughness: .4, metalness: .6 });
  const WALL_Z = -7.95, WALL_D = 1.9;
  box(5 * .96, 3 * .96, WALL_D, cab, 0, DECK + 1.44, WALL_Z);
  const coneGeo = (() => {   // one speaker cone facing +Z, front at z=0: rim ring + cone + dust cap
    const parts = [];
    const r1 = new THREE.TorusGeometry(.38, .045, 6, 20); parts.push(r1);
    const cn = new THREE.CylinderGeometry(.36, .12, .16, 20, 1, true); cn.rotateX(-Math.PI / 2); cn.translate(0, 0, -.06); parts.push(cn);
    const cap = new THREE.SphereGeometry(.11, 10, 6, 0, TAU, 0, Math.PI / 2); cap.rotateX(Math.PI / 2); cap.translate(0, 0, -.02); parts.push(cap);
    return parts.map(p => p.index ? p.toNonIndexed() : p).map(p => { const q = new THREE.BufferGeometry(); q.setAttribute('position', p.attributes.position); q.setAttribute('normal', p.attributes.normal); return q; });
  })();
  const coneMat = mat(0x232328, { roughness: .5, metalness: .3 });
  function coneBank(spots, faceY) {   // spots: [x,y] on a plane; returns one merged mesh, front face at local z=0
    const geos = [];
    for (const [x, y] of spots) for (const p of coneGeo) { const q = p.clone(); q.translate(x, y, 0); geos.push(q); }
    const m = new THREE.Mesh(mergeGeometries(geos, false), coneMat); m.rotation.y = faceY; m.castShadow = true; return m;
  }
  const wallSpots = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) wallSpots.push([(i - 2) * .96, DECK + .48 + j * .96]);
  const pulse = [];
  { const f = coneBank(wallSpots, 0); f.position.z = WALL_Z + WALL_D / 2 + .01; g.add(f); pulse.push({ o: f, ax: 'z' });
    const b = coneBank(wallSpots, Math.PI); b.position.z = WALL_Z - WALL_D / 2 - .01; g.add(b); pulse.push({ o: b, ax: 'z' }); }
  for (const s of [-1, 1]) {   // side towers at mid deck, cones facing out over the crowd on the ground
    box(.95, 1.92, .95, cab, s * 1.95, DECK + .96, -2.6);
    const t = coneBank([[0, DECK + .48], [0, DECK + 1.44]], s * Math.PI / 2); t.position.set(s * (1.95 + .48), 0, -2.6);
    g.add(t); pulse.push({ o: t, ax: 'z' });
  }
  // the woofers in the body, low on each side behind the rear wheels
  for (const s of [-1, 1]) {
    const t = coneBank([[-7.9, 2.05], [-7.9, 3.05]].map(([z, y]) => [z * -s, y]), s * Math.PI / 2); t.position.set(s * (WID / 2 + .02), 0, 0); g.add(t); pulse.push({ o: t, ax: 'z' });
  }
  for (const p of pulse) { p.o.userData.pulse = true; }
  // rims on the wall front so it reads as cabinets, not one block
  for (let i = 0; i <= 5; i++) box(.04, 3 * .96, .04, rim, (i - 2.5) * .96, DECK + 1.44, WALL_Z + WALL_D / 2 + .03);
  for (let j = 0; j <= 3; j++) box(5 * .96, .04, .04, rim, 0, DECK + j * .96, WALL_Z + WALL_D / 2 + .03);

  // top banner on a chrome frame above the wall, facing forward and backward
  const top = bannerMat(2048, 448);
  const TB_Y = DECK + 2.88 + 1.05;
  for (const [z, ry] of [[WALL_Z + WALL_D / 2 + .02, 0], [WALL_Z - WALL_D / 2 - .02, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.4), top); p.position.set(0, TB_Y, z); p.rotation.y = ry; g.add(p); }
  box(6.5, 1.5, WALL_D - .08, black, 0, TB_Y, WALL_Z);
  box(6.7, .1, WALL_D, chrome, 0, TB_Y + .78, WALL_Z); box(6.7, .1, WALL_D, chrome, 0, TB_Y - .78, WALL_Z);

  // the roof sign: a giant pair of glowing bunny ears on top of the banner (they twitch to the beat)
  const earOut = neon(0xfff2fa, .3), earIn = neon(0xff4fa8, 1);
  const sphere = new THREE.SphereGeometry(1, 20, 14);
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 1.2, TB_Y + .85, WALL_Z); piv.rotation.z = -s * .2; g.add(piv);
    const o = new THREE.Mesh(sphere, earOut); o.scale.set(.85, 3.1, .32); o.position.y = 2.9; o.castShadow = true; piv.add(o);
    const i = new THREE.Mesh(sphere, earIn); i.scale.set(.5, 2.4, .2); i.position.set(0, 2.85, .2); piv.add(i);
    const i2 = new THREE.Mesh(sphere, earIn); i2.scale.set(.5, 2.4, .2); i2.position.set(0, 2.85, -.2); piv.add(i2);
    anims.push({ o: piv, k: 'wiggle', bx: 0, bz: piv.rotation.z, ph: s * 1.3 });
  }

  // DJ booth in front of the wall: table, neon front, two spinning turntables and a mixer
  const BOOTH_Z = -5.6;
  box(2.8, 1.05, .9, black, 0, DECK + .52, BOOTH_Z);
  box(2.8, .14, .04, neon(0xff4fa8, 2), 0, DECK + .8, BOOTH_Z + .47); box(2.8, .1, .04, neon(0x46f1ff, 2), 0, DECK + .3, BOOTH_Z + .47);
  for (const x of [-.85, .85]) {
    const plat = cyl(.36, .36, .06, mat(0x1d1d22, { roughness: .4, metalness: .5 }), x, DECK + 1.08, BOOTH_Z, 24);
    const rec = cyl(.3, .3, .02, neon(x < 0 ? 0xffd23f : 0xb4ff39, 1.1), 0, .045, 0, 20, plat); anims.push({ o: plat, k: 'spin' }); void rec;
  }
  box(.6, .08, .5, mat(0x30303a, { roughness: .4, metalness: .6 }), 0, DECK + 1.09, BOOTH_Z);
  box(2.2, .35, 1.1, black, 0, DECK + .17, -6.45);   // the DJ's riser, so DJ Stadenco stands tall behind the decks

  // truss over the booth with a mirror ball and the lasers
  for (const x of [-2.25, 2.25]) cyl(.07, .07, 3.05, chrome, x, DECK + 1.52, -4.7, 8);
  box(4.6, .14, .14, chrome, 0, DECK + 3.05, -4.7);
  for (const x of [-2.25, 2.25]) box(.14, .14, 2.5, chrome, x, DECK + 3.05, -5.95);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.4, 2), mat(0xe8e8f0, { roughness: .12, metalness: 1, flatShading: true })); ball.position.set(0, DECK + 2.62, -4.7); g.add(ball);
  cyl(.02, .02, .3, chrome, 0, DECK + 2.93, -4.7, 4); anims.push({ o: ball, k: 'spin' });
  const lasers = X.makeLasers ? X.makeLasers(6, [0x46f1ff, 0xff4fa8, 0xb4ff39], 120) : null;
  if (lasers) { lasers.position.set(0, DECK + 3.05, -4.7); g.add(lasers); }

  // four flame cannons at the corners of the top deck
  const poofers = [];
  for (const [x, z] of [[-2.05, 8.3], [2.05, 8.3], [-2.05, -3.6], [2.05, -3.6]]) {
    cyl(.17, .17, 1.1, chrome, x, DECK + .55, z, 10); cyl(.24, .24, .12, mat(0x222222), x, DECK + .06, z, 10);
    poofers.push([x, DECK + 1.15, z]);
  }

  const seat = [0, DECK, 6.6];
  const dancers = [[-1.4, DECK, 2.2], [1.3, DECK, 3.4], [0, DECK, .6], [-1.5, DECK, -1.6], [1.4, DECK, -1], [.4, DECK, 4.8], [-.9, DECK, -3.4]];

  // pulse the speakers on the beat and brighten the banners at night (game.js calls this for art cars near Phoenix)
  function update(dt, t, c) {
    const beat = t * BPM / 60, kick = Math.pow(Math.max(0, Math.cos((beat % 1) * TAU)), 10);
    const boost = drop.on ? (drop.step >= 2 ? 1.8 : 1.2) : 1;
    for (const p of pulse) p.o.scale.z = 1 + kick * 1.6 * boost;
    const k = (c && c.night) || 0;
    for (const m of bannerMats) m.emissiveIntensity = .3 + k * (.2 + kick * .12);   // readable at night, not a white blur under bloom
  }
  return { g, deck: DECK, seat, dancers, spot: null, poofers, anims, lasers, update, length: LEN, height: TB_Y + 6 };
}

// ================= DJ Stadenco: in the booth, in bunny ears =================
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
      // a headband joins them
      c.g.add(ear); head.attach(ear);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(hw * .5, hw * .035, 6, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xff4fa8, roughness: .5 }));
    band.position.set(0, top - hw * .42, cz); c.g.add(band); head.attach(band);
  }
  return c;
}
let bubble = null, bubbleT = 0;
function say(line) {
  if (!dj) return;
  if (bubble) { dj.g.remove(bubble); bubble.material.map && bubble.material.map.dispose(); bubble.material.dispose(); }
  bubble = X.makeBubble(line); bubble.position.set(0, 2.5, 1.6);   // in front of the booth, under the banner
  dj.g.add(bubble); bubbleT = 5;
}

// ================= placing it =================
// in line with the stadium's corner gate on the Man's side (stadium-local; +z faces the Man), 66 m from the centre and
// 99 m from the Man: from the pitch centre a straight run goes out through the gate to the bus (4 m clear), nothing is
// within 14 m of the spot, and the straight road to the Man is 7.8 m clear (scanned; the city is seeded, so it never moves)
export const PARK_LOCAL = [-57.9, 31.6];
function pickParking() {
  const w = X.stadWorld(PARK_LOCAL[0], PARK_LOCAL[1]); return new THREE.Vector3(w.x, 0, w.z);
}

export function initBus(ctx) {
  X = ctx; bannerMats = [];
  park = pickParking();
  const v = X.addModuleArtCar({ name: 'the DJ Stadenco Bus', artist: 'DJ Stadenco', type: 'stadenco', build: buildBus }, park.x, park.z);
  if (!v) return;
  bus = v; v.r = 8; v.station = 0; v.flareCol = 0xff4fa8; v.camMin = 22; v.stadenco = true; v.length = LEN;   // game.js treats a long car as a row of solid circles
  v.parked = true;   // updateArtCars leaves a parked car alone, so it waits here even on the title screen (update() runs only in play)
  v.heading = Math.atan2(X.MAN.x - park.x, X.MAN.z - park.z); v.g.rotation.y = v.heading;
  dj = buildDJ(); dj.g.position.set(0, DECK + .35, -6.45); v.g.add(dj.g);
}
export function busRef() { return bus; }
// startGame: until the mission is done the bus waits at its spot, nose to the Man, whatever happened before Start
export function parkBus() {
  if (!bus || stage() >= 2 || bus.driven) return;
  bus.parked = true; bus.speed = 0; bus.target = null; bus.turbo = null; bus.ghost = false;
  bus.pos.set(park.x, 0, park.z); bus.heading = Math.atan2(X.MAN.x - park.x, X.MAN.z - park.z); bus.g.rotation.set(0, bus.heading, 0);
}

// ================= the mission =================
export function quest() {
  return { id: 'bus', day: 'Thursday', title: 'Ride with DJ Stadenco',
    text: () => drop.on ? 'DJ Stadenco is dropping the beat!'
      : onBus() ? 'You’re driving the biggest art car on the playa! Take the party to the Man, the giant statue. Go slowly: art cars crawl at 5 mph.'
        : stage() >= 1 ? 'Get back on the DJ Stadenco bus (press E next to it) and drive the party to the Man.'
          : 'Hear that bass? DJ Stadenco’s giant party bus is parked outside the stadium. Leave through a corner gate, walk up to the bus and press E to climb aboard.',
    target: () => !bus ? null : onBus() ? X.MAN : bus.pos,
    done: () => stage() >= 2,
    reward() {
      X.addKarma(25, 'DJ Stadenco bus party'); X.earn && X.earn(100, 'DJ Stadenco’s bus party');
      setTimeout(() => X.toast('DJ Stadenco: “Phoenix! Best driver this bus ever had. She’s yours any time. Press Space for the turbo rockets.” Now head back to the stadium: the Stone Cup needs one more player.'), 2600);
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
      X.poof(bus);
      for (let i = 0; i < 5; i++) X.burst(p.x + R(-25, 25), R(30, 48), p.z + R(-25, 25), [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xffffff][i]);
      for (let a = 0; a < 20; a++) { const q = a / 20 * TAU; X.emitPuff(p.x + Math.sin(q) * 9, p.z + Math.cos(q) * 9, 2.6, .4); }
      say('WOOOOO!');
    }
  } else if (drop.step === 1) {
    if (drop.t > 3.6 && !drop.p2) { drop.p2 = 1; X.poof(bus); X.burst(p.x + R(-20, 20), R(35, 50), p.z + R(-20, 20), 0xffd23f); }
    if (drop.t > 4.3 && !drop.p3) { drop.p3 = 1; X.poof(bus); X.burst(p.x + R(-20, 20), R(35, 50), p.z + R(-20, 20), 0xff4fa8); X.burst(p.x + R(-20, 20), R(35, 50), p.z + R(-20, 20), 0x46f1ff); }
    if (drop.t > 6.2) { drop.step = 2; drop.on = false; drop.p2 = drop.p3 = 0; S().bus = 2; X.saveGame && X.saveGame(); }
  }
}

export function update(dt) {
  if (!bus) return;
  const f = X.focusPos(), near = d2(bus.pos, f) < 190;
  if (dj && near && bus.g.visible) X.animPerson(dj, 'dance', dt, 0);
  if (bubble && (bubbleT -= dt) <= 0) { dj.g.remove(bubble); bubble.material.map && bubble.material.map.dispose(); bubble.material.dispose(); bubble = null; }
  if (stage() < 2 && X.state.quest > X.questIdx('bus')) S().bus = 2;   // a save from before the bus existed: already past it
  if (stage() < 2) {
    bus.parked = true;   // stays parked (wherever Phoenix leaves it) until he is done with the mission
    if (onBus() && stage() < 1) { S().bus = 1; setTimeout(() => say('Phoenix! Take the wheel. To the Man!'), 600); }
    if (inMission() && !drop.on && onBus() && d2(bus.pos, X.MAN) < ARRIVE) startDrop();
  }
  else bus.parked = false;   // after the party DJ Stadenco cruises the playa like any art car
  if (drop.on) updateDrop(dt);
}
export function _dbg() { return { bus, dj, park, drop, stage: stage() }; }
