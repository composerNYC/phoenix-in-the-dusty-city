// test/gfx/crowd/kaykit.mjs — reads the KayKit figures in assets/ without a browser: shapes, painted colours, skeleton, clips.
// Used by crowdbake.mjs (and by anybody who wants to look at a figure from the command line: raster()).
import fs from 'fs';
import zlib from 'zlib';

// ---------------------------------------------------------------- small maths (column-major 4x4, quaternions x y z w)
export const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const trs = (t, q, s) => { const [x, y, z, w] = q, [a, b, c] = s; return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, t[0], t[1], t[2], 1]; };
export const inv = m => {   // affine
  const [a, b, c, , d, e, f, , g, h, i] = m, A = e * i - f * h, B = c * h - b * i, C = b * f - c * e, D = 1 / (a * A + d * B + g * C);
  const r = [A * D, B * D, C * D, 0, (f * g - d * i) * D, (a * i - c * g) * D, (c * d - a * f) * D, 0, (d * h - e * g) * D, (b * g - a * h) * D, (a * e - b * d) * D, 0, 0, 0, 0, 1];
  for (let k = 0; k < 3; k++) r[12 + k] = -(r[k] * m[12] + r[4 + k] * m[13] + r[8 + k] * m[14]); return r;
};
export const pt = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export const dir = (m, p) => norm([m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]);
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (ax, r) => { const s = Math.sin(r / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(r / 2)]; };
export const qconj = q => [-q[0], -q[1], -q[2], q[3]];
export const qnorm = q => { const l = Math.hypot(...q); return q.map(x => x / l); };
export const qbetween = (a, b) => { const c = cross(a, b); return qnorm([...c, 1 + dot(a, b)]); };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let x = 1 - t, y = t * s; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); x = Math.sin((1 - t) * o) / n; y = Math.sin(t * o) / n * s; } return qnorm(a.map((v, i) => v * x + b[i] * y)); };

// ---------------------------------------------------------------- files
function png(buf) {
  let p = 8, w, h, bd, ct, pal; const id = [];
  while (p < buf.length) { const n = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; } else if (t === 'PLTE') pal = d; else if (t === 'IDAT') id.push(d); p += 12 + n; }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], bpp = Math.max(1, ch * bd >> 3), row = Math.ceil(w * ch * bd / 8), raw = zlib.inflateSync(Buffer.concat(id)), out = new Uint8Array(w * h * 3); let prev = new Uint8Array(row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], c = Uint8Array.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)));
    for (let i = 0; i < row; i++) { const a = i >= bpp ? c[i - bpp] : 0, b = prev[i], q = i >= bpp ? prev[i - bpp] : 0; let v = 0; if (f === 1) v = a; else if (f === 2) v = b; else if (f === 3) v = (a + b) >> 1; else if (f === 4) { const e = a + b - q, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - q); v = pa <= pb && pa <= pc ? a : pb <= pc ? b : q; } c[i] = c[i] + v & 255; }
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { let v; if (ct === 3) { const i = bd === 8 ? c[x] : c[x * bd >> 3] >> (8 - bd - (x * bd & 7)) & (1 << bd) - 1; v = pal[i * 3 + k]; } else v = ct === 0 || ct === 4 ? c[x * ch] : c[x * ch + k]; out[(y * w + x) * 3 + k] = v; }
    prev = c;
  }
  return { w, h, px: out };
}
export const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
export const srgb = c => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)));
export function sample(im, u, v) { // bilinear, in linear light
  u = (u - Math.floor(u)) * im.w - .5; v = (v - Math.floor(v)) * im.h - .5; const x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y, o = [0, 0, 0];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = (((y + j + im.h) % im.h) * im.w + (x + i + im.w) % im.w) * 3, k = (i ? fx : 1 - fx) * (j ? fy : 1 - fy); for (let c = 0; c < 3; c++) o[c] += k * lin(im.px[q + c]); }
  return o;
}
export function load(root, file) {
  const b = Buffer.from(JSON.parse(fs.readFileSync(`${root}/assets/${file}.json`)).glb, 'base64'), n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], T = a.componentType, sz = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[T], st = v.byteStride || k * sz, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = [];
    const rd = { 5120: q => bin.readInt8(q), 5121: q => bin.readUInt8(q), 5122: q => bin.readInt16LE(q), 5123: q => bin.readUInt16LE(q), 5125: q => bin.readUInt32LE(q), 5126: q => bin.readFloatLE(q) }[T], mx = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[T] : 1;
    for (let j = 0; j < a.count; j++) { const r = []; for (let c = 0; c < k; c++) r.push(Math.max(a.normalized ? -1 : -Infinity, rd(o + j * st + c * sz) / mx)); out.push(k === 1 ? r[0] : r); } return out; };
  const parent = {}; g.nodes.forEach((q, i) => (q.children || []).forEach(c => { parent[c] = i; }));
  const iv = g.images && g.bufferViews[g.images[0].bufferView];
  return { g, acc, parent, img: iv && png(bin.subarray(iv.byteOffset || 0, (iv.byteOffset || 0) + iv.byteLength)) };
}
const TRS = q => ({ t: q.translation || [0, 0, 0], q: q.rotation || [0, 0, 0, 1], s: q.scale || [1, 1, 1] });

