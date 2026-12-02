({ B, p, X, Y, Z, won }) => {
  const steps = [], corner = [0, 0, 0];
  for (const length of [1.5, 4.5, 7.5]) {
    for (const [axis, dir] of [X, Y, Z].entries()) {
      corner[axis] += length;
      steps.push(B.face(dir), B.hold(['KeyW'], () => won() || p.pos[axis] >= corner[axis] - 0.15, 400));
    }
  }
  return steps;
}
