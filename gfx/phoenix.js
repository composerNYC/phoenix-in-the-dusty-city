// gfx/phoenix.js — Phoenix: a bird-person of ember and sunset, built on the same skeleton and with the same tools as everyone else.
//   Two draws: the body (one skinned mesh, clothes included) and the feathers (wings, tail, crest) whose folding, flapping and
//   flutter happen in the vertex shader, so any number of feathers costs one draw. Reads best from behind: crest, wings, tail.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { Sculpt, TAU, clamp, lerp, smooth, gauss, hex, mix, mul, shadeOf, lightOf, FIN, J, HEAD, EYE, B, W, sub, add3, sc, norm, cross, dot } from './peoplekit.js?v=1';
import * as PEOPLE from './people.js?v=1';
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

// ================= the wardrobe: clothes over feathers =================
// anything not named here stays plumage. c: colors by role, as in people.js
const WEAR = {
  phoenix: { plume: 'fire', crest: 1, bot: 'rolled', coat: 'vest', neck: 'scarf', glow: 'belt', v: 0, c: { bot: 0x4a1f5c, coat: 0x6b3420, acc: 0x18a8a0, scarf2: 0x7ff0dc, glow: 0xffd23f } },
  knight: { plume: 'fire', top: 'cuirass', bot: 'greaves', hat: 'helmet', glow: 'bands', c: { top: 0xdfe8f2, bot: 0xc4d0de, hat: 0xeef3f8, acc: 0xff4a3a, glow: 0x46f1ff, coat: 0xdfe8f2 } },
  barb: { plume: 'fire', bot: 'rolled', coat: 'furvest', hat: 'horns', crest: 1, glow: 'belt', c: { bot: 0x8a2a6a, coat: 0xff8cc6, acc: 0xffd0ea, hat: 0xfff0dc, glow: 0xff4fa8 } },
  wander: { plume: 'fire', bot: 'rolled', coat: 'poncho', hat: 'wide', neck: 'dustmask', glow: 'bands', c: { top: 0xf2e4c8, bot: 0x7a5a3a, coat: 0xd9b88a, acc: 0xb5552e, hat: 0xd2b080, glow: 0xb4ff39 } },
  disco: { plume: 'fire', coat: 'robe', hat: 'wizard', glow: 'coat', v: 0, c: { top: 0xb9a0ff, coat: 0x7a48e0, acc: 0xe8ecff, hat: 0x7a48e0, glow: 0xc89bff }, sequin: 1 },
  gold: { plume: 'gold', crest: 1, bot: 'rolled', neck: 'collar', glow: 'both', c: { bot: 0xb8860b, acc: 0xffe9a0, glow: 0xffd23f, coat: 0xffcf5a } },
  starry: { plume: 'fire', coat: 'robe', hat: 'wizard', glow: 'coat', starry: 1, c: { top: 0x2a5bd7, coat: 0x20409a, acc: 0xffd23f, hat: 0x1d3a8a, glow: 0xffd23f } },
  harlequin: { plume: 'fire', top: 'diamonds', bot: 'diamonds', hat: 'jester', neck: 'pleats', glow: 'bands', c: { top: 0xff8cc6, bot: 0x46c8e0, coat: 0x46c8e0, acc: 0xfff0f6, hat: 0xff6ab0, glow: 0xff4fa8 } },
  greysuit: { plume: 'grey', top: 'suit', bot: 'pants', hat: 'greycap', neck: 'tie', c: { top: 0x9a9994, bot: 0x82817c, coat: 0x74736f, acc: 0x5c5a56, hat: 0x74736f, glow: 0xc9c7bd } },
  ember: { plume: 'ember', crest: 1, bot: 'rolled', coat: 'tabard', neck: 'collar', glow: 'belt', c: { bot: 0xd9b88a, coat: 0xfff4dc, acc: 0xff8a1f, glow: 0xff6b35 } },
  rainbow: { plume: 'rainbow', crest: 1, bot: 'rolled', coat: 'vest', glow: 'both', v: 0, c: { bot: 0xfff6ea, coat: 0xffffff, acc: 0xffd23f, glow: 0xb4ff39 } },
  wing: { plume: 'fire', top: 'long', bot: 'pants', coat: 'denim', hat: 'cap', neck: 'scarf', glow: 'belt', c: { top: 0xff8cc6, bot: 0x2b5f70, coat: 0x2ec4b6, acc: 0xfff4e0, scarf2: 0xff8cc6, hat: 0xffd23f, glow: 0xff4fa8, pack: 0xffd23f } },
};
// which outfit is this? makeCharacter may pass o.id; without it the colors tell
const LOOKS = { 0xff8a4a: 'phoenix', 0xeef3f8: 'knight', 0xe6d2b0: 'wander', 0xd8d8ff: 'disco', 0xffd36b: 'gold', 0x2a5bd7: 'starry', 0x9a9994: 'greysuit', 0xfff2c0: 'ember', 0xff4fa8: 'rainbow' };
const idOf = o => WEAR[o.id] ? o.id : o.body === 0xff8cc6 ? { barbarian: 'barb', hooded: 'harlequin', knight: 'wing' }[o.kind] || 'phoenix' : LOOKS[o.body] || 'phoenix';
export const OUTFIT_IDS = Object.keys(WEAR);
// the whole bird in a few words: {bird:'gold'} rebuilds the same Phoenix on any machine
export function spec(id, o = {}) {
  id = WEAR[id] ? id : idOf(o); const w = WEAR[id];
  return { bird: id, seed: 7, type: 'bird', size: 1.12, v: w.v || 0, skin: PLUMES[w.plume].gold, hair: { s: 'bald', c: 0x5a1e4a }, crest: w.crest ? 1 : 0, hat: w.hat || 0, c: Object.assign({ top: 0xff8a4a, coat: 0x6b3420, bot: 0x4a1f5c, acc: 0xffd23f, hat: 0xffc94a, glow: 0xffd23f, shoe: 0x4a2c22 }, w.c), glow: w.glow || 0, f: { wide: .99, tall: .98, jaw: .10, cheek: .012, chin: .002, blush: 0, ear: 1, eye: 1.32, iris: 0xffa51e, lid: .84, lash: 1.15, brow: 1.35, browT: .25, shadow: 0 } };
}
K.TYPES.bird = { hip: 1.0, waist: .90, belly: 0, chest: 1.12, sh: 1.03, limb: .98, head: 1, w: 1, h: 1 };

