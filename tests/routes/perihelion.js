// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
// p x>w on the pad; ring 1 -> ring 2 (level at w) -> drop onto ring 3 at z -> upper room; q x>z, z>w; out on ring 2,
// drop onto ring 3 at -x -> lower room; r x>y, y>z, z>x; out on ring 3, across to ring 4 at -x, round to the beacon.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  return (() => {
    const res = [], ring = (n) => W.bodies.find((b) => b.name === n), C = (id) => W.consoles.find((c) => c.console.id === id);
    const on = (n) => () => p.grounded && p.ground && p.ground.name === n;
    const idle = () => B.wait(() => W.bodies.every((b) => !b.mech || !b.mech.turning), 1200);
    const pt = (b, th) => { const f = b.mech.frame, q = add(add([0, 0, 0, 0], f[0], b.P[0] * Math.cos(th)), f[1], b.P[1] * Math.sin(th)); return add(q, unit(q), 0.12); };
    const angle = (b) => { const f = b.mech.frame; return Math.atan2(dot(p.pos, f[1]) / b.P[1], dot(p.pos, f[0]) / b.P[0]); };
    const thOf = (b, v) => { const f = b.mech.frame; return Math.atan2(dot(v, f[1]), dot(v, f[0])); };
    // (stopping `short` radians before th, on the side it is approached from)
    const along = (b, th, tol = 0.45, short = 0) => { let a = angle(b), d = th - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      d -= Math.sign(d) * short; const n = Math.max(1, Math.ceil(Math.abs(d) / 0.25)); let ok = true; for (let i = 1; i <= n && ok; i++) ok = B.goto(pt(b, a + d * i / n), i === n ? tol : 0.8, 900); return ok; };
    const push = (id, ...axes) => { for (const v of axes) { C(id).marker = v.slice(); B.step(4); res.push(idle()); } };
    const P = () => p.pos.map((v) => v.toFixed(2)).join(' ');
    const off = (dir, next, b, ax) => { if (b) res.push(B.goto(pt(b, thOf(b, ax)), 0.2, 300)); for (let i = 0; i < 300 && B.steer(dir) < 0.998; i++) B.step(); B.release(); note('step off from ' + P()); res.push(B.hold(['KeyW'], () => !p.grounded, 200)); B.release(); note('airborne ' + P() + ' v ' + p.vel.map((v) => v.toFixed(1)).join(' '));
      let land = null; res.push(B.wait(() => { if (!land && p.grounded) land = P() + ' ' + (p.ground && p.ground.name); return on(next)(); }, 400)); note('landed ' + land + ' / on ' + next); };
    const R1 = ring('ring 1'), R2 = ring('ring 2'), R3 = ring('ring 3'), R4 = ring('ring 4');
    // 1
    push('p', Wv); note('p x>w');
    // 2: ring 1 to its short end on +w, across onto ring 2
    res.push(B.goto([0, -16.5, 0, 2.4], 0.4, 600), B.wait(on('ring 1'), 120));
    res.push(along(R1, thOf(R1, Wv), 0.35)); note('at the w crossing');
    // 3: ring 2 to its short end on +z, then drop onto ring 3 there
    res.push(along(R2, thOf(R2, Z), 0.35), on('ring 2')()); note('over ring 3');
    off(X, 'ring 3', R2, Z);
    // 4: ring 3 to its long end on +x, into the upper room along z
    res.push(along(R3, thOf(R3, X), 0.45, 0.18)); res.push(B.goto([10.5, 0, 0.2, 0], 0.3, 600), B.wait(on('upper room'), 60)); note('in the upper room');
    // 5-6
    push('q', Z, Wv); note('q x>z>w');
    // 7: out on ring 2 (its short end runs through the room along z), round to -x, drop onto ring 3
    res.push(along(R2, thOf(R2, neg(X)), 0.35), on('ring 2')()); note('ring 2 at -x');
    off(Wv, 'ring 3', R2, neg(X));
    // 8: ring 3 to its short end on +x, into the lower room along w
    { const f0 = g.S.falls; const a0 = angle(R3), t0 = thOf(R3, X); note('ring 3 angle ' + a0.toFixed(2) + ' -> ' + t0.toFixed(2));
      res.push(along(R3, t0, 0.45, 0.2)); note('ring 3 near +x, falls ' + (g.S.falls - f0) + ' ' + (p.ground && p.ground.name)); }
    res.push(B.goto([7.7, 0, 0, 0.2], 0.3, 600), B.wait(on('lower room'), 60)); note('in the lower room');
    // 9-11
    push('r', Y, Z, X); note('r x>y>z>x');
    // 12: out on ring 3 to -x, across onto ring 4
    res.push(along(R3, thOf(R3, neg(X)), 0.35)); note('ring 3 at -x');
    // 13: ring 4 to its short end on +z: the beacon
    res.push(along(R4, thOf(R4, Z), 0.4), on('ring 4')()); note('at the beacon');
    res.push(B.goto(W.goal, 0.4, 900));
    return res; })();
}
