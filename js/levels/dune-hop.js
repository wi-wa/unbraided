'use strict';
// Plain 3D platforming: everything is thick along z, so the starting slice shows it all.
// Gap, step, right turn, two more hops, left turn, a last gap down onto a second island.
level({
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
});
