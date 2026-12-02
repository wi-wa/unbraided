(h) => {
  const { g, W, p, B, X, Z, won } = h, res = [];
  for (const sign of W.level.signs) {
    const x = sign.at[0];
    res.push(B.hold(['KeyW'], () => p.pos[0] >= x - ((sign.eq || x >= 59 && x <= 66) ? 0.9 : 2.8), 400));
    g.tick(1 / 60);
    const card = document.querySelector('#sign-card.on');
    if (!card || card.firstElementChild.textContent !== sign.title) throw Error('Missing sign: ' + sign.title);
    if (sign.eq && card.querySelector('.sign-equation').textContent !== sign.eq) throw Error('Missing equation');
    if (sign.title === 'The hidden direction') {
      res.push(B.hold(['KeyW'], () => p.pos[0] >= x + 3, 240), B.face(Z), B.face(X));
    }
  }
  res.push(B.hold(['KeyW'], won, 400));
  return res;
}
