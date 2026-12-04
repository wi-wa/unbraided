'use strict';
// Unbraided. A hoop you carry is linked through a fixed eye: in the slice it cannot come off, but
// the eye only exists near z = 0, so through the hidden direction it is free. Two hoops (mustard),
// two eyes (striped), two hooks that count weight (orange K1 by the window, violet K2), and one more
// "eye" that is really the slice of a 2-sphere in x, y, z (pink S): it pinches shut along z, so a
// hoop can neither come off it nor go on it through z. Only while K2 is weighted is S's +z cap lifted.
//  1. Take H1 off E1 in front of you. Pulled about in the slice it stays threaded (a).
//  2. Face +z (J/Ø): H1 swings out of E1's slab. Step sideways, face +x again: H1 is free.
//  3. Carry H1 round to K1 at z = -1.6, face -x, line up under K1, face +z and walk it on (b): K1 is
//     weighted and the orange door opens. (The window passes a hoop but not you.)
//  4. Through the orange door into the second room, back along the wall to the window.
//  5. Reach through the window facing -x, take H1 and face +z: it comes off K1 through z, into this
//     room. The orange door shuts; you no longer need it.
//  6. Hang H1 on K2 the same way: the violet cap lifts off S, and the violet bolt locks the pink door.
//  7. Take H2 off E2 as in 1-2.
//  8. Bring H2 onto S from +z, through the gap the cap left (c): through z anywhere else it fails.
//  9. Take H1 off K2: the cap shuts with H2 on S for good, the bolt slides off, the pink door opens
//     (it opens while S is weighted and K2 is not).
// 10. Walk to the beacon.
{
  const H = 1.45, ZD = 2.0;   // H: height of every eye and hook; ZD: how far every room reaches either way along z
  const HANG = H + 0.05 + 0.04 - 0.42;   // where a hoop's middle hangs from one
  const YW = [[0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 0, 0]];   // a hoop standing across y (its circle in y-w)
  const ring = (at, extra) => Object.assign({ shape: 'hoop', at: [at[0], at[1], 0, H], P: [0.5, 0.05, 0.25], look: 'machine', col: ['steel', 'slate'], name: 'eye' }, extra || {});
  const post = (x, y, top, bottom) => ({ shape: 'box', at: [x, y, 0, (top + (bottom || 0)) / 2], P: [0.04, 0.04, 0.25, (top - (bottom || 0)) / 2], look: 'metal', col: 'steel', name: 'post' });
  /* A sphere that looks like one more eye: a thin shell round a ball of radius P[0] in the ground (x, y, z),
     at one height. Every slice of it along z is a circle, smaller the further you go, until it closes.
     P[2], P[3]: only the part with s * (z - P[2]) < 0 is there (s = P[3]), so it comes in two pieces, a body and a cap. */
  World.addShape('ch-shell', {
    name: 'sphere',
    sd: (q, P) => Math.max(Math.hypot(Math.hypot(q[0], q[1], q[2]) - P[0], q[3]) - P[1], P[3] * (q[2] - P[2])),
    gl: (P) => `sdChShell(q,${World.fmt.v4(P)})`,
    br: (P) => P[0] + P[1],
    glsl: 'float sdChShell(vec4 q, vec4 P){ return max(length(vec2(length(q.xyz) - P.x, q.w)) - P.y, P.w * (q.z - P.z)); }',
  });
  /* A railing panel: of a box (half-sizes P[0..3]) only rails across local w and posts across local x
     are solid, P[4] thick, about P[5] and P[6] apart. */
  const pitch = (L, b, want) => (2 * L - b) / Math.max(1, Math.round((2 * L - b) / want));
  World.addShape('ch-rail', {
    name: 'railing',
    sd: (q, P) => {
      const a = [0, 1, 2, 3].map((k) => Math.abs(q[k]) - P[k]), b = P[4];
      const box = Math.hypot(...a.map((v) => Math.max(v, 0))) + Math.min(Math.max(...a), 0);
      const sx = pitch(P[0], b, P[5]), sw = pitch(P[3], b, P[6]), ux = q[0] + P[0] - b / 2, uw = q[3] + P[3] - b / 2;
      const lx = Math.abs(ux - sx * Math.floor(ux / sx + 0.5)) - b / 2, lw = Math.abs(uw - sw * Math.floor(uw / sw + 0.5)) - b / 2;
      return Math.max(box, Math.min(lx, lw));
    },
    gl: (P) => `sdChRail(q,${World.fmt.v4(P)},vec2(${World.fmt.f(pitch(P[0], P[4], P[5]))},${World.fmt.f(pitch(P[3], P[4], P[6]))}),${World.fmt.f(P[4])})`,
    br: (P) => Math.hypot(P[0], P[1], P[2], P[3]),
    glsl: `float sdChRail(vec4 q, vec4 h, vec2 st, float b){
  vec4 a = abs(q) - h;
  float box = length(max(a, 0.0)) + min(max(max(a.x, a.y), max(a.z, a.w)), 0.0);
  float ux = q.x + h.x - 0.5 * b, uw = q.w + h.w - 0.5 * b;
  float lx = abs(ux - st.x * floor(ux / st.x + 0.5)) - 0.5 * b, lw = abs(uw - st.y * floor(uw / st.y + 0.5)) - 0.5 * b;
  return max(box, min(lx, lw));
}`,
  });
  // railing along x (on a y face) or along x on a z face
  const railY = (x0, x1, y) => ({ shape: 'ch-rail', at: [(x0 + x1) / 2, y, 0, 0.75], P: [(x1 - x0) / 2, 0.03, ZD, 0.75, 0.06, 1.3, 0.7], look: 'metal', col: 'steel', name: 'railing' });
  const railZ = (x0, x1, z) => ({ shape: 'ch-rail', at: [(x0 + x1) / 2, 0, z, 0.75], P: [(x1 - x0) / 2, 2.0, 0.03, 0.75, 0.06, 1.3, 0.7], look: 'metal', col: 'steel', name: 'railing' });
  const railX = (x) => ({ shape: 'ch-rail', at: [x, 0, 0, 0.75], P: [2.0, 0.03, ZD, 0.75, 0.06, 1.3, 0.7], frame: [[0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], look: 'metal', col: 'steel', name: 'railing' });
  const wall = (y0, y1, x, w0, w1) => ({ c: [x, (y0 + y1) / 2, 0], h: [0.06, (y1 - y0) / 2, ZD], top: w1 === undefined ? 2.8 : w1, bottom: w0 || 0, look: 'wall', col: 'slate' });
  const X0 = -5.4, X1 = 10.6;

  level({
    id: 'the-chain', zone: 1,
    name: 'Unbraided',
    hint: 'You carry a hoop as you took it, and it is solid: it will not pass through an eye in the slice you see. The eyes are only there near z = 0, so J and Ø swing a hoop you hold out of them, or onto them. A hook with a hoop on it counts as weight. The pink eye is not like the others: look at it from the side.',
    lesson: 'Two loops are linked only in three dimensions: with one more direction, any hoop slides off any ring, and onto it. But a sphere is not a ring. In four dimensions a hoop can be linked through a sphere, and that link no sidestep undoes; it could only be made through a gap, and when the gap closed it was for good.',
    start: { at: [-4.0, -0.3, 0] },
    goal: [9.6, 0, 0],
    pieces: [
      { c: [-1.95, 0, 0], h: [3.45, 2.0, ZD], top: 0, thick: 0.2, col: 'cream' },
      { c: [4.8, 0, 0], h: [3.3, 2.0, ZD], top: 0, thick: 0.2, col: 'cream' },
      { c: [9.35, 0, 0], h: [1.25, 2.0, ZD], top: 0, thick: 0.2, col: 'cream' },
      // the first wall: a door (orange) and a window the hook K1 hangs beside
      wall(-2.0, -1.7, 1.5), wall(-0.7, -0.4, 1.5), wall(-0.4, 1.6, 1.5, 0, 0.75), wall(-0.4, 1.6, 1.5, 2.0, 2.8), wall(1.6, 2.0, 1.5),
      { c: [1.5, -1.2, 0], h: [0.06, 0.5, ZD], top: 2.6, bottom: 0, col: 'orange', gate: { when: 'k1', by: [0, 0, 0, -2.65] }, name: 'door' },
      // the second wall: the pink door
      wall(-2.0, -0.6, 8.1), wall(0.6, 2.0, 8.1),
      { c: [8.1, 0, 0], h: [0.06, 0.6, ZD], top: 2.6, bottom: 0, col: 'pink', gate: { when: 'd2', by: [0, 0, 0, -2.65] }, name: 'door' },
      // gantry over the end of the first room, K1 hangs from it
      { c: [0.35, 0, 0], h: [0.05, 1.95, 0.05], top: 2.45, thick: 0.1, look: 'metal', col: 'steel', name: 'beam' },
    ],
    bodies: [
      // E1 and H1
      ring([-1.6, 0.2]), post(-1.6, 0.7, H),
      // K1, on the gantry
      ring([0.85, 0.7], { look: undefined, col: 'orange', gate: { when: 'k1', by: [0, 0, 0, 0] }, name: 'hook' }),
      { shape: 'box', at: [0.35, 0.7, 0, (H + 2.4) / 2], P: [0.04, 0.04, 0.05, (2.4 - H) / 2], look: 'metal', col: 'steel', name: 'rod' },
      { shape: 'box', at: [0.35, -1.95, 0, 1.2], P: [0.05, 0.05, 0.05, 1.2], look: 'metal', col: 'steel', name: 'post' },
      { shape: 'box', at: [0.35, 1.95, 0, 1.2], P: [0.05, 0.05, 0.05, 1.2], look: 'metal', col: 'steel', name: 'post' },
      // E2 and H2
      ring([3.5, 1.0]), post(3.5, 1.5, H),
      // K2: weighted, it lifts the cap off the sphere and bolts the pink door
      ring([5.2, -0.9], { look: undefined, col: 'violet', gate: { when: 'k2', by: [0, 0, 0, 0] }, name: 'hook' }), post(5.2, -1.4, H),
      // S: looks like one more eye, but it is the slice of a sphere; its cap (z > 0.2) lifts while K2 is weighted
      { shape: 'ch-shell', at: [6.8, 0.9, 0, H], P: [0.5, 0.05, 0.2, 1], col: 'pink', gate: { when: 's', by: [0, 0, 0, 0] }, name: 'sphere' },
      { shape: 'ch-shell', at: [6.8, 0.9, 0, H], P: [0.5, 0.05, 0.2, -1], col: 'violet', gate: { when: 'k2', by: [0, 0, 0, 1.0] }, name: 'cap' },
      post(6.8, 1.4, H),
      // the bolt on the pink door
      { shape: 'box', at: [8.0, 0.85, 0, 1.25], P: [0.04, 0.22, 0.3, 0.08], col: 'violet', gate: { when: 'k2', by: [0, -0.4, 0, 0] }, name: 'bolt' },
      // railings all round
      railY(X0, X1, -2.0), railY(X0, X1, 2.0), railZ(X0, X1, -ZD), railZ(X0, X1, ZD), railX(X0), railX(X1),
    ],
    plates: [
      { id: 'k1', at: [0.35, 1.4, 0, 0], r: 0.25, sensor: true, col: 'orange' },
      { id: 'k2', at: [5.2, -1.65, 0, 0], r: 0.25, sensor: true, col: 'violet' },
      { id: 's', at: [6.8, 1.65, 0, 0], r: 0.25, sensor: true, col: 'pink' },
      { id: 'd2', at: [7.8, -0.9, 0, 0], r: 0.25, sensor: true, col: 'pink' },
    ],
    blocks: [
      { hoop: true, at: [-1.6, -0.3, 0, HANG], frame: YW, col: 'mustard', name: 'hoop' },
      { hoop: true, at: [3.5, 0.5, 0, HANG], frame: YW, col: 'mustard', name: 'hoop' },
    ],
    tick: ({ World: W }) => {
      const hangs = (b, sphere) => {
        if (!b) return false;
        return W.blocks.some((h) => h.hoop && !h.carry.held && h.carry.fall < 0 && Math.abs(h.c[3] - HANG) < 0.08 && Math.abs(h.c[2] - b.c[2]) < 0.45
          && Math.abs((sphere ? Math.hypot(h.c[0] - b.c[0], h.c[1] - b.c[1], h.c[2] - b.c[2]) : Math.hypot(h.c[0] - b.c[0], h.c[1] - b.c[1])) - b.P[0]) < 0.15
          && (sphere || Math.abs(h.c[2] - b.c[2]) < 0.3));
      };
      const hooks = W.bodies.filter((b) => b.name === 'hook');
      W.plate('k1').signal = hangs(hooks[0]);
      W.plate('k2').signal = hangs(hooks[1]);
      W.plate('s').signal = hangs(W.body('sphere'), true);
      W.plate('d2').signal = W.plate('s').on && !W.plate('k2').on;
    },
  });
}
