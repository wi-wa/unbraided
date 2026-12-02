// Unbraided: two hoops, two hooks and a sphere (see the header of js/levels/the-chain.js).
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note } = h;
  const res = [], on = (id) => W.plate(id).on;
  // walk along a world axis (0 x, 1 y, 2 z) to the coordinate v, with whichever of W S A D points that way
  const mv = (k, v) => {
    for (let pass = 0; pass < 40; pass++) {
      const e = v - p.pos[k];
      if (Math.abs(e) < 0.03) return true;
      const s = Math.sign(e), f = p.F[k] * s, r = p.R[k] * s;
      const key = Math.abs(f) > Math.abs(r) ? (f > 0 ? 'KeyW' : 'KeyS') : (r > 0 ? 'KeyD' : 'KeyA');
      if (Math.abs(e) > 0.6) B.hold([key], () => (v - p.pos[k]) * s < 0.35, 900);
      else { const n = Math.max(1, Math.min(12, Math.round(Math.abs(e) * 14))); for (let i = 0; i < n; i++) { K[key] = true; B.step(); } B.release(); }
      B.wait(() => len(p.vel) < 0.02, 60);
    }
    return Math.abs(v - p.pos[k]) < 0.06;
  };
  const go = (x, y, z) => B.goto([x, y, z, 0], 0.08, 900) && B.wait(() => len(p.vel) < 0.02, 60);
  const E = () => { g.toggleEngage(); B.step(30); return true; };
  const held = () => !!g.S.carrying, dd = () => g.S.carrying.hoop.rel.c[0], hc = () => g.S.carrying.c.map((v) => v.toFixed(2)).join(',');
  // 1. H1 hangs on E1, the first eye. Take it from in front.
  res.push(go(-2.5, -0.3, 0), B.face(X)); E(); res.push(held()); note('took H1 ' + hc());
  // 2. Pulled about in the slice it stays on. Quarter turn through the hidden direction (it swings out of
  //    E1's slab), a step sideways, and back: it comes back a metre to the side of E1, free.
  res.push(B.face(Z), mv(1, -1.3), B.face(X)); note('H1 free ' + hc());
  // 3. To bring it onto K1, which hangs by the window, it has to come in along z: back to z = -1.15 with it,
  //    round to face -x, back up to K1's x, turn toward +z (it swings round clear of K1), walk it in.
  res.push(B.face(Z), mv(2, -1.6), B.face(neg(X)), mv(0, 0.85), mv(1, 0.2), B.face(Z), mv(2, -dd())); note('H1 on K1? ' + hc());
  E(); res.push(!held(), B.wait(() => on('k1'), 120)); note('K1 weighted, door ' + on('k1'));
  // 4. Through the orange door into the second room, and back to the window
  res.push(mv(1, -1.2), mv(2, 0), B.face(X), mv(0, 2.6), mv(1, 0.2), B.face(neg(X)), mv(0, 1.9));
  // 5. Reach through the window and take H1 off K1; through z it swings in to this side
  E(); res.push(held(), B.face(Z), B.wait(() => !on('k1'), 60)); note('H1 through the window ' + hc() + ' d ' + dd().toFixed(2));
  // 6. Onto K2 (violet): back along z with it, round to +x, along to K2, turn toward +z (it swings round
  //    clear of K2's slab) and walk it in
  res.push(mv(2, -1.65), B.face(X), mv(0, 5.2), mv(1, -0.4), B.face(Z), mv(2, -dd())); note('H1 on K2? ' + hc());
  E(); res.push(!held(), B.wait(() => on('k2'), 120)); note('K2 weighted: cap ' + W.body('cap').c[3].toFixed(2));
  // 7. H2 off E2, as H1 came off E1
  res.push(mv(1, 0.5), B.face(neg(X)), mv(0, 2.6), B.face(Z), mv(2, 0), B.face(X)); E(); res.push(held(), B.face(Z), mv(1, -0.5), B.face(X)); note('H2 free ' + hc() + ' d ' + dd().toFixed(2));
  // 8. Onto the sphere from +z, where the cap is off: face -z, back up to z = 1.6, round to +x, along,
  //    turn toward -z, walk it in
  res.push(B.face(neg(Z)), mv(2, 1.6), B.face(X), mv(0, 6.8), mv(1, 0.4), B.face(neg(Z)), mv(2, dd())); note('H2 in the sphere? ' + hc());
  E(); res.push(!held(), B.wait(() => on('s'), 120)); note('S weighted');
  // 9. H1 off K2: the cap shuts, H2 stays on the sphere, the bolt comes off the pink door
  res.push(mv(2, 1.0), mv(1, -0.4), B.face(X), mv(0, 5.2), B.face(neg(Z))); E(); res.push(held(), B.face(X)); note('H1 off K2 ' + hc());
  res.push(B.wait(() => on('d2'), 120)); note('door open, s ' + on('s'));
  E(); res.push(go(7.2, 0, 0), B.goto(W.goal, 0.4, 900));
  return res; }
