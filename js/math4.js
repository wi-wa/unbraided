'use strict';
/* 4D vector + matrix helpers.
   Vectors are plain arrays [x, y, z, w].
   Matrices are flat 16-element arrays in column-major order (m[col*4 + row]),
   which is what WebGL expects for mat4 uniforms. */

const V4 = {
  add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]]; },
  sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]]; },
  scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s, a[3] * s]; },
  /** a + b*s */
  madd(a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s, a[3] + b[3] * s]; },
  dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; },
  len(a) { return Math.hypot(a[0], a[1], a[2], a[3]); },
  dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]); },
  norm(a) {
    const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l, a[3] / l];
  },
  /** The rotation that carries unit vector a onto unit vector b by the shortest route and
      leaves everything perpendicular to both alone. Returns a function v -> R v. */
  turnTo(a, b) {
    const d = V4.dot(a, b);
    if (d > 1 - 1e-12) return (v) => v.slice();
    if (d < -1 + 1e-9) {
      // opposite vectors: half a turn in the plane of a and any perpendicular c
      let c = [0, 0, 0, 0]; c[[0, 1, 2, 3].sort((i, j) => Math.abs(a[i]) - Math.abs(a[j]))[0]] = 1;
      c = V4.norm(V4.madd(c, a, -V4.dot(c, a)));
      return (v) => V4.madd(V4.madd(v, a, -2 * V4.dot(a, v)), c, -2 * V4.dot(c, v));
    }
    const s = V4.add(a, b), k = 1 / (1 + d);
    return (v) => V4.madd(V4.madd(v, s, -V4.dot(s, v) * k), b, 2 * V4.dot(a, v));
  },
  /** Unit vector reached by swinging a toward b through at most maxAngle radians. */
  toward(a, b, maxAngle) {
    const d = Math.max(-1, Math.min(1, V4.dot(a, b))), ang = Math.acos(d);
    if (ang <= maxAngle) return b.slice();
    const e = V4.madd(b, a, -d), l = V4.len(e);
    if (l < 1e-9) return a.slice();
    return V4.norm(V4.madd(V4.scale(a, Math.cos(maxAngle)), e, Math.sin(maxAngle) / l));
  },
  /** Rotate the pair (a, b) in the plane they span, in place: a turns toward b. */
  rotPair(a, b, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i < 4; i++) {
      const ai = a[i], bi = b[i];
      a[i] = ai * c + bi * s;
      b[i] = -ai * s + bi * c;
    }
  },
};

const M4 = {
  ident() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  /** Rotation by `ang` in the coordinate plane (i, j): axis i turns toward axis j. */
  rot(i, j, ang) {
    const m = M4.ident(), c = Math.cos(ang), s = Math.sin(ang);
    m[i * 4 + i] = c; m[i * 4 + j] = s;
    m[j * 4 + i] = -s; m[j * 4 + j] = c;
    return m;
  },
  mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    }
    return o;
  },
  transpose(a) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r * 4 + c];
    return o;
  },
  apply(m, v) {
    return [
      m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * v[3],
      m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * v[3],
      m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * v[3],
      m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15] * v[3],
    ];
  },
  /** Matrix whose COLUMNS are the given vectors (local -> world for an orthonormal basis). */
  fromCols(c0, c1, c2, c3) { return [...c0, ...c1, ...c2, ...c3]; },
  /** Matrix whose ROWS are the given vectors. For an orthonormal basis this
      maps world coordinates into that basis (world -> local). */
  fromRows(r0, r1, r2, r3) {
    return [
      r0[0], r1[0], r2[0], r3[0],
      r0[1], r1[1], r2[1], r3[1],
      r0[2], r1[2], r2[2], r3[2],
      r0[3], r1[3], r2[3], r3[3],
    ];
  },
};
