// Phoenix in the Dusty City — Dusty Dollars: money, the shop (blasters, wraps, lemonade), food stands, Playa Motors and the money jobs.
// game.js owns the world; it hands this module a context object (initEconomy) and calls a few hooks:
//   onBlast(hit) from onWeaponHit, addTargets() from weaponTargets, update(dt), hud(), renderShop()/shopAction(),
//   wrapGun(gun,id) from gunFor, onEnterHide(h), onPhoto(), onGoal(e), and the job hooks (ownsJob/startJob/updateJob/...).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { FOOT as STAD_FOOT } from './stadium.js?v=7';

let X = null;                 // the game context
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.round(n).toLocaleString('en-US');
const fmtSec = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = c => '#' + c.toString(16).padStart(6, '0');
const $ = s => document.querySelector(s);

// ================= numbers =================
export const STAR_PAY = [0, 20, 50, 100, 180, 300];       // paid for every full minute spent at that many stars
const GUN_PRICE = { splatter: 0, dots: 200, glitter: 350, bubble: 400, neon: 600, starry: 750, pow: 900, clock: 1100, firework: 1400, confetti: 1800 };
export const lemonadePrice = (stars, all) => all ? 150 * stars : 30 * stars + 20 * stars * stars;

// wraps work on blasters and on cars: buy once, use on anything
const WRAPS = [
  { id: 'factory', name: 'Factory finish', price: 0, css: 'linear-gradient(135deg,#5a5048,#a89a88)' },
  { id: 'pink', name: 'Playa Pink', price: 100, color: 0xff4fa8, rough: .35, metal: .15 },
  { id: 'blue', name: 'Electric Blue', price: 100, color: 0x2a7bff, rough: .3, metal: .25 },
  { id: 'lime', name: 'Lime Zest', price: 100, color: 0x9dff3a, rough: .4, metal: .1 },
  { id: 'orange', name: 'Sunset Orange', price: 100, color: 0xff7a2a, rough: .35, metal: .15 },
  { id: 'black', name: 'Midnight Black', price: 100, color: 0x16161c, rough: .22, metal: .45 },
  { id: 'pearl', name: 'Pearl White', price: 100, color: 0xf4f1ea, rough: .2, metal: .1 },
  { id: 'zebra', name: 'Playa Zebra', price: 250, pattern: 'zebra', css: 'repeating-linear-gradient(60deg,#111 0 7px,#f4f1ea 7px 15px)' },
  { id: 'polka', name: 'Polka Party', price: 300, pattern: 'polka', css: 'radial-gradient(circle,#fff 0 4px,transparent 5px) 0 0/14px 14px,#ff2d55' },
  { id: 'camo', name: 'Pink Camo', price: 300, pattern: 'camo', css: 'radial-gradient(circle at 30% 40%,#ff8cc6 0 8px,transparent 9px),radial-gradient(circle at 70% 70%,#c2186b 0 9px,transparent 10px),#ff4fa8' },
  { id: 'rainbow', name: 'Rainbow Road', price: 450, pattern: 'rainbow', css: 'linear-gradient(#ff3b2e,#ff9a1f,#ffe600,#39d353,#2a7bff,#7a3fff,#ff4fa8)' },
  { id: 'galaxy', name: 'Midnight Galaxy', price: 600, pattern: 'galaxy', glow: .45, css: 'radial-gradient(circle at 30% 30%,#fff 0 1px,transparent 2px) 0 0/9px 11px,linear-gradient(135deg,#120a35,#3a1470,#0b2a5a)' },
  { id: 'flames', name: 'Hot Rod Flames', price: 650, pattern: 'flames', css: 'linear-gradient(0deg,#ffe600,#ff7a1f 35%,#c21d0e 60%,#111 85%)' },
  { id: 'glow', name: 'Glow Stick', price: 700, color: 0x39ff88, glow: 1.1, rough: .4, metal: 0 },
  { id: 'lava', name: 'Lava Lamp', price: 900, pattern: 'lava', glow: .9, css: 'radial-gradient(circle at 35% 40%,#ffb020 0 6px,transparent 8px),radial-gradient(circle at 70% 65%,#ff5a1f 0 8px,transparent 10px),#5a0a06' },
  { id: 'gold', name: 'Gold Rush', price: 1200, color: 0xffc531, rough: .18, metal: 1, css: 'linear-gradient(135deg,#8a5a00,#ffe27a 45%,#c28a12)' },
  { id: 'chrome', name: 'Mirror Chrome', price: 1500, color: 0xeef2f6, rough: .05, metal: 1, css: 'linear-gradient(135deg,#6b7480,#ffffff 45%,#8d96a3 60%,#e6ebf0)' },
  { id: 'phoenix', name: 'Phoenix Feather', price: 2500, pattern: 'phoenix', glow: .6, css: 'radial-gradient(ellipse at 50% 100%,#ffe600 0 5px,#ff7a1f 7px,#c21d0e 10px,transparent 11px) 0 0/14px 12px,#7a0e05' },
];
const WRAP = Object.fromEntries(WRAPS.map(w => [w.id, w]));
const wrapCss = w => w.css || hex(w.color);

// Playa Motors: real cars from the car kit, delivered to wherever you're standing
const CAR_DEFS = [
  { id: 'sedan', name: 'Dusty Sedan', price: 1500, max: 22, boost: 32, acc: 9, turn: 1.9, r: 2.3, blurb: 'A trusty four-door with a roof rack for glitter.' },
  { id: 'suv', name: 'Playa Cruiser', price: 2500, max: 24, boost: 35, acc: 10, turn: 1.8, r: 2.4, blurb: 'High clearance for deep-playa adventures.' },
  { id: 'van', name: 'Camp Van', price: 3000, max: 20, boost: 31, acc: 8, turn: 1.6, r: 2.5, blurb: 'Room for the whole camp and a disco ball.' },
  { id: 'truck', name: 'Pickup Truck', price: 4000, max: 25, boost: 38, acc: 11, turn: 1.8, r: 2.6, blurb: 'Fast enough to keep up with a 5-star Ranger truck.' },
  { id: 'delivery', name: 'Big Box Truck', price: 5000, max: 19, boost: 28, acc: 7, turn: 1.3, r: 3.4, blurb: 'Huge. Slow. Absolutely iconic.' },
];
const CAR = Object.fromEntries(CAR_DEFS.map(c => [c.id, c]));
// cruising is legal; flooring it (Shift, past cruise speed) is speeding: the Rangers notice, and stars pay by the minute
const mph = ms => Math.round(ms * .6);

export function ecoDefaults() {
  return { cash: 0, earned: 0, spent: 0, wraps: ['factory'], gunWrap: {}, cars: [], carWrap: {}, carPos: {}, selCar: null,
    best: { gallery: 0 }, longest: 0, blasts: 0, starT: 0, vip: -1, lemonade: 0, cupGoals: 0 };
}
const E = () => X.state.eco;

// ================= earning and spending =================
let cashEl = null, starEl = null, popEl = null, flashEl = null, lastBlip = 0;
function blip() {
  const now = performance.now(); if (now - lastBlip < 110) return; lastBlip = now;
  const s = X.sfx; if (!s || !s.tone) return; s.tone(1320, .07, 'square', .035); setTimeout(() => s.tone(1760, .09, 'square', .03), 55);
}
export function earn(n, why) {
  n = Math.round(n); if (!(n > 0)) return; const e = E(); e.cash += n; e.earned += n;
  popup(n, why); blip();
  if (cashEl) { cashEl.classList.remove('bump'); void cashEl.offsetWidth; cashEl.classList.add('bump'); }
}
function spend(n) {
  const e = E(); if (e.cash < n) { X.toast(`Not enough Dusty Dollars. You need $${fmt(n - e.cash)} more.`); X.sfx.fail && X.sfx.fail(); return false; }
  e.cash -= n; e.spent += n; X.sfx.chime && X.sfx.chime(); return true;
}
function popup(n, why) {
  if (!popEl) return;
  const d = document.createElement('div'); d.className = 'cp'; d.innerHTML = `+$${fmt(n)}${why ? `<small>${esc(why)}</small>` : ''}`;
  popEl.appendChild(d); while (popEl.children.length > 4) popEl.removeChild(popEl.firstChild);
  setTimeout(() => d.remove(), 1800);
}

// distance pay: the farther the splash, the bigger the payout
function distPay(dist, base, per) {
  let pay = base + dist * per, tag = '';
  if (dist >= 110) { pay *= 2; tag = 'LEGENDARY SHOT'; } else if (dist >= 75) { pay *= 1.5; tag = 'SNIPER SHOT'; } else if (dist >= 40) tag = 'LONG SHOT';
  return { pay, tag };
}

// called for every weapon hit; returns true when the hit belongs to an economy target (mural, gallery, dust devil)
export function onBlast(h) {
  if (!X) return false; const ref = h.ref; if (!ref) return false;
  if (ref.ecTarget) { ref.ecTarget.hit(h); return true; }
  // direct hits and blast splashes (POW!, Melting Clock, firework) both pay; the per-person cooldown below stops double pay
  const isR = !!ref.isRanger, isP = !isR && (!!ref.p || ref.crowd != null); // ref.crowd = a background-crowd burner
  if (!isR && !isP) return false;
  const now = performance.now(); if (ref._ecPay && now - ref._ecPay < (isR ? 2500 : 4000)) return false; ref._ecPay = now;
  const dist = h.point.distanceTo(X.P.pos);
  // pays at any star level; a stunned Ranger pays full price too (the 2.5 s cooldown above stops trigger-holding)
  const { pay, tag } = distPay(dist, isR ? 15 : 8, isR ? .8 : .5);
  const e = E(); e.blasts++; if (dist > e.longest) e.longest = dist;
  earn(pay, `${tag ? tag + ' · ' : ''}${Math.round(dist)} m${isR ? '' : ' · splashed a burner'}`);
  return false;
}

