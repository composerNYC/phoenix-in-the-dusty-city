# Wiring: the interface (Track G: G46, G47, G48, G49 and the settings row of G38)

Every block is one exact find/replace in `game.js`; each "find" occurs exactly once in commit 5a358bb. Applied in this order they
give the game.js of the `TEMP-WIRING:` commits on gfx/track-ui (checked by script, apart from blank lines). The files of the track itself
(index.html, gps.js, economy.js, teaser.js, whatsnew.js, gfx/ui.css, gfx/hud.js, gfx/icons.js, gfx/mapart.js, gfx/menu.js,
assets/share/) need no more than a merge.

**These need each other:** index.html has new HUD markup, so do not merge it without the HUD edit; gps.js expects `drawBase` to be
called, so do not merge it without the map edits.

If another track changes a block that is quoted here, keep that track's change and apply the idea in "Why".

## 1. game.js

### 1. The prompt and the key list are shown by gfx/hud.js: E stays near the middle, keys come as one to three hints and leave once used

Find:
```js
  if(P.vehicle&&P.vehicle.kind==='bike'&&!msg)msg='';
  // the keys for what you can do right now always show; a nearby action (E…) leads, brighter
  if(base&&!touch.on)msg=msg?`${msg}<span class="pbase">${base}</span>`:`<span class="pbase solo">${base}</span>`;
  const pr=$('#prompt');pr.hidden=!msg;if(msg&&pr.innerHTML!==msg)pr.innerHTML=msg;
```
Replace with:
```js
  // what E does here shows in the middle; the keys come as one to three hints and go when they have been used (gfx/hud.js)
  HUD.prompt(msg,base,P.struggle||P.dead>0?'now':P.ride?(P.ride.drop?'drop':'ride'):P.sky?'sky':P.flying?'fly':P.vehicle?'drive':'foot');
```

### 2. Left over, did nothing

Find:
```js
  if(P.vehicle&&P.vehicle.kind==='art'&&!msg)msg='';
```
Delete it.

### 3. MapCanvas now holds only the tents, shops and Fort marks that other modules paint on it; the ground under them is the painted sheet of gfx/mapart.js

Find:
```js
drawLayout(mapCanvas.getContext('2d'),2048,'map');BC.drawLayout(mapCanvas.getContext('2d'),2048/WORLD,1024,1024,'map');LK.drawLayout(mapCanvas.getContext('2d'),2048/WORLD,1024,1024);
```
Delete it.

### 4. The sheet; every dot gets a thin ink rim so it reads on cream paper; dots are the same size on every screen

Find:
```js
  mctx.fillStyle='#1d1612';mctx.fillRect(0,0,S,S);
  mctx.translate(S/2,S/2);mctx.scale(k,k);mctx.translate(-cx,-cz);
  mctx.drawImage(mapCanvas,-WORLD/2,-WORLD/2,WORLD,WORLD);
  const dot=(p,r,col)=>{mctx.fillStyle=col;mctx.beginPath();mctx.arc(p.x,p.z,r/k,0,TAU);mctx.fill();};
```
Replace with:
```js
  mctx.translate(S/2,S/2);mctx.scale(k,k);mctx.translate(-cx,-cz);
  GPS.drawBase(mctx,mapCanvas,S,k,cx,cz,big); // the painted sheet, streets, tents and lettering
  const ink=night>.5?'#0b0c30':'#3b1733',sky=night>.5?'#46f1ff':'#0a8fae',mdpr=Math.min(2,window.devicePixelRatio||1);
  const dot=(p,r,col)=>{mctx.fillStyle=col;mctx.beginPath();mctx.arc(p.x,p.z,r*mdpr*.62/k,0,TAU);mctx.fill();if(r>=2.5){mctx.lineWidth=.8*mdpr/k;mctx.strokeStyle=ink;mctx.stroke();}};
```

### 5. Art cars are little buses; the Man and the Temple have stickers of their own, so their old marks go

