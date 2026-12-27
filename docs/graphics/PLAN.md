# Phoenix in the Dusty City: the graphics overhaul plan

Written 2026-12-26 against `main` at `df0316c`. A plan only: nothing in the game has been changed.
Designed by Fable; to be built by Opus builders, one item at a time, on a separate branch.

Contents: 1 Summary for the owner · 2 Art direction · 3 Baseline (measured) · 4 The work (52 items in 9 phases) · 5 Performance budget · 6 Schedule, ownership, branch, reviews · 7 Risks and owner decisions · Appendices (harness, replacement art, flashing inventory)

---

## 1. Summary for the owner

**The idea in one line:** the game should look like its own loading screen come to life. That screen (the orange phoenix over violet hills) is the best-looking picture in the game today: bold shapes, warm light, violet shadows, nothing grey. The plan calls this look **Painted Dust** and applies it to everything, by day and by night.

**What the game looks like afterwards**

- **By day.** A pale cream playa under a deep blue sky, with long soft **violet** shadows instead of grey ones. Tents and shade cloths are real fabric: they sag, they have seams and stripes, and they **glow when the sun is behind them**. Nothing is a bare box any more: every edge is rounded and catches the light. Cloud shadows drift across the city. Colour is saved for what people brought to the desert (flags, art, costumes, cars), so the city pops against the quiet ground.
- **At golden hour.** The whole city turns apricot and plum. Dust hangs in the air and the low sun streams through it. Shadows stretch across the Esplanade. String lights and lanterns come on one district at a time while the sky is still pink.
- **At night.** Night is no longer "black with one yellow circle around Phoenix". A visible blue **moonlight** shapes every tent and person, and **every light in the city throws its own colour on the ground**: pink under a sound camp, amber under lamp posts, cyan beside the Man, moving pools under the art cars. Tents glow from inside like paper lanterns. Lasers and beams show in the haze. Phoenix is a walking lantern, but you can still see Phoenix: the wings no longer burn out into a white blob.

**What changes most**

1. **Light and air** (Phase 1). One piece of shared shader work changes every object in the game at once, day and night. This is the biggest visible jump and it comes first.
2. **People and Phoenix** (Phase 2). The ball-headed block people are replaced by an original cast in one style, with faces, hair and real costumes. Phoenix becomes a proper bird-person hero, designed to be read from behind, since that is how you see Phoenix all game.
3. **The city itself** (Phase 3): tents, shade, vans, bikes, the Man and the Temple are rebuilt in the new style.
4. **Art and art cars** (Phase 4): every car gets a better finish, and the pieces that imitate living or recently dead artists are replaced by original designs before the public release.
5. **Fire, paint, dust, lasers** (Phase 5), then **clubs, lake, Moon, Fort and the rest** (Phase 6), and a **lighter, better-looking HUD, map and start screen** (Phase 7).

**Two honest findings from measuring the game on this MacBook Air**

- On High the game runs at **28 to 55 frames a second** today, and the limit is not the picture quality: it is the *number of separate things* the computer is asked to draw (800 to 1,900 per frame). So the plan starts with a "diet" that makes the game faster first, and then spends part of that saving on the new look. **The overhaul must end up faster than today, not slower.**
- The game keeps about **1,500 small pictures** (signs, paintings, labels) in memory separately. That is a risk for phones and older laptops. Packing them into a few big sheets is part of the diet.

**It stays in three.js, in the browser.** The game is one web address, nothing to install, and the multiplayer plan depends on that. A stylised look does not need Unreal; it needs art direction. Moving to Unreal would mean rewriting about 30,000 lines of working game.

**Safety for a public release is built in:** a rule that no light flashes more than 3 times a second, a "Reduce flashing" setting, and original replacements for the art that copies named artists.

**You decide eight things** (section 7). Each has a default, so the builders are never blocked.

---

## 2. Art direction: "Painted Dust"

One sentence: **a hand-painted festival diorama, lit like an animated film: chunky rounded shapes, painted gradients instead of photo textures, coloured shadows, and light you can feel in the air.** It is an original look. It must not borrow the characters or designs of any game or film.

Why stylised and not realistic, in three lines: (1) the game's own best frames (loading screen, night neon) are already stylised; (2) a realistic look needs photographed materials and far more geometry than a browser game with 28,000 tents can afford; (3) the story is "colour against the Beige Baron", so colour and shape should carry the picture.

### 2.1 Shape language

| Rule | Numbers a builder can use |
|---|---|
| **Big, medium, small.** Every object has one big shape, two or three medium ones and a few small accents. No even sprinkling of detail. | Small accents cover under 15% of the surface. |
| **Chunky and rounded.** No knife edges, no bare boxes. | Bevel radius 4 to 8% of the smallest side, clamped 2 to 15 cm. Poles at least 9 cm thick. |
| **Slightly wonky.** Hand-built, sun-warped, never CAD-perfect. | Taper 3 to 6%, lean 1 to 3 degrees, tarps sag 4 to 8% of their span. |
| **Silhouette first.** Every landmark, art car and character must be recognisable as a black shape. | Check: fill the object black on white at 64 px tall. |
| **People** are about 3.3 heads tall, with large hands and feet, a clear neck, and big eyes. | Head height 0.52 m of a 1.75 m figure. |
| **Phoenix** reads from behind: crest, wing rows and tail fan make three stacked shapes. | Crest 0.45 m, folded wings to mid-calf, tail fan 0.8 m. |

### 2.2 Colour scripts (the palette per time of day)

Game clock hours. The builder stores these as keyframes in `gfx/look.js` and interpolates; nothing else in the game may hard-code a sky, fog or light colour.

| | Dawn 04:30–07:00 "peach and mint" | Day 09:00–16:00 "cream and cobalt" | Golden 16:30–18:00 "apricot and plum" | Dusk 18:00–19:30 "rose and indigo" | Night 20:00–04:30 "indigo and lantern" |
|---|---|---|---|---|---|
| Sky, overhead | `#5B7FD9` | `#2A6BD8` | `#3B4FA8` | `#1E2A78` | `#070B2A` |
| Sky, horizon (sun side) | `#FFC9A8` | `#CFE3F2` | `#FFB36B` | `#FF7A59` | `#1A2456` |
| Sky, far side | `#BFA8F0` | `#BCD5EA` | `#C99AD6` | `#C76BA8` | `#141B4A` |
| Key light (sun or moon) | `#FFD0B0` | `#FFF1D6` | `#FF9A4A` | `#9B8CFF` (sky glow) | `#8FB2FF` (moon) |
| Shadow colour | `#7E86C9` | `#6E78C8` | `#6A3D8F` | `#4A3F9A` | `#1B2350` |
| Bounce from the ground | `#F4D9C4` | `#F2D9B0` | `#FFC08A` | `#8A6FB0` | `#232B5C` |
| Haze / distance | `#E8C7C9` | `#C9DCEB` | `#F2A772` | `#6F5A9E` | `#18204A` |
| Playa in light | `#F1D5C2` | `#E9D7B4` | `#F6C48A` | `#7D6AA6` | `#3A4674` |
| Playa in shadow | `#B9A6C6` | `#B7A6C4` | `#8A5A9A` | `#4B3F7C` | `#1C2247` |
| Edge light (rim) | `#FFE3CF` | `#DCE6FF` | `#FFD9A0` | `#FF9FB8` | `#7C8CFF` |

Special states: **dust storm** haze `#D8BE94` (day), `#4A3F4F` (night). **Burn night** key `#FF7A2A`, shadows `#2A1038`, embers `#FFD23F`. **Rain** uses the day row at 70% saturation with haze `#A9B6C6`.

Accent colours (the brand set already in `index.html` and `NEONS`): pink `#FF4FA8`, cyan `#46F1FF`, sun yellow `#FFD23F`, lime `#B4FF39`, violet `#9B6BFF`, flame `#FF6B35`, mint `#2EE59D`. Lantern warm `#FFB35A`. Phoenix: `#FFD23F → #FFA02E → #FF6B35 → #D7263D → #5A1E4A` (root to feather tip).

Two rules that hold at every hour:

- **Shadows are never grey or black.** They take the "Shadow colour" row.
- **The ground is the quiet shape.** Low saturation, so everything people brought to the desert stands out against it.

### 2.3 Materials: six families, nothing else

No photo textures except the existing cracked-mud detail on the playa. Every surface belongs to one family, and each family is drawn by shared shader code (item G12), so a builder picks a family and a colour and gets the look.

| Family | Looks like | Roughness / metal | Painted detail (made in the shader) |
|---|---|---|---|
| **Canvas** | tents, tarps, flags, costumes | 0.9 / 0 | weave up close, seams every 1.2 m, sun-fade on top, **lets light through** |
| **Painted wood** | signs, furniture, the Man, the Temple | 0.75 / 0 | grain streaks along the long side, worn edges lighter |
| **Gloss paint** | art cars, vans, bikes, blasters | 0.25 / 0.1 with clear coat | two-tone tint toward the edges, dust on the lower third |
| **Bare metal** | poles, trusses, chrome | 0.2–0.4 / 0.9 | brushed streaks, dust in the creases |
| **Soft** | skin, fur, feathers, foam | 0.6 / 0 | soft edge glow (fuzz), no sharp highlight |
| **Glow** | neon, LEDs, bulbs, fire | emissive | hot core, coloured halo, never flat white |

All families get: a top-to-bottom gradient (8 to 12% darker toward the ground), broad brush variation (plus or minus 6%), and the existing playa-dust band.

### 2.4 Lighting rules

1. **One key, one fill, one rim.** Sun or moon is the key. The fill is the sky and the ground bounce, in colour. The rim is the opposite sky colour on edges.
2. **Soft terminator.** Light wraps a little past 90 degrees (wrap 0.25) with a smooth band, never a hard toon step.
3. **Bounce.** The playa bounces warm light up: the underside of every shade structure and chin is lit warm by day.
4. **Fabric glows.** Canvas between you and the sun is brighter and more saturated than canvas in shade.
5. **Value before colour.** By day the playa is the lightest large shape; at night it is the darkest large shape but never black.
6. **Exposure and tone.** Neutral tone mapping (keeps saturated paint colours true) plus the grade. Bloom only on Glow.
7. **No lens tricks as decoration.** Constant chromatic aberration is removed (it blurs edges and the HUD). Grain stays at the level needed to hide banding.

### 2.5 Night rules (night is an equal half of the game)

1. **Nothing outdoors is black.** Moon-facing surfaces sit at about 18 to 22% brightness, moon-shadowed ones at 8 to 10%, and no outdoor pixel is darker than about `#0E1230` unless it is a deliberate silhouette against the sky.
2. **The moon is a real key light**: colour `#8FB2FF`, one soft shadow, from a fixed high angle so it rims the city.
3. **Every light source owns a pool of its colour on the ground** and on nearby walls and people (item G10, the light field). Pools overlap and mix. Phoenix's own pool is one of many, 9 m wide, not the only light in the world.
4. **Districts have a colour.** Sound camps pink and violet, the Esplanade amber, the Man cyan, the Temple warm white, the lake teal, the Fort green and magenta. You can tell where you are by the colour of the air.
5. **Haze carries light.** Distance fades to `#18204A`, which is *lighter* than unlit objects, so far tents read as dark shapes on a lighter ground haze; near lights lift the haze around them.
6. **Tents are lanterns.** Canvas glows from inside, brightest near the door and the lantern, in the tent's own colour.
7. **Glow has a shape.** Bloom is capped so a glowing thing keeps its outline. Phoenix's feathers glow at the root and fade to dark tips.
8. **Flashing is limited** (item G38): nothing alternates faster than 3 times a second.

