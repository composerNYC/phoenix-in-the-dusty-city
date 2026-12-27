// makes the page believe it is on a phone (ui-track.js, TOUCH=1); the debugger's own touch emulation hangs offscreen
Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); window.ontouchstart = null;
const mm = window.matchMedia.bind(window); window.matchMedia = q => /pointer: *coarse/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q);
