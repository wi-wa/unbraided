# Unbraided

A 4D puzzle-platformer in plain files (`index.html`, `style.css`, `js/*.js`): no build step. It is published from
`main` by GitHub Pages, so a push to `main` is a release. Push only when asked.

## Where things are
- `js/math4.js` 4-vectors and 4x4 matrices. `js/shapes.js` the shape table (JS distance, bounds; the GLSL twins
  are in `shaders.js`, chosen by shape id). `js/world.js` a loaded level: bodies, motion, plates / gates / blocks /
  hoops, gravity, portals.
- `js/levels/_kit.js` the level format and the house rules for levels (read it before touching a level);
  `js/levels/<id>.js` one level each; `_order.js` the play order. A new level also needs its `<script>` tag in `index.html`.
- `js/shaders.js` packs the level into a float texture and holds the GLSL; `js/renderer.js` the WebGL2 passes.
- `js/state.js` state shared by the game files; `sound.js`; `player.js` (movement, turning, carrying, camera, figure);
  `hud.js` (panels, globe, prompts); `game.js` (modes, menu, levels, progress, the loop, `window.__game` under `?test=1`).

## Testing
`tests/README.md`. Before a push: `tests/run.sh check.js` and `tests/run.sh play.js` (all levels win with no falls),
plus `menu.js` if the title card changed and `enemy.js` if enemies changed. Every level has a scripted route in `tests/routes/<id>.js`; change it with
the level. Look at pictures from `view.js` with the Read tool. Do not open the local `firefox` (it is a wrapper);
the tests use Playwright's Chromium.

`dev/` is git-ignored scratch (old one-off scripts, backups). Do not delete it without asking.
