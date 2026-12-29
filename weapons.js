// weapons.js — artsy NON-LETHAL festival blasters for "Phoenix in the Dusty City"
// Limited ammo (see AMMO below; game.js counts it, economy.js sells it); hits stun / confuse / blind / slow / trap / knock back Rangers temporarily. Nobody gets hurt.
//
// export initWeapons(api)                 api: { glowMap? }
// export WEAPONS, START_WEAPON           each weapon has .ammo { mag, spare, max, reload, pack, price }
// export buildGun(id) -> { g, muzzle, update(dt, t, firing, heat) }   (origin = grip, barrel +Z, meters)
// export createWeaponSystem(scene, camera) -> { fire, beam, update, muzzleFlash, vent, splat, ripple, clear, stats }
// export weaponSound(id, audioCtx, destination, kind)
// export hitEffectSprite(effect) -> THREE.Sprite   (sprite.userData.update(dt, t) animates it)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE, OLD } from './gfx/look.js?v=9';
import * as VFX from './gfx/vfx.js?v=9';
import { buildGun3D } from './gunkit.js?v=10';
import { buildVoidKey, boltGeo, tracerGeo } from './voidkey.js?v=10';

const TAU = Math.PI * 2, PI = Math.PI;

// ============================================================ api / materials
let API = null;
function makeGlowMap() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function defaultApi() { return { glowMap: makeGlowMap() }; }
const A = () => API || (API = defaultApi());
export function initWeapons(api) { const d = defaultApi(); API = Object.assign(d, api || {}); if (!API.glowMap) API.glowMap = d.glowMap; }

const _mcache = {};
function mat(c, o) { const k = c + '|' + (o ? JSON.stringify(o, (k2, v) => (v && v.isTexture) ? v.uuid : v) : ''); return _mcache[k] || (_mcache[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: 0 }, o || {}))); }
function neon(c, k = 2, o) { const col = new THREE.Color(c); return new THREE.MeshStandardMaterial(Object.assign({ color: col.clone().multiplyScalar(.3), emissive: col, emissiveIntensity: k, roughness: .35 }, o || {})); }

// ============================================================ small utils
const R = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const _tcache = {};
const tex = (k, f) => _tcache[k] || (_tcache[k] = f());
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _e1 = new THREE.Euler(), _c1 = new THREE.Color();
const _UP = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1), _X = new THREE.Vector3(1, 0, 0), _ONE = new THREE.Vector3(1, 1, 1);
const _s1 = new THREE.Vector3();

// geometry helpers (real sizes, cylinders along +Z)
function add(p, o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }

// ============================================================ painted textures
// the shell of the POW! Launcher: a sunrise printed slightly off register, dots growing toward the bottom
function texMisprint() {
  return tex('misprint', () => {
    const [c, x] = cnv(256, 256); x.fillStyle = '#ffb35a'; x.fillRect(0, 0, 256, 256);
    for (const [col, ox, oy, k] of [['#ff4fa8', 0, 0, 1], ['#7a3fd0', 5, 4, .62]]) { x.fillStyle = col; for (let j = 0; j < 17; j++) for (let i = -1; i < 17; i++) { const y = j * 16 + oy, r = k * (1.2 + 7.4 * Math.pow(j / 16, 1.3)); x.beginPath(); x.arc(i * 16 + (j % 2) * 8 + ox, y, r, 0, TAU); x.fill(); } }
    x.fillStyle = '#fff4c8'; x.beginPath(); x.arc(128, 84, 34, 0, TAU); x.fill(); x.lineCap = 'round'; x.strokeStyle = '#fff4c8'; x.lineWidth = 8; for (let i = 0; i < 9; i++) { const a = PI + i / 8 * PI; x.beginPath(); x.moveTo(128 + Math.cos(a) * 46, 84 + Math.sin(a) * 46); x.lineTo(128 + Math.cos(a) * 62, 84 + Math.sin(a) * 62); x.stroke(); }
    return ctex(c, true);
  });
}
// the orb of the Drowsy Hour Cannon: a small round afternoon with a low sun, long shadows and its eyes shut
function texAfternoon() {
  return tex('afternoon', () => {
    const [c, x] = cnv(512, 256), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ff9a5a'); g.addColorStop(.45, '#ffd98a'); g.addColorStop(.55, '#e8a24a'); g.addColorStop(1, '#a8482f'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(255,244,210,.5)'; x.beginPath(); x.ellipse((i * 83) % 512, 34 + (i * 37) % 70, 34, 8, 0, 0, TAU); x.fill(); }
    for (const cx of [128, 384]) { x.strokeStyle = '#5a2434'; x.lineWidth = 8; x.lineCap = 'round'; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * 32, 116, 15, .25, PI - .25); x.stroke(); } x.beginPath(); x.arc(cx, 150, 9, 0, TAU); x.stroke(); x.fillStyle = 'rgba(255,110,110,.6)'; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * 56, 140, 12, 0, TAU); x.fill(); } }
    x.fillStyle = 'rgba(90,36,52,.35)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(i * 108, 180); x.lineTo(i * 108 + 16, 180); x.lineTo(i * 108 + 90, 256); x.lineTo(i * 108 + 44, 256); x.fill(); }
    return ctex(c, true);
  });
}
function comicTex(word, bg, fg, edge = '#3a1f4a') {
  return tex('comic' + word + bg, () => {
    const [c, x] = cnv(512, 512), lobe = (k) => { x.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = i % 2 ? 176 : 156; x.moveTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r * .72); x.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r * .72, (i % 2 ? 62 : 74) * k, 0, TAU); } x.ellipse(256, 256, 190, 140, 0, 0, TAU); };
    lobe(1.12); x.fillStyle = edge; x.fill(); lobe(.96); x.fillStyle = bg; x.fill(); x.save(); lobe(.96); x.clip(); x.fillStyle = 'rgba(255,255,255,.5)'; for (let j = 0; j < 20; j++) for (let i = 0; i < 24; i++) { const r = Math.max(0, 8.5 - j * .6); if (r < .6) continue; x.beginPath(); x.arc(i * 22 + (j % 2) * 11, 60 + j * 19, r, 0, TAU); x.fill(); } x.restore();
    x.strokeStyle = fg; x.lineWidth = 12; x.lineCap = 'round'; for (const a of [-2.5, -2.2, -.9, -.6, .5, 2.6]) { x.beginPath(); x.moveTo(256 + Math.cos(a) * 178, 256 + Math.sin(a) * 134); x.lineTo(256 + Math.cos(a) * 214, 256 + Math.sin(a) * 164); x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const L = [...word], size = L.length > 4 ? 108 : 138, W = size * .74; L.forEach((ch, i) => { const u = i - (L.length - 1) / 2; x.save(); x.translate(256 + u * W * .92, 262 + Math.sin(i * 2.1) * 13 - Math.abs(u) * -4); x.rotate(u * .07 + (i % 2 ? .06 : -.06)); x.font = '900 ' + size + 'px Rubik, "Arial Black", sans-serif'; x.lineWidth = 30; x.strokeStyle = edge; x.strokeText(ch, 0, 0); x.fillStyle = fg; x.fillText(ch, 0, 0); x.restore(); });
    return ctex(c);
  });
}

// ============================================================ weapon definitions
export const START_WEAPON = 'voidkey';
export const WEAPONS = [
  // the starter: given on the first landing, never sold (story: true keeps it out of the shop)
  { id: 'voidkey', name: 'Void Key', artist: 'Phoenix', blurb: 'A sniper: half golden key, half bottomless black hole. Hold the click to look through the scope, press Z to shoot.', color: 0x9a3cff, auto: false, rate: 1.5, spread: 0, pellets: 1, speed: 260, gravity: 0, range: 320, heatPerShot: 0, coolRate: 1, recoil: .05, shake: .4, zoom: .6, scope: true, side: .2, effect: 'stun', effectDur: 6, aoe: 0, hold: 'rifle', proj: 'key', story: true },
  { id: 'splatter', name: 'Splatter Blaster', artist: 'Splatterwork', blurb: 'Loaded with every colour left over from the art tents. Rangers come out of it dazed, smiling and slightly mauve.', color: 0xffb627, auto: true, rate: 9, spread: .04, pellets: 1, speed: 44, gravity: 7, range: 40, heatPerShot: 0, coolRate: 1, recoil: .012, shake: .07, zoom: .8, effect: 'stun', effectDur: 1.4, aoe: 0, hold: 'pistol', proj: 'blob' },
  { id: 'starry', name: 'Starry Night Rifle', artist: 'Vincent van Gogh', blurb: 'Fires swirling stars so dreamy the target has to sit down and think about the sky for a while.', color: 0xffd84a, auto: false, rate: 1.3, spread: 0, pellets: 1, speed: 95, gravity: 0, range: 130, heatPerShot: 0, coolRate: 1, recoil: .055, shake: .35, zoom: .45, effect: 'stun', effectDur: 6, aoe: 0, hold: 'rifle', proj: 'star' },
  { id: 'dots', name: 'Dot Repeater', artist: 'Confetti Dots', blurb: 'Hole-punch confetti at party speed. Rangers lose track of which way is the porta-potty.', color: 0xff2d55, auto: true, rate: 16, spread: .055, pellets: 1, speed: 56, gravity: 2, range: 45, heatPerShot: .05, coolRate: .45, recoil: .006, shake: .05, zoom: .8, effect: 'confuse', effectDur: 3, aoe: 0, hold: 'pistol', proj: 'dot' },
  { id: 'pow', name: 'POW! Launcher', artist: 'Halftone', blurb: 'Lobs a misprinted sunrise that goes POW! and tips everyone gently off the page.', color: 0xffe600, auto: false, rate: .9, spread: .01, pellets: 1, speed: 26, gravity: 14, range: 60, heatPerShot: 0, coolRate: 1, recoil: .09, shake: .6, zoom: .75, effect: 'knockback', effectDur: 1.6, aoe: 4.5, hold: 'rifle', proj: 'shell' },
  { id: 'clock', name: 'Drowsy Hour Cannon', artist: 'Mirage', blurb: 'Rolls out a small golden afternoon. Anyone near it feels three o’clock coming on and has to slow right down.', color: 0xe6b84a, auto: false, rate: .6, spread: 0, pellets: 1, speed: 12, gravity: 0, range: 45, heatPerShot: 0, coolRate: 1, recoil: .06, shake: .4, zoom: .75, effect: 'slow', effectDur: 6, aoe: 5, hold: 'rifle', proj: 'orb' },
  { id: 'glitter', name: 'Glitter Shotgun', artist: 'The Mirrorball Union', blurb: 'A fabulous cone of glitter. They will be finding it in their boots until next year.', color: 0xff6ad5, auto: false, rate: 1.6, spread: .13, pellets: 12, speed: 48, gravity: 4, range: 22, heatPerShot: 0, coolRate: 1, recoil: .07, shake: .45, zoom: .8, effect: 'blind', effectDur: 3.5, aoe: 0, hold: 'rifle', proj: 'glitter' },
  { id: 'bubble', name: 'Bubble Gun', artist: 'Daydream', blurb: 'Blows one big daydream. The Ranger floats off inside it, nightcap included, and comes back rested.', color: 0x8fd0ff, auto: false, rate: 2, spread: .02, pellets: 1, speed: 13, gravity: -.6, range: 35, heatPerShot: 0, coolRate: 1, recoil: .02, shake: .1, zoom: .8, effect: 'trap', effectDur: 4.5, aoe: 0, hold: 'pistol', proj: 'bubble' },
  { id: 'neon', name: 'Neon Beam', artist: 'Doodle', blurb: 'The margin of every schoolbook, turned up to full brightness. Hold to scribble, watch the heat.', color: 0x39ff88, auto: true, rate: 12, spread: 0, pellets: 1, speed: Infinity, gravity: 0, range: 35, heatPerShot: .048, coolRate: .35, recoil: .002, shake: .06, zoom: .7, effect: 'stun', effectDur: .9, aoe: 0, hold: 'rifle', proj: 'beam', beam: true },
  { id: 'firework', name: 'Firework Launcher', artist: 'The Midnight Committee', blurb: 'Heat-seeking celebration rockets. Every hit is a finale.', color: 0xff4422, auto: false, rate: 1.2, spread: .02, pellets: 1, speed: 18, gravity: 0, range: 70, heatPerShot: .6, coolRate: .4, recoil: .05, shake: .35, zoom: .75, effect: 'stun', effectDur: 3, aoe: 3.5, hold: 'rifle', proj: 'rocket' },
  { id: 'confetti', name: 'Confetti Minigun', artist: 'Party Maximalism', blurb: 'Six spinning barrels of birthday. Wind it up and make it rain.', color: 0x22e0ff, auto: true, rate: 22, spread: .08, pellets: 1, speed: 38, gravity: 5, range: 30, heatPerShot: .025, coolRate: .3, recoil: .004, shake: .12, zoom: .8, effect: 'stun', effectDur: .7, aoe: 0, hold: 'rifle', proj: 'flake', spinup: .45 },
  // story blasters (story.js) are won in missions, never sold in the shop
  { id: 'kazoo', name: 'Kazoo Derringer', artist: 'Festival brass bands', blurb: 'Two barrels, two kazoos. Anyone you hit can’t help doing a little dance.', color: 0xd9b44a, auto: false, rate: 3.2, spread: .035, pellets: 2, speed: 50, gravity: 4, range: 38, heatPerShot: 0, coolRate: 1, recoil: .03, shake: .14, zoom: .8, effect: 'confuse', effectDur: 2.6, aoe: 0, hold: 'pistol', proj: 'dot', story: true },
  { id: 'lily', name: 'Water Lily Marksman', artist: 'Claude Monet', blurb: 'A soft-focus bolt from far away. Everything the Ranger sees goes impressionist for a while.', color: 0x7fbf96, auto: false, rate: 1, spread: 0, pellets: 1, speed: 90, gravity: 0, range: 110, heatPerShot: 0, coolRate: 1, recoil: .05, shake: .3, zoom: .45, effect: 'blind', effectDur: 4, aoe: 0, hold: 'rifle', proj: 'blob', story: true },
  { id: 'cubist', name: 'Facets Scattergun', artist: 'Facets', blurb: 'Eight slivers of cut glass, eight tiny reflections of you. Rangers chase the wrong seven.', color: 0xb4774a, auto: false, rate: 1.2, spread: .12, pellets: 8, speed: 46, gravity: 4, range: 20, heatPerShot: 0, coolRate: 1, recoil: .08, shake: .5, zoom: .8, effect: 'confuse', effectDur: 3, aoe: 0, hold: 'rifle', proj: 'glitter', story: true },
  { id: 'subwoofer', name: 'Bass Drop Subwoofer', artist: 'Sound camps', blurb: 'One fat pulse of bass a second. Everyone near the drop gets knocked off the beat.', color: 0x8a7dff, auto: true, rate: 1, spread: 0, pellets: 1, speed: 24, gravity: 0, range: 18, heatPerShot: 0, coolRate: 1, recoil: .09, shake: .7, zoom: .8, effect: 'knockback', effectDur: 2, aoe: 5, hold: 'rifle', proj: 'blob', story: true },
  { id: 'foam', name: 'Foam Party Cannon', artist: 'Foam parties', blurb: 'Fat blobs of party foam. Everyone in it wades around in slow motion, giggling.', color: 0xf7a8d8, auto: true, rate: 3, spread: .03, pellets: 1, speed: 24, gravity: 9, range: 34, heatPerShot: 0, coolRate: 1, recoil: .03, shake: .2, zoom: .8, effect: 'slow', effectDur: 4, aoe: 3, hold: 'rifle', proj: 'blob', story: true },
  { id: 'hammock', name: 'Hammock Net Launcher', artist: 'Ranger kit', blurb: 'Ranger issue, for calming people down. Wraps them in a hammock and lifts them off their feet.', color: 0x4fb8a0, auto: false, rate: 1.2, spread: 0, pellets: 1, speed: 34, gravity: 5, range: 45, heatPerShot: 0, coolRate: 1, recoil: .06, shake: .35, zoom: .7, effect: 'trap', effectDur: 5, aoe: 2.5, hold: 'rifle', proj: 'blob', story: true },
  { id: 'lantern', name: 'Lantern Drone', artist: 'The Lamplighters', blurb: 'Sends out a little glowing lantern that bursts into light. Dazzling, in every sense.', color: 0xffb35a, auto: false, rate: 1.4, spread: 0, pellets: 1, speed: 20, gravity: 0, range: 45, heatPerShot: 0, coolRate: 1, recoil: .03, shake: .2, zoom: .7, effect: 'blind', effectDur: 5, aoe: 4, hold: 'rifle', proj: 'blob', story: true },
  { id: 'silly', name: 'Silly Stringer', artist: 'Gravity Optional', blurb: 'An endless can of silly string. Tangles legs, beards and dignity.', color: 0xb4ff39, auto: true, rate: 15, spread: .04, pellets: 1, speed: 40, gravity: 6, range: 30, heatPerShot: 0, coolRate: 1, recoil: .004, shake: .04, zoom: .8, effect: 'slow', effectDur: 2.5, aoe: 0, hold: 'pistol', proj: 'dot', story: true },
  { id: 'hose', name: 'Watercolor Hose', artist: 'The Earth Guardians', blurb: 'A long soft stream of watercolour. Everybody it touches goes a bit runny at the edges.', color: 0x4fb0ff, auto: true, rate: 12, spread: .03, pellets: 1, speed: 34, gravity: 8, range: 34, heatPerShot: 0, coolRate: 1, recoil: .004, shake: .05, zoom: .8, effect: 'slow', effectDur: 2.5, aoe: 0, hold: 'rifle', proj: 'blob', story: true },
  { id: 'crown', name: 'Flower Crown Repeater', artist: 'Moonbeam', blurb: 'Fires little flower crowns. It is very hard to stay angry while wearing one.', color: 0xff9ccc, auto: true, rate: 8, spread: .03, pellets: 1, speed: 46, gravity: 4, range: 42, heatPerShot: 0, coolRate: 1, recoil: .01, shake: .07, zoom: .75, effect: 'confuse', effectDur: 3, aoe: 0, hold: 'pistol', proj: 'dot', story: true },
  { id: 'prism', name: 'Prism Splitter', artist: 'Light artists', blurb: 'One white beam goes in, a whole rainbow comes out. Five colours with every shot.', color: 0xbfe8ff, auto: false, rate: 2, spread: .07, pellets: 5, speed: 80, gravity: 0, range: 50, heatPerShot: 0, coolRate: 1, recoil: .04, shake: .3, zoom: .65, effect: 'blind', effectDur: 3.5, aoe: 0, hold: 'rifle', proj: 'glitter', story: true },
  { id: 'feather', name: 'Phoenix Feather', artist: 'The Ember', blurb: 'A feather that remembers being fire. Legendary, warm to the touch, and only for a phoenix.', color: 0xff8a1f, auto: true, rate: 7, spread: .015, pellets: 1, speed: 62, gravity: 0, range: 70, heatPerShot: 0, coolRate: 1, recoil: .012, shake: .12, zoom: .6, effect: 'stun', effectDur: 4, aoe: 2, hold: 'pistol', proj: 'star', story: true },
  { id: 'wave', name: 'Great Wave Rifle', artist: 'Katsushika Hokusai', blurb: 'A rolling blue wave that lifts people up and puts them down somewhere else, slightly damp.', color: 0x2f6fb0, auto: false, rate: 1.4, spread: 0, pellets: 1, speed: 30, gravity: 0, range: 45, heatPerShot: 0, coolRate: 1, recoil: .05, shake: .4, zoom: .65, effect: 'knockback', effectDur: 2, aoe: 4, hold: 'rifle', proj: 'blob', story: true },
  { id: 'scream', name: 'Scream Pistol', artist: 'Edvard Munch', blurb: 'AAAAAH! It sounds much worse than it is. Everyone runs, then everyone laughs.', color: 0xff7a35, auto: false, rate: 2.2, spread: .02, pellets: 1, speed: 40, gravity: 0, range: 30, heatPerShot: 0, coolRate: 1, recoil: .04, shake: .35, zoom: .8, effect: 'knockback', effectDur: 1.6, aoe: 2.5, hold: 'pistol', proj: 'blob', story: true },
  { id: 'crane', name: 'Origami Crane Gatling', artist: 'The origami camp', blurb: 'Folds and fires a thousand paper cranes. Each one carries a small wish.', color: 0xf3ece0, auto: true, rate: 14, spread: .05, pellets: 1, speed: 42, gravity: 1, range: 45, heatPerShot: 0, coolRate: 1, recoil: .005, shake: .08, zoom: .75, effect: 'confuse', effectDur: 2.5, aoe: 0, hold: 'rifle', proj: 'flake', story: true },
  { id: 'devil', name: 'Dust Devil Sprayer', artist: 'The deep playa', blurb: 'A tiny tamed dust devil in a tube. Spins people round until they forget what they were cross about.', color: 0xd9b27c, auto: true, rate: 10, spread: .06, pellets: 1, speed: 28, gravity: 0, range: 26, heatPerShot: 0, coolRate: 1, recoil: .006, shake: .1, zoom: .8, effect: 'confuse', effectDur: 3.5, aoe: 1.5, hold: 'pistol', proj: 'blob', story: true },
  { id: 'flare', name: 'Glowstick Flare Pistol', artist: 'Ranger Rex', blurb: 'Fires one very bright glowstick. Rex uses it to say: I am over here, and I am winning.', color: 0x39ffb0, auto: false, rate: 2, spread: 0, pellets: 1, speed: 46, gravity: 5, range: 60, heatPerShot: 0, coolRate: 1, recoil: .03, shake: .25, zoom: .7, effect: 'blind', effectDur: 5, aoe: 3, hold: 'pistol', proj: 'blob', story: true },
];
// mag: shots before a reload · spare: what a new gun comes with · max: most spare shots you can carry · reload: seconds
// pack / price: what one refill in the shop gives and costs. The Neon Beam uses 12 a second.
const AMMO = {
  voidkey: { mag: 8, spare: 48, max: 96, reload: 1.8, pack: 24, price: 15 },
  splatter: { mag: 30, spare: 150, max: 300, reload: 1.4, pack: 90, price: 15 },
  starry: { mag: 5, spare: 15, max: 30, reload: 2.2, pack: 10, price: 40 },
  dots: { mag: 50, spare: 150, max: 300, reload: 1.6, pack: 100, price: 25 },
  pow: { mag: 4, spare: 12, max: 24, reload: 2.4, pack: 8, price: 45 },
  clock: { mag: 3, spare: 9, max: 18, reload: 2.4, pack: 6, price: 50 },
  glitter: { mag: 6, spare: 24, max: 48, reload: 2, pack: 12, price: 30 },
  bubble: { mag: 12, spare: 36, max: 72, reload: 1.6, pack: 24, price: 30 },
  neon: { mag: 100, spare: 300, max: 600, reload: 2, pack: 200, price: 35 },
  firework: { mag: 4, spare: 12, max: 24, reload: 2.4, pack: 8, price: 60 },
  confetti: { mag: 120, spare: 360, max: 720, reload: 2.8, pack: 240, price: 40 },
  kazoo: { mag: 8, spare: 32, max: 64, reload: 1.2, pack: 24, price: 20 },
  lily: { mag: 6, spare: 18, max: 36, reload: 2, pack: 12, price: 40 },
  cubist: { mag: 5, spare: 20, max: 40, reload: 2, pack: 10, price: 30 },
  subwoofer: { mag: 6, spare: 18, max: 36, reload: 2.4, pack: 12, price: 45 },
  foam: { mag: 16, spare: 48, max: 96, reload: 2.2, pack: 32, price: 35 },
  hammock: { mag: 5, spare: 15, max: 30, reload: 2, pack: 10, price: 40 },
  lantern: { mag: 6, spare: 18, max: 36, reload: 2, pack: 12, price: 40 },
  silly: { mag: 60, spare: 180, max: 360, reload: 1.6, pack: 120, price: 25 },
  hose: { mag: 60, spare: 180, max: 360, reload: 1.8, pack: 120, price: 30 },
  crown: { mag: 32, spare: 128, max: 256, reload: 1.5, pack: 64, price: 25 },
  prism: { mag: 10, spare: 40, max: 80, reload: 2, pack: 20, price: 40 },
  feather: { mag: 40, spare: 160, max: 320, reload: 1.4, pack: 80, price: 50 },
  wave: { mag: 6, spare: 24, max: 48, reload: 2, pack: 12, price: 40 },
  scream: { mag: 8, spare: 32, max: 64, reload: 1.5, pack: 16, price: 30 },
  crane: { mag: 90, spare: 270, max: 540, reload: 2.4, pack: 180, price: 35 },
  devil: { mag: 50, spare: 150, max: 300, reload: 1.8, pack: 100, price: 30 },
  flare: { mag: 6, spare: 30, max: 60, reload: 1.5, pack: 12, price: 30 },
};
const DEF = {}; WEAPONS.forEach((w, i) => { w.ammo = AMMO[w.id]; w.index = i; w.spinup = w.spinup || 0; w.beam = !!w.beam; DEF[w.id] = w; });

