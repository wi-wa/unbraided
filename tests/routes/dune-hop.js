// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
// Only W, K / L, Space and E are used: face an axis, walk until a coordinate is reached.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  const res = [], gate = W.gates[0].gate, on = (id) => W.plate(id).on, E = () => g.toggleEngage(), blk = W.blocks[0];
  // face the axis direction T and walk until the coordinate along it reaches v
  const walk = (T, v, max = 900) => { const k = T.findIndex((c) => c !== 0), s = T[k]; return B.face(T) && B.hold(['KeyW'], () => s * (p.pos[k] - v) >= 0, max); };
  const rest = (n = 50) => { B.release(); B.step(n); return true; };
  // 1. the plate on the path lifts the gate only while you stand on it
  res.push(walk(neg(Y), 0.05), walk(X, 4.9)); rest(); res.push(on('a') && gate.k > 0.95); note('on the plate, gate ' + gate.k.toFixed(2));
  res.push(walk(neg(X), 3.6)); rest(70); res.push(!on('a') && gate.k < 0.05);
  // 2. turn left, over the gap onto the stone
  res.push(walk(X, 4.0), B.face(neg(Y)), B.advance(() => p.grounded && p.pos[1] < -5.3 && p.pos[3] > 0.45, 500)); rest(10); note('on the stone');
  // 3. pick the block up and jump back
  E(); res.push(!!g.S.carrying);
  res.push(B.face(Y), B.advance(() => p.grounded && p.pos[1] > -3.0 && p.pos[3] < 0.1, 500), !!g.S.carrying); note('back with the block');
  // 4. set it on the plate on the path: the gate stays up
  res.push(walk(Y, -0.2), B.face(X)); rest(10); E(); rest(70);
  res.push(!g.S.carrying && on('a') && gate.k > 0.95); note('block on the path plate, at ' + blk.c.slice(0, 2).map((v) => v.toFixed(2)));
  // 5. walk in (round the block); the terrace is too high
  res.push(walk(Y, 1.0), walk(X, 6.4), walk(neg(Y), 0.2), walk(X, 11.0)); rest(10); note('in the garden');
  // 7. back out; move the block from the path into the arch
  res.push(walk(neg(X), 6.6), walk(Y, 0.95), walk(neg(X), 5.2), B.face(neg(Y))); rest(10); E(); res.push(!!g.S.carrying); rest(70); res.push(gate.k < 0.05);
  res.push(walk(Y, 2.6), walk(X, 7.6, 200) || p.pos[0] > 7.3); rest(10); E(); rest(70);
  res.push(!g.S.carrying && on('w') && gate.k > 0.95); note('block under the arch, at ' + blk.c.slice(0, 2).map((v) => v.toFixed(2)));
  // 8. in through the gate, and take it out of the arch from the inside
  res.push(walk(neg(X), 6.9), walk(neg(Y), 0.2), walk(X, 9.6), walk(Y, 2.6), walk(neg(X), 8.0, 200) || p.pos[0] < 9.2); rest(10); note("at the arch, inside, x " + p.pos[0].toFixed(2)); E();
  res.push(!!g.S.carrying); rest(70); res.push(gate.k < 0.05); note('took it from the inside');
  // 9. set it at the foot of the terrace
  res.push(walk(X, 9.6), walk(neg(Y), 0.9), walk(X, 11.2)); rest(10); E(); rest(20); res.push(!g.S.carrying); note('block at the foot, at ' + blk.c.slice(0, 2).map((v) => v.toFixed(2)));
  // 10. onto the block, and from its top onto the terrace
  res.push(B.advance(() => p.grounded && p.pos[3] > 1.55 && p.pos[0] > 13.3, 500)); note('on the terrace');
  // 11. the beacon
  res.push(walk(X, 15.2) || won()); res.push(won() || B.goto(W.goal, 0.4, 600)); return res; }
