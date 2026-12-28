# The Phoenix Bible: final confirming review (Fable)

Reviewed 2026-12-17: all 299 photos (looked at every one), all 157 3D models (built and screenshotted in the page), the nine data files against the game code, and the page itself. 65 findings: 20 HIGH, 28 MED, 17 LOW.

**How to read the fixes.** “REPLACEMENTS → `id`” means: replace that card’s `photo` field with the JSON under that key in the REPLACEMENTS block at the end of this file (it is one valid JSON object, ready for a script). ✔ tested = I shot that exact spec with tools/photos.js against the game in a scratch copy and looked at the result; nothing in `docs/bible/img` was touched. Proof sheets: `/private/tmp/claude-501/s/607631482944/scratchpad/final/big/` (`c*`, `d*` chests · `e*` places, ducks, people · `f*`, `g*`, `h*`, `i*` missions, bosses, vehicles). Contact sheets of the current photos with their ids: `/private/tmp/claude-501/s/607631482944/scratchpad/final/cs/sheet01.jpg` … `sheet15.jpg` (+ `index.txt`). 3D sheets: `/private/tmp/claude-501/s/607631482944/scratchpad/final/c3dout/m01.jpg` … `m07.jpg`.

**Photo count.** Of 299 photos about 215 are good (the stadium, the Man, every club inside and out, the food shops, most Giant City landmarks, the Moon trip, the bosses that work, the secrets with signs). About 15 are unusable (blank, no subject, wrong subject) and about 65 are weak (the identical chest and duck close-ups, back views, blocked views, the cut-off “!”).

## Findings

1. **HIGH** · **tools/photos.js · eruptions and left-over state**
   - Problem: Crude Awakening erupts every 300 s of game time (crude.js `EVERY = 300`); the blast runs 60 s (`LAST = 60`) with a white flash, a shock ring out to 950 m and a colour-grade change. A full photo run is roughly 30–40 minutes (299 shots at 5–8 s each, my estimate), so about 6–8 eruptions go off during it, and the data even forces one (`place-crude-awakening` second photo: `setTimer(299)`). I fired it on purpose from 110 m: the frame is pure white 1.5 s, 3.2 s and 5.5 s later. This is the most likely cause of the scattered washed-out frames (`mission-stadium` lost in haze although a plain reshoot of the same spec is clean; the pink haze on `car-sedan`/`-suv`/`-van`; the dust plume behind `people-outfit-gold`/`-starry`). Ruled out: it is NOT the dust storm (`state.dust` and `dustTarget` stay 0 after every quest setup, I checked grayson, gift, trucks, greatgrey, whiteout). Separately, `__free()` only resets the quest: wanted stars (`setWanted(4.2)` in people-swat and ranger-swat-van), an open pop-up, or flying Phoenix leak into the next shots.
   - Fix: In photos.js reset the world before EVERY job (first line of the per-job script) and keep the oil rig quiet:
     ```js
     window.__free=()=>{try{S.quest=g.QUESTS.length-1;g.updateQuest&&g.updateQuest();g.setWanted(0);S.dust=0;S.dustTarget=0;S.nextStorm=1e9;g.CR&&g.CR._dbg&&g.CR._dbg.setTimer(0);g.P.flying&&g.toggleFly();if(!document.querySelector('#modal').hidden)document.querySelector('#mbtn').click();}catch(e){}};
     // job loop: run __free() before `setup`, not only after setup jobs
     ```
     No job lasts 300 s, so with the timer zeroed each time the rig never erupts during a run.

2. **HIGH** · **tools/photos.js · moving subjects**
   - Problem: `target` is evaluated ~5 s before the shutter (2.2 s + `wait` 2.6 s). Rangers (1.6 m/s), cyclists (4–7 m/s), the Great Wave, flying Phoenix and the dog have left the frame by then: `people-ranger`, `people-cyclists`, `people-biscuit`, `mission-greatwave`, `people-phoenix--2` show empty playa or a dot.
   - Fix: No tool change needed: give those cards `cam` + `look` expressions (they are evaluated late) and `"wait": 300`, or freeze the subject in `setup`. All the replacement specs below do this. Add one line to SCHEMA.md: “moving things: use cam/look + wait 300”.

3. **MED** · **tools/photos.js · portraits**
   - Problem: `portrait:true` puts the camera on the Man side of the person, not in front of them, so anyone who does not face the Man is shot from behind (`people-tinker`, `people-general`, `people-captain-mesa`, `people-baron`). It also frames 1.6 m up at 3.2 m, which cuts the orange “!” over every job giver in half: only the dot of the “!” is left and it reads as a black square glitch on all 12 giver portraits.
   - Fix: Front of a character = its own rotation: `cam: (o=>{const a=o.c.g.rotation.y,p=o.pos;return{x:p.x+Math.sin(a)*3.2,y:1.6,z:p.z+Math.cos(a)*3.2}})(X)` (tested on the story cast, Rangers and SWAT). Givers: `dist 3.8, height 1.7, lookY 1.6` shows the whole “!” (the game camera is 60° tall). Specs below.

4. **LOW** · **SCHEMA.md / README.md / tools**
   - Problem: Docs are behind the tools. SCHEMA says the default `time` is 14.5, photos.js uses 10.5. `hud:true` (show the HUD), `showPlayer`, `wait` and `"same": "<id>--2"` work but are not documented. README still says “591 entries, 148 models, 253 photos, one photo pack per chapter, 24 files”; the page says 606 entries · 157 in 3D, there are 299 photos and 52 per-section packs. README tells you to run check3d.js with `NOBUILD=1 WAIT=…`, but tools/check3d.js reads neither.
   - Fix: README line 3 → `Everything in the game on one page: 606 entries in 9 chapters, 157 spinning 3D models (built by the game's own code), 299 in-game photos.` · README “Files” → `build.sh → dist/ (page + data + one photo pack per section data/ph/<chapter>-<n>.json + the game's builder modules in mod/)`. SCHEMA PHOTO: change “default 14.5” to “default 10.5”, add `hud`, `showPlayer`, `wait`. Either add `NOBUILD`/`WAIT` to check3d.js or drop them from the README. Also: `docs/bible/` is still untracked in git (nothing of the bible is committed).

5. **HIGH** · **people-swat**
   - Problem: A blank beige frame with two red specks. The old spec aims 18 m off `RG.lastSeen` 20 s after the alarm: no officer is recognisable. The card for the SWAT team shows nothing.
   - Fix: ✔ tested: six SWAT officers from the front with their red alarm icons. REPLACEMENTS → `people-swat`. Shoot it late: it leaves 4 stars on (item 1 clears them).

6. **HIGH** · **people-ranger**
   - Problem: Empty playa, no Ranger in the picture.
   - Fix: ✔ tested: front portrait of a patrolling Ranger. REPLACEMENTS → `people-ranger`

7. **HIGH** · **people-cyclists**
   - Problem: Empty playa, no cyclist.
   - Fix: ✔ tested: the cyclist is stopped in `setup` and shot side-on. REPLACEMENTS → `people-cyclists`

8. **HIGH** · **people-burners**
   - Problem: Empty playa with half a person at the right edge.
   - Fix: ✔ tested: a handful of burners walking in front of Center Camp. REPLACEMENTS → `people-burners`

9. **HIGH** · **people-biscuit**
   - Problem: No dog: the camera looks at an empty patch of ground under the rainbow.
   - Fix: ✔ tested: Biscuit close up with Phoenix behind him (he is told to follow Phoenix, then found by his fur colour). REPLACEMENTS → `people-biscuit`

