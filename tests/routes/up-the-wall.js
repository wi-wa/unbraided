// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], E = () => { g.toggleEngage(); B.step(20); }, on = (id) => W.plate(id).on;
  const upside = () => dot(p.U, Wv) < -0.98;
  // 1. the block
  res.push(B.goto([-2.6, -0.55, 0.2, 0], 0.2), B.face(X, 0.9999)); E(); res.push(!!g.S.carrying);
  // 2, 3. up the strip, over the wall, along the bridge and round its end
  res.push(B.goto([-1.4, 0, 0.1, 0], 0.15), B.face(X, 0.9999));
  res.push(B.hold(['KeyW'], () => upside() && p.pos[0] < 7.7, 1500)); note('under the bridge');
  // 4. beside the violet plate, facing it: the block goes up on the ceiling
  res.push(B.goto([7.0, -1.05, 0, -0.5], 0.15), B.face(Y, 0.9999)); E(); res.push(!g.S.carrying && on('v')); note('violet ' + on('v'));
  B.step(40);
  res.push(B.goto([6.0, -0.5, 0, -0.5], 0.2), B.goto([5.2, 0, 0, -0.5], 0.2), B.face(neg(X), 0.9999));
  // 5, 6. on under the bridge, past the curtain, onto the plain patch: down to the ledge
  res.push(B.hold(['KeyW'], () => p.grounded && p.pos[3] < -2.9, 600)); note('on the ledge');
  B.wait(() => Math.hypot(p.vel[0], p.vel[2]) < 0.05, 120);
  // 7, 8. turn into the hidden direction; up the fin and over it
  res.push(B.goto([2.6, 0, 0.6, -3.0], 0.2), B.face(Z, 0.9999));
  res.push(B.hold(['KeyW'], () => dot(p.U, Z) > 0.97 && p.pos[3] < -2.05, 600)); note('on the far face of the fin');
  // 9. leap
  K.Space = true; B.step(14); K.Space = false;
  res.push(B.wait(() => p.grounded, 240)); note('landed');
  // 10, 11. round the island's rim and underneath to the beacon
  res.push(B.goto([3.2, 0, 6.9, -5.0], 0.3), B.face(X, 0.9999));
  res.push(B.hold(['KeyW'], upside, 600)); note('under the island');
  res.push(B.goto(W.goal, 0.4, 900));
  return res; }
