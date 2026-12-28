# Fable review of phases 3 to 6 (2026-12-28)

REVIEW of gfx/overhaul, 9ab55cb..8291a08 (tag gfx-phases-3-6-merged). Review only: nothing changed, committed or pushed; `git status` is clean; the two temporary `test/gfx/ud-rv*` folders I made are removed.

**Verdict:** no CRITICAL. Five HIGH, twelve MEDIUM, a list of LOW. Low, Medium and Ultra all start and play clean. The world looks like one game.

Evidence labels: **[ran]** = proved by a harness run of mine (three sub-reviews of this review included); **[read]** = reasoned from code; **[picture]** = seen in a picture. My scripts and logs are in `/private/tmp/claude-501/s/633665906283/scratchpad/review36/` (called R36 below); pictures are in `/Users/home/Documents/GitHub/phoenix-gfx/test/shots-review/` (called SR below).

---

## HIGH

**H1. Reduce flashing does not hold for Crude Awakening.** `crude.js:241-259`
- **What:** with Reduce flashing on, the blast at 140 m gives 1 flash/s over the whole picture but 2 in a quarter (limit 1) and 3-4 in smaller windows.
- **Why:** only the light and shake use `soft`/`rise`. The dome (`:257`, `uA` reaches full in 0.15 s, no `less` factor), both rings (`:258-259`, full opacity at t=0) and the `7e5` light term (`:253`, instant) ignore the setting. The dome wall passes through the camera at about 0.43-0.46 s. The file reads `window.__reduceFlash`, not `LOOKS.SAFE`.
- **Evidence:** [ran] with the flash rig.
- **Fix:** one change set, given under H2.

**H2. Crude Awakening in full mode is not safe enough (your question in item 5).**
- **Verdict:** exactly 3 in a quarter picture passes the letter of the rule, but I would not ship it.
  - The count depends on the run: 2 in mine, 3 in yours.
  - `flash.js` samples at about 30 fps, and its smallest window is a quarter picture; smaller windows gave 3-4.
  - The worst quarter goes from .07 to .78 between two frames at .30-.37 s, then dips to .63 for one frame. The plan forbids white-outs faster than 250 ms.
- **Fix (covers H1):**
  1. `:257`: ramp `uA` over 0.35 s and multiply by `(less ? .25 : B.sh ? .7 : 1)`.
  2. `DOME_FRAG` (`:176`): multiply the rim by `smoothstep(15., 90., distance from eye to fragment)` so the wall never fills the screen as it passes.
  3. `:258-259`: ring opacity times `min(1, t/.25)` and times `(less ? .3 : 1)`.
  4. `:253`: multiply the `7e5` term by `Math.min(1, t/.3) * soft`.
  5. `:246`: do not set `E.punch` in one frame; approach the target over 0.25 s, then let it decay.
  6. Read `LOOKS.SAFE.reduced` instead of the window flag.
- **Target:** at most 2 opposing pairs in any 2x2-tile window at 60, 140 and 330 m in full mode, at most 1 reduced (see M9 for the test).

**H3. Rain and blown sand fall inside clubs, shops and the home tent.** `game.js:5143`
- **What:** the new weather path returns before any indoor test, so streaks cross the dance floor whenever it rains or a storm runs.
- **Evidence:** [ran] [picture] `SR/effects/club-rain-run1.jpg`.
- **Fix:** `const inn = roofed() > .5; VFX.weather({rain: inn ? 0 : clamp(state.rain,0,1), sand: inn ? 0 : clamp(state.dust*1.2-.1,0,1)}); if (!inn) SKYW.billows(dt, state.dust, camera.position); return;`

**H4. After the burn the fallen Man hangs in the air.** `game.js:5126`
- **What:** the fall (`rotation.x = c*1.35; position.y = 10-c*8; position.z = c*6`) was tuned for the old short figure. The new one is 37.8 m tall. It ends as a rigid black beam poking out of the pavilion, head about 43 m out and 10 m above the ground. It stays that way until the rebuild.
- **Evidence:** [ran] [picture] `SR/proof2/day-man.png` (side view), `SR/proof2/night-man.png`.
- **Fix:** let it come to rest on the ground between two ramps.
  - Set `fig.rotation.order = 'YXZ'`, `fig.rotation.y = c*Math.PI/4`, `fig.rotation.x = c*1.79`.
  - Move the pivot to the deck corner: `fig.position.set(c*7.4, 10 - c*.8, c*7.4)`.
  - This puts the head about 1 m off the ground 44 m out, clear of the pavilion wall and of the four ramps at `game.js:2474`.
  - Check with a side picture; `R36/proof2/inject.js` frames it.
  - Related small item: the leg obstacles at `game.js:1076` are at x=±2.8 r .9, but the new feet stand at ±4.1; use x=±4.0 r 1.6.

