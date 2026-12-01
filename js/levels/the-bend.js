'use strict';
// A road that curves smoothly out of your slice and back: a quarter circle from +x round
// to +z, a gap, and a quarter circle back to +x. Quarter-turn clicks are no use here; you
// have to turn as you go -- and your momentum does not turn with you.
level({
  id: 'the-bend', zone: 0,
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
});
