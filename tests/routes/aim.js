// Aim: a quarter turn right and half up to the block's island; the block home by the yard and the mint
// lift; then half x, half z and as much up, from the top of the gold lift, to the beacon's island.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], E = () => { g.toggleEngage(); B.step(10); }, gate = (name) => W.body(name).gate.k, lift = W.body('mint lift');
  const leap = (pred, max = 600) => { const ok = B.hold(['KeyW'], () => !p.grounded && p.vel[3] < -1, 300); B.release();
    return ok && B.wait(() => p.grounded && len(p.vel) < 0.2 && pred(), max); };
  // take the sphere and set the marker (setting it is shorthand for pushing it there with the keys)
  const aim = (T) => { const ok = B.goto([-1.6, -0.1, 0, 0], 0.2); E(); const c = g.S.engaged; if (c) { c.marker = unit(T); E(); } return ok && !!c && !g.S.engaged; };
  // 1-2. a quarter turn right and half up; off the end of the deck
  res.push(aim([0, 1, 0, 1]), B.goto([-0.6, 0, 0, 0], 0.2), B.face(X, 0.999), leap(() => p.pos[1] > 5.5 && p.pos[3] > -1)); note('on the block\'s island');
  // 3. the block
  res.push(B.goto([9, 7.9, 0, -0.8], 0.2)); E(); res.push(!!g.S.carrying);
  // 4. down into the yard, across to the mint lift, and up
  res.push(B.goto([9, 5.4, 0, -0.8], 0.2), B.wait(() => p.grounded && p.pos[3] < -5, 200) || B.hold(['KeyW'], () => p.grounded && p.pos[3] < -5, 200), !!g.S.carrying);
  res.push(B.goto([4, 3, 0, -5.5], 0.3), B.goto([0.4, -1.75, 0, -5.5], 0.3), B.wait(() => lift.c[3] < -5.55 && lift.vel[3] === 0, 900), B.goto([-1.9, -1.75, 0, -5.5], 0.25));
  res.push(B.wait(() => lift.c[3] > -0.15, 900), B.goto([-1.9, -0.4, 0, 0], 0.25), !!g.S.carrying); note('home with the block');
  // 5-6. look along z (the rails: as far along z as along x); half x, half z, and as much up
  res.push(B.face(Z, 0.999), aim([0.5, 0, 0.5, 0.7071]));
  // 7. on the gold lift, the block on its plate
  res.push(B.goto([0.3, -0.45, 0, 0], 0.15), B.face(Y, 0.999)); E(); res.push(!g.S.carrying, B.wait(() => gate('lift') > 0.99, 400)); note('lift up');
  // 8-9. the block again, and off the edge
  //    (turn to face the edge first, so that nothing is lost while the plate holds the lift up)
  res.push(B.face(X, 0.999)); E(); res.push(!!g.S.carrying, leap(() => p.pos[2] > 7 && p.pos[3] > -1, 900), !!g.S.carrying); note('on the beacon\'s island');
  // 10. the block on the gold plate; up the step and the pedestal
  res.push(B.goto([17.4, -0.4, 8.6, -0.8], 0.15), B.face(Y, 0.999)); E(); res.push(!g.S.carrying, B.wait(() => gate('step') > 0.99, 300));
  res.push(B.goto([17.6, 0, 10.7, -0.8], 0.2), B.wait(() => len(p.vel) < 0.03, 90), B.trim(X), B.advance(() => won(), 600) || won()); note('beacon');
  return res; }
