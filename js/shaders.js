'use strict';
/* GLSL for the 4D renderer, and the packing of the level in World into the table it reads.

   The picture is a true 3D cross-section of the 4D scene: every pixel is a ray in R^4 with
   direction  F*focal + R*u + U*v  (the camera's hidden axis A has coefficient 0). Normals,
   lighting and shadows are all computed with 4-vectors. A ray that enters a portal carries
   on from its partner.

   Level geometry lives in a small float texture. Programs share the traversal below and
   specialize the distance functions and sky for the shapes and zone in use.
     - flat boxes (the "terrain") are met exactly, by the slab method, a group at a time: boxes
       are clustered at load and a group whose bounds the ray misses costs one test;
     - tilted and moving boxes, glomes, plates and rings are met exactly too, in their own frame;
     - every other shape is sphere-traced on its own, only between the points where the ray
       enters and leaves its bounds, and only up to the nearest thing found so far;
     - the same walk serves the eye ray, a short probe along the normal (ambient occlusion) and
       the probe toward the sun (soft shadow): three modes of one loop, so the shader stays small.
   A level that brings a shape of its own (World.addShape) gets a program with that shape's GLSL
   added. Programs are cached by their text.

   Pass 1 renders colour (+ how much it glows, in alpha) and an aux buffer (id / depth / normal).
   The rest (js/renderer.js) blooms the glow, inks the outlines, grades, smooths the edges
   and, below native resolution, scales the picture up sharply. */

