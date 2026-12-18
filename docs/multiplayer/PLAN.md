# Multiplayer for Phoenix's Discord group: the plan

**Status: a plan only. Nothing here is built, and no game file was changed.**
Written 2026-12-18. Outside facts were read that day from the official docs (links in section 12), and every game hook was read from the code at commit `feb132c`. Anything that could not be confirmed, or that comes from memory rather than a page read that day, is marked **NOT VERIFIED** or carries a **V** number, and all of those are collected in section 9.

---

## 1. The short version

Friends in Phoenix's Discord server open one web address, press **Log in with Discord**, and land in the same Dusty City. They see each other walk, fly, dance and ride, with their Discord names over their heads, and they can chat. Nobody outside the Discord server (or outside one role in it, if you want) gets in. The game moves from GitHub Pages to Cloudflare, which is free at this size and lets the GitHub repo go private. A small program on Cloudflare (a "Worker") checks the Discord login and serves the game; a second small piece (a "Durable Object", one per room) passes the players' positions and chat between them. It is built in stages: first see each other, then play together (one shared clock, shared art car rides, paint fights, DJ sets), then missions made for a group.

```
   Player's browser (or the Mac app)
   +--------------------------------------+
   |  the game: index.html, game.js, ...  |
   |  net.js (new)  <-- one WebSocket --> |-----------------------------+
   +--------------------------------------+                             |
        |  https: page, scripts, art                                    |
        v                                                               v
   +--------------------------------------------------+     +------------------------+
   |  Cloudflare Worker "phoenix" (free plan)         |     |  Durable Object "Room" |
   |  - no login cookie?  -> small login page         |---->|  one per room ("main") |
   |  - /auth/login, /auth/callback (Discord OAuth2)  |     |  - holds the sockets   |
   |  - logged in? -> serves the game files           |     |  - passes on movement  |
   |  - /room/main -> hands the socket to the room    |     |    and chat            |
   |  secrets live here, never in the browser         |     |  - mute / kick / ban   |
   +--------------------------------------------------+     |  - sleeps when empty   |
        |  server to server, once per login                 +------------------------+
        v
   +--------------------------------------------------+
   |  Discord                                          |
   |  "who is this?"  "are they in Phoenix's server?"  |
   |  "do they have the Players role?"                 |
   +--------------------------------------------------+
```

### Four things that differ from what we discussed

1. **One Cloudflare Worker instead of "Pages + Worker".** Cloudflare's own Pages guide now says: *"For new static HTML sites, use Workers Static Assets"*. A Worker can serve the game files itself (with our login in front, each file counts toward the Worker's free 100,000 requests a day, of which the game would use about a tenth), and a Durable Object cannot be created inside a Pages project anyway. One Worker means one address, so the login cookie and the game socket live on the same site, which is the simplest and safest setup. Cost and result are the same as the Pages idea.
2. **The teaser video is too big for Cloudflare.** `trailer/teaser2.mp4` is 41.17 MiB; Cloudflare's limit is 25 MiB per file (Pages and Workers alike). It has to be re-exported smaller before the move (step 0.2). Everything else fits easily: the repo has 757 tracked files against a limit of 20,000, and the next largest file is 2.5 MiB.
3. **Saves do not move by themselves.** Progress is kept by the browser per web address. Phoenix and Chase play at `composernyc.github.io` today, so the new address starts with an empty save unless we carry it over (step 0.6). This must happen **before** the repo goes private, because GitHub takes the old site down the moment it does.
4. **One free-plan number could not be confirmed.** Cloudflare counts 20 incoming socket messages as 1 "request" when it bills. The docs do not say whether the free plan's daily cap uses the same 20-to-1 counting. If it does, the free plan carries about 50 player-hours a day with a wide safety margin. If it does not, it carries about 13, with a small delay in how fast you see each other move. The plan is built to work either way and includes a 50-minute test to find out before anyone plays (step 0.9).

---

## 2. Decisions for the owner (answer before build day)

