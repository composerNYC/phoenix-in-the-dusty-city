# Wiring: people and Phoenix (track-people, G17 to G19)

Every entry is an exact find/replace. Each find text occurs exactly once in the named file at the base commit 5a358bb.
`?look=old` keeps the old figures, for before/after pictures.

New files, no wiring of their own: `gfx/peoplekit.js` (sculpting tools), `gfx/people.js` (people), `gfx/phoenix.js` (Phoenix), `test/gfx/people/` (turntable harness).

## 1. `game.js`

Import the two new modules. `OLD_PEOPLE` keeps the KayKit figures behind `?look=old`.

Find:
```js
import * as HB from './harry.js?v=2';
```
Replace with:
```js
import * as HB from './harry.js?v=2';
import * as PEOPLE from './gfx/people.js?v=1';
import * as PHX from './gfx/phoenix.js?v=1';
const OLD_PEOPLE=/[?&]look=old\b/.test(location.search); // the old figures, for before/after pictures
```

## 2. `game.js`

Once every model file is in: hand over the skeleton and the clips. `init` refits the clips to the new figure in place and adds new ones (`Ride_Bike`, four idles, three dances).

Find:
```js
  ]);
}
function carModel(f){
```
Replace with:
```js
  ]);
  if(!OLD_PEOPLE)PEOPLE.init({templ:TEMPL.rogue.scene,clips:CLIPS});
}
function carModel(f){
```

## 3. `game.js`

`makeCharacter` makes exactly the same random draws in the same order (kind, body, cape, hat, skin, mask chance, mask, neon), then hands the picks over. The seeded world does not change.

Find:
```js
  const kind=o.kind||pick(KINDS);const t=TEMPL[kind];
```
Replace with:
```js
  const kind=o.kind||pick(KINDS);const t=TEMPL[kind];
  if(!OLD_PEOPLE){ // the same draws in the same order as below, so the city is unchanged; the look comes from gfx/people.js and gfx/phoenix.js
    const d={kind,body:o.body!=null?o.body:pick(TINTS),cape:o.cape!=null?o.cape:pick(TINTS),hat:o.hat!=null?o.hat:pick(TINTS),skin:o.skin!=null?o.skin:pick(SKIN_TONES),mask:-1,neon:null};
    if(o.mask!==false&&(o.mask!=null||rnd()<.38))d.mask=o.mask!=null?o.mask:Math.floor(rnd()*MASK_N);
    if(o.neon!==false)d.neon=o.neon||pick(NEONS);
    return o.bird?PHX.make(PHX.spec(o.id,o),o):PEOPLE.make(PEOPLE.spec(o,d),o);
  }
```

## 4. `game.js`

Free the geometry of a new person when the game disposes of it.

Find:
```js
const ch=x.userData&&x.userData.char;if(ch&&ch.mixer)
```
Replace with:
```js
const ch=x.userData&&x.userData.char;if(ch&&ch.dusty){PEOPLE.dispose(ch);return;}if(ch&&ch.mixer)
```

## 5. `game.js`

Phoenix moves his own crest, wings and tail (`tick` in `gfx/phoenix.js`); the game only says what he is doing. Embers stay as they are.

Find:
```js
  const c=player;if(!c||!c.bird)return;const t=performance.now()*.001;
```
Replace with:
```js
  const c=player;if(!c||!c.bird)return;const t=performance.now()*.001;
  if(c.dusty){const air=P.flying||!!(P.sky&&!P.sky.canopy);c.st={air,canopy:!!(P.sky&&P.sky.canopy),armed:armed()&&!air};}
```

## 6. `game.js`

Each person has a personal way to stand and to dance. The clip name is swapped before anything else looks at it, so the `rnd()` for the start time stays where it was.

Find:
```js
  fade=fade==null?.22:fade;ts=ts||1;
```
Replace with:
```js
  fade=fade==null?.22:fade;ts=ts||1;
  if(c.dusty){if(name==='Idle'&&c.idle)name=c.idle;else if(name==='Cheer'&&c.dance)name=c.dance;}
```

## 7. `game.js`

A real cycling pose, pedals turning with the speed.

Find:
```js
const ANIM={idle:'Idle',dance:'Cheer',ride:'Sit_Chair_Idle',sit:'Sit_Floor_Idle',lie:'Lie_Idle'};
```
Replace with:
```js
const ANIM={idle:'Idle',dance:'Cheer',ride:'Sit_Chair_Idle',bike:OLD_PEOPLE?'Sit_Chair_Idle':'Ride_Bike',sit:'Sit_Floor_Idle',lie:'Lie_Idle'};
```

## 8. `game.js`

A real cycling pose, pedals turning with the speed. (same reason, another place)

Find:
```js
  else play(c,ANIM[mode]||'Idle');
```
Replace with:
```js
  else if(mode==='bike'&&!OLD_PEOPLE)play(c,'Ride_Bike',.22,clamp(Math.abs(speed)/7,.02,2.2));
  else play(c,ANIM[mode]||'Idle');
```

## 9. `game.js`

Phoenix on a bike.

Find:
```js
animPerson(player,v.kind==='bike'?'ride':(night>.4?'dance':'idle'),dt,Math.abs(v.speed));
```
Replace with:
```js
animPerson(player,v.kind==='bike'?'bike':(night>.4?'dance':'idle'),dt,Math.abs(v.speed));
```

## 10. `game.js`

The city's cyclists.

