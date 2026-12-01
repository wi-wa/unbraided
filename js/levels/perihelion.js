'use strict';
// Four rings round a star, one inside the next. Each turns in a plane of two axes; two of
// them come within a step of each other only where their planes share an axis. Three
// spheres steer them, each one two rings at once: pushing a marker from one axis to another
// exchanges those two axes in both rings it holds. So fixing one pair unfixes its neighbour.
// The pad hangs over the y axis, the station sits on z, and the way down is
//   pad -(y)- ring 1 - ring 2 - ring 3 - ring 4 -(z)- station.
// Two rings in the same plane are no use to each other: one lies straight under the other,
// a ring's width out of reach. So each ring must share exactly one axis with the next.
// Start: 1 z·w, 2 x·y, 3 x·z, 4 y·w, markers all on x. Shortest solution is five pushes
// (found by search over all 82,944 states; no start is further from a solution):
//   first x>y, first y>z, second x>y, third x>z, third z>y  ->  y·w, y·z, x·z, z·w
// and the first of those moves no ring at all: it only puts the marker where it is needed.
level({
  id: 'perihelion', zone: 2,
  name: 'Perihelion',
  hint: 'The station is the plate closest to the star, on the z axis. Four rings lead down to it, and the list top right gives the plane each one turns in. Two rings pass within a step of each other only on an axis that both planes have, and only if they have just the one in common: two rings in the same plane never meet. You are hanging over the y axis. Each sphere holds two rings: moving its marker from one axis to another exchanges those two axes in both. A drop from one ring to the next is survivable. Fall further than that toward the star and you burn.',
  lesson: 'A plane is two axes out of four. Two planes with an axis in common meet along it; two with none in common, like x·y and z·w, meet only at the star. You built a chain where every link shared exactly one axis with the next.',
  gravity: { type: 'wells' }, boom: 18,
  start: { at: [0, -15.8, 0, 0], up: [0, -1, 0, 0], F: [0, 0, 1, 0], pitch: -0.85 },
  goal: [0, 1.5, 4.6, 0], goalUp: [0, 0, 1, 0],
  bodies: [
    { shape: 'glome', at: [0, 0, 0, 0], P: [2.0], gravity: { g0: 12, r0: 16, soi: 28, core: 3.0, corona: 9.0, maxFall: 9.8 }, look: 'sun', name: 'star' },
    { shape: 'ring', at: [0, 0, 0, 0], P: [12.8, 0.2, 1.3, 1.3], mech: { link: true, console: ['p'], spin: 0.055, slew: 0.6, plane: [[0, 0, 1, 0], [0, 0, 0, 1]] }, look: 'rail', col: ['steel', 'hull'], name: 'ring 1' },
    { shape: 'ring', at: [0, 0, 0, 0], P: [10.4, 0.2, 1.3, 1.3], mech: { link: true, console: ['p', 'q'], spin: -0.07, slew: 0.6, plane: [[1, 0, 0, 0], [0, 1, 0, 0]] }, look: 'rail', col: ['teal', 'navy'], name: 'ring 2' },
    { shape: 'ring', at: [0, 0, 0, 0], P: [8.0, 0.2, 1.3, 1.3], mech: { link: true, console: ['q', 'r'], spin: 0.09, slew: 0.6, plane: [[1, 0, 0, 0], [0, 0, 1, 0]] }, look: 'rail', col: ['mustard', 'hull'], name: 'ring 3' },
    { shape: 'ring', at: [0, 0, 0, 0], P: [5.6, 0.2, 1.3, 1.3], mech: { link: true, console: ['r'], spin: -0.125, slew: 0.6, plane: [[0, 1, 0, 0], [0, 0, 0, 1]] }, look: 'rail', col: ['coral', 'hull'], name: 'ring 4' },
    { shape: 'box', at: [0, -15.6, 0, 0], P: [2.2, 0.2, 2.2, 2.2], look: 'metal', col: 'hull', name: 'pad' },
    { shape: 'glome', at: [-1.4, -16.3, 1.3, 0], P: [0.45], console: { id: 'p', marker: [1, 0, 0, 0], snap: true }, name: 'first sphere' },
    { shape: 'glome', at: [0, -16.3, 1.3, 0], P: [0.45], console: { id: 'q', marker: [1, 0, 0, 0], snap: true }, name: 'second sphere' },
    { shape: 'glome', at: [1.4, -16.3, 1.3, 0], P: [0.45], console: { id: 'r', marker: [1, 0, 0, 0], snap: true }, name: 'third sphere' },
    { shape: 'box', at: [0, 0, 3.35, 0], P: [3.2, 3.2, 0.15, 3.2], look: 'metal', col: 'hull', name: 'station' },
  ],
  solids: [
    { t: 'c16', at: [-12, 9, 12, 9], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
  ],
});
