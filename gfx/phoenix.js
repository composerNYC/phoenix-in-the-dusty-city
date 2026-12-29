// gfx/phoenix.js — Phoenix: a person with a golden beak mask, a feathered headdress and a harness with wings and a tail, built with
//   the same tools and on the same body as everyone else. Two draws: the body (one skinned mesh, clothes included) and the feathers
//   (wings, tail, crest) whose folding, flapping and flutter happen in the vertex shader, so any number of feathers costs one draw.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { Sculpt, TAU, clamp, lerp, smooth, hex, mix, shadeOf, lightOf, FIN, CHIN, B, W, mapBody, sub, add3, sc, norm, cross } from './peoplekit.js?v=7';
import * as PEOPLE from './people.js?v=7';
import { SAFE } from './look.js?v=8';
const K = PEOPLE.KIT, PI = Math.PI;

// ================= plumage colors =================
// each list runs from the root of a feather to its tip
const FIRE = { cov: [0x7a1330, 0xd7263d, 0xff6b35, 0xffc23a], sec: [0xffb52e, 0xff8a2a, 0xe8432f, 0xb01c3a], pri: [0xffa02e, 0xf4502f, 0xb01c3a, 0x5a1e4a], tail: [0xffd23f, 0xff8a2a, 0xd7263d, 0x5a1e4a], crest: [0xb01c3a, 0xf4502f, 0xffa02e, 0xffe27a], chest: [0xffe0a0, 0xffa23a, 0xe8502f, 0xb01c3a], head: [0xffeccb, 0xff8a2a, 0xd7263d], gold: 0xffb83a, beak: 0xffb52a, glow: 1 };
const PLUMES = {
  fire: FIRE,
  gold: Object.assign({}, FIRE, { cov: [0xa86a10, 0xe8a020, 0xffc83a, 0xfff0a8], sec: [0xffe27a, 0xffc83a, 0xe8961e, 0xb86a14], pri: [0xffdf70, 0xffb82e, 0xd98618, 0x8a4a12], tail: [0xfff0a8, 0xffc83a, 0xe8961e, 0x8a4a12], crest: [0xd98618, 0xffb82e, 0xffdf70, 0xfff6cc], chest: [0xfff2c4, 0xffd45a, 0xf2a62a, 0xc87a18], head: [0xfff4d6, 0xffce4a, 0xe89a22], gold: 0xffcf5a, metal: .35 }),
  ember: Object.assign({}, FIRE, { cov: [0xd98a5a, 0xffc890, 0xfff0d0, 0xffffff], sec: [0xffffff, 0xfff0d0, 0xffb86a, 0xff7a2a], pri: [0xfff6e0, 0xffd9a0, 0xff8a3a, 0xc8321e], tail: [0xffffff, 0xffe2b0, 0xff8a3a, 0xc8321e], crest: [0xff7a2a, 0xffb060, 0xffe2b0, 0xffffff], chest: [0xffffff, 0xfff0d6, 0xffd0a0, 0xff9a5a], head: [0xffffff, 0xfff0d6, 0xffc890] }),
  rainbow: Object.assign({}, FIRE, { rows: 1 }),
  grey: Object.assign({}, FIRE, { cov: [0x4a4a50, 0x6c6a6c, 0x8e8b88, 0xb8b2aa], sec: [0xa8a29a, 0x8e8a86, 0x6c6a6c, 0x4a4850], pri: [0x9a948c, 0x7c7876, 0x5c5a60, 0x3a3842], tail: [0xb8aa96, 0x8e8a86, 0x6c6a6c, 0x3a3842], crest: [0x5c5a60, 0x7c7876, 0x9a948c, 0xc8beb0], chest: [0xd8cfc2, 0xb0a698, 0x8e8780, 0x6c6868], head: [0xe2d6c4, 0xb8a894, 0x8a8078], gold: 0xc09a60, beak: 0xd0a860, glow: .25 }),
};
const HUES = [0xe8283c, 0xff7a1f, 0xffc81e, 0x35c46a, 0x1fb4d8, 0x4a5ae0, 0xa03ad8];
const ramp = (L, t) => { const x = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return mix(hex(L[i]), hex(L[i + 1]), x - i); };
const hued = (k, t) => { const c = hex(HUES[((k % 7) + 7) % 7]); return t < .5 ? mix(lightOf(c, .35), c, t * 2) : mix(c, shadeOf(c, .6), t * 2 - 1); };

// ================= the wardrobe =================
// c: colors by role, as in people.js. top, bot, coat, neck and shoes are pieces of the kit, or special ones made below
const WEAR = {
  phoenix: { plume: 'fire', crest: 1, top: 'long', coat: 'dvest', bot: 'tucked', shoes: 'boot', neck: 'kerchief', sash: 1, glow: 'belt', cuff: 0x9db8ee, c: { top: 0x3459b8, coat: 0x1c2140, bot: 0x2b2a44, acc: 0xd6283a, shoe: 0x6b3a22, lace: 0xffb83a, glow: 0xffc23a } },
  knight: { plume: 'fire', top: 'cuirass', bot: 'greaves', hat: 'helmet', shoes: 'boot', glow: 'bands', c: { top: 0xdfe8f2, bot: 0xc4d0de, hat: 0xeef3f8, acc: 0xff4a3a, glow: 0x46f1ff, coat: 0x26304e, shoe: 0xaeb9c8 } },
  barb: { plume: 'fire', crest: 1, top: 'bare', coat: 'furvest', skirt: 'kilt', bot: 'hotpants', hat: 'horns', shoes: 'fur', glow: 'neck', c: { bot: 0x8a2a6a, coat: 0xff8cc6, acc: 0xff62b8, hat: 0xfff0dc, glow: 0xff4fa8, fur: 0xff8cc6, shoe: 0x5a2a3a } },
  wander: { plume: 'fire', top: 'long', bot: 'cuffed', coat: 'duster', hat: 'wide', neck: 'dustmask', shoes: 'boot', glow: 'bands', c: { top: 0xf2e4c8, bot: 0x6a4a34, coat: 0xcfa670, acc: 0xb5552e, hat: 0xd2b080, glow: 0xb4ff39, shoe: 0x5a3a26 } },
  disco: { plume: 'fire', top: 'long', bot: 'pants', coat: 'robe', hat: 'wizard', shoes: 'platform', glow: 'coat', c: { top: 0xe9e2ff, bot: 0x3a2a6a, coat: 0x7a48e0, acc: 0xe8ecff, hat: 0x7a48e0, glow: 0xc89bff, shoe: 0xd8d8ff }, sequin: 1 },
  gold: { plume: 'gold', crest: 1, top: 'long', coat: 'dvest', bot: 'tucked', shoes: 'boot', neck: 'gorget', sash: 1, glow: 'both', cuff: 0xffcf5a, lame: 1, c: { top: 0xfff0cc, coat: 0xe2a122, bot: 0x7a4f16, acc: 0xffe9a0, glow: 0xffd23f, shoe: 0xc88a1e, lace: 0xfff0b0 } },
  starry: { plume: 'fire', top: 'long', bot: 'pants', coat: 'robe', hat: 'wizard', shoes: 'boot', glow: 'coat', starry: 1, c: { top: 0x2a5bd7, bot: 0x14204a, coat: 0x20409a, acc: 0xffd23f, hat: 0x1d3a8a, glow: 0xffd23f, shoe: 0x2a2440 } },
  harlequin: { plume: 'fire', top: 'diamonds', bot: 'diamonds', hat: 'jester', neck: 'pleats', shoes: 'sneaker', glow: 'bands', c: { top: 0xff8cc6, bot: 0x46c8e0, coat: 0x46c8e0, acc: 0xfff0f6, hat: 0xff6ab0, glow: 0xff4fa8, shoe: 0xffd36b } },
  greysuit: { plume: 'grey', top: 'suit', bot: 'pants', hat: 'greycap', neck: 'tie', shoes: 'boot', c: { top: 0x9a9994, bot: 0x82817c, coat: 0x74736f, acc: 0x5c5a56, hat: 0x74736f, glow: 0xc9c7bd, shoe: 0x4c4a48 } },
  ember: { plume: 'ember', crest: 1, top: 'long', bot: 'tucked', coat: 'tabard', neck: 'gorget', shoes: 'boot', glow: 'belt', cuff: 0xff8a1f, c: { top: 0xf2e2c4, bot: 0x7a4a30, coat: 0xfff4dc, acc: 0xff8a1f, glow: 0xff6b35, shoe: 0x6a3a22 } },
  rainbow: { plume: 'rainbow', crest: 1, top: 'rainbow', bot: 'rainbow', coat: 'vest', shoes: 'sneaker', glow: 'belt', c: { top: 0xffffff, bot: 0xfff6ea, coat: 0xffffff, acc: 0xffd23f, glow: 0xb4ff39, shoe: 0xff4fa8 } },
  wing: { plume: 'fire', top: 'long', bot: 'pants', coat: 'denim', hat: 'cap', neck: 'scarf', shoes: 'sneaker', glow: 'belt', c: { top: 0xff8cc6, bot: 0x2b5f70, coat: 0x2ec4b6, acc: 0xfff4e0, scarf2: 0xff8cc6, hat: 0xffd23f, glow: 0xff4fa8, shoe: 0xff4fa8 } },
};
// which outfit is this? makeCharacter may pass o.id; without it the colors tell
const LOOKS = { 0xff8a4a: 'phoenix', 0xeef3f8: 'knight', 0xe6d2b0: 'wander', 0xd8d8ff: 'disco', 0xffd36b: 'gold', 0x2a5bd7: 'starry', 0x9a9994: 'greysuit', 0xfff2c0: 'ember', 0xff4fa8: 'rainbow' };
const idOf = o => WEAR[o.id] ? o.id : o.body === 0xff8cc6 ? { barbarian: 'barb', hooded: 'harlequin', knight: 'wing' }[o.kind] || 'phoenix' : LOOKS[o.body] || 'phoenix';
export const OUTFIT_IDS = Object.keys(WEAR);
// everything about Phoenix in a few words: {bird:'gold'} rebuilds the same one on any machine
export function spec(id, o = {}) {
  id = WEAR[id] ? id : idOf(o); const w = WEAR[id];
  return { bird: id, seed: 7, type: 'bird', size: 1.12, v: w.v || 0, fem: 0, skin: 0xefbd94, hair: { s: 'bun', c: 0x17141d }, crest: w.crest ? 1 : 0, hat: w.hat || 0, top: w.top, bot: w.bot, coat: w.coat || 0, skirt: w.skirt || 0, neck: w.neck || 0, shoes: w.shoes, c: Object.assign({ top: 0x3459b8, coat: 0x1c2140, bot: 0x2b2a44, acc: 0xffd23f, hat: 0xffc94a, glow: 0xffd23f, shoe: 0x4a2c22 }, w.c), glow: w.glow || 0,
    f: { shape: 2, wide: .985, tall: 1.0, cheek: .0010, chin: .0005, full: .0004, ridge: 1.0, gap: 1.02, tilt: .05, age: 0, blush: .42, ear: 1, eye: 1.20, iris: 0x6a3a14, lid: .55, low: .44, lash: 1.05, brow: 1.6, browT: -.25, browUp: .4, shadow: 0, nose: { w: .6, l: .2, b: 0 }, mouth: { w: 1.08, s: 1.35, t: .35, lip: .92 }, lip: 0, paint: 0 } };
}
K.TYPES.bird = { hip: .95, waist: .92, belly: 0, chest: 1.05, sh: 1.05, limb: 1.0, head: 1, w: 1, h: 1 };

