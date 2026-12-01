'use strict';
// Sticky ground, and three bends, each in a different plane. A studded quarter-pipe takes
// you from the floor onto a wall, where "up" is -x. There the road bends inside the wall,
// from climbing (+w) to heading along z. Then it climbs again, out of that wall onto one
// that faces the direction that was hidden when you set out: you finish with -z as your up.
level({
  id: 'up-the-wall', zone: 1,
  name: 'Up the Wall',
  hint: 'The studded road is sticky: it holds your feet and your "up" turns with it. Walk up the curve onto the wall and keep going. Up there the road bends into the hidden direction, so turn with it (J or Ø); then it climbs once more. Its edges are kerbs: you cannot step off them.',
  lesson: 'You finished standing on a wall with -z over your head: the direction that was hidden when you set out. Up was x for a while, w became just another way to walk, and none of your four directions ended where it began.',
  start: { at: [-2.0, 0, 0] },
  goal: [0.2, 0, 7.0, 6],
  goalUp: [0, 0, -1, 0],
  pieces: [
    { c: [-0.5, 0, 0], h: [2.5, 1.3, 1.3], top: 0, col: 'steel' },
  ],
  bodies: [
    // floor -> wall: bends in the x-w plane, inner face of radius 3 centred 3 m above the floor
    { shape: 'arc', at: [2, 0, 0, 3], P: [3.2, -HALF_PI, 0, 1.3, 1.3, 0.2], sticky: true },
    // on the wall x = 5: bends in the w-z plane (its local x is world w, its local w is world z)
    { shape: 'arc', at: [5.2, 0, 3, 3], P: [3, -HALF_PI, 0, 1.3, 0.2, 1.3], frame: [[0, 0, 0, 1], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]], sticky: true },
    // a short deck along z, still on that wall
    { shape: 'box', at: [5.2, 0, 4.0, 6], P: [0.2, 1.3, 1.0, 1.3], sticky: true },
    // wall -> the next wall: bends in the z-x plane (its local x is world z, its local w is world -x)
    { shape: 'arc', at: [2, 0, 5, 6], P: [3.2, -HALF_PI, 0, 1.3, 1.3, 0.2], frame: [[0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1], [-1, 0, 0, 0]], sticky: true },
    // and the last deck, whose face looks back along -z
    { shape: 'box', at: [0.5, 0, 8.2, 6], P: [1.5, 1.3, 0.2, 1.3], sticky: true },
  ],
  solids: [
    { t: 'c24', at: [-2.5, 4.5, 2.0, 4.5], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
  ],
});
