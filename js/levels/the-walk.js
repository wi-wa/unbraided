'use strict';
// Walk east past the signs. Turn toward z at the lantern row, turn back to x,
// and follow the path into the beacon.
(function () {
  const labels = [
    ["Welcome", "[W] and [S] walk, [A] and [D] step sideways, [Space] jumps. Click the picture and your mouse turns you too ([Esc] lets it go). The gold light at the end of this path is the goal of every level. Nothing here can hurt you: walk on, and stop at each sign."],
    ["Four directions", "This world has four directions at right angles: x (red), y (green), z (blue) and w (gold, which is up). A screen holds only three, so you always see a 3D slice of the world and one direction is hidden. Here it is z: its arrow points straight out of your slice, so all you see of it is a dot."],
    ["A hypersphere", "Every point of this hypersphere is 1.3 m from its centre. It drifts along z. Your slice cuts it in a ball that swells, shrinks and vanishes. Step on the round button beside a show to stop it in its first pose, and again to start it."],
    ["The hidden direction", "[K] and [L] turn you left and right. [J] and [Ø] turn you toward the hidden direction (−z and +z here); moving the mouse up and down does the same. Hold [Ø] for a quarter turn: the path seems to vanish, and lanterns that were beside you all along appear in a row. Hold [J] to turn back. Let go near a quarter turn and you settle onto it."],
    ["Which way you face", "The panel at the top right gives the way you face as amounts of x, y and z. The globe at the bottom right shows it as a dot. The faint circle on it is the headings inside your slice ([K] and [L] slide the dot round it); [J] and [Ø] move the dot off it. [A] and [D] mark where a sidestep takes you."],
    ["Looking up and down", "[I] and [M], or the scroll wheel, tilt your eyes up and down. That only moves your gaze: unlike [J] and [Ø] it never changes your slice, so nothing comes or goes. Look up at the tower."],
    ["A tesseract", "A tesseract, the 4D cube: 16 corners, 8 cubes for faces. It turns slowly in the plane of x and z, the hidden direction, so your slice passes through it on a changing slant: a cube, a longer box, and back. It is rigid. Only the slice changes."],
    ["Turning in a plane", "In 3D you turn about an axis. In 4D you turn in a plane, and there are six: xy, xz, xw, yz, yw, zw. Two planes at right angles, like xy and zw, can turn at once without disturbing each other. This duocylinder does both: a double rotation, which has no 3D version."],
    ["Order matters", "Turns do not commute. These two started alike. The left one turned a quarter in xy and then a quarter in xz; the right one made the same two turns the other way round. They end up facing differently. Try it yourself: press [L], [Ø], [K]. You face the way you did, but your right hand now points where the hidden direction was."],
    ["A way round", "In 4D two linked rings can come apart without breaking. One steps aside into the hidden direction, passes the other, and steps back. You see it vanish and come back on the far side. Walls work the same way: a wall that does not reach along the hidden direction is only a wall in your slice."],
    ["The exponential", "Write z = a + bi. The height gives the real part of eᶻ and the hidden direction gives its imaginary part. As the graph drifts, your slice traces curves of constant imaginary part. Colour follows the angle b."],
    ["A quadric", "Follow the narrow waist of this surface. As the hidden coordinate changes, the waist pinches down to a point. At that instant you see two cones meeting tip to tip. A moment later there is clear air between two separate sheets."],
    ["A quartic", "Each coordinate appears to the fourth power in this equation. Watch the openings between its curved lobes. Changing the hidden coordinate changes the value the other three must add up to. A tunnel can narrow to a point and close while the whole shape stays still."],
    ["A complex curve", "Here two complex numbers obey the equation v² = u³ − u. Most choices of u give two opposite values of v. At three special points those values meet. Your slice holds one part of v fixed, picking out winding curves that change as the surface drifts."],
    ["The projective plane", "Imagine pairing every point on a sphere with the point directly opposite. Each pair gives just one point on this surface. It fits in four dimensions without crossing itself. As it moves through your slice, you see curves traced by the pairs that share one hidden coordinate."],
    ["That's the lot", "[E] picks things up, sets them down and takes hold of machines. [R] starts a level again, [P] pauses, [H] hides the panels. Every level from here is a puzzle built round one idea, and the panel at the top left gives a first hint. Step into the light."],
  ];
  const equations = [
    'w = eᶻ,  z, w ∈ ℂ', 'x² + y² + z² − w² = 0.45',
    'Σᵢ (qᵢ⁴ − 1.4qᵢ²) + 0.9 = 0', 'v² = u³ − u,  u, v ∈ ℂ',
    '(a²−b², 2ab, ac, bc),  (a,b,c) ∈ S²'
  ];
  const signs = labels.map(([title, text], i) => {
    const gallery = i >= 10 && i < 15;
    const side = gallery || i % 2 ? 1 : -1;
    const x = gallery ? 73 + (i - 10) * 2.9 : i === 15 ? 91.5 : 3 + 7 * i;
    return { at: [x, 1.7 * side, 0], face: [0, -side, 0], title, text, eq: equations[i - 10] };
  });
  const bodies = [], quarter = Math.PI / 2;
  const shows = new Map(), plates = [];
  function exhibit(n, shape, P, col, offset = [0, 0, 0, 0], extra = {}) {
    const s = signs[n - 1], at = [s.at[0], n >= 11 ? 6.9 : -3.8 * s.face[1], 0, 2.2];
    const scale = [2, 5, 8, 9, 10].includes(n) ? 1.4 : 1;
    if (extra.drive) {
      if (!shows.has(n)) {
        const id = 'show-' + n;
        shows.set(n, { id, t: 0 });
        plates.push({ id, at: [s.at[0], -s.face[1] * 0.95, 0, 0], r: 0.45, only: 'player', toggle: true, col: 'mustard' });
      }
      const clock = shows.get(n), drive = extra.drive;
      extra = { ...extra, drive: b => drive(b, clock) };
    }
    bodies.push({ shape, P: P.map(v => v * scale), col, name: s.title, look: 'scenery', ghost: true,
      at: at.map((v, i) => v + scale * offset[i]), ...extra });
  }
  for (let i = 0; i < 4; i++) {
    const axis = [0, 0, 0, 0], size = Array(4).fill(0.055);
    const col = ['coral', 'grass', 'sky', 'mustard'][i];
    axis[i] = 0.65; size[i] = 0.65;
    exhibit(2, 'box', size, col, axis);
    axis[i] = 1.38;
    exhibit(2, 'cone', [0.16, 0.19], col, axis, { rot: i === 3 ? [] : [[i, 3, -quarter]] });
  }
  const drift = (a, period) => ({ drive: (b, { t }) => { b.c[2] = b.c0[2] + a * Math.sin(t * 2 * Math.PI / period); } });
  exhibit(3, 'glome', [1.3], 'teal', undefined, drift(1.6, 10));
  for (const z of [-5, -2.5, 2.5, 5])
    exhibit(4, 'glome', [0.32], 'mustard', [3, -3.8, z, -0.6], { look: 'sun' });
  for (const rot of [[], [[1, 3, quarter]], [[0, 3, quarter]]])
    exhibit(5, 'stor', [1.18, 0.06], 'sky', undefined, { rot });
  exhibit(5, 'glome', [0.16], 'coral', [1.18, 0, 0, 0]);
  for (let i = 0; i < 9; i++)
    exhibit(6, 'sphn', [1.05 - 0.075 * i, 0.23], i % 2 ? 'teal' : 'mustard', [0, 0, 0, i - 1.7]);
  exhibit(7, 'tess', Array(4).fill(0.9), ['violet', 'rose'], undefined, { drive: (b, { t }) => { b.R = M4.mul(M4.rot(0, 2, t * Math.PI / 8), b.R0); } });
  // Tilt its circular faces away from both rotation planes so the motion shows.
  exhibit(8, 'duo', [1, 0.72], ['mint', 'teal'], undefined, { rot: [[0, 2, 0.6]],
    drive: (b, { t }) => { b.R = M4.mul(M4.rot(0, 1, 0.5*t), M4.mul(M4.rot(2, 3, 0.7*t), b.R0)); } });
  const ramp = (v) => Math.max(0, Math.min(1, v));
  for (const side of [-1, 1]) {
    exhibit(9, 'tess', Array(4).fill(0.68), 'rose', [side * 1.65, 0, 0, 0], {
      look: 'dice', drive: (b, { t }) => {
        const a = quarter * ramp((t % 10 - 2) / 2), c = quarter * ramp((t % 10 - 4) / 2);
        b.R = M4.mul(M4.rot(0, side < 0 ? 2 : 1, c), M4.rot(0, side < 0 ? 1 : 2, a));
      }
    });
    exhibit(9, 'box', [0.82, 0.68, 0.6, 0.08], side < 0 ? 'teal' : 'mustard',
      [side * 1.65, 0, 0, -1.08], { look: 'stone' });
  }
  exhibit(10, 'stor', [0.83, 0.09], 'teal');
  exhibit(10, 'stor', [0.83, 0.09], 'coral', [0.83, 0, 0, 0], {
    rot: [[1, 3, quarter]], drive: (b, { t }) => {
      const phase = 5 - Math.abs(t % 10 - 5);
      b.c[2] = 1.12 * (ramp(phase - 0.4) - ramp(phase - 3));
      b.c[0] = b.c0[0] + 2.17 * ramp(phase - 1.7);
    }
  });
  // Clip each surface to a ball. Evaluate the residual inside that ball, where
  // its derivative is bounded, and use the sphere distance everywhere outside.
  function surface(n, name, radius, sd, glsl, col, amplitude) {
    const scale = 1 / radius;
    World.addShape(name, { br: () => 1,
      sd: (point) => {
        const p = point.map(v => v / scale);
        const d = Math.hypot(...p), q = p.map(v => v * Math.min(1, radius / (d || 1)));
        return scale * Math.max(d - radius, sd(q));
      },
      gl: () => scale + '*' + name + '(q/' + scale + ')',
      glsl: 'float ' + name + '(vec4 p){float d=length(p);vec4 q=p*min(1.,' + radius.toFixed(3) +
        '/max(d,.001));float f;' + glsl + 'return max(d-' + radius.toFixed(3) + ',f);}'
    });
    exhibit(n, name, [], col, undefined, { ...drift(scale * amplitude, 14), look: n === 11 ? 'argument' : 'scenery' });
  }
  surface(11, 'expGraph', 2.05, ([x,y,z,w]) => {
    const r = Math.exp(Math.min(x, 0.8)) * 0.7;
    return Math.max(Math.hypot(z-r*Math.sin(2*y), w-r*Math.cos(2*y))/3.4-0.06,
      x-0.8, -1.3-x, Math.abs(y)-Math.PI/2);
  }, 'float r=.7*exp(min(q.x,.8));f=max(length(q.zw-r*vec2(sin(2.*q.y),cos(2.*q.y)))/3.4-.06,max(max(q.x-.8,-1.3-q.x),abs(q.y)-1.5708));', 'mint', 0.9);
  surface(12, 'quadric', 1.5, ([x,y,z,w]) => Math.abs(x*x+y*y+z*z-w*w-0.45)/3-0.045,
    'f=abs(dot(q.xyz,q.xyz)-q.w*q.w-.45)/3.-.045;', 'teal', 1.15);
  surface(13, 'quartic', 1.75, q => Math.abs(q.reduce((s,v) => s + v**4 - 1.4*v*v, 0.9))/17-0.01035,
    'vec4 a=q*q;f=abs(dot(a,a-vec4(1.4))+.9)/17.-.01035;', 'rose', 1.25);
  surface(14, 'elliptic', 1.65, ([x,y,z,w]) =>
    Math.hypot(w*w-z*z-x*x*x+3*x*y*y+x, 2*w*z-3*x*x*y+y*y*y+y)/11-0.023,
    'float x=q.x,y=q.y,z=q.z,w=q.w;f=length(vec2(w*w-z*z-x*x*x+3.*x*y*y+x,2.*w*z-3.*x*x*y+y*y*y+y))/11.-.023;', 'violet', 0.85);
  // Projective plane: A=x²-y², B=2xy, C=xz, D=yz. Then r=|(A,B)|=x²+y²,
  // C²+D²=r(1-r) and (C+iD)²=(1-r)(A+iB).
  surface(15, 'projective', 1.64, p => {
    const [a,b,c,d] = p.map(v => v/1.6), r = Math.hypot(a,b);
    return Math.max(r-1, Math.abs(c*c+d*d-r*(1-r))/3,
      Math.hypot(c*c-d*d-(1-r)*a, 2*c*d-(1-r)*b)/4)*1.6-0.045;
  }, 'q/=1.6;float r=length(q.xy),c=q.z,d0=q.w;f=1.6*max(r-1.,max(abs(dot(q.zw,q.zw)-r*(1.-r))/3.,length(vec2(c*c-d0*d0,2.*c*d0)-(1.-r)*q.xy)/4.))-.045;', 'sky', 0.7);
  const twistX = 62.5;
  signs.splice(9, 0, { at: [twistX, -1.7, 0], face: [0, 1, 0], title: 'A direct twist',
    text: 'So far the slice has only twisted round you as a side effect of a loop of turns. You can also twist it directly. [U] and [O] turn your right-hand direction into the hidden one and back. The way you face stays put. Things beside you slide out of the slice and hidden things slide in.' });
  const post = (y, z, col, halfHeight) => bodies.push({ shape: 'box', P: [0.14, 0.18, 0.18, halfHeight],
    at: [twistX + 3, y, z, 1.7], col, look: 'scenery', ghost: true });
  post(0, 0, 'mustard', 0.6);
  ['coral', 'sky', 'violet', 'mint', 'grass', 'rose', 'teal', 'cream'].forEach((col, i) =>
    post(1.5 * Math.cos(i * quarter / 2), 1.5 * Math.sin(i * quarter / 2), col, 0.4));
  level({ id: 'the-walk', twistAt: twistX - 2.8, zone: 0, name: 'The Walk', signs, bodies, plates,
    reset() { for (const show of shows.values()) show.t = 0; },
    tick({ dt, World }) {
      for (const show of shows.values()) show.t = World.plate(show.id).on ? 0 : show.t + dt;
    },
    hint: 'Walk along the path and stop at the signs. Nothing here can go wrong.',
    lesson: 'Turning toward the hidden direction brings a different slice into view.',
    trees: [
      { at: [10, -8, 0, -0.05], size: 1.17, seed: 0.18, rot: [[0, 2, 0.08]] },
      { at: [16, -9, 0.3, -0.05], size: 1.03, seed: 0.66, rot: [[0, 2, 0.71]] },
      { at: [33, 9, 0, -0.05], size: 1.25, seed: 0.92, rot: [[0, 2, 0.38]] }
    ],
    start: { at: [0, 0, 0], pitch: 0 }, goal: [95, 0, 0], shard: [27, 0, 6, 0.6],
    pieces: [
      { c: [47.5, 0, 0], h: [80, 48, 48], top: -0.05, look: 'meadow' },
      // Hedges at the meadow boundary keep even a long detour on safe ground.
      ...[0, 1, 2].flatMap(axis => [-1, 1].map(side => {
        const c = [47.5, 0, 0], h = [80, 48, 48];
        c[axis] += side * (h[axis] - 0.15); h[axis] = 0.15;
        return { c, h, top: 1.85, bottom: -0.1, look: 'meadow', col: 'moss' };
      })),
      { c: [47.5, 0, 0], h: [52.5, 1.2, 0.5], top: 0, look: 'stone', col: 'cream' },
      ...[-1.25, 1.25].map(y => ({ c: [47.5,y,0], h: [52.5,0.05,0.5], top: 0.06, look: 'stone', col: 'sand' }))
    ]
  });
})();
