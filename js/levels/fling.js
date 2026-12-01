'use strict';
// Portals keep your speed and turn it with them. Fall 5 m into a portal in the floor and
// you leave its partner in the wall going sideways just as fast. The second pair throws
// you out along z, the direction you cannot see.
level({
  id: 'fling', zone: 1,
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
});
