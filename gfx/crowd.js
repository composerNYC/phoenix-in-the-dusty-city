// gfx/crowd.js — the 1,500 walkers as the same figures as the main characters: KayKit's rogue, barbarian, knight, mage and hooded
// rogue, with the tints, skin tones, belts and masks makeCharacter() in game.js gives them. game.js decides who goes where and does
// what (cX, cZ, cH, cMode ...); this file only draws them. ?look=old and ?people=new keep the crowd of boxes and balls;
// ?crowd=old shows that crowd in today's light, to compare.
//   shapes   assets/crowd.json (made by test/gfx/crowd/crowdbake.mjs): each kind at three levels, colours in the corners, no texture.
//   motion   every pose of every move is a row of bone matrices in one small texture, and the card bends the figure from two rows at a
//            time: this moment and the next, or, for a quarter of a second after a change of move, the old pose and the new one. So
//            a walker moves like a main character and costs the processor three numbers a frame instead of a skeleton.
//   levels   in the last part of each level's range the corners slide onto the next simpler shape. At the switch both are the same.
//   people   one row per person in a second texture: tints, what they wear, how their head is built. Nothing is copied when they
//            move from one level's list to another's: a list entry is a place, two rows, a mix and the person's number.
//   shadows  the simplest level draws them for everyone near (its list goes on past the people it draws in the picture).
// Draw calls: at most 5 kinds x 3 levels, odd heads and hats near and far, masks; and 5 for the shadows on High and Ultra.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

let D = null, X = null, meshes = [], body = null, adds = null, masks = null, whoTex = null, uni = null, level = 2, cast = true, LAST = 0;
export let on = false;                     // the new crowd is in the scene
const TAU = Math.PI * 2, KINDS = ['rogue', 'barbarian', 'knight', 'mage', 'hooded'], BLEND = .25;
// where each level ends, in metres at the game's normal lens: Low, Medium, High, Ultra
const RANGE = [[6, 19], [9, 27], [12, 36], [18, 54]], SHADOW = [75, 75, 95, 130], MASK_R = 90;
// everything here that looks random comes from the person's number: the game's own random order must not change
const h01 = (i, k) => { let x = Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(k + 7, 0x85EBCA6B); x = Math.imul(x ^ x >>> 15, 0x2C1B3C6D); x = Math.imul(x ^ x >>> 12, 0x297A2D39); return ((x ^ x >>> 15) >>> 0) / 4294967296; };

const bytes = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export async function load() { if (/[?&]crowd=old\b/.test(location.search)) return; try { const r = await fetch('assets/crowd.json'); if (!r.ok) throw new Error('crowd.json ' + r.status); D = await r.json(); } catch (e) { D = null; console.warn('crowd figures: the old crowd stays', e); } }
export const ready = () => !!D;

