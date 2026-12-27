# Wiring: art (track-art, G28, G29, G30, G32)

Everything the art track needs in files it does not own. Each find text occurs exactly once in its file at the base commit `5a358bb`, and the whole set was checked by applying it to the base files and comparing the result with the tested worktree.

**The quick way:** `python3 docs/graphics/wiring/apply-art.py --check`, then the same without `--check`. It reads `art.json` (the same blocks as below) and reports, without touching it, any text that another track changed first. The two commits that start with `TEMP-WIRING:` on this branch hold the same edits plus raised cache tags; drop them.

## Do these by hand

1. **Cache tags.** Raise each of these once, in every importer, after all tracks are in: `artcars`, `artcars2`, `masters`, `dali`, `weapons`, `stadenco`, `b2b` (imported by `game.js`), and because of the edits below `fx`, `economy`, `story`, `friday`, `sides`, `clubs`, `crude`, `dj`, `props`, `bigcity`, `trip` and `game.js` itself in `index.html`. `gunkit` is already at `v=3` inside `weapons.js`; `artkit.js` and `artcars0.js` (the four first cars: Disco Fish, the Dust Galleon, Neon Snail, Octopus Rex) are new, at `v=1`.
2. **World fingerprint.** `artCarTypes` in `worldhash.js` hashes the cars' *names*, so the new names change it, and `ALL` with it. `artCarTypes` 97a0d653 becomes e43d0fb9 (46 cars before and after). Order, count and positions are the same, and nothing in the save uses a car's name.
3. **The built bible.** `docs/bible/build.sh --game` after the texts are in; do not edit `bible/` by hand. Pictures in `docs/bible/img` that show the old art need retaking: every art car except the seven kept ones, the masters and Mirage pages, the mission faces of "The Lobster Phone", the outfits photo with the harlequin, and in the armory `img/pumpkin.jpg` and `img/baby.jpg`.
4. **Reduce flashing.** `stadenco.js` exports `reduceFlash()`, true when `window.__reduceFlash === true`. When `gfx/look.js` brings `SAFE`, set that flag from the setting (or make the function read `SAFE`), and the bus, the Rangers' light bar, the club drop and Crude Awakening all calm down together. The setting row in the menu belongs to the interface track.
5. **History files.** `REVIEW.md`, `PROGRESS.md`, `README.md` and `docs/bible/review/*` still name the old works. They are a record of what was built, players never see them; the owner may want them out of a public repository.

## Flashing: what is left (appendix C)

| Where | State |
|---|---|
| `stadenco.js` floor, LED wall, strobe, beams | fixed here: at most two swells a second, 250 ms rise, capped; the strobe is a band of light that sweeps the floor |
| `b2b.js` record button | fixed here: 1 Hz, eased |
| `weapons.js`, `gunkit.js` muzzle flash, lamps, particles | fixed here: a fast gun holds one steady glow; lamps breathe; sparkles shimmer |
| `game.js` light bar, map dot, numpad ring | below |
| `fx.js` wanted edge, punch jitter | below: amber to blue, once a second |
| `index.html` crosshair, badges, hearts, water, photo flash, hurt flash | below |
| `dj.js`, `clubs.js`, `crude.js`, `props.js`, `story.js` | below |
| Fireworks, camp lasers, fire | not touched: irregular and small on screen. Keep any new flicker under 20% and let the G38 flash test decide |
| Reduced mode for `clubs.js` beat pulse (2 to 2.3 Hz) | not halved yet; use `SAFE` when it exists |

`test/gfx/arttour` (`RUNNER=arttour OUT=shots-tour test/gfx/run.sh`) visits the blasters, cars, gardens and the bus in the real game, day and night, and counts brightness swings while the bus plays.

---

# The replacements

## `game.js` (78)

**314.** the eight Cubist masks become eight original festival masks (painted in artkit.js)

Find:
````js
stadenco.js?v=3';
import * as B2B from
````
Replace with:
````js
stadenco.js?v=3';
import {playaMask} from './artkit.js?v=1';
import * as B2B from
````

**315.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Picasso masks
````
Replace with:
````js
festival masks: eight papier-mâché faces, painted in artkit.js
````

**316.** the eight Cubist masks become eight original festival masks (painted in artkit.js)

Find:
````js
function drawCubistMask(g,ox,oy,S,seed){
  const r=mulberry32(seed*7919+13);const RR=(a,b)=>a+(b-a)*r();const pk=a=>a[Math.floor(r()*a.length)];
  const PAL=['#f2c14e','#e4572e','#29335c','#f3a712','#8fbf6a','#4f86c6','#f4efe6','#d7263d','#2e294e','#ffb5c2','#2ec4b6','#ff9f1c'];
  const X=v=>ox+v*S,Y=v=>oy+v*S;g.save();g.lineJoin='round';g.lineCap='round';
  // face outline: a lopsided oval
  g.beginPath();const pts=[];for(let i=0;i<14;i++){const a=i/14*Math.PI*2;const rx=.4+RR(-.04,.05),ry=.46+RR(-.04,.04);pts.push([.5+Math.cos(a)*rx*(Math.cos(a)>0?RR(.9,1.1):1),.5+Math.sin(a)*ry]);}
  pts.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.closePath();g.save();g.clip();
  const c1=pk(PAL),c2=pk(PAL),c3=pk(PAL);g.fillStyle=c1;g.fillRect(X(0),Y(0),S,S);
  const sx=RR(.38,.6);g.fillStyle=c2;g.beginPath();g.moveTo(X(sx+RR(-.15,.15)),Y(0));g.lineTo(X(1),Y(0));g.lineTo(X(1),Y(1));g.lineTo(X(sx+RR(-.15,.15)),Y(1));g.fill();
  g.fillStyle=c3;g.globalAlpha=.85;g.beginPath();g.moveTo(X(RR(0,.3)),Y(RR(.55,.75)));g.lineTo(X(RR(.4,.7)),Y(RR(.6,.8)));g.lineTo(X(RR(.2,.5)),Y(1));g.lineTo(X(0),Y(1));g.fill();g.globalAlpha=1;
  g.restore();g.strokeStyle='#111';g.lineWidth=S*.045;g.stroke();
  // eyes: one frontal almond, one profile shape, at different heights
  const eye=(cx,cy,w,h,kind)=>{g.beginPath();if(kind===0){g.moveTo(X(cx-w),Y(cy));g.quadraticCurveTo(X(cx),Y(cy-h*1.6),X(cx+w),Y(cy));g.quadraticCurveTo(X(cx),Y(cy+h*1.6),X(cx-w),Y(cy));}else if(kind===1){g.ellipse(X(cx),Y(cy),w*S,h*S,RR(-.5,.5),0,Math.PI*2);}else{g.moveTo(X(cx-w),Y(cy+h));g.lineTo(X(cx+w),Y(cy));g.lineTo(X(cx-w*.6),Y(cy-h));g.closePath();}
    g.fillStyle='#ffffff';g.fill();g.lineWidth=S*.03;g.stroke();g.beginPath();g.arc(X(cx+RR(-w*.3,w*.3)),Y(cy),S*h*.6,0,Math.PI*2);g.fillStyle=pk(['#111','#1d3557','#3a0ca3']);g.fill();};
  eye(RR(.28,.36),RR(.36,.44),RR(.08,.11),RR(.045,.06),0);eye(RR(.62,.72),RR(.3,.5),RR(.07,.1),RR(.05,.08),Math.floor(r()*3));
  // long profile nose
  g.beginPath();const nx=RR(.45,.55);g.moveTo(X(nx),Y(.3));g.lineTo(X(nx+RR(.08,.16)),Y(.62));g.lineTo(X(nx-RR(0,.05)),Y(.66));g.fillStyle=pk(PAL);g.fill();g.lineWidth=S*.03;g.stroke();
  // mouth and brows
  g.beginPath();const my=RR(.74,.8),mx=RR(.42,.56);g.moveTo(X(mx-.12),Y(my));g.quadraticCurveTo(X(mx),Y(my+RR(-.06,.06)),X(mx+.12),Y(my-RR(0,.04)));g.lineWidth=S*.035;g.stroke();
  g.beginPath();g.moveTo(X(.2),Y(RR(.26,.3)));g.lineTo(X(.42),Y(RR(.22,.3)));g.moveTo(X(.58),Y(RR(.2,.32)));g.lineTo(X(.82),Y(RR(.24,.34)));g.lineWidth=S*.03;g.stroke();
  g.restore();
}
const maskAtlas=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');for(let i=0;i<MASK_N;i++)drawCubistMask(g,(i%4)*256,Math.floor(i/4)*256,256,i+1);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;})();
const
````
Replace with:
````js
const maskAtlas=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');for(let i=0;i<MASK_N;i++)playaMask(g,(i%4)*256,Math.floor(i/4)*256,256,i);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;})();
const
````

**317.** the eight Cubist masks become eight original festival masks (painted in artkit.js)

Find:
````js
drawCubistMask(c.getContext('2d'),0,0,256,i+1
````
Replace with:
````js
playaMask(c.getContext('2d'),0,0,256,i
````

**318.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Melting the clocks
````
Replace with:
````js
Waking the Mirage
````

**319.** the four first cars now come from artcars0.js

Find:
````js
buildArtCar(type){
  const g
````
Replace with:
````js
buildArtCar(type){
  // the four first cars are built in artcars0.js; the shapes below only stand in when that file did not load
  if(AC0)try{let ls=null;if(type==='fish'){ls=makeLasers(4,[0x46f1ff,0xff4fa8],90);ls.position.set(0,8,-.6);}const a=AC0.buildFirstCar(type,{lasers:ls});if(a)return a;}catch(e){console.warn('first car',type,e);}
  const g
````

**320.** the four first cars now come from artcars0.js

Find:
````js
R(4,12),lod};
  for
````
Replace with:
````js
R(4,12),modUpdate:a.update||null,lod};
  for
````

**321.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Rose Period Harlequin
````
Replace with:
````js
Quick-Change Artist
````

**322.** flashing (G38): the flame cannon lights the ground with a swell, not a hard flash

Find:
````js
6*Math.min(1,l*1.8);poofCol[i*3+1]=.85
````
Replace with:
````js
15*Math.min(1,l*1.8);poofCol[i*3+1]=.6
````

**323.** flashing (G38): the flame cannon lights the ground with a swell, not a hard flash

Find:
````js
3);poofLight.intensity=poofFlash*1800;
````
Replace with:
````js
2.4);poofLight.intensity+=(poofFlash*1100-poofLight.intensity)*Math.min(1,dt*9); // the glow swells with the flame, it does not snap on
````

**324.** G28: original work and name in place of an imitation of a named artist

Find:
````js
art by Monet, Van Gogh, Picasso and Dalí
````
Replace with:
````js
the art of the four gardens (Monet, Van Gogh, the Mirror Canyon and the Clockwork Orchard)
````

**325.** G28: original work and name in place of an imitation of a named artist

Find:
````js
artists} of 4 artists. Finishing
````
Replace with:
````js
artists} of 4 gardens. Finishing
````

**326.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Surreal conversations',st.surreal||0],['Soft clocks
````
Replace with:
````js
Chats with dream folk',st.surreal||0],['Sleepy sundials
````

**327.** G28: original work and name in place of an imitation of a named artist

Find:
````js
eyeball, 11 melting clock, 12 fish, 13 lobster
````
Replace with:
````js
lantern, 11 sundial, 12 fish, 13 teapot
````

**328.** G28: original work and name in place of an imitation of a named artist

Find:
````js
5,0,1.5,0,0,0,0,.36,.36,.36);add(cyl,10,6,0,1.52,.33,Math.PI/2,0,0,.15,.03,.15);add(cyl,10,3,0,1.52,.355,Math.PI/2,0,0,.075,.02,.075
````
Replace with:
````js
8,0,1.52,0,0,0,0,.34,.36,.34);add(cyl,10,3,0,1.87,0,0,0,0,.15,.06,.15);add(cyl,10,3,0,1.19,0,0,0,0,.13,.05,.13);for(const s of[-1,1])add(sph,10,3,s*.12,1.56,.31,0,0,0,.035,.05,.03
````

**329.** G28: original work and name in place of an imitation of a named artist

Find:
````js
box,11,3,0,1.6,.08,0,0,0,.03,.2,.02);add(box,11,3,.07,1.52,.08,0,0,.9,.03,.15,.02);
````
Replace with:
````js
cone,11,7,0,1.52,.16,Math.PI/2,0,0,.05,.18,.05);for(let i=0;i<8;i++){const a=i/8*TAU;add(cone,11,8,Math.sin(a)*.45,1.52+Math.cos(a)*.45,0,0,0,-a,.08,.16,.05);}
````

**330.** G28: original work and name in place of an imitation of a named artist

Find:
````js
5,.04,0,0,0,.26,.3,.44);for(const s of[-1,1]){add(cyl,13,9,s*.1,1.85,.15,-.5,0,s*.3,.012,.6,.012);add(cone,13,9,s*.45,1.2,.25,Math.PI/2,0,s*.4,.12,.32,.08);}
````
Replace with:
````js
48,0,0,0,0,.36,.32,.36);add(cone,13,9,.44,1.56,0,0,0,-.75,.09,.34,.09);add(tor,13,9,-.4,1.5,0,0,0,0,.14,.17,.14);add(sph,13,8,0,1.84,0,0,0,0,.07,.07,.07);for(const s of[-1,1])add(sph,13,3,s*.12,1.54,.33,0,0,0,.035,.05,.03);
````

**331.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Dalí mustache
````
Replace with:
````js
walrus moustache
````

