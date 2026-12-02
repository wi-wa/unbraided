'use strict';
// Four ellipses round a star, one inside the next: ring k reaches 22, 18, 14.3, 11.5 m along its long axis and
// 18, 14.3, 11.5, 7.2 m along its short one, so each ring's short ends are level with the next one's long ends.
// Two rings meet only on an axis both planes have: level there if they reach the same distance (walk across),
// otherwise one passes over the other (you can only drop). Nothing climbs. Three spheres, each holding two rings:
// p (rings 1 and 2) on the pad at -y, where ring 1's long end comes through; q (rings 2 and 3) in the upper room of
// the tower on +x, at 14.3 m, open along z; r (rings 3 and 4) in the lower room, at 11.5 m, open along w. You walk
// into a room only off a ring END at its height, running its way. The beacon hangs where ring 4's short end passes
// +z. Every marker starts on x. Start: ring 1 Y·x, 2 X·z, 3 X·z, 4 X·y (long axis in capitals).
// Shortest solution: six pushes (J_peri.js, with falls and checkpoints allowed); no other order is as short.
//  1. On the pad push p from x to w: ring 1 turns to Y·w, ring 2 to W·z.
//  2. Ride ring 1 to its short end on w, turn to find ring 2 crossing there level, and step across.
//  3. Ride ring 2 to its short end on z; ring 3's short end passes under it there: drop onto it.
//  4. Ride ring 3 to its long end on +x and walk into the upper room along z.
//  5. Push q from x to z (ring 2 W·x, ring 3 Z·x).
//  6. Push q from z to w (ring 2 Z·x, ring 3 W·x): ring 2's short end now runs along z through this room.
//  7. Walk out on ring 2, ride it to -x, find ring 3 passing beneath, and drop onto it.
//  8. Ride ring 3 to its short end on +x and walk into the lower room along w.
//  9. Push r from x to y, 10. y to z, 11. z to x: the marker goes once round a triangle, so ring 3 is back as it was
//     (W·x, still docked here) while ring 4 has gone from X·y to X·z.
// 12. Out on ring 3 to -x, where ring 4's long end crosses level, and step across.
// 13. Ride ring 4 to its short end on +z: the beacon.
// The shard hangs at ring 4's short end on -y. Ring 4 keeps that end there until r is pushed: after step 7, where
// ring 3 lands you at -x, ring 4's long end crosses it level; step across and walk ring 4 round to -y, and back.
{
  if (!World.SHAPES.ering) World.addShape('ering', {
    // an elliptical band: semi-axes P[0] (local x) and P[1] (local y), P[4] thick each side of the curve,
    // P[2] and P[3] half-widths along local z and w. The nearest point of the ellipse by three curvature steps.
    name: 'elliptical ring',
    sd: (q, P) => {
      const a = P[0], b = P[1], k = a * a - b * b, px = Math.abs(q[0]), py = Math.abs(q[1]);
      let tx = 0.70711, ty = 0.70711;
      for (let i = 0; i < 3; i++) {
        const ex = k * tx * tx * tx / a, ey = -k * ty * ty * ty / b, rx = a * tx - ex, ry = b * ty - ey, sx = px - ex, sy = py - ey,
          f = Math.hypot(rx, ry) / Math.max(Math.hypot(sx, sy), 1e-9);
        tx = Math.min(1, Math.max(0, (sx * f + ex) / a)); ty = Math.min(1, Math.max(0, (sy * f + ey) / b));
        const l = Math.max(Math.hypot(tx, ty), 1e-6); tx /= l; ty /= l;
      }
      const d = Math.hypot(px - a * tx, py - b * ty) - P[4], z = Math.abs(q[2]) - P[2], w = Math.abs(q[3]) - P[3];
      return Math.hypot(Math.max(d, 0), Math.max(z, 0), Math.max(w, 0)) + Math.min(Math.max(d, z, w), 0);
    },
    gl: (P) => 'sdERing(q,' + [P[0], P[1], P[2], P[3], P[4]].map(World.fmt.f).join(',') + ')',
    br: (P) => Math.hypot(Math.max(P[0], P[1]) + P[4], P[2], P[3]),
    glsl: `float sdERing(vec4 q, float a, float b, float hz, float hw, float ht){
  vec2 p = abs(q.xy), ab = vec2(a, b), t = vec2(0.70711);
  float k = a * a - b * b;
  for (int i = 0; i < 3; i++) {
    vec2 e = vec2(k * t.x * t.x * t.x / a, -k * t.y * t.y * t.y / b), r = ab * t - e, s = p - e;
    t = clamp((s * (length(r) / max(length(s), 1e-9)) + e) / ab, 0.0, 1.0);
    t /= max(length(t), 1e-6);
  }
  return box3(vec3(length(p - ab * t) - ht, abs(q.z) - hz, abs(q.w) - hw));
}`,
  });
  // a frame: the box of half-sizes P[0..3] with the box P[4..7] taken out of its middle
  if (!World.SHAPES.jframe) World.addShape('jframe', {
    name: 'frame',
    sd: (q, P) => { const bx = (o) => { const a = [0, 1, 2, 3].map((k) => Math.abs(q[k]) - P[o + k]); return Math.hypot(...a.map((v) => Math.max(v, 0))) + Math.min(Math.max(...a), 0); };
      return Math.max(bx(0), -bx(4)); },
    gl: (P) => `sdJFrame(q,${World.fmt.v4(P.slice(0, 4))},${World.fmt.v4(P.slice(4, 8))})`,
    br: (P) => Math.hypot(P[0], P[1], P[2], P[3]),
    glsl: `float sdJFrame(vec4 q, vec4 h, vec4 i){
  vec4 a = abs(q) - h, b = abs(q) - i;
  return max(length(max(a, 0.0)) + min(max(max(a.x, a.y), max(a.z, a.w)), 0.0), -(length(max(b, 0.0)) + min(max(max(b.x, b.y), max(b.z, b.w)), 0.0)));
}`,
  });
  const stream = (v) => (q, b) => { const tx = -q[1] / (b.P[1] * b.P[1]), ty = q[0] / (b.P[0] * b.P[0]), l = Math.hypot(tx, ty) || 1; return [v * tx / l, v * ty / l, 0, 0]; };
  const X = [1, 0, 0, 0], Y = [0, 1, 0, 0], Z = [0, 0, 1, 0], Wd = [0, 0, 0, 1];
  // the pad's rails: a frame across each face, and a door in it that sinks while ring 1 runs through it that way
  const PAD = 22.13, rail = (k, s) => {
    const at = [0, -PAD - 0.35, 0, 0], P = [1.3, 0.35, 1.3, 1.3, 0.85, 1, 0.85, 0.85]; at[k] = s * 1.32; P[k] = 0.04; P[4 + k] = 1;
    return { shape: 'jframe', at, P, look: 'metal', col: 'hull', name: 'rail' };
  }, door = (k, s) => {
    const at = [0, -PAD - 0.35, 0, 0], P = [0.85, 0.35, 0.85, 0.85]; at[k] = s * 1.32; P[k] = 0.04;
    return { shape: 'box', at, P, look: 'metal', col: 'steel', name: 'door', drive: (b, ctx) => {
      const me = ctx.World.body('ring 1').mech, f = me.frame, open = !me.turning && Math.abs(f[0][1]) > 0.99 && Math.abs(f[1][k]) > 0.99;
      b.k = Math.min(1, Math.max(0, (b.k || 0) + (open ? 1 : -1) * ctx.dt / 0.5)); if (!ctx.dt) b.k = open ? 1 : 0;
      b.c = b.c0.slice(); b.c[1] += 1.1 * b.k; } };
  };
  // the tower on +x: floors 0.05 m above the ring that docks there, so a ring turning underneath never carries you
  const RF = 11.65, QF = 14.45, wall = (r0, h, k, s) => { const at = [r0 + h, 0, 0, 0], P = [h, 1.4, 1.4, 1.4]; at[k] = s * 1.35; P[k] = 0.05; return { shape: 'box', at, P, look: 'metal', col: 'mustard', name: 'tower' }; };
  const ring = (n, a, b, plane, cons, v, col, look = 'rail') => ({ shape: 'ering', at: [0, 0, 0, 0], P: [a, b, 0.8, 0.8, 0.08 + 0.005 * (a - 11.5)], mech: { link: true, console: cons, spin: 0, slew: 0.6, plane }, flow: stream(v), look, col, name: n });
  level({
    id: 'perihelion', zone: 2,
    name: 'Perihelion',
    hint: 'Four ellipses round the star, each one\'s short ends level with the next one\'s long ends. The list top right gives each ring\'s plane, long axis first in capitals. Rings meet only on an axis both planes have: level there if they reach the same distance, so you can walk across, and otherwise you can only drop. Each sphere holds two rings and swaps two axes in both: p is here, q and r are in the two rooms of the tower on +x. You walk into a room only off a ring end at its height, running the way it opens. The beacon hangs where ring 4\'s short end passes +z.',
    lesson: 'A ring\'s ends are where it docks and where it crosses its neighbours, and a quarter turn in its own plane swaps them. Each room let you turn the rings around you, and the last sphere went round a triangle so that ring 3 came back to the room while ring 4 turned its short end to the beacon.',
    gravity: { type: 'wells' },
    start: { at: [-0.4, -PAD, -1.0, 0], up: [0, -1, 0, 0], F: [1, 0, 0, 0], pitch: -0.6 },
    goal: [0, 0, 7.3, 0], goalUp: Z,
    // the beacon hangs in space where ring 4's short end passes; the engine drops a goal onto whatever is under it
    // (here the star), so put it back
    reset: (ctx) => { const g = ctx.World.goal; g[0] = 0; g[1] = 0; g[2] = 7.3; g[3] = 0; },
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [5], gravity: { g0: 12, r0: 22, soi: 36, core: 5.25 }, look: 'sun', name: 'star' },
      ring('ring 1', 22, 18, [Y, X], ['p'], 0.22, ['steel', 'hull']),
      ring('ring 2', 18, 14.3, [X, Z], ['p', 'q'], -0.2, ['teal', 'navy'], 'metal'),
      ring('ring 3', 14.3, 11.5, [X, Z], ['q', 'r'], 0.18, ['mustard', 'hull']),
      ring('ring 4', 11.5, 7.2, [X, Y], ['r'], -0.16, ['coral', 'hull'], 'machine'),
      // the pad, its rails and doors, and sphere p
      { shape: 'box', at: [0, -PAD + 0.1, 0, 0], P: [1.3, 0.1, 1.3, 1.3], look: 'metal', col: 'hull', name: 'pad' },
      ...[0, 2, 3].flatMap((k) => [rail(k, 1), rail(k, -1), door(k, 1), door(k, -1)]),
      { shape: 'glome', at: [-1.0, -PAD - 0.95, 1.0, 1.0], P: [0.4], console: { id: 'p', marker: X, snap: true }, solid: false, name: 'sphere p' },
      { shape: 'box', at: [-1.0, -PAD - 0.4, 1.0, 1.0], P: [0.05, 0.4, 0.05, 0.05], look: 'metal', col: 'steel', name: 'post' },
      // the lower room (r): floor, walls across y and z, open along w; its ceiling is the upper room's floor
      { shape: 'box', at: [RF - 0.075, 0, 0, 0], P: [0.075, 1.4, 1.4, 0.8], look: 'metal', col: 'hull', name: 'lower room' },
      wall(RF, 1.32, 1, 1), wall(RF, 1.32, 1, -1), wall(RF, 1.32, 2, 1), wall(RF, 1.32, 2, -1),
      { shape: 'glome', at: [RF + 1.1, 0, 0, -0.45], P: [0.35], console: { id: 'r', marker: X, snap: true, reach: 0.8 }, solid: false, name: 'sphere r' },
      // the upper room (q): open along z
      { shape: 'box', at: [QF - 0.075, 0, 0, 0], P: [0.075, 1.4, 0.8, 1.4], look: 'metal', col: 'hull', name: 'upper room' },
      { shape: 'box', at: [RF + 2.66, 0, 0, 0], P: [0.05, 1.4, 1.4, 1.4], look: 'metal', col: 'hull', name: 'lower ceiling' },
      wall(QF, 1.25, 1, 1), wall(QF, 1.25, 1, -1), wall(QF, 1.25, 3, 1), wall(QF, 1.25, 3, -1),
      { shape: 'box', at: [QF + 2.54, 0, 0, 0], P: [0.05, 1.45, 1.45, 1.45], look: 'metal', col: 'hull', name: 'tower roof' },
      { shape: 'glome', at: [QF + 1.1, 0, -0.45, 0], P: [0.35], console: { id: 'q', marker: X, snap: true, reach: 0.8 }, solid: false, name: 'sphere q' },
    ],
    checks: [{ at: [QF, 0, 0.45, 0], up: X }, { at: [RF, 0, 0, 0.45], up: X }],
    shard: [0, -8.15, 0, 0],
    solids: [
      // the station round the beacon: hoops inside hoops, nothing to stand on
      { t: 'ring', at: [0, 0, 7.3, 0], P: [1.6, 0.04, 0.05, 0.05], spin: [[0, 1, 0.3]], col: ['steel', 'hull'] },
      { t: 'ring', at: [0, 0, 7.3, 0], P: [1.1, 0.04, 0.05, 0.05], rot: [[1, 3, Math.PI / 2]], spin: [[0, 3, -0.4]], col: ['mustard', 'hull'] },
      { t: 'c5', at: [0, 0, 8.9, 0], P: [0.3], spin: [[0, 1, 0.5], [2, 3, 0.4]], col: ['glow', 'cream'] },
      { t: 'c16', at: [-12, 9, 12, 9], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
      { t: 'ring', at: [0, 0, 0, 0], P: [25.5, 0.04, 0.04, 0.04], rot: [[0, 3, 0.5]], spin: [[0, 1, 0.04]], col: ['steel', 'hull'] },
    ],
  });
}
