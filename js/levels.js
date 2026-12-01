'use strict';
/* Level definitions. To add a level, append an object to LEVELS.

   Ground coordinates are (x, y, z); w is up. The player starts facing +x with +y on the
   right, so the visible slice at the start is the x-y plane through the start point and
   z is the hidden direction. From that frame, Ø turns you toward +z and J toward -z.

   pieces  axis-aligned 4D boxes:
             c     centre on the ground [x, y, z]
             h     half-size on the ground [hx, hy, hz]
             top   height of the top face (w)
             thick how far it extends below the top (default 1), or `bottom` (absolute w)
             dunes dune height on the top face in metres (default 0 = flat)
             look  'stone' (default), 'sand' or 'wall';  col  a palette name from world.js
             move  { by: [dx, dy, dz], period, phase } makes a flat piece slide: its centre is
                   c + by * sin(2 pi t / period + phase), t = seconds since the level started.
                   Whoever stands on it is carried along.
   solids  free-floating 4D shapes, purely scenery unless you bump into them:
             t type, at [x, y, z, w] centre, P size parameters, rot / spin, col [a, b], bob
   start   { at: [x, y, z] }      goal  [x, y, z]  (both must be over a piece)
   theme   sky colours: horizon, zenith, abyss (below the horizon), fog
   hint    shown while playing;   lesson  shown on the "you made it" card

   Jump reference (walk 2.6 m/s): a tap clears about a 1.7 m gap or a 0.7 m step,
   a held jump about 2.4 m or 1.3 m. Steps up to 0.35 m are walked over.
   When laying out a route, check that no two platforms the route is NOT meant to join
   end up within a held jump of each other in the same row.

   The levels are written below as PARTS, in the order they were first made; the list at
   the very bottom of this file says which are played, in what order, and which are joined.

   The parts:
     plain platforming ....... 1
     the path turns hidden ... 2 (no jumps)   3 (with jumps)   4 (other way, and back)
     the detour .............. 5 (no jumps)   6 (stepping stones)
     the wall ................ 7 (one wall)   8 (two, ending on opposite sides)
     platforms moving along x  9 (ferries)    10 (ferries that meet)
     platforms moving along z  11 (turn to face it)   12 (it crosses your slice and carries you)
     both .................... 13
     everything so far ....... 14, 15
   and then things stop being flat:
     a road that curves ...... 16 (smoothly through the hidden axis)
     sticky ground ........... 17 (up a wall and round a corner)   18 (a Mobius band)
     portals ................. 19 (they keep your speed, and swing it round)
     machines you steer ...... 20 (a spinning ring and its control sphere)
     gravity that points in .. 21 (a small planet and its moon)
     no gravity at all ....... 22 (jets, and turning your whole body to land)
     a Klein bottle .......... 23
     all of it ............... 24
     two wheels round a star . 25 (planes that share no direction; tipping one until they do)

   Besides `pieces` and `solids`, a level may list
   bodies   any shape from world.js, placed and turned freely:
              shape, at [x, y, z, w], P (its size parameters), rot or frame, col
              sticky: true        holds your feet; your "up" follows its surface
              gravity: { g0, soi } a glome that pulls toward its centre out to radius soi
                                  (r0: the pull is g0 from there inward; core: inside it you are lost)
              console: { id, marker }  a control sphere
              mech: { console, spin }  a ring steered by that console
                                  (plane: [a, b] the plane it starts turning in, if not level)
   portals  pairs { a: { at, n, up }, b: { at, n, up }, r }: n is the way the face looks
   wells    bare gravity wells { at, g0, r0, soi, core }: inside `core` you are lost
   gravity  { type: 'down' } (default) or { type: 'wells' } (only planets and wells pull)
   zone     0 the meadow, 1 the sky, 2 space: the setting, and the level's column in the menu
   plates   { id, at [x, y, z, w], r, up, col, latch (stays down), hold (seconds it stays down), sticky }
   blocks   { at [x, y, z, w], size, col }: things to pick up (E), carry and set down
   a piece or body with  gate: { when: plate id(s), by: [dx, dy, dz, dw] }  slides aside while they are down
   start    may add  up  (which way is up for you there), F (which way you face), pitch
            (how far down you look, negative = down) and  float: true  (start adrift)
   goalUp   which way the beacon stands, when it is not simply against gravity          */

const HALF_PI = Math.PI / 2;