10. **HIGH** · **car-flying**
   - Problem: Blank brown blur: the truck is delivered at camp and the camera ends up inside a tent.
   - Fix: ✔ tested: the pickup hovering on its fire wings next to the Man. REPLACEMENTS → `car-flying`

11. **HIGH** · **air-wings**
   - Problem: The camera is inside Phoenix’s wing: a blue and teal slab fills the frame.
   - Fix: ✔ tested: Phoenix in the air, wings spread, from the front. REPLACEMENTS → `air-wings`

12. **HIGH** · **grey-trucks**
   - Problem: Wrong subject: the colour search finds the Tumbling Cubes sculpture, there is no truck in the photo. (The trucks are only visible at night or once they are parked at the Dome.)
   - Fix: ✔ tested: the three grey box trucks by day. REPLACEMENTS → `grey-trucks`. `mission-trucks` (a black night frame with a beam) → `{"same":"grey-trucks"}`.

13. **HIGH** · **place-big-moon**
   - Problem: A purple blur: at dist 36 the camera sits inside the Moon’s night glow.
   - Fix: ✔ tested: the cratered Moon on its plinth with the trampolines, by day, plus a night shot as the strip. REPLACEMENTS → `place-big-moon`

14. **HIGH** · **place-the-moon**
   - Problem: 3D model is the Phoenix One ROCKET (it already has its own card, `space-rocket`). The Moon card shows no Moon.
   - Fix: Delete the `model` field and add `"photo": {"same": "moon-trip--2"}` (the $10,000 note on the Moon; `--5`, the landing, also works).

15. **HIGH** · **magic-mushrooms**
   - Problem: Photo is a close-up of a blue deck chair. `clock(7,150)` is not where the patch ends up (trip.js moves each patch with `freeSpot`).
   - Fix: Give the full card the spec that already works on the Places card, and point the Places card at it: REPLACEMENTS → `magic-mushrooms`, `place-magic-mushrooms`

16. **HIGH** · **mission-stadium**
   - Problem: First mission of the game, first card of the chapter: the stadium is lost in dust haze.
   - Fix: `{"same":"place-stone-stadium"}` (that photo is excellent). A plain reshoot of the old spec also came out clean, so this was weather.

17. **HIGH** · **mission-greatwave**
   - Problem: Empty playa with a distant sandcastle: the wave circles and had moved on.
   - Fix: ✔ tested: the blue wave with its foam crest. REPLACEMENTS → `mission-greatwave`

18. **HIGH** · **secret-roar**
   - Problem: The dinosaur is hidden behind a white tent wall and haze.
   - Fix: `{"same":"place-big-bones"}`

19. **HIGH** · **golden chests (24 of 29)**
   - Problem: 17 cards carry the same picture: a chest on cracked ground, nothing else. They cannot help anyone find anything, and the two sections look like a printing error. Worse: `golden-chest-harbor` and `golden-chest-light` do not show the chest at all, `golden-chest-cove` cuts it off at the bottom edge.
   - Fix: ✔ tested on all of them: camera 10 m behind the chest looking over it at the landmark, so every photo shows the chest AND where it is (ferris wheel, pagoda, rainbow tunnel, dinosaur ribs, pirate ship, balloons…). REPLACEMENTS → `golden-chest-<id>` for square, fair, market, alley, row, skate, bones, rocket, cove, harbor, canyon, lotus, ufo, octo, mush, town, piano, jet, duck, castle, moon, toys, chess, light. Keep the current pyramid, henge, maze, oasis and whale photos: they already show the place.

20. **HIGH** · **golden-duck-1, -6, -7, -8, -9, -12**
   - Problem: Six identical duck close-ups on cracked ground.
   - Fix: ✔ tested: duck by the Tent Mansion wall and rainbow, between the dinosaur’s feet, at the lighthouse door, under the windsock by the runway, at the fence corner, under the oil rig. REPLACEMENTS → `golden-duck-1`, `golden-duck-6`, `golden-duck-7`, `golden-duck-8`, `golden-duck-9`, `golden-duck-12`

21. **HIGH** · **boss-big-boulder (also people-boulder, mission-final)**
   - Problem: The back of the scoreboard post fills the middle; Big Boulder is not visible.
   - Fix: ✔ tested: from the pitch, Boulder in his goal under the scoreboard. REPLACEMENTS → `boss-big-boulder`

22. **HIGH** · **people-tinker · people-general · people-captain-mesa · people-baron**
   - Problem: Four named characters photographed from behind or from the side (Baron: behind a pole; Mesa: back view at dusk).
   - Fix: ✔ tested, all four from the front. REPLACEMENTS → `people-tinker`, `people-general`, `people-captain-mesa`, `people-baron`. (Mesa and the Baron are shot during other quests so the blue mission beam does not tint them.)

23. **MED** · **all job givers: people-giver-ice/-lamp/-moop/-race/-mural/-gallery/-courier/-photo/-devils/-janitor, people-moonbeam, people-pebble**
   - Problem: The “!” over the head is cut off (see 3); `people-giver-lamp` is also half hidden behind a ramp.
   - Fix: ✔ tested on the Ice Depot: whole figure plus the whole “!”. REPLACEMENTS → `people-giver-<id>`, `people-moonbeam`, `people-pebble` (lamp uses the rotation form: untested).

24. **MED** · **mission-match**
   - Problem: Blocked by the back of the scoreboard.
   - Fix: ✔ tested: on the pitch looking at the goal, keeper and scoreboard. REPLACEMENTS → `mission-match`

25. **MED** · **place-temple**
   - Problem: A geodesic dome and a tent sit in front of the Temple.
   - Fix: ✔ tested: clear view from the other side. REPLACEMENTS → `place-temple`

26. **MED** · **mission-ceremony**
   - Problem: Top-down view of a hat and a bike.
   - Fix: ✔ tested: Old Cinder and the Ember under the Man at night. REPLACEMENTS → `mission-ceremony`

27. **MED** · **mission-sunrise · mission-dawn**
   - Problem: Both show the back of a speaker stack, and they are the same picture.
   - Fix: `mission-sunrise` → `{"same":"place-sunrise-bus"}` · `mission-dawn` → `{"same":"people-captain-mesa"}`

28. **MED** · **mission-ashes · mission-man**
   - Problem: “The Temple burns” is a dark frame with no Temple on fire; “Watch the Man burn” shows lasers, no fire.
   - Fix: ✔ tested: `setBurns` starts the real burn: Temple in flames with the crowd; Man with the fire at his chest and the fireworks beam. REPLACEMENTS → `mission-ashes`, `mission-man`. Shoot these two LAST in their own run and restart the game after (they burn the buildings down for every later shot).

29. **MED** · **mission-scream · mission-pancakes · mission-balloons · mission-photo · mission-anchor1 · mission-grayson**
   - Problem: Automatic framing gives high, far, unclear views (a night frame with two tents; odd shapes from above; a lamp post).
   - Fix: ✔ tested: the screaming tent with its “AAAAAAH!” sign, the pancake kitchen, the balloon wrangler, the golden circle with the Man behind, the grey anchor with the Guardians’ vacuums, the Baron at his tea stand. REPLACEMENTS → `mission-scream`, `mission-pancakes`, `mission-balloons`, `mission-photo`, `mission-anchor1`, `mission-grayson`

30. **MED** · **boss-mr-mute · boss-clipboard-twins · boss-captain-drab**
   - Problem: Bosses are tiny or half out of frame.
   - Fix: ✔ tested: Mr. Mute from the front at his stage, both Twins, the blimp filling the frame. REPLACEMENTS → `boss-mr-mute`, `boss-clipboard-twins`, `boss-captain-drab`

