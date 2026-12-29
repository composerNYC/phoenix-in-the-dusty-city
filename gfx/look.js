// gfx/look.js — every light, sky, fog and exposure value of the outdoor world, in one place.
//   script({hour, dust, rain, ...})  -> E, the values for this moment (one object, reused every frame)
//   PAL, pal(name, hour, out)        -> the painted colour script (docs/graphics/PLAN.md 2.2) as keyframes over the day
//   Q, q()                           -> what each quality level gets
//   U                                -> uniforms every gfx/ shader may share
//   SAFE                             -> the only way to make something blink: pulse, wave, flame, beat, swell
//   frame(env) / onFrame(fn)         -> once per frame, after the environment is set
//   occlude(...)                     -> Phoenix on screen, for the see-through circle (gfx/shade.js, gfx/batch.js)
//   MIRROR                           -> what mirrors the picture on High and Ultra (gfx/post.js)
//   AIR                              -> the uniforms of the light model and the air (gfx/shade.js reads them in every material)
// How the painted light adds up on a surface of colour c (all numbers are plain brightness, 1 = white on screen):
//   in the sun      c * (key + sky fill or bounce)      in shade      c * (shade colour + sky fill or bounce)
//   the playa is painted directly: ROW.ground in the light, ROW.groundShade in the shade.
// ?look=old keeps the look of before the overhaul (LOOK.OLD): anything new asks for it first.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

export const OLD = typeof location !== 'undefined' && /[?&]look=old/.test(location.search);
const C = (r, g, b) => g === undefined ? new THREE.Color(r) : new THREE.Color(r, g, b), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- the colour script (2.2)
const ROW = {            //      dawn      day       golden    dusk      night
  top:         ['#5B7FD9', '#2A6BD8', '#3B4FA8', '#1E2A78', '#070B2A'],   // sky, overhead
  horizon:     ['#FFC9A8', '#CFE3F2', '#FFB36B', '#FF7A59', '#1A2456'],   // sky at the horizon, sun side
  far:         ['#BFA8F0', '#BCD5EA', '#C99AD6', '#C76BA8', '#141B4A'],   // sky, far side
  key:         ['#FFD0B0', '#FFF1D6', '#FF9A4A', '#9B8CFF', '#8FB2FF'],   // sun, sky glow or moon
  shade:       ['#7E86C9', '#7C84BE', '#704A88', '#4A3F9A', '#1B2350'],   // shadows are never grey
  bounce:      ['#F4D9C4', '#F2D9B0', '#FFC08A', '#8A6FB0', '#232B5C'],   // light coming up from the playa
  haze:        ['#E8C7C9', '#C9DCEB', '#F2A772', '#6F5A9E', '#18204A'],
  ground:      ['#EFC9B2', '#EFDCB8', '#F5BA7C', '#7D6AA6', '#323F72'],
  groundShade: ['#A890C4', '#AE9CB2', '#94698C', '#4B3F7C', '#171D43'],
  rim:         ['#FFE3CF', '#DCE6FF', '#FFD9A0', '#FF9FB8', '#7C8CFF'],
};
const DAWN = 0, DAY = 1, GOLD = 2, DUSK = 3, NIGHT = 4;
// [game hour, column]: a column holds between two equal entries and blends between different ones
export const KEYS = [[0, NIGHT], [4.5, NIGHT], [5.5, DAWN], [7, DAWN], [9, DAY], [16, DAY], [16.75, GOLD], [17.75, GOLD], [18.4, DUSK], [19.25, DUSK], [20.25, NIGHT], [24, NIGHT]];
export const PAL = {}; for (const k in ROW) PAL[k] = ROW[k].map(c => C(c));
export const SPECIAL = { dustDay: C('#D8BE94'), dustNight: C('#4A3F4F'), burnKey: C('#FF7A2A'), burnShade: C('#2A1038'), ember: C('#FFD23F'), rainHaze: C('#A9B6C6') };
export function pal(name, hour, out) { const h = ((hour % 24) + 24) % 24, P = PAL[name]; let i = 0; while (KEYS[i + 1][0] <= h) i++; const [a, x] = KEYS[i], [b, y] = KEYS[i + 1]; return out.copy(P[x]).lerp(P[y], (h - a) / (b - a)); }