// shot colours and sizes of the blasters from S29 on; they share the plain effects below
const TINT = {
  hose: [0x4fb0ff, 0x9b6bff, 0x2ee59d, 0xff9ccc],
  crown: [0xff9ccc, 0xffffff, 0xffd23f, 0xff6b8a],
  prism: [0xff3b5c, 0xff9f1c, 0xffe03b, 0x3ddc84, 0x29b6ff, 0x8f5bff],
  feather: [0xffd23f, 0xff8a1f, 0xff3b2e],
  wave: [0x2f6fb0, 0x7fb2ff, 0xffffff],
  scream: [0xff7a35, 0xffd23f, 0x2a3f7a],
  crane: [0xffffff, 0xe0352b, 0xf6c6d0, 0x8fd0ff],
  devil: [0xd9b27c, 0xff9f1c, 0x46f1ff],
  flare: [0x39ffb0, 0xb4ff39, 0x46f1ff],
};
const PAL = {
  splat: [0xff6b35, 0xffd23f, 0x2ee59d, 0x9b6bff, 0xff4fa8, 0x46c8f1],
  punch: [0xff4fa8, 0xfff4e0, 0xffd23f, 0x46f1ff, 0x9b6bff],
  glitter: [0xff5fd2, 0xffd84a, 0xd8f4ff, 0x9a6bff, 0x5ff3ff, 0xffffff],
  firework: [0xff3344, 0xffd23a, 0x3cff9a, 0x3aa8ff, 0xff5ff0, 0xffffff, 0xff8a1f],
  confetti: [0xff3b5c, 0xff9f1c, 0xffe03b, 0x3ddc84, 0x29b6ff, 0x8f5bff, 0xff5bd1, 0xffffff],
  pop: [0xff6b8a, 0xffb03a, 0x35c8b8, 0xfff0d0],
};

// ============================================================ gun models
const BUILD = {};

BUILD.voidkey = (g, an, st) => { const k = buildVoidKey(); g.add(k.g); an.push(k.update); st.kick = k.kick; return k.muzzle; };

// The stylized 3D models from gunkit.js (the armory page's kit). family, index inside the family, rarity, mode.
const KIT = {
  splatter: ['S', 0, 'C', 'Auto'], bubble: ['S', 1, 'R', 'Semi'], starry: ['R', 0, 'E', 'Semi'], dots: ['P', 0, 'R', 'Auto'],
  glitter: ['G', 0, 'R', 'Semi'], pow: ['L', 0, 'E', 'Lob'], firework: ['L', 1, 'E', 'Homing'], neon: ['B', 0, 'E', 'Beam'],
  confetti: ['H', 0, 'E', 'Spin-up'], clock: ['H', 1, 'L', 'Orb'], kazoo: ['S', 4, 'C', 'Burst'],
  lily: ['R', 2, 'R', 'Semi'], cubist: ['G', 1, 'E', 'Semi'], subwoofer: ['H', 3, 'E', 'Pulse'],
  foam: ['L', 2, 'R', 'Auto'], hammock: ['L', 3, 'R', 'Lob'], lantern: ['L', 4, 'R', 'Homing'], silly: ['P', 2, 'R', 'Auto'],
  hose: ['B', 2, 'R', 'Auto'], crown: ['P', 1, 'R', 'Auto'], prism: ['B', 4, 'E', 'Semi'], feather: ['S', 6, 'L', 'Auto'], wave: ['R', 1, 'E', 'Semi'], scream: ['S', 3, 'R', 'Semi'], crane: ['H', 4, 'E', 'Auto'], devil: ['P', 4, 'E', 'Auto'], flare: ['S', 5, 'R', 'Semi'],
};
const KIT_SCALE = { S: .08, R: .055, P: .07, G: .065, L: .08, B: .07, H: .08, T: .07 };
function buildKitGun(def, g, an) {
  const [c, j, r, m] = KIT[def.id];
  const k = buildGun3D({ n: def.name, c, j, r, m, col: '#' + def.color.toString(16).padStart(6, '0') }, { game: true, scale: KIT_SCALE[c] });
  g.add(k.g); an.push(k.update);
  return [k.muzzle.z, k.muzzle.y];
}

export function buildGun(id) {
  A(); const def = DEF[id] || DEF[START_WEAPON];
  const g = new THREE.Group(); g.name = 'gun_' + def.id;
  const an = [], st = {};
  const [mz, my] = KIT[def.id] ? buildKitGun(def, g, an) : BUILD[def.id](g, an, st);
  const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, my, mz);
  g.add(muzzle);
  g.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
  return {
    g, muzzle, def, state: st,
    update(dt, t, firing = false, heat = 0) { for (let i = 0; i < an.length; i++) an[i](dt, t, firing, heat); },
  };
}

// ============================================================ particle shaders / atlas
function atlasTex() {
  return tex('atlas', () => {
    const [c, x] = cnv(256, 256); const S = 64;
    const cell = (i, f) => { x.save(); x.translate((i % 4) * S, ((i / 4) | 0) * S); f(); x.restore(); };
    x.fillStyle = '#fff'; x.strokeStyle = '#fff';
    cell(0, () => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); });
    cell(1, () => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 12); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); x.fillStyle = '#fff'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, r = k % 2 ? 3 : 30; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill(); });
    cell(2, () => { x.beginPath(); x.arc(32, 32, 28, 0, TAU); x.fill(); });
    cell(3, () => { x.lineWidth = 6; x.beginPath(); x.arc(32, 32, 25, 0, TAU); x.stroke(); });
    cell(4, () => { x.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - PI / 2, r = k % 2 ? 12 : 29; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill(); });
    cell(5, () => { for (let k = 0; k < 7; k++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); x.save(); const px = 32 + R(-10, 10), py = 32 + R(-10, 10), r = R(12, 20); x.translate(px, py); x.scale(r, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore(); } });
    cell(6, () => { x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); for (let k = 0; k < 40; k++) { const a = k / 40 * TAU * 1.6, r = 4 + k * .65; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.stroke(); });
    cell(7, () => { x.fillRect(16, 22, 32, 20); });
    return new THREE.CanvasTexture(c);
  });
}
const SH_ATLAS = { glow: 0, sparkle: 1, disc: 2, ring: 3, star: 4, smoke: 5, swirl: 6, square: 7 };
const PTS_VS = `attribute vec3 color; attribute float size; attribute float alpha; attribute float shape;
  uniform float uPx; uniform float uLight; varying vec3 vCol; varying float vA; varying vec2 vTile;
  void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
    gl_PointSize = alpha > 0. ? clamp(size * uPx / max(-mv.z, .05), 0., 256.) : 0.;
    vCol = color * uLight; vA = alpha; vTile = vec2(mod(shape,4.), floor(shape/4.)); }`;
