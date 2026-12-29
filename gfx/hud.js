// The HUD's sense of timing (graphics plan G46, G48, G38): what the player needs in a chase never leaves, the rest comes
// when it changes and goes when it has been read.
//   init(ctx)                once, after the settings are loaded. ctx = { state, P, settings, saveSettings, applySettings,
//                            night() 0..1, frames() a counter that grows by one per game frame, touch }
//   prompt(msg, keys, kind)  ten times a second from updateHUD: msg = what E (or Space...) does right now, keys = the key list
//                            of the moment, kind = 'foot' | 'fly' | 'sky' | 'drop' | 'drive' | 'ride' | 'now'
// Everything else runs on its own slow clock: opening and closing the mission tickets, the tags under the hearts, the
// one-gun hotbar, day and night paper, the settings that belong to the interface.
import * as IC from './icons.js?v=8';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CAPS = { mission: 7, tag: 4.5, hotbar: 3, hints: 9, again: 80, all: 14 };   // seconds
let X = null, T = 0;   // T: seconds of real play (stands still while the game is paused)

// ================= the mission tickets =================
// Open for a few seconds whenever the text really changes, then one line. Numbers that move on their own (a countdown, a
// distance) do not open the ticket; the sentence they are in stays readable on the closed one.
const tickets = new Map();
const plain = s => s.replace(/[\d.,:]+/g, '#');
function ticket(el) {
  let k = tickets.get(el); if (!k) tickets.set(el, k = { key: '', open: 0, nums: '', moves: [], live: '' });
  const h = el.querySelector('h3'), p = el.querySelector('p'), w = el.querySelector('.way'); if (!h) return;
  const text = p ? p.textContent : '', key = h.textContent + '|' + plain(text), nums = (text.match(/\d+/g) || []).join();
  if (key !== k.key) { k.key = key; k.open = T + CAPS.mission + Math.min(4, text.length / 60); k.moves = []; replay(el); }
  else if (nums !== k.nums) { k.moves.push(T); k.moves = k.moves.filter(t => T - t < 8); if (k.moves.length < 2) k.open = Math.max(k.open, T + CAPS.mission); }   // "Given: 2 of 3" is news; the third change in eight seconds is a clock
  k.nums = nums;
  const live = k.moves.length >= 3 && T - k.moves[k.moves.length - 1] < 6;
  if (live) { const s = text.replace(/([.!?])\s+/g, '$1\n').split('\n').filter(q => /\d/.test(q)).join(' ') || text; if (p.dataset.live !== s) p.dataset.live = s; }
  el.classList.toggle('live', live);
  if (w && !w.hidden) { const d = (w.textContent.match(/[\d.]+ ?k?m\b/) || [''])[0]; if (w.dataset.d !== d) w.dataset.d = d; }
  const mini = T > k.open && !allOn(); if (el.classList.contains('mini') !== mini) { el.classList.toggle('mini', mini); }
}
function replay(el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }

// ================= the tags: gifts and good vibes =================
const tags = [['#pocket', 0], ['#vibes', 0]].map(([s]) => ({ s, was: null, until: -1 }));
function tagTick(t) {
  const el = $(t.s); if (!el) return; const v = el.textContent;
  if (t.was !== null && v !== t.was) t.until = T + CAPS.tag; t.was = v;
  const on = T < t.until || allOn(), shown = el.classList.contains('show');
  if (on) { el.classList.add('show'); el.classList.remove('bye'); }
  else if (shown && !el.classList.contains('bye')) { el.classList.add('bye'); setTimeout(() => { if (el.classList.contains('bye')) el.classList.remove('show', 'bye'); }, 420); }
}

// ================= the hotbar: all your blasters while you choose, then only the one in your hand =================
let gunKey = null, gunT = -1;
function hotbar() {
  const hb = $('#hotbar'); if (!hb || hb.hidden) return;
  const on = hb.querySelector('.slot.on'), key = hb.children.length + (on ? on.textContent : '');
  if (key !== gunKey) { if (gunKey !== null || on) gunT = T + CAPS.hotbar; gunKey = key; }
  const mini = (T > gunT || !!(X.touch && X.touch.on)) && !allOn(); if (hb.classList.contains('mini') !== mini) hb.classList.toggle('mini', mini);
}