**H5. A lost graphics context is never recovered: the batched world vanishes for the rest of the session.** `gfx/batch.js`, `gfx/atlas.js`, `game.js:121`
- **Scope note:** this code is older than this range. I found it through item 8 and it decides what a player sees there (see M1).
- **What:** nothing listens for `webglcontextlost` or `webglcontextrestored`. three.js restores its own objects; the raw buffers and picture arrays of the batches do not come back.
- **Evidence:** [ran] `R36/ctx/lose.js` forced a loss and restore. Before: `R36/ctx/before.jpg`. After: `R36/ctx/after.jpg`, which shows ground, sky, people and flags only, no tents, camps, city or Man, and Phoenix without wings. The log repeats "bindBuffer: object does not belong to this context" and "copyBufferSubData: no buffer" (`R36/ctx/run.log`).
- **Fix (small):** on `webglcontextlost` call `preventDefault` and show a short notice; on `webglcontextrestored` call `saveGame()` and `location.reload()`.
- **Fix (full):** a `BT.restore()` that rebuilds pages and arrays from the JS copies. This is larger work.

---

## MEDIUM

**M1. The start-up depth error (item 8).** Not reproduced: 13 instrumented starts of mine (9 warm, 4 with a fresh shader cache) had 0 link failures and no context loss, and your 6 boots were clean.

- **Facts from the log:**
  - All 40 lines are at 19.7 s, which is the first page load, a fraction of a second before the harness reloads it.
  - Four different depth programs fail, with an empty info log and both shaders compiled.
  - The only other lines are "useProgram: program not valid", a message the browser writes itself.
  - Depth programs are the only ones first linked inside that frame, because `renderer.compile` in `bigcity.js:532-540` does not cover shadow materials.
  - The moment is the first full render: all batch pages, the picture arrays and the shadow map go to the card in one frame, right after about 190 programs.
- **Most likely cause** [read], not proved: the graphics context was lost (or the graphics process stalled) during that first heavy frame. A dead context answers "not linked, empty log, error 0" until the browser has flagged the loss. That fits every line, and fits a failure of all four new programs at once with none of the 190 older ones. A genuine shader fault would be deterministic and would carry a log.
- **Second candidate:** a one-off Metal link failure under compile pressure.
- **What a player would see:**
  - If the context was lost: the picture of H5, for the rest of the session.
  - If the programs truly failed to link: three.js never relinks them, so most things cast no shadow and long false shadow bands lie across the ground. [ran, simulated] with `R36/sim/inject.js`; see `SR/depthsim/day-camp-street.png` and `SR/depthsim/day-man.png`.
- **Changes:**
  1. H5.
  2. Set `renderer.debug.onShaderError` to log, bump a suffix in the depth materials' `customProgramCacheKey`, set `needsUpdate`, and retry at most twice.
  3. In `BC.warm` (`game.js:5457`), draw one shadow pass after `renderer.compile` so depth programs link behind the loading screen, and spread the first uploads over several frames.
  4. Make the harness able to tell the two causes apart, in `test/gfx/main.js`:
     - `:39` drops console level 1, so "Context Lost" never shows.
     - The list is cut at 40 with no total.
     - `:45-48` reload page one within a second of `__game` appearing, which is exactly during the prewarm render.
     - Add a `webglcontextlost` listener and `app.on('child-process-gone')`, print totals per page, and wait for boot to finish before the reload.
     - `R36/depth/inject.js` already logs link failures with context state and can be copied in.

**M2. The quality level is applied after the world is built, so Low never gets its camp reductions.**
- **What:** `gfx/look.js:48` starts at `Q.high`. The only call of `applyQuality` is in `applySettings`, first reached at `game.js:5519`, after `buildWorld`. So `low()` in `gfx/campkit.js:31` (used at 40, 45, 68, 84, 149, 168, 204, 216) is never true, and `surface.js:53/62` always bevels with High's value.
- **Evidence:** [read]; [picture] guy lines are present on a true Low boot, `SR/lowboot/day-camp-street.png`, against G22.
- **Fix:** make `LOOKS.applyQuality(settings.gfx);` the first statement of `boot()`.
- **After the fix:** Low's bevel 0 and Medium's bevel .5 are used for the first time. Look at camp-street on both, and run worldhash on Low.

