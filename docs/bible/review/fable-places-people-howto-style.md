# Fable review: Places, People, How it works, The look

Scope: `data/places.json` (111 cards), `people.json` (61), `howto.json` (38), `style.json` (35), checked against the game code on 2026-12-17. Review only: nothing was changed.

How to read this: every item has a severity (HIGH = missing or wrong, MED = unclear or picture, LOW = polish), the card id (or "new"), the problem, and the fix. Code is quoted as `file:line`. All 120 photos of these chapters were looked at (contact sheets of `img/photos/place-*.jpg` and `people-*.jpg`).

Picture coverage today: Places 97 photos + 6 models, 8 cards with nothing. People 23 photos + 4 models, **34 cards with nothing** (all 13 outfits, all 12 villains, and 9 more). How it works: 0 pictures in 38 cards. The look: 0 photos, 3 models in 35 cards.

---

## A. WRONG facts (HIGH unless marked)

1. **HIGH · howto-stars-lose** · Lemonade prices are wrong (the two numbers of the formula were swapped). Code, `economy.js:22`: `lemonadePrice = (stars, all) => all ? 150 * stars : 30 * stars + 20 * stars * stars`. That gives $50 / $140 / $270 / $440 / $650. The card says $50 / $160 / $330 / $560 / $850. `place-shop-lemonade` has the right numbers, so the bible contradicts itself. Replace the two lemonade lines with:
   - "Lemonade (phone Shop, or the lemonade cart in the Blaster Shop): one star off costs $50 at 1★, $140 at 2★, $270 at 3★, $440 at 4★, $650 at 5★."
   - "Lemonade party, every star off at once (needs 2★ or more): $300 at 2★, $450 at 3★, $600 at 4★, $750 at 5★."
   Also add to `place-shop-lemonade`: "4 stars $440, 5 stars $650".

2. **HIGH · howto-hearts, howto-food, section intro of `food-and-shops`** · "Only eating brings them back" / "Eating is the only way to get hearts back" is not true. Code: `playa.js:185` (hug the Big Heart) `X.P.hearts = Math.max(X.P.hearts, 3)` = all hearts, free; `playa.js:191` (toast a marshmallow) `X.P.hearts = Math.min(3, X.P.hearts + 1)`; `game.js riseAgain()` `P.hearts=HEART_MAX`. Replace the second line of `howto-hearts` with: "Hearts never come back by themselves. Ways to get them back: eat at a food place, toast a marshmallow at the Great Campfire (+1 heart, free), hug the Big Heart (all hearts, free), or burn up and rise again with three." Section intro of `food-and-shops`: "Eating brings hearts back. Water is free at every food place."

3. **HIGH · place-big-heart** · Missing its main use and the limit on the vibes. Code `playa.js:185`: hearts set to 3; `if (X.state.time >= nx) { nx = X.state.time + 6; X.addKarma(10, 'big hug'); }`. Replace `does` with: ["Press E to hug the heart: all three hearts come back, for free.", "The hug also gives +10 good vibes, at most once every 6 game hours. “It hugs back, somehow.”"] and chips with ["All hearts, free", "+10 good vibes", "1:56 & 580 m"].

4. **HIGH · place-big-fire** · Missing the heart. Code `playa.js:191`: `X.P.hearts = Math.min(3, X.P.hearts + 1); … X.addKarma(1, 'marshmallow')`, 4 seconds between marshmallows. Replace `does[0]` with: "Press E to toast a marshmallow: +1 heart and +1 good vibe, free. You can toast another one every 4 seconds." Chips: ["+1 heart, free", "10:20 & 300 m"].

5. **HIGH · people-phoenix** · "Ten outfits change the colours…" There are 13 (11 in `game.js:1670 OUTFITS` + `fort.js:979` Wing Commander + `eggs.js:724` Secret Agent), and the Outfits section right below lists 13. Replace with: "Thirteen outfits change the colours of the body, cape, hat and glowing belt. The wings, beak and tail always stay."

6. **HIGH · place-stone-stadium** · "two teams of stone people … a giant carved stone ball" is wrong. Code `stadium.js:1`: "two human teams play soccer with a huge carved stone ball"; `stadium.js:9`: `BALL_R = 0.27 // the stone ball (54 cm across, about knee high on the players)`; players are "human athletes" named after stones; the fans are pebbles. Also missing: 5 a side, +15 good vibes per goal (`game.js:2994 addKarma(15,'stone cup goal')`), the size, the first mission. Replacement card:
```json
{"id":"place-stone-stadium","name":"The Stone Stadium","sub":"A stone colosseum next to the Man · home of the Stone Cup","chips":["$100 a goal","+15 good vibes a goal","1:36 & 112 m"],
 "about":"A stadium of big stone blocks with five rows of stone seats full of little pebble fans with glowing eyes, a green pitch 64 m long and 40 m wide, and a scoreboard over each goal. Two teams of five play all day: the Lava Rocks in orange and the Granite Giants in blue. Every player is named after a stone (Red Jasper, Amber, Basalt, Jade, Marble…). The ball is carved from stone and comes up to their knees.",
 "does":["Every week starts here: you skydive out of the plane and land on the pitch.","Run into the stone ball to push it. Get it into either net to score.","Every goal you score pays $100 and +15 good vibes.","Pebble, outside, gives the Stone Cup Striker job: score within 4 minutes and the goal pays $300 instead.","The corners are open: walk in and out through the corner gates."],
 "where":"1:36 & 112 m","dev":"stadium.js · buildStadium(), TEAMS, PITCH {hx:32, hz:20}, BALL_R; game.js const STADIUM, onGoal()"}
```

7. **HIGH · place-big-coaster** · Chip "Golden chest $1,000" is wrong: the coaster has no chest. The 29 `chest('…')` calls in `bigcity.js` / `playa.js` are alley, bones, canyon, chess, cove, duck, fair, harbor, henge, light, lotus, market, maze, pyramid, rocket, row, skate, square, ufo, castle, jet, moon, mush, oasis, octo, piano, town, toys, whale. Fix chips: ["+$50 a ride", "10:57 & 815 m", "Dust Rail stop"].

8. **HIGH · place-launch-pads** · "Nine glowing pads" — there are 18. `bigcity.js:603`: `X.pads([at(PL.square,22,34), at(PL.harbor,24,30), at(PL.row,0,44), at(PL.alley,0,44), at(PL.bones,34,30), at(PL.market,-40,30), at(PL.cove,30,28), at(PL.henge,32,26), at(PL.light,22,14)])`. Fix: sub "Eighteen glowing pads: nine in the old city, nine in the Giant City"; chips ["18 pads", "Launch!"]; add a `does` line: "Nine more stand in the Giant City: at Phoenix Square, Balloon Harbor, Velvet Row, Neon Alley, the Boneyard, Midnight Market, Pirate Cove, the Stone Circle and the Lighthouse." Also add "A pad needs 3 seconds to recharge" (`game.js updatePads: pd.cool=3`).

9. **HIGH · place-costume-racks** · "9 racks" — there are 18. `bigcity.js:652`: one more at each of square, fair, market, alley, row, harbor, rocket, cove, henge. The card also leaves out the rules in `game.js:3998 useRack()`: `k.cool=40` (restock), `RG.disguise=60`, one star off only `if(wantedStars()>0&&!seen)`. Replacement `does`: ["Press E: Phoenix changes into a random outfit.", "For the next 60 seconds you are disguised and much harder for Rangers to spot.", "If no chasing Ranger is looking at you, you also lose one star.", "A rack needs 40 seconds to restock before you can use it again.", "Old city racks at 2:30 & 305 m, 4:00 & 335 m, 5:30 & 395 m, 6:30 & 305 m, 8:00 & 335 m, 9:30 & 395 m, 7:15 & 350 m, 3:00 & 425 m and 9:00 & 425 m.", "Giant City racks at Phoenix Square, Dust Devil Fair, Midnight Market, Neon Alley, Velvet Row, Balloon Harbor, Rocket Base, Pirate Cove and the Stone Circle."]. Chips ["18 racks", "Free", "One star off"]. Name: the game calls it the "free costume closet" (prompt `Grab a new costume from the free closet`): say so in `sub`.

10. **HIGH · place-porta-potties** · "22 hiding spots … one in every camp district … from 2:18 to 9:22" covers only the old city loop (`game.js:3535`). There are also 2 by the Man (`story.js:371`, 6:54 and 6:58 & 70 m), and in the Giant City (`bigcity.js:646–651`) up to 15 at the top of the circle, up to 30 round the rings, one at each of the 15 Deep Playa places and one at each of the 20 Giant City places. Fix: sub "Hide from the Rangers, all over the city"; chips ["22 in the old city", "One at every Giant City place"]; `does`: ["Press E to step inside. If no Ranger saw you go in, they lose your trail.", "Press E again to step out.", "The old city has 22, two more stand by the Man (6:54 and 6:58 & 70 m), and every place in the Giant City and the Deep Playa has one near its edge.", "After the Porta-Potty Patrol job one of them is your VIP potty (gold ★ VIP sign): Rangers never see you go in."]. For the exact total, read `__game.RG.hides.length` in the running game (some candidate spots are skipped when they land on a plaza or the runway).

