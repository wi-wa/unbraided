'use strict';
// A Klein bottle: a tube joined to itself with a half-turn, which takes four dimensions
// to do without passing through itself. Made into ground it is a sheet with one side.
// Where you stand, the sheet is a flat ring (in x and z) carried round a big circle (in x
// and y); what you see of it is two roads, an outer and an inner, running round side by
// side. They are one piece: the ring joins them through the direction you cannot see.
// Three walls each close one of the two roads, so you must change roads four times on the
// way round -- and when you get back, you are on the other face.
level({
  id: 'klein', zone: 2,
  name: 'Klein Bottle',
  hint: 'This sheet has only one side: the beacon is on the other face of the ground under your feet, a whole lap away. You are on the outer of two ring roads. Each wall closes one road only. The roads join through the hidden direction: turn Ø or J a quarter and you will see the little ring that links them. Walk round it, then turn back.',
  lesson: 'You came back to where you started, on the other face, and you never crossed an edge. On the way your up swung through z and your hidden direction through w: the sheet turned over, and you with it.',
  gravity: { type: 'wells' },
  start: { at: [6.5, 0, 0, 1.5], up: [0, 0, 0, 1], F: [0, 1, 0, 0], R: [-1, 0, 0, 0] },
  goal: [6.5, 0, 0, -1.5],
  goalUp: [0, 0, 0, -1],
  bodies: [
    { shape: 'klein', at: [0, 0, 0, 0], P: [5, 1.5, 0.7, 0.2], sticky: true, col: 'violet' },
    // walls across one road each: thin along the way round, 1.3 either side of the road's
    // middle, right across the hidden direction, and standing out of both faces
    { shape: 'box', at: [0, 6.3, 0, 0], P: [0.2, 1.3, 2.5, 1.0], frame: [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0.70710678, 0.70710678], [0, 0, -0.70710678, 0.70710678]], look: 'wall', col: 'slate', name: 'wall' },       // a quarter round: outer road
    { shape: 'box', at: [-3.7, 0, 0, 0], P: [0.2, 1.3, 2.5, 1.0], frame: [[0, -1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1], [0, 0, -1, 0]], look: 'wall', col: 'slate', name: 'wall' },      // half way: inner road
    { shape: 'box', at: [0, -6.3, 0, 0], P: [0.2, 1.3, 2.5, 1.0], frame: [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -0.70710678, 0.70710678], [0, 0, -0.70710678, -0.70710678]], look: 'wall', col: 'slate', name: 'wall' },    // three quarters: outer road
  ],
  solids: [
    { t: 'glome', at: [0, 0, 0, 0], P: [1.0], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'] },
  ],
});
