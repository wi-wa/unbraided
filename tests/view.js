// What the player sees:  node view.js <level id> <picture name> ["<js>"] ["<name2>::<js>" ...]
// Starts the level, runs the js in the page (the route helpers are in scope: B, g, W, p, K, X, Y, Z, Wv ...),
// draws a frame and saves $OUT/<name>.png. Further "<name>::<js>" arguments carry on from where the last one stopped.
// W, H and SCALE set the picture size (default 1280 x 720 at full resolution).
const { open, shot, fail } = require('./harness');
(async () => {
  const [id, name, js, ...more] = process.argv.slice(2);
  const { browser, page, errors } = await open({ bot: true, w: +(process.env.W || 1280), h: +(process.env.H || 720), query: '?test=1&scale=' + (process.env.SCALE || 1) });
  const i = await page.evaluate((id) => window.__game.LEVELS.findIndex((L) => L.id === id), id);
  if (i < 0) throw new Error('no level called ' + id);
  await page.evaluate((i) => { window.__game.startLevel(i); window.__bot.release(); }, i);
  const run = async (name, js) => {
    const out = await page.evaluate((js) => { const h = window.__bot.h, { g, W, K, p, B, dot, add, sub, len, unit, won, X, Y, Z, Wv, neg, note, ring } = h;
      let r; try { r = js ? eval(js) : null; } catch (e) { r = 'THREW ' + e.message; } B.release();
      return { r: r === undefined ? null : r, at: p.pos.map((v) => +v.toFixed(2)), F: p.F.map((v) => +v.toFixed(2)), U: p.U.map((v) => +v.toFixed(2)), on: p.ground ? p.ground.name : null, mode: g.S.mode, t: +g.S.levelTime.toFixed(1), falls: g.S.falls }; }, js || '');
    await shot(page, name);
    console.log(name, JSON.stringify(out));
  };
  await run(name, js);
  for (const m of more) { const k = m.indexOf('::'); await run(m.slice(0, k), m.slice(k + 2)); }
  if (errors().length) console.log('errors:', errors().join('\n').slice(0, 1500));
  await browser.close();
})().catch(fail);
