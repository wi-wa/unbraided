'use strict';
// Everything. A planet whose far side (along z) carries a portal; the portal opens onto a
// station deck with a control sphere and a ring; the ring, tipped the right way, carries
// you to a tesseract with the beacon on it.
level({
  id: 'tesseract', zone: 2,
  name: 'Tesseract',
  hint: 'Walk round the planet to the portal on its z side. Beyond it, a control sphere and a ring: the tesseract you want is off along z from the ring, so tip the ring into the x-z plane and ride it there.',
  lesson: 'A planet, a portal, a machine, and a hypercube to stand on. That is the whole game so far.',
  gravity: { type: 'wells' },
  start: { at: [0, 0, 0, 5] },
  goal: [36.5, 0, 6.7, 1],
  goalUp: [0, 0, 0, 1],
  bodies: [
    { shape: 'glome', at: [0, 0, 0, 0], P: [3.2], gravity: { g0: 7, soi: 8.0 }, col: ['moss', 'sky'], name: 'planet' },
    // the station: everything on it is sticky, because out here nothing else holds you down
    { shape: 'box', at: [28.5, 0, 0, -0.3], P: [2.9, 1.6, 1.4, 0.3], sticky: true, col: 'teal' },
    { shape: 'glome', at: [27.6, 1.0, 0, 0.75], P: [0.55], console: { id: 'axle', marker: [0, 0, 1, 0] } },
    { shape: 'ring', at: [36.5, 0, 0, -0.2], P: [4.5, 1.0, 1.0, 0.2], mech: { console: 'axle', spin: 0.3, slew: 0.8 }, sticky: true, look: 'machine', col: ['steel', 'hull'] },
    { shape: 'tess', at: [36.5, 0, 6.4, -1.2], P: [1.2, 1.2, 1.2, 1.2], sticky: true, look: 'scenery', col: ['coral', 'cream'], name: 'tesseract' },
  ],
  portals: [
    // on the planet's +z side, standing up out of the ground; its partner at the end of the station deck
    { a: { at: [0, 0, 4.3, 0], n: [-1, 0, 0, 0], up: [0, 0, 1, 0] }, b: { at: [26.2, 0, 0, 1.1], n: [1, 0, 0, 0], up: [0, 0, 0, 1] }, r: 1.0 },
  ],
  solids: [
    { t: 'c24', at: [14, 6, 3, 3], P: [0.9], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'] },
  ],
});
