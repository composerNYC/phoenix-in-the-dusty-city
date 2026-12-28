// The view behind the start screen: golden hour, Phoenix sitting on a beam high over the city, the camera turning slowly
// around him. It borrows the clock, Phoenix and the camera, the way the opening film does; end() gives everything back
// before the game starts, so a saved week never notices.
//   init(ctx)   ctx = { world: () => the opening film's context (inCtx: state, P, camera, player, world(dt), restPose()), play, scene, touch }
//   start()     when the menu opens        end()   before the game or the film starts        frame(dt)   every menu frame
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const HOUR = 17.42, FOV = 36, SEAT = { x: 158, y: 33, z: -92 };       // on the side of the city from which the sun goes down behind the Man
const lessMotion = matchMedia('(prefers-reduced-motion:reduce)');
let X = null, keep = null, perch = null, t = 0;
const D = new THREE.Vector3(), R = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), L = new THREE.Vector3();
export const S = { on: false, face: 1.3, dist: 5.4, lift: .5, out: .62, yaw: .05 };   // open to tests

export function init(ctx) { X = ctx; }

// a lookout: a round painted deck on top of a mast, a lantern and two strings of flags. Only there while the menu is
function build() {
  const g = new THREE.Group(), M = (geo, col, x, y, z, o) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: .85 }, o))); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const wood = 0x9a6440, dark = 0x5b3a2c, cols = [0xf0559b, 0xffc93c, 0x2bb3c0, 0xff6b35, 0x8a5bd6];
  { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); for (let i = 0; i < 9; i++) { q.fillStyle = ['#a06a45', '#8d5a3b', '#96623f'][i * 7 % 3]; q.fillRect(i * 28.5, 0, 28.5, 256); q.fillStyle = 'rgba(60,24,40,.7)'; q.fillRect(i * 28.5 - 1.5, 0, 3, 256); q.fillStyle = 'rgba(255,225,180,.12)'; for (let j = 0; j < 4; j++) q.fillRect(i * 28.5 + 5 + j * 6, (i * 53 + j * 71) % 180, 1.5, 90); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; M(new THREE.CylinderGeometry(1.0, 1.0, .1, 48), 0xffffff, 0, -.05, 0, { map: t }); }   // planks
  M(new THREE.CylinderGeometry(1.0, .93, .2, 40, 1, true), 0xf0559b, 0, -.16, 0, { side: THREE.DoubleSide }); M(new THREE.TorusGeometry(1.0, .035, 8, 48), 0xffc93c, 0, -.06, 0).rotation.x = Math.PI / 2; M(new THREE.TorusGeometry(.93, .03, 8, 48), 0xffc93c, 0, -.26, 0).rotation.x = Math.PI / 2;
  M(new THREE.CylinderGeometry(.9, .2, .8, 24), dark, 0, -.68, 0); M(new THREE.CylinderGeometry(.17, .42, SEAT.y, 14), wood, 0, -SEAT.y / 2 - .9, 0);
  for (let i = 0; i < 5; i++) M(new THREE.TorusGeometry(.215, .035, 6, 20), 0xe8cf9a, 0, -1.12 - i * .07, 0).rotation.x = Math.PI / 2;   // rope
  // the lantern hangs off the edge
  const lx = Math.sin(-2.3) * 1.12, lz = Math.cos(-2.3) * 1.12, ly = -.72; M(new THREE.CylinderGeometry(.012, .012, .42, 5), dark, lx, -.32, lz); M(new THREE.ConeGeometry(.17, .14, 8), dark, lx, ly + .22, lz); M(new THREE.CylinderGeometry(.14, .14, .04, 8), dark, lx, ly - .17, lz);
  M(new THREE.CylinderGeometry(.11, .11, .3, 10), 0xffb04a, lx, ly, lz, { emissive: 0xff9a30, emissiveIntensity: 2.2 });
  // flags on two lines running down into the city
  const flags = g.userData.flags = [], tri = new THREE.Shape(); tri.moveTo(-.15, 0); tri.lineTo(.15, 0); tri.lineTo(0, -.36); const fg = new THREE.ShapeGeometry(tri);
  for (const dir of [.35, -2.75]) { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector3(Math.sin(dir) * (1 + u * 16), -.3 - u * 9 - Math.sin(u * Math.PI) * 1.4, Math.cos(dir) * (1 + u * 16))); }
    const c = new THREE.CatmullRomCurve3(pts); M(new THREE.TubeGeometry(c, 40, .012, 4), dark, 0, 0, 0);
    for (let i = 1; i < 26; i++) { const p = c.getPointAt(i / 27), f = M(fg, cols[i % 5], p.x, p.y, p.z, { side: THREE.DoubleSide }); f.castShadow = false; f.rotation.y = dir + Math.PI / 2; flags.push(f); } }
  g.visible = false; X.scene.add(g); return g;
}

