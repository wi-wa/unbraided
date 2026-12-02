// Scripted walkthrough: a function of the helpers (see README.md) that returns the list of steps that worked.
(h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
  return (() => { const fly = (target, speed, until) => { for (let i = 0; i < 1500 && g.S.mode === 'play' && !p.grounded && !until(); i++) { B.release(); const e = sub(p.pos, target());
          for (const [ax, plus, minus] of [[p.R, 'KeyD', 'KeyA'], [p.F, 'KeyW', 'KeyS']]) {
            if (Math.abs(dot(ax, Z)) > 0.5) { if (speed) { const v = dot(p.vel, Z) * Math.sign(dot(ax, Z)), want = speed * Math.sign(dot(ax, Z)); if (v < want - 0.2) K[plus] = true; else if (v > want + 0.2) K[minus] = true; } continue; }
            const a = -1.2 * dot(e, ax) - 2.0 * dot(p.vel, ax); if (a > 0.4) K[plus] = true; else if (a < -0.4) K[minus] = true; }
          K.Space = !speed && p.pos[2] > 18.5 && p.vel[2] > 2.5; B.step(); } B.release(); return p.grounded || until(); };
      return [B.face(Z), fly(() => (p.pos[2] < 12 ? [0, -5.2, 0, 0] : [0, 0, 0, 0]), 2.2, () => p.pos[2] > 14 && Math.abs(p.pos[1]) < 1), (note('past the rock'), true),
        B.hold(['KeyI'], () => dot(p.U, Z) < -0.999999, 300), fly(() => W.goal, 0, () => false), (note('docked'), true), B.goto(W.goal, 0.4, 900)]; })();
}
