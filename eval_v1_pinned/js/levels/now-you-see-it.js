'use strict';
// Now You See It. Platforms that slide along the hidden direction, z: each is in your slice only
//   while it passes through it. Facing z, a slider is an ordinary ferry and you can see where it goes.
//   Riding one, your slice slides with it, so the world seems to change while you stand still.
//   The beacon stands on a terrace too high to climb; the crate is the step, and it waits at the end
//   of one of the two lifts that take turns at the end of the pier. The other lift goes on.
//  1. Board the mustard slider while it is in front of you (it waits there, then slides out of sight). It carries you along z to the pier.
//  2. At the end of the pier two lifts take turns beside you. Turn to face +z (Ø): one runs out to a ledge with the crate on it.
//  3. Turn to face -z (J twice): the other runs back into the beacon's slice. Board the +z lift first.
//  4. At the ledge, pick up the crate (E).
//  5. Ride the lift back to the pier and step off.
//  6. Board the other lift when it comes, and ride it to the landing in the beacon's slice.
//  7. Beyond the landing a long deck runs through a slot under a wall, too low for you. Board its near end while it is in the slot.
//  8. It carries you out of the slice and the wall is gone: walk to its far end.
//  9. Ride it back into the slice, now on the far side of the wall, and step off.
// 10. Cross the bridge while the screen that slides along z across it is away.
// 11. Set the crate down at the foot of the terrace (E), climb onto it and up to the beacon.
//   Shard: on a post beyond the crate's ledge, a held jump out along +z.
(() => {
  // a slider on a timetable: `stay` seconds at berth a, `go` across, `stay` at berth b, `go` back; `off` shifts the clock
  const shuttle = (a, b, go, stay, off = 0) => (body, ctx) => {
    const T = 2 * (go + stay), u = (((ctx.t + off) % T) + T) % T;
    let k = u < stay ? 0 : u < stay + go ? (u - stay) / go : u < 2 * stay + go ? 1 : 1 - (u - 2 * stay - go) / go;
    k = k * k * (3 - 2 * k);
    body.c = a.map((v, i) => v + (b[i] - a[i]) * k);
  };
  const deck = (P, a, b, go, stay, col, name, off) => ({ shape: 'box', at: a, P, look: 'mover', col, name, drive: shuttle(a, b, go, stay, off) });
  const pylon = (x, y, z, top, bottom = -7) => ({ c: [x, y, z], h: [0.12, 0.12, 0.12], top, bottom, look: 'stone', col: 'slate' });
  const rail = (at, P, col) => ({ shape: 'box', at, P, ghost: true, look: 'stone', col, name: 'rail' });
  // the screen across the bridge: open a while, shut a while, sliding along z. It never shuts on you:
  // while you are in its doorway it waits, or backs off if it had started to close.
  const SX = 26.9, OPEN = 5.0, MOVE = 1.4, SHUT = 3.5, ST = OPEN + 2 * MOVE + SHUT;
  let su = OPEN + MOVE;
  const screen = (b, ctx) => {
    const P = ctx.World.player, u = ((su % ST) + ST) % ST;
    const inWay = !!(P && P.pos && Math.abs(P.pos[0] - SX) < 0.8 && Math.abs(P.pos[2]) < 1.6 && Math.abs(P.pos[1]) < 1.6);
    if (inWay && u >= OPEN && u < OPEN + MOVE) su -= ctx.dt;
    else if (!(inWay && u < OPEN)) su += ctx.dt;
    const v = ((su % ST) + ST) % ST;
    let k = v < OPEN ? 1 : v < OPEN + MOVE ? 1 - (v - OPEN) / MOVE : v < OPEN + MOVE + SHUT ? 0 : (v - OPEN - MOVE - SHUT) / MOVE;
    k = k * k * (3 - 2 * k);
    b.c = [SX, 0, 2.8 * k, 1.3];
  };
  // the long deck keeps its own clock: if you stand on it where the wall will come through, it waits
  // out of the slice (or stops on the way back) until you step clear, so the wall never sweeps you off
  const DX = 18.1, DG = 4.5, DS = 4.5, DT = 2 * (DG + DS);
  let du = 0;
  const longDeck = (b, ctx) => {
    const P = ctx.World.player, u = ((du % DT) + DT) % DT;
    const inWay = !!(P && P.pos && Math.abs(P.pos[0] - DX) < 0.7 && Math.abs(P.pos[2] - b.c[2]) < 1.2 && Math.abs(P.pos[1]) < 1.2 && P.pos[3] > -0.6 && P.pos[3] < 1.6);
    if (!(inWay && u >= DS + DG)) du += ctx.dt;
    const v = ((du % DT) + DT) % DT;
    let k = v < DS ? 0 : v < DS + DG ? (v - DS) / DG : v < 2 * DS + DG ? 1 : 1 - (v - 2 * DS - DG) / DG;
    k = k * k * (3 - 2 * k);
    b.c = [19.0, 0, -6.5 * k, -0.08];
  };
  const LP = [1.2, 1.0, 1.0, 0.08];      // the lifts' decks
  level({
    id: 'now-you-see-it', zone: 0,
    name: 'Now You See It',
    hint: 'Platforms here slide along the hidden direction, z. Each is on your screen only while it passes through your slice. Turn to face z (Ø or J) and a sliding platform is an ordinary ferry: you can watch where it goes. The two lifts that take turns at the end of the pier do not go to the same place. E picks up the crate, and sets it down in front of you.',
    lesson: 'Nothing appeared or vanished. The platforms slid along z, into your slice and out of it, and when you rode one your slice slid with you, so the world seemed to change while you stood still. The wall you could not pass was only a few metres deep along z: the deck took you round it.',
    enemies: [{ kind: 'drifter', at: [9,1.4,6.5,0.9], plane: [[0,1,0,0],[0,0,1,0]], radius: 1.7 }],
    start: { at: [-1, 0, 0] },
    goal: [33.0, 0, 0],
    pieces: [
      // where you start, and the pier the mustard slider reaches
      { c: [0, 0, 0], h: [2.0, 1.3, 1.3], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [8.3, 0, 6.5], h: [3.7, 1.0, 0.9], top: 0, thick: 0.2, look: 'stone', col: 'sand' },
      // the crate's ledge at the end of the +z lift, and the post with the shard beyond it
      { c: [10.6, 2.1, 15.0], h: [1.4, 1.2, 0.9], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [10.6, 2.1, 17.95], h: [0.28, 0.28, 0.28], top: 0, bottom: -7, look: 'stone', col: 'navy' },
      // the landing in the beacon's slice where the -z lift stops, with its jetty
      { c: [12.5, 0, 0], h: [3.5, 1.0, 1.0], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [10.6, 1.05, -2.0], h: [1.2, 2.05, 0.9], top: 0, thick: 0.2, look: 'stone', col: 'sand' },
      // the wall with a slot as high as the long deck, and nothing lower for you
      { c: [18.1, 0, 0], h: [0.2, 2.2, 2.4], top: 3.0, bottom: 0.4, look: 'wall', col: 'brick' },
      { c: [18.1, 2.0, 0], h: [0.2, 0.2, 2.4], top: 0.4, bottom: -1.6, look: 'wall', col: 'brick' },
      { c: [18.1, -2.0, 0], h: [0.2, 0.2, 2.4], top: 0.4, bottom: -1.6, look: 'wall', col: 'brick' },
      // past the wall: a deck, the bridge under the sliding screen and its gantry, the landing, the terrace
      { c: [23.6, 0, 0], h: [1.6, 1.2, 1.2], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [SX, 0, 0], h: [1.7, 0.55, 0.5], top: 0, thick: 0.12, look: 'stone', col: 'sand' },
      { c: [SX, 0, -1.4], h: [0.1, 0.1, 0.1], top: 2.9, bottom: -6, look: 'stone', col: 'slate' },
      { c: [SX, 0, 4.2], h: [0.1, 0.1, 0.1], top: 2.9, bottom: -6, look: 'stone', col: 'slate' },
      { c: [SX, 0, 1.4], h: [0.1, 0.1, 2.9], top: 3.05, bottom: 2.85, look: 'stone', col: 'slate' },
      { c: [29.8, 0, 0], h: [1.2, 1.3, 1.3], top: 0, thick: 0.25, look: 'stone', col: 'cream' },
      { c: [32.6, 0, 0], h: [1.6, 1.3, 1.3], top: 1.7, bottom: -0.6, look: 'stone', col: 'mint' },
      // what it stands on
      pylon(-1.4, 0, 0, -0.25), pylon(1.4, 0, 0, -0.25), pylon(5.6, 0, 6.5, -0.2), pylon(11.0, 0, 6.5, -0.2),
      pylon(10.6, 2.1, 15.0, -0.25), pylon(10.6, 2.1, -2.0, -0.2), pylon(9.8, 0, 0, -0.25), pylon(15.2, 0, 0, -0.25),
      pylon(23.6, 0, 0, -0.25), pylon(29.8, 0, 0, -0.25), pylon(32.6, 0, 0, -0.6),
    ],
    bodies: [
      // the mustard slider: from in front of you out to the pier
      deck(LP, [3.3, 0, 0, -0.08], [3.3, 0, 6.5, -0.08], 4.5, 4, 'mustard', 'slider'),
      // the two lifts that take turns beside the end of the pier
      deck(LP, [10.6, 2.1, 6.5, -0.08], [10.6, 2.1, 13.0, -0.08], 4, 3.5, 'orange', 'lift', 0),
      deck(LP, [10.6, 2.1, 6.5, -0.08], [10.6, 2.1, 0, -0.08], 4, 3.5, 'orange', 'lift', 7.5),
      // the long deck through the slot
      { shape: 'box', at: [19.0, 0, 0, -0.08], P: [2.9, 0.9, 1.0, 0.08], look: 'mover', col: 'mint', name: 'long deck', drive: longDeck },
      // the screen
      { shape: 'box', at: [SX, 0, 0, 1.3], P: [0.15, 1.4, 1.0, 1.3], look: 'wall', col: 'violet', name: 'screen', drive: screen },
      // rails under the runs: drawn, but nothing to stand on
      rail([3.3, 0, 3.25, -1.5], [0.06, 0.06, 3.3, 0.06], 'mustard'),
      rail([10.6, 2.1, 6.5, -1.5], [0.06, 0.06, 6.6, 0.06], 'orange'),
      rail([19.0, 0, -3.25, -1.5], [0.06, 0.06, 3.3, 0.06], 'mint'),
    ],
    blocks: [{ at: [10.6, 2.1, 15.2, 0.35], col: 'mustard', name: 'crate' }],
    checks: [[5.4, 0, 6.5, 0], [14.6, 0, 0, 0], [23.0, 0, 0, 0]],
    shard: [10.6, 2.1, 17.95, 1.0],
    reset: () => { su = OPEN + MOVE; du = 0; },
    solids: [
      { t: 'tiger', at: [8.0, -4.6, 6.5, 2.6], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
      { t: 'c24', at: [14.0, 4.6, 0, 3.2], P: [0.75], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
      { t: 'duo', at: [19.0, 3.8, -6.5, 1.4], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
    ],
  });
})();
