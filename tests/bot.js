// In-page helpers for the routes: they press keys and step the game, the way a player would.
// Evaluated in the page (as text); the result is window.__bot. See README.md for the list.
module.exports = `
(() => {
  const g = window.__game, K = g.keys, p = g.player;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s, a[3] + b[3] * s];
  const sub = (a, b) => add(a, b, -1), len = (a) => Math.sqrt(dot(a, a)), unit = (a) => add([0, 0, 0, 0], a, 1 / (len(a) || 1));
  const neg = (a) => add([0, 0, 0, 0], a, -1);
  const X = [1, 0, 0, 0], Y = [0, 1, 0, 0], Z = [0, 0, 1, 0], Wv = [0, 0, 0, 1];
  const won = () => g.S.mode === 'won', playing = () => g.S.mode === 'play';
  const B = { log: [] };
  const W = () => g.World;
  const note = (s) => B.log.push(g.S.levelTime.toFixed(1) + 's ' + s + ' @' + p.pos.map((v) => v.toFixed(1)).join(','));

  B.release = () => { for (const k in K) K[k] = false; };
  B.step = (n = 1) => g.sim(1 / 60, n);
  B.wait = (pred, max = 2400) => { B.release(); for (let i = 0; i < max && playing() && !pred(); i++) B.step(); return !!pred(); };
  B.hold = (keys, pred, max = 1200) => { B.release(); for (let i = 0; i < max && playing() && !pred(); i++) { for (const k of keys) K[k] = true; B.step(); } B.release(); return !!pred(); };

  // turn (K/L or J/Ø, whichever rotates forward toward T) until close, then let go: the turn settles onto T exactly.
  // Flat ground only.
  B.face = (T, tol = 0.999999) => {
    B.release();
    for (let guard = 0; guard < 4 && dot(p.F, T) < tol; guard++) {
      const r = dot(p.R, T), a = dot(p.A, T);
      const key = Math.abs(r) >= Math.abs(a) ? (r >= 0 ? 'KeyL' : 'KeyK') : (a > 0 ? 'Semicolon' : 'KeyJ');
      const side = key === 'KeyL' || key === 'KeyK' ? 'R' : 'A';
      const back = { KeyL: 'KeyK', KeyK: 'KeyL', Semicolon: 'KeyJ', KeyJ: 'Semicolon' }[key];
      // already nearly facing it: a short turn does not settle, so swing away first and come back
      if (dot(p.F, T) > 0.96) { K[back] = true; for (let i = 0; i < 60 && dot(p.F, T) > 0.96; i++) B.step(); K[back] = false; B.step(); }
      K[key] = true;
      let best = dot(p.F, T);
      for (let i = 0; i < 400; i++) {
        B.step(); const d = dot(p.F, T);
        if (d > 0.998) break;                                                  // inside the settling window
        if (d < best - 1e-9 && Math.abs(dot(p[side], T)) < 0.02) break;        // passed it (T is not in this plane)
        best = Math.max(best, d);
      }
      K[key] = false;
      B.step(20);
    }
    B.step(2);
    return dot(p.F, T) >= tol;
  };
  // let go, let any settling onto an axis finish, then tap (one frame at a time: a tap never settles) until facing d (or dirFn())
  B.trim = (d, max = 360) => {
    B.release(); B.step();
    for (let i = 0; i < 12 && [p.turn1, p.turn2, p.turn3].some((s) => s.snap); i++) B.step();
    for (let i = 0; i < max && playing(); i++) {
      B.steer(typeof d === 'function' ? d() : d);
      if (!K.KeyK && !K.KeyL && !K.KeyJ && !K.Semicolon) break;
      B.step(); B.release(); B.step();
    }
    B.release(); return true;
  };
  // press whichever turning keys swing forward toward d (within the ground you stand on); returns how well aligned
  B.steer = (d) => {
    const t = sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U))), l = len(t);
    K.KeyK = K.KeyL = K.KeyJ = K.Semicolon = false;
    if (l < 1e-6) return 1;
    const f = dot(p.F, t) / l, r = dot(p.R, t) / l, a = dot(p.A, t) / l;
    // each plane on its own, to within one frame of turning (turns no longer click onto axes while held)
    const tol = 0.006;       // one fresh tap at the slow end of the key ramp
    if (Math.abs(r) > tol || (f < 0 && Math.abs(a) <= tol)) K[r >= 0 ? 'KeyL' : 'KeyK'] = true;
    if (Math.abs(a) > tol) K[a > 0 ? 'Semicolon' : 'KeyJ'] = true;
    return f;
  };
  // how far below a point the floor is (Infinity if more than max away)
  B.drop = (a, max = 1.1) => { let t = 0; for (let i = 0; i < 24; i++) { const d = W().sd(add(a, p.U, -t)); if (d < 0.02) return t; t += d; if (t > max) break; } return Infinity; };
  // walk along the ground to a point
  B.goto = (target, tol = 0.45, max = 1800) => {
    let ok = false;
    for (let i = 0; i < max && playing(); i++) {
      const d = sub(target, p.pos), t = sub(d, add([0, 0, 0, 0], p.U, dot(d, p.U)));
      if (len(t) < tol) { ok = true; break; }
      K.KeyW = B.steer(d) > 0.93;
      B.step();
    }
    B.release(); return ok || won();
  };
  // walk the way dirFn() points until pred(); with hop, jump where the floor ends
  B.follow = (dirFn, pred, max = 2400, hop = false) => {
    let hold = 0;
    for (let i = 0; i < max && playing() && !pred(); i++) {
      K.KeyW = B.steer(dirFn()) > 0.85;
      if (hop && p.grounded && hold <= 0 && B.drop(add(add(p.pos, p.F, 0.38), p.U, 0.3)) === Infinity) hold = 26;
      K.Space = hold > 0; hold--;
      B.step();
    }
    B.release();
    const ok = !!pred();
    if (playing() && [p.turn1, p.turn2, p.turn3].some((s) => s.dir || s.snap)) { B.step(); if ([p.turn1, p.turn2, p.turn3].some((s) => s.snap)) B.trim(dirFn); }
    return ok;
  };
  // walk forward, jumping where the floor ahead ends or steps up, until pred()
  B.advance = (pred, max = 1500) => {
    let hold = 0;
    for (let i = 0; i < max && playing() && !pred(); i++) {
      K.KeyW = true;
      if (p.grounded && hold <= 0) {
        const ledge = W().sd(add(add(p.pos, p.F, 0.55), p.U, 0.45)) < 0.1 && W().sd(add(add(p.pos, p.F, 0.55), p.U, 1.9)) > 0.3;
        if (B.drop(add(add(p.pos, p.F, 0.38), p.U, 0.3)) === Infinity || ledge) hold = 26;
      }
      K.Space = hold > 0; hold--;
      B.step();
    }
    B.release(); return !!pred();
  };
  // at a control sphere: take it, push its marker toward T with whichever keys move it that way, let it settle on T, let go
  B.aim = (T, max = 900) => {
    if (!g.S.engaged) g.toggleEngage();
    if (!g.S.engaged) return false;
    const m = () => g.S.engaged.marker;
    for (let i = 0; i < max && g.S.engaged && dot(m(), T) < 0.999999; i++) {
      B.release();
      if (dot(m(), T) > 0.998) { B.step(20); break; }                         // let go near it: the marker settles onto it
      const want = sub(T, add([0, 0, 0, 0], m(), dot(T, m())));
      let best = null, bv = 0.01;
      for (const [ax, plus, minus] of [[p.R, 'KeyL', 'KeyK'], [p.A, 'Semicolon', 'KeyJ'], [p.U, 'KeyI', 'KeyM'], [p.F, 'KeyW', 'KeyS']]) {
        const v = dot(ax, want); if (Math.abs(v) > bv) { bv = Math.abs(v); best = v > 0 ? plus : minus; }
      }
      if (!best) break;
      K[best] = true; B.step();
    }
    B.release();
    const ok = !!g.S.engaged && dot(m(), T) > 0.9999;
    if (g.S.engaged) g.toggleEngage();
    return ok;
  };
  // a circular road: direction along it (sense +1 / -1) with a pull back onto the centre line
  const ring = (c, u, v, R, sense) => () => { const d = sub(p.pos, c), a = dot(d, u), b = dot(d, v), r = Math.hypot(a, b) || 1;
    const rad = add(add([0, 0, 0, 0], u, a / r), v, b / r), tan = add(add([0, 0, 0, 0], u, -b / r * sense), v, a / r * sense);
    return add(tan, rad, -0.8 * (r - R)); };

  // what the route files get
  B.h = { g, W: g.World, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring };
  // play level i with a route; the route returns one truthy / falsy entry per step
  B.playRoute = (i, route) => {
    g.startLevel(i); B.log = []; B.release(); B.h.W = g.World;
    let steps = [];
    try { const r = route(B.h); steps = Array.isArray(r) ? r : [r]; } catch (e) { B.log.push('THREW ' + e.message + ' ' + String(e.stack).split('\\n')[1]); }
    B.release();
    return { lvl: i, id: g.LEVELS[i].id, won: won(), time: +g.S.levelTime.toFixed(1), falls: g.S.falls, shard: g.World.shards.some((b) => b.shard.got),
      steps: steps.map((s) => (s ? 1 : 0)).join(''), at: p.pos.map((v) => +v.toFixed(2)), U: p.U.map((v) => +v.toFixed(2)), F: p.F.map((v) => +v.toFixed(2)),
      grounded: p.grounded, on: p.ground ? p.ground.name : null, why: g.S.why, log: B.log };
  };
  window.__bot = B;
})();
`;
