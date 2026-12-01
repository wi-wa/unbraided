'use strict';
// Two of the first short levels, played end to end (now-you-see-it, then both-ways).
level({
  id: 'now-you-see-it', zone: 0,
  name: 'Now You See It',
  hint: 'The platform ahead slides along the hidden direction, so it is on your screen only while it passes through your slice. Two of them take turns there, and they do not go to the same place. Later ones have to be faced.',
  lesson: 'You travelled along z without turning: the lifts carried you, and your slice came with you. That is why whole platforms vanished and appeared.',
  start: { at: [-1, 0, 0] },
  goal: [41.8, 0, -16.6],
  pieces: [
    { c: [0, 0, 0], h: [2, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [4.3, 0, 2.3], h: [1.2, 1.2, 1.4], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: -1.5708 } },
    { c: [8.6, 0, 4.6], h: [2, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [12.9, 0, 2.3], h: [1.2, 1.2, 1.4], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: 1.5708 } },
    { c: [17.2, 0, 0], h: [2, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [4.3, 0, -2.3], h: [1.2, 1.2, 1.4], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: -1.5708 } },
    { c: [8.6, 0, -4.6], h: [1.2, 1.2, 1.2], top: 0, col: 'slate' },
    { c: [21.2, 0, 0], h: [2, 1.5, 1.5], top: 0, col: 'stone' },
    { c: [27.2, 0, 0], h: [1.2, 1.2, 1.2], top: 0, col: 'mint', move: { by: [2.7, 0, 0], period: 8, phase: 1.5708 } },
    { c: [33.2, 0, 0], h: [2, 1.5, 1.5], top: 0, col: 'stone' },
    { c: [37.5, 0, -2.3], h: [1.2, 1.2, 1.2], top: 0, col: 'mustard', move: { by: [0, 0, 2.3], period: 10, phase: 1.5708 } },
    { c: [41.8, 0, -4.6], h: [2, 1.5, 1.5], top: 0, col: 'stone' },
    { c: [41.8, 0, -10.1], h: [1.2, 1.2, 1.2], top: 0, col: 'pink', move: { by: [0, 0, 2.7], period: 8, phase: 0 } },
    { c: [41.8, 0, -16.1], h: [2, 1.5, 2], top: 0, col: 'stone' },
  ],
  solids: [
    { t: 'tiger', at: [8.6, 5.2, 2.3, 3.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    { t: 'c24', at: [30.2, 5.4, 1, 3.6], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
    { t: 'duo', at: [35.7, -5.6, -9, 0.6], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
  ],
});