// ================================================================ the shader
// Slots (the fourth number of a corner's colour): 0 as painted (a shield), 1 body, 2 cape, 3 hat, 4 arms, 5 head, 6 belt, 7 lantern paper, 8 tinted part of an odd head or hat.
// A person's row: 0-8 the tint of each slot and whether it is worn, 9 the head's middle (y, z), half its width and which odd head or hat, 10 the mask: y, z, width, which.
const VS = `
attribute vec4 aWho; attribute vec4 aCol;
uniform highp sampler2D uPose, uPeople; uniform float uNeon;
#ifdef CROWD_ADD
  attribute float aPick;
#else
  attribute vec4 aBone;
#endif
#ifdef CROWD_MELT
  attribute vec3 aToP; attribute vec4 aToN, aToC; uniform vec2 uMelt;
#endif
#ifdef CROWD_MASK
  varying vec3 vMask;
#endif
varying vec3 vCC; varying vec3 vCG;
void crowdBone( float bone, float w, inout vec4 a, inout vec4 b, inout vec4 c ) {
  int x = int( bone + .5 ) * 3; ivec2 r = ivec2( aWho.xy + .5 ); float m = aWho.z * w, k = ( 1. - aWho.z ) * w;
  a += texelFetch( uPose, ivec2( x, r.x ), 0 ) * k + texelFetch( uPose, ivec2( x, r.y ), 0 ) * m;
  b += texelFetch( uPose, ivec2( x + 1, r.x ), 0 ) * k + texelFetch( uPose, ivec2( x + 1, r.y ), 0 ) * m;
  c += texelFetch( uPose, ivec2( x + 2, r.x ), 0 ) * k + texelFetch( uPose, ivec2( x + 2, r.y ), 0 ) * m;
}
void crowdPose( out vec3 P, out vec3 N ) {
  int id = int( aWho.w + .5 ), slot = int( aCol.w * 255. + .5 ); vec4 tint = texelFetch( uPeople, ivec2( slot, id ), 0 ), a = vec4( 0. ), b = vec4( 0. ), c = vec4( 0. );
  #if defined( CROWD_ADD ) || defined( CROWD_MASK )
    if ( slot == 0 ) tint.a = 1.;   // on a figure slot 0 is the shield, which not everyone carries; here it is only paint
  #endif
  P = position; N = normal; vec3 col = aCol.rgb;
  #ifdef CROWD_MELT
    float m = smoothstep( uMelt.x, uMelt.y, distance( cameraPosition, vec3( instanceMatrix[ 3 ].x, 1., instanceMatrix[ 3 ].z ) ) );
    P = mix( P, aToP, m ); N = mix( N, aToN.xyz, m ); col = mix( col, aToC.rgb, m );
  #endif
  #if defined( CROWD_MASK )
    vec4 h = texelFetch( uPeople, ivec2( 10, id ), 0 ); P = P * h.z + vec3( 0., h.xy ); vMask = vec3( uv, h.w ); crowdBone( CROWD_HEAD, 1., a, b, c );
  #elif defined( CROWD_ADD )
    vec4 h = texelFetch( uPeople, ivec2( 9, id ), 0 ); P = P * h.z + vec3( 0., h.xy ); if ( abs( aPick - h.w ) > .5 ) tint.a = 0.; crowdBone( CROWD_HEAD, 1., a, b, c );
  #else
    float w = aBone.z / 255.; crowdBone( aBone.x, w, a, b, c ); if ( w < .998 ) crowdBone( aBone.y, 1. - w, a, b, c );
    #ifdef CROWD_DEPTH
      if ( slot == 5 ) tint.a = 1.;   // an odd head is not drawn into the shadow; the head under it is
    #endif
  #endif
  P = vec3( dot( a, vec4( P, 1. ) ), dot( b, vec4( P, 1. ) ), dot( c, vec4( P, 1. ) ) ); N = normalize( vec3( dot( a.xyz, N ), dot( b.xyz, N ), dot( c.xyz, N ) ) );
  if ( tint.a < .5 ) P = vec3( 0. );   // not worn: every corner in one place, nothing is drawn
  col = mix( col / 12.92, pow( ( col + .055 ) / 1.055, vec3( 2.4 ) ), step( .04045, col ) );
  // cloth takes its colour from the person, and only the drawing (seams, folds, trims) from the painted costume: a tint over dark brown paint can only be dark brown
  if ( slot >= 1 && slot <= 3 || slot == 8 ) { float l = dot( col, vec3( .30, .55, .15 ) ); col = mix( col * 1.5, vec3( mix( .30, 1.12, smoothstep( .0, .62, pow( l, .55 ) ) ) ), .84 ); }
  vCC = col * tint.rgb; vCG = vec3( 0. ); if ( slot == 6 ) { vCG = tint.rgb * uNeon * 1.35; vCC = tint.rgb * .6; } else if ( slot == 7 ) vCG = vCC * uNeon * .28;
}`;
function patch(depth) {
  return function (sh) {
    if (!depth) X.fxUniforms(sh);
    Object.assign(sh.uniforms, uni, this.userData.u || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS);
    if (depth) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 cwP, cwN; crowdPose( cwP, cwN ); vec3 transformed = cwP;');
    else {
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 cwP, cwN; crowdPose( cwP, cwN ); vec3 objectNormal = cwN;').replace('#include <begin_vertex>', 'vec3 transformed = cwP;');
      const mask = 'CROWD_MASK' in this.defines;   // the masks are cut out and have a material of their own; everyone else's stays whole
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCC; varying vec3 vCG;' + (mask ? 'varying vec3 vMask; uniform sampler2D uMasks;' : ''))
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', mask ? 'float mkI = floor( vMask.z + .5 ); vec4 mk = texture2D( uMasks, vec2( ( vMask.x + mod( mkI, 4. ) ) / 4., ( vMask.y + 1. - floor( mkI / 4. ) ) / 2. ) ); if ( mk.a < .5 ) discard; vec4 diffuseColor = vec4( mk.rgb, opacity );' : 'vec4 diffuseColor = vec4( vCC, opacity );')
        .replace('#include <emissivemap_fragment>', mask ? '#include <emissivemap_fragment>' : '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vCG;');
    }
  };
}
// the main characters' own material settings (loadAssets: roughness .75), so shade, dust, haze and the pools of the night fall on both alike
function material(defs, u, rough = .75) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0, side: THREE.DoubleSide }); m.name = 'crowd'; m.userData.fxWrapped = true; m.userData.u = u; m.defines = Object.assign({}, m.defines, { CROWD_HEAD: D.head.toFixed(1) }, defs);
  m.onBeforeCompile = patch(false); m.customProgramCacheKey = () => 'crowd3' + Object.keys(defs).join(); return m;
}

