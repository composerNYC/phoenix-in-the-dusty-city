# Game review: tracker

Started 2026-12-12. Claude reviews the game and suggests changes; Phoenix and the owner approve, change or skip each one. Each item keeps its number for good.

**Status:** `proposed` · `approved` · `skipped` · `done`

Screenshots behind the findings: `tools/review-shots/` (gitignored). To take them again: `python3 -m http.server 8791 --bind 127.0.0.1` in this folder, then `desktop/node_modules/.bin/electron tools` (scenes in `tools/scenes.json`, pictures land in `tools/shots/`). It uses its own save, so it never touches the real one.

## Done before the review
- **Fewer lasers** (Phoenix's request): about 70% of beams hidden, world layout unchanged. `game.js`, uncommitted.

## Round 1

| # | Area | Finding | Suggestion | Status |
|---|---|---|---|---|
| 1 | Pacing | The whole week lasts about 17 real minutes. You start Sat 6:24 PM and the Man burns at 11 PM, which is about 4 real minutes later (a night hour is 55 seconds, a day hour 12). Objectives 2–5 can't fit before the burn. | Start the week earlier (Thursday morning) and slow the clock so a week is roughly 60–90 minutes, with the burns as the finale. | proposed |
| 2 | Story | Only 6 objectives for the whole week. | A day-by-day story: something to do each day that builds up to the burns. | proposed |
| 3 | Title screen | The "Enter the playa" button is cut off at the bottom of a normal laptop window; the long controls list pushes it down. | Big button near the top; controls behind a "Controls" toggle. | proposed |
| 4 | Plane | The big title card sits right over the plane while you steer. | Smaller, higher, fades faster. | proposed |
| 5 | Freefall | The camera looks at the empty horizon; the city and stadium sit at the bottom edge. | Tilt the camera down so you see where you're landing. | proposed |
| 6 | Landing | Up close, the stadium's cyan target beacon turns into a white wall over half the screen. | Fade the beacon as you get close. | proposed |
| 7 | Phoenix | From behind he reads as a small character in a big witch hat, smaller than the people around him. Not a fiery bird-person. | Redesign: bigger, bird head and beak, flame crest, real wings that flap when flying, ember trail. Phoenix decides the look. | proposed |
| 8 | Camera | The camera goes through roofs and shade structures (at camp the screen filled with green tarp). | Camera collision for roofs and tall things. | proposed |
| 9 | Lasers | Near the Man at night it's still a laser storm, because the whole canopy points at him. | Ask Phoenix: OK now, or cut more right at the Man? | proposed |
| 10 | Burns | The burns are small: the Man glows and has a fire light, but doesn't collapse; no smoke column (PROGRESS.md lists this as not done). | Real burn: flames climb, the Man falls, smoke column, crowd cheers. | proposed |
| 11 | Rangers | Not judged yet from screenshots. | Play-test a chase together and decide if it's too easy or too hard. | proposed |
| 12 | Speed | Test copy ran 14–37 fps; heaviest at the Man at night and the burn. (It ran next to the open game, so real numbers are likely better.) | Performance pass on night scenes. | proposed |
| 13 | Left over | From the overhaul: weapon wheel, dodge roll, rain, separate aim sensitivity. | Pick any you want. | proposed |

**Already looks great:** the Stone Stadium, Center Camp at dusk, art cars at night, the Esplanade under the stars.
