# Review: Rides, Blasters, Art on the playa

Reviewer: Fable. Scope: `data/rides.json` (72 cards), `data/blasters.json` (35), `data/art.json` (77), checked against the game code.
Review only: no file was changed except this one.

How it was checked (so every item below can be trusted or re-run):

- Read the code behind every card (file and line quoted where a fact is wrong).
- Booted the real game offscreen twice (same steps as `tools/photos.js`) and dumped live positions and counts. Both boots gave identical masterpiece positions.
- Built all 133 3D models of these three chapters in the current `dist` page offscreen, measured each framing box and looked at every one as the reader sees it.
- Looked at all 18 in-game photos of these chapters.

Severity: **HIGH** = missing or wrong, **MED** = unclear or picture problem, **LOW** = polish.

---

## A. WRONG: facts that do not match the code

1. **HIGH · `art-monet-poppies` · this sculpture is not in the game world.**
   The live game has 22 masterpieces, not 23: `g.masters.pieces` holds every id except `monet_poppies` (same result in two fresh boots). Cause, game.js `buildMasters()`: `for(let t=0;t<120;t++){…if(occ.every(…)){p=q;break;}} if(!p)continue;` The Monet district (3:00, 95–225 m) is full (stadium, bike park, the pond and the haystacks), so the Poppy Field never finds a free spot and is silently skipped.
   Fix (bible, until the game is fixed): chips → `["Monet", "Not on the playa yet"]`, `where` → `"Not placed: the Monet district has no free spot for it (22 of the 23 masterpieces stand on the playa)."`, and in the section intro and `art-gallery-walk` change "23 giant sculptures" to "22 giant sculptures (a 23rd, the Poppy Field, is built but has no spot yet)".
   Fix (game, for Chase): place `monet_poppies` before the other Monet pieces, or widen `DISTRICTS.monet.spread` / `r`. Then re-dump the addresses in item 2 (later pieces may move).

2. **HIGH · `art-gallery-walk` and all masterpiece cards · "where" is only a district; the schema asks for exact locations.**
   The world seed is fixed (`let rnd=mulberry32(1986)`), so every player has the same addresses. Live dump (clock & metres from the Man):

   | card id | where |
   |---|---|
   | art-monet-pond | 3:04 & 189 m |
   | art-monet-haystacks | 3:55 & 224 m |
   | art-monet-easel | 2:16 & 173 m |
   | art-vg-starry | 10:06 & 152 m |
   | art-vg-sunflowers | 10:03 & 119 m |
   | art-vg-cafe | 8:19 & 100 m |
   | art-vg-cypress | 9:19 & 214 m |
   | art-vg-bust | 9:18 & 156 m |
   | art-vg-wheat | 9:08 & 184 m |
   | art-pic-masks | 12:06 & 360 m |
   | art-pic-head | 12:27 & 304 m |
   | art-pic-guitar | 11:51 & 382 m |
   | art-pic-bull | 1:38 & 274 m |
   | art-pic-harlequin | 1:33 & 380 m |
   | art-pic-weeping | 1:48 & 282 m |
   | art-pic-mask-wall | 1:51 & 340 m |
   | art-dali-rhino | 10:39 & 406 m |
   | art-dali-hand-egg | 12:18 & 397 m |
   | art-dali-spindly-horse | 11:12 & 359 m |
   | art-dali-ants-clock | 10:56 & 338 m |
   | art-dali-cabinet | 11:08 & 307 m |
   | art-dali-telephone-tree | 11:35 & 440 m |

   Fix: put each address in the card's `where`. In `art-gallery-walk` replace `where` with: `"Monet: 2:16–3:55, 173–224 m. Van Gogh: 8:19–10:06, 100–214 m. The Mirror Canyon: 11:51–1:51, 274–382 m. The Clockwork Orchard: 10:39–12:18, 307–440 m. The Mirror Canyon and the Clockwork Orchard stand on the open playa behind the Temple (not past the city)."` ("out past the city" is wrong: `DISTRICTS.picasso={h:1.1,r:[250,430]}` is the deep playa inside the fence.)

3. **HIGH · `blaster-dots`, `blaster-neon`, `blaster-firework`, `blaster-confetti`, `blasting-heat` · the overheat numbers are wrong: as the code stands no blaster can overheat.**
   game.js `updateArms()` cools every frame, firing or not: `if(def){W.heat=Math.max(0,W.heat-def.coolRate*dt*(W.over?1.4:1));…}` and adds `W.heat+=def.heatPerShot` per shot.
   - Dot Repeater: +0.03 × 16 shots/s = +0.48/s, cooling 0.45/s → net +0.03/s. Full heat would need 33 s of non-stop fire; the 50-shot magazine is empty after 3 s and the 1.6 s reload cools it to zero. Card says "about 34 shots in a row".
   - Neon Beam: `W.heat+=def.heatPerShot*def.rate*dt` = +0.216/s, cooling 0.35/s → heat never rises. The beam branch also has no `W.over=true` at all. Card says "about 5 s".
   - Firework Launcher: +0.22 per shot, at most one shot per 0.83 s, cooling 0.40/s → back to zero before the next shot. Card says "about 5 shots".
   - Confetti Minigun: +0.012 × 22 = +0.26/s, cooling 0.30/s → never rises. Card says "about 84 shots".
   Fix: on the four blaster cards delete the line that starts "Gets hot:" and write instead: `"Has a heat bar, but it cools down faster than it heats up, so in the game today it never overheats."`
   `blasting-heat` replacement `does`: `["Four blasters have a heat bar: Dot Repeater, Neon Beam, Firework Launcher and Confetti Minigun.", "Each shot adds a little heat and the gun cools all the time. Right now it cools faster than it heats, so you will not see “Overheated!” in normal play.", "If a gun ever does overheat it vents steam, can’t fire until it is almost cool, and cools 1.4 times faster while it waits."]`, chips unchanged, `dev` add: `"heat is cooled every frame even while firing (game.js updateArms), so heatPerShot×rate never beats coolRate"`.
   For Chase: this looks unintended (the cooling line is not skipped while firing). If you fix it, the old card numbers become right again: 34 shots, 4.6 s, 5 shots, 84 shots.

4. **HIGH · `ride-playa-bike` · "35 in the city" is wrong.**
   A new game has **103** parked bikes (`g.vehicles` of kind `bike`, live count). 35 come from game.js `buildVehicles()` (`addBike(spawnPt…)` + `for(let i=0;i<34;i++)`), the rest from bigcity.js (`X.addBike` at lines 647, 653, 654: deep-playa streets, 18 at the plazas, the Giant City rings).
   Fix: chips → `["Free", "103 on the playa", "E to ride"]`; about → `"A simple bike with two neon wheel colours, often a basket, in a random costume colour. One waits right next to where you land, 34 more are scattered by the stadium, Center Camp, the Temple and the old city streets, and 68 more stand in the Giant City and on the deep playa (Skate Canyon alone has four)."`; add to `does`: `"No bike nearby? Walk up to a cyclist who is riding past and press E: they hand you their bike. (“Careful with the rocket button.”)"` (game.js `borrowBike()`, `LEND_LINES`).

