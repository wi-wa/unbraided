// Walk to the checkpoint behind the first wall, then stand on the patrol dots.
const { open, fail } = require('./harness');
(async () => {
  const { browser, page } = await open({ bot: true });
  try {
    const result = await page.evaluate(() => {
      const { g, B, p, W, len, sub } = window.__bot.h;
      g.startLevel(g.LEVELS.findIndex(l => l.id === 'the-wall'));
      for (const point of [[1.6,0,0], [1.6,0,4.4], [6.3,0,4.4], [6.3,0,0.3], [8.6,0,0.3]]) {
        if (!B.goto([...point,0], 0.12, 900)) throw Error('Could not reach ' + point);
      }
      if (!g.S.check || g.S.falls) throw Error('Could not reach the checkpoint safely');
      const checkpoint = g.S.check.plate.c.slice(), enemy = W.enemies[0];
      const target = [enemy.c0[0], 1.55, 0.3, 0];
      B.follow(() => sub(target, p.pos), () => g.S.falls > 0 || len(sub(target, p.pos)) < 0.1, 900);
      B.wait(() => g.S.falls > 0, 1200);
      return g.S.falls === 1 && g.S.why === 'caught' && len(sub(p.pos,checkpoint)) < 0.25;
    });
    if (!result) throw Error('Contact did not respawn at the checkpoint');
    console.log('caught | returned to checkpoint | falls 1');
  } finally { await browser.close(); }
})().catch(fail);
