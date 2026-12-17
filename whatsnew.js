// What's New (REVIEW item 67): a one-time card about the new things, three road signs that point the way,
// and one jet flyby over Phoenix in the first minute of free play.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const TAU = Math.PI * 2;
const SEEN_KEY = 'phoenix.whatsnew';
const EDITION = '2026-12-17';         // bump to show the card again after the next big update
let X = null, signs = [], cardT = 0, flyT = -1, seen = null;

function loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch (_) { return {}; } }
function saveSeen() { try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (_) { } }

// one arrow board: front reads "NAME 140 m ▶" (pointing at the place), back reads "◀ NAME 140 m"
function boardTex(name, dist, col, back) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#1b1430'; g.fillRect(0, 0, 512, 96); g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
  g.fillStyle = col; g.font = '700 34px system-ui, sans-serif'; g.textBaseline = 'middle';
  const d = dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist / 10) * 10 + ' m';
  if (back) { g.textAlign = 'left'; g.fillText('◀', 18, 50); g.fillText(name, 66, 50); g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(d, 494, 50); }
  else { g.textAlign = 'right'; g.fillText('▶', 494, 50); g.fillText(name, 446, 50); g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(d, 18, 50); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function buildSign(at, dests) {
  const grp = new THREE.Group(); grp.position.set(at.x, 0, at.z);
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: .85 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, 5.4, 8), wood); post.position.y = 2.7; post.castShadow = true; grp.add(post);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffd23f, emissiveIntensity: .6 })); cap.position.y = 5.5; grp.add(cap);
  const edge = new THREE.MeshStandardMaterial({ color: 0x1b1430, roughness: .7 });
  dests.forEach((d, i) => {
    const dx = d.pos.x - at.x, dz = d.pos.z - at.z, dist = Math.hypot(dx, dz);
    const front = new THREE.MeshStandardMaterial({ map: boardTex(d.name, dist, d.col, false), emissive: 0xffffff, emissiveIntensity: .28, roughness: .8 });
    front.emissiveMap = front.map;
    const back = new THREE.MeshStandardMaterial({ map: boardTex(d.name, dist, d.col, true), emissive: 0xffffff, emissiveIntensity: .28, roughness: .8 });
    back.emissiveMap = back.map;
    // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, .8, .12), [edge, edge, edge, edge, front, back]);
    const piv = new THREE.Group(); piv.position.y = 4.4 - i * 1.0; piv.rotation.y = Math.atan2(-dz, dx);
    b.position.x = 2.2; b.castShadow = true; piv.add(b); grp.add(piv);
  });
  X.scene.add(grp); X.obstacles.push({ x: at.x, z: at.z, r: .35 });
  return grp;
}

export function initWhatsNew(ctx) {
  X = ctx; seen = loadSeen();
  const T = (h, r) => ({ x: Math.sin(h / 12 * TAU) * r, z: -Math.cos(h / 12 * TAU) * r });
  const cin = X.CIN && X.CIN.places ? X.CIN.places()[0] : null, fort = X.FT && X.FT.places ? X.FT.places()[0] : null;
  const D = {
    cin: cin && { name: 'PICTURE PALACE', pos: cin.pos, col: '#ffd23f' },
    fort: fort && { name: 'FORT CONFETTI', pos: fort.pos, col: '#ff4fa8' },
    man: { name: 'THE MAN', pos: { x: 0, z: 0 }, col: '#ff9a1f' },
    camp: { name: 'YOUR CAMP', pos: X.CAMP, col: '#46f1ff' },
  };
  const pick = (...k) => k.map(q => D[q]).filter(Boolean);
  for (const s of X.SIGNS) {
    const p = s.at || T(s.h, s.r);
    signs.push(buildSign(p, pick(...s.to)));
  }
}

export function update(dt) {
  if (!X || !X.state.started || X.state.paused || !X.state.landed) { return; }
  if (X.busy()) { cardT = 0; return; }   // a fight, the Ranger pen, the opening mission...: the card waits for 4 calm seconds
  // the card: once per edition, a few seconds into free play
  if (seen.card !== EDITION) {
    cardT += dt;
    if (cardT > 4) {
      seen.card = EDITION; saveSeen();
      X.modal('New in the Dusty City!',
        '🚲 Rocket bikes: every bike is yours to ride, even the cyclists will lend theirs. Press Space to light the rockets and Space again in the air for tricks.\n\n' +
        '🎬 The Phoenix Picture Palace: an open-air cinema at 7:07, between your camp and the Man. Sit down, pick a film, or bring your own.\n\n' +
        '🎖️ Fort Confetti: way out at the 7:12 corner, past the dinosaur. Fly paint jets, helicopters and bombers, and drive Splat Tanks.\n\n' +
        '🥚 Secrets: the city is full of hidden surprises. Your phone has a new Secrets tab to keep track.',
        'Let’s go!', () => { flyT = 0; });
    }
    return;
  }
  // the first flyby: once per edition, in the first minute after the card
  if (seen.fly !== EDITION && X.FT && X.FT.flyby) {
    if (flyT < 0) flyT = 0;
    flyT += dt;
    if (flyT > 25 && X.FT.flyby()) { seen.fly = EDITION; saveSeen(); }
  }
}

export const _dbg = { get signs() { return signs; }, get seen() { return seen; }, reset() { seen = {}; saveSeen(); cardT = 0; flyT = -1; } };
