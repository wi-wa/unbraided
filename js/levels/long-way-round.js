'use strict';
// Two of the first short levels, played end to end (long-way-round, then stepping-stones).
level({
  id: 'long-way-round', zone: 0,
  name: 'The Long Way Round',
  hint: 'Far too wide to jump, in this slice. A gap has a size along the hidden direction too, and there is floor beside each of these. Not always on the same side.',
  lesson: 'Each gap was only a few metres long along z. Three quarter-turns make a detour: sideways through z, across, and back.',
  start: { at: [-0.4, 0, 0] },
  goal: [30.8, 0, 0],
  pieces: [
    { c: [0, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [7.5, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [15, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [3.75, 0, -3], h: [5.25, 1.2, 1.5], top: 0, col: 'pink' },
    { c: [11.25, 0, 3], h: [5.25, 1.2, 1.5], top: 0, col: 'mint' },
    { c: [18, 0, 0], h: [1.5, 1.5, 1.5], top: 0, col: 'cream' },
    { c: [24.6, 0, 0], h: [0.9, 1.2, 1.2], top: 0.6, col: 'cream' },
    { c: [30.8, 0, 0], h: [0.9, 1.2, 1.2], top: 0.9, col: 'cream' },
    { c: [18, 0, 3.4], h: [1.5, 0.8, 0.7], top: 0.3, col: 'pink' },
    { c: [21.6, 0, 3.4], h: [0.9, 0.8, 0.7], top: 0.6, col: 'rose' },
    { c: [24.6, 0, 3.4], h: [0.9, 0.8, 0.7], top: 0.9, col: 'pink' },
    { c: [24.6, 0, -3.2], h: [0.9, 0.8, 0.7], top: 0.9, col: 'ice' },
    { c: [27.7, 0, -3.2], h: [0.9, 0.8, 0.7], top: 1.2, col: 'mint' },
    { c: [30.8, 0, -3.2], h: [0.9, 0.8, 0.7], top: 1.2, col: 'ice' },
  ],
  solids: [
    { t: 'tiger', at: [3.75, 5, 1.5, 3.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    { t: 'duo', at: [11.25, -5, -0.5, 0.2], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    { t: 'tiger', at: [21.3, 4.6, 0.6, 3.8], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    { t: 'c5', at: [28, -4.8, 1.5, 0.5], P: [0.5], rot: [[0, 1, 0.3]], col: ['pink', 'violet'], bob: 0.1 },
  ],
});
