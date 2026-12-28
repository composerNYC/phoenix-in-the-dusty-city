# Fable confirming review, phases 0 and 1 (2026-12-28)

CONFIRMING REVIEW — phoenix-gfx, branch gfx/overhaul, head 26da12f

Nothing in the repo was edited, committed or pushed (git status clean, head still 26da12f). The live game folder was not touched. All runs went through test/gfx/run.sh, offscreen. I stopped only my own processes (one hung test script of mine, see the end).

VERDICT
- One HIGH new problem: the original Phoenix is drawn with the tall figure's animations. He floats 23-32 cm above the ground, arms pressed in, sits sunk into the ground. This must be fixed before the owner looks.
- Most old findings are fixed. Open or partly open: 3b (mansion courtyard at night), 3c at the Temple, M2, M4, L3, L4, L9, two L10 items, plus the known-open ones.
- No speed figures: the laptop was on battery the whole time (89% down to 43%, probe 20-33 instead of 16.4). The AC-only PIN runs were not run.

Method: I read the whole diff e96fbf3..HEAD of game.js and the gfx modules myself. Two read-only sub-reviews covered flash safety + art, and interface + map + harness; I spot-checked their main findings in the code. "ran" below means I ran it and looked at numbers or pictures.

=====================================================================
1. OLD FINDINGS
=====================================================================

Section A
| Finding | Status | How checked |
|---|---|---|
| 3a far dust on flat things (stadium pitch) | FIXED | ran: pitch is green from 500 m (shots/day/day-high.jpg); read gfx/shade.js far branch now has (1 - up) |
| 3b mansion hazy, feathers duller | PARTLY | ran. Under the mansion's roofs it works (TENTS.cur = home, shade colour .223/.202/.234 instead of violet .185/.212/.474, night median 66). In the open courtyard (19 x 13 m of the 30 x 19 m house, the spawn spot, and where the first review measured) nothing changed: TENTS.cur null, indoors() 0. Night median there 114 (first review: 93); forcing "inside" gives 86. See new finding 2. The first Phoenix's materials are also not in the hero family, so he still gets the .38 grey mix. |
| 3c night ground flat and milky | MOSTLY FIXED | ran; same harness views, same picture region, before (test/shots-after, 12-27 12:10) against now: esplanade (92,79,123) sat .36 -> (72,69,125) sat .45; art car (91,68,105) .35 -> (52,56,106) .51; Man (101,87,128) .32 -> (89,81,130) .38. Temple (102,81,110) .26 -> (121,78,109) .36: still a large warm patch in the foreground, now redder, but with crack texture. Lantern is 6.5 cd, range 8 (ran); flare range 140 (read). |

