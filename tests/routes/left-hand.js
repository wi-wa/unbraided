// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], E = () => { g.toggleEngage(); B.step(30); }, on = (id) => W.plate(id).on;
  const r1 = (v) => v.map((x) => Math.round(x));
  // quarter turns, as a player presses them: L right, K left, Ø (Semicolon) forward into the hidden direction, J back out of it
  const MOVES = { KeyL: ([F, R, A]) => [R, neg(F), A], KeyK: ([F, R, A]) => [neg(R), F, A],
    Semicolon: ([F, R, A]) => [A, R, neg(F)], KeyJ: ([F, R, A]) => [neg(A), R, F] };
  const same = (a, b) => dot(a, b) > 0.99;
  // the shortest run of quarter turns that leaves you facing F with your right hand along R
  const plan = (F, R) => { let front = [[[r1(p.F), r1(p.R), r1(p.A)], []]];
    for (let d = 0; d < 6; d++) { const next = [];
      for (const [s, keys] of front) { if (same(s[0], F) && same(s[1], R)) return keys; for (const k in MOVES) next.push([MOVES[k](s), keys.concat(k)]); }
      front = next; } return null; };
  const turnTo = (F, R) => { const keys = plan(F, R); if (!keys) return false;
    for (const k of keys) { const want = MOVES[k]([r1(p.F), r1(p.R), r1(p.A)])[0];
      // hold the key until you face the way you want, or as near as that turn gets you
      let best = -2; for (let i = 0; i < 300; i++) { K[k] = true; B.step(1); const d = dot(p.F, want); if (d > 0.9995 || (best > 0.9 && d < best - 1e-6)) break; best = Math.max(best, d); }
      B.release(); B.step(6); }
    note('turned ' + keys.join(' ')); return dot(p.F, F) > 0.99 && dot(p.R, R) > 0.99; };
  // 1. the key
  res.push(B.goto([-2.4, -0.8, 0, 0], 0.15), B.face(X)); E(); res.push(!!g.S.carrying);
  // 2, 3. the pink slot wants the thumb on the left: half a turn, half a turn through the hidden direction
  res.push(B.goto([2.05, -0.75, 0, 0], 0.15), B.face(X), turnTo(X, neg(Y)));
  B.hold(['KeyW'], () => false, 20); E(); res.push(!g.S.carrying && on('a')); note('pink ' + on('a'));
  // 4. through the pink door, and the key out of the slot from the other side
  B.step(40); res.push(B.goto([2.0, 0.8, 0, 0], 0.15), B.face(X), B.hold(['KeyW'], () => p.pos[0] > 4.1, 200), B.goto([4.1, -0.75, 0, 0], 0.15), B.face(neg(X))); E(); res.push(!!g.S.carrying);
  // 5, 6, 7. the mint slot: thumb into the hidden direction, still facing the slot
  res.push(B.goto([9.05, -0.75, 0, 0], 0.15), B.face(X), turnTo(X, Z));
  B.hold(['KeyW'], () => false, 20); E(); res.push(!g.S.carrying && on('b')); note('mint ' + on('b'));
  B.step(40); res.push(B.goto([9.0, 0.8, 0, 0], 0.15), B.face(X), B.hold(['KeyW'], () => p.pos[0] > 11.1, 200), B.goto([11.1, -0.75, 0, 0], 0.15), B.face(neg(X))); E(); res.push(!!g.S.carrying);
  // 8, 9, 10. the violet wall is in the hidden direction: face it with the right hand toward -x
  res.push(B.face(X), B.hold(['KeyW'], () => p.pos[0] > 12.25, 200), turnTo(Z, neg(X)), B.hold(['KeyW'], () => p.pos[2] > 5.3, 400));
  B.hold(['KeyW'], () => false, 30); E(); res.push(!g.S.carrying && on('c')); note('violet ' + on('c'));
  // 11. the beacon
  B.step(40); res.push(B.goto([12.3, 0.8, 5.3, 0], 0.15), B.face(Z), B.hold(['KeyW'], () => p.pos[2] > 7.4, 200), B.goto(W.goal, 0.4, 900));
  return res; }
