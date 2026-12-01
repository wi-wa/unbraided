'use strict';
/* GLSL for the 4D renderer, generated for the level currently loaded in World.

   The picture is a true 3D cross-section of the 4D scene: every pixel is a ray in R^4 with
   direction  F*focal + R*u + U*v  (the camera's hidden axis A has coefficient 0),
   sphere-traced through 4D signed distance fields. Normals, lighting and shadows are all
   computed with 4-vectors. A ray that enters a portal carries on from its partner.

   Pass 1 renders colour + an aux buffer (id / depth / normal) at low resolution; pass 2
   inks outlines, adds grain and upscales. */

const Shaders = (function () {
  const f = (x) => (+x).toFixed(5);
  const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;
  const v4 = (a) => `vec4(${f(a[0])},${f(a[1])},${f(a[2])},${f(a[3])})`;
  const m4 = (m) => `mat4(${Array.from(m).map(f).join(',')})`;

  const NCAP = 13, NMON = 8, NBOLT = 6, NPOOF = 4;
  // Surface ids written to the aux buffer: 0 sky, 4 player, 5 bolt, 6 portal, 7 portal rim,
  // then one per monster slot, then one per body. They must stay below 256.
  const ID_PORTAL = 6, ID_RIM = 7, ID_MONSTER = 10, ID_BODY = 20, MAX_BODIES = 230;

  const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  function scene() {
    const W = World, D = W.DUNE, T = W.theme, B = W.bounds;
    const bodies = W.bodies, NB = bodies.length, ND = W.dyn.length, PT = W.portals, NPT = PT.length;
    const cons = W.consoles, NCON = cons.length, NSW = W.plates.length;
    const freeWells = W.wells.filter((w) => !w.body), NW = freeWells.length;
    if (NB < 1 || NB > MAX_BODIES) throw new Error(`a level needs between 1 and ${MAX_BODIES} bodies (has ${NB})`);
    // culling masks: one bit per curved, tilted or moving body, in two 32-bit words
    const hit = (i) => (i < 32 ? `(gMS.x & ${2 ** i}u) != 0u` : `(gMS.y & ${2 ** (i - 32)}u) != 0u`);
    const mark = (i) => (i < 32 ? `m.x |= ${2 ** i}u` : `m.y |= ${2 ** (i - 32)}u`);

    // --- one distance expression per body
    const centre = (b) => (b.dyn >= 0 ? `uDynC[${b.dyn}]` : v4(b.c0));
    const local = (b) => (b.dyn >= 0 ? `uDynM[${b.dyn}] * (p - uDynC[${b.dyn}])`
      : (b.identity ? `p - ${v4(b.c0)}` : `${m4(b.M)} * (p - ${v4(b.c0)})`));
    const expr = (b) => (b.shape === 'dune'
      ? `sdDuneSlab(p, ${v3(b.c0)}, ${v3(b.P)}, ${f(b.P[3])}, ${f(b.P[4])}, ${f(b.P[5])}, ${f(b.P[6])})`
      : b.S.gl(b.P));
    const solid = bodies.filter((b) => b.solid);
    const mapLines = solid.map((b) => (b.terrain
      ? `  { vec4 q = ${local(b)}; d = min(d, ${expr(b)}); }`
      : `  if (${hit(b.obj)}) { vec4 q = ${local(b)}; d = min(d, ${expr(b)}); }`)).join('\n');
    const idLines = solid.map((b) => {
      const body = `{ vec4 q = ${local(b)}; float dd = ${expr(b)}; if (dd < d) { d = dd; gId = ${ID_BODY + b.index}; gLoc = q; } }`;
      return b.terrain ? `  ${body}` : `  if (${hit(b.obj)}) ${body}`;
    }).join('\n');
    const maskLines = solid.filter((b) => !b.terrain).map((b) =>
      `  oc = ${centre(b)} - ro; b = dot(oc, rd); if (dot(oc, oc) - b * b < ${f(b.br * b.br)} && b > ${f(-b.br)}) ${mark(b.obj)};`).join('\n');

    // --- portals: rims are ordinary geometry, the faces are handled by the marcher
    const rimLines = PT.map((e, i) =>
      `  { vec4 rel = p - PT_C[${i}]; float s = dot(rel, PT_N[${i}]); d = min(d, length(vec2(length(rel - PT_N[${i}] * s) - PT_R[${i}], s)) - 0.07); }`).join('\n');
    const portalDecl = NPT ? `
#define NPT ${NPT}
const vec4 PT_C[NPT] = vec4[NPT](${PT.map((e) => v4(e.c)).join(',')});
${PT.some((e) => e.panel) ? `uniform vec4 uPtN[NPT];
uniform mat4 uPtM[NPT];
#define PT_N uPtN
#define PT_M uPtM` : `const vec4 PT_N[NPT] = vec4[NPT](${PT.map((e) => v4(e.n)).join(',')});`}
const float PT_R[NPT] = float[NPT](${PT.map((e) => f(e.r)).join(',')});
const int PT_O[NPT] = int[NPT](${PT.map((e) => e.other).join(',')});
${PT.some((e) => e.panel) ? '' : `const mat4 PT_M[NPT] = mat4[NPT](${PT.map((e) => m4(e.map)).join(',')});`}
// distance to the nearest portal face this ray could walk into (from in front, heading in)
float sdPortals(vec4 p, vec4 rd, out int which){
  float d = 1e9; which = -1;
  for (int i = 0; i < NPT; i++) {
    vec4 rel = p - PT_C[i];
    float s = dot(rel, PT_N[i]);
    if (s < -0.002 || dot(rd, PT_N[i]) >= 0.0) continue;
    float dd = length(vec2(max(length(rel - PT_N[i] * s) - PT_R[i], 0.0), s));
    if (dd < d) { d = dd; which = i; }
  }
  return d;
}
float sdRims(vec4 p){
  float d = 1e9;
${rimLines}
  return d;
}` : '';

    // --- what lies below the level, by zone
    const below = [
      // 0: a meadow, close underneath
      `    float t = (ro.w - (${f(B.lo[3] - T.below)})) / max(-e, 0.02);
    vec3 g = ro.xyz + rd.xyz * t;
    float fld = hash4(vec4(floor(g / 7.0), 3.0));
    vec3 gr = mix(vec3(0.42, 0.70, 0.33), vec3(0.56, 0.78, 0.36), fld);
    vec3 cell = floor(g * 0.9);
    float fl = hash4(vec4(cell, 9.0));
    if (fl > 0.80 && length(fract(g * 0.9) - 0.5) < 0.30) gr = fl > 0.94 ? vec3(0.98, 0.95, 0.90) : (fl > 0.87 ? vec3(0.98, 0.62, 0.74) : vec3(0.99, 0.84, 0.30));
    c = mix(gr, c, smoothstep(30.0, 160.0, t));`,
      // 1: cloud tops, with the land hazy far beneath
      `    float t = (ro.w - (${f(B.lo[3] - T.below * 0.45)})) / max(-e, 0.02);
    vec3 g = ro.xyz + rd.xyz * t + uTime * vec3(0.25, 0.08, 0.15);
    float n = sin(g.x * 0.11 + 1.7 * sin(g.y * 0.08 + g.z * 0.06)) + sin(g.y * 0.14 + 1.3 * sin(g.z * 0.09 + 2.0))
            + sin(g.z * 0.12 + 1.5 * sin(g.x * 0.07 + 4.0));
    vec3 land = mix(vec3(0.50, 0.70, 0.52), vec3(0.42, 0.60, 0.72), 0.5 + 0.5 * sin(g.x * 0.013 + sin(g.z * 0.017)));
    vec3 deck = mix(land, vec3(0.99, 0.98, 0.96), smoothstep(0.2, 0.9, n));
    deck = mix(deck, vec3(0.86, 0.88, 0.94), smoothstep(1.6, 2.2, n) * 0.5);
    c = mix(deck, c, smoothstep(60.0, 400.0, t));`,
      // 2: the planet you climbed away from, seen from orbit
      `    float dip = -0.20;
    c += vec3(0.20, 0.55, 0.80) * exp((e - 0.0) * 9.0) * 0.5 * step(dip, e);
    if (e < dip) {
      vec3 g = rd.xyz / max(-e, 0.05) * 2.2 + uTime * vec3(0.004, 0.0, 0.002);
      float n = sin(g.x * 1.3 + 1.7 * sin(g.y * 0.9 + g.z * 0.7)) + sin(g.y * 1.7 + 1.3 * sin(g.z * 1.1 + 2.0)) + sin(g.z * 1.5 + 1.5 * sin(g.x * 0.8 + 4.0));
      vec3 pl = mix(vec3(0.10, 0.28, 0.60), vec3(0.24, 0.56, 0.34), smoothstep(0.3, 0.6, n));
      pl = mix(pl, vec3(0.95, 0.96, 0.98), smoothstep(1.5, 1.9, n + sin(g.x * 4.0 + g.z * 3.0) * 0.4));
      float limb = smoothstep(dip, dip - 0.22, e);
      c = mix(vec3(0.45, 0.80, 0.98), pl * (0.45 + 0.55 * limb), smoothstep(dip, dip - 0.03, e));
    }`,
    ][T.zone];
    const deep = !!T.deep;

    return `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;

uniform vec2 uRes;
uniform float uTime;
uniform vec4 uCamPos, uCamF, uCamR, uCamU, uCamA;
uniform float uFocal;
uniform vec4 uSun;
uniform float uGhost, uHideHead;
uniform vec4 uGoal, uGoalUp;   // foot of the goal beacon and the direction it stands up in
uniform float uGoalOn;
${ND ? `uniform vec4 uDynC[${ND}];     // moving bodies: where each is now
uniform mat4 uDynM[${ND}];     //                and its world -> local rotation` : ''}
${NCON ? `uniform vec4 uMark[${NCON}];    // where each control sphere's marker sits` : ''}
${NSW ? `uniform float uSw[${NSW}];     // how far down each pressure plate is, 0..1` : ''}

#define NCAP ${NCAP}
uniform vec4 uCapA[NCAP];
uniform vec4 uCapB[NCAP];
uniform float uCapR[NCAP];
uniform vec4 uPlC, uPlF, uPlR, uPlU;
uniform float uPlFlash;

#define NMON ${NMON}
uniform vec4 uMonC[NMON];
uniform mat4 uMonM[NMON];
uniform vec4 uMonP[NMON];   // x: type (-1 = empty), y: scale, z: hit flash, w: squash
uniform vec4 uMonF[NMON];   // unit vector from monster toward the player

#define NBOLT ${NBOLT}
uniform vec4 uBolt[NBOLT];
uniform float uBoltOn[NBOLT];
#define NPOOF ${NPOOF}
uniform vec4 uPoof[NPOOF];
uniform vec2 uPoofP[NPOOF]; // radius, opacity

const vec4 WORLD_C = ${v4(B.centre)};      // ball that contains the whole level
const float WORLD_R = ${f(B.radius)};
const float PL_BR = 1.08;
const float MON_BR = 1.62;
const vec4 NPROJ = vec4(0.37, 0.52, 0.61, 0.47);
const int MAX_STEPS = 150;

const vec3 SKY_HORIZON = ${v3(T.horizon)};
const vec3 SKY_ZENITH = ${v3(T.zenith)};
const vec3 FOG_COL = ${v3(T.fog)};
const float FOG_K = ${f(T.fogDensity)};
const float STARS = ${f(T.stars)};

#define NB ${NB}
const int B_LOOK[NB] = int[NB](${bodies.map((b) => b.look).join(',')});
const int B_SHAPE[NB] = int[NB](${bodies.map((b) => (b.S ? b.S.id : 18)).join(',')});
const vec3 B_CA[NB] = vec3[NB](${bodies.map((b) => v3(b.colA)).join(',')});
const vec3 B_CB[NB] = vec3[NB](${bodies.map((b) => v3(b.colB)).join(',')});
const vec4 B_P[NB] = vec4[NB](${bodies.map((b) => v4(b.P)).join(',')});
const int B_FIXED[NB] = int[NB](${bodies.map((b) => (b.terrain ? 1 : 0)).join(',')});   // 1: pattern follows world axes
const int B_CON[NB] = int[NB](${bodies.map((b) => cons.indexOf(b)).join(',')});          // control sphere index, or -1
const int B_SW[NB] = int[NB](${bodies.map((b) => b.sw).join(',')});                      // the plate a plate or gate goes with, or -1
${NW ? `#define NW ${NW}
const vec4 WELL_C[NW] = vec4[NW](${freeWells.map((w) => v4(w.at)).join(',')});
const float WELL_R[NW] = float[NW](${freeWells.map((w) => f(Math.max(w.core, w.r0 * 0.5))).join(',')});` : ''}

// Per-ray culling masks (which bodies / creatures this ray can possibly touch)
uvec2 gMS = uvec2(0u);
uint gMD = 0u;
bool gHideHead = false;
// Results of identify()
int gId = 0;
vec4 gLoc = vec4(0.0);
float gPart = 0.0;

// ---------------------------------------------------------------- hash
float hash4(vec4 p){
  p = fract(p * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.x + p.y) * (p.z + p.w));
}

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
// the two-storey floor z2^2 = z1 (see world.js)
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
// a Mobius band on a stadium loop in the local x-w plane; it half-twists along the top straight (see world.js)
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
// a Klein bottle widened into ground: a 3D sheet with one side (see world.js)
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
${portalDecl}

// ---------------------------------------------------------------- shapes the level brought with it
${[...new Set(bodies.map((b) => (b.S && b.S.glsl) || '').filter(Boolean))].join('\n')}

// ---------------------------------------------------------------- bodies
float mapBodies(vec4 p){
  float d = 1e9;
${mapLines}
  return d;
}

// ---------------------------------------------------------------- player
float sdPlayer(vec4 p){
  float d = 1e9;
  float h;
  for (int i = 0; i < NCAP; i++) {
    if (i == 0 && gHideHead) continue;
    d = smin(d, sdSeg(p, uCapA[i], uCapB[i], h) - uCapR[i], 0.045);
  }
  return d;
}

// ---------------------------------------------------------------- monsters
vec3 eyeSpec(int ty){   // forward offset, up offset, radius (in body units)
  return ty == 0 ? vec3(0.70, 0.30, 0.44) : (ty == 1 ? vec3(0.50, 0.05, 0.42) : vec3(0.84, 0.20, 0.38));
}
float sdHorn(vec4 q, vec4 dir){
  float h;
  float d = sdSeg(q, dir * 0.85, dir * 1.5, h);
  return (d - mix(0.2, 0.03, h)) * 0.9;
}
// Sets gPart (0 body, 1 eye, 2 horn) and gLoc (body-local position).
float sdMonster(int i, vec4 p){
  vec4 P = uMonP[i];
  float s = P.y;
  int ty = int(P.x + 0.5);
  vec4 rel = (p - uMonC[i]) / s;
  vec4 q = uMonM[i] * rel;
  float d;
  gPart = 0.0;
  if (ty == 0) {
    float sq = P.w;
    vec4 qb = q;
    qb.w *= 1.0 + sq;
    qb.xyz *= 1.0 - 0.4 * sq;
    d = (length(qb) - 1.0) / max(1.0 + sq, 1.0 - 0.4 * sq);
    vec4 qh = vec4(q.x, abs(q.y), abs(q.z), q.w);
    float hd = min(sdHorn(qh, vec4(0.25, 0.62, 0.0, 0.74)), sdHorn(qh, vec4(0.25, 0.0, 0.62, 0.74)));
    if (hd < d) { d = hd; gPart = 2.0; }
  } else if (ty == 1) {
    d = sd16(q, 1.25);
  } else {
    d = sdTess(q, vec4(0.72)) - 0.1;
  }
  vec3 es = eyeSpec(ty);
  float de = length(rel - (uMonF[i] * es.x + vec4(0.0, 0.0, 0.0, es.y))) - es.z;
  if (de < d) { d = de; gPart = 1.0; }
  gLoc = q;
  return d * s;
}

// ---------------------------------------------------------------- scene
float map(vec4 p){
  float d = mapBodies(p);
${NPT ? '  d = min(d, sdRims(p));' : ''}
  if ((gMD & 1u) != 0u) d = min(d, sdPlayer(p));
  if (gMD > 1u) {
    for (int i = 0; i < NMON; i++) {
      if ((gMD & (2u << uint(i))) != 0u) d = min(d, sdMonster(i, p));
    }
  }
  return d;
}

// Which surface is at p? Fills gId / gLoc / gPart.
void identify(vec4 p){
  float d = 1e9;
  gId = 0; gLoc = p; gPart = 0.0;
${idLines}
${NPT ? `  { float dr = sdRims(p); if (dr < d) { d = dr; gId = ${ID_RIM}; float best = 1e9; for (int i = 0; i < NPT; i++) { float di = distance(p, PT_C[i]); if (di < best) { best = di; gPart = float(i); } } } }` : ''}
  if ((gMD & 1u) != 0u) {
    float hh; float dp = 1e9; float best = 1e9; int bi = 0;
    for (int i = 0; i < NCAP; i++) {
      if (i == 0 && gHideHead) continue;
      float di = sdSeg(p, uCapA[i], uCapB[i], hh) - uCapR[i];
      if (di < best) { best = di; bi = i; }
      dp = smin(dp, di, 0.045);
    }
    if (dp < d) { d = dp; gId = 4; gPart = float(bi); }
  }
  if (gMD > 1u) {
    for (int i = 0; i < NMON; i++) {
      if ((gMD & (2u << uint(i))) == 0u) continue;
      float savedPart = gPart; vec4 savedLoc = gLoc;
      float dm = sdMonster(i, p);
      if (dm < d) { d = dm; gId = ${ID_MONSTER} + i; }
      else { gPart = savedPart; gLoc = savedLoc; }
    }
  }
}

uvec2 maskBodies(vec4 ro, vec4 rd){
  uvec2 m = uvec2(0u);
  vec4 oc; float b;
${maskLines}
  return m;
}
uint maskDyn(vec4 ro, vec4 rd){
  uint m = 0u;
  {
    vec4 oc = uPlC - ro;
    float b = dot(oc, rd);
    if (dot(oc, oc) - b * b < PL_BR * PL_BR && b > -PL_BR) m |= 1u;
  }
  for (int i = 0; i < NMON; i++) {
    if (uMonP[i].x < -0.5) continue;
    vec4 oc = uMonC[i] - ro;
    float b = dot(oc, rd);
    float R = uMonP[i].y * MON_BR;
    if (dot(oc, oc) - b * b < R * R && b > -R) m |= (2u << uint(i));
  }
  return m;
}

vec2 ballHit(vec4 oc, vec4 rd, float R){
  float b = dot(oc, rd);
  float h = b * b - (dot(oc, oc) - R * R);
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

// Sphere-trace. If the ray reaches the face of a portal first, portal = its index.
float march(vec4 ro, vec4 rd, float t0, float t1, out int portal){
  float t = t0;
  float d = 0.0;
  portal = -1;
  for (int i = 0; i < MAX_STEPS; i++) {
    vec4 p = ro + rd * t;
    d = map(p);
${NPT ? `    int w; float dp = sdPortals(p, rd, w);
    if (dp < d) { if (dp < 0.0015 + 0.001 * t) { portal = w; return t; } d = dp; }` : ''}
    if (d < 0.0008 + 0.0011 * t) return t;
    t += d;
    if (t > t1) return -1.0;
  }
  return d < 0.02 * t ? t : -1.0;
}
float marchPlain(vec4 ro, vec4 rd, float t0, float t1){
  float t = t0;
  float d = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    d = map(ro + rd * t);
    if (d < 0.0008 + 0.0011 * t) return t;
    t += d;
    if (t > t1) return -1.0;
  }
  return d < 0.02 * t ? t : -1.0;
}

// 4D normal: gradient sampled on the 5 vertices of a regular 5-cell.
vec4 calcNormal(vec4 p, float t){
  float e = 0.0012 + 0.0005 * t;
  const float k = 0.559017;
  vec4 n = vec4(k, k, k, -0.25) * map(p + e * vec4(k, k, k, -0.25))
         + vec4(k, -k, -k, -0.25) * map(p + e * vec4(k, -k, -k, -0.25))
         + vec4(-k, k, -k, -0.25) * map(p + e * vec4(-k, k, -k, -0.25))
         + vec4(-k, -k, k, -0.25) * map(p + e * vec4(-k, -k, k, -0.25))
         + vec4(0.0, 0.0, 0.0, 1.0) * map(p + e * vec4(0.0, 0.0, 0.0, 1.0));
  return normalize(n);
}

float shadow(vec4 ro, vec4 rd){
  float res = 1.0;
  float t = 0.04;
  for (int i = 0; i < 30; i++) {
    float d = map(ro + rd * t);
    res = min(res, 9.0 * d / t);
    if (res < 0.02) break;
    t += clamp(d, 0.035, 0.7);
    if (t > 9.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

// ---------------------------------------------------------------- sky
vec3 sky(vec4 rd, vec4 ro){
  float e = ${deep ? '1.0' : 'rd.w'};
  vec3 c = ${deep ? 'SKY_ZENITH * 1.6 + vec3(0.012, 0.010, 0.030)' : 'mix(SKY_HORIZON, SKY_ZENITH, smoothstep(-0.02, 0.75, e))'};
  if (STARS > 0.01) {
    vec4 cell = floor(rd * 80.0);
    float h = hash4(cell);
    float st = step(0.95, h) * smoothstep(0.46, 0.10, length(fract(rd * 80.0) - 0.5));
    c += mix(vec3(1.0, 0.96, 0.86), vec3(0.75, 0.85, 1.0), fract(h * 37.0)) * st * STARS * (0.7 + 0.3 * sin(uTime * 2.0 + h * 50.0)) * 1.3;
    float nb = sin(rd.x * 3.0 + 1.7 * sin(rd.z * 2.0)) * sin(rd.y * 2.6 + rd.w * 2.0 + 1.3 * sin(rd.x * 1.7));
    c += vec3(0.30, 0.10, 0.40) * smoothstep(0.35, 0.95, nb) * STARS * 0.45;
    c += vec3(0.05, 0.25, 0.35) * smoothstep(0.5, 1.0, -nb) * STARS * 0.35;
  }
  float s = dot(rd, uSun);
  c = mix(c, vec3(1.0, 0.92, 0.66), 0.22 * smoothstep(0.955, 0.958, s));
  c = mix(c, vec3(1.0, 0.94, 0.72), 0.40 * smoothstep(0.978, 0.980, s));
  c = mix(c, vec3(1.0, 0.99, 0.90), smoothstep(0.9920, 0.9935, s));
  if (e > 0.02 && STARS < 0.6) {
    // a 3D slab of cloud floating above the level, seen in cross-section
    vec3 q = rd.xyz / (e + 0.18) + uTime * vec3(0.012, 0.004, 0.008);
    float n = sin(q.x * 1.3 + 1.7 * sin(q.y * 0.9 + q.z * 0.7))
            + sin(q.y * 1.7 + 1.3 * sin(q.z * 1.1 + 2.0))
            + sin(q.z * 1.5 + 1.5 * sin(q.x * 0.8 + 4.0))
            + 0.5 * sin(q.x * 3.1 + q.y * 2.3) * sin(q.z * 2.7 + q.y);
    float cl = smoothstep(1.30, 1.36, n) * smoothstep(0.02, 0.14, e) * (1.0 - STARS / 0.6);
    c = mix(c, mix(SKY_HORIZON, vec3(1.0), 0.6), cl * 0.85);
    c = mix(c, vec3(1.0, 0.99, 0.96), cl * smoothstep(1.75, 1.81, n));
  }
  if (e < 0.0) {
${deep ? '' : below}
  }
  return c;
}

// ---------------------------------------------------------------- materials
vec3 sandColor(vec4 p, float t){
  vec3 q = p.xyz;
  float v = 0.5 + 0.5 * sin(dot(q, vec3(0.7, 0.5, 0.5)) * 0.9 + 1.0 + 0.7 * sin(dot(q, vec3(-0.4, 0.8, 0.3)) * 1.3));
  vec3 c = mix(vec3(0.96, 0.79, 0.50), vec3(0.91, 0.68, 0.41), v);
  float near = exp(-t * 0.14);
  float rp = sin(dot(q, vec3(0.80, 0.36, 0.48)) * 34.0
           + 3.0 * sin(dot(q, vec3(-0.30, 0.90, 0.31)) * 2.6)
           + 2.2 * sin(dot(q, vec3(0.50, 0.20, -0.84)) * 2.1));
  c *= 1.0 - 0.11 * smoothstep(0.55, 0.9, rp) * near;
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

vec3 sceneryColor(int i, vec4 q){
  int ty = B_SHAPE[i];
  vec4 P = B_P[i];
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
  return mix(B_CA[i], B_CB[i], m);
}

// Every body is painted from its own local coordinates q, so patterns ride along with
// things that move, spin or get steered. p is the world position, n the 4D normal.
vec3 bodyColor(int i, vec4 p, vec4 q, vec4 n, float t, out float gloss, out float glow){
  vec3 base = B_CA[i];
  int look = B_LOOK[i];
  gloss = 0.0; glow = 0.0;
  bool top = n.w > 0.5;
  vec3 g3 = B_FIXED[i] == 1 ? p.xyz : q.xyz;
  vec3 c = base;
  if (look == 0) {                                   // dunes
    if (top) return sandColor(p, t);
    float s = p.w * 5.0 + 0.6 * sin(dot(p.xyz, vec3(1.1, 0.9, 1.3)));
    c = mix(vec3(0.78, 0.52, 0.36), vec3(0.62, 0.38, 0.32), step(0.5, fract(s)));
    if (fract(s * 0.5) < 0.12) c = vec3(0.90, 0.70, 0.46);
    return c;
  }
  if (look == 9) { gloss = 0.6; return sceneryColor(i, q); }
  if (look == 6) {                                   // a small planet: land, water, snowy poles
    vec4 d = normalize(q);
    float nz = sin(d.x * 5.0 + 1.7 * sin(d.y * 4.0 + d.z * 3.0)) + sin(d.y * 6.0 + 1.3 * sin(d.z * 5.0 + d.w * 4.0 + 2.0)) + sin(d.w * 5.5 + 1.5 * sin(d.x * 3.0 + 4.0));
    c = mix(B_CB[i], base, smoothstep(-0.25, 0.05, nz));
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
${NCON ? `    if (B_CON[i] >= 0) {
      float m = dot(d, uMark[B_CON[i]]);
      if (m > 0.90) { c = m > 0.955 ? vec3(1.0, 0.25, 0.65) : vec3(0.17, 0.11, 0.20); glow = m > 0.955 ? 0.7 : 0.0; }
      if (m < -0.955) c = vec3(0.30, 0.20, 0.34);
    }` : ''}
    gloss = 0.8;
    return c;
  }
  if (look == 5) {                                   // sticky road: grippy studs, on every face
    vec4 cell = fract(q * 2.2) - 0.5;
    c = base;
    if (B_SHAPE[i] == 19) {                          // a hypercube's eight cubic rooms, each its own colour: the axis it faces, lighter on the + side
      vec4 a = abs(q) / B_P[i];
      vec3 ax = a.x > max(a.y, max(a.z, a.w)) ? vec3(0.86, 0.36, 0.34) : (a.y > max(a.z, a.w) ? vec3(0.36, 0.66, 0.36) : (a.z > a.w ? vec3(0.34, 0.46, 0.86) : vec3(0.86, 0.62, 0.20)));
      float sg = a.x > max(a.y, max(a.z, a.w)) ? q.x : (a.y > max(a.z, a.w) ? q.y : (a.z > a.w ? q.z : q.w));
      c = base = mix(ax, sg > 0.0 ? vec3(1.0) : vec3(0.17, 0.13, 0.21), sg > 0.0 ? 0.30 : 0.38);
    }
    if (dot(cell, cell) < 0.055) { c = mix(base, vec3(0.75, 1.0, 0.95), 0.75); glow = 0.25; }
    else if (hash4(floor(q * 2.2)) > 0.5) c = base * 0.86;
    return c;
  }
  if (look == 8) {                                   // machine: spokes that turn with it, hazard rim
    float ang = atan(q.y, q.x);
    c = mix(base, B_CB[i], step(0.0, sin(ang * 12.0)) * 0.6);
    float rr = abs(length(q.xy) - B_P[i].x);
    if (rr > B_P[i].y - 0.14) c = mod(floor(ang * 18.0 / 3.14159), 2.0) < 0.5 ? vec3(1.0, 0.80, 0.22) : vec3(0.20, 0.15, 0.24);
    gloss = 0.4;
    return c;
  }
  if (look == 13 || look == 14) {                    // a pressure plate, and the gate it opens: same colour, lit while the plate is down
    float s = 0.0;
${NSW ? `    if (B_SW[i] >= 0) s = uSw[B_SW[i]];` : ''}
    if (look == 13) {
      float r = length(q.xyz) / B_P[i].x;
      c = r > 0.80 ? vec3(0.17, 0.13, 0.21) : (r > 0.55 || r < 0.28 ? base : base * 0.62);
      c = mix(c, mix(base, vec3(1.0), 0.55), s * 0.85);
      glow = 0.3 + 0.7 * s;
    } else {
      float d = (q.x + q.y + q.z + q.w) * 1.7 - uTime * 0.35;
      c = fract(d) < 0.5 ? base : mix(base, vec3(0.17, 0.13, 0.21), 0.72);
      c = mix(c, vec3(1.0), s * 0.5);
      glow = 0.45;
    }
    return c;
  }
  if (look == 16) {                                  // a shard: a bright facet of gold that lights itself
    float fc = abs(q.x) + abs(q.y) + abs(q.z) + abs(q.w);
    c = mix(vec3(1.0, 0.80, 0.26), vec3(1.0, 0.97, 0.80), 0.5 + 0.5 * sin(fc * 34.0 + uTime * 3.0));
    glow = 0.9;
    return c;
  }
  if (look == 15 && B_SHAPE[i] == 20) {              // a key: dark bar, bright thumb
    c = q.y > 0.0 ? mix(base, vec3(1.0), 0.55) : base;
    if (q.x < -0.6 * B_P[i].x) c = mix(c, vec3(0.17, 0.13, 0.21), 0.6);
    glow = 0.25; gloss = 0.3;
    return c;
  }
  if (look == 15) {                                  // a block to carry: a crate, framed along every edge
    vec4 a = abs(q) / B_P[i].x;
    float m1 = max(max(a.x, a.y), max(a.z, a.w));
    float m2 = max(max(min(a.x, a.y), min(a.z, a.w)), min(max(a.x, a.y), max(a.z, a.w)));
    c = m2 > 0.74 ? vec3(0.17, 0.13, 0.21) : (m2 < 0.34 ? mix(base, vec3(1.0), 0.45) : base);
    glow = 0.2; gloss = 0.3;
    return c;
  }
  if (look == 11) {                                  // rail: a ring ridden on its outer face. Sleepers across it, lit edges
    float ang = atan(q.y, q.x);
    c = mix(base, B_CB[i], step(0.0, sin(ang * floor(B_P[i].x * 3.9 + 0.5))) * 0.6);
    vec2 e = B_P[i].zw - abs(q.zw);
    if (min(e.x, e.y) < 0.11) { c = vec3(0.35, 0.95, 0.90); glow = 0.6; }
    gloss = 0.3;
    return c;
  }
  if (look == 12) {                                  // a star: nothing but its own light
    vec4 d = normalize(q);
    float nz = sin(d.x * 7.0 + 1.7 * sin(d.y * 5.0 + d.z * 4.0 + uTime * 0.6)) + sin(d.y * 8.0 + 1.3 * sin(d.z * 6.0 + d.w * 5.0 + 2.0 - uTime * 0.45))
      + sin(d.w * 6.5 + 1.5 * sin(d.x * 4.0 + 4.0 + uTime * 0.3));
    c = mix(vec3(1.0, 0.60, 0.15), vec3(1.0, 0.94, 0.58), smoothstep(-0.7, 1.0, nz));
    if (nz < -1.35) c = vec3(0.94, 0.38, 0.14);
    glow = 1.0;
    return c;
  }
  if (look == 2 && !top) {                           // brick courses, all the way round the wall's 3D faces
    float row = floor(p.w / 0.42);
    float u = dot(p.xyz, vec3(0.62, 1.0, 0.79)) + 0.45 * mod(row, 2.0);
    c = base * (0.86 + 0.14 * hash4(vec4(floor(u / 0.9), row, 3.0, 7.0)));
    if (fract(p.w / 0.42) < 0.10 || fract(u / 0.9) < 0.05) c = base * 0.62;
    return c;
  }
  if (look == 3 && top) {
    // moving platforms wear a hazard rim. The rim is the edge of the 3D footprint, so when
    // one sliding along the hidden axis is about to leave your slice, the whole top you can
    // see turns striped.
    vec3 e = B_P[i].xyz - abs(q.xyz);
    if (min(e.x, min(e.y, e.z)) < 0.17) {
      return mod(floor(dot(q.xyz, vec3(1.0)) * 3.2), 2.0) < 0.5 ? vec3(1.0, 0.80, 0.22) : vec3(0.20, 0.15, 0.24);
    }
  }
  if (look == 4) {                                   // meadow
    if (top) return meadowColor(g3, base, t);
    float depth = B_P[i].w - q.w;                    // how far below the turf
    c = depth < 0.16 ? base * 0.82 : mix(vec3(0.56, 0.40, 0.28), vec3(0.46, 0.32, 0.24), step(0.5, fract(p.w * 3.0 + 0.4 * sin(dot(p.xyz, vec3(1.3, 0.9, 1.1))))));
    return c;
  }
  // stone / metal / mover tops: a 1 m grid whose lines are tinted by the ground axis they
  // are perpendicular to (x red, y green, z blue)
  if (top) {
    vec3 g = abs(fract(g3) - 0.5);
    float w = 0.018 + 0.0012 * t;
    if (g.x < w) c = mix(c, vec3(0.86, 0.36, 0.34), 0.45);
    else if (g.y < w) c = mix(c, vec3(0.36, 0.66, 0.36), 0.45);
    else if (g.z < w) c = mix(c, vec3(0.34, 0.46, 0.86), 0.45);
    c *= 0.97 + 0.06 * hash4(vec4(floor(g3), 1.0));
    if (look == 10) {                                // plating: rivets at the corners of each panel
      vec3 r = abs(fract(g3 + 0.5) - 0.5);
      if (length(r) < 0.06) c *= 0.7;
      gloss = 0.3;
    }
  } else {
    c *= 0.74;
    if (look == 10) {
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
  return mix(c, vec3(1.0, 0.35, 0.30), uPlFlash);
}

vec3 monsterColor(int i, vec4 p, vec4 q, float part, out float gloss){
  vec4 P = uMonP[i];
  int ty = int(P.x + 0.5);
  vec3 body = ty == 0 ? vec3(0.58, 0.38, 0.84) : (ty == 1 ? vec3(0.92, 0.27, 0.31) : vec3(0.20, 0.50, 0.47));
  vec3 c = body;
  gloss = 0.0;
  if (part > 1.5) {
    c = vec3(0.99, 0.94, 0.78);
  } else if (part > 0.5) {
    vec3 es = eyeSpec(ty);
    vec4 F = uMonF[i];
    vec4 v = ((p - uMonC[i]) / P.y - (F * es.x + vec4(0.0, 0.0, 0.0, es.y))) / es.z;
    float fw = dot(v, F), up = v.w;
    float side = sqrt(max(1.0 - fw * fw - up * up, 0.0));
    c = vec3(1.0, 0.98, 0.93); gloss = 1.0;
    if (fw > 0.80) c = vec3(0.10, 0.07, 0.14);
    if (dot(v, normalize(F * 0.85 + vec4(0.0, 0.0, 0.0, 0.45))) > 0.975) c = vec3(1.0);
    if (up > 0.30 + 0.55 * side) { c = body * 0.55; gloss = 0.0; }
  } else if (ty == 0) {
    float spots = sin(q.x * 6.0 + 1.0) * sin(q.y * 6.0 + 2.0) * sin(q.z * 6.0 + 0.5) * sin(q.w * 6.0);
    if (spots > 0.22) c = body * 0.76;
    float side = length(q.yz);
    float mw = (q.w + 0.42) * 2.6;
    if (q.x > 0.2 && side * side + mw * mw < 0.30) {
      c = vec3(0.17, 0.07, 0.14);
      if (mw > 0.12 && fract(side * 4.5 + 0.25) > 0.35) c = vec3(0.99, 0.96, 0.90);
    }
  } else if (ty == 1) {
    vec4 a = abs(q);
    float mx = max(max(a.x, a.y), max(a.z, a.w));
    if (q.x * q.y * q.z * q.w > 0.0) c *= 0.80;
    c = mix(c, vec3(1.0, 0.82, 0.25), smoothstep(0.60, 0.64, mx / 1.25));
  } else {
    vec4 a = abs(q);
    float second = max(max(min(a.x, a.y), min(a.z, a.w)), min(max(a.x, a.y), max(a.z, a.w)));
    if (second > 0.56) c = body * 0.55;
  }
  return mix(c, vec3(1.0), clamp(P.z, 0.0, 1.0));
}

vec3 shade(vec4 p, vec4 n, vec4 rd, float t, int hid, vec4 loc, float part){
  vec3 base;
  float gloss = 0.0, glow = 0.0;
  vec3 shTint = vec3(0.52, 0.47, 0.72);
  bool terrain = hid >= ${ID_BODY};
  if (terrain) {
    int bi = hid - ${ID_BODY};
    base = bodyColor(bi, p, loc, n, t, gloss, glow);
    if (B_LOOK[bi] == 0) shTint = vec3(0.66, 0.52, 0.66);
    if (B_LOOK[bi] == 9) terrain = false;
    // the goal pad: pulsing rings on whatever the beacon stands on (a 3-ball of surface,
    // so it only shows when the goal is in your slice)
    if (uGoalOn > 0.5 && dot(n, uGoalUp) > 0.5) {
      float gd = distance(p, uGoal);
      if (gd < 0.85) base = mix(base, vec3(1.0, 0.82, 0.25), step(0.45, fract(gd * 3.2 - uTime * 0.7)) * 0.85);
    }
  }
  else if (hid == 4) base = playerColor(p, int(part + 0.5));
  else if (hid == ${ID_RIM}) { base = mod(part, 2.0) < 0.5 ? vec3(0.25, 0.65, 1.0) : vec3(1.0, 0.60, 0.15); glow = 0.8; }
  else if (hid >= ${ID_MONSTER}) base = monsterColor(hid - ${ID_MONSTER}, p, loc, part, gloss);
  else base = vec3(0.8);

  float ndl = dot(n, uSun);
  float sh = 0.0;
  if (ndl > 0.0) {
    vec4 sp = p + n * 0.02;
    gHideHead = false;
    gMS = maskBodies(sp, uSun);
    gMD = maskDyn(sp, uSun);
    sh = shadow(sp, uSun);
  }
  // four flat tones: shadow / dim / lit / highlight
  float lit = smoothstep(0.02, 0.09, ndl) * smoothstep(0.30, 0.42, sh);
  float mid = smoothstep(0.38, 0.44, ndl) * lit;
  float hi = smoothstep(0.72, 0.76, ndl) * lit;
  vec3 tone = mix(shTint, vec3(0.84, 0.80, 0.84), lit);
  tone = mix(tone, vec3(1.03, 1.0, 0.95), mid);
  vec3 c = base * tone;
  c += base * 0.10 * hi;
  c += base * vec3(0.04, 0.06, 0.09) * (0.5 + 0.5 * n.w);
  c = mix(c, base, glow);
  if (gloss > 0.0) {
    float sp = pow(max(dot(n, normalize(uSun - rd)), 0.0), 48.0);
    c = mix(c, vec3(1.0), step(0.5, sp) * 0.65 * gloss * lit);
  }
  if (!terrain) {
    float fr = 1.0 - max(dot(n, -rd), 0.0);
    c *= 1.0 - 0.22 * smoothstep(0.80, 0.86, fr);
  }
  return mix(c, FOG_COL, 1.0 - exp(-t * FOG_K));
}

// Monsters just outside the visible slice, drawn as stippled ghosts.
vec3 ghosts(vec4 ro, vec4 rd, vec3 col){
  float st = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) + floor(uTime * 6.0), 2.0);
  for (int i = 0; i < NMON; i++) {
    vec4 P = uMonP[i];
    if (P.x < -0.5) continue;
    vec4 oc = uMonC[i] - ro;
    float tf = dot(oc, rd), ta = dot(oc, uCamA);
    float R = P.y * MON_BR;
    if (tf < 0.3 || dot(oc, oc) - tf * tf - ta * ta > R * R) continue;
    float fade = smoothstep(0.25 * R, 0.6 * R, abs(ta)) * (1.0 - smoothstep(0.9, 1.4, abs(ta) / tf));
    if (fade <= 0.0) continue;
    vec4 gd = normalize(rd * tf + uCamA * ta);
    vec2 tb = ballHit(ro - WORLD_C, gd, WORLD_R);
    if (tb.y <= 0.0) continue;
    gMS = maskBodies(ro, gd);
    gMD = 2u << uint(i);
    float tg = marchPlain(ro, gd, max(tb.x, 0.0), tb.y);
    if (tg < 0.0) continue;
    vec4 pg = ro + gd * tg;
    if (sdMonster(i, pg) > 0.03 + 0.004 * tg) continue;
    vec3 gc = ta > 0.0 ? vec3(1.0, 0.32, 0.80) : vec3(0.18, 0.88, 0.98);
    if (gPart > 0.5 && gPart < 1.5) {
      vec3 es = eyeSpec(int(P.x + 0.5));
      vec4 v = ((pg - uMonC[i]) / P.y - (uMonF[i] * es.x + vec4(0.0, 0.0, 0.0, es.y))) / es.z;
      gc = dot(v, uMonF[i]) > 0.80 ? gc * 0.25 : mix(gc, vec3(1.0), 0.75);
    }
    col = mix(col, gc, fade * (st > 0.5 ? 0.85 : 0.25));
  }
  return col;
}

void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec4 ro = uCamPos;
  vec4 rd = normalize(uCamF * uFocal + uCamR * uv.x + uCamU * uv.y);

  vec3 col = vec3(0.0);
  float id = 0.0, depth = 1000.0, nproj = 0.5;
  float tHit = -1.0;          // how far the ray went before the first thing it met
  bool done = false;
  vec3 veil = vec3(0.0); float veilK = 0.0;   // tint picked up by going through portals

  // follow the ray, through up to two portals
  for (int hop = 0; hop < 3 && !done; hop++) {
    vec2 tb = ballHit(ro - WORLD_C, rd, WORLD_R);
    if (tb.y <= 0.0) break;
    gHideHead = uHideHead > 0.5 && hop == 0;
    gMS = maskBodies(ro, rd);
    gMD = maskDyn(ro, rd);
    int pw;
    float t = march(ro, rd, max(tb.x, 0.0), tb.y, pw);
    if (t < 0.0) break;
    if (hop == 0) tHit = t;
${NPT ? `    if (pw >= 0) {
      if (hop == 0) { id = ${f(ID_PORTAL)} + float(pw) * 0.25; depth = t; }
      vec3 pc = mod(float(pw), 2.0) < 0.5 ? vec3(0.25, 0.65, 1.0) : vec3(1.0, 0.60, 0.15);
      veil = mix(veil, pc, 0.5); veilK = max(veilK, 0.16);
      if (hop == 2) { col = pc; done = true; break; }
      vec4 p = ro + rd * t;
      ro = PT_C[PT_O[pw]] + PT_M[pw] * (p - PT_C[pw]);
      rd = PT_M[pw] * rd;
      ro += rd * 0.02;
      continue;
    }` : ''}
    vec4 p = ro + rd * t;
    vec4 n = calcNormal(p, t);
    identify(p);
    int hid = gId;
    col = shade(p, n, rd, t, hid, gLoc, gPart);
    if (hop == 0) { id = float(hid); depth = t; nproj = 0.5 + 0.5 * dot(n, NPROJ); }
    done = true;
  }
  if (!done) col = sky(rd, ro);
  col = mix(col, veil, veilK);

  if (uGhost > 0.5 && id != 4.0) col = ghosts(uCamPos, normalize(uCamF * uFocal + uCamR * uv.x + uCamU * uv.y), col);
  ro = uCamPos;
  rd = normalize(uCamF * uFocal + uCamR * uv.x + uCamU * uv.y);
${NW ? `
  // gravity wells: a dark core with a bright ring of infalling light
  for (int i = 0; i < NW; i++) {
    vec4 oc = WELL_C[i] - ro;
    float b = dot(oc, rd);
    if (b < 0.0 || (tHit >= 0.0 && b > tHit)) continue;
    float dm = sqrt(max(dot(oc, oc) - b * b, 0.0));
    float R = WELL_R[i];
    float sw = 0.5 + 0.5 * sin(atan(dot(oc, uCamU), dot(oc, uCamR)) * 3.0 + dm * 6.0 / R - uTime * 2.5);
    col = mix(col, vec3(0.03, 0.0, 0.08), smoothstep(R, R * 0.7, dm));
    col += vec3(0.75, 0.45, 1.0) * exp(-abs(dm - R * 1.25) * 5.0 / R) * (0.35 + 0.45 * sw);
    col += vec3(0.30, 0.20, 0.55) * exp(-dm * 0.9 / R) * 0.35;
  }` : ''}

  // The goal beacon: a column of light standing up from the goal. Its foot is slid along the
  // hidden axis into the slice, so you can see where it is from anywhere: gold when it really
  // is in your slice, cyan / magenta when it is beside it (turn J / O to bring it in).
  if (uGoalOn > 0.5) {
    const float BH = 9.0;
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
      float fade = 0.35 + 0.65 * (1.0 - s / BH);
      float core = smoothstep(0.30, 0.22, dist);
      if (abs(ga) < 0.55) {
        float pulse = 0.78 + 0.22 * sin(uTime * 3.0 - s * 2.0);
        col = mix(col, vec3(1.0, 0.86, 0.32), clamp(core * 0.8 * pulse + 0.3 * exp(-dist * dist * 7.0), 0.0, 1.0) * fade);
      } else {
        vec3 gc = ga > 0.0 ? vec3(1.0, 0.32, 0.80) : vec3(0.18, 0.88, 0.98);
        float st = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
        col = mix(col, gc, core * (st > 0.5 ? 0.8 : 0.3) * fade);
      }
    }
  }

  // bolts: glowing glomes, intersected analytically
  for (int i = 0; i < NBOLT; i++) {
    if (uBoltOn[i] < 0.5) continue;
    vec4 oc = uBolt[i] - ro;
    float b = dot(oc, rd);
    float c2 = dot(oc, oc) - b * b;
    if (b < 0.0 || (tHit >= 0.0 && b > tHit + 0.1)) continue;
    const float r = 0.085;
    if (c2 < r * r) {
      float k = 1.0 - c2 / (r * r);
      col = mix(vec3(1.0, 0.72, 0.20), vec3(1.0, 0.98, 0.80), step(0.45, k));
      id = 5.0; depth = b; nproj = 0.5;
    } else {
      col += vec3(1.0, 0.70, 0.25) * 0.55 * exp(-c2 * 55.0);
    }
  }
  // poofs: expanding hollow glomes
  for (int i = 0; i < NPOOF; i++) {
    if (uPoofP[i].y <= 0.0) continue;
    vec4 oc = uPoof[i] - ro;
    float b = dot(oc, rd);
    if (b < 0.0 || (tHit >= 0.0 && b > tHit + 0.6)) continue;
    float dm = sqrt(max(dot(oc, oc) - b * b, 0.0));
    float rr = uPoofP[i].x;
    float ring = smoothstep(0.075, 0.045, abs(dm - rr)) + 0.6 * smoothstep(0.05, 0.03, abs(dm - rr * 0.55));
    col = mix(col, vec3(1.0, 0.97, 0.84), clamp(ring, 0.0, 1.0) * uPoofP[i].y);
  }

  oCol = vec4(col, 1.0);
  float z = clamp(log2(1.0 + depth) / log2(61.0), 0.0, 1.0);
  float zi = floor(z * 65535.0 + 0.5);
  oAux = vec4(id / 255.0, floor(zi / 256.0) / 255.0, mod(zi, 256.0) / 255.0, nproj);
}`;
  }

  const POST = `#version 300 es
precision highp float;
uniform sampler2D uCol;
uniform sampler2D uAux;
uniform vec2 uLow;
uniform vec2 uOut;
uniform float uTime;
uniform float uHurt;
uniform float uDim;
out vec4 o;

float h21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float dz(vec4 a){ return (a.g * 255.0 * 256.0 + a.b * 255.0) / 65535.0; }

void main(){
  vec2 uv = gl_FragCoord.xy / uOut;
  vec2 px = 1.0 / uLow;

  // hand-drawn "boil": the whole drawing wobbles a little, 8 times a second
  float bt = floor(uTime * 8.0);
  vec2 wob = vec2(vnoise(uv * vec2(13.0, 8.0) + bt * 7.31), vnoise(uv * vec2(13.0, 8.0) + 41.7 + bt * 3.17)) - 0.5;
  uv += wob * px * 1.3;

  vec3 col = texture(uCol, uv).rgb;

  // ink outlines from id / depth / normal discontinuities
  vec4 aL = texture(uAux, uv - vec2(px.x, 0.0) * 0.5), aR = texture(uAux, uv + vec2(px.x, 0.0) * 0.5);
  vec4 aD = texture(uAux, uv - vec2(0.0, px.y) * 0.5), aU = texture(uAux, uv + vec2(0.0, px.y) * 0.5);
  float e = step(0.5 / 255.0, max(abs(aL.r - aR.r), abs(aD.r - aU.r)));
  e = max(e, smoothstep(0.014, 0.026, max(abs(dz(aL) - dz(aR)), abs(dz(aD) - dz(aU)))));
  e = max(e, smoothstep(0.16, 0.26, max(abs(aL.a - aR.a), abs(aD.a - aU.a))));
  col = mix(col, vec3(0.17, 0.11, 0.20), e * 0.88);

  // film grain (12 fps) + blotchy paper
  float gt = floor(uTime * 12.0);
  float g = h21(gl_FragCoord.xy + gt * 17.13) - 0.5;
  float lum = dot(col, vec3(0.3, 0.6, 0.1));
  col += g * mix(0.16, 0.08, lum);
  col *= 0.95 + 0.10 * vnoise(gl_FragCoord.xy * 0.012 + 3.0);
  col *= 0.985 + 0.03 * vnoise(gl_FragCoord.xy * 0.35 + gt);

  // vignette, damage flash, pause dim
  vec2 vc = gl_FragCoord.xy / uOut - 0.5;
  float vig = dot(vc, vc);
  col *= 1.0 - 0.55 * vig;
  col = mix(col, vec3(0.90, 0.16, 0.18), uHurt * smoothstep(0.05, 0.45, vig) * 0.9);
  col = mix(col, vec3(0.20, 0.14, 0.24), uDim);

  o = vec4(col, 1.0);
}`;

  return { VERT, POST, scene, NCAP, NMON, NBOLT, NPOOF };
})();