const Shaders = (function () {
  const f = (x) => (+x).toFixed(5);
  const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;

  const NCAP = 13;
  // Surface ids written to the aux buffer: 0 sky, 4 player, 6 portal, 7 portal rim, then one per
  // body. They must stay below 256.
  const ID_PORTAL = 6, ID_RIM = 7, ID_BODY = 20, MAX_BODIES = 230;

  // ------------------------------------------------------------------ the data table
  // A float texture TW texels wide, read as one long row of vec4s. What changes every frame
  // comes first, so that only those rows are sent again.
  const TW = 256;
  const CAP = { obj: 96, ogrp: 32, pt: 16, mark: 32, sw: 64, bgrp: 96, box: MAX_BODIES, dune: 8, well: 8 };
  // Groups are told apart by one bit each in a 128-bit mask: bit g is group g of flat boxes, bit BO + j group j of the others.
  const BO = CAP.bgrp, NG = BO + CAP.ogrp, TILE = 8;
  const SH_R = 26, SH_K = 11;          // the probe toward the sun: how far it goes, and how soft the shadow's edge is
  const LAY = (function () {
    const L = {}; let o = 0;
    const put = (k, n) => { L[k] = o; o += n; };
    put('OD', CAP.obj * 5);        // objects now: centre, then world -> local as four columns
    put('OG', CAP.ogrp * 2);       // groups of objects: centre and half-size of their bounds now
    put('PT', CAP.pt * 7);         // portal ends: centre, normal, the map through it (four columns), (radius, other end, tint)
    put('MK', CAP.mark);           // control spheres: where the marker points
    put('SW', CAP.sw);             // plates: how far down, 0..1
    L.DYN_ROWS = Math.ceil(o / TW); o = L.DYN_ROWS * TW;
    put('BG', CAP.bgrp * 3);       // groups of flat boxes: centre, half-size, (first, end)
    put('BX', CAP.box * 2);        // flat boxes: centre, half-size
    put('BI', CAP.box);            // ... and which body each is
    put('OS', CAP.obj * 4);        // objects: (bounding radius, shape, body or -1 - portal end, 0), local half-size, P[0..3], P[4..7]
    put('OR', CAP.ogrp);           // groups of objects: (first, end)
    put('DN', CAP.dune * 4);       // dune slabs: centre, half-size, (top, amp, k, bottom), (body)
    put('MT', MAX_BODIES * 4);     // bodies: (colour A, look), (colour B, shape), P[0..3], (pattern follows world axes, control sphere, plate, material)
    put('WL', CAP.well * 2);       // bare gravity wells: centre, (radius)
    L.ROWS = Math.ceil(o / TW);
    return L;
  })();

  /** Split boxes { lo, hi } into groups of at most `leaf` that lie close together (so that a
      ray which misses a group's bounds can skip every box in it). */
  function cluster(items, leaf) {
    if (items.length <= leaf) return items.length ? [items] : [];
    const size = (lo, hi) => { const d = [0, 1, 2, 3].map((k) => hi[k] - lo[k] + 0.25); return d[0] * d[1] * d[2] + d[0] * d[1] * d[3] + d[0] * d[2] * d[3] + d[1] * d[2] * d[3]; };
    const n = items.length, least = Math.min(Math.ceil(leaf / 2), n >> 1);
    let best = null;
    for (let ax = 0; ax < 4; ax++) {
      const s = items.slice().sort((a, b) => (a.lo[ax] + a.hi[ax]) - (b.lo[ax] + b.hi[ax]));
      const L = new Array(n), R = new Array(n);
      let lo = [1e9, 1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++) { lo = lo.map((v, k) => Math.min(v, s[i].lo[k])); hi = hi.map((v, k) => Math.max(v, s[i].hi[k])); L[i] = size(lo, hi); }
      lo = [1e9, 1e9, 1e9, 1e9]; hi = [-1e9, -1e9, -1e9, -1e9];
      for (let i = n - 1; i >= 0; i--) { lo = lo.map((v, k) => Math.min(v, s[i].lo[k])); hi = hi.map((v, k) => Math.max(v, s[i].hi[k])); R[i] = size(lo, hi); }
      for (let i = least; i <= n - least; i++) { const cost = L[i - 1] * i + R[i] * (n - i); if (!best || cost < best.cost) best = { cost, s, i }; }
    }
    return cluster(best.s.slice(0, best.i), leaf).concat(cluster(best.s.slice(best.i), leaf));
  }

  /** Pack the level now loaded in World. Returns the table, the program text it needs and
      `refresh(f)`, which writes what moves (call it every frame before drawing). */
  function scene() {
    const W = World, T = W.theme, B = W.bounds, bodies = W.bodies, PT = W.portals;
    if (bodies.length < 1 || bodies.length > MAX_BODIES) throw new Error(`a level needs between 1 and ${MAX_BODIES} bodies (has ${bodies.length})`);
    const data = new Float32Array(TW * LAY.ROWS * 4);
    const put = (i, v) => { for (let k = 0; k < 4 && k < v.length; k++) data[i * 4 + k] = v[k]; };
    const cons = W.consoles;
    // a block being carried is not solid just then, but it is still there to be seen
    const drawn = bodies.filter((b) => b.solid || b.carry);

    // --- flat boxes, in groups
    const boxes = drawn.filter((b) => b.terrain && b.shape === 'box');
    const boxSpans = boxes.map((b) => ({ b, lo: b.c0.map((v, k) => v - b.P[k]), hi: b.c0.map((v, k) => v + b.P[k]) }));
    let leaf = 4, bGroups = cluster(boxSpans, leaf);
    while (bGroups.length > CAP.bgrp) bGroups = cluster(boxSpans, ++leaf);
    let nb = 0;
    bGroups.forEach((g, gi) => {
      const lo = [0, 1, 2, 3].map((k) => Math.min(...g.map((x) => x.lo[k]))), hi = [0, 1, 2, 3].map((k) => Math.max(...g.map((x) => x.hi[k])));
      put(LAY.BG + 3 * gi, lo.map((v, k) => (v + hi[k]) / 2)); put(LAY.BG + 3 * gi + 1, lo.map((v, k) => (hi[k] - v) / 2)); put(LAY.BG + 3 * gi + 2, [nb, nb + g.length]);
      for (const x of g) { put(LAY.BX + 2 * nb, x.b.c0); put(LAY.BX + 2 * nb + 1, x.b.P); put(LAY.BI + nb, [x.b.index]); nb++; }
    });

    // --- dune slabs
    const dunes = drawn.filter((b) => b.shape === 'dune');
    if (dunes.length > CAP.dune) throw new Error(`at most ${CAP.dune} dune pieces (has ${dunes.length})`);
    dunes.forEach((b, i) => {
      const P = b.P, top = P[3] + P[4] + 0.02, bot = P[6];           // P = [hx, hy, hz, top, amp, k, bottom]
      put(LAY.DN + 4 * i, [b.c0[0], b.c0[1], b.c0[2], (top + bot) / 2]); put(LAY.DN + 4 * i + 1, [P[0], P[1], P[2], (top - bot) / 2]);
      put(LAY.DN + 4 * i + 2, [P[3], P[4], P[5], P[6]]); put(LAY.DN + 4 * i + 3, [b.index]);
    });

    // --- everything turned, curved or moving, and the rims of the portals
    const custom = [];              // distance expressions the shader does not have built in
    const objs = drawn.filter((b) => !b.terrain).map((b) => {
      const mine = b.S.id < 100;      // built in: the shader has its distance (shapeDist)
      let ty = b.S.id;
      if (!mine) { const src = b.S.gl(b.P); ty = custom.indexOf(src); if (ty < 0) { ty = custom.length; custom.push(src); } ty += 100; }
      return { b, br: b.br, ty, ext: mine ? b.S.ext(b.P) : [b.br, b.br, b.br, b.br], P: mine ? b.P : [], ref: b.index };
    });
    PT.forEach((e, i) => objs.push({ rim: e, br: e.r + 0.10, ty: 9, ext: [e.r + 0.07, e.r + 0.07, e.r + 0.07, 0.07], P: [e.r, 0.07], ref: -1 - i }));
    if (objs.length > CAP.obj) throw new Error(`at most ${CAP.obj} curved, tilted or moving bodies and portal ends (has ${objs.length})`);
    if (PT.length > CAP.pt) throw new Error(`at most ${CAP.pt / 2} portal pairs (has ${PT.length / 2})`);
    if (cons.length > CAP.mark || W.plates.length > CAP.sw) throw new Error('too many control spheres or plates');
    const centre = (o) => (o.rim ? o.rim.c : o.b.c);
    // (things that move are grouped apart from things that do not, so that most groups never need looking at again)
    const extent = (o, k) => {
      if (o.rim) return o.br;
      const r = o.b.R, e = o.ext;
      return Math.min(o.br, Math.abs(r[k])*e[0] + Math.abs(r[k+4])*e[1] +
        Math.abs(r[k+8])*e[2] + Math.abs(r[k+12])*e[3]);
    };
    const span = (o) => ({ o, lo: centre(o).map((v,k) => v - extent(o,k)), hi: centre(o).map((v,k) => v + extent(o,k)) });
    const still = objs.filter((o) => o.rim || !o.b.moving).map(span), movers = objs.filter((o) => !o.rim && o.b.moving).map(span);
    let oGroups, nStill;
    for (leaf = 3; ; leaf++) { const a = cluster(still, leaf); nStill = a.length; oGroups = a.concat(cluster(movers, leaf)); if (oGroups.length <= CAP.ogrp) break; }
    const order = [];
    oGroups.forEach((g, gi) => { put(LAY.OR + gi, [order.length, order.length + g.length]); for (const x of g) order.push(x.o); });
    order.forEach((o, i) => {
      put(LAY.OS + 4 * i, [o.br, o.ty, o.ref, 0]); put(LAY.OS + 4 * i + 1, o.ext);
      put(LAY.OS + 4 * i + 2, o.P.slice(0, 4)); put(LAY.OS + 4 * i + 3, o.P.slice(4, 8));
    });

    // --- how each body is painted
    const ICE = W.C.ice;
    bodies.forEach((b, i) => {
      const icy = b.colA[0] === ICE[0] && b.colA[1] === ICE[1] && b.colA[2] === ICE[2];
      put(LAY.MT + 4 * i, [b.colA[0], b.colA[1], b.colA[2], b.look]); put(LAY.MT + 4 * i + 1, [b.colB[0], b.colB[1], b.colB[2], b.S ? b.S.id : 18]);
      put(LAY.MT + 4 * i + 2, b.shape === 'dune' ? [b.P[0], b.P[1], b.P[2], 0] : b.P.slice(0, 4));
      put(LAY.MT + 4 * i + 3, [b.terrain ? 1 : 0, cons.indexOf(b), b.sw, icy ? 1 : 0]);
    });
    const wells = W.wells.filter((w) => !w.body).slice(0, CAP.well);
    wells.forEach((w, i) => { put(LAY.WL + 2 * i, w.at); put(LAY.WL + 2 * i + 1, [Math.max(w.core, w.r0 * 0.5)]); });
    const star = bodies.find((b) => b.look === W.LOOKS.sun && b.gravity) || null;

    /* Which groups matter to which. A probe that sets out from a body in group G need only look
       at the groups near G (ambient occlusion: row 0 of `masks`) or at those that can stand between
       G and the sun (row 1). Both tests are made on the groups' bounds, the way the shader would
       make them for a single ray, so a group left out could not have been met anyway. */
    const masks = new Uint32Array(NG * 4 * 2).fill(0xFFFFFFFF);
    const gC = new Float32Array(NG * 4), gH = new Float32Array(NG * 4).fill(-1e4), moved = new Uint8Array(CAP.ogrp), sun = new Float32Array(4);
    bGroups.forEach((g, gi) => { for (let k = 0; k < 4; k++) { gC[gi * 4 + k] = data[(LAY.BG + 3 * gi) * 4 + k]; gH[gi * 4 + k] = data[(LAY.BG + 3 * gi + 1) * 4 + k]; } });
    const slots = bGroups.map((g, gi) => gi).concat(oGroups.map((g, gi) => BO + gi));
    const near = (G, H) => {
      for (let k = 0; k < 4; k++) if (Math.abs(gC[G * 4 + k] - gC[H * 4 + k]) > gH[G * 4 + k] + gH[H * 4 + k] + 1.0) return false;
      return true;
    };
    const shades = (G, H) => {
      let along = 0.02, size = 0;
      for (let k = 0; k < 4; k++) { along += (gC[H * 4 + k] - gC[G * 4 + k]) * sun[k] + Math.abs(sun[k]) * gH[G * 4 + k]; size += gH[H * 4 + k]; }
      const pad = (along + size) / SH_K;                   // H is fattened by this much (the shadow's soft edge)
      if (!(pad > 0)) return false;
      let tn = 0, tf = SH_R;
      for (let k = 0; k < 4; k++) {
        const o = gC[G * 4 + k] - gC[H * 4 + k], e = gH[G * 4 + k] + gH[H * 4 + k] + pad + 0.03, d = sun[k];
        if (Math.abs(d) < 1e-9) { if (Math.abs(o) > e) return false; continue; }
        const t0 = (-e - o) / d, t1 = (e - o) / d;
        tn = Math.max(tn, Math.min(t0, t1)); tf = Math.min(tf, Math.max(t0, t1));
        if (tn > tf) return false;
      }
      return true;
    };
    let first = true;

    const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    function refresh(fd) {
      const dynC = W.dynC, dynM = W.dynM;
      order.forEach((o, i) => {
        const at = (LAY.OD + 5 * i) * 4;
        if (o.rim) {
          const e = o.rim, Bm = e.B;           // columns n, t1, t2, t3: the rim's own w axis is the portal's normal
          data.set(e.c, at);
          for (let r = 0; r < 4; r++) { data[at + 4 + r * 4] = Bm[4 + r]; data[at + 5 + r * 4] = Bm[8 + r]; data[at + 6 + r * 4] = Bm[12 + r]; data[at + 7 + r * 4] = Bm[r]; }
        } else if (o.b.dyn >= 0) {
          const k = o.b.dyn;
          for (let j = 0; j < 4; j++) data[at + j] = dynC[k * 4 + j];
          for (let j = 0; j < 16; j++) data[at + 4 + j] = dynM[k * 16 + j];
        } else { data.set(o.b.c0, at); data.set(o.b.identity ? IDENT : o.b.M, at + 4); }
      });
      let fresh = first;
      oGroups.forEach((g, gi) => {
        if (gi < nStill && !first) return;
        const lo = [1e9, 1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9, -1e9];
        for (const x of g) {
          const c = centre(x.o);
          if (Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2]) + Math.abs(c[3]) > 4e3) continue;      // put away (a shard that has been taken)
          for (let k = 0; k < 4; k++) { const h = extent(x.o,k); lo[k] = Math.min(lo[k], c[k] - h); hi[k] = Math.max(hi[k], c[k] + h); }
        }
        const at = (LAY.OG + 2 * gi) * 4, G = (BO + gi) * 4;
        moved[gi] = 0;
        for (let k = 0; k < 4; k++) {
          const c = lo[0] > hi[0] ? 0 : (lo[k] + hi[k]) / 2, h = lo[0] > hi[0] ? -1e4 : (hi[k] - lo[k]) / 2;
          if (Math.fround(c) !== gC[G + k] || Math.fround(h) !== gH[G + k]) { moved[gi] = 1; fresh = true; }
          data[at + k] = gC[G + k] = c; data[at + 4 + k] = gH[G + k] = h;
        }
      });
      // which groups matter to which, where anything has changed
      if (fd && fd.sun && (fresh || fd.sun[0] !== sun[0] || fd.sun[1] !== sun[1] || fd.sun[2] !== sun[2] || fd.sun[3] !== sun[3])) {
        const all = first || fd.sun[0] !== sun[0] || fd.sun[1] !== sun[1] || fd.sun[2] !== sun[2] || fd.sun[3] !== sun[3];
        sun.set(fd.sun);
        for (const G of slots) for (const H of slots) {
          if (!all && !(G >= BO && moved[G - BO]) && !(H >= BO && moved[H - BO])) continue;
          const i = G * 4 + (H >> 5), bit = 1 << (H & 31);
          if (near(G, H)) masks[i] |= bit; else masks[i] &= ~bit;
          if (shades(G, H)) masks[NG * 4 + i] |= bit; else masks[NG * 4 + i] &= ~bit;
        }
        first = false;
      }
      PT.forEach((e, i) => { const at = (LAY.PT + 7 * i) * 4; data.set(e.c, at); data.set(e.n, at + 4); data.set(e.map, at + 8); data[at + 24] = e.r; data[at + 25] = e.other; data[at + 26] = e.tint; });
      for (const b of W.enemies) if (b.data) data[(LAY.SW + b.sw) * 4] = b.data.hunting ? 1 : 0;
      if (fd && fd.marks) data.set(fd.marks.subarray(0, cons.length * 4), LAY.MK * 4);
      if (fd && fd.sw) for (let i = 0; i < fd.sw.length && i < CAP.sw; i++) data[(LAY.SW + i) * 4] = fd.sw[i];
    }
    refresh(null);

    const glsl = [...new Set(bodies.map((b) => (b.S && b.S.glsl) || '').filter(Boolean))].join('\n');
    const lenses = [];
    if (T.zone === 2) {
      for (const b of bodies) if (b.gravity || b.look === W.LOOKS.planet) lenses.push({
        centre: () => b.c, radius: b.P[0], strength: b.gravity ? b.gravity.g0 : 7
      });
      for (const w of W.wells) if (!w.body) lenses.push({ centre: () => w.at, radius: w.core || 0.5*w.r0, strength: w.g0 });
    }
    const lensPos = new Float32Array(16), lensR = new Float32Array(4);
    function placeLenses(eye) {
      let proximity = 0;
      for (const l of lenses) {
        const d = V4.dist(eye,l.centre());
        l.weight = l.strength * l.radius*l.radius / Math.max(d*d,0.01);
        proximity = Math.max(proximity, Math.min(1,l.radius/Math.max(d-l.radius,0.1)));
      }
      lenses.sort((a,b) => b.weight-a.weight);
      for (let i=0; i<Math.min(4,lenses.length); i++) {
        lensPos.set(lenses[i].centre(),i*4); lensR[i] = lenses[i].radius;
      }
      return proximity;
    }
    const shards = bodies.filter((b) => b.shard);
    return {
      data, width: TW, rows: LAY.ROWS, dynRows: LAY.DYN_ROWS, refresh, bodies, masks, groups: NG,
      lensPos, lensR, placeLenses,
      src: () => fragment({ glsl, custom, types: new Set(objs.map(o => o.ty)),
        dream: W.level.dream || 0, portals: PT.length, dunes: dunes.length, zone: T.zone, deep: T.deep, lensCount: Math.min(4,lenses.length),
        trees: bodies.some(b => b.shape === 'tree'), signs: W.signs.length, enemies: W.enemies.length, exhibits: bodies.some(b => b.look === W.LOOKS.dice || b.look === W.LOOKS.argument) }),
      // per-level numbers the shader takes as uniforms
      count: [bGroups.length, oGroups.length, PT.length, dunes.length], wells: wells.length,
      worldC: B.centre, worldR: B.radius,
      horizon: T.horizon, zenith: T.zenith, fog: T.fog, fogK: T.fogDensity, stars: T.stars, zone: T.zone, deep: T.deep ? 1 : 0,
      below: B.lo[3] - T.below * (T.zone === 1 ? 0.45 : 1), floorW: B.lo[3],
      star: () => (star ? [star.c[0], star.c[1], star.c[2], star.c[3]] : null), starR: star ? star.P[0] : 0,
      shard: () => { const s = shards.find((b) => !b.shard.got); return s ? s.c : null; },
    };
  }

  const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  // ------------------------------------------------------------------ the scene program
  // Emit just the distance functions reachable from this level's object table.
  const coreDistances = [
    'length(q)-a.x', 'sdTess(q,a)', 'sd16(q,a.x)', 'sd24(q,a.x)', 'sd5(q,a.x)',
    'sdDuo(q,a.x,a.y)', 'sdSphn(q,a.x,a.y)', 'sdCubn(q,a.x,a.y)', 'sdTiger(q,a.x,a.y,a.z)',
    'sdTsph(q,a.x,a.y)', 'sdStor(q,a.x,a.y)', 'sdDitor(q,a.x,a.y,a.z)', 'sdCone(q,a.x,a.y)',
    'sdTess(q,a)', 'sdArc(q,a.x,a.y,a.z,a.w,b.x,b.y)', 'sdMobius(q,a.x,a.y,a.z,a.w,b.x)',
    'sdKlein(q,a.x,a.y,a.z,a.w)', 'sdRing(q,a.x,a.y,a.z,a.w)', null, 'sdTess(q,a-b.x)-b.x',
    'sdKey(q,a.x)', 'sdBranch(q,a,b.x,b.y)'
  ];
  function fragment(opt) {
    const D = World.DUNE;
    return `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;

uniform sampler2D uData;       // the level (see LAY in shaders.js)
uniform sampler2D uNoise;      // 256 x 256 noise; green is red shifted by (37, 17)
uniform highp usampler2D uTiles;   // for each ${TILE} x ${TILE} patch of the screen, the groups of bodies that reach into it (from the tiles pass)
uniform highp usampler2D uMasks;   // for each group, the groups near it, and the groups between it and the sun
uniform vec2 uRes;
uniform float uTime, uDream;
#if ${opt.dream ? 0 : 1}
#define uDream 0.0
#endif
uniform vec4 uSkyBasis[3], uSkyEdges[56];
uniform float uPix;            // the angle one pixel covers
uniform int uZero;             // always 0. Loops that start from it are not unrolled, which keeps the program small
uniform vec4 uCamPos, uCamF, uCamR, uCamU, uCamA;
uniform float uFocal;
uniform vec4 uSun;
uniform float uHideHead;
uniform vec4 uGoal, uGoalUp;   // foot of the goal beacon and the direction it stands up in
uniform float uGoalOn;
uniform ivec4 uCount;          // groups of flat boxes, groups of other bodies, portal ends, dune slabs
uniform int uWells;
uniform vec4 uWorldC;          // ball that contains the whole level
uniform float uWorldR;
uniform vec3 uSkyH, uSkyZ, uFogC;
uniform vec4 uSkyP;            // fog density, stars 0..1, zone, 1 where there is no "down"
uniform vec2 uGround;          // w of the land or cloud deck below, and of the lowest thing in the level
uniform vec4 uStar;            // the level's own star (w < -1e8: none) ...
uniform float uStarR;
uniform vec4 uLensPos[4];
uniform float uLensR[4];
uniform vec4 uShard;           // ... and its shard (uShardOn 0: none or taken)
uniform float uShardOn;

#define NCAP ${NCAP}
uniform vec4 uCapA[NCAP];
uniform vec4 uCapB[NCAP];
uniform float uCapR[NCAP];
uniform vec4 uLegC;
uniform float uLegR;
uniform vec4 uPlC, uPlF, uPlR, uPlU;
uniform vec4 uPlA, uPlB;       // a capsule that holds the whole figure: its two ends ...
uniform float uPlBR;           // ... and its radius


const int OD = ${LAY.OD}, OG = ${LAY.OG}, PT = ${LAY.PT}, MK = ${LAY.MK}, SW = ${LAY.SW}, BG = ${LAY.BG}, BX = ${LAY.BX}, BI = ${LAY.BI}, OS = ${LAY.OS}, OR = ${LAY.OR}, DN = ${LAY.DN}, MT = ${LAY.MT}, WL = ${LAY.WL};
const vec4 NPROJ = vec4(0.37, 0.52, 0.61, 0.47);
const vec4 ONE = vec4(1.0);
const vec4 AO_T = vec4(0.05, 0.13, 0.27, 0.48);     // the occlusion probe: how far out along the normal it feels,
const vec4 AO_W = vec4(0.15, 0.25, 0.30, 0.30);     // and how much each of those four points counts
const float SH_R = ${f(SH_R)}, SH_K = ${f(SH_K)};       // the shadow probe (see shaders.js)
const vec3 INK = vec3(0.17, 0.13, 0.21);
const float TIE = 3e-5;                     // surfaces this close (as a share of the distance) count as one: the first found keeps the pixel

vec4 dat(int i){ return texelFetch(uData, ivec2(i & ${TW - 1}, i >> ${Math.log2(TW)}), 0); }
float max4(vec4 v){ return max(max(v.x, v.y), max(v.z, v.w)); }
float min4(vec4 v){ return min(min(v.x, v.y), min(v.z, v.w)); }

// ---------------------------------------------------------------- hash and noise
float hash4(vec4 p){
  p = fract(p * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.x + p.y) * (p.z + p.w));
}
float n3(vec3 x){
  vec3 i = floor(x), u = fract(x);
  u = u * u * (3.0 - 2.0 * u);
  vec2 rg = textureLod(uNoise, (i.xy + vec2(37.0, 17.0) * i.z + u.xy + 0.5) / 256.0, 0.0).yx;
  return mix(rg.x, rg.y, u.z);
}
float n4(vec4 x){
  float i = floor(x.w), u = fract(x.w);
  u = u * u * (3.0 - 2.0 * u);
  return mix(n3(x.xyz + vec3(23.0, 71.0, 5.0) * i), n3(x.xyz + vec3(23.0, 71.0, 5.0) * (i + 1.0)), u);
}
float fbm3(vec3 x){ return 0.54 * n3(x) + 0.29 * n3(x * 2.03 + 1.7) + 0.17 * n3(x * 4.11 + 3.1); }

// ---------------------------------------------------------------- dunes
float ridge(float t){
  float u = t + ${f(D.skew)} * cos(t);
  float s = sin(0.5 * u);
  return 1.0 - 2.0 * sqrt(s * s + ${f(D.round)});
}
float duneU(vec3 q){   // roughly -1 .. 1
  float a = dot(q, ${v3(D.d1)}) * ${f(D.k1)} + ${f(D.wa1)} * sin(dot(q, ${v3(D.w1)}) * ${f(D.wk1)} + ${f(D.wp1)});
  float b = dot(q, ${v3(D.d2)}) * ${f(D.k2)} + ${f(D.wa2)} * sin(dot(q, ${v3(D.w2)}) * ${f(D.wk2)} + ${f(D.wp2)});
  float c = dot(q, ${v3(D.d3)}) * ${f(D.k3)} + ${f(D.p3)};
  return (${f(D.a1)} * ridge(a) + ${f(D.a2)} * ridge(b) + ${f(D.a3)} * sin(c) + ${f(D.bias)}) / ${f(D.norm)};
}

// ---------------------------------------------------------------- 4D SDFs
float box2(vec2 q){ return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float box3(vec3 q){ return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdTess(vec4 p, vec4 b){
  vec4 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(max(q.x, q.y), max(q.z, q.w)), 0.0);
}
float sd16(vec4 p, float s){ p = abs(p); return (p.x + p.y + p.z + p.w - s) * 0.5; }
// the two-storey floor z2^2 = z1 (see shapes.js)
float sdBranch1(vec2 zw, float r, float x, vec4 P, float L, float xl){
  float dz = abs(zw.x), dw = zw.y;
  float d = box2(vec2(dz - P.z, abs(dw) - P.w));
  if (L > 0.0) {
    float up = abs(dw - (P.w + L * 0.5)) - L * 0.5;
    float side = box2(vec2(abs(dz - (P.z - 0.075)) - 0.075, up));
    float rim = max(box2(vec2(min(abs(r - (P.x + 0.075)), abs(r - (P.y - 0.075))) - 0.075, up)), dz - P.z);
    d = min(d, max(min(side, rim), x - xl));
  }
  return d;
}
float sdBranch(vec4 q, vec4 P, float L, float xl){
  float r = length(q.xy), h = atan(q.y, q.x) * 0.5, s = sqrt(r);
  vec2 c = s * vec2(cos(h), sin(h));
  float d = min(sdBranch1(q.zw - c, r, q.x, P, L, xl), sdBranch1(q.zw + c, r, q.x, P, L, xl));
  return max(d, max(P.x - r, r - P.y)) * 0.85;
}
float sd24(vec4 p, float s){
  p = abs(p);
  return max(max(max(p.x, p.y), max(p.z, p.w)), (p.x + p.y + p.z + p.w) * 0.5) - s;
}
float sd5(vec4 p, float s){
  const float k = 0.559017;
  float d = dot(p, vec4(-k, -k, -k, 0.25));
  d = max(d, dot(p, vec4(-k, k, k, 0.25)));
  d = max(d, dot(p, vec4(k, -k, k, 0.25)));
  d = max(d, dot(p, vec4(k, k, -k, 0.25)));
  return max(d, -p.w) - s;
}
float sdDuo(vec4 p, float r1, float r2){ return box2(vec2(length(p.xy) - r1, length(p.zw) - r2)); }
float sdSphn(vec4 p, float r, float h){ return box2(vec2(length(p.xyz) - r, abs(p.w) - h)); }
float sdCubn(vec4 p, float r, float h){ return box3(vec3(length(p.xy) - r, abs(p.z) - h, abs(p.w) - h)); }
float sdTiger(vec4 p, float R1, float R2, float r){ return length(vec2(length(p.xy) - R1, length(p.zw) - R2)) - r; }
float sdTsph(vec4 p, float R, float r){ return length(vec2(length(p.xyz) - R, p.w)) - r; }
float sdStor(vec4 p, float R, float r){ return length(vec3(length(p.xy) - R, p.z, p.w)) - r; }
float sdDitor(vec4 p, float R1, float R2, float r){
  return length(vec2(length(vec2(length(p.xy) - R1, p.z)) - R2, p.w)) - r;
}
float sdCone(vec4 p, float r, float h){
  vec2 q = vec2(r, -h);
  vec2 w = vec2(length(p.xyz), p.w - h);
  vec2 a = w - q * clamp(dot(w, q) / dot(q, q), 0.0, 1.0);
  vec2 b = w - q * vec2(clamp(w.x / q.x, 0.0, 1.0), 1.0);
  float d = min(dot(a, a), dot(b, b));
  float s = max(-(w.x * q.y - w.y * q.x), -(w.y - q.y));
  return sqrt(d) * sign(s);
}
// a bent slab: an annular sector in the local x-w plane, extruded along y and z
float sdArc(vec4 q, float R, float f0, float f1, float hy, float hz, float ht){
  float fc = 0.5 * (f0 + f1), be = 0.5 * (f1 - f0), cs = cos(fc), sn = sin(fc);
  vec2 uv = vec2(cs * q.x + sn * q.w, abs(-sn * q.x + cs * q.w));
  float d2;
  if (atan(uv.y, uv.x) <= be) d2 = abs(length(uv) - R) - ht;
  else { vec2 e = vec2(cos(be), sin(be)); d2 = length(uv - e * clamp(dot(uv, e), R - ht, R + ht)); }
  return box3(vec3(d2, abs(q.y) - hy, abs(q.z) - hz));
}
// a Mobius band on a stadium loop in the local x-w plane; it half-twists along the top straight (see shapes.js)
float sdMobius(vec4 q, float Rb, float L, float wide, float hz, float ht){
  float x = q.x, w = q.w, rr, u;
  if (x > L) { rr = length(vec2(x - L, w)) - Rb; u = 2.0 * L + Rb * (atan(w, x - L) + 1.57079633); }
  else if (x < -L) { rr = length(vec2(x + L, w)) - Rb; u = 4.0 * L + 3.14159265 * Rb + Rb * atan(-(x + L), w); }
  else if (w < 0.0) { rr = -w - Rb; u = x + L; }
  else { rr = w - Rb; u = 2.0 * L + 3.14159265 * Rb + (L - x); }
  float k = clamp((u - (2.0 * L + 3.14159265 * Rb)) / (2.0 * L), 0.0, 1.0), a2 = 3.14159265 * k * k * (3.0 - 2.0 * k);
  float c = cos(a2), s = sin(a2);
  return box3(vec3(abs(rr * c + q.y * s) - ht, abs(-rr * s + q.y * c) - wide, abs(q.z) - hz)) * 0.7;
}
// a Klein bottle widened into ground: a 3D sheet with one side (see shapes.js)
float sdKlein(vec4 q, float R, float r, float hw, float ht){
  float u = atan(q.y, q.x), rr = length(q.xy) - R;
  float c = cos(0.5 * u), s = sin(0.5 * u);
  return box2(vec2(abs(length(vec2(rr, q.z * c + q.w * s)) - r) - hw, abs(-q.z * s + q.w * c) - ht)) * 0.8;
}
float sdRing(vec4 q, float R, float hw, float hd, float ht){
  return box3(vec3(abs(length(q.xy) - R) - hw, abs(q.z) - hd, abs(q.w) - ht));
}
float sdSeg(vec4 p, vec4 a, vec4 b, out float h){
  vec4 pa = p - a, ba = b - a;
  h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float smin(float a, float b, float k){
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
// a 4D box whose top face carries dunes
float sdDuneSlab(vec4 p, vec3 c, vec3 h, float top, float amp, float k, float bottom){
  float box = box3(abs(p.xyz - c) - h);
  float hgt = top + amp * duneU(p.xyz);
  return max(max(box, (p.w - hgt) * k), bottom - p.w);
}

// ---------------------------------------------------------------- shapes the level brought with it
${opt.glsl}

#if ${opt.trees ? 1 : 0}
vec2 treeParts(vec4 q, vec4 P) {
  q /= P.x;
  float h = q.w;
  float trunk = max(length(q.xyz) - (0.26-0.055*clamp(h+2.5,0.,2.5)),max(-2.5-h,h));
  // Both branch families and the crown start above this plane.
  if (h < -0.15 && trunk < -h-0.15) return P.x*vec2(trunk,100.);
  // Sway starts above the first fork. The solid trunk never moves.
  q.x += 0.041*sin(uTime*0.8+P.y*8.)*clamp(h,0.,1.7);
  vec3 a = abs(q.xyz);
  if (a.x<a.y) a.xy=a.yx;
  if (a.x<a.z) a.xz=a.zx;
  if (a.y<a.z) a.yz=a.zy;
  vec4 v = vec4(a,h), stem = vec4(0.95+0.22*P.y,0.,0.,1.);
  float t = clamp(dot(v,stem)/dot(stem,stem),0.,1.);
  float wood = length(v-t*stem)-(0.14-0.05*t);
  v -= stem;
  vec4 fork = vec4(0.48,0.55,0.,0.7);
  float twig = length(v-fork*clamp(dot(v,fork)/dot(fork,fork),0.,1.))-0.09;
  float leaf = length(v-fork)-0.68;
  if (leaf - 0.078 < min(trunk,min(wood,twig)))
    leaf += 0.078*sin(5.*a.x+P.y)*cos(5.*a.y)*sin(4.*h+a.z);
  return P.x*vec2(min(trunk,min(wood,twig)),leaf);
}
#endif
// Distance to a shape in its own coordinates q. a = P[0..3], b = P[4..7] (see shapes.js).
float sdKey(vec4 q,float h) {
  return min(sdTess(q-vec4(0.,-0.45*h,0.,0.),vec4(1.3*h,0.45*h,0.8*h,h)),
             sdTess(q-vec4(0.85*h,0.45*h,0.,0.),vec4(0.45*h,0.45*h,0.8*h,h)));
}
float sdShape(int ty, vec4 q, vec4 a, vec4 b){
${coreDistances.map((expr, ty) => expr && (!opt.types || opt.types.has(ty)) ? `  if (ty == ${ty}) return ${expr};` : '').join('\n')}
#if ${opt.trees ? 1 : 0}
  if (ty == 22) { vec2 d = treeParts(q,a); return min(d.x,d.y)*0.78; }
#endif
${opt.custom.map((src, k) => `  if (ty == ${100 + k}) return ${src};`).join('\n')}
  return 1e9;
}

// ---------------------------------------------------------------- player
float sdPlayer(vec4 p, bool noHead){
  float d = 1e9;
  float h;
  for (int i = uZero; i < NCAP; i++) {
    if (noHead && (i < 6 || i == 12)) continue;      // your own eyes see only your legs
    d = smin(d, sdSeg(p, uCapA[i], uCapB[i], h) - uCapR[i], 0.045);
  }
  return d;
}


vec2 ballHit(vec4 oc, vec4 rd, float R){
  float b = dot(oc, rd);
  float h = b * b - (dot(oc, oc) - R * R);
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

// ---------------------------------------------------------------- sky
// The colour of the air in a direction: what distance fades to, and what shiny things mirror.
vec3 sunColor(){ return mix(vec3(1.0, 0.86, 0.60), vec3(1.0, 0.95, 0.88), uSkyP.y); }
vec3 airColor(vec4 rd){
  float e = uSkyP.w > 0.5 ? 0.6 : rd.w;
  vec3 c = mix(uSkyH, uSkyZ, smoothstep(-0.05, 0.8, e));
  float s = max(dot(rd, uSun), 0.0);
  float s2 = s * s, s8 = s2 * s2 * s2 * s2;
  return c + sunColor() * (0.30 * s8 + 0.45 * s8 * s8 * s8 * s8) * (1.0 - 0.6 * uSkyP.y);
}

// Triangular spectral ramps keep the three printing inks strongly separated.
vec3 spectrum(float phase){
  if (uDream > 0.29) {
    const vec3 dyes[5] = vec3[5](vec3(0.32,0.18,0.46),vec3(0.72,0.24,0.53),
      vec3(0.91,0.46,0.36),vec3(0.92,0.73,0.36),vec3(0.20,0.65,0.62));
    float band = fract(phase)*5.0;
    int i = int(band);
    return mix(dyes[i],dyes[(i+1)%5],smoothstep(0.0,1.0,fract(band)));
  }
  return clamp(abs(fract(phase + vec3(0.0,0.667,0.333))*6.0-3.0)-1.0,0.0,1.0);
}
vec3 sky(vec4 rd, vec4 ro, out float glow){
  // Map the observed ray back to the star field. Near the Einstein radius the
  // source angle changes sign, giving two images on opposite sides of the limb.
  for (int i=0; i<${opt.lensCount || 0}; i++) {
    vec4 centre = uLensPos[i]-ro;
    float along = dot(centre,rd), radius = uLensR[i];
    if (along <= 0.) continue;
    vec4 impact = centre - rd*along;
    float b2 = dot(impact,impact);
    rd = normalize(rd + impact * (1.10*radius*radius / (max(along,radius)*max(b2,.25*radius*radius))));
  }
  float stars = uSkyP.y;
  int zone = ${opt.zone ?? "int(uSkyP.z + 0.5)"};
  bool deep = ${opt.deep === undefined ? "uSkyP.w > 0.5" : !!opt.deep};
  float e = deep ? 1.0 : rd.w;
  float s = dot(rd, uSun);
  vec3 sunC = sunColor();
  glow = 0.0;
  // the vault: horizon to zenith, a little paler all round the sun
  vec3 c = deep ? uSkyZ * 1.6 + vec3(0.012, 0.010, 0.030) : mix(uSkyH, uSkyZ, pow(smoothstep(-0.03, 0.9, e), 0.7));

  if (stars > 0.01) {
    // nebula: two drifts of colour and a lane of dust, folded through all four directions
    vec4 q = rd * 1.7 + vec4(3.1, 1.7, 5.3, 2.9);
    q += (n4(q * 1.3 + 7.0) - 0.5) * 0.9;
    float a = 0.55 * n4(q) + 0.28 * n4(q * 2.1 + 3.0) + 0.17 * n4(q * 4.3 + 9.0);
    float b = n4(q * 0.8 + 11.0);
    float cloud = smoothstep(0.42, 0.80, a);
    vec3 neb = mix(vec3(0.34, 0.12, 0.52), vec3(0.72, 0.20, 0.50), smoothstep(0.35, 0.70, b)) * cloud;
    neb += vec3(0.06, 0.34, 0.44) * smoothstep(0.50, 0.85, 1.0 - a) * smoothstep(0.40, 0.75, 1.0 - b);
    neb += vec3(1.0, 0.72, 0.60) * smoothstep(0.74, 0.95, a) * 0.5;
    float dust = smoothstep(0.55, 0.30, abs(n4(q * 1.9 + 21.0) - 0.5) * 2.0 + 0.25 * b);
    c += neb * stars * 0.55 * (1.0 - 0.55 * dust);
    // stars in three sizes; the few big ones have a cross of light and bloom. (The cells are
    // centred on whole numbers: the slice often lies on a lattice plane, and would miss them all.)
    float dim = 1.0 - 0.6 * dust * cloud;
    vec4 g1 = rd * 150.0 + 0.5; float h1 = hash4(floor(g1));
    float st = step(0.90, h1) * smoothstep(0.42, 0.08, length(fract(g1) - 0.5)) * (0.25 + 0.75 * fract(h1 * 61.0));
    vec3 sc = mix(vec3(1.0, 0.90, 0.74), vec3(0.72, 0.84, 1.0), fract(h1 * 37.0)) * st * 0.55;
    vec4 g2 = rd * 70.0 + 0.5; float h2 = hash4(floor(g2) + 17.0);
    float tw = 0.75 + 0.25 * sin(uTime * (1.5 + 3.0 * fract(h2 * 9.0)) + h2 * 50.0);
    sc += mix(vec3(1.0, 0.95, 0.84), vec3(0.78, 0.88, 1.0), fract(h2 * 37.0)) * step(0.93, h2) * smoothstep(0.40, 0.10, length(fract(g2) - 0.5)) * tw;
    vec4 g3 = rd * 26.0 + 0.5; float h3 = hash4(floor(g3) + 41.0);
    if (h3 > 0.955) {
      vec4 dl = fract(g3) - 0.5;
      float r3 = length(dl), tw3 = 0.8 + 0.2 * sin(uTime * 2.3 + h3 * 80.0);
      vec2 ax = abs(vec2(dot(dl, uCamR), dot(dl, uCamU)));
      float flare = exp(-ax.x * 9.0 - ax.y * 90.0) + exp(-ax.y * 9.0 - ax.x * 90.0);
      float big = smoothstep(0.13, 0.04, r3) + 0.45 * flare * smoothstep(0.5, 0.2, r3) + 0.25 * exp(-r3 * r3 * 60.0);
      vec3 bc = mix(vec3(1.0, 0.86, 0.66), vec3(0.72, 0.86, 1.0), step(0.5, fract(h3 * 37.0)));
      sc += bc * big * tw3 * 1.2;
      glow = max(glow, clamp(big, 0.0, 1.0) * 0.8 * stars);
    }
    if (uDream > 0.0) sc *= 1.0 + uDream * 0.32 * cos(vec3(0.0, 2.1, 4.2) + h1 * 9.0 + uTime * 0.2);
    c += sc * stars * dim * 1.25;
  }

  // the sun: a soft bright air round it, then two flat rings and the disc, the way it is drawn
  float sp = max(s, 0.0), s2 = sp * sp, s8 = s2 * s2 * s2 * s2, s64 = s8 * s8 * s8 * s8 * s8 * s8 * s8 * s8;
  float haze = zone == 1 ? 0.55 : (zone == 0 ? 0.36 : 0.10);
  c += sunC * (haze * s8 + 0.5 * s64) * (1.0 - 0.5 * stars);
  c = mix(c, sunC * vec3(1.0, 1.0, 1.06), 0.20 * smoothstep(0.9550, 0.9585, s));
  c = mix(c, vec3(1.0, 0.95, 0.76), 0.42 * smoothstep(0.9780, 0.9805, s));
  float disc = smoothstep(0.9920, 0.9936, s);
  c = mix(c, vec3(1.0, 0.99, 0.92), disc);
  glow = max(glow, max(disc, 0.35 * smoothstep(0.9780, 0.9805, s)));

  if (e > 0.0 && stars < 0.6) {
    // slabs of cloud floating above the level, seen in cross-section: far small ones low down,
    // big slow ones overhead, each lit on the side that faces the sun
    float cover = 1.0 - stars / 0.6;
    vec3 sun3 = normalize(uSun.xyz + 1e-4);
    vec3 q = rd.xyz / (e + 0.16);
    vec3 q1 = q * 0.42 + uTime * vec3(0.010, 0.003, 0.006);
    float n = fbm3(q1), nl = 0.54 * n3(q1 + sun3 * 0.22) + 0.29 * n3((q1 + sun3 * 0.22) * 2.03 + 1.7) + 0.17 * 0.5;
    float base = zone == 1 ? 0.60 : 0.555;
    float cl = smoothstep(base, base + 0.035, n) * smoothstep(0.03, 0.16, e) * cover;
    float lit = smoothstep(-0.03, 0.05, n - nl);
    vec3 cc = mix(mix(uSkyH, vec3(0.80, 0.82, 0.95), 0.55), vec3(1.0, 0.985, 0.95), lit);
    cc = mix(cc, vec3(1.0), smoothstep(base + 0.09, base + 0.13, n) * 0.6);
    // The sun-facing edge catches a warm wash before the cloud becomes opaque.
    cc += vec3(0.17, 0.10, 0.045) * lit * (1.0 - smoothstep(base, base + 0.09, n));
    c = mix(c, cc, cl * 0.92);
    // high thin cloud, combed out along one direction
    vec3 q2 = vec3(dot(q, vec3(0.80, 0.36, 0.48)) * 0.16, dot(q, vec3(-0.42, 0.55, 0.72)) * 1.05, dot(q, vec3(0.43, 0.75, -0.50)) * 0.5) + uTime * vec3(0.004, 0.0, 0.002) + 11.0;
    float ci = smoothstep(0.50, 0.78, 0.6 * n3(q2) + 0.4 * n3(q2 * vec3(2.0, 2.3, 2.1) + 5.0)) * smoothstep(0.10, 0.40, e) * cover;
    c = mix(c, vec3(1.0, 0.99, 0.97), ci * (zone == 1 ? 0.55 : 0.30) * (1.0 - cl));
  }

  // above the sea of cloud the air thickens into a bright band at the horizon, the same colour
  // the far cloud fades into, so that the two meet without a seam
  // (only as much as the slice holds "down": seen from a slice across w there is no horizon)
  if (zone == 1 && !deep && e > 0.0) c = mix(c, mix(uSkyH, vec3(1.0), 0.35) + sunC * 0.25 * s8, exp(-e * 16.0) * (1.0 - uCamA.w * uCamA.w));

  if (e < 0.06 && !deep) {
    if (zone == 0) {
      // far hills in two ranges, hazier the farther, then the meadow itself
      vec3 hd = normalize(rd.xyz + 1e-5);
      vec3 hazeC = mix(uSkyH, sunC, 0.25 * s8);
      float h1 = 0.012 + 0.050 * n3(hd * 3.1 + 2.0) + 0.012 * n3(hd * 13.0);
      float h2 = -0.004 + 0.034 * n3(hd * 5.3 + 9.0) + 0.010 * n3(hd * 21.0);
      if (e < h1) c = mix(mix(vec3(0.50, 0.66, 0.62), hazeC, 0.62), c, smoothstep(h1 - 0.004, h1, e));
      if (e < h2) c = mix(mix(vec3(0.44, 0.66, 0.42), hazeC, 0.36), c, smoothstep(h2 - 0.004, h2, e));
      if (e < 0.0) {
        float t = (ro.w - uGround.x) / max(-e, 0.02);
        vec3 g = ro.xyz + rd.xyz * t;
        float lod = clamp(t * 0.012, 0.0, 1.0);
        float fld = hash4(vec4(floor(g / 7.0), 3.0));
        vec3 gr = mix(vec3(0.40, 0.69, 0.33), vec3(0.58, 0.79, 0.36), fld);
        gr = mix(gr, vec3(0.86, 0.80, 0.42), step(0.86, fld) * 0.55);                       // a field of something yellow now and then
        // (the axis the slice does not run along says nothing about where you are in a field)
        vec3 across = 1.0 - abs(uCamA.xyz);
        vec3 edge = abs(fract(g / 7.0) - 0.5) * across;
        gr *= 1.0 - 0.12 * smoothstep(0.455, 0.49, max(edge.x, max(edge.y, edge.z))) * (1.0 - lod);   // hedges between the fields
        gr *= 0.95 + 0.10 * n3(g * 0.21);
        vec3 cell = floor(g * 0.9);
        float fl = hash4(vec4(cell, 9.0));
        if (fl > 0.86 && length((fract(g * 0.9) - 0.5) * across) < 0.24) gr = mix(gr, fl > 0.96 ? vec3(0.98, 0.95, 0.90) : (fl > 0.91 ? vec3(0.98, 0.62, 0.74) : vec3(0.99, 0.84, 0.30)), 1.0 - smoothstep(15.0, 45.0, t));
        gr *= 0.88 + 0.12 * smoothstep(0.38, 0.58, fbm3(g * 0.012 + uTime * vec3(0.004, 0.0012, 0.0024)));   // the clouds' shadows drift over it
        c = mix(gr, mix(vec3(0.44, 0.66, 0.42), hazeC, 0.36), smoothstep(30.0, 170.0, t));
      }
    } else if (zone == 1) {
      if (e < 0.0) {
        // a sea of cloud: billows lit from the sun's side, the land blue in the gaps, bright haze at the rim
        float t = (ro.w - uGround.x) / max(-e, 0.02);
        vec3 g = ro.xyz + rd.xyz * t + uTime * vec3(0.25, 0.08, 0.15);
        vec3 sun3 = normalize(uSun.xyz + 1e-4);
        vec3 q = g * 0.055;
        float near = 1.0 - smoothstep(50.0, 220.0, t);
        float n = fbm3(q) + 0.09 * (n3(q * 4.3 + 9.0) - 0.5) * near;           // (and small billows on the near ones)
        float nl = 0.54 * n3(q + sun3 * 0.30) + 0.29 * n3((q + sun3 * 0.30) * 2.03 + 1.7) + 0.17 * 0.5;
        float lit = smoothstep(-0.06, 0.08, n - nl);
        vec3 land = mix(vec3(0.34, 0.54, 0.48), vec3(0.28, 0.44, 0.68), 0.5 + 0.5 * sin(g.x * 0.013 + sin(g.z * 0.017)));
        land = mix(land, uSkyH, 0.40);
        float body = smoothstep(0.42, 0.68, n);                                   // the thick middle of a cloud is the brightest
        vec3 puff = mix(mix(vec3(0.66, 0.72, 0.92), uSkyZ, 0.18), vec3(1.0, 0.99, 0.96), lit * (0.55 + 0.45 * body));
        puff = mix(puff, vec3(1.0, 0.97, 0.90), smoothstep(0.60, 0.74, n) * lit * 0.8);
        vec3 deck = mix(land * (1.0 - 0.18 * smoothstep(0.30, 0.41, n)), puff, smoothstep(0.405, 0.455, n));   // the clouds' shadows on the land
        c = mix(deck, mix(uSkyH, vec3(1.0), 0.35) + sunC * 0.25 * s8, smoothstep(50.0, 420.0, t));
      }
    } else if (e < 0.0) {
      // the planet you climbed away from, seen from orbit: a lit limb, oceans, land and weather
      float dip = -0.20;
      c += vec3(0.20, 0.55, 0.85) * exp(e * 9.0) * 0.55 * step(dip, e);
      if (e < dip) {
        vec3 g = rd.xyz / max(-e, 0.05) * 2.2 + uTime * vec3(0.004, 0.0, 0.002);
        float n = fbm3(g * 0.9 + 4.0), cl = fbm3(g * 1.7 + vec3(uTime * 0.01, 3.0, 7.0));
        vec3 pl = mix(vec3(0.07, 0.24, 0.60), vec3(0.10, 0.36, 0.66), smoothstep(0.30, 0.50, n));
        pl = mix(pl, mix(vec3(0.26, 0.56, 0.32), vec3(0.62, 0.58, 0.36), smoothstep(0.62, 0.78, n)), smoothstep(0.52, 0.56, n));
        pl = mix(pl, vec3(0.96, 0.97, 1.0), smoothstep(0.52, 0.66, cl) * 0.92);
        float day = smoothstep(-0.9, 0.9, dot(normalize(g), normalize(uSun.xyz + 1e-4)) + 0.35);
        pl *= 0.30 + 0.70 * day;
        float limb = smoothstep(dip, dip - 0.25, e);
        pl = mix(vec3(0.42, 0.78, 1.0), pl, 0.25 + 0.75 * limb);
        c = mix(vec3(0.55, 0.86, 1.0), pl, smoothstep(dip, dip - 0.012, e));
        glow = max(glow, 0.5 * (1.0 - smoothstep(dip, dip - 0.012, e)));
      }
    }
  }
  if (uDream > 0.0) {
    // A polar sky painting. Folding the azimuth makes seven reflected petals
    // whose inner ripples expand and contract independently of the horizon.
    vec2 plane = vec2(dot(rd,uCamR), dot(rd,uCamU));
    float radius = length(plane);
    float angle = atan(plane.y,plane.x + 0.00001);
    float time = uTime * 0.18;
    float fold = cos(7.0*angle + time + 2.2*sin(5.0*radius-time));
    float ripple = radius*(12.0+1.7*sin(time)) + 2.6*fold;
    float vein = sin(ripple + 1.5*sin(2.0*ripple-time));
    float phase = uTime/18.0 + 0.32*fold + 0.22*vein + radius;
    vec3 pigment = spectrum(phase);
    float paper = dot(c,vec3(0.30,0.55,0.15));
    vec3 printColor = mix(vec3(0.60)+0.40*pigment,0.035+pigment,
                          smoothstep(0.25,0.88,uDream))*(0.55+0.60*paper);
    float opacity = smoothstep(0.0,0.58,uDream)*(0.58+0.32*uDream);
    float strength = smoothstep(0.65,1.0,uDream);
    float window = 1.0;
    if (uDream > 0.29) {
      float middle = smoothstep(0.29,0.8,uDream);
      float veil = smoothstep(-0.28,0.82,0.60*fold+0.40*sin(ripple));
      window = mix(1.0,veil,middle);
      // Leave Earth below the orbital limb, the solar disc and bright stars exposed.
      if (zone == 2 && !deep) window *= smoothstep(-0.20,-0.08,e);
      window *= (1.0-smoothstep(0.94,0.99,s))*(1.0-0.72*clamp(glow,0.0,1.0));
      opacity = (0.32+0.14*middle+0.26*strength)*window;
      printColor = mix(vec3(0.59)+0.41*pigment, pigment,0.28*middle+0.72*strength)
                   *(0.64+0.54*paper);
    }
    c = mix(c,printColor,opacity);
    float halo = 1.0-smoothstep(0.025,0.14,abs(sin(36.0*(1.0-s)+0.5*sin(time))));
    c += window*uDream*halo*smoothstep(0.40,0.93,s)*(0.08+0.40*spectrum(phase+0.3));
    float streak = smoothstep(0.91,0.99,cos(73.0*angle+11.0*radius+fold)) *
                   smoothstep(0.78,0.98,cos(28.0*radius-2.0*fold-time));
    c += window*0.48*uDream*uDream*streak;
    if (uDream > 0.70) {
      float front = dot(rd,uSkyBasis[0]);
      if (front > 0.4 && (deep || e > -0.16) && s < 0.99) {
        vec2 chart = uFocal*vec2(dot(rd,uSkyBasis[1]),dot(rd,uSkyBasis[2]))/front;
        bool small = chart.x < -0.2;
        vec2 q = chart - (small ? vec2(-0.49,0.40) : vec2(0.37,0.44));
        q.y += 0.30*smoothstep(0.86,0.92,uDream);
        if (dot(q,q) < (small ? 0.050 : 0.19) && (!small || uDream > 0.90)) {
          float d2 = 1.0;
          for (int k = small ? 32 : 0; k < (small ? 56 : 32); k++) {
            vec4 edge = uSkyEdges[k];
            vec2 v = q-edge.xy;
            v -= edge.zw*clamp(dot(v,edge.zw)/max(dot(edge.zw,edge.zw),0.000001),0.0,1.0);
            d2 = min(d2,dot(v,v));
          }
          float d = sqrt(d2);
          float line = 1.0-smoothstep(0.0014,0.0055,d);
          float aura = 1.0-smoothstep(0.0,0.018,d);
          float fade = small ? smoothstep(0.90,0.925,uDream) : smoothstep(0.70,0.78,uDream);
          c = mix(c,small ? vec3(0.51,0.94,0.86) : vec3(1.0,0.82,0.51),
                  fade*(0.78*line+0.22*aura));
        }
      }
    }
  }
  return c;
}

// ---------------------------------------------------------------- materials
vec3 sandColor(vec4 p, float t){
  vec3 q = p.xyz;
  float v = 0.5 + 0.5 * sin(dot(q, vec3(0.7, 0.5, 0.5)) * 0.9 + 1.0 + 0.7 * sin(dot(q, vec3(-0.4, 0.8, 0.3)) * 1.3));
  vec3 c = mix(vec3(0.96, 0.79, 0.50), vec3(0.91, 0.68, 0.41), v);
  float near = exp(-t * 0.085);
  float rp = sin(dot(q, vec3(0.80, 0.36, 0.48)) * 34.0
           + 3.0 * sin(dot(q, vec3(-0.30, 0.90, 0.31)) * 2.6)
           + 2.2 * sin(dot(q, vec3(0.50, 0.20, -0.84)) * 2.1));
  c *= 1.0 - 0.24 * smoothstep(0.45, 0.9, rp) * near;
  float g = hash4(floor(p * 42.0));
  c *= 1.0 + (step(0.93, g) * 0.15 - step(g, 0.07) * 0.20) * near;
  return c;
}

// grass and flowers. The flowers are little balls in the 3D ground, so the ones you see
// are the ones your slice happens to cut.
vec3 meadowColor(vec3 g, vec3 tint, float t){
  float mott = hash4(vec4(floor(g * 1.3), 2.0));
  vec3 c = tint * mix(0.90, 1.10, mott);
  float blade = sin(dot(g, vec3(31.0, 27.0, 23.0)) + 2.0 * sin(dot(g, vec3(-5.0, 7.0, 3.0))));
  c *= 1.0 - 0.07 * step(0.6, blade) * exp(-t * 0.2);
  // Broken, tapered brush marks suggest fans of grass in the slice.
  vec2 field = vec2(g.x+0.37*g.z,g.y+0.68*g.z)*2.2;
  float seed = hash4(vec4(floor(field),1.0,3.0));
  vec2 uv = fract(field)-vec2(0.5,0.35);
  uv.x += (seed-0.5)*0.42;
  float stem = abs(abs(uv.x-0.16*uv.y)-0.56*uv.y);
  float tuft = (1.0-smoothstep(0.01,0.045,stem))*smoothstep(0.0,0.04,uv.y)*
               (1.0-smoothstep(0.18,0.35,uv.y));
  c = mix(c,c*vec3(0.50,0.70,0.40),tuft*(1.0-smoothstep(8.0,20.0,t)));
  vec3 cell = floor(g * 2.3);
  float fl = hash4(vec4(cell, 5.0));
  if (fl > 0.78) {
    float r = length(fract(g * 2.3) - 0.5);
    vec3 petal = fl > 0.93 ? vec3(0.99, 0.97, 0.92) : (fl > 0.86 ? vec3(0.98, 0.58, 0.72) : (fl > 0.82 ? vec3(0.70, 0.56, 0.94) : vec3(0.99, 0.84, 0.28)));
    if (r < 0.30) c = petal;
    if (r < 0.11) c = vec3(0.98, 0.72, 0.18);
  }
  return c;
}

vec3 sceneryColor(int ty, vec4 P, vec3 ca, vec3 cb, vec4 q){
  float m = 0.0;
  if (ty == 0) {                       // glome: Hopf-coordinate checker
    m = step(0.0, sin(atan(q.y, q.x) * 3.0) * sin(atan(q.w, q.z) * 3.0));
  } else if (ty == 1 || ty == 13) {    // tesseract: shade by which pair of cubic cells
    vec4 a = abs(q) / P;
    float mx = max(max(a.x, a.y), max(a.z, a.w));
    m = a.x >= mx ? 0.0 : (a.y >= mx ? 0.34 : (a.z >= mx ? 0.67 : 1.0));
  } else if (ty == 2) {                // 16-cell: checker over its 16 tetrahedral cells
    m = step(0.0, q.x * q.y * q.z * q.w);
  } else if (ty == 3) {                // 24-cell: 8 axis cells vs 16 diagonal cells
    vec4 a = abs(q);
    float mx = max(max(a.x, a.y), max(a.z, a.w));
    float sm = (a.x + a.y + a.z + a.w) * 0.5;
    m = mx > sm ? 0.0 : 0.55 + 0.45 * step(0.0, q.x * q.y * q.z * q.w);
  } else if (ty == 4) {                // 5-cell: one shade per cell
    const float k = 0.559017;
    float d0 = dot(q, vec4(-k, -k, -k, 0.25)), d1 = dot(q, vec4(-k, k, k, 0.25));
    float d2 = dot(q, vec4(k, -k, k, 0.25)), d3 = dot(q, vec4(k, k, -k, 0.25)), d4 = -q.w;
    float mx = max(max(max(d0, d1), max(d2, d3)), d4);
    m = d0 >= mx ? 0.0 : (d1 >= mx ? 0.3 : (d2 >= mx ? 0.6 : (d3 >= mx ? 0.85 : 1.0)));
  } else if (ty == 5) {                // duocylinder
    float a = length(q.xy) - P.x, b = length(q.zw) - P.y;
    m = a > b ? 0.35 * step(0.0, sin(atan(q.w, q.z) * 6.0)) : 1.0 - 0.35 * step(0.0, sin(atan(q.y, q.x) * 6.0));
  } else if (ty == 6) {                // spherinder
    m = (abs(q.w) - P.y > length(q.xyz) - P.x) ? 1.0 : 0.5 * step(0.0, sin(q.w * 12.0));
  } else if (ty == 7) {                // cubinder
    float a = length(q.xy) - P.x;
    m = a > max(abs(q.z), abs(q.w)) - P.y ? 0.4 * step(0.0, sin(atan(q.y, q.x) * 8.0)) : (abs(q.z) > abs(q.w) ? 1.0 : 0.7);
  } else if (ty == 8) {                // tiger
    m = step(0.15, sin(atan(q.y, q.x) * 5.0 + atan(q.w, q.z) * 3.0));
  } else if (ty == 9) {                // torisphere
    m = step(0.0, sin(atan(q.w, length(q.xyz) - P.x) * 4.0 + 0.8));
  } else if (ty == 10) {               // spheritorus
    m = step(0.0, sin(atan(q.y, q.x) * 6.0));
  } else if (ty == 11) {               // ditorus
    m = step(0.0, sin(atan(q.y, q.x) * 8.0));
  } else if (ty == 16) {               // Klein bottle: bands that go round it the long way
    m = step(0.0, sin(atan(q.y, q.x) * 7.0));
  } else {                             // spherical cone and anything else
    m = step(0.5, fract(q.w * 3.0));
  }
  return mix(ca, cb, m);
}

// Every body is painted from its own local coordinates q, so patterns ride along with
// things that move, spin or get steered. p is the world position, n the 4D normal, t how
// far away it is. m0..m3 are the body's rows of the materials table.
//   gloss: how sharp a highlight it takes;  glow: how much it lights itself (and blooms);
//   sheen: how much of the sky it mirrors at a glancing angle (metal, ice, plates).
vec3 bodyColor(vec4 m0, vec4 m1, vec4 P, vec4 m3, vec4 p, vec4 q, vec4 n, float t, out float gloss, out float glow, out float sheen){
  vec3 base = m0.rgb, colB = m1.rgb;
  int look = int(m0.a + 0.5), shape = int(m1.a + 0.5);
  gloss = 0.0; glow = 0.0; sheen = m3.w > 0.5 ? 0.75 : 0.0;
  if (m3.w > 0.5) gloss = 0.7;
  bool top = n.w > 0.5;
  vec3 g3 = m3.x > 0.5 ? p.xyz : q.xyz;
  vec3 c = base;
#if ${opt.trees ? 1 : 0}
  if (shape == 22) {
    vec2 d = treeParts(q,P);
    if (d.x < d.y) {
      float furrow = n3(q.xyz*vec3(17.,16.,19.) + q.w*0.4);
      return mix(vec3(0.22,0.105,0.065),vec3(0.55,0.32,0.16),furrow);
    }
    float dap = n3(q.xyz*5.4 + q.w*2.7);
    sheen = 0.12 + 0.45*uDream;
    return mix(vec3(0.085,0.28,0.16),vec3(0.53,0.72,0.22),smoothstep(0.2,0.8,dap));
  }
#endif
#if ${opt.enemies ? 1 : 0}
  if (look == 20) {
    float tip = smoothstep(.29,.45,length(q));
    glow = tip*(.5+.4*sin(3.*uTime));
    return mix(base,colB,tip);
  }
  if (look == 21) {
    float eye = smoothstep(.22,.17,length(q.xy));
    glow = eye * dat(SW + int(m3.z + .5)).x;
    return mix(base,mix(colB,vec3(.1,.05,.12),smoothstep(.11,.07,length(q.xy))),eye);
  }
#endif
#if ${opt.exhibits ? 1 : 0}
  if (look == 19) return 0.58 + 0.36*cos(2.0*q.y + vec3(0,2,4));
  if (look == 18) {
    int axis = 0;
    for (int k=1;k<4;k++) if (abs(q[k]) > abs(q[axis])) axis=k;
    float hue = float(axis)*1.57 + (q[axis]>0.0 ? 0.785 : 0.0);
    return 0.58 + 0.38*cos(hue + vec3(0,2,4));
  }
#endif
#if ${opt.signs ? 1 : 0}
  if (look == 17) {
    float edge = max(abs(q.x) - 0.555, abs(q.w) - 0.1775);
    float rules = min(abs(q.w), min(abs(q.w - 0.065), abs(q.w + 0.065)));
    float ink = max(smoothstep(-0.008, 0.008, edge),
      (1.0 - smoothstep(0.009, 0.02, rules)) * (1.0 - smoothstep(0.36, 0.38, abs(q.x))));
    return mix(base, colB, ink);
  }
#endif
  if (look == 0) {                                   // dunes
    if (top) return sandColor(p, t);
    float s = p.w * 5.0 + 0.6 * sin(dot(p.xyz, vec3(1.1, 0.9, 1.3)));
    c = mix(vec3(0.78, 0.52, 0.36), vec3(0.62, 0.38, 0.32), step(0.5, fract(s)));
    if (fract(s * 0.5) < 0.12) c = vec3(0.90, 0.70, 0.46);
    return c;
  }
  if (look == 9) { gloss = 0.6; sheen = 0.25; return sceneryColor(shape, P, base, colB, q); }
  if (look == 6) {                                   // a small planet: land, water, snowy poles
    vec4 d = normalize(q);
    float nz = sin(d.x * 5.0 + 1.7 * sin(d.y * 4.0 + d.z * 3.0)) + sin(d.y * 6.0 + 1.3 * sin(d.z * 5.0 + d.w * 4.0 + 2.0)) + sin(d.w * 5.5 + 1.5 * sin(d.x * 3.0 + 4.0));
    c = mix(colB, base, smoothstep(-0.25, 0.05, nz));
    if (nz < -0.25) { gloss = 0.5; sheen = 0.5; }       // its seas shine
    vec4 cell = floor(q * 2.6);
    float fl = hash4(cell);
    if (nz > 0.1 && fl > 0.86 && length(fract(q * 2.6) - 0.5) < 0.30) c = fl > 0.94 ? vec3(0.99, 0.97, 0.92) : vec3(0.98, 0.62, 0.74);
    return c;
  }
  if (look == 7) {                                   // control sphere: world axes drawn on a glome, plus the marker
    vec4 d = normalize(q);
    c = base;
    vec4 a = abs(d);
    if (a.x < 0.035) c = mix(c, vec3(0.86, 0.30, 0.28), 0.8);
    else if (a.y < 0.035) c = mix(c, vec3(0.28, 0.62, 0.30), 0.8);
    else if (a.z < 0.035) c = mix(c, vec3(0.26, 0.40, 0.84), 0.8);
    else if (a.w < 0.035) c = mix(c, vec3(0.80, 0.56, 0.10), 0.8);
    int ci = int(m3.y + 0.5);
    if (m3.y > -0.5) {
      float m = dot(d, dat(MK + ci));
      if (m > 0.90) { c = m > 0.955 ? vec3(1.0, 0.25, 0.65) : INK; glow = m > 0.955 ? 0.75 + 0.15 * sin(uTime * 4.0) : 0.0; }
      if (m < -0.955) c = vec3(0.30, 0.20, 0.34);
    }
    gloss = 0.8; sheen = 0.35;
    return c;
  }
  if (look == 5) {                                   // sticky road: grippy studs, on every face
    vec4 cell = fract(q * 2.2) - 0.5;
    c = base;
    if (shape == 19) {                               // a hypercube's eight cubic rooms, each its own colour: the axis it faces, lighter on the + side
      vec4 a = abs(q) / P;
      vec3 ax = a.x > max(a.y, max(a.z, a.w)) ? vec3(0.86, 0.36, 0.34) : (a.y > max(a.z, a.w) ? vec3(0.36, 0.66, 0.36) : (a.z > a.w ? vec3(0.34, 0.46, 0.86) : vec3(0.86, 0.62, 0.20)));
      float sg = a.x > max(a.y, max(a.z, a.w)) ? q.x : (a.y > max(a.z, a.w) ? q.y : (a.z > a.w ? q.z : q.w));
      c = base = mix(ax, sg > 0.0 ? vec3(1.0) : INK, sg > 0.0 ? 0.30 : 0.38);
    }
    if (dot(cell, cell) < 0.055) { c = mix(base, vec3(0.75, 1.0, 0.95), 0.75); glow = 0.22 + 0.10 * sin(uTime * 1.7 + dot(floor(q * 2.2), ONE)); }
    else if (hash4(floor(q * 2.2)) > 0.5) c = base * 0.86;
    return c;
  }
  if (look == 8) {                                   // machine: spokes that turn with it, hazard rim
    float ang = atan(q.y, q.x);
    c = mix(base, colB, step(0.0, sin(ang * 12.0)) * 0.6);
    float rr = abs(length(q.xy) - P.x);
    if (rr > P.y - 0.14) c = mod(floor(ang * 18.0 / 3.14159), 2.0) < 0.5 ? vec3(1.0, 0.80, 0.22) : vec3(0.20, 0.15, 0.24);
    gloss = 0.5; sheen = 0.5;
    return c;
  }
  if (look == 13 || look == 14) {                    // a pressure plate, and the gate it opens: same colour, lit while the plate is down
    float s = m3.z > -0.5 ? dat(SW + int(m3.z + 0.5)).x : 0.0;
    if (look == 13) {
      float r = length(q.xyz) / P.x;
      c = r > 0.80 ? INK : (r > 0.55 || r < 0.28 ? base : base * 0.62);
      float beat = 0.5 + 0.5 * sin(uTime * 2.4 - r * 7.0);            // a slow ring of light runs outward while it waits
      c = mix(c, mix(base, vec3(1.0), 0.45), (1.0 - s) * 0.30 * beat * step(r, 0.80));
      c = mix(c, mix(base, vec3(1.0), 0.55), s * 0.85);
      glow = (0.30 + 0.18 * beat) * (1.0 - s) + s;
      if (r > 0.80) glow *= 0.25;
      gloss = 0.6; sheen = 0.6;
    } else {
      float d = (q.x + q.y + q.z + q.w) * 1.7 - uTime * 0.35;
      float bar = smoothstep(0.0, 0.04, fract(d)) * (1.0 - smoothstep(0.5, 0.54, fract(d)));
      c = mix(mix(base, INK, 0.72), base, bar);
      c = mix(c, vec3(1.0), s * 0.5);
      glow = (0.40 + 0.12 * sin(uTime * 2.4 + d * 0.5)) * (0.35 + 0.65 * bar) + 0.3 * s;
      sheen = 0.3;
    }
    return c;
  }
  if (look == 16) {                                  // a shard: a bright facet of gold that lights itself
    float fc = abs(q.x) + abs(q.y) + abs(q.z) + abs(q.w);
    c = mix(vec3(1.0, 0.80, 0.26), vec3(1.0, 0.97, 0.80), 0.5 + 0.5 * sin(fc * 34.0 + uTime * 3.0));
    glow = 0.95;
    return c;
  }
  if (look == 15 && shape == 20) {                   // a key: dark bar, bright thumb
    c = q.y > 0.0 ? mix(base, vec3(1.0), 0.55) : base;
    if (q.x < -0.6 * P.x) c = mix(c, INK, 0.6);
    glow = 0.25; gloss = 0.5; sheen = 0.3;
    return c;
  }
  if (look == 15) {                                  // a block to carry: a crate, framed along every edge
    vec4 a = abs(q) / P.x;
    float m2 = max(max(min(a.x, a.y), min(a.z, a.w)), min(max(a.x, a.y), max(a.z, a.w)));
    c = m2 > 0.74 ? INK : (m2 < 0.34 ? mix(base, vec3(1.0), 0.45) : base);
    glow = 0.2; gloss = 0.4; sheen = 0.2;
    return c;
  }
  if (look == 11) {                                  // rail: a ring ridden on its outer face. Sleepers across it, lit edges
    float ang = atan(q.y, q.x);
    c = mix(base, colB, step(0.0, sin(ang * floor(P.x * 3.9 + 0.5))) * 0.6);
    vec2 e = P.zw - abs(q.zw);
    if (min(e.x, e.y) < 0.11) { c = vec3(0.35, 0.95, 0.90); glow = 0.62 + 0.18 * sin(ang * 6.0 - uTime * 1.6); }
    gloss = 0.5; sheen = 0.55;
    return c;
  }
  if (look == 12) {                                  // a star: nothing but its own light
    vec4 d = normalize(q);
    float nz = sin(d.x * 7.0 + 1.7 * sin(d.y * 5.0 + d.z * 4.0 + uTime * 0.6)) + sin(d.y * 8.0 + 1.3 * sin(d.z * 6.0 + d.w * 5.0 + 2.0 - uTime * 0.45))
      + sin(d.w * 6.5 + 1.5 * sin(d.x * 4.0 + 4.0 + uTime * 0.3));
    c = mix(vec3(1.0, 0.66, 0.22), vec3(1.0, 0.96, 0.70), smoothstep(-0.7, 1.0, nz));
    if (nz < -1.35) c = vec3(0.98, 0.44, 0.16);
    glow = 1.1;
    return c;
  }
  if (look == 2 && !top) {                           // brick courses, all the way round the wall's 3D faces
    float row = floor(p.w / 0.42);
    float u = dot(p.xyz, vec3(0.62, 1.0, 0.79)) + 0.45 * mod(row, 2.0);
    c = base * (0.86 + 0.14 * hash4(vec4(floor(u / 0.9), row, 3.0, 7.0)));
    float fw = t * uPix * 1.2;
    float gap = max(1.0 - smoothstep(0.10 - fw / 0.42, 0.10 + fw / 0.42, fract(p.w / 0.42)), 1.0 - smoothstep(0.05 - fw / 0.9, 0.05 + fw / 0.9, fract(u / 0.9)));
    return mix(c, base * 0.62, gap * (1.0 - smoothstep(0.02, 0.07, fw)) + 0.10 * smoothstep(0.02, 0.07, fw));
  }
  if (look == 3 && top) {
    // moving platforms wear a hazard rim. The rim is the edge of the 3D footprint, so when
    // one sliding along the hidden axis is about to leave your slice, the whole top you can
    // see turns striped.
    vec3 e = P.xyz - abs(q.xyz);
    if (min(e.x, min(e.y, e.z)) < 0.17) {
      gloss = 0.3;
      return mod(floor(dot(q.xyz, vec3(1.0)) * 3.2), 2.0) < 0.5 ? vec3(1.0, 0.80, 0.22) : vec3(0.20, 0.15, 0.24);
    }
  }
  if (look == 4) {                                   // meadow
    if (top) return meadowColor(g3, base, t);
    float depth = P.w - q.w;                         // how far below the turf
    c = depth < 0.16 ? base * 0.82 : mix(vec3(0.56, 0.40, 0.28), vec3(0.46, 0.32, 0.24), step(0.5, fract(p.w * 3.0 + 0.4 * sin(dot(p.xyz, vec3(1.3, 0.9, 1.1))))));
    return c;
  }
  // stone / metal / mover tops: a 1 m grid whose lines are tinted by the ground axis they
  // are perpendicular to (x red, y green, z blue)
  if (top) {
    vec3 g = abs(fract(g3) - 0.5);
    float w = 0.018 + 0.0012 * t, fw = t * uPix * 0.8;
    vec3 ln = 1.0 - smoothstep(vec3(w - fw), vec3(w + fw), g);
    c = mix(c, vec3(0.34, 0.46, 0.86), 0.45 * ln.z);
    c = mix(c, vec3(0.36, 0.66, 0.36), 0.45 * ln.y);
    c = mix(c, vec3(0.86, 0.36, 0.34), 0.45 * ln.x);
    c *= 0.97 + 0.06 * hash4(vec4(floor(g3), 1.0));
    if (look == 10) {                                // plating: rivets at the corners of each panel
      vec3 r = abs(fract(g3 + 0.5) - 0.5);
      if (length(r) < 0.06) c *= 0.7;
      gloss = 0.55; sheen = 0.6;
    }
  } else {
    c *= 0.74;
    if (look == 10) {
      gloss = 0.4; sheen = 0.5;
      if (fract(p.w * 1.6 + 0.2) < 0.12) { c = vec3(0.35, 0.95, 0.90); glow = 0.6; }
    } else if (fract(p.w * 2.5) < 0.10) c *= 0.84;
  }
  return c;
}

vec3 playerColor(vec4 p, int ci){
  const vec3 skin = vec3(0.98, 0.79, 0.62), shirt = vec3(0.18, 0.60, 0.70), pants = vec3(0.25, 0.25, 0.48);
  const vec3 boot = vec3(0.46, 0.27, 0.19), pack = vec3(0.97, 0.54, 0.20), hat = vec3(0.90, 0.26, 0.29);
  vec3 c = shirt;
  if (ci == 0) {
    vec4 v = p - uCapA[0];
    float up = dot(v, uPlU), fw = dot(v, uPlF), sd = dot(v, uPlR);
    c = skin;
    if (up > 0.04) c = up < 0.08 ? hat * 0.72 : hat;
    if (fw > 0.0 && length(vec2(abs(sd) - 0.075, up + 0.02)) < 0.034) c = vec3(0.12, 0.08, 0.16);
  } else if (ci <= 3) c = shirt;
  else if (ci <= 5) c = skin;
  else if (ci <= 9) c = pants;
  else if (ci <= 11) c = boot;
  else c = pack;
  return c;
}


// ---------------------------------------------------------------- shapes a ray meets exactly
// Each gives how far along the ray lo + t * ld (in the shape's own coordinates; lir = 1 / ld) the
// shape begins, or -1. pd fattens the shape all round.
float clipT(float lo, float hi){ return (lo < hi && hi > 0.0) ? max(lo, 0.0) : 1e9; }
// a plate (a ball of floor with a little height): the round wall and the two flat faces
float hitPlate(vec4 lo, vec4 ld, vec4 lir, vec4 P, float pd){
  float r = P.x + pd, hh = P.y + pd;
  float A = dot(ld.xyz, ld.xyz), B = dot(lo.xyz, ld.xyz), C = dot(lo.xyz, lo.xyz) - r * r;
  float u0 = -1e9, u1 = 1e9;
  if (A > 1e-9) { float ds = B * B - A * C; if (ds < 0.0) return -1.0; ds = sqrt(ds); u0 = (-B - ds) / A; u1 = (-B + ds) / A; }
  else if (C > 0.0) return -1.0;
  float w0 = (-hh - lo.w) * lir.w, w1 = (hh - lo.w) * lir.w;
  u0 = max(u0, min(w0, w1)); u1 = min(u1, max(w0, w1));
  return (u0 < u1 && u1 > 0.0) ? max(u0, 0.0) : -1.0;
}
// Between two round walls in the plane of pu: the stretch before the hole (x) and the one after it (y).
bool annulus(vec2 pu, vec2 du, float Ro, float Ri, float s0, float s1, out vec2 x, out vec2 y){
  float A = dot(du, du), Bq = dot(pu, du), C0 = dot(pu, pu);
  float o0 = -1e9, o1 = 1e9, i0 = 1e9, i1 = 1e9;
  x = vec2(1e9, -1e9); y = x;
  if (A > 1e-9) {
    float dO = Bq * Bq - A * (C0 - Ro * Ro);
    if (dO < 0.0) return false;
    dO = sqrt(dO); o0 = (-Bq - dO) / A; o1 = (-Bq + dO) / A;
    float dI = Bq * Bq - A * (C0 - Ri * Ri);
    if (dI > 0.0) { dI = sqrt(dI); i0 = (-Bq - dI) / A; i1 = (-Bq + dI) / A; }
  } else if (C0 > Ro * Ro || C0 < Ri * Ri) return false;
  x = vec2(max(o0, s0), min(min(o1, i0), s1)); y = vec2(max(i1, s0), min(o1, s1));
  return true;
}
// a ring: round in x-y, flat in z and w
float hitRing(vec4 lo, vec4 ld, vec4 lir, vec4 P, float pd){
  vec2 hs = P.zw + pd;
  vec2 z0 = (-hs - lo.zw) * lir.zw, z1 = (hs - lo.zw) * lir.zw;
  float s0 = max(min(z0.x, z1.x), min(z0.y, z1.y)), s1 = min(max(z0.x, z1.x), max(z0.y, z1.y));
  if (s0 > s1 || s1 < 0.0) return -1.0;
  vec2 x, y;
  if (!annulus(lo.xy, ld.xy, P.x + P.y + pd, max(P.x - P.y - pd, 0.0), s0, s1, x, y)) return -1.0;
  float t = min(clipT(x.x, x.y), clipT(y.x, y.y));
  return t < 1e8 ? t : -1.0;
}
// a bent slab: part of a ring in x-w, between two flat cuts through its centre, flat in y and z
float hitArc(vec4 lo, vec4 ld, vec4 lir, vec4 P0, vec4 P1, float pd){
  vec2 hs = vec2(P0.w, P1.x) + pd;
  vec2 z0 = (-hs - lo.yz) * lir.yz, z1 = (hs - lo.yz) * lir.yz;
  float s0 = max(min(z0.x, z1.x), min(z0.y, z1.y)), s1 = min(max(z0.x, z1.x), max(z0.y, z1.y));
  if (s0 > s1 || s1 < 0.0) return -1.0;
  float fc = 0.5 * (P0.y + P0.z), be = 0.5 * (P0.z - P0.y), cs = cos(fc), sn = sin(fc);
  vec2 pu = vec2(cs * lo.x + sn * lo.w, -sn * lo.x + cs * lo.w), du = vec2(cs * ld.x + sn * ld.w, -sn * ld.x + cs * ld.w);
  vec2 x, y;
  if (!annulus(pu, du, P0.x + P1.y + pd, max(P0.x - P1.y - pd, 0.0), s0, s1, x, y)) return -1.0;
  // the two cuts: the ray is on the arc's side of each from l to h
  float sb = sin(be), cb = cos(be);
  vec2 go = vec2(sb * pu.x - cb * pu.y, sb * pu.x + cb * pu.y) + pd, gd = vec2(sb * du.x - cb * du.y, sb * du.x + cb * du.y);
  vec2 l = vec2(-1e9), h = vec2(1e9);
  if (abs(gd.x) > 1e-7) { if (gd.x > 0.0) l.x = -go.x / gd.x; else h.x = -go.x / gd.x; } else if (go.x < 0.0) l.x = 1e9;
  if (abs(gd.y) > 1e-7) { if (gd.y > 0.0) l.y = -go.y / gd.y; else h.y = -go.y / gd.y; } else if (go.y < 0.0) l.y = 1e9;
  float t;
  if (be <= 1.5708) {                       // less than half a turn: inside both cuts
    float wl = max(l.x, l.y), wh = min(h.x, h.y);
    t = min(clipT(max(x.x, wl), min(x.y, wh)), clipT(max(y.x, wl), min(y.y, wh)));
  } else {                                  // more: inside either
    t = min(min(clipT(max(x.x, l.x), min(x.y, h.x)), clipT(max(x.x, l.y), min(x.y, h.y))),
            min(clipT(max(y.x, l.x), min(y.y, h.x)), clipT(max(y.x, l.y), min(y.y, h.y))));
  }
  return t < 1e8 ? t : -1.0;
}
// Where a ray is inside a capsule: from .x to .y (.x > .y: never).
vec2 capSpan(vec4 ro, vec4 rd, vec4 pa, vec4 pb, float r){
  vec4 ba = pb - pa, oa = ro - pa;
  float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
  vec2 sp = vec2(1e9, -1e9);
  float h = rdoa * rdoa - oaoa + r * r;                         // the ball round one end ...
  if (h > 0.0) { h = sqrt(h); sp = vec2(-rdoa - h, -rdoa + h); }
  float rdob = rdoa - bard;                                     // ... and round the other
  h = rdob * rdob - (oaoa - 2.0 * baoa + baba) + r * r;
  if (h > 0.0) { h = sqrt(h); sp = vec2(min(sp.x, -rdob - h), max(sp.y, -rdob + h)); }
  float a = baba - bard * bard;                                 // the round wall between them
  if (a > 1e-6 * baba && baba > 1e-8) {
    float bq = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba;
    h = bq * bq - a * c;
    if (h > 0.0) {
      h = sqrt(h);
      float t1 = (-bq - h) / a, t2 = (-bq + h) / a;
      if (abs(bard) > 1e-6) { float e1 = -baoa / bard, e2 = (baba - baoa) / bard; t1 = max(t1, min(e1, e2)); t2 = min(t2, max(e1, e2)); }
      else if (baoa < 0.0 || baoa > baba) t1 = 1e9;
      if (t1 < t2) sp = vec2(min(sp.x, t1), max(sp.y, t2));
    }
  }
  return sp;
}

const vec4 SIMPLEX[5] = vec4[5](vec4(0.559017, 0.559017, 0.559017, -0.25), vec4(0.559017, -0.559017, -0.559017, -0.25),
  vec4(-0.559017, 0.559017, -0.559017, -0.25), vec4(-0.559017, -0.559017, 0.559017, -0.25), vec4(0.0, 0.0, 0.0, 1.0));

void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec4 vd = normalize(uCamF * uFocal + uCamR * uv.x + uCamU * uv.y);     // this pixel's ray
  vec4 ro = uCamPos, rd = vd;
  float epsB = uPix * 0.53;                  // half a pixel, as an angle: what counts as touching at a distance

  // The walk below runs up to three times for the eye (once per portal passed), then once
  // along the normal and once toward the sun.
  int mode = 0, hop = 0;                     // 0 seeing, 1 feeling for what is close by, 2 looking for the sun
  float tLim = 0.0, padA = 0.0008, padB = epsB, kSoft = 1.0;
  bool seen = false, flat0 = false;
  vec4 sP = vec4(0.0), sN = vec4(0.0, 0.0, 0.0, 1.0), sQ = vec4(0.0), sV = vd;
  float sT = 0.0, sPart = 0.0, sLen = 0.0;
  int sId = 0, sBody = -1;
  float aId = 0.0, aDepth = 1000.0, aN = 0.5, tFirst = -1.0;
  float occ = 1.0, shd = 1.0;
  int selfKind = 0, selfIdx = -1, selfGrp = -1;
  vec4 aoD = AO_T;                          // how near the nearest other thing is to each of the four probe points
  vec3 veil = vec3(0.0); float veilK = 0.0, veilGlow = 0.0;
  vec3 col = vec3(0.0); float bloom = 0.0;

  for (int it = uZero; it < 7; it++) {
    float t0 = 0.0, t1 = tLim;
    if (mode != 1) {
      vec2 tw = ballHit(ro - uWorldC, rd, uWorldR);
      if (tw.y <= 0.0) break;
      if (mode == 0) { t0 = max(tw.x, 0.0); t1 = tw.y; } else t1 = min(tLim, tw.y);
    }
    vec4 sg = vec4(greaterThanEqual(rd, vec4(0.0))) * 2.0 - 1.0;
    vec4 ird = sg / max(abs(rd), vec4(1e-7)), aird = abs(ird);
    vec4 par = step(abs(rd), vec4(1e-5)) * 1e9;        // axes the ray runs along say nothing about where it comes closest
    float tMin = mode == 0 ? t0 : 0.02;
    float tB = t1, soft = 1.0;
    int kind = 0, idx = -1, grp = -1;                  // what is nearest so far: 1 flat box, 2 other body, 3 player, 5 dune
    // Which groups of bodies need looking at: for the eye, those that reach into this patch of
    // the screen; for a probe, those near the body it sets out from, or between it and the sun.
    uvec4 gm = uvec4(0xFFFFFFFFu);
    if (mode == 0) { if (hop == 0) gm = texelFetch(uTiles, ivec2(gl_FragCoord.xy) / ${TILE}, 0); }
    else if (selfGrp >= 0) gm = texelFetch(uMasks, ivec2(selfGrp, mode - 1), 0);

    // ---- flat boxes, a group at a time
    for (int g = uZero; g < uCount.x; g++) {
      if ((((g < 32 ? gm.x : (g < 64 ? gm.y : gm.z)) >> uint(g & 31)) & 1u) == 0u) continue;
      vec4 gc = dat(BG + 3 * g) - ro, gh = dat(BG + 3 * g + 1);
      vec4 a = gc * ird, k = aird * (gh + padA + padB * max(dot(gc, rd) + dot(gh, ONE), 0.0));
      float tn = max4(a - k), tf = min4(a + k);
      if (tn > tf || tf < 0.0 || tn > tB) continue;
      ivec2 r = ivec2(dat(BG + 3 * g + 2).xy);
      for (int i = r.x; i < r.y; i++) {
        vec4 c = dat(BX + 2 * i), h = dat(BX + 2 * i + 1), oc = c - ro;
        a = oc * ird; k = aird * (h + padA + padB * max(dot(oc, rd) + dot(h, ONE), 0.0));
        tn = max4(a - k); tf = min4(a + k);
        if (tn > tf || tf < 0.0 || tn > tB) continue;                        // nowhere near it
        if (mode == 1) {
          if (selfKind != 1 || i != selfIdx) aoD = min(aoD, vec4(sdTess(rd * AO_T.x - oc, h), sdTess(rd * AO_T.y - oc, h), sdTess(rd * AO_T.z - oc, h), sdTess(rd * AO_T.w - oc, h)));
          continue;
        }
        float tp = max(tn, 0.0);
        k = aird * h;
        vec4 mn = a - k, mx = a + k;
        tn = max4(mn); tf = min4(mx);
        if (tn < tf && tf > 0.0) { if (tn < tB - TIE * max(tB, 1.0)) { tB = max(tn, 0.0); kind = 1; idx = i; grp = g; } continue; }
        if (mode == 0) {
          // It passes by. At a distance, within half a pixel still counts as meeting it: thin things
          // then neither come and go nor let light through where two of them touch.
          k = aird * (h + padA + padB * tp);
          tn = max4(a - k); tf = min4(a + k);
          if (tn < tf && tf > 0.0 && tn < tB - TIE * max(tB, 1.0)) { tB = max(tn, 0.0); kind = 1; idx = i; grp = g; }
        } else {
          // toward the sun: how nearly does it brush past?
          float e0 = max4(mn - par), e1 = min4(mx + par);
          float tm = clamp(e0 <= e1 ? e1 : 0.5 * (e0 + e1), tMin, tB);
          soft = min(soft, kSoft * sdTess(rd * tm - oc, h) / tm);
        }
      }
      if (mode == 2 && kind != 0) break;
    }

    // ---- dune slabs: sphere-traced, inside their bounds only
    if (!(mode == 2 && kind != 0)) for (int i = uZero; i < ${opt.dunes ? "uCount.w" : "0"}; i++) {
      vec4 c = dat(DN + 4 * i), h = dat(DN + 4 * i + 1), oc = c - ro;
      vec4 a = oc * ird, k = aird * (h + padA + padB * max(dot(oc, rd) + dot(h, ONE), 0.0));
      float ta = max(max4(a - k), tMin), tb = min(min4(a + k), tB);
      if (ta > tb) continue;
      vec4 P = dat(DN + 4 * i + 2);
      if (mode == 1) {
        if (selfKind != 5 || i != selfIdx) for (int s = uZero; s < 4; s++) aoD[s] = min(aoD[s], sdDuneSlab(ro + rd * AO_T[s], c.xyz, h.xyz, P.x, P.y, P.z, P.w));
        continue;
      }
      float t = ta, d = 0.0; bool hit = false;
      for (int s = uZero; s < 110; s++) {
        d = sdDuneSlab(ro + rd * t, c.xyz, h.xyz, P.x, P.y, P.z, P.w);
        if (d < 0.0008 + epsB * t) { hit = true; break; }
        if (mode == 2) soft = min(soft, kSoft * d / t);
        t += d;
        if (t > tb) break;
      }
      if ((hit || (t <= tb && d < 0.02 * t)) && t < tB - TIE * max(tB, 1.0)) { tB = t; kind = 5; idx = i; }
    }

    // ---- everything turned, curved or moving
    if (!(mode == 2 && kind != 0)) for (int g = uZero; g < uCount.y; g++) {
      if (((gm.w >> uint(g)) & 1u) == 0u) continue;
      vec4 gc = dat(OG + 2 * g) - ro, gh = dat(OG + 2 * g + 1);
      vec4 a = gc * ird, k = aird * (gh + padA + padB * max(dot(gc, rd) + dot(gh, ONE), 0.0));
      float tn = max4(a - k), tf = min4(a + k);
      if (tn > tf || tf < 0.0 || tn > tB) continue;
      ivec2 r = ivec2(dat(OR + g).xy);
      for (int i = r.x; i < r.y; i++) {
        vec4 oc = dat(OD + 5 * i) - ro, info = dat(OS + 4 * i);
        float b = dot(oc, rd), c2 = dot(oc, oc) - b * b;
        float pad = padA + padB * max(b + info.x, 0.0), R = info.x + pad;
        if (c2 > R * R) continue;
        float hh = sqrt(R * R - c2), ta = max(b - hh, tMin), tb = min(b + hh, tB);
        if (ta > tb) continue;
        int ty = int(info.y + 0.5);
        vec4 P0 = dat(OS + 4 * i + 2);
        float t = -1.0;
        if (mode == 1) {
          if (selfKind == 2 && i == selfIdx) continue;
          mat4 M = mat4(dat(OD + 5 * i + 1), dat(OD + 5 * i + 2), dat(OD + 5 * i + 3), dat(OD + 5 * i + 4));
          vec4 lo = M * (-oc), ld = M * rd, P1 = dat(OS + 4 * i + 3);
          for (int s = uZero; s < 4; s++) aoD[s] = min(aoD[s], sdShape(ty, lo + ld * AO_T[s], P0, P1));
          continue;
        }
        if (ty == 0) {
          // a glome: met exactly
          float h2 = P0.x * P0.x - c2;
          if (h2 > 0.0) { float tg = b - sqrt(h2); if (tg > 0.0 || b + sqrt(h2) > 0.0) t = max(tg, 0.0); }
          else if (mode != 0) { if (b > 0.02) soft = min(soft, kSoft * (sqrt(c2) - P0.x) / b); }
          else { float e = padA + padB * b; if (sqrt(c2) - P0.x < e && b > tMin) t = b - sqrt(max((P0.x + e) * (P0.x + e) - c2, 0.0)); }
        } else {
          mat4 M = mat4(dat(OD + 5 * i + 1), dat(OD + 5 * i + 2), dat(OD + 5 * i + 3), dat(OD + 5 * i + 4));
          vec4 lo = M * (-oc), ld = M * rd, P1 = dat(OS + 4 * i + 3), E = dat(OS + 4 * i + 1);
          vec4 lir = (vec4(greaterThanEqual(ld, vec4(0.0))) * 2.0 - 1.0) / max(abs(ld), vec4(1e-7)), lair = abs(lir);
          a = -lo * lir; k = lair * (E + pad);
          ta = max(ta, max4(a - k)); tb = min(tb, min4(a + k));
          if (ta > tb) continue;                                              // misses its own box
          bool marchIt = true;
          if (ty == 1 || ty == 13 || ty == 6 || ty == 17 || ty == 14) {
            // Boxes, plates, rings and bent slabs are met exactly: first as they are, then (when
            // seeing) fattened by half a pixel, just as the flat boxes.
            float pd = 0.0;
            for (int pass = uZero; pass < 3; pass++) {
              float th;
              if (ty == 6) th = hitPlate(lo, ld, lir, P0, pd);
              else if (ty == 17) th = hitRing(lo, ld, lir, P0, pd);
              else if (ty == 14) th = hitArc(lo, ld, lir, P0, P1, pd);
              else { k = lair * (P0 + pd); tn = max4(a - k); tf = min4(a + k); th = (tn < tf && tf > 0.0) ? max(tn, 0.0) : -1.0; }
              if (pass == 0) {
                if (th >= 0.0) { t = th; marchIt = false; break; }
                if (mode != 0) break;
                marchIt = false; pd = pad;
              } else if (pass == 1) { if (th < 0.0) break; pd = padA + padB * th; }
              else t = th;
            }
            if (marchIt && (ty == 1 || ty == 13)) {
              // a box passed on the way to the sun: how nearly?
              marchIt = false;
              k = lair * P0;
              vec4 lpar = step(abs(ld), vec4(1e-5)) * 1e9;
              float e0 = max4(a - k - lpar), e1 = min4(a + k + lpar);
              float tm = clamp(e0 <= e1 ? e1 : 0.5 * (e0 + e1), tMin, tB);
              soft = min(soft, kSoft * sdTess(lo + ld * tm, P0) / tm);
            }
          }
          if (marchIt) {
            // Sphere-trace this one shape between where the ray enters and leaves its bounds. When
            // seeing, each step is a little longer than is known to be safe; if two steps turn out
            // not to overlap, it goes back and carries on with plain ones.
            float tt = ta, d = 0.0, ph = 1e9, st = 0.0, om = mode == 0 ? 1.3 : 1.0; bool hit = false;
            for (int s = uZero; s < 110; s++) {
              d = sdShape(ty, lo + ld * tt, P0, P1);
              if (om > 1.0 && d + ph < st) { tt += ph - st; om = 1.0; continue; }
              if (d < 0.0008 + epsB * tt) { hit = true; break; }
              if (mode == 2) {
                // how nearly it brushes past: the closest pass between two steps, estimated from both
                // (unless that is the surface the probe set out from)
                float y = d * d / (2.0 * ph), tc = tt - y;
                soft = min(soft, kSoft * (tc > 0.3 * tt ? sqrt(max(d * d - y * y, 0.0)) / tc : d / tt));
              }
              ph = d; st = d * om; tt += st;
              if (tt > tb) break;
            }
            if (hit || (tt <= tb && d < 0.02 * tt)) t = tt;
          }
        }
        if (t >= 0.0 && t < tB - TIE * max(tB, 1.0)) { tB = t; kind = 2; idx = i; grp = ${BO} + g; }
      }
      if (mode == 2 && kind != 0) break;
    }

    // ---- you
    bool visibleLegs = mode == 0 && hop == 0 && uHideHead > 0.5;
    vec4 legs = uLegC - ro;
    float legDepth = clamp(dot(legs,rd),0.0,tB);
    vec4 missLeg = legs - rd*legDepth;
    float legBound = uLegR + padA + padB*max(legDepth,0.0);
    if (!(mode == 2 && kind != 0) && (!visibleLegs || dot(missLeg,missLeg) <= legBound*legBound)) {
      float b = dot(uPlC - ro, rd);
      vec2 hull = capSpan(ro, rd, uPlA, uPlB, uPlBR + (mode == 1 ? 0.3 : padA + padB * max(b, 0.0)));
      {
        float ta = max(hull.x, tMin), tb = min(hull.y, tB);
        if (ta < tb) {
          bool noHead = uHideHead > 0.5 && mode == 0 && hop == 0;   // (first person: head, body and arms are left out of the eye's view; they still cast a shadow, and show through a portal)
          if (mode == 1) {
            for (int s = uZero; s < 4; s++) aoD[s] = min(aoD[s], sdPlayer(ro + rd * AO_T[s], false));
          } else {
            // only from where the ray first enters one of the limbs (a little fattened) to where it leaves the last
            float pd = 0.03 + padA + padB * max(b, 0.0);
            vec2 sp = vec2(1e9, -1e9);
            for (int i = uZero; i < NCAP; i++) {
              if (noHead && (i < 6 || i == 12)) continue;      // your own eyes see only your legs
              vec2 cs = capSpan(ro, rd, uCapA[i], uCapB[i], uCapR[i] + pd);
              if (cs.x < cs.y) sp = vec2(min(sp.x, cs.x), max(sp.y, cs.y));
            }
            ta = max(ta, sp.x); tb = min(tb, sp.y);
            if (ta < tb) {
              float tt = ta, d = 0.0, ph = 1e9; bool hit = false;
              for (int s = uZero; s < 70; s++) {
                d = sdPlayer(ro + rd * tt, noHead);
                if (d < 0.0008 + epsB * tt) { hit = true; break; }
                if (mode == 2) { float y = d * d / (2.0 * ph), tc = tt - y; soft = min(soft, kSoft * (tc > 0.3 * tt ? sqrt(max(d * d - y * y, 0.0)) / tc : d / tt)); ph = d; }
                tt += d;
                if (tt > tb) break;
              }
              if (hit && tt < tB) { tB = tt; kind = 3; idx = 0; }
            }
          }
        }
      }
    }


    if (mode == 1) {
      // what the probe along the normal found: how much room there is round each of its four points
      occ = dot(clamp(aoD / AO_T, 0.0, 1.0), AO_W);
      if (dot(sN, uSun) <= 0.0) break;
      mode = 2; ro = sP + sN * 0.02; rd = uSun; tLim = SH_R; padA = 0.0; padB = 1.0 / SH_K; kSoft = SH_K;
      continue;
    }
    if (mode == 2) { shd = kind != 0 ? 0.0 : soft; break; }

    // ---- seeing: the face of a portal, if the ray reaches one before anything solid
    int pw = -1;
    for (int i = uZero; i < ${opt.portals ? "uCount.z" : "0"}; i++) {
      vec4 pc = dat(PT + 7 * i), pn = dat(PT + 7 * i + 1);
      float den = dot(rd, pn), s = dot(ro - pc, pn);
      if (den >= 0.0 || s < -0.002) continue;
      float t = max(-s / den, 0.0);
      if (t >= tB + 0.002) continue;
      vec4 rel = ro + rd * t - pc;
      float R = dat(PT + 7 * i + 6).x;
      if (dot(rel, rel) < R * R) { tB = t; pw = i; kind = 6; }
    }
    if (kind == 0) break;                    // nothing: sky
    if (hop == 0) { tFirst = tB; aDepth = tB; }
    sLen += tB;
    if (pw >= 0) {
      vec4 pc = dat(PT + 7 * pw), tail = dat(PT + 7 * pw + 6);
      vec3 pcol = tail.z < 0.5 ? vec3(0.25, 0.65, 1.0) : vec3(1.0, 0.60, 0.15);
      vec4 p = ro + rd * tB;
      // the face of a portal is a thin skin of light: rings running inward, brightest at the rim
      float rr = length(p - pc) / tail.x;
      float ring = 0.5 + 0.5 * sin(rr * 16.0 + uTime * 2.6 + 2.0 * n3(vec3(dot(p, uCamR), dot(p, uCamU), uTime * 0.2) * 3.0));
      float skin = 0.10 + 0.30 * rr * rr * rr + 0.10 * ring * rr;
      if (hop == 0) aId = ${f(ID_PORTAL)} + float(pw) * 0.25;
      veil = mix(veil, pcol, 0.5); veilK = max(veilK, skin); veilGlow = max(veilGlow, 0.25 + 0.55 * rr * rr * rr);
      if (hop == 2) { col = pcol; flat0 = true; bloom = 0.5; break; }
      mat4 PM = mat4(dat(PT + 7 * pw + 2), dat(PT + 7 * pw + 3), dat(PT + 7 * pw + 4), dat(PT + 7 * pw + 5));
      ro = dat(PT + 7 * int(tail.y + 0.5)) + PM * (p - pc);
      rd = PM * rd;
      ro += rd * 0.02;
      hop++;
      continue;
    }

    // ---- what it is, and which way it faces there
    vec4 p = ro + rd * tB, n = vec4(0.0, 0.0, 0.0, 1.0), q = p;
    float ne = 0.0012 + 0.0005 * tB;
    if (kind == 1) {
      vec4 c = dat(BX + 2 * idx), h = dat(BX + 2 * idx + 1);
      q = p - c;
      vec4 d = abs(q) - h, o = max(d, 0.0);
      if (dot(o, o) < 1e-9) o = vec4(greaterThanEqual(d, vec4(max4(d) - 1e-5)));     // on a face (or just inside): the face it is nearest
      n = normalize(o * (vec4(greaterThanEqual(q, vec4(0.0))) * 2.0 - 1.0));
      sBody = int(dat(BI + idx).x + 0.5);
    } else if (kind == 5) {
      vec4 c = dat(DN + 4 * idx), h = dat(DN + 4 * idx + 1), P = dat(DN + 4 * idx + 2);
      for (int k = uZero; k < 5; k++) n += SIMPLEX[k] * sdDuneSlab(p + ne * SIMPLEX[k], c.xyz, h.xyz, P.x, P.y, P.z, P.w);
      n = normalize(n - vec4(0.0, 0.0, 0.0, 1.0));
      q = p - vec4(c.xyz, P.x);
      sBody = int(dat(DN + 4 * idx + 3).x + 0.5);
    } else if (kind == 2) {
      vec4 c = dat(OD + 5 * idx), info = dat(OS + 4 * idx), P0 = dat(OS + 4 * idx + 2), P1 = dat(OS + 4 * idx + 3);
      mat4 M = mat4(dat(OD + 5 * idx + 1), dat(OD + 5 * idx + 2), dat(OD + 5 * idx + 3), dat(OD + 5 * idx + 4));
      int ty = int(info.y + 0.5);
      q = M * (p - c);
      vec4 nl = vec4(0.0);
      if (ty == 0) nl = q;
      else if (ty == 1 || ty == 13) {
        vec4 face = abs(q)-P0;
        nl = max(face,0.0);
        if (dot(nl,nl)<1e-9) nl = vec4(greaterThanEqual(face,vec4(max4(face)-1e-5)));
        nl *= sign(q);
      } else for (int k = uZero; k < 5; k++) nl += SIMPLEX[k] * sdShape(ty, q + ne * SIMPLEX[k], P0, P1);
      n = normalize(nl) * M;
      sBody = int(floor(info.z + 0.5));
    } else if (kind == 3) {
      for (int k = uZero; k < 5; k++) n += SIMPLEX[k] * sdPlayer(p + ne * SIMPLEX[k], false);
      n = normalize(n - vec4(0.0, 0.0, 0.0, 1.0));
      float hh, best = 1e9;
      for (int i = uZero; i < NCAP; i++) { float di = sdSeg(p, uCapA[i], uCapB[i], hh) - uCapR[i]; if (di < best) { best = di; sPart = float(i); } }
      sBody = -100;
    }
    sId = sBody >= 0 ? ${ID_BODY} + sBody : (sBody == -100 ? 4 : ${ID_RIM});
    if (sId == ${ID_RIM}) sPart = float(-1 - sBody);
    seen = true; sP = p; sN = n; sQ = q; sV = rd; sT = tB;
    if (hop == 0) { aId = float(sId); aN = 0.5 + 0.5 * dot(n, NPROJ); }
    selfKind = kind; selfIdx = idx; selfGrp = (kind == 1 || kind == 2) ? grp : -1;
    mode = 1; ro = p; rd = n; tLim = AO_T.w; padA = AO_T.w; padB = 0.0;
  }

  float skyGlow = 0.0;
  if (seen) {
    // ---- paint and light it
    vec3 base = vec3(0.8);
    float gloss = 0.0, glow = 0.0, sheen = 0.0;
    vec3 shTint = vec3(0.50, 0.46, 0.72);
    float dyeLimit = 0.30;
    bool soft3 = false;                          // rounded things take a darker edge, the way they were always drawn
    if (sBody >= 0) {
      vec4 m0 = dat(MT + 4 * sBody), m1 = dat(MT + 4 * sBody + 1), m2 = dat(MT + 4 * sBody + 2), m3 = dat(MT + 4 * sBody + 3);
      base = bodyColor(m0, m1, m2, m3, sP, sQ, sN, sT, gloss, glow, sheen);
      int look = int(m0.a + 0.5);
      if (look == 0) shTint = vec3(0.66, 0.52, 0.66);
      if (look < 5 || look == 6 || look == 9) dyeLimit = 0.88;
      soft3 = look == 9;
      // the goal pad: pulsing rings on whatever the beacon stands on (a 3-ball of surface,
      // so it only shows when the goal is in your slice)
      if (uGoalOn > 0.5 && dot(sN, uGoalUp) > 0.5) {
        float gd = distance(sP, uGoal);
        if (gd < 0.85) {
          dyeLimit = 0.30;
          float rg = step(0.45, fract(gd * 3.2 - uTime * 0.7)) * 0.85;
          base = mix(base, vec3(1.0, 0.82, 0.25), rg); glow = max(glow, 0.55 * rg);
        }
      }
    } else if (sId == 4) { base = playerColor(sP, int(sPart + 0.5)); soft3 = true; }
    else if (sId == ${ID_RIM}) {
      vec4 tail = dat(PT + 7 * int(sPart + 0.5) + 6);
      base = tail.z < 0.5 ? vec3(0.25, 0.65, 1.0) : vec3(1.0, 0.60, 0.15);
      base = mix(base, vec3(1.0), 0.25 + 0.25 * sin(uTime * 3.0 + dot(sQ.xyz, vec3(7.0, 5.0, 3.0))));
      glow = 0.9;
    }

    float stars = uSkyP.y;
    vec3 sunC = sunColor();
    float ndl = dot(sN, uSun), ndv = max(dot(sN, -sV), 0.0);
    float lit = smoothstep(0.0, 0.16, ndl) * smoothstep(0.02, 0.92, shd);
    float full = smoothstep(0.34, 0.70, ndl) * lit;
    float upw = uSkyP.w > 0.5 ? 0.6 : 0.5 + 0.5 * sN.w;
    // shade is the colour of the sky overhead; light is the colour of the sun
    vec3 shade = mix(shTint, shTint * (0.55 + uSkyZ * 0.9), 0.35 + 0.30 * stars);
    vec3 tone = mix(shade, mix(vec3(0.86, 0.83, 0.86), sunC, 0.10), lit);
    tone = mix(tone, mix(vec3(1.05), sunC * 1.07, 0.6), full);
    tone += (mix(vec3(0.05, 0.045, 0.035), uSkyZ * 0.16 + 0.03, upw)) * (1.0 - 0.5 * lit);
    float ao = smoothstep(0.0, 1.0, occ);
    tone *= mix(vec3(0.50, 0.46, 0.66), vec3(1.0), 0.25 + 0.75 * ao);
    col = base * tone;
    if (uStar.w > -1e8) {
      // the level's own star warms whatever faces it
      vec4 ts = uStar - sP; float ds = length(ts);
      col += base * vec3(1.0, 0.62, 0.28) * max(dot(sN, ts / ds), 0.0) * 0.55 / (1.0 + ds * ds / (uStarR * uStarR * 30.0));
    }
    // a rim of sky light where the surface turns away from you
    float fr = 1.0 - ndv, fr2 = fr * fr;
    col += mix(uSkyH, sunC, 0.4 * lit) * mix(base, vec3(1.0), 0.22) * fr2 * fr * 0.64 * (0.35 + 0.65 * upw) * (0.4 + 0.6 * ao);
    if (uDream > 0.0) {
      float depth = log2(1.0+sT);
      float phase = depth*1.65 + 0.17*sin(dot(sP,vec4(0.7,0.9,0.4,0.3))) - uTime*0.12;
      float contour = 1.0-smoothstep(0.035,0.14,abs(fract(phase)-0.5));
      float amount = uDream*dyeLimit*(0.12+0.33*fr2+0.55*contour*uDream);
      if (uDream > 0.29) amount *= 0.30+0.70*smoothstep(0.65,1.0,uDream);
      col = mix(col,spectrum(uTime/18.0+phase*0.18+ndv*0.7)*(0.55+0.55*max(col.r,max(col.g,col.b))),amount);
    }
    if (soft3) col *= 1.0 - 0.16 * smoothstep(0.78, 0.90, fr);
    if (sheen > 0.0) {
      // glancing, it mirrors the air
      vec4 rf = reflect(sV, sN);
      col = mix(col, airColor(rf) * mix(vec3(1.0), base, 0.35), sheen * (0.04 + 0.96 * fr2 * fr2 * fr) * (0.5 + 0.5 * ao));
    }
    if (gloss > 0.0) {
      float nh = max(dot(sN, normalize(uSun - sV)), 0.0);
      float sp = pow(nh, 56.0);
      col += sunC * (smoothstep(0.42, 0.58, sp) * 0.60 + 0.25 * pow(nh, 14.0)) * gloss * lit;
      bloom = max(bloom, smoothstep(0.42, 0.58, sp) * gloss * lit * 0.5);
    }
    col = mix(col, base * (1.0 + 0.25 * glow), glow);
    bloom = max(bloom, glow * 0.85);
    // distance takes the colour of the air, and of the sun when you look toward it
    float fog = 1.0 - exp(-sLen * uSkyP.x);
    float sv = max(dot(sV, uSun), 0.0), sv2 = sv * sv;
    vec3 fogC = mix(uFogC, uSkyH, 0.26 * (1.0 - stars)) + sunC * 0.30 * sv2 * sv2 * sv2 * (1.0 - 0.6 * stars);
    col = mix(col, fogC, fog);
    bloom *= 1.0 - fog;
  } else if (!flat0) {
    col = sky(rd, ro, skyGlow);
    bloom = skyGlow;
  }
  col = mix(col, veil, veilK);
  bloom = max(bloom, veilGlow * veilK * 2.0);

  // ---- things of light, drawn over the picture from where the eye is
  ro = uCamPos; rd = vd;
  float tHit = tFirst;                           // how far the eye ray went before the first thing it met
  float id = aId, depth = aDepth, nproj = aN;


  // gravity wells: a dark core with a bright ring of infalling light
  for (int i = uZero; i < uWells; i++) {
    vec4 oc = dat(WL + 2 * i) - ro;
    float b = dot(oc, rd);
    if (b < 0.0 || (tHit >= 0.0 && b > tHit)) continue;
    float dm = sqrt(max(dot(oc, oc) - b * b, 0.0));
    float R = dat(WL + 2 * i + 1).x;
    float sw = 0.5 + 0.5 * sin(atan(dot(oc, uCamU), dot(oc, uCamR)) * 3.0 + dm * 6.0 / R - uTime * 2.5);
    col = mix(col, vec3(0.03, 0.0, 0.08), smoothstep(R, R * 0.7, dm));
    float ringL = exp(-abs(dm - R * 1.25) * 5.0 / R) * (0.35 + 0.45 * sw);
    col += vec3(0.75, 0.45, 1.0) * ringL;
    col += vec3(0.30, 0.20, 0.55) * exp(-dm * 0.9 / R) * 0.35;
    bloom = max(bloom * (1.0 - smoothstep(R, R * 0.7, dm)), ringL * 0.8);
  }

  for (int i=0; i<${opt.lensCount || 0}; i++) {
    vec4 centre = uLensPos[i]-ro;
    float t = dot(centre,rd), r = uLensR[i];
    if (t <= 0. || (tHit >= 0. && tHit < t-.15*r)) continue;
    float impact = length(centre-t*rd) / r;
    float rim = exp(-85.*abs(impact-1.012));
    col += rim*vec3(1.0,.82,.56);
    bloom = max(bloom,rim);
  }
  // the level's star: its light spills well past its edge
  if (uStar.w > -1e8) {
    vec4 oc = uStar - ro;
    float b = dot(oc, rd);
    if (b > 0.0) {
      float dm = sqrt(max(dot(oc, oc) - b * b, 0.0));
      float hid = (tHit >= 0.0 && b - uStarR > tHit) ? 0.25 : 1.0;      // something stands in front of it
      float x = max(dm - uStarR, 0.0) / uStarR;
      // Thin luminous dust sheet. Its far side appears again in two curved
      // images around the limb. Grain turns differentially across its radius.
      vec4 normal = vec4(.2,.31,.16,.915);
      float denom = dot(rd,normal);
      float td = dot(oc,normal)/(abs(denom)>.001 ? denom : .001);
      vec4 discPos = (td*rd-oc)/uStarR;
      float rho = length(discPos);
      float direct = smoothstep(1.08,1.25,rho)*(1.-smoothstep(2.,2.55,rho));
      if (td < 0. || (tHit >= 0. && td > tHit)) direct=0.;
      vec4 limb = (rd*b-oc)/uStarR;
      float latitude = dot(limb,normal);
      float arc = exp(-20.*abs(length(limb)-1.10-.12*abs(latitude))) * smoothstep(.12,.72,abs(latitude))*hid;
      float swirl = .75+.25*sin(21.*rho + 5.*atan(discPos.y+.001,discPos.x+.001)-uTime/max(.3,rho));
      float dust = (direct*swirl + .85*arc)*(.86+.14*hash4(floor(limb*200.)));
      col += vec3(1.15,.65,.27)*dust;
      bloom = max(bloom,dust);
      float ang = atan(dot(oc, uCamU), dot(oc, uCamR));
      float rays = 0.75 + 0.25 * sin(ang * 9.0 + uTime * 0.35) * sin(ang * 4.0 - uTime * 0.22);
      float cor = (0.75 * exp(-x * 3.2) + 0.40 * exp(-x * 0.9) * rays) * hid;
      col += vec3(1.0, 0.64, 0.24) * cor;
      bloom = max(bloom, 0.95 * exp(-x * 3.2) * hid);
    }
  }

  // the shard: a soft gold halo, and glints that come and go round it
  if (uShardOn > 0.5) {
    vec4 oc = uShard - ro;
    float b = dot(oc, rd), side = dot(oc, uCamA);
    if (b > 0.0 && abs(side) < 0.5 && (tHit < 0.0 || b < tHit + 0.6)) {
      vec2 d2 = vec2(dot(oc, uCamR), dot(oc, uCamU)) - b * vec2(dot(rd, uCamR), dot(rd, uCamU));
      float dm = length(d2), near = 1.0 - abs(side) / 0.5;
      float halo = exp(-dm * dm * 3.5) * 0.22 * near;
      float gl = 0.0;
      for (int k = uZero; k < 5; k++) {
        float fk = float(k), ph = uTime * (0.55 + 0.13 * fk) + fk * 2.4, cyc = fract(ph * 0.5);
        float seed = floor(ph * 0.5) * 7.0 + fk * 13.0;
        vec2 at = (vec2(fract(sin(seed * 12.9898) * 43758.5453), fract(sin(seed * 78.233) * 43758.5453)) - 0.5) * 1.5;
        vec2 dd = abs(d2 - at);
        float life = sin(cyc * 3.14159);
        gl += (exp(-dd.x * 9.0 - dd.y * 110.0) + exp(-dd.y * 9.0 - dd.x * 110.0) + 0.6 * exp(-dot(dd, dd) * 500.0)) * life * life;
      }
      col += vec3(1.0, 0.86, 0.40) * (halo + gl * 0.8 * near);
      bloom = max(bloom, clamp(halo * 1.5 + gl * 0.8 * near, 0.0, 1.0));
    }
  }

  // The goal beacon: a column of light standing up from the goal. Its foot is slid along the
  // hidden axis into the slice, so you can see where it is from anywhere: gold when it really
  // is in your slice, cyan / magenta when it is beside it (turn J / O to bring it in).
  if (uGoalOn > 0.5) {
    const float BH = 12.0;
    float ga = dot(uGoal - ro, uCamA);
    vec4 gp = uGoal - uCamA * ga;
    vec4 ax = normalize(uGoalUp - uCamA * dot(uGoalUp, uCamA) + uCamA * 1e-5);
    vec4 w0 = ro - gp;
    float b = dot(rd, ax), dd = dot(rd, w0), e0 = dot(ax, w0);
    float s = clamp((e0 - b * dd) / max(1.0 - b * b, 1e-4), 0.0, BH);   // height of closest approach
    vec4 q = gp + ax * s;
    float tc = dot(q - ro, rd);
    if (tc > 0.0 && (tHit < 0.0 || tc < tHit)) {
      float dist = length(ro + rd * tc - q);
      float fade = (1.0 - s / BH); fade = 0.25 + 0.75 * fade * fade;
      float core = smoothstep(0.24, 0.13, dist);
      if (abs(ga) < 0.55) {
        // motes of light climb it, and it breathes
        float pulse = 0.80 + 0.20 * sin(uTime * 3.0 - s * 2.0);
        float mote = smoothstep(0.75, 1.0, sin(s * 5.0 - uTime * 4.0 + 6.0 * hash4(vec4(floor(s * 0.8 - uTime * 0.64), 1.0, 2.0, 3.0))));
        float air = exp(-dist * dist * 5.0) * 0.50 + exp(-dist * 1.6) * 0.14;
        float k = clamp(core * (0.78 * pulse + 0.22 * mote) + air, 0.0, 1.0) * fade;
        col = mix(col, mix(vec3(1.0, 0.84, 0.30), vec3(1.0, 0.97, 0.80), core * 0.6), k);
        bloom = max(bloom, k * 0.9);
      } else {
        // beside the slice: the same column, but only a hatched ghost of it, in the colour of the turn that brings it in
        vec3 gc = ga > 0.0 ? vec3(1.0, 0.32, 0.80) : vec3(0.18, 0.88, 0.98);
        float hatch = step(0.5, fract(s * 2.2 - uTime * 0.9));
        float k = (core * (0.30 + 0.55 * hatch) + exp(-dist * dist * 6.0) * 0.22) * fade;
        col = mix(col, gc, clamp(k, 0.0, 1.0));
        bloom = max(bloom, k * 0.45);
      }
    }
  }


  // bright things roll off toward white instead of clipping
  col = mix(col, 1.0 - exp(-(col - 0.82) / 0.18) * 0.18, step(vec3(0.82), col));
  oCol = vec4(col, clamp(bloom, 0.0, 1.0));
  float z = clamp(log2(1.0 + depth) / log2(61.0), 0.0, 1.0);
  float zi = floor(z * 65535.0 + 0.5);
  oAux = vec4(id / 255.0, floor(zi / 256.0) / 255.0, mod(zi, 256.0) / 255.0, nproj);
}`;
  }

  // ------------------------------------------------------------------ the tiles pass
  // One pixel for every TILE x TILE patch of the screen: which groups of bodies can a ray through
  // that patch meet at all? A group can if its bounds cross the slice (the 3-space the rays lie in)
  // and lie on the inner side of each of the four planes round the patch's rays. The answer is one
  // bit a group, and the scene shader skips the rest without looking at them.
  const TILES = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location = 0) out uvec4 oMask;
