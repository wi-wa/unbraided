'use strict';
/* The order the levels are played in. A level's `zone` (in its own file) puts it in a
   column of the menu: 0 the meadow, 1 the sky, 2 space. Stubs are left out. */
const ORDER = [
  'the-walk',
  'the-meadow',
  'long-way-round',
  'the-wall',
  'the-bend',
  'the-ferry',
  'now-you-see-it',
  'past-the-wall',
  'fling',
  'aim',
  'carousel',
  'up-the-wall',
  'mobius',
  'left-hand',
  'the-chain',
  'lighthouse',
  'branch-point',
  'roots',
  'the-node',
  'small-world',
  'spin',
  'docking',
  'eight-rooms',
  'klein',
  'tesseract',
  'which-way-is-down',
  'two-wheels',
  'perihelion',
];
const LEVELS = ORDER.map((id) => LEVEL_DEFS[id]).filter((L) => L && !L.stub);
