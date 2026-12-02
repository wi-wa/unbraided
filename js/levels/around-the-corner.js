'use strict';
// The ground goes on where the screen does not show it. From the start the beacon is in plain
// sight: a walkway, a gap, an island with a pink plate, another gap, the beacon's court. No jump
// crosses either gap. Everything else is off to the sides along z, the direction the screen
// leaves out, and it takes both of the hidden turns (Ø toward +z, J toward -z) to find it all.
//   North (Ø at the end of the walkway): a lane that runs on east past the island and the court,
//   with a pink door in a wall across it, and on the far side of the door a way down (-z) into
//   the court. Half way along, a spur drops back (-z) onto the island itself.
//   South (J): a lane back west to the only block, on a deck beside the start (seen from the
//   start by turning J, too far to jump to).
//   The plate on the island opens the door in the north lane, which is not in the same slice.
//
//  1. Walk to the end of the walkway. Look across: the island, its plate, the court and beacon.
//  2. Turn J at the start or at the end of the walkway: a deck with a block, beside you along -z.
//  3. At the end of the walkway turn Ø: the floor goes on along +z. Walk to the deck at its end.
//  4. Turn to face east (J): a long lane, and a pink door across it, shut.
//  5. Half way to the door, turn J: a spur leads down to the island. Stand on its plate: nothing
//     you can see moves. (The door is round the corner, and it opens only while you stand there.)
//  6. Back at the walkway's end, turn J: the floor goes on along -z too. At the end, turn west.
//  7. Pick up the block.
//  8. Carry it round: east, north (two turns), east along the lane, and J down the spur.
//  9. Set it on the island's plate.
// 10. Back up the spur (Ø) and east along the lane: the door is up now. Walk through.
// 11. At the end of the lane turn J: a walkway down into the court. Walk to the beacon.
// Shard: off the block deck, along -z (turn J there): a stepping stone with the shard above it.
level((() => {
  // a deck from its extent on x, y and z (top at w = 0 unless given)
  const box = (x, y, z, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2], top: 0, thick: 0.22 }, o || {});
  const pylon = (x, y, z, top) => ({ c: [x, y, z], h: [0.16, 0.16, 0.16], top, bottom: -6, look: 'stone', col: 'slate' });
  const wall = (x, y, z, o) => box(x, y, z, Object.assign({ top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' }, o || {}));
  return {
    id: 'around-the-corner', zone: 0,
    name: 'Around the Corner',
    hint: 'The walkway seems to stop. It does not: the ground goes on in the one direction your screen leaves out. J and Ø swing your view round into that direction; let go near a quarter turn and it settles there. A pink plate holds a pink door open while something stands on it, wherever that door is.',
    lesson: 'The island was in your slice from the first moment, and so was the door it opens, just not in the same slice. Ground here has three directions and the screen shows two of them: a thing can be right round a corner you cannot see.',
    start: { at: [0, 0, 0] },
    goal: [21.0, 0, 0],
    shard: [0, 0, -11.2, 1.4],
    checks: [[8.55, 0.55, -0.55, 0]],
    pieces: [
      // ---- the start slice (z = 0): start, walkway, junction ... island ... court
      box([-1.6, 1.6], [-1.4, 1.4], [-1.4, 1.4], { col: 'cream', look: 'stone', thick: 0.3 }),
      box([1.6, 6.8], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([6.8, 9.2], [-1.2, 1.2], [-1.2, 1.2], { col: 'mint', look: 'stone' }),
      box([12.6, 14.4], [-0.9, 0.9], [-0.9, 0.9], { col: 'rose', look: 'stone' }),                  // the island
      box([17.8, 23.4], [-1.8, 1.8], [-1.4, 1.4], { col: 'grass', thick: 0.35 }),                   // the court
      // ---- north (+z): arm, deck, the long lane east, its far deck, the way down into the court
      box([7.3, 8.7], [-0.7, 0.7], [1.2, 6.0], { col: 'cream' }),
      box([6.8, 9.2], [-1.2, 1.2], [6.0, 8.4], { col: 'mint', look: 'stone' }),
      box([9.2, 20.0], [-0.7, 0.7], [6.5, 7.9], { col: 'cream' }),
      box([20.0, 22.4], [-1.2, 1.2], [6.0, 8.4], { col: 'mint', look: 'stone' }),
      box([20.5, 21.9], [-0.7, 0.7], [1.4, 6.0], { col: 'cream' }),
      box([12.9, 14.1], [-0.6, 0.6], [0.9, 6.5], { col: 'rose' }),                                  // the spur down to the island
      // ---- south (-z): arm, deck, the lane back west, the block's deck beside the start
      box([7.3, 8.7], [-0.7, 0.7], [-6.0, -1.2], { col: 'cream' }),
      box([6.8, 9.2], [-1.2, 1.2], [-8.4, -6.0], { col: 'mint', look: 'stone' }),
      box([1.6, 6.8], [-0.7, 0.7], [-7.9, -6.5], { col: 'cream' }),
      box([-1.6, 1.6], [-1.4, 1.4], [-8.6, -5.8], { col: 'sand', look: 'stone', thick: 0.3 }),
      box([-0.6, 0.6], [-0.6, 0.6], [-11.9, -10.3], { top: 0.4, col: 'cream', look: 'stone' }),     // stepping stone (the shard)
      // ---- the wall across the north lane, with the pink door
      wall([17.0, 17.4], [0.9, 2.6], [4.6, 9.8]),
      wall([17.0, 17.4], [-2.6, -0.9], [4.6, 9.8]),
      box([17.0, 17.4], [-0.9, 0.9], [4.6, 9.8], { top: 2.6, bottom: 0.02, col: 'pink', name: 'door', gate: { when: 'p', by: [0, 0, 0, 2.7], time: 0.7 } }),
      // ---- the court: a low parapet on three sides, an arch over the beacon
      box([17.8, 23.4], [1.6, 1.8], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([17.8, 23.4], [-1.8, -1.6], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([23.2, 23.4], [-1.8, 1.8], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([22.4, 22.8], [1.2, 1.6], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([22.4, 22.8], [-1.6, -1.2], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([22.4, 22.8], [-1.6, 1.6], [-0.2, 0.2], { top: 2.7, bottom: 2.4, look: 'stone', col: 'cream' }),
      // ---- an arch over the walkway, and pylons under the decks
      box([4.0, 4.3], [0.75, 1.0], [-0.15, 0.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([4.0, 4.3], [-1.0, -0.75], [-0.15, 0.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([4.0, 4.3], [-1.0, 1.0], [-0.15, 0.15], { top: 2.55, bottom: 2.3, look: 'stone', col: 'cream' }),
      pylon(0, 0, 0, -0.3), pylon(8, 0, 0, -0.22), pylon(13.5, 0, 0, -0.22), pylon(20.6, 0, 0, -0.35),
      pylon(8, 0, 7.2, -0.22), pylon(21.2, 0, 7.2, -0.22), pylon(8, 0, -7.2, -0.22), pylon(0, 0, -7.2, -0.3),
      pylon(13.5, 0, 3.7, -0.22), pylon(0, 0, -11.1, 0.18),
    ],
    plates: [{ id: 'p', at: [13.5, 0, 0, 0], r: 0.55, col: 'pink' }],
    blocks: [{ at: [0, 0.3, -7.0, 0.35], col: 'mustard' }],
    solids: [
      { t: 'glome', at: [3.0, 5.2, 3.5, 2.2], P: [0.8], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'tess', at: [11.0, -4.6, 0, 3.4], P: [0.55, 0.55, 0.55, 0.55], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
      { t: 'c16', at: [15.0, 4.2, 7.2, 3.6], P: [0.8], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['lime', 'teal'], bob: 0.12 },
      { t: 'tsph', at: [26.0, 2.4, 0, 1.6], P: [0.9, 0.3], rot: [[0, 3, 0.5]], col: ['teal', 'cream'], bob: 0.1 },
      { t: 'duo', at: [4.0, -4.0, -7.2, 2.4], P: [0.6, 0.6], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  };
})());