5. **HIGH · `fort-badge-heli` · the reward is wrong: Special Delivery pays.**
   fort.js:700 `X.earn && X.earn(150, `${c.what} delivered`)` for each crate. The card says only "Badge".
   Fix: chips → `["$150 a crate", "3 crates · 8 min"]`, reward → `"$150 for each crate ($450 for all three) · Special Delivery badge"`.

6. **MED · `blaster-lantern` · chip "Homing" is wrong.** Only the Firework Launcher steers itself: game.js `let homing=null;if(def.id==='firework'){…}`. "Homing" here is only the model label in `KIT.lantern = ['L', 4, 'R', 'Homing']`.
   Fix: chips → `["Story prize", "Blind", "45 m", "Rare", "Slow lantern", "Saturday"]`; add to `does`: `"The lantern floats straight ahead, slowly (it does not chase anyone: only the Firework Launcher does that)."`

7. **MED · `blaster-hammock` · "The shell flies in an arc" is the POW! Launcher's text.** It fires a net with a gentle drop (`gravity: 5`, POW! is 14).
   Fix: `"The net flies in a gentle arc, so aim a little above far targets."`

8. **MED · `car-wraps` vs `blasting-wraps` · two different counts for the same list.** `WRAPS` has 18 entries: Factory finish (free) + 17 you buy. Car card says "18 wraps", blaster card says "17 wraps".
   Fix: both chips → `"17 wraps + free Factory finish"`.

9. **MED · all 24 roaming art cars · chip "2 on the playa" and "Roams … 60–250 m from the Man".**
   - game.js `const copies=settings.gfx==='low'?1:2;` → one of each on Low graphics.
   - 60–250 m is only where they start. They drive to `r<.55?clockPos(R(0,12),R(50,250)) : r<.8?clockPos(R(10.3,13.7),R(260,520)) : clockPos(R(2,10),R(246,252))`.
   Fix: chip → `"2 of each"`; `where` → `"Wanders by itself: mostly the open playa 50–250 m from the Man, sometimes along the Esplanade, sometimes the deep playa behind the Temple (out to 520 m). On Low graphics there is one of each instead of two."`

10. **MED · `art-monet-poppies`, `art-pic-harlequin` · sizes are model sizes, not game sizes.** The numbers come from masters.js comments (`// woman with parasol (~4.3 m) + child`, `// figure (scaled to ~6 m overall)`) but the game scales every masterpiece: game.js `const SC=1.6; … b.g.scale.setScalar(SC)`.
    Fix: "about 4.3 m tall" → "about 7 m tall"; "about 6 m tall" → "almost 10 m tall".

11. **MED · `air-launch-pad` (and `place-launch-pads`) · "9 pads" is wrong: there are 18.** Live `g.pads.length` = 18: 9 from `padSpots()` + 9 from bigcity.js:603 `X.pads([at(PL.square…), at(PL.harbor…), at(PL.row…), at(PL.alley…), at(PL.bones…), at(PL.market…), at(PL.cove…), at(PL.henge…), at(PL.light…)])`.
    Fix: chip → `"18 pads"`; `where` add: `"…plus one each at Phoenix Square, Balloon Harbor, Velvet Row, Neon Alley, The Boneyard, Midnight Market, Pirate Cove, The Stone Circle and The Lighthouse."` (`art-launch-pad` already says "plus 9"; make all three cards agree, or keep one, see item 62.)

12. **LOW · the five car cards · "It is dropped off right next to you."** Only when you are on foot on the ground. economy.js `deliverCar()`: `else { const c = X.CAMP; x = c.x + R(-8, 8)…` → in a ride, flying or skydiving it is parked at your camp.
    Fix: `"Buy it in the phone Shop tab (Tab) under Playa Motors. It is dropped off right next to you (or at your camp if you are riding or flying)."`

13. **LOW · the eight playa-art cards · how many of each.** game.js `for(let i=0;i<46;i++){… const fn=ARTS[i%ARTS.length]` → 6 each of Neon Ring, Colour Totem, Mirror Cube, Neon Lotus, Ring Spire and Red Gate; 5 each of Tumbling Cubes and Wire Dome.
    Fix: first chip of each → `"6 on the playa"` / `"5 on the playa"`. `art-neon-ring`: "+15 trick points" → `"+15 good vibes"` (the points are paid as good vibes: `addKarma(Math.max(2,pts),'stunt')`).

14. **LOW · `air-airport-plane`.** Runway: `PlaneGeometry(22,190)` centred at 560 m → it runs from 465 m to 655 m ("runs out past 560 m" is vague). Also missing: the same plane model flies over the city by itself and drops seven skydivers (`updateAmbientSky()`, `F.drops<7`).
    Fix: `where` → `"Airport, 4:48 & 478 m. The runway runs from 465 m to 655 m."`; add to `does`: `"Look up now and then: the same kind of plane flies over the city and seven skydivers jump out."`

15. **LOW · `ranger-truck` · no look, thin text.** game.js `buildRangerTruck()`: pickup model painted `0xf4f0e6` with an amber light bar (`emissive:0xffa21a`); it appears 130 m behind you (`ranger.pos.set(f.x+Math.sin(back)*130…`).
    Fix: about → `"A cream-white Ranger pickup with a glowing amber light bar on the roof. It turns up about 130 m behind you and drives after you."`

16. **LOW · `blaster-lily`, `blaster-subwoofer` · grammar** "1 shots a second" → "1 shot a second".

17. **LOW · `art-kusama` · about.** In the 3D model the pumpkin is yellow with black dots and the car is red with white dots; the text reads as if everything is red and white.
    Fix: `"A red car covered in white polka dots, carrying a giant yellow pumpkin with black dots, polka-dot tentacles, dotted balls on rods and glowing dot orbs."`

18. **LOW · `fort-confetti` · the flyby.** fort.js `phoneAct`: `if (flyby()) f.flyCool = 60;`, `FBC = [[0xff3b3b, 0xff9a2e], [0xffe53b, 0x3bd36b], [0x3b9dff, 0x9b6bff]]`.
    Fix: last `does` line → `"Win all four badges to become WING COMMANDER PHOENIX: $2,000, the Wing Commander outfit and a “Call a flyby” button on your phone. Three jets cross the sky over you trailing red-orange, yellow-green and blue-purple smoke. You can call them again after 60 seconds."`

---

## B. MISSING: in the game, not in these chapters

