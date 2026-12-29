// gfx/share.js — two models with the same numbers keep one copy of them.
//   The city has two of every artist's art car, a blaster on every shop's pedestal and six sorts of dream folk walking about in
//   fours. Each is built on its own (the order of the random numbers must not change), so each had its own shape on the graphics card.
//   share(root) looks for shapes that are the same down to the last bit and hands the later model the first one's.
//   Shapes that move by themselves (a waving flag, a spinning shadow play) are left alone: whoever changes one would change them all.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

let known = new Map(), closed = false;
export const count = { shapes: 0, bytes: 0 };
const words = a => a.byteLength % 4 || a.byteOffset % 4 ? null : new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4);
// every list of numbers of a shape in a fixed order, or null when it is not a plain still one
function lists(g) {
  if (!g || !g.isBufferGeometry || g.isInstancedBufferGeometry || g._gone || g._bt || g.drawRange.count !== Infinity || g.drawRange.start || Object.keys(g.morphAttributes).length || Object.keys(g.userData).length) return null;
  const L = Object.keys(g.attributes).sort().map(k => [k, g.attributes[k]]); if (g.index) L.push(['#', g.index]);
  for (const [, a] of L) if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || !a.array || !a.array.length || a.version > 0 || a.usage !== THREE.StaticDrawUsage || Object.prototype.hasOwnProperty.call(a, 'onUploadCallback')) return null;
  return L;
}
const kind = (g, L) => L.map(([k, a]) => k + a.itemSize + (a.normalized ? 'n' : '') + a.array.constructor.name + a.array.length).join() + JSON.stringify(g.groups);
function same(p, q) { for (let i = 0; i < p.length; i++) { const a = p[i][1].array, b = q[i][1].array; for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return false; } return true; }
export function share(root) {
  if (closed) return;   // later models come one at a time, and the list would keep every one of them alive
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return; const g = o.geometry, L = lists(g); if (!L) return;
    let h = 2166136261; for (const [, a] of L) { const w = words(a.array); if (!w) return; for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w[i], 16777619); }
    const key = kind(g, L) + '|' + h; let e = known.get(key); if (!e) known.set(key, e = []);
    for (const q of e) { if (q.g === g) return; if (same(L, q.L)) { o.geometry = q.g; count.shapes++; for (const [, a] of L) count.bytes += a.array.byteLength; return; } }
    e.push({ g, L });
  });
}
export function done() { known = new Map(); closed = true; return count; }   // the city is built: let go of the list