const PTS_FS = `uniform sampler2D uMap; varying vec3 vCol; varying float vA; varying vec2 vTile;
  void main(){ vec2 uv = vec2((vTile.x + gl_PointCoord.x) * .25, 1. - (vTile.y + gl_PointCoord.y) * .25);
    vec4 t = texture2D(uMap, uv); float a = t.a * vA; if (a < .01) discard;
    gl_FragColor = vec4(vCol * t.rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const _bufSize = new THREE.Vector2();
class Pts {
  constructor(cap, additive) {
    this.cap = cap; this.n = 0; this.cur = 0; this.hi = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.alpha = new Float32Array(cap); this.shape = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.age = new Float32Array(cap); this.life = new Float32Array(cap); this.drag = new Float32Array(cap); this.grav = new Float32Array(cap);
    this.s0 = new Float32Array(cap); this.s1 = new Float32Array(cap); this.a0 = new Float32Array(cap); this.flick = new Uint8Array(cap);
    const geo = new THREE.BufferGeometry();
    const at = (name, arr, n) => { const a = new THREE.BufferAttribute(arr, n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
    this.attrs = [at('position', this.pos, 3), at('color', this.col, 3), at('size', this.size, 1), at('alpha', this.alpha, 1), at('shape', this.shape, 1)];
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: atlasTex() }, uPx: { value: 500 }, uLight: { value: 1 } }, vertexShader: PTS_VS, fragmentShader: PTS_FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.obj = new THREE.Points(geo, mat); this.obj.frustumCulled = false; this.obj.renderOrder = additive ? 3 : 2;
    this.obj.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(_bufSize); mat.uniforms.uPx.value = _bufSize.y * .5 * cam.projectionMatrix.elements[5]; };
  }
  spawn(x, y, z, vx, vy, vz, color, size, life, shape = 0, grav = 0, drag = 0, grow = 1, bright = 1, alpha = 1, flick = 0) {
    const i = this.cur; this.cur = (this.cur + 1) % this.cap; if (i + 1 > this.hi) this.hi = i + 1;
    const i3 = i * 3; this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z; this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    _c1.set(color); this.col[i3] = _c1.r * bright; this.col[i3 + 1] = _c1.g * bright; this.col[i3 + 2] = _c1.b * bright;
    this.size[i] = size; this.s0[i] = size; this.s1[i] = size * grow; this.age[i] = 0; this.life[i] = life; this.shape[i] = shape; this.grav[i] = grav; this.drag[i] = drag; this.alpha[i] = alpha; this.a0[i] = alpha; this.flick[i] = flick;
  }
  update(dt) {
    let any = 0;
    for (let i = 0; i < this.hi; i++) {
      if (this.life[i] <= 0) continue;
      const age = this.age[i] += dt, L = this.life[i];
      if (age >= L) { this.life[i] = 0; this.alpha[i] = 0; continue; }
      any++;
      const i3 = i * 3, d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= d; this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt; this.vel[i3 + 2] *= d;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const u = age / L;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * u;
      let a = this.a0[i] * (u < .7 ? 1 : 1 - (u - .7) / .3);
      if (this.flick[i]) a *= .74 + SAFE.amount(.26) * Math.sin(this.age[i] * 6.28 * SAFE.hz(2.4) + i * 2.4);   // a shimmer, not a flicker
      this.alpha[i] = a;
    }
    this.n = any;
    if (!any) { this.hi = 0; this.cur = 0; }
    const geo = this.obj.geometry; geo.setDrawRange(0, this.hi); this.obj.visible = this.hi > 0;
    if (this.hi) for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.hi * a.itemSize); a.needsUpdate = true; }
  }
  clear() { this.life.fill(0); this.alpha.fill(0); this.hi = 0; this.cur = 0; }
}

// halos: rewritten every frame from live projectiles
class Halo {
  constructor(cap) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.alpha = new Float32Array(cap); this.shape = new Float32Array(cap);
    const geo = new THREE.BufferGeometry(); this.attrs = [];
    for (const [n, a, k] of [['position', this.pos, 3], ['color', this.col, 3], ['size', this.size, 1], ['alpha', this.alpha, 1], ['shape', this.shape, 1]]) { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, b); this.attrs.push(b); }
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: atlasTex() }, uPx: { value: 500 }, uLight: { value: 1 } }, vertexShader: PTS_VS, fragmentShader: PTS_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.obj = new THREE.Points(geo, mat); this.obj.frustumCulled = false; this.obj.renderOrder = 4;
    this.obj.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(_bufSize); mat.uniforms.uPx.value = _bufSize.y * .5 * cam.projectionMatrix.elements[5]; };
  }
  begin() { this.n = 0; }
  put(x, y, z, r, g, b, size, shape = 0, alpha = 1) {
    if (this.n >= this.cap) return; const i = this.n++, i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z; this.col[i3] = r; this.col[i3 + 1] = g; this.col[i3 + 2] = b; this.size[i] = size; this.shape[i] = shape; this.alpha[i] = alpha;
  }
  end() { this.obj.geometry.setDrawRange(0, this.n); this.obj.visible = this.n > 0; if (this.n) for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
}

// ============================================================ decals (ground splats)
function decalAtlas() {
  return tex('decalAtlas', () => {
    const [c, x] = cnv(512, 512); x.fillStyle = '#fff'; x.strokeStyle = '#fff';
    // 0: paint splat (white mask)
    x.save(); x.beginPath(); x.rect(0, 0, 256, 256); x.clip();
    x.beginPath(); x.arc(128, 128, 46, 0, TAU); x.fill();
    for (let i = 0; i < 26; i++) { const a = R(0, TAU), r = R(40, 110); x.lineCap = 'round'; x.lineWidth = R(3, 10); x.beginPath(); x.moveTo(128, 128); x.quadraticCurveTo(128 + Math.cos(a + R(-.4, .4)) * r * .6, 128 + Math.sin(a + R(-.4, .4)) * r * .6, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.stroke(); x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R(3, 9), 0, TAU); x.fill(); }
    for (let i = 0; i < 70; i++) { const a = R(0, TAU), r = R(50, 124); x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R(1, 5), 0, TAU); x.fill(); }
    x.restore();
    // 1: polka dot cluster
    x.save(); x.translate(256, 0);
    x.beginPath(); x.arc(128, 128, 50, 0, TAU); x.fill();
    for (let i = 0; i < 22; i++) { const a = R(0, TAU), r = R(60, 115); x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R(5, 14) * (1.3 - r / 130), 0, TAU); x.fill(); }
    x.restore();
    // 2: glitter speckle
    x.save(); x.translate(0, 256);
    for (let i = 0; i < 900; i++) { const a = R(0, TAU), r = Math.pow(Math.random(), .7) * 118; x.globalAlpha = R(.4, 1); const s = R(1.5, 4); x.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, s, s); }
    x.globalAlpha = 1; x.restore();
    // 3: a sun lying down for a minute
    x.save(); x.translate(256, 256);
    x.beginPath(); x.arc(128, 128, 62, 0, TAU); x.fill(); x.lineWidth = 15; x.lineCap = 'round'; for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, w = .12 * Math.sin(i * 2.3); x.beginPath(); x.moveTo(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80); x.quadraticCurveTo(128 + Math.cos(a + w) * 96, 128 + Math.sin(a + w) * 96, 128 + Math.cos(a + w * 2) * (106 + 10 * (i % 2)), 128 + Math.sin(a + w * 2) * (106 + 10 * (i % 2))); x.stroke(); }
    x.globalCompositeOperation = 'destination-out'; x.lineWidth = 7; for (const s of [-1, 1]) { x.beginPath(); x.arc(128 + s * 24, 116, 13, .2, PI - .2); x.stroke(); } x.beginPath(); x.arc(128, 150, 8, 0, TAU); x.stroke(); x.restore();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  });
}
// the same pictures as a landscape: alpha = where there is paint, the rest = how thick it lies (round shoulders, thick middle). Tile 0 is a fat blob with
// arms that end in drops. The rows are turned over, because this picture is not flipped on its way to the card like a canvas is
function paintAtlas() {
  return tex('paintAtlas', () => {
    const N = 512, src = decalAtlas().image, [c, x] = cnv(N, N); x.drawImage(src, 0, 0); x.clearRect(0, 0, 256, 256); x.save(); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = 'round';
    x.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU, r = 60 + 9 * Math.sin(a * 5 + 1) + 6 * Math.sin(a * 8 + 2.2) + 4 * Math.sin(a * 13); x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.fill();
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + R(-.2, .2), l = R(78, 104), w = R(9, 17), d = R(7, 14); x.beginPath(); const px = -Math.sin(a), py = Math.cos(a), X0 = 128 + Math.cos(a) * 48, Y0 = 128 + Math.sin(a) * 48, X1 = 128 + Math.cos(a) * l, Y1 = 128 + Math.sin(a) * l; x.moveTo(X0 + px * w, Y0 + py * w); x.quadraticCurveTo((X0 + X1) / 2 + px * 3, (Y0 + Y1) / 2 + py * 3, X1 + px * d * .5, Y1 + py * d * .5); x.lineTo(X1 - px * d * .5, Y1 - py * d * .5); x.quadraticCurveTo((X0 + X1) / 2 - px * 3, (Y0 + Y1) / 2 - py * 3, X0 - px * w, Y0 - py * w); x.fill(); x.beginPath(); x.arc(X1, Y1, d, 0, TAU); x.fill(); }
    for (let i = 0; i < 16; i++) { const a = R(0, TAU), r = R(86, 118); x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R(2.5, 7), 0, TAU); x.fill(); } x.restore();
    const im = x.getImageData(0, 0, N, N).data, a = new Float32Array(N * N), h = new Float32Array(N * N), out = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) a[i] = h[i] = im[i * 4 + 3] / 255;
    const blur = w => { const t = new Float32Array(N * N); for (const [sx, sy] of [[1, N], [N, 1]]) { const from = sx === 1 ? h : t, to = sx === 1 ? t : h; for (let k = 0; k < N; k++) { let sum = 0; for (let j = -w; j < N; j++) { if (j + w < N) sum += from[k * sy + (j + w) * sx]; if (j - w - 1 >= 0) sum -= from[k * sy + (j - w - 1) * sx]; if (j >= 0) to[k * sy + j * sx] = sum / (2 * w + 1); } } } };
    blur(5); blur(5); blur(3); for (let y = 0; y < N; y++) for (let X0 = 0; X0 < N; X0++) { const i = y * N + X0, o = ((N - 1 - y) * N + X0) * 4, e = Math.max(0, h[i] * 2 - .9), v = 255 * Math.min(1, Math.max(0, Math.sqrt(Math.min(1, e)))); out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = a[i] * 255; }
    const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  });
}
const DECAL_STYLE = { paint: 0, dots: 1, glitter: 2, sun: 3 };

// ============================================================ comic & effect sprites
function effectTex(effect) {
  return tex('fx_' + effect, () => {
    const [c, x] = cnv(256, 256); x.lineJoin = 'round'; x.lineCap = 'round';
    const star = (cx, cy, r, fill) => { x.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - PI / 2, rr = k % 2 ? r * .45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.lineWidth = 8; x.strokeStyle = '#111'; x.stroke(); x.fillStyle = fill; x.fill(); };
    const txt = (s, cx, cy, size, fill) => { x.font = '900 ' + size + 'px "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = size * .18; x.strokeStyle = '#111'; x.strokeText(s, cx, cy); x.fillStyle = fill; x.fillText(s, cx, cy); };
    if (effect === 'stun') { x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(128, 128, 100, 38, 0, 0, TAU); x.stroke(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; star(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 38, i % 2 ? 26 : 32, i % 2 ? '#fff27a' : '#ffcf1a'); } }
    else if (effect === 'confuse') { x.lineWidth = 10; x.strokeStyle = '#ff4fd8'; x.beginPath(); for (let k = 0; k < 60; k++) { const a = k / 60 * TAU * 2.2, r = 10 + k * 1.6; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * .5 + 30); } x.stroke(); txt('?', 92, 92, 120, '#ff3b5c'); txt('?', 175, 110, 80, '#3fd0ff'); }
    else if (effect === 'blind') { for (let i = 0; i < 9; i++) { const px = R(30, 226), py = R(30, 226), r = R(12, 30); x.fillStyle = pick(['#fff', '#ffe98a', '#ff9ae8', '#a8f0ff']); x.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, rr = k % 2 ? r * .2 : r; x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } x.fill(); } x.fillStyle = '#111'; x.fillRect(48, 112, 160, 10); x.beginPath(); x.ellipse(88, 128, 36, 24, 0, 0, TAU); x.ellipse(168, 128, 36, 24, 0, 0, TAU); x.fill(); x.fillStyle = '#ff5fd2'; x.beginPath(); x.ellipse(80, 122, 10, 6, 0, 0, TAU); x.ellipse(160, 122, 10, 6, 0, 0, TAU); x.fill(); }
    else if (effect === 'slow') { x.fillStyle = '#ffd98a'; x.strokeStyle = '#3a1f4a'; x.lineWidth = 8; x.beginPath(); x.moveTo(30, 196); x.quadraticCurveTo(120, 176, 176, 190); x.quadraticCurveTo(196, 160, 192, 128); x.arc(208, 122, 20, PI, TAU * .98); x.quadraticCurveTo(232, 190, 196, 216); x.lineTo(44, 216); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ff8a5a'; x.beginPath(); x.arc(108, 140, 58, 0, TAU); x.fill(); x.stroke(); x.lineWidth = 9; x.beginPath(); for (let k = 0; k <= 50; k++) { const a = k / 50 * TAU * 1.8 + 1, r = 42 * (1 - k / 56); x.lineTo(108 + Math.cos(a) * r, 140 + Math.sin(a) * r); } x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(212, 124, 6, .2, PI - .2); x.stroke(); txt('z', 196, 72, 50, '#c8b4ff'); txt('Z', 226, 34, 42, '#c8b4ff'); }
    else if (effect === 'knockback') { x.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, r = k % 2 ? 70 : 115; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.closePath(); x.fillStyle = '#ffe600'; x.fill(); x.lineWidth = 8; x.strokeStyle = '#111'; x.stroke(); txt('!', 128, 134, 130, '#ff2a2a'); }
    else if (effect === 'trap') { const g = x.createRadialGradient(108, 100, 10, 128, 128, 110); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(.8, 'rgba(160,220,255,.35)'); g.addColorStop(1, 'rgba(255,190,255,.9)'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 110, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(90, 82, 26, 14, -.6, 0, TAU); x.fill(); x.fillStyle = '#5a6ac8'; x.beginPath(); x.moveTo(84, 158); x.quadraticCurveTo(100, 84, 156, 84); x.quadraticCurveTo(196, 90, 190, 138); x.quadraticCurveTo(172, 112, 160, 158); x.fill(); x.fillStyle = '#fff4e0'; x.beginPath(); x.roundRect(76, 150, 94, 20, 10); x.fill(); x.beginPath(); x.arc(190, 142, 13, 0, TAU); x.fill(); }
    else txt('!', 128, 128, 120, '#fff');
    return ctex(c);
  });
}
// Pooled per effect: game.js takes the old icon off the Ranger before it asks for a new one on every hit (a minigun hits
// 22 times a second), so an icon that is no longer in the scene is handed out again instead of a new sprite + material.
const FX_POOL = {};
function inScene(o) { for (let p = o; p; p = p.parent) if (p.isScene) return true; return false; }
export function hitEffectSprite(effect) {
  const pool = FX_POOL[effect] || (FX_POOL[effect] = []);
  for (const s of pool) if (!inScene(s)) { if (s.parent) s.parent.remove(s); s.position.set(0, 0, 0); s.scale.setScalar(1.1); s.material.rotation = 0; return s; }
  const s = makeEffectSprite(effect); pool.push(s); return s;
}
function makeEffectSprite(effect) {
  const m = new THREE.SpriteMaterial({ map: effectTex(effect), transparent: true, depthWrite: false, depthTest: true });
  const s = new THREE.Sprite(m); s.scale.setScalar(1.1); s.renderOrder = 5; s.userData.effect = effect;
  const ph = Math.random() * TAU;
  s.userData.update = (dt, t) => {
    if (effect === 'stun') { m.rotation = 0; s.scale.set(.95 + Math.sin(t * 6 + ph) * .05, .95, 1); }
    else if (effect === 'confuse') { m.rotation = Math.sin(t * 3 + ph) * .35; }
    else if (effect === 'blind') { s.scale.setScalar(.85 + Math.abs(Math.sin(t * 8 + ph)) * .2); }
    else if (effect === 'slow') { m.rotation = Math.sin(t * 1.2 + ph) * .15; }
    else if (effect === 'knockback') { s.scale.setScalar(.8 + Math.abs(Math.sin(t * 10)) * .25); }
    else if (effect === 'trap') { m.rotation = t * .5; }
  };
  return s;
}

// ============================================================ projectile visuals
function starGeo() {
  const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + PI / 2, r = k % 2 ? .45 : 1; if (k) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(s, { depth: .35, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 1 }); g.center(); return g;
}
function rocketGeo() {
  const parts = [new THREE.CylinderGeometry(.045, .045, .3, 10), new THREE.ConeGeometry(.045, .12, 10), new THREE.BoxGeometry(.14, .08, .008), new THREE.BoxGeometry(.008, .08, .14)];
  parts[1].translate(0, .21, 0); parts[2].translate(0, -.12, 0); parts[3].translate(0, -.12, 0);
  const pos = [], nor = []; for (const p of parts) { const q = p.index ? p.toNonIndexed() : p; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.rotateX(PI / 2); return g;
}
// emissive = instance color * k (so instanced projectiles glow per-instance)
function glowInst(m, k) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor.rgb * ${k.toFixed(3)};\n#endif`); };
  m.customProgramCacheKey = () => 'glowInst' + k; return m;
}