// a figure in one shared space (that of its root bone when it was skinned): triangles with corner data { p, n, uv, b: [bone,bone], w }
export function figure(root, file) {
  const F = load(root, file), { g, acc } = F, bones = g.skins[0].joints.map(j => g.nodes[j].name), out = []; let bind = null;
  for (const q of g.nodes) if (q.mesh !== undefined && q.skin !== undefined) {   // every part is packed to its own scale
    const ibm = acc(g.skins[q.skin].inverseBindMatrices), b0 = ibm[0], i0 = inv(b0), names = g.skins[q.skin].joints.map(j => g.nodes[j].name), B = {}; names.forEach((nm, i) => { B[nm] = mul(ibm[i], i0); });
    if (!bind) bind = B; else for (const nm in B) for (let k = 0; k < 16; k++) if (Math.abs(B[nm][k] - bind[nm][k]) > 1e-3) throw new Error('parts do not share a bind pose: ' + nm);
    for (const pr of g.meshes[q.mesh].primitives) { const P = acc(pr.attributes.POSITION), N = acc(pr.attributes.NORMAL), U = acc(pr.attributes.TEXCOORD_0), J = acc(pr.attributes.JOINTS_0), W = acc(pr.attributes.WEIGHTS_0), I = acc(pr.indices);
      const V = P.map((p, i) => { const w = {}; J[i].forEach((j, k) => { if (W[i][k] > 0) w[names[j]] = (w[names[j]] || 0) + W[i][k]; }); return { p: pt(b0, p), n: dir(b0, N[i]), uv: U[i], w }; }); out.push({ name: q.name, V, I }); }
  }
  g.nodes.forEach((q, i) => { if (q.mesh === undefined || q.skin !== undefined) return; const bn = g.nodes[F.parent[i]].name, m = mul(inv(bind[bn]), trs(TRS(q).t, TRS(q).q, TRS(q).s));
    for (const pr of g.meshes[q.mesh].primitives) { const P = acc(pr.attributes.POSITION), N = acc(pr.attributes.NORMAL), U = acc(pr.attributes.TEXCOORD_0), I = acc(pr.indices); out.push({ name: q.name, V: P.map((p, k) => ({ p: pt(m, p), n: dir(m, N[k]), uv: U[k], w: { [bn]: 1 } })), I }); } });
  return { parts: out, bind, bones, img: F.img, F };
}

