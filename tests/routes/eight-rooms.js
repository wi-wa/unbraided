// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  const res = [], H = 3.5, blk = W.blocks[0], on = (id) => W.plate(id).on;
  // the gate on the ridge between the rooms facing a and b (signed axis vectors)
  const gate = (a, b) => W.gates.find((q) => q.name === 'gate' && dot(q.c0, a) > 1 && dot(q.c0, b) > 1), isOpen = (a, b) => gate(a, b).gate.k > 0.99, isShut = (a, b) => gate(a, b).gate.k < 0.01;
  // walk toward a point, over a ridge if need be, until you stand in the room whose up is u and within tol of the point
  const to = (pt, u, tol = 0.3, max = 1500) => B.follow(() => sub(pt, p.pos), () => dot(p.U, u) > 0.98 && len(sub(pt, p.pos)) < tol, max);
  // turn on the spot until forward is d (its part along the floor)
  const flat = (d) => unit(sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U))));
  const face = (d) => { for (let i = 0; i < 700 && dot(p.F, flat(d)) < 0.99995; i++) { B.steer(d); B.step(); } B.release(); B.step(2); return dot(p.F, flat(d)) > 0.999; };
  const E = () => { g.toggleEngage(); B.step(45); };
  const nW = neg(Wv), nX = neg(X), nY = neg(Y), nZ = neg(Z);

  // 1-2: the block, over the railing, onto the violet plate
  res.push(to([-1.0, 0.45, 0, H], Wv, 0.15), face(Y)); E(); res.push(!!g.S.carrying);
  res.push(to([-0.28, 0, 0, H], Wv, 0.12), face(X)); E();
  res.push(!g.S.carrying && on('s') && isOpen(Wv, Z) && isShut(Wv, X)); note('block on violet: ' + on('s'));
  // 3: out through the z+ gate, past the end of the railing in the blue room, back in behind it
  res.push(to([-0.6, 0, H, 1.6], Z), to([1.2, 0, H, 1.6], Z), to([1.2, 0.1, 0.9, H], Wv, 0.15)); note('behind the railing');
  // 4: take the block; the way back shuts, the way on opens
  res.push(face(sub(blk.c, p.pos))); E(); res.push(!!g.S.carrying && isShut(Wv, Z) && isOpen(Wv, X));
  // 5: over into x+, down into w- (east side)
  res.push(to([H, 0, 0, 1.0], X, 0.6), to([2.6, -1.4, 0, -H], nW, 0.4)); note('w- east');
  // 6: over the railing onto the pink plate
  res.push(to([0.36, -1.4, 0, -H], nW, 0.12), face(nX)); E();
  res.push(!g.S.carrying && on('p') && isOpen(Wv, nY)); note('block on pink: ' + on('p'));
  // 7: back up, through the pink gate, round to the west side of w-
  res.push(to([H, -1.2, 0, 0], X, 0.8), to([1.6, -1.8, 0, H], Wv, 0.6), to([1.0, -H, 0, 1.2], nY, 0.8), to([-H, -1.2, 0, 0.6], nX, 0.8), to([-1.6, -1.4, 0, -H], nW, 0.15)); note('w- west');
  // 8: the block from pink to cyan
  res.push(face(sub(blk.c, p.pos))); E(); res.push(!!g.S.carrying && !on('p'));
  res.push(to([-2.0, 0.35, 0, -H], nW, 0.12), face(Y)); E();
  res.push(!g.S.carrying && on('q') && isOpen(nW, nZ) && isShut(Wv, nY)); note('block on cyan: ' + on('q'));
  // 9: out through the cyan gate, past the end of the railing, back in on the east side
  res.push(to([-0.9, 0, -H, -1.9], nZ, 0.5), to([0.45, 0, -H, -1.9], nZ, 0.2), to([0.45, 0, -1.6, -H], nW, 0.15)); note('w- east again');
  // 10: into the cage
  res.push(to([0.45, 1.3, 0, -H], nW, 0.12), B.goto(W.goal, 0.4, 600));
  return res; }
