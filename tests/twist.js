const assert = require('node:assert/strict');
const { open, fail } = require('./harness');
(async () => {
  const { browser, page } = await open({ bot: true });
  try {
    const result = await page.evaluate(() => {
      const { g, B, p, K, W, X, Y, Z, sub, len } = __bot.h;
      const press = frames => { K.KeyO = true; B.step(frames); K.KeyO = false; B.step(30); };
      g.startLevel(0); press(40);
      const locked = len(sub(p.R, Y)) < 1e-6;
      B.hold(['KeyW'], () => p.pos[0] >= W.level.twistAt + 0.1, 1800);
      K.KeyO = true; B.step(44);
      const turned = p.R[2] > 0.6 && p.A[1] < -0.6 && len(sub(p.F, X)) < 1e-6;
      B.step(33); K.KeyO = false; B.step(30);
      const snapped = len(sub(p.R, Z)) < 1e-6 && len(sub(p.F, X)) < 1e-6;
      g.startLevel(g.LEVELS.findIndex(l => l.id === 'left-hand'));
      const right = p.R.slice(); press(60);
      return { locked, turned, snapped, disabled: len(sub(p.R, right)) < 1e-6 };
    });
    assert.ok(Object.values(result).every(Boolean), JSON.stringify(result));
    console.log('Twist unlock, fixed heading, quarter-turn settling and disabled level passed');
  } finally { await browser.close(); }
})().catch(fail);