11. **HIGH · howto-keys-fort** · The card lists 5 keys; each machine has its own full set that is missing. Code `fort.js:787–792` (the on-screen key bar). Replacement card:
```json
{"id":"howto-keys-fort","name":"Fort Confetti machines","sub":"Jets, bombers, helicopters and tanks · press E next to one","chips":["E to board","F fires"],
 "does":["Jets: A D turn, Space climb, C dive, W S faster and slower, F confetti, Q smoke on and off, Z roll, X loop, R fly home and land, E eject.",
  "Bombers: A D turn, Space climb, C dive, W S speed, F drop a glitter bomb (12 on board, then they reload), Q rainbow smoke, R fly home and land, E bail out. A ring on the ground shows where the bomb will land.",
  "Helicopters: W S fly, Shift fast, A D turn, Space up, C down, F water balloon (or bubbles, or drop the crate you are carrying), E hop out (or jump out up high).",
  "Tanks: W S drive, A D turn, mouse aims, F paint, Space party poppers, H horn, E hop out.",
  "Take-off and landing fly themselves: “hands off the stick, cadet”.",
  "General Glitter won’t hand over keys while Rangers are after you."],
 "dev":"fort.js · ridePrompt(v), key() · fortvehicles.js"}
```

12. **HIGH · howto-keys-dj and place-dj-decks** · Two cards for the same thing that disagree. `howto-keys-dj` sub says "Subsonic Dust, Disco Oasis, the Sunrise Bus" only, but every stage and club works (`dj.js booth()` handles `c.club`, `c.bus` and plain stages). The track names differ too: the DJ panel buttons read House, Techno, Downtempo, Disco (`dj.js:15 TRACKS`), which are the radio stations Playa FM, Dust Devil Radio, Sunrise Set, Funk Camp. Missing facts: first set ever +15 good vibes (`dj.js:56`), tips = `min(80, fans × (0.3 + 0.5 × build))` and only when 3+ dance and the build is over 40% (`dj.js:147`), a build under 0.6 s is "Too soon!" (`dj.js:139`). Keep ONE card, in How it works, and make `place-dj-decks` a one-line pointer (or delete it):
```json
{"id":"howto-keys-dj","name":"Be the DJ","sub":"Take the decks at any sound camp, open-air stage or night club","chips":["Up to $80 a drop","+15 good vibes first time","Keys 1–4"],
 "steps":["Walk up to the front of the stage (in a club: up to the booth at the back) and press E. You can do it day or night.",
  "Press 1, 2, 3 or 4 to mix in a track: 1 House (Playa FM), 2 Techno (Dust Devil Radio), 3 Downtempo (Sunrise Set), 4 Disco (Funk Camp).",
  "Hold Space to build up. Let go to drop. Hold for 3 seconds for the biggest drop; let go before about half a second and the crowd shouts “Too soon!”",
  "People walk over to dance. With 3 or more dancing, a good drop pays tips: up to $80.",
  "Play the same track too long and the floor wants something new: mix in another one.",
  "H is the air horn (don’t overdo it). E leaves the decks. M still opens the map."],
 "does":["Your first DJ set ever: +15 good vibes.","You can’t start a set while Rangers are after you, and a set stops if they come."],
 "where":"Subsonic Dust, Disco Oasis, the Sunrise Bus, Bass Canyon, Lotus Garden and all 9 night clubs","dev":"dj.js · interact(), key(), drop(), TRACKS, BUILD_FULL 3"}
```

13. **HIGH · howto-money-jobs, people-giver-gallery** · Shooting Gallery pay is incomplete. Every hit pays at once, `economy.js:391`: `distPay(dist, 4, .7)` = $4 + 70¢ a metre (× 1.5 from 75 m, × 2 from 110 m), and at the end `economy.js:483`: `earn(J.score * 8, …)`. Fix line: "Shooting Gallery: every hit pays $4 plus 70¢ for each metre away, and when the 45 seconds are up you get $8 more for every Ranger you hit." Giver chips: ["$4 + 70¢/m a hit", "+$8 a hit at the end", "45 s"].

14. **HIGH · howto-stars-get** · Three ways to get stars are missing. Code: speeding in your own car `economy.js:284` (`Math.abs(v.speed) > v.max * 1.04` → `addHeat`), being seen while flying `game.js:3663` (`if(P.flying||P.sky)addHeat(dt*.25)`), breaking free of a grab `game.js:3728` (`addHeat(2)`). Replacement `does`: ["Splash a burner (a quarter star each) or a Ranger.", "Speed: floor it with Shift in an art car (over 5 mph) or in your own car (past its cruising speed).", "Break free when a Ranger grabs you.", "Fly where a Ranger can see you while you already have a star.", "The Ember story gives you stars too.", "Just being seen never gives the first star. Each star is harder to get than the one before.", "After Captain Mesa believes you (Saturday), only blasting a Ranger gets you a first star.", "Rocket turbo is a stunt, not speeding: no stars for it."].

15. **MED · place-tent-mansion** · Missing: the pool also fills your water (`mansion.js:399 P.water = Math.max(P.water||0, 100)`), and the 17 ladies who live there (`mansion.js:346 SPOTS`, 17 entries) with their 8 lines (`mansion.js:367 LINES`). Add `does`: "Wading into the pool also fills your water." and "Seventeen ladies in flower crowns dance by the pool, sit on its rim and lounge on the couches and daybeds. Walk up to one and she says hello: “Welcome home, Phoenix!”, “Nice feathers, Phoenix.”, “Best tent on the playa.” Dance (G) and they dance with you." Add size to `about`: "30 m wide and 19 m deep, two floors."

16. **MED · place-center-camp** · "A big circle of 18 wooden poles" leaves out the roof, which is what you see (`game.js:938`: 18 poles on a 22 m ring, a 12 m centre pole, a cream cone canvas 50 m across). Replace `about`: "A huge round shade tent: a cream canvas roof like a flat cone, held up by a ring of 18 wooden poles and one tall pole in the middle. It is about 50 m across and people hang out underneath."

17. **MED · place-big-oasis** · "Walk up to the waterfall pool" — you have to be in the water (`playa.js:69`: `x*x + z*z < 380 && feet().y < .6`). Fix: "Wade into the pool: your water fills right up."

18. **MED · place-big-bowl** · "+5 good vibes" comes only once (`playa.js:125`: `if (!best) X.addKarma(5, 'strike')`, `best` = your best roll so far). Fix: "A strike pays $100 (and +5 good vibes if it is the first roll where you knock anything down); otherwise $4 a pin."

19. **MED · every Giant City place card with a chest, and place-giant-city** · A chest also gives +15 good vibes (`bigcity.js:622`: `X.earn(1000,'golden chest'); X.addKarma(15,'treasure')`). Fix `place-giant-city` line: "Golden chests are hidden in 29 places: +$1,000 and +15 good vibes each, and +$25,000 when you have opened every one."

20. **MED · place-sky-scribe, place-fuel-depot** · "After 8 PM" / "Night only" has an end: `nightburn.js:23`: `isNight = h >= 20 || h < 5.5`. Say "8 PM to 5:30 AM" on both. Sky Scribe also: 28 letters at most (`MAX_LEN = 28`), the sky keeps the newest 8 messages (`MAX_MSG = 8`), and it starts with three already up: WELCOME HOME, DUST IS LOVE, HI PHOENIX ♥ (`SEED`).

21. **MED · people-giver-* `where` and chips** · Addresses are inconsistent (ice: chip "5:43 & 262 m" but where "6:00 & Esplanade"; four cards have no `where`). Real positions from `game.js:1836 GIVERS` and `economy.js JOBS.*.giver.at`: Ice Depot 5:43 & 262 m · Lamplighters 6:08 & 248 m · Earth Guardians 3:00 & 251 m · Gravity Optional crew 4:37 & 198 m · Moonbeam 9:00 & 251 m · Blank Canvas 7:00 & 256 m · Tin Ranger Carnival 8:06 & 256 m · Pebble: outside the long side of the Stone Stadium · Grilled Cheese Collective 6:33 & 258 m · Dusty Gazette 4:00 & 252 m · Weather Watchers 2:24 & 252 m · Sanitation Station 9:36 & 252 m. Put these in `where` on all 12, followed by the game's own label in brackets, e.g. "5:43 & 262 m (the game says “6:00 & Esplanade”)".

22. **MED · place-sunrise-bus** · Missing the reward (`game.js:2127`): within 45 m of the bus between about 5:20 and 6:35 AM while it plays: `addKarma(20,'sunrise at the bus')`, once a day. Add `does`: ["Be within 45 m while it plays between about 5:20 and 6:35 AM: the sun comes up, everyone hugs, +20 good vibes (once a day)."].

23. **MED · all 9 night-club cards** · Missing: first visit to each club +10 good vibes (`clubs.js:71 X.addKarma(10, …)`). Shops and food walk-ins: first visit to each +5 good vibes (`shops.js:71`). Add one line to each card or, better, to the section intros.

24. **LOW · people-boulder** · "A stone goalkeeper almost twice as big" — he is the Granite Giants’ own keeper scaled up (`saturday.js:155–157`: `keeper = C.players.find(p => p.ti === 1 && p.idx === 0)`, `k: 1.9`). Fix `about`: "The Granite Giants’ goalkeeper, grown to almost twice his size, with a wall of five stone slabs in front of his goal."

25. **LOW · style-font-signs** · Says world signs are "bold Rubik (the ? and !) or bold Trebuchet MS (the RANGER JAIL sign)". Most world signs are heavy Rubik: `game.js:969` camp sign `800 50px Rubik`, `fort.js:41` all fort signs `900 … Rubik`. Fix `about`: "Signs painted inside the 3D world use extra-bold Rubik (the camp sign, every Fort Confetti sign, the ? and ! over Rangers). One sign, RANGER JAIL, is in bold Trebuchet MS."

