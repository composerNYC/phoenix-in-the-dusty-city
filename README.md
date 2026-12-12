# Phoenix in the Dusty City

An open-world browser game set at a desert arts festival. You play Phoenix, a fiery bird-person the Rangers are looking for.

The week runs Thursday afternoon to Sunday night, about an hour of play, with something to do each day: the Man burns Saturday night and the Temple on Sunday. Every new week starts on a drop plane you fly yourself. The first mission: land in the Stone Stadium next to the Man, where two teams of living stones (the Lava Rocks and the Granite Giants) play soccer with a huge stone ball. Run into the ball to join the match. Pick up very artistic paint guns (unlimited ammo, nobody gets hurt), and stay one step ahead of the Dusty City Rangers by hiding in porta-potties, dancing in crowds and swapping costumes.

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
| Space | Jump out of the plane, open your glider, jump. On a bike: hop |
| W while skydiving | Dive or glide toward where you look |
| Left / right mouse | Fire, aim (ammo never runs out) |
| 1–0, mouse wheel | Switch guns |
| Q | Tap: put the gun away or take it out. Hold: gun wheel, point with the mouse, let go to pick (radio when you drive an art car) |
| R | Dodge roll (Rangers can't grab you mid-roll) |
| B | Call the drop plane and jump again (or step on a glowing launch pad) |
| E | Interact: hide in a porta-potty, change costume at a free closet, board, talk, gift, admire art |
| Shift | Run, pedal hard, floor the art car |
| V | Fly (only Phoenix can) |
| X | Melt time (after the Dream quest) |
| F · H | Flame cannons, horn |
| G | Dance (dancing in a crowd hides you from Rangers) |
| Tab | Phone: jobs, call the plane, shop, gliders, outfits, stats |
| M · P · K · T | Map, pause and settings, photo mode, skip an hour |

## Dusty Dollars

Your money is the green number at the top right.

- **Blast from far away.** Splashing a Ranger or a burner pays more the farther away they are: about $13 at 10 m, $41 at 45 m, double at 110 m and beyond. The same person pays again after a few seconds.
- **Stay wanted.** Every full minute you keep stars pays: 1★ $20, 2★ $50, 3★ $100, 4★ $180, 5★ $300. The line under the stars counts down to the next payday.
- **Work.** Every side job pays dollars. New jobs on the Esplanade: Mural Painter (7:00), Shooting Gallery (8:00), Sky Courier (6:30), Playa Photographer (4:00), Dust Devil Wrangler (2:30), Porta-Potty Patrol (9:30, finish it for a VIP potty the Rangers can't see you enter), and Stone Cup Striker (Pebble, outside the stadium). Any goal you score in the Stone Cup pays a prize.
- **Spend it** in the phone's Shop tab: blasters (you start with the Splatter Blaster; the shop is the only place to get the others), wraps for blasters and cars, five cars from Playa Motors (delivered next to you; floor it with Shift and the Rangers come), and lemonade for the Rangers when the stars get too hot (one star off, or a party that clears them all).

## The Rangers

The stars at the top right are your wanted level, 0 to 5. Rangers see in a cone (shown on the minimap) and see less at night, in dust storms and in crowds. Splashing them stuns them for a while but raises your stars. To lose them, break line of sight and stay hidden: a porta-potty (unless they saw you go in), a dancing crowd, a new costume from a free closet, or a dust storm. More stars bring more Rangers, a truck, drones and searchlight towers. **From 3 stars a Ranger helicopter** flies in, hovers near where they last saw you and ropes a squad down (4 Rangers at 3★, 6 at 4★, 8 at 5★), then circles with a searchlight and comes back for another drop, sooner the more stars you have. At 5 stars the blimp joins in. If a Ranger grabs you, **mash Space to break free**: escape and they land on their backside, but you gain a star. It gets harder with more stars, more Rangers close by, and every recent escape. Fail and it's just a friendly chat at the Ranger outpost.

## What's in the folder

| File | What it is |
|---|---|
| `index.html` | Page, HUD and menus |
| `game.js` | The game: world, characters, vehicles, quests, flight, the drop, guns, the Ranger manhunt, crowds |
| `fx.js` | The look: height fog with sun glow, rim light, sky with the Milky Way, color grade |
| `weapons.js` | The ten artist guns, their projectiles, splats and sounds |
| `economy.js` | Dusty Dollars: distance payouts, star pay, the shop, wraps, Playa Motors cars, lemonade and the money jobs |
| `props.js` | Drop plane, gliders, porta-potties, Ranger drones, towers, helicopter, blimp and outpost, launch pads, closets, camp decor |
| `stadium.js` | The Stone Stadium: stone colosseum, the stone soccer teams, the giant ball and the match |
| `dali.js` | Surreal Dalí creatures and set pieces |
| `masters.js` | Monet, Van Gogh, Picasso and Dalí art installations |
| `artcars.js` | Art cars after Van Gogh, Monet, Picasso and Dalí |
| `artcars2.js` | Art cars after Hokusai, Kahlo, Klimt, Mondrian, Kandinsky, Warhol, Haring, Kusama, Munch, Magritte, Matisse and Seurat |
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
