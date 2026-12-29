# Confirming review of the graphics fixes (Fable, 29 December 2026)

Reviewed: `b876316..gfx-fixes-merged`. Verdict: **no CRITICAL and no HIGH left.** All five HIGH and all twelve MEDIUM findings of phase-3-6.md are fixed.

New, all fixed afterwards:
- MEDIUM: the lanterns of the far city shone through a night dust storm (gfx/lanterns.js: dust hides them now).
- LOW: a lost graphics card also showed "Oops, something glitched" behind the real message (game.js, `frame`).
- LOW: from inside a club or shop no rain was seen beyond the door (gfx/vfx.js `roof()`: dry inside the walls, rain outside).

Not tested: other computers and graphics cards, Safari, Firefox, Windows, phones; a real loss of the graphics card (only a forced one); long sessions; the Man standing up again after the weekly rebuild; Moon, cinema and bus rides by eye.
