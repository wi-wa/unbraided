// Ferries: call the violet ferry and ride it home; load the crate onto the pink plate on the cargo ferry
// (the gangway holds out while it crosses), cross, unload it at the far hatch, send the teal raft out
// after calling the slant ferry with the crate. Board its passenger plate, ride round the gatehouse and cross the raft.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [];
  const vf = W.body('violet ferry'), cargo = W.body('cargo ferry'), gang = W.body('gangway'), raft = W.body('raft'), slant = W.body('slant ferry');
  const on = (id) => W.plate(id).on, E = () => { B.release(); g.toggleEngage(); B.step(2); };
  const turn = (d) => { for (let k = 0; k < 600 && B.steer(d) < 0.999; k++) B.step(); B.release(); B.step(2); return dot(p.F, d) > 0.998; };
  // 1. call the violet ferry, step aboard: it goes home with you
  res.push(B.goto([1.65, 0, 0, 0], 0.12), B.wait(() => vf.gate.k > 0.999, 600));
  res.push(B.goto([3.6, 0, 0, 0], 0.3, 300), B.wait(() => vf.gate.k < 0.001, 600), B.goto([10.95, 0.2, 0, 0], 0.3, 300));
  // 2. the crate
  res.push(B.goto([13.0, 0.4, 0, 0], 0.15, 300)); E(); res.push(!!g.S.carrying);
  // 3. through the hatch onto the pink plate riding the cargo ferry: the gangway runs out
  res.push(B.goto([15.1, 1.0, 0, 0], 0.2, 900), B.goto([15.1, 5.15, 0, 0], 0.12, 900), turn(Y), B.wait(() => cargo.c[0] < 15.11, 1500));
  E(); B.step(20); res.push(!g.S.carrying, on('p2'), B.wait(() => gang.gate.k > 0.999, 600));
  note('crate on the cargo ferry, gangway out');
  // 4. cross the gangway while the crate crosses on the ferry
  res.push(B.goto([15.9, -1.0, 0, 0], 0.2, 900), B.goto([22.1, -1.0, 0, 0], 0.25, 900));
  // 5. lift the crate off at the far hatch
  res.push(B.goto([22.7, 1.4, 0, 0], 0.2, 900), B.goto([22.7, 5.15, 0, 0], 0.12, 900), turn(Y), B.wait(() => cargo.c[0] > 22.69, 1500));
  E(); B.step(20); res.push(!!g.S.carrying);
  // Call with the crate before loading the raft. The player alone cannot summon it.
  res.push(B.goto([23.2,1.6,0,0],0.12),turn(neg(Y)),slant.gate.k < 0.01);
  E(); res.push(on('call'), B.wait(() => slant.gate.k > 0.999,400));
  E(); res.push(!!g.S.carrying);
  // 6. set it on the raft's own plate: the raft waits for a passenger
  res.push(B.goto([22.7, 1.4, 0, 0], 0.2, 900), B.goto([25.9, 1.3, 0, 0], 0.12, 900), turn(neg(Y)));
  E(); B.step(20); res.push(!g.S.carrying, on('t'), raft.gate.k < 0.01);
  note('crate ready; passenger still required');
  // 7. face z at the quay's edge: the slanting ferry berths there
  res.push(B.goto([23.0, 0, 1.15, 0], 0.15, 900), turn(Z), B.wait(() => slant.c[2] < 2.56, 1500), B.goto([23.0, 0, 2.55, 0], 0.25, 300));
  // 8. ride it round the gatehouse; face x again at the far berth
  res.push(on('passenger'), B.wait(() => slant.c[2] > 6.94, 1500), B.wait(() => raft.gate.k > 0.999,600), turn(X), B.goto([28.0, 0, 6.95, 0], 0.25, 600));
  note('on the catwalk');
  // 9. east, then -z along the plank
  res.push(B.goto([33.4, 0, 6.95, 0], 0.2, 900), turn(neg(Z)), B.goto([33.4, 0, 2.3, 0], 0.2, 900));
  // 10. over the parked raft to the beacon
  res.push(B.goto([33.4, 0, -2.3, 0], 0.2, 900), B.goto(W.goal, 0.4, 600));
  return res; }
