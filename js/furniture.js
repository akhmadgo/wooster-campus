// Furniture models. Each is built once and drawn many times through instancing.
// Models stand on y = 0, centred on x and z, and face +z. A part marked "tint" takes the colour of the instance.
import * as THREE from 'three';
import { CELL, ROWS } from './interior-textures.js';
import { col } from './geo.js';

const W1 = [1, 1, 1],
  STEEL = col('#b9bcbf'),
  DARK = col('#26272b'),
  BLACK = col('#141416'),
  WHITE = col('#f1f0ec');

// --- Model builder ------------------------------------------------------------------------------
class Model {
  constructor(ao = 1) {
    Object.assign(this, { p: [], n: [], u: [], c: [], e: [], i: [], ao });
    this.mat();
    this.at();
  }
  // Paint for the next parts: colour, atlas cell, tint, glow, shifting pattern, roughness (m: metal)
  mat(c = W1, cell = 0, { t = 0, g = 0, s = 0, r = 0.75, m = 0, k = 1 } = {}) {
    this.k = { c, cell, e: [t, g, s, m ? 1 + Math.max(0.05, r) : r], k };
    return this;
  }
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0) {
    this.T = [x, y, z, Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx)];
    return this;
  }
  vert(p, n, u, v, f = 1) {
    const [x, y, z, cy, sy, cx, sx] = this.T,
      R = (a) => {
        const b = a[1] * cx - a[2] * sx,
          d = a[1] * sx + a[2] * cx;
        return [a[0] * cy + d * sy, b, -a[0] * sy + d * cy];
      },
      q = R(p),
      m = R(n);
    q[0] += x;
    q[1] += y;
    q[2] += z;
    // Cheap baked occlusion: darker near the floor and underneath
    let a = f;
    if (this.ao && !this.k.e[1]) {
      const h = Math.min(1, Math.max(0, q[1]) / 0.55);
      a *= m[1] > 0.7 ? 0.9 + 0.1 * h : m[1] < -0.5 ? 0.42 + 0.2 * h : 0.6 + 0.4 * h * (2 - h);
    }
    this.p.push(...q);
    this.n.push(...m);
    const { c, cell, e, k } = this.k,
      cl = (w) => Math.min(0.985, Math.max(0.015, w));
    this.c.push(c[0] * a, c[1] * a, c[2] * a);
    this.u.push(((cell % 8) + cl(u * k)) / 8, 1 - (((cell / 8) | 0) + 1 - cl(v * k)) / ROWS);
    this.e.push(...e);
    return this.p.length / 3 - 1;
  }
  face(a, b, c, d) {
    this.i.push(a, b, c, a, c, d);
  }
  quad(P, n, uv, N) {
    const q = P.map((p, i) => this.vert(p, N ? N[i] : n, ...uv[i]));
    this.face(...q);
  }
  // Box with rounded edges. Wood grain runs along the longest side.
  box(x0, y0, z0, x1, y1, z1, r = 0) {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)],
      hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
      L = hi.map((v, i) => v - lo[i]);
    r = Math.min(r, L[0] * 0.48, L[1] * 0.48, L[2] * 0.48);
    const o = ((x0 * 7.3 + y0 * 3.1 + z0 * 5.7) % 1) * 0.35 + 0.18,
      id = {};
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3,
        c = (a + 2) % 3,
        along = L[b] >= L[c] ? b : c,
        cross = along === b ? c : b;
      for (const s of [0, 1]) {
        const q = [];
        for (const [i, j] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ]) {
          const p = [0, 0, 0],
            n = [0, 0, 0];
          p[a] = s ? hi[a] : lo[a];
          p[b] = i ? hi[b] - r : lo[b] + r;
          p[c] = j ? hi[c] - r : lo[c] + r;
          n[a] = s ? 1 : -1;
          const U = Math.min(1 / L[along], 0.45),
            V = Math.min(0.8 / L[cross], 0.9);
          q.push(
            (id[`${a}${s}${i}${j}`] = this.vert(
              p,
              n,
              (p[along] - lo[along]) * U,
              o * (this.k.cell === 1 ? 1 : 0) + (p[cross] - lo[cross]) * V * (this.k.cell === 1 ? 0.6 : 1),
            )),
          );
        }
        s ? this.face(...q) : this.face(q[0], q[3], q[2], q[1]);
      }
    }
    if (!r) return this;
    // Bevels share the flat faces' vertices, so shading rolls smoothly round the edge.
    const at = (a, s, b, i, c, j) => (b === (a + 1) % 3 ? id[`${a}${s}${i}${j}`] : id[`${a}${s}${j}${i}`]);
    const tri = (p, q, w, n) => {
      const P = (k) => [this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]],
        [A, B, C] = [P(p), P(q), P(w)],
        u = A.map((v, k) => B[k] - v),
        v = A.map((x, k) => C[k] - x),
        N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        M = [0, 1, 2].map((k) => this.n[p * 3 + k] + this.n[q * 3 + k] + this.n[w * 3 + k]);
      N[0] * M[0] + N[1] * M[1] + N[2] * M[2] > 0 ? this.i.push(p, q, w) : this.i.push(p, w, q);
    };
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3,
        c = (a + 2) % 3;
      for (const s of [0, 1])
        for (const t of [0, 1]) {
          const p = at(a, s, b, t, c, 0),
            q = at(a, s, b, t, c, 1),
            w = at(b, t, a, s, c, 1),
            y = at(b, t, a, s, c, 0);
          tri(p, q, w);
          tri(p, w, y);
        }
    }
    for (const s of [0, 1]) for (const t of [0, 1]) for (const w of [0, 1]) tri(at(0, s, 1, t, 2, w), at(1, t, 0, s, 2, w), at(2, w, 0, s, 1, t));
    return this;
  }
  // Lathe: profile [[radius, y], ...] around (x, z)
  turn(x, z, prof, n = 12, cap = true) {
    let y = 0;
    const len = prof.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - prof[i - 1][0], q[1] - prof[i - 1][1]) : 0), 0) || 1;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j],
        [r1, y1] = prof[j + 1],
        l = Math.hypot(r1 - r0, y1 - y0) || 1,
        nr = (y1 - y0) / l,
        ny = -(r1 - r0) / l,
        v0 = y / len,
        v1 = (y += l) / len;
      let prev;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a),
          q = [
            this.vert([x + c * r0, y0, z + s * r0], [c * nr, ny, s * nr], i / n, v0),
            this.vert([x + c * r1, y1, z + s * r1], [c * nr, ny, s * nr], i / n, v1),
          ];
        if (prev) this.i.push(prev[0], prev[1], q[1], prev[0], q[1], q[0]);
        prev = q;
      }
    }
    if (cap) {
      const [r, h] = prof[prof.length - 1];
      if (r > 0.004) {
        const o = this.vert([x, h, z], [0, 1, 0], 0.5, 0.5);
        let p;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2,
            q = this.vert([x + Math.cos(a) * r, h, z + Math.sin(a) * r], [0, 1, 0], 0.5 + Math.cos(a) * 0.45, 0.5 + Math.sin(a) * 0.45);
          if (p != null) this.i.push(o, q, p);
          p = q;
        }
      }
    }
    return this;
  }
  tube(x, z, r, y0, y1, n = 8) {
    return this.turn(
      x,
      z,
      [
        [r, y0],
        [r, y1],
      ],
      n,
    );
  }
  // Bar between two points
  bar(a, b, w, h = w) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d),
      e = d.map((v) => v / l),
      s = Math.abs(e[1]) > 0.98 ? [1, 0, 0] : [e[2], 0, -e[0]].map((v) => v / Math.hypot(e[0], e[2])),
      u = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]],
      P = (q, i, j) => [0, 1, 2].map((k) => q[k] + (s[k] * w * i + u[k] * h * j) / 2);
    for (const [n, i0, j0, i1, j1] of [
      [u, -1, 1, 1, 1],
      [u.map((v) => -v), 1, -1, -1, -1],
      [s, 1, 1, 1, -1],
      [s.map((v) => -v), -1, -1, -1, 1],
    ])
      this.sheet([P(a, i0, j0), P(a, i1, j1), P(b, i1, j1), P(b, i0, j0)], n, l);
    return this;
  }
  sheet(P, n, l = 1) {
    const q = P.map((p, i) => this.vert(p, n, i > 1 ? Math.min(1, l) : 0, i === 1 || i === 2 ? 0.3 : 0.1)),
      a = P[0],
      b = P[1],
      c = P[2],
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      N = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    N > 0 ? this.face(...q) : this.face(q[0], q[3], q[2], q[1]);
  }
  // Cloth: f(u, v) -> point, with smooth normals from differences
  cloth(nu, nv, f, back = false, shadeF) {
    const g = [],
      E = 0.004;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv,
          p = f(u, v),
          a = f(Math.min(1, u + E), v),
          a0 = f(Math.max(0, u - E), v),
          b = f(u, Math.min(1, v + E)),
          b0 = f(u, Math.max(0, v - E)),
          x = a.map((q, k) => q - a0[k]),
          y = b.map((q, k) => q - b0[k]);
        let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
        const l = Math.hypot(...n) || 1;
        n = n.map((q) => q / l);
        g.push(this.vert(p, n, u, v, shadeF ? shadeF(u, v) : 1));
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i,
          q = [g[a], g[a + 1], g[a + nu + 2], g[a + nu + 1]];
        this.face(...q);
        if (back) this.face(q[0], q[3], q[2], q[1]);
      }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('extra', new THREE.Float32BufferAttribute(this.e, 4));
    g.setIndex(this.i);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    g.userData.tris = this.i.length / 3;
    return g;
  }
}

const TW = { t: 1, r: 0.5 }, // tinted wood
  TF = { t: 1, r: 0.95 },
  UP = { t: 1, s: 1, r: 0.92 }; // upholstery: colour and pattern per instance
const M = {};
const TONE_DARK = col('#4a2c1c');
const noise = (a, b) => Math.sin(a * 5.1 + b * 3.3) * 0.5 + Math.sin(a * 11.7 - b * 7.9 + 1.3) * 0.3 + Math.sin(a * 2.3 + b * 17.1) * 0.2;