// ================= star income =================
function updateStars(dt) {
  const e = E(), st = X.wantedStars();
  if (st <= 0) { e.starT = 0; return; }
  e.starT += dt;
  if (e.starT >= 60) { e.starT -= 60; earn(STAR_PAY[st], `${'★'.repeat(st)} minute on the run`); }
}

// ================= lemonade for the Rangers =================
function buyLemonade(all) {
  const st = X.wantedStars(); if (!st) { X.toast('The Rangers aren’t after you right now. Save the lemonade.'); return; }
  if (!spend(lemonadePrice(st, all))) return;
  const RG = X.RG, f = X.focusPos();
  X.state.wanted = all ? 0 : st - 1; RG.seenT = 0; RG.grace = Math.max(RG.grace || 0, all ? 12 : 6);
  let said = 0;
  for (const r of RG.list) {
    const d = X.d2(r.pos, f); if (!all && d > 90) continue;
    r.sus = 0; r.fx = 'stun'; r.fxT = R(5, 8); if (r.fxIcon) { r.g.remove(r.fxIcon); r.fxIcon = null; }
    if (all || X.state.wanted === 0) { r.st = 'patrol'; r.target.copy(r.pos); } else r.st = 'search';
    if (said < 2 && d < 60) { said++; r.radioT = 0; X.rangerSay(r, pick(['Ooh, lemonade! Thanks, Phoenix!', 'Is this… fresh-squeezed? Okay, five minutes.', 'Dispatch, I’m on a lemonade break.', 'Mmm. We’ll find you after this cup.'])); }
  }
  E().lemonade++;
  X.toast(all ? 'A lemonade drone throws a party for every Ranger in the city. All stars gone!' : 'A lemonade drone zips in with ice-cold lemonade. The Rangers sit down for a sip. One star off.');
  X.floatText(all ? 'Lemonade party: 0 stars' : `Lemonade: ${X.wantedStars()} star${X.wantedStars() === 1 ? '' : 's'}`);
}

// ================= wraps =================
const _texCache = {}, _matCache = {};
function patternTex(kind) {
  if (_texCache[kind]) return _texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const rnd = (() => { let s = 1234 + kind.length * 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  if (kind === 'zebra') { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#111'; for (let i = -2; i < 10; i++) { g.beginPath(); const x0 = i * 32; g.moveTo(x0, 0); for (let y = 0; y <= 256; y += 16) g.lineTo(x0 + Math.sin(y / 40 + i) * 10 + y * .35, y); for (let y = 256; y >= 0; y -= 16) g.lineTo(x0 + 13 + Math.sin(y / 40 + i + .6) * 8 + y * .35, y); g.fill(); } }
  else if (kind === 'polka') { g.fillStyle = '#ff2d55'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + (y % 2) * 16 + 8, y * 32 + 16, 9, 0, TAU); g.fill(); } }
  else if (kind === 'camo') { g.fillStyle = '#ff4fa8'; g.fillRect(0, 0, 256, 256); for (const col of ['#ff8cc6', '#c2186b', '#ffd0e8']) { g.fillStyle = col; for (let i = 0; i < 14; i++) { const x = rnd() * 256, y = rnd() * 256, r = 14 + rnd() * 26; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * .7, rnd() * 3, 0, TAU); g.fill(); } } } }
  else if (kind === 'rainbow') { const cols = ['#ff3b2e', '#ff9a1f', '#ffe600', '#39d353', '#2a7bff', '#7a3fff', '#ff4fa8']; cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 256 / 7, 256, 256 / 7 + 1); }); }
  else if (kind === 'galaxy') { const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, '#120a35'); gr.addColorStop(.5, '#3a1470'); gr.addColorStop(1, '#0b2a5a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${.4 + rnd() * .6})`; const s = rnd() < .1 ? 2.5 : 1.2; g.fillRect(rnd() * 256, rnd() * 256, s, s); } g.fillStyle = 'rgba(255,79,168,.25)'; g.beginPath(); g.ellipse(160, 90, 70, 26, -.5, 0, TAU); g.fill(); }
  else if (kind === 'flames') { g.fillStyle = '#111'; g.fillRect(0, 0, 256, 256); for (const [col, sc] of [['#c21d0e', 1], ['#ff7a1f', .75], ['#ffe600', .45]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 256; x += 32) { g.quadraticCurveTo(x + 6, 256 - 190 * sc, x + 16, 256 - 230 * sc * (.7 + .3 * Math.sin(x))); g.quadraticCurveTo(x + 26, 256 - 120 * sc, x + 32, 256); } g.fill(); } }
  else if (kind === 'lava') { g.fillStyle = '#5a0a06'; g.fillRect(0, 0, 256, 256); for (const col of ['#c21d0e', '#ff5a1f', '#ffb020']) { g.fillStyle = col; for (let i = 0; i < 9; i++) { const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 22; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 1.3, 0, 0, TAU); g.fill(); } } } }
  else if (kind === 'phoenix') { g.fillStyle = '#7a0e05'; g.fillRect(0, 0, 256, 256); for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) { const cx = x * 32 + (y % 2 ? 16 : 0), cy = y * 30; const gr = g.createRadialGradient(cx, cy + 22, 2, cx, cy + 10, 22); gr.addColorStop(0, '#ffe600'); gr.addColorStop(.45, '#ff7a1f'); gr.addColorStop(.8, '#c21d0e'); gr.addColorStop(1, 'rgba(122,14,5,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy + 12, 15, 20, 0, 0, TAU); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return (_texCache[kind] = t);
}
// channel 0 = the gun's own UVs, channel 1 = the box-projected UVs we give car paint
function wrapMat(w, channel) {
  const key = w.id + '|' + (w.pattern ? channel : 0);
  if (_matCache[key]) return _matCache[key];
  const m = new THREE.MeshStandardMaterial({ color: w.pattern ? 0xffffff : w.color, roughness: w.rough ?? .35, metalness: w.metal ?? .15 });
  if (w.pattern) {
    let t = patternTex(w.pattern); if (channel) { t = t.clone(); t.channel = 1; t.needsUpdate = true; }
    m.map = t; if (w.glow) { m.emissiveMap = t; m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = w.glow; }
  } else if (w.glow) { m.emissive.setHex(w.color); m.emissiveIntensity = w.glow; }
  return (_matCache[key] = m);
}
const lum = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;
// the parts that get wrapped: solid, non-glowing, not the ink-black grips and outlines
function wrappable(m) { return m && m.isMeshStandardMaterial && !m.transparent && m.side !== THREE.BackSide && !(m.emissiveIntensity > 0 && lum(m.emissive) > .05) && lum(m.color) > .06; }
export function wrapGun(gun, id) {
  if (!gun || !X) return; const w = WRAP[E().gunWrap[id] || 'factory'] || WRAP.factory;
  gun.g.traverse(o => {
    if (!o.isMesh) return;
    if (o.userData.ecOrig === undefined) o.userData.ecOrig = wrappable(o.material) ? o.material : null;
    if (!o.userData.ecOrig) return;
    o.material = w.id === 'factory' ? o.userData.ecOrig : wrapMat(w, 0);
  });
}

// ================= cars =================
// The car kit paints every car from one palette texture. To wrap a car we find its paint (the colourful swatch
// that covers the most of the body), split those triangles into their own mesh with box-projected UVs, and give
// that mesh the wrap. Glass, lights, grille and tires keep the palette.
const splitCache = {};
function paintSplit(type, body) {
  if (type in splitCache) return splitCache[type];
  splitCache[type] = null;
  try {
    const geo = body.geometry, mtl = body.material, img = mtl.map && mtl.map.image;
    if (!img || !geo.attributes.uv) return null;
    const W = img.width, H = img.height; const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, W, H).data;
    const pos = geo.attributes.position, uv = geo.attributes.uv, nor = geo.attributes.normal, idx = geo.index;
    const triN = (idx ? idx.count : pos.count) / 3, vi = (t, k) => idx ? idx.getX(t * 3 + k) : t * 3 + k;
    const cell = new Int32Array(triN).fill(-1), area = new Map();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < triN; t++) {
      const i0 = vi(t, 0), i1 = vi(t, 1), i2 = vi(t, 2);
      const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3, v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      const x = clamp(Math.floor(u * W), 0, W - 1), y = clamp(Math.floor((mtl.map.flipY ? 1 - v : v) * H), 0, H - 1), o = (y * W + x) * 4;
      const mx = Math.max(px[o], px[o + 1], px[o + 2]), mn = Math.min(px[o], px[o + 1], px[o + 2]);
      if (mx < 70 || (mx - mn) / mx < .32) continue;
      const k = Math.floor(u * 32) + Math.floor(v * 4) * 32; cell[t] = k;
      a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
      area.set(k, (area.get(k) || 0) + b.sub(a).cross(c.sub(a)).length() / 2);
    }
    let best = -1, bestA = 0; for (const [k, ar] of area) if (ar > bestA) { bestA = ar; best = k; }
    if (best < 0) return null;
    geo.computeBoundingBox(); const size = geo.boundingBox.getSize(new THREE.Vector3()); const tile = Math.max(size.x, size.y, size.z) / 3;
    const rest = [], P = [], N = [], U = [], U1 = [];
    const n = new THREE.Vector3();
    for (let t = 0; t < triN; t++) {
      const ids = [vi(t, 0), vi(t, 1), vi(t, 2)];
      if (cell[t] !== best) { rest.push(...ids); continue; }
      a.fromBufferAttribute(pos, ids[0]); b.fromBufferAttribute(pos, ids[1]); c.fromBufferAttribute(pos, ids[2]);
      n.copy(b).sub(a).cross(c.clone().sub(a)).normalize(); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      for (const i of ids) {
        const X0 = pos.getX(i), Y0 = pos.getY(i), Z0 = pos.getZ(i); P.push(X0, Y0, Z0);
        if (nor) N.push(nor.getX(i), nor.getY(i), nor.getZ(i)); U.push(uv.getX(i), uv.getY(i));
        if (ay >= ax && ay >= az) U1.push(X0 / tile, Z0 / tile); else if (ax >= az) U1.push(Z0 / tile, Y0 / tile); else U1.push(X0 / tile, Y0 / tile);
      }
    }
    const restGeo = new THREE.BufferGeometry(); for (const k in geo.attributes) restGeo.setAttribute(k, geo.attributes[k]); restGeo.setIndex(rest);
    const paintGeo = new THREE.BufferGeometry();
    paintGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    if (N.length) paintGeo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else paintGeo.computeVertexNormals();
    paintGeo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); paintGeo.setAttribute('uv1', new THREE.Float32BufferAttribute(U1, 2));
    return (splitCache[type] = { rest: restGeo, paint: paintGeo });
  } catch (err) { console.warn('car paint split', type, err); return null; }
}
const cars = {};          // carId -> vehicle
function buildCarModel(id) {
  const g = X.carModel(id);
  let body = null, most = -1;
  g.traverse(o => { if (o.isMesh && !/wheel/i.test(o.name) && !/wheel/i.test(o.parent && o.parent.name || '')) { const n = o.geometry.attributes.position.count; if (n > most) { most = n; body = o; } } });
  let paint = null;
  if (body) {
    const sp = paintSplit(id, body);
    if (sp) { body.geometry = sp.rest; paint = new THREE.Mesh(sp.paint, body.material); paint.castShadow = paint.receiveShadow = true; body.add(paint); paint.userData.orig = body.material; }
    else { body.material = body.material.clone(); paint = body; paint.userData.orig = body.material; paint.userData.tintOnly = true; }
  }
  return { g, paint };
}
function applyCarWrap(v) {
  if (!v || !v.paint) return; const w = WRAP[E().carWrap[v.carId] || 'factory'] || WRAP.factory; const p = v.paint;
  if (p.userData.tintOnly) { p.material.color.setHex(w.id === 'factory' ? 0xffffff : (w.color || 0xffffff)); p.material.metalness = w.id === 'factory' ? .1 : (w.metal ?? .15); return; }
  p.material = w.id === 'factory' ? p.userData.orig : wrapMat(w, 1);
}
function spawnCar(id, x, z, heading) {
  const def = CAR[id]; if (!def || !X.carModel) return null;
  let v = cars[id];
  if (!v) {
    const m = buildCarModel(id); X.scene.add(m.g);
    v = { kind: 'car', carId: id, name: 'your ' + def.name, g: m.g, pos: m.g.position, heading: 0, speed: 0, max: def.max, boostMax: def.boost, acc: def.acc, turn: def.turn, r: def.r, seat: [0, .35, 0], paint: m.paint, wait: 0 };
    X.vehicles.push(v); cars[id] = v; applyCarWrap(v);
  }
  v.pos.set(x, 0, z); X.collide(v.pos, v.r); v.heading = heading || 0; v.g.rotation.y = v.heading; v.speed = 0;
  return v;
}
function deliverCar(id, quiet) {
  const P = X.P; let x, z, h;
  if (!P.vehicle && !P.sky && !P.ride && !P.flying && P.pos.y < 3) { h = P.heading; x = P.pos.x + Math.cos(h) * 4.5; z = P.pos.z - Math.sin(h) * 4.5; }
  else { const c = X.CAMP; x = c.x + R(-8, 8); z = c.z + R(-8, 8); h = R(0, TAU); }
  spawnCar(id, x, z, h); E().selCar = id;
  if (!quiet) X.toast(`Playa Motors drops off ${CAR[id].name} right next to you. Press E to drive. Shift floors it, but speeding gets the Rangers’ attention.`);
}
function spawnOwnedCars() {
  const e = E(); e.cars.forEach((id, i) => {
    if (cars[id]) return; const p = e.carPos[id]; const c = X.CAMP;
    if (p && typeof p.x === 'number') spawnCar(id, p.x, p.z, p.h); else spawnCar(id, c.x + 10 + i * 6, c.z + 6, R(0, TAU));
  });
}
let carT = 0, wasInCar = false, speedWarn = 0;
function updateCars(dt) {
  const P = X.P, v = P.vehicle, inCar = !!(v && v.kind === 'car');
  // Phoenix rides inside the car: hide the bird so the wings don't poke through the roof
  if (inCar) { X.player.g.visible = false; E().selCar = v.carId; }
  else if (wasInCar && !P.hidden) X.player.g.visible = true;
  wasInCar = inCar;
  if (inCar) {
    if (Math.abs(v.speed) > v.max * 1.04) {
      X.setWanted(X.state.wanted + dt * .22); X.RG.lastSeen.copy(v.pos); X.RG.seenT = 0;
      if (performance.now() - speedWarn > 20000) { speedWarn = performance.now(); X.toast(`Speeding! Over ${mph(v.max)} mph the Rangers come after you. Stars pay by the minute… if you can stay ahead.`); }
    }
  }
  carT -= dt; if (carT <= 0) { carT = 2; for (const id in cars) { const c = cars[id]; E().carPos[id] = { x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), h: +c.heading.toFixed(2) }; } }
}

