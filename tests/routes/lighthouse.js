// Lighthouse: cross in your own shadow, send the beam north for the second mirror, then round the
// parapet through z, and ride the ferry by blocking the beam and letting it go again.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], gate = (name) => W.body(name).gate.k, eye = (id) => W.plate(id).on;
  // a quarter turn per key, as a player does it: hold until nearly square, let go, and it settles onto the axis
  const turn = (keys) => keys.split(' ').every((k) => { const F0 = p.F.slice(); B.hold([k], () => Math.abs(dot(p.F, F0)) < 0.02, 400); B.step(20); return Math.abs(dot(p.F, F0)) < 1e-9; });
  // face F with R on the right (L Ø K swings the hidden direction round to the right hand; L J K the other way)
  const frame = (F, R) => { let ok = B.face(F); for (let i = 0; i < 2 && dot(p.R, R) < 0.99; i++) ok = turn(dot(p.A, R) < -0.99 ? 'KeyL KeyJ KeyK' : 'KeyL Semicolon KeyK') && ok;
    return ok && dot(p.F, F) > 0.999 && dot(p.R, R) > 0.999; };
  // walk and sidestep (no turning) to a point in the plane you can see, easing off near it
  const to = (T, tol = 0.04, max = 900) => { for (let i = 0; i < max && g.S.mode === 'play'; i++) { const d = sub(T, p.pos), f = dot(d, p.F), r = dot(d, p.R);
      if (Math.abs(f) < tol && Math.abs(r) < tol && Math.abs(dot(p.vel, p.F)) + Math.abs(dot(p.vel, p.R)) < 0.3) break;
      B.release(); const want = (e) => (Math.abs(e) < tol ? 0 : Math.abs(e) > 0.3 || i % 3 === 0 ? Math.sign(e) : 0), a = want(f), b = want(r);
      if (a) K[a > 0 ? 'KeyW' : 'KeyS'] = true; if (b) K[b > 0 ? 'KeyD' : 'KeyA'] = true; B.step(); }
    B.release(); B.step(4); const d = sub(T, p.pos); return Math.abs(dot(d, p.F)) < 0.1 && Math.abs(dot(d, p.R)) < 0.1; };
  const E = () => { g.toggleEngage(); B.step(10); };

  // 1-2. into the beam: the violet eye goes dark, the bridge comes out; across inside the beam
  res.push(eye('N') && gate('night bridge') < 0.01);
  res.push(to([1.5, 0, 0, 0]), B.wait(() => gate('night bridge') > 0.99, 300)); note('in the beam, bridge out');
  res.push(to([8.4, 0, 0, 0]), !eye('N')); note('across');
  // 3. the mirror, set on the socket from the north side, facing south: the light comes back north
  E(); res.push(!!g.S.carrying);
  res.push(frame(Y, neg(X)), to([10, -0.95, 0, 0])); E(); B.step(30); res.push(!g.S.carrying, !eye('A'));      // (standing in it)
  res.push(to([9.1, -0.95, 0, 0]), B.wait(() => eye('A') && gate('pink bridge') > 0.99, 300)); note('pink eye lit');
  // 4. over the pink bridge for the second mirror, and back; leave it on the north arm for now
  res.push(frame(neg(Y), X), to([9.1, -7.0, 0, 0]), to([9.5, -7.3, 0, 0])); E(); res.push(!!g.S.carrying);
  res.push(frame(Y, neg(X)), to([9.1, -7.0, 0, 0]), to([9.1, -2.9, 0, 0])); E(); B.step(10); res.push(!g.S.carrying); note('second mirror fetched');
  // 5. look along x with z on the right: the parapet is narrow, the bank of eyes is not
  res.push(to([10.5, -2.6, 0, 0]), to([10.72, -1.2, 0, 0]), to([10.72, 0, 0, 0]), frame(X, Z)); B.step(30);
  // 6. the first mirror again, from the +z side, facing back with the lamp on the right: the beam leaves into z
  res.push(frame(neg(Z), neg(X)), to([10.72, 0, 0.95, 0]), to([10, 0, 0.95, 0])); E(); res.push(!!g.S.carrying); E(); B.step(30);
  res.push(!g.S.carrying, !eye('A')); note('beam into z');
  // 7. the second mirror on the +z socket, facing along the beam with x on the right: along x again, onto the outer mint eye
  res.push(to([10.72, 0, 0.95, 0]), to([10.72, 0, 0, 0]), frame(Y, neg(X)), to([10.72, -1.2, 0, 0]), to([10.0, -1.95, 0, 0])); E(); res.push(!!g.S.carrying);
  res.push(to([10.72, -1.2, 0, 0]), to([10.72, 0, 0, 0]), frame(Z, X), to([10.72, 0, 0.75, 0]), to([10, 0, 0.75, 0])); E(); B.step(10); res.push(!g.S.carrying);
  res.push(to([10.9, 0, 0.75, 0]), B.wait(() => eye('B1') && gate('ferry') > 0.99, 600)); note('mint eye lit, ferry gone');
  // 8. stand in the last stretch of the beam: the ferry comes back
  res.push(to([10.9, 0, 1.7, 0]), B.wait(() => !eye('B1') && gate('ferry') < 0.01, 900)); note('ferry called back');
  // 9. onto it inside the beam, then sideways out of the light: it leaves with you on it
  // (the ferry moves off as soon as you are out of the light, so just a sidestep, then stand still)
  res.push(frame(X, Y), to([12.4, 0, 1.7, 0]), gate('ferry') < 0.01, B.hold(['KeyD'], () => p.pos[1] > 0.9, 120)); B.release(); B.step(10);
  res.push(B.wait(() => gate('ferry') > 0.99, 900), !!p.ground && p.ground.name === 'ferry'); note('rode the ferry');
  // 10. round the bank of eyes to the beacon
  res.push(to([17.3, 1.3, 0, 0]), frame(neg(Z), X), to([18.4, 0, 0, 0]) || won()); note('at the beacon');
  return res; }