31. **MED** · **job-mural · job-gallery**
   - Problem: A signpost; the giver from behind with a mirrored sign.
   - Fix: `{"same":"people-giver-mural"}` · `{"same":"people-giver-gallery"}` (like the other job cards)

32. **MED** · **mission-derby (and job-race)**
   - Problem: High aerial where the ramps are specks.
   - Fix: `{"same":"place-gravity-optional"}` (after 29)

33. **MED** · **place-camp-lost-unicorn**
   - Problem: Shot from behind the sign: it reads “ИЯOƆIИU T2O⅃ ꟼMAƆ”.
   - Fix: ✔ tested: rainbow, dome, truck and the Tent Mansion, no mirrored text. REPLACEMENTS → `place-camp-lost-unicorn`

34. **MED** · **place-gravity-optional · place-ranger-jail**
   - Problem: Bike park: a walker’s black legs cross the frame. Jail: a tent and a head block the foreground.
   - Fix: ✔ tested: ramps and the red gate from higher up; the pen and its RANGER JAIL sign from 6.5 m up. REPLACEMENTS → `place-gravity-optional`, `place-ranger-jail`

35. **MED** · **place-crude-awakening (second photo)**
   - Problem: The “eruption” photo shows the Man’s legs and no eruption (the camera is 250 m away, behind the Man).
   - Fix: Remove the second photo: REPLACEMENTS → `place-crude-awakening`. It also forces an eruption in the middle of the run (item 1). I tried 1.5 s, 3.2 s and 5.5 s after `g.CR._dbg.erupt()` from 110 m: pure white every time. If you want the fireball, shoot it LAST with `wait` 8000–12000 from 300 m (untested).

36. **MED** · **place-big-canyon**
   - Problem: Night-only shot: black canyon walls on a black sky.
   - Fix: ✔ tested: late afternoon shows the red canyon walls round the stage; keep the night one as the strip. REPLACEMENTS → `place-big-canyon`

37. **MED** · **fort-homeward-cannon**
   - Problem: Top of the cannon is cut off.
   - Fix: ✔ tested: whole cannon with its HOMEWARD CANNON sign, plus a side view. REPLACEMENTS → `fort-homeward-cannon`

38. **MED** · **fort-badge-jet · fort-confetti**
   - Problem: `fort-badge-jet` and `fort-confetti` are the same distant aerial of the base; the rings only exist during the challenge.
   - Fix: ✔ tested: the RING RUN badge board (“13 rings · gold under 60 s”). REPLACEMENTS → `fort-badge-jet`, `fort-confetti`

39. **MED** · **art-galleon · art-snail**
   - Problem: A sunflower sculpture covers half the Galleon; a yellow pole crosses the Snail. They wander, so any fixed angle is luck.
   - Fix: ✔ tested: park the car on open playa in `target`, shoot side-on. REPLACEMENTS → `art-galleon`, `art-snail` (Galleon tested at dist 24, a little small: 16 here). Do the same for `art-fish` and `art-octo` if they come out blocked on the next run.

40. **MED** · **car-sedan, -suv, -van, -truck, -delivery**
   - Problem: Cars are delivered wherever Phoenix stood: small, pink haze, `car-truck` behind walking people, `car-delivery` from the back against a wall.
   - Fix: ✔ tested on the sedan and the box truck: car moved next to the Man, front three-quarter view. REPLACEMENTS → `car-<id>`

41. **MED** · **ride-playa-bike · ride-moonbeam-bike**
   - Problem: A tiny bike seen from behind.
   - Fix: ✔ tested (playa bike): side-on, fills a third of the frame. REPLACEMENTS → `ride-playa-bike`, `ride-moonbeam-bike`

42. **MED** · **people-phoenix (second photo)**
   - Problem: Flying Phoenix is a speck in the sky.
   - Fix: ✔ tested. REPLACEMENTS → `people-phoenix`

43. **MED** · **place-giant-city**
   - Problem: Sunset aerial: a red-brown carpet, landmarks unreadable.
   - Fix: ✔ tested: same view at 1 PM, the grid of coloured tents reads clearly. REPLACEMENTS → `place-giant-city`

44. **LOW** · **secret-whale**
   - Problem: Whale is small in a wide aerial.
   - Fix: `{"same":"place-big-whale"}`

45. **LOW** · **secret-quack · secret-ducks**
   - Problem: Two near-identical aerial ducks six cards apart.
   - Fix: `secret-ducks` → `{"same":"golden-duck-1"}` (after 20), or leave.

46. **LOW** · **people-outfit-agent**
   - Problem: A passer-by’s head fills the left edge.
   - Fix: Reshoot as is (bad luck), or add `"yaw": -25`.

47. **LOW** · **people-outfit-gold · -ember · -rainbow (and harlequin, starry)**
   - Problem: True to the game but confusing: outfits only TINT the costume, so Golden Phoenix, Ember Keeper and Rainbow Phoenix look the same as Phoenix Fire apart from the hoop, and Harlequin looks like Dust Wanderer.
   - Fix: Add one line to each of the five cards’ `does`: `"Same costume shape as <Phoenix Fire / Dust Wanderer / Disco Wizard>: only the tint and the glowing hoop change (hoop: <gold / orange / lime / pink / gold>)."`

48. **LOW** · **ranger-truck · ranger-swat-van**
   - Problem: A passer-by stands in front of the truck; the van is shown from the back.
   - Fix: Add `"yaw": 150` to both specs (camera on the far side) and reshoot. Untested.

49. **LOW** · **fort-badge-heli**
   - Problem: A plain crate fills the frame.
   - Fix: Second photo for context: `{"target":"g.FT._dbg.DYN.boards.find(b=>b.id==='heli').pos","dist":9,"height":2.5,"lookY":2,"yaw":0,"time":13}` (if the board shows its back use `"yaw":180`: the tank board needed 180, the jet board 0).

50. **LOW** · **place-trash-fence · place-shop-mystery-gift · people-greyscales**
   - Problem: Dull but correct (a low fence; a small stall; a pale Greyscale).
   - Fix: Leave.

51. **MED** · **art-pic-harlequin (3D)**
   - Problem: Spins all the way round; the back of the alcove is plain black, so half the time the card shows a black tombstone.
   - Fix: Add `"yaw": 0, "swing": 0.7` to its `model` (✔ checked: yaw 0 is the front, harlequin on his drum), like the other one-sided Mirror Canyon pieces.

52. **LOW** · **place-ranger-outpost · secret-lemon · mission-mesa · place-search-towers · ranger-search-tower (3D)**
   - Problem: Small in the frame: the tall radio mast and the searchlight cable stretch the box.
   - Fix: `"fit": 1.25` on those five models. Not more: I tried 1.6–1.7 and the awning/table and the tower’s feet get cropped, because `fit` zooms on the middle of the height. (A real fix is a page option to aim lower; not needed now.)

53. **LOW** · **mission-artcar · mission-parade · job-shuttle · style-artcars (3D)**
   - Problem: All four show the Lantern Gourd, which is also the hero at the top: five pumpkins.
   - Fix: `mission-artcar` → `"model": {"mod":"artcars.js","list":"ART_CAR_TYPES","type":"sunflower"}` · `mission-parade` → `"model": {"mod":"artcars.js","list":"ART_CAR_TYPES","type":"harlequin"}` · `job-shuttle` → `"model": {"mod":"artcars.js","list":"ART_CAR_TYPES","type":"starry"}`. Keep the pumpkin for the style card.

