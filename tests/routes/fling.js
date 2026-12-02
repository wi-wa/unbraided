// Fling: low throw east to the far deck, the block home through the mint pair at a gentle drop, the
// lift up with the block, and the long throw from the top that ends in the mint pit and goes on along z.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], E = () => { g.toggleEngage(); B.step(10); }, gate = (name) => W.body(name).gate.k;
  // walk forward off an edge, then let go of the keys and wait to land somewhere
  const leap = (pred, max = 600) => { const ok = B.hold(['KeyW'], () => !p.grounded && p.vel[3] < -1, 300); B.release();
    return ok && B.wait(() => p.grounded && len(p.vel) < 0.2 && pred(), max); };
  // 1. off the end of the deck, across the lift (it stays down: no block on it), into the violet ring
  res.push(B.face(X), leap(() => p.pos[0] > 11 && p.pos[3] < -3)); note('thrown onto the far deck');
  // 2-3. turn to look along -z: the block on the ledge behind; fetch it
  res.push(B.face(neg(Z)), B.goto([13.9, 0, -2.3, -3.6], 0.3)); E(); res.push(!!g.S.carrying); note('block');
  // 4. down onto the step and off its end into the mint pit: a gentle lob along z onto the landing
  //    (over the lip with a hop, which carries on down the step and over its end)
  res.push(B.goto([13.9, 0, -0.3, -3.6], 0.3), B.goto([12.8, 0, 0, -3.6], 0.3), B.face(X), B.goto([14.2, 0, 0, -3.6], 0.2), B.hold(['KeyW', 'Space'], () => p.pos[0] > 14.5, 60));
  res.push(B.hold(['KeyW'], () => p.pos[0] > 16.3 && !p.grounded && p.vel[3] < -1, 200)); B.release();
  res.push(B.wait(() => p.grounded && len(p.vel) < 0.2 && p.pos[2] > 3 && p.pos[3] > -0.2, 400), !!g.S.carrying); note('lobbed onto the landing');
  // 5. the catwalk home
  res.push(B.goto([14, 0, 7.6, 0], 0.3), B.goto([12.6, 0, 7.6, 0], 0.2), B.goto([-1.6, 0, 7.6, 0], 0.3, 1500), B.goto([-1.6, 0, 6.6, 0], 0.2), B.goto([-1.6, 0, 0.6, 0], 0.3), B.goto([0.3, -0.45, 0, 0], 0.15));
  // 6. on the lift, facing +y, set the block on its block plate: up it goes
  res.push(B.trim(Y)); E(); res.push(!g.S.carrying, B.wait(() => gate('lift') > 0.99, 400)); note('lift up');
  // 7-8. take the block again and walk off the edge: through the violet pair, into the mint pit, high along z onto the tower
  E(); res.push(!!g.S.carrying, B.trim(X), leap(() => p.pos[2] > 19 && p.pos[3] > -0.5, 900), !!g.S.carrying); note('on the tower');
  // 9. the block on the gold plate; over the bridge to the beacon
  res.push(B.goto([14, -0.9, 23.5, 0], 0.15), B.trim(Z)); E(); res.push(!g.S.carrying, B.wait(() => gate('bridge') > 0.99, 300));
  res.push(B.goto([14, 0.5, 23.6, 0], 0.12), B.goto([14, 0.5, 25, 0], 0.12), B.goto(W.goal, 0.4, 900)); note('beacon');
  return res; }