Find:
```js
  for(const v of artCars)dot(v.pos,big?4:3.5,'#46f1ff');
  mctx.fillStyle=state.manBurnt?'#ff6b35':'#ffd23f';mctx.save();mctx.rotate(Math.PI/4);const ms=6/k;mctx.fillRect(-ms/2,-ms/2,ms,ms);mctx.restore();
  dot(TEMPLE,4,state.templeBurnt?'#ff6b35':'#e8c890');
```
Replace with:
```js
  artCars.forEach((v,i)=>GPS.carMark(mctx,v.pos,k,big,v===FTS.car?'#46d5ff':v.stadenco?'#f0559b':['#ffc93c','#ff8a2b','#2bb3c0','#c98be8','#8fcf6a'][i%5]));
```

### 6. Cyan does not read on cream paper

Find:
```js
if(airport.park){mctx.strokeStyle='#46f1ff';
```
Replace with:
```js
if(airport.park){mctx.strokeStyle=sky;
```

### 7. Same

Find:
```js
for(const pd of pads){mctx.strokeStyle='#46f1ff';mctx.lineWidth=2/k;
```
Replace with:
```js
for(const pd of pads){mctx.strokeStyle=sky;mctx.lineWidth=2/k;
```

### 8. The camp has a sticker

Find:
```js
  dot(CAMP,4.5,'#ff4fa8');mctx.strokeStyle='#fff';mctx.lineWidth=1.5/k;mctx.beginPath();mctx.arc(CAMP.x,CAMP.z,4.5/k,0,TAU);mctx.stroke();
```
Delete it.

### 9. The stadium in the map's colours

Find:
```js
mctx.fillStyle='rgba(60,140,60,.85)';mctx.fillRect(-32,-20,64,40);mctx.strokeStyle='rgba(200,170,130,.95)';mctx.lineWidth=3/k;mctx.strokeRect(-46,-33,92,66);
```
Replace with:
```js
mctx.fillStyle=night>.5?'#2f7a52':'#7cc46a';mctx.fillRect(-32,-20,64,40);mctx.strokeStyle=ink;mctx.lineWidth=1.6*mdpr/k;mctx.strokeRect(-46,-33,92,66);mctx.strokeStyle='#fff8e6';mctx.lineWidth=1*mdpr/k;mctx.strokeRect(-32,-20,64,40);mctx.beginPath();mctx.moveTo(0,-20);mctx.lineTo(0,20);mctx.stroke();
```

### 10. The story goal ring in the pink of its ticket, with an ink rim (next edit)

Find:
```js
if(tgt){const pulse=6+Math.sin(performance.now()*.006)*2;mctx.strokeStyle='#46f1ff';mctx.lineWidth=2/k;
```
Replace with:
```js
if(tgt){const pulse=(6+Math.sin(performance.now()*.006)*2)*mdpr*.7;mctx.strokeStyle='#f0559b';
```

### 11. Same

Find:
```js
    mctx.beginPath();mctx.arc(tx,tz,pulse/k,0,TAU);mctx.stroke();}
  GPS.drawMap(mctx,S,k,cx,cz,big);
```
Replace with:
```js
    mctx.beginPath();mctx.arc(tx,tz,pulse/k,0,TAU);mctx.lineWidth=5*mdpr/k;mctx.strokeStyle=ink;mctx.stroke();mctx.lineWidth=2.8*mdpr/k;mctx.strokeStyle='#ff6fb0';mctx.stroke();}
  GPS.drawMap(mctx,S,k,cx,cz,big);
```

### 12. Phoenix's arrow: flame orange, ink line, cream rim

Find:
```js
mctx.rotate(-(P.vehicle?P.vehicle.heading:P.heading));const a=10/k;
  mctx.fillStyle='#ffb35a';mctx.strokeStyle='#140f0b';mctx.lineWidth=2/k;
```
Replace with:
```js
mctx.rotate(-(P.vehicle?P.vehicle.heading:P.heading));const a=7*mdpr/k;mctx.lineJoin='round';
  mctx.fillStyle='#ff6b35';mctx.strokeStyle='#fff8e6';mctx.lineWidth=5*mdpr/k;mctx.beginPath();mctx.moveTo(0,a*1.3);mctx.lineTo(a*.8,-a);mctx.lineTo(0,-a*.45);mctx.lineTo(-a*.8,-a);mctx.closePath();mctx.stroke();mctx.strokeStyle='#3b1733';mctx.lineWidth=2.4*mdpr/k;
```

### 13. The 12 and the M key in the new look; the M badge goes once the map has been opened five times

