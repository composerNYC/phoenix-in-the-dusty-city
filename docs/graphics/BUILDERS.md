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
