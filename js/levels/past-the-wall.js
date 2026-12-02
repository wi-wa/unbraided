'use strict';
// Past the Wall. The ferry goes round the wall where your slice cannot follow; a block rides it as
// well without you as with you; and once a block holds the door, the wall is a wall only for the ferry.
//   The wall has no end in the slice; it ends 7 m away along z either way, over nothing. In it is an
//   orange door whose plate lies on the far side. A pink-striped ferry keeps a timetable round the
//   wall's +z end: it waits at the near berth, runs out along z, round the end and back along the
//   far side to the far berth, waits, and comes back. A block rides on it from the start. On the
//   near side lie the other block and the pink plate, which opens the cage round the beacon (far
//   side) and also calls the ferry home and holds it there. Setting the near block on the pink
//   plate is the obvious first move, and it strands you.
//
//    1. The ferry comes into your slice out of the hidden direction with a block aboard, waits,
//       and leaves. Board it at the near berth (on your right) while it waits.
//    2. Ride it out of your slice along the wall, round the wall's end, and back to the far berth.
//    3. Take the block off the ferry (E) and step off onto the far court.
//    4. Set the block on the orange plate by the wall: the door in the wall slides open.
//    5. Walk back through the door: the short way.
//    6. Pick up the other block (E).
//    7. Set it on the pink plate. The cage on the far side opens, and the ferry goes home and stays
//       there: the long way is gone.
//    8. Through the door again, which the first block still holds open.
//    9. Into the cage, to the beacon.
//   Shard: in the air past the wall's end, over the ferry's path. Jump for it as you ride by.
level((() => {
  const H = 4.5, CH = 3.6;                                       // the wall's height; the cage's
  const box = (x, y, z, o) => Object.assign({ c: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    h: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2] }, o);
  const wall = (x, y, z, o) => box(x, y, z, Object.assign({ top: H, bottom: -2, look: 'wall', col: 'brick' }, o || {}));
  const cage = (x, y, z, o) => box(x, y, z, Object.assign({ top: CH, bottom: -0.2, look: 'wall', col: 'slate' }, o || {}));
  const deck = (x, y, z, col) => box(x, y, z, { top: 0, thick: 0.2, look: 'stone', col });
  const pylon = (x, y, z) => ({ c: [x, y, z], h: [0.12, 0.12, 0.12], top: -0.2, bottom: -7, look: 'stone', col: 'slate' });
  const rail = (at, P) => ({ shape: 'box', at, P, ghost: true, look: 'stone', col: 'pink', name: 'rail' });

  // the ferry's road: out along +z beside the wall, round its end, back along -z on the far side
  const FY = 3.5, X0 = 2.1, X1 = 5.3, ZE = 8.4, RC = 1.0, Q = HALF_PI * RC;
  const SEG = [ZE - RC, Q, X1 - X0 - 2 * RC, Q, ZE - RC], LEN = SEG.reduce((a, b) => a + b, 0);
  const at = (s) => {
    if (s < SEG[0]) return [X0, FY, s];
    s -= SEG[0]; if (s < Q) { const a = Math.PI - s / RC; return [X0 + RC + RC * Math.cos(a), FY, ZE - RC + RC * Math.sin(a)]; }
    s -= Q; if (s < SEG[2]) return [X0 + RC + s, FY, ZE];
    s -= SEG[2]; if (s < Q) { const a = HALF_PI - s / RC; return [X1 - RC + RC * Math.cos(a), FY, ZE - RC + RC * Math.sin(a)]; }
    s -= Q; return [X1, FY, Math.max(0, ZE - RC - s)];
  };
  // its timetable: wait, run, wait, run back. While the pink plate is down it goes home and waits there.
  const SPEED = 1.7, WAIT = 4.5;
  let s = 0, dir = 1, wait = WAIT;
  const ferry = (b, ctx) => {
    const dt = ctx.dt, pink = ctx.World.plate('pink');
    const v = SPEED * Math.min(1, Math.max(0.2, Math.min(s, LEN - s) / 1.2 + 0.2));   // easing in and out of the berths
    if (pink && pink.on) { s = Math.max(0, s - v * dt); dir = 1; wait = WAIT; }
    else if (wait > 0) wait -= dt;
    else {
      s += dir * v * dt;
      if (s >= LEN) { s = LEN; dir = -1; wait = WAIT; }
      if (s <= 0) { s = 0; dir = 1; wait = WAIT; }
    }
    const p = at(s); b.c = [p[0], p[1], p[2], -0.08];
  };
  return {
    id: 'past-the-wall', zone: 0,
    name: 'Past the Wall',
    hint: 'A wall with no end in sight, and a ferry that comes and goes out of the hidden direction. E picks up a block and sets it down, on the ground or on the ferry. A plate works everything of its colour, for as long as something weighs it down.',
    lesson: 'The ferry was going round the wall all along, 8 m away along z, where your slice never showed it, and a block rode it as well without you as with you. Once a block held the door, the long way round was only for the ferry.',
    signs: [{ at: [-0.4,-1.7,0], face: [0,1,0], title: 'Hunters',
      text: 'That eye lives in a single slice. When you enter its slice it begins to follow you. Turn toward the hidden direction and step aside. It cannot follow you there, and it drifts home when you stay away.' }],
    enemies: [{ kind: 'hunter', at: [6.6,-1.75,0.52,0.85], axis: 2 }],
    start: { at: [-1.5, 0, 0] },
    goal: [8.8, 0, 0, 0],
    pieces: [
      // the near court, the sill through the doorway, the far court
      deck([-3, 3.4], [-2.4, 2.4], [-1.4, 1.4], 'stone'),
      deck([3.4, 4.0], [-0.6, 0.6], [-0.7, 0.7], 'slate'),
      deck([4.0, 10.6], [-2.4, 2.4], [-1.4, 1.4], 'stone'),
      pylon(-2.8, -2.2, 1.2), pylon(-2.8, 2.2, -1.2), pylon(10.4, -2.2, -1.2), pylon(10.4, 2.2, 1.2),
      // the wall: z from -7 to 7, a doorway in the middle, a coping along the top, buttresses
      wall([3.4, 4.0], [-8, -0.6], [-7, 7]),
      wall([3.4, 4.0], [0.6, 8], [-7, 7]),
      wall([3.4, 4.0], [-0.6, 0.6], [-7, -0.7]),
      wall([3.4, 4.0], [-0.6, 0.6], [0.7, 7]),
      wall([3.4, 4.0], [-0.6, 0.6], [-0.7, 0.7], { bottom: 2.2 }),
      box([3.3, 4.1], [-8.1, 8.1], [-7.1, 7.1], { top: H + 0.15, thick: 0.15, look: 'stone', col: 'rock' }),
      wall([3.1, 3.4], [-3.15, -2.85], [-0.4, 0.4], { top: 3.6, col: 'rock' }), wall([3.1, 3.4], [1.65, 1.95], [-0.4, 0.4], { top: 3.6, col: 'rock' }),
      wall([4.0, 4.3], [-3.15, -2.85], [-0.4, 0.4], { top: 3.6, col: 'rock' }), wall([4.0, 4.3], [1.65, 1.95], [-0.4, 0.4], { top: 3.6, col: 'rock' }),
      box([3.4, 4.0], [-0.6, 0.6], [-0.7, 0.7], { top: 2.2, bottom: 0, col: 'orange', name: 'door', gate: { when: 'orange', by: [0, 0, 0, 2.3], time: 0.8 } }),
      // the cage round the beacon: shut on all six sides; its door (pink) faces the wall
      cage([7.6, 7.75], [-1.2, -0.6], [-1.2, 1.2]), cage([7.6, 7.75], [0.6, 1.2], [-1.2, 1.2]),
      cage([7.6, 7.75], [-0.6, 0.6], [-1.2, 1.2], { bottom: 2.2 }),
      cage([9.85, 10.0], [-1.2, 1.2], [-1.2, 1.2]),
      cage([7.75, 9.85], [-1.2, -1.05], [-1.2, 1.2]), cage([7.75, 9.85], [1.05, 1.2], [-1.2, 1.2]),
      cage([7.75, 9.85], [-1.05, 1.05], [-1.2, -1.05]), cage([7.75, 9.85], [-1.05, 1.05], [1.05, 1.2]),
      box([7.6, 7.75], [-0.6, 0.6], [-1.2, 1.2], { top: 2.2, bottom: 0, col: 'pink', name: 'cage door', gate: { when: 'pink', by: [0, 0, 0, 2.3], time: 0.8 } }),
    ],
    bodies: [
      { shape: 'box', at: [X0, FY, 0, -0.08], P: [1.0, 1.0, 1.0, 0.08], look: 'mover', col: 'pink', name: 'ferry', drive: ferry },
      // rails under its road: drawn, but nothing to stand on
      rail([X0, FY, (ZE - RC) / 2, -1.2], [0.05, 0.05, (ZE - RC) / 2, 0.05]),
      rail([(X0 + X1) / 2, FY, ZE, -1.2], [(X1 - X0) / 2 - RC, 0.05, 0.05, 0.05]),
      rail([X1, FY, (ZE - RC) / 2, -1.2], [0.05, 0.05, (ZE - RC) / 2, 0.05]),
    ],
    plates: [
      { id: 'pink', at: [0.6, -1.5, 0, 0], r: 0.45, col: 'pink' },
      { id: 'orange', at: [5.0, -1.5, 0, 0], r: 0.45, col: 'orange' },
    ],
    blocks: [{ at: [-1.6, 1.5, 0, 0.35], col: 'mustard' }, { at: [X0 + 0.5, FY, 0, 0.35], col: 'mustard' }],
    checks: [[5.6, 1.6, 0, 0]],
    shard: [3.7, FY, ZE, 2.9],
    reset: ({ World: W }) => {
      s = 0; dir = 1; wait = WAIT;
      // the second block starts aboard the ferry: put the ferry home first, so that it rides from the start
      const f = W.body('ferry'), k = W.blocks[1];
      f.c = f.c0.slice();
      k.carry.on = f; k.carry.local = k.c0.map((v, i) => v - f.c0[i]); k.carry.Rl = k.R;
    },
    solids: [
      { t: 'c16', at: [-4.5, 4.5, -3.0, 3.6], P: [1.0], spin: [[0, 1, 0.5], [2, 3, 0.33]], col: ['mustard', 'orange'], bob: 0.12 },
      { t: 'stor', at: [9.0, -4.8, -2.0, 1.6], P: [0.9, 0.33], rot: [[2, 3, 1.2], [0, 2, 0.5]], col: ['mustard', 'coral'], bob: 0.1 },
      { t: 'duo', at: [3.7, -2.5, -9.5, 2.2], P: [0.7, 0.7], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  };
})());
