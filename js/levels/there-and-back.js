'use strict';
// The turn goes the other way (J, toward -z), back to the first heading (Ø), away again,
// and finally all the way back: the goal is in the slice you started in.
level({
  id: 'there-and-back', zone: 0,
  name: 'There and Back',
  hint: 'This path turns the other way: J on the second platform, then Ø to face your first heading again. Look at what is, and is not, there when you do. The goal is back in the slice you started in.',
  lesson: 'You faced +x several times, at z = 0, at z = -3.7 and at z = -7.3. Same heading, different slices: the platforms from one were still there, your screen just no longer cut through them.',
  start: { at: [-1.0, 0, 0] },
  goal: [14.0, 0, 0],
  pieces: [
    { c: [0, 0, 0], h: [2.0, 1.5, 1.5], top: 0, col: 'ice' },
    { c: [4.5, 0, 0], h: [1.2, 1.2, 1.2], top: 0.3, col: 'rose' },        // +x
    { c: [4.5, 0, -3.7], h: [1.2, 1.2, 1.2], top: 0.6, col: 'ice' },      // -z  (J)
    { c: [8.2, 0, -3.7], h: [1.2, 1.2, 1.2], top: 0.9, col: 'rose' },     // +x  (Ø back)
    { c: [8.2, 0, -7.3], h: [1.2, 1.2, 1.2], top: 0.9, col: 'ice' },      // -z  (J again)
    { c: [11.1, 0, -7.3], h: [1.0, 1.2, 1.2], top: 0.9, col: 'rose' },    // +x, two short hops
    { c: [14.0, 0, -7.3], h: [1.2, 1.2, 1.2], top: 1.2, col: 'ice' },
    { c: [14.0, 0, -3.7], h: [1.2, 1.2, 1.2], top: 1.2, col: 'rose' },    // +z, heading home
    { c: [14.0, 0, 0], h: [1.2, 1.2, 1.2], top: 0.9, col: 'ice' },        // back at z = 0
  ],
  solids: [
    { t: 'ditor', at: [0.5, 4.8, -4.0, 3.4], P: [0.8, 0.36, 0.15], spin: [[0, 3, 0.45], [1, 2, 0.3]], col: ['pink', 'navy'], bob: 0.12 },
    { t: 'c24', at: [9.5, -4.6, 1.5, 2.2], P: [0.75], rot: [[0, 3, 0.3], [1, 2, 0.4]], col: ['violet', 'pink'], bob: 0.1 },
  ],
});
