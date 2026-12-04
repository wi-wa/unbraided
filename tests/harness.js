// Shared by the browser tests: open the game headless on the real GPU, load the route helpers, take pictures.
const { chromium } = require('playwright-core');
const path = require('path');
const bot = require('./bot');
// GAME_URL (e.g. the published site) overrides the local copy in GAME_DIR
const GAME = process.env.GAME_URL || 'file://' + path.resolve(process.env.GAME_DIR || path.join(__dirname, '..'), 'index.html');
const OUT = process.env.OUT || path.join(__dirname, 'out');

async function open(opts = {}) {
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width: opts.w || 1280, height: opts.h || 720 }, deviceScaleFactor: 1, locale: opts.locale });
  if (opts.init) await page.addInitScript(opts.init);   // runs before the game's own scripts
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(GAME + (opts.query !== undefined ? opts.query : '?test=1&scale=0.5'));
  await page.waitForTimeout(400);
  const boot = await page.evaluate(() => window.__err || (window.__game ? '' : 'the game did not start'));
  if (boot) throw new Error(boot + '\n' + logs.join('\n'));
  if (opts.bot) await page.evaluate(bot);
  return { browser, page, logs, errors: () => logs.filter((l) => /error/i.test(l)) };
}
// draw one frame and save $OUT/<name>.png
async function shot(page, name) {
  require('fs').mkdirSync(OUT, { recursive: true });
  await page.evaluate(() => { const g = window.__game; g.tick(0); g.Renderer.finish(); });
  await page.screenshot({ path: path.join(OUT, name + '.png') });
}
// a list of level ids or menu numbers from the command line, or null for all
const pick = (arg) => (arg ? arg.split(',') : null);
const picked = (sel, id, i) => !sel || sel.includes(id) || sel.includes(String(i));
const fail = (e) => { console.error('HARNESS FAIL', e.message); process.exit(1); };
module.exports = { open, shot, pick, picked, fail };
