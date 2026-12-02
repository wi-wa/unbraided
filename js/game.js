'use strict';
/* Game logic: levels, input, player physics, the figure, HUD.

   The player is a point (the feet) with a velocity and a full 4D frame: forward F, right R,
   hidden A and up U. Up is not fixed: it follows gravity, or the sticky surface underfoot.
   Velocity is only ever changed by forces -- gravity, thrust, contact, traction -- never by
   turning, so where you face and where you are going are independent.

   Monsters and bolts from the earlier wave game are still here but switched off: they only
   come alive in a level that lists `monsters`. */

(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const TEST = params.has('test');

  // ------------------------------------------------------------ helpers
  let seed = TEST ? 20261201 : (Date.now() ^ 0x9e3779b9) >>> 0;
  function rnd() {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rr = (a, b) => a + rnd() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;

  const UPW = [0, 0, 0, 1];
  // The sun is a 4D direction. It starts almost inside your slice; turn through z and
  // shadows begin to fall out of (and into) the part of the world you can see.
  const SUN = V4.norm([0.62, 0.42, 0.10, 0.52]);
  const FOCAL = 1.35;

  const WALK = 2.6, STRAFE = 2.2;
  const TURN = 0.85, PITCH = 0.7;          // radians per second
  const DETENT = 0.05;                     // rad: this close to an axis, a turn clicks onto it
  const DWELL = 0.14;                      // rad of further turning the click then absorbs
  const JUMP = 4.2, JUMP_BOOST = 12, JUMP_HOLD = 0.16;
  const FEET_R = 0.28;                     // the ball you stand on
  const CENTRE = 0.8;                      // height of your middle above your feet
  const GROUND_ACC = 16, FRICTION = 14;    // m/s^2: how hard your feet can push, and brake
  const AIR_ACC = 5;                       // m/s^2 of steering while falling
  const THRUST = 4;                        // m/s^2 from the suit jets when weightless
  const STICK = 16;                        // m/s^2 pulling you onto sticky ground
  const STICK_MAX = 4.5;                   // m/s: arrive faster than this and sticky ground cannot catch you
  const ALIGN_STICK = 16, ALIGN_GROUND = 6, ALIGN_AIR = 2.5;   // rad/s: how fast "up" swings round
  const COYOTE = 0.10, JUMP_BUFFER = 0.12; // seconds of forgiveness around a jump
  const GOAL_R = 0.85;
  const BOOM = 2.7;
  const FAR_BOOM = 9;                      // the camera's distance when you zoom out (Z)
  const MAXHP = 6;
  const BOLT_SPEED = 11, BOLT_LIFE = 1.25, FIRE_COOL = 0.24;

  const { NCAP, NMON, NBOLT, NPOOF } = Shaders;

  // Monster kinds. `scale` sizes the body shape, `radius` is the hit/collision size.
  const MT = [
    { name: 'hopper', scale: 0.34, radius: 0.36, hp: 2, speed: 1.15, score: 10, rise: 0.31 },
    { name: 'spinner', scale: 0.34, radius: 0.30, hp: 1, speed: 1.9, score: 15, rise: 0.95 },
    { name: 'brute', scale: 0.52, radius: 0.52, hp: 5, speed: 0.72, score: 40, rise: 0.44 },
  ];

  // ------------------------------------------------------------ state
  const S = {
    mode: 'title', time: 0,
    level: 0, loaded: -1, levelTime: 0, falls: 0,
    combat: false, score: 0, free: false, far: false, carrying: null,
    engaged: null,                     // the control sphere you have hold of, if any
    firstPerson: false, ghost: true, hurtFx: 0, check: null, shake: 0, bannerT: 0,
  };
  const player = {};
  World.player = player;               // a level's own machinery (tick, drive) may read where you stand and which way you face
  let monsters = [], bolts = [], poofs = [];
  const cam = { pos: [0, 0, 0, 2], L: [1, 0, 0, 0], R: [0, 1, 0, 0], U: [0, 0, 0, 1], A: [0, 0, 1, 0], boom: BOOM };

  // which levels have been finished (remembered between visits)
  const done = new Set();
  // (the game used to be called Anakata, then Tesseract: progress saved under those names still counts)
  for (const key of ['anakata.done', 'tesseract.done', 'unbraided.done']) {
    try { JSON.parse(localStorage.getItem(key) || '[]').forEach((id) => done.add(id)); } catch (e) { /* no storage */ }
  }
  // the optional shards found so far, by level id
  const shards = new Set();
  try { JSON.parse(localStorage.getItem('unbraided.shards') || '[]').forEach((id) => shards.add(id)); } catch (e) { /* no storage */ }
  function saveShards() { try { localStorage.setItem('unbraided.shards', JSON.stringify([...shards])); } catch (e) { /* ignore */ } }
  function saveDone() { try { localStorage.setItem('unbraided.done', JSON.stringify([...done])); } catch (e) { /* ignore */ } }

  // ------------------------------------------------------------ sound
  const Sfx = (function () {
    let ac = null;
    function ctx() {
      if (TEST) return null;
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
      if (ac && ac.state === 'suspended') ac.resume();
      return ac;
    }
    function tone(f0, f1, dur, type, vol, delay) {
      const a = ctx();
      if (!a) return;
      const t = a.currentTime + (delay || 0);
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
      g.gain.setValueAtTime(vol || 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g).connect(a.destination);
      o.start(t); o.stop(t + dur + 0.03);
    }
    return {
      unlock: ctx,
      shoot() { tone(920, 300, 0.11, 'square', 0.035); },
      hit() { tone(300, 160, 0.09, 'sawtooth', 0.05); },
      kill() { tone(420, 90, 0.22, 'sawtooth', 0.06); tone(840, 1500, 0.14, 'triangle', 0.05, 0.03); },
      hurt() { tone(170, 55, 0.3, 'sawtooth', 0.09); },
      jump() { tone(240, 520, 0.13, 'triangle', 0.05); },
      click() { tone(1500, 1100, 0.03, 'square', 0.02); },
      fall() { tone(420, 70, 0.45, 'triangle', 0.07); },
      portal() { tone(300, 1200, 0.18, 'sine', 0.06); tone(1200, 500, 0.2, 'sine', 0.04, 0.08); },
      engage() { tone(500, 760, 0.08, 'square', 0.03); },
      pick() { tone(330, 660, 0.09, 'triangle', 0.05); },
      put() { tone(520, 260, 0.10, 'triangle', 0.05); },
      nope() { tone(160, 120, 0.12, 'square', 0.03); },
      plate() { tone(660, 990, 0.07, 'square', 0.03); },
      win() { tone(392, 392, 0.12, 'triangle', 0.06); tone(523, 523, 0.12, 'triangle', 0.06, 0.12); tone(784, 784, 0.25, 'triangle', 0.06, 0.24); },
      over() { tone(330, 80, 0.8, 'sawtooth', 0.08); },
    };
  })();

  // ------------------------------------------------------------ input
  const keys = Object.create(null);
  let mouseFire = false;
  const GAME_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyK', 'KeyL', 'KeyJ', 'Semicolon', 'KeyI', 'KeyM', 'Space',
    'KeyE', 'KeyF', 'KeyV', 'KeyZ', 'KeyG', 'KeyH', 'KeyP', 'KeyQ', 'Enter', 'NumpadEnter', 'Escape', 'KeyR']);
  // Ø sits where ";" is on a US keyboard; accept either the character or the position.
  const codeOf = (e) => (e.key === 'ø' || e.key === 'Ø' ? 'Semicolon' : e.code);
  const held = (c) => (keys[c] ? 1 : 0);

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const c = codeOf(e);
    // on a menu, Space must still be able to press the button it is focused on
    if (S.mode !== 'play' && c === 'Space' && e.target instanceof Element && e.target.closest('input, button')) return;
    if (GAME_KEYS.has(c)) e.preventDefault();
    if (e.repeat) return;
    keys[c] = true;
    onPress(c);
  });
  addEventListener('keyup', (e) => { keys[codeOf(e)] = false; keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseFire = false; });
  addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    Sfx.unlock();
    if (S.mode === 'play') mouseFire = true;
  });
  addEventListener('mouseup', () => { mouseFire = false; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.mode === 'play') setMode('pause'); });

  function onPress(c) {
    Sfx.unlock();
    const enter = c === 'Enter' || c === 'NumpadEnter';
    if (S.mode === 'title') {
      if (enter) startLevel(nextLevelIndex());
      else if (/^Digit[1-9]$/.test(c) && LEVELS[+c.slice(5) - 1]) startLevel(+c.slice(5) - 1);
      return;
    }
    if (S.mode === 'won') {
      if (enter) { if (S.level + 1 < LEVELS.length) startLevel(S.level + 1); else toMenu(); }
      else if (c === 'KeyR') startLevel(S.level);
      else if (c === 'KeyQ') toMenu();
      return;
    }
    if (S.mode === 'dead') {
      if (enter || c === 'KeyR') startLevel(S.level);
      else if (c === 'KeyQ') toMenu();
      return;
    }
    if (S.mode === 'pause') {
      if (enter || c === 'KeyP' || c === 'Escape') setMode('play');
      else if (c === 'KeyR') startLevel(S.level);
      else if (c === 'KeyQ') toMenu();
      return;
    }
    if (c === 'KeyP' || c === 'Escape') setMode('pause');
    else if (c === 'KeyR') startLevel(S.level);
    else if (c === 'KeyE') toggleEngage();
    else if (c === 'KeyV') S.firstPerson = !S.firstPerson;
    else if (c === 'KeyZ') { S.far = !S.far; S.firstPerson = false; }
    else if (c === 'KeyG') S.ghost = !S.ghost;
    else if (c === 'KeyH') $('help').classList.toggle('hidden');
  }

  function setMode(m) {
    S.mode = m;
    $('overlay').classList.toggle('hidden', m === 'play');
    for (const card of ['title', 'pause', 'won', 'dead']) $('card-' + card).classList.toggle('hidden', m !== card);
    $('hud').classList.toggle('hidden', m === 'title');
    if (m === 'play') sizeGlobe();
  }

  // ------------------------------------------------------------ levels
  function nextLevelIndex() {
    const i = LEVELS.findIndex((L) => !done.has(L.id));
    return i < 0 ? 0 : i;
  }

  /** Build the world and its shader for level i (the shader is cached after the first time). */
  function loadWorld(i) {
    if (S.loaded === i) return;
    World.load(LEVELS[i], i, LEVELS.length);
    Renderer.setScene(LEVELS[i].id);
    S.loaded = i;
  }

  function placeAtStart() {
    const st = World.start;
    Object.assign(player, {
      pos: st.pos.slice(), vel: [0, 0, 0, 0],
      F: st.F.slice(), R: st.R.slice(), A: st.A.slice(), U: st.U.slice(),
      pitch: st.pitch, grounded: !st.float, air: 0, walkSpeed: 0, walkDir: 1,
      ground: null, groundN: st.U.slice(),   // what you are standing on, and its surface normal
      attached: null, stickN: st.U.slice(), stickLock: 0, hopFrom: null, hopN: st.U.slice(), hopT: 0,
      jumpHold: 0, coyote: 0, jumpBuf: 0, spaceWas: false, portalCool: 0,
      // per-plane detent state: how much turning is still being absorbed, and in which direction
      turn1: { left: 0, dir: 0 }, turn2: { left: 0, dir: 0 }, turn3: { left: 0, dir: 0 }, tilt: { left: 0, dir: 0 },
      hp: MAXHP, phase: 0, fireT: 0, fireCool: 0, invuln: 0,
    });
    tidy(player);
    S.engaged = null; S.carrying = null;
    cam.boom = S.far ? (World.level.boom || FAR_BOOM) : BOOM;
  }

  function startLevel(i) {
    loadWorld(i);
    Object.assign(S, { level: i, levelTime: 0, falls: 0, score: 0, hurtFx: 0, shake: 0, bannerT: 0, far: !!World.level.boom, check: null });
    for (const c of World.consoles) c.marker = V4.norm((c.console.marker || [0, 0, 1, 0]).slice());
    World.resetMotion(0);
    monsters = []; bolts = []; poofs = [];
    placeAtStart();
    for (const m of (World.level.monsters || [])) spawnMonsterAt(m.type, m.at);
    S.combat = monsters.length > 0;
    S.free = World.gravMode !== 'down' || World.bodies.some((b) => b.sticky);
    $('hud').classList.toggle('combat', S.combat);
    $('hud').classList.toggle('free', S.free);
    $('hud').classList.toggle('machines', World.consoles.length > 0);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    setMode('play');
    updateCamera(0);
    showBanner(`LEVEL ${i + 1}`, World.level.name);
  }

  function respawn(why) {
    S.falls++; S.why = why || '';
    // back to the start point. Where gravity is plain "down" you keep facing the way you
    // chose; where up itself can change, you get the starting frame back.
    const keep = { F: player.F, R: player.R, A: player.A, U: player.U, pitch: player.pitch };
    if (S.carrying) World.dropHome(S.carrying);           // what you were carrying goes back where it came from
    placeAtStart();
    if (!S.free) Object.assign(player, keep);
    if (S.check) {
      // back to the last checkpoint stood on, facing the way you were when you reached it
      const b = S.check.plate, up = [b.R[12], b.R[13], b.R[14], b.R[15]];
      Object.assign(player, { pos: V4.madd(b.c, up, 0.05), F: S.check.F.slice(), R: S.check.R.slice(), A: S.check.A.slice(), U: S.check.U.slice(), groundN: S.check.U.slice(), stickN: S.check.U.slice() });
      tidy(player);
    }
    showBanner(why === 'star' ? 'into the star' : why === 'adrift' ? 'lost in space' : 'whoops', S.check ? 'back to the checkpoint' : 'back to the start');
    Sfx.fall();
  }

  function win() {
    done.add(World.level.id);
    saveDone();
    const last = S.level === LEVELS.length - 1;
    $('won-name').textContent = `Level ${S.level + 1} · ${World.level.name}`;
    $('won-time').textContent = S.levelTime.toFixed(1);
    $('won-falls').textContent = S.falls;
    $('won-lesson').textContent = World.level.lesson || '';
    $('won-next').classList.toggle('hidden', last);
    $('won-end').classList.toggle('hidden', !last);
    el.banner.classList.remove('on');
    Sfx.win();
    setMode('won');
  }

  function toMenu() {
    buildMenu();
    placeAtStart();
    monsters = []; bolts = []; poofs = [];
    el.banner.classList.remove('on');
    setMode('title');
  }

  function buildMenu() {
    const box = $('levels');
    box.textContent = '';
    // one column per zone, as long as the longest zone
    const per = [0, 0, 0];
    LEVELS.forEach((L) => { per[L.zone]++; });
    box.style.gridTemplateRows = `repeat(${Math.max(...per) + 1}, auto)`;
    let zone = -1;
    LEVELS.forEach((L, i) => {
      if (L.zone !== zone) {               // a heading over each column
        if (zone >= 0) for (let k = per[zone]; k < Math.max(...per); k++) box.append(document.createElement('i'));   // pad a short column
        zone = L.zone;
        const h = document.createElement('div');
        h.className = 'zone'; h.textContent = ['the meadow', 'the sky', 'space'][zone] || '';
        box.append(h);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (done.has(L.id) ? ' done' : '') + ' z' + L.zone;
      const n = document.createElement('b'); n.textContent = i + 1;
      const t = document.createElement('span'); t.textContent = L.name;
      b.append(n, t);
      if (L.shard) { const d = document.createElement('em'); d.textContent = shards.has(L.id) ? '◆' : '◇'; b.append(d); }
      b.addEventListener('click', () => { Sfx.unlock(); startLevel(i); });
      box.append(b);
    });
    $('start-n').textContent = nextLevelIndex() + 1;
    const withShard = LEVELS.filter((L) => L.shard);
    $('shard-n').textContent = withShard.length ? `◆ ${withShard.filter((L) => shards.has(L.id)).length} of ${withShard.length} shards` : '';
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

  /* One step of turning in the plane spanned by X and Y (X turns toward Y when dir > 0).
     The rotation never leaves that plane, and nothing here runs unless a key is down.

     Detents: whenever X is about to have a world component pass through zero, the turn jumps
     exactly onto that angle and holds there while the key absorbs another DWELL of turning.
     Let go during the hold and you are exactly aligned. Returns true on the click. */
  function turnPlane(X, Y, dir, step, st) {
    if (st.left > 0 && st.dir === dir) { st.left -= step; return false; }
    st.left = 0; st.dir = dir;
    let ahead = Infinity;
    for (let i = 0; i < 4; i++) {
      const u = X[i], v = Y[i];
      if (Math.abs(u) < 1e-7 && Math.abs(v) < 1e-7) continue;   // stays 0 all the way round this plane
      // X_i(a) = u cos a + v sin a = 0  at  a = atan2(-u, v) (mod pi); we turn by dir * a
      let s = dir * Math.atan2(-u, v);
      s = ((s % Math.PI) + Math.PI) % Math.PI;
      if (s > 1e-6 && s < ahead) ahead = s;
    }
    // "+ step": if this step would end inside the window, go straight to the axis instead,
    // so after any frame of turning you are either more than DETENT away or exactly on it
    // (a click just made does not catch again until you have turned clear of it: on a turning
    // ring your heading is always being nudged a hair off the axis you clicked onto)
    if (ahead <= DETENT + step && !(st.free > 0)) {
      V4.rotPair(X, Y, dir * ahead);
      st.left = DWELL; st.free = 2.5 * DETENT;
      return true;
    }
    st.free = Math.max(0, (st.free || 0) - step);
    V4.rotPair(X, Y, dir * step);
    return false;
  }

  /** True when nothing tells you which way is up: no gravity to speak of, nothing underfoot. */
  function adrift() {
    return !player.grounded && !player.attached && V4.len(World.gravity(player.pos, true)) < 0.3;
  }

  function updateTurning(dt) {
    const p = player;
    const t1 = held('KeyL') - held('KeyK');
    const t2 = held('Semicolon') - held('KeyJ');
    const t3 = held('KeyI') - held('KeyM');
    let clicked = false;

    if (S.engaged) {
      // you have hold of a control sphere: the same keys push its marker instead.
      // K/L toward your left / right, J/Ø through the hidden axis, I/M up / down, W/S away / toward.
      const m = S.engaged.marker;
      const push = (dir, axis, st) => {
        if (!dir) { st.left = 0; return; }
        const y = strip(axis, m), l = V4.len(y);
        if (l < 1e-4) return;
        clicked = turnPlane(m, V4.scale(y, 1 / l), dir, TURN * dt, st) || clicked;
      };
      push(t1, p.R, p.turn1); push(t2, p.A, p.turn2); push(t3, p.U, p.tilt); push(held('KeyW') - held('KeyS'), p.F, p.turn3);
      S.engaged.marker = clean(m);
      if (S.engaged.console.snap && !t1 && !t2 && !t3 && !held('KeyW') && !held('KeyS')) S.engaged.marker = V4.toward(S.engaged.marker, World.nearAxis(S.engaged.marker), 2.5 * dt);
      if (clicked) Sfx.click();
      return;
    }

    // K/L: forward <-> right. J/Ø: forward <-> hidden.
    if (t1) { clicked = turnPlane(p.F, p.R, t1, TURN * dt, p.turn1) || clicked; retidy(p, 'R'); } else p.turn1.left = 0;
    if (t2) { clicked = turnPlane(p.F, p.A, t2, TURN * dt, p.turn2) || clicked; retidy(p, 'A'); } else p.turn2.left = 0;

    if (adrift()) {
      // weightless and touching nothing: I/M pitch your whole body, forward <-> up, about your middle
      if (t3) {
        const c = V4.madd(p.pos, p.U, CENTRE);
        clicked = turnPlane(p.F, p.U, t3, TURN * dt, p.turn3) || clicked;
        retidy(p, 'U');
        p.pos = V4.madd(c, p.U, -CENTRE);
      } else p.turn3.left = 0;
    } else if (t3) {
      // otherwise I/M only tilt the gaze: they never change where you walk
      const st = p.tilt, step = PITCH * dt;
      if (st.left > 0 && st.dir === t3) st.left -= step;
      else {
        st.left = 0; st.dir = t3;
        const ahead = -p.pitch * t3;                    // distance to level, if we are heading for it
        if (ahead > 1e-6 && ahead <= DETENT + step) { p.pitch = 0; st.left = DWELL; clicked = true; }
        else p.pitch = clamp(p.pitch + t3 * step, -1.2, 1.2);
      }
    } else p.tilt.left = 0;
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
  function toggleEngage() {
    if (S.engaged) { if (S.engaged.console.snap) S.engaged.marker = World.nearAxis(S.engaged.marker); S.engaged = null; Sfx.engage(); return; }
    const c = nearConsole();
    // empty-handed by a sphere and a block at once, E takes whichever is nearer
    const nb = !S.carrying && c ? World.blockNear(centreOf(player)) : null;
    const blockFirst = nb && V4.dist(centreOf(player), nb.c) - nb.P[0] < V4.dist(centreOf(player), c.c) - c.P[0];
    if (c && !blockFirst && (player.grounded || player.attached)) { S.engaged = c; Sfx.engage(); return; }
    // nothing to steer: E picks a block up, or sets down the one you are carrying
    if (S.carrying) {
      const to = holdPoint(0.95, 0.55), clear = S.carrying.hoop || !throughWall(holdPoint(0.62, 0.95), to, null);
      if (clear && World.putDown(S.carrying, to, player.U)) { S.carrying = null; Sfx.put(); } else Sfx.nope();
    } else {
      const b = World.blockNear(centreOf(player));
      if (b && (b.hoop || !throughWall(V4.madd(b.c, player.U, b.P[0]), b.c, b))) { World.pickUp(b); S.carrying = b; carryBlock(); Sfx.pick(); }
      else if (b) Sfx.nope();
    }
  }

  // ------------------------------------------------------------ carrying
  /** A point in front of you: `f` metres ahead, `u` above your feet. */
  /** A block may not pass through a wall: it does if both a high line (from your chest to `high`) and a low line
      (from your knees to `low`) are blocked. Over a railing or under an arch, one of them is clear. */
  function throughWall(high, low, ignore) {
    return !World.clearPath(centreOf(player), high, ignore) && !World.clearPath(holdPoint(0, 0.3), low, ignore);
  }
  function holdPoint(f, u) { return V4.madd(V4.madd(player.pos, player.F, f), player.U, u); }
  /** What you carry rides in front of your chest and turns with you, in all four directions. */
  function carryBlock() {
    const b = S.carrying, p = player;
    if (b && b.hoop) World.holdHoop(b, p);         // a hoop stays as it was when you took it (and is solid: see World.hoopGuard)
    else if (b) World.hold(b, holdPoint(0.62, 0.95), M4.fromCols(p.F, p.R, p.A, p.U));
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
    cam.boom = 0.4;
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
    for (const [hgt, r] of [[FEET_R, FEET_R], [0.85, 0.27], [1.30, 0.25]]) {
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
    p.fireT = Math.max(0, p.fireT - dt);
    p.fireCool = Math.max(0, p.fireCool - dt);
    p.invuln = Math.max(0, p.invuln - dt);

    // --- lost: fallen below everything, or drifted off into space
    const B = World.bounds;
    if (World.gravMode === 'down' ? p.pos[3] < World.killW : V4.dist(p.pos, B.centre) > B.radius + 14) respawn(World.gravMode === 'wells' ? 'adrift' : 'fell');
    else if (World.gravMode !== 'down' && World.inCore(centreOf(p))) respawn('star');
    // spheres that set which way is down all show it, and changing it takes the sphere out of your hands
    if (World.gravMode === 'dir') {
      if (S.engaged && S.engaged.console.gravity && V4.dot(S.gdown || World.gdown, World.gdown) < 0.5) { S.engaged = null; Sfx.engage(); }
      S.gdown = World.gdown.slice();
      for (const c of World.consoles) if (c.console.gravity && c !== S.engaged) c.marker = World.gdown.slice();
    }
  }

  function checkGoal() {
    const p = player;
    // standing at the beacon, the right way up (it may be on the other face of what you are on)
    if (p.grounded && V4.dist(p.pos, World.goal) < GOAL_R && V4.dot(p.U, World.goalUp) > 0.6) win();
  }

  // ------------------------------------------------------------ camera
  function updateCamera(dt) {
    const p = player;
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const L = V4.madd(V4.scale(p.F, cp), p.U, sp);          // where you look
    const CU = V4.madd(V4.scale(p.F, -sp), p.U, cp);        // screen-up
    cam.L = L; cam.U = CU; cam.R = p.R.slice(); cam.A = p.A.slice();

    if (S.firstPerson) {
      cam.pos = V4.madd(V4.madd(p.pos, p.U, 1.42), p.F, 0.10);
      cam.boom = 0;
    } else {
      // over the right shoulder, so whatever is dead ahead isn't hidden behind your own head
      let pivot = V4.madd(V4.madd(V4.madd(p.pos, p.U, 1.25), CU, 0.6), p.R, 0.42);
      // if that spot is inside something (flying head-first at a moon, say), tuck it in toward your middle
      const mid = centreOf(p);
      for (let k = 1; k > 0 && World.sd(pivot) < 0.25; k -= 0.25) pivot = V4.madd(mid, V4.sub(pivot, mid), k - 0.25);
      // pull the camera in if something is in the way (a portal's throat counts). A level with
      // its own, longer boom is one you watch from well back, and nothing pulls that in.
      const far = S.far ? (World.level.boom || FAR_BOOM) : 0;
      let free = far || BOOM, t = 0.2;
      for (let i = 0; i < 40 && t < BOOM && !far; i++) {
        const q = V4.madd(pivot, L, -t);
        const d = World.sd(q);
        if (d < 0.2 || World.inThroat(q)) { free = Math.max(0.35, t - 0.1); break; }
        t += Math.max(d * 0.7, 0.05);
      }
      cam.boom += (free - cam.boom) * (free < cam.boom ? 1 : Math.min(1, dt * 3.5));
      cam.pos = V4.madd(pivot, L, -cam.boom);
    }
    if (S.shake > 0) {
      const k = S.shake * 0.07;
      cam.pos = V4.madd(V4.madd(cam.pos, cam.R, (rnd() - 0.5) * k), CU, (rnd() - 0.5) * k);
      S.shake = Math.max(0, S.shake - dt * 3);
    }
  }

  /** Point the crosshair is resting on (4D ray from the eye along the gaze). */
  let aimHit = '';
  function aimPoint() {
    const L = cam.L;
    let t = S.firstPerson ? 0.3 : cam.boom + 0.6;
    aimHit = '';
    for (let i = 0; i < 90; i++) {
      const q = V4.madd(cam.pos, L, t);
      let d = World.sd(q), who = null;
      const body = World.lastBody;
      for (const m of monsters) {
        if (m.state === 'dying') continue;
        const dm = V4.dist(q, m.pos) - m.T.radius;
        if (dm < d) { d = dm; who = m; }
      }
      if (d < 0.02) {
        const named = body && (body.scenery || body.shape !== 'box') && body.shape !== 'dune';
        aimHit = who ? who.T.name : (named ? body.name + (body.spin ? ' · tumbling' : '') + (body.sticky ? ' · sticky' : '') : '');
        break;
      }
      t += d;
      if (t > 40) { t = 40; break; }
    }
    return V4.madd(cam.pos, L, t);
  }

  // ------------------------------------------------------------ figure
  const capA = new Float32Array(NCAP * 4), capB = new Float32Array(NCAP * 4), capR = new Float32Array(NCAP);
  function setCap(i, a, b, r) { capA.set(a, i * 4); capB.set(b, i * 4); capR[i] = r; }

  /* The body is 13 four-dimensional capsules: head, torso, 2x(upper arm, forearm),
     2x(thigh, shin, foot), backpack. Arms and legs lie in the forward/right/up
     hyperplane, which is exactly the slice the camera shows. */
  function buildFigure() {
    const p = player, F = p.F, R = p.R, U = p.U;
    const off = (b, f, r, u) => [b[0] + F[0] * f + R[0] * r + U[0] * u, b[1] + F[1] * f + R[1] * r + U[1] * u,
      b[2] + F[2] * f + R[2] * r + U[2] * u, b[3] + F[3] * f + R[3] * r + U[3] * u];
    const walk = clamp((p.walkSpeed || 0) / WALK, 0, 1);
    const dir = p.walkDir || 1;
    const air = p.air, ph = p.phase;
    const TH = 0.33, SH = 0.33, FR = 0.075;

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
    setCap(0, head, head, 0.20);
    setCap(1, hip, chest, 0.17);

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const sh = off(p.pos, lean, side * 0.25, hipH + 0.40 + breathe);
      let elbow, hand;
      if (s === 1 && (p.fireT > 0 || S.engaged)) {      // throwing / steering arm points along the gaze
        elbow = V4.madd(sh, cam.L, 0.22);
        hand = V4.madd(elbow, cam.L, 0.24);
      } else {
        const sw = -0.75 * Math.sin(ph + s * Math.PI) * walk * dir;
        const out = 0.14 + 1.0 * air;
        const a2 = sw + 0.25 + 0.45 * walk;
        elbow = off(sh, Math.sin(sw) * Math.cos(out) * 0.23, side * Math.sin(out) * 0.23, -Math.cos(sw) * Math.cos(out) * 0.23);
        hand = off(elbow, Math.sin(a2) * Math.cos(out) * 0.23, side * Math.sin(out) * 0.23, -Math.cos(a2) * Math.cos(out) * 0.23);
      }
      setCap(2 + s, sh, elbow, 0.065);
      setCap(4 + s, elbow, hand, 0.06);
    }

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1, g = legs[s];
      const hj = off(p.pos, 0, side * 0.11, hipH);
      const knee = off(hj, Math.sin(g.th) * TH, 0, -Math.cos(g.th) * TH);
      const a = g.th - g.kb;
      const foot = off(knee, Math.sin(a) * SH, 0, -Math.cos(a) * SH);
      setCap(6 + s, hj, knee, 0.09);
      setCap(8 + s, knee, foot, FR);
      setCap(10 + s, foot, off(foot, 0.13, 0, 0), FR);
    }
    setCap(12, off(p.pos, lean - 0.2, 0, hipH + 0.12), off(p.pos, lean - 0.2, 0, hipH + 0.30), 0.13);
  }

  // ------------------------------------------------------------ bolts (combat levels only)
  function findLock() {
    const p = player;
    let best = null, bestAng = 1e9;
    for (const m of monsters) {
      if (m.state === 'dying') continue;
      const to = strip(V4.sub(m.pos, p.pos), p.U), d = V4.len(to);
      if (d < 0.2 || d > 10) continue;
      const ang = Math.acos(clamp(V4.dot(to, p.F) / d, -1, 1));
      if (ang < bestAng && (ang < 0.2 || (ang < 1.2 && d * Math.sin(ang) < m.T.radius))) { bestAng = ang; best = m; }
    }
    return best;
  }

  function fire() {
    const p = player;
    const origin = V4.madd(V4.madd(V4.madd(p.pos, p.U, 1.1), p.R, 0.25), cam.L, 0.45);
    const lock = findLock();
    let dir = V4.sub(lock ? lock.pos : aimPoint(), origin);
    dir = V4.len(dir) < 0.8 ? cam.L.slice() : V4.norm(dir);
    bolts.push({ pos: origin, dir, life: BOLT_LIFE });
    if (bolts.length > NBOLT) bolts.shift();
    p.fireT = 0.2; p.fireCool = FIRE_COOL;
    Sfx.shoot();
  }

  function addPoof(pos, r0, speed, dur) {
    poofs.push({ pos: pos.slice(), age: 0, r0, speed, dur });
    if (poofs.length > NPOOF) poofs.shift();
  }

  function damageMonster(m, b) {
    m.hp -= 1; m.flash = 1;
    for (let i = 0; i < 3; i++) m.kv[i] += b.dir[i] * 2.6;
    if (m.hp <= 0) {
      m.state = 'dying'; m.k = 1;
      S.score += m.T.score;
      addPoof(m.pos, 0.15, 3.2, 0.42);
      Sfx.kill();
    } else {
      addPoof(b.pos, 0.05, 1.6, 0.2);
      Sfx.hit();
    }
  }

  function updateBolts(dt) {
    for (const b of bolts) {
      b.life -= dt;
      let best = null, bestAng = 0.3;
      for (const m of monsters) {
        if (m.state === 'dying') continue;
        const to = V4.sub(m.pos, b.pos), d = V4.len(to);
        if (d > 9 || d < 1e-4) continue;
        const ang = Math.acos(clamp(V4.dot(to, b.dir) / d, -1, 1));
        if (ang < bestAng) { bestAng = ang; best = V4.scale(to, 1 / d); }
      }
      if (best) b.dir = V4.norm(V4.madd(b.dir, best, 3.5 * dt));
      for (let s = 0; s < 2 && b.life > 0; s++) {
        b.pos = V4.madd(b.pos, b.dir, BOLT_SPEED * dt * 0.5);
        for (const m of monsters) {
          if (m.state === 'dying') continue;
          if (V4.dist(m.pos, b.pos) < m.T.radius + 0.14) { damageMonster(m, b); b.life = 0; break; }
        }
        if (b.life > 0 && World.sd(b.pos) < 0.06) {
          addPoof(b.pos, 0.04, 1.3, 0.18);
          b.life = 0;
        }
      }
    }
    bolts = bolts.filter((b) => b.life > 0);
  }

  function updatePoofs(dt) {
    for (const f of poofs) f.age += dt;
    poofs = poofs.filter((f) => f.age < f.dur);
  }

  // ------------------------------------------------------------ monsters (combat levels only)
  function rand3() {
    for (;;) {
      const v = [rr(-1, 1), rr(-1, 1), rr(-1, 1)], l = Math.hypot(v[0], v[1], v[2]);
      if (l > 0.2 && l <= 1) return [v[0] / l, v[1] / l, v[2] / l];
    }
  }
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** Floor height under a monster (plain-gravity levels); over the void, the last one it had. */
  function floorUnder(m) {
    let w = World.bounds.hi[3] + 1;
    for (let i = 0; i < 80; i++) {
      const d = World.sd([m.x, m.y, m.z, w]);
      if (d < 0.01) { m.floor = w; break; }
      w -= d;
      if (w < World.killW) break;
    }
    return m.floor;
  }

  function spawnMonsterAt(type, at) {
    const T = MT[type];
    const m = {
      type, T, x: at[0], y: at[1], z: at[2], floor: 0, hp: T.hp, state: 'spawn', k: 0, t: 0, phase: rr(0, 6.28),
      e1: rand3(), perp: rand3(), kv: [0, 0, 0], flash: 0, cool: 0.4,
      pos: [at[0], at[1], at[2], 0], F: [1, 0, 0, 0], M: M4.ident(), scale: T.scale * 0.3, sq: 0, dead: false, dist: 99,
    };
    placeMonster(m, 0);
    monsters.push(m);
    return m;
  }

  /** Recompute a monster's centre, facing and body frame from its ground position. */
  function placeMonster(m, dt) {
    const T = m.T, pp = player.pos;
    let scl = T.scale, sink = 0;
    if (m.state === 'dying') scl = T.scale * Math.max(m.k, 0.02);
    else if (m.state === 'spawn') {
      const e = m.k * m.k * (3 - 2 * m.k);
      scl = T.scale * (0.35 + 0.65 * e);
      sink = -(1 - e) * T.radius * 2.4;
    }
    m.scale = scl;
    let lift = 0; m.sq = 0;
    if (m.type === 0) { const h = Math.abs(Math.sin(m.phase)); lift = 0.34 * h; m.sq = 0.2 * Math.cos(2 * m.phase); }
    else if (m.type === 1) lift = 0.14 * Math.sin(m.t * 3 + m.phase);
    else lift = 0.16 * Math.abs(Math.sin(m.phase));
    if (m.state !== 'alive') { lift *= 0.3; m.sq *= 0.3; }
    m.pos = [m.x, m.y, m.z, floorUnder(m) + T.rise + lift + sink];

    const dx = pp[0] - m.x, dy = pp[1] - m.y, dz = pp[2] - m.z;
    const dist = Math.hypot(dx, dy, dz) || 1e-6;
    const F3 = [dx / dist, dy / dist, dz / dist];
    m.F = [F3[0], F3[1], F3[2], 0];
    m.dist = dist;
    if (m.type === 1) {
      const sp = m.state === 'dying' ? 3 : 1;
      m.M = M4.transpose(M4.mul(M4.rot(0, 3, m.t * 1.9 * sp + m.phase), M4.rot(1, 2, m.t * 1.3 * sp)));
    } else {
      let e1 = m.e1;
      const d = e1[0] * F3[0] + e1[1] * F3[1] + e1[2] * F3[2];
      e1 = [e1[0] - d * F3[0], e1[1] - d * F3[1], e1[2] - d * F3[2]];
      let l = Math.hypot(e1[0], e1[1], e1[2]);
      if (l < 1e-3) { e1 = cross3(F3, Math.abs(F3[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]); l = Math.hypot(e1[0], e1[1], e1[2]); }
      e1 = [e1[0] / l, e1[1] / l, e1[2] / l];
      let e2 = cross3(F3, e1);
      const w = (m.type === 0 ? 0.6 : 0.9) * dt, c = Math.cos(w), s = Math.sin(w);
      const n1 = [e1[0] * c + e2[0] * s, e1[1] * c + e2[1] * s, e1[2] * c + e2[2] * s];
      e2 = cross3(F3, n1);
      m.e1 = n1;
      m.M = M4.fromRows(m.F, [n1[0], n1[1], n1[2], 0], [e2[0], e2[1], e2[2], 0], UPW);
    }
  }

  function hurtPlayer(m) {
    const p = player;
    p.hp -= 1; p.invuln = 1.0;
    S.hurtFx = 1; S.shake = 1;
    for (let i = 0; i < 3; i++) { p.vel[i] += m.F[i] * 4.5; m.kv[i] = -m.F[i] * 3.2; }
    m.cool = 1.0;
    Sfx.hurt();
    if (p.hp <= 0) {
      el.banner.classList.remove('on');
      Sfx.over();
      setMode('dead');
    }
  }

  function updateMonsters(dt) {
    const p = player, B = World.bounds;
    for (const m of monsters) {
      const T = m.T;
      m.t += dt;
      m.flash = Math.max(0, m.flash - dt * 4);
      m.cool = Math.max(0, m.cool - dt);
      if (m.state === 'dying') { m.k -= dt / 0.25; if (m.k <= 0) m.dead = true; }
      else if (m.state === 'spawn') { m.k += dt / 0.8; if (m.k >= 1) { m.k = 1; m.state = 'alive'; } }

      let vx = 0, vy = 0, vz = 0;
      if (m.state === 'alive') {
        let sp = T.speed;
        if (m.type === 0) { m.phase += dt * 5.0; sp *= 0.3 + 1.2 * Math.abs(Math.sin(m.phase)); }
        else if (m.type === 2) { m.phase += dt * 3.2; sp *= 0.4 + 1.0 * Math.abs(Math.sin(m.phase)); }
        if (m.dist < T.radius + 0.12) sp = 0;
        vx = m.F[0] * sp; vy = m.F[1] * sp; vz = m.F[2] * sp;
        if (m.type === 1 && m.dist > 1.2) {
          const q = m.perp, d = q[0] * m.F[0] + q[1] * m.F[1] + q[2] * m.F[2];
          const k = T.speed * 0.75 * Math.sin(m.t * 1.4 + m.phase);
          vx += (q[0] - d * m.F[0]) * k; vy += (q[1] - d * m.F[1]) * k; vz += (q[2] - d * m.F[2]) * k;
        }
      }
      m.x += (vx + m.kv[0]) * dt; m.y += (vy + m.kv[1]) * dt; m.z += (vz + m.kv[2]) * dt;
      const damp = Math.exp(-dt * 5);
      m.kv[0] *= damp; m.kv[1] *= damp; m.kv[2] *= damp;
      for (const o of monsters) {
        if (o === m) continue;
        const dx = m.x - o.x, dy = m.y - o.y, dz = m.z - o.z, d = Math.hypot(dx, dy, dz);
        const minD = (T.radius + o.T.radius) * 0.9;
        if (d < minD && d > 1e-4) { const k = (minD - d) * 0.5 / d; m.x += dx * k; m.y += dy * k; m.z += dz * k; }
      }
      m.x = clamp(m.x, B.lo[0], B.hi[0]); m.y = clamp(m.y, B.lo[1], B.hi[1]); m.z = clamp(m.z, B.lo[2], B.hi[2]);
      placeMonster(m, dt);
      if (m.state === 'alive' && m.cool <= 0 && p.invuln <= 0 && S.mode === 'play') {
        const bw = clamp(m.pos[3], p.pos[3] + 0.25, p.pos[3] + 1.3);
        if (Math.hypot(m.pos[0] - p.pos[0], m.pos[1] - p.pos[1], m.pos[2] - p.pos[2], m.pos[3] - bw) < T.radius + 0.3) hurtPlayer(m);
      }
    }
    monsters = monsters.filter((m) => !m.dead);
  }

  // ------------------------------------------------------------ HUD
  const el = {
    ox: $('ox'), oy: $('oy'), oz: $('oz'), ow: $('ow'), pos: $('pos'), mach: $('mach'), hearts: $('hearts'),
    banner: $('banner'), cross: $('cross'), target: $('target'), prompt: $('prompt'),
    lvlNum: $('lvl-num'), lvlName: $('lvl-name'), lvlTime: $('lvl-time'), lvlFalls: $('lvl-falls'), lvlShard: $('lvl-shard'), hint: $('hint'),
  };
  const hudCache = {};
  let hudTick = 0;
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
  const fmt = (v) => { const a = Math.abs(v) < 0.005 ? 0 : v; return (a < 0 ? '−' : (a > 0 ? '+' : ' ')) + Math.abs(a).toFixed(2); };

  function showBanner(text, sub) {
    el.banner.textContent = '';
    el.banner.append(text);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; el.banner.append(s); }
    el.banner.classList.add('on');
    S.bannerT = 2.2;
  }

  const globe = $('globe'), gc = globe.getContext('2d');
  const GW = 200, GH = 208, GCX = 100, GCY = 94, GR = 68;      // drawing space of the globe canvas
  function sizeGlobe() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = globe.clientWidth || GW, h = globe.clientHeight || GH;
    globe.width = Math.round(w * dpr); globe.height = Math.round(h * dpr);
    gc.setTransform(globe.width / GW, 0, 0, globe.height / GH, 0, 0);
  }

  const INK = '#2b1b33', RED = '#e2443c', GOLD = '#f2b21c';
  const AXES = [['x', '#d8483f', [1, 0, 0]], ['y', '#3f9a45', [0, 1, 0]], ['z', '#3c63cf', [0, 0, 1]]];

  // The globe is always seen from the same side: +x toward you and a little to the left,
  // +y to the right, +z at the top. (z is drawn upward only because something has to be.)
  const GVIEW = (function () {
    const az = 25 * Math.PI / 180, elv = 20 * Math.PI / 180;
    return {
      c: [Math.cos(az) * Math.cos(elv), Math.sin(az) * Math.cos(elv), Math.sin(elv)],   // toward the viewer
      e1: [-Math.sin(az), Math.cos(az), 0],                                               // screen right
      e2: [-Math.cos(az) * Math.sin(elv), -Math.sin(az) * Math.sin(elv), Math.cos(elv)],  // screen up
    };
  })();
  const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** A ground vector -> where it sits on the drawn globe, and whether it is on the near side. */
  const onGlobe = (v, r) => ({ x: GCX + (r || GR) * d3(v, GVIEW.e1), y: GCY - (r || GR) * d3(v, GVIEW.e2), d: d3(v, GVIEW.c) });
  const mix3 = (u, v, t) => { const c = Math.cos(t), s = Math.sin(t); return [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; };
  const neg3 = (v) => [-v[0], -v[1], -v[2]];

  /* The globe of headings. Your heading is a unit vector, so it is a point on a sphere whose
     axes are the world's and never move. (Only x, y, z are drawn; when your heading has a w
     part too, the dot sinks inside the ball.) Turning slides the point along a great circle:
     K/L toward your right vector, J/Ø toward the hidden one. The four short arcs through the
     point show which way each key would take it. The diamond is the direction to the goal;
     the pink dot, while you hold a control sphere, is its marker. */
  function drawGlobe() {
    const p = player;
    gc.clearRect(0, 0, GW, GH);
    gc.lineCap = 'round';
    gc.textAlign = 'center'; gc.textBaseline = 'middle';

    const shade = gc.createRadialGradient(GCX - 22, GCY - 26, 6, GCX, GCY, GR);
    shade.addColorStop(0, '#fffdf6'); shade.addColorStop(1, '#efe0c0');
    gc.beginPath(); gc.arc(GCX, GCY, GR, 0, 7); gc.fillStyle = shade; gc.fill();

    // arc from u toward v between angles t0..t1, drawing only the part on the given side
    const arc = (u, v, t0, t1, n, front, col, alpha, width) => {
      gc.strokeStyle = col; gc.globalAlpha = alpha; gc.lineWidth = width;
      let prev = onGlobe(mix3(u, v, t0));
      for (let i = 1; i <= n; i++) {
        const q = onGlobe(mix3(u, v, t0 + (t1 - t0) * i / n));
        if ((prev.d + q.d >= 0) === front) { gc.beginPath(); gc.moveTo(prev.x, prev.y); gc.lineTo(q.x, q.y); gc.stroke(); }
        prev = q;
      }
    };
    const toGoal = V4.sub(World.goal, p.pos), gl = Math.hypot(toGoal[0], toGoal[1], toGoal[2]);
    const tracks = [[p.R, 'L', INK], [neg3(p.R), 'K', INK], [p.A, 'Ø', '#cf2c82'], [neg3(p.A), 'J', '#0e93aa']];
    const dot = (v, front, r, fill, ring) => {
      const q = onGlobe(v);
      if ((q.d >= 0) !== front) return;
      gc.globalAlpha = front ? 1 : 0.6; gc.strokeStyle = fill; gc.lineWidth = 2.5; gc.setLineDash(front ? [] : [4, 3]);
      gc.beginPath(); gc.moveTo(GCX, GCY); gc.lineTo(q.x, q.y); gc.stroke(); gc.setLineDash([]);
      gc.beginPath(); gc.arc(q.x, q.y, r, 0, 7);
      gc.fillStyle = front ? fill : '#fffaf0'; gc.fill();
      gc.lineWidth = 2; gc.strokeStyle = front ? ring : fill; gc.stroke();
    };

    // far side first, then the near side on top of it
    for (const front of [false, true]) {
      const dim = front ? 1 : 0.38;
      arc(AXES[0][2], AXES[1][2], 0, 2 * Math.PI, 48, front, INK, front ? 0.30 : 0.11, 1);
      arc(AXES[0][2], AXES[2][2], 0, 2 * Math.PI, 48, front, INK, front ? 0.30 : 0.11, 1);
      arc(AXES[1][2], AXES[2][2], 0, 2 * Math.PI, 48, front, INK, front ? 0.30 : 0.11, 1);
      for (const [name, col, e] of AXES) {
        for (const sign of [1, -1]) {
          const q = onGlobe(sign > 0 ? e : neg3(e));
          if ((q.d >= 0) !== front) continue;
          gc.globalAlpha = dim * (sign > 0 ? 0.95 : 0.6); gc.strokeStyle = col; gc.fillStyle = col;
          gc.lineWidth = sign > 0 ? 2 : 1.3; gc.setLineDash(sign > 0 ? [] : [3, 3]);
          gc.beginPath(); gc.moveTo(GCX, GCY); gc.lineTo(q.x, q.y); gc.stroke(); gc.setLineDash([]);
          gc.beginPath(); gc.arc(q.x, q.y, sign > 0 ? 3 : 2, 0, 7); gc.fill();
          if (sign > 0) {
            const l = Math.hypot(q.x - GCX, q.y - GCY) || 1;
            gc.globalAlpha = 1; gc.font = '700 13px ui-monospace, "DejaVu Sans Mono", monospace';
            gc.fillText(name, q.x + (q.x - GCX) / l * 14, q.y + (q.y - GCY) / l * 14);
          }
        }
      }
      if (!S.engaged) {
        for (const [v, key, col] of tracks) {
          arc(p.F, v, 0.16, 0.62, 8, front, col, dim * 0.9, 2);
          const t = onGlobe(mix3(p.F, v, 0.84));
          if ((t.d >= 0) === front) { gc.globalAlpha = dim; gc.fillStyle = col; gc.font = '700 10.5px ui-monospace, "DejaVu Sans Mono", monospace'; gc.fillText(key, t.x, t.y); }
        }
      }
      if (gl > 0.3) {
        const q = onGlobe([toGoal[0] / gl, toGoal[1] / gl, toGoal[2] / gl]);
        if ((q.d >= 0) === front) {
          gc.save(); gc.translate(q.x, q.y); gc.rotate(Math.PI / 4);
          gc.globalAlpha = 1; gc.lineWidth = 1.8; gc.strokeStyle = INK;
          gc.fillStyle = front ? GOLD : '#fffaf0'; gc.fillRect(-4.5, -4.5, 9, 9);
          if (!front) gc.strokeStyle = GOLD;
          gc.strokeRect(-4.5, -4.5, 9, 9); gc.restore();
        }
      }
      for (const m of monsters) {
        const v = [m.x - p.pos[0], m.y - p.pos[1], m.z - p.pos[2]], l = Math.hypot(v[0], v[1], v[2]) || 1;
        const q = onGlobe([v[0] / l, v[1] / l, v[2] / l]);
        if ((q.d >= 0) === front) { gc.globalAlpha = dim; gc.fillStyle = RED; gc.beginPath(); gc.arc(q.x, q.y, 3.5, 0, 7); gc.fill(); }
      }
      dot(p.F, front, 6, INK, '#fffaf0');
      if (S.engaged) dot(S.engaged.marker, front, 5, '#f0479f', INK);
    }
    gc.globalAlpha = 1;
    gc.beginPath(); gc.arc(GCX, GCY, GR, 0, 7); gc.strokeStyle = INK; gc.lineWidth = 3; gc.stroke();

    // legend
    gc.font = '11px system-ui, sans-serif'; gc.textAlign = 'left';
    gc.fillStyle = INK; gc.beginPath(); gc.arc(18, GH - 13, 4.5, 0, 7); gc.fill();
    gc.fillText('your heading', 27, GH - 12.5);
    if (S.engaged) {
      gc.fillStyle = '#f0479f'; gc.beginPath(); gc.arc(116, GH - 13, 4.5, 0, 7); gc.fill();
      gc.fillStyle = INK; gc.fillText('the marker', 125, GH - 12.5);
    } else {
      gc.save(); gc.translate(113, GH - 13); gc.rotate(Math.PI / 4); gc.fillStyle = GOLD; gc.fillRect(-4, -4, 8, 8); gc.strokeStyle = INK; gc.lineWidth = 1.5; gc.strokeRect(-4, -4, 8, 8); gc.restore();
      gc.fillStyle = INK; gc.fillText('to the goal', 123, GH - 12.5);
    }
  }

  /** The plane a machine turns in as two axis numbers, or null while it is between axes. */
  function planeOf(me) {
    const s = [0, 1, 2, 3].map((k) => me.frame[0][k] * me.frame[0][k] + me.frame[1][k] * me.frame[1][k]);
    const idx = [0, 1, 2, 3].sort((a, b) => s[b] - s[a]);
    return s[idx[1]] > 0.985 ? [idx[0], idx[1]].sort() : null;
  }
  const planeText = (me) => { const pl = planeOf(me); return pl ? pl.map((k) => 'xyzw'[k]).join('·') : 'tipping'; };
  /** An elliptical ring (shape 'ering') lists its long axis first, in capitals; null for any other body. */
  const longFirst = (b, pl) => {
    if (!pl || b.shape !== 'ering') return null;
    const f = b.mech.frame[b.P[0] >= b.P[1] ? 0 : 1];
    return Math.abs(f[pl[0]]) >= Math.abs(f[pl[1]]) ? pl : [pl[1], pl[0]];
  };

  /** Under the heading readout: every machine in the level and the plane it turns in. */
  function drawMachines() {
    const ms = World.bodies.filter((b) => b.mech);
    const key = ms.map((b) => b.name + ':' + planeText(b.mech) + (longFirst(b, planeOf(b.mech)) || []).join('')).join('|');
    if (hudCache.mach === key) return;
    hudCache.mach = key;
    el.mach.textContent = '';
    for (const b of ms) {
      const row = document.createElement('div'), name = document.createElement('span'), val = document.createElement('span');
      name.textContent = b.name;
      const pl0 = planeOf(b.mech), lf = longFirst(b, pl0), pl = lf || pl0;
      if (!pl) { val.textContent = 'tipping'; val.className = 'tip'; }
      else pl.forEach((k, i) => {
        const a = document.createElement('span');
        a.className = 'ax-' + 'xyzw'[k]; a.textContent = lf && !i ? 'XYZW'[k] : 'xyzw'[k];
        if (i) val.append('·');
        val.append(a);
      });
      row.append(name, val);
      el.mach.append(row);
    }
  }

  function updateHud(dt) {
    const p = player;
    // the orientation readout is your heading. Where up is plain w it is a unit vector in
    // (x, y, z); in levels where up can change it gains a fourth number.
    const v = S.engaged ? S.engaged.marker : p.F;
    const gl = (S.free || S.engaged) ? 1 : (Math.hypot(v[0], v[1], v[2]) || 1);
    setText(el.ox, 'ox', fmt(v[0] / gl)); setText(el.oy, 'oy', fmt(v[1] / gl)); setText(el.oz, 'oz', fmt(v[2] / gl));
    setText(el.ow, 'ow', fmt(v[3]));
    const p1 = (x) => { const r = Math.round(x * 10) / 10; return (r < 0 ? '−' : ' ') + Math.abs(r).toFixed(1); };
    setText(el.pos, 'pos', `position (${p.pos.map(p1).join(',')} ) m`);
    setText(el.lvlNum, 'lvlNum', `LEVEL ${S.level + 1}`);
    setText(el.lvlName, 'lvlName', World.level.name);
    setText(el.lvlTime, 'lvlTime', S.levelTime.toFixed(1));
    setText(el.lvlFalls, 'lvlFalls', String(S.falls));
    setText(el.lvlShard, 'lvlShard', !World.level.shard ? '' : (shards.has(World.level.id) ? 'SHARD ◆' : 'SHARD ◇'));
    setText(el.hint, 'hint', World.level.hint || '');
    if (S.combat) {
      const hp = Math.max(0, p.hp);
      if (hudCache.hp !== hp) {
        hudCache.hp = hp;
        el.hearts.textContent = '';
        for (let i = 0; i < MAXHP; i++) {
          const s = document.createElement('span');
          s.textContent = '♥';
          if (i >= hp) s.className = 'off';
          el.hearts.append(s);
        }
      }
    }
    if (S.bannerT > 0) { S.bannerT -= dt; if (S.bannerT <= 0) el.banner.classList.remove('on'); }
    const lock = S.mode === 'play' && S.combat ? findLock() : null;
    if (hudCache.lock !== !!lock) { hudCache.lock = !!lock; el.cross.classList.toggle('lock', !!lock); }
    if (S.mode === 'play' && (hudTick++ & 3) === 0) aimPoint();
    setText(el.target, 'target', lock ? lock.T.name + ' · locked' : aimHit);
    const con = S.mode === 'play' ? nearConsole() : null;
    const steers = (c) => World.bodies.find((b) => b.mech && b.mech.panel === c);
    const what = (c) => { const all = World.bodies.filter((b) => b.mech && b.mech.panels.includes(c)), b = all[0]; return all.length > 1 ? ' of ' + all.map((q) => q.name).join(' and ') : b ? ' of the ' + b.name : (World.portals.some((e) => e.panel === c) ? ' of the far portal' : c.console.gravity ? ': which way is down' : ''); };
    const blk = S.mode === 'play' && !con && !S.carrying ? World.blockNear(centreOf(player)) : null;
    setText(el.prompt, 'prompt', S.engaged ? 'E  let go   ·   K L   J Ø   I M   W S   push the marker'
      : con ? 'E  take the controls' + what(con)
      : S.carrying ? 'E  put the ' + S.carrying.name + ' down'
      : blk ? (World.plates.some((b) => b.plate.wrong) ? 'it does not fit this way round   ·   ' : '') + 'E  pick up the ' + blk.name
      : (S.mode === 'play' && adrift() ? 'weightless: W A S D and Space are jets, I / M pitch you' : ''));
    drawMachines();
    $('hud').classList.toggle('engaged', !!S.engaged);
    drawGlobe();
  }

  // ------------------------------------------------------------ frame data
  const fd = {
    time: 0, focal: FOCAL, sun: new Float32Array(SUN), ghost: true, hideHead: false,
    camPos: new Float32Array(4), camF: new Float32Array(4), camR: new Float32Array(4), camU: new Float32Array(4), camA: new Float32Array(4),
    capA, capB, capR, plC: new Float32Array(4), plF: new Float32Array(4), plR: new Float32Array(4), plU: new Float32Array(4), plFlash: 0,
    monC: new Float32Array(NMON * 4), monM: new Float32Array(NMON * 16), monP: new Float32Array(NMON * 4), monF: new Float32Array(NMON * 4),
    bolt: new Float32Array(NBOLT * 4), boltOn: new Float32Array(NBOLT),
    poof: new Float32Array(NPOOF * 4), poofP: new Float32Array(NPOOF * 2),
    goal: new Float32Array(4), goalUp: new Float32Array(4), goalOn: true, marks: new Float32Array(0), sw: new Float32Array(0),
    hurt: 0, dim: 0,
  };
  const IDENT = M4.ident();

  function frameData() {
    const p = player;
    buildFigure();
    fd.time = S.time;
    fd.ghost = S.ghost;
    fd.hideHead = S.firstPerson;
    fd.camPos.set(cam.pos); fd.camF.set(cam.L); fd.camR.set(cam.R); fd.camU.set(cam.U); fd.camA.set(cam.A);
    fd.plC.set(V4.madd(p.pos, p.U, 0.8));
    fd.plF.set(p.F); fd.plR.set(p.R); fd.plU.set(p.U);
    fd.plFlash = p.invuln > 0 && Math.sin(S.time * 40) > 0 ? 0.75 : 0;
    fd.goal.set(World.goal); fd.goalUp.set(World.goalUp);
    const cons = World.consoles;
    if (fd.marks.length !== cons.length * 4) fd.marks = new Float32Array(cons.length * 4);
    cons.forEach((c, i) => fd.marks.set(c.marker, i * 4));
    const pls = World.plates;
    if (fd.sw.length !== pls.length) fd.sw = new Float32Array(pls.length);
    pls.forEach((b, i) => { fd.sw[i] = b.plate.level; });
    for (let i = 0; i < NMON; i++) {
      const m = monsters[i];
      if (m) {
        fd.monC.set(m.pos, i * 4); fd.monM.set(m.M, i * 16); fd.monF.set(m.F, i * 4);
        fd.monP.set([m.type, m.scale, m.flash, m.sq], i * 4);
      } else {
        fd.monM.set(IDENT, i * 16);
        fd.monP.set([-1, 1, 0, 0], i * 4);
      }
    }
    for (let i = 0; i < NBOLT; i++) {
      const b = bolts[i];
      fd.boltOn[i] = b ? 1 : 0;
      if (b) fd.bolt.set(b.pos, i * 4);
    }
    for (let i = 0; i < NPOOF; i++) {
      const f = poofs[i];
      if (f) {
        const k = f.age / f.dur;
        fd.poof.set(f.pos, i * 4);
        fd.poofP[i * 2] = f.r0 + f.speed * f.age * (1 - 0.4 * k);
        fd.poofP[i * 2 + 1] = 1 - k * k;
      } else fd.poofP[i * 2 + 1] = 0;
    }
    fd.hurt = S.hurtFx;
    fd.dim = S.mode === 'play' ? 0 : (S.mode === 'title' ? 0.25 : 0.45);
    return fd;
  }

  // ------------------------------------------------------------ loop
  const canvas = $('gl');
  // The working resolution, as a share of the screen's: one of a few steps (each change of size
  // costs new buffers), up to native when the GPU keeps 60 fps.
  const STEPS = [0.25, 0.33, 0.4, 0.5, 0.58, 0.67, 0.75, 0.83, 0.92, 1];
  let step = 6, scale = +params.get('scale') || STEPS[step], scaleCeil = STEPS.length - 1, ema = 16.7, gpuEma = -1, gpuSeen = 0, sinceAdj = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(320, Math.round(innerWidth * dpr));
    canvas.height = Math.max(200, Math.round(innerHeight * dpr));
    sizeGlobe();
  }
  addEventListener('resize', resize);

  /** Trade working resolution for frame rate, aiming at 60 fps. Where the browser reports how long
      the GPU took, that decides (it shows the headroom); otherwise the time between frames does. */
  function adapt(ms) {
    if (TEST || ms > 200) return;
    ema += (ms - ema) * 0.08;
    if (Renderer.gpuSeq !== gpuSeen) { gpuSeen = Renderer.gpuSeq; const g = Renderer.gpuMs; gpuEma = gpuEma < 0 ? g : gpuEma + (g - gpuEma) * 0.15; }
    if (++sinceAdj < 40) return;
    const set = (s) => { step = s; scale = STEPS[s]; sinceAdj = 0; gpuEma = -1; };
    const slow = gpuEma >= 0 ? gpuEma > 14 : ema > 18.5;
    if (slow && step > 0) {
      scaleCeil = gpuEma >= 0 ? scaleCeil : step - 1;      // (without a GPU clock, a step that failed is not tried again soon)
      set(Math.max(0, step - (ema > 30 ? 2 : 1)));
    } else if (step < scaleCeil) {
      // one step up costs about (next / this)^2 as much: go only if that still fits
      const k = (STEPS[step + 1] / STEPS[step]) ** 2;
      if (gpuEma >= 0 ? gpuEma * k < 12.5 : ema < 17.4) set(step + 1);
    } else if (gpuEma < 0 && sinceAdj > 1800) scaleCeil = STEPS.length - 1;   // now and then, try higher again
  }

  function update(dt) {
    S.time += dt; S.levelTime += dt;
    const was = World.plates.map((b) => b.plate.on), wrongWas = World.plates.some((b) => b.plate.wrong);
    World.stepKit(dt, player.pos, player.grounded);
    if (World.plates.some((b, i) => b.plate.on !== was[i])) Sfx.plate();
    else if (!wrongWas && World.plates.some((b) => b.plate.wrong)) Sfx.nope();
    World.plates.forEach((b, i) => {
      if (b.plate.check && b.plate.on && !was[i]) S.check = { plate: b, F: player.F.slice(), R: player.R.slice(), A: player.A.slice(), U: player.U.slice() };
    });
    for (const b of World.shards) {
      if (b.shard.got || V4.dist(centreOf(player), b.c) > 1.1) continue;
      b.shard.got = true; shards.add(World.level.id); saveShards();
      Sfx.unlock(); showBanner('a shard', 'found');
    }
    World.update(S.time, S.levelTime, dt);
    const hoop = S.carrying && S.carrying.hoop ? S.carrying : null, hoopWas = hoop && World.hoopSnap(player);
    updatePlayer(dt);
    // a carried hoop cannot go through things; if it would hold you up, it slips from your hands
    if (hoop && S.carrying === hoop && World.hoopGuard(hoop, player, hoopWas)) { World.putDown(hoop); S.carrying = null; Sfx.put(); }
    carryBlock();
    updateCamera(dt);
    if (S.combat) {
      if ((held('KeyF') || mouseFire) && player.fireCool <= 0) fire();
      updateBolts(dt);
      updateMonsters(dt);
      updatePoofs(dt);
      S.hurtFx = Math.max(0, S.hurtFx - dt * 1.8);
    }
    if (S.mode === 'play') checkGoal();
  }

  /** Title screen: stand still while the view drifts through all the turning planes. */
  function attract(dt) {
    S.time += dt;
    World.update(S.time, S.levelTime, 0);
    V4.rotPair(player.F, player.R, 0.16 * dt);
    V4.rotPair(player.F, player.A, 0.11 * dt);
    tidy(player);
    updateCamera(dt);
  }

  function tick(dt) {
    if (S.mode === 'play') update(dt);
    else if (S.mode === 'title') attract(dt);
    else if (S.mode === 'won') { S.time += dt; World.update(S.time, S.levelTime, 0); }
    if (S.mode !== 'title') updateHud(dt);
    Renderer.render(frameData(), scale);
  }

  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const ms = last ? now - last : 16.7;
    last = now;
    adapt(ms);
    tick(Math.min(ms / 1000, 0.05));
  }

  function fail(err) {
    const box = $('err');
    box.textContent = 'Unbraided could not start.\n\n' + (err && err.stack ? err.message + '\n\n' + err.stack : String(err));
    box.classList.remove('hidden');
    window.__err = String(err && err.message || err);
  }

  try {
    resize();
    Renderer.init(canvas, { preserve: TEST });
    loadWorld(nextLevelIndex());       // backdrop for the menu
    placeAtStart();
    buildMenu();
    setMode('title');
    updateCamera(0.016);
    if (TEST) {
      // deterministic hooks for automated checks; the page is driven manually via __game.tick()
      window.__game = {
        S, player, cam, MT, LEVELS, done, shards, tick, startLevel, toMenu, setMode, spawnMonsterAt, fire, keys, findLock, tidy, toggleEngage, adrift,
        /** advance the simulation n steps without drawing */
        sim(dt, n) { for (let i = 0; i < n && S.mode === 'play'; i++) update(dt); },
        get monsters() { return monsters; }, get bolts() { return bolts; },
        setScale(s) { scale = s; }, Renderer, World,
      };
      tick(0.016);
    } else {
      requestAnimationFrame(loop);
    }
  } catch (err) {
    fail(err);
  }
  addEventListener('error', (e) => { if (!window.__err) fail(e.error || e.message); });
})();
