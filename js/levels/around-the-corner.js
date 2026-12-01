'use strict';
// Two of the first short levels, played end to end (around-the-corner, then hidden-turn).
level({
  id: 'around-the-corner', zone: 0,
  name: 'Around the Corner',
  hint: 'The walkway seems to stop. It does not: it goes on in the one ground direction your screen is not showing. J and Ø swing your view round into that direction, a quarter turn at a click. Beyond the first walkway there are gaps to jump as well.',
  lesson: 'The platforms you could not see were never far away. Your screen shows a flat cut through the ground, and they were not in that cut until you turned it.',
  start: { at: [0, 0, 0] },
  goal: [21.1, 7.2, 9.9],
  pieces: [
    { c: [2.5, 0, 0], h: [3.5, 1.2, 1.2], top: 0, col: 'cream' },
    { c: [5, 0, 4.4], h: [1, 1.2, 3.2], top: 0, col: 'mint' },
    { c: [8.5, 0, 6.6], h: [2.5, 1.2, 1], top: 0, col: 'cream' },
    { c: [13, 0, 6.6], h: [2, 1.5, 1.5], top: 0, col: 'mint' },
    { c: [17.5, 0, 6.6], h: [1.2, 1.2, 1.2], top: 0.3, col: 'ice' },
    { c: [17.5, 0, 10.3], h: [1.2, 1.2, 1.2], top: 0.6, col: 'mint' },
    { c: [17.5, 0, 13.5], h: [1.2, 1.2, 1.2], top: 1, col: 'ice' },
    { c: [17.5, 3.6, 13.5], h: [1.2, 1.2, 1.2], top: 1, col: 'mint' },
    { c: [17.5, 7.2, 13.5], h: [1.2, 1.2, 1.2], top: 1.3, col: 'ice' },
    { c: [17.5, 7.2, 9.9], h: [1.2, 1.2, 1.2], top: 1.3, col: 'mint' },
    { c: [21.1, 7.2, 9.9], h: [1.2, 1.2, 1.2], top: 1, col: 'ice' },
  ],
  solids: [
    { t: 'glome', at: [0.5, 4.6, 4, 1.4], P: [1], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
    { t: 'tess', at: [10.5, -4, 2, 3.2], P: [0.6, 0.6, 0.6, 0.6], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
    { t: 'c16', at: [12.5, 4, 10.1, 3.8], P: [1], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['lime', 'teal'], bob: 0.12 },
    { t: 'tsph', at: [22.5, -3.2, 9.6, 1.5], P: [1, 0.33], rot: [[0, 3, 0.5]], col: ['teal', 'cream'], bob: 0.1 },
  ],
});