// ================= key hints =================
const USED_KEY = 'phoenix.hints', ENOUGH = 2;
let used = {}; try { used = JSON.parse(localStorage.getItem(USED_KEY) || '{}') || {}; } catch (_) { }
const CODES = { shift: ['ShiftLeft', 'ShiftRight'], space: ['Space'], tab: ['Tab'], esc: ['Escape'], '←': ['ArrowLeft'], '→': ['ArrowRight'], '↑': ['ArrowUp'], '↓': ['ArrowDown'],
  'mouse-l': ['m0'], 'hold-click': ['m0'], 'mouse-r': ['m2'], mouse: ['move'], 'mouse ↑': ['move'], scroll: ['wheel'], '1–0': ['Digit'] };
const codesOf = cap => { const c = cap.toLowerCase(); return CODES[c] || (/^[a-z]$/.test(c) ? ['Key' + c.toUpperCase()] : /^\d$/.test(c) ? ['Digit' + c] : []); };
// "<kbd>W</kbd><kbd>S</kbd>Drive<i class=psep></i><kbd>H</kbd>Horn" or "<kbd>Space</kbd>Rise · <kbd>C</kbd>Dive" -> [{html, id, codes}]
const parsed = new Map();
function hints(html) {
  let L = parsed.get(html); if (L) return L; L = [];
  for (const part of html.replace(/<\/?span[^>]*>/g, '').split(/<i class="psep"><\/i>|<i class='psep'><\/i>|\s·\s/)) {
    const bits = part.split(/(?=<kbd>)/).reduce((a, b) => { const last = a[a.length - 1]; if (last != null && /<\/kbd>\s*$/.test(last)) a[a.length - 1] += b; else a.push(b); return a; }, []);
    for (const b of bits) { const caps = [...b.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(m => m[1]), label = b.replace(/<kbd>.*?<\/kbd>/g, '').replace(/<[^>]*>/g, '').trim(); if (!label && !caps.length) continue;
      L.push({ html: b.trim(), caps, id: caps.join('') + ' ' + label.replace(/[\d.,:]+/g, '#'), codes: caps.flatMap(codesOf) }); }
  }
  if (parsed.size > 200) parsed.clear(); parsed.set(html, L); return L;
}
const LATER = /look at me|zoom|switch|sit|stand up|roll/i;   // nice to know, not worth the first seconds
const K = { list: [], ctx: '', since: -99, show: [], html: null, all: -1, shownAt: {}, times: {}, still: 0 };
const allOn = () => T < K.all;
export function showAll(on) { K.all = (on === undefined ? !allOn() : on) ? T + CAPS.all : -1; paintKeys(); step(0); }
let clean = null;
function press(code) {   // a hint you use is a hint you know
  let hit = false; const now = performance.now();
  for (const h of K.show) if (h.codes.includes(code) || code.startsWith('Digit') && h.codes.includes('Digit')) {
    if (now - (h.at || 0) < 400) continue; h.at = now; used[h.id] = (used[h.id] || 0) + 1; h.ok = T; hit = true;
  }
  if (hit) { clearTimeout(clean); clean = setTimeout(() => { try { localStorage.setItem(USED_KEY, JSON.stringify(used)); } catch (_) { } }, 800); paintKeys(); }
}
// three at most: the ones not yet used, the useful ones first
// (in a new situation: a short reminder of the first two, even when you know them all)
function choose(fresh) {
  let open = K.list.filter(h => h.caps.length && (used[h.id] || 0) < ENOUGH);
  if (fresh && !open.length && !/^foot/.test(K.ctx)) open = K.list.filter(h => h.caps.length).slice(0, 2);
  K.show = open.filter(h => !LATER.test(h.html)).concat(open.filter(h => LATER.test(h.html))).slice(0, 3); for (const h of K.show) h.ok = 0;
}
function paintKeys() {
  const el = $('#keys'); if (!el) return; const all = allOn();
  const L = all ? K.list : K.show, on = L.length > 0 && (all || T - K.since < CAPS.hints);
  if (on) {
    const h = L.map(q => `<span${q.ok ? ' class="used"' : ''}>${q.html}</span>`).join('') + (all ? '<span class="more"><kbd>?</kbd>Close</span>' : '<span class="more"><kbd>?</kbd>All keys</span>');
    if (h !== K.html) { K.html = h; el.innerHTML = h; } el.classList.toggle('all', all); if (el.hidden) { el.hidden = false; void el.offsetWidth; } el.classList.remove('off');
  } else if (!el.hidden && !el.classList.contains('off')) { el.classList.add('off'); setTimeout(() => { if (el.classList.contains('off')) { el.hidden = true; el.classList.remove('all'); K.html = null; } }, 520); }
}
let lastMsg = null;
export function prompt(msg, keys, kind) {
  const pr = $('#prompt'); if (!pr) return; msg = msg || ''; keys = keys || ''; if (X && X.touch && X.touch.on && !msg.startsWith('<kbd')) msg = msg.replace(/\s*·\s*<kbd[\s\S]*$/, '');   // no keyboard on a phone: only the news
 
  // the rides of the other files put their own key list inside the message
  const cut = msg.indexOf('<span class="pbase'); if (cut >= 0) { keys = msg.slice(cut) + keys; msg = msg.slice(0, cut); }
  const about = kind + '|' + hints(keys).map(h => h.id).join();
  // while flying, driving or on a ride the message is a list of keys too: a hint, not news. News stays: a countdown ("Flying 8 s"),
  // a count on a ride, a sentence without keys.
  const steady = kind === 'fly' || kind === 'drive' || kind === 'ride';
  if (steady && !(X.touch && X.touch.on) && /<kbd>/.test(msg) && !msg.startsWith('<b>') && !(kind === 'ride' && /\d/.test(msg))) { keys = msg + (keys ? '<i class="psep"></i>' + keys : ''); msg = ''; }
  if (msg !== lastMsg) { const same = !pr.hidden && plain(lastMsg || '') === plain(msg); lastMsg = msg; if (msg) { pr.innerHTML = msg; if (!same) replay(pr); } }
  pr.classList.toggle('act', !!pr.firstChild && pr.firstChild.nodeName === 'KBD');   // the big golden key only when the prompt starts with it
  if (pr.hidden !== !msg) { pr.hidden = !msg; if (msg && pr.innerHTML !== msg) pr.innerHTML = msg; }   // (the Moon writes in here too)
  const L = hints(keys); if (L === K.list && about === K.ctx) return;
  const fresh = about !== K.ctx && T - (K.shownAt[about] ?? -999) > 25; K.list = L; K.ctx = about;
  if (fresh) { choose(true); if (K.show.length) { K.since = T; K.shownAt[about] = T; K.times[about] = 1; } }
  else if (T - K.since < CAPS.hints) { const was = K.show; choose(); for (const h of K.show) { const o = was.find(q => q.id === h.id); if (o) h.ok = o.ok; } }
  else K.show = [];
}
function hintTick(dt) {
  const L = K.list; if (!L.length) { K.show = []; paintKeys(); return; }
  const on = T - K.since < CAPS.hints;
  if (on && K.show.length && K.show.every(h => h.ok && T - h.ok > .7)) { choose(); if (K.show.length) K.since = T; }   // all three used: the next three
  else if (!on && !allOn() && calm() && T - K.since > CAPS.again && (K.times[K.ctx] || 0) < 4) { choose(); if (K.show.length) { K.since = T; K.times[K.ctx] = (K.times[K.ctx] || 0) + 1; } }
  paintKeys();
}
const calm = () => { const s = X.state; return !(s.wanted >= 1) && !document.body.classList.contains('bossfight') && !(X.P && X.P.struggle); };

// ================= the slow clock =================
let last = 0, moon = false, nite = null, fpsF = 0, fpsT = 0, fps = 0;
function step(dt) {
  const S = X.state; if (!S.started) return;
  if (!S.paused) T += dt;
  const n = X.night ? X.night() : 0, want = nite === null ? n > .5 : nite ? n > .42 : n > .58;
  if (want !== nite) { nite = want; document.body.classList.toggle('nite', want); }
  const dial = $('#dial'); if (dial) { const h = S.time % 24, a = ((h < 6 || h >= 18 ? (h + 6) % 24 % 12 : h - 6) / 12 * 180 - 90).toFixed(0) + 'deg'; if (dial.style.getPropertyValue('--sun') !== a) dial.style.setProperty('--sun', a); }
  if (S.paused) { fpsF = 0; return; }
  for (const q of document.querySelectorAll('#tl .quest')) if (!q.hidden) ticket(q);
  for (const t of tags) tagTick(t);
  hotbar(); hintTick(dt);
  const up = document.body.classList.contains('moonTrip'); if (up !== moon) { moon = up; const pr = $('#prompt'); if (up && pr && lastMsg && pr.innerHTML.startsWith(lastMsg.slice(0, 5)) && plain(pr.textContent) === plain(Object.assign(document.createElement('i'), { innerHTML: lastMsg }).textContent)) pr.hidden = true; }   // what E did on the playa means nothing on the way to the Moon
  const lb = $('#wantedlabel'), box = $('#wantedbox'); if (lb && box) box.classList.toggle('looking', box.classList.contains('hot') || !/not looking/.test(lb.textContent));
  // how fast the game really ran, for the pause menu
  if (X.frames) { const f = X.frames(), now = performance.now(); if (!fpsF) { fpsF = f; fpsT = now; } else if (now - fpsT > 3000) { fps = (f - fpsF) / (now - fpsT) * 1000; fpsF = f; fpsT = now; } }
}
export const rate = () => fps;

// ================= settings that belong to the interface =================
function setFlash(on) {
  const s = X.settings; s.flash = on ? 'reduced' : 'full'; document.body.classList.toggle('calm', on);
  for (const id of ['#setFlash', '#startFlash']) if ($(id)) $(id).checked = on;
  if (X.saveSettings) X.saveSettings(); if (X.applySettings) X.applySettings();
}
// the first launch, before the opening film (it has fire and fast colours too): full lights or softer ones? Then done()
export function askFlash(done) {
  const el = $('#first'); if (!el) return done(); const calm = X.settings.flash === 'reduced', pick = on => { el.hidden = true; try { setFlash(on); } catch (e) { console.warn('flash setting', e); } finally { done(); } };
  $('#firstFull').onclick = () => pick(false); $('#firstCalm').onclick = () => pick(true); for (const [id, main] of [['#firstFull', !calm], ['#firstCalm', calm]]) $(id).classList.toggle('ghost', !main);
  el.hidden = false; $(calm ? '#firstCalm' : '#firstFull').focus({ preventScroll: true });
}
export function init(ctx) {
  X = ctx; const s = X.settings;
  if (s.flash !== 'reduced' && s.flash !== 'full') s.flash = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
  const on = s.flash === 'reduced'; document.body.classList.toggle('calm', on);
  for (const id of ['#setFlash', '#startFlash']) { const el = $(id); if (el) { el.checked = on; el.addEventListener('change', e => setFlash(e.currentTarget.checked)); } }
  // the pause menu shows the same list of controls as the start screen
  const list = $('#start .controls'), pc = $('#pauseCtl'); if (list && pc && !pc.querySelector('.controls')) pc.append(list.cloneNode(true));
  // a picture on every phone tab
  for (const [id, k] of [['tabJobs', '💼'], ['tabRides', 'car'], ['tabWear', 'shirt'], ['tabShop', '🔫'], ['tabEggs', 'egg'], ['tabStats', 'medal']]) { const b = $('#' + id); if (b && !b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', IC.html(k, '#f0559b')); }
  const pause = $('#pause'), now = $('#fpsNow');
  if (pause && now) new MutationObserver(() => { if (pause.hidden) return; now.hidden = !(fps > 1); now.textContent = `The game was just running at ${Math.round(fps)} frames a second. Changes here work at once.`; }).observe(pause, { attributes: true, attributeFilter: ['hidden'] });
  const free = () => X.state.started && !X.state.paused && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  addEventListener('keydown', e => { if (e.repeat || !free()) return; if (e.code === 'Slash' || e.key === '?') { showAll(); return; } press(e.code); }, true);
  addEventListener('mousedown', e => { if (free()) press('m' + e.button); }, true);
  let moved = 0; addEventListener('mousemove', e => { if (K.show.length && free() && (moved += Math.abs(e.movementX) + Math.abs(e.movementY)) > 500) { moved = 0; press('move'); } }, { passive: true, capture: true });
  let rolled = 0; addEventListener('wheel', () => { if (free() && ++rolled % 6 === 1) press('wheel'); }, { passive: true, capture: true });
  // on a touch screen a tap on a mission ticket opens it again
  const tl = $('#tl'); if (tl) tl.addEventListener('pointerdown', e => { const q = e.target.closest('.quest'), k = q && tickets.get(q); if (k) k.open = T > k.open ? T + CAPS.mission : T - 1; });
  last = performance.now();
  setInterval(() => { const t = performance.now(), dt = Math.min(.5, (t - last) / 1000); last = t; if (document.hidden) { fpsF = 0; return; } try { step(dt); } catch (e) { console.warn('hud', e); } }, 200);
}
export const _dbg = { K, tickets, get T() { return T; }, skip(s) { T += s; }, forget() { used = {}; } };
