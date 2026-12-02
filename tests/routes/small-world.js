// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], R = 6.5, on = (d, hgt = 0) => add([0, 0, 0, 0], unit(d), R + hgt);
  const moon = W.body('moon'), far = W.body('far moon'), plate = (id) => W.plates.find((b) => b.plate.id === id), gate = (i) => W.gates[i].gate.k;
  const turn = (d) => { for (let k = 0; k < 600 && B.steer(d) < 0.9995; k++) B.step(); B.release(); return true; };
  const stand = () => B.wait(() => p.grounded && len(sub(p.vel, W.velAt(p.ground, p.pos, 1 / 60))) < 0.3, 200);
  // walk (on something that may be moving) to the point target() gives, stopping `tol` short of it
  const to = (target, tol = 0.35, max = 900) => B.follow(() => sub(target(), p.pos), () => { const d = sub(target(), p.pos); return len(sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U)))) < tol; }, max);
  const hop = (pred, max = 600) => { K.Space = true; B.step(14); K.Space = false; return B.wait(pred, max); };
  const E = () => g.toggleEngage();

  // 1. the rails are a ring: face z and walk out between the two posts
  res.push(B.face(Z), B.hold(['KeyW'], () => p.pos[2] > 0.9, 300)); note('out of the ring');
  // 2. north to the block, staying off the plane of the ring until past it
  res.push(B.goto(on([Math.cos(1.02), 0.1, 0.2, Math.sin(1.02)]), 0.4, 600), B.goto(on([0.394, 0.26, 0, 0.881]), 0.85, 600));
  E(); res.push(!!g.S.carrying); note('block');
  // 3. the pink plate opens the gate, but only while the block lies on it
  res.push(B.goto(plate('a').c, 1.15, 600), turn(sub(plate('a').c, p.pos))); E(); B.step(70);
  res.push(!g.S.carrying, W.plate('a').on, gate(0) > 0.95); note('gate ' + gate(0).toFixed(2));
  E(); B.step(70); res.push(!!g.S.carrying, gate(0) < 0.05);
  // 4. the long way: south beside the ring, round the planet, through the far doorway
  for (const a of [1.0, 0.3, -0.5, -1.05]) res.push(B.goto(on([Math.cos(a), 0, 0.26, Math.sin(a)]), 0.5, 900));
  res.push(B.goto(on([0.25, 0, 0, -1]), 0.4, 900), B.goto(on([-0.35, 0, 0, -1]), 0.3, 900)); note('through the far doorway');
  // 5. up the hill; face z to watch the moon come round
  res.push(B.goto(on([-1, 0, 0, -0.75]), 0.5, 900), B.goto([-8.66, 0, 0, 0], 0.6, 900), stand(), B.goto([-8.66, 0, 0, 0], 0.15, 300), stand(), turn(Z), p.ground && p.ground.name === 'pad'); note('on the hill');
  // 6. jump hard when it is nearly overhead
  const lead = () => Math.atan2(-moon.c[2], -moon.c[0]);          // how far past the hill the moon is, in radians
  res.push(B.wait(() => lead() > -0.2 && lead() < 0.02, 4000), hop(() => p.grounded && p.ground && (p.ground === moon || p.ground.ride))); note('on the moon');
  // 7. the block goes on the mint plate
  const pb = plate('b'), up = () => unit(sub(pb.c, moon.c));
  const beside = () => { const u = up(), s = sub(unit(sub(p.pos, moon.c)), add([0, 0, 0, 0], u, dot(unit(sub(p.pos, moon.c)), u))), t = len(s) > 0.05 ? unit(s) : [0, 0, 0, 1];
    return add(moon.c, add(add([0, 0, 0, 0], u, Math.cos(0.38)), t, Math.sin(0.38)), moon.P[0]); };      // a point of the moon 0.93 m from the plate, on your side of it
  res.push(to(beside, 0.15, 600), turn(sub(pb.c, p.pos))); B.step(10); turn(sub(pb.c, p.pos)); E(); B.step(70);
  res.push(!g.S.carrying, W.plate('b').on, gate(1) > 0.95); note('cage ' + gate(1).toFixed(2));
  // 8. round to the far side of the moon, and across when the still moon is overhead
  const outer = () => add(moon.c, unit(moon.c), moon.P[0]), side = () => add(moon.c, unit([-moon.c[2], 0, moon.c[0], 0]), moon.P[0]);
  res.push(to(side, 0.5, 900), to(outer, 0.3, 900), stand()); note('far side of the moon');
  res.push(B.wait(() => Math.abs(Math.atan2(moon.c[2], moon.c[0])) < 0.12, 4000), W.plate('b').on, hop(() => p.grounded && p.ground && p.ground !== moon && !p.ground.ride && len(sub(p.pos, far.c)) < far.P[0] + 0.2)); note('on the far moon');
  // 9. round the far moon to the side of the cage that faces w, and in
  const fm = (d) => add(far.c, unit(d), far.P[0]);
  res.push(B.goto(fm([-0.3, 0, 0, 1]), 0.5, 900), B.goto(fm([Math.cos(1.05), 0, 0, Math.sin(1.05)]), 0.3, 900), B.goto(W.goal, 0.4, 900));
  return res; }
