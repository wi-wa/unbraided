'use strict';
/* What is drawn over the picture: the level panel, the heading readout and globe, the list of
   machines, the prompt for E, what the crosshair rests on, and the banner. */

const Hud = (function () {
  const $ = (id) => document.getElementById(id);
  const { S, player, cam, shards } = Game;

  const el = {
    ox: $('ox'), oy: $('oy'), oz: $('oz'), ow: $('ow'), pos: $('pos'), mach: $('mach'),
    banner: $('banner'), cross: $('cross'), target: $('target'), prompt: $('prompt'),
    lvlNum: $('lvl-num'), lvlName: $('lvl-name'), lvlTime: $('lvl-time'), lvlFalls: $('lvl-falls'), lvlShard: $('lvl-shard'), hint: $('hint'),
  };
  const hudCache = {};
  let hudTick = 0;
  function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = Keys.text(v); } }
  // when the keyboard's layout becomes known, write every text again with its keys
  Keys.onChange(() => { for (const k in hudCache) delete hudCache[k]; shownSign = null; });
  const fmt = (v) => { const a = Math.abs(v) < 0.005 ? 0 : v; return (a < 0 ? '−' : (a > 0 ? '+' : ' ')) + Math.abs(a).toFixed(2); };

  function showBanner(text, sub) {
    el.banner.textContent = '';
    el.banner.append(text);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; el.banner.append(s); }
    el.banner.classList.add('on');
    S.bannerT = 2.2;
  }

  const globe = $('globe'), gc = globe.getContext('2d');
  const GW = 200, GH = 208, GCX = 100, GCY = 94, GR = 68;      // drawing space of the globe canvas
  function sizeGlobe() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = globe.clientWidth || GW, h = globe.clientHeight || GH;
    globe.width = Math.round(w * dpr); globe.height = Math.round(h * dpr);
    gc.setTransform(globe.width / GW, 0, 0, globe.height / GH, 0, 0);
  }

  const INK = '#2b1b33', GOLD = '#f2b21c';
  const AXES = [['x', '#d8483f', [1, 0, 0]], ['y', '#3f9a45', [0, 1, 0]], ['z', '#3c63cf', [0, 0, 1]]];

  // Read the globe looking along the heading from inside: +z is up and the
  // initial +y sidestep is left on the globe. R toward A reads clockwise.
  const GVIEW = (function () {
    const az = 25 * Math.PI / 180, elv = 20 * Math.PI / 180;
    return {
      c: [Math.cos(az) * Math.cos(elv), Math.sin(az) * Math.cos(elv), Math.sin(elv)],   // toward the viewer
      e1: [Math.sin(az), -Math.cos(az), 0],                                               // screen right
      e2: [-Math.cos(az) * Math.sin(elv), -Math.sin(az) * Math.sin(elv), Math.cos(elv)],  // screen up
    };
  })();
  const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** A ground vector -> where it sits on the drawn globe, and whether it is on the near side. */
  const onGlobe = (v, r) => ({ x: GCX + (r || GR) * d3(v, GVIEW.e1), y: GCY - (r || GR) * d3(v, GVIEW.e2), d: d3(v, GVIEW.c) });
  const mix3 = (u, v, t) => { const c = Math.cos(t), s = Math.sin(t); return [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; };
  const neg3 = (v) => [-v[0], -v[1], -v[2]];

  /* The globe of headings. Your heading is a unit vector, so it is a point on a sphere whose
     axes are the world's and never move. (Only x, y, z are drawn; when your heading has a w
     part too, the dot sinks inside the ball.) Turning slides the point along a great circle:
     K/L toward your right vector, J/Ø toward the hidden one. The faint circle is the headings of
     your slice, marked D and A where sidestepping takes you. The four short arcs through the
     point show which way each key would take it. The diamond is the direction to the goal;
     the pink dot, while you hold a control sphere, is its marker. */
  function drawGlobe() {
    const p = player;
    gc.clearRect(0, 0, GW, GH);
    gc.lineCap = 'round';
    gc.textAlign = 'center'; gc.textBaseline = 'middle';

    const shade = gc.createRadialGradient(GCX - 22, GCY - 26, 6, GCX, GCY, GR);
    shade.addColorStop(0, '#fffdf6'); shade.addColorStop(1, '#efe0c0');
    gc.beginPath(); gc.arc(GCX, GCY, GR, 0, 7); gc.fillStyle = shade; gc.fill();

    // arc from u toward v between angles t0..t1, drawing only the part on the given side
    const arc = (u, v, t0, t1, n, front, col, alpha, width) => {
      gc.strokeStyle = col; gc.globalAlpha = alpha; gc.lineWidth = width;
      let prev = onGlobe(mix3(u, v, t0));
      for (let i = 1; i <= n; i++) {
        const q = onGlobe(mix3(u, v, t0 + (t1 - t0) * i / n));
        if ((prev.d + q.d >= 0) === front) { gc.beginPath(); gc.moveTo(prev.x, prev.y); gc.lineTo(q.x, q.y); gc.stroke(); }
        prev = q;
      }
    };
    const toGoal = V4.sub(World.goal, p.pos), gl = Math.hypot(toGoal[0], toGoal[1], toGoal[2]);
    const tracks = [[p.R, Keys.short('KeyL'), INK], [neg3(p.R), Keys.short('KeyK'), INK], [p.A, Keys.short('Semicolon'), '#cf2c82'], [neg3(p.A), Keys.short('KeyJ'), '#0e93aa']];
    const dot = (v, front, r, fill, ring) => {
      const q = onGlobe(v);
      if ((q.d >= 0) !== front) return;
      gc.globalAlpha = front ? 1 : 0.6; gc.strokeStyle = fill; gc.lineWidth = 2.5; gc.setLineDash(front ? [] : [4, 3]);
      gc.beginPath(); gc.moveTo(GCX, GCY); gc.lineTo(q.x, q.y); gc.stroke(); gc.setLineDash([]);
      gc.beginPath(); gc.arc(q.x, q.y, r, 0, 7);
      gc.fillStyle = front ? fill : '#fffaf0'; gc.fill();
      gc.lineWidth = 2; gc.strokeStyle = front ? ring : fill; gc.stroke();
    };

    // far side first, then the near side on top of it
    for (const front of [false, true]) {
      const dim = front ? 1 : 0.38;
      arc(AXES[0][2], AXES[1][2], 0, 2 * Math.PI, 48, front, INK, front ? 0.30 : 0.11, 1);
      arc(AXES[0][2], AXES[2][2], 0, 2 * Math.PI, 48, front, INK, front ? 0.30 : 0.11, 1);
      arc(AXES[1][2], AXES[2][2], 0, 2 * Math.PI, 48, front, INK, front ? 0.30 : 0.11, 1);
      for (const [name, col, e] of AXES) {
        for (const sign of [1, -1]) {
          const q = onGlobe(sign > 0 ? e : neg3(e));
          if ((q.d >= 0) !== front) continue;
          gc.globalAlpha = dim * (sign > 0 ? 0.95 : 0.6); gc.strokeStyle = col; gc.fillStyle = col;
          gc.lineWidth = sign > 0 ? 2 : 1.3; gc.setLineDash(sign > 0 ? [] : [3, 3]);
          gc.beginPath(); gc.moveTo(GCX, GCY); gc.lineTo(q.x, q.y); gc.stroke(); gc.setLineDash([]);
          gc.beginPath(); gc.arc(q.x, q.y, sign > 0 ? 3 : 2, 0, 7); gc.fill();
          if (sign > 0) {
            const l = Math.hypot(q.x - GCX, q.y - GCY) || 1;
            gc.globalAlpha = 1; gc.font = '700 13px ui-monospace, "DejaVu Sans Mono", monospace';
            gc.fillText(name, q.x + (q.x - GCX) / l * 14, q.y + (q.y - GCY) / l * 14);
          }
        }
      }
      if (!S.engaged) {
        // the circle of headings in your slice (K / L turn you round it), and its two sides, where A / D step you
        arc(p.F, p.R, 0, 2 * Math.PI, 64, front, INK, dim * 0.35, 1.2);
        for (const [v, key] of [[p.R, Keys.short('KeyD')], [neg3(p.R), Keys.short('KeyA')]]) {
          const q = onGlobe(v);
          if ((q.d >= 0) !== front) continue;
          gc.globalAlpha = dim; gc.setLineDash([]); gc.lineWidth = 1.5; gc.strokeStyle = INK; gc.fillStyle = '#fffaf0';
          gc.beginPath(); gc.arc(q.x, q.y, 7, 0, 7); gc.fill(); gc.stroke();
          gc.fillStyle = INK; gc.font = '700 10px ui-monospace, "DejaVu Sans Mono", monospace'; gc.fillText(key, q.x, q.y + 0.5);
        }
        for (const [v, key, col] of tracks) {
          arc(p.F, v, 0.16, 0.62, 8, front, col, dim * 0.9, 2);
          const t = onGlobe(mix3(p.F, v, 0.84));
          if ((t.d >= 0) === front) { gc.globalAlpha = dim; gc.fillStyle = col; gc.font = '700 10.5px ui-monospace, "DejaVu Sans Mono", monospace'; gc.fillText(key, t.x, t.y); }
        }
      }
      if (gl > 0.3) {
        const q = onGlobe([toGoal[0] / gl, toGoal[1] / gl, toGoal[2] / gl]);
        if ((q.d >= 0) === front) {
          gc.save(); gc.translate(q.x, q.y); gc.rotate(Math.PI / 4);
          gc.globalAlpha = 1; gc.lineWidth = 1.8; gc.strokeStyle = INK;
          gc.fillStyle = front ? GOLD : '#fffaf0'; gc.fillRect(-4.5, -4.5, 9, 9);
          if (!front) gc.strokeStyle = GOLD;
          gc.strokeRect(-4.5, -4.5, 9, 9); gc.restore();
        }
      }
      dot(p.F, front, 6, INK, '#fffaf0');
      if (S.engaged) dot(S.engaged.marker, front, 5, '#f0479f', INK);
    }
    gc.globalAlpha = 1;
    gc.beginPath(); gc.arc(GCX, GCY, GR, 0, 7); gc.strokeStyle = INK; gc.lineWidth = 3; gc.stroke();

    // legend
    gc.font = '11px system-ui, sans-serif'; gc.textAlign = 'left';
    gc.fillStyle = INK; gc.beginPath(); gc.arc(18, GH - 13, 4.5, 0, 7); gc.fill();
    gc.fillText('your heading', 27, GH - 12.5);
    if (S.engaged) {
      gc.fillStyle = '#f0479f'; gc.beginPath(); gc.arc(116, GH - 13, 4.5, 0, 7); gc.fill();
      gc.fillStyle = INK; gc.fillText('the marker', 125, GH - 12.5);
    } else {
      gc.save(); gc.translate(113, GH - 13); gc.rotate(Math.PI / 4); gc.fillStyle = GOLD; gc.fillRect(-4, -4, 8, 8); gc.strokeStyle = INK; gc.lineWidth = 1.5; gc.strokeRect(-4, -4, 8, 8); gc.restore();
      gc.fillStyle = INK; gc.fillText('to the goal', 123, GH - 12.5);
    }
  }

  /** The plane a machine turns in as two axis numbers, or null while it is between axes. */
  function planeOf(me) {
    const s = [0, 1, 2, 3].map((k) => me.frame[0][k] * me.frame[0][k] + me.frame[1][k] * me.frame[1][k]);
    const idx = [0, 1, 2, 3].sort((a, b) => s[b] - s[a]);
    return s[idx[1]] > 0.985 ? [idx[0], idx[1]].sort() : null;
  }
  const planeText = (me) => { const pl = planeOf(me); return pl ? pl.map((k) => 'xyzw'[k]).join('·') : 'tipping'; };
  /** An elliptical ring (shape 'ering') lists its long axis first, in capitals; null for any other body. */
  const longFirst = (b, pl) => {
    if (!pl || b.shape !== 'ering') return null;
    const f = b.mech.frame[b.P[0] >= b.P[1] ? 0 : 1];
    return Math.abs(f[pl[0]]) >= Math.abs(f[pl[1]]) ? pl : [pl[1], pl[0]];
  };

  /** Under the heading readout: every machine in the level and the plane it turns in. */
  function drawMachines() {
    const ms = World.bodies.filter((b) => b.mech);
    const key = ms.map((b) => b.name + ':' + planeText(b.mech) + (longFirst(b, planeOf(b.mech)) || []).join('')).join('|');
    if (hudCache.mach === key) return;
    hudCache.mach = key;
    el.mach.textContent = '';
    for (const b of ms) {
      const row = document.createElement('div'), name = document.createElement('span'), val = document.createElement('span');
      name.textContent = b.name;
      const pl0 = planeOf(b.mech), lf = longFirst(b, pl0), pl = lf || pl0;
      if (!pl) { val.textContent = 'tipping'; val.className = 'tip'; }
      else pl.forEach((k, i) => {
        const a = document.createElement('span');
        a.className = 'ax-' + 'xyzw'[k]; a.textContent = lf && !i ? 'XYZW'[k] : 'xyzw'[k];
        if (i) val.append('·');
        val.append(a);
      });
      row.append(name, val);
      el.mach.append(row);
    }
  }

  let shownSign;
  function updateSign() {
    let nearest = 4.5, sign, offset;
    for (const s of World.signs) {
      const d = V4.sub(s.centre, cam.pos);
      const dist = V4.len(d);
      if (dist >= nearest || Math.abs(V4.dot(d, cam.A)) >= 0.3 || V4.dot(d, cam.L) <= 0) continue;
      nearest = dist; sign = s; offset = d;
    }
    const card = $('sign-card');
    card.classList.toggle('on', !!sign && S.mode === 'play');
    if (!sign) return;
    if (shownSign !== sign) {
      card.firstElementChild.textContent = Keys.text(sign.title);
      const equation = card.querySelector('.sign-equation');
      equation.hidden = !sign.eq;
      equation.textContent = sign.eq || '';
      const body = card.lastElementChild;
      body.replaceChildren();
      sign.text.split(/(\[[^\]]+\])/g).forEach((part) => {
        if (!part.startsWith('[')) { body.append(Keys.text(part)); return; }
        const key = document.createElement('kbd'); key.textContent = Keys.kbd(part.slice(1, -1)); body.append(key);
      });
      shownSign = sign;
    }
    const scale = innerHeight * 0.59 / V4.dot(offset, cam.L);
    const w = card.offsetWidth, h = card.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - w - 8, innerWidth / 2 + scale * V4.dot(offset, cam.R) - w / 2));
    // the card hangs from the middle of the board, so it covers the board and the ground, not the exhibit above
    let y = innerHeight / 2 - scale * V4.dot(offset, cam.U);
    y = Math.max(8, Math.min(innerHeight - h - 8, y));
    const stats = $('stats').getBoundingClientRect(), compass = $('compass').getBoundingClientRect();
    const help = $('help').getBoundingClientRect();
    if (help.height && x < help.right + 8) y = Math.min(y, help.top - h - 8);
    if (x < stats.right + 8) y = Math.max(y, stats.bottom + 8);
    if (x + w > compass.left - 8) y = Math.min(y, compass.top - h - 8);
    card.style.left = x + 'px'; card.style.top = y + 'px';
  }

  function updateHud(dt) {
    updateSign();
    $('twist-help').hidden = !S.twistAvailable;
    const p = player;
    // the orientation readout is your heading. Where up is plain w it is a unit vector in
    // (x, y, z); in levels where up can change it gains a fourth number.
    const v = S.engaged ? S.engaged.marker : p.F;
    const gl = (S.free || S.engaged) ? 1 : (Math.hypot(v[0], v[1], v[2]) || 1);
    setText(el.ox, 'ox', fmt(v[0] / gl)); setText(el.oy, 'oy', fmt(v[1] / gl)); setText(el.oz, 'oz', fmt(v[2] / gl));
    setText(el.ow, 'ow', fmt(v[3]));
    const p1 = (x) => { const r = Math.round(x * 10) / 10; return (r < 0 ? '−' : ' ') + Math.abs(r).toFixed(1); };
    setText(el.pos, 'pos', `position (${p.pos.map(p1).join(',')} ) m`);
    setText(el.lvlNum, 'lvlNum', `LEVEL ${S.levelLabel}`);
    setText(el.lvlName, 'lvlName', World.level.name);
    setText(el.lvlTime, 'lvlTime', S.levelTime.toFixed(1));
    setText(el.lvlFalls, 'lvlFalls', String(S.falls));
    setText(el.lvlShard, 'lvlShard', !World.level.shard ? '' : (shards.has(World.level.id) ? 'SHARD ◆' : 'SHARD ◇'));
    setText(el.hint, 'hint', World.level.hint || '');
    if (S.bannerT > 0) { S.bannerT -= dt; if (S.bannerT <= 0) el.banner.classList.remove('on'); }
    if (S.mode === 'play' && (hudTick++ & 3) === 0) aimPoint();
    setText(el.target, 'target', aimHit);
    const con = S.mode === 'play' ? Player.nearConsole() : null;
    const what = (c) => { const all = World.bodies.filter((b) => b.mech && b.mech.panels.includes(c)), b = all[0]; return all.length > 1 ? ' of ' + all.map((q) => q.name).join(' and ') : b ? ' of the ' + b.name : (World.portals.some((e) => e.panel === c) ? ' of the far portal' : c.console.gravity ? ': which way is down' : ''); };
    const blk = S.mode === 'play' && !con && !S.carrying ? Player.nearBlock() : null;
    setText(el.prompt, 'prompt', S.engaged ? 'E  let go   ·   K L   J Ø   I M   W S   push the marker'
      : con ? 'E  take the controls' + what(con)
      : S.carrying ? 'E  put the ' + S.carrying.name + ' down'
      : blk ? (World.plates.some((b) => b.plate.wrong) ? 'it does not fit this way round   ·   ' : '') + 'E  pick up the ' + blk.name
      : (S.mode === 'play' && Player.adrift() ? 'weightless: W A S D and Space are jets, I / M pitch you' : ''));
    drawMachines();
    $('hud').classList.toggle('engaged', !!S.engaged);
    drawGlobe();
  }

  /** What the crosshair rests on (a 4D ray from the eye along the gaze), named under it if it is worth naming. */
  let aimHit = '';
  function aimPoint() {
    const L = cam.L;
    let t = 0.3;
    aimHit = '';
    for (let i = 0; i < 90; i++) {
      const q = V4.madd(cam.pos, L, t);
      const d = World.sd(q), body = World.lastBody;
      if (d < 0.02) {
        const named = body && (body.scenery || body.shape !== 'box') && body.shape !== 'dune';
        aimHit = named ? body.name + (body.spin ? ' · tumbling' : '') + (body.sticky ? ' · sticky' : '') : '';
        break;
      }
      t += d;
      if (t > 40) { t = 40; break; }
    }
    return V4.madd(cam.pos, L, t);
  }

  return { banner: showBanner, hideBanner: () => el.banner.classList.remove('on'), sizeGlobe, update: updateHud };
})();
