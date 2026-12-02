'use strict';
// Fetch the block and bring it home; the way back is not the way there. The beacon is behind a
// pink door a few steps from the start, and the pink plate that holds it is on the start deck:
// it wants something left on it. The only block is on an island far round a loop that uses all
// three ground directions, and it sits on a mint plate. That plate works two mint doors at once:
// while the block is on it the door on the way in (north) stands open and the door on the way
// out (west) is shut; lift the block and they change over. So you go in by one side and must come
// home by the other, which arrives at the start from behind.
//   There: +z (Ø from the start), then +y.          Back: -x, -z, -y, then +x into the start.
//
//  1. Stand on the pink plate: the door ahead opens, and shuts as you step off. Something must stay on it.
//  2. Turn round (K K): a lane runs west. Follow it; where it turns, turn with it (+y).
//  3. Where it seems to stop, turn Ø: it goes on along +z. At its end turn again (toward +x):
//     a mint door, shut, and beyond it the island with the block on a mint plate.
//  4. No way in from here. Back to the start, and turn Ø there: a walkway along +z.
//  5. At its end turn right (L): a lane along +y, a mint door standing open, the island.
//  6. Pick the block up. The door behind you drops shut; the door on the far side lifts.
//  7. Turn Ø (toward -x): out through the door that just opened.
//  8. At the corner turn toward -z, and follow the lane back into the slice you started in.
//  9. At the next corner turn toward -y, and at the last one toward +x: the start, from behind.
// 10. Set the block on the pink plate.
// 11. Walk through the pink door to the beacon.
// Shard: at the far west corner (where step 8 turns toward -z), look the other way (+z): a stone
// across a short gap, the shard above it.
level((() => {
  const box = (x, y, z, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2], top: 0, thick: 0.22 }, o || {});
  const pylon = (x, y, z, top) => ({ c: [x, y, z], h: [0.16, 0.16, 0.16], top, bottom: -6, look: 'stone', col: 'slate' });
  const wall = (x, y, z, o) => box(x, y, z, Object.assign({ top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' }, o || {}));
  // a wall across a lane with a door in it: `ax` is the axis the lane runs along, `vis` the axis across it
  // that you see as you come up to it, `at` the door's centre, `w` its half-width. The wall reaches 1.7 m
  // past the door to either side, and the door runs as far along the hidden axis, so no jump goes round it
  const doorway = (ax, vis, at, w, door) => {
    const hid = 3 - ax - vis, R = w + 1.7, e = (rv, rh) => { const r = [null, null, null]; r[ax] = [at[ax] - 0.2, at[ax] + 0.2]; r[vis] = rv; r[hid] = rh; return r; };
    const H = [at[hid] - R, at[hid] + R];
    return [
      wall(...e([at[vis] + w, at[vis] + R], H)), wall(...e([at[vis] - R, at[vis] - w], H)),
      box(...e([at[vis] - w, at[vis] + w], H), Object.assign({ top: 2.6, bottom: 0.02, name: 'door' }, door)),
    ];
  };
  return {
    id: 'there-and-back', zone: 0,
    name: 'There and Back',
    hint: 'The pink door stays open only while something is on the pink plate. Something to leave there is a long way off, and the ground goes on in every direction, the hidden one too. One plate can open a door and shut another.',
    lesson: 'The block was what held the way in open, so it could only leave by another way. Round a loop through all three ground directions you came home from behind, facing the way you set out.',
    start: { at: [-0.5, 0, 0] },
    goal: [8.0, 0, 0],
    shard: [-7.2, 10.0, 10.2, 1.4],
    checks: [[0.6, 0.6, 7.6, 0], [-6.6, 10.5, -0.5, 0]],
    pieces: [
      // ---- home: start deck, pink plate, a walkway east through the pink door to the beacon's deck
      box([-1.6, 1.6], [-1.4, 1.4], [-1.4, 1.4], { col: 'cream', look: 'stone', thick: 0.3 }),
      box([1.6, 6.4], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([6.4, 9.6], [-1.4, 1.4], [-1.4, 1.4], { col: 'grass', thick: 0.35 }),
      ...doorway(0, 1, [4.8, 0, 0], 0.9, { col: 'pink', gate: { when: 'h', by: [0, 0, 0, 2.7], time: 0.6 } }),
      // ---- there: north arm (+z), north deck, lane along +y through the first mint door, the island
      box([-0.8, 0.8], [-0.7, 0.7], [1.4, 5.8], { col: 'cream' }),
      box([-1.2, 1.2], [-1.2, 1.2], [5.8, 8.2], { col: 'mint', look: 'stone' }),
      box([-0.7, 0.7], [1.2, 8.4], [6.3, 7.7], { col: 'cream' }),
      ...doorway(1, 2, [0, 3.6, 7.0], 0.9, { col: 'mint', gate: { when: 'm', by: [0, 0, 0, 2.7], time: 0.6 } }),
      box([-1.6, 1.6], [8.4, 11.6], [5.4, 8.6], { col: 'rose', look: 'stone', thick: 0.35 }),           // the island
      // ---- back: west (-x) through the second mint door, the far corner, -z, -y, and +x into the start
      box([-6.2, -1.6], [9.3, 10.7], [6.3, 7.7], { col: 'cream' }),
      ...doorway(0, 2, [-2.4, 10.0, 7.0], 0.9, { col: 'mint', gate: { when: 'm', not: true, by: [0, 0, 0, 2.7], time: 0.6 } }),
      box([-8.2, -6.2], [9.0, 11.0], [6.0, 8.0], { col: 'mint', look: 'stone' }),
      box([-7.9, -6.5], [9.3, 10.7], [1.0, 6.0], { col: 'cream' }),
      box([-8.2, -6.2], [9.0, 11.0], [-1.0, 1.0], { col: 'mint', look: 'stone' }),
      box([-7.9, -6.5], [1.0, 9.0], [-0.7, 0.7], { col: 'cream' }),
      box([-8.2, -6.2], [-1.0, 1.0], [-1.0, 1.0], { col: 'mint', look: 'stone' }),
      box([-6.2, -1.6], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([-7.8, -6.6], [9.4, 10.6], [9.6, 10.8], { top: 0.4, col: 'cream', look: 'stone' }),           // the shard's stone
      // ---- the beacon's deck: a low parapet and an arch behind the beacon
      box([9.4, 9.6], [-1.4, 1.4], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([8.8, 9.2], [0.9, 1.3], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([8.8, 9.2], [-1.3, -0.9], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([8.8, 9.2], [-1.3, 1.3], [-0.2, 0.2], { top: 2.7, bottom: 2.4, look: 'stone', col: 'cream' }),
      // ---- arches over the lanes, pylons under the decks
      box([-0.15, 0.15], [5.0, 5.3], [7.75, 8.0], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([-0.15, 0.15], [5.0, 5.3], [6.0, 6.25], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([-0.15, 0.15], [5.0, 5.3], [6.0, 8.0], { top: 2.55, bottom: 2.3, look: 'stone', col: 'cream' }),
      pylon(0, 0, 0, -0.3), pylon(8, 0, 0, -0.35), pylon(0, 0, 7, -0.22), pylon(0, 10, 7, -0.35),
      pylon(-7.2, 10, 7, -0.22), pylon(-7.2, 10, 0, -0.22), pylon(-7.2, 0, 0, -0.22), pylon(-7.2, 10, 10.2, 0.18),
    ],
    plates: [
      { id: 'h', at: [0.8, -0.75, 0, 0], r: 0.5, col: 'pink' },
      { id: 'm', at: [0, 10.2, 7.0, 0], r: 0.55, col: 'mint' },
    ],
    blocks: [{ at: [0, 10.2, 7.0, 0.38], col: 'mustard' }],
    solids: [
      { t: 'ditor', at: [3.5, 5.0, -4.0, 3.2], P: [0.8, 0.36, 0.15], spin: [[0, 3, 0.45], [1, 2, 0.3]], col: ['pink', 'navy'], bob: 0.12 },
      { t: 'c24', at: [-3.5, 4.6, 3.5, 2.6], P: [0.7], rot: [[0, 3, 0.3], [1, 2, 0.4]], col: ['violet', 'pink'], bob: 0.1 },
      { t: 'glome', at: [4.0, 13.0, 7.0, 1.8], P: [0.8], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'tess', at: [-11.0, 5.0, 4.0, 2.6], P: [0.5, 0.5, 0.5, 0.5], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
      { t: 'duo', at: [12.0, -3.5, 0, 2.4], P: [0.6, 0.6], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  };
})());