// --- Building blocks
M.cube = (m) => m.mat(W1, 0, { t: 1, r: 0.6 }).box(-0.5, 0, -0.5, 0.5, 1, 0.5);
// Grain along y in woodcube, along x in woodbar
M.woodbar = (m) => {
  const e = 0.001;
  m.mat(W1, CELL.wood, TW).box(-0.5, 0, -0.5 + e, 0.5, 1 - 2 * e, 0.5 - e);
};
M.woodcube = (m) => {
  const e = 0.001;
  m.mat(W1, CELL.wood, TW).box(-0.5 + e, 0, -0.5 + e, 0.5 - e, 1, 0.5 - e);
};
M.steelcube = (m) => m.mat(W1, 0, { t: 1, r: 0.35, m: 1 }).box(-0.5, 0, -0.5, 0.5, 1, 0.5);
M.stonecube = (m) => m.mat(W1, CELL.stone, { t: 1, r: 0.9 }).box(-0.5, 0, -0.5, 0.5, 1, 0.5);
M.marblecube = (m) => m.mat(W1, CELL.marble, { t: 1, r: 0.3 }).box(-0.5, 0, -0.5, 0.5, 1, 0.5);
M.glowcube = (m) => m.mat(W1, 0, { t: 1, g: 1.1 }).box(-0.5, 0, -0.5, 0.5, 1, 0.5);
M.post = (m) => m.mat(W1, 0, { t: 1, r: 0.5 }).tube(0, 0, 0.5, 0, 1, 14);
M.pipe = (m) => m.mat(W1, 0, { t: 1, r: 0.3, m: 1 }).tube(0, 0, 0.5, 0, 1, 10);
M.sign = (m) =>
  m.mat(W1, 0, { s: 1, r: 0.8 }).quad(
    [
      [-0.5, 0, 0],
      [0.5, 0, 0],
      [0.5, 1, 0],
      [-0.5, 1, 0],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );

// --- Bedrooms -----------------------------------------------------------------------------------
const bedEnd = (m, z, top, rails) => {
  for (const x of [-0.46, 0.46]) m.box(x - 0.035, 0, z - 0.03, x + 0.035, top, z + 0.03, 0.012);
  for (const y of rails) m.box(-0.45, y - 0.055, z - 0.016, 0.45, y + 0.055, z + 0.016, 0.01);
};
// Head towards -z
M.bed = (m) => {
  m.mat(W1, CELL.wood, TW);
  bedEnd(m, -1.0, 1.0, [0.34, 0.68, 0.9]);
  bedEnd(m, 1.0, 0.86, [0.34, 0.72]);
  for (const x of [-0.45, 0.45]) m.box(x - 0.016, 0.3, -0.98, x + 0.016, 0.42, 0.98, 0.008);
  m.mat(DARK, 0, { r: 0.5, m: 1 }).box(-0.43, 0.33, -0.97, 0.43, 0.36, 0.97);
};
M.bunk = (m) => {
  m.mat(W1, CELL.wood, TW);
  bedEnd(m, -1.0, 1.98, [0.34, 0.62, 0.9, 1.2, 1.46, 1.74, 1.9]);
  bedEnd(m, 1.0, 1.98, [0.34, 0.62, 0.9, 1.2, 1.46, 1.74, 1.9]);
  for (const y of [0.3, 1.36]) for (const x of [-0.45, 0.45]) m.box(x - 0.016, y, -0.98, x + 0.016, y + 0.12, 0.98, 0.008);
  m.box(0.43, 1.72, -0.98, 0.46, 1.8, 0.2, 0.008);
  m.mat(DARK, 0, { r: 0.5, m: 1 });
  for (const y of [0.33, 1.39]) m.box(-0.43, y, -0.97, 0.43, y + 0.03, 0.97);
};
// Single bed on tall legs with room for a desk below
M.loft = (m) => {
  m.mat(W1, CELL.wood, TW);
  bedEnd(m, -1.0, 1.98, [0.3, 0.7, 1.1, 1.46, 1.74, 1.9]);
  bedEnd(m, 1.0, 1.98, [0.3, 0.7, 1.1, 1.46, 1.74, 1.9]);
  for (const x of [-0.45, 0.45]) m.box(x - 0.016, 1.36, -0.98, x + 0.016, 1.48, 0.98, 0.008);
  m.mat(DARK, 0, { r: 0.5, m: 1 }).box(-0.43, 1.39, -0.97, 0.43, 1.42, 0.97);
};
const mattress = (m, c = W1) => m.mat(c, CELL.weave, { r: 0.95 }).box(-0.44, 0, -0.97, 0.44, 0.17, 0.97, 0.045);
const pillow = (m, x, z, ry, k = 1) => {
  m.at(x, 0.17, z, ry, -0.12);
  const f = (s) => (u, v) => {
    const a = u * 2 - 1,
      b = v * 2 - 1,
      e = Math.pow(Math.max(0, 1 - a ** 4), 0.5) * Math.pow(Math.max(0, 1 - b ** 4), 0.5);
    return [s * a * 0.31 * k * (1 - 0.06 * b * b), 0.07 + s * e * 0.075 + 0.012 * noise(a, b), b * 0.2 * k * (1 - 0.06 * a * a)];
  };
  m.cloth(8, 6, (u, v) => f(1)(u, 1 - v));
  m.cloth(8, 4, (u, v) => f(-1)(u, 1 - v));
  m.at();
};
const duvet = (m, z0, z1, drop, amp, ph) =>
  // across u: hangs down one side, over the top, down the other
  m.cloth(18, 14, (u, v) => {
    const s = (u * 2 - 1) * (0.5 + drop),
      z = z1 + (z0 - z1) * v,
      over = Math.max(0, Math.abs(s) - 0.44),
      side = Math.sign(s),
      end = Math.min(1, v / 0.12),
      puff = 0.045 * Math.sqrt(Math.max(0, 1 - (s / 0.5) ** 4)) * end,
      w = noise(u * 2.2 + ph, v * 2.6) * amp;
    if (!over) return [s, 0.185 + puff + w * 0.8 * end, z];
    const k = Math.min(over, 0.06) / 0.06;
    return [
      side * (0.44 + 0.055 * Math.sin((k * Math.PI) / 2) + 0.022 * Math.sin(z * 11 + ph * 3) * Math.min(1, over * 5)),
      0.185 + puff * (1 - k) - Math.max(0, over - 0.03) + w * 0.4 * (1 - k),
      z,
    ];
  });
M.beddingMade = (m) => {
  mattress(m, WHITE);
  m.mat(W1, 0, UP);
  duvet(m, -0.42, 1.0, 0.2, 0.02, 0.4);
  m.mat(WHITE, CELL.crumple, { r: 0.95 }).cloth(8, 3, (u, v) => {
    const s = (u * 2 - 1) * 0.55;
    return [Math.sign(s) * Math.min(0.5, Math.abs(s)), 0.245 - Math.max(0, Math.abs(s) - 0.45) * 1.4 - 0.03 * (v - 0.5) ** 2, -0.3 - v * 0.22];
  });
  m.mat(WHITE, CELL.crumple, { r: 0.95 });
  pillow(m, -0.02, -0.76, 0.04);
};
M.beddingCosy = (m) => {
  mattress(m, col('#c9ccd2'));
  m.mat(W1, 0, UP);
  duvet(m, -0.5, 0.96, 0.3, 0.045, 2.1);
  pillow(m, -0.2, -0.78, 0.12, 0.94);
  m.mat(WHITE, CELL.crumple, { r: 0.95 });
  pillow(m, 0.14, -0.7, -0.22, 0.94);
  // a throw across the foot
  m.mat(col('#c9b79a'), CELL.weave, { r: 1 }).cloth(12, 4, (u, v) => {
    const s = (u * 2 - 1) * 0.74,
      o = Math.max(0, Math.abs(s) - 0.47);
    return [Math.sign(s) * Math.min(0.515, Math.abs(s)), 0.265 - o + 0.012 * noise(u * 4, v * 3), 0.85 - v * 0.5 + 0.03 * Math.sin(u * 9)];
  });
};
M.beddingMessy = (m) => {
  mattress(m, col('#dfe2e6'));
  m.mat(W1, 0, UP);
  m.cloth(16, 14, (u, v) => {
    const s = (u * 2 - 1) * 0.62,
      o = Math.max(0, Math.abs(s) - 0.46),
      z = 0.98 - v * (1.15 + 0.2 * Math.sin(u * 5));
    return [
      Math.sign(s) * Math.min(0.5, Math.abs(s)) + 0.02 * noise(v * 5, u),
      0.21 + 0.055 * (1 + noise(u * 3, v * 3.4)) * Math.min(1, v * 8) - o * 1.5 + 0.1 * Math.exp(-(((v - 0.92) / 0.09) ** 2)),
      z,
    ];
  });
  m.mat(WHITE, CELL.crumple, { r: 0.95 });
  pillow(m, 0.1, -0.74, 0.5);
};
M.beddingBare = (m) => {
  // the college's navy vinyl mattress with white piping
  m.mat(col('#22304d'), CELL.leather, { r: 0.55 }).box(-0.44, 0, -0.97, 0.44, 0.17, 0.97, 0.04);
  m.mat(col('#d5d8de'), 0, { r: 0.6 });
  for (const x of [-0.442, 0.442]) m.box(x - 0.004, 0.128, -0.93, x + 0.004, 0.138, 0.93);
  m.box(-0.4, 0.128, 0.968, 0.4, 0.138, 0.974);
};
M.bin = (m) => {
  // storage tub for under the bed
  m.mat(col('#c9d2d8'), 0, { t: 1, r: 0.4 }).box(-0.3, 0, -0.2, 0.3, 0.22, 0.2, 0.03);
  m.mat(WHITE, 0, { r: 0.4 }).box(-0.32, 0.22, -0.22, 0.32, 0.25, 0.22, 0.01);
};
M.desk = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.56, 0.72, -0.3, 0.56, 0.755, 0.3, 0.008);
  m.box(-0.55, 0, -0.29, -0.52, 0.72, 0.28);
  m.box(-0.52, 0.25, -0.29, 0.14, 0.7, -0.27);
  m.box(0.14, 0.05, -0.29, 0.55, 0.72, 0.26);
  for (const [a, b] of [
    [0.52, 0.7],
    [0.33, 0.505],
    [0.07, 0.315],
  ]) {
    m.mat(W1, CELL.wood, TW).box(0.155, a, 0.26, 0.535, b, 0.282, 0.006);
    m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(0.29, (a + b) / 2 - 0.006, 0.282, 0.4, (a + b) / 2 + 0.006, 0.302);
  }
  m.mat(W1, CELL.wood, TW).box(-0.5, 0.62, 0.24, 0.12, 0.71, 0.262, 0.006);
};
M.hutch = (m) => {
  // shelves for a desk top, 1.12 wide
  m.mat(W1, CELL.wood, TW);
  for (const x of [-0.55, 0.53]) m.box(x, 0, -0.29, x + 0.02, 0.86, -0.04);
  for (const y of [0.4, 0.64, 0.84]) m.box(-0.53, y, -0.29, 0.53, y + 0.02, -0.04);
  m.box(-0.53, 0.38, -0.295, 0.53, 0.86, -0.285);
  m.mat(W1, CELL.books, { r: 0.8, k: 1 });
  bookRow(m, -0.5, 0.1, 0.42, -0.24, -0.09, 0.19, 0);
  bookRow(m, 0.12, 0.48, 0.66, -0.24, -0.09, 0.16, 2);
};
function bookRow(m, x0, x1, y, z0, z1, h, row) {
  // front face shows one row of the spine texture; rows 0 to 3 in each of the two drawings
  const v0 = 1 - ((row >> 1) % 4 + 1) * 0.25,
    f = [0.93, 1, 0.9][row % 3];
  m.mat([f, f, f], CELL.books + (row & 1), { r: 0.85 });
  const u1 = Math.min(1, (x1 - x0) / 1.1);
  m.quad(
    [
      [x0, y, z1],
      [x1, y, z1],
      [x1, y + h, z1],
      [x0, y + h, z1],
    ],
    [0, 0, 1],
    [
      [0, v0 + 0.01],
      [u1, v0 + 0.01],
      [u1, v0 + 0.21],
      [0, v0 + 0.21],
    ],
  );
  m.mat(col('#d9d2c0'), 0, { r: 0.95 });
  m.quad(
    [
      [x0, y + h * 0.95, z1],
      [x1, y + h * 0.95, z1],
      [x1, y + h * 0.95, z0],
      [x0, y + h * 0.95, z0],
    ],
    [0, 1, 0],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  m.mat(col('#4a342a'), 0, { r: 0.85 });
  for (const [x, s] of [
    [x0, -1],
    [x1, 1],
  ])
    m.quad(
      s > 0
        ? [
            [x, y, z1],
            [x, y, z0],
            [x, y + h * 0.95, z0],
            [x, y + h * 0.95, z1],
          ]
        : [
            [x, y, z0],
            [x, y, z1],
            [x, y + h * 0.95, z1],
            [x, y + h * 0.95, z0],
          ],
      [s, 0, 0],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    );
}
M.chairWood = (m) => {
  // slatted oak desk chair, back towards -z
  m.mat(W1, CELL.wood, TW).box(-0.21, 0.42, -0.2, 0.21, 0.455, 0.22, 0.015);
  for (const x of [-0.19, 0.19]) {
    m.bar([x, 0, 0.19], [x * 0.95, 0.43, 0.18], 0.035);
    m.bar([x, 0, -0.24], [x, 0.45, -0.18], 0.035);
    m.bar([x, 0.45, -0.18], [x * 0.97, 0.88, -0.25], 0.035);
  }
  for (const y of [0.58, 0.7, 0.83]) m.box(-0.185, y - 0.032, -0.225 - (y - 0.45) * 0.12, 0.185, y + 0.032, -0.205 - (y - 0.45) * 0.12, 0.008);
  for (const x of [-0.19, 0.19]) m.bar([x, 0.16, 0.18], [x, 0.16, -0.21], 0.02);
};
M.chairShell = (m) => {
  // black shell on a sled base
  const F = (b) => (u, v) => {
    const a = u * 2 - 1,
      t = v * 1.0,
      k = Math.max(0, t - 0.5) * 2,
      s = Math.min(1, t * 2);
    return [
      a * 0.22 * (1 - 0.12 * k),
      0.44 + 0.012 * a * a + (k > 0 ? 0.02 + 0.4 * k : 0.02 * (1 - s) * -1) + b,
      0.21 - s * 0.4 - k * 0.1 + 0.03 * a * a * k,
    ];
  };
  m.mat(W1, 0, { t: 1, r: 0.5 }).cloth(6, 8, F(0), true);
  m.mat(STEEL, 0, { r: 0.3, m: 1 });
  for (const x of [-0.2, 0.2]) {
    m.bar([x, 0.012, -0.24], [x, 0.012, 0.22], 0.02);
    m.bar([x, 0.012, 0.21], [x * 0.85, 0.43, 0.14], 0.02);
    m.bar([x, 0.012, -0.23], [x * 0.85, 0.44, -0.12], 0.02);
  }
};
M.chairSwivel = (m) => {
  m.mat(W1, CELL.weave, TF).box(-0.24, 0.44, -0.23, 0.24, 0.52, 0.24, 0.035);
  m.box(-0.22, 0.58, -0.3, 0.22, 1.02, -0.24, 0.03);
  m.mat(DARK, 0, { r: 0.4 }).box(-0.03, 0.4, -0.29, 0.03, 0.75, -0.26);
  m.tube(0, 0, 0.025, 0.1, 0.44, 8);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    m.bar([0, 0.11, 0], [Math.cos(a) * 0.27, 0.06, Math.sin(a) * 0.27], 0.04, 0.025);
    m.box(Math.cos(a) * 0.27 - 0.022, 0, Math.sin(a) * 0.27 - 0.022, Math.cos(a) * 0.27 + 0.022, 0.05, Math.sin(a) * 0.27 + 0.022, 0.01);
  }
};
M.dresser = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.4, 0.04, -0.24, 0.4, 0.8, 0.22);
  m.box(-0.415, 0.8, -0.25, 0.415, 0.83, 0.25, 0.008);
  for (let i = 0; i < 4; i++) {
    m.mat(W1, CELL.wood, TW).box(-0.385, 0.06 + i * 0.185, 0.22, 0.385, 0.232 + i * 0.185, 0.24, 0.005);
    m.mat(STEEL, 0, { r: 0.3, m: 1 });
    for (const x of [-0.2, 0.2]) m.box(x - 0.05, 0.14 + i * 0.185, 0.24, x + 0.05, 0.152 + i * 0.185, 0.258);
  }
};
M.wardrobe = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.45, 0.06, -0.29, 0.45, 2.0, 0.27);
  m.mat(DARK, 0, {}).box(-0.44, 0, -0.27, 0.44, 0.06, 0.24);
  for (const s of [-1, 1]) {
    m.mat(W1, CELL.wood, TW).box(s * 0.004, 0.08, 0.27, s * 0.445, 1.98, 0.29, 0.005);
    m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(s * 0.035, 0.95, 0.29, s * 0.05, 1.12, 0.315);
  }
};
// Built-in closet without doors, 1 m wide: rail, hanging clothes, shelf, boxes
M.closet = (m) => {
  m.mat(W1, CELL.wood, TW);
  for (const x of [-0.5, 0.47]) m.box(x, 0, -0.3, x + 0.03, 2.1, 0.28);
  m.box(-0.47, 1.72, -0.3, 0.47, 1.75, 0.2);
  m.box(-0.5, 2.1, -0.3, 0.5, 2.13, 0.28);
  m.mat(col('#6a5a4c'), 0, {}).box(-0.47, 0, -0.3, 0.47, 2.1, -0.29);
  m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(-0.47, 1.62, -0.05, 0.47, 1.645, -0.025);
  const P = ['#2b3d5c', '#8c2f39', '#d9d5cb', '#3a3b3f', '#6c7f5a', '#b98a4a', '#7d8ca0', '#46324f', '#c9a9a0'].map(col);
  for (let i = 0; i < 11; i++) {
    const x = -0.4 + i * 0.072 + (i % 3) * 0.008,
      l = 0.62 + ((i * 7) % 5) * 0.07;
    m.mat(P[(i * 5) % 9], CELL.crumple, { r: 0.95 });
    m.cloth(4, 5, (u, v) => [x + 0.02 * Math.sin(u * 7 + i) * v, 1.6 - v * l - 0.06 * Math.abs(u * 2 - 1) * (1 - v), 0.2 - u * 0.44], true);
  }
  m.mat(col('#8f949a'), 0, { r: 0.7 }).box(-0.42, 1.75, -0.22, -0.02, 1.95, 0.1, 0.02);
  m.mat(col('#b7643c'), CELL.weave, {}).box(0.06, 1.75, -0.2, 0.4, 1.9, 0.12, 0.04);
  m.mat(col('#2f3136'), 0, { r: 0.6 });
  for (const x of [-0.3, -0.12, 0.12, 0.3]) m.box(x - 0.045, 0, -0.1, x + 0.045, 0.09, 0.18, 0.03);
};
M.bookcase = (m) => {
  m.mat(W1, CELL.wood, TW);
  for (const x of [-0.4, 0.38]) m.box(x, 0, -0.14, x + 0.02, 0.92, 0.14);
  for (const y of [0.04, 0.33, 0.62, 0.9]) m.box(-0.38, y, -0.14, 0.38, y + 0.02, 0.14);
  m.box(-0.38, 0.04, -0.14, 0.38, 0.92, -0.13);
  bookRow(m, -0.36, 0.12, 0.06, -0.1, 0.09, 0.22, 0);
  bookRow(m, -0.36, 0.3, 0.35, -0.1, 0.08, 0.21, 1);
  bookRow(m, -0.1, 0.36, 0.64, -0.1, 0.09, 0.2, 2);
  m.mat(col('#d8a23a'), 0, { r: 0.5 }).box(-0.33, 0.64, -0.06, -0.18, 0.78, 0.08, 0.03);
};
M.cubby = (m) => {
  // tall cube shelf with baskets
  m.mat(W1, CELL.wood, TW);
  for (let i = 0; i < 4; i++) m.box(-0.57 + i * 0.37, 0, -0.19, -0.54 + i * 0.37, 1.48, 0.19);
  for (let j = 0; j < 5; j++) m.box(-0.57, j * 0.3625, -0.19, 0.57, j * 0.3625 + 0.03, 0.19);
  const P = ['#5b6a78', '#c4a878', '#8c4a3a', '#3c4a44', '#d9d3c6'].map(col);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 3; i++) {
      const x = -0.52 + i * 0.37,
        y = 0.03 + j * 0.3625,
        k = (i * 3 + j * 5) % 7;
      if (k < 3) m.mat(P[(i + j) % 5], CELL.weave, {}).box(x, y, -0.15, x + 0.31, y + 0.24, 0.17, 0.02);
      else if (k < 6) bookRow(m, x + 0.01, x + 0.2 + k * 0.015, y, -0.12, 0.1, 0.2 + (k % 2) * 0.03, k % 3);
    }
};
M.fridge = (m) => {
  m.mat(DARK, 0, { r: 0.35 }).box(-0.24, 0.02, -0.24, 0.24, 0.84, 0.22, 0.012);
  m.mat(col('#303136'), 0, { r: 0.28 }).box(-0.238, 0.03, 0.22, 0.238, 0.83, 0.26, 0.012);
  m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(-0.21, 0.5, 0.26, -0.19, 0.78, 0.285);
  m.mat(BLACK, 0, { r: 0.3 }).box(-0.23, 0.845, -0.2, 0.23, 1.1, 0.16, 0.012);
  m.mat(col('#3a4048'), 0, { r: 0.12 }).box(-0.21, 0.87, 0.16, 0.1, 1.08, 0.168);
};
M.nightstand = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.22, 0.04, -0.2, 0.22, 0.55, 0.18, 0.006);
  m.box(-0.2, 0.33, 0.18, 0.2, 0.52, 0.197, 0.005);
  m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(-0.05, 0.42, 0.197, 0.05, 0.432, 0.215);
};
M.deskLamp = (m) => {
  m.mat(DARK, 0, { r: 0.4 }).turn(
    0,
    0,
    [
      [0.075, 0],
      [0.075, 0.015],
    ],
    12,
  );
  m.bar([0, 0.01, 0], [0, 0.34, -0.05], 0.014);
  m.bar([0, 0.34, -0.05], [0, 0.42, 0.12], 0.014);
  m.mat(DARK, 0, { r: 0.4 }).turn(
    0,
    0.14,
    [
      [0.075, 0.33],
      [0.035, 0.43],
    ],
    12,
  );
  m.mat(col('#ffe3ad'), 0, { g: 1.6 }).turn(
    0,
    0.14,
    [
      [0.001, 0.334],
      [0.066, 0.335],
    ],
    10,
    false,
  );
};
M.tableLamp = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.35 }).turn(
    0,
    0,
    [
      [0.07, 0],
      [0.09, 0.06],
      [0.05, 0.2],
      [0.015, 0.26],
      [0.012, 0.34],
    ],
    14,
  );
  m.mat(col('#f6e3bd'), CELL.weave, { g: 0.55 }).turn(
    0,
    0,
    [
      [0.17, 0.3],
      [0.12, 0.54],
    ],
    16,
    false,
  );
};
M.laptop = (m) => {
  m.mat(STEEL, 0, { r: 0.4, m: 1 }).box(-0.165, 0, -0.11, 0.165, 0.014, 0.115, 0.005);
  m.mat(BLACK, 0, { r: 0.7 }).box(-0.145, 0.014, -0.075, 0.145, 0.0155, 0.025);
  m.at(0, 0.012, -0.11, 0, -0.32);
  m.mat(STEEL, 0, { r: 0.4, m: 1 }).box(-0.165, 0, -0.006, 0.165, 0.225, 0.002, 0.004);
  m.mat(W1, CELL.screen, { g: 0.75 }).quad(
    [
      [-0.155, 0.012, 0.0035],
      [0.155, 0.012, 0.0035],
      [0.155, 0.215, 0.0035],
      [-0.155, 0.215, 0.0035],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  m.at();
};
M.monitor = (m) => {
  m.mat(BLACK, 0, { r: 0.4 }).box(-0.12, 0, -0.08, 0.12, 0.012, 0.08, 0.005);
  m.box(-0.025, 0.01, -0.03, 0.025, 0.2, -0.01);
  m.box(-0.3, 0.13, -0.02, 0.3, 0.48, 0.015, 0.008);
  m.mat(W1, CELL.screen, { g: 0.75 }).quad(
    [
      [-0.285, 0.145, 0.0165],
      [0.285, 0.145, 0.0165],
      [0.285, 0.465, 0.0165],
      [-0.285, 0.465, 0.0165],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  m.mat(DARK, 0, { r: 0.6 }).box(-0.2, 0, 0.14, 0.2, 0.018, 0.27, 0.005);
};
M.clutter = (m) => {
  // mug, pens, open notebook, bottle, sticky notes
  m.mat(col('#c6512f'), 0, { r: 0.35 }).turn(
    -0.16,
    0.02,
    [
      [0.034, 0],
      [0.04, 0.09],
      [0.034, 0.088],
      [0.03, 0.012],
    ],
    10,
  );
  m.mat(DARK, 0, { r: 0.4 }).turn(
    0.17,
    -0.06,
    [
      [0.034, 0],
      [0.034, 0.1],
    ],
    8,
  );
  ['#d9b32e', '#2f6fa8', '#b8362f', '#3a3a3e'].forEach((c, i) =>
    m.mat(col(c), 0, {}).bar([0.17, 0.05, -0.06], [0.155 + i * 0.014, 0.17, -0.075 + (i % 2) * 0.03], 0.007),
  );
  m.mat(WHITE, 0, { r: 0.9 }).box(-0.08, 0, -0.03, 0.09, 0.012, 0.14, 0.003);
  m.mat(col('#7e93a8'), 0, {}).box(-0.06, 0.0125, 0.0, 0.07, 0.0128, 0.1);
  m.mat(col('#4f8f9b'), 0, { r: 0.3 }).turn(
    -0.13,
    -0.12,
    [
      [0.034, 0],
      [0.036, 0.17],
      [0.015, 0.2],
      [0.016, 0.23],
    ],
    10,
  );
};
M.bookstack = (m) => {
  ['#7a2f2a', '#dccfae', '#2d4a63', '#4e6b4c'].forEach((c, i) => {
    m.at(0, i * 0.034, 0, (i * 1.7) % 0.5);
    m.mat(col(c), 0, { r: 0.7 }).box(-0.115, 0, -0.08, 0.115, 0.032, 0.08, 0.003);
    m.mat(WHITE, 0, { r: 0.95 }).box(-0.105, 0.004, -0.081, 0.117, 0.028, 0.076);
  });
  m.at();
};
M.toiletries = (m) => {
  const B = [
    [-0.16, 0, 0.03, 0.17, '#3f8f7d'],
    [-0.08, 0.05, 0.026, 0.13, '#e9e6dc'],
    [0, -0.02, 0.032, 0.2, '#6fa4c4'],
    [0.08, 0.04, 0.022, 0.12, '#c9569a'],
    [0.15, -0.01, 0.028, 0.16, '#e2c14a'],
  ];
  for (const [x, z, r, h, c] of B)
    m.mat(col(c), 0, { r: 0.3 }).turn(
      x,
      z,
      [
        [r, 0],
        [r, h * 0.75],
        [r * 0.45, h * 0.85],
        [r * 0.45, h],
      ],
      8,
    );
};
M.backpack = (m) => {
  m.mat(W1, CELL.weave, { t: 1, r: 0.9 }).box(-0.16, 0, -0.1, 0.16, 0.44, 0.08, 0.07);
  m.box(-0.12, 0.03, 0.05, 0.12, 0.24, 0.14, 0.04);
  m.mat(DARK, CELL.weave, {});
  for (const x of [-0.09, 0.09]) m.bar([x, 0.4, -0.09], [x, 0.1, -0.13], 0.045, 0.012);
};
M.shoes = (m) => {
  for (const [x, a] of [
    [-0.08, 0.1],
    [0.09, -0.25],
  ]) {
    m.at(x, 0, 0, a);
    m.mat(W1, 0, { t: 1, r: 0.8 }).box(-0.045, 0.02, -0.13, 0.045, 0.1, 0.02, 0.035).box(-0.045, 0.02, -0.04, 0.045, 0.07, 0.14, 0.03);
    m.mat(WHITE, 0, {}).box(-0.048, 0, -0.135, 0.048, 0.025, 0.145, 0.008);
  }
  m.at();
};
M.basket = (m) => {
  m.mat(W1, CELL.weave, { t: 1 }).turn(
    0,
    0,
    [
      [0.19, 0],
      [0.23, 0.5],
      [0.21, 0.49],
    ],
    14,
    false,
  );
  m.mat(col('#7d8794'), CELL.crumple, {}).turn(
    0,
    0,
    [
      [0.21, 0.42],
      [0.16, 0.5],
      [0.05, 0.55],
    ],
    10,
  );
  m.mat(col('#a8483d'), CELL.crumple, {}).box(-0.12, 0.44, -0.02, 0.1, 0.56, 0.14, 0.05);
};
M.trash = (m) =>
  m.mat(W1, 0, { t: 1, r: 0.5 }).turn(
    0,
    0,
    [
      [0.12, 0],
      [0.15, 0.36],
      [0.14, 0.355],
      [0.115, 0.02],
    ],
    12,
  );
M.plant = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.6 }).turn(
    0,
    0,
    [
      [0.05, 0],
      [0.075, 0.12],
      [0.066, 0.118],
    ],
    12,
  );
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      l = 0.12 + (i % 4) * 0.035;
    m.mat(col(i % 2 ? '#4f7d3f' : '#6a9a4a'), 0, { r: 0.6 }).cloth(
      1,
      4,
      (u, v) => {
        const r = v * l,
          w = 0.024 * Math.sin(Math.min(1, v * 1.02 + 0.05) * Math.PI),
          y = 0.12 + 0.18 * v - 0.2 * v * v * (0.5 + (i % 3) * 0.4);
        return [Math.cos(a) * r - Math.sin(a) * w * (u * 2 - 1), y, Math.sin(a) * r + Math.cos(a) * w * (u * 2 - 1)];
      },
      true,
    );
  }
};
M.floorPlant = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.6 }).turn(
    0,
    0,
    [
      [0.15, 0],
      [0.2, 0.34],
      [0.18, 0.33],
    ],
    14,
  );
  m.mat(col('#6b5136'), 0, {}).tube(0, 0, 0.018, 0.3, 0.8, 6);
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4,
      h = 0.5 + (i / 20) * 0.75,
      l = 0.36 - (i / 20) * 0.12;
    m.mat(col(i % 2 ? '#3f6b38' : '#55853f'), 0, { r: 0.55 }).cloth(
      2,
      4,
      (u, v) => {
        const r = v * l,
          w = 0.055 * Math.sin(Math.min(1, v * 1.02 + 0.04) * Math.PI),
          s = u * 2 - 1;
        return [Math.cos(a) * r - Math.sin(a) * w * s, h + 0.22 * v - 0.32 * v * v + 0.015 * s * s, Math.sin(a) * r + Math.cos(a) * w * s];
      },
      true,
    );
  }
};
M.beanbag = (m) => {
  m.mat(W1, CELL.leather, { t: 1, r: 0.85 }).cloth(
    14,
    8,
    (u, v) => {
      const a = -u * 6.283,
        r = 0.42 * Math.sin(Math.min(1, v * 0.93 + 0.07) * Math.PI * 0.94) ** 0.6,
        back = Math.max(0, -Math.sin(-a));
      return [Math.cos(a) * r, 0.02 + (1 - v) * (0.34 + 0.34 * back) + 0.01 * noise(u * 6, v * 5), Math.sin(-a) * -r * 0.95 * -1];
    },
    true,
  );
};
// Wall things: flat against z = 0, facing +z, centred on x with the bottom at y = 0; unit size
M.poster = (m) => {
  m.mat(W1, 0, { s: 1, r: 0.6 }).quad(
    [
      [-0.5, 0, 0.004],
      [0.5, 0, 0.004],
      [0.5, 1, 0.004],
      [-0.5, 1, 0.004],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
};
M.frame = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.5 });
  m.box(-0.5, 0, 0, 0.5, 0.045, 0.03).box(-0.5, 0.955, 0, 0.5, 1, 0.03).box(-0.5, 0, 0, -0.47, 1, 0.03).box(0.47, 0, 0, 0.5, 1, 0.03);
  m.mat(W1, 0, { s: 1, r: 0.35 }).quad(
    [
      [-0.47, 0.045, 0.012],
      [0.47, 0.045, 0.012],
      [0.47, 0.955, 0.012],
      [-0.47, 0.955, 0.012],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
};
M.tapestry = (m) => {
  m.ao = 0;
  m.mat(W1, 0, { s: 1, r: 0.95 }).cloth(14, 6, (u, v) => [
    (u - 0.5) * (1 - 0.04 * Math.sin(v * 3)),
    v - 0.035 * Math.cos(u * 25) * 0.4 * v,
    0.03 + 0.016 * Math.sin(u * 23 + v * 2) * (0.4 + 0.6 * (1 - v)),
  ]);
};
M.lights = (m) => {
  // a metre of string lights, sagging, for the top of a wall
  m.ao = 0;
  m.mat(DARK, 0, {});
  let p;
  for (let i = 0; i <= 8; i++) {
    const x = -0.5 + i / 8,
      y = -0.09 * (1 - (2 * x) ** 2),
      q = [x, y, 0.015];
    if (p) m.mat(DARK, 0, {}).bar(p, q, 0.004);
    p = q;
    if (i < 8)
      m.mat(col('#ffdf9e'), 0, { g: 2.2 }).turn(
        x + 0.05,
        0.018,
        [
          [0.001, y - 0.05],
          [0.0085, y - 0.04],
          [0.007, y - 0.018],
          [0.002, y - 0.008],
        ],
        5,
        false,
      );
  }
};
M.mirror = (m) => {
  m.mat(W1, CELL.wood, { t: 1 }).box(-0.5, 0, 0, 0.5, 1, 0.015);
  m.mat(col('#cfdade'), 0, { r: 0.04, m: 1 }).box(-0.47, 0.02, 0.015, 0.47, 0.98, 0.018);
};
M.corkboard = (m) => {
  m.mat(W1, CELL.wood, TW);
  m.box(-0.5, 0, 0, 0.5, 0.03, 0.025).box(-0.5, 0.97, 0, 0.5, 1, 0.025).box(-0.5, 0, 0, -0.485, 1, 0.025).box(0.485, 0, 0, 0.5, 1, 0.025);
  m.mat(W1, CELL.cork, { r: 0.95 }).quad(
    [
      [-0.5, 0, 0.012],
      [0.5, 0, 0.012],
      [0.5, 1, 0.012],
      [-0.5, 1, 0.012],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
};
M.whiteboard = (m) => {
  m.mat(STEEL, 0, { r: 0.4, m: 1 }).box(-0.5, 0, 0, 0.5, 1, 0.012).box(-0.4, -0.01, 0, 0.4, 0.02, 0.07);
  m.mat(W1, CELL.board, { r: 0.18 }).quad(
    [
      [-0.49, 0.02, 0.014],
      [0.49, 0.02, 0.014],
      [0.49, 0.985, 0.014],
      [-0.49, 0.985, 0.014],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
};
M.rug = (m) => m.mat(W1, 0, { t: 1, s: 1, r: 1 }).box(-0.5, 0, -0.5, 0.5, 1, 0.5);
M.clock = (m) => {
  m.mat(DARK, 0, {})
    .at(0, 0, 0, 0, Math.PI / 2)
    .turn(
      0,
      0,
      [
        [0.17, 0],
        [0.17, 0.035],
      ],
      20,
    );
  m.mat(WHITE, 0, {}).turn(
    0,
    0,
    [
      [0.15, 0.036],
      [0.15, 0.037],
    ],
    20,
  );
  m.at().mat(BLACK, 0, {}).bar([0, 0, 0.04], [0.05, 0.07, 0.04], 0.012).bar([0, 0, 0.04], [-0.02, -0.12, 0.04], 0.008);
};

// --- Fixtures -----------------------------------------------------------------------------------
// Door leaf 0.9 x 2.06, hinge at x = 0, closed along +x, room side +z
M.doorLeaf = (m) => {
  m.mat(W1, CELL.wood, TW);
  m.at(0, 0, 0);
  // grain should stand upright: build the slab from three tall boards
  for (let i = 0; i < 3; i++) m.box(i * 0.3, 0.012, -0.022, (i + 1) * 0.3, 2.06, 0.022);
  m.mat(STEEL, 0, { r: 0.32, m: 1 });
  for (const s of [-1, 1]) {
    m.box(0.8, 0.94, s * 0.022, 0.85, 1.14, s * 0.03);
    m.bar([0.825, 1.04, s * 0.03], [0.825, 1.04, s * 0.07], 0.022);
    m.bar([0.835, 1.04, s * 0.068], [0.71, 1.04, s * 0.068], 0.02);
    m.box(0.03, 0.04, s * 0.022, 0.87, 0.26, s * 0.025);
  }
  for (const y of [0.25, 1.05, 1.85]) m.tube(0, 0.026, 0.009, y, y + 0.1, 6);
};
// Frame for a 0.95 opening, 2.12 high, wall 0.11 thick, centred
M.doorFrame = (m) => {
  m.mat(W1, CELL.wood, TW);
  for (const s of [-1, 1])
    m.box(s * 0.475 - 0.02, 0, -0.075, s * 0.475 + 0.045 * (s > 0 ? 1 : 1) - (s < 0 ? 0.045 : 0) + (s < 0 ? 0.02 : 0), 2.16, 0.075);
  m.box(-0.54, 2.1, -0.075, 0.54, 2.18, 0.075);
};
// Casing for a wide opening, 1 m wide unit; the sides are placed separately
M.lightLinear = (m) => {
  m.ao = 0;
  m.mat(WHITE, 0, { r: 0.4 }).box(-0.62, -0.05, -0.06, 0.62, 0, 0.06);
  m.mat(col('#fff6e6'), 0, { g: 1.5 }).box(-0.6, -0.075, -0.048, 0.6, -0.05, 0.048, 0.02);
};
M.lightTroffer = (m) => {
  m.ao = 0;
  m.mat(WHITE, 0, {}).box(-0.6, -0.012, -0.3, 0.6, 0, 0.3);
  m.mat(col('#fff8ec'), 0, { g: 1.35 });
  for (const z of [-0.14, 0.14]) m.box(-0.56, -0.018, z - 0.1, 0.56, -0.012, z + 0.1);
};
M.lightBowl = (m) => {
  // alabaster bowl pendant
  m.ao = 0;
  m.mat(col('#8a6a4c'), 0, { r: 0.35, m: 1 }).turn(
    0,
    0,
    [
      [0.07, -0.03],
      [0.07, 0],
    ],
    12,
  );
  m.tube(0, 0, 0.009, -0.36, 0, 6);
  for (let i = 0; i < 3; i++) m.bar([0, -0.2, 0], [Math.cos(i * 2.094) * 0.27, -0.44, Math.sin(i * 2.094) * 0.27], 0.012);
  m.turn(
    0,
    0,
    [
      [0.29, -0.47],
      [0.3, -0.45],
      [0.29, -0.43],
    ],
    22,
    false,
  );
  m.mat(col('#fff0d2'), 0, { g: 0.95 }).turn(
    0,
    0,
    [
      [0.02, -0.575],
      [0.12, -0.565],
      [0.22, -0.52],
      [0.285, -0.45],
    ],
    22,
    false,
  );
};
M.lightDisc = (m) => {
  m.ao = 0;
  m.mat(col('#fff4e0'), 0, { g: 1.25 }).turn(
    0,
    0,
    [
      [0.03, -0.09],
      [0.12, -0.08],
      [0.165, -0.03],
      [0.17, 0],
    ],
    18,
    false,
  );
};
M.lightCan = (m) => {
  m.ao = 0;
  m.mat(WHITE, 0, {}).turn(
    0,
    0,
    [
      [0.09, -0.012],
      [0.095, 0],
    ],
    14,
    false,
  );
  m.mat(col('#fff4e0'), 0, { g: 1.7 }).turn(
    0,
    0,
    [
      [0.002, -0.006],
      [0.088, -0.01],
    ],
    14,
    false,
  );
};
M.pendant = (m) => {
  // caged bulb over a kitchen counter
  m.ao = 0;
  m.mat(BLACK, 0, {})
    .tube(0, 0, 0.004, -0.75, 0, 4)
    .turn(
      0,
      0,
      [
        [0.05, -0.02],
        [0.05, 0],
      ],
      10,
    );
  m.turn(
    0,
    0,
    [
      [0.022, -0.84],
      [0.026, -0.75],
    ],
    8,
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    m.bar([Math.cos(a) * 0.03, -0.8, Math.sin(a) * 0.03], [Math.cos(a) * 0.11, -0.92, Math.sin(a) * 0.11], 0.006);
    m.bar([Math.cos(a) * 0.11, -0.92, Math.sin(a) * 0.11], [Math.cos(a) * 0.05, -1.01, Math.sin(a) * 0.05], 0.006);
  }
  m.mat(col('#ffd99a'), 0, { g: 2.4 }).turn(
    0,
    0,
    [
      [0.002, -0.95],
      [0.03, -0.92],
      [0.026, -0.87],
      [0.012, -0.84],
    ],
    8,
    false,
  );
};
// Fin radiator cover, 1 m long, standing against z = 0
M.radiator = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.6 }).box(-0.5, 0.08, 0, 0.5, 0.36, 0.085, 0.01);
  m.mat(col('#35332f'), 0, {});
  for (let i = 0; i < 22; i++) m.box(-0.46 + i * 0.0425, 0.26, 0.0855, -0.437 + i * 0.0425, 0.325, 0.087);
  m.box(-0.5, 0, 0.01, 0.5, 0.08, 0.05);
};
// Window lining for a 1 x 1 opening: sill and casing at z = 0
M.blind = (m) => {
  // pulled-down roller shade; unit width, unit drop (from y = 0 down)
  m.ao = 0;
  m.mat(W1, CELL.weave, { t: 1, g: 0.18, r: 0.95 }).box(-0.5, -1, 0, 0.5, 0, 0.006);
  m.mat(WHITE, 0, {}).box(-0.5, -0.02, -0.03, 0.5, 0.03, 0.03);
  m.box(-0.5, -1.02, -0.003, 0.5, -1, 0.009);
};
M.curtain = (m) => {
  // one gathered panel, unit wide and high
  m.ao = 0;
  m.mat(W1, CELL.weave, { t: 1, r: 1 }).cloth(
    26,
    4,
    (u, v) => [(u - 0.5) * (0.92 + 0.08 * Math.sin(v * 3)), v, 0.06 + 0.035 * Math.sin(u * 44) * (0.7 + 0.3 * (1 - v))],
    false,
    (u) => 0.82 + 0.2 * Math.sin(u * 44),
  );
};
M.valance = (m) => {
  m.ao = 0;
  m.mat(W1, CELL.weave, { t: 1, r: 1 }).cloth(20, 2, (u, v) => [
    u - 0.5,
    v * 0.42 - 0.02 * Math.abs(Math.sin(u * 15.7)),
    0.13 + 0.012 * Math.sin(u * 31),
  ]);
  m.box(-0.5, 0.36, 0, 0.5, 0.42, 0.13);
};
// Raised letters on a 5 by 7 grid, one row per number, readable from both sides of a hanging sign
const GLYPH = { A: [14, 17, 17, 31, 17, 17, 17], E: [31, 16, 16, 30, 16, 16, 31], I: [14, 4, 4, 4, 4, 4, 14], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], X: [17, 17, 10, 4, 10, 17, 17] };
const letters = (m, text, y, q, z) => {
  for (const s of [-1, 1])
    [...text].forEach((ch, k) =>
      GLYPH[ch].forEach((bits, r) => {
        for (let a = 0; a < 5; a++) {
          if (!(bits & (16 >> a)) || (a && bits & (32 >> a))) continue;
          let n = 1;
          while (a + n < 5 && bits & (16 >> (a + n))) n++;
          const x0 = (k * 6 + a - (text.length * 6 - 1) / 2) * q,
            x1 = x0 + n * q;
          m.box(Math.min(s * x0, s * x1), y + (6 - r) * q, s * z - 0.001, Math.max(s * x0, s * x1), y + (7 - r) * q, s * z + 0.001);
        }
      }),
    );
};
M.exit = (m) => {
  m.ao = 0;
  m.mat(DARK, 0, {}).box(-0.17, 0, -0.025, 0.17, 0.2, 0.025, 0.005);
  m.mat(col('#ff5a46'), 0, { g: 1.6 });
  letters(m, 'EXIT', 0.052, 0.0135, 0.0262);
};
M.stairs = (m) => {
  m.ao = 0;
  m.mat(col('#1f4f8a'), 0, { r: 0.5 }).box(-0.32, 0, -0.012, 0.32, 0.17, 0.012, 0.004);
  m.mat(W1, 0, { g: 0.5 });
  letters(m, 'STAIRS', 0.035, 0.0145, 0.0132);
};
M.extinguisher = (m) => {
  m.mat(col('#c22a22'), 0, { r: 0.3 }).turn(
    0,
    0.09,
    [
      [0.06, 0],
      [0.065, 0.02],
      [0.065, 0.36],
      [0.02, 0.42],
    ],
    12,
  );
  m.mat(BLACK, 0, {}).box(-0.02, 0.42, 0.06, 0.06, 0.47, 0.12).bar([0.05, 0.44, 0.1], [0.09, 0.2, 0.12], 0.015);
};
M.fountain = (m) => {
  m.mat(STEEL, 0, { r: 0.35, m: 1 }).box(-0.22, 0.62, 0, 0.22, 0.95, 0.34, 0.03).box(-0.2, 0.95, 0, 0.2, 1.45, 0.12, 0.02);
  m.mat(BLACK, 0, {}).box(-0.1, 1.08, 0.12, 0.1, 1.34, 0.125);
};

// --- Lounges ------------------------------------------------------------------------------------
const seat = (m, w, n) => {
  // club seating from Andrews and Compton: rolled arms, loose cushions, block feet
  const a = w / 2;
  m.mat(W1, 0, UP).box(-a + 0.1, 0.12, -0.36, a - 0.1, 0.3, 0.36, 0.03);
  m.box(-a + 0.06, 0.2, -0.42, a - 0.06, 0.84, -0.24, 0.07);
  for (const s of [-1, 1]) {
    m.box(s * a, 0.12, -0.4, s * (a - 0.17), 0.56, 0.38, 0.03);
    m.box(s * (a + 0.015), 0.5, -0.41, s * (a - 0.185), 0.65, 0.4, 0.07);
  }
  const c = (w - 0.36) / n;
  for (let i = 0; i < n; i++) {
    const x = -a + 0.18 + i * c;
    m.box(x + 0.004, 0.3, -0.2, x + c - 0.004, 0.46, 0.39, 0.055);
    m.at(0, 0.44, -0.2, 0, -0.16);
    m.box(x + 0.006, 0, -0.06, x + c - 0.006, 0.42, 0.1, 0.065);
    m.at();
  }
  m.mat(DARK, 0, {});
  for (const x of [-a + 0.08, a - 0.08]) for (const z of [-0.34, 0.32]) m.box(x - 0.03, 0, z - 0.03, x + 0.03, 0.12, z + 0.03);
};
M.armchair = (m) => seat(m, 0.92, 1);
M.loveseat = (m) => seat(m, 1.52, 2);
M.sofa = (m) => seat(m, 2.1, 3);
M.lowTable = (m) => {
  // oval cherry coffee table
  m.mat(W1, CELL.wood, TW).at(0, 0, 0);
  const T = [];
  for (const [y, k, n] of [
    [0.39, 0.97, -1],
    [0.425, 1, 1],
  ]) {
    const c = m.vert([0, y, 0], [0, n, 0], 0.5, 0.5);
    T.push(c);
    let p;
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * 6.2832,
        q = m.vert([Math.cos(a) * 0.62 * k, y, Math.sin(a) * 0.36 * k], [0, n, 0], 0.5 + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.4);
      if (p != null) n > 0 ? m.i.push(c, q, p) : m.i.push(c, p, q);
      p = q;
    }
  }
  let p;
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * 6.2832,
      n = [Math.cos(a), 0, Math.sin(a) * 1.4],
      q = [
        m.vert([Math.cos(a) * 0.6, 0.39, Math.sin(a) * 0.35], n, i / 28, 0.2),
        m.vert([Math.cos(a) * 0.62, 0.425, Math.sin(a) * 0.36], n, i / 28, 0.26),
      ];
    if (p) m.i.push(p[0], p[1], q[1], p[0], q[1], q[0]);
    p = q;
  }
  for (const x of [-0.38, 0.38]) for (const z of [-0.19, 0.19]) m.bar([x * 1.06, 0, z * 1.06], [x, 0.4, z], 0.045);
};
M.cubeTable = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.6, 0.06, -0.32, 0.6, 0.4, 0.32, 0.006);
  m.mat(DARK, 0, {});
  for (const x of [-0.5, 0.5]) for (const z of [-0.25, 0.25]) m.tube(x, z, 0.03, 0, 0.06, 8);
};
M.sideTable = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.28, 0.5, -0.28, 0.28, 0.54, 0.28, 0.01).box(-0.24, 0.43, -0.24, 0.24, 0.5, 0.24);
  for (const x of [-0.23, 0.23]) for (const z of [-0.23, 0.23]) m.box(x - 0.022, 0, z - 0.022, x + 0.022, 0.43, z + 0.022);
};
M.ottoman = (m) => {
  m.mat(W1, 0, UP).box(-0.6, 0.1, -0.42, 0.6, 0.43, 0.42, 0.06);
  m.mat(DARK, 0, {});
  for (const x of [-0.5, 0.5]) for (const z of [-0.32, 0.32]) m.tube(x, z, 0.03, 0, 0.1, 8);
};
M.stool = (m) => {
  // slat-back bar stool from the Compton kitchen
  m.mat(W1, CELL.wood, TW).box(-0.2, 0.72, -0.19, 0.2, 0.76, 0.2, 0.015);
  for (const x of [-0.18, 0.18]) {
    m.bar([x * 1.15, 0, 0.21], [x, 0.73, 0.16], 0.036);
    m.bar([x * 1.15, 0, -0.24], [x, 0.74, -0.17], 0.036);
    m.bar([x, 0.74, -0.17], [x, 1.14, -0.23], 0.034);
    m.bar([x * 1.1, 0.28, 0.2], [x * 1.1, 0.28, -0.22], 0.022);
  }
  m.bar([-0.2, 0.22, 0.2], [0.2, 0.22, 0.2], 0.026);
  m.bar([-0.2, 0.34, -0.21], [0.2, 0.34, -0.21], 0.022);
  m.box(-0.19, 1.08, -0.245, 0.19, 1.15, -0.215, 0.008);
  for (let i = 0; i < 5; i++) m.bar([-0.12 + i * 0.06, 0.78, -0.175], [-0.12 + i * 0.06, 1.09, -0.225], 0.02, 0.01);
};
M.chairSlat = (m) => {
  // the same family at table height
  m.mat(W1, CELL.wood, TW).box(-0.21, 0.42, -0.2, 0.21, 0.455, 0.21, 0.015);
  for (const x of [-0.19, 0.19]) {
    m.bar([x, 0, 0.19], [x, 0.43, 0.18], 0.034);
    m.bar([x, 0, -0.23], [x, 0.44, -0.18], 0.034);
    m.bar([x, 0.44, -0.18], [x, 0.9, -0.24], 0.032);
  }
  m.box(-0.2, 0.84, -0.25, 0.2, 0.91, -0.222, 0.008);
  for (let i = 0; i < 5; i++) m.bar([-0.125 + i * 0.0625, 0.46, -0.182], [-0.125 + i * 0.0625, 0.85, -0.235], 0.02, 0.01);
};
const roundTop = (cell) => (m) => {
  m.mat(W1, cell, TW).turn(
    0,
    0,
    [
      [0.05, 0.7],
      [0.52, 0.715],
      [0.53, 0.735],
      [0.52, 0.75],
    ],
    26,
  );
  m.mat(BLACK, 0, { r: 0.5 }).turn(
    0,
    0,
    [
      [0.26, 0],
      [0.26, 0.02],
      [0.05, 0.05],
      [0.045, 0.7],
    ],
    14,
  );
};
M.roundTable = roundTop(CELL.wood);
M.roundWhite = roundTop(0);
const tableTop = (cell) => (m) => {
  // 1.5 x 0.8 meeting table on steel legs
  m.mat(W1, cell, TW).box(-0.75, 0.715, -0.4, 0.75, 0.745, 0.4, 0.01);
  m.mat(STEEL, 0, { r: 0.35, m: 1 });
  for (const x of [-0.66, 0.66]) {
    m.bar([x, 0.03, -0.32], [x, 0.03, 0.32], 0.04, 0.03);
    m.box(x - 0.025, 0.03, -0.03, x + 0.025, 0.715, 0.03);
  }
};
M.table = tableTop(CELL.wood);
M.tableWhite = tableTop(0);
M.tv = (m) => {
  m.mat(BLACK, 0, { r: 0.25 }).box(-0.62, 0, 0, 0.62, 0.72, 0.045, 0.006);
  m.mat(col('#0c0d10'), 0, { r: 0.08 }).box(-0.605, 0.015, 0.045, 0.605, 0.705, 0.047);
};
M.credenza = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.75, 0.08, -0.22, 0.75, 0.62, 0.2).box(-0.78, 0.62, -0.24, 0.78, 0.65, 0.24, 0.008);
  for (let i = 0; i < 3; i++) m.box(-0.735 + i * 0.495, 0.1, 0.2, -0.255 + i * 0.495, 0.6, 0.218, 0.005);
  m.mat(DARK, 0, {}).box(-0.7, 0, -0.18, 0.7, 0.08, 0.16);
};
// without balls and cue, for a table you can play on
M.poolBare = (m) => {
  m.mat(W1, CELL.wood, TW);
  for (const [a, b] of [[-1.27, 1.27]]) {
    m.box(a, 0.68, -0.71, b, 0.86, -0.57, 0.02).box(a, 0.68, 0.57, b, 0.86, 0.71, 0.02);
    m.box(a, 0.68, -0.57, a + 0.14, 0.86, 0.57, 0.02).box(b - 0.14, 0.68, -0.57, b, 0.86, 0.57, 0.02);
  }
  m.box(-1.15, 0.45, -0.6, 1.15, 0.7, 0.6);
  for (const x of [-0.95, 0.95]) for (const z of [-0.42, 0.42]) m.box(x - 0.09, 0, z - 0.09, x + 0.09, 0.46, z + 0.09, 0.02);
  m.mat(col('#1f7a55'), CELL.weave, { r: 1 }).box(-1.13, 0.7, -0.57, 1.13, 0.81, 0.57);
  m.mat(BLACK, 0, {});
  for (const x of [-1.12, 0, 1.12])
    for (const z of [-0.56, 0.56])
      m.turn(
        x,
        z,
        [
          [0.06, 0.862],
          [0.06, 0.863],
        ],
        12,
      );
};
M.pool = (m) => {
  M.poolBare(m);
  ['#e2b32b', '#c0392b', '#2c4f9e', '#f4f2ea', '#171717', '#d9722e', '#5b2c6f'].forEach((c, i) =>
    m.mat(col(c), 0, { r: 0.12 }).turn(
      0.35 + (i % 4) * 0.07 - (i > 3 ? 0.4 : 0),
      -0.12 + ((i * 5) % 7) * 0.05,
      [
        [0.003, 0.812],
        [0.022, 0.822],
        [0.028, 0.84],
        [0.022, 0.858],
        [0.003, 0.867],
      ],
      8,
      false,
    ),
  );
  m.mat(col('#d9b27a'), CELL.wood, {}).bar([-0.9, 0.83, 0.3], [0.25, 0.84, -0.1], 0.02);
};
M.pingpong = (m) => {
  m.mat(col('#22507c'), 0, { r: 0.4 }).box(-1.37, 0.73, -0.76, 1.37, 0.76, 0.76);
  m.mat(WHITE, 0, {});
  for (const z of [-0.75, 0, 0.75]) m.box(-1.37, 0.76, z - 0.01, 1.37, 0.7615, z + 0.01);
  for (const x of [-1.36, 1.36]) m.box(x - 0.01, 0.76, -0.76, x + 0.01, 0.7615, 0.76);
  m.mat(col('#dfe3e6'), CELL.weave, {}).box(-0.004, 0.762, -0.85, 0.004, 0.912, 0.85);
  m.mat(DARK, 0, { r: 0.4, m: 1 });
  for (const x of [-1, 1]) for (const z of [-0.55, 0.55]) m.bar([x, 0, z], [x * 0.9, 0.73, z], 0.04);
};
M.foosball = (m) => {
  m.mat(W1, CELL.wood, TW)
    .box(-0.7, 0.55, -0.37, 0.7, 0.86, -0.33)
    .box(-0.7, 0.55, 0.33, 0.7, 0.86, 0.37)
    .box(-0.7, 0.55, -0.33, -0.66, 0.86, 0.33)
    .box(0.66, 0.55, -0.33, 0.7, 0.86, 0.33);
  for (const x of [-0.62, 0.62]) for (const z of [-0.3, 0.3]) m.box(x - 0.05, 0, z - 0.05, x + 0.05, 0.56, z + 0.05);
  m.mat(col('#3a8f4d'), 0, {}).box(-0.66, 0.66, -0.33, 0.66, 0.68, 0.33);
  for (let i = 0; i < 8; i++) {
    const x = -0.52 + i * 0.1486;
    m.mat(STEEL, 0, { r: 0.25, m: 1 }).bar([x, 0.81, -0.55], [x, 0.81, 0.55], 0.014);
    m.mat(col(i % 2 ? '#c0392b' : '#2c4f9e'), 0, {});
    for (const z of [-0.17, 0, 0.17]) m.box(x - 0.015, 0.7, z - 0.02, x + 0.015, 0.84, z + 0.02);
  }
};
M.vending = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.4 }).box(-0.46, 0.05, -0.4, 0.46, 1.86, 0.38, 0.015);
  m.mat(col('#141619'), 0, { r: 0.1 }).box(-0.41, 0.42, 0.38, 0.2, 1.76, 0.39);
  const P = ['#d8412f', '#e8b62c', '#2f7fc1', '#48a35a', '#efefea', '#8d3fa0'].map(col);
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 6; i++)
      m.mat(P[(i * 2 + j) % 6], 0, { g: 0.35 }).box(-0.38 + i * 0.095, 0.52 + j * 0.24, 0.391, -0.31 + i * 0.095, 0.68 + j * 0.24, 0.396);
  m.mat(DARK, 0, {}).box(0.24, 0.9, 0.38, 0.42, 1.5, 0.392).box(-0.36, 0.14, 0.38, 0.16, 0.32, 0.392);
  m.mat(col('#9fe3ff'), 0, { g: 1 }).box(0.27, 1.32, 0.392, 0.39, 1.4, 0.394);
};
// Fireplaces, 2.4 wide, against z = 0
M.hearthWood = (m) => {
  m.mat(W1, CELL.wood, TW);
  m.box(-1.0, 0, 0, -0.68, 1.12, 0.3, 0.01).box(0.68, 0, 0, 1.0, 1.12, 0.3, 0.01).box(-1.0, 0.98, 0, 1.0, 1.24, 0.3, 0.01);
  m.box(-1.14, 1.24, 0, 1.14, 1.31, 0.42, 0.015).box(-1.08, 1.18, 0, 1.08, 1.24, 0.37, 0.01);
  for (const x of [-0.84, 0.84]) m.box(x - 0.11, 0.14, 0.3, x + 0.11, 0.94, 0.325, 0.01).box(x - 0.15, 0, 0.3, x + 0.15, 0.13, 0.34, 0.01);
  m.mat(W1, CELL.stone, { r: 0.7 })
    .box(-0.68, 0.72, 0, 0.68, 0.98, 0.24)
    .box(-0.68, 0, 0, -0.5, 0.72, 0.24)
    .box(0.5, 0, 0, 0.68, 0.72, 0.24)
    .box(-1.05, 0, 0.3, 1.05, 0.05, 0.75);
  fire(m, 0.5, 0.72);
};
M.hearthStone = (m) => {
  m.mat(W1, CELL.stone, { r: 0.95 })
    .box(-1.2, 0, 0, -0.55, 2.7, 0.42)
    .box(0.55, 0, 0, 1.2, 2.7, 0.42)
    .box(-0.55, 0.8, 0, 0.55, 2.7, 0.42)
    .box(-1.2, 0, 0.42, 1.2, 0.36, 0.8);
  m.mat(col('#7a5637'), CELL.wood, { r: 0.8 }).box(-1.1, 1.28, 0.3, 1.1, 1.42, 0.66, 0.02);
  fire(m, 0.55, 0.8);
};
function fire(m, w, h) {
  m.mat(BLACK, 0, { r: 0.95 }).box(-w, 0, 0.01, w, h, 0.05);
  m.mat(col('#5a3d2b'), CELL.wood, {}).bar([-0.28, 0.1, 0.16], [0.28, 0.12, 0.14], 0.08).bar([-0.2, 0.18, 0.13], [0.24, 0.2, 0.18], 0.07);
  m.mat(col('#ff8a2b'), 0, { g: 2 });
  for (let i = 0; i < 6; i++) {
    const x = -0.24 + i * 0.095,
      t = 0.18 + ((i * 7) % 5) * 0.045;
    m.cloth(2, 4, (u, v) => [x + (u - 0.5) * 0.11 * (1 - v) + 0.015 * Math.sin(v * 5 + i), 0.12 + v * t, 0.15 + 0.01 * i], true);
  }
}

