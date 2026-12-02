// Now You See It: ride the slider to the pier, look both ways along z at the fork, fetch the crate with
// the +z lift, ride the other lift into the beacon's slice, go round the wall on the long deck, pass the
// screen while it is away, and climb onto the crate and up to the beacon.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [];
  const S1 = W.body('slider'), [L1, L2] = W.bodies.filter((b) => b.name === 'lift'), D = W.body('long deck'), scr = W.body('screen');
  const E = () => { B.release(); g.toggleEngage(); B.step(2); };
  const turn = (d) => { for (let k = 0; k < 600 && B.steer(d) < 0.999; k++) B.step(); B.release(); B.step(2); return dot(p.F, d) > 0.998; };
  // a deck is berthed at z when it has been there a moment (so it is not just passing)
  const at = (b, z) => { let n = 0; return () => { n = Math.abs(b.c[2] - z) < 0.01 ? n + 1 : 0; return n > 6; }; };
  // 1. the mustard slider, from in front of you to the pier
  res.push(B.goto([1.5, 0, 0, 0], 0.15), B.wait(at(S1, 0), 1200), B.goto([3.3, 0, 0, 0], 0.3, 300));
  res.push(B.wait(at(S1, 6.5), 900), B.goto([5.4, 0, 6.5, 0], 0.3, 300));
  // 2-3. at the end of the pier, look both ways along z
  res.push(B.goto([10.6, 0.45, 6.5, 0], 0.15, 900), turn(Z)); note('facing +z: the lift runs to the crate');
  res.push(turn(neg(Z))); note('facing -z: the other runs into the beacon slice');
  res.push(turn(Z));
  // board the +z lift
  res.push(B.wait(() => L1.c[2] > 8, 1000));  // board at the beginning of its next stop
  res.push(B.wait(at(L1, 6.5), 1200), B.goto([10.6, 2.1, 6.5, 0], 0.3, 300));
  // 4. the crate
  res.push(B.wait(at(L1, 13.0), 900), B.goto([10.6, 2.1, 14.6, 0], 0.15, 300)); E(); res.push(!!g.S.carrying);
  // 5. back to the pier
  res.push(turn(neg(Z)), B.wait(at(L1, 13.0), 1200), B.goto([10.6, 2.1, 13.0, 0], 0.3, 300), B.wait(at(L1, 6.5), 900), B.goto([10.6, 0.4, 6.5, 0], 0.2, 300));
  // 6. the other lift, into the beacon's slice
  res.push(B.wait(at(L2, 6.5), 1200), B.goto([10.6, 2.1, 6.5, 0], 0.3, 300), B.wait(at(L2, 0), 900), B.goto([10.6, 2.1, -2.0, 0], 0.3, 300), B.goto([10.6, 0, -1.9, 0], 0.25, 300), B.goto([10.6, 0, 0, 0], 0.25, 300), B.goto([14.6, 0, 0, 0], 0.3, 900));
  note('on the landing with the crate');
  // 7. board the long deck's near end while it is in the slot
  res.push(B.goto([15.6, 0, 0, 0], 0.15, 300), turn(X), B.wait(at(D, 0), 1200), B.goto([16.9, 0, 0, 0], 0.2, 300));
  // 8. out of the slice: walk to the far end
  res.push(B.wait(at(D, -6.5), 900), B.goto([21.0, 0, -6.5, 0], 0.25, 300));
  // 9. back into the slice, beyond the wall
  res.push(B.wait(at(D, 0), 900), B.goto([23.0, 0, 0, 0], 0.3, 300)); note('past the wall');
  // 10. the screen
  res.push(B.goto([25.4, 0, 0, 0], 0.15, 300), turn(X), B.wait(() => scr.c[2] > 2.79, 900), B.goto([29.2, 0, 0, 0], 0.2, 300));
  // 11. the crate at the foot of the terrace, then up
  res.push(B.goto([29.05, 0, 0, 0], 0.1, 300), turn(X)); E(); res.push(!g.S.carrying);
  res.push(B.advance(() => won() || (p.grounded && p.pos[3] > 1.5), 400), B.goto(W.goal, 0.4, 600));
  return res; }
