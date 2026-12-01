'use strict';
// A Mobius band, with nothing else around and no gravity: only the sticky strip. It runs
// round a loop (along the floor, up and over, back along the top, down again) and on the
// top straight it makes a half-twist. The goal is directly beneath your feet, on the
// other face -- which is the same face.
level({
  id: 'mobius', zone: 1,
  name: 'Möbius',
  hint: 'A Möbius band has only one side. The beacon is right under your feet, on the "other" face of the strip, and the only way there is all the way round. On the far straight the band twists: it will try to carry you off to one side, so steer to stay near its middle. The edges are kerbs; you cannot go over them.',
  lesson: 'One lap of a Möbius band brought you back to where you began, upside down, without ever crossing an edge. Half way along the twist the band was on edge and your up pointed sideways.',
  gravity: { type: 'wells' },
  start: { at: [0, 0, 0, -2.0], up: [0, 0, 0, 1] },
  goal: [0, 0, 0, -4.0],
  goalUp: [0, 0, 0, -1],
  bodies: [
    { shape: 'mobius', at: [0, 0, 0, 0], P: [3, 4, 1.5, 1.4, 0.2], sticky: true, col: 'teal' },
  ],
  solids: [
    { t: 'tess', at: [0, 6.5, 0, 0], P: [0.7, 0.7, 0.7, 0.7], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'] },
  ],
});