19. **HIGH · new · SWAT van (Ranger vehicles).** game.js `buildSwatVan()`, `updateSwat()`, `SWAT_STARS=4, SWAT_TEAM=6`.
    ```json
    {"id": "ranger-swat-van", "name": "SWAT van", "sub": "Six armoured Rangers in one van", "chips": ["4★ and up", "6 officers", "Red and blue lights"], "about": "A dark box truck with SWAT signs on both sides and the back and a flashing red-and-blue light bar on the roof.", "does": ["At 4 stars it races to where the Rangers last saw you and six armoured officers pile out of the back.", "SWAT officers run faster than Rangers and shake off blaster effects in about half the time.", "Get far away and the van drives after you and tops the team back up to six.", "Below 4 stars the van drives off."], "dev": "game.js · buildSwatVan() (carModel('delivery'), colour 0x2a303a) · updateSwat() · SWAT_STARS 4, SWAT_TEAM 6", "photo": {"setup": "g.setWanted(4)", "wait": 12000, "target": "g.RG.swat.pos", "size": 9}}
    ```
    (`photo.setup` / `photo.wait` need the runner change in item 43.)

20. **MED · new · Ranger jetpacks (Ranger vehicles).** game.js `makeJetpack()`, `updateJetpack()`; today only one line in `air-wings` mentions them.
    ```json
    {"id": "ranger-jetpack", "name": "Ranger jetpacks", "sub": "They can follow you into the sky", "chips": ["When you fly away", "Hold Shift to outfly them"], "about": "Two steel tanks with orange caps on a Ranger’s back, with a flame under each.", "does": ["Fly away from Rangers who are chasing you and they light their jetpacks and climb after you. (“Jetpacks on! After that bird!”)", "Hold Shift to blaze and outfly them. If one reaches you it can grab you in the air.", "When they lose you they sink gently back to the ground."], "dev": "game.js · makeJetpack(r) · updateJetpack() · jetSpeed(st)"}
    ```

21. **HIGH · new section in rides · the rides of the Giant City are missing from the chapter called "Everything you can drive, ride or fly".** bigcity.js and playa.js have ten things you board with E (`board({…})`): Dust Rail, Ferris wheel, carousel, balloon, roller coaster, swings, drop tower, plus three launchers. Today they exist only as one line inside place cards.
    Add a section `{"id": "city-rides", "title": "Fairground and city rides", "intro": "Rides you do not drive: press E, hold on, and press E again to get off."}` with these cards (facts from the code lines named in `dev`):
    ```json
    {"id": "ride-dust-rail", "name": "The Dust Rail", "sub": "A sky train all the way round the Giant City", "chips": ["Free", "12 stations", "10 m up"], "about": "A white train with dark windows and an orange stripe on a raised track that circles the whole Giant City, 962 m from the Man.", "does": ["Press E at a station. Look the way you want to go first: the train leaves in that direction.", "Press E while riding and it stops at the next station. (“Mind the gap.”)", "Three more trains circle the city by themselves."], "where": "Stations: Rocket Base (2:30), Neon Alley (3:00), Dust Devil Fair (4:00), Skate Canyon (5:00), Phoenix Square (6:00), The Boneyard (7:00), Midnight Market (8:00), Velvet Row (9:00), Pirate Cove (9:30), Dust Devil Express (10:48), Midnight Crossing (12:00), The Great Pyramid (1:12)", "dev": "bigcity.js · rail() · boardRail(s) · RAIL_R 962, RAIL_Y 9.6 · STATIONS", "photo": {"target": "g.BC._test.STATIONS[4].pos", "size": 24}}
    {"id": "ride-ferris-wheel", "name": "Ferris wheel", "sub": "Dust Devil Fair", "chips": ["Free", "16 cabins", "47 m at the top"], "about": "A white wheel 44 m across with pink and blue neon rims, coloured bulbs on every spoke and 16 red-roofed cabins. One turn takes 75 seconds.", "does": ["Press E at the foot of the wheel: you step into the lowest cabin.", "From the top you can see the whole city.", "Press E to step off at the bottom, or up high to jump off with your wings out."], "where": "Dust Devil Fair, 4:00 & 806 m", "dev": "bigcity.js · ferris(p) · RW 22, HY 25, n 16, th += dt·TAU/75", "photo": {"target": "g.BC.PLACES.find(p=>p.id==='fair')", "size": 60, "h": 48}}
    {"id": "ride-carousel", "name": "Carousel", "sub": "Dust Devil Fair", "chips": ["Free", "12 unicorns"], "about": "A pink-and-cream striped carousel with a gold pole and twelve unicorns in white, purple, blue and pink that rise and fall as it turns.", "does": ["Press E next to it to ride. (“You picked the unicorn. Obviously.”)", "Press E to hop off."], "where": "Dust Devil Fair, 4:00 & 806 m", "dev": "bigcity.js · carousel(p) · beast(i), n 12"}
    {"id": "ride-balloon", "name": "Hot-air balloon", "sub": "Balloon Harbor", "chips": ["Free", "Up to 170 m", "Jump out"], "about": "A striped pink-and-yellow balloon with a wicker basket by the dock. Six more balloons float over the harbor.", "does": ["Press E by the basket to ride. It climbs slowly to 170 m and drifts in a wide circle.", "Press E to get out: low down you climb out, higher you jump with your wings, and above 60 m it is a real skydive (“Geronimo!”, Space opens your glider)."], "where": "Balloon Harbor, 6:00 & 1222 m", "dev": "bigcity.js · balloons(p) · S.y max 170, exit() thresholds 4 m / 60 m"}
    {"id": "ride-dust-devil-express", "name": "The Dust Devil Express", "sub": "Roller coaster with a real loop", "chips": ["$50 a ride", "5 cars", "Real loop"], "about": "A red steel roller coaster with a white spine, an orange neon strip, a 34 m high first hill and a full loop. The train has five orange cars.", "does": ["Press E at the station. (“Keep your wings inside the ride at all times.”)", "Stay on until it is back at the station: $50 and “What a ride!”", "Your speed shows in MPH. Press E to bail out with your wings (no prize)."], "where": "10:57 & 815 m", "reward": "$50 for every full ride", "dev": "bigcity.js · coaster(p) · X.earn(50, 'coaster rider') · NC 5"}
    {"id": "ride-swings", "name": "Swing ride", "sub": "Sky High", "chips": ["Free", "14 seats"], "about": "A pink-and-yellow spinning top on a white tower with 14 blue seats on long chains.", "does": ["Press E to ride. It spins faster and lifts higher while you are on it.", "Press E to let go and fly off."], "where": "Sky High, 12:32 & 530 m", "dev": "playa.js · lands swing(p) · n 14"}
    {"id": "ride-drop-tower", "name": "Drop tower", "sub": "Sky High", "chips": ["$25 a ride", "62 m tall"], "about": "A 62 m white tower with pink and blue neon bars and a ring of red and yellow seats. (“It goes up slowly. It does not come down slowly.”)", "does": ["Press E to ride. It climbs to the top, waits a few seconds (“Wait for it...”), then drops.", "Ride it all the way down: $25 and “Sixty meters, straight down”.", "Press E on the way up to jump out with your wings (no prize)."], "where": "Sky High, 12:32 & 530 m", "reward": "$25 for every full ride", "dev": "playa.js · lands swing(p) · H2 62 · X.earn(25, 'drop tower')"}
    {"id": "ride-launchers", "name": "Things that fire you into the sky", "sub": "Not rides exactly, but you do leave the ground", "chips": ["Free", "5 kinds"], "does": ["Launch pads (18): step on one on foot.", "Rocket Base (2:30 & 858 m): press the big red button at the bottom of the rocket. LIFTOFF!", "The Sky Whale (1:44 & 470 m): stand on the blowhole and press E. Thar she blows!", "The Homeward Cannon at Fort Confetti: fires you home to camp.", "Sir Boings (4) and the trampolines at Dust Devil Fair: walk on and bounce.", "In the air: Space opens your glider, V spreads your wings."], "dev": "game.js launchUp(v) · bigcity.js rocket X.launch(112) · playa.js whale X.launch(64) · fort.js updateCannon() · game.js updateDali() lips"}
    ```
    Then shorten the matching lines in the place cards to "see Rides" (item 62).

