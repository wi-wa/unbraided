'use strict';
// A portal you aim. The drop from the deck gives you about 14 m/s; the far portal throws
// you out with that speed along whatever direction its control sphere's marker points,
// any direction in four dimensions. The landing is 15 m away, half along x and half
// along z, so the throw has to lean both ways at once, and upward.
level({
  id: 'aim', zone: 1,
  name: 'Aim',
  hint: 'Step off the deck and the portal below hands you, at the speed you fall in with, to the ring out ahead. That ring faces wherever its sphere’s marker points, and the numbers top right are the marker while you hold it. The landing is not along any one axis; the globe shows the way to the beacon. You will fall as you fly, so aim above it.',
  lesson: 'A direction in four dimensions is four numbers. Yours needed some x, as much z, and more w than either: forward, sideways through the hidden direction, and up, all at once.',
  start: { at: [-1.0, 0, 0] },
  goal: [19.8, 0, 10.8],
  pieces: [
    { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 8, thick: 0.6, col: 'steel' },                 // the high deck
    { c: [4.6, 0, 0], h: [2.4, 2.0, 2.0], top: 0, thick: 0.6, col: 'hull' },                // the floor under it, with the way in
    { c: [19.8, 0, 10.8], h: [2.6, 2.6, 2.6], top: 3.0, thick: 0.6, col: 'steel' },         // the landing
  ],
  bodies: [
    { shape: 'glome', at: [-0.2, 1.0, 0, 8.75], P: [0.55], console: { id: 'aim', marker: [1, 0, 0, 0] } },
  ],
  portals: [
    { a: { at: [4.3, 0, 0, 0.4], n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: [9.0, 0, 0, 4.0], n: [1, 0, 0, 0], up: [0, 0, 0, 1], aim: 'aim' }, r: 1.6 },
  ],
  solids: [
    { t: 'c24', at: [12, 6, 3, 9], P: [0.9], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.1 },
  ],
});