// ================= the person =================
const GOLD = [.13, .30, .45, 0], tier = (v, n) => { const x = v * n + 1e-6, r = Math.floor(x); return [r, x - r]; };
function birdBuild(sp, q) {
  const w = WEAR[sp.bird] || WEAR.phoenix, P = PLUMES[w.plume], S = PEOPLE.context(sp, q), s = S.s; S.P = P; S.hatOn = !!sp.hat && sp.hat !== 'horns'; S.sleeve = !['bare', 'tee', 'rainbow'].includes(w.top); S.sleeved = w.coat === 'robe' || w.coat === 'denim'; S.tuck = ['dvest', 'tabard', 'duster', 'vest'].includes(w.coat) || w.top === 'cuirass'; S.noCuff = !!w.cuff;
  const st = [
    () => K.buildHead(S), () => hair(S), () => beak(S),
    () => { if (w.starry) S.starry = p => (Math.sin(p[0] * 60 + p[1] * 31) * Math.sin(p[1] * 47 - p[2] * 53) > .72 ? hex(0xffe27a) : mix(S.c.hat, hex(0x3a6ae0), .5 + .5 * Math.sin(p[1] * 30 + p[0] * 20))); if (sp.hat === 'jester') jester(S); else if (sp.hat) K.HATS[sp.hat](S); if (sp.crest) diadem(S); s.sp = mapBody; },
    () => { S.inTop = true; const c = S.c.top;
      if (w.top === 'cuirass') { const m = FIN.chrome, d = S.c.coat; S.c.top = d; K.TOPS.long(S); S.c.top = c; K.torso(S, .70, 1.13, { n: 26, c, fin: m, off: y => .022 + .014 * Math.exp(-(((y - .99) / .06) ** 2)) + .012 * smooth(.76, .70, y) }); K.bandAround(S, .80, .030, .014, hex(0xffcf5a), FIN.metal); K.edge(S, 1.135, .024, .012, hex(0xffcf5a), FIN.metal); if (q < 2) { const t = S.tp(1.0); s.blob([0, 1.0, t[2] + t[1] + .032], [.032, .030, .012], { n: 14, m: 8, c: S.c.glowC, fin: [.9, .3, 0, 0], w: W.torso }); } for (const e of [-1, 1]) for (let i = 0; i < 3; i++) s.blob([e * (.180 + i * .040), 1.100 - i * .006, 0], [.046, .056 - i * .005, .072 - i * .007], { n: 13, m: 8, c, fin: m, w: W.arm }); K.arm(S, .46, .60, { c, fin: m, cap0: 0, off: x => .012 + .012 * smooth(.50, .46, x) }); }
      else if (w.top === 'diamonds') motley(S);
      else if (w.top === 'rainbow') { S.pat = (th, y) => hued(Math.floor(y * 22 + 90), .32); K.TOPS.tee(S); }
      else K.TOPS[w.top](S); S.inTop = false;
      if (w.cuff) { const k = hex(w.cuff); K.arm(S, .505, .596, { c: k, off: .014, cap0: 0 }); if (q < 1) K.cuffs(S, .508, .015, shadeOf(k, .25)); } },
    () => { const b = S.c.bot;
      if (w.bot === 'tucked') K.pants(S, .24, { c: b, hem: false, off: y => .008 + .014 * smooth(.32, .44, y) });
      else if (w.bot === 'greaves') { S.c.bot = S.c.coat; K.BOTTOMS.tights(S); S.c.bot = b; for (const e of [1, -1]) { const [x, z] = K.legX(.365, e); s.blob([x, .370, z + .030], [.054, .040, .042], { n: 12, m: 8, c: b, fin: FIN.chrome, w: K.oneSide(W.leg, e) }); } K.leg(S, .13, .335, { c: b, fin: FIN.chrome, cap1: 0, off: y => .010 + .012 * smooth(.27, .335, y) }); K.leg(S, .42, .56, { c: b, fin: FIN.chrome, cap1: 0, off: y => .012 }); }
      else if (w.bot === 'diamonds') { const A = S.c.top; K.pants(S, .15, { c: b, off: .009, hem: false, pc: th => Math.cos(th) > 0 ? b : A, col: (th, y, e) => e > 0 ? b : A }); }
      else if (w.bot === 'rainbow') K.pants(S, .075, { c: b, off: y => .007 + .075 * Math.pow(smooth(.40, .07, y), 1.3), step: q ? 0 : .032, hemc: hued(0, .4), col: (th, y) => y < .27 ? hued(Math.floor(y * 34), .35) : b });
      else K.BOTTOMS[w.bot](S); },
    () => { K.hands(S, S.skin); K.SHOES[w.shoes](S); if (sp.skirt) K.SKIRTS[sp.skirt](S); },
    () => coats(S, w),
    () => { const a = S.acc; if (w.neck === 'gorget') gorget(S); else if (w.neck === 'pleats') { const c = hex(0xfffaf4); s.cloth((u, v) => { const A = u * TAU, z = Math.sin(A * 13); return [Math.sin(A) * lerp(.066, .158, v), 1.150 - .012 * v + .015 * z * v, -.006 + Math.cos(A) * lerp(.062, .150, v)]; }, 66, 3, { closed: true, th: .006, center: [0, .6, 0], col: (u, v) => mix(v > .8 ? S.c.top : c, shadeOf(c, .5), .5 - .5 * Math.sin(u * TAU * 13)), w: W.torso, minu: 26 }); } else if (w.neck === 'kerchief') kerchief(S); else if (w.neck) K.NECKS[w.neck](S);
      harness(S, w); K.glowWire(S); }];
  return { s, st };
}
// a harlequin's suit: one half pink, one half blue, with diamonds sewn on
function motley(S) {
  const { s } = S, A = S.c.top, C = S.c.coat, W1 = hex(0xfff0f6), G = hex(0xffd36b), half = (x, k) => (x > 0) === (k > 0) ? A : C; K.torso(S, 1.11, 1.285, { c: S.skin, fin: FIN.skin }); K.torso(S, .70, 1.146, { n: 24, off: y => .010 + .008 * smooth(.78, .70, y), col: th => half(Math.cos(th), 1) }); K.arm(S, .085, .592, { off: .009, col: (th, x, e) => half(e, -1) }); K.cuffs(S, .585, .012, W1); K.edge(S, .706, .018, .012, W1); if (s.q === 2) return;
  const dia = (an, y, k, c) => { const p = (da, dy) => { const [a, b, z] = S.tp(y + dy); return [Math.sin(an + da) * (a + .014), y + dy, z + Math.cos(an + da) * (b + .015)]; }; s.patch([[p(0, k), p(0, k)], [p(-k * 4.0, 0), p(k * 4.0, 0)], [p(0, -k), p(0, -k)]], { c, dir: [Math.sin(an), .1, Math.cos(an)], w: W.torso, fin: FIN.cloth }); };
  for (const f of [0, PI]) for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 1.060 - i * .092, x = (f ? -e : e); dia(f + e * .52, y, .040, half(x, -1)); if (i < 3) dia(f + e * .52, y - .046, .012, G); }
}
// black hair, parted on one side and drawn back into a bun; two loose strands at the temples
function hair(S) {
  const { s, sp } = S, c = S.hairC, hi = mix(c, hex(0x6a6a8a), .14), at = -.30, st = (az, v) => .5 + .5 * Math.cos((az - at) * 13 + v * 1.2), fr = S.hatOn ? .46 : az => lerp(.62, .33, smooth(0, .75, Math.abs(az - at)));
  K.hairShell(S, K.HL(fr, -.04, -.52), (d, az, v) => (.026 + .016 * Math.max(0, d[1]) + .012 * smooth(.9, .3, v) + .004 * st(az, v)) * (1 - .62 * Math.exp(-(((az - at) / .09) ** 2)) * smooth(.12, .4, v)), { n: 42, m: 14, col: (d, az, v) => mix(shadeOf(c, .3), hi, st(az, v) * smooth(.05, .5, v) * .85) });
  const y = S.hatOn ? 1.44 : 1.600, z = S.hatOn ? -.285 : -.292; s.blob([0, y, z], [.110, .098, .088], { n: 20, m: 13, w: W.head, fin: FIN.hair, def: d => 1 + .055 * Math.sin(Math.atan2(d[1], d[0]) * 2 + Math.hypot(d[0], d[1]) * 8), col: d => mix(shadeOf(c, .2), mix(hi, hex(0x8a86a0), .10), .5 + .5 * Math.sin(Math.atan2(d[1], d[0]) * 2 + Math.hypot(d[0], d[1]) * 8)) }); s.hoop(K.ring([0, y, z + .030], [.108, .096], [0, 0, 1], q2(s, 16)), .017, { n: 6, c: S.acc, fin: FIN.cloth, w: W.head });
  if (s.q < 2) { const g = hex(S.P.gold); s.tube([[-.200, y + .085, z - .010], [.200, y - .085, z - .010]], .0125, { n: 6, c: g, fin: GOLD, w: W.head }); s.blob([-.208, y + .089, z - .010], [.026, .020, .026], { n: 9, m: 6, c: S.c.glowC, fin: [.4, .2, 0, 0], w: W.head }); }
}
const q2 = (s, n) => s.q ? Math.round(n * .6) : n;
// the beak: a golden mask over the nose with a rolled edge, tied round the head with a leather strap (real meters)
function beak(S) {
  const { s } = S, H = S.F, P = S.P, L = H.L, y0 = CHIN + .0985 * L, hb = .0300 * L, g = hex(P.beak), deep = mix(shadeOf(g, .45), hex(0xb8501a), .35), sp0 = s.sp; s.sp = null;
  const base = (th, o = 0) => { const sn = Math.sin(th), x = Math.cos(th) * (.0300 + o) * (1 - .44 * Math.max(0, sn)), y = y0 + sn * (hb + o); return [x, y, H.at(x, y)[2] + .0015 + o * .4]; }, zb = H.at(0, y0 + hb * .8)[2], LEN = .102;
  const Tt = s.q === 0 ? [0, .10, .24, .40, .56, .72, .86, .95, 1] : s.q === 1 ? [0, .2, .5, .8, 1] : [0, .5, 1];
  s.loft(Tt.map(t => ({ p: [0, y0 - (t === 1 ? .034 : 0), zb + LEN * t], a: .03, b: .03, v: [0, 1, 0], t })), { n: 18, min: 7, cap1: 1, w: W.head, fin: GOLD,
    warp: (p, th, i, r) => { const t = r.t, b = base(th), k = Math.pow(1 - Math.pow(t, 1.9), .78) * (1 - .06 * Math.sin(t * PI)) + .02, sn = Math.sin(th), yc = y0 - .004 * t - .030 * Math.pow(t, 2.4), g1 = Math.pow(Math.min(1, t / .20), .6); p[0] = b[0] * k * (1 - .10 * g1); p[1] = yc + (b[1] - y0) * k * lerp(1, .92, g1) + .004 * Math.sin(t * PI) * Math.max(0, sn); p[2] = lerp(b[2], zb - .004 + LEN * t, g1) + LEN * t * (1 - g1) - .006 * t * Math.max(0, -sn); },
    col: (th, i, r) => { const t = r.t == null ? 1 : r.t, sn = Math.sin(th); return mix(mix(g, lightOf(g, .45), .55 * Math.pow(Math.max(0, sn), 3)), deep, clamp(.60 * smooth(.62, 1, t) + .40 * smooth(-.15, -.6, sn), 0, 1)); } });
  const n = q2(s, 20); s.hoop(Array.from({ length: n }, (_, i) => base(i / n * TAU, .0012)), .0034, { n: 6, c: mix(g, deep, .55), fin: GOLD, w: W.head });
  if (s.q === 0) for (const e of [-1, 1]) { s.blob([e * .0145, y0 + .0065, zb + .030], [.0022, .0024, .0055], { n: 7, m: 5, rot: [0, e * .22, 0], c: [.10, .035, .015], fin: FIN.ink, w: W.head }); s.tube([.08, .3, .5, .66, .78].map(t => { const k = Math.pow(1 - Math.pow(t, 1.9), .78) * .94; return [e * .0296 * k * .94, y0 - .0060 - .030 * Math.pow(t, 2.4) - .006 * (1 - t), zb + LEN * t + .0008]; }), t => .0011 * (1.2 - .6 * t), { n: 5, c: mix(deep, [.10, .03, .02], .55), fin: FIN.ink, w: W.head }); }
  // the strap: over the cheeks, behind the ears, across the hair
  const st = hex(P.glow < .5 ? 0x3c3a3e : 0x6a2c1c), hr = S.hatOn ? .004 : .0145, SA = (a, v, o = 0) => { const l = Math.abs(a > PI ? TAU - a : a), p = H.surf(a > PI ? a - TAU : a, lerp(.0905, .112, smooth(.7, 2.4, l)) + v), f = .0036 + hr * smooth(1.2, 1.9, l) + o; return [p[0] + Math.sin(a) * f, p[1], p[2] + Math.cos(a) * f]; };
  s.cloth((u, v) => SA(lerp(.33, TAU - .33, u), (.5 - v) * .0115), 28, 1, { th: .0022, minu: 14, c: st, fin: FIN.leather, w: W.head, center: [0, 1.6, 0] });
  if (s.q === 0) for (const e of [1, -1]) { const p = SA(e > 0 ? .37 : TAU - .37, 0, .0012); s.blob(p, [.0062, .0062, .0030], { n: 9, m: 5, rot: [0, e * .5, 0], c: g, fin: GOLD, w: W.head }); }
  s.sp = sp0;
}
// the headdress: a golden band from ear to ear with a ridge along the parting; the feathers of the crest stand in it
const RIDGE = t => { const ph = lerp(.72, -.95, t); return [0, Math.cos(ph), Math.sin(ph)]; };
function diadem(S) {
  const { s } = S, g = hex(S.P.gold), H = S.H, P = (d, o) => add3(H.P(d), sc(H.N(d), o)), A = [-1.42, -1.1, -.72, -.36, 0, .36, .72, 1.1, 1.42], band = a => { const d = norm([Math.sin(a), Math.cos(a), .20]); return P(d, .046); };
  s.tube(A.map(band), t => [.014, .026 + .014 * Math.exp(-(((t - .5) / .16) ** 2))], { n: 8, up: [0, 0, 1], cf: t => mix(g, lightOf(g, .3), .5 + .5 * Math.sin(t * 40)), fin: GOLD, w: W.head }); if (s.q === 2) return;
  s.tube([0, .2, .4, .6, .8, 1].map(t => P(RIDGE(t), .044)), t => [.030 * (1 - .35 * Math.abs(t * 2 - 1)), .018], { n: 8, up: [1, 0, 0], c: mix(hex(0x7a1a24), g, S.P.rows || S.P.glow < .5 ? .5 : .1), fin: FIN.leather, w: W.head });
  s.blob(P(RIDGE(-.04), .040), [.034, .044, .020], { n: 14, m: 9, rot: [-.55, 0, 0], c: g, fin: GOLD, w: W.head }); s.blob(P(RIDGE(-.04), .056), [.020, .028, .013], { n: 11, m: 7, rot: [-.55, 0, 0], c: S.c.glowC, fin: [.55, .15, 0, 0], w: W.head });
  for (const e of [-1, 1]) { s.blob(P(norm([e, -.02, .16]), .044), [.016, .036, .036], { n: 12, m: 7, c: g, fin: GOLD, w: W.head }); s.blob(P(norm([e, -.02, .16]), .056), [.010, .019, .019], { n: 9, m: 6, c: S.acc, fin: FIN.gloss, w: W.head }); }
}
function jester(S) { const s = S.s, a = S.c.hat, b = S.c.coat, g = hex(0xffd36b); K.crown(S, [[1.53, .240, .248], [1.60, .246, .252], [1.67, .222, .226], [1.72, .16, .165]], { n: 26, round: .4, col: th => Math.sin(th * 2) > 0 ? a : b }); s.hoop(K.hoopH(1.545, .242, .250), [.012, .024], { n: 7, c: g, fin: FIN.metal, w: W.head }); [[1, 0, a], [-1, 0, b], [0, -1, a]].forEach(([x, z, c]) => { const p = [[x * .12, 1.66, z * .12], [x * .22, 1.80, z * .22], [x * .36, 1.80, z * .36], [x * .43, 1.66, z * .43]]; s.tube(p, t => .095 * (1 - t) + .018, { n: 11, c, fin: FIN.cloth, w: W.head }); s.blob(p[3], [.034, .034, .034], { n: 10, m: 7, c: g, fin: FIN.metal, w: W.head }); }); }
// what goes over the shirt
function coats(S, w) {
  const { s, sp } = S, c = S.c.coat, a = S.acc, q = s.q, onF = (x, y, o) => { const t = S.tp(y); return [x, y, t[2] + t[1] * Math.sqrt(Math.max(.05, 1 - (x / t[0]) ** 2)) + o]; };
  if (w.coat === 'dvest') { // a double-breasted waistcoat with bronze buttons
    const fin = w.lame ? [.02, .34, .45, .1] : FIN.cloth, trim = w.lame ? hex(0xfff0b8) : a, off = y => .017 + .010 * smooth(.79, .70, y); K.torso(S, .70, 1.138, { n: 26, c, fin, off, col: (th, i, r, p) => mix(c, shadeOf(c, .3), .5 * smooth(.2, 1, Math.abs(Math.cos(th)))) }); K.edge(S, .706, .026, .012, trim, fin); K.edge(S, 1.144, .016, .012, trim, fin); if (q === 2) return; armholes(S, trim, fin);
    s.tube([1.13, 1.06, .98, .90, .82, .71].map((y, i) => onF(.060 - i * .004, y, .0215 + (i > 4 ? .008 : 0))), .0048, { n: 5, c: trim, fin, w: W.torso }); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const p = onF(e * (.042 - i * .002) - .002, 1.055 - i * .062, .021); s.blob(p, [.0125, .0098, .006], { n: 9, m: 5, c: hex(w.lame ? 0xfff2c0 : 0xd08a3e), fin: FIN.metal, w: W.torso, rot: [0, e * .3, 0] }); } S.coatOff = .024; }
  else if (w.coat === 'duster') { K.coat(S, { y0: .34, off: .028, th: .014, gap: v => lerp(.46, .70, v), fl: .20, c, sk: .75, nv: 12, col: (u, v) => v > .94 || u < .03 || u > .97 ? shadeOf(c, .3) : c }); K.collarFlaps(S, shadeOf(c, .12)); S.coatOff = .045; if (q < 2) s.tube(K.strap(S, .085, .88, .034).slice(0, 5), [.018, .005], { n: 6, up: [1, .1, 0], c: hex(0x5a3520), fin: FIN.leather, w: W.torso }); }
  else if (w.coat === 'furvest') { K.coat(S, { y0: .74, off: .030, th: .024, gap: v => lerp(.50, .66, v), c, fin: FIN.fur, nu: 30, nv: 10, bump: (u, v) => { const [r, f] = tier(v, 3); return .09 * f * (1 + .35 * Math.sin(u * 9 * TAU + r * 2.4)); }, col: (u, v) => { const [r, f] = tier(v, 3); return mix(shadeOf(c, .42), lightOf(c, .3), clamp(f * 1.15 + .14 * Math.sin(u * 9 * TAU + r * 2.4), 0, 1)); } }); K.furRing(S, Array.from({ length: q ? 12 : 20 }, (_, i, A) => K.onNeck(S, i / (q ? 12 : 20) * TAU, .098, 1.37, .030)), .030, a, K.wNeck); for (const e of [1, -1]) K.furRing(S, K.ring([e * .172, 1.088, 0], .070, [1, 0, 0], q ? 8 : 13), .024, a, W.arm); S.coatOff = .045; }
  else if (w.coat === 'tabard') { for (const f of [1, -1]) s.cloth((u, v) => { const y = lerp(1.150, .36, v), x = lerp(-1, 1, u) * lerp(.088, .128, v), [A, D, z] = K.drape(S, y, .026, .16); return [x, y, z + f * D * Math.sqrt(Math.max(.1, 1 - (x / A) ** 2))]; }, 10, 12, { th: .010, col: (u, v) => v > .92 || u < .09 || u > .91 ? a : c, w: W.coat(.7), center: [0, .8, 0] }); S.coatOff = .040; if (q < 2) K.bandAround(S, .80, .036, .022, hex(0x7a3a1e), FIN.leather); }
  else if (w.coat === 'robe') { const star = w.starry ? (u, v) => { const x = Math.sin(u * 47) * Math.sin(v * 31 + u * 9); return x > .8 ? hex(0xffe27a) : mix(c, hex(0x3f78f0), .5 + .5 * Math.sin(v * 13 + Math.sin(u * 14) * 2)); } : (u, v) => mix(c, lightOf(c, .5), smooth(.3, 1, Math.sin(u * 60) * Math.sin(v * 40))), fin = w.sequin ? FIN.sequin : FIN.cloth; K.coat(S, { y0: .24, off: .030, th: .012, gap: v => lerp(.24, .36, v), fl: .26, sk: .8, nu: 32, nv: 14, fin, col: (u, v) => v > .94 ? a : star(u, v) }); K.arm(S, .085, .56, { n: 13, off: x => .018 + .020 * smooth(.3, .56, x), droop: x => .05 * smooth(.32, .56, x), fin, col: (th, x) => x > .53 ? a : star(th * .3, x * 2) }); K.bandAround(S, .81, .040, .022, a); S.coatY = .24; S.coatGap = [.24, .36]; S.coatEdge = .042; S.coatHem = .034; S.coatFl = .26; S.coatOff = .045; K.collarFlaps(S, a); }
  else if (w.coat) { S.vestY = .74; K.COATS[w.coat](S); S.coatOff = .040; }
  if (w.sash) { K.bandAround(S, .795, .024, .027, a, w.lame ? [.03, .3, .5, 0] : FIN.cloth); S.coatOff = .036; if (q === 2) return; s.tube([.80, .72, .64, .55].map((y, i) => { const [A, D, z] = K.drape(S, y, .030, .10); return [.075 + i * .006, y, z + D * .90 + .004]; }), t => [.022 + .012 * t, .005], { n: 7, up: [1, 0, 0], cap1: 1, cf: t => t > .9 ? lightOf(a, .2) : mix(a, shadeOf(a, .25), t), w: W.coat(.8) }); s.blob(onF(-.115, .745, .045), [.036, .028, .022], { n: 12, m: 8, rot: [0, -.75, 0], c: hex(0x6e3b22), fin: FIN.leather, w: W.hips }); if (q === 0) { s.blob(onF(-.118, .757, .062), [.028, .012, .010], { n: 9, m: 5, rot: [0, -.75, 0], c: hex(0x4e2616), fin: FIN.leather, w: W.hips }); s.blob(onF(-.120, .748, .070), [.006, .005, .005], { n: 7, m: 4, c: hex(0xffcf5a), fin: FIN.metal, w: W.hips }); } }
}
const armholes = (S, c, fin) => { for (const e of [1, -1]) S.s.hoop(K.ring([e * .150, 1.088, -.002], [.062, .062], [1, 0, -.12 * e], q2(S.s, 16)), .0058, { n: 5, c, fin, w: W.arm }); };
function kerchief(S) { const s = S.s, c = S.acc; s.hoop(Array.from({ length: q2(s, 18) }, (_, i, A) => { const a = i / q2(s, 18) * TAU; return K.onNeck(S, a, .066, 1.432, .016); }), [.013, .019], { n: 8, col: t => mix(c, shadeOf(c, .35), .5 + .5 * Math.sin(t * 50)), w: K.wNeck }); if (s.q < 2) { const w = K.wNeck, f = S.tp.real(1.40), z = f[2] + f[1]; s.sp = null; s.blob([0, 1.426, z + .030], [.015, .014, .012], { n: 9, m: 6, c, w }); for (const e of [-1, 1]) s.tube([[e * .004, 1.424, z + .028], [e * .024, 1.400, z + .046], [e * .036, 1.368, z + .048]], t => [.009 + .010 * t, .004], { n: 6, up: [1, .4, 0], cap1: 1, cf: t => mix(shadeOf(c, .2), lightOf(c, .1), t), w }); s.sp = mapBody; } }
function gorget(S) { const s = S.s, g = S.acc, l = S.sp.bird === 'ember' ? .034 : .026; s.cloth((u, v) => K.onNeck(S, u * TAU, lerp(.064, .118, v), lerp(1.425, 1.315, v), l), 34, 4, { closed: true, th: .005, center: [0, 1.2, 0], fin: GOLD, w: K.wNeck, col: (u, v) => mix(g, shadeOf(g, .5), v > .45 && v < .62 ? .8 : v > .95 ? .4 : 0) }); if (s.q < 2) for (let i = 0; i < 9; i++) { const p = K.onNeck(S, (i - 4) * .30, .124, 1.300, l + .004); s.sp = null; s.blob(p, [.0085, .0125, .007], { n: 8, m: 6, c: i % 2 ? S.c.glowC : hex(0xff5a3a), fin: [.45, .2, .2, 0], w: K.wNeck }); s.sp = mapBody; } }
// the harness that carries the wings: two shoulder straps, a chest band, and a plate with two sockets between the shoulder blades
function harness(S, w) {
  const s = S.s, q = s.q, o = { robe: .042, denim: .040, duster: .044, furvest: .058, dvest: .026, vest: .038, tabard: .034 }[w.coat] || (w.top === 'cuirass' ? .040 : w.top === 'bare' ? .006 : .015), c = hex(S.P.glow < .5 ? 0x3c3a3e : 0x6a3820), g = hex(S.P.gold), t = S.tp(.985), zb = t[2] - t[1] - o;
  for (const e of [-1, 1]) s.tube(K.strap(S, e * .098, .955, o), [.0125, .0042], { n: 6, cap0: 1, cap1: 1, up: [e, .1, 0], c, fin: FIN.leather, w: W.torso }); K.bandAround(S, .955, o, .013, c, FIN.leather); if (q === 2) return;
  s.blob([0, 1.005, zb - .004], [.078, .044, .013], { n: 16, m: 8, c: mix(c, hex(0x3a1a12), .3), fin: FIN.leather, w: W.torso, def: d => 1 + .10 * Math.cos(Math.atan2(d[1], d[0]) * 4) }); s.blob([0, 1.005, zb - .013], [.027, .021, .009], { n: 13, m: 7, c: g, fin: GOLD, w: W.torso });
  for (const e of [-1, 1]) { s.blob([e * .060, 1.052, zb - .004], [.024, .019, .018], { n: 11, m: 7, c: g, fin: GOLD, w: W.torso }); const p = K.strap(S, e * .098, .955, o + .004); if (q === 0) s.blob([p[2][0], p[2][1], p[2][2]], [.017, .011, .005], { n: 9, m: 5, c: g, fin: GOLD, w: W.torso }); }
}