**332.** G28: original work and name in place of an imitation of a named artist

Find:
````js
cone,15,3,s*.17,1.42,.3,0,0,-s*1.25,.035,.32,.035);add(cone,15,3,s*.33,1.56,.3,0,0,-s*.2,.02,.2,.02
````
Replace with:
````js
sph,15,3,s*.09,1.41,.3,0,0,-s*.35,.11,.055,.05);add(sph,15,3,s*.19,1.37,.27,0,0,-s*.8,.07,.04,.04
````

**333.** G28: original work and name in place of an imitation of a named artist

Find:
````js
y-=d*d*1.6;z+=d*.15;} // melt the clock face downward
````
Replace with:
````js
z+=d*.12;} // the sundial nods forward: it is asleep
````

**334.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Dalí's playa
````
Replace with:
````js
the Mirage (dali.js)
````

**335.** G28: original work and name in place of an imitation of a named artist

Find:
````js
console.warn('Dali module failed
````
Replace with:
````js
console.warn('Mirage module failed
````

**336.** G28: original work and name in place of an imitation of a named artist

Find:
````js
I am running late. Or melting. Same thing.','What time is it? Soft o’clock.','Never wind me before noon
````
Replace with:
````js
Shh. It’s ten past nap.','I tell the time. I never tell it to hurry.','Is it tomorrow yet? Wake me when it is
````

**337.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Check my second drawer. No, the other one.','I keep my feelings in the bottom drawer.','Want a drawer? I have plenty
````
Replace with:
````js
Nothing for you today. Tomorrow you get two nothings.','The pigeon reads the postcards first. I pretend not to know.','Do I look like a man who loses letters? Don’t answer that
````

**338.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Hello? Is it me you’re calling?','Lobsters are the telephones of the sea.','Pinch me, I’m dreaming
````
Replace with:
````js
I’m a little early. So is the milk.','Everything looks better after four minutes.','Careful, I’m full of opinions and nearly boiling
````

**339.** G28: original work and name in place of an imitation of a named artist

Find:
````js
I see you. I see everything.','Don’t blink. I never do.','Your aura is very orange today
````
Replace with:
````js
Follow me. I have no idea where I’m going, but it will be well lit.','I was a very good idea once. Then somebody hung me on a stick.','Moths. Lovely people. No sense of personal space
````

**340.** G28: original work and name in place of an imitation of a named artist

Find:
````js
My mustache is an antenna to the dream.','Wax on. Wax forever.','I am not a man. I am a mustache with a man attached
````
Replace with:
````js
Go on. Everybody wants a hug until they read the label.','I had a drink in April. I’m fine.','I’m not prickly. I’m well defended
````

**341.** G28: original work and name in place of an imitation of a named artist

Find:
````js
The view is better from up here, darling.','The elephants taught me everything.','Mind my ankles
````
Replace with:
````js
There’s a robin upstairs. We share the rent.','I can see your camp from here. You left a sock out.','Going down is the hard part. I’ve been up since Tuesday
````

**342.** G28: original work and name in place of an imitation of a named artist

Find:
````js
I am not lost. The ocean is.','Glub. That means hello.','Have you seen my bicycle? It swims
````
Replace with:
````js
He drives. I just hold the bowl.','We came for the sea. There has been a mix-up.','Blub. He says hello. He says everything is hello
````

**343.** G28: original work and name in place of an imitation of a named artist

Find:
````js
am not on fire. I am on inspiration.','Warm, isn’t it?','Sit by me, I’m cozy
````
Replace with:
````js
only have the one evening, so let’s make it a long one.','Lovely party. Please nobody sing Happy Birthday.','I’m shorter than I was at lunch
````

**344.** G28: original work and name in place of an imitation of a named artist

Find:
````js
giant elephants striding over the city
````
Replace with:
````js
lost lighthouses striding over the city, looking for the sea
````

**345.** G28: original work and name in place of an imitation of a named artist

Find:
````js
the seven soft clocks
  CLOCK
````
Replace with:
````js
the seven sleepy sundials
  CLOCK
````

**346.** G28: original work and name in place of an imitation of a named artist

Find:
````js
);
  // lobster telephone, out past
````
Replace with:
````js
);
  // the Oracle Radio, out past
````

**347.** G28: original work and name in place of an imitation of a named artist

Find:
````js
lips sofas double as bounce pads
````
Replace with:
````js
Sir Boing the sausage-dog sofa doubles as a bounce pad
````

**348.** G28: original work and name in place of an imitation of a named artist

Find:
````js
floating eyes watch
````
Replace with:
````js
doors that peep at
````

**349.** G28: original work and name in place of an imitation of a named artist

Find:
````js
surreal walkers
````
Replace with:
````js
the dream folk
````

**350.** G28: original work and name in place of an imitation of a named artist

Find:
````js
lobster phone rings
````
Replace with:
````js
the Oracle Radio tunes itself in
````

**351.** G28: original work and name in place of an imitation of a named artist

Find:
````js
lips bounce pads
````
Replace with:
````js
Sir Boing
````

**352.** G28: original work and name in place of an imitation of a named artist

Find:
````js
drawer Venus refills its drawers
````
Replace with:
````js
the Lost Property Owl finds something new
````

**353.** G28: original work and name in place of an imitation of a named artist

Find:
````js
The drawers are empty. Venus is restocking
````
Replace with:
````js
Every little door is empty. The Lost Property Owl is out looking for more
````

**354.** G28: original work and name in place of an imitation of a named artist

Find:
````js
soft pocket watch','tiny crutch','single ant (friendly)','drawer knob','dream sticker','melted crayon','mustache wax
````
Replace with:
````js
left sock','brass whistle','very small umbrella','key to somewhere else','dream sticker','half a crayon','single glove (friendly)
````

**355.** G28: original work and name in place of an imitation of a named artist

Find:
````js
You open one of Venus’s drawers and find a ${item}
````
Replace with:
````js
The Lost Property Owl opens a little door and hands you a ${item}. Nobody has claimed it in years
````

**356.** G28: original work and name in place of an imitation of a named artist

Find:
````js
surreal chat
````
Replace with:
````js
chat with the dream folk
````

**357.** G28: original work and name in place of an imitation of a named artist

Find:
````js
kbd>E</kbd>Answer the lobster';
  if(dali
````
Replace with:
````js
kbd>E</kbd>Listen to the Oracle Radio';
  if(dali
````

**358.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Open a drawer
````
Replace with:
````js
Ask the Lost Property Owl
````

**359.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Take the soft clock
````
Replace with:
````js
Pick up the sleepy sundial
````

**360.** G28: original work and name in place of an imitation of a named artist

Find:
````js
clockhead',drawerman:'drawer man',lobsterhead:'lobster-head',eyehead:'eye-head',mustache:'mustache',stilts:'stilt walker',fishhead:'fish-head',burningcoat:'burning coat
````
Replace with:
````js
sundial in pyjamas',drawerman:'letterbox man',lobsterhead:'teapot-head',eyehead:'lantern-head',mustache:'cactus-head',stilts:'stilt walker',fishhead:'goldfish',burningcoat:'candle-head
````

**361.** G28: original work and name in place of an imitation of a named artist

Find:
````js
lobster is calling','You lift the lobster to your ear. A velvet voice with an enormous mustache purrs: "Phoenix. Time on this playa has gone soft. Seven clocks are melting across the city. Gather them before they drip away, and I will teach you to bend the hours."','Collect the clocks
````
Replace with:
````js
Oracle Radio','The valves glow, the dial spins to a number that isn’t on it, and a velvet voice purrs from under an enormous moustache of antenna wire: "Phoenix. Seven sundials have nodded off around the city, and it has been a quarter past three for days. Carry them home to me before the whole playa sleeps in, and I will teach you to stretch a minute."','Collect the sundials
````

**362.** G28: original work and name in place of an imitation of a named artist

Find:
````js
melting clocks. They show as purple marks on your map.');},'Hang up
````
Replace with:
````js
sleepy sundials. They show as purple marks on your map.');},'Switch it off
````

**363.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Magnificent. Hold the hours loosely, and they will stretch for you." Warmth pours through the lobster and into your hands. You can now melt
````
Replace with:
````js
Seven yawns, safe and sound. Listen closely: a minute is only a rubber band that nobody has pulled." The valves hum, and the hum settles in your fingers. You can now stretch
````

**364.** G28: original work and name in place of an imitation of a named artist

Find:
````js
stunts.','Melt it',()=
````
Replace with:
````js
stunts.','Stretch it',()=
````

**365.** G28: original work and name in place of an imitation of a named artist

Find:
````js
bender','Press X to melt
````
Replace with:
````js
stretcher','Press X to stretch
````

**366.** G28: original work and name in place of an imitation of a named artist

Find:
````js
clocks still melting
````
Replace with:
````js
sundials still snoring
````

**367.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Sweet dreams, Phoenix." The lobster clicks its claws and hangs up
````
Replace with:
````js
This is the Oracle Radio, closing down for the night. Mind the stairs." The moustache twitches and the valves go dark
````

**368.** G28: original work and name in place of an imitation of a named artist

Find:
````js
clocks gathered. The lobster telephone is ringing out past the Temple.');else floatText(`Soft clock
````
Replace with:
````js
sundials gathered. The Oracle Radio is humming your name out past the Temple.');else floatText(`Sleepy sundial
````

**369.** G28: original work and name in place of an imitation of a named artist

Find:
````js
addKarma(5,'soft clock');
}
function
````
Replace with:
````js
addKarma(5,'sleepy sundial');
}
function
````

**370.** G28: original work and name in place of an imitation of a named artist

Find:
````js
clocks found. Answer the lobster telephone out past the Temple at 11:30.':`Find the melting clocks
````
Replace with:
````js
sundials found. Take them to the Oracle Radio out past the Temple at 11:30.':`Find the sleepy sundials
````

**371.** flashing (G38): eased, slower, never a hard switch

Find:
````js
m.material.emissiveIntensity=(Math.sin(t*16)>0)===!!i?6:.3;});
````
Replace with:
````js
const k=.5+.5*Math.sin(t*(SB.reduceFlash()?5:9)+i*Math.PI);m.material.emissiveIntensity=.5+(SB.reduceFlash()?1.6:3.5)*k*k;}); // the two lamps swell in turn, 1.4 times a second, never a hard switch
````

**372.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Picasso, Dalí
````
Replace with:
````js
the Mirror Canyon, the Clockwork Orchard
````

**373.** the four first cars now come from artcars0.js

Find:
````js
=
let MS=null,AC
````
Replace with:
````js
=
let MS=null,AC0=null,AC
````

**374.** the four first cars now come from artcars0.js

Find:
````js
AC=null;}
  try{AC2
````
Replace with:
````js
AC=null;}
  try{AC0=AC&&await import('./artcars0.js?v=1');}catch(e){console.warn('artcars0.js failed to load',e);AC0=null;} // after artcars.js, which hands the shared kit its materials
  try{AC2
````

**375.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Pablo Picasso',dali:'Salvador Dalí
````
Replace with:
````js
the Mirror Canyon',dali:'the Clockwork Orchard
````

**376.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Picasso co-invented Cubism, showing a face from several angles at once. African and Iberian masks shaped his breakthrough, and he moved through Blue, Rose and Cubist periods
````
Replace with:
````js
The Mirror Canyon was built by eleven burners who could not agree on what a mirror is for. Nothing in it shows you quite what is there. Several people have proposed to themselves here
````

**377.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Dalí called his soft watches "the camembert of time". He painted dreams with photographic precision so the impossible would feel real
````
Replace with:
````js
In the Clockwork Orchard, time grows on trees and has to be picked by hand before it goes off. The gardeners come at five to nine. They have always come at five to nine
````

**378.** G28: original work and name in place of an imitation of a named artist

Find:
````js
  pic_bull:'Picasso’s "Guernica" (1937) protested the bombing of a Basque town. The bull and horse are its central figures.',
  pic_weeping:'"The Weeping Woman" (1937) uses fractured, acidic colors to show grief.',
  pic_harlequin:'In his Rose Period Picasso painted circus performers and harlequins in warm pinks.',
  dali_hand_egg:'"Metamorphosis of Narcissus" (1937) pairs a kneeling figure with a hand holding an egg that sprouts a flower.',
  dali_spindly_horse:'In "The Temptation of St Anthony" (1946), animals walk on impossibly long, thin legs.',

````
Replace with:
````js
  pic_masks:'Every mirror in the stack keeps its own weather. Take a coat for the fourth one.',
  pic_head:'Ask it how you look. It always nods. It nods at everybody, but do not spoil it for the others.',
  pic_bull:'The whale has been crossing this screen since the gate opened. It should reach the last panel in about three years.',
  pic_weeping:'Somebody stood a puddle up to look behind it. The town in it was on the way to the seaside, and still is.',
  pic_harlequin:'Three mirrors, four hats, no curtain. The record is eleven costumes in one minute, held by a retired dentist.',
  dali_hand_egg:'She has kept the same hour since 1911 and gives a little of it to every sapling.',
  dali_spindly_horse:'The highest minutes are the ripest. Somebody has to go up there.',
  dali_ants_clock:'Half an hour, cut fresh this morning. The caterpillar eats one second every second, so it comes out right.',

````

**379.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Untitled'}`,`After ${ARTIST
````
Replace with:
````js
Untitled'}`,`${/^the /.test(ARTIST_NAME[m.def.artist])?'In':'After'} ${ARTIST
````

**380.** G28: original work and name in place of an imitation of a named artist

Find:
````js
admired the masters
````
Replace with:
````js
walked all four gardens
````

**381.** G28: original work and name in place of an imitation of a named artist

Find:
````js
artists} of 4 artists`);
}
//
````
Replace with:
````js
artists} of 4 gardens`);
}
//
````

