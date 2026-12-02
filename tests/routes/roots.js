// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  return (() => { const res = [], SC = 4.8, S3 = Math.sqrt(3), DK = 0.24, KAP = 2.0, WX = -S3 * SC, EX = S3 * SC;
      const con = W.console('dial'), pilot = W.body('pilot'), pointer = W.body('pointer');
      const crate = (n) => W.blocks.find((b) => b.name === n);
      // where the discs are at in the c-plane, read off the pointer (it sits at -c on the dial)
      const cNow = () => [(pilot.c[0] - pointer.c[0]) / DK, (pilot.c[1] - pointer.c[1]) / DK];
      // where the marker says c is (the pointer follows it, a little behind)
      const mC = () => { const m = con.marker; return [-KAP * m[0] / m[3], -KAP * m[1] / m[3]]; };
      let drift = 0;
      // with hold of the sphere, push the pointer with the keys until the marker says c = q: the pointer
      // goes the way you push (W away from you, S toward you, K L left and right, J Ø through the hidden
      // direction if that lies in the ground plane), and sits at -c
      const steerTo = (q, tol = 0.2) => {
        for (let f = 0; f < 900; f++) {
          if (g.S.engaged !== con) { B.release(); note('let go of the sphere'); return false; }
          const c = mC(), d = [c[0] - q[0], c[1] - q[1]], l = Math.hypot(d[0], d[1]);
          if (l < tol) { B.release(); return true; }
          const u = (v) => (d[0] * v[0] + d[1] * v[1]) / l, uF = u(p.F), uR = u(p.R), uA = u(p.A);
          K.KeyW = uF > 0.38; K.KeyS = uF < -0.38; K.KeyL = uR > 0.38; K.KeyK = uR < -0.38; K.Semicolon = uA > 0.38; K.KeyJ = uA < -0.38; B.step(1);
        }
        B.release(); return false;
      };
      // take the sphere, push the pointer once round the pad at s (counterclockwise in c if sense > 0),
      // bring it home with I, wait for the discs to settle, let go
      const loop = (s, sense = 1, R = 1.65) => {
        if (len(sub(add(p.pos, p.U, 0.8), con.c)) > 2.2) { note('too far from the sphere'); return false; }
        B.release(); B.step(20); g.toggleEngage(); if (g.S.engaged !== con) return false;
        const rel0 = sub(p.pos, pilot.c), a0 = s > 0 ? Math.PI : 0, n = 24;
        let ok = steerTo([s - Math.sign(s) * R, 0]);
        for (let k = 1; k <= n && ok; k++) { const th = a0 + sense * 2 * Math.PI * k / n; ok = steerTo([s + R * Math.cos(th), R * Math.sin(th)], k === n ? 0.12 : 0.3); }
        ok = ok && B.hold(['KeyI'], () => g.S.engaged !== con || len([...mC(), 0, 0]) < 0.05, 600); B.release();
        ok = ok && B.wait(() => len([...cNow(), 0, 0]) < 1e-3, 900) && g.S.engaged === con;
        drift = Math.max(drift, len(sub(sub(p.pos, pilot.c), rel0)));
        note('loop ' + s + ' ok ' + ok + ' drift ' + len(sub(sub(p.pos, pilot.c), rel0)).toFixed(2));
        g.toggleEngage(); B.step(10); return ok && p.grounded;
      };
      const at = (name, x) => Math.abs(W.body(name).c[0] - x) < 0.05 && Math.abs(W.body(name).c[1]) < 0.05;
      // stand at q, face d, set the crate down in front
      const setDown = (q, d) => { const ok = B.goto(q, 0.15, 900); for (let k = 0; k < 300 && B.steer(d) < 0.999; k++) B.step(); B.release(); B.step(20); g.toggleEngage(); B.step(30); return ok && !g.S.carrying; };
      const pick = (n) => { const b = crate(n); const ok = B.goto(add(b.c, X, -0.95), 0.25, 900); for (let k = 0; k < 300 && B.steer(sub(b.c, p.pos)) < 0.999; k++) B.step(); B.release(); g.toggleEngage(); B.step(10); return ok && g.S.carrying === b; };
      // onto the teal disc wherever it is parked, to the spot by the sphere
      const board = (x) => B.goto([x - 0.5, -0.3, 0, 0], 0.25, 1200);
      const lamps = () => [W.plate('violet').on ? 1 : 0, W.plate('mustard').on ? 1 : 0].join('');
      // 1. round the sky pad: you go east
      res.push(B.goto([0, 1.6, 0, 0], 0.4, 600), board(0), loop(-2, 1)); note('sky, lamps ' + lamps());
      res.push(at('pilot', EX), at('rose disc', 0), at('mint disc', WX));
      // 2. the mustard crate from the pier
      res.push(B.goto([EX + 1.2, 0, 0, 0], 0.4, 600), pick('mustard crate')); note('mustard crate');
      // 3. crate in hand, round the sky pad again: back in the middle
      res.push(board(EX), loop(-2, 1)); note('sky, lamps ' + lamps());
      res.push(at('pilot', 0), at('rose disc', EX), !!g.S.carrying);
      // 4. along the quay to the mint disc, parked west: set the crate on it
      res.push(B.goto([-0.6, -1.4, 0, 0], 0.3, 600), B.goto([WX + 0.4, -1.4, 0, 0], 0.4, 2000), setDown([WX, -1.35, 0, 0], Y)); note('on the mint disc, lamps ' + lamps());
      // 5-6. back to the middle; round the sky pad (you go east), then round the coral pad (the other two change places)
      res.push(B.goto([-0.8, -1.4, 0, 0], 0.4, 2000), board(0), loop(-2, 1), loop(2, 1)); note('sky, coral, lamps ' + lamps());
      res.push(at('pilot', EX), at('rose disc', WX), at('mint disc', 0));
      // 7. the violet crate from the pier
      res.push(B.goto([EX + 1.2, 0, 0, 0], 0.4, 600), pick('violet crate')); note('violet crate');
      // 8. round the sky pad: you come to the middle
      res.push(board(EX), loop(-2, 1)); note('sky, lamps ' + lamps());
      res.push(at('pilot', 0), at('mint disc', EX), at('rose disc', WX));
      // 9. along the quay to the rose disc, parked west: the violet lamp lights
      res.push(B.goto([-0.6, -1.4, 0, 0], 0.3, 600), B.goto([WX + 0.4, -1.4, 0, 0], 0.4, 2000), setDown([WX, -1.35, 0, 0], Y), W.plate('violet').on); note('on the rose disc, lamps ' + lamps());
      // 10. back on the teal disc, round the sky pad: you go east and the mustard lamp lights; through the gates
      res.push(B.goto([-0.8, -1.4, 0, 0], 0.4, 2000), board(0), loop(-2, 1), W.plate('violet').on, W.plate('mustard').on); note('sky, lamps ' + lamps());
      res.push(at('pilot', EX), B.goto([EX + 1.2, 0, 0, 0], 0.4, 600), B.goto([12.0, 0, 0, 0], 0.4, 600), B.goto(W.goal, 0.4, 900));
      return res; })();
}
