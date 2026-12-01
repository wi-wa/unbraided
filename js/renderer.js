'use strict';
/* WebGL2 plumbing: low-res scene pass into two render targets, then a
   full-res "ink + grain" pass onto the canvas. */

const Renderer = (function () {
  let gl, canvas, progScene, progPost, vao, fbo, texCol, texAux;
  const sceneCache = new Map();   // level id -> compiled scene program
  let lowW = 0, lowH = 0;
  const locs = new Map();

  function compile(type, src, label) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) || '(no log)';
      const lines = src.split('\n');
      const ctx = [];
      for (const m of log.matchAll(/\d+:(\d+)/g)) {
        const n = +m[1];
        if (n > 0 && n <= lines.length) ctx.push(`${n}: ${lines[n - 1].trim()}`);
        if (ctx.length >= 6) break;
      }
      throw new Error(`${label} shader failed to compile:\n${log}\n${ctx.join('\n')}`);
    }
    return s;
  }

  function link(vsSrc, fsSrc, label) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSrc, label + ' vertex'));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSrc, label + ' fragment'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`${label} program failed to link:\n${gl.getProgramInfoLog(p)}`);
    }
    return p;
  }

  function loc(prog, name) {
    let m = locs.get(prog);
    if (!m) { m = new Map(); locs.set(prog, m); }
    if (!m.has(name)) m.set(name, gl.getUniformLocation(prog, name));
    return m.get(name);
  }

  function makeTex(filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function init(cv, opts = {}) {
    canvas = cv;
    gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !!opts.preserve,
    });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    progPost = link(Shaders.VERT, Shaders.POST, 'post');
    vao = gl.createVertexArray();
    texCol = makeTex(gl.LINEAR);
    texAux = makeTex(gl.NEAREST);
    fbo = gl.createFramebuffer();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }

  /** Build (or fetch) the scene shader for the level currently loaded in World. */
  function setScene(key) {
    let prog = sceneCache.get(key);
    if (!prog) {
      prog = link(Shaders.VERT, Shaders.scene(), 'scene');
      sceneCache.set(key, prog);
    }
    progScene = prog;
  }

  function ensureTargets(w, h) {
    if (w === lowW && h === lowH) return;
    lowW = w; lowH = h;
    for (const t of [texCol, texAux]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texCol, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texAux, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer incomplete: 0x' + st.toString(16));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** f: per-frame data assembled by the game (see Game.frameData). */
  function render(f, scale) {
    const H = Math.max(120, Math.min(900, Math.round(canvas.height * scale)));
    const Wd = Math.max(160, Math.round(H * canvas.width / canvas.height));
    ensureTargets(Wd, H);

    gl.bindVertexArray(vao);

    // ---- pass 1: 4D scene -> low-res colour + aux
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lowW, lowH);
    gl.useProgram(progScene);
    const P = progScene;
    gl.uniform2f(loc(P, 'uRes'), lowW, lowH);
    gl.uniform1f(loc(P, 'uTime'), f.time);
    gl.uniform4fv(loc(P, 'uCamPos'), f.camPos);
    gl.uniform4fv(loc(P, 'uCamF'), f.camF);
    gl.uniform4fv(loc(P, 'uCamR'), f.camR);
    gl.uniform4fv(loc(P, 'uCamU'), f.camU);
    gl.uniform4fv(loc(P, 'uCamA'), f.camA);
    gl.uniform1f(loc(P, 'uFocal'), f.focal);
    gl.uniform4fv(loc(P, 'uSun'), f.sun);
    gl.uniform1f(loc(P, 'uGhost'), f.ghost ? 1 : 0);
    gl.uniform1f(loc(P, 'uHideHead'), f.hideHead ? 1 : 0);
    gl.uniform4fv(loc(P, 'uGoal'), f.goal);
    gl.uniform4fv(loc(P, 'uGoalUp'), f.goalUp);
    gl.uniform1f(loc(P, 'uGoalOn'), f.goalOn ? 1 : 0);
    if (World.dyn.length) {
      gl.uniform4fv(loc(P, 'uDynC'), World.dynC);
      gl.uniformMatrix4fv(loc(P, 'uDynM'), false, World.dynM);
    }
    if (f.marks.length) gl.uniform4fv(loc(P, 'uMark'), f.marks);
    if (f.sw.length) gl.uniform1fv(loc(P, 'uSw'), f.sw);
    if (World.portals.some((e) => e.panel)) {
      const pn = new Float32Array(World.portals.length * 4), pm = new Float32Array(World.portals.length * 16);
      World.portals.forEach((e, i) => { pn.set(e.n, i * 4); pm.set(e.map, i * 16); });
      gl.uniform4fv(loc(P, 'uPtN'), pn);
      gl.uniformMatrix4fv(loc(P, 'uPtM'), false, pm);
    }
    gl.uniform4fv(loc(P, 'uCapA'), f.capA);
    gl.uniform4fv(loc(P, 'uCapB'), f.capB);
    gl.uniform1fv(loc(P, 'uCapR'), f.capR);
    gl.uniform4fv(loc(P, 'uPlC'), f.plC);
    gl.uniform4fv(loc(P, 'uPlF'), f.plF);
    gl.uniform4fv(loc(P, 'uPlR'), f.plR);
    gl.uniform4fv(loc(P, 'uPlU'), f.plU);
    gl.uniform1f(loc(P, 'uPlFlash'), f.plFlash);
    gl.uniform4fv(loc(P, 'uMonC'), f.monC);
    gl.uniformMatrix4fv(loc(P, 'uMonM'), false, f.monM);
    gl.uniform4fv(loc(P, 'uMonP'), f.monP);
    gl.uniform4fv(loc(P, 'uMonF'), f.monF);
    gl.uniform4fv(loc(P, 'uBolt'), f.bolt);
    gl.uniform1fv(loc(P, 'uBoltOn'), f.boltOn);
    gl.uniform4fv(loc(P, 'uPoof'), f.poof);
    gl.uniform2fv(loc(P, 'uPoofP'), f.poofP);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- pass 2: ink, grain, upscale
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(progPost);
    const Q = progPost;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texCol);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texAux);
    gl.uniform1i(loc(Q, 'uCol'), 0);
    gl.uniform1i(loc(Q, 'uAux'), 1);
    gl.uniform2f(loc(Q, 'uLow'), lowW, lowH);
    gl.uniform2f(loc(Q, 'uOut'), canvas.width, canvas.height);
    gl.uniform1f(loc(Q, 'uTime'), f.time);
    gl.uniform1f(loc(Q, 'uHurt'), f.hurt);
    gl.uniform1f(loc(Q, 'uDim'), f.dim);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Block until the GPU has really finished (used by the test harness to time frames). */
  function finish() { gl.finish(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; }

  return { init, setScene, render, finish, get lowRes() { return [lowW, lowH]; } };
})();
