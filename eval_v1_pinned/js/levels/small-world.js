'use strict';
// A planet thirteen metres across. Down is toward its middle wherever you stand, and its
// surface has three directions to walk in: it is a 3-sphere, round every way. One moon goes
// round it in the plane of x and z; a second hangs still beyond that, with the beacon caged
// on its far side. The cage is open only while the mint plate is held down, and the mint
// plate is on the moon that moves.
//
//  1. You start fenced in: rails all the way round you, as far as your slice shows. But the
//     fence is a ring, and a ring cannot close off ground that has three directions. Turn to
//     face z (Ø or J): the ring is two posts, one on each side. Walk out between them.
//  2. Turn back toward the gate (north, +w) and pick up the block (E) lying beside the road.
//  3. Try the pink plate: with the block on it the gate in the wall sinks, and beyond it the
//     road runs on to a hill. But the gate shuts the moment the block is lifted, and the block
//     is wanted further on. Pick it up again.
//  4. The wall is not a ring. It is a whole sphere, and it does cut the planet in two; turning
//     through z only walks you along it. But the planet is round: carry the block the other
//     way, south down the road (past the rails again, through z), and half way round the
//     world there is an open doorway in the same wall.
//  5. Go on to the hill on the far side. Face z there and watch: the moon's orbit lies in x
//     and z, so in the slice you began in it only flickers past. The hill is the one place
//     where it comes within a jump.
//  6. When the moon is nearly overhead, jump hard (hold Space). Past the top of the jump you
//     fall upward, turn over, and land on the moon.
//  7. Set the block on the mint plate. Down, here, is the moon: the block stays as the moon
//     carries it round, and the cage stays open.
//  8. Walk round to the far side of the moon and ride. When the still moon hangs overhead,
//     jump across.
//  9. Walk round the far moon to the cage. Its doorway faces w, which is likely the direction
//     you cannot see: turn until you find it, and walk in to the beacon.
//
// Why nothing shorter works. The pink gate is open only while the block lies on its plate, a
// few steps short of it: you can go through, the block cannot. It shuts in half a second, so
// there is no running for it from the plate, and the wall is thicker than your reach, so the
// block cannot be set down through it. From on top of the block you can jump the wall, or
// jump to the moon as it passes over the start; either way the block stays behind. Carrying
// it, a hard jump from the ground stops 0.6 m short of where the moon's pull takes over. The
// hill is the only high ground under the moon's path, and it lies beyond the wall. The cage
// has a roof, and its plate only stays down under something that stays on the moon. Jumping
// off a moon the wrong way just brings you back to it.
//
// The shard hangs over the moon's own w pole: a quarter of the way round the moon, in a
// direction the walk from its near side to its far side never takes.
{
  const R = 6.5, RM = 2.5, RHO = 14.6, RF = 3.3, XF = 23.6;      // planet, moon, its orbit, the far moon and where that hangs
  const OM = 0.108, KM = 0.35, U0 = 0.5;                         // the moon goes slowly over the hill (-x) and under the far moon (+x)
  const phi = (t) => { const u = U0 + OM * t; return u - KM * Math.sin(2 * u); };
  const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
  const on = (d, h = 0) => unit(d).map((c) => c * (R + h));     // the point h above the ground in the direction d
  // four directions at right angles, the last of them `up` (for things that stand on the ground)
  const stand = (up) => { const out = [unit(up)];
    for (const k of [0, 1, 2, 3]) { let c = [0, 0, 0, 0]; c[k] = 1; for (const o of out) { const d = c[0] * o[0] + c[1] * o[1] + c[2] * o[2] + c[3] * o[3]; c = c.map((v, i) => v - d * o[i]); }
      if (Math.hypot(...c) > 0.3 && out.length < 4) out.push(unit(c)); }
    return [out[1], out[2], out[3], out[0]]; };
  const F0 = phi(0), MC = [RHO * Math.cos(F0), 0, RHO * Math.sin(F0), 0], MIN = [-Math.cos(F0), 0, -Math.sin(F0), 0];   // the moon as the level starts, and the way from it to the planet
  const FW = [[0, 0, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]];     // a fence round the x axis, its doorways toward +w and -w
  const dA = unit([Math.sin(0.62), -0.2, 0, Math.cos(0.62)]), dB = unit([Math.sin(0.42), 0.27, 0, Math.cos(0.42)]);   // the pink plate and the block, both near the gate
  const TH = 0.62;                                              // how far round the far moon the cage stands from its far pole
  const CR = (RF + 2.45) * Math.sin(TH), CH = (RF + 2.45) * Math.cos(TH) + 1.6;   // the cage's rim, and how high the point of its roof is

  /* A fence standing on a ball: every direction at the angle P[0] from the local w axis, from
     radius P[1] out to P[2], P[3] thick each way. Where it crosses the local x axis there is a
     round doorway of radius P[4], and opposite that one of radius P[5]. At a right angle it is
     a wall along a whole great sphere: it cuts the surface of the ball in two.
     P[6] > 0 keeps only the part within that distance of the local z = 0: then it is a ring, not
     a sphere, and cuts nothing in two. P[7] > 0 makes it of rails that far apart instead of solid. */
  World.addShape('sw-fence', {
    name: 'fence',
    sd: (q, P) => { const a = q[3], r = Math.hypot(q[0], q[1], q[2]), ex = Math.cos(P[0]), ey = Math.sin(P[0]);
      let s = Math.min(Math.max(a * ex + r * ey, P[1]), P[2]);
      if (P[7] > 0) s = P[1] + P[7] * Math.round((s - P[1]) / P[7]);
      let d = Math.hypot(a - ex * s, r - ey * s) - P[3];
      for (const [sg, rd] of [[1, P[4]], [-1, P[5]]]) if (rd > 0) { const t = Math.max(sg * ey * q[0] + ex * q[3], 0);
        d = Math.max(d, rd - Math.hypot(q[0] - sg * ey * t, q[1], q[2], q[3] - ex * t)); }
      return P[6] > 0 ? Math.max(d, Math.abs(q[2]) - P[6]) : d; },
    gl: (P) => `sdSwFence(q,${P.slice(0, 8).map(World.fmt.f).join(',')})`,
    br: (P) => (P[7] > 0 ? P[1] + P[7] * Math.round((P[2] - P[1]) / P[7]) : P[2]) + P[3],
    glsl: `float sdSwFence(vec4 q, float th, float r0, float r1, float t, float d1, float d2, float slab, float pitch){
  vec2 e = vec2(cos(th), sin(th)), ar = vec2(q.w, length(q.xyz));
  float s = clamp(dot(ar, e), r0, r1);
  if (pitch > 0.0) s = r0 + pitch * floor((s - r0) / pitch + 0.5);
  float d = length(ar - e * s) - t;
  if (d1 > 0.0) { vec4 D = vec4(e.y, 0.0, 0.0, e.x); d = max(d, d1 - length(q - D * max(dot(q, D), 0.0))); }
  if (d2 > 0.0) { vec4 D = vec4(-e.y, 0.0, 0.0, e.x); d = max(d, d2 - length(q - D * max(dot(q, D), 0.0))); }
  return slab > 0.0 ? max(d, abs(q.z) - slab) : d;
}`,
  });
  const fence = (at, P, more) => Object.assign({ shape: 'sw-fence', at, P: P.concat(0, 0, 0, 0, 0, 0, 0, 0).slice(0, 8), frame: FW, look: 'stone' }, more);
  const box = (at, P, col, more) => Object.assign({ shape: 'box', at, P, col }, more);
  // an arch over a doorway in the wall, at the pole s*w: four posts and a hoop on top of them
  const arch = (s) => [[1, 1], [1, -1], [2, 1], [2, -1]].map(([k, t]) => { const at = [0, 0, 0, s * (R + 1.5)]; at[k] = t * 1.12; return box(at, [0.16, 0.07, 0.07, 1.55], 'cream'); })
    .concat({ shape: 'ring', at: [0, 0, 0, s * (R + 3.1)], P: [1.12, 0.08, 0.16, 0.08], frame: [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1]], look: 'stone', col: 'cream', name: 'arch' });
  // a turret where the wall crosses the pole s of axis k, with a spire (none at the z poles: the moon passes low over those)
  const turret = (k, s) => { const a = [0, 0, 0, 0], b = [0, 0, 0, 0], P = [0.3, 0.3, 0.3, 0.3], Q = [0.04, 0.04, 0.04, 0.04];
    a[k] = s * (R + 2.9); b[k] = s * (R + 3.75); P[k] = 0.14; Q[k] = 0.75; return [box(a, P, 'slate'), box(b, Q, 'cream')]; };

  level({
    id: 'small-world', zone: 2,
    name: 'Small World',
    hint: 'Down is toward the middle of whatever you are nearest: this little planet, or a moon. The beacon is caged on the far moon, the one that keeps still. The cage is open while the mint plate is held down, and that plate is on the moon that goes round. The pink plate works the pink gate in the wall. You are fenced in, as far as you can see. E picks up the block and sets it down; hold Space to jump high.',
    lesson: 'The rails were a ring, and a ring cannot fence in ground that has three directions: you walked past it through z. The wall was a whole sphere, and that can; but a planet is round, and the road that left the gate came back to its other side. The moon came within a jump over one hill only. And what you set down on it stayed, because down, there, is the moon.',
    gravity: { type: 'wells' },
    signs: [{ at: [R-0.2,1.05,0,0.65], face: [0,-1,0], up: [1,0,0,0], title: 'Local gravity',
      text: 'Your feet point toward the centre of the body pulling you. As you walk around a moon, look at where the horizon goes. When you leave its surface, gravity still bends your flight.' }],
    enemies: [{ kind: 'drifter', at: [0,0,0,0], plane: [[0,1,0,0],[0,0,1,0]], radius: R+0.6 },
      { kind: 'drifter', at: [0,0,0,0], plane: [[0,1,0,0],[0,0,0.8,0.6]], radius: R+0.6, phase: 2.2 }],
    trees: [
      { at: [-5.2, 3.9, 0, 0], up: [-0.8, 0.6, 0, 0], size: 1.02, seed: 0.18, rot: [[0, 2, 0.08]] },
      { at: [-5.2, -3.9, 0, 0], up: [-0.8, -0.6, 0, 0], size: 1.12, seed: 0.66, rot: [[0, 2, 0.71]] }
    ],
    start: { at: [R + 0.6, 0, 0, 0], up: [1, 0, 0, 0], F: [0, 0, 0, 1] },
    goal: [XF + RF + 0.6, 0, 0, 0],
    shard: [MC[0], 0, MC[2], RM + 0.95],
    reset: ({ World: W }) => {
      // (the mint plate goes round with the moon; like the moon, it carries your feet at the speed of the ground)
      const m = W.body('moon');
      W.plates.find((b) => b.plate.id === 'b').flow = (q, b) => M4.apply(b.M, [b.R[14] * m.data.rate * 0.28, 0, -b.R[12] * m.data.rate * 0.28, 0]);
    },
    tick: ({ World: W }) => {
      // a block set down on a moon keeps its feet toward that moon as it goes round
      for (const k of W.blocks) { if (k.carry.held) continue;
        let near = null, nd = 1.2;
        for (const b of W.bodies) if (b.gravity) { const d = Math.hypot(...k.c.map((v, i) => v - b.c[i])) - b.P[0]; if (d < nd) { nd = d; near = b; } }
        if (near) k.carry.up = unit(k.c.map((v, i) => v - near.c[i])); }
      // the shard goes round with the moon, over its w pole
      const s = W.shards[0], m = W.body('moon');
      if (s && m && !s.shard.got) s.c = [m.c[0], 0, m.c[2], RM + 0.95];
    },
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [R], gravity: { g0: 12.5, r0: 6.8, soi: 18 }, col: ['moss', 'sky'], name: 'planet' },
      { shape: 'glome', at: MC, P: [RM], gravity: { g0: 10, r0: 3.5, soi: 5.2 }, col: ['rock', 'slate'], name: 'moon', data: { rate: 0 },
        // it keeps one face to the planet; its centre is moved in place, so that its pull goes with it
        drive: (b, ctx) => { const f = phi(ctx.t); b.c[0] = RHO * Math.cos(f); b.c[1] = 0; b.c[2] = RHO * Math.sin(f); b.c[3] = 0; b.R = M4.rot(0, 2, f);
          b.data.rate = OM * (1 - 2 * KM * Math.cos(2 * (U0 + OM * ctx.t))); },
        // (your feet are carried at the speed of the ground under them, not of a point at ankle height)
        flow: (q, b) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1, k = -b.data.rate * (l - RM) / l; return [-q[2] * k, 0, q[0] * k, 0]; } },
      { shape: 'glome', at: [XF, 0, 0, 0], P: [RF], gravity: { g0: 10, r0: 4.9, soi: 7.5 }, col: ['coral', 'cream'], name: 'far moon' },
      // the wall: a great sphere of the planet's surface, with a gate at the +w pole and an open doorway at the -w pole
      fence([0, 0, 0, 0], [Math.PI / 2, R - 0.1, R + 2.8, 0.22, 0.85, 1.0], { col: 'slate', name: 'wall' }),
      box([0, 0, 0, R + 1.25], [0.24, 1.0, 1.0, 1.45], 'pink', { gate: { when: 'a', by: [0, 0, 0, -3.0], time: 0.5 }, name: 'gate' }),
      ...arch(1), ...arch(-1), ...turret(1, 1), ...turret(1, -1),
      // the road: once round the planet, through both
      { shape: 'ring', at: [0, 0, 0, 0], P: [R, 0.04, 0.45, 0.45], frame: [[1, 0, 0, 0], [0, 0, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0]], look: 'stone', col: 'cream', name: 'road' },
      // the fence you start inside: rails along a circle, not a sphere
      fence([0, 0, 0, 0], [0.75, R + 0.05, R + 2.85, 0.05, 0, 0, 0.14, 0.4], { col: 'steel', name: 'ring fence' }),
      // the hill under the moon's path, the one place high enough to jump from, with a pad and a mast on top
      { shape: 'glome', at: [-2.35, 0, 0, 0], P: [6.25], look: 'planet', col: ['rock', 'sand'], name: 'hill' },
      box([-8.62, 0, 0, 0], [0.04, 0.6, 0.6, 0.6], 'hull', { name: 'pad' }),
      box([-9.4, 0.56, 0, -0.56], [0.8, 0.03, 0.03, 0.03], 'cream'), box([-10.25, 0.56, 0, -0.56], [0.08, 0.08, 0.08, 0.08], 'glow'),
      // the moon's path, drawn in light (nothing to bump into)
      { shape: 'ring', at: [0, 0, 0, 0], P: [RHO, 0.035, 0.035, 0.035], frame: [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], look: 'rail', ghost: true, name: 'orbit' },
      // the cage on the far side of the far moon: rails all round, a roof of rails over them, and a gate
      fence([XF, 0, 0, 0], [TH, RF + 0.05, RF + 2.45, 0.05, 0.7, 0, 0, 0.4], { col: 'steel', name: 'cage' }),
      fence([XF + CH, 0, 0, 0], [Math.atan2(CR, 1.6), 0.24, Math.hypot(CR, 1.6), 0.05, 0, 0, 0, 0.4], { frame: [[0, 0, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [-1, 0, 0, 0]], col: 'steel', name: 'cage roof' }),
      box([XF + CH + 0.45, 0, 0, 0], [0.45, 0.04, 0.04, 0.04], 'cream'),
      { shape: 'box', at: [XF + Math.cos(TH) * (RF + 1.25), 0, 0, Math.sin(TH) * (RF + 1.25)], P: [1.25, 0.8, 0.8, 0.1], rot: [[0, 3, TH]], col: 'mint',
        gate: { when: 'b', by: [-Math.cos(TH) * 2.6, 0, 0, -Math.sin(TH) * 2.6], time: 0.8 }, name: 'gate' },
      { shape: 'ring', at: [XF, 0, 0, 0], P: [5.6, 0.04, 0.04, 0.04], frame: [[0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 0, 0]], rot: [[0, 3, 0.3]], spin: [[1, 2, 0.11]], look: 'stone', col: 'mustard', ghost: true, name: 'hoop' },
      { shape: 'ring', at: [XF, 0, 0, 0], P: [6.0, 0.04, 0.04, 0.04], frame: [[0, 0, 1, 0], [0, 0, 0, 1], [0, 1, 0, 0], [1, 0, 0, 0]], rot: [[0, 3, -0.25]], spin: [[1, 2, -0.08]], look: 'stone', col: 'coral', ghost: true, name: 'hoop' },
      // a little satellite on an orbit of its own, in y and w
      { shape: 'c16', at: [0, 7.6, 0, 0], P: [0.4], look: 'scenery', col: ['violet', 'pink'], ghost: true, name: 'satellite',
        drive: (b, ctx) => { const a = 0.21 * ctx.t; b.c = [0, 7.6 * Math.cos(a), 0, 7.6 * Math.sin(a)]; b.R = M4.mul(M4.rot(0, 3, 0.7 * ctx.t), M4.rot(1, 2, 0.4 * ctx.t)); } },
    ],
    plates: [
      { id: 'a', at: on(dA), up: dA, r: 0.65, col: 'pink' },
      { id: 'b', at: MC.map((c, i) => c + MIN[i] * RM), up: MIN, r: 0.6, col: 'mint', ride: 'moon' },
    ],
    blocks: [{ at: on(dB, 0.36), up: dB, frame: stand(dB), col: 'mustard' }],
    checks: [{ at: on([-0.35, 0, 0, -1]), up: unit([-0.35, 0, 0, -1]) }, { at: [XF - RF * Math.cos(0.3), RF * Math.sin(0.3), 0, 0], up: [-Math.cos(0.3), Math.sin(0.3), 0, 0] }],
    solids: [
      { t: 'tsph', at: [-6, -7, 5, 6], P: [0.9, 0.3], rot: [[0, 3, 0.5]], spin: [[0, 1, 0.2], [2, 3, 0.15]], col: ['teal', 'cream'] },
    ],
  });
}
