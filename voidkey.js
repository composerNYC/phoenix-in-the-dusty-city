// voidkey.js — the Void Key, Phoenix's starter blaster: a golden key rifle wrapped round a black void orb,
// with silver rings floating down the barrel, a violet-edged spike for a muzzle and a silver chain on the stock.
// export buildVoidKey() -> { g, muzzle: [z, y], update(dt, t, firing) }   (origin = grip, barrel +Z, meters, like weapons.js)
// export boltGeo() the little golden key it fires · export tracerGeo(color, r) the trail behind it (unit length along +Z, fades at z 0)
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const PI = Math.PI, TAU = PI * 2, BY = .085;   // BY: height of the barrel over the grip
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
// side profile in (z, y), extruded sideways by w, with a small bevel: the chunky low-poly look
function side(pts, w, holes = [], bev = .006) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 1, curveSegments: 10 });
  g.translate(0, 0, -(w - bev * 2) / 2); return g.rotateY(-PI / 2);
}
const tube = (r1, r2, len, seg = 8) => new THREE.CylinderGeometry(r2, r1, len, seg).rotateX(PI / 2);   // r1 at the back, r2 at the front
const ringG = (r, w, d) => {   // a flat-sided silver band (not a round torus), hole along Z
  const p = [[r, -d / 2], [r + w * .7, -d / 2], [r + w, -d * .2], [r + w, d * .2], [r + w * .7, d / 2], [r, d / 2], [r, -d / 2]];
  return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 10).rotateX(PI / 2);
};
function merge(list) {
  const pos = [], nor = [];
  for (const g of list) { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); pos.push(q.attributes.position.array); nor.push(q.attributes.normal.array); }
  const n = pos.reduce((a, b) => a + b.length, 0), P = new Float32Array(n), N = new Float32Array(n); let o = 0;
  pos.forEach((p, i) => { P.set(p, o); N.set(nor[i], o); o += p.length; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// the same shape pushed outward by w: drawn inside out it becomes the ink line round every part
function hull(g, w) {
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); let s = sum.get(k); if (!s) sum.set(k, s = new THREE.Vector3()); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = s.length() || 1; out[i * 3] = p.getX(i) + s.x / l * w; out[i * 3 + 1] = p.getY(i) + s.y / l * w; out[i * 3 + 2] = p.getZ(i) + s.z / l * w; }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(out, 3)); return h;
}

const outline = list => { const g = merge(list), p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 3; k < 6; k++) { const v = p[i + k]; p[i + k] = p[i + k + 3]; p[i + k + 3] = v; } g.computeVertexNormals(); return g; };

