'use strict';
{
  const pieces = [], corner = [0, 0, 0];
  for (const length of [1.5, 4.5, 7.5]) {
    for (let axis = 0; axis < 3; axis++) {
      const c = corner.slice(), h = [0.75, 0.75, 0.75];
      c[axis] += length / 2;
      h[axis] += length / 2;
      pieces.push({ c, h, top: 0, look: 'stone', col: ['cream', 'mint', 'sky'][axis] });
      corner[axis] += length;
    }
  }
  level({ id: 'tut-d', tutorial: 'd', name: 'Three ways', zone: 0, twist: false,
    hint: 'The path goes along x, y and z in turn. Turn 90° at each corner, with [K]/[L] or [J]/[Ø].', start: { at: [0, 0, 0] }, goal: [13.5, 13.5, 13.5], pieces,
  });
}
