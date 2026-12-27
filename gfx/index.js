// gfx/index.js — which parts of the graphics overhaul are plugged in. game.js asks here at every seam: null means "keep the
// old code". To plug a finished module in, swap its line, e.g.   export * as KIT from './campkit.js?v=1';
// and raise the ?v= of this file in game.js.
export const SURF = null;     // surface.js   prep(mesh, tier), soften(root)
export const PEOPLE = null;   // people.js    character(options), crowdGeometry(head, hat)
export const KIT = null;      // campkit.js   make(kind, params)
export const LM = null;       // landmarks.js man(ctx), temple(ctx), centerCamp(ctx), camp(ctx)
export const POST = null;     // post.js      install(ctx)
export const FIRE = null;     // fire.js      fire(options), smoke(options), poofs(ctx), puffs(ctx), flares(ctx), skyFlares(ctx), trail(ctx), motes(ctx)
export const HUD = null;      // hud.js       tick(state)
