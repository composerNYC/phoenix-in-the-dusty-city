// Phoenix in the Dusty City — two night-only things at the Man.
//
// 1. The Sky Scribe: a neon projector in a glowing circle beside the Man (4:30, 34 m out). After 8 PM the circle lights
//    up; step in, press E, type a message, and a beam writes it across the night sky in glowing neon letters. Messages
//    hang over the city for everyone on the playa to read every night (kept in localStorage, newest above the Man).
// 2. The fuel depot: a pallet of red gas cans by the Man (7:30, 30 m out), locked in a cage by day. At night Phoenix can
//    grab a can, carry it to the Man and press E: a fuse races to the base, the Man goes up in a huge fire, the whole
//    crowd runs in to dance, and fireworks fill the sky. The party lasts 3 minutes of play, then the fire dies down and
//    the builders patch the Man up for the next night. The depot stays shut while the 'man' / 'lightman' missions own the
//    Man and while a story burn is on; after a story burn (3 game hours on) the builders put him back up for the next party.
// Hooks in game.js: fire() adds to manFire, party() keeps the burn crowd dancing, spot()/music() steer the crowd.
// Uses Math.random only, so the seeded world stays identical.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { show } from './gfx/vfx.js?v=7';

let X = null;
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hour = () => X.state.time % 24;
const isNight = () => { const h = hour(); return h >= 20 || h < 5.5; };
const NEON = ['#ff4fa8', '#46f1ff', '#ffd23f', '#b4ff39', '#ff6b35', '#b98cff'];

// ======================================================================= the Sky Scribe
const SCRIBE_AT = { h: 4.5, r: 34 }, ZONE = 7.5, CONSOLE = 3;   // the welcome toast fires in ZONE; E is only taken within CONSOLE, so bikes and people nearby still get it
const SKY_KEY = 'phoenix-skywriting-v1', MAX_MSG = 8, MAX_LEN = 28;
const SEED = [ // a few messages from other burners, so the sky is never empty on the first night
  { text: 'WELCOME HOME', col: '#ffd23f', who: 'the Greeters' },
  { text: 'DUST IS LOVE', col: '#ff4fa8', who: 'a burner' },
  { text: 'HI PHOENIX ♥', col: '#46f1ff', who: 'Camp Lost Unicorn' },
];
const sc = { pos: null, g: null, dish: null, ring: null, ringMat: null, glowMats: [], beam: null, beamMat: null, inZone: false, panel: null, open: false, msgs: [], writing: null };

function loadMsgs() { try { const a = JSON.parse(localStorage.getItem(SKY_KEY) || 'null'); if (Array.isArray(a)) return a.filter(m => m && typeof m.text === 'string').slice(0, MAX_MSG); } catch (_) { } return SEED.map(m => ({ ...m })); }
function saveMsgs() { try { localStorage.setItem(SKY_KEY, JSON.stringify(sc.msgs.map(m => ({ text: m.text, col: m.col, who: m.who })))); } catch (_) { } }

const SKY_VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SKY_FRAG = `uniform sampler2D map;uniform float uReveal,uOp,uTime,uSeed;varying vec2 vUv;
void main(){vec4 c=texture2D(map,vUv);float e=1.-smoothstep(uReveal-.03,uReveal+.004,vUv.x);
float fl=.86+.14*sin(uTime*2.3+uSeed*7.)*sin(uTime*5.1+uSeed*3.);float head=(1.-smoothstep(0.,.06,abs(vUv.x-uReveal)))*step(uReveal,.999)*1.8;
gl_FragColor=vec4(c.rgb*c.a*uOp*e*fl+vec3(1.,.95,.8)*c.a*head*uOp,1.);}`;

function textCanvas(text, col) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = '800 150px Rubik, system-ui, sans-serif'; g.font = font;
  const w = Math.min(4096, Math.ceil(g.measureText(text).width + 160)); c.width = w; c.height = 240;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  // neon tube: wide soft glow, a solid coloured tube, then a hot white core
  g.shadowColor = col; g.shadowBlur = 50; g.lineWidth = 22; g.strokeStyle = col; g.strokeText(text, w / 2, 122);
  g.shadowBlur = 24; g.lineWidth = 12; g.strokeText(text, w / 2, 122); g.fillStyle = col; g.fillText(text, w / 2, 122);
  g.shadowBlur = 0; g.lineWidth = 4; g.strokeStyle = '#fffaf0'; g.strokeText(text, w / 2, 122);
  return c;
}
function makeSkyMsg(m, slot) {
  const cv = textCanvas(m.text, m.col), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const h = 30, w = h * cv.width / cv.height;
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uReveal: { value: 1.05 }, uOp: { value: 0 }, uTime: { value: 0 }, uSeed: { value: Math.random() } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  const p = slotPos(slot); mesh.position.copy(p); X.scene.add(mesh);
  return Object.assign(m, { mesh, mat, tex, slot, w });
}
// a glowing column of messages over the Man: the newest is lowest, older ones drift up into the sky.
// Every line faces the camera from the same spot, so from anywhere on the playa they read like a list and never overlap.
function slotPos(k, out) { return (out || new THREE.Vector3()).set(0, 92 + k * 31, 0); }
const _slot = new THREE.Vector3();

