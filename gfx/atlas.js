// gfx/atlas.js — many small pictures in a few texture arrays.
// Signs, paintings and labels are canvases made in code, about 1,500 of them, each its own texture and so its own draw call.
// Here every picture becomes one layer of a texture array (one array per size), so the batcher (batch.js) can draw things with
// different pictures in one call. A layer keeps its own 0..1 coordinates, so models need no changes. Nothing to call: a normal
// THREE.CanvasTexture used as `map` on a mesh that batch.js can take is packed the first time it is seen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const SIZES = [[128, 128], [256, 256], [512, 512], [256, 512], [512, 256], [512, 128], [1024, 512], [1024, 1024]];
const CAP = [128, 128, 96, 64, 64, 96, 40, 12], LESS = [-1, 0, 1, 1, 1, 0, 4, 2];   // most layers per array on High; the least recently seen picture makes room, and if all of them are on screen, it goes into the smaller array LESS names
let R = null, gl = null, div = 1, frame = 0, rFB = null, dFB = null, tmp = null;
const classes = [], byTex = new WeakMap(), queue = new Set();
export const uniforms = {};
for (let i = 0; i < SIZES.length; i++) uniforms['uA' + i] = { value: null };

export function init(renderer, scale) {
  R = renderer; gl = R.getContext(); div = scale || 1; rFB = gl.createFramebuffer(); dFB = gl.createFramebuffer();
  SIZES.forEach(([w, h], i) => { const t = new THREE.DataArrayTexture(null, 1, 1, 1); t.name = 'pictures ' + w + 'x' + h; uniforms['uA' + i].value = t; classes.push({ i, w: w / div, h: h / div, n: 0, t, glT: null, slots: [], levels: 0 }); });
}
// the quality level changed while playing: every picture again, at half size (2) or full size (1). A short stop, behind the settings page
export function scale(d) {
  if (!gl || d === div) return; div = d; const S = R.state, again = [];
  for (const C of classes) {
    C.w = SIZES[C.i][0] / d; C.h = SIZES[C.i][1] / d; if (!C.glT) continue; for (const e of C.slots) if (e) { e.l = -1; e.v = -1; again.push(e); }
    const old = C.glT; C.slots = []; C.n = 4; C.glT = R.properties.get(C.t).__webglTexture = storage(C, 4); gl.deleteTexture(old);
  }
  S.unbindTexture(); for (const e of again) if (frame - e.used < 600) queue.add(e); flush(3000);
}
export const GLSL = {
  pars: SIZES.map((_, i) => `uniform mediump sampler2DArray uA${i};`).join('') + `
vec4 atPic( float cls, vec3 p, vec2 dx, vec2 dy ) {
  int c = int( cls + .5 );
  ${SIZES.map((_, i) => `if ( c == ${i} ) return textureGrad( uA${i}, p, dx, dy );`).join('\n  ')}
  return vec4( 1. );
}`,
};

// which array suits a picture: its own size, or else the smallest one it fits in (stretched to fill it: 0..1 stays 0..1)
function classFor(w, h) {
  let best = -1, ba = 1e12, any = -1, aa = 0;
  SIZES.forEach(([cw, ch], i) => { const a = cw * ch; if (cw >= w && ch >= h && a < ba) { ba = a; best = i; } if (a > aa) { aa = a; any = i; } });
  if (best < 0 && (w > 2048 || h > 2048)) return -1; return best < 0 ? any : best;
}
const usable = t => t && t.isTexture && !t.isDataTexture && !t.isVideoTexture && !t.isRenderTargetTexture && !t.isCompressedTexture && t.image && t.image.width > 0 && (t.channel || 0) === 0 && !t.rotation && (t.colorSpace === THREE.SRGBColorSpace || !t.colorSpace) &&
  (t.magFilter === THREE.LinearFilter) && t.wrapS !== THREE.MirroredRepeatWrapping && t.wrapT !== THREE.MirroredRepeatWrapping;

// can this picture be packed at all? must: promise to keep it packed however often it changes (its mesh can no longer be drawn the old way)
export function can(t, must) { if (!usable(t) || classFor(t.image.width, t.image.height) < 0) return false; if (must) { t._pack = true; const e = byTex.get(t); if (e && e.no) byTex.delete(t); /* given up on earlier: try again */ } return true; }
// The layer of a texture: {c: array, l: layer} once it is packed, null while it waits its turn, false if it never can be.
export function layer(t) {
  let e = byTex.get(t);
  if (e === undefined) { const k = usable(t) ? classFor(t.image.width, t.image.height) : -1; e = k < 0 ? { no: true } : { c: k, l: -1, v: -1, edits: 0, used: frame, t }; byTex.set(t, e); if (!e.no) t.addEventListener('dispose', gone); }
  if (e.no) return false; e.used = frame;
  if (e.l < 0) { queue.add(e); return null; }
  if (e.v !== t.version) { if (++e.edits > 3 && !t._pack) { e.no = true; release(e); return false; } queue.add(e); }   // a picture that keeps changing (a screen) is drawn on its own
  return e;
}
function gone(ev) { const e = byTex.get(ev.target); if (e && !e.own) { ev.target.removeEventListener('dispose', gone); release(e); byTex.delete(ev.target); } }
function release(e) { if (e.l >= 0) { classes[e.c].slots[e.l] = null; e.l = -1; } queue.delete(e); }