uniform sampler2D uData;
uniform vec2 uRes;             // size of the scene, in pixels
uniform float uPix;
uniform int uZero;
uniform vec4 uCamPos, uCamF, uCamR, uCamU, uCamA;
uniform float uFocal;
uniform ivec4 uCount;
const int OG = ${LAY.OG}, BG = ${LAY.BG};
vec4 dat(int i){ return texelFetch(uData, ivec2(i & ${TW - 1}, i >> ${Math.log2(TW)}), 0); }
vec4 nL, nR, nB, nT;
bool reach(vec4 c, vec4 h){
  c -= uCamPos;
  h += 0.002 + 0.53 * uPix * (length(c) + length(h));      // as much as the scene shader fattens things at that distance
  return abs(dot(c, uCamA)) <= dot(abs(uCamA), h) && dot(c, uCamF) + dot(abs(uCamF), h) >= 0.0
      && dot(c, nL) + dot(abs(nL), h) >= 0.0 && dot(c, nR) + dot(abs(nR), h) >= 0.0
      && dot(c, nB) + dot(abs(nB), h) >= 0.0 && dot(c, nT) + dot(abs(nT), h) >= 0.0;
}
void main(){
  // the patch, and a pixel and a half more all round
  vec2 lo = floor(gl_FragCoord.xy) * ${f(TILE)} - 1.5, hi = lo + ${f(TILE + 3)};
  vec2 u0 = (lo * 2.0 - uRes) / uRes.y, u1 = (hi * 2.0 - uRes) / uRes.y;
  nL = uCamR * uFocal - uCamF * u0.x; nR = uCamF * u1.x - uCamR * uFocal;
  nB = uCamU * uFocal - uCamF * u0.y; nT = uCamF * u1.y - uCamU * uFocal;
  uvec4 m = uvec4(0u);
  for (int g = uZero; g < uCount.x; g++) if (reach(dat(BG + 3 * g), dat(BG + 3 * g + 1))) m[g >> 5] |= 1u << uint(g & 31);
  for (int g = uZero; g < uCount.y; g++) if (reach(dat(OG + 2 * g), dat(OG + 2 * g + 1))) m.w |= 1u << uint(g);
  oMask = m;
}`;

  // ------------------------------------------------------------------ after the scene
  const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;
  const UTIL = `
