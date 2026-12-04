'use strict';
/* The game: modes and menus, levels and progress, the keys, and the loop that steps the world
   and the player and hands each frame to the renderer. (State shared with player.js and hud.js
   is in state.js.) */

(function () {
  const $ = (id) => document.getElementById(id);
  const { S, player, cam, keys, params, TEST, done, shards } = Game;

  // The sun is a 4D direction. It starts almost inside your slice; turn through z and
  // shadows begin to fall out of (and into) the part of the world you can see.
  const SUN = V4.norm([0.62, 0.42, 0.10, 0.52]);
  const FOCAL = 1.18;                      // 80 degrees of view, top to bottom

  // which levels have been finished (remembered between visits)
  // (the game used to be called Anakata, then Tesseract: progress saved under those names still counts)
  for (const key of ['anakata.done', 'tesseract.done', 'unbraided.done']) {
    try { JSON.parse(localStorage.getItem(key) || '[]').forEach((id) => done.add(id)); } catch (e) { /* no storage */ }
  }
  // the optional shards found so far, by level id
  try { JSON.parse(localStorage.getItem('unbraided.shards') || '[]').forEach((id) => shards.add(id)); } catch (e) { /* no storage */ }
  function saveShards() { try { localStorage.setItem('unbraided.shards', JSON.stringify([...shards])); } catch (e) { /* ignore */ } }
  function saveDone() { try { localStorage.setItem('unbraided.done', JSON.stringify([...done])); } catch (e) { /* ignore */ } }

  // ------------------------------------------------------------ input
  const GAME_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyK', 'KeyL', 'KeyJ', 'Semicolon', 'KeyI', 'KeyM', 'KeyU', 'KeyO', 'Space',
    'KeyE', 'KeyH', 'KeyB', 'KeyP', 'KeyQ', 'Enter', 'NumpadEnter', 'Escape', 'KeyR']);
  // Ø sits where ";" is on a US keyboard; accept either the character or the position.
  const codeOf = (e) => (e.key === 'ø' || e.key === 'Ø' ? 'Semicolon' : e.code);

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const c = codeOf(e);
    // on a menu, Space and Enter must still be able to press the button it is focused on
    if (S.mode !== 'play' && ['Space', 'Enter', 'NumpadEnter'].includes(c) && e.target instanceof Element && e.target.closest('input, button')) return;
    if (GAME_KEYS.has(c)) e.preventDefault();
    if (e.repeat) return;
    keys[c] = true;
    onPress(c);
  });
  addEventListener('keyup', (e) => { keys[codeOf(e)] = false; keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // the mouse turns you once the picture has it: click to give it, Esc takes it back. The wheel looks up / down.
  addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    Sfx.unlock();
    if (S.mode === 'play' && !document.pointerLockElement && !(e.target instanceof Element && e.target.closest('button, input, a'))) $('gl').requestPointerLock();
  });
  addEventListener('mousemove', (e) => { if (S.mode === 'play' && document.pointerLockElement) { Game.mouse.x += e.movementX; Game.mouse.y += e.movementY; } });
  addEventListener('wheel', (e) => {
    if (S.mode !== 'play') return;
    e.preventDefault();
    Game.mouse.wheel += e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
  }, { passive: false });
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
      if (enter) { if (hasNextLevel()) startLevel(S.level + 1); else toMenu(); }
      else if (c === 'KeyR') startLevel(S.level);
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
    else if (c === 'KeyE') Player.toggleEngage();
    else if (c === 'KeyH') $('help').classList.toggle('hidden');
    else if (c === 'KeyB') $('hud').classList.toggle('bare');   // every display off: only the picture
  }

  function setMode(m) {
    S.mode = m;
    $('overlay').classList.toggle('hidden', m === 'play');
    for (const card of ['title', 'pause', 'won']) $('card-' + card).classList.toggle('hidden', m !== card);
    $('hud').classList.toggle('hidden', m === 'title');
    if (m === 'play') Hud.sizeGlobe();
    else if (document.pointerLockElement) document.exitPointerLock();
  }

  // ------------------------------------------------------------ levels
  function nextLevelIndex() {
    const i = LEVELS.findIndex((L) => !L.tutorial && !done.has(L.id));
    return i < 0 ? 0 : i;
  }

  /** Build the world and its shader for level i (the shader is cached after the first time). */
  function loadWorld(i) {
    if (S.loaded === i) return;
    World.load(LEVELS[i], LEVELS[i].tutorial ? 0 : i, LEVELS.filter(l => !l.tutorial).length);
    Renderer.setScene(LEVELS[i].id);
    S.loaded = i;
  }


  function startLevel(i) {
    loadWorld(i);
    Object.assign(S, { level: i, levelLabel: World.level.tutorial ? '0' + World.level.tutorial : i, twistAvailable: World.level.twist !== false && World.level.twistAt === undefined, levelTime: 0, falls: 0, bannerT: 0, check: null });
    for (const c of World.consoles) c.marker = V4.norm((c.console.marker || [0, 0, 1, 0]).slice());
    World.resetMotion(0);
    Player.place();
    S.free = World.gravMode !== 'down' || World.bodies.some((b) => b.sticky);
    $('hud').classList.toggle('free', S.free);
    $('hud').classList.toggle('machines', World.consoles.length > 0);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    setMode('play');
    Player.updateCamera();
    Hud.banner(`LEVEL ${S.levelLabel}`, World.level.name);
  }

  function respawn(why) {
    S.falls++; S.why = why || '';
    // back to the start point. Where gravity is plain "down" you keep facing the way you
    // chose; where up itself can change, you get the starting frame back.
    const keep = { F: player.F, R: player.R, A: player.A, U: player.U, pitch: player.pitch };
    if (S.carrying) World.dropHome(S.carrying);           // what you were carrying goes back where it came from
    Player.place();
    if (!S.free) Object.assign(player, keep);
    if (S.check) {
      // back to the last checkpoint stood on, facing the way you were when you reached it
      const b = S.check.plate, up = [b.R[12], b.R[13], b.R[14], b.R[15]];
      Object.assign(player, { pos: V4.madd(b.c, up, 0.05), F: S.check.F.slice(), R: S.check.R.slice(), A: S.check.A.slice(), U: S.check.U.slice(), groundN: S.check.U.slice(), stickN: S.check.U.slice() });
      Player.tidy(player);
    }
    Hud.banner(why === 'caught' ? 'caught' : why === 'star' ? 'into the star' : why === 'adrift' ? 'lost in space' : 'whoops', S.check ? 'back to the checkpoint' : 'back to the start');
    Sfx.fall();
  }

  function hasNextLevel() {
    const next = LEVELS[S.level + 1];
    return next && !!next.tutorial === !!World.level.tutorial;
  }

  function win() {
    done.add(World.level.id);
    saveDone();
    const last = !hasNextLevel();
    $('won-end-message').textContent = World.level.tutorial ? 'Tutorial complete.' : 'That’s every level so far.';
    $('won-name').textContent = `Level ${S.levelLabel} · ${World.level.name}`;
    $('won-time').textContent = S.levelTime.toFixed(1);
    $('won-falls').textContent = S.falls;
    $('won-lesson').textContent = Keys.text(World.level.lesson || '');
    $('won-next').classList.toggle('hidden', last);
    $('won-end').classList.toggle('hidden', !last);
    Hud.hideBanner();
    Sfx.win();
    setMode('won');
  }

  function toMenu() {
    buildMenu();
    Player.place();
    Hud.hideBanner();
    setMode('title');
  }

  function buildMenu() {
    const box = $('levels');
    box.textContent = '';
    // one column per zone, as long as the longest zone
    const per = [1, 0, 0];
    LEVELS.forEach((L) => { if (!L.tutorial) per[L.zone]++; });
    box.style.gridTemplateRows = `repeat(${Math.max(...per) + 1}, auto)`;
    let zone = -1;
    LEVELS.forEach((L, i) => {
      if (L.tutorial) return;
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
      const n = document.createElement('b'); n.textContent = i;
      const t = document.createElement('span'); t.textContent = L.name;
      b.append(n, t);
      if (L.shard) { const d = document.createElement('em'); d.textContent = shards.has(L.id) ? '◆' : '◇'; b.append(d); }
      b.addEventListener('click', () => { Sfx.unlock(); startLevel(i); });
      box.append(b);
      if (i === 0) {
        const row = document.createElement('div');
        row.className = 'tutorial-row';
        LEVELS.forEach((t, j) => {
          if (!t.tutorial) return;
          const button = document.createElement('button');
          button.className = 'lvl z0' + (done.has(t.id) ? ' done' : '');
          button.textContent = t.tutorial;
          button.setAttribute('aria-label', 'Level 0' + t.tutorial + ' · ' + t.name);
          button.addEventListener('click', () => { Sfx.unlock(); startLevel(j); });
          row.append(button);
        });
        box.append(row);
      }
    });
    $('start-n').textContent = nextLevelIndex();
    const withShard = LEVELS.filter((L) => L.shard);
    $('shard-n').textContent = withShard.length ? `◆ ${withShard.filter((L) => shards.has(L.id)).length} of ${withShard.length} shards` : '';
  }

  // ------------------------------------------------------------ frame data
  const fd = {
    time: 0, focal: FOCAL, sun: new Float32Array(SUN), hideHead: true,
    camPos: new Float32Array(4), camF: new Float32Array(4), camR: new Float32Array(4), camU: new Float32Array(4), camA: new Float32Array(4),
    ...Player.caps, plC: new Float32Array(4), plF: new Float32Array(4), plR: new Float32Array(4), plU: new Float32Array(4),
    goal: new Float32Array(4), goalUp: new Float32Array(4), goalOn: true, marks: new Float32Array(0), sw: new Float32Array(0), dim: 0,
  };

  function frameData() {
    const p = player;
    Player.buildFigure();
    fd.time = S.time;
    fd.camPos.set(cam.pos); fd.camF.set(cam.L); fd.camR.set(cam.R); fd.camU.set(cam.U); fd.camA.set(cam.A);
    fd.plC.set(Player.centreOf(p));
    fd.plF.set(p.F); fd.plR.set(p.R); fd.plU.set(p.U);
    fd.goal.set(World.goal); fd.goalUp.set(World.goalUp);
    const cons = World.consoles;
    if (fd.marks.length !== cons.length * 4) fd.marks = new Float32Array(cons.length * 4);
    cons.forEach((c, i) => fd.marks.set(c.marker, i * 4));
    const pls = World.plates;
    if (fd.sw.length !== pls.length) fd.sw = new Float32Array(pls.length);
    pls.forEach((b, i) => { fd.sw[i] = b.plate.level; });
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
    Hud.sizeGlobe();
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
    if (player.pos[0] >= World.level.twistAt) S.twistAvailable = true;
    S.time += dt; S.levelTime += dt;
    const was = World.plates.map((b) => b.plate.on), wrongWas = World.plates.some((b) => b.plate.wrong);
    World.stepKit(dt, player.pos, player.grounded);
    if (World.plates.some((b, i) => b.plate.on !== was[i])) Sfx.plate();
    else if (!wrongWas && World.plates.some((b) => b.plate.wrong)) Sfx.nope();
    World.plates.forEach((b, i) => {
      if (b.plate.check && b.plate.on && !was[i]) S.check = { plate: b, F: player.F.slice(), R: player.R.slice(), A: player.A.slice(), U: player.U.slice() };
    });
    for (const b of World.shards) {
      if (b.shard.got || V4.dist(Player.centreOf(player), b.c) > 1.1) continue;
      b.shard.got = true; shards.add(World.level.id); saveShards();
      Sfx.unlock(); Hud.banner('a shard', 'found');
    }
    World.update(S.time, S.levelTime, dt, player);
    const hoop = S.carrying && S.carrying.hoop ? S.carrying : null, hoopWas = hoop && World.hoopSnap(player);
    const lost = Player.update(dt);
    if (lost) respawn(lost);
    // a carried hoop cannot go through things; if it would hold you up, it slips from your hands
    if (hoop && S.carrying === hoop && World.hoopGuard(hoop, player, hoopWas)) { World.putDown(hoop); S.carrying = null; Sfx.put(); }
    Player.carryBlock();
    Player.updateCamera();
    if (S.mode === 'play' && Player.atGoal()) win();
  }

  /** Title screen: stand still while the view drifts through all the turning planes. */
  function attract(dt) {
    S.time += dt;
    World.update(S.time, S.levelTime, 0);
    V4.rotPair(player.F, player.R, 0.16 * dt);
    V4.rotPair(player.F, player.A, 0.11 * dt);
    Player.tidy(player);
    Player.updateCamera();
  }

  function tick(dt) {
    if (S.mode === 'play') {
      // a level whose shapes are still being built for the GPU waits, under its banner, until all of it can be seen
      if (Renderer.ready()) update(dt); else S.bannerT = Math.max(S.bannerT, 0.6);
    } else if (S.mode === 'title') attract(dt);
    else if (S.mode === 'won') { S.time += dt; World.update(S.time, S.levelTime, 0); }
    if (S.mode !== 'title') Hud.update(dt);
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
    Player.place();
    buildMenu();
    setMode('title');
    Player.updateCamera();
    if (TEST) {
      // deterministic hooks for automated checks; the page is driven manually via __game.tick()
      window.__game = {
        S, player, cam, LEVELS, done, shards, tick, startLevel, toMenu, setMode, keys, tidy: Player.tidy, toggleEngage: Player.toggleEngage, adrift: Player.adrift,
        /** advance the simulation n steps without drawing */
        sim(dt, n) { for (let i = 0; i < n && S.mode === 'play'; i++) update(dt); },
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