**382.** the far version of a car must keep the baked night light, or cars go dark at distance

Find:
````js
attributes.color.clone()
````
Replace with:
````js
attributes.color.clone());if(src.attributes.lit)geo.setAttribute('lit',src.attributes.lit.clone()
````

**383.** G28: original work and name in place of an imitation of a named artist

Find:
````js
======= melting time (bullet
````
Replace with:
````js
======= stretching time (bullet
````

**384.** G28: original work and name in place of an imitation of a named artist

Find:
````js
in a dream might teach you to bend
````
Replace with:
````js
on the radio might teach you to stretch
````

**385.** G28: original work and name in place of an imitation of a named artist

Find:
````js
re-solidifying
````
Replace with:
````js
springing back
````

**386.** G28: original work and name in place of an imitation of a named artist

Find:
````js
stuntText('Time melts','The world
````
Replace with:
````js
stuntText('Time stretches','The world
````

**387.** G28: original work and name in place of an imitation of a named artist

Find:
````js
meltPower&&['X','Melt time'],
````
Replace with:
````js
meltPower&&['X','Stretch time'],
````

**388.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Math.sin(performance.now()*.012)>0?'#ff3b2e':'#3b7bff'
````
Replace with:
````js
`hsl(${35+175*(.5+.5*Math.sin(performance.now()*.006))},95%,62%)`
````

**389.** flashing (G38): eased, slower, never a hard switch

Find:
````js
Math.sin(now*.014)>0,r=(big?16:10)+Math.sin(now*.007)*3;
````
Replace with:
````js
.5+.5*Math.sin(now*.009),r=(big?16:10)+Math.sin(now*.007)*3; // swells about once and a half a second, never a hard blink
````

**390.** G28: original work and name in place of an imitation of a named artist

Find:
````js
stroke();
    if(on){mctx.fillStyle
````
Replace with:
````js
stroke();
    {mctx.fillStyle
````

**391.** flashing (G38): eased, slower, never a hard switch

Find:
````js
big?8:5.5)/k,0,TAU
````
Replace with:
````js
big?8:5.5)*(.55+.45*on)/k,0,TAU
````

## `friday.js` (15)

**296.** G28: original work and name in place of an imitation of a named artist

Find:
````js
pieces of the cubist face
function
````
Replace with:
````js
pieces of the big nodding mirror
function
````

**297.** G28: original work and name in place of an imitation of a named artist

Find:
````js
 ownMat(0x161616);
  const
````
Replace with:
````js
 ownMat(0xdff4ff, { flatShading: true, emissive: 0x9ad8ff, emissiveIntensity: .5 });
  const
````

**298.** G28: original work and name in place of an imitation of a named artist

Find:
````js
SphereGeometry(.18, 10, 8), ownMat(0xffffff), -.15, .12, .5), mesh(new THREE.SphereGeometry(.09, 8, 6), k, -.15, .12, .66
````
Replace with:
````js
OctahedronGeometry(.34), k, -.3, .4, .35
````

**299.** G28: original work and name in place of an imitation of a named artist

Find:
````js
with the Picasso
````
Replace with:
````js
in the Mirror Canyon
````

**300.** G28: original work and name in place of an imitation of a named artist

Find:
````js
title: 'Put the face back together',
````
Replace with:
````js
title: 'Put the mirror back together',
````

**301.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Piece of the face ${F().got
````
Replace with:
````js
Piece of mirror ${F().got
````

**302.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Picasso face
````
Replace with:
````js
big nodding mirror
````

**303.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Cubist Head and press E to put the face back
````
Replace with:
````js
Second Opinion, the big hand mirror, and press E to put it back together
````

**304.** G28: original work and name in place of an imitation of a named artist

Find:
````js
r + 4 ? 'Put the face back together' 
````
Replace with:
````js
r + 4 ? 'Put the mirror back together' 
````

**305.** G28: original work and name in place of an imitation of a named artist

Find:
````js
nose is on the side and both eyes are on the left. Perfect
````
Replace with:
````js
big mirror looks you up and down, and nods. It says the scarf was the right choice
````

**306.** G28: original work and name in place of an imitation of a named artist

Find:
````js
a telephone is ringing. It sounds like a lobster
````
Replace with:
````js
an old radio has switched itself on. It is asking for you by name
````

**307.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Answer the lobster
````
Replace with:
````js
The Oracle Radio
````

**308.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Lobster Phone is ringing. Go to it and press E to answer.' : st === 1 ? (n < 7 ? `Find the 7 melting clocks and press E to take each one. Found: ${n} of 7.` : 'You have all 7 clocks! Go back to the Lobster Phone and press E.') : 'You already know how to bend time. Go to the Lobster Phone
````
Replace with:
````js
Oracle Radio is humming your name. Go to it and press E to listen.' : st === 1 ? (n < 7 ? `Find the 7 sleepy sundials and press E to pick each one up. Found: ${n} of 7.` : 'You have all 7 sundials! Go back to the Oracle Radio and press E.') : 'You already know how to stretch time. Go to the Oracle Radio
````

**309.** G28: original work and name in place of an imitation of a named artist

Find:
````js
lobster clears its throat. "The thief bent time
````
Replace with:
````js
moustache crackles. "The thief stretched a minute
````

**310.** G28: original work and name in place of an imitation of a named artist

Find:
````js
bent it back."\n\nIt clicks a claw
````
Replace with:
````js
let it snap back."\n\nA valve blinks
````

## `story.js` (2)

**413.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Math.random() < .5 ? .1 : 1.2;
````
Replace with:
````js
.62 + .38 * Math.sin(seq.t * 13);   // it gutters twice a second, it does not strobe
````

**414.** G28: original work and name in place of an imitation of a named artist

Find:
````js
A lobster in a tiny top hat, with a very fine moustache, clicks one claw at you
````
Replace with:
````js
An old radio with a very fine moustache of wire trots past on four brass legs, turns its own dial
````

## `sides.js` (11)

**402.** G28: original work and name in place of an imitation of a named artist

Find:
````js
== S44: Kusama's lost dots
````
Replace with:
````js
== S44: the lost dots
````

**403.** G28: original work and name in place of an imitation of a named artist

Find:
````js
glowing line figure, one arm
````
Replace with:
````js
glowing chalk hare, one arm
````

**404.** G28: original work and name in place of an imitation of a named artist

Find:
````js
 0, 3.6, 0)); L(0
````
Replace with:
````js
 0, 3.6, 0)); for (const s of [-1, 1]) L(s * .16, 3.9, s * (.3 + pose * .12), 4.85 - (s > 0 ? pose * .3 : 0)); L(0
````

**405.** G28: original work and name in place of an imitation of a named artist

Find:
````js
n < 7 ? `Figure ${n + 1
````
Replace with:
````js
n < 7 ? `Hare ${n + 1
````

**406.** G28: original work and name in place of an imitation of a named artist

Find:
````js
the Dalí lips bounce pad
````
Replace with:
````js
Sir Boing, the bounce sofa,
````

**407.** G28: original work and name in place of an imitation of a named artist

Find:
````js
title: 'Kusama’s lost dots
````
Replace with:
````js
title: 'The lost dots
````

**408.** G28: original work and name in place of an imitation of a named artist

Find:
````js
glowing figures dancing
````
Replace with:
````js
glowing hares dancing
````

**409.** G28: original work and name in place of an imitation of a named artist

Find:
````js
dancing figures', setup
````
Replace with:
````js
dancing hares', setup
````

**410.** G28: original work and name in place of an imitation of a named artist

Find:
````js
glowing chalk figures dance around
````
Replace with:
````js
glowing chalk hares dance around
````

**411.** G28: original work and name in place of an imitation of a named artist

Find:
````js
figure is dancing near 4:45. Go and say hello.' : `Each figure
````
Replace with:
````js
hare is dancing near 4:45. Go and say hello.' : `Each hare
````

**412.** G28: original work and name in place of an imitation of a named artist

Find:
````js
figures', 'neon'); later(() => X().toast('The last figure
````
Replace with:
````js
hares', 'neon'); later(() => X().toast('The last hare
````

## `economy.js` (1)

**295.** G28: original work and name in place of an imitation of a named artist

Find:
````js
Melting Clock
````
Replace with:
````js
Drowsy Hour
````

## `trip.js` (1)

**415.** G28: original work and name in place of an imitation of a named artist

Find:
````js
flat circle. Or a soft clock
````
Replace with:
````js
rubber band. Somebody is pulling it
````

## `bigcity.js` (1)

**11.** G28: original work and name in place of an imitation of a named artist

Find:
````js
giant elephants and giraffes
````
Replace with:
````js
lost lighthouses and tea camels
````

## `index.html` (9)

**392.** flashing (G38): eased, slower, never a hard switch

Find:
````html
animation:flash .3s steps(2) infinite
````
Replace with:
````html
animation:flash .7s ease-in-out infinite
````

**393.** flashing (G38): eased, slower, never a hard switch

Find:
````html
animation:flash .5s steps(2) infinite
````
Replace with:
````html
animation:flash .8s ease-in-out infinite
````

**394.** flashing (G38): eased, slower, never a hard switch

Find:
````html
animation:flash .6s steps(2) infinite
````
Replace with:
````html
animation:flash .8s ease-in-out infinite
````

**395.** flashing (G38): eased, slower, never a hard switch

Find:
````html
.9s steps(2)
````
Replace with:
````html
1.1s ease-in-out
````

**396.** flashing (G38): eased, slower, never a hard switch

Find:
````html
hurtFlash{0%{opacity:1}100%{opacity:0}
````
Replace with:
````html
hurtFlash{0%{opacity:0}25%{opacity:.8}100%{opacity:0}
````

**397.** flashing (G38): eased, slower, never a hard switch

Find:
````html
ecFlash .45s ease-out}
@keyframes
````
Replace with:
````html
ecFlash .7s ease-in-out}
@keyframes
````

**398.** G28: original work and name in place of an imitation of a named artist

Find:
````html
opacity:.85}100%{opacity
````
Replace with:
````html
opacity:0}40%{opacity:.5}100%{opacity
````

**399.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Persistence of Memory
````
Replace with:
````html
Seven Sleepy Sundials
````

**400.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Melt time, once the Dream
````
Replace with:
````html
Stretch time, once the Oracle Radio
````

## `fx.js` (3)

**311.** flashing (G38): eased, slower, never a hard switch

Find:
````js
03 * sin(uTime * 60
````
Replace with:
````js
015 * sin(uTime * 24
````

**312.** flashing (G38): eased, slower, never a hard switch

Find:
````js
edge pulse (red/blue ranger lights)
````
Replace with:
````js
edge: the ranger lights roll from amber to blue and back, once a second, never a hard switch
````

**313.** flashing (G38): eased, slower, never a hard switch

Find:
````js
9, .1, .15), vec3(.1, .3, 1.), step(0., sin(uTime * 9.))) * .22
````
Replace with:
````js
95, .52, .12), vec3(.12, .34, 1.), .5 + .5 * sin(uTime * 6.)) * .2
````

## `clubs.js` (3)

**12.** flashing (G38): eased, slower, never a hard switch

Find:
````js
flash = .4 + .6 * k; confetti(c, k); };
````
Replace with:
````js
want = (window.__reduceFlash === true ? .25 : 1) * (.35 + .45 * k); confetti(c, k); };   // the drop swells in over a quarter of a second
````

**13.** flashing (G38): eased, slower, never a hard switch

Find:
````js
uK*sin(uB*25.)*.3;
    gl
````
Replace with:
````js
uK*sin(uB*6.2832)*.22;
    gl
````

**14.** flashing (G38): eased, slower, never a hard switch

Find:
````js
vis;
    c.flash 
````
Replace with:
````js
vis;
    if (c.want) { c.flash = Math.min(c.want, c.flash + dt * 3.4); if (c.flash >= c.want) c.want = 0; } else c.flash 
````

## `crude.js` (3)

**15.** flashing (G38): eased, slower, never a hard switch

Find:
````js
if (dd < 900 && X.flash) X.flash();
````
Replace with:
````js
// no photo flash over the whole picture here: the fireball and the grade carry the moment
````

**16.** flashing (G38): eased, slower, never a hard switch

Find:
````js
 Math.exp(-t * 1.4);
````
Replace with:
````js
 Math.min(1, t / .28) * Math.exp(-t * 1.4);   // the light swells over a quarter of a second, it never snaps on
````

**17.** flashing (G38): eased, slower, never a hard switch

Find:
````js
flashMat.opacity = Math.max(0, 1 - t
````
Replace with:
````js
flashMat.opacity = (window.__reduceFlash === true ? .3 : .7) * Math.min(1, t / .28) * Math.max(0, 1 - t
````

## `dj.js` (2)

**18.** flashing (G38): eased, slower, never a hard switch

Find:
````js
.5s steps(2)
````
Replace with:
````js
1s ease-in-out
````

**19.** flashing (G38): eased, slower, never a hard switch

Find:
````js
border-color:transparent}}
#dj .djm
````
Replace with:
````js
border-color:rgba(255,210,63,.25)}}
#dj .djm
````

## `props.js` (1)

**401.** flashing (G38): eased, slower, never a hard switch

Find:
````js
(t * 1.3 % 1) < .08; strobe.material.opacity = on ? 1 : 0; strobeM.emissiveIntensity = on ? 6 : .3;
````
Replace with:
````js
Math.max(0, Math.sin(t * 5)) ** 6; strobe.material.opacity = on; strobeM.emissiveIntensity = .3 + 5 * on;   // a beacon that swells (0.8 a second), it does not blink
````

