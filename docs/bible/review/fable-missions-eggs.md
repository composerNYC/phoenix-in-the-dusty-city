# Fable review: missions.json + eggs.json (the secrets chapter)

Reviewer scope: `docs/bible/data/missions.json` (88 cards) and `docs/bible/data/eggs.json` (74 cards), checked against game.js QUESTS and the modules spliced into it (story.js, stadenco.js, friday.js, saturday.js, raid.js, sunday.js, sides.js), economy.js jobs, eggs.js, moon.js, trip.js, fort.js (Hangar 51), cinema.js, bigcity.js / playa.js chests, and STORY.md.

How it was checked:
- Every number, key, place and reward on the cards was compared with the code line that sets it. Clock addresses below were recomputed from the code's `clockPos(h, r)` values (minutes = fraction of the hour × 60).
- All 115 photos of these two chapters were looked at (contact sheets). 24 replacement photo targets were test-shot offscreen into a scratch folder with a copy of `tools/photos.js`; results are marked **tested OK**, **tested, needs change** or **not tested**. Nothing in the repo was changed except this file. The test shots and contact sheets are in the session scratchpad (`/private/tmp/claude-501/s/607631482944/scratchpad/fable-me/bible/img/photos/` and `/private/tmp/claude-501/s/607631482944/scratchpad/sheet/test-0.jpg`, `test-1.jpg`); they are temporary.

Severity: **HIGH** = missing or wrong · **MED** = unclear or picture · **LOW** = polish.

Verdict in one line: the facts on the mission cards are mostly right (order 1–63, rewards and blasters all match the code); the chapter fails on pictures (roughly 70 to 80 of the 115 photos show the wrong thing, an empty patch of playa, or the subject as a speck), on "exact location" (29 chests say "hidden somewhere"), on a handful of missing rewards/rules, and on structure (one 64-card list, an empty section, 30+ duplicate cards).

---

## 1. MISSING

**1. HIGH · new card · the 10 grey patches.** After mission 15 the Colour Compass opens a 10-patch paint hunt with its own prize. `friday.js:123 const HUNT_AT = [[2.7, 250], [3.6, 246], [4.9, 246], [6.7, 246], [7.8, 246], [8.6, 246], [9.4, 250], [10.6, 235], [1.0, 225], [11.4, 215]]`, `:129 X.addKarma(3, …)`, `:117 X.earn(15, 'colour restored')`, `:130 X.earn(300, 'every grey patch painted')`. The compass card only says "more grey patches appear". Add to the side-jobs section (or a new "Extras" section):
```json
{"id":"extra-grey-patches","name":"Paint the 10 grey patches","sub":"Opens after mission 15 · the Colour Compass","chips":["$15 each","+3 good vibes each","$300 for all 10"],"about":"Once Tinker turns your goggles into the Colour Compass, ten grey patches wait around the city. A grey pill on your screen points at the nearest one and says how far it is (\"Grey patch 85 m · 3/10 painted\"), and they show as grey dots on the map.","steps":["Finish mission 15 (Get the Colour Compass).","Follow the pointer on your screen, or look for grey dots on the map (M).","Shoot the patch with any blaster until its colours come back."],"where":"2:42 & 250 m · 3:36 & 246 m · 4:54 & 246 m · 6:42 & 246 m · 7:48 & 246 m · 8:36 & 246 m · 9:24 & 250 m · 10:36 & 235 m · 1:00 & 225 m · 11:24 & 215 m","reward":"$15 and +3 good vibes for each patch · +$300 when all 10 are painted (\"Colour is back!\")","status":"built","dev":"friday.js · HUNT_AT, buildHunts(), makePatch(), updateCompass()","photo":{"target":"(g.state.fri.compass=true,g.step(3),g.FR._test.hunts[3].pos)","size":8}}
```
(photo not tested.)

**2. HIGH · mission-match · the $100 goal prize is missing.** Every goal Phoenix scores pays `economy.js:596 else earn(100, 'Stone Cup goal prize')` (STORY.md S2 also lists "$100"). Set `chips` to `["+15 good vibes", "$100", "Stone Cup"]` and `reward` to: `+15 good vibes · $100 (every goal you score yourself pays the $100 Stone Cup goal prize) · Pebble: "Not bad, kid. Come back Saturday. Big money match."`

**3. HIGH · mission-final + boss-big-boulder · missing rule and money.** `saturday.js:195 if (!B || !B.on || !e.byPhoenix) return;` and `:196 'Oops, wrong goal! Yours is the one Big Boulder guards, at the blue light.'`. Add a step: `You have to score all 3 yourself, in the goal Big Boulder guards. A goal in the other net doesn't count.` Add to `reward`: `· each goal also pays the usual $100 goal prize`.

**4. HIGH · mission-bones · the dig money is missing.** `sides.js:263 X().earn(30 + n * 20, BNAME[n])`. Set `chips` to `["+30 good vibes", "$650 in all", "Hot and cold"]` and `reward` to: `Each treasure pays when you dig it up: $30, $50, $70, $90, $110 · then +30 good vibes and $300 for finding all five`.

**5. HIGH · mission-pancakes · the delivery money is missing.** `sides.js:275 X().earn(40, 'a pancake breakfast')`. Set `chips` to `["+30 good vibes", "$410 in all", "No flying"]`, `reward` to `$40 for each camp you feed · then +30 good vibes and $250`, and `where` to `Kitchen at 6:15 & 236 m · hungry camps at 5:24 & 225 m, 6:42 & 226 m, 7:42 & 215 m and 8:36 & 215 m` (`sides.js:141 const EAT = [[5.4, 225], [6.7, 226], [7.7, 215], [8.6, 215]]`).

**6. HIGH · new card · how missions work (rules that apply to every mission and are nowhere in the chapter).** Sources: `game.js:1363 code==='KeyT')skipHour()` + `:1371 'Too early? Press T to skip one hour.'`; `game.js:1367 MISSION_HOURS`; `game.js:1514` (alarm at 5 AM for the sunrise/dawn missions); `friday.js:535 X.ensureAmmo('splatter', 120)`; `friday.js:551 'Tinker's delivery drone drops off fresh paint for your Splatter Blaster.'`; `friday.js:154 X.earn(20, 'splashed a Greyscale')`; `friday.js:117 X.earn(15, 'colour restored')`; `friday.js:253` (duplicate blaster = refill + $200). Put it first in the chapter:
```json
{"id":"mission-how","name":"How missions work","sub":"Read this first","chips":["63 objectives","Blue light","T skips an hour"],"about":"The box in the corner of your screen always shows your next objective, and a tall blue light in the world marks where to go.","does":["Missions come one at a time. Finish one and the next appears.","Night missions (the Ember Ceremony, the burns, the Starry Night, the grey trucks, the lanterns, the dancing figures, the screaming tent) only work after 8 PM (night lasts until about 5 AM). Too early? Press T to skip one hour. T only works when your mission is waiting for a later time.","Sunrise missions: sleep in your tent and your alarm wakes you at 5 AM.","Every story mission from 15 on tops up your Splatter Blaster to 120 paint when it starts, and if you run almost dry in a fight Tinker's drone drops off 60 more.","During the story every Greyscale you splash pays $20 and every grey patch you paint pays $15.","Win a blaster you already own and you get a full refill and $200 instead."],"status":"built","dev":"game.js · QUESTS, updateQuest(), MISSION_HOURS, skipHour() · friday.js start(), winGun()"}
```