22. **MED · new · The Homeward Cannon (Fort Confetti section).** fort.js `cannonIn()`, `updateCannon()`; the only mention in the whole bible is half a line in `place-fort-confetti`.
    ```json
    {"id": "fort-homeward-cannon", "name": "The Homeward Cannon", "sub": "Fort Confetti · fires you home to camp", "chips": ["Free", "3, 2, 1, BOOM!", "Lands at camp"], "about": "A striped cannon on big wheels with a sign, aimed at your camp.", "does": ["Press E next to it to climb in.", "It counts down 3, 2, 1 and fires you across the whole city toward your camp in a burst of confetti.", "Changed your mind? Press E before it fires to climb out."], "where": "Fort Confetti, the 7:12 fence corner", "dev": "fort.js · cannonIn() / updateCannon() · DYN.cannon · CANNON_KEEP 5.6"}
    ```

23. **MED · new · the baddies' machines have no card in Rides.** They are vehicles the player meets in missions: three grey box trucks (friday.js `buildTrucks()`: `X.carModel('delivery')` with `truckMat` colour `0x8f8d86`, convoy from 12:00 & 250 m to the Beige Dome), Dame Dustmop's beige street sweeper with a yellow beacon (saturday.js `buildSweeper()`), Captain Drab's stolen blimp with "QUIET, PLEASE · Beige Air" on both sides (raid.js `buildBlimp()`), the Snuffer Mech (raid.js `buildMech()`).
    Fix: add a section `{"id": "grey-machines", "title": "The Greyscales’ machines"}` with one short pointer card each (name, one-sentence look from the code above, `"sub": "See the mission …"`), or make sure the matching boss cards in People/Missions carry the picture. None of these four has a picture anywhere today.

24. **MED · new · the old city's camp kit has no card (art › tents and camp stuff).** Every block of the old city is built from game.js `hexayurt()`, `tent()`, `dome()`, `shade()`, `parkedCar()`, `flag()`, `maskPost()`, `lampPost()`, `burnBarrel()` and `potty()` banks; only the props.js furniture has cards.
    ```json
    {"id": "art-camp-kit", "name": "What a camp is made of", "sub": "The old city, block by block", "chips": ["Hexayurts", "Domes", "Shade roofs", "Mask posts"], "about": "Silver six-sided hexayurts, little pup tents in fabric colours, pale geodesic domes, shiny shade roofs on four poles, parked cars and vans, flags with a neon ball on top, posts carrying cubist masks and wooden lamp posts. Walk-in Camping adds burn barrels with a flame.", "does": ["These are scenery: you can walk between them and under the shade roofs."], "where": "Every camp block between 2:00 and 10:00, Esplanade to Fable", "dev": "game.js · hexayurt() tent() dome() shade() parkedCar() flag() maskPost() lampPost() burnBarrel() potty() · fillBlock()", "photo": {"target": "clock(4.25, 335)", "size": 34, "time": 13}}
    ```
    (Any camp block will do for the photo; check the shot shows tents and not a street.)

25. **MED · new · "How art cars work" card.** Keys that are in the code but on no art car card: H (horn), V in the air (game.js `toggleFly()`: `else if(P.vehicle){if(turboHigh(P.vehicle)){bailOut();return;}` → "Phoenix lets go and flies!"), the 3 s turbo recharge (`TURBO.cool:3`), what a shuttle fare pays (`EC.earn(J.rough?40:60…)`). Card JSON is in item 33.

26. **LOW · note for Chase.** props.js exports `buildWeaponPickup()` but nothing in the game calls it (no card needed; dead code or a planned feature).

27. **LOW · note.** `stadium.js` exports `buildStadium(opts)` and imports only three.js + BufferGeometryUtils, and returns `{root, update, …}`. The Stone Stadium (the "soccer field" the owner could not see) can be a live 3D model with the stone players running: `{"mod": "stadium.js", "fn": "buildStadium", "args": [{}]}` (add `stadium.js` to the copy list in `build.sh`). Outside my chapters, but it solves that complaint without a photo.

---

## C. UNCLEAR: text a kid or a new player cannot follow

28. **MED · 25 art car cards · the same five lines 25 times.** A reader scrolling the section sees a wall of identical text and cannot find what is special about each car.
    Fix: add the card in item 33 as the first card of the section, then on the 24 roaming cars delete `does` and set chips to `["Free to drive", "2 of each"]`. Each card keeps its own `about`. The bus keeps its own `does`.

29. **MED · blaster chips "Semi", "Lob", "Orb", "Burst", "Pulse", "Spin-up", "Beam", "Common/Rare/Epic/Legendary" are never explained.**
    Fix: add as the first card of "How blasting works":
    ```json
    {"id": "blasting-card-key", "name": "How to read a blaster card", "sub": "What the little tags mean", "chips": ["Price or prize", "Effect", "Reach", "Rarity", "Firing style", "Where from"], "does": ["Auto: hold the mouse button and it keeps firing.", "Semi: one shot for every click.", "Burst: one click fires two pellets at once.", "Lob: the shot flies in an arc, so aim a bit above far targets.", "Orb: one slow glowing ball that floats straight ahead.", "Beam: a solid ray for as long as you hold the button.", "Homing: the rocket steers itself to a Ranger near your crosshair. Only the Firework Launcher does this.", "Spin-up: the barrels wind up for a moment before it fires.", "Pulse: one big thump a second while you hold the button.", "Common, Rare, Epic, Legendary: how fancy the blaster looks. It changes the model, not the numbers."], "dev": "weapons.js · KIT {family, index, rarity, mode} → gunkit.js buildGun3D · WEAPONS auto / rate / pellets / gravity / spinup"}
    ```

