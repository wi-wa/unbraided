'use strict';
// Nothing four-dimensional yet: every floor is thick along z and everything that matters sits
// at z = 0, so the first slice shows it all. One block, which has to be understood two ways:
// as a weight (it holds a plate down after you walk off) and as a step (0.7 m: from its top a
// held jump reaches the 1.6 m terrace, which no jump from the floor does).
//   The walled garden cannot be fallen out of, and the wall is too high for the block to help.
//   Two pink plates lift the gate. The one on the path strands the block outside. The one in
//   the low arch of the wall can be reached from both sides, so the block can follow you in.
//  1. Walk over the pink plate on the path: the gate lifts, and drops again as you step off.
//  2. Turn left (K): the block is on the stone across a gap. Jump over (the far side is higher: hold Space).
//  3. Pick the block up (E) and jump back with it.
//  4. Set it on the plate on the path: the gate stays up. Walk in.
//  5. The beacon is on a terrace 1.6 m up: no jump reaches it. The block would, but it is holding the gate.
//  6. Notice the second pink plate, under the low arch in the wall: half of it is on this side.
//  7. Go back out and move the block from the path into the arch. The gate lifts again.
//  8. Walk in, and take the block out of the arch from the inside. The gate drops behind you.
//  9. Set the block at the foot of the terrace.
// 10. Hop onto it, then hold Space to jump from its top onto the terrace.
// 11. Walk to the beacon.
// Shard: on the standing stone by the start, 1.6 m up: the block is a step out here as well.
level({
  id: 'dune-hop', zone: 0,
  name: 'Meadow Hop',
  hint: 'W A S D to walk, K and L to turn, Space to jump: hold it and you go higher. E picks a block up, and E sets it down in front of you. A pink plate lifts the pink gate for as long as something is standing on it.',
  lesson: 'One block did two jobs, a weight and then a step. It could only do both because the plate under the arch can be reached from either side of the wall: where you leave a thing matters as much as what it is.',
  start: { at: [-2.2, 0.5, 0] },
  goal: [15.3, 0.7, 0],
  shard: [0.6, 3.6, 0, 3.0],
  pieces: [
    // ---- outside
    { c: [2.4, 0.5, 0], h: [5.9, 4.0, 1.6], top: 0, thick: 0.5, col: 'grass' },                         // the meadow, up to and under the wall
    { c: [4.2, -6.3, 0], h: [1.2, 1.3, 1.6], top: 0.5, thick: 0.3, look: 'stone', col: 'cream' },       // the stone the block starts on
    { c: [0.6, 3.6, 0], h: [0.7, 0.7, 1.6], top: 1.6, bottom: -0.5, look: 'stone', col: 'slate' },      // a standing stone (the shard is over it)
    // ---- the wall: x 7.7 to 8.3, with a gateway and a low arch
    { c: [8.0, -2.9, 0], h: [0.3, 1.9, 2.5], top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [8.0, 1.5, 0], h: [0.3, 0.5, 2.5], top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [8.0, 2.7, 0], h: [0.3, 0.7, 2.5], top: 2.6, bottom: 1.0, look: 'wall', col: 'brick' },        // over the arch: 1 m of room, enough for a block and not for you
    { c: [8.0, 4.4, 0], h: [0.3, 1.0, 2.5], top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [8.0, 0, 0], h: [0.3, 1.0, 2.5], top: 2.6, bottom: 0.04, col: 'pink', gate: { when: ['a', 'w'], any: true, by: [0, 0, 0, 2.5], time: 0.8 }, name: 'gate' },
    // ---- the walled garden: a court, and a terrace at the back
    { c: [10.65, 0.7, 0], h: [2.35, 3.5, 1.6], top: 0, thick: 0.5, col: 'mint' },
    { c: [15.05, 0.7, 0], h: [2.05, 3.5, 1.6], top: 1.6, bottom: -0.5, col: 'lime' },
    { c: [12.7, -3.0, 0], h: [4.4, 0.2, 2.0], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [12.7, 4.4, 0], h: [4.4, 0.2, 2.0], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [17.3, 0.7, 0], h: [0.2, 3.9, 2.0], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [12.7, 0.7, 1.8], h: [4.4, 3.5, 0.2], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
    { c: [12.7, 0.7, -1.8], h: [4.4, 3.5, 0.2], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
    // ---- structure: pylons under the stone, footings under the meadow
    { c: [4.2, -6.3, 0], h: [0.25, 0.25, 0.25], top: 0.2, bottom: -4.5, look: 'stone', col: 'slate' },
    { c: [-2.2, -2.5, 0], h: [0.3, 0.3, 0.3], top: -0.5, bottom: -5, look: 'stone', col: 'slate' },
    { c: [6.4, 3.5, 0], h: [0.3, 0.3, 0.3], top: -0.5, bottom: -5, look: 'stone', col: 'slate' },
    { c: [15.0, 0.7, 0], h: [0.4, 0.4, 0.4], top: -0.5, bottom: -5, look: 'stone', col: 'slate' },
  ],
  plates: [
    { id: 'a', at: [5.0, 0, 0, 0], r: 0.6, col: 'pink' },
    { id: 'w', at: [8.0, 2.7, 0, 0], r: 0.6, col: 'pink' },
  ],
  blocks: [{ at: [4.2, -6.4, 0, 0.85], col: 'mustard' }],
  solids: [
    { t: 'tess', at: [1.0, 7.4, 0.3, 3.4], P: [0.5, 0.5, 0.5, 0.5], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
    { t: 'glome', at: [-5.6, -5.0, -0.3, 1.0], P: [0.9], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
    { t: 'c16', at: [10.6, -6.2, 0, 4.2], P: [0.7], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['coral', 'cream'], bob: 0.12 },
    { t: 'duo', at: [20.6, 2.0, 0.4, 2.2], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
  ],
});
