# The Phoenix Bible

Everything in the game on one page: 606 entries in 9 chapters, about 160 spinning 3D models (built by the game's own code) and about 300 in-game photos. Reviewed by Fable four times (review/fable-*.md); every finding applied.

- Live page (composer646 account): https://claude.ai/artifact/Km4ZKLPuwQWPJEqGiUV7V7 (slug 97eb69f8-637c-4d7a-8b21-16482500d5a6)
- First sample (composer79 account): https://claude.ai/artifact/FpEP66ENhps4rXQjByL3cu (sample.html)
- Decisions: show every secret in full; one full card per thing (its "home"), other chapters link with `see`; readers Phoenix + Chase ("For Chase" code line on every card); spinning 3D wherever the game has a standalone builder, in-game photos for places and people.

## Files
- `index.html` the page. `data/<chapter>.json` the content (format: SCHEMA.md). The secrets chapter is `eggs.json` (the upload tool refuses file names containing "secrets").
- `img/photos/<card id>.jpg` in-game photos (1200 px; extra photos of a card are `<id>--2.jpg`…; the Moon trip pictures `moon-trip--2…8` are hand-picked screenshots).
- `build.sh` → `dist/`: page + data + photos as plain files `ph/<id>.jpg` (900 px) + the game's builder modules in `mod/` (moon.js gets two `export`s added in the copy). Publish everything in dist (over 256 files: publish in two calls, the second in patch mode).
- `review/` the Fable reviews.

## Updating ("update the bible")
1. Fix/extend `data/*.json` from the code (only facts from the code).
2. Photos: serve the game folder (`python3 -m http.server PORT --bind 127.0.0.1`), copy `tools/photos.js` as main.js + package.json `{"main":"main.js"}` into a scratch folder, run `PORT=… BIBLE=$PWD/docs/bible [ONLY=id,id] desktop/node_modules/.bin/electron <folder>`. Then convert the PNGs: `sips -s format jpeg -s formatOptions 82 -Z 1200`. Shoot `mission-man` and `mission-ashes` last in their own run (they burn the Man and the Temple). Check every new photo on a contact sheet.
3. `./build.sh`, then check with `tools/check3d.js` (serve dist; env PORT, OUT, SHOTS=top,sec-<section id>,<card id>…; NOBUILD=1 skips the build-every-model pass; WAIT=ms per screenshot).
4. Republish dist to the same artifact.

## In the game
The start screen has a gold GAME BIBLE button (gamebible.js) that opens `bible/index.html` full screen inside the game (Esc or Close returns to the menu). `bible/` is a copy of dist: refresh it with `docs/bible/build.sh --game`. To hide the button, set `BIBLE_ON = false` at the top of gamebible.js.