float h21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

  // Bloom, going down: each step halves the picture. The first one keeps only what glows.
  const DOWN = HEAD + `
uniform sampler2D uSrc;
uniform vec2 uTexel;          // one texel of the source
uniform vec2 uSize;           // size of what is being drawn
uniform float uFirst;
vec3 tap(vec2 uv){ vec4 c = texture(uSrc, uv); return uFirst > 0.5 ? c.rgb * c.a * c.a : c.rgb; }
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = tap(uv) * 4.0;
  c += tap(uv + vec2(-1.0, -1.0) * uTexel) + tap(uv + vec2(1.0, -1.0) * uTexel) + tap(uv + vec2(-1.0, 1.0) * uTexel) + tap(uv + vec2(1.0, 1.0) * uTexel);
  o = vec4(c * 0.125, 1.0);
}`;
  // ... and coming back up, each step blended into the one above it.
  const UP = HEAD + `
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform vec2 uSize;
void main(){
  vec2 uv = gl_FragCoord.xy / uSize;
  // Four bilinear lobes spread the coarse levels without a hard cross-shaped halo.
  vec2 d = 0.92 * uTexel;
  vec3 c = texture(uSrc, uv + d).rgb + texture(uSrc, uv - d).rgb
         + texture(uSrc, uv + vec2(d.x, -d.y)).rgb + texture(uSrc, uv + vec2(-d.x, d.y)).rgb;
  o = vec4(c * 0.25, 1.0);
}`;

  // Ink the outlines, add the bloom, grade. Runs at the scene's own resolution; writes luma to
  // alpha for the edge smoothing that follows.
  const COMP = HEAD + UTIL + `
uniform sampler2D uCol;
uniform sampler2D uAux;
uniform sampler2D uBloom;
uniform vec2 uLow, uOut;
uniform float uTime, uDream;
uniform int uRings;           // width of a line, in pixels (1 to 3)
uniform float uMass;
uniform float uWarm;          // 0 space .. 1 meadow: how warm the light is graded

float dz(vec4 a){ return (a.g * 255.0 * 256.0 + a.b * 255.0) / 65535.0; }
float max4(vec4 v){ return max(max(v.x, v.y), max(v.z, v.w)); }

void main(){
  vec2 px = 1.0 / uLow;
  vec2 uv = gl_FragCoord.xy * px;

  // hand-drawn "boil": patches of the drawing sit a pixel off, differently 8 times a second.
  // (Whole pixels, so nothing is blurred.)
  float bt = floor(uTime * 8.0);
  vec2 wob = vec2(vnoise(uv * vec2(13.0, 8.0) + bt * 7.31), vnoise(uv * vec2(13.0, 8.0) + 41.7 + bt * 3.17)) - 0.5;
  uv += floor(wob * (2.4 + 1.2*uDream) * float(uRings) + 0.5) * px;

  vec3 col = texture(uCol, uv).rgb;

  if (uDream > 0.0) {
    vec2 edge = uv*2.0-1.0;
    vec2 shift = edge * dot(edge,edge) * (0.85*uDream) / uOut;
    col.r = texture(uCol, uv + shift).r;
    col.b = texture(uCol, uv - shift).b;
  }
  // rotoscope: the light falls part of the way into soft-edged bands of flat paint
  float pl = dot(col, vec3(0.30, 0.59, 0.11)), pb = pl * 7.0;
  col *= mix(1.0, (floor(pb) + smoothstep(0.30, 0.70, fract(pb))) / 7.0 / max(pl, 1e-3), 0.30);

  // Ink, from where id, depth or facing jumps. A line is drawn on the far side of an edge,
  // so a thin thing keeps every pixel it has, and thins out with distance; round a sliver it
  // is drawn paler, or the sliver would be all ink.
  vec4 aC = texture(uAux, uv);
  float zC = dz(aC), e = 0.0, sliver = 0.0, crease = 0.0, zNear = zC;
  for (int k = 1; k <= 3; k++) {
    if (k > uRings) break;
    vec2 d = px * float(k);
    vec4 aL = texture(uAux, uv - vec2(d.x, 0.0)), aR = texture(uAux, uv + vec2(d.x, 0.0));
    vec4 aD = texture(uAux, uv - vec2(0.0, d.y)), aU = texture(uAux, uv + vec2(0.0, d.y));
    vec4 zN = vec4(dz(aL), dz(aR), dz(aD), dz(aU)), idN = vec4(aL.r, aR.r, aD.r, aU.r);
    vec4 idE = step(vec4(0.5 / 255.0), abs(idN - aC.r));
    vec4 zE = smoothstep(vec4(0.010), vec4(0.022), abs(zN - zC));
    // which of the two is behind? (where they are as far as each other, the one with the lower id takes the line)
    vec4 behind = max(step(zN, vec4(zC - 0.00004)), step(abs(zN - zC), vec4(0.00004)) * step(aC.r + 0.5 / 255.0, idN));
    vec4 sil = max(idE, zE) * behind;
    float ek = max4(sil);
    if (ek > e) { e = ek; zNear = min(zC, min(min(zN.x, zN.y), min(zN.z, zN.w))); }
    if (k == 1) {
      // a crease: same thing, same distance, different facing. From one side only, so the line is one pixel wide
      vec2 cr = smoothstep(vec2(0.16), vec2(0.26), abs(vec2(aR.a, aU.a) - aC.a)) * (1.0 - max(idE.yw, zE.yw));
      crease = max(cr.x, cr.y);
      // is the thing casting this line only a pixel or two across?
      if (ek > 0.0) {
        vec2 d2 = px * 3.0;
        vec4 far = vec4(texture(uAux, uv - vec2(d2.x, 0.0)).r, texture(uAux, uv + vec2(d2.x, 0.0)).r, texture(uAux, uv - vec2(0.0, d2.y)).r, texture(uAux, uv + vec2(0.0, d2.y)).r);
        sliver = max4(sil * step(vec4(0.5 / 255.0), abs(far - idN)));
      }
    }
  }
  float dist = exp2(zNear * 5.93074) - 1.0;                       // metres (see the scene shader)
  float w = mix(0.97, 0.48, smoothstep(10.0, 48.0, dist));
  e = max(e * mix(1.0, 0.55, sliver), crease * 0.90) * w;
  vec3 ink = vec3(0.17, 0.11, 0.20);
  if (uDream > 0.0) ink += uDream * (vec3(0.16,0.105,0.195) * cos(vec3(0.0,2.1,4.2)+0.22*uTime));
  col = mix(col, mix(ink, col * 0.30, 0.25), e);

  // bloom: screened on, so that it brightens without flattening
  vec3 bl = texture(uBloom, uv).rgb * (1.5 + .35*uMass);
  col = 1.0 - (1.0 - col) * (1.0 - clamp(bl, 0.0, 1.0) * 0.80);
  col += bl * 0.10;

  // grade: a gentle S, cool shadows and warm lights, a touch more colour
  float lum = dot(col, vec3(0.30, 0.59, 0.11));
  col = mix(vec3(lum), col, 1.07);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22 + .12*uMass);
  col *= mix(vec3(0.97, 0.98, 1.06), mix(vec3(1.0, 1.0, 1.02), vec3(1.05, 1.01, 0.95), uWarm), smoothstep(0.10, 0.80, lum));
  if (uDream > 0.0) {
    float phase = sin(uTime*0.23);
    col += uDream * (0.12*phase*(col.gbr-col.brg) + 0.18*(col-vec3(lum)));
    col += uDream * mix(vec3(0.034,0.018,0.060), vec3(0.044,0.018,-0.012),lum);
  }
  col = clamp(col, 0.0, 1.0);
  o = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}`;

  // What every picture gets last, at the size of the screen.
  const FINISH = `
uniform float uTime, uDream;
uniform float uDim;
uniform float uMass;
uniform vec2 uOut;
vec3 finish(vec3 col){
  // fine grain (12 fps) and blotchy paper, both light
  float gt = floor(uTime * 12.0);
  float g = h21(gl_FragCoord.xy + gt * 17.13) - 0.5;
  float lum = dot(col, vec3(0.3, 0.6, 0.1));
  if (uDream > 0.0) {
    float clump = h21(floor(gl_FragCoord.xy / 2.5) + gt*11.7) - 0.5;
    g += uDream * (1.6*g + 2.25*clump);
    col = mix(col,floor(col*15.0+0.5)/15.0,0.62*uDream*uDream);
    col += vec3(clump, -clump, g*0.3) * (0.016*uDream*uDream);
  }
  col += g * (mix(0.050, 0.022, lum) + .038*uMass);
  col *= 0.975 + 0.05 * vnoise(gl_FragCoord.xy * 0.012 + 3.0);
  // vignette, damage flash, pause dim
  vec2 vc = gl_FragCoord.xy / uOut - 0.5;
  float vig = dot(vc, vc);
  col *= 1.0 - 0.50 * vig * (0.6 + 0.8 * vig);
  col = mix(col, vec3(0.20, 0.14, 0.24), uDim);
  return col;
}`;

  // Smooth the stair-steps (after the ink, so the lines are smoothed too). The luma is in alpha.
  // With uLast it is the last pass and finishes the picture; otherwise the scaler follows.
  const AA = HEAD + UTIL + FINISH + `
uniform sampler2D uSrc;
uniform vec2 uLow;
uniform float uLast;
void main(){
  vec2 px = 1.0 / uLow, uv = gl_FragCoord.xy * px;
  vec4 m = texture(uSrc, uv);
  float lN = texture(uSrc, uv + vec2(0.0, px.y)).a, lS = texture(uSrc, uv - vec2(0.0, px.y)).a;
  float lE = texture(uSrc, uv + vec2(px.x, 0.0)).a, lW = texture(uSrc, uv - vec2(px.x, 0.0)).a;
  float lo = min(m.a, min(min(lN, lS), min(lE, lW))), hi = max(m.a, max(max(lN, lS), max(lE, lW)));
  float range = hi - lo;
  vec3 col = m.rgb;
  if (range > max(0.035, hi * 0.11)) {
    float lNE = texture(uSrc, uv + px).a, lSW = texture(uSrc, uv - px).a;
    float lNW = texture(uSrc, uv + vec2(-px.x, px.y)).a, lSE = texture(uSrc, uv + vec2(px.x, -px.y)).a;
    float eh = abs(lNW + lNE - 2.0 * lN) + 2.0 * abs(lW + lE - 2.0 * m.a) + abs(lSW + lSE - 2.0 * lS);
    float ev = abs(lNW + lSW - 2.0 * lW) + 2.0 * abs(lN + lS - 2.0 * m.a) + abs(lNE + lSE - 2.0 * lE);
    bool horz = ev >= eh;                                    // the edge runs along x
    float l1 = horz ? lS : lW, l2 = horz ? lN : lE;
    float g1 = l1 - m.a, g2 = l2 - m.a;
    bool first = abs(g1) >= abs(g2);
    float grad = 0.25 * max(abs(g1), abs(g2));
    float stepLen = horz ? px.y : px.x;
    float lAvg = first ? 0.5 * (l1 + m.a) : 0.5 * (l2 + m.a);
    if (first) stepLen = -stepLen;
    vec2 cur = uv;
    if (horz) cur.y += stepLen * 0.5; else cur.x += stepLen * 0.5;
    vec2 off = horz ? vec2(px.x, 0.0) : vec2(0.0, px.y);
    // walk both ways along the edge to where it ends
    vec2 p1 = cur - off, p2 = cur + off;
    float e1 = texture(uSrc, p1).a - lAvg, e2 = texture(uSrc, p2).a - lAvg;
    bool r1 = abs(e1) >= grad, r2 = abs(e2) >= grad;
    for (int i = 0; i < 7; i++) {
      if (r1 && r2) break;
      float sp = i < 2 ? 1.5 : (i < 5 ? 2.0 : 4.0);
      if (!r1) { p1 -= off * sp; e1 = texture(uSrc, p1).a - lAvg; r1 = abs(e1) >= grad; }
      if (!r2) { p2 += off * sp; e2 = texture(uSrc, p2).a - lAvg; r2 = abs(e2) >= grad; }
    }
    float d1 = horz ? uv.x - p1.x : uv.y - p1.y, d2 = horz ? p2.x - uv.x : p2.y - uv.y;
    bool near1 = d1 < d2;
    float dmin = min(d1, d2), span = d1 + d2;
    bool good = ((near1 ? e1 : e2) < 0.0) != (m.a - lAvg < 0.0);
    float pixOff = good ? 0.5 - dmin / span : 0.0;
    // a lone pixel or a hairline is only softened a little, so thin lines stay crisp
    float lAll = (2.0 * (lN + lS + lE + lW) + lNE + lNW + lSE + lSW) / 12.0;
    float sub = smoothstep(0.0, 1.0, clamp(abs(lAll - m.a) / range, 0.0, 1.0));
    pixOff = max(pixOff, sub * sub * 0.35);
    vec2 fuv = uv;
    if (horz) fuv.y += pixOff * stepLen; else fuv.x += pixOff * stepLen;
    col = texture(uSrc, fuv).rgb;
  }
  o = vec4(uLast > 0.5 ? finish(col) : col, 1.0);
}`;

  // Below native resolution: scale up with a sharp (Catmull-Rom) filter that follows edges, then
  // put back the crispness scaling loses, without ringing; and finish the picture.
  const SCALE = HEAD + UTIL + FINISH + `
uniform sampler2D uSrc;
uniform vec2 uLow;
uniform float uSharp;
vec3 bicubic(vec2 uv){
  vec2 p = uv * uLow - 0.5, i = floor(p), f = p - i;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, t0 = (i - 0.5) / uLow, t3 = (i + 2.5) / uLow, t12 = (i + 0.5 + w2 / w12) / uLow;
  vec3 c = texture(uSrc, vec2(t12.x, t0.y)).rgb * (w12.x * w0.y) + texture(uSrc, vec2(t0.x, t12.y)).rgb * (w0.x * w12.y)
         + texture(uSrc, t12).rgb * (w12.x * w12.y) + texture(uSrc, vec2(t3.x, t12.y)).rgb * (w3.x * w12.y) + texture(uSrc, vec2(t12.x, t3.y)).rgb * (w12.x * w3.y);
  return c / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uOut, px = 1.0 / uLow;
  vec3 c = bicubic(uv);
  // the four nearest source pixels bound what this one may be, which stops halos at ink lines
  vec3 a = texture(uSrc, uv + vec2(-0.5, -0.5) * px).rgb, b = texture(uSrc, uv + vec2(0.5, -0.5) * px).rgb;
  vec3 d = texture(uSrc, uv + vec2(-0.5, 0.5) * px).rgb, e = texture(uSrc, uv + vec2(0.5, 0.5) * px).rgb;
  vec3 mn = min(min(a, b), min(d, e)), mx = max(max(a, b), max(d, e));
  vec3 blur = 0.25 * (a + b + d + e);
  c = clamp(c + (c - blur) * uSharp, mn, mx);
  o = vec4(finish(c), 1.0);
}`;

  /** The scene program of a level that brings no shapes of its own (most of them share it). */
  const base = () => fragment({ glsl: '', custom: [], combat: false });

  return { VERT, TILES, DOWN, UP, COMP, AA, SCALE, scene, base, NCAP, TILE };
})();
