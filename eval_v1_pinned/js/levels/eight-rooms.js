'use strict';
// The surface of a hypercube: eight cubic rooms, each touching the six that are not its
// opposite. Everything is sticky, so walking over a ridge puts you in the next room with
// your up turned a quarter round. Most ridges are fenced; four are gates. Two rooms (w+,
// where you start, and w-, where the beacon is) are cut in two by a railing across x. A
// railing across a room ends where the room does, so its far side is two ridges away: out
// through a side the railing runs into, and back in behind it. And a block can be set down
// over a railing, where you cannot go.
//
//  1. Look round the first room: a railing ahead with a violet plate just behind it, fences,
//     a pink gate on the left, and on the hidden side (z+) a violet gate.
//  2. Pick the block up and set it down over the railing, on the violet plate. The violet
//     gate on the z side opens; the one beyond the railing (x+), which stood open, shuts.
//  3. Go out through the z+ gate, walk past the end of the railing in the blue room (there
//     is no railing there), and come back in behind it.
//  4. Take the block off the plate. The way you came shuts and the way on (x+) opens.
//  5. Carry the block over into x+ and down into w-, the room opposite. You arrive on its
//     east side: the beacon is here, in a cage, and a railing runs across this room too.
//  6. Set the block down over that railing, on the pink plate. The pink gate, back in the
//     first room on its y- side, opens.
//  7. Walk back up to the first room, through the pink gate into y-, on into x- (the room
//     opposite x+), and down into w- again: this time you arrive on its west side.
//  8. Take the block off the pink plate (the pink gate shuts behind you; you are past it) and
//     set it on the cyan plate. The cage opens, and so does the cyan gate on the z- side.
//  9. Go out through the cyan gate, past the end of the railing in the dark blue room, and
//     back in on the east side.
// 10. Walk into the cage.
//
// Why nothing shorter works: the violet plate is out of reach except over the railing; the
// way on (x+) is shut exactly while the way round (z+) is open, so the block has to come
// along; the cyan plate is two metres beyond the railing in w-, too far to reach over, and
// it is the only thing that opens the cage; the only way to the west side is the pink gate,
// which is open only while the block lies on the pink plate, so you walk round without it.
// The hypercube pulls hard toward its middle, so a hop lifts you a hand's breadth: no fence,
// railing or block can be climbed.
//
// The shard is in y+, the one room the way never enters: its only open ridge is from z-.
{
  const H = 3.5;                       // half the side of a room
  /* A grille: of a box (half-sizes P[0..3]) only a lattice is solid: rails P[4] thick and about
     P[6] apart across the axis P[5] (the up of the room it stands in), and posts about P[7]
     apart across the others. In any slice it shows as rails with now and then a post. Nothing
     the size of a foot gets between the rails. */
  const pitches = new Map(), pitch = (P) => { let st = pitches.get(P); if (!st) pitches.set(P, st = [0, 1, 2, 3].map((k) => (P[k] > P[4] ? (2 * P[k] - P[4]) / Math.max(1, Math.round((2 * P[k] - P[4]) / (k === P[5] ? P[6] : P[7]))) : 0))); return st; };
  World.addShape('er-grille', {
    name: 'grille',
    sd: (q, P) => {
      const a = [0, 1, 2, 3].map((k) => Math.abs(q[k]) - P[k]), st = pitch(P);
      let lat = 1e9;
      for (let k = 0; k < 4; k++) if (st[k]) { const u = q[k] + P[k] - 0.5 * P[4]; lat = Math.min(lat, Math.abs(u - st[k] * Math.round(u / st[k])) - 0.5 * P[4]); }
      return Math.max(Math.hypot(...a.map((v) => Math.max(v, 0))) + Math.min(Math.max(...a), 0), lat);
    },
    // (an axis with no lattice gets a pitch so long that its one sheet lies far outside the box)
    gl: (P) => { const st = pitch(P); return `sdErGrille(q,${World.fmt.v4(P)},${World.fmt.v4(st.map((v) => v || 1000))},${World.fmt.v4(st.map((v) => (v ? 0 : 400)))},${World.fmt.f(P[4])})`; },
    br: (P) => Math.hypot(P[0], P[1], P[2], P[3]),
    glsl: `float sdErGrille(vec4 q, vec4 h, vec4 st, vec4 off, float b){
  vec4 a = abs(q) - h, u = q + h - 0.5 * b + off;
  vec4 l = abs(u - st * floor(u / st + 0.5)) - 0.5 * b;
  return max(length(max(a, 0.0)) + min(max(max(a.x, a.y), max(a.z, a.w)), 0.0), min(min(l.x, l.y), min(l.z, l.w)));
}`,
  });

  const ridges = rooms(H, 0.8, ['x+ w-', 'x- w-', 'y- x-', 'z- y+'], [
    { ridge: 'w+ z+', when: 's', col: 'violet' },
    { ridge: 'w+ x+', when: 's', col: 'violet' },      // (made the other way round below: shut while the plate is down)
    { ridge: 'w+ y-', when: 'p', col: 'pink' },
    { ridge: 'w- z-', when: 'q', col: 'glow' },
  ]);
  ridges.find((b) => b.gate && b.at[0] > 0 && b.at[3] > 0).gate.not = true;
  // these gates lift clear of the ridge, straight out from the hypercube, instead of sinking into it:
  // a gate that sinks sweeps the floor on both sides, and one coming back up could carry you onto the fences
  for (const b of ridges) if (b.gate) b.gate.by = b.gate.by.map((v) => -v);

  // the cage round the beacon, in w- (where up is -w): four sides and the far end are grilles, the door faces the railing
  const CX = 1.7, CY = 1.3, CA = 0.8, grille = (at, P, post) => ({ shape: 'er-grille', at, P: P.concat(0.07, 3, 0.36, post), look: 'scenery', col: ['steel', 'hull'] }),
    cage = (at, P) => Object.assign(grille(at, P, 1.6), { name: 'cage' }), rail = (x, s) => Object.assign(grille([x, 0, 0, s * (H + 0.35)], [0.05, H - 0.02, H - 0.02, 0.75], 1.4), { name: 'railing' });

  level({
    id: 'eight-rooms', zone: 2,
    name: 'Eight Rooms',
    hint: 'You are standing on a hypercube. Its surface is eight cubic rooms, one facing each way along each axis: red rooms face along x, green along y, blue along z, gold along w, and the paler of a pair is the + side. Your up (the numbers top right) says which room you are in. Every room touches six others, all but the one opposite. A plate works the gates of its own colour for as long as something rests on it. The beacon is in the room opposite this one. The hypercube pulls hard toward its middle: a hop barely leaves the floor.',
    lesson: 'A wall across a room ends where the room ends, and the room next door has no such wall: twice you went out through a side you were not looking at and came back in behind it. The room opposite was two steps away through any of the other six, and the one you went through decided which side of it you arrived on. And the block held a gate open for you on the far side of the hypercube.',
    gravity: { type: 'wells' },
    signs: [{ at: [-0.85,-1.35,0,H], face: [0,1,0], title: 'Across a ridge',
      text: 'Each face of this world is a whole cubic room. Walk across an open ridge and your up direction changes. Look at the colours and the heading panel as you go to keep track of where you are.' }],
    enemies: [{ kind: 'hunter', at: [-2.8,2.9,-H-0.8,2.9], axis: 2 }],
    start: { at: [-2.0, 0, 0, H + 1], up: [0, 0, 0, 1] },
    goal: [CX, CY, 0, -H - 1],
    goalUp: [0, 0, 0, -1],
    bodies: [
      // (it pulls hard toward its middle: that is why a hop off its sticky floor comes straight back down)
      { shape: 'rtess', at: [0, 0, 0, 0], P: [H, H, H, H, 0.8], sticky: true, look: 'sticky', gravity: { g0: 60, r0: 14, soi: 40 }, name: 'hypercube' },
      // the railings across w+ and w-
      rail(0.2, 1), rail(0, -1),
      cage([CX + CA, CY, 0, -H - 0.9], [0.04, CA + 0.04, CA + 0.04, 1.0]),
      cage([CX, CY + CA, 0, -H - 0.9], [CA + 0.04, 0.04, CA + 0.04, 1.0]),
      cage([CX, CY - CA, 0, -H - 0.9], [CA + 0.04, 0.04, CA + 0.04, 1.0]),
      cage([CX, CY, CA, -H - 0.9], [CA + 0.04, CA + 0.04, 0.04, 1.0]),
      cage([CX, CY, -CA, -H - 0.9], [CA + 0.04, CA + 0.04, 0.04, 1.0]),
      Object.assign(cage([CX - CA, CY, 0, -H - 0.9], [0.04, CA - 0.04, CA - 0.04, 1.0]), { look: undefined, col: 'glow', name: 'cage door', gate: { when: 'q', by: [0, 0, 0, 2.1] } }),
    ].concat(ridges),
    plates: [
      { id: 's', at: [0.82, 0, 0, H], r: 0.5, col: 'violet', sticky: true },
      { id: 'p', at: [-0.62, -1.4, 0, -H], up: [0, 0, 0, -1], r: 0.5, col: 'pink', sticky: true },
      { id: 'q', at: [-2.0, 1.3, 0, -H], up: [0, 0, 0, -1], r: 0.55, col: 'glow', sticky: true },
    ],
    blocks: [{ at: [-1.0, 1.3, 0, H + 0.35], up: [0, 0, 0, 1], col: 'mustard' }],
    shard: [1.5, H + 1.0, 1.0, -1.5],
    solids: [
      // one above the middle of each room the way goes through, as a landmark
      { t: 'c24', at: [0, 0, H + 3.4, 0], P: [0.55], spin: [[0, 3, 0.35], [1, 2, 0.25]], col: ['sky', 'ice'] },
      { t: 'c16', at: [H + 3.4, 0, 0, 0], P: [0.7], spin: [[1, 3, 0.4], [0, 2, 0.3]], col: ['coral', 'cream'] },
      { t: 'duo', at: [-H - 3.4, 0, 0, 0], P: [0.5, 0.5], spin: [[1, 2, 0.4], [0, 3, 0.2]], col: ['brick', 'rose'] },
      { t: 'c24', at: [0, 0, -H - 3.4, 0], P: [0.55], spin: [[0, 1, 0.3], [2, 3, 0.25]], col: ['navy', 'sky'] },
    ],
  });
}