// ---------------------------------------------------------------- quality (PLAN section 5)
export const Q = {
  low:    { level: 0, pr: .75, aa: 0, shadow: 1024, shadowBox: 75,  surface: 0, bevel: 0,   light: 1, lightHz: 0, fogReads: 0, clouds: false, air: false, ao: 0,  bloom: false, view: 120, cullPx: .0035, cullShadow: .006, crowd: .3, hero: 1,  mid: 6,  particles: 400,  fire: 30,  lights: 2 },
  medium: { level: 1, pr: 1,   aa: 2, shadow: 1024, shadowBox: 75,  surface: 1, bevel: .5,  light: 2, lightHz: 2, fogReads: 0, clouds: true,  air: false, ao: 0,  bloom: true,  view: 160, cullPx: .002,  cullShadow: .006, crowd: .6, hero: 4,  mid: 16, particles: 1000, fire: 60,  lights: 3 },
  high:   { level: 2, pr: 1.5, aa: 4, shadow: 2048, shadowBox: 95,  surface: 2, bevel: .15, light: 3, lightHz: 4, fogReads: 1, clouds: true,  air: true,  ao: 8,  bloom: true,  view: 200, cullPx: .0011, cullShadow: .003, crowd: 1,  hero: 8,  mid: 30, particles: 2500, fire: 90,  lights: 5 },
  ultra:  { level: 3, pr: 2,   aa: 4, shadow: 4096, shadowBox: 130, surface: 2, bevel: .15, light: 3, lightHz: 8, fogReads: 2, clouds: true,  air: true,  ao: 12, bloom: true,  view: 260, cullPx: .0007, cullShadow: .002, crowd: 1,  hero: 12, mid: 48, particles: 4000, fire: 120, lights: 7 },
};
// for measuring: ?q=ao:0,surface:1 changes those entries on every level
if (typeof location !== 'undefined') for (const p of (/[?&]q=([^&]+)/.exec(location.search) || ['', ''])[1].split(',')) { const [k, v] = p.split(':'); if (v !== undefined && k in Q.high) for (const l in Q) Q[l][k] = typeof Q.high[k] === 'boolean' ? v === '1' : +v; }
let now = Q.high, listeners = [], frames = [];
export const q = () => now;
// applySettings() calls this; a module that must react to a new level registers with onQuality
export function applyQuality(name) { now = Q[name] || Q.high; for (const f of listeners) f(now); return now; }
export function onQuality(f) { listeners.push(f); f(now); }

// ---------------------------------------------------------------- shared uniforms
export const U = { lkTime: { value: 0 }, lkNight: { value: 0 }, lkShade: { value: C(0) }, lkBounce: { value: C(0) }, lkKey: { value: C(0) }, lkHero: { value: new THREE.Vector4(0, 0, 0, 0) },
  lkWet: { value: 0 }, lkSky: { value: C(0) }, lkTop: { value: C(0) }, lkSheen: { value: 0 }, lkFine: { value: 0 } };   // how wet the ground is (0..1), and the sky it mirrors: low down and overhead

// what mirrors the picture (gfx/post.js, High and Ultra). A surface that is a mirror writes 1 - how much into the alpha of the scene: puddles (ground.js),
// Oasis Lake, the floor of a club. lake: { cx, cz, r, out } once it is built (r: its middle radius, out: beyond every shore); room: 1 while a club
// can be seen; still: 1 while Phoenix is inside one (a dance floor has no ripples)
export const MIRROR = { lake: null, room: 0, still: 0 };

