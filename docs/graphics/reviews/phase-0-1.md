# Fable review, phases 0 and 1 and the merged tracks (2026-12-27)

REVIEW OF gfx/overhaul @ 1f3e263 (diff df0316c..HEAD). Nothing in the repo was edited, committed or pushed (git status is clean); the live game folder was not touched.

All code paths below are under /Users/home/Documents/GitHub/phoenix-gfx/ . My pictures, scripts and logs are in /private/tmp/claude-501/s/633665906283/scratchpad/review/ .

How I checked: 9 offscreen harness runs (High day profile, High night profile, `?look=old`, Low at 0.75x with WEBGL_multi_draw hidden, Medium, Ultra, and three experiment scripts that toggle one thing at a time and sample the finished picture), plus full reading of the gfx engine/light/sky/ground files. Three sub-reviews read the people, art and interface code; their items are marked "read (sub-review)" and I re-read the ones I rank MEDIUM or higher where noted.

One caveat on timings: the Mac went from AC to battery during my session (91%, discharging at the end) and the harness CPU probe rose from 16.7 to 18.8-20.4. The first run (22.6 ms camp street) is the clean one. Later runs show 30-35 ms for the same view; I use those only for before/after comparisons inside one run. Noise inside a run is about +-2 ms (base 30.4, repeated 34.8).

No CRITICAL finding. No console errors on High, Low (with and without multi-draw), Medium, Ultra or `?look=old`.

====================================================================
A. THE THREE THINGS YOU SAW (cause and fix)
====================================================================

3a. Stadium pitch grey-brown, red strip lost its colour (day-high, gold-high) — HIGH, confirmed by run
- Cause: gfx/shade.js:44, the far branch added in commit f9f1187. Beyond 70-120 m (`fxHand <= 0`) every surface lower than 0.72 m is mixed toward the dust colour by `(1 - smoothstep(0, .72, fxW.y)) * fxDust.x`, with no test for which way the surface faces. The near branch (shade.js:76-77) and the old fx.js both multiply by `(1 - up)`, so flat ground-level things are spared; the far branch forgot it. The pitch is a plane at y 0.06 (stadium.js:245), so it is repainted about 76% dust.
- Proof: pitch pixel from 532 m = rgb(173,168,140). Same frame with fxDust.x forced to 0 = (82,138,94) green. From 107 m with dust on = (68,139,64) green. So it also pops as you cross 70-120 m.
- It hits every flat low thing seen from far: pitch, the red strip, painted ground art, carpets, low decks.
- Fix: multiply the far-branch dust by `(1. - clamp(n.y, 0., 1.))` using the world normal (as the near branch does), or skip it when the normal points up.