// ================= the body =================
const VMAX = (a, b) => a > b ? a : b;
function birdBuild(sp, q) {
  const w = WEAR[sp.bird] || WEAR.phoenix, P = PLUMES[w.plume], S = PEOPLE.context(sp, q), s = S.s, rb = P.rows; S.P = P; S.hatOn = !!sp.hat && sp.hat !== 'horns'; S.sleeve = !!w.top || w.coat === 'robe' || w.coat === 'denim';
  const G = P.glow, plume = [.16 * G, .8, P.metal || 0, .45], soft = [.10 * G, .85, P.metal ? .2 : 0, .4], gold = [.10 * G, .42, .25, .2]; S.plume = plume;
  const tier = (v, n) => { const x = v * n + 1e-6, r = Math.floor(x); return [r, x - r]; };
  // feathers painted on a round shape: scalloped rows, dark where the next row covers them
  const scal = (L, n, m, k0 = 0) => (th, v) => { const [r0] = tier(v, n), sh = Math.abs(Math.sin(th * m / 2 + (r0 % 2) * PI / 2)), [r, f] = tier(clamp(v - (1 - sh) * .32 / n, 0, 1), n), c = rb ? hued(r + k0, .35) : ramp(L, (r + .3) / n); return mix(shadeOf(c, .62), lightOf(c, .22), smooth(-.1, .95, f)); };
  const blades = (list, o) => { for (const [p, d, len, wd, c0, c1, up] of list) { const e = add3(p, sc(d, len * .55)), t = add3(add3(p, sc(d, len)), o.curl || [0, 0, 0]); s.tube(q === 2 ? [p, t] : [p, e, t], u => [wd * (u < .5 ? .62 + .8 * u : 2.04 * (1 - u) + .06), wd * .26 * (1.2 - u)], { n: 6, up: up || [0, 0, 1], cap0: 0, cap1: 1, cf: u => mix(hex(c0), hex(c1), u), fin: o.fin || plume, w: o.w }); } };
  const st = [
    () => head(S, w), () => { const f = P.head; if (!S.hatOn) return; const v0 = s.nv; if (sp.hat === 'jester') jester(S); else { if (w.starry) S.starry = p => (Math.sin(p[0] * 60 + p[1] * 31) * Math.sin(p[1] * 47 - p[2] * 53) > .72 ? hex(0xffe27a) : mix(S.c.hat, hex(0x3a6ae0), .5 + .5 * Math.sin(p[1] * 30 + p[0] * 20))); K.HATS[sp.hat](S); } },
    () => { if (sp.hat === 'horns') K.HATS.horns(S);
      // the ruff: two rings of feathers round the neck
      if (w.neck === 'tie' || w.neck === 'scarf' || w.neck === 'pleats') return; const c = P.chest, n = q === 0 ? 15 : q === 1 ? 9 : 6, L = []; for (let k = 0; k < (q === 2 ? 1 : 2); k++) for (let i = 0; i < n; i++) { const a = (i + k * .5) / n * TAU, x = Math.sin(a), z = Math.cos(a), f = z * .5 + .5; if (w.coat === 'robe' && z < -.4) continue; L.push([[x * .062, 1.195 - k * .02, z * .060 + .004], norm([x * (1 - k * .25), -.62 - k * .75 - .25 * f, z * (.8 - k * .2)]), .115 + .03 * f + k * .035, .040, rb ? HUES[(i + k) % 7] : k ? c[1] : c[0], rb ? HUES[(i + k + 1) % 7] : k ? c[2] : c[1], [z, 0, -x]]); } blades(L, { fin: soft, w: W.torso }); },
    () => { // trunk
      const c = P.chest, cl = scal(c, 7, 9), body = () => { const lo0 = w.bot === 'rolled' ? .70 : .56; K.torso(S, lo0, 1.20, { n: 30, cap0: 1, fin: soft, off: y => .006 + .012 * tier(1 - (y - .56) / .64, 7)[1], col: (th, i, r, p) => { const v = 1 - (p[1] - .56) / .64, k = cl(th, clamp(v, 0, .999)); return Math.sin(th) < -.1 ? mix(k, rb ? k : hex(c[3]), .55 * smooth(-.1, -.6, Math.sin(th))) : k; } }); };
      if (w.top === 'suit' || w.top === 'long') { S.pat = null; K.TOPS[w.top](S); return; }
      if (w.top === 'cuirass') { const m = FIN.chrome, a = S.c.top; K.torso(S, .70, 1.13, { n: 28, c: a, fin: m, off: y => .030 + .014 * Math.exp(-(((y - .98) / .07) ** 2)) + .012 * smooth(.76, .70, y), cap1: 0 }); K.torso(S, .56, .74, { c: shadeOf(a, .5), fin: m, cap0: 1, off: .012 }); K.bandAround(S, .80, .034, .014, hex(0xffcf5a), FIN.metal); K.bandAround(S, 1.10, .034, .012, hex(0xffcf5a), FIN.metal); if (q < 2) { const t = S.tp(.98); s.blob([0, .985, t[2] + t[1] + .038], [.042, .050, .016], { n: 14, m: 8, c: S.c.glowC, fin: [.9, .3, 0, 0], w: W.torso }); } for (const e of [-1, 1]) for (let i = 0; i < 3; i++) s.blob([e * (.175 + i * .048), 1.115 - i * .012, 0], [.052, .058 - i * .006, .082 - i * .008], { n: 14, m: 9, c: a, fin: m, w: W.arm, rot: [0, 0, e * -.35] }); return; }
      if (w.top === 'diamonds') { S.pat = diamonds(S.c.top, S.c.coat, hex(0xfff0f6)); K.TOPS.long(S); return; }
      body(); },
    () => { // hips and legs
      const c = P.chest, thigh = lo => { const cl = scal([c[2], c[3], c[3]], 4, 6, 4); K.leg(S, lo, .68, { n: 16, fin: soft, cap1: 2, off: y => { const [, f] = tier(1 - (y - lo) / (.68 - lo), 4); return .010 + .034 * smooth(lo - .02, lo + .16, y) + .010 * f; }, col: (th, y) => cl(th, clamp(1 - (y - lo) / (.68 - lo), 0, .999)) }); const L = [], n = q === 0 ? 8 : 5; if (q < 2) for (const e of [1, -1]) { const [x, z] = K.legX(lo, e); for (let i = 0; i < n; i++) { const a = i / n * TAU; L.push([[x + Math.cos(a) * .052, lo + .045, z + Math.sin(a) * .052], norm([Math.cos(a) * .35, -1, Math.sin(a) * .35]), .105, .038, rb ? HUES[(i + 3) % 7] : c[3], rb ? HUES[(i + 4) % 7] : P.pri[3], [-Math.sin(a), 0, Math.cos(a)]]); } } blades(L, { fin: soft, w: W.leg }); };
      if (w.bot === 'rolled') { const b = S.c.bot; K.pants(S, .40, { c: b, hip: .030, off: y => .018 + .022 * Math.sin(clamp((y - .38) / .3, 0, 1) * PI) ** .8, hemc: S.acc, mod: (th, i) => 1 + .03 * Math.sin(th * 4 + i) }); if (q < 2) for (const e of [1, -1]) { const [x, z] = K.legX(.405, e); s.hoop(K.ring([x, .405, z], .088, [0, 1, 0], 14), [.018, .026], { n: 7, c: mix(b, S.acc, .25), fin: FIN.cloth, w: K.oneSide(W.leg, e) }); } }
      else if (w.bot === 'pants') K.BOTTOMS.pants(S);
      else if (w.bot === 'diamonds') { S.pat = diamonds(S.c.coat, S.c.top, hex(0xfff0f6)); K.pants(S, .30, { c: S.c.bot, off: y => .012 + .012 * smooth(.40, .30, y), col: (th, y) => S.pat(th, y) }); }
      else if (w.bot === 'greaves') { thigh(.44); for (const e of [1, -1]) { const [x, z] = K.legX(.365, e); s.blob([x, .372, z + .036], [.060, .068, .048], { n: 13, m: 9, c: S.c.bot, fin: FIN.chrome, w: K.oneSide(W.leg, e) }); } K.leg(S, .20, .345, { c: S.c.bot, fin: FIN.chrome, cap1: 0, off: y => .010 + .014 * smooth(.28, .345, y) }); }
      else { K.torso(S, .56, .72, { c: hex(c[3]), fin: soft, cap0: 1, off: .010 }); thigh(.40); }
      if (w.bot !== 'pants') { const g = S.skin; K.leg(S, .085, .46, { fin: gold, cap1: 0, off: y => -.012 - .004 * Math.sin(y * 170), col: (th, y) => mix(shadeOf(g, .35 + .2 * Math.sin(y * 170)), lightOf(g, .1), smooth(-.5, .9, Math.sin(th))) }); } },
    () => { // arms and hands
      const c = P.cov; if (!w.top || w.top === 'cuirass') { const n = 6, cl = scal(c.slice(1).concat(c[3]), n, 6); K.arm(S, .11, .47, { n: 15, fin: soft, off: x => .004 + .018 * Math.sin(clamp((x - .08) / .42, 0, 1) * PI) + .009 * tier((x - .11) / .36, n)[1], col: (th, x) => cl(th, clamp((x - .11) / .36, 0, .999)) }); const L = [], m = q === 0 ? 7 : 5; if (q < 2) for (const e of [1, -1]) for (let i = 0; i < m; i++) { const a = i / m * TAU; L.push([[e * .43, 1.088 + Math.sin(a) * .040, Math.cos(a) * .040], norm([e, Math.sin(a) * .32, Math.cos(a) * .32]), .115, .030, rb ? HUES[i % 7] : c[2], rb ? HUES[(i + 1) % 7] : c[3], [0, Math.cos(a), -Math.sin(a)]]); } blades(L, { fin: soft, w: W.arm }); K.arm(S, .42, .605, { c: S.skin, fin: gold, off: -.001, cap0: 0 }); }
      K.hands(S, S.skin, gold); feet(S, w); },
    () => { // clothes
      if (w.top === 'cuirass' || !w.coat) return; const c = S.c.coat;
      if (w.coat === 'furvest') { S.sp = Object.assign({}, sp, { v: 1 }); K.coat(S, { y0: .74, off: .040, th: .03, gap: v => lerp(.40, .62, v), c, fin: FIN.fur, nu: 32, nv: 11, bump: (u, v) => { const [r, f] = tier(v, 3); return .10 * f * (1 + .35 * Math.sin(u * 9 * TAU + r * 2.4)); }, col: (u, v) => { const [r, f] = tier(v, 3); return mix(shadeOf(c, .42), lightOf(c, .3), clamp(f * 1.15 + .14 * Math.sin(u * 9 * TAU + r * 2.4), 0, 1)); } }); K.furRing(S, K.ring([0, 1.105, -.005], [.112, .132], [0, 1, .2], q ? 12 : 20), .044, S.acc, W.torso); for (const e of [1, -1]) K.furRing(S, K.ring([e * .165, 1.09, 0], .080, [1, 0, 0], q ? 8 : 13), .030, S.acc, W.arm); S.coatOff = .045; return; }
      if (w.coat === 'tabard') { S.coatY = .34; for (const f of [1, -1]) s.cloth((u, v) => { const y = lerp(1.10, .36, v), x = lerp(-1, 1, u) * lerp(.105, .135, v), [A, D, z] = K.drape(S, y, .030, .16); return [x, y, z + f * D * Math.sqrt(Math.max(.1, 1 - (x / A) ** 2))]; }, 10, 12, { th: .012, col: (u, v) => v > .92 || u < .09 || u > .91 ? S.acc : c, w: W.coat(.7), center: [0, .8, 0] }); return; }
      if (w.coat === 'robe') { const a = S.acc, star = w.starry ? (u, v) => { const x = Math.sin(u * 47) * Math.sin(v * 31 + u * 9); return x > .8 ? hex(0xffe27a) : mix(c, hex(0x3f78f0), .5 + .5 * Math.sin(v * 13 + Math.sin(u * 14) * 2)); } : (u, v) => mix(c, lightOf(c, .5), smooth(.3, 1, Math.sin(u * 60) * Math.sin(v * 40))); K.coat(S, { y0: .30, off: .032, th: .014, gap: v => lerp(.24, .40, v), fl: .26, sk: .8, nu: 36, nv: 16, fin: w.sequin ? FIN.sequin : FIN.cloth, col: (u, v) => v > .94 ? a : star(u, v) }); K.arm(S, .115, .52, { n: 14, off: x => .020 + .018 * smooth(.3, .52, x), droop: x => .05 * smooth(.32, .52, x), fin: w.sequin ? FIN.sequin : FIN.cloth, col: (th, x) => x > .49 ? a : star(th * .3, x * 2) }); K.bandAround(S, .81, .042, .024, a); S.coatY = .30; S.coatGap = [.24, .40]; S.coatEdge = .046; S.coatHem = .036; S.coatFl = .26; return; }
      { const v0 = s.nv; S.vestY = .775; K.COATS[w.coat](S); if (w.coat === 'poncho') for (let i = v0; i < s.nv; i++) { const z = s.P[i * 3 + 2]; if (z < -.085) s.P[i * 3 + 2] = -.085 + (z + .085) * .18; } } /* flat at the back, under the folded wings */ if (w.coat === 'vest') S.coatOff = .04; },
    () => { const a = S.acc; if (w.neck === 'collar') { S.s.hoop(K.ring([0, 1.10, .012], [.150, .150], [0, 1, -.22], q ? 14 : 24), [.012, .034], { n: 8, c: S.acc, fin: FIN.metal, w: W.torso }); if (q < 2) for (let i = 0; i < 7; i++) { const x = (i - 3) * .042, t = S.tp(1.03); s.blob([x, 1.045 - .010 * Math.cos((i - 3) * .5), t[2] + Math.sqrt(Math.max(.2, 1 - (x / t[0]) ** 2)) * t[1] + .034], [.014, .024, .010], { n: 8, m: 6, c: i % 2 ? S.c.glowC : hex(0xff5a3a), fin: [.5, .2, .2, 0], w: W.torso }); } }
      else if (w.neck === 'pleats') { const c = hex(0xfffaf4); s.cloth((u, v) => { const A = u * TAU, z = Math.sin(A * 13); return [Math.sin(A) * lerp(.075, .225, v), 1.165 - .02 * v + .026 * z * v, .01 + Math.cos(A) * lerp(.07, .205, v)]; }, 70, 3, { closed: true, th: .010, center: [0, .6, 0], col: (u, v) => mix(v > .8 ? S.c.top : c, shadeOf(c, .5), .5 - .5 * Math.sin(u * TAU * 13)), w: W.torso, minu: 26 }); }
      else if (w.neck) K.NECKS[w.neck](S); K.glowWire(S); }];
  return { s, st };
}
const diamonds = (a, b, c) => (th, y) => { const u = th * 5 / PI, v = y * 13, p = Math.abs(((u + v) % 2 + 2) % 2 - 1), r = Math.abs(((u - v) % 2 + 2) % 2 - 1); return mix(mix(a, b, smooth(.42, .58, p) * (1 - smooth(.42, .58, r)) + smooth(.42, .58, r) * (1 - smooth(.42, .58, p))), c, 0); };
function jester(S) { const s = S.s, a = S.c.hat, b = S.c.coat, g = hex(0xffd36b); K.crown(S, [[1.53, .240, .248], [1.60, .246, .252], [1.67, .222, .226], [1.72, .16, .165]], { n: 26, round: .4, col: th => Math.sin(th * 2) > 0 ? a : b }); s.hoop(K.hoopH(1.545, .242, .250), [.012, .024], { n: 7, c: g, fin: FIN.metal, w: W.head }); [[1, 0, a], [-1, 0, b], [0, -1, a]].forEach(([x, z, c]) => { const p = [[x * .12, 1.66, z * .12], [x * .22, 1.80, z * .22], [x * .36, 1.80, z * .36], [x * .43, 1.66, z * .43]]; s.tube(p, t => .095 * (1 - t) + .018, { n: 11, c, fin: FIN.cloth, w: W.head }); s.blob(p[3], [.034, .034, .034], { n: 10, m: 7, c: g, fin: FIN.metal, w: W.head }); }); }
// golden bird feet: three toes forward, one back, dark claws
function feet(S, w) {
  const s = S.s, q = s.q, g = S.skin, fin = FIN.leather, cl = hex(0x3a1830); if (w.bot === 'pants') { S.c.shoe = hex(0x4a3a3a); if (w.plume === 'grey') { K.SHOES.boot(S); return; } }
  for (const e of [1, -1]) { const wf = K.oneSide(W.foot, e), x = e * .1; s.blob([x, .072, -.012], [.050, .058, .056], { n: 12, m: 8, c: g, fin, w: wf }); /* the ankle: a round joint, so the leg never pinches when the foot bends */ for (const [y, r] of [[.181, .043], [.150, .040]]) s.blob([x, y, y > .16 ? -.022 : -.018], [r, r * 1.05, r], { n: 11, m: 7, c: g, fin, w: wf });
    for (const [dx, len, r] of [[0, .235, .031], [.062, .200, .028], [-.056, .195, .027]]) { const X = x + e * dx, a = [x + e * dx * .25, .062, .010], m = [x + e * dx * .75, .058, len * .52], t = [X, .026, len - .02]; s.tube(q === 2 ? [a, t] : [a, m, [lerp(m[0], t[0], .6), .046, len * .78], t], u => r * (1 - .28 * u) * (1 + (q ? 0 : .10 * Math.sin(u * 17))), { n: 8, cf: u => mix(shadeOf(g, .12), g, u), fin, w: wf }); if (q < 2) s.tube([[X, .034, len - .025], [X, .030, len + .020], [X, .008, len + .046]], u => .019 * (1 - u) + .003, { n: 6, c: cl, fin: FIN.gloss, w: wf }); }
    if (q < 2) { s.tube([[x, .058, -.035], [x, .034, -.095], [x, .016, -.125]], u => .023 * (1 - .5 * u), { n: 7, c: g, fin, w: wf }); s.tube([[x, .020, -.12], [x, .006, -.155]], [.013, .003], { n: 5, c: cl, fin: FIN.gloss, w: wf }); } }
}
// a falcon's face: cream mask, dark tear stripes, amber eyes, a short hooked beak that opens with the mouth bone
function head(S, w) {
  const { s, sp } = S, F = sp.f, P = S.P, H = S.H = K.makeHead(F), q = s.q, rb = P.rows, C = P.head, plum = hex(w.plume === 'grey' ? 0x3a3842 : 0x4a1838), G = P.glow; s.w = W.head;
  const n = s.seg(44, 12), m = s.seg(30, 9), v0 = s.nv, i0 = s.I.length, id = [], face = d => smooth(.12, .50, d[2] - .55 * Math.max(0, d[1] - .28) - .25 * Math.max(0, Math.abs(d[0]) - .55) + .10 * Math.max(0, -d[1]));
  for (let i = 0; i <= m; i++) { const r = []; for (let j = 0; j < n; j++) { const d = K.dirOf(j / n * TAU, i / m * PI), k = face(d), a = Math.atan2(d[0], d[2]), row = .5 + .5 * Math.sin(d[1] * 24 + 1.6 * Math.abs(Math.sin(a * 6))), back = mix(hex(C[1]), rb ? hued(Math.round((d[1] + 1) * 3), .4) : hex(C[2]), smooth(.45, -.35, d[2] - .3 * d[1])), c = mix(mix(shadeOf(back, .13), lightOf(back, .05), row), hex(C[0]), k); const p = H.P(d), o = .006 * (1 - k) * (.6 + .6 * row); r.push(s.vert([p[0] * (1 + o * 3), p[1] + d[1] * o, p[2] + d[2] * o], c, lerp(.66, 1, smooth(-1, -.6, d[1])), W.head, [(.10 + .08 * (1 - k)) * G, .7, P.metal ? .15 : 0, .7])); } id.push(r); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; s.tri(id[i][j], id[i][k], id[i + 1][k]); s.tri(id[i][j], id[i + 1][k], id[i + 1][j]); } s.finish(v0, i0);
  // falcon stripes: from under the eye down the cheek, and a dark mask line round it
  if (q < 2) for (const e of [-1, 1]) { s.tube([[.050, 1.452], [.098, 1.418], [.120, 1.376], [.114, 1.330], [.094, 1.300]].map(([x, y]) => H.at(e * x, y, -.0015)), t => [.030 * Math.sin((.22 + t * .74) * PI) + .002, .0075], { n: 7, up: [1, 0, 0], c: plum, fin: FIN.hair, w: W.head }); s.tube([[.148, 1.478], [.172, 1.484], [.190, 1.498]].map(([x, y]) => H.at(e * x, y, .001)), t => [.014 * (1 - t) + .002, .006], { n: 6, up: [0, 1, 0], c: plum, fin: FIN.hair, w: W.head }); }
  const sk = S.skin; S.skin = mix(hex(C[1]), hex(C[0]), .25); S.browC = plum; S.hairC = plum; K.buildEyes(S); K.buildBrows(S); S.skin = sk;
  // the beak
  const g = hex(P.beak), tip = mix(g, hex(0xd9541e), .7), wm = W.rigid(B.mouth), up = [1, 0, 0], bf = [.10 * G, .30, .05, 0];
  if (q < 2) s.blob([0, 1.386, H.at(0, 1.386)[2] - .004], [.046, .018, .034], { n: 10, m: 6, c: [.09, .015, .02], fin: FIN.ink, w: W.head });
  s.tube([[0, 1.412, .188], [0, 1.418, .245], [0, 1.412, .290], [0, 1.393, .324], [0, 1.366, .340], [0, 1.345, .337]], [[.066, .034], [.056, .036], [.043, .032], [.029, .025], [.016, .016], [.005, .005]], { n: 13, up, cols: [g, g, g, mix(g, tip, .4), tip, tip], fin: bf, w: W.head });
  s.tube([[0, 1.368, .185], [0, 1.366, .240], [0, 1.366, .286], [0, 1.370, .306]], [[.056, .020], [.044, .019], [.026, .013], [.008, .006]], { n: 10, up, c: mix(g, tip, .55), fin: bf, w: wm });
  if (q === 0) for (const e of [-1, 1]) { s.blob([e * .026, 1.430, .276], [.006, .004, .009], { n: 7, m: 5, c: [.10, .03, .02], fin: FIN.ink, w: W.head }); s.tube([[e * .030, 1.386, .300], [e * .052, 1.390, .258], [e * .072, 1.402, .222], [e * .082, 1.416, .204]], t => .0048 * (1.1 - .6 * t), { n: 5, c: mix(tip, [.1, .02, .03], .5), fin: FIN.ink, w: W.head }); }
  // cheek tufts and ears: feathers that sweep back
  if (q < 2) for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { if (q && i % 2) continue; const y = 1.475 - i * .046, p = H.at(e * (.196 - i * .013), y, -.016), d = norm([e * (.62 - i * .05), .05 - i * .28, -.85]), len = .165 - i * .014, c = rb ? HUES[(i + 1) % 7] : C[1]; s.tube([p, add3(p, sc(d, len * .3)), add3(p, sc(d, len * .65)), add3(add3(p, sc(d, len)), [0, .018, 0])], t => [.047 * Math.sin((.22 + t * .77) * PI) + .001, .011], { n: 7, up: [0, 1, .1], cap0: 0, cf: t => mix(mix(hex(c), hex(C[0]), .5 * (1 - t)), rb ? hex(HUES[(i + 2) % 7]) : hex(C[2]), smooth(.2, 1, t)), fin: S.plume, w: W.head }); }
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
    const Sx = [.075, 1.075, -.140], E = [.40, 1.315, -.235], H = [.76, 1.300, -.300], T = [.97, 1.250, -.305], along = t => t < .42 ? sub(add3(Sx, sc(sub(E, Sx), t / .42)), [0, 0, 0]) : t < .8 ? add3(E, sc(sub(H, E), (t - .42) / .38)) : add3(H, sc(sub(T, H), (t - .8) / .2));
    const ang = a => [Math.cos(a), Math.sin(a), -.10], fn = (n, k = 1) => i => n > 1 ? i / (n - 1) : 0;
    const wrap = a => norm([Math.sin(a), .10, -Math.cos(a)]);
    const prim = q === 2 ? 5 : 7, sec = q === 2 ? 4 : 6, cov = q === 2 ? 4 : 7, les = q === 2 ? 0 : 8;
    // primaries: long, dark-tipped, the lowest layer
    for (let i = 0; i < prim; i++) { const t = i / (prim - 1); blade(e, back, X([.055 + .165 * t, .985 - .02 * t, -.150 + .055 * t * t - .003 * i], norm([-.03 + .27 * t, -1, -.05 + .02 * t]), wrap(.15 + .75 * t)), X(along(lerp(.72, 1, t)), norm(ang(lerp(-1.12, .20, t))), [0, .12, -1]), lerp(.60, .66, Math.sin(t * PI)) + .02 * t, .066, lerp(1.02, 1.12, t), u => rb ? hued(i, u) : ramp(P.pri, u), .55 + .45 * t, { camber: .07, glow: .55, pt: .30 }); }
    for (let i = 0; i < sec; i++) { const t = i / (sec - 1); blade(e, back, X([.045 + .175 * t, 1.055 - .02 * t, -.172 + .065 * t * t - .003 * i], norm([-.02 + .24 * t, -1, -.10 + .03 * t]), wrap(.10 + .85 * t)), X(add3(along(lerp(.16, .74, t)), [0, -.01, -.014]), norm(ang(lerp(-1.72, -1.20, t))), [0, .10, -1]), .46, .072, 1.12, u => rb ? hued(i + 2, u) : ramp(P.sec, u), .25 + .3 * t, { camber: .06, glow: .62, pt: .12 }); }
    for (let i = 0; i < cov; i++) { const t = i / (cov - 1); blade(e, back, X([.040 + .185 * t, 1.115 - .03 * t, -.186 + .075 * t * t - .002 * i], norm([-.02 + .26 * t, -1, -.13 + .04 * t]), wrap(.05 + .95 * t)), X(add3(along(lerp(.10, .96, t)), [0, .006, -.030]), norm(ang(lerp(-1.75, -.42, t))), [0, .12, -1]), .285, .064, 1.10, u => rb ? hued(i + 4, u * .8) : ramp(P.cov, u), .15 + .4 * t, { camber: .05, glow: .45, dark: .62, pt: .05 }); }
    for (let i = 0; i < les; i++) { const t = i / (les - 1); blade(e, back, X([.038 + .175 * t, 1.150 - .035 * t, -.184 + .09 * t * t - .002 * i], norm([-.01 + .30 * t, -1, -.20 + .06 * t]), wrap(.05 + 1.0 * t)), X(add3(along(lerp(.03, .97, t)), [0, .036, -.040]), norm(ang(lerp(-1.75, -.55, t))), [0, .30, -1]), .175, .060, 1.18, u => rb ? hued(i + 5, u * .6) : ramp(P.cov.slice(0, 3), .15 + u * .85), .1 + .35 * t, { camber: .05, glow: .35, dark: .7, pt: 0 }); }
    // the arm of the wing: two rounded lengths that carry the feathers
    if (q < 2) { const arm = (a0, b0, a1, b1, r0, r1, ph) => { const v0 = s.nv, d0 = sub(b0, a0), d1 = sub(b1, a1), l0 = Math.hypot(...d0), l1 = Math.hypot(...d1); const kk = l0 / l1; /* the shader lengthens the arm as it opens: keep it thin */ s.tube([a0, add3(a0, sc(d0, .5)), b0], [r0 * kk, (r0 + r1) * .52 * kk, r1 * kk], { n: 8, cf: t => rb ? hued(6, t * .6) : ramp(P.cov, .15 + .5 * t), fin: [.25 * G, .7, P.metal || 0, .7], w: back, flat: true }); add(e, v0, a0, frame(d0, [0, 0, -1]), a1, frame(d1, [0, 0, -1]), l1 / l0, ph); }; arm(M([.070, 1.085, -.125]), M([.160, 1.150, -.108]), M(add3(Sx, [0, -.01, .03])), M(add3(E, [0, -.012, .022])), .040, .034, .1); arm(M([.160, 1.150, -.108]), M([.235, 1.055, -.070]), M(add3(E, [0, -.012, .022])), M(add3(H, [0, -.012, .022])), .034, .022, .3); }
  }
  // the tail: five long feathers and two ribbons with a bright eye at the end
  const hipW = W.rigid(B.hips), tn = 5; for (let i = 0; i < tn; i++) { const a = i / (tn - 1) * 2 - 1, z = Math.abs(a); blade(2, hipW, { p: [a * .055, .735 - .02 * z, -.128 - .010 * (1 - z)], d: norm([a * .46, -1, -.36 + .10 * z]), n: norm([a * .55, .30, -1]) }, { p: [a * .060, .735, -.130], d: norm([a * 1.15, -1, -.55 + .1 * z]), n: norm([a * .35, .45, -1]) }, .60 - .07 * z, .092, 1.28, u => rb ? hued(i + 1, u) : ramp(P.tail, u), .5 * z + .2, { camber: .10, glow: .62, pt: .12 }); }
  if (q < 2) for (const e of [1, -1]) blade(2, hipW, { p: [e * .02, .75, -.150], d: norm([e * .17, -1, -.52]), n: norm([e * .2, .5, -1]) }, { p: [e * .02, .75, -.150], d: norm([e * .42, -1, -.70]), n: norm([e * .1, .6, -1]) }, .66, .040, 1.70, u => rb ? hued(e + 4, u) : ramp(P.tail, u * .8), .9, { camber: .16, glow: .7, pt: -.35, eye: rb ? 0xffffff : 0xffe27a });
  // the crest: tongues of flame from the brow to the nape
  const hw = W.rigid(B.head), H = K.makeHead(sp.f), full = sp.crest && (!sp.hat || sp.hat === 'horns');
  const L = full ? [[0, .74, .40, .46, .068], [-.36, .62, .30, .40, .060], [.36, .62, .30, .40, .060], [0, .30, .26, .56, .078], [-.58, .20, .12, .40, .060], [.58, .20, .12, .40, .060], [0, -.18, .02, .52, .078], [-.42, -.30, -.10, .42, .062], [.42, -.30, -.10, .42, .062], [0, -.62, -.30, .42, .066]] : [];
  L.forEach(([ax, az, lift, len, wd], i) => { // ax: how far to the side, az: front to back; lift: how upright it starts
    const d = norm([ax * .62, full ? .95 - Math.abs(az) * .18 : .15, az]), p = H.P(d), root = add3(p, sc(H.N(d), -.02)), dir = norm([ax * 1.05, full ? 1.25 : -.35, -.62 + az * .35 + (full ? 0 : -.3)]), nr = norm([ax * .5, .45, -1]);
    const f = { p: root, d: dir, n: nr }, back2 = { p: root, d: norm([ax * .8, dir[1] * .55, dir[2] - .75]), n: norm([ax * .3, .9, -.6]) };
    if (q === 2 && i % 2) return; blade(3, hw, f, back2, len, wd, 1.06, u => rb ? hued(i, 1 - u) : ramp(P.crest, u), i * .37 % 1, { camber: .30, vane: .55, glow: .30, dark: .8, pt: .55 }); });
  // the mane: feathers lying down the back of the head to the shoulders
  for (const [row, y, m, len, wd] of [[0, -.46, 5, .27, .066], [0, .10, 5, .27, .070], [1, .42, 4, .25, .072], [2, .70, 3, .24, .072]]) for (let i = 0; i < m; i++) { if (sp.hat && sp.hat !== 'horns' && row) continue; const a = m > 1 ? (i / (m - 1) * 2 - 1) * [1.12, .85, .5][row] : 0, k0 = Math.sqrt(1 - y * y), d = [Math.sin(a) * k0, y, -Math.cos(a) * k0], N = H.N(d), p = add3(H.P(d), sc(N, .004 + row * .010)), dn = norm(sub([Math.sin(a) * .25, -1, -.30], sc(N, dot([Math.sin(a) * .25, -1, -.30], N) * .75)));
    blade(3, hw, { p, d: dn, n: N }, { p, d: norm([dn[0] * 1.2, dn[1] * .5, dn[2] - .9]), n: N }, len, wd, 1.05, u => rb ? hued(i + row * 2, u * .9) : ramp([P.head[2], P.head[2], P.cov[2], P.cov[3]], .1 + u * .9), .3 + .1 * i, { camber: .10, vane: .30, glow: .25, dark: .75, pt: .15 }); }
  const n = s.nv, geo = s.geometry(), I = new THREE.InterleavedBuffer(new Float32Array(A), 12); geo.setAttribute('aP0', new THREE.InterleavedBufferAttribute(I, 4, 0)); geo.setAttribute('aP1', new THREE.InterleavedBufferAttribute(I, 4, 4)); geo.setAttribute('aRV', new THREE.InterleavedBufferAttribute(I, 4, 8));
  // the crest is lit at its tips, not its roots
  const fin = geo.attributes.fin; for (let i = 0; i < n; i++) if (A[i * 12 + 3] === 3 && A[i * 12 + 1] > 1.6) fin.setX(i, clamp(.10 + .34 * smooth(.0, .45, geo.attributes.position.getY(i) - 1.62), 0, 1) * G); return geo;
}
const DECL = `
attribute vec4 aP0; attribute vec4 aP1; attribute vec4 aRV; uniform vec4 uWing; uniform vec4 uWing2; uniform vec4 uTail; uniform vec4 uCrest; varying float vFl;
vec3 phxRot( vec3 v, vec3 k, float a ) { float c = cos( a ), s = sin( a ); return v * c + cross( k, v ) * s + k * dot( k, v ) * ( 1.0 - c ); }
// uWing: open, flap (tips back +), raise, time. uWing2: size, shown, flutter, pitch. uTail: open, lift, sway, shown. uCrest: laid back, sway, flicker, shown
void phxFeather( inout vec3 p, inout vec3 n ) {
  float kind = aP0.w, ph = aP1.w, t = uWing.w; bool wing = abs( kind ) < 1.5, tail = kind > 1.5 && kind < 2.5;
  float o = wing ? uWing.x : tail ? uTail.x : uCrest.x; if ( wing ) o = clamp( o * 1.3 - ph * 0.3 * ( 1.0 - o ), 0.0, 1.0 );
  vec3 q = p - aP0.xyz; float ang = length( aRV.xyz ); vec3 k = ang > 0.0001 ? aRV.xyz / ang : vec3( 0.0, 1.0, 0.0 ); q = phxRot( q, k, ang * o ) * mix( 1.0, aRV.w, o ); n = phxRot( n, k, ang * o );
  float d = length( q ), fl = wing ? uWing2.z : tail ? uWing2.z * 0.8 : uCrest.z; q += vec3( 0.0, kind > 2.5 ? 0.45 : 0.15, -1.0 ) * sin( t * ( kind > 2.5 ? 7.0 : 5.0 ) + ph * 11.0 + d * 5.0 ) * d * d * fl; if ( kind > 2.5 ) q += vec3( 1.0, 0.0, 0.0 ) * sin( t * 9.0 + ph * 23.0 ) * d * d * fl * 0.7;
  p = mix( aP0.xyz, aP1.xyz, o ) + q; vFl = 0.88 + 0.12 * sin( t * 2.3 + ph * 17.0 ) + 0.06 * sin( t * 7.1 + ph * 31.0 );
  if ( wing ) { vec3 S = vec3( kind * 0.06, 1.07, -0.12 ); vec3 r = p - S; float reach = smoothstep( 0.0, 1.5, abs( r.x ) );
    float a = kind * uWing.y * ( 0.65 + 0.85 * reach ), b = kind * uWing.z; r = phxRot( r, vec3( 0.0, 1.0, 0.0 ), a ); n = phxRot( n, vec3( 0.0, 1.0, 0.0 ), a ); r = phxRot( r, vec3( 0.0, 0.0, 1.0 ), b ); n = phxRot( n, vec3( 0.0, 0.0, 1.0 ), b ); r = phxRot( r, vec3( 1.0, 0.0, 0.0 ), uWing2.w ); n = phxRot( n, vec3( 1.0, 0.0, 0.0 ), uWing2.w ); p = S + r * uWing2.x * uWing2.y; }
  else if ( tail ) { vec3 S = vec3( 0.0, 0.74, -0.12 ); vec3 r = p - S; r = phxRot( r, vec3( 1.0, 0.0, 0.0 ), uTail.y ); n = phxRot( n, vec3( 1.0, 0.0, 0.0 ), uTail.y ); float y = uTail.z * ( 0.6 + d ); r = phxRot( r, vec3( 0.0, 0.0, 1.0 ), y ); n = phxRot( n, vec3( 0.0, 0.0, 1.0 ), y ); p = S + r * uTail.w; }
  else { p.x += uCrest.y * d * 0.5; p = mix( aP0.xyz, p, uCrest.w ); }
}`;
function featherMaterials() {
  const u = { uWing: { value: new THREE.Vector4(0, 0, 0, 0) }, uWing2: { value: new THREE.Vector4(1, 1, .02, 0) }, uTail: { value: new THREE.Vector4(0, 0, 0, 1) }, uCrest: { value: new THREE.Vector4(0, 0, .12, 1) } };
  const patch = depth => sh => { Object.assign(sh.uniforms, u); let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DECL); if (!depth) v = v.replace('#include <beginnormal_vertex>', 'vec3 phP = position; vec3 objectNormal = vec3( normal ); phxFeather( phP, objectNormal );').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = phP;'); else v = v.replace('#include <begin_vertex>', 'vec3 phP = position; vec3 phN = vec3( 0.0, 0.0, 1.0 ); phxFeather( phP, phN ); vec3 transformed = phP;'); sh.vertexShader = v; };
  const m = PEOPLE.makeMaterial('feathers', { vertex: patch(false), glow: 'vFl' }); m.side = THREE.DoubleSide; const obc = m.onBeforeCompile; m.onBeforeCompile = function (sh, r) { obc.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFl;'); };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.userData.fxWrapped = true; d.onBeforeCompile = patch(true); d.customProgramCacheKey = () => 'feathersDepth1'; return { m, d, u };
}

// ================= Phoenix, alive =================
export function make(sp, o = {}) {
  const c = PEOPLE.make(sp, o), L = c.bones, M = featherMaterials(), f = new THREE.SkinnedMesh(new THREE.BufferGeometry(), M.m); c.bird = true; c.main = o.main !== false; c.crest = []; c.emberT = 0; c.flapT = 0; c.tuck = 0;
  f.name = 'Feathers'; f.castShadow = f.receiveShadow = true; f.customDepthMaterial = M.d; f.frustumCulled = false; c.mesh.parent.add(f); f.bind(c.mesh.skeleton, new THREE.Matrix4()); f.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.8); f.visible = false; c.feathers = f; c.fgeo = [null, null, null]; c.fu = M.u;
  // the handles other files already use: wings (turn, size, hide) and its two sides. They draw nothing; tick() reads them
  const w = new THREE.Group(); w.name = 'Wings'; w.position.set(0, .16, -.12); w.rotation.x = -.2; let shown = true; Object.defineProperty(w, 'visible', { get: () => true, set: v => { shown = !!v; } }); const sides = [-1, 1].map(s => { const g = new THREE.Group(); g.userData.s = s; w.add(g); return g; }); w.userData.sides = sides; L[B.chest].add(w); c.wings = w; c.wingSides = null;
  const a = { open: 0, tail: 0, lift: 0, flap: 0, crest: 0, sway: 0, t: (sp.seed || 0) % 10, show: 1, yaw: 0, raise: 0, sw: 0, ruf: 6 }, pos = new THREE.Vector3(), last = new THREE.Vector3(), q0 = new THREE.Quaternion(); let first = true; c.fan = a;
  // st (optional, set by the game as c.st): {air, canopy, speed, armed}. Without it the pose is guessed from the clip that plays
  c.tick = (dt, env = {}) => {
    const lod = Math.max(0, c.lod); if (c.lod >= 0) { if (!c.fgeo[lod]) c.fgeo[lod] = featherGeometry(c.spec, lod); if (f.geometry !== c.fgeo[lod]) f.geometry = c.fgeo[lod]; f.visible = true; }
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
    const U = c.fu, n = env.night || 0; U.uWing.value.set(a.open, a.flap + a.open * .12 - a.tuck * .05, a.raise, a.t); U.uWing2.value.set(lerp(1, 1.16, big) * (1 - a.tuck * .16), a.show < .02 ? 0 : a.show, .05 + .10 * a.open + clamp(a.v * .012, 0, .12), a.pitch); U.uTail.value.set(a.tail, a.lift, a.sw, 1); U.uCrest.value.set(a.crest, a.sw * 1.6, .20 + clamp(a.v * .02, 0, .25), 1);
  };
  c.free = () => { for (const g of c.fgeo) if (g) g.dispose(); M.m.dispose(); M.d.dispose(); f.geometry = new THREE.BufferGeometry(); };
  c.pose = p => { if (p.open != null || p.flap != null) c.pin = { open: p.open, flap: p.flap }; if (p.fly) { w.scale.setScalar(1.35); c.g.rotation.x = p.fly === true ? .5 : p.fly; c.g.rotation.order = 'YXZ'; } if (p.st) c.st = p.st; };
  return c;
}
PEOPLE.setBird(birdBuild);
