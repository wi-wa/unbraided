(h) => {
  const { g, W, p, B, X, Z, won } = h, res = [];
  for (const sign of W.level.signs) {
    const x = sign.at[0];
    res.push(B.hold(['KeyW'], () => p.pos[0] >= x - 2.8, 400));
    g.tick(1 / 60);
    const card = document.querySelector('#sign-card.on');
    if (!card || card.firstElementChild.textContent !== sign.title) throw Error('Missing sign: ' + sign.title);
    if (sign.title === 'The hidden direction') {
      res.push(B.hold(['KeyW'], () => p.pos[0] >= x + 3, 240), B.face(Z), B.face(X));
    }
  }
  res.push(B.hold(['KeyW'], won, 400));
  return res;
}
