// Scripted walkthrough (see README.md). Only W, the turn keys and E: face an axis, walk until a coordinate is reached.
(h) => { const { g, W, K, p, B, won, X, Y, Z, neg, note } = h;
  const res = [], on = (id) => W.plate(id).on, E = () => g.toggleEngage(), blk = W.blocks[0];
  // the doors, told apart by where they stand: pink (home), mint on the way in (north), mint on the way out (west)
  const gate = (f) => W.gates.find((b) => f(b.c0)).gate, pink = gate((c) => c[0] > 4), inn = gate((c) => c[1] > 3 && c[1] < 4.5), out = gate((c) => c[0] < -2);
  const walk = (T, v, max = 900) => { const k = T.findIndex((c) => c !== 0), s = T[k]; return B.face(T) && B.hold(['KeyW'], () => s * (p.pos[k] - v) >= 0, max); };
  const rest = (n = 40) => { B.release(); B.step(n); return true; };
  const at = () => p.pos.slice(0, 3).map((v) => v.toFixed(2)).join(',');
  // 1. the plate holds the door only while stood on
  res.push(walk(neg(Y), -0.75), walk(X, 0.8)); rest(); res.push(on('h') && pink.k > 0.95); res.push(walk(neg(X), -0.6), walk(Y, 0)); rest(); res.push(!on('h') && pink.k < 0.05);
  // 2-3. the lane behind: west, +y, +z (Ø), then toward +x: the way-out door, shut, the block beyond it
  res.push(walk(neg(X), -7.2), walk(Y, 10.0), walk(Z, 7.0), walk(X, -3.3)); rest(); res.push(out.k < 0.05 && inn.k > 0.95); note('at the shut door, from outside ' + at());
  // 4. back home the same way
  res.push(walk(neg(X), -7.2), walk(neg(Z), 0), walk(neg(Y), 0), walk(X, -0.5)); note('home ' + at());
  // 5. Ø: north, then L: along +y through the open door onto the island
  res.push(walk(Z, 7.0), walk(Y, 9.2)); rest(10); note('on the island ' + at());
  // 6. lift the block: the doors change over
  E(); rest(60); res.push(!!g.S.carrying && inn.k < 0.05 && out.k > 0.95);
  // 7-9. out to the west, -z, -y, +x into the start from behind
  res.push(walk(neg(X), -7.2), walk(neg(Z), 0), walk(neg(Y), 0), walk(X, -0.4), walk(neg(Y), -0.75), walk(X, -0.15), !!g.S.carrying); rest(10); note('home with the block ' + at());
  // 10. on the plate
  E(); rest(50); res.push(!g.S.carrying && on('h') && pink.k > 0.95); note('block at ' + blk.c.slice(0, 3).map((v) => v.toFixed(2)));
  // 11. through the door to the beacon
  res.push(walk(Y, 0.1) && (walk(X, 8.0) || won())); res.push(won() || B.goto(W.goal, 0.4, 600)); return res; }