// --- Kitchens, bathrooms, laundry ---------------------------------------------------------------
M.baseCabinet = (m) => {
  // 0.6 wide unit, back at z = -0.3
  m.mat(W1, CELL.wood, TW).box(-0.3, 0.1, -0.3, 0.3, 0.86, 0.28);
  for (const s of [-1, 1]) m.box(s * 0.004, 0.13, 0.28, s * 0.294, 0.68, 0.298, 0.004);
  m.box(-0.294, 0.695, 0.28, 0.294, 0.85, 0.298, 0.004);
  m.mat(BLACK, 0, {}).box(-0.3, 0, -0.28, 0.3, 0.1, 0.22);
  m.mat(STEEL, 0, { r: 0.3, m: 1 });
  for (const s of [-1, 1]) m.box(s * 0.035, 0.45, 0.298, s * 0.047, 0.62, 0.32);
  m.box(-0.08, 0.77, 0.298, 0.08, 0.782, 0.32);
};
M.counter = (m) => m.mat(W1, 0, { t: 1, r: 0.3 }).box(-0.5, 0.86, -0.3, 0.5, 0.9, 0.33, 0.012);
M.sinkTop = (m) => {
  m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(-0.38, 0.895, -0.22, 0.38, 0.905, 0.22);
  m.mat(col('#7d8286'), 0, { r: 0.35, m: 1 });
  for (const s of [-1, 1]) m.box(s * 0.02, 0.905, -0.15, s * 0.35, 0.907, 0.18);
  m.mat(STEEL, 0, { r: 0.2, m: 1 })
    .bar([0, 0.9, -0.19], [0, 1.12, -0.19], 0.025)
    .bar([0, 1.12, -0.19], [0, 1.1, 0], 0.022)
    .bar([0, 1.1, 0], [0, 1.05, 0.01], 0.022);
};
M.upperCabinet = (m) => {
  // 0.9 wide, back at z = 0, bottom at y = 0
  m.mat(W1, CELL.wood, TW).box(-0.45, 0, 0, 0.45, 0.72, 0.3);
  for (const s of [-1, 1]) m.box(s * 0.004, 0.01, 0.3, s * 0.444, 0.71, 0.318, 0.004);
  m.mat(STEEL, 0, { r: 0.3, m: 1 });
  for (const s of [-1, 1]) m.box(s * 0.04, 0.06, 0.318, s * 0.052, 0.24, 0.34);
};
M.fridgeTall = (m) => {
  m.mat(col('#5a5d60'), 0, { r: 0.45 }).box(-0.44, 0.03, -0.36, 0.44, 1.78, 0.3, 0.01);
  m.mat(STEEL, 0, { r: 0.28, m: 1 })
    .box(-0.44, 0.68, 0.3, -0.005, 1.78, 0.36, 0.015)
    .box(0.005, 0.68, 0.3, 0.44, 1.78, 0.36, 0.015)
    .box(-0.44, 0.05, 0.3, 0.44, 0.665, 0.36, 0.015);
  for (const x of [-0.05, 0.05]) m.box(x - 0.012, 0.85, 0.385, x + 0.012, 1.6, 0.405);
  m.box(-0.3, 0.58, 0.385, 0.3, 0.6, 0.405);
};
M.range = (m) => {
  m.mat(STEEL, 0, { r: 0.32, m: 1 }).box(-0.38, 0.04, -0.32, 0.38, 0.9, 0.3, 0.008);
  m.mat(BLACK, 0, { r: 0.12 })
    .box(-0.38, 0.9, -0.32, 0.38, 0.915, 0.31)
    .box(-0.3, 0.28, 0.3, 0.3, 0.66, 0.308)
    .box(-0.38, 0.915, -0.32, 0.38, 1.08, -0.27);
  m.mat(col('#5f2520'), 0, {});
  for (const x of [-0.18, 0.18])
    for (const z of [-0.14, 0.14])
      m.turn(
        x,
        z,
        [
          [0.09, 0.916],
          [0.09, 0.917],
        ],
        16,
      );
  m.mat(STEEL, 0, { r: 0.25, m: 1 }).box(-0.32, 0.72, 0.32, 0.32, 0.745, 0.345);
  for (let i = 0; i < 5; i++)
    m.at(-0.26 + i * 0.13, 0.82, 0.3, 0, Math.PI / 2).turn(
      0,
      0,
      [
        [0.022, 0],
        [0.02, 0.03],
      ],
      10,
    );
  m.at();
};
M.hood = (m) => {
  // chimney hood, back at z = 0, bottom at y = 0
  m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(-0.38, 0, 0, 0.38, 0.05, 0.48);
  m.sheet(
    [
      [-0.38, 0.05, 0.48],
      [0.38, 0.05, 0.48],
      [0.12, 0.27, 0.27],
      [-0.12, 0.27, 0.27],
    ],
    [0, 0.7, 0.7],
  );
  m.sheet(
    [
      [-0.38, 0.05, 0],
      [-0.38, 0.05, 0.48],
      [-0.12, 0.27, 0.27],
      [-0.12, 0.27, 0],
    ],
    [-0.7, 0.7, 0],
  );
  m.sheet(
    [
      [0.38, 0.05, 0.48],
      [0.38, 0.05, 0],
      [0.12, 0.27, 0],
      [0.12, 0.27, 0.27],
    ],
    [0.7, 0.7, 0],
  );
  m.box(-0.12, 0.27, 0, 0.12, 1.0, 0.27);
};
M.microwave = (m) => {
  m.mat(STEEL, 0, { r: 0.35, m: 1 }).box(-0.25, 0, -0.18, 0.25, 0.28, 0.16, 0.01);
  m.mat(BLACK, 0, { r: 0.12 }).box(-0.22, 0.03, 0.16, 0.12, 0.25, 0.166).box(0.14, 0.03, 0.16, 0.235, 0.25, 0.164);
};
M.vanity = (m) => {
  // 0.9 wide stretch of bathroom counter with a basin, back at z = 0
  m.mat(W1, 0, { t: 1, r: 0.28 })
    .box(-0.45, 0.8, 0, 0.45, 0.85, 0.54, 0.01)
    .box(-0.45, 0.68, 0.5, 0.45, 0.8, 0.53)
    .box(-0.45, 0.85, 0, 0.45, 0.95, 0.02);
  m.mat(WHITE, 0, { r: 0.12 });
  let P;
  for (const [r0, y0, r1, y1] of [
    [0.22, 0.853, 0.2, 0.852],
    [0.2, 0.852, 0.14, 0.84],
    [0.14, 0.84, 0.03, 0.838],
  ])
    m.turn(
      0,
      0.28,
      [
        [r1, y1],
        [r0, y0],
      ],
      18,
      false,
    );
  void P;
  m.mat(col('#8d9296'), 0, { r: 0.3, m: 1 }).turn(
    0,
    0.28,
    [
      [0.028, 0.841],
      [0.028, 0.842],
    ],
    10,
  );
  m.mat(STEEL, 0, { r: 0.15, m: 1 }).bar([0, 0.85, 0.06], [0, 0.98, 0.06], 0.026).bar([0, 0.975, 0.06], [0, 0.95, 0.19], 0.02);
  m.box(-0.1, 0.85, 0.05, -0.07, 0.89, 0.08).box(0.07, 0.85, 0.05, 0.1, 0.89, 0.08);
};
M.toilet = (m) => {
  m.mat(WHITE, 0, { r: 0.14 }).box(-0.19, 0.4, -0.02, 0.19, 0.78, 0.17, 0.03).box(-0.2, 0.78, -0.03, 0.2, 0.81, 0.18, 0.012);
  m.box(-0.1, 0, 0.05, 0.1, 0.3, 0.48, 0.05);
  m.cloth(
    16,
    5,
    (u, v) => {
      const a = -u * 6.283,
        k = 0.62 + 0.38 * Math.sin(v * 1.57);
      return [Math.cos(a) * 0.18 * k, 0.14 + v * 0.26, 0.42 + Math.sin(-a) * -0.24 * k * -1];
    },
    true,
  );
  m.mat(col('#fbfaf6'), 0, { r: 0.2 });
  const c = m.vert([0, 0.43, 0.42], [0, 1, 0], 0.5, 0.5);
  let p;
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * 6.283,
      q = [
        m.vert([Math.cos(a) * 0.19, 0.43, 0.42 + Math.sin(a) * 0.25], [0, 1, 0], 0.5, 0.5),
        m.vert([Math.cos(a) * 0.19, 0.4, 0.42 + Math.sin(a) * 0.25], [Math.cos(a), 0, Math.sin(a)], 0.5, 0.4),
      ];
    if (p) m.i.push(c, q[0], p[0], p[0], q[0], q[1], p[0], q[1], p[1]);
    p = q;
  }
  m.mat(STEEL, 0, { r: 0.2, m: 1 }).box(-0.16, 0.7, 0.17, -0.09, 0.72, 0.19);
};
M.stallPanel = (m) => {
  // 1 m long, 1.5 m high partition standing 0.3 m off the floor, centred on z = 0
  m.mat(W1, 0, { t: 1, r: 0.45 }).box(-0.5, 0.3, -0.013, 0.5, 1.8, 0.013);
  m.mat(STEEL, 0, { r: 0.3, m: 1 });
  for (const x of [-0.47, 0.47]) m.box(x - 0.015, 0, -0.015, x + 0.015, 0.3, 0.015);
};
M.showerHead = (m) => {
  m.mat(STEEL, 0, { r: 0.15, m: 1 })
    .box(-0.07, 1.05, 0, 0.07, 1.2, 0.012)
    .bar([0, 1.12, 0.01], [0, 1.12, 0.05], 0.03)
    .bar([0, 2.0, 0], [0, 1.98, 0.16], 0.02);
  m.at(0, 1.97, 0.17, 0, -0.5).turn(
    0,
    0,
    [
      [0.05, -0.04],
      [0.045, -0.03],
      [0.015, 0.02],
    ],
    12,
  );
  m.at();
};
M.washer = (m) => {
  // front loader; the dryer is the same with a dark door
  m.mat(WHITE, 0, { r: 0.3 }).box(-0.34, 0.02, -0.36, 0.34, 1.0, 0.34, 0.015);
  m.mat(col('#d9dcde'), 0, { r: 0.4 }).box(-0.33, 0.85, 0.34, 0.33, 0.98, 0.35);
  m.at(0, 0.45, 0.34, 0, Math.PI / 2);
  m.mat(STEEL, 0, { r: 0.25, m: 1 }).turn(
    0,
    0,
    [
      [0.24, 0],
      [0.23, 0.035],
      [0.18, 0.04],
    ],
    22,
    false,
  );
  m.mat(col('#23272c'), 0, { r: 0.08 }).turn(
    0,
    0,
    [
      [0.18, 0.03],
      [0.1, 0.05],
      [0.002, 0.055],
    ],
    22,
    false,
  );
  m.at();
  m.mat(DARK, 0, {}).box(0.05, 0.88, 0.35, 0.3, 0.95, 0.353);
};

