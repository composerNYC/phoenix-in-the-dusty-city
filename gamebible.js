// gamebible.js — the GAME BIBLE button on the start screen.
// It opens the Phoenix Bible (every art car, blaster, place, person, mission and secret) inside the game, full screen,
// from bible/index.html. The bible itself is built in docs/bible (see docs/bible/README.md): `docs/bible/build.sh --game`
// refreshes the bible/ folder.
//
// To hide the button (e.g. for players later on), set BIBLE_ON to false. Nothing else changes.
export const BIBLE_ON = true;

const $ = s => document.querySelector(s);
let box = null;

function open() {
  if (!box) {
    box = document.createElement('div');
    box.id = 'bibleBox';
    box.innerHTML = '<div class="bb-bar"><b>THE PHOENIX BIBLE</b><span>Everything in the game · Esc to close</span><button type="button" class="btn" id="bibleClose">Close</button></div><iframe title="The Phoenix Bible" src="bible/index.html"></iframe>';
    document.body.append(box);
    $('#bibleClose').addEventListener('click', close);
  }
  box.hidden = false; document.body.classList.add('cover-bible');   // game.js skips drawing the start-screen flyover while this covers it
  const f = box.querySelector('iframe');
  setTimeout(() => { try { f.contentWindow.focus(); } catch (_) {} }, 50);
}
function close() { if (box) box.hidden = true; document.body.classList.remove('cover-bible'); $('#bibleBtn')?.focus(); }

function init() {
  if (!BIBLE_ON) return;
  const row = $('#start .row');
  if (!row || $('#bibleBtn')) return;
  const css = document.createElement('style');
  css.textContent = `
#bibleBtn{background:linear-gradient(135deg,#ffd23f,#ff9a3c);color:#1a0b02;box-shadow:0 0 24px rgba(255,210,63,.5);letter-spacing:.12em}
#bibleBtn:hover{filter:brightness(1.08)}
#bibleBox{position:fixed;inset:0;z-index:200;display:flex;flex-direction:column;background:#140c08}
#bibleBox[hidden]{display:none}
#bibleBox .bb-bar{display:flex;align-items:center;gap:14px;padding:8px 12px 8px 18px;background:#140c08;color:#f8ead2;border-bottom:2px solid #ffd23f;font-family:var(--body,system-ui)}
#bibleBox .bb-bar b{font-weight:900;letter-spacing:.14em;color:#ffd23f}
#bibleBox .bb-bar span{opacity:.7;font-size:14px;flex:1}
#bibleBox iframe{flex:1;width:100%;border:0;background:#f4e6cb}`;
  document.head.append(css);
  const b = document.createElement('button');
  b.className = 'btn'; b.id = 'bibleBtn'; b.type = 'button'; b.textContent = 'GAME BIBLE';
  b.addEventListener('click', e => { e.stopPropagation(); open(); });
  row.append(b);
  addEventListener('keydown', e => { if (e.key === 'Escape' && box && !box.hidden) { e.stopImmediatePropagation(); close(); } }, true);
  addEventListener('message', e => { if (e.data === 'bible-close') close(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
