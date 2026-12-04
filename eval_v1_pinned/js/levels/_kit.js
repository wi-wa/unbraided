'use strict';
/* Levels. Each level is one file in this folder that calls level({ ... }); the order they are
   played in is the list in _order.js, and index.html loads the files.

   HOUSE RULES FOR A LEVEL
     - It is a puzzle, not a lesson. Solving it takes eight to twelve deliberate steps (a turn of
       the view to find something, a block set on a plate, a ride caught, a sphere set...), not
       counting plain walking.
     - It is built round one idea, and the idea has to be understood in more than one way: met
       once plainly, then needed again where it does something the player did not expect.
     - It cannot be won by wandering or by trying every key. What you do changes what is possible.
     - Everything needed can be seen or worked out by turning the view. No leaps of faith, no
       split-second timing, and nothing kills you without an obvious reason.
     - Things are slim: decks a few centimetres thick, narrow beams, thin rings. Scenery and
       structure give it detail and depth (things inside things), but never hide the way.
     - One shard, off the main way, for whoever wants a harder look round.
     - The comment at the top of the file states the solution step by step.

   THE GROUND
   Ground coordinates are (x, y, z); w is up. The player starts facing +x with +y on the
   right, so the visible slice at the start is the x-y plane through the start point and
   z is the hidden direction. From that frame, Ø turns you toward +z and J toward -z.

   Jump reference (walk 2.6 m/s): a tap clears about a 1.7 m gap or a 0.7 m step,
   a held jump about 2.4 m or 1.3 m. Steps up to 0.2 m are walked over (0.25 m stops you). A block is 0.7 m
   high and can be stood on. When laying out a route, check that no two platforms the route
   is NOT meant to join end up within a held jump of each other.

   A LEVEL
   id, name, zone (0 the meadow, 1 the sky, 2 space), hint (shown while playing), lesson
   (shown on the "you made it" card), theme (sky colours: horizon, zenith, abyss, fog)
   start    { at: [x, y, z] or [x, y, z, w], up, F (which way you face), pitch, float: true (adrift) }
   goal     [x, y, z] or [x, y, z, w];  goalUp: which way the beacon stands, if not against gravity
   gravity  { type: 'down' } (default), { type: 'wells' } (only planets and wells pull) or
            { type: 'dir', down: [..], g } (uniform, and gravity spheres can turn it)

   pieces   axis-aligned boxes standing on the ground:
              c [x, y, z] centre, h [hx, hy, hz] half-size, top (height of the top face),
              thick (how far below the top it goes, default 0.3) or bottom (absolute w),
              dunes (dune height on top; makes a thick sandy slab), look ('stone', 'sand',
              'wall', ...), col (a palette name from world.js), name, sticky
              move { by: [dx, dy, dz], period, phase }: slides c + by * sin(2 pi t / period + phase)
              gate { when, by, ... } (see below), ride: 'name' (see below)
   solids   free-floating scenery: t (a shape), at [x, y, z, w], P, rot / spin, col [a, b], bob
   bodies   any shape, placed and turned freely:
              shape, at [x, y, z, w], P (size parameters), rot [[i, j, angle], ...] or
              frame (the four world directions its local axes point along), col, look, name
              sticky: true         holds your feet; your "up" follows its surface
              solid: false / ghost: true   drawn but not in the way
              gravity: { g0, r0, soi, core }  a glome that pulls toward its centre out to soi
                                   (g0 from r0 inward; inside core you are lost)
              console: { id, marker, snap, gravity }  a control sphere (E to take it)
              mech: { console, spin, plane, link, slew }  a ring steered by control spheres
              move / spin / bob    as for pieces and solids
              ride: 'name'         carried round by the body with that name (a plate on a
                                   ferry, a sphere on a ring); works for pieces and plates too
              drive: (b, ctx) => {}  the level places it itself: set b.c (and b.R) each step;
                                   ctx = { t, dt, World }
              flow: (q, b) => [vx, vy, vz, vw]  its surface carries you at this speed (local
                                   coordinates): a conveyor
   Shapes (js/shapes.js): glome [r], tess / box [hx, hy, hz, hw], rtess, c16, c24, c5, duo,
   sphn [r, h], cubn, tiger, tsph, stor, ditor, cone, arc, mobius, klein, ring [R, t, w1, w2],
   key, branch. A level can add its own with World.addShape (see shapes.js).

   THE KIT
   plates   { id, at [x, y, z, w], r, up, col, sticky, ride }
              plain: down while you or a block is on it
              latch: true (stays down)   hold: seconds it stays down after you leave
              toggle: true (each new press turns it over)
              only: 'player' | 'block'   fit: { F, R } (a lock: takes a key, set down facing F with its thumb along R)
              sensor: true (switched by the level's own tick(), through World.plate(id).signal)
   gate     on a piece or body: gate: { when: id or [ids], any: true (one is enough),
              not: true (shut while they are down), by: [dx, dy, dz, dw], time (seconds to slide) }
              A gate is anything a plate moves: a door, a bridge, a lift you stand on.
   blocks   { at [x, y, z, w], size, col, key: true (a key, which has a handedness), frame, up }
              E picks one up and sets it down. It weighs plates and can be stood on.
   portals  pairs { a: { at, n, up }, b: { at, n, up, aim: console id }, r }: n is the way the face looks
   dream    optional 0..1 override for the visual progression along the main levels.
   twist    false disables direct R-A turns and hides their help line.
   signs    { at: [x,y,z] or [x,y,z,w] (foot of post), face: [dx,dy,dz] toward reader, title, text, optional eq }
            On a curved surface, up sets the post direction. Nearby signs show their text in the HUD. Write a key as [Space] or [K].
   enemies  { kind: 'drifter', at: centre, plane: [two perpendicular unit vectors], radius, speed, phase }
            A slow circular patrol. Its dotted track is visible through the slice.
            { kind: 'hunter', at: home, axis: 0..3 } pursues within the plane through home
            perpendicular to that axis. Contact with either sends you to your last checkpoint.
   wells    bare gravity wells { at, g0, r0, soi, core }
   checks   [[x, y, z, w], ...] checkpoints: after a fall you come back to the last one you stood on
   shard    [x, y, z, w]: the level's one optional shard
   tick     (ctx) => {} called every step, for machinery of the level's own; reset (ctx) => {} on (re)start
            ctx.World has body(name), plate(id), console(id), plates, blocks, consoles, bodies, sd(p) ...  */

