// Frame cost per level on this machine's GPU:  node perf.js [id,id]   (W, H, SCALE: picture size, default 1280 x 720 at scale 1)
// For each level: milliseconds to draw one frame at the start pose (median of 24, each forced to finish).
const { open, pick, picked, fail } = require('./harness');
(async () => {
  const sel = pick(process.argv[2]);
  const { browser, page, errors } = await open({ w: +(process.env.W || 1280), h: +(process.env.H || 720), query: '?test=1&scale=' + (process.env.SCALE || 1) });
  const ids = await page.evaluate(() => window.__game.LEVELS.map((L) => L.id));
  let worst = 0, sum = 0, n = 0;
  for (let i = 0; i < ids.length; i++) {
    if (!picked(sel, ids[i], i)) continue;
    const r = await page.evaluate((i) => { const g = window.__game; g.startLevel(i); g.sim(1 / 60, 30);
      const t0 = performance.now(); g.tick(0); g.Renderer.finish(); const first = performance.now() - t0;
      const ts = []; for (let k = 0; k < 24; k++) { g.sim(1 / 60, 2); const a = performance.now(); g.tick(0); g.Renderer.finish(); ts.push(performance.now() - a); }
      ts.sort((a, b) => a - b); return { first, med: ts[12], max: ts[23], bodies: g.World.bodies.length }; }, i);
    worst = Math.max(worst, r.med); sum += r.med; n++;
    console.log(String(i + 1).padStart(2), ids[i].padEnd(18), 'frame', r.med.toFixed(1).padStart(6) + ' ms', '(max ' + r.max.toFixed(1) + ', first incl. compile ' + r.first.toFixed(0) + ')', 'bodies', r.bodies);
  }
  console.log('mean', (sum / n).toFixed(1), 'ms | worst', worst.toFixed(1), 'ms |', errors().join(' ').slice(0, 600) || 'no errors');
  await browser.close();
})().catch(fail);