// --- Classrooms, library, chapel, sport ---------------------------------------------------------
M.tabletDesk = (m) => {
  // seminar chair with a writing arm
  m.mat(W1, 0, { t: 1, r: 0.55 }).cloth(
    6,
    8,
    (u, v) => {
      const a = u * 2 - 1,
        k = Math.max(0, v - 0.5) * 2,
        s = Math.min(1, v * 2);
      return [a * 0.22 * (1 - 0.12 * k), 0.44 + 0.012 * a * a + 0.42 * k, 0.21 - s * 0.4 - k * 0.09 + 0.03 * a * a * k];
    },
    true,
  );
  m.mat(STEEL, 0, { r: 0.3, m: 1 });
  for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) m.bar([x * 1.12, 0, z * 1.15], [x * 0.9, 0.44, z * 0.7], 0.022);
  m.bar([0.21, 0.44, -0.05], [0.27, 0.68, 0.05], 0.022);
  m.mat(col('#c79a62'), CELL.wood, { r: 0.4 }).box(-0.12, 0.68, 0.1, 0.32, 0.7, 0.4, 0.008).box(0.18, 0.68, -0.12, 0.32, 0.7, 0.1, 0.008);
};
M.lectern = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.3, 0, -0.2, 0.3, 0.08, 0.22, 0.01).box(-0.24, 0.08, -0.14, 0.24, 1.0, 0.16, 0.01);
  m.at(0, 1.02, 0, 0, 0.28).box(-0.32, 0, -0.24, 0.32, 0.03, 0.24, 0.008);
  m.at().mat(BLACK, 0, {}).bar([0.1, 1.05, 0.1], [0.05, 1.32, -0.05], 0.01);
};
M.chalkboard = (m) => {
  m.mat(col('#24382f'), CELL.leather, { r: 0.85 }).box(-0.5, 0, 0, 0.5, 1, 0.02);
  m.mat(col('#a97c4b'), CELL.wood, {}).box(-0.5, -0.03, 0, 0.5, 0, 0.09).box(-0.5, 1, 0, 0.5, 1.03, 0.03);
  m.mat(col('#dfe6de'), 0, {});
  for (let i = 0; i < 9; i++)
    m.box(
      -0.44 + (i % 3) * 0.3,
      0.72 - ((i / 3) | 0) * 0.16,
      0.0205,
      -0.3 + (i % 3) * 0.3 + ((i * 5) % 4) * 0.02,
      0.73 - ((i / 3) | 0) * 0.16,
      0.021,
    );
};
M.projector = (m) =>
  m
    .mat(WHITE, 0, {})
    .tube(0, 0, 0.02, -0.4, 0, 8)
    .box(-0.16, -0.52, -0.13, 0.16, -0.4, 0.13, 0.02)
    .mat(col('#9fd0ff'), 0, { g: 1.4 })
    .box(-0.03, -0.49, 0.13, 0.03, -0.43, 0.135);
