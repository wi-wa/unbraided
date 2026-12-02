// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  return (() => { const big = (R) => ring([0, 0, 0, 0], X, Y, R, 1), uNow = () => (Math.atan2(p.pos[1], p.pos[0]) + 2 * Math.PI) % (2 * Math.PI), TAU = 2 * Math.PI;
      const rrNow = () => Math.hypot(p.pos[0], p.pos[1]) - 5;
      // change roads: walk half way round the little ring that joins them, at this point of the lap
      const swap = (out) => { const u = uNow(), er = [Math.cos(u), Math.sin(u), 0, 0], ea = [0, 0, Math.cos(u / 2), Math.sin(u / 2)];
        const r = ring(add([0, 0, 0, 0], er, 5), er, ea, 1.5, 1);
        const ok = B.follow(r, () => (out ? rrNow() > 1.3 : rrNow() < -1.3) && Math.abs(dot(p.pos, ea)) < 0.3, 900); note('swap ' + (out ? 'out' : 'in')); return ok; };
      const lap = (R, from, to) => B.follow(big(R), () => won() || (uNow() > to && uNow() < to + 1), 1500);
      return [lap(6.5, 0, TAU / 4 - 0.4), swap(false), lap(3.5, 0, TAU / 4 + 0.5), swap(true), lap(6.5, 0, 3 * TAU / 4 - 0.4), swap(false), lap(3.5, 0, 3 * TAU / 4 + 0.6), swap(true), B.follow(big(6.5), won, 1500)]; })();
}