54. **LOW** · **fort-jet-* (6 cards)**
   - Problem: True to the game, but six identical confetti jets in a row.
   - Fix: Add to each `about`: “All six Glitter Eagles look alike; only the name on the side changes.”

55. **LOW** · **3D overall**
   - Problem: All 157 models build (0 failures, 0 console errors); art cars, blasters, Fort Confetti, dream sculptures, walkers, tents, gliders, UFO and rocket are sharp, centred and well lit. Nothing else tiny, cropped or wrong.
   - Fix: None.

56. **MED** · **places · streets (place-addresses)**
   - Problem: The whole bible speaks in clock addresses (“7:15 & 380 m”) and there is no map anywhere. A new reader cannot picture where anything is.
   - Fix: Add a map picture to `place-addresses`: either a HUD screenshot with the big map open (`"hud": true`, `setup` pressing M: `window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyM'}))`, untested, close it again in the next setup), or a simple top-down photo: `{"target":"g.MAN","cam":"({x:0,y:900,z:1})","look":"({x:0,y:0,z:0})","time":13}` (untested).

57. **MED** · **style · hud (4 cards), howto-map**
   - Problem: The four HUD cards describe the screen in words only.
   - Fix: ✔ tested: a clean in-game screen with the HUD on (clock and mission top left, hearts/stars/cash top right, minimap, key bar). REPLACEMENTS → the `style-hud-top-left` entry; give the other three HUD cards and `howto-map` `{"same":"style-hud-top-left"}`.

58. **MED** · **missions without a picture**
   - Problem: 11 mission cards for visible things have no picture: mission-gifts, mission-dream, mission-gallery, mission-job, mission-rumour, mission-jar, mission-proof, mission-whiteout, mission-anchor2, mission-bones, job-rescue.
   - Fix: Reuse: `mission-dream` → `{"same":"place-tent-mansion"}` · `mission-job` → `{"same":"people-giver-ice"}` · `mission-jar` → `{"same":"people-tinker"}` · `mission-proof` → `{"same":"people-greyscales"}` · `mission-bones` → `{"same":"people-biscuit"}` · `mission-rumour` and `mission-gifts` → `{"same":"people-burners"}` · `mission-whiteout` and `job-rescue` → `{"same":"style-storm"}` · `mission-gallery` → `"model": {"mod":"masters.js","list":"MASTER_PIECES","type":"vg_starry"}`. Also `secret-agent-outfit` → `{"same":"people-outfit-agent"}`, `art-more-giants` → `{"same":"place-deep-playa"}`, `place-shop-playa-motors` → `{"same":"car-sedan"}`.

59. **LOW** · **missions.json intro**
   - Problem: The chapter opens with a 190-word paragraph (layers, a glossary, a note for Chase) squeezed into a narrow column.
   - Fix: `"intro": "Every mission in the exact order you play them: 63 objectives from jumping out of the plane to the family photo, then every side job and every boss fight. 1–14 are your first week, 15–49 are the big story (Follow the grey), 50–63 are silly extras for after the ending. New words are explained in the first card."` and move the “Words you’ll see” sentence into `mission-how` → `does`, and the “For Chase: STORY.md numbers…” sentence into `mission-how` → `dev`.

60. **LOW** · **eggs · golden-chest-* (29 cards)**
   - Problem: No chips and no sub: the only cards in the bible without the yellow fact chip.
   - Fix: Add to each: `"sub": "Golden chest", "chips": ["$1,000", "+15 good vibes"]`.

61. **LOW** · **content accuracy (spot-check)**
   - Problem: Checked against the code and found correct: all 27 blasters (price, range, effect, rarity, firing style, colour, kit shape: weapons.js DEF/KIT, economy.js GUN_PRICE); every reward for objectives 25–63 (saturday/raid/sunday/sides `prize()` calls) and match/range/getaway; secrets ($500, $150, $1,200, $281, $1,000, $510, $2,000, $5,000); chests ($1,000 +15, $25,000 for all 29); Moon $10,000; $250 +5 per new place and $10,000 for all 35; car prices; food prices; Ring Run 75 s / gold 60 s; 25 art cars. No broken `see` link (0 of 354), no duplicate id (606 unique), no missing photo file (299 of 299), every section has an intro.
   - Fix: None.

62. **MED** · **index.html · photos cannot be enlarged**
   - Problem: Photos are shot at 1200 px, packed at 720 px and shown about 380 px wide. Clicking does nothing (only strip thumbnails swap). For “any reader can see it” the reader must be able to open a picture.
   - Fix: Add a lightbox: `.pic img{cursor:zoom-in}` and in the click handler `const big=e.target.closest('.pic img'); if(big&&big.src){const d=document.createElement('dialog');d.style.cssText='padding:0;border:0;background:#000;max-width:96vw';d.innerHTML=`<img src="${big.src}" style="max-width:96vw;max-height:92vh;display:block">`;d.onclick=()=>d.remove();document.body.append(d);d.showModal();return;}`

63. **MED** · **index.html · navigation**
   - Problem: The chapter bar scrolls away; inside a 91-card chapter there is no way to jump to a section or back to the top.
   - Fix: `nav.chap{position:sticky;top:0;z-index:20}` (above the 3D canvas at z 5), and under each chapter head print the section titles as links: `<p class="jump">${b.sections.map(s=>`<a href="#sec-${esc(s.id)}">${esc(s.title)}</a>`).join(' · ')}</p>`. Add a “↑ Top” link at the right end of the bar.

64. **LOW** · **index.html / build.sh · loading**
   - Problem: First screen is fast: index.html 25 KB + nine chapter files (~480 KB) + three.js; ready in ~1.5 s locally; photos load per section as you scroll. The remaining cost: each section is one base64 JSON blob (largest `places-8` 2.2 MB, `places-5` 2.0 MB) that must arrive whole before any of its photos appears, and base64 adds a third (29 MB of packs for ~22 MB of JPEG).
   - Fix: Ship the photos as plain files (`dist/ph/<id>.jpg`, publish_files takes images) and write `<img loading="lazy" src="ph/<id>.jpg">`: photos then appear one by one, the browser caches them, and dist drops to ~23 MB. If packs must stay, split any pack over 1 MB in two.

65. **LOW** · **index.html · order**
   - Problem: A first-time reader lands in Missions; “How it works → Start here” is the 8th chapter.
   - Fix: Under the search box add `<p class="lede">New here? Start with <a href="#howto">How it works</a>.</p>`, or move `howto` first in `CHAPTERS`.

## Verdict

**Not professional yet, but close, and everything left is mechanical.** The writing, the facts and the 3D half are at the bar: I could not find a wrong price, reward, count or place, no link is broken, and all 157 models build and look good. The first screen is strong. What still fails the owner’s bar is the photo half: roughly one photo in four is blank, shows the wrong thing, shows a back, or is one of 23 identical close-ups. Every one of those has a tested replacement below, so one more photo run (with the robot reset from item 1 first) closes it.

Top 5 things still holding it back:

1. **The photo robot does not protect a shot from the world** (items 1–2): Crude Awakening erupts 6–8 times per run and whites out whatever is being shot, stars and pop-ups leak from one shot into the next, and moving subjects walk out of frame. Fix `__free()` first, or the next run will produce new blanks in different places.
2. **The golden chests and ducks** (items 19–20): 23 near-identical close-ups across three sections. The tested replacements turn them into the most useful pictures in the Secrets chapter.
3. **People shot from behind, missing or cut off** (items 5–9, 22–23): Rangers, SWAT, cyclists, burners, Biscuit, Tinker, the General, Captain Mesa, the Baron, and the “!” on every job giver.
4. **Blank or wrong hero subjects** (items 10–18, 21): the flying car, Phoenix’s wings, the grey trucks, the playa Moon, the Moon card showing a rocket, magic mushrooms showing a deck chair, the first mission lost in dust, Big Boulder behind a post.
5. **Nothing to orient or enlarge** (items 56, 57, 62): no map for the clock addresses, no HUD picture, and photos cannot be clicked open; plus a chapter bar that scrolls away.

