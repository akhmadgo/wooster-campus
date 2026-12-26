// Smooth shapes from distance fields: describe a form as blended blobs, get a triangle mesh back.
// A field is a function (x, y, z) => signed distance in metres, negative inside.

export const smin = (a, b, k) => {
  const h = k - Math.abs(a - b);
  return h > 0 ? Math.min(a, b) - (h * h) / (4 * k) : Math.min(a, b);
};
export const smax = (a, b, k) => -smin(-a, -b, k);
export const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Limb: a capsule from a to b whose radius goes from r to s.
export const limb = (a, b, r, s = r) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    l2 = dx * dx + dy * dy + dz * dz || 1;
  return (x, y, z) => {
    x -= a[0];
    y -= a[1];
    z -= a[2];
    let t = (x * dx + y * dy + z * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    x -= dx * t;
    y -= dy * t;
    z -= dz * t;
    return Math.sqrt(x * x + y * y + z * z) - r - (s - r) * t;
  };
};

// Several limbs end to end: ([point, radius], ...)
export const chain = (...P) => {
  const f = P.slice(1).map((q, i) => limb(P[i][0], q[0], P[i][1], q[1]));
  return (x, y, z) => {
    let d = f[0](x, y, z);
    for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), 0.004);
    return d;
  };
};

// Ellipsoid, optionally tilted about the x axis.
export const egg = (c, r, tilt = 0) => {
  const cs = Math.cos(tilt),
    sn = Math.sin(tilt);
  return (x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    if (tilt) {
      const q = y * cs + z * sn;
      z = z * cs - y * sn;
      y = q;
    }
    const a = x / r[0],
      b = y / r[1],
      d = z / r[2],
      e = a / r[0],
      f = b / r[1],
      g = d / r[2],
      k = Math.sqrt(a * a + b * b + d * d);
    return k < 1e-4 ? -Math.min(...r) : (k * (k - 1)) / Math.sqrt(e * e + f * f + g * g);
  };
};

// Ring lying flat (tilted about x), radii rx/rz, tube radius t.
export const ring = (c, rx, rz, t, tilt = 0) => {
  const cs = Math.cos(tilt),
    sn = Math.sin(tilt),
    m = (rx + rz) / 2;
  return (x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    const q = y * cs + z * sn;
    z = z * cs - y * sn;
    const a = (Math.hypot(x / rx, z / rz) - 1) * m;
    return Math.hypot(a, q) - t;
  };
};

// Blend a list of [field, blend width].
export const blend = (...f) => (x, y, z) => {
  let d = f[0][0](x, y, z);
  for (let i = 1; i < f.length; i++) d = smin(d, f[i][0](x, y, z), f[i][1]);
  return d;
};
export const mirror = (f) => (x, y, z) => f(Math.abs(x), y, z);

// Surface nets over a box [x0,y0,z0,x1,y1,z1] with the given cell size.
export function polygonise(field, box, cell) {
  const [x0, y0, z0] = box,
    nx = Math.ceil((box[3] - x0) / cell) + 1,
    ny = Math.ceil((box[4] - y0) / cell) + 1,
    nz = Math.ceil((box[5] - z0) / cell) + 1,
    v = new Float32Array(nx * ny * nz),
    at = (i, j, k) => (k * ny + j) * nx + i,
    B = 4;
  // Skip blocks of cells that are far from the surface.
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const h = (B - 1) / 2,
          d = field(x0 + (i + h) * cell, y0 + (j + h) * cell, z0 + (k + h) * cell),
          far = Math.abs(d) > cell * B * 1.5;
        for (let c = k; c < Math.min(nz, k + B); c++)
          for (let b = j; b < Math.min(ny, j + B); b++)
            for (let a = i; a < Math.min(nx, i + B); a++) v[at(a, b, c)] = far ? d : field(x0 + a * cell, y0 + b * cell, z0 + c * cell);
      }
  const id = new Int32Array(v.length).fill(-1),
    pos = [],
    idx = [],
    EDGES = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);
  const c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let m = 0;
        for (let q = 0; q < 8; q++) {
          c[q] = v[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
          if (c[q] < 0) m |= 1 << q;
        }
        if (!m || m === 255) continue;
        let px = 0,
          py = 0,
          pz = 0,
          n = 0;
        for (const [a, b] of EDGES) {
          if (c[a] < 0 === c[b] < 0) continue;
          const t = c[a] / (c[a] - c[b]);
          px += (a & 1) + ((b & 1) - (a & 1)) * t;
          py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          n++;
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(x0 + (i + px / n) * cell, y0 + (j + py / n) * cell, z0 + (k + pz / n) * cell);
      }
  const quad = (a, b, c2, d, flip) => (flip ? idx.push(a, c2, b, a, d, c2) : idx.push(a, b, c2, a, c2, d));
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = v[at(i, j, k)] < 0;
        if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
        if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
        if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
      }
  // Normals straight from the field; pull each point onto the surface.
  const nor = new Float32Array(pos.length),
    e = cell * 0.5;
  for (let i = 0; i < pos.length; i += 3) {
    for (let pass = 0; pass < 2; pass++) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      let a = field(x + e, y, z) - field(x - e, y, z),
        b = field(x, y + e, z) - field(x, y - e, z),
        g = field(x, y, z + e) - field(x, y, z - e);
      const l = Math.hypot(a, b, g) || 1;
      a /= l;
      b /= l;
      g /= l;
      nor[i] = a;
      nor[i + 1] = b;
      nor[i + 2] = g;
      if (!pass) {
        const d = Math.max(-e, Math.min(e, (field(x, y, z) * 2 * e) / l));
        pos[i] -= a * d;
        pos[i + 1] -= b * d;
        pos[i + 2] -= g * d;
      }
    }
  }
  return { pos, nor, idx };
}

