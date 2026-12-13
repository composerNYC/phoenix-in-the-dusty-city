# Game review: tracker

Started 2026-12-12. Claude reviews the game and suggests changes; Phoenix and the owner approve, change or skip each one. Each item keeps its number for good.

**Status:** `proposed` · `approved` · `skipped` · `done`

Screenshots behind the findings: `tools/review-shots/` (gitignored). To take them again: `python3 -m http.server 8791 --bind 127.0.0.1` in this folder, then `desktop/node_modules/.bin/electron tools` (scenes in `tools/scenes.json`, pictures land in `tools/shots/`). It uses its own save, so it never touches the real one.

## Done before the review
- **Fewer lasers** (Phoenix's request): about 70% of beams hidden, world layout unchanged. Committed b59640a on branch review-round-1.

## Round 1 (owner: "do it all", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 1 | Pacing | The week lasted ~17 real minutes; the Man burned ~4 minutes after the start. | The week now runs Thursday 4:24 PM → Sunday night. Day hours are 45 s and night hours 55 s, so the Man burns about 46 minutes in and the whole week takes about 65 minutes. Old saves are shifted onto the new calendar. | done |
| 2 | Story | Only 6 objectives. | 9 objectives across 4 days, labeled by day: Thursday (stadium, camp, gifts), Friday (Gallery walk: admire 4 pieces; Lend a hand: any side job; ride an art car to the Temple), Saturday (Sunrise at the bus, the Man burn), Sunday (the Temple). When a burn is 90 minutes of game time away, the story jumps to it so you never miss one. Old saves map onto the new list. | done |
| 3 | Title screen | The start button was cut off. | The button is right under the intro text; the controls list is behind a "Controls" toggle. | done |
| 4 | Plane | The title card covered the plane. | Smaller, placed near the top, gone after about 4.5 s. | done |
| 5 | Freefall | The camera looked at the horizon. | While skydiving the camera looks down at the ground, easing back to normal near landing. | done |
| 6 | Landing | The beacon turned into a white wall. | Beacons fade out as the camera gets within about 60 m. | done |
| 7 | Phoenix | Looked like a kid in a witch hat. | A bird-person now: golden beak, flame crest sweeping back over the head (front to back, not a headdress fan), bigger 7-feather fire wings that flap when he flies or runs, tail feathers, embers drifting off him, 12% taller. Costume outfits keep their hat (still a disguise) plus the beak; Phoenix Fire and Golden Phoenix show the crest. | done |
| 8 | Camera | Went through roofs and tarps. | Handed to the other session (home-41), which is reworking updateCamera for walk-in tents. | handed off |
| 9 | Lasers | Still a laser storm at the Man. | Cut again. Field: 54→8 canopy, 30→5 sky lances, 18→6 crown, art-car sky beams off. Rigs: 1 in 3 beams lit. All beams a bit dimmer. About 244 beams near the Man at night → about 37. | done |
| 10 | Burns | Small burns. | A smoke column over each burn (orange underneath, grey higher up, drifting with the wind); when the Man falls, a ring of fireworks, the crowd cheers and a boom. | done |
| 11 | Rangers | Not judged yet. | Scripted chase tests found the Ranger truck always knew where Phoenix was and drove at up to 38 m/s, so you got caught on foot in ~6 s. Now on foot the truck heads for the last-seen spot, only catches you if a Ranger has seen you, and rolls just a bit faster than you run. Retest: standing still at 3 stars, caught in ~18 s; running away, ~50 s; porta-potty, 3★→0 in ~22 s. | done |
| 12 | Speed | Slow at night. | Handed to the other session (home-41), which is doing a performance pass (static chunking, crowd, culling). | handed off |
| 13 | Left over | Weapon wheel, dodge roll, rain, aim sensitivity. | **Hold Q** = gun wheel (tap still holsters). **R** = dodge roll (Rangers can't grab you mid-roll). **Rain**: rare showers (first one Friday afternoon), grey sky, mud slows you down, Rangers see less. **Aim speed** slider in Pause. | done |

| 14 | Rangers | Owner's idea: when the Rangers get you, you can try to get out, and succeeding adds a star. | **Break free!** When a Ranger (or the truck) grabs Phoenix on foot, you get 3.5 s to mash Space (tap Jump on touch). Success: the Ranger is stunned 2.5 s, embers burst, +1 star, a short head start. Fail: the usual Ranger chat. Harder with more stars, more Rangers within 15 m, and each escape in the last 2 minutes. Tested: 7–8 presses/s breaks free on a first grab (2.5–3.2 s), 4/s fails, 7/s right after an escape fails. | done |

**Checked by:** syntax check, screenshots of every scene (`tools/shots-r1*`), scripted chase tests (`tools/chase.js`) and control tests (`tools/controls.js`: roll, wheel, tap-Q).

## Gun feel (owner: "start with the feel fixes", 2026-12-12)

First step of the armory plan (50 guns, `docs/armory.html`): make the ten guns we have feel good before adding any. Worked on branch `gun-feel`.

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 15 | Guns | Janky shooting. Each shot nudged the aim sideways and nothing pulled it back. Shake was new random jitter every frame and also moved the shots. The gun snapped whenever the crosshair crossed a Ranger's edge. The minigun's wind-up was defined but never used. | **Recoil** kicks up plus a smooth sideways wave, and both recover, so the aim comes back to where you pointed. **Shake** is a smooth wobble plus an upward punch per shot, and it only moves the view, never the shots. **The gun** eases toward the crosshair (heavy guns lag more), kicks back on each shot, dips and puffs steam when overheated. **Minigun** winds up for about 0.16 s before it starts firing and reaches full speed at 0.45 s. **Hits**: a short tick plus a white X on the crosshair. **Muzzle light**: the flash lights the ground for a moment, mostly at night (off on low graphics). **Aim zoom** eases in over about 0.15 s instead of 0.5 s. **Sound**: each shot is pitched slightly higher or lower so fast fire doesn't drone. | done |

**Checked by:** a scripted test on the old and new code, same steps. Aim left off target after a 3 s burst: old 0.2° to 0.74° (minigun, dots, splatter, glitter), new 0 for all four. Biggest gun turn in one frame while sweeping across a Ranger: old 1.79° (7.5 times the camera's own turn), new 0.64°, eased over several frames. Minigun first shot: old 17 ms, new 167 ms. Offscreen screenshots of the minigun and Neon Beam at night (muzzle light was too bright in the first try and was dimmed to a third). No console errors.

## Round 2: Rangers, stars and getting guns (proposed 2026-12-12)

How it works today. **Stars:** any Ranger sighting = 1★; flying while seen, speeding in a car and hitting a Ranger push it up; breaking free = +1★. Staying unseen for 7 s + 3 s per star drops one star; costume racks drop one; porta-potties hide you. 2★ brings more Rangers and the truck, 3★ drones, 5★ the blimp; 4★ adds nothing new of its own. Getting caught = a Ranger chat, stars back to 0, −5 good vibes. A clean getaway is only worth +5 good vibes, whatever the stars were. **Guns:** you start with the Splatter Blaster. About 18 free pedestals at art spots hold every gun twice and refill every 90 s, and the Dusty Dollars gun shop sells the same guns for $200–$1,800, so nobody ever needs the shop. The hotbar always shows all 10 slots, with "?" for guns you don't have yet.

| # | Area | Finding | Proposal | Status |
|---|---|---|---|---|
| 16 | Stars | Higher stars have no upside; a 5★ escape pays the same as a 1★ escape. | **Getaway bounty:** losing the Rangers pays Dusty Dollars and good vibes that grow with the stars you escaped from (e.g. 1★ $50 … 5★ $1,500), shown as a big "GOT AWAY ★★★★" card. Getting caught loses the bounty you were building up. | proposed |
| 17 | Stars | 4★ has nothing of its own. | **A new thing at every star:** 1★ Rangers on foot · 2★ truck · 3★ drones · **4★ Ranger bikes** (fast, can't cross crowds or tents) and searchlights lock on · 5★ blimp. A short banner names what just joined. | proposed |
| 18 | Stars | You can't tell how long to stay hidden. | **Cool-down ring** around the stars that fills while they can't see you; when it's full a star drops. | proposed |
| 19 | Guns | Free pedestals make the shop pointless and hand you every gun in minutes. | Owner's call: **guns only from the shop**, except the starter (Splatter Blaster, still given when you land). The free pedestals are gone. Guns already in a save stay. With no guns the gun wheel says to buy them in the Shop tab, and a tip about the shop follows the first-gun tip. | done |
| 20 | Guns | No treasure hunt. | **Art crates** (Fortnite-chest feel): glowing crates hidden around the city, in camps, on roofs and art cars. Open one (hold E) for a gun you don't own yet or Dusty Dollars. They refill once a day. | proposed |
| 21 | Guns + stars | Nothing ties the chase to the guns. | **Ranger supply drop:** at 4★ and up, a crate parachutes in near you during the chase and holds a rare gun. Grab it and get away to keep it. Raising your stars on purpose is how you get the best guns. | proposed |
| 22 | Guns | All guns equal; hotbar shows every slot. | **Rarity colors** (common grey → green → blue → purple → gold legendary) on each gun, crate and shop card; hotbar shows only guns you carry (six slots, per the armory plan). Shop keeps the common and uncommon guns; rare and up only from crates and drops. | proposed |
| 23 | Guns | Side jobs and story don't give guns. | **Reward guns:** a few guns come from finishing things (Gallery Walk, the Stone Stadium, Man burn), like outfits do now. | proposed |

## Money from blasting (owner: "yes make it", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 24 | Money | Blasting felt like it only paid at 4★. It always paid at any star level, but a close hit was only $8–$11, a stunned Ranger paid 40%, and the 4★ star income ($180/min) drowned it out. | Ranger base pay $5 → **$15**, burner base $3 → **$8** (per-meter pay and the long, sniper and legendary bonuses unchanged); **no cut for hitting a Ranger who's already stunned**. A close Ranger hit now pays about $20–$25. The 2.5 s per-Ranger and 4 s per-burner cooldowns stay. | done |

## New 3D guns (owner: "put the new guns in the game", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 25 | Guns | The owner wants a Fortnite-like look; the ten hand-built gun models didn't have it. | The ten guns are now built by **`gunkit.js`**, the kit the armory page uses: chunky bevelled parts, glossy two-tone paint with each artist's pattern, gunmetal, rubber grips, glowing cores, and attachments (sights, fins, drum mags, laser sights, power cells). `buildGun` in `weapons.js` uses it, so `game.js` is unchanged and shots, flashes and wraps work as before. The minigun barrels still spin up, cores pulse with heat. Add `?oldguns` to the URL to see the old models. | done |

**Checked by:** offscreen close-ups of all ten guns in Phoenix's hand (right way round, grip in the hand, sizes close to the old guns). Gunmetal was lightened for the game's dimmer sky reflections. Frame rate with the gun out, new vs old: minigun 28 vs 28, Starry 38 vs 42, Dot Repeater 44 vs 43 (within run-to-run noise). No console errors.
| 26 | Rangers | Owner's idea: a helicopter from 3 stars, with lots of Rangers. | **Ranger helicopter:** a chunky olive and khaki chopper (RANGER plates, open doors, searchlight, beacon, rotor sound). From 3★ it flies in, hovers about 12 m up some 10–16 m from where Phoenix was last seen, and ropes Rangers down two doors at a time: 4 at 3★, 6 at 4★, 8 at 5★. Then it circles at 32 m with a searchlight that can spot you, and drops again after 38 s (3★), 28 s (4★) or 20 s (5★) while fewer than 10 of its Rangers are around. Below 3★ it flies away, and its Rangers go home once you're far from them. Red dot on the minimap. | done |

Items 16–18 and 20–23 were not picked; they stay proposed.

**Checked by (19, 26):** scripted test `tools/heli.js`: no pedestals in the world; at 3★ the helicopter spawns 227 m out and drops 10 m from Phoenix after 11 s, 4 Rangers land and it circles; a second drop follows (8 squad Rangers); at 5★ the squad grows to 16 (26 Rangers in all); at 0★ it leaves after 5 s and the squad goes home (back to 10 Rangers). Chase test (`tools/chase.js`) against round 1: standing still at 3★, caught after 14 s by day and 20 s at night (was ~18 s); running away at night, caught at 56 s; running away by day, not caught in 90 s but the stars climbed to 5★; porta-potty at 3★ still back to 0★ in ~22 s. Offscreen screenshots by day and at night (`tools/shots-heli/`). No console errors.

## Hearts and fall damage (owner's idea, 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 27 | Player | Owner's idea: falling from a high place should hurt, with about 3 hearts before you respawn. | **Three hearts** (top right, above the Ranger stars). A fall on foot counts from the highest point since leaving the ground, so folding your wings in the sky counts too: under 7 m is safe (normal jumps, trampolines), **7 m+ = 1 heart, 14 m+ = 2, 22 m+ = all three**. A hurt landing thuds, shakes the camera and flashes the screen edges red; the last heart blinks. While falling hard the prompt says **V Spread your wings!** (Tap Fly on touch), and spreading them in time saves you. At zero hearts **Phoenix burns up** in a burst of fire and 2.4 s later rises from the ashes **inside his own tent** with three hearts, and **his stars disappear** (the Rangers lose his trail). Owner, same day: "respawn at your tent and the stars will disappear". **Phoenix's tent** is a new walk-in yurt at Camp Lost Unicorn (7:20 & 366 m, between the camp's two rainbow light strings, door facing the camp, about 17 m from the rainbow; built on its own random seed so the rest of the world is unchanged). Walking in the first time says it's your home and your respawn point. Rising there counts as reaching camp. Hearts come back one at a time: after 12 s without a hit, +1 every 10 s. Skydive and glider landings and vehicles are unchanged. | done |

**Checked by:** scripted tests `tools/fall.js` and `tools/wings.js`. A normal jump and falls of 5 m and 6.9 m cost nothing. 10 m costs 1 heart, 15 m costs 2, 25 m burns up. Healing is back to 3 after 31 s. After burning up: 3 hearts, inside Phoenix's tent, stars 3 → 0 (and 4 → 0). Folding the wings at 30 m burns up; folding at 30 m and spreading them again at 12 m keeps all 3 hearts. Offscreen screenshots of the fall prompt, the burn-up, the rise inside the tent and the tent at camp. No page errors.

## Ranger jail (owner: "a limit on ranger chats … jail for like 5 minutes, after like 5 talks", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 28 | Rangers | Getting caught had no lasting cost: a chat, a short walk from the outpost, back to it. | **Ranger jail.** Every Ranger chat (on foot or in a vehicle) is a strike; a toast counts them ("Ranger chat 3 of 5. 2 more and it’s Ranger jail."). The **5th chat** puts Phoenix in **Ranger jail**: a round orange snow-fence pen with a RANGER JAIL sign over the gate and a bench, on an empty lot about 19 m from the outpost (4:08 & 305 m). **5 minutes** of play time (pauses don't count), countdown box at the top of the screen. While jailed: no flying, no drop plane, no rides, stars stay at 0 and Rangers can't catch you. The fence is solid from both sides. When time is up a Ranger opens the gate, Phoenix steps out by the gate and the strikes start over at zero. Jail time is saved, so quitting doesn't skip it. Stats show "Times in Ranger jail". Breaking free (mashing Space) doesn't count as a chat. | done |

**Checked by:** scripted test `tools/jail.js` (5 chats → jail, 4:59 countdown, fly/stars blocked, can't walk or teleport out, released by the gate, fence holds from outside) and screenshots `tools/scenes-jail.json` (day and night).

## Map + GPS (owner: "develop the actual map like a GPS … click on something and it gives directions … symbols for the blaster shop, the soccer field", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 29 | Map | The big map (M) only showed colored dots; nothing told you what was where or how to get there, and the Blaster Shop only existed in the phone. | **GPS map (`gps.js`).** The big map now has an **icon for every place**: 🔫 Blaster Shop, ⚽ Stone Stadium, 🦄 your camp, ☕ Center Camp, 🔥 the Man, 🛕 Temple, ✈️ airport, 🚲 bike park, ⭐ Ranger Outpost, ⛺ walk-in camping, 🎵 music camps, 💼 side jobs, 🖼️ art, 🚀 launch pads, 👗 closets, 🚽 porta-potties (the small ones appear when you zoom in). **Hover** an icon for its name and distance, **click** it for directions (click again to stop); **click empty map** to drop a pin. Scroll zooms, drag pans, street names are written on the rings. A **side list** next to the map shows every place by distance (story goal on top, category filters, ＋ − ◎ ⤢ buttons). Directions **follow the clock streets** (no walking through camps), cut across the open playa when shorter, use the walk-in footpaths and lanes, and go straight when flying. They show as a **blue line** on both maps, a **glowing chevron path on the ground** (first 300 m), a blue beacon over the destination, and a **turn-by-turn bar** at the top ("Turn left onto Dune · in 80 m · Blaster Shop 340 m") with an arrow that points the way. Recalculates twice a second, says "You made it" on arrival. The map frees the mouse while open; M or Esc closes it. Phone job waypoints now use the GPS. **Blaster Shop booth** at 5:20 on the Esplanade (striped counter, blasters on the wall, a giant Splatter Blaster turning on the roof): **E** at the counter opens the Shop tab. | done |

**Checked by:** offscreen tests: 9 routes (camp → stadium, 2:00 → 10:00, shop → walk-in, block → block, temple → camp, walk-in → walk-in, …) all reach their end and stay on streets or open playa except the first/last few meters from inside a camp; route recalculation ≈0.2 ms. Clicking icons, pins (and clicking a pin again to clear), wheel zoom, drag, side-list rows, category filters and Esc all tested. Arrival toast, booth prompt and E → Shop tab tested. Screenshots of the big map, zoomed map, hover card, ground path, booth and minimap. No page errors.

## Sleeping and day/night (owner: "make it so that I can sleep and it will make it day", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 30 | Time | The sun and moon already cycled, but a night lasted about 11 minutes of real play and the only way past it was T, one hour at a time. | **Sleep in Phoenix's tent.** Inside his own tent at Camp Lost Unicorn, from **7 PM to 5:30 AM**, the prompt says **E Sleep until morning**. The screen fades to a starry blue, "Z z z" floats, and the clock runs through the night to **7:00 AM**. Phoenix wakes in daylight with **full hearts**, any storm or rain cleared, and the game saved. In the daytime the prompt says "Your tent · sleep here after 7 PM". You **can't** sleep with Rangers after you, in jail, on a side job, before the Ember Ceremony, or on a night that would skip the **Man burn** (Sat 11 PM) or the **Temple burn** (Sun 10 PM) you haven't seen. If the Sunrise Bus is your mission, the alarm goes off at **5 AM** so you can still catch it. A one-time tip at the first nightfall after the Ember chase says where to sleep. **Story S8:** the first sleep after the getaway shows the dream (Juniper: "We believe you. Now let's prove it." and a moustached lobster: "Follow the grey."). Stats count sleeps. | done |

**Checked by:** an offscreen scripted run: prompt inside the tent at night and day, sleep Thursday 10 PM → Friday 7:00 AM (night 1.00 → 0.00, hearts 1 → 3, dream once and saved), a second sleep Friday night → Saturday 7 AM with the plain wake-up message, every blocker (day, Rangers, ceremony, Man and Temple nights), the 5 AM alarm on the Sunrise Bus mission, after-midnight sleep, and outside the tent. Screenshots of the tent at night, the sleep screen and the morning. No page errors.

## Soccer players look human (owner: "fix what the players on the soccer fields look like … make them look more like humans", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 31 | Stadium | The Stone Cup was played by 4-meter "living stones": lumpy boulders with glowing eyes. | **Human athletes (`stadium.js`).** Ten players about 1.8 m tall (keepers a bit taller) with faces (eyes, brows, nose, mouth, ears), six skin tones, five hairstyles (short crop, buzz, ponytail, afro, top knot) and some headbands. Kits: Lava Rocks wear orange with black shorts and orange socks, Granite Giants wear sky blue with white shorts and navy socks, the keepers wear lime green and pink long sleeves with gloves. Each shirt has the player's nickname and number on the back (JASPER 9, SLATE 7, …), a crest and a small number on the front, and glowing collar, sock and boot trims in the team color. The rig now has knees and elbows: a real running stride, a wind-up kick, keepers crouch with their gloves out, and the scorers jump with their arms up. Team names, nicknames, the giant stone ball, the fans and the match logic are unchanged. | done |

**Checked by:** offscreen screenshots (front, back, side and face close-ups of several players, both keepers, the game camera mid-match) on a clean copy of the last commit plus the new `stadium.js`; 12+ s of live match, no page errors.

## Missions in order, not by day (owner: "when I complete the mission that's when the next one comes, not by day", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 32 | Missions | Most missions already waited for you, but the two burns ran on the calendar: the Man burned at Saturday 11 PM and the Temple at Sunday 10 PM whatever you were doing. When the clock got close the game **jumped the story ahead** to the burn, and if you weren't there it **skipped** the mission ("You missed the Man burn"). The objective bar also said "Friday · Objective 5 of 13" even when the clock said Thursday. | **The next mission comes only when you finish the one before.** Nothing jumps ahead and nothing gets skipped. The Man burns when **The Man burns** is your mission and you get to the Man **after dark** (8 PM to 4 AM, any night): the crowd gathers, fireworks go up, and the flames start about half a minute later. Same for the Temple. Before dark the objective says to come back after 8 PM (T still skips ahead). The objective bar now just says "Objective 8 of 13". Time-of-day still matters where the scene needs it (the Ember Ceremony at night, the Sunrise Bus at dawn), but never the day. You can't sleep in the half minute before a burn. Saves keep the burn times; saves from before this change keep a burn that already happened on the old clock. | done |

**Checked by:** an offscreen scripted run: on the Gallery mission the clock ran through Saturday 11 PM with no jump and no burn; on the Man mission at noon at the Man, nothing (waits for dark); Friday 9 PM at camp, still waiting and sleep allowed; at the Man, the burn set 0.48 h out, then burnt, seen, next mission Temple; the Temple the same night, burnt, then Free roam; the save holds both burn times. Loading: an old save at Saturday 11:30 PM has the Man burnt, an old save on Friday still waits, a new save keeps its own burn time. No page errors.

## Blasting people and Rangers pays nothing (owner's bug report, 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 33 | Money | Owner: "when I blast the people and Rangers, I am getting no money." Direct hits on Rangers and the 72 walking burners did pay (every gun tested), but **1,500 of the ~1,570 people on the playa are the background crowd, and they weren't targets at all**: paint flew straight through them, so blasting "people" mostly paid nothing. Blast **splashes** (POW!, Melting Clock, the firework's blast) never paid either, only the shell's direct hit. And each person pays at most once per 2.5 s (Ranger) or 4 s (burner), so fast guns show one +$ and then a string of hits that pay nothing. | **The crowd can be blasted:** the nearest crowd burners (within 60 m, up to 160 of them) are now targets like the walking burners: they pay the burner rate ($8 + distance, same long/sniper/legendary bonuses), cheer when splashed, and bubbles trap them. **Splashes pay:** anyone caught in a POW!, Clock or firework blast pays like a direct hit, still once per person per cooldown. Cooldowns unchanged. | done |

**Checked by:** offscreen scripted runs. Every gun direct-hitting a Ranger and a burner pays. A crowd burner on the crosshair: +$10 "splashed a burner". A POW! shell hitting a crowd burner with a Ranger 1.5 m behind: both paid ($10 + $20, the Ranger from the splash alone). 160 crowd targets packed around Phoenix with the confetti gun firing: weapon update cost unchanged (well under 1 ms a frame). No page errors.

## Controls bar always shows (owner: "the controls on the bottom for what I can do at that moment will always show", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 34 | HUD | The bar at the bottom only appeared when something nearby could be used (E Fly the plane, E Talk to…) or in the air. Walking around the playa it was empty, so the keys were only in the title screen's Controls list. | **The bottom bar always shows the keys for right now.** A nearby action still leads, bright, then a divider and the keys for the moment, dimmer. **On foot:** W A S D Move · Shift Run · Space Jump · R Roll · V Fly · C Sit · G Dance · Q Blasters (once you own one) · X Melt time (once the Dream teaches it) · Tab Phone · M Map. **Blaster out:** Mouse-L Fire · Mouse-R Aim first, Q Put gun away, 1–0 Switch (2+ guns), Sit and Dance drop off. **Sitting / dancing:** C Stand up / G Stop dancing. **In the Ranger pen:** no V Fly. **Art car:** E Hop off · W S Drive · A D Steer · Shift Floor it · F Flame cannons · H Horn · Q Radio · M Map. **Car:** Drive, Steer, Shift Boost, H Horn. **Bike:** W Pedal, Shift Pedal hard, Space Hop, H Bell. **Grabbed:** Space Mash to break free. Plane, skydive, glider, flying and hiding keep their own lines. Touch screens are unchanged (they have on-screen buttons). | done |

**Checked by:** offscreen screenshots at 1440×900: on foot, blaster out, beside the airport plane, driving Disco Fish. Every line fits with no cut-off (widest, blaster out: 1,087 px). No page errors.

## Hearts only come back by eating (owner: "the only way to regenerate is to eat food from the food shops", 2026-12-12)

| # | Area | Finding | What was done | Status |
|---|---|---|---|---|
| 35 | Player | Hearts came back on their own (after 12 s without a hit, +1 every 10 s), sleeping refilled them, and quitting and loading also gave three again. There were no food shops in the game. | **Five food stands** on the Esplanade (same ring as the Blaster Shop, spots checked clear): **Flapjack Shack** 2:30 (stack of pancakes, +2 hearts, $40), **Popsicle Playa** 4:00 (frozen popsicle, +1, $10), **Grilled Cheese Collective** 6:50 (grilled cheese, +1, $20, the closest to camp), **Pickle Palace** 8:35 (pickle on a stick, +1, $15), **Noodle Nebula** 9:45 (cosmic noodle bowl, all hearts, $60). Each is a striped booth with a glowing sign that names the dish, what it heals and the price, little plates on the counter and a giant version of the dish turning on the roof. Walk up and the prompt says **E Eat grilled cheese · +1 heart · $20**. E pays and Phoenix eats on the spot. With full hearts it says so and charges nothing, and with too little money it says how much more you need. **Hearts no longer come back any other way:** no healing over time, sleeping no longer refills them (the morning message points to the food stands), and hearts are saved, so quitting doesn't refill them. The one exception is burning up: Phoenix still rises in his tent with three hearts, otherwise he'd rise and burn up again straight away. The stands are on the big map and in the side list under a new **Food** filter, and the first-fall tip now says hearts come back by eating. Stats count "Meals eaten". | done |

**Checked by:** an offscreen scripted run. A 15 m fall leaves 1 heart, and it is still 1 a minute later. At the Grilled Cheese Collective with $0, E does nothing. With $100: +1 heart for $20, +1 more for $20, then "full" and no charge. Noodle Nebula from 1 heart gives 3 for $60. Sleeping at 9 PM still wakes with 1 heart. A save with 1 heart reloads with 1. Burning up still rises with 3. Screenshots of the stands by day and night. No page errors.