30. **MED · the five car cards · "cruises 13 mph / floored 19 mph".** A kid does not know that "floored" means trouble.
    Fix: chips → `["$1,500", "13 mph", "19 mph with Shift", "V to fly"]` and the `does` line → `"Press E to drive. Up to 13 mph is fine. Hold Shift to go up to 19 mph, but that is speeding: the Rangers notice and you get stars."` (numbers per car: Sedan 13/19, Cruiser 14/21, Van 12/19, Pickup 15/23, Box Truck 11/17.)

31. **MED · `art-tent-dome` · placeholder text shown to the reader:** "its name is like '<name>'s dome tent'".
    Fix: `"Walk in through the door. Every tent belongs to a burner: you will see a name like “Captain Glitter’s dome tent”."` (game.js `NAMES`, `name:owner+'’s '+I.label`.) Also move the two technical sentences about `rng` out of the reader text: they are already in `dev`, which is fine.

32. **MED · six jet cards with identical text; a reader cannot tell them apart.** fortvehicles.js `JETS` gives each its own paint and smoke colours.
    Fix `about` per card (keep the rest):
    - Sparkle One: `"An F-15-style twin-tail jet in white camo with its name on the nose. Its smoke is pink and cyan."`
    - Bubblegum: `"… in bubblegum-pink camo … Its smoke is pink and white."`
    - Disco Falcon: `"… in lavender camo … Its smoke is purple and yellow."`
    - Sprinkles: `"… in cream camo … Its smoke is yellow and pink."`
    - Cotton Candy: `"… in pale-blue camo … Its smoke is sky blue and pink."`
    - Lemon Zest: `"… in lemon-lime camo … Its smoke is lemon yellow and cyan."`
    Same for the pairs: Big Sprinkle (white) / Rainbow Belle (pale pink); Dragonfly (mint) / Damselfly (pink); Double Scoop (cream) / Triple Scoop (pale blue). Tints are in `PLAN`.

33. **MED · new card text for item 25/28.**
    ```json
    {"id": "art-car-how", "name": "How art cars work", "sub": "The same for all 25 art cars", "chips": ["Free", "E to board", "Space turbo", "F flames", "Q radio", "J shuttle"], "about": "Art cars are giant rolling sculptures that wander the playa by themselves. Any of them is yours to drive, for free. On the ground they crawl at 5 mph.", "does": ["Walk up and press E to climb aboard. Press E again to hop off.", "Space is TURBO: rockets light, the car speeds up for a second, lifts off about 30 m up and flies for 10 seconds (A/D steer, W faster, S slower). Then it drifts back down. It can go again 3 seconds after landing.", "A flying car paints a rainbow ribbon that hangs in the sky for 20 seconds.", "Press V while it is flying to let go: Phoenix flies on with his own wings and the empty car sinks gently to the ground.", "F fires the flame cannons, Q changes the radio station, H honks.", "Bump another art car hard for BUMPER CARS! A really hard hit shows MEGA BUMP!", "Press J while driving to start an Art Car Shuttle shift: pick up three burners who wave at you and drive each one where they ask. A smooth ride pays $60, a ride with Rangers after you pays $40."], "dev": "game.js · addArt / addModuleArtCar (max 8, boostMax 30) · artTurbo() + TURBO {charge .9, fly 10, alt 30, speed 44, cool 3} · bumpDriven() · updateShuttle() · poof() · bailOut()"}
    ```

34. **LOW · sections without an intro** (`bikes`, `aircraft`, `space`, `how-blasting-works`). Suggested:
    - bikes: `"Free, everywhere, and every one of them hides two rockets."`
    - aircraft: `"Ways into the sky: the plane you arrive in, the airport plane, four gliders, the launch pads and Phoenix’s own wings."`
    - space: `"A flying saucer takes you to the Moon. A rocket brings you home."`
    - how-blasting-works: `"The rules every blaster follows."`

35. **LOW · `ride-moonbeam-bike` · it only exists during the job.** game.js `startJob('bike')` builds it; `endJob` removes it if you fail.
    Fix: add to about: `"It only appears while you are doing the Lost Bike job, 150–300 m from the Man on the Temple side."` (`const a=R(-2.2,2.2),r=R(150,300)`.)

36. **LOW · `fort-badge-*` cards have no `where`.** Add `"where": "Fort Confetti, the 7:12 fence corner: the badge board next to the tanks / helipads / runway"`; the bomber one already lists the murals.

---

## D. PICTURES

### Cards for a visible thing with no picture at all

37. **HIGH · `car-sedan`, `car-suv`, `car-van`, `car-truck`, `car-delivery` · no picture.** The models are GLB files (`carModel()`), so no builder: they need photos, and a car only exists once owned. With the runner change in item 43:
    `"photo": {"setup": "g.EC.earn(6000,'bible');g.EC.shopAction('buy:car:sedan')", "target": "g.vehicles.find(v=>v.carId==='sedan').pos", "size": 6, "time": 13}` (ids: `sedan`, `suv`, `van`, `truck`, `delivery`).
    `car-flying`: same car, then `"setup": "…;g.enterVehicle(g.vehicles.find(v=>v.carId==='truck'));g.FC.key()"` to show the fire wings.

38. **HIGH · `space-rocket` (Phoenix One) · no picture.** Built by moon.js `buildRocket()` (not exported). It needs only moon.js's own helpers `mat`, `glow`, `add`, `canvasTex`, `phoenixLivery`; no game context. moon.js imports three.js plus four three.js post-processing addons from the CDN, nothing from the game.
    Fix: put `export` in front of `function buildRocket()` and `function buildSaucer()`, add `moon.js` to the copy list in `build.sh`, then `"model": {"mod": "moon.js", "fn": "buildRocket", "args": []}` and for `space-ufo` `"model": {"mod": "moon.js", "fn": "buildSaucer", "args": []}` (both return a `THREE.Group`, which the page accepts). The rocket is 56 m tall; its flame group is hidden; the saucer's beam is additive (kept out of the framing box, see item 49).