// ================================================================ building
const attr = (geo, name, a, n, norm = false) => geo.setAttribute(name, new THREE.BufferAttribute(a, n, norm));
const pos = s => Float32Array.from(bytes(s, Int16Array), v => v / 8192);
function geometry(l) {
  const g = new THREE.BufferGeometry(); attr(g, 'position', pos(l.p), 3); attr(g, 'normal', bytes(l.nor, Int8Array), 4, true); attr(g, 'aCol', bytes(l.col, Uint8Array), 4, true);
  if (l.b) attr(g, 'aBone', bytes(l.b, Uint8Array), 4); if (l.j) attr(g, 'aPick', Float32Array.from(bytes(l.j, Uint8Array)), 1);
  if (l.mp) { attr(g, 'aToP', pos(l.mp), 3); attr(g, 'aToN', bytes(l.mn, Int8Array), 4, true); attr(g, 'aToC', bytes(l.mc, Uint8Array), 4, true); }
  g.setIndex(new THREE.BufferAttribute(bytes(l.ix, Uint16Array), 1)); return g;
}
function maskGeometry() {
  const g = new THREE.PlaneGeometry(1, 1.12, 6, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.55 * p.getX(i) ** 2); g.computeVertexNormals();
  attr(g, 'aCol', new Uint8Array(p.count * 4).fill(0), 4, true); return g;
}
function make(name, geo, mat, cap) {
  cap = Math.max(1, cap); const im = new THREE.InstancedMesh(geo, mat, cap); im.name = name; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const w = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); w.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aWho', w); im.userData.crowd = { who: w, n: 0, sh: 0 }; X.scene.add(im); meshes.push(im); return im;
}
// festival colours, two by two: [body, cape and hat]. The pair comes from the person's number, half of the time the other way round, so
// neighbours differ and nobody clashes with himself
const FEST = [['#FF4FA8', '#FFD23F'], ['#2FC6F0', '#FF6B35'], ['#FFC93A', '#8A4FE8'], ['#FF7A2E', '#2ED6B4'], ['#9B6BFF', '#FF9AC8'], ['#36D8A0', '#FF4F78'], ['#F4452F', '#FFE3A8'], ['#FFF0D2', '#FF4FA8'], ['#4F86FF', '#FFE14A'], ['#B8F03C', '#6A4FE0'],
  ['#FF8FC0', '#38C8E8'], ['#E83CA0', '#A8F0E0'], ['#FFA63C', '#E03C62'], ['#6FE0F8', '#F8F4E8'], ['#C78BFF', '#FFC24A'], ['#FF5E57', '#4FD8E8'], ['#F6D6A0', '#2F9BE8'], ['#4FCF6A', '#FFB0D0']];
