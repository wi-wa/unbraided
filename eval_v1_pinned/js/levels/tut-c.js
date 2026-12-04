'use strict';
{
  level({ id: 'tut-c', tutorial: 'c', name: 'Round the wall', zone: 0, twist: false,
    hint: 'The wall ends somewhere along the hidden direction. Turn into it with [J] or [Ø], go round, and come back.', start: { at: [0, 0, 0] }, goal: [11, 0, 0],
    pieces: [
      { c: [5.5, 0, 1.9], h: [6.7, 1.35, 2.9], top: 0, look: 'stone', col: 'cream' },
      { c: [5.5, 0, 0.4], h: [0.3, 5.5, 1.9], top: 4.2, bottom: -0.3, look: 'wall', col: 'brick' },
    ],
  });
}