3b. Mansion interior hazy; Phoenix's feathers duller (day and night) — MEDIUM, confirmed by run
- Night cause: the mansion is not "indoors". game.js:5372 `indoors()` only reads TENTS (club, shop, tent). In the mansion TENTS.cur is false and TENTS.light is 0 while `inHomeTent()` is true, so `CL.update(..., indoors())` never mutes the street light pools. Measured in the mansion at night: median luminance 93 with pools, 59 without (+57%), p95 170 against 123. That flat lift is the haze.
- Night fix: make indoors() return 1 in the mansion (use inHomeTent(), with the same ease-in as TENTS.light).
- Day cause: gfx/shade.js:94-96. Everything not lit by the key gets `mix(albedo, grey, .38) * fxShade * (1 - fxLit)`. Indoors everything is in shadow, so every surface is desaturated 38% and tinted with the shade colour (#4c538d at 13:00), with no occlusion. Measured: shade term off moves the frame mean from (117,118,140) to (104,104,109), which is +31 blue, and p5 from 39 to 32. Feathers in shade become maroon for the same reason (orange, desaturated, times blue-violet).
- Day fix: pass the indoors value to the shader and inside cut fxShade by about half and warm it toward the bounce colour; lower the .38 grey mix to about .15 for people and Phoenix (hero family) so saturated costume colours survive in shade.

3c. Night on open ground flat and milky (temple, artcar, esplanade); night-high fine — HIGH, confirmed by run
- Cause: three warm layers are added on top of the indigo ground exactly where a third-person camera looks, and warm cream on saturated indigo gives grey-mauve.
  1. Phoenix's own lantern (game.js:177 and :4512: 15 cd, range 12, 4.6 m above the head). It is the largest single factor. Ground region with everything: esplanade (78,70,118) saturation .41; with only the lantern off (59,58,116) saturation .52. At the Man (83,75,122) to (65,63,120). At the temple (95,77,114) to (84,67,112).
  2. The light pools: with every real lamp off the ground is still (58-63, 58-60, 112-116); with pools off as well it is (39,52,113), saturation .66. That last one is the designed indigo.
  3. The Crude Awakening flare: crude.js:137 creates it with range 0 (infinite) and crude.js:308 sets about 9,000 cd. gfx/shade.js:184 now applies the wrap ramp to every light, not only the sun, so a lamp at grazing angle still gives about 6% instead of about 0. Measured: the flare alone lifts temple ground 157 m away by 8 red. citylights.js:33 also adds it again as a 90 m pool at strength .9.
- Also: gfx/ground.js:45 `c += gPoint` adds lamp light without the crack pattern, the cracks only exist within 46 m and inside a noise mask (ground.js:41), and the normal map is scaled to .32 at night (game.js:948). So the lit patch has no texture, which is the "flat".
- Why night-high is fine: from above the lantern covers a tiny part of the frame and the pools read as separate pools.
- Fix, in order of effect: (1) lantern: lower it to about 2.2 m, range 7-8, intensity about 6-8, so it is a small pool at Phoenix's feet and not a disc over the whole foreground; (2) in ground.js multiply gPoint (and the pool term on line 46) by the crack pattern and tint lamp light on the ground toward the night ground hue; (3) give the flare a range (about 140) and use plain `max(dotNL, 0)` or a much weaker wrap for point lights in shade.js:184; (4) do not pool a light that is also a real light (citylights.js:33), or drop the real one; (5) lower pool strength on open playa so the indigo stays the darkest large shape, as the plan says.

====================================================================
B. OTHER VERIFIED FINDINGS, most severe first
====================================================================

HIGH

H1. Speed: over the limit, and the bottleneck has moved to the graphics chip. Confirmed by run. See section C for the places.
- Clean run, camp street by day, High, 2160x1350: 22.6 ms (limit 22, target 20), p95 55.5, 611 calls, 4,443,128 triangles (plan budget 3.2 M; before the overhaul 2.47 M), 386 textures (budget 250). Night with the profiler on: 25.1 ms, 4.19 M triangles, 7 point lights lit (budget 5). Ultra night at the Man: 27.7 ms (budget 33, passes). Medium night at the Man: 17.8 ms (budget 17).

H2. Muzzle flash light breaks the flash rule (not introduced by this change, but the rule is in BUILDERS.md). Read, and I re-read it.
- game.js:3637 sets W.mlI = 1 on every shot, :3598 decays it, :3644 sets the PointLight to mlI * (2 + night * 8). Weapons fire at up to 7, 8, 9, 12 and 22 shots a second (weapons.js rates). Nothing reads SAFE or Reduce flashing. Ten times stronger at night.
- Fix: drive the light from SAFE: one eased swell per burst (hold while firing, cap at SAFE.hz), amount through SAFE.amount().
- Same family, lower severity, all read (sub-review): weapons.js:653 gun glow (`fast = def.auto && def.rate > 3`, no gun reads __reduceFlash); artcars2.js:637 Pixel Quilt 8.1 hard steps a second; weapons.js:928 and :1012 glitter and beam-ring flicker; game.js:5238 Ranger dot hard blink 1.9 Hz; index.html:77/84 loader end flash ignores Reduce flashing; phoenix.js:196 feather flicker not through SAFE; artcars2.js:393/436 Golden Kiss saturated red pulse; crude.js:308 the 9,000 cd flare is multiplied by a new Math.random() every frame (+-15% at frame rate, unsmoothed).

MEDIUM

M1. The warm side of the dusk sky jumps to the moon's side. Confirmed by run.
- gfx/sky.js:21 `step(.9, uNight)` switches the azimuth reference from sun to moon in one step while the dusk colours are still on. Sky top-right went (138,81,149) at 18:28 to (162,82,114) at 18:34. test/shots-after/dusk-high.png (18:42) has the warm horizon on the moon side. gfx/look.js does the same hard switch for the fog's sun direction (`E.keyDir` flips at elev -.05).
- Fix: keep the sun azimuth until the palette is at NIGHT (about 20:15), or cross-fade both over that span.

M2. Memory is above the plan and has no baseline. Confirmed by run.
- After about ten teleports: batch 23 pages, 5,707 shapes, 15.8 M vertices (roughly 500-630 MB of vertex data; gfx/batch.js:18 allows 40 pages, about 1.4 GB). Picture arrays 368 MB (budget 300; the CAP table in gfx/atlas.js:9 allows about 790 MB). 476 live textures (budget 250). GPU process 3.0-3.9 GB, growing 3289 to 3903 MB inside one run. The `?look=old` run on this branch is also 3.2 GB, so I cannot say how much is new.
- Fix: measure df0316c once with the same harness; lower MAX_PAGES and the sweep age (batch.js:177, 900 frames) so far shapes are released sooner; lower CAP for the 512 and 1024 classes.

M3. Moon trip freezes Phoenix. Read, re-read by me.
- game.js:5377: the `MOON.away()` early return comes before `PEOPLE.update`, so feathers and face stop for the whole trip (visible in test/shots-after/night-moon.png: wings fixed open). Fix: call PEOPLE.update before the return.

M4. People are heavier than the plan. Computed in Node (sub-review).
- Hero median 10.2k triangles, max 14k (plan 6-8k); mid 3.2k (2.5k); Phoenix about 17k. Fix: the `seg()` factors in gfx/peoplekit.js (about .60 hero, .35 mid).

M5. Phoenix disappears for one frame, then shows the far model, on every outfit change and after 900 hidden frames. Read (sub-review): gfx/people.js:699/720/724, gfx/phoenix.js:211. Also feather programs are destroyed and recompiled on each outfit change (phoenix.js:211/232, game.js:1791) and mid/far geometry is not freed until dispose (people.js:720/724).

M6. Minimap work every frame. Profile: drawMinimap 0.41-0.47 ms a frame plus drawMap 0.13 (measured); details read (sub-review).
- gfx/mapart.js:30 sheets are 2048² CPU canvases copied each draw; about 367 canvas calls per draw; all 46 art cars drawn with no distance check (game.js:5231, mapart.js:132); a new Path2D clip and a 962 m dashed rail per draw. Fix: draw the static sheet once into a GPU canvas, skip cars outside the minimap radius, redraw at 15-20 Hz.

M7. First launch plays the intro film before Reduce flashing is offered (game.js:5459). Read (sub-review).

M8. Touch layout. Read (sub-review): #wantedbox and .tag share one spot (gfx/ui.css:426/430); `body.touch #botc` gets a negative width at 390 px portrait (ui.css:438 against :468); speedo sits behind Phone/Map on small touch screens (ui.css:441/468).

M9. The in-game Game Bible still shows the old art. Read (sub-review): root `bible/` was not rebuilt (`docs/bible/build.sh --game` not run), so it still lists "Cubist Bull ... After Pablo Picasso", "Mustache Mobile", "Infinity Pumpkin" and old models.

M10. Art pieces that lost motion or placement when baked. Read (sub-review): dali.js:112 Tea Camel shin baked static (needs `anchors: legs.flatMap(l => [l.th, l.sh])`); dali.js:164 Oracle Radio box baked static (`anchors: [box, ...waves]`); artcars2.js:857 Cloud Commuter driver seat and dancer 0 sit inside the boiler; masters.js:820/847 collision circles too small for the Whale and Standing Puddle; artcars.js about :687 Faces of the Playa: one eye stuck shut, the others never blink.

M11. Dusk has no form (art, but it is a shader fact). Confirmed by picture at 18:12 and 18:32 (/private/tmp/claude-501/s/633665906283/scratchpad/review/shots/street_1812.jpg, street_1832.jpg): every tent face is the same pink. The key is faded to .02 and the shade fill varies only by `.74 + .26 * n.y`. The inversion I suspected (shade side brighter than key side) does not happen; it is flat, not inverted. Fix: after sunset keep a weak directional term from the afterglow side (west) in the fill.

LOW

L1. Low without WEBGL_multi_draw works with no errors and a correct picture, but draws 1,272-1,471 calls and takes 16.3-17.0 ms at 0.75x (Low budget 400 calls, 15 ms). Confirmed by run. Only matters on browsers without the extension.
L2. Test evidence: test/shots-after/night-club-inside.png shows Phoenix on a roof, and night-shop.png has the camera inside a wall, so neither interior is on record. My own grabs show both interiors render well (club.jpg and shop.jpg in the scratch shots folder). Fix the two views in test/gfx/views.json (place again after the club has loaded; shop camera `0,.12,5` with heading s.rot).
L3. Harness: if OUT cannot be written, test/gfx/main.js throws and Electron stays up holding the lock. (One sub-review hit this and stopped its own process.)
L4. Reversed-edge smoothstep is undefined in GLSL and may differ on Windows/ANGLE-D3D and Firefox. Read: gfx/shade.js:62 and :107, gfx/sky.js:32, 33, 38, 57, gfx/people.js:570. Write `1. - smoothstep(lo, hi, x)`.
L5. Safari 16.0-16.3 cannot parse gfx/hud.js:29 (regex lookbehind), which stops the whole HUD module. Read, re-read by me. Also `roundRect` without a fallback: stadenco.js:103, artcars2.js:699 (Safari before 16, Firefox before 112; throws 12 times a second and shifts the seed order).
L6. Quality change needs a reload for pictures: game.js:5433 passes `low` once at init, gfx/batch.js:257 fixes the atlas scale. Low to High keeps half-size pictures; High to Low keeps full size. gfx/atlas.js:65 `(div > 1 ? 1 : 1)` is a no-op. Read.
L7. gfx/people.js:662 `BONES.slice(1, 22)` drops `toesr` from 8 new clips (toesl is kept). Read, re-read by me.
L8. gfx/citylights.js:28 the list of fire lights is taken once at init; lights created later are never pooled and removed ones stay. Read.
L9. Map lost things: lake whirlpool and dock, "WALK-IN CAMPING" label, burnt Man/Temple marks (lake.js:1145 drawLayout no longer called; gps.js:177-178). Map panel rebuilds 198 rows of inline SVG every 1.5 s (gps.js:490/475). HUD clock runs while hidden (hud.js:132/143). Read (sub-review).
L10. Smaller, read (sub-review): SWAT signs 2 extra calls each and a PlaneGeometry never freed (game.js:4115); all Rangers/SWAT share one seed (people.js:471); `kind: o.kind || 'rogue'` (people.js:706); PEOPLE.update runs while paused; voidkey.js:94 is 33 meshes; gunkit.js:76-84 an uncached 512² canvas per gun; artcars.js about :320 Starry Night Express missing glowM; artkit.js:21 `initKit` is module-global and shared by modules that load at the same time; weapons.js:655 steady glow does not follow the muzzle; masters.js:937 caterpillar crawls tail first; poofers misplaced artcars2.js:786/643; `frustumCulled = false` instanced meshes dali.js:235, masters.js:934/952; ui.css:385/387 `.eco-pic` twice; ui.css:454 `:has()` in a mixed selector list; menu.js:56 matchMedia per frame; check.sh does not cover index.html/css tags and the ui.css link has no retry; STORY.md:140 and docs/armory.html:184/466 old blaster names.

CHECKED AND CLEAN
- `?look=old` works (old Phoenix, old ground, no errors; picture in the scratch `old` folder).
- No `flat` varyings. The only `discard` in gfx/batch.js is in the separate cut-out and see-through-circle materials, not the shared opaque one.
- Cache tags: every changed module's tag was raised; no importer mismatch.
- No lit custom-shader material is missing the shared uniforms (0 found at run time).
- Seeded order in makeCharacter is identical; art ids unchanged (sub-reviews). Reduce flashing reaches CSS and JS and persists; CSS animation rates are within limits; ui-behave.js passed 30/30.

====================================================================
C. SPEED: where the time goes
====================================================================

The frame is now limited by pixels, not by the main thread. Proof (camp street, one run): 1.5x 30.4-34.8 ms, 1.0x 23.4, 0.75x 20.8. Hiding every skinned and instanced mesh cut main-thread time from 18 to 12 ms and did not change the frame time. The clean profile has 5.25 ms of idle per frame. (The plan's baseline said the opposite: lowering resolution barely helped.)

Measured to matter:
1. Fifteen PointLights are in every lit pixel's loop, day and night, two of them lit by day. Hiding them: 33.6 to 29.3 ms by day, 34.9 to 30.7 at night (about 4-5 ms). They are: game.js:177 lantern, :1157 art-car spots, :1236 burn lights, :1857 poof light, :3491 muzzle light, :4449 the five pool lights, crude.js:137 and :170, stadium.js:396, story.js:248, artkit.js:243. fx.js:77 skips only the last step for unlit ones. Fix: route every occasional light through the five-light pool so the count stays at 5-6, and turn the stadium, Crude and burn lights into light-field pools only.
2. Sun shadow: off gives 30.4-34.8 to 26.7 ms (4-8 ms). game.js:120 uses PCFSoftShadowMap, which is 9 lerped taps = 36 depth reads per lit pixel. Fix: PCFShadowMap or a 4-5 tap filter of your own in shade.js; the look is stylised already.
3. Triangles: 4.44 M against 3.2 M. The plan estimated +25-40% from bevels; the real rise is +80%. Fix: bevel threshold on High from .15 m up, no bevel on far tiles, and the people `seg()` factors (M4).
4. No depth pre-pass and batch rows are drawn in storage order (gfx/batch.js take1/part), so covered pixels pay the full shader (15 lights, 36 shadow reads, 2 cloud reads, 3 surface reads, 2 pool reads). Fix: sort rows coarsely front to back per page, or a depth-only pass for tents and buildings (one multi-draw per page).

Measured NOT to matter (each within noise when switched off): contact shade pass, surface detail (gradient only), cloud shadows, bloom, fog light reads, light field. Do not cut these for speed.

Main thread, ms per frame from the clean profile (total 13.1 inside the frame callback):
- gfx/walk.js:70 step 2.3 (self 0.96); game.js:353 fastUMW 1.1; gfx/batch.js:223 take1 1.7, :232 part 1.0, feed in walk.js:106 1.6.
- bigcity.js:366 lod 0.75-1.0 (standInStep :548, flattening :180) and batch.js:179 shapeOf 0.47 (store :137, release :191): still building stand-ins and uploading shapes while standing still, inside the measured window.
- three's own path for about 600 unbatched calls: 4.2 ms at night (transparent 28-124 materials, skinned 14-33, instanced 39-58, shadow meshes 15-30).
- Shadow pass 0.7, minimap 0.5-0.6, garbage collector 0.56 by day and 1.0 at night (per-frame allocation, for example `_h.clone()` in batch.js:86).

====================================================================
D. SUSPICIONS I COULD NOT CONFIRM
====================================================================
- Something invalidates materials every frame at night: three's getParameters costs 0.28 ms a frame standing still. I did not find which material.
- Changing quality at runtime (High to Low and back) was not run; my runs start at their level. applySettings disposes the scene target and toggles sun.castShadow, which recompiles everything.
- The batch shader uses about 14 of the 16 guaranteed texture units (8 picture arrays, rows, noise, 2 light fields, shadow, environment). One more sampler could fail on phones.
- Soft particles read last frame's depth (gfx/post.js); if contact shade were ever on without MSAA this is a feedback loop.
- gfx/vfx.js `cells` map never frees entries on its 1024² sheet.
- gfx/walk.js short child list could miss an object added during a render.
- The slowdown from 22.6 to 30-35 ms over my session is most likely the Mac going onto battery and warming up (CPU probe rose too), not the game; I did not prove it.
- From the sub-reviews: #mm canvas kind against mapCanvas; icon caching if an SVG fails; fly/glide key hints may not show; game.js:4795 Ranger light bar 3.2 Hz hard switch; hero/mid slot flicker; `cull: false` ignored except for the first Phoenix; artFoot footprint with baked cars; about 300 calls for 26 Mirage walkers; a flat violet quad at the left of day-artcar.png.

====================================================================
E. ART DIRECTION, ordered by how much each would improve the picture
====================================================================
1. Night ground near the camera: make the indigo the darkest large shape again and the lantern a small textured pool (fix 3c). This is the biggest gap between night-high (excellent) and every ground-level night view.
2. Far dust on flat things (fix 3a): the pitch and painted ground are the colour accents of every aerial view.
3. Day shade colour: cast and blob shadows are saturated violet paint (gold-esplanade, gold-camp-street) and interiors get a lavender veil. Lower the shade saturation by day, add warm ground bounce into shadows near the ground, keep costume colours saturated in shade (fix 3b).
4. Day ground: #E0BE8B reads honey yellow and saturated; the plan asked for a quiet cream (#E9D7B4). The crack plates read as hexagonal paving stones at walking distance; make the net finer, less regular, and lower its contrast.
5. Dusk form: give tents and people a weak west-side key after sunset (M11) and fix the sky's warm side (M1). Dusk is the prettiest palette and currently the flattest lighting.
6. Mansion at night: once pools are muted indoors, add one or two warm practical lamps so the room has its own light instead of none.
7. Unlit neon by day ("DUST IS LOVE / WELCOME HOME") shows as pale ghost letters in the sky; give off-state tubes a solid dark tube colour.
8. Day storm (day-storm.png) is a flat beige; a darker ground band under the dust front and less fill would give it weight.
Day and night equally: night aerials and the burn are the best pictures in the set; day street level is clean but the yellow ground and violet shadows fight each other; night street level is the weakest.

====================================================================
F. NOT REVIEWED
====================================================================
- Real Safari, Firefox, Windows and touch devices: portability items are from reading only.
- A true before/after for memory and for per-view timing on df0316c (I ran only this branch).
- Switching quality, resizing the window, sleep/wake and save/load at runtime; the Moon trip was reviewed by reading only.
- Most of game.js outside the changed hunks; the sculpting code in gfx/people.js and peoplekit.js beyond the sub-review; each art module's geometry in detail; docs/bible data; the intro film and teaser.
- gfx/walk.js correctness was checked by reading and by the runs showing no errors, not by a dedicated test.
- Views I did not run myself on Low/Medium/Ultra beyond the Man and camp street at night.