// ================= the money jobs =================
// Each job: giver (an NPC on the Esplanade), info (phone card + offer), start(J) -> false to refuse, update(J,dt), text(J), target(J), end(J,ok)
const ownedGuns = () => (X.state.weapons || []).filter(id => X.WP && X.WP.WEAPONS.some(w => w.id === id));
const wdef = id => X.WP && X.WP.WEAPONS.find(w => w.id === id);

// --- Mural Painter: a big canvas wall; each square says which blaster paints it
const mural = { built: false, g: null, cv: null, ctx: null, tex: null, cells: [], center: null };
function buildMural() {
  const h = 7.0, gp = X.clockPos(h, 238); X.collide(gp, 6); const t = h / 12 * TAU, rot = Math.atan2(Math.sin(t), -Math.cos(t));
  const g = new THREE.Group(); g.position.copy(gp); g.rotation.y = rot;
  const wood = X.mat(0x6b4f3a, { roughness: .9 });
  for (const x of [-5.3, 5.3]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.35, 6.2, .35), wood); post.position.set(x, 3.1, -.1); post.castShadow = true; g.add(post); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(11, .35, .45), wood); top.position.set(0, 5.95, -.1); g.add(top);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshStandardMaterial({ map: tex, roughness: .85, side: THREE.DoubleSide }));
  board.position.set(0, 3.1, 0); board.receiveShadow = true; g.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(10.2, 5.2, .12), wood); back.position.set(0, 3.1, -.1); g.add(back);
  // banner
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 64; const bx = bc.getContext('2d'); bx.fillStyle = '#ff4fa8'; bx.fillRect(0, 0, 512, 64); bx.fillStyle = '#fff'; bx.font = '900 40px Rubik, system-ui, sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText('THE BLANK CANVAS', 256, 34);
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const ban = new THREE.Mesh(new THREE.PlaneGeometry(6, .75), new THREE.MeshStandardMaterial({ map: bt, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: .35, side: THREE.DoubleSide })); ban.position.set(0, 6.55, 0); g.add(ban);
  X.scene.add(g); g.updateMatrixWorld(true);
  X.obstacles && X.obstacles.push({ x: gp.x, z: gp.z, r: .6 });
  mural.g = g; mural.cv = cv; mural.ctx = cv.getContext('2d'); mural.tex = tex; mural.center = gp; mural.built = true;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    const lx = (-1.5 + i) * 2.5, yb = j === 0 ? 3.1 : .6; const p = new THREE.Vector3(lx, yb + .2, .3); g.localToWorld(p);
    const cell = { i, j, need: null, done: true, pos: p, color: 0xf3ead8, seed: Math.random() * 1000, ref: null };
    cell.ref = { ecTarget: { hit: hh => muralHit(cell, hh) } };
    mural.cells.push(cell);
  }
  drawMural();
}
function drawMural() {
  const g = mural.ctx; if (!g) return; g.fillStyle = '#f3ead8'; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = 'rgba(120,100,70,.18)'; g.lineWidth = 2; for (let y = 0; y < 512; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y + 3); g.stroke(); }
  for (const c of mural.cells) {
    const x = c.i * 256 + 12, y = c.j * 256 + 12, w = 232, h = 232;
    if (c.done && c.need) {
      const col = new THREE.Color(c.color); g.fillStyle = '#' + col.getHexString(); g.fillRect(x, y, w, h);
      let s = c.seed; const rr = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      for (let k = 0; k < 18; k++) { const cc = col.clone().offsetHSL((rr() - .5) * .12, 0, (rr() - .5) * .35); g.fillStyle = '#' + cc.getHexString(); g.beginPath(); g.arc(x + rr() * w, y + rr() * h, 10 + rr() * 34, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(x + rr() * w, y + rr() * h, 3 + rr() * 6, 0, TAU); g.fill(); }
    } else if (c.need) {
      const def = wdef(c.need); const col = def ? hex(def.color) : '#333';
      g.setLineDash([18, 12]); g.lineWidth = 9; g.strokeStyle = col; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.setLineDash([]);
      g.fillStyle = col; g.globalAlpha = .16; g.fillRect(x + 6, y + 6, w - 12, h - 12); g.globalAlpha = 1;
      g.fillStyle = '#2a1a0e'; g.font = '800 26px Rubik, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const words = (def ? def.name : '?').split(' '); words.forEach((wd, k) => g.fillText(wd, x + w / 2, y + h / 2 - (words.length - 1) * 16 + k * 32));
      g.fillStyle = col; g.beginPath(); g.arc(x + w / 2, y + 40, 16, 0, TAU); g.fill();
    }
  }
  mural.tex.needsUpdate = true;
}
let wrongT = 0;
function muralHit(cell, h) {
  const J = X.state.job; if (!J || J.id !== 'mural' || cell.done || !h.direct) return;
  if (h.weapon.id !== cell.need) { if (performance.now() - wrongT > 1500) { wrongT = performance.now(); X.floatText(`Wrong color! That square needs the ${wdef(cell.need).name}.`); } return; }
  cell.done = true; cell.color = h.weapon.color; drawMural(); J.left--; earn(40, 'mural square');
  if (J.left <= 0) { earn(120, 'mural finished'); X.endJob(true, 'The mural is done! The Blank Canvas crew throws glitter in the air and names it after you.', 25); }
}

