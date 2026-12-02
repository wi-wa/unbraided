'use strict';
// 1. In the garden, fetch the block from the stone and weigh down the path plate.
//    Move it under the arch, pass the gate, and retrieve it from inside.
//    Set it below the terrace and climb it. Cross the bridge to the walkway.
// 2. Follow the walkway along +z to the spur and test the island plate. Return
//    along -z for its crate. Carry it to the island and leave it on the plate.
//    Pass through the open door and follow the path out of the court.
// 3. Inspect the shut doors from home. Follow the north arm to the island,
//    take its crate and bring it through the other mint doorway. Return around
//    the loop, set the crate on the home plate and enter the beacon.
(function () {
  const box = (x, y, z, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2], top: 0, thick: 0.22 }, o || {});
  const pylon = (x, y, z, top) => ({ c: [x, y, z], h: [0.16, 0.16, 0.16], top, bottom: -6, look: 'stone', col: 'slate' });
  const wall = (x, y, z, o) => box(x, y, z, Object.assign({ top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' }, o || {}));
  // a wall across a lane with a door in it: `ax` is the axis the lane runs along, `vis` the axis across it
  // that you see as you come up to it, `at` the door's centre, `w` its half-width. The wall reaches 1.7 m
  // past the door to either side, and the door runs as far along the hidden axis, so no jump goes round it
  const doorway = (ax, vis, at, w, door) => {
    const hid = 3 - ax - vis, R = w + 1.7, e = (rv, rh) => { const r = [null, null, null]; r[ax] = [at[ax] - 0.2, at[ax] + 0.2]; r[vis] = rv; r[hid] = rh; return r; };
    const H = [at[hid] - R, at[hid] + R];
    return [
      wall(...e([at[vis] + w, at[vis] + R], H)), wall(...e([at[vis] - R, at[vis] - w], H)),
      box(...e([at[vis] - w, at[vis] + w], H), Object.assign({ top: 2.6, bottom: 0.02, name: 'door' }, door)),
    ];
  };
  const garden = {
    pieces: [
      // ---- outside
      { c: [2.4, 0.5, 0], h: [5.9, 4.0, 1.6], top: 0, thick: 0.5, col: 'grass' },                         // the meadow, up to and under the wall
      { c: [4.2, -6.3, 0], h: [1.2, 1.3, 1.6], top: 0.5, thick: 0.3, look: 'stone', col: 'cream' },       // the stone the block starts on
      { c: [0.6, 3.6, 0], h: [0.7, 0.7, 1.6], top: 1.6, bottom: -0.5, look: 'stone', col: 'slate' },      // a standing stone (the shard is over it)
      // ---- the wall: x 7.7 to 8.3, with a gateway and a low arch
      { c: [8.0, -2.9, 0], h: [0.3, 1.9, 2.5], top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [8.0, 1.5, 0], h: [0.3, 0.5, 2.5], top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [8.0, 2.7, 0], h: [0.3, 0.7, 2.5], top: 2.6, bottom: 1.0, look: 'wall', col: 'brick' },        // over the arch: 1 m of room, enough for a block and not for you
      { c: [8.0, 4.4, 0], h: [0.3, 1.0, 2.5], top: 2.6, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [8.0, 0, 0], h: [0.3, 1.0, 2.5], top: 2.6, bottom: 0.04, col: 'pink', gate: { when: ['a', 'w'], any: true, by: [0, 0, 0, 2.5], time: 0.8 }, name: 'gate' },
      // ---- the walled garden: a court, and a terrace at the back
      { c: [10.65, 0.7, 0], h: [2.35, 3.5, 1.6], top: 0, thick: 0.5, col: 'mint' },
      { c: [15.05, 0.7, 0], h: [2.05, 3.5, 1.6], top: 1.6, bottom: -0.5, col: 'lime' },
      { c: [12.7, -3.0, 0], h: [4.4, 0.2, 2.0], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [12.7, 4.4, 0], h: [4.4, 0.2, 2.0], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [17.3, 0.7, 0], h: [0.2, 3.9, 2.0], top: 1.6, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [12.7, 0.7, 1.8], h: [4.4, 3.5, 0.2], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
      { c: [12.7, 0.7, -1.8], h: [4.4, 3.5, 0.2], top: 3.2, bottom: -0.5, look: 'wall', col: 'brick' },
      // ---- structure: pylons under the stone, footings under the meadow
      { c: [4.2, -6.3, 0], h: [0.25, 0.25, 0.25], top: 0.2, bottom: -4.5, look: 'stone', col: 'slate' },
      { c: [-2.2, -2.5, 0], h: [0.3, 0.3, 0.3], top: -0.5, bottom: -5, look: 'stone', col: 'slate' },
      { c: [6.4, 3.5, 0], h: [0.3, 0.3, 0.3], top: -0.5, bottom: -5, look: 'stone', col: 'slate' },
      { c: [15.0, 0.7, 0], h: [0.4, 0.4, 0.4], top: -0.5, bottom: -5, look: 'stone', col: 'slate' },
    ],
    plates: [
      { id: 'a', at: [5.0, 0, 0, 0], r: 0.6, col: 'pink' },
      { id: 'w', at: [8.0, 2.7, 0, 0], r: 0.6, col: 'pink' },
    ],
    blocks: [{ at: [4.2, -6.4, 0, 0.85], col: 'mustard' }],
    solids: [
      { t: 'tess', at: [1.0, 7.4, 0.3, 3.4], P: [0.5, 0.5, 0.5, 0.5], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['teal', 'mint'], bob: 0.12 },
      { t: 'glome', at: [-5.6, -5.0, -0.3, 1.0], P: [0.9], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'c16', at: [10.6, -6.2, 0, 4.2], P: [0.7], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['coral', 'cream'], bob: 0.12 },
      { t: 'duo', at: [20.6, 2.0, 0.4, 2.2], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  };
  const walkway = {
    pieces: [
      // ---- the start slice (z = 0): start, walkway, junction ... island ... court
      box([-1.6, 1.6], [-1.4, 1.4], [-1.4, 1.4], { col: 'cream', look: 'stone', thick: 0.3 }),
      box([1.6, 6.8], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([6.8, 9.2], [-1.2, 1.2], [-1.2, 1.2], { col: 'mint', look: 'stone' }),
      box([12.6, 14.4], [-0.9, 0.9], [-0.9, 0.9], { col: 'rose', look: 'stone' }),                  // the island
      box([17.8, 23.4], [-1.8, 1.8], [-1.4, 1.4], { col: 'grass', thick: 0.35 }),                   // the court
      // ---- north (+z): arm, deck, the long lane east, its far deck, the way down into the court
      box([7.3, 8.7], [-0.7, 0.7], [1.2, 6.0], { col: 'cream' }),
      box([6.8, 9.2], [-1.2, 1.2], [6.0, 8.4], { col: 'mint', look: 'stone' }),
      box([9.2, 20.0], [-0.7, 0.7], [6.5, 7.9], { col: 'cream' }),
      box([20.0, 22.4], [-1.2, 1.2], [6.0, 8.4], { col: 'mint', look: 'stone' }),
      box([20.5, 21.9], [-0.7, 0.7], [1.4, 6.0], { col: 'cream' }),
      box([12.9, 14.1], [-0.6, 0.6], [0.9, 6.5], { col: 'rose' }),                                  // the spur down to the island
      // ---- south (-z): arm, deck, the lane back west, the block's deck beside the start
      box([7.3, 8.7], [-0.7, 0.7], [-6.0, -1.2], { col: 'cream' }),
      box([6.8, 9.2], [-1.2, 1.2], [-8.4, -6.0], { col: 'mint', look: 'stone' }),
      box([1.6, 6.8], [-0.7, 0.7], [-7.9, -6.5], { col: 'cream' }),
      box([-1.6, 1.6], [-1.4, 1.4], [-8.6, -5.8], { col: 'sand', look: 'stone', thick: 0.3 }),
      box([-0.6, 0.6], [-0.6, 0.6], [-11.9, -10.3], { top: 0.4, col: 'cream', look: 'stone' }),     // stepping stone (the shard)
      // ---- the wall across the north lane, with the pink door
      wall([17.0, 17.4], [0.9, 2.6], [4.6, 9.8]),
      wall([17.0, 17.4], [-2.6, -0.9], [4.6, 9.8]),
      box([17.0, 17.4], [-0.9, 0.9], [4.6, 9.8], { top: 2.6, bottom: 0.02, col: 'pink', name: 'door', gate: { when: 'p', by: [0, 0, 0, 2.7], time: 0.7 } }),
      // ---- the court: a low parapet on three sides, an arch over the beacon
      box([17.8, 23.4], [-1.8, -1.6], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([23.2, 23.4], [-1.8, 1.8], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([22.4, 22.8], [1.2, 1.6], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([22.4, 22.8], [-1.6, -1.2], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([22.4, 22.8], [-1.6, 1.6], [-0.2, 0.2], { top: 2.7, bottom: 2.4, look: 'stone', col: 'cream' }),
      // ---- an arch over the walkway, and pylons under the decks
      box([4.0, 4.3], [0.75, 1.0], [-0.15, 0.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([4.0, 4.3], [-1.0, -0.75], [-0.15, 0.15], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([4.0, 4.3], [-1.0, 1.0], [-0.15, 0.15], { top: 2.55, bottom: 2.3, look: 'stone', col: 'cream' }),
      pylon(0, 0, 0, -0.3), pylon(8, 0, 0, -0.22), pylon(13.5, 0, 0, -0.22), pylon(20.6, 0, 0, -0.35),
      pylon(8, 0, 7.2, -0.22), pylon(21.2, 0, 7.2, -0.22), pylon(8, 0, -7.2, -0.22), pylon(0, 0, -7.2, -0.3),
      pylon(13.5, 0, 3.7, -0.22), pylon(0, 0, -11.1, 0.18),
    ],
    plates: [{ id: 'p', at: [13.5, 0, 0, 0], r: 0.55, col: 'pink' }],
    blocks: [{ at: [0, 0.3, -7.0, 0.35], col: 'mustard' }],
    solids: [
      { t: 'glome', at: [3.0, 5.2, 3.5, 2.2], P: [0.8], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'tess', at: [11.0, -4.6, 0, 3.4], P: [0.55, 0.55, 0.55, 0.55], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
      { t: 'c16', at: [15.0, 4.2, 7.2, 3.6], P: [0.8], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['lime', 'teal'], bob: 0.12 },
      { t: 'tsph', at: [26.0, 2.4, 0, 1.6], P: [0.9, 0.3], rot: [[0, 3, 0.5]], col: ['teal', 'cream'], bob: 0.1 },
      { t: 'duo', at: [4.0, -4.0, -7.2, 2.4], P: [0.6, 0.6], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  };
  const loop = {
    pieces: [
      // ---- home: start deck, pink plate, a walkway east through the pink door to the beacon's deck
      box([-1.6, 1.6], [-1.4, 1.4], [-1.4, 1.4], { col: 'cream', look: 'stone', thick: 0.3 }),
      box([1.6, 6.4], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([6.4, 9.6], [-1.4, 1.4], [-1.4, 1.4], { col: 'grass', thick: 0.35 }),
      ...doorway(0, 1, [4.8, 0, 0], 0.9, { col: 'pink', gate: { when: 'h', by: [0, 0, 0, 2.7], time: 0.6 } }),
      // ---- there: north arm (+z), north deck, lane along +y through the first mint door, the island
      box([-0.8, 0.8], [-0.7, 0.7], [1.4, 5.8], { col: 'cream' }),
      box([-1.2, 1.2], [-1.2, 1.2], [5.8, 8.2], { col: 'mint', look: 'stone' }),
      box([-0.7, 0.7], [1.2, 8.4], [6.3, 7.7], { col: 'cream' }),
      ...doorway(1, 2, [0, 3.6, 7.0], 0.9, { col: 'mint', gate: { when: 'm', by: [0, 0, 0, 2.7], time: 0.6 } }),
      box([-1.6, 1.6], [8.4, 11.6], [5.4, 8.6], { col: 'rose', look: 'stone', thick: 0.35 }),           // the island
      // ---- back: west (-x) through the second mint door, the far corner, -z, -y, and +x into the start
      box([-6.2, -1.6], [9.3, 10.7], [6.3, 7.7], { col: 'cream' }),
      ...doorway(0, 2, [-2.4, 10.0, 7.0], 0.9, { col: 'mint', gate: { when: 'm', not: true, by: [0, 0, 0, 2.7], time: 0.6 } }),
      box([-8.2, -6.2], [9.0, 11.0], [6.0, 8.0], { col: 'mint', look: 'stone' }),
      box([-7.9, -6.5], [9.3, 10.7], [1.0, 6.0], { col: 'cream' }),
      box([-8.2, -6.2], [9.0, 11.0], [-1.0, 1.0], { col: 'mint', look: 'stone' }),
      box([-7.9, -6.5], [1.0, 9.0], [-0.7, 0.7], { col: 'cream' }),
      box([-8.2, -6.2], [-1.0, 1.0], [-1.0, 1.0], { col: 'mint', look: 'stone' }),
      box([-6.2, -1.6], [-0.7, 0.7], [-0.7, 0.7], { col: 'cream' }),
      box([-7.8, -6.6], [9.4, 10.6], [9.6, 10.8], { top: 0.4, col: 'cream', look: 'stone' }),           // the shard's stone
      // ---- the beacon's deck: a low parapet and an arch behind the beacon
      box([9.4, 9.6], [-1.4, 1.4], [-1.4, 1.4], { top: 0.5, bottom: -0.35, look: 'wall', col: 'brick' }),
      box([8.8, 9.2], [0.9, 1.3], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([8.8, 9.2], [-1.3, -0.9], [-0.2, 0.2], { top: 2.4, bottom: 0, look: 'stone', col: 'cream' }),
      box([8.8, 9.2], [-1.3, 1.3], [-0.2, 0.2], { top: 2.7, bottom: 2.4, look: 'stone', col: 'cream' }),
      // ---- arches over the lanes, pylons under the decks
      box([-0.15, 0.15], [5.0, 5.3], [7.75, 8.0], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([-0.15, 0.15], [5.0, 5.3], [6.0, 6.25], { top: 2.3, bottom: -0.22, look: 'stone', col: 'cream' }),
      box([-0.15, 0.15], [5.0, 5.3], [6.0, 8.0], { top: 2.55, bottom: 2.3, look: 'stone', col: 'cream' }),
      pylon(0, 0, 0, -0.3), pylon(8, 0, 0, -0.35), pylon(0, 0, 7, -0.22), pylon(0, 10, 7, -0.35),
      pylon(-7.2, 10, 7, -0.22), pylon(-7.2, 10, 0, -0.22), pylon(-7.2, 0, 0, -0.22), pylon(-7.2, 10, 10.2, 0.18),
    ],
    plates: [
      { id: 'h', at: [0.8, -0.75, 0, 0], r: 0.5, col: 'pink' },
      { id: 'm', at: [0, 10.2, 7.0, 0], r: 0.55, col: 'mint' },
    ],
    blocks: [{ at: [0, 10.2, 7.0, 0.38], col: 'mustard' }],
    solids: [
      { t: 'ditor', at: [3.5, 5.0, -4.0, 3.2], P: [0.8, 0.36, 0.15], spin: [[0, 3, 0.45], [1, 2, 0.3]], col: ['pink', 'navy'], bob: 0.12 },
      { t: 'c24', at: [-3.5, 4.6, 3.5, 2.6], P: [0.7], rot: [[0, 3, 0.3], [1, 2, 0.4]], col: ['violet', 'pink'], bob: 0.1 },
      { t: 'glome', at: [4.0, 13.0, 7.0, 1.8], P: [0.8], rot: [[0, 2, 0.6], [1, 3, 0.4]], col: ['sky', 'cream'], bob: 0.1 },
      { t: 'tess', at: [-11.0, 5.0, 4.0, 2.6], P: [0.5, 0.5, 0.5, 0.5], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['coral', 'cream'], bob: 0.12 },
      { t: 'duo', at: [12.0, -3.5, 0, 2.4], P: [0.6, 0.6], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  };

  function append(part, dx, dy) {
    const shift = p => [p[0]+dx, p[1]+dy, ...p.slice(2)];
    for (const key of ['pieces', 'plates', 'blocks', 'solids']) {
      const coord = key === 'pieces' ? 'c' : 'at';
      for (const item of part[key]) garden[key].push({ ...item, [coord]: shift(item[coord]) });
    }
  }
  append(walkway, 23, 0);
  append(loop, 44, 9);
  garden.pieces.push(
    { c: [19.5,0,0], h: [2.1,0.8,0.8], top: 1.6, look: 'stone', col: 'cream' },
    { c: [44,4.6,0], h: [0.8,3.1,0.7], top: 0, look: 'stone', col: 'cream' }
  );
  level({ ...garden, id: 'the-meadow', name: 'The Meadow', zone: 0,
    hint: 'W A S D to walk, K and L to turn, Space to jump: hold it and you go higher. E picks a block up, and E sets it down in front of you. A pink plate lifts the pink gate for as long as something is standing on it.',
    lesson: 'A block can hold a door, reach through a wall or give you a step up. Which job it can do depends on where you leave it.',
    trees: [
      { at: [-2.8, 3.7, 0, 0], size: 0.98, seed: 0.18, rot: [[0, 2, 0.08]] },
      { at: [-2.8, -2.8, 0.3, 0], size: 1.04, seed: 0.66, rot: [[0, 2, 0.71]] }
    ],
    start: { at: [-2.2,0.5,0] }, goal: [52,9,0], shard: [0.6,3.6,0,3],
    checks: [[-2.2,0.5,0,0], [23,0,0,0], [43.5,9,0,0], [31.55,0.55,-0.55,0], [44.6,9.6,7.6,0], [37.4,19.5,-0.5,0]],
    signs: [
      { at: [0,1.85,0], face: [0,-1,0], title: 'Weights', text: 'Step on a plate and watch the gate of the same colour. A block weighs enough to press it too. Stand close and press [E] to pick the block up. Press [E] again to set it down in front of you.' },
      { at: [24,1.15,0], face: [0,-1,0], title: 'Walkways', text: 'When the ground seems to stop, look at its edge. A walkway can carry on along the hidden direction. Turn with [J] or [Ø] to see what joins it before you step off.' },
      { at: [45.1,10.1,0], face: [0,-1,0], title: 'Paired doors', text: 'A plate can work more than one door. Watch what happens when you step off it as well as when you step on. Two doors of the same colour can move in opposite directions.' }
    ]
  });
})();
