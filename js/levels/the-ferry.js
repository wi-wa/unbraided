'use strict';
// Ferries. Things that carry: you, a crate without you, a plate with a crate on it.
//   A deck with a hazard rim keeps a timetable of its own: so long at one berth, across, so long at
//   the other. A deck striped in one colour answers to the plate of that colour: it leaves its berth
//   while the plate is weighed down and goes home when the weight comes off, taking along whatever
//   stands on it.
//   The cargo ferry berths behind loading hatches, and the teal raft runs through a slot in the
//   gatehouse: both are as high as a crate and too low for you, so what crosses on those is the
//   crate. The pink plate on the quay holds the gangway out too, but a crate left there stays behind.
//  1. Stand on the violet plate until the violet ferry berths, then step from the plate onto it: it goes home with you aboard.
//  2. On the quay, pick up the crate (E).
//  3. At the end of the pier, set the crate through the hatch onto the pink plate that rides the cargo ferry: the gangway slides out and stays out.
//  4. Cross the gangway while the crate crosses on the ferry.
//  5. At the far pier's hatch, lift the crate off the cargo ferry when it berths. (The gangway goes home.)
//  6. Weigh the orange call plate on the far quay with the crate. Wait for the slant ferry to berth.
//  7. Lift the crate and load it onto the teal raft before the orange call expires.
//  8. Turn toward +z and board the called ferry. Stand on its teal passenger plate: both weights
//     together dispatch the raft. The orange call expires and the slant ferry returns with you.
//  9. Leave at the catwalk and walk east to the plank. The passenger plate holds briefly after departure.
// 10. Turn toward -z and cross the parked raft to the beacon before it goes home.
//   Shard: in the air over the middle of the slanting ferry's run. Jump for it as you pass under.
(() => {
  const pylon = (x, y, z, top, bottom = -7.5) => ({ c: [x, y, z], h: [0.13, 0.13, 0.13], top, bottom, look: 'stone', col: 'slate' });
  const bollard = (x, y, z, top = 0) => ({ c: [x, y, z], h: [0.11, 0.11, 0.11], top: top + 0.34, bottom: top, look: 'stone', col: 'navy' });
  // a loading hatch at the end of a pier: a screen with room under it for a crate, not for you
  const hatch = (x, y) => [
    { c: [x, y, 0], h: [1.9, 0.1, 1.9], top: 2.6, bottom: 0.9, look: 'wall', col: 'slate' },
    { c: [x - 1.8, y, 0], h: [0.1, 0.1, 0.1], top: 0.9, bottom: -7.5, look: 'stone', col: 'slate' },
    { c: [x + 1.8, y, 0], h: [0.1, 0.1, 0.1], top: 0.9, bottom: -7.5, look: 'stone', col: 'slate' },
  ];
  // a ferry on a timetable: `stay` seconds at berth a, `go` seconds across, `stay` at berth b, `go` back
  const shuttle = (a, b, go, stay) => (body, ctx) => {
    const T = 2 * (go + stay), u = ((ctx.t % T) + T) % T;
    let k = u < stay ? 0 : u < stay + go ? (u - stay) / go : u < 2 * stay + go ? 1 : 1 - (u - 2 * stay - go) / go;
    k = k * k * (3 - 2 * k);
    body.c = a.map((v, i) => v + (b[i] - a[i]) * k);
  };
  const GX = 27.0;                       // the gatehouse
  level({
    id: 'the-ferry', zone: 0,
    name: 'Ferries',
    hint: 'A deck with a hazard rim is a ferry that keeps its own timetable. A deck striped in one colour answers to the plate of that colour: some decks need weight on two matching plates. Timed plates hold briefly after you step away. E picks up the crate, and sets it down in front of you. The hatches at the cargo berths and the slot in the gatehouse are too low for you.',
    lesson: 'A ferry carries whatever is on it: you, a crate, even the plate the crate is holding down. The crate crossed without you and held your gangway out as it went. The same crate called your ferry, then rode the raft. Your weight aboard the ferry sent the raft through the gatehouse ahead of you.',
    start: { at: [-1, 0, 0] },
    goal: [33.4, 0, -3.2],
    pieces: [
      // the west bank, and the ferry that is called from it
      { c: [0, 0, 0], h: [2.2, 1.8, 1.6], top: 0, thick: 1.1, col: 'cream' },
      { c: [9.05, 0, 0], h: [1.2, 1.1, 1.1], top: 0, thick: 0.2, col: 'violet', name: 'violet ferry', gate: { when: 'v', by: [-5.6, 0, 0], time: 5 } },
      // the quay; the gangway lies along its south side, and its pier runs north to the cargo ferry's west berth
      { c: [13.3, 0, 0], h: [3.0, 1.6, 1.4], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [13.65, -1.0, 0], h: [2.65, 0.5, 0.5], top: 0.12, thick: 0.12, col: 'pink', name: 'gangway', gate: { when: ['p1', 'p2', 'p3'], any: true, by: [5.3, 0, 0], time: 1.6 } },
      { c: [15.1, 3.65, 0], h: [0.7, 2.05, 0.7], top: 0, thick: 0.2, look: 'stone', col: 'sand' },
      ...hatch(15.1, 5.6),
      // the far quay: a slim deck, the block the raft lies on, and the pier to the cargo ferry's east berth
      { c: [22.95, 0, 0], h: [1.45, 2.0, 1.5], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [25.45, 0, 0], h: [1.05, 2.0, 2.0], top: 0, thick: 1.2, look: 'stone', col: 'cream' },
      { c: [22.7, 3.85, 0], h: [0.7, 1.85, 0.7], top: 0, thick: 0.2, look: 'stone', col: 'sand' },
      ...hatch(22.7, 5.6),
      { c: [25.4, 0, 0], h: [0.9, 0.8, 1.85], top: 0.1, thick: 0.1, col: 'teal', name: 'raft', gate: { when: ['t','passenger'], by: [8.4, 0, 0], time: 7 } },
      // the gatehouse, with a slot as high as a crate where the raft goes through
      { c: [GX, 0, 0], h: [0.5, 2.4, 2.8], top: 3.0, bottom: 0.95, look: 'wall', col: 'brick' },
      { c: [GX, -1.675, 0], h: [0.5, 0.725, 2.8], top: 0.95, bottom: -1.2, look: 'wall', col: 'brick' },
      { c: [GX, 1.675, 0], h: [0.5, 0.725, 2.8], top: 0.95, bottom: -1.2, look: 'wall', col: 'brick' },
      { c: [GX, 0, -2.4], h: [0.5, 0.95, 0.4], top: 0.95, bottom: -1.2, look: 'wall', col: 'brick' },
      { c: [GX, 0, 2.4], h: [0.5, 0.95, 0.4], top: 0.95, bottom: -1.2, look: 'wall', col: 'brick' },
      { c: [GX, 0, 0], h: [0.5, 0.95, 2.0], top: 0, bottom: -1.2, look: 'wall', col: 'brick' },
      // the catwalk the slanting ferry reaches, and the plank laid across its end, out to where the raft parks
      { c: [30.9, 0, 6.95], h: [3.85, 0.6, 0.6], top: 0, thick: 0.15, look: 'stone', col: 'ice' },
      { c: [33.4, 0, 4.75], h: [0.5, 0.6, 2.8], top: 0.1, thick: 0.14, look: 'stone', col: 'sand' },
      // the beacon's yard, on the far side of where the raft parks
      { c: [33.4, 0, -3.0], h: [0.9, 0.9, 1.05], top: 0, thick: 0.9, col: 'mint' },
      // what it all stands on
      pylon(10.9, -1.2, 0, -0.25), pylon(10.9, 1.2, 0, -0.25), pylon(15.7, -1.2, 0, -0.25), pylon(15.1, 3.4, 0, -0.2),
      pylon(22.1, -1.6, 0, -0.25), pylon(22.1, 1.6, 0, -0.25), pylon(22.7, 3.8, 0, -0.2),
      pylon(28.2, 0, 6.95, -0.15), pylon(31.0, 0, 6.95, -0.15), pylon(33.4, 0, 6.95, -0.15), pylon(33.4, 0, 3.2, -0.04), pylon(35.0, 0, 0, -1.54),
      // mooring posts
      bollard(2.0, 1.45, 0), bollard(2.0, -1.45, 0), bollard(10.5, 1.4, 0), bollard(16.1, 1.4, 0), bollard(21.7, 1.8, 0), bollard(24.2, -1.8, 0),
    ],
    bodies: [
      // The cargo ferry follows its timetable. The diagonal ferry answers the orange call.
      { shape: 'box', at: [18.9, 6.8, 0, -0.1], P: [1.0, 1.0, 1.0, 0.1], look: 'mover', col: 'mint', name: 'cargo ferry', drive: shuttle([15.1, 6.8, 0, -0.1], [22.7, 6.8, 0, -0.1], 4.5, 3.5) },
      { shape: 'box', at: [26,0,6.95,-0.1], P: [1,1,1,0.1], look: 'gate', col: 'orange', name: 'slant ferry', gate: { when: 'call', by: [-3,0,-4.4,0], time: 4 } },
      // rails under the runs: drawn, but nothing to stand on
      { shape: 'box', at: [6.25, 0, 0, -1.6], P: [4.1, 0.06, 0.06, 0.06], ghost: true, look: 'stone', col: 'violet', name: 'rail' },
      { shape: 'box', at: [18.9, 6.8, 0, -1.6], P: [4.9, 0.06, 0.06, 0.06], ghost: true, look: 'stone', col: 'mint', name: 'rail' },
      { shape: 'box', at: [31.1, 0, 0, -1.6], P: [4.1, 0.06, 0.06, 0.06], ghost: true, look: 'stone', col: 'teal', name: 'rail' },
      { shape: 'box', at: [24.5, 0, 4.75, -1.6], P: [3.6, 0.06, 0.06, 0.06], rot: [[0, 2, Math.atan2(4.4, 3)]], ghost: true, look: 'stone', col: 'orange', name: 'rail' },
    ],
    plates: [
      { id: 'v', at: [1.65, 0, 0, 0], r: 0.5, col: 'violet' },
      { id: 'p1', at: [12.0, 0.95, 0, 0], r: 0.55, col: 'pink' },
      { id: 'p2', at: [15.1, 6.3, 0, 0], r: 0.45, col: 'pink', ride: 'cargo ferry' },      // (where the ferry is as the level starts: at its west berth)
      { id: 'p3', at: [24.0, -1.5, 0, 0], r: 0.4, col: 'pink', only: 'player', hold: 5 },   // the way back, should the crate ever go home without you
      { id: 'call', at: [23.2,0.1,0,0], r: 0.48, col: 'orange', only: 'block', hold: 12 },
      { id: 'passenger', at: [26,0,6.95,0], r: 0.68, col: 'teal', only: 'player', hold: 13, ride: 'slant ferry' },
      { id: 't', at: [25.9, 0, 0, 0.1], r: 0.45, col: 'teal', ride: 'raft' },
    ],
    blocks: [{ at: [13.9, 0.5, 0, 0.35], col: 'mustard', name: 'crate' }],
    checks: [[10.95, 0.2, 0, 0], { at: [22.1, -1.0, 0, 0], r: 0.6 }, [28.0, 0, 6.95, 0]],
    shard: [24.5, 0, 4.75, 2.3],
    solids: [
      { t: 'tess', at: [6, 5.5, 0.3, 3.6], P: [0.6, 0.6, 0.6, 0.6], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
      { t: 'cone', at: [18.9, -5.5, 0.4, 0.4], P: [0.8, 2.2], col: ['lime', 'cream'], bob: 0.1 },
      { t: 'glome', at: [30, 4.5, 3, 2.6], P: [0.9], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
    ],
  });
})();
