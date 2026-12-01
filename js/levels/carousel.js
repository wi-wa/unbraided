'use strict';
// A machine to steer. The big ring turns steadily in the plane across its axle. The glome
// beside you is its control panel: a unit sphere of directions, with a pink marker showing
// where the axle points. Push the marker to tip the ring into the hidden direction, then ride.
level({
  id: 'carousel', zone: 1,
  name: 'Carousel',
  hint: 'The ring ahead turns in the x-y plane and goes nowhere useful. The sphere beside you sets its axle: stand by it, press E, and push the pink marker (K L, J Ø, I M, W S) off the z axis onto the y axis. Press E again, step onto the ring and let it carry you round through z.',
  lesson: 'The ring always turned in the plane across its axle. With the axle along z that plane was x-y, the one you could see; with the axle along y it became x-z, and riding it carried you through the hidden direction.',
  start: { at: [-2.0, -0.3, 0] },
  goal: [6.5, 0, 7.2],
  pieces: [
    { c: [-0.8, 0, 0], h: [2.2, 1.6, 1.4], top: 0, col: 'steel' },
    { c: [6.5, 0, 6.7], h: [1.5, 1.5, 1.5], top: 0, col: 'steel' },
  ],
  bodies: [
    { shape: 'glome', at: [-1.2, 1.0, 0, 0.75], P: [0.55], console: { id: 'axle', marker: [0, 0, 1, 0] } },
    { shape: 'ring', at: [6.5, 0, 0, -0.2], P: [4.5, 1.0, 1.0, 0.2], mech: { console: 'axle', spin: 0.3, slew: 0.8 }, col: ['steel', 'hull'] },
  ],
  solids: [
    { t: 'duo', at: [6.5, 0, 0, 0.9], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
  ],
});
