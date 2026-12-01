'use strict';
// The floor is the graph of the square root: over each point of a ring in the x-y plane
// there are two floors, at z + iw = +sqrt(x + iy) and at minus that. Walk once round the
// pole and you arrive on the other one; twice, and you are back. Seen from the start, the
// first lap climbs over the top and the second passes underneath it.
//   At the front the two floors are at the same height, side by side along z, with a gap
//   that narrows toward the pole. That is the only way from one to the other once the
//   block is on the plate: the plate opens the gate below and shuts the one up here.
level({
  id: 'branch-point', zone: 1,
  name: 'Branch Point',
  hint: 'One ramp, twice round the pole: the first lap climbs over the top, the second runs underneath, and then you are back where you began. The beacon is at the lowest point, between a wall and a gate. The plate holds that gate open only while something is on it, and it shuts the pink gate up here for as long.',
  lesson: 'Over every point of the ring there are two floors, a square root and minus it. Where you started they are at the same height, side by side along z, and close together near the pole, where the two roots meet. You stepped from one lap straight onto the other.',
  start: { at: [6.69, 2.07, 2.62, 0.7], F: [0, 1, 0, 0] },
  goal: [-7, 0, 0, -2.45],
  bodies: [
    { shape: 'branch', at: [0, 0, 0, 0], P: [4, 10, 1.3, 0.2, 2.0, 1.0], look: 'stone', col: 'cream', name: 'ramp' },
    { shape: 'box', at: [0, 0, 0, 0], P: [0.5, 0.5, 0.5, 4.5], look: 'wall', col: 'slate', name: 'pole' },
    // on the first lap, three quarters of the way round: open until the plate goes down
    { shape: 'box', at: [0, -7, -1.83, 2.8], P: [0.15, 3.1, 1.8, 1.8], col: 'pink', gate: { when: 'a', not: true, by: [0, 0, 0, -4.2] }, name: 'gate' },
    // on the second lap, a quarter of the way round, under the plate: open while it is down
    { shape: 'box', at: [0, 7, -1.83, -0.6], P: [0.15, 3.1, 1.8, 1.8], col: 'mint', gate: { when: 'a', by: [0, 0, 0, -4.2] }, name: 'gate' },
    // and a wall three quarters of the way round the second lap
    { shape: 'box', at: [0, -7, 1.83, -0.6], P: [0.15, 3.1, 1.8, 1.8], look: 'wall', col: 'brick', name: 'wall' },
  ],
  plates: [{ id: 'a', at: [0, 7, 1.87, 2.07], r: 0.7, col: 'mint' }],
  blocks: [{ at: [-7, 0, 0, 3.22], col: 'mustard' }],
  solids: [
    { t: 'tiger', at: [0, 0, 0, 8.5], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
  ],
});
