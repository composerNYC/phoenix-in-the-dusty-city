// gfx/index.js — which parts of the graphics overhaul are plugged in. game.js asks here at every seam: null means "keep the
// old code". To plug a finished module in, swap its line, e.g.   export * as KIT from './campkit.js?v=2';
// and raise the ?v= of this file in game.js.
export * as SURF from './surface.js?v=2';   // prep(mesh, tier), soften(root), famOf(material)
export const KIT = null;      // campkit.js   make(kind, params)
export const LM = null;       // landmarks.js man(ctx), temple(ctx), centerCamp(ctx), camp(ctx)
export * as POST from './post.js?v=2';      // install(ctx)
export const FIRE = null;     // fire.js      fire(options), smoke(options), poofs(ctx), puffs(ctx), flares(ctx), skyFlares(ctx), trail(ctx), motes(ctx)