Find:
```js
  if(!big){mctx.fillStyle='rgba(234,220,192,.9)';mctx.font=`600 ${Math.round(S*.07)}px 'Martian Mono', monospace`;mctx.textAlign='center';mctx.fillText('12',S/2,S*.1);if(!touch.on)drawMapKey(S);}
```
Replace with:
```js
  if(!big)GPS.drawRim(mctx,S,touch.on);
```

### 14. Tests drive the GPS

Find:
```js
window.__game.FIND=FIND;
```
Replace with:
```js
window.__game.FIND=FIND;window.__game.GPS=GPS;
```

### 15. Cache tag

Find:
```js
'./gps.js?v=10'
```
Replace with:
```js
'./gps.js?v=11'
```

### 16. DrawMapKey is not used any more

Find:
```js
// the "M GPS" badge at the bottom of the minimap, so players know which key opens the big map
function drawMapKey(S){
  const h=S*.125,w=S*.4,x=(S-w)/2,y=S*.835,kw=h*.95,p=h*.14;mctx.save();
  mctx.fillStyle='rgba(16,11,8,.88)';mctx.strokeStyle='rgba(234,220,192,.45)';mctx.lineWidth=Math.max(1,S*.006);mctx.beginPath();mctx.roundRect(x,y,w,h,h*.28);mctx.fill();mctx.stroke();
  mctx.fillStyle='#ffb35a';mctx.beginPath();mctx.roundRect(x+p,y+p,kw,h-p*2,h*.18);mctx.fill();
  mctx.textAlign='center';mctx.textBaseline='middle';mctx.font=`700 ${Math.round(S*.08)}px Rubik, system-ui, sans-serif`;
  mctx.fillStyle='#17110d';mctx.fillText('M',x+p+kw/2,y+h*.53);mctx.fillStyle='#fff3dc';mctx.fillText('GPS',x+(p+kw+w)/2,y+h*.53);mctx.restore();
}
```
Delete it.

### 17. The start screen's live golden-hour view (gfx/menu.js)

Find:
```js
else if(!state.started){envUpdate(dt);updateArtCars(dt);if(LZ.mesh){const tt=performance.now()*.001;updateLaserField(tt);updateFlares(tt);updateSkyFlares(dt);updateLightPool();}updateCamera(dt,true);}
```
Replace with:
```js
else if(!state.started)MENU.frame(dt);
```

### 18. Gives the clock, Phoenix and the camera back before a save is loaded or the drop starts

Find:
```js
  if(!ready)return;
  const resumed=
```
Replace with:
```js
  if(!ready)return;MENU.end();
  const resumed=
```

### 19. The view starts with the menu

Find:
```js
function showMenu(){const s=$('#start');
```
Replace with:
```js
function showMenu(){MENU.start();const s=$('#start');
```

### 20. The film borrows the same things, so the menu returns them first

Find:
```js
function playIntro(){$('#start').hidden=true;
```
Replace with:
```js
function playIntro(){MENU.end();$('#start').hidden=true;
```

### 21. Start-screen view and HUD timing; both before applySettings

Find:
```js
    applySettings();pendingSave=loadSave(true);
```
Replace with:
```js
    MENU.init({world:inCtx,play,scene});
    HUD.init({state,P,settings,saveSettings,applySettings,touch,night:()=>night,frames:()=>frameNo});applySettings();pendingSave=loadSave(true);
```

### 22. For tests

Find:
```js
window.__game={fpsMon,
```
Replace with:
```js
window.__game={HUD,MENU,fpsMon,
```

### 23. Cache tag

Find:
```js
'./economy.js?v=18'
```
Replace with:
```js
'./economy.js?v=19'
```

### 24. Cache tag

Find:
```js
'./whatsnew.js?v=2'
```
Replace with:
```js
'./whatsnew.js?v=3'
```

### 25. The count left the HUD, so the phone shows it

Find:
```js
['Good vibes',state.karma],['Gifts given',state.given]
```
Replace with:
```js
['Good vibes',state.karma],['Gifts in pocket',state.gifts.length],['Gifts given',state.given]
```

### 26. A picture of each car, as in the shop

Find:
```js
for(const c of EC.rideCars())h+=`<div class="ph-card${c.driving?' on':''}"><span
```
Replace with:
```js
for(const c of EC.rideCars())h+=`<div class="ph-card eco-car${c.driving?' on':''}">${EC.carPic(c.id)}<span
```