26. **LOW · style-hud-top-right** · Leaves out four things that sit in the same panel (`index.html:476–487 #tr`): the water meter (colour `#9fe6ff`, its label switches to "Thirsty"), the Ranger status line over the stars ("Rangers · not looking", "Rangers · searching", "Rangers · they see you!", "Rangers · disguised"; `game.js updateHUD`), "Gifts in pocket: 2 · Given: 5", and "Good vibes 120". Replace `about` with: "From top to bottom: three hearts (red when full, flashing when you have one left), the water meter, a line that says what the Rangers are doing, five wanted stars (gold when on), your Dusty Dollars in green, your gifts, and your good vibes. With stars, a line shows how much the next minute pays." Add `#9fe6ff Water blue` to `style-hud-colours`.

---

## B. MISSING cards (HIGH)

27. **HIGH · new (howto, section hearts-and-food or a new "Gifts and good vibes")** · Nothing explains where gifts come from. `game.js:1160`: 34 glowing gift boxes; `game.js:4844`: a box comes back after 45 s; `game.js:858 GIFT_ITEMS`; `game.js:1494`: give with E, +10 good vibes; `game.js:1140`: 14 people want one at the start.
```json
{"id":"howto-gifts","name":"Gifts","sub":"Find a glowing box, give it away","chips":["+10 good vibes","34 gift boxes"],
 "steps":["Find a glowing gift box: a small pink, cyan or yellow box with a white ribbon, floating with a pink glow. 34 of them lie around the streets and the open playa. Walk into one to pick it up.",
  "Look for a burner with a pink gift bubble over their head. About a dozen people want a gift at any time.",
  "Walk up and press E: Phoenix hands it over. +10 good vibes. No strings attached."],
 "does":["A box you picked up comes back somewhere else after 45 seconds.",
  "What you might find: a friendship bracelet, a frozen popsicle, a grilled cheese, a sticker, a tiny disco ball, a hand-drawn postcard, a pickle on a stick, a glow necklace, fresh-pressed lemonade or a foot massage coupon.",
  "You can also buy a mystery gift for $25 at the Midnight Market.",
  "The panel in the top right of the screen shows “Gifts in pocket” and “Given”."],
 "dev":"game.js · buildPickups(), GIFT_ITEMS, ACTIONS (give), setWant() · bigcity.js market()"}
```

28. **HIGH · new (howto, section money)** · Tent exploring is one sentence in `howto-money-big`; the whole prize ladder is missing. `bigcity.js:414 MILES`, `bigcity.js:425 addKarma(1,'cozy tent')`, `game.js:726 TENT_PRIZE=100000`.
```json
{"id":"howto-tents","name":"Exploring tents","sub":"Step inside any tent: all 28,000 count","chips":["$1,000,000 for all","+1 good vibe a tent"],
 "does":["Walk into a tent you have not been in before: +1 good vibe, and the game counts it.",
  "Prizes when your count reaches: 1 tent $50 · 10 $250 · 50 $1,000 · 100 $2,500 · 250 $5,000 · 500 $10,000 · 1,000 $25,000 · 2,500 $60,000 · 5,000 $150,000 · 10,000 $400,000 · 20,000 $750,000 · all 28,000 $1,000,000.",
  "Every tent of the old city (inside Walk-in Camping): +$100,000 on top.",
  "Shops and night clubs don’t count as tents.",
  "The Stats tab on your phone shows how many you have explored."],
 "dev":"bigcity.js · MILES, greet(), TOTAL 28000 · game.js TENT_PRIZE, tentPrize()"}
```

29. **HIGH · new (howto, first section "Start here")** · No card for starting, continuing or restarting a game. `game.js:5205`: button text `'Continue the week' : 'Enter the playa'`, `#go2` "Start a new week", `#goIntro` "Watch the intro"; `intro.js:14 END_AT = 33.5`; `index.html:569` autosave.
```json
{"id":"howto-start","name":"Starting the game","sub":"The title screen","chips":["Enter the playa","Autosave"],
 "does":["The pink button says “Enter the playa” the first time, and “Continue the week” when you have a saved week.",
  "“Start a new week” (it shows up when you have a save) wipes your progress and starts again on Thursday at 9 PM.",
  "“Watch the intro” plays the opening film, about half a minute long. Any key or a click skips it.",
  "“Controls” opens the list of keys.",
  "The game saves by itself on this device. There is nothing to press."],
 "dev":"index.html #start · game.js #go / #go2 / #goIntro · intro.js"}
```

30. **HIGH · new (howto, section sleep-and-time)** · The end-of-week summary has no card. `game.js:1592 weekSummary()`.
```json
{"id":"howto-week-summary","name":"Your week","sub":"The summary after the Temple burns","chips":["3 titles"],
 "does":["When the Temple burns a card sums up your week: good vibes, gifts, side jobs, shuttle fares, flame cannon blasts, distance, Ranger chats, jail, break-outs, tents explored, and whether you saw both burns.",
  "Your title depends on your good vibes: under 150 “First-timer, no more”, from 150 “Welcome home, for real”, from 320 “Legend of the playa”.",
  "Then you keep playing: “The playa is yours: keep exploring!”"],
 "dev":"game.js · weekSummary()"}
```

31. **HIGH · new (howto, section controls)** · Speed and the speedometer are not explained anywhere. `index.html:497 #speedo` (big MPH number + a white SPEED LIMIT 5 sign), `game.js:4423`, `economy.js:284`.
```json
{"id":"howto-speed","name":"Speed and the speed limit","sub":"The number in the bottom right","chips":["Limit 5 mph","Shift = speeding"],
 "does":["When you ride, drive or fly, a speedometer shows your speed in MPH next to a white SPEED LIMIT 5 sign.",
  "Art cars crawl along at 5 mph. Hold Shift to floor it: that is speeding, and Rangers who see it give you stars.",
  "Your own cars may cruise faster (the Shop shows each car’s cruising speed), but Shift past that is speeding too.",
  "Rocket turbo and bikes never count as speeding."],
 "dev":"index.html #speedo · game.js speeding → addHeat() · economy.js updateCars()"}
```

32. **HIGH · howto-vibes (replace)** · The list of ways to earn good vibes is thin. Replacement `does`, all from code: ["Give a gift: +10.", "Find a new place in the Giant City or Deep Playa: +5. Open a golden chest: +15. Step into a new tent: +1.", "Walk into a shop or food place for the first time: +5. A night club for the first time: +10.", "Score in the Stone Cup: +15. Your first DJ set: +15. Write on the sky: +5. Light the Man yourself: +20.", "Watch the sunrise at the Sunrise Bus: +20. Hug the Big Heart: +10. Toast a marshmallow: +1.", "Land a skydive on the Man: +30. Land at your camp: +20.", "Finish the Gallery Walk: +40. Finish jobs and missions: each one says how many.", "Good vibes unlock outfits at 40, 90, 150, 220 and 320, and set your title at the end of the week."]. Sources: `game.js:1494, 2994, 3094, 3095, 2127`, `bigcity.js:425, 622, 843`, `shops.js:71`, `clubs.js:71`, `dj.js:56`, `nightburn.js:161, 273`, `playa.js:185, 191`.

33. **HIGH · new (howto, section phone-and-map)** · How side jobs work is nowhere: how to start, that you can hold only one, how to quit. `game.js renderPhone()` ("Drop this job" and "Set waypoint" buttons), `sleepBlock()` ("Finish your side job first").
```json
{"id":"howto-jobs","name":"Taking a side job","sub":"One job at a time","chips":["E to talk","Drop it in the phone"],
 "steps":["Open the phone (Tab), Jobs tab. Pick a job and press “Set waypoint”: the blue line leads you to the job giver.",
  "Job givers stand still with an orange “!” over their head. Walk up and press E to talk, then say yes.",
  "A box under your mission (top left) shows what to do and how much time is left.",
  "Changed your mind? Phone, Jobs tab, “Drop this job”."],
 "does":["You can only do one side job at a time, and you can’t sleep in the middle of one.","Two jobs have no giver: press J in an art car for the Art Car Shuttle, and Whiteout Rescue starts by itself in a dust storm."],
 "dev":"game.js · talkTo(), startJob(), endJob(), renderPhone() jobs tab"}
```

34. **HIGH · new (people, section camp-crew)** · The 17 ladies of the tent mansion have no card (see item 15 for the code).
```json
{"id":"people-mansion-ladies","name":"The ladies of the Tent Mansion","sub":"Seventeen friends who live at your place","chips":["17 ladies","Flower crowns"],
 "about":"Seventeen ladies in bright plain dresses, each with a crown of nine little glowing flowers. Three dance by the pool, three sit on its rim, six lounge on the couches downstairs, and five are upstairs: two lying on the daybeds and three dancing.",
 "does":["Walk up to one and she turns to you and says hello: “Welcome home, Phoenix!”, “Phoenix! Come for a swim!”, “Dance with us, Phoenix!”, “Tea is on the tray, help yourself.”","Dance (G) in the mansion and they all dance with you.","The first time you wade into the pool, they cheer."],
 "where":"Phoenix’s Tent Mansion, 7:26 & 365 m","dev":"mansion.js · ladies(), SPOTS (17), DRESS, BLOOM, LINES"}
```

