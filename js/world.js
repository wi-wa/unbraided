'use strict';
/* The 4D world of one level.

   Coordinates: (x, y, z, w). In the early levels (x, y, z) is the ground and w is up; later
   on "up" is whatever the local gravity, or the sticky surface under your feet, says it is.

   A level is a set of BODIES. Every body is a 4D shape with a signed distance function, a
   position, an orientation (any rotation of 4-space) and optionally a motion. Platforms,
   walls, curved roads, Mobius bands, planets, spinning rings and scenery are all bodies;
   the player collides with them through the distance function alone.

   Everything here exists twice: once in JS (physics, camera) and once as GLSL generated
   from the same numbers (js/shaders.js), so what you stand on is exactly what you see. */

const World = (function () {
  const abs = Math.abs, max = Math.max, min = Math.min, hyp = Math.hypot;
  const clamp = (x, a, b) => max(a, min(b, x));
  const UPW = [0, 0, 0, 1];

  // ------------------------------------------------------------------
  // Dune noise: duneU(x, y, z) is roughly in [-1, 1].
  // ------------------------------------------------------------------
  const DUNE = {
    d1: [0.80, 0.36, 0.48], k1: 1.0, w1: [-0.30, 0.90, 0.31], wk1: 0.55, wp1: 1.3, wa1: 0.9, a1: 0.70,
    d2: [-0.42, 0.55, 0.72], k2: 0.75, w2: [0.61, -0.20, 0.77], wk2: 0.6, wp2: 4.1, wa2: 0.8, a2: 0.48,
    d3: [0.28, -0.77, 0.57], k3: 1.9, p3: 2.0, a3: 0.10,
    skew: 0.38, round: 0.03, bias: 0.31, norm: 1.1,
  };
  function ridge(t) {
    const u = t + DUNE.skew * Math.cos(t);
    const s = Math.sin(0.5 * u);
    return 1.0 - 2.0 * Math.sqrt(s * s + DUNE.round);
  }
  function duneU(x, y, z) {
    const D = DUNE;
    const a = (D.d1[0] * x + D.d1[1] * y + D.d1[2] * z) * D.k1 +
      D.wa1 * Math.sin((D.w1[0] * x + D.w1[1] * y + D.w1[2] * z) * D.wk1 + D.wp1);
    const b = (D.d2[0] * x + D.d2[1] * y + D.d2[2] * z) * D.k2 +
      D.wa2 * Math.sin((D.w2[0] * x + D.w2[1] * y + D.w2[2] * z) * D.wk2 + D.wp2);
    const c = (D.d3[0] * x + D.d3[1] * y + D.d3[2] * z) * D.k3 + D.p3;
    return (D.a1 * ridge(a) + D.a2 * ridge(b) + D.a3 * Math.sin(c) + D.bias) / D.norm;
  }
  // Steepest slope of duneU, so a dune-topped slab can be sphere-traced safely.
  const DUNE_G = (function () {
    let g = 0, s = 1234567;
    const rnd = () => (((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1) * 12;
    const e = 1e-3;
    for (let i = 0; i < 40000; i++) {
      const x = rnd(), y = rnd(), z = rnd();
      g = max(g, hyp((duneU(x + e, y, z) - duneU(x - e, y, z)) / (2 * e),
        (duneU(x, y + e, z) - duneU(x, y - e, z)) / (2 * e), (duneU(x, y, z + e) - duneU(x, y, z - e)) / (2 * e)));
    }
    return g * 1.08;
  })();

  // ------------------------------------------------------------------
  // 4D signed distance functions (JS twins of the GLSL ones in shaders.js)
  // ------------------------------------------------------------------
  const box2 = (a, b) => hyp(max(a, 0), max(b, 0)) + min(max(a, b), 0);
  const box3 = (a, b, c) => hyp(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0);

  function sdTess(p, b) {
    const x = abs(p[0]) - b[0], y = abs(p[1]) - b[1], z = abs(p[2]) - b[2], w = abs(p[3]) - b[3];
    return hyp(max(x, 0), max(y, 0), max(z, 0), max(w, 0)) + min(max(x, y, z, w), 0);
  }
  function sd16(p, s) { return (abs(p[0]) + abs(p[1]) + abs(p[2]) + abs(p[3]) - s) * 0.5; }
  function sd24(p, s) {
    const x = abs(p[0]), y = abs(p[1]), z = abs(p[2]), w = abs(p[3]);
    return max(max(x, y, z, w), (x + y + z + w) * 0.5) - s;
  }
  function sd5(p, s) {
    const k = 0.559017;
    let d = -k * p[0] - k * p[1] - k * p[2] + 0.25 * p[3];
    d = max(d, -k * p[0] + k * p[1] + k * p[2] + 0.25 * p[3]);
    d = max(d, k * p[0] - k * p[1] + k * p[2] + 0.25 * p[3]);
    d = max(d, k * p[0] + k * p[1] - k * p[2] + 0.25 * p[3]);
    return max(d, -p[3]) - s;
  }
  function sdCone(p, r, h) {
    const qx = r, qy = -h;
    const wx = hyp(p[0], p[1], p[2]), wy = p[3] - h;
    const t1 = clamp((wx * qx + wy * qy) / (qx * qx + qy * qy), 0, 1);
    const ax = wx - qx * t1, ay = wy - qy * t1;
    const t2 = clamp(wx / qx, 0, 1);
    const bx = wx - qx * t2, by = wy - qy;
    const d = min(ax * ax + ay * ay, bx * bx + by * by);
    const s = max(-(wx * qy - wy * qx), -(wy - qy));
    return Math.sqrt(d) * Math.sign(s);
  }
  /* A bent slab: an annular sector in the local x-w plane (centre of curvature at the
     origin, radius R, from angle f0 to f1 measured from +x toward +w), extruded hy along y
     and hz along z, 2*ht thick. Rotate the body to bend it in any other plane. */
  function sdArc(q, R, f0, f1, hy, hz, ht) {
    const fc = 0.5 * (f0 + f1), be = 0.5 * (f1 - f0), cs = Math.cos(fc), sn = Math.sin(fc);
    const u = cs * q[0] + sn * q[3], v = abs(-sn * q[0] + cs * q[3]);
    let d2;
    if (Math.atan2(v, u) <= be) d2 = abs(hyp(u, v) - R) - ht;
    else {
      const ex = Math.cos(be), ey = Math.sin(be), s = clamp(u * ex + v * ey, R - ht, R + ht);
      d2 = hyp(u - ex * s, v - ey * s);
    }
    return box3(d2, abs(q[1]) - hy, abs(q[2]) - hz);
  }
  /* A Mobius band you can walk on. Its centre line is a stadium loop in the local x-w
     plane: two straights of half-length L, a distance 2*Rb apart, joined by half circles of
     radius Rb. The strip (2*wide across, 2*hz deep along z, 2*ht thick) lies flat round the
     bends and makes its half-twist, between the loop's own "outward" and local y, along
     the top straight -- where the centre line is straight, so walking straight ahead keeps
     you on it. */
  function sdMobius(q, Rb, L, wide, hz, ht) {
    const x = q[0], w = q[3];
    let rr, u;
    if (x > L) { rr = hyp(x - L, w) - Rb; u = 2 * L + Rb * (Math.atan2(w, x - L) + Math.PI / 2); }
    else if (x < -L) { rr = hyp(x + L, w) - Rb; u = 4 * L + Math.PI * Rb + Rb * Math.atan2(-(x + L), w); }
    else if (w < 0) { rr = -w - Rb; u = x + L; }
    else { rr = w - Rb; u = 2 * L + Math.PI * Rb + (L - x); }
    const k = clamp((u - (2 * L + Math.PI * Rb)) / (2 * L), 0, 1), a2 = Math.PI * k * k * (3 - 2 * k);
    const c = Math.cos(a2), s = Math.sin(a2);
    // (the shader's copy is scaled down so that rays never overstep the twist; feet want the true distance)
    return box3(abs(rr * c + q[1] * s) - ht, abs(-rr * s + q[1] * c) - wide, abs(q[2]) - hz);
  }
  /* A Klein bottle you can walk on. A circle of radius r is swept round a circle of radius
     R in the local x-y plane while its own plane turns half-way from z to w; in 4D that
     closes up without passing through itself. To make ground of it the surface is widened
     by hw along the small circle's radius, and given a thickness 2*ht across. The result is
     a 3D sheet with one side: walk once round and you are on its other face. */
  function sdKlein(q, R, r, hw, ht) {
    const u = Math.atan2(q[1], q[0]), rr = hyp(q[0], q[1]) - R;
    const c = Math.cos(0.5 * u), s = Math.sin(0.5 * u);
    const a = q[2] * c + q[3] * s, b = -q[2] * s + q[3] * c;
    return box2(abs(hyp(rr, a) - r) - hw, abs(b) - ht);          // (unscaled, as for the Mobius band)
  }
  /* A ring platform: an annulus of radius R in the local x-y plane, 2*hw wide, 2*hd deep
     along z and 2*ht thick along w. */
  function sdRing(q, R, hw, hd, ht) {
    return box3(abs(hyp(q[0], q[1]) - R) - hw, abs(q[2]) - hd, abs(q[3]) - ht);
  }

  const f = (x) => (+x).toFixed(5);
  const v3 = (P) => `vec3(${f(P[0])},${f(P[1])},${f(P[2])})`;
  const v4 = (P) => `vec4(${f(P[0])},${f(P[1])},${f(P[2])},${f(P[3])})`;

  /* Each shape: numeric id (shared with the shader's colouring code), display name, JS
     distance, GLSL distance expression (in local coords `q`), bounding radius. */
  const SHAPES = {
    glome: { id: 0, name: 'glome (hypersphere)', sd: (q, P) => hyp(q[0], q[1], q[2], q[3]) - P[0], gl: (P) => `length(q)-${f(P[0])}`, br: (P) => P[0] },
    tess: { id: 1, name: 'tesseract', sd: (q, P) => sdTess(q, P), gl: (P) => `sdTess(q,${v4(P)})`, br: (P) => hyp(P[0], P[1], P[2], P[3]) },
    c16: { id: 2, name: '16-cell', sd: (q, P) => sd16(q, P[0]), gl: (P) => `sd16(q,${f(P[0])})`, br: (P) => P[0] },
    c24: { id: 3, name: '24-cell', sd: (q, P) => sd24(q, P[0]), gl: (P) => `sd24(q,${f(P[0])})`, br: (P) => P[0] * Math.SQRT2 },
    c5: { id: 4, name: '5-cell', sd: (q, P) => sd5(q, P[0]), gl: (P) => `sd5(q,${f(P[0])})`, br: (P) => P[0] * 4 },
    duo: {
      id: 5, name: 'duocylinder', sd: (q, P) => box2(hyp(q[0], q[1]) - P[0], hyp(q[2], q[3]) - P[1]),
      gl: (P) => `sdDuo(q,${f(P[0])},${f(P[1])})`, br: (P) => hyp(P[0], P[1]),
    },
    sphn: {
      id: 6, name: 'spherinder', sd: (q, P) => box2(hyp(q[0], q[1], q[2]) - P[0], abs(q[3]) - P[1]),
      gl: (P) => `sdSphn(q,${f(P[0])},${f(P[1])})`, br: (P) => hyp(P[0], P[1]),
    },
    cubn: {
      id: 7, name: 'cubinder', sd: (q, P) => box3(hyp(q[0], q[1]) - P[0], abs(q[2]) - P[1], abs(q[3]) - P[1]),
      gl: (P) => `sdCubn(q,${f(P[0])},${f(P[1])})`, br: (P) => hyp(P[0], P[1], P[1]),
    },
    tiger: {
      id: 8, name: 'tiger', sd: (q, P) => hyp(hyp(q[0], q[1]) - P[0], hyp(q[2], q[3]) - P[1]) - P[2],
      gl: (P) => `sdTiger(q,${f(P[0])},${f(P[1])},${f(P[2])})`, br: (P) => hyp(P[0], P[1]) + P[2],
    },
    tsph: {
      id: 9, name: 'torisphere', sd: (q, P) => hyp(hyp(q[0], q[1], q[2]) - P[0], q[3]) - P[1],
      gl: (P) => `sdTsph(q,${f(P[0])},${f(P[1])})`, br: (P) => P[0] + P[1],
    },
    stor: {
      id: 10, name: 'spheritorus', sd: (q, P) => hyp(hyp(q[0], q[1]) - P[0], q[2], q[3]) - P[1],
      gl: (P) => `sdStor(q,${f(P[0])},${f(P[1])})`, br: (P) => P[0] + P[1],
    },
    ditor: {
      id: 11, name: 'ditorus', sd: (q, P) => hyp(hyp(hyp(q[0], q[1]) - P[0], q[2]) - P[1], q[3]) - P[2],
      gl: (P) => `sdDitor(q,${f(P[0])},${f(P[1])},${f(P[2])})`, br: (P) => P[0] + P[1] + P[2],
    },
    cone: {
      id: 12, name: 'spherical cone', sd: (q, P) => sdCone(q, P[0], P[1]),
      gl: (P) => `sdCone(q,${f(P[0])},${f(P[1])})`, br: (P) => max(P[0], P[1]),
    },
    box: { id: 13, name: 'platform', sd: (q, P) => sdTess(q, P), gl: (P) => `sdTess(q,${v4(P)})`, br: (P) => hyp(P[0], P[1], P[2], P[3]) },
    arc: {
      id: 14, name: 'curved road', sd: (q, P) => sdArc(q, P[0], P[1], P[2], P[3], P[4], P[5]),
      gl: (P) => `sdArc(q,${P.slice(0, 6).map(f).join(',')})`, br: (P) => hyp(P[0] + P[5], P[3], P[4]),
    },
    mobius: {
      id: 15, name: 'Möbius band', sd: (q, P) => sdMobius(q, P[0], P[1], P[2], P[3], P[4]),
      gl: (P) => `sdMobius(q,${P.slice(0, 5).map(f).join(',')})`, br: (P) => hyp(P[1] + P[0] + P[2], P[3], P[2], P[0] + P[2]),
    },
    klein: {
      id: 16, name: 'Klein bottle', sd: (q, P) => sdKlein(q, P[0], P[1], P[2], P[3]),
      gl: (P) => `sdKlein(q,${P.slice(0, 4).map(f).join(',')})`, br: (P) => P[0] + P[1] + P[2] + P[3],
    },
    // a tesseract with its edges rounded off (P[4] is the radius), so that sticky feet can walk from one cubic face round onto the next
    rtess: { id: 19, name: 'hypercube', sd: (q, P) => sdTess(q, [P[0] - P[4], P[1] - P[4], P[2] - P[4], P[3] - P[4]]) - P[4],
      gl: (P) => `sdTess(q,${v4([P[0] - P[4], P[1] - P[4], P[2] - P[4], P[3] - P[4]])})-${f(P[4])}`, br: (P) => hyp(P[0], P[1], P[2], P[3]) },
    // a key with a hand: a bar along its own x with a thumb at the front on its +y side. P[0] is its half height.
    key: { id: 20, name: 'key',
      sd: (q, P) => { const h = P[0]; return min(sdTess([q[0], q[1] + 0.45 * h, q[2], q[3]], [1.3 * h, 0.45 * h, 0.8 * h, h]), sdTess([q[0] - 0.85 * h, q[1] - 0.45 * h, q[2], q[3]], [0.45 * h, 0.45 * h, 0.8 * h, h])); },
      gl: (P) => { const h = P[0]; return `min(sdTess(q-${v4([0, -0.45 * h, 0, 0])},${v4([1.3 * h, 0.45 * h, 0.8 * h, h])}),sdTess(q-${v4([0.85 * h, 0.45 * h, 0, 0])},${v4([0.45 * h, 0.45 * h, 0.8 * h, h])}))`; },
      br: (P) => hyp(1.3 * P[0], 0.9 * P[0], 0.8 * P[0], P[0]) },
    /* The Riemann surface of the square root, z2^2 = z1 with z1 = x + iy and z2 = z + iw, as ground:
       over the ring r1 < |z1| < r2 a floor lies at each of the two roots, 2a wide along z and 2t
       thick. Going once round the middle carries you from one floor onto the other. P = [r1, r2, a, t]. */
    branch: { id: 21, name: 'branch',
      // P[4], P[5]: where x < P[5] every edge of the floor has a parapet P[4] high, so the back of one lap cannot be stepped off onto the other
      sd: (q, P) => { const r = Math.hypot(q[0], q[1]), h = Math.atan2(q[1], q[0]) * 0.5, s = Math.sqrt(r), cz = s * Math.cos(h), cw = s * Math.sin(h), L = P[4] || 0;
        const b2 = (x, y) => Math.hypot(max(x, 0), max(y, 0)) + min(max(x, y), 0);
        const one = (sg) => { const dz = abs(q[2] - sg * cz), dw = q[3] - sg * cw; let d = b2(dz - P[2], abs(dw) - P[3]);
          if (L) { const up = abs(dw - (P[3] + L / 2)) - L / 2;
            d = min(d, max(min(b2(abs(dz - (P[2] - 0.075)) - 0.075, up), max(b2(min(abs(r - (P[0] + 0.075)), abs(r - (P[1] - 0.075))) - 0.075, up), dz - P[2])), q[0] - P[5])); }
          return d; };
        return max(min(one(1), one(-1)), P[0] - r, r - P[1]) * 0.85; },
      gl: (P) => `sdBranch(q,${v4(P)},${f(P[4] || 0)},${f(P[5] || 0)})`, br: (P) => hyp(P[1], P[1], Math.sqrt(P[1]) + P[2], Math.sqrt(P[1]) + P[3] + (P[4] || 0)) },
    ring: {
      id: 17, name: 'ring', sd: (q, P) => sdRing(q, P[0], P[1], P[2], P[3]),
      gl: (P) => `sdRing(q,${P.slice(0, 4).map(f).join(',')})`, br: (P) => hyp(P[0] + P[1], P[2], P[3]),
    },
  };

  /** A level file may bring a shape of its own: addShape('name', { name, sd: (q, P) => distance,
      gl: (P) => 'GLSL expression in vec4 q', br: (P) => bounding radius, glsl: 'GLSL helper functions' }).
      sd and gl must describe the same solid. World.fmt.f / World.fmt.v4 write numbers and vectors as GLSL. */
  function addShape(key, def) {
    if (SHAPES[key] && SHAPES[key].id < 100) throw new Error(`shape "${key}" is built in`);
    SHAPES[key] = { id: 100 + Object.keys(SHAPES).filter((k) => SHAPES[k].id >= 100 && k !== key).length, name: def.name || key, sd: def.sd, gl: def.gl, br: def.br, glsl: def.glsl || '' };
  }
  /* A hoop: a ring of round wire, radius P[0], wire radius P[1], in the local x-y plane, drawn
     out P[2] either way along local z (so that it can be seen from a slice a little beside its
     own). The shape of the `hoop` blocks you carry; a fixed eye or hook can use it too. */
  addShape('hoop', {
    name: 'hoop',
    sd: (q, P) => box2(hyp(hyp(q[0], q[1]) - P[0], q[3]) - P[1], abs(q[2]) - P[2]),
    gl: (P) => `sdHoopRing(q,${v3(P)})`, br: (P) => hyp(P[0] + P[1], P[2]),
    glsl: 'float sdHoopRing(vec4 q, vec3 P){ vec2 d = vec2(length(vec2(length(q.xy) - P.x, q.w)) - P.y, abs(q.z) - P.z); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }',
  });

  // Palette (flat cartoon colours)
  const C = {
    coral: [0.95, 0.42, 0.35], teal: [0.18, 0.66, 0.66], mustard: [0.96, 0.74, 0.25],
    violet: [0.56, 0.42, 0.82], mint: [0.56, 0.86, 0.66], sky: [0.36, 0.60, 0.93],
    pink: [0.97, 0.56, 0.71], cream: [0.99, 0.94, 0.82], navy: [0.22, 0.23, 0.44],
    orange: [0.98, 0.57, 0.20], lime: [0.71, 0.85, 0.31], ink: [0.17, 0.13, 0.21],
    sand: [0.95, 0.77, 0.48], stone: [0.76, 0.72, 0.80], slate: [0.52, 0.54, 0.66],
    brick: [0.80, 0.40, 0.34], ice: [0.74, 0.90, 0.94], rose: [0.93, 0.70, 0.74],
    grass: [0.47, 0.74, 0.36], moss: [0.36, 0.62, 0.40], steel: [0.62, 0.68, 0.78],
    hull: [0.40, 0.44, 0.58], glow: [0.30, 0.92, 0.86], rock: [0.60, 0.52, 0.50],
  };
  const col = (c, d) => (Array.isArray(c) ? c : C[c]) || C[d];

  /* How a body is painted (shared with the shader):
     0 dune sand   1 stone   2 brick wall   3 moving platform (hazard rim)   4 meadow
     5 sticky road 6 planet  7 control sphere  8 machine  9 scenery (pattern by shape)
     10 space-station plating   11 rail (a ring you ride on its outer face)   12 star
     13 pressure plate   14 gate   15 block you can carry */
  const LOOKS = { sand: 0, stone: 1, wall: 2, mover: 3, meadow: 4, sticky: 5, planet: 6, console: 7, machine: 8, scenery: 9, metal: 10, rail: 11, sun: 12,
    plate: 13, gate: 14, block: 15, shard: 16 };

  // ------------------------------------------------------------------
  // Sky / setting. Levels climb: a meadow, then open sky, then space.
  // ------------------------------------------------------------------
  const KEYS = [
    // altitude, horizon,            zenith,             fog,                 stars
    [0.00, [0.99, 0.90, 0.72], [0.36, 0.70, 0.92], [0.94, 0.92, 0.80], 0],
    [0.30, [0.98, 0.87, 0.72], [0.32, 0.64, 0.93], [0.94, 0.90, 0.82], 0],
    [0.45, [0.88, 0.90, 0.97], [0.22, 0.46, 0.88], [0.86, 0.90, 0.96], 0],
    [0.64, [0.66, 0.70, 0.94], [0.10, 0.18, 0.52], [0.66, 0.70, 0.90], 0.25],
    [0.72, [0.34, 0.28, 0.58], [0.03, 0.04, 0.16], [0.30, 0.26, 0.50], 0.9],
    [1.00, [0.20, 0.12, 0.36], [0.01, 0.01, 0.06], [0.16, 0.12, 0.30], 1],
  ];
  function setting(alt, zone, override) {
    let i = 0;
    while (i < KEYS.length - 2 && alt > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1);
    const mix = (u, v) => u.map((x, k) => x + (v[k] - x) * t);
    return Object.assign({
      alt, zone,
      horizon: mix(a[1], b[1]), zenith: mix(a[2], b[2]), fog: mix(a[3], b[3]),
      stars: a[4] + (b[4] - a[4]) * t,
      fogDensity: zone === 2 ? 0.002 : 0.009,
      below: 10 + alt * 60,            // how far beneath the level the ground / cloud deck lies
    }, override || {});
  }

  // ------------------------------------------------------------------
  // Current level
  // ------------------------------------------------------------------
  let level = null, theme = setting(0, 0), bodies = [], dyn = [], dynC = new Float32Array(0), dynM = new Float32Array(0);
  let trail = [];
  let gdown = [0, 0, 0, -1];          // which way things fall, in a level whose gravity is { type: 'dir' }
  let portals = [], wells = [], consoles = [], gravMode = 'down', gravG = 12.5;
  let plates = [], gates = [], blocks = [];
  let goal = [0, 0, 0, 0], goalUp = UPW, start = null, bounds = null, killW = -10;

  /** A basis for 4-space that starts with the given orthonormal vectors. */
  function completeBasis(vs) {
    const out = vs.map((v) => v.slice());
    for (const k of [2, 1, 0, 3]) {           // prefer z, then y, x, w for the free directions
      if (out.length === 4) break;
      let c = [0, 0, 0, 0]; c[k] = 1;
      for (const o of out) c = V4.madd(c, o, -V4.dot(c, o));
      if (V4.len(c) > 1e-6) out.push(V4.norm(c));
    }
    return out;
  }
  const det4 = (m) => {            // determinant of a column-major 4x4
    const a = (r, c) => m[c * 4 + r];
    const d3 = (r0, r1, r2, c0, c1, c2) => a(r0, c0) * (a(r1, c1) * a(r2, c2) - a(r1, c2) * a(r2, c1))
      - a(r0, c1) * (a(r1, c0) * a(r2, c2) - a(r1, c2) * a(r2, c0)) + a(r0, c2) * (a(r1, c0) * a(r2, c1) - a(r1, c1) * a(r2, c0));
    return a(0, 0) * d3(1, 2, 3, 1, 2, 3) - a(0, 1) * d3(1, 2, 3, 0, 2, 3) + a(0, 2) * d3(1, 2, 3, 0, 1, 3) - a(0, 3) * d3(1, 2, 3, 0, 1, 2);
  };

  function makeBody(spec, zone) {
    const S = SHAPES[spec.shape];
    if (!S && spec.shape !== 'dune') throw new Error(`unknown shape "${spec.shape}"`);
    // orientation: either `frame`, the four world directions its local x, y, z, w point
    // along, or a list of plane rotations
    let R0 = spec.frame ? M4.fromCols(...spec.frame.map((v) => V4.norm(v.concat(0).slice(0, 4)))) : M4.ident();
    for (const [a, b, ang] of (spec.rot || [])) R0 = M4.mul(R0, M4.rot(a, b, ang));
    const identity = !(spec.rot && spec.rot.length) && !spec.frame;
    const P = (spec.P || []).concat([0, 0, 0, 0, 0, 0]).slice(0, Math.max(6, (spec.P || []).length));
    const moving = !!(spec.move || spec.spin || spec.bob || spec.mech || spec.gate || spec.carry || spec.ride || spec.drive || spec.flow);
    const lookName = spec.look || (spec.shard ? 'shard' : spec.plate ? 'plate' : spec.gate ? 'gate' : spec.carry ? 'block'
      : spec.move ? 'mover' : spec.mech ? 'machine' : spec.console ? 'console' : spec.gravity ? 'planet'
      : spec.sticky ? 'sticky' : spec.scenery ? 'scenery' : spec.shape === 'dune' ? 'sand' : ['meadow', 'stone', 'metal'][zone]);
    const c2 = Array.isArray(spec.col) && typeof spec.col[0] !== 'number' ? spec.col : [spec.col, spec.col];
    const defCol = { meadow: 'grass', stone: 'stone', metal: 'steel', wall: 'brick', mover: 'mint', sticky: 'teal', planet: 'moss', console: 'cream', machine: 'steel', scenery: 'coral', sand: 'sand', rail: 'steel', sun: 'mustard', plate: 'pink', gate: 'pink', block: 'mustard', shard: 'mustard' }[lookName];
    return {
      shape: spec.shape, S, P, name: spec.name || (S ? S.name : 'dunes'),
      c: spec.at.slice(0, 4), c0: spec.at.slice(0, 4), R0, R: R0.slice(), M: M4.transpose(R0),
      cPrev: spec.at.slice(0, 4), RPrev: R0.slice(),
      identity, moving, dyn: -1,
      h: P,                                   // half-sizes, for boxes
      br: (S ? S.br(P) : hyp(P[0], P[1], P[2], P[4] + 2)) + 0.03,
      look: LOOKS[lookName],
      // meadow is always green; the piece's own colour only shifts the shade of its turf
      colA: lookName === 'meadow' ? col(c2[0], defCol).map((v, k) => C.grass[k] * 0.72 + v * 0.28) : col(c2[0], defCol),
      colB: col(c2[1] !== undefined ? c2[1] : c2[0], defCol),
      sticky: !!spec.sticky, solid: spec.solid !== false,
      move: spec.move || null, spin: spec.spin || null, bob: spec.bob || 0, phase: 0,
      gravity: spec.gravity || null, console: spec.console || null, mech: spec.mech || null,
      scenery: !!spec.scenery,
      // the kit: a plate you weigh down, a gate that plates open, a block you can carry
      plate: spec.plate ? { id: spec.plate.id, r: spec.plate.r, hold: spec.plate.hold || 0, latch: !!spec.plate.latch, fit: spec.plate.fit || null,
        only: spec.plate.only || null, toggle: !!spec.plate.toggle, check: !!spec.plate.check, sensor: !!spec.plate.sensor, signal: false, wrong: false, on: false, was: false, level: 0, timer: 0 } : null,
      gate: spec.gate ? { when: [].concat(spec.gate.when), not: !!spec.gate.not, any: !!spec.gate.any, by: spec.gate.by.concat(0).slice(0, 4), time: spec.gate.time || 0.6, k: 0 } : null,
      carry: spec.carry ? { held: false, on: null, local: null, Rl: null, up: UPW.slice(), up0: spec.up ? V4.norm(spec.up.concat(0).slice(0, 4)) : null, fall: -1 } : null,
      hoop: spec.hoop ? { pts: hoopPts(P), rel: null } : null,   // a block that is a thin ring (see "Hoops" below)
      ride: spec.ride ? { name: spec.ride, on: null, M0: null, c0: null } : null,   // carried round by another body
      ghost: !!spec.ghost,                    // drawn, but not there to bump into
      drive: spec.drive || null,              // (b, ctx) => void: the level places it itself each step, by setting b.c and b.R
      flow: spec.flow || null,                // (q, b) => velocity of its surface at the local point q (a conveyor)
      data: spec.data || null,                // anything the level wants to keep with it
      shard: spec.shard ? { got: false } : null,
      sw: -1,
      dune: spec.shape === 'dune' ? spec.dune : null,
    };
  }

  /** Build the world from a level definition (see js/levels.js for the format).
      `index` and `count` place the level on the climb from meadow to space. */
  function load(def, index, count) {
    level = def;
    const alt = count > 1 ? index / (count - 1) : 0;
    const zone = def.zone !== undefined ? def.zone : (index < count / 3 ? 0 : index < 2 * count / 3 ? 1 : 2);
    const g = def.gravity || { type: 'down' };
    gravMode = g.type; gravG = g.g !== undefined ? g.g : 12.5;
    theme = setting(alt, zone, def.theme);
    theme.deep = gravMode !== 'down';        // out where there is no "down": no planet below, stars all round

    const specs = [];
    for (const d of (def.pieces || [])) {
      const amp = d.dunes || 0, top = d.top || 0;
      const bottom = d.bottom !== undefined ? d.bottom : top - (d.thick || (amp ? 1.0 : 0.3)) - amp;
      if (amp) {
        specs.push({ shape: 'dune', at: [d.c[0], d.c[1], d.c[2], top], look: d.look, col: d.col,
          P: [d.h[0], d.h[1], d.h[2], top, amp, 1 / Math.sqrt(1 + (DUNE_G * amp) * (DUNE_G * amp)), bottom],
          dune: { top, amp, bottom } });
      } else {
        specs.push({ shape: 'box', at: [d.c[0], d.c[1], d.c[2], (top + bottom) / 2], P: [d.h[0], d.h[1], d.h[2], (top - bottom) / 2],
          look: d.look, col: d.col, move: d.move ? { by: d.move.by.concat(0).slice(0, 4), period: d.move.period, phase: d.move.phase || 0 } : null,
          sticky: d.sticky, gate: d.gate, name: d.name, ride: d.ride });
      }
    }
    for (const d of (def.solids || [])) specs.push(Object.assign({ shape: d.t, scenery: true }, d));
    for (const d of (def.bodies || [])) specs.push(d);
    const addPlate = (d) => {
      // a plate is a low disc (a 3-ball of floor, a few centimetres high) lying on the ground at `at`
      const up = V4.norm((d.up || UPW).concat(0).slice(0, 4)), r = d.r || 0.6, fr = completeBasis([up]);
      specs.push({ shape: 'sphn', at: V4.madd(d.at.concat(0).slice(0, 4), up, 0.03), P: [r, 0.03], frame: d.up ? [fr[1], fr[2], fr[3], fr[0]] : undefined,
        col: d.col, name: d.name || (d.fit ? 'lock' : 'plate'), look: 'plate', sticky: d.sticky, ride: d.ride,
        plate: { id: d.id, r, hold: d.hold, latch: d.latch, only: d.only, toggle: d.toggle, check: d.check, sensor: d.sensor, fit: d.fit ? { F: V4.norm(d.fit.F.concat(0).slice(0, 4)), R: V4.norm(d.fit.R.concat(0).slice(0, 4)) } : null } });
    };
    for (const d of (def.plates || [])) addPlate(d);
    // a checkpoint is a small plate that stays lit; you come back to the last one you stood on
    (def.checks || []).forEach((d, i) => { const o = Array.isArray(d) ? { at: d } : d; addPlate(Object.assign({ id: '__check' + i, r: 0.45, latch: true, check: true, only: 'player', col: 'sky', name: 'checkpoint' }, o)); });
    // the shard: one to a level, off the main way, for whoever wants it
    if (def.shard) { const o = Array.isArray(def.shard) ? { at: def.shard } : def.shard;
      specs.push({ shape: 'c16', at: o.at.concat(0).slice(0, 4), P: [0.34], spin: [[0, 3, 1.1], [1, 2, 0.7]], col: ['mustard', 'cream'], name: 'shard', shard: true, ghost: true }); }
    for (const d of (def.blocks || [])) {
      const h = d.size || 0.35;
      if (d.hoop) { specs.push({ shape: 'hoop', at: d.at.concat(0).slice(0, 4), P: [d.R || 0.42, d.t || 0.04, d.depth !== undefined ? d.depth : 0.15], frame: d.frame, rot: d.rot, col: d.col, look: d.look, name: d.name || 'hoop', carry: true, up: d.up, hoop: true }); continue; }
      specs.push({ shape: d.key ? 'key' : 'tess', at: d.at.concat(0).slice(0, 4), P: [h, h, h, h], frame: d.frame, col: d.col, name: d.name || (d.key ? 'key' : 'block'), carry: true, up: d.up });
    }

    bodies = specs.map((s) => makeBody(s, zone));
    bodies.forEach((b, i) => { b.index = i; b.phase = i * 1.7; });
    for (const b of bodies) if (b.ride) {
      b.ride.on = bodies.find((x) => x !== b && x.name === b.ride.name);
      if (!b.ride.on) throw new Error(`level "${def.name}": "${b.name}" rides on "${b.ride.name}", which does not exist`);
    }
    const depth = (b) => (b.carry ? 100 : b.ride ? 1 + depth(b.ride.on) : 0);
    dyn = bodies.filter((b) => b.moving).map((b, k) => [b, k]).sort((x, y) => depth(x[0]) - depth(y[0]) || x[1] - y[1]).map((x) => x[0]);
    dyn.forEach((b, k) => { b.dyn = k; });
    dynC = new Float32Array(dyn.length * 4);
    dynM = new Float32Array(dyn.length * 16);
    // terrain = static, unrotated boxes and dunes: cheap, always evaluated. Everything else
    // gets a bit in the per-ray culling mask.
    let nObj = 0;
    for (const b of bodies) {
      b.terrain = !b.moving && b.identity && (b.shape === 'box' || b.shape === 'dune');
      b.obj = b.terrain ? -1 : nObj++;
    }
    if (nObj > 64) throw new Error(`level "${def.name}": at most 64 curved, tilted or moving bodies fit in the culling mask (has ${nObj})`);

    plates = bodies.filter((b) => b.plate);
    gates = bodies.filter((b) => b.gate);
    blocks = bodies.filter((b) => b.carry);
    plates.forEach((b, k) => { b.sw = k; });
    for (const b of gates) {
      b.gate.plates = b.gate.when.map((id) => {
        const pl = plates.find((x) => x.plate.id === id);
        if (!pl) throw new Error(`level "${def.name}": a gate waits for plate "${id}", which does not exist`);
        return pl;
      });
      b.sw = b.gate.plates[0].sw;
    }
    consoles = bodies.filter((b) => b.console);
    for (const b of consoles) b.marker = V4.norm((b.console.marker || [0, 0, 1, 0]).slice());
    for (const b of bodies) {
      if (!b.mech) continue;
      const ids = [].concat(b.mech.console || []);
      b.mech.panels = ids.map((id) => consoles.find((cb) => cb.console.id === id)).filter(Boolean);
      b.mech.panel = b.mech.panels[0] || null;
      b.mech.axle0 = V4.norm((b.mech.axle || [0, 0, 1, 0]).slice());
      mechFrame(b);
    }

    wells = (def.wells || []).map((w) => ({ at: w.at.slice(0, 4), g0: w.g0, r0: w.r0, soi: w.soi, core: w.core || 0 }));
    for (const b of bodies) if (b.gravity) wells.push({ at: b.c, g0: b.gravity.g0, r0: b.gravity.r0 || b.P[0], soi: b.gravity.soi, core: b.gravity.core || 0, body: b });

    /* Portals come in pairs. Each end is a 3-ball of radius r lying in the hyperplane
       through `at` with unit normal n (n points out of the face you walk into).
       Going through maps positions and velocities by a fixed rotation of 4-space:
       n -> -n' (in becomes out), one tangent flips to keep handedness, the rest carry over. */
    portals = [];
    for (const pr of (def.portals || [])) {
      const ends = [pr.a, pr.b].map((e) => ({ c: e.at.concat(0).slice(0, 4), n0: e.n.concat(0).slice(0, 4), up: (e.up || UPW).concat(0).slice(0, 4), r: pr.r || 1.0,
        panel: e.aim ? consoles.find((cb) => cb.console.id === e.aim) || null : null }));
      ends[0].other = portals.length + 1; ends[1].other = portals.length;
      ends[0].tint = 0; ends[1].tint = 1;
      portals.push(ends[0], ends[1]);
      aimPortals(ends[0], ends[1]);
    }

    resetMotion(0);

    // bounding ball of everything -> the region the renderer marches inside
    const lo = [1e9, 1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9, -1e9];
    const grow = (c, r) => { for (let k = 0; k < 4; k++) { lo[k] = min(lo[k], c[k] - r[k]); hi[k] = max(hi[k], c[k] + r[k]); } };
    for (const b of bodies) {
      const sweep = b.move ? b.move.by.map(abs) : b.gate ? b.gate.by.map(abs) : [0, 0, 0, 0];
      const r = (b.terrain && b.shape === 'box') ? b.P.slice(0, 4) : (b.shape === 'dune' ? [b.P[0], b.P[1], b.P[2], 2] : [b.br, b.br, b.br, b.br]);
      grow(b.c0, r.map((v, k) => v + sweep[k] + (k === 3 ? b.bob : 0)));
      if (b.ride) { const R = V4.dist(b.c0, b.ride.on.c0) + b.br; grow(b.ride.on.c0, [R, R, R, R]); }
    }
    for (const p of portals) grow(p.c, [p.r, p.r, p.r, p.r]);
    const centre = lo.map((v, k) => (v + hi[k]) / 2);
    bounds = { lo, hi, centre, radius: hyp(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], hi[3] - lo[3]) / 2 + 3.5 };
    killW = def.killW !== undefined ? def.killW : lo[3] - 6;

    // start and goal: given as points; they are dropped onto the surface along local "down"
    const settle = (pt, up) => {
      let p = pt.concat(0).slice(0, 4);
      if (pt.length < 4 && gravMode === 'down') p[3] = hi[3] + 1;
      const u = up || upAt(p);
      for (let i = 0; i < 400; i++) {
        const d = sd(p);
        if (d < 0.004) return p;
        p = V4.madd(p, u, -Math.min(d, 0.5));
        if (V4.dist(p, centre) > bounds.radius * 3) break;
      }
      throw new Error(`level "${def.name}": nothing under the point [${pt.join(', ')}]`);
    };
    const s = def.start || {};
    const sUp = s.up ? V4.norm(s.up.concat(0).slice(0, 4)) : null;
    const sPos = s.float ? (s.at || [0, 0, 0]).concat(0).slice(0, 4) : settle(s.at || [0, 0, 0], sUp);
    const U = sUp || upAt(sPos);
    const fr = completeBasis([U]);                  // U, then z, y, x (or whatever is left)
    let F = (s.F || [1, 0, 0, 0]).concat(0).slice(0, 4);
    F = V4.madd(F, U, -V4.dot(F, U));
    F = V4.len(F) > 1e-6 ? V4.norm(F) : fr[3];
    let Rv = (s.R || [0, 1, 0, 0]).concat(0).slice(0, 4);
    Rv = V4.madd(V4.madd(Rv, U, -V4.dot(Rv, U)), F, -V4.dot(Rv, F));
    const rest = completeBasis(V4.len(Rv) > 1e-6 ? [U, F, V4.norm(Rv)] : [U, F]);
    start = { pos: sPos, U, F, R: rest[2], A: rest[3], float: !!s.float, pitch: s.pitch !== undefined ? s.pitch : -0.3 };
    const gUp = def.goalUp ? V4.norm(def.goalUp.concat(0).slice(0, 4)) : null;
    goal = settle(def.goal, gUp);
    goalUp = gUp || upAt(goal);
  }

  // ------------------------------------------------------------------
  // Motion
  // ------------------------------------------------------------------
  /* A machine's starting frame. Local x and y span the plane it turns in, local z is its
     axle (the direction its control sphere's marker shows) and local w is whatever is left.
     In four dimensions a wheel has two directions it never visits, not one: the axle and
     that fourth one. By default the wheel lies flat (the fourth direction is world up);
     `mech.plane: [a, b]` names the plane it starts in instead. */
  function mechFrame(b) {
    const me = b.mech;
    if (me.link) {
      const f0 = V4.norm(me.plane[0].concat(0).slice(0, 4)), f1 = V4.norm(me.plane[1].concat(0).slice(0, 4)), basis = completeBasis([f0, f1]);
      me.frame = [f0, f1, basis[2], basis[3]];
      me.axle = basis[2];
      me.dirs = me.panels.map((c) => nearAxis(c.marker)); me.ti = 0; me.cur = -1; me.turning = false;
      return;
    }
    let zl = me.panel ? me.panel.marker.slice() : me.axle0.slice();
    if (me.plane) {
      const f0 = V4.norm(me.plane[0].concat(0).slice(0, 4));
      let f1 = me.plane[1].concat(0).slice(0, 4);
      f1 = V4.norm(V4.madd(f1, f0, -V4.dot(f1, f0)));
      zl = V4.madd(V4.madd(zl, f0, -V4.dot(zl, f0)), f1, -V4.dot(zl, f1));
      if (V4.len(zl) < 1e-6) throw new Error(`"${b.name}": the axle has to point out of the plane the machine turns in`);
      zl = V4.norm(zl);
      const basis = completeBasis([f0, f1, zl]);
      me.frame = [f0, f1, zl, basis[3]];
    } else {
      const wl = V4.norm(V4.madd(UPW, zl, -V4.dot(UPW, zl)));
      const basis = completeBasis([zl, wl]);
      me.frame = [basis[2], basis[3], zl, wl];
    }
    me.axle = zl;
  }

  function place(tl, t, dt, count) {
    dyn.forEach((b, k) => {
      if (count) { b.cPrev = b.c.slice(); b.RPrev = b.R; }
      if (b.ride) { b.c = b.c0.slice(); if (!b.mech && !b.spin) b.R = b.R0; }     // its own pose first; where it has been carried to comes after
      if (b.move) {
        const m = b.move, a = 2 * Math.PI / m.period * tl + (m.phase || 0), s = Math.sin(a);
        b.c = b.c0.map((v, i) => v + m.by[i] * s);
      }
      if (b.bob) b.c = [b.c0[0], b.c0[1], b.c0[2], b.c0[3] + b.bob * Math.sin(t * 0.8 + b.phase)];
      if (b.spin) {
        let R = b.R0;
        for (const [i, j, rate] of b.spin) R = M4.mul(R, M4.rot(i, j, rate * t));
        b.R = R; b.M = M4.transpose(R);
      }
      if (b.mech) {
        const me = b.mech;
        if (me.link) {
          // one quarter turn at a time, in the order the markers made them
          while (me.cur < 0 && me.ti < trail.length) {
            const ev = trail[me.ti++], k = me.panels.indexOf(ev.c);
            if (k >= 0) { me.cur = k; me.target = ev.to; }
          }
          if (me.cur >= 0) {
            const from = me.dirs[me.cur], next = count ? V4.toward(from, me.target, (me.slew || 0.9) * dt) : me.target, T = V4.turnTo(from, next);
            me.frame = me.frame.map((v) => V4.norm(T(v)));
            me.dirs[me.cur] = next;
            if (V4.dot(next, me.target) > 0.9999995) { me.dirs[me.cur] = me.target.slice(); me.cur = -1; }
          }
          me.turning = me.cur >= 0 || me.ti < trail.length;
        } else {
        // the axle swings toward wherever the control sphere's marker points...
        const want = me.panel ? me.panel.marker : me.axle;
        const next = count ? V4.toward(me.axle, want, (me.slew || 0.9) * dt) : want.slice();
        const T = V4.turnTo(me.axle, next);
        me.frame = me.frame.map((v) => V4.norm(T(v)));
        me.axle = me.frame[2];
        }
        // ...while the ring keeps turning in its own plane
        if (count) V4.rotPair(me.frame[0], me.frame[1], (me.spin || 0) * dt);
        b.R = M4.fromCols(me.frame[0], me.frame[1], me.frame[2], me.frame[3]);
        b.M = M4.transpose(b.R);
      }
      if (b.gate) {
        // a gate slides aside while every plate it waits for is down
        const G = b.gate, want = ((G.any ? G.plates.some((pl) => pl.plate.on) : G.plates.every((pl) => pl.plate.on)) !== G.not) ? 1 : 0;
        G.k = count ? clamp(G.k + Math.sign(want - G.k) * dt / G.time, 0, 1) : want;
        const e = G.k * G.k * (3 - 2 * G.k);
        b.c = b.c0.map((v, i) => v + G.by[i] * e);
      }
      if (b.drive) { b.drive(b, { t: tl, dt, World: api }); b.M = M4.transpose(b.R); }
      if (b.ride) {
        // carried round by what it rides on: wherever that has gone since the level began, this has gone too
        const on = b.ride.on;
        if (!b.ride.M0) { b.ride.M0 = on.M.slice(); b.ride.c0 = on.c.slice(); }
        b.c = V4.add(on.c, M4.apply(on.R, M4.apply(b.ride.M0, V4.sub(b.c, b.ride.c0))));
        b.R = M4.mul(on.R, M4.mul(b.ride.M0, b.R)); b.M = M4.transpose(b.R);
      }
      if (b.shard && b.shard.got) b.c = [1e4, 1e4, 1e4, 1e4];
      if (b.carry && !b.carry.held && b.carry.on && b.carry.on.dyn >= 0) {
        // a block put down on something that moves goes with it (the carrier comes first in the list)
        const on = b.carry.on;
        b.c = V4.add(on.c, M4.apply(on.R, b.carry.local));
        b.R = M4.mul(on.R, b.carry.Rl); b.M = M4.transpose(b.R);
      }
      if (!count) { b.cPrev = b.c.slice(); b.RPrev = b.R; }
      b.vel = dt ? V4.scale(V4.sub(b.c, b.cPrev), 1 / dt) : [0, 0, 0, 0];     // how fast its centre is moving
      dynC.set(b.c, k * 4);
      dynM.set(b.M, k * 16);
    });
  }

  // ------------------------------------------------------------------
  // The kit: plates, gates, blocks
  // ------------------------------------------------------------------
  /** Everything back as the level starts: plates up, gates shut, blocks where they began. */
  function resetKit() {
    for (const b of plates) Object.assign(b.plate, { on: false, was: false, signal: false, wrong: false, level: 0, timer: 0 });
    for (const b of blocks) { b.c = b.c0.slice(); b.R = b.R0.slice(); b.M = M4.transpose(b.R0); b.solid = true; b.carry.held = false; b.carry.fall = -1; }
    for (const b of blocks) rest(b, b.carry.up0);
    for (const b of blocks) if (b.hoop) { b.hoop.rel = null; b.carry.fall = 0; }     // a hoop settles onto whatever it hangs on
    for (const b of bodies) if (b.shard) b.shard.got = false;
  }
  /** Note what a block is resting on, so that it rides along if that moves. */
  function rest(b, upGiven) {
    if (b.hoop) return restHoop(b, upGiven || upAt(b.c));
    const up = upGiven || upAt(b.c), foot = V4.madd(b.c, up, -(b.P[0] + 0.06));
    b.solid = false;
    const d = sd(foot), on = d < 0.12 ? lastBody : null;
    b.solid = true;
    b.carry.up = up;
    b.carry.on = on;
    if (on) { b.carry.local = M4.apply(on.M, V4.sub(b.c, on.c)); b.carry.Rl = M4.mul(on.M, b.R); }
  }
  /** Plates go down under your feet or under a block, and come up again when the weight leaves. */
  function stepKit(dt, feet, grounded) {
    for (const b of plates) {
      const P = b.plate, up = [b.R[12], b.R[13], b.R[14], b.R[15]], top = V4.madd(b.c, up, 0.03);
      // a lock (a plate with `fit`) takes only a key lying the way round it asks for: nose along F, thumb along R
      // (only from its own side: not through a thin deck by whoever stands on the other face of it)
      let down = !P.fit && P.only !== 'block' && grounded && V4.dist(feet, top) < P.r + 0.12 && V4.dot(V4.sub(feet, top), up) > -0.2, wrong = false;
      if (P.sensor) down = !!P.signal;       // a sensor is switched by the level's own tick()
      else if (P.only !== 'player') for (const k of blocks) if (!k.carry.held && k.carry.fall < 0 && V4.dist(V4.madd(k.c, k.carry.up, -k.P[0]), top) < P.r + 0.2 && V4.dot(V4.sub(k.c, top), up) > 0) {
        if (!P.fit || (k.shape === 'key' && V4.dot(k.R.slice(0, 4), P.fit.F) > 0.9 && V4.dot(k.R.slice(4, 8), P.fit.R) > 0.9)) down = true; else wrong = true;
      }
      if (P.toggle) { if (down && !P.was) P.on = !P.on; }          // a switch: each new press turns it over
      else if (down) { P.on = true; P.timer = P.hold; }
      else if (!P.latch) { if (P.timer > 0) P.timer -= dt; else P.on = false; }
      P.was = down;
      P.wrong = wrong && !P.on;
      P.level += ((P.on ? 1 : 0) - P.level) * min(1, dt * 12);
    }
    // a hoop whose wire no longer touches anything (what it hung on has gone) drops
    for (const b of blocks) if (b.hoop && !b.carry.held && b.carry.fall < 0 && hoopGap(b, b.c, b.R) > 0.03) { b.carry.fall = 0; b.carry.on = null; }
    // where "down" can change, a block that is not being carried falls to whatever is now below it
    for (const b of blocks) {
      if (b.carry.fall < 0 || b.carry.held) continue;
      b.carry.fall += gravG * dt;
      let left = b.carry.fall * dt, landed = false;
      b.solid = false;
      while (left > 0) {
        const d = b.hoop ? hoopGap(b, b.c, b.R) : sd(V4.madd(b.c, gdown, b.P[0])), stepLen = min(left, max(d - 0.005, 0), 0.2);
        if (d < 0.012) { landed = true; break; }
        b.cPrev = b.c; b.c = V4.madd(b.c, gdown, stepLen); left -= max(stepLen, 0.004);
      }
      b.solid = true;
      dynC.set(b.c, b.dyn * 4);
      if (landed) { b.carry.fall = -1; rest(b, V4.scale(gdown, -1)); }
      else if (V4.dist(b.c, bounds.centre) > bounds.radius + 20) dropHome(b);   // fell out of the world: back where the level put it
    }
  }
  /** The block within reach of the point p, if any. */
  function blockNear(p, reach = 1.25) {
    let best = null, bd = reach;
    for (const b of blocks) { const d = V4.dist(p, b.c); if (!b.carry.held && d < bd) { bd = d; best = b; } }
    return best;
  }
  /** True if nothing solid (besides `ignore`) lies on the straight way from a to b. */
  function clearPath(a, b, ignore) {
    const was = ignore ? ignore.solid : false;
    if (ignore) ignore.solid = false;
    const v = V4.sub(b, a), L = V4.len(v);
    let ok = true;
    for (let t = 0; t < L;) { const d = sd(V4.madd(a, v, t / L)); if (d < 0.02) { ok = false; break; } t += max(d, 0.02); }
    if (ignore) ignore.solid = was;
    return ok;
  }
  /** Carry a block: it stops being solid and goes wherever `hold` puts it. */
  function pickUp(b) { b.carry.held = true; b.carry.on = null; b.solid = false; }
  function hold(b, c, R) {
    b.cPrev = b.c; b.RPrev = b.R;
    b.c = c.slice(); b.R = R; b.M = M4.transpose(R);
    dynC.set(b.c, b.dyn * 4); dynM.set(b.M, b.dyn * 16);
  }
  /** A carried block goes back to where the level put it. */
  function dropHome(b) {
    b.carry.held = false; b.solid = true;
    hold(b, b.c0, b.R0.slice());
    b.cPrev = b.c.slice(); b.RPrev = b.R;
    rest(b, b.carry.up0);
    if (b.hoop) { b.hoop.rel = null; b.carry.fall = 0; }
    else if (!b.carry.on && gravMode !== 'wells') {
      // its home was on something that has moved away (a ferry): it drops to whatever is under it, if anything is
      b.solid = false;
      let t = 0;
      for (let i = 0; i < 64 && t < 30; i++) { const d = sd(V4.madd(b.c, gdown, b.P[0] + t)); if (d < 0.02) break; t += max(d, 0.02); }
      b.solid = true;
      if (t < 30) b.carry.fall = 0;
    }
  }
  /** Set a carried block down with its middle at c. False if there is no room or no floor there. */
  function putDown(b, c, up) {
    if (b.hoop) return letGoHoop(b);
    const h = b.P[0];
    if (sd(c) < h * 0.9) return false;                       // something is in the way
    let p = c.slice(), t = 0;
    for (let i = 0; i < 60 && t < 1.6; i++) { const d = sd(V4.madd(p, up, -h)); if (d < 0.01) break; p = V4.madd(p, up, -min(d, 0.2)); t += min(d, 0.2); }
    if (sd(V4.madd(p, up, -h)) > 0.02) return false;         // nothing under it
    b.carry.held = false; b.solid = true;
    hold(b, p, b.R);
    b.cPrev = b.c.slice(); b.RPrev = b.R;
    rest(b, up);
    return true;
  }

  // ------------------------------------------------------------------
  // Hoops: a block that is a thin ring (blocks: [{ hoop: true, R, t }], shape 'stor').
  // Carried, it keeps the pose it had relative to you when you took it, and it stays
  // solid: its wire is sampled, and no move or turn of yours may put the wire into
  // anything (hoopGuard). So a hoop threaded on a fixed ring cannot be pulled off it
  // inside the slice. Let go (E), it drops straight down until its wire rests on
  // something: a floor, or a ring it is threaded on.
  // ------------------------------------------------------------------
  const HOOP_N = 40;
  /* Only the wire's own circle is sampled, not the depth P[2] it is drawn with: that depth is there
     so that a hoop can be seen from a slice a little beside it. Carried, the depth lies along your
     hidden direction, so what you see of the hoop in your slice is exactly what can bump into things. */
  function hoopPts(P) {
    const out = [];
    for (let i = 0; i < HOOP_N; i++) { const a = 2 * Math.PI * i / HOOP_N; out.push([P[0] * Math.cos(a), P[0] * Math.sin(a), 0, 0]); }
    return out;
  }
  /** The hoop's wire (its centre line) as world points, for the pose (c, R). */
  function hoopWire(b, c = b.c, R = b.R) { return b.hoop.pts.map((q) => V4.add(c, M4.apply(R, q))); }
  /** How far the wire of hoop b, posed at (c, R), is from touching anything; below 0 it is
      inside something. The hoop itself does not count. hoopGap.body / .pt: where it is nearest. */
  function hoopGap(b, c, R) {
    const was = b.solid;
    b.solid = false;
    let g = 1e9, body = null, pt = null;
    for (const q of b.hoop.pts) {
      const x = V4.add(c, M4.apply(R, q)), d = sd(x) - b.P[1];
      if (d < g) { g = d; body = lastBody; pt = x; }
    }
    b.solid = was; hoopGap.body = body; hoopGap.pt = pt;
    return g;
  }
  /** A hoop rests on whatever its wire touches (and rides along if that moves). */
  function restHoop(b, up) {
    const g = hoopGap(b, b.c, b.R), on = g < 0.05 ? hoopGap.body : null;
    b.carry.up = up; b.carry.on = on;
    if (on) { b.carry.local = M4.apply(on.M, V4.sub(b.c, on.c)); b.carry.Rl = M4.mul(on.M, b.R); }
  }
  /** Let go of a hoop where it is: it drops until it rests on something. */
  function letGoHoop(b) {
    b.carry.held = false; b.solid = true; b.hoop.rel = null;
    b.carry.fall = 0; b.carry.on = null;
    b.cPrev = b.c.slice(); b.RPrev = b.R;
    return true;
  }
  /** Hold a carried hoop where it was relative to you when you took it. p is the player
      (pos, and the frame F R A U). As you take it, it comes up (or down) to the height you
      carry a hoop at, 1.32 m, as far as it can go without its wire touching anything. */
  function holdHoop(b, p) {
    const M = M4.fromCols(p.F, p.R, p.A, p.U), Mt = M4.transpose(M);
    if (!b.hoop.rel) {
      // (and it is drawn into your slice: whatever it lay off it along your hidden direction is taken up, as far as it can go)
      let c = b.c;
      for (const [dir, want] of [[p.U, 1.32], [p.A, 0]]) {
        const need = want - V4.dot(V4.sub(c, p.pos), dir), n = Math.ceil(Math.abs(need) / 0.03), c0 = c;
        for (let i = 1; i <= n; i++) { const t = V4.madd(c0, dir, need * i / n); if (hoopGap(b, t, b.R) < 0.005) break; c = t; }
      }
      b.hoop.rel = { c: M4.apply(Mt, V4.sub(c, p.pos)), R: M4.mul(Mt, b.R) };
    }
    hold(b, V4.add(p.pos, M4.apply(M, b.hoop.rel.c)), M4.mul(M, b.hoop.rel.R));
  }
  /** Where the player stands and faces before a step (for hoopGuard). */
  function hoopSnap(p) { return { pos: p.pos.slice(), fr: [p.F.slice(), p.R.slice(), p.A.slice(), p.U.slice()] }; }
  /** After the player's step: if the hoop carried would have gone into anything, take back
      what did it. The step is replayed in pieces short enough that the wire never skips
      across a thin ring (3 cm of wire travel): first the turn, standing where you were,
      which stops where the wire would touch; then the move, which slides along whatever the
      wire meets, or stops. Speed into what it met is lost. A piece that does not make an
      overlap worse is always allowed, so nothing can freeze you; and E always lets go. */
  function hoopGuard(b, p, was) {
    const rel = b.hoop.rel;
    if (!rel || V4.dist(was.pos, p.pos) > 2) return;          // (through a portal everything goes together)
    const TOL = -0.003, STEP = 0.03;
    const gapAt = (pos, fr) => { const M = M4.fromCols(fr[0], fr[1], fr[2], fr[3]); return hoopGap(b, V4.add(pos, M4.apply(M, rel.c)), M4.mul(M, rel.R)); };
    const ortho = (fr) => {
      const U = V4.norm(fr[3]), F = V4.norm(V4.madd(fr[0], U, -V4.dot(fr[0], U)));
      let R = V4.madd(fr[1], U, -V4.dot(fr[1], U)); R = V4.norm(V4.madd(R, F, -V4.dot(R, F)));
      let A = V4.madd(fr[2], U, -V4.dot(fr[2], U)); A = V4.madd(A, F, -V4.dot(A, F)); A = V4.norm(V4.madd(A, R, -V4.dot(A, R)));
      return [F, R, A, U];
    };
    const f0 = was.fr, f1 = [p.F, p.R, p.A, p.U];
    let fr = f0, g = gapAt(was.pos, f0);
    const turn = Math.max(...f0.map((v, k) => V4.dist(v, f1[k])));
    if (turn > 1e-9) {
      const n = Math.min(60, Math.ceil(turn * (V4.len(rel.c) + b.P[0]) / STEP));
      for (let i = 1; i <= n; i++) {
        const s = i / n, f = i === n ? f1 : ortho(f0.map((v, k) => V4.add(V4.scale(v, 1 - s), V4.scale(f1[k], s))));
        const gi = gapAt(was.pos, f);
        if (gi < TOL && gi < g) break;
        fr = f; g = gi;
      }
      if (fr !== f1) { p.F = fr[0].slice(); p.R = fr[1].slice(); p.A = fr[2].slice(); p.U = fr[3].slice(); }
    }
    const want = p.pos, d = V4.sub(want, was.pos), L = V4.len(d), sinking = V4.dot(p.vel, p.U) < -0.3;
    if (L < 1e-9) return false;
    const n = Math.min(80, Math.ceil(L / STEP)), step = V4.scale(d, 1 / n);
    let pos = was.pos.slice();
    for (let i = 0; i < n; i++) {
      let q = V4.add(pos, step), gi = gapAt(q, fr);
      for (let it = 0; it < 4 && gi < TOL && gi < g; it++) {       // slide: back out along the surface the wire met
        // (the normal by central differences along the axes: thin wires are too curved for the 5-point stencil,
        // which would leak a little sideways push into directions the surface does not even vary in)
        const x = hoopGap.pt, e = 0.002, nrm = V4.norm([0, 1, 2, 3].map((k) => { const a = x.slice(), c = x.slice(); a[k] += e; c[k] -= e; return sd(a) - sd(c); }));
        q = V4.madd(q, nrm, 0.001 - gi);
        gi = gapAt(q, fr);
      }
      if (gi < TOL && gi < g) break;                                // cannot slide: stop here
      pos = q; g = gi;
    }
    p.pos = pos;
    const back = V4.sub(pos, want), bl = V4.len(back);
    if (bl > 1e-6) { const nb = V4.scale(back, 1 / bl), vn = V4.dot(p.vel, nb); if (vn < 0) p.vel = V4.madd(p.vel, nb, -vn); }
    // true: the hoop has taken your weight (it stopped you coming down). You cannot hang by it: it slips from your hands.
    return sinking && V4.dot(back, p.U) > 0.002;
  }
  /** Put everything where it is at level time tl, without counting it as motion. */
  function resetMotion(tl) {
    trail = [];
    gdown = V4.norm(((level.gravity && level.gravity.down) || [0, 0, 0, -1]).slice());
    for (const c of consoles) c.last = nearAxis(c.marker || c.console.marker || [0, 0, 1, 0]);
    for (const b of dyn) if (b.mech) mechFrame(b);
    resetKit();
    if (level.reset) level.reset({ World: api });
    place(tl, tl, 0, false);
  }
  /** Advance to global time t / level time tl; dt is the step that got us here. */
  function update(t, tl, dt) {
    trailConsoles();
    if (level.tick) level.tick({ t: tl === undefined ? t : tl, dt: dt || 0, World: api });
    place(tl === undefined ? t : tl, t, dt || 0, !!dt);
    for (let i = 0; i < portals.length; i += 2) if (portals[i].panel || portals[i + 1].panel) aimPortals(portals[i], portals[i + 1]);
  }

  /** Velocity of the point p of a body, from how the body moved during the last step. */
  function velAt(b, p, dt) {
    if (!b || b.dyn < 0 || !dt) return [0, 0, 0, 0];
    const q = M4.apply(b.M, V4.sub(p, b.c));
    const was = V4.add(b.cPrev, M4.apply(b.RPrev, q)), v = V4.scale(V4.sub(p, was), 1 / dt);
    return b.flow ? V4.add(v, M4.apply(b.R, b.flow(q, b))) : v;
  }

  // ------------------------------------------------------------------
  // Distance queries
  // ------------------------------------------------------------------
  function sdBody(b, p) {
    if (b.shape === 'dune') {
      const P = b.P, box = box3(abs(p[0] - b.c[0]) - P[0], abs(p[1] - b.c[1]) - P[1], abs(p[2] - b.c[2]) - P[2]);
      return max(box, (p[3] - (P[3] + P[4] * duneU(p[0], p[1], p[2]))) * P[5], P[6] - p[3]);
    }
    const rel = [p[0] - b.c[0], p[1] - b.c[1], p[2] - b.c[2], p[3] - b.c[3]];
    return b.S.sd(b.identity && !b.moving ? rel : M4.apply(b.M, rel), b.P);
  }
  let lastBody = null;
  /** Distance to the nearest solid surface; World.lastBody is the body it belongs to. */
  function sd(p) {
    let d = 1e9; lastBody = null;
    for (const b of bodies) {
      if (!b.solid || b.ghost) continue;
      if (hyp(p[0] - b.c[0], p[1] - b.c[1], p[2] - b.c[2], p[3] - b.c[3]) - b.br > d) continue;
      const dd = sdBody(b, p);
      if (dd < d) { d = dd; lastBody = b; }
    }
    return d;
  }
  const SIMPLEX = [
    [0.559017, 0.559017, 0.559017, -0.25], [0.559017, -0.559017, -0.559017, -0.25],
    [-0.559017, 0.559017, -0.559017, -0.25], [-0.559017, -0.559017, 0.559017, -0.25],
    [0, 0, 0, 1],
  ];
  /** Unit 4D gradient of a distance function, sampled on a 5-cell stencil. */
  function grad(fn, p, e = 0.01) {
    const n = [0, 0, 0, 0];
    for (const v of SIMPLEX) {
      const d = fn([p[0] + v[0] * e, p[1] + v[1] * e, p[2] + v[2] * e, p[3] + v[3] * e]);
      n[0] += v[0] * d; n[1] += v[1] * d; n[2] += v[2] * d; n[3] += v[3] * d;
    }
    return V4.norm(n);
  }
  const normal = (p) => grad(sd, p);
  const normalOf = (b, p) => grad((x) => sdBody(b, x), p);

  /** The body whose surface is at p (within tol), or null. Used to name things. */
  function bodyAt(p, tol = 0.06) { const d = sd(p); return d < tol ? lastBody : null; }

  // ------------------------------------------------------------------
  // Gravity
  // ------------------------------------------------------------------
  /** Gravitational acceleration at p. With `ground` true, only the pull of things you can
      stand on: a bare well tugs at you but does not tell your feet which way is down. */
  function gravity(p, ground) {
    if (gravMode === 'down') return [0, 0, 0, -gravG];
    if (gravMode === 'dir') return V4.scale(gdown, gravG);
    const g = [0, 0, 0, 0];
    for (const w of wells) {
      if (ground && !w.body) continue;
      const r = V4.sub(w.at, p), d = V4.len(r);
      if (d > w.soi || d < 1e-6) continue;
      const fade = 1 - clamp((d / w.soi - 0.75) / 0.25, 0, 1);      // eases to zero at the edge of its reach
      const a = w.g0 * (w.r0 * w.r0) / (max(d, w.r0) * max(d, w.r0)) * fade * fade * (3 - 2 * fade);
      for (let k = 0; k < 4; k++) g[k] += r[k] / d * a;
    }
    return g;
  }
  /** True inside the crushing core of a gravity well. */
  function inCore(p) {
    for (const w of wells) if (w.core > 0 && V4.dist(p, w.at) < w.core) return true;
    return false;
  }
  /** The signed axis direction nearest to v. */
  function nearAxis(v) {
    let k = 0;
    for (let i = 1; i < 4; i++) if (Math.abs(v[i]) > Math.abs(v[k])) k = i;
    const a = [0, 0, 0, 0]; a[k] = v[k] < 0 ? -1 : 1;
    return a;
  }
  /* A control sphere with `snap` only ever rests on an axis, and keeps a list of the axes its
     marker has visited. Machines with `mech.link` work through that list a quarter turn at a
     time, each turning as the marker did, so several can share one sphere and every one of
     them always ends up in a plane of two axes. */
  function trailConsoles() {
    for (const c of consoles) {
      if (!c.console.snap) continue;
      if (V4.dot(c.marker, nearAxis(c.marker)) < 0.93) continue;
      const a = nearAxis(c.marker), last = c.last, d = V4.dot(a, last);
      if (d > 0.5) continue;
      if (d < -0.5) { const k = last.findIndex((v) => v === 0), mid = [0, 0, 0, 0]; mid[k] = 1; trail.push({ c, to: mid }); }
      trail.push({ c, to: a });
      c.last = a;
      if (c.console.gravity && gravMode === 'dir') {                   // this sphere says which way is down
        gdown = a.slice();
        for (const b of blocks) if (!b.carry.held) { b.carry.fall = 0; b.carry.on = null; }
      }
    }
  }
  /** Which way is up at p: against gravity, or +w where there is none to speak of. */
  function upAt(p) {
    const g = gravity(p), l = V4.len(g);
    return l > 0.3 ? V4.scale(g, -1 / l) : UPW.slice();
  }

  // ------------------------------------------------------------------
  // Portals
  // ------------------------------------------------------------------
  /* Portals come in pairs. Each end is a 3-ball of radius r lying in the hyperplane through
     its centre with unit normal n (n points out of the face you walk into). Going through
     maps positions and velocities by a fixed rotation of 4-space: n -> -n' (in becomes
     out), one tangent flips to keep handedness, the rest carry over.
     An end with `aim` faces wherever that control sphere's marker points. */
  function aimPortals(ea, eb) {
    for (const e of [ea, eb]) {
      const n = V4.norm(e.panel ? e.panel.marker.slice() : e.n0);
      let up = V4.madd(e.up, n, -V4.dot(e.up, n));
      if (V4.len(up) < 1e-6) { up = [1, 0, 0, 0]; up = V4.madd(up, n, -V4.dot(up, n)); }
      const b = completeBasis([n, V4.norm(up)]);          // n, t3(up), t2, t1
      const cols = [b[0], b[3], b[2], b[1]];                // n, t1, t2, t3
      if (det4(M4.fromCols(...cols)) < 0) cols[1] = V4.scale(cols[1], -1);
      e.n = n; e.B = M4.fromCols(...cols);
    }
    const S = [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    ea.map = M4.mul(M4.mul(eb.B, S), M4.transpose(ea.B));
    eb.map = M4.mul(M4.mul(ea.B, S), M4.transpose(eb.B));
  }
  /** If the move from a to b passes through the front of a portal, the end it entered. */
  function portalCrossed(a, b) {
    for (const e of portals) {
      const s0 = V4.dot(V4.sub(a, e.c), e.n), s1 = V4.dot(V4.sub(b, e.c), e.n);
      if (!(s0 > 0 && s1 <= 0)) continue;
      const t = s0 / (s0 - s1), x = V4.madd(a, V4.sub(b, a), t), rel = V4.sub(x, e.c);
      if (V4.len(rel) < e.r) return e;
    }
    return null;
  }
  /** True inside the "throat" of a portal, where the wall it hangs on does not block you. */
  function inThroat(p) {
    for (const e of portals) {
      const rel = V4.sub(p, e.c), s = V4.dot(rel, e.n);
      if (s > 0.12 || s < -2.0) continue;
      if (V4.len(V4.madd(rel, e.n, -s)) < e.r - 0.08) return true;
    }
    return false;
  }
  const portalPoint = (e, p) => V4.add(portals[e.other].c, M4.apply(e.map, V4.sub(p, e.c)));
  const portalVec = (e, v) => M4.apply(e.map, v);

  const api = {
    DUNE, DUNE_G, SHAPES, LOOKS, duneU, load, update, resetMotion, velAt, addShape, fmt: { f, v4 }, C,
    plate: (id) => { const b = plates.find((x) => x.plate.id === id); return b ? b.plate : null; },
    body: (name) => bodies.find((b) => b.name === name) || null,
    console: (id) => consoles.find((b) => b.console.id === id) || null,
    sd, sdBody, grad, normal, normalOf, bodyAt, gravity, upAt, inCore,
    stepKit, blockNear, clearPath, pickUp, hold, putDown, dropHome,
    hoopGap, hoopWire, holdHoop, hoopSnap, hoopGuard,
    get plates() { return plates; }, get shards() { return bodies.filter((b) => b.shard); }, get gates() { return gates; }, get blocks() { return blocks; },
    portalCrossed, inThroat, portalPoint, portalVec,
    get lastBody() { return lastBody; },
    get level() { return level; }, get theme() { return theme; }, get bodies() { return bodies; },
    get dyn() { return dyn; }, get dynC() { return dynC; }, get dynM() { return dynM; },
    get movers() { return bodies.filter((b) => b.move); },
    get portals() { return portals; }, get wells() { return wells; }, get consoles() { return consoles; }, get gdown() { return gdown; }, nearAxis,
    get gravMode() { return gravMode; },
    get goal() { return goal; }, get goalUp() { return goalUp; }, get start() { return start; },
    get bounds() { return bounds; }, get killW() { return killW; },
  };
  return api;
})();
