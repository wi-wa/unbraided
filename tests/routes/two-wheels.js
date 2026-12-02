// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
// three pushes send the inner ring's short end into the hut along x; fetch the block; one more push puts the outer
// ring's short end over the station; ride there, drop, block on the plate, beacon.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  return (() => {
    const res = [], ring = (n) => W.bodies.find((b) => b.name === n), S = W.consoles[0];
    const on = (n) => () => p.grounded && p.ground && p.ground.name === n;
    const idle = () => B.wait(() => !ring('outer ring').mech.turning && !ring('inner ring').mech.turning, 900);
    // a point on the outer face of a ring at angle th (0 = +long end, pi/2 = +short end)
    const pt = (b, th) => { const f = b.mech.frame, a = b.P[0], c = b.P[1], q = add(add([0, 0, 0, 0], f[0], a * Math.cos(th)), f[1], c * Math.sin(th)); return add(q, unit(q), 0.12); };
    const angle = (b) => { const f = b.mech.frame; return Math.atan2(dot(p.pos, f[1]) / b.P[1], dot(p.pos, f[0]) / b.P[0]); };
    // walk round ring b to angle th, through points a few tenths of a radian apart
    const along = (b, th, tol = 0.45) => { let a = angle(b), d = th - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const n = Math.max(1, Math.ceil(Math.abs(d) / 0.25)); let ok = true;
      for (let i = 1; i <= n && ok; i++) ok = B.goto(pt(b, a + d * i / n), i === n ? tol : 0.8, 900);
      return ok; };
    const thOf = (b, v) => { const f = b.mech.frame; return Math.atan2(dot(v, f[1]), dot(v, f[0])); };      // angle of the point of b on the axis direction v
    const A = ring('outer ring'), Bn = ring('inner ring');
    // 1-3: x>z, z>w, w>x
    for (const v of [Z, Wv, X]) { S.marker = v.slice(); B.step(4); res.push(idle()); }
    note('A ' + A.mech.frame.slice(0, 2).map((f) => f.map((x) => Math.round(x)).join('')).join(' ') + ' B ' + Bn.mech.frame.slice(0, 2).map((f) => f.map((x) => Math.round(x)).join('')).join(' '));
    // 4: onto the outer ring and round to its short end on +x
    res.push(B.goto([2.6, -11.85, 0, 0], 0.4, 600), B.wait(on('outer ring'), 120));
    res.push(along(A, thOf(A, X), 0.35)); note('at the crossing');
    // 5-6: across onto the inner ring and round to its short end at +w, into the hut
    res.push(along(Bn, thOf(Bn, Wv) - 0.12, 0.4), on('inner ring')()); note('at the hut door');
    res.push(B.goto([-0.1, 0.2, 0.2, 6.55], 0.3, 600)); note('in the hut');
    // 7: the block
    const blk = W.blocks[0];
    for (let i = 0; i < 300 && B.steer(unit(sub(blk.c, p.pos))) < 0.995; i++) B.step(); B.release();
    g.toggleEngage(); B.step(20); res.push(!!g.S.carrying); note('carrying');
    // 8: back to the crossing, across, round to the pad
    res.push(B.goto([0.9, 0, 0, 6.6], 0.4, 600));
    res.push(along(Bn, thOf(Bn, X), 0.35));
    res.push(along(A, thOf(A, neg(Y)) - 0.3, 0.4), B.goto(pt(A, thOf(A, neg(Y)) - 0.25), 0.15, 300)); res.push(B.goto([0.9, -12.15, 0, 0], 0.35, 600), B.goto([-0.3, -12.15, -0.8, 0], 0.35, 600), on('pad')()); note('back on the pad');
    // 9: x>z
    S.marker = Z.slice(); B.step(4); res.push(idle()); note('pushed x>z');
    // 10: round the outer ring to its short end on +z, then off the side onto the station
    res.push(B.goto([0, -11.85, 2.6, 0], 0.4, 600), B.wait(on('outer ring'), 120));
    res.push(along(A, thOf(A, Z) - 0.1, 0.4)); note('over the station');
    res.push(B.follow(() => X, () => !p.grounded, 200), B.wait(on('station'), 300)); note('on the station');
    // 11: the block on the plate
    const plate = W.plates.find((b) => b.plate.id === 'st');
    res.push(B.goto(add(plate.c, unit(sub([0.6, -0.6, 6.5, 0.6], plate.c)), 1.0), 0.25, 600));
    for (let i = 0; i < 300 && B.steer(unit(sub(plate.c, p.pos))) < 0.998; i++) B.step(); B.release();
    note('before put: me ' + p.pos.map((v) => v.toFixed(2)) + ' F ' + p.F.map((v) => v.toFixed(2)));
    g.toggleEngage(); B.step(60); res.push(!g.S.carrying && plate.plate.on); note('plate ' + plate.plate.on + ' block ' + W.blocks[0].c.map((v) => v.toFixed(2)) + ' carrying ' + !!g.S.carrying);
    // 12: the beacon
    res.push(B.goto(W.goal, 0.4, 900));
    return res; })();
}