Section B
| Finding | Status | How checked |
|---|---|---|
| H1 speed | PARTS CONFIRMED, figures open | ran for counts only: by day 0 point lights in the shader loop (was 15), night 1-5; camp street day 341 calls (was 611), 3.75 M triangles (was 4.44 M, budget 3.2 M), 427 textures (was 386, budget 250). Sun shadow 4 reads (read). No depth pre-pass or front-to-back sort (read). No timings (battery). |
| H2 muzzle light | FIXED | ran: holding fire at night the light goes 0, 3.3, 6.4, 9.3, 10 and stays at 10 (sampled every 50 ms, no flicker), no new shader programs (190 before and after) |
| H2 family: gun glow, Pixel Quilt, glitter, beam ring, Ranger dot, loader end flash, feather flicker, Golden Kiss, flare random | FIXED | read (sub-review): 72 call sites of SAFE in 16 files use it correctly; SAFE simulated at 60 fps stays at 3 rises a second, 1 with Reduce flashing |
| M1 dusk sky jump | FIXED | ran: camp street at 18:13, 18:31, 18:49, 19:13, 19:42, warm side stays on the same side (shots/dusk) |
| M2 memory | PARTLY | ran mem.js: after 9 places 25 pages (cap now 28), 16.0 M vertices, picture arrays 395 MB (plan 300), 507 textures (plan 250). Not lower than the first review (23 pages, 15.8 M, 368 MB). Still no df0316c baseline. |
| M3 Moon freezes Phoenix | FIXED | read (PEOPLE.update before the Moon return); ran with the first Phoenix: idle and running clips play on the Moon |
| M4 people too heavy | PARTLY (known open) | read: seg factors .67 / .36 |
| M5 one-frame gap on outfit change | FIXED for the tall one | read. The first Phoenix uses the live game's own swap; ran 12 outfit changes, no errors |
| M6 minimap cost | FIXED | read (sub-review): mapart.js:106-113 tile cache, game.js:5256, :5377 |
| M7 intro before flash question | FIXED | read (sub-review); but see new finding 12 |
| M8 touch layout | FIXED, with side effects | read (sub-review); see new findings 5 and 13 |
| M9 in-game bible | known open | not checked |
| M10 baked art lost motion | FIXED | read (sub-review): dali.js:114, :164; artcars2.js:857; masters.js:820, :847; artcars.js:654/683/688 |
| M11 dusk has no form | FIXED | ran: at 18:31 tent faces differ in tone (shots/dusk/camp-street-18.5.jpg) |
| L1 | known open | not checked |
| L2 interiors not on record | FIXED | ran: shots/day/day-shop.jpg and shots/night/night-club-inside.jpg show both interiors correctly |
| L3 harness holds the lock | PARTLY | read: main.js:6 guarded; the arttour, gallery and people runners are not |
| L4 reversed smoothstep | PARTLY | read: three remain, fx.js:190, fx.js:192, nightburn.js:41 |
| L5 Safari lookbehind, roundRect | FIXED | read: hud.js:29, index.html:114-116 |
| L6 quality change needs a reload | FIXED | ran levels.js: pictures halve on Low and return to 512 on High, GL error 0 at every step |
| L7 toesr dropped | FIXED | read |
| L8 fire light list fixed at init | FIXED | read: citylights.js:34 |
| L9 map lost things | PARTLY | read: dock and whirlpool NOT fixed (new finding 6); Walk-in label partly; burnt Man fixed; burnt Temple partly; panel rebuild and HUD clock fixed |
| L10 small items | MOSTLY FIXED | read: open are voidkey.js:94-104 (33 meshes) and artkit.js:21-22 (shared initKit); `:has()` partly; the rest fixed |

Section D
| Suspicion | Status | How checked |
|---|---|---|
| Materials set up again every frame at night | CONFIRMED, small, not fixed | ran rekey.js: only the sun shadow pass. three's one shared depth material flips between instanced, skinned and plain casters, 6-10 set-ups per shadow frame, day and night |
| Quality change while playing | WORKS | ran: High, Low, High, Medium, Ultra, High; no GL errors; switch 0-537 ms; shader programs 190 -> 235 |
| Texture units near the limit | UNCHANGED | read: same count, shadow sampler only changed type |
| Soft particles feedback | FIXED | read: post.js passes depth only with MSAA |
| vfx cells never freed | FIXED | read |
| walk.js child added during a draw | FIXED | read |
| Ranger light bar 3.2 Hz | FIXED | read: game.js:4819 |
| Fly key hints | SHOW | ran: day-high.jpg shows Rise / Dive / Blaze |
| Violet quad in day-artcar | GONE | ran: shots/ab/artcar-b.jpg |
| #mm canvas kind, icon caching, hero/mid flicker, cull:false, Mirage walkers | not checked | |

Also ran, all clean: world hash (lamps cd96376a, soundCamps f2602371, pads 910f02fa, artCarTypes e43d0fb9, givers 9c5d05c4, 50,159 obstacles, 58 ramps, as BUILDERS.md requires); the four club shaders compile; art cars in batches against plain drawing differ in 0.02-0.2% of pixels by day and 0.03-0.1% at night (only wood grain and moving feathers); resize to 900x600, 1920x700, 600x900, 1440x900 with correct canvas, aspect and no GL error; harness RESIZE=14: 171 pictures, 0 dark, 0 errors; a 2-hour clock gap with hidden tab: clock moved 0.04 h, picture the same, nothing NaN; save then load: outfit, place, time, weapon, wings all back; Moon trip with the first Phoenix; sleep in the mansion 23:03 to 7:00. ERRORS [] in every run.

=====================================================================
2. NEW FINDINGS, most severe first
=====================================================================

