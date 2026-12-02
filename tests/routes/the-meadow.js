(h) => {
  const { g, W, p, B, won, X, Y, Z, neg, note } = h;
  const res = [], on = id => W.plate(id).on, E = () => g.toggleEngage();
  let origin = [0,0,0];
  const walk = (T, v, max = 900) => {
    const k = T.findIndex(c => c !== 0);
    return B.face(T) && B.hold(['KeyW'], () => T[k]*(p.pos[k]-origin[k]-v) >= 0, max);
  };
  const rest = (n = 50) => { B.release(); B.step(n); };
  const at = () => p.pos.slice(0,3).map(v => v.toFixed(2)).join(',');
  {
    const gate = W.gates[0].gate, blk = W.blocks[0];
    // The plate on the path lifts the gate only while you stand on it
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
    res.push(walk(Y, 2.6), walk(X, 6.72, 200)); rest(10); E(); rest(70);
    res.push(!g.S.carrying && on('w') && gate.k > 0.95); note('block under the arch, at ' + blk.c.slice(0, 2).map((v) => v.toFixed(2)));
    // 8. in through the gate, and take it out of the arch from the inside
    res.push(walk(neg(X), 6.9), walk(neg(Y), 0.2), walk(X, 9.6), walk(Y, 2.6), walk(neg(X), 8.0, 200) || p.pos[0] < 9.2); rest(10); note("at the arch, inside, x " + p.pos[0].toFixed(2)); E();
    res.push(!!g.S.carrying); rest(70); res.push(gate.k < 0.05); note('took it from the inside');
    // 9. set it at the foot of the terrace
    res.push(walk(X, 9.6), walk(neg(Y), 0.9), walk(X, 10.65)); rest(10); E(); rest(20); res.push(!g.S.carrying); note('block at the foot, at ' + blk.c.slice(0, 2).map((v) => v.toFixed(2)));
    // 10. onto the block, and from its top onto the terrace
    res.push(B.advance(() => p.grounded && p.pos[3] > 1.55 && p.pos[0] > 13.3, 500)); note('on the terrace');
    res.push(walk(X,23)); rest();
  }
  origin = [23,0,0];
  {
    const door = W.gates[1].gate, blk = W.blocks[1];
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
    res.push(walk(X, 8.0), walk(Z, 7.2), walk(X, 13.5), walk(neg(Z), 1.55), !!g.S.carrying); rest(10);
    // 9. set it on the plate
    E(); rest(60); res.push(!g.S.carrying && on('p') && door.k > 0.95); note('block on the plate at ' + blk.c.slice(0, 3).map((v) => v.toFixed(2)));
    // 10. up the spur, east through the door
    res.push(walk(Z, 7.2), walk(X, 21.2)); note('past the door ' + at());
    res.push(walk(neg(Z),0), walk(Y,9));
  }
  origin = [44,9,0];
  {
    const [pink,inn,out] = W.gates.slice(2).map(b => b.gate), blk = W.blocks[2];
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
    B.goto([43.3, 8.25, 0, 0], 0.10); B.face(X); E(); rest(50); res.push(!g.S.carrying && on('h') && pink.k > 0.95); note('block at ' + blk.c.slice(0, 3).map((v) => v.toFixed(2)));
    // 11. through the door to the beacon
    res.push(walk(Y, 0.1) && (walk(X, 8.0) || won())); res.push(won() || B.goto(W.goal, 0.4, 600));
  }
  return res;
}
