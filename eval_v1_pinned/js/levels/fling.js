'use strict';
// Portals keep your speed and turn it. Fall into a ring that lies in the floor and you come out of
// its partner as fast as you went in, pointed the way that one faces. The violet pair throws you
// east; the mint pair takes a fall in the pit far out east and throws you along z, the direction you
// cannot see from the start. How far either throws you depends only on how far you fell into it.
//   The gold lift at the edge rises only with you AND the block on it, so the block has to come
// home first, and the only way home for it is through the mint pair, carried, at a gentle drop.
// From the top of the lift the violet throw is long enough to land in the mint pit itself: the
// second ring takes all that speed and throws you high along z, onto the tower with the beacon.
//
//  1. Walk off the end of the start deck into the violet ring below: you are thrown east and land on the far deck.
//  2. Turn (J or Ø) to look along z: the block lies on a ledge behind you (-z); the mint ring's partner stands ahead, and far beyond it a tower.
//  3. Pick the block up.
//  4. Walk down onto the low step and off its end into the mint pit, carrying it: you are lobbed gently along z onto the landing.
//  5. Walk the catwalk home to the start deck.
//  6. Stand on the lift and set the block on its block plate: the lift rises with you.
//  7. At the top, pick the block up again (the plate holds the lift up a few seconds).
//  8. Walk off the lift into the violet ring: from this height the throw clears the far deck and drops into the mint pit; out of the mint ring you fly high along z onto the tower.
//  9. Set the block on the gold plate: the bridge runs out to the beacon.
//
// The shard: on a perch beside the tower, along x. Seen from the tower only once you turn to face x.
{
  const pylon = (x, y, z, top, len = 6, col = 'slate') => ({ c: [x, y, z], h: [0.16, 0.16, 0.16], top, bottom: top - len, look: 'stone', col });
  const collar = (x, y, z, top) => ({ c: [x, y, z], h: [0.34, 0.34, 0.34], top, thick: 0.1, col: 'navy' });
  level({
    id: 'fling', zone: 1,
    name: 'Fling',
    hint: 'Fall into a ring in the floor and you come out of its partner, the one framed in the same colour, as fast as you went in and pointed the way it faces. How far it throws you depends on how far you fell. The gold lift rises only with you and the block both on it. Some rings face a way you cannot see from where you stand: turn and look before you jump.',
    lesson: 'Speed is never lost in a portal, only turned. A long fall became a long throw east, the throw ended in a fall into the mint ring, and that fall became a throw along z while the speed you had eastward became height. The block rode along every time.',
    signs: [{ at: [-1.65,0.94,0], face: [0,-1,0], title: 'Through a ring',
      text: 'When you fall into a portal, you emerge from its partner moving just as fast. The matching frame tells you which ring to look for. The way that ring faces tells you which way you will fly.' }],
    start: { at: [-2.6, 0, 0] },
    goal: [14, 5.8, 25.0],
    checks: [[-2.6, 0, 0, 0], [12.2, 0, 0.3, -3.6], [14, 0, 7.2, 0]],
    shard: [16.9, 0, 22.5, -0.3],
    pieces: [
      // the start deck, and the gold lift that is its east end (two posts and a lintel show how high it goes)
      { c: [-1.9, 0, 0], h: [1.5, 1.0, 1.0], top: 0, thick: 0.2, col: 'steel' },
      { c: [0.3, 0, 0], h: [0.7, 1.45, 1.0], top: 0, thick: 0.2, col: 'mustard', name: 'lift', gate: { when: ['lb', 'lr'], by: [0, 0, 0, 3.0], time: 3 } },
      { c: [-0.48, 1.12, 0], h: [0.07, 0.07, 0.07], top: 5.25, bottom: -0.2, col: 'navy' },
      { c: [-0.48, -1.12, 0], h: [0.07, 0.07, 0.07], top: 5.25, bottom: -0.2, col: 'navy' },
      { c: [-0.48, 0, 0], h: [0.09, 1.2, 0.09], top: 5.40, thick: 0.15, col: 'mustard' },
      pylon(-1.9, 0, 0, -0.2), collar(-1.9, 0, 0, -1.4),
      // the violet pair: a collar of rails round the ring in the floor, a frame behind the one in the air
      { c: [2.6, 1.5, 0], h: [1.5, 0.06, 0.06], top: -2.9, thick: 0.12, col: 'violet' },
      { c: [2.6, -1.5, 0], h: [1.5, 0.06, 0.06], top: -2.9, thick: 0.12, col: 'violet' },
      pylon(2.6, 1.5, 0, -3.0, 4), pylon(2.6, -1.5, 0, -3.0, 4),
      { c: [6.32, 0, 0], h: [0.06, 1.45, 1.45], top: -0.1, bottom: -2.9, look: 'wall', col: 'violet' },
      pylon(6.32, 0, 0, -2.9, 5),
      // the far deck, the ledge behind it with the block, and the low step down to the mint pit
      { c: [12.8, 0, 0], h: [1.8, 1.0, 1.0], top: -3.6, thick: 0.2, col: 'steel' },
      { c: [13.9, 0, -2.3], h: [0.7, 0.8, 1.3], top: -3.6, thick: 0.2, col: 'steel' },
      { c: [15.45, 0, 0], h: [0.85, 0.8, 0.8], top: -4.4, thick: 0.15, col: 'steel' },
      { c: [14.75, 0, 0], h: [0.15, 1.0, 1.0], top: -3.1, bottom: -3.7, col: 'navy' },              // a lip: a throw lands sliding, and stops here
      pylon(12.8, 0, 0, -3.8), collar(12.8, 0, 0, -5.0), pylon(15.45, 0, 0, -4.55, 4),
      // the mint pair: rails round the pit, and the partner standing over the landing, facing z
      { c: [18.6, 1.75, 0], h: [1.7, 0.06, 0.06], top: -4.5, thick: 0.12, col: 'mint' },
      { c: [18.6, -1.75, 0], h: [1.7, 0.06, 0.06], top: -4.5, thick: 0.12, col: 'mint' },
      pylon(18.6, 1.75, 0, -4.6, 4), pylon(18.6, -1.75, 0, -4.6, 4),
      // (posts only: anything just behind or over an exit would catch your head as you come out tumbling)
      { c: [14, 2.1, 2.4], h: [0.07, 0.07, 0.07], top: 3.6, bottom: -0.3, col: 'mint' },
      { c: [14, -2.1, 2.4], h: [0.07, 0.07, 0.07], top: 3.6, bottom: -0.3, col: 'mint' },
      // the landing beyond it, and the catwalk home
      { c: [14, 0, 5.4], h: [1.0, 1.9, 2.9], top: 0, thick: 0.2, col: 'steel' },
      { c: [14, 0, 8.4], h: [1.0, 1.9, 0.1], top: 0.8, bottom: -0.2, col: 'navy' },                  // the landing's backstop
      { c: [5.6, 0, 7.6], h: [7.4, 0.6, 0.6], top: 0, thick: 0.12, col: 'steel' },
      { c: [-1.6, 0, 4.1], h: [0.6, 0.6, 3.1], top: 0, thick: 0.12, col: 'steel' },
      pylon(14, 0, 5.4, -0.2), collar(14, 0, 5.4, -1.4), pylon(5.6, 0, 7.6, -0.12, 5), pylon(-1.6, 0, 4.3, -0.12, 5),
      // the tower, its bridge, the beacon's islet, and the shard's perch
      { c: [14, 0, 23.5], h: [1.6, 1.6, 3.6], top: 0, thick: 0.2, col: 'steel' },
      { c: [14, 0, 27.25], h: [1.6, 1.6, 0.15], top: 2.0, bottom: -0.2, look: 'wall', col: 'slate' },     // the backstop you slide into
      { c: [14, 0, 25.0], h: [0.6, 1.6, 0.6], top: -0.25, thick: 0.1, col: 'mustard', name: 'bridge', gate: { when: 'g', by: [0, 3.2, 0, 0.25], time: 1.5 } },
      { c: [14, 5.8, 25.0], h: [1.0, 1.0, 1.0], top: 0, thick: 0.2, col: 'steel' },
      { c: [16.9, 0, 22.5], h: [0.45, 0.45, 0.45], top: -1.1, thick: 0.12, col: 'steel' },
      pylon(14, 0, 23.5, -0.2, 7), collar(14, 0, 23.5, -1.4), pylon(14, 5.8, 25.0, -0.2, 5), pylon(16.9, 0, 22.5, -1.22, 4),
    ],
    plates: [
      { id: 'lb', at: [0.3, 1.05, 0, 0], r: 0.35, only: 'block', hold: 6, ride: 'lift', col: 'mustard' },
      { id: 'lr', at: [0.3, -0.45, 0, 0], r: 0.4, only: 'player', ride: 'lift', col: 'mustard' },
      { id: 'g', at: [14, -0.9, 25.0, 0], r: 0.45, only: 'block', col: 'mustard' },
    ],
    blocks: [{ at: [13.9, 0, -3.0, -3.3], size: 0.3, col: 'mustard' }],
    portals: [
      { a: { at: [2.6, 0, 0, -3.0], n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: [6.7, 0, 0, -1.5], n: [1, 0, 0, 0], up: [0, 0, 0, 1] }, r: 1.3 },
      { a: { at: [18.6, 0, 0, -4.6], n: [0, 0, 0, 1], up: [1, 0, 0, 0] }, b: { at: [14, 0, 2.4, 1.8], n: [0, 0, 1, 0], up: [0, 0, 0, 1] }, r: 1.7 },
    ],
    solids: [
      { t: 'c16', at: [8, 5.5, 2, 4.5], P: [0.9], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['violet', 'pink'], bob: 0.12 },
      { t: 'tiger', at: [9, -4, 16, 3.5], P: [0.8, 0.8, 0.22], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.25]], col: ['mint', 'ink'], bob: 0.1 },
    ],
  });
}
