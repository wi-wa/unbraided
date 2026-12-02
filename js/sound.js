'use strict';
/* Sound effects: short synthesised tones, nothing to load. Silent under test. */

const Sfx = (function () {
  let ac = null;
  function ctx() {
    if (Game.TEST) return null;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    const a = ctx();
    if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    g.gain.setValueAtTime(vol || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  return {
    unlock: ctx,
    jump() { tone(240, 520, 0.13, 'triangle', 0.05); },
    click() { tone(1500, 1100, 0.03, 'square', 0.02); },
    fall() { tone(420, 70, 0.45, 'triangle', 0.07); },
    portal() { tone(300, 1200, 0.18, 'sine', 0.06); tone(1200, 500, 0.2, 'sine', 0.04, 0.08); },
    engage() { tone(500, 760, 0.08, 'square', 0.03); },
    pick() { tone(330, 660, 0.09, 'triangle', 0.05); },
    put() { tone(520, 260, 0.10, 'triangle', 0.05); },
    nope() { tone(160, 120, 0.12, 'square', 0.03); },
    plate() { tone(660, 990, 0.07, 'square', 0.03); },
    win() { tone(392, 392, 0.12, 'triangle', 0.06); tone(523, 523, 0.12, 'triangle', 0.06, 0.12); tone(784, 784, 0.25, 'triangle', 0.06, 0.24); },
  };
})();
