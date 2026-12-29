# Mirrors and sun dust (High and Ultra), 29 December

Built on gfx/rays: a mirror for puddles, Oasis Lake and club floors; dust lit by the low sun; a faint sheen on dry mud at night. Code: gfx/post.js, gfx/ground.js, gfx/look.js (MIRROR), lake.js, clubs.js.

- Fable review: no CRITICAL or HIGH, 3 MEDIUM, 6 LOW. All fixed. Confirming review: all nine fixed, one optional LOW, also fixed.
- Cost (test/gfx/ab.js, the same frame with and without, in turn): 0.1 to 0.6 ms.
- Tried and thrown out: strong sun rays over the sky. They bleached the sunset. The sky keeps the glow of fx.js.

Open, for the release polish (the same with and without this work): with "Reduce flashing" on, the explosion of Crude Awakening reaches 2 flashes a second in one small window (seen at 60 and 140 m). The web rule allows 3; our own goal for that setting is 1. test/gfx/flash.js, `QUERY='?flash=Crude&modes=reduced&runs=4&keep=1'`.