### 2.6 Do and don't

| Do | Don't |
|---|---|
| Round and bevel everything | Leave a raw `BoxGeometry` visible within 40 m |
| Use the colour script for every sky, fog and light colour | Hard-code a light colour in a module |
| Paint detail in the shader by family | Add photo textures or new downloaded textures |
| Give every glowing thing a pool on the ground | Add a new real `PointLight` for decoration |
| Build new decoration with its own random generator | Add or remove an `rnd()` / `R()` / `pick()` call in an existing world builder |
| Keep internal ids (`type:'warhol'`, weapon ids, outfit ids) when renaming art | Rename ids that saves or multiplayer rooms store |
| Design original characters, cars and art | Copy a recognisable character, creature or artwork from any game, film or living artist |
| Check every change by day **and** by night | Sign off an item from a daytime screenshot only |

---

## 3. Baseline: measured 2026-12-26

### 3.1 Machine and method

- **Machine:** MacBook Air `Mac14,2`, Apple M2 (8 CPU cores, 10 GPU cores), 16 GB, built-in 2560 × 1664 display. macOS 14.6.
- **How:** offscreen Electron 33 (Chrome 130, WebGL 2 through ANGLE/Metal), window 1440 × 900, **High**, resolution pinned at 1.5× = **2160 × 1350 pixels** (what High uses on this laptop), frame cap 60. No window was opened. Harness: `tools/gfxplan/` (appendix A). One Electron at a time.
- **Measured:** frame time (median and 95th percentile over about 2.6 s), draw calls and triangles per frame (`renderer.info`, whole frame including the shadow pass), and a split of where the time goes. **Estimated:** anything marked "est.".
- **Caveat:** offscreen numbers are not the same as the Phoenix app's window. I was not allowed to open a window, so the real-window frame rate is **not verified**. The older note in REVIEW.md ("30–43 fps offscreen") matches what I measured.

### 3.2 The table (High, 2160 × 1350)

| Viewpoint | Day 13:00 ms (p95) | fps | calls | triangles | Night 23:00 ms (p95) | fps | calls | triangles |
|---|---|---|---|---|---|---|---|---|
| Phoenix close-up (in the mansion) | 25.0 (35.8) | 40 | 1,146 | 1.26 M | 27.4 (34.5) | 36 | 1,119 | 1.25 M |
| Camp Lost Unicorn | 23.4 (27.7) | 43 | 886 | 1.05 M | 25.3 (32.1) | 40 | 916 | 1.06 M |
| Camp street, 4:15 & Cosmos | 28.4 (32.9) | 35 | 1,710 | 2.47 M | 28.5 (34.1) | 35 | 1,552 | 2.27 M |
| Burners close-up, sound camp | 29.1 (36.6) | 34 | 1,672 | 2.41 M | 29.6 (35.1) | 34 | 1,596 | 2.31 M |
| Esplanade, 3:30 | 23.0 (26.7) | 43 | 805 | 1.24 M | 23.2 (27.0) | 43 | 760 | 1.18 M |
| Center Camp | 24.2 (29.6) | 41 | 808 | 1.25 M | 24.6 (29.9) | 41 | 787 | 1.20 M |
| The Man | 28.8 (32.7) | 35 | 1,378 | 2.06 M | 31.4 (34.4) | 32 | 1,525 | 2.22 M |
| The Temple | 25.4 (27.4) | 39 | 973 | 1.44 M | 26.2 (28.4) | 38 | 995 | 1.42 M |
| Art car (by the Temple) | 24.9 (27.4) | 40 | 1,129 | 1.32 M | 24.8 (26.8) | 40 | 942 | 1.16 M |
| DJ Stadenco's bus | 24.3 (26.0) | 41 | 639 | 1.13 M | 24.3 (26.7) | 41 | 620 | 1.04 M |
| Club Underglow, inside | 22.9 (27.2) | 44 | 1,061 | 2.06 M | 23.5 (27.5) | 43 | 1,066 | 2.07 M |
| Deep playa art | 23.1 (26.4) | 43 | 806 | 1.06 M | 25.2 (30.5) | 40 | 815 | 1.16 M |
| Giant City, 4:15 & Lantern | 24.6 (29.9) | 41 | 1,797 | 3.95 M | 23.2 (26.8) | 43 | 1,547 | 3.75 M |
| Oasis Lake beach | 18.2 (20.8) | 55 | 562 | 0.85 M | 18.7 (21.4) | 53 | 586 | 0.85 M |
| Skyline, camera pulled back | 24.1 (25.9) | 41 | 841 | 1.42 M | 24.9 (27.2) | 40 | 788 | 1.44 M |
| Mansion courtyard | 20.1 (22.3) | 50 | 686 | 0.83 M | 21.0 (24.9) | 48 | 706 | 0.82 M |

Golden hour (17:27), same method: camp street 30.5 ms / 1,902 calls; burners 29.5 / 1,678; Esplanade 24.1 / 876; **the Man 35.7 ms (28 fps) / 1,706 calls / 2.46 M triangles**; Temple 27.3 / 1,188; lake 18.6 / 587. Golden hour is the most expensive time of day, probably because long shadows put more things in the shadow pass (not verified).

**Day versus night: the cost is the same** (night is 0 to 3 ms slower). Lit point lights go from 1 by day to 9 or 10 at night.

Other measured facts:

| What | Number |
|---|---|
| Textures alive on the graphics card | 850 after loading, 980 to 1,250 while roaming (grows as you travel) |
| Different textures in the scene | 1,541, of which **1,526 are canvas textures** made in code (297 are 256×512, 288 are 128×128, 99 are 512×512 …) |
| Memory if all of those were uploaded with mipmaps | about 0.9 GB (**est.**, from their sizes) |
| Meshes in the scene | about 17,000, of which 813 are rigged characters; 5,387 direct children of the scene |
| Shader programs | 163 to 203 |
| Art cars / vehicles | 46 / 146 |
| HUD | covers **17.8%** of a 1440 × 900 screen in normal play |
| First load | 75 requests, **8.8 MB** uncompressed (game code 2.7 MB, assets 5.8 MB, three.js from the CDN 0.17 MB, fonts 0.36 MB); 14 requests go to outside servers |
| WebGPU | available in this Electron (`navigator.gpu`), not used |

### 3.3 Where the time goes (measured at the Man, camp street and the lake)

| Part of one frame | City views | Lake |
|---|---|---|
| Game logic (`update`) | 1.8–2.4 ms | 0.9–1.1 ms |
| Drawing the 3D scene (one pass, main thread) | **19–20 ms**, of which the shadow pass is 4–6 ms | 9–10 ms (shadow 3 ms) |
| The 16 full-screen effect passes (main-thread part) | 0.1–0.4 ms | 0.2 ms |
| Everything else in the frame (matrices, culling, LOD, crowd, fused props, far city) | **9–13 ms** | 8 ms |
| **Whole frame** | **28–33 ms** | 18 ms |

