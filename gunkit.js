// gunkit.js — stylized 3D art-blaster kit for "Phoenix in the Dusty City"
// Chunky bevelled hard-surface parts, glossy two-tone paint with the artist's pattern,
// gunmetal, rubber grips, glowing cores, attachments, and fire effects.
//
// export buildGun3D(spec) -> { root, update(t, dt, pose), fire(t), muzzle, len }
// export buildGun3D(spec, { game: true, scale }) -> { g, muzzle, update(dt, t, firing, heat) }  (grip top = origin, barrel +Z, meters)
//   spec: { n, c (family S R P G L B H T), m (mode), col, r (rarity C R E L), j (index inside family) }
//   root: Object3D, centered and scaled so the gun is about 2 units long, barrel +X.
//   pose: { yaw, pitch, roll, idle } (radians; idle = bob and sway on/off)
// export GUN_STYLE: per-gun motif, ammo glyph and accent tables (by gun name)
// Units inside the model are ~decimeters; grip top at the origin.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';

const PI = Math.PI, DS = THREE.DoubleSide;

export const GUN_STYLE = {
  // the families: drips = Splatterwork, bigdots = Confetti Dots, doodle = Doodle, halftone = Halftone, shapes = Shapes,
  // daydream = Daydream, mirage = Mirage, facets = Facets, quilt = the patchwork camp
  motif: {'Splatter Blaster':'drips','Bubble Gun':'daydream','Pointillist Pea-Shooter':'dots','Scream Pistol':'wavy','Kazoo Derringer':'stripes','Glowstick Flare Pistol':'doodle','Noodle Cup Snapper':'stripes','Starry Night Rifle':'swirl','Great Wave Rifle':'wave','Water Lily Marksman':'flower','Golden Kiss Longrifle':'gold','Patchwork Rifle':'quilt','Flower Crown Repeater':'flower','Dot Repeater':'bigdots','Silly Stringer':'doodle','Tag Sprayer':'drips','Dust Devil Sprayer':'wavy','Paper Scrap Sprayer':'shapes','Misting Fan SMG':'dots','Glitter Shotgun':'glitter','Facets Scattergun':'facets','Pillow Blunderbuss':'stripes','Sunflower Double-Barrel':'flower','Foam Party Cannon':'bigdots','Wildflower Scattergun':'flower','POW! Launcher':'halftone','Firework Launcher':'glitter','Water Balloon Mortar':'dots','Mirrorball Lobber':'gold','Toy Box Bouncer':'shapes','Piñata Popper':'stripes','Neon Beam':'doodle','EL-Wire Whip':'doodle','Watercolor Hose':'wavy','Laser Show Projector':'doodle','Prism Splitter':'facets','Lullaby Lamp':'daydream','Confetti Minigun':'glitter','Drowsy Hour Cannon':'mirage','Art Car Horn Cannon':'stripes','Bass Drop Subwoofer':'wavy','Origami Crane Gatling':'facets','Drip Bucket Trebuchet':'drips','Phoenix Feather':'flame','Porta-Potty Decoy':'stripes','Cardboard Stand-In':'halftone','Hammock Net Launcher':'stripes','Lantern Drone':'dots','Mirage Mirror':'mirage','Hug Bear Mine':'dots'},
  glyphByMotif: {drips:'blob',daydream:'bubble',dots:'dot',wavy:'ring',stripes:'dot',doodle:'diamond',swirl:'star',wave:'blob',flower:'petal',gold:'diamond',quilt:'square',bigdots:'dot',shapes:'shard',glitter:'star',facets:'shard',halftone:'star',mirage:'ring',flame:'flame'},
  glyph: {'Water Balloon Mortar':'bubble','Foam Party Cannon':'bubble','Hug Bear Mine':'ring','Firework Launcher':'flame','Origami Crane Gatling':'shard','Piñata Popper':'star'},
  ground: {'Starry Night Rifle':'#2c4fa8'},   // the paint under the pattern, where it is not the colour of the shots
  accent: {'Golden Kiss Longrifle':'#8a3b12','Phoenix Feather':'#ffd23f','Patchwork Rifle':'#2f9e8f','Starry Night Rifle':'#ffc93a','Drowsy Hour Cannon':'#6a5ac8','Facets Scattergun':'#46d8ff','Splatter Blaster':'#8a5bff','Neon Beam':'#ff4fa8','POW! Launcher':'#ff6b35','Dot Repeater':'#ffd23f','Sunflower Double-Barrel':'#7a4b12','Mirrorball Lobber':'#ff4fd8','Pillow Blunderbuss':'#ff7aa8','Origami Crane Gatling':'#e0352b'}
};

// ------------------------------------------------------------ colour
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = h => { const c = rgb(h); return (.299 * c[0] + .587 * c[1] + .114 * c[2]) / 255; };
function shift(h, deg) {
  const [r, g, b] = rgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let H = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); H = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; }
  H = ((H + deg) % 360) / 360; s = Math.max(s, .7); const L = .55, q = L + s - L * s, p = 2 * L - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return hex([f(H + 1 / 3), f(H), f(H - 1 / 3)].map(v => v * 255));
}

