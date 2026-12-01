'use strict';
// Two of the first short levels, played end to end (the-ferry, then hidden-ferry).
level({
  id: 'the-ferry', zone: 0,
  name: 'The Ferry',
  hint: 'The striped platforms are ferries. The first two run along x, where you can watch the whole trip. After that there seems to be no ferry at all.',
  lesson: 'A ferry carries you, and a jump from it keeps its speed. The third one ran along z: once you faced that way it was a ferry like the others.',
  start: { at: [-1, 0, 0] },
  goal: [43.7, 0, 12],
  pieces: [
    { c: [0, 0, 0], h: [2, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [6, 0, 0], h: [1.2, 1.2, 1.2], top: 0, col: 'mint', move: { by: [2.7, 0, 0], period: 8, phase: 1.5708 } },
    { c: [12, 0, 0], h: [2, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [16.5, 0, 0], h: [1.2, 1.2, 1.2], top: 0.5, col: 'rose' },
    { c: [21.7, 0, 0], h: [1.2, 1.2, 1.2], top: 0.5, col: 'mint', move: { by: [2.7, 0, 0], period: 7, phase: 0 } },
    { c: [27.7, 0, 0], h: [2, 1.5, 1.5], top: 0.5, col: 'cream' },
    { c: [31.2, 0, 0], h: [1.5, 1.5, 2], top: 0.5, col: 'cream' },
    { c: [31.2, 0, 6], h: [1.2, 1.2, 1.2], top: 0.5, col: 'pink', move: { by: [0, 0, 2.7], period: 8, phase: 1.5708 } },
    { c: [31.2, 0, 12], h: [2, 1.5, 2], top: 0.5, col: 'cream' },
    { c: [37.2, 0, 12], h: [1.2, 1.2, 1.2], top: 0.5, col: 'mint', move: { by: [2.7, 0, 0], period: 8, phase: -1.5708 } },
    { c: [43.2, 0, 12], h: [2, 1.5, 2], top: 0.5, col: 'cream' },
  ],
  solids: [
    { t: 'tess', at: [6, 5, 0.3, 3.4], P: [0.6, 0.6, 0.6, 0.6], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
    { t: 'cone', at: [21.5, -5, 0.4, 0.2], P: [0.8, 2.2], col: ['lime', 'cream'], bob: 0.1 },
    { t: 'glome', at: [36.7, 0.5, 5, 1.7], P: [1], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
  ],
});
