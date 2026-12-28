// gfx/index.js — which parts of the graphics overhaul are plugged in. game.js asks here at every seam: null means "keep the
// old code". To plug a finished module in, swap its line, e.g.   export * as KIT from './campkit.js?v=2';
// and raise the ?v= of this file in game.js.
export * as SURF from './surface.js?v=4';   // prep(mesh, tier), soften(root), famOf(material)
export * as KIT from './campkit.js?v=2';   // init(h), make(kind, params), gather(root, scene)
export * as LM from './landmarks.js?v=2';  // man(ctx), temple(ctx), centerCamp(ctx), camp(ctx)
export * as POST from './post.js?v=4';      // install(ctx)
export * as FIRE from './fire.js?v=2';     // fire(o), smoke(o), breath, jet, torch, tick, heat
