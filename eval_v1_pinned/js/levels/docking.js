'use strict';
// No gravity to stand in. You start adrift with a suit of jets: W S A D push you along
// your forward and right, Space along your up. The landing pad is 22 m off along z and
// faces back toward you, so to land on it your feet must point along +z: you have to
// pitch your whole body (I). A rock blocks the straight line, and on one side of the rock
// is a gravity well.
level({
  id: 'docking', zone: 2,
  name: 'Docking',
  hint: 'You are adrift. W A S D and Space are jets, and what you start moving keeps moving. The pad is off along z (Ø to face it), behind a rock; a gravity well waits on the rock’s y side, so go round the other side or over the top. The pad faces you: before you arrive, pitch your whole body with I until your feet point at it, and brake with Space. Come in gently or you will bounce.',
  lesson: 'With nothing to stand on, I and M turned all of you: forward into up. Up was a direction like any other, and you chose it.',
  gravity: { type: 'wells' },
  signs: [{ at: [1.8,1.5,0,-0.8], face: [0,-1,0], title: 'Flying free',
      text: 'In open space the movement keys fire your jets. Let go and you keep drifting. Turn your feet toward a landing place and use [Space] to slow down before you touch it.' }],
  start: { at: [0, 0, 0, 0], float: true },
  goal: [0, 0, 21.4, 0],
  goalUp: [0, 0, -1, 0],
  bodies: [
    { shape: 'box', at: [0, 0, 22.3, 0], P: [1.9, 1.9, 0.3, 1.9], sticky: true, col: 'teal' },
    { shape: 'box', at: [0, 0, -1.6, 0], P: [0.5, 0.5, 0.25, 0.5], look: 'metal', col: 'hull' },      // the buoy you set out from
    { shape: 'glome', at: [0, 0.6, 9, 0], P: [3.8], look: 'planet', col: ['rock', 'slate'], name: 'rock' },
  ],
  wells: [
    { at: [0, 7, 9, 0], g0: 5.0, r0: 1.5, soi: 7.5, core: 0.9 },
  ],
  solids: [
    { t: 'ditor', at: [-5, -3, 12, 2], P: [0.8, 0.36, 0.15], spin: [[0, 3, 0.45], [1, 2, 0.3]], col: ['pink', 'navy'] },
  ],
});
