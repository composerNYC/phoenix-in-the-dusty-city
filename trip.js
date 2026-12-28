// Phoenix in the Dusty City — Magic mushrooms (REVIEW 75).
// Seven patches of glowing mushrooms grow on the open playa round the Man. E eats one, and for a minute the whole game
// trips: the sky turns into the Starry Night (fx.js SKY_FRAG, uTrip), the picture breathes, swirls and cycles colour on
// the beat (fx.js GRADE_FRAG, uTrip/uPulse), everything leaves rainbow trails (the feedback pass below), glowing
// spirals, eyes and stars float round Phoenix, chimes ring on the beat and Phoenix has thoughts.
// A patch grows back 4 game hours after it is eaten (state.story.shrooms, saved with the story).
// Hooks in game.js: initTrip(ctx) at boot (after the obstacle grid), update(dt) each frame, prompt()/interact() for E,
// post(renderer, rt) inside the grade pass (returns the target the grade should read), resize(w, h), places() for the map.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE } from './gfx/look.js?v=5';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';
import { FullScreenQuad } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/Pass.js/+esm';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const LEN = 60;                     // seconds of trip
const ONSET = 6, COMEDOWN = 12;            // ease in, ease out
const REGROW = 4;                          // game hours until an eaten patch grows back
const REACH = 4.2;                         // metres from a patch's centre to eat
const N_PATCH = 7;

const T = { trailK: 1, on: false, t: 0, lvl: 0, pulse: 0, fresh: false, thoughtT: 0, chimeBeat: -1, said: {} };
let patches = [], flies = null, floaters = null, quad = null, histA = null, histB = null, trailMat = null;
const S = () => { const s = X.state.story; if (!s.shrooms) s.shrooms = { eaten: [], trips: 0 }; return s.shrooms; };
const onFoot = () => { const P = X.P; return !P.vehicle && !P.flying && !P.sky && !P.ride && !P.hidden; };

export const active = () => T.on;
export const level = () => T.lvl;