let C = null;   // geometries and materials are shared by every copy (hand, shop roof)
function parts() {
  if (C) return C;
  const std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: true }, o));
  const M = {
    gold: std(0xffd500, { roughness: .4, metalness: .08, emissive: 0xffb400, emissiveIntensity: .22 }),
    deep: std(0xe89a00, { roughness: .45, metalness: .1 }),
    silver: std(0xf4f5fa, { roughness: .3, metalness: .12 }),
    black: new THREE.MeshStandardMaterial({ color: 0x07050d, roughness: .16, metalness: .25 }),
    ink: new THREE.MeshBasicMaterial({ color: 0x0a0710 }),   // its shapes are turned inside out (outline), so it is an ordinary front side and gfx/batch.js can draw them with the rest
    violet: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8a2bff).multiplyScalar(1.5), side: THREE.BackSide }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9a3cff).multiplyScalar(1.8) }),
  };
  // ---- gold: the key rifle
  const gold = [
    // skeleton stock = the bow of the key
    side([[-.1, .105], [-.36, .1], [-.4, .07], [-.4, -.075], [-.365, -.1], [-.3, -.085], [-.12, .02]], .046, [[[-.15, .075], [-.2, .03], [-.245, .012], [-.245, .075]], [[-.275, .075], [-.275, -.005], [-.36, -.05], [-.36, .075]]]),
    // receiver: behind and under the orb
    side([[-.11, .04], [-.11, .13], [-.02, .145], [.03, .115], [.05, .03], [.12, -.012], [.235, .0], [.285, .05], [.285, .0], [.235, -.045], [.02, -.04], [-.02, .0]], .07),
    side([[-.035, .01], [.022, .01], [-.005, -.125], [-.066, -.125]], .044),                                       // grip
    put(tube(.034, .03, .36), 0, BY, .42), put(tube(.04, .04, .05), 0, BY, .262), put(tube(.041, .037, .05), 0, BY, .605),   // barrel, collar, crown
    // the bit of the key: teeth hanging under the muzzle
    side([[.485, .07], [.485, -.072], [.516, -.072], [.516, -.02], [.532, .0], [.548, -.02], [.548, -.05], [.578, -.05], [.578, -.02], [.588, .0], [.598, -.02], [.598, -.072], [.628, -.072], [.628, .07]], .034, [], .004),
    // scope: rings, tube, bell
    put(tube(.031, .031, .2), 0, .212, .0), put(tube(.032, .046, .05), 0, .212, .12), put(tube(.046, .046, .022), 0, .212, .156), put(tube(.041, .034, .045), 0, .212, -.115),
    side([[-.055, .13], [-.055, .2], [-.03, .2], [-.03, .13]], .03), side([[.03, .1], [.03, .2], [.055, .2], [.055, .1]], .026), put(tube(.014, .014, .03), 0, .252, .0, PI / 2),
  ];
  const deep = [
    side([[.03, -.03], [.1, -.03], [.1, -.044], [.085, -.095], [.04, -.095], [.03, -.04]], .04),                       // a stubby magazine
    side([[-.405, .088], [-.42, .078], [-.42, -.088], [-.405, -.096]], .052, [], .004),                               // butt plate
    ...[[-.005, .0], [.03, -.018]].map(([z, y]) => new THREE.BoxGeometry(.008, .03, .008).translate(0, y - .02, z)),
  ];
  // ---- silver: crescent claw that holds the orb, and two bands on the stock
  const claw = [];
  { const n = 12, a0 = PI * .5, a1 = PI * 1.42, R0 = .1, pts = [], inn = [];
    for (let i = 0; i <= n; i++) { const k = i / n, a = a0 + (a1 - a0) * k, w = Math.sin(k * PI) * .036; pts.push([.135 + Math.cos(a) * (R0 + w), BY + Math.sin(a) * (R0 + w)]); inn.unshift([.135 + Math.cos(a) * (R0 - .004), BY + Math.sin(a) * (R0 - .004)]); }
    for (const s of [-1, 1]) claw.push(side(pts.concat(inn.slice(1, -1)), .026, [], .004).translate(s * .042, 0, 0)); }
  const silver = [...claw, put(new THREE.BoxGeometry(.06, .02, .05), 0, .106, -.2)];
  // ---- the void spike: out of the crown, a long needle with a violet edge
  const spike = [put(tube(.03, .02, .05, 14), 0, BY, .65), put(tube(.02, .0008, .17, 14), 0, BY, .758)];
  // the stock is drawn long and squeezed short, so it sits at Phoenix's shoulder and not out of his back
  const squeeze = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < -.1) p.setZ(i, -.1 + (z + .1) * .6); } return g; };
  const G = { gold: merge(gold.map(g => squeeze(g))), deep: merge(deep.map(squeeze)), silver: merge(silver.map(squeeze)), spike: merge(spike), orb: new THREE.SphereGeometry(.088, 30, 22) };
  G.ink = outline([hull(G.gold, .0042), hull(G.deep, .0042), hull(G.silver, .0042)]); G.spikeV = hull(G.spike, .0046); G.orbV = new THREE.SphereGeometry(.0945, 30, 22);
  // floating rings, big to small toward the muzzle
  G.rings = [[.3, .046, .03, .03], [.348, .04, .025, .026], [.392, .036, .02, .022], [.43, .034, .015, .018], [.463, .0335, .012, .015]].map(([z, r, w, d]) => { const g = merge([ringG(r, w, d)]); return { z, g, o: outline([hull(g, .004)]) }; });
  const link = merge([new THREE.TorusGeometry(.022, .0075, 5, 8).scale(.72, 1.25, 1)]); G.link = link; G.linkO = outline([hull(link, .0035)]);
  const big = merge([ringG(.03, .015, .02)]); G.big = big; G.bigO = outline([hull(big, .0035)]);
  const charm = merge([ringG(.012, .006, .008), ...[0, 1].map(i => put(new THREE.ConeGeometry(.008, .034, 4), 0, i ? -.032 : .032, 0, i ? PI : 0))]); G.charm = charm; G.charmO = outline([hull(charm, .0028)]);
  // the keyhole, lit from behind, on both ends of the scope
  { const s = new THREE.Shape(); s.absarc(0, .009, .0115, -PI * .28, PI * 1.28, false); s.lineTo(-.011, -.022); s.lineTo(.011, -.022); G.hole = new THREE.ShapeGeometry(s, 12); G.lens = new THREE.CircleGeometry(.037, 10); }
  // the swirl round the orb: three thin violet arcs
  G.swirl = merge([0, 1, 2].map(i => new THREE.TorusGeometry(.099, .0022, 5, 26, PI * .8).rotateX(i * 1.1 + .4).rotateY(i * 2.1)));
  return C = { G, M };
}

