// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  const res = [], nW = neg(Wv), nY = neg(Y), nZ = neg(Z), on = (id) => W.plate(id).on, blk = W.blocks[0];
  const flat = (d) => unit(sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U))));
  const face = (d) => { for (let i = 0; i < 700 && dot(p.F, flat(d)) < 0.99995; i++) { B.steer(d); B.step(); } B.release(); B.step(2); return dot(p.F, flat(d)) > 0.999; };
  const E = () => { g.toggleEngage(); B.step(30); };
  const to = (pt, tol = 0.3, max = 1500) => B.follow(() => sub(pt, p.pos), () => len(sub(pt, p.pos)) < tol, max);
  const settle = (max = 600) => { B.wait(() => !p.grounded, 40); B.wait(() => p.grounded && len(p.vel) < 0.05, max); B.step(20); return p.grounded; };
  // take the sphere within reach, push its marker onto v (shorthand for steering it), and wait to land
  const turn = (id, v) => { B.release(); B.step(20); const c = W.console(id); g.toggleEngage(); if (g.S.engaged !== c) { if (g.S.engaged) g.toggleEngage(); return false; }
    c.marker = v.slice(); B.step(8); settle(); note('down ' + W.gdown + ' on ' + (p.ground && p.ground.name)); return dot(W.gdown, v) > 0.99 && !g.S.engaged; };
  // 1: look through the hidden axis: the vault on the z- wall, the ledge and the balcony on the z+ wall
  res.push(face(nZ), face(Z), face(X));
  // 2: the block
  res.push(to([0, -2.0, 0, -5], 0.15), face(nY)); E(); res.push(!!g.S.carrying);
  // 3: down to +x: you slide to the foot of the x+ wall
  res.push(to([0, 0.2, 0.3, -5], 0.2), turn('floor', X));
  // 4-5: up that wall to its sphere, and down to +z: onto the z+ wall above the balcony
  res.push(to([5, 0.9, 0.4, 1.4], 0.3), turn('east', Z));
  // 6: along the slot between the ledge and the canopy, to the sphere at its far end, and down to -w: onto the ledge
  res.push(to([2.5, 0.1, 5, 1.8], 0.25), turn('slot', nW), p.ground && /ledge|pad/.test(p.ground.name));
  // 7: the block on the pad, at the far end of the ledge
  res.push(to([2.0, 0, 4.0, 1.0], 0.15), face(X)); E(); res.push(!g.S.carrying);
  // 8-9: to the front edge of the ledge, where the sphere on the arm is in reach, and down to -z: you land on the lid, the block on the plate
  res.push(to([0, 0, 3.15, 1.0], 0.15), turn('arm', nZ), on('a'), p.ground && p.ground.name === 'lid'); note('block at ' + blk.c.map((v) => v.toFixed(2)));
  // 10: down with the lift, and off it to the beacon
  res.push(B.goto(W.goal, 0.4, 900));
  return res; }
