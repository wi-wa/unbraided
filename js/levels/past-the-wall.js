'use strict';
// The wall, with no ledges past its end. What passes it is a ferry running along x at
// z = 4.2, which the starting slice never shows. Beyond it, a lift through z to the goal.
level({
  id: 'past-the-wall', zone: 0,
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
});