// --- Shooting Gallery: cardboard Rangers pop up; pay by distance
const gallery = { built: false, cut: [], line: null };
function cutoutTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 224; const g = c.getContext('2d');
  g.fillStyle = '#c9a878'; g.fillRect(0, 0, 128, 224); g.fillStyle = '#d9c690'; g.fillRect(24, 70, 80, 120); g.fillStyle = '#ffa21a'; g.fillRect(24, 110, 80, 10);
  g.fillStyle = '#f0d0b8'; g.beginPath(); g.arc(64, 48, 26, 0, TAU); g.fill(); g.fillStyle = '#8a7a4a'; g.fillRect(30, 18, 68, 12); g.fillRect(42, 6, 44, 16);
  g.fillStyle = '#2a1a0e'; g.fillRect(52, 44, 6, 6); g.fillRect(70, 44, 6, 6); g.fillRect(54, 60, 20, 4); g.font = '900 28px Rubik, system-ui'; g.textAlign = 'center'; g.fillText('?', 64, 165);
  g.strokeStyle = '#6b4f3a'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 218);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildGallery() {
  const H = 8.1; const tex = cutoutTex(); const board = new THREE.MeshStandardMaterial({ map: tex, roughness: .9, side: THREE.DoubleSide });
  const postM = X.mat(0x4a3b2e, { roughness: .9 });
  // the booth on the firing line
  // the booth stands behind the firing line, its sign facing the street, so nothing blocks the range
  const bp = X.clockPos(H, 263); X.collide(bp, 2.5); const booth = new THREE.Group(); booth.position.copy(bp); booth.rotation.y = Math.atan2(bp.x, bp.z);
  for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.6, 1.1, .5), X.mat(k % 2 ? 0xff4fa8 : 0xfff2c0, { roughness: .6 })); s.position.set(-1.5 + k * .6, .55, 0); s.castShadow = true; booth.add(s); }
  const sign = document.createElement('canvas'); sign.width = 512; sign.height = 96; const sx = sign.getContext('2d'); sx.fillStyle = '#1a0610'; sx.fillRect(0, 0, 512, 96); sx.fillStyle = '#ffd23f'; sx.font = '900 46px Rubik, system-ui'; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText('TIN RANGER CARNIVAL', 256, 50);
  const st = new THREE.CanvasTexture(sign); st.colorSpace = THREE.SRGBColorSpace;
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .68), new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .5, side: THREE.DoubleSide })); sg.position.set(0, 2.6, 0); booth.add(sg);
  for (const x of [-1.75, 1.75]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.9, .12), postM); p.position.set(x, 1.45, 0); booth.add(p); }
  X.scene.add(booth); gallery.line = X.clockPos(H, 254);
  for (let k = 0; k < 8; k++) {
    const r = 240 - k * 7, h = H + (k % 2 ? 1 : -1) * (.04 + (k % 3) * .035); const p = X.clockPos(h, r); X.collide(p, .8);
    const lp = X.clockPos(H, 254); const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(lp.x - p.x, lp.z - p.z);
    const piv = new THREE.Group(); g.add(piv);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, .06), board); b.position.y = 1.15; b.castShadow = true; piv.add(b);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.1, .3, .1), postM); post.position.y = .15; g.add(post);
    g.visible = false; X.scene.add(g);
    const c = { g, piv, pos: new THREE.Vector3(p.x, .2, p.z), up: false, t: 0, k: 0 };
    c.ref = { ecTarget: { hit: hh => galleryHit(c, hh) } };
    gallery.cut.push(c);
  }
  gallery.built = true;
}
function galleryHit(c, h) {
  const J = X.state.job; if (!J || J.id !== 'gallery' || !c.up || !h.direct) return;
  c.up = false; c.t = 0; J.score++;
  const dist = h.point.distanceTo(X.P.pos); const { pay, tag } = distPay(dist, 4, .7);
  earn(pay, `${tag ? tag + ' · ' : ''}${Math.round(dist)} m · target ${J.score}`); X.sfx.tone && X.sfx.tone(980, .08, 'triangle', .1);
}

// --- Janitor: scrub marked porta-potties; the last one becomes your VIP potty
let vipSprite = null;
function textSprite(text, fg, bg, w) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(4, 4, 248, 88, 40) : g.rect(4, 4, 248, 88); g.fill();
  g.fillStyle = fg; g.font = '900 46px Rubik, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); sp.scale.set(w || 2.2, (w || 2.2) * 96 / 256, 1); return sp;
}
function placeVip() {
  const i = E().vip; const h = X.RG.hides[i]; if (!h) return;
  if (!vipSprite) { vipSprite = textSprite('★ VIP', '#1a0e04', '#ffd23f', 1.8); X.scene.add(vipSprite); }
  vipSprite.position.set(h.pos.x, 3.6, h.pos.z);
}
export function onEnterHide(h) {
  if (!X) return false; const J = X.state.job;
  if (J && J.id === 'janitor' && J.marks.has(h)) {
    const m = J.marks.get(h); X.scene.remove(m); J.marks.delete(h); J.left--;
    earn(35, 'porta-potty scrubbed'); X.floatText(J.left ? `Scrubbed sparkling clean · ${J.left} to go` : 'Scrubbed sparkling clean!');
    if (J.left <= 0) {
      earn(100, 'Porta-Potty Patrol bonus'); const first = E().vip < 0; E().vip = X.RG.hides.indexOf(h); placeVip();
      X.endJob(true, first ? 'Shift done! The Sanitation Station makes this potty your VIP potty (gold star): Rangers can never tell you went in.' : 'Shift done! Your VIP potty moves here, gold star and all.', 25);
    }
  }
  return E().vip >= 0 && X.RG.hides[E().vip] === h;
}

// --- Playa Photographer: photo mode (K) with the right art in frame
const _pv = new THREE.Vector3();
function flash() { if (!flashEl) return; flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go'); X.sfx.tone && (X.sfx.tone(2400, .03, 'square', .05), setTimeout(() => X.sfx.tone(900, .06, 'triangle', .06), 40)); }
export function onPhoto() {
  if (!X) return; const J = X.state.job; if (!J || J.id !== 'photo') return;
  flash(); const cam = X.camera; let got = null;
  for (const p of J.targets) {
    if (J.shot.has(p)) continue; if (p.pos.distanceTo(cam.position) > 75) continue;
    _pv.copy(p.pos); _pv.y += 3; _pv.project(cam); if (_pv.z < 1 && Math.abs(_pv.x) < .85 && Math.abs(_pv.y) < .85) { got = p; break; }
  }
  if (!got) { X.floatText('Nice shot, but the Gazette didn’t order that one.'); return; }
  J.shot.add(got); const hr = X.state.time % 24;
  let mult = 1, why = '';
  if ((hr > 5.8 && hr < 7.6) || (hr > 17.6 && hr < 19.4)) { mult = 2; why = 'golden hour'; } else if (hr < 5.8 || hr > 19.4) { mult = 1.5; why = 'night shot'; }
  if (X.state.dust > .4) { mult *= 1.5; why = why ? why + ' + dust storm' : 'dust storm drama'; }
  earn(70 * mult, `photo: ${got.def.title}${why ? ' · ' + why : ''}`);
  if (J.shot.size >= J.targets.length) { earn(100, 'photo set complete'); X.endJob(true, 'The Dusty Gazette runs your photos on the front page!', 20); }
}

// --- Dust Devil Wrangler: blast dust devils apart
function spawnJobDevil(J) {
  const f = X.focusPos(); let d = X.devils.find(q => q.life <= 0) || X.devils[0]; if (!d) return null;
  for (let k = 0; k < 10; k++) { const a = R(0, TAU), r = R(45, 80); const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (Math.hypot(x, z) < 560) { d.g.position.set(x, 0, z); break; } }
  d.life = 69; d.dir = R(0, TAU); d.g.visible = true; d.g.scale.setScalar(.1); d.ecHP = 40; d.ecMax = 40; d.ecJob = true;
  d.ecRef = d.ecRef || { ecTarget: { hit: hh => devilHit(d, hh) } };
  J.devil = d; return d;
}
function devilHit(d, h) {
  const J = X.state.job; if (!J || J.id !== 'devils' || J.devil !== d || !d.ecJob) return;
  const w = h.weapon; const dmg = h.direct ? clamp(Math.round(4 / (w.rate * (w.pellets || 1))), 1, 8) : .5;
  d.ecHP -= dmg;
  if (d.ecHP <= 0) {
    d.ecJob = false; d.life = Math.min(d.life, 1.5); J.left--; J.devil = null; earn(60, 'dust devil busted');
    if (J.left <= 0) { earn(100, 'Weather Watchers bonus'); X.endJob(true, 'Three dust devils down! The Weather Watchers hand you a lifetime supply of goggles.', 25); }
    else { X.floatText(`Busted! ${J.left} to go`); J.next = 3; }
  }
}

// --- Sky Courier: rush a hot grilled cheese across the city
function sandwich() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(.34, .06, .34), X.mat(0xc98a3c, { roughness: .8 })));
  const ch = new THREE.Mesh(new THREE.BoxGeometry(.36, .03, .36), X.mat(0xffc531, { roughness: .5 })); ch.position.y = .045; g.add(ch);
  const top = new THREE.Mesh(new THREE.BoxGeometry(.34, .06, .34), X.mat(0xd99a4a, { roughness: .8 })); top.position.y = .09; g.add(top);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowMap, color: 0xffb35a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .7 })); glow.scale.set(1, 1, 1); g.add(glow);
  g.position.set(.32, 1.05, .32); return g;
}