**7. HIGH · new card · free roam and the week summary.** `game.js:1584 {id:'free',title:'Explore the city',…}`, `:1595 const title=state.karma>=320?'Legend of the playa':state.karma>=150?'Welcome home, for real':'First-timer, no more'`. No card says what happens after objective 63 or what the summary titles mean. Add at the end of the story list:
```json
{"id":"mission-free-roam","name":"Free roam and your week summary","sub":"After objective 63","chips":["Free roam","3 titles"],"about":"When the last mission is done the objective box says \"Free roam\": the whole city is yours. Side jobs, secrets, chests and the Moon are all still there.","does":["Your week summary pops up twice: after the Temple burns (objective 14) and after the family photo (objective 63).","It counts your good vibes, gifts given, side jobs, shuttle fares, flame cannon blasts, distance, Ranger chats, Ranger jail, breakouts, tents explored, and whether you were at both burns.","Your title comes from your good vibes: under 150 is \"First-timer, no more\", 150 or more is \"Welcome home, for real\", 320 or more is \"Legend of the playa\"."],"status":"built","dev":"game.js · QUESTS id 'free', weekSummary(), MAIN_QUESTS"}
```

**8. HIGH · all 29 golden-chest-* cards · no exact location.** SCHEMA says "exact locations"; 25 of the 29 cards say only "Hidden somewhere in X. Look for the golden glow." The code has exact spots (`bigcity.js chest('square', at(p, -12, -10))` etc.; local +Z looks at the Man, so with your back to the place's middle and your face to the Man, +X is your left). Replace each card's `about` with the text below and each `where` with the chest's own address (the matching photo fix is item 81).

| card | new `about` (stand in the middle of the place and face the Man) | new `where` | code |
|---|---|---|---|
| golden-chest-square | 12 m to your right and 10 m behind you (the golden phoenix statue is the middle). | Phoenix Square · 5:58 & 868 m | `at(p, -12, -10)` |
| golden-chest-fair | 40 m ahead of you (toward the Man) and 30 m to your right. | Dust Devil Fair · 3:56 & 767 m | `at(p, -30, 40)` |
| golden-chest-market | 34 m to your right and 22 m behind you. | Midnight Market · 7:55 & 829 m | `at(p, -34, -22)` |
| golden-chest-alley | 44 m straight behind you: walk out of the far end of the tunnel of light arches. | Neon Alley · 3:00 & 1110 m | `at(p, 0, -44)` |
| golden-chest-row | 44 m straight behind you, on the far side of the giant mirror ball. | Velvet Row · 9:00 & 1110 m | `at(p, 0, -44)` |
| golden-chest-skate | 36 m to your right and 38 m behind you. | Skate Canyon · 4:56 & 1157 m | `at(p, -36, -38)` |
| golden-chest-bones | 34 m to your left, inside the row of giant ribs lying next to the dinosaur. | The Boneyard · 7:03 & 1120 m | `at(p, 34, -1)`, ribs at `put3(r, [], p, 34, -8)` |
| golden-chest-rocket | 20 m to your right and 22 m behind you. | Rocket Base · 2:27 & 880 m | `at(p, -20, -22)` |
| golden-chest-cove | 18 m to your left and 22 m behind you. | Pirate Cove · 9:32 & 880 m | `at(p, 18, -22)` |
| golden-chest-harbor | 50 m behind you and 8 m to your left. | Balloon Harbor · 6:01 & 1272 m | `at(p, 8, -50)` |
| golden-chest-canyon | 38 m to your right and 20 m ahead of you. | Bass Canyon · 3:26 & 1229 m | `at(p, -38, 20)` |
| golden-chest-lotus | 38 m to your left and 20 m ahead of you, beside the glowing flowers. | Lotus Garden · 8:34 & 1229 m | `at(p, 38, 20)` |
| golden-chest-pyramid | On the very top of the pyramid, 32 m up. Walk straight up a side. ("Somebody left something at the top.") | The Great Pyramid · 1:06 & 833 m · 32 m up | `at(p, 1.6, 1.6), PYR.h` |
| golden-chest-ufo | 26 m to your left and 12 m ahead of you, outside the rings on the ground under the saucer. | The Landing Site · 12:19 & 778 m | `at(p, 26, 12)` |
| golden-chest-henge | Inside the ring, 5 m from the exact middle on the Man's side. | The Stone Circle · 11:36 & 1115 m | `at(p, 0, 4.6)` |
| golden-chest-light | Right at the foot of the tower: 7 m to your right and 5 m behind you. | The Lighthouse · 11:59 & 1295 m | `at(p, -7, -5)` |
| golden-chest-duck | 13 m straight behind the Duck, by its tail. | The Duck · 12:45 & 1163 m | `at(p, 0, -13)` |
| golden-chest-maze | In the exact middle of the maze, under the tall pole with the yellow light. Flying over is cheating, but nobody is checking. | The Dust Maze · 10:24 & 1130 m | `at(p, 0, 0)` |
| golden-chest-chess | On the board itself: one square to the left of the middle. | The Giant Chessboard · 1:37 & 1127 m | `at(p, C, C * .5)`, `C = 5.6` |
| golden-chest-oasis | 15 m straight behind you. | The Oasis · 12:06 & 590 m | `playa.js at(p, 0, -15)` |
| golden-chest-octo | 24 m straight behind the octopus. | The Fire Octopus · 11:40 & 606 m | `at(p, 0, -24)` |
| golden-chest-castle | 4 m from the middle of the castle, toward the Man. | The Sandcastle · 10:54 & 546 m | `at(p, 0, 4)` |
| golden-chest-mush | 34 m behind you and 7 m to your right. | Mushroom Forest · 12:55 & 614 m | `at(p, -7, -34)` |
| golden-chest-toys | 33 m to your left and 14 m behind you. | The Toy Box · 1:29 & 575 m | `at(p, 33, -14)` |
| golden-chest-town | 31 m to your right and 33 m behind you. | Tumbleweed Town · 10:03 & 474 m | `at(p, -31, -33)` |
| golden-chest-moon | 8 m behind the middle of the Moon ball. | The Moon (on the playa) · 11:23 & 418 m | `at(p, 0, -8)` |
| golden-chest-piano | 16 m straight behind the piano. | The Giant Piano · 12:04 & 466 m | `at(p, 0, -16)` |
| golden-chest-jet | 34 m behind you and 14 m to your right. | The Jumbo Jet · 1:05 & 484 m | `at(p, -14, -34)` |
| golden-chest-whale | 6 m behind the whale. | The Sky Whale · 1:44 & 476 m | `at(p, 0, -6)` |

The metres and addresses are computed from the code. The few landmark words kept above (the tunnel of arches, the mirror ball, the ribs, the Duck's tail, the maze pole, the rings under the saucer, the lotus flowers) were checked against the builder code in bigcity.js; nothing else about the surroundings is claimed. "Behind you" always means away from the Man.

**9. HIGH · secret-hangar, hangar-51, golden-duck-5 · the address given is the fort's centre, not the thing.** `fort.js:471 hangar51Pos = () => local(150, -86, 0)`, `:473 towerRoof = () => local(250, 96, 24.5)` (fort frame at `clockPos(7.2, 1500)`). Hangar 51's door is 173 m from the fort's centre. Set `where` on both hangar cards to `Fort Confetti · the door is at 7:23 & 1,593 m (from the middle of the fort, facing the Man: 150 m to your left and 86 m behind you)`; set golden-duck-5 `where` to `On the roof of the air traffic control tower, 24.5 m up · 7:32 & 1,426 m (from the middle of Fort Confetti, facing the Man: 250 m to your left and 96 m ahead)`.

**10. HIGH · all-knowing-owl · wrong address.** `eggs.js:193 const p = at(CINF, 12, -44)` with `CINF = frameAt(7.125, 141)` puts the booth at 7:15 & 185 m, 46 m from the "7:07 & 141 m" on the card (that is the middle of the seats). Set `where` to `By the Picture Palace marquee (the entrance, on the side away from the Man) · 7:15 & 185 m · it has its own owl pin on the map`. Same precision fix: secret-seat and golden-duck-4 `where` → `front row, middle seat · about 7:07 & 123 m`; golden-duck-11 → `on top of the big screen's frame, about 13 m up · about 7:07 & 105 m`.

**11. HIGH · golden-duck-1 · needs an in-game check.** The duck is fixed at `eggs.js:65 V(-236, .02, 280)` (7:20 & 366 m). Your home tent is now the Tent Mansion (`game.js:993 let HOME_TENT=null; // the mansion's room (mansion.js)`), built at `mansion.js:150 clockPos(7.43, 365)` with half-width `HW = 15`. The duck works out 17.7 m sideways from the mansion's middle, so it may now sit just outside the mansion's side wall instead of "inside your own tent", and the current photo (a close-up of the mansion wall) does not show it. Walk there in the game; then either correct the card (`where`: `Beside the Tent Mansion at camp · 7:20 & 366 m`) or tell Chase the duck needs moving into the mansion (the riddle says "Look inside your own tent").

**12. MED · mission-rex + boss-ranger-rex · the route is missing.** `sides.js:122 const ROUTE = [[8, 210], [9.6, 215], [11.4, 235], [.9, 225], [2.8, 215], [4.3, 225]]`, home `at(6, 130)`, Rex runs at `sp = 12.5` m/s. Add step: `6 checkpoints and back to the start, clockwise round the city: 8:00 & 210 m → 9:36 & 215 m → 11:24 & 235 m → 12:54 & 225 m → 2:48 & 215 m → 4:18 & 225 m → back to 6:00 & 130 m. A green gate shows the next one.` Add chip `7 gates`. Add to boss card `does`: `Rex runs at 12.5 m/s (a bike at full pedal is faster, wings are much faster).`

**13. MED · mission-figures · the eight spots are missing.** `sides.js:32 FIG`. Set `where` to: `1: 4:42 & 205 m · 2: 5:36 & 225 m · 3: 6:36 & 228 m · 4: 7:36 & 205 m · 5: 8:36 & 222 m · 6: 9:36 & 205 m · 7: 10:24 & 170 m · 8: 11:12 & 120 m`. Add step: `Walk within 7 m of a figure to say hello. The next one only appears after that.` (`sides.js:45 d2(q.pos, X().focusPos()) < 7`). Replace "After a while the blue light comes on" with "After 40 seconds the blue light comes on" (`s.wait > 40`).

**14. MED · mission-photo · where each friend is.** `sides.js:208 FAM`, `:210 s.gp = at(6, 250, 2); s.spot = V(0, 0, 46)`. Replace step 1 with six lines: `Tinker: at his range next to camp (7:15 & 380 m).` `Juniper: at camp.` `Pebble: outside the Stone Stadium.` `Moonbeam: 9:00 & 251 m.` `Captain Mesa: the Ranger outpost.` `Grayson: Center Camp, 6:00 & 250 m.` and step 2 with `Go to the golden circle 46 m from the Man on the 6:00 side and press E: "Say cheese!"`. Set `where` to `The golden circle, 6:00 & 46 m`.

**15. MED · mission-boxes · missing the numbers and who is hiding.** `sides.js:173` (14 boxes), `:178 WHO`. Set `about` to `Five of your old enemies are hiding in 14 giggling cardboard boxes: Dame Dustmop, Miss Denied, Mr. Approved, Captain Drab and Mr. Mute. Rules: Form 7-C.` Change step 3 to `Lift three empty boxes and everybody hides again (the ones you already found stay found).`

**16. MED · mission-dance · missing the pad colours and lengths.** `sides.js:157 PADS … 'pink' … 'blue' … 'yellow' … 'green', LENS = [3, 4, 5, 6]`. Set step 4 to `4 dances: 3 steps, then 4, 5 and 6. The pads are pink, blue, yellow and green.`

**17. MED · mission-parade · arch list.** `sides.js:185 PAR`. Set `where` to `7 arches along the 6:00 side: 5:00 & 205 m → 5:21 → 5:42 → 6:03 → 6:24 → 6:45 → 7:06 & 206 m`.

**18. MED · side-job cards · missing timers, fail rules and consolation pay.**
- job-moop: add chip `2:50 timer`; add to `steps`: `You have 2 minutes 50 seconds. The trash is on the open playa between the Man and the Temple.`; add to `reward`: `· run out of time and you still get +2 good vibes and $8 for each piece you picked up` (`game.js:1930 J.timer=170`, `:2013 endJob(false,…,J.got*2)`, `economy.js:590 earn(karma * 4, …)`).
- job-race: add to `reward`: `· run out of time: +2 good vibes and $8 for each gate you passed` (`game.js:2018 endJob(false,…,J.k*2)`). The crew says "ninety seconds" but the clock is 95 (`J.timer=95`); the card's 95 is right.
- job-lamp: set chips to `["+30 good vibes", "$120", "5 PM to 8:15 PM", "Once a night"]`; add to `steps`: `Finish before 8:36 PM, or the Lamplighters finish without you (you still get +5 good vibes and $20).` (`game.js:1838 hours:[16.9,20.3]`, `:2009 if(h>20.6)endJob(false,…,5)`, `:1996 state.lampDay`).
- job-ice: add to `steps`: `The camp is 130 to 330 m away. Touch down within 10 m of it. If the ice melts you get nothing, but the Depot always has more.` (`game.js:1921`, `:2004`).
- job-rescue: add to `steps`: `Press E next to them so they follow you. If the storm clears before you find them, they walk home and the job ends.` and `where`: `Starts on its own in a dust storm, 70 to 130 m from you` (`game.js:1938`, `:2032`).
- job-courier: add to `steps`: `Land (or fly lower than 25 m) within 12 m of the camp.` and to `about`: `The farther the camp, the more seconds you get (about 1 second for every 13 m, plus 15).` (`economy.js:522`, `:526`).
- job-janitor, job-devils, job-gallery, job-mural, job-photo, job-cup: complete.

**19. MED · secret-words · the five magic words deserve their own pictures.** Each word plays a different show and eggs.js exposes all of them for a screenshot (`_dbg.duckRain, ufoCrossing, fireBird, disco`). Either add five small cards (ids `magic-word-disco`, `-quack`, `-moo`, `-phoenix`, `-dad`) or, at least, give secret-words a night photo of the duck rain: `{"target":"(g.EG._dbg.duckRain(),g.MAN)","size":70,"time":22}` (not tested). The PHOENIX word (a giant fire bird crossing the sky) is the one a Phoenix-named reader will look for first.

**20. LOW · secret-biscuit-nose · what he cannot smell.** `eggs.js:733 hintPts = SECRETS.filter(s => s.where && !s.noHint && s.id !== 'ducks')`, `:734 if (!d.bus)`, `story.js:81 d.hintCd = t + 45`. Add: `He can't smell three things: Limbo, Big Head Mode and the duck on DJ Stadenco's bus. After he barks he waits 45 seconds before telling you again.`

**21. LOW · secret cards · the phone's numbers.** The Secrets tab numbers them #1–#18 (`eggs.js:711 #${i + 1}`). Add the number to each `sub` ("Secret #5 · Owl's riddle: …") so the bible and the phone match. Order in the file already matches `SECRETS`.

---

## 2. WRONG

**22. HIGH · job-shuttle · the "smooth ride" rule is wrong.** Card: "Keep it near 5 mph: a smooth ride pays more." Code: `game.js:2048 if(state.wanted>=1)J.rough=true;` and `:2053 addKarma(J.rough?12:17,…);EC.earn(J.rough?40:60,…)`. A fare is rough only if you have a wanted star while the passenger is on board (driving an art car faster than about 5 mph is speeding and earns one: `game.js:4385 mphShown>5.6 … speeding=true`, so the old sentence is half right but hides the real rule). Pick-up and drop-off need you nearly stopped: `:2040 d2(c.pos,J.pick)<11&&mph<3`, `:2050 d2(c.pos,J.dest.pos)<20&&mph<3`; leaving the car ends the shift: `:2036 'Get back on the art car within 15 seconds or the shuttle run ends.'` Replace `steps` with:
`["Drive an art car and press J (or start it from your phone).", "Drive to the waving burner and slow right down (under 3 mph) within 11 m to pick them up.", "Take them where they ask and slow right down within 20 m to let them off.", "Do 3 fares. If you get off the car, get back on within 15 seconds or the shift ends."]` and `reward` with: `Each fare: $60 and +17 good vibes for a smooth ride, $40 and +12 if you got a wanted star with the passenger on board · shift done: +20 good vibes and $80`.

**23. HIGH · mission-twins, boss-clipboard-twins · wrong place.** `saturday.js:203 mid = K.free(X().clockPos(5.55, 226), 9)`: the fight is at 5:33 & 226 m, about 36 m toward the Man from the Ice Depot (`game.js:1837 ice … clockPos(5.72,262)` = 5:43 & 262 m). Set `where` on both cards to `In front of the frozen Ice Depot · 5:33 & 226 m` and step 1 to `Go to the blue light in front of the Ice Depot.`

**24. HIGH · mission-getaway · the reward line misreads the condition.** `story.js:344 if (!S().caught) { X.addKarma(20, …); X.earn(150, …) }`: both prizes are lost if a Ranger catches you, not just the $150. Set `chips` to `["+20 good vibes", "$150", "2 stars", "Only if never caught"]` and `reward` to `If the Rangers never catch you: +20 good vibes and $150 ("You got away!"). If they catch you, Captain Mesa lets you go with a warning and there is no prize. Either way Juniper calls: "Tomorrow we follow the grey dust."`

**25. MED · missions.json bosses intro · wrong claim.** "Beaten bosses come back as friends (in the final battle, hide and seek and the family photo)". The family photo is Tinker, Juniper, Pebble, Moonbeam, Captain Mesa and Grayson (`sides.js:208 FAM`); the only villain in it is Grayson. Replace the sentence with: `Beaten bosses come back as friends: they all turn up for the final battle, five of them play hide and seek (objective 60), Mr. Mute teaches you a dance (objective 59), and Grayson, the Beige Baron himself, stands next to you in the family photo.`

**26. MED · mission-dawn · the time is too vague.** `saturday.js:15 DAWN = [5.2, 7.5]`. "about 5:30 AM" + chip "Dawn only" → set chip to `5:12 to 7:30 AM` and step 1 to `Be at the Sunrise Bus between 5:12 and 7:30 in the morning. Captain Mesa is only there then. (Sleep in your tent: the alarm wakes you at 5.)`

**27. MED · mission-raid · guard count reads wrong.** `raid.js:204 guards(5, 24)` then `:93 s.second = true; guards(5, 21)`. "Splash the guards (5, then 10)" reads as 15. Set to `Splash the 5 guards, then the 5 more who run out (10 in all).`

**28. MED · clock addresses · two different rounding rules in one book.** eggs.json gives exact minutes (2:24, 9:36, 7:11); missions.json rounds to the nearest 5 (and sometimes a different way than the game's own text). Pick exact minutes everywhere. Corrections for missions.json, all from `clockPos` values:

| card | says | code value | exact |
|---|---|---|---|
| mission-trucks, mission-raid | 11:20 & 610 m | `clockPos(11.3, 610)` | 11:18 & 610 m |
| mission-getaway | 6:55 & 70 m | `[6.9, 6.96]` | 6:54 and 6:58 & 70 m |
| mission-jar | 8:55 / 2:25 / 5:10 | `8.9, 2.4, 5.2` | disco ball 8:54 & 236 m · megaphone 2:24 & 170 m · brass horn 5:12 & 228 m |
| mission-proof | 4:10 | `4.15` | 4:09 & 232 m |
| mission-whiteout | 6:55 / 7:45 / 7:20 | `6.95, 7.75, 7.3` | Marigold 6:57 & 330 m · Fitz 7:45 & 345 m · Bo 7:18 & 445 m |
| mission-mute, boss-mr-mute | 2:10 | `2.15` | 2:09 & 236 m |
| mission-funk | 9:50 | `9.85` | 9:51 & 236 m |
| mission-sunrise | 12:40 | `12.7` | 12:42 & 430 m |
| mission-derby, job-race | 4:35 | `4.62` | 4:37 & 198 m |
| mission-twins, job-ice | 5:45 | `5.72` | 5:43 & 262 m |
| mission-dots | 2:35 / 9:20 / 5:10 | `2.6, 9.3, 5.2` | 2:36 & 170 m · 9:18 & 175 m · 5:12 & 170 m |
| mission-figures | 4:40 … 11:10 | `4.7 … 11.2` | see item 13 |
| mission-greatwave | 11:05 | `11.068` | 11:04 & 512 m |
| mission-scream | 8:05 | `8.1` | 8:06 & 205 m |
| mission-cranes | 9:55 | `9.9` | 9:54 & 150 m |
| mission-bones | 6:25 / 8:25 / 7:35 | `6.4, 8.4, 7.6` | 7:00 & 300 m · 6:24 & 215 m · 8:24 & 200 m · 7:36 & 140 m · 5:30 & 150 m |
| mission-boxes | 5:25 | `5.4` | 5:24 & 180 m |
| mission-balloons | 3:55 | `3.9` | 3:54 & 165 m |
| mission-parade | 7:05 | `7.1` | 7:06 & 206 m |
| job-lamp | 6:10 | `6.14` | 6:08 & 248 m |
| job-gallery | 8:05 | `8.1` | 8:06 & 256 m |
| job-courier | 6:35 | `6.55` | 6:33 & 258 m |
| job-devils | 2:25 | `2.4` | 2:24 & 252 m |
| job-janitor | 9:35 | `9.6` | 9:36 & 252 m |

(Mission props are nudged a metre or two to free ground by `K.free()`, so these are the planned spots.)

**29. LOW · secret-lemon · address.** Card "4:18 & 300 m"; eggs.js default `OUTPOST = V(239, 0, 186)` is 4:16 & 303 m and is replaced at start by `RG.outpostSpot`. Use the same address the places chapter uses for the Ranger outpost so the two cards agree.

**30. LOW · secret-moonlight · ordering of steps.** The check is one line (`eggs.js:618 v.kind === 'bike' && v.turbo && dark() && Math.hypot(v.pos.x, v.pos.z) < 12`): put "Wait until after dark" first, then "Get on any bike", "Ride to the foot of the Man", "Press Space to light the rockets while you are within 12 m of the middle". Any bike works, not a special "rocket bike": change chip `Rocket bike` to `Any bike + Space`.

---

## 3. UNCLEAR (rewritten text)

**31. MED · every `sub` on missions 1–63 · code words a kid cannot read.** "S9", "S19 (twist)", "not in STORY.md (added 12-16)", "from the first version of the game", "ally 3" are bookkeeping for Chase. Move the S-number to the end of `dev` (e.g. `"dev": "friday.js · M.compass · STORY.md S9"`) and write `sub` as day + who: `"Friday · Tinker"`. Specific replacements: mission-bus `sub` → `Thursday · DJ Stadenco`; missions 9–14 `sub` → `Friday`, `Friday`, `Friday`, `Saturday dawn`, `Saturday night`, `Sunday night`; mission-jar → `Friday · Tinker · a twist!`; mission-bet → `Saturday · Pebble · a twist!`; mission-lanterns/derby/guardians/moonbeam/funk → `Saturday · new friends for the raid (1 of 5)` … `(5 of 5)`; missions 50–63 → `After the story · <who>`.

**32. MED · the day labels jump Thursday → Sunday → Friday.** Objectives 9–14 are tagged Friday, Saturday, Sunday (you watch both burns), then objective 15 says "Friday" again. That is how the code is (`friday.js:4` "after the Temple, so a finished save carries on"), but a reader thinks it is a mistake. Add this to the main-story intro: `The game has two layers. Objectives 1 to 14 are your first week: you arrive, the Ember is stolen, and you still see the Man and the Temple burn (lit with a plain match). Objectives 15 to 49 are the big story, "Follow the grey": the days count Friday, Saturday, Sunday again while you chase the real Ember. Objectives 50 to 63 are silly extras for after the ending.` See item 111 for the matching split into sections.

**33. MED · "Good vibes", "wanted stars", "blue light", "Greyscales", "the Esplanade", "the Dome" are used before they are explained.** Add one glossary line to the chapter intro: `Words you'll see: good vibes = the game's karma points · stars = how hard the Rangers are looking for you · the blue light = the tall beam that marks where your mission wants you · Greyscales = the Baron's helpers in grey suits · the Esplanade = the street on the inside edge of the city, facing the Man · clock addresses like "7:15 & 380 m" = which way from the Man (like a clock face, 12:00 is the Temple side) and how many metres out.`

**34. MED · mission-stadium · steps skip the start.** Replace `steps` with: `["You start in the Phoenix Air plane. Fly toward the blue light that shines up from the Stone Stadium.", "When you are above the stadium, press Space to jump out.", "Steer toward the blue light and land on the grass.", "Missed? No problem: walk to the stadium and go in through a corner gate."]`

**35. MED · mission-match · missing "where to go".** After the bus party you are at the Man. New step 1: `Go back into the Stone Stadium (the blue light follows the ball).`

**36. MED · mission-camp · no address.** Set `where` to `Camp Lost Unicorn (look for the rainbow arch)` plus the same clock address the Places chapter gives for the camp, and add the note `You only need to get within 16 m.` (`game.js:1564 d2(focusPos(),CAMP)<16`).

**37. MED · mission-gifts · "first rumour" chip and no "where".** Chip → `A clue`. Add `where`: `Anywhere in the city: gift boxes glow on the ground, and people who want one have a pink bubble over their head.`

**38. MED · mission-gallery, mission-job, mission-rumour · no "where".** Add `where`: gallery → `Any 4 of the masterpieces (see Art → Masterpieces). The blue light shows the nearest one you haven't looked at yet.`; job and rumour → `Any job giver with an orange light over their head (see Side jobs for where each one stands).` mission-rumour step → `Finish one more side job (any job, old or new). The person you helped tells you the rumour.`

**39. MED · mission-artcar, mission-sign · "5 mph".** Add the reason: `Art cars may only crawl: go faster than 5 mph and the Rangers get interested.` mission-sign `where` currently "Next to the Temple, 12:00 & 160 m" is right (`clockPos(12, 160)`); add `(30 m on the Man's side of the Temple)`. Add step: `The sign only counts after you have rolled up in an art car (within 60 m of the Temple).` (`friday.js:493`).

**40. MED · mission-man, mission-temple · "It waits for you" is muddled.** New `about` (man): `The big burn. It will not start without you: come within 120 m of the Man any time after 8 PM while this is your mission, the crowd gathers, and half an hour later he burns.` Temple: same with `110 m` (`game.js:1606–1607`).

**41. MED · mission-contact · "Paint the 3 grey patches back".** → `Shoot the 3 grey patches on the ground until their colour comes back.` Add `where`: `Center Camp · patches at 5:52 & 246 m, 6:00 & 238 m and 6:10 & 238 m`.

**42. MED · mission-faces · where the pieces are.** `friday.js:449 [[-.28, 60], [.2, 95], [-.12, 150], [.3, 10], [.02, -60]]` (angle off the Second Opinion's direction, metres farther out). Add step: `The pieces float 10 to 150 m around the Second Opinion, four of them farther from the Man than the Head and one 60 m closer. Two are guarded by a Greyscale.`

**43. MED · mission-stars · missing what the lookouts do.** Add: `The 7 stars hang in a ring around the painting. The two lookouts walk round it the whole time with a 13 m flashlight beam.` (`friday.js:462`, `makeCone(13, .42)`).

**44. MED · mission-lobster · "The dream piece" is not a place.** `where` → `The Oracle Radio, out past the Temple (use the address from the Art chapter's Oracle Radio card)`. Add: `Already collected the 7 clocks before this mission? Then just go back to the phone.` (`friday.js:472`).

**45. MED · mission-mute, boss-mr-mute · two rules a player trips on.** Add: `You must be on foot: hop off your bike or car (E).` and `The Rangers can't arrest you during this fight: it is so quiet their radios are dead.` (`friday.js:387`, `:395`).

**46. MED · mission-dustmop, boss-dame-dustmop · missing numbers.** Add: `She drives up and down the Esplanade. Get within 24 m before you press F. Four good flame blasts burn all the foam. You then have 16 seconds to paint her before the foam grows back.` (`saturday.js:106 d < 24 … D.shield -= .25`, `:109 D.t > 16`). Also: `Not every art car has flame cannons: the blue light picks one that does.` (`flamer()`).

**47. MED · mission-proof · "look at them and press E (or K)".** Rewrite steps 2–3: `Stand about 30 m away on foot, turn so they are in the middle of your screen, and press E (K also works). Don't splash them first: "Not yet! Take their picture first."` `Then go to the Stone Stadium. The Beige Baron stands next to Pebble outside. Stay more than 12 m away or he blows dust and vanishes; if he does, back off past 28 m and he comes back.` (`saturday.js:313`).

**48. MED · mission-lanterns · when the Greyscales act.** Add: `Three Greyscales walk from lantern to lantern and blow each one out after standing at it for about 3 seconds. Splash them first, then light everything.` (`saturday.js:260`, `e.blow > 2.6`).

**49. MED · mission-guardians · "stay in the green circle".** Keep the card's address and add the step: `The 6 piles show as grey dots on your map.` (`raid.js:179 S().dots`).

**50. MED · mission-drab, mission-anchor2, mission-lightman, mission-greatgrey · flying steps assume you know how.** Add one first step to each: `Press V to open your wings (all the flying keys are in How to play → Flying).` and keep the Shift hint where the card already has it.

**51. MED · mission-anchor2 · no place.** `sunday.js:50 clockPos(10.9, 330)`: set `where` to `Above 10:54 & 330 m: 7 rings climb from 18 m to 96 m up, the anchor is at 118 m`.

**52. MED · mission-golem · "Go to the blue light".** `where` is fine; add to steps: `His cracks glow one at a time in this order: chest, right arm, left arm, right knee, left knee.` (already on the boss card; the mission card should not make you look elsewhere).

**53. MED · mission-gift · step 2 "Take one idea".** → `Talk to all three if you like. When you hear the idea you want, choose "Take the kazoo / football / bike bell". You can only carry one.` Add: `Kazoo = a yellow sleeve, football = a green leg, bike bell = a purple sleeve.`

**54. MED · mission-ashes · "Come to the Temple after dark".** → `After 8 PM go to the golden circle by the Temple wall (on the Man's side) and press E.` (`sunday.js:201 s.wall = V(T.x * .87, 0, T.z * .87)`).

**55. MED · mission-cranes · where they fly.** Add: `The cranes circle 10 to 35 m up, within about 65 m of 9:54 & 150 m. White dots on the map show them.` (`sides.js:94`).

**56. MED · mission-pancakes · the wobble rule.** Replace step 3 with: `Walk. Running, rolling (Z), jumping for long or flying drops the stack, and you start again from the kitchen. A bike is fine if you don't hold Shift.` (`sides.js:149–150`).

**57. MED · eggs.json · "once per week".** On moon-trip, all chests and golden-chest-all: "week" means one save game. Replace `once per week` with `once per game (start a new game and it is back)` — or, if the owner prefers the word week, add to the section intro: `"Once a week" means once in each new game: every game is one festival week.` (`moon.js:589 st.cash = 1` in `state.stats`, `bigcity.js:622 X.state.stats.chests`).

**58. MED · secret-dance · "more than about 9 m up, right in the middle".** → `Run up one of the ramps to the top of the Man's base and stand under his feet.` (`eggs.js:597 P.pos.y > 8.8 && Math.hypot(P.pos.x, P.pos.z) < 7.4`). Keep the numbers in `dev`.

**59. MED · secret-limbo · "30 m/s".** → `Fly as fast as you can (hold Shift) and stay lower than a house (under 8 m) as you cross under the Dust Rail track.` Keep `8 m` and `30 m/s` in `dev`. Add to `where`: `The Dust Rail is the train track that runs in a ring 962 m from the Man.`

**60. MED · secret-front · no way to know when.** Add: `A sign next to the rig counts down to the next eruption. It erupts every 5 minutes of play.` (`crude.js:20 EVERY = 300`).

**61. LOW · secret-cloud / big-cloud-couch · "800 m".** Add the how: `Press V and keep climbing straight up over the Temple. It takes a while.` The two cards (see item 116) should become one.

---

## 4. PICTURES

General findings first, because they explain most of the bad photos.

**62. HIGH · tool · small things can never fill the frame.** `tools/photos.js`: `const R0=Math.max(10,Math.min(s*.6,90))` puts a 10 m floor on the framing radius, so a 1 m chest, a 0.6 m duck or a 3 m booth is always shot as part of a 20 m+ scene. This is the owner's "some models are super small". Change to `Math.max(2.5,Math.min(s*.6,90))`. **Tested OK** with that one change: chest at size 5, owl booth at size 4, purple tent at size 5, mushroom patch at size 7, Golden Phoenix statue at size 4 all fill the picture.

**63. HIGH · tool · Phoenix's head pokes into close-ups.** The tool parks the player under the camera and tries `__game.player.visible=false`, but `player` is not a three.js object (the mesh is `player.g`), so nothing is hidden. In close shots Phoenix's crest is at the bottom of the picture (seen in 4 of my test shots). Hide `g.player.g` inside the render hook (`if(g.player&&g.player.g)g.player.g.visible=false;`) or park the player 30 m behind the camera.

**64. HIGH · tool · every photo is taken at 16:54 looking toward the low sun.** `g.state.time=${j.time || 16.9}`: long shadows, purple haze, and about 15 shots stare into the sunset glare (job-bike, job-gallery, job-janitor, mission-funk, mission-moonbeam, mission-scream, golden-chest-cove, -lotus, -market, -row, -town …). Use `13` as the default (bright, short shadows) and give night-only things `"time": 22` so they glow (lanterns, Starry Night, figures, screaming tent, Sky Scribe, Lotus Garden, clubs).

**65. HIGH · tool · mission things do not exist unless the mission is running.** Bosses, the Beige Dome, the wave, the trucks, the screaming tent, the boxes, the statue, the crown are only built by the mission's `setup()` or by a flag. A photo target may be a comma expression, and `window.__game` already exposes what is needed (`QUESTS`, `step()`, `FR._test`, `EG._dbg`, `FT`, `BC._test`). Pattern, **tested OK**: `"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='devilking'),g.step(3),g.FR._test.S.king.pos)"`. Rules learned from the test run: (a) shoot mission-state cards in a separate pass after the normal ones, because switching quests leaves Greyscales and storms behind; (b) moving subjects (Dame Dustmop, the trucks) drive out of the frame during the tool's 5.7 s wait, so stop them in the expression or shorten the wait; (c) the mission's blue light stands on the subject, so use size 10 or more or the camera ends up inside the beam; (d) the Great Grey test shot at the Temple framed a box 804 m tall, most likely because the Cloud Couch hangs 800 m straight above the Temple and got pulled into the frame: make `__frame` ignore meshes whose centre is more than 150 m above the ground.

Card by card. "Now" = what the current photo shows.

| # | sev | card(s) | now | fix | tested |
|---|---|---|---|---|---|
| 66 | HIGH | mission-stadium, mission-match | stadium from far away, the pitch is a green sliver ("the soccer field is not even showing") | pitch-level shot: `{"target":"g.stadWorld(30,0)","size":30}`; for mission-stadium use the whole bowl from above: `{"target":"g.STADIUM.pos","size":45}` | size 45 **OK** (pitch visible); the pitch-level framing **OK** via the Final (next row) |
| 67 | HIGH | mission-final, boss-big-boulder | same far shot, no keeper | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='final'),g.step(3),g.FR._test.S.cup.pos)","size":30}` | **OK**: grass, goal, stands and the THE STONE CUP scoreboard fill the frame |
| 68 | HIGH | mission-twins, boss-clipboard-twins, job-ice | empty playa with the edge of a canopy; no twins, no Ice Depot | job-ice: `{"target":"g.GIVERS.ice.pos","size":5}` (**OK**, shows the Ice Depot person). Twins: `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='twins'),g.step(3),g.FR._test.S.twins.mid)","size":22}` | twins at size 14 **failed** (a parked art car filled the frame); retry at 22 and check |
| 69 | HIGH | mission-devilking, boss-dust-devil-king | the Moon sculpture and the octopus; no King | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='devilking'),g.step(3),g.FR._test.S.king.pos)","size":25}` | **OK**: whirlwind with crown, little people for scale |
| 70 | HIGH | mission-greatwave | the Sandcastle (the wave only exists in the mission) | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='greatwave'),g.step(3),g.FR._test.S.wave.pos)","size":20}` | **OK**: the blue wave with foam |
| 71 | HIGH | mission-scream | a purple tent that is not the screaming tent | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='scream'),g.step(3),g.FR._test.S.sp)","size":10,"time":21}` | **OK**: orange and blue tent with the AAAAAAH! sign |
| 72 | HIGH | mission-trucks, mission-raid | empty playa (the Dome is hidden until `fri.dome`) | Dome: `{"target":"(g.state.fri.dome=true,g.step(3),g.FR._test.dome.pos)","size":45}`. Trucks: `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='trucks'),g.step(3),g.FR._test.S.trucks.list[1].pos)","size":25,"time":21}` | Dome **OK**; trucks not tested |
| 73 | HIGH | mission-mech, boss-snuffer-mech | none | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='mech'),g.step(3),g.FR._test.S.mech.pos)","size":18}` | **OK**: walker in front of the Dome (try size 12 for a closer mech) |
| 74 | HIGH | mission-drab, boss-captain-drab | none | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='drab'),g.step(3),g.FR._test.S.blimp.pos)","size":40}` | **OK**: beige QUIET PLEASE blimp and a hoop |
| 75 | HIGH | mission-golem, boss-pale-golem | none | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='golem'),g.step(3),g.FR._test.S.golem.pos)","size":25}` | **OK**: stone giant with orange cracks by the stadium |
| 76 | HIGH | mission-dustmop, boss-dame-dustmop | none | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='dustmop'),g.step(3),g.FR._test.S.dame.dir=0,g.FR._test.S.dame.pos)","size":12}` | without `dir=0` **failed** (she drove out of frame); with it not tested |
| 77 | HIGH | mission-mute, boss-mr-mute, mission-dance | a small glass stage far away | `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='mute'),g.step(3),g.FR._test.mute.pos)","size":10}`; mission-dance: same with `'dance'` and `g.FR._test.S.mid`, size 14 | mute **OK** (mime among frozen dancers; the blue light is in shot); dance not tested |
| 78 | HIGH | mission-greatgrey, boss-great-grey | the plain Temple, sunny, no storm | needs a custom shot: quest `'greatgrey'`, `g.state.fri.st=1`, camera 90 m from `g.TEMPLE` at 25 m height looking at y = 46 (the heart) | tool shot **failed** (framed an 804 m tall box and showed the whole city from the air, see item 65d) |
| 79 | HIGH | secret-golden-statue | a green truck and a blue barrel; the statue is not built | `{"target":"(g.EG._dbg.SECRETS.forEach(s=>g.EG._dbg.find(s.id)),clock(7.18,366))","size":4}` (run last: it finds every secret) | **OK**: golden Phoenix on its block (the tool's camera came from behind; take the angle that shows the plaque) |
| 80 | HIGH | golden-ducks-all, secret-ducks | the Duck without its crown | shoot right after item 79 in the same pass (all secrets found builds the crown): `{"target":"g.BC.PLACES.find(p=>p.id==='duck')","size":30}` | **OK**: the Duck is wearing its gold crown |
| 81 | HIGH | all 29 golden-chest-* | the landmark, identical to the place-big-* photo of the places chapter; the chest is not in the picture | `{"target":"g.BC._test.chests.find(c=>c.id==='square').pos","size":5}` (same with each chest id; the Toy Box chest id is `toys`) | square **OK**: the chest fills the frame. For orientation use size 14 so a bit of the landmark shows behind it |
| 82 | HIGH | all-knowing-owl | the cinema marquee; the owl is a speck | `{"target":"g.EG._dbg.owl.pos","size":4}` | **OK** |
| 83 | HIGH | secret-tent | a tiny purple dot in an empty desert | `{"target":"g.EG._dbg.TENTP","size":5}` | **OK**: tent and NOT ON THE LIST sign |
| 84 | HIGH | magic-mushrooms | a wire dome and the stadium gate; mushrooms barely visible | `{"target":"g.TRIP._dbg.patches[3].pos","size":7}` (the 7:00 & 150 m patch stands in the open). Add a second "this is what the trip looks like" picture: `g.TRIP._dbg.start()`, wait 12 s, capture | patch **OK**; trip shot not tested |
| 85 | HIGH | hangar-51 (big-secrets) | the closed door in shadow, same file as secret-hangar | open door: `{"target":"(g.FT.openHangar51(),g.FT.hangar51Pos())","size":10}`; keep the closed door on secret-hangar | open at size 16 **OK** but the alien DJ is small and dark: use size 10 and midday |
| 86 | HIGH | moon-trip | the saucer (good) but nothing of the Moon itself | keep the saucer; add a Moon picture with `tools/photo-runner.js` steps: `__game.P.pos.copy(__game.BC.PLACES.find(p=>p.id==='ufo').pos)` → `__game.moonTrip(__game.BC.PLACES.find(p=>p.id==='ufo'))` → `__game.MOON._dbg.toMoon()` → wait 3 s → `__game.MOON._dbg.at(70,-100)` (25 m from the $10,000 note at `BILL (70, 0, -125)`) → capture. A second one at `_dbg.at(-250,-275)` for the rocket base | not tested |
| 87 | HIGH | golden-duck-3 | fence lines on top of the pyramid, no duck | `{"target":"g.EG._dbg.DUCKS[2].where()","size":4}` (the duck is 32 m up; check the camera is not inside the pyramid) | not tested |
| 88 | HIGH | golden-duck-12 | extreme close-up of Crude Awakening's figures, no duck | size 4 | not tested |
| 89 | MED | golden-duck-1, -2, -4, -5, -7, -8, -9, -11 | right place, duck too small to see (or hidden) | size 4 for all (with item 62); duck 5: 24.5 m up on the tower roof | not tested |
| 90 | MED | golden-duck-10 | none ("the bus moves") | the bus is parked outside the stadium until you ride it: `{"target":"g.SB._dbg().bus.pos","size":14}`, or better the duck itself: `{"target":"g.EG._dbg.ducks[9].m.getWorldPosition(new g.P.pos.constructor())","size":4}` | not tested |
| 91 | MED | golden ducks section | 12 photos of the same object | one spinning 3D duck for the section head needs a one-line export in eggs.js (it imports only three.js and `duckMesh()` is self-contained): `export function buildGoldenDuck() { mats(); return duckMesh(goldM, 1.4); }` then `"model": {"mod":"eggs.js","fn":"buildGoldenDuck","args":[]}` on golden-ducks-all. Game-code change: ask Chase | — |
| 92 | MED | mission-temple, mission-artcar, mission-sign, mission-ashes, mission-greatgrey, boss-great-grey | the same Temple shot six times | keep it once (mission-temple). mission-artcar: an art car model, `{"mod":"artcars2.js","list":"ART_CAR_TYPES_2","type":"kusama"}`. mission-sign: `{"target":"(g.state.quest=g.QUESTS.findIndex(q=>q.id==='sign'),g.step(3),g.FR._test.S.sign)","size":6}`. mission-ashes: Temple at `"time":22` | not tested |
| 93 | MED | mission-man, mission-lightman, mission-photo, mission-ceremony, secret-dance, secret-moonlight | the same Man shot six times | keep on mission-man. mission-ceremony: Old Cinder, `{"target":"clock(6.42,22.5)","size":5}` (**OK**, he is there all the time). secret-dance: the top of the base, `{"target":"g.MAN","size":18}`. mission-lightman: Man at `"time":22`. mission-photo: quest `'photo'`, `g.FR._test.S.spot`, size 12 | Cinder **OK**; others not tested |
| 94 | MED | mission-range | none | the cardboard Rangers only stand during the mission: quest `'range'`, then target `clock(7.25,380)` size 30 | plain `clock(7.25,380)` **failed** (shows the camp rainbow, no range) |
| 95 | MED | mission-getaway, job-janitor | none / empty playa | 3D model of what you hide in or scrub: `{"mod":"props.js","fn":"buildPorta","args":[]}` (already used by art-porta-potty) | — |
| 96 | MED | mission-lobster | the phone is a speck behind a ring | 3D model: `{"mod":"dali.js","fn":"buildLobsterPhone","args":[]}` (already used by art-lobster-phone) | — |
| 97 | MED | mission-mesa, mission-grayson, mission-gift | the outpost dome, small | 3D model `{"mod":"props.js","fn":"buildRangerOutpost","args":[]}` on mission-mesa (secret-lemon already uses it); mission-grayson: quest `'grayson'`, `g.FR._test.S.gray.pos`, size 6 (Grayson on his folding chair) | not tested |
| 98 | MED | mission-rex, boss-ranger-rex | none | quest `'rex'`, `g.FR._test.S.rex.pos`, size 12 | size 5 **failed** (camera inside the blue light); 12 not tested |
| 99 | MED | mission-anchor1 | Monet's pond (wrong thing) | quest `'anchor1'`, `g.FR._test.S.anchor.pos`, size 25 (the anchor rock, its dust rope and three green vacuums) | not tested |
| 100 | MED | mission-boxes, mission-balloons | empty playa / random art | boxes: `(g.state.fri.m='boxes',g.state.fri.st=1,g.state.fri.got=[],g.state.quest=g.QUESTS.findIndex(q=>q.id==='boxes'),g.step(3),g.FR._test.S.bc)` size 20; balloons: quest `'balloons'`, `g.FR._test.S.host.pos`, size 8 | not tested |
| 101 | MED | mission-dawn, mission-sunrise | the Sunrise Bus as a small box | `{"target":"g.soundCamps.find(c=>c.bus).pos","size":14,"time":5.9}` (sunrise light); mission-dawn with quest `'dawn'` shows Captain Mesa in the pink coat next to it | not tested |
| 102 | MED | mission-lanterns, job-lamp | the edge of a shade canopy | `{"target":"g.lamps[Math.floor(g.lamps.length/2)].pos","size":30,"time":21}` | not tested |
| 103 | MED | mission-funk | sunset glare | `{"target":"g.soundCamps.find(c=>c.name==='Disco Oasis').pos","size":25,"time":22}` | not tested |
| 104 | MED | mission-moonbeam, job-bike, people side | empty playa at sunset | Moonbeam herself: `{"target":"g.GIVERS.bike.pos","size":5}` | not tested (same pattern as job-ice, which worked) |
| 105 | MED | job-courier, job-devils, job-photo, job-gallery, job-janitor, job-moop, job-mural, job-cup | a food stall that is not the job (Flapjack Shack on job-devils, Popsicle Playa on job-photo), or empty ground | the job giver, close: `{"target":"g.GIVERS.<id>.pos","size":5}`. job-mural: the wall, `size 14`. job-gallery: the booth, `size 14`. These duplicate the people-giver-* photos: share one file per giver (see item 110) | pattern **OK** on job-ice |
| 106 | MED | job-shuttle, job-rescue | none | job-shuttle: an art car model (copy the `model` from any art-car card in the Rides chapter, e.g. `{"mod":"artcars2.js","list":"ART_CAR_TYPES_2","type":"kusama"}`); job-rescue: no object, leave without | — |
| 107 | MED | mission-contact | Center Camp's canopy, no Greyscales | quest `'contact'`, `g.CENTER`, size 30 (shows the grey suits and patches) | not tested |
| 108 | MED | missions that win a blaster and have no picture (mission-compass none; mission-jar, -whiteout, -dots, -cranes, -figures, -pancakes, -bones, -parade, -derby already listed or none) | none | where no place shot is possible, show the prize as a spinning model: copy the `gun` model from the matching blasters.json card (e.g. mission-dots → Dot Repeater, mission-figures → Neon Beam, mission-cranes → Origami Crane Gatling). Cards with no blaster and nothing to see (mission-dream, mission-rumour, mission-bet, mission-job) can stay without | — |
| 109 | LOW | secret-corner, secret-words, secret-roar | subject small | secret-corner `size 8`; secret-words `{"target":"g.NB._dbg.sc.pos","size":6,"time":22}`; secret-roar `size 26` | not tested |

**110. MED · duplicate photo files.** These cards carry the same picture twice or more in the page download: secret-hangar = hangar-51; secret-quack = golden-ducks-all = golden-chest-duck = art-the-duck; the six Temple and six Man cards (items 92–93); every golden-chest-* = place-big-*; every job-* = people-giver-*; boss-* = the same boss's mission-*. `build.sh` packs photos per card id, so each duplicate is paid for again (the owner also asked for faster loading). Let a card name another card's picture (`"photo": {"same": "place-big-duck"}`) and pack each file once.

---

## 5. STRUCTURE

**111. HIGH · main-story is one list of 64 cards.** Split into sections, each with a two-line intro (texts below; card order unchanged):
1. `mission-how` card (item 6) + **Thursday: welcome home** (objectives 1–8 + the dream). Intro: `You land, meet your camp, and the Ember is stolen. Everyone thinks you did it.`
2. **Your first week** (9–14). Intro: `Look at the art, do a job, ride an art car, catch a sunrise and watch both burns. The Man is lit with a plain match: the real Ember is still missing.`
3. **Follow the grey: Friday** (15–26). Intro: `Tinker's Colour Compass leads you to the Greyscales, four ruined masterpieces, your first two bosses and the Beige Dome.`
4. **Clear your name: Saturday** (27–41). Intro: `Get proof, win the Stone Cup, make friends with the Rangers, gather five groups of friends, raid the Dome and light the Man.`
5. **Rise: Sunday** (42–49). Intro: `The Great Grey wakes. Break its three anchors, give Grayson a gift, and become the Ember.`
6. **After the ending** (50–63). Intro: `Fourteen silly extras, in order. The very last one is the family photo.` + `mission-free-roam` (item 7).

**112. HIGH · the "Planned missions" section is empty.** It renders a heading and a paragraph about S-numbers with zero cards. Delete the section; move its one useful fact into the chapter intro for Chase: `For Chase: STORY.md numbers the story missions S1–S57; all are built. S8 (the dream) has no objective number; objectives 2 and 9–14 have no S-number.`

**113. HIGH · bosses appear three times.** Each boss is a `mission-*` card, a `boss-*` card in the same chapter (same text, same photo) and a `people-*` card in the People chapter. Keep the mission card for "what you do and what you win" and make the boss card the fight guide only (how the fight works, numbers, phases, what he says); remove `reward` and `where` repeats from boss cards and start each with `See objective N`. Better still, drop the Bosses section and move its `does` lines onto the mission card under a "The fight" heading, then let People own "who they are".

**114. MED · side jobs: split old and new, and say how pay works once.** Section intro now says "The older jobs pay $4 for every good vibe they give" but does not say which are older. Two sections: **Classic jobs** (ice, shuttle, lamp, moop, bike, race, rescue; "paid $4 for every good vibe, so the reward lines already include it") and **Money jobs** (mural, gallery, cup, courier, photo, devils, janitor; "paid in cash for what you do"). Add `extra-grey-patches` (item 1) here.

**115. MED · eggs.json section 1 is titled "The 18 secrets" and holds 24 cards.** Move the four reward cards (secret-agent-outfit, secret-super-rainbow, secret-hidden-film-tier, secret-golden-statue), secret-phone-tab and secret-biscuit-nose into their own first section, **How secrets work**, with the Owl card (now sitting in "Golden ducks", where nobody looks for it). Then "The 18 secrets" really has 18.

**116. MED · the Big secrets section repeats the secrets section.** hangar-51 repeats secret-hangar; big-cloud-couch repeats secret-cloud; big-head-cheat repeats secret-bighead; golden-ducks-all repeats secret-ducks; cinema-secret-reel overlaps secret-seat and secret-hidden-film-tier. Delete big-cloud-couch and big-head-cheat (merge their one or two extra facts into the secret cards: "the cat breathes slowly", "type it again any time"), merge golden-ducks-all into secret-ducks, and keep hangar-51 only as the "what is inside" card with the open-door photo. Big secrets then holds what is not one of the 18: the Moon, the mushrooms, the secret film.

**117. MED · the same thing lives in two chapters with two texts.** magic-mushrooms (eggs) vs place-magic-mushrooms (places); moon-trip vs place-landing-site, space-ufo, space-rocket; all-knowing-owl vs people-owl; cinema-secret-reel vs place-picture-palace. Choose one owner per thing (the secrets chapter for how-to and prizes) and make the other card two lines with "Full answer: Secrets → Trip to the Moon".

**118. MED · golden chests: 29 near-identical cards.** After item 8 each card has a real location, but `sub`, `chips`, `steps` and `reward` are still the same 29 times. Add one first card, **How golden chests work** (`$1,000 and +15 good vibes each · press E · once per game · $25,000 bonus for all 29 · the game's stats list counts them: "Golden chests N of 29"` from `bigcity.js:429`), and cut the other 29 down to name, `where`, the one `about` line and the photo. Group them: **Giant City (19)** and **Open playa (10)**. Put golden-chest-all first, not last.

**119. LOW · chapter intros.** missions.json intro → `Every mission in the game in the exact order you play them: 63 objectives from jumping out of the plane to the family photo, then every side job. Bosses are marked BOSS.` eggs.json intro is fine; add the "once per game" sentence from item 57.

**120. LOW · chips.** Put the prize first everywhere (SCHEMA rule): mission-ceremony `["After 8 PM", "Story twist"]` → `["No prize", "After 8 PM", "The Ember is stolen"]`; mission-man/temple are right; secret cards with no cash (secret-words, secret-bighead, secret-lemon, secret-seat) → start with what you get (`A sky show`, `Giant heads`, `Strikes wiped`, `A secret film`).

---

## Summary

1. Facts: the 63 objectives, their order, rewards and blasters match the code; 3 real errors (shuttle "smooth ride" rule, where the Clipboard Twins fight is, the getaway prize condition) and 5 missing payouts or rules (match and Final goal money, Biscuit's dig money, pancake money, the 10 grey patches, T-to-skip and free roam).
2. Locations: all 29 golden chests, Hangar 51, the control-tower duck and the Owl give a place name or the wrong address instead of the exact spot; the exact metres are in items 8–10. Golden duck 1 needs a look in the game (item 11).
3. Pictures: roughly 70 to 80 of 115 photos are wrong, empty or too small. Three tool fixes (items 62–64) and mission-state targets (item 65 and the table) repair them; of 24 proposed shots test-run offscreen, 19 work and 5 failed (range, Dame Dustmop, the Twins, Rex, the Great Grey); each failure is marked with the reason and the next thing to try.
4. Structure: split the 64-card story list into 6 day sections, delete the empty Planned section, stop printing each boss three times and each secret twice, and give chests and secrets a "how it works" card.
5. Not done in this review: the fight numbers of the Twins, Mech, Drab, Golem and Great Grey were checked against their mission text only, not line by line; 30 of the proposed photo targets are untested (marked in the table); golden duck 1 and the fly keys need a look in the game.
