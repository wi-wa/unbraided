'use strict';
// Handedness. The key is an L: a bar with a thumb at its nose, and you always carry it nose
// ahead, thumb on your right. Each lock lies in a slot through a thick wall, so the only way to
// set the key in it is to face the slot: the nose is settled, and what is left is which way the
// thumb points. A lock that gets the key the wrong way round sends it back where it was found.
//   In three dimensions a thumb on the left means another key. Here it is half a turn and half a
// turn through the hidden direction; a thumb pointing into the hidden direction is three quarter
// turns; and a slot in the hidden direction wants you to turn into it the right way round.
//
//  1. Take the key.
//  2. The pale key above the pink slot has its thumb on the left. Half a turn (K K), then half a
//     turn through the hidden direction (Ø Ø): you face the slot again, thumb on the other side.
//  3. Set the key in the pink slot. The pink door opens.
//  4. Go through and take the key back out of the slot from that side.
//  5. Above the mint slot the pale key is a bare bar: its thumb is in the hidden direction.
//     Turn (Ø) to see which way it points: +z.
//  6. Face the slot with your right hand toward +z: L, Ø, K.
//  7. Set the key in the mint slot; go through the mint door and take the key out.
//  8. This room ends in nothing: turn into the hidden direction (Ø) to find the violet wall.
//  9. Its pale key points into the wall with its thumb toward -x. Turning straight into the wall
//     leaves your right hand on +y; turn right first, then into the wall: L, then Ø.
// 10. Set the key in the violet slot. The violet door opens.
// 11. The beacon.
//
// The shard is above a shelf beside the pink slot: stand on the key to reach the shelf.
{
  const f = World.fmt.f, v4 = World.fmt.v4;
  // a thick wall with a slot for the key (low, on the -y side) and a doorway (on the +y side);
  // local x is through the wall. The wall stands from w = -0.3 to 3.8.
  const WL = 1.75, SLOT = [0, -0.75, 0, 0.55 - WL], SLOT_H = [2.0, 0.6, 0.6, 0.45], DOOR = [0, 0.8, 0, 1.0 - WL], DOOR_H = [2.0, 0.5, 0.65, 1.0];   // (the holes run well past the wall, which keeps its distance field honest at their mouths)
  World.addShape('lh-wall', {
    name: 'wall',
    sd: (q, P) => {
      const T = World.SHAPES.tess.sd, sub = (c) => [q[0] - c[0], q[1] - c[1], q[2] - c[2], q[3] - c[3]];
      return Math.max(T(q, P), -T(sub(SLOT), SLOT_H), -T(sub(DOOR), DOOR_H));
    },
    gl: (P) => `sdLhWall(q,${v4(P)})`,
    br: (P) => Math.hypot(P[0], P[1], P[2], P[3]),
    glsl: `float sdLhWall(vec4 q, vec4 h){
  return max(sdTess(q, h), max(-sdTess(q - ${v4(SLOT)}, ${v4(SLOT_H)}), -sdTess(q - ${v4(DOOR)}, ${v4(DOOR_H)})));
}`,
  });
  const ZX = [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1]];     // local x along world z
  const wall = (x, col) => ({ shape: 'lh-wall', at: [x, 0, 0, WL], P: [0.55, 3.1, 3.1, 2.05], look: 'wall', col: 'slate', name: col + ' wall' });
  const door = (at, P, id, col) => ({ shape: 'box', at, P, col, gate: { when: id, by: [0, 0, 0, -2.1] }, name: 'door' });
  // the pale key that shows how the key must lie: nose along F, thumb along R
  const pattern = (at, F, R, A, col) => ({ shape: 'key', at, P: [0.3, 0.3, 0.3, 0.3], frame: [F, R, A, [0, 0, 0, 1]], col, look: 'block', solid: false, name: 'how the key lies' });
  const X = [1, 0, 0, 0], Y = [0, 1, 0, 0], Z = [0, 0, 1, 0], nX = [-1, 0, 0, 0], nY = [0, -1, 0, 0], nZ = [0, 0, -1, 0];
  const LOCKS = ['a', 'b', 'c'];
  let wrongFor = {};

  level({
    id: 'left-hand', twist: false, zone: 1,
    name: 'Left Hand',
    hint: 'You carry the key nose ahead, thumb on your right, and set it down the way you hold it. Each lock lies in a slot through a wall: face the slot and press E. The pale key above a slot shows how the key must lie in it; a lock that gets it the wrong way round sends it back where you found it. K and L turn you in the plane you see, J and Ø through the hidden direction, a quarter turn at a time.',
    lesson: 'A left hand and a right hand are the same shape, turned over through a direction a 3D world has not got. Half a turn, then half a turn through the hidden direction, and you face the same way with your sides exchanged; three quarter turns roll your thumb into the hidden direction; and which way you turn first decides where your right hand ends up.',
    start: { at: [-3.0, 0, 0], F: [1, 0, 0, 0] },
    goal: [12.3, 0, 9.0],
    pieces: [
      { c: [-0.775, 0, 0], h: [3.225, 1.6, 1.6], top: 0, thick: 0.3, look: 'stone', col: 'cream', name: 'floor' },
      { c: [6.5, 0, 0], h: [2.95, 1.6, 1.6], top: 0, thick: 0.3, look: 'stone', col: 'cream', name: 'floor' },
      { c: [12.3, 0, 2.2], h: [1.75, 1.6, 3.8], top: 0, thick: 0.3, look: 'stone', col: 'cream', name: 'floor' },
      { c: [12.3, 0, 8.55], h: [1.5, 1.6, 1.45], top: 0, thick: 0.3, look: 'stone', col: 'cream', name: 'floor' },
      // the blank end of the third room, and a shelf beside the pink slot
      { c: [14.15, 0, 0], h: [0.1, 1.6, 1.6], top: 1.2, thick: 1.5, look: 'wall', col: 'slate', name: 'end' },
      { c: [2.15, -1.25, 0.9], h: [0.3, 0.3, 0.3], top: 1.7, thick: 0.08, look: 'metal', col: 'hull', name: 'shelf' },
    ],
    bodies: [
      wall(3.0, 'pink'), wall(10.0, 'mint'),
      Object.assign(wall(0, 'violet'), { at: [12.3, 0, 6.55, WL], P: [0.55, 3.1, 3.0, 2.05], frame: ZX }),
      door([3.0, 0.8, 0, 1.0], [0.55, 0.5, 0.65, 1.0], 'a', 'pink'),
      door([10.0, 0.8, 0, 1.0], [0.55, 0.5, 0.65, 1.0], 'b', 'mint'),
      door([12.3, 0.8, 6.55, 1.0], [0.65, 0.5, 0.55, 1.0], 'c', 'violet'),
      pattern([2.3, -0.75, 0, 1.5], X, nY, nZ, 'pink'),
      pattern([9.3, -0.75, 0, 1.5], X, Z, nY, 'mint'),
      pattern([12.3, -0.75, 5.85, 1.5], Z, nX, nY, 'violet'),
    ],
    plates: [
      { id: 'a', at: [3.1, -0.75, 0, 0.1], r: 0.45, latch: true, col: 'pink', fit: { F: X, R: nY } },
      { id: 'b', at: [10.1, -0.75, 0, 0.1], r: 0.45, latch: true, col: 'mint', fit: { F: X, R: Z } },
      { id: 'c', at: [12.3, -0.75, 6.65, 0.1], r: 0.45, latch: true, col: 'violet', fit: { F: Z, R: nX } },
    ],
    blocks: [{ at: [-1.6, -0.8, 0, 0.3], size: 0.3, key: true, col: 'mustard' }],
    checks: [[5.0, 0, 0, 0], [11.4, 0, 0, 0]],
    shard: [2.15, -1.25, 0.9, 4.0],
    reset: () => { wrongFor = {}; },
    // a lock that holds the key the wrong way round sends it home
    tick: ({ dt, World: Wd }) => {
      for (const id of LOCKS) {
        const P = Wd.plate(id);
        wrongFor[id] = P.wrong ? (wrongFor[id] || 0) + dt : 0;
        if (wrongFor[id] > 0.8) { wrongFor[id] = 0; for (const k of Wd.blocks) if (!k.carry.held) Wd.dropHome(k); }
      }
    },
    solids: [
      { t: 'duo', at: [3, -6, 5, 3], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
      { t: 'c16', at: [12, 6, -4, 4], P: [0.7], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['pink', 'violet'] },
    ],
  });
}