35. **HIGH · new (people, new section "Shopkeepers")** · Every walk-in shop has a keeper; none is in People. `shops.js:17–29 DEFS[].keeper` and `hello`.
```json
{"id":"people-shopkeepers","name":"The shopkeepers","sub":"One behind every counter","chips":["6 shops","8 branches in the Giant City"],
 "about":"Each walk-in shop has its own keeper standing at the counter at the back.",
 "does":["Blaster Shop: a rogue in black with a pink cape and a yellow hat.",
  "Flapjack Shack: Professor Flapjack, a big barbarian in cream with an orange cape and a white hat. He flips you a tall stack with syrup.",
  "Popsicle Playa: a wizard in icy cyan with a white cape and a pink hat. It is snowing in the shop.",
  "Grilled Cheese Collective: a knight in cheese yellow.",
  "Pickle Palace: His Crunchiness, the Pickle King: a knight in pickle green with a dark red cape and a golden helmet.",
  "Noodle Nebula: a hooded figure in deep purple.",
  "The 8 branches in the Giant City are built from the same shop themes (check in the game that their keepers look the same before printing this line)."],
 "dev":"shops.js · DEFS[].keeper"}
```

36. **HIGH · new (people, section crowd)** · The two soccer teams have no People card.
```json
{"id":"people-stone-cup-teams","name":"The Lava Rocks and the Granite Giants","sub":"The two teams of the Stone Cup","chips":["5 a side","Stone Stadium"],
 "about":"Ten athletes who play soccer all day. The Lava Rocks wear orange shirts and dark shorts (their keeper wears lime green); the Granite Giants wear blue shirts and white shorts (their keeper wears pink).",
 "does":["Lava Rocks: Red Jasper, Sandstone, Amber, Terracotta and Pumice (shirt numbers 1, 4, 5, 9, 10).","Granite Giants: Granite, Basalt, Jade, Slate and Marble (shirt numbers 1, 3, 6, 7, 11).","Each team has a keeper, two defenders and two forwards.","In the Saturday final the Granite keeper becomes Big Boulder.","The stands are full of pebble fans in both teams’ stone colours. Their eyes glow in their team’s colour."],
 "where":"The Stone Stadium, 1:36 & 112 m","dev":"stadium.js · TEAMS, KITS, NUMBERS, HOMES, buildBaller()"}
```
   (Check the name-to-number pairing in `buildBaller()` before printing the numbers; the lists above are `TEAMS[].stones` and `NUMBERS` in their code order.)

37. **HIGH · new (people, section crowd)** · Resident DJs and dancers at every stage (`game.js:2111–2112`: 20 dancers per sound camp, 14 at the Sunrise Bus, one resident DJ each), club regulars (`clubs.js:221`), the popcorn vendor and the audience at the Picture Palace (`cinema.js:215, 226`), art-car crews (`game.js:1109`), skydivers (`game.js:4030`). One card "Who else is out there" listing these five groups with those numbers, so the crowd section is complete.

38. **HIGH · new (places, section landmarks)** · The edge of the world has no card. `game.js:56 FENCE_R=BC.FENCE` (1,760 m), `game.js:208`: "the trash fence, one pentagon for everything (walking, cars, flying cars, turbos, wings, skydives)".
```json
{"id":"place-trash-fence","name":"The trash fence","sub":"The edge of the city","chips":["1,760 m out","5 sides"],
 "about":"A low wooden fence in the shape of a pentagon (five sides) that goes round everything. Its corners are 1,760 m from the Man. Past it is only empty desert and the mountains.",
 "does":["Nothing gets past it: not walking, not cars, not wings, not a skydive.","Fort Confetti sits in the fence corner at 7:12."],
 "where":"All the way round, corners at 1,760 m","dev":"game.js · FENCE_R, FENCE_IN · bigcity.js FENCE 1760"}
```

39. **HIGH · new (places)** · The Moon is a place you walk on but Places has only its doorway (`place-landing-site`). Add `place-the-moon` built from `moon.js` (the same facts as `moon-trip` in Secrets; pick one home and link the other, see item 136).

40. **HIGH · new (places, section landmarks)** · Small permanent spots that only appear inside other cards: Tinker’s paint range (7:15 & 380 m, `story.js RANGE_H/RANGE_R`), the Ember on its plinth beside the Man (6:37 & 20.5 m, `story.js:369`), the Blank Canvas wall (7:00 & Esplanade) and the Tin Ranger Carnival booth (8:06 & Esplanade) from `economy.js buildMural()/buildGallery()`, the 3:00 and 9:00 plazas with their launch pads (`game.js:1916`). One card each, or one "Small spots" card with five lines.

41. **HIGH · place-giant-city (add)** · Trampolines are never explained: Dust Devil Fair has 3, Skate Canyon 2, the Moon on the playa 6 (`bigcity.js trampolines()`), and stepping on one throws you up (`bigcity.js update(): P.vy = 15.5`). Add to those three place cards: "Step on a trampoline (a black disc with a neon ring): it bounces you high into the air."

42. **HIGH · howto-keys-foot (add)** · Missing keys: arrow keys also walk (`game.js dodgeRoll`: `down('KeyW','ArrowUp')` etc.); E steps out of a porta-potty; while the big map is open only Esc and M work (`game.js handleKey()`: `if(state.mapOpen){…return;}`); Tab moves between the two buttons of a pop-up (`modalTab`). Add one line: "The arrow keys walk too. Esc or P pauses. While the big map is open, only M and Esc work."

43. **MED · howto-keys-artcar (add)** · "Up high in turbo: V spreads your wings and you leave the car" (`game.js updateHUD()` prompt `<kbd>V</kbd>Spread your wings`, `interact()`: "Too high to hop off!").

---

## C. PICTURES (MED unless marked)

### C1. Why the current photos look bad (tools/photos.js)

44. **HIGH · tool** · One camera rule for everything: `D = size*1.25+6`, `H = size*.42+2.5`, look-at height `min(size*.25, 12)`, always from the Man’s side turned 0.5 rad. Result: all 35 Giant City places were shot with `size: 90`, so the camera is 118 m away and 40 m up and the subject is a dot in a sea of tents (the Duck is about 5% of the frame). Tall things are cut off (look-at never goes above 12 m). Things that face away from the Man are shot from behind (all 6 Esplanade shops).
   Fix: extend PHOTO in SCHEMA.md and the runner with optional fields, used in the tables below:
   `"yaw"` degrees round the target, 0 = camera stands between the thing and the Man, 180 = camera on the outside looking back at the Man (today’s fixed value is about 29) · `"dist"` metres from target to camera on the ground · `"height"` camera height in metres · `"lookY"` height of the point the camera looks at · `"time"` game hour (already read by the tool as `photo.time`, but not in SCHEMA.md) · `"cam"` / `"look"` JS expressions returning `{x,y,z}` for shots that need an exact spot (interiors, door sides) · `"setup"` JS to run first · `"inside": true` = also move Phoenix inside so interiors are switched on.

45. **HIGH · tool** · Every photo is taken at `state.time = 17.4` (golden hour). Everything is flat brown-purple, long shadows hide detail, and everything that only lives at night is switched off: the 5 sound stages (they open at 6, 7 or 10 PM), club lights, the Sky Scribe (after 8 PM), the fuel depot (caged by day), the lighthouse beams, the Mushroom Forest glow, the cinema beam. Fix: default `time: 10.5` (bright blue sky), and `time: 21.5` for the night list in C2/C3.

46. **HIGH · tool** · The mission beacon is in the shots: a new game is on mission 1, so the tall blue-green light beam stands in the middle of the Stone Stadium photo. Fix in the runner’s setup: jump to free roam before shooting (`g.state.quest = g.QUESTS.length - 1; g.updateQuest && g.updateQuest();`), then check one frame.

47. **HIGH · tool** · Two bugs in the runner’s per-job code: (a) `g.player.visible=false` does nothing; `player` is the character object, the mesh is `g.player.g`, so use `g.player.g.visible=false`. (b) With `target: "g.P.pos"` the target is the live position vector; the next statement `g.P.pos.set(cx,0,cz)` moves it to the camera spot, so the camera ends up looking straight down at its own feet. Copy the target first: `const p0={x:p.x,z:p.z}`.

48. **MED · tool** · JPEG at 960 px, quality 74 is visibly soft. Shoot at 1440 × 900 as now, save 1200 px wide at quality 82, or better WebP.

### C2. Landmarks: right target and camera

Sizes are from the builders. "Man side" = yaw 0.

49. **place-the-man** (also `art-the-man`) · The figure is cut off at the chest: only the base and legs show. He is 46 m tall (`buildMan`: base 10 m, arms to y 36 above it). Fix: `{"cam":"({x:clock(6.6,72).x,y:12,z:clock(6.6,72).z})","look":"({x:0,y:23,z:0})","time":10.5}` and a second night shot `time: 21.5` (blue neon).

50. **place-temple** · OK but small. 35 m tall, 30 m wide: yaw 25, dist 55, height 9, lookY 16, time 10.5.

51. **place-stone-stadium** (the "soccer field" complaint; also `mission-match`, `job-cup`, `boss-big-boulder`, `people-giver-cup`) · The stadium is a third of the frame, the near wall hides half the pitch, the beacon runs through it. Footprint 96 × 70 m, stands 6 m high. Fix: `{"cam":"(()=>{const w=g.stadWorld(-50,46);return{x:w.x,y:34,z:w.z}})()","look":"(()=>{const w=g.stadWorld(0,0);return{x:w.x,y:1,z:w.z}})()","time":13}` = from above one corner, whole pitch, both goals, both stands. Add a second photo from pitch level for the match: cam `g.stadWorld(-12,-14)` y 2.2, look at the ball (`g.STADIUM.S.ball.p` through `g.stadWorld`) y 0.5.

52. **place-center-camp** · Fine but far. Roof 50 m wide, about 13 m tall: yaw 200, dist 46, height 8, lookY 5 (the Man shows behind it).

