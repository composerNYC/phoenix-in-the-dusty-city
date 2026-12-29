// gfx/context.js — when the graphics card lets go of the game, and when it will not take a shader.
//   A lost context (the card was reset, the Mac was busy, another program took the memory) empties the card. three.js can fill its
//   own things in again, but not the raw buffers of batch.js and atlas.js: the city would stay away for the rest of the session. So the
//   game saves the week, stops, says so in plain words, and loads itself again as soon as the card is back.
//   Twice within a few minutes means something is wrong that loading again will not cure: then the player is asked instead.
//   A program that did not link (it happens under pressure, with an empty log) is never tried again by three.js, and whatever uses it is
//   not drawn or casts no shadow. watch() asks for it again under a new name, twice at most.

const KEY = 'phoenix-card-lost', SOON = 150e3, WAIT = 8000;   // SOON: a second loss this soon after a reload (which takes half a minute itself) does not reload again
let X = null, gone = false, over = false, box = null;
export const lost = () => gone;

// ctx: { renderer, canvas, save(), quiet(): let go of the mouse and the sound, lighter(): what chooses a lower graphics level, or null when there is none }
export function init(ctx) {
  X = ctx; const c = X.canvas;
  c.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (gone) return; gone = true; console.warn('graphics context lost at ' + (performance.now() / 1000).toFixed(1) + ' s');
    try { X.save(); } catch (_) { } try { X.quiet(); } catch (_) { }
    if (again()) return ask(); note('One moment…', 'The graphics card took a break. Your week is saved, and the playa will be right back.');
    setTimeout(reload, WAIT);   // a card that does not come back by itself may still take a fresh page
  });
  c.addEventListener('webglcontextrestored', () => { console.warn('graphics context restored at ' + (performance.now() / 1000).toFixed(1) + ' s'); if (gone && !over) setTimeout(reload, 400); });
  X.renderer.debug.onShaderError = failed;
}
const again = () => { try { const t = +sessionStorage.getItem(KEY); return !!t && Date.now() - t < SOON; } catch (_) { return false; } };
function reload() { if (over) return; over = true; try { sessionStorage.setItem(KEY, String(Date.now())); } catch (_) { } location.reload(); }
function ask() {
  over = true; const go = () => { try { sessionStorage.removeItem(KEY); } catch (_) { } location.reload(); }, low = X.lighter && X.lighter();
  note('The graphics stopped again', 'It happened twice in a short time. Your week is saved.\n\nIt helps to close other big programs or browser tabs, or to play with lighter graphics.', [['Start again', go]].concat(low ? [['Start again with lighter graphics', () => { low(); go(); }]] : []));
}
function note(title, text, buttons) {
  if (!box) { box = document.createElement('div'); box.id = 'cardlost'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-live', 'assertive'); document.body.appendChild(box); }
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:rgba(38,10,34,.86);font:500 17px/1.5 var(--body,system-ui)';
  const card = document.createElement('div'); card.style.cssText = 'max-width:440px;margin:20px;padding:24px 26px;border-radius:19px 14px 21px 13px/14px 21px 13px 19px;background:var(--paper,#fcedcb);color:var(--pen,#3b1733);box-shadow:0 0 0 2px var(--plum,#3b1733),0 26px 60px rgba(20,4,18,.55)';
  const h = document.createElement('h2'), p = document.createElement('p'), row = document.createElement('div'); h.textContent = title; h.style.cssText = 'font:400 27px/1.05 var(--display,system-ui);margin:0 0 10px'; p.textContent = text; p.style.cssText = 'margin:0;white-space:pre-line'; row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-top:18px';
  for (const [label, f] of buttons || []) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.addEventListener('click', f); row.appendChild(b); }
  card.append(h, p); if (buttons) card.append(row); box.replaceChildren(card); if (buttons) setTimeout(() => row.firstChild.focus(), 50);
}

// ---------------------------------------------------------------- programs that did not link
const bad = new Set(); let tries = 0;
export const failures = () => tries;
function failed(gl, program, vs, fs) {
  if (gl.isContextLost()) { console.warn('shader not ready: the graphics context is lost'); return; }   // everything answers "failed" then; the reload cures it
  const log = (gl.getProgramInfoLog(program) || '') + (gl.getShaderInfoLog(vs) || '') + (gl.getShaderInfoLog(fs) || ''); tries++; bad.add(program);
  console.error('shader did not link (context alive), log: ' + JSON.stringify(log.slice(0, 400)));
}
// Before each drawing of the shadows (game.js). Only while something has failed: look over three.js's shoulder for one pass, find the
// materials that use the broken program, and give them a new name, so that three.js builds it afresh. Only the shadow materials: the others belong to other files, and changing their names would take them out of the batches.
export function watch(pass) {
  if (!bad.size || gone) return pass(); const r = X.renderer, f = r.renderBufferDirect, hit = new Map();
  r.renderBufferDirect = function (cam, scene, geo, m, o, g) { f.call(r, cam, scene, geo, m, o, g); if (m.isMeshDepthMaterial || m.isMeshDistanceMaterial) { const p = r.properties.get(m).currentProgram; if (p && bad.has(p.program)) hit.set(p.program, m); } };
  try { return pass(); } finally {
    r.renderBufferDirect = f; const again = new Set(hit.values());   // a broken program that nothing used this time stays on the list
    for (const p of hit.keys()) bad.delete(p);
    for (const m of again) { const n = m.userData.again = (m.userData.again || 0) + 1; if (n > 2) continue; const key = m.userData.key0 || (m.userData.key0 = m.customProgramCacheKey.bind(m)); m.customProgramCacheKey = () => key() + '#again' + n; m.needsUpdate = true; }
    if (again.size) console.warn('asking again for ' + hit.size + ' shadow shader' + (hit.size > 1 ? 's' : ''));
  }
}