M.screen = (m) => {
  m.ao = 0;
  m.mat(WHITE, 0, { r: 0.6, g: 0.12 }).box(-0.5, 0, 0.03, 0.5, 1, 0.035);
  m.mat(BLACK, 0, {}).box(-0.5, -0.02, 0.026, 0.5, 0, 0.04);
  m.mat(WHITE, 0, {}).box(-0.52, 1, 0, 0.52, 1.06, 0.09, 0.01);
};
// Library stack: one 0.9 m bay, books on both sides
// One bay of library shelving, 0.9 m, with books on both sides. v: which arrangement of books
const stackBay =
  (v, shelves = 6) =>
  (m) => {
    const top = shelves === 6 ? 2.15 : 1.1;
    m.mat(W1, 0, { t: 1, r: 0.5 });
    for (const x of [-0.45, 0.43]) m.box(x, 0, -0.26, x + 0.02, top, 0.26);
    for (let j = 0; j <= shelves; j++) m.box(-0.43, 0.08 + j * 0.34, -0.25, 0.43, 0.1 + j * 0.34, 0.25);
    m.box(-0.43, 0, -0.24, 0.43, 0.08, 0.24);
    for (const s of [0, 1]) {
      m.at(0, 0, 0, s * Math.PI);
      for (let j = 0; j < shelves; j++) {
        const y = 0.1 + j * 0.34,
          a = (j * 7 + s * 3 + v * 5) % 9,
          h = 0.21 + ((j * 2 + s + v) % 4) * 0.022,
          row = (j + s * 2 + v * 3) % 8;
        if (a < 5) bookRow(m, -0.42, 0.42 - a * 0.06, y, 0.02, 0.21, h, row);
        else if (a < 7) {
          // two runs with a gap, the second in another height
          bookRow(m, -0.42, -0.1 + a * 0.02, y, 0.02, 0.21, h, row);
          bookRow(m, 0.12, 0.42, y, 0.02, 0.2, h + 0.035, (row + 3) % 8);
        } else {
          // a few books lying flat at the end of the shelf
          bookRow(m, -0.42, 0.1, y, 0.02, 0.21, h, row);
          for (let i = 0; i < 3; i++) m.mat(BOOK[(i + j + v * 2) % BOOK.length], 0, { r: 0.8 }).box(0.17 + i * 0.01, y + i * 0.036, 0.04, 0.39 - i * 0.015, y + 0.034 + i * 0.036, 0.2);
        }
      }
    }
    m.at();
  };
