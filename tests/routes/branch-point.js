// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  return (() => { const res = [];
      // a point on the upper-start floor (+) or the other one (-), at angle th round the pole and radius r
      const pt = (sg) => (th, r = 7) => [r * Math.cos(th), r * Math.sin(th), sg * Math.sqrt(r) * Math.cos(th / 2), sg * Math.sqrt(r) * Math.sin(th / 2) + 0.2];
      const P = pt(1), M = pt(-1);
      const along = (f, a, b, r = 7, n = 8) => { let ok = true; for (let k = 1; k <= n; k++) ok = B.goto(f(a + (b - a) * k / n, r), 0.45, 500) && ok; return ok; };
      const face = (d) => { for (let k = 0; k < 400 && B.steer(d) < 0.999; k++) B.step(); B.release(); B.step(10); };
      // hop across the front near the pole, from the floor at z sign s to the other
      const hop = (s) => { const f = s > 0 ? P : M, ok = B.goto(f(0, 4.6), 0.2, 600); face(s > 0 ? neg(Z) : Z); B.step(10);
        return ok && B.follow(() => (s > 0 ? neg(Z) : Z), () => p.grounded && s * p.pos[2] < -1.2, 400, true); };
      const pick = (q) => { const ok = B.goto(q, 0.3, 600); const b = W.blocks.reduce((m, k) => (len(sub(k.c, p.pos)) < len(sub(m.c, p.pos)) ? k : m)); face(sub(b.c, p.pos)); g.toggleEngage(); B.step(10); return ok && !!g.S.carrying; };
      const put = (stand, at) => { const ok = B.goto(stand, 0.12, 400); face(sub(at, p.pos)); B.step(20); g.toggleEngage(); B.step(40); return ok && !g.S.carrying; };
      // 1. to the front near the pole; turn into the hidden direction and hop across
      res.push(along(P, 0.3, 0.05, 7, 2), hop(1)); note('across');
      // 2. up the end of the first lap on the south side to the first block
      res.push(along(M, 0, -0.62, 6.5, 4), pick(M(-0.62, 7))); note('block 1');
      // 3. back down and across the front with it
      res.push(along(M, -0.62, 0, 5.5, 4), hop(-1)); note('back across');
      // 4. up the first lap to the mint plate: the mint gate below opens
      res.push(along(P, 0, Math.PI / 2 + 0.17, 7, 6), put(P(Math.PI / 2 + 0.145), P(Math.PI / 2)), W.plate('a').on); note('mint plate ' + W.plate('a').on);
      // 5. back to the front and across again
      res.push(along(P, Math.PI / 2 + 0.145, 0.05, 6, 6), hop(1)); note('across again');
      // 6. the second block, short of the mint gate
      res.push(along(M, 0, 0.85, 6.5, 4), pick(M(0.86, 7))); note('block 2');
      // 7. through the mint gate to the bottom of the second lap: on the coral plate, and the cover above lifts
      res.push(along(M, 0.86, Math.PI - 0.2, 7, 8), put(M(Math.PI - 0.145), M(Math.PI)), W.plate('b').on); note('coral plate ' + W.plate('b').on);
      // 8. back through the mint gate, on past the front and up the end of the first lap to the beacon
      res.push(along(M, Math.PI - 0.145, 0, 7, 10), along(M, 0, -Math.PI + 0.3, 7, 12), B.goto(W.goal, 0.4, 900));
      return res; })();
}
