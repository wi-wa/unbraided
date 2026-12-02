// The title card and level menu fit the screen at common sizes (nothing scrolls, nothing is cut off).
const { open, shot, fail } = require('./harness');
(async () => {
  let ok = true;
  for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    const { browser, page, errors } = await open({ w, h });
    const fit = await page.evaluate(() => { const c = document.getElementById('card-title'), r = c.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), view: innerHeight, scrolls: c.scrollHeight > c.clientHeight + 1, levels: document.querySelectorAll('#levels .lvl').length }; });
    const good = fit.top >= 0 && fit.bottom <= fit.view && !fit.scrolls && !errors().length;
    ok = ok && good;
    console.log(w + 'x' + h, good ? 'FITS' : 'DOES NOT FIT', JSON.stringify(fit), errors().join(' ') || '');
    if (w === 1280) await shot(page, 'menu');
    await browser.close();
  }
  process.exit(ok ? 0 : 1);
})().catch(fail);