**M3. The opening jump flies the old plane.** `game.js:3391-3394`
- **What:** `dropPlaneModel()` prefers `PR.buildArtPlane()` (`props.js:334`, not restyled). The new `AF.plane` is only the parked one.
- **Evidence:** [read]; [picture] `test/shots-m4/day-plane.png`.
- **Fix:** when `!LOOKS.OLD`, use `buildPlane()` scaled 1.7. Check which fields `AF.plane` returns for door and propeller.

**M4. SWAT van signs and light bar float.** `game.js:4180-4185`
- **What:** positions come from a Box3 that includes the kit van's step, roof box and ladder. Side signs sit at x=±1.69 against a body of ±1.2; the bar is 0.23 m above the roof; the back sign is 0.17 m behind.
- **Evidence:** [ran].
- **Fix:** fixed body numbers (half-width 1.2, roof 2.98, back -3.59), or skip those parts when `o.bare`.
- **Related:** the Ranger truck bar at `game.js:1202` floats 0.10 m; lower y from 2.35 to 2.25.

**M5. Two doorways are lower than Phoenix (1.8 m).** `gfx/campkit.js`
- **What:** the bell tent door clears 1.75 m (eave and fringe, around `:192`); the cabin dome porch lantern hangs at 1.79 m (`:202`).
- **Evidence:** [ran] by raycast.
- **Fix:** no fringe over the door, lift the roof ring by 0.3 m, lantern at 2.0 m or more, or to the side.

**M6. Memory (item 3): no leak; the growth is first-visit uploads that are never released.**
- **Evidence:** [ran] `R36/mem/run.log`, `R36/mem/run4.log`; 25 places per lap.

| Point in run | Graphics process | Batch pages | Picture arrays |
|---|---|---|---|
| Boot | 2808 MB | 20 | 301 MB |
| After lap 1 | 3426 MB | 22 | 406 MB |
| After lap 2 | 3554 MB | 22 | 427 MB (several size classes full) |

- A longer run kept rising for five laps: 2816, 3308, 3381, 3443, 3566, 3622 MB.
- Geometries on the card but no longer in the scene stay flat at about 300 (8 MB), so nothing leaks per visit.
- Your first three views match the base (2777/2884/2924 MB before, 2787/2878/2883 now), so the range added almost no standing memory.
- **What keeps growing:**
  - Art car near models: 666 geometries, 189 MB in all; under 1 MB on the card at boot, +80 MB in lap 1, +48 MB in lap 2.
  - The four old art cars: 32 MB.
  - Master pieces (`game.js:4333`): 35 MB.
  - Dali figures (`game.js:2887`): about 45 MB.
  - Shop gun displays (`shops.js:218`): 49 MB.
- **Share:**
  - `game.js:4403-4404` builds every art car type twice. The copies are byte-identical: 104 MB near plus 22 MB far. Build once per type, or give the second copy the first one's geometries.
  - Shop gun displays hold 34.5 MB of identical copies; cache per weapon id.
  - Dali walkers: 17 MB of identical copies.
- **Free:** call `geometry.dispose()` on an art car's near group once it has shown its far model for a minute (three.js re-uploads on the next draw); the same for master pieces and Dali figures.
- **Also:** on Low the whole run stays at 1.66-2.05 GB.

**M7. Lake water is not drawn in `?look=old`.** `lake.js:197`
- **What:** it uses `fxFogFar` and `fxAzim`, which the old look does not declare.
- **Evidence:** [ran]: "'fxFogFar' : undeclared identifier", then invalid program.
- **Fix:** declare both with defaults when `OLD`, or branch that line.

**M8. The Temple's inner neon stays lit through and after its burn.** `gfx/landmarks.js`, `game.js:5137`
- **What:** `temple()` returns `{g, wood}` only, so `updateBurns` cannot dim the neon.
- **Evidence:** [read]; [picture] `SR/proof2/night-temple.png`.
- **Fix:** return `neon` and apply `emissiveIntensity *= 1-k` as for the Man.

**M9. `test/gfx/flash.js` measures too coarsely to guard H1/H2.**
- **What:** smallest window is a quarter picture, one distance, about 30 fps, no saturated-red check.
- **Evidence:** [read].
- **Fix:** add 2x2-tile windows out of the 96, three distances, and capture every frame.

