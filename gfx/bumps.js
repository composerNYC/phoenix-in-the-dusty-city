// gfx/bumps.js — solid things that came with the new looks (a tower on a club's corner, a boulder, the flamingo). They are kept apart from
// the city's own list of obstacles, which is the same on every machine and is counted by the tests; game.js puts both in the same grid.
//   bump(x, z, r, top)   before the grid is built (buildObstacleGrid). top: above this height nothing stops you
import { OLD } from './look.js?v=5';
export const BUMPS = [];
export const bump = (x, z, r, top) => { if (OLD) return; const o = { x, z, r }; if (top) o.top = top; BUMPS.push(o); };