const BOOK = ['#6b2a26', '#23364f', '#2f4d3b', '#8a6a35', '#b9ab8d', '#3f6472', '#a83f32'].map(col);
M.stack = stackBay(0);
M.stackB = stackBay(1);
M.stackC = stackBay(2);
M.stackLow = stackBay(1, 3);
M.stackEnd = (m) => {
  m.mat(W1, CELL.wood, TW).box(-0.02, 0, -0.29, 0.02, 2.2, 0.29, 0.006);
  m.mat(WHITE, 0, {}).box(0.02, 1.5, -0.1, 0.024, 1.62, 0.1);
};
M.studyTable = (m) => {
  // 2.4 x 1.2 oak table with a pair of green lamps
  m.mat(W1, CELL.wood, TW).box(-1.2, 0.71, -0.6, 1.2, 0.75, 0.6, 0.012).box(-1.1, 0.62, -0.5, 1.1, 0.71, 0.5);
  for (const x of [-1.05, 1.05]) for (const z of [-0.46, 0.46]) m.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.63, z + 0.04, 0.008);
  for (const x of [-0.6, 0.6]) {
    m.mat(col('#b08a3e'), 0, { r: 0.25, m: 1 }).turn(
      x,
      0,
      [
        [0.09, 0.75],
        [0.08, 0.77],
        [0.012, 0.79],
        [0.012, 1.08],
      ],
      12,
    );
    m.mat(col('#1f7a52'), 0, { g: 0.35, r: 0.2 }).box(x - 0.2, 1.07, -0.075, x + 0.2, 1.15, 0.075, 0.035);
    m.mat(col('#fff0c8'), 0, { g: 1.8 }).box(x - 0.17, 1.062, -0.05, x + 0.17, 1.07, 0.05);
  }
};
// I.S. carrels: desk with side wings, shelf and light, 1.2 m wide. A strip on the shelf's edge carries the number.
const carrel = (cabinet) => (m) => {
  m.mat(W1, CELL.wood, TW)
    .box(-0.58, 0.71, -0.35, 0.58, 0.74, 0.32, 0.008)
    .box(-0.6, 0, -0.38, -0.57, 1.38, 0.34)
    .box(0.57, 0, -0.38, 0.6, 1.38, 0.34)
    .box(-0.57, 0.3, -0.38, 0.57, 1.38, -0.355)
    .box(-0.57, 1.1, -0.355, 0.57, 1.125, -0.1);
  if (cabinet) locker(m);
  m.mat(col('#fff0cf'), 0, { g: 1.3 }).box(-0.3, 1.08, -0.28, 0.3, 1.1, -0.2);
  m.mat(DARK, 0, { r: 0.5 }).box(-0.2, 1.08, -0.1, 0.2, 1.16, -0.092);
  bookRow(m, -0.52, 0.2, 1.125, -0.34, -0.14, 0.2, 1);
};
// the cabinet a senior can lock, under the right side of the desk
const locker = (m) => {
  m.box(0.16, 0.36, -0.34, 0.55, 0.7, 0.28);
  m.mat(DARK, 0, { r: 0.8 }).box(0.18, 0.375, 0.28, 0.53, 0.685, 0.281);
  m.mat(W1, CELL.wood, TW).box(0.185, 0.38, 0.28, 0.525, 0.68, 0.292);
  m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(0.2, 0.52, 0.292, 0.225, 0.545, 0.3);
};
M.carrel = carrel(1);
M.carrelOpen = carrel(0);
M.carrelG = (m) => {
  // Gault Library's carrels: oak, a pale green board at the back, a shelf with a light under it
  m.mat(W1, CELL.wood, TW)
    .box(-0.58, 0.71, -0.35, 0.58, 0.745, 0.33, 0.01)
    .box(-0.6, 0, -0.38, -0.565, 1.3, 0.2)
    .box(0.565, 0, -0.38, 0.6, 1.3, 0.2)
    .box(-0.565, 0.2, -0.38, 0.565, 1.3, -0.355)
    .box(-0.565, 1.14, -0.355, 0.565, 1.165, -0.1);
  locker(m);
  m.mat(col('#b9cdae'), CELL.weave, { r: 0.9 }).box(-0.56, 0.76, -0.355, 0.56, 1.13, -0.345);
  m.mat(col('#fff0cf'), 0, { g: 1.2 }).box(-0.3, 1.12, -0.28, 0.3, 1.14, -0.2);
  m.mat(DARK, 0, { r: 0.5 }).box(-0.2, 1.12, -0.1, 0.2, 1.2, -0.092);
  bookRow(m, -0.2, 0.5, 1.165, -0.34, -0.14, 0.2, 6);
};
// What lies in a carrel in use. A chapter in two piles, marked in red, with a highlighter and sticky notes
M.draft = (m) => {
  const page = (x, z, a, h, red) => {
    m.at(x, 0, z, a);
    m.mat(WHITE, 0, { r: 0.95 }).box(-0.105, 0, -0.148, 0.105, h, 0.148, 0.002);
    m.mat(col('#8d8f94'), 0, { r: 1 });
    for (let i = 0; i < 11; i++) m.box(-0.082, h, -0.12 + i * 0.022, i % 4 === 3 ? 0.02 : 0.082, h + 0.0008, -0.114 + i * 0.022);
    if (red) m.mat(col('#c0392b'), 0, { r: 1 }).box(-0.08, h + 0.0008, -0.034, 0.06, h + 0.0016, -0.03).box(0.086, h, -0.05, 0.092, h + 0.0012, 0.03).box(-0.02, h + 0.0008, 0.076, 0.08, h + 0.0016, 0.08);
  };
  page(-0.13, 0, 0.12, 0.022, 1);
  page(0.13, 0.015, -0.08, 0.008, 0);
  m.at(0.02, 0.012, 0.1, 0.9).mat(col('#e8d83a'), 0, { r: 0.4 }).box(-0.06, 0.012, -0.009, 0.06, 0.03, 0.009, 0.005);
  m.at();
};
// bound theses from the shelf: black cloth, gold on the spine
M.theses = (m) => {
  ['#16181d', '#1d2a4a', '#5b1a22'].forEach((c, i) => {
    m.at(0.01 * i, i * 0.026, 0, 0.16 * (i - 1));
    m.mat(col(c), 0, { r: 0.7 }).box(-0.11, 0, -0.145, 0.11, 0.025, 0.145, 0.002);
    m.mat(WHITE, 0, { r: 0.95 }).box(-0.104, 0.003, -0.141, 0.1115, 0.022, 0.141);
    m.mat(col('#d6ad45'), 0, { r: 0.4 }).box(-0.112, 0.007, -0.09, -0.109, 0.018, 0.05);
  });
  m.at();
};
M.mug = (m) => {
  m.mat(W1, 0, { t: 1, r: 0.3 })
    .turn(
      0,
      0,
      [
        [0.036, 0],
        [0.041, 0.095],
        [0.035, 0.093],
        [0.032, 0.012],
      ],
      14,
    )
    .bar([0.038, 0.075, 0], [0.066, 0.066, 0], 0.01)
    .bar([0.066, 0.068, 0], [0.066, 0.034, 0], 0.01)
    .bar([0.066, 0.036, 0], [0.036, 0.026, 0], 0.01);
  m.mat(col('#3a2114'), 0, { r: 0.2 }).tube(0, 0, 0.034, 0.07, 0.072, 14);
};
// The card with the senior's name (a line of handwriting, no real name) and sticky notes; hangs on the back board, facing +z
M.nameCard = (m) => {
  m.mat(WHITE, 0, { r: 0.9 }).box(-0.075, 0, 0, 0.075, 0.1, 0.002);
  m.mat(col('#7c2d2f'), 0, { r: 0.8 }).box(-0.075, 0.078, 0.002, 0.075, 0.1, 0.003);
  m.mat(col('#1f3b73'), 0, { r: 0.9 });
  let q;
  for (let i = 0; i <= 14; i++) {
    const p = [-0.055 + i * 0.0078, 0.045 + Math.sin(i * 2.1) * 0.01 + (i === 0 || i === 7 ? 0.012 : 0), 0.003];
    if (q) m.bar(q, p, 0.0022);
    q = p;
  }
  m.mat(col('#8d8f94'), 0, {}).box(-0.055, 0.02, 0.002, 0.03, 0.023, 0.003);
};
M.stickies = (m) =>
  [
    [0, 0, '#f3e04d', 0.06],
    [0.095, 0.02, '#f49ac1', -0.08],
    [0.03, 0.095, '#9ed8f0', 0.1],
    [0.13, 0.11, '#f3e04d', -0.03],
  ].forEach(([x, y, c, a]) => {
    const s = 0.037,
      P = (u, v) => [x + (u * Math.cos(a) - v * Math.sin(a)) * s, y + s + (u * Math.sin(a) + v * Math.cos(a)) * s, 0.003 + (v < 0 ? 0.008 : 0)];
    m.mat(col(c), 0, { r: 0.95 }).quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  });
