# Phoenix in the Dusty City

An open-world browser game set at a desert arts festival. You play Phoenix, a fiery bird-person the Rangers are looking for.

The week runs Thursday afternoon to Sunday night, about an hour of play, with something to do each day: the Man burns Saturday night and the Temple on Sunday. Every new week starts on a drop plane you fly yourself. The first mission: land in the Stone Stadium next to the Man, where two teams of living stones (the Lava Rocks and the Granite Giants) play soccer with a huge stone ball. Run into the ball to join the match. Pick up very artistic paint guns (nobody gets hurt), and stay one step ahead of the Dusty City Rangers by hiding in porta-potties, dancing in crowds and swapping costumes.

![Before and after the overhaul](docs/before-after.jpg)

## Play it

- **In your browser, nothing to install:** https://composernyc.github.io/phoenix-in-the-dusty-city/
- **Downloaded, on a Mac:** on GitHub click **Code → Download ZIP**, unzip it, then double-click **Play Phoenix.command**. It starts a small local server and opens the game in your browser. Keep the Terminal window open while you play, and close it when you're done.
  - The first time, macOS may ask whether you want to open it. Right-click the file, choose **Open**, then **Open** again.
  - Opening `index.html` directly does not work, because browsers block the 3D models from loading from a plain file.
- **Downloaded, on Windows:** double-click **Play Phoenix.bat**. It needs Python installed (from python.org, or the Microsoft Store). If you don't have Python, just use the browser link above.
- **As a Mac app (for working on the game):** run `desktop/build.sh` once (needs Node). It installs **Phoenix** in your Applications folder. The app loads the game straight from this folder, so after you change the code press **⌘R** in the app to see it. Only rebuild if `desktop/main.js` or the icon changes. **Game → Show Game Folder** opens the code, **⌥⌘I** opens developer tools.
- Keyboard and mouse work best. Phones and tablets get touch controls.

Progress saves automatically in the browser you play in. The online and downloaded copies keep separate saves.

## Controls

