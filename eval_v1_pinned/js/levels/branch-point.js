'use strict';
// The floor is the graph of the square root: over each point of a ring in the x-y plane
// there are two floors, at z + iw = +sqrt(x + iy) and at minus that. Walk once round the
// pole and you arrive on the other one; twice, and you are back. Seen from the start, the
// first lap climbs over the top and the second passes underneath it, so over every point
// one floor lies above the other: straight above at the back, beside it in z at the front,
// where both are at the same height and close together near the pole.
//   The beacon stands at the top of the first lap under a coral cover. The coral plate that
// lifts the cover is straight below it, on the bottom of the second lap; the mint plate on the
// first lap opens the mint gate straight below it on the second. The cover cuts the first lap
// in two and a wall cuts the second, so the only way between the two ends of the ramp at the
// front is the hop across near the pole.
//  1. At the front, turn into the hidden direction (J or Ø): the other end of the ramp lies
//     beside you. Hop across near the pole.
//  2. Walk up the end of the first lap (the south side) to the block lying there and pick it up.
//  3. Carry it back down and hop across the front with it.
//  4. Up the first lap to the mint plate, and set the block on it: the mint gate straight
//     below opens.
//  5. Back at the front, hop across again.
//  6. Pick up the second block, on the second lap just short of the mint gate.
//  7. Carry it through the mint gate and down to the bottom of the second lap, and set it on the
//     coral plate there: the cover over the beacon, straight above, lifts.
//  8. Walk back through the mint gate to the front and straight on, without a hop: the end of
//     the second lap at the front is the end of the first. Climb it from the south side to the
//     beacon.
// Either block can go first. The block for the coral plate has to pass the mint gate, so the
// other one must already hold the mint plate down.
// The shard floats over the second lap, out of reach, beside the coral plate: stand on a
// block to reach it.
(function () {
  const S7 = Math.sqrt(7);
  level({
    id: 'branch-point', zone: 1,
    name: 'Branch Point',
    hint: 'One ramp, twice round the pole: the first lap climbs over the top, the second runs underneath, and then you are back where you began. The beacon is at the top, under the coral cover. A plate moves the gate of its colour while something is on it. J and Ø turn you through the hidden direction.',
    lesson: 'Over every point of the ring there are two floors, a square root and minus it: one straight above the other at the back, side by side at the front, close together near the pole where the two roots meet. A plate on one floor worked the gate on the other, and the far end of the first lap was the near end of the second: one surface, twice round.',
    start: { at: [6.69, 2.07, 2.62, 0.7], F: [0, 1, 0, 0] },
    goal: [-7, 0, 0, S7 + 0.2],
    bodies: [
      { shape: 'branch', at: [0, 0, 0, 0], P: [4, 10, 1.3, 0.2, 2.0, 1.0], look: 'stone', col: 'cream', name: 'ramp' },
      { shape: 'box', at: [0, 0, 0, 0], P: [0.5, 0.5, 0.5, 4.5], look: 'wall', col: 'slate', name: 'pole' },
      // the cover over the beacon, at the top of the first lap: it lifts while the coral plate below is down
      { shape: 'box', at: [-7, 0, 0, S7 + 1.1], P: [0.9, 0.9, 1.45, 1.15], col: 'coral', gate: { when: 'b', by: [0, 0, 0, 3.6] }, name: 'cover' },
      // on the second lap, a quarter of the way round, straight under the mint plate: open while it is down
      { shape: 'box', at: [0, 7, -1.83, -0.6], P: [0.15, 3.1, 1.8, 1.8], col: 'mint', gate: { when: 'a', by: [0, 0, 0, -4.2] }, name: 'gate' },
      // and a wall three quarters of the way round the second lap
      { shape: 'box', at: [0, -7, 1.83, -0.6], P: [0.15, 3.1, 1.8, 1.8], look: 'wall', col: 'brick', name: 'wall' },
      // the branch point: a thin ring round the pole where the two roots meet
      { shape: 'ring', at: [0, 0, 0, 0], P: [1.6, 0.05, 0.05, 0.05], look: 'wall', col: 'orange', ghost: true, name: 'branch ring' },
    ],
    plates: [
      { id: 'a', at: [0, 7, S7 * Math.SQRT1_2, S7 * Math.SQRT1_2 + 0.2], r: 0.7, col: 'mint' },
      { id: 'b', at: [-7, 0, 0, -S7 + 0.2], r: 0.7, col: 'coral' },
    ],
    blocks: [
      // at the end of the first lap, on the south side
      { at: [5.12, -4.77, -2.46, 1.55], col: 'mustard' },
      // at the start of the second lap, short of the mint gate
      { at: [3.78, 5.89, -2.32, -0.71], col: 'mustard' },
    ],
    shard: [6.0, 0, 0, 1.8],
    solids: [
      { t: 'tiger', at: [0, 0, 0, 8.5], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
      { t: 'glome', at: [0, 0, 0, 5.0], P: [0.35], col: ['orange', 'cream'], spin: [[0, 1, 0.4], [2, 3, 0.25]] },
      { t: 'stor', at: [11.5, 0, 0, 0.0], P: [0.5, 0.06], col: ['cream', 'slate'], spin: [[0, 1, 0.3]], bob: 0.1 },
      { t: 'stor', at: [-11.5, 0, 0, 0.0], P: [0.5, 0.06], col: ['cream', 'slate'], spin: [[0, 1, -0.3]], bob: 0.1 },
    ],
  });
})();