**M10. Undefined shader maths.**
- **What:** `clubs.js:321` `pow(y-4.6, 2.)` and `:322` `pow((d-(4.4-1.4*float(i)))*3.2, 2.)` have negative bases. This is fine on this Mac and can give NaN on other cards.
- **Evidence:** [read].
- **Fix:** write `x*x`.
- **Reversed smoothstep edges** (against BUILDERS.md): `gfx/vfx.js:233`, `moon.js:262`, `clubs.js:321, 322`, `lake.js:216, 227, 269, 272`, `cinema.js:274`, `mansion.js:115` (two), `121`. Write each as `1. - smoothstep(lo, hi, x)`.

**M11. Step dust puffs indoors, and their rate depends on frame rate.** `game.js:2380`
- **What:** there is no indoor test, and the counter drops once per frame.
- **Evidence:** [ran]: puffs start when walking on the club floor (`R36/proof/run.log`, `clubWalk`).
- **Fix:** add `&& roofed() < .5`; count time (`stepT -= dt`, puff every 0.09 s).
- **Same frame-rate fault:** the turbo jets at `game.js:4765`.

**M12. Two sets of runway edge lights at the fort.** `fort.js:130`
- **What:** the old glow cubes stand at the same points as the new orbs.
- **Evidence:** [read].
- **Fix:** skip the loop when not `OLD`.

---

## LOW

**Placement and collisions**
- `game.js:2474`: the Man's new stairs are buried under the four old ramps. Keep the ramps (seeded); hide the kit stairs or match their slope. [read]
- Missing or small obstacles [ran]: airport tower base r 1.0 against obstacle r .3 (`game.js:3082`); club corner towers; stage posts; the flamingo; 78 beach boulders.
- `moon.js:312`: the gold frame bar crosses the "IN PHOENIX WE TRUST" sign; move the sign from y 11.6 to about 10. [picture]
- `fort.js` `dressFort`: paint layers are 2-8 mm apart (kerbs y .055 over lines .05; discs .052/.055/.058). I saw no shimmer from 70 m (`SR/proof2/day-fort.png`); space them 2 cm or use polygonOffset anyway. Thin stacked layers of 1.2-3 cm in the camp kit carry the same risk past 250 m.

**Colour and light**
- `gfx/batch.js:137`: vertex tints above 1 are clamped (landmarks 1.34, 1.5, 1.22; over half of the Man's and Temple's corners). Divide the tints by 1.5 and raise the material colour. [read]
- `lake.js:585`: the flamingo never glows. [ran]
- Night stadium: the Granite half and scoreboard are dark. Lighten the pool colour to about 0xbfe8ff and add a small night emissive.
- `game.js:5136`: fire intensity never falls below .12/.1, so the Man and Temple smoulder forever.
- `game.js:763`: a second glow disc at y .93 sits over the kit barrel's own.
- Flag colour comes from `pick(COSTUME)`, which includes 0x2a2a30 and gives a black flag (`SR/lowboot/day-camp-street.png`). Remap the result; do not change the pick.

**Flash rule not through SAFE**
- Camera shake at 5.9-10.7 Hz (`game.js:5209`; `crude.js:249` holds it 7 s).
- The cinema projector flicker.

**Effects**
- `gfx/vfx.js:190`: sparks rise in 60 ms.
- `gfx/fire.js:202-211`: torches are never removed, and the cap of about 31 goes by list order (39 registered).
- `gfx/fire.js:120, 178`: `performance.now()` makes fire breathe while paused.
- `gfx/look.js:205`: `lkTime` wraps every 1000 s, so rain ripples jump once.
- `gfx/weather.js:23`: `atan(d.x, d.z)` at the zenith.
- Per-frame allocations: `gfx/fire.js:136, 211`; `gfx/vfx.js:138, 212, 282`.
- `lake.js:605-607`: beach fires are glows, not torches.
- The Crude flare torch pops out past about 330-450 m.
- Test views `day-poofer` and `night-poofer` show no flame.

