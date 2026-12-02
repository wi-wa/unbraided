// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], RB = 2.8, L = 5, TOP = -2.6, UND = -3.0, PI = Math.PI;
  const E = () => { g.toggleEngage(); B.step(20); }, on = (id) => W.plate(id).on;
  // where you are in the band's own terms, and which way "along" and "across" point there
  const band = () => { const x = p.pos[0], w = p.pos[3]; let u, eu, rr;
    if (x > L) { const f = Math.atan2(w, x - L); u = 2 * L + RB * (f + PI / 2); eu = [-Math.sin(f), 0, 0, Math.cos(f)]; rr = Math.hypot(x - L, w) - RB; }
    else if (x < -L) { const f = Math.atan2(-(x + L), w); u = 4 * L + PI * RB + RB * f; eu = [-Math.cos(f), 0, 0, -Math.sin(f)]; rr = Math.hypot(x + L, w) - RB; }
    else if (w < 0) { u = x + L; eu = [1, 0, 0, 0]; rr = -w - RB; }
    else { u = 2 * L + PI * RB + (L - x); eu = [-1, 0, 0, 0]; rr = w - RB; }
    const k = Math.max(0, Math.min(1, (u - (2 * L + PI * RB)) / (2 * L))), a = PI * k * k * (3 - 2 * k), c = Math.cos(a), s = Math.sin(a);
    return { u, eu, v: -rr * s + p.pos[1] * c, ev: [0, c, 0, x >= -L && x <= L && w > 0 ? -s : 0] }; };
  // walk on along the band, holding a line `across(u)` off its middle
  const lap = (across, pred, max = 3000) => B.follow(() => { const b = band(); return add(add(b.eu, b.ev, 1.5 * (across(b.u) - b.v)), Z, -1.5 * (p.pos[2] + 0.3)); }, pred, max);

  // 2. the block, and over the rolled edge to the other face
  res.push(B.goto([1.1, -0.5, 0.2, TOP], 0.25)); E(); res.push(!!g.S.carrying);
  res.push(B.goto([1.2, 0.5, 0, TOP], 0.2), B.face(Y, 0.995));
  res.push(B.hold(['KeyW'], () => dot(p.U, Wv) < -0.98 && p.pos[1] < 0.6, 600)); note('underneath');
  // 3. through the grille onto the violet plate
  res.push(B.goto([-1.02, 0.35, -0.1, UND], 0.12), B.face(neg(X), 0.995)); E(); res.push(!g.S.carrying && on('v')); note('violet ' + on('v'));
  // 4. the hoop is shut: walk on, right round, and come out on top behind the cage
  res.push(lap((u) => (u > 28 ? -0.85 : 0), () => dot(p.U, Wv) > 0.98 && p.pos[0] > -4.9 && p.pos[0] < -4.5 && p.pos[3] > -2.7)); note('on top again');
  // 5, 6. past the cage, through the violet gate, and round once more: under the floor, beyond the grille
  res.push(lap((u) => (u < 3.6 ? 0.85 : 0), () => dot(p.U, Wv) < -0.98 && p.pos[0] > -4.8 && p.pos[0] < -4.2 && p.pos[3] < -2.9, 4000)); note('underneath again');
  // 7, 8. the block off the violet plate and onto the pink one
  res.push(B.goto([-2.9, 0.15, 0, UND], 0.2)); E(); res.push(!!g.S.carrying && !on('v'));
  res.push(B.goto([-3.95, -0.6, 0.3, UND], 0.15), B.face(X, 0.995)); E(); res.push(!g.S.carrying && on('q')); note('pink ' + on('q'));
  B.step(60);
  // 9. the other rolled edge, in the hidden direction
  res.push(B.goto([-3.6, 0.35, 0.3, UND], 0.2), B.goto([-2.2, 0, 0.45, UND], 0.2), B.face(Z, 0.995));   // round the block, not over it
  res.push(B.hold(['KeyW'], () => dot(p.U, Wv) > 0.98 && p.pos[2] < 0.7, 600)); note('on top');
  // 10. into the cage
  res.push(B.goto([-2.85, -0.66, 0, TOP], 0.2), B.goto(W.goal, 0.4, 900));
  return res; }