const HALF_PI = Math.PI / 2;
const LEVEL_DEFS = {};
function level(def) {
  if (LEVEL_DEFS[def.id]) throw new Error(`two levels are called "${def.id}"`);
  LEVEL_DEFS[def.id] = def;
}

/* The surface of a hypercube is eight cubic rooms. Rooms are named by the axis they face:
   'x+', 'w-' and so on; each touches the six that are not its opposite, along a square
   ridge. rooms() fences off every ridge except the ones listed as open ('x+ w-' ...), and
   hangs a gate on the ones listed as gated ({ ridge, when, col }). */
function rooms(H, r, open, gated) {
  const AX = 'xyzw', bodies = [], key = (a, b) => [a, b].sort().join(' ');
  const openSet = new Set(open.map((o) => key(...o.split(' ')))), gates = {};
  for (const g of gated) gates[key(...g.ridge.split(' '))] = g;
  const names = [];
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) names.push([i, s]);
  for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) {
    const [i, si] = names[a], [j, sj] = names[b];
    if (i === j) continue;
    const k = key(AX[i] + (si > 0 ? '+' : '-'), AX[j] + (sj > 0 ? '+' : '-'));
    const g = gates[k];
    if (!g && openSet.has(k)) continue;
    // a square bar lying along the ridge: to either room it is an upright wall
    const at = [0, 0, 0, 0], P = [H - 0.35, H - 0.35, H - 0.35, H - 0.35], out = [0, 0, 0, 0];
    at[i] = si * (H + 0.6); at[j] = sj * (H + 0.6); P[i] = 1.0; P[j] = 1.0; out[i] = si; out[j] = sj;
    const body = { shape: 'box', at, P, look: 'wall', col: 'slate', name: 'fence' };
    if (g) Object.assign(body, { look: undefined, col: g.col, name: 'gate', gate: { when: g.when, by: out.map((v) => -v * 2.0) } });
    bodies.push(body);
  }
  return bodies;
}
