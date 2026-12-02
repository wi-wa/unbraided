({ B, p, X, Z, neg, won }) => {
  const walk = pred => B.hold(['KeyW'], pred, 400);
  return [walk(() => p.pos[0] >= 3), B.face(Z), walk(() => p.pos[2] >= 4),
    B.face(X), walk(() => p.pos[0] >= 8), B.face(neg(Z)), walk(() => p.pos[2] <= 0.1),
    B.face(X), walk(won)];
}
