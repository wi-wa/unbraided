'use strict';
{
  level({ id: 'tut-b', tutorial: 'b', name: 'Block and door', zone: 0, twist: false,
    hint: 'Pick up the block with [E]. Set it on the pad with [E] to open the door.', start: { at: [0, 0, 0] }, goal: [12, 0, 0],
    pieces: [
      { c: [6, 0, 0], h: [7.5, 1.8, 1.2], top: 0, look: 'stone', col: 'cream' },
      ...[-1, 1].map(s => ({ c: [7, s * 1.6, 0], h: [0.3, 0.7, 2.2], top: 3.4, bottom: -0.2, look: 'wall' })),
      { c: [7, 0, 0], h: [0.3, 0.9, 2.2], top: 3.4, bottom: 0, col: 'mint',
        gate: { when: 'pad', by: [0, 0, 0, 3.5] } },
    ],
    blocks: [{ at: [2, 0.5, 0, 0.35], col: 'mustard' }],
    plates: [{ id: 'pad', at: [5, -0.6, 0, 0], only: 'block', r: 0.58, col: 'mint' }],
  });
}