39. **HIGH · the eight playa-art cards (`art-neon-ring` … `art-wire-dome`) · no picture.** Built by game.js `artRing()`, `artTotem()`, `artMirror()`, `artLotus()`, `artSpire()`, `artArch()`, `artCubes()`, `artGym()` (not exported). They need: `M`, `G` (box, hex, sph, cone4, cone6), `mat`, `neon`, `pick`, `rnd`/`R`, `NEONS`, `COSTUME`, `mirrorMat`, `chromeMat`. They draw from the seeded `rnd`, so if they move to a module the game must keep calling them with its own `rnd` in the same order.
    Two ways: (a) cheapest: add `artSpots` to `window.__game` and photograph `g.artSpots[k]` for k = 0…7 (kind = index mod 8); that also gives all 46 exact addresses for the cards; (b) extract the eight functions to `playaart.js` with the same default-API pattern as artcars.js for spinning models. Wire Dome is a `LineSegments` object: the page's framing ignores lines, so it would need the fallback box.

40. **MED · `ride-rocket-bike`, `ride-moonbeam-bike`, `air-wings`, `ranger-truck`, the four `fort-badge-*` cards · no picture.**
    - `ranger-truck`: `"photo": {"setup": "g.setWanted(2)", "wait": 4000, "target": "g.scene.children.find(o=>o.userData&&o.userData.lb).position", "size": 8}` (the truck group is the only scene child with `userData.lb`).
    - `air-wings`: `"photo": {"setup": "g.toggleFly()", "wait": 1500, "target": "g.P.pos", "size": 5, "showPlayer": true}` (the runner hides the player today: `g.player.visible=false`).
    - badges: Tank School → the targets `g.FT._dbg.TG[0]`, Ring Run → `g.FT._dbg.RP[0]`, Colour Drop → `g.FT._dbg.MU[0]`, Special Delivery → `g.FT._dbg.CRATES[0].g.position` (check each handle returns x/z).
    - `car-wraps` and `blasting-wraps`: use the page's existing `swatches` field for the six plain colours, e.g. `{"hex": "#ff4fa8", "name": "Playa Pink", "use": "$100"}`.

### Photos that are there but bad (I looked at each)

41. **HIGH · `art-snail` · the Neon Snail is not in its own photo.** The picture shows the inside of another structure: the camera landed inside something. `art-galleon`: the ship is tiny, at the left edge, against the sun. `art-octo`: small, from behind, against the sun. `art-fish`: usable, but another art car covers the left third. `art-stadenco-bus`: half hidden behind a stadium pillar and other cars.
    Causes, all in `tools/photos.js`: (1) roaming cars keep driving during the 3.8 s wait (4.5 m/s ≈ 17 m); (2) the camera direction is always "toward the Man + 0.5 rad", whatever is in the way; (3) 17:24 light puts the sun behind half the subjects.
    Fix without code changes: freeze the car inside the target expression and shoot at midday:
    `"photo": {"target": "(a=>{a.wait=1e9;a.speed=0;a.target=null;return a.pos})(g.artCars.find(a=>a.name===\"Neon Snail\"))", "size": 12, "time": 13}` (same for "Disco Fish", "the Dust Galleon", "Octopus Rex"; the bus is already parked: `"size": 22, "time": 13`).
    Better fix: make them 3D models (item 45).

42. **HIGH · `art-the-man` · the Man has no head in his photo.** Only the base and legs are in frame. He is about 46 m tall (base 10 m + figure to y=36), the runner looks at `min(size*.25, 12)` m and has no idea how tall the subject is. `art-the-temple` (35 m) just fits, with two art cars parked in front.
    Fix: item 43 (`h`), then `art-the-man`: `{"target": "g.MAN", "size": 36, "h": 47, "time": 13}`, `art-the-temple`: `{"target": "g.TEMPLE", "size": 32, "h": 36, "time": 13}`.

43. **HIGH · `tools/photos.js` · the runner needs five small abilities; every bad photo above comes from their absence.**
    - `h` (height in metres): look at `h*0.45`, camera height `h*0.5 + 2`, distance `max(size, h*1.15)*1.25 + 4`.
    - Small things: the fixed `+6` m keeps a bike or a couch tiny. Use `D = size*1.25 + Math.min(6, size*.6)`.
    - `az` (degrees, optional) and a default that tries six directions and takes the first whose camera spot is free (`g.obstaclesNear`) and at least 3 m from every art car.
    - `setup` (JS run before `target`), `wait` (ms) and `showPlayer`.
    - Freeze all art cars for the whole run (`for(const v of g.artCars){v.wait=1e9;v.speed=0;}`), as `photo-steps.json` already does for the sample.
    - Default `time` 13 instead of 17.4 (no long shadows, no shooting into the sun).

44. **MED · other photos in these chapters.**
    | card | what is wrong | new spec |
    |---|---|---|
    | ride-playa-bike | a 1.7 m bike seen from 11 m: a speck in empty playa | `"size": 2.2` after the small-things fix |
    | ride-bike-park | far too wide, ramps are specks | `"size": 38, "time": 13` |
    | fort-confetti | 400 m wide: the base is a thin line | `{"target": "g.FT._dbg.local(0,-20)", "size": 170, "time": 13}` |
    | art-boneyard | the dinosaur is 15% of the frame | `"size": 26` |
    | art-giant-piano | a Colour Totem stands in front of the keys | `"size": 40` plus the clear-direction rule |
    | art-crude-awakening | fine, a little small | `"size": 48, "h": 40` |
    | air-airport-plane | fine | `"size": 16` |
    | art-the-duck, art-sky-whale, art-stone-circle, space-ufo | good | none |

### Things built by non-exported functions (to decide what to extract for 3D)

45. **MED · `art-fish`, `art-galleon`, `art-snail`, `art-octo` · built by game.js `buildArtCar(type)` (line 1052), not exported.** It needs: `chassis(g,len,wid)` (same file), `M`, `G` (box, cyl, sph, geo, cone4, cone6, hemi), `mat`, `neon`, `mirrorMat`, `chromeMat`, `makeLasers(n,colors,len)`, `shadowAll`, `TAU`. It returns `{g, deck, seat, dancers, spot, poofers, anims, lasers}`, the same shape as artcars.js. Careful: for the fish `makeLasers(4,…)` draws four numbers from the seeded `rnd` (`sp:R(.4,1.1)`), so the game must keep using its own `makeLasers`.
    Fix: new module `artcars0.js` with the artcars.js default-API pattern (`initArtCars0({mat, neon, makeLasers, mirrorMat, chromeMat})`) exporting `ART_CAR_TYPES_0 = [{type:'fish', name:'Disco Fish', build:()=>buildArtCar('fish')}, …]`; game.js imports it. Cards then get `"model": {"mod": "artcars0.js", "list": "ART_CAR_TYPES_0", "type": "fish"}`. The tail wag, shell rock, tentacle wiggle and mirror-ball spin live in game.js `updateArtCars()` (`a.k==='wag'` …), so the bible model stands still unless that small loop moves into an `update()` too.

