'use strict';
// Sticky ground holds your feet and turns your "up" with it; plain stone does not, and a jump
// off sticky ground lets go of it for good. A teal strip climbs a wall, goes over its top and
// down onto a bridge. Everything else is a matter of which face you are on: the plate is under
// the bridge you walk along, the ledge is reached by letting go of a ceiling, the island by
// leaping off a wall, and the beacon hangs under the island.
//
//  1. Pick up the block.
//  2. Carry it up the teal strip: the curve, the wall, over the rounded top and down the far
//     side, which bends you onto the bridge.
//  3. Walk along the bridge to its rounded end and keep going: round the end and onto its
//     underside, upside down, heading back.
//  4. Under the bridge, below a spot you walked over on top, is the violet plate. Set the block
//     on it: it stays up there, and the violet curtain hanging further along drops away.
//  5. Walk on, upside down, past where the curtain was.
//  6. Step onto the plain patch in the bridge: it does not hold you, and you drop onto the ledge
//     below.
//  7. Turn into the hidden direction (Ø): a teal fin stands at the end of the ledge.
//  8. Walk up its curve and over its top, onto the face that looks out over the gap.
//  9. Leap: a held jump from part way up that face carries you over the gap to the island.
// 10. The beacon hangs under the island. Walk off its plain top onto the teal rim and round it.
// 11. Underneath, upside down, the beacon.
//
// The shard is under the island too, at the far end from the beacon.
{
  const H = Math.PI / 2;
  // the ledge's fin and the island beyond it, in the hidden direction
  const ZX = [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1]];     // a road's local x along world z
  const strut = (at, P) => ({ shape: 'box', at, P, look: 'metal', col: 'hull', name: 'strut' });

  level({
    id: 'up-the-wall', zone: 1,
    name: 'Up the Wall',
    hint: 'Teal ground is sticky: it holds your feet and your "up" turns with it, round any curve. Plain stone does not hold you: hanging from it, you fall. A jump off teal ground lets go of it, and you fly the way your head points. E picks the block up and sets it down on whatever you are standing on. A plate only feels what rests on its own face.',
    lesson: 'Up was never one direction: it was whichever face you stood on. The plate was under a floor you had already walked over, and the beacon under an island you had already landed on. Holding on took you round the edges; letting go of a ceiling dropped you, and letting go of a wall threw you sideways.',
    hop: 0,
    signs: [{ at: [-2.1,0.94,0], face: [0,-1,0], title: 'Sticky ground',
      text: 'Teal ground holds your feet as you walk around a curve. Your head follows the surface, so a wall can become your floor. When you jump you let go and travel the way your head points.' }],
    start: { at: [-3.8, 0, 0], F: [1, 0, 0, 0] },
    goal: [2.6, 0, 6.9, -5.8],
    goalUp: [0, 0, 0, -1],
    pieces: [
      // the start, walled along its sides so nobody drops off them toward the ledge
      { c: [-2.4, 0, 0], h: [2.4, 1.0, 1.0], top: 0, thick: 0.2, look: 'stone', col: 'cream' },
      { c: [-2.4, 1.06, 0], h: [2.4, 0.06, 1.0], top: 1.7, thick: 1.7, look: 'wall', col: 'slate' },
      { c: [-2.4, -1.06, 0], h: [2.4, 0.06, 1.0], top: 1.7, thick: 1.7, look: 'wall', col: 'slate' },
      // the ledge under the bridge
      { c: [2.6, 0, 0.75], h: [1.7, 0.8, 1.45], top: -3.0, thick: 0.2, look: 'stone', col: 'cream', name: 'ledge' },
    ],
    bodies: [
      // the wall, plain stone, and the teal strip over it (sticky ground wants some depth under it)
      { shape: 'box', at: [0.25, 0, 0, 0.875], P: [0.25, 1.0, 1.0, 1.875], look: 'wall', col: 'slate', name: 'wall' },
      { shape: 'arc', at: [-1.04, 0, 0, 1.0], P: [1.1, -H, 0, 0.5, 0.8, 0.1], sticky: true, look: 'sticky', col: 'teal', name: 'curve' },
      { shape: 'box', at: [-0.02, 0, 0, 1.905], P: [0.02, 0.5, 0.8, 0.905], sticky: true, look: 'sticky', col: 'teal', name: 'strip' },
      { shape: 'rtess', at: [0.25, 0, 0, 2.75], P: [0.29, 0.5, 0.8, 0.35, 0.29], sticky: true, look: 'sticky', col: 'teal', name: 'strip' },
      { shape: 'box', at: [0.52, 0, 0, 1.805], P: [0.02, 0.5, 0.8, 1.005], sticky: true, look: 'sticky', col: 'teal', name: 'strip' },
      { shape: 'arc', at: [1.34, 0, 0, 0.8], P: [0.9, Math.PI, 3 * H, 0.5, 0.8, 0.1], sticky: true, look: 'sticky', col: 'teal', name: 'curve' },

      // the bridge: sticky top and underside, a rounded bumper at its far end, rails over its near half
      { shape: 'box', at: [4.25, 0, 0, -0.25], P: [3.75, 0.9, 0.8, 0.25], sticky: true, look: 'sticky', col: 'teal', name: 'bridge' },
      { shape: 'rtess', at: [8.2, 0, 0, -0.25], P: [0.6, 0.9, 0.8, 0.4, 0.4], sticky: true, look: 'sticky', col: 'teal', name: 'bridge' },
      { shape: 'box', at: [3.6, 0, 0, -0.25], P: [0.4, 0.5, 0.5, 0.26], look: 'stone', col: 'cream', name: 'plain patch' },
      { shape: 'box', at: [2.75, 0.87, 0, 1.45], P: [2.25, 0.03, 0.8, 0.05], look: 'metal', col: 'steel', name: 'rail' },
      { shape: 'box', at: [2.75, -0.87, 0, 1.45], P: [2.25, 0.03, 0.8, 0.05], look: 'metal', col: 'steel', name: 'rail' },
      { shape: 'box', at: [2.75, 0.87, 0, 0.75], P: [2.25, 0.02, 0.78, 0.65], look: 'scenery', col: ['ice', 'steel'], name: 'rail' },
      { shape: 'box', at: [2.75, -0.87, 0, 0.75], P: [2.25, 0.02, 0.78, 0.65], look: 'scenery', col: ['ice', 'steel'], name: 'rail' },
      // the violet curtain under the bridge: it drops away while the violet plate is weighed
      { shape: 'box', at: [4.4, 0, 1.0, -2.0], P: [0.04, 1.0, 2.1, 1.5], col: 'violet', gate: { when: 'v', by: [0, 0, 0, -3.8] }, name: 'curtain' },

      // the fin across the end of the ledge, in the hidden direction
      { shape: 'arc', at: [2.6, 0, 1.4, -2.2], P: [0.9, -H, 0, 0.8, 1.7, 0.1], frame: ZX, sticky: true, look: 'sticky', col: 'teal', name: 'curve' },
      { shape: 'rtess', at: [2.6, 0, 2.6, -2.25], P: [1.7, 0.8, 0.4, 0.95, 0.4], sticky: true, look: 'sticky', col: 'teal', name: 'fin' },

      // the island: plain on top, sticky round its rim and underneath
      { shape: 'rtess', at: [2.6, 0, 7.4, -5.4], P: [1.4, 1.0, 1.6, 0.4, 0.4], sticky: true, look: 'sticky', col: 'teal', name: 'island' },
      { shape: 'box', at: [2.6, 0, 7.4, -5.02], P: [1.0, 0.6, 1.2, 0.05], look: 'stone', col: 'cream', name: 'island' },

      // what holds it up
      strut([-4.6, 0, 0, -2.2], [0.06, 0.06, 0.06, 2.0]), strut([0.25, 0, 0, -2.6], [0.06, 0.06, 0.06, 1.6]),
      strut([2.6, 0, -0.6, -4.6], [0.05, 0.05, 0.05, 1.4]), strut([3.7, 0, 8.0, -7.2], [0.06, 0.06, 0.06, 1.4]),
    ],
    plates: [
      { id: 'v', at: [7.0, 0.45, 0, -0.5], up: [0, 0, 0, -1], r: 0.45, col: 'violet', sticky: true },
    ],
    blocks: [{ at: [-1.9, -0.55, 0.2, 0.35], col: 'mustard' }],
    checks: [[1.8, 0, 0, 0], [1.6, 0, -0.3, -3.0]],
    shard: [2.6, 0, 8.5, -6.6],
    solids: [
      { t: 'c24', at: [-2.5, 4.5, 2.0, 4.5], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
    ],
  });
}