const JOBS = {
  mural: {
    giver: { name: 'the Blank Canvas camp', at: h => h.clockPos(7.0, 256), outfit: { kind: 'mage', body: 0xffffff, cape: 0xff4fa8, hat: 0x46f1ff } },
    info: { title: 'Mural Painter', blurb: 'Paint the giant wall with the exact blasters the sketch calls for. $40 a square, $120 when it’s done.', where: 'The Blank Canvas · 7:00 & Esplanade', offer: '"Our wall is blank and the party is tonight! Every square on the sketch names the blaster that paints it. Splash each square with the right one?"' },
    start(J) {
      if (!mural.built) return false; const guns = ownedGuns(); if (!guns.length) { X.toast('You need a blaster first.'); return false; }
      const use = guns.slice().sort(() => Math.random() - .5).slice(0, 3);
      for (const c of mural.cells) { c.need = pick(use); c.done = false; c.seed = Math.random() * 1000; }
      drawMural(); J.left = mural.cells.length;
      X.toast(`Paint all 8 squares on the Blank Canvas wall. You need: ${[...new Set(mural.cells.map(c => wdef(c.need).name))].join(', ')}. Switch blasters with 1–0.`);
    },
    text: J => `Paint the Blank Canvas wall: ${mural.cells.length - J.left} of ${mural.cells.length} squares. Each square names its blaster.`,
    target: () => mural.center,
  },
  gallery: {
    giver: { name: 'the Tin Ranger Carnival', at: h => h.clockPos(8.1, 256), outfit: { kind: 'barbarian', body: 0xfff2c0, cape: 0xff4fa8, hat: 0xffd23f } },
    info: { title: 'Shooting Gallery', blurb: 'Splash pop-up cardboard Rangers for 45 seconds. Every hit pays, and far targets pay the most.', where: 'Tin Ranger Carnival · 8:00 & Esplanade', offer: '"Step right up! Cardboard Rangers pop up for 45 seconds. Every splash pays, the far ones pay double. Beat the high score!"' },
    start(J) {
      if (!gallery.built) return false; if (!ownedGuns().length) { X.toast('You need a blaster first.'); return false; }
      J.time = 45; J.score = 0; J.popT = 1; for (const c of gallery.cut) { c.g.visible = true; c.up = false; c.k = 0; }
      X.toast('Stand by the carnival booth and splash the cardboard Rangers as they pop up. Go!');
    },
    update(J, dt) {
      J.time -= dt; J.popT -= dt;
      const ups = gallery.cut.filter(c => c.up).length;
      if (J.popT <= 0 && ups < 3) { J.popT = R(.4, .9); const down = gallery.cut.filter(c => !c.up && c.k < .05); if (down.length) { const c = pick(down); c.up = true; c.t = clamp(2.6 - (45 - J.time) * .02, 1.4, 2.6); } }
      for (const c of gallery.cut) { if (c.up) { c.t -= dt; if (c.t <= 0) c.up = false; } c.k = clamp(c.k + (c.up ? dt * 6 : -dt * 5), 0, 1); c.piv.rotation.x = (1 - c.k) * -1.5; }
      if (J.time <= 0) {
        const e = E(), best = J.score > e.best.gallery; if (best) e.best.gallery = J.score;
        earn(J.score * 8, `gallery score ${J.score}`);
        X.endJob(true, `Time! You hit ${J.score} cardboard Rangers.${best ? ' New high score!' : ` High score: ${e.best.gallery}.`}`, 10 + J.score);
      } else if (J.time < 6 && Math.floor(J.time) !== Math.floor(J.time + dt)) X.sfx.tick && X.sfx.tick();
    },
    text: J => `Splash the pop-up Rangers! Hits: ${J.score} · ${fmtSec(J.time)} left · best ${E().best.gallery}`,
    target: () => gallery.line,
    end() { for (const c of gallery.cut) { c.up = false; c.k = 0; c.g.visible = false; } },
  },
  cup: {
    giver: { name: 'Pebble the bookie', at: h => { const w = h.stadWorld(0, STAD_FOOT.hz + 6); return new THREE.Vector3(w.x, 0, w.z); }, outfit: { kind: 'knight', body: 0x8a8a8a, cape: 0xff6b35, hat: 0x5a5a5a } },
    info: { title: 'Stone Cup Striker', blurb: 'Score a goal in the Stone Cup within 4 minutes for $300. Any goal you score pays a $100 prize.', where: 'Pebble · outside the Stone Stadium', offer: '"Psst. The Lava Rocks and the Granite Giants never let anyone score on them. Put the big stone ball in a net in four minutes and I pay $300."' },
    start(J) { J.timer = 240; X.toast('Run into the giant stone ball and push it into either goal. Four minutes!'); },
    update(J, dt) { J.timer -= dt; if (J.timer <= 0) X.endJob(false, 'Time’s up. Pebble shrugs: "Stones are hard to beat."', 0); else if (J.timer < 10 && Math.floor(J.timer) !== Math.floor(J.timer + dt)) X.sfx.tick && X.sfx.tick(); },
    text: J => `Score a goal in the Stone Cup: run into the giant ball and push it into a net. ${fmtSec(J.timer)} left.`,
    target: () => X.STADIUM.pos,
  },
  courier: {
    giver: { name: 'the Grilled Cheese Collective', at: h => h.clockPos(6.55, 258), outfit: { kind: 'rogue', body: 0xffc531, cape: 0xc98a3c, hat: 0xfff2c0 } },
    info: { title: 'Sky Courier', blurb: 'Rush a hot grilled cheese across the city before it gets cold. Flying (V) is fastest.', where: 'Grilled Cheese Collective · 6:30 & Esplanade', offer: '"Order up! A camp way across the city wants a hot grilled cheese, and it goes cold fast. You can fly, right?"' },
    start(J) {
      const from = X.focusPos(); let p, n = 0;
      do { p = X.clockPos(R(2.2, 9.8), pick([290, 320, 350, 380, 410, 440]) + R(-3, 3)); n++; } while (n < 60 && (X.d2(p, from) < 280 || X.d2(p, from) > 520));
      J.dest = p; J.addr = X.address(p.x, p.z); J.timer = Math.round(X.d2(p, from) / 13 + 15); J.iceMesh = sandwich(); X.player.g.add(J.iceMesh);
      X.toast(`Hot grilled cheese for ${J.addr}. ${J.timer} seconds before it goes cold. Press V to fly!`);
    },
    update(J, dt) {
      J.timer -= dt; const f = X.focusPos();
      if (X.d2(f, J.dest) < 12 && f.y < 25) { earn(120 + J.timer * 4, 'grilled cheese delivered'); X.endJob(true, 'Delivered hot! The camp cheers so loud the Man can hear it.', 25); }
      else if (J.timer <= 0) X.endJob(false, 'The grilled cheese went cold. The Collective will make another.', 0);
      else if (J.timer < 10 && Math.floor(J.timer) !== Math.floor(J.timer + dt)) X.sfx.tick && X.sfx.tick();
    },
    text: J => `Deliver the grilled cheese to ${J.addr}. ${fmtSec(J.timer)} before it goes cold.`,
    target: J => J.dest,
  },
  photo: {
    giver: { name: 'the Dusty Gazette', at: h => h.clockPos(4.0, 252), outfit: { kind: 'hooded', body: 0xf4f1ea, cape: 0x2a2a30, hat: 0xf4f1ea } },
    info: { title: 'Playa Photographer', blurb: 'Photograph three art pieces for the paper (press K for photo mode). Golden hour, night and dust storms pay extra.', where: 'Dusty Gazette · 4:00 & Esplanade', offer: '"Front page needs pictures! Get these three masterpieces in your camera. Sunset shots pay double, and nobody beats a dust-storm photo."' },
    start(J) {
      const ps = (X.masters && X.masters.pieces || []).slice(); if (ps.length < 3) { X.toast('The gallery isn’t set up yet. Try again later.'); return false; }
      const f = X.focusPos(); ps.sort((a, b) => X.d2(a.pos, f) - X.d2(b.pos, f)); const pool = ps.slice(0, 8).sort(() => Math.random() - .5);
      J.targets = pool.slice(0, 3); J.shot = new Set();
      X.toast(`Photograph: ${J.targets.map(p => '"' + p.def.title + '"').join(', ')}. Walk close, get it on screen, press K.`);
    },
    text: J => `Photos (press K with the art on screen): ${J.targets.map(p => (J.shot.has(p) ? '✓ ' : '') + p.def.title).join(' · ')}`,
    target: J => { const f = X.focusPos(); let b = null, bd = 1e9; for (const p of J.targets) if (!J.shot.has(p)) { const d = X.d2(p.pos, f); if (d < bd) { bd = d; b = p.pos; } } return b; },
  },
  devils: {
    giver: { name: 'the Weather Watchers', at: h => h.clockPos(2.4, 252), outfit: { kind: 'knight', body: 0xcbb38c, cape: 0x46f1ff, hat: 0xcbb38c } },
    info: { title: 'Dust Devil Wrangler', blurb: 'Blast three dust devils apart before they wreck a camp. The Neon Beam shreds them.', where: 'Weather Watchers · 2:30 & Esplanade', offer: '"Dust devils keep spinning up and knocking over our shade. Blast them apart for us? Three should calm the sky down."' },
    start(J) { if (!X.devils || !X.devils.length) return false; if (!ownedGuns().length) { X.toast('You need a blaster first.'); return false; } J.left = 3; J.next = 0; J.devil = null; X.toast('A dust devil is spinning up nearby. Blast it until it falls apart!'); },
    update(J, dt) {
      if (!J.devil) { J.next -= dt; if (J.next <= 0) spawnJobDevil(J); return; }
      const d = J.devil; if (d.life < 30) d.life = 50;                       // keep it spinning while it's the target
      if (X.d2(d.g.position, X.focusPos()) > 260) spawnJobDevil(J);
    },
    text: J => J.devil ? `Blast the dust devil apart: ${Math.max(0, Math.round(J.devil.ecHP / J.devil.ecMax * 100))}% left · ${J.left} to go` : `Watch for the next dust devil… ${J.left} to go`,
    target: J => J.devil ? J.devil.g.position : null,
    end(J) { if (J.devil) { J.devil.ecJob = false; J.devil.life = Math.min(J.devil.life, 3); } },
  },
  janitor: {
    giver: { name: 'the Sanitation Station', at: h => h.clockPos(9.6, 252), outfit: { kind: 'rogue', body: 0x46f1ff, cape: 0x2c6fd1, hat: 0xffffff } },
    info: { title: 'Porta-Potty Patrol', blurb: 'Scrub five marked porta-potties. Finish and one becomes your VIP potty: Rangers never see you go in.', where: 'Sanitation Station · 9:30 & Esplanade', offer: '"Glamorous work, we know. Five potties need a scrub. Do it and we’ll give you a VIP potty: gold star, and no Ranger will ever see you slip inside."' },
    start(J) {
      const hs = X.RG.hides; if (hs.length < 5) return false; const f = X.focusPos();
      const near = hs.slice().sort((a, b) => X.d2(a.pos, f) - X.d2(b.pos, f)).slice(0, 10).sort(() => Math.random() - .5).slice(0, 5);
      J.marks = new Map(); for (const h of near) { const s = textSprite('CLEAN ME', '#0b2a4a', '#46f1ff', 2); s.position.set(h.pos.x, 3.4, h.pos.z); X.scene.add(s); J.marks.set(h, s); }
      J.left = 5; X.toast('Five porta-potties are marked CLEAN ME. Step inside each one (E) to scrub it.');
    },
    update(J) { const t = performance.now() * .004; for (const s of J.marks.values()) s.position.y = 3.4 + Math.sin(t + s.position.x) * .15; },
    text: J => `Scrub the porta-potties marked CLEAN ME (step in with E): ${5 - J.left} of 5.`,
    target: J => { const f = X.focusPos(); let b = null, bd = 1e9; for (const h of J.marks.keys()) { const d = X.d2(h.front, f); if (d < bd) { bd = d; b = h.front; } } return b; },
    end(J) { for (const s of J.marks.values()) X.scene.remove(s); J.marks.clear(); },
  },
};