// seen from the side, the crest can stand a hand above the hair: here it is let down onto it (and put back in end())
let crest = null;
function settleCrest(c) {
  crest = []; if (!c.crest || !c.crest.length) return; c.g.updateMatrixWorld(true);
  const f = c.crest[Math.floor(c.crest.length / 2)].f, p = f.getWorldPosition(new THREE.Vector3()), ray = new THREE.Raycaster(p, new THREE.Vector3(0, -1, 0), 0, 1), body = []; c.model.traverse(m => { if (m.isMesh && m.visible && /Head|Merged/.test(m.name)) body.push(m); });
  let hit = null; try { hit = ray.intersectObjects(body, false)[0]; } catch (_) {} if (!hit || hit.distance < .08) return;
  for (const k of c.crest) { const o = k.f, w = o.getWorldPosition(new THREE.Vector3()); crest.push([o, o.position.clone()]); w.y -= hit.distance + .05; o.position.copy(o.parent.worldToLocal(w)); }
}

export function start() {
  if (S.on || !X) return; const C = X.world(), { state, P, player, camera } = C, g = player.g;
  keep = { time: state.time, pos: P.pos.clone(), heading: P.heading, gpos: g.position.clone(), rot: g.rotation.clone(), vis: g.visible, fov: camera.fov, near: camera.near };
  if (!perch) perch = build();
  state.time = Math.floor(state.time / 24) * 24 + HOUR; S.on = true; t = 0; perch.visible = true; g.visible = true;
}
export function end() {
  if (!S.on) return; S.on = false; const C = X.world(), { state, P, player, camera } = C, g = player.g, K = keep; keep = null;
  state.time = K.time; P.pos.copy(K.pos); P.heading = K.heading; g.position.copy(K.gpos); g.rotation.copy(K.rot); g.visible = K.vis; camera.fov = K.fov; camera.near = K.near; camera.updateProjectionMatrix(); perch.visible = false; if (crest) for (const [f, was] of crest) f.position.copy(was); crest = null; C.restPose();
}
export function frame(dt) {
  if (!S.on || document.body.matches('.cover-teaser,.cover-bible')) return; t += dt;
  const C = X.world(), { P, player, camera } = C, g = player.g, still = document.body.classList.contains('calm') || lessMotion.matches;
  // the camera swings a little way round him and back in about two minutes; he keeps his place on the screen
  const yaw = S.yaw + (still ? 0 : Math.sin(t * .05) * .13), base = Math.atan2(-SEAT.x, -SEAT.z) + yaw, fov = FOV, asp = camera.aspect;
  D.set(Math.sin(base), 0, Math.cos(base)); R.crossVectors(D, UP).normalize();
  const face = Math.atan2(-SEAT.x, -SEAT.z) + S.face + yaw * .45;          // he looks along the street of light, over his shoulder a little
  P.pos.set(SEAT.x, SEAT.y, SEAT.z); P.heading = face; g.position.set(SEAT.x + Math.sin(face) * S.out, SEAT.y - S.lift, SEAT.z + Math.cos(face) * S.out); g.rotation.set(0, face, 0);
  X.play(player, 'Sit_Chair_Idle', .3); player.mixer.update(dt); if (!crest) settleCrest(player);
  perch.position.set(SEAT.x, SEAT.y, SEAT.z); perch.rotation.y = base; if (!still) perch.userData.flags.forEach((f, i) => { f.rotation.x = .25 * Math.sin(t * 2.1 + i * .9); });
  // his place: right of the words, further right on a small screen where the words are wide
  const hw = Math.tan(fov * Math.PI / 360) * S.dist, small = innerHeight < 520, nx = asp < 1.05 ? .3 : small ? .62 : .4, ny = asp < 1.05 ? -.45 : -.16;
  camera.position.set(SEAT.x, SEAT.y + .72, SEAT.z).addScaledVector(D, -S.dist).addScaledVector(R, -nx * hw * asp).addScaledVector(UP, -ny * hw + (still ? 0 : Math.sin(t * .21) * .03));
  L.copy(camera.position).add(D); L.y -= .045; camera.lookAt(L);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  C.world(dt, false);
}
