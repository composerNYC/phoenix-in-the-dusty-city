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