| # | Question | Suggested answer |
|---|---|---|
| D1 | Whole Discord server, or only one role (for example "Players")? | Start with the whole server. A role can be switched on later by filling in one setting. |
| D2 | Is the whole game behind the login, or only the online part? | Whole game behind the login. That is what "only his Discord group can play" means. (The Mac app runs from the local folder and is not affected.) |
| D3 | Chat: free typing, preset phrases only, or off? | Free typing, 120 characters, no links, with mute and kick for you. It can be switched to preset phrases with one setting. |
| D4 | Who can mute and kick? | You and Phoenix (two Discord user ids in a setting). |
| D5 | Most players in the room at once | 16 to start. |
| D6 | The web address | `phoenix.<name-you-pick>.workers.dev`, free. A custom domain is optional and not needed. |
| D7 | Paint fights: can anyone splat anyone? | Only players who switched "Paint fight" on can hit or be hit. No hearts lost, just paint, a stumble and a score. |
| D8 | Rangers in the shared world | Off in the first version of the shared world (each player's Rangers would be invisible to the others). |

---

## 3. What you and Phoenix do yourselves

These are the only steps that need your own accounts. Everything else is building. Allow about half an hour. Do them in this order and send the four values marked **(send)** to whoever builds (Chase, or a Claude session), **except the two secrets, which you type into the terminal yourself in step C5 and never paste into chat, Discord or GitHub.**

### A. Discord: the server id and the role id (Phoenix, or anyone in his server)

1. In Discord open **User Settings** (the gear) → **Advanced** → switch on **Developer Mode**.
2. Right-click the server's icon → **Copy Server ID**. It is a long number. **(send: Server ID)**
3. Only if you chose a role in D1: **Server Settings → Roles**, right-click the role (or its "..." menu) → **Copy Role ID**. **(send: Role ID)**
4. For each person who may mute and kick (D4): right-click their name → **Copy User ID**. **(send: Admin IDs)**

No bot is needed and nothing gets added to Phoenix's server. The login asks each player for permission to read *their own* membership in that one server; Discord's docs describe the permission as: *"allows /users/@me/guilds/{guild.id}/member to return a user's member information in a guild"*, and the answer includes the list of role ids. (That this works without the app being added to the server is expected but is on the build-day check list, V7.)

### B. Discord: the developer app (the owner; any adult's Discord account works, and it does not have to be in Phoenix's server)

1. Go to https://discord.com/developers/applications and log in.
2. **New Application** → name it `Phoenix in the Dusty City` → **Create**. You land on **General Information**.
3. Optional on that page: add the game icon and a one-line description. Leave the **Terms of Service URL** and **Privacy Policy URL** boxes for step C7.
4. Open the **OAuth2** page. Copy the **Client ID**. **(send: Client ID)**
5. On the same page press **Reset Secret** (Discord may ask for your two-factor code). Copy the **Client Secret** somewhere private for a few minutes. It is shown once. **Do not send it to anyone.**
6. Still on OAuth2, under **Redirects**, add these two lines exactly and **Save**:
   - `https://phoenix.<your-name>.workers.dev/auth/callback` (the real address, known after step C2)
   - `http://localhost:8787/auth/callback` (for testing on your own computer)
7. Nothing else. Do not create a bot, do not turn on "Public Bot", do not fill in an install link.

(The button names in steps 4 to 6 are from memory of the portal, not from a doc page read today. If a label differs, look for the same thing on the OAuth2 page. NOT VERIFIED, V8.)

### C. Cloudflare (the owner)

1. Go to https://dash.cloudflare.com/sign-up and make a free account with your email. Stay on the **Free** plan. (Whether sign-up asks for a card could not be confirmed; the Workers Free plan itself costs nothing. V4.)
2. In the left menu open **Workers & Pages**. The first visit asks you to pick your **workers.dev subdomain**: choose a short name (for example `dustycity`). The game's address becomes `https://phoenix.dustycity.workers.dev`. Go back to step B6 and put that address in.
3. On the Mac, in Terminal, in the repo's `server` folder (it will exist once Stage 0 is built): `npx wrangler login`. A browser tab opens; press **Allow**.
4. `npx wrangler deploy` puts the site up. (The builder does this with you the first time.)
5. Type the two secrets yourself. Each command asks for the value and hides it:
   - `npx wrangler secret put DISCORD_CLIENT_SECRET` → paste the Client Secret from B5.
   - `npx wrangler secret put SESSION_SECRET` → paste a random line made with `openssl rand -base64 32`.
   Cloudflare's docs: secret values *"are not visible within Wrangler or Cloudflare dashboard after you define them"*.
6. Optional, later: in the Worker's **Settings → Builds → Connect**, link the GitHub repo so every push to `main` puts the new version online by itself (free plan: 3,000 build minutes a month, 1 build at a time). Until then, `npx wrangler deploy` from the Mac does the same thing and needs no GitHub link at all.
7. Back in the Discord app (B3), fill in **Terms of Service URL** = `https://<address>/terms` and **Privacy Policy URL** = `https://<address>/privacy`. Both pages are part of Stage 0.

### D. GitHub (the owner) - only after Stage 0 is live and the saves are carried over

1. Tell Phoenix and Chase the new address and ask them to press the "bring my save" button on the old site (step 0.6). Wait until both have.
2. **Settings → General → Danger Zone → Change repository visibility → Make private.** GitHub's docs on what happens: *"Any published GitHub Pages site will be automatically unpublished"*; *"Stars and watchers for this repository will be erased"*; public forks stay public and are detached. Phoenix (`itsphini`) and Chase (`kinetogenic`) stay collaborators (standard GitHub behaviour; the docs page read today does not spell it out, V18).

---

## 4. Build steps

House rules that apply to every stage (they are this repo's existing habits):

- New feature = new module at the repo root, wired into `game.js` through a `...Ctx()` object, like `djCtx()` (`game.js:2665`) and `gpsCtx()` (`game.js:1937`), and started in the boot chain (`game.js:5256`).
- Any edit to `game.js` or another module bumps its `?v=` number where it is imported (`index.html:606` for `game.js`; `game.js:11-33` for the modules), or returning browsers keep the old file.
- Tests run without windows popping up: bots for the network, and the Mac app's offscreen screenshot mode (`PHOENIX_SHOT`, `desktop/main.js:53` and `:67-68`) for pictures.
- Each stage gets its items in `REVIEW.md`.

### Stage 0 - Move to Cloudflare and put the Discord login in front (no multiplayer yet)

**Goal:** the same single-player game, at the new address, playable only by members of Phoenix's server; repo ready to go private.

New files (all under a new `server/` folder):

```
server/
  wrangler.jsonc          Worker name, assets folder, room binding, plain settings
  package.json            one dev dependency: wrangler
  build-site.sh           copies ONLY the game files into server/site/ (an allow-list)
  src/worker.js           router: login pages, /auth/*, /api/me, /room/*, else the game files
  src/discord.js          the four Discord calls (token, user, member, revoke)
  src/session.js          sign and check the login cookie (HMAC-SHA256, Web Crypto)
  src/pages.js            the login page, "not a member" page, /privacy, /terms (plain HTML strings)
  .dev.vars.example       names of the secrets for local testing (no values)
  test/                   node tests (session, discord mocks)
```

Checklist:

- **0.1 Scaffold.** `npm create cloudflare@latest` and keep the config it generates; do not hand-copy an old config. The docs read today declare a Durable Object class with an `exports` block (`"Room": {"type":"durable-object","storage":"sqlite"}`) and call the older `migrations` / `new_sqlite_classes` form legacy; a Worker can use only one of the two, and cannot go back once deployed with `exports`. The free plan allows only SQLite-backed objects. Sketch (to be confirmed against the generated template, V13):
  ```jsonc
  {
    "name": "phoenix",
    "main": "src/worker.js",
    "compatibility_date": "<build day>",
    "assets": { "directory": "./site", "binding": "ASSETS", "run_worker_first": true },
    "durable_objects": { "bindings": [{ "name": "ROOM", "class_name": "Room" }] },
    "exports": { "Room": { "type": "durable-object", "storage": "sqlite" } },
    "vars": {
      "DISCORD_CLIENT_ID": "...", "DISCORD_GUILD_ID": "...", "DISCORD_ROLE_ID": "",
      "ADMIN_IDS": "id1,id2", "SESSION_HOURS": "24", "MAX_PLAYERS": "16",
      "CHAT_MODE": "free", "SEND_MS": "200", "DAILY_MSG_BUDGET": "1000000"
    }
  }
  ```
  Secrets (`DISCORD_CLIENT_SECRET`, `SESSION_SECRET`) are **not** in this file; they are set with `wrangler secret put` (step C5) and, for local testing, in `server/.dev.vars`, which is added to `.gitignore` together with `.wrangler/`, `server/site/` and `server/node_modules/`.
- **0.2 Shrink the teaser.** Re-export `trailer/teaser2.mp4` (41.17 MiB, 99 s) under 24 MiB from the master outside the repo (`teaser.js:4` says where it lives), for example 720p H.264 at about 1.7 Mbit/s with `-movflags +faststart`. `teaser.js` needs no change if the file name stays.
- **0.3 The allow-list copy.** `build-site.sh` copies `index.html`, the root `*.js` files (42 today), `assets/`, `bible/`, `trailer/` and (from Stage 1) `shared/` into `server/site/`. Nothing else can reach the internet by construction: not `docs/` (332 files), `desktop/`, `tools/`, the `.md` files, `.git`, and above all not `server/` or `.dev.vars`. An allow-list is used on purpose: Cloudflare's `.assetsignore` is a deny-list, and a deny-list that misses one line publishes a secret.
- **0.4 The gate.** `run_worker_first: true` makes every request pass through `worker.js` first. No valid cookie → the small login page (public). Valid cookie → `env.ASSETS.fetch(request)` serves the file. Public without a cookie: `/login`, `/auth/login`, `/auth/callback`, `/privacy`, `/terms`, `/import` (step 0.6), the favicon.
- **0.5 The Discord login** (authorization code flow, all on the server):
  1. `GET /auth/login`: make 16 random bytes, store them in a 10-minute `HttpOnly; Secure; SameSite=Lax` cookie, and redirect to `https://discord.com/oauth2/authorize?client_id=...&response_type=code&redirect_uri=<address>/auth/callback&scope=identify%20guilds.members.read&state=<random>&prompt=none`. (Discord on `state`: *"we support it and highly recommend that you implement it"*. `prompt=none` skips the consent screen for someone who already agreed once.)
  2. `GET /auth/callback`: compare `state` with the cookie; then `POST https://discord.com/api/oauth2/token` with `grant_type=authorization_code`, `code`, `redirect_uri`, `client_id`, `client_secret`, as `application/x-www-form-urlencoded` (Discord rejects JSON here).
  3. With the access token: `GET https://discord.com/api/v10/users/@me` (name, avatar) and `GET https://discord.com/api/v10/users/@me/guilds/{GUILD_ID}/member`. Send a `User-Agent: DiscordBot (<address>, 1.0)` header; Discord says requests without a valid one *"may be blocked"*.
  4. Decide: member call returned 200 → in the server. If `DISCORD_ROLE_ID` is set, the member's `roles` array must contain it. If `pending` is true (has not passed the server's rules screen) → not yet. Anything else except 429 and 5xx → the "you need to be in Phoenix's Discord server" page. 429 or 5xx → "Discord is busy, try again in a minute" (never loop: Discord counts 401/403/429 answers toward a 10,000-per-10-minutes ban limit).
  5. Throw the Discord token away (and call `https://discord.com/api/oauth2/token/revoke`); it is never stored or sent to the browser.
  6. Set the session cookie: `__Host-pdc=<payload>.<signature>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=86400`. Payload = `{v:1, id, name, av, adm, exp}` where `name` is the server nickname, else the Discord display name, else the username, cut to 24 characters; `av` is the avatar path; `adm` is true when the id is in `ADMIN_IDS`. Signature = HMAC-SHA256 with `SESSION_SECRET`. Redirect to `/`.
  7. `GET /api/me` returns `{id,name,av,adm}` to the game; `POST /auth/logout` clears the cookie.
  Because the cookie lasts 24 hours, membership is re-checked every day with one silent click. Someone removed from the Discord server loses the game within a day; for "right now", ban them in the room (Stage 1) or change `SESSION_SECRET`, which logs everybody out.
- **0.6 Carry the saves over.** The browser keys are `phoenix-dusty-city-save-v1` and `phoenix-dusty-city-settings-v1` (`game.js:1617`), the `-backup` copy (`game.js:1645`), `phoenix-dusty-city-intro-seen` (`game.js:5247`), `phoenix-skywriting-v1` (`nightburn.js:28`), `phoenix.whatsnew` (`whatsnew.js:6`) and `phoenix-canvas-v1` (`fort.js:318`). Last commit to GitHub Pages before going private: a banner on the start screen, "We moved. Bring my save", that opens `https://<new address>/import#<the keys, base64>`. `/import` is a tiny public page that shows what it found, asks "Replace the save on this site?", writes the keys, and sends the player to the login. If the painted canvas makes the link too long, leave that key out and say so (save sizes were not measured, V19).
- **0.7 Privacy and terms pages.** Short and true: we receive your Discord id, name and avatar when you log in; they sit in a cookie in your browser for a day; the server stores nothing about you except, if it ever happens, your id on a mute or ban list; no email, no messages, no friends list; chat is not saved; the game loads three.js from jsdelivr and fonts from Google, as it always has (`game.js:2`, `index.html:8`); who to ask to be removed.
- **0.8 README.** New "Play it" address (`README.md:11`), and one line that the online copy needs the Discord login.
- **0.9 The free-plan test** (see section 6, "the one unknown"): after the room exists in Stage 1 this decides `SEND_MS`. It is listed here so nobody forgets it: it must run **before the first real play session**.

Test steps:

1. `cd server && cp .dev.vars.example .dev.vars`, fill in the two secrets, `bash build-site.sh`, `npx wrangler dev`. Open the local address it prints (normally `http://localhost:8787`).
2. Not logged in → login page; `curl -i http://localhost:8787/game.js` → the login page or a redirect, never the game code.
3. Log in with a Discord account that is in the server → the game loads and plays exactly as before (start a week, save, reload, continue).
4. Log in with an account that is not in the server → the "not a member" page. With a role set: member without the role → refused.
5. Tamper test: change one character of the cookie → login page.
6. After the first real deploy: `curl -i https://<address>/.dev.vars`, `/server/src/worker.js`, `/.git/config`, `/wrangler.jsonc`, `/docs/multiplayer/PLAN.md` → none of them may return a file.
7. In the browser's Network tab, count the requests of one cold load and write the number into section 6 (expected under 100; the budget assumes 150).

**Done when:** Phoenix and Chase both play their carried-over week at the new address after a Discord login, a non-member is turned away, the seven tests pass, and the repo is private.

---

### Stage 1 - See each other, name tags, chat

**Goal:** everyone who presses **PLAY ONLINE** appears in everyone else's city as a Phoenix in their own outfit: walking, running, jumping, flying, gliding, sitting, dancing, riding a bike or driving an art car, blaster in hand, Discord name overhead, with a chat box. Purely additive: nobody's story, clock, Rangers or save is touched. Other players are visitors in your week.

New files:

```
net.js            client core: socket, sending samples, receiving, smoothing, remote avatars
netui.js          the PLAY ONLINE button, player list, chat box (CSS injected the gamebible.js way)
shared/proto.js   the message codes, flag bits, limits, pack/unpack helpers (used by browser AND server)
server/src/room.js    the Durable Object
server/test/bots.mjs  N robot players for tests (Node's built-in WebSocket)
```

Changes to existing files (every hook, with where it is today):

| What | Where | Change |
|---|---|---|
| Import the module | `game.js:11-33` | `import * as NET from './net.js?v=1';` |
| Start it | `game.js:5256` (boot chain) | `NET.initNet(netCtx())` after the other `init...` calls |
| The ctx object | next to `gpsCtx()`, `game.js:1937` | `netCtx()` hands over: `scene, camera, P, state, settings, makeCharacter, animPerson, play, oneShot, OUTFITS, buildBike, COSTUME, artCars, vehicles, groundHeight, lerpAngle, toast, floatText, esc, makeBubble, WP, armed, focusPos, clearKeys, relock`, getters for `player`, `night`, `VIEW`, `frameNo`, and `flags()` (below) |
| Run it every frame, paused or not | `game.js:5205`, just before `draw(dt)` in `frame()` | `NET.update(dt)`. It must not live inside `update()` (`game.js:4393`), which stops while the pause menu, phone or a modal is open (`game.js:5199`). The early return for full-screen films (`game.js:5196`) skips it, which is fine: the player is flagged "not drawn" then, and the keep-alive runs on its own timer |
| What the local player is | `P` at `game.js:856`; `player` built at `game.js:1145` | read only: `P.pos`, `P.heading`, `P.vel`, `P.onGround`, `P.flying`, `P.sky`, `P.sitting`, `P.dancing`, `P.vehicle`, `P.hidden`, `P.ride`, `P.dead`, `P.struggle` |
| Outfit changed | `wearOutfit`, `game.js:1685` (after `state.outfit=id`, `:1689`) | `NET.look()` |
| Blaster changed | `equip` `game.js:3392`, `holster` `game.js:3402` | `NET.look()` |
| Vehicle changed | `enterVehicle` `game.js:1454`, `exitVehicle` `game.js:1461`, `bailOut` `game.js:4630` | `NET.look()` |
| Typing in chat must not move Phoenix | keydown handler `game.js:1325` | first line: `if(NET.typing())return;` (and `clearKeys()`, `game.js:1324`, when the box opens; `relock()`, `game.js:1448`, when it closes) |
| Dots on the minimap and big map | `drawMinimap` `game.js:5066`; `GPS.drawTop` `gps.js:366` via `gpsCtx()` | draw `NET.list()` |
| The button | `#start .row`, `index.html:517` | added by `netui.js` exactly the way `gamebible.js:26-47` adds GAME BIBLE (a flag at the top to hide it) |
| Wing flapping for other birds | `updatePhoenixLook`, `game.js:513-517` | it is hard-wired to `player` and `P`; pull the three wing lines into `flapWings(c, air, gliding, speed, dt)` and call it for the local player and for remote ones |

**How a remote player is drawn.** With the same recipe the game already uses when Phoenix changes clothes: `makeCharacter(Object.assign({}, outfit.o, {skin:0xf0d0b8, wings:true, mask:false, bird:true, crest:!!outfit.crest}))` (`game.js:1687`, outfits table at `game.js:1671`). `wearOutfit` proves a character can be built and added to the scene mid-game. Movement uses `animPerson(c, mode, dt, speed)` (`game.js:545`): `'walk'` picks idle / walk / run from the speed, and `'sit'`, `'dance'`, `'ride'` exist (`game.js:544`). In the air: `play(c,'Jump_Idle')` plus `flapWings`. A blaster in hand is a fresh `WP.buildGun(id)` (`weapons.js:718`), not `gunFor` (`game.js:3364`), which keeps one gun per type for the local player (`W.guns[id]`, `game.js:3365`). The name tag is a canvas sprite made like `makeBubble` (`game.js:2246`), parented above the head, hidden past 120 m and in photo mode (K). Chat lines also pop up as a `makeBubble` over the speaker for 4 seconds.

**What it costs to draw (from reading the code, not measured, V20).** The city already runs 72 walking characters (`buildPeople`, `game.js:1130`) and 14 cyclists, each merged into one mesh (`game.js:476`). A full Phoenix is not merged (`!o.bird` at `game.js:476`): about 8 body meshes, 14 wing feathers, 6 crest feathers, 5 tail feathers, a beak and a belt, so roughly 35 draw calls each. Fifteen of those close together would add about 500 draw calls. So:

- Full bird only for the nearest 4 remote players within 45 m.
- Everyone else gets the light version: the same outfit without `bird:true`, which merges the body into one mesh (about 12 draw calls with wings and belt).
- Hidden past `VIEW` and animated every 4th frame past 90 m, the same rules NPCs follow (`game.js:4791-4793`).
- If the measured cost is still high, merge each wing's feathers into one mesh (`mergeGeometries` is already imported, `game.js:10`).

**Vehicles in Stage 1.**

- *Bike:* the remote avatar gets its own bike (`buildBike(color)`, `game.js:1042`) and the `'ride'` pose.
- *Art car:* every client already has the same art cars, so the remote driver moves *your copy* of that car. Mark it `v.driven=true` and `v.net=pid`: `updateArtCars` then leaves it alone (`if(v.driven)continue;`, `game.js:4683`) and the "Climb aboard" prompt skips it (`x=>!x.driven`, `game.js:1501`). Its position and heading come from the driver's samples; the avatar sits at `v.seat`. When the driver leaves: `v.driven=false; v.wait=12`, as `exitVehicle` does (`game.js:1462`).
- **Cars are matched by a name, never by their place in the list.** Players on Graphics = Low have one copy of each art car and everyone else has two (`copies=settings.gfx==='low'?1:2`, `game.js:4190`), and "art car #n" depends on build order (`artCarList`, `game.js:1724`). Give each car a key when it is created: `<type>:<copy>` (`def.type` from `artcars.js:1157` on, set in `addModuleArtCar`, `game.js:4179`; `old:<type>:<n>` for the four classics made by `addArt`, `game.js:1108`). If a client does not have that car, it shows the driver dancing at the reported spot.
- Two players grab the same car in the same second: the room keeps a `car key → player` table; the second claim gets a "taken" notice and that client calls `exitVehicle()`.
- Flying cars, Fort Confetti vehicles and the drop plane: Stage 1 shows the seated avatar (or hides it, for the plane) at the reported position. Proper models are Stage 2 work.

**The message protocol, version 1.** One WebSocket per player to `wss://<address>/room/main`. The login cookie rides along on the connection request (same site), the Worker checks it and the `Origin` header, and passes the identity to the room. Text frames, each a JSON array whose first item is the type. Numbers are whole numbers to keep messages small: metres x10, radians x100, speed (m/s) x10.

A **sample** is `[x, y, z, hd, sp, fl]`: position (the car's position when driving), heading, horizontal speed, flag bits.

Flag bits `fl`: 1 on the ground · 2 flying (`P.flying`) · 4 skydiving or gliding (`P.sky`) · 8 canopy open (`P.sky.canopy`) · 16 sitting · 32 dancing · 64 in or on a vehicle · 128 not to be drawn (in a porta-potty `P.hidden`, in the plane `P.ride`, on the Moon `MOON.away()`, in the opening film or a cinema film) · 256 at DJ decks (`DJ.active()` or `B2B.active()`) · 512 down or held (`P.dead>0`, `P.struggle`, `jailed()`) · 1024 blaster out (`armed()`, `game.js:3414`) · 2048 firing (Stage 2) · 4096 in a menu (`state.paused`).

Browser → room:

| Message | When | Limit |
|---|---|---|
| `["h", {v:1, look, gfx, wh}]` | once, on connect. `look` = `{o: outfit id, w: blaster id or null, veh: null or ["bike"] or ["art", key, "d"]}`; `wh` = a short hash of the art car keys and sound camp positions, to spot clients whose city differs | 1 |
| `["s", seq, [sample, ...]]` | the browser takes a sample every 100 ms and sends them in a bundle every `SEND_MS` (200 ms to start: 2 samples a message, 5 messages a second). Nothing changed → nothing sent, except one sample every 3 s for the first minute of standing still, then silence | 8 messages a second sustained, 16 in a burst, at most 12 samples a message |
| `["l", look]` | outfit, blaster or vehicle changed | 1 a second |
| `["c", text]` | chat line | 120 characters, 1 per 1.5 s, no `http`, `www.` or `discord.gg` |
| `["q", n]` | preset phrase or emote number (always allowed, even with chat off) | 1 a second |
| `["a", cmd, target]` | admin only: `mute`, `unmute`, `kick`, `ban`, `unban`, `chat` (free / quick / off), `close` | checked against `adm` on the server |
| the text `p` | every 25 s when nothing else was sent; answered `P` by Cloudflare itself without waking the room (`setWebSocketAutoResponse`) | - |

Room → browser:

| Message | Meaning |
|---|---|
| `["w", {you, v, sendMs, sampleMs, max, chat, players:[{p, id, name, av, adm, look, last}], recent:[[name, text], ...]}]` | welcome: your player number, the settings, everyone already there with their last known sample, and up to 50 recent chat lines if the room has been awake (they are kept in memory only) |
| `["j", {p, id, name, av, adm, look}]` / `["x", p, why]` | somebody joined / left |
| `["S", [[p, [sample, ...]], ...]]` | movement of everybody who moved, bundled, at most 10 a second, never your own |
| `["l", p, look]` · `["c", p, text]` · `["q", p, n]` | look change · chat · preset phrase |
| `["n", code, text]` | notice: `full`, `taken` (car), `slow` (new `sendMs`), `muted`, `kicked`, `banned`, `elsewhere` (you opened the game in another tab), `resting` (daily budget used) |

**Smoothing on the receiving side.** A bundle that arrives at time T holds samples 100 ms apart ending at T. Each remote player is drawn `SEND_MS + 250 ms` in the past, sliding between samples (`lerp`, and `lerpAngle` for heading, `game.js:49`). If samples run out, carry on with the last speed for at most 300 ms, then stand idle. Because bundles carry several samples, slowing the send rate (to save budget) adds delay but never makes movement jerky.

**The room (`room.js`) in plain steps.**

1. `fetch()`: refuse if banned, full, or the day's budget is used; otherwise `ctx.acceptWebSocket(server, [discordId])` (the hibernation kind, so an empty or idle room costs nothing) and `ws.serializeAttachment({p, id, name, av, adm, look, last})` (limit 16,384 bytes; ours is about 300). A second connection from the same Discord id closes the first one (`ctx.getWebSockets(discordId)`).
2. `webSocketMessage()`: count it, check its shape and the sender's rate, then: samples → keep the newest bundle for that player and make sure a 100 ms flush is scheduled (and, when the player has come to a stop or changed look, at most once a second, rewrite that socket's attachment so `last` and `look` survive the room going to sleep); chat → clean it, check mute, pass it on; look → check the car table, pass it on; admin → check `adm`, act.
3. Flush: one `["S", ...]` to every socket with everybody's waiting bundles. Outgoing messages are free.
4. `webSocketClose()` / `webSocketError()`: tell the others, free the car.
5. After waking from sleep the memory is empty: rebuild the player table from `ctx.getWebSockets()` and each socket's attachment. No `setInterval` anywhere (a pending timer keeps the room awake and billed).
6. Kept in the room's storage (a few rows): ban list, mute list, chat mode, and today's message count (written at most once a minute).
7. Guard rails: a player over the rate limit is closed with a 60 s cool-down. The room counts raw incoming messages per UTC day against `DAILY_MSG_BUDGET`: at 70% it tells every browser `sendMs=500`, at 85% `sendMs=1000`, at 100% it says "The city is resting until the daily reset" (00:00 UTC, which is 7 PM in New York in winter and 8 PM in summer) and closes. Nobody can run the free plan into the wall by accident.
8. Idle browsers disconnect themselves after 20 minutes without input or with the tab hidden, and reconnect on the next key press. A forgotten open tab must not keep the room awake all night.
9. The server does not check that movement is physically possible. This is a friends-only room; the checks are about who gets in, how much they send, and what chat says.

**Stage 1b - the Mac app.** The app serves the game from the local folder at `http://127.0.0.1:8778` (`desktop/main.js:10`, `:66`), a different site from Cloudflare, so the cookie does not reach. Plan: PLAY ONLINE in the app saves the game (`pagehide` already does, `game.js:1668`), sends the window to `https://<address>/auth/login?return=app`; after the Discord login the Worker sends it back to `http://127.0.0.1:8778/index.html#mp=<token>` (return targets come from a fixed list in the Worker, never from the request); `net.js` reads the token, wipes it from the address bar, and connects with `?t=<token>`, which the Worker accepts only from the listed local origins. Whether Discord's login page behaves inside the app's window is NOT VERIFIED (V10). Fallback: in the app, PLAY ONLINE loads the Cloudflare copy of the game in the same window (separate save, as the README already says of online and local copies).

Test steps:

1. Local server: in `.dev.vars` set `DEV_FAKE_LOGIN=1`. Then `/auth/dev?name=Alice` hands out a session without Discord. The code allows this only when that variable is set **and** the host is `localhost` or `127.0.0.1`; production has no such variable, and test 6 below proves the route is dead there.
2. `node --test shared/` : pack/unpack round-trips, flag bits, limits.
3. `node server/test/bots.mjs --n 8 --minutes 2`: eight robots walk circles. Pass = every robot received every other robot's samples; a robot that floods is closed; a ninth with `MAX_PLAYERS=8` gets `full`; chat with a link is dropped; a muted robot's chat reaches nobody; a kicked robot cannot rejoin.
4. Two browsers that do not share cookies (a normal window and a private window, or Chrome and Firefox), side by side so neither is in the background (browsers stop the game loop in hidden tabs): Alice and Bob see each other walk, run, jump, sit (C), dance (G), fly (V), change outfit (Tab), draw a blaster, ride a bike, and drive Full Throttle (art car #1: numpad 1 finds it). Name tags right, chat both ways, Enter opens chat and WASD does not move while typing, Esc closes. Close Bob's window: his bird is gone within 5 seconds. Open the game twice as Alice: the older one says "opened elsewhere".
5. One window on Graphics = Low and one on High: driving any art car on High shows a sensible result on Low (the same car, or a dancing driver, never the wrong car).
6. On the real site: `curl -i https://<address>/auth/dev?name=x` → not found.
7. Pictures without windows: `PHOENIX_SHOT=/path/shot.png PHOENIX_SHOT_START=1` with a robot parked in front of the spawn point.
8. Speed: 15 robots clustered around the player on the owner's Mac at High: note fps and `renderer.info.render.calls` with and without them. Target: under 10% slower.
9. The free-plan test of section 6.

**Done when:** Phoenix and Chase, in two different houses, log in, see each other move, fly and ride with the right names and outfits, and chat; a third person without the Discord membership cannot get in; the owner can mute and kick; and an evening of play leaves the day's counter under half.

---

### Stage 2 - Play together

**Goal:** one shared world: the same time of day for everyone, the Man and the Temple burn for everyone at once, friends ride on each other's art cars, paint each other, and DJ for each other.

**2.1 The Party Week (its own save, the shared clock).** The story cannot simply share a clock: its burns are set by each player's own mission progress (`MB`/`TB` are set when Phoenix reaches the Man, `game.js:1607`), time can be skipped (`skipHour`, `game.js:1373`), slept through (`goToSleep`, `game.js:1530`, `state.time=to` at `:1541`) and it stops in menus. So online play becomes its own world:

- **PLAY ONLINE reloads the page as `/?party=1`.** The game's state is module-level (`const state`, `game.js:1430`), so a reload is the safe way to switch worlds. With the flag, the save key becomes `phoenix-dusty-city-party-v1` (`game.js:1617`). The story save is never written.
- The Party Week has no story missions: the quest is pinned to `'free'` ("Explore the city", `game.js:1585`). On entry it copies the wardrobe from the story save, read-only: good vibes, outfits and unlocks, blasters and ammo, gliders, money (`applySave`, `game.js:1648`, is the model). **Which story flags a mission-free week needs (goggles, DJ Stadenco's bus, Friday flags and so on) must be worked out on build day by walking through a finished-story save (V16).**
- **The clock is arithmetic, not a ticking server.** `shared/clock.js` turns "the room's time now" into game time with the game's own hour lengths (45 real seconds by day, 55 by night, `hourLen`, `game.js:1427`). A party week runs from Thursday 9 PM (t=21, the same start as a new story week, `game.js:1430`) to Monday 6 AM (t=102): 4,113 real seconds, about 69 minutes, then it starts over. The Man burns at t=71 (Saturday 11 PM) and the Temple at t=94 (Sunday 10 PM), the game's own old fixed times (`OLD_MB`, `OLD_TB`, `game.js:1422`). So in any hour of play everybody sees both burns, together. The room adds its current time to messages so browsers agree to within a fraction of a second. No timer is needed, so the room can still sleep; the only stored value is an optional offset set by a new admin command, `time <day> <hh:mm>`, for testing and for "let's watch the burn now".
- Hooks: `game.js:4394` (`state.time` comes from `NET.time()` in the Party Week); `MB`/`TB` assigned from the shared schedule; `updateBurns` (`game.js:4897`) then works unchanged; the Man and Temple are put back at the week's restart with the existing `rebuild(which)` (`game.js:1925`); `skipHour` and sleeping answer "The clock is shared while you're online"; Melt Time (`game.js:4306`) can stay, it only slows your own motion (`game.js:5199`).
- Weather: storms start from `Math.random` today (`game.js:4327-4328`). In the Party Week the storm and rain times come from a seeded list computed from the week number in `shared/clock.js`, so everyone gets the same whiteout.
- Pausing: the menu still opens, but the world goes on. Your bird stands still with a "paused" mark; the clock catches up when you return.
- Rangers: off in the first Party Week (decision D8).
- After Stage 2, online play means the Party Week. Whether Stage 1's "visitors in your story week" stays as well is the owner's call; the plan assumes it is retired, to keep one clock per room.

**2.2 Riding together.** A new prompt in `ACTIONS` (`game.js:1478`, before the vehicle entry at `:1501`): "E Hop on <name>'s <car>". A passenger is held on the deck the way a DJ is held at the booth: a new branch in the chain at `game.js:4399-4402` calls `NET.hold(dt)`, modelled on `DJ.hold` (`dj.js:74`). Position = the car's position plus a deck slot; G dances; E hops off beside the car. A passenger sends no samples at all (the car's driver already does), only `look.veh = ["art", key, "p", slot]`. The horn (`game.js:1781`) and flame cannons (`poof`, `game.js:1759`) travel as small events inside the driver's next bundle.

**2.3 Paint fights.**

- *Seeing shots:* samples of a player with a blaster out grow by two numbers, aim yaw and pitch. While the firing flag is set, every browser fires that blaster locally at its own rate with `W.sys.fire(id, muzzle, dir, {ghost:true})` (`game.js:3489`; `fire` at `weapons.js:1070`, beams at `weapons.js:1118`). `ghost` shots make paint and splats but never count as hits (one change in the weapon system's `update`, `weapons.js:1301`).
- *Hitting:* remote players who switched Paint fight on are added to `weaponTargets()` (`game.js:3430`) as `{pos, r:.5, h:1.9, ref:{net:pid}}`. The shooter's own browser decides the hit (`onWeaponHit`, `game.js:3509`) and reports it inside its next bundle; the room passes it on if both players have Paint fight on. The victim's browser shows the splat, a short stumble (the existing knock-back, `P.kbx`/`P.kbz`, `game.js:4766`) and the score. No hearts are lost.
- New message parts (protocol version 2): sample `[x,y,z,hd,sp,fl,ay,ap]` when armed; events inside `["s", seq, samples, events]`: `["hit", pid, weaponId, x, y, z]`, `["horn"]`, `["poof"]`, `["emote", n]`. Room → browser: `["e", p, event]`. Events ride in the regular bundle, so new features do not add messages and do not touch the budget.

**2.4 DJ for each other.** Taking the decks already pins Phoenix at the booth (`DJ.hold`, `dj.js:74`), so the DJ is visible from Stage 1 on. Stage 2 shares the music: on `start` (`dj.js:48`) and `stop` (`dj.js:62`) send `["dj", campIndex, on]`; each time the DJ mixes (the `audio.onCue` call, `dj.js:54`, fired on the bar at `game.js:1308`) send `["mix", campIndex, station]`, and each listener's browser sets `audio.cue = station` so it mixes in on its own next bar; the hype number goes out every 2 seconds and drives the listeners' local crowd (`djFloor`, `djFans`, `djCheer`, `game.js:2653-2663`). Known limit: the radio is synthesised in each browser with its own beat clock (`STATIONS`, `game.js:1228`), so two players hear the same station and the same mixes but not sample-exact the same beat. Tying the bar to the shared clock is a later polish.

Test steps:

1. `node --test shared/`: clock: t=21 at week start; the Man (t=71) and the Temple (t=94) fall at the same number of real seconds into every week; the week is 4,113 s long; storms are identical for the same week number.
2. Two browsers in the Party Week: the HUD clocks match to the minute; set the room's time (admin command `time sat 22:50`) and both see the crowd gather and the Man burn together; pause one for a minute and it rejoins at the right time.
3. Story untouched: after a party session, `Continue the week` on the normal page shows the story exactly where it was.
4. Ride: A drives, B hops on, both dance, A honks and poofs (B hears and sees it), A lands a turbo flight with B aboard, B hops off beside the car.
5. Paint: only with both switched on do hits land; the score counts; a minigun burst does not raise the message rate (watch the room's counter).
6. DJ: A takes the decks at a camp, B standing nearby hears the station change on A's mixes and sees the crowd build.
7. Bots: 8 robots, 4 firing, 10 minutes: the message count per robot stays at or under 5 a second.

**Done when:** four friends can spend an evening in one Party Week: the same sunset, both burns together, a shared art car parade, a paint fight with a score, and one of them DJing for the rest, with nobody's story save changed.

---

### Stage 3 - Missions together (the hard one)

**Why the story stays single-player.** The story is one long chain of single-player state: `state.quest` and the `QUESTS` list (`game.js:1559`), `state.story`, `state.fri`, and about forty modules that all read the one `P`. Making that co-op means rewriting most of the game. The proposal instead: **new missions built for a group, run in the Party Week**, on three ideas:

1. **The room is the referee for small facts only.** It keeps one tiny record: `{mission, phase, endsAt, seed, scores, claimed}`. Browsers report "I reached checkpoint 4" or "I picked up item 7"; the room accepts the first claim and tells everyone. No physics on the server.
2. **Everyone builds the same mission from a seed.** The room sends a seed; every browser places the hoops, pickups and targets with `withRng(seed, ...)` (`game.js:43`), the same trick that keeps the city identical for everyone. `missionkit.js` already has the pieces: `person` (`:37`), `pickups` (`:57`), hoops, discs, prizes.
3. **Anything alive that all must see moving is driven by one player's browser** (the lowest player number is the "host") and rides inside that player's bundles, limited to about 8 things. If the host leaves, the next player takes over. This is only needed for the last mission type below.

Order (easiest first; each is its own small release):

| # | Mission | Needs | Why it is feasible |
|---|---|---|---|
| 3a | **Dust Derby** for everyone: a race through seeded hoops on bikes or art cars | ideas 1 and 2 | everybody already sees everybody move; the room only keeps checkpoint times. The single-player race job exists to copy from (`state.job.id==='race'`, `game.js:4409`) |
| 3b | **Paint teams**: two teams, most splats in 3 minutes, or paint the most mural squares | 1, plus Stage 2 hits | hits are already shared; the room adds teams and a timer |
| 3c | **Gift hunt**: 30 seeded glowing boxes across the city, first to touch gets it, team total wins | 1 and 2 | first-come claims are the simplest referee job there is |
| 3d | **DJ battle**: two decks, the crowd's hype decides | 1, plus Stage 2 DJ | the hype number already exists (`dj.js:32`) |
| 3e | **Stadium match**: the ball game in the Stone Stadium (`stadium.js`) with real players | 1 and 3 (the ball is host-driven) | one moving object |
| 3f | **Ranger raid co-op**: shared Rangers that chase the group | 1, 2 and 3 | several host-driven characters; do last, or never |

Message additions (protocol version 3): browser → room `["m", "start", id]` (admin or a vote), `["m", "claim", n]`, `["m", "cp", n, ms]`; room → browser `["M", {mission, phase, endsAt, seed, scores, claimed}]` on every change; host-driven things as an extra list in the host's bundle: `["s", seq, samples, events, things]`.

Test steps (per mission): robots play it to the end and the room's final score equals the robots' own tally; two robots claim the same item in the same instant and exactly one wins; the host robot leaves mid-mission and the next one takes over within 2 seconds; a browser that joins mid-mission sees the right phase and score.

**Done when (per mission):** four friends can start it from the phone or chat, play it to a result everybody agrees on, and start another without reloading.

---

## 5. The Discord Activity idea (a later alternative, not the plan)

A Discord Activity is the game running *inside* Discord, in a voice channel or from the app launcher. Discord's docs: Activities are *"web apps hosted in an iframe that use the Embedded App SDK to communicate with Discord clients"*, on desktop, web and mobile. It would feel very native, but the real constraints are:

- **Everything goes through Discord's proxy.** *"All network traffic is routed through the Discord Proxy"* and the page's security policy limits requests *"only to your own app's proxy"* at `<app id>.discordsays.com`. Today the game loads three.js from jsdelivr and fonts from Google; each outside address needs a URL mapping in the Discord app, or the files must be served by us. WebSockets work through the proxy (*"we currently only support websockets"*).
- **Saves and cookies behave differently.** It is another web address again (so another empty save), inside a third-party frame; cookies need `SameSite=None; Partitioned`.
- **Login is different code.** The SDK's `authorize` gives a code, our Worker swaps it for a token, then `authenticate`. The server side of Stage 0 is reusable; the browser side is not.
- **Unverified apps are limited.** Discord's support pages say an unverified Activity can only be launched in servers with fewer than 25 members and is visible only to the developer's team and testers; verification lifts that. (Found through search results of Discord's support site; the article itself refused to load, and the snippets suggest the pages are not fully in step with each other. NOT VERIFIED in full, V21.)
- **Unknown for this game:** mouse-look needs pointer lock (`game.js:1410`) and the game wants full screen and a strong graphics card; none of the Activity pages read today say how those behave in the frame.

Verdict: do the web version first. If the group loves it, an Activity is a second front door onto the same Worker and the same room, roughly a Stage-1-sized job plus Discord's verification.

---

## 6. The free-plan budget

All limits read from Cloudflare's docs on 2026-12-18.

### The limits

| What | Free plan limit | Source |
|---|---|---|
| Worker requests | 100,000 a day, resets 00:00 UTC (7 PM in New York in winter, 8 PM in summer) | workers/platform/limits |
| Worker CPU per request | 10 ms | same |
| Calls out per request (to Discord) | 50 | same |
| Game files served by the Worker | *"Requests to static assets are free and unlimited"*; 20,000 files; 25 MiB a file | workers/static-assets/billing-and-limitations, workers/platform/limits |
| ...but with our login gate every file request runs the Worker and counts | over the daily limit they *"will receive a 429"* | same |
| Durable Objects on the free plan | yes, SQLite-backed only | durable-objects/platform/pricing |
| Room requests | 100,000 a day | same |
| Room awake time | 13,000 GB-s a day, charged at 128 MB whenever awake, nothing while asleep | same |
| Room storage | 5 GB total; 5 million rows read and 100,000 rows written a day | same |
| Incoming socket messages | billed 20 to 1 (*"100 WebSocket incoming messages would be charged as 5 requests"*); outgoing free; protocol pings and auto-replies free | same |
| Going over | *"further operations on your Durable Objects may fail with an error"* until the reset. No bill, ever, on the free plan | same |
| Sleeping rooms | after 10 s with nothing happening, if no timers are pending; memory is wiped, sockets stay connected | durable-objects/concepts/durable-object-lifecycle |
| Sockets per room / message size | 32,768 / 32 MiB | durable-objects/api/state, platform/limits |
| Automatic builds from GitHub | 3,000 minutes a month, 1 at a time | workers/ci-cd/builds/limits-and-pricing |

### Our numbers

Repo against the file limits (measured in the repo today): 757 tracked files (limit 20,000); about 410 would be deployed (43 at the root, 52 in `assets/`, 312 in `bible/`, 2 in `trailer/`); largest file after the teaser fix 2.5 MiB (limit 25 MiB); `bible/` is 312 files, 27 MB in total, largest 0.15 MB, so it is fine.

**Messages are what matters; their size does not.** Cloudflare counts messages, not bytes. So the design sends few, fuller messages:

- A moving player sends 5 messages a second (`SEND_MS=200`), each with 2 samples: about 75 bytes.
- A standing player sends nothing after the first minute. A passenger sends nothing. Paint, horns, emotes and mission events ride inside the regular messages.
- The room answers with at most 10 bundles a second to each player (free). With 16 players all moving that is about 7 KB a second down per player. Trivial.

Per player-hour, worst case (never stops moving): 5 x 3,600 = **18,000 messages**. Add 50 for chat and looks.

### The one unknown: how the free cap counts messages

| | Scenario A: the free cap uses the 20-to-1 rule (likely) | Scenario B: it counts every message (pessimistic) |
|---|---|---|
| Room requests per player-hour at 5 messages/s | 18,050 / 20 = **about 900** | **about 18,050** |
| Player-hours a day at the hard limit | 100,000 / 900 = **about 110** | 5.5 |
| Player-hours a day keeping half in reserve | **about 55** | 2.7 |
| What we would do | keep `SEND_MS=200` | set `SEND_MS=1000`: 1 message a second carrying 10 samples. Movement stays smooth; you see friends about 1.2 s late instead of 0.45 s. Then 3,650 a player-hour → **27 player-hours at the limit, 13 with half in reserve.** Or take the $5 plan, where 20-to-1 is certain because it is the billing rule |

What that means for a friends-sized group:

| Evening | Player-hours | Scenario A, 5 msg/s | Scenario B, 1 msg/s |
|---|---|---|---|
| 4 friends x 2 hours | 8 | 7% of the day | 29% |
| 6 friends x 2 hours | 12 | 11% | 44% |
| 10 friends x 2 hours | 20 | 18% | 73% |
| 16 friends x 3 hours | 48 | 43% | over (the room would slow down, then rest) |

**The test that settles it (step 0.9, about 50 minutes, before anyone plays):** with the room's own daily guard switched off for the test (`DAILY_MSG_BUDGET` set very high), eight robots send exactly 150,000 messages to a test room, staying under the per-player rate limit. If the room is still answering at the end, the cap is not counting raw messages (scenario A). If it starts failing near 100,000, it is scenario B: set `SEND_MS=1000` and `DAILY_MSG_BUDGET=50000`, and wait for 00:00 UTC. Either way, put `DAILY_MSG_BUDGET` back to its real value afterwards. In scenario A the test uses about 7,500 of the day's 100,000; in scenario B it uses the whole day, which is why it runs before launch. (The dashboard cannot answer this: Cloudflare says the 20-to-1 rule *"does not affect Durable Object metrics and analytics, which reflect actual usage"*.)

`DAILY_MSG_BUDGET` is the room's own counter of raw messages per UTC day (section 4, room step 7). Scenario A: 1,000,000 (half the cap). Scenario B: 50,000 (half the cap).

### The other meters

| Meter | Our use | Share of the free limit |
|---|---|---|
| Room awake time | one room, 0.125 GB x 3,600 s = 450 GB-s per hour somebody is moving. 8 hours a day → 3,600 | 28%. Even awake all 24 hours it is 10,800 (83%), so one room cannot exceed it. Two rooms awake all day could, so there is one room |
| Worker requests | budgeted at 150 per page load (expected under 100: `index.html` + 42 scripts + up to 52 asset files; the Bible's pages only when opened; to be measured, Stage 0 test 7) + 4 per login + 1 per connection. 16 players x 4 loads a day → about 9,700 | 10% |
| Worker CPU | cookie check = one HMAC, well under 1 ms; login = a few JSON parses | far under 10 ms (to be confirmed, V5) |
| Calls to Discord per login | 4 (token, user, member, revoke) | limit 50 |
| Storage rows written | the message counter once a minute while awake (at most 1,440) + bans and mutes | under 2% |

Even if the Worker's 100,000 and the room's 100,000 turned out to be one shared pot (the docs list them as two separate lines but do not say; V2), a 16-player evening in scenario A is about 43,000 + 9,700 = 53% of it.

### If it grows: the $5 plan

Workers Paid is *"a minimum charge of $5 USD per month"*. It is not a bigger free allowance, it removes the wall: 10 million Worker requests a month, and for rooms 1 million requests a month then $0.15 per extra million, 400,000 GB-s then $12.50 per extra million. Worked example: 16 friends x 3 hours every single day = 1.3 million room requests a month → $5 + $0.15 = **$5.15**. The reason to switch is the group outgrowing about 50 player-hours a day, or wanting never to see "the city is resting".

---

## 7. Security and safety (a kid-centred group)

| Topic | What the plan does |
|---|---|
| Secrets | The Discord client secret and the cookie-signing secret exist only as Cloudflare secrets and in `server/.dev.vars` on the builder's machine (git-ignored). They are never in the repo, never in a file the site can serve (allow-list copy, step 0.3; proof by test 6 of Stage 0), never in the browser. The Client ID, server id and role id are not secret. |
| Who gets in | Checked on the server at login, against Discord itself, for the one server id and optional role in the Worker's settings. The browser cannot fake it: the cookie is signed, `HttpOnly`, `Secure`, `SameSite=Lax`, and lasts 24 hours. |
| Login safety | `state` value against forged login links; the redirect address is fixed in the Discord app; return targets come from a fixed list. The Worker checks `Origin` on the socket request so another website cannot use a logged-in player's cookie to open a socket. |
| Removing someone | Kick them from the Discord server (gone from the game within 24 hours), ban them in the room (gone now, stored as a Discord id), or change `SESSION_SECRET` (everyone logs in again). |
| Chat | 120 characters; one line per 1.5 s; five lines in ten seconds → 30 s time-out; no links or invites; control characters stripped on the server; shown with `textContent` or the game's `esc()` (`game.js:1830`), never as HTML. Admins: mute, kick, ban, switch chat to preset phrases or off for everyone. Chat is not stored anywhere; the last 50 lines live in the room's memory for late joiners and vanish when it sleeps. |
| Flooding | Per-player rate limit, one connection per Discord account, room size cap, daily budget guard. |
| Personal data | From Discord: id, name (server nickname preferred), avatar. Scopes asked: `identify` and `guilds.members.read` only. Not asked: `email`, `guilds` (the list of all their servers), messages, friends. Stored on the server: nothing, except ids on the mute and ban lists. Other players see your name and avatar, which they can already see in the Discord server. |
| What Discord requires | The app has boxes for a Terms of Service URL and a Privacy Policy URL; the plan fills both (step 0.7) whether or not Discord insists for an app this small. Discord's Developer Policy page refused to load today, so its exact wording on privacy policies and on young users is NOT VERIFIED (V9). Discord's own minimum age (13 in most countries; from memory, not re-read today, V9) applies to every account that logs in. |
| Not protected | The game's code is delivered to every member's browser; a member can copy it. The login keeps strangers out; it does not make the code secret from the players. Anyone can hit the public login page; 100,000 hits in a day would use up the free Worker allowance and take the site down until the reset (free-plan risk R4). |

---

## 8. Risks and what to do about them

| # | Risk | Likelihood | What we do |
|---|---|---|---|
| R1 | Free cap counts raw socket messages (scenario B) | unknown | The 50-minute test before launch; `SEND_MS` is a setting, not a rebuild; $5 plan as the exit |
| R2 | The city is not identical on every computer. Known: Graphics = Low builds half the art cars (`game.js:4190`), and that loop draws from the shared random stream, so things built after it may sit elsewhere on Low | likely on Low | Cars matched by key; the `wh` hash in the hello message makes mismatches visible in the player list; if it matters, give `buildArtistCars` its own `withRng` seed so Low and High agree on everything else (changes the Low city once) |
| R3 | Fifteen full Phoenix birds on screen are slow | possible | Near/far versions, NPC-style distance rules, measure with robots (Stage 1 test 8) |
| R4 | Somebody hammers the public login page and burns the day's 100,000 Worker requests | unlikely | Keep the address inside the Discord; the paid plan removes the wall |
| R5 | Discord login inside the Mac app's window does not work | possible | Fallback in Stage 1b |
| R6 | The Party Week needs story flags nobody listed | likely, small | Build-day walk-through (V16) |
| R7 | Cloudflare's config format or limits changed again by build day | possible | Scaffold from the current template; re-read the two pricing pages |
| R8 | A code update disconnects players | certain, harmless | Cloudflare: *"Design clients to reconnect after a disconnection"*; `net.js` reconnects with back-off and re-sends its look |
| R9 | Saves lost in the move | avoidable | Step 0.6 before the repo goes private; the old week also sits in the `-backup` key |
| R10 | Two players see different Rangers, NPCs and crowds | by design | Crowds and NPCs are scenery, simulated per browser with `Math.random` (43 uses in `game.js`); only players, their cars, the clock and events are shared. Rangers off in the Party Week |

---

## 9. Not verified - check these on build day

| # | Could not confirm | How to check |
|---|---|---|
| V1 | Whether the free plan's 100,000 room requests a day use the 20-to-1 message rule | the 150,000-message robot test (section 6) |
| V2 | Whether the Worker's and the room's 100,000 a day are separate allowances | Cloudflare dashboard after a test day; the budget fits either way |
| V3 | That Cloudflare's GitHub link works with a **private** repo (the pages read say only that you choose which repos the app may see) | try step C6; `npx wrangler deploy` from the Mac needs no link |
| V4 | Whether Cloudflare sign-up or the workers.dev subdomain asks for a payment card | at step C1 |
| V5 | Which CPU limit applies to a room on the free plan (the Workers page says 10 ms per request on Free; the Durable Objects limits page says 30 s) | watch for "exceeded CPU" errors in `wrangler tail` during the robot test |
| V6 | The rate limit of `GET /users/@me/guilds/{id}/member` (Discord documents no number; it is called once per login) and the exact answer for a non-member (expected 404 with code 10004 "Unknown guild") | log status and code for a non-member account in Stage 0 test 4 |
| V7 | That `guilds.members.read` works without the app or a bot being added to Phoenix's server | Stage 0 test 3 |
| V8 | The Discord developer portal's button names (OAuth2 → Redirects, Reset Secret, the 2FA prompt) | at step B |
| V9 | The Discord Developer Policy's wording on privacy policies and data (the page returned 403), and Discord's minimum age (13 in most countries is from memory) | read both in a browser at step B |
| V10 | Discord's login page working inside the Electron window | Stage 1b |
| V11 | `wrangler dev` details: the default address `localhost:8787`, hibernation behaving the same locally, `Secure` cookies on `http://localhost` in Safari (use Chrome or Firefox for local tests) | first local run |
| V12 | Any idle time-out on quiet sockets at Cloudflare (none is documented) | the 25 s `p`/`P` keep-alive and reconnect cover it |
| V13 | The `exports` form of declaring the room class (the docs read today recommend it; older projects use `migrations`) | use what the template generates |
| V14 | Whether the assets folder may contain symlinks (would make local editing nicer) | not needed; re-run `build-site.sh` |
| V15 | How far the city really differs between Graphics settings and devices (touch devices default to Low, `game.js:2221`) | the `wh` hash, Stage 1 test 5 |
| V16 | Story flags a mission-free Party Week needs | Stage 2.1 |
| V17 | Requests per cold page load (expected under 100 from `index.html` + 42 scripts + up to 52 asset files; budgeted at 150) | Stage 0 test 7 |
| V18 | That collaborators keep access when the repo goes private (standard GitHub behaviour; not on the docs page read) | step D2, look at Settings → Collaborators afterwards |
| V19 | Save sizes for the carry-over link (the painted canvas may be large) | step 0.6 |
| V20 | Draw-call cost of remote birds (35 full, 12 light are counts from reading the code) | Stage 1 test 8 |
| V21 | The "fewer than 25 members" limit for unverified Discord Activities (from search snippets of Discord's support site; the article returned 403) | only matters if section 5 is ever built |
| V22 | That the browser sends the login cookie on the same-site socket request (standard browser behaviour; not on a Cloudflare page read today) | Stage 1 test 4 |
| V23 | The Discord avatar server allowing use in 3D name tags: checked today for a default avatar (`access-control-allow-origin: *`), not for a real user avatar | the plan keeps avatars in the HTML player list, where it does not matter; 3D tags are text |

---

## 10. Effort (relative sizes, Stage 0 = 1)

| Stage | Size | Why |
|---|---|---|
| 0. Move + Discord login | 1 | small, well-trodden; most of the time is accounts, the teaser file and the save carry-over |
| 1. See each other + chat | 3 | the room, the protocol, smoothing, avatars with near/far versions, vehicles, chat and admin, robots |
| 1b. Mac app | 0.5 | token hand-over, or the fallback |
| 2. Play together | 4 | Party Week and clock 1.5 · paint 1 · riding 1 · DJ 0.5 |
| 3. Missions | 1 each for 3a to 3d · 2 for 3e · 3 or more for 3f | 3a to 3d need no shared moving objects; 3e and 3f need the host-driven layer |

Suggested order: 0 → 1 → play for a week and watch the counters → 2 → one mission at a time.

---

## 11. Looked at and not chosen

- **Hosting on the Mac Studio:** it sleeps, and it would put a home machine on the internet.
- **Browser-to-browser (WebRTC):** home routers block a share of connections, and every player talking to every other stops scaling past about 4.
- **Free hosts that sleep:** first player waits for a cold start and sockets drop.
- **Cloudflare Pages + a separate Worker:** works, but it is two addresses (the cookie does not cross), Cloudflare now points new static sites to Workers, and the room needs a Worker anyway.
- **A Discord bot:** not needed for membership or role checks. Only worth adding for instant removal when someone leaves the server.
- **Making the story co-op:** see Stage 3.

---

## 12. Sources (all read 2026-12-18)

Cloudflare:
- https://developers.cloudflare.com/workers/platform/limits/ - free plan requests, CPU, subrequests, static asset file count and size, error 1027
- https://developers.cloudflare.com/workers/platform/pricing/ - Workers and Durable Objects free vs paid, the $5 minimum
- https://developers.cloudflare.com/durable-objects/platform/pricing/ - free plan availability, 100,000 requests and 13,000 GB-s a day, storage limits, the 20-to-1 rule, outgoing messages free, hibernation and duration
- https://developers.cloudflare.com/durable-objects/platform/limits/ - storage, message size, SQLite-only on Free
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/ - hibernation API, attachments (16,384 bytes), timers prevent hibernation, code updates
- https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/ - 10 seconds to hibernate, conditions, memory discarded
- https://developers.cloudflare.com/durable-objects/api/state/ - `acceptWebSocket`, tags, 32,768 sockets, `setWebSocketAutoResponse`
- https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/ and https://developers.cloudflare.com/durable-objects/get-started/ - the `exports` config form, class skeleton, commands
- https://developers.cloudflare.com/workers/static-assets/ , /binding/ , /billing-and-limitations/ - serving files from a Worker, `run_worker_first`, `.assetsignore`, "free and unlimited"
- https://developers.cloudflare.com/workers/configuration/secrets/ - `wrangler secret put`, `.dev.vars`
- https://developers.cloudflare.com/workers/development-testing/ - Durable Objects run locally in `wrangler dev`
- https://developers.cloudflare.com/workers/runtime-apis/websockets/ - 32 MiB messages, reconnect advice
- https://developers.cloudflare.com/workers/ci-cd/builds/ and /limits-and-pricing/ - builds from GitHub, 3,000 minutes
- https://developers.cloudflare.com/pages/platform/limits/ - Pages: 20,000 files, 25 MiB, 500 builds a month
- https://developers.cloudflare.com/pages/functions/bindings/ - *"You cannot create and deploy a Durable Object within a Pages project"*
- https://developers.cloudflare.com/pages/framework-guides/deploy-anything/ - *"For new static HTML sites, use Workers Static Assets"*
- https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/ - the GitHub app, choosing repositories

Discord (the developer docs now live at docs.discord.com; discord.com/developers/docs redirects there):
- https://docs.discord.com/developers/topics/oauth2 - URLs, scopes, the code flow, `state`, `prompt`, form encoding
- https://docs.discord.com/developers/resources/user - `GET /users/@me`, `GET /users/@me/guilds/{guild.id}/member`
- https://docs.discord.com/developers/resources/guild - the guild member object (`roles`, `nick`, `avatar`, `pending`)
- https://docs.discord.com/developers/reference - API base and version, avatar addresses, User-Agent rule
- https://docs.discord.com/developers/topics/rate-limits - 50 a second global, the 10,000-per-10-minutes invalid request limit
- https://docs.discord.com/developers/topics/opcodes-and-status-codes - error codes (10004 Unknown guild)
- https://docs.discord.com/developers/activities/overview , /how-activities-work , /development-guides/networking - Activities, the proxy, cookies
- https://docs.discord.com/developers/quick-start/getting-started - creating an app
- Could not be read (HTTP 403): https://support-dev.discord.com/hc/articles/8563934450327-Discord-Developer-Policy and https://support-dev.discord.com/hc/articles/21204493235991-How-Can-My-Friends-Play-My-Activity

GitHub:
- https://docs.github.com/en/get-started/learning-about-github/githubs-plans - Free: *"GitHub Pages in public repositories"*
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility - what changes when a repo goes private

Checked directly: `curl -I -H "Origin: https://example.com" https://cdn.discordapp.com/embed/avatars/0.png` → `access-control-allow-origin: *`.

---

## 13. Code index (where the plan touches the game, as of commit `feb132c`)

| Thing | File:line |
|---|---|
| Seeded random: `mulberry32`, the shared stream, `withRng` | `game.js:40`, `:41`, `:43` |
| `lerpAngle` | `game.js:49` |
| `mergeCharacterParts`, `makeCharacter`, wings, the merge that birds skip | `game.js:408`, `:451`, `:474`, `:476` |
| `attachBird`, `updatePhoenixLook` (wing flap), `play`, `ANIM`, `animPerson` | `game.js:488`, `:513`, `:534`, `:544`, `:545` |
| `P` (the player's state), the `player` character | `game.js:856`, `:1145` |
| `buildBike`, `addBike`, `addArt`, `buildPeople` | `game.js:1042`, `:1098`, `:1108`, `:1130` |
| Radio stations, the mix-on-the-bar line | `game.js:1228`, `:1308` |
| `clearKeys`, keydown, `handleKey`, sit (C), dance (G), skip hour (T), keyup | `game.js:1324`, `:1325`, `:1334`, `:1361`, `:1354`, `:1364`, `:1404` |
| `skipHour`, burn times, `hourLen`, `state`, `syncPause`, `relock` | `game.js:1373`, `:1421-1422`, `:1427`, `:1430`, `:1446`, `:1448` |
| `enterVehicle`, `exitVehicle`, `ACTIONS`, the vehicle prompt | `game.js:1454`, `:1461`, `:1478`, `:1501` |
| `goToSleep`, the time jump | `game.js:1530`, `:1541` |
| `QUESTS`, the `'free'` quest, where the Man's burn gets set | `game.js:1559`, `:1585`, `:1607` |
| Save keys, `saveGame`, `loadSave`, backup key, `applySave`, save on hide | `game.js:1617`, `:1637`, `:1641`, `:1645`, `:1648`, `:1667-1668` |
| `OUTFITS`, `wearOutfit` (the avatar recipe) | `game.js:1671`, `:1685-1689` |
| `artCarList`, `artCarNum` | `game.js:1724`, `:1725` |
| `poof`, `horn`, `esc` | `game.js:1759`, `:1781`, `:1830` |
| ctx builders (`stCtx`, `ecCtx`, `gpsCtx`, `djCtx`), `rebuild` | `game.js:1903`, `:1932`, `:1937`, `:2665`, `:1925` |
| Touch devices default to Low graphics | `game.js:2221` |
| `makeBubble`, DJ crowd helpers, `danceParty`, `toggleFly` | `game.js:2246`, `:2653-2663`, `:2684`, `:2910` |
| `W`, `gunFor`, `equip`, `holster`, `giveWeapon`, `armed`, `weaponTargets`, fire, `onWeaponHit` | `game.js:3348`, `:3364`, `:3392`, `:3402`, `:3403`, `:3414`, `:3430`, `:3489`, `:3509` |
| `addModuleArtCar`, `buildArtistCars`, the Low-graphics copies line | `game.js:4179`, `:4188`, `:4190` |
| `meltTime`, `envUpdate`, storms from `Math.random` | `game.js:4306`, `:4322`, `:4327-4328` |
| `update`, the clock line, the hold chain (plane, DJ, B2B, cinema, vehicle) | `game.js:4393`, `:4394`, `:4399-4403` |
| `bailOut`, `updateArtCars`, the `driven` skip, knock-back | `game.js:4630`, `:4671`, `:4683`, `:4766` |
| `updateNPCs` distance rules, `updateBurns` | `game.js:4787-4793`, `:4897` |
| `drawMinimap`, `startGame`, `frame`, the `update` call, `draw` | `game.js:5066`, `:5135`, `:5193`, `:5199`, `:5205` |
| Intro key, `boot`, the init chain | `game.js:5247`, `:5251`, `:5256` |
| Start screen, its button row, the script tags | `index.html:513`, `:517`, `:604-606` |
| The button pattern to copy | `gamebible.js:7` (on/off flag), `:26-47` |
| DJ: stats, start, cue hook, stop, hold | `dj.js:32`, `:48`, `:54`, `:62`, `:74` |
| Blasters: list, `buildGun`, the weapon system, `fire`, `beam`, `update` | `weapons.js:250`, `:718`, `:908`, `:1070`, `:1118`, `:1301` |
| Mission helpers: `person`, `pickups` | `missionkit.js:37`, `:57` |
| Art car types (`type` names) | `artcars.js:1154`, `:1157` |
| Big map drawing | `gps.js:366` |
| Other browser keys | `nightburn.js:28`, `whatsnew.js:6`, `fort.js:318` |
| Teaser: where the master lives, the video path | `teaser.js:4`, `:16` |
| Mac app: port, links open outside, the page it loads, offscreen screenshots | `desktop/main.js:10`, `:65`, `:66`, `:53` and `:67-68` |
| City size (3,700 m square, fence at 1,760 m) | `bigcity.js:25` |