// ---------------------------------------------------------------- flash safety (G38)
// Nothing blinks faster than 3 times a second; with "Reduce flashing" once a second, smooth, at 40% of the strength.
export const SAFE = {
  reduced: false,
  set(mode) { this.reduced = mode === 'reduced'; },
  hz(want) { return Math.min(want, this.reduced ? 1 : 3); },
  amount(a) { return this.reduced ? a * .4 : a; },
  // 0..1 at t seconds, blinking `hz` times a second at most. duty = how much of the time it is on; edges are eased over 80 ms or more
  pulse(t, hz = 2, duty = .5) {
    const f = this.hz(hz); if (this.reduced) return .3 + .4 * (.5 + .5 * Math.sin(t * f * Math.PI * 2));
    const p = ((t * f) % 1 + 1) % 1, e = Math.min(Math.max(.08 * f, .06), duty / 2, (1 - duty) / 2) || .06, s = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    return s(p / e) * (1 - s((p - duty) / e));
  },
  // a lamp that breathes: 0..1, a plain wave, never faster than the limit; with Reduce flashing it moves by 40% round the middle
  wave(t, hz = 1, phase = 0) { return .5 + this.amount(.5) * Math.sin(t * this.hz(hz) * Math.PI * 2 + phase); },
  // firelight: about 1, moving by +-a. Three slow waves that never line up, so it lives without flickering
  flame(t, a = .12, seed = 0) { const k = this.reduced ? .5 : 1; t *= k; return 1 + this.amount(a) * (.5 * Math.sin(t * 4.3 + seed) + .3 * Math.sin(t * 7.9 + seed * 2.7) + .2 * Math.sin(t * 11.3 + seed * 5.1)); },
  // how many beats of the music share one light pulse at this tempo (1, 2, 4...), so the light stays within the limit
  bars(bps) { let n = 1; const top = this.hz(3); while (bps / n > top) n *= 2; return n; },
  // light on the beat: b = beats so far, bps = beats a second. Swells for 90 ms, is full on the kick and fades until the next one
  beat(b, bps) { const n = this.bars(bps), p = ((b / n) % 1 + 1) % 1, e = clamp(.09 * bps / n, .05, .5), x = clamp((p - 1 + e) / e, 0, 1); return this.amount(p > 1 - e ? x * x * (3 - 2 * x) : (1 - p) * (1 - p)); },
  // light from quick events (shots, flames from a horn): s = {} kept by the caller, hit = something happened this frame. One soft swell
  // per event; events closer together than the limit melt into one light that stays on. 0..1
  swell(s, dt, hit, hold = .1) {
    const gap = 1 / this.hz(2); s.k = s.k || 0; s.age = (s.age === undefined ? 9 : s.age) + dt; s.since = (s.since === undefined ? 9 : s.since) + dt; s.keep = Math.max(0, (s.keep || 0) - dt);
    if (hit) { s.keep = Math.max(s.keep, s.since < gap * 1.3 ? gap * 1.35 : hold); s.since = 0; }
    if (!s.keep) s.up = false; else if (!s.up && s.age >= gap) { s.up = true; s.age = 0; }
    const to = s.up ? 1 : s.keep ? s.k : 0; s.k += (to - s.k) * (1 - Math.exp(-dt * (to > s.k ? 24 : 9))); if (s.k < .004) s.k = 0;
    return this.amount(s.k);
  },
};

