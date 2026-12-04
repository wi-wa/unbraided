'use strict';
// Detours through the hidden direction. Three lanes run east side by side along x, at z = -5,
// 0 and +5, so from any one of them the others are out of the picture.
//   The middle lane is cut by a brick wall with a slot at its foot: too low for you, not for the
//   block. Just past the slot lies a pink plate, and the pink door it opens is on the south lane
//   (z = -5), the only way round the wall. So the block goes through the slot onto the plate and
//   you walk round, and pick it up again on the far side.
//   Further east an orange plate stays down twelve seconds after you leave it. Its orange door is
//   on a terrace at the west end of the north lane (z = +5), a long walk away along the lanes:
//   east to the end, over, and all the way back west. Too slow. But beside the orange plate a
//   stub runs off along +z, a short hop from the north lane, a few steps from the terrace.
//   The terrace is 1.6 m high: you need the block as a step, so it cannot also hold the plate.
//
//  1. Pick up the block on the start deck and carry it east to the wall. Through the slot: a pink plate.
//  2. Turn J by the wall: an arm runs off along -z to the south lane. Its pink door is shut.
//  3. Set the block down through the slot, onto the pink plate.
//  4. Go round: J, along the south lane through the open door, and back up (Ø) to the middle lane.
//  5. Pick the block up off the plate (the pink door shuts behind you).
//  6. Further east, step onto the orange plate. An orange stripe follows the lane to the east turn.
//  7. Find the orange door: east to the end, Ø, Ø again, west along the north lane: a terrace,
//     too high to climb, with the orange door on top. (Or turn Ø on the orange plate's deck.)
//  8. Turn Ø on the orange plate's deck: a stub along +z, a short hop from the north lane.
//  9. Hop over with the block and set it at the foot of the terrace. Hop back.
// 10. Stand on the orange plate, turn Ø, walk the stub, hop, Ø again, onto the block, up onto
//     the terrace and through the orange door before it drops.
// 11. Walk to the beacon.
// Shard: at the east end of the middle lane, turn J: a stone across a short gap.
level((() => {
  const box = (x, y, z, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2], top: 0, thick: 0.22 }, o || {});
  const pylon = (x, y, z, top) => ({ c: [x, y, z], h: [0.16, 0.16, 0.16], top, bottom: -6, look: 'stone', col: 'slate' });
  const wall = (x, y, z, o) => box(x, y, z, Object.assign({ top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' }, o || {}));
  // a wall across a lane running along x, with a door (half-width w) in it, standing on height `base`;
  // the door runs 1.7 m past the lane along z, the wall as far to either side along y: no jump goes round
  const doorway = (at, w, base, door) => {
    const [x, y, z] = at, R = w + 1.7, X = [x - 0.2, x + 0.2], Zr = [z - R, z + R], o = { top: base + 2.6, bottom: base - 0.6 };
    return [
      wall(X, [y + w, y + R], Zr, o), wall(X, [y - R, y - w], Zr, o),
      box(X, [y - w, y + w], Zr, Object.assign({ top: base + 2.6, bottom: base + 0.02, name: 'door' }, door)),
    ];
  };
  return {
    id: 'long-way-round', zone: 0,
    name: 'The Long Way Round',
    hint: 'The slot under the wall is too low for you, not for a block. An orange plate stays down for a few seconds after you step off it, and then lets go. Walls and gaps have a size along the hidden direction too.',
    lesson: 'Along the lanes you could see, the orange door was thirty metres from its plate; along z it was five. The long way round, a quarter turn into the hidden direction and back, was the short way. And the block went straight through a slot you had to walk round.',
    signs: [{ at: [0.4,1.15,0], face: [0,-1,0], title: 'Timed plates',
      text: 'Watch the orange plate when you step away. It holds its door open for a little while. You can use that time to move something else, and you can always come back and press it again.' }],
    start: { at: [-1.6, 0, 0] },
    goal: [4.4, 0, 5.0],
    shard: [29.8, 0, -3.6, 1.4],
    checks: [[12.55, -0.7, -0.7, 0]],
    pieces: [
      // ---- the middle lane (z = 0): start deck, lane, the wall with the slot, lane on east, two decks
      box([-2.4, 1.0], [-1.4, 1.4], [-1.4, 1.4], { col: 'cream', look: 'stone', thick: 0.3 }),
      box([1.0, 5.8], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([5.8, 11.0], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([11.0, 13.0], [-1.2, 1.2], [-1.2, 1.2], { col: 'mint', look: 'stone' }),                     // the orange plate's deck
      box([11.4, 12.6], [-0.6, 0.6], [1.2, 3.3], { col: 'mint' }),                                    // its stub along +z
      box([13.0, 28.6], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([28.6, 31.0], [-1.2, 1.2], [-1.2, 1.2], { col: 'mint', look: 'stone' }),
      box([29.2, 30.4], [-0.6, 0.6], [-4.2, -2.8], { top: 0.4, col: 'cream', look: 'stone' }),        // the shard's stone
      wall([5.6, 5.8], [0.7, 2.6], [-2.6, 2.6]), wall([5.6, 5.8], [-2.6, -0.7], [-2.6, 2.6]),
      wall([5.6, 5.8], [-0.7, 0.7], [0.7, 2.6]), wall([5.6, 5.8], [-0.7, 0.7], [-2.6, -0.7]),
      wall([5.6, 5.8], [-0.7, 0.7], [-0.7, 0.7], { bottom: 1.0 }),                                    // over the slot: 1 m of room
      // ---- the south lane (z = -5): the way round the wall, through the pink door
      box([4.0, 5.4], [-0.7, 0.7], [-4.3, -0.7], { col: 'cream' }),
      box([4.0, 9.7], [-0.7, 0.7], [-5.7, -4.3], { col: 'cream' }),
      box([8.3, 9.7], [-0.7, 0.7], [-4.3, -0.7], { col: 'cream' }),
      ...doorway([6.2, 0, -5.0], 0.9, 0, { col: 'pink', gate: { when: 'p', by: [0, 0, 0, 2.7], time: 0.6 } }),
      // ---- the north lane (z = +5): from the east end over and back west to the terrace
      box([29.2, 30.4], [-0.6, 0.6], [1.2, 4.3], { col: 'orange', look: 'stone' }),
      box([8.6, 31.0], [-0.7, 0.7], [4.3, 5.7], { col: 'cream' }),
      box([3.0, 8.6], [-1.5, 1.5], [3.6, 6.4], { top: 1.6, bottom: -0.4, look: 'stone', col: 'sand' }),   // the terrace
      box([8.6, 10.8], [-1.0, 1.0], [3.9, 6.1], { col: 'mint', look: 'stone' }),                       // the terrace's foot
      ...doorway([6.6, 0, 5.0], 1.5, 1.6, { col: 'orange', gate: { when: 't', by: [0, 0, 0, 2.7], time: 0.6 } }),
      ...[3.55,6.45].map(z => wall([3,6.65], [-1.6,1.6], [z-0.12,z+0.12], { top: 4.2 })),
      box([3.0, 3.2], [-1.5, 1.5], [3.6, 6.4], { top: 4.2, bottom: -0.4, look: 'wall', col: 'brick' }),
      // ---- arches over the lanes, pylons
      box([17.8, 18.1], [0.75, 1.0], [-0.15, 0.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([17.8, 18.1], [-1.0, -0.75], [-0.15, 0.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([17.8, 18.1], [-1.0, 1.0], [-0.15, 0.15], { top: 2.55, bottom: 2.3, look: 'stone', col: 'cream' }),
      box([17.8, 18.1], [0.75, 1.0], [4.85, 5.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([17.8, 18.1], [-1.0, -0.75], [4.85, 5.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([17.8, 18.1], [-1.0, 1.0], [4.85, 5.15], { top: 2.55, bottom: 2.3, look: 'stone', col: 'cream' }),
      pylon(0, 0, 0, -0.3), pylon(3.4, 0, 0, -0.22), pylon(8.4, 0, 0, -0.22), pylon(12, 0, 0, -0.22),
      pylon(18.5, 0, 0, -0.22), pylon(29.8, 0, 0, -0.22), pylon(12, 0, 2.6, -0.22), pylon(29.8, 0, -3.5, 0.18), pylon(29.8, 0, 5, -0.22),
      pylon(4.7, 0, -5, -0.22), pylon(9.0, 0, -5, -0.22), pylon(13.5, 0, 5, -0.22),
      pylon(5.8, 0, 5, -0.4),
    ],
    plates: [
      { id: 'p', at: [6.4, 0, 0, 0], r: 0.5, col: 'pink' },
      { id: 't', at: [12.0, 0, 0, 0], r: 0.55, hold: 15, col: 'orange' },
    ],
    blocks: [{ at: [0.1, 0.6, 0, 0.35], col: 'mustard' }],
    // An orange overhead signal spans both slices and rises with the actual door.
    // The far-end stripe marks where the two lanes join.
    bodies: [
      // Painted edges on the eastbound lane, the connecting arm and the return.
      ...[[21.4,0,8.4,0.68],[29.8,2.5,0.58,2.5],[19.2,5,10.6,0.68]].map(([x,z,dx,dz]) => ({
        shape: 'box', at: [x,-0.42,z,0.008], P: [dx,0.055,dz,0.008],
        ghost: true, look: 'stone', col: 'orange',
      })),
      { shape: 'box', at: [6.6,0,2.5,4.35], P: [0.15,1.05,3.05,0.34], ghost: true,
        look: 'gate', col: 'orange', name: 'door signal', gate: { when: 't', by: [0,0,0,2.7], time: 0.6 } },
      { shape: 'box', at: [29.8,0,2.5,2.5], P: [0.16,1.05,3.05,0.24], ghost: true, look: 'stone', col: 'orange' },
    ],
    solids: [
      { t: 'tiger', at: [8.0, 5.0, -2.5, 3.4], P: [0.75, 0.75, 0.25], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
      { t: 'duo', at: [15.0, -5.0, 0, 2.2], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
      { t: 'c5', at: [21.0, 4.0, 5.0, 3.0], P: [0.5], rot: [[0, 1, 0.3]], col: ['pink', 'violet'], bob: 0.1 },
      { t: 'glome', at: [-4.5, -4.0, 0, 1.8], P: [0.8], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'tess', at: [2.0, 4.6, 5.0, 3.6], P: [0.45, 0.45, 0.45, 0.45], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
    ],
  };
})());
