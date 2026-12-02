'use strict';
// The Bend. Between the axes there are as many directions as you like.
//   From the end of the first road, two roads bend away out of the slice, one each way round
//   through z: a fork that looks like a stub. Beyond, the beacon stands on a tower, and a ring road
//   climbs once round the tower in six curved flights; the slice through the start cuts it twice,
//   so it looks like two scraps of road at different heights. The north road climbs to a lookout
//   whose corner points at the tower: from there, and only along that diagonal, the ring is a jump
//   away. The teal plate at the ring's foot raises the bridge from the top of the ring to the tower,
//   and sinks the ring's first flight.
//
//    1. Ahead the road forks out of the slice. Follow the north bend (hold Ø as you walk), up its
//       steps and round its second bend to the lookout.
//    2. Take the block that waits on the lookout (E).
//    3. Nothing lies ahead along an axis. Turn part-way (J, about 45 degrees): the ring road is
//       there, across a gap. Jump with the block.
//    4. Follow the ring down and round the tower to its foot, where the south road meets it.
//    5. Set the block on the teal plate. The first flight of the ring sinks; at the top, the
//       bridge to the tower rises.
//    6. Walk the south road back round its two bends to the fork.
//    7. Take the north road again (Ø at the fork), to the lookout.
//    8. Turn part-way again and jump onto the ring, above the sunken flight.
//    9. Climb the ring round the tower to its top, steering with it all the way.
//   10. Turn to face the tower (onto x) and cross the bridge to the beacon.
//   Shard: on a small pad off the ring's third flight, a diagonal jump outward from it.
level((() => {
  const C = [16.5, 0], R = 6.6, HW = 0.75, B = 3.3;  // the tower's centre (x, z); the ring's radius and half width; the bends' radius
  const deg = Math.PI / 180;
  // a flat curved road: centre (x, z), radius, from angle a0 to a1 (from +x toward +z), top at h
  const arc = (x, z, r, a0, a1, h, col, o) => Object.assign({ shape: 'arc', at: [x, 0, z, h - 0.1], P: [r, a0, a1, 0.7, 0.1, HW], rot: [[2, 3, -HALF_PI]], look: 'stone', col: col || 'ice' }, o || {});
  const ring = (a0, a1, h, o) => arc(C[0], C[1], R, a0 * deg, a1 * deg, h, 'ice', Object.assign({ name: 'ring' }, o));
  const box = (x, y, z, top, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2], top, thick: 0.15, look: 'stone', col: 'slate' }, o || {});
  const post = (x, z, top, y = 0) => ({ c: [x, y, z], h: [0.08, 0.08, 0.08], top: top - 0.1, bottom: -7, look: 'stone', col: 'slate' });
  const onRing = (a, r = R) => [C[0] + r * Math.cos(a * deg), C[1] + r * Math.sin(a * deg)];
  const NZ = 3.87, NX = 7.6;                       // where the north road's second bend starts; where it ends
  const L = [8.63, 10.03, 6.47, 7.87];             // the lookout (x0, x1, z0, z1): its corner (x1, z0) points at the tower, 1.8 m off the ring
  const S = onRing(45, 9.6);                       // the shard's pad
  const FL = 8, A0 = -90, DA = 285 / FL, ST = 0.15, TOP = (FL - 1) * ST;   // the ring's flights: how many, where they start, how far round each goes, the step
  return {
    id: 'the-bend', zone: 0,
    name: 'The Bend',
    hint: 'Where this road ends, two roads bend away out of your slice. Hold Ø or J as you walk to keep a bend under you, and let go part-way round to face a way that lies on no axis. E picks up the block and sets it down. The teal plate moves everything teal.',
    lesson: 'There are more directions than axes. The fork was two roads in one place, the ring round the tower was one road in two places, and the only way back onto it was a jump at 45 degrees, between x and z.',
    signs: [{ at: [0,0.86,0], face: [0,-1,0], title: 'A road that bends',
      text: 'This road bends out of your slice, into the hidden direction. Hold [Ø] or [J] as you walk and you turn with it, so it stays under you. Let go part-way round and you can face a way that lies on no axis.' }],
    start: { at: [-1.6, 0, 0] },
    goal: [C[0], 0, C[1], TOP],
    pieces: [
      box([-3, 1], [-1, 1], [-1, 1], 0, { thick: 0.2, col: 'cream' }),                      // the first road
      // north road: a step, the second bend in two flights, two more steps, the lookout
      box([1 + B - HW, 1 + B + HW], [-0.7, 0.7], [B, NZ], 0.15),
      box([NX, 8.1], [-0.7, 0.7], [NZ + B - HW, NZ + B + HW], 0.6),
      box([8.1, L[0]], [-0.7, 0.7], [NZ + B - HW, NZ + B + HW], 0.75),
      box([L[0], L[1]], [-0.7, 0.7], [L[2], L[3]], 0.9, { col: 'cream' }),                   // the lookout
      // south road: the long straight to the foot of the ring
      box([NX, C[0]], [-0.7, 0.7], [-R - HW, -R + HW], 0),
      // the tower and the bridge that rises to it (it waits 2.5 m down)
      { c: [C[0], 0, C[1]], h: [1.0, 1.0, 1.0], top: TOP, bottom: -7, look: 'stone', col: 'cream' },
      box([C[0] - R, C[0] - 1.0], [-0.45, 0.45], [-0.45, 0.45], TOP - 2.5, { thick: 0.12, col: 'teal', look: undefined, name: 'bridge', gate: { when: 'teal', by: [0, 0, 0, 2.5], time: 1.5 } }),
      box([S[0] - 0.4, S[0] + 0.4], [-0.4, 0.4], [S[1] - 0.4, S[1] + 0.4], 0.6, { col: 'cream' }),   // the shard's pad
      // posts under the roads
      post(-2.8, 0.8, 0), post(-2.8, -0.8, 0), post(1 + B, (B + NZ) / 2, 0.15), post(8.1, NZ + B, 0.6), post(L[1] - 0.15, L[3] - 0.15, 0.9),
      post(10.0, -R, 0), post(14.0, -R, 0), post(S[0], S[1], 0.6),
    ],
    bodies: [
      // the fork: two quarter circles from the same place, one each way round through z
      arc(1, B, B, -HALF_PI, 0, 0),
      arc(1, -B, B, 0, HALF_PI, 0),
      arc(NX, NZ, B, 0.75 * Math.PI, Math.PI, 0.3), arc(NX, NZ, B, HALF_PI, 0.75 * Math.PI, 0.45),   // north road, second bend
      arc(NX, -B, B, -Math.PI, -HALF_PI, 0),                                                    // south road, second bend
      // the ring: eight flights, each a step above the last, counterclockwise from the south road; the first sinks under teal
      ring(A0, A0 + DA, 0, { col: 'teal', look: undefined, name: 'first flight', gate: { when: 'teal', by: [0, 0, 0, -3], time: 1.5 } }),
      ...Array.from({ length: FL - 1 }, (_, k) => ring(A0 + (k + 1) * DA, A0 + (k + 2) * DA, (k + 1) * ST)),
    ],
    plates: [{ id: 'teal', at: [14.0, 0, -R, 0], r: 0.45, col: 'teal' }],
    blocks: [{ at: [9.55, 0, 7.45, 1.25], col: 'mustard' }],
    checks: [[9.4, 0, NZ + B, 0.9], [10.0, 0, -R, 0]],
    shard: [S[0], 0, S[1], 1.9],
    solids: [
      { t: 'tiger', at: [4.5, 5.5, 0, 3.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
      { t: 'glome', at: [C[0], 0, C[1], 4.1], P: [0.35], col: ['mint', 'teal'], bob: 0.1 },
      { t: 'duo', at: [3, -5.5, -7, 2.4], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['violet', 'pink'], bob: 0.1 },
    ],
  };
})());
