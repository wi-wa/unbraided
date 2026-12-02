'use strict';
// The three discs stand on the three roots of z^3 - 3z = c, drawn in the x-y plane (z = x + iy,
// 4.8 m to the unit). The dial on the teal disc is the plane of c, turned half round so that each
// pad lies toward the pair of discs it governs: the pointer sits at -c. The pads cover the two
// critical values c = +2 and c = -2, where two roots would collide; the pointer cannot enter them,
// so no two discs ever come within a jump of each other. Taking the pointer once round a pad and
// home again exchanges two discs: round the coral pad (c = +2) whichever two are parked west and
// middle, round the sky pad (c = -2) whichever two are parked middle and east. The dial is exactly
// where it was and the discs are not. The two exchanges do not commute.
//   A lamp lights while a crate of its colour stands on the disc parked under it: the violet lamp
// hangs over the west parking place, the mustard lamp over the middle one. Each gate on the east
// pier is open while the lamp of its colour is lit. Both crates start on the east pier. The pier
// touches only the disc parked east, the quay only the discs parked west and middle, and only the
// teal disc (with the dial on it) carries you: so a crate can be fetched only while you are parked
// east, and loaded onto another disc only while you are parked west or middle; and in the end you
// must be parked east with the two crates on the other discs, under the right lamps.
//  1. Take the sphere (E) and run the pointer once round the sky pad and home: you change places
//     with the rose disc and stand at the east pier.
//  2. Step onto the pier and pick up the mustard crate.
//  3. Back on the teal disc, crate in hand, round the sky pad again: you are back in the middle.
//  4. Walk off along the quay and set the mustard crate on the mint disc, parked west.
//  5. Round the sky pad: you go east, the rose disc comes to the middle.
//  6. Round the coral pad: you stay east while the other two change places: the rose disc goes
//     west, the mint disc and its crate come to the middle.
//  7. Pick up the violet crate from the pier.
//  8. Round the sky pad: you come to the middle, the mint disc goes east.
//  9. Set the violet crate on the rose disc, parked west: the violet lamp lights.
// 10. Round the sky pad: you go east, the mint disc comes back to the middle and the mustard lamp
//     lights. Walk through both gates to the beacon.
// Sky then coral, as in 5 and 6, is not coral then sky: the other order puts the rose disc east and
// you in the middle. One loop round the rim, round both pads at once, is a sky and a coral together,
// in an order fixed by which way round you go.
// The shard hangs where the far side of the sky pad sends one disc of the pair; which of the two
// goes north depends on which way round the pad the pointer went.
(function () {
  const S3 = Math.sqrt(3);
  const SC = 4.8;            // metres to the unit of z
  const KAP = 2.0;           // the marker, seen from the middle of its sphere, points at -c on a plane KAP above it
  const CMAX = 3.75, PAD = 1.3, HOMER = 0.45;   // the rim of the dial, the radius of a pad, how near home the pointer settles by itself
  const LEASH = 0.35, TAU = 0.2, VMAX = 2.4;    // the pointer leads the discs by at most LEASH; no disc moves faster than VMAX m/s
  const AMAX = 5;            // m/s^2: nor speeds up, slows down or swerves harder than this, so whoever stands on one stays put
  const DK = 0.24;           // metres to the unit of c on the dial face
  const HOMES = { west: [-S3 * SC, 0], mid: [0, 0], east: [S3 * SC, 0] };
  const DISCS = ['pilot', 'mint disc', 'rose disc'];
  const st = {};
  const home = () => Object.assign(st, { c: [0, 0], a: [0, 0], z: [[0, 0], [-S3, 0], [S3, 0]], v: [0, 0], idle: 0, last: null });
  home();

  // keep a point of the c-plane on the dial: inside the rim, outside both pads
  const fence = (c, pad) => {
    for (let k = 0; k < 2; k++) {
      const r = Math.hypot(c[0], c[1]);
      if (r > CMAX) c = [c[0] * CMAX / r, c[1] * CMAX / r];
      for (const s of [2, -2]) {
        const q = [c[0] - s, c[1]], l = Math.hypot(q[0], q[1]);
        if (l < pad) c = l > 1e-9 ? [s + q[0] * pad / l, q[1] * pad / l] : [s - Math.sign(s) * pad, 0];
      }
    }
    return c;
  };
  // one root, followed from where it was: Newton's method on z^3 - 3z - c
  const newton = (z, c) => {
    let x = z[0], y = z[1];
    for (let k = 0; k < 4; k++) {
      const x2 = x * x - y * y, y2 = 2 * x * y;                         // z^2
      const fx = x2 * x - y2 * y - 3 * x - c[0], fy = x2 * y + y2 * x - 3 * y - c[1];
      const dx = 3 * x2 - 3, dy = 3 * y2, d = dx * dx + dy * dy || 1e-12;
      x -= (fx * dx + fy * dy) / d; y -= (fy * dx - fx * dy) / d;
    }
    return [x, y];
  };
  const slope = (z) => 3 * Math.hypot(z[0] * z[0] - z[1] * z[1] - 1, 2 * z[0] * z[1]);   // |f'(z)|

  function tick({ dt, World }) {
    const con = World.console('dial');
    if (!con) return;
    // --- where the marker says c is
    const m = con.marker, mw = Math.max(m[3], 0.05);
    let c = [-KAP * m[0] / mw, -KAP * m[1] / mw];
    const pushed = !!st.last && Math.hypot(m[0] - st.last[0], m[1] - st.last[1], m[2] - st.last[2], m[3] - st.last[3]) > 1e-9;
    st.idle = pushed ? 0 : st.idle + dt;
    // left alone near the middle, the pointer settles exactly home
    if (st.idle > 0.3) { const r = Math.hypot(c[0], c[1]); if (r > 0 && r < HOMER) { const k = Math.max(0, 1 - 1.5 * dt / r); c = [c[0] * k, c[1] * k]; } }
    c = fence(c, PAD);
    // it cannot run ahead of the discs by more than a short leash
    const lead = Math.hypot(c[0] - st.a[0], c[1] - st.a[1]);
    if (lead > LEASH) c = fence([st.a[0] + (c[0] - st.a[0]) * LEASH / lead, st.a[1] + (c[1] - st.a[1]) * LEASH / lead], PAD);
    st.c = c;
    const want = V4.norm([-c[0] / KAP, -c[1] / KAP, 0, 1]);
    if (Math.hypot(want[0] - m[0], want[1] - m[1], want[2] - m[2], want[3] - m[3]) > 1e-9) con.marker = want;
    st.last = con.marker.slice();

    // --- the c the discs are at follows the pointer, smoothly and not too fast
    let d = [c[0] - st.a[0], c[1] - st.a[1]];
    const gap = Math.hypot(d[0], d[1]);
    if (gap < 1e-5 && Math.hypot(st.v[0], st.v[1]) < 1e-3) { st.a = c.slice(); st.v = [0, 0]; }
    else if (dt > 0) {
      // a velocity in the c-plane that heads for the pointer, eases in as it gets there, keeps every
      // root under VMAX, and changes by no more than AMAX allows
      const ms = Math.min(...st.z.map(slope)) / SC, amax = AMAX * ms;
      const sp = Math.min(VMAX * ms, gap / TAU, Math.sqrt(2 * amax * gap));
      const dv = [d[0] * sp / (gap || 1) - st.v[0], d[1] * sp / (gap || 1) - st.v[1]], dl = Math.hypot(dv[0], dv[1]), lim = amax * dt;
      st.v = dl > lim ? [st.v[0] + dv[0] * lim / dl, st.v[1] + dv[1] * lim / dl] : [st.v[0] + dv[0], st.v[1] + dv[1]];
      d = [st.v[0] * dt, st.v[1] * dt];
      // toward the middle of a pad it goes gently, so two discs never close on each other at speed
      for (const s of [2, -2]) {
        const r = [st.a[0] - s, st.a[1]], rl = Math.hypot(r[0], r[1]) || 1, u = [r[0] / rl, r[1] / rl];
        const inward = -(d[0] * u[0] + d[1] * u[1]), cap = (0.3 + 2.5 * Math.max(0, rl - PAD)) * dt;
        if (inward > cap) { d[0] += u[0] * (inward - cap); d[1] += u[1] * (inward - cap); }
      }
      const to = fence([st.a[0] + d[0], st.a[1] + d[1]], PAD - 0.015);
      st.v = [(to[0] - st.a[0]) / dt, (to[1] - st.a[1]) / dt];
      // follow each root there in short steps, each from where it was: never sorted, never swapped
      const n = Math.max(1, Math.ceil(Math.hypot(to[0] - st.a[0], to[1] - st.a[1]) / 0.02));
      for (let k = 1; k <= n; k++) {
        const ck = [st.a[0] + (to[0] - st.a[0]) * k / n, st.a[1] + (to[1] - st.a[1]) * k / n];
        st.z = st.z.map((z) => newton(z, ck));
      }
      st.a = to;
    }

    // --- lamps: a crate of the lamp's colour, set down on a disc that is parked under it
    const parked = (name, where) => {
      const b = World.blocks.find((k) => k.name === name);
      if (!b || b.carry.held) return false;
      let on = b.carry.on;
      for (let k = 0; k < 4 && on && (on.carry || on.ride); k++) on = on.carry ? on.carry.on : on.ride.on;
      return !!on && DISCS.includes(on.name) && Math.hypot(on.c[0] - where[0], on.c[1] - where[1]) < 0.5;
    };
    World.plate('violet').signal = parked('violet crate', HOMES.west);
    World.plate('mustard').signal = parked('mustard crate', HOMES.mid);
  }

  const disc = (i) => (b) => { b.c = [SC * st.z[i][0], SC * st.z[i][1], 0, -0.2]; };
  const W = HOMES.west[0], E = HOMES.east[0];
  const pylon = (x, y, top, z = 0) => ({ c: [x, y, z], h: [0.09, 0.09, 0.09], top, bottom: -9, look: 'wall', col: 'slate' });

  level({
    id: 'roots', zone: 1,
    name: 'Roots',
    hint: 'Three discs stand on the three roots of z³ − 3z = c, and the dial on the teal disc sets c. Take the sphere (E): W S K L slide the pointer over the dial, I brings it straight home, and the discs go where the roots go. The pointer cannot enter the two pads: there two roots would collide, round the pylon of the same colour. A lamp lights while a crate of its colour stands on the disc parked under it, and each gate on the east pier stays open only while the lamp of its colour is lit.',
    lesson: 'Take c once round +2 and bring it back, and the two roots that would have collided there have changed places; round −2, the other two. The dial was exactly where it had been and the discs were not. And the two exchanges do not commute: coral then sky is not sky then coral, which is why the order of your loops mattered.',
    trees: [
      { at: [-9.7, -1.75, 0, -0.25], size: 0.99, seed: 0.18, rot: [[0, 2, 0.08]] },
      { at: [0.9, 6.35, 0.65, -0.25], size: 1.05, seed: 0.66, rot: [[0, 2, 0.71]] }
    ],
    start: { at: [0, 5.0, 0, 0.1], F: [0, -1, 0, 0], R: [1, 0, 0, 0], pitch: -0.45 },
    goal: [17.4, 0, 0],
    tick, reset: home,
    pieces: [
      // the dock you start on, north of the middle parking place
      { c: [0, 3.8, 0], h: [1.2, 3.0, 1.2], top: -0.25, thick: 0.2, col: 'cream' },
      // the quay: along the south side of the west and middle parking places
      { c: [-4.55, -1.4, 0], h: [5.55, 0.6, 1.2], top: -0.25, thick: 0.2, col: 'cream' },
      // the east pier, its two gates and the beacon's end
      { c: [13.85, 0, 0], h: [4.75, 1.2, 1.2], top: -0.25, thick: 0.2, col: 'cream' },
      { c: [12.9, 0, 0], h: [0.14, 2.1, 2.1], top: 2.95, bottom: -0.85, col: 'violet', gate: { when: 'violet', by: [0, 0, 0, -3.2] } },
      { c: [14.6, 0, 0], h: [0.14, 2.1, 2.1], top: 2.95, bottom: -0.85, col: 'mustard', gate: { when: 'mustard', by: [0, 0, 0, -3.2] } },
      // what holds it all up
      pylon(0, 2.0, -0.45), pylon(0, 6.2, -0.45), pylon(-1.0, -1.4, -0.45), pylon(-8.3, -1.4, -0.45), pylon(-9.9, -1.4, -0.45),
      pylon(10.2, 0, -0.45), pylon(14.0, 0, -0.45), pylon(17.6, 0, -0.45),
      // the two pylons the discs swing round: z = -1 and z = +1, where roots would collide
      { c: [-SC, 0, 0], h: [0.13, 0.13, 0.13], top: 2.6, bottom: -9, look: 'wall', col: 'coral' },
      { c: [SC, 0, 0], h: [0.13, 0.13, 0.13], top: 2.6, bottom: -9, look: 'wall', col: 'sky' },
      // lamp masts: one on the start dock, one on its own pylon north of the west parking place
      { c: [0, 6.55, 0], h: [0.07, 0.07, 0.07], top: 3.72, bottom: -0.25, look: 'wall', col: 'slate' },
      { c: [0, 3.3, 0], h: [0.05, 3.3, 0.05], top: 3.72, bottom: 3.62, look: 'wall', col: 'slate' },
      { c: [W, 5.6, 0], h: [0.09, 0.09, 0.09], top: 3.72, bottom: -9, look: 'wall', col: 'slate' },
      { c: [W, 2.8, 0], h: [0.05, 2.8, 0.05], top: 3.72, bottom: 3.62, look: 'wall', col: 'slate' },
      // rails along the far end of the east pier
      { c: [16.65, 1.14, 0], h: [1.9, 0.04, 0.04], top: 0.7, bottom: 0.62, look: 'wall', col: 'slate' },
      { c: [16.65, -1.14, 0], h: [1.9, 0.04, 0.04], top: 0.7, bottom: 0.62, look: 'wall', col: 'slate' },
      { c: [18.5, 1.14, 0], h: [0.05, 0.05, 0.05], top: 0.7, bottom: -0.25, look: 'wall', col: 'slate' },
      { c: [18.5, -1.14, 0], h: [0.05, 0.05, 0.05], top: 0.7, bottom: -0.25, look: 'wall', col: 'slate' },
    ],
    bodies: [
      // the three discs (the pilot first: what rides on it is placed after it)
      { shape: 'sphn', at: [0, 0, 0, -0.2], P: [1.3, 0.05], drive: disc(0), look: 'stone', col: 'teal', name: 'pilot' },
      { shape: 'sphn', at: [W, 0, 0, -0.2], P: [1.0, 0.05], drive: disc(1), look: 'stone', col: 'mint', name: 'mint disc' },
      { shape: 'sphn', at: [E, 0, 0, -0.2], P: [1.0, 0.05], drive: disc(2), look: 'stone', col: 'rose', name: 'rose disc' },
      // the dial: its face, the two pads over the critical values, the home mark, the pointer, the sphere
      { shape: 'sphn', at: [0, 0, 0, -0.075], P: [CMAX * DK + 0.04, 0.015], ride: 'pilot', look: 'scenery', col: ['ink', 'navy'], name: 'dial' },
      { shape: 'sphn', at: [2 * DK, 0, 0, -0.045], P: [PAD * DK, 0.015], ride: 'pilot', look: 'scenery', col: ['ink', 'sky'], name: 'sky pad', ghost: true },
      { shape: 'sphn', at: [-2 * DK, 0, 0, -0.045], P: [PAD * DK, 0.015], ride: 'pilot', look: 'scenery', col: ['ink', 'coral'], name: 'coral pad', ghost: true },
      { shape: 'sphn', at: [0, 0, 0, -0.055], P: [0.07, 0.005], ride: 'pilot', look: 'scenery', col: ['ink', 'cream'], name: 'home', ghost: true },
      { shape: 'glome', at: [0, 0, 0, 0.03], P: [0.08], look: 'sun', ghost: true, name: 'pointer',
        drive: (b, { World }) => { const p = World.body('pilot').c; b.c = [p[0] - DK * st.a[0], p[1] - DK * st.a[1], p[2], p[3] + 0.23]; } },
      { shape: 'box', at: [-0.86, 0.86, 0, -0.01], P: [0.07, 0.07, 0.07, 0.14], ride: 'pilot', look: 'wall', col: 'slate', name: 'post' },
      { shape: 'glome', at: [-0.86, 0.86, 0, 0.41], P: [0.3], ride: 'pilot', console: { id: 'dial', marker: [0, 0, 0, 1] }, name: 'dial' },
      // the rings the lamps hang in: lit with their lamps
      { shape: 'stor', at: [W, 0, 0, 3.45], P: [0.55, 0.05], col: 'violet', ghost: true, gate: { when: 'violet', by: [0, 0, 0, 0] }, name: 'violet lamp' },
      { shape: 'stor', at: [0, 0, 0, 3.45], P: [0.55, 0.05], col: 'mustard', ghost: true, gate: { when: 'mustard', by: [0, 0, 0, 0] }, name: 'mustard lamp' },
      // the circles the pairs swing round, drawn under the discs
      { shape: 'ring', at: [-SC, 0, 0, -0.75], P: [3.12, 0.04, 0.04, 0.03], look: 'wall', col: 'coral', ghost: true, name: 'coral circle' },
      { shape: 'ring', at: [SC, 0, 0, -0.75], P: [3.12, 0.04, 0.04, 0.03], look: 'wall', col: 'sky', ghost: true, name: 'sky circle' },
    ],
    plates: [
      { id: 'violet', at: [W, 0, 0, 3.42], r: 0.36, sensor: true, col: 'violet', name: 'violet lamp' },
      { id: 'mustard', at: [0, 0, 0, 3.42], r: 0.36, sensor: true, col: 'mustard', name: 'mustard lamp' },
    ],
    // you come back onto the teal disc, wherever it is
    checks: [{ at: [0, 0, 0, -0.15], r: 1.2, latch: false, ride: 'pilot', col: 'teal', name: 'pilot pad' }],
    blocks: [
      { at: [12.1, -0.55, 0, 0.1], col: 'violet', name: 'violet crate' },
      { at: [12.1, 0.55, 0, 0.1], col: 'mustard', name: 'mustard crate' },
    ],
    shard: [SC, 3.4, 0, 2.3],
    solids: [
      { t: 'glome', at: [-SC, 0, 0, 3.0], P: [0.3], col: ['coral', 'cream'], spin: [[0, 1, 0.5], [2, 3, 0.3]] },
      { t: 'glome', at: [SC, 0, 0, 3.0], P: [0.3], col: ['sky', 'cream'], spin: [[0, 1, -0.5], [2, 3, 0.3]] },
      { t: 'tiger', at: [0, -9, 4, 7], P: [1.1, 1.1, 0.3], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.25], [1, 3, 0.2]], col: ['violet', 'cream'], bob: 0.12 },
    ],
  });
})();