## REPLACEMENTS

Card id → new `photo` value. Keys with a note in brackets are explained in the finding. Chest and giver specs are written out in full so the block can be applied by script.

```json
{
 "people-swat": {
  "setup": "g.setWanted(4.2),g.step(900,1/30)",
  "target": "(r=>r?r.pos:g.RG.swat.pos)(g.RG.list.find(r=>r.swat))",
  "cam": "(r=>({x:r.pos.x+Math.sin(r.g.rotation.y)*4.5,y:1.7,z:r.pos.z+Math.cos(r.g.rotation.y)*4.5}))(g.RG.list.find(r=>r.swat))",
  "look": "(r=>({x:r.pos.x,y:1.3,z:r.pos.z}))(g.RG.list.find(r=>r.swat))",
  "wait": 300
 },
 "people-ranger": {
  "target": "g.RG.list[3].pos",
  "cam": "(r=>({x:r.pos.x+Math.sin(r.g.rotation.y)*4,y:1.6,z:r.pos.z+Math.cos(r.g.rotation.y)*4}))(g.RG.list[3])",
  "look": "(r=>({x:r.pos.x,y:1.25,z:r.pos.z}))(g.RG.list[3])",
  "wait": 300
 },
 "people-cyclists": {
  "setup": "g.cyclists[0].speed=0,g.cyclists[0].v2=0",
  "target": "g.cyclists[0].g.position",
  "dist": 5,
  "height": 1.6,
  "lookY": 1.1
 },
 "people-burners": {
  "target": "clock(6,251)",
  "dist": 14,
  "height": 2.2,
  "lookY": 1.3,
  "inside": true
 },
 "people-biscuit": {
  "setup": "g.P.pos.set(clock(7.3,372).x,0,clock(7.3,372).z),g.state.story.dog='with',g.step(300)",
  "target": "(g.P.pos,(()=>{let r=null;g.scene.traverse(o=>{const m=o.material;if(!r&&o.isMesh&&m&&m.color&&m.color.getHex()===0xd9a35a)r=o.getWorldPosition(new g.P.pos.constructor());});return r})())",
  "cam": "(d=>{const p=g.P.pos,l=Math.hypot(d.x-p.x,d.z-p.z)||1;return{x:d.x+(d.x-p.x)/l*2.6,y:1,z:d.z+(d.z-p.z)/l*2.6}})((()=>{let r=null;g.scene.traverse(o=>{const m=o.material;if(!r&&o.isMesh&&m&&m.color&&m.color.getHex()===0xd9a35a)r=o.getWorldPosition(new g.P.pos.constructor());});return r})())",
  "look": "(d=>({x:d.x,y:.6,z:d.z}))((()=>{let r=null;g.scene.traverse(o=>{const m=o.material;if(!r&&o.isMesh&&m&&m.color&&m.color.getHex()===0xd9a35a)r=o.getWorldPosition(new g.P.pos.constructor());});return r})())",
  "wait": 400
 },
 "people-tinker": {
  "target": "clock(7.238,377.5)",
  "cam": "(()=>{const a=clock(7.238,377.5),b=clock(7.30,380),d=Math.hypot(b.x-a.x,b.z-a.z);return{x:a.x+(b.x-a.x)/d*3.2,y:1.6,z:a.z+(b.z-a.z)/d*3.2}})()",
  "look": "({x:clock(7.238,377.5).x,y:1.25,z:clock(7.238,377.5).z})",
  "inside": true
 },
 "people-general": {
  "target": "g.FT.local(8, 104)",
  "portrait": true,
  "yaw": 180
 },
 "people-captain-mesa": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='grayson'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.mesa.pos",
  "time": 10.5,
  "cam": "(o=>{const a=o.c.g.rotation.y,p=o.pos;return{x:p.x+Math.sin(a)*3.2,y:1.6,z:p.z+Math.cos(a)*3.2}})(g.FR._test.S.mesa)",
  "look": "(o=>({x:o.pos.x,y:1.25,z:o.pos.z}))(g.FR._test.S.mesa)"
 },
 "people-baron": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='gift'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.gray.pos",
  "time": 10.5,
  "cam": "(o=>{const a=o.c.g.rotation.y,p=o.pos;return{x:p.x+Math.sin(a)*4.2,y:1.7,z:p.z+Math.cos(a)*4.2}})(g.FR._test.S.gray)",
  "look": "(o=>({x:o.pos.x,y:1.3,z:o.pos.z}))(g.FR._test.S.gray)"
 },
 "people-phoenix": [
  {
   "target": "g.P.pos",
   "portrait": true,
   "yaw": 25,
   "dist": 3,
   "height": 1.5,
   "lookY": 1.25,
   "time": 10.5,
   "setup": "g.P.flying&&g.toggleFly(),g.P.pos.set(clock(8.3,130).x,0,clock(8.3,130).z),g.P.heading=Math.atan2(-g.P.pos.x,-g.P.pos.z)"
  },
  {
   "setup": "g.P.vehicle&&g.exitVehicle(),g.P.pos.set(clock(12,95).x,0,clock(12,95).z),g.P.flying||g.toggleFly(),g.step(120)",
   "target": "g.P.pos",
   "cam": "({x:g.P.pos.x+Math.sin(g.P.heading+.5)*5,y:g.P.pos.y+1.2,z:g.P.pos.z+Math.cos(g.P.heading+.5)*5})",
   "look": "({x:g.P.pos.x,y:g.P.pos.y+1,z:g.P.pos.z})",
   "showPlayer": true,
   "wait": 250,
   "time": 13
  }
 ],
 "people-giver-ice": {
  "target": "g.GIVERS.ice.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-moop": {
  "target": "g.GIVERS.moop.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-race": {
  "target": "g.GIVERS.race.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-mural": {
  "target": "g.GIVERS.mural.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-gallery": {
  "target": "g.GIVERS.gallery.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-courier": {
  "target": "g.GIVERS.courier.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-photo": {
  "target": "g.GIVERS.photo.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-devils": {
  "target": "g.GIVERS.devils.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-janitor": {
  "target": "g.GIVERS.janitor.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-moonbeam": {
  "target": "g.GIVERS.bike.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-pebble": {
  "target": "g.GIVERS.cup.pos",
  "yaw": 20,
  "dist": 3.8,
  "height": 1.7,
  "lookY": 1.6,
  "time": 10.5
 },
 "people-giver-lamp": {
  "target": "g.GIVERS.lamp.pos",
  "cam": "(v=>{const a=v.c.g.rotation.y,p=v.pos;return{x:p.x+Math.sin(a)*3.8,y:1.7,z:p.z+Math.cos(a)*3.8}})(g.GIVERS.lamp)",
  "look": "(v=>({x:v.pos.x,y:1.6,z:v.pos.z}))(g.GIVERS.lamp)",
  "time": 10.5
 },
 "car-flying": {
  "setup": "g.EC.earn(6000,'bible'),g.vehicles.find(v=>v.carId==='truck')||g.EC.shopAction('buy:car:truck'),(v=>{const p=clock(12,110);v.pos.set(p.x,0,p.z);g.enterVehicle(v);g.toggleFly();g.step(150)})(g.vehicles.find(v=>v.carId==='truck'))",
  "target": "g.vehicles.find(v=>v.carId==='truck').pos",
  "cam": "(v=>({x:v.pos.x+Math.sin(v.heading+.6)*8,y:v.pos.y+2,z:v.pos.z+Math.cos(v.heading+.6)*8}))(g.vehicles.find(v=>v.carId==='truck'))",
  "look": "(v=>({x:v.pos.x,y:v.pos.y+1,z:v.pos.z}))(g.vehicles.find(v=>v.carId==='truck'))",
  "showPlayer": true,
  "wait": 300,
  "time": 13
 },
 "air-wings": {
  "setup": "g.P.vehicle&&g.exitVehicle(),g.P.pos.set(clock(12,95).x,0,clock(12,95).z),g.P.flying||g.toggleFly(),g.step(120)",
  "target": "g.P.pos",
  "cam": "({x:g.P.pos.x+Math.sin(g.P.heading+.5)*5,y:g.P.pos.y+1.2,z:g.P.pos.z+Math.cos(g.P.heading+.5)*5})",
  "look": "({x:g.P.pos.x,y:g.P.pos.y+1,z:g.P.pos.z})",
  "showPlayer": true,
  "wait": 250,
  "time": 13
 },
 "car-sedan": {
  "setup": "g.EC.earn(6000,'bible'),g.vehicles.find(v=>v.carId==='sedan')||g.EC.shopAction('buy:car:sedan'),(v=>{const p=clock(12,110);v.pos.set(p.x,0,p.z);v.heading=Math.atan2(-p.x,-p.z)+2.4;v.g.rotation.y=v.heading})(g.vehicles.find(v=>v.carId==='sedan'))",
  "target": "g.vehicles.find(v=>v.carId==='sedan').pos",
  "cam": "(v=>({x:v.pos.x+Math.sin(v.heading+.7)*7.5,y:2.6,z:v.pos.z+Math.cos(v.heading+.7)*7.5}))(g.vehicles.find(v=>v.carId==='sedan'))",
  "look": "(v=>({x:v.pos.x,y:1,z:v.pos.z}))(g.vehicles.find(v=>v.carId==='sedan'))",
  "time": 13
 },
 "car-suv": {
  "setup": "g.EC.earn(6000,'bible'),g.vehicles.find(v=>v.carId==='suv')||g.EC.shopAction('buy:car:suv'),(v=>{const p=clock(12,110);v.pos.set(p.x,0,p.z);v.heading=Math.atan2(-p.x,-p.z)+2.4;v.g.rotation.y=v.heading})(g.vehicles.find(v=>v.carId==='suv'))",
  "target": "g.vehicles.find(v=>v.carId==='suv').pos",
  "cam": "(v=>({x:v.pos.x+Math.sin(v.heading+.7)*7.5,y:2.6,z:v.pos.z+Math.cos(v.heading+.7)*7.5}))(g.vehicles.find(v=>v.carId==='suv'))",
  "look": "(v=>({x:v.pos.x,y:1,z:v.pos.z}))(g.vehicles.find(v=>v.carId==='suv'))",
  "time": 13
 },
 "car-van": {
  "setup": "g.EC.earn(6000,'bible'),g.vehicles.find(v=>v.carId==='van')||g.EC.shopAction('buy:car:van'),(v=>{const p=clock(12,110);v.pos.set(p.x,0,p.z);v.heading=Math.atan2(-p.x,-p.z)+2.4;v.g.rotation.y=v.heading})(g.vehicles.find(v=>v.carId==='van'))",
  "target": "g.vehicles.find(v=>v.carId==='van').pos",
  "cam": "(v=>({x:v.pos.x+Math.sin(v.heading+.7)*7.5,y:2.6,z:v.pos.z+Math.cos(v.heading+.7)*7.5}))(g.vehicles.find(v=>v.carId==='van'))",
  "look": "(v=>({x:v.pos.x,y:1,z:v.pos.z}))(g.vehicles.find(v=>v.carId==='van'))",
  "time": 13
 },
 "car-truck": {
  "setup": "g.EC.earn(6000,'bible'),g.vehicles.find(v=>v.carId==='truck')||g.EC.shopAction('buy:car:truck'),(v=>{const p=clock(12,110);v.pos.set(p.x,0,p.z);v.heading=Math.atan2(-p.x,-p.z)+2.4;v.g.rotation.y=v.heading})(g.vehicles.find(v=>v.carId==='truck'))",
  "target": "g.vehicles.find(v=>v.carId==='truck').pos",
  "cam": "(v=>({x:v.pos.x+Math.sin(v.heading+.7)*7.5,y:2.6,z:v.pos.z+Math.cos(v.heading+.7)*7.5}))(g.vehicles.find(v=>v.carId==='truck'))",
  "look": "(v=>({x:v.pos.x,y:1,z:v.pos.z}))(g.vehicles.find(v=>v.carId==='truck'))",
  "time": 13
 },
 "car-delivery": {
  "setup": "g.EC.earn(6000,'bible'),g.vehicles.find(v=>v.carId==='delivery')||g.EC.shopAction('buy:car:delivery'),(v=>{const p=clock(12,110);v.pos.set(p.x,0,p.z);v.heading=Math.atan2(-p.x,-p.z)+2.4;v.g.rotation.y=v.heading})(g.vehicles.find(v=>v.carId==='delivery'))",
  "target": "g.vehicles.find(v=>v.carId==='delivery').pos",
  "cam": "(v=>({x:v.pos.x+Math.sin(v.heading+.7)*7.5,y:2.6,z:v.pos.z+Math.cos(v.heading+.7)*7.5}))(g.vehicles.find(v=>v.carId==='delivery'))",
  "look": "(v=>({x:v.pos.x,y:1,z:v.pos.z}))(g.vehicles.find(v=>v.carId==='delivery'))",
  "time": 13
 },
 "grey-trucks": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='trucks'),g.updateQuest(),g.step(3),g.state.fri.st=2,g.step(3)",
  "target": "g.FR._test.S.trucks.list[1].pos",
  "dist": 20,
  "height": 5,
  "lookY": 1.5,
  "yaw": -90,
  "time": 13
 },
 "ride-playa-bike": {
  "target": "g.vehicles.find(v=>v.kind==='bike').pos",
  "dist": 3.2,
  "height": 1.3,
  "lookY": 0.6,
  "yaw": 90,
  "time": 13
 },
 "ride-moonbeam-bike": {
  "setup": "g.startJob('bike')",
  "target": "g.vehicles.find(v=>v.lost).pos",
  "dist": 3.2,
  "height": 1.3,
  "lookY": 0.6,
  "yaw": 90,
  "time": 13
 },
 "fort-homeward-cannon": [
  {
   "target": "g.FT._dbg.DYN.cannon.pos",
   "dist": 14,
   "height": 5,
   "lookY": 5,
   "yaw": 180,
   "time": 13
  },
  {
   "target": "g.FT._dbg.DYN.cannon.pos",
   "dist": 14,
   "height": 5,
   "lookY": 5,
   "yaw": 90,
   "time": 13
  }
 ],
 "fort-confetti": {
  "same": "place-fort-confetti--2"
 },
 "fort-badge-jet": {
  "target": "g.FT._dbg.DYN.boards.find(b=>b.id==='jet').pos",
  "dist": 9,
  "height": 2.5,
  "lookY": 2,
  "yaw": 0,
  "time": 13
 },
 "art-galleon": {
  "target": "(a=>{a.wait=1e9;a.speed=0;a.target=null;const p=clock(1.3,300);a.pos.set(p.x,0,p.z);return a.pos})(g.artCars.find(a=>a.name===\"the Dust Galleon\"))",
  "dist": 16,
  "height": 5,
  "lookY": 4,
  "yaw": 90,
  "time": 13
 },
 "art-snail": {
  "target": "(a=>{a.wait=1e9;a.speed=0;a.target=null;const p=clock(1.0,330);a.pos.set(p.x,0,p.z);return a.pos})(g.artCars.find(a=>a.name===\"Neon Snail\"))",
  "dist": 16,
  "height": 5,
  "lookY": 3,
  "yaw": 90,
  "time": 13
 },
 "place-big-moon": [
  {
   "target": "g.BC._test.PL.moon",
   "dist": 45,
   "height": 6,
   "lookY": 10,
   "yaw": 40,
   "time": 13
  },
  {
   "target": "g.BC._test.PL.moon",
   "dist": 45,
   "height": 6,
   "lookY": 10,
   "yaw": -60,
   "time": 21.5
  }
 ],
 "place-temple": {
  "target": "g.TEMPLE",
  "yaw": -35,
  "dist": 60,
  "height": 10,
  "lookY": 16,
  "time": 10.5
 },
 "place-camp-lost-unicorn": {
  "target": "g.CAMP",
  "yaw": -70,
  "dist": 30,
  "height": 7,
  "lookY": 3.5
 },
 "place-ranger-jail": {
  "target": "g.JAIL.c",
  "cam": "({x:g.JAIL.c.x+g.JAIL.gateDir.x*13,y:6.5,z:g.JAIL.c.z+g.JAIL.gateDir.z*13})",
  "look": "({x:g.JAIL.c.x,y:1,z:g.JAIL.c.z})"
 },
 "place-gravity-optional": {
  "target": "g.parkPos",
  "yaw": 0,
  "dist": 60,
  "height": 18,
  "lookY": 2
 },
 "place-big-canyon": [
  {
   "target": "g.BC._test.PL.canyon",
   "yaw": 0,
   "dist": 40,
   "height": 8,
   "lookY": 6,
   "time": 17.3
  },
  {
   "target": "g.BC._test.PL.canyon",
   "yaw": 0,
   "dist": 34,
   "height": 6,
   "lookY": 6,
   "time": 21.5
  }
 ],
 "place-giant-city": {
  "target": "clock(6, 1000)",
  "cam": "({x:clock(6,560).x,y:170,z:clock(6,560).z})",
  "look": "({x:clock(6,1000).x,y:0,z:clock(6,1000).z})",
  "time": 13
 },
 "place-crude-awakening": {
  "target": "g.CR._dbg.C.pos",
  "yaw": 20,
  "dist": 58,
  "height": 10,
  "lookY": 15,
  "time": 10.5
 },
 "place-magic-mushrooms": {
  "same": "magic-mushrooms"
 },
 "place-the-moon (replaces the \"model\" field)": {
  "same": "moon-trip--2"
 },
 "magic-mushrooms": {
  "target": "clock(10.2, 135)",
  "dist": 9,
  "height": 1.8,
  "lookY": 0.5,
  "time": 21
 },
 "secret-roar": {
  "same": "place-big-bones"
 },
 "secret-whale": {
  "same": "place-big-whale"
 },
 "golden-duck-1": {
  "target": "g.EG._dbg.DUCKS[0].where()",
  "dist": 7,
  "height": 2.5,
  "lookY": 1
 },
 "golden-duck-6": {
  "target": "g.EG._dbg.DUCKS[5].where()",
  "dist": 12,
  "height": 3,
  "lookY": 3
 },
 "golden-duck-7": {
  "target": "g.EG._dbg.DUCKS[6].where()",
  "dist": 10,
  "height": 3,
  "lookY": 3
 },
 "golden-duck-8": {
  "target": "g.EG._dbg.DUCKS[7].where()",
  "dist": 8,
  "height": 3,
  "lookY": 3
 },
 "golden-duck-9": {
  "target": "g.EG._dbg.DUCKS[8].where()",
  "dist": 8,
  "height": 3,
  "lookY": 1.5
 },
 "golden-duck-12": {
  "target": "g.EG._dbg.DUCKS[11].where()",
  "dist": 12,
  "height": 4,
  "lookY": 5
 },
 "golden-chest-square": {
  "target": "g.BC._test.chests.find(c=>c.id==='square').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='square'),p=g.BC._test.PL.square,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='square'),p=g.BC._test.PL.square,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-fair": {
  "target": "g.BC._test.chests.find(c=>c.id==='fair').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='fair'),p=g.BC._test.PL.fair,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='fair'),p=g.BC._test.PL.fair,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-market": {
  "target": "g.BC._test.chests.find(c=>c.id==='market').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='market'),p=g.BC._test.PL.market,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='market'),p=g.BC._test.PL.market,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-alley": {
  "target": "g.BC._test.chests.find(c=>c.id==='alley').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='alley'),p=g.BC._test.PL.alley,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='alley'),p=g.BC._test.PL.alley,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-row": {
  "target": "g.BC._test.chests.find(c=>c.id==='row').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='row'),p=g.BC._test.PL.row,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='row'),p=g.BC._test.PL.row,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-skate": {
  "target": "g.BC._test.chests.find(c=>c.id==='skate').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='skate'),p=g.BC._test.PL.skate,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='skate'),p=g.BC._test.PL.skate,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-bones": {
  "target": "g.BC._test.chests.find(c=>c.id==='bones').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='bones'),p=g.BC._test.PL.bones,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='bones'),p=g.BC._test.PL.bones,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-rocket": {
  "target": "g.BC._test.chests.find(c=>c.id==='rocket').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='rocket'),p=g.BC._test.PL.rocket,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='rocket'),p=g.BC._test.PL.rocket,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-cove": {
  "target": "g.BC._test.chests.find(c=>c.id==='cove').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='cove'),p=g.BC._test.PL.cove,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='cove'),p=g.BC._test.PL.cove,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-harbor": {
  "target": "g.BC._test.chests.find(c=>c.id==='harbor').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='harbor'),p=g.BC._test.PL.harbor,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='harbor'),p=g.BC._test.PL.harbor,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-canyon": {
  "target": "g.BC._test.chests.find(c=>c.id==='canyon').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='canyon'),p=g.BC._test.PL.canyon,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='canyon'),p=g.BC._test.PL.canyon,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-lotus": {
  "target": "g.BC._test.chests.find(c=>c.id==='lotus').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='lotus'),p=g.BC._test.PL.lotus,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='lotus'),p=g.BC._test.PL.lotus,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-ufo": {
  "target": "g.BC._test.chests.find(c=>c.id==='ufo').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='ufo'),p=g.BC._test.PL.ufo,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='ufo'),p=g.BC._test.PL.ufo,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-octo": {
  "target": "g.BC._test.chests.find(c=>c.id==='octo').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='octo'),p=g.BC._test.PL.octo,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='octo'),p=g.BC._test.PL.octo,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-mush": {
  "target": "g.BC._test.chests.find(c=>c.id==='mush').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='mush'),p=g.BC._test.PL.mush,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='mush'),p=g.BC._test.PL.mush,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-town": {
  "target": "g.BC._test.chests.find(c=>c.id==='town').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='town'),p=g.BC._test.PL.town,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='town'),p=g.BC._test.PL.town,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-piano": {
  "target": "g.BC._test.chests.find(c=>c.id==='piano').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='piano'),p=g.BC._test.PL.piano,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='piano'),p=g.BC._test.PL.piano,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-jet": {
  "target": "g.BC._test.chests.find(c=>c.id==='jet').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='jet'),p=g.BC._test.PL.jet,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='jet'),p=g.BC._test.PL.jet,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-duck": {
  "target": "g.BC._test.chests.find(c=>c.id==='duck').pos",
  "cam": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='duck'),p=g.BC._test.PL.duck,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0.5,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x+sx*10,y:3.2,z:c.pos.z+sz*10}})()",
  "look": "(()=>{const c=g.BC._test.chests.find(c=>c.id==='duck'),p=g.BC._test.PL.duck,a=Math.atan2(c.pos.x-p.x,c.pos.z-p.z)+0.5,sx=Math.sin(a),sz=Math.cos(a);return{x:c.pos.x-sx*6,y:1.6,z:c.pos.z-sz*6}})()"
 },
 "golden-chest-castle": {
  "target": "g.BC._test.chests.find(c=>c.id==='castle').pos",
  "dist": 13,
  "height": 5,
  "lookY": 2.5,
  "yaw": 180
 },
 "golden-chest-moon": {
  "target": "g.BC._test.chests.find(c=>c.id==='moon').pos",
  "dist": 13,
  "height": 5,
  "lookY": 2.5,
  "yaw": 180
 },
 "golden-chest-toys": {
  "target": "g.BC._test.chests.find(c=>c.id==='toys').pos",
  "dist": 13,
  "height": 5,
  "lookY": 2.5,
  "yaw": 180
 },
 "golden-chest-chess": {
  "target": "g.BC._test.chests.find(c=>c.id==='chess').pos",
  "dist": 11,
  "height": 4.5,
  "lookY": 1.5,
  "yaw": 0
 },
 "golden-chest-light": {
  "target": "g.BC._test.chests.find(c=>c.id==='light').pos",
  "dist": 30,
  "height": 6,
  "lookY": 12,
  "yaw": 180
 },
 "mission-stadium": {
  "same": "place-stone-stadium"
 },
 "mission-match": {
  "target": "g.STADIUM.pos",
  "cam": "(()=>{const w=g.stadWorld(4,6);return{x:w.x,y:3.2,z:w.z}})()",
  "look": "(()=>{const w=g.stadWorld(32,0);return{x:w.x,y:2.2,z:w.z}})()",
  "time": 13
 },
 "mission-ceremony": {
  "target": "clock(6.42,22.5)",
  "yaw": 180,
  "dist": 10,
  "height": 2.2,
  "lookY": 5,
  "time": 20.5
 },
 "mission-sunrise": {
  "same": "place-sunrise-bus"
 },
 "mission-dawn": {
  "same": "people-captain-mesa"
 },
 "mission-derby": {
  "same": "place-gravity-optional"
 },
 "mission-trucks": {
  "same": "grey-trucks"
 },
 "mission-grayson": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='grayson'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.gray.pos",
  "time": 10.5,
  "cam": "(o=>{const a=o.c.g.rotation.y,p=o.pos;return{x:p.x+Math.sin(a)*7,y:2.2,z:p.z+Math.cos(a)*7}})(g.FR._test.S.gray)",
  "look": "(o=>({x:o.pos.x,y:1.3,z:o.pos.z}))(g.FR._test.S.gray)"
 },
 "mission-anchor1": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='anchor1'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.anchor.pos",
  "dist": 18,
  "height": 5,
  "lookY": 4
 },
 "mission-greatwave": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='greatwave'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.wave.pos",
  "cam": "(p=>{const k=1-32/Math.hypot(p.x,p.z);return{x:p.x*k,y:7,z:p.z*k}})(g.FR._test.S.wave.pos)",
  "look": "(p=>({x:p.x,y:4.5,z:p.z}))(g.FR._test.S.wave.pos)",
  "wait": 300
 },
 "mission-scream": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='scream'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.edda.pos",
  "dist": 10,
  "height": 2.6,
  "lookY": 1.6,
  "time": 13
 },
 "mission-pancakes": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='pancakes'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.cook.pos",
  "dist": 8,
  "height": 2.4,
  "lookY": 1.2
 },
 "mission-balloons": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='balloons'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.host.pos",
  "cam": "(o=>{const a=o.c.g.rotation.y,p=o.pos;return{x:p.x+Math.sin(a)*5,y:1.8,z:p.z+Math.cos(a)*5}})(g.FR._test.S.host)",
  "look": "(o=>({x:o.pos.x,y:1.6,z:o.pos.z}))(g.FR._test.S.host)"
 },
 "mission-photo": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='photo'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.spot",
  "dist": 14,
  "height": 4,
  "lookY": 7,
  "yaw": 180
 },
 "job-mural": {
  "same": "people-giver-mural"
 },
 "job-gallery": {
  "same": "people-giver-gallery"
 },
 "boss-mr-mute": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='mute'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.mute.pos",
  "cam": "(o=>{const a=o.c.g.rotation.y,p=o.pos;return{x:p.x+Math.sin(a)*6,y:2,z:p.z+Math.cos(a)*6}})(g.FR._test.mute)",
  "look": "(o=>({x:o.pos.x,y:1.4,z:o.pos.z}))(g.FR._test.mute)"
 },
 "boss-big-boulder": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='final'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.cup.pos",
  "cam": "(()=>{const w=g.stadWorld(8,5);return{x:w.x,y:3,z:w.z}})()",
  "look": "(p=>({x:p.x,y:2.5,z:p.z}))(g.FR._test.S.cup.pos)",
  "time": 13
 },
 "boss-clipboard-twins": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='twins'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.twins.mid",
  "dist": 10,
  "height": 2.6,
  "lookY": 1.3
 },
 "boss-captain-drab": {
  "setup": "g.state.quest=g.QUESTS.findIndex(q=>q.id==='drab'),g.updateQuest(),g.step(3)",
  "target": "g.FR._test.S.blimp.pos",
  "dist": 55,
  "height": 34,
  "lookY": 46
 },
 "mission-ashes  (RUN LAST, alone: it burns the Temple down)": {
  "setup": "g.setWanted(0),g.setBurns(g.MB,21.3),g.step(20)",
  "target": "g.TEMPLE",
  "yaw": -35,
  "dist": 70,
  "height": 9,
  "lookY": 16,
  "time": 21.5,
  "wait": 5000
 },
 "mission-man  (RUN LAST, alone: it burns the Man down)": {
  "setup": "g.setWanted(0),g.setBurns(21.3,g.TB),g.step(20)",
  "target": "g.MAN",
  "cam": "({x:clock(6.6,72).x,y:12,z:clock(6.6,72).z})",
  "look": "({x:0,y:23,z:0})",
  "time": 21.5,
  "wait": 5000
 },
 "style-hud-top-left  (NEW photo; then style-hud-top-right, style-hud-bottom, style-hud-middle, howto-map: {\"same\":\"style-hud-top-left\"})": {
  "target": "g.P.pos",
  "hud": true,
  "setup": "g.P.flying&&g.toggleFly(),g.setWanted(0),g.P.pos.set(clock(8.3,150).x,0,clock(8.3,150).z),g.P.heading=Math.atan2(-g.P.pos.x,-g.P.pos.z),g.step(30),document.querySelector('#modal').hidden||document.querySelector('#mbtn').click()",
  "cam": "({x:g.P.pos.x-Math.sin(g.P.heading)*6.5,y:3.4,z:g.P.pos.z-Math.cos(g.P.heading)*6.5})",
  "look": "({x:g.P.pos.x,y:2.2,z:g.P.pos.z})",
  "time": 15
 }
}
```
