// Three Walls: round the first wall; along the keep's hidden side to its doorway; out of the closet by the alley;
// into the block room, block out through the hatch; block into the middle vault's hatch; round to the pink door;
// take the block back through the hatch from inside; block on the mint plate; in to the beacon.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const KX = 17, res = [];
  // walk like a player: face an axis (turn close, let go, it settles onto it), then hold W until you are there. No steering.
  const face = (T) => B.face(T) || B.face(T) || B.face(T);
  const settle = () => B.wait(() => len(p.vel) < 0.03, 90);
  const to = (axis, v, tol = 0.06, max = 900) => { const s = Math.sign(v - p.pos[axis]) || 1, T = [0, 0, 0, 0]; T[axis] = s;
    if (Math.abs(v - p.pos[axis]) < tol) return true;
    if (!face(T)) return false;
    B.hold(['KeyW'], () => (v - p.pos[axis]) * s < 0.25, max); settle();                       // let go a step early: you slide to a stop
    for (let k = 0; k < 40 && (v - p.pos[axis]) * s > tol; k++) { B.hold(['KeyW'], () => false, 2); settle(); }
    return Math.abs(v - p.pos[axis]) < 0.3; };
  const x = (v, tol) => to(0, v, tol), y = (v, tol) => to(1, v, tol), z = (v, tol) => to(2, v, tol);
  const E = () => { settle(); g.toggleEngage(); B.step(45); }, on = (id) => W.plate(id).on, door = (name) => W.body(name).gate.k;
  const push = (T, n = 50) => { face(T); B.hold(['KeyW'], () => false, n); settle(); };      // walk up against a wall
  // 1. the first wall: out along +z, past its end, back to z = 0
  res.push(x(1.6), z(4.4), x(6.3), z(0.3)); note('past the first wall');
  // 2. the keep: its front is a wall; a deck runs along -z and then along the keep's hidden side
  res.push(B.wait(() => W.enemies[0].c[1] < -0.8, 1100));
  res.push(x(8.6), x(10.6), z(-2.55), face(neg(Z)), B.wait(() => W.enemies[1].c[0] > 11.92,900), z(-7.45), x(KX), z(-5.5)); note('in the closet');
  // 3. the closet is the end of an alley: out at its +x end
  res.push(z(-4.85), face(Y), face(X), x(KX + 3.95)); note('out of the alley');
  // 4. round the end of the right-hand wall, in at the orange door, and lift the block
  res.push(door('orange door') > 0.99, y(4.3), x(KX + 1.0)); E(); res.push(!!g.S.carrying, B.wait(() => door('orange door') < 0.01, 120)); note('block; the door is shut');
  // 5. the block goes out by the hatch: onto the orange plate in it
  res.push(x(KX), y(3.85)); face(neg(Y)); E(); res.push(!g.S.carrying, on('slot'), B.wait(() => door('orange door') > 0.99, 120)); note('in the hatch, door open ' + door('orange door').toFixed(2));
  // ... and you by the door, back round into the closet
  res.push(y(4.3), x(KX + 3.95), y(0), x(KX)); push(Y); E(); res.push(!!g.S.carrying); note('block, from the closet');
  // 6. into the front hatch, onto the pink plate
  res.push(y(0), z(-4.8)); face(Z); E(); res.push(!g.S.carrying, on('pink'), B.wait(() => door('pink door') > 0.99, 120)); note('pink ' + on('pink'));
  // 7. out of the alley and round the middle vault to its far side
  res.push(z(-4.85), x(KX + 4.0), z(-2.4), face(Z), B.wait(() => W.enemies[2].c[0] > 22.15,900), z(4.25), x(KX), z(2.1)); note('in the middle vault');
  // 8. round the inner vault to its -z side
  res.push(y(2.075), z(-2.2), y(0)); note('behind the inner vault; mint door ' + door('mint door').toFixed(2));
  // 9. the block, from this side of the hatch
  push(neg(Z)); E(); res.push(!!g.S.carrying, !on('pink')); note('block again; pink ' + on('pink'));
  // 10. onto the mint plate
  res.push(z(-2.3), y(-0.7)); face(neg(Y)); E(); res.push(!g.S.carrying, on('mint'), B.wait(() => door('mint door') > 0.99, 120)); note('mint ' + on('mint'));
  // 11. in to the beacon
  res.push(y(0), face(Z), B.hold(['KeyW'], won, 400));
  return res; }
