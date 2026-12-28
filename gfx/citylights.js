// gfx/citylights.js — who lights the playa at night: hands every lamp, bulb string, tent, stage, art car and fire of the game to
// the light field (gfx/lightfield.js). Baked neon is already there (surface.js, prep).
//   init(ctx)            once, when the whole world stands and its shapes are still in memory
//   update(...)          once per frame, before the picture
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import * as LF from './lightfield.js?v=4';
import { OLD, E } from './look.js?v=5';
import { all as LAMPS } from './lamps.js?v=4';

let X = null; const _c = new THREE.Color(), WARM = new THREE.Color('#FFB35A');
// a list of bulbs (x, y, z ...), (r, g, b ...): one pool for every `step` neighbours on the same string
function strings(pos, col, step, radius, power) {
  for (let i = 0; i + 2 < pos.length; i += step * 3) { if (col[i] + col[i + 1] + col[i + 2] < .05) continue; const h = Math.max(0, pos[i + 1]); if (h > 40) continue; _c.setRGB(col[i], col[i + 1], col[i + 2]); LF.add(pos[i], pos[i + 2], _c, radius + h * .5, power / (1 + h * h / 120)); }
}
// ctx: scene, artCars, vehicles, soundCamps, lamps, bulbPos, bulbCol, tents {bulbPos, bulbCol}, farTents(fn), TEMPLE, LAKE, own (lights that are not fires), renderer, camera, burnt(), focus()
export function init(ctx) {
  X = ctx; if (OLD) return;
  const lampAt = new Set(X.lamps.map(l => Math.round(l.pos.x) + ',' + Math.round(l.pos.z)));
  strings(X.bulbPos, X.bulbCol.map((v, i) => { const k = i - i % 3; return lampAt.has(Math.round(X.bulbPos[k]) + ',' + Math.round(X.bulbPos[k + 2])) ? 0 : v; }), 4, 4.5, .2);
  strings(X.tents.bulbPos, X.tents.bulbCol, 4, 3.4, .13);
  // the tents of the Giant City are lanterns in their own colour; the pool lies before the door (eachTent)
  X.farTents((x, z, c) => { const m = Math.max(c.r, c.g, c.b) || 1; _c.setRGB(c.r / m, c.g / m, c.b / m).lerp(WARM, .45); LF.add(x, z, _c, 6, .3); });
  for (const c of X.soundCamps) if (c.colors) { const s = Math.sin(c.rot || 0), k = Math.cos(c.rot || 0), at = (dx, dz, col, r, p) => LF.add(c.pos.x + dx * k + dz * s, c.pos.z - dx * s + dz * k, col, r, p); at(-9, 9, c.colors[0], c.club ? 18 : 34, c.club ? .22 : .42); at(9, 9, c.colors[1 % c.colors.length], c.club ? 18 : 34, c.club ? .22 : .42); at(0, 24, c.colors[2 % c.colors.length], c.club ? 14 : 30, .2); }
  LF.add(X.TEMPLE.x, X.TEMPLE.z, 0xffcf92, 38, .26); LF.add(X.LAKE.cx, X.LAKE.cz, 0x35d6c8, 230, .16);
  // whatever else glows and does not move: signs, clubs, shops, the Fort
  const moving = new Set([...X.artCars, ...X.vehicles].map(v => v.g)), skip = o => moving.has(o) || o.userData.char || o.userData.tile || o.isSkinnedMesh;
  const walk = o => { if (skip(o)) return; if (o.isMesh && !o.isInstancedMesh && o.matrixAutoUpdate !== false && !o.userData.baked) LF.harvest(o); for (const c of o.children) walk(c); };
  X.scene.updateMatrixWorld(true); for (const c of X.scene.children) walk(c);
  LF.move(put => {
    const f = X.focus(), on = E.night; if (!f) return; const near = (x, z, r) => (x - f.x) ** 2 + (z - f.z) ** 2 < r * r;
    for (const v of X.artCars) { if (!v.g.visible || !near(v.pos.x, v.pos.z, 150)) continue; _c.setHex(v.flareCol || 0xff4fa8); const s = Math.sin(v.heading || 0) * 3.4, c = Math.cos(v.heading || 0) * 3.4; put(v.pos.x + s, v.pos.z + c, _c.r, _c.g, _c.b, 11, .42); put(v.pos.x - s, v.pos.z - c, _c.r, _c.g * .8 + .1, _c.b * .8 + .15, 12, .36); }
    let n = 0; for (const v of X.vehicles) { if (v.kind !== 'bike' || n > 20 || !near(v.pos.x, v.pos.z, 70)) continue; n++; const i = (v.pos.x * 7 + v.pos.z * 3 | 0) % 3; put(v.pos.x, v.pos.z, i === 0 ? 1 : .2, i === 1 ? .9 : .3, i === 2 ? 1 : .55, 2.6, .16); }
    // every fire and lamp that is lit now (gfx/lamps.js). One that has a real light already brightens what is round it: its pool steps back
    for (const l of LAMPS) { if (!l.on || l.intensity < 8 || X.own.includes(l) || !near(l.at.x, l.at.z, 260)) continue; const r = Math.min(90, 5 + Math.sqrt(l.intensity) * .9); put(l.at.x, l.at.z, l.color.r, l.color.g, l.color.b, r, Math.min(.9, .12 + l.intensity / 900) * (1 - .55 * l.held)); }
    if (!X.burnt()) put(0, 0, .06, .85, 1, 62, .34 * on);
    put(f.x, f.z, 1, .52, .2, 7, .2 * on);   // Phoenix glows a little: the ember of the picture
  });
  LF.update(X.renderer, X.camera, 1, performance.now());   // the far picture and its shader are made behind the loading screen, not at dusk
}
export function update(renderer, camera, inside) { if (OLD) return; LF.mute(1 - inside); const k = Math.min(1, Math.max(0, (E.night - .25) / .6)); LF.update(renderer, camera, k * k * (3 - 2 * k), performance.now()); }