1. HIGH — The original Phoenix plays the tall figure's animations. (ran)
- Where: gfx/people.js:594 calls adapt(clips); adapt (people.js:604) replaces every entry of the game's own CLIPS dictionary (people.js:637 `CL[name] = k`, :639, :666). game.js:411 hands CLIPS over; game.js:591 play(), :609-611 partClip() and :615 read the same dictionary for the first Phoenix's old skeleton.
- What you see, always, in the default game. Same test in the new look and with `?look=old` (which is the live game's behaviour):
  - standing: lowest point of the body +0.23 m (reference 0.00); hips .50 (ref .25); head 1.06 (ref .81); hands 16 cm from the middle (ref 33): arms pressed against the body
  - running: feet never lower than .20 (ref -.01); dancing .23
  - bigger outfits float more: knight .28, barbarian .29, wanderer and harlequin .31, grey suit .32
  - sitting: hips -.02, body down to -.11 (ref +.05 / -.03): sunk into the ground
  - asleep: 11-18 cm above the floor; on the bike 5 cm higher and 13 cm further forward, hands off the bars; the gun rides 23-26 cm higher with the hand
- Pictures: shots/new-idle.jpg against shots/old-idle.jpg, shots/new-sit.jpg against old-sit.jpg; the gap to his shadow shows in shots/day/day-stadium.jpg, day-shop.jpg, shots/night/night-esplanade.jpg.
- Fix (game.js only): before PEOPLE.init at :411 keep `const CLIPS0 = Object.assign({}, CLIPS)` (adapt builds new clips and leaves the old objects alone). In play() :591, partClip() :609-611 and :615 read `c.dusty ? CLIPS : CLIPS0`, with the `__up` / `__low` halves cached in the matching dictionary (partClip needs the character). Then run the Phoenix test again (feet 0, hips .25, head .81 expected) and test/gfx/crest.js: the crest offset at game.js:550 was tuned while the wrong clips were playing.
- Everything else for the original works in the new look: all 12 outfits, crest on the four that have one, wings, flying, 1-hand and 2-hand aiming, bike, art car, Moon, sleep, save and load. `?phoenix=new` (tall) also still works, feet on the ground.

2. MEDIUM — Mansion courtyard at night is lit like day; fix 3b does not reach it. (ran)
- Where: game.js:5397 indoors() now counts TENTS.cur.home, but the home room's `inside` is `covered()` (mansion.js:30, :344), which leaves out the open courtyard. There TENTS.cur is null, so game.js:5406/5409 never mute the street light pools.
- Measured at the harness mansion view, 23:06: median 114, p95 193 (by day 123). With "inside" forced: 86 / 158. The three new mansion lanterns account for only 4 of that. Picture: shots/e-miscE-0.jpg, tiles A and B.
- Fix: ease a value toward inHomeTent() (as TENTS.light does) and use `max(indoors(), thatValue)` for CL.update. Leave LOOKS.inside as it is, since by day the courtyard really is under the sky.

3. MEDIUM — Five Ranger lamps still blink hard, outside SAFE. (read, pre-existing, missed by both reviews)
- props.js:801 (drone), :963 (blimp tail), :1040 (helicopter), :1250 (outpost beacon), :1251 (radio LED). Fix: LOOKS.SAFE.pulse.

4. MEDIUM — Turbo flames and beam guns are brighter than before. (read)
- game.js:1899 with :4727: the flame light is now a steady 900 (was at most 385, sputtering), on a lamp with unlimited range (game.js:1876). game.js:3641 with :3663: beam guns 1.0 (was .45). SAFE.swell carries no strength. Fix: multiply by the old strength.

5. MEDIUM, by arithmetic, not run — Landscape phones narrower than about 776 px: Phone / Map / Pause lie over the purse. gfx/ui.css:420, :480 (the fix is portrait-only).

6. LOW — Map: the dock and whirlpool fix is dead code. gpsCtx() (game.js:2082-2083) passes no LAKE, so mapart.js:18 has no marks and mapart.js:128 never draws. Fix: add `LAKE: LK.LAKE`, raise the tag.

7. LOW — Temple at night: the foreground is still a warm patch (121,78,109), see 3c.

8. LOW — The first Phoenix is not in the hero family in gfx/shade.js: he keeps the .38 grey mix in shade and the dust band, while every tall burner got .14.

9. LOW — gfx/lamps.js update(): a lamp can lose its real light in one frame when another comes into view (frustum test, then sort); only the last winner fades. Low has 2 real lights, so it shows most there. The ground pool makes up 55%. (read)

10. LOW — Reversed smoothsteps left: fx.js:190, fx.js:192, nightburn.js:41.

11. LOW — index.html:327 still loads `game.js?v=72`; commit 26da12f changed game.js without raising it.

12. LOW — First launch: the loader's end flash plays before the flash question (game.js:5481/5484).

13. LOW — Interface leftovers (read, sub-review): ui.css:441 tags reach the speedo in landscape under 400 px tall; ui.css:476-477 new mixed `:has()` lists; overlaps at 320 px portrait; mapart.js:134 burnt Temple ash hidden under its sticker; mapart.js:144 "Walk-in Camping" needs zoom .6 but the default maximum is .594; hud.js:155 no try/finally; hud.js:178/:143 fps sample not reset after a hidden tab.

14. LOW — Art leftovers (read, sub-review): voidkey.js:94-104 and artkit.js:21-22 still open; clubs.js:174, :253, :282 colour swaps without easing (hue only); masters.js:820/847 fatter circles give bigger ground blobs; trip.js:209 beat fade slower.

15. LOW — Shadow pass re-keys the shared depth material 6-10 times per shadow frame (section D). Fix: one customDepthMaterial each for instanced and for skinned casters.

16. LOW — Harness: arttour, gallery and people runners can still hold the lock if OUT cannot be written.

=====================================================================
3. UNCONFIRMED SUSPICIONS
=====================================================================
- Fog glow direction (look.js:138, game.js:4520) still switches with E.sunUp in one step; the dusk pictures showed no jump, but I did not measure the fog alone.
- gfx/lamps.js: Lamp has no copy/clone support; a cloned group with a lamp in it would lose it. No caller found.
- gfx/fx.js: only the first onBeforeCompile assignment on a material is wrapped; a second one would replace it unwrapped.
- gfx/thin.js: hash keys in the last step could collide on very large shapes.
- Shop interior draws 3.6 M triangles (the city behind its walls) against 1.2 M inside the club. Not a regression that I could show.
- Triangles and textures are still over the plan in the views I ran (camp street 3.75 M, high 3.53 M; textures 383 rising to 519 over a session).
- My first combined test script hung for 5 minutes. Most likely my own bug (I deleted window.innerWidth, so the game was resized to NaN). The corrected resize test and the harness resize test both passed, so I do not hold it against the game, but a resize to a NaN size was not ruled out as a hang.
- In my hall test Phoenix stood waist-deep in the carpet after a teleport. Probably my teleport skipping the floor step; mansion.js floors were not changed by the fixes.

=====================================================================
4. NOT CHECKED
=====================================================================
- Speed: no timings at all (battery). The two PIN runs for camp-street and man still need to be done on AC with probe about 16.4.
- A real quit and relaunch for save and load (I used saveGame, then applySave in the same session; the code is the same as the live game except one guarded line).
- Lost WebGL context, real laptop sleep, real phones, Safari, Firefox, Windows.
- Low without WEBGL_multi_draw (L1), the in-game bible (M9), triangle counts of people (M4).
- Touch layout and map findings were read and computed, not run.
- The tall Phoenix beyond one smoke run; other burners; the crowd.
- Cars: the game has only bikes and art cars as vehicles; both were ridden.
- The rest of the first review's sub-review suspicions listed in the table.

Evidence (scratch folder, may be cleared on reboot): /private/tmp/claude-501/s/633665906283/scratchpad/confirm/shots/ (folders day, night, dusk, ab; sheets new-phx-0.jpg, old-phx-0.jpg, b-miscA-0.jpg, b-miscD-0.jpg, e-miscE-0.jpg, tall-phx-0.jpg to tall-phx-2.jpg); logs run1.log to run6tall.log in /private/tmp/claude-501/s/633665906283/scratchpad/confirm/.
