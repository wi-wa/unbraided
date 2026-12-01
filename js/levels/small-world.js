'use strict';
// Gravity that points inward. You stand on a planet 6 m across: down is toward its centre
// wherever you are, and its surface has three directions to walk in. A moon hangs off in
// the hidden direction, and a second moon beyond that in another; each is a jump away,
// but only from the right spot.
level({
  id: 'small-world', zone: 2,
  name: 'Small World',
  hint: 'Down is toward the middle of this little planet, wherever you stand on it. A moon is off along z: turn to face it (Ø), walk round until it is overhead, and jump hard (hold Space). From that moon a second one is in reach, off along y. The beacon is on the far side of the second.',
  lesson: 'Your up turned all the way round, twice, and nothing told you which way was w. On a planet in 4D the ground has three directions and the sky has one.',
  gravity: { type: 'wells' },
  start: { at: [0, 0, 0, 5] },
  goal: [0, 10.5, 9.6, 0],
  bodies: [
    { shape: 'glome', at: [0, 0, 0, 0], P: [3.2], gravity: { g0: 7, soi: 8.5 }, col: ['moss', 'sky'], name: 'planet' },
    { shape: 'glome', at: [0, 0, 9.6, 0], P: [1.8], gravity: { g0: 5, soi: 5.6 }, col: ['rock', 'slate'], name: 'moon' },
    { shape: 'glome', at: [0, 7.5, 9.6, 0], P: [1.5], gravity: { g0: 5, soi: 5.0 }, col: ['coral', 'cream'], name: 'far moon' },
  ],
  solids: [
    { t: 'tsph', at: [6.5, 3.0, -4.0, 2.0], P: [1.0, 0.33], rot: [[0, 3, 0.5]], col: ['teal', 'cream'], bob: 0.1 },
  ],
});