const PARTS = [
  // ------------------------------------------------------------------ 1
  // Plain 3D platforming: everything is thick along z, so the starting slice shows it all.
  // Gap, step, right turn, two more hops, left turn, a last gap down onto a second island.
  {
    id: 'dune-hop', zone: 0,
    name: 'Meadow Hop',
    hint: 'Move with W A S D, turn with K / L, jump with Space (hold it to jump higher). Reach the beacon.',
    lesson: 'Nothing four-dimensional yet: every platform here was thick enough along z to show up in the slice on your screen.',
    start: { at: [-2.2, 0, 0] },
    goal: [17.4, 7.4, 0],
    pieces: [
      { c: [0, 0, 0], h: [3.5, 3.0, 2.0], top: 0, thick: 1.4, dunes: 0.4, look: 'meadow' },    // a rolling hill of meadow
      { c: [6.0, 0, 0], h: [1.2, 1.2, 1.5], top: 0.0, col: 'cream' },                           // across a 1.3 m gap
      { c: [8.4, 0, 0], h: [1.2, 1.2, 1.5], top: 0.6, col: 'rose' },                            // a step up
      { c: [8.4, 3.8, 0], h: [1.2, 1.2, 1.5], top: 0.6, col: 'cream' },                         // turn right, 1.4 m gap
      { c: [8.4, 7.4, 0], h: [1.2, 1.2, 1.5], top: 1.0, col: 'rose' },                          // gap and step together
      { c: [12.1, 7.4, 0], h: [1.2, 1.2, 1.5], top: 1.0, col: 'cream' },                        // turn left, 1.3 m gap
      { c: [16.8, 7.4, 0], h: [2.2, 2.0, 1.6], top: 0.5, thick: 1.4, dunes: 0.3, look: 'meadow' }, // down onto a second hill
    ],
    solids: [
      { t: 'tess', at: [3.0, 6.4, 0.3, 3.6], P: [0.6, 0.6, 0.6, 0.6], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
      { t: 'glome', at: [-1.5, -6.0, -0.3, 1.2], P: [1.1], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 2
  // The hidden turn at its gentlest: one unbroken walkway that bends from x into z and
  // then back into x. No jumping; the only thing to do is turn, twice.
  {
    id: 'around-the-corner', zone: 0,
    name: 'Around the Corner',
    hint: 'The walkway seems to stop. Walk to its far end, then hold Ø until the view clicks: you will be looking along the direction that was hidden. It bends once more after that.',
    lesson: 'Ø swung your forward direction from x to z. Your screen stopped showing the x-y plane and started showing the z-y plane, where the rest of the walkway had been all along.',
    start: { at: [0, 0, 0] },
    goal: [10.0, 0, 6.6],
    pieces: [
      { c: [2.5, 0, 0], h: [3.5, 1.2, 1.2], top: 0, col: 'cream' },        // along x: all you can see at first
      { c: [5.0, 0, 4.4], h: [1.0, 1.2, 3.2], top: 0, col: 'mint' },       // along z, joined on at the far end
      { c: [8.5, 0, 6.6], h: [2.5, 1.2, 1.0], top: 0, col: 'cream' },      // along x again, 6.6 m further along z
    ],
    solids: [
      { t: 'glome', at: [0.5, 4.6, 4.0, 1.4], P: [1.0], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'tess', at: [10.5, -4.0, 2.0, 3.2], P: [0.6, 0.6, 0.6, 0.6], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
    ],
  },

  // ------------------------------------------------------------------ 3
  // The same turn with gaps to jump: x, z, z, then right (y), y, back along -z, and x.
  {
    id: 'hidden-turn', zone: 0,
    name: 'The Hidden Turn',
    hint: 'The same idea with gaps to jump. From the second platform the path carries on along the hidden direction: hold Ø there. It turns a few more times before the end.',
    lesson: 'The platforms you could not see were never far away. They just were not in the plane your screen was cutting.',
    start: { at: [-1.0, 0, 0] },
    goal: [8.1, 7.2, 3.3],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'mint' },
      { c: [4.5, 0, 0], h: [1.2, 1.2, 1.2], top: 0.3, col: 'ice' },        // +x, 1.3 m gap
      { c: [4.5, 0, 3.7], h: [1.2, 1.2, 1.2], top: 0.6, col: 'mint' },     // +z, 1.3 m gap: invisible until you turn
      { c: [4.5, 0, 6.9], h: [1.2, 1.2, 1.2], top: 1.0, col: 'ice' },      // +z again
      { c: [4.5, 3.6, 6.9], h: [1.2, 1.2, 1.2], top: 1.0, col: 'mint' },   // +y, 1.2 m gap
      { c: [4.5, 7.2, 6.9], h: [1.2, 1.2, 1.2], top: 1.3, col: 'ice' },    // +y again, a step up
      { c: [4.5, 7.2, 3.3], h: [1.2, 1.2, 1.2], top: 1.3, col: 'mint' },   // back along -z
      { c: [8.1, 7.2, 3.3], h: [1.2, 1.2, 1.2], top: 1.0, col: 'ice' },    // +x to the goal
    ],
    solids: [
      { t: 'c16', at: [-0.5, 4.0, 3.5, 3.8], P: [1.0], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['lime', 'teal'], bob: 0.12 },
      { t: 'tsph', at: [9.5, -3.2, 3.0, 1.5], P: [1.0, 0.33], rot: [[0, 3, 0.5]], col: ['teal', 'cream'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 4
  // The turn goes the other way (J, toward -z), back to the first heading (Ø), away again,
  // and finally all the way back: the goal is in the slice you started in.
  {
    id: 'there-and-back', zone: 0,
    name: 'There and Back',
    hint: 'This path turns the other way: J on the second platform, then Ø to face your first heading again. Look at what is, and is not, there when you do. The goal is back in the slice you started in.',
    lesson: 'You faced +x several times, at z = 0, at z = -3.7 and at z = -7.3. Same heading, different slices: the platforms from one were still there, your screen just no longer cut through them.',
    start: { at: [-1.0, 0, 0] },
    goal: [14.0, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'ice' },
      { c: [4.5, 0, 0], h: [1.2, 1.2, 1.2], top: 0.3, col: 'rose' },        // +x
      { c: [4.5, 0, -3.7], h: [1.2, 1.2, 1.2], top: 0.6, col: 'ice' },      // -z  (J)
      { c: [8.2, 0, -3.7], h: [1.2, 1.2, 1.2], top: 0.9, col: 'rose' },     // +x  (Ø back)
      { c: [8.2, 0, -7.3], h: [1.2, 1.2, 1.2], top: 0.9, col: 'ice' },      // -z  (J again)
      { c: [11.1, 0, -7.3], h: [1.0, 1.2, 1.2], top: 0.9, col: 'rose' },    // +x, two short hops
      { c: [14.0, 0, -7.3], h: [1.2, 1.2, 1.2], top: 1.2, col: 'ice' },
      { c: [14.0, 0, -3.7], h: [1.2, 1.2, 1.2], top: 1.2, col: 'rose' },    // +z, heading home
      { c: [14.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0.9, col: 'ice' },        // back at z = 0
    ],
    solids: [
      { t: 'ditor', at: [0.5, 4.8, -4.0, 3.4], P: [0.8, 0.36, 0.15], spin: [[0, 3, 0.45], [1, 2, 0.3]], col: ['pink', 'navy'], bob: 0.12 },
      { t: 'c24', at: [9.5, -4.6, 1.5, 2.2], P: [0.75], rot: [[0, 3, 0.3], [1, 2, 0.4]], col: ['violet', 'pink'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 5
  // The detour at its gentlest: two gaps far too wide to jump, each with solid floor right
  // beside it -- the first on the -z side, the second on the +z side. No jumping.
  {
    id: 'long-way-round', zone: 0,
    name: 'The Long Way Round',
    hint: 'Far too wide to jump, in this slice. There is solid floor right beside you along the hidden direction: hold J to look along it, cross over there, and come back. The second gap has its floor on the other side.',
    lesson: 'Each gap was only real near z = 0. Floors, gaps and walls all have a size along z as well, and these gaps were 3 m long.',
    start: { at: [-0.4, 0, 0] },
    goal: [15.0, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },
      { c: [7.5, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },          // 4.5 m away
      { c: [15.0, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },         // and 4.5 m again
      { c: [3.75, 0, -3.0], h: [5.25, 1.2, 1.5], top: 0, col: 'pink' },      // floor beside the first gap, on the -z side
      { c: [11.25, 0, 3.0], h: [5.25, 1.2, 1.5], top: 0, col: 'mint' },      // floor beside the second gap, on the +z side
    ],
    solids: [
      { t: 'tiger', at: [3.75, 5.0, 1.5, 3.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
      { t: 'duo', at: [11.25, -5.0, -0.5, 0.2], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 6
  // The detour with jumps, twice: stepping stones round the first gap through +z, and
  // round the second through -z.
  {
    id: 'stepping-stones', zone: 0,
    name: 'Stepping Stones',
    hint: 'The same trick with stepping stones, twice: round the first gap on the Ø side, round the second on the J side.',
    lesson: 'Three quarter-turns make a detour: sideways through z, across, and back.',
    start: { at: [-0.6, 0, 0] },
    goal: [12.8, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },
      { c: [6.6, 0, 0], h: [0.9, 1.2, 1.2], top: 0.6, col: 'cream' },      // 4.2 m away: out of reach
      { c: [12.8, 0, 0], h: [0.9, 1.2, 1.2], top: 0.9, col: 'cream' },     // 4.4 m beyond that
      { c: [0, 0, 3.4], h: [1.5, 0.8, 0.7], top: 0.3, col: 'pink' },       // first detour: +z from the start,
      { c: [3.6, 0, 3.4], h: [0.9, 0.8, 0.7], top: 0.6, col: 'rose' },     //   then +x twice,
      { c: [6.6, 0, 3.4], h: [0.9, 0.8, 0.7], top: 0.9, col: 'pink' },     //   then -z down to the middle
      { c: [6.6, 0, -3.2], h: [0.9, 0.8, 0.7], top: 0.9, col: 'ice' },     // second detour: -z from the middle,
      { c: [9.7, 0, -3.2], h: [0.9, 0.8, 0.7], top: 1.2, col: 'mint' },    //   then +x twice,
      { c: [12.8, 0, -3.2], h: [0.9, 0.8, 0.7], top: 1.2, col: 'ice' },    //   then +z to the goal
    ],
    solids: [
      { t: 'tiger', at: [3.3, 4.6, 0.6, 3.8], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
      { t: 'c5', at: [10.0, -4.8, 1.5, 0.5], P: [0.5], rot: [[0, 1, 0.3]], col: ['pink', 'violet'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 7
  // A wall that spans everything you can see and is too tall to jump. It runs from z = -5
  // to +5, so the first ledge beside you is still behind it; the second is past its end.
  {
    id: 'the-wall', zone: 0,
    name: 'The Wall',
    hint: 'A wall with no way over and no way round, in three dimensions. It reaches further along the hidden direction than the first ledge does.',
    lesson: 'A wall that looks endless in your slice can stop a few metres away along z. This one stopped at z = 5.',
    start: { at: [-1.5, 0, 0] },
    goal: [6.5, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                                 // start floor
      { c: [3.0, 0, 0], h: [0.3, 3.5, 5.0], top: 4.5, bottom: -2.0, look: 'wall', col: 'brick' }, // the wall: wider than the floor
      { c: [6.0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                               // goal floor
      { c: [0, 0, 3.8], h: [2.7, 1.2, 0.8], top: 0.4, col: 'slate' },                             // +z ledge: the wall is still there
      { c: [0, 0, 6.4], h: [2.7, 1.2, 0.8], top: 0.8, col: 'stone' },                             // +z again: past the wall's end
      { c: [4.6, 0, 6.4], h: [0.9, 1.2, 0.8], top: 1.2, col: 'slate' },                           // +x across where the wall would be
      { c: [7.4, 0, 6.4], h: [1.1, 1.2, 0.8], top: 0.8, col: 'stone' },
      { c: [7.4, 0, 3.4], h: [1.1, 1.2, 1.2], top: 0.4, col: 'slate' },                           // -z: a long step down to the goal floor
    ],
    solids: [
      { t: 'c24', at: [-5.0, 4.5, -3.0, 3.4], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
      { t: 'duo', at: [11.5, -4.0, 2.0, 1.0], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 8
  // Two walls in a row. The first runs from z = -6 to +3, so it can only be passed on the
  // +z side; the second runs from -3 to +6, so it can only be passed on the -z side.
  // After them, one last gap with stones round it on the +z side.
  {
    id: 'two-walls', zone: 0,
    name: 'Two Walls',
    hint: 'Two walls that do not end on the same side, and then one last gap.',
    lesson: 'Each wall ended on a different side, so one had to be passed on the Ø side and the other on the J side.',
    start: { at: [-1.5, 0, 0] },
    goal: [19.7, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                                 // start floor
      { c: [3.0, 0, -1.5], h: [0.3, 3.5, 4.5], top: 4.5, bottom: -2.0, look: 'wall', col: 'brick' },  // wall 1: z from -6 to +3
      { c: [6.0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                               // middle floor
      { c: [9.0, 0, 1.5], h: [0.3, 3.5, 4.5], top: 4.5, bottom: -2.0, look: 'wall', col: 'brick' },   // wall 2: z from -3 to +6
      { c: [12.0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                              // third floor
      { c: [0, 0, 4.2], h: [2.7, 1.2, 0.8], top: 0.4, col: 'slate' },                             // +z ledges, past wall 1
      { c: [4.6, 0, 4.2], h: [0.9, 1.2, 0.8], top: 0.8, col: 'stone' },
      { c: [6.0, 0, -4.2], h: [2.7, 1.2, 0.8], top: 0.4, col: 'slate' },                          // -z ledges, past wall 2
      { c: [10.4, 0, -4.2], h: [0.9, 1.2, 0.8], top: 0.8, col: 'stone' },
      { c: [19.7, 0, 0], h: [1.6, 1.5, 2.0], top: 0, col: 'stone' },                              // goal floor, 3.4 m beyond the third
      { c: [13.5, 0, 4.0], h: [1.2, 1.0, 0.8], top: 0.3, col: 'slate' },                          // stones round that gap, on the +z side
      { c: [16.8, 0, 4.0], h: [0.9, 1.0, 0.8], top: 0.6, col: 'stone' },
      { c: [19.7, 0, 4.0], h: [0.9, 1.0, 0.8], top: 0.6, col: 'slate' },
      // the vault: the beacon's floor is walled on every side you can see from here, and on -z. Only +z is open.
      { c: [18.0, 0, 0], h: [0.12, 1.6, 2.0], top: 3.2, bottom: -0.6, look: 'wall', col: 'brick' },
      { c: [21.4, 0, 0], h: [0.12, 1.6, 2.0], top: 3.2, bottom: -0.6, look: 'wall', col: 'brick' },
      { c: [19.7, 1.62, 0], h: [1.82, 0.12, 2.0], top: 3.2, bottom: -0.6, look: 'wall', col: 'brick' },
      { c: [19.7, -1.62, 0], h: [1.82, 0.12, 2.0], top: 3.2, bottom: -0.6, look: 'wall', col: 'brick' },
      { c: [19.7, 0, -2.12], h: [1.82, 1.74, 0.12], top: 3.2, bottom: -0.6, look: 'wall', col: 'brick' },
    ],
    solids: [
      { t: 'c16', at: [6.0, 6.0, 0.5, 3.8], P: [1.0], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['mustard', 'orange'], bob: 0.12 },
      { t: 'glome', at: [15.5, -6.4, -1.0, 1.0], P: [1.0], rot: [[0, 3, 0.5], [1, 2, 0.3]], col: ['violet', 'mint'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 9
  // Moving platforms, first along x: the direction you start out facing, so you can watch
  // the whole trip. A ferry, an island, a hop up, and a second, quicker ferry.
  {
    id: 'the-ferry', zone: 1,
    name: 'The Ferry',
    hint: 'The striped platforms move back and forth along x. Wait for one to come to you, step on, and ride across. There are two, with a hop between them.',
    lesson: 'A moving platform carries you with it, and a jump from it keeps its speed. Nothing hidden yet: both moved along the direction you were facing.',
    start: { at: [-1.0, 0, 0] },
    goal: [28.2, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'cream' },
      { c: [6.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0, col: 'mint', move: { by: [2.7, 0, 0], period: 8, phase: HALF_PI } },
      { c: [12.0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'cream' },                                  // the island
      { c: [16.5, 0, 0], h: [1.2, 1.2, 1.2], top: 0.5, col: 'rose' },                                 // a hop up
      { c: [21.7, 0, 0], h: [1.2, 1.2, 1.2], top: 0.5, col: 'mint', move: { by: [2.7, 0, 0], period: 7, phase: 0 } },
      { c: [27.7, 0, 0], h: [2.0, 1.5, 1.5], top: 0.5, col: 'cream' },
    ],
    solids: [
      { t: 'tess', at: [6.0, 5.0, 0.3, 3.4], P: [0.6, 0.6, 0.6, 0.6], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
      { t: 'cone', at: [21.5, -5.0, 0.4, 0.2], P: [0.8, 2.2], col: ['lime', 'cream'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 10
  // Three ferries along x that swing toward their neighbours and meet. Each is a step
  // higher than the last, so every changeover is a jump.
  {
    id: 'changeover', zone: 1,
    name: 'Changeover',
    hint: 'Three ferries that meet in pairs. Ride one, and hop up onto the next when they come together.',
    lesson: 'Still nothing hidden: all three moved along x. From here on, platforms move along the axis you cannot see.',
    start: { at: [-1.0, 0, 0] },
    goal: [22.5, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'cream' },
      { c: [22.0, 0, 0], h: [2.0, 1.5, 1.5], top: 0.8, col: 'cream' },
      { c: [5.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0, col: 'ice', move: { by: [1.7, 0, 0], period: 8, phase: Math.PI } },
      { c: [11.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0.4, col: 'rose', move: { by: [1.7, 0, 0], period: 8, phase: 0 } },
      { c: [17.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0.8, col: 'ice', move: { by: [1.7, 0, 0], period: 8, phase: Math.PI } },
    ],
    solids: [
      { t: 'c16', at: [11.0, -5.2, 0.5, 3.4], P: [1.0], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['lime', 'teal'], bob: 0.12 },
    ],
  },

  // ------------------------------------------------------------------ 11
  // The same ferry as level 9, but it runs along z. Facing x there is nothing to see;
  // turn to face z and it is an ordinary ferry. A second one then runs along x again.
  {
    id: 'hidden-ferry', zone: 1,
    name: 'The Hidden Ferry',
    hint: 'No ferry in sight, because this one runs along the hidden direction. Hold Ø to face that way, then ride it like the last ones. A second ferry carries on along x from where it drops you.',
    lesson: 'Once you faced z, a platform moving along z was an ordinary ferry. Its motion was only hidden while z was.',
    start: { at: [0, 0, 0] },
    goal: [12.5, 0, 12.0],
    pieces: [
      { c: [0, 0, 0], h: [1.5, 1.5, 2.0], top: 0, col: 'cream' },
      { c: [0, 0, 6.0], h: [1.2, 1.2, 1.2], top: 0, col: 'pink', move: { by: [0, 0, 2.7], period: 8, phase: HALF_PI } },
      { c: [0, 0, 12.0], h: [2.0, 1.5, 2.0], top: 0, col: 'cream' },                                  // 8 m away along z
      { c: [6.0, 0, 12.0], h: [1.2, 1.2, 1.2], top: 0, col: 'mint', move: { by: [2.7, 0, 0], period: 8, phase: -HALF_PI } },
      { c: [12.0, 0, 12.0], h: [2.0, 1.5, 2.0], top: 0, col: 'cream' },                               // and 8 m along x from there
    ],
    solids: [
      { t: 'glome', at: [5.5, 0.5, 5.0, 1.2], P: [1.0], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 12
  // Platforms that slide along z across the gap in front of you. You stay facing x: each is
  // on screen only while it passes through your slice. The first carries you 4.6 m along z
  // to a middle platform; the second carries you back again.
  {
    id: 'now-you-see-it', zone: 1,
    name: 'Now You See It',
    hint: 'Stay facing x. The platform ahead slides along the hidden direction, so it is only on your screen while it passes through your slice. Hop on and let it carry you; hop off when the far side appears. Then do it again.',
    lesson: 'You never turned, yet you travelled 4.6 m along z and back. The lifts carried you, and your slice came with you: that is why whole platforms vanished and appeared.',
    start: { at: [-1.0, 0, 0] },
    goal: [17.8, 0, 0],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'cream' },
      { c: [4.3, 0, 2.3], h: [1.2, 1.2, 1.4], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: -HALF_PI } },
      { c: [8.6, 0, 4.6], h: [2.0, 1.5, 1.5], top: 0, col: 'cream' },                                 // ahead, but beside your slice
      { c: [12.9, 0, 2.3], h: [1.2, 1.2, 1.4], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: HALF_PI } },
      { c: [17.2, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'cream' },                                  // back at z = 0
      // a second lift takes turns with the first in front of you, and goes the other way along z, to a ledge and nothing else
      { c: [4.3, 0, -2.3], h: [1.2, 1.2, 1.4], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: -HALF_PI } },
      { c: [8.6, 0, -4.6], h: [1.2, 1.2, 1.2], top: 0, col: 'slate' },
    ],
    solids: [
      { t: 'tiger', at: [8.6, 5.2, 2.3, 3.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    ],
  },

  // ------------------------------------------------------------------ 13
  // All three kinds of ride: a ferry along x, a lift through z that you ride without turning
  // (toward -z this time), and a ferry along z that you have to turn to face.
  {
    id: 'both-ways', zone: 1,
    name: 'Both Ways',
    hint: 'A ferry along x, then a lift through the hidden direction (it goes the other way this time), then a ferry you have to turn to face.',
    lesson: 'One platform moved you along the axis you could see, the others along the one you could not: once without turning, once after turning to face it.',
    start: { at: [-1.0, 0, 0] },
    goal: [20.6, 0, -16.6],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'stone' },
      { c: [6.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0, col: 'mint', move: { by: [2.7, 0, 0], period: 8, phase: HALF_PI } },
      { c: [12.0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'stone' },                                  // first station
      { c: [16.3, 0, -2.3], h: [1.2, 1.2, 1.2], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: HALF_PI } },
      { c: [20.6, 0, -4.6], h: [2.0, 1.5, 1.5], top: 0, col: 'stone' },                               // second station, at z = -4.6
      { c: [20.6, 0, -10.1], h: [1.2, 1.2, 1.2], top: 0, col: 'pink', move: { by: [0, 0, 2.7], period: 8, phase: 0 } },
      { c: [20.6, 0, -16.1], h: [2.0, 1.5, 2.0], top: 0, col: 'stone' },
    ],
    solids: [
      { t: 'c24', at: [9.0, 5.4, 1.0, 3.6], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
      { t: 'duo', at: [14.5, -5.6, -9.0, 0.6], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 14
  // The wall, with no ledges past its end. What passes it is a ferry running along x at
  // z = 4.2, which the starting slice never shows. Beyond it, a lift through z to the goal.
  {
    id: 'past-the-wall', zone: 1,
    name: 'Past the Wall',
    hint: 'The wall again, but this time nothing you can stand still on reaches past its end.',
    lesson: 'The ferry was running past the wall the whole time, 4 m away along z, where your first slice never showed it.',
    start: { at: [-1.5, 0, 0] },
    goal: [21.9, 0, -2.0],
    pieces: [
      { c: [0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                                 // start floor
      { c: [3.0, 0, 0], h: [0.3, 3.5, 3.0], top: 4.5, bottom: -2.0, look: 'wall', col: 'brick' }, // the wall: z from -3 to +3
      { c: [0, 0, 4.2], h: [2.7, 1.2, 0.8], top: 0.4, col: 'slate' },                             // +z ledge beside the start
      { c: [6.6, 0, 4.2], h: [1.0, 1.2, 0.8], top: 0.4, col: 'mint', move: { by: [2.8, 0, 0], period: 8, phase: -Math.PI / 4 } },  // the ferry past the wall
      { c: [12.5, 0, 4.2], h: [2.0, 1.2, 0.8], top: 0.4, col: 'slate' },                          // where it drops you
      { c: [16.8, 0, 1.1], h: [1.2, 1.2, 1.2], top: 0.4, col: 'mustard', move: { by: [0, 0, 3.1], period: 10, phase: HALF_PI } },   // lift: z from 4.2 to -2
      { c: [21.3, 0, -2.0], h: [2.0, 1.5, 1.5], top: 0.4, col: 'stone' },
    ],
    solids: [
      { t: 'c16', at: [-4.5, 4.5, -3.0, 3.6], P: [1.0], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['mustard', 'orange'], bob: 0.12 },
      { t: 'stor', at: [12.5, -5.2, -1.0, 1.4], P: [0.9, 0.33], rot: [[2, 3, 1.2], [0, 2, 0.5]], col: ['mustard', 'coral'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 15
  // Everything in one run. Wall 1 ends on the +z side and is passed on ledges; wall 2 ends
  // on the -z side and is passed on a ferry; a lift through z then carries you to a goal
  // that sits a step up.
  {
    id: 'the-gauntlet', zone: 1,
    name: 'The Gauntlet',
    hint: 'Everything so far, in one run.',
    lesson: 'That is every idea in the game so far: hidden turns, detours, walls with ends, and platforms that move along axes you can and cannot see.',
    start: { at: [-1.5, 0, 0] },
    goal: [26.5, 0, 1.0],
    pieces: [
      { c: [0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                                 // start floor
      { c: [3.0, 0, -1.5], h: [0.3, 3.5, 4.5], top: 4.5, bottom: -2.0, look: 'wall', col: 'brick' },  // wall 1: z from -6 to +3
      { c: [0, 0, 4.2], h: [2.7, 1.2, 0.8], top: 0.4, col: 'slate' },                             // +z ledges past wall 1
      { c: [4.6, 0, 4.2], h: [0.9, 1.2, 0.8], top: 0.8, col: 'stone' },
      { c: [6.0, 0, 0], h: [2.7, 2.0, 2.0], top: 0, col: 'stone' },                               // middle floor
      { c: [9.0, 0, 1.5], h: [0.3, 3.5, 4.5], top: 4.5, bottom: -2.0, look: 'wall', col: 'brick' },   // wall 2: z from -3 to +6
      { c: [6.0, 0, -4.2], h: [2.7, 1.2, 0.8], top: 0.4, col: 'slate' },                          // -z ledge beside the middle floor
      { c: [12.0, 0, -4.2], h: [1.0, 1.2, 0.8], top: 0.4, col: 'mint', move: { by: [2.2, 0, 0], period: 7, phase: 0 } },           // ferry past wall 2
      { c: [17.3, 0, -4.2], h: [2.0, 1.2, 0.8], top: 0.4, col: 'slate' },                         // where it drops you
      { c: [21.6, 0, -1.6], h: [1.2, 1.2, 1.2], top: 0.4, col: 'mustard', move: { by: [0, 0, 2.6], period: 9, phase: -HALF_PI } }, // lift: z from -4.2 to +1
      { c: [25.9, 0, 1.0], h: [2.0, 1.5, 1.5], top: 0.8, col: 'stone' },                          // goal floor, a step up
    ],
    solids: [
      { t: 'tess', at: [15.0, 5.6, 1.0, 3.8], P: [0.65, 0.65, 0.65, 0.65], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
      { t: 'glome', at: [-4.5, -5.0, -3.0, 1.2], P: [1.1], rot: [[0, 3, 0.5], [1, 2, 0.3]], col: ['violet', 'mint'], bob: 0.1 },
    ],
  },
  // ------------------------------------------------------------------ 16
  // A road that curves smoothly out of your slice and back: a quarter circle from +x round
  // to +z, a gap, and a quarter circle back to +x. Quarter-turn clicks are no use here; you
  // have to turn as you go -- and your momentum does not turn with you.
  {
    id: 'the-bend', zone: 1,
    name: 'The Bend',
    hint: 'This road curves smoothly into the hidden direction and back again. Keep it under you by feathering Ø, then J, as you walk. Your speed does not turn when you do, so ease off in the bends. There is a gap half way.',
    lesson: 'Nothing snapped to an axis there: your heading swept continuously from x to z and back, and your slice swept with it.',
    start: { at: [-2.0, 0, 0] },
    goal: [17.5, 0, 10],
    pieces: [
      { c: [-0.5, 0, 0], h: [2.5, 1.3, 1.3], top: 0, col: 'cream' },
      { c: [15.5, 0, 10], h: [3.5, 1.3, 1.3], top: 0, col: 'cream' },
    ],
    bodies: [
      // bent slabs lying flat: local x-w (the plane they bend in) is laid onto world x-z
      { shape: 'arc', at: [2, 0, 5, -0.4], P: [5, -HALF_PI, 0, 1.3, 0.4, 1.3], rot: [[2, 3, -HALF_PI]], look: 'stone', col: 'ice' },
      { shape: 'arc', at: [12, 0, 5, -0.4], P: [5, HALF_PI, Math.PI - 0.26, 1.3, 0.4, 1.3], rot: [[2, 3, -HALF_PI]], look: 'stone', col: 'mint' },
    ],
    solids: [
      { t: 'tiger', at: [7, 5.5, 5, 3.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    ],
  },

  // ------------------------------------------------------------------ 17
  // Sticky ground, and three bends, each in a different plane. A studded quarter-pipe takes
  // you from the floor onto a wall, where "up" is -x. There the road bends inside the wall,
  // from climbing (+w) to heading along z. Then it climbs again, out of that wall onto one
  // that faces the direction that was hidden when you set out: you finish with -z as your up.
  {
    id: 'up-the-wall', zone: 2,
    name: 'Up the Wall',
    hint: 'The studded road is sticky: it holds your feet and your "up" turns with it. Walk up the curve onto the wall and keep going. Up there the road bends into the hidden direction, so turn with it (J or Ø); then it climbs once more. Its edges are kerbs: you cannot step off them.',
    lesson: 'You finished standing on a wall with -z over your head: the direction that was hidden when you set out. Up was x for a while, w became just another way to walk, and none of your four directions ended where it began.',
    start: { at: [-2.0, 0, 0] },
    goal: [0.2, 0, 7.0, 6],
    goalUp: [0, 0, -1, 0],
    pieces: [
      { c: [-0.5, 0, 0], h: [2.5, 1.3, 1.3], top: 0, col: 'steel' },
    ],
    bodies: [
      // floor -> wall: bends in the x-w plane, inner face of radius 3 centred 3 m above the floor
      { shape: 'arc', at: [2, 0, 0, 3], P: [3.2, -HALF_PI, 0, 1.3, 1.3, 0.2], sticky: true },
      // on the wall x = 5: bends in the w-z plane (its local x is world w, its local w is world z)
      { shape: 'arc', at: [5.2, 0, 3, 3], P: [3, -HALF_PI, 0, 1.3, 0.2, 1.3], frame: [[0, 0, 0, 1], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]], sticky: true },
      // a short deck along z, still on that wall
      { shape: 'box', at: [5.2, 0, 4.0, 6], P: [0.2, 1.3, 1.0, 1.3], sticky: true },
      // wall -> the next wall: bends in the z-x plane (its local x is world z, its local w is world -x)
      { shape: 'arc', at: [2, 0, 5, 6], P: [3.2, -HALF_PI, 0, 1.3, 1.3, 0.2], frame: [[0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1], [-1, 0, 0, 0]], sticky: true },
      // and the last deck, whose face looks back along -z
      { shape: 'box', at: [0.5, 0, 8.2, 6], P: [1.5, 1.3, 0.2, 1.3], sticky: true },
    ],
    solids: [
      { t: 'c24', at: [-2.5, 4.5, 2.0, 4.5], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
    ],
  },

  // ------------------------------------------------------------------ 18
  // A Mobius band, with nothing else around and no gravity: only the sticky strip. It runs
  // round a loop (along the floor, up and over, back along the top, down again) and on the
  // top straight it makes a half-twist. The goal is directly beneath your feet, on the
  // other face -- which is the same face.
  {
    id: 'mobius', zone: 2,
    name: 'Möbius',
    hint: 'A Möbius band has only one side. The beacon is right under your feet, on the "other" face of the strip, and the only way there is all the way round. On the far straight the band twists: it will try to carry you off to one side, so steer to stay near its middle. The edges are kerbs; you cannot go over them.',
    lesson: 'One lap of a Möbius band brought you back to where you began, upside down, without ever crossing an edge. Half way along the twist the band was on edge and your up pointed sideways.',
    gravity: { type: 'wells' },
    start: { at: [0, 0, 0, -2.0], up: [0, 0, 0, 1] },
    goal: [0, 0, 0, -4.0],
    goalUp: [0, 0, 0, -1],
    bodies: [
      { shape: 'mobius', at: [0, 0, 0, 0], P: [3, 4, 1.5, 1.4, 0.2], sticky: true, col: 'teal' },
    ],
    solids: [
      { t: 'tess', at: [0, 6.5, 0, 0], P: [0.7, 0.7, 0.7, 0.7], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'] },
    ],
  },

  // ------------------------------------------------------------------ 19
  // Portals keep your speed and turn it with them. Fall 5 m into a portal in the floor and
  // you leave its partner in the wall going sideways just as fast. The second pair throws
  // you out along z, the direction you cannot see.
  {
    id: 'fling', zone: 2,
    name: 'Fling',
    hint: 'A portal hands you on with the speed you had, pointed out of its partner. Walk off the edge and fall into the one below: it will throw you across the gap. The second drop is off the side of the long deck, in the direction you cannot see (turn Ø to find it).',
    lesson: 'Your speed was never lost, only turned: down became +x, then down became +z. Even the walking pace you stepped off with came through, turned into a little lift.',
    start: { at: [-1.0, 0, 0] },
    goal: [26.5, 0, 27.5],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 6, thick: 0.6, col: 'steel' },                           // the high deck
      { c: [4.5, 0, 0], h: [2.4, 2.0, 2.0], top: 0, thick: 0.6, col: 'hull' },                          // floor under it, with a portal over it
      { c: [7.3, 0, 0], h: [0.3, 2.0, 2.0], top: 6.5, bottom: -0.6, look: 'wall', col: 'slate' },       // wall that carries the way out
      { c: [21.75, 0, 0], h: [8.25, 2.0, 2.0], top: 0, thick: 0.6, col: 'steel' },                      // the long deck the first fling lands on
      { c: [30.3, 0, 0], h: [0.3, 2.0, 2.0], top: 2.6, bottom: -0.6, look: 'wall', col: 'slate' },      // and a wall to catch you
      { c: [26.5, 0, 4.5], h: [2.0, 2.0, 2.4], top: -6, thick: 0.6, col: 'hull' },                      // a lower floor off its z side, with the second portal
      { c: [26.5, 0, 7.3], h: [2.0, 2.0, 0.3], top: 0.5, bottom: -6.6, look: 'wall', col: 'slate' },    // wall facing +z
      { c: [26.5, 0, 21.75], h: [2.0, 2.0, 8.25], top: -6, thick: 0.6, col: 'steel' },                  // where the second fling lands
      { c: [26.5, 0, 30.3], h: [2.0, 2.0, 0.3], top: -3.4, bottom: -6.6, look: 'wall', col: 'slate' },
    ],
    portals: [
      { a: { at: [3.7, 0, 0, 0.4], n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: [8.0, 0, 0, 4.2], n: [1, 0, 0, 0], up: [0, 0, 0, 1] }, r: 1.6 },
      { a: { at: [26.5, 0, 3.7, -5.6], n: [0, 0, 0, 1], up: [0, 0, 1, 0] }, b: { at: [26.5, 0, 8.0, -1.8], n: [0, 0, 1, 0], up: [0, 0, 0, 1] }, r: 1.6 },
    ],
    solids: [
      { t: 'c16', at: [14, 5.5, 0.5, 5.5], P: [1.0], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['mustard', 'orange'], bob: 0.12 },
    ],
  },

  // ------------------------------------------------------------------ 20
  // A machine to steer. The big ring turns steadily in the plane across its axle. The glome
  // beside you is its control panel: a unit sphere of directions, with a pink marker showing
  // where the axle points. Push the marker to tip the ring into the hidden direction, then ride.
  {
    id: 'carousel', zone: 2,
    name: 'Carousel',
    hint: 'The ring ahead turns in the x-y plane and goes nowhere useful. The sphere beside you sets its axle: stand by it, press E, and push the pink marker (K L, J Ø, I M, W S) off the z axis onto the y axis. Press E again, step onto the ring and let it carry you round through z.',
    lesson: 'The ring always turned in the plane across its axle. With the axle along z that plane was x-y, the one you could see; with the axle along y it became x-z, and riding it carried you through the hidden direction.',
    start: { at: [-2.0, -0.3, 0] },
    goal: [6.5, 0, 7.2],
    pieces: [
      { c: [-0.8, 0, 0], h: [2.2, 1.6, 1.4], top: 0, col: 'steel' },
      { c: [6.5, 0, 6.7], h: [1.5, 1.5, 1.5], top: 0, col: 'steel' },
    ],
    bodies: [
      { shape: 'glome', at: [-1.2, 1.0, 0, 0.75], P: [0.55], console: { id: 'axle', marker: [0, 0, 1, 0] } },
      { shape: 'ring', at: [6.5, 0, 0, -0.2], P: [4.5, 1.0, 1.0, 0.2], mech: { console: 'axle', spin: 0.3, slew: 0.8 }, col: ['steel', 'hull'] },
    ],
    solids: [
      { t: 'duo', at: [6.5, 0, 0, 0.9], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 21
  // Gravity that points inward. You stand on a planet 6 m across: down is toward its centre
  // wherever you are, and its surface has three directions to walk in. A moon hangs off in
  // the hidden direction, and a second moon beyond that in another; each is a jump away,
  // but only from the right spot.
  {
    id: 'small-world', zone: 2,
    name: 'Small World',
    hint: 'Down is toward the middle of this little planet, wherever you stand on it. A moon is off along z: turn to face it (Ø), walk round until it is overhead, and jump hard (hold Space). From that moon a second one is in reach, off along y. The beacon is on the far side of the second.',
    lesson: 'Your up turned all the way round, twice, and nothing told you which way was w. On a planet in 4D the ground has three directions and the sky has one.',
    gravity: { type: 'wells' },
    start: { at: [0, 0, 0, 5] },
    goal: [0, 10.5, 9.6, 0],
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [3.2], gravity: { g0: 7, soi: 8.5 }, col: ['moss', 'sky'], name: 'planet' },
      { shape: 'glome', at: [0, 0, 9.6, 0], P: [1.8], gravity: { g0: 5, soi: 5.6 }, col: ['rock', 'slate'], name: 'moon' },
      { shape: 'glome', at: [0, 7.5, 9.6, 0], P: [1.5], gravity: { g0: 5, soi: 5.0 }, col: ['coral', 'cream'], name: 'far moon' },
    ],
    solids: [
      { t: 'tsph', at: [6.5, 3.0, -4.0, 2.0], P: [1.0, 0.33], rot: [[0, 3, 0.5]], col: ['teal', 'cream'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 22
  // No gravity to stand in. You start adrift with a suit of jets: W S A D push you along
  // your forward and right, Space along your up. The landing pad is 18 m off along z and
  // faces back toward you, so to land on it your feet must point along +z: you have to
  // pitch your whole body (I). A rock blocks the straight line, and on one side of the rock
  // is a gravity well.
  {
    id: 'docking', zone: 2,
    name: 'Docking',
    hint: 'You are adrift. W A S D and Space are jets, and what you start moving keeps moving. The pad is off along z (Ø to face it), behind a rock; a gravity well waits on the rock’s y side, so go round the other side or over the top. The pad faces you: before you arrive, pitch your whole body with I until your feet point at it, and brake with Space. Come in gently or you will bounce.',
    lesson: 'With nothing to stand on, I and M turned all of you: forward into up. Up was a direction like any other, and you chose it.',
    gravity: { type: 'wells' },
    start: { at: [0, 0, 0, 0], float: true },
    goal: [0, 0, 17.4, 0],
    goalUp: [0, 0, -1, 0],
    bodies: [
      { shape: 'box', at: [0, 0, 18.3, 0], P: [1.9, 1.9, 0.3, 1.9], sticky: true, col: 'teal' },
      { shape: 'box', at: [0, 0, -1.6, 0], P: [0.5, 0.5, 0.25, 0.5], look: 'metal', col: 'hull' },      // the buoy you set out from
      { shape: 'glome', at: [0, 0.6, 7, 0], P: [2.2], look: 'planet', col: ['rock', 'slate'], name: 'rock' },
    ],
    wells: [
      { at: [0, 5.5, 7, 0], g0: 5.0, r0: 1.5, soi: 7.5, core: 0.9 },
    ],
    solids: [
      { t: 'ditor', at: [-5, -3, 12, 2], P: [0.8, 0.36, 0.15], spin: [[0, 3, 0.45], [1, 2, 0.3]], col: ['pink', 'navy'] },
    ],
  },

  // ------------------------------------------------------------------ 23
  // A Klein bottle: a tube joined to itself with a half-turn, which takes four dimensions
  // to do without passing through itself. Made into ground it is a sheet with one side.
  // Where you stand, the sheet is a flat ring (in x and z) carried round a big circle (in x
  // and y); what you see of it is two roads, an outer and an inner, running round side by
  // side. They are one piece: the ring joins them through the direction you cannot see.
  // Three walls each close one of the two roads, so you must change roads four times on the
  // way round -- and when you get back, you are on the other face.
  {
    id: 'klein', zone: 2,
    name: 'Klein Bottle',
    hint: 'This sheet has only one side: the beacon is on the other face of the ground under your feet, a whole lap away. You are on the outer of two ring roads. Each wall closes one road only. The roads join through the hidden direction: turn Ø or J a quarter and you will see the little ring that links them. Walk round it, then turn back.',
    lesson: 'You came back to where you started, on the other face, and you never crossed an edge. On the way your up swung through z and your hidden direction through w: the sheet turned over, and you with it.',
    gravity: { type: 'wells' },
    start: { at: [6.5, 0, 0, 1.5], up: [0, 0, 0, 1], F: [0, 1, 0, 0], R: [-1, 0, 0, 0] },
    goal: [6.5, 0, 0, -1.5],
    goalUp: [0, 0, 0, -1],
    bodies: [
      { shape: 'klein', at: [0, 0, 0, 0], P: [5, 1.5, 0.7, 0.2], sticky: true, col: 'violet' },
      // walls across one road each: thin along the way round, 1.3 either side of the road's
      // middle, right across the hidden direction, and standing out of both faces
      { shape: 'box', at: [0, 6.3, 0, 0], P: [0.2, 1.3, 2.5, 1.0], frame: [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0.70710678, 0.70710678], [0, 0, -0.70710678, 0.70710678]], look: 'wall', col: 'slate', name: 'wall' },       // a quarter round: outer road
      { shape: 'box', at: [-3.7, 0, 0, 0], P: [0.2, 1.3, 2.5, 1.0], frame: [[0, -1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1], [0, 0, -1, 0]], look: 'wall', col: 'slate', name: 'wall' },      // half way: inner road
      { shape: 'box', at: [0, -6.3, 0, 0], P: [0.2, 1.3, 2.5, 1.0], frame: [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -0.70710678, 0.70710678], [0, 0, -0.70710678, -0.70710678]], look: 'wall', col: 'slate', name: 'wall' },    // three quarters: outer road
    ],
    solids: [
      { t: 'glome', at: [0, 0, 0, 0], P: [1.0], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'] },
    ],
  },

  // ------------------------------------------------------------------ 24
  // Everything. A planet whose far side (along z) carries a portal; the portal opens onto a
  // station deck with a control sphere and a ring; the ring, tipped the right way, carries
  // you to a tesseract with the beacon on it.
  {
    id: 'tesseract', zone: 2,
    name: 'Tesseract',
    hint: 'Walk round the planet to the portal on its z side. Beyond it, a control sphere and a ring: the tesseract you want is off along z from the ring, so tip the ring into the x-z plane and ride it there.',
    lesson: 'A planet, a portal, a machine, and a hypercube to stand on. That is the whole game so far.',
    gravity: { type: 'wells' },
    start: { at: [0, 0, 0, 5] },
    goal: [36.5, 0, 6.7, 1],
    goalUp: [0, 0, 0, 1],
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [3.2], gravity: { g0: 7, soi: 8.0 }, col: ['moss', 'sky'], name: 'planet' },
      // the station: everything on it is sticky, because out here nothing else holds you down
      { shape: 'box', at: [28.5, 0, 0, -0.3], P: [2.9, 1.6, 1.4, 0.3], sticky: true, col: 'teal' },
      { shape: 'glome', at: [27.6, 1.0, 0, 0.75], P: [0.55], console: { id: 'axle', marker: [0, 0, 1, 0] } },
      { shape: 'ring', at: [36.5, 0, 0, -0.2], P: [4.5, 1.0, 1.0, 0.2], mech: { console: 'axle', spin: 0.3, slew: 0.8 }, sticky: true, look: 'machine', col: ['steel', 'hull'] },
      { shape: 'tess', at: [36.5, 0, 6.4, -1.2], P: [1.2, 1.2, 1.2, 1.2], sticky: true, look: 'scenery', col: ['coral', 'cream'], name: 'tesseract' },
    ],
    portals: [
      // on the planet's +z side, standing up out of the ground; its partner at the end of the station deck
      { a: { at: [0, 0, 4.3, 0], n: [-1, 0, 0, 0], up: [0, 0, 1, 0] }, b: { at: [26.2, 0, 0, 1.1], n: [1, 0, 0, 0], up: [0, 0, 0, 1] }, r: 1.0 },
    ],
    solids: [
      { t: 'c24', at: [14, 6, 3, 3], P: [0.9], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'] },
    ],
  },

  // ------------------------------------------------------------------ 25
  // Two wheels round one star. The outer ring turns in the x-y plane, the inner one in z-w:
  // two planes with no direction in common, which only four dimensions have room for. Each
  // ring is the other's axle, and every point of one is the same distance from every point
  // of the other, so nothing you do on the outer ring brings the inner one nearer. The
  // control sphere tips the inner ring: pushing its marker onto a direction makes the ring
  // give that direction up and take the one the marker left. Give up w for x (or y) and the
  // rings cross on that axis, the inner one passing 2.4 m beneath the outer one; and it
  // still has z, where the station is. Give up z instead and you can board it, but it will
  // never pass the station again.
  // Down is toward the star wherever you are, so you ride on a ring's outer face and get from
  // ring to ring by stepping off the side and falling. The star itself is the only way to lose.
  {
    id: 'two-wheels', zone: 2,
    name: 'Two Wheels',
    hint: 'Two rings turn about one star. Fall into it, or fall toward it further than from one ring to the next, and you start again. The outer ring turns in x·y, the inner one in z·w. Those planes share no direction, so every point of one ring stays the same distance from every point of the other. The sphere beside you holds the inner ring’s axle: push its marker onto a direction and the ring gives that direction up, taking the one the marker left. Make the rings share a direction without losing the one the beacon is in. Then ride, and step off the side of your ring where the other passes beneath.',
    lesson: 'In three dimensions two rings about one centre always share a line, and that is where they can touch. In four, x·y and z·w share nothing at all. You traded one of the inner ring’s directions for one of the outer ring’s, they met on that axis, and the inner ring still had z to carry you to the station.',
    gravity: { type: 'wells' },
    boom: 14,
    start: { at: [0, -11.318, -2.543, 0], up: [0, -0.9757, -0.2192, 0], F: [0, 0, 1, 0], pitch: -0.85 },
    goal: [0, 1.5, 5.7, 0],
    goalUp: [0, 0, 1, 0],
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [2.0], gravity: { g0: 12, r0: 9, soi: 22, core: 3.0, corona: 8.4, maxFall: 9.8 }, look: 'sun', name: 'star' },
      // rails: 2 m wide both ways across, ridden on the outer face
      { shape: 'ring', at: [0, 0, 0, 0], P: [10.4, 0.2, 1.2, 1.2], mech: { spin: 0.09 }, look: 'rail', col: ['steel', 'hull'], name: 'outer ring' },
      { shape: 'ring', at: [0, 0, 0, 0], P: [7.3, 0.2, 1.2, 1.2], mech: { console: 'inner', spin: 0.13, slew: 0.6, plane: [[0, 0, 1, 0], [0, 0, 0, 1]] },
        look: 'rail', col: ['teal', 'navy'], name: 'inner ring' },
      // the platform you start on, level with the outer ring and beside it along -z, and its control sphere
      { shape: 'box', at: [0, -10.147, -2.28, 0], P: [1.6, 0.2, 1.1, 1.0], frame: [[1, 0, 0, 0], [0, 0.9757, 0.2192, 0], [0, -0.2192, 0.9757, 0], [0, 0, 0, 1]], look: 'metal', col: 'hull', name: 'platform' },
      { shape: 'glome', at: [0.9, -10.942, -3.074, 0], P: [0.5], console: { id: 'inner', marker: [1, 0, 0, 0] } },
      // the station: a plate facing away from the star on its z side, under where the inner ring passes
      { shape: 'box', at: [0, 0, 4.45, 0], P: [3.2, 3.2, 0.15, 3.2], look: 'metal', col: 'hull', name: 'station' },
    ],
    solids: [
      { t: 'c16', at: [-9, 5, 8, 6], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
    ],
  },

  // ------------------------------------------------------------------ 26
  // The surface of a hypercube: eight cubic rooms, each touching six others. Everything is
  // sticky, so walking over a ridge puts you in the next room with your up turned a quarter
  // round. Most ridges are fenced. From the start room (w+) the way on is through the ridge
  // you cannot see; the last ridge is gated, and its plate is in a room off to one side.
  //   w+ -> z+ -> x- -> y- (plate) -> x- -> w-        dead ends: y+ (from w+), z- (from x-)
  {
    id: 'eight-rooms', zone: 1,
    name: 'Eight Rooms',
    hint: 'You are standing on a hypercube. Its surface is eight cubic rooms, one facing each way along each axis, and your up (the fourth number, top right, and the colour underfoot) says which room you are in. Each room touches six others; most of the ways through are fenced. The beacon is in the room opposite this one.',
    lesson: 'Eight cubes, each joined to six neighbours and facing away from the one it never touches. You started on w+ and finished on w-: the only room you could not walk straight into.',
    gravity: { type: 'wells' },
    start: { at: [0, 0, 0, 5], up: [0, 0, 0, 1] },
    goal: [0, 0, 0, -5],
    goalUp: [0, 0, 0, -1],
    bodies: [
      { shape: 'rtess', at: [0, 0, 0, 0], P: [3, 3, 3, 3, 0.8], sticky: true, name: 'hypercube' },
    ].concat(rooms(3, 0.8, ['w+ z+', 'z+ x-', 'x- y-', 'x- w-', 'w+ y+', 'x- z-'], [{ ridge: 'x- w-', when: 'a', col: 'pink' }])),
    plates: [{ id: 'a', at: [0, -3, 0, 0], up: [0, -1, 0, 0], latch: true, sticky: true, col: 'pink' }],
    solids: [
      { t: 'c16', at: [9, 6, -5, 4], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
    ],
  },

  // ------------------------------------------------------------------ 27
  // A portal you aim. The drop from the deck gives you about 14 m/s; the far portal throws
  // you out with that speed along whatever direction its control sphere's marker points,
  // any direction in four dimensions. The landing is 15 m away, half along x and half
  // along z, so the throw has to lean both ways at once, and upward.
  {
    id: 'aim', zone: 1,
    name: 'Aim',
    hint: 'Step off the deck and the portal below hands you, at the speed you fall in with, to the ring out ahead. That ring faces wherever its sphere’s marker points, and the numbers top right are the marker while you hold it. The landing is not along any one axis; the globe shows the way to the beacon. You will fall as you fly, so aim above it.',
    lesson: 'A direction in four dimensions is four numbers. Yours needed some x, as much z, and more w than either: forward, sideways through the hidden direction, and up, all at once.',
    start: { at: [-1.0, 0, 0] },
    goal: [19.8, 0, 10.8],
    pieces: [
      { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 8, thick: 0.6, col: 'steel' },                 // the high deck
      { c: [4.6, 0, 0], h: [2.4, 2.0, 2.0], top: 0, thick: 0.6, col: 'hull' },                // the floor under it, with the way in
      { c: [19.8, 0, 10.8], h: [2.6, 2.6, 2.6], top: 3.0, thick: 0.6, col: 'steel' },         // the landing
    ],
    bodies: [
      { shape: 'glome', at: [-0.2, 1.0, 0, 8.75], P: [0.55], console: { id: 'aim', marker: [1, 0, 0, 0] } },
    ],
    portals: [
      { a: { at: [4.3, 0, 0, 0.4], n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: [9.0, 0, 0, 4.0], n: [1, 0, 0, 0], up: [0, 0, 0, 1], aim: 'aim' }, r: 1.6 },
    ],
    solids: [
      { t: 'c24', at: [12, 6, 3, 9], P: [0.9], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 28
  // Handedness. The key is an L with its thumb on your right; the first lock wants the same
  // key with the thumb on the left. In three dimensions those are different objects. In four
  // they are one: half a turn left (K K) and then half a turn through the hidden axis (Ø Ø)
  // leaves you facing the way you started with left and right exchanged, and whatever you
  // are carrying with you. The second lock, round a hidden corner, wants it back.
  {
    id: 'left-hand', zone: 1,
    name: 'Left Hand',
    hint: 'Pick the key up (E) and set it on the lock: the pale shape beside each lock shows which way round it must lie. The first lock wants the thumb on the other side. Turning round does not do that, on a table. You have more ways to turn round than a table does.',
    lesson: 'A left hand and a right hand are the same shape, turned over through a direction a 3D world has not got. Half a turn in one plane, then half a turn in a plane through the hidden axis, and you face the same way with your sides exchanged.',
    start: { at: [-1.0, 0, 0] },
    goal: [9.5, 0, 11.4],
    pieces: [
      { c: [2.35, 0, 0], h: [4.35, 2.2, 1.5], top: 0, col: 'cream' },
      { c: [7.0, 0, 0], h: [0.3, 2.2, 1.5], top: 2.6, bottom: -0.6, col: 'pink', gate: { when: 'a', by: [0, 0, 0, -2.6] } },
      { c: [9.5, 0, 3.5], h: [2.2, 2.2, 5.0], top: 0, col: 'cream' },
      { c: [9.5, 0, 8.8], h: [2.2, 2.2, 0.3], top: 2.6, bottom: -0.6, col: 'mint', gate: { when: 'b', by: [0, 0, 0, -2.6] } },
      { c: [9.5, 0, 11.1], h: [2.2, 2.2, 2.0], top: 0, col: 'cream' },
    ],
    bodies: [
      { shape: 'key', at: [5.3, 1.45, 0, 0.12], P: [0.3, 0.3, 0.3, 0.12], frame: [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]], col: 'pink', look: 'block', name: 'pattern' },
      { shape: 'key', at: [9.5, 1.45, 7.0, 0.12], P: [0.3, 0.3, 0.3, 0.12], frame: [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1]], col: 'mint', look: 'block', name: 'pattern' },
    ],
    plates: [
      { id: 'a', at: [5.3, 0, 0, 0], r: 0.7, latch: true, col: 'pink', fit: { F: [1, 0, 0, 0], R: [0, -1, 0, 0] } },
      { id: 'b', at: [9.5, 0, 7.0, 0], r: 0.7, latch: true, col: 'mint', fit: { F: [0, 0, 1, 0], R: [0, 1, 0, 0] } },
    ],
    blocks: [{ at: [1.4, 0, 0, 0.3], size: 0.3, key: true, col: 'mustard' }],
    solids: [
      { t: 'duo', at: [3, -6, 5, 3], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  },

  // ------------------------------------------------------------------ 29
  // Four rings round a star, one inside the next. Each turns in a plane of two axes; two of
  // them come within a step of each other only where their planes share an axis. Three
  // spheres steer them, each one two rings at once: pushing a marker from one axis to another
  // exchanges those two axes in both rings it holds. So fixing one pair unfixes its neighbour.
  // The pad hangs over the y axis, the station sits on z, and the way down is
  //   pad -(y)- ring 1 - ring 2 - ring 3 - ring 4 -(z)- station.
  // Two rings in the same plane are no use to each other: one lies straight under the other,
  // a ring's width out of reach. So each ring must share exactly one axis with the next.
  // Start: 1 z·w, 2 x·y, 3 x·z, 4 y·w, markers all on x. Shortest solution is five pushes
  // (found by search over all 82,944 states; no start is further from a solution):
  //   first x>y, first y>z, second x>y, third x>z, third z>y  ->  y·w, y·z, x·z, z·w
  // and the first of those moves no ring at all: it only puts the marker where it is needed.
  {
    id: 'perihelion', zone: 2,
    name: 'Perihelion',
    hint: 'The station is the plate closest to the star, on the z axis. Four rings lead down to it, and the list top right gives the plane each one turns in. Two rings pass within a step of each other only on an axis that both planes have, and only if they have just the one in common: two rings in the same plane never meet. You are hanging over the y axis. Each sphere holds two rings: moving its marker from one axis to another exchanges those two axes in both. A drop from one ring to the next is survivable. Fall further than that toward the star and you burn.',
    lesson: 'A plane is two axes out of four. Two planes with an axis in common meet along it; two with none in common, like x·y and z·w, meet only at the star. You built a chain where every link shared exactly one axis with the next.',
    gravity: { type: 'wells' }, boom: 18,
    start: { at: [0, -15.8, 0, 0], up: [0, -1, 0, 0], F: [0, 0, 1, 0], pitch: -0.85 },
    goal: [0, 1.5, 4.6, 0], goalUp: [0, 0, 1, 0],
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [2.0], gravity: { g0: 12, r0: 16, soi: 28, core: 3.0, corona: 9.0, maxFall: 9.8 }, look: 'sun', name: 'star' },
      { shape: 'ring', at: [0, 0, 0, 0], P: [12.8, 0.2, 1.3, 1.3], mech: { link: true, console: ['p'], spin: 0.055, slew: 0.6, plane: [[0, 0, 1, 0], [0, 0, 0, 1]] }, look: 'rail', col: ['steel', 'hull'], name: 'ring 1' },
      { shape: 'ring', at: [0, 0, 0, 0], P: [10.4, 0.2, 1.3, 1.3], mech: { link: true, console: ['p', 'q'], spin: -0.07, slew: 0.6, plane: [[1, 0, 0, 0], [0, 1, 0, 0]] }, look: 'rail', col: ['teal', 'navy'], name: 'ring 2' },
      { shape: 'ring', at: [0, 0, 0, 0], P: [8.0, 0.2, 1.3, 1.3], mech: { link: true, console: ['q', 'r'], spin: 0.09, slew: 0.6, plane: [[1, 0, 0, 0], [0, 0, 1, 0]] }, look: 'rail', col: ['mustard', 'hull'], name: 'ring 3' },
      { shape: 'ring', at: [0, 0, 0, 0], P: [5.6, 0.2, 1.3, 1.3], mech: { link: true, console: ['r'], spin: -0.125, slew: 0.6, plane: [[0, 1, 0, 0], [0, 0, 0, 1]] }, look: 'rail', col: ['coral', 'hull'], name: 'ring 4' },
      { shape: 'box', at: [0, -15.6, 0, 0], P: [2.2, 0.2, 2.2, 2.2], look: 'metal', col: 'hull', name: 'pad' },
      { shape: 'glome', at: [-1.4, -16.3, 1.3, 0], P: [0.45], console: { id: 'p', marker: [1, 0, 0, 0], snap: true }, name: 'first sphere' },
      { shape: 'glome', at: [0, -16.3, 1.3, 0], P: [0.45], console: { id: 'q', marker: [1, 0, 0, 0], snap: true }, name: 'second sphere' },
      { shape: 'glome', at: [1.4, -16.3, 1.3, 0], P: [0.45], console: { id: 'r', marker: [1, 0, 0, 0], snap: true }, name: 'third sphere' },
      { shape: 'box', at: [0, 0, 3.35, 0], P: [3.2, 3.2, 0.15, 3.2], look: 'metal', col: 'hull', name: 'station' },
    ],
    solids: [
      { t: 'c16', at: [-12, 9, 12, 9], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
    ],
  },

  // ------------------------------------------------------------------ 30
  // The inside of a hypercube: seven of its eight walls (the +y one is a window). Any wall
  // can be the floor. A sphere's marker points down; move it and you fall, straight, to the
  // wall it points at. Falling to the opposite wall keeps your place on it. Falling to a
  // neighbouring wall slides you along the old floor to the edge the two share.
  //   The beacon is in a pen on the w+ wall, above floor point (4, 0, -3). The only way in is
  //   to stand under it and fall up, and that spot is beyond a fence across the floor:
  //   sphere 1: down to +x (you land on the fence's side; step off it), walk to the middle
  //   of that wall; sphere there: down to -w again, which drops you beyond the fence; find
  //   the sphere at z = -3; down to +w.
  {
    id: 'which-way-is-down', zone: 2,
    name: 'Which Way Is Down',
    hint: 'You are inside a hypercube: seven walls and a window. Any wall can be the floor. A sphere’s marker points down: move it to another axis and that is the way you fall, in a straight line. The beacon is on the wall over your head, fenced in on every side you could walk up to.',
    lesson: 'Falling to the wall opposite kept your place: that is how you got inside a pen with no gate. Falling to a wall next door slid you along the old floor to the corner, which is how you got past a fence that crossed the whole floor.',
    gravity: { type: 'dir', down: [0, 0, 0, -1], g: 12.5 }, theme: undefined,
    start: { at: [-4, 0, 0, -6], up: [0, 0, 0, 1] },
    goal: [4, 0, -3, 6], goalUp: [0, 0, 0, -1],
    bodies: [
      { shape: 'box', at: [0, 0, 0, -6.25], P: [6.5, 6.5, 6.5, 0.25], look: 'stone', col: 'mustard', name: 'wall w-' },
      { shape: 'box', at: [0, 0, 0, 6.25], P: [6.5, 6.5, 6.5, 0.25], look: 'stone', col: 'cream', name: 'wall w+' },
      { shape: 'box', at: [6.25, 0, 0, 0], P: [0.25, 6.5, 6.5, 6.5], look: 'stone', col: 'coral', name: 'wall x+' },
      { shape: 'box', at: [-6.25, 0, 0, 0], P: [0.25, 6.5, 6.5, 6.5], look: 'stone', col: 'brick', name: 'wall x-' },
      { shape: 'box', at: [0, -6.25, 0, 0], P: [6.5, 0.25, 6.5, 6.5], look: 'stone', col: 'mint', name: 'wall y-' },
      { shape: 'box', at: [0, 0, 6.25, 0], P: [6.5, 6.5, 0.25, 6.5], look: 'stone', col: 'sky', name: 'wall z+' },
      { shape: 'box', at: [0, 0, -6.25, 0], P: [6.5, 6.5, 0.25, 6.5], look: 'stone', col: 'navy', name: 'wall z-' },
      // a fence right across the floor
      { shape: 'box', at: [0, 0, 0, -5.0], P: [0.15, 6.0, 6.0, 1.0], look: 'wall', col: 'slate', name: 'fence' },
      // the pen on the far wall: closed on all six of its sides
      { shape: 'box', at: [2.2, 0, -3, 5.2], P: [0.12, 1.8, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
      { shape: 'box', at: [5.8, 0, -3, 5.2], P: [0.12, 1.8, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
      { shape: 'box', at: [4, 1.8, -3, 5.2], P: [1.8, 0.12, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
      { shape: 'box', at: [4, -1.8, -3, 5.2], P: [1.8, 0.12, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
      { shape: 'box', at: [4, 0, -1.2, 5.2], P: [1.8, 1.8, 0.12, 0.8], look: 'wall', col: 'slate', name: 'pen' },
      { shape: 'box', at: [4, 0, -4.8, 5.2], P: [1.8, 1.8, 0.12, 0.8], look: 'wall', col: 'slate', name: 'pen' },
      // spheres: one by the start, one under the pen, one in the middle of every other wall
      { shape: 'glome', at: [-4, 1.1, 0, -5.45], P: [0.5], console: { id: 'g1', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [4, 0.9, -3, -5.45], P: [0.5], console: { id: 'g2', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [5.45, 0, 0, 0], P: [0.5], console: { id: 'g3', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [-5.45, 0, 0, 0], P: [0.5], console: { id: 'g4', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [0, -5.45, 0, 0], P: [0.5], console: { id: 'g5', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [0, 0, 5.45, 0], P: [0.5], console: { id: 'g6', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [0, 0, -5.45, 0], P: [0.5], console: { id: 'g7', marker: [0, 0, 0, -1], snap: true, gravity: true } },
      { shape: 'glome', at: [0, 0, 0, 5.45], P: [0.5], console: { id: 'g8', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    ],
  },

  // ------------------------------------------------------------------ 31
  // The floor is the graph of the square root: over each point of a ring in the x-y plane
  // there are two floors, at z + iw = +sqrt(x + iy) and at minus that. Walk once round the
  // pole and you arrive on the other one; twice, and you are back. Seen from the start, the
  // first lap climbs over the top and the second passes underneath it.
  //   At the front the two floors are at the same height, side by side along z, with a gap
  //   that narrows toward the pole. That is the only way from one to the other once the
  //   block is on the plate: the plate opens the gate below and shuts the one up here.
  {
    id: 'branch-point', zone: 1,
    name: 'Branch Point',
    hint: 'One ramp, twice round the pole: the first lap climbs over the top, the second runs underneath, and then you are back where you began. The beacon is at the lowest point, between a wall and a gate. The plate holds that gate open only while something is on it, and it shuts the pink gate up here for as long.',
    lesson: 'Over every point of the ring there are two floors, a square root and minus it. Where you started they are at the same height, side by side along z, and close together near the pole, where the two roots meet. You stepped from one lap straight onto the other.',
    start: { at: [6.69, 2.07, 2.62, 0.7], F: [0, 1, 0, 0] },
    goal: [-7, 0, 0, -2.45],
    bodies: [
      { shape: 'branch', at: [0, 0, 0, 0], P: [4, 10, 1.3, 0.2, 2.0, 1.0], look: 'stone', col: 'cream', name: 'ramp' },
      { shape: 'box', at: [0, 0, 0, 0], P: [0.5, 0.5, 0.5, 4.5], look: 'wall', col: 'slate', name: 'pole' },
      // on the first lap, three quarters of the way round: open until the plate goes down
      { shape: 'box', at: [0, -7, -1.83, 2.8], P: [0.15, 3.1, 1.8, 1.8], col: 'pink', gate: { when: 'a', not: true, by: [0, 0, 0, -4.2] }, name: 'gate' },
      // on the second lap, a quarter of the way round, under the plate: open while it is down
      { shape: 'box', at: [0, 7, -1.83, -0.6], P: [0.15, 3.1, 1.8, 1.8], col: 'mint', gate: { when: 'a', by: [0, 0, 0, -4.2] }, name: 'gate' },
      // and a wall three quarters of the way round the second lap
      { shape: 'box', at: [0, -7, 1.83, -0.6], P: [0.15, 3.1, 1.8, 1.8], look: 'wall', col: 'brick', name: 'wall' },
    ],
    plates: [{ id: 'a', at: [0, 7, 1.87, 2.07], r: 0.7, col: 'mint' }],
    blocks: [{ at: [-7, 0, 0, 3.22], col: 'mustard' }],
    solids: [
      { t: 'tiger', at: [0, 0, 0, 8.5], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    ],
  },
];

/* The surface of a hypercube is eight cubic rooms. Rooms are named by the axis they face:
   'x+', 'w-' and so on; each touches the six that are not its opposite, along a square
   ridge. rooms() fences off every ridge except the ones listed as open ('x+ w-' ...), and
   hangs a gate on the ones listed as gated. */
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
    if (openSet.has(k)) continue;
    // a square bar lying along the ridge: to either room it is an upright wall
    const at = [0, 0, 0, 0], P = [H - 0.35, H - 0.35, H - 0.35, H - 0.35], out = [0, 0, 0, 0];
    at[i] = si * (H + 0.6); at[j] = sj * (H + 0.6); P[i] = 1.0; P[j] = 1.0; out[i] = si; out[j] = sj;
    const body = { shape: 'box', at, P, look: 'wall', col: 'slate', name: 'fence' };
    const g = gates[k];
    if (g) Object.assign(body, { look: undefined, col: g.col, name: 'gate', gate: { when: g.when, by: out.map((v) => -v * 2.0) } });
    bodies.push(body);
  }
  return bodies;
}

/* The early game was first written as fifteen short levels, one idea each. Several of them
   are now played back to back as one: join(A, B) lays B out beyond A's goal platform (which
   becomes a landing half way) and keeps A's start and B's goal. */
function join(A, B, meta) {
  const top = (d) => d.top || 0;
  const under = (L, pt) => L.pieces.filter((d) => !d.move && Math.abs(pt[0] - d.c[0]) <= d.h[0] && Math.abs(pt[1] - d.c[1]) <= d.h[1] && Math.abs(pt[2] - d.c[2]) <= d.h[2])
    .sort((a, b) => top(b) - top(a))[0];
  const ga = under(A, A.goal), sb = under(B, B.start.at), gap = meta.gap || 0;
  const off = [ga.c[0] + ga.h[0] + gap + sb.h[0] - sb.c[0], ga.c[1] - sb.c[1], ga.c[2] - sb.c[2], top(ga) - top(sb)];
  const pieces = A.pieces.slice();
  if (gap) pieces.push({ c: [ga.c[0] + ga.h[0] + gap / 2, ga.c[1], ga.c[2]], h: [gap / 2, Math.min(ga.h[1], sb.h[1], 1.0), Math.min(ga.h[2], sb.h[2], 1.0)], top: top(ga), thick: 0.6, col: 'cream' });
  for (const d of B.pieces) {
    const e = Object.assign({}, d, { c: [d.c[0] + off[0], d.c[1] + off[1], d.c[2] + off[2]], top: top(d) + off[3] });
    if (d.bottom !== undefined) e.bottom = d.bottom + off[3];
    pieces.push(e);
  }
  const solids = (A.solids || []).concat((B.solids || []).map((d) => Object.assign({}, d, { at: d.at.map((v, k) => v + off[k]) })));
  const out = Object.assign({}, A, { goal: [B.goal[0] + off[0], B.goal[1] + off[1], B.goal[2] + off[2]], pieces, solids, joined: off, parts: [A.id, B.id, A.goal, B.start.at] }, meta);
  delete out.gap;
  return out;
}

const LEVELS = (function () {
  const P = {};
  for (const L of PARTS) P[L.id] = L;
  const at = (id, zone) => Object.assign({}, P[id], { zone });
  return [
    // ---- the meadow: the hidden direction, and things that move along it
    at('dune-hop', 0),
    join(P['around-the-corner'], P['hidden-turn'], { zone: 0,
      hint: 'The walkway seems to stop. It does not: it goes on in the one ground direction your screen is not showing. J and Ø swing your view round into that direction, a quarter turn at a click. Beyond the first walkway there are gaps to jump as well.',
      lesson: 'The platforms you could not see were never far away. Your screen shows a flat cut through the ground, and they were not in that cut until you turned it.' }),
    at('there-and-back', 0),
    join(P['long-way-round'], P['stepping-stones'], { zone: 0,
      hint: 'Far too wide to jump, in this slice. A gap has a size along the hidden direction too, and there is floor beside each of these. Not always on the same side.',
      lesson: 'Each gap was only a few metres long along z. Three quarter-turns make a detour: sideways through z, across, and back.' }),
    join(P['the-wall'], P['two-walls'], { zone: 0, gap: 3, id: 'the-wall', name: 'Three Walls',
      hint: 'A wall with no way over and no way round, in three dimensions. Then two more, which do not end on the same side. The beacon is in a vault with no door.',
      lesson: 'A wall that looks endless in your slice can stop a few metres away along z. The vault was shut on every side a 3D world has, and wide open on one it has not.' }),
    at('the-bend', 0),
    join(P['the-ferry'], P['hidden-ferry'], { zone: 0,
      hint: 'The striped platforms are ferries. The first two run along x, where you can watch the whole trip. After that there seems to be no ferry at all.',
      lesson: 'A ferry carries you, and a jump from it keeps its speed. The third one ran along z: once you faced that way it was a ferry like the others.' }),
    join(P['now-you-see-it'], P['both-ways'], { zone: 0,
      hint: 'The platform ahead slides along the hidden direction, so it is on your screen only while it passes through your slice. Two of them take turns there, and they do not go to the same place. Later ones have to be faced.',
      lesson: 'You travelled along z without turning: the lifts carried you, and your slice came with you. That is why whole platforms vanished and appeared.' }),
    at('past-the-wall', 0),
    // ---- the sky: tools
    at('fling', 1), at('aim', 1), at('carousel', 1), at('up-the-wall', 1), at('mobius', 1), at('left-hand', 1), at('branch-point', 1), at('eight-rooms', 1),
    // ---- space
    at('small-world', 2), at('docking', 2), at('klein', 2), at('tesseract', 2), at('which-way-is-down', 2), at('two-wheels', 2), at('perihelion', 2),
  ];
})();