53. **place-camp-lost-unicorn** · The mansion wall fills the right third and the truck is hidden. Camera on the Man side, moved about 25° round toward the 7:00 side so the mansion is out of frame (try yaw -25; flip the sign if the mansion wall still shows), dist 27, height 6, lookY 3.5.

54. **place-tent-mansion** · Shot from 56 m, looks like a toy. Two photos: outside `{"cam":"g.MN._test.toWorld(15,8,31)","look":"g.MN._test.toWorld(0,4,0)"}` and the courtyard `{"cam":"g.MN._test.toWorld(8.6,3.2,8.2)","look":"g.MN._test.toWorld(-1,0.8,2.5)","inside":true}` (Phoenix must be within 130 m or the ladies are hidden: `mansion.js update(): vis = d < 130`). Add a third from upstairs: cam `toWorld(0,6,-3)` look `toWorld(0,0.5,4)`.

55. **place-ranger-jail** · Small and half behind a shade. Pen radius 4.2 m: cam = `g.JAIL.c` + `g.JAIL.gateDir` × 12, height 3.2, lookY 1.3 (gate and RANGER JAIL sign toward the camera).

56. **place-airport** (also `air-airport-plane`) · Runway from far, plane tiny. Target the plane: `"g.airport.plane.g.position"`, dist 20, height 4.5, lookY 2, yaw 100 (side-on, sign and windsock in frame). Optional wide shot down the runway from behind the plane, height 12.

57. **place-crude-awakening** · Acceptable; backlit. 36 m derrick: yaw 20, dist 58, height 10, lookY 15, time 10.5. Add the eruption (it is the whole point of the card): `"setup":"g.CR._dbg.setTimer(299)"`, wait about 8 s, cam 250 m away, height 20, lookY 110.

58. **place-sky-scribe / people-sky-scribe** · Daytime: the projector is asleep and an art car fills the frame. `time: 21.5`, dist 11, height 2.5, lookY 4. Better: `"setup":"g.NB._dbg.writeSky('HI PHOENIX','#46f1ff')"`, wait 8 s, then a second shot looking up at the words over the Man.

59. **place-fuel-depot** · Daytime (caged), the Man’s base blocks the left third, the Picture Palace is the biggest thing in frame. `time: 21.5`, yaw 180 (camera outside, the Man behind the cans), dist 9, height 2.4, lookY 1.2.

60. **place-picture-palace** (also `place-food-popstar`) · Shot from behind the screen; the screen never shows. Screen is 20 × 10 m at local z 36 facing the seats (`cinema.js:32 SCR`). Fix: `{"cam":"(()=>{const v=g.CIN._test.W3(-15,0,-38);return{x:v.x,y:8,z:v.z}})()","look":"(()=>{const v=g.CIN._test.W3(0,0,30);return{x:v.x,y:6,z:v.z}})()","time":20.5}` (film on screen, projector beam, chaser bulbs).

61. **place-fort-confetti** (also `fort-confetti`, size 400) · The base is a strip on the horizon. The gate is at `g.FT.local(0,128)`, the parade square and General Glitter near `local(8,104)`, the tower is 24.5 m. Aerial from the gate side: cam `g.FT.local(-70,190)` y 55, look `g.FT.local(0,40)` y 8, time 10.5. Add a ground shot through the gate: cam `local(0,150)` y 4, look `local(0,100)` y 6.

62. **place-landing-site** · Good. Make it bigger and at dusk: dist 46, height 7, lookY 14, time 20.3.

63. **place-magic-mushrooms** · Broken: the camera sits inside a wire dome with the stadium wall behind; the mushrooms are a speck. Patch 1 at 1:12 & 70 m is next to the stadium. Use a patch in the open, e.g. the one at 10:12 & 135 m: `"g.TRIP._dbg.patches[5].pos"` (check the index against `trip.js SPOTS`; the 7:00 & 150 m patch is right next to the Picture Palace, so avoid it too), dist 6, height 1.8, lookY 0.5, time 21 (they glow).

64. **place-gravity-optional** · Ramps are small and a red gate dominates. Big ramp is 16 m long, 5.5 m high at 30 m behind the centre: yaw 60, dist 55, height 14, lookY 2.

65. **place-dust-rail** · Shot from under the beam: no train, no station sign. Cam `clock(6.14, 934)` y 8, look `clock(6.0, 964)` y 9.5, time 10.5. Trains pass about every 75 s: take a frame every 6 s for 80 s and keep the one with the train.

66. **place-giant-city** (no picture) · Add an aerial: cam `clock(6, 520)` y 150, look `clock(6, 1000)` y 0, time 18.

67. **place-walk-in-camping** · Fine.

68. **place-addresses, place-city-streets, place-giant-streets** (no pictures) · These need a MAP, not a photo. Capture the game’s own big map (press M: `window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyM'}))`, HUD left on) once zoomed on the old city and once on the whole Giant City, and add clock hours and street names as page labels. Put the map at the top of the Places chapter.

69. **place-porta-potties, place-costume-racks, place-search-towers, place-launch-pads, place-ranger-outpost** · They have models. Models have no surroundings; fine, but add one in-game photo of a potty with its door open on a street so readers know what to look for (dist 5, height 1.7).

### C3. Giant City and Deep Playa (all 35 use `size: 90`: all need redoing)

Target for each is the place centre `g.BC._test.PL.<id>` unless a local offset is given as `at(lx,lz)` = `g.BC._test.at(g.BC._test.PL.<id>, lx, lz)` (local +Z points at the Man). Heights are in metres.

70. **place-big-square** · Golden phoenix statue, about 19 m tall: yaw 15, dist 34, height 7, lookY 9.
71. **place-big-fair** · Ferris wheel + carousel + sign (sign is 54 m toward the Man): yaw 0, dist 72, height 12, lookY 14, time 20.5.
72. **place-big-market** (also `place-shop-mystery-gift`) · Pagoda about 17 m, stalls: yaw 20, dist 38, height 8, lookY 6, time 20.5. Mystery gift stall: target `at(40,20)`, dist 7, height 2.2, lookY 2 from the plaza centre side.
73. **place-big-alley** · Look down the tunnel of 11 neon arches (radius 6.5 m, 60 m long): cam `at(0,44)` y 3, look `at(0,-30)` y 3.5, time 21.5.
74. **place-big-row** · Mirror ball 14 m across, hanging 17 m up in a 27 m frame: yaw 0, dist 42, height 6, lookY 15, time 21.5.
75. **place-big-skate** · Big ramp 9 m high at `at(0,-40)`: yaw 25, dist 62, height 15, lookY 3.
76. **place-big-bones** (also `art-boneyard`) · Skeleton about 45 m long, head 16 m up, side-on: yaw 90, dist 40, height 7, lookY 8.
77. **place-big-rocket** · 44 m tall at `at(0,-6)`: dist 52, height 9, lookY 22; pick yaw 40 or -40 so the launch tower is beside the rocket, not in front.
78. **place-big-cove** · Ship 34 m long, masts 26 m: yaw 60, dist 40, height 8, lookY 11.
79. **place-big-harbor** · Balloons and dock (dock at `at(0,15)`): yaw 0, dist 40, height 5, lookY 10.
80. **place-big-canyon** (also `place-bass-canyon-stage`) · Stage with the red rock wall behind: yaw 0, dist 34, height 6, lookY 6, time 21.5.
81. **place-big-lotus** (also `place-lotus-garden-stage`) · yaw 0, dist 30, height 5, lookY 5, time 21.5.
82. **place-big-coaster** · Whole track with the loop: dist 95, height 28, lookY 10.
83. **place-big-pyramid** · 80 m wide, 32 m tall, gem at 39 m: yaw 30, dist 105, height 20, lookY 17.
84. **place-big-henge** (also `art-stone-circle`) · Ring 44 m across, stones 8–11 m: dist 44, height 6, lookY 5.
85. **place-big-light** · 47 m tall: dist 55, height 12, lookY 23, time 21.5 (beams only show at night).
86. **place-big-maze** · 75 m square, needs to be seen from above: dist 60, height 55, lookY 0.
87. **place-big-chess** · Board 45 m, side-on so the two armies face each other: yaw 90, dist 44, height 13, lookY 3.
88. **place-big-duck** (also `art-the-duck`) · 14 m tall, faces the Man: yaw 35, dist 26, height 6, lookY 7.
89. **place-big-oasis** · Pool 40 m across, waterfall at the back: yaw 0, dist 46, height 11, lookY 3.
90. **place-big-octo** (also `art-octo`) · dist 30, height 6, lookY 6; second shot at night with the fire on: `"setup"`: call the lever action in `g.BC._test.actions`, shoot 1 s later.
91. **place-big-swing** · Drop tower about 60 m: dist 70, height 14, lookY 28.
92. **place-big-castle** · yaw 20, dist 44, height 11, lookY 6.
93. **place-big-mush** · dist 46, height 8, lookY 7, time 21.5 (it glows at night).
94. **place-big-bowl** · Stand behind the bowler and look down the lane: cam `at(0,40)` y 5, look `at(0,-10)` y 3.
95. **place-big-cards** · dist 40, height 9, lookY 5.
96. **place-big-drive** (also `place-food-popcorn`) · From behind the cars toward the screen (screen at `at(0,-35)`, 11 m up): yaw 0, dist 34, height 5, lookY 8, time 21.5.
97. **place-big-town** · Look down the main street from the bell: cam `at(0,44)` y 4, look `at(0,-30)` y 4.
98. **place-big-moon** · dist 36, height 5, lookY 10, time 21.5.
99. **place-big-piano** (also `art-giant-piano`) · From above the front edge so the keys read left to right: yaw 0, dist 30, height 14, lookY 0.
100. **place-big-jet** · Fuselage is about 50 m long, across the view from the Man side: yaw 0, dist 52, height 8, lookY 6.
101. **place-big-whale** (also `art-sky-whale`) · yaw 60, dist 30, height 6, lookY 9.
102. **place-big-heart** · dist 24, height 4, lookY 7.
103. **place-big-fire** · WRONG SUBJECT: Crude Awakening stands between the campfire and the Man, so the photo shows the oil derrick and three kneeling steel giants; the fire is a dot behind them. Camera on the outside: yaw 180, dist 20, height 4, lookY 2, time 21.5.