// ======================================================================= the mushrooms
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a red cap with white dots (the fairy-tale toadstool), and the glowing kind in two colours with paler spots
function capTex(base, dot) {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = 8 + Math.random() * (h * .8), r = 4 + Math.random() * 9;
      g.fillStyle = dot; g.beginPath(); g.ellipse(x, y, r, r * .8, 0, 0, TAU); g.fill(); }
  });
}
function glowTex(inner, outer) {
  return canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(.4, outer); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
}
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const red = capTex('#d8202e', '#fff6e8'), vio = capTex('#7a3cff', '#e0c8ff'), teal = capTex('#16c9c0', '#d8fff8');
  MATS = {
    stem: new THREE.MeshStandardMaterial({ color: 0xf1e6cc, roughness: .85 }),
    caps: [
      new THREE.MeshStandardMaterial({ map: red, emissiveMap: red, emissive: 0xffffff, emissiveIntensity: .15, roughness: .55 }),
      new THREE.MeshStandardMaterial({ map: vio, emissiveMap: vio, emissive: 0xffffff, emissiveIntensity: .5, roughness: .45 }),
      new THREE.MeshStandardMaterial({ map: teal, emissiveMap: teal, emissive: 0xffffff, emissiveIntensity: .5, roughness: .45 }),
    ],
    pool: new THREE.MeshBasicMaterial({ map: glowTex('rgba(200,120,255,.9)', 'rgba(90,60,255,.35)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  };
  return MATS;
}
function buildPatch(x, z) {
  const M = mats(), g = new THREE.Group(); g.position.set(x, 0, z);
  const stems = [], caps = [[], [], []];
  const n = 8 + (Math.random() * 5 | 0);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, r = i === 0 ? 0 : R(.8, 3.2), mx = Math.sin(a) * r, mz = Math.cos(a) * r;
    const big = i === 0 ? 1.7 : i < 3 ? R(1, 1.35) : R(.45, .95);      // one king mushroom in the middle
    const sh = .9 * big, cr = .55 * big, lean = R(-.18, .18), lean2 = R(-.18, .18);
    const st = new THREE.CylinderGeometry(cr * .32, cr * .45, sh, 9); st.translate(0, sh / 2, 0);
    const cap = new THREE.SphereGeometry(cr, 16, 8, 0, TAU, 0, Math.PI / 2); cap.scale(1, .62, 1); cap.translate(0, sh * .96, 0);
    const gill = new THREE.CircleGeometry(cr * .97, 16); gill.rotateX(Math.PI / 2); gill.translate(0, sh * .96, 0);
    for (const q of [st, cap, gill]) { q.rotateZ(lean); q.rotateX(lean2); q.translate(mx, 0, mz); }
    stems.push(st, gill); caps[i === 0 ? 1 + (Math.random() * 2 | 0) : Math.random() < .45 ? 0 : 1 + (Math.random() * 2 | 0)].push(cap);
  }
  const sm = new THREE.Mesh(mergeGeometries(stems, false), M.stem); sm.castShadow = true; g.add(sm);
  caps.forEach((l, k) => { if (!l.length) return; const m = new THREE.Mesh(mergeGeometries(l, false), M.caps[k]); m.castShadow = true; g.add(m); });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), M.pool); pool.rotation.x = -Math.PI / 2; pool.position.y = .04; pool.renderOrder = 2; g.add(pool);
  return { g, pool, pos: g.position, eaten: false, grow: 1 };
}
// seven patches on clear playa round the Man, from close by out to the open playa (the same spots every game)
const SPOTS = [[1.2, 70], [3.4, 120], [5.3, 92], [7, 150], [8.6, 64], [10.2, 135], [11.6, 105]];
export function initTrip(ctx) {
  X = ctx;
  for (let i = 0; i < N_PATCH; i++) {
    const [h, r] = SPOTS[i], p = X.clockPos(h, r), f = X.freeSpot(p.x, p.z, 4.5);
    const pt = buildPatch(f[0], f[1]); pt.i = i; X.scene.add(pt.g); patches.push(pt);
  }
  // fireflies / spores: a few glowing dots drifting over each patch
  const per = 12, pos = new Float32Array(N_PATCH * per * 3), col = new Float32Array(N_PATCH * per * 3);
  const C = [[.75, .5, 1], [.3, 1, .9], [1, .85, .4]];
  for (let i = 0; i < N_PATCH * per; i++) { const c = C[i % 3]; col.set(c, i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  flies = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,.35)'), size: .45, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  flies.frustumCulled = false; flies.userData.ph = Array.from({ length: N_PATCH * per }, () => [R(0, TAU), R(.4, 2.2), R(.3, 1.6), R(.5, 1.4)]);
  X.scene.add(flies);
  buildFloaters();
  // the trails: two buffers the picture is blended into, frame after frame
  trailMat = new THREE.ShaderMaterial({
    uniforms: { tCur: { value: null }, tPrev: { value: null }, uKeep: { value: 0 }, uGlow: { value: 0 }, uZoom: { value: 1 }, uSpin: { value: 0 }, uHue: { value: 0 }, uFresh: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tCur, tPrev; uniform float uKeep, uGlow, uZoom, uSpin, uHue, uFresh; varying vec2 vUv;
      vec3 hueRot(vec3 c, float a){ const vec3 k = vec3(.57735); float ca = cos(a); return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1. - ca); }
      void main(){
        vec3 c = texture2D(tCur, vUv).rgb;
        if (uFresh > .5) { gl_FragColor = vec4(c, 1.); return; }
        vec2 q = vUv - .5; float s = sin(uSpin), co = cos(uSpin); q = vec2(co * q.x - s * q.y, s * q.x + co * q.y) * uZoom;
        vec3 p = texture2D(tPrev, q + .5).rgb;
        gl_FragColor = vec4(max(mix(c, clamp(hueRot(p, uHue), 0., 1.), uKeep), p * uGlow), 1.);   // ghosts drift through the rainbow; lights leave bright streaks
      }`,
    depthTest: false, depthWrite: false });
  quad = new FullScreenQuad(trailMat);
  const opt = { type: THREE.HalfFloatType, depthBuffer: false };
  histA = new THREE.WebGLRenderTarget(1, 1, opt); histB = new THREE.WebGLRenderTarget(1, 1, opt);
  syncPatches();
}
export function resize(w, h) { if (histA) { histA.setSize(w, h); histB.setSize(w, h); } }

// ======================================================================= things floating in the air
function floaterTex(kind) {
  return canvasTex(256, 256, (g, w) => {
    const c = w / 2; g.translate(c, c); g.lineCap = 'round';
    if (kind === 'spiral') {   // a rainbow spiral
      for (let i = 0; i < 520; i++) { const a = i * .055, r = 4 + i * .2; g.fillStyle = `hsl(${(i * 1.4) % 360},100%,62%)`; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2 + i * .016, 0, TAU); g.fill(); }
    } else if (kind === 'eye') {   // a friendly glowing eye
      g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(0, 0, 112, 62, 0, 0, TAU); g.fill();
      const gr = g.createRadialGradient(0, 0, 4, 0, 0, 52); gr.addColorStop(0, '#8af'); gr.addColorStop(.6, '#3a2cff'); gr.addColorStop(1, '#ff3cc8');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 52, 0, TAU); g.fill(); g.fillStyle = '#050010'; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-14, -16, 8, 0, TAU); g.fill();
    } else if (kind === 'star') {   // a Van Gogh star: a yellow core in rings of light
      for (let r = 120; r > 10; r -= 14) { g.strokeStyle = `rgba(255,${200 + (r % 3) * 20},80,${.18 + (120 - r) / 260})`; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill();
    } else if (kind === 'shroom') {   // a smiling mushroom
      g.fillStyle = '#ff3a5a'; g.beginPath(); g.ellipse(0, -10, 100, 70, 0, Math.PI, TAU); g.fill();
      g.fillStyle = '#fff'; for (const [x, y, r] of [[-50, -40, 14], [10, -60, 16], [56, -34, 12], [-10, -30, 9]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      g.fillStyle = '#fff3dc'; g.fillRect(-36, -10, 72, 96);
      g.fillStyle = '#201018'; g.beginPath(); g.arc(-15, 22, 7, 0, TAU); g.arc(15, 22, 7, 0, TAU); g.fill();
      g.strokeStyle = '#201018'; g.lineWidth = 5; g.beginPath(); g.arc(0, 38, 16, .2, Math.PI - .2); g.stroke();
    } else {   // a flower of light
      for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU); g.fillStyle = `hsla(${i * 45},100%,65%,.85)`; g.beginPath(); g.ellipse(0, -62, 26, 56, 0, 0, TAU); g.fill(); g.restore(); }
      g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
    }
  });
}
function buildFloaters() {
  const kinds = ['spiral', 'eye', 'star', 'shroom', 'flower'], texs = kinds.map(floaterTex);
  floaters = new THREE.Group(); floaters.visible = false; floaters.userData.list = [];
  for (let i = 0; i < 34; i++) {
    const k = i % kinds.length, m = new THREE.SpriteMaterial({ map: texs[k], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
    const s = new THREE.Sprite(m); s.renderOrder = 60;
    floaters.add(s);
    floaters.userData.list.push({ s, k: kinds[k], a: R(0, TAU), r: R(15, 50), y: R(4, 28), sp: R(-.25, .25) || .1, bob: R(0, TAU), size: k === 0 ? R(2.5, 5) : k === 2 ? R(1.4, 2.8) : R(1.8, 3.8), spin: R(-1, 1) });
  }
  X.scene.add(floaters);
}

// ======================================================================= eating, and the trip
function nearPatch() {
  if (!onFoot()) return null; let best = null, bd = REACH;
  for (const p of patches) { if (p.eaten) continue; const d = d2(p.pos, X.P.pos); if (d < bd) { bd = d; best = p; } }
  return best;
}
export function prompt() {
  const p = nearPatch(); if (!p) return null;
  return T.on ? 'Magic mushrooms · Phoenix is still seeing the stars' : '<kbd>E</kbd>Eat a magic mushroom';
}
export function interact() {
  const p = nearPatch(); if (!p) return;
  if (T.on) { X.toast('One is plenty. The sky is still swirling.'); return; }
  p.eaten = true; S().eaten[p.i] = X.state.time; S().trips = (S().trips || 0) + 1;
  X.oneShot && X.oneShot(X.player, 'Interact', .8);
  X.sfx.chime && X.sfx.chime();
  X.toast(pick(['Phoenix eats a little glowing mushroom. It tastes like dust and moonlight…', 'Phoenix nibbles the king mushroom. Earthy. Slightly sparkly. Uh-oh…', 'Phoenix eats a mushroom. Somewhere, a cello starts to hum…']));
  start();
  X.saveGame && X.saveGame();
}
export function start() {
  Object.assign(T, { on: true, t: 0, fresh: true, thoughtT: 9, said: {} });
  floaters.visible = true;
  X.state.stats.trips = (X.state.stats.trips || 0) + 1;
  setTimeout(() => { if (T.on) X.stuntText('WHOA…', 'The playa is breathing'); }, 4200);
  setTimeout(() => { if (T.on && T.t > 10) X.toast('The sky turned into a painting. The stars have halos. Everything leaves trails. (It lasts about a minute.)'); }, 12000);
}
export function stop() {
  if (!T.on) return; T.on = false; T.lvl = 0; floaters.visible = false; setUniforms(0, 0);
  X.toast('The colours settle. The playa is still beautiful, just a little less melty.');
}
const THOUGHTS = ['“The Man is waving at me…”', '“I can hear the colours.”', '“Is the ground breathing, or is it me?”', '“The stars are swirling. Vincent was right!”',
  '“Every art car is my friend.”', '“My feathers are leaving rainbows.”', '“The dust is made of tiny stars…”', '“The bass is a colour. It’s purple.”', '“Hello, giant eye. You look kind.”',
  '“Time is a rubber band. Somebody is pulling it.”'];

function setUniforms(lvl, pulse) {
  X.grade.uniforms.uTrip.value = lvl; X.grade.uniforms.uPulse.value = pulse;
  X.SKY.uTrip.value = lvl;
}
// the music's beat (0..1 pulse), from the station's clock when music plays, else a steady 120
function beatPulse(t) {
  const A = X.audio; let ph, n;
  if (A && A.ctx && A.beatT && A.musicLevel > .01) {
    const st = X.STATIONS && X.STATIONS[A.station], bl = 60 / ((st && st.bpm) || 120), dt = A.ctx.currentTime - A.beatT;
    ph = ((dt / bl) % 1 + 1) % 1; n = (A.beatN || 0) * 4 + Math.floor(dt / bl);
  } else { ph = (t * 2) % 1; n = Math.floor(t * 2); }
  const bps = ((X.STATIONS && A && X.STATIONS[A.station] && X.STATIONS[A.station].bpm) || 120) / 60; return { p: Math.pow(SAFE.beat(n + ph, bps), 1.6), n };
}
const PENTA = [392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5];
let clock = 0;
export function update(dt) {
  if (!X) return;
  clock += dt;
  regrow(dt);
  animPatches(dt);
  if (!T.on) return;
  T.t += dt;
  const t = T.t;
  T.lvl = smooth(0, ONSET, t) * (1 - smooth(LEN - COMEDOWN, LEN, t));
  const b = beatPulse(t); T.pulse = b.p;
  setUniforms(T.lvl, b.p);
  // the floating things orbit Phoenix, bob, spin and swell on the beat
  const f = X.focusPos();
  for (const o of floaters.userData.list) {
    o.a += o.sp * dt; o.bob += dt * .8;
    o.s.position.set(f.x + Math.sin(o.a) * o.r, o.y + Math.sin(o.bob) * 1.5, f.z + Math.cos(o.a) * o.r);
    const sz = o.size * (1 + b.p * .25 + Math.sin(o.bob * 1.3) * .1); o.s.scale.set(sz, sz, 1);
    o.s.material.rotation += o.spin * dt; o.s.material.opacity = T.lvl * .6;
  }
  // chimes on the beat, and Phoenix's thoughts
  if (b.n !== T.chimeBeat) { T.chimeBeat = b.n; if (X.sfx.tone && Math.random() < .45 * T.lvl) { const fq = pick(PENTA); X.sfx.tone(fq, 1.3, 'sine', .045 * T.lvl); X.sfx.tone(fq * 1.5, 1, 'triangle', .02 * T.lvl); } }
  if ((T.thoughtT -= dt) <= 0 && t < LEN - 6) { T.thoughtT = R(6, 9); let s; for (let k = 0; k < 6 && (!s || T.said[s]); k++) s = pick(THOUGHTS); T.said[s] = 1; X.floatText(s); }
  if (t >= LEN) stop();
}
// the trail feedback, inside the grade pass: blends this frame into the last one (a slow spin and zoom so trails flow outward)
export function post(renderer, rt) {
  if (!T.on || T.lvl < .01 || !quad) { T.fresh = true; return rt; }
  if (histA.width !== rt.width || histA.height !== rt.height) { histA.setSize(rt.width, rt.height); histB.setSize(rt.width, rt.height); T.fresh = true; }   // size to the picture: the first resize() can run before initTrip made the buffers
  const u = trailMat.uniforms, k = T.lvl * T.trailK;
  u.tCur.value = rt.texture; u.tPrev.value = histA.texture; u.uFresh.value = T.fresh ? 1 : 0; T.fresh = false;
  u.uKeep.value = .45 * k; u.uGlow.value = .78 * k; u.uZoom.value = 1 - .0018 * k; u.uSpin.value = .0012 * k * Math.sin(clock * .3); u.uHue.value = .015 * k;
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(histB); quad.render(renderer); renderer.setRenderTarget(prev);
  const t = histA; histA = histB; histB = t;
  return histA;
}

// ======================================================================= patches: glow, spores, regrowth
function syncPatches() {
  const s = S(), now = X.state.time;
  for (const p of patches) { const e = s.eaten[p.i]; p.eaten = e != null && now - e < REGROW && now >= e; if (!p.eaten && e != null) s.eaten[p.i] = null; p.g.visible = !p.eaten; p.grow = p.eaten ? 0 : 1; }
}
let regrowT = 0;
function regrow(dt) {
  if ((regrowT -= dt) > 0) return; regrowT = 2;
  const s = S(), now = X.state.time;
  for (const p of patches) {
    const e = s.eaten[p.i];
    if (p.eaten && (e == null || now - e >= REGROW || now < e)) { p.eaten = false; s.eaten[p.i] = null; p.g.visible = true; p.grow = .01; }
    else if (!p.eaten && e != null && now - e < REGROW) { p.eaten = true; }
  }
}
function animPatches(dt) {
  const f = X.focusPos(), night = X.night || 0, M = mats();
  M.caps[0].emissiveIntensity = .12 + night * .35;
  M.caps[1].emissiveIntensity = M.caps[2].emissiveIntensity = .35 + night * 1.5 + Math.sin(clock * 2) * .1 * night;
  M.pool.opacity = .25 + night * .75;
  const pos = flies.geometry.attributes.position.array, ph = flies.userData.ph, per = 12; let any = false;
  for (const p of patches) {
    if (p.eaten && p.g.visible && p.grow > 0) { p.grow = Math.max(0, p.grow - dt * 3); p.g.scale.setScalar(Math.max(.001, p.grow)); if (p.grow <= 0) p.g.visible = false; }
    else if (!p.eaten && p.grow < 1) { p.grow = Math.min(1, p.grow + dt * .5); p.g.scale.setScalar(p.grow); }
    const near = !p.eaten && d2(p.pos, f) < 140;
    for (let j = 0; j < per; j++) {
      const i = p.i * per + j, q = ph[i];
      if (!near) { pos[i * 3 + 1] = -50; continue; } any = true;
      q[0] += dt * .4 * q[3];
      pos[i * 3] = p.pos.x + Math.sin(q[0]) * q[2] * 2.6; pos[i * 3 + 1] = q[1] * 1.4 + Math.sin(q[0] * 1.7 + j) * .4; pos[i * 3 + 2] = p.pos.z + Math.cos(q[0] * 1.3) * q[2] * 2.6;
    }
  }
  flies.visible = any; flies.material.opacity = .35 + night * .65;
  if (any) flies.geometry.attributes.position.needsUpdate = true;
}
// the map: the nearest patch that is ready to eat
export function places() {
  if (!X) return [];
  const f = X.P.pos; let best = null, bd = 1e9;
  for (const p of patches) if (!p.eaten) { const d = d2(p.pos, f); if (d < bd) { bd = d; best = p; } }
  return best ? [{ id: 'shrooms', name: 'Magic mushrooms', icon: '🍄', col: '#b98cff', pos: best.pos, sub: 'nearest patch · E to eat · a minute of starry skies' }] : [];
}
export const _dbg = { T, get patches() { return patches; }, start, stop };
