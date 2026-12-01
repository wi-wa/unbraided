'use strict';
// Handedness. The key is an L with its thumb on your right; the first lock wants the same
// key with the thumb on the left. In three dimensions those are different objects. In four
// they are one: half a turn left (K K) and then half a turn through the hidden axis (Ø Ø)
// leaves you facing the way you started with left and right exchanged, and whatever you
// are carrying with you. The second lock, round a hidden corner, wants it back.
level({
  id: 'left-hand', zone: 1,
  name: 'Left Hand',
  hint: 'Pick the key up (E) and set it on the lock: the pale shape beside each lock shows which way round it must lie. The first lock wants the thumb on the other side. Turning round does not do that, on a table. You have more ways to turn round than a table does.',
  lesson: 'A left hand and a right hand are the same shape, turned over through a direction a 3D world has not got. Half a turn in one plane, then half a turn in a plane through the hidden axis, and you face the same way with your sides exchanged.',
  start: { at: [-1.0, 0, 0] },
  goal: [9.5, 0, 11.4],
  pieces: [
    { c: [2.35, 0, 0], h: [4.35, 2.2, 1.5], top: 0, col: 'cream' },
    { c: [7.0, 0, 0], h: [0.3, 2.2, 1.5], top: 2.6, bottom: -0.6, col: 'pink', gate: { when: 'a', by: [0, 0, 0, -2.6] } },
    { c: [9.5, 0, 3.5], h: [2.2, 2.2, 5.0], top: 0, col: 'cream' },
    { c: [9.5, 0, 8.8], h: [2.2, 2.2, 0.3], top: 2.6, bottom: -0.6, col: 'mint', gate: { when: 'b', by: [0, 0, 0, -2.6] } },
    { c: [9.5, 0, 11.1], h: [2.2, 2.2, 2.0], top: 0, col: 'cream' },
  ],
  bodies: [
    { shape: 'key', at: [5.3, 1.45, 0, 0.12], P: [0.3, 0.3, 0.3, 0.12], frame: [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]], col: 'pink', look: 'block', name: 'pattern' },
    { shape: 'key', at: [9.5, 1.45, 7.0, 0.12], P: [0.3, 0.3, 0.3, 0.12], frame: [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1]], col: 'mint', look: 'block', name: 'pattern' },
  ],
  plates: [
    { id: 'a', at: [5.3, 0, 0, 0], r: 0.7, latch: true, col: 'pink', fit: { F: [1, 0, 0, 0], R: [0, -1, 0, 0] } },
    { id: 'b', at: [9.5, 0, 7.0, 0], r: 0.7, latch: true, col: 'mint', fit: { F: [0, 0, 1, 0], R: [0, 1, 0, 0] } },
  ],
  blocks: [{ at: [1.4, 0, 0, 0.3], size: 0.3, key: true, col: 'mustard' }],
  solids: [
    { t: 'duo', at: [3, -6, 5, 3], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
  ],
});