// game.js calls this right after defining GIVERS and JOB_INFO (before the world is built)
export function registerJobs(GIVERS, JOB_INFO, helpers) {
  for (const id in JOBS) {
    const j = JOBS[id]; let pos; try { pos = j.giver.at(helpers); } catch (err) { console.warn('job giver', id, err); continue; }
    GIVERS[id] = { name: j.giver.name, job: id, pos, outfit: j.giver.outfit }; JOB_INFO[id] = j.info;
  }
}
export const ownsJob = id => id in JOBS;
export function startJob(id) { const J = { id, t: 0 }; if (JOBS[id].start(J) === false) return null; return J; }
export function updateJob(J, dt) { const j = JOBS[J.id]; if (j && j.update) j.update(J, dt); }
export function jobText(J) { const j = JOBS[J.id]; return j ? j.text(J) : ''; }
export function jobTarget(J) { const j = JOBS[J.id]; return j && j.target ? j.target(J) : null; }
// every job ending comes through here (game.js endJob): clean up ours, and pay the classic jobs in dollars too
export function endJob(J, ok, karma) {
  if (!X) return;
  const j = JOBS[J.id]; if (j) { if (j.end) j.end(J, ok); return; }
  if (karma > 0) earn(karma * 4, (X.JOB_INFO && X.JOB_INFO[J.id] ? X.JOB_INFO[J.id].title : 'job') + (ok ? '' : ' (partial)'));
}
export function onGoal(e) {
  if (!X || !e.byPhoenix) return; E().cupGoals++;
  const J = X.state.job;
  if (J && J.id === 'cup') { earn(300, 'Stone Cup goal'); X.endJob(true, 'GOAL! Pebble pays up, grumbling about "lucky bounces".', 30); }
  else earn(100, 'Stone Cup goal prize');
}

// extra weapon targets (mural squares, pop-up Rangers, the job's dust devil)
export function addTargets(out, f) {
  if (!X) return; const J = X.state.job; if (!J) return;
  if (J.id === 'mural') { for (const c of mural.cells) if (!c.done && c.pos.distanceTo(f) < 120) out.push({ pos: c.pos, r: 1.05, h: 2.1, ref: c.ref }); }
  else if (J.id === 'gallery') { for (const c of gallery.cut) if (c.up && c.k > .6) out.push({ pos: c.pos, r: .55, h: 1.9, ref: c.ref }); }
  else if (J.id === 'devils' && J.devil && J.devil.ecJob) { const d = J.devil, s = d.g.scale.x; out.push({ pos: d.g.position, r: 1 + 2.2 * s, h: 30 * s, ref: d.ecRef }); }
}

// ================= shop (a phone tab) =================
export function renderShop() {
  const e = E(), st = X.wantedStars(), gun = X.state.weapon, P = X.P;
  const drivingCar = P.vehicle && P.vehicle.kind === 'car' ? P.vehicle.carId : null, car = drivingCar || (e.selCar && e.cars.includes(e.selCar) ? e.selCar : null);
  let h = `<div class="ph-card eco-wallet"><span class="meta">Dusty Dollars</span><h4 class="eco-big">$${fmt(e.cash)}</h4>
    <p>Splash Rangers and burners: the farther away, the more you earn. Every minute you keep stars pays too: ${STAR_PAY.slice(1).map((p, i) => `${i + 1}★ $${p}`).join(' · ')}. Side jobs pay as well.</p></div>`;
  // lemonade
  h += '<h5>Lemonade for the Rangers</h5>';
  h += `<div class="ph-card${st ? ' on' : ''}"><span class="meta">${st ? `You have ${st} star${st > 1 ? 's' : ''}` : 'No stars right now'}</span><h4>Ice-cold lemonade, delivered by drone</h4>
    <p>The Rangers stop for a sip. Prices go up with every star.</p>
    <div class="eco-row"><button data-act="eco" data-id="lem:1" ${st ? '' : 'disabled'}>One star off${st ? ` · $${fmt(lemonadePrice(st, false))}` : ''}</button>
    <button data-act="eco" data-id="lem:all" ${st > 1 ? '' : 'disabled'}>Lemonade party: all stars${st > 1 ? ` · $${fmt(lemonadePrice(st, true))}` : ''}</button></div></div>`;
  // blasters
  if (X.WP) {
    h += '<h5>Blasters</h5><div class="eco-grid">';
    for (const w of X.WP.WEAPONS) {
      if (w.story && !X.state.weapons.includes(w.id)) continue; // story blasters are won, not bought
      const own = X.state.weapons.includes(w.id), price = GUN_PRICE[w.id] ?? 500;
      h += `<div class="eco-tile${gun === w.id ? ' on' : ''}"><i class="eco-sw" style="background:${hex(w.color)}"></i><b>${esc(w.name)}</b><small>${esc(w.artist)}</small>
        ${own ? `<button data-act="eco" data-id="equip:${w.id}" ${gun === w.id ? 'disabled' : ''}>${gun === w.id ? 'In hand' : 'Owned · hold it'}</button>` : `<button data-act="eco" data-id="buy:gun:${w.id}" ${e.cash >= price ? '' : 'disabled'}>Buy $${fmt(price)}</button>`}</div>`;
    }
    h += '</div>';
  }
  // wraps
  const gname = gun && wdef(gun) ? wdef(gun).name : null;
  h += `<h5>Wraps</h5><div class="ph-card"><p>Buy a wrap once, use it on any blaster and any car. ${gname ? `In hand: <b>${esc(gname)}</b> (${esc(WRAP[e.gunWrap[gun] || 'factory'].name)}).` : 'Take a blaster out to wrap it.'} ${car ? `Car: <b>${esc(CAR[car].name)}</b> (${esc(WRAP[e.carWrap[car] || 'factory'].name)}).` : ''}</p></div><div class="eco-grid">`;
  for (const w of WRAPS) {
    const own = e.wraps.includes(w.id), onGun = gun && (e.gunWrap[gun] || 'factory') === w.id, onCar = car && (e.carWrap[car] || 'factory') === w.id;
    h += `<div class="eco-tile${onGun || onCar ? ' on' : ''}"><i class="eco-sw" style="background:${wrapCss(w)}"></i><b>${esc(w.name)}</b>`;
    if (!own) h += `<button data-act="eco" data-id="buy:wrap:${w.id}" ${e.cash >= w.price ? '' : 'disabled'}>Buy $${fmt(w.price)}</button>`;
    else h += `<div class="eco-row"><button data-act="eco" data-id="wrapgun:${w.id}" ${gun && !onGun ? '' : 'disabled'}>${onGun ? 'On blaster' : 'Blaster'}</button><button data-act="eco" data-id="wrapcar:${w.id}" ${car && !onCar ? '' : 'disabled'}>${onCar ? 'On car' : 'Car'}</button></div>`;
    h += '</div>';
  }
  h += '</div>';
  // cars
  h += '<h5>Playa Motors</h5>';
  for (const c of CAR_DEFS) {
    const own = e.cars.includes(c.id), driving = drivingCar === c.id;
    h += `<div class="ph-card${car === c.id ? ' on' : ''}"><span class="meta">${own ? (driving ? 'Driving it' : 'In your garage') : `$${fmt(c.price)}`} · cruises ${mph(c.max)} mph, floored ${mph(c.boost)}</span><h4>${esc(c.name)}</h4><p>${esc(c.blurb)}</p>
      ${own ? `<button data-act="eco" data-id="call:${c.id}" ${driving ? 'disabled' : ''}>${driving ? 'Driving' : 'Bring it here'}</button>` : `<button data-act="eco" data-id="buy:car:${c.id}" ${e.cash >= c.price ? '' : 'disabled'}>Buy $${fmt(c.price)}</button>`}</div>`;
  }
  return h;
}
// returns 'close' when the phone should close
export function shopAction(id) {
  const e = E(); const [a, b, c] = id.split(':');
  if (a === 'lem') { buyLemonade(b === 'all'); return 'close'; }
  if (a === 'buy' && b === 'gun') { if (X.state.weapons.includes(c) || (wdef(c) && wdef(c).story)) return; if (!spend(GUN_PRICE[c] ?? 500)) return; X.giveWeapon(c); X.toast(`${wdef(c).name} is yours. It’s in your hand.`); return; }
  if (a === 'equip') { X.equip(b); return; }
  if (a === 'buy' && b === 'wrap') { const w = WRAP[c]; if (!w || e.wraps.includes(c)) return; if (!spend(w.price)) return; e.wraps.push(c); X.toast(`${w.name} wrap bought. Put it on a blaster or a car.`); return; }
  if (a === 'wrapgun') { const g = X.state.weapon; if (!g || !e.wraps.includes(b)) return; e.gunWrap[g] = b; wrapGun(X.W.guns[g], g); X.saveGame(); return; }
  if (a === 'wrapcar') { const P = X.P; const car = P.vehicle && P.vehicle.kind === 'car' ? P.vehicle.carId : e.selCar; if (!car || !e.wraps.includes(b)) return; e.carWrap[car] = b; applyCarWrap(cars[car]); X.saveGame(); return; }
  if (a === 'buy' && b === 'car') { if (e.cars.includes(c)) return; if (!spend(CAR[c].price)) return; e.cars.push(c); deliverCar(c); X.saveGame(); return 'close'; }
  if (a === 'call') { const P = X.P; if (P.vehicle && P.vehicle.carId === b) return; if (P.vehicle) { X.toast('Hop off first, then call your car.'); return; } deliverCar(b, true); X.toast(`A Playa Motors valet drops off your ${CAR[b].name}.`); return 'close'; }
}

