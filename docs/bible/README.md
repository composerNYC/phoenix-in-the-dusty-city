# Phoenix Bible (sample)

A game bible for Phoenix: everything in the game by category, with a "For Chase" code line on every card.

- Sample page (the first account's artifact): https://claude.ai/artifact/FpEP66ENhps4rXQjByL3cu
- Decisions so far: all secrets with FULL answers (no hiding); all 50 missions, each tagged "In the game" or "Planned"; readers are Phoenix + Chase; owner prefers Phase 2 (spinning 3D) — the spinning was "much better".
- index.html loads artcars.js, artcars2.js and gunkit.js from the game folder (one level up when published, copy them in beside it). Art cars: ART_CAR_TYPES[*].build(). Blasters: gunkit buildGun3D(spec) with the KIT table in weapons.js.
- img/: in-game photos (sunset) + blaster stills.

## Tools (run with the game's Electron: desktop/node_modules/.bin/electron <folder with main.js>)
- tools/photo-runner.js + tools/photo-steps.json: offscreen in-game photos. Serve the game folder with `python3 -m http.server PORT`, then PORT=… OUT=… STEPS=photo-steps.json. Trick: the steps patch renderer.render to force the camera's position/lookAt (moving the player or g.cam() doesn't frame cars well); HUD hidden with a style tag.
- tools/page-check.js: loads the bible page offscreen, saves blaster stills and page screenshots.
Each runner needs a package.json beside it: {"name":"x","main":"<file>.js"}.
