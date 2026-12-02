'use strict';
// The inside of a hypercube, ten metres across: eight walls, and any of them can be the
// floor. A sphere's marker points down; push it onto another axis and everything loose falls
// that way in a straight line: you, and the block. Turn down a quarter and you slide along
// the floor you were on to the edge it shares with the new one, so you arrive at height
// nothing; what you stood on decides the height you arrive at. A ledge on a wall is a fence
// while that wall is the floor, and a place to land when down is along the wall.
//
// The beacon is in a vault on the z- wall, which you cannot see from the start: z is the
// hidden axis. Its lid is a lift that sinks while the plate beside it is weighed. Facing it
// across the room, on the z+ wall, are three shelves right across or nearly: a balcony low
// down, a ledge with a pad on it, and a canopy over the ledge. Between ledge and canopy is a
// slot with a sphere at its far end; out in the room, on an arm from the canopy, hangs one more.
//
//  1. Turn the view through the hidden axis (J / Ø) and find the vault with its lid and plate
//     on one wall, and on the wall opposite the balcony, the ledge, the canopy and the spheres.
//  2. Pick the block up.
//  3. At the first sphere push the marker to +x (or -x, +y, -y): you slide to the foot of a
//     side wall with the block in your arms. (Straight to +z lands you under the balcony, and
//     straight up to +w lands you on the ceiling, from where a fall only finds the canopy.)
//  4. Walk up that wall, which is now the floor, to the sphere half way up it.
//  5. Push its marker to +z: you slide along the side wall and arrive on the z+ wall in the
//     slot between the ledge and the canopy.
//  6. Walk along the slot to the sphere at its far end and push its marker to -w: you slide
//     down the wall and land on the ledge.
//  7. Set the block on the pad, at that end of the ledge.
//  8. Walk to the front edge of the ledge, the only place from which the sphere on the arm is
//     in reach.
//  9. Push its marker to -z. You slide off the ledge and fall the width of the room onto the
//     lid; the block flies from the pad onto the plate, and the lid sinks.
// 10. Step off the lift to the beacon.
//
// Why nothing shorter works: the vault is shut on every side you could walk up to under any
// down, so the only way in is to fall onto its lid from across the room, along -z, from a
// height that matches the lid: the ledge. The lid sinks only while the plate is weighed, the
// plate is out of reach from the lid, and any turn of down takes the block off the plate again,
// so the block has to arrive in the same fall as you: from the pad, in line with the plate.
// From the slot the arm sphere is out of reach, and the slot sphere is in reach only from its
// own end, which is not in line with the lid, so a fall along -z from the slot misses the
// vault. The ceiling is reachable in one turn, but the canopy hides the ledge from it.
//
// The shard is above the canopy, in the gap under the ceiling: from the ceiling, turn down
// toward the z+ wall.
{
  const L = 5, wall = (k, s, col) => { const at = [0, 0, 0, 0], P = [L + 0.5, L + 0.5, L + 0.5, L + 0.5]; at[k] = s * (L + 0.25); P[k] = 0.25; return { shape: 'box', at, P, look: 'stone', col, name: 'wall ' + 'xyzw'[k] + (s > 0 ? '+' : '-') }; };
  /* The vault, in one piece (one body is cheaper to draw than seven): a box of half-sizes P[0..3]
     with walls P[4] thick, open through the wall it stands on (its local -z face), and on its +z
     face a roof only over the low-w end, up to local w = P[5]: the rest of that face is the
     opening the lid fills. Made of slabs (a union), so its distance is exact outside. */
  const boxD = (q, c, h) => { const a = [0, 1, 2, 3].map((k) => Math.abs(q[k] - c[k]) - h[k]); return Math.hypot(...a.map((v) => Math.max(v, 0))) + Math.min(Math.max(...a), 0); };
  World.addShape('wd-vault', {
    name: 'vault',
    sd: (q, P) => { const [hx, hy, hz, hw, t, lo] = P, f = [Math.abs(q[0]), Math.abs(q[1]), q[2], Math.abs(q[3])];
      return Math.min(boxD(f, [hx - t / 2, 0, 0, 0], [t / 2, hy, hz, hw]), boxD(f, [0, hy - t / 2, 0, 0], [hx - t, t / 2, hz, hw]),
        boxD(f, [0, 0, 0, hw - t / 2], [hx - t, hy - t, hz, t / 2]), boxD(q, [0, 0, hz - t / 2, (lo - hw + t) / 2], [hx - t, hy - t, t / 2, (lo + hw - t) / 2])); },
    gl: (P) => `sdWdVault(q,${World.fmt.v4(P)},${World.fmt.f(P[4])},${World.fmt.f(P[5])})`,
    br: (P) => Math.hypot(P[0], P[1], P[2], P[3]),
    glsl: `float sdWdBox(vec4 q, vec4 h){ vec4 a = abs(q) - h; return length(max(a, 0.0)) + min(max(max(a.x, a.y), max(a.z, a.w)), 0.0); }
float sdWdVault(vec4 q, vec4 h, float t, float lo){
  vec4 f = vec4(abs(q.x), abs(q.y), q.z, abs(q.w));
  float d = sdWdBox(f - vec4(h.x - 0.5 * t, 0.0, 0.0, 0.0), vec4(0.5 * t, h.y, h.z, h.w));
  d = min(d, sdWdBox(f - vec4(0.0, h.y - 0.5 * t, 0.0, 0.0), vec4(h.x - t, 0.5 * t, h.z, h.w)));
  d = min(d, sdWdBox(f - vec4(0.0, 0.0, 0.0, h.w - 0.5 * t), vec4(h.x - t, h.y - t, h.z, 0.5 * t)));
  return min(d, sdWdBox(q - vec4(0.0, 0.0, h.z - 0.5 * t, 0.5 * (lo - h.w + t)), vec4(h.x - t, h.y - t, 0.5 * t, 0.5 * (lo + h.w - t))));
}`,
  });
  const sphere = (id, at) => ({ shape: 'glome', at, P: [0.5], console: { id, marker: [0, 0, 0, -1], snap: true, gravity: true } });

  level({
    id: 'which-way-is-down', zone: 2,
    name: 'Which Way Is Down',
    hint: 'You are inside a hypercube: eight walls, and any of them can be the floor. A sphere’s marker points down. Take a sphere (E) and push the marker onto another axis: K L to your left and right, W S away and toward you, I M up and down, J Ø along the axis you cannot see. Everything loose then falls that way in a straight line, the block too. The beacon is shut in a vault on a wall that is not in view from here. Its lid is a lift: it sinks while the plate beside it is weighed.',
    lesson: 'Turning down a quarter slid you along the old floor to the edge, so you always arrived at height nothing: to arrive higher you had to stand higher first, which is why the side wall came before the wall with the ledge. A ledge was a fence while its wall was the floor and a landing when down ran along the wall. And the block obeyed the same down as you, from where you had left it: on a pad that was in line with the plate.',
    gravity: { type: 'dir', down: [0, 0, 0, -1], g: 12.5 },
    start: { at: [0, 0, 0, -L], up: [0, 0, 0, 1] },
    goal: [0, 0, -L, -0.5], goalUp: [0, 0, 1, 0],
    bodies: [
      wall(3, -1, 'mustard'), wall(3, 1, 'cream'), wall(0, 1, 'coral'), wall(0, -1, 'brick'),
      wall(1, 1, 'lime'), wall(1, -1, 'mint'), wall(2, 1, 'violet'), wall(2, -1, 'sky'),
      // on the z+ wall: the balcony right across it, low down, the ledge higher up, and over the ledge
      // a canopy right across, so that nothing dropped from the ceiling reaches the ledge
      { shape: 'box', at: [0, 0, 3.8, -2.1], P: [L, L, 1.2, 0.1], look: 'wall', col: 'slate', name: 'balcony' },
      { shape: 'box', at: [1.45, 0, 4.0, 0.925], P: [2.45, 1.0, 1.0, 0.075], look: 'metal', col: 'steel', name: 'ledge' },
      { shape: 'box', at: [3.1, 0, 4.0, 1.025], P: [0.6, 0.6, 0.6, 0.025], look: 'metal', col: 'glow', name: 'pad' },
      { shape: 'box', at: [0, 0, 3.8, 3.35], P: [L, L, 1.2, 0.05], look: 'wall', col: 'slate', name: 'canopy' },
      // struts from the balcony up to the front corners of the ledge, and a lip along the canopy's edge
      { shape: 'box', at: [-0.92, 0.92, 3.08, -0.6], P: [0.04, 0.04, 0.04, 1.45], look: 'metal', col: 'hull', name: 'strut' },
      { shape: 'box', at: [-0.92, -0.92, 3.08, -0.6], P: [0.04, 0.04, 0.04, 1.45], look: 'metal', col: 'hull', name: 'strut' },
      { shape: 'box', at: [3.82, 0.92, 3.08, -0.6], P: [0.04, 0.04, 0.04, 1.45], look: 'metal', col: 'hull', name: 'strut' },
      { shape: 'box', at: [3.82, -0.92, 3.08, -0.6], P: [0.04, 0.04, 0.04, 1.45], look: 'metal', col: 'hull', name: 'strut' },
      { shape: 'box', at: [0, 0, 2.64, 3.25], P: [L, L, 0.04, 0.05], look: 'metal', col: 'steel', name: 'lip' },
      // on the z- wall: the vault (thin walls, a roof over the beacon's end) and its lid, which is a lift
      { shape: 'wd-vault', at: [0, 0, -3.8, 0.975], P: [1.3, 1.3, 1.2, 2.325, 0.15, -0.375], look: 'metal', col: 'hull', name: 'vault' },
      { shape: 'box', at: [0, 0, -2.675, 1.875], P: [1.13, 1.13, 0.075, 1.255], col: 'glow', name: 'lid', gate: { when: 'a', by: [0, 0, -2.20, 0], time: 1.2 } },
      sphere('floor', [0, 1.5, 0, -4.45]),
      sphere('east', [4.45, 0, 0, 1.5]), sphere('west', [-4.45, 0, 0, 1.5]),
      sphere('south', [0, -4.45, 0, 1.5]), sphere('north', [0, 4.45, 0, 1.5]),
      sphere('ceiling', [0, 3, -2, 4.45]),
      sphere('under', [-3.5, 0, 4.45, -3.6]),
      sphere('far', [-3.2, 0, -4.45, 1.5]),
      // between the ledge and the canopy, at the far end: out of reach from anywhere above the vault
      sphere('slot', [4.45, 0, 4.4, 2.4]),
      // out in the room on an arm from the canopy: only the front edge of the ledge is near enough
      sphere('arm', [0, 0, 1.5, 3.0]),
      { shape: 'box', at: [0, 0, 2.05, 3.45], P: [0.04, 0.04, 0.6, 0.04], look: 'metal', col: 'steel', name: 'arm' },
    ],
    plates: [{ id: 'a', at: [3.1, 0, -L, 1.35], up: [0, 0, 1, 0], r: 0.75, col: 'glow' }],
    blocks: [{ at: [0, -3, 0, -L + 0.35], col: 'mustard' }],
    shard: [-3.0, 0, 4.3, 4.2],
    solids: [
      // drifting in the room, out of everyone's way (and not there to bump into)
      { t: 'c24', at: [-2.6, 2.8, -1.0, -1.2], P: [0.45], spin: [[0, 3, 0.3], [1, 2, 0.2]], col: ['violet', 'pink'], ghost: true },
      { t: 'c16', at: [2.8, -2.6, -1.5, 3.4], P: [0.55], spin: [[1, 3, 0.25], [0, 2, 0.35]], col: ['sky', 'ice'], ghost: true },
      { t: 'duo', at: [-3.0, -3.0, 1.5, -3.0], P: [0.4, 0.4], spin: [[0, 1, 0.3], [2, 3, 0.2]], col: ['coral', 'cream'], ghost: true },
    ],
  });
}