46. **MED · `art-stadenco-bus` · built by stadenco.js `buildBus()` (line 90), not exported.** The module imports only three.js + BufferGeometryUtils, but `buildBus()` reads the module variable `X` (the game context): `X.mat`, `X.neon`, and `X.makeLasers` if present. It returns `{g, deck, seat, dancers, poofers, anims, lasers, update, length: 26, height}`.
    Fix: `export function buildBusModel(api){const k=X;X=Object.assign({mat:defaultMat,neon:defaultNeon},api);try{return buildBus();}finally{X=k;}}` with two default material makers like artcars.js has; add `stadenco.js` to `build.sh`; card `"model": {"mod": "stadenco.js", "fn": "buildBusModel", "args": []}`. `update()` calls `kickNow()`, which reads `X.audio` behind `X && X.audio`, so it runs without the game.

47. **MED · other builders, for the record.**
    | thing | builder | needs | verdict |
    |---|---|---|---|
    | UFO, Phoenix One | moon.js `buildSaucer()`, `buildRocket()` | nothing outside the module | export them (item 38) |
    | Airport plane | game.js `buildPlane()` (2830) | `M`, `G`, `mat`, `shadowAll` | easy to move next to the drop plane in props.js; until then the photo is fine |
    | Playa bike | game.js `buildBike(color)` | `BIKE` cache, `bikeShape`, `bikeRest` (uses fuse.js `FU.finish`), `pick`, `NEONS`, `rnd` | not worth extracting: photo |
    | The Man, the Temple | game.js `buildMan()`, `buildTemple()` | `M`, `G`, `neon`, `WOOD`; they also push obstacles and add to the scene | could move to a `landmarks.js` returning `{g, obs}`; photos work once item 43 is done |
    | Ranger truck, SWAT van, the 5 cars, grey trucks | `carModel()` | GLB files loaded by `loadAssets()` | photo only |
    | Crude Awakening | crude.js `buildRig()` | game context `X` | photo only (it is fine) |
    | Duck, Boneyard, Stone Circle, Piano, Sky Whale, Ferris wheel, coaster | bigcity.js / playa.js closures | `X`, `put3`, `move`, `merged` | photo only |

48. **LOW · `art-lobster-phone` has both `model` and `photo`.** The page shows only the model (`if (c.model) … else if (c.photo …)`) and `build.sh` skips the photo, so the photo spec is dead weight. Remove it.

---

## E. MODELS THAT RENDER BADLY (measured in the current `dist` page)

49. **Good news first.** The current page already keeps light out of the framing box (`solidBox()`: no sprites, points, lines, additive materials, or transparent ones under 35% opacity). I checked that this catches every large light part in these chapters, so none of them shrinks its model today:
    - artcars.js / artcars2.js `makeLasers()`: four hidden 90 m beams (`MeshBasicMaterial`, additive, opacity .55) returned as `lasers` on the Stilt Heron, Faces of the Playa, Pixel Quilt, the Score and Sticker Bomb Bus.
    - props.js `makeBeam()` cones (additive, opacity ≤ .3): Ranger drone light cone, Ranger helicopter searchlight, blimp `beam`, the tower's `searchHead` beam.
    - props.js Ranger helicopter rotor disc (`MeshBasicMaterial`, opacity .12, 9.6 m).
    - props.js `buildLaunchPad()`: the 9 m updraft column (`colM`, additive, opacity .55), five rings and the spark `Points`.
    - fortvehicles.js jets: the `flame` mesh (`mats().flame`, additive, hidden).
    - gunkit.js: the laser sight (`red`, additive, opacity .55, up to 4 m long), beam and ring effects, glass tanks (opacity .3).
    Warning for whoever touches it: the fallback `new THREE.Box3().setFromObject(o)` counts hidden objects too. If the page ever falls back to it, the five laser cars become 90 m wide and render as dots. Never use it for art cars; hide `r.lasers` first.

50. **HIGH · all 27 blasters · most are cut off at the edges of their card.** Seen in the captures: Splatter, POW!, Drowsy Hour, Bubble, Confetti, Kazoo, Bass Drop, Foam, Hammock, Phoenix Feather, Scream, Crane and Flare lose their grip, top or barrel; the rest are off-centre.
    Cause: the page centres the gun by moving `k.root` (`o = k.root; … o.position.y -= c.y`), but gunkit.js overwrites that every frame: line 394 `root.rotation.set(pose.pitch || 0, pose.yaw || 0, pose.roll || 0, 'YXZ');` and line 395 `root.position.y = idle ? Math.sin(t * 1.3 + seed % 7) * .03 : 0;`. The vertical centring is lost one frame after the model appears.
    Fix in index.html `build()`: wrap the gun, and frame it with the whole box:
    `if (s.gun) { const k = …buildGun3D(s.gun); o = new THREE.Group(); o.add(k.root); … }` and for guns call `solidBox` with `lo = 0` (the grip and scope are real parts, not outliers), plus 8% more distance.

51. **HIGH · the framing box throws away the outer 2% of points on every side (`const lo = xs.length > 400 ? .02 : 0`), and that cuts real parts off.** Cropped in the captures:
    | card | what is cut |
    |---|---|
    | art-pic-head | the top third and the base (real height 8.9, framed 4.9) |
    | art-vg-cafe | the café wall, the awning and the terrace edge |
    | art-vg-bust | the painted canvas behind the bust |
    | art-vg-wheat | the field and the sky screen |
    | art-vg-sunflowers | the yellow wall |
    | art-clock-plinth | half of the wooden block |
    | art-melting-clock, art-clock-tree | top and bottom |
    | art-floating-eye, art-bread-head | bottom |
    The box is also wrong for `fort-bomber-*` (tail fin: real height 9.9, boxed 5.4) and for the four helicopters (rotor tips), but there the slack from item 52 hides it today. Fix 52 without this and they will be cut too.
    Fix: use the full box of the kept meshes (`lo = 0`). Light is already excluded by material (item 49), so the percentile cut is no longer needed.

52. **MED · long, flat models are drawn small.** `fitW = Math.hypot(sz.x, sz.z)` is the diagonal of the footprint, and the camera then adds `*1.12 + fitW*.18`. For a cross-shaped plane the diagonal is far wider than anything the reader ever sees.
    Small in the captures: `fort-bomber-big-sprinkle`, `fort-bomber-rainbow-belle` (about a third of the card width), `air-drop-plane` (same), the six jets (about half), `art-monet-pond`, `art-ant-swarm`, `art-decor-rug`.
    Fix: use the real turning radius: `fitW = 2 * max over kept vertices of hypot(x - cx, z - cz)`, and tighten the padding to `*1.06 + fitW*.06`. For very flat things (`fitH < fitW * .15`) raise the camera (`el` .3 → .6) so a rug or an ant swarm is not seen edge-on.

