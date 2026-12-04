# Tests

These drive the real game in headless Chromium on the GPU.

    tests/run.sh check.js [id,id]          no browser: every level loads; what each is made of; shapes stay inside their bounds
    tests/run.sh play.js [id,id | n,n]     play levels with their routes (routes/<id>.js); run this before a push
    tests/run.sh menu.js                   the title card and level menu fit at 1280x720, 1366x768, 1920x1080
    tests/run.sh view.js <id> <name> ["<js>"] ["<name2>::<js>" ...]   a picture of what the player sees
    tests/run.sh twist.js                direct twist, unlock and settling
    tests/run.sh keys.js                 key labels follow the keyboard layout (Ø on Norwegian, ; on US)
    tests/run.sh perf.js [id,id]           milliseconds per frame, per level
    tests/run.sh enemy.js                  touching an enemy sends you back to your checkpoint

`check.js`, `play.js`, `menu.js`, `enemy.js`, `twist.js` and `keys.js` exit non-zero on failure (`npm test` runs all six).

## Setup

`run.sh` installs `playwright-core` on first use. Chromium itself (about 700 MB) is installed once with
`npx playwright-core install chromium` from this folder; it goes to Playwright's cache, or to
`PLAYWRIGHT_BROWSERS_PATH` if that is set (set it for the runs too).

Environment: `OUT` (where pictures go, default `tests/out`), `LOG=1` (play.js prints each route's log
even on a win), `SHOTS=1` (play.js saves each end state as `L_<id>.png`), `W`, `H`, `SCALE` (picture
size for view.js / perf.js), `TIMEOUT` (seconds, default 300; the full play.js run needs about 900),
`GAME_DIR` (another copy of the game), `GAME_URL` (test a website, such as the published game).

## A route

`routes/<level id>.js` holds one function expression. It gets the helpers and returns an array with
one truthy / falsy entry per step, so a failed run shows where it stopped:

    (h) => { const { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
      const res = [];
      res.push(B.goto([4, 0, 0, 0], 0.3));         // walk to a point
      g.toggleEngage(); res.push(!!g.S.carrying);   // the E key: pick up / put down / take a sphere
      ...
      res.push(B.goto(W.goal, 0.4, 900)); return res; }

A route is the proof that the level can be solved by its intended steps, so it does them the way a
player would: walk, turn, press E. It does not set positions, plates or gates by hand. (Setting a
control sphere's marker directly, `c.marker = [..]`, is accepted as shorthand for steering it there.)
The level is passed when `g.S.mode === 'won'` with no falls.

## Helpers

`g` = `window.__game` (only there with `?test=1`): `g.S` (state: `mode`, `levelTime`, `falls`,
`carrying`, `engaged`, `why`), `g.player` (= `p`), `g.World` (= `W`), `g.keys` (= `K`), `g.sim(dt, n)`,
`g.tick(dt)` (step and draw), `g.startLevel(i)`, `g.toggleEngage()` (the E key), `g.LEVELS`.

`p`: `pos` (feet), `vel`, `F R A U` (forward, right, hidden, up: unit 4-vectors), `grounded`,
`ground` (the body stood on; `.name`), `attached` (sticky body), `pitch`.

`W`: `bodies`, `plates` (`.plate.on`), `gates` (`.gate.k` 0 shut .. 1 open), `blocks`, `consoles`
(`.marker`, `.console.id`), `portals`, `wells`, `goal`, `gdown`, `sd(point)` (distance to the nearest
solid), `body(name)`, `plate(id)`, `console(id)`, `shards`.

Vectors are plain arrays of 4. `X Y Z Wv` are the axes; `neg(v)`, `add(a, b, s = 1)` (a + s b), `sub`,
`dot`, `len`, `unit`. `won()`; `note('text')` adds a line to the log with time and position.

Moving (each returns whether it worked; all stop early when the level is won or lost):
- `B.step(n)` advance n frames (1/60 s) with the keys as they are. `B.release()` lets go of all keys.
- `B.hold(['KeyW', ...], pred, max)` hold keys until pred().
- `B.wait(pred, max)` stand still until pred().
- `B.face(T)` turn until forward is the axis direction T (it turns close, lets go, and lets the turn settle). Flat ground only.
- `B.steer(d)` press the turn keys that swing forward toward d this frame; returns how well aligned (1 = facing it).
- `B.trim(d)` let go, let any settling onto an axis finish, then tap (a tap never settles) until facing d.
- `B.goto(point, tol, max)` steer and walk to a point over continuous ground (any surface).
- `B.follow(dirFn, pred, max, hop)` walk the way dirFn() points until pred(); `hop` jumps where the floor ends.
- `B.advance(pred, max)` walk forward, jumping where the floor ends or steps up.
- `B.aim(T)` take the nearest control sphere, push its marker onto T, let go.
- `B.drop(point)` how far below a point the floor is (Infinity if none within reach).
- `ring(centre, u, v, R, sense)` a dirFn that follows a circular road.

Keys: KeyW/S walk, KeyA/D sidestep, KeyK/L turn, KeyJ/Semicolon turn through the hidden axis,
KeyI/M look up/down, Space jump, KeyE use, KeyR restart.

## Worth checking for a level

- The route wins with no falls, and still wins after small changes of timing.
- Cheats lose: from the start, walk and jump every way; skip a step and confirm the level cannot be
  finished (a gate stays shut, a gap is too wide).
- Pictures (view.js) from wherever the player has to notice something: is it visible, is it clear?
