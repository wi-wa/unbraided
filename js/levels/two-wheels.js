'use strict';
// Two wheels round one star. The outer ring turns in the x-y plane, the inner one in z-w:
// two planes with no direction in common, which only four dimensions have room for. Each
// ring is the other's axle, and every point of one is the same distance from every point
// of the other, so nothing you do on the outer ring brings the inner one nearer. The
// control sphere tips the inner ring: pushing its marker onto a direction makes the ring
// give that direction up and take the one the marker left. Give up w for x (or y) and the
// rings cross on that axis, the inner one passing 2.4 m beneath the outer one; and it
// still has z, where the station is. Give up z instead and you can board it, but it will
// never pass the station again.
// Down is toward the star wherever you are, so you ride on a ring's outer face and get from
// ring to ring by stepping off the side and falling. The star itself is the only way to lose.
level({
  id: 'two-wheels', zone: 2,
  name: 'Two Wheels',
  hint: 'Two rings turn about one star. Fall into it, or fall toward it further than from one ring to the next, and you start again. The outer ring turns in x·y, the inner one in z·w. Those planes share no direction, so every point of one ring stays the same distance from every point of the other. The sphere beside you holds the inner ring’s axle: push its marker onto a direction and the ring gives that direction up, taking the one the marker left. Make the rings share a direction without losing the one the beacon is in. Then ride, and step off the side of your ring where the other passes beneath.',
  lesson: 'In three dimensions two rings about one centre always share a line, and that is where they can touch. In four, x·y and z·w share nothing at all. You traded one of the inner ring’s directions for one of the outer ring’s, they met on that axis, and the inner ring still had z to carry you to the station.',
  gravity: { type: 'wells' },
  boom: 14,
  start: { at: [0, -11.318, -2.543, 0], up: [0, -0.9757, -0.2192, 0], F: [0, 0, 1, 0], pitch: -0.85 },
  goal: [0, 1.5, 5.7, 0],
  goalUp: [0, 0, 1, 0],
  bodies: [
    { shape: 'glome', at: [0, 0, 0, 0], P: [2.0], gravity: { g0: 12, r0: 9, soi: 22, core: 3.0, corona: 8.4, maxFall: 9.8 }, look: 'sun', name: 'star' },
    // rails: 2 m wide both ways across, ridden on the outer face
    { shape: 'ring', at: [0, 0, 0, 0], P: [10.4, 0.2, 1.2, 1.2], mech: { spin: 0.09 }, look: 'rail', col: ['steel', 'hull'], name: 'outer ring' },
    { shape: 'ring', at: [0, 0, 0, 0], P: [7.3, 0.2, 1.2, 1.2], mech: { console: 'inner', spin: 0.13, slew: 0.6, plane: [[0, 0, 1, 0], [0, 0, 0, 1]] },
      look: 'rail', col: ['teal', 'navy'], name: 'inner ring' },
    // the platform you start on, level with the outer ring and beside it along -z, and its control sphere
    { shape: 'box', at: [0, -10.147, -2.28, 0], P: [1.6, 0.2, 1.1, 1.0], frame: [[1, 0, 0, 0], [0, 0.9757, 0.2192, 0], [0, -0.2192, 0.9757, 0], [0, 0, 0, 1]], look: 'metal', col: 'hull', name: 'platform' },
    { shape: 'glome', at: [0.9, -10.942, -3.074, 0], P: [0.5], console: { id: 'inner', marker: [1, 0, 0, 0] } },
    // the station: a plate facing away from the star on its z side, under where the inner ring passes
    { shape: 'box', at: [0, 0, 4.45, 0], P: [3.2, 3.2, 0.15, 3.2], look: 'metal', col: 'hull', name: 'station' },
  ],
  solids: [
    { t: 'c16', at: [-9, 5, 8, 6], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
  ],
});