**Leftovers from the merge** (dead but still built or stepped)
- `game.js:1087-1096`: old Temple, totem and spire are built, then thrown away.
- `game.js:1256`: the `fxPts` seam (`FIRE.points` does not exist).
- `game.js:1304-1310`: the old fireworks cloud.
- `game.js:2350`: three 600-point dust-devil clouds.
- `game.js:3073`: the old runway canvas.
- `stadenco.js:346`: `parts.co2` / `parts.conf`.
- `clubs.js:366/421`: a 220-point cloud per club.
- Fort: an 800-point cloud.
- Mansion: `waterTex` is animated but never sampled.
- `playa.js:201`: 16 hidden glow sprites are still animated.
- `playa.js:5-6`: two imports of OLD.
- `gfx/landmarks.js:9`: unused `q`.
- `crude.js` `dress()`: an always-true `i < 8`.
- `stadium.js`: `lan`, `fires` unused.
- `cinema.js`: `(i % 2 ? glowing : glowing)`.
- `shops.js`: `G.sph.type ? ...`.
- `fort.js`: two look.js imports.

**Tooling**
- `apply-effects.py` would re-apply 8 of its 14 edits if run again; make it idempotent or delete it.

**Looks, from pictures**
- By day, near rain streaks are long white rods (`SR/mediumboot/day-rain-street.png`).
- A hard white streak patch lies on the water under the pier at night (`SR/lowboot/night-lake-dock.png`); clamp the lamp term in the loop at `lake.js:218`.
- The sandcastle is olive at night.
- Dock and speedboats are boxy.
- Cinema aisle lanterns are flat octagons.
- The fort is bare from the air by day.
- The floor under the big top is dark at night.
- Car wheels and bumpers vanish at 220 m.

---

## Causes and fixes for items you already know

- **Shop and cinema interiors, 3-4 M triangles:** nothing hides the city behind the walls (shop 3.5 M, of which 2.6 M is baked city and 0.10 M is within 60 m). Cull baked cells by the room's wall planes in `updateBakedLOD` (`game.js:378`) while inside a closed room.
- **Stadium, 25-28 ms:** 1.4 M baked triangles plus about 270k skinned in 70-80 calls. The four flood cones (`stadium.js:431`) are double-sided, additive, and lit at night even from afar; make them FrontSide and gate by distance.
- **Lake at night, +3 ms:** the 8-lamp loop (`lake.js:218`) recomputes the loop-invariant `vh` and does two normalizes and a `pow(…, 220.)` per lamp. Hoist `vh`, skip zero lamps, use 4 lamps on Medium.
- **Bus and club confetti hard to see at night:** in `gfx/vfx.js:237` the `+ iC.rgb*.22` floor sits inside `if (fxLFk.x > 0.)`. Move it out, raise the night tint at `:342` to about (.55, .32), and size x1.5.
- **Foot and vehicle dust invisible by day** (not on your list): `gfx/vfx.js:341` makes lit puffs ground x1.10. Use ground x1.28 + key x.12, a darker shade side, and bike puff alpha .28 → .4 at `game.js:2378`.
- **Burn barrels in bigcity.js, far Giant City, airport at night:** nothing to add.

---

## Checked and found sound

- **Quality levels** [ran]: a true Low boot ran 28 views with ERRORS [] at about 16.6 ms; Medium ran 12 views and Ultra 12 views with ERRORS []. Low switched late is also clean. I looked at the pictures of all three.
- **Seeded world:** hashes as required; counts of `rnd`/`R`/`pick` unchanged in `game.js`, `playa.js` and `crude.js`; kit decoration uses its own generators.
- **Shaders:** no `flat` varyings anywhere; no `discard` in shared opaque shaders. The fullest program uses 14 of 16 texture units (the batch material: batching texture, 8 arrays, env, noise, two light-field maps, shadow) [ran, `R36/units/units.js`]. Only two are spare, so one more sampler in the shared shade would break it.
- **Flashes:** fireworks (60 bursts) and the Man burn measure 0/0/1; gates and clubs go through SAFE; no new PointLight or SpotLight outside the lamp pool.
- **Merge:** burn and gas-can code against the new Man (nightburn guards, wood colour, rebuild); barrel child removal; Kenney car files are no longer loaded; the three ground textures are still used; wiring applied once; version tags raised.
- **Looks:** night rain on the merged build reads well (`SR/proof2/night-rain-street.png`). Across about 110 pictures the three tracks share one chunky, toy-like, readable style. I saw no imitation of a specific game, brand or living artist in the new work.

## Not checked

- Any machine or browser other than this M2 under Electron (Safari, Windows, integrated graphics), and the packaged app.
- Memory of the base over the same 20 views (only the first three views compare).
- Multiplayer, save and load mid-burn, the Moon trip as play, touch and controller, sessions longer than about 10 minutes.
- Likeness of characters and art pieces older than this range.
- Z-fighting beyond the distances of the test views.
- Timings: not chased, as instructed.
