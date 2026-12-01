'use strict';
// The inside of a hypercube: seven of its eight walls (the +y one is a window). Any wall
// can be the floor. A sphere's marker points down; move it and you fall, straight, to the
// wall it points at. Falling to the opposite wall keeps your place on it. Falling to a
// neighbouring wall slides you along the old floor to the edge the two share.
//   The beacon is in a pen on the w+ wall, above floor point (4, 0, -3). The only way in is
//   to stand under it and fall up, and that spot is beyond a fence across the floor:
//   sphere 1: down to +x (you land on the fence's side; step off it), walk to the middle
//   of that wall; sphere there: down to -w again, which drops you beyond the fence; find
//   the sphere at z = -3; down to +w.
level({
  id: 'which-way-is-down', zone: 2,
  name: 'Which Way Is Down',
  hint: 'You are inside a hypercube: seven walls and a window. Any wall can be the floor. A sphere’s marker points down: move it to another axis and that is the way you fall, in a straight line. The beacon is on the wall over your head, fenced in on every side you could walk up to.',
  lesson: 'Falling to the wall opposite kept your place: that is how you got inside a pen with no gate. Falling to a wall next door slid you along the old floor to the corner, which is how you got past a fence that crossed the whole floor.',
  gravity: { type: 'dir', down: [0, 0, 0, -1], g: 12.5 }, theme: undefined,
  start: { at: [-4, 0, 0, -6], up: [0, 0, 0, 1] },
  goal: [4, 0, -3, 6], goalUp: [0, 0, 0, -1],
  bodies: [
    { shape: 'box', at: [0, 0, 0, -6.25], P: [6.5, 6.5, 6.5, 0.25], look: 'stone', col: 'mustard', name: 'wall w-' },
    { shape: 'box', at: [0, 0, 0, 6.25], P: [6.5, 6.5, 6.5, 0.25], look: 'stone', col: 'cream', name: 'wall w+' },
    { shape: 'box', at: [6.25, 0, 0, 0], P: [0.25, 6.5, 6.5, 6.5], look: 'stone', col: 'coral', name: 'wall x+' },
    { shape: 'box', at: [-6.25, 0, 0, 0], P: [0.25, 6.5, 6.5, 6.5], look: 'stone', col: 'brick', name: 'wall x-' },
    { shape: 'box', at: [0, -6.25, 0, 0], P: [6.5, 0.25, 6.5, 6.5], look: 'stone', col: 'mint', name: 'wall y-' },
    { shape: 'box', at: [0, 0, 6.25, 0], P: [6.5, 6.5, 0.25, 6.5], look: 'stone', col: 'sky', name: 'wall z+' },
    { shape: 'box', at: [0, 0, -6.25, 0], P: [6.5, 6.5, 0.25, 6.5], look: 'stone', col: 'navy', name: 'wall z-' },
    // a fence right across the floor
    { shape: 'box', at: [0, 0, 0, -5.0], P: [0.15, 6.0, 6.0, 1.0], look: 'wall', col: 'slate', name: 'fence' },
    // the pen on the far wall: closed on all six of its sides
    { shape: 'box', at: [2.2, 0, -3, 5.2], P: [0.12, 1.8, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
    { shape: 'box', at: [5.8, 0, -3, 5.2], P: [0.12, 1.8, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
    { shape: 'box', at: [4, 1.8, -3, 5.2], P: [1.8, 0.12, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
    { shape: 'box', at: [4, -1.8, -3, 5.2], P: [1.8, 0.12, 1.8, 0.8], look: 'wall', col: 'slate', name: 'pen' },
    { shape: 'box', at: [4, 0, -1.2, 5.2], P: [1.8, 1.8, 0.12, 0.8], look: 'wall', col: 'slate', name: 'pen' },
    { shape: 'box', at: [4, 0, -4.8, 5.2], P: [1.8, 1.8, 0.12, 0.8], look: 'wall', col: 'slate', name: 'pen' },
    // spheres: one by the start, one under the pen, one in the middle of every other wall
    { shape: 'glome', at: [-4, 1.1, 0, -5.45], P: [0.5], console: { id: 'g1', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [4, 0.9, -3, -5.45], P: [0.5], console: { id: 'g2', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [5.45, 0, 0, 0], P: [0.5], console: { id: 'g3', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [-5.45, 0, 0, 0], P: [0.5], console: { id: 'g4', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [0, -5.45, 0, 0], P: [0.5], console: { id: 'g5', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [0, 0, 5.45, 0], P: [0.5], console: { id: 'g6', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [0, 0, -5.45, 0], P: [0.5], console: { id: 'g7', marker: [0, 0, 0, -1], snap: true, gravity: true } },
    { shape: 'glome', at: [0, 0, 0, 5.45], P: [0.5], console: { id: 'g8', marker: [0, 0, 0, -1], snap: true, gravity: true } },
  ],
});