// ------------------------------------------------------------ textures
// Every pattern is stretched a hair so that a whole number of repeats fits the picture: no seams along the gun.
function svgPattern(m, ink, acc) {
  const P = (w, h, body, k = 2.2) => { const f = v => 256 / (Math.max(1, Math.round(256 / (v * k))) * v); return `<pattern id="p" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="scale(${f(w)} ${f(h)})">${body}</pattern>`; };
  const line = (d, c, w = 2.6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, W = '#fff4e0';
  // a thrown splat: a round heart with fat fingers and loose drops
  const splat = (x, y, r, c, a0) => `<g fill="${c}"><circle cx="${x}" cy="${y}" r="${r}"/>${[0, 1, 2, 3, 4, 5, 6].map(i => { const a = a0 + i * .9, k = 1.25 + (i * 37 % 5) * .16; return `<path d="M${x} ${y}L${x + Math.cos(a) * r * k} ${y + Math.sin(a) * r * k}" stroke="${c}" stroke-width="${r * .5}" stroke-linecap="round"/>${i % 2 ? `<circle cx="${x + Math.cos(a) * r * (k + .7)}" cy="${y + Math.sin(a) * r * (k + .7)}" r="${r * .2}"/>` : ''}`; }).join('')}</g>`;
  switch (m) {
    case 'dots': return P(12, 12, `<circle cx="6" cy="6" r="2.2" fill="${ink}"/>`);
    // hole-punch confetti: rounds, half rounds and the odd little ring, no two rows alike
    case 'bigdots': return P(44, 40, `<circle cx="8" cy="9" r="5" fill="${W}"/><path d="M20 6a5 5 0 0 1 8 6z" fill="${acc}"/><circle cx="38" cy="14" r="2.6" fill="${ink}"/><circle cx="17" cy="27" r="3.4" fill="none" stroke="${W}" stroke-width="2"/><circle cx="31" cy="30" r="5.6" fill="${acc}"/><circle cx="6" cy="34" r="2.2" fill="${ink}"/><path d="M36 26a4 4 0 0 1 5 6z" fill="${W}"/>`, 2);
    // dots that fade like a cheap print, with a burst that slipped out of its outline
    case 'halftone': { let o = ''; for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) o += `<circle cx="${i * 8 + (j % 2 ? 6 : 2)}" cy="${j * 8 + 4}" r="${3.3 - j * .52}" fill="${acc}"/>`; const st = (R, r) => [...Array(16)].map((_, i) => { const a = i / 16 * PI * 2, q = i % 2 ? r : R; return `${(32 + Math.cos(a) * q).toFixed(1)},${(33 + Math.sin(a) * q).toFixed(1)}`; }).join(' '); return P(64, 48, o + `<polygon points="${st(15, 9)}" fill="${W}"/><polygon points="${st(15, 9)}" transform="translate(-2.4 -1.6)" fill="none" stroke="#5a2a4a" stroke-width="1.8" stroke-linejoin="round"/>`, 2); }
    case 'swirl': return P(44, 36, line('M16 17m-3 0a3 3 0 1 1 3 3a6.5 6.5 0 1 1 6.5-6.5a10 10 0 0 1-10 10', ink, 2.4) + line('M26 26q7-6 16 0M28 31q6-4 13 0', ink, 1.8) + `<circle cx="36" cy="10" r="6.4" fill="${acc}" opacity=".35"/><circle cx="36" cy="10" r="3.6" fill="${acc}"/><circle cx="5" cy="30" r="2.2" fill="${acc}"/><circle cx="4" cy="4" r="1.3" fill="#fff"/>`, 2);
    case 'wave': return P(32, 16, `<path d="M0 12Q8 0 16 10T32 12" fill="none" stroke="${ink}" stroke-width="2.4"/><circle cx="14" cy="6" r="1.6" fill="#fff"/>`);
    case 'wavy': return P(24, 10, `<path d="M0 5Q6-1 12 5T24 5" fill="none" stroke="${ink}" stroke-width="1.8"/>`);
    case 'gold': return P(14, 14, `<rect x="1" y="1" width="5" height="5" fill="${ink}"/><circle cx="10.5" cy="10.5" r="2.4" fill="${acc}"/><rect x="8" y="2" width="3" height="3" fill="#fff" opacity=".6"/>`);
    case 'flower': return P(26, 26, `<g transform="translate(13 13)" fill="${ink}">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="3.2" ry="5.4" transform="rotate(${a}) translate(0 -5)"/>`).join('')}<circle r="2.8" fill="${acc}"/></g>`);
    case 'stripes': return P(16, 16, `<path d="M-4 4L4 -4M-4 20L20 -4M12 20L20 12" stroke="${ink}" stroke-width="5"/>`);
    case 'drips': return P(72, 60, splat(18, 17, 6.5, acc, .3) + splat(52, 38, 8, '#ff4fa8', 1.1) + splat(24, 46, 4.6, W, .7) + splat(58, 11, 3.8, '#2ec8b0', 2) + `<circle cx="38" cy="26" r="1.7" fill="${W}"/><circle cx="6" cy="36" r="2" fill="#ff4fa8"/>`, 1.8);
    // cut stones, each with its own lit side
    case 'facets': { const g = (x, y, s, a, b, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-10L9-3L0 11Z" fill="${a}"/><path d="M0-10L-9-3L0 11Z" fill="${b}"/><path d="M0-10L9-3L0 0L-9-3Z" fill="${c}"/></g>`; return P(52, 44, g(13, 13, 1, acc, '#8a6bff', '#fff') + g(38, 31, 1.15, '#8a6bff', '#ff8ad0', '#e8fbff') + g(38, 8, .55, '#fff', acc, '#ffe9a0') + g(12, 36, .6, '#ff8ad0', '#fff', acc), 2); }
    case 'glitter': return P(18, 18, `<path d="M5 1L6 4L9 5L6 6L5 9L4 6L1 5L4 4Z" fill="#fff"/><path d="M13 9L14 12L17 13L14 14L13 17L12 14L9 13L12 12Z" fill="${acc}"/>`);
    // the margin of a schoolbook: a loop the loop, a sun, an arrow that knows where it is going, a snail, a boat
    case 'doodle': return P(84, 64, line('M4 14C12 2 20 4 16 12S6 20 14 20S28 8 34 12', ink) + line('M50 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0M56 2v-1M56 22v2M45 12h-2M67 12h2M48.500 4.500l-1.500-1.500M63.500 4.500l1.500-1.500M48.500 19.500l-1.500 1.500M63.500 19.500l1.500 1.500', acc, 2.2) + line('M6 36L12 30L18 36L24 30L30 36L36 31M31 29.500L36.500 31L34 36', acc) + line('M50 42h22c-2 6-4 8-11 8s-9-2-11-8zM61 42V28l9 10h-9', ink) + line('M8 58h18M18 57a5 5 0 1 1 5-5a3 3 0 1 1-3 3M26 58c4 0 3-6 5-8', ink) + line('M76 6v6M73 9h6M42 52v5M39.500 54.500h5', acc, 2), 1.55);
    // things from the bottom of the toy box
    case 'shapes': return P(60, 48, `<path d="M4 18a9 9 0 0 1 18 0z" fill="${acc}"/><path d="M34 20L43 5L52 20Z" fill="${ink}"/>${line('M8 28v16M18 28v16M8 32h10M8 37h10M8 42h10', W)}<path d="M32 32a8 8 0 1 0 14 7a7 7 0 0 1-14-7z" fill="${W}"/><circle cx="54" cy="34" r="3" fill="${acc}"/><circle cx="27" cy="8" r="2.4" fill="${W}"/>`, 1.8);
    case 'quilt': { const c = [mix(ink, '#ffffff', .2), acc, W, '#ff9a6a', mix(acc, '#ffffff', .5), '#8a5a9a', ink, '#ffd98a', '#c8506a']; let o = ''; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const q = c[(i * 4 + j * 5) % 9]; o += `<rect x="${i * 16}" y="${j * 16}" width="16" height="16" fill="${q}"/>${(i + j) % 2 ? `<path d="M${i * 16} ${j * 16 + 16}l8-16l8 16z" fill="${c[(i + j * 2 + 3) % 9]}" opacity=".8"/>` : `<circle cx="${i * 16 + 8}" cy="${j * 16 + 8}" r="3" fill="${c[(i * 2 + j + 4) % 9]}"/>`}<path d="M${i * 16 + 1.500} ${j * 16 + 1.500}h13v13h-13z" fill="none" stroke="#fff4e0" stroke-width=".9" stroke-dasharray="2.200 1.800"/>`; } return P(48, 48, o, 1.8); }
    // clouds that dozed off, and the kite that got away
    case 'daydream': { const cl = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-13 6a6 6 0 0 1 1-11.500a8 8 0 0 1 14-3a6.500 6.500 0 0 1 9 5a5 5 0 0 1 1 9.500z" fill="#fffaf0"/>${line('M-6.500-.500q2 2 4 0M2.500-.500q2 2 4 0', '#5a5a9a', 1.3)}<path d="M-1.500 2.600a1.500 1.500 0 1 0 3 0" fill="#ff9ab0"/></g>`; return P(74, 56, cl(18, 16, 1) + cl(55, 42, .8) + `<path d="M52 6l7 7l-7 10l-7-10z" fill="${acc}"/>` + line('M52 23q-7 3-4 7t-5 7', acc, 1.5) + `<circle cx="22" cy="42" r="4" fill="none" stroke="#fffaf0" stroke-width="1.600"/><circle cx="31" cy="35" r="2" fill="none" stroke="#fffaf0" stroke-width="1.300"/>`, 1.7); }
    // heat shimmer over warm sand, and an afternoon sun sitting down in it
    case 'mirage': return P(64, 44, `<path d="M18 22a12 12 0 0 1 24 0z" fill="#ffefc0"/>${[-1.250, -.65, 0, .65, 1.250].map(a => line(`M${30 + Math.sin(a) * 15} ${22 - Math.cos(a) * 15}L${30 + Math.sin(a) * 18.500} ${22 - Math.cos(a) * 18.500}`, '#ffefc0', 2)).join('')}${line('M0 27q8-4 16 0t16 0t16 0t16 0', acc)}${line('M6 33q8-3.500 16 0t16 0t16 0', '#ffefc0', 2)}${line('M0 40q8-4 16 0t16 0t16 0t16 0', acc, 2)}`, 1.7);
    case 'flame': return P(22, 26, `<path d="M11 2C17 10 18 16 11 22C4 16 5 10 11 2Z" fill="${acc}"/><path d="M11 10C14 14 14 17 11 20C8 17 8 14 11 10Z" fill="#fff4b0"/>`);
  }
  return P(10, 10, '');
}
const LOUD = { quilt: .95, daydream: .92, halftone: .85, drips: .92, doodle: .8, facets: .85, shapes: .85, bigdots: .9, mirage: .8 };
const PTX = {};   // one picture per paint job, however often the blaster is built
function paintTexture(col, motif, ink, acc) {
  const key = [col, motif, ink, acc].join('|'); if (PTX[key]) return PTX[key];
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.4, .4); t.anisotropy = 4;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256"><defs>${svgPattern(motif, ink, acc)}</defs><rect width="256" height="256" fill="${col}"/><rect width="256" height="256" fill="url(#p)" opacity="${LOUD[motif] || .55}"/></svg>`;
  const img = new Image(); img.onload = () => { x.drawImage(img, 0, 0); t.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return (PTX[key] = t);
}
const TX = {};
function canvasTex(key, draw) {
  if (TX[key]) return TX[key];
  const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (TX[key] = t);
}
const spillTex = () => canvasTex('spill', x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) { const q = i / 8; g.addColorStop(q, `rgba(255,255,255,${((1 - q * q) ** 3).toFixed(3)})`); } x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const glowTex = () => canvasTex('glow', x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const puffTex = () => canvasTex('puff', x => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const starPath = (x, R, r, n, cx = 32, cy = 32) => { x.beginPath(); for (let k = 0; k < n * 2; k++) { const a = PI * k / n - PI / 2, q = k % 2 ? r : R; x.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); } x.closePath(); };
const flashTex = () => canvasTex('flash', x => { starPath(x, 31, 9, 8); const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fill(); });
function glyphTex(k) {
  return canvasTex('g' + k, x => {
    const g = x.createRadialGradient(26, 24, 2, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(1, '#bdbdbd');
    x.fillStyle = g; x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 3; x.lineJoin = 'round';
    x.beginPath();
    if (k === 'star') starPath(x, 28, 12, 5);
    else if (k === 'petal') x.ellipse(32, 32, 28, 13, -.5, 0, PI * 2);
    else if (k === 'square') x.rect(12, 12, 40, 40);
    else if (k === 'shard') { x.moveTo(4, 46); x.lineTo(60, 30); x.lineTo(18, 6); x.closePath(); }
    else if (k === 'diamond') { x.moveTo(32, 3); x.lineTo(54, 32); x.lineTo(32, 61); x.lineTo(10, 32); x.closePath(); }
    else if (k === 'flame') { x.moveTo(60, 32); x.bezierCurveTo(40, 4, 14, 8, 4, 32); x.bezierCurveTo(14, 56, 40, 60, 60, 32); }
    else if (k === 'blob') { x.moveTo(8, 34); x.bezierCurveTo(6, 8, 44, 2, 56, 24); x.bezierCurveTo(62, 46, 36, 62, 20, 54); x.closePath(); }
    else if (k === 'ring') { x.arc(32, 32, 26, 0, PI * 2); x.moveTo(48, 32); x.arc(32, 32, 16, 0, PI * 2, true); }
    else x.arc(32, 32, 26, 0, PI * 2);
    x.fill('evenodd'); x.stroke();
    if (k === 'bubble' || k === 'dot' || k === 'blob') { x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(23, 22, 7, 0, PI * 2); x.fill(); }
  });
}

// ------------------------------------------------------------ geometry helpers
function roundPoly(pts, r) {
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, da / 2.2), rb = Math.min(r, db / 2.2);
    const p1 = [p[0] + (a[0] - p[0]) / da * ra, p[1] + (a[1] - p[1]) / da * ra], p2 = [p[0] + (b[0] - p[0]) / db * rb, p[1] + (b[1] - p[1]) / db * rb];
    if (i === 0) s.moveTo(p1[0], p1[1]); else s.lineTo(p1[0], p1[1]);
    s.quadraticCurveTo(p[0], p[1], p2[0], p2[1]);
  }
  s.closePath(); return s;
}
function extG(pts, depth, r, bev) {
  const d = Math.max(.02, depth - 2 * bev);
  const g = new THREE.ExtrudeGeometry(roundPoly(pts, r), { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 5 });
  g.translate(0, 0, -d / 2); return g;
}

// ------------------------------------------------------------ one skin
// All fixed parts of a gun are welded into two solid meshes: the painted body (it carries the pattern, and the shop's wraps
// replace it) and the fittings (trim, metal, brass, rubber: colour per corner, roughness and metal in uv).
// Both get painted light: bright worn edges on the bevels, violet shade underneath. At night they keep a little of their own light.
const FIT = { trim: [0, .4, .05], metal: [0x747693, .36, .4], dark: [0x33303f, .7, 0], brass: [0xe8ad45, .3, .55] };
let hardM = null;
function hardMat() {
  if (hardM) return hardM;
  hardM = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveIntensity: .13, side: DS }); hardM.name = 'blaster-fittings'; hardM.defines = Object.assign(hardM.defines || {}, { FX_NO_DUST: '' });
  hardM.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFit=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFit;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFit.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFit.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;');
  };
  hardM.customProgramCacheKey = () => 'blaster-fittings'; return hardM;
}
function weld(list, kind, fitOf) {
  const geos = list.map(o => { o.updateMatrix(); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(o.matrix); });
  const n = geos.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), K = kind < 2 ? new Float32Array(n * 3) : null, c = new THREE.Color(); let at = 0;
  let y0 = 1e9, y1 = -1e9; for (const g of geos) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  geos.forEach((g, gi) => {
    const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, f = kind === 1 ? fitOf(list[gi].material) : null; if (f) c.set(f[0]); else c.setRGB(1, 1, 1);
    P.set(p.array, at * 3); N.set(q.array, at * 3); if (!f && u) U.set(u.array, at * 2);
    for (let i = 0; i < p.count; i++) {
      const k = at + i; if (f) { U[k * 2] = f[1]; U[k * 2 + 1] = f[2]; } if (!K) continue;
      const a = Math.abs(q.getZ(i)), b = Math.hypot(q.getX(i), q.getY(i)), ny = q.getY(i), edge = Math.max(0, Math.min(1, (Math.min(a, b) - .22) * 2.4)), h = (p.getY(i) - y0) / Math.max(.01, y1 - y0);
      const up = 1 + edge * (ny > -.2 ? .55 : .12) + (ny > .8 ? .12 : 0), sh = Math.max(0, -ny) * .34 + (1 - h) * .1;
      K[k * 3] = c.r * up * (1 - sh); K[k * 3 + 1] = c.g * up * (1 - sh * 1.18); K[k * 3 + 2] = c.b * up * (1 - sh * .72);
    }
    at += p.count;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (K) g.setAttribute('color', new THREE.BufferAttribute(K, 3)); return g;
}

let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ------------------------------------------------------------ the kit
export function buildGun3D(g, opts = {}) {
  seed = g.n.length * 977 + g.col.charCodeAt(2) * 31 + 7;
  const S = GUN_STYLE, col = S.ground[g.n] || g.col, acc = S.accent[g.n] || shift(col, 150), accL = mix(acc, '#ffffff', .5), accD = mix(acc, '#000000', .45);
  const motif = S.motif[g.n] || 'dots', ink = lum(col) > .62 ? mix(col, '#000000', .35) : mix(col, '#ffffff', .6);
  const trimCol = (g.j % 3 === 1) ? acc : (lum(col) > .8 ? '#4a3f6a' : '#f6ead2');
  const mat = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: paintTexture(col, motif, ink, acc), roughness: .36, metalness: .05, clearcoat: .8, clearcoatRoughness: .18, side: DS, vertexColors: true }),
    trim: new THREE.MeshPhysicalMaterial({ color: trimCol, roughness: .4, metalness: .05, clearcoat: .5, clearcoatRoughness: .3, side: DS }),
    metal: new THREE.MeshStandardMaterial({ color: 0x3d424d, metalness: .85, roughness: .3, side: DS }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d1e24, roughness: .72, side: DS }),
    glow: new THREE.MeshStandardMaterial({ color: accD, emissive: mix(acc, '#ffffff', .16), emissiveIntensity: 1.7, roughness: .3, side: DS }),
    glass: new THREE.MeshPhysicalMaterial({ color: accL, transparent: true, opacity: .3, roughness: .04, clearcoat: 1, depthWrite: false, side: DS }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: .9, roughness: .28 }),
    red: new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })
  };
  mat.paint.emissiveMap = mat.paint.map; mat.paint.emissive.setScalar(.04); mat.paint.emissiveIntensity = 3.6;   // kept under the limit at which a wrap would skip it
  const { paint, trim, metal, dark, glow, glass, brass } = mat;

  const root = new THREE.Group(), norm = new THREE.Group(), kick = new THREE.Group(), model = new THREE.Group(), fx = new THREE.Group();
  root.add(norm); norm.add(kick); kick.add(model); norm.add(fx);
  const mk = (geo, m, x = 0, y = 0, z = 0, par = model) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); par.add(o); return o; };
  const P = (pts, d, m, r = .16, b = .1, par) => mk(extG(pts, d, r, b), m, 0, 0, 0, par);
  const B = (w, h, d, m, x, y, z = 0, r = .08, par) => mk(extG([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, r, Math.min(.07, d / 4, h / 4, w / 4)), m, x, y, z, par);
  const C = (r, len, m, x, y, z = 0, par) => mk(new THREE.CylinderGeometry(r, r, len, 28).rotateZ(PI / 2), m, x, y, z, par);
  const Cz = (r, len, m, x, y, z = 0, par) => mk(new THREE.CylinderGeometry(r, r, len, 24).rotateX(PI / 2), m, x, y, z, par);
  const Cy = (r, len, m, x, y, z = 0, par) => mk(new THREE.CylinderGeometry(r, r, len, 16), m, x, y, z, par);
  const L = (prof, m, x, y, z = 0, par) => mk(new THREE.LatheGeometry(prof.map(([a, r]) => new THREE.Vector2(Math.max(r, .001), a)), 32).rotateZ(-PI / 2), m, x, y, z, par);
  const O = (r, t, m, x, y, z = 0, par) => mk(new THREE.TorusGeometry(r, t, 12, 36).rotateY(PI / 2), m, x, y, z, par);
  const T = (pts, r, m) => mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2] || 0))), 32, r, 10), m);
  let gx = null; // x of the main grip, which the hand holds
  const grip = (x, y = 0, w = .85, h = 1.75, lean = .32, d = .72) => {
    if (gx === null) gx = x;
    P([[x - w / 2, y + .05], [x + w / 2, y + .05], [x + w / 2 - lean, y - h], [x - w / 2 - lean, y - h]], d, dark, .22);
    P([[x - w / 2 + .14, y - .45], [x + w / 2 - .14 - lean * .26, y - .45], [x + w / 2 - .16 - lean * .85, y - h + .32], [x - w / 2 + .12 - lean * .85, y - h + .32]], d + .07, paint, .12, .03);
  };
  const guard = (x, y = 0) => { T([[x + 1.0, y], [x + 1.0, y - .48], [x + .55, y - .7], [x + .08, y - .58]], .07, trim); B(.1, .4, .14, metal, x + .62, y - .22); };
  const barrel = (x, y, len, r = .22, brake = true) => {
    const b = brake ? [[0, r], [len - 1.1, r], [len - 1.1, r * 1.45], [len - .78, r * 1.45], [len - .72, r * 1.2], [len - .55, r * 1.2], [len - .5, r * 1.45], [len - .08, r * 1.45], [len, r * 1.25], [len, 0]] : [[0, r], [len - .1, r], [len, r * .85], [len, 0]];
    L(b, metal, x, y); mk(new THREE.CircleGeometry(r * .7, 20).rotateY(PI / 2), dark, x + len + .01, y, 0);
    return x + len;
  };
  const glowParts = []; // emissive meshes whose material pulses
  const late = []; // parts left out of the size fit (laser lines)
  const anim = { spin: null, pump: null, bubbles: null, blink: [] };
  let mx = 0, my = 0, core = null, kind = 'single', shot = g.c, anchors = null;
  const bl = .85 + rnd() * .3;

  switch (g.c) {
    case 'S': {
      P([[-1.3, 0], [2.0, 0], [2.0, .55], [-1.3, .55]], .7, paint);
      P([[-1.5, .5], [2.3, .5], [2.4, .7], [2.4, 1.32], [-1.35, 1.32], [-1.58, 1.0]], .78, trim);
      B(1.7, .18, .82, glow, .55, .9); core = [.55, .9];
      for (let i = 0; i < 4; i++) B(.07, .5, .84, metal, -1.12 + i * .17, .92);
      mx = barrel(2.38, .92, .55 + .35 * bl, .21, false); my = .92;
      B(.2, .16, .24, metal, 2.1, 1.42); B(.26, .16, .3, metal, -1.18, 1.42); B(.2, .32, .26, metal, -1.65, 1.15);
      grip(-.6); guard(-.55);
      anchors = { top: [.2, 1.32], under: [1.05, -.05], mag: [-.95, -1.78], side: [.95, .28, .7] };
      break;
    }
    case 'R': {
      P([[-2, 0], [1.1, 0], [1.1, 1.3], [-1.6, 1.3], [-2.1, .9]], .95, paint);
      C(.5, 1.7, glass, 1.85, .72); const gc = C(.34, 1.6, glow, 1.85, .72); glowParts.push(gc); core = [1.85, .72];
      [1.15, 1.85, 2.55].forEach(x => O(.5, .065, metal, x, .72));
      B(1.9, .2, .5, metal, 1.85, .1);
      P([[-1.4, 1.25], [2.95, 1.25], [2.65, 1.75], [-.9, 1.75]], .82, trim);
      P([[2.6, .12], [5.6, .28], [5.85, .7], [5.6, 1.3], [2.6, 1.3]], .86, paint);
      B(.42, 1.36, .96, trim, 3.15, .72); for (let i = 0; i < 5; i++) B(.13, .72, .96, metal, 3.85 + i * .36, .74, 0, .04);
      mx = barrel(5.75, .74, 3.0 * bl + 1.0); my = .74;
      P([[-2, .2], [-2, 1.1], [-2.8, 1.05], [-4.4, .95], [-4.6, .7], [-4.6, -.55], [-4.1, -.65], [-3.2, .15]], .82, paint);
      B(.34, .72, .88, trim, -3.75, .52); P([[-4.6, .98], [-4.95, .98], [-4.95, -.7], [-4.6, -.7]], .92, dark, .12);
      P([[.05, .05], [.85, .05], [1.15, -1.5], [.42, -1.62]], .62, metal, .12);
      B(.86, .22, .68, trim, .72, -.95);
      C(.32, 2.6, metal, .6, 2.35); [[-.68, 2.35], [1.88, 2.35]].forEach(([x, y]) => C(.38, .3, metal, x, y));
      const lens = mk(new THREE.CircleGeometry(.3, 24).rotateY(PI / 2), glow, 2.04, 2.35); glowParts.push(lens);
      B(.3, .55, .42, metal, -.1, 1.95); B(.3, .55, .42, metal, 1.3, 1.95);
      grip(-.6); guard(-.55);
      anchors = { top: [3.6, 1.3], under: [3.9, .12], mag: [.55, -1.7], side: [-3.1, .45, .82] };
      break;
    }
    case 'P': {
      P([[-1.6, 0], [2.6, 0], [2.8, .3], [2.8, 1.1], [-1.6, 1.1], [-1.9, .7]], .9, paint);
      C(.56, 2.6, glass, .5, 1.75); const liq = C(.42, 2.4, glow, .5, 1.72); glowParts.push(liq); core = [.5, 1.75];
      C(.62, .26, metal, -.85, 1.75); C(.62, .26, metal, 1.85, 1.75);
      B(.32, .42, .52, metal, -.3, 1.22); B(.32, .42, .52, metal, 1.3, 1.22);
      anim.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 4); model.add(anim.bubbles);
      for (let i = 0; i < 4; i++) B(.12, .6, .92, metal, .7 + i * .28, .55, 0, .04);
      C(.25, .6, metal, 3.05, .68);
      L([[0, .26], [.5, .3], [1.0, .58], [1.06, .58], [1.06, 0]], trim, 3.3, .68); mx = 4.4; my = .68;
      P([[-1.6, .2], [-1.6, .95], [-3.4, .75], [-3.6, .45], [-3.6, -.3], [-3.2, -.36]], .72, trim);
      P([[1.6, 0], [2.2, 0], [2.14, -1.1], [1.66, -1.1]], .6, dark, .16);
      T([[1.9, 2.05, .25], [2.9, 2.2, .25], [3.25, 1.3, .25], [3.2, .95, .2]], .09, trim);
      grip(-.4); guard(-.35);
      kind = 'rapid';
      anchors = { top: [-1.35, 1.1], under: [.75, -.05], mag: [-1.25, -.15], side: [-2.55, .35, .72] };
      break;
    }
    case 'G': {
      P([[-1.6, 0], [1.8, 0], [1.8, 1.3], [-1.3, 1.3], [-1.7, .9]], 1.0, paint);
      P([[-1.0, 1.25], [1.8, 1.25], [1.8, 1.58], [-.6, 1.58]], .86, trim);
      B(2.4, .2, 1.04, glow, .1, .66); core = [.1, .66];
      const len = 3.8 * bl + .8;
      C(.3, len, metal, 1.8 + len / 2, 1.04); C(.26, len - .4, metal, 1.8 + (len - .4) / 2, .45);
      L([[0, .32], [.4, .35], [.8, .58], [.86, .58], [.86, .4], [.5, .3]], trim, 1.8 + len, 1.04);
      mk(new THREE.CircleGeometry(.34, 24).rotateY(PI / 2), dark, 1.8 + len + .7, 1.04);
      mx = 1.8 + len + .86; my = 1.04;
      const pump = new THREE.Group(); model.add(pump); anim.pump = pump;
      B(2.0, .64, .78, paint, 3.4, .45, 0, .2, pump); for (let i = 0; i < 5; i++) B(.1, .68, .82, dark, 2.65 + i * .37, .45, 0, .04, pump);
      P([[-1.6, .2], [-1.6, 1.1], [-4.6, .85], [-4.8, .55], [-4.8, -.7], [-4.3, -.8], [-3.0, .1]], .86, paint);
      P([[-4.8, .88], [-5.12, .88], [-5.12, -.84], [-4.8, -.84]], .96, dark, .12);
      for (let i = 0; i < 4; i++) { Cy(.13, .52, glow, -3.75 + i * .32, .25, .5); Cy(.14, .12, brass, -3.75 + i * .32, -.04, .5); }
      grip(-.5); guard(-.45);
      anchors = { top: [.3, 1.58], under: [5.2, .12], mag: [1.0, -.35], side: [-2.4, .45, .86] };
      break;
    }
    case 'L': {
      L([[0, 0], [0, .8], [.2, .95], [5.6, .95], [5.6, 0]], paint, -2.5, .95);
      L([[0, .9], [.6, 1.18], [.78, 1.18], [.78, .82], [.62, .8]], trim, 3.1, .95);
      mk(new THREE.CircleGeometry(.82, 28).rotateY(PI / 2), dark, 3.3, .95);
      const ld = mk(new THREE.SphereGeometry(.5, 24, 16), glow, 3.45, .95); glowParts.push(ld); anim.loaded = ld;
      C(1.0, .32, metal, -1.6, .95); C(1.0, .32, metal, 2.3, .95); C(.86, .3, metal, -2.62, .95);
      [-.8, .9].forEach(x => glowParts.push(O(.98, .06, glow, x, .95)));
      core = [.05, .95];
      B(1.0, .48, .44, metal, .2, 2.12); B(.32, .34, .32, metal, .2, 1.82); glowParts.push(C(.16, .06, glow, .74, 2.12));
      B(1.5, .36, .72, metal, .2, .08); P([[1.4, .05], [1.9, .05], [1.85, -1.0], [1.45, -1.0]], .6, dark, .16);
      mx = 3.9; my = .95;
      grip(0); guard(.05);
      kind = 'heavy';
      anchors = { top: [-1.3, 1.9], under: [2.6, -.1], mag: [1.0, -.45], side: [-.05, .4, 1.95] };
      break;
    }
    case 'B': {
      P([[-1.8, 0], [1.8, 0], [2.0, .3], [2.0, 1.0], [-1.8, 1.0], [-2.1, .6]], .9, paint);
      C(.5, 2.4, glass, -.2, 1.55); glowParts.push(C(.32, 2.2, glow, -.2, 1.55)); core = [-.2, 1.55];
      C(.56, .22, metal, -1.45, 1.55); C(.56, .22, metal, 1.05, 1.55);
      C(.2, 3.0, metal, 3.4, .55);
      for (let i = 0; i < 3; i++) { glowParts.push(O(.52, .13, glow, 2.4 + i * .7, .55)); O(.62, .05, metal, 2.4 + i * .7, .55); }
      L([[0, .22], [.4, .26], [.9, .72], [1.0, .72], [1.0, .2]], metal, 4.6, .55);
      glowParts.push(mk(new THREE.SphereGeometry(.24, 20, 14), glow, 5.62, .55));
      P([[-1.8, .15], [-1.8, .85], [-3.2, .6], [-3.3, -.2], [-3.0, -.25]], .72, trim);
      mx = 5.85; my = .55;
      grip(-.4); guard(-.35);
      kind = 'beam';
      anchors = { top: [1.1, 1.0], under: [1.0, -.05], mag: [-1.25, -.2], side: [.45, .45, .9] };
      break;
    }
    case 'H': {
      P([[-2, 0], [2.2, 0], [2.4, .3], [2.4, 1.8], [-2, 1.8], [-2.3, 1.3]], 1.2, paint);
      P([[-1.6, 1.75], [2.2, 1.75], [1.9, 2.08], [-1.3, 2.08]], 1.0, trim);
      T([[-1.0, 2.0], [-1.0, 2.85], [1.2, 2.85], [1.2, 2.0]], .13, dark);
      B(3.2, .22, 1.24, glow, 0, 1.15); core = [0, 1.15];
      for (let i = 0; i < 4; i++) B(.13, .55, 1.24, metal, -1.3 + i * .3, .5, 0, .04);
      grip(-.4); guard(-.35); P([[1.4, 0], [1.95, 0], [1.9, -1.1], [1.45, -1.1]], .6, dark, .16);
      if (g.m === 'Spin-up') {
        C(.75, .5, metal, 2.7, .9);
        const sp = new THREE.Group(); sp.position.set(2.95, .9, 0); model.add(sp); anim.spin = sp;
        const L2 = 3.0 * bl + .6;
        for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; C(.17, L2, metal, L2 / 2, Math.cos(a) * .42, Math.sin(a) * .42, sp); }
        C(.72, .25, trim, L2 - .1, 0, 0, sp); C(.62, .2, metal, L2 * .45, 0, 0, sp); C(.2, L2, dark, L2 / 2, 0, 0, sp);
        mx = 2.95 + L2; my = .9; kind = 'rapid'; shot = 'M';
        mk(new THREE.CylinderGeometry(.95, .95, 1.0, 32).rotateX(PI / 2), trim, -1.5, -1.05);
        mk(new THREE.CylinderGeometry(.4, .4, 1.06, 24).rotateX(PI / 2), metal, -1.5, -1.05);
        glowParts.push(T([[-.7, -.8], [.1, -1.0], [.9, -.2]], .13, glow));
        anchors = { top: [1.6, 2.08], under: [3.9, .35], side: [-1.0, .75, 1.24] };
      } else {
        L([[0, .5], [1.8, .55], [3.0, 1.0], [3.7, 1.65], [3.78, 1.6], [3.1, .95], [1.9, .5]], trim, 2.4, .9);
        mk(new THREE.CircleGeometry(1.55, 32).rotateY(PI / 2), dark, 2.4 + 3.6, .9);
        C(.66, .25, metal, 2.8, .9); C(.72, .25, metal, 4.0, .9);
        mk(new THREE.CylinderGeometry(.95, .95, 1.0, 32).rotateX(PI / 2), trim, -1.5, -1.05);
        glowParts.push(mk(new THREE.CylinderGeometry(.45, .45, 1.06, 24).rotateX(PI / 2), glow, -1.5, -1.05));
        mx = 6.1; my = .9; kind = 'heavy'; shot = 'C';
        anchors = { top: [1.6, 2.08], under: [3.2, .1], side: [-1.0, .75, 1.24] };
      }
      break;
    }
    case 'T': {
      B(2.6, 1.6, 1.6, paint, 0, .8, 0, .45);
      B(2.7, .3, 1.7, trim, 0, .25, 0, .12);
      mk(new THREE.SphereGeometry(.85, 28, 14, 0, PI * 2, 0, PI / 2), glass, 0, 1.6);
      glowParts.push(mk(new THREE.SphereGeometry(.5, 24, 16), glow, 0, 1.7)); core = [0, 1.75];
      mk(new THREE.CylinderGeometry(.48, .48, .12, 28).rotateX(PI / 2), metal, .2, .9, .8);
      glowParts.push(mk(new THREE.CylinderGeometry(.32, .32, .14, 24).rotateX(PI / 2), glow, .2, .9, .84));
      B(.5, .3, .6, metal, -.8, -.12); B(.5, .3, .6, metal, .8, -.12);
      Cy(.05, 1.0, metal, 1.0, 2.05); glowParts.push(mk(new THREE.SphereGeometry(.14, 14, 10), glow, 1.0, 2.6));
      mk(new THREE.TorusGeometry(.3, .07, 10, 24), metal, -1.5, 1.0);
      for (let i = 0; i < 3; i++) { const b = mk(new THREE.SphereGeometry(.08, 10, 8), new THREE.MeshStandardMaterial({ color: accD, emissive: mix(acc, '#ffffff', .16), emissiveIntensity: 1.3, roughness: .3 }), -.85 + i * .25, .55, .82); anim.blink.push(b); }
      mx = 0; my = .8; kind = 'hop'; shot = 'T';
      break;
    }
  }

  // attachments: guns inside one family differ by these
  if (anchors) {
    let v = ['dot', 'drum', 'fins', 'laser', 'cells', 'dot laser', 'fins cells'][g.j % 7];
    if (!anchors.mag) v = v.replace('drum', 'dot');
    const X = {
      dot: ([x, y]) => { B(.3, .26, .36, metal, x, y + .12); C(.28, .95, metal, x, y + .5); glowParts.push(mk(new THREE.CircleGeometry(.22, 20).rotateY(PI / 2), glow, x + .48, y + .5)); C(.32, .12, trim, x - .42, y + .5); },
      fins: ([x, y]) => { P([[x, y - .05], [x + .45, y + .75], [x + 1.05, y + .75], [x + .9, y - .05]], .18, trim, .08, .03); P([[x + 1.1, y - .05], [x + 1.45, y + .5], [x + 1.85, y + .5], [x + 1.75, y - .05]], .18, trim, .08, .03); },
      laser: ([x, y]) => { B(.3, .2, .3, metal, x, y - .05); B(1.0, .32, .4, metal, x, y - .28); glowParts.push(C(.09, .06, glow, x + .52, y - .28)); late.push(C(.02, 12, mat.red, x + 6.55, y - .28)); },
      drum: ([x, y]) => { mk(new THREE.CylinderGeometry(.62, .62, .5, 28).rotateX(PI / 2), trim, x, y - .5); mk(new THREE.CylinderGeometry(.26, .26, .56, 20).rotateX(PI / 2), metal, x, y - .5); },
      cells: ([x, y, d]) => { for (let i = 0; i < 3; i++) glowParts.push(mk(new THREE.CylinderGeometry(.14, .14, d + .16, 16).rotateX(PI / 2), glow, x + i * .36 - .36, y)); }
    };
    const pos = { dot: 'top', fins: 'top', laser: 'under', drum: 'mag', cells: 'side' };
    v.split(' ').forEach(k => X[k](anchors[pos[k]]));
  }

  // the maker's mark: a little figure on top that says which family the gun comes from
  const spot = { S: [1.2, 1.3], R: [4.9, 1.28], P: [2.35, 1.08], G: [-1.15, 1.28], L: [1.75, 1.86], B: [-.2, 2.02], H: [-1.72, 1.78] }[g.c];
  if (spot) {
    const [X, Y] = spot, ball = (r, m, x, y, z = 0) => mk(new THREE.SphereGeometry(r, 16, 12), m, X + x, Y + y, z), cone = (r, h, m, x, y, z = 0) => mk(new THREE.ConeGeometry(r, h, 14), m, X + x, Y + y, z), up = (r, h, m, x, y, z = 0) => Cy(r, h, m, X + x, Y + y, z);
    const gem = (r, h, m, x, y, z = 0, tilt = 0) => { const o = mk(new THREE.OctahedronGeometry(1), m, X + x, Y + y, z); o.scale.set(r, h, r); o.rotation.set(0, .5, tilt); return o; };
    const flat = (pts, d, m, x, y, z = 0, r = .05) => { const o = P(pts, d, m, r, .03); o.position.set(X + x, Y + y, z); return o; }, star = (R, r, n) => [...Array(n * 2)].map((_, k) => { const a = PI * k / n + PI / 2, q = k % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
    ({
      drips() { mk(new THREE.CylinderGeometry(.3, .25, .42, 18), brass, X, Y + .2); up(.31, .08, trim, 0, .42); up(.25, .04, glow, 0, .46); [[-.24, .3, .1], [.12, .22, .26], [.2, .28, -.18]].forEach(([x, y, z]) => { ball(.085, glow, x, y, z); up(.05, .22, glow, x, y + .1, z); }); },
      bigdots() { ball(.2, trim, -.24, .14, .06); ball(.25, glow, .1, .2, -.06); ball(.14, brass, -.04, .46, .02); ball(.11, trim, .34, .1, .18); },
      halftone() { up(.05, .3, metal, 0, .1); flat(star(.42, .26, 9), .16, trim, 0, .5); flat(star(.27, .17, 9), .26, glow, 0, .5); },
      doodle() { const o = [mk(new THREE.CylinderGeometry(.13, .13, .72, 6), paint, X - .1, Y + .34), mk(new THREE.CylinderGeometry(.135, .135, .1, 12), brass, X + .125, Y + .62), mk(new THREE.SphereGeometry(.13, 12, 9), trim, X + .19, Y + .7), mk(new THREE.ConeGeometry(.13, .26, 6), trim, X - .42, Y - .05)]; o.forEach((q, i) => { q.rotation.z = i === 3 ? PI - .68 : -.68; }); o[0].position.set(X - .08, Y + .37, 0); o[1].position.set(X + .18, Y + .69, 0); o[2].position.set(X + .24, Y + .76, 0); o[3].position.set(X - .39, Y - .01, 0); },
      shapes() { flat([[-.26, 0], [.26, 0], [0, .42]], .3, trim, -.16, .02); const m = mk(new THREE.CylinderGeometry(.24, .24, .2, 20, 1, false, 0, PI).rotateX(PI / 2), glow, X + .26, Y + .14); m.rotation.z = PI / 2 * .8; ball(.12, brass, -.16, .56); },
      daydream() { ball(.2, trim, -.22, .16); ball(.27, trim, .06, .22); ball(.17, trim, .32, .13); const m = mk(new THREE.TorusGeometry(.17, .05, 8, 20, PI * 1.3), glow, X + .06, Y + .66); m.rotation.z = 2.2; },
      mirage() { mk(new THREE.CylinderGeometry(.36, .4, .1, 26), brass, X, Y + .06); mk(new THREE.TorusGeometry(.3, .025, 6, 26).rotateX(PI / 2), glow, X, Y + .12); flat([[-.24, 0], [.2, 0], [.2, .4]], .1, trim, 0, .14); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; ball(.045, trim, Math.cos(a) * .4, .1, Math.sin(a) * .4); } },
      facets() { gem(.16, .42, glow, 0, .36); gem(.13, .3, trim, -.24, .22, .08, .45); gem(.12, .27, trim, .23, .2, -.06, -.5); gem(.09, .18, brass, .05, .12, .24, .2); },
      quilt() { ball(.26, paint, 0, .14).scale.y = .7; up(.02, .42, metal, .08, .42); ball(.06, glow, .08, .64); up(.02, .34, metal, -.1, .36, .06); ball(.05, trim, -.1, .54, .06); },
      swirl() { up(.045, .3, metal, 0, .1); flat(star(.36, .17, 5), .14, brass, 0, .5); ball(.09, glow, 0, .5, .08); ball(.09, glow, 0, .5, -.08); },
      wave() { T([[X - .4, Y], [X - .2, Y + .34], [X + .12, Y + .5], [X + .36, Y + .34], [X + .26, Y + .16], [X + .1, Y + .24]], .09, trim); ball(.08, glow, .1, .25); ball(.07, trim, .5, .46); ball(.05, trim, .58, .3); },
      wavy() { T([...Array(9)].map((_, i) => [X + Math.sin(i * 1.55) * .13, Y + i * .055, Math.cos(i * 1.55) * .13]), .035, metal); ball(.14, glow, 0, .56); },
      gold() { flat([[-.32, 0], [.32, 0], [.36, .4], [.17, .2], [0, .46], [-.17, .2], [-.36, .4]], .34, brass, 0, .02, 0, .03); ball(.07, glow, 0, .5); ball(.05, glow, -.36, .44); ball(.05, glow, .36, .44); },
      flower() { up(.045, .34, metal, 0, .12); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, o = ball(.15, trim, Math.cos(a) * .22, .46 + Math.sin(a) * .22); o.scale.z = .5; } const o = ball(.14, glow, 0, .46); o.scale.z = .9; },
      glitter() { up(.05, .24, metal, 0, .08); const o = mk(new THREE.IcosahedronGeometry(.28, 1), brass, X, Y + .44); o.rotation.y = .4; mk(new THREE.TorusGeometry(.29, .03, 6, 26).rotateX(PI / 2 - .3), glow, X, Y + .44); },
      flame() { [[0, .42, .15, .84], [-.2, .28, .11, .5], [.2, .24, .1, .42]].forEach(([x, y, r, h], i) => { const o = cone(r, h, i ? trim : glow, x, y); o.rotation.z = -x * 1.4; }); },
      stripes() { up(.045, .26, metal, 0, .1); ball(.2, trim, 0, .4); mk(new THREE.TorusGeometry(.2, .05, 8, 22), glow, X, Y + .4); },
      dots() { up(.045, .2, metal, 0, .08); mk(new THREE.TorusGeometry(.17, .055, 8, 22), brass, X, Y + .36); ball(.07, glow, 0, .36); }
    }[motif] || (() => {}))();
  }

  // weld: everything that does not move by itself becomes one mesh per finish
  const fits = new Map([[trim, [trimCol, FIT.trim[1], FIT.trim[2]]], [metal, FIT.metal], [dark, FIT.dark], [brass, FIT.brass]]), alone = new Set([...late, ...anim.blink, anim.bubbles, anim.loaded]);
  for (const par of [model, anim.pump, anim.spin]) {
    if (!par) continue; const lists = [[], [], [], []];
    for (const o of par.children) { if (!o.isMesh || alone.has(o)) continue; const m = o.material; lists[m === paint ? 0 : fits.has(m) ? 1 : m === glow ? 2 : 3].push(o); }
    lists.forEach((l, k) => { if (!l.length) return; const o = new THREE.Mesh(weld(l, k, m => fits.get(m)), k === 1 ? hardMat() : l[0].material); o.morphTargetInfluences = []; l.forEach(q => { par.remove(q); q.geometry.dispose(); }); par.add(o); });   // the empty list tells the game's own welder to leave it alone
  }
  const rise = new THREE.Matrix4(), bubble = t => { if (!anim.bubbles) return; for (let i = 0; i < 4; i++) { const q = (t * .6 + i * .25) % 1, k = Math.min(1, q * 8, (1 - q) * 8); rise.makeScale(k, k, k).setPosition(-.3 + i * .5, 1.4 + q * .7, .15); anim.bubbles.setMatrixAt(i, rise); } anim.bubbles.instanceMatrix.needsUpdate = true; };
  bubble(0); if (anim.bubbles) anim.bubbles.frustumCulled = false;
  const blink = t => anim.blink.forEach((b, i) => { const k = .5 + .5 * Math.sin(t * 3 + i * 1.3); b.material.emissiveIntensity = .35 + 1.5 * k * k; });   // lamps that breathe, never switch

  // game mode: grip top at the origin, barrel +Z, meters; the game draws its own shots
  if (opts.game) {
    const SC = opts.scale || .07, gxx = gx === null ? 0 : gx;
    const g0 = new THREE.Group(), inner = new THREE.Group();
    inner.rotation.y = -PI / 2; inner.scale.setScalar(SC); model.position.set(-gxx, 0, 0);
    inner.add(model); g0.add(inner);
    // light from the core spills onto the hands
    const spill = core ? new THREE.Sprite(new THREE.SpriteMaterial({ map: spillTex(), color: acc, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false })) : null;
    if (spill) { spill.position.set((core[0] + gxx) * .5, (core[1] - .4) * .5, 0); spill.scale.setScalar(5.2); model.add(spill); }
    let spinV = 0, hot = 0;
    const update = (dt, t, firing = false, heat = 0) => {
      const f = !!firing, h = +heat || 0;
      hot += ((f ? 1 : 0) - hot) * (1 - Math.exp(-dt * 7)); const b = Math.sin(t * 3.2);
      glow.emissiveIntensity = 1.35 + b * .22 + hot * .9 + h * 1.9; if (spill) spill.material.opacity = .19 + b * .025 + hot * .13 + Math.min(1, h) * .1;
      if (anim.spin) { spinV = Math.max(f ? 40 : 0, spinV - dt * 30); anim.spin.rotation.x += (spinV + .6) * dt; }
      if (anim.pump) anim.pump.position.x = f ? -Math.abs(Math.sin(t * 9)) * .6 : 0;
      bubble(t); blink(t);
    };
    return { g: g0, muzzle: new THREE.Vector3(0, my * SC, (mx - gxx) * SC), update, materials: mat };
  }

  // normalize: center the bounding box and scale the gun to about 2 units long
  late.forEach(o => model.remove(o));
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const len = Math.max(size.x, size.y * 1.6), sc = (g.c === 'T' ? 1.5 : 2.1) / len;
  late.forEach(o => model.add(o));
  norm.scale.setScalar(sc); norm.position.set(-ctr.x * sc, -ctr.y * sc, -ctr.z * sc);
  const gripP = new THREE.Vector3(g.c === 'T' ? 0 : -.4, g.c === 'T' ? -.2 : 0, 0);
  kick.position.copy(gripP); model.position.copy(gripP).negate();

  // effects
  const muzzle = new THREE.Vector3(mx, my, 0);
  const add = (o, par = fx) => { par.add(o); return o; };
  const spr = (tex, color, blend = THREE.AdditiveBlending) => new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: blend, depthWrite: false, opacity: 0 }));
  const flash = add(spr(flashTex(), new THREE.Color(accL)), kick); flash.position.set(mx + .4 - gripP.x, my - gripP.y, 0); flash.scale.setScalar(.01);
  const flash2 = add(spr(glowTex(), new THREE.Color(acc)), kick); flash2.position.copy(flash.position);
  const gly = S.glyph[g.n] || S.glyphByMotif[motif];
  const pool = [];
  const shotSprite = () => {
    const o = new THREE.Group(); const s1 = spr(glyphTex(gly), new THREE.Color(col).lerp(new THREE.Color('#ffffff'), .1), THREE.NormalBlending); const s2 = spr(glowTex(), new THREE.Color(accL));
    s1.scale.setScalar(.85); s2.scale.setScalar(1.9); o.add(s2, s1); o.visible = false; fx.add(o); o.userData = { s1, s2 }; return o;
  };
  const puffs = [0, 1, 2].map(() => { const p = spr(puffTex(), new THREE.Color('#efe6d8'), THREE.NormalBlending); p.visible = false; fx.add(p); return p; });
  let beam = null, rings = [];
  if (shot === 'B') { beam = mk(new THREE.CylinderGeometry(.16, .16, 1, 16, 1, true).rotateZ(PI / 2).translate(.5, 0, 0), new THREE.MeshBasicMaterial({ color: accL, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: DS }), mx, my, 0, fx); beam.visible = false;
    const inner = mk(new THREE.CylinderGeometry(.06, .06, 1, 10, 1, true).rotateZ(PI / 2).translate(.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 0, beam); }
  if (shot === 'T') rings = [0, 1, 2].map(() => { const r = mk(new THREE.TorusGeometry(1, .07, 8, 48).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: accL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), mx, .2, 0, fx); r.visible = false; return r; });
  // sparkles circling the glowing core (more for rarer guns)
  const sparks = [];
  if (core) for (let i = 0; i < { C: 0, R: 3, E: 5, L: 8 }[g.r]; i++) { const s = spr(flashTex(), new THREE.Color(accL)); s.material.opacity = .9; s.userData = { a: i / 6 * PI * 2, sp: .8 + rnd(), r: .7 + rnd() * .5, ph: rnd() * 6 }; kick.add(s); sparks.push(s); }

  let shots = [], fireT = -99, burstDur = .35;
  function fire(t) {
    fireT = t; shots = [];
    const S2 = (d, vx, vy, vz, life, big = 1, grav = 0, splash = false) => shots.push({ d, v: new THREE.Vector3(vx, vy, vz), life, big, grav, splash, o: null });
    const R = (a) => (rnd() - .5) * a;
    if (shot === 'S') { S2(0, 26, 0, 0, .5); S2(.14, 26, .4, 0, .5); burstDur = .3; }
    else if (shot === 'R') { S2(0, 44, 0, 0, .45, 1.2); burstDur = .3; }
    else if (shot === 'P') { for (let i = 0; i < 9; i++) S2(i * .065, 22, R(3), R(3), .55); burstDur = .6; }
    else if (shot === 'M') { for (let i = 0; i < 14; i++) S2(i * .05, 30, R(2.4), R(2.4), .45); burstDur = .75; }
    else if (shot === 'G') { for (let i = 0; i < 8; i++) S2(0, 20, R(9), R(9), .45); burstDur = .3; }
    else if (shot === 'L') { S2(0, 13, 7, 0, .9, 1.9, 22, true); burstDur = .4; }
    else if (shot === 'C') { S2(0, 18, 0, 0, .7, 2.6); S2(.08, 17, 2, 1, .7, 1.2); S2(.12, 17, -2, -1, .7, 1.2); burstDur = .5; }
    else if (shot === 'B') { for (let i = 0; i < 5; i++) S2(i * .12, 16, R(3), R(3), .5, .8); burstDur = .9; }
    else if (shot === 'T') { for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; S2(.1, Math.cos(a) * 9, 5, Math.sin(a) * 9, .7, 1, 14); } burstDur = .7; }
  }

  const tmp = new THREE.Vector3();
  function update(t, dt, pose) {
    const idle = pose.idle !== false;
    root.rotation.set(pose.pitch || 0, pose.yaw || 0, pose.roll || 0, 'YXZ');
    root.position.y = idle ? Math.sin(t * 1.3 + seed % 7) * .03 : 0;
    const age = t - fireT;
    // recoil
    let k = 0;
    if (age >= 0 && age < 1.2) {
      if (kind === 'rapid' || kind === 'beam') k = age < burstDur ? (.55 + .45 * Math.sin(age * 18)) * (kind === 'beam' ? .35 : .6) : Math.max(0, 1 - (age - burstDur) * 6) * .3;
      else k = age < .04 ? age / .04 : Math.exp(-(age - .04) * (kind === 'heavy' ? 6 : 10));
    }
    const kr = { single: .5, rapid: .35, beam: .2, heavy: .9, hop: 0 }[kind];
    kick.position.x = gripP.x - k * kr;
    kick.rotation.z = k * (kind === 'heavy' ? .22 : .16);
    if (kind === 'hop') { const h = age >= 0 && age < .5 ? Math.sin(age / .5 * PI) : 0; kick.position.y = gripP.y + h * .9; kick.rotation.z = h * .25; }
    // flash
    // one bloom that opens, holds while the gun keeps firing, and fades: it never flickers
    const hold = kind === 'rapid' || kind === 'beam' ? burstDur : .06, fe = age < 0 || age > hold + .16 ? 0 : Math.min(1, age / .05) * (age > hold ? 1 - (age - hold) / .16 : 1);
    const fs = fe * (kind === 'heavy' ? 2.4 : 1.6) * (1 + .08 * Math.sin(age * 9));
    flash.material.opacity = fe; flash.scale.setScalar(fs + .001); flash.material.rotation = age * 1.4;
    flash2.material.opacity = fe * .8; flash2.scale.setScalar(fs * 1.8 + .001);
    // glow pulse
    const want = age >= 0 && age < burstDur + .2 ? 1.5 : 0; anim.boost = (anim.boost || 0) + (want - (anim.boost || 0)) * (1 - Math.exp(-dt * 8)); const boost = anim.boost;
    glow.emissiveIntensity = 1.4 + Math.sin(t * 3.2) * .35 + boost * .7;
    if (anim.spin) { anim.spinV = Math.max(age >= 0 && age < burstDur + .3 ? 40 : 0, (anim.spinV || 0) - dt * 30); anim.spin.rotation.x += (anim.spinV + (idle ? .6 : 0)) * dt; }
    if (anim.pump) { const p = age > .12 && age < .5 ? Math.sin((age - .12) / .38 * PI) : 0; anim.pump.position.x = -p * .8; }
    if (anim.loaded) anim.loaded.visible = !(age >= 0 && age < .9);
    bubble(t); blink(t);
    sparks.forEach(s => { const u = s.userData, a = u.a + t * u.sp; s.position.set(core[0] + Math.sin(t * .7 + u.ph) * .6 - gripP.x, core[1] + Math.cos(a) * u.r - gripP.y, Math.sin(a) * u.r); s.scale.setScalar(.18 + .12 * Math.sin(t * 2.4 + u.ph)); });
    // shots
    let pi = 0;
    for (const s of shots) {
      const a = age - s.d;
      if (a < 0 || a > s.life + (s.splash ? .5 : 0)) { if (s.o) s.o.visible = false; continue; }
      const o = s.o || (s.o = pool[pi] || (pool[pi] = shotSprite())); pi++;
      if (a <= s.life) {
        o.visible = true; o.position.set(mx + s.v.x * a, my + s.v.y * a - .5 * s.grav * a * a, s.v.z * a);
        const f = a / s.life; o.userData.s1.material.opacity = f < .85 ? 1 : (1 - f) / .15; o.userData.s2.material.opacity = o.userData.s1.material.opacity * .8;
        o.userData.s1.material.rotation = a * 8; o.scale.setScalar(s.big * (shot === 'R' ? 1 : .8 + f * .4));
        if (s.splash) s.end = o.position.clone();
      } else if (s.splash) {
        const b = (a - s.life) / .5; o.position.copy(s.end); o.scale.setScalar(s.big * (1 + b * 3)); o.userData.s1.material.opacity = 0; o.userData.s2.material.opacity = 1 - b;
      }
    }
    for (; pi < pool.length; pi++) pool[pi].visible = false;
    shots.forEach(s => { if (s.o && !s.o.visible) s.o = null; });
    // smoke
    puffs.forEach((p, i) => { const a = age - .08 - i * .1; if (shot === 'T' || shot === 'B' || a < 0 || a > .9) { p.visible = false; return; } p.visible = true; p.position.set(mx + .3 + a * .8, my + a * 1.4, 0); p.scale.setScalar(.4 + a * 1.4); p.material.opacity = .55 * (1 - a / .9); });
    if (beam) { const a = age; if (a >= 0 && a < burstDur) { beam.visible = true; beam.scale.set(Math.min(1, a / .1) * 16, 1 + .2 * Math.sin(age * 11), 1 + .2 * Math.sin(age * 11 + 1)); beam.material.opacity = a > burstDur - .2 ? (burstDur - a) / .2 : .9; } else beam.visible = false; }
    rings.forEach((r, i) => { const a = age - i * .2; if (a < 0 || a > .8) { r.visible = false; return; } r.visible = true; r.scale.setScalar(.4 + a * 5); r.material.opacity = 1 - a / .8; });
  }
  return { root, update, fire, muzzle, len };
}