// ---------------------------------------------------------------- the frame's values
const T = {   // today's look: what the game used before the overhaul, kept as it was
  topDay: C(0x1552c4), topDusk: C(0x2c3a86), topNight: C(0x03040d), hazeDay: C(0xbcd5ea), hazeDusk: C(0xf2945a), hazeNight: C(0x0b0d1c), rimDay: C(.42, .45, .52), rimDusk: C(.9, .5, .28), rimNight: C(.22, .16, .42),
  sunFogDay: C(.55, .48, .36), sunFogDusk: C(1.3, .62, .25), dust: C(0xcab08a), dustNight: C(0x261f19), hemiDay: C(0xcfe0ff), hemiNight: C(0x34406e), hemiDusk: C(0xffb48a), mountDay: C(0x7d8399), mountNight: C(0x0c0e1a),
  sunWarm: C(0xffb27a), sunNoon: C(0xfff3e0), moon: C(0x9fb4ff),
};
// ---- the painted look: how strong each colour of the script is, per column (dawn, day, golden, dusk, night)
const K = {
  key:    [.70, .86, 1.12, .34, .30],   // sun or moon
  fill:   [.30, .30, .36, .62, 1.15],   // light from the sky, on upward faces
  bounce: [.15, .18, .34, .50, 1.10],   // light from the playa, on downward faces
  shade:  [1.05, .92, 1.25, .95, .85],   // extra colour where the key does not reach
  rim:    [.42, .30, .62, .55, .17],
  close:  [.10, .15, .16, .05, 0],      // warm light off the ground, in the shade close above it
  near:   [30, 70, 25, 20, 18], far: [1500, 2300, 1350, 1050, 950],
  sat:    [1.06, 1.08, 1.06, 1.08, 1.10], contrast: [.06, .12, .10, .08, .10],
  bloom:  [.22, .14, .24, .34, .42], thr: [1.25, 1.5, 1.25, 1.05, 1.0],
  inK:    [.75, .20, .95, .55, .16],    // glow of the air toward the sun or moon
};
const num = (name, hour) => { const h = ((hour % 24) + 24) % 24, P = K[name]; let i = 0; while (KEYS[i + 1][0] <= h) i++; const [a, x] = KEYS[i], [b, y] = KEYS[i + 1]; return lerp(P[x], P[y], (h - a) / (b - a)); };
const v3 = () => new THREE.Vector3();
// "no shadow here", as a picture: while the sun has none (before the first frame, or just after the quality changed) its shader still wants one of the right kind
export const NO_SHADOW = new THREE.DepthTexture(1, 1); NO_SHADOW.compareFunction = THREE.AlwaysCompare; NO_SHADOW.needsUpdate = true;
export const AIR = {
  fxShade: { value: C(0) }, fxKeyL: { value: 0 }, fxEnvD: { value: 1 }, fxFogFar: { value: C(0) }, fxFloor: { value: C(0) },
  fxGround: { value: C(1, 1, 1) }, fxGroundSh: { value: C(0) },
  fxNearG: { value: C(0) },                                     // the sunlit ground's own light, in the shade close above it
  fxSide: { value: new THREE.Vector4(0, 0, 0, 0) }, fxSideC: { value: C(0) },   // the afterglow: where it is, how much it shapes the shade; its colour
  fxAzim: { value: new THREE.Vector2(1, 0) },                   // the warm side of the sky (x, z); shorter than 1 while the sun hands over to the moon
  fxLampN: { value: 99 },                                       // how many real lamps are in use (gfx/lamps.js)
  fxShMap: { value: NO_SHADOW },                                     // the sun's shadow picture, as the card can compare it (game.js, shadow pass)
  fxCloud: { value: new THREE.Vector4(0, 0, 0, 0) },            // drift x, z, how much a cloud darkens, 0
  fxDet: { value: 0 },                                          // surface detail: 0 off (another scene), 1 gradient only, 2 with paint, 3 all
  fxNoise: { value: null }, fxLFn: { value: null }, fxLFf: { value: null },
  fxLFw: { value: new THREE.Vector4(0, 0, 1 / 192, 1 / 3700) }, // near window: centre x, z, 1/size; 1/size of the far one
  fxLFk: { value: new THREE.Vector3(0, 0, 0) },                 // pools on surfaces, pools in the haze, glow of the air close by
};
export const E = {
  hour: 0, elev: 0, day: 0, night: 0, dusk: 0, dust: 0, rain: 0, sunUp: true,
  sunDir: v3(), moonDir: v3(), keyDir: v3(), farSky: C(0), ground0: C(0), groundSh: C(0), sunVis: 0, moonVis: 0, stars: 0,
  sunCol: C(0), top: C(0), horizon: C(0), haze: C(0), dustCol: C(0), rim: C(0), sunFog: C(0), motes: C(0), moteK: new THREE.Vector2(), mount: C(0), ray: C(0),
  fogNear: 0, fogFar: 0, falloff: 0, key: C(0), keyK: 0, sky: C(0), ground: C(0), skyK: 0, envK: 0,
  neon: 1, bulb: 0, beacon: 0, lamp: 0, exposure: 1, bloom: { strength: 0, threshold: 0, radius: 0 }, grade: { warm: 0, sat: 1, contrast: 0, shadow: C(0), high: C(0) }, low: 0,
};
// hour: game clock. dust, rain: 0..1. goggles: does Phoenix see through a storm
// burn: 0..1, how much a great fire (the Man, the Temple) lights the scene; fire: which way it is from Phoenix
export function script({ hour, dust = 0, rain = 0, goggles = false, burn = 0, fire = null }) {
  const h = hour % 24, ang = (h - 6) / 12 * Math.PI, elev = Math.sin(ang), day = clamp(elev * 3 + .35, 0, 1), night = 1 - day, dusk = clamp(1 - Math.abs(elev + .02) * 3.4, 0, 1);   // a longer golden hour and afterglow
  Object.assign(E, { hour: h, elev, day, night, dusk, dust, rain, sunUp: elev > -.05 });
  E.sunDir.set(Math.cos(ang) * .85, Math.sin(ang), .42).normalize(); E.moonDir.set(-E.sunDir.x * .6, .75, -.35).normalize(); E.keyDir.copy(E.sunUp ? E.sunDir : E.moonDir);
  E.sunVis = clamp(elev * 8 + .4, 0, 1) * (1 - dust) * (1 - rain * .85); E.moonVis = clamp(night * 1.4 - .3, 0, 1) * (1 - dust); E.stars = clamp(night * 1.4 - .45, 0, 1) * (1 - dust);
  E.sunCol.copy(T.sunWarm).lerp(T.sunNoon, clamp(elev * 2.5, 0, 1)).multiplyScalar(day * .9 + .1);
  E.dustCol.copy(T.dustNight).lerp(T.dust, day);
  E.haze.copy(T.hazeNight).lerp(T.hazeDay, day).lerp(T.hazeDusk, dusk * .75).lerp(E.dustCol, dust); E.horizon.copy(E.haze);
  E.top.copy(T.topNight).lerp(T.topDay, day).lerp(T.topDusk, dusk * .5).lerp(E.dustCol, dust * .95);
  E.sunFog.copy(T.sunFogDay).multiplyScalar(day).lerp(T.sunFogDusk, dusk).multiplyScalar(1 - dust * .6);
  E.moteK.set(.65 * (1 - rain * .5), .12 * (1 - rain)); E.motes.setRGB(.55, .45, .33).multiplyScalar(1 - rain * .45);
  E.rim.copy(T.rimNight).lerp(T.rimDay, day).lerp(T.rimDusk, dusk * .8).multiplyScalar(1 - dust * .5);
  E.falloff = lerp(.011, .0025, dust); E.fogFar = lerp(lerp(700, 2300, day), goggles ? 80 : 28, dust); E.fogNear = lerp(lerp(20, 160, day), .5, dust);
  if (E.sunUp) { E.key.copy(T.sunWarm).lerp(T.sunNoon, clamp(elev * 2.5, 0, 1)); E.keyK = clamp(elev * 7, 0, 1) * 2.7 * (1 - dust * .75); } else { E.key.copy(T.moon); E.keyK = .45 * (1 - dust * .7); } E.keyK *= 1 - rain * .8;
  E.skyK = (.2 + day * .5 + dusk * .3) * (1 - rain * .3); E.sky.copy(T.hemiNight).lerp(T.hemiDay, day).lerp(T.hemiDusk, dusk * .6); E.ground.setRGB(lerp(.06, .66, day), lerp(.05, .52, day), lerp(.06, .36, day)); E.envK = lerp(.12, .75, day) * (1 - dust * .4);
  E.neon = lerp(.7, 2.3, night); E.bulb = night; E.beacon = (.14 + night * .3) * (1 - dust * .5); E.lamp = night;
  E.mount.copy(T.mountNight).lerp(T.mountDay, day).lerp(E.haze, clamp(.25 + dust * 1.3, 0, 1)); E.ray.copy(E.key).lerp(T.sunWarm, .4);
  E.exposure = lerp(1.05, .8, day); E.bloom.strength = lerp(.55, .2, day); E.bloom.threshold = lerp(.95, 2.6, day); E.bloom.radius = lerp(.45, .35, day);
  const g = E.grade, gd = day * (1 - dusk); g.warm = (lerp(.15, .5, day) + dusk * .35) * (1 - rain * .6); g.sat = lerp(1.16, 1.24, day) - rain * .35; g.contrast = lerp(.18, .26, gd);
  // split toning by time of day: cool blue shadows at noon, violet shadows and gold highlights at golden hour
  g.shadow.setRGB(lerp(.94, .9, gd), lerp(.98, .96, gd) - dusk * .07, lerp(1.06, 1.1, gd) + dusk * .04); g.high.setRGB(lerp(1.05, 1.06, gd) + dusk * .07, 1 - dusk * .02, lerp(.94, .9, gd) - dusk * .1);
  E.burn = burn; if (!OLD) painted(E, h, elev, dust, rain, goggles, fire);
  return E;
}
const _a = C(0), _b = C(0), WHITE = C(1, 1, 1), grey = (c, k) => { const l = c.r * .2126 + c.g * .7152 + c.b * .0722; c.r = lerp(c.r, l, k); c.g = lerp(c.g, l, k); c.b = lerp(c.b, l, k); return c; };
const step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function painted(E, h, elev, dust, rain, goggles, fire) {
  const { day, night } = E, storm = _b.copy(SPECIAL.dustNight).lerp(SPECIAL.dustDay, day), calm = 1 - dust;
  pal('top', h, E.top); pal('horizon', h, E.horizon); pal('far', h, E.farSky); pal('haze', h, E.haze);
  if (rain > 0) { for (const c of [E.top, E.horizon, E.farSky, E.haze]) grey(c, rain * .45); const k = lerp(.16, 1, day); _a.copy(SPECIAL.rainHaze).multiplyScalar(k); E.haze.lerp(_a, rain * .8); E.horizon.lerp(_a, rain * .7); E.farSky.lerp(_a, rain * .7); E.top.lerp(_a, rain * .45); }
  // a dust storm has weight: a dark ochre wall on the ground, and only high up the light that comes through it
  E.dustCol.copy(storm); if (dust > 0) { _a.copy(storm); _a.r *= .62; _a.g *= .50; _a.b *= .44; E.haze.lerp(_a, dust); E.horizon.lerp(_a, dust); E.farSky.lerp(_a, dust); E.top.lerp(storm, dust * .92); E.dustCol.lerp(_a, .35); }
  // the key fades out before sun and moon change places, so no shadow ever jumps
  const sun = step(-.045, .16, elev), moon = step(.055, .3, -elev), low = 1 - step(.0, .5, elev);
  pal('key', h, E.key); if (E.sunUp) E.key.lerp(WHITE, .12); E.keyK = Math.max(.02, Math.PI * num('key', h) * (E.sunUp ? sun : moon) * (1 - dust * .8) * (1 - rain * .75));
  const glow = E.sunUp ? 1 - sun : 1 - moon;   // while neither is up the sky itself gives the light
  pal('shade', h, _a); AIR.fxShade.value.copy(_a).multiplyScalar(num('shade', h) * lerp(1, .55, dust) * lerp(1, .8, rain));
  E.sky.copy(_a).lerp(E.haze, .5).multiplyScalar(num('fill', h) * (1 + glow * .35)); pal('bounce', h, E.ground).multiplyScalar(num('bounce', h)); E.sky.multiplyScalar(lerp(1, .72, dust)); E.skyK = Math.PI; E.envK = lerp(.9, .7, day) * (1 - dust * .4);
  AIR.fxEnvD.value = .22; AIR.fxKeyL.value = 1 / Math.max(1e-4, (E.key.r + E.key.g + E.key.b) * E.keyK); AIR.fxFogFar.value.copy(E.haze).lerp(E.farSky, .8 * calm);
  // the sun has gone but its side of the sky still glows: shapes keep a light side and a dark side until night
  { const g = (1 - sun) * (1 - step(.3, .55, -elev)) * (1 - rain * .7) * calm, l = Math.hypot(E.sunDir.x, E.sunDir.z) || 1; AIR.fxSide.value.set(E.sunDir.x / l * .97, .24, E.sunDir.z / l * .97, g); AIR.fxSideC.value.copy(PAL.horizon[h < 12 ? DAWN : DUSK]).multiplyScalar(g * .30);
    // the warm side of sky and haze stays with the sun until the colours are the night's, then hands over to the moon without a jump
    const m = step(.32, .54, -elev), k = Math.hypot(E.moonDir.x, E.moonDir.z) || 1; AIR.fxAzim.value.set(lerp(E.sunDir.x / l, E.moonDir.x / k, m), lerp(E.sunDir.z / l, E.moonDir.z / k, m)); }
  AIR.fxFloor.value.setRGB(.0035, .0048, .0135).multiplyScalar(night);
  pal('ground', h, E.ground0); pal('groundShade', h, E.groundSh); const gk = (1 - rain * .38) * lerp(1, .8, dust); E.ground0.multiplyScalar(gk); E.groundSh.multiplyScalar(gk); if (dust > 0) { _a.copy(E.haze).multiplyScalar(1.06); E.ground0.lerp(_a, dust * .7); E.groundSh.lerp(_a, dust * .6); }
  { const m = _a.copy(E.ground0).lerp(E.groundSh, .5), over = Math.max(rain * .8, dust * .5); E.ground0.lerp(m, over); E.groundSh.lerp(m, over); }   // under rain clouds and dust there is hardly any shadow
  AIR.fxGround.value.copy(E.ground0); AIR.fxGroundSh.value.copy(E.groundSh).lerp(E.ground0, glow * .55);
  if (E.burn > .003) {   // fire takes the blue out of the night: ember ground, plum shade, a red sky low down
    const b = E.burn * night; AIR.fxGround.value.lerp(_a.copy(SPECIAL.burnKey).multiplyScalar(.10), b * .8); AIR.fxGroundSh.value.lerp(_a.copy(SPECIAL.burnShade).multiplyScalar(1.1), b * .85); AIR.fxShade.value.lerp(_a.copy(SPECIAL.burnShade).multiplyScalar(1.7), b * .7);
    E.sky.lerp(_a.copy(SPECIAL.burnShade).multiplyScalar(2.2), b * .6); E.ground.lerp(_a.copy(SPECIAL.burnKey).multiplyScalar(.12), b * .7); E.haze.lerp(_a.copy(SPECIAL.burnKey).multiplyScalar(.10), b * .55); E.horizon.lerp(_a.copy(SPECIAL.burnKey).multiplyScalar(.14), b * .55); E.farSky.lerp(_a.copy(SPECIAL.burnShade).multiplyScalar(1.6), b * .6); AIR.fxFogFar.value.lerp(E.haze, b * .6);
    // close to it the fire is the key light: the moon fades out first, then the shadows point away from the flames and sway a little with them
    if (fire) { const w = clamp(b * 1.25, 0, 1), t = performance.now() * .001; if (w < .5) E.keyK *= 1 - w * 2; else { const k = (w - .5) * 2; E.keyDir.set(fire.x + SAFE.amount(.030) * Math.sin(t * 1.7), Math.max(.34, fire.y) + SAFE.amount(.014) * Math.sin(t * 2.3 + 1), fire.z + SAFE.amount(.030) * Math.sin(t * 1.3 + 2)).normalize(); E.key.copy(SPECIAL.burnKey).lerp(WHITE, .10); E.keyK = Math.PI * .62 * k * SAFE.flame(t * .7, .10, 3);
      AIR.fxKeyL.value = 1 / Math.max(1e-4, (E.key.r + E.key.g + E.key.b) * E.keyK); AIR.fxGround.value.lerp(_a.copy(SPECIAL.burnKey).multiplyScalar(.23), k * .75); } }
  }
  AIR.fxNearG.value.copy(E.ground0).multiplyScalar(num('close', h) * sun * calm * (1 - rain * .8));
  E.sunCol.copy(E.key).multiplyScalar(E.sunUp ? .35 + .65 * sun : 0); E.sunFog.copy(E.key).multiplyScalar(num('inK', h) * (E.sunUp ? (.4 + .6 * sun) * step(-.05, .01, elev) : moon) * (1 - dust * .7) * (1 - rain * .7));
  pal('rim', h, E.rim).multiplyScalar(num('rim', h) * (1 - dust * .5));
  E.falloff = lerp(.0085, .0025, dust); E.fogNear = lerp(num('near', h), .5, dust); E.fogFar = lerp(num('far', h) * (1 - rain * .55), goggles ? 80 : 28, dust);
  E.motes.setRGB(.60, .47, .33).multiplyScalar(1 - rain * .45); E.stars *= .5; E.mount.copy(E.haze); E.ray.copy(E.key);
  AIR.fxDet.value = now.surface + 1; const t = performance.now() * .001; AIR.fxCloud.value.set(t * .0016 % 1, t * .0007 % 1, now.clouds && E.sunUp ? .22 * step(.02, .22, elev) * (1 - dust) * (1 - rain) : 0, 0);   // clouds drift over the playa
  E.exposure = 1; E.bloom.strength = num('bloom', h); E.bloom.threshold = num('thr', h); E.bloom.radius = .42;
  const g = E.grade; g.warm = 0; g.sat = num('sat', h) * (1 - rain * .22); g.contrast = num('contrast', h);
  // split toning: the shadows lean to the shade colour, the lights to the key, very lightly: the paint is already the right colour
  pal('shade', h, _a); { const m = Math.max(_a.r, _a.g, _a.b) || 1; g.shadow.setRGB(lerp(1, .88 + .2 * _a.r / m, .5), lerp(1, .88 + .2 * _a.g / m, .5), lerp(1, .88 + .2 * _a.b / m, .5)); }
  { const c = E.key, m = Math.max(c.r, c.g, c.b) || 1; g.high.setRGB(lerp(1, c.r / m, .06) + .01, lerp(1, c.g / m, .06), lerp(1, c.b / m, .06)); }
  _sh0.copy(AIR.fxShade.value); E.low = low;
}

