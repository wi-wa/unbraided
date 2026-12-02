'use strict';
/* WebGL2 plumbing. A frame is:
     1. the 4D scene at the working resolution, into colour (with how much it glows in alpha)
        and an aux buffer (id / depth / facing);
     2. bloom: what glows, halved a few times and blended back up;
     3. ink, bloom and grading, still at the working resolution;
     4. edge smoothing. At native resolution that is the last pass and goes to the screen;
     5. below native, a sharp upscale to the screen.
   The level is a small float texture that the scene shader reads (see js/shaders.js); the
   part of it that moves is sent again every frame. */

const Renderer = (function () {
  let gl, canvas, vao;
  let level = null;                 // the level as packed by Shaders.scene()
  let progScene = null;   // (build entries: { p, ready, ... })
  let pTiles, pDown, pUp, pComp, pAA, pScale;
  let texData, texNoise, texMasks, texTiles, fbTiles, tilesW = 0, tilesH = 0;
  let fbScene, texCol, texAux, fbComp, texComp, fbAA, texAA;
  let bloom = [], bloomFmt = null;  // { fbo, tex, w, h }, from half size down
  let lowW = 0, lowH = 0;
  const programs = new Map();       // fragment text -> program: levels that need the same shader share it
  const locs = new Map();
  let timer = null, query = null, gpuMs = -1, gpuSeq = 0;
  let stopAfter = 0;                // (for tests) leave the frame after this many of its parts

  /* Programs are compiled in the background where the browser can (KHR_parallel_shader_compile),
     so a level that brings shapes of its own does not stall while its program is built: until it is
     ready only the sky is drawn, and the game holds the level (Renderer.ready). Never a level with
     some of its shapes missing: that looks just like things turning out of your slice. The test
     harness (opts.preserve) waits for every program, so that each frame it draws is complete. */
  let parallel = null, waitAll = true;
  function build(fsSrc, label, wait) {
    let e = programs.get(fsSrc);
    if (!e) {
      const p = gl.createProgram();
      const sh = [[gl.VERTEX_SHADER, Shaders.VERT], [gl.FRAGMENT_SHADER, fsSrc]].map(([type, src]) => {
        const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(p, x); return x;
      });
      gl.linkProgram(p);
      e = { p, sh, src: fsSrc, label, ready: false };
      programs.set(fsSrc, e);
    }
    if (wait || waitAll || !parallel) check(e);
    return e;
  }
  /** Is it ready? Throws, with the lines the compiler complained about, if it failed. */
  function check(e) {
    if (e.ready) return true;
    if (gl.getProgramParameter(e.p, gl.LINK_STATUS)) { e.ready = true; return true; }
    for (const [x, src, what] of [[e.sh[0], Shaders.VERT, 'vertex'], [e.sh[1], e.src, 'fragment']]) {
      if (gl.getShaderParameter(x, gl.COMPILE_STATUS)) continue;
      const log = gl.getShaderInfoLog(x) || '(no log)', lines = src.split('\n'), ctx = [];
      for (const m of log.matchAll(/\d+:(\d+)/g)) {
        const n = +m[1];
        if (n > 0 && n <= lines.length) ctx.push(`${n}: ${lines[n - 1].trim()}`);
        if (ctx.length >= 6) break;
      }
      throw new Error(`${e.label} ${what} shader failed to compile:\n${log}\n${ctx.join('\n')}`);
    }
    throw new Error(`${e.label} program failed to link:\n${gl.getProgramInfoLog(e.p)}`);
  }
  const ready = (e) => !!e && (e.ready || ((!parallel || gl.getProgramParameter(e.p, parallel.COMPLETION_STATUS_KHR)) && check(e)));

  function loc(prog, name) {
    let m = locs.get(prog);
    if (!m) { m = new Map(); locs.set(prog, m); }
    if (!m.has(name)) m.set(name, gl.getUniformLocation(prog, name));
    return m.get(name);
  }

  function makeTex(filter, wrap) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
    return t;
  }

  /** 256 x 256 of noise for skies and seas. Green is red moved by (37, 17), so that one
      lookup gives two layers of a 3D noise. */
  function makeNoise() {
    const N = 256, px = new Uint8Array(N * N * 4);
    // a hash of each texel (a plain LCG run along the rows leaves diagonal streaks in the noise)
    const rnd = (i, c) => {
      let h = Math.imul(i, 0x9E3779B1) ^ Math.imul(c + 1, 0x85EBCA77) ^ 20240229;
      h ^= h >>> 16; h = Math.imul(h, 0x7FEB352D); h ^= h >>> 15; h = Math.imul(h, 0x846CA68B); h ^= h >>> 16;
      return h >>> 24;
    };
    for (let i = 0; i < N * N; i++) { px[i * 4] = rnd(i, 0); px[i * 4 + 2] = rnd(i, 2); px[i * 4 + 3] = rnd(i, 3); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px[(y * N + x) * 4 + 1] = px[(((y - 17) & 255) * N + ((x - 37) & 255)) * 4];
    const t = makeTex(gl.LINEAR, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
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
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    waitAll = !!opts.preserve;
    pTiles = build(Shaders.TILES, 'tiles', true).p;
    pDown = build(Shaders.DOWN, 'bloom down', true).p;
    pUp = build(Shaders.UP, 'bloom up', true).p;
    pComp = build(Shaders.COMP, 'ink', true).p;
    pAA = build(Shaders.AA, 'smoothing', true).p;
    pScale = build(Shaders.SCALE, 'upscale', true).p;
    vao = gl.createVertexArray();
    texData = makeTex(gl.NEAREST); texMasks = makeTex(gl.NEAREST); texTiles = makeTex(gl.NEAREST);
    fbTiles = gl.createFramebuffer();
    texNoise = makeNoise();
    texCol = makeTex(gl.LINEAR); texAux = makeTex(gl.NEAREST); texComp = makeTex(gl.LINEAR); texAA = makeTex(gl.LINEAR);
    fbScene = gl.createFramebuffer(); fbComp = gl.createFramebuffer(); fbAA = gl.createFramebuffer();
    // bloom wants more than 8 bits, where the browser can draw to such a texture
    const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    bloomFmt = half ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];
    timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }

  /** Take in the level now loaded in World. (The argument is not needed any more: levels
      share one shader, and only a level with shapes of its own gets another.) */
  function setScene() {
    level = Shaders.scene();
    gl.bindTexture(gl.TEXTURE_2D, texData);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, level.width, level.rows, 0, gl.RGBA, gl.FLOAT, level.data);
    gl.bindTexture(gl.TEXTURE_2D, texMasks);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, level.groups, 2, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, level.masks);
    progScene = build(level.src(), 'scene', false);
  }

  function attach(fbo, texs, w, h, internal, type) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    texs.forEach((t, i) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal || gl.RGBA8, w, h, 0, gl.RGBA, type || gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    });
    gl.drawBuffers(texs.map((t, i) => gl.COLOR_ATTACHMENT0 + i));
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  }

  function ensureTargets(w, h) {
    if (w === lowW && h === lowH) return;
    lowW = w; lowH = h;
    if (!attach(fbScene, [texCol, texAux], w, h) || !attach(fbComp, [texComp], w, h) || !attach(fbAA, [texAA], w, h)) throw new Error('Framebuffer incomplete');
    tilesW = Math.ceil(w / Shaders.TILE); tilesH = Math.ceil(h / Shaders.TILE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbTiles);
    gl.bindTexture(gl.TEXTURE_2D, texTiles);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, tilesW, tilesH, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texTiles, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer incomplete');
    for (const b of bloom) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fbo); }
    bloom = [];
    let bw = w, bh = h;
    for (let i = 0; i < 5 && Math.min(bw, bh) >= 12; i++) {
      bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2);
      const b = { fbo: gl.createFramebuffer(), tex: makeTex(gl.LINEAR), w: bw, h: bh };
      if (!attach(b.fbo, [b.tex], bw, bh, bloomFmt[0], bloomFmt[1])) {
        if (bloomFmt[0] === gl.RGBA8) throw new Error('Framebuffer incomplete');
        bloomFmt = [gl.RGBA8, gl.UNSIGNED_BYTE];          // this GPU will not draw to half floats after all
        attach(b.fbo, [b.tex], bw, bh, bloomFmt[0], bloomFmt[1]);
      }
      bloom.push(b);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function pass(prog, fbo, w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    return prog;
  }
  function bind(unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }

  /** How long the GPU took over a frame, when the browser will say (it lags a few frames). */
  function pollTimer() {
    if (!query) return;
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    const ns = gl.getQueryParameter(query, gl.QUERY_RESULT);
    if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { gpuMs = ns / 1e6; gpuSeq++; }
    gl.deleteQuery(query); query = null;
  }

  /** f: per-frame data assembled by the game (see Game.frameData). scale: the working
      resolution as a share of the screen's, 1 = native. */
  // Generate each polytope's edge graph once. Cube edges flip one sign;
  // cross-polytope edges connect every pair of non-antipodal axes.
  const skyVertices = Array.from({length: 24}, (_, i) =>
    Array.from({length: 4}, (_, axis) => i < 16 ? ((i >> axis) & 1 ? 1 : -1)
      : ((i - 16) >> 1) === axis ? (i % 2 ? 1 : -1) : 0));
  const skyEdges = [];
  for (let i = 0; i < 24; i++) {
    for (let j = i + 1; j < (i < 16 ? 16 : 24); j++) {
      const diff = i ^ j;
      if (i < 16 ? (diff & (diff - 1)) === 0 : diff !== 1) skyEdges.push([i,j]);
    }
  }
  const projected = new Float32Array(48);
  const segments = new Float32Array(56 * 4);
  const angles = new Float64Array(12);
  function skyFigures(P, f) {
    if (!level.skyBasis) level.skyBasis = new Float32Array([...f.camF,...f.camR,...f.camU]);
    gl.uniform4fv(loc(P, 'uSkyBasis[0]'), level.skyBasis);
    for (let k = 0; k < 6; k++) {
      const a = 0.38 + k*0.59 + f.time*(0.045 + k*0.009);
      angles[2*k] = Math.cos(a);
      angles[2*k+1] = Math.sin(a);
    }
    for (let i = 0; i < skyVertices.length; i++) {
      const v = skyVertices[i].slice();
      let k = 0;
      for (let a = 0; a < 3; a++) for (let b = a+1; b < 4; b++) {
        const cos = angles[k++], sin = angles[k++], x = v[a];
        v[a] = x*cos - v[b]*sin;
        v[b] = x*sin + v[b]*cos;
      }
      // Perspective from 4D to 3D, then from 3D onto the sky chart.
      const scale = (i < 16 ? 0.17 : 0.15)/(1 - 0.20*v[3] - 0.15*v[2]);
      projected[2*i] = v[0]*scale;
      projected[2*i+1] = v[1]*scale;
    }
    for (let k = 0; k < skyEdges.length; k++) {
      const [a,b] = skyEdges[k], x = projected[2*a], y = projected[2*a+1];
      segments[4*k] = x;
      segments[4*k+1] = y;
      segments[4*k+2] = projected[2*b]-x;
      segments[4*k+3] = projected[2*b+1]-y;
    }
    gl.uniform4fv(loc(P,'uSkyEdges[0]'), segments);
  }

  function render(f, scale) {
    if (!level || level.bodies !== World.bodies) setScene();
    const outW = canvas.width, outH = canvas.height;
    const native = scale >= 0.995;
    const H = native ? outH : Math.max(120, Math.round(outH * scale));
    const Wd = native ? outW : Math.max(160, Math.round(H * outW / outH));
    ensureTargets(Wd, H);

    let timing = false;
    if (timer) { pollTimer(); if (!query) { query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); timing = true; } }

    gl.bindVertexArray(vao);

    // ---- 0: what has moved, and which groups of bodies each patch of the screen can see
    level.refresh(f);
    bind(3, texMasks);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, level.groups, 2, gl.RGBA_INTEGER, gl.UNSIGNED_INT, level.masks, 0);
    bind(0, texData);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, level.width, level.dynRows, gl.RGBA, gl.FLOAT, level.data, 0);
    const pix = 2 / (lowH * f.focal);
    const T = pass(pTiles, fbTiles, tilesW, tilesH);
    gl.uniform1i(loc(T, 'uData'), 0);
    gl.uniform1i(loc(T, 'uZero'), 0);
    gl.uniform2f(loc(T, 'uRes'), lowW, lowH);
    gl.uniform1f(loc(T, 'uPix'), pix);
    gl.uniform4fv(loc(T, 'uCamPos'), f.camPos);
    gl.uniform4fv(loc(T, 'uCamF'), f.camF);
    gl.uniform4fv(loc(T, 'uCamR'), f.camR);
    gl.uniform4fv(loc(T, 'uCamU'), f.camU);
    gl.uniform4fv(loc(T, 'uCamA'), f.camA);
    gl.uniform1f(loc(T, 'uFocal'), f.focal);
    gl.uniform4iv(loc(T, 'uCount'), level.count);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- 1: the 4D scene
    bind(1, texNoise); bind(2, texTiles);
    const use = ready(progScene) ? progScene : null;
    if (!use) {
      // the level's program is still being built: a plain sky
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, outW, outH);
      gl.clearColor(level.zenith[0] * 0.8, level.zenith[1] * 0.8, level.zenith[2] * 0.8, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
      return;
    }
    const P = pass(use.p, fbScene, lowW, lowH);
    gl.uniform1i(loc(P, 'uData'), 0);
    gl.uniform1i(loc(P, 'uNoise'), 1);
    gl.uniform1i(loc(P, 'uTiles'), 2);
    gl.uniform1i(loc(P, 'uMasks'), 3);
    gl.uniform1i(loc(P, 'uZero'), 0);
    gl.uniform2f(loc(P, 'uRes'), lowW, lowH);
    gl.uniform1f(loc(P, 'uPix'), pix);
    const dream = World.level.dream || 0;
    if (dream > 0.70) skyFigures(P,f);
    gl.uniform1f(loc(P, 'uDream'), dream);
    gl.uniform1f(loc(P, 'uTime'), f.time);
    gl.uniform4fv(loc(P, 'uCamPos'), f.camPos);
    gl.uniform4fv(loc(P, 'uCamF'), f.camF);
    gl.uniform4fv(loc(P, 'uCamR'), f.camR);
    gl.uniform4fv(loc(P, 'uCamU'), f.camU);
    gl.uniform4fv(loc(P, 'uCamA'), f.camA);
    gl.uniform1f(loc(P, 'uFocal'), f.focal);
    gl.uniform4fv(loc(P, 'uSun'), f.sun);
    gl.uniform1f(loc(P, 'uHideHead'), f.hideHead ? 1 : 0);
    gl.uniform4fv(loc(P, 'uGoal'), f.goal);
    gl.uniform4fv(loc(P, 'uGoalUp'), f.goalUp);
    gl.uniform1f(loc(P, 'uGoalOn'), f.goalOn ? 1 : 0);
    gl.uniform4iv(loc(P, 'uCount'), level.count);
    gl.uniform1i(loc(P, 'uWells'), level.wells);
    gl.uniform4fv(loc(P, 'uWorldC'), level.worldC);
    gl.uniform1f(loc(P, 'uWorldR'), level.worldR);
    gl.uniform3fv(loc(P, 'uSkyH'), level.horizon);
    gl.uniform3fv(loc(P, 'uSkyZ'), level.zenith);
    gl.uniform3fv(loc(P, 'uFogC'), level.fog);
    gl.uniform4f(loc(P, 'uSkyP'), level.fogK, level.stars, level.zone, level.deep);
    gl.uniform2f(loc(P, 'uGround'), level.below, level.floorW);
    const star = level.star(), shard = level.shard();
    gl.uniform4fv(loc(P, 'uStar'), star || [0, 0, 0, -1e9]);
    gl.uniform1f(loc(P, 'uStarR'), level.starR);
    const mass = level.zone === 2 ? 0.25 + 0.75 * level.placeLenses(f.camPos) : 0;
    gl.uniform4fv(loc(P, 'uLensPos'), level.lensPos);
    gl.uniform1fv(loc(P, 'uLensR'), level.lensR);
    gl.uniform4fv(loc(P, 'uShard'), shard || [0, 0, 0, 0]);
    gl.uniform1f(loc(P, 'uShardOn'), shard ? 1 : 0);
    gl.uniform4fv(loc(P, 'uCapA'), f.capA);
    gl.uniform4fv(loc(P, 'uCapB'), f.capB);
    gl.uniform1fv(loc(P, 'uCapR'), f.capR);
    gl.uniform4fv(loc(P, 'uPlC'), f.plC);
    // a capsule along the figure's own up that holds all of its limbs, so that rays which pass it by need not look at them
    const ends = [];
    let rad = 0, legLo = Infinity, legHi = -Infinity, legRadius = 0;
    for (let i = 0; i < f.capR.length; i++) for (const e of [f.capA, f.capB]) {
      let y = 0, d2 = 0;
      for (let k = 0; k < 4; k++) y += (e[i * 4 + k] - f.plC[k]) * f.plU[k];
      for (let k = 0; k < 4; k++) { const v = e[i * 4 + k] - f.plC[k] - y * f.plU[k]; d2 += v * v; }
      const r = f.capR[i], width = Math.sqrt(d2) + r;
      ends.push([y, d2, r]); rad = Math.max(rad, width);
      if (i >= 6 && i < 12) {
        legLo = Math.min(legLo, y-r); legHi = Math.max(legHi, y+r);
        legRadius = Math.max(legRadius, width);
      }
    }
    rad += 0.04;
    let y0 = 1e9, y1 = -1e9;                    // the two ends of its axis: as far in as still holds every limb
    for (const [y, d2, r] of ends) { const s = Math.sqrt(Math.max((rad - r) * (rad - r) - d2, 0)); y0 = Math.min(y0, y + s); y1 = Math.max(y1, y - s); }
    if (y1 < y0) y0 = y1 = 0.5 * (y0 + y1);
    gl.uniform4f(loc(P, 'uPlA'), f.plC[0] + f.plU[0] * y0, f.plC[1] + f.plU[1] * y0, f.plC[2] + f.plU[2] * y0, f.plC[3] + f.plU[3] * y0);
    gl.uniform4f(loc(P, 'uPlB'), f.plC[0] + f.plU[0] * y1, f.plC[1] + f.plU[1] * y1, f.plC[2] + f.plU[2] * y1, f.plC[3] + f.plU[3] * y1);
    gl.uniform1f(loc(P, 'uPlBR'), rad);
    // The eye is inside the full figure's hull, but usually looks entirely above
    // its legs. Bound just the visible capsules for first-person primary rays.
    const legCentre = (legLo+legHi)*0.5;
    gl.uniform4f(loc(P,'uLegC'), ...f.plC.map((v,k) => v + f.plU[k]*legCentre));
    gl.uniform1f(loc(P,'uLegR'), Math.hypot(legRadius,(legHi-legLo)*0.5)+0.04);
    gl.uniform4fv(loc(P, 'uPlF'), f.plF);
    gl.uniform4fv(loc(P, 'uPlR'), f.plR);
    gl.uniform4fv(loc(P, 'uPlU'), f.plU);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (stopAfter === 1) { if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT); return; }

    // ---- 2: bloom, down ...
    let src = texCol, sw = lowW, sh = lowH;
    bloom.forEach((b, i) => {
      const Q = pass(pDown, b.fbo, b.w, b.h);
      bind(0, src);
      gl.uniform1i(loc(Q, 'uSrc'), 0);
      gl.uniform2f(loc(Q, 'uTexel'), 1 / sw, 1 / sh);
      gl.uniform2f(loc(Q, 'uSize'), b.w, b.h);
      gl.uniform1f(loc(Q, 'uFirst'), i === 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = b.tex; sw = b.w; sh = b.h;
    });
    // ... and back up, each size blended into the one above it
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, 0.69);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    for (let i = bloom.length - 2; i >= 0; i--) {
      const b = bloom[i], s = bloom[i + 1];
      const Q = pass(pUp, b.fbo, b.w, b.h);
      bind(0, s.tex);
      gl.uniform1i(loc(Q, 'uSrc'), 0);
      gl.uniform2f(loc(Q, 'uTexel'), 1 / s.w, 1 / s.h);
      gl.uniform2f(loc(Q, 'uSize'), b.w, b.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    if (stopAfter === 2) { if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT); return; }

    // ---- 3: ink, bloom, grade
    let Q = pass(pComp, fbComp, lowW, lowH);
    bind(0, texCol); bind(1, texAux); bind(2, bloom[0].tex);
    gl.uniform1i(loc(Q, 'uCol'), 0);
    gl.uniform1i(loc(Q, 'uAux'), 1);
    gl.uniform1i(loc(Q, 'uBloom'), 2);
    gl.uniform2f(loc(Q, 'uLow'), lowW, lowH);
    gl.uniform1f(loc(Q, 'uDream'), dream);
    gl.uniform1f(loc(Q, 'uTime'), f.time);
    gl.uniform1i(loc(Q, 'uRings'), Math.max(1, Math.min(3, Math.round(lowH / 620))));
    gl.uniform1f(loc(Q, 'uMass'), mass);
    gl.uniform2f(loc(Q, 'uOut'), outW, outH);
    gl.uniform1f(loc(Q, 'uWarm'), 1 - level.stars);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (stopAfter === 3) { if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT); return; }

    // ---- 4: smooth the edges; 5: scale up
    Q = pass(pAA, native ? null : fbAA, lowW, lowH);
    bind(0, texComp);
    gl.uniform1i(loc(Q, 'uSrc'), 0);
    gl.uniform2f(loc(Q, 'uLow'), lowW, lowH);
    gl.uniform1f(loc(Q, 'uLast'), native ? 1 : 0);
    gl.uniform2f(loc(Q, 'uOut'), outW, outH);
    gl.uniform1f(loc(Q, 'uDream'), dream);
    gl.uniform1f(loc(Q, 'uTime'), f.time);
    gl.uniform1f(loc(Q, 'uMass'), mass);
    gl.uniform1f(loc(Q, 'uDim'), f.dim);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!native) {
      Q = pass(pScale, null, outW, outH);
      bind(0, texAA);
      gl.uniform1i(loc(Q, 'uSrc'), 0);
      gl.uniform2f(loc(Q, 'uLow'), lowW, lowH);
      gl.uniform2f(loc(Q, 'uOut'), outW, outH);
      gl.uniform1f(loc(Q, 'uSharp'), 0.55);
      gl.uniform1f(loc(Q, 'uDream'), dream);
      gl.uniform1f(loc(Q, 'uTime'), f.time);
      gl.uniform1f(loc(Q, 'uMass'), mass);
      gl.uniform1f(loc(Q, 'uDim'), f.dim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
  }

  /** Block until the GPU has really finished (used by the test harness to time frames). */
  function finish() { gl.finish(); const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; }

  /** (for tests) the id / depth / facing buffer of the last frame */
  function readAux() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbScene); gl.readBuffer(gl.COLOR_ATTACHMENT1);
    const px = new Uint8Array(lowW * lowH * 4); gl.readPixels(0, 0, lowW, lowH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { w: lowW, h: lowH, px };
  }

  return {
    init, setScene, render, finish, readAux,
    /** Is the level's own program built? (Until it is, the game holds the level.) */
    ready: () => !!level && ready(progScene),
    get lowRes() { return [lowW, lowH]; },
    /** GPU milliseconds of a recent frame (-1: the browser does not say), and a count that goes up with each new reading */
    get gpuMs() { return gpuMs; }, get gpuSeq() { return gpuSeq; },
    set stopAfter(n) { stopAfter = n; },
  };
})();