// a tartan scarf over the back of a wooden chair (the chair's own frame)
M.scarf = (m) => m.mat(W1, CELL.plaid, { t: 1, r: 1 }).box(-0.11, 0.42, -0.275, 0.11, 0.87, -0.255, 0.008).box(-0.11, 0.5, -0.2, 0.11, 0.87, -0.18, 0.008).box(-0.11, 0.85, -0.275, 0.11, 0.875, -0.18, 0.01);
M.readTable = (m) => {
  // the old reading room's tables: 2.7 x 1.1, turned legs, two brass lamps with cream shades
  m.mat(W1, CELL.wood, { t: 1, r: 0.28 }).box(-1.35, 0.72, -0.55, 1.35, 0.76, 0.55, 0.012).box(-1.24, 0.61, -0.46, 1.24, 0.72, 0.46);
  for (const x of [-1.15, 1.15]) for (const z of [-0.38, 0.38]) m.turn(x, z, [[0.045, 0], [0.03, 0.08], [0.055, 0.2], [0.035, 0.32], [0.055, 0.5], [0.055, 0.62]], 8);
  m.box(-1.15, 0.12, -0.03, 1.15, 0.18, 0.03);
  for (const x of [-0.68, 0.68]) {
    m.mat(col('#b08a3e'), 0, { r: 0.25, m: 1 }).turn(x, 0, [[0.1, 0.76], [0.09, 0.785], [0.014, 0.81], [0.012, 1.12]], 10);
    m.mat(col('#fff1cf'), 0, { g: 1.05, r: 0.6 }).turn(x, 0, [[0.19, 1.08], [0.1, 1.24]], 14);
  }
};
M.marble = (m) => {
  // cream marble column on a black base, 6 m to the beam, with a dark gilt capital
  const K = col('#1d1b1c');
  m.mat(K, 0, { r: 0.2 }).box(-0.44, 0, -0.44, 0.44, 0.14, 0.44);
  m.turn(0, 0, [[0.42, 0.14], [0.43, 0.2], [0.38, 0.26], [0.4, 0.33], [0.34, 0.4]], 20);
  m.mat(col('#f4ead8'), CELL.marble, { r: 0.18 }).turn(0, 0, [[0.33, 0.4], [0.325, 2.4], [0.3, 4.42]], 20);
  m.mat(col('#6b4a2a'), CELL.wood, { r: 0.4 }).turn(0, 0, [[0.31, 4.42], [0.33, 4.46], [0.31, 4.52], [0.36, 4.74]], 16);
  for (const a of [0, 1, 2, 3]) {
    m.at(0, 0, 0, a * 1.5708 + 0.785);
    m.turn(0.42, 0, [[0.09, 4.62], [0.1, 4.7], [0.05, 4.78]], 8);
  }
  m.at().box(-0.42, 4.78, -0.42, 0.42, 4.86, 0.42, 0.01);
  m.mat(col('#c79a3f'), 0, { r: 0.4 }).box(-0.36, 4.86, -0.36, 0.36, 4.95, 0.36);
};
M.sconce = (m) => {
  // brass wall lamp with three globes
  m.mat(col('#b08a3e'), 0, { r: 0.25, m: 1 }).box(-0.05, -0.16, 0, 0.05, 0.16, 0.03, 0.01).bar([0, 0, 0.02], [0, 0.02, 0.2], 0.03);
  for (const [x, y] of [[-0.2, 0], [0.2, 0], [0, 0.2]]) m.bar([0, 0, 0.18], [x, y - 0.03, 0.2], 0.02);
  m.mat(col('#fff0cc'), 0, { g: 1.5, r: 0.4 });
  for (const [x, y] of [[-0.2, 0], [0.2, 0], [0, 0.2]]) m.turn(x, 0.2, [[0.02, y - 0.02], [0.075, y + 0.03], [0.085, y + 0.075], [0.06, y + 0.13], [0.01, y + 0.155]], 10);
};
M.globe = (m) => {
  // a lit globe in a wooden stand
  m.mat(TONE_DARK, CELL.wood, { r: 0.35 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708 + 0.785;
    m.bar([Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36], [Math.cos(a) * 0.4, 0.82, Math.sin(a) * 0.4], 0.045);
  }
  m.turn(0, 0, [[0.36, 0.82], [0.46, 0.82], [0.46, 0.86], [0.36, 0.86]], 24, false);
  const P = Array.from({ length: 11 }, (_, i) => [Math.max(0.004, Math.sin((i / 10) * Math.PI) * 0.34), 0.86 - Math.cos((i / 10) * Math.PI) * 0.34]);
  m.mat(col('#e9e2c4'), CELL.globe, { g: 0.55, r: 0.5 }).turn(0, 0, P, 22);
};
M.lantern = (m) => {
  // hanging lamp of stacked white discs, as over the lobby of Andrews Library
  m.ao = 0;
  m.mat(DARK, 0, {}).tube(0, 0, 0.006, -1.1, 0, 4);
  m.mat(col('#fff4dd'), 0, { g: 0.75, r: 0.6 });
  [0.12, 0.2, 0.25, 0.27, 0.25, 0.2, 0.12].forEach((r, i) => m.turn(0, 0, [[r * 0.8, -1.72 + i * 0.09], [r, -1.69 + i * 0.09], [r * 0.8, -1.66 + i * 0.09]], 16));
};
M.slant = (m) => {
  // sloping shelves with the covers of current journals
  m.mat(W1, CELL.wood, TW);
  for (const x of [-0.46, 0.44]) m.box(x, 0, -0.2, x + 0.02, 1.7, 0.2);
  m.box(-0.44, 0, -0.2, 0.44, 0.1, 0.18).box(-0.44, 1.66, -0.2, 0.44, 1.7, 0.1).box(-0.44, 0.1, -0.2, 0.44, 1.66, -0.18);
  const P = ['#b8433a', '#2f5d8a', '#e3b23c', '#4d7a5a', '#efe9da', '#5b4a78', '#d9813b', '#22313f'].map(col);
  for (let j = 0; j < 4; j++) {
    const y = 0.16 + j * 0.38;
    m.mat(W1, CELL.wood, TW).at(0, y, 0.12, 0, -0.42).box(-0.44, 0, -0.02, 0.44, 0.34, 0).box(-0.44, 0, 0, 0.44, 0.03, 0.03);
    for (let i = 0; i < 3; i++) {
      const c = P[(i * 3 + j * 5) % 8];
      m.mat(c, 0, { r: 0.4 }).box(-0.39 + i * 0.28, 0.035, 0.002, -0.17 + i * 0.28, 0.31, 0.012);
      m.mat(WHITE, 0, {}).box(-0.37 + i * 0.28, 0.25, 0.012, -0.19 + i * 0.28, 0.285, 0.014);
    }
    m.at();
  }
};
M.copier = (m) => {
  m.mat(col('#d6d6d2'), 0, { r: 0.4 }).box(-0.32, 0.05, -0.32, 0.32, 0.86, 0.3, 0.02);
  m.mat(col('#4a4c50'), 0, { r: 0.4 }).box(-0.33, 0.86, -0.32, 0.33, 0.98, 0.3, 0.02).box(-0.3, 1.02, -0.3, 0.3, 1.12, 0.22, 0.03);
  m.mat(col('#b9bab7'), 0, {});
  for (const y of [0.12, 0.32, 0.52]) m.box(-0.29, y, 0.3, 0.29, y + 0.17, 0.315);
  m.mat(col('#7fb2d8'), 0, { g: 0.7 }).at(0.1, 1, 0.33, 0, -0.6).box(-0.1, 0, 0, 0.14, 0.13, 0.02);
  m.at();
};
M.mapcase = (m) => {
  // steel cabinet of flat drawers
  m.mat(col('#8f9a92'), 0, { r: 0.45 }).box(-0.5, 0, -0.28, 0.5, 1.02, 0.28);
  for (let j = 0; j < 7; j++) {
    m.mat(col('#a3ada5'), 0, { r: 0.45 }).box(-0.48, 0.05 + j * 0.138, 0.28, 0.48, 0.175 + j * 0.138, 0.29);
    m.mat(WHITE, 0, {}).box(-0.05, 0.1 + j * 0.138, 0.29, 0.05, 0.135 + j * 0.138, 0.294);
  }
};
M.vitrine = (m) => {
  // table case with an open book and papers under glass
  m.mat(W1, CELL.wood, TW).box(-0.62, 0.7, -0.32, 0.62, 0.8, 0.32);
  for (const x of [-0.56, 0.56]) for (const z of [-0.26, 0.26]) m.box(x - 0.03, 0, z - 0.03, x + 0.03, 0.7, z + 0.03);
  for (const x of [-0.61, 0.61]) for (const z of [-0.31, 0.31]) m.box(x - 0.01, 0.8, z - 0.01, x + 0.01, 0.98, z + 0.01);
  m.box(-0.62, 0.975, -0.32, 0.62, 0.99, -0.3).box(-0.62, 0.975, 0.3, 0.62, 0.99, 0.32).box(-0.62, 0.975, -0.32, -0.6, 0.99, 0.32).box(0.6, 0.975, -0.32, 0.62, 0.99, 0.32);
  m.mat(col('#8a2f2a'), 0, {}).box(-0.48, 0.8, -0.18, 0.02, 0.82, 0.18);
  m.mat(col('#f3ecd6'), 0, {}).box(-0.46, 0.82, -0.16, -0.24, 0.85, 0.16, 0.01).box(-0.22, 0.82, -0.16, 0, 0.85, 0.16, 0.01).box(0.14, 0.8, -0.2, 0.34, 0.803, 0.06);
  m.mat(col('#c9b48a'), CELL.poster + 5, {}).box(0.38, 0.8, -0.12, 0.56, 0.804, 0.14);
};
M.softbox = (m) => {
  m.mat(BLACK, 0, { r: 0.5 });
  for (let i = 0; i < 3; i++) m.bar([0, 0.6, 0], [Math.cos(i * 2.094) * 0.42, 0, Math.sin(i * 2.094) * 0.42], 0.025);
  m.tube(0, 0, 0.014, 0.6, 1.9, 6);
  m.at(0, 1.9, 0, 0, 0.25).box(-0.35, -0.25, -0.12, 0.35, 0.25, 0.02);
  m.mat(col('#fffaf0'), 0, { g: 1.5 }).box(-0.32, -0.22, 0.02, 0.32, 0.22, 0.03);
  m.at();
};
M.statue = (m) => {
  // dark bronze figure in a long coat on a low plinth
  m.mat(col('#4a2f28'), CELL.stone, { r: 0.3 }).box(-0.36, 0, -0.36, 0.36, 0.16, 0.36);
  m.mat(col('#2b211c'), 0, { r: 0.38, m: 1 });
  const y = 0.16;
  for (const x of [-0.1, 0.1]) m.turn(x, 0.02, [[0.075, y], [0.06, y + 0.12], [0.08, y + 0.5], [0.09, y + 0.86]], 10).box(x - 0.055, y, -0.05, x + 0.055, y + 0.08, 0.2, 0.02);
  m.turn(0, 0, [[0.25, y + 0.62], [0.2, y + 0.95], [0.19, y + 1.05], [0.235, y + 1.35], [0.2, y + 1.5], [0.07, y + 1.57], [0.06, y + 1.64]], 14);
  m.turn(0, 0.01, [[0.05, y + 1.6], [0.095, y + 1.7], [0.105, y + 1.79], [0.085, y + 1.88], [0.02, y + 1.92]], 12);
  m.bar([-0.24, y + 1.46, 0], [-0.33, y + 1.12, 0.04], 0.1).bar([-0.33, y + 1.14, 0.04], [-0.22, y + 0.9, 0.17], 0.08);
  m.bar([0.24, y + 1.46, 0], [0.32, y + 1.12, 0.05], 0.1).bar([0.32, y + 1.14, 0.05], [0.12, y + 1.18, 0.24], 0.08);
  m.box(0.0, y + 1.12, 0.2, 0.2, y + 1.36, 0.26, 0.01);
};
M.pew = (m) => {
  // 1 m of oak pew, back towards +z
  m.mat(W1, CELL.wood, TW).box(-0.5, 0.4, -0.22, 0.5, 0.44, 0.2);
  m.at(0, 0.42, 0.18, 0, 0.12).box(-0.5, 0, 0, 0.5, 0.48, 0.03).box(-0.5, 0.48, -0.015, 0.5, 0.52, 0.045);
  m.at().box(-0.5, 0.05, 0.05, 0.5, 0.4, 0.075);
  m.box(-0.5, 0.62, 0.24, 0.5, 0.63, 0.34).box(-0.5, 0.63, 0.33, 0.5, 0.69, 0.34);
  m.mat(col('#7a2430'), 0, { r: 0.8 }).box(-0.3, 0.63, 0.26, -0.18, 0.82, 0.32).box(0.12, 0.63, 0.26, 0.24, 0.82, 0.32);
};
M.piano = (m) => {
  // grand piano, keyboard towards +z
  m.mat(BLACK, 0, { r: 0.1 })
    .box(-0.75, 0.62, 0.1, 0.75, 0.98, 0.62, 0.02)
    .box(-0.75, 0.62, -0.9, 0.2, 0.98, 0.1, 0.02)
    .box(-0.6, 0.62, -1.2, -0.1, 0.98, -0.9, 0.04);
  for (const [x, z] of [
    [-0.6, 0.45],
    [0.6, 0.45],
    [-0.35, -1],
  ])
    m.turn(
      x,
      z,
      [
        [0.03, 0],
        [0.05, 0.6],
      ],
      8,
      false,
    );
  m.box(-0.7, 0.68, 0.62, 0.7, 0.72, 0.82);
  m.mat(WHITE, 0, { r: 0.2 }).box(-0.62, 0.72, 0.63, 0.62, 0.74, 0.79);
  m.mat(BLACK, 0, {});
  for (let i = 0; i < 25; i++) if (i % 7 !== 2 && i % 7 !== 6) m.box(-0.6 + i * 0.049, 0.74, 0.63, -0.578 + i * 0.049, 0.752, 0.72);
  m.at(-0.74, 0.99, 0, 0, 0);
  m.sheet(
    [
      [0, 0, 0.1],
      [0, 0, -1.1],
      [0.72, 0.72, -1.1],
      [0.95, 0.85, 0.1],
    ],
    [-0.7, 0.7, 0],
  );
  m.sheet(
    [
      [0, 0, 0.1],
      [0, 0, -1.1],
      [0.72, 0.72, -1.1],
      [0.95, 0.85, 0.1],
    ],
    [0.7, -0.7, 0],
  );
  m.at();
  m.box(-0.35, 0.42, 1.05, 0.35, 0.5, 1.38, 0.03);
  for (const x of [-0.3, 0.3]) for (const z of [1.1, 1.33]) m.bar([x, 0, z], [x, 0.42, z], 0.035);
};
M.console = (m) => {
  // organ console: stacked manuals, stop jambs, bench; player faces -z
  m.mat(W1, CELL.wood, TW)
    .box(-0.85, 0, -0.5, 0.85, 0.75, 0.0)
    .box(-0.85, 0.75, -0.5, 0.85, 1.35, -0.38)
    .box(-0.85, 0.75, -0.38, -0.6, 1.3, 0)
    .box(0.6, 0.75, -0.38, 0.85, 1.3, 0)
    .box(-0.6, 0.45, 0.35, 0.6, 0.52, 0.68, 0.01);
  for (const x of [-0.55, 0.55]) m.box(x - 0.03, 0, 0.38, x + 0.03, 0.45, 0.66);
  for (let j = 0; j < 3; j++) {
    m.mat(WHITE, 0, { r: 0.25 }).box(-0.55, 0.78 + j * 0.08, -0.12 - j * 0.1, 0.55, 0.8 + j * 0.08, 0.02 - j * 0.1);
    m.mat(BLACK, 0, {});
    for (let i = 0; i < 26; i++)
      if (i % 7 !== 2 && i % 7 !== 6)
        m.box(-0.53 + i * 0.041, 0.8 + j * 0.08, -0.12 - j * 0.1, -0.512 + i * 0.041, 0.812 + j * 0.08, -0.05 - j * 0.1);
  }
  m.mat(WHITE, 0, {});
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 3; i++) m.box(s * (0.63 + i * 0.07), 0.85 + j * 0.11, 0, s * (0.655 + i * 0.07), 0.875 + j * 0.11, 0.03);
};
M.bleacher = (m) => {
  // 1 m of one tier
  m.mat(W1, 0, { t: 1, r: 0.45 }).box(-0.5, 0.38, -0.2, 0.5, 0.43, 0.14, 0.015);
  m.mat(col('#8f959a'), 0, { r: 0.5 }).box(-0.5, 0, -0.42, 0.5, 0.03, 0.43).box(-0.5, 0, -0.2, 0.5, 0.38, -0.18);
};
M.dumbbells = (m) => {
  m.mat(DARK, 0, { r: 0.4, m: 1 }).box(-0.9, 0.35, -0.2, 0.9, 0.39, 0.2).box(-0.9, 0.75, -0.24, 0.9, 0.79, 0.12);
  for (const x of [-0.85, 0.85]) m.box(x - 0.03, 0, -0.25, x + 0.03, 0.9, -0.17).box(x - 0.03, 0, -0.25, x + 0.03, 0.05, 0.28);
  for (const y of [0.42, 0.82])
    for (let i = 0; i < 9; i++)
      for (const s of [-0.07, 0.07])
        m.mat(BLACK, 0, { r: 0.6 }).box(-0.8 + i * 0.2 - 0.05, y - 0.03, s - 0.03 - 0.02, -0.8 + i * 0.2 + 0.05, y + 0.07, s + 0.03 - 0.02, 0.02);
};
M.treadmill = (m) => {
  m.mat(DARK, 0, { r: 0.5 }).box(-0.4, 0.05, -0.9, 0.4, 0.2, 0.75, 0.03).mat(BLACK, 0, { r: 0.9 }).box(-0.26, 0.2, -0.7, 0.26, 0.21, 0.72);
  m.mat(STEEL, 0, { r: 0.35, m: 1 });
  for (const x of [-0.36, 0.36]) m.bar([x, 0.15, -0.72], [x, 1.2, -0.8], 0.06).bar([x, 1.05, -0.78], [x, 0.98, -0.3], 0.045);
  m.mat(BLACK, 0, { r: 0.3 })
    .box(-0.38, 1.12, -0.88, 0.38, 1.45, -0.8, 0.02)
    .mat(W1, CELL.screen, { g: 0.7 })
    .quad(
      [
        [-0.18, 1.18, -0.795],
        [0.18, 1.18, -0.795],
        [0.18, 1.4, -0.795],
        [-0.18, 1.4, -0.795],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    );
};
M.serving = (m) => {
  // 1.2 m of cafeteria line, guests at +z
  m.mat(W1, CELL.wood, TW).box(-0.6, 0.08, -0.4, 0.6, 0.86, 0.36).mat(BLACK, 0, {}).box(-0.6, 0, -0.36, 0.6, 0.08, 0.3);
  m.mat(STEEL, 0, { r: 0.28, m: 1 }).box(-0.6, 0.86, -0.42, 0.6, 0.9, 0.4).box(-0.6, 0.8, 0.44, 0.6, 0.815, 0.7);
  for (const z of [0.48, 0.57, 0.66]) m.bar([-0.6, 0.82, z], [0.6, 0.82, z], 0.02);
  const P = ['#c9762e', '#6f9a3c', '#e2c98f', '#a83a2a', '#d9a33a', '#7a4a2a'].map(col);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const x = -0.4 + i * 0.4,
        z = -0.22 + j * 0.34;
      m.mat(STEEL, 0, { r: 0.3, m: 1 }).box(x - 0.17, 0.9, z - 0.14, x + 0.17, 0.915, z + 0.14, 0.005);
      m.mat(P[(i + j * 3) % 6], CELL.crumple, { r: 0.7 }).box(x - 0.15, 0.915, z - 0.12, x + 0.15, 0.935, z + 0.12, 0.015);
    }
  m.mat(STEEL, 0, { r: 0.25, m: 1 });
  for (const x of [-0.57, 0.57]) m.bar([x, 0.9, 0.05], [x, 1.35, 0.05], 0.025);
  m.mat(col('#dfeef2'), 0, { r: 0.05 }).box(-0.6, 1.35, -0.2, 0.6, 1.36, 0.28);
  m.at(0, 1.33, 0.29, 0, 0.5).box(-0.6, -0.28, 0, 0.6, 0, 0.008);
  m.at();
};
M.cups = (m) => {
  // tray, plate, glass
  m.mat(col('#5d3a2a'), 0, { r: 0.5 }).box(-0.2, 0, -0.14, 0.2, 0.012, 0.14, 0.008);
  m.mat(WHITE, 0, { r: 0.2 }).turn(
    -0.04,
    0,
    [
      [0.06, 0.013],
      [0.11, 0.025],
      [0.1, 0.022],
    ],
    16,
  );
  m.mat(col('#c98a3c'), CELL.crumple, {}).turn(
    -0.04,
    0,
    [
      [0.06, 0.025],
      [0.03, 0.045],
    ],
    10,
  );
  m.mat(col('#bfe0ea'), 0, { r: 0.05 }).turn(
    0.14,
    -0.05,
    [
      [0.028, 0.012],
      [0.034, 0.12],
    ],
    10,
  );
};
M.banner = (m) => {
  m.ao = 0;
  m.mat(W1, CELL.weave, { t: 1, r: 1 }).quad(
    [
      [-0.5, 0, 0.01],
      [0.5, 0, 0.01],
      [0.5, 1, 0.01],
      [-0.5, 1, 0.01],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  m.mat(col('#e7b11e'), 0, {})
    .box(-0.42, 0.66, 0.011, 0.42, 0.72, 0.014)
    .box(-0.3, 0.3, 0.011, 0.3, 0.5, 0.014)
    .box(-0.42, 0.1, 0.011, 0.42, 0.13, 0.014);
};
M.gymMat = (m) => m.mat(W1, 0, { t: 1, r: 0.6 }).box(-0.5, 0, 0, 0.5, 1, 0.05, 0.02);
M.hoop = (m) => {
  // floor-standing goal, ring towards +z, ring centre 1.6 m from the back of the base
  m.mat(DARK, 0, { r: 0.5 })
    .box(-0.5, 0, -1.6, 0.5, 0.5, -0.6, 0.04)
    .bar([0, 0.4, -1.1], [0, 3.0, -0.25], 0.16)
    .bar([0, 0.4, -0.75], [0, 2.4, -0.2], 0.08);
  m.mat(col('#eef3f5'), 0, { r: 0.1 }).box(-0.9, 2.9, 0, 0.9, 3.95, 0.03);
  m.mat(col('#d8542a'), 0, { r: 0.4 })
    .box(-0.3, 3.05, 0.03, 0.3, 3.07, 0.034)
    .box(-0.3, 3.5, 0.03, 0.3, 3.52, 0.034)
    .box(-0.3, 3.05, 0.03, -0.28, 3.52, 0.034)
    .box(0.28, 3.05, 0.03, 0.3, 3.52, 0.034);
  let p;
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * 6.2832,
      q = [Math.cos(a) * 0.23, 3.05, 0.42 + Math.sin(a) * 0.23];
    if (p) m.mat(col('#d8542a'), 0, { r: 0.4 }).bar(p, q, 0.02);
    if (p && i % 2) m.mat(WHITE, 0, {}).bar(q, [q[0] * 0.6, 2.62, 0.42 + (q[2] - 0.42) * 0.6], 0.008);
    p = q;
  }
};
M.spiral = (m) => {
  // the small spiral stair in Kenarden's lounges, 2.7 m high
  m.mat(BLACK, 0, { r: 0.4 }).tube(0, 0, 0.05, 0, 3.0, 12);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.42,
      y = (i + 1) * 0.2;
    m.at(0, y, 0, a);
    m.mat(col('#8a5a34'), CELL.wood, {}).box(0.04, -0.035, -0.13, 0.75, 0, 0.13, 0.008);
    m.mat(BLACK, 0, {}).bar([0.72, 0, 0], [0.72, 0.9, 0], 0.016);
    m.at();
    const b = a + 0.42,
      P = (t, h) => [Math.cos(t) * 0.72, h, -Math.sin(t) * 0.72];
    if (i < 12) m.bar(P(a, y + 0.9), P(b, y + 1.1), 0.035);
  }
};
M.easel = (m) => {
  m.mat(col('#b98a55'), CELL.wood, {})
    .bar([-0.35, 0, 0.1], [0, 1.9, -0.05], 0.04)
    .bar([0.35, 0, 0.1], [0, 1.9, -0.05], 0.04)
    .bar([0, 0, -0.55], [0, 1.6, -0.06], 0.04)
    .bar([-0.35, 0.75, 0.07], [0.35, 0.75, 0.07], 0.06);
  m.at(0, 0.78, 0.09, 0, -0.08).mat(WHITE, 0, { r: 0.9 }).box(-0.38, 0, 0, 0.38, 0.95, 0.03);
  m.mat(W1, 0, { s: 1, r: 0.9 }).quad(
    [
      [-0.37, 0.01, 0.032],
      [0.37, 0.01, 0.032],
      [0.37, 0.94, 0.032],
      [-0.37, 0.94, 0.032],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  m.at();
};

// Models that only one place needs are kept with that place
export const addModels = (list) => void Object.assign(M, list);
const built = {};
export function model(name) {
  if (!built[name]) {
    const m = new Model();
    M[name](m);
    built[name] = m.done();
    built[name].name = name;
  }
  return built[name];
}
export function* prepareModels() {
  for (const k in M) {
    model(k);
    yield k;
  }
}
