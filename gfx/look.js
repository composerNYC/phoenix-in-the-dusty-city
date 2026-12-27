// gfx/look.js — every light, sky, fog and exposure value of the outdoor world, in one place.
//   script({hour, dust, rain, ...})  -> E, the values for this moment (one object, reused every frame)
//   PAL, pal(name, hour, out)        -> the painted colour script (docs/graphics/PLAN.md 2.2) as keyframes over the day
//   Q, q()                           -> what each quality level gets
//   U                                -> uniforms every gfx/ shader may share
//   SAFE                             -> the only way to make something blink
//   frame(env) / onFrame(fn)         -> once per frame, after the environment is set
//   occlude(...)                     -> Phoenix on screen, for the see-through circle (G16 fills in the shader side)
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
  shade:       ['#7E86C9', '#6E78C8', '#6A3D8F', '#4A3F9A', '#1B2350'],   // shadows are never grey
  bounce:      ['#F4D9C4', '#F2D9B0', '#FFC08A', '#8A6FB0', '#232B5C'],   // light coming up from the playa
  haze:        ['#E8C7C9', '#C9DCEB', '#F2A772', '#6F5A9E', '#18204A'],
  ground:      ['#F1D5C2', '#E9D7B4', '#F6C48A', '#7D6AA6', '#3A4674'],
  groundShade: ['#B9A6C6', '#B7A6C4', '#8A5A9A', '#4B3F7C', '#1C2247'],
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
let now = Q.high, listeners = [], frames = [];
export const q = () => now;
// applySettings() calls this; a module that must react to a new level registers with onQuality
export function applyQuality(name) { now = Q[name] || Q.high; for (const f of listeners) f(now); return now; }
export function onQuality(f) { listeners.push(f); f(now); }

// ---------------------------------------------------------------- shared uniforms
export const U = { lkTime: { value: 0 }, lkNight: { value: 0 }, lkShade: { value: C(0) }, lkBounce: { value: C(0) }, lkKey: { value: C(0) }, lkHero: { value: new THREE.Vector4(0, 0, 0, 0) } };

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
};

// ---------------------------------------------------------------- the frame's values
const T = {   // today's look: what the game used before the overhaul, kept as it was
  topDay: C(0x1552c4), topDusk: C(0x2c3a86), topNight: C(0x03040d), hazeDay: C(0xbcd5ea), hazeDusk: C(0xf2945a), hazeNight: C(0x0b0d1c), rimDay: C(.42, .45, .52), rimDusk: C(.9, .5, .28), rimNight: C(.22, .16, .42),
  sunFogDay: C(.55, .48, .36), sunFogDusk: C(1.3, .62, .25), dust: C(0xcab08a), dustNight: C(0x261f19), hemiDay: C(0xcfe0ff), hemiNight: C(0x34406e), hemiDusk: C(0xffb48a), mountDay: C(0x7d8399), mountNight: C(0x0c0e1a),
  sunWarm: C(0xffb27a), sunNoon: C(0xfff3e0), moon: C(0x9fb4ff),
};
const v3 = () => new THREE.Vector3();
export const E = {
  hour: 0, elev: 0, day: 0, night: 0, dusk: 0, dust: 0, rain: 0, sunUp: true,
  sunDir: v3(), moonDir: v3(), keyDir: v3(), sunVis: 0, moonVis: 0, stars: 0,
  sunCol: C(0), top: C(0), horizon: C(0), haze: C(0), dustCol: C(0), rim: C(0), sunFog: C(0), motes: C(0), moteK: new THREE.Vector2(), mount: C(0), ray: C(0),
  fogNear: 0, fogFar: 0, falloff: 0, key: C(0), keyK: 0, sky: C(0), ground: C(0), skyK: 0, envK: 0,
  neon: 1, bulb: 0, beacon: 0, lamp: 0, exposure: 1, bloom: { strength: 0, threshold: 0, radius: 0 }, grade: { warm: 0, sat: 1, contrast: 0, shadow: C(0), high: C(0) },
};
// hour: game clock. dust, rain: 0..1. goggles: does Phoenix see through a storm
export function script({ hour, dust = 0, rain = 0, goggles = false }) {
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
  return E;
}

export function onFrame(f) { frames.push(f); }
export function frame(env) { U.lkTime.value = performance.now() * .001 % 1000; U.lkNight.value = env.night; pal('shade', env.hour, U.lkShade.value); pal('bounce', env.hour, U.lkBounce.value); U.lkKey.value.copy(env.key); for (const f of frames) f(env); }
// where Phoenix is on screen: x, y in 0..1, distance from the camera, and how much is in the way (0 = nothing, 1 = hidden)
const _p = v3();
export function occlude(camera, pos, height, hidden) { _p.copy(pos); _p.y += height; const d = _p.distanceTo(camera.position); _p.project(camera); const h = U.lkHero.value; h.set(_p.x * .5 + .5, _p.y * .5 + .5, d, lerp(h.w, hidden ? 1 : 0, .15)); }
