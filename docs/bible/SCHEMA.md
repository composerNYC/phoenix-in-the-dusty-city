# Phoenix Bible: chapter data format

Each chapter is one JSON file in `docs/bible/data/<chapter>.json`. The page (index.html) renders it. **Only facts from the game code / STORY.md / REVIEW.md**: never invent a name, number, place or reward. If something is unclear in the code, leave the field out.

Readers: Phoenix (the game's co-designer, a kid; write plain, short, fun, second person "you") and Chase (a developer: the `dev` line).
Spoilers: show EVERYTHING. Full answers, exact locations, exact rewards.

```json
{
  "chapter": "rides",
  "title": "Rides",
  "intro": "One sentence about the chapter.",
  "sections": [
    {
      "id": "art-cars",
      "title": "Art cars",
      "intro": "Optional one sentence.",
      "cards": [ CARD, CARD ]
    }
  ]
}
```

CARD (leave out fields that don't apply):

```json
{
  "id": "infinity-pumpkin",                 // kebab-case, unique in the whole bible (prefix with the chapter if unsure)
  "name": "Infinity Pumpkin",
  "sub": "After Yayoi Kusama",              // one short line: artist, who gives it, what kind of thing
  "chips": ["$1,800", "Rideable", "7:12 & 400 m"],   // up to 6 very short facts; put the price/reward first
  "about": "1–2 sentences: what it is and what it looks like.",
  "does": ["What it does / how to use it, one short sentence each."],
  "steps": ["Ordered steps for a how-to (missions, secrets)."],
  "where": "Clock address like '7:12 & 400 m' (clockPos(h, r) = hour h, r metres from the Man) or a plain place name",
  "reward": "+25 good vibes · $100",
  "status": "built",                        // missions only: "built" (playable now) or "planned" (only in STORY.md)
  "num": 1,                                 // missions only: order number
  "dev": "artcars2.js · buildKusama()",     // for Chase: file + function/const/id
  "model": MODEL,                           // optional 3D model, see below
  "photo": PHOTO                            // optional in-game photo, see below
}
```

## MODEL (3D, spun on the page)

Only for things built by an **exported** function of a module that imports nothing but three.js (and three's BufferGeometryUtils). Those modules: artcars.js, artcars2.js, gunkit.js, fortvehicles.js, props.js, dali.js, masters.js, tents.js. Check the export exists.

- Art car: `{ "mod": "artcars2.js", "list": "ART_CAR_TYPES_2", "type": "kusama" }`
- Exported builder: `{ "mod": "props.js", "fn": "buildRangerHeli", "args": [] }` (args exactly as the game passes them; colours as numbers, e.g. 16777215)
- Masters piece: `{ "mod": "masters.js", "list": "MASTER_PIECES", "type": "vg_starry" }` (matches `id`)
- Blaster: `{ "gun": { "n": "Splatter Blaster", "c": "S", "j": 0, "r": "C", "m": "Auto", "col": "#ffb627" } }` (from weapons.js KIT + the weapon's color)
- Tent: `{ "mod": "tents.js", "fn": "buildTent", "args": ["yurt"] }`

## PHOTO (in-game screenshot, for things that can't spin: places, people, big buildings)

`{ "target": "JS expression", "size": 30 }`

- `target` runs in the game page with `g = window.__game` and must return an object with numeric `x` and `z` (world metres) of the thing. Prefer handles that exist on `__game` (e.g. `g.MAN`, `g.TEMPLE`, `g.CAMP`, `g.STADIUM.pos`, `g.CR._dbg?.C.pos`, …). Read game.js `window.__game={…}` (search for `window.__game=`) to see what is exposed. If you can only give a clock address, write `"clock(7.5, 230)"` (the page runner provides `clock(h, r)` = the game's clockPos).
- `size`: rough size of the thing in metres (the camera backs off to fit it).

## v2 additions (after the Fable review)

### Card
- `"see": [{"id": "boss-captain-drab", "label": "Captain Drab boss fight"}]` — links to the ONE full card of a thing that lives in another chapter. Every thing has exactly one full card (its home); elsewhere use a short card (name, 1-line about, `see`) or no card at all.
- `"photo": {"same": "place-the-man"}` — reuse another card's photo instead of shooting the same subject again.

### Canonical homes (where the ONE full card lives)
- Bosses → missions.json section "bosses". Mission cards for boss fights keep their steps but add `see` to the boss card. People "villains" are short cards with `see`.
- All secrets, golden ducks, golden chests, the Moon trip, mushrooms, Hangar 51, cinema secret reel, Cloud Couch, cheat codes → eggs.json. Other chapters: short card + `see` (e.g. the Landing Site place, the UFO ride).
- Art cars, bikes, cars, aircraft, Fort Confetti vehicles + badge challenges, Ranger vehicles, fairground rides → rides.json.
- Blasters → blasters.json. Masterpieces, Dalí, big art, playa art, tents/camp kit → art.json (the gallery mission links there).
- Places, shops, food, clubs, streets → places.json. People + outfits → people.json. Controls, money, hearts, stars, sleep, phone, settings → howto.json. The look → style.json.

### MODEL options
- `"yaw": 0.0` start angle (radians), `"swing": 0.6` sway ± this many radians instead of spinning all the way round (use for one-sided things: paintings, signs, Guernica, Guitar), `"fit": 1.0` extra zoom factor (>1 = closer).
- New model modules available: `stadium.js` (`buildStadium`, args `[{}]`), `moon.js` (`buildSaucer`, `buildRocket`: the bible build exports them).

### PHOTO (full form; every field but `target` optional)
```json
{ "target": "expr → {x,z} (or {x,y,z})", "size": 20,
  "dist": 14, "height": 4, "lookY": 2, "yaw": 1.2,
  "time": 14.5, "setup": "JS run first, e.g. g.state.quest=g.QUESTS.findIndex(q=>q.id==='devilking'),g.step(3)",
  "wait": 4000, "portrait": true }
```
- `dist`/`height`/`lookY`: camera distance from the subject (m, horizontal), camera height (m), height the camera looks at (m). Give them whenever you know the subject's size — they beat the automatic framing.
- `yaw`: DEGREES round the subject: 0 = the camera stands between the subject and the Man, 180 = camera on the outside looking back at the Man (omit = automatic best clear view).
- `cam` / `look`: JS expressions returning `{x,y,z}` for an exact camera spot / look-at point (interiors, door sides); they override dist/height/lookY/yaw.
- `inside: true`: Phoenix is moved right next to the camera (so interiors and near-only things switch on).
- A card may have `"photo": [PHOTO, PHOTO]` (array): the first is the main picture, the rest show as a small strip under it (e.g. day + night, outside + courtyard).
- `time`: game hour (default 10.5 = bright morning; use 21–22 for night-only things, neon, clubs, lasers).
- `setup`: JS (with `g = window.__game`) run before the shot to put the world in the needed state (start a mission, open a door, spawn a boss). Keep it to code that exists.
- `portrait`: a person/character close-up (camera ~3 m away at 1.6 m, looking at 1.2 m, facing their front).

### More PHOTO fields
- `hud: true` keep the game's on-screen display (HUD, map) in the shot. `showPlayer: true` show Phoenix (automatic when the target is `g.P.pos`). `wait` ms between aiming and the shutter (default 2600).
- Moving things (Rangers, cyclists, the dog, the Great Wave, flying Phoenix): use `cam` + `look` expressions (evaluated just before the shot) and `"wait": 300`, or freeze the subject in `setup`.
- Portraits face the person's own front: `cam` from the character's rotation, e.g. `(o=>({x:o.pos.x+Math.sin(o.g.rotation.y)*3.2,y:1.6,z:o.pos.z+Math.cos(o.g.rotation.y)*3.2}))(X)`. Job givers: dist 3.8, height 1.7, lookY 1.6 (shows the whole "!").
- `"same": "<id>--2"` reuses the second photo of another card.
- The robot resets the world before every shot (free roam, no stars, no storm, oil rig timer at 0, no pop-up). Shots that burn the Man or the Temple (`mission-man`, `mission-ashes`) run last, in their own run.