Draw calls at the Man by day (averaged, so a little higher than the table's medians): about 1,300 ordinary meshes, 130 sprites (each sprite is its own call), 80 rigged characters, 60 instanced batches; the shadow pass repeats about 380 of them.

Resolution test at the Man: 34 ms at 1.5×, 29 ms at 1.0×, 28 ms at 0.75×. **Lowering the resolution barely helps.** Quality levels at the Man: Low 20.8 ms (48 fps), Medium 26.4 (38), High 29–34 (29–34), Ultra 38.8 (26). At the lake: Low and Medium reach the 60 cap, High 18.9 ms, Ultra 28.4 ms.

**Conclusion.** In the city the game is limited by the **main thread** (how many things are drawn and the fixed per-frame housekeeping), not by the graphics chip. The chip has room: that is where the new look's shader work goes. Only on wide-open views at full resolution (lake, Ultra) does pixel cost matter.

### 3.4 Honest verdict per scene

| Scene | Day | Night |
|---|---|---|
| Phoenix close-up | A human toy figure with a cone beak and a hair bun. Wings are a flat fan. Not a bird-person. | The wings bloom into a white-yellow blob that hides the character. |
| Burners close-up | Two unrelated styles side by side: ball-headed block people (the instanced crowd) and KayKit figures. No faces at distance. Costumes are flat colours. | Glow belts look good. Bodies are black blocks above the belt. |
| Camp Lost Unicorn | **The camera sits behind a blank green tarp** (confirmed: half the frame is flat green). Flat blue barrel, flat white unicorn. | Dark. Only Phoenix's own light. |
| Camp street | Tents are plain white prisms; the van is a toy block; the couch is the best thing in frame. Mountains and clouds are fine. | Better: bulbs, neon signs in the sky, lasers. Ground is grey concrete with one yellow pool. Tents are flat grey walls. |
| Esplanade | Readable, but beige and empty; domes are the only texture. | Bulb strings and the Milky Way are good. The ground between Phoenix and the camps is a dead grey band. |
| The Man | A plain pyramid and a stick figure. No sense of a 40 m monument. | Strong: cyan neon, lasers, art cars lit up. The best frame in the game, but still one-colour ground. |
| The Temple | Plain boxes and cones in one beige. Reads as a placeholder. | Mostly dark. |
| Art cars | Good shapes, toy-plastic finish, no dust or wear. Several imitate named artists. | Good glow. Each car lights a little ground through one of five shared lights. |
| Stadenco bus | The strongest prop by day. | Strong. The LED floor strobes at 8 flashes a second (16 flips, `stadenco.js:83`): not safe. |
| Club, inside | n/a (dark by design) | Flat and murky; 26% of the frame is near-black; beams are flat triangles. |
| Giant City | Thousands of plain primitive tents; colours help. Impressive in number, cheap in finish. | Readable because tent canvas has a faint glow. Flat, no pools, no lanterns. |
| Oasis Lake | Pleasant. Sand is one flat colour. Water is the best material in the game. | Water and beach are nearly black outside the dock lights. |
| Skyline | Hazy and soft; the city reads as specks. | Lights read; the playa is one dark grey. |
| Mansion | The most finished place (tiles, arches, stripes). | Warm and good. |
| HUD | Four corner panels plus a bottom bar cover 17.8% of the picture. The quest card and the full controls list never go away. | Same. |
| Start screen | The loading art is excellent. The menu behind it is a dimmed, murky night shot. | — |

Measured picture statistics (centre of frame): daytime shots have a median brightness of 0.67 to 0.75 and mean saturation of 0.32 to 0.40: bright and washed out, which is the "beige" feeling. Night shots are lit almost only inside Phoenix's own pool.

**What the brief told me, checked:** night is the stronger half (yes); night is dark away from light sources with one yellow pool (yes); flat untextured camps, vans and tarps by day (yes); camera behind a green tarp (yes, at Camp Lost Unicorn); ball-headed blocky people (yes, and in two clashing styles); HUD covers a lot (17.8%).

---

## 4. The work

**Biggest visible jump: Phase 1.** It is shared shader work, so it changes every object, by day and by night, without touching the 40 content files. It comes straight after the foundation.

Sizes are relative: **S** small, **M** medium, **L** large. Every item lists the files it owns; nobody edits a file they do not own (section 6).

Rules for every item:

- **Seeded world.** Never add, remove or reorder `rnd()`, `R()` or `pick()` calls in world-building code. New decoration draws from `withRng(seed, fn)` (`game.js:45`) or its own `mulberry32`.
- **Cache tags.** A changed module gets its `?v=N` raised in **every** importer. New modules start at `?v=1`. Check with the one-liner in appendix A.
- **Old look switch.** Until Phase 8, `?look=old` in the address keeps the old shaders and models, for before/after shots and as a safety net (the same idea as the existing `?oldguns`).
- **Day and night.** Each acceptance check is run at 13:00, 17:27 and 23:00.
- **Quality.** Every feature reads its level from the one table in `gfx/look.js` (`Q.low / medium / high / ultra`).

### Phase 0 — Foundation and the draw-call diet (pays for everything else)

**G1. Worktree, harness, fingerprints** · S
- *Sees:* nothing.
- *Build:* create the worktree and branch (section 6). Copy `tools/gfxplan/` from the main folder into the branch as tracked `test/gfx/` (the `tools/` folder is git-ignored and does not travel). Serve the worktree on port **8792** so `main` on 8791 stays the reference. Add `performance.mark` timing around each call in `frame()` (`game.js:5327`) behind `?gfxdebug`, and print the 9–13 ms "everything else" split (`FU.update`, `fastUMW`, `updateBakedLOD`, `BC.lod`, `crowdCull`, `updateBlobs`, `BC.warm`). Print the draw-call split by owner: baked tiles, fused props, art cars, vehicles, characters, textured signs, sprites. Build a **Phoenix Preview** app that points at the worktree (a copy of `desktop/build.sh` with another app name, bundle id and port 8779). **Never run `desktop/build.sh` itself from the worktree: it replaces the owner's Phoenix.app.**
- *World fingerprint:* `worldhash.js` must give the same values on the branch as on `main`: lamps `cd96376a` (14), sound camps `f2602371` (14), launch pads `910f02fa` (18), art-car type list `97a0d653` (46), gift givers `9c5d05c4` (12), 50,159 obstacles, 58 ramps. Obstacle and ramp *coordinates* already differ from run to run on `main` (some modules place things with `Math.random`), so compare those by count and by a count per 80 m cell.
- *Files:* `test/gfx/*` (new). *Depends on:* nothing. *Accept:* baseline table reproduced within 10% on the branch; fingerprint equal.

**G2. three.js and fonts served from the game's own folder** · S
- *Sees:* nothing (the game also works offline and stops calling outside servers).
- *Build:* add `vendor/three-0.170.0/` (the official `three.module.min.js` plus the 9 add-on files the game imports) and `vendor/fonts/` (Rubik, Rubik Dirt, Martian Mono as woff2, Latin subset). Add an **import map** to `index.html` that maps the 10 exact CDN addresses the modules already import to the local files, plus `"three"` for the add-ons' own import. **No import line in any game module changes**, so nobody's work collides. Replace the Google Fonts link with `@font-face`.
- *Decision recorded:* stay on **r170 and WebGL**. A newer three.js or WebGPU gains nothing this plan needs, and the cost is high: 25 `onBeforeCompile` patches and 6 shader-chunk patches in 8 files, plus 20 hand-written shader materials in 9 files, would all have to be ported (WebGPU's renderer does not run them at all), and WebGPU is still missing on some phones and older browsers. Revisit after release.
- *Cost:* +0.9 MB in the repo, about 0.25 MB over the wire compressed, instead of 0.53 MB from outside servers.
- *Files:* `vendor/**`, the `<head>` of `index.html`, `CREDITS.md` (three.js MIT, fonts OFL). *Accept:* zero requests to other hosts; the console shows no "Multiple instances of Three.js" warning; `THREE.REVISION` is "170" in every module; baseline numbers unchanged.

**G3. The look module and the seams** · M · *the only item that opens `game.js` widely; done by the integrator alone*
- *Sees:* nothing yet.
- *Build:* new `gfx/look.js` exporting: `PAL` (the colour script of 2.2 as keyframes), `script(hour, dust, rain)` returning every sky, fog, light, rim and exposure value for the frame, `Q` (the quality table of section 5), `U` (shared uniforms), `SAFE` (the flash governor, G38), `frame(env)`.
  Then one commit that puts **seams** into `game.js`: thin calls with the old code as the fallback, so later builders never need to open `game.js`:
  1. `envUpdate` (`game.js:4424`): colours come from `LOOK.script()` instead of the constant table `C`.
  2. `bakeStatic` (`:270`): `SURF.prep(mesh)` for each mesh before it is merged.
  3. `makeCharacter` (`:462`) and `crowdGeometry` (`:2466`): `PEOPLE.dress(...)`, `PEOPLE.crowdGeometry(...)`.
  4. `hexayurt, tent, dome, shade, parkedCar, flag, potty, lampPost` (`:596–604`): each keeps its random draws, then hands the drawn sizes to `KIT.make(kind, params)`.
  5. `buildMan`, `buildTemple`, the Center Camp block, `buildCamp` (`:985–1057`): `LM.man(ctx)` and so on.
  6. The effect chain (`:107–127`): `POST.install(...)`.
  7. `makeFire` (`:1183`), `initPoofs`, `initPuffs`, `initFlares`, `initSkyFlares`, `initTrail`, `initMotes`: `VFX.*`.
  8. `applySettings` (`:1670`): `LOOK.applyQuality(q)`; `settings.flash`.
  9. `updateCamera` (`:5061`): `LOOK.occlude(...)`.
  10. `updateHUD` (`:5132`): `HUD.tick(state)`.
- *Files:* `gfx/look.js` (new), `game.js` (seams only), `fx.js` (one import). *Depends on:* G1. *Accept:* picture identical to `main` (the seams fall back); fingerprint equal; frame time within 2%.

**G4. One batch for all billboards** · M
- *Sees:* the same glows and flares, slightly softer where they meet the ground.
- *Build:* `gfx/vfx.js`: one instanced quad mesh per blend mode (additive, alpha) with per-instance position, size, colour, rotation and atlas cell; a 1024² atlas drawn on a canvas (glow, flare, smoke, dust, spark, flame frames, splat). `VFX.glow()` replaces `THREE.Sprite` in `game.js` first (6 creation sites), then other modules as their owners touch them.
- *Cost:* saves about **120 draw calls** in every city view. Low: same. *Files:* `gfx/vfx.js`. *Depends on:* G3. *Accept:* sprites in the draw-call split go from about 130 to under 10; night shots unchanged to the eye.

**G5. A texture atlas for signs, paintings and labels** · M–L
- *Sees:* nothing, except sharper signs at a distance.
- *Build:* `gfx/atlas.js`: `ATLAS.add(canvas, group)` packs a canvas into a 2048² page (shelf packing, 2 px padding, mipmaps on) and returns a UV rectangle; the source canvas is then released. `SURF.prep` rewrites the UVs of a mesh whose material uses a packed canvas, so signs can be **merged into the baked tiles** instead of being one draw call each. Static signs first (the 297 + 288 + 141 + 112 that make up most of the count); animated canvases (cinema, LED floors) stay as they are.
- *Cost:* fewer draw calls (how many is not known until G1 prints the split) and texture memory from about 0.9 GB potential to **under 300 MB on High**. Low: pages at 1024². *Files:* `gfx/atlas.js`; the canvas-texture call sites are changed by each file's owner through `ATLAS.add`. *Depends on:* G3. *Accept:* live textures under 250 after a lap of the city (980–1,250 today); no sign unreadable at 10 m.

**G6. One draw per tile** · M
- *Sees:* nothing.
- *Build:* `bakeStatic` makes one bucket per material *finish* per 80 m cell per tier (`game.js:246–300`). Use the per-vertex format that `fuse.js` already has (paint, roughness, metal and glow ride along per vertex, `FU.finish`) for baked tiles too, and add the material family (G12) as a fourth per-vertex value. Result: per cell and tier at most four draws: opaque, double-sided, atlas-textured, lines. Cells farther than 300 m merge in 160 m blocks.
- *Cost:* **est.** main static draws fall from several hundred to 150–250. *Files:* `game.js` (integrator), `fuse.js`. *Depends on:* G3, G5. *Accept:* camp street total calls under 900 (1,552–1,902 today); picture unchanged.

**G7. The shadow pass and the per-frame housekeeping** · M
- *Sees:* nothing by day; identical shadows.
- *Build:* (a) one position-only **shadow proxy** per 80 m cell instead of drawing each tile bucket again (the game already has `shadowProxies`, `game.js:4248`); (b) rigged characters farther than 30 m cast only the blob shadow; (c) with the G1 timings in hand, cut the 9–13 ms housekeeping: skip `fastUMW` for subtrees flagged static, run `crowdCull` and `BC.lod` on alternate frames, stop `BC.warm` once its list is empty.
- *Cost:* shadow pass from about 380 calls to under 120; housekeeping target under 5 ms (**est.**, depends on what G1 finds). *Files:* `game.js` (integrator). *Accept:* the gate below.

**Gate after Phase 0.** On High at the Man, camp street and burners close-up: **calls ≤ 900 and median frame ≤ 22 ms** (today 1,378–1,902 and 28–36 ms). If the diet misses this, stop and re-plan before Phase 1 adds any cost.

### Phase 1 — The Look: light, air and surface (the biggest jump)

**G8. Colour script, tone mapping and grade** · M
- *Sees:* richer noon (cobalt sky, cream ground, violet shadows), a long apricot golden hour, a rose dusk, an indigo night that is not black, and a peach dawn.
- *Build:* `LOOK.script()` drives sky uniforms, fog, sun, hemisphere, rim and exposure from the table in 2.2. Switch `renderer.toneMapping` to `THREE.NeutralToneMapping` (in r170) so paint colours stay true. In `GRADE_FRAG` (`fx.js:220`): set constant `uCA` to 0 (keep it for the trip, the hurt pulse and the shockwave), keep grain at 0.012, drive split-toning from the script's shadow and highlight colours, add a soft shoulder. Night: moon intensity up from 0.45 to about 1.1 at `#8FB2FF`, hemisphere from 0.2 to about 0.55, exposure 1.05 to 1.2; tune to the brightness targets in 2.5.
- *Day/night:* both, every hour. *Cost:* none (same passes). Low: same. *Files:* `gfx/look.js`, `fx.js` (grade and sky constants). *Depends on:* G3.
- *Accept:* day shots: centre-of-frame mean saturation ≥ 0.45 (0.32–0.40 today) with median brightness 0.50–0.62 (0.67–0.75 today), measured with `stats.py`. Night camp street with Phoenix's own light switched off (`?nolamp`): median brightness ≥ 0.12.

**G9. The stylised light model** · M
- *Sees:* forms look sculpted instead of flat: a soft band where light turns to shadow, shadows filled with violet (day) or indigo (night), warm light under shade roofs, glowing fabric, a clean coloured edge on everything.
- *Build:* new `gfx/shade.js`, installed at the end of `installFX()` (`fx.js:20`), patching these chunks by string replace (throw in `?gfxdebug` if a replace changes nothing, so a three.js update can never break it silently):
  - `lights_physical_pars_fragment`, `lights_lambert_pars_fragment`, `lights_phong_pars_fragment`: in `RE_Direct_*`, replace `dotNL` for the diffuse term with `fxRamp(dot(N,L))`, where `fxRamp(x) = smoothstep(0., 1., clamp((x + .25) / 1.25, 0., 1.))` blended 60/40 with the plain value.
  - `lights_fragment_begin`: in the directional loop keep `fxLit = max(fxLit, fxRamp(dotNL) * shadow)`.
  - `lights_fragment_end` (next to the existing rim): add `fxShadeCol * (1. - fxLit)` as coloured shadow fill; add ground bounce `fxBounce * max(-N.y, 0.) * 0.6 + fxBounce * 0.15`; for the canvas family add transmission `pow(max(dot(-N, L), 0.), 1.5) * albedo * 0.5 * shadow`.
  - Rim: keep the existing code, colour from the script, direction biased away from the key light.
- *Day/night:* same code; the script supplies the colours. At night the key is the moon. *Cost:* arithmetic only, no texture reads: all levels. *Files:* `gfx/shade.js`, `fx.js` (one call). *Depends on:* G3, G8.
- *Accept:* day camp street: the shadow side of a white tent is visibly violet, never grey; a tarp between camera and sun is brighter than the same tarp in shade. Night: a tent's moon side and shadow side are clearly different.

**G10. The night light field: every light owns a pool** · L · *the centre of the night upgrade*
- *Sees:* at night, coloured pools on the ground and on walls and people under every neon sign, lamp, bulb string, glowing tent, sound camp and art car; districts have their own colour; haze glows around lights. The single yellow circle is gone.
- *Build:* new `gfx/lightfield.js`. Two top-down textures of "how much coloured light arrives here":
  - **Far field:** 1024², whole world (3,700 m, 3.6 m per pixel): the district colour. Drawn once after the world is built and again when a source set changes (a camp switches on).
  - **Near field:** 512² on Medium, 1024² on High, a 192 m window around the camera snapped to 8 m: crisp pools. Redrawn when the window moves, and 4 times a second while a moving source is within 120 m.
  - **Sources:** `LF.add(x, z, colour, radius, power, ref)`. Most are **harvested automatically**: in `SURF.prep`, every mesh with a neon or glow material becomes a source at its bounding-box centre (radius 2 m + 1.5 × its size, colour = its emissive). Bulb strings add one source per 4 bulbs. Moving sources: art cars (2 each), Phoenix, fires, the nearest 20 bikes, later other players.
  - **Drawing the field:** one instanced additive draw of soft discs with an orthographic camera.
  - **Using it:** in `gfx/shade.js`, every lit material reads the field at its world position (already available in the fog code as `cameraPosition + vFogRay`) and adds it as indirect light: full on upward faces, 0.7 on walls, 0.25 on undersides, fading with height above 1.5 m. The fog reads the far field at the surface and half-way along the view ray and adds it to the fog colour.
  - Real point lights go from 9–10 lit at night to **at most 5 on High**: Phoenix's lantern (12 m, down from 45 m), the nearest fire or burn, the tent you are in, the two nearest art cars.
- *Day/night:* weight 0 by day, ramps in through dusk, 1 at night. Interiors (clubs, shops) ignore it and use their own lights.
- *Cost:* Low: far field only, no fog read (1 texture read). Medium: + near field 512² at 2 Hz. High: near 1024² at 4 Hz + 1 fog read. Ultra: 8 Hz + 2 fog reads. One extra draw call when it refreshes. **Est.** under 1 ms of graphics time on High; removes 4–5 real lights from every pixel, which should pay for it.
- *Fallback:* `Q.lightfield = 0` keeps today's five-light pool.
- *Files:* `gfx/lightfield.js`, `gfx/shade.js`. *Depends on:* G3, G9, G12 (harvest).
- *Accept:* night camp street and night Giant City with `?nolamp`: at least three hue families (warm, pink or violet, cyan or teal) each cover ≥ 5% of the centre of the frame; no real light was added; frame time not worse than after G9.

**G11. Air: haze, depth, cloud shadows, beams** · M
- *Sees:* by day, distance cools and lightens in clear steps and cloud shadows drift over the playa; at golden hour, visible dust in the low sun; at night, far tents read against a lighter haze and beams and lasers show in the air.
- *Build:* fog colour and density from the script (`fx.js:51`); the night fog colour is deliberately lighter than unlit surfaces (rule 2.5.5). **Cloud shadows:** `shade.js` reads the existing cloud canvas by world XZ, scrolled by the wind, and multiplies sunlight by 0.72–1.0 (one read; off on Low). **Dust wisps:** 40 large soft quads drifting at ankle height through `VFX`, stronger at golden hour and when vehicles pass. **Beams:** every laser and searchlight quad gets a wide, faint second quad, brightness scaled by haze (`game.js:4308` laser field and `clubs.js` beams through a shared `VFX.beam()`).
- *Cost:* Low: fog only. Medium: + cloud shadows. High/Ultra: + wisps and beam halos (2 instanced draws). *Files:* `fx.js` (fog chunk), `gfx/shade.js`, `gfx/vfx.js`. *Depends on:* G4, G8.
- *Accept:* skyline shot by day shows three distinct depth bands; night Esplanade: the mountains and far camps are separable from the sky and from the ground.

**G12. Surface families and the automatic bevel** · L
- *Sees:* no more flat single-colour boxes. Tents have weave and seams, wood has grain, vans have dusty gloss paint, every hard edge is rounded and catches a highlight. This is the "untextured camps, vans and tarps" fix, city-wide, without editing the 40 content files.
- *Build:* new `gfx/surface.js`.
  - **Families:** `SURF.tag(material, 'canvas'|'wood'|'paint'|'metal'|'soft'|'plaster')` stores `material.userData.fam`. Untagged materials are classified automatically: metalness > 0.5 → metal; roughness < 0.5 → paint; emissive → glow; otherwise plaster. The family travels per vertex in baked and fused meshes (G6) and as a shader define elsewhere. The fragment code (in `shade.js`, before lighting) applies the family's painted detail from 2.3 using the world position and the existing baked noise texture (`groundNoise()`, `game.js:782`), bound once for every material: top-to-bottom gradient, broad brush variation, weave and seams (canvas, fades out past 12 m), grain (wood), dust on the lower third (paint).
  - **Automatic bevel:** in `SURF.prep`, a mesh whose geometry is a plain `THREE.BoxGeometry` (detected by `geometry.type` and `parameters`, one segment per side) is swapped for a cached rounded box: 44 triangles instead of 12, smooth normals across the chamfer, the same flat-face UVs. The bevel radius is uniform in world units (`clamp(0.06 × smallest side, 0.02, 0.15)` m), so the chamfer is pre-divided by the mesh's world scale. Skipped when the smallest side is under 8 cm, when the material is transparent, or when `userData.raw` is set. Cylinders with a radius over 0.4 m go from 12 to 20 sides. `fuse.js` and near props get the same treatment through `SURF.soften(root)` when a prop is registered.
  - **Wind:** KIT-built canvas (G22) carries a per-vertex `aWind` weight (0 at poles and pegs); the vertex chunk moves those vertices with two sine waves. Baked geometry passes the attribute through.
- *Day/night:* same; at night the canvas family also carries the inside-lantern gradient (rule 2.5.6): the existing `glowMats` glow becomes brightest near the tent's door and lantern height.
- *Cost:* Low: gradient only, no bevel. Medium: + one noise read, bevel on boxes with a smallest side ≥ 0.5 m. High/Ultra: full detail (three reads), bevel ≥ 0.15 m. Triangles: **est.** +25 to +40% in city views (the chip has room; triangles are not the limit). Bevel is applied when the world is built, so changing this setting takes effect on the next load.
- *Files:* `gfx/surface.js`, `gfx/shade.js`, `fuse.js`. *Depends on:* G6, G9.
- *Accept:* day camp street within 40 m: no visible raw box edge; tents show seams; the van shows a dust band and a highlight along its roof edge. Triangles ≤ 3.2 M at camp street on High.

**G13. Depth pass: contact shade, soft edges, soft particles** · M
- *Sees:* objects sit on the ground and in each other's corners; crowded scenes (Giant City, crowds) separate into clear shapes; smoke and dust no longer slice through the ground.
- *Build:* new `gfx/post.js`. Attach a depth texture to the scene target (`resolveDepthBuffer`; if the 4× anti-aliased target cannot resolve depth on some device, turn the pass off there). One half-resolution pass after the scene: 8 depth samples for ambient shade, normals rebuilt from depth (no second scene draw), a 4-tap blur, multiplied into the picture before bloom, tinted with the script's shadow colour instead of black. The same pass outputs a soft depth-edge term (strength 0.25) that darkens the far side of silhouettes slightly. `VFX` particles read the depth texture to fade where they meet surfaces.
- *Cost:* off on Low and Medium (blob shadows and the baked contact darkening stay). High: 8 samples. Ultra: 12. **Est.** 1–2 ms of graphics time at 2160 × 1350; no main-thread cost.
- *Files:* `gfx/post.js`. *Depends on:* G3. *Accept:* day Giant City: neighbouring tents of the same colour are separable; no dark halos around Phoenix; frame time +≤ 2 ms at the lake on High.

**G14. The ground** · M
- *Sees:* by day, a playa with tyre tracks along the streets, footprints around camps, soft dust berms, and **coloured shade under coloured tarps**; at night, a moonlit indigo floor with pools of light instead of grey concrete.
- *Build:* in the ground shader (`game.js:883`, integrator): tint by the script's "playa in light / in shadow" rows; reduce normal-map strength at night to 40%; larger, cleaner crack cells near the camera (blend the photo with a procedural cell pattern). Tyre tracks, footprints and berms are drawn into the 4096² ground canvas by a new pass in `drawLayout` with its own generator (seed 5150): two ruts per street ring and radial, scuffed patches at every camp door. Coloured shade: `KIT` tarps register a tinted rectangle that is drawn into the same canvas. Far ring and mountains: palette from the script; add a low dust band at the mountain feet.
- *Cost:* none per frame (canvas work at build time). *Files:* `game.js` ground shader (integrator), `gfx/look.js`. *Depends on:* G8, G10.
- *Accept:* day skyline: streets are readable as worn paths; night lake and night Esplanade: the ground is indigo with visible pools, not grey.

**G15. The sky** · S–M
- *Sees:* a bigger, softer sun with a painted halo; a larger moon with a ring of haze; stars that twinkle, a brighter Milky Way and an occasional shooting star; painted cloud shapes that take the colour script; a real dawn.
- *Build:* in `SKY_FRAG` (`fx.js:140`): colours from the script including the new far-side row; moon disc 1.6× with halo; star twinkle from a time-varying hash; one shooting star every 40–90 s (never brighter than the Milky Way core); cloud colours from key and shadow rows.
- *Cost:* none measurable (the sky is drawn last, only where visible). *Files:* `fx.js` (sky), `gfx/look.js`. *Accept:* dusk shot shows rose on the sun side and violet opposite; night sky is `#070B2A` overhead, not black.

**G16. Nothing blocks the view of Phoenix** · S
- *Sees:* when a tarp, roof or tent wall comes between the camera and Phoenix, it fades to a dotted see-through circle around Phoenix instead of filling the screen.
- *Build:* `LOOK.occlude()` passes Phoenix's screen position and depth to a chunk appended to `clipping_planes_fragment` (included first in every standard material): fragments nearer than Phoenix inside a 22%-of-screen-height circle are discarded by an ordered-dither pattern, soft at the rim. Phoenix's own materials, the ground and the sky define `FX_NO_HOLE`. Also change the flat-tarp camera rule (`roofClamp`, `game.js:5050`) to prefer pulling in over climbing above the tarp.
- *Cost:* a few operations per pixel. *Files:* `gfx/shade.js`, `game.js` camera rule (integrator). *Accept:* the Camp Lost Unicorn viewpoint (`camp-home`) shows Phoenix and the camp, not a green rectangle.

### Phase 2 — People and Phoenix

**G17. One body kit for everyone, on the existing rig** · L
- *Sees:* a single original family of characters ("Dusty folk"): rounded, toy-like, expressive, 3.3 heads tall. The ball-headed block people and the adventurer figures are gone.
- *Build:* new `gfx/people.js`. **Keep the KayKit skeleton and all 95 animation clips** (41 joints: `hips, spine, chest, head, upperarm/lowerarm/wrist/hand .l/.r, upperleg/lowerleg/foot/toes .l/.r`, plus `handslot`), because every attachment in the game hangs on those names and the animations are good and CC0. Replace only the meshes. `PEOPLE.body(spec)` builds one skinned mesh in code: torso as a lathe from hips to neck weighted across hips/spine/chest by height; limbs as capsules spanning two bones with weights blended over the middle 20% at elbows and knees; mitten hands, rounded shoes, a neck. Vertex attribute `part` selects a tint slot (extend the existing `uTint[5]` scheme of `mergeCharacterParts`, `game.js:411`, to 8 slots: skin, top, bottom, shoes, hair, accent, glow, extra). Three body types (slim, stocky, tall) by scaling ring radii.
  **Proportions:** lengthen the legs ×1.30 and arms ×1.12 by scaling the bones' rest offsets, scale the hips' vertical animation track by the same leg factor, and drop position tracks on other bones if the clips carry any. Fallback if feet slide: keep KayKit proportions and only swap meshes.
  **Random draws:** `makeCharacter` keeps its existing `pick()` and `rnd()` calls exactly; `PEOPLE.dress` derives all new variety from a hash of those picked values.
  **Returned object** stays `{g, model, mixer, actions, cur, lock, acc, kind, wings}` so `animPerson`, `play`, outfits and the multiplayer plan keep working.
- *Levels of detail:* hero (within 12 m and Phoenix) 6–8 k triangles, one draw; mid (to 40 m) 2.5 k; beyond that the instanced crowd (G20).
- *Cost:* fewer draws than today (one per person instead of one body plus belt, mask, hat). Hero count: Low 1 + 6 mid; Medium 4 + 16; High 8 + 30; Ultra 12 + 48.
- *Files:* `gfx/people.js`. *Depends on:* G3, G9. *Accept:* walking, running, dancing, sitting on the floor and on a chair, lying down and riding a bike all look right; feet within 3 cm of the ground when idle; foot slide under 5 cm per step.

**G18. Faces, hair and costumes** · M–L
- *Sees:* people have eyes that blink and look at Phoenix, eyebrows and mouths with moods, real hairstyles, and festival costumes with shape: fur coats, tutus, capes, goggles on the forehead, scarves, platform boots, backpacks, hats, LED wire.
- *Build:* eyes are geometry (white, a painted iris disc, one highlight dot) with an eyelid that rotates to blink (hero level only); mouths and brows from a 512×256 face atlas drawn on a canvas (8 mouths, 4 brow sets), swapped by mood (idle, cheer, scared, dizzy). Eight hair shapes and ten hats as rigid pieces on `head`. Costume pieces are extra skinned shells merged into the body mesh at build time: fur coat (shell pushed out 4 cm with noise, Soft family), tutu (ruffled ring on `hips`), cape, vest, scarf, boots; goggles and backpacks rigid. LED wire is a thin Glow tube along limbs, part of the same mesh. The festival masks (`drawCubistMask`, `game.js:370`) are redrawn as original papier-mâché sun, moon, fox, owl and wind faces (see appendix B).
- *Day/night:* glow slots follow the night ramp; costume glow adds a small source to the light field for hero characters.
- *Cost:* still one draw per person. Mid level drops eyelids, brows and small accessories. *Files:* `gfx/people.js`. *Depends on:* G17. *Accept:* burners close-up, day and night: 12 people in frame, no two alike in silhouette; faces readable at 8 m.

**G19. Phoenix** · L
- *Sees:* an original hero: a bird-person of ember and sunset. A swept flame crest, a short hooked golden beak, large amber eyes with a dark falcon stripe, a feathered ruff, wings in three rows of feathers that fold along the back and open to fly, a tail fan of five long feathers, golden bird feet. Outfits are clothes worn over the bird (vest, scarf, goggles, hats), so the wardrobe still works.
- *Build:* new `gfx/phoenix.js`, called from `makeCharacter` when `o.bird` is set (replaces `attachBird` and `attachWings`, `game.js:499` and `:534`, keeping `wings.userData.sides` and the crest list the game animates). Feathers are shaped quads with a root-to-tip gradient from the Phoenix palette; wing rows hang on `chest` with two extra bones per side for fold and flap. **Glow rule:** emissive follows the gradient (hot root, dark tip), strength at most 1.4, with a slow ember flicker in the shader; bloom must not erase the outline. A small trail of embers when running or flying (`VFX`). Phoenix's light: a 12 m warm pool in the light field plus one real light for faces.
- *Cost:* Phoenix is always hero level: two draws (body, feathers). Remote players (multiplayer) use the same builder: full bird for the nearest 4, folded-wing version beyond.
- *Files:* `gfx/phoenix.js`. *Depends on:* G17. *Accept:* from behind at 9 m, by day and at night, Phoenix reads as crest + wings + tail; at night the wing shape is visible inside the glow; every outfit in `OUTFITS` (`game.js:1720`) still fits.

**G20. The crowd, the distance ladder and the multiplayer spec** · M
- *Sees:* the 1,500-person crowd is the same family as the people up close, with coats, tutus, capes and hats in silhouette.
- *Build:* `PEOPLE.crowdGeometry(headT, hatT)` replaces the block body with a 600-triangle version of the new body; the vertex-shader animation in `CROWD_VS_BODY` keeps working because part ids and pivot heights are kept. Four new silhouettes ride on the existing `hat`/`head` combination table without new random draws. `PEOPLE.spec(seed)` gives a small JSON description (body type, colours, costume ids) that rebuilds the same person anywhere: that is what multiplayer will send.
- *Cost:* instanced draws unchanged (about 40). Crowd count as today (30%, 60%, 100%). *Files:* `gfx/people.js`. *Accept:* a person walking from 60 m to 5 m changes level without a visible pop in colour or size.

**G21. The named cast** · M
- *Sees:* Juniper, Tinker, Biscuit the dog, Old Cinder, Captain Mesa, Ranger Rex and the Rangers, the Greyscales, the Beige Baron and his Board, DJ Stadenco, the soccer teams, the mansion's guests and Harry Ballz each get a distinct silhouette and costume in the new kit. Rangers: khaki, wide hats, amber glow. Greyscales: flat grey jumpsuits and clipboards, the only matte grey things in the game.
- *Build:* a `CAST` table of specs in `gfx/people.js`; call sites keep passing their existing options.
- *Files:* `gfx/people.js`; `harry.js`, `stadium.js`, `mansion.js`, `story.js` owners swap in the spec. *Depends on:* G18. *Accept:* each named character is recognisable as a black silhouette.

### Phase 3 — Camps, vehicles and landmarks

**G22. The camp kit** · L
- *Sees:* real camps: bell tents with guy ropes, ridge tents, yurts with lattice and door flaps, geodesic domes with fabric panels and visible struts, shade structures with sagging scalloped tarps, flags and bunting that move in the wind, rugs, cushions, coolers, bikes leaning on poles, camp signs, lamp posts with glass lanterns. By night each camp has lanterns and its own pool colour.
- *Build:* new `gfx/campkit.js`, `KIT.make(kind, params)`; the callers in `game.js:596–604` keep their random draws and footprints (`obs`, `roofs` unchanged so collisions and the camera are identical). Tarps: an 8×8 grid sagging 6% with scalloped edges, four poles, guy lines, `aWind` weights. Each piece tags its family. `tents.js` (walk-in tents) and `props.js` (camp decor) adopt the same helpers. Details use `mulberry32(hash(x, z))`.
- *Cost:* static, baked: triangles only. Low: no guy lines, no small decor. *Files:* `gfx/campkit.js`, `tents.js`, `props.js`. *Depends on:* G12. *Accept:* day camp street and camp home: every structure identifiable by type; night: at least one lantern pool per camp.

**G23. Vehicles** · M
- *Sees:* parked vans, trucks and RVs with windows, roof racks, dust, bikes on the back, awnings; playa bikes with baskets, fur and lights; the Ranger truck and the plane in the new style.
- *Build:* new `gfx/carkit.js`: `KIT.car(kind, seed)` builds five original low, rounded vehicle bodies in code (lathe and extruded profiles, bevelled), replacing the Kenney models in `carModel` (`game.js:366`) with the same lengths and collision. Gloss-paint family, glass with a sky gradient, headlights that are Glow sources at night. Bikes keep `buildBike`'s two-mesh format (`game.js:1059`).
- *Cost:* the five Kenney files (0.7 MB of download) are no longer needed. *Files:* `gfx/carkit.js`. *Accept:* a van at 6 m by day shows dust, glass and a highlight; at night its lights throw a pool.

**G24. The Man** · M
- *Sees:* a monument: a tall timber lattice figure standing on a stepped pavilion with arches you can walk through, lanterns in every arch, neon along the limbs. By day warm wood against the blue sky; at night the neon outline and a cyan pool that reaches the Esplanade side.
- *Build:* new `gfx/landmarks.js`, `LM.man(ctx)` returns the same pieces the game uses (`man`, `man.userData.fig`, `manWood`, `manNeon`, the three obstacles), same height (about 46 m) and footprint (13 m). Lattice from crossed beams, a base in three steps with 8 arches. Painted-wood family.
- *Files:* `gfx/landmarks.js`. *Depends on:* G12. *Accept:* the Man viewpoint by day reads as a landmark at thumbnail size; the burn (G33), `nightburn.js` and the story still attach.

**G25. The Temple** · M
- *Sees:* a delicate timber temple: tiers of fretwork, a tall spire, an inner court; light glows through the cut-out patterns at night.
- *Build:* `LM.temple(ctx)`, same footprint and obstacles as `buildTemple` (`game.js:1023`). Fretwork is an alpha-tested procedural pattern (one 256² canvas in the atlas) on thin panels; inside, warm Glow sources feed the light field.
- *Files:* `gfx/landmarks.js`. *Accept:* Temple viewpoint by day shows pattern and depth; at night it is the warm-white landmark of the north playa.

**G26. Center Camp, the Esplanade and street furniture** · M
- *Sees:* a striped big-top at Center Camp with flags; proper lamp posts along the promenades; porta-potty rows, street signs and the trash fence in the new style.
- *Build:* `LM.centerCamp`, `KIT.make('lamp' | 'potty' | 'sign' | 'fence')`. *Files:* `gfx/landmarks.js`, `gfx/campkit.js`. *Accept:* Center Camp and Esplanade viewpoints, day and night.

**G27. The Giant City** · M–L
- *Sees:* the 28,000 tents share the new kit's silhouettes and fabric; far away the skyline shows colour bands and, at night, a field of lantern glow with district colours.
- *Build:* in `bigcity.js`: the twenty instanced tent kits are rebuilt with `campkit` shapes at 150 to 400 triangles each; the per-tile far mesh takes the canvas family and a per-tent lantern glow value; every tent near the camera adds a light-field source (far tents add one source per tile, in the tile's average colour). Plazas, the Dust Rail and rides adopt families and bevels.
- *Cost:* triangles must stay under the budget: Giant City is already the heaviest view (3.75–3.95 M). Cap at 4 M on High by lowering the instanced kit detail past 60 m.
- *Files:* `bigcity.js`, `playa.js`. *Depends on:* G10, G22. *Accept:* Giant City viewpoint ≤ 4.0 M triangles and not slower than baseline; at night at least three district colours visible.

### Phase 4 — Art, art cars and blasters

**G28. Original art in place of imitations** · L · *needed before a public release*
- *Sees:* new original art cars, installations, masks and blaster skins where the game now imitates named modern artists. Public-domain masters stay.
- *Build:* follow the table in appendix B. **Keep every internal id** (`type:'warhol'`, weapon ids, mission ids, save fields) so saves and multiplayer car keys do not change; change only what is drawn and the displayed name. `dali.js` (1,048 lines) and the "Dream" storyline are the largest part.
- *Files:* `artcars.js`, `artcars2.js`, `masters.js`, `dali.js`, `weapons.js`, `gunkit.js`, plus display names in `game.js`, `economy.js`, `STORY.md`, `docs/armory.html`, `docs/bible` (integrator for `game.js`). *Depends on:* owner decision D3. *Accept:* a text search of the shipped files finds none of the names in the "replace" column; saves from `main` load with every car and blaster present.

**G29. Art car finish** · M
- *Sees:* by day the cars stop looking like plastic toys: two-tone gloss paint, chrome, dusty wheels and skirts, LED panels that are visibly lit in sunlight; at night underglow and a moving pool of each car's colour.
- *Build:* tag materials by family; bevel through `SURF.soften`; LED panels keep 0.8 emissive by day; every car registers two moving light-field sources and its `flareCol`.
- *Files:* `artcars.js`, `artcars2.js`. *Accept:* art-car viewpoint day and night.

**G30. DJ Stadenco's bus and a safe light show** · M
- *Sees:* the same giant party bus with a richer finish, and a light show that pulses with the music instead of strobing.
- *Build:* replace the 16-flips-a-second floor strobe (`stadenco.js:83`) with `SAFE.pulse()` (G38): at most 3 flashes a second, smooth-edged; in "Reduce flashing", a colour sweep. Same for `b2b.js` and the CSS `steps(2)` flashes.
- *Files:* `stadenco.js`, `b2b.js`. *Accept:* the flash test (G38) passes during a drop.

**G31. Deep playa art, props and Crude Awakening** · M
- *Sees:* the eight art types, the plaza pieces, the oil rig and its figures in the new families, bevelled, each with a night identity (a glow, a pool colour).
- *Files:* `props.js`, `playa.js`, `crude.js`, `eggs.js`, the `ARTS` builders in `game.js:770–780` (integrator). *Accept:* deep-art viewpoint day and night.

**G32. Blasters** · S–M
- *Sees:* the gunkit style is already close to the direction; align it: family tags, bevel highlights, glow cores that add a small pool on Phoenix's hands at night.
- *Files:* `gunkit.js`, `weapons.js`, `voidkey.js`. *Accept:* the ten blasters in hand, day and night.

### Phase 5 — Effects

**G33. Fire and the burns** · L
- *Sees:* stylised fire with shape: tongues of yellow, orange and crimson that curl and break into embers, rolling smoke lit from below, heat shimmer, and the whole city lit orange by the Man burn, with long flickering shadows. The Temple burn is slower, taller and quieter. Poofers and flame cannons use the same fire.
- *Build:* new `gfx/fire.js`, `FIRE.make(x, z, radius, height, power)` replacing `makeFire` (`game.js:1183`, 1,300 particles): 60–120 large flame cards through `VFX` with a scrolling-noise shader and a four-step colour ramp, 200 ember points, 40 smoke cards lit by the fire colour, one real light, and a strong light-field source whose power follows the fire. Flicker is slow and partial (10–20% at 1–2 Hz), never an on/off flash. Heat shimmer reuses the grade pass's shimmer term in a screen circle.
- *Cost:* fewer particles than today, more pixels: cap flame-card overdraw at 6 layers. Low: 30 cards, no shimmer. *Files:* `gfx/fire.js`, `nightburn.js`. *Depends on:* G4, G10.
- *Accept:* the Man burn viewpoint (`16-man-burn` in `tools/scenes.json`): the Esplanade ground is orange 150 m out; frame time not worse than the baseline burn; flash test passes.

**G34. Paint** · M
- *Sees:* paint with body: glossy splats with a raised rim and drips, mist where a shot lands, grey patches that bloom back into colour with a ripple.
- *Build:* splat decals from the `VFX` atlas with a gloss highlight; a 0.4 s colour ripple for the story's recolouring (`missionkit.js`, `friday.js` helpers).
- *Files:* `weapons.js`, `missionkit.js`. *Accept:* a splat at 3 m shows rim and highlight by day and takes the pool colour at night.

**G35. Dust** · M
- *Sees:* puffs at every footfall and wheel, long plumes behind bikes, cars and art cars that catch the low sun, a proper wall for the dust storm, better dust devils.
- *Build:* soft particles through `VFX` (depth fade from G13), coloured by the script's haze row; replaces `emitPuff` and `emitTrail` internals.
- *Cost:* particle caps: Low 400, Medium 1,000, High 2,500, Ultra 4,000. *Files:* `gfx/vfx.js`. *Accept:* golden-hour Esplanade with an art car passing.

**G36. Lasers, beams, fireworks, confetti** · M
- *Sees:* beams with a hot core and a soft body in the haze, fireworks with trails and a flash that lights the ground through the light field, confetti with flutter.
- *Files:* `gfx/vfx.js`; `game.js` laser field (integrator); `nightburn.js`. *Accept:* night Man viewpoint; flash test passes during fireworks.

**G37. Weather and water effects** · S
- *Sees:* rain as streaks with splashes and a wet, darker playa; a painted rainbow; spray and foam on the lake.
- *Files:* `gfx/vfx.js`, `lake.js`. *Accept:* rain by day, lake at speed.

**G38. Flash safety** · S–M · *may be built at any time; must be in before any public build*
- *Sees:* a new setting, **Reduce flashing**, and a one-line notice on the start screen.
- *Build:* `SAFE` in `gfx/look.js`:
  - **Default rule:** no light, screen effect or HUD element alternates more than **3 times a second**; no hard on/off square wave above 1 Hz over more than 5% of the screen; no full-screen white-out faster than a 250 ms rise; saturated red is never pulsed.
  - **Reduce flashing** (`settings.flash = 'reduced'`): at most 1 Hz, smooth, 40% of the amplitude; strobes become colour sweeps; camera shake halved; the Crude Awakening flash and fireworks become a soft glow.
  - `SAFE.pulse(t, hz)` is the only way to make something blink; it clamps the rate and eases the edges.
  - Fix the inventory in appendix C.
  - **Test:** a harness script records 180 frames at 60 fps during the bus drop, a club drop, the Man burn, fireworks and Crude Awakening, computes mean brightness per frame and counts opposing changes of more than 10%: at most 3 per second in default mode, at most 1 in reduced mode.
- *Files:* `gfx/look.js`, `index.html` (setting row, by the UI track), fixes in each owner's file. *Accept:* the test passes in both modes.

### Phase 6 — Places and interiors

Each place gets: families and bevels (free from Phase 1), a lighting plan for day and night, and one "hero detail". Interiors do not use the light field; each room has its own small set of lights and a room colour.

**G39. Clubs and sound camps** · M — *Sees:* indoors, haze you can see beams in, a floor that reflects the lights, a DJ booth with presence, the crowd lit in moving colour instead of flat darkness; outdoors, stages with speaker stacks and truss lighting that throw big pools. *Build:* a room fog term and a fake floor reflection (mirror the emissive layer under the floor), beams through `VFX.beam`, at most 3 real spot lights, light show through `SAFE`. *Files:* `clubs.js`, `dj.js`. *Accept:* club viewpoint: under 8% of the frame near-black (26% today); flash test passes.

**G40. Shops, cinema and the mansion** · M — *Sees:* warm lit interiors seen through glass from the Esplanade at night; the cinema's projector beam in haze; the mansion (already the most finished place) gains water caustics, lantern pools and fabric that glows. *Files:* `shops.js`, `cinema.js`, `mansion.js`. *Accept:* mansion and Esplanade at night.

**G41. Stone Stadium** · M — *Sees:* carved stone with worn edges and moss-free desert weathering, a striped dusty pitch, floodlight cones at night, team colours on banners and glowing players. *Files:* `stadium.js`. *Accept:* stadium viewpoint (`06-stadium` in `tools/scenes.json`) day and night.

**G42. Oasis Lake** · M — *Sees:* turquoise shallows to deep teal with a foam line on the shore, rippled sand, palms with real fronds; at night a moon path on the water and the dock lights and neon reflected in it. *Build:* shore foam and depth colour in the water shader; night reflection by reading the light field and the moon direction. *Files:* `lake.js`. *Accept:* lake viewpoint, day, golden hour and night (night beach no longer black).

**G43. The Moon and the space trip** · M — *Sees:* a storybook Moon: soft craters with rim light, a huge Earth, the nebula in the game's palette, the note sculpture in gold. *Files:* `moon.js`. *Accept:* the full trip without a black or white frame.

**G44. Fort Confetti and its vehicles** · M — *Sees:* toy-military shapes in candy camouflage, runway lights at night, paint clouds from the jets. *Files:* `fort.js`, `fortvehicles.js`. *Accept:* fort flyby.

**G45. Airport, plane and the skydive** · S — *Sees:* the first minute of the game (the plane, the jump, the city from the air) in the new look: cloud layer, the city's colours by district, at night a carpet of pools. *Files:* `intro.js` grade values; plane builder in `game.js` (integrator). *Accept:* the opening drop by day and by night.

### Phase 7 — Interface

**G46. A lighter HUD** · M
- *Sees:* much more of the game. The quest card shrinks to one line 6 seconds after it changes. The controls bar shows only what matters right now (one to three actions) and the full list on demand. The top-right panel becomes a single row: hearts, water, money; stars appear only when the Rangers are looking. Good vibes and gifts move to the phone.
- *Build:* move the HUD styles out of `index.html` into `gfx/ui.css` as the first step (one clean diff), then restyle as cream "paper ticket" cards with the dust-print title font, using the palette as CSS variables. `HUD.tick(state)` in a new `gfx/hud.js` owns the collapse timers and the contextual controls. An original SVG icon set replaces emoji in the HUD and map.
- *Files:* `index.html`, `gfx/ui.css`, `gfx/hud.js`. *Accept:* HUD covers **≤ 9%** of a 1440 × 900 screen in normal play (17.8% today, measured by `hud.js`); text stays at 12 px or larger; touch layout still works.

**G47. Map and minimap** · M — *Sees:* a painted map: cream paper, inked streets, districts tinted with their night colours, small illustrated landmarks, art cars as little icons; a night version after dark. Minimap 150 px with the same art. *Files:* `gps.js`, map drawing in `drawLayout` and `drawMinimap` (`game.js:801`, `:5181`, integrator). *Accept:* the map viewpoint; every existing map feature still works.

**G48. Phone, pause, settings, shop, dialogs** · M — *Sees:* the same panels in the new card style; the settings gain **Reduce flashing**, a frame-rate readout, and a note beside options that need a reload. *Files:* `index.html`, `gfx/ui.css`, `economy.js` (shop markup). *Accept:* every panel at 1440 × 900 and at phone size.

**G49. Start screen, loader and title** · M — *Sees:* the loading art stays and becomes the key art. The menu sits over a live, slowly turning golden-hour view of the city with Phoenix perched in the foreground, not a dimmed night shot. A painted wordmark. The intro film takes the new grade. *Files:* `index.html`, `gfx/ui.css`, `intro.js`, `teaser.js`. *Accept:* the start-screen shot is one you would post.

### Phase 8 — Release pass

**G50. The quality ladder, verified** · M — measure every baseline viewpoint on Low, Medium, High and Ultra, day and night; fix whatever misses section 5. Test Low on a real phone and Medium on a friend's weaker laptop (owner decision D6). Remove `?look=old` code paths that are no longer needed.

**G51. Credits, clean-up and download** · S — update `CREDITS.md` (fonts, three.js vendored, KayKit rig and animations still used, Kenney removed if G23 landed). Delete what the game never loads: `assets/hdri/` (4.7 MB), the unused `assets/tex/` sets, and the `.glb` twins of the `.json` models, after confirming nothing references them. Check the first-load size against section 5.

**G52. Before and after** · S — re-shoot all baseline viewpoints, build a before/after page, add a "Graphics overhaul" section to `REVIEW.md` with one row per item, and hand the owner stills for the trailer.

---

## 5. Performance budget

**The rule: the overhaul ships faster than the baseline at every viewpoint on High, and no feature exists without a row in the quality table.**

Targets, measured with the same harness, same machine, same resolution (2160 × 1350 for High):

| Per frame | Low (phones) | Medium | High | Ultra |
|---|---|---|---|---|
| Median frame, every baseline view, this Mac | ≤ 15 ms | ≤ 17 ms | **≤ 20 ms (50 fps), p95 ≤ 25 ms**; light views at the 60 cap | ≤ 33 ms |
| Draw calls (whole frame) | ≤ 400 | ≤ 550 | **≤ 700** | ≤ 950 |
| Triangles | ≤ 0.7 M | ≤ 1.5 M | ≤ 3.2 M (Giant City ≤ 4.0 M) | ≤ 5 M |
| Live textures / memory | ≤ 120 / 120 MB | ≤ 180 / 200 MB | ≤ 250 / 300 MB | ≤ 300 / 400 MB |
| Real lights lit at night | 2 | 3 | 5 | 7 |
| Housekeeping per frame (not drawing, not game logic) | ≤ 4 ms | ≤ 4 ms | ≤ 5 ms | ≤ 6 ms |

Today on High: 18–36 ms, 560–1,900 calls, 0.8–4.0 M triangles, 980–1,250 textures, 9–10 lights.

Feature table (`Q` in `gfx/look.js`):

| Feature | Low | Medium | High | Ultra |
|---|---|---|---|---|
| Resolution cap / anti-aliasing / shadow map | 0.75× / off / none | 1× / 2× / 1024 | 1.5× / 4× / 2048 | 2× / 4× / 4096 (all as today) |
| Stylised light model (G9) | yes | yes | yes | yes |
| Surface detail (G12) | gradient only | + 1 noise read | full | full |
| Automatic bevel (G12, at load) | off | sides ≥ 0.5 m | ≥ 0.15 m | ≥ 0.15 m |
| Light field (G10) | far field | + near 512² at 2 Hz | near 1024² at 4 Hz + fog | 8 Hz + 2 fog reads |
| Cloud shadows, wisps, beam halos (G11) | off | cloud shadows | all | all |
| Depth pass (G13) | off | off | 8 samples | 12 samples |
| Bloom | off | on | on | on |
| People: hero + mid, crowd share | 1 + 6, 30% | 4 + 16, 60% | 8 + 30, 100% | 12 + 48, 100% |
| Particles | 400 | 1,000 | 2,500 | 4,000 |
| Fire cards | 30 | 60 | 90 | 120 |

**What pays for the new work** (Phase 0, numbers to be confirmed by G1): sprites batched (−120 calls, measured count); signs merged through the atlas (est.); one draw per tile (est. −300 to −600); shadow proxies (−250); 4 to 5 real lights removed from every pixel at night; characters at one draw each; housekeeping from 9–13 ms toward 5 ms.

**How it is measured after each phase:** run the five harness batches (`dayA dayB nightA nightB goldA`) on the branch, on High, then Low, Medium and Ultra for the three heaviest views (the Man, camp street, burners close-up). Put the table next to the baseline in the phase's review. A phase is not finished if any High view is slower than its baseline or over the High column above. Because the real window was not measured, G1 also asks the owner for one reading of the game's own frame-rate display in the Phoenix app at the Man, so offscreen and real numbers can be compared once.

**Download budget.** Today 8.8 MB uncompressed on first load. The overhaul's art is **made in code**: no models, no textures and no HDRIs are added. Added: three.js and fonts from the game's own folder (+0.9 MB in the repo, replacing 0.53 MB that came from other servers), and about 0.3–0.4 MB of new module source (about 0.1 MB compressed). Removed: the Kenney car files (0.7 MB) if G23 lands. **Ceiling: first load no larger than today, and +3 MB at most if the owner chooses the sourced-characters fallback (D2).** Anything sourced must be CC0 or equally free and go into `CREDITS.md`. Serve with compression turned on (the Python test server does not compress; a real host should).

---

## 6. Schedule, ownership, branch and reviews

### 6.1 Branch and worktree

- Branch `gfx/overhaul`, in its own worktree at `~/Documents/GitHub/phoenix-gfx`. **The main folder is never touched**: the owner's Phoenix app plays straight from it.
- Each item is built on a short branch `gfx/G<n>-<name>` off `gfx/overhaul`, in the builder's own worktree, and merged back into `gfx/overhaul` by pull request. Nothing goes to `main` without the owner's approval.
- The integrator merges `main` into `gfx/overhaul` at the start of every item and before every review, so other people's work keeps flowing in. Conflicts in `game.js` are resolved by the integrator only.
- After the owner approves a phase in the **Phoenix Preview** app, that phase is merged to `main` (smaller merges, less drift). `CODEOWNERS` asks composerNYC and itsphini to review pull requests to `main`.
- No commits or pushes by builders outside their own branches. Stage files by name.

### 6.2 Who owns which files (one builder per track at a time)

| Track | Owns | Items |
|---|---|---|
| **A · Engine (the integrator)** | `game.js`, `fx.js`, `fuse.js`, `gfx/look.js`, `gfx/shade.js`, `gfx/lightfield.js`, `gfx/surface.js`, `gfx/post.js`, `gfx/atlas.js`, `test/gfx/`, `vendor/` | G1–G3, G5–G16, wiring for everyone |
| **B · People** | `gfx/people.js`, `gfx/phoenix.js` | G17–G21 |
| **C · World kit** | `gfx/campkit.js`, `gfx/carkit.js`, `gfx/landmarks.js`, `tents.js`, `props.js`, `bigcity.js`, `playa.js` | G22–G27, G31 |
| **D · Art** | `artcars.js`, `artcars2.js`, `masters.js`, `dali.js`, `gunkit.js`, `weapons.js`, `voidkey.js`, `stadenco.js`, `b2b.js` | G28–G30, G32, G34 |
| **E · Effects** | `gfx/vfx.js`, `gfx/fire.js`, `nightburn.js`, `crude.js`, `trip.js`, `missionkit.js` | G4, G33, G35–G37 |
| **F · Places** | `clubs.js`, `dj.js`, `shops.js`, `cinema.js`, `mansion.js`, `stadium.js`, `lake.js`, `moon.js`, `fort.js`, `fortvehicles.js`, `harry.js`, `eggs.js`, `intro.js` | G39–G45 |
| **G · Interface** | `index.html`, `gfx/ui.css`, `gfx/hud.js`, `gps.js`, `economy.js`, `teaser.js`, `whatsnew.js` | G46–G49, the settings row of G38 |

Rules: **only Track A edits `game.js`.** Other tracks deliver functions in their own modules and name the seam to wire; the G3 seams cover the predictable ones up front. Story files (`story.js`, `friday.js`, `saturday.js`, `sunday.js`, `raid.js`, `sides.js`) are not owned by this plan: they are where the other contributors work, and they get the new look for free through Phase 1.

### 6.3 Order

1. **Phase 0, in sequence:** G1 → G2 → G3. Then G4 (track E) in parallel with G5 → G6 → G7 (track A). Gate.
2. **Phase 1:** G8 → G9 → then G10, G12 and G13 need care because all three write shader code: one builder (track A) does them in the order G9, G12, G10, G13, with G11, G14, G15, G16 after. In parallel from the start of Phase 1: **track G (G46–G49)** and **G38**, which touch none of those files.
3. **Phases 2, 3, 4 in parallel** once G9 and G12 are merged: track B (G17 → G18 → G19 → G20 → G21), track C (G22 → G23, G24, G25 → G26 → G27 → G31), track D (G28 needs decision D3; G29, G30, G32 can start at once).
4. **Phase 5** once G4 and G10 are merged: track E (G33 → G35 → G36 → G37), G34 by track D.
5. **Phase 6** once Phases 1 and 5 are merged: track F, places in any order, one at a time.
6. **Phase 8** last, in sequence.

At most four builders at once, one per track, so no two builders hold the same file.

### 6.4 Reviews

- **Per item:** the builder runs the harness (day, golden hour, night), the world fingerprint, the cache-tag check and the item's acceptance check, and attaches before/after shots.
- **Per major phase (0+1, 2, 3+4, 5+6, 7, 8):** **one Fable review** of the whole phase diff, given the code and the shots, not the builder's conclusions. Every finding is fixed, including LOW. Then **one confirming review**. The finish line is set before the first review: **no CRITICAL or HIGH findings open and every finding fixed.** No third round; anything new after the confirming review becomes a tracked item in `REVIEW.md`.
- **Owner check** after each phase's confirming review, in the Phoenix Preview app.

---

## 7. Risks, and the decisions only the owner can make

### 7.1 Risks

| # | Risk | How the plan handles it |
|---|---|---|
| R1 | **The diet does not reach its numbers.** The split of draw calls by owner was not measured, so G5–G7's savings are estimates. | G1 measures the split first. The gate after Phase 0 stops the work before any cost is added. If tiles are a small share, effort moves to fused props and vehicles. |
| R2 | **Offscreen numbers differ from the real window.** | One owner reading in the Phoenix app (G1). Budgets are relative to the baseline measured the same way, so the comparison holds either way. |
| R3 | **Shader-chunk patches are fragile.** A replace that silently fails leaves the old look. | Every patch asserts it changed the text (`?gfxdebug`). three.js is pinned at r170 and served locally. |
| R4 | **The seeded world shifts** and saves or multiplayer rooms break. | The fingerprint check on every item; new variety only from separate generators; ids never renamed. |
| R5 | **Code-built characters may not reach "animated film" charm.** This is the item with the most taste in it. | G17 is built and shown to the owner before G18–G21 start. Fallback D2. |
| R6 | **Longer legs on the old animations slide or float.** | Measured acceptance in G17; fallback keeps the original proportions. |
| R7 | **`game.js` merge conflicts** with the owner's and collaborators' ongoing work. | Only the integrator edits it, seams go in once and early, `main` is merged in before every item. |
| R8 | **Texture memory** (about 1,500 canvas textures) on phones. | G5, with a hard budget per level. |
| R9 | **Depth texture with anti-aliasing** may not resolve on some devices. | G13 turns itself off there; the game looks as it does on Medium. |
| R10 | **Automatic bevel** changes a shape that gameplay relied on visually (screens, tiles). | `userData.raw` opt-out; shapes only, collisions are separate data and do not change. |
| R11 | **Scope.** 52 items is a large body of work. | Phases are ordered by visible gain; the game is shippable after any merged phase. Phases 0, 1, 2, 7 and items G28, G30, G38 are the release-critical set. |
| R12 | **Art rights.** I am not a lawyer; appendix B is a cautious reading, not legal advice. | Owner decision D3; a qualified check before the public release. |

### 7.2 Decisions for the owner (defaults in bold, so nothing waits)

| # | Decision | Default |
|---|---|---|
| D1 | The look: "Painted Dust" (rich stylised) as described in section 2? | **Yes.** Built behind `?look=old` so you can compare at any time. |
| D2 | Characters: built in code on the current skeleton (original, no download), or a sourced CC0 character set (about +2–3 MB, a different skeleton, less original)? | **Built in code.** You see G17 before the rest of Phase 2 goes ahead. |
| D3 | Art that imitates named artists: replace with originals as in appendix B, and keep only the long-dead masters? | **Yes, replace before any public release**, keeping internal ids. Have someone qualified confirm the "keep" list. |
| D4 | Stay in three.js on WebGL, r170, served from the game's own folder? | **Yes.** WebGPU and a newer three.js are revisited after release. |
| D5 | Flash rule: at most 3 flashes a second by default, plus a "Reduce flashing" setting and a start-screen notice? | **Yes.** |
| D6 | Which weaker machines count? I could only measure this MacBook Air. | **One friend's laptop for Medium and one phone for Low**, named by you, tested in G50. |
| D7 | Merge to `main` phase by phase after you approve each, or once at the end? | **Phase by phase.** |
| D8 | Tell kinetogenic and itsphini: gameplay work on `main` carries on; restyling work waits for the branch? | **Yes, a short note from you** when G3 lands. |

### 7.3 What I could not verify

- The frame rate in a real window (not allowed to open one).
- Any phone, or any machine weaker than this M2 Air.
- Which objects own the roughly 1,300 ordinary draw calls (G1 measures it).
- What makes up the 9–13 ms of per-frame housekeeping (G1 measures it).
- The 0.9 GB texture figure: computed from texture sizes, not read from the graphics driver.
- Whether the depth texture resolves with 4× anti-aliasing on every device (G13).
- The import-map approach of G2 on every target browser (it is standard, but untested here).
- The legal status of each artwork in appendix B.
- The images in `docs/bible/img/` (for example `pumpkin.jpg`, `baby.jpg`): I did not open them; check them with D3.

---

## Appendix A. The harness

In the main folder, untracked: `tools/gfxplan/`. Copy it to `test/gfx/` on the branch (G1).

```
# from the repo root; offscreen, never opens a window; one Electron at a time
python3 -m http.server 8791 --bind 127.0.0.1 &            # stop only this server afterwards
BATCH=dayA  desktop/node_modules/.bin/electron tools/gfxplan    # also dayB nightA nightB goldA duskA
ONLY=man,camp-street BATCH=nightA GFX=low PR=0.75 desktop/node_modules/.bin/electron tools/gfxplan
SKIP_INTRO=1 EVAL_FILE=gfxplan/split.js desktop/node_modules/.bin/electron tools     # profile.js breakdown.js tex.js hud.js worldhash.js
```

| File | What it does |
|---|---|
| `main.js`, `views.json` | 16 viewpoints × time of day: screenshot plus one `ROW {...}` line with frame ms, calls, triangles, textures, programs, lights. `GFX` and `PR` choose level and resolution. |
| `split.js` | Frame split: scene draw, shadow pass, effect passes, everything else. |
| `profile.js` | Logic-only time, draw-only time, resolution and quality-level tests. |
| `breakdown.js` | Draw calls by kind (mesh, rigged, instanced, sprite) for main and shadow passes; lights lit at night. |
| `tex.js` | Texture sizes and counts, scene totals. |
| `hud.js` | HUD coverage in percent; first-load bytes by host. |
| `worldhash.js` | The seeded-world fingerprint (G1). |
| `stats.py` | Brightness and saturation of each shot (convert to BMP with `sips` first). |
| `ui.js` | Start screen, map and pause shots. |

Baseline shots: `tools/shots-gfxplan/` (`day-*`, `gold-*`, `dusk-*`, `night-*`, `ui-*`). Times: day 13:00, gold 17:27, dusk 18:42, night 23:00.

Cache-tag check (prints nothing when every importer agrees):

```
grep -ho "\./[a-z0-9/]*\.js?v=[0-9]*" *.js gfx/*.js | sort -u | sed 's/?v=/ /' | awk '{a[$1]=a[$1]" "$2} END{for(k in a) if (split(a[k],b," ")>1) print "MISMATCH",k,a[k]}'
```

## Appendix B. Original art in place of imitations (G28)

Cautious reading, not legal advice. **Keep** = artist dead well over 70 years and the work old; **Replace** = living, recently dead, or a work that may still be protected. Internal ids never change.

| Now (id) | Verdict | Original replacement |
|---|---|---|
| Starry Night Express, Sunflower Cruiser (Van Gogh) | Keep | — |
| Water Lily Barge (Monet); Monet and Van Gogh installations in `masters.js` | Keep | — |
| The Great Wave (Hokusai), The Golden Kiss (Klimt), Pointillist Parasol (Seurat), The Scream (Munch) | Keep | — |
| Cubist Bull (`cubist`) | Replace | **Scrapyard Stag**: a stag welded from road signs and car bonnets, antlers of rebar with lantern tips |
| Harlequin Carousel (`harlequin`) | Replace | **Patchwork Carousel**: quilted hare, tortoise and heron going round under a stitched canopy |
| Mask Parade Float (`mask`), crowd and post masks | Replace | **Faces of the Playa**: papier-mâché sun, moon, fox, owl and wind faces; mouths are the poofers |
| Dalí's Mustache Mobile (`mustache`) | Replace | **Captain Whiskers**: a walrus submarine on wheels with a brass periscope |
| Space Elephant Walker (`elephant`) | Replace | **The Stilt Heron**: a long-legged heron walker carrying a lantern pagoda |
| `dali.js` creatures, the Lobster Phone, the melting clocks and the Dream | Replace | **The Mirage**: an original dream set of drooping sundials, a staircase of floating doors and **the Oracle Radio**, a velvet-voiced valve radio with an enormous moustache of antenna wire |
| Picasso and Dalí installations in `masters.js` | Replace | **The Mirror Canyon** (walk-through leaning mirrors) and **The Clockwork Orchard** (brass trees whose fruit are slow pendulums) |
| Frida's Garden (`kahlo`) | Replace | **Marigold Garden**: a flower-altar float with marigolds, paper bunting and hummingbirds |
| Boogie Woogie (`mondrian`) | Replace | **Pixel Quilt**: a grid car whose rounded cells light like a step sequencer in time with the music |
| Composition VIII (`kandinsky`) | Replace | **The Score**: a car made of a curling five-line staff, the notes are seats, and it plays what is written on it |
| Soup Can Cruiser (`warhol`) | Replace | **Sticker Bomb Bus**: a bus plastered in huge original fruit-crate stickers |
| Radiant Baby (`haring`) | Replace | **Chalk Dragon**: a blackboard-skinned dragon the crowd has chalked on; glows like UV chalk at night |
| Infinity Pumpkin (`kusama`) | Replace | **Lantern Gourd**: a giant paper gourd with star-shaped windows and a swarm of fireflies |
| Son of Man Express (`magritte`) | Replace | **Cloud Commuter**: a locomotive whose smoke is a tethered cloud that rains glitter |
| Cut-Out Dancer (`matisse`) | Replace | **Paper Reef**: layered paper coral and fish that sway |
| Blaster families after Pollock, Kusama, Haring, Lichtenstein, Kandinsky, Magritte, Dalí, Picasso; "Hirst" pieces in `game.js` and `props.js` | Replace the names and motifs | Describe by technique: **Splatterwork, Confetti Dots, Doodle, Halftone, Shapes, Daydream, Mirage, Facets**, each with newly drawn patterns |
| Blaster families after Van Gogh, Monet, Hokusai, Munch | Keep | — |

## Appendix C. Flashing inventory (G38)

| Where | Today | Fix |
|---|---|---|
| `stadenco.js:83` LED floor | white on every other 1/16 s: 8 flashes a second for 1.6 s | `SAFE.pulse`, at most 3 a second, eased |
| `game.js:4083` light bar | hard switch at 2.5 Hz | eased, 2 Hz |
| `game.js:5228` | hard switch at 2.2 Hz | eased |
| `fx.js:279` wanted-level edge | red and blue hard switch at 1.4 Hz, saturated red | cross-fade, amber and blue |
| `index.html` `@keyframes flash`, `dj.js`, `b2b.js` (`steps(2)`) | up to 3.3 Hz | 2 Hz, eased |
| `props.js:438` beacon | 1.3 Hz blip | fine; route through `SAFE` |
| `crude.js` blast flash, `X.flash()` | one full-screen white flash | 250 ms rise, capped brightness; soft glow in reduced mode |
| Club and stage light shows (`clubs.js`, `dj.js`) | beat-synced pulses, 2–2.3 Hz | route through `SAFE`, limit contrast |
| Fireworks, lasers, fire | irregular | flicker limited to 20% amplitude; test covers them |
| `fx.js:236` punch zoom jitter (60 rad/s) | motion, not brightness | halved in reduced mode |
