'use strict';
// A Möbius band with a rail along its edge. It has one side, so the plate under the floor, the
// gate above it and the cage are all on the same face: far apart along it, but only the thickness
// of the band apart. And it has one edge: in two places the edge is rolled, and stepping over it
// there puts you where a whole lap of walking would. A plate works the things of its own colour
// for as long as the block rests on it, and the violet one shuts the first rolled edge while it
// opens the gate: so the block goes over the edge, and then you have to go round.
//
//  1. Look: the beacon is in the cage in front of you, its door pink. In the floor are two
//     gratings: under one lies a violet plate, under the other a pink one, both on the other face.
//     Behind you a violet gate closes the band; beside it the rail has a gap, where the edge is rolled.
//  2. Pick the block up and walk over the rolled edge: you are on the other face, under the floor.
//  3. A grille crosses the band here and the violet plate lies just beyond it. Set the block down
//     through the grille, onto the plate. Up on top the violet gate opens; the violet shutter
//     closes the rolled edge you came over.
//  4. So walk on, away from the grille: round the bend, along the twist, round the other bend.
//     You come out on top, behind the cage, without having crossed an edge.
//  5. Walk through the violet gate.
//  6. Keep walking: bend, twist, bend. You arrive under the floor again, on the far side of the
//     grille, where the block is.
//  7. Lift the block off the violet plate. (The gate shuts, a lap and a half behind you.)
//  8. Set it on the pink plate. The cage opens, and so does a pink shutter: the second rolled
//     edge, which lies in the hidden direction. Turn to find it.
//  9. Walk over that edge: you are on top again, beside the cage.
// 10. Walk into the cage.
//
// The shard is on the twist, off to the hidden side, where the band stands on edge.
{
  const RB = 2.8, L = 5, WIDE = 1.5, HZ = 1.4, HT = 0.2;      // the band: bend radius, half a straight, half width, half depth, half thickness
  const TOP = -RB + HT, UND = -RB - HT, MID = -RB;             // the bottom straight: its inner face (where you start), its outer face, its middle
  const f = World.fmt.f, v4 = World.fmt.v4, PI = Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const LAP = 4 * L + 2 * PI * RB, PU = LAP / 30;              // rail posts: thirty to a lap
  const RH = 1.04, VR = WIDE - 0.04, ZR = HZ - 0.04;           // the rail: its height, and where it stands
  // where the rail stops for a rolled edge: [middle and half length along the band, half length across]
  const GAP1 = [L + 1.2, 0.75, 1.05], GAP4 = [L - 2.2, 0.55, 1.2];
  // the gratings: portholes through the band with slim bars across their top
  const WIN = [[-1.95, 0.35, -0.1], [-3.0, -0.6, 0.3]], WR = 0.5;   // (far enough apart that one block cannot weigh both plates)

  /* Where a point is in the band's own terms: how far along (u), how far off its middle sheet (n), how far across (v). */
  const along = (q) => {
    const x = q[0], w = q[3]; let rr, u;
    if (x > L) { rr = Math.hypot(x - L, w) - RB; u = 2 * L + RB * (Math.atan2(w, x - L) + PI / 2); }
    else if (x < -L) { rr = Math.hypot(x + L, w) - RB; u = 4 * L + PI * RB + RB * Math.atan2(-(x + L), w); }
    else if (w < 0) { rr = -w - RB; u = x + L; }
    else { rr = w - RB; u = 2 * L + PI * RB + (L - x); }
    const k = clamp((u - (2 * L + PI * RB)) / (2 * L), 0, 1), a2 = PI * k * k * (3 - 2 * k), c = Math.cos(a2), s = Math.sin(a2);
    return [u, rr * c + q[1] * s, -rr * s + q[1] * c];
  };
  const GL_ALONG = `  float x = q.x, w = q.w, rr, u;
  if (x > ${f(L)}) { rr = length(vec2(x - ${f(L)}, w)) - ${f(RB)}; u = ${f(2 * L)} + ${f(RB)} * (atan(w, x - ${f(L)}) + 1.57079633); }
  else if (x < ${f(-L)}) { rr = length(vec2(x + ${f(L)}, w)) - ${f(RB)}; u = ${f(4 * L + PI * RB)} + ${f(RB)} * atan(-(x + ${f(L)}), w); }
  else if (w < 0.0) { rr = -w - ${f(RB)}; u = x + ${f(L)}; }
  else { rr = w - ${f(RB)}; u = ${f(2 * L + PI * RB)} + (${f(L)} - x); }
  float k = clamp((u - ${f(2 * L + PI * RB)}) / ${f(2 * L)}, 0.0, 1.0), a2 = 3.14159265 * k * k * (3.0 - 2.0 * k);
  float c = cos(a2), s = sin(a2), n = rr * c + q.y * s, v = -rr * s + q.y * c;`;

  /* The band itself: the engine's Möbius band with the portholes cut through its bottom straight. */
  World.addShape('mb-band', {
    name: 'Möbius band',
    sd: (q, P) => {
      let d = World.SHAPES.mobius.sd(q, P);
      for (const c of WIN) {
        const r = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) - WR;
        let bx = q[0] - c[0]; bx -= 0.3 * Math.round(bx / 0.3);
        d = Math.min(Math.max(d, -Math.max(r, Math.abs(q[3] - MID) - 0.6)), Math.max(Math.abs(bx) - 0.06, r, Math.abs(q[3] - (TOP - 0.03)) - 0.03));
      }
      return d;
    },
    gl: (P) => `sdMbBand(q)`,
    br: (P) => Math.hypot(L + RB + WIDE, HZ, WIDE, RB + WIDE),
    glsl: `float sdMbBand(vec4 q){
  float d = sdMobius(q,${[RB, L, WIDE, HZ, HT].map(f).join(',')});
${WIN.map((c) => `  { float r = length(q.xyz - vec3(${c.map(f).join(',')})) - ${f(WR)}, bx = q.x - ${f(c[0])}; bx -= 0.3 * floor(bx / 0.3 + 0.5);
    d = min(max(d, -max(r, abs(q.w - ${f(MID)}) - 0.6)), max(max(abs(bx) - 0.06, r), abs(q.w - ${f(TOP - 0.03)}) - 0.03)); }`).join('\n')}
  return d;
}`,
  });

  /* The rail: two bars on posts along every edge of the band, on both faces, all the way round;
     it follows the twist because it is laid out in the band's own terms. Nothing the size of a
     foot gets through it. It stops where an edge is rolled. */
  World.addShape('mb-rail', {
    name: 'rail',
    sd: (q, P) => {
      const [u, n, v] = along(q), z = q[2], m = Math.abs(n) - HT, hgt = Math.abs(m - RH / 2) - RH / 2, uu = u - PU * Math.round(u / PU);
      const lat = Math.min(Math.abs(Math.abs(m - 0.75) - 0.25) - 0.035, Math.abs(uu) - 0.035);
      let dv = Math.max(Math.abs(Math.abs(v) - VR) - 0.03, hgt, Math.abs(z) - HZ, lat);
      dv = Math.max(dv, -Math.max(Math.abs(u - GAP1[0]) - GAP1[1], -v, Math.abs(z) - GAP1[2]));
      let dz = Math.max(Math.abs(Math.abs(z) - ZR) - 0.03, hgt, Math.abs(v) - WIDE, lat);
      dz = Math.max(dz, -Math.max(Math.abs(u - GAP4[0]) - GAP4[1], -z, Math.abs(v) - GAP4[2]));
      return Math.min(dv, dz);
    },
    gl: (P) => `sdMbRail(q)`,
    br: (P) => Math.hypot(L + RB + WIDE + RH, HZ, WIDE + RH, RB + WIDE + RH),
    glsl: `float sdMbRail(vec4 q){
${GL_ALONG}
  float m = abs(n) - ${f(HT)}, hgt = abs(m - ${f(RH / 2)}) - ${f(RH / 2)}, uu = u - ${f(PU)} * floor(u / ${f(PU)} + 0.5);
  float lat = min(abs(abs(m - 0.75) - 0.25) - 0.035, abs(uu) - 0.035);
  float dv = max(max(abs(abs(v) - ${f(VR)}) - 0.03, hgt), max(abs(q.z) - ${f(HZ)}, lat));
  dv = max(dv, -max(max(abs(u - ${f(GAP1[0])}) - ${f(GAP1[1])}, -v), abs(q.z) - ${f(GAP1[2])}));
  float dz = max(max(abs(abs(q.z) - ${f(ZR)}) - 0.03, hgt), max(abs(v) - ${f(WIDE)}, lat));
  dz = max(dz, -max(max(abs(u - ${f(GAP4[0])}) - ${f(GAP4[1])}, -q.z), abs(v) - ${f(GAP4[2])}));
  return min(dv, dz) * 0.6;
}`,
  });

  /* A grille: of a box (half-sizes P[0..3]) only a lattice is solid: bars P[4] thick, about 0.36
     apart up the wall (along w), and posts about P[5] apart across it. */
  World.addShape('mb-grille', {
    name: 'grille',
    sd: (q, P) => {
      const a = [0, 1, 2, 3].map((k) => Math.abs(q[k]) - P[k]);
      let lat = 1e9;
      for (let k = 0; k < 4; k++) if (P[k] > P[4]) {
        const st = (2 * P[k] - P[4]) / Math.max(1, Math.round((2 * P[k] - P[4]) / (k === 3 ? 0.36 : P[5]))), t = q[k] + P[k] - 0.5 * P[4];
        lat = Math.min(lat, Math.abs(t - st * Math.round(t / st)) - 0.5 * P[4]);
      }
      return Math.max(Math.hypot(...a.map((x) => Math.max(x, 0))) + Math.min(Math.max(...a), 0), lat);
    },
    gl: (P) => `sdMbGrille(q,${v4(P)},${f(P[4])},${f(P[5])})`,
    br: (P) => Math.hypot(P[0], P[1], P[2], P[3]),
    glsl: `float sdMbGrille(vec4 q, vec4 h, float b, float post){
  vec4 a = abs(q) - h;
  float lat = 1e9;
  for (int k = 0; k < 4; k++) if (h[k] > b) {
    float st = (2.0 * h[k] - b) / max(1.0, floor((2.0 * h[k] - b) / (k == 3 ? 0.36 : post) + 0.5)), t = q[k] + h[k] - 0.5 * b;
    lat = min(lat, abs(t - st * floor(t / st + 0.5)) - 0.5 * b);
  }
  return max(length(max(a, 0.0)) + min(max(max(a.x, a.y), max(a.z, a.w)), 0.0), lat);
}`,
  });

  const grille = (at, P, post, more) => Object.assign({ shape: 'mb-grille', at, P: P.concat(0.07, post), look: 'scenery', col: ['steel', 'hull'], name: 'grille' }, more);
  const fin = (at, P) => ({ shape: 'box', at, P, look: 'metal', col: 'hull', name: 'hoop' });
  // the cage: against the rail on the y- side, so there is room to walk past it
  const CX = -4.1, CY = -0.66, CA = 0.8, CW = TOP + 0.8;

  level({
    id: 'mobius', zone: 1,
    name: 'Möbius',
    hint: 'A Möbius band has one side, and your boots hold on to it: a jump barely leaves it. The beacon is in the cage in front of you. A plate works whatever has its colour for as long as something rests on it; E picks the block up and sets it down an arm\'s length in front of you. The gratings in the floor show what lies on the other face. A rail runs along every edge, but where it stops the edge is rolled over, and there you can walk round it.',
    lesson: 'The plates under the floor and the cage above them were on the same side all along: there is only one. You walked the whole of it, top and underneath, without crossing an edge, and found the block you had left behind waiting on the far side of the grille. The edge is one edge too, and a step over it is as long as a lap.',
    gravity: { type: 'wells' },
    hop: 80,                                 // the boots hold hard: a hop is half a metre and comes straight back
    start: { at: [-0.6, 0.2, 0, TOP + 0.6], up: [0, 0, 0, 1], F: [-1, 0, 0, 0], R: [0, -1, 0, 0] },
    goal: [CX, CY, 0, TOP + 0.6],
    goalUp: [0, 0, 0, 1],
    bodies: [
      { shape: 'mb-band', at: [0, 0, 0, 0], P: [RB, L, WIDE, HZ, HT], sticky: true, look: 'sticky', col: 'teal', name: 'Möbius band' },
      { shape: 'mb-rail', at: [0, 0, 0, 0], P: [RB, L, WIDE, HZ, HT], look: 'scenery', col: ['steel', 'hull'], name: 'rail' },

      // the first rolled edge (on y+, in plain view) inside its hoop; the violet shutter closes it while the violet plate is down
      { shape: 'rtess', at: [1.2, WIDE, 0, MID], P: [0.7, 0.4, 1.0, 0.4, 0.4], sticky: true, look: 'sticky', col: 'mint', name: 'rolled edge' },
      fin([0.45, 1.75, 0, MID], [0.05, 0.75, 1.1, 1.45]), fin([1.95, 1.75, 0, MID], [0.05, 0.75, 1.1, 1.45]),
      fin([1.2, 1.75, 1.05, MID], [0.8, 0.75, 0.05, 1.45]), fin([1.2, 1.75, -1.05, MID], [0.8, 0.75, 0.05, 1.45]),
      { shape: 'box', at: [1.2, 4.6, 0, MID], P: [0.7, 0.8, 1.0, 0.05], col: 'violet', gate: { when: 'v', by: [0, -1.9, 0, 0] }, name: 'shutter' },

      // the second (on z+, the hidden side); the pink shutter opens it while the pink plate is down
      { shape: 'rtess', at: [-2.2, 0, HZ, MID], P: [0.5, 1.1, 0.4, 0.4, 0.4], sticky: true, look: 'sticky', col: 'mint', name: 'rolled edge' },
      fin([-2.75, 0, 1.65, MID], [0.05, 1.2, 0.75, 1.45]), fin([-1.65, 0, 1.65, MID], [0.05, 1.2, 0.75, 1.45]),
      fin([-2.2, 1.15, 1.65, MID], [0.6, 0.05, 0.75, 1.45]), fin([-2.2, -1.15, 1.65, MID], [0.6, 0.05, 0.75, 1.45]),
      { shape: 'box', at: [-2.2, 0, 2.6, MID], P: [0.5, 1.1, 0.8, 0.05], col: 'pink', gate: { when: 'q', by: [0, 0, 1.9, 0] }, name: 'shutter' },

      // on top: the violet gate across the band, in its frame
      { shape: 'box', at: [2.6, 0, 0, TOP + 0.85], P: [0.06, WIDE, HZ, 0.85], col: 'violet', gate: { when: 'v', by: [0, 0, 0, 1.95] }, name: 'gate' },
      { shape: 'box', at: [2.6, WIDE + 0.1, 0, TOP + 1.85], P: [0.1, 0.1, HZ, 1.85], look: 'metal', col: 'hull', name: 'gate frame' },
      { shape: 'box', at: [2.6, -WIDE - 0.1, 0, TOP + 1.85], P: [0.1, 0.1, HZ, 1.85], look: 'metal', col: 'hull', name: 'gate frame' },

      // underneath: the grille across the band
      grille([-1.4, 0, 0, UND - 0.8], [0.04, WIDE, HZ, 0.8], 1.5),

      // the cage round the beacon; its door faces along the band
      grille([CX - CA, CY, 0, CW], [0.04, CA + 0.04, CA + 0.04, 0.8], 1.6, { name: 'cage' }),
      grille([CX, CY + CA, 0, CW], [CA + 0.04, 0.04, CA + 0.04, 0.8], 1.6, { name: 'cage' }),
      grille([CX, CY, CA, CW], [CA + 0.04, CA + 0.04, 0.04, 0.8], 1.6, { name: 'cage' }),
      grille([CX, CY, -CA, CW], [CA + 0.04, CA + 0.04, 0.04, 0.8], 1.6, { name: 'cage' }),
      grille([CX + CA, CY, 0, CW], [0.04, CA - 0.04, CA - 0.04, 0.8], 1.6, { look: undefined, col: 'pink', name: 'cage door', gate: { when: 'q', by: [0, 0, 0, 1.9] } }),

      // what holds it all up: an axle through the middle of the loop, outside the rails
      { shape: 'box', at: [-0.4, 0, 0, 0], P: [0.1, 2.3, 0.1, 0.1], look: 'metal', col: 'hull', name: 'axle' },
      { shape: 'box', at: [-0.4, 2.2, 0, -1.5], P: [0.07, 0.07, 0.07, 1.5], look: 'metal', col: 'steel', name: 'strut' },
      { shape: 'box', at: [-0.4, -2.2, 0, -1.5], P: [0.07, 0.07, 0.07, 1.5], look: 'metal', col: 'steel', name: 'strut' },
      { shape: 'box', at: [-0.4, 1.9, 0, -3.0], P: [0.07, 0.37, 0.07, 0.07], look: 'metal', col: 'steel', name: 'strut' },
      { shape: 'box', at: [-0.4, -1.9, 0, -3.0], P: [0.07, 0.37, 0.07, 0.07], look: 'metal', col: 'steel', name: 'strut' },
    ],
    plates: [
      { id: 'v', at: [-1.95, 0.35, -0.1, UND], up: [0, 0, 0, -1], r: 0.5, col: 'violet', sticky: true },
      { id: 'q', at: [-3.0, -0.6, 0.3, UND], up: [0, 0, 0, -1], r: 0.5, col: 'pink', sticky: true },
    ],
    blocks: [{ at: [0.3, -0.8, 0.3, TOP + 0.35], up: [0, 0, 0, 1], col: 'mustard' }],
    // halfway along the twist, where the band stands on edge: off to the hidden side, near its far rim
    shard: [0, 0.95, 1.1, RB + 1.05],
    solids: [
      { t: 'c16', at: [0, 0, 0, 0], P: [0.5], spin: [[0, 3, 0.5], [1, 2, 0.35]], col: ['mustard', 'coral'] },
      { t: 'tess', at: [-9, 7, 5, 3], P: [0.8, 0.8, 0.8, 0.8], spin: [[0, 3, 0.3], [1, 2, 0.2]], col: ['violet', 'pink'] },
      { t: 'c24', at: [10, -6, -5, -4], P: [0.7], spin: [[0, 2, 0.3], [1, 3, 0.25]], col: ['teal', 'mint'] },
    ],
  });
}