export function buildVoidKey() {
  const { G, M } = parts(), g = new THREE.Group(), mk = (geo, m, p = g) => { const o = new THREE.Mesh(geo, m); p.add(o); return o; };
  mk(G.gold, M.gold); mk(G.deep, M.deep); mk(G.silver, M.silver); mk(G.ink, M.ink); mk(G.spike, M.black);
  const sv = mk(G.spikeV, M.violet.clone());
  const orb = new THREE.Group(); orb.position.set(0, BY, .135); g.add(orb); mk(G.orb, M.black, orb); const ov = mk(G.orbV, M.violet.clone(), orb), sw = mk(G.swirl, M.glow, orb);
  for (const [z, ry] of [[.1675, 0], [-.1385, PI]]) { const l = mk(G.lens, M.black); l.position.set(0, .212, z); l.rotation.y = ry; if (ry) l.scale.setScalar(.95); const h = mk(G.hole, M.glow); h.position.set(0, .212, z + (ry ? -.002 : .002)); h.rotation.y = ry; }
  const rings = G.rings.map(r => { const o = mk(r.g, M.silver); mk(r.o, M.ink, o); o.position.set(0, BY, r.z); return { o, z: r.z, kick: 0 }; });
  // chain: links hang off the stock, then the big ring and a little star charm
  const chain = []; let at = g;
  for (let i = 0; i < 4; i++) { const j = new THREE.Group(); if (i) j.position.y = -.044; else j.position.set(0, -.086, -.265); at.add(j); const geo = i === 3 ? [G.big, G.bigO, -.04] : [G.link, G.linkO, -.024], o = mk(geo[0], M.silver, j); mk(geo[1], M.ink, o); o.position.y = geo[2]; o.rotation.y = i % 2 ? PI / 2 : 0; chain.push(j); at = j; }
  const ch = new THREE.Group(); ch.position.set(0, -.07, 0); at.add(ch); { const o = mk(G.charm, M.silver, ch); mk(G.charmO, M.ink, o); o.position.y = -.05; }
  chain.push(ch);
  let heat = 0, was = 0, sway = 0;
  return {
    g, muzzle: [.845, BY],
    kick() { heat = 1; was = 0; rings.forEach((r, i) => { r.wait = i * .022; }); sway += .5; },
    update(dt, t, firing) {
      heat = Math.max(firing ? .55 : 0, heat - dt * 2.4); was += dt; sway *= Math.exp(-dt * 3);
      rings.forEach((r, i) => {   // the rings float, turn, and jump forward one after the other with each shot
        if (r.wait >= 0 && was >= r.wait) { r.kick = 1; r.wait = -1; } r.kick *= Math.exp(-dt * 13);
        r.o.rotation.set(Math.sin(t * 1.7 + i) * .07, Math.cos(t * 1.4 + i * 1.3) * .07, t * (i % 2 ? -1 : 1) * (.7 + heat * 5)); r.o.position.z = r.z + r.kick * .022; r.o.scale.setScalar(1 + r.kick * .12);
      });
      const p = 1 + Math.sin(t * 3) * .18 + heat * 1.3; ov.material.color.set(0x8a2bff).multiplyScalar(1.4 * p); sv.material.color.copy(ov.material.color); ov.scale.setScalar(1 + heat * .035 + Math.sin(t * 3) * .006);
      sw.rotation.set(t * 1.1, t * (1.6 + heat * 4), t * .6);
      chain.forEach((c, i) => { c.rotation.x = Math.sin(t * 2.1 - i * .7) * (.08 + sway * .3) + sway * .12; c.rotation.z = Math.sin(t * 1.6 - i * .6) * .07; });
    },
  };
}

export function boltGeo() { // a little key flying tip first
  const bit = new THREE.BoxGeometry(.03, .09, .035), g = merge([tube(.02, .004, .62, 6), new THREE.TorusGeometry(.075, .022, 5, 10).rotateY(PI / 2).translate(0, 0, -.37), bit.clone().translate(0, -.05, .1), bit.translate(0, -.04, .17)]);
  return g;
}
export function tracerGeo(hex, r, a = 1) {
  const g = new THREE.CylinderGeometry(r, r * .12, 1, 7, 6, true).rotateX(PI / 2).translate(0, 0, .5), p = g.attributes.position, c = new Float32Array(p.count * 4), k = new THREE.Color(hex);
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); c[i * 4] = k.r; c[i * 4 + 1] = k.g; c[i * 4 + 2] = k.b; c[i * 4 + 3] = a * Math.pow(Math.max(0, z), 1.3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
