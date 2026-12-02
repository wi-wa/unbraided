'use strict';
// Carousel. A wheel with one seat, and a seat that stays level wherever the wheel takes it.
//   Each push of a control sphere's marker from one axis onto another turns the wheel a quarter, in
//   the plane of those two axes: what lies in that plane swings round, what is square to it stays.
//   So the seat moves only when the marker is pushed along the seat's own line; otherwise the push
//   only turns the axle, or pivots the wheel about the seat. The sphere rides on the seat, so you
//   steer from aboard and get off wherever the seat stops. Three ledges stand round the wheel at the
//   height of its hub: the crate's (along z, out of your slice), the violet plate's, and the beacon's
//   behind a violet door.
//  1. Step onto the seat at the bottom of the wheel and take its sphere (E).
//  2. Push the marker up (I), from z onto w: the wheel turns a quarter in z-w, lifting you up and out of your slice to a ledge you could not see (the wheel ends lying flat).
//  3. Let go (E), step onto the ledge and pick up the crate (E). Back on the seat, take the sphere again.
//  4. Push the marker onto y: the wheel stands up again, pivoting about the line of your seat; the seat, square to the w-y plane, stays where it is.
//  5. Push it onto -z: a quarter turn in y-z swings you round, level, back into your slice to the ledge with the violet plate.
//  6. Set the crate on the plate (E): the violet door on the beacon's ledge slides aside.
//  7. Back on the seat, push the marker onto x: that only turns the axle; the seat, square to the z-x plane, stays put.
//  8. Push it onto -y: a quarter turn in x-y, a carousel in your own slice, round to the beacon's ledge.
//  9. Walk through the open door to the beacon.
//   Shard: above the top of the wheel. Ride the seat up there and jump.
//   (Fall, and you are back on the floor below the wheel: its own sphere steers the same wheel, to bring the seat down to you.)
(() => {
  const R = 3.4, HW = 3.42;                // the wheel's radius, and the height of its hub (the seat at the bottom is a 0.14 step up from the floor)
  const LEDGE = HW + 0.12;                 // the seat's deck is this high when the seat is level with the hub
  // the seat: always at the end of the wheel's first spoke, never turning
  const seat = (b, ctx) => { const f = ctx.World.body('wheel').mech.frame[0]; b.c = [R * f[0], R * f[1], R * f[2], HW + R * f[3] + 0.04]; };
  const pylon = (x, y, z, top, bottom = -4) => ({ c: [x, y, z], h: [0.12, 0.12, 0.12], top, bottom, look: 'stone', col: 'slate' });
  const ledge = (c, h) => ({ c, h, top: LEDGE, thick: 0.2, look: 'metal', col: 'steel' });
  level({
    id: 'carousel', zone: 1,
    name: 'Carousel',
    hint: 'A wheel with one seat, which stays level wherever the wheel takes it. The sphere on the seat steers the wheel: take it (E) and push its marker (K L, J Ø, I M, W S) from one axis onto another, and the wheel turns a quarter in the plane of those two axes. Whatever lies in that plane swings round; whatever is square to it stays where it is. The sphere on the floor steers the same wheel from below. E also picks up the crate and sets it down.',
    lesson: 'A ring turns in a plane, and a plane is two axes. Lying in x and y the wheel was a carousel; standing in a plane with w it lifted you; holding z it carried you out of your slice to a ledge you could not see. Each push turned it a quarter between the axis the marker left and the one it reached, so the seat moved only when you pushed along its own line.',
    signs: [{ at: [-2.8,-1.3,0], face: [0,1,0], title: 'Steering a wheel',
      text: 'Take a control sphere with [E] and move its marker from one axis to another. Watch the seat as you do it. The wheel turns in the plane shared by those two directions.' }],
    enemies: [{ kind: 'drifter', at: [0,1.1,0,HW], plane: [[1,0,0,0],[0,0,0,1]], radius: R+1.4 },
      { kind: 'drifter', at: [1.15,0,0,HW+1.1], plane: [[0,1,0,0],[0,0,1,0]], radius: R }],
    start: { at: [-4.2, -0.3, 0] },
    goal: [7.8, 0, 0],
    pieces: [
      // the floor below the wheel, where the seat comes to rest
      { c: [-1.9, 0, 0], h: [3.1, 2.0, 2.0], top: 0, thick: 0.25, look: 'metal', col: 'hull' },
      { c: [-4.0, 1.4, 0], h: [0.06, 0.06, 0.06], top: 0.4, bottom: 0, look: 'stone', col: 'slate' },
      // the ledges at the height of the hub: the crate's (along +z), the plate's (+y), the beacon's (+x)
      ledge([0, 0, 6.025], [1.0, 1.0, 1.575]),
      ledge([0, 6.025, 0], [1.0, 1.575, 1.0]),
      ledge([5.25, 0, 0], [0.8, 1.0, 1.0]),
      // the violet door, and the beacon's terrace behind it
      { c: [6.18, 0, 0], h: [0.12, 1.4, 1.4], top: LEDGE + 2.4, bottom: LEDGE - 0.6, col: 'violet', name: 'door', gate: { when: 'g', by: [0, 2.9, 0], time: 1.2 } },
      { c: [7.6, 0, 0], h: [1.3, 1.2, 1.2], top: LEDGE, thick: 0.3, look: 'metal', col: 'hull' },
      // what they stand on
      pylon(-3.6, 0, 0, -0.25), pylon(0, 0, 0, -0.25), pylon(0, 0, 5.2, LEDGE - 0.2), pylon(0, 0, 7.0, LEDGE - 0.2), pylon(0, 5.2, 0, LEDGE - 0.2), pylon(0, 7.0, 0, LEDGE - 0.2),
      pylon(5.4, 0, 0, LEDGE - 0.2), pylon(7.6, 0, 0, LEDGE - 0.3), pylon(8.5, 0.9, 0.9, LEDGE - 0.3), pylon(8.5, -0.9, -0.9, LEDGE - 0.3),
    ],
    bodies: [
      // the wheel: a slim ring to show its plane, two spokes and a hub, all turning together; drawn, not solid
      { shape: 'ring', at: [0, 0, 0, HW], P: [R, 0.1, 0.1, 0.1], ghost: true, look: 'machine', col: ['mustard', 'orange'], name: 'wheel',
        mech: { link: true, console: ['seat', 'home'], spin: 0, slew: 0.5, plane: [[0, 0, 0, -1], [0, 1, 0, 0]] } },
      { shape: 'box', at: [0, 0, 0, HW], P: [0.035, 0.035, 0.035, R], ride: 'wheel', ghost: true, look: 'machine', col: 'steel', name: 'spoke' },
      { shape: 'box', at: [0, 0, 0, HW], P: [0.035, R, 0.035, 0.035], ride: 'wheel', ghost: true, look: 'machine', col: 'steel', name: 'spoke' },
      { shape: 'c16', at: [0, 0, 0, HW], P: [0.4], ride: 'wheel', ghost: true, col: ['violet', 'cream'], name: 'hub' },
      // the seat, and the sphere that rides on it
      { shape: 'box', at: [0, 0, 0, HW - R + 0.04], P: [0.75, 0.75, 0.75, 0.08], look: 'mover', col: 'mint', name: 'seat', drive: seat },
      { shape: 'box', at: [0.6, 0.6, 0, HW - R + 1.04], P: [0.035, 0.035, 0.035, 0.92], ride: 'seat', ghost: true, look: 'machine', col: 'steel', name: 'post' },
      { shape: 'glome', at: [0.6, 0.6, 0, HW - R + 2.02], P: [0.28], ride: 'seat', console: { id: 'seat', marker: [0, 0, 1, 0], snap: true }, name: 'seat sphere' },
      // the sphere on the floor, for bringing the seat back down
      { shape: 'glome', at: [-4.0, 1.4, 0, 0.75], P: [0.35], console: { id: 'home', marker: [0, 0, 1, 0], snap: true }, name: 'floor sphere' },
    ],
    plates: [{ id: 'g', at: [0, 7.0, 0, LEDGE], r: 0.5, col: 'violet' }],
    blocks: [{ at: [0, 0, 7.0, LEDGE + 0.35], col: 'mustard', name: 'crate' }],
    shard: [0, 0, 0, HW + R + 2.1],
    // the seat's sphere answers only while you stand on the seat, so it can never leave you behind on a ledge
    tick: (ctx) => {
      const W = ctx.World, P = W.player, s = W.body('seat'), c = W.console('seat');
      if (!s || !c || !c.last) return;
      const on = !!(P && P.pos && (P.ground === s || (Math.abs(P.pos[0] - s.c[0]) < 0.85 && Math.abs(P.pos[1] - s.c[1]) < 0.85 && Math.abs(P.pos[2] - s.c[2]) < 0.85 && P.pos[3] - s.c[3] > -0.1 && P.pos[3] - s.c[3] < 0.7)));
      if (!on) c.marker = c.last.slice();
    },
    solids: [
      { t: 'c24', at: [-3, -6.5, 2, 5.5], P: [0.8], spin: [[0, 2, 0.4], [1, 3, 0.27]], col: ['violet', 'pink'], bob: 0.12 },
      { t: 'duo', at: [3.5, 4.5, -5, 6.5], P: [0.9, 0.9], rot: [[0, 2, 0.7], [1, 3, 0.5]], col: ['mint', 'teal'], bob: 0.1 },
      { t: 'tiger', at: [9.5, -4.5, 3, 1.5], P: [0.85, 0.85, 0.28], rot: [[1, 2, 0.6]], spin: [[0, 2, 0.3], [1, 3, 0.2]], col: ['orange', 'ink'], bob: 0.12 },
    ],
  });
})();