### 27. The two new modules

Find:
```js
import * as HB from './harry.js?v=2';
```
Replace with:
```js
import * as HB from './harry.js?v=2';
import * as HUD from './gfx/hud.js?v=1';
import * as MENU from './gfx/menu.js?v=1';
```

## 2. index.html

`game.js?v=68` and `teaser.js?v=3` are raised here. If the integrator raises game.js further, only the number in index.html changes.

The first `.fine` in the document must stay the one on the start screen, with its text first: game.js rewrites
`$('.fine').firstChild.nodeValue` on touch screens.

## 3. Reduce flashing (G38): what this track gives, what others must do

- `settings.flash` is `'reduced'` or `'full'`. It is saved with the settings, starts as `'reduced'` when the system asks for reduced
  motion, and is switched on the start screen and in the pause menu. `document.body` has the class `calm` while it is on.
- Done here: hurt, camera flash, alarm, badge and prompt animations in gfx/ui.css are eased, at most 2 a second, and stand still
  with `calm`; the start-screen camera stands still too.
- For the owner of fx.js, lasers, strobes, fireworks, DJ and back-to-back sets: read `settings.flash === 'reduced'` and stay at or under
  1 flash a second then, and at or under 3 a second otherwise. The notice on the start screen promises this, so it must be true at release.

## 4. The game bible shows notes for "Chase" to players

`bible/index.html:155` prints `<p class="dev">For Chase: ...</p>` on every card that has a `dev` field: 605 cards, with file and function
names. Some notes also speak to Chase inside the text (docs/bible/data: missions.json:41, blasters.json:1005, eggs.json:650,
art.json:34). The published bible may keep them; the players' copy must not. In `docs/bible/build.sh`, last line, find:
```bash
if [ "$1" = "--game" ]; then rm -rf "$G/bible"; cp -R dist "$G/bible"; echo
```
and replace with (tested on a copy of bible/):
```bash
if [ "$1" = "--game" ]; then rm -rf "$G/bible"; cp -R dist "$G/bible"
python3 - "$G/bible" <<'PY'
import json, glob, sys
n = 0
for f in glob.glob(sys.argv[1] + '/data/*.json'):
    b = json.load(open(f))
    for s in b['sections']:
        for c in s['cards']: n += c.pop('dev', None) is not None
    json.dump(b, open(f, 'w'), ensure_ascii=False)
p = sys.argv[1] + '/index.html'; h = open(p).read(); a = h.index('${c.dev ?'); e = h.index('\n', a); open(p, 'w').write(h[:a] + h[e + 1:])
print('developer notes removed from the players\' copy:', n)
PY
echo
```
Then run `docs/bible/build.sh --game` and check: `grep -rc Chase bible/index.html bible/data` gives 0 everywhere.
To hide the button instead, set `BIBLE_ON = false` in gamebible.js. The button's label "GAME BIBLE" is shown as "Game bible" by gfx/ui.css.

## 5. Pictures for sharing

`RUNNER=share.js test/gfx/run.sh` writes assets/share/preview.jpg (1200 x 630) and the two icon sizes from the running game. Run it again
after the other tracks are merged, so the preview shows the final look.

## 6. New test files

`test/gfx/ui-track.js` with `ui-states.json` (every HUD state and panel, HUD coverage, overlapping, cut-off, small or off-screen text) and
`test/gfx/share.js`, `test/gfx/touch-preload.js` (makes a page believe it is on a phone) and `test/gfx/ui-behave.js` (30 checks of keys, switches,
map clicks and phone tabs: `EVAL_FILE=ui-behave.js OUT=shots-ui/x test/gfx/run.sh`, FAILED must be empty). They run through `test/gfx/run.sh`, for example:
`RUNNER=ui-track.js SIZE=1440x900 OUT=shots-ui/x test/gfx/run.sh` and, for a phone, `TOUCH=1 RUNNER=ui-track.js SIZE=844x390 OUT=shots-ui/ph test/gfx/run.sh`.

## 7. For the characters track

Phoenix's crest stands about 20 cm above the hair (`attachBird`: the head box it is measured from is taller than the head). gfx/menu.js lets it
down onto the hair for the start screen by looking for the head under it, and does nothing once the crest really touches.
