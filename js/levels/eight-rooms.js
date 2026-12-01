'use strict';
// The surface of a hypercube: eight cubic rooms, each touching six others. Everything is
// sticky, so walking over a ridge puts you in the next room with your up turned a quarter
// round. Most ridges are fenced. From the start room (w+) the way on is through the ridge
// you cannot see; the last ridge is gated, and its plate is in a room off to one side.
//   w+ -> z+ -> x- -> y- (plate) -> x- -> w-        dead ends: y+ (from w+), z- (from x-)
level({
  id: 'eight-rooms', zone: 2,
  name: 'Eight Rooms',
  hint: 'You are standing on a hypercube. Its surface is eight cubic rooms, one facing each way along each axis, and your up (the fourth number, top right, and the colour underfoot) says which room you are in. Each room touches six others; most of the ways through are fenced. The beacon is in the room opposite this one.',
  lesson: 'Eight cubes, each joined to six neighbours and facing away from the one it never touches. You started on w+ and finished on w-: the only room you could not walk straight into.',
  gravity: { type: 'wells' },
  start: { at: [0, 0, 0, 5], up: [0, 0, 0, 1] },
  goal: [0, 0, 0, -5],
  goalUp: [0, 0, 0, -1],
  bodies: [
    { shape: 'rtess', at: [0, 0, 0, 0], P: [3, 3, 3, 3, 0.8], sticky: true, name: 'hypercube' },
  ].concat(rooms(3, 0.8, ['w+ z+', 'z+ x-', 'x- y-', 'x- w-', 'w+ y+', 'x- z-'], [{ ridge: 'x- w-', when: 'a', col: 'pink' }])),
  plates: [{ id: 'a', at: [0, -3, 0, 0], up: [0, -1, 0, 0], latch: true, sticky: true, col: 'pink' }],
  solids: [
    { t: 'c16', at: [9, 6, -5, 4], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
  ],
});
