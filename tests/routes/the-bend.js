// The Bend: north road to the lookout; block; diagonal jump onto the ring; down the ring; block on teal;
// back by the south road; north road again; diagonal jump; up the ring; across the bridge.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  const res = [], CX = 16.5, settle = () => B.wait(() => len(p.vel) < 0.05, 90);
  const E = () => { settle(); g.toggleEngage(); B.step(30); };
  const ang = () => Math.atan2(p.pos[2], p.pos[0] - CX) * 180 / Math.PI, rad = () => Math.hypot(p.pos[0] - CX, p.pos[2]);
  // a straight road: walk along d, pulled onto the line where coordinate i = v
  const line = (d, i, v) => () => { const e = [0, 0, 0, 0]; e[i] = 1; return add(d, e, -0.8 * (p.pos[i] - v)); };
  const north = () => [
    B.follow(line(X, 2, 0), () => p.pos[0] > 1.0, 600),
    B.follow(ring([1, 0, 3.3, 0], X, Z, 3.3, 1), () => p.pos[2] > 3.3, 900),          // the fork's north bend
    B.follow(line(Z, 0, 4.3), () => p.pos[2] > 3.87, 600),                               // up the steps
    B.follow(ring([7.6, 0, 3.87, 0], X, Z, 3.3, -1), () => p.pos[0] > 7.6, 900),        // the second bend
    B.follow(line(X, 2, 7.17), () => p.pos[0] > 8.3, 600)];
  // from the lookout: run at its corner along the diagonal toward the tower, and jump where it ends
  const D = unit([1, 0, -1, 0]);
  const leap = () => [B.goto([9.18, 0, 7.32, 0.9], 0.15, 600), B.follow(() => D, () => p.grounded && rad() < 7.4 && p.pos[3] < 0.55 && p.pos[0] > 10.2, 600, true)];
  // 1. the north road, round both bends, to the lookout
  res.push(...north()); note('on the lookout');
  // 2. the block
  res.push(B.goto([9.0, 0, 7.17, 0.9], 0.12)); E(); res.push(!!g.S.carrying);
  // 3. turn part-way and jump onto the ring with it
  res.push(...leap()); note('on the ring, angle ' + ang().toFixed(0));
  // 4. down the ring to its foot
  res.push(B.follow(ring([CX, 0, 0, 0], X, Z, 6.6, 1), () => ang() > -95 && ang() < -89, 2400)); note('at the foot');
  // 5. block on the teal plate
  res.push(B.follow(line(neg(X), 2, -6.6), () => p.pos[0] < 15.7, 600)); E();
  res.push(!g.S.carrying, W.plate('teal').on, B.wait(() => W.body('bridge').gate.k > 0.99, 200)); note('teal down');
  // 6. step round the block (D), back along the south road and round its two bends to the fork
  res.push(B.hold(['KeyD'], () => p.pos[1] > 0.55, 120),
    B.follow(() => add(add(neg(X), Z, -0.8 * (p.pos[2] + 6.6)), Y, -0.8 * (p.pos[1] - (p.pos[0] > 13.0 ? 0.58 : 0))), () => p.pos[0] < 7.6, 900),
    B.follow(ring([7.6, 0, -3.3, 0], X, Z, 3.3, -1), () => p.pos[2] > -3.3, 900),
    B.follow(ring([1, 0, -3.3, 0], X, Z, 3.3, 1), () => p.pos[0] < 0.6, 900)); note('back at the fork');
  // 7. the north road again
  res.push(B.goto([-0.5, 0, 0, 0], 0.3), ...north());
  // 8. the diagonal jump again, onto the ring above the sunken flight
  res.push(...leap()); note('on the ring again, angle ' + ang().toFixed(0));
  // At 45 degrees the shard sits on its own stone beyond the outside edge.
  const outward = unit([1,0,1,0]);
  res.push(B.follow(ring([CX,0,0,0], X,Z,6.6,-1), () => ang() <= 46,1800));
  settle();
  const stone = add([CX,0,0,0],outward,9.6);
  const aim = () => sub(stone,p.pos);
  B.trim(aim);
  res.push(B.follow(aim, () => p.grounded && rad() > 9.15,420,true),
    W.shards.some(b => b.shard.got));
  settle(); B.trim(neg(outward));
  res.push(B.follow(() => neg(outward), () => p.grounded && rad() < 7.05,480,true));
  // 9. up the ring to its top
  res.push(B.follow(ring([CX, 0, 0, 0], X, Z, 6.6, -1), () => ang() < 0.5, 2400)); note('at the top');
  // 10. face the tower and cross the bridge
  B.trim(neg(X)); res.push(B.goto(W.goal, 0.4, 900));
  return res; }
