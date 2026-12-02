// Carousel: ride the seat up out of the slice to the crate (z->w), bring the crate round to the violet
// plate (w->y pivots the wheel about the seat, y->-z swings the seat), then turn the axle (-z->x) and ride the carousel
// round in x-y (x->-y) to the beacon's ledge, whose door the crate now holds open.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], wheel = W.body('wheel'), seat = W.body('seat'), c = W.console('seat');
  const E = () => { B.release(); g.toggleEngage(); B.step(2); };
  const turn = (d) => { for (let k = 0; k < 600 && B.steer(d) < 0.999; k++) B.step(); B.release(); B.step(2); return dot(p.F, d) > 0.998; };
  const near = (q, tol) => Math.hypot(seat.c[0] - q[0], seat.c[1] - q[1], seat.c[2] - q[2], seat.c[3] - q[3]) < tol;
  // push the seat's marker onto axis a (shorthand for steering it there) and wait for the quarter turn
  const push = (a) => { c.marker = a.slice(); B.step(4); return B.wait(() => !wheel.mech.turning, 900); };
  const HW = 3.46, R = 3.4;               // where the seat sits when it is level with the hub
  // 1. aboard at the bottom of the wheel; take the seat's sphere
  res.push(B.goto([0, 0, 0, 0.1], 0.25, 600)); E(); res.push(g.S.engaged === c);
  // 2. marker up, z -> w: lifted out of the slice to the crate's ledge
  res.push(push(Wv), near([0, 0, R, HW], 0.05), p.ground === seat); note('lifted to +z');
  // 3. off, crate, back on
  E(); res.push(turn(Z), B.goto([0, 0, 6.2, 0], 0.12, 400), turn(Z)); E(); res.push(!!g.S.carrying);
  res.push(B.goto([0, 0, 3.4, 0], 0.25, 400)); E(); res.push(g.S.engaged === c);
  // 4. onto y: the wheel pivots about the seat's line
  res.push(push(Y), near([0, 0, R, HW], 0.05));
  // 5. onto -z: round through y-z to the plate's ledge
  res.push(push(neg(Z)), near([0, R, 0, HW], 0.05)); note('at the plate');
  // 6. the crate on the plate
  E(); res.push(turn(Y), B.goto([0, 6.05, 0, 0], 0.1, 400), turn(Y)); E(); res.push(!g.S.carrying, W.plate('g').on, B.wait(() => W.body('door').gate.k > 0.999, 300));
  // 7. back aboard: onto x, only the axle turns
  res.push(B.goto([0, 3.4, 0, 0], 0.25, 400)); E(); res.push(g.S.engaged === c, push(X), near([0, R, 0, HW], 0.05));
  // 8. onto -y: the carousel turn, in x-y, to the beacon's ledge
  res.push(push(neg(Y)), near([R, 0, 0, HW], 0.05)); note('at the beacon ledge');
  // 9. through the door
  E(); res.push(turn(X), B.goto([5.6, 0, 0, 0], 0.2, 400), B.goto(W.goal, 0.4, 600));
  return res; }
