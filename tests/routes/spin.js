// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  const res = [], R = 11.5, c = Math.SQRT1_2;
  const pt = (u, hgt = 0) => add([0, 0, 0, 0], unit(u), R + hgt);
  const go = (u, v, d) => { const a = unit(u), t = unit(sub(v, add([0, 0, 0, 0], a, dot(v, a)))); return unit(add(add([0, 0, 0, 0], a, Math.cos(d / R)), t, Math.sin(d / R))); };
  const Q = [c, 0, c, 0], D = [0, c, 0, c], e1 = D, e2 = [0, c, 0, -c], e3 = [c, 0, -c, 0], u1 = Q;
  const onPier = (a, b, cc) => pt(add(add(add(Q, e1, a / R), e2, b / R), e3, cc / R), 0.10);
  const GD = go(D, neg(u1), 1.15), SD = go(Wv, Y, 0.95);
  const planet = W.body('planet'), blockA = W.blocks[0], blockB = W.blocks[1];
  // turn to face d; if letting go settles you onto an axis, tap back
  const turn = (d) => { for (let k = 0; k < 600 && B.steer(d) < 0.9995; k++) B.step(); B.release(); B.step(); if ([p.turn1, p.turn2].some((s) => s.snap)) B.trim(d); return true; };
  // walk (on ground that may be moving) to the point target() gives, stopping `tol` short of it, measured along the ground
  const to = (target, tol = 0.35, max = 900) => B.follow(() => sub(target(), p.pos), () => { const d = sub(target(), p.pos); return len(sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U)))) < tol; }, max);
  const E = () => g.toggleEngage();
  const mode = (id) => { res.push(to(() => onPier(-1.15, 0, { ta: -0.65, co: 0, vi: 0.65 }[id]), 0.12, 600), B.wait(() => W.plate(id).on, 60)); };

  // 1. to the pier, and the block lying on it
  res.push(B.face(Z), to(() => onPier(-0.95, 0.85, -1.2), 0.25, 900)); E(); res.push(g.S.carrying === blockA); note('block A');
  // 2. the violet plate: both planes at once
  mode('vi'); note('both');
  // 3. into the slot: stand behind it, face along it, set the block down
  res.push(to(() => onPier(-0.72, 0, 0), 0.1, 600)); turn(e1); B.step(20); turn(e1); E(); B.step(30);
  res.push(!g.S.carrying, blockA.carry.on === planet); note('launched');
  // 4. it rides a quarter turn round, through the flap, onto the dock
  res.push(B.wait(() => blockA.carry.on && blockA.carry.on.name === 'dock' && len(sub(blockA.c, pt(D, 0.41))) < 0.05, 1500)); note('docked');
  // 5. the teal plate: back to turning in x-y, which keeps the circle through z and w still
  mode('ta'); res.push(to(() => onPier(-1.75,0,-1.45), 0.16, 500)); note('teal');
  // 6. the second block has been riding round the planet: catch it
  res.push(to(() => blockB.c, 0.85, 1500)); E(); res.push(g.S.carrying === blockB); note('block B');
  // 7. to the station's foot, on the still circle under its edge; set the block down there
  const foot = pt(Wv), flat = (d) => len(sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U))));
  res.push(to(() => pt(go(Wv, neg(Y), 2.2)), 0.2, 1500), B.follow(() => sub(foot, p.pos), () => flat(sub(foot, p.pos)) < 1.72, 300));
  B.wait(() => len(p.vel) < 0.03, 90);
  for (let k = 0; k < 80 && flat(sub(foot, p.pos)) > 1.53; k++) { B.steer(sub(foot, p.pos)); K.KeyW = true; B.step(); B.release(); B.step(3); }   // creep up to it
  B.wait(() => len(p.vel) < 0.03, 90); turn(sub(foot, p.pos)); E(); B.step(20);
  res.push(!g.S.carrying, len(sub(blockB.c, pt(Wv, 0.35))) < 0.15); note('block at the foot ' + len(sub(blockB.c, pt(Wv, 0.35))).toFixed(2));
  // 8. hop onto it, and jump onto the station
  B.wait(() => false, 120); res.push(len(sub(blockB.c, pt(Wv, 0.35))) < 0.15);       // (it stays put)
  B.follow(() => sub(foot, p.pos), () => flat(sub(foot, p.pos)) < 0.98, 100);
  turn(sub(foot, p.pos)); K.KeyW = true; K.Space = true; B.step(10); K.Space = false; res.push(B.wait(() => p.grounded && p.ground === blockB, 120)); K.KeyW = false; B.step(10);
  turn(sub(pt(SD), p.pos)); K.KeyW = true; K.Space = true; B.step(14); K.Space = false;
  for (let k = 0; k < 120 && !(p.grounded && p.ground.name === 'station'); k++) B.step();     // W held until you land
  B.release(); res.push(p.grounded && p.ground.name === 'station'); note('on the station');
  // 9. across the deck and over the wall into the yard
  const yc = go(D, [0, c, 0, -c], 1.0);
  turn(sub(pt(go(SD, Y, 2)), p.pos)); res.push(B.hold(['KeyW'], () => dot(sub(p.pos, pt(SD)), unit(sub(pt(go(SD, Y, 1)), pt(SD)))) > 0.25, 120));
  K.KeyW = true; K.Space = true; B.step(14); K.Space = false;
  res.push(B.wait(() => p.grounded && p.ground === planet, 240) && Math.acos(dot(unit(p.pos), yc)) * R < 3.9 + (R - 7) * Math.PI / 4); B.release(); note('in the yard');
  // 10. onto the block on the dock, and up onto the beacon's deck
  res.push(to(() => pt(go(D, u1, 0.95)), 0.12, 900)); turn(sub(pt(GD), p.pos)); B.step(10); turn(sub(pt(GD), p.pos));
  K.Space = true; B.step(10); K.Space = false;
  res.push(B.follow(() => sub(blockA.c,p.pos), () => p.grounded && p.ground === blockA, 120));
  B.release(); B.step(5);
  turn(sub(pt(GD), p.pos)); K.Space = true; K.KeyW = true; B.step(14); K.Space = false;
  res.push(B.wait(() => p.grounded && p.ground.name === 'beacon deck', 120)); B.release(); note('on the beacon deck');
  // 11. the beacon
  res.push(B.goto(W.goal, 0.4, 600));
  return res; }