## `STORY.md` (10)

**1.** G28: original work and name in place of an imitation of a named artist

Find:
````text
Lobster Phone** | Dalí piece
````
Replace with:
````text
Oracle Radio** | the Mirage
````

**2.** G28: original work and name in place of an imitation of a named artist

Find:
````text
moustache; bends time |

````
Replace with:
````text
moustache; stretches time |

````

**3.** G28: original work and name in place of an imitation of a named artist

Find:
````text
a dream a lobster with a moustache
````
Replace with:
````text
a dream an old radio with a moustache
````

**4.** G28: original work and name in place of an imitation of a named artist

Find:
````text
Picasso: the scattered faces** | The wind blew the Picasso piece apart. Find 5 cubist
````
Replace with:
````text
The Mirror Canyon: the scattered mirror** | The wind blew the big nodding mirror apart. Find 5
````

**5.** G28: original work and name in place of an imitation of a named artist

Find:
````text
the face back together. | Cubist
````
Replace with:
````text
it back together. | Facets
````

**6.** G28: original work and name in place of an imitation of a named artist

Find:
````text
lobster is calling** | The Lobster Phone rings at the Dalí piece: "The thief bent time to get away. Bend it back." Gather the 7 melting clocks (the Dream, as today). | Melting Clock Cannon + melt
````
Replace with:
````text
Oracle Radio** | The Oracle Radio hums your name in the Mirage: "The thief stretched a minute to get away. Let it snap back." Gather the 7 sleepy sundials (the Dream, as today). | Drowsy Hour Cannon + stretch
````

**7.** G28: original work and name in place of an imitation of a named artist

Find:
````text
S44 | **Kusama's lost dots
````
Replace with:
````text
S44 | **The lost dots
````

**8.** G28: original work and name in place of an imitation of a named artist

Find:
````text
Cubist Scattergun, Starry Night Rifle, Melting Clock
````
Replace with:
````text
Facets Scattergun, Starry Night Rifle, Drowsy Hour
````

**9.** G28: original work and name in place of an imitation of a named artist

Find:
````text
another (the Lobster Phone's voice
````
Replace with:
````text
another (the Oracle Radio's voice
````

**10.** G28: original work and name in place of an imitation of a named artist

Find:
````text
Water Lily Marksman, Cubist Scattergun, Bass
````
Replace with:
````text
Water Lily Marksman, Facets Scattergun, Bass
````

## `docs/armory.html` (27)

**20.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Jackson Pollock
````
Replace with:
````html
Splatterwork
````

**21.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Action painting, now with extra action: drip, flick and splat Rangers into a happy daze
````
Replace with:
````html
Loaded with every colour left over from the art tents. Rangers come out of it dazed, smiling and slightly mauve
````

**22.** G28: original work and name in place of an imitation of a named artist

Find:
````html
René Magritte
````
Replace with:
````html
Daydream
````

**23.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Ceci n’est pas une prison: a bubble that floats a Ranger gently into the clouds
````
Replace with:
````html
Blows one big daydream. The Ranger floats off inside it, nightcap included, and comes back rested
````

**24.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Pop Soup Snapper','S','Andy Warhol
````
Replace with:
````html
Noodle Cup Snapper','S','The Night Market
````

**25.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Thirty-two flavors of soup can, each popping into a sticky puddle. Fifteen minutes of fame
````
Replace with:
````html
Instant noodles, fired hot. Three minutes to cook
````

**26.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Grid Rifle','R','Piet Mondrian
````
Replace with:
````html
Patchwork Rifle','R','The Night Stitchers
````

**27.** G28: original work and name in place of an imitation of a named artist

Find:
````html
red, yellow and blue. Land all three and the Ranger is boxed into a painting
````
Replace with:
````html
quilt square. Land all three and the Ranger is tucked in for the night
````

**28.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Repeater','R','Frida Kahlo','R','Lever
````
Replace with:
````html
Repeater','R','Moonbeam','R','Lever
````

**29.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Yayoi Kusama
````
Replace with:
````html
Confetti Dots
````

**30.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Infinity polka dots per second
````
Replace with:
````html
Hole-punch confetti at party speed
````

**31.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Cut-Out Sprayer','P','Henri Matisse
````
Replace with:
````html
Paper Scrap Sprayer','P','Two Pairs of Scissors
````

**32.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Studio 54 disco ball
````
Replace with:
````html
The Mirrorball Union
````

**33.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Cubist Scattergun','G','Pablo Picasso
````
Replace with:
````html
Facets Scattergun','G','Facets
````

**34.** G28: original work and name in place of an imitation of a named artist

Find:
````html
angular shards','Rangers see you from every side at once and run toward the wrong one
````
Replace with:
````html
glass slivers','Eight slivers of cut glass, eight tiny reflections of you. Rangers chase the wrong seven
````

**35.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Georgia O’Keeffe
````
Replace with:
````html
The Altar Gardeners
````

**36.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Roy Lichtenstein
````
Replace with:
````html
Halftone
````

**37.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Ben-Day shell that goes POW! in four colors and blows everyone back a panel
````
Replace with:
````html
misprinted sunrise that goes POW! and tips everyone gently off the page
````

**38.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Cai Guo-Qiang
````
Replace with:
````html
The Midnight Committee
````

**39.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Composition Bouncer','L','Wassily Kandinsky
````
Replace with:
````html
Toy Box Bouncer','L','Shapes
````

**40.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Circles, triangles and squiggles that ricochet off the ground three times
````
Replace with:
````html
Everything from the bottom of the toy box, bouncing three times on its way out
````

**41.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Keith Haring × Wassily Kandinsky
````
Replace with:
````html
Doodle
````

**42.** G28: original work and name in place of an imitation of a named artist

Find:
````html
A dancing ribbon of pure neon line-art. Hold to paint
````
Replace with:
````html
The margin of every schoolbook, turned up to full brightness. Hold to scribble
````

**43.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Melting Clock Cannon','H','Salvador Dalí
````
Replace with:
````html
Drowsy Hour Cannon','H','Mirage
````

**44.** G28: original work and name in place of an imitation of a named artist

Find:
````html
The persistence of memory, weaponised: a golden orb that makes time go all droopy
````
Replace with:
````html
Rolls out a small golden afternoon. Anyone near it feels three o’clock coming on and has to slow right down
````

**45.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Fifteen-Minutes Stand-In','T','Andy Warhol
````
Replace with:
````html
Cardboard Stand-In','T','Halftone
````

**46.** G28: original work and name in place of an imitation of a named artist

Find:
````html
silkscreened cardboard Phoenix
````
Replace with:
````html
cardboard Phoenix, slightly misprinted
````

## `docs/bible/SCHEMA.md` (4)

**47.** G28: original work and name in place of an imitation of a named artist

Find:
````text
Infinity Pumpkin
````
Replace with:
````text
Lantern Gourd
````

**48.** G28: original work and name in place of an imitation of a named artist

Find:
````text
After Yayoi Kusama",              
````
Replace with:
````text
By The Firefly Hotel",             
````

**49.** G28: original work and name in place of an imitation of a named artist

Find:
````text
artcars2.js · buildKusama()",    
````
Replace with:
````text
artcars2.js · buildGourd()",    
````

**50.** G28: original work and name in place of an imitation of a named artist

Find:
````text
Guernica, Guitar
````
Replace with:
````text
screens
````

## `docs/bible/build.sh` (1)

**51.** the bible needs the new shared module

Find:
````sh
for m in artcars
````
Replace with:
````sh
for m in artkit.js artcars
````

## `docs/bible/data/art.json` (115)

**52.** G28: original work and name in place of an imitation of a named artist

Find:
````json
after four famous painters stand on the playa: Monet, Van Gogh, Picasso and Dalí
````
Replace with:
````json
stand on the playa in four gardens: Monet, Van Gogh, the Mirror Canyon and the Clockwork Orchard
````

**53.** G28: original work and name in place of an imitation of a named artist

Find:
````json
plays and a card pops up with the title, the artist and a fun fact.",
          "steps": [
            "Walk
````
Replace with:
````json
plays and a card pops up with the title, the garden it belongs to and something worth knowing.",
          "steps": [
            "Walk
````

**54.** G28: original work and name in place of an imitation of a named artist

Find:
````json
different pieces from all 4 artists (Monet, Van Gogh, Picasso, Dalí).",
            "You become
````
Replace with:
````json
different pieces from all 4 gardens (Monet, Van Gogh, the Mirror Canyon, the Clockwork Orchard).",
            "You become
````

**55.** G28: original work and name in place of an imitation of a named artist

Find:
````json
the Starry Night Wizard and the Rose Period Harlequin."
          ],
          "does"
````
Replace with:
````json
the Starry Night Wizard and the Quick-Change Artist."
          ],
          "does"
````

**56.** G28: original work and name in place of an imitation of a named artist

Find:
````json
square in its artist's colour: Monet lilac, Van Gogh yellow, Picasso blue, Dalí orange.
````
Replace with:
````json
square in its garden's colour: Monet lilac, Van Gogh yellow, the Mirror Canyon blue, the Clockwork Orchard orange.
````

**57.** G28: original work and name in place of an imitation of a named artist

Find:
````json
100–214 m. Picasso: 11:51–1:51, 274–382 m. Dalí: 10:39–12:18, 307–440 m. Picasso and Dalí stand on
````
Replace with:
````json
100–214 m. The Mirror Canyon: 11:51–1:51, 274–382 m. The Clockwork Orchard: 10:39–12:18, 307–440 m. The last two stand on
````

**58.** G28: original work and name in place of an imitation of a named artist

Find:
````json
offscreen boots the later Van Gogh, Picasso and Dalí pieces landed elsewhere (buildMasters
````
Replace with:
````json
offscreen boots the later Van Gogh, Mirror Canyon and Orchard pieces landed elsewhere (buildMasters
````

**59.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-pic-masks",
          "name": "Totem of Masks",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes"
          ],
          "about": "A tall totem of stacked masks with noses sticking out front and back, angled cubist ears and a crown of coloured blades on top.",

````
Replace with:
````json
id": "art-pic-masks",
          "name": "Seven Weathers",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes"
          ],
          "about": "A tall, leaning stack of round mirrors. Each one keeps its own weather: sun, rain, snow, wind, a small thunderstorm.",
          "does": [
            "On its card: take a coat for the fourth one."
          ],

````

**60.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 360 m",
          "dev": "masters.js · buildMaskTotem() · id pic_masks",
          "model": {
````
Replace with:
````json
 360 m",
          "dev": "masters.js · buildSevenWeathers() · id pic_masks",
          "model": {
````

**61.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-pic-head",
          "name": "Cubist Head",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes"
          ],
          "about": "A head seen from two sides at once: a front face and a side face with a long nose, eyes at different heights, blocks of colour for hair, plus wings and rods like the big Chicago Picasso.",

````
Replace with:
````json
id": "art-pic-head",
          "name": "The Second Opinion",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes"
          ],
          "about": "A giant hand mirror stuck handle-first in the sand, with a comb and a brush the size of canoes. Ask it how you look and it nods.",
          "does": [
            "It nods at everybody."
          ],

````

**62.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 304 m",
          "dev": "masters.js · buildCubistHead() · id pic_head",
          "model": {

````
Replace with:
````json
 304 m",
          "dev": "masters.js · buildSecondOpinion() · id pic_head",
          "model": {

````

**63.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-pic-guitar",
          "name": "Guitar (Cubist)",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes"
          ],
          "about": "A giant guitar whose figure-8 body is split into two halves that slide past each other
````
Replace with:
````json
id": "art-pic-guitar",
          "name": "Echo Chimes",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes"
          ],
          "about": "Long mirrors hanging in a sandstone gate like wind chimes. They swing more when you come near
````

**64.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 382 m",
          "dev": "masters.js · buildCubistGuitar() · id pic_guitar",
          "model": 
````
Replace with:
````json
 382 m",
          "dev": "masters.js · buildEchoChimes() · id pic_guitar",
          "model": 
````

**65.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-pic-bull",
          "name": "Guernica: Bull & Horse",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes"
          ],
          "about": "A grey bull with a white face and crescent horns, a rearing horse with a newspaper-striped body, and an electric eye-sun hanging above them
````
Replace with:
````json
art-pic-bull",
          "name": "The Whale Is Passing",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes"
          ],
          "about": "A folding screen of tall mirrors. A whale in a striped jumper is crossing from one panel to the next, very slowly
````

**66.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Fun fact on its card: Guernica (1937) protested the bombing of a Basque town; the bull and horse are its central figures
````
Replace with:
````json
On its card: it should reach the last panel in about three years
````

**67.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 274 m",
          "dev": "masters.js · buildGuernica() · id pic_bull",
          "model": {

````
Replace with:
````json
 274 m",
          "dev": "masters.js · buildWhalePassing() · id pic_bull",
          "model": {

````

**68.** G28: original work and name in place of an imitation of a named artist

Find:
````json
pic-harlequin",
          "name": "Harlequin (Rose Period)",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes"
          ],
          "about": "A thoughtful harlequin almost 10 m tall sitting on a drum, one hand on his knee and the other on his chin
````
Replace with:
````json
pic-harlequin",
          "name": "The Quick Change",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes"
          ],
          "about": "A revolving three-way dressing mirror with hat stands, scarves and a costume for every hour
````

**69.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Fun fact on its card: in his Rose Period Picasso painted circus performers and harlequins in warm pinks
````
Replace with:
````json
On its card: the record is eleven costumes in one minute, held by a retired dentist
````

