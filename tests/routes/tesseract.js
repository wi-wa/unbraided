// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], C = [5.5, 0, 0, -0.15], wheel = W.body('wheel'), aimS = W.console('aim'), on = (id) => W.plate(id).on;
  const flat = (d) => unit(sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U))));
  const face = (d) => { for (let i = 0; i < 700 && dot(p.F, flat(d)) < 0.99995; i++) { B.steer(d); B.step(); } B.release(); B.step(2); return dot(p.F, flat(d)) > 0.999; };
  const E = () => { g.toggleEngage(); B.step(30); };
  const ang = (q) => Math.atan2(dot(sub(q, C), Z), dot(sub(q, C), X));
  // walk round the (tipped) ring the short way until pred()
  const round = (target, pred, max = 1500) => { const d = ((ang(target()) - ang(p.pos)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    return B.follow(ring(C, X, Z, 4.2, d > 0 ? 1 : -1), pred, max); };
  // 1: look through the hidden direction at the tower, then back
  res.push(face(Z), face(X));
  // 2: tip the ring into x-z
  res.push(B.goto([-1.0, 0.45, 0, 0], 0.3), B.aim(Y), B.wait(() => Math.abs(wheel.mech.axle[1]) > 0.9999, 600)); note('ring tipped');
  // 3: onto the ring, and along it to the sphere that rides on it
  res.push(B.goto([1.1, 0, 0, 0], 0.3), p.ground === wheel);
  res.push(round(() => aimS.c, () => len(sub(aimS.c, add(p.pos, p.U, 0.8))) < 1.5)); note('at the aim sphere');
  // 4: its marker into the still plane, along +y and up
  res.push(B.aim(unit([0, 1, 0, 1]))); B.step(120); res.push(dot(aimS.marker, unit([0, 1, 0, 1])) > 0.999); note('aim ' + aimS.marker.map((v) => v.toFixed(3)));
  // 5: round to the tower's foot, and off
  res.push(round(() => [5.5, 0, 4.4, 0], () => len(sub([5.5, 0, 4.4, 0], p.pos)) < 0.6), B.goto([5.4, 0, 6.0, 0], 0.3), p.ground && p.ground !== wheel);
  // 6: the block
  res.push(B.goto([0.3, -0.8, 6.3, 0], 0.2), face(Z)); E(); res.push(!!g.S.carrying);
  // 7: up the ramp
  res.push(B.goto([-1.0, 0, 7.7, 0], 0.3), B.goto([-1.0, 0, 14.6, 4], 0.3), face(X));
  // 8: off the end, through the portal, onto the cage deck
  res.push(B.follow(() => X, () => !p.grounded && p.pos[3] < 3.5, 300), B.wait(() => p.grounded && p.pos[1] > 5, 600), !!g.S.carrying); note('landed');
  // 9: the block on the plate
  res.push(B.goto([0.7, 7.4, 14.0, 2], 0.2), face(Y)); E(); res.push(!g.S.carrying && on('c'));
  B.wait(() => W.gates[0].gate.k > 0.99, 200);
  // 10: in to the beacon
  res.push(B.goto(W.goal, 0.4, 900));
  return res; }