| Key | Action |
|---|---|
| W A S D, mouse | Move, look (click to lock the mouse) |
| Space | Jump out of the plane, open your glider, jump. On a bike or in an art car: **turbo** (rockets, about 10 s of flight); in the air on a rocket bike: tricks |
| W while skydiving | Dive or glide toward where you look |
| Left / right mouse, Z | Fire, aim; Z also fires. With the Void Key, hold the click (good on a trackpad) or the right mouse button to look through the scope, C zooms it (ammo is limited; the count is next to the crosshair) |
| 1–0 | Switch guns |
| Mouse wheel | Zoom the camera (or the sniper scope) |
| F (on foot) | Look at Phoenix: mouse to circle him, wheel to zoom, F to go back |
| Q | Tap: put the gun away or take it out. Hold: gun wheel, point with the mouse, let go to pick (radio when you drive an art car) |
| R | Reload (an empty gun reloads by itself) |
| B (or Z with no gun out) | Dodge roll (Rangers can't grab you mid-roll) |
| B | Call the drop plane and jump again (or step on a glowing launch pad) |
| E | Interact: hide in a porta-potty, change costume at a free closet, board, talk, gift, admire art, borrow a cyclist's bike, sit in the cinema, fly a jet at Fort Confetti. High on a rocket bike: let go and fly |
| Shift | Run, pedal hard, floor the art car |
| V | Fly (if you have stars, Rangers follow on jetpacks; Shift outflies them). V again high up glides you down gently |
| X | Melt time (after the Dream quest) |
| F · H | Flame cannons, horn (on a bike: the bell; ring it near cyclists for a parade) |
| G | Dance (dancing in a crowd hides you from Rangers) |
| Tab | Phone: jobs, rides (call any car or jet to you, free), shop, gliders, outfits, stats |
| M · P · K · T | Map, pause and settings, photo mode, skip an hour |
| Numpad number, or M then a number | Find an art car (Full Throttle is listed on the map too): it blinks on the map and minimap for a minute (Enter to go now, . to stop). Full Throttle, the pontoon boat, is #1 |

## New: rocket bikes, the cinema, Fort Confetti and secrets

- **Rocket bikes.** Every bike is rideable, and cyclists lend theirs (E). Space lights the rockets; Space again in the air does a barrel roll, backflip or tail whip.
- **The Phoenix Picture Palace** at 7:07, between your camp and the Man: sit on any seat (E), 1–9 pick a film, ← → change film, Space pauses, F full screen, O plays a video from your own computer.
- **Fort Confetti** at the 7:12 corner, past the dinosaur: paint jets (F-15 style), helicopters, bombers and Splat Tanks, all free. Four badge challenges make you Wing Commander. The Homeward Cannon fires you back to camp.
- **Secrets.** 18 hidden surprises and 12 golden ducks; the phone's Secrets tab keeps count and the All-Knowing Owl by the cinema gives riddles.

## Dusty Dollars

Your money is the green number at the top right.

- **Blast from far away.** Splashing a Ranger or a burner pays more the farther away they are: about $13 at 10 m, $41 at 45 m, double at 110 m and beyond. The same person pays again after a few seconds.
- **Stay wanted.** Every full minute you keep stars pays: 1★ $20, 2★ $50, 3★ $100, 4★ $180, 5★ $300. The line under the stars counts down to the next payday.
- **Work.** Every side job pays dollars. New jobs on the Esplanade: Mural Painter (7:00), Shooting Gallery (8:00), Sky Courier (6:30), Playa Photographer (4:00), Dust Devil Wrangler (2:30), Porta-Potty Patrol (9:30, finish it for a VIP potty the Rangers can't see you enter), and Stone Cup Striker (Pebble, outside the stadium). Any goal you score in the Stone Cup pays a prize.
- **Walk into the shops** on the Esplanade (they're on the map, M). In the Blaster Shop every blaster floats on its own pedestal: walk up and press E to buy it. There are also ammo crates, a wrap bar, cars and Ranger lemonade. The five food places (Flapjack Shack, Popsicle Playa, Grilled Cheese Collective, Pickle Palace, Noodle Nebula) bring hearts back, and water is free.
- **Spend it** in the phone's Shop tab: ammo for the blasters you own, blasters (you start with the Void Key; the shop is the only place to get the others), wraps for blasters and cars, five cars from Playa Motors (delivered next to you; floor it with Shift and the Rangers come), and lemonade for the Rangers when the stars get too hot (one star off, or a party that clears them all).

## The Giant City

Past the old city and Walk-in Camping the streets keep going: fourteen more rings, Gypsum to Twilight, in a full circle around everything, out to 1.3 km. Counting the old ones there are exactly **28,000 tents**, and you can walk into every one of them (prizes at 10, 50, 100 ... 28,000 tents explored).

- **20 places:** Phoenix Square, the Dust Devil Fair, the Midnight Market, Neon Alley, Velvet Row, Skate Canyon, the Boneyard, Rocket Base, Pirate Cove, Balloon Harbor, Bass Canyon, the Lotus Garden, the Dust Devil Express roller coaster, the Great Pyramid, the Landing Site, the Stone Circle, the Lighthouse, the Dust Maze, the Giant Chessboard and The Duck.
- **6 more clubs** (8 in all), **7 more shops** (two of them Blaster Shops), **10 food stalls** and two stages.
- **Rides** (press E): Ferris wheel, carousel, balloon, rocket, roller coaster, and the **Dust Rail**, a train with 12 stations around the city.
- **19 golden chests**, $1,000 each, and a bonus for finding all of them.

Everything is on the map (M) under *Giant City* and *Dust Rail*. Zoom out to see the whole city.

## The Deep Playa

Between the Temple and the Giant City there are **15 more places**: the Oasis, the Fire Octopus, Sky High (swing ride and drop tower), the Sandcastle, Mushroom Forest, Thunder Lanes (giant bowling), the Toy Box, the Dust Drive-In, Tumbleweed Town, the Moon, the Giant Piano, the Jumbo Jet, the Sky Whale, the Big Heart and the Great Campfire. With them come a night club (Cloud Nine), a Blaster Shop, four food stalls and ten more golden chests.

## The Rangers

The stars at the top right are your wanted level, 0 to 5. Each star is harder to earn than the last, and 5 takes a long chase. With no stars the Rangers leave you alone: you only get a first star by blasting someone or speeding, or when the story calls for it. Once you have one, Rangers see in a cone (shown on the minimap) and see less at night, in dust storms and in crowds. Splashing them stuns them for a while but raises your stars. **Blasting a burner or a Ranger always brings the Rangers**: you get at least one star, and every Ranger nearby runs to where you fired from. To lose them, break line of sight and stay hidden: a porta-potty (unless they saw you go in), a dancing crowd, a new costume from a free closet, or a dust storm. More stars bring more Rangers, a truck, drones and searchlight towers. **From 3 stars a Ranger helicopter** flies in, hovers near where they last saw you and ropes a squad down (4 Rangers at 3★, 6 at 4★, 8 at 5★), then circles with a searchlight and comes back for another drop, sooner the more stars you have. **At 4 stars a SWAT team** arrives in a black van: six armored officers who run faster than Rangers and shake off your blasts in about half the time. If you get far away, the van comes after you. At 5 stars the blimp joins in. **Flying with stars?** Rangers who are after you strap on jetpacks and can grab you in mid-air. They get faster with more stars, but boosting with Shift always beats them, and they land when you do. If a Ranger grabs you, **mash Space to break free**: escape and they land on their backside, but your wanted level goes up. It gets harder with more stars, more Rangers close by, and every recent escape. Fail and it's just a friendly chat at the Ranger outpost.

## What's in the folder

| File | What it is |
|---|---|
| `index.html` | Page, HUD and menus |
| `game.js` | The game: world, characters, vehicles, quests, flight, the drop, guns, the Ranger manhunt, crowds |
| `fx.js` | The look: height fog with sun glow, rim light, sky with the Milky Way, color grade |
| `weapons.js` | The ten artist guns, their projectiles, splats and sounds |
| `economy.js` | Dusty Dollars: distance payouts, star pay, the shop, wraps, Playa Motors cars, lemonade and the money jobs |
| `props.js` | Drop plane, gliders, porta-potties, Ranger drones, towers, helicopter, blimp and outpost, launch pads, closets, camp decor |
| `shops.js` | The walk-in shops: the Blaster Shop (5:15) and the five food places on the Esplanade, with sliding doors, shopkeepers and themed rooms |
| `clubs.js` | The night clubs: Club Underglow (3:45) and The Velvet Mirage (8:15), indoor dance floors with a booth you can take over |
| `bigcity.js` | The Giant City: 27,196 tents as plain numbers (real models only near the camera), the 20 places, rides, the Dust Rail, chests, and the far stand-ins that keep it fast |
| `intro.js` | The opening film: its shots, captions and music, ending in the title. The loading screen itself is in `index.html` |
| `playa.js` | The Deep Playa: the 15 places between the Temple and the Giant City, and the list of ground the missions need kept free |
| `stadium.js` | The Stone Stadium: stone colosseum, the stone soccer teams, the giant ball and the match |
| `dali.js` | Dream folk and the wandering dream sculptures (Lost Lighthouse, Tea Camel, Oracle Radio) |
| `masters.js` | The four art gardens: Monet, Van Gogh, the Mirror Canyon and the Clockwork Orchard |
| `artcars.js` | Art cars: Starry Night Express, Sunflower Cruiser, Water Lily Barge, Scrapyard Stag, Patchwork Carousel, Captain Whiskers, the Stilt Heron, Faces of the Playa |
| `artcars2.js` | Art cars: the Great Wave, Marigold Garden, the Golden Kiss, Pixel Quilt, the Score, Sticker Bomb Bus, Chalk Dragon, Lantern Gourd, the Scream, Cloud Commuter, Paper Reef, Pointillist Parasol |
| `assets/` | 3D characters, animations and vehicles (`.json`), sky images (`hdri/`) and textures (`tex/`) |
| `PLAN.md`, `PROGRESS.md` | The overhaul plan and what was done |
| `Play Phoenix.command` | Double-click launcher |

## Coming back to work on it

Open this folder in Claude Code and ask for what you want next. Ideas that came up:
- a longer story across the whole week
- more burner variety
- saving versions with git

## Credits

Characters and animations: KayKit by Kay Lousberg (CC0). Vehicles: Car Kit by Kenney (CC0). Skies and textures: Poly Haven (CC0). Engine: three.js. Everything else is generated in code. Full list in `CREDITS.md`.
