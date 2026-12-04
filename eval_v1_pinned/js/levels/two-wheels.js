'use strict';
// Two ellipses round one star, a long end and a short end each. The outer one reaches 14.8 m
// along its long axis and 11.8 m along its short one; the inner one 11.8 m and 9.2 m. So the inner
// ring's long ends are level with the outer ring's short ends: where those two lie on one
// axis the rings cross and you walk from one to the other. Wherever else they share an axis
// one passes over the other and you can only drop. The one sphere holds both rings: pushing
// its marker from axis u to axis v swaps u and v in both, so the pair turns as one and what
// it carries is where its ends point. The pad hangs on -y at the outer ring's long end
// (its rails drop wherever the ring runs through). The block is in a roofed hut at +w that
// you can only walk into along x, from the inner ring's short end. The station is on +z,
// 9.3 m out; its plate wants the block and opens the cap over the beacon.
// The marker starts on x, which is where the rings cross (outer short = inner long), and it
// carries that role wherever it goes: the crossing goes where the marker goes. To swap the
// other two axes the marker has to go once round a triangle.
//  1. Take the sphere, push the marker x to z (outer y·z, inner z·x).
//  2. Push z to w (outer y·w, inner w·x).
//  3. Push w to x (outer y·x, inner x·w): the inner ring's short end now runs along x into the hut.
//  4. Walk onto the outer ring and ride it round to its short end on x.
//  5. Turn to find the inner ring crossing there, level, and step across.
//  6. Walk the inner ring to its short end at +w and into the hut.
//  7. Take the block.
//  8. Back along the inner ring to the crossing, across, and round the outer ring to the pad.
//  9. Push x to z (outer y·z, inner z·w): now the outer ring's short end passes over the station.
// 10. Ride the outer ring to +z with the block, find the station below and drop onto it.
// 11. Put the block on the plate: the cap over the beacon sinks.
// 12. Step onto the beacon.
// The hut is reached only with the block's way back open (a drop into it strands you, and a
// fall sends the block home). The shard hangs at the inner ring's short end on -x, where the
// first two arrangements of the solution put it; the way to it starts with the outer ring's other crossing.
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
  // the surface streams round the ellipse at `v` m/s (its sign picks the way round)
  const stream = (v) => (q, b) => { const tx = -q[1] / (b.P[1] * b.P[1]), ty = q[0] / (b.P[0] * b.P[0]), l = Math.hypot(tx, ty) || 1; return [v * tx / l, v * ty / l, 0, 0]; };
  const X = [1, 0, 0, 0], Y = [0, 1, 0, 0], Z = [0, 0, 1, 0], Wd = [0, 0, 0, 1];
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
  // the pad's rails: a frame across each face of the pad, and a door in it that sinks while the outer ring runs through it
  const PAD = 14.93, rail = (k, s) => {
    const at = [0, -PAD - 0.35, 0, 0], P = [1.3, 0.35, 1.3, 1.3, 0.85, 1, 0.85, 0.85]; at[k] = s * 1.32; P[k] = 0.04; P[4 + k] = 1;
    return { shape: 'jframe', at, P, look: 'metal', col: 'hull', name: 'rail' };
  }, door = (k, s) => {
    const at = [0, -PAD - 0.35, 0, 0], P = [0.85, 0.35, 0.85, 0.85]; at[k] = s * 1.32; P[k] = 0.04;
    return { shape: 'box', at, P, look: 'metal', col: 'steel', name: 'door', drive: (b, ctx) => {
      const me = ctx.World.body('outer ring').mech, f = me.frame, open = !me.turning && Math.abs(f[0][1]) > 0.99 && Math.abs(f[1][k]) > 0.99;
      b.k = Math.min(1, Math.max(0, (b.k || 0) + (open ? 1 : -1) * ctx.dt / 0.5)); if (!ctx.dt) b.k = open ? 1 : 0;
      b.c = b.c0.slice(); b.c[1] += 1.0 * b.k; } };
  };
  const ST = 9.3, HUT = 9.3;
  level({
    id: 'two-wheels', zone: 2,
    name: 'Two Wheels',
    hint: 'Two ellipses turn about one star. Each reaches further along its long axis than its short one, and the list top right names its long axis first, in capitals. Where both rings have an axis they meet on it: level if they reach the same distance there, so you can walk across, and otherwise one passes over the other and you can only drop. The sphere holds both rings: push its marker from one axis to another and both rings swap those two axes. The block is in the little hut at +w, which opens only along x. The station is on +z; its plate wants the block.',
    lesson: 'An ellipse has a long end and a short end, and a quarter turn in its own plane swaps them. The marker carried the crossing with it, so to swap the other two axes it had to go once round a triangle.',
    gravity: { type: 'wells' },
    start: { at: [-0.4, -PAD, -1.0, 0], up: [0, -1, 0, 0], F: [1, 0, 0, 0], pitch: -0.6 },
    goal: [1.65, -1.65, ST, 1.65],
    goalUp: Z,
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [4.8], gravity: { g0: 12, r0: 11.8, soi: 25, core: 5.8 }, look: 'sun', name: 'star' },
      { shape: 'ering', at: [0, 0, 0, 0], P: [14.8, 11.8, 0.8, 0.8, 0.1], mech: { link: true, console: ['s'], spin: 0, slew: 0.6, plane: [Y, X] }, flow: stream(0.25), look: 'rail', col: ['steel', 'hull'], name: 'outer ring' },
      { shape: 'ering', at: [0, 0, 0, 0], P: [11.8, 9.2, 0.8, 0.8, 0.1], mech: { link: true, console: ['s'], spin: 0, slew: 0.6, plane: [X, Z] }, flow: stream(-0.22), look: 'rail', col: ['teal', 'navy'], name: 'inner ring' },
      // the pad, on -y where the outer ring's long end comes through it, its rails and its sphere
      { shape: 'box', at: [0, -PAD + 0.1, 0, 0], P: [1.3, 0.1, 1.3, 1.3], look: 'metal', col: 'hull', name: 'pad' },
      ...[0, 2, 3].flatMap((k) => [rail(k, 1), rail(k, -1), door(k, 1), door(k, -1)]),
      { shape: 'glome', at: [-1.0, -PAD - 0.95, 1.0, 1.0], P: [0.4], console: { id: 's', marker: X, snap: true }, solid: false, name: 'sphere' },
      { shape: 'box', at: [-1.0, -PAD - 0.4, 1.0, 1.0], P: [0.05, 0.4, 0.05, 0.05], look: 'metal', col: 'steel', name: 'post' },
      // the hut on +w: floor, two pairs of walls, a roof; open along x
      { shape: 'box', at: [0, 0, 0, HUT - 0.1], P: [1.3, 1.0, 1.0, 0.1], look: 'metal', col: 'hull', name: 'hut floor' },
      { shape: 'box', at: [0, 1.05, 0, HUT + 0.95], P: [1.3, 0.05, 1.1, 0.95], look: 'metal', col: 'mustard', name: 'hut' },
      { shape: 'box', at: [0, -1.05, 0, HUT + 0.95], P: [1.3, 0.05, 1.1, 0.95], look: 'metal', col: 'mustard', name: 'hut' },
      { shape: 'box', at: [0, 0, 1.05, HUT + 0.95], P: [1.3, 1.1, 0.05, 0.95], look: 'metal', col: 'mustard', name: 'hut' },
      { shape: 'box', at: [0, 0, -1.05, HUT + 0.95], P: [1.3, 1.1, 0.05, 0.95], look: 'metal', col: 'mustard', name: 'hut' },
      { shape: 'box', at: [0, 0, 0, HUT + 1.95], P: [1.4, 1.15, 1.15, 0.05], look: 'metal', col: 'hull', name: 'hut roof' },
      // the station on +z: a slim deck, the plate, and the cap over the beacon that the plate sinks
      { shape: 'box', at: [0, 0, ST - 0.1, 0], P: [2.6, 2.6, 0.1, 2.6], look: 'metal', col: 'hull', name: 'station' },
      { shape: 'box', at: [1.65, -1.65, ST + 0.8, 1.65], P: [0.9, 0.9, 0.8, 0.9], col: 'mint', gate: { when: 'st', by: [0, 0, -1.65, 0], time: 0.8 }, name: 'cap' },
      { shape: 'ring', at: [0, 0, ST - 0.1, 0], P: [4.0, 0.05, 0.08, 0.08], solid: false, look: 'metal', col: 'steel', name: 'station hoop' },
    ],
    plates: [{ id: 'st', at: [-0.8, 0.8, ST, -0.8], r: 0.45, up: Z, only: 'block', col: 'mint' }],
    blocks: [{ at: [0, 0.55, 0.55, HUT + 0.36], col: 'mustard' }],
    shard: [-10.1, 0, 0, 0],
    solids: [
      { t: 'c16', at: [-9, 5, 8, 6], P: [1.0], spin: [[0, 3, 0.4], [1, 2, 0.3]], col: ['violet', 'pink'] },
      { t: 'ring', at: [0, 0, 0, 0], P: [18.3, 0.04, 0.04, 0.04], rot: [[0, 2, 0.4]], spin: [[0, 1, 0.05]], col: ['steel', 'hull'] },
    ],
  });
}
