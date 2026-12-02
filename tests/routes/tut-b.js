({ g, W, B, p, X }) => {
  const steps = [B.goto([0.65, 0, 0, 0], 0.08)];
  g.toggleEngage();
  const block = g.S.carrying;
  if (!block) throw Error('Could not pick up block at extended reach');
  B.step(1);
  steps.push(Math.abs(block.c[0] - p.pos[0] - 1.5) < 0.02);
  steps.push(B.goto([6.35, 0, 0, 0], 0.1), B.trim(X));
  if (block.c[0] + block.P[0] > 6.71) throw Error('Held block crosses the closed door');
  g.toggleEngage();
  if (!g.S.carrying) throw Error('Block passed through the closed door');
  steps.push(B.goto([3.5, -0.6, 0, 0], 0.1), B.face(X, 0.999), B.trim(X));
  g.toggleEngage(); steps.push(B.wait(() => W.plate('pad').on));
  steps.push(B.goto(W.goal, 0.3));
  return steps;
}
