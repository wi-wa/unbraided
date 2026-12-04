'use strict';
// A lamp, two mirrors and five eyes. The lamp throws one beam along x. An eye is lit while the
// beam lands on it, and works whatever has its colour: the violet bridge is out only while its
// eye is DARK, the pink bridge and the gold one while theirs are lit, and the mint ferry runs
// to the far side while a mint eye is lit and comes back when it goes dark.
//   A mirror is a block cut corner to corner. It keeps the facing you give it when you set it
// down: light that comes from behind you leaves to your right, light that comes from your
// right comes back at you. Light from any other side just stops. So you choose where the beam
// goes by where you stand, and you can only send it into a direction you have turned to see.
//   The mint eye in line with the lamp sits behind a parapet. Seen along x and z instead of x
// and y, the parapet is no wider than the walkway and there is a second mint eye beside it.
//   Your own body stops the beam too. That is the only way over the violet bridge, and the only
// way to call the ferry back; and then the ferry will not leave until you are out of the light.
//
//  1. Step into the beam beside the lamp. The violet eye on the parapet goes dark; the violet bridge slides out.
//  2. Walk across inside the beam, so that your shadow stays on the eye.
//  3. Pick the mirror up. Go round to the north side of the socket in the beam, face south (lamp on your right) and set it down: the light comes back at you, northward. Step out of it and the pink eye lights.
//  4. Cross the pink bridge, pick up the second mirror and carry it back.
//  5. Turn until you look along x with z on your right (L, Ø, K). From here the parapet is narrow, and a second mint eye and a ferry lie beside it.
//  6. Set the first mirror again from the +z side of its socket, facing back at it with the lamp on your right (L, J): the beam now leaves into z. (The pink bridge goes; you are done with it.)
//  7. Set the second mirror on the +z socket, standing in the beam and facing along it with x on your right (K, Ø): the light runs along x again, past the parapet, onto the outer mint eye. The ferry leaves without you.
//  8. Stand in that last stretch of beam: the mint eye goes dark and the ferry comes back.
//  9. Walk onto the ferry inside the beam, then step sideways out of the light. The eye lights and the ferry carries you over.
// 10. Walk round the bank of eyes to the beacon.
//
// The shard: the same thing with the other hand. Throw the beam into -z instead and catch it on
// the -z socket; it lights the gold eye, and the gold bridge runs out to the shard's islet.
{
  const BEAM_H = 0.45, LAMP = [-1.3, 0, 0, BEAM_H], LENS_R = 0.3, PARK = [0, 0, 0, -400];
  const AX = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const SOCKETS = [[10, 0, 0], [10, 0, 1.7], [10, 0, -1.7]], PAD = 0.04, MH = 0.35;
  // the beam has at most three straight stretches, each at most this long
  const MAXLEN = [16, 8, 8];
  const EYES = ['N', 'A', 'B0', 'B1', 'C'];
  const madd = V4.madd, sub = V4.sub, dot = V4.dot;
  let beam = { segs: [], end: null, dots: [], RA: M4.ident() };

  const tess = (q, h) => { const x = Math.abs(q[0]) - h, y = Math.abs(q[1]) - h, z = Math.abs(q[2]) - h, w = Math.abs(q[3]) - h;
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0), Math.max(w, 0)) + Math.min(Math.max(x, y, z, w), 0); };
  // a mirror: a cube of half-size P[0] cut along the plane (local) x = y; the half with x > y is left.
  // Its cut face looks back along -x and out along +y: toward whoever set it down, and to their right.
  World.addShape('mirror', {
    name: 'mirror',
    sd: (q, P) => Math.max(tess(q, P[0]), (q[1] - q[0]) * 0.70711),
    gl: (P) => `max(sdTess(q,vec4(${World.fmt.f(P[0])})),(q.y-q.x)*0.70711)`,
    br: (P) => 2 * P[0],
  });

  const nearAxis = (v, skip) => { let k = -1; for (let i = 0; i < 4; i++) if (!skip.includes(i) && (k < 0 || Math.abs(v[i]) > Math.abs(v[k]))) k = i;
    const a = [0, 0, 0, 0]; a[k] = v[k] < 0 ? -1 : 1; return [a, k]; };
  /** An orthonormal frame that starts with the given directions. */
  const frame = (vs) => { const out = [];
    for (const v of vs.concat(AX)) { if (out.length === 4) break; let c = v.slice(); for (const o of out) c = madd(c, o, -dot(c, o)); if (V4.len(c) > 1e-4) out.push(V4.norm(c)); }
    return out; };

  /** A mirror at rest stands square to the axes, and one set down by a socket sits on it exactly. */
  const settle = (World) => {
    for (const b of World.blocks) {
      if (b.shape !== 'mirror' || b.carry.held || b.carry.fall >= 0) continue;
      const used = [3], cols = [];
      for (let c = 0; c < 3; c++) { const [a, k] = nearAxis(b.R.slice(c * 4, c * 4 + 4), used); used.push(k); cols.push(a); }
      const R = M4.fromCols(cols[0], cols[1], cols[2], AX[3]);
      if (R.some((v, i) => Math.abs(v - b.R[i]) > 1e-9)) { b.R = R; b.M = M4.transpose(R); }
      for (const s of SOCKETS) {
        const d = Math.hypot(b.c[0] - s[0], b.c[1] - s[1], b.c[2] - s[2]);
        if (d < 0.6 && Math.abs(b.c[3] - MH) < 0.2 && (d > 1e-6 || Math.abs(b.c[3] - PAD - MH) > 1e-6)) b.c = [s[0], s[1], s[2], PAD + MH];
      }
    }
  };

  /** Your own body stops the light. Where along the ray a + t d (t < len) it first comes within reach
      of the line from your shins to your shoulders, or -1. */
  const shadow = (pl, a, d, len) => {
    const c0 = madd(pl.pos, pl.U, 0.3), u = pl.U, L = 1.0, r = 0.3;
    const w = sub(a, c0), b = dot(d, u), e = dot(d, w), f = dot(u, w), den = 1 - b * b;
    const s = Math.max(0, Math.min(L, den > 1e-6 ? (f - b * e) / den : 0)), c = madd(c0, u, s);
    const t = dot(d, sub(c, a)), gap = V4.dist(madd(a, d, t), c);
    if (gap > r) return -1;
    const tin = t - Math.sqrt(r * r - gap * gap);
    return tin < len && t + r > 0 ? Math.max(tin, 0) : -1;
  };

  /** Where the beam goes: straight out of the lamp, a quarter turn at every mirror face it meets, until something stops it. */
  const trace = (World, pl) => {
    const segs = [], lit = {};
    let a = madd(LAMP, AX[0], LENS_R + 0.03), d = AX[0], end = null;
    for (let n = 0; n < MAXLEN.length; n++) {
      const max = MAXLEN[n] - 0.05;
      let t = n ? 0.04 : 0, hit = null;
      while (t < max) { const s = World.sd(madd(a, d, t)); if (s < 0.004) { hit = World.lastBody; break; } t += Math.max(s, 0.012); }
      t = Math.min(t, max);
      const tb = pl ? shadow(pl, a, d, t) : -1;
      if (tb >= 0) { t = tb; hit = null; }
      segs.push({ a, d, len: t });
      const q = madd(a, d, t);
      if (hit || tb >= 0) end = madd(q, d, -0.05);
      if (!hit) break;
      if (hit.shape === 'mirror') {
        const dl = M4.apply(hit.M, d), ql = M4.apply(hit.M, sub(q, hit.c));
        if (Math.abs(ql[1] - ql[0]) < 0.03 && dl[1] - dl[0] < -0.7) {        // on the cut face, from in front of it
          d = nearAxis(M4.apply(hit.R, [dl[1], dl[0], dl[2], dl[3]]), [])[0]; a = q; end = null;
          continue;
        }
      }
      if (hit.plate && hit.plate.sensor && dot(d, hit.R.slice(12, 16)) < -0.7) lit[hit.plate.id] = true;
      break;
    }
    return { segs, lit, end };
  };

  /** Trace the beam, switch the eyes, and work out where the rods that show it lie. */
  const shine = (World, pl) => {
    settle(World);
    const b = trace(World, pl), A = pl && pl.A ? pl.A : AX[2], eye = pl ? pl.pos : LAMP;
    for (const id of EYES) World.plate(id).signal = !!b.lit[id];
    b.dots = [];
    b.segs.forEach((s, n) => {
      const along = dot(s.d, A);
      s.shown = Math.abs(along) < 0.7;
      // a rod is thin across the slice you see and deep along the hidden direction, so half a step sideways does not lose it
      s.f = frame([s.d, madd(A, s.d, -along)]);
      // a stretch that runs along the hidden direction shows only as the point where it comes through your slice
      if (!s.shown) { const t = dot(sub(eye, s.a), A) / along; if (t >= 0 && t <= s.len) b.dots.push(madd(s.a, s.d, t)); }
    });
    const fa = frame([A]);
    b.RA = M4.fromCols(fa[1], fa[2], fa[3], fa[0]);
    beam = b;
  };

  // A stretch of the beam is one glowing rod, sized each step: its first local axis is the beam's direction
  // scaled by H / (half the stretch), so a box H long in its own coordinates reaches from end to end. (That
  // only ever shortens distances along the rod, which is safe for drawing; a rod is never bumped into.)
  // Each stretch has a long rod and a short one, so that the stretching stays within a factor of about five.
  World.addShape('rod', {
    name: 'beam',
    sd: (q, P) => { const x = Math.abs(q[0]) - P[0], y = Math.abs(q[1]) - P[1], z = Math.abs(q[2]) - P[2], w = Math.abs(q[3]) - P[1];
      return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0), Math.max(w, 0)) + Math.min(Math.max(x, y, z, w), 0); },
    gl: (P) => `sdTess(q,vec4(${World.fmt.f(P[0])},${World.fmt.f(P[1])},${World.fmt.f(P[2])},${World.fmt.f(P[1])}))`,
    br: (P) => P[3],
  });
  const rod = (n, H, lo, hi) => ({ shape: 'rod', at: LAMP, P: [H, 0.045, 0.5, hi / 2 + 0.6], look: 'sun', ghost: true, name: 'beam',
    drive: (b) => { const s = beam.segs[n];
      if (!s || !s.shown || s.len < lo || s.len >= hi) { b.c = PARK.slice(); return; }
      b.c = madd(s.a, s.d, s.len / 2); b.R = M4.fromCols(V4.scale(s.f[0], 2 * H / s.len), s.f[2], s.f[1], s.f[3]); } });
  const rods = [];
  MAXLEN.forEach((L, n) => rods.push(rod(n, 0.25, 0.15, 3), rod(n, 1.5, 3, L + 1)));
  // where the beam stops, and where a stretch along the hidden direction comes through the slice
  const spark = { shape: 'sphn', at: LAMP, P: [0.15, 0.5], look: 'shard', ghost: true, name: 'beam end',
    drive: (b) => { b.c = beam.end ? beam.end.slice() : PARK.slice(); b.R = beam.RA; } };
  const dotAt = (i) => ({ shape: 'sphn', at: LAMP, P: [0.1, 0.5], look: 'sun', ghost: true, name: 'beam',
    drive: (b) => { b.c = beam.dots[i] ? beam.dots[i].slice() : PARK.slice(); b.R = beam.RA; } });

  const pylon = (x, y, z, top, len = 7) => ({ c: [x, y, z], h: [0.22, 0.22, 0.22], top, bottom: top - len, col: 'slate' });
  const collar = (x, y, z, top) => ({ c: [x, y, z], h: [0.42, 0.42, 0.42], top, thick: 0.14, col: 'navy' });
  const pad = (s) => ({ c: s, h: [0.5, 0.5, 0.5], top: PAD, thick: PAD, col: 'navy', name: 'socket' });

  level({
    id: 'lighthouse', zone: 1,
    name: 'Lighthouse',
    hint: 'The lamp throws one beam. An eye is lit while the beam lands on it, and works whatever has its colour: some things while it is lit, some while it is dark. E picks up a mirror and sets it down, and it keeps the facing you give it: light coming from behind you leaves to your right; light coming from your right comes back at you. Anything else in the beam just stops it.',
    lesson: 'Light keeps to a straight line, but a wall is only a wall in the slice where you see it: two quarter turns through the hidden direction took the beam round the parapet. And what the beam does, a shadow undoes. Yours was the only one that could walk.',
    trees: [
      { at: [-1.65, -1.15, 0.75, 0], size: 0.98, seed: 0.18, rot: [[0, 2, 0.08]] },
      { at: [18.75, 2.13, 2.35, 0], size: 1.04, seed: 0.66, rot: [[0, 2, 0.71]] }
    ],
    start: { at: [0.6, 0.95, 0] },
    goal: [18.4, 1.0, 0],
    pieces: [
      // the lamp deck, and the lamp house on its west end
      { c: [1.0, 0, 0], h: [3.0, 1.5, 1.0], top: 0, thick: 0.2, col: 'cream' },
      { c: [-1.3, 0, 0], h: [0.45, 0.45, 0.45], top: 0.13, bottom: 0, col: 'navy' },
      { c: [-1.86, 0, 0], h: [0.1, 0.7, 0.7], top: 1.3, bottom: 0, col: 'navy' },
      { c: [-1.36, 0, 0], h: [0.6, 0.7, 0.7], top: 1.42, thick: 0.12, col: 'coral' },
      // out only while the violet eye is dark
      { c: [2.6, 0, 0], h: [1.7, 0.55, 0.55], top: -0.24, thick: 0.1, col: 'violet', name: 'night bridge', gate: { when: 'N', not: true, by: [3.1, 0, 0, 0.2], time: 1.0 } },
      // the mirror deck: a spine along x, an arm across it along z with the sockets, an arm to the north
      { c: [9.45, 0, 0], h: [2.05, 1.0, 1.0], top: 0, thick: 0.2, col: 'cream' },
      { c: [10, 0, 0], h: [1.5, 0.9, 2.5], top: 0, thick: 0.2, col: 'cream' },
      { c: [9.7, -2.0, 0], h: [1.2, 1.0, 0.9], top: 0, thick: 0.2, col: 'cream' },
      pad(SOCKETS[0]), pad(SOCKETS[1]), pad(SOCKETS[2]),
      // the parapet across the end of the spine: it carries the violet eye, and hides the middle mint one from the lamp
      { c: [11.3, 0, 0], h: [0.2, 0.9, 0.9], top: 1.0, bottom: 0, look: 'wall', col: 'slate', name: 'parapet' },
      { c: [11.3, 0, 0], h: [0.24, 0.94, 0.94], top: 1.14, thick: 0.14, col: 'violet' },
      // north: the islet with the second mirror, and the pink eye on a post at its edge
      { c: [9.7, -7.6, 0], h: [1.3, 1.2, 0.9], top: 0, thick: 0.2, col: 'cream' },
      { c: [10, -6.3, 0], h: [0.5, 0.1, 0.5], top: 1.05, bottom: -0.2, col: 'navy' },
      { c: [10, -6.3, 0], h: [0.56, 0.14, 0.56], top: 1.19, thick: 0.14, col: 'pink' },
      { c: [9.1, -1.6, 0], h: [0.5, 1.7, 0.55], top: -0.24, thick: 0.1, col: 'pink', name: 'pink bridge', gate: { when: 'A', by: [0, -3.1, 0, 0.2], time: 0.8 } },
      // east: the bank of eyes on its rim, the beacon behind it, and the ferry that runs there while a mint eye is lit
      { c: [16.9, 0, 0], h: [0.4, 0.62, 2.4], top: 0, thick: 0.2, col: 'cream' },
      { c: [16.6, 0, 0], h: [0.1, 0.62, 2.4], top: 1.25, bottom: 0, col: 'navy', name: 'bank' },
      { c: [16.6, 0, 0], h: [0.14, 0.66, 0.62], top: 1.39, thick: 0.14, col: 'mint' },
      { c: [16.6, 0, 1.7], h: [0.14, 0.66, 0.62], top: 1.39, thick: 0.14, col: 'mint' },
      { c: [16.6, 0, -1.7], h: [0.14, 0.66, 0.62], top: 1.39, thick: 0.14, col: 'mustard' },
      { c: [17.8, 1.2, 1.05], h: [1.3, 1.2, 1.55], top: 0, thick: 0.2, col: 'cream' },
      { c: [12.35, 0.8, 1.7], h: [0.8, 1.2, 0.6], top: -0.04, thick: 0.14, col: 'mint', name: 'ferry', gate: { when: ['B0', 'B1'], any: true, by: [3.3, 0, 0, 0], time: 5 } },
      // -z: the shard's islet, and the bridge the gold eye runs out to it
      { c: [10, 0, -7.0], h: [0.9, 0.9, 1.0], top: 0, thick: 0.2, col: 'cream' },
      { c: [10, 0, -1.05], h: [0.4, 0.5, 1.75], top: -0.24, thick: 0.1, col: 'mustard', name: 'gold bridge', gate: { when: 'C', by: [0, 0, -3.2, 0.2], time: 0.8 } },
      // what holds it all up
      pylon(-1.3, 0, 0, -0.2), collar(-1.3, 0, 0, -1.2),
      pylon(8.2, 0, 0, -0.2), collar(8.2, 0, 0, -1.2),
      pylon(9.7, -7.6, 0, -0.2, 5), pylon(10, 0, -7.0, -0.2, 5),
      pylon(17.6, 0.6, 0, -0.2), collar(17.6, 0.6, 0, -1.2),
      // a gateway where the violet bridge leaves the lamp deck (the beam passes under the lintel)
      { c: [3.8, 1.38, 0], h: [0.08, 0.08, 0.08], top: 2.12, bottom: 0, col: 'navy' },
      { c: [3.8, -1.38, 0], h: [0.08, 0.08, 0.08], top: 2.12, bottom: 0, col: 'navy' },
      { c: [3.8, 0, 0], h: [0.08, 1.46, 0.08], top: 2.24, thick: 0.12, col: 'coral' },
    ],
    bodies: [
      { shape: 'glome', at: LAMP, P: [LENS_R], look: 'sun', name: 'lamp' },
      { shape: 'mirror', at: [8.9, -0.55, 0, MH], P: [MH], col: 'ice', look: 'plate', name: 'mirror', carry: true },
      { shape: 'mirror', at: [9.9, -7.9, 0, MH], P: [MH], col: 'ice', look: 'plate', name: 'mirror', carry: true },
      ...rods, spark, dotAt(0), dotAt(1),
    ],
    plates: [
      { id: 'N', at: [11.1, 0, 0, 0.5], r: 0.4, up: [-1, 0, 0, 0], col: 'violet', sensor: true, name: 'eye' },
      { id: 'A', at: [10, -6.2, 0, 0.5], r: 0.4, up: [0, 1, 0, 0], col: 'pink', sensor: true, name: 'eye' },
      { id: 'B0', at: [16.5, 0, 0, 0.6], r: 0.5, up: [-1, 0, 0, 0], col: 'mint', sensor: true, name: 'eye' },
      { id: 'B1', at: [16.5, 0, 1.7, 0.6], r: 0.5, up: [-1, 0, 0, 0], col: 'mint', sensor: true, name: 'eye' },
      { id: 'C', at: [16.5, 0, -1.7, 0.6], r: 0.5, up: [-1, 0, 0, 0], col: 'mustard', sensor: true, name: 'eye' },
    ],
    checks: [[8.0, 0.45, 0, 0]],
    shard: [10, 0, -7.0, 1.0],
    solids: [
      { t: 'cone', at: [-1.36, 0, 0, 1.42], P: [0.55, 0.7], col: ['coral', 'cream'] },
      { t: 'duo', at: [5.5, -6, 3, 3.5], P: [0.8, 0.8], rot: [[0, 2, 0.7], [1, 3, 0.5]], spin: [[0, 1, 0.2]], col: ['violet', 'navy'], bob: 0.1 },
      { t: 'tiger', at: [15, 6.5, -3, 2.5], P: [0.8, 0.8, 0.22], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.25], [1, 3, 0.15]], col: ['mint', 'ink'], bob: 0.12 },
    ],
    tick: (ctx) => shine(ctx.World, ctx.World.player && ctx.World.player.pos ? ctx.World.player : null),
    reset: (ctx) => {
      // the lamp is already burning when you arrive: the eyes and what they work start as the beam leaves them
      shine(ctx.World, null);
      for (const id of EYES) { const P = ctx.World.plate(id); P.on = P.signal; P.level = P.on ? 1 : 0; }
    },
  });
}