function buildScribe() {
  const p = X.clockPos(SCRIBE_AT.h, SCRIBE_AT.r); sc.pos = p;
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(-p.x, -p.z); // the front faces the Man
  const steel = X.mat(0x2a2d3a, { metalness: .7, roughness: .35 }), dark = X.mat(0x15161d, { roughness: .6 });
  const glow = c => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(.2), emissive: new THREE.Color(c), emissiveIntensity: 0, roughness: .4 }); sc.glowMats.push(m); return m; };
  // the night circle on the ground
  sc.ringMat = new THREE.MeshBasicMaterial({ color: 0x46f1ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  sc.ring = new THREE.Mesh(new THREE.RingGeometry(ZONE - .35, ZONE, 64), sc.ringMat); sc.ring.rotation.x = -Math.PI / 2; sc.ring.position.y = .04; g.add(sc.ring);
  const inner = new THREE.Mesh(new THREE.RingGeometry(ZONE - 1.6, ZONE - 1.4, 64), sc.ringMat); inner.rotation.x = -Math.PI / 2; inner.position.y = .04; g.add(inner);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 1.6, 8), steel); post.position.set(Math.cos(a) * ZONE, .8, Math.sin(a) * ZONE); g.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), glow(NEON[i % NEON.length])); bulb.position.set(Math.cos(a) * ZONE, 1.7, Math.sin(a) * ZONE); g.add(bulb); }
  // the console: a round plinth, a sloped keyboard desk and a big projector dish pointing at the sky
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, .9, 24), dark); plinth.position.y = .45; g.add(plinth);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.52, .05, 6, 40), glow('#46f1ff')); trim.rotation.x = Math.PI / 2; trim.position.y = .9; g.add(trim);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, .12, .8), steel); desk.position.set(0, 1.25, 1.55); desk.rotation.x = .45; g.add(desk);
  const keys = new THREE.Mesh(new THREE.BoxGeometry(1.4, .02, .6), glow('#ff4fa8')); keys.position.set(0, 1.32, 1.53); keys.rotation.x = .45; g.add(keys);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(.3, 1, .3), steel); leg.position.set(0, .7, 1.35); g.add(leg);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 2.4, 12), steel); mast.position.y = 2.1; g.add(mast);
  const dish = new THREE.Group(); dish.position.y = 3.3; g.add(dish); sc.dish = dish;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.25, 28, 12, 0, TAU, 0, Math.PI * .38), X.mat(0xd9dde8, { metalness: .9, roughness: .18, side: THREE.DoubleSide })); bowl.rotation.x = Math.PI; bowl.position.y = .9; dish.add(bowl);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.32, .42, 1.1, 16), steel); lens.position.y = .5; dish.add(lens);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 10), glow('#fff2c2')); eye.position.y = 1.1; dish.add(eye);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, arm = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 6), steel); arm.position.set(Math.cos(a) * .55, 1.25, Math.sin(a) * .55); arm.lookAt(0, 2, 0); arm.rotateX(Math.PI / 2); dish.add(arm); }
  // a little sign
  const sg = document.createElement('canvas'); sg.width = 512; sg.height = 160; const x = sg.getContext('2d');
  x.fillStyle = '#120a22'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#46f1ff'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 148);
  x.font = '800 60px Rubik, system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#ff4fa8'; x.shadowColor = '#ff4fa8'; x.shadowBlur = 16; x.fillText('SKY SCRIBE', 256, 78);
  x.font = '600 28px Rubik, system-ui, sans-serif'; x.fillStyle = '#ffd23f'; x.shadowBlur = 0; x.fillText('write on the night sky · after 8 PM', 256, 126);
  const st = new THREE.CanvasTexture(sg); st.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .2 }); sc.signMat = signMat;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .82), signMat); sign.position.set(-2.6, 1.9, 1.2); sign.rotation.y = .35; g.add(sign);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.6, .1), steel); sp.position.set(-2.6, .8, 1.15); g.add(sp);
  // the writing beam (a tall additive cone from the dish to the letters)
  sc.beamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  sc.beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, .15, 1, 10, 1, true), sc.beamMat); sc.beam.frustumCulled = false; sc.beam.visible = false; X.scene.add(sc.beam);
  X.scene.add(g); sc.g = g;
  const wp = new THREE.Vector3(); X.obstacles.push({ x: p.x, z: p.z, r: 1.7 });
  // the messages
  sc.msgs = loadMsgs().map((m, i) => makeSkyMsg(m, i));
  buildPanel();
}
function buildPanel() {
  const css = document.createElement('style');
  css.textContent = `#skyw{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,4,16,.55);z-index:60;font-family:Rubik,system-ui,sans-serif}
#skyw[hidden]{display:none}
#skyw .card{width:min(520px,92vw);padding:22px 24px 18px;border-radius:18px;background:linear-gradient(160deg,#1a0f33,#0b0a1c);border:2px solid #46f1ff;box-shadow:0 0 30px #46f1ff66,inset 0 0 24px #ff4fa822;color:#f4ecff}
#skyw h2{margin:0 0 4px;font-size:26px;letter-spacing:.12em;color:#ff4fa8;text-shadow:0 0 12px #ff4fa8}
#skyw p{margin:0 0 14px;font-size:14px;opacity:.85}
#skyw input{width:100%;box-sizing:border-box;font:700 24px Rubik,system-ui,sans-serif;padding:12px 14px;border-radius:12px;border:2px solid #b98cff;background:#07061a;color:#fff;outline:none;letter-spacing:.04em}
#skyw input:focus{border-color:#46f1ff;box-shadow:0 0 14px #46f1ff88}
#skyw .row{display:flex;gap:10px;align-items:center;margin:14px 0 4px}
#skyw .sw{width:34px;height:34px;border-radius:50%;border:3px solid transparent;cursor:pointer;box-shadow:0 0 10px currentColor}
#skyw .sw.on{border-color:#fff}
#skyw .cnt{margin-left:auto;font-size:13px;opacity:.7}
#skyw .btns{display:flex;gap:10px;margin-top:16px}
#skyw button{flex:1;font:700 16px Rubik,system-ui,sans-serif;padding:11px;border-radius:12px;border:none;cursor:pointer}
#skyw .go{background:linear-gradient(90deg,#ff4fa8,#ffd23f);color:#1a0f33}
#skyw .no{background:#2a2545;color:#cfc6ea;flex:.6}
#skyw .go,#skyw .del{font-size:19px;padding:15px 11px;letter-spacing:.06em}
#skyw .del{background:linear-gradient(90deg,#ff2a3c,#ff6b35);color:#fff;box-shadow:0 0 14px #ff2a3c88}
#skyw .del:disabled{opacity:.4;cursor:default;box-shadow:none}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'skyw'; el.hidden = true;
  el.innerHTML = `<div class="card"><h2>✦ SKY SCRIBE ✦</h2><p>Type a message. It will glow in the night sky over the whole city, for everyone on the playa to see.</p>
<input id="skywIn" maxlength="${MAX_LEN}" autocomplete="off" spellcheck="false" placeholder="Write something nice…">
<div class="row" id="skywCols"></div><div class="btns"><button class="no" id="skywNo">Cancel</button><button class="del" id="skywDel">DELETE</button><button class="go" id="skywGo">WRITE</button></div></div>`;
  document.body.appendChild(el); sc.panel = el;
  const cols = el.querySelector('#skywCols'), inp = el.querySelector('#skywIn');
  NEON.forEach((c, i) => { const b = document.createElement('div'); b.className = 'sw' + (i === 0 ? ' on' : ''); b.style.background = c; b.style.color = c; b.dataset.c = c; b.onclick = () => { cols.querySelectorAll('.sw').forEach(s => s.classList.remove('on')); b.classList.add('on'); sc.col = c; inp.focus(); }; cols.appendChild(b); });
  const cnt = document.createElement('span'); cnt.className = 'cnt'; cols.appendChild(cnt); sc.col = NEON[0];
  const upd = () => { cnt.textContent = `${inp.value.length} / ${MAX_LEN}`; }; inp.addEventListener('input', upd);
  // typing must never reach the game's keys (Space would be swallowed, E/V/M would fire)
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') submit(); else if (e.key === 'Escape') closePanel(); });
  inp.addEventListener('keyup', e => e.stopPropagation());
  el.querySelector('#skywGo').onclick = submit; el.querySelector('#skywNo').onclick = () => closePanel();
  el.querySelector('#skywDel').onclick = () => { closePanel(); clearSky(); };
  // Esc closes the panel even after the text box loses focus (clicking the panel focuses it, so its keys land here)
  el.tabIndex = -1; el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePanel(); } });
  sc.upd = upd;
}
function openPanel() {
  sc.open = true; X.releaseLock(); X.clearKeys(); sc.panel.hidden = false; X.syncPause();
  const inp = sc.panel.querySelector('#skywIn'); inp.value = ''; sc.upd(); setTimeout(() => inp.focus(), 40);
  sc.panel.querySelector('#skywDel').disabled = !sc.msgs.length;
}
function closePanel() { if (!sc.open) return; sc.open = false; sc.panel.hidden = true; X.syncPause(); X.clearKeys(); X.canvas.focus(); X.relock(); }
function submit() {
  const text = sc.panel.querySelector('#skywIn').value.replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
  if (!text) { closePanel(); return; }
  closePanel(); writeSky(text, sc.col);
}
export function writeSky(text, col) {
  // everyone moves one slot out; the oldest fades away
  for (const m of sc.msgs) m.slot++;
  while (sc.msgs.length >= MAX_MSG) { const o = sc.msgs.pop(); o.dying = 1; dying.push(o); }
  const m = makeSkyMsg({ text, col: col || NEON[0], who: 'Phoenix' }, 0); m.mat.uniforms.uReveal.value = -.03; sc.msgs.unshift(m);
  sc.writing = { m, t: 0, dur: 1.2 + text.length * .16 };
  saveMsgs(); X.sfx.whoosh && X.sfx.whoosh(0); X.sfx.chime();
  X.oneShot(X.player, 'Interact', 1); X.addKarma(5, 'sky writing');
  X.toast('The Sky Scribe hums. A beam of light starts writing your words across the sky!');
  X.onSkyWrite && X.onSkyWrite(text);   // eggs.js: magic words
}
// DELETE: every message in the sky fades out and drifts away, and the sky stays empty (saved) until someone writes again
export function clearSky() {
  if (!sc.msgs.length) return;
  for (const m of sc.msgs) { m.dying = 1; dying.push(m); }
  sc.msgs = []; sc.writing = null; sc.beam.visible = false; saveMsgs();
  X.sfx.whoosh && X.sfx.whoosh(0); X.toast('The Sky Scribe wipes the sky clean. Write something new any time (E).');
}
const dying = [];
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
function updateScribe(dt) {
  sc.dim = lerp(sc.dim || 0, show(), Math.min(1, dt * 1.6));   // the writing steps back while fireworks fill the sky
  const n = X.night, op = clamp((n - .62) / .33, 0, 1) * (1 - .78 * sc.dim), open = isNight(), t = performance.now() * .001;
  // the circle and the lights wake up at night
  const on = open ? 1 : 0; sc.lit = lerp(sc.lit || 0, on, Math.min(1, dt * 1.5));
  sc.ringMat.opacity = sc.lit * (.55 + .25 * Math.sin(t * 2.2));
  sc.ringMat.color.setHSL((t * .05) % 1, .9, .6);
  for (const m of sc.glowMats) m.emissiveIntensity = sc.lit * 2.4;
  if (sc.signMat) sc.signMat.emissiveIntensity = .15 + sc.lit * .9;
  // the dish rises out of the plinth at night and slowly sweeps; it folds down by day
  sc.dish.position.y = lerp(1.4, 3.3, sc.lit); sc.dish.rotation.y += dt * (.3 + (sc.writing ? 2 : 0)) * sc.lit;
  const f = X.focusPos(), inz = d2(f, sc.pos) < ZONE && !X.P.vehicle;
  if (inz && !sc.inZone) { X.toast(open ? 'The Sky Scribe hums awake. Press E to write a message on the night sky.' : 'The Sky Scribe sleeps by day. Come back after 8 PM.'); if (open) X.sfx.chime(); }
  sc.inZone = inz; sc.atConsole = inz && d2(f, sc.pos) < CONSOLE;
  // the messages: always face the camera, glow only at night
  _q.copy(X.camera.quaternion);
  for (const m of sc.msgs) {
    const target = slotPos(m.slot, _slot); m.mesh.position.lerp(target, Math.min(1, dt * .6));
    m.mesh.quaternion.copy(_q); m.mat.uniforms.uTime.value = t; m.mat.uniforms.uOp.value = op * (m.slot === 0 ? 1.5 : 1.25);
    m.mesh.visible = op > .01;
  }
  for (let i = dying.length - 1; i >= 0; i--) { const m = dying[i]; m.dying -= dt * .5; m.mat.uniforms.uOp.value = op * Math.max(0, m.dying); m.mesh.quaternion.copy(_q); m.mesh.position.y += dt * 6;
    if (m.dying <= 0) { X.scene.remove(m.mesh); m.mesh.geometry.dispose(); m.mat.dispose(); m.tex.dispose(); dying.splice(i, 1); } }
  // the writing: the beam follows the reveal edge across the letters
  const W = sc.writing;
  if (W) {
    W.t += dt; const k = clamp(W.t / W.dur, 0, 1); W.m.mat.uniforms.uReveal.value = lerp(-.03, 1.05, k);
    const src = _v.set(0, 4.5, 0).applyMatrix4(sc.g.matrixWorld);
    const tip = new THREE.Vector3((k - .5) * W.m.w, 0, 0).applyQuaternion(W.m.mesh.quaternion).add(W.m.mesh.position);
    const len = src.distanceTo(tip); sc.beam.visible = true; sc.beam.position.copy(src).lerp(tip, .5); sc.beam.scale.set(1 + Math.sin(t * 30) * .15, len, 1);
    sc.beam.quaternion.setFromUnitVectors(_up, tip.clone().sub(src).normalize());
    sc.beamMat.color.set(W.m.col); sc.beamMat.opacity = Math.min(1, W.t * 4, (W.dur + .4 - W.t) * 3) * .75;
    if (Math.random() < dt * 14) X.burst(tip.x + R(-3, 3), tip.y + R(-4, 4), tip.z + R(-3, 3), W.m.col);
    if (W.t > W.dur + .4) { sc.writing = null; sc.beam.visible = false; X.toast(`"${W.m.text}" now glows over the playa every night.`); X.sfx.woo && X.sfx.woo(); }
  }
}

// ======================================================================= the fuel depot + the gas-can burn
const DEPOT_AT = { h: 7.5, r: 30 }, PARTY = 180, FUSE = 1.6, LIGHT_R = 23;
const fd = { pos: null, g: null, cans: [], cage: null, carry: null, carryMesh: null, burn: null, extra: null, cool: 0, char: 0, crowdAt: 0 };
function canMesh() {
  const g = new THREE.Group();
  const red = X.mat(0xc8231b, { metalness: .35, roughness: .35 }), yel = X.mat(0xffc21a, { metalness: .3, roughness: .4 }), blk = X.mat(0x1b1b1b, { roughness: .6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(.36, .46, .18), red); body.position.y = .23; g.add(body);
  for (const s of [-1, 1]) { const rib = new THREE.Mesh(new THREE.BoxGeometry(.3, .38, .012), X.mat(0xa81a14, { metalness: .35, roughness: .4 })); rib.position.set(0, .22, s * .095); g.add(rib); }
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(.24, .05, .05), blk); h1.position.set(-.02, .5, 0); g.add(h1);
  for (const x of [-.12, .08]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.04, .06, .05), blk); p.position.set(x, .47, 0); g.add(p); }
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(.03, .045, .2, 10), yel); spout.position.set(.14, .54, 0); spout.rotation.z = -.6; g.add(spout);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .04, 10), yel); cap.position.set(.12, .47, 0); g.add(cap);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function buildDepot() {
  const p = X.clockPos(DEPOT_AT.h, DEPOT_AT.r); fd.pos = p;
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(-p.x, -p.z);
  const wood = X.mat(0x8a6a45, { roughness: .9 }), steel = X.mat(0x3a3d44, { metalness: .6, roughness: .45 });
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, .1, .3), wood); b.position.set(0, .12, -.6 + i * .6); g.add(b); }
  for (const x of [-1, 0, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.14, .1, 1.5), wood); b.position.set(x, .05, 0); g.add(b); }
  for (let i = 0; i < 6; i++) { const c = canMesh(); c.position.set(-.75 + (i % 3) * .5, .17, i < 3 ? -.3 : .3); c.rotation.y = R(-.15, .15); g.add(c); fd.cans.push(c); }
  // the day cage: a wire box with a padlock; it swings open after 8 PM
  const cage = new THREE.Group(); g.add(cage); fd.cage = cage;
  const wire = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .8, roughness: .4, wireframe: true });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.7, 8, 4, 6), wire); box.position.y = .72; cage.add(box);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(.16, .2, .08), X.mat(0xd9b23a, { metalness: .8, roughness: .3 })); lock.position.set(0, .7, .9); cage.add(lock);
  // the sign + a red warning light
  const sg = document.createElement('canvas'); sg.width = 512; sg.height = 200; const x = sg.getContext('2d');
  x.fillStyle = '#1b0e08'; x.fillRect(0, 0, 512, 200); x.strokeStyle = '#ff6b35'; x.lineWidth = 8; x.strokeRect(8, 8, 496, 184);
  x.font = '800 64px Rubik, system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#ffd23f'; x.fillText('BURN FUEL', 256, 88);
  x.font = '600 30px Rubik, system-ui, sans-serif'; x.fillStyle = '#ff6b35'; x.fillText('after dark only · light the Man!', 256, 148);
  const st = new THREE.CanvasTexture(sg); st.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .25 }); fd.signMat = sm;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .74), sm); sign.position.set(0, 1.95, -.95); g.add(sign);
  for (const sx of [-.85, .85]) { const pst = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.6, .08), steel); pst.position.set(sx, .8, -.97); g.add(pst); }
  fd.lamp = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a10, emissiveIntensity: 0 })); fd.lamp.position.set(0, 2.42, -.95); g.add(fd.lamp);
  X.scene.add(g); fd.g = g; X.obstacles.push({ x: p.x, z: p.z, r: 1.4 });
  fd.carryMesh = canMesh(); fd.carryMesh.visible = false;
  // a second, taller fire just for the gas-can burn (the story burn has its own); the flames of gfx/fire.js grow by themselves instead
  if (!X.FIRE) fd.extra = X.makeFire(0, 0, 21, 125, 1300);
}
// the story owns the Man only during its two Man missions and while its own burn is still going (it used to be forever: REVIEW 13)
const storyBurning = () => isFinite(X.MB) && X.state.time < X.MB + 3;
const storyOwnsMan = () => storyBurning() || /^(man|lightman)$/.test(X.questId() || '');
const manStanding = () => !isFinite(X.MB) || X.state.time < X.MB;   // the story burn hasn't toppled him
const depotOpen = () => isNight() && !storyOwnsMan() && !fd.burn;
function attachCan() {
  const pl = X.player; if (!pl) return;
  let hand = null; pl.g.traverse(o => { if (!hand && /handslot.?r|hand.?r$/i.test(o.name)) hand = o; });
  const c = fd.carryMesh; if (c.parent) c.parent.remove(c);
  if (hand) { hand.add(c); hand.updateWorldMatrix(true, false); const ws = new THREE.Vector3(); hand.getWorldScale(ws); const k = 1 / (ws.x || 1); c.scale.setScalar(k); c.position.set(0, -.18 * k, 0); c.rotation.set(0, 0, 0); }
  else { pl.g.add(c); c.scale.setScalar(1); c.position.set(.32, .55, .05); }
  c.visible = true; fd.carryOwner = pl;
}
function dropCan() { fd.carry = null; const c = fd.carryMesh; c.visible = false; if (c.parent) c.parent.remove(c); }
function nearDepot() { return !X.P.vehicle && d2(X.P.pos, fd.pos) < 2.8; }
function nearMan() { return fd.carry && !X.P.vehicle && !X.P.flying && d2(X.focusPos(), X.MAN) < LIGHT_R; }

function light() {
  dropCan(); X.oneShot(X.player, 'Interact', 1);
  const from = X.P.pos.clone(); from.y = .2;
  fd.burn = { t: 0, from, fw: 0, volley: 12, cheer: 3, lit: false, finale: false };
  X.toast('Phoenix splashes the fuel and strikes a match…'); X.sfx.whoosh && X.sfx.whoosh(0);
}
function ignite() {
  const B = fd.burn; B.lit = true;
  X.sfx.boom(); setTimeout(() => X.sfx.boom(), 260); X.W.shake = Math.max(X.W.shake, d2(X.focusPos(), X.MAN) < 120 ? 1.6 : .6);
  for (let k = 0; k < 10; k++) setTimeout(() => X.burst(R(-25, 25), R(25, 60), R(-25, 25), pick([0xff6b35, 0xffd23f, 0xffffff])), k * 60);
  X.stuntText('THE MAN BURNS!', 'You lit him up. Party for 3 minutes!');
  X.addKarma(20, 'lit the Man');
  gather();
}
// the whole playa runs in to dance around the fire
function gather() {
  const C = X.crowd, f = X.focusPos(), n = C.n;
  for (let i = 0; i < n; i++) {
    if (!C.active(i) || Math.random() > .75) continue;
    const a = R(0, TAU), r = R(34, 92), tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    const far = (C.cX[i] - f.x) ** 2 + (C.cZ[i] - f.z) ** 2 > 140 * 140;
    if (far) { C.cX[i] = tx + R(-3, 3); C.cZ[i] = tz + R(-3, 3); C.cTX[i] = C.cX[i]; C.cTZ[i] = C.cZ[i]; C.cH[i] = Math.atan2(-C.cX[i], -C.cZ[i]); C.cWait[i] = PARTY + R(0, 25); C.setMode(i, 1); }
    else { C.cTX[i] = tx; C.cTZ[i] = tz; C.cWait[i] = 0; }
  }
}
function disperse() { const C = X.crowd; for (let i = 0; i < C.n; i++) if (C.cX[i] ** 2 + C.cZ[i] ** 2 < 110 * 110) C.cWait[i] = Math.min(C.cWait[i], R(0, 12)); }
function burnLevel(t) { // seconds since the match → fire intensity
  if (t < FUSE) return 0; const u = t - FUSE, end = PARTY - FUSE;
  if (u < 2.4) return lerp(0, 1.5, u / 2.4);
  if (u < end - 28) return 1.35 + Math.sin(u * 1.7) * .08 + Math.sin(u * 4.3) * .05;
  if (u < end - 8) return lerp(1.35, .45, (u - (end - 28)) / 20);
  return Math.max(0, lerp(.45, 0, (u - (end - 8)) / 8));
}
const FW = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xffffff, 0xff6b35, 0xb98cff];
function updateBurn(dt) {
  const B = fd.burn;
  if (fd.extra) { fd.extra.intensity = B ? burnLevel(B.t) * .85 : 0; fd.extra.update(dt); }
  // the charred wood heals slowly after a burn (only while the story hasn't burnt the Man)
  if (!B && fd.char > 0) { fd.char = Math.max(0, fd.char - dt / 40); if (!storyOwnsMan() && manStanding()) X.manWood().color.setHex(0xa97c4a).lerp(_c.setHex(0x1a120c), fd.char); }
  if (!B) return;
  B.t += dt;
  // the fuse: a hot spark races along the ground from Phoenix to the base
  if (!B.lit) {
    const k = clamp(B.t / FUSE, 0, 1), x = lerp(B.from.x, 0, k), z = lerp(B.from.z, 0, k);
    if (Math.random() < .9) X.burst(x * .95 + R(-.3, .3), .4, z * .95 + R(-.3, .3), 0xffb35a, true);
    if (B.t >= FUSE) ignite();
    return;
  }
  const u = B.t - FUSE, lvl = burnLevel(B.t);
  if (!storyOwnsMan() && manStanding()) { fd.char = Math.max(fd.char, clamp(u / 25, 0, .85)); X.manWood().color.setHex(0xa97c4a).lerp(_c.setHex(0x1a120c), fd.char); }
  // fireworks the whole time, a ring volley every 15 s, a barrage for the finale
  const end = PARTY - FUSE;
  B.fw -= dt; if (B.fw <= 0 && u < end - 6) { const fin = u > end - 30; B.fw = fin ? R(.06, .16) : R(.25, .75); X.burst(R(-70, 70), R(fin ? 80 : 70, fin ? 160 : 135), R(-70, 70), pick(FW)); }
  B.volley -= dt; if (B.volley <= 0 && u < end - 30) { B.volley = 15; const c = pick(FW); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; setTimeout(() => X.burst(Math.cos(a) * 55, 110 + R(-6, 6), Math.sin(a) * 55, k % 2 ? c : 0xffffff), k * 70); } X.sfx.boom(); }
  if (!B.finale && u > end - 30) { B.finale = true; X.toast('Grand finale! The sky explodes with color.'); }
  // the crowd cheers in waves
  B.cheer -= dt; if (B.cheer <= 0) { B.cheer = R(6, 12); const C = X.crowd; for (let i = 0; i < C.n; i++) if (Math.random() < .3 && C.cX[i] ** 2 + C.cZ[i] ** 2 < 100 * 100) C.cheer(i, R(2, 4)); if (d2(X.focusPos(), X.MAN) < 150) { X.sfx.woo && X.sfx.woo(); X.sfx.clap && X.sfx.clap(); } }
  if (B.t >= PARTY) { fd.burn = null; disperse(); X.toast('The fire dies down to glowing embers. The builders will patch up the Man for the next night.'); }
  void lvl;
}
const _c = new THREE.Color();
function updateDepot(dt) {
  const open = depotOpen(), t = performance.now() * .001;
  fd.cage.rotation.x = lerp(fd.cage.rotation.x, open ? -1.25 : 0, Math.min(1, dt * 2)); fd.cage.position.z = fd.cage.rotation.x * .55; fd.cage.position.y = -fd.cage.rotation.x * .45;
  fd.lamp.material.emissiveIntensity = open ? 2.5 + Math.sin(t * 4) * 1.5 : .3;
  fd.signMat.emissiveIntensity = isNight() ? .9 : .25;
  // the can goes back to the cage at dawn, or when the story takes over the Man
  if (fd.carry && (storyOwnsMan() || X.P.dead > 0)) { dropCan(); }
  else if (fd.carry && !isNight() && !fd.burn) { dropCan(); X.toast('Dawn: the Burn crew takes the gas can back to the cage. Come back after 8 PM.'); }
  // a costume change builds a new Phoenix model: put the can back in the new hand
  if (fd.carry && fd.carryOwner !== X.player) attachCan();
  // one can on the pallet goes missing while Phoenix carries it
  const shown = fd.carry ? fd.cans.length - 1 : fd.cans.length; fd.cans.forEach((c, i) => c.visible = i < shown);
}

// ======================================================================= hooks
export function initNight(ctx) { X = ctx; buildScribe(); buildDepot(); }
export function update(dt) { if (!X) return; updateScribe(dt); updateDepot(dt); updateBurn(dt); }
export function prompt() {
  if (!X) return '';
  if (sc.atConsole && !X.P.vehicle) return isNight() ? '<kbd>E</kbd>Write a message in the night sky' : 'Sky Scribe · opens after 8 PM';
  if (nearMan()) return fd.burn ? '' : '<kbd>E</kbd>Pour the fuel and light the Man!';
  if (nearDepot()) {
    if (fd.burn) return 'The Man is already burning!';
    if (storyOwnsMan()) return manStanding() ? 'Burn fuel · closed tonight, the big burn is coming' : 'Burn fuel · closed while the big burn is on';
    if (!isNight()) return 'Burn fuel · locked until 8 PM';
    return fd.carry ? 'You already have a gas can. Take it to the Man!' : '<kbd>E</kbd>Grab a gas can';
  }
  return '';
}
export function interact() {
  if (!X) return false;
  if (sc.atConsole && !X.P.vehicle) { if (!isNight()) { X.toast('The Sky Scribe sleeps by day. Come back after 8 PM.'); return true; } if (sc.writing) { X.toast('Wait, the Sky Scribe is still writing!'); return true; } openPanel(); return true; }
  if (nearMan() && !fd.burn) { light(); return true; }
  if (nearDepot()) {
    if (fd.burn) { X.toast('The Man is already burning! Enjoy the party.'); return true; }
    if (storyOwnsMan()) { X.toast(manStanding() ? 'The fuel is locked up tonight. The big burn is coming!' : 'The fuel stays locked while the big burn is on. Come back later tonight!'); return true; }
    if (!isNight()) { X.toast('The fuel cage is locked until 8 PM.'); return true; }
    if (fd.carry) { X.toast('You already have a gas can. Carry it to the Man!'); return true; }
    fd.carry = true; attachCan(); X.oneShot(X.player, 'PickUp', .7); X.sfx.pick();
    // after a story burn the builders have put the Man back up for tonight's party
    if (!manStanding() && X.rebuild) { X.rebuild('man'); X.toast('The builders have put the Man back up for tonight. Carry the can to him and press E to light him up!'); return true; }
    X.toast('Phoenix grabs a gas can. Carry it to the Man and press E to light him up!'); return true;
  }
  return false;
}
export const fire = () => fd.burn ? burnLevel(fd.burn.t) : 0;        // added to the story's manFire
export const party = () => !!fd.burn && fd.burn.lit;                 // the burn crowd dances
export const panelOpen = () => sc.open;
// where a burner heads next while the party is on (null = their usual plan)
export function spot(out) { if (!party() || Math.random() > .8) return null; const a = R(0, TAU), r = R(34, 92); return out.set(Math.cos(a) * r, 0, Math.sin(a) * r); }
// people near the fire dance, like near a sound camp
export const music = (x, z) => party() && x * x + z * z < 110 * 110;
export function places() { return [{ id: 'skyscribe', name: 'Sky Scribe', icon: '✨', col: '#46f1ff', pos: sc.pos, sub: 'write on the night sky · after 8 PM' }, { id: 'fuel', name: 'Burn fuel', icon: '⛽', col: '#ff6b35', pos: fd.pos, sub: 'grab a gas can after dark, light the Man' }]; }
export const _dbg = { sc, fd, burnLevel, writeSky, openPanel, closePanel, light, depotOpen, storyOwnsMan, attachCan, get carry() { return fd.carry; } };