53. **MED · one-sided art shows its black back for half of every turn.** `art-pic-guitar` and `art-pic-bull` were plain black shapes in the capture; `art-vg-bust`, `art-vg-sunflowers`, `art-vg-cafe`, `art-pic-weeping`, `art-monet-easel` and `art-decor-banner` are a painted front with a blank back or a thin edge.
    Fix: two optional model fields, `"yaw"` (start angle) and `"swing": true` (rock ±60° around it instead of a full turn). Set both on the eight cards above. The game places each masterpiece with its +Z side toward the Man and the page camera sits at +Z, so `"yaw": 0` should be the painted side; check each one by eye.

54. **LOW · `air-glider-phoenix`.** The body is small between two wide wings that flap; at some moments the wings are edge-on and the card looks nearly empty. Fix with item 52, or freeze the flap by not calling `update` for this card.

55. **LOW · `art-tent-yurt`.** A flat red panel sticks out of the side of the yurt in the model (the door leaf). Check `buildTent('yurt', rng, {})` with the default options the page passes; the game passes `tentSize(kind).opts` (`{R}`), the page passes `{}`.

56. **LOW · look differs slightly from the game for art cars.** The game hands the art car modules a glossy paint function (`initArtCars({neon, mat: paint, glowMap})`, game.js `loadMasters()`); the page uses the modules' default materials, so the bible cars are a little more matte. Not worth fixing unless someone notices.

---

## F. STRUCTURE

57. **MED · the same thing has cards in two or three chapters, with facts that already disagree** (pad count, Special Delivery pay).
    | thing | cards |
    |---|---|
    | Launch pads | `air-launch-pad` (rides), `art-launch-pad` (art), `place-launch-pads` (places) |
    | Searchlight tower | `ranger-search-tower`, `people-searchlights`, `place-search-towers` |
    | Ranger truck / drone / helicopter / blimp | rides and people, same model twice |
    | Porta-potty, costume rack, camp sign | art and places, same model twice |
    | The Man, the Temple, Crude Awakening, the Duck, the Boneyard, Sky Whale, Giant Piano, Stone Circle | art and places, same photo target twice |
    | Fort Confetti, bike park | rides and places |
    | Wraps | `car-wraps`, `blasting-wraps`, plus "The wrap bar" and "Wrap prices" elsewhere |
    Rule to adopt: one full card per thing, in the chapter where a reader would look first (vehicles → Rides, people and what chases you → People, places you go → Places, sculptures → Art). The other chapters get a one-line pointer. That needs one small page feature: a `"see": ["card-id"]` field rendered as links (the page has no cross-links today). Suggested homes: Ranger vehicles → Rides only; searchlight towers → People only; launch pads, porta-potty, costume rack → Places only; the eight big landmarks → Places only, with Art keeping pointer cards; wraps → one card in Blasters.

58. **MED · the Art chapter's "Big art and landmarks" is an arbitrary 8 of the 35 giant things.** The Fire Octopus, the Big Heart, the Sandcastle, the Mushroom Forest, the Toy Box, the Moon on the playa, the Great Pyramid, the Lighthouse, the Giant Chessboard, Thunder Lanes and the Jumbo Jet are every bit as much "giant art" and are only in Places.
    Fix: split the section in two: `"landmarks"` = the Man, the Temple, Crude Awakening + a pointer card "More giant things: see Places › Giant City"; `"playa-art"` = the eight neon kinds (with pictures, item 39).

59. **MED · Rides order and sections.** Suggested: Art cars (the how-to card first, the bus last) → Bikes → Cars → Into the sky (Phoenix's wings first, then drop plane, airport plane, gliders, launch pads) → Fairground and city rides (new, item 21) → Fort Confetti fleet (base card, 16 vehicles, the cannon) → Fort Confetti badges (the 4 badge cards as their own section: they are challenges, not vehicles) → Ranger vehicles (+ SWAT van, jetpacks) → The Greyscales' machines (new, item 23) → Space.

60. **LOW · Art › "The Dream" mixes 15 sculptures with 8 people.** Split into `"dali"` (sculptures and the quest) and `"surreal-walkers"` (the 8 walkers, with the count "26 walk the city, the 8 kinds in turn" in the section intro instead of hidden in one `dev` line).

61. **LOW · Blasters: split the 27 into two sections** so the difference is visible without reading every card: `"shop-blasters"` (10, sorted by price: Splatter free, Dot Repeater $200, Glitter $350, Bubble $400, Neon $600, Starry $750, POW! $900, Clock $1,100, Firework $1,400, Confetti $1,800) and `"story-blasters"` (17, in the order you win them: Thursday → Sunday → side stories). Today the first ten are in code order, not price order.

62. **LOW · after items 21 and 57**, cut the ride instructions out of `place-dust-rail`, `place-big-fair`, `place-big-harbor`, `place-big-coaster`, `place-big-swing`, `place-big-rocket`, `place-big-whale` down to one line each ("Rides: see Rides › Fairground and city rides").

63. **LOW · page weight (the owner asked why it loads slowly).** In these chapters: the same subject is photographed again and again for different cards (`g.MAN` for 8 cards, `g.TEMPLE` for 8, `g.parkPos` for 4, across the whole bible). A `"photo": {"ref": "art-the-man"}` that reuses another card's image would remove about 17 near-identical JPEGs from the packs. Turning the five photo art cars, the UFO and the rocket into models (items 38, 45, 46) removes seven more and they load on demand.

---

## Summary

1. Two real content errors: the Poppy Field masterpiece is not in the world (22 stand, not 23), and no blaster can overheat with the current code, so four blaster cards and the heat card describe something that never happens. Plus wrong counts: 103 bikes (not 35), 18 launch pads (not 9), Special Delivery pays $150 a crate.
2. Missing: the SWAT van, Ranger jetpacks, the Homeward Cannon, the baddies' machines, the old-city camp kit, and a whole section of city rides (Dust Rail, Ferris wheel, carousel, balloon, roller coaster, swings, drop tower). Card JSON for each is above.
3. Pictures: about 20 cards for visible things have none (5 cars, Phoenix One, 8 playa-art kinds, Ranger truck, and more); the Neon Snail photo does not show the snail, the Man has no head, three art car photos are tiny or against the sun. All trace back to five gaps in `tools/photos.js` (item 43).
4. 3D: most of the 27 blasters are cropped because gunkit resets the position the page uses for centring (item 50); the 2% trim cuts real parts off 10 sculptures (item 51); bombers, the drop plane and jets are drawn small because the footprint diagonal is used (item 52). Three small page fixes cover all of it.
5. Structure: about 20 things have cards in two or three chapters with facts that already disagree; adopt "one full card, pointers elsewhere" with a `see` field, add exact addresses for the 22 masterpieces (table in item 2), and reuse photos to cut page weight.
