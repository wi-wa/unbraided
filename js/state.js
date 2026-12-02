'use strict';
/* What the game's own files share (sound.js, player.js, hud.js, game.js load after this):
   S, the state of play; the player; the camera; the keys held down. */

const Game = (function () {
  const params = new URLSearchParams(location.search);
  const keys = Object.create(null);
  return {
    params,
    TEST: params.has('test'),          // driven by the test scripts: no sound, no clock of its own
    S: {
      mode: 'title',                   // title | play | pause | won
      time: 0, level: 0, loaded: -1, levelTime: 0, falls: 0, why: '',
      free: false,                     // up can change in this level (it shows the w part of your heading)
      carrying: null,                  // the block you hold, if any
      engaged: null,                   // the control sphere you have hold of, if any
      check: null,                     // the last checkpoint stood on, and how you faced there
      gdown: null, bannerT: 0,
    },
    /* The player is a point (the feet) with a velocity and a full 4D frame: forward F, right R,
       hidden A and up U (see player.js). */
    player: {},
    done: new Set(),                   // ids of the levels finished (game.js keeps it saved)
    shards: new Set(),                 // ids of the levels whose shard has been found
    cam: { pos: [0, 0, 0, 2], L: [1, 0, 0, 0], R: [0, 1, 0, 0], U: [0, 0, 0, 1], A: [0, 0, 1, 0] },
    keys,
    held: (c) => (keys[c] ? 1 : 0),
    mouse: { x: 0, y: 0, wheel: 0 },  // pixels the mouse moved and the wheel scrolled since the last frame
  };
})();