let S = null;   // what this file remembers about everyone
// ctx: { scene, fxUniforms, templ: TEMPL, tints, skins, maskAtlas, folk: [{ head, hat, skin (number), glow (Color), mask }] }: folk comes from buildCrowd's own draws
export function build(ctx) {
  X = ctx; const n = X.folk.length, W = 11, T = new Float32Array(n * W * 4), kind = new Uint8Array(n), kindN = [0, 0, 0, 0, 0], F32 = () => new Float32Array(n), U8 = () => new Uint8Array(n); let nHead = 0, nHat = 0, nMask = 0;
  const skins = X.skins.map(c => new THREE.Color(c)), scale = KINDS.map(k => X.templ[k].scale), white = new THREE.Color(1, 1, 1);
  S = { n, kind, scale, tall: F32().fill(1), add: U8(), mask: U8(), clip: U8().fill(255), prev: F32(), blend: F32(), ph: F32(), sp: F32(), lx: F32(), lz: F32(), seen: F32().fill(-9), rate: F32(), dance: U8(), stand: U8(), r0: F32(), r1: F32(), mix: F32() };
  X.folk.forEach((f, i) => {
    const k = kind[i] = Math.floor(h01(i, 1) * 5), put = (s, c, worn) => { const o = (i * W + s) * 4; T[o] = c.r; T[o + 1] = c.g; T[o + 2] = c.b; T[o + 3] = worn ? 1 : 0; }; kindN[k]++;
    const pr = FEST[Math.floor(h01(i, 2) * FEST.length)], fl = h01(i, 3) < .5 ? 1 : 0, wild = h01(i, 4) < .3 ? FEST[Math.floor(h01(i, 12) * FEST.length)] : pr, wear = [new THREE.Color(pr[fl]), new THREE.Color(pr[1 - fl]), new THREE.Color(wild[1 - fl])]; const odd = f.head > 0, own = k >= 1 && k <= 3 && !odd && h01(i, 5) < .74, bare = !odd && !own && k !== 4, extra = bare ? { 1: 1, 3: 2, 4: 3, 6: 4 }[f.hat] || 0 : 0, skin = skins[f.skin];
    put(0, white, h01(i, 6) < .4); put(1, wear[0], 1); put(2, wear[1], h01(i, 7) < .8); put(3, wear[2], own); put(4, skin, 1); put(5, skin, !odd); put(6, f.glow, 1); put(7, white, 1); put(8, odd ? wear[0] : wear[2], 1);
    const H = D.figures[k].head, half = H.w / 2, m = f.mask >= 0 && !odd, w = H.w * .82, o = (i * W + 9) * 4; T.set([(H.y[0] + H.y[1]) / 2, (H.z[0] + H.z[1]) / 2, half, odd ? f.head - 1 : extra - 1, (H.y[0] + H.y[1]) / 2 + w * 1.12 * .04, H.z[1] + .015 / scale[k], w, Math.max(0, f.mask)], o);
    if (k === 3 && !own) S.tall[i] = 1.3;   // the mage is measured with the tall hat on and is a small person: without it, as tall as the others (as Phoenix is)
    S.add[i] = odd ? 1 : extra ? 2 : 0; S.mask[i] = m ? 1 : 0; if (odd) nHead++; if (extra) nHat++; if (m) nMask++;
    S.ph[i] = h01(i, 8); S.rate[i] = .88 + h01(i, 9) * .24; S.dance[i] = Math.floor(h01(i, 10) * 4); S.stand[i] = h01(i, 11) < .5 ? 0 : 1;
  });
  const tex = (a, w, h, type) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  whoTex = tex(T, W, n, THREE.FloatType); uni = { uPose: { value: tex(bytes(D.poses, Uint16Array), D.bones.length * 3, D.rows, THREE.HalfFloatType) }, uPeople: { value: whoTex }, uNeon: { value: 1 }, uMasks: { value: X.maskAtlas } };
  const melt = [{ uMelt: { value: new THREE.Vector2(1, 2) } }, { uMelt: { value: new THREE.Vector2(1, 2) } }], M = [material({ CROWD_MELT: '' }, melt[0]), material({ CROWD_MELT: '' }, melt[1]), material({})]; S.melt = melt.map(m => m.uMelt.value);
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.userData.fxWrapped = true; dm.defines = Object.assign({}, dm.defines, { CROWD_DEPTH: '', CROWD_HEAD: D.head.toFixed(1) }); dm.onBeforeCompile = patch(true); dm.customProgramCacheKey = () => 'crowd2depth';
  body = [0, 1, 2].map(l => KINDS.map((k, j) => { const im = make(`crowd ${k} ${l}`, geometry(D.figures[j].lv[l]), M[l], kindN[j]);
    if (l === 2) { const u = im.userData.crowd; im.customDepthMaterial = dm; im.onBeforeShadow = () => { im.count = u.sh; }; im.onAfterShadow = () => { im.count = u.n; }; } return im; }));
  { const near = material({ CROWD_ADD: '', CROWD_MELT: '' }, melt[1]), far = material({ CROWD_ADD: '' }); adds = [['heads', nHead], ['hats', nHat]].map(([k, c]) => [make('crowd ' + k, geometry(D.extras[k]), near, c), make('crowd far ' + k, geometry(D.extras[k + 'Far']), far, c)]); }
  masks = make('crowd masks', maskGeometry(), material({ CROWD_MASK: '' }, null, .55), nMask);
  S.near = KINDS.map((_, j) => new Uint16Array(kindN[j])); S.nearN = [0, 0, 0, 0, 0]; S.moves = Object.values(D.moves); S.id = {}; Object.keys(D.moves).forEach((k, i) => { S.id[k] = i; }); D = { moves: D.moves, head: D.head }; on = true;
}
export function quality(q) { level = q === 'low' ? 0 : q === 'medium' ? 1 : q === 'ultra' ? 3 : 2; cast = level > 1; if (on) for (const im of body[2]) im.castShadow = cast; }

