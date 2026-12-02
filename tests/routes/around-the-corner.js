// Scripted walkthrough (see README.md). Only W, the turn keys and E: face an axis, walk until a coordinate is reached.
(h) => { const { g, W, K, p, B, won, X, Y, Z, neg, note } = h;
  const res = [], door = W.gates[0].gate, on = (id) => W.plate(id).on, E = () => g.toggleEngage(), blk = W.blocks[0];
  const walk = (T, v, max = 900) => { const k = T.findIndex((c) => c !== 0), s = T[k]; return B.face(T) && B.hold(['KeyW'], () => s * (p.pos[k] - v) >= 0, max); };
  const rest = (n = 40) => { B.release(); B.step(n); return true; };
  const at = () => p.pos.slice(0, 3).map((v) => v.toFixed(2)).join(',');
  // 1-2. look along -z from the start (the block's deck), then back
  res.push(B.face(neg(Z)), B.face(X));
  // 3. to the end of the walkway, Ø along +z to the north deck
  res.push(walk(X, 8.0), walk(Z, 7.2)); note('north deck ' + at());
  // 4-5. east along the lane, J down the spur to the island: the plate lifts the door only while stood on
  res.push(walk(X, 13.5), walk(neg(Z), 0.0)); rest(); res.push(on('p') && door.k > 0.95); note('on the island plate, door ' + door.k.toFixed(2));
  res.push(walk(Z, 7.2)); rest(); res.push(!on('p') && door.k < 0.05);
  // 6. back to the junction, J along -z, west to the block
  res.push(walk(neg(X), 8.0), walk(neg(Z), -7.2), walk(neg(X), 0.95)); rest(10); note('by the block ' + at());
  // 7. pick it up
  E(); res.push(!!g.S.carrying);
  // 8. round to the island with it
  res.push(walk(X, 8.0), walk(Z, 7.2), walk(X, 13.5), walk(neg(Z), 1.0), !!g.S.carrying); rest(10);
  // 9. set it on the plate
  E(); rest(60); res.push(!g.S.carrying && on('p') && door.k > 0.95); note('block on the plate at ' + blk.c.slice(0, 3).map((v) => v.toFixed(2)));
  // 10. up the spur, east through the door
  res.push(walk(Z, 7.2), walk(X, 21.2)); note('past the door ' + at());
  // 11. J down into the court, to the beacon
  res.push(walk(neg(Z), 1.0) || won()); res.push(won() || B.goto(W.goal, 0.4, 600)); return res; }
