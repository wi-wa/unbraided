// Play every level (or the ones given, by id or menu number) with its route from routes/<id>.js.
//   node play.js            node play.js 3,5            node play.js roots,spin
// LOG=1 prints each route's log even on a win; SHOTS=1 saves each end state as $OUT/L_<id>.png.
// Exits non-zero unless every level played was won.
const fs = require('fs'), path = require('path');
const { open, shot, pick, picked, fail } = require('./harness');
(async () => {
  const sel = pick(process.argv[2]);
  const { browser, page, errors } = await open({ bot: true });
  const levels = await page.evaluate(() => window.__game.LEVELS.map((L) => L.id));
  let all = true, played = 0;
  for (let i = 0; i < levels.length; i++) {
    const id = levels[i];
    if (!picked(sel, id, i)) continue;
    played++;
    const file = path.join(__dirname, 'routes', id + '.js');
    if (!fs.existsSync(file)) { all = false; console.log(String(i + 1).padStart(2), id.padEnd(18), 'NO ROUTE'); continue; }
    const r = await page.evaluate(([i, src]) => window.__bot.playRoute(i, (0, eval)(src)), [i, fs.readFileSync(file, 'utf8')]);
    if (!r.won || r.falls) all = false;
    console.log(String(i + 1).padStart(2), id.padEnd(18), r.won ? 'WON ' : 'FAILED', String(r.time).padStart(6) + 's', 'falls', r.falls, r.shard ? 'shard' : '', 'steps', r.steps,
      r.won && !process.env.LOG ? '' : JSON.stringify(r).slice(-900));
    await page.evaluate(() => window.__game.tick(1 / 60));    // draw a frame too: the HUD and renderer run only then
    if (process.env.SHOTS) await shot(page, 'L_' + id);
  }
  const errs = errors();
  if (errs.length) all = false;
  console.log(played ? (all ? 'ALL WON' : 'SOME FAILED') : 'NOTHING PLAYED', '| errors:', errs.join('\n').slice(0, 2000) || 'none');
  await browser.close();
  process.exit(all && played ? 0 : 1);
})().catch(fail);
