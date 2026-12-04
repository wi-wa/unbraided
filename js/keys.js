'use strict';
/* Key labels for the player's own keyboard. The game reads keys by where they sit (KeyboardEvent.code),
   and its texts are written for a Norwegian keyboard: the key right of L is "Ø". On another layout
   the same key prints something else (";" in the US), so every label shown is put through
   Keys.text / Keys.label. Chrome and Edge tell us the layout (navigator.keyboard.getLayoutMap);
   elsewhere we guess from the language and, when unsure, show both. */
const Keys = (function () {
  const WRITTEN = { Semicolon: 'Ø' };        // what the texts call a key, when it is not its letter
  const CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyK', 'KeyL', 'KeyJ', 'KeyI', 'KeyM', 'KeyU', 'KeyO',
    'KeyE', 'KeyR', 'KeyP', 'KeyH', 'KeyB', 'KeyQ', 'Semicolon'];
  const lang = (navigator.language || '').toLowerCase().slice(0, 2);
  const guess = { nb: 'Ø', nn: 'Ø', no: 'Ø', da: 'Ø', sv: 'Ö', fi: 'Ö', de: 'Ö', is: 'Æ', en: ';' }[lang];
  const label = {};                           // code -> what to show
  for (const c of CODES) label[c] = c === 'Semicolon' ? (guess || '; / Ø') : c.slice(3);
  const byWritten = {};                       // written single-key label -> code
  for (const c of CODES) byWritten[WRITTEN[c] || c.slice(3)] = c;
  const listeners = [];

  /** the label for a key code */
  const get = (code) => label[code] || code;
  /** a text written for the Norwegian layout, with Ø as it is on this keyboard */
  const text = (s) => (s && label.Semicolon !== 'Ø' ? String(s).replace(/Ø/g, label.Semicolon) : s);
  /** what a <kbd> written as `k` should say */
  const kbd = (k) => (byWritten[k] ? get(byWritten[k]) : text(k));

  // Static page text: Ø in any text, and single keys in <kbd>. The written form is kept, so it can be redone.
  const orig = new WeakMap();
  function fixPage(root) {
    const walk = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!orig.has(n)) orig.set(n, n.nodeValue);
      const o = orig.get(n), inKbd = n.parentNode && n.parentNode.nodeName === 'KBD';
      const v = inKbd ? kbd(o.trim()) : text(o);
      if (n.nodeValue !== v) n.nodeValue = v;
    }
  }

  if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
    navigator.keyboard.getLayoutMap().then((map) => {
      for (const c of CODES) { const ch = map.get(c); if (ch && ch.trim()) label[c] = ch.toUpperCase(); }
      fixPage();
      for (const f of listeners) f();
    }).catch(() => {});
  }
  addEventListener('DOMContentLoaded', () => fixPage());

  /** a label of one character, for the globe */
  const short = (code) => { const l = get(code); return l.length > 1 ? l.split(' / ')[0] : l; };

  return { get, short, text, kbd, fixPage, onChange: (f) => listeners.push(f) };
})();