export function onFrame(f) { frames.push(f); }
export function frame(env) { U.lkTime.value = performance.now() * .001 % (Math.PI * 320); /* about 1005 s: a whole number of turns for every wave that is a multiple of .1 fast (all of them are), so nothing jumps when it starts over */ U.lkNight.value = env.night; pal('shade', env.hour, U.lkShade.value); pal('bounce', env.hour, U.lkBounce.value); U.lkKey.value.copy(env.key); U.lkSky.value.copy(env.haze).lerp(env.horizon, .5); U.lkTop.value.copy(env.top); /* packed mud shows a faint tail of the lights near it (gfx/ground.js): not in a storm, not at a burn, more while it is wet */ U.lkFine.value = OLD || now.level < 2 ? 0 : 1; U.lkSheen.value = OLD || now.level < 2 ? 0 : .5 * env.night * (1 - env.dust) * (1 - Math.min(1, (env.burn || 0) * 1.5)) * (1 + 2 * U.lkWet.value); for (const f of frames) f(env); }
// a scene that is not the playa (the Moon, a flight): the same paint box, none of the playa's air, pools, dust or clouds
export function elsewhere() { AIR.fxLampN.value = 99; AIR.fxNearG.value.setRGB(0, 0, 0); AIR.fxSideC.value.setRGB(0, 0, 0); AIR.fxSide.value.w = 0; AIR.fxShade.value.setRGB(0, 0, 0); AIR.fxLFk.value.set(0, 0, 0); AIR.fxCloud.value.z = 0; AIR.fxDet.value = 0; AIR.fxFloor.value.setRGB(0, 0, 0); AIR.fxEnvD.value = 1; AIR.fxFogFar.value.setRGB(0, 0, 0); }
// under a roof (k: 0 outdoors .. 1 inside) there is no open sky to colour the shade: it is quieter, and warm from what the ground outside throws in
const _w = C(0), _sh0 = C(0);
export function inside(k) { if (OLD) return; const S = AIR.fxShade.value.copy(_sh0); if (!(k > .003)) return; const l = (S.r + S.g + S.b) / 3; _w.copy(E.ground0).multiplyScalar(l * .95 / Math.max(1e-4, (E.ground0.r + E.ground0.g + E.ground0.b) / 3)); S.lerp(_w, k * .62).multiplyScalar(1 - .22 * k * E.day); }
// where Phoenix is on screen: x, y in 0..1, distance from the camera, and how much is in the way (0 = nothing, 1 = hidden)
const _p = v3();
export function occlude(camera, pos, height, hidden) { _p.copy(pos); _p.y += height; const d = _p.distanceTo(camera.position); _p.project(camera); const h = U.lkHero.value; h.set(_p.x * .5 + .5, _p.y * .5 + .5, d, lerp(h.w, hidden ? 1 : 0, .15)); }
