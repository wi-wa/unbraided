'use strict';
/* The player: turning, walking, jumping, sticky ground, portals, carrying, the camera that
   follows, and the figure that is drawn.

   The player is a point (the feet) with a velocity and a full 4D frame: forward F, right R,
   hidden A and up U. Up is not fixed: it follows gravity, or the sticky surface underfoot.
   Velocity is only ever changed by forces -- gravity, thrust, contact, traction -- never by
   turning, so where you face and where you are going are independent. */

const Player = (function () {
  const { S, player, cam, held } = Game;
  World.player = player;               // a level's own machinery (tick, drive) may read where you stand and which way you face
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;

  const WALK = 2.6, STRAFE = 2.2;
  const TURN = 0.85, PITCH = 0.7;          // radians per second
  const SNAP = 0.12;                       // rad: let go of a turning key this close to an axis and you settle onto it
  const SNAP_MIN = 0.15;                   // rad: ...if the key turned you at least this far (a short tap to fine-tune never snaps)
  const SNAP_RATE = 2.5;                   // rad/s: how fast you settle
  const MOUSE = 0.0022, WHEEL = 0.0009;    // rad per pixel the mouse moves; per pixel the wheel scrolls
  const MOUSE_HOLD = 0.12;                 // s: a mouse gesture counts as a held key until it has been still this long
  const JUMP = 4.2, JUMP_BOOST = 12, JUMP_HOLD = 0.16;
  const FEET_R = 0.28;                     // the ball you stand on
  const CENTRE = 0.96;                      // height of your middle above your feet
  const GROUND_ACC = 16, FRICTION = 14;    // m/s^2: how hard your feet can push, and brake
  const AIR_ACC = 5;                       // m/s^2 of steering while falling
  const THRUST = 4;                        // m/s^2 from the suit jets when weightless
  const STICK = 16;                        // m/s^2 pulling you onto sticky ground
  const STICK_MAX = 4.5;                   // m/s: arrive faster than this and sticky ground cannot catch you
  const ALIGN_STICK = 16, ALIGN_GROUND = 6, ALIGN_AIR = 2.5;   // rad/s: how fast "up" swings round
  const COYOTE = 0.10, JUMP_BUFFER = 0.12; // seconds of forgiveness around a jump
  const GOAL_R = 0.85;
  const EYE_H = 1.704, EYE_F = 0.18;        // where your eyes are: above your feet, and ahead of your middle

  /** Put the player at the level's start, empty-handed. */
  function placeAtStart() {
    const st = World.start;
    Object.assign(player, {
      pos: st.pos.slice(), vel: [0, 0, 0, 0],
      F: st.F.slice(), R: st.R.slice(), A: st.A.slice(), U: st.U.slice(),
      pitch: st.pitch, grounded: !st.float, air: 0, walkSpeed: 0, walkDir: 1,
      ground: null, groundN: st.U.slice(),   // what you are standing on, and its surface normal
      attached: null, stickN: st.U.slice(), stickLock: 0, hopFrom: null, hopN: st.U.slice(), hopT: 0,
      jumpHold: 0, coyote: 0, jumpBuf: 0, spaceWas: false, portalCool: 0,
      // per-plane turning state: the key last held, and how much settling onto an axis is left after you let go
      turn1: {}, turn2: {}, turn3: {}, twist: {}, tilt: {}, push: [{}, {}, {}, {}], pushOf: null, mouseHold: [{}, {}, {}],
      phase: 0,
    });
    tidy(player);
    S.engaged = null; S.carrying = null;
  }

  // ------------------------------------------------------------ frames and turning
  /** Unit vector with float dust cleared, so an axis-aligned direction holds exact 0s and 1s. */
  function clean(v) {
    const o = v.slice(0, 4);
    for (let i = 0; i < 4; i++) if (Math.abs(o[i]) < 1e-7) o[i] = 0;
    return V4.norm(o);
  }
  const strip = (v, u) => V4.madd(v, u, -V4.dot(v, u));

  /** Re-orthonormalise the whole frame, trusting U most, then F, R, A. */
  function tidy(p) {
    p.U = clean(p.U);
    p.F = clean(strip(p.F, p.U));
    p.R = clean(strip(strip(p.R, p.U), p.F));
    p.A = clean(strip(strip(strip(p.A, p.U), p.F), p.R));
  }

  /** Clean up after a turn in the plane of F and p[moved]. The other two frame vectors are
      the axes of that turn and are not written to at all -- not even to renormalise them. */
  function retidy(p, moved) {
    const fixed = ['R', 'A', 'U'].filter((k) => k !== moved);
    let F = p.F, M = p[moved];
    for (const k of fixed) { F = strip(F, p[k]); M = strip(M, p[k]); }
    F = clean(F);
    p.F = F; p[moved] = clean(strip(M, F));
  }

  /* One step of turning in the plane spanned by X and Y (X turns toward Y when dir > 0; dir 0
     when no key is down). The rotation never leaves that plane.

     While the key is held you turn freely. When you let go within SNAP of an axis (an angle at
     which one of X's world components is zero) that you were turning toward or have just passed,
     the turn eases on round onto it exactly. The axis the turn started from does not count, and a
     short tap (less than SNAP_MIN of turning) never snaps, so you can fine-tune a heading near an axis.
     Returns 'turn' while anything moved, 'click' on the step that lands on the axis, '' if nothing did. */
  function turnPlane(X, Y, dir, step, st, dt) {
    if (dir) {
      if (st.dir !== dir) st.turned = 0;
      V4.rotPair(X, Y, dir * step);
      st.dir = dir; st.turned += step; st.snap = 0;
      return 'turn';
    }
    if (st.dir) {
      // just let go: the nearest angle, either way, at which a component of X passes through zero
      const from = -st.dir * st.turned;            // where this turn began, as an angle from here
      st.dir = 0; st.snap = 0;
      let near = Infinity;
      for (let i = 0; i < 4; i++) {
        const u = X[i], v = Y[i];
        if (Math.abs(u) < 1e-7 && Math.abs(v) < 1e-7) continue;   // stays 0 all the way round this plane
        // X_i(a) = u cos a + v sin a = 0  at  a = atan2(-u, v) (mod pi)
        let r = Math.atan2(-u, v);
        r -= Math.PI * Math.round(r / Math.PI);
        if (Math.abs(r - from) < 1e-4) continue;    // the axis you set out from
        if (Math.abs(r) < Math.abs(near)) near = r;
      }
      if (st.turned >= SNAP_MIN && Math.abs(near) <= SNAP && Math.abs(near) > 1e-9) st.snap = near;
    }
    if (!st.snap) return '';
    const k = Math.sign(st.snap) * Math.min(Math.abs(st.snap), SNAP_RATE * dt);
    V4.rotPair(X, Y, k);
    st.snap -= k;
    if (Math.abs(st.snap) > 1e-12) return 'turn';
    st.snap = 0;
    return 'click';
  }

  /** True when nothing tells you which way is up: no gravity to speak of, nothing underfoot. */
  function adrift() {
    return !player.grounded && !player.attached && V4.len(World.gravity(player.pos, true)) < 0.3;
  }

  /* The three turning controls: K/L, J/Ø, I/M. The mouse does the same: left / right as K / L,
     up / down as Ø / J, the wheel as I / M. Moving it counts as holding the key until it has been
     still for MOUSE_HOLD, so letting it rest near an axis settles you onto it, as letting go of a key does.
     Each gives { dir, step }: step null means a key, which turns at its own rate. */
  function controls(dt) {
    const m = Game.mouse, p = player;
    const amt = [m.x * MOUSE, -m.y * MOUSE, -m.wheel * WHEEL];
    m.x = m.y = m.wheel = 0;
    return [held('KeyL') - held('KeyK'), held('Semicolon') - held('KeyJ'), held('KeyI') - held('KeyM'),
      S.twistAvailable ? held('KeyO') - held('KeyU') : 0].map((k, i) => {
      const h = i === 3 ? p.twist : p.mouseHold[i];
      if (k) {
        const age = h.key === k ? h.age : 0, ramp = Math.min(dt, 0.30 - age);
        h.key = k; h.age = age + ramp; h.t = 0;
        const gain = ramp * (0.25 + 0.75 * (age + ramp / 2) / 0.30) + dt - ramp;
        return { dir: k, step: null, duration: 1.5 * gain };
      }
      h.key = 0;
      if (amt[i]) { h.t = MOUSE_HOLD; h.dir = Math.sign(amt[i]); return { dir: h.dir, step: Math.abs(amt[i]) }; }
      if (h.t > 0) { h.t -= dt; return { dir: h.dir, step: 0 }; }
      return { dir: 0, step: 0 };
    });
  }

  function updateTurning(dt) {
    const p = player;
    const [c1, c2, c3, twist] = controls(dt), t1 = c1.dir, t2 = c2.dir, t3 = c3.dir;
    const step = (c, rate) => (c.step === null ? rate * (c.duration ?? dt) : c.step);
    let clicked = false;

    const rotation = turnPlane(p.R, p.A, twist.dir, step(twist, TURN), p.twist, dt);
    if (rotation) {
      p.R = clean(strip(strip(p.R, p.F), p.U));
      p.A = clean(strip(strip(strip(p.A, p.F), p.U), p.R));
      clicked = rotation === 'click';
    }

    if (S.engaged) {
      // you have hold of a control sphere: the same keys push its marker instead.
      // K/L toward your left / right, J/Ø through the hidden axis, I/M up / down, W/S away / toward.
      if (p.pushOf !== S.engaged) { p.pushOf = S.engaged; p.push = [{}, {}, {}, {}]; }
      const m = S.engaged.marker;
      [[c1, p.R], [c2, p.A], [c3, p.U], [{ dir: held('KeyW') - held('KeyS'), step: null }, p.F]].forEach(([c, axis], i) => {
        const y = strip(axis, m), l = V4.len(y);
        if (l < 1e-4) return;
        if (turnPlane(m, V4.scale(y, 1 / l), c.dir, step(c, TURN), p.push[i], dt) === 'click') clicked = true;
      });
      S.engaged.marker = clean(m);
      if (S.engaged.console.snap && !t1 && !t2 && !t3 && !held('KeyW') && !held('KeyS')) S.engaged.marker = V4.toward(S.engaged.marker, World.nearAxis(S.engaged.marker), 2.5 * dt);
      if (clicked) Sfx.click();
      return;
    }

    // K/L (mouse left / right): forward <-> right. J/Ø (mouse down / up): forward <-> hidden.
    let r = turnPlane(p.F, p.R, t1, step(c1, TURN), p.turn1, dt);
    if (r) { retidy(p, 'R'); clicked = clicked || r === 'click'; }
    r = turnPlane(p.F, p.A, t2, step(c2, TURN), p.turn2, dt);
    if (r) { retidy(p, 'A'); clicked = clicked || r === 'click'; }

    if (adrift()) {
      // weightless and touching nothing: I/M pitch your whole body, forward <-> up, about your middle
      const c = V4.madd(p.pos, p.U, CENTRE);
      r = turnPlane(p.F, p.U, t3, step(c3, TURN), p.turn3, dt);
      if (r) { retidy(p, 'U'); p.pos = V4.madd(c, p.U, -CENTRE); clicked = clicked || r === 'click'; }
    } else {
      // otherwise I/M only tilt the gaze: they never change where you walk. Let go near level and it levels.
      const st = p.tilt;
      if (t3) { if (st.dir !== t3) { st.from = p.pitch; st.turned = 0; } const s = step(c3, PITCH); st.turned += s; p.pitch = clamp(p.pitch + t3 * s, -1.45, 1.45); st.dir = t3; st.snap = false; }
      else if (st.dir) { st.dir = 0; st.snap = st.turned >= SNAP_MIN && Math.abs(p.pitch) <= SNAP && p.pitch !== 0 && st.from !== 0; }
      if (st.snap) {
        p.pitch -= Math.sign(p.pitch) * Math.min(Math.abs(p.pitch), SNAP_RATE * dt);
        if (p.pitch === 0) { st.snap = false; clicked = true; }
      }
    }
    if (clicked) Sfx.click();
  }

  // ------------------------------------------------------------ control spheres
  function nearConsole() {
    let best = null, bd = 2.0;
    for (const c of World.consoles) {
      const d = V4.dist(V4.madd(player.pos, player.U, CENTRE), c.c) - c.P[0];
      if (d < bd && d < (c.console.reach || 2.0)) { bd = d; best = c; }     // console.reach: a sphere that has to be stood right by
    }
    return best;
  }
  function nearBlock() { return World.blockNear(holdPoint(0, 0.8)); }
  function toggleEngage() {
    if (S.engaged) { if (S.engaged.console.snap) S.engaged.marker = World.nearAxis(S.engaged.marker); S.engaged = null; Sfx.engage(); return; }
    const c = nearConsole();
    // empty-handed by a sphere and a block at once, E takes whichever is nearer
    const nb = !S.carrying && c ? nearBlock() : null;
    const blockFirst = nb && V4.dist(holdPoint(0, 0.8), nb.c) - nb.P[0] < V4.dist(centreOf(player), c.c) - c.P[0];
    if (c && !blockFirst && (player.grounded || player.attached)) { S.engaged = c; Sfx.engage(); return; }
    // nothing to steer: E picks a block up, or sets down the one you are carrying
    if (S.carrying) {
      const to = holdPoint(1.5, 0.55), clear = S.carrying.hoop || !throughWall(V4.madd(to, player.U, 0.4), to, null);
      if (clear && World.putDown(S.carrying, to, player.U)) { S.carrying = null; Sfx.put(); } else Sfx.nope();
    } else {
      const b = nearBlock();
      if (b && (b.hoop || !throughWall(V4.madd(b.c, player.U, b.P[0]), b.c, b))) { World.pickUp(b); S.carrying = b; carryBlock(); Sfx.pick(); }
      else if (b) Sfx.nope();
    }
  }

  // ------------------------------------------------------------ carrying
  /** A block may not pass through a wall: it does if both a high line (from your chest to `high`) and a low line
      (from your knees to `low`) are blocked. Over a railing or under an arch, one of them is clear. */
  function throughWall(high, low, ignore) {
    return !World.clearPath(centreOf(player), high, ignore) && !World.clearPath(holdPoint(0, 0.3), low, ignore);
  }
  /** A point in front of you: `f` metres ahead, `u` above your feet. */
  function holdPoint(f, u) { return V4.madd(V4.madd(player.pos, player.F, f), player.U, u); }
  /** What you carry rides in front of your chest and turns with you, in all four directions. */
  function carryBlock() {
    const b = S.carrying, p = player;
    if (b && b.hoop) World.holdHoop(b, p);         // a hoop stays as it was when you took it (and is solid: see World.hoopGuard)
    else if (b) {
      // Sweep the block along the reach so a thin wall cannot disappear between samples.
      let forward = Math.min(0, World.sd(holdPoint(0, 0.7)) - b.P[0]);
      for (let i = 0; i < 20 && forward < 1.5; i++) {
        const clearance = World.sd(holdPoint(forward, 0.7)) - b.P[0];
        if (clearance < 0.005) break;
        forward = Math.min(1.5, forward + clearance);
      }
      World.hold(b, holdPoint(forward, 0.7), M4.fromCols(p.F, p.R, p.A, p.U));
    }
  }

  // ------------------------------------------------------------ player physics
  const centreOf = (p) => V4.madd(p.pos, p.U, CENTRE);

  /** Swing the whole frame so that up becomes `up`, by the shortest rotation. */
  function alignUp(up) {
    const p = player;
    if (V4.dot(p.U, up) > 1 - 1e-12) return;
    const c = centreOf(p), T = V4.turnTo(p.U, up);
    p.F = T(p.F); p.R = T(p.R); p.A = T(p.A); p.U = up.slice();
    tidy(p);
    if (!p.grounded && !p.attached) p.pos = V4.madd(c, p.U, -CENTRE);   // in the air you turn about your middle
  }

  function teleport(e) {
    const p = player, c = World.portalPoint(e, centreOf(p));
    for (const k of ['F', 'R', 'A', 'U']) p[k] = World.portalVec(e, p[k]);
    tidy(p);
    p.vel = World.portalVec(e, p.vel);
    p.pos = V4.madd(c, p.U, -CENTRE);
    p.grounded = false; p.attached = null; p.ground = null; p.portalCool = 0.15;
    Sfx.portal();
  }

  function substep(h, frameDt, mv, sv) {
    const p = player;
    const g = World.gravity(p.pos), gg = World.gravity(p.pos, true), gl = V4.len(gg), weightless = gl < 0.3;

    // --- which way is up: the sticky surface underfoot, else against gravity, else unchanged
    if (p.attached) alignUp(V4.toward(p.U, p.stickN, ALIGN_STICK * h));
    else if (!weightless) {
      const up = V4.scale(gg, -1 / gl), rate = (p.grounded ? ALIGN_GROUND : ALIGN_AIR) * h;
      // dead upside down there is no shortest way round: tip forward, inside your own slice
      alignUp(V4.toward(p.U, V4.dot(p.U, up) < -0.995 ? p.F : up, rate));
    }

    // --- forces
    // standing on something, only the part of gravity that presses you into it counts:
    // your feet grip, so you do not creep down slopes
    const acc = p.attached ? V4.scale(p.stickN, -STICK) : (p.grounded ? V4.scale(p.groundN, V4.dot(g, p.groundN)) : g.slice());
    if (!p.grounded && !p.attached) {
      if (weightless) {
        const lift = held('Space') && p.jumpHold <= 0 && !S.engaged ? 1 : 0;
        for (let i = 0; i < 4; i++) acc[i] += (p.F[i] * mv + p.R[i] * sv + p.U[i] * lift) * THRUST;
      } else {
        // a little steering in the air: it can bring you up to walking speed in a direction, no more
        for (const [d, k, cap] of [[p.F, mv, mv > 0 ? WALK : WALK * 0.65], [p.R, sv, STRAFE]]) {
          if (k && V4.dot(p.vel, d) * k < cap) for (let i = 0; i < 4; i++) acc[i] += d[i] * k * AIR_ACC;
        }
      }
    }
    if (p.hopFrom && !p.attached && p.stickLock <= 0) for (let i = 0; i < 4; i++) acc[i] -= p.hopN[i] * (World.level.hop || STICK);   // straight back down
    const before = centreOf(p);
    for (let i = 0; i < 4; i++) { p.vel[i] += acc[i] * h; p.pos[i] += p.vel[i] * h; }

    // --- contact: three balls up your body, pushed out of whatever they are in
    const wasGrounded = p.grounded, wasOn = p.attached;
    p.grounded = false; p.ground = null;
    let under = null;                      // what the ball at your feet is touching, if anything
    for (const [hgt, r] of [[FEET_R, FEET_R], [0.70, 0.27], [1.15, 0.27], [1.61, 0.25]]) {
      const c = V4.madd(p.pos, p.U, hgt);
      if (World.inThroat(c)) continue;
      const feet = hgt === FEET_R;
      const d = World.sd(c), body = World.lastBody;
      if (!body || d >= r + (feet ? 0.06 : 0)) continue;
      const n = World.normal(c);
      const vb = World.velAt(body, c, frameDt);
      const vn = (p.vel[0] - vb[0]) * n[0] + (p.vel[1] - vb[1]) * n[1] + (p.vel[2] - vb[2]) * n[2] + (p.vel[3] - vb[3]) * n[3];
      if (d < r) {
        for (let i = 0; i < 4; i++) p.pos[i] += n[i] * (r - d);
        // hit sticky ground too fast and it cannot catch you: you bounce
        const bounce = body.sticky && !wasOn && body !== p.hopFrom && vn < -STICK_MAX;
        if (bounce) p.stickLock = 0.5;
        if (vn < 0) for (let i = 0; i < 4; i++) p.vel[i] -= n[i] * vn * (bounce ? 1.5 : 1);
      }
      if (!feet) continue;
      under = { body, n, vn };
      if (V4.dot(n, p.U) > 0.6 && vn < 0.8) {
        if (d > r && wasGrounded) for (let i = 0; i < 4; i++) p.pos[i] -= n[i] * (d - r);   // keep your feet down on the way downhill
        if (d <= r || wasGrounded) { p.grounded = true; p.ground = body; p.groundN = n; }
      }
    }

    // --- sticky ground holds on to you until you jump, or walk off it onto other ground
    if (p.stickLock > 0) p.attached = null;
    else if (!wasOn) {
      // it catches you only if you arrive gently enough
      if (under && under.body.sticky && (under.vn > -STICK_MAX || under.body === p.hopFrom)) { p.attached = under.body; p.stickN = under.n; }
    } else if (under) {
      // a kerb. You cannot step over the edge of sticky ground, only slide along it: if
      // there is no ground straight beneath your feet, you are moved back to where there is.
      const c = V4.madd(p.pos, p.U, FEET_R), probe = V4.madd(c, p.stickN, -(Math.max(World.sd(c), 0) + 0.12)), gap = World.sd(probe);
      const out = gap > 0 ? strip(World.normal(probe), p.stickN) : null, ol = out ? V4.len(out) : 0;
      // (a crack with more ground just beyond it is not an edge)
      if (ol > 1e-3 && World.sd(V4.madd(probe, out, 0.2 / ol)) > 0) {
        const vb = World.velAt(wasOn, c, frameDt), vo = V4.dot(V4.sub(p.vel, vb), out) / ol;
        p.pos = V4.madd(p.pos, out, -gap / ol);
        if (vo > 0) p.vel = V4.madd(p.vel, out, -vo / ol);
        // the ground may still be turning under you (a twist): take its slope from just inside the edge
        const n2 = World.normal(V4.madd(V4.madd(p.pos, p.U, FEET_R), out, -0.06 / ol));
        if (V4.dot(n2, p.stickN) > 0.9) p.stickN = n2;
      } else if (V4.dot(under.n, p.stickN) > 0.7) {
        if (under.body.sticky) { p.attached = under.body; p.stickN = under.n; }
        else p.attached = null;              // onto ordinary ground that carries straight on
      }                                      // (anything steeper is a wall: you stay as you are)
    } else {
      const c = V4.madd(p.pos, p.U, FEET_R);
      if (World.sdBody(wasOn, c) > FEET_R + 0.45) p.attached = null;
    }
    if (p.attached) { p.grounded = true; p.ground = p.attached; p.groundN = p.stickN; }

    // --- traction: your feet push you toward the speed you are asking for, and brake you
    // when you ask for none. This is the only thing that ever turns your velocity.
    if (p.grounded) {
      const n = p.groundN, c = V4.madd(p.pos, p.U, FEET_R), vb = World.velAt(p.ground, c, frameDt);
      const vt = strip(V4.sub(p.vel, vb), n);
      let want = [0, 0, 0, 0];
      if (mv || sv) {
        const fT = strip(p.F, n), rT = strip(p.R, n), diag = mv && sv ? Math.SQRT1_2 : 1;
        const fwd = mv > 0 ? WALK : (mv < 0 ? -WALK * 0.65 : 0);
        want = V4.madd(V4.scale(fT, fwd * diag / (V4.len(fT) || 1)), rT, sv * STRAFE * diag / (V4.len(rT) || 1));
      }
      const dv = V4.sub(want, vt), l = V4.len(dv), lim = ((mv || sv) ? GROUND_ACC : FRICTION) * h;
      if (l > 1e-9) for (let i = 0; i < 4; i++) p.vel[i] += dv[i] * (l > lim ? lim / l : 1);
    }

    // --- portals: your middle going through the face carries all of you through
    if (p.portalCool <= 0) {
      const e = World.portalCrossed(before, centreOf(p));
      if (e) teleport(e);
    }
  }

  /** One frame of the player. Returns why you were lost ('fell', 'adrift', 'star'), or ''. */
  function updatePlayer(dt) {
    const p = player;
    updateTurning(dt);
    if (S.engaged && (!nearConsole() || !(p.grounded || p.attached))) S.engaged = null;

    const mv = S.engaged ? 0 : held('KeyW') - held('KeyS'), sv = S.engaged ? 0 : held('KeyD') - held('KeyA');

    // --- jumping: a kick along your up, on top of whatever the ground was doing, plus a
    // short burst of thrust while Space stays down. A press just before landing, or just
    // after walking off an edge, still counts.
    const space = !!held('Space') && !S.engaged;
    if (space && !p.spaceWas) p.jumpBuf = JUMP_BUFFER;
    p.spaceWas = space;
    p.coyote = p.grounded ? COYOTE : p.coyote - dt;
    if (p.jumpBuf > 0 && p.coyote > 0) {
      const n = p.attached ? p.stickN : p.U;
      const vb = World.velAt(p.ground, V4.madd(p.pos, p.U, FEET_R), dt);
      const vn = V4.dot(V4.sub(p.vel, vb), n);
      for (let i = 0; i < 4; i++) p.vel[i] += n[i] * (JUMP - vn);
      // hopping off sticky ground, your boots keep hold of it at a distance and bring you back
      // (a level may set `hop`: the pull in m/s², 16 if it says nothing; more keeps a hop short, 0 lets go for good)
      p.hopFrom = p.attached; p.hopN = p.stickN.slice(); p.hopT = p.attached && World.level.hop !== 0 ? 4 : 0;
      p.grounded = false; p.attached = null; p.stickLock = 0.45 * STICK / (World.level.hop || STICK);
      p.coyote = 0; p.jumpBuf = 0; p.jumpHold = JUMP_HOLD;
      Sfx.jump();
    }
    p.jumpBuf -= dt;
    if (p.jumpHold > 0) {
      if (space) for (let i = 0; i < 4; i++) p.vel[i] += p.U[i] * JUMP_BOOST * dt;
      p.jumpHold -= dt;
    }
    p.stickLock = Math.max(0, p.stickLock - dt);
    p.hopT = Math.max(0, p.hopT - dt);
    if (p.attached || p.hopT <= 0) p.hopFrom = null;
    p.portalCool = Math.max(0, p.portalCool - dt);

    // --- move, in steps short enough that nothing thin gets skipped
    const steps = clamp(Math.ceil(V4.len(p.vel) * dt / 0.09), 1, 10);
    for (let i = 0; i < steps; i++) substep(dt / steps, dt, mv, sv);
    if (p.grounded) p.jumpHold = 0;

    p.walkSpeed = p.grounded ? Math.hypot(V4.dot(p.vel, p.F), V4.dot(p.vel, p.R)) : 0;
    p.walkDir = V4.dot(p.vel, p.F) >= -0.1 ? 1 : -1;
    if (p.ground && p.ground.dyn >= 0) p.walkSpeed = (mv || sv) ? WALK : 0;   // riding: legs only move if you are walking on it
    p.air += ((p.grounded ? 0 : 1) - p.air) * Math.min(1, dt * 12);
    p.phase += p.walkSpeed * dt * 3.4;

    // --- lost: fallen below everything, or drifted off into space
    const B = World.bounds;
    let lost = '';
    if (World.gravMode === 'down' ? p.pos[3] < World.killW : V4.dist(p.pos, B.centre) > B.radius + 14) lost = World.gravMode === 'wells' ? 'adrift' : 'fell';
    else if (World.gravMode !== 'down' && World.inCore(centreOf(p))) lost = 'star';
    // spheres that set which way is down all show it, and changing it takes the sphere out of your hands
    if (World.gravMode === 'dir') {
      if (S.engaged && S.engaged.console.gravity && V4.dot(S.gdown || World.gdown, World.gdown) < 0.5) { S.engaged = null; Sfx.engage(); }
      S.gdown = World.gdown.slice();
      for (const c of World.consoles) if (c.console.gravity && c !== S.engaged) c.marker = World.gdown.slice();
    }
    return lost || World.caught(p);
  }

  function checkGoal() {
    const p = player;
    // standing at the beacon, the right way up (it may be on the other face of what you are on)
    return p.grounded && V4.dist(p.pos, World.goal) < GOAL_R && V4.dot(p.U, World.goalUp) > 0.6;
  }

  // ------------------------------------------------------------ camera
  function updateCamera() {
    const p = player;
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const L = V4.madd(V4.scale(p.F, cp), p.U, sp);          // where you look
    const CU = V4.madd(V4.scale(p.F, -sp), p.U, cp);        // screen-up
    cam.L = L; cam.U = CU; cam.R = p.R.slice(); cam.A = p.A.slice();

    // first person: your eyes, inside the ball you collide with, so they never go into a wall
    cam.pos = V4.madd(V4.madd(p.pos, p.U, EYE_H), p.F, EYE_F);
  }

  // ------------------------------------------------------------ figure
  const NCAP = Shaders.NCAP;
  const capA = new Float32Array(NCAP * 4), capB = new Float32Array(NCAP * 4), capR = new Float32Array(NCAP);
  function setCap(i, a, b, r) { capA.set(a, i * 4); capB.set(b, i * 4); capR[i] = r; }

  /* The body is 13 four-dimensional capsules: head, torso, 2x(upper arm, forearm),
     2x(thigh, shin, foot), backpack. Arms and legs lie in the forward/right/up
     hyperplane, which is exactly the slice the camera shows. */
  function buildFigure() {
    const p = player, F = p.F, R = p.R, U = p.U;
    const off = (b, f, r, height) => { const u = 1.2 * height; return [b[0] + F[0] * f + R[0] * r + U[0] * u, b[1] + F[1] * f + R[1] * r + U[1] * u,
      b[2] + F[2] * f + R[2] * r + U[2] * u, b[3] + F[3] * f + R[3] * r + U[3] * u]; };
    const walk = clamp((p.walkSpeed || 0) / WALK, 0, 1);
    const dir = p.walkDir || 1;
    const air = p.air, ph = p.phase;
    const TH = 0.33, SH = 0.33, FR = 0.035;          // thigh and shin lengths, foot radius (a slim figure: in first person you look down past it)

    const legs = [0, 1].map((s) => {
      const phi = ph + s * Math.PI;
      let th = 0.62 * Math.sin(phi) * walk * dir;
      let kb = 0.9 * Math.max(0, Math.cos(phi)) * walk + 0.08;
      th = lerp(th, 0.75, air); kb = lerp(kb, 1.35, air);
      return { th, kb, drop: TH * Math.cos(th) + SH * Math.cos(th - kb) };
    });
    const hipH = lerp(Math.max(legs[0].drop, legs[1].drop) + FR + 0.01, 0.62, air);
    const lean = 0.10 * walk * dir;
    const breathe = 0.008 * Math.sin(S.time * 2.2);

    const hip = off(p.pos, 0, 0, hipH);
    const chest = off(p.pos, lean, 0, hipH + 0.36 + breathe);
    const head = off(p.pos, lean * 1.5, 0, hipH + 0.69 + breathe);
    setCap(0, head, head, 0.13);
    setCap(1, hip, chest, 0.075);

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const sh = off(p.pos, lean, side * 0.15, hipH + 0.40 + breathe);
      let elbow, hand;
      if (s === 1 && S.engaged) {      // the steering arm points along the gaze
        elbow = V4.madd(sh, cam.L, 0.22);
        hand = V4.madd(elbow, cam.L, 0.24);
      } else {
        const sw = -0.75 * Math.sin(ph + s * Math.PI) * walk * dir;
        const out = 0.14 + 1.0 * air;
        const a2 = sw + 0.25 + 0.45 * walk;
        elbow = off(sh, Math.sin(sw) * Math.cos(out) * 0.23, side * Math.sin(out) * 0.23, -Math.cos(sw) * Math.cos(out) * 0.23);
        hand = off(elbow, Math.sin(a2) * Math.cos(out) * 0.23, side * Math.sin(out) * 0.23, -Math.cos(a2) * Math.cos(out) * 0.23);
      }
      setCap(2 + s, sh, elbow, 0.032);
      setCap(4 + s, elbow, hand, 0.028);
    }

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1, g = legs[s];
      const hj = off(p.pos, 0, side * 0.065, hipH);
      const knee = off(hj, Math.sin(g.th) * TH, 0, -Math.cos(g.th) * TH);
      const a = g.th - g.kb;
      const foot = off(knee, Math.sin(a) * SH, 0, -Math.cos(a) * SH);
      setCap(6 + s, hj, knee, 0.042);
      setCap(8 + s, knee, foot, FR);
      setCap(10 + s, foot, off(foot, 0.13, 0, 0), FR);
    }
    setCap(12, off(p.pos, lean - 0.12, 0, hipH + 0.12), off(p.pos, lean - 0.12, 0, hipH + 0.30), 0.06);
  }

  return {
    place: placeAtStart, tidy, update: updatePlayer, atGoal: checkGoal, updateCamera, buildFigure, caps: { capA, capB, capR },
    toggleEngage, nearConsole, nearBlock, carryBlock, centreOf, adrift,
  };
})();