### C4. Clubs, stages, shops, food

104. **all 9 night clubs** · Every photo is the roof and back wall of a black box. A club is 24 × 30 × 7 m with the door on local +Z (`clubs.js:10`). Two photos each, with `c = g.CLUBS._test.list.find(c=>c.name==='…')` and `W = g.CLUBS._test.toWorld`: door side `{"cam":"W(c,7,4,27)","look":"W(c,0,3.5,10)","time":21.5}`; inside `{"cam":"W(c,7.5,4.6,11)","look":"W(c,-1,1.4,-6)","inside":true,"time":23}` (LED floor, light show, booth at local z -9.2).

105. **3 sound camps + 2 stages** · Daytime and far: the stage is dark with nobody there. yaw 15, dist 24, height 4.5, lookY 4, `time: 22` (lasers, searchlight, 20 dancers). Sunrise Bus: `time: 5.9` (it is the sunrise stage; open 10 PM–9:30 AM).

106. **Blaster Shop + 5 Esplanade food places** (`place-shop-blaster`, `place-food-flapjack`, `-popsicle`, `-grilled`, `-pickle`, `-noodle`) · All shot from behind: the door faces the Esplanade, away from the Man (`shops.js:6`), and the tool always stands on the Man side. The roof is cut away so you see a dark box. With `s = g.SHOPS._test.list.find(s=>s.id==='…')` and `W = g.SHOPS._test.toWorld`: front `{"cam":"W(s,5,3.5,s.hd+13)","look":"W(s,0,2.6,0)"}`; inside `{"cam":"W(s,s.hw-1.2,3.4,s.hd-1.2)","look":"W(s,-1.5,1.4,-s.hd+2)","inside":true}`. The inside shot is the one that matters: syrup fountain, indoor snow, cheese walls, the Pickle King, Saturn, the blaster pedestals. The 8 Giant City branches face their plaza: same two expressions.

107. **16 food stalls** (`place-food-taco` … `-shroom`, `-popstar`, `-cupcake`) · Tiny kiosks from 23 m, mostly from the back; `place-food-beans` is hidden behind a giant red gate, `place-food-popcorn` is lost in haze. Stand 7 m out on the counter side: cam = `f.pos` + unit(`f.counter` − `f.pos`) × 7, height 2.2, look at `f.pos` y 1.6, with `f = g.EC.FOOD.find(f=>f.id==='…')`. Better still (see item 138): one photo per kind of stall, not 16.

### C5. People: portraits

108. **HIGH · people-phoenix** (the "Phoenix card" complaint) · The card exists but its picture is unusable: Phoenix is seen from above and behind in the mansion courtyard, face hidden, three ladies in front, and the minimap HUD is in the corner. Phoenix is the hero and needs the best picture in the bible:
   - Portrait: stand Phoenix on open playa in daylight, camera 3.0 m in front and 25° to one side, height 1.5, lookY 1.25 (front direction = `g.player.g.rotation.y`), `time: 10.5`. Do not hide the player for this shot.
   - Wings out: `g.toggleFly()`, wait 1.5 s, camera 6 m in front, 1 m below.
   - A spinning 3D Phoenix on the page is possible and cheap: Phoenix is `mage.glb` (177 KB) plus `attachBird()` and `attachWings()` (`game.js:488, 522`). It needs a small new module, e.g. `characters.js`, that imports three.js, GLTFLoader and SkeletonUtils, loads one of the five KayKit files from `assets/`, and exports `buildCharacter({kind, body, cape, hat, skin, neon, bird, wings, crest, mask})` copied from `makeCharacter()` (`game.js:451`) with `cull:false` (no merge step), `tintMat`, the neon belt torus, `featherGeo`, `FIRE_COLS`, `attachBird`, `attachWings`. That is outside today’s "imports nothing but three.js" rule in SCHEMA.md, so the page loader needs one more allowed import.

109. **HIGH · all 13 outfit cards** (no pictures) · An outfit card without a picture is useless. Same portrait as above, once per outfit. No code change needed: `g.state.karma=999; g.state.unlocks={gallery:1,greysuit:1,ember:1,rainbow:1,wings:1,agent:1}; g.openPhone(); document.querySelector('#tabWear').click(); document.querySelector('#phBody button[data-act="wear"][data-id="knight"]').click(); document.querySelector('#phClose').click();` then shoot. With the `characters.js` module of item 108 the outfits become 13 spinning models for 5 small files (knight, mage, barbarian, rogue, rogue_hooded: 160–190 KB each as .glb; do not ship `anims_full.json`, 2.4 MB).

110. **HIGH · people photos: Juniper, Tinker, Cinder, Biscuit, General Glitter, Moonbeam, Pebble, DJ Stadenco, Rangers, all 12 job givers** · In every one the person is 2–4% of the frame, usually seen from behind, or not visible at all: `people-juniper` shows a blue shade roof and the rainbow; `people-biscuit` targets `g.CAMP` and shows the dome and the unicorn, no dog; `people-cinder` is hidden by the Man’s base; `people-general` shows a flagpole; `people-stadenco` shows the bus, not the DJ; the 12 givers are tiny figures under a "!" in 12 nearly identical empty-street pictures.
   What a portrait needs: the character’s position AND which way it faces. Generic helper for the runner, no game change: `who = p => g.scene.children.filter(o=>o.getObjectByName&&o.getObjectByName('hips')).sort((a,b)=>Math.hypot(a.position.x-p.x,a.position.z-p.z)-Math.hypot(b.position.x-p.x,b.position.z-p.z))[0]` (nearest character group to a point), then camera = position + facing (`rotation.y`) turned 20°, 2.8 m out, height 1.45 × scale, lookY 1.15 × scale, `time: 10.5`. Targets: givers `g.GIVERS.<id>.pos`; Juniper `clock(7.205,373)`; Tinker `clock(7.238,377.5)`; Cinder `clock(6.42,22.5)`; General `g.FT.local(8,104)`; DJ Stadenco `g.SB._dbg().dj` on the bus stage; a Ranger `g.RG.list[0].pos`. Biscuit needs `story.js` reachable: add `ST` to `window.__game` (one word in `game.js:5207`), then `g.ST._dog().pos`, camera 1.6 m out, height 0.6, lookY 0.45.

111. **HIGH · all 12 villain cards + Captain Mesa** (no pictures) · They only exist while their mission runs, so they need staging: load a save at that mission (or set `g.state.quest` to its index and let the module build), then portrait as in item 110 with the scale: Baron 1.12, Mr. Mute 1.35, Big Boulder 1.9. `g.FR._test` already exposes `mute`, `live`, `people`. Machines and monsters (Dame Dustmop’s sweeper, the Snuffer Mech, the blimp, the Pale Golem, the Great Grey, the Dust Devil King, the Clipboard Twins) are built by `buildSweeper`, `buildMech`, `buildBlimp`, `buildGolem`, `buildGrey`, `buildKing`, `buildTwins` in `saturday.js`, `raid.js`, `sunday.js`, `sides.js`; those modules import `missionkit.js`, so they cannot be page models today. Staged in-game photos are the way: distance about 1.6 × the boss’s height, height one third of it. Until these exist the Missions chapter’s "boss" photos show an empty place (`boss-mr-mute` is an empty Subsonic Dust stage).
   Also: `people-lobster` can reuse the model `{"mod":"dali.js","fn":"buildLobsterPhone","args":[]}`; `people-owl` can reuse the photo of `all-knowing-owl`; `people-ranger-truck`, `people-swat`, `people-burners`, `people-cyclists` need one staged photo each (for SWAT and the truck: `g.setWanted(4.2)`, wait 20 s, shoot toward `g.RG.lastSeen`).

---

## D. UNCLEAR text (MED), with rewrites