// ================= wings, tail and crest: one mesh, moved in the shader =================
// every vertex knows its feather: where it is rooted when folded (aP0) and open (aP1), and how it turns between the two (aRV, length in w)
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const frame = (y, n) => { const Y = norm(y), X = norm(cross(Y, n)), N = cross(X, Y); return [X, Y, N]; };
const quatOf = F => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...F[0]), V(...F[1]), V(...F[2])));
export function featherGeometry(sp, q) {
  const w = WEAR[sp.bird] || WEAR.phoenix, P = PLUMES[w.plume], s = new Sculpt(q), A = [], rb = P.rows, G = P.glow, NU = q === 0 ? 4 : 2, NT = q === 0 ? 8 : q === 1 ? 5 : 4; s.paint = false;
  const add = (kind, v0, p0, F0, p1, F1, k, ph) => { let r = quatOf(F1).multiply(quatOf(F0).invert()); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const a = 2 * Math.acos(clamp(r.w, -1, 1)), l = Math.hypot(r.x, r.y, r.z) || 1, rv = [r.x / l * a, r.y / l * a, r.z / l * a]; for (let i = v0; i < s.nv; i++) A.push(p0[0], p0[1], p0[2], kind, p1[0], p1[1], p1[2], ph, rv[0], rv[1], rv[2], k); };
  // f: folded {p, d, n}, o: open {p, d, n}, len, wd, k: how much longer when open; col(t); vane: how much it cups; camber: how the tip lifts
  const blade = (kind, wt, f, o, len, wd, k, col, ph, O = {}) => {
    const v0 = s.nv, i0 = s.I.length, F0 = frame(f.d, f.n), F1 = frame(o.d, o.n), pt = O.pt == null ? .16 : O.pt, prof = t => Math.pow(Math.sin(PI * clamp(.13 + .87 * t, 0, 1) ** 1.25), .62) * (1 - pt * t) + (t >= 1 ? .02 : 0), rows = [];
    for (let i = 0; i <= NT; i++) { const t = 1 - Math.pow(1 - i / NT, 1.35), r = []; for (let j = 0; j <= NU; j++) { const u = j / NU * 2 - 1, W2 = wd * prof(t), L = len * t * (1 - .07 * u * u * t), z = (O.camber || .06) * len * t * t - (O.vane || .22) * W2 * u * u + .010 * (1 - Math.abs(u)); const p = [0, 1, 2].map(a => f.p[a] + F0[0][a] * u * W2 + F0[1][a] * L + F0[2][a] * z); let c = col(t); c = mix(c, j === NU / 2 ? lightOf(c, .30) : shadeOf(c, .30), Math.abs(u) > .9 ? .55 : j === NU / 2 ? .5 : 0); if (O.eye && t > .62) c = mix(c, hex(O.eye), smooth(.62, .80, t) * (1 - smooth(.90, 1, t)) * (1 - Math.abs(u) * .8)); const ao = lerp(O.dark == null ? .50 : O.dark, 1, smooth(0, .42, t)); c = mix(shadeOf(c, 1), c, ao); r.push(s.vert(p, c, 1, wt, [clamp(G * (O.glow || .5) * Math.pow(1 - t, 1.1) * (1 - .45 * Math.abs(u)) + .05 * G, 0, 1), .84, P.metal || 0, .35])); } rows.push(r); }
    for (let i = 0; i < NT; i++) for (let j = 0; j < NU; j++) { s.tri(rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]); s.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]); }
    s.finish(v0, i0, { flat: true }); for (let j = 0; j <= NU; j++) for (let a = 0; a < 3; a++) s.N[rows[NT][j] * 3 + a] = s.N[rows[NT - 1][NU >> 1] * 3 + a]; add(kind, v0, f.p, F0, o.p, F1, k, ph);
  };
  const back = W.rigid(B.chest);
  for (const e of [1, -1]) {
    const M = p => [p[0] * e, p[1], p[2]], X = (p, d, n) => ({ p: M(p), d: M(d), n: M(n) });
    // open bones of the wing, left side
    const Sx = [.075, 1.365, -.155], E = [.40, 1.605, -.245], H = [.76, 1.590, -.305], T = [.97, 1.540, -.310], along = t => t < .42 ? sub(add3(Sx, sc(sub(E, Sx), t / .42)), [0, 0, 0]) : t < .8 ? add3(E, sc(sub(H, E), (t - .42) / .38)) : add3(H, sc(sub(T, H), (t - .8) / .2));
    const ang = a => [Math.cos(a), Math.sin(a), -.10], fn = (n, k = 1) => i => n > 1 ? i / (n - 1) : 0;
    const wrap = a => norm([Math.sin(a), .10, -Math.cos(a)]);
    const prim = q === 2 ? 5 : 7, sec = q === 2 ? 4 : 6, cov = q === 2 ? 4 : 7, les = q === 2 ? 0 : 8;
    // folded, a wing is a narrow bundle that leans outward from the shoulder blade: back, waist and legs stay in sight
    const fold = (t, y, z, x0 = .082, x1 = .176) => [lerp(x0, x1, t), y + .030 * Math.sin(t * PI * .8), z + .032 * t * t], dn = (t, a, b, z = -.05) => norm([lerp(a, b, t), -1, z]);
    // primaries: long, dark-tipped, the lowest layer
    for (let i = 0; i < prim; i++) { const t = i / (prim - 1); blade(e, back, X(fold(t, 1.335, -.158 - .002 * i), dn(t, .24, .52), wrap(.10 + .50 * t)), X(along(lerp(.72, 1, t)), norm(ang(lerp(-1.12, .20, t))), [0, .12, -1]), lerp(.44, .51, Math.sin(t * PI)), .048, lerp(1.40, 1.52, t), u => rb ? hued(i, u) : ramp(P.pri, u), .55 + .45 * t, { camber: .07, glow: .55, pt: .30 }); }
    for (let i = 0; i < sec; i++) { const t = i / (sec - 1); blade(e, back, X(fold(t, 1.365, -.172 - .002 * i, .080, .180), dn(t, .22, .50, -.08), wrap(.10 + .55 * t)), X(add3(along(lerp(.16, .74, t)), [0, -.01, -.014]), norm(ang(lerp(-1.72, -1.20, t))), [0, .10, -1]), .345, .050, 1.50, u => rb ? hued(i + 2, u) : ramp(P.sec, u), .25 + .3 * t, { camber: .06, glow: .62, pt: .12 }); }
    for (let i = 0; i < cov; i++) { const t = i / (cov - 1); blade(e, back, X(fold(t, 1.392, -.184 - .0015 * i, .076, .184), dn(t, .18, .50, -.11), wrap(.05 + .65 * t)), X(add3(along(lerp(.10, .96, t)), [0, .006, -.030]), norm(ang(lerp(-1.75, -.42, t))), [0, .12, -1]), .215, .045, 1.47, u => rb ? hued(i + 4, u * .8) : ramp(P.cov, u), .15 + .4 * t, { camber: .05, glow: .45, dark: .62, pt: .05 }); }
    for (let i = 0; i < les; i++) { const t = i / (les - 1); blade(e, back, X(fold(t, 1.412, -.186 - .001 * i, .074, .182), dn(t, .12, .52, -.18), wrap(.05 + .75 * t)), X(add3(along(lerp(.03, .97, t)), [0, .036, -.040]), norm(ang(lerp(-1.75, -.55, t))), [0, .30, -1]), .135, .041, 1.58, u => rb ? hued(i + 5, u * .6) : ramp(P.cov.slice(0, 3), .15 + u * .85), .1 + .35 * t, { camber: .05, glow: .35, dark: .7, pt: 0 }); }
    // the arm of the wing: two rounded lengths that carry the feathers
    if (q < 2) { const arm = (a0, b0, a1, b1, r0, r1, ph) => { const v0 = s.nv, d0 = sub(b0, a0), d1 = sub(b1, a1), l0 = Math.hypot(...d0), l1 = Math.hypot(...d1); const kk = l0 / l1; /* the shader lengthens the arm as it opens: keep it thin */ s.tube([a0, add3(a0, sc(d0, .5)), b0], [r0 * kk, (r0 + r1) * .52 * kk, r1 * kk], { n: 8, cf: t => rb ? hued(6, t * .6) : ramp(P.cov, .15 + .5 * t), fin: [.25 * G, .7, P.metal || 0, .7], w: back, flat: true }); add(e, v0, a0, frame(d0, [0, 0, -1]), a1, frame(d1, [0, 0, -1]), l1 / l0, ph); }; arm(M([.060, 1.355, -.150]), M([.120, 1.425, -.160]), M(add3(Sx, [0, -.01, .03])), M(add3(E, [0, -.012, .022])), .040, .034, .1); arm(M([.120, 1.425, -.160]), M([.182, 1.385, -.138]), M(add3(E, [0, -.012, .022])), M(add3(H, [0, -.012, .022])), .034, .022, .3); }
  }
  // the tail: five long feathers and two ribbons with a bright eye at the end
  const hipW = W.rigid(B.hips), tn = 5; for (let i = 0; i < tn; i++) { const a = i / (tn - 1) * 2 - 1, z = Math.abs(a); blade(2, hipW, { p: [a * .050, 1.005 - .015 * z, -.148 - .010 * (1 - z)], d: norm([a * .30, -1, -.26 + .08 * z]), n: norm([a * .55, .30, -1]) }, { p: [a * .055, 1.005, -.150], d: norm([a * 1.15, -1, -.55 + .1 * z]), n: norm([a * .35, .45, -1]) }, .45 - .08 * z, .062, 1.66, u => rb ? hued(i + 1, u) : ramp(P.tail, u), .5 * z + .2, { camber: .10, glow: .62, pt: .12 }); }
  if (q < 2) for (const e of [1, -1]) blade(2, hipW, { p: [e * .02, 1.015, -.166], d: norm([e * .15, -1, -.40]), n: norm([e * .2, .5, -1]) }, { p: [e * .02, 1.015, -.166], d: norm([e * .42, -1, -.70]), n: norm([e * .1, .6, -1]) }, .54, .030, 2.05, u => rb ? hued(e + 4, u) : ramp(P.tail, u * .8), .9, { camber: .16, glow: .7, pt: -.35, eye: rb ? 0xffffff : 0xffe27a });
  // the crest: tongues of flame that stand in the band and along the ridge of the headdress
  const hw = W.rigid(B.head), H = K.makeHead(sp.f).worn, L = !sp.crest ? [] : [[0, .74, .30, .046], [-.42, .52, .26, .042], [.42, .52, .26, .042], [0, .34, .37, .052], [-.74, .22, .25, .042], [.74, .22, .25, .042], [-.28, .10, .34, .050], [.28, .10, .34, .050], [0, -.10, .35, .052], [-.95, .16, .17, .034], [.95, .16, .17, .034], [0, -.46, .27, .046], [-.34, -.34, .27, .044], [.34, -.34, .27, .044]];
  L.forEach(([ax, az, len, wd], i) => { // ax: how far to the side, az: front to back
    const d = norm([ax, 1.0 - .25 * Math.abs(ax), az]), p = H.map(add3(H.P(d), sc(H.N(d), .016))), dir = norm([ax * .85, 1.25 - .45 * Math.abs(ax), -.50 + az * .55]), nr = norm([ax * .5, .45, -1]);
    if (q === 2 && i % 2) return; blade(3, hw, { p, d: dir, n: nr }, { p, d: norm([ax * .65, dir[1] * .55, dir[2] - .75]), n: norm([ax * .3, .9, -.6]) }, len, wd, 1.06, u => rb ? hued(i, 1 - u) : ramp(P.crest, u), i * .37 % 1, { camber: .30, vane: .55, glow: .30, dark: .8, pt: .55 }); });
  if (sp.crest && q === 0) for (const a of [-1.05, -.7, -.35, 0, .35, .7, 1.05]) { const d = norm([Math.sin(a), Math.cos(a), .10]), p = H.map(add3(H.P(d), sc(H.N(d), .030))); blade(3, hw, { p, d: norm([Math.sin(a), Math.cos(a), -.55]), n: norm([Math.sin(a) * .4, .5, -1]) }, { p, d: norm([Math.sin(a), Math.cos(a) * .7, -1]), n: norm([0, .9, -.6]) }, .115, .032, 1.05, u => rb ? hued(3, u) : ramp(P.cov.slice(0, 3), .1 + u * .9), .3 + a * .2, { camber: .2, glow: .2, dark: .8, pt: .1 }); }
  const n = s.nv, geo = s.geometry(), I = new THREE.InterleavedBuffer(new Float32Array(A), 12); geo.setAttribute('aP0', new THREE.InterleavedBufferAttribute(I, 4, 0)); geo.setAttribute('aP1', new THREE.InterleavedBufferAttribute(I, 4, 4)); geo.setAttribute('aRV', new THREE.InterleavedBufferAttribute(I, 4, 8));
  // the crest is lit at its tips, not its roots
  const fin = geo.attributes.fin; for (let i = 0; i < n; i++) if (A[i * 12 + 3] === 3) fin.setX(i, clamp(.10 + .34 * smooth(.0, .28, geo.attributes.position.getY(i) - 1.76), 0, 1) * G); return geo;
}
export const PIVOT = { wing: [.06, 1.36, -.14], tail: [0, 1.0, -.14] }; // where wings and tail turn, in the rest pose
const v3 = p => p.map(x => x.toFixed(3)).join(', '), DECL = `
attribute vec4 aP0; attribute vec4 aP1; attribute vec4 aRV; uniform vec4 uWing; uniform vec4 uWing2; uniform vec4 uTail; uniform vec4 uCrest; uniform float uCalm; varying float vFl;
vec3 phxRot( vec3 v, vec3 k, float a ) { float c = cos( a ), s = sin( a ); return v * c + cross( k, v ) * s + k * dot( k, v ) * ( 1.0 - c ); }
// uWing: open, flap (tips back +), raise, time. uWing2: size, shown, flutter, pitch. uTail: open, lift, sway, shown. uCrest: laid back, sway, flicker, shown
void phxFeather( inout vec3 p, inout vec3 n ) {
  float kind = aP0.w, ph = aP1.w, t = uWing.w; bool wing = abs( kind ) < 1.5, tail = kind > 1.5 && kind < 2.5;
  float o = wing ? uWing.x : tail ? uTail.x : uCrest.x; if ( wing ) o = clamp( o * 1.3 - ph * 0.3 * ( 1.0 - o ), 0.0, 1.0 );
  vec3 q = p - aP0.xyz; float ang = length( aRV.xyz ); vec3 k = ang > 0.0001 ? aRV.xyz / ang : vec3( 0.0, 1.0, 0.0 ); q = phxRot( q, k, ang * o ) * mix( 1.0, aRV.w, o ); n = phxRot( n, k, ang * o );
  float d = length( q ), fl = wing ? uWing2.z : tail ? uWing2.z * 0.8 : uCrest.z; q += vec3( 0.0, kind > 2.5 ? 0.45 : 0.15, -1.0 ) * sin( t * ( kind > 2.5 ? 7.0 : 5.0 ) + ph * 11.0 + d * 5.0 ) * d * d * fl; if ( kind > 2.5 ) q += vec3( 1.0, 0.0, 0.0 ) * sin( t * 9.0 + ph * 23.0 ) * d * d * fl * 0.7;
  p = mix( aP0.xyz, aP1.xyz, o ) + q; vFl = 0.88 + uCalm * ( 0.12 * sin( t * 2.3 + ph * 17.0 ) + 0.06 * sin( t * 6.2 + ph * 31.0 ) );
  if ( wing ) { vec3 S = vec3( ${v3(PIVOT.wing)} ) * vec3( kind, 1.0, 1.0 ); vec3 r = p - S; float reach = smoothstep( 0.0, 1.5, abs( r.x ) );
    float a = kind * uWing.y * ( 0.65 + 0.85 * reach ), b = kind * uWing.z; r = phxRot( r, vec3( 0.0, 1.0, 0.0 ), a ); n = phxRot( n, vec3( 0.0, 1.0, 0.0 ), a ); r = phxRot( r, vec3( 0.0, 0.0, 1.0 ), b ); n = phxRot( n, vec3( 0.0, 0.0, 1.0 ), b ); r = phxRot( r, vec3( 1.0, 0.0, 0.0 ), uWing2.w ); n = phxRot( n, vec3( 1.0, 0.0, 0.0 ), uWing2.w ); p = S + r * uWing2.x * uWing2.y; }
  else if ( tail ) { vec3 S = vec3( ${v3(PIVOT.tail)} ); vec3 r = p - S; r = phxRot( r, vec3( 1.0, 0.0, 0.0 ), uTail.y ); n = phxRot( n, vec3( 1.0, 0.0, 0.0 ), uTail.y ); float y = uTail.z * ( 0.6 + d ); r = phxRot( r, vec3( 0.0, 0.0, 1.0 ), y ); n = phxRot( n, vec3( 0.0, 0.0, 1.0 ), y ); p = S + r * uTail.w; }
  else { p.x += uCrest.y * d * 0.5; p = mix( aP0.xyz, p, uCrest.w ); }
}`;
const spare = []; // the feather materials of a Phoenix who has changed clothes, with their programs, ready for the next one
function featherMaterials() {
  if (spare.length) return spare.pop();
  const u = { uWing: { value: new THREE.Vector4(0, 0, 0, 0) }, uWing2: { value: new THREE.Vector4(1, 1, .02, 0) }, uTail: { value: new THREE.Vector4(0, 0, 0, 1) }, uCrest: { value: new THREE.Vector4(0, 0, .12, 1) }, uCalm: { value: 1 } };
  const patch = depth => sh => { Object.assign(sh.uniforms, u); let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DECL); if (!depth) v = v.replace('#include <beginnormal_vertex>', 'vec3 phP = position; vec3 objectNormal = vec3( normal ); phxFeather( phP, objectNormal );').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = phP;'); else v = v.replace('#include <begin_vertex>', 'vec3 phP = position; vec3 phN = vec3( 0.0, 0.0, 1.0 ); phxFeather( phP, phN ); vec3 transformed = phP;'); sh.vertexShader = v; };
  const m = PEOPLE.makeMaterial('feathers', { vertex: patch(false), glow: 'vFl' }); m.side = THREE.DoubleSide; const obc = m.onBeforeCompile; m.onBeforeCompile = function (sh, r) { obc.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFl;'); };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.userData.fxWrapped = true; d.onBeforeCompile = patch(true); d.customProgramCacheKey = () => 'feathersDepth1'; return { m, d, u };
}

// ================= Phoenix, alive =================
export function make(sp, o = {}) {
  const c = PEOPLE.make(sp, o), L = c.bones, M = featherMaterials(), f = new THREE.SkinnedMesh(new THREE.BufferGeometry(), M.m); c.bird = true; c.main = o.main !== false; c.crest = []; c.emberT = 0; c.flapT = 0; c.tuck = 0;
  f.name = 'Feathers'; f.castShadow = f.receiveShadow = true; f.customDepthMaterial = M.d; f.frustumCulled = false; c.mesh.parent.add(f); f.bind(c.mesh.skeleton, new THREE.Matrix4()); f.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.8); f.visible = false; c.feathers = f; c.fgeo = [null, null, null]; c.fu = M.u;
  // the handles other files already use: wings (turn, size, hide) and its two sides. They draw nothing; tick() reads them
  const w = new THREE.Group(); w.name = 'Wings'; w.position.set(0, .155, -.135); w.rotation.x = -.2; let shown = true; Object.defineProperty(w, 'visible', { get: () => true, set: v => { shown = !!v; } }); const sides = [-1, 1].map(s => { const g = new THREE.Group(); g.userData.s = s; w.add(g); return g; }); w.userData.sides = sides; L[B.chest].add(w); c.wings = w; c.wingSides = null;
  const a = { open: 0, tail: 0, lift: 0, flap: 0, crest: 0, sway: 0, t: (sp.seed || 0) % 10, show: 1, yaw: 0, raise: 0, sw: 0, ruf: 6 }, pos = new THREE.Vector3(), last = new THREE.Vector3(), q0 = new THREE.Quaternion(); let first = true; c.fan = a;
  // st (optional, set by the game as c.st): {air, canopy, speed, armed}. Without it the pose is guessed from the clip that plays
  c.tick = (dt, env = {}) => {
    const lod = Math.max(0, c.lod); if (c.lod >= 0) { if (!c.fgeo[lod]) c.fgeo[lod] = featherGeometry(c.spec, lod); if (f.geometry !== c.fgeo[lod]) f.geometry = c.fgeo[lod]; f.visible = true; if (c.fhold) { c.fhold.dispose(); c.fhold = null; } }
    const st = c.st || {}, cur = c.cur || 'Idle', S = w.scale.x, big = clamp((S - 1) / .3, 0, 1), low = /__low/.test(cur); a.t += dt; c.g.updateWorldMatrix(true, false); pos.setFromMatrixPosition(c.g.matrixWorld); if (first) { last.copy(pos); first = false; }
    let v = st.speed != null ? st.speed : dt > 0 ? pos.distanceTo(last) / dt : 0; if (v > 80) v = 0; a.v = lerp(a.v || 0, v, Math.min(1, dt * 6)); const vy = dt > 0 ? (pos.y - last.y) / dt : 0; last.copy(pos); c.g.getWorldQuaternion(q0); const yaw = Math.atan2(2 * (q0.w * q0.y + q0.x * q0.z), 1 - 2 * (q0.y * q0.y + q0.x * q0.x)); let dy = yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw = yaw; const turn = clamp(dt > 0 ? dy / dt : 0, -6, 6);
    const base = cur.replace(/__.*/, ''), run = /Run/.test(base), walk = /Walk/.test(base), jump = /^Jump_(Idle|Full|Start)/.test(base), dance = /Cheer|Dance/.test(base), sit = /Sit|Ride/.test(base), lie = /Lie|Death/.test(base), air = st.air || big > .05, arm = st.armed != null ? st.armed : low;
    a.ruf -= dt; if (a.ruf < -.9) a.ruf = 6 + (Math.sin(a.t * 3.7) * .5 + .5) * 8; const ruffle = a.ruf < 0 && !air ? Math.sin(-a.ruf / .9 * PI) : 0;
    let open = air ? 1 : st.canopy ? .12 : jump ? .78 : dance ? .46 + .16 * Math.sin(a.t * 6) : run ? .20 : walk ? .06 : lie ? .30 : 0; if (arm && !air) open = Math.min(open, .02); open = Math.max(open, big, ruffle * .22); if (c.pin && c.pin.open != null) open = c.pin.open;
    const k = r => Math.min(1, dt * r); a.open += (open - a.open) * k(open > a.open ? 9 : 5); a.tuck = lerp(a.tuck || 0, arm && !air ? 1 : 0, k(7));
    // the game beats the wings by turning them round x (rest: -.2); in the air without that, they beat on their own
    const beat = (w.rotation.x + .2) * 1.7, own = Math.abs(beat) > .02 ? 0 : air ? Math.sin(a.t * 9) * .5 : jump ? Math.sin(a.t * 13) * .4 : dance ? .18 * Math.sin(a.t * 6 + 1) : run ? .10 * Math.sin(a.t * 9.4) : .025 * Math.sin(a.t * 1.7); a.flap += (((c.pin && c.pin.flap != null) ? c.pin.flap : beat + own) - a.flap) * k(18);
    a.pitch = lerp(a.pitch || 0, sit ? (/Floor/.test(base) ? .42 : .22) : 0, k(6)); a.raise += ((dance ? .16 : 0) + (jump ? .20 : 0) + ruffle * .10 + sides[1].rotation.z - a.raise) * k(8);
    a.tail += (clamp((air ? 1 : jump ? .8 : dance ? .7 : run ? .35 : walk ? .12 : 0) + ruffle * .4, 0, 1) - a.tail) * k(6); a.lift += ((sit ? 1.2 : lie ? 0 : air ? .10 : run ? .32 : walk ? .08 : dance ? .22 : 0) + clamp(-vy * .02, -.2, .2) - a.lift) * k(6);
    a.sw += ((-turn * .10 + (walk || run ? .07 * Math.sin(a.t * (run ? 9.4 : 5)) : .035 * Math.sin(a.t * 1.3)) + (dance ? .22 * Math.sin(a.t * 6) : 0)) - a.sw) * k(8); a.crest += (clamp(a.v / 14, 0, .85) - a.crest) * k(5); a.show += ((shown ? 1 : 0) - a.show) * k(10);
    const U = c.fu; U.uCalm.value = SAFE.amount(1); U.uWing.value.set(a.open, a.flap + a.open * .12 - a.tuck * .05, a.raise, a.t); U.uWing2.value.set(lerp(1, 1.16, big) * (1 - a.tuck * .16), a.show < .02 ? 0 : a.show, .05 + .10 * a.open + clamp(a.v * .012, 0, .12), a.pitch); U.uTail.value.set(a.tail, a.lift, a.sw, 1); U.uCrest.value.set(a.crest, a.sw * 1.6, .20 + clamp(a.v * .02, 0, .25), 1);
  };
  c.free = () => { for (const g of c.fgeo) if (g) g.dispose(); if (c.fhold) c.fhold.dispose(); c.fhold = null; if (spare.length < 2) spare.push(M); else { M.m.dispose(); M.d.dispose(); } f.geometry = new THREE.BufferGeometry(); };
  // the wings of the Phoenix this one replaces, until these are ready (with PEOPLE.inherit)
  c.takeOver = was => { PEOPLE.inherit(c, was); const w = was.feathers && was.feathers.geometry; if (!w || !was.feathers.visible) return; was.fgeo = was.fgeo.map(x => x === w ? null : x); if (was.fhold === w) was.fhold = null; c.fhold = w; f.geometry = w; f.visible = true; if (was.fan) Object.assign(a, was.fan); };
  c.pose = p => { if (p.open != null || p.flap != null) c.pin = { open: p.open, flap: p.flap }; if (p.fly) { w.scale.setScalar(1.35); c.g.rotation.x = p.fly === true ? .5 : p.fly; c.g.rotation.order = 'YXZ'; } if (p.st) c.st = p.st; };
  return c;
}
PEOPLE.setBird(birdBuild);
