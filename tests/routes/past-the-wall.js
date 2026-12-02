// Past the Wall: board the ferry with the block aboard; ride round the wall's end; block onto the orange plate;
// back through the door; the other block onto the pink plate; through the door again; into the cage.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], FY = 3.5, X0 = 2.1, X1 = 5.3, f = W.body('ferry');
  const settle = () => B.wait(() => len(sub(p.vel, f === p.ground ? f.vel : [0, 0, 0, 0])) < 0.05, 90);
  const E = () => { settle(); g.toggleEngage(); B.step(30); };
  const berth = (x) => Math.abs(f.c[0] - x) < 0.02 && Math.abs(f.c[2]) < 0.02;
  // 1. to the edge of the court by the near berth; wait for the ferry there; step aboard behind the block
  res.push(B.goto([X0 - 0.4, 1.9, 0, 0], 0.15), B.wait(() => berth(X0), 2400));
  res.push(B.goto([X0 - 0.45, FY, 0, 0], 0.15), p.ground === f); note('aboard');
  // 2. ride round the wall's end to the far berth
  res.push(B.wait(() => f.c[2] > 4, 900), B.wait(() => berth(X1), 1800), p.ground === f); note('at the far berth');
  // 3. the block off the ferry
  B.face(X); E(); res.push(!!g.S.carrying);
  // 4. onto the orange plate: the door opens
  res.push(B.goto([5.0, -0.5, 0, 0], 0.12)); B.face(neg(Y)); E();
  res.push(!g.S.carrying, W.plate('orange').on, B.wait(() => W.body('door').gate.k > 0.99, 120)); note('door open');
  // Step along the hidden direction before crossing the guarded yard.
  res.push(B.goto([5.0,-0.5,-0.72,0], 0.1));
  // 5. back through the door
  res.push(B.goto([4.7, 0, 0, 0], 0.12), B.goto([2.6, 0, 0, 0], 0.15)); note('through the door');
  // 6. the other block
  res.push(B.goto([-0.75, 1.5, 0, 0], 0.12)); B.face(neg(X)); E(); res.push(!!g.S.carrying);
  // 7. onto the pink plate: the cage opens and the ferry goes home
  res.push(B.goto([0.6, -0.55, 0, 0], 0.12)); B.face(neg(Y)); E();
  res.push(!g.S.carrying, W.plate('pink').on, B.wait(() => W.body('cage door').gate.k > 0.99, 120)); note('cage open');
  // 8. through the door again, 9. into the cage
  res.push(B.goto([2.6, 0, 0, 0], 0.15), B.goto([4.7, 0, 0, 0], 0.12), B.goto([7.0, 0, 0, 0], 0.15), B.goto(W.goal, 0.4, 600));
  return res; }