function storage(C, n) {
  const g = gl.createTexture(), S = R.state; C.levels = Math.floor(Math.log2(Math.max(C.w, C.h))) + 1;
  S.activeTexture(gl.TEXTURE0); S.bindTexture(gl.TEXTURE_2D_ARRAY, g); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, C.levels, gl.SRGB8_ALPHA8, C.w, C.h, n);
  const T = gl.TEXTURE_2D_ARRAY; gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(T, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, R.capabilities.getMaxAnisotropy()));
  return g;
}
const lw = (C, k) => Math.max(1, C.w >> k), lh = (C, k) => Math.max(1, C.h >> k);
function blit(C, src, sl, sk, dst, dl, dk) {
  gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, src, sk, sl); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, dst, dk, dl);
  gl.blitFramebuffer(0, 0, lw(C, sk), lh(C, sk), 0, 0, lw(C, dk), lh(C, dk), gl.COLOR_BUFFER_BIT, sk === dk ? gl.NEAREST : gl.LINEAR);
}
function slot(C) {
  for (let i = 0; i < C.n; i++) if (!C.slots[i]) return i;
  const cap = CAP[C.i], oldest = age => { let b = -1, bu = frame - age; for (let i = 0; i < C.n; i++) if (C.slots[i].used < bu) { bu = C.slots[i].used; b = i; } if (b >= 0) release(C.slots[b]); return b; };
  if (C.n >= cap / 2) { const b = oldest(1800); if (b >= 0) return b; }   // half full: a picture nobody has seen for half a minute makes room before the array grows
  if (C.n < cap) {   // a longer array, with the old layers copied over
    const n = Math.min(cap, Math.max(8, C.n * 2)), g = storage(C, n), old = C.glT; if (old) { for (let l = 0; l < C.n; l++) if (C.slots[l]) for (let k = 0; k < C.levels; k++) blit(C, old, l, k, g, l, k); gl.deleteTexture(old); }
    const p = R.properties.get(C.t); p.__webglTexture = g; p.__webglInit = true; C.glT = g; const l = C.n; C.n = n; return l;
  }
  return oldest(240);
}
// outside a render only (it uses its own framebuffers): pack what was asked for, a few pictures a frame
export function flush(ms) {
  frame++; if (!queue.size) return 0; const t0 = performance.now(), S = R.state; let n = 0;
  S.bindFramebuffer(gl.READ_FRAMEBUFFER, rFB); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dFB); const sc = gl.isEnabled(gl.SCISSOR_TEST); if (sc) S.setScissorTest(false);
  for (const e of queue) {
    queue.delete(e); const C = classes[e.c], im = e.t.image; if (!im || !im.width) { e.no = true; continue; }
    if (e.l < 0) { const l = slot(C); if (l < 0) { if (LESS[e.c] >= 0) { e.c = LESS[e.c]; queue.add(e); } continue; } e.l = l; C.slots[l] = e; }
    let src = im; if (im.width !== C.w || im.height !== C.h || !(im instanceof HTMLCanvasElement)) { if (!tmp) tmp = document.createElement('canvas'); tmp.width = C.w; tmp.height = C.h; const x = tmp.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, C.w, C.h); src = tmp; }
    // into a small texture of its own first, then copied on the card: writing straight into an array that is being drawn from makes the driver wait
    const st = gl.createTexture(); S.activeTexture(gl.TEXTURE0); S.bindTexture(gl.TEXTURE_2D, st); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, C.w, C.h);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, e.t.flipY); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); S.unbindTexture();
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, st, 0); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, C.glT, 0, e.l); gl.blitFramebuffer(0, 0, C.w, C.h, 0, 0, C.w, C.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.deleteTexture(st);
    for (let k = 1; k < C.levels; k++) blit(C, C.glT, e.l, k - 1, C.glT, e.l, k);
    e.v = e.t.version; n++; e.own = true; e.t.dispose(); e.own = false;   // the graphics card no longer needs the single copy
    if (performance.now() - t0 > ms) break;
  }
  gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, null, 0, 0); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, null, 0, 0);
  S.bindFramebuffer(gl.READ_FRAMEBUFFER, null); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); if (sc) S.setScissorTest(true);
  return n;
}
// For new signs: ATLAS.add(canvas) gives a ready CanvasTexture in the right color space. Use it as `map` like any other texture.
// Keep canvases at one of the SIZES above, and don't redraw them every frame, and the sign costs no draw call of its own.
export function add(canvas, opt) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (opt && opt.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opt.repeat); } return t; }
export const pending = () => queue.size;
export const stats = () => { let mb = 0; const c = classes.map(C => { const u = C.slots.filter(Boolean).length; mb += C.w * C.h * 4 * 1.334 * C.n / 1048576; return `${C.w}x${C.h}: ${u}/${C.n}`; }); return { arrays: c, mb: Math.round(mb), waiting: queue.size }; };
