// teaser.js — the WATCH TEASER #2 button on the start screen.
// It plays trailer/teaser2.mp4 (the 99 s trailer filmed in the game, 2026-12-17) full screen over the menu.
// Space pauses, Esc or Close returns to the menu. Keys never reach the game while it is open.
// The full-quality master and the project to re-cut it live outside the repo (~/Documents/Phoenix Trailer).
//
// To hide the button, set TEASER_ON to false. Nothing else changes.
export const TEASER_ON = true;

const $ = s => document.querySelector(s);
let box = null, vid = null;

function open() {
  if (!box) {
    box = document.createElement('div');
    box.id = 'teaserBox';
    box.innerHTML = '<video playsinline controls preload="none" poster="trailer/teaser2-poster.jpg" src="trailer/teaser2.mp4"></video><button type="button" class="btn" id="teaserClose">Close (Esc)</button>';
    document.body.append(box);
    vid = box.querySelector('video');
    $('#teaserClose').addEventListener('click', close);
    vid.addEventListener('ended', close);
  }
  box.hidden = false; document.body.classList.add('cover-teaser');   // game.js skips drawing the start-screen flyover while this covers it
  try { vid.currentTime = 0; } catch (_) {}
  vid.play().catch(() => {});
}
function close() { if (!box || box.hidden) return; vid.pause(); box.hidden = true; document.body.classList.remove('cover-teaser'); $('#teaserBtn')?.focus(); }

function init() {
  if (!TEASER_ON) return;
  const intro = $('#goIntro'), row = $('#start .row');
  if (!row || $('#teaserBtn')) return;
  const css = document.createElement('style');
  css.textContent = `
#teaserBtn{background:linear-gradient(135deg,#ff4fa8,#ff7a1a);color:#fff;box-shadow:0 0 24px rgba(255,79,168,.5);letter-spacing:.12em}
#teaserBtn:hover{filter:brightness(1.08)}
#teaserBox{position:fixed;inset:0;z-index:210;background:#000;display:flex;align-items:center;justify-content:center}
#teaserBox[hidden]{display:none}
#teaserBox video{width:100%;height:100%;object-fit:contain;background:#000;outline:none}
#teaserBox #teaserClose{position:absolute;top:14px;right:14px;opacity:.8}
#teaserBox #teaserClose:hover{opacity:1}`;
  document.head.append(css);
  const b = document.createElement('button');
  b.className = 'btn'; b.id = 'teaserBtn'; b.type = 'button'; b.textContent = 'WATCH TEASER #2';
  b.addEventListener('click', e => { e.stopPropagation(); e.currentTarget.blur(); open(); });
  if (intro) intro.after(b); else row.append(b);
  // while it plays, the keyboard belongs to the video: Esc closes, Space pauses, nothing reaches the game
  addEventListener('keydown', e => {
    if (!box || box.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.code === 'Space') { e.preventDefault(); vid.paused ? vid.play().catch(() => {}) : vid.pause(); }
  }, true);
  for (const t of ['keyup', 'pointerdown', 'mousedown']) addEventListener(t, e => { if (box && !box.hidden && !box.contains(e.target)) e.stopImmediatePropagation(); }, true);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