112. **all 35 Giant City and Deep Playa cards** · `about` is only the in-game welcome line in quotes ("Quack."). A reader who has not been there cannot tell what the place looks like. Make `about` a plain description and move the quote to the end of `does` as "The game says: “…”". Descriptions from the builders:
   - square: "A round plaza with a golden phoenix statue about 19 m tall on a stone base in the middle, and shops and a club round the edge."
   - fair: "A fairground: a Ferris wheel, a carousel, three trampolines and a big DUST DEVIL FAIR sign over the way in."
   - market: "Rows of market stalls with striped roofs under strings of lanterns, round a five-storey red pagoda."
   - alley: "Two night clubs facing each other across a tunnel of eleven glowing neon arches."
   - row: "A mirror ball 14 m across, slowly turning high up in a steel frame, with a night club on each side."
   - skate: "Ten ramps, the biggest 9 m high, plus two trampolines, free bikes and a SKATE CANYON sign."
   - bones: "The skeleton of a giant dinosaur, about 45 m long, with glowing orange eyes. You can walk under its ribs."
   - rocket: "A red and white rocket about 44 m tall with a steel launch tower beside it and a big red button at the bottom."
   - cove: "A wooden pirate ship with three masts and cream sails, leaning over, stuck in the dust."
   - harbor: "Striped hot-air balloons tied up over a wooden dock with a BALLOON RIDES sign."
   - canyon: "A music stage in front of a curved wall of sixteen red rock towers, 7 to 17 m tall, with glowing orange cracks."
   - lotus: "A music stage inside a half circle of nine glowing lotus flowers on stalks 5 to 11 m tall."
   - coaster: "A roller coaster with a full loop and its own station."
   - pyramid: "A sand-coloured pyramid 80 m wide and 32 m tall with glowing neon lines, and a golden gem spinning in the air over the top."
   - henge: "A ring of 16 standing stones 8 m tall with stone beams across their tops, around five taller stones with glowing blue lines."
   - light: "A red and white striped lighthouse 47 m tall. At night two beams sweep round from the top."
   - maze: "A square maze 75 m across with sandy walls taller than you and one way in."
   - chess: "A chessboard 45 m across with all 32 pieces on it, the tallest about 9 m. One white pawn and one black pawn have moved."
   - duck: "A yellow rubber duck about 14 m tall."
   - oasis: "A round green lawn with palm trees, a blue pool 40 m across and a waterfall running over a pile of rocks."
   - octo: "A giant octopus built from rusty scrap metal, with a lever next to it."
   - swing: "A chair-swing ride and a drop tower about 60 m tall, side by side."
   - castle: "A sandcastle as big as a real castle, with towers, a blue moat and a giant red bucket lying on its side."
   - mush: "A forest of giant mushrooms in every colour. At night little lights float between them."
   - bowl: "A giant bowling lane with ten pins and a ball."
   - cards: "Giant toys left out on the playa: a house of cards, a teddy bear, toy bricks and a jack-in-the-box."
   - drive: "A drive-in cinema: a big screen with parked cars facing it."
   - town: "A Wild West main street with a saloon and a bell you can ring. A Blaster Shop stands at the far end."
   - moon: "A big glowing moon with craters and a little pink flag, with six trampolines round it."
   - piano: "A piano keyboard lying on the ground, big enough to run along."
   - jet: "A full-size jumbo jet parked on the playa, with stairs up to the door."
   - whale: "A blue whale sculpture caught in the middle of a jump."
   - heart: "A giant red heart that beats."
   - fire: "A big campfire in a ring of seats."
   And remove "First visit: +$250 and +5 good vibes." from all 35 cards: say it once in the section intro.

113. **place-dust-rail** · "Press E at a station and look the way you want to go, then press E again to get off at a station." Rewrite as steps: ["Walk onto a station platform (a small white shelter with an orange roof and a blue DUST RAIL sign).", "Turn the camera to look along the track in the direction you want to go, then press E. A train picks you up.", "The train races round the city. The bottom of the screen shows the next stop.", "Press E once and it stops at the next station and lets you off. “Mind the gap.”"]. Add to `about`: "Three trains of four cars circle all the time."

114. **place-fort-confetti** · One `does` line holds all four badges. Split: "Tank School: hit 10 pop-up targets in 90 seconds. $150." / "Special Delivery: carry crates under a helicopter. $150 each." / "Ring Run: fly a jet through 13 rings in under 75 seconds. $150, or $250 for gold under 60 seconds." / "Operation Colour Drop: drop glitter bombs on the grey murals. $150." (numbers as on the card today; they belong to the Rides reviewer to verify.)

115. **howto-burns** · "it burns half an hour later" reads like real time. Rewrite: "…the crowd gathers and it burns half a game hour later (about half a real minute)." (`BURN_LEAD=.5`, night hour = 55 s.)

116. **howto-clock** · Add the one number a kid wants: "A whole game day takes about 20 real minutes." (11.4 day hours × 45 s + 12.6 night hours × 55 s = 1,206 s; `game.js:1426 hourLen`.) Also say when day and night switch: "Day speed runs from about 6:50 AM to 6:10 PM."

117. **people-ranger** · Chips "6 on patrol" / "Up to 18" are cryptic. Use ["6 Rangers normally", "+2 for every star", "Never more than 18 on foot"].

118. **people-giver-* (12 cards)** · `about` is only a costume ("In icy cyan knight armour."). Start each with who they are, e.g. ice: "The crew who hand out bags of ice. Their job giver wears icy cyan knight armour and stands by the Esplanade with an orange ! over their head." Use the giver’s own line from `JOB_INFO[].offer` / `JOBS[].info.offer` as a quote: "“Our ice delivery bike broke. Can you run a bag of ice to a camp across town?”". Chip "$8 × score" → "$8 a hit".

119. **howto-keys-b2b** · "A to K: FX pads" reads like eleven letters. The pads are the eight keys of the home row (`b2b.js:25–33 PADS`). Write: "A S D F G H J K: the eight FX pads. A echo, S filter sweep (hold it), D beat roll, F flames, G lasers, H air horn, J CO₂ and confetti, K vinyl brake. Hit them on the beat for more hype."

120. **style-grading, style-noon, style-night, style-rim** · The main text is written for a graphics programmer: "S-curve", "colour fringing", "bloom", "vignette", "emissive", "fog far 2300". Keep those words in `dev`. Kid version of `style-grading` `about`: "Every picture gets a camera look on top: a bit more contrast, slightly warmer bright parts, slightly stronger colours, darker corners and a fine film grain. Dust haze is thick near the ground and thin up high, so the view from the sky stays clear."

121. **Words used without explaining** · MOOP (explained only on one card), B2B (say "back to back: two DJs taking turns"), HUD (say "the things on screen: clock, hearts, money"), GPS, karma (the card says "The karma meter" while the game only ever says "good vibes": drop "karma"), Esplanade (first use: "the street nearest the Man"), playa ("the flat desert floor"), burner ("what festival people call each other"), "stars" vs "wanted" vs "heat" (pick "stars"). Add a 10-word glossary card at the start of How it works.

122. **Ranger jail naming** · `place-ranger-jail` is called "The Ranger Pen", `howto-jail` and the game say "Ranger jail" (sign text `RANGER JAIL`, `game.js:3770`; sub-line "one-minute timeout · no flying"). Use "Ranger jail" everywhere; "holding pen" in the description.

123. **LOW · people-phoenix** · Switches between "you" and "he/him". Keep "you" for what the player does and "Phoenix" for the look.

124. **LOW · numbers** · "1066 m" on place cards vs "1,066" in the street card. Use the comma form everywhere.

---

## E. STYLE chapter: is it a real style guide?

Not yet. It is a careful inventory (colour lists, font names, what the HUD contains), but a designer could not make a new screen, sign or character from it, because it has no rules, no sizes and no pictures. What is missing:

125. **HIGH · new "The style in one minute"** card at the top: five rules. Suggested text, each backed by the code: "1. Dusty and warm underneath, neon on top: sand, wood and dark brown for big surfaces; neon only for small glowing things." "2. Colour is life: villains are flat beige and grey with no pattern and no glow; painting them gives the colour back." "3. Chunky toys: big heads, simple boxes, nothing thin or realistic." "4. Nobody gets hurt: paint, glitter, confetti and bubbles; Rangers want “a chat”." "5. It changes with the clock: soft by day, three times brighter neon at night."

126. **HIGH · palette usage rules** (per swatch card, a `rules` list). The swatches say where a colour appears today, not how to use it. Needed: (a) what each colour MEANS on screen: pink `#ff4fa8` = things you can press and your mission; cyan `#46f1ff` = guidance ("Follow the blue light", key names on the title screen); amber `#ffb35a` = information and job givers; gold `#ffd23f` = stars and stunts; green `#7dffa0` = money only; red `#ff3b4e` = hearts and danger; khaki `#c9b57c` = Rangers. (b) Pairings from the CSS: text on pink buttons is `#1a0610`, never white (`index.html:180 .btn`); body text is Dust `#eadcc0` on Ink `#140f0b` panels at 66% (`--panel:rgba(20,15,11,.66)`); labels are Dust dim `#b6a585`. (c) Amounts: neon is for belts, lines, signs and paint, never a whole wall. (d) Don’t: green for anything but money; red for anything friendly; pure white text; neon on villains.

127. **HIGH · type scale** · The font cards name the fonts but give no sizes. From `index.html`: Rubik Dirt 400 only (never bold): game title `clamp(56px, 13vw, 120px)` line-height .9 · pop-up title 28px · mission title 19px · GPS title 22px. Rubik: body 400, emphasis 600, buttons 800 at 16px with letter-spacing .04em. Martian Mono: speedometer 44px/600 · cash 22px/700 · clock 20px/600 · small labels, addresses and key caps 12px, uppercase, letter-spacing .1–.14em · all numbers `tabular-nums`. Rules to state: nothing under 12px; Rubik Dirt only at 19px and up; anything that is a number, a key or a label is mono. Add a specimen (each font drawn at its real sizes).

128. **HIGH · example shots** · The chapter has zero in-game pictures. Needed: (a) "one place, six lights": the same view (e.g. the Man from 6:30, 80 m) at 6:00, 12:00, 18:00, 22:00, in a dust storm and in rain (`photo.time` exists; storm: `g.state.dustTarget=1`, rain: `g.state.rainTarget=1`), one per time-of-day card; (b) one full-screen screenshot WITH the HUD and numbered call-outs for the four HUD cards; (c) the phone, the pause menu, the big map, the title screen; (d) the five body types side by side; (e) the eight cubist masks (`game.js:389 maskAtlas`, a ready-made 4 × 2 sheet); (f) a Greyscale before and after paint; (g) a blaster next to its paint splat.

