// No browser: every level loads, what each is made of, and the shape table agrees with itself.
//   node check.js [id,id]
// For each body of each level, points are sampled round it: wherever the shape's distance says
// "inside", the point must lie within its bounding radius and its half-size (the renderer skips a
// shape outside those). Exits non-zero if a level does not load or a shape is out of its bounds.
const fs = require('fs'), path = require('path');
const ROOT = process.env.GAME_DIR || path.resolve(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^'use strict';/, '');
const run = (f, names) => (0, eval)(src(f) + ';' + names.map((n) => `globalThis.${n}=${n};`).join(''));
run('js/math4.js', ['V4', 'M4']);
run('js/shapes.js', ['Shapes']);
run('js/world.js', ['World']);
run('js/levels/_kit.js', ['level', 'LEVEL_DEFS', 'rooms', 'HALF_PI']);
const tags = [...src('index.html').matchAll(/src="js\/levels\/([^"_][^"]*)\.js"/g)].map((m) => m[1]);
const sel = process.argv[2] ? process.argv[2].split(',') : null;
let bad = 0;
for (const id of fs.readdirSync(path.join(ROOT, 'js/levels')).filter((f) => !f.startsWith('_')).map((f) => f.replace(/\.js$/, ''))) {
  try { (0, eval)(src('js/levels/' + id + '.js')); } catch (e) { bad++; console.log(id.padEnd(18), 'DOES NOT PARSE:', e.message); continue; }
  if (!tags.includes(id)) { bad++; console.log(id.padEnd(18), 'is not loaded by index.html'); }
}
run('js/levels/_order.js', ['LEVELS', 'ORDER']);

let seed = 1;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
/** Bodies whose shape reaches outside its stated bounds: the worst overshoot, if any. */
function bounds(b) {
  const S = b.S, ext = S.id < 100 ? S.ext(b.P) : null, br = S.br(b.P);
  let worst = 0;
  for (let i = 0; i < 1500; i++) {
    const q = [rnd() * br * 1.3, rnd() * br * 1.3, rnd() * br * 1.3, rnd() * br * 1.3];
    if (S.sd(q, b.P) >= -1e-3) continue;
    worst = Math.max(worst, Math.hypot(...q) - br);
    if (ext) for (let k = 0; k < 4; k++) worst = Math.max(worst, Math.abs(q[k]) - ext[k]);
  }
  return worst;
}

LEVELS.forEach((L, i) => {
  if (sel && !sel.includes(L.id)) return;
  try {
    World.load(L, i, LEVELS.length);
    const B = World.bodies, terr = B.filter((b) => b.terrain).length;
    const steps = (src('js/levels/' + L.id + '.js').match(/^\/\/\s+\d+[.)]/gm) || []).length;
    const warn = [], seen = new Set();
    if (!L.shard) warn.push('no shard');
    if (!L.hint || !L.lesson) warn.push('no hint/lesson');
    for (const b of B) {
      if (!b.S || seen.has(b.shape + b.P.join())) continue;
      seen.add(b.shape + b.P.join());
      const over = bounds(b);
      if (over > 2e-3) { bad++; warn.push(`${b.shape} "${b.name}" reaches ${over.toFixed(3)} past its bounds`); }
    }
    console.log(String(i + 1).padStart(2), L.id.padEnd(18), `bodies ${String(B.length).padStart(3)} (flat ${terr}, other ${B.length - terr}, moving ${World.dyn.length})`,
      `plates ${World.plates.length} gates ${World.gates.length} blocks ${World.blocks.length} portals ${World.portals.length / 2} spheres ${World.consoles.length}`,
      `steps ${steps}`, warn.length ? '! ' + warn.join(', ') : '');
  } catch (e) { bad++; console.log(String(i + 1).padStart(2), L.id.padEnd(18), 'DOES NOT LOAD:', e.message); }
});
console.log(bad ? bad + ' PROBLEMS' : 'all good', '|', LEVELS.length, 'levels,', ORDER.length - LEVELS.length, 'stubs');
process.exit(bad ? 1 : 0);