// ============================================================ the weapon system
const MAX_PROJ = 400;
// shared iridescent bubble material (works for Mesh and InstancedMesh)
let _bubbleMat = null;
function bubbleMat() {
  if (_bubbleMat) return _bubbleMat;
  _bubbleMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 p = vec4(position,1.);
        #ifdef USE_INSTANCING
        p = instanceMatrix * p; vec3 n = mat3(instanceMatrix) * normal;
        #else
        vec3 n = normal;
        #endif
        vec4 w = modelMatrix * p; vP = position; vN = normalize(mat3(modelMatrix) * n); vV = normalize(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec3 n = normalize(vN); float f = 1. - abs(dot(n, normalize(vV)));
        float ph = f*6. + vP.y*3. + uTime*.8;
        vec3 ir = .5 + .5*cos(6.2831*(vec3(0.,.33,.67) + ph));
        float spec = pow(max(dot(n, normalize(vec3(.4,.8,.3))),0.), 60.);
        float a = .14 + pow(f, 1.8)*.85 + spec;
        vec3 col = mix(vec3(.85,.95,1.), ir, .9) * (.7 + f*1.3) + spec*3.;
        gl_FragColor = vec4(col, clamp(a,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return _bubbleMat;
}

export function createWeaponSystem(scene, camera) {
  A();
  const root = new THREE.Group(); root.name = 'weapons-fx'; scene.add(root);
  // ---- instanced projectile kinds
  const KIND = {};
  const mkKind = (name, geo, m, cap, opt = {}) => {
    const im = new THREE.InstancedMesh(geo, m, cap); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = !!opt.shadow;
    im.setColorAt(0, _c1.set(0xffffff)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.visible = false; root.add(im);
    KIND[name] = Object.assign({ name, im, n: 0, cap }, opt); return KIND[name];
  };
  mkKind('blob', new THREE.IcosahedronGeometry(1, 2), glowInst(new THREE.MeshStandardMaterial({ roughness: .18, metalness: 0 }), .25), 220, { halo: 0, scale: .1 });
  mkKind('star', starGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff }), 40, { halo: .7, haloCol: [1.1, .75, .08], scale: .24 });
  mkKind('dot', new THREE.SphereGeometry(1, 14, 10), glowInst(new THREE.MeshStandardMaterial({ roughness: .3 }), .55), 300, { halo: .22, scale: .085 });
  mkKind('shell', new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ map: texMisprint(), roughness: .4, emissive: 0xffffff, emissiveMap: texMisprint(), emissiveIntensity: .35 }), 24, { halo: .9, haloCol: [1, .7, .1], scale: .14 });
  mkKind('orb', new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ map: texAfternoon(), metalness: .1, roughness: .4, emissive: 0xffffff, emissiveMap: texAfternoon(), emissiveIntensity: .9 }), 20, { halo: .8, haloCol: [1.1, .7, .2], scale: .2 });
  mkKind('glitter', new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 320, { halo: .35, scale: .045, haloShape: 1 });
  mkKind('bubble', new THREE.SphereGeometry(1, 24, 16), bubbleMat(), 40, { halo: 0, scale: .28 });
  mkKind('rocket', rocketGeo(), glowInst(new THREE.MeshStandardMaterial({ roughness: .35, metalness: .2 }), .3), 40, { halo: .9, haloCol: [2.4, 1.3, .4], scale: 1 });
  mkKind('flake', new THREE.PlaneGeometry(1, .62), glowInst(new THREE.MeshStandardMaterial({ roughness: .45, side: THREE.DoubleSide }), .35), 400, { halo: 0, scale: .1 });

  mkKind('key', boltGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff }), 60, { halo: .75, haloCol: [.75, .2, 1.5], scale: 1 });
  // the Void Key's trail: a tapering ribbon of void with a bright core, from the muzzle to the key; it hangs in the air a moment and thins away
  const TRC = 48, trc = Array.from({ length: TRC }, () => ({ life: 0, age: 0, pr: null, a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(0, 0, 1) })); let trcCur = 0;
  const trcMesh = [[0x16052e, .105, .8], [0x7a1fff, .062, .95], [0xffd76a, .02, 1]].map(([c, r, a], i) => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); if (i) m.color.setScalar(1.5);
    const im = new THREE.InstancedMesh(tracerGeo(c, r, a), m, TRC); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.visible = false; im.frustumCulled = false; im.renderOrder = 2 + i * .1; root.add(im); return im;
  });
  function updateTracers(dt) {
    let n = 0;
    for (const k of trc) {
      if (k.life <= 0) continue; k.age += dt;
      if (k.pr) { if (k.pr.alive && k.pr.seed === k.seed) k.b.copy(k.pr.p); else { if (k.end) k.b.copy(k.end); k.pr = null; k.age = 0; } }
      const u = k.pr ? 0 : k.age / .75; if (u >= 1) { k.life = 0; continue; }
      const len = Math.min(70, k.a.distanceTo(k.b)) * (1 - u * .45); if (len < .2) continue;
      _q1.setFromUnitVectors(_Z, k.d); _v1.copy(k.b).addScaledVector(k.d, -len); const w = (1 - u) * (1 + Math.sin(time * 12 + n) * .1);
      _m1.compose(_v1, _q1, _s1.set(w, w, len)); for (const im of trcMesh) im.setMatrixAt(n, _m1); n++;
    }
    for (const im of trcMesh) { im.count = n; im.visible = n > 0; if (n) im.instanceMatrix.needsUpdate = true; }
  }

  const halo = new Halo(MAX_PROJ + 16); root.add(halo.obj);
  const fxAdd = new Pts(3600, true), fxNorm = new Pts(1600, false); root.add(fxAdd.obj, fxNorm.obj);

  // ---- confetti flakes FX (impact flutter)
  const FLK = 700;
  const flkMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .62), glowInst(new THREE.MeshStandardMaterial({ roughness: .45, side: THREE.DoubleSide }), .25), FLK);
  flkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); flkMesh.count = 0; flkMesh.frustumCulled = false; flkMesh.setColorAt(0, _c1.set(0xffffff)); flkMesh.instanceColor.setUsage(THREE.DynamicDrawUsage); root.add(flkMesh);
  const flk = Array.from({ length: FLK }, () => ({ life: 0, age: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), c: new THREE.Color(), s: .06, landed: false }));
  let flkCur = 0;
  const spawnFlake = (x, y, z, vx, vy, vz, color, life = R(2.5, 4)) => { const f = flk[flkCur]; flkCur = (flkCur + 1) % FLK; f.life = life; f.age = 0; f.p.set(x, y, z); f.v.set(vx, vy, vz); f.rot.set(R(0, TAU), R(0, TAU), R(0, TAU)); f.spin.set(R(-12, 12), R(-12, 12), R(-12, 12)); f.c.set(color); f.s = R(.05, .08); f.landed = false; };

  // ---- decals
  const DEC = 320;
  const decGeo = new THREE.PlaneGeometry(1, 1); decGeo.rotateX(-PI / 2);
  const decBirth = new Float32Array(DEC).fill(-1e5), decTile = new Float32Array(DEC);
  decGeo.setAttribute('iBirth', new THREE.InstancedBufferAttribute(decBirth, 1)); decGeo.setAttribute('iTile', new THREE.InstancedBufferAttribute(decTile, 1));
  const decU = { uTime: { value: 0 } };
  const decMat = new THREE.MeshStandardMaterial({ map: decalAtlas(), transparent: true, depthWrite: false, roughness: .55, metalness: 0, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  decMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = decU.uTime;
    sh.vertexShader = 'attribute float iBirth; attribute float iTile; uniform float uTime; varying float vFade; varying float vGl;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vMapUv = (vMapUv + vec2(mod(iTile,2.), 1. - floor(iTile/2.))) * .5;
      float age = uTime - iBirth; vFade = smoothstep(0., .08, age) * (1. - smoothstep(30., 40., age)); vGl = step(1.5, iTile) * step(iTile, 2.5);`);
    sh.fragmentShader = 'uniform float uTime; varying float vFade; varying float vGl;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.a *= vFade;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vGl * (.25 + .9*step(.93, fract(sin(dot(floor(vMapUv*180.), vec2(12.9898,78.233)))*43758.5453 + uTime*.7)));`);
  };
  if (!OLD) { // paint with body: a raised rim, a darker edge, a wet gloss that dries, and it pops out of a drop when it lands
    decMat.map = paintAtlas(); decMat.roughness = .34; decMat.envMapIntensity = .35; const flat = decMat.onBeforeCompile;
    decMat.onBeforeCompile = (sh) => { flat(sh);
      sh.vertexShader = sh.vertexShader.replace('varying float vFade;', 'varying float vFade; varying float vWet;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float ag = uTime - iBirth, g = clamp( ag / .20, 0., 1. ); transformed.xz *= mix( .25, 1., 1. - pow( 1. - g, 3. ) ) + .10 * sin( g * 3.14159 ); vWet = 1. - smoothstep( 3., 16., ag ); }`);
      sh.fragmentShader = sh.fragmentShader.replace('varying float vFade;', 'varying float vFade; varying float vWet; float pH = 0.; vec3 pN = vec3( 0., 1., 0. );').replace('#include <map_fragment>', `vec4 pT = texture2D( map, vMapUv ); pH = pT.r; diffuseColor.a *= smoothstep( .35, .65, pT.a ); if ( diffuseColor.a < .01 ) discard;
      diffuseColor.rgb *= mix( .58, 1.06, smoothstep( .05, .50, pH ) );`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 ); vec2 dh = vec2( dFdx( pH ), dFdy( pH ) ) * .085; normal = normalize( abs( det ) * normal - sign( det ) * ( dh.x * r1 + dh.y * r2 ) ); pN = normal; }`)
        .replace('totalEmissiveRadiance += diffuseColor.rgb * vGl', `
      #if NUM_DIR_LIGHTS > 0
      { vec3 h = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ); float s = max( dot( pN, h ), 0. ); totalEmissiveRadiance += min( directionalLights[ 0 ].color, vec3( 3. ) ) * ( smoothstep( .955, .985, s ) * .20 + pow( s, 14. ) * .05 ) * ( .45 + .55 * vWet ); }
      #endif
      totalEmissiveRadiance += diffuseColor.rgb * vGl`);
    };
  }
  decMat.customProgramCacheKey = () => OLD ? 'weaponDecal' : 'weaponDecal2';
  const decMesh = new THREE.InstancedMesh(decGeo, decMat, DEC); decMesh.frustumCulled = false; decMesh.receiveShadow = true; decMesh.renderOrder = 1;
  decMesh.setColorAt(0, _c1.set(0xffffff));
  _m1.makeScale(0, 0, 0); for (let i = 0; i < DEC; i++) decMesh.setMatrixAt(i, _m1);
  decMesh.count = 0; root.add(decMesh);
  let decCur = 0;
  function splat(point, normalUp = true, color = 0xffffff, style = 'paint', size = 0) {
    const i = decCur; decCur = (decCur + 1) % DEC; if (decMesh.count < DEC) decMesh.count = Math.max(decMesh.count, i + 1);
    const tile = typeof style === 'number' ? style : (DECAL_STYLE[style] || 0);
    const s = size || (tile === 3 ? R(1.2, 1.6) : tile === 2 ? R(.4, .8) : R(.5, 1.1));
    if (normalUp && normalUp.isVector3) _q1.setFromUnitVectors(_UP, normalUp); else _q1.identity();
    _q2.setFromAxisAngle(_UP, R(0, TAU)); _q1.multiply(_q2);
    _v1.copy(point); if (normalUp && normalUp.isVector3) _v1.addScaledVector(normalUp, .02); else _v1.y += .025 + (i % 7) * .002;
    _m1.compose(_v1, _q1, _s1.set(s, 1, s * R(.8, 1.2))); decMesh.setMatrixAt(i, _m1); decMesh.setColorAt(i, _c1.set(color));
    decBirth[i] = time; decTile[i] = tile;
    if (!OLD && s > .3) {   // a coloured mist and a few flecks jump off where it lands
      const k = Math.min(1.6, s), m = 1.15; VFX.puff({ x: point.x, y: point.y + .18 * k, z: point.z, vx: R(-.4, .4), vy: .7, vz: R(-.4, .4), size: .55 * k, to: 1.7 * k, life: R(.45, .75), a: .34, r: _c1.r * m, g: _c1.g * m, b: _c1.b * m });
      for (let j = 0; j < 4; j++) { const a = R(0, TAU); VFX.confetti(point.x, point.y + .1, point.z, Math.cos(a) * R(1.5, 3.4), R(3, 5.5), Math.sin(a) * R(1.5, 3.4), R(.7, 1.2), _c1, point.y); }
    }
    decMesh.instanceMatrix.needsUpdate = true; decMesh.instanceColor.needsUpdate = true; decGeo.attributes.iBirth.needsUpdate = true; decGeo.attributes.iTile.needsUpdate = true;
  }

  // ---- POW sprites
  const powTex = [comicTex('POW!', '#ff6b35', '#fff4d8'), comicTex('BOING', '#9b6bff', '#ffd23f'), comicTex('WHEE!', '#2ec8c0', '#fff4d8', '#1f3a5a'), comicTex('TADA!', '#ff4fa8', '#ffe98a')];
  const pows = Array.from({ length: 6 }, () => { const m = new THREE.SpriteMaterial({ map: powTex[0], transparent: true, depthWrite: false }); const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 6; root.add(s); return { s, m, life: 0, age: 0, size: 3 }; });
  let powCur = 0;
  // ---- shockwave rings (flat)
  const rings = Array.from({ length: 8 }, () => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }); const o = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 48).rotateX(-PI / 2), m); o.visible = false; o.renderOrder = 3; root.add(o); return { o, m, life: 0, age: 0, r: 1, col: new THREE.Color() }; });
  let ringCur = 0;
  const spawnRing = (p, r, color, life = .45, bright = 2) => { const k = rings[ringCur]; ringCur = (ringCur + 1) % rings.length; k.o.position.copy(p); k.o.position.y += .08; k.r = r; k.life = life; k.age = 0; k.col.set(color).multiplyScalar(Math.min(bright, 1.3)); k.o.visible = true; };
  // colour coming back: three rings of paint run outward one after the other
  const ripple = (p, r = 4, cols = PAL.splat) => { for (let i = 0; i < 3; i++) setTimeout(() => spawnRing(p, r * (1 - i * .18), cols[(i * 2 + (r * 7 | 0)) % cols.length], .4, 1.2), i * 110); };
  // ---- slowed-time bubbles (the Mirage)
  const timeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = position; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; uniform float uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV)));
        float a = atan(vP.z, vP.x); float ticks = step(.92, fract(a/6.2831*12.)) * (1.-smoothstep(.0,.25,abs(vP.y)));
        float hand = (1.-smoothstep(.0,.06,abs(fract((a + uTime*1.2)/6.2831) - .5))) * (1.-smoothstep(.0,.5,abs(vP.y)));
        float bands = .5 + .5*sin(vP.y*18. - uTime*2.);
        vec3 gold = vec3(1.6,1.05,.35); vec3 col = gold*(pow(f,2.)*1.2 + ticks*2. + hand*1.5) + vec3(.4,.25,.9)*bands*.15;
        float al = (pow(f,2.2)*.65 + ticks*.8 + hand*.5 + .05) * uA;
        gl_FragColor = vec4(col, clamp(al,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const tbs = Array.from({ length: 4 }, () => { const m = timeMat.clone(); const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); o.visible = false; o.renderOrder = 4; root.add(o); return { o, m, life: 0, age: 0, r: 4, p: new THREE.Vector3() }; });
  let tbCur = 0;
  // ---- trap bubbles (Daydream) — follow target.pos by reference
  const hatMat = mat(0x5a6ac8, { roughness: .8 }), capG = (() => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, .16, 0], [.08, .34, 0], [.3, .36, 0], [.42, .2, 0]].map(p => new THREE.Vector3(...p))), 18, 1, 12), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i <= 18; i++) { g.parameters.path.getPointAt(i / 18, c); const k = .22 * (1 - .86 * i / 18); for (let j = 0; j <= 12; j++) { const n = i * 13 + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); } } g.computeVertexNormals(); return g; })();
  const traps = Array.from({ length: 8 }, () => {
    const g = new THREE.Group(); g.visible = false; root.add(g);
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), bubbleMat()); b.renderOrder = 5; g.add(b);
    const hat = new THREE.Group(); hat.add(new THREE.Mesh(capG, hatMat)); g.add(hat);   // the nightcap everybody gets
    return { g, b, hat, life: 0, age: 0, ref: null, pos: null, h: 1.8, r: .5, fixed: new THREE.Vector3() };
  });
  let trapCur = 0;
  // ---- muzzle flashes
  const flashes = Array.from({ length: 4 }, () => { const m = new THREE.SpriteMaterial({ map: A().glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 6; root.add(s); return { s, m, life: 0, age: 0, size: .4 }; });
  let flashCur = 0;
  // ---- neon beam
  const beamGeo = new THREE.BufferGeometry(); {
    const N = 96, pos = [], idx = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i <= N; i++) { pos.push(-.5, s, i / N, .5, s, i / N); }
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const o = s * (N + 1) * 2 + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); beamGeo.setIndex(idx);
  }
  const beamU = { uTime: { value: 0 }, uO: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(0, 0, 1) }, uLen: { value: 10 }, uW: { value: .16 }, uA: { value: 0 } };
  const beamMesh = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime, uLen, uW; uniform vec3 uO, uD; varying vec2 vUv; varying float vS; varying float vL;
      void main(){ float z = position.z; float s = position.y; vS = s; vUv = vec2(position.x + .5, z); vL = z*uLen;
        vec3 c = uO + uD*(z*uLen); vec3 toCam = normalize(cameraPosition - c); vec3 side = normalize(cross(uD, toCam)); vec3 up2 = normalize(cross(side, uD));
        float taper = smoothstep(0., .6, z*uLen) ;
        float w = uW * (s < .5 ? (1. + .25*sin(vL*2. - uTime*25.)) : .35);
        vec3 off;
        if (s < .5) off = side * (sin(vL*1.3 - uTime*14.)*.06*taper);
        else { float a = vL*2.2 - uTime*18.; off = (side*cos(a) + up2*sin(a)) * .16 * taper; }
        vec3 p = c + off + side * position.x * w;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }`,
    fragmentShader: `uniform float uTime, uA; varying vec2 vUv; varying float vS; varying float vL;
      vec3 pal(float k){ k = fract(k); return k < .25 ? vec3(1.,.12,.15) : k < .5 ? vec3(1.,.85,.05) : k < .75 ? vec3(.1,.4,1.) : vec3(.15,1.,.45); }
      void main(){ float x = abs(vUv.x - .5)*2.;
        float cyc = vL*.3 - uTime*1.6;
        vec3 col; float a;
        if (vS < .5) {
          float edge = smoothstep(.66,.74,x);
          float core2 = 1. - smoothstep(.0,.16,x); vec3 body = pal(cyc) * 1.15; col = mix(body, vec3(2.6), core2*.75); col = mix(col, vec3(.02), edge);
          a = 1. - smoothstep(.95,1.,x);
        } else { col = pal(cyc + .5) * 1.6; a = 1. - smoothstep(.6,1.,x); }
        float fade = smoothstep(0., .05, vUv.y) ;
        gl_FragColor = vec4(col, a*uA*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  beamMesh.frustumCulled = false; beamMesh.visible = false; beamMesh.renderOrder = 5; root.add(beamMesh);
  const beamS = { on: false, a: 0, id: 'neon', o: new THREE.Vector3(), d: new THREE.Vector3(0, 0, 1), tick: 0, len: 10, hit: new THREE.Vector3(), hitTarget: null, pulse: 0 };

  // ---- projectile pool
  const P = Array.from({ length: MAX_PROJ }, () => ({ alive: false, def: null, kind: null, p: new THREE.Vector3(), prev: new THREE.Vector3(), v: new THREE.Vector3(), age: 0, life: 0, col: new THREE.Color(), size: 1, spin: new THREE.Vector3(), seed: 0, target: null, trailT: 0 }));
  let pCur = 0, alive = 0;
  const stats = { shots: 0, live: 0 };
  let time = 0;

  // ---- hits (pooled; valid until the next update())
  const hitPool = Array.from({ length: 160 }, () => ({ ref: null, weapon: null, point: new THREE.Vector3(), effect: '', effectDur: 0, direct: false, dir: new THREE.Vector3() }));
  const hits = []; let hitN = 0;
  function pushHit(t, def, point, direct, dir, dur) {
    if (hitN >= hitPool.length) return; const h = hitPool[hitN++];
    h.ref = t.ref; h.weapon = def; h.point.copy(point); h.effect = def.effect; h.effectDur = dur == null ? def.effectDur : dur; h.direct = direct; h.dir.copy(dir); hits.push(h);
  }

  function randCone(dir, spread, out) {
    if (!spread) return out.copy(dir);
    _v3.set(Math.abs(dir.y) < .95 ? 0 : 1, Math.abs(dir.y) < .95 ? 1 : 0, 0); const u = _v4.crossVectors(dir, _v3).normalize(); const v = _v3.crossVectors(dir, u);
    const a = Math.random() * TAU, r = Math.tan(spread * Math.sqrt(Math.random()));
    return out.copy(dir).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).normalize();
  }

  function fire(id, origin, dir, opts) {
    const def = DEF[id]; if (!def) return;
    stats.shots++;
    if (def.beam) { beam(id, origin, dir, true); beamS.pulse = .12; return; }
    const kind = KIND[def.proj];
    for (let k = 0; k < def.pellets; k++) {
      let pr = P[pCur], tries = 0; while (pr.alive && tries++ < MAX_PROJ) { pCur = (pCur + 1) % MAX_PROJ; pr = P[pCur]; }
      pCur = (pCur + 1) % MAX_PROJ;
      if (!pr.alive) alive++;
      pr.alive = true; pr.def = def; pr.kind = kind; pr.age = 0; pr.trailT = 0; pr.seed = Math.random() * 100;
      randCone(dir, def.spread, _v1);
      pr.p.copy(origin); pr.prev.copy(origin);
      const sp = def.speed * (def.id === 'glitter' ? R(.8, 1.1) : def.id === 'confetti' ? R(.85, 1.1) : 1);
      pr.v.copy(_v1).multiplyScalar(sp);
      pr.life = def.range / Math.max(def.speed, 1) * (def.id === 'firework' ? 1.6 : 1);
      pr.spin.set(R(-8, 8), R(-8, 8), R(-8, 8)); pr.size = 1;
      pr.target = (opts && opts.homingTarget) || null;
      switch (def.id) {
        case 'voidkey': { pr.col.setRGB(1.9, 1.25, .12); const k = trc[trcCur]; trcCur = (trcCur + 1) % TRC; k.life = 1; k.age = 0; k.pr = pr; k.seed = pr.seed; k.end = null; k.a.copy(origin); k.b.copy(origin); k.d.copy(_v1); pr.trc = k; break; }
        case 'splatter': pr.col.set(pick(PAL.splat)); pr.size = R(.8, 1.3); break;
        case 'starry': pr.col.setRGB(1.7, 1.15, .12); break;
        case 'dots': pr.col.set(pick(PAL.punch)); pr.size = R(.8, 1.25); break;
        case 'kazoo': pr.col.set(pick([0xffd23f, 0xff4fa8, 0x46f1ff, 0xd9b44a])); pr.size = R(1, 1.35); break;
        case 'lily': pr.col.set(pick([0xff9ccc, 0x8fd9a8, 0xb9a0ff])); pr.size = 1.2; break;
        case 'cubist': pr.col.set(pick([0x9ff0ff, 0xd8b8ff, 0xfff4d8, 0x7ab8ff])); pr.size = R(1.8, 2.6); break;
        case 'subwoofer': pr.col.set(0x8a7dff); pr.size = 3.4; break;
        case 'foam': pr.col.set(pick([0xffffff, 0xffe3f3, 0xe3f6ff])); pr.size = R(2.2, 3); break;
        case 'hammock': pr.col.set(0x4fb8a0); pr.size = 2.4; break;
        case 'lantern': pr.col.setRGB(1.8, 1.1, .4); pr.size = 2.4; break;
        case 'silly': pr.col.set(pick([0xb4ff39, 0xff4fa8, 0x46f1ff, 0xffd23f])); pr.size = R(.8, 1.2); break;
        case 'pow': pr.col.set(0xffffff); break;
        case 'clock': pr.col.set(0xffffff); break;
        case 'glitter': pr.col.set(pick(PAL.glitter)).multiplyScalar(1.25); pr.size = R(.7, 1.3); break;
        case 'bubble': pr.col.set(0xffffff); pr.size = R(.9, 1.1); break;
        case 'firework': pr.col.set(pick([0xd4202c, 0x2a6bff, 0xffc93a, 0x2ecf6a])); pr.v.multiplyScalar(.8); pr.v.y += 1.5; break;
        case 'confetti': pr.col.set(pick(PAL.confetti)); pr.size = R(.7, 1.2); break;
        case 'hose': pr.col.set(pick(TINT.hose)); pr.size = R(1, 1.6); break;
        case 'crown': pr.col.set(pick(TINT.crown)); pr.size = R(1.1, 1.5); break;
        case 'prism': pr.col.set(pick(TINT.prism)); pr.size = R(1.6, 2.2); break;
        case 'feather': pr.col.set(pick(TINT.feather)); pr.size = 1; break;
        case 'wave': pr.col.set(pick(TINT.wave)); pr.size = 3; break;
        case 'scream': pr.col.set(pick(TINT.scream)); pr.size = 2.2; break;
        case 'crane': pr.col.set(pick(TINT.crane)); pr.size = R(1.4, 2); break;
        case 'devil': pr.col.set(pick(TINT.devil)); pr.size = R(1.8, 2.6); break;
        case 'flare': pr.col.set(pick(TINT.flare)); pr.size = 1.7; break;
      }
    }
  }

  function beam(id, origin, dir, on) {
    beamS.id = id; beamS.on = !!on; if (on) { beamS.o.copy(origin); beamS.d.copy(dir).normalize(); }
  }

  function muzzleFlash(mz, id) {
    const def = DEF[id] || DEF[START_WEAPON];
    mz.updateWorldMatrix(true, false); mz.getWorldPosition(_v1); _v2.set(0, 0, 1).transformDirection(mz.matrixWorld);
    // a fast gun keeps one steady glow at the muzzle instead of a flicker with every shot
    const fast = def.rate > SAFE.hz(3), held = fast && flashes.find(q => q.life > 0 && q.fast === def.id); if (held) flashCur = flashes.indexOf(held);
    const f = flashes[flashCur]; flashCur = (flashCur + 1) % flashes.length; if (!held) f.level = 0; f.fast = fast ? def.id : null; f.hold = fast ? 1.35 / SAFE.hz(3) : 0; f.mz = mz;
    f.s.position.copy(_v1); f.life = def.id === 'pow' || def.id === 'firework' ? .2 : .13; f.age = 0; f.size = { voidkey: .42, splatter: .25, starry: .5, dots: .18, pow: .6, clock: .45, glitter: .45, bubble: .2, neon: .3, firework: .5, confetti: .2, kazoo: .22 }[def.id] || .25;
    f.m.color.set(def.color).multiplyScalar(def.id === 'bubble' ? .6 : 1.4); f.s.visible = true; f.m.rotation = Math.random() * TAU;
    const x = _v1.x, y = _v1.y, z = _v1.z, dx = _v2.x, dy = _v2.y, dz = _v2.z;
    const cone = (n, spd, sp, cb) => { for (let i = 0; i < n; i++) { randCone(_v2, sp, _v3); const s = spd * R(.5, 1); cb(_v3.x * s, _v3.y * s, _v3.z * s); } };
    switch (def.id) {
      case 'voidkey': cone(6, 5, .5, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, pick([0x9a3cff, 0xffc93a, 0xd9a8ff]), R(.05, .11), R(.15, .3), 1, 0, 3, .4, 2.6)); fxAdd.spawn(x, y, z, dx * 2, dy * 2, dz * 2, 0x9a3cff, .12, .22, 3, 0, 0, 4.5, 2.2); break;
      case 'splatter': cone(4, 4, .5, (a, b, c) => fxNorm.spawn(x, y, z, a, b, c, pick(PAL.splat), R(.02, .045), R(.25, .4), 2, 9, 1)); break;
      case 'starry': cone(10, 5, .7, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, pick([0xffe066, 0xffffff, 0x8fc0ff]), R(.05, .12), R(.2, .4), 1, 0, 3, .4, 3)); break;
      case 'lily': cone(8, 4, .6, (a, b, c) => fxNorm.spawn(x, y, z, a, b, c, pick([0xff9ccc, 0x8fd9a8, 0xb9a0ff]), R(.08, .16), R(.4, .7), 5, 0, 3, 1.8, 1, .8)); break;
      case 'cubist': cone(10, 8, .5, (a, b, c) => fxNorm.spawn(x, y, z, a, b, c, pick([0x9ff0ff, 0xd8b8ff, 0xfff4d8, 0x7ab8ff]), R(.06, .12), R(.2, .4), 7, 2, 3)); break;
      case 'subwoofer': fxAdd.spawn(x, y, z, 0, 0, 0, 0x8a7dff, .4, .3, 3, 0, 0, 5, 2); break;
      case 'kazoo':
      case 'dots': cone(2, 3, .6, (a, b, c) => fxNorm.spawn(x, y, z, a, b, c, pick(PAL.punch), R(.02, .035), .2, 2, 0, 3)); break;
      case 'pow': cone(8, 3, .9, (a, b, c) => fxNorm.spawn(x, y, z, a, b, c, 0xffffff, R(.12, .25), R(.4, .7), 5, -1, 3, 2.5, 1, .8)); fxAdd.spawn(x, y, z, 0, 0, 0, 0xffe600, .5, .12, 4, 0, 0, 1.5, 3); break;
      case 'clock': cone(8, 2, 1, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, 0xffc94a, R(.05, .1), R(.3, .6), 6, 0, 2, 1, 2.5)); break;
      case 'glitter': cone(14, 9, .35, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, pick(PAL.glitter), R(.05, .1), R(.2, .45), 1, 2, 3, 1, 2, 1, 1)); cone(30, 7, .3, (a, b, c) => fxNorm.spawn(x, y, z, a, b, c, pick(PAL.glitter), R(.05, .1), R(.6, 1.2), 7, 1.5, 3, .8, 1, 1, 1)); break;
      case 'bubble': cone(4, 1.2, 1, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, 0xbfe8ff, R(.03, .06), R(.4, .7), 3, -.5, 1, 1, 1, .7)); break;
      case 'neon': cone(2, 3, .6, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, pick(PAL.pop), .04, .15, 1, 0, 2, 1, 3)); break;
      case 'firework': cone(10, 3, .6, (a, b, c) => fxNorm.spawn(x - dx * .5, y - dy * .5, z - dz * .5, -a * .6, -b * .6 + .5, -c * .6, 0xcfc8bc, R(.1, .18), R(.5, .9), 5, -.5, 2, 2.5, 1, .5)); cone(8, 5, .5, (a, b, c) => fxAdd.spawn(x, y, z, a, b, c, 0xffb040, .05, .25, 1, 3, 1, 1, 3)); break;
      case 'confetti': for (let i = 0; i < 2; i++) { randCone(_v2, .5, _v3); spawnFlake(x, y, z, _v3.x * 3, _v3.y * 3, _v3.z * 3, pick(PAL.confetti), R(.8, 1.5)); } break;
    }
  }

  // overheated: little puffs of warm paint-steam rising off the barrel (call every few frames)
  function vent(mz) {
    mz.updateWorldMatrix(true, false); mz.getWorldPosition(_v1);
    for (let i = 0; i < 2; i++) fxNorm.spawn(_v1.x + R(-.03, .03), _v1.y, _v1.z + R(-.03, .03), R(-.25, .25), R(.6, 1.1), R(-.25, .25), pick([0xe8e2d6, 0xd4cdc0, 0xf4efe6]), R(.05, .09), R(.5, .8), 5, -.6, 2, 2.2, 1, .45);
  }

  // ---------------- impacts
  function impactFX(def, p, target, gh) {
    const x = p.x, y = p.y, z = p.z;
    switch (def.id) {
      case 'hose': case 'crown': case 'crane': case 'devil': case 'prism': {
        for (let i = 0; i < 6; i++) fxNorm.spawn(x, y, z, R(-2.4, 2.4), R(.5, 3.4), R(-2.4, 2.4), pick(TINT[def.id]), R(.07, .16), R(.4, .8), def.id === 'crane' ? 7 : 2, 6, 1);
        if (Math.random() < .5) { _v1.set(x + R(-.4, .4), 0, z + R(-.4, .4)); _v1.y = gh(_v1.x, _v1.z); splat(_v1, true, pick(TINT[def.id]), 'paint', R(.4, .8)); } break;
      }
      case 'feather': case 'wave': case 'scream': case 'flare': {
        for (let i = 0; i < 18; i++) { const a = R(0, TAU), s = R(2, 6); fxAdd.spawn(x, y, z, Math.cos(a) * s, R(0, 3), Math.sin(a) * s, pick(TINT[def.id]), R(.07, .16), R(.4, .8), 1, 0, 2, .5, 2.2); }
        _v1.set(x, gh(x, z), z); spawnRing(_v1, def.aoe, def.color, .4, 1.6); splat(_v1, true, pick(TINT[def.id]), 'paint', R(.9, 1.5)); break;
      }
      case 'voidkey': {   // the void snaps shut: a dark puff, a violet ring, gold sparks
        for (let i = 0; i < 12; i++) { const a = R(0, TAU), s = R(2, 5.5); fxAdd.spawn(x, y, z, Math.cos(a) * s, R(-1, 4), Math.sin(a) * s, pick([0x9a3cff, 0xffc93a, 0xd9a8ff]), R(.07, .15), R(.3, .6), 1, 3, 2, .4, 2.6); }
        for (let i = 0; i < 5; i++) fxNorm.spawn(x, y, z, R(-.8, .8), R(0, 1), R(-.8, .8), pick([0x1a0633, 0x3a1070]), R(.16, .28), R(.35, .6), 5, -.4, 2, 2, 1, .75);
        fxAdd.spawn(x, y, z, 0, 0, 0, 0x9a3cff, .25, .3, 3, 0, 0, 5, 2.4);
        if (!target && Math.random() < .5) { _v1.set(x, gh(x, z), z); if (y - _v1.y < 1) splat(_v1, true, pick([0x7a1fff, 0x2a0a55, 0xffc93a]), 'paint', R(.35, .6)); } break;
      }
      case 'splatter': {
        for (let i = 0; i < 14; i++) fxNorm.spawn(x, y, z, R(-3, 3), R(1, 5), R(-3, 3), pick(PAL.splat), R(.06, .13), R(.4, .8), 2, 12, .5);
        const gx = target ? target.pos.x + R(-.6, .6) : x, gz = target ? target.pos.z + R(-.6, .6) : z;
        _v1.set(gx, gh(gx, gz), gz); splat(_v1, true, pick(PAL.splat), 'paint', R(.6, 1.1)); splat(_v1, true, pick(PAL.splat), 'paint', R(.35, .7));
        break;
      }
      case 'starry':
        for (let i = 0; i < 40; i++) { const a = R(0, TAU), e = R(-.8, .8), s = R(2, 6); fxAdd.spawn(x, y, z, Math.cos(a) * s - Math.sin(a) * s * .6, e * s, Math.sin(a) * s + Math.cos(a) * s * .6, pick([0xffe066, 0xffffff, 0x8fc0ff, 0x3f6fe0, 0xffd23f]), R(.08, .2), R(.5, 1), pick([1, 4, 6]), -.5, 2.5, .4, 3); }
        for (let i = 0; i < 18; i++) { const a = R(0, TAU), s = R(1.5, 4); fxNorm.spawn(x, y, z, Math.cos(a) * s - Math.sin(a) * s * .8, R(-1, 2), Math.sin(a) * s + Math.cos(a) * s * .8, pick([0x1d4fd8, 0x2a6bff, 0xffc81a, 0x0f2a8a, 0xffe14d, 0x7fb2ff]), R(.25, .5), R(.6, 1.1), 6, -.3, 2, 1.6); }
        fxAdd.spawn(x, y, z, 0, 0, 0, 0xffd84a, 1.6, .3, 0, 0, 0, 1.6, 2); fxAdd.spawn(x, y, z, 0, 0, 0, 0xffd23f, .5, .5, 3, 0, 0, 6, 2.5);
        break;
      case 'lily': {
        for (let i = 0; i < 16; i++) fxNorm.spawn(x, y, z, R(-2, 2), R(0, 2.5), R(-2, 2), pick([0xff9ccc, 0x8fd9a8, 0xb9a0ff, 0xffffff]), R(.2, .45), R(.6, 1.2), 5, -.2, 2, 2, 1, .8);
        _v1.set(target ? target.pos.x : x, 0, target ? target.pos.z : z); _v1.y = gh(_v1.x, _v1.z); splat(_v1, true, pick([0xff9ccc, 0x8fd9a8, 0xb9a0ff]), 'paint', R(.8, 1.4));
        break;
      }
      case 'cubist': {
        for (let i = 0; i < 4; i++) fxNorm.spawn(x, y, z, R(-3, 3), R(.5, 4), R(-3, 3), pick([0x9ff0ff, 0xd8b8ff, 0xfff4d8, 0x7ab8ff]), R(.1, .2), R(.4, .8), 7, 9, 1, 1, 1, 1);
        if (Math.random() < .4) { _v1.set(x + R(-.4, .4), 0, z + R(-.4, .4)); _v1.y = gh(_v1.x, _v1.z); splat(_v1, true, pick([0x9ff0ff, 0xd8b8ff, 0x7ab8ff]), 'paint', R(.4, .8)); }
        break;
      }
      case 'foam': {
        for (let i = 0; i < 22; i++) fxNorm.spawn(x, y, z, R(-3, 3), R(.5, 4), R(-3, 3), pick([0xffffff, 0xffe3f3, 0xe3f6ff]), R(.25, .6), R(.8, 1.5), 5, 2, 2, 1.6, 1, .9);
        _v1.set(x, gh(x, z), z); splat(_v1, true, 0xffe3f3, 'paint', R(1.4, 2)); break;
      }
      case 'hammock': {
        for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; fxNorm.spawn(x, y, z, Math.cos(a) * 4, R(0, 2), Math.sin(a) * 4, pick([0x4fb8a0, 0xf3e6c8]), R(.1, .2), R(.4, .7), 7, 3, 2); }
        _v1.set(x, gh(x, z), z); splat(_v1, true, 0x4fb8a0, 'paint', R(1, 1.5)); spawnRing(_v1, def.aoe, 0x4fb8a0, .4, 1.4); break;
      }
      case 'lantern': {
        fxAdd.spawn(x, y, z, 0, 0, 0, 0xffc070, 3.4, .35, 0, 0, 0, 1.6, 2); for (let i = 0; i < 26; i++) { const a = R(0, TAU), s = R(1, 4); fxAdd.spawn(x, y, z, Math.cos(a) * s, R(0, 3), Math.sin(a) * s, pick([0xffb35a, 0xffe0a0]), R(.07, .15), R(.6, 1.2), 1, -.4, 1.5, .5, 2.5); }
        _v1.set(x, gh(x, z), z); spawnRing(_v1, def.aoe, 0xffb35a, .5, 1.6); splat(_v1, true, 0xffb35a, 'paint', R(1, 1.5)); break;
      }
      case 'silly': {
        for (let i = 0; i < 5; i++) fxNorm.spawn(x, y, z, R(-2, 2), R(.5, 3), R(-2, 2), pick([0xb4ff39, 0xff4fa8, 0x46f1ff, 0xffd23f]), R(.05, .1), R(.4, .7), 7, 8, .5);
        if (Math.random() < .5) { _v1.set(x + R(-.4, .4), 0, z + R(-.4, .4)); _v1.y = gh(_v1.x, _v1.z); splat(_v1, true, pick([0xb4ff39, 0xff4fa8, 0x46f1ff, 0xffd23f]), 'paint', R(.25, .5)); } break;
      }
      case 'subwoofer': {
        _v1.set(x, gh(x, z), z); spawnRing(_v1, def.aoe, 0x8a7dff, .5, 2); splat(_v1, true, 0x8a7dff, 'paint', R(1.6, 2.2));
        fxAdd.spawn(x, y, z, 0, 0, 0, 0x8a7dff, 2.4, .25, 0, 0, 0, 1.6, 2); for (let i = 0; i < 20; i++) { const a = R(0, TAU); fxAdd.spawn(x, y, z, Math.cos(a) * 7, R(0, 2), Math.sin(a) * 7, pick([0x8a7dff, 0x46f1ff]), R(.08, .16), R(.3, .6), 1, 2, 2, .5, 2.5); }
        break;
      }
      case 'kazoo':
      case 'dots': {
        for (let i = 0; i < 8; i++) fxNorm.spawn(x, y, z, R(-2.5, 2.5), R(.5, 3.5), R(-2.5, 2.5), pick(PAL.punch), R(.07, .13), R(.4, .7), 2, 9, .5);
        if (Math.random() < .5) { const gx = target ? target.pos.x + R(-.5, .5) : x, gz = target ? target.pos.z + R(-.5, .5) : z; _v1.set(gx, gh(gx, gz), gz); splat(_v1, true, pick(PAL.punch), 'dots', R(.35, .7)); }
        break;
      }
      case 'pow': {
        const pw = pows[powCur]; powCur = (powCur + 1) % pows.length; pw.m.map = pick(powTex); pw.s.position.set(x, Math.max(y, gh(x, z) + 1.4) + .6, z); pw.life = 1.3; pw.age = 0; pw.size = 3.4; pw.s.visible = true; pw.m.rotation = R(-.25, .25);
        for (let i = 0; i < 26; i++) { const a = R(0, TAU), s = R(3, 9); fxNorm.spawn(x, y + .3, z, Math.cos(a) * s, R(1, 6), Math.sin(a) * s, pick(PAL.pop), R(.12, .3), R(.5, .9), 2, 9, 2); }
        for (let i = 0; i < 10; i++) { const a = R(0, TAU), s = R(1, 3); fxNorm.spawn(x, y + .3, z, Math.cos(a) * s, R(.5, 2), Math.sin(a) * s, 0xffffff, R(.6, 1.1), R(.8, 1.3), 5, -.4, 2, 2.2, 1, .75); }
        fxAdd.spawn(x, y + .3, z, 0, 0, 0, 0xffb03a, 3.2, .3, 0, 0, 0, 1.5, 2.5);
        _v1.set(x, gh(x, z), z); spawnRing(_v1, def.aoe, 0xffb03a, .45, 2); splat(_v1, true, 0xff6b8a, 'dots', def.aoe * .55);
        break;
      }
      case 'clock': {
        const tb = tbs[tbCur]; tbCur = (tbCur + 1) % tbs.length; tb.p.set(x, Math.max(y, gh(x, z) + .5), z); tb.life = 3.6; tb.age = 0; tb.r = def.aoe; tb.o.visible = true;
        for (let i = 0; i < 30; i++) { const a = R(0, TAU), s = R(1, 4); fxAdd.spawn(x, y, z, Math.cos(a) * s, R(-1, 2), Math.sin(a) * s, pick([0xffc94a, 0xffe9a0, 0xb07bff]), R(.06, .14), R(.6, 1.2), pick([1, 6]), 0, 1.5, .5, 2.5); }
        _v1.set(x, gh(x, z), z); splat(_v1, true, 0xf1d27a, 'sun', R(1.4, 1.9)); spawnRing(_v1, def.aoe, 0xffc94a, .5, 1.5);
        break;
      }
      case 'glitter': {
        for (let i = 0; i < 4; i++) fxAdd.spawn(x, y, z, R(-2, 2), R(0, 3), R(-2, 2), pick(PAL.glitter), R(.06, .14), R(.4, .9), 1, 3, 1, .5, 2.5, 1, 1);
        for (let i = 0; i < 8; i++) fxNorm.spawn(x + R(-.3, .3), y + R(-.3, .3), z + R(-.3, .3), R(-1.5, 1.5), R(-.2, 1.5), R(-1.5, 1.5), pick(PAL.glitter), R(.07, .13), R(1.2, 2.2), 7, .6, 2.5, .8, 1, 1, 1);
        if (Math.random() < .6) { const gx = target ? target.pos.x + R(-.6, .6) : x, gz = target ? target.pos.z + R(-.6, .6) : z; _v1.set(gx, gh(gx, gz), gz); splat(_v1, true, pick(PAL.glitter), 'glitter', R(.5, .9)); }
        break;
      }
      case 'bubble': {
        for (let i = 0; i < 14; i++) { const a = R(0, TAU), e = R(-1, 1); fxAdd.spawn(x, y, z, Math.cos(a) * 2, e * 2, Math.sin(a) * 2, pick([0xbfe8ff, 0xffc8f0, 0xffffff]), R(.03, .06), R(.2, .4), 2, 4, 2, 1, 1.6); }
        fxAdd.spawn(x, y, z, 0, 0, 0, 0xbfe8ff, .3, .2, 3, 0, 0, 4, 1.4);
        break;
      }
      case 'firework': fireworkBurst(x, Math.max(y, gh(x, z) + .8), z, def); break;
      case 'confetti': {
        for (let i = 0; i < 6; i++) spawnFlake(x, y, z, R(-2.5, 2.5), R(.5, 3), R(-2.5, 2.5), pick(PAL.confetti));
        fxAdd.spawn(x, y, z, 0, 0, 0, 0xffffff, .2, .1, 1, 0, 0, 1, 2);
        break;
      }
    }
  }
  function fireworkBurst(x, y, z, def) {
    const c1 = pick(PAL.firework), c2 = pick(PAL.firework);
    for (let i = 0; i < 110; i++) {
      _v1.set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); const s = R(6, 10);
      fxAdd.spawn(x, y, z, _v1.x * s, _v1.y * s, _v1.z * s, i % 3 ? c1 : c2, R(.1, .2), R(1.1, 1.8), i % 4 ? 0 : 1, 3, 1.9, .5, 3, 1, i % 5 === 0 ? 1 : 0);
    }
    // a ring of stars in a random plane
    _v2.set(R(-1, 1), R(.5, 1), R(-1, 1)).normalize(); _v3.crossVectors(_v2, _X).normalize(); _v4.crossVectors(_v2, _v3);
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, s = 9; fxAdd.spawn(x, y, z, (_v3.x * Math.cos(a) + _v4.x * Math.sin(a)) * s, (_v3.y * Math.cos(a) + _v4.y * Math.sin(a)) * s, (_v3.z * Math.cos(a) + _v4.z * Math.sin(a)) * s, 0xffffff, .16, 1.2, 4, 2, 2, .6, 3); }
    for (let i = 0; i < 50; i++) { _v1.set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); const s = R(5, 9); fxNorm.spawn(x, y, z, _v1.x * s, _v1.y * s, _v1.z * s, i % 2 ? c1 : c2, R(.14, .24), R(.9, 1.4), 4, 3, 1.9, .6, 1); }
    fxAdd.spawn(x, y, z, 0, 0, 0, 0xfff2c0, 4, .2, 0, 0, 0, 1.4, 2.2);
    for (let i = 0; i < 6; i++) fxNorm.spawn(x, y, z, R(-1, 1), R(-.2, .8), R(-1, 1), 0xb8b0a4, R(.6, 1), R(1.2, 2), 5, -.2, 1, 2.5, 1, .45);
  }
  function aoeHits(def, p, ctx, skip) {
    const T = ctx.targets; if (!T) return;
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; if (t === skip) continue;
      const cy = clamp(p.y, t.pos.y, t.pos.y + t.h);
      const dx = t.pos.x - p.x, dz = t.pos.z - p.z, dy = cy - p.y; const d = Math.sqrt(dx * dx + dz * dz + dy * dy) - t.r;
      if (d > def.aoe) continue;
      _v1.set(dx, 0, dz); if (_v1.lengthSq() < 1e-6) _v1.set(0, 0, 1); _v1.normalize();
      _v2.set(t.pos.x, cy, t.pos.z);
      pushHit(t, def, _v2, false, _v1, def.effectDur * (1 - .4 * clamp(d / def.aoe, 0, 1)));
    }
  }
  function trapOn(t, def) {
    // refresh existing bubble on same target
    let k = traps.find(q => q.life > 0 && q.ref === t.ref && t.ref != null);
    if (k) { k.life = k.age + def.effectDur; return; }
    k = traps[trapCur]; trapCur = (trapCur + 1) % traps.length;
    k.ref = t.ref; k.pos = t.pos; k.h = t.h; k.r = Math.max(t.r * 1.5, t.h * .58); k.life = def.effectDur; k.age = 0; k.g.visible = true; k.fixed.copy(t.pos);
  }
  // swept segment vs vertical cylinder: returns param s in [0,1] or -1
  function sweep(a, b, t, rad) {
    const dx = b.x - a.x, dz = b.z - a.z, fx = a.x - t.pos.x, fz = a.z - t.pos.z, R2 = (t.r + rad) * (t.r + rad);
    const A2 = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - R2;
    let s0, s1;
    if (A2 < 1e-10) { if (C > 0) return -1; s0 = 0; s1 = 1; }
    else { const disc = B * B - 4 * A2 * C; if (disc < 0) return -1; const sq = Math.sqrt(disc); s0 = (-B - sq) / (2 * A2); s1 = (-B + sq) / (2 * A2); }
    if (s1 < 0 || s0 > 1) return -1; s0 = Math.max(0, s0); s1 = Math.min(1, s1);
    // y range
    const y0 = t.pos.y - rad, y1 = t.pos.y + t.h + rad, dy = b.y - a.y;
    let e0, e1;
    if (Math.abs(dy) < 1e-8) { if (a.y < y0 || a.y > y1) return -1; e0 = 0; e1 = 1; }
    else { e0 = (y0 - a.y) / dy; e1 = (y1 - a.y) / dy; if (e0 > e1) { const tmp = e0; e0 = e1; e1 = tmp; } }
    const lo = Math.max(s0, e0), hi = Math.min(s1, e1);
    return lo <= hi ? lo : -1;
  }

  function killProj(pr) { if (pr.alive) { pr.alive = false; alive--; } }

  // ---------------- update
  let frame = 0;
  const flatGround = () => 0;
  function update(dt, ctx = {}) {
    dt = Math.min(dt, 1 / 20); time += dt; frame++;
    hits.length = 0; hitN = 0;
    const gh = ctx.groundHeight || flatGround, T = ctx.targets || [], solid = ctx.solid;
    decU.uTime.value = time; bubbleMat().uniforms.uTime.value = time;
    fxNorm.obj.material.uniforms.uLight.value = .12 + .88 * clamp(ctx.light == null ? 1 : ctx.light, 0, 1);
    for (const k in KIND) KIND[k].n = 0;
    halo.begin();
    for (let i = 0; i < MAX_PROJ; i++) {
      const pr = P[i]; if (!pr.alive) continue;
      const def = pr.def; pr.age += dt;
      // behaviours
      if (def.id === 'firework') {
        if (!pr.target && T.length && frame % 4 === i % 4 && pr.age > .12) { // auto-acquire nearest target in a forward cone
          let best = null, bd = 1e9; _v1.copy(pr.v).normalize();
          for (const t of T) { _v2.set(t.pos.x - pr.p.x, t.pos.y + t.h * .6 - pr.p.y, t.pos.z - pr.p.z); const d = _v2.length(); if (d > 45 || d < .5) continue; if (_v2.dot(_v1) / d < .8) continue; if (d < bd) { bd = d; best = t; } }
          if (best) pr.target = best;
        }
        const spd = Math.min(34, pr.v.length() + 28 * dt);
        if (pr.target && pr.target.pos) {
          const tp = pr.target.pos; _v1.set(tp.x - pr.p.x, tp.y + (pr.target.h || 1.6) * .6 - pr.p.y, tp.z - pr.p.z).normalize(); _v2.copy(pr.v).normalize();
          _v2.lerp(_v1, Math.min(1, dt * 4.5)).normalize(); pr.v.copy(_v2).multiplyScalar(spd);
        } else { pr.v.setLength(spd); pr.v.x += Math.sin(pr.age * 18 + pr.seed) * dt * 3; }
      } else if (def.id === 'bubble') {
        pr.v.multiplyScalar(1 - .5 * dt); pr.v.x += Math.sin(pr.age * 3 + pr.seed) * dt * .8; pr.v.z += Math.cos(pr.age * 2.6 + pr.seed) * dt * .8;
      } else if (def.id === 'confetti') {
        pr.v.multiplyScalar(1 - .6 * dt);
      }
      pr.v.y -= def.gravity * dt;
      pr.prev.copy(pr.p); pr.p.addScaledVector(pr.v, dt);
      // trails
      const x = pr.p.x, y = pr.p.y, z = pr.p.z;
      switch (def.id) {
        case 'starry': for (let k = 0; k < 3; k++) { const a = pr.age * 40 + k * 2.1; _v1.copy(pr.v).normalize(); _v2.set(-_v1.z, 0, _v1.x).normalize(); _v3.crossVectors(_v1, _v2); const r = .22; fxAdd.spawn(x + (_v2.x * Math.cos(a) + _v3.x * Math.sin(a)) * r - _v1.x * k * .4, y + (_v2.y * Math.cos(a) + _v3.y * Math.sin(a)) * r - _v1.y * k * .4, z + (_v2.z * Math.cos(a) + _v3.z * Math.sin(a)) * r - _v1.z * k * .4, 0, 0, 0, k ? (k === 1 ? 0x6fa6ff : 0xffffff) : 0xffd23f, R(.08, .14), R(.35, .6), k === 2 ? 1 : 0, 0, 0, .2, 1.8); } { _v1.copy(pr.v).normalize(); fxNorm.spawn(x - _v1.x * .3 + R(-.12, .12), y - _v1.y * .3 + R(-.12, .12), z - _v1.z * .3 + R(-.12, .12), R(-.3, .3), R(-.3, .3), R(-.3, .3), pick([0x1d4fd8, 0x2a6bff, 0xffc81a, 0x0f2a8a, 0xffe14d]), R(.18, .3), R(.5, .8), 6, 0, 1, 1.4); } break;
        case 'voidkey': { // violet and gold sparks winding round the ribbon, plus a wisp of dark smoke
          const L = pr.prev.distanceTo(pr.p), n = Math.max(1, Math.min(9, Math.round(L / .42))); _v1.copy(pr.v).normalize(); _v2.set(-_v1.z, 0, _v1.x).normalize(); _v3.crossVectors(_v1, _v2);
          for (let k = 0; k < n; k++) { const u = k / n, a = (pr.age - dt * u) * 46 + pr.seed, r = .13, c = Math.cos(a) * r, s = Math.sin(a) * r; fxAdd.spawn(x - _v1.x * L * u + _v2.x * c + _v3.x * s, y - _v1.y * L * u + _v2.y * c + _v3.y * s, z - _v1.z * L * u + _v2.z * c + _v3.z * s, _v2.x * c * 2, _v2.y * c * 2 - .2, _v2.z * c * 2, k % 3 ? 0x9a3cff : 0xffc93a, R(.05, .09), R(.3, .55), 1, 0, 1, .3, 2.4); }
          if (frame % 2 === i % 2) fxNorm.spawn(x, y, z, R(-.2, .2), R(0, .3), R(-.2, .2), 0x2a0a55, R(.08, .14), R(.35, .55), 5, -.2, 1, 2.4, 1, .6); break;
        }
        case 'splatter': pr.trailT += dt; if (pr.trailT > .09) { pr.trailT = 0; fxNorm.spawn(x, y, z, pr.v.x * .1, -.5, pr.v.z * .1, pr.col.getHex(), R(.04, .07), .6, 2, 10, 0); const g0 = gh(x, z); if (y - g0 < 3 && Math.random() < .35) { _v1.set(x + R(-.2, .2), g0, z + R(-.2, .2)); splat(_v1, true, pr.col.getHex(), 'paint', R(.12, .25)); } } break;
        case 'glitter': fxNorm.spawn(x, y, z, R(-.5, .5), R(-.5, .5), R(-.5, .5), pick(PAL.glitter), R(.06, .11), R(.3, .6), 7, 1, 1.5, 1, 1, 1, 1); break;
        case 'dots': if (frame % 3 === 0) fxNorm.spawn(x, y, z, 0, 0, 0, pr.col.getHex(), .08, .2, 2, 0, 0, .2); break;
        case 'pow': pr.trailT += dt; if (pr.trailT > .03) { pr.trailT = 0; fxNorm.spawn(x, y, z, R(-.3, .3), R(0, .4), R(-.3, .3), 0xffffff, R(.15, .25), R(.4, .7), 5, -.3, 1, 3, 1, .7); } break;
        case 'clock': if (frame % 2 === 0) fxAdd.spawn(x + R(-.15, .15), y + R(-.15, .15), z + R(-.15, .15), 0, R(-.8, -.2), 0, pick([0xffc94a, 0xffe9a0]), R(.06, .12), R(.6, 1), 6, 1, .5, .3, 2.4); break;
        case 'firework': fxAdd.spawn(x - pr.v.x * .012, y - pr.v.y * .012, z - pr.v.z * .012, R(-1, 1) - pr.v.x * .1, R(-1, 1) - pr.v.y * .1, R(-1, 1) - pr.v.z * .1, pick([0xffb040, 0xffe080, 0xff6a20]), R(.05, .1), R(.2, .45), 1, 2, 1, .5, 3, 1, 1); if (frame % 2 === 0) fxNorm.spawn(x, y, z, R(-.2, .2), R(.1, .5), R(-.2, .2), 0xc8c0b4, R(.12, .2), R(.6, 1), 5, -.2, .5, 3, 1, .4); break;
      }
      // collisions
      let hitT = null, s = -1; const rad = def.id === 'bubble' ? .2 : def.proj === 'orb' ? .2 : .06;
      for (let k = 0; k < T.length; k++) { const ss = sweep(pr.prev, pr.p, T[k], rad); if (ss >= 0 && (s < 0 || ss < s)) { s = ss; hitT = T[k]; } }
      let impact = false, gHit = false;
      if (hitT) { _v4.lerpVectors(pr.prev, pr.p, s); impact = true; }
      else {
        const g0 = gh(x, z);
        if (y <= g0) { // refine ground hit
          let lo = 0, hi = 1; for (let it = 0; it < 5; it++) { const m = (lo + hi) / 2; _v1.lerpVectors(pr.prev, pr.p, m); if (_v1.y <= gh(_v1.x, _v1.z)) hi = m; else lo = m; }
          _v4.lerpVectors(pr.prev, pr.p, hi); _v4.y = gh(_v4.x, _v4.z); impact = true; gHit = true;
        } else if (solid && solid(x, y, z)) { _v4.copy(pr.prev); impact = true; }
      }
      if (impact) {
        _v3.copy(pr.v).normalize(); if (pr.trc) { if (pr.trc.pr === pr) pr.trc.end = _v4.clone(); pr.trc = null; }
        if (hitT) {
          if (def.id === 'bubble') trapOn(hitT, def);
          pushHit(hitT, def, _v4, true, _v3);
        }
        if (def.aoe > 0) aoeHits(def, _v4, ctx, hitT);
        impactFX(def, _v4, hitT, gh);
        if (gHit && (def.id === 'glitter' || def.id === 'dots') ) { /* extra small splats handled in impactFX */ }
        killProj(pr); continue;
      }
      if (pr.age >= pr.life) {
        // airburst weapons explode at end of flight
        if (def.id === 'firework' || def.id === 'pow' || def.id === 'clock' || def.id === 'subwoofer' || def.id === 'lantern') { _v4.copy(pr.p); if (def.aoe > 0) aoeHits(def, _v4, ctx, null); impactFX(def, _v4, null, gh); }
        else if (def.id === 'bubble') impactFX(def, pr.p, null, gh);
        killProj(pr); continue;
      }
      // instance write
      const K = pr.kind; if (K.n >= K.cap) continue;
      const fadeIn = Math.min(1, pr.age * 20 + .3), sc = K.scale * pr.size * fadeIn;
      switch (def.id) {
        case 'splatter': { _v1.copy(pr.v).normalize(); _q1.setFromUnitVectors(_Z, _v1); const st = 1 + Math.min(pr.v.length() * .03, 1.4); const wob = 1 + Math.sin(pr.age * 40 + pr.seed) * .12; _s1.set(sc * wob, sc / wob, sc * st); break; }
        case 'voidkey': _v1.copy(pr.v).normalize(); _q1.setFromUnitVectors(_Z, _v1); _q2.setFromAxisAngle(_Z, pr.age * 16 + pr.seed); _q1.multiply(_q2); _s1.setScalar(sc); break;
        case 'starry': _q1.setFromEuler(_e1.set(0, pr.age * 3, pr.age * 14)); _s1.setScalar(sc); break;
        case 'rocket': case 'firework': break;
        case 'pow': _q1.setFromEuler(_e1.set(pr.age * 9, pr.age * 4, 0)); _s1.setScalar(sc); break;
        case 'clock': { _q1.setFromEuler(_e1.set(0, -pr.age * 2, 0)); const w = Math.sin(pr.age * 6) * .12; _s1.set(sc * (1 + w), sc * (1 - w), sc); break; }
        case 'bubble': { _q1.identity(); const w = Math.sin(pr.age * 7 + pr.seed) * .08; _s1.set(sc * (1 + w), sc * (1 - w), sc * (1 + w * .5)); break; }
        case 'confetti': _q1.setFromEuler(_e1.set(pr.spin.x * pr.age, pr.spin.y * pr.age, pr.spin.z * pr.age)); _s1.setScalar(sc); break;
        default: _q1.setFromEuler(_e1.set(pr.spin.x * pr.age, pr.spin.y * pr.age, pr.spin.z * pr.age)); _s1.setScalar(sc);
      }
      if (def.id === 'firework') { _v1.copy(pr.v).normalize(); _q1.setFromUnitVectors(_Z, _v1); _q2.setFromAxisAngle(_Z, pr.age * 12); _q1.multiply(_q2); _s1.setScalar(fadeIn); }
      _m1.compose(pr.p, _q1, _s1); K.im.setMatrixAt(K.n, _m1);
      _c1.copy(pr.col); if (def.id === 'glitter') _c1.multiplyScalar(.8 + 1.2 * SAFE.pulse(pr.age + pr.seed, 2.5, .4)); K.im.setColorAt(K.n, _c1); K.n++;
      if (K.halo) { const hc = K.haloCol; if (hc) halo.put(x, y, z, hc[0], hc[1], hc[2], K.halo, 0, .9); else halo.put(x, y, z, pr.col.r * .7, pr.col.g * .7, pr.col.b * .7, K.halo * pr.size, K.haloShape || 0, .8); }
    }
    stats.live = alive; updateTracers(dt);
    for (const k in KIND) { const K = KIND[k]; K.im.count = K.n; K.im.visible = K.n > 0; if (K.n) { K.im.instanceMatrix.clearUpdateRanges(); K.im.instanceMatrix.addUpdateRange(0, K.n * 16); K.im.instanceMatrix.needsUpdate = true; K.im.instanceColor.clearUpdateRanges(); K.im.instanceColor.addUpdateRange(0, K.n * 3); K.im.instanceColor.needsUpdate = true; } }

    // ---- beam
    updateBeam(dt, ctx, gh, T, solid);
    halo.end();

    // ---- particles
    fxAdd.update(dt); fxNorm.update(dt);
    // flakes
    let fn = 0;
    for (let i = 0; i < FLK; i++) {
      const f = flk[i]; if (f.life <= 0) continue; f.age += dt; if (f.age >= f.life) { f.life = 0; continue; }
      if (!f.landed) {
        f.v.multiplyScalar(1 - 2.2 * dt); f.v.y -= 3 * dt; f.v.x += Math.sin(f.age * 7 + i) * dt * 1.5; f.p.addScaledVector(f.v, dt);
        f.rot.x += f.spin.x * dt; f.rot.y += f.spin.y * dt; f.rot.z += f.spin.z * dt;
        const g0 = gh(f.p.x, f.p.z); if (f.p.y < g0 + .01) { f.p.y = g0 + .012 + (i % 5) * .001; f.landed = true; f.rot.set(-PI / 2, 0, f.rot.z); }
      }
      const shrink = f.age > f.life - .4 ? (f.life - f.age) / .4 : 1;
      _q1.setFromEuler(f.rot); _m1.compose(f.p, _q1, _s1.set(f.s * shrink, f.s * shrink, f.s * shrink)); flkMesh.setMatrixAt(fn, _m1); flkMesh.setColorAt(fn, f.c); fn++;
    }
    flkMesh.count = fn; flkMesh.visible = fn > 0; if (fn) { flkMesh.instanceMatrix.clearUpdateRanges(); flkMesh.instanceMatrix.addUpdateRange(0, fn * 16); flkMesh.instanceMatrix.needsUpdate = true; flkMesh.instanceColor.clearUpdateRanges(); flkMesh.instanceColor.addUpdateRange(0, fn * 3); flkMesh.instanceColor.needsUpdate = true; }
    decMesh.visible = decMesh.count > 0;

    // ---- pooled one-shots
    for (const pw of pows) if (pw.life > 0) {
      pw.age += dt; if (pw.age >= pw.life) { pw.life = 0; pw.s.visible = false; continue; }
      const u = pw.age; const pop = u < .22 ? (1 - Math.pow(1 - u / .22, 3)) * (1 + Math.sin(u / .22 * PI) * .25) : 1 + (u - .22) * .15;
      pw.s.scale.setScalar(pw.size * pop); pw.m.opacity = u > pw.life - .3 ? (pw.life - u) / .3 : 1; pw.s.position.y += dt * .4;
    }
    for (const k of rings) if (k.life > 0) {
      k.age += dt; if (k.age >= k.life) { k.life = 0; k.o.visible = false; continue; }
      const u = k.age / k.life, e = 1 - Math.pow(1 - u, 3); k.o.scale.setScalar(Math.max(.01, k.r * e)); k.m.color.copy(k.col); k.m.opacity = (1 - u) * .85;
    }
    for (const tb of tbs) if (tb.life > 0) {
      tb.age += dt; if (tb.age >= tb.life) { tb.life = 0; tb.o.visible = false; continue; }
      const u = tb.age, L = tb.life; const grow = u < .35 ? 1 - Math.pow(1 - u / .35, 3) : 1; const melt = u > L - 1 ? (u - (L - 1)) : 0;
      tb.o.scale.set(tb.r * grow * (1 + melt * .3), tb.r * grow * (1 - melt * .85) * (1 + Math.sin(u * 3) * .03), tb.r * grow * (1 + melt * .3));
      tb.o.position.set(tb.p.x, tb.p.y - tb.r * .25 - melt * tb.r * .5, tb.p.z); tb.m.uniforms.uTime.value = time; tb.m.uniforms.uA.value = 1 - melt;
      if (frame % 3 === 0) { const a = R(0, TAU), r = tb.r * R(.3, .95); fxAdd.spawn(tb.p.x + Math.cos(a) * r, tb.p.y + R(-1, 2), tb.p.z + Math.sin(a) * r, 0, -.15, 0, pick([0xffc94a, 0xb07bff, 0xffffff]), R(.08, .14), 1.5, pick([1, 6]), 0, 0, 1, 2); }
    }
    for (const k of traps) if (k.life > 0) {
      k.age += dt; const pos = k.pos || k.fixed;
      if (k.age >= k.life) { k.life = 0; k.g.visible = false; for (let i = 0; i < 24; i++) { const a = R(0, TAU), e = R(-1, 1); fxAdd.spawn(k.g.position.x, k.g.position.y, k.g.position.z, Math.cos(a) * 4, e * 3, Math.sin(a) * 4, pick([0xbfe8ff, 0xffc8f0, 0xffffff]), R(.04, .09), R(.3, .5), 2, 6, 2, 1, 1.8); } k.ref = null; k.pos = null; continue; }
      const grow = Math.min(1, k.age / .25), w = Math.sin(k.age * 5) * .04;
      k.g.position.set(pos.x, pos.y + k.h * .5, pos.z); k.b.scale.set(k.r * grow * (1 + w), k.r * grow * (1 - w), k.r * grow * (1 + w));
      k.hat.position.set(Math.sin(k.age * 1.3) * .1, k.r * grow + .12 + Math.sin(k.age * 2) * .05, 0); k.hat.rotation.set(Math.sin(k.age * 1.7) * .2, k.age * .8, Math.cos(k.age * 1.5) * .15); k.hat.scale.setScalar(grow);
    }
    for (const f of flashes) if (f.life > 0) { f.age += dt; if (f.fast) { f.hold -= dt; f.age = 0; f.level += ((f.hold > 0 ? 1 : 0) - f.level) * (1 - Math.exp(-dt * (f.hold > 0 ? 11 : 6))); f.mz.getWorldPosition(f.s.position); if (f.hold < 0 && f.level < .03) { f.life = 0; f.s.visible = false; continue; } f.s.scale.setScalar(f.size * (.8 + .5 * f.level)); f.m.opacity = SAFE.amount(.75) * f.level; continue; } if (f.age >= f.life) { f.life = 0; f.s.visible = false; continue; } const u = f.age / f.life; f.s.scale.setScalar(f.size * (1 + u)); f.m.opacity = SAFE.amount(Math.min(1, u * 4) * (1 - u) * 1.2); }
    return hits;
  }

  function rayHit(o, d, range, T, gh, solid) {
    // returns distance; sets beamS.hitTarget
    let best = range; beamS.hitTarget = null;
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; const fx = o.x - t.pos.x, fz = o.z - t.pos.z; const a = d.x * d.x + d.z * d.z, b = 2 * (fx * d.x + fz * d.z), c = fx * fx + fz * fz - t.r * t.r;
      let s;
      if (a < 1e-8) { if (c > 0) continue; s = 0; } else { const disc = b * b - 4 * a * c; if (disc < 0) continue; s = (-b - Math.sqrt(disc)) / (2 * a); if (s < 0) s = c <= 0 ? 0 : -1; }
      if (s < 0 || s >= best) continue;
      const y = o.y + d.y * s; if (y < t.pos.y || y > t.pos.y + t.h) continue;
      best = s; beamS.hitTarget = t;
    }
    // ground / solid march
    const step = .4; for (let s = step; s < best; s += step) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y <= gh(x, z) || (solid && solid(x, y, z))) { let lo = s - step, hi = s; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; const yy = o.y + d.y * m, xx = o.x + d.x * m, zz = o.z + d.z * m; if (yy <= gh(xx, zz) || (solid && solid(xx, yy, zz))) hi = m; else lo = m; } beamS.hitTarget = null; return hi; } }
    return best;
  }
  function updateBeam(dt, ctx, gh, T, solid) {
    if (beamS.pulse > 0) { beamS.pulse -= dt; if (beamS.pulse <= 0) beamS.on = false; }
    beamS.a += ((beamS.on ? 1 : 0) - beamS.a) * Math.min(1, dt * (beamS.on ? 25 : 10));
    if (beamS.a < .02) { beamMesh.visible = false; beamS.tick = 0; return; }
    const def = DEF[beamS.id] || DEF.neon;
    const len = rayHit(beamS.o, beamS.d, def.range, T, gh, solid); beamS.len = len;
    beamS.hit.copy(beamS.o).addScaledVector(beamS.d, len);
    beamU.uO.value.copy(beamS.o); beamU.uD.value.copy(beamS.d); beamU.uLen.value = len; beamU.uTime.value = SAFE.reduced ? time * .4 : time; beamU.uA.value = beamS.a; beamU.uW.value = .2;
    beamMesh.visible = true;
    if (beamS.on) {
      beamS.tick += dt; const per = 1 / def.rate;
      while (beamS.tick >= per) { beamS.tick -= per; if (beamS.hitTarget) pushHit(beamS.hitTarget, def, beamS.hit, true, beamS.d); }
      const h = beamS.hit; const hu = (time * .4) % 1;
      for (let i = 0; i < 3; i++) fxAdd.spawn(h.x, h.y, h.z, R(-3, 3), R(0, 4), R(-3, 3), pick(PAL.pop), R(.04, .08), R(.15, .35), 1, 6, 1, 1, 3);
      beamS.ringT = (beamS.ringT || 0) - dt; if (beamS.ringT <= 0) { beamS.ringT = 1 / SAFE.hz(2.8); fxAdd.spawn(h.x, h.y, h.z, 0, 0, 0, pick([0xff2a2a, 0xffd400, 0x1f6bff, 0x39ff88]), .2, .5, 3, 0, 0, 4, SAFE.amount(2.5)); }
      halo.put(h.x, h.y, h.z, 1.2, 1.2, 1.2, .55, 0, .9);
      _c1.setHSL(hu, 1, .5); halo.put(beamS.o.x, beamS.o.y, beamS.o.z, _c1.r * 1.5, _c1.g * 1.5, _c1.b * 1.5, .22, 0, 1);
      if (!beamS.hitTarget && frame % 6 === 0) { const g0 = gh(h.x, h.z); if (h.y - g0 < .3) { _v1.set(h.x, g0, h.z); splat(_v1, true, pick([0xff2a2a, 0xffd400, 0x1f6bff, 0x39ff88]), 'dots', R(.15, .3)); } }
    }
  }

  function clear() {
    for (const pr of P) pr.alive = false; alive = 0;
    fxAdd.clear(); fxNorm.clear(); for (const f of flk) f.life = 0;
    _m1.makeScale(0, 0, 0); for (let i = 0; i < DEC; i++) { decMesh.setMatrixAt(i, _m1); decBirth[i] = -1e5; } decMesh.count = 0; decMesh.instanceMatrix.needsUpdate = true; decCur = 0;
    for (const a of [pows, rings, tbs, flashes]) for (const k of a) { k.life = 0; (k.s || k.o).visible = false; }
    for (const k of traps) { k.life = 0; k.g.visible = false; k.ref = null; k.pos = null; }
    beamS.on = false; beamS.a = 0; beamMesh.visible = false;
  }

  return { fire, beam, update, muzzleFlash, vent, splat, ripple, clear, stats, root, get liveProjectiles() { return alive; } };
}

// ============================================================ sound (WebAudio synth, no files)
const _noiseBufs = new WeakMap();
function noiseBuf(ac) { let b = _noiseBufs.get(ac); if (b) return b; b = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; _noiseBufs.set(ac, b); return b; }
export function weaponSound(id, ac, dest, kind = 'fire') {
  if (!ac) return 0; dest = dest || ac.destination; const t0 = ac.currentTime + .005;
  const vr = kind === 'fire' ? .95 + Math.random() * .1 : 1; // each shot a touch higher or lower, so fast fire doesn't sound like one sample looping
  const env = (g, a, peak, d, t = t0) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const osc = (type, f0, f1, a, d, peak, t = t0, detune = 0) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0 * vr, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1 * vr, 1), t + a + d); o.detune.value = detune; env(g, a, peak, d, t); o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05); return o; };
  const noise = (ftype, f0, f1, q, a, d, peak, t = t0) => { const s = ac.createBufferSource(); s.buffer = noiseBuf(ac); const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = ftype; f.frequency.setValueAtTime(f0 * vr, t); f.frequency.exponentialRampToValueAtTime(Math.max(f1 * vr, 1), t + a + d); f.Q.value = q; env(g, a, peak, d, t); s.connect(f).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + a + d + .05); };
  const pent = [0, 2, 4, 7, 9, 12, 14, 16];
  const note = (base, i) => base * Math.pow(2, pent[i % pent.length] / 12);
  if (kind === 'pickup') { const b = 440 * Math.pow(2, ((DEF[id] ? DEF[id].index : 0) % 5) / 12); [0, 2, 4, 5].forEach((k, i) => osc('triangle', note(b, k), note(b, k), .005, .18, .22, t0 + i * .07)); osc('sine', b * 4, b * 4, .005, .3, .05, t0 + .28); return .5; }
  if (kind === 'hitmark') { osc('triangle', 1900, 1700, .001, .045, .1); osc('sine', 2850, 2600, .001, .03, .05, t0 + .012); return .06; }
  if (kind === 'spinup') { osc('sawtooth', 60, 340, .05, .45, .08); noise('bandpass', 400, 2400, 2, .05, .45, .08); return .5; }
  if (kind === 'overheat') { noise('highpass', 3000, 800, .7, .01, .7, .25); osc('square', 880, 880, .005, .08, .06); osc('square', 660, 660, .005, .08, .06, t0 + .12); osc('sine', 300, 90, .01, .5, .12); return .8; }
  if (kind === 'reload') { noise('bandpass', 1800, 900, 3, .002, .05, .3); osc('square', 240, 150, .002, .05, .07); noise('lowpass', 700, 300, 1, .02, .16, .12, t0 + .12); return .3; }
  if (kind === 'reloaded') { noise('bandpass', 2600, 1500, 3, .002, .04, .3); osc('triangle', 520, 780, .003, .08, .16, t0 + .03); return .15; }
  if (kind === 'empty') { noise('bandpass', 3200, 2200, 4, .001, .025, .3); osc('square', 180, 120, .001, .03, .06); return .06; }
  if (kind === 'impact') {
    switch (id) {
      case 'voidkey': osc('sine', 240, 46, .003, .16, .3); osc('triangle', 1568, 1568, .002, .12, .07, t0 + .03); return .2;
      case 'splatter': noise('lowpass', 1800, 300, 1, .005, .14, .35); osc('sine', 180, 60, .005, .1, .25); return .2;
      case 'starry': [0, 4, 7, 11].forEach((k, i) => osc('sine', 880 * Math.pow(2, k / 12), 880 * Math.pow(2, k / 12), .005, .5, .07, t0 + i * .03)); noise('highpass', 6000, 3000, .5, .01, .3, .08); return .6;
      case 'dots': osc('sine', note(1200, (Math.random() * 8) | 0), 600, .002, .06, .12); return .1;
      case 'cubist': osc('square', note(520, (Math.random() * 6) | 0), 200, .002, .05, .08); return .08;
      case 'lily': osc('sine', note(880, (Math.random() * 5) | 0), 660, .004, .18, .12); return .1;
      case 'subwoofer': osc('sine', 90, 34, .004, .4, .4); return .2;
      case 'kazoo': osc('triangle', note(700, (Math.random() * 8) | 0), 420, .002, .07, .14); return .08;
      case 'pow': osc('sine', 120, 35, .005, .45, .7); noise('lowpass', 2500, 120, .7, .005, .6, .6); return .7;
      case 'clock': osc('sine', 520, 260, .005, 1.2, .2); osc('sine', 1040, 400, .005, .9, .07); osc('triangle', 130, 65, .01, 1.2, .2); return 1.3;
      case 'glitter': for (let i = 0; i < 4; i++) osc('sine', R(2500, 5000), R(2500, 5000), .002, .1, .04, t0 + i * .025); return .2;
      case 'bubble': osc('sine', 600, 1800, .002, .05, .25); noise('bandpass', 3000, 3000, 3, .002, .04, .15); return .1;
      case 'neon': noise('bandpass', 3000, 1500, 4, .002, .06, .08); return .1;
      case 'firework': osc('sine', 90, 30, .005, .7, .7); noise('lowpass', 4000, 200, .6, .005, .9, .6); for (let i = 0; i < 10; i++) noise('highpass', 5000, 4000, 1, .001, .02, .12, t0 + .25 + Math.random() * .7); return 1.2;
      case 'confetti': noise('bandpass', 5000, 2000, 1.5, .002, .05, .07); return .1;
    }
    noise('lowpass', 1500, 200, 1, .005, .15, .3); return .2;
  }
  // fire
  switch (id) {
    case 'voidkey': noise('lowpass', 5200, 260, .8, .001, .3, .5); osc('sine', 170, 34, .002, .42, .6); osc('sawtooth', 1500, 90, .002, .2, .13); osc('triangle', 1568, 1568, .002, .35, .05, t0 + .03); noise('bandpass', 2600, 1700, 5, .001, .03, .22, t0 + .3); noise('bandpass', 1900, 2900, 5, .001, .03, .22, t0 + .42); return .5; // boom, a ringing key, then the bolt: click-clack
    case 'splatter': noise('bandpass', 1400, 350, 2.2, .004, .09, .45); osc('sine', 220, 90, .004, .07, .25); return .12;
    case 'starry': osc('sawtooth', 1400, 180, .005, .35, .12); noise('bandpass', 4000, 800, 1, .005, .45, .25); [0, 4, 7].forEach((k, i) => osc('triangle', 660 * Math.pow(2, k / 12), 660 * Math.pow(2, k / 12), .005, .6, .08, t0 + .04 * i)); osc('sine', 90, 45, .005, .25, .35); return .7;
    case 'dots': osc('sine', note(800, (Math.random() * 8) | 0), 300, .002, .05, .18); return .07;
    case 'lily': osc('sine', 1300, 420, .004, .22, .2); noise('bandpass', 1800, 700, 1, .004, .2, .12); return .25;
    case 'cubist': noise('lowpass', 2600, 300, 1, .002, .22, .4); osc('square', 190, 60, .002, .14, .16); return .25;
    case 'foam': osc('sine', 240, 620, .01, .12, .2); noise('lowpass', 1400, 400, 1, .01, .16, .25); return .2;
    case 'hammock': osc('triangle', 300, 110, .004, .16, .3); noise('bandpass', 900, 500, 2, .004, .14, .2); return .2;
    case 'lantern': [0, 4, 7].forEach((k, i) => osc('sine', 523 * Math.pow(2, k / 12), 523 * Math.pow(2, k / 12), .005, .35, .09, t0 + i * .04)); return .45;
    case 'silly': noise('bandpass', 4200, 2600, 1.5, .002, .05, .2); return .06;
    case 'hose': noise('bandpass', 1500, 700, 1.2, .004, .09, .22); osc('sine', 420, 260, .004, .06, .06); return .08;
    case 'crown': osc('sine', note(700, (Math.random() * 6) | 0), 520, .003, .09, .16); return .08;
    case 'prism': [0, 4, 7, 11, 14].forEach((k, i) => osc('sine', 700 * Math.pow(2, k / 12), 700 * Math.pow(2, k / 12), .003, .16, .06, t0 + i * .018)); return .25;
    case 'feather': noise('bandpass', 900, 2600, 1, .006, .16, .25); osc('triangle', 300, 620, .006, .14, .14); return .15;
    case 'wave': noise('lowpass', 900, 2200, .8, .05, .35, .35); osc('sine', 110, 60, .01, .3, .25); return .35;
    case 'scream': osc('sawtooth', 720, 1080, .02, .22, .09); osc('sawtooth', 734, 1060, .02, .22, .07, t0, 12); return .3;
    case 'crane': noise('highpass', 3800, 2500, 1, .002, .04, .18); return .05;
    case 'devil': noise('bandpass', 600, 1400, 3, .006, .1, .25); return .08;
    case 'flare': osc('sine', 500, 1500, .006, .22, .14); noise('highpass', 4000, 2000, 1, .004, .15, .14); return .2;
    case 'subwoofer': osc('sine', 120, 36, .006, .5, .55); osc('triangle', 60, 30, .006, .4, .25); return .4;
    case 'kazoo': osc('sawtooth', 330, 300, .006, .13, .1, t0, 0); osc('square', 497, 452, .006, .11, .04, t0, 9); osc('sawtooth', 333, 303, .006, .13, .06, t0 + .07, -6); return .2;
    case 'pow': osc('sine', 160, 50, .005, .25, .55); noise('lowpass', 1200, 200, 1, .005, .2, .35); osc('square', 900, 300, .005, .08, .05); return .3;
    case 'clock': osc('triangle', 300, 300, .002, .05, .2); osc('triangle', 220, 220, .002, .05, .2, t0 + .13); osc('sine', 500, 120, .01, .8, .15, t0 + .02, 30); osc('sine', 500, 125, .01, .8, .15, t0 + .02, -30); return .9;
    case 'glitter': noise('highpass', 2500, 6000, .8, .003, .22, .45); osc('sine', 120, 50, .005, .15, .4); for (let i = 0; i < 5; i++) osc('sine', R(3000, 6000), R(3000, 6000), .002, .12, .05, t0 + .05 + i * .03); return .3;
    case 'bubble': osc('sine', 260, 900, .01, .14, .22); osc('sine', 520, 1300, .01, .1, .06, t0 + .03); return .2;
    case 'neon': { const o = osc('sawtooth', 110, 110, .005, .11, .07); osc('square', 220 + Math.random() * 30, 230, .005, .1, .03); noise('bandpass', 2500, 2500, 6, .005, .1, .03); return .12; }
    case 'firework': noise('bandpass', 1200, 5000, 3, .01, .5, .3); osc('sine', 700, 2400, .01, .6, .08); osc('sine', 80, 40, .005, .15, .4); return .7;
    case 'confetti': noise('bandpass', 3000, 1200, 1.2, .002, .04, .25); osc('square', 140, 90, .002, .03, .06); return .05;
  }
  return 0;
}
