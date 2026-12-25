// Small geometry builder: collects quads and triangles, then makes one BufferGeometry.
import * as THREE from 'three';
const C = new Map();
export const col = (h) => {
  let c = C.get(h);
  if (!c) {
    const k = new THREE.Color(h);
    C.set(h, (c = [k.r, k.g, k.b]));
  }
  return c;
};
export const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

export class Buf {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  get empty() {
    return !this.i.length;
  }
  // Points in ring order; the winding is fixed to face the normal n.
  quad(a, b, c, d, n, uv, k) {
    const o = this.p.length / 3;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let q = 0; q < 4; q++) {
      this.n.push(n[0], n[1], n[2]);
      this.c.push(k[0], k[1], k[2]);
    }
    if (uv) this.u.push(uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], uv[6], uv[7]);
    else this.u.push(0, 0, 1, 0, 1, 1, 0, 1);
    if (facing(a, b, c, n)) this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    else this.i.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  tri(a, b, c, n, uv, k) {
    const o = this.p.length / 3;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let q = 0; q < 3; q++) {
      this.n.push(n[0], n[1], n[2]);
      this.c.push(k[0], k[1], k[2]);
    }
    this.u.push(...(uv || [0, 0, 1, 0, 0.5, 1]));
    if (facing(a, b, c, n)) this.i.push(o, o + 1, o + 2);
    else this.i.push(o, o + 2, o + 1);
  }
  // Oriented box: base centre, half extents along ex (unit [x,z]) and its perpendicular, y range.
  box(cx, cz, ex, hx, hz, y0, y1, k, s = 1, skip = '') {
    const [ax, az] = ex,
      bx = -az,
      bz = ax;
    const P = (i, j, y) => [cx + ax * hx * i + bx * hz * j, y, cz + az * hx * i + bz * hz * j];
    const w = (2 * hx) / s,
      d = (2 * hz) / s,
      h = (y1 - y0) / s;
    if (!skip.includes('t')) this.quad(P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), [0, 1, 0], [0, 0, w, 0, w, d, 0, d], k);
    if (!skip.includes('b')) this.quad(P(-1, -1, y0), P(1, -1, y0), P(1, 1, y0), P(-1, 1, y0), [0, -1, 0], [0, 0, w, 0, w, d, 0, d], shade(k, 0.7));
    this.quad(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), [bx, 0, bz], [0, 0, w, 0, w, h, 0, h], k);
    this.quad(P(-1, -1, y0), P(1, -1, y0), P(1, -1, y1), P(-1, -1, y1), [-bx, 0, -bz], [0, 0, w, 0, w, h, 0, h], k);
    this.quad(P(1, -1, y0), P(1, 1, y0), P(1, 1, y1), P(1, -1, y1), [ax, 0, az], [0, 0, d, 0, d, h, 0, h], k);
    this.quad(P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), [-ax, 0, -az], [0, 0, d, 0, d, h, 0, h], k);
  }
  // Beam between two 3D points, w wide and h high.
  beam(a, b, w, k, th = w) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d) || 1,
      e = d.map((v) => v / l);
    let s = [-e[2], 0, e[0]];
    const sl = Math.hypot(...s);
    s = sl < 0.01 ? [1, 0, 0] : s.map((v) => v / sl);
    const u = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]],
      h = w / 2,
      v = th / 2;
    const P = (q, i, j) => [q[0] + s[0] * h * i + u[0] * v * j, q[1] + s[1] * h * i + u[1] * v * j, q[2] + s[2] * h * i + u[2] * v * j];
    const f = (i0, j0, i1, j1, n) => this.quad(P(a, i0, j0), P(b, i0, j0), P(b, i1, j1), P(a, i1, j1), n, [0, 0, l, 0, l, w, 0, w], k);
    f(-1, 1, 1, 1, u);
    f(
      -1,
      -1,
      1,
      -1,
      u.map((v) => -v),
    );
    f(1, -1, 1, 1, s);
    f(
      -1,
      -1,
      -1,
      1,
      s.map((v) => -v),
    );
    this.quad(
      P(a, -1, -1),
      P(a, 1, -1),
      P(a, 1, 1),
      P(a, -1, 1),
      e.map((v) => -v),
      null,
      k,
    );
    this.quad(P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), e, null, k);
  }
  prism(cx, cz, r, y0, y1, n, k, o = {}) {
    // vertical n-gon, optional top radius
    const r1 = o.r1 ?? r,
      a0 = o.a0 ?? Math.PI / n,
      s = o.s || 1;
    let U = 0;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i * 2 * Math.PI) / n,
        b = a + (2 * Math.PI) / n,
        m = (a + b) / 2,
        w = 2 * r * Math.sin(Math.PI / n);
      const q = (t, R, y) => [cx + Math.cos(t) * R, y, cz + Math.sin(t) * R];
      this.quad(
        q(a, r, y0),
        q(b, r, y0),
        q(b, r1, y1),
        q(a, r1, y1),
        [Math.cos(m), 0, Math.sin(m)],
        [U / s, y0 / s, (U + w) / s, y0 / s, (U + w) / s, y1 / s, U / s, y1 / s],
        k,
      );
      U += w;
      if (!o.open) this.tri([cx, y1, cz], q(a, r1, y1), q(b, r1, y1), [0, 1, 0], null, k);
    }
  }
  poly(pts, y, up, k, s = 1, holes = []) {
    // horizontal polygon [[x,z],...]
    const sh = pts.map((p) => new THREE.Vector2(p[0], p[1])),
      hs = holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1]))),
      all = [...sh, ...hs.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(sh, hs)) {
      const q = t.map((i) => all[i]);
      this.tri(
        ...q.map((v) => [v.x, y, v.y]),
        [0, up ? 1 : -1, 0],
        q.flatMap((v) => [v.x / s, v.y / s]),
        k,
      );
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
const facing = (a, b, c, n) => {
  const x1 = b[0] - a[0],
    y1 = b[1] - a[1],
    z1 = b[2] - a[2],
    x2 = c[0] - a[0],
    y2 = c[1] - a[1],
    z2 = c[2] - a[2];
  return (y1 * z2 - z1 * y2) * n[0] + (z1 * x2 - x1 * z2) * n[1] + (x1 * y2 - y1 * x2) * n[2] > 0;
};
export const inPoly = (x, z, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i],
      b = p[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
export const edgeDist = (x, z, p) => {
  let m = 1e9;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) m = Math.min(m, segDist(x, z, p[j][0], p[j][1], p[i][0], p[i][1]));
  return m;
};
export const segDist = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax,
    dz = bz - az,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