// ================= HUD =================
export function hud() {
  if (!cashEl) return; const e = E();
  const t = '$' + fmt(e.cash); if (cashEl.firstChild.nodeValue !== t) cashEl.firstChild.nodeValue = t;
  const st = X.wantedStars();
  if (st > 0) { starEl.hidden = false; const s = `${st}★ pays $${STAR_PAY[st]}/min · next in ${fmtSec(60 - e.starT)}`; if (starEl.textContent !== s) starEl.textContent = s; }
  else starEl.hidden = true;
}
export function statsRows() {
  const e = E(); return [['Dusty Dollars earned', '$' + fmt(e.earned)], ['Dusty Dollars spent', '$' + fmt(e.spent)], ['Longest paid shot', Math.round(e.longest) + ' m'], ['Lemonades bought', e.lemonade], ['Meals eaten', e.meals || 0], ['Shooting gallery best', e.best.gallery], ['Stone Cup goals', e.cupGoals], ['Cars owned', e.cars.length]];
}

// ================= setup, per-frame =================
export function initEconomy(ctx) {
  X = ctx;
  cashEl = $('#cash'); starEl = $('#starpay'); popEl = $('#cashpop'); flashEl = $('#ecflash');
  try { buildMural(); } catch (err) { console.warn('mural', err); }
  try { buildGallery(); } catch (err) { console.warn('gallery', err); }
  try { buildShopBooth(); } catch (err) { console.warn('shop booth', err); }
  for (const f of FOOD) try { buildFoodStand(f); } catch (err) { console.warn('food stand', f.id, err); }
}
// --- the Blaster Shop: a booth on the Esplanade at 5:20 (the shop also works from the phone). E at the counter opens it.
export const SHOP = { pos: null, front: null, rot: 0, spin: null };
function buildShopBooth() {
  const h = 5.33, p = X.clockPos(h, 245); const out = new THREE.Vector3(p.x, 0, p.z).normalize();
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(out.x, out.z); // local +z faces the Esplanade
  SHOP.pos = new THREE.Vector3(p.x, 0, p.z); SHOP.front = SHOP.pos.clone().addScaledVector(out, 3.4); SHOP.rot = g.rotation.y;
  const wood = X.mat(0x5a4130, { roughness: .9 }), cream = X.mat(0xfff2c0, { roughness: .6 }), pink = X.mat(0xff4fa8, { roughness: .45 });
  const box = (w, hh, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const label = (txt, sub, w, hh, bg, fg) => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * hh / w); const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(8, 8, c.width - 16, c.height - 16);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${Math.round(c.height * (sub ? .42 : .6))}px Rubik, system-ui`; x.fillText(txt, 256, c.height * (sub ? .4 : .52));
    if (sub) { x.font = `600 ${Math.round(c.height * .2)}px Rubik, system-ui`; x.fillText(sub, 256, c.height * .78); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  // counter with a striped front, back board with blasters on it, posts, striped awning, glowing sign
  box(4.4, 1.1, 1, cream, 0, .55, .3);
  const stripes = document.createElement('canvas'); stripes.width = 256; stripes.height = 64; { const x = stripes.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff2c0' : '#ff4fa8'; x.fillRect(i * 32, 0, 32, 64); } }
  const stT = new THREE.CanvasTexture(stripes); stT.colorSpace = THREE.SRGBColorSpace;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshStandardMaterial({ map: stT, roughness: .6 })); front.position.set(0, .55, .81); g.add(front);
  box(4.6, .1, 1.2, wood, 0, 1.15, .3);
  box(4.6, 2.6, .14, wood, 0, 1.6, -1.1);
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.7), new THREE.MeshStandardMaterial({ map: label('', '', 4.2, 1.7, '#2a1d14', '#ff4fa8'), roughness: .9 })); peg.position.set(0, 1.85, -1.02); g.add(peg);
  for (const x of [-2.2, 2.2]) for (const z of [-1.1, .75]) box(.14, 3.2, .14, wood, x, 1.6, z);
  const awn = new THREE.Mesh(new THREE.BoxGeometry(4.9, .08, 2.5), new THREE.MeshStandardMaterial({ map: stT, roughness: .7 })); awn.position.set(0, 3.25, -.1); awn.rotation.x = .16; awn.castShadow = true; g.add(awn);
  const st = label('BLASTER SHOP', 'Dusty Dollars welcome', 4.4, 1.1, '#1a0610', '#ffd23f');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .55, side: THREE.DoubleSide })); sign.position.set(0, 3.95, .95); g.add(sign);
  // the blasters on the back board, and a giant one turning on the roof
  if (X.WP && X.WP.buildGun) {
    ['dots', 'bubble', 'firework', 'glitter'].forEach((id, i) => { try { const gun = X.WP.buildGun(id); gun.g.scale.setScalar(1.6); gun.g.position.set(-1.5 + i * 1, 1.85 + (i % 2) * .25, -.9); gun.g.rotation.y = Math.PI / 2; g.add(gun.g); } catch (_) {} });
    try { const big = X.WP.buildGun('splatter'); big.g.scale.setScalar(4.5); const piv = new THREE.Group(); piv.position.set(0, 5.2, .2); piv.add(big.g); g.add(piv); SHOP.spin = piv; } catch (_) {}
  }
  X.scene.add(g);
  X.obstacles.push({ x: p.x, z: p.z, r: 1.6 }, { x: p.x - out.z * 1.6, z: p.z + out.x * 1.6, r: 1 }, { x: p.x + out.z * 1.6, z: p.z - out.x * 1.6, r: 1 });
}
export const nearShop = p => !!SHOP.front && Math.hypot(p.x - SHOP.front.x, p.z - SHOP.front.z) < 2.8;

// ================= food stands: eating is the only way hearts come back =================
// Five stands on the Esplanade (radius 244, the Blaster Shop's ring; spots checked clear by a raycast sweep).
// E at the counter buys the stand's dish and Phoenix eats it on the spot.
export const FOOD = [
  { id: 'flapjack', h: 2.5, name: 'Flapjack Shack', dish: 'stack of pancakes', heal: 2, price: 40, icon: '🥞', fg: '#ffb35a', bg: '#2a1606', a: 0xffb35a, b: 0xfff2c0, line: 'Professor Flapjack flips you a tall stack with syrup.' },
  { id: 'popsicle', h: 4.0, name: 'Popsicle Playa', dish: 'frozen popsicle', heal: 1, price: 10, icon: '🍭', fg: '#46f1ff', bg: '#0a1f33', a: 0x46f1ff, b: 0xff4fa8, line: 'Ice cold. Brain freeze. Worth it.' },
  { id: 'grilled', h: 6.8, name: 'Grilled Cheese Collective', dish: 'grilled cheese', heal: 1, price: 20, icon: '🧀', fg: '#ffd23f', bg: '#3a2208', a: 0xffc531, b: 0xc98a3c, line: 'Crispy outside, gooey inside.' },
  { id: 'pickle', h: 8.6, name: 'Pickle Palace', dish: 'pickle on a stick', heal: 1, price: 15, icon: '🥒', fg: '#9dff3a', bg: '#0f2a10', a: 0x5cbf2a, b: 0xfff2c0, line: 'Crunchy, salty, very green.' },
  { id: 'noodle', h: 9.75, name: 'Noodle Nebula', dish: 'cosmic noodle bowl', heal: 3, price: 60, icon: '🍜', fg: '#c9a6ff', bg: '#160a2e', a: 0x7a3fff, b: 0xff4fa8, line: 'A whole galaxy of noodles. Every heart comes back.' },
];
const FOOD_R = 244;
const healTxt = f => f.heal >= 3 ? 'all hearts' : `+${f.heal} ${f.heal > 1 ? 'hearts' : 'heart'}`;
export const foodPrompt = f => `<kbd>E</kbd>Eat ${f.dish} · ${healTxt(f)} · $${fmt(f.price)}`;
export const nearFood = p => FOOD.find(f => f.front && Math.hypot(p.x - f.front.x, p.z - f.front.z) < 2.8) || null;
// the dish itself, about 1 unit across (it turns on the roof)
function foodModel(id) {
  const g = new THREE.Group(), m = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55 }, o || {}));
  const add = (geo, mt, x, y, z) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  if (id === 'flapjack') {
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.5, .5, .13, 24), m(0xd99a4a), 0, i * .14, 0);
    add(new THREE.CylinderGeometry(.47, .5, .05, 24), m(0x8a3d0a, { roughness: .15 }), 0, .58, 0);
    add(new THREE.BoxGeometry(.2, .1, .2), m(0xfff1a0, { roughness: .4 }), 0, .66, 0);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add(new THREE.CapsuleGeometry(.04, .18 + (i % 2) * .12, 4, 8), m(0x8a3d0a, { roughness: .15 }), Math.sin(a) * .49, .45 - (i % 2) * .06, Math.cos(a) * .49); }
  } else if (id === 'popsicle') {
    [0xff4fa8, 0xffe600, 0x46f1ff].forEach((c, i) => add(new THREE.BoxGeometry(.5, .32, .18), m(c, { roughness: .3, emissive: c, emissiveIntensity: .15 }), 0, .6 + i * .32, 0));
    add(new THREE.BoxGeometry(.09, .55, .05), m(0xe8c890), 0, .2, 0);
  } else if (id === 'grilled') {
    // two triangle halves standing on their cut edge: toast, a thick layer of melted cheese, toast, and drips
    const bread = m(0xe3a447, { roughness: .85 }), cheese = m(0xffc531, { roughness: .3, emissive: 0xffa000, emissiveIntensity: .15 });
    [[-.3, .18], [.32, -.22]].forEach(([x, ry]) => {
      const h = new THREE.Group(); h.position.set(x, .32, 0); h.rotation.y = ry; g.add(h);
      for (const [z, r, t, mt] of [[-.1, .5, .1, bread], [0, .53, .09, cheese], [.1, .5, .1, bread]]) {
        const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 3), mt); o.rotation.set(-Math.PI / 2, 0, 0); o.position.z = z; o.castShadow = true; h.add(o);
      }
      for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(.035, .08 + i * .05, 4, 8), cheese); d.position.set(-.25 + i * .25, -.3 - i * .03, 0); h.add(d); }
    });
  } else if (id === 'pickle') {
    add(new THREE.CapsuleGeometry(.24, .7, 8, 16), m(0x5cbf2a, { roughness: .5 }), 0, .8, 0);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, y = .5 + (i % 7) * .1; add(new THREE.SphereGeometry(.045, 8, 6), m(0x8fe05a), Math.sin(a) * .23, y, Math.cos(a) * .23); }
    add(new THREE.CylinderGeometry(.03, .03, .8, 8), m(0xe8c890), 0, .1, 0);
  } else {
    add(new THREE.SphereGeometry(.55, 28, 14, 0, TAU, Math.PI / 2, Math.PI / 2), m(0x7a3fff, { roughness: .35, side: THREE.DoubleSide }), 0, .55, 0);
    add(new THREE.CylinderGeometry(.5, .5, .04, 28), m(0xffb35a, { roughness: .25 }), 0, .45, 0);
    for (let i = 0; i < 6; i++) { const t = add(new THREE.TorusGeometry(.12 + (i % 3) * .07, .025, 6, 24), m(0xfff1a0, { roughness: .5 }), Math.sin(i) * .15, .48 + (i % 2) * .03, Math.cos(i * 1.7) * .15); t.rotation.x = Math.PI / 2 + R(-.3, .3); }
    for (const x of [-.06, .06]) { const c = add(new THREE.CylinderGeometry(.02, .02, 1.1, 6), m(0xff4fa8), x, .85, -.1); c.rotation.x = .5; c.rotation.z = x * 2; }
    for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(.035, 8, 6), m(0xffffff, { emissive: 0xfff6c0, emissiveIntensity: 1.2 }), R(-.3, .3), .5, R(-.3, .3));
  }
  return g;
}
function buildFoodStand(f) {
  const p = X.clockPos(f.h, FOOD_R); const out = new THREE.Vector3(p.x, 0, p.z).normalize();
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(out.x, out.z); // local +z faces the Esplanade
  f.pos = new THREE.Vector3(p.x, 0, p.z); f.front = f.pos.clone().addScaledVector(out, 3.2);
  const wood = X.mat(0x5a4130, { roughness: .9 }), cream = X.mat(0xfff2c0, { roughness: .6 });
  const box = (w, hh, d, mt, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64; { const x = sc.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? hex(f.b) : hex(f.a); x.fillRect(i * 32, 0, 32, 64); } }
  const stT = new THREE.CanvasTexture(sc); stT.colorSpace = THREE.SRGBColorSpace;
  // counter with a striped front, a back wall, four posts, a striped awning
  box(3.8, 1.1, .9, cream, 0, .55, .3);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.1), new THREE.MeshStandardMaterial({ map: stT, roughness: .6 })); front.position.set(0, .55, .76); g.add(front);
  box(4, .1, 1.1, wood, 0, 1.15, .3);
  box(4, 2.6, .14, wood, 0, 1.6, -1);
  for (const x of [-1.9, 1.9]) for (const z of [-1, .7]) box(.14, 3.1, .14, wood, x, 1.55, z);
  const awn = new THREE.Mesh(new THREE.BoxGeometry(4.3, .08, 2.3), new THREE.MeshStandardMaterial({ map: stT, roughness: .7 })); awn.position.set(0, 3.15, -.1); awn.rotation.x = .16; awn.castShadow = true; g.add(awn);
  // the glowing sign: name, and what the dish does
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = f.bg; x.fillRect(0, 0, 512, 128); x.strokeStyle = f.fg; x.lineWidth = 8; x.strokeRect(6, 6, 500, 116);
  x.fillStyle = f.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = 50; x.font = `900 ${fs}px Rubik, system-ui`; while (x.measureText(f.name.toUpperCase()).width > 470 && fs > 26) { fs -= 2; x.font = `900 ${fs}px Rubik, system-ui`; }
  x.fillText(f.name.toUpperCase(), 256, 50);
  const sub = `${f.dish} · ♥ ${healTxt(f)} · $${f.price}`; fs = 28; x.font = `600 ${fs}px Rubik, system-ui`;
  while (x.measureText(sub).width > 470 && fs > 16) { fs -= 1; x.font = `600 ${fs}px Rubik, system-ui`; }
  x.fillText(sub, 256, 96);
  const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .55, side: THREE.DoubleSide })); sign.position.set(0, 3.85, .85); g.add(sign);
  // a few plates on the counter, and the giant dish turning on the roof
  for (const px of [-1.1, 0, 1.1]) { const d = foodModel(f.id); d.scale.setScalar(.32); d.position.set(px, 1.22, .35); g.add(d); }
  const big = foodModel(f.id); big.scale.setScalar(1.7); const piv = new THREE.Group(); piv.position.set(0, 4.6, 0); piv.add(big); g.add(piv); f.spin = piv;
  X.scene.add(g); f.g = g;
  X.obstacles.push({ x: p.x, z: p.z, r: 1.5 }, { x: p.x - out.z * 1.4, z: p.z + out.x * 1.4, r: 1 }, { x: p.x + out.z * 1.4, z: p.z - out.x * 1.4, r: 1 });
}
// E at a food stand. Returns true when it handled the key.
export function eatAt(f) {
  const P = X.P; if (!f || P.dead > 0) return false;
  if (X.heartsFull()) { X.floatText(`Phoenix is full. ${f.name} will be here when you’re hurt.`); return true; }
  if (!spend(f.price)) return true;
  const got = X.heal(f.heal); const e = E(); e.meals = (e.meals || 0) + 1;
  X.oneShot('Interact', .9);
  X.floatText(`Yum! ${f.dish[0].toUpperCase() + f.dish.slice(1)} · +${got} ${got > 1 ? 'hearts' : 'heart'}${X.heartsFull() ? ' · hearts full' : ''}`);
  X.toast(`${f.name}: ${f.line}`);
  X.saveGame(); return true;
}


// after a save loads (and on a fresh start): re-create the cars and the VIP potty
export function afterLoad() {
  try { spawnOwnedCars(); } catch (err) { console.warn('cars', err); }
  if (E().vip >= 0) placeVip();
  if (X.W && X.W.guns) for (const id in X.W.guns) wrapGun(X.W.guns[id], id);
}
export function update(dt) {
  if (!X) return;
  updateStars(dt); updateCars(dt);
  if (vipSprite) vipSprite.position.y = 3.6 + Math.sin(performance.now() * .003) * .12;
  if (SHOP.spin) SHOP.spin.rotation.y += dt * .8;
  for (const f of FOOD) if (f.spin) { f.spin.rotation.y += dt * .9; f.spin.position.y = 4.6 + Math.sin(performance.now() * .002 + f.h) * .12; }
}
// for the offscreen test tools only
export const _ctx = () => X;
