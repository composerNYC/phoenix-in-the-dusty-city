// gfx/thin.js — a lighter copy of a shape that is only ever seen from far away (the stand-ins of bigcity.js).
// Corners that are closer together than a pixel at that distance become one corner, and triangles that shrink to nothing go: the
// rounded edge of a crate, the ring of a rivet, the twelfth side of a pole. Every corner that stays is one that was there, in its
// place, with its own normal and colour, so flat stays flat, edges stay sharp and nothing leaves a crack.
// Thin things are measured first (each connected piece by itself) and never melt away: a pole keeps its width.
//   thin(g, cell)      g: a geometry without index: position, normal, maybe color, and any other attribute it should carry along (uv too). cell: that pixel, in metres. Returns a new one
//   thinning(g, cell)  the same as a generator that pauses now and then
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const PAUSE = 6143;
export function* thinning(g, cell) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color ? g.attributes.color.array : null, n = P.length / 3 | 0, bits = new Int32Array(P.buffer, P.byteOffset, P.length);
  let size = 1024; while (size < n * 2) size *= 2; const mask = size - 1, tab = new Int32Array(size).fill(-1);
  // 1. corners at exactly the same place
  const pid = new Int32Array(n), first = new Int32Array(n); let u = 0;
  for (let i = 0; i < n; i++) {
    const a = bits[i * 3], b = bits[i * 3 + 1], c = bits[i * 3 + 2]; let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); h = (h ^ h >>> 15) & mask; let q;
    while ((q = tab[h]) >= 0) { const f = first[q] * 3; if (bits[f] === a && bits[f + 1] === b && bits[f + 2] === c) break; h = h + 1 & mask; }
    if (q < 0) { tab[h] = q = u; first[u++] = i; } pid[i] = q; if ((i & PAUSE) === PAUSE) yield;
  }
  // 2. the pieces they make, and how thick each piece is: its surface spread over its length
  const up = new Int32Array(u); for (let i = 0; i < u; i++) up[i] = i; const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i + 2 < n; i += 3) { const a = root(pid[i]), b = root(pid[i + 1]); if (a !== b) up[b] = a; const c = root(pid[i + 2]), d = root(a); if (c !== d) up[c] = d; if ((i & 8191) < 3) yield; }
  const area = new Float32Array(u), box = new Float32Array(u * 6), own = new Float32Array(u); for (let i = 0; i < u * 6; i++) box[i] = i % 6 < 3 ? 1e9 : -1e9;
  for (let i = 0; i < u; i++) { const r = root(i) * 6, f = first[i] * 3; for (let k = 0; k < 3; k++) { const v = P[f + k]; if (v < box[r + k]) box[r + k] = v; if (v > box[r + 3 + k]) box[r + 3 + k] = v; } if ((i & 16383) === 16383) yield; }
  for (let i = 0; i + 2 < n; i += 3) { const a = i * 3, x = P[a + 3] - P[a], y = P[a + 4] - P[a + 1], z = P[a + 5] - P[a + 2], X = P[a + 6] - P[a], Y = P[a + 7] - P[a + 1], Z = P[a + 8] - P[a + 2]; area[root(pid[i])] += Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X) * .5; if ((i & 8191) < 3) yield; }
  for (let i = 0; i < u; i++) if (up[i] === i) { const b = i * 6, d = Math.hypot(box[b + 3] - box[b], box[b + 4] - box[b + 1], box[b + 5] - box[b + 2]); own[i] = Math.max(1e-4, Math.min(cell, .15 * area[i] / (d || 1))); }
  yield;
  // 3. corners that share a cell of the piece's own grid
  const to = new Int32Array(u), ck = new Int32Array(u * 4), cf = new Int32Array(u); let cells = 0; tab.fill(-1);
  for (let i = 0; i < u; i++) {
    const r = root(i), s = 1 / own[r], f = first[i] * 3, a = Math.floor(P[f] * s), b = Math.floor(P[f + 1] * s), c = Math.floor(P[f + 2] * s); let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(r, 2654435761 | 0); h = (h ^ h >>> 15) & mask; let q;
    while ((q = tab[h]) >= 0) { const k = q * 4; if (ck[k] === a && ck[k + 1] === b && ck[k + 2] === c && ck[k + 3] === r) break; h = h + 1 & mask; }
    if (q < 0) { tab[h] = q = cells; const k = cells * 4; ck[k] = a; ck[k + 1] = b; ck[k + 2] = c; ck[k + 3] = r; cf[cells++] = f; } to[i] = q; if ((i & PAUSE) === PAUSE) yield;
  }
  // 4. what is left: one corner per cell, direction and colour
  const more = Object.keys(g.attributes).filter(k => k !== 'position' && k !== 'normal' && k !== 'color').map(k => ({ k, a: g.attributes[k].array, s: g.attributes[k].itemSize })), U = more.find(q => q.k === 'uv'), G = more.find(q => q.k === 'emis');
  const vk = new Int32Array(n * 2), vf = new Int32Array(n), idx = new Uint32Array(n); let nv = 0, ni = 0; tab.fill(-1);
  for (let i = 0; i + 2 < n; i += 3) {
    const A = to[pid[i]], B = to[pid[i + 1]], D = to[pid[i + 2]]; if (A === B || B === D || A === D) continue;
    for (let j = i; j < i + 3; j++) {
      const c = to[pid[j]], m = j * 3; let k = (N[m] * 5 + 5.5 | 0) + 11 * (N[m + 1] * 5 + 5.5 | 0) + 121 * (N[m + 2] * 5 + 5.5 | 0); if (C) k = Math.imul(k, 40503) ^ (Math.min(1023, C[m] * 90 | 0) | Math.min(1023, C[m + 1] * 90 | 0) << 10 | Math.min(1023, C[m + 2] * 90 | 0) << 20);
      if (U) k = Math.imul(k, 31) ^ Math.imul(U.a[j * 2] * 64 | 0, 83492791) ^ Math.imul(U.a[j * 2 + 1] * 64 | 0, 19349663);
      if (G) k = Math.imul(k, 31) ^ (G.a[m] * 32 | 0) ^ (G.a[m + 1] * 32 | 0) << 8 ^ (G.a[m + 2] * 32 | 0) << 16;
      let h = Math.imul(c, 73856093) ^ Math.imul(k, 19349663), q; h = (h ^ h >>> 15) & mask; while ((q = tab[h]) >= 0) { if (vk[q * 2] === c && vk[q * 2 + 1] === k) break; h = h + 1 & mask; }
      if (q < 0) { tab[h] = q = nv; vk[nv * 2] = c; vk[nv * 2 + 1] = k; vf[nv++] = m; } idx[ni++] = q;
    }
    if ((i & PAUSE) < 3) yield;
  }
  const out = new THREE.BufferGeometry(), p = new Float32Array(nv * 3), o = new Float32Array(nv * 3), l = C && new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { const f = cf[vk[i * 2]], m = vf[i]; for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[f + k]; o[i * 3 + k] = N[m + k]; if (l) l[i * 3 + k] = C[m + k]; } }
  out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(o, 3)); if (l) out.setAttribute('color', new THREE.BufferAttribute(l, 3));
  for (const { k, a, s } of more) { const d = new Float32Array(nv * s); for (let i = 0; i < nv; i++) for (let j = 0; j < s; j++) d[i * s + j] = a[vf[i] / 3 * s + j]; out.setAttribute(k, new THREE.BufferAttribute(d, s)); }
  out.setIndex(new THREE.BufferAttribute(nv > 65535 ? idx.slice(0, ni) : Uint16Array.from(idx.subarray(0, ni)), 1)); return out;
}
export function thin(g, cell) { const it = thinning(g, cell); let r; while (!(r = it.next()).done); return r.value; }