// Cut a mesh along a surface: keeps the side where `keep` is negative. The new edge lies exactly on it, so hems are straight.
export function clip(m, keep, field) {
  const pos = m.pos,
    idx = [],
    d = new Float32Array(pos.length / 3),
    cut = new Map(),
    nor = Array.from(m.nor);
  for (let i = 0; i < d.length; i++) d[i] = keep(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const mid = (a, b) => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    let v = cut.get(k);
    if (v === undefined) {
      const t = d[a] / (d[a] - d[b]);
      v = pos.length / 3;
      for (let i = 0; i < 3; i++) {
        pos.push(pos[a * 3 + i] + (pos[b * 3 + i] - pos[a * 3 + i]) * t);
        nor.push(nor[a * 3 + i] + (nor[b * 3 + i] - nor[a * 3 + i]) * t);
      }
      cut.set(k, v);
    }
    return v;
  };
  for (let i = 0; i < m.idx.length; i += 3) {
    const T = [m.idx[i], m.idx[i + 1], m.idx[i + 2]],
      out = [];
    for (let k = 0; k < 3; k++) {
      const a = T[k],
        b = T[(k + 1) % 3];
      if (d[a] <= 0) out.push(a);
      if (d[a] <= 0 !== d[b] <= 0) out.push(mid(a, b));
    }
    for (let k = 2; k < out.length; k++) idx.push(out[0], out[k - 1], out[k]);
  }
  return tidy({ pos, nor, idx });
}
// Drop points no triangle uses.
export function tidy({ pos, nor, idx }) {
  const map = new Int32Array(pos.length / 3).fill(-1),
    P = [],
    N = [],
    I = [];
  for (const i of idx) {
    if (map[i] < 0) {
      map[i] = P.length / 3;
      P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
    }
    I.push(map[i]);
  }
  return { pos: P, nor: N, idx: I };
}

// A surface given as rows of points; `loop` joins the last column to the first. Faces away from `from` (a point, or one per row).
export function grid(rows, { loop = false, from = [0, 0, 0] } = {}) {
  const R = rows.length,
    C = rows[0].length,
    pos = [],
    nor = [],
    idx = [];
  let out = 0;
  const at = (i, j) => rows[Math.max(0, Math.min(R - 1, i))][loop ? (j + C) % C : Math.max(0, Math.min(C - 1, j))];
  for (let i = 0; i < R; i++)
    for (let j = 0; j < C; j++) {
      const p = at(i, j);
      let q = i,
        a,
        b;
      const l0 = at(i, j - 1),
        l1 = at(i, j + 1),
        v0 = at(q - 1, j),
        v1 = at(q + 1, j);
      a = [l1[0] - l0[0], l1[1] - l0[1], l1[2] - l0[2]];
      b = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        l = Math.hypot(...n) || 1,
        f = typeof from[0] === 'number' ? from : from[i];
      out += Math.sign(n[0] * (p[0] - f[0]) + n[1] * (p[1] - f[1]) + n[2] * (p[2] - f[2]));
      pos.push(p[0], p[1], p[2]);
      nor.push(n[0] / l, n[1] / l, n[2] / l);
    }
  const s = out < 0;
  if (s) for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < (loop ? C : C - 1); j++) {
      const a = i * C + j,
        b = i * C + ((j + 1) % C),
        c = a + C,
        d = b + C;
      s ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
  return { pos, nor, idx };
}