**70.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 380 m",
          "dev": "masters.js · buildHarlequin() · id pic_harlequin",
          "model
````
Replace with:
````json
 380 m",
          "dev": "masters.js · buildQuickChange() · id pic_harlequin",
          "model
````

**71.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-pic-weeping",
          "name": "The Weeping Woman",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes"
          ],
          "about": "A big painted face with a flowered hat, boat-shaped eyes at different heights crying tears, a broken handkerchief, clenched teeth and green fingers that pop out of the canvas
````
Replace with:
````json
art-pic-weeping",
          "name": "The Standing Puddle",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes"
          ],
          "about": "A puddle that somebody stood up. The town reflected in it is sideways, and so are a duck and a paper boat
````

**72.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 [
            "Fun fact on its card: it uses fractured, acidic colours to show grief (1937)."
          ],

````
Replace with:
````json
 [
            "On its card: the town was on the way to the seaside, and still is."
          ],

````

**73.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 282 m",
          "dev": "masters.js · buildWeepingWoman() · id pic_weeping",
          "model":
````
Replace with:
````json
 282 m",
          "dev": "masters.js · buildStandingPuddle() · id pic_weeping",
          "model":
````

**74.** G28: original work and name in place of an imitation of a named artist

Find:
````json
"art-pic-mask-wall",
          "name": "Wall of Masks",
          "sub": "After Pablo Picasso",
          "chips": [
            "Picasso",
            "+4 good vibes",
            "Selfie
````
Replace with:
````json
"art-pic-mask-wall",
          "name": "Canyon Gate",
          "sub": "The Mirror Canyon",
          "chips": [
            "Mirror Canyon",
            "+4 good vibes",
            "Selfie
````

**75.** G28: original work and name in place of an imitation of a named artist

Find:
````json
about": "An arch covered in cubist masks with a glowing neon outline on both sides. Made for
````
Replace with:
````json
about": "A gate of leaning mirrors you can walk through, with a glowing outline and a goat standing on top who has no idea how it got there. Made for
````

**76.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 340 m",
          "dev": "masters.js · buildMaskWall() · id pic_mask_wall",
          "model
````
Replace with:
````json
 340 m",
          "dev": "masters.js · buildCanyonGate() · id pic_mask_wall",
          "model
````

**77.** G28: original work and name in place of an imitation of a named artist

Find:
````json
dali-rhino",
          "name": "Rhinocerontic Bust",
          "sub": "After Salvador Dalí",
          "chips": [
            "Dalí",
            "+4 good vibes"
          ],
          "about": "A head and shoulders built entirely out of rhinoceros horns.",
          "where
````
Replace with:
````json
dali-rhino",
          "name": "The Ticking Pear",
          "sub": "The Clockwork Orchard",
          "chips": [
            "Clockwork Orchard",
            "+4 good vibes"
          ],
          "about": "A brass pear bigger than a van. A slice is cut out so you can see the wheels turning inside.",
          "where
````

**78.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 406 m",
          "dev": "masters.js · buildRhinoBust() · id dali_rhino",
          "model": 
````
Replace with:
````json
 406 m",
          "dev": "masters.js · buildTickingPear() · id dali_rhino",
          "model": 
````

**79.** G28: original work and name in place of an imitation of a named artist

Find:
````json
dali-hand-egg",
          "name": "Metamorphosis of Narcissus",
          "sub": "After Salvador Dalí",
          "chips": [
            "Dalí",
            "+4 good vibes",
            "Ants!"
          ],
          "about": "A stone hand holding an egg with a glowing crack and a narcissus flower growing out of it, beside a little pool with ants
````
Replace with:
````json
dali-hand-egg",
          "name": "The Grandmother Tree",
          "sub": "The Clockwork Orchard",
          "chips": [
            "Clockwork Orchard",
            "+4 good vibes"
          ],
          "about": "An old tree with a long-case clock grown into its trunk and slow brass pendulums for fruit
````

**80.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Fun fact on its card: the painting (1937) pairs a kneeling figure with a hand holding an egg that sprouts a flower
````
Replace with:
````json
On its card: she has kept the same hour since 1911 and gives a little of it to every sapling
````

**81.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 397 m",
          "dev": "masters.js · buildHandEgg() · id dali_hand_egg",
          "model
````
Replace with:
````json
 397 m",
          "dev": "masters.js · buildGrandmotherTree() · id dali_hand_egg",
          "model
````

**82.** G28: original work and name in place of an imitation of a named artist

Find:
````json
horse",
          "name": "Spindly Horse (Temptation of St Anthony)",
          "sub": "After Salvador Dalí",
          "chips": [
            "Dalí",
            "+4 good vibes"
          ],
          "about": "A horse on impossibly long, thin legs with a flaming mane and tail, a saddle cloth and a golden plume
````
Replace with:
````json
horse",
          "name": "The Fruit Picker",
          "sub": "The Clockwork Orchard",
          "chips": [
            "Clockwork Orchard",
            "+4 good vibes"
          ],
          "about": "A clockwork ladder on tall legs with a basket, reaching for the ripest minutes at the top
````

**83.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Fun fact on its card: in The Temptation of St Anthony (1946) animals walk on impossibly long, thin legs
````
Replace with:
````json
On its card: somebody has to go up there
````

**84.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 359 m",
          "dev": "masters.js · buildSpindlyHorse() · id dali_spindly_horse",
          "model
````
Replace with:
````json
 359 m",
          "dev": "masters.js · buildFruitPicker() · id dali_spindly_horse",
          "model
````

**85.** G28: original work and name in place of an imitation of a named artist

Find:
````json
ants-clock",
          "name": "Ants on a Pocket Watch",
          "sub": "After Salvador Dalí",
          "chips": [
            "Dalí",
            "+4 good vibes",
            "Ants!"
          ],
          "about": "A giant pocket watch crawling with ants, its chain arcing over the sand.",

````
Replace with:
````json
ants-clock",
          "name": "Half an Hour",
          "sub": "The Clockwork Orchard",
          "chips": [
            "Clockwork Orchard",
            "+4 good vibes"
          ],
          "about": "Half an apple lying in the sand with a clock face where the core should be. The second hand is a caterpillar.",
          "does": [
            "On its card: the caterpillar eats one second every second, so it comes out right."
          ],

````

**86.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 338 m",
          "dev": "masters.js · buildAntsWatch() · id dali_ants_clock",
          "model
````
Replace with:
````json
 338 m",
          "dev": "masters.js · buildHalfAnHour() · id dali_ants_clock",
          "model
````

**87.** G28: original work and name in place of an imitation of a named artist

Find:
````json
cabinet",
          "name": "The Anthropomorphic Cabinet",
          "sub": "After Salvador Dalí",
          "chips": [
            "Dalí",
            "+4 good vibes"
          ],
          "about": "A reclining figure propped on one arm, with a drooping head of long hair and drawers opening out of its chest, belly and thigh
````
Replace with:
````json
cabinet",
          "name": "The Sorting Machine",
          "sub": "The Clockwork Orchard",
          "chips": [
            "Clockwork Orchard",
            "+4 good vibes"
          ],
          "about": "A rattling machine with a conveyor belt that sorts minutes into three crates: EARLY, LATE and JUST RIGHT
````

**88.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 307 m",
          "dev": "masters.js · buildAnthroCabinet() · id dali_cabinet",
          "model"
````
Replace with:
````json
 307 m",
          "dev": "masters.js · buildSortingMachine() · id dali_cabinet",
          "model"
````

**89.** G28: original work and name in place of an imitation of a named artist

Find:
````json
telephone-tree",
          "name": "The Telephone Tree",
          "sub": "After Salvador Dalí",
          "chips": [
            "Dalí",
            "+4 good vibes"
          ],
          "about": "A tree that grows telephones, with a few receivers fallen in the sand underneath.",
    
````
Replace with:
````json
telephone-tree",
          "name": "The Early Birds",
          "sub": "The Clockwork Orchard",
          "chips": [
            "Clockwork Orchard",
            "+4 good vibes",
            "They wake up"
          ],
          "about": "A tree full of roosting alarm clocks with wings. Come close and they wake up.",
    
````

**90.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 440 m",
          "dev": "masters.js · buildTelephoneTree() · id dali_telephone_tree",
          
````
Replace with:
````json
 440 m",
          "dev": "masters.js · buildEarlyBirds() · id dali_telephone_tree",
          
````

**91.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "dali",
      "title": "The Dream: Dalí’s playa",
      "intro": "Melting clocks, giant elephants on stilt legs, flying mustaches, lips sofas and more
````
Replace with:
````json
id": "dali",
      "title": "The Mirage",
      "intro": "A dream that got out: a lighthouse looking for the sea, sundials that fell asleep, a radio with a moustache, doors with nobody behind them, and more
````

**92.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-space-elephant",
          "name": "Space Elephant",
          "sub": "Giant walking sculpture
````
Replace with:
````json
art-space-elephant",
          "name": "The Lost Lighthouse",
          "sub": "Giant walking sculpture
````

**93.** G28: original work and name in place of an imitation of a named artist

Find:
````json
them",
            "Walks",
            "Body ~20 m up"
          ],
          "about
````
Replace with:
````json
them",
            "Walks",
            "House ~20 m up"
          ],
          "about
````

**94.** G28: original work and name in place of an imitation of a named artist

Find:
````json
An elephant on super long, thin legs, its body nearly 20 m in the air, with tusks, a swinging trunk, a patterned saddle blanket and cargo on its back
````
Replace with:
````json
A striped lighthouse with a keeper’s cottage, walking on four tall legs of harbour timber in yellow rubber boots. It is looking for the sea. At night its lamp turns slowly
````

**95.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 "Three elephants stride in big circles around the Man, forever. Their feet are solid
````
Replace with:
````json
 "Three lighthouses stride in big circles around the Man, forever. Their boots are solid
````

**96.** G28: original work and name in place of an imitation of a named artist

Find:
````json
out",
          "dev": "dali.js · buildSpaceElephant({}) · game.js buildDali() dali.elephants
````
Replace with:
````json
out",
          "dev": "dali.js · buildLostLighthouse({}) · game.js buildDali() dali.elephants
````

**97.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-burning-giraffe",
          "name": "Burning Giraffe",
          "sub": "Wandering sculpture
````
Replace with:
````json
art-burning-giraffe",
          "name": "The Tea Camel",
          "sub": "Wandering sculpture
````

**98.** G28: original work and name in place of an imitation of a named artist

Find:
````json
them",
            "Walks",
            "On fire"
          ],
          "about": "A giraffe with flames running along its neck and back, and drawers in its side and chest
````
Replace with:
````json
them",
            "Walks",
            "Always hot"
          ],
          "about": "A long-necked camel whose hump is a teapot, steaming gently, with a fez and a rug full of cups
````

**99.** G28: original work and name in place of an imitation of a named artist

Find:
````json
",
          "does": [
            "Two giraffes wander slowly around the far side of the
````
Replace with:
````json
",
          "does": [
            "Two camels wander slowly around the far side of the
````

**100.** G28: original work and name in place of an imitation of a named artist

Find:
````json
220–540 m",
          "dev": "dali.js · buildBurningGiraffe() · game.js dali.giraffes",
          "model
````
Replace with:
````json
220–540 m",
          "dev": "dali.js · buildTeaCamel() · game.js dali.giraffes",
          "model
````

**101.** G28: original work and name in place of an imitation of a named artist

Find:
````json
lobster-phone",
          "name": "Lobster Telephone",
          "sub": "Starts the Dream
````
Replace with:
````json
lobster-phone",
          "name": "The Oracle Radio",
          "sub": "Starts the Dream
````

**102.** G28: original work and name in place of an imitation of a named artist

Find:
````json
         "+60 good vibes",
            "Time melt power",
            "Rings!"
          ],
          "about": "A big black telephone with a lobster for a handset and a coiled cord. It shows ring waves when it is ringing
````
Replace with:
````json
         "+60 good vibes",
            "Stretch time",
            "It hums your name"
          ],
          "about": "A big velvet-voiced valve radio with an enormous moustache of antenna wire. When it has something to say the valves glow and rings of light come off the top
````

**103.** G28: original work and name in place of an imitation of a named artist

Find:
````json
        "Get close: the phone rings. Press E to answer the lobster.",
            "A voice with an enormous mustache asks you to gather the seven melting clocks. They show
````
Replace with:
````json
        "Get close: the radio tunes itself in. Press E to listen.",
            "A voice from under the moustache asks you to bring home the seven sleepy sundials. They show
````

**104.** G28: original work and name in place of an imitation of a named artist

Find:
````json
marks on your map.",
            "Collect all 7 soft clocks (+5 good vibes each).",
            "Go back: the phone rings again. Answer it.",
            "You can now melt time: press X for slow motion. Great for
````
Replace with:
````json
marks on your map.",
            "Pick up all 7 sundials (+5 good vibes each).",
            "Go back: the radio is humming your name. Listen again.",
            "You can now stretch time: press X for slow motion. Great for
````

**105.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 330 m",
          "reward": "+5 good vibes per clock · +60 good vibes · press X for slow motion",
          "dev": "dali.js · buildLobsterPhone() · game.js answerPhone(), collectClock
````
Replace with:
````json
 330 m",
          "reward": "+5 good vibes per sundial · +60 good vibes · press X for slow motion",
          "dev": "dali.js · buildOracleRadio() · game.js answerPhone(), collectClock
````

