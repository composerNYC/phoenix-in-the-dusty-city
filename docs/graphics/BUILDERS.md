# Rules for every builder on the graphics overhaul

Read `docs/graphics/PLAN.md` sections 2, 4 (rules + your items), 5, 6.2 and appendix A before you start. The owner approved the whole plan with its defaults (2026-12-27).

- Work ONLY in your own worktree and branch. Never touch `~/Documents/GitHub/phoenix-in-the-dusty-city` (the live game) or another builder's worktree. No push, no pull request, no `git stash`. Commit to your own branch often, staging files by name.
- Edit only the files your track owns. If you need a change in a file you do not own (mostly `game.js`), do not make it in your commits: write it as an exact find/replace in `docs/graphics/wiring/<track>.md`, with the reason. The integrator applies it. To test, you may apply it locally in a separate commit whose message starts with `TEMP-WIRING:`; the integrator drops those commits.
- Tests: `test/gfx/run.sh` only. It is offscreen, takes a lock so one run happens at a time across builders, and stops its own server. Never open a window, a browser or an app. Keep runs short. Other builders share the lock: do as much as possible with `node --check` and single-view runs (`ONLY=man`).
- LOOK at your screenshots (Read the png files). Judge them as an art director would: does this look like a polished animated film still, by day AND by night? If not, iterate. Drastic improvement is the job; a passing test is not enough.
- Seeded world: never add, remove or reorder `rnd()`, `R()`, `pick()` calls in world building. New variety uses its own generator. `EVAL_FILE=worldhash.js` must still give: lamps cd96376a, soundCamps f2602371, pads 910f02fa, artCarTypes 97a0d653, givers 9c5d05c4, 50159 obstacles, 58 ramps.
- Cache tags: a changed module gets its `?v=N` raised in every importer; check with the one-liner in appendix A.
- Original designs only: no copying of a specific game's or film's characters, and no real person's likeness.
- New geometry is merged and shares materials. Draw calls are what this game runs out of.
- No commercial music or images. Everything is made in code unless the plan says otherwise.
- Commit messages end with: `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`

## Learned in Phase 0 (2026-12-27)

- **No `flat` varyings in any shader** (one took 57 GB of graphics memory and 500 ms frames on this Mac). **No `discard` in shared opaque shaders**: cut-outs have their own batch material in `gfx/batch.js`.
- Plain MeshStandard/MeshBasic materials with a normal colour map join the shared batches for free. `onBeforeCompile`, other maps, transparency, skinning or a mirrored scale cost one call each.
- Hooks: a new module is plugged in by changing its `null` line in `gfx/index.js` (SURF, KIT, LM, POST, FIRE); raise its `?v` in `game.js`. PEOPLE, PHX, HUD and MENU are wired directly in `game.js`. The light and look API is at the top of `gfx/look.js`; sprites go through `VFX.glow` / `VFX.quad`; sign pictures through `ATLAS.add`.
- Everything that blinks goes through `LOOKS.SAFE` (`window.__reduceFlash` mirrors it for older modules). At most 3 a second, 1 with Reduce flashing.
- A canvas copied to the page again and again needs `getContext('2d', {})`.
- `test/gfx/check.sh` after every edit: syntax of every module and cache tags. `artCarTypes` in `worldhash.js` is now **e43d0fb9** (new names); the other values are unchanged.
- **Timing is only worth reading when `probe` in the ROW line is about 16.4** (a hot, busy or empty Mac gives slow numbers). Limits on High at 2160x1350 (`PR=1.5`), art cars pinned: 22 ms median and 900 calls now, 20 ms and 700 at the end. The Man has almost no room: about 21 ms.
- **Battery:** check `pmset -g batt` before a test run. Under 25% and discharging: keep coding and commit often, but do not start Electron.
- The owner decided (2026-12-27): Phoenix is a person with a golden beak mask, burners have natural proportions.

## Rules added on 2026-12-28 (they override PLAN.md where the two differ)
- **The owner's taste.** Offered a tall, realistic cast, the owner chose the original short figures with big heads: "cooler and cuter". Build everything to fit them: chunky, rounded, toy-like, clear silhouettes, strong colour. Improve what is there; a place or landmark a player knows must still be recognised at once. No realism for its own sake.
- **People** are the original KayKit figures (`makeCharacter`) and the crowd in `gfx/crowd.js`. `gfx/people.js`, `peoplekit.js` and `phoenix.js` load only with `?people=new`; do not build on them. Doors, seats, booths and beds are sized for a figure about 1.8 m tall with a head about 0.8 m wide.
- **Lamps:** `lamp()` from `gfx/lamps.js`, never `new THREE.PointLight`. All lamps share six real lights; a place gets most of its light from light-field pools and glow.
- **Flashes** only through `LOOKS.SAFE`. **Smoothstep** edges in rising order. Texture units stay under 16.
- **Budgets on High at PR 1.5:** 20 ms is the target and 22 ms the limit at camp street, burners-close and the Man, day and night. Triangles at camp street are over budget (3.6 to 3.8 M against 3.2 M): new shapes must not add to a view that is over budget, so replace and thin instead of adding.
- **Cache tags:** do not change any `?v=`; list the modules you changed. New modules start at `?v=1`. The integrator raises them after a merge.
- **Several builders work at once,** each in its own worktree and branch, sharing one test lock. In `game.js` and `index.html` change only the lines you need and do not reformat.
- **Power:** heavy test runs only when `pmset -g batt` says AC Power or the battery is above 35%. Timings count only on AC with `probe` about 16.4. Commit after every step that works.
- **Pictures:** before and after with the same names, day and night, in your own OUT folder. Look at them yourself and fix what looks weak before you report.

## The engine since 2026-12-28 (fix-engine)
- **Test harness.** One start per run; `TWICE=1` starts again. `BOOT=low|medium|ultra` builds the city at that level (`GFX=` only switches it later). `EVAL_FILE=a.js,sleep:70,shot:name,views` runs scripts in order, waits, saves a picture and goes on with the `ONLY` views. It prints `CONTEXT` (was the graphics context lost), `FAILED SHADERS with the context alive` and the totals: a failed shader after a lost context is not a shader bug. `census.js` says what a view is made of, `riders.js` checks the crews of the art cars.
- **Twins share shapes** (`gfx/share.js`): after `compactProp`, call `SHARE.share(root)` on a model that is built more than once. Never change the numbers of a shared shape afterwards.
- **Models leave the graphics card** when nobody has seen them for a minute (`BT.rest(root)`) and come back a millisecond a frame while their stand-in is still up (`BT.fetch(root)` is true when all is there). A model with a stand-in in `bigcity.js` or an art car gets this for free.
- **A closed room** says where its front is: `room.front = [half width, half depth, height, half width of the opening, its height]`. Then nothing is drawn that the walls hide (`ROOM` in `game.js`). Only for rooms with solid walls, a roof and one opening in the +z wall.
- **Matrices.** A mesh that `compactProp` made has `matrixAutoUpdate = false`: move its group, not the mesh. A rider on an art car (`makeRider`) is carried as one piece until `model._pose = true` says the pose is new.

- `test/gfx/names.sh` finds names that are used but never defined, which `check.sh` cannot see. Run it after every merge.
