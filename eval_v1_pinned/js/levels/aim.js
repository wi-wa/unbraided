'use strict';
// A portal you aim. Fall into the ring below the deck and you leave the far ring as fast as you fell
// in, along whatever direction its control sphere's marker points: any direction in four dimensions.
// A throw reaches furthest when it points as much up as out, and then it lands twice as far away as
// the height you fell (at the height of the ring). So the place you can reach is set by two things:
// where the marker points, and where you fall from.
//   The block lies on an island straight to the right of the far ring, as far as a fall from the deck
// reaches. The beacon's island is further, and as far along z as along x: the rails on the yard floor
// show it. To get there you need the higher fall from the top of the gold lift, and the lift rises
// only with the block on it, so the block has to come home from the first island, ride up, and come
// along through the ring to the second.
//
//  1. Take the sphere and push the marker a quarter turn right and half way up: (0, 0.71, 0, 0.71).
//  2. Walk off the end of the deck into the ring below: you are thrown onto the block's island.
//  3. Pick the block up.
//  4. Jump down into the yard, carry it to the mint lift and ride up to the deck.
//  5. Turn to look along z: the beacon's island is as far along z from the far ring as along x.
//  6. Take the sphere again: half along x, half along z, and as much up: (0.5, 0, 0.5, 0.71).
//  7. Stand on the gold lift and set the block on its plate: the lift rises.
//  8. At the top take the block again (the plate holds the lift up a few seconds).
//  9. Walk off the lift into the ring: the longer fall throws you twice as far, onto the beacon's island.
// 10. Set the block on the gold plate: a step rises beside the beacon's pedestal. Climb up to the beacon.
//
// The shard: on a pad straight along -z from the far ring, as far as a fall from the deck reaches.
{
  const pylon = (x, y, z, top, len = 4, col = 'slate') => ({ c: [x, y, z], h: [0.16, 0.16, 0.16], top, bottom: top - len, look: 'stone', col });
  const rail = (c, h, col) => ({ c, h, top: -5.42, bottom: -5.5, col });
  // a lift on a timetable: so long at the bottom, up, so long at the top, down
  const shuttle = (lo, hi, go, stay) => (b, ctx) => {
    const T = 2 * (go + stay), u = ((ctx.t % T) + T) % T;
    let k = u < stay ? 0 : u < stay + go ? (u - stay) / go : u < 2 * stay + go ? 1 : 1 - (u - 2 * stay - go) / go;
    k = k * k * (3 - 2 * k);
    b.c = [b.c0[0], b.c0[1], b.c0[2], lo + (hi - lo) * k];
  };
  const A = [9.0, 0, 0, 0.0];             // the far ring
  level({
    id: 'aim', zone: 1,
    name: 'Aim',
    hint: 'Fall into the ring below the deck and you leave the far ring at the speed you fell in, along wherever its sphere\'s marker points; the numbers top right are the marker while you hold it. A throw goes furthest when it points as much up as out. The gold lift rises only with you and the block both on it. The mint lift brings you up from the yard.',
    lesson: 'A direction in four dimensions is four numbers. The first island needed y and as much w; the beacon needed x and z equally, as much w as both together, and a fall twice as long. Where you land is the marker and the height you fall from, and nothing else.',
    signs: [{ at: [-2.65,1.05,0], face: [0,-1,0], title: 'Aiming a ring',
      text: 'Take the sphere with [E]. While you hold it, the heading panel shows its marker. Turn the marker and watch the far ring turn with it. Press [E] again to let go.' }],
    trees: [
      { at: [19, -2.3, -4, -5.5], size: 1.13, seed: 0.18, rot: [[0, 2, 0.08]] },
      { at: [16, -2.3, -4, -5.5], size: 1.02, seed: 0.66, rot: [[0, 2, 0.71]] }
    ],
    start: { at: [-3.0, 0, 0] },
    goal: [19.7, 0, 10.7],
    checks: [[-3.0, 0, 0, 0]],
    shard: [9, 0, -7.1, 0],
    pieces: [
      // the deck, and the gold lift at its east end (posts and a lintel show how high it goes)
      { c: [-1.9, 0, 0], h: [1.5, 1.0, 1.0], top: 0, thick: 0.2, col: 'steel' },
      { c: [0.3, 0, 0], h: [0.7, 1.45, 1.0], top: 0, thick: 0.2, col: 'mustard', name: 'lift', gate: { when: ['lb', 'lr'], by: [0, 0, 0, 3.0], time: 3 } },
      { c: [-0.48, 1.12, 0], h: [0.07, 0.07, 0.07], top: 4.9, bottom: -0.2, col: 'navy' },
      { c: [-0.48, -1.12, 0], h: [0.07, 0.07, 0.07], top: 4.9, bottom: -0.2, col: 'navy' },
      { c: [-0.48, 0, 0], h: [0.09, 1.2, 0.09], top: 5.05, thick: 0.15, col: 'mustard' },
      pylon(-1.9, 0.5, 0, -0.2, 5.3),
      // the ring in the floor sits in a collar on two legs; the far ring on a mast
      { c: [2.6, 1.45, 0], h: [1.4, 0.06, 0.06], top: -2.9, thick: 0.12, col: 'violet' },
      { c: [2.6, -1.45, 0], h: [1.4, 0.06, 0.06], top: -2.9, thick: 0.12, col: 'violet' },
      pylon(2.6, 1.45, 0, -3.0, 2.5), pylon(2.6, -1.45, 0, -3.0, 2.5),
      { c: [A[0], 0, 0], h: [0.12, 0.12, 0.12], top: -1.55, bottom: -5.5, look: 'stone', col: 'violet', name: 'mast' },
      // the yard, and on its floor the rails that measure where things are from the foot of the mast
      { c: [9.5, 4, 3], h: [12.5, 7, 10.5], top: -5.5, thick: 0.2, col: 'cream', name: 'yard' },   // (more than 2 m under the ring: a ring's throat lets you through floors)
      rail([13.7, 0, 0], [4.7, 0.05, 0.05], 'coral'), rail([18.4, 0, 4.7], [0.05, 0.05, 4.7], 'sky'), rail([9, 3.85, 0], [0.05, 3.85, 0.05], 'grass'),
      // the block's island, straight along +y from the far ring
      { c: [9, 7.7, 0], h: [1.3, 1.7, 1.3], top: -0.8, thick: 0.2, col: 'steel' },
      pylon(9, 7.7, 0, -1.0, 4.5),
      // the beacon's island: half along x, half along z; the pedestal, and the step the gold plate raises
      { c: [18.4, 0, 9.4], h: [2.0, 2.0, 2.0], top: -0.8, thick: 0.2, col: 'steel' },
      pylon(18.4, 0, 9.4, -1.0, 4.5),
      { c: [19.7, 0, 10.7], h: [0.45, 0.45, 0.45], top: 0.9, bottom: -0.8, col: 'navy' },
      { c: [18.85, 0, 10.7], h: [0.4, 0.45, 0.45], top: -0.85, thick: 0.7, col: 'mustard', name: 'step', gate: { when: 'g', by: [0, 0, 0, 0.9], time: 1.5 } },
      // the shard's pad, straight along -z
      { c: [9, 0, -7.1], h: [0.8, 0.8, 0.8], top: -0.8, thick: 0.2, col: 'steel' },
      pylon(9, 0, -7.1, -1.0, 4.5),
    ],
    plates: [
      { id: 'lb', at: [0.3, 1.05, 0, 0], r: 0.35, only: 'block', hold: 6, ride: 'lift', col: 'mustard' },
      { id: 'lr', at: [0.3, -0.45, 0, 0], r: 0.4, only: 'player', ride: 'lift', col: 'mustard' },
      { id: 'g', at: [17.4, 1.1, 8.6, -0.8], r: 0.45, only: 'block', col: 'mustard' },
    ],
    blocks: [{ at: [9, 8.6, 0, -0.5], size: 0.3, col: 'mustard' }],
    bodies: [
      { shape: 'glome', at: [-1.6, 0.8, 0, 0.45], P: [0.35], col: 'violet', console: { id: 'aim', marker: [1, 0, 0, 0] } },
      { shape: 'box', at: [-1.9, -1.75, 0, -0.1], P: [0.6, 0.6, 0.6, 0.1], col: 'mint', name: 'mint lift', drive: shuttle(-5.6, -0.1, 3, 3.5) },
    ],
    portals: [
      { a: { at: [2.6, 0, 0, -3.0], n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: A, n: [1, 0, 0, 0], up: [0, 0, 0, 1], aim: 'aim' }, r: 1.3 },
    ],
    solids: [
      { t: 'c24', at: [4, -6, 6, 4.5], P: [0.9], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.1 },
      { t: 'duo', at: [15, 9, -5, 3.5], P: [0.8, 0.8], rot: [[0, 2, 0.7], [1, 3, 0.5]], spin: [[0, 1, 0.2]], col: ['mint', 'navy'], bob: 0.1 },
    ],
  });
}