// ---------------------------------------------------------------- skeleton and clips
export function rig(F) {
  const { g, parent, acc } = F, ix = {}; g.nodes.forEach((q, i) => { ix[q.name] = i; }); const order = []; const go = i => { order.push(i); (g.nodes[i].children || []).forEach(go); }; g.scenes[0].nodes.forEach(go);
  const rest = () => { const P = {}; g.nodes.forEach(q => { P[q.name] = TRS(q); }); return P; };
  const world = P => { const W = {}; for (const i of order) { const q = P[g.nodes[i].name], m = trs(q.t, q.q, q.s); W[g.nodes[i].name] = parent[i] === undefined ? m : mul(W[g.nodes[parent[i]].name], m); } return W; };
  const cache = {};
  const clip = name => cache[name] || (cache[name] = (() => { const a = g.animations.find(x => x.name === name); let dur = 0; const ch = a.channels.map(c => { const s = a.samplers[c.sampler], T = acc(s.input); dur = Math.max(dur, T[T.length - 1]); return { n: g.nodes[c.target.node].name, k: { translation: 't', rotation: 'q', scale: 's' }[c.target.path], T, V: acc(s.output) }; }); return { dur, ch }; })());
  const pose = (name, t) => { const C = clip(name), P = rest(); for (const c of C.ch) { let i = 0; while (i < c.T.length - 1 && c.T[i + 1] <= t) i++; const j = Math.min(i + 1, c.T.length - 1), f = j > i ? Math.min(1, Math.max(0, (t - c.T[i]) / (c.T[j] - c.T[i]))) : 0; P[c.n][c.k] = c.k === 'q' ? slerp(c.V[i], c.V[j], f) : c.V[i].map((v, k) => v + (c.V[j][k] - v) * f); } return P; };
  return { rest, world, clip, pose, parentOf: n => { const p = parent[ix[n]]; return p === undefined ? null : g.nodes[p].name; } };
}

// ---------------------------------------------------------------- looking at it: a small picture without a graphics card
// tris: [{ v: [[x,y,z],...3], c: [[r,g,b] linear ...3], n: [...3], id }]; returns { rgb, id } ; view: yaw, pitch, centre, metres across the height
export function raster(tris, W, H, { yaw = 0, pitch = 0, c = [0, 1, 0], span = 2.4, flat = false, bg = [70, 74, 92] } = {}) {
  const z = new Float32Array(W * H).fill(-1e9), rgb = new Uint8Array(W * H * 3), id = new Int32Array(W * H).fill(-1), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = H / span, L = norm([.45, .75, .6]);
  for (let i = 0; i < W * H; i++) for (let q = 0; q < 3; q++) rgb[i * 3 + q] = bg[q];
  const pr = p => { const a = p[0] - c[0], b = p[1] - c[1], d = p[2] - c[2], x = a * cy - d * sy, zz = a * sy + d * cy; return [W / 2 + x * k, H / 2 - (b * cp - zz * sp) * k, b * sp + zz * cp]; };
  for (const t of tris) {
    const [A, B, C] = t.v.map(pr), D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(D) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + .5, py = y + .5, w1 = ((px - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (py - A[1])) / D, w2 = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) / D, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const d = w0 * A[2] + w1 * B[2] + w2 * C[2], i = y * W + x; if (d <= z[i]) continue; z[i] = d; id[i] = t.id; if (!t.c) continue;
      let s = 1; if (!flat) { const n = norm([0, 1, 2].map(q => w0 * t.n[0][q] + w1 * t.n[1][q] + w2 * t.n[2][q])); s = .45 + .75 * Math.max(0, dot(n, L)); }
      for (let q = 0; q < 3; q++) rgb[i * 3 + q] = srgb((w0 * t.c[0][q] + w1 * t.c[1][q] + w2 * t.c[2][q]) * s);
    }
  }
  return { rgb, id, W, H };
}
export function writePng(file, rgb, W, H) {
  const raw = Buffer.alloc(H * (W * 3 + 1)); for (let y = 0; y < H; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; return c >>> 0; }), crc = b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; };
  const ch = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
  const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', h), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
}