**106.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-clock-tree",
          "name": "Clock Tree",
          "sub": "Soft clock stand",
          "chips": [
            "4 of 7 clocks",
            "E to take"
          ],
          "about": "A bare twisty tree on a wooden box with a soft clock melting over its branch.",
    
````
Replace with:
````json
id": "art-clock-tree",
          "name": "Drowsy Stalk",
          "sub": "Sleepy sundial",
          "chips": [
            "4 of 7 sundials",
            "E to pick up"
          ],
          "about": "A sundial that grew too tall for its own neck, drooping in a flower pot in a nightcap.",
    
````

**107.** G28: original work and name in place of an imitation of a named artist

Find:
````json
During the Dream quest, press E next to it to take the soft clock."
          ],
          "where": "1:06
````
Replace with:
````json
During the Dream quest, press E next to it to pick up the sundial."
          ],
          "where": "1:06
````

**108.** G28: original work and name in place of an imitation of a named artist

Find:
````json
30 & 360 m",
          "dev": "dali.js · buildClockTree() · game.js CLOCK_SPOTS",
          "model
````
Replace with:
````json
30 & 360 m",
          "dev": "dali.js · buildDrowsyStalk() · game.js CLOCK_SPOTS",
          "model
````

**109.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 "art-clock-plinth",
          "name": "Clock Plinth",
          "sub": "Soft clock stand",
          "chips": [
            "3 of 7 clocks",
            "E to take",
            "Ants!"
        
````
Replace with:
````json
 "art-clock-plinth",
          "name": "Sundial in Bed",
          "sub": "Sleepy sundial",
          "chips": [
            "3 of 7 sundials",
            "E to pick up"
        
````

**110.** G28: original work and name in place of an imitation of a named artist

Find:
````json
wooden block with a soft clock dripping down its front and a closed orange pocket watch covered in ants on top
````
Replace with:
````json
sundial that went properly to bed: patchwork quilt, slippers, candle, and small Zs going up
````

**111.** G28: original work and name in place of an imitation of a named artist

Find:
````json
During the Dream quest, press E next to it to take the soft clock."
          ],
          "where": "10:36
````
Replace with:
````json
During the Dream quest, press E next to it to pick up the sundial."
          ],
          "where": "10:36
````

**112.** G28: original work and name in place of an imitation of a named artist

Find:
````json
54 & 205 m",
          "dev": "dali.js · buildClockPlinth() · game.js CLOCK_SPOTS",
          "model
````
Replace with:
````json
54 & 205 m",
          "dev": "dali.js · buildDialInBed() · game.js CLOCK_SPOTS",
          "model
````

**113.** G28: original work and name in place of an imitation of a named artist

