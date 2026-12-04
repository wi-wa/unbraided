// Key labels follow the player's keyboard: the key right of L reads "Ø" on a Norwegian layout and ";" on a US one.
const { open, fail } = require('./harness');
// a stand-in for navigator.keyboard.getLayoutMap (Chrome tells pages the real one; a headless browser may not)
const layout = (semi) => `Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: async () =>
  new Map([['Semicolon', ${JSON.stringify(semi)}], ...'WASDKLJIMUOERPHQ'.split('').map((c) => ['Key' + c, c.toLowerCase()])]) } });`;
const none = `Object.defineProperty(navigator, 'keyboard', { value: undefined });`;
const CASES = [
  ['US layout', { init: layout(';') }, ';'],
  ['Norwegian layout', { init: layout('ø') }, 'Ø'],
  ['Swedish layout', { init: layout('ö') }, 'Ö'],
  ['no layout API, English', { init: none, locale: 'en-US' }, ';'],
  ['no layout API, Norwegian', { init: none, locale: 'nb-NO' }, 'Ø'],
  ['no layout API, French', { init: none, locale: 'fr-FR' }, '; / Ø'],
];
(async () => {
  let ok = true;
  for (const [name, opts, want] of CASES) {
    const { browser, page, errors } = await open(opts);
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const help = [...document.querySelectorAll('kbd')].map((k) => k.textContent);
      const i = window.__game.LEVELS.findIndex((L) => L.id === 'the-bend');
      window.__game.startLevel(i); window.__game.tick(0.016);
      return { help, hint: document.getElementById('hint').textContent, body: document.body.innerText };
    });
    const wanted = want === 'Ø' ? [] : ['Ø'];       // on any other layout, no Ø may be left on the page
    const good = r.help.includes(want) && r.hint.includes(want) && !wanted.some((c) => r.body.includes(c) && !want.includes(c)) && !errors().length;
    ok = ok && good;
    console.log((good ? 'ok  ' : 'FAIL') + ' ' + name.padEnd(26) + ' shows ' + JSON.stringify(want) + (good ? '' : ' | hint: ' + r.hint.slice(0, 120) + ' ' + errors().join(' ')));
    await browser.close();
  }
  console.log(ok ? 'key labels follow the layout' : 'KEY LABELS WRONG');
  process.exit(ok ? 0 : 1);
})().catch(fail);
