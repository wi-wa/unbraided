'use strict';
// A planet twenty-three metres across that turns, and carries you with it. In four dimensions a
// ball can turn in two planes at once: here in the teal plane (x and y), the coral plane
// (z and w), or both, as the three plates on the pier choose. A single turning leaves a whole
// circle of ground still (a different circle for each plane); turning both ways at once
// leaves nothing still, and carries every point round a circle of its own. Whatever rests
// on the ground rides along; whatever hangs in space keeps still, and a block the ground
// carries into something still is stopped by it.
//
//  1. Walk to the pier (it hangs 45 degrees off to your right, along z) and pick up the block
//     lying on it (E).
//  2. Stand on the violet plate: now the planet turns in both planes at once.
//  3. Set the block down in the slot at the front of the pier. Its sides stop anything the
//     teal or the coral turning would carry; only the double turning slides the block out
//     along the slot.
//  4. Turn through the hidden axis (J or Ø) to follow it: it rides a quarter of the way round
//     the planet, through the low flap in the wall of the yard, and the dock stops it.
//  5. Stand on the teal plate: back to turning in the x-y plane.
//  6. Find the station, a deck at head height beside the yard. It is along w, the direction
//     you cannot see from the start: turn through the hidden axis to find it.
//  7. Fetch the second block. It began beside you, and has been riding round the planet.
//  8. Set it down at the station's foot, where the ground does not move: under the teal
//     turning the still circle runs through z and w, right under the station's edge.
//     Anywhere else the block drifts off before you can climb it.
//  9. Climb the block (a hop) and jump onto the station (hold Space).
// 10. Jump from the station over the yard wall.
// 11. Climb the first block on the dock and jump onto the beacon's deck.
//
// Why nothing shorter works. The decks are 0.4 m above the highest jump from the ground and
// the wall is 0.55 m above the highest jump from a block, so the yard is entered only from
// the station, and the station only from a block that keeps still beside it. The block you
// stand on to climb the station cannot come with you, so the one in the yard has to arrive
// by itself. The wall reaches down to the ground everywhere but at the flap, and the only
// turning that carries a block from the slot through the flap is the double one: the teal
// turning sends it round a circle with z and w fixed, the coral one round a circle with x
// and y fixed, and both pass 60 degrees from the dock. Under the coral or the double turning
// the station's foot slides along under it at a metre a second. If you get into the yard
// too early, the steps on its far side take you out again.
//
// The shard hangs high over a deck at the far side of the planet, on the circle that the
// coral turning keeps still.
{
  const R = 11.5, OM = 0.09, RAMP = 0.12;            // the planet; how fast it turns (rad/s); how quickly it changes
  const c = Math.SQRT1_2;
  const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const add = (a, b, s = 1) => a.map((x, i) => x + s * b[i]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const pt = (u, h = 0) => unit(u).map((x) => x * (R + h));                 // h above the ground in the direction u
  const go = (u, v, d) => { const a = unit(u), t = unit(add(v, a, -dot(v, a))); return unit(add(a.map((x) => x * Math.cos(d / R)), t, Math.sin(d / R))); };   // from u, d metres along the ground toward v
  // four directions at right angles: the first along f, the last `up` (for things that stand on the ground)
  const frame = (up, f) => { const out = [unit(up)]; out.push(unit(add(f, out[0], -dot(f, out[0]))));
    for (const k of [0, 1, 2, 3]) { let e = [0, 0, 0, 0]; e[k] = 1; for (const o of out) e = add(e, o, -dot(e, o)); if (Math.hypot(...e) > 0.3 && out.length < 4) out.push(unit(e)); }
    return [out[1], out[2], out[3], out[0]]; };
  const turn = (a1, a2) => M4.mul(M4.rot(0, 1, a1), M4.rot(2, 3, a2));      // the planet turned a1 in x-y and a2 in z-w

  const X = [1, 0, 0, 0], Y = [0, 1, 0, 0], Z = [0, 0, 1, 0], W = [0, 0, 0, 1];
  const Q = [c, 0, c, 0];                         // the pier
  const D = [0, c, 0, c];                         // the dock: where the double turning takes the pier, a quarter turn on
  const e1 = D, e2 = [0, c, 0, -c], e3 = [c, 0, -c, 0];   // at the pier: the way the double turning moves the ground, and across it
  const u1 = Q, u2 = e2;                          // at the dock: back toward the pier, and away from the station
  const YC = go(D, u2, 1.0), RY = 4.0 + (R - 7) * Math.PI / 4;            // the yard: its middle, a metre past the dock, and its radius
  // where the double turning's path from the pier crosses the yard wall: there is the flap
  const path = (th) => [c * Math.cos(th), c * Math.sin(th), c * Math.cos(th), c * Math.sin(th)];
  let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (Math.acos(Math.min(1, dot(path(m), YC))) > RY / R) lo = m; else hi = m; }
  const FLAP = path(lo);
  const GD = go(D, add([0, 0, 0, 0], u1, -1), 1.15);           // the beacon's deck, on the far side of the dock
  const T2 = unit(add(u2, YC, -dot(u2, YC)));                // at the yard's middle, away from the dock: the steps out
  const SD = go(W, Y, 0.95);                                 // the station's deck, beside the point w of the planet
  const st = { mode: 'A', a1: 0, a2: 0, r1: OM, r2: 0, was: {}, dock: null };

  /* A wall standing on a ball: every direction at the angle P[0] from the local w axis, from
     radius P[1] out to P[2], P[3] thick each way, with a window where it crosses the local
     x axis: P[4] wide each way and up to radius P[5]. The body stands at the point P[6] along
     its local w from the ball's middle. */
  World.addShape('sp-wall', {
    name: 'wall',
    sd: (q, P) => { const a = q[3] + P[6], r = Math.hypot(q[0], q[1], q[2]), ex = Math.cos(P[0]), ey = Math.sin(P[0]);
      const s = Math.min(Math.max(a * ex + r * ey, P[1]), P[2]);
      const d = Math.hypot(a - ex * s, r - ey * s) - P[3];
      const win = Math.max(Math.hypot(q[1], q[2]) - P[4], Math.hypot(q[0], q[1], q[2], a) - P[5], -q[0]);
      return Math.max(d, -win); },
    gl: (P) => `sdSpWall(q,${P.slice(0, 7).map(World.fmt.f).join(',')})`,
    br: (P) => Math.hypot((P[2] + P[3]) * Math.sin(P[0]), Math.max((P[2] + P[3]) * Math.cos(P[0]) - P[6], P[6] - P[1] * Math.cos(P[0]))),
    glsl: `float sdSpWall(vec4 p, float th, float r0, float r1, float t, float hw, float hr, float off){
  vec4 q = p + vec4(0.0, 0.0, 0.0, off);
  vec2 e = vec2(cos(th), sin(th)), ar = vec2(q.w, length(q.xyz));
  float s = clamp(dot(ar, e), r0, r1);
  float d = length(ar - e * s) - t;
  float win = max(max(length(q.yz) - hw, length(q) - hr), -q.x);
  return max(d, -win);
}`,
  });
  /* A pier that follows the curve of the planet: in coordinates centred on the planet, the shell
     from radius P[0] - P[1] to P[0] + P[1], within the box |x - P[2]| < P[3], |y| < P[4],
     |z| < P[5], less a slot: x beyond P[6], |y| under P[7], |z| under P[8]. The body stands at
     the point P[9] along its local w from the planet's middle. */
  const box3 = (x, y, z) => { const a = Math.max(x, 0), b = Math.max(y, 0), d = Math.max(z, 0); return Math.hypot(a, b, d) + Math.min(Math.max(x, y, z), 0); };
  World.addShape('sp-pier', {
    name: 'pier',
    sd: (q, P) => { const sh = Math.abs(Math.hypot(q[0], q[1], q[2], q[3] + P[9]) - P[0]) - P[1];
      const h = Math.max(box3(Math.abs(q[0] - P[2]) - P[3], Math.abs(q[1]) - P[4], Math.abs(q[2]) - P[5]), -Math.max(P[6] - q[0], Math.abs(q[1]) - P[7], Math.abs(q[2]) - P[8]));
      return Math.hypot(Math.max(sh, 0), Math.max(h, 0)) + Math.min(Math.max(sh, h), 0); },     // (rounded at the rim, so that you step up onto it)
    gl: (P) => `sdSpPier(q,${P.slice(0, 10).map(World.fmt.f).join(',')})`,
    br: (P) => Math.hypot(Math.abs(P[2]) + P[3], P[4], P[5], 0.3),
    glsl: `float sdSpPier(vec4 p, float rm, float ht, float ox, float hx, float hy, float hz, float sx, float sy, float sz, float off){
  vec4 q = p + vec4(0.0, 0.0, 0.0, off);
  vec3 d = abs(q.xyz - vec3(ox, 0.0, 0.0)) - vec3(hx, hy, hz);
  float b = length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0);
  float sh = abs(length(q) - rm) - ht, h = max(b, -max(max(sx - q.x, abs(q.y) - sy), abs(q.z) - sz));
  return length(max(vec2(sh, h), 0.0)) + min(max(sh, h), 0.0);
}`,
  });

  const box = (at, f, P, col, more) => Object.assign({ shape: 'box', at, P, frame: frame(unit(at), f), col }, more);
  const onPier = (a, b, cc, h) => pt(add(add(add(Q, e1, a / R), e2, b / R), e3, cc / R), 0.10 + h);     // a point h above the top of the pier
  const MODES = { ta: 'A', co: 'B', vi: 'AB' };
  // a lamp over each plate, that rises and turns while its turning is the one in use
  const lamp = (id, cc, col) => ({ shape: 'c16', at: onPier(-1.15, 0, cc, 1.0), P: [0.13], look: 'scenery', col: [col, 'cream'], ghost: true, name: 'lamp',
    drive: (b, ctx) => { const on = st.mode === MODES[id]; b.c = onPier(-1.15, 0, cc, on ? 1.35 : 1.0); b.R = on ? M4.mul(M4.rot(0, 3, 1.3 * ctx.t), M4.rot(1, 2, 0.9 * ctx.t)) : M4.ident(); } });

  level({
    id: 'spin', zone: 2,
    name: 'Still Circle',
    hint: 'This planet turns, and you turn with it. The three plates on the pier choose how: in the teal plane, in the coral plane, or in both at once. Whatever rests on the ground rides along; whatever hangs above it keeps still, and a block the ground carries into something still is stopped by it. The beacon is in the walled yard. E picks up a block and sets it down; hold Space to jump high.',
    lesson: 'A turning ball in three dimensions keeps two poles still. Here one turning kept a whole circle of ground still, a different circle for each plane, and only there would a block wait under the station. Turning both ways at once kept nothing still at all, but it carried the block round a circle that neither turning alone would have taken.',
    gravity: { type: 'wells' },
    signs: [{ at: pt([1,0.15,0.14,0]), face: [0,0,-1], up: [1,0,0,0], title: 'A turning world',
      text: 'This planet turns, and carries you and anything standing on it round with it. In 4D a ball can turn in two planes at once, and a circle at right angles to the plane it turns in stays still. The coloured plates choose one plane or both.' }],
    start: { at: pt(X, 0.3), up: X, F: Y, R: Z },
    goal: pt(GD, 1.95), goalUp: GD,
    shard: pt(X.map((v) => -v), 3.65),
    reset: () => Object.assign(st, { mode: 'A', a1: 0, a2: 0, r1: OM, r2: 0, was: {}, dock: null }),
    tick: ({ World: Wd, dt }) => {
      // the plates on the pier: the last one stepped on sets the turning
      const downs = Object.keys(MODES).filter((id) => { const on = Wd.plate(id).on, rise = on && !st.was[id]; st.was[id] = on; return rise; });
      if (downs.length === 1) st.mode = MODES[downs[0]];
      // a block the ground carries into something that keeps still is stopped by it
      const planet = Wd.body('planet');
      for (const k of Wd.blocks) {
        if (k.carry.held) { if (st.dock === k) st.dock = null; continue; }
        if (k.carry.on !== planet) continue;
        k.carry.up = unit(k.c);
        const low = add(k.c, k.carry.up, -0.2);
        for (const b of Wd.bodies) {
          if (b === planet || b === k || !b.solid || b.ghost || b.plate || (b.carry ? b.carry.on === planet : b.dyn >= 0)) continue;
          if (Math.hypot(k.c[0] - b.c[0], k.c[1] - b.c[1], k.c[2] - b.c[2], k.c[3] - b.c[3]) - b.br > 0.8) continue;
          if (Math.min(Wd.sdBody(b, k.c), Wd.sdBody(b, low)) < 0.37) { k.carry.on = b; if (b.name === 'dock') st.dock = k; break; }
        }
      }
      // the dock draws in what it has caught, to its middle
      if (st.dock && dt) { const k = st.dock, to = pt(D, 0.06 + 0.35), d = add(to, k.c, -1), l = Math.hypot(...d);
        if (l > 0.003) Wd.hold(k, add(k.c, d, Math.min(1, 0.7 * dt / l)), k.R); }
    },
    bodies: [
      { shape: 'glome', at: [0, 0, 0, 0], P: [R], gravity: { g0: 12.5, r0: R + 3, soi: R + 10 }, look: 'planet', col: ['moss', 'sky'], name: 'planet',
        // it turns at a steady rate in each plane that is switched on, speeding up and slowing down gently
        drive: (b, ctx) => { const dt = ctx.dt;
          if (dt > 0) { const w1 = st.mode !== 'B' ? OM : 0, w2 = st.mode !== 'A' ? OM : 0, k = RAMP * dt;
            st.r1 += Math.max(-k, Math.min(k, w1 - st.r1)); st.r2 += Math.max(-k, Math.min(k, w2 - st.r2)); st.a1 += st.r1 * dt; st.a2 += st.r2 * dt; }
          b.R = turn(st.a1, st.a2); } },
      // the pier: still, a hand's breadth above the ground (blocks run into it), with the plates and a slot along the way the double turning goes
      { shape: 'sp-pier', at: pt(Q), P: [R + 0.06, 0.04, -0.4, 1.0, 1.2, 0.95, -0.45, 0.6, 0.6, R], frame: [e1, e2, e3, Q], look: 'metal', col: 'cream', name: 'pier' },
      box(add(pt(Q, 0.0), e1, 0.6), e1, [0.03, 0.6, 0.6, 0.025], 'mustard', { solid: false, name: 'slot' }),
      lamp('ta', -0.65, 'teal'), lamp('co', 0, 'coral'), lamp('vi', 0.65, 'violet'),
      // the station: a deck at head height beside the point w, with a mast
      box(pt(SD, 1.7), Y, [0.5, 0.35, 0.35, 0.05], 'steel', { look: 'metal', name: 'station' }),
      box(add(pt(SD, 2.6), X, 0.42), Y, [0.04, 0.04, 0.04, 0.85], 'cream', { name: 'mast' }),
      // the yard: a wall that reaches the ground except at the flap, the dock, the beacon's deck and the steps out
      { shape: 'sp-wall', at: pt(YC), P: [RY / R, R + 0.03, R + 2.6, 0.04, 0.8, R + 0.85, R], frame: frame(YC, add(FLAP, YC, -dot(FLAP, YC))), look: 'metal', col: 'cream', name: 'wall' },
      box(pt(D, 0.03), u1, [0.45, 0.45, 0.45, 0.03], 'mustard', { look: 'metal', name: 'dock' }),
      box(pt(GD, 1.7), u1, [0.5, 0.4, 0.4, 0.05], 'cream', { look: 'metal', name: 'beacon deck' }),
      ...[[1.6, 0.6], [2.25, 1.2], [2.9, 1.75]].map(([d, h]) => box(pt(go(YC, T2, RY - 4 + d), h - 0.05), T2, [0.3, 0.5, 0.5, 0.05], 'slate', { look: 'metal', name: 'step' })),
      // the deck of the shard, over the point -x
      { shape: 'box', at: pt([-1, 0, 0, 0], 1.7), P: [0.7, 0.7, 0.7, 0.05], frame: [[0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [-1, 0, 0, 0]], look: 'metal', col: 'hull', name: 'deck' },
      // the planes of the two turnings, drawn far out, each with a bead that goes round while its turning is on
      { shape: 'ring', at: [0, 0, 0, 0], P: [R + 5, 0.04, 0.04, 0.04], frame: [X, Y, Z, W], look: 'rail', col: 'teal', ghost: true, name: 'teal ring' },
      { shape: 'ring', at: [0, 0, 0, 0], P: [R + 5, 0.04, 0.04, 0.04], frame: [Z, W, X, Y], look: 'rail', col: 'coral', ghost: true, name: 'coral ring' },
      { shape: 'c16', at: [R + 5, 0, 0, 0], P: [0.35], look: 'scenery', col: ['teal', 'cream'], ghost: true, name: 'bead', drive: (b) => { b.c = M4.apply(turn(st.a1, 0), [R + 5, 0, 0, 0]); b.R = turn(st.a1, 0); } },
      { shape: 'c16', at: [0, 0, R + 5, 0], P: [0.35], look: 'scenery', col: ['coral', 'cream'], ghost: true, name: 'bead', drive: (b) => { b.c = M4.apply(turn(0, st.a2), [0, 0, R + 5, 0]); b.R = turn(0, st.a2); } },
    ],
    plates: [
      { id: 'ta', at: onPier(-1.15, 0, -0.65, 0), up: onPier(-1.15, 0, -0.65, 0), r: 0.22, col: 'teal', only: 'player' },
      { id: 'co', at: onPier(-1.15, 0, 0, 0), up: onPier(-1.15, 0, 0, 0), r: 0.22, col: 'coral', only: 'player' },
      { id: 'vi', at: onPier(-1.15, 0, 0.65, 0), up: onPier(-1.15, 0, 0.65, 0), r: 0.22, col: 'violet', only: 'player' },
    ],
    blocks: [
      { at: onPier(-0.95, 0.85, -0.55, 0.35), up: onPier(-0.95, 0.85, -0.55, 0), frame: frame(onPier(-0.95, 0.85, -0.55, 0), e1), col: 'mustard' },
      { at: pt(go(X, Z, 1.4), 0.35), up: go(X, Z, 1.4), frame: frame(go(X, Z, 1.4), Y), col: 'mustard' },
    ],
  });
}