// ================================================================ every frame
// what person i does at time t: two rows of the pose texture and how far between them. Speed comes from the ground they really cover.
const DANCES = ['cheer', 'bounce', 'wave', 'step'];
function move(i, x, z, mode, cheer, t) {
  const s = S, id = s.id, gap = t - s.seen[i], fresh = !(gap >= 0 && gap < .5), dt = fresh ? 0 : gap; let go = 0;
  if (fresh) s.sp[i] = mode === 0 ? 1.4 : 0; else if (dt > 0) { const d = Math.hypot(x - s.lx[i], z - s.lz[i]), v = d / dt; if (v < 14) { go = d; s.sp[i] += (v - s.sp[i]) * Math.min(1, dt * 8); } }
  s.lx[i] = x; s.lz[i] = z; s.seen[i] = t; const v = s.sp[i], was = s.clip[i];
  const c = mode === 0 ? v > (was === id.run ? 2.5 : 3.1) ? id.run : v < .12 && !fresh ? s.stand[i] : id.walk : mode === 1 ? id[cheer && (i & 1) ? 'cheer' : DANCES[s.dance[i]]] : mode === 3 ? id.sit : s.stand[i];
  if (c !== was) { if (!fresh && was < 255) { s.prev[i] = s.mix[i] > .5 ? s.r1[i] : s.r0[i]; s.blend[i] = 1; } s.clip[i] = c; }
  const m = s.moves[c], k = s.scale[s.kind[i]]; let p = s.ph[i];
  // a round of steps covers what it covers at makeCharacter's pace, a little shorter: legs this short would whirl if the feet had to hold the ground exactly
  p += c === id.walk ? go / 1.3 : c === id.run ? go / (m.stride * k * 1.2) : dt / m.dur * s.rate[i]; p -= Math.floor(p); s.ph[i] = p;
  const f = p * m.n, a = Math.min(m.n - 1, Math.floor(f)); if (fresh) s.blend[i] = 0; else if (s.blend[i] > 0) s.blend[i] = Math.max(0, s.blend[i] - dt / BLEND);
  if (s.blend[i] > 0) { const b = 1 - s.blend[i]; s.r0[i] = s.prev[i]; s.r1[i] = m.row + Math.round(f) % m.n; s.mix[i] = b * b * (3 - 2 * b); }
  else { s.r0[i] = m.row + a; s.r1[i] = m.row + (a + 1) % m.n; s.mix[i] = f - a; }
}
function push(im, i, x, z, c, s, y) { // one more in this list
  const u = im.userData.crowd, w = u.sh++, el = im.instanceMatrix.array, o = w * 16, q = u.who.array, j = w * 4;
  el[o] = c; el[o + 1] = 0; el[o + 2] = -s; el[o + 3] = 0; el[o + 4] = 0; el[o + 5] = y; el[o + 6] = 0; el[o + 7] = 0; el[o + 8] = s; el[o + 9] = 0; el[o + 10] = c; el[o + 11] = 0; el[o + 12] = x; el[o + 13] = 0; el[o + 14] = z; el[o + 15] = 1;
  q[j] = S.r0[i]; q[j + 1] = S.r1[i]; q[j + 2] = S.mix[i]; q[j + 3] = i;
}
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sp = new THREE.Sphere();
// c: { X, Z, H, size, mode, cheer, active(i), camera, view (metres), t (seconds), neon }: who is worth drawing, in which list
export function cull(c) {
  if (!on) return; const cam = c.camera, cp = cam.position, t = c.t, n = S.n; cam.updateMatrixWorld(); _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  if (t < LAST) S.seen.fill(-9); LAST = t; uni.uNeon.value = c.neon;
  const zoom = Math.tan(Math.PI / 6) / Math.tan(cam.fov * Math.PI / 360), [e0, e1] = RANGE[level], E0 = e0 * zoom, E1 = e1 * zoom, d0 = E0 * E0, d1 = E1 * E1, max = (c.view * 1.25) ** 2, sh = SHADOW[level] ** 2, mr = (MASK_R * zoom) ** 2, up = (cp.y - 1) ** 2;
  S.melt[0].set(E0 * .6, E0); S.melt[1].set(E1 * .6, E1); for (const im of meshes) { const u = im.userData.crowd; u.n = u.sh = 0; } S.nearN.fill(0);
  for (let i = 0; i < n; i++) {
    if (!c.active(i)) continue; const x = c.X[i], z = c.Z[i], dd = (x - cp.x) ** 2 + up + (z - cp.z) ** 2; if (dd > max) continue;
    _sp.center.set(x, 1, z); _sp.radius = 1.6; const seen = _fr.intersectsSphere(_sp), shade = cast && dd < sh && (seen || dd < 625); if (!seen && !shade) continue;   // someone behind the camera can still throw a shadow into the picture
    move(i, x, z, c.mode[i], c.cheer[i] > 0, t); const k = S.kind[i], y = c.size[i] * S.scale[k] * S.tall[i], co = Math.cos(c.H[i]) * y, si = Math.sin(c.H[i]) * y;
    if (seen) { const l = dd < d0 ? 0 : dd < d1 ? 1 : 2; push(body[l][k], i, x, z, co, si, y); if (S.add[i]) push(adds[S.add[i] - 1][l === 2 ? 1 : 0], i, x, z, co, si, y); if (S.mask[i] && dd < mr) push(masks, i, x, z, co, si, y); if (l === 2) continue; }
    if (shade) S.near[k][S.nearN[k]++] = i;
  }
  for (const im of meshes) im.userData.crowd.n = im.userData.crowd.sh;
  for (let k = 0; k < 5; k++) for (let j = 0; j < S.nearN[k]; j++) { const i = S.near[k][j], y = c.size[i] * S.scale[k] * S.tall[i]; push(body[2][k], i, c.X[i], c.Z[i], Math.cos(c.H[i]) * y, Math.sin(c.H[i]) * y, y); }
  for (const im of meshes) { const u = im.userData.crowd, w = u.sh; im.count = u.n; if (!w) continue; for (const [a, k] of [[im.instanceMatrix, 16], [u.who, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, w * k); a.needsUpdate = true; } }
  // empty lists stay visible: they draw nothing, but gfx/walk.js chooses what to draw before this runs, so a list that came back would miss a picture (and all shaders get made behind the loading screen)
}
// how much is drawn right now (tests): [people, triangles in the picture, triangles in the shadows, lists in use]
export function stats() { if (!on) return null; let p = 0, a = 0, b = 0, l = 0; for (const im of meshes) { const u = im.userData.crowd, t = im.geometry.index.count / 3; if (u.n) l++; a += u.n * t; if (im.castShadow) b += u.sh * t; if (/\d$/.test(im.name)) p += u.n; } return { people: p, tris: Math.round(a), shadowTris: Math.round(b), lists: l, levels: body && body.map(L => L.reduce((s, im) => s + im.userData.crowd.n, 0)) }; }