Find:
````json
"art-melting-clock",
          "name": "Melting Clock",
          "sub": "The soft watch on its own",
          "chips": [
     
````
Replace with:
````json
"art-melting-clock",
          "name": "Loose Sundial",
          "sub": "The sleepy sundial on its own",
          "chips": [
     
````

**114.** G28: original work and name in place of an imitation of a named artist

Find:
````json
      "about": "Dalí's famous soft pocket watch, draped over a dead branch.",
          "dev
````
Replace with:
````json
      "about": "One round, sunny, sound-asleep face with a pointer for a nose.",
          "dev
````

**115.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildMeltingClock() · not placed in the world by itself; the clock trees, plinths and clockheads use the same soft clock
````
Replace with:
````json
buildLooseDial() · not placed in the world by itself; the stalks, the beds and the sundial walkers use the same face
````

**116.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-lips-sofa",
          "name": "Lips Sofa",
          "sub": "After Dalí's Mae West sofa · bounce pad",
          "chips
````
Replace with:
````json
id": "art-lips-sofa",
          "name": "Sir Boing",
          "sub": "A sausage-dog sofa · bounce pad",
          "chips
````

**117.** G28: original work and name in place of an imitation of a named artist

Find:
````json
    "about": "A big pair of red lips you can sit on, with a neon smile line.",
          "does": [
            "Walk onto it and you bounce high into the air. Boing!",
            "Ride a bike onto it for a 'Lip launch' trick."
          ],
````
Replace with:
````json
    "about": "A very long sofa that is also a very good dog. Buttons down his back, a neon line along his tummy, a tail that wags.",
          "does": [
            "Walk onto him and you bounce high into the air. Boing!",
            "Ride a bike onto him for a 'Lip launch' trick."
          ],
````

**118.** G28: original work and name in place of an imitation of a named artist

Find:
````json
12 & 150 m",
          "dev": "dali.js · buildLipsSofa() · game.js dali.lips, updateDali()",
 
````
Replace with:
````json
12 & 150 m",
          "dev": "dali.js · buildSirBoing() · game.js dali.lips, updateDali()",
 
````

**119.** G28: original work and name in place of an imitation of a named artist

Find:
````json
drawer-venus",
          "name": "Venus with Drawers",
          "sub": "Free gift once
````
Replace with:
````json
drawer-venus",
          "name": "The Lost Property Owl",
          "sub": "Free gift once
````

**120.** G28: original work and name in place of an imitation of a named artist

Find:
````json
marble Venus statue on a glowing plinth, with little drawers in her body that have fluffy pom-pom knobs
````
Replace with:
````json
tall wooden owl in a railway cap with twelve little labelled doors in her front, a lost glove behind most of them
````

**121.** G28: original work and name in place of an imitation of a named artist

Find:
````json
open a drawer and find a gift to give away: a soft pocket watch, tiny crutch, single ant (friendly), drawer knob, dream sticker, melted crayon or mustache wax.",
            "Then the drawers are empty until one game hour later."
     
````
Replace with:
````json
ask her for something: a left sock, brass whistle, very small umbrella, key to somewhere else, dream sticker, half a crayon or single glove (friendly).",
            "Then every little door is empty until one game hour later."
     
````

**122.** G28: original work and name in place of an imitation of a named artist

Find:
````json
48 & 175 m",
          "dev": "dali.js · buildDrawerVenus() · game.js interactDali()",
          
````
Replace with:
````json
48 & 175 m",
          "dev": "dali.js · buildLostPropertyOwl() · game.js interactDali()",
          
````

**123.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-soft-face",
          "name": "Soft Face",
          "sub": "After Dalí's 'Sleep'",
          "chips": [
            "Sculpture
````
Replace with:
````json
id": "art-soft-face",
          "name": "The Staircase of Doors",
          "sub": "Floating sculpture",
          "chips": [
            "Sculpture
````

**124.** G28: original work and name in place of an imitation of a named artist

Find:
````json
A huge sleeping face that melts toward the ground on one side, with a Dalí mustache, propped up on crutches
````
Replace with:
````json
Four doors on a floating staircase over a low cloud. Each one opens onto a different colour, and nothing else
````

**125.** G28: original work and name in place of an imitation of a named artist

Find:
````json
54 & 300 m",
          "dev": "dali.js · buildSoftFace()",
          "model": {
            "mod
````
Replace with:
````json
54 & 300 m",
          "dev": "dali.js · buildDoorStair()",
          "model": {
            "mod
````

**126.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-swan-pool",
          "name": "Swans Reflecting Elephants",
          "sub": "Pool sculpture",
          "chips": [
            "Sculpture"
          ],
          "about": 
````
Replace with:
````json
art-swan-pool",
          "name": "The Oasis That Isn’t",
          "sub": "Pool sculpture",
          "chips": [
            "Sculpture",
            "Three hippos"
          ],
          "about": 
````

**127.** G28: original work and name in place of an imitation of a named artist

Find:
````json
stone pool with a neon rim and three white swans. Under the water hangs an upside-down elephant, like the swans' reflection
````
Replace with:
````json
pool with two palm trees and three hippos in bathing caps. The sign says it is not there
````

**128.** G28: original work and name in place of an imitation of a named artist

Find:
````json
36 & 165 m",
          "dev": "dali.js · buildSwanPool()",
          "model": {
            "mod
````
Replace with:
````json
36 & 165 m",
          "dev": "dali.js · buildOasis()",
          "model": {
            "mod
````

**129.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-ant-swarm",
          "name": "Ant Swarm",
          "sub": "Crawling ants",
          "chips": [
            "3 swarms",
            "90 ants each"
          ],
          "about": "A crowd of ants running around in loops on the sand.",
          "where": "11
````
Replace with:
````json
id": "art-ant-swarm",
          "name": "The Lamplighters",
          "sub": "Tiny parade",
          "chips": [
            "3 parades",
            "90 beetles each"
          ],
          "about": "A crowd of beetles carrying little lamps in loops across the sand, on important business.",
          "where": "11
````

**130.** G28: original work and name in place of an imitation of a named artist

Find:
````json
36 & 120 m",
          "dev": "dali.js · buildAntSwarm(90, 2.5)",
          "model": {
       
````
Replace with:
````json
36 & 120 m",
          "dev": "dali.js · buildLamplighters(90, 2.5)",
          "model": {
       
````

**131.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-fried-egg-tree",
          "name": "Fried Egg Tree",
          "sub": "Bonus Dalí sculpture",
          "chips": [
            "Sculpture
````
Replace with:
````json
art-fried-egg-tree",
          "name": "The Sock Tree",
          "sub": "Bonus sculpture",
          "chips": [
            "Sculpture
````

**132.** G28: original work and name in place of an imitation of a named artist

Find:
````json
bare tree with fried eggs hanging from strings, swinging in the breeze, and two more eggs on the ground
````
Replace with:
````json
tree that grows odd socks, swinging in the breeze. The sign says ODD ONLY
````

**133.** G28: original work and name in place of an imitation of a named artist

Find:
````json
06 & 200 m",
          "dev": "dali.js · buildFriedEggTree()",
          "model": {
            "mod
````
Replace with:
````json
06 & 200 m",
          "dev": "dali.js · buildSockTree()",
          "model": {
            "mod
````

**134.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "art-bread-head",
          "name": "Bread Head",
          "sub": "Bonus Dalí sculpture",
          "chips": [
            "Sculpture",
            "Ants!"
          ],
          "about": "A white bust with a baguette balanced on its head, a tiny inkwell with two little figures on the bread, ants on the loaf and a corn-cob necklace
````
Replace with:
````json
id": "art-bread-head",
          "name": "The Slowest Taxi",
          "sub": "Bonus sculpture",
          "chips": [
            "Sculpture",
            "For hire"
          ],
          "about": "A tortoise in a driver’s cap with a taxi light on its shell. The meter has been running since Tuesday
````

**135.** G28: original work and name in place of an imitation of a named artist

Find:
````json
18 & 180 m",
          "dev": "dali.js · buildBreadHead()",
          "model": {
            "mod
````
Replace with:
````json
18 & 180 m",
          "dev": "dali.js · buildSlowTaxi()",
          "model": {
            "mod
````

**136.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 "art-floating-eye",
          "name": "Floating Eye",
          "sub": "It watches you",
  
````
Replace with:
````json
 "art-floating-eye",
          "name": "Peeping Door",
          "sub": "It watches you",
  
````

**137.** G28: original work and name in place of an imitation of a named artist

Find:
````json
about": "A giant eyeball floating about 4.5 m up, bobbing gently and glowing at night.",
          "does": [
            "Its eye turns to look at you.",
            "After you finish the Dream quest, every eye grows a little bigger."
          ],
  
````
Replace with:
````json
about": "A little door floating at the top of its own steps. It opens a crack, and two eyes in the dark look out at you.",
          "does": [
            "It turns to look at you.",
            "After you finish the Dream quest, every door grows a little bigger."
          ],
  
````

**138.** G28: original work and name in place of an imitation of a named artist

Find:
````json
250–450 m",
          "dev": "dali.js · buildFloatingEye() · game.js dali.eyes",
          "model
````
Replace with:
````json
250–450 m",
          "dev": "dali.js · buildPeepingDoor() · game.js dali.eyes",
          "model
````

**139.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-mustache-spirit",
          "name": "Mustache Spirit",
          "sub": "Flies over the city
````
Replace with:
````json
art-mustache-spirit",
          "name": "The Carpet That Left",
          "sub": "Flies over the city
````

**140.** G28: original work and name in place of an imitation of a named artist

Find:
````json
    "about": "A huge flying Dalí mustache with neon tips, two eyes and eyebrows.",
          "does
````
Replace with:
````json
    "about": "A flying carpet that went out for a walk without its owner, with a cushion and a pot of mint tea still on board.",
          "does
````

**141.** G28: original work and name in place of an imitation of a named artist

Find:
````json
from the Man",
          "dev": "dali.js · buildMustacheSpirit() · game.js dali.spirits",
          "model
````
Replace with:
````json
from the Man",
          "dev": "dali.js · buildRunawayCarpet() · game.js dali.spirits",
          "model
````

**142.** G28: original work and name in place of an imitation of a named artist

Find:
````json
id": "surreal-walkers",
      "title": "Surreal walkers",
      "intro": "26 dream people walk the
````
Replace with:
````json
id": "surreal-walkers",
      "title": "The dream folk",
      "intro": "26 dream people walk the
````

**143.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-walker-clockhead",
          "name": "Clockhead",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
art-walker-clockhead",
          "name": "Sundial in Pyjamas",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**144.** G28: original work and name in place of an imitation of a named artist

Find:
````json
about": "A person in a navy suit and red bow tie with a melting clock for a head.",
          "does
````
Replace with:
````json
about": "A person in blue pyjamas with a sleeping sundial for a head and a red nightcap.",
          "does
````

**145.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Press E to chat. Says things like \"What time is it? Soft o'clock.\""
          ],
          "where
````
Replace with:
````json
Press E to chat. Says things like \"Shh. It’s ten past nap.\""
          ],
          "where
````

**146.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-walker-drawerman",
          "name": "Drawer Man",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
art-walker-drawerman",
          "name": "Letterbox Man",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**147.** G28: original work and name in place of an imitation of a named artist

Find:
````json
person whose body is a chest of drawers with pom-pom knobs, with one more little drawer in his head
````
Replace with:
````json
walking red letterbox with a pigeon in a postman’s cap where the head should be
````

**148.** G28: original work and name in place of an imitation of a named artist

Find:
````json
chat. Says things like \"I keep my feelings in the bottom drawer.\""
          ],
      
````
Replace with:
````json
chat. Says things like \"The pigeon reads the postcards first. I pretend not to know.\""
          ],
      
````

**149.** G28: original work and name in place of an imitation of a named artist

Find:
````json
walker-lobsterhead",
          "name": "Lobster-head",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
walker-lobsterhead",
          "name": "Teapot-head",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**150.** G28: original work and name in place of an imitation of a named artist

Find:
````json
about": "A person in a cream suit with a whole lobster for a head.",
          "does": [
            "Press E to chat. Says things like \"Lobsters are the telephones of the sea.\""
          ],
          "where
````
Replace with:
````json
about": "A person in a cream suit with a pink teapot for a head, always nearly boiling.",
          "does": [
            "Press E to chat. Says things like \"Everything looks better after four minutes.\""
          ],
          "where
````

**151.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-walker-eyehead",
          "name": "Eye-head",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
art-walker-eyehead",
          "name": "Lantern-head",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**152.** G28: original work and name in place of an imitation of a named artist

Find:
````json
black suit and red tie with one giant blue eyeball for a head. It looks right at you
````
Replace with:
````json
blue coat with a round paper lantern for a head and a smaller one on a stick
````

**153.** G28: original work and name in place of an imitation of a named artist

Find:
````json
E to chat. Says things like \"I see you. I see everything.\""
          ],
          "where
````
Replace with:
````json
E to chat. Says things like \"I was a very good idea once. Then somebody hung me on a stick.\""
          ],
          "where
````

**154.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-walker-mustache",
          "name": "Mustache",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
art-walker-mustache",
          "name": "Cactus-head",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**155.** G28: original work and name in place of an imitation of a named artist

Find:
````json
whose head is just a giant wiggling mustache with two eyes, wearing a floating black hat
````
Replace with:
````json
with a flowering cactus for a head, still in its pot
````

**156.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Says things like \"I am not a man. I am a mustache with a man attached.\""
          ]
````
Replace with:
````json
Says things like \"I’m not prickly. I’m well defended.\""
          ]
````

**157.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Stilt Walker",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
name": "Stilt Walker",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**158.** G28: original work and name in place of an imitation of a named artist

Find:
````json
long stilt legs, about 5 m high, with a little mustache and a top hat with a glowing band
````
Replace with:
````json
striped stilts, about 5 m high, with a birdhouse for a head. Somebody lives in it
````

**159.** G28: original work and name in place of an imitation of a named artist

Find:
````json
than the others. Press E to chat: \"The elephants taught me everything.\""
          ],
          "where
````
Replace with:
````json
than the others. Press E to chat: \"There’s a robin upstairs. We share the rent.\""
          ],
          "where
````

**160.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art-walker-fishhead",
          "name": "Fish-head",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
art-walker-fishhead",
          "name": "Goldfish",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**161.** G28: original work and name in place of an imitation of a named artist

Find:
````json
about": "A person in a green suit with a shiny blue fish for a head. Its tail flaps.",
    
````
Replace with:
````json
about": "A yellow raincoat with a goldfish bowl on top. The goldfish is in charge.",
    
````

**162.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Press E to chat. Says things like \"Glub. That means hello.\""
          ],
          "where
````
Replace with:
````json
Press E to chat. Says things like \"He drives. I just hold the bowl.\""
          ],
          "where
````

**163.** G28: original work and name in place of an imitation of a named artist

Find:
````json
walker-burningcoat",
          "name": "Burning Coat",
          "sub": "Surreal walker",
          "chips": [
            "Talk
````
Replace with:
````json
walker-burningcoat",
          "name": "Candle-head",
          "sub": "Dream folk",
          "chips": [
            "Talk
````

**164.** G28: original work and name in place of an imitation of a named artist

Find:
````json
 "A person in a long red coat with gold buttons and flames on the shoulders.",
          "does
````
Replace with:
````json
 "A person in a purple coat with a candle for a head, a little shorter than at lunch.",
          "does
````

**165.** G28: original work and name in place of an imitation of a named artist

Find:
````json
E to chat. Says things like \"I am not on fire. I am on inspiration.\""
          ],
          "where
````
Replace with:
````json
E to chat. Says things like \"I only have the one evening, so let’s make it a long one.\""
          ],
          "where
````

**166.** G28: original work and name in place of an imitation of a named artist

Find:
````json
with a neon ball on top, posts carrying cubist masks and wooden lamp posts. Walk-in Camping
````
Replace with:
````json
with a neon ball on top, posts carrying painted festival masks and wooden lamp posts. Walk-in Camping
````

## `docs/bible/data/blasters.json` (28)

**167.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Jackson Pollock
````
Replace with:
````json
Splatterwork
````

**168.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Action painting, now with extra action — drip, flick and splat Rangers into a happy daze
````
Replace with:
````json
Loaded with every colour left over from the art tents. Rangers come out of it dazed, smiling and slightly mauve
````

**169.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Yayoi Kusama
````
Replace with:
````json
Confetti Dots
````

**170.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Infinity polka dots per second
````
Replace with:
````json
Hole-punch confetti at party speed
````

**171.** G28: original work and name in place of an imitation of a named artist

Find:
````json
mission “Kusama’s lost dots
````
Replace with:
````json
mission “The lost dots
````

**172.** G28: original work and name in place of an imitation of a named artist

Find:
````json
sides.js (“Kusama’s lost dots
````
Replace with:
````json
sides.js (“The lost dots
````

**173.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Studio 54 Disco Ball
````
Replace with:
````json
The Mirrorball Union
````

**174.** G28: original work and name in place of an imitation of a named artist

Find:
````json
René Magritte
````
Replace with:
````json
Daydream
````

**175.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Ceci n'est pas une prison: a bubble that floats a Ranger gently into the clouds
````
Replace with:
````json
Blows one big daydream. The Ranger floats off inside it, nightcap included, and comes back rested
````

**176.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Keith Haring × Wassily Kandinsky
````
Replace with:
````json
Doodle
````

**177.** G28: original work and name in place of an imitation of a named artist

Find:
````json
A dancing ribbon of pure neon line-art. Hold to paint
````
Replace with:
````json
The margin of every schoolbook, turned up to full brightness. Hold to scribble
````

**178.** G28: original work and name in place of an imitation of a named artist

Find:
````json
dancing figures” (Side story
````
Replace with:
````json
dancing hares” (Side story
````

**179.** G28: original work and name in place of an imitation of a named artist

Find:
````json
dancing figures”)",
   
````
Replace with:
````json
dancing hares”)",
   
````

**180.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Roy Lichtenstein
````
Replace with:
````json
Halftone
````

**181.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Ben-Day shell that goes POW! in four colors and blows everyone back a panel
````
Replace with:
````json
misprinted sunrise that goes POW! and tips everyone gently off the page
````

**182.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Melting Clock Cannon"
````
Replace with:
````json
name": "Drowsy Hour Cannon"
````

**183.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Salvador Dalí
````
Replace with:
````json
Mirage
````

**184.** G28: original work and name in place of an imitation of a named artist

Find:
````json
The persistence of memory, weaponised: a golden orb that makes time go all droopy
````
Replace with:
````json
Rolls out a small golden afternoon. Anyone near it feels three o’clock coming on and has to slow right down
````

**185.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Answer the lobster” (Friday, +20 good vibes, and you get the melt power
````
Replace with:
````json
The Oracle Radio” (Friday, +20 good vibes, and you learn to stretch time
````

**186.** G28: original work and name in place of an imitation of a named artist

Find:
````json
friday.js (“Answer the lobster”)",
   
````
Replace with:
````json
friday.js (“The Oracle Radio”)",
   
````

**187.** G28: original work and name in place of an imitation of a named artist

Find:
````json
  "n": "Melting Clock Cannon"
````
Replace with:
````json
  "n": "Drowsy Hour Cannon"
````

**188.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Cai Guo-Qiang
````
Replace with:
````json
The Midnight Committee
````

**189.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Cubist Scattergun
````
Replace with:
````json
name": "Facets Scattergun
````

**190.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Pablo Picasso
````
Replace with:
````json
Facets
````

**191.** G28: original work and name in place of an imitation of a named artist

Find:
````json
angular shards. Rangers see you from every side at once and run toward the wrong one
````
Replace with:
````json
slivers of cut glass, eight tiny reflections of you. Rangers chase the wrong seven
````

**192.** G28: original work and name in place of an imitation of a named artist

Find:
````json
face back together” (Friday). Fix the Picasso face
````
Replace with:
````json
mirror back together” (Friday). Mend the big nodding mirror
````

**193.** G28: original work and name in place of an imitation of a named artist

Find:
````json
friday.js (“Put the face back together”)
````
Replace with:
````json
friday.js (“Put the mirror back together”)
````

**194.** G28: original work and name in place of an imitation of a named artist

Find:
````json
  "n": "Cubist Scattergun
````
Replace with:
````json
  "n": "Facets Scattergun
````

## `docs/bible/data/howto.json` (2)

**195.** G28: original work and name in place of an imitation of a named artist

Find:
````json
melt time, once the Lobster Phone
````
Replace with:
````json
stretch time, once the Oracle Radio
````

**196.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Melting Clock
````
Replace with:
````json
Drowsy Hour
````

## `docs/bible/data/missions.json` (28)

**197.** G28: original work and name in place of an imitation of a named artist

Find:
````json
dancing figures, the screaming
````
Replace with:
````json
dancing hares, the screaming
````

**198.** G28: original work and name in place of an imitation of a named artist

Find:
````json
a lobster in a tiny top hat
````
Replace with:
````json
an old radio with a very fine moustache
````

**199.** G28: original work and name in place of an imitation of a named artist

Find:
````json
masterpieces by Monet, Van Gogh, Picasso and Dalí
````
Replace with:
````json
masterpieces: Monet, Van Gogh, the Mirror Canyon and the Clockwork Orchard
````

**200.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Put the face back together
````
Replace with:
````json
Put the mirror back together
````

**201.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Friday · Picasso",
     
````
Replace with:
````json
Friday · the Mirror Canyon",
     
````

**202.** G28: original work and name in place of an imitation of a named artist

Find:
````json
       "Cubist Scattergun
````
Replace with:
````json
       "Facets Scattergun
````

**203.** G28: original work and name in place of an imitation of a named artist

Find:
````json
wind blew Picasso's Cubist Head apart. Biscuit
````
Replace with:
````json
wind blew the big nodding mirror apart. Biscuit
````

**204.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Cubist Head, four of them farther from the Man than the Head
````
Replace with:
````json
mirror, four of them farther from the Man than the mirror
````

**205.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Cubist Head and press E to put the face
````
Replace with:
````json
Second Opinion, the big hand mirror, and press E to put it
````

**206.** G28: original work and name in place of an imitation of a named artist

Find:
````json
where": "Picasso's Cubist Head",
     
````
Replace with:
````json
where": "The Second Opinion, in the Mirror Canyon",
     
````

**207.** G28: original work and name in place of an imitation of a named artist

Find:
````json
vibes · Cubist Scattergun
````
Replace with:
````json
vibes · Facets Scattergun
````

**208.** G28: original work and name in place of an imitation of a named artist

Find:
````json
label": "Cubist Head"
      
````
Replace with:
````json
label": "The Second Opinion"
      
````

**209.** G28: original work and name in place of an imitation of a named artist

Find:
````json
label": "Cubist Scattergun
````
Replace with:
````json
label": "Facets Scattergun
````

**210.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Answer the lobster
````
Replace with:
````json
The Oracle Radio
````

**211.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lobster Phone (Dalí)
````
Replace with:
````json
Mirage
````

**212.** G28: original work and name in place of an imitation of a named artist

Find:
````json
       "Melting Clock Cannon"
````
Replace with:
````json
       "Drowsy Hour Cannon"
````

**213.** G28: original work and name in place of an imitation of a named artist

Find:
````json
       "Melt time (X
````
Replace with:
````json
       "Stretch time (X
````

**214.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lobster Phone is ringing. The thief bent time to get away, and it wants you to bend it
````
Replace with:
````json
Oracle Radio is humming your name. The thief stretched a minute to get away, and it wants to let it snap
````

**215.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lobster Phone and press E to answer
````
Replace with:
````json
Oracle Radio and press E to listen
````

**216.** G28: original work and name in place of an imitation of a named artist

Find:
````json
melting clocks
````
Replace with:
````json
sleepy sundials
````

**217.** G28: original work and name in place of an imitation of a named artist

Find:
````json
back to the Lobster Phone.",
    
````
Replace with:
````json
back to the Oracle Radio.",
    
````

**218.** G28: original work and name in place of an imitation of a named artist

Find:
````json
where": "The Lobster Phone, out past
````
Replace with:
````json
where": "The Oracle Radio, out past
````

**219.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Melting Clock Cannon · melt-time power
````
Replace with:
````json
Drowsy Hour Cannon · the power to stretch time
````

**220.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lobster Telephone
````
Replace with:
````json
The Oracle Radio
````

**221.** G28: original work and name in place of an imitation of a named artist

Find:
````json
label": "Melting Clock Cannon"
````
Replace with:
````json
label": "Drowsy Hour Cannon"
````

**222.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Kusama’s lost dots
````
Replace with:
````json
name": "The lost dots
````

**223.** G28: original work and name in place of an imitation of a named artist

Find:
````json
story · Kusama’s dot camp
````
Replace with:
````json
story · the dot camp
````

**224.** G28: original work and name in place of an imitation of a named artist

Find:
````json
dancing figures",
     
````
Replace with:
````json
dancing hares",
     
````

## `docs/bible/data/people.json` (10)

**225.** G28: original work and name in place of an imitation of a named artist

Find:
````json
art by Monet, Van Gogh, Picasso and Dalí
````
Replace with:
````json
the art of the four gardens (Monet, Van Gogh, the Mirror Canyon, the Clockwork Orchard)
````

**226.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Rose Period Harlequin
````
Replace with:
````json
Quick-Change Artist
````

**227.** G28: original work and name in place of an imitation of a named artist

Find:
````json
like Picasso’s harlequins
````
Replace with:
````json
for people who like to be somebody else by lunchtime
````

**228.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lobster Phone
````
Replace with:
````json
Oracle Radio
````

**229.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Dalí sculpture that talks
````
Replace with:
````json
radio that knows your name
````

**230.** G28: original work and name in place of an imitation of a named artist

Find:
````json
       "Melt time (X
````
Replace with:
````json
       "Stretch time (X
````

**231.** G28: original work and name in place of an imitation of a named artist

Find:
````json
telephone with a lobster for a handset. In your dream it is a lobster in a tiny top hat with a very fine moustache who
````
Replace with:
````json
velvet-voiced old valve radio with an enormous moustache of antenna wire. In your dream it trots past on four brass legs and
````

**232.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lobster Telephone
````
Replace with:
````json
Oracle Radio
````

**233.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Answer the lobster
````
Replace with:
````json
The Oracle Radio
````

**234.** G28: original work and name in place of an imitation of a named artist

Find:
````json
sometimes a cubist mask. They
````
Replace with:
````json
sometimes a painted festival mask. They
````

## `docs/bible/data/rides.json` (49)

**235.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Cubist Bull",
          "sub": "After Pablo Picasso",
          "chips": [

````
Replace with:
````json
name": "Scrapyard Stag",
          "sub": "By The Weld County Fair",
          "chips": [

````

**236.** G28: original work and name in place of an imitation of a named artist

Find:
````json
bull made of flat, broken-up cubist shapes: angular legs, wonky glowing almond eyes, huge glowing horns, neon outlines
````
Replace with:
````json
stag welded together from road signs and car bonnets, with rebar antlers that carry lanterns
````

**237.** G28: original work and name in place of an imitation of a named artist

Find:
````json
artcars.js · buildCubist() · game
````
Replace with:
````json
artcars.js · buildStag() · game
````

**238.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Harlequin Carousel",
          "sub": "After Pablo Picasso",
          "chips": [

````
Replace with:
````json
name": "Patchwork Carousel",
          "sub": "By The Night Stitchers",
          "chips": [

````

**239.** G28: original work and name in place of an imitation of a named artist

Find:
````json
spinning harlequin-pattern carousel with a little front cab, light bulbs round the rim, masks on the valance and acrobats' balls on poles that rise and fall
````
Replace with:
````json
quilted hare, tortoise and heron going round under a stitched canopy, with a button for a finial and a cushion for every rider
````

**240.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildHarlequin
````
Replace with:
````json
buildPatchwork
````

**241.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Dalí’s Mustache Mobile",
          "sub": "After Salvador Dalí",
          "chips": [

````
Replace with:
````json
Captain Whiskers",
          "sub": "By The Dry Dock Crew",
          "chips": [

````

**242.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Gold car with a giant curly mustache for a bumper, eyes on stalks, a canopy held up by crutches, a melting clock draped over the roof and ants marching along both sides
````
Replace with:
````json
A walrus who is also a submarine, on wheels: brass portholes, a periscope that looks around, tusks, and very fine whiskers
````

**243.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildMustache
````
Replace with:
````json
buildWhiskers
````

**244.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Space Elephant Walker",
          "sub": "After Salvador Dalí",
          "chips": [

````
Replace with:
````json
The Stilt Heron",
          "sub": "By Reed & Lantern",
          "chips": [

````

**245.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Dalí's elephant with a blanket, tusks and trunk, standing on super-thin stepping legs (the real wheels hide under a pedestal), with a saddle deck and an obelisk on top
````
Replace with:
````json
A long-legged heron stepping along with a lantern pagoda on its back (the real wheels hide in the reeds underneath)
````

**246.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildElephant
````
Replace with:
````json
buildHeron
````

**247.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Mask Parade Float",
          "sub": "After Pablo Picasso",
          "chips": [

````
Replace with:
````json
Faces of the Playa",
          "sub": "By The Paper Heads",
          "chips": [

````

**248.** G28: original work and name in place of an imitation of a named artist

Find:
````json
a rainbow neon rim, a wall of Picasso masks, a giant front mask with a neon sunburst and more masks on posts
````
Replace with:
````json
five papier-mâché faces: sun, moon, fox, owl and wind. The flames come out of their mouths
````

**249.** G28: original work and name in place of an imitation of a named artist

Find:
````json
artcars.js · buildMask() · game
````
Replace with:
````json
artcars.js · buildFaces() · game
````

**250.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Frida’s Garden"
````
Replace with:
````json
name": "Marigold Garden"
````

**251.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Frida Kahlo
````
Replace with:
````json
By The Altar Gardeners
````

**252.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Casa Azul blue garden float: a Frida portrait cut-out with a 3D flower crown, giant flowers, a monkey on a tile pedestal, a parrot on a perch and papel picado flags
````
Replace with:
````json
flower altar on wheels: banks of marigolds, candles, strings of cut-paper bunting and hummingbirds that hover
````

**253.** G28: original work and name in place of an imitation of a named artist

Find:
````json
artcars2.js · buildKahlo() · game
````
Replace with:
````json
artcars2.js · buildMarigold() · game
````

**254.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Boogie Woogie",
     
````
Replace with:
````json
name": "Pixel Quilt",
     
````

**255.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Piet Mondrian
````
Replace with:
````json
By Step Sixteen
````

**256.** G28: original work and name in place of an imitation of a named artist

Find:
````json
White car with a Broadway Boogie Woogie deck: red, yellow and blue squares that travel along the side rails
````
Replace with:
````json
A patchwork car whose rounded cells light up in turn like a step sequencer, playing a pattern of its own
````

**257.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildMondrian
````
Replace with:
````json
buildPixelQuilt
````

**258.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Composition VIII
````
Replace with:
````json
The Score
````

**259.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Wassily Kandinsky
````
Replace with:
````json
By The Sleeping Quartet
````

**260.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Kandinsky's shapes come alive: a big haloed circle, a neon-edged triangle, a checkerboard grid, straight lines, floating dots and a mast with shapes orbiting it
````
Replace with:
````json
A five-line staff that curls into a car. The notes are the seats, the clef is asleep, and a rest is having a rest
````

**261.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildKandinsky
````
Replace with:
````json
buildScore
````

**262.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Soup Can Cruiser
````
Replace with:
````json
Sticker Bomb Bus
````

**263.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Andy Warhol
````
Replace with:
````json
By Slow Mango & Sons
````

**264.** G28: original work and name in place of an imitation of a named artist

Find:
````json
shiny silver car carrying a giant soup can (its label glows at night), a 2x2 pop-art portrait grid that changes colours, and a banana hood ornament
````
Replace with:
````json
bus plastered in huge fruit-crate stickers, peeling at the corners: Slow Mango, Moon Cheese and a great many more
````

**265.** G28: original work and name in place of an imitation of a named artist

Find:
````json
artcars2.js · buildWarhol() · game
````
Replace with:
````json
artcars2.js · buildStickerBus() · game
````

**266.** G28: original work and name in place of an imitation of a named artist

Find:
````json
name": "Radiant Baby",
     
````
Replace with:
````json
name": "Chalk Dragon",
     
````

**267.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Keith Haring
````
Replace with:
````json
By Detention Club
````

**268.** G28: original work and name in place of an imitation of a named artist

Find:
````json
red Keith Haring car with his Radiant Baby up front shooting neon rays, and a big heart on a pole over the dance floor
````
Replace with:
````json
dragon with blackboard skin that a whole school has chalked on. The chalk glows after dark
````

**269.** G28: original work and name in place of an imitation of a named artist

Find:
````json
artcars2.js · buildHaring() · game
````
Replace with:
````json
artcars2.js · buildChalkDragon() · game
````

**270.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Infinity Pumpkin
````
Replace with:
````json
Lantern Gourd
````

**271.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Yayoi Kusama
````
Replace with:
````json
By The Firefly Hotel
````

**272.** G28: original work and name in place of an imitation of a named artist

Find:
````json
red car covered in white polka dots, carrying a giant yellow pumpkin with black dots, polka-dot tentacles, dotted balls on rods and glowing dot orbs
````
Replace with:
````json
giant paper gourd with star-shaped windows, a leaf for a roof and a swarm of fireflies that live inside
````

**273.** G28: original work and name in place of an imitation of a named artist

Find:
````json
artcars2.js · buildKusama() · game
````
Replace with:
````json
artcars2.js · buildGourd() · game
````

**274.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Son of Man Express
````
Replace with:
````json
Cloud Commuter
````

**275.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After René Magritte
````
Replace with:
````json
By The 8:15 Society
````

**276.** G28: original work and name in place of an imitation of a named artist

Find:
````json
The man in the bowler hat with a floating green apple, a sky wall behind him, drifting clouds, a smoking pipe on the nose and plaques that say \"Ceci n'est pas une voiture.\" (This is not a car.)
````
Replace with:
````json
A little locomotive whose smoke is a cloud on a string. It rains glitter. The station clock has stopped at 8:15.
````

**277.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildMagritte
````
Replace with:
````json
buildCloudCommuter
````

**278.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Cut-Out Dancer
````
Replace with:
````json
Paper Reef
````

**279.** G28: original work and name in place of an imitation of a named artist

Find:
````json
After Henri Matisse
````
Replace with:
````json
By Two Pairs of Scissors
````

**280.** G28: original work and name in place of an imitation of a named artist

Find:
````json
big blue paper-cut dancer surrounded by fronds, leaves and coral shapes, an Icarus hood ornament and floating stars
````
Replace with:
````json
reef of layered paper coral with paper fish that sway in a current nobody else can feel
````

**281.** G28: original work and name in place of an imitation of a named artist

Find:
````json
buildMatisse
````
Replace with:
````json
buildPaperReef
````

**282.** G28: original work and name in place of an imitation of a named artist

Find:
````json
Lips Sofas (4
````
Replace with:
````json
Sir Boing the sofa (4 of him
````

**283.** G28: original work and name in place of an imitation of a named artist

Find:
````json
label": "Lips Sofa"
      
````
Replace with:
````json
label": "Sir Boing"
      
````

## `docs/bible/data/style.json` (3)

**284.** G28: original work and name in place of an imitation of a named artist

Find:
````json
       "Melting time turns
````
Replace with:
````json
       "Stretching time turns
````

**285.** G28: original work and name in place of an imitation of a named artist

Find:
````json
cubist masks
````
Replace with:
````json
papier-mâché masks: sun, moon, fox, owl, cloud, cat, flower and wave
````

**286.** G28: original work and name in place of an imitation of a named artist

Find:
````json
each inspired by one artist: Van Gogh, Monet, Picasso, Dalí, Hokusai, Kahlo, Klimt, Mondrian, Kandinsky, Warhol, Haring, Kusama, Munch, Magritte, Matisse and Seurat
````
Replace with:
````json
seven after old masters (Van Gogh, Monet, Hokusai, Klimt, Munch and Seurat) and thirteen dreamed up by the camps, from the Scrapyard Stag to the Paper Reef
````

## `docs/bible/index.html` (1)

**287.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Infinity Pumpkin
````
Replace with:
````html
Lantern Gourd
````

## `docs/bible/sample.html` (7)

**288.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Infinity Pumpkin art car at sunset on the playa: a red polka-dot float with a giant dotted pumpkin and candy-striped tentacles
````
Replace with:
````html
Lantern Gourd art car at sunset on the playa: a giant paper gourd with star-shaped windows
````

**289.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Infinity Pumpkin', who: 'After Yayoi Kusama
````
Replace with:
````html
Lantern Gourd', who: 'By The Firefly Hotel
````

**290.** G28: original work and name in place of an imitation of a named artist

Find:
````html
artcars2.js', 'buildKusama()'] },

````
Replace with:
````html
artcars2.js', 'buildGourd()'] },

````

**291.** G28: original work and name in place of an imitation of a named artist

Find:
````html
Radiant Baby', who: 'After Keith Haring
````
Replace with:
````html
Chalk Dragon', who: 'By Detention Club
````

**292.** G28: original work and name in place of an imitation of a named artist

Find:
````html
yellow float drawn all over with Haring’s dancing people, with a glowing heart held up on a pole
````
Replace with:
````html
dragon with blackboard skin that a whole school has chalked on. The chalk glows after dark
````

**293.** G28: original work and name in place of an imitation of a named artist

Find:
````html
artcars2.js', 'buildHaring()'] },

````
Replace with:
````html
artcars2.js', 'buildChalkDragon()'] },

````

**294.** G28: original work and name in place of an imitation of a named artist

Find:
````html
After Jackson Pollock
````
Replace with:
````html
Splatterwork
````