Find:
```js
if(d<120)animPerson(c.rider,'ride',dt,c.v2);
```
Replace with:
```js
if(d<120)animPerson(c.rider,'bike',dt,c.v2);
```

## 11. `game.js`

The city's cyclists. (same reason, another place)

Find:
```js
Math.min(1,dt*5));animPerson(c.rider,'ride',dt,5);return;}
```
Replace with:
```js
Math.min(1,dt*5));animPerson(c.rider,'bike',dt,5);return;}
```

## 12. `game.js`

The city's cyclists. (same reason, another place)

Find:
```js
g.position.y=0;animPerson(c.rider,'ride',dt,Math.min(d*3,16));
```
Replace with:
```js
g.position.y=0;animPerson(c.rider,'bike',dt,Math.min(d*3,16));
```

## 13. `game.js`

The Phoenix wardrobe is chosen by outfit id (without it `PHX.spec` guesses from the colours).

Find:
```js
Object.assign({},o.o,{skin:0xf0d0b8,wings:true,
```
Replace with:
```js
Object.assign({},o.o,{id:o.id,skin:0xf0d0b8,wings:true,
```

## 14. `game.js`

The Ranger uniform now has its own glowing vest, hat band and radio: the add-on ring and antenna are for the old figures only.

Find:
```js
  if(!swat){const vest=
```
Replace with:
```js
  if(!swat&&OLD_PEOPLE){const vest=
```

## 15. `game.js`

SWAT officers wear real armour now; only the signs are still added, at the new chest.

Find:
```js
  const v=new THREE.Group(),dark=mat(0x14181f,{roughness:.6});v.add(
```
Replace with:
```js
  if(c.dusty){const v=new THREE.Group();for(const f of[1,-1]){const s=swatSign(.30,.098);s.position.set(0,1.02,f>0?.232:-.232);if(f<0)s.rotation.y=Math.PI;v.add(s);}c.g.add(v);c.g.updateMatrixWorld(true);if(chest)chest.attach(v);return c;}
  const v=new THREE.Group(),dark=mat(0x14181f,{roughness:.6});v.add(
```

## 16. `game.js`

Once a frame, after the animations and before the matrices: levels of detail, faces, eyes, Phoenix's feathers.

Find:
```js
  if(GD){drawTimed(dt);return;}
```
Replace with:
```js
  if(!OLD_PEOPLE)PEOPLE.update(dt,camera,{night,focus:P.pos||null});
  if(GD){drawTimed(dt);return;}
```

## 17. `game.js`

How many people may be shown in full detail, per graphics setting.

Find:
```js
  const q=settings.gfx;
  sun.castShadow=q!=='low';
```
Replace with:
```js
  const q=settings.gfx;PEOPLE.setQuality(q);
  sun.castShadow=q!=='low';
```

## 18. `game.js`

The lamp that follows Phoenix at night hung 70 cm above the new crest and burnt it white. It hangs higher now and is stronger, so the pool of light on the ground stays the same.

Find:
```js
headlight.intensity=P.vehicle?night*90:night*25;headlight.position.set(f.x,(P.vehicle?6:3)+f.y,f.z);
```
Replace with:
```js
headlight.intensity=night*(P.vehicle?90:OLD_PEOPLE?25:52);headlight.position.set(f.x,(P.vehicle?6:OLD_PEOPLE?3:4.6)+f.y,f.z);
```

## 19. `mansion.js`

The mansion ladies wear the new flower crown, made for the new hair, instead of the ring of balls.

Find:
```js
mask: false, flat: true, body: DRESS[i % DRESS.length]
```
Replace with:
```js
mask: false, flat: true, wear: { hat: 'flowers' }, body: DRESS[i % DRESS.length]
```

## 20. `mansion.js`

The mansion ladies wear the new flower crown, made for the new hair, instead of the ring of balls. (same reason, another place)

Find:
```js
    if (head) { g.updateMatrixWorld(true); const b = new THREE.Box3()
```
Replace with:
```js
    if (head && !c.dusty) { g.updateMatrixWorld(true); const b = new THREE.Box3()
```

## Notes for the integrator

- **The seeded world.** The new branch in `makeCharacter` makes the same draws in the same order as the old one. Everything new (hair, faces, costume parts, idle choice) comes from a generator seeded by those picks. `worldhash.js` must not change.
- **The light (G9, G12).** All figures use one material from `makeMaterial()` in `gfx/people.js`. That function is the only place to change when the shared light model arrives. The night glow follows `night` through the uniform `uPGlow`.
- **Kept handles.** `c.g`, `c.model`, `c.mixer`, `c.actions`, `c.cur`, the bone names, `handslot.r` / `handslot.l`, and stand-ins for `Head_box` and `Hat_part`. `c.wings` is an empty group that `tick()` reads: turning it round x beats the wings, scaling it opens them, `visible=false` folds them away.
- **Distance levels.** `PEOPLE.update` picks them. The first frames after a crowd appears build a few bodies per frame, within a time budget.
- **Multiplayer.** `PEOPLE.spec()` and `PHX.spec()` return plain JSON. The same spec always gives the same figure.
- **Not done here.** `buildCrowd` / `crowdGeometry` (the far instanced crowd) is G20 and still shows the old figures.
- **Cache tags.** `mansion.js` changes, so raise `mansion.js?v=2` to `?v=3` in both importers (`game.js`, `economy.js`), and raise `game.js?v=` in `index.html`.
