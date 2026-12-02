'use strict';
/* The shapes bodies are made of: one table that physics (world.js) and the picture (shaders.js)
   both read, so there is one place to add a shape.

   Every shape has a numeric id (the shader's own copy of the distance, and its colouring, are
   chosen by it), a display name, its signed distance in JS (`sd`, in the shape's own coordinates),
   a bounding radius (`br`) and its half-size along its own axes (`ext`). The GLSL twin of each
   built-in `sd` is in shaders.js (sdTess, sd16, ...; see shapeDist there), and the two must agree.

   A level file may bring a shape of its own with Shapes.add (World.addShape): it gives the GLSL
   itself, as an expression and helper functions, and the level gets a program with them in. */

const Shapes = (function () {
  const abs = Math.abs, max = Math.max, min = Math.min, hyp = Math.hypot;
  const clamp = (x, a, b) => max(a, min(b, x));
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

  // Normalized tree coordinates are centred 2.5 scale units above the roots.
  function treeTrunk(q, P) {
    const s = P[0], h = q[3]/s;
    return s * max(hyp(q[0],q[1],q[2])/s - (0.26 - 0.055*clamp(h+2.5,0,2.5)), max(-2.5-h,h));
  }
  function treeDistance(q, P) {
    const s = P[0], h = q[3]/s, seed = P[1];
    const [x,y,z] = q.slice(0,3).map(v => abs(v)/s).sort((a,b) => b-a);
    const spread = 0.95 + 0.22*seed;
    const stem = clamp((x*spread + h)/(spread*spread+1),0,1);
    const wood = hyp(x-spread*stem,y,z,h-stem) - (0.14-0.05*stem);
    const dx = x-spread, dh = h-1;
    const t = clamp((0.48*dx+0.55*y+0.7*dh)/1.0229,0,1);
    const twig = hyp(dx-0.48*t,y-0.55*t,z,dh-0.7*t)-0.09;
    const leaf = hyp(dx-0.48,y-0.55,z,dh-0.7)-0.68
      + 0.078*Math.sin(5*x+seed)*Math.cos(5*y)*Math.sin(4*h+z);
    return 0.78*min(treeTrunk(q,P),s*min(wood,twig,leaf));
  }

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
  const all4 = (r) => [r, r, r, r];

  const SHAPES = {
    glome: { id: 0, name: 'glome (hypersphere)', sd: (q, P) => hyp(q[0], q[1], q[2], q[3]) - P[0], br: (P) => P[0], ext: (P) => all4(P[0]) },
    tess: { id: 1, name: 'tesseract', sd: (q, P) => sdTess(q, P), br: (P) => hyp(P[0], P[1], P[2], P[3]), ext: (P) => P.slice(0, 4) },
    c16: { id: 2, name: '16-cell', sd: (q, P) => sd16(q, P[0]), br: (P) => P[0], ext: (P) => all4(P[0]) },
    c24: { id: 3, name: '24-cell', sd: (q, P) => sd24(q, P[0]), br: (P) => P[0] * Math.SQRT2, ext: (P) => all4(P[0]) },
    c5: { id: 4, name: '5-cell', sd: (q, P) => sd5(q, P[0]), br: (P) => P[0] * 4, ext: (P) => all4(4 * P[0]) },
    duo: { id: 5, name: 'duocylinder', sd: (q, P) => box2(hyp(q[0], q[1]) - P[0], hyp(q[2], q[3]) - P[1]),
      br: (P) => hyp(P[0], P[1]), ext: (P) => [P[0], P[0], P[1], P[1]] },
    sphn: { id: 6, name: 'spherinder', sd: (q, P) => box2(hyp(q[0], q[1], q[2]) - P[0], abs(q[3]) - P[1]),
      br: (P) => hyp(P[0], P[1]), ext: (P) => [P[0], P[0], P[0], P[1]] },
    cubn: { id: 7, name: 'cubinder', sd: (q, P) => box3(hyp(q[0], q[1]) - P[0], abs(q[2]) - P[1], abs(q[3]) - P[1]),
      br: (P) => hyp(P[0], P[1], P[1]), ext: (P) => [P[0], P[0], P[1], P[1]] },
    tiger: { id: 8, name: 'tiger', sd: (q, P) => hyp(hyp(q[0], q[1]) - P[0], hyp(q[2], q[3]) - P[1]) - P[2],
      br: (P) => hyp(P[0], P[1]) + P[2], ext: (P) => [P[0] + P[2], P[0] + P[2], P[1] + P[2], P[1] + P[2]] },
    tsph: { id: 9, name: 'torisphere', sd: (q, P) => hyp(hyp(q[0], q[1], q[2]) - P[0], q[3]) - P[1],
      br: (P) => P[0] + P[1], ext: (P) => [P[0] + P[1], P[0] + P[1], P[0] + P[1], P[1]] },
    stor: { id: 10, name: 'spheritorus', sd: (q, P) => hyp(hyp(q[0], q[1]) - P[0], q[2], q[3]) - P[1],
      br: (P) => P[0] + P[1], ext: (P) => [P[0] + P[1], P[0] + P[1], P[1], P[1]] },
    ditor: { id: 11, name: 'ditorus', sd: (q, P) => hyp(hyp(hyp(q[0], q[1]) - P[0], q[2]) - P[1], q[3]) - P[2],
      br: (P) => P[0] + P[1] + P[2], ext: (P) => [P[0] + P[1] + P[2], P[0] + P[1] + P[2], P[1] + P[2], P[2]] },
    cone: { id: 12, name: 'spherical cone', sd: (q, P) => sdCone(q, P[0], P[1]), br: (P) => max(P[0], P[1]), ext: (P) => [P[0], P[0], P[0], P[1]] },
    box: { id: 13, name: 'platform', sd: (q, P) => sdTess(q, P), br: (P) => hyp(P[0], P[1], P[2], P[3]), ext: (P) => P.slice(0, 4) },
    arc: { id: 14, name: 'curved road', sd: (q, P) => sdArc(q, P[0], P[1], P[2], P[3], P[4], P[5]),
      br: (P) => hyp(P[0] + P[5], P[3], P[4]), ext: (P) => [P[0] + P[5], P[3], P[4], P[0] + P[5]] },
    mobius: { id: 15, name: 'Möbius band', sd: (q, P) => sdMobius(q, P[0], P[1], P[2], P[3], P[4]),
      br: (P) => hyp(P[1] + P[0] + P[2], P[3], P[2], P[0] + P[2]), ext: (P) => [P[1] + P[0] + P[2] + P[4], max(P[2], P[4]), P[3], P[0] + P[2] + P[4]] },
    klein: { id: 16, name: 'Klein bottle', sd: (q, P) => sdKlein(q, P[0], P[1], P[2], P[3]),
      br: (P) => P[0] + P[1] + P[2] + P[3], ext: (P) => { const a = P[0] + P[1] + P[2] + P[3], b = P[1] + P[2] + P[3]; return [a, a, b, b]; } },
    ring: { id: 17, name: 'ring', sd: (q, P) => sdRing(q, P[0], P[1], P[2], P[3]),
      br: (P) => hyp(P[0] + P[1], P[2], P[3]), ext: (P) => [P[0] + P[1], P[0] + P[1], P[2], P[3]] },
    tree: { id: 22, name: 'tree', sd: treeDistance, collision: treeTrunk,
      br: P => 3.3*P[0], ext: P => [2.5,2.5,2.5,2.55].map(v => v*P[0]) },
    // (18 is the dune slab, which world.js handles itself)
    // a tesseract with its edges rounded off (P[4] is the radius), so that sticky feet can walk from one cubic face round onto the next
    rtess: { id: 19, name: 'hypercube', sd: (q, P) => sdTess(q, [P[0] - P[4], P[1] - P[4], P[2] - P[4], P[3] - P[4]]) - P[4],
      br: (P) => hyp(P[0], P[1], P[2], P[3]), ext: (P) => P.slice(0, 4) },
    // a key with a hand: a bar along its own x with a thumb at the front on its +y side. P[0] is its half height.
    key: { id: 20, name: 'key',
      sd: (q, P) => { const h = P[0]; return min(sdTess([q[0], q[1] + 0.45 * h, q[2], q[3]], [1.3 * h, 0.45 * h, 0.8 * h, h]), sdTess([q[0] - 0.85 * h, q[1] - 0.45 * h, q[2], q[3]], [0.45 * h, 0.45 * h, 0.8 * h, h])); },
      br: (P) => hyp(1.3 * P[0], 0.9 * P[0], 0.8 * P[0], P[0]), ext: (P) => [1.3 * P[0], 0.9 * P[0], 0.8 * P[0], P[0]] },
    /* The Riemann surface of the square root, z2^2 = z1 with z1 = x + iy and z2 = z + iw, as ground:
       over the ring r1 < |z1| < r2 a floor lies at each of the two roots, 2a wide along z and 2t
       thick. Going once round the middle carries you from one floor onto the other. P = [r1, r2, a, t].
       P[4], P[5]: where x < P[5] every edge of the floor has a parapet P[4] high, so the back of one lap cannot be stepped off onto the other */
    branch: { id: 21, name: 'branch',
      sd: (q, P) => { const r = hyp(q[0], q[1]), h = Math.atan2(q[1], q[0]) * 0.5, s = Math.sqrt(r), cz = s * Math.cos(h), cw = s * Math.sin(h), L = P[4] || 0;
        const one = (sg) => { const dz = abs(q[2] - sg * cz), dw = q[3] - sg * cw; let d = box2(dz - P[2], abs(dw) - P[3]);
          if (L) { const up = abs(dw - (P[3] + L / 2)) - L / 2;
            d = min(d, max(min(box2(abs(dz - (P[2] - 0.075)) - 0.075, up), max(box2(min(abs(r - (P[0] + 0.075)), abs(r - (P[1] - 0.075))) - 0.075, up), dz - P[2])), q[0] - P[5])); }
          return d; };
        return max(min(one(1), one(-1)), P[0] - r, r - P[1]) * 0.85; },
      br: (P) => hyp(P[1], P[1], Math.sqrt(P[1]) + P[2], Math.sqrt(P[1]) + P[3] + (P[4] || 0)),
      ext: (P) => [P[1], P[1], Math.sqrt(P[1]) + P[2], Math.sqrt(P[1]) + P[3] + (P[4] || 0)] },
  };

  /** A shape of a level's own: add('name', { name, sd: (q, P) => distance, gl: (P) => 'GLSL expression in vec4 q',
      br: (P) => bounding radius, glsl: 'GLSL helper functions' }). sd and gl must describe the same solid.
      fmt.f / fmt.v4 write numbers and vectors as GLSL. */
  function add(key, def) {
    if (SHAPES[key] && SHAPES[key].id < 100) throw new Error(`shape "${key}" is built in`);
    SHAPES[key] = { id: 100 + Object.keys(SHAPES).filter((k) => SHAPES[k].id >= 100 && k !== key).length, name: def.name || key, sd: def.sd, gl: def.gl, br: def.br, glsl: def.glsl || '' };
  }
  /* A hoop: a ring of round wire, radius P[0], wire radius P[1], in the local x-y plane, drawn
     out P[2] either way along local z (so that it can be seen from a slice a little beside its
     own). The shape of the `hoop` blocks you carry; a fixed eye or hook can use it too. */
  add('hoop', {
    name: 'hoop',
    sd: (q, P) => box2(hyp(hyp(q[0], q[1]) - P[0], q[3]) - P[1], abs(q[2]) - P[2]),
    gl: (P) => `sdHoopRing(q,${v3(P)})`, br: (P) => hyp(P[0] + P[1], P[2]),
    glsl: 'float sdHoopRing(vec4 q, vec3 P){ vec2 d = vec2(length(vec2(length(q.xy) - P.x, q.w)) - P.y, abs(q.z) - P.z); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }',
  });

  return { SHAPES, add, fmt: { f, v4 }, DUNE, DUNE_G, duneU, box3 };
})();
