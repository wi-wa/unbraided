'use strict';
// Three earlier ideas, each doing something it did not do in its own level. A ring that turns in
// the plane across its axle (its sphere is on the start deck); a portal whose far end faces
// wherever its sphere's marker points; and a block. But the portal's sphere rides on the ring,
// and it is fixed to it: as the ring turns, the marker turns with it, and the far end of the
// portal swings round. A turning ring in four dimensions leaves a whole plane alone, not just
// its axle: the axle and the direction the ring does not reach into (here w, up). Only a marker
// in that plane holds still.
//
// The ring touches the start deck at its -x point whichever way it lies. Lying in x-y (axle z,
// as it starts) it goes nowhere useful; tipped into x-z (axle y) it also touches the foot of
// the tower, which is off along z, the hidden direction (turn Ø on the start deck and you see
// the tower's foot and its ramp). The ramp climbs to a high deck; beyond its end, far below, is
// the near end of the portal. The far end hangs off to the side,
// and the beacon is in a cage on a deck off along +y from it: along the axle of the tipped ring.
//
//  1. Turn through the hidden direction (Ø) to find the tower, its ramp and high deck, and the
//     portal below the end of the deck.
//  2. At the sphere on the start deck push the ring's axle from z onto y: the ring tips into
//     the x-z plane.
//  3. Step onto the ring. Walk along it to the sphere that rides on it.
//  4. Take the sphere. Watch the far portal: it swings round with the ring. Push the marker into
//     the plane that holds still, along +y and up, half and half (the numbers top right
//     show it); there it stays.
//  5. Ride the ring round to the tower's foot and step off (a checkpoint).
//  6. Take the block that waits there.
//  7. Carry it up the ramp to the high deck.
//  8. Step off the end of the deck: you fall six metres into the portal and come out of its far
//     end with all that speed, block and all, and fly along +y onto the deck with the cage.
//  9. Set the block on the plate: the cage opens.
// 10. Walk in to the beacon.
//
// Why nothing shorter works: the tower's foot is four metres from the ring while the ring lies
// in x-y, and nothing else comes near it. A marker set before the ring is tipped is turned by
// the tipping; any marker with a part in the ring's own plane keeps swinging, and the cage deck
// is along y, so only an aim in the still plane gets there. The portal needs the fall from the
// top of the tower to throw you that far (nothing lower comes near it), and the cage takes the
// block, which can only reach the cage deck in your arms, through the portal.
//
// The shard hangs just off the far end of the portal, on the mirror throw: along -y and up.
{
  const C = [5.5, 0, 0, -0.15], R = 4.4;                 // the ring's centre and radius
  const deck = (c, h, top, col) => ({ c, h, top, thick: 0.2, look: 'metal', col });
  const strut = (at, len) => ({ shape: 'box', at: [at[0], at[1], at[2], at[3] - len], P: [0.06, 0.06, 0.06, len], look: 'scenery', col: ['hull', 'steel'] });
  // the ramp and high deck stand over the west end of the tower's foot, where you see them from the start deck;
  // the portal, its far end and the cage deck are east of the high deck
  const TX = -1.0, PX = TX + 2.9, A = [PX, 0, 14.8, -2.0], B = [PX, -4.5, 14.8, 3.5], FY = 9.2;
  // the ramp: its top face runs from (z 8, w 0) up to (z 14, w 4)
  const rz = 6 / Math.hypot(6, 4), rw = 4 / Math.hypot(6, 4);
  const rampFrame = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, rz, rw], [0, 0, -rw, rz]];
  let last = null;                                        // the ring's pose a step ago

  level({
    id: 'tesseract', zone: 2,
    name: 'Tesseract',
    hint: 'The ring beside you turns in the plane across its axle; the sphere on this deck sets the axle. The other sphere rides on the ring. It aims the far end of the portal below the tower, and it is fixed to the ring: as the ring turns, its marker turns too, and the portal with it. The beacon is shut in a cage that opens while its plate holds the block. A portal keeps your speed, and whatever you carry.',
    lesson: 'A ring turning in four dimensions leaves a whole plane alone: its axle and the one direction it never reaches into. Tipped into x-z, the ring left y and w where they were, so a marker along y and up stayed put while everything else went round. The ring was a road and a turntable at once, and the portal kept both the speed of your fall and the block in your arms.',
    start: { at: [-1.8, 0, 0] },
    goal: [PX, FY + 2.4, 14.8, 2.0],
    pieces: [
      deck([-1.0, 0, 0], [1.3, 1.4, 1.4], 0, 'steel'),                  // the start deck; the ring touches its +x edge
      deck([2.55, 0, 6.6], [4.55, 1.4, 1.4], 0, 'steel'),               // the tower's foot: the ring touches its east end
      deck([TX, 0, 14.8], [0.9, 0.9, 0.8], 4.0, 'steel'),               // the high deck
      deck([PX, FY, 14.8], [2.0, 3.2, 2.0], 2.0, 'steel'),              // the cage deck
    ],
    bodies: [
      { shape: 'glome', at: [-0.6, 1.0, 0, 0.75], P: [0.45], console: { id: 'axle', marker: [0, 0, 1, 0], snap: true }, name: 'axle sphere' },
      { shape: 'ring', at: C, P: [R, 0.8, 0.8, 0.15], mech: { console: 'axle', spin: 0.25, slew: 0.8 }, sticky: true, look: 'machine', col: ['steel', 'hull'], name: 'wheel' },
      // the sphere that aims the portal, on a post on the ring's outer side; and the ring's hub and spokes
      { shape: 'glome', at: [C[0], R + 0.55, 0, 0.7], P: [0.4], console: { id: 'aim', marker: [1, 0, 0, 0] }, ride: 'wheel', solid: false, name: 'aim sphere' },
      { shape: 'box', at: [C[0], R + 0.55, 0, 0.15], P: [0.04, 0.04, 0.04, 0.2], ride: 'wheel', ghost: true, look: 'scenery', col: ['hull', 'steel'], name: 'post' },
      { shape: 'glome', at: C, P: [0.5], ghost: true, look: 'machine', col: ['hull', 'steel'], name: 'hub' },
      { shape: 'box', at: C, P: [3.65, 0.05, 0.05, 0.05], ride: 'wheel', ghost: true, look: 'machine', col: ['steel', 'hull'], name: 'spoke' },
      { shape: 'box', at: C, P: [0.05, 3.65, 0.05, 0.05], ride: 'wheel', ghost: true, look: 'machine', col: ['steel', 'hull'], name: 'spoke' },
      // the ramp up the tower, with a handrail each side
      { shape: 'box', at: [TX, 0, 11 + 0.06 * rw, 2 - 0.06 * rz], P: [0.8, 0.8, 3.61, 0.06], frame: rampFrame, look: 'metal', col: 'steel', name: 'ramp' },
      { shape: 'box', at: [TX, 0.84, 11 - 0.9 * rw, 2 + 0.9 * rz], P: [0.03, 0.03, 3.61, 0.03], frame: rampFrame, look: 'rail', col: 'hull', name: 'rail' },
      { shape: 'box', at: [TX, -0.84, 11 - 0.9 * rw, 2 + 0.9 * rz], P: [0.03, 0.03, 3.61, 0.03], frame: rampFrame, look: 'rail', col: 'hull', name: 'rail' },
      // the cage at the far end of its deck: four walls, a back and a roof, and a door facing the landing
      { shape: 'box', at: [PX - 0.95, FY + 2.4, 14.8, 3.1], P: [0.04, 0.8, 0.95, 1.1], look: 'wall', col: 'slate', name: 'cage' },
      { shape: 'box', at: [PX + 0.95, FY + 2.4, 14.8, 3.1], P: [0.04, 0.8, 0.95, 1.1], look: 'wall', col: 'slate', name: 'cage' },
      { shape: 'box', at: [PX, FY + 2.4, 13.85, 3.1], P: [0.95, 0.8, 0.04, 1.1], look: 'wall', col: 'slate', name: 'cage' },
      { shape: 'box', at: [PX, FY + 2.4, 15.75, 3.1], P: [0.95, 0.8, 0.04, 1.1], look: 'wall', col: 'slate', name: 'cage' },
      { shape: 'box', at: [PX, FY + 3.16, 14.8, 3.1], P: [0.95, 0.04, 0.95, 1.1], look: 'wall', col: 'slate', name: 'cage' },
      { shape: 'box', at: [PX, FY + 2.4, 14.8, 4.24], P: [0.99, 0.84, 0.99, 0.04], look: 'wall', col: 'slate', name: 'cage roof' },
      { shape: 'box', at: [PX, FY + 1.64, 14.8, 3.1], P: [0.91, 0.04, 0.91, 1.08], col: 'glow', name: 'cage door', gate: { when: 'c', by: [0, 0, 0, -2.3], time: 1.0 } },
      // struts under the decks
      strut([-1.0, 0, 0, -0.2], 2.5), strut([TX, 0, 6.6, -0.2], 2.5), strut([5.5, 0, 6.6, -0.2], 2.5), strut([TX, 0, 14.8, 3.8], 3.2), strut([PX, FY, 14.8, 1.8], 2.5),
    ],
    plates: [{ id: 'c', at: [PX - 1.2, FY - 0.8, 14.0, 2.0], r: 0.5, col: 'glow', only: 'block' }],
    blocks: [{ at: [TX + 1.3, -0.8, 7.3, 0.35], col: 'mustard' }],
    portals: [
      // the near end lies flat in the open below the end of the high deck; the far end is aimed by the sphere on the ring
      { a: { at: A, n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: B, n: [1, 0, 0, 0], up: [0, 0, 0, 1], aim: 'aim' }, r: 1.7 },
    ],
    checks: [{ at: [5.5, 0, 6.0, 0], r: 0.8 }],
    shard: [B[0], B[1] - 2.35, B[2] - 0.1, B[3] + 2.8],
    solids: [
      // the namesake, turning over the cage
      { t: 'tess', at: [PX, FY + 2.4, 14.8, 6.6], P: [0.55, 0.55, 0.55, 0.55], spin: [[0, 3, 0.3], [1, 2, 0.2]], col: ['coral', 'cream'], ghost: true },
      { t: 'c24', at: [-4.5, -4.0, 8.0, 3.5], P: [0.8], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.1, ghost: true },
      { t: 'c16', at: [12.5, 4.0, 4.0, 3.0], P: [0.9], spin: [[1, 3, 0.35], [0, 2, 0.25]], col: ['sky', 'ice'], bob: 0.12, ghost: true },
    ],
    // the sphere on the ring is fixed to it: whatever the ring did since the last step, its marker does too
    tick: ({ World: W }) => {
      const w = W.body('wheel'), c = W.console('aim');
      if (last) c.marker = V4.norm(M4.apply(M4.mul(w.R, M4.transpose(last)), c.marker));
      last = w.R.slice();
    },
    reset: () => { last = null; },
  });
}