129. **HIGH · do and don’t** · None today. At least: Do keep villains patternless (`flat:true`) / Don’t give them a glowing belt in colour. Do scale bosses up (Phoenix and the Baron 1.12, Mr. Mute 1.35, Big Boulder 1.9) / Don’t make new body shapes. Do write signs in extra-bold Rubik on a dark plate with a neon edge (camp sign: `#1a1124` plate, `#ff4fa8` edge, `#ffe9f5` letters; Fort signs: `#ffd23f` letters with a black outline on `#16062e`) / Don’t use thin or script fonts. Do keep every sound synthesized / Don’t add recorded audio.

130. **MED · components** · No specs for the building blocks: panel (dark 66% + coloured edge: pink left edge for the mission, amber right edge for stars), button (`background: var(--pink); color:#1a0610; padding:14px 26px; box-shadow:0 0 24px rgba(255,79,168,.45)`), ghost button, key cap (`kbd`: 12px mono, `1px solid var(--dust-dim)`, radius 3px), toast, phone card, pill button (radius 999px), cash pop-up (rises for 1.8 s), stunt text.

131. **MED · logo** · The title lock-up is described in one sentence. Give it a card: "Phoenix / IN THE (small mono, letter-spacing .3em) / Dusty City", City in pink, cream `#fff3dc` on the title card with an orange glow; `index.html:167–169`.

132. **MED · missing palettes** · Rainbow set of the camp arch and the Fort jets (`#ff3b3b #ff9a2e #ffe53b #3bd36b #3b9dff #9b6bff`, `game.js:972`), team colours (Lava `#ff8a3d`, Granite `#5fd8ff`), Giant City tent cloth (12 colours, `bigcity.js CLOTH`) and canvas creams (6, `CREAM`), Fort confetti (`fort.js:15 CONF`), water blue `#9fe6ff`, title cream `#fff3dc`.

133. **MED · writing voice** · A style guide for this game needs the words too: second person, short, jokes that are kind, "paint, not pain", Rangers "have a chat", villains are "too quiet", never "kill/shoot/die" (the game says splash, blast, burn up, rise again). Add one card with 6 do/don’t word pairs.

134. **MED · sound** · `style-sound` names the idea but not the palette: list the effect names from `sfx` (chime = reward, ranger = a new star, boom, whoosh, tick = last 10 seconds, fail, clap, bell, woo) and when each is used.

135. **LOW · schema** · The swatch cards use a `swatches` field that SCHEMA.md does not describe. Document it (and the new `rules`, `photo` v2 fields).

---

## F. STRUCTURE

136. **HIGH · duplicates across chapters** (same thing, two or three cards, often with different facts or photos). Pick one home, keep a one-line pointer elsewhere; SCHEMA needs a `"see": ["card-id"]` field for that.
   - The Man: `place-the-man` + `art-the-man` · Temple: `place-temple` + `art-the-temple` · Crude Awakening: `place-crude-awakening` + `art-crude-awakening` → home: Places.
   - Duck, Boneyard, Sky Whale, Giant Piano, Stone Circle: `place-big-*` + `art-*` → home: Places.
   - Fort Confetti: `place-fort-confetti` + `fort-confetti` → home: Rides; Places keeps address and a pointer.
   - Sky Scribe: `place-sky-scribe` + `people-sky-scribe` (its own sub says "not a person") → delete the People one.
   - Owl: `people-owl` + `all-knowing-owl` · Lobster Phone: `people-lobster` + `art-lobster-phone` · Magic mushrooms: `place-magic-mushrooms` + `magic-mushrooms` · Moon: `place-landing-site` + `space-ufo` + `moon-trip`.
   - Launch pads ×3 (`place-launch-pads`, `air-launch-pad`, `art-launch-pad`), porta-potty ×2, costume rack ×2, searchlight towers ×3 (`place-search-towers`, `people-searchlights`, `ranger-search-tower`).
   - Ranger truck, drones, helicopter, blimp: `people-ranger-*` + `ranger-*` in Rides → home: Rides; People keeps Rangers, Captain Mesa, SWAT, Ranger Rex.
   - Job givers ×12: `people-giver-*` + `job-*` → People = who and where (portrait), Missions = the job. `people-giver-shuttle` and `people-giver-rescue` are not people: delete.
   - Bosses ×10: `people-*` + `boss-*` → People = who they are, Missions = how to beat them.
   - Wraps ×4 (`place-shop-wraps`, `howto-wraps`, `car-wraps`, `blasting-wraps`), lemonade ×2, Playa Motors ×2, DJ ×2 (item 12), Bass Canyon and Lotus Garden ×2 each (place + stage), food list ×2 (`howto-food` lists only 5 of the 26 food places).

137. **HIGH · Places order** · Addresses are used on card 1 and explained on card 109. Move "Streets and addresses" (with the map, item 68) to the top. Split "Landmarks" (24 mixed cards) into: "The middle" (Man, Temple, Stone Stadium, Sky Scribe, Burn fuel, Picture Palace, bike park, Crude Awakening, Center Camp), "Home" (Camp Lost Unicorn, Tent Mansion), "Getting around" (airport, launch pads, Dust Rail, trash fence), "Ranger places" (outpost, jail, towers, potties, racks). Split "The Giant City and the Deep Playa" into two sections (20 + 15) ordered round the clock from 12:00, each starting with an overview card and a map.

138. **MED · Food and shops is 30 near-identical cards** (and 30 near-identical photos, which is a real part of the slow load). Collapse: one "Blaster Shop" card listing its 4 addresses; one card per dish kind for the 5 walk-ins with their branches in `where`; one "Food stalls" table card for the 16 stalls (name, dish, price, hearts, where) with 3–4 photos. That removes about 20 cards and 20 photos without losing a fact.

139. **MED · People order** · "Your camp and friends" mixes camp mates with a talking telephone, an owl booth, a neon projector, the boss of a fort and a DJ. Suggested sections: Phoenix · Outfits · Camp Lost Unicorn (Juniper, Tinker, Biscuit, the mansion ladies) · Friends round the city (Old Cinder, Moonbeam, Pebble, DJ Stadenco, General Glitter, Captain Mesa, Ranger Rex, shopkeepers) · The Beige Board, in story order Friday to Sunday (Greyscales, Mr. Mute, Dame Dustmop, the Baron, Big Boulder, Clipboard Twins, Snuffer Mech, Captain Drab, Pale Golem, the Great Grey; then "optional": Dust Devil King) · The Rangers · Job givers · The crowd. Ranger Rex is not a villain: move him out of that section.

140. **MED · missing section intros** · `people/crowd`, `howto/hearts-and-food`, `rangers-and-stars`, `sleep-and-time`, `phone-and-map`, `settings`, `style/characters`, `vehicles-style`, `sound` have none. Suggested: crowd "Everybody else: thousands of burners in costume, and they all like a high-five." · hearts "You have three hearts and a water meter. Here is what takes them away and what brings them back." · rangers "Do something naughty and you get stars. More stars, more Rangers. Nobody ever gets hurt." · sleep "The week runs on its own clock, from Thursday night to Wednesday." · phone "Your phone (Tab) and your map (M) know where everything is." · settings "Press P or Esc." · characters "Everyone is built from the same five toy figures." · vehicles "Rolling sculptures and paint guns." · sound "Every sound is made live by the game."

141. **MED · How it works has no pictures at all** (38 cards). At minimum: a keyboard diagram for `howto-keys-foot`, one HUD screenshot with call-outs for hearts/stars/cash/water, the phone’s five tabs, the pause menu, the big map, a star-by-star strip (what shows up at 1★ to 5★).

142. **LOW · repeated lines** · On nearly every place card the address appears three times (chip, `where`, sometimes `sub`). Keep it in `where` and one chip. "Press G to dance, or take the decks at the booth." is on all 9 club cards: move to the section intro.

143. **LOW · ids** · `place-club-club-ember` (double "club") → `place-club-ember`; `place-food-rum` is The Dry Dock (fish) → `place-food-drydock`; `place-big-cards` is The Toy Box → keep the code id but note it.

144. **LOW · load time** (owner’s complaint; partly outside these chapters) · `dist/` is 23 MB and `img/photos/` 38 MB; photos travel as base64 inside one JSON pack per chapter, so opening a chapter downloads every picture in it. Shipping each photo as its own file loaded only when its card scrolls into view, plus the card merges in items 136 and 138 (about 40 fewer photos in these four chapters), fixes most of it.

---

## Summary

1. Facts: 14 HIGH errors, the worst being the lemonade prices (formula swapped), "only eating heals" (the Big Heart and the campfire heal for free), 18 not 9 launch pads and costume racks, the stadium’s "stone people", a golden chest that does not exist at the coaster, and "ten outfits" above a list of thirteen.
2. Missing: 17 cards or card rewrites, including gifts, tent prizes, starting and finishing a week, speed, how side jobs work, the mansion ladies, shopkeepers, the two soccer teams and the trash fence.
3. Pictures are the main reason it looks poor: one fixed far, high, golden-hour camera for everything. All 35 Giant City places are dots, 15 shop and club photos show a dark box from outside (its roof or back wall) and never the inside, the stadium is hidden behind its own wall with a mission beam through it, and every person is a speck; 34 People cards (all outfits, all villains) have no picture at all. Exact cameras are given for every card, plus four fixes to the photo tool.
4. Style is an inventory, not a guide: it needs rules for each colour, a type scale with real sizes, do and don’t, component specs and example shots (it has no in-game image today).
5. Structure: about 60 duplicate cards across chapters, addresses explained after 108 cards that use them, 30 near-identical food cards, and 9 sections without an intro; merging them also cuts roughly 40 photos from the page load.
