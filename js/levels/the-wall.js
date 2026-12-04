'use strict';
// Three Walls. A wall is only a wall in the slice you see it in.
//   First a plain wall that stops 3 m away along +z. Behind it a keep: three vaults, one inside
//   the other, and one way in to each, every time on another side.
//     outer vault   a doorway in its -z side, which the court never shows
//     the closet    what the doorway opens on: shut in front, left and right. Its front wall is
//                   the middle vault, with a hatch in it (a hole for a block, not for you) and a
//                   pink plate in the hatch. Its right wall has a hatch too, with an orange plate,
//                   and behind that wall stands the only block, on another orange plate.
//     block room    its door (orange) is at its +x end and stays open only while a block is on
//                   either orange plate
//     middle vault  its door (pink) is on +z, the far side
//     inner vault   its door (mint) is on -z, with a mint plate beside it. The beacon is inside.
//
//    1. The first wall has no end at -z. Turn Ø, walk past its end at +z, and come back to z = 0.
//    2. The keep's front is a wall too. Turn J: a deck runs out along -z and then along the
//       keep's hidden side. Where it ends, turn Ø: the doorway.
//    3. Inside is a closet with no way on. Turn J: its side walls are the walls of an alley,
//       and the alley is open at its far end. The closet and the hall beyond are one room.
//    4. Walk out, round the end of the right-hand wall and in at the orange door, to the block.
//       Lift it: the door shuts on you.
//    5. Set the block down in the hatch, on the orange plate. The door opens. The block goes
//       out by the hole, you by the door.
//    6. Back in the closet, take the block out of the hatch (the orange door shuts, empty) and
//       set it in the front hatch, on the pink plate.
//    7. Nothing here moved. Walk out and round the middle vault to its far side (+z): the pink
//       door has slid open.
//    8. Inside, walk round the inner vault to its -z side: a mint door, and a mint plate that
//       holds it up only while something is on it.
//    9. The block is in the hatch behind you, a step away. Take it from this side. The pink door
//       shuts, and no longer matters.
//   10. Set the block on the mint plate.
//   11. Walk in to the beacon.
//   Shard: behind the closet's left wall, too high to reach. Bring the block and jump from it.
level((() => {
  const K = 17, H = 3.6;                       // the keep's axis (x); how high its walls stand
  // a box from its extent on x, y and z
  const box = (x, y, z, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2] }, o);
  const wall = (x, y, z, col, o) => box(x, y, z, Object.assign({ top: H, bottom: 0, look: 'wall', col: col || 'brick' }, o || {}));
  const deck = (x, y, z, col) => box(x, y, z, { top: 0, thick: 0.15, look: 'stone', col: col || 'slate' });
  const pylon = (x, z) => ({ c: [x, 0, z], h: [0.12, 0.12, 0.12], top: -0.15, bottom: -7, look: 'stone', col: 'slate' });
  const HALL = [-6.05, -3.65];                 // the hall between the outer and the middle vault, on -z
  return {
    id: 'the-wall', zone: 0,
    name: 'Three Walls',
    hint: 'A wall with no way over and no way round, in three dimensions. Behind it stands a keep: a vault inside a vault inside a vault, each shut on every side you can see at once. E picks up a block and sets it down in front of you. A plate holds its gate open only while there is weight on it.',
    lesson: 'Each wall was a wall only in the slice you saw it in. The first one stopped 3 m away along z. Each vault was shut on every side a 3D room has, and open on one it has not. The closet was the end of an alley. And the block went where you could not: out by one hole, in by another, and then you took it back from the far side.',
    signs: [{ at: [5.9,1.45,4.3], face: [0,-1,0], title: 'Drifters',
      text: 'Follow the dotted track with your eyes. A drifter travels the whole loop at a steady pace. You have time to wait for it to pass, or cross its track somewhere else. Touch its spikes and you return to your checkpoint.' }, { at: [0.2,-1.35,0], face: [0,1,0], title: 'Where a wall ends',
      text: 'A wall that blocks your slice need not go on for ever along the hidden direction. Turn with [J] or [Ø] to see how far it reaches.' }],
    enemies: [{ kind: 'drifter', at: [6.8,0,0.3,0.9], plane: [[0,1,0,0],[0,0,1,0]], radius: 1.55, speed: 0.65 },
      // Across the narrow approach to the outer doorway, then across the east passage.
      { kind: 'drifter', at: [10.6,0,-5,0.9], plane: [[1,0,0,0],[0,0,1,0]], radius: 1.4, speed: 0.72 },
      { kind: 'drifter', at: [21.0,0,0.8,0.9], plane: [[1,0,0,0],[0,1,0,0]], radius: 1.25, speed: 0.68 },
    ],
    start: { at: [-1.5, 0, 0] },
    goal: [K, 0, 0, 0],                         // given with w: dropped from above, it would land on the c16 overhead
    pieces: [
      // --- the first wall, and the way round its end
      { c: [0, 0, 0], h: [3.0, 2.0, 2.2], top: 0, thick: 0.5 },
      { c: [3.35, 0, -2.9], h: [0.35, 3.5, 6.1], top: 4.5, bottom: -2, look: 'wall', col: 'brick' },          // z from -9 to 3.2
      { c: [2.85, -2.2, 0], h: [0.15, 0.3, 0.5], top: 3.2, bottom: -2, look: 'wall', col: 'rock' },           // buttresses
      { c: [2.85, 2.2, 0], h: [0.15, 0.3, 0.5], top: 3.2, bottom: -2, look: 'wall', col: 'rock' },
      deck([0.9, 2.3], [-0.7, 0.7], [2.0, 5.0]),                                                              // out along +z
      deck([1.6, 7.0], [-0.7, 0.7], [3.8, 5.0], 'stone'),                                                     // past the end
      deck([5.6, 7.0], [-0.7, 0.7], [0.8, 4.0]),                                                              // and back
      deck([0.9, 2.3], [-0.7, 0.7], [-5.0, -2.2]),                                                            // -z: a dead end
      pylon(4.3, 4.4), pylon(1.6, -4.6),
      // --- the court, and the deck to the keep's hidden side
      { c: [8.6, 0, -0.5], h: [2.95, 2.0, 2.0], top: 0, thick: 0.5 },
      deck([9.8, 11.4], [-0.8, 0.8], [-7.6, -2.4]),
      deck([9.7, K + 0.9], [-1.0, 1.0], [-8.25, -6.65], 'stone'),
      pylon(10.6, -6.2), pylon(15.0, -7.6),
      // --- the keep: one floor, three vaults
      { c: [K, 0, -0.4], h: [5.45, 5.45, 6.25], top: 0, thick: 0.6, look: 'stone', col: 'cream' },
      // outer vault: shut on -x, +x, -y, +y and +z; a doorway in -z
      wall([K - 5.45, K - 4.85], [-5.45, 5.45], [-6.65, 5.85]),
      wall([K + 4.85, K + 5.45], [-5.45, 5.45], [-6.65, 5.85]),
      wall([K - 4.85, K + 4.85], [-5.45, -4.85], [-6.65, 5.85]),
      wall([K - 4.85, K + 4.85], [4.85, 5.45], [-6.65, 5.85]),
      wall([K - 4.85, K + 4.85], [-4.85, 4.85], [5.25, 5.85]),
      wall([K - 4.85, K - 0.7], [-4.85, 4.85], [-6.65, -6.05]),
      wall([K + 0.7, K + 4.85], [-4.85, 4.85], [-6.65, -6.05]),
      wall([K - 0.7, K + 0.7], [-4.85, -0.9], [-6.65, -6.05]),
      wall([K - 0.7, K + 0.7], [0.9, 4.85], [-6.65, -6.05]),
      // the closet: a cross wall behind (-x), a blank wall on the left, a wall with a hatch on the right
      wall([K - 2.85, K - 2.25], [-2.6, 4.85], HALL, 'stone'),
      wall([K - 2.25, K + 2.5], [-2.6, -2.0], HALL, 'stone'),
      wall([K - 2.25, K - 0.6], [2.0, 2.7], HALL, 'stone'),
      wall([K + 0.6, K + 2.5], [2.0, 2.7], HALL, 'stone'),
      wall([K - 0.6, K + 0.6], [2.0, 2.7], [-6.05, -5.45], 'stone'),
      wall([K - 0.6, K + 0.6], [2.0, 2.7], [-4.25, -3.65], 'stone'),
      wall([K - 0.6, K + 0.6], [2.0, 2.7], [-5.45, -4.25], 'stone', { bottom: 1.0 }),
      // the block room behind the right-hand wall: shut at the back (+z), a door at its +x end
      wall([K - 2.25, K + 2.5], [3.25, 4.85], [-3.65, -3.05], 'stone'),
      wall([K + 2.5, K + 3.0], [2.0, 3.65], HALL, 'stone'),
      box([K + 2.5, K + 3.1], [3.65, 4.85], HALL, { top: H - 0.1, bottom: 0, col: 'orange', name: 'orange door', gate: { when: ['room', 'slot'], any: true, by: [0, -1.2, 0], time: 0.6 } }),
      // middle vault: shut on -x, +x, -y, +y; a door in +z; a hatch 1 m high through -z
      wall([K - 3.25, K - 2.75], [-3.25, 3.25], [-3.65, 3.25], 'slate'),
      wall([K + 2.75, K + 3.25], [-3.25, 3.25], [-3.65, 3.25], 'slate'),
      wall([K - 2.75, K + 2.75], [-3.25, -2.75], [-3.65, 3.25], 'slate'),
      wall([K - 2.75, K + 2.75], [2.75, 3.25], [-3.65, 3.25], 'slate'),
      wall([K - 2.75, K - 0.65], [-2.75, 2.75], [2.75, 3.25], 'slate'),
      wall([K + 0.65, K + 2.75], [-2.75, 2.75], [2.75, 3.25], 'slate'),
      wall([K - 0.65, K + 0.65], [-2.75, -0.65], [2.75, 3.25], 'slate'),
      wall([K - 0.65, K + 0.65], [0.65, 2.75], [2.75, 3.25], 'slate'),
      box([K - 0.65, K + 0.65], [-0.65, 0.65], [2.7, 3.3], { top: H - 0.1, bottom: 0, col: 'pink', name: 'pink door', gate: { when: 'pink', by: [0, 1.3, 0], time: 0.6 } }),
      wall([K - 2.75, K - 0.6], [-2.75, 2.75], [-3.65, -2.95], 'slate'),
      wall([K + 0.6, K + 2.75], [-2.75, 2.75], [-3.65, -2.95], 'slate'),
      wall([K - 0.6, K + 0.6], [-2.75, -0.6], [-3.65, -2.95], 'slate'),
      wall([K - 0.6, K + 0.6], [0.6, 2.75], [-3.65, -2.95], 'slate'),
      wall([K - 0.6, K + 0.6], [-0.6, 0.6], [-3.65, -2.95], 'slate', { bottom: 1.0 }),
      // inner vault: shut on -x, +x, -y, +y and +z; a door in -z that rises
      wall([K - 1.4, K - 0.9], [-1.4, 1.4], [-1.4, 1.4], 'mustard'),
      wall([K + 0.9, K + 1.4], [-1.4, 1.4], [-1.4, 1.4], 'mustard'),
      wall([K - 0.9, K + 0.9], [-1.4, -0.9], [-1.4, 1.4], 'mustard'),
      wall([K - 0.9, K + 0.9], [0.9, 1.4], [-1.4, 1.4], 'mustard'),
      wall([K - 0.9, K + 0.9], [-0.9, 0.9], [0.9, 1.4], 'mustard'),
      wall([K - 0.9, K - 0.45], [-0.9, 0.9], [-1.4, -0.9], 'mustard'),
      wall([K + 0.45, K + 0.9], [-0.9, 0.9], [-1.4, -0.9], 'mustard'),
      box([K - 0.45, K + 0.45], [-0.9, 0.9], [-1.45, -0.85], { top: H - 0.1, bottom: 0, col: 'mint', name: 'mint door', gate: { when: 'mint', by: [0, 0, 0, H - 0.1], time: 0.6 } }),
    ],
    plates: [
      { id: 'room', at: [K, 3.8, -4.85, 0], r: 0.4, col: 'orange' },            // under the block
      { id: 'slot', at: [K, 2.35, -4.85, 0], r: 0.3, col: 'orange' },           // in the hatch of the right-hand wall
      { id: 'pink', at: [K, 0, -3.3, 0], r: 0.3, col: 'pink' },                 // in the hatch of the middle vault
      { id: 'mint', at: [K, -2.2, -2.3, 0], r: 0.4, col: 'mint' },
    ],
    blocks: [{ at: [K, 3.8, -4.85, 0.35], col: 'mustard' }],
    checks: [[8.6, 0, 0.3, 0], [K, 0, -5.5, 0], [21,0,-2.4,0]],
    shard: [K - 0.6, -3.75, -4.85, 3.6],
    solids: [
      { t: 'c24', at: [-5, 4.5, -3, 3.4], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
      { t: 'duo', at: [8.6, -5.2, 2, 1.2], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
      { t: 'c16', at: [K, 0, 0, 6.6], P: [0.7], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['mustard', 'orange'], bob: 0.12 },
    ],
  };
})());
