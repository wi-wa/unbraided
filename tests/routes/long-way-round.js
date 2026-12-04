// Scripted walkthrough (see README.md). Only W, Space, the turn keys and E: face an axis, walk until a coordinate is reached.
(h) => { const { g, W, K, p, B, won, X, Y, Z, neg, note } = h;
  const res = [], on = (id) => W.plate(id).on, E = () => g.toggleEngage(), blk = W.blocks[0];
  const gate = (f) => W.gates.find((b) => f(b.c0)).gate, pinkDoor = gate((c) => c[2] < -3), orangeDoor = gate((c) => c[2] > 3);
  const walk = (T, v, max = 900) => { const k = T.findIndex((c) => c !== 0), s = T[k]; return B.face(T) && B.hold(['KeyW'], () => s * (p.pos[k] - v) >= 0, max); };
  const rest = (n = 40) => { B.release(); B.step(n); return true; };
  const at = () => p.pos.slice(0, 4).map((v) => v.toFixed(2)).join(',');
  const bat = () => blk.c.slice(0, 4).map((v) => v.toFixed(2)).join(',');
  // 1. the block, carried east to the wall
  res.push(walk(X, -0.7)); rest(10); E(); res.push(!!g.S.carrying);
  res.push(walk(X, 4.6)); B.hold(['KeyW'], () => false, 60); rest(10); note('against the wall ' + at());
  // 2. J by the wall: the arm to the south lane (its door is shut)
  res.push(B.face(neg(Z)), pinkDoor.k < 0.05, B.face(X));
  // 3. through the slot onto the pink plate
  E(); rest(50); res.push(!g.S.carrying && on('p') && pinkDoor.k > 0.95); note('block through the slot at ' + bat());
  // 4. round by the south lane
  res.push(walk(neg(X), 4.7), walk(neg(Z), -5.0), walk(X, 9.0), walk(Z, 0), walk(neg(X), 7.55)); rest(10); note('past the wall ' + at());
  // 5. take the block off the plate; the pink door shuts
  E(); rest(50); res.push(!!g.S.carrying && pinkDoor.k < 0.05);
  // 6. onto the orange plate (with the block still in hand)
  res.push(walk(X, 12.0)); rest(10); res.push(on('t')); note('on the orange plate');
  // Try the advertised east turn. The shutter drops on the return lane.
  res.push(walk(X,29.8), walk(Z,5), walk(neg(X),11.0), orangeDoor.k < 0.01);
  res.push(walk(X,29.8), walk(neg(Z),0), walk(neg(X),12.0)); rest(12);
  // 8-9. Ø: the stub; hop to the north lane, Ø again, west to the foot of the terrace, set the block down
  res.push(walk(Z, 2.8), B.advance(() => p.grounded && p.pos[2] > 4.4, 300)); note('on the north lane ' + at());
  res.push(walk(neg(X), 10.90)); rest(10); E(); rest(20); res.push(!g.S.carrying && blk.c[3] < 0.5 && blk.c[0] > 8.6); note('block at the foot ' + bat());
  // ...and hop back to the orange plate, and wait there until the door has long shut
  res.push(walk(X, 12.0), walk(neg(Z), 4.5), B.advance(() => p.grounded && p.pos[2] < 3.0, 300), walk(neg(Z), 0.0)); rest(30);
  res.push(on('t')); B.wait(() => orangeDoor.k > 0.99, 120); note('back on the orange plate ' + at());
  // 10. the run: Ø, stub, hop, Ø, onto the block, up, through the door
  const t0 = g.S.levelTime;
  res.push(walk(Z, 2.8), B.advance(() => p.grounded && p.pos[2] > 4.4, 300), B.face(neg(X)));
  res.push(B.advance(() => p.grounded && p.pos[3] > 1.55, 500)); note('on the terrace after ' + (g.S.levelTime - t0).toFixed(1) + ' s, door ' + orangeDoor.k.toFixed(2));
  res.push(walk(neg(X), 5.8) || won()); note('through the door after ' + (g.S.levelTime - t0).toFixed(1) + ' s');
  // 11. the beacon
  res.push(won() || B.goto(W.goal, 0.4, 600)); return res; }